// Two heroes on one screen. The page shows the game twice, side by side, and hands each half its own controller. The halves talk to each other directly, so no code and no internet are needed.
const n = +(/^#split=([12])$/.exec(location.hash)?.[1] || 0); let host = null; try { host = n && parent !== window && parent.SPLIT_HOST; } catch { }
export const split = host ? { n, get pad() { return host.pad(n); }, get kbd() { return host.seats[n - 1].kbd; }, mk: host.seats[n - 1].mk, end: () => host.end(), loaded: () => host.loaded(n) } : null;
if (split) {      // only one half can hold the browser's focus, so each half keeps track of its own selected button
  let cur = null; const real = HTMLElement.prototype.focus; document.documentElement.classList.add('split');
  const shown = () => cur && cur.isConnected && (cur.offsetParent || cur.tagName === 'CANVAS') ? cur : document.body;
  HTMLElement.prototype.focus = function (o) { cur?.classList.remove('sel'); cur = this; if (this.tagName !== 'CANVAS') this.classList.add('sel'); if (split.kbd) real.call(this, o); };
  Object.defineProperty(document, 'activeElement', { get: shown, configurable: true });
}
// the link between the halves: the same shape as wire.js
export function halfWire(role, on) {
  const i = role === 'host' ? 0 : 1, L = host.link; L[i] = on; const tell = () => L.forEach(o => o?.state({ online: true, peer: !!(L[0] && L[1]), direct: true })); setTimeout(tell);
  return { code: '', get direct() { return true; }, get ready() { return !!(L[0] && L[1]); }, send(t) { const o = L[1 - i]; if (!o) return false; setTimeout(() => o.data(t, true)); return true; }, close() { L[i] = null; L[1 - i]?.state({ online: true, peer: false, direct: true }); } };
}
/* ---------- the page around the two halves ---------- */
export function makeSplit({ pads, suits, stop, sound }) {
  const $ = s => document.querySelector(s), box = $('#join'), seats = [{}, {}]; let timer = 0, was = new Map(), leave = null, key = null;
  const connected = () => pads().filter(p => p && p.connected !== false && p.buttons.length > 9), id = p => p.remote ? 'phone' : p.index, find = k => connected().find(p => id(p) === k);
  const H = window.SPLIT_HOST = { seats, link: [null, null], up: 0,
    pad(k) { const s = seats[k - 1]; if (s.kbd) return null; let p = find(s.id); if (!p) { const o = seats[2 - k]; p = connected().find(q => id(q) !== o.id && q.buttons.some(b => b.pressed)); if (p) s.id = id(p); } return p || null; },      // a controller that went to sleep can come back with a new number
    loaded() { if (++H.up === 2) $('#halves').classList.add('on'); }, end() { location.hash = ''; location.reload(); } };
  const draw = () => seats.forEach((s, i) => { const e = box.children[0].querySelectorAll('.seat')[i]; e.classList.toggle('in', s.id !== undefined); e.classList.toggle('ready', !!s.ready); e.querySelector('p').textContent = s.id === undefined ? 'Press A on a controller, or Enter on the keyboard' : s.ready ? 'Ready' : s.kbd ? 'Arrow keys change suit. Enter when ready' : 'Left and right change suit. Press A when ready'; e.querySelector('b').textContent = s.id === undefined ? '' : suits[s.mk]; });
  const act = (who, a, kbd) => {      // a: go, back, left, right
    let i = seats.findIndex(s => s.id === who); if (i < 0) { if (a === 'go') { i = seats.findIndex(s => s.id === undefined); if (i < 0) return; Object.assign(seats[i], { id: who, kbd, ready: false, mk: i ? 3 : 1 }); sound.ready(); } else if (a === 'back') return close(); else return; }
    else { const s = seats[i]; if (a === 'go') { s.ready = true; sound.plates(); } else if (a === 'back') { sound.click(); if (s.ready) s.ready = false; else for (const q in s) delete s[q]; } else if (!s.ready) { s.mk = (s.mk - 1 + (a === 'left' ? 2 : 1)) % 3 + 1; sound.click(); } }
    draw(); if (seats.every(s => s.ready)) start();
  };
  const tick = () => { for (const p of connected()) { const k = id(p), v = i => p.buttons[i]?.pressed || p.buttons[i]?.value > .5, x = p.axes[0], now = { go: v(0) || v(9), back: v(1), left: v(14) || x < -.6, right: v(15) || x > .6 }, o = was.get(k); was.set(k, now); if (!o) continue; for (const a in now) if (now[a] && !o[a]) act(k, a, false); } };
  const keys = e => { const a = { Enter: 'go', Space: 'go', Escape: 'back', ArrowLeft: 'left', ArrowRight: 'right', KeyA: 'left', KeyD: 'right' }[e.code]; if (!a || e.repeat) return; e.preventDefault(); e.stopPropagation(); act('keys', a, true); };
  function close() { clearInterval(timer); removeEventListener('keydown', keys, true); box.hidden = true; sound.click(); leave?.(); }
  function start() {
    clearInterval(timer); removeEventListener('keydown', keys, true); box.hidden = true; stop(); const w = $('#halves'); w.hidden = false; w.replaceChildren(...[1, 2].map(k => { const f = document.createElement('iframe'); f.src = `${location.pathname}#split=${k}`; f.title = `Player ${k}`; f.allow = 'autoplay; gamepad; fullscreen'; return f; }));
    const hold = () => { const k = seats.findIndex(s => s.kbd), f = w.children[k < 0 ? 0 : k]; if (document.activeElement !== f) f.focus(); }; setInterval(hold, 400);
  }
  return { open(onLeave) { leave = onLeave; seats.forEach((s, i) => { for (const k in s) delete s[k]; }); was = new Map(); draw(); box.hidden = false; timer = setInterval(tick, 15); addEventListener('keydown', keys, true); } };
}
