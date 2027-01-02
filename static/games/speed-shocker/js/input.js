// Keyboard, mouse, touch and Xbox controller, folded into one small state object.
import { split } from './split.js';
import { phonePad } from './phone.js';
export const input = { mx: 0, my: 0, lx: 0, ly: 0, up: 0, down: 0, boost: 0, blast: 0, guide: 0, smash: 0, view: 0, mask: 0, love: 0, pause: 0, back: 0, shake: true, sens: 1, flip: false, slow: 1, turn: 0, aimX: 0, aimY: 0, raw: null, pads: 0, pad: false, touch: matchMedia('(pointer:coarse)').matches, menu: null };
const K = new Set(), T = { mx: 0, my: 0, rx: 0, ry: 0, boost: 0, blast: 0, guide: 0 }; let dx = 0, dy = 0, prev = [], wasRemote, sprint = false, wasBoost = 0, boostAt = 0;
const EDGE = ['scan', 'seek', 'shield', 'fists', 'roll', 'love'];
const MAP = { love: ['KeyL', 'KeyX'], scan: ['Digit1', 'Numpad1'], seek: ['Digit2', 'Numpad2'], shield: ['Digit3', 'Numpad3'], fists: ['Digit4', 'Numpad4'], roll: ['KeyQ'], smash: ['KeyF', 'Enter', 'KeyJ'], view: ['KeyV'], mask: ['KeyM'], pause: ['Escape', 'KeyP'] };
export function initInput(canvas, onMode) {
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter') && input.menu) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && !input.menu) e.preventDefault(); if (!e.repeat) for (const k in MAP) if (MAP[k].includes(e.code)) input[k] = 1; K.add(e.code); mode(false, false); });
  addEventListener('keyup', e => K.delete(e.code)); addEventListener('blur', () => { K.clear(); Object.keys(T).forEach(k => T[k] = 0); });
  const mode = (touch, pad) => { if (input.touch !== touch || input.pad !== pad) { input.touch = touch; input.pad = pad; onMode(); } }; input.setMode = mode;
  let mouse = null; canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { mouse = [e.clientX, e.clientY, 0]; canvas.setPointerCapture(e.pointerId); if (e.button === 2) input.smash = 1; else T.blast = 1; mode(false, false); return; } mode(true, false); touchDown(e); });
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { if (mouse) { dx += e.clientX - mouse[0]; dy += e.clientY - mouse[1]; mouse[2] += Math.abs(e.clientX - mouse[0]) + Math.abs(e.clientY - mouse[1]); mouse[0] = e.clientX; mouse[1] = e.clientY; } return; } touchMove(e); });
  const end = e => { if (e.pointerType === 'mouse') { T.blast = 0; mouse = null; return; } touchUp(e); }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('contextmenu', e => e.preventDefault());
  // touch: two floating sticks, like a controller. Left half flies, right half steers.
  const mk = (el, ax, ay, sgn) => { const nub = el.firstElementChild; let P = null; return { down(e) { if (P) return; P = { id: e.pointerId, x: e.clientX, y: e.clientY }; el.style.left = e.clientX + 'px'; el.style.top = e.clientY + 'px'; el.style.right = 'auto'; el.classList.add('on'); },
    move(e) { if (P?.id !== e.pointerId) return; let x = (e.clientX - P.x) / 52, y = (e.clientY - P.y) / 52; const l = Math.hypot(x, y); if (ax === 'mx') { T.over = l > (T.over ? 1.4 : 1.7) ? 1 : 0; el.classList.toggle('max', !!T.over); } if (l > 1) { x /= l; y /= l; } T[ax] = x; T[ay] = y * sgn; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; }, up(e) { if (P?.id !== e.pointerId) return; P = null; T[ax] = T[ay] = 0; if (ax === 'mx') T.over = 0; el.classList.remove('max'); nub.style.transform = el.style.left = el.style.top = el.style.right = ''; el.classList.remove('on'); } }; };
  const L = mk(document.getElementById('stick'), 'mx', 'my', -1), R = mk(document.getElementById('stick2'), 'rx', 'ry', 1);
  const touchDown = e => { try { canvas.setPointerCapture(e.pointerId); } catch { } (e.clientX < innerWidth * .5 ? L : R).down(e); }, touchMove = e => { L.move(e); R.move(e); }, touchUp = e => { L.up(e); R.up(e); };
  for (const b of document.querySelectorAll('[data-hold],[data-tap]')) { const h = b.dataset.hold, t = b.dataset.tap; let q = null; b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('dn'); q = [e.clientX, e.clientY]; try { b.setPointerCapture(e.pointerId); } catch { } if (h) T[h] = 1; else input[t] = 1; if (e.pointerType !== 'mouse') mode(true, false); }); b.addEventListener('pointermove', e => { if (q && h && e.pointerType !== 'mouse') { dx += (e.clientX - q[0]) * 1.6; dy += (e.clientY - q[1]) * 1.6; q = [e.clientX, e.clientY]; } }); // sliding a held button steers too
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { b.classList.remove('dn'); q = null; if (h) T[h] = 0; }); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('keydown', e => { if (t && (e.code === 'Enter' || e.code === 'Space')) input[t] = 1; }); }
}
let pad = null, viewT = 0, back = false;
// Short shakes in a real controller. Browsers and pads without motors just ignore it.
export const shake = (strong, weak, ms) => { const n = performance.now(); if (!pad || !input.pad || !input.shake || n - lastShake < 180) return; lastShake = n;      // a wireless controller falls behind if it is asked to shake too often
  try { pad.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => { }); } catch { } };
// Menus: move to the nearest thing in the direction pushed, slide sliders, and spell a team code with the D-pad.
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', things = m => [...m.querySelectorAll('button,input')].filter(b => !b.disabled && b.offsetParent && b.getClientRects().length);
function spell(e, x, y) { const v = (e.value.toUpperCase() + '     ').slice(0, 5).split(''); let i = Math.min(4, +e.dataset.at || 0); if (x) i = Math.max(0, Math.min(4, i + x)); if (y) { const k = ABC.indexOf(v[i]); v[i] = ABC[k < 0 ? 0 : (k - y + ABC.length) % ABC.length]; } for (let k = 0; k < i; k++) if (v[k] === ' ') v[k] = 'A'; if (v[i] === ' ') v[i] = 'A'; e.dataset.at = i; e.value = v.join('').trim(); e.setSelectionRange(i, i + 1); }
function pick(b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (b.id === 'coin') spell(b, 0, 0); }
function nav(x, y) {        // every push lands on something: the nearest thing that way, and round to the other end when there is nothing further
  const bs = things(input.menu), c = document.activeElement; if (!bs.length) return; if (!bs.includes(c)) { pick(bs.find(b => b.classList.contains('go')) || bs[0]); return; } if (c.id === 'coin') { spell(c, x, y); return; } if (c.type === 'range' && x) { c.value = +c.value + x * +c.step; c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); return; }
  const box = b => { const q = b.getBoundingClientRect(); return { b, l: q.left, r: q.right, t: q.top, d: q.bottom, x: (q.left + q.right) / 2, y: (q.top + q.bottom) / 2 }; }, r = box(c), all = bs.filter(b => b !== c).map(box), row = q => Math.min(q.d, r.d) - Math.max(q.t, r.t) > Math.min(q.d - q.t, r.d - r.t) * .4, least = (a, f) => a.reduce((m, q) => !m || f(q) < f(m) ? q : m, null), side = q => Math.max(0, q.l - r.r, r.l - q.r) + Math.abs(q.x - r.x) * .15;
  let to; if (x) { to = least(all.filter(q => row(q) && (q.x - r.x) * x > 0), q => (q.x - r.x) * x)?.b || bs[(bs.indexOf(c) + x + bs.length) % bs.length]; }
  else { const on = all.filter(q => !row(q) && (q.y - r.y) * y > 0); if (on.length) to = least(on, q => Math.max(0, y > 0 ? q.t - r.d : r.t - q.d) + side(q) * 1.6).b; else { const off = all.filter(q => !row(q)); if (!off.length) { nav(y, 0); return; } const end = y > 0 ? Math.min(...off.map(q => q.y)) : Math.max(...off.map(q => q.y)); to = least(off.filter(q => Math.abs(q.y - end) < 30), side).b; } }
  if (to) pick(to);
}
/* ---------- sticks ----------
   A round dead zone, a middle that learns where a worn stick rests, help keeping a straight line straight, a gentle centre for fine aim
   and a quick edge for big turns. The turn eases in and stops almost at once, so he goes where he is pointed and stays there. */
const round = (x, y, dead) => { const m = Math.hypot(x, y); if (m < dead) return [0, 0]; const k = Math.min(1, (m - dead) / (.95 - dead)) / m; return [x * k, y * k]; };
const straight = (a, b, w) => { const s = Math.abs(b) * w; return Math.abs(a) <= s ? 0 : Math.sign(a) * (Math.abs(a) - s) / (1 - w * .7); };
const curve = m => .34 * m + .66 * m ** 2, turn = { x: 0, y: 0, edge: 0 }, rest = new Map(), seen = new Map(); let chosen = null, trig = [0, 0], lastShake = 0;
function centre(p, now) {      // learn the resting point, but only from a stick nobody is holding
  const a = [0, 1, 2, 3].map(i => +p.axes[i] || 0); if (p.remote) return a; let c = rest.get(p.index); if (!c) rest.set(p.index, c = { o: [0, 0, 0, 0], v: [0, 0, 0, 0], t: now });
  if (a.some((v, i) => Math.abs(v - c.v[i]) > .006 || Math.abs(v) > .2)) { c.v = a; c.t = now; } else if (now - c.t > 700) c.o = c.o.map((o, i) => o + (a[i] - o) * .1);
  return a.map((v, i) => Math.max(-1, Math.min(1, (v - c.o[i]) / (1 - Math.abs(c.o[i])))));
}
function pickPad(now) {        // several controllers can be paired at once: listen to whichever one is being used
  let all = []; try { all = [...(navigator.getGamepads?.() || [])].filter(g => g && g.connected && g.buttons.length > 9 && g.axes.length > 3); } catch { } const ph = phonePad(); if (ph) all.push(ph); if (split) all = [split.pad].filter(Boolean); input.pads = all.length;
  let best = null, bt = -1; for (const g of all) { const id = g.remote ? 'phone' : g.index, a = centre(g, now), use = g.buttons.some(b => b.pressed || b.value > .3) || Math.hypot(a[0], a[1]) > .3 || Math.hypot(a[2], a[3]) > .3; if (use) seen.set(id, now); const t = (seen.get(id) || 0) + (id === chosen ? 250 : 0); if (t > bt) { bt = t; best = [g, a, id]; } }
  if (!best) { chosen = null; return null; } if (best[2] !== chosen) { chosen = best[2]; prev = []; } return best;
}
const latch = []; let loveT = 0, P = null, dir = [0, 0], dirT = 0, lastS = 0, ticker = 0;
const val = (p, i) => p.buttons[i] ? (p.buttons[i].value || +p.buttons[i].pressed) : 0;
// Buttons are read about a hundred times a second, not once a picture, so a quick tap counts even when the picture is slow.
function sample() {
  if (input.off) { P = null; return; } const now = performance.now(), m = input.menu; dirT -= Math.min(now - lastS, 40); lastS = now; P = pickPad(now); if (!P) { dir = [0, 0]; return; } const [p, ax] = P, fresh = p.buttons.map((b, i) => val(p, i) > .5 && !(prev[i] > .5)); prev = p.buttons.map((b, i) => val(p, i)); if (fresh.some(Boolean)) input.setMode(false, true);
  if (!m) { fresh.forEach((f, i) => { if (f) latch[i] = 1; }); dir = [0, 0]; return; }
  let hx = val(p, 15) - val(p, 14), hy = val(p, 13) - val(p, 12); const hat = p.mapping !== 'standard' && p.axes.length > 9 ? Math.round((p.axes[9] + 1) * 3.5) : -1; if (hat >= 0 && hat < 8) { hx = [0, 1, 1, 1, 0, -1, -1, -1][hat]; hy = [-1, -1, 0, 1, 1, 1, 0, -1][hat]; }      // some browsers report the D-pad as a ninth stick
  const big = Math.hypot(ax[0], ax[1]), on = dir[0] || dir[1] ? .35 : .5; if (!hx && !hy && big > on) Math.abs(ax[0]) > Math.abs(ax[1]) ? hx = Math.sign(ax[0]) : hy = Math.sign(ax[1]); if (hx) hy = 0;
  if (hx !== dir[0] || hy !== dir[1]) { dir = [hx, hy]; if (hx || hy) { input.setMode(false, true); nav(hx, hy); dirT = 380; } } else if ((hx || hy) && dirT <= 0) { nav(hx, hy); dirT = 115; }
  if (Math.abs(ax[3]) > .2) { let e = document.activeElement; while (e && e !== m && e.scrollHeight <= e.clientHeight + 4) e = e.parentElement; (e && m.contains(e) ? e : m).scrollTop += ax[3] * 9; }      // the right stick scrolls a long page
  if (fresh[0]) { const bs = things(m), c = document.activeElement; if (c?.id === 'coin') pick(document.getElementById('cojoin')); else (bs.includes(c) ? c : bs.find(b => b.classList.contains('go')) || bs[0])?.click(); } else if (fresh[1]) input.back = 1; else if (fresh[2]) input.mask = 1; else if (fresh[9]) input.pause = 1;
}
export function poll(dt) {
  if (!ticker) ticker = setInterval(sample, 10); sample(); const k = c => K.has(c) ? 1 : 0, p = P?.[0], ax = P?.[1]; pad = p && !p.remote ? p : null;
  input.mx = T.mx + k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'); input.my = T.my + k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'); input.up = +k('Space'); input.down = k('KeyC') || k('ControlLeft'); input.boost = T.boost || T.over || k('ShiftLeft') || k('ShiftRight'); input.guide = T.guide || k('KeyE'); input.blast = T.blast || k('KeyG'); input.lx = dx * .0042; input.ly = dy * .0036; dx = dy = 0;
  if (T.mx || T.my) { const l = round(T.mx, T.my, .1); input.mx += straight(l[0], l[1], .28) - T.mx; input.my += l[1] - T.my; } let R_ = round(T.rx, T.ry, .08);
  input.lift = T.ry && Math.hypot(T.mx, T.my) < .15 && Math.abs(R_[1]) > .25 ? -R_[1] : 0;      // touch has no up and down buttons, so there the right stick also rises and sinks
  if (p) { const B = i => val(p, i), hit = i => { const h = latch[i]; latch[i] = 0; return h; }; const l = round(ax[0], ax[1], .12), q = round(ax[2], ax[3], .1); if (p.buttons.some(b => b.pressed) || Math.hypot(ax[0], ax[1]) > .35 || Math.hypot(ax[2], ax[3]) > .35) input.setMode(false, true); input.raw = { a: ax, b: p.buttons.map((b, i) => B(i)), id: p.remote ? 'Phone controller' : p.id }; trig = [B(6) > (trig[0] ? .15 : .3) ? 1 : 0, B(7) > (trig[1] ? .12 : .25) ? 1 : 0];
    input.mx += straight(l[0], l[1], .28); input.my -= l[1]; if (Math.hypot(...q) > Math.hypot(...R_)) R_ = q; input.up ||= B(0) > .5; input.down ||= B(1) > .5; if (!input.menu) { if (hit(12)) input.scan = 1; if (hit(14)) input.seek = 1; if (hit(13)) input.shield = 1; if (hit(15)) input.fists = 1; if (hit(4)) input.roll = 1; if (B(11) > .5) { const now = performance.now(); loveT ||= now; if (now - loveT > (p.remote ? -1 : 220) && loveT > 0) { input.love = 1; loveT = -1; } } else loveT = 0; }      // the right stick, pressed in and held a moment, so a hard push while steering does not set it off
    input.blast ||= trig[1];      // right trigger fires, left trigger or a stick click boosts
    if (hit(10)) sprint = true; if (p.remote ? !B(10) : Math.hypot(...l) < .4) sprint = false; input.boost ||= trig[0] || sprint; input.guide ||= B(3) > .5; if (hit(2) | hit(5)) input.smash = 1; if (B(8) > .5) { viewT ||= performance.now(); if (performance.now() - viewT > 450 && !back) { back = true; input.mask = 1; } } else { if (viewT > 0 && !back) input.view = 1; viewT = 0; back = false; }      // tap View for the helmet view, hold it to open the mask
    if (hit(9)) input.pause = 1;
    latch.length = 0; } else input.raw = null;
  // aim: stick to turning speed
  const m = Math.min(1, Math.hypot(...R_)); let x = straight(R_[0], R_[1], .07), y = straight(R_[1], R_[0], .05 + .13 * Math.abs(R_[0])); const g = curve(m) / (Math.hypot(x, y) || 1); x *= g; y *= g; turn.edge = m > .95 ? Math.min(1.35, turn.edge + dt * 2.7) : 0; const sp = input.sens * input.slow;
  const wx = x * (2.3 + 1.1 * Math.max(0, turn.edge - .35)) * sp, wy = y * (1.6 + .35 * Math.max(0, turn.edge - .35)) * sp * (input.flip ? -1 : 1), ease = (v, w) => v + (w - v) * (1 - Math.exp(-(Math.abs(w) > Math.abs(v) && w * v >= 0 ? 30 : 75) * dt)); turn.x = ease(turn.x, wx); turn.y = ease(turn.y, wy); if (!m && Math.abs(turn.x) < .01) turn.x = 0; if (!m && Math.abs(turn.y) < .01) turn.y = 0;
  input.turn = turn.x; input.aimX = x; input.aimY = y; input.lx += turn.x * dt; input.ly += turn.y * dt;
  if (input.boost && !wasBoost && !input.pad) { const n = performance.now(); if (n - boostAt < 330 && !input.menu) input.roll = 1; boostAt = n; } wasBoost = input.boost;      // two quick taps of Boost roll
  const l = Math.hypot(input.mx, input.my); if (l > 1) { input.mx /= l; input.my /= l; }
}
export const drain = () => { for (const k of EDGE.concat('smash', 'view', 'mask', 'back')) input[k] = 0; };
export const take = k => { const v = input[k]; input[k] = 0; return v; };
