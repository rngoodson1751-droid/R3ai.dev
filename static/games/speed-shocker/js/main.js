// Speed Shocker: boot, flight model, camera, HUD and the main loop.
import * as THREE from 'three';
import { V, C, PI, TAU, clamp, lerp, damp, smooth, clock, angDiff } from './util.js';
import { buildWorld } from './world.js';
import { Suit } from './suit.js';
import { isles, collide } from './terrain.js';
import { FX, makeComposer, beacon } from './fx.js';
import { makeMissions, FACTS } from './missions.js';
import { input, initInput, poll, take } from './input.js';
import { Blasters } from './blast.js';
import { phone, phoneStart, phoneSaved, phoneTell, qrSvg } from './phone.js';
import { audio, asleep, unlock, setSound, engine, quiet, sound, voice, hush, preload, setVolume, VOICES } from './audio.js';

const $ = s => document.querySelector(s), canvas = $('#c'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const mobile = matchMedia('(pointer:coarse)').matches, low = location.hash === '#low', tier = low ? 0 : mobile ? 1 : 2;
const Q = [
  { leaf: 1, gloomies: 4, skySize: 512, detail: .6, cloudPuffs: 4, clouds: 16, islets: 12, grass: 900, shadow: 0, shadowR: 60, msaa: 0, bloom: 0, particles: 700, debris: 40, people: 8, bubbles: 10, pr: 1 },
  { leaf: 2, gloomies: 5, skySize: 768, detail: .85, cloudPuffs: 5, clouds: 26, islets: 18, grass: 4200, shadow: 1024, shadowR: 58, msaa: 2, bloom: .5, particles: 1500, debris: 80, people: 14, bubbles: 18, pr: 1.6 },
  { leaf: 3, gloomies: 7, skySize: 1024, detail: 1.15, cloudPuffs: 7, clouds: 40, islets: 26, grass: 15000, shadow: 2048, shadowR: 85, msaa: 4, bloom: .6, particles: 2600, debris: 140, people: 22, bubbles: 28, pr: 1.75 }][tier];

/* ---------- save ---------- */
const KEY = 'speed-shocker-1'; let save = { mk: 1, done: 0, photons: [], found: [], sound: true, voice: true, vk: 'emma', vol: 1 };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
audio.on = save.sound; audio.voiceOn = save.voice; audio.voice = save.vk;
if (!VOICES.some(v => v[0] === save.vk)) save.vk = 'emma'; audio.voice = save.vk; audio.vol = save.vol;

/* ---------- HUD ---------- */
const NAMES = { clarus: 'C.L.A.R.U.S.', mari: 'Marigold', prof: 'Professor Cog', tim: 'Tim', juni: 'Juniper', coral: 'Captain Coral', prisma: 'Lady Prisma', mayor: 'Mayor Button' };
const hud = { q: [], busy: false, el: $('#com'),
  say(who, text) { if (!text) return; hud.q.push([who, text]); preload(hud.q); if (!hud.busy) hud.next(); },
  async next() { const n = hud.q.shift(); if (!n) { hud.busy = false; hud.who = null; hud.el.classList.remove('on'); return; } hud.busy = true; const [who, text] = n, tk = hud.tk = {}; hud.who = who; hud.el.classList.toggle('npc', who !== 'clarus'); hud.el.querySelector('b').textContent = NAMES[who]; hud.el.querySelector('span').textContent = text; hud.el.classList.add('on'); sound.blip(); const min = 1300 + text.length * 52, t0 = performance.now(); const ok = await voice(text, who); if (hud.tk !== tk) return; const left = (ok ? Math.min(min, 1500) : min) - (performance.now() - t0); setTimeout(() => hud.tk === tk && hud.next(), Math.max(ok ? 350 : 500, left)); },
  clear() { hud.q.length = 0; hud.tk = null; hush(); hud.busy = false; hud.who = null; hud.el.classList.remove('on'); },
  goal(t, n = 0, of = 0) { $('#goal b').textContent = t; const p = $('#pips'); p.replaceChildren(); if (of > 16) { const s = document.createElement('span'); s.textContent = `${n} of ${of} photons`; p.append(s); } else for (let i = 0; i < of; i++) { const e = document.createElement('i'); if (i < n) e.className = 'on'; p.append(e); } },
  toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(hud.tt); hud.tt = setTimeout(() => e.classList.remove('on'), 1900); },
  banner(t, s) { const e = $('#ban'); e.children[0].textContent = s; e.children[1].textContent = t; e.classList.add('on'); clearTimeout(hud.bt); hud.bt = setTimeout(() => e.classList.remove('on'), 2600); },
  win(name, n) { hud.banner(n >= mis.M.length ? 'Hero of the Isles' : 'Mission complete', name); },
  hint(k) { if (G.t < (hud.ht || 0)) return; hud.ht = G.t + 16; const B = k === 'blast'; hud.toast(input.touch ? (B ? 'Hold Blast!' : 'Tap Smash!') : input.pad ? (B ? 'Hold RT to blast!' : 'Press X to smash!') : B ? 'Hold the mouse button to blast!' : 'Press F to smash!'); },
  blastLine: () => input.touch ? 'Hold the purple Blast button to fire.' : input.pad ? 'Hold the right trigger to fire.' : 'Hold the mouse button to fire.',
  controlsLine: () => input.touch ? 'The left stick flies, and the right stick steers. Hold Guide and I’ll take you there.' : input.pad ? 'The left stick flies, and the right stick steers. Hold Y and I’ll take you there.' : 'W flies forward. Drag the mouse to look around. Hold E and I’ll take you there.',
  boostLine: () => input.touch ? 'Now hold the blue Boost button. Trust me.' : input.pad ? 'Now squeeze the left trigger to boost. Trust me.' : 'Now hold Shift to boost. Trust me.' };
function keysHelp() { const K = input.pad ? [['LS', 'Fly'], ['RS', 'Steer'], ['RT', 'Blast'], ['LT', 'Boost'], ['X  RB', 'Smash'], ['A  B', 'Up, down'], ['Y', 'Guide me'], ['LB', 'Helmet view']] : [['W A S D', 'Fly and steer'], ['Drag', 'Look around'], ['Shift', 'Boost'], ['Click', 'Blast'], ['F', 'Smash'], ['Space  C', 'Up, down'], ['E', 'Guide me'], ['V', 'Helmet view']]; const e = $('#keys'); e.replaceChildren(...K.flatMap(([a, b]) => { const k = document.createElement('kbd'), s = document.createElement('span'); k.textContent = a; s.textContent = b; return [k, s]; })); e.classList.remove('off'); hud.keyT = 26; }
const onMode = () => { document.body.classList.toggle('touch', input.touch); keysHelp(); };

/* C.L.A.R.U.S. face: a living ring of light; villagers get a simple badge in the same frame */
const face = $('#com canvas').getContext('2d'); function drawFace(t) { if (!hud.who) return; const x = face, c = hud.who === 'clarus'; x.clearRect(0, 0, 124, 124); x.save(); x.translate(62, 62); const a = audio.speaking ? 1 : .5; const g = x.createRadialGradient(0, 0, 4, 0, 0, 58); g.addColorStop(0, c ? 'rgba(190,240,255,.95)' : 'rgba(255,240,190,.95)'); g.addColorStop(.3, c ? 'rgba(50,130,255,.7)' : 'rgba(255,170,50,.7)'); g.addColorStop(1, 'rgba(10,10,60,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 58, 0, 7); x.fill();
  for (let r = 0; r < 3; r++) { x.beginPath(); for (let i = 0; i <= 72; i++) { const th = i / 72 * TAU, R = 27 + r * 9 + a * (5 - r) * Math.sin(th * (5 + r * 2) + t * (6 + r * 2)) * Math.sin(t * 9 + r + th); x[i ? 'lineTo' : 'moveTo'](Math.cos(th) * R, Math.sin(th) * R); } x.strokeStyle = c ? ['#ffffff', '#8fe0ff', '#4a8cff'][r] : ['#ffffff', '#ffe08a', '#ffab3a'][r]; x.lineWidth = 3 - r * .6; x.stroke(); }
  if (c) { for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(0, 0, 54, i * PI / 2 + t * .7, i * PI / 2 + .9 + t * .7); x.strokeStyle = ['#ff3a46', '#3a7bff', '#2ad05a', '#ffc83a'][i]; x.lineWidth = 5; x.stroke(); } } x.restore(); }

/* ---------- boot in visible stages ---------- */
const wait = () => new Promise(r => setTimeout(r, 20)), stage = async (p, m) => { $('#bar i').style.width = p + '%'; $('#msg').textContent = m; await wait(); };
let renderer, scene, camera, W, suit, fx, comp, mis, bea, bl;
const G = { pos: V(24, 6, 38), vel: V(), yaw: PI * 1.2, pitch: 0, target: V(), targetName: '', hasTarget: false, dash: 0, speed: 0, t: 0, save, store, flash(c, a) { const f = comp.film.flash.value, k = C(c); f.set(k.r, k.g, k.b, still ? a * .3 : a); }, kick(a) { G.shake = Math.max(G.shake || 0, still ? 0 : a); }, cheer() { G.cheerT = 3.6; fx.burst(G.pos, 90, ['#ff3a46', '#3a7bff', '#2ad05a', '#ffc83a'], 22, 1.2, 1.7, 6); fx.ring(G.pos, 20, '#ffd24a', .9); } };
let mode = 'title', cam = { yaw: PI * 1.2, pitch: -.1, idle: 9, fov: 62, pos: V(), look: V(), d: 7 }, ground = null, bank = 0, bodyYaw = PI * 1.2, bodyPitch = 0, bodyRoll = 0, lastYaw = 0, vis = false, boosting = false, slow = 0;

function wear(mk) { save.mk = mk; const old = suit; suit = new Suit(mk, tier > 0); suit.root.scale.setScalar(1.25); if (old) { suit.root.position.copy(old.root.position); suit.root.rotation.copy(old.root.rotation); scene.remove(old.root); old.root.traverse(o => { o.geometry?.dispose?.(); }); } scene.add(suit.root); document.querySelectorAll('[data-mk]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mk == mk)); store(); }

function size() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); comp.film.asp.value = w / h; fx.pm.uniforms.h.value = h * dpr * .8; }
let dpr = Math.min(devicePixelRatio || 1, Q.pr);

(async () => {
  await stage(6, 'Powering up the suit'); if (document.fonts?.ready) await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 900))]);
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch { $('#msg').textContent = 'This browser cannot show 3D graphics, so the suit cannot fly here. Try another browser or device.'; return; }
  renderer.shadowMap.enabled = Q.shadow > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(62, 1, .25, 4200); G.cam = camera;
  await stage(18, 'Lighting the galaxy'); W = G.W = buildWorld(renderer, scene, Q); await stage(62, 'Raising the islands'); G.scene = scene; G.hud = hud; fx = G.fx = new FX(scene, Q); bl = G.bl = new Blasters(G, Q); bea = beacon(); scene.add(bea); comp = makeComposer(renderer, scene, camera, Q); size(); addEventListener('resize', () => resize = true);
  await stage(74, 'Fitting the armor'); wear(save.mk); const P0 = W.on('cauldron', 0, 36); G.pos.set(P0.x, P0.y, P0.z); suit.root.position.set(P0.x, P0.y + 1.35, P0.z);
  mis = G.mis = makeMissions(G); W.setProgress(save.done); W.bubbles.forEach(b => b.popBubble = () => { b.gone = 9; b.visible = false; fx.burst(b.position, 34, ['#9fe8ff', '#ffb0f4', '#fff0a0'], 12, .6, .8, 3); sound.pop(); bl.charge(.02); }); save.photons.forEach(i => { if (W.photons[i]) W.photons[i].visible = false; }); initInput(canvas, onMode); onMode();
  await stage(88, 'Waking up C.L.A.R.U.S.'); frame(performance.now(), true); await stage(100, 'Ready'); $('#load').classList.add('off'); setTimeout(() => $('#load').remove(), 900); title(true);
  window.SS = G; G.suitTilt = () => bodyPitch; G.mis = mis; G.setMode = m => mode = m; G.C = cam; G.wear = wear; requestAnimationFrame(frame); document.title = 'Speed Shocker';
})();

/* ---------- menus ---------- */
function title(on) { $('#title').hidden = !on; $('#hud').classList.toggle('on', !on); input.menu = on ? $('#title') : null; mode = on ? 'title' : 'play'; if (on) { $('#play').textContent = save.done || save.photons.length ? 'Keep flying' : 'Fly'; $('#fresh').hidden = !(save.done || save.photons.length); suit.pose = 'hero'; const p = W.on('cauldron', 0, 36); G.pos.set(p.x, p.y, p.z); G.vel.set(0, 0, 0); bodyYaw = PI * .07; G.titleT = 0; quiet(); setTimeout(() => $('#play').focus({ preventScroll: true }), 50); } }
document.querySelectorAll('[data-mk]').forEach(b => b.addEventListener('click', () => { unlock(); sound.click(); wear(+b.dataset.mk); suit.pose = 'hero'; suit.snap = true; fx.zap(.5); fx.burst(suit.root.position, 50, ['#ffd24a', '#6fd0ff'], 9, .5, .8, 2); }));
function play() { unlock(); sound.boost(); title(false); canvas.focus({ preventScroll: true }); cam.yaw = PI * 1.24; cam.pitch = -.05; G.vel.set(0, 16, 0); fx.ring(G.pos, 14, '#6fd0ff', .7); fx.burst(G.pos, 60, ['#6fd0ff', '#ffffff'], 14, .7, .8, 3); keysHelp(); if (mis.mode === 'idle') mis.go(save.done); }
$('#play').addEventListener('click', play); $('#fresh').addEventListener('click', () => { save.done = 0; save.photons = []; save.found = []; store(); save.blast = 0; W.setProgress(0); bl.clear(); bl.power = 0; W.grumble.friendly = 0; for (const k of ['frogs', 'protons']) { W[k]?.forEach(m => scene.remove(m)); W[k] = null; } if (W.finn) { scene.remove(W.finn); W.finn = null; } W.photons.forEach(p => p.visible = true); mis.quit(); mis.mode = 'idle'; hud.clear(); play(); });
function pause(on) { if (on === (mode === 'pause')) return; mode = on ? 'pause' : 'play'; $('#menu').hidden = !on; if (!on) $('#plost').hidden = true; document.body.classList.toggle('paused', on); input.menu = on ? $('#menu') : null; if (on) { quiet(); hush(); menu(); $('#resume').focus({ preventScroll: true }); } else canvas.focus({ preventScroll: true }); }
function menu() {
  $('#list').replaceChildren(...mis.M.map((m, i) => { const b = document.createElement('button'), s = document.createElement('small'), ok = i <= save.done; b.className = 'cut' + (i < save.done ? ' done' : ''); b.disabled = !ok; b.append(m.name); s.textContent = i < save.done ? 'Done. Play again' : i === save.done ? 'Up next' : 'Locked'; b.append(s); b.onclick = () => { sound.click(); hud.clear(); pause(false); if (i === 7) W.grumble.friendly = 0; if (i === 8) W.sunny.visible = false; bl.clear(); mis.go(i); if (m.who && i < save.done) mis.begin(); }; return b; }), ...(save.done >= mis.M.length ? [(() => { const b = document.createElement('button'); b.className = 'cut'; b.textContent = 'Free flight'; b.onclick = () => { hud.clear(); pause(false); mis.go(mis.M.length); }; return b; })()] : []));
  $('#snd').textContent = audio.on ? 'Sound on' : 'Sound off'; $('#vce').textContent = audio.voiceOn ? 'Voices on' : 'Voices off'; $('#vol').value = audio.vol; document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === audio.voice));
  $('#found').textContent = (save.found.length ? save.found.map(i => FACTS[i][0]).join(', ') : 'None yet. Fly close to an island to scan it') + `. Smiling photons: ${save.photons.length} of 60.`;
}
$('#resume').onclick = () => { sound.click(); pause(false); }; $('#swap').onclick = () => { sound.click(); wear(save.mk === 1 ? 2 : 1); pause(false); fx.zap(.8); sound.boost(); };
$('#snd').onclick = () => { setSound(save.sound = !audio.on); store(); menu(); }; $('#vce').onclick = () => { audio.voiceOn = save.voice = !audio.voiceOn; if (!audio.voiceOn) hush(); store(); menu(); };
let aud = 0; const AUDITION = ['Systems online. Ready when you are, Captain River.', 'Nicely done. Your flight control is improving.', 'Rather good shooting, Captain.', 'Mission complete. Rather brilliant flying, Captain.'];
$('#vpk').append(...VOICES.map(([k, n]) => { const b = document.createElement('button'); b.className = 'ghost cut'; b.dataset.v = k; b.textContent = n; b.onclick = () => { audio.voice = save.vk = k; audio.voiceOn = save.voice = true; if (!audio.on) setSound(save.sound = true); store(); menu(); voice(AUDITION[aud++ % 4], 'clarus'); }; return b; }));
$('#vol').oninput = e => { setVolume(save.vol = +e.target.value); store(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(true); });

G.breakIt = (b, dir) => { b.broken = 1; fx.shatter(b.position, Q.debris / 3 | 0, dir, 26, 1.1); fx.burst(b.position, 110, ['#ff3ad0', '#b04aff', '#ffd24a'], 34, 1.2, 1.3, 9); fx.ring(b.position, 26, '#ff8af0', .7, camera.position); sound.smash(); G.kick(1); bl.charge(.1); };
G.solidTop = (x, z) => { let y = -999; for (const id in isles) { const I = isles[id]; if (Math.hypot(x - I.x, z - I.z) < I.r * 1.1) y = Math.max(y, I.top(x, z)); } return y; };
/* ---------- full screen ---------- */
const root = document.documentElement, fsOn = () => document.fullscreenElement || document.webkitFullscreenElement, installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
const fsBtns = [...document.querySelectorAll('[data-fs]')]; if (installed && !fsOn()) fsBtns.forEach(b => b.hidden = true);
async function toggleFull() { sound.click(); const req = root.requestFullscreen || root.webkitRequestFullscreen; try { if (fsOn()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { if (!req) throw 0; await req.call(root, { navigationUI: 'hide' }); } } catch { if (mode === 'play') pause(true); $('#fshow').hidden = false; $('#fsok').focus(); } }      // iPhones refuse, so show the Home Screen steps instead
fsBtns.forEach(b => b.addEventListener('click', toggleFull)); $('#fsok').onclick = () => { $('#fshow').hidden = true; };
const fsMark = () => { const on = !!fsOn(); fsBtns.forEach(b => { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen'); b.querySelector('path').setAttribute('d', on ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6'); const s = b.querySelector('span'); if (s) s.textContent = on ? 'Leave full screen' : 'Full screen'; }); resize = true; }; for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, fsMark);

/* ---------- phone controller ---------- */
const padUrl = () => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}pad/#${phone.code}`; let linkFrom = null;
function phoneEvent(k) {
  if (k === 'on') { input.setMode(false, true); if (!$('#link').hidden) phoneDialog(false); hud.toast('Phone controller connected'); sound.ready(); $('#pnote').textContent = asleep() ? 'Phone connected. Click the screen once to turn the sound on.' : 'Phone connected. Press A to fly.'; $('#pnote').hidden = false; }
  if (k === 'off') { $('#pnote').hidden = true; if (mode === 'play') { pause(true); $('#plost').hidden = false; } }
  $('#lstat').textContent = k === 'replaced' ? 'The game was opened in another window, and that one has the controller now.' : phone.on ? 'Connected' : phone.online ? 'Waiting for your phone' : 'Getting ready';
}
function phoneDialog(on) { if (on) { unlock(); sound.click(); if (mode === 'play') pause(true); phoneStart(phoneEvent); $('#lcode').textContent = phone.code; $('#lqr').innerHTML = qrSvg(padUrl()); $('#laddr').textContent = padUrl().replace(/^https?:\/\//, '').replace(/#.*/, ''); linkFrom = input.menu; phoneEvent('state'); $('#link').hidden = false; input.menu = $('#link'); $('#lok').focus({ preventScroll: true }); } else { $('#link').hidden = true; input.menu = linkFrom; input.menu?.querySelector('.go')?.focus({ preventScroll: true }); } }
const smallPhone = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600;      // a phone cannot be both the screen and the pad
document.querySelectorAll('[data-phone]').forEach(b => { b.hidden = !phone.supported || smallPhone; b.onclick = () => phoneDialog(true); }); $('#lok').onclick = () => { sound.click(); phoneDialog(false); };
if (phoneSaved() && !smallPhone) phoneStart(phoneEvent); for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (phone.on && asleep()) { unlock(); $('#pnote').textContent = 'Phone connected. Press A to fly.'; } });

/* ---------- flight ---------- */
const f = V(), rt = V(), wish = V(), foot = V(), tv = V(), tv2 = V(), UP = V(0, 1, 0);
const solid = p => { for (const id in isles) { const I = isles[id], d = Math.hypot(p.x - I.x, p.z - I.z); if (d < I.r + 4 && p.y > I.y - I.depth && p.y < (id === 'castle' && d < 24 ? I.y + 60 : I.top(p.x, p.z) + 2)) return true; } return Math.hypot(p.x, p.z) < 11 && p.y > 0 && p.y < 14; };
function fly(dt) {
  const st = Math.hypot(input.mx, input.my); if (input.lx || input.ly) cam.idle = 0; else cam.idle += dt;
  cam.yaw -= input.lx; { const top = input.touch || input.pad ? .95 : 1.2; cam.pitch = clamp(cam.pitch - input.ly, -top, top); }
  let mx = input.mx, my = input.my, up = input.up - input.down || (input.lift || 0) * .8, guide = input.guide && G.hasTarget; boosting = input.boost && !(G.dash > 0);
  // The left stick is the throttle: any push sends him forward, laid out flat, and the right stick aims him. Straight back is the brake.
  const sticks = input.touch || input.pad, brake = my < -.6 && Math.abs(mx) < .6, go = st > .12 && !brake && !guide; G.off = Math.max(0, (G.off || 0) - dt);
  if (go) my = Math.max(.6, Math.min(1, st * 1.1)); else if (brake) my = -.3;
  cam.yaw -= mx * dt * (sticks ? .75 : boosting ? 1.25 : 1.75);
  tv.copy(G.target).sub(G.pos); const td = tv.length(), th = Math.hypot(tv.x, tv.z);
  if (guide) { let ty = Math.atan2(tv.x, tv.z), tp = Math.atan2(tv.y, th); tv2.copy(tv).normalize(); for (const k of [14, 30, 48]) if (k < td - 12) { foot.copy(G.pos).addScaledVector(tv2, k); if (solid(foot)) { tp = Math.max(tp, .75); break; } } cam.yaw += angDiff(cam.yaw, ty) * (1 - Math.exp(-3.2 * dt)); cam.pitch = damp(cam.pitch, tp, 3, dt); my = td > 9 + (G.standoff || 0) ? 1 : 0; mx = 0; if (td > 120) boosting = true; }
  else if (cam.idle > (sticks ? 2.2 : 1.2) && st > .3) { let want = -.04; if (G.hasTarget && go && Math.abs(angDiff(cam.yaw, Math.atan2(tv.x, tv.z))) < .7 && td < 320) want = clamp(Math.atan2(tv.y, th), -.8, .8); cam.pitch = damp(cam.pitch, want, 1.3, dt); }     // gentle altitude help
  if (boosting && st < .15 && !guide) my = 1;
  const cp = Math.cos(cam.pitch); f.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp); rt.set(-Math.cos(cam.yaw), 0, Math.sin(cam.yaw));
  // running start, then a leap into flight
  let grounded = ground !== null && G.pos.y - ground < .25 && up <= 0 && !boosting && !guide && G.off <= 0; G.runT = grounded && go && !(G.landT > 0) ? (G.runT || 0) + dt : 0;
  if (G.runT > .3 && input.ly <= 0) { G.off = .7; G.runT = 0; grounded = false; G.vel.y = 15; cam.pitch = Math.max(cam.pitch, .1); f.y = Math.max(f.y, .1); sound.dash(); fx.ring(tv2.copy(G.pos).setY(G.pos.y + .4), 9, '#6fd0ff', .5); } if (grounded) { f.y = 0; f.normalize(); }
  const max = (boosting ? (save.mk === 2 ? 86 : 80) : grounded ? 13 : 32) * (guide && td < 40 ? clamp(td / 40, .25, 1) : 1); wish.set(0, 0, 0).addScaledVector(f, my).addScaledVector(rt, mx * (sticks ? .2 : .4)); if (wish.length() > 1) wish.normalize(); wish.multiplyScalar(max); wish.y += up * 24; if (grounded && wish.y <= 0) wish.y = -3;
  if (take('smash') && G.dash <= -.28) { let best = null, bd = 48; for (const b of G.breakables) { if (b.broken) continue; tv2.copy(b.position).sub(G.pos); tv2.y += b.r * .4; const d = tv2.length(); if (d < bd && (tv2.normalize().dot(f) > .25 || d < 16)) { bd = d; best = b; } } G.dash = best ? Math.max(.4, bd / 90 + .12) : .42; G.dashD = (best ? tv2.copy(best.position).setY(best.position.y + best.r * .4).sub(G.pos) : tv2.copy(f)).normalize().clone(); sound.dash(); fx.zap(.6); fx.ring(G.pos, 10, '#ffd24a', .4, camera.position); G.kick(.25); }
  G.dash -= dt; if (G.dash > 0) G.vel.lerp(tv2.copy(G.dashD).multiplyScalar(96), 1 - Math.exp(-22 * dt)); else G.vel.lerp(wish, 1 - Math.exp(-(go ? boosting ? 4.6 : 6.5 : up || guide || boosting ? 2.6 : 2.2) * dt * (grounded ? 3 : 1)));
  if (boosting && !G.wasB) { sound.boost(); fx.ring(tv2.copy(G.pos).addScaledVector(G.vel, .05), 13, '#6fd0ff', .5, camera.position); G.kick(.3); } G.wasB = boosting;
  G.pos.addScaledVector(G.vel, dt); foot.copy(G.pos); const r = collide(foot, G.vel, 1.1); G.pos.copy(foot); ground = r.ground; if (r.hit > 20 && ground !== null && Math.abs(G.pos.y - ground) < .3 && G.vel.y > -4 && !G.landT) { G.landT = .85; G.vel.multiplyScalar(.15); sound.land(); fx.ring(tv2.copy(G.pos).setY(G.pos.y + .4), 16, '#ffd24a', .7); fx.burst(G.pos, 60, ['#ffd24a', '#6fd0ff', '#ff8af0'], 16, .7, .8, 9); fx.zap(.5); G.kick(.8); } else if (r.hit > 16) { sound.thud(); fx.burst(G.pos, 24, ['#ffd24a', '#ffffff'], 9, .45, .5, 8); G.kick(.35); }
  if (G.pos.y < -120) { G.vel.y += 90 * dt; } if (G.pos.y > 330) G.vel.y -= 40 * dt; const far = Math.hypot(G.pos.x, G.pos.z); if (far > 620) { G.vel.x -= G.pos.x / far * 90 * dt; G.vel.z -= G.pos.z / far * 90 * dt; if (!G.edge) { G.edge = 1; hud.say('clarus', 'Nothing but deep space out here. Let’s turn around.'); } } else if (far < 500) G.edge = 0;
  // things that break
  const sp = G.speed = G.vel.length(); G.breakCd = Math.max(0, (G.breakCd || 0) - dt); for (const b of G.breakables) if (!b.broken && b.position.distanceTo(G.pos) < b.r + 2.4) { if (G.breakCd > 0) continue; if (G.dash > -.12 || sp > 42) { G.breakIt(b, tv2.copy(G.vel).normalize()); slow = .12; G.vel.multiplyScalar(.45); G.dash = 0; fx.zap(.5); } else { tv2.copy(G.pos).sub(b.position).normalize(); G.vel.addScaledVector(tv2, 20 * dt + .6); } }
  // photons to collect
  for (const p of W.photons) if (p.visible) { const d = p.position.distanceTo(G.pos); if (d < 22) p.position.lerp(G.pos, 1 - Math.exp(-(26 - d) * .16 * dt)); if (d < 3.4) { p.visible = false; save.photons.push(p.pid); store(); sound.chime(); fx.burst(p.position, 26, ['#ffd24a', '#fff3c0'], 9, .7, .8, 0); const n = save.photons.length; if (mis.free) hud.goal('Explore the isles', n, 60); else hud.toast(n === 1 ? 'Smiling photon!' : `${n} photons`); if (n === 10) hud.say('clarus', 'Ten photons. A photon is the smallest piece of light there is.'); if (n === 30) hud.say('clarus', 'Thirty photons! You’re positively glowing.'); if (n === 60) { hud.say('clarus', 'All sixty photons. River, you caught the light.'); G.cheer(); sound.win(); } } else if (d > 26) { p.position.x = damp(p.position.x, p.b.x, 1, dt); p.position.z = damp(p.position.z, p.b.z, 1, dt); } }
  // new places
  if (!hud.busy && mis.mode !== 'wait') FACTS.forEach(([n, q, rad, fact], i) => { if (hud.busy || save.found.includes(i)) return; const I = q(W); if (Math.hypot(G.pos.x - I.x, G.pos.z - I.z) < rad && Math.abs(G.pos.y - I.y) < 70) { save.found.push(i); store(); hud.toast('Found: ' + n); hud.say('clarus', fact); } });
  G.landT = Math.max(0, (G.landT || 0) - dt); if (G.landT > 0 && !boosting) G.vel.multiplyScalar(Math.exp(-6 * dt));
  if (boosting && !G.rollB && Math.abs(input.mx) > .6) G.roll = -Math.sign(input.mx) * TAU; G.rollB = boosting; G.roll = Math.abs(G.roll || 0) < .02 ? 0 : damp(G.roll, 0, 5, dt);
  G.flat = damp(G.flat || 0, (go || guide || boosting) && !grounded && my > 0 ? 1 : 0, go ? 7 : 3.5, dt); pose(dt, sp, grounded, st, up); f.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)); bl.update(dt, !!input.blast, f, suit, !vis);
}
function pose(dt, sp, grounded, st, up) {
  const hs = Math.hypot(G.vel.x, G.vel.z), k = grounded ? 0 : Math.max(smooth(9, 30, sp), G.flat); G.cheerT = (G.cheerT || 0) - dt;
  const vy = sp > 4 && hs > 2 ? Math.atan2(G.vel.x, G.vel.z) : cam.yaw; let turn = angDiff(bodyYaw, G.cheerT > 0 && sp < 8 ? cam.yaw + PI : vy); bodyYaw += turn * (1 - Math.exp(-(G.dash > 0 ? 20 : 11) * dt));
  const yr = angDiff(lastYaw, bodyYaw) / Math.max(dt, .001); lastYaw = bodyYaw; bank = damp(bank, clamp(-yr * .5 + input.mx * .35, -1.05, 1.05) * k, 5, dt);
  const el = Math.atan2(G.vel.y, Math.max(hs, .01)); bodyPitch = damp(bodyPitch, grounded ? 0 : lerp(clamp(hs * .02, 0, .3), PI / 2 - el * .95, k) * 1, G.dash > 0 ? 18 : 8, dt);
  suit.run = grounded ? clamp(hs / 11) : 0; suit.pose = G.cheerT > 0 && sp < 30 ? 'cheer' : G.dash > 0 ? 'smash' : grounded ? (G.landT > .12 ? 'land' : 'hero') : sp > 48 ? 'boost' : k > .35 ? 'fly' : 'hover';
  suit.thrust = grounded ? 0 : G.dash > 0 ? 1.2 : boosting ? 1 : .22 + k * .35 + Math.max(0, up) * .3; const R = suit.root; R.position.copy(G.pos); R.position.y += 1.36 + (grounded ? Math.abs(Math.sin(suit.runPhase)) * .1 * suit.run : Math.sin(G.t * 1.8) * .12 * (1 - k)); if (G.landT > .12 && grounded) R.position.y -= .42 * Math.min(1, G.landT * 4); R.rotation.set(bodyPitch, bodyYaw, bank + (bodyPitch < .5 ? G.roll || 0 : 0)); if (bodyPitch >= .5 && G.roll) R.rotateY(-G.roll); suit.update(dt, 0);
  engine(suit.thrust, sp); audio.energy = damp(audio.energy, clamp((boosting ? .75 : .1) + (G.breakables.length || G.bosses?.length || input.blast ? .5 : 0) + sp / 160), .8, dt);
}
function chase(dt) {
  const b = smooth(35, 80, G.speed), port = camera.aspect < 1; cam.fov = damp(cam.fov, (port ? 74 : 60) + (vis ? 16 : 0) + b * 20, 4, dt); camera.fov = cam.fov; const cp = Math.cos(cam.pitch); f.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp);
  suit.root.visible = !vis;
  if (vis) { suit.b.head.getWorldPosition(cam.pos); cam.pos.addScaledVector(f, .5); camera.position.copy(cam.pos); camera.up.set(0, 1, 0); camera.lookAt(tv.copy(cam.pos).addScaledVector(f, 10)); camera.rotateZ(-bank * .35); }
  else { cam.d = damp(cam.d, 8.4 + b * 2.6 + (port ? 2.4 : 0) + (G.carry.length || G.tow ? 2.5 : 0), 3, dt); cam.side = damp(cam.side || 0, bl.aim * (port ? 1.5 : 2.6), 6, dt); tv.copy(G.pos); tv.y += 2.5 + cam.side * .25; tv.addScaledVector(rt.set(-Math.cos(cam.yaw), 0, Math.sin(cam.yaw)), cam.side); tv2.copy(tv).addScaledVector(f, -cam.d); tv2.y += .9; for (const id in isles) { const I = isles[id]; if (Math.hypot(tv2.x - I.x, tv2.z - I.z) < I.r * 1.05) { const y = I.top(tv2.x, tv2.z) + .7; if (tv2.y < y && G.pos.y > y - 5) tv2.y = y; } } cam.pos.lerp(tv2, 1 - Math.exp(-(14 - b * 4) * dt)); if (cam.pos.distanceTo(tv2) > 30) cam.pos.copy(tv2); camera.position.copy(cam.pos); camera.up.set(0, 1, 0); camera.lookAt(tv.addScaledVector(f, 7)); camera.rotateZ(-bank * .16); }
  G.shake = damp(G.shake || 0, 0, 5, dt); if (G.shake > .01) { const s = G.shake * .5; camera.position.x += (Math.random() - .5) * s; camera.position.y += (Math.random() - .5) * s; camera.rotation.z += (Math.random() - .5) * s * .06; }
  camera.updateProjectionMatrix(); const o = fx.speed; o.position.copy(camera.position); o.quaternion.copy(camera.quaternion); o.material.uniforms.o.value = still ? 0 : smooth(40, 80, G.speed);
  comp.film.blur.value = still ? 0 : damp(comp.film.blur.value, b + (G.dash > 0 ? .8 : 0), 8, dt); comp.film.visor.value = damp(comp.film.visor.value, vis ? 1 : 0, 8, dt);
}
function marker() {
  const m = $('#mark'); bea.visible = m.hidden = false; if (!G.hasTarget) { bea.visible = false; m.hidden = true; return; } const d = G.pos.distanceTo(G.target); bea.position.copy(G.target); bea.position.y -= 3; bea.visible = d > 45;
  tv.copy(G.target).applyMatrix4(camera.matrixWorldInverse); const back = tv.z > 0; tv.applyMatrix4(camera.projectionMatrix); let x = tv.x, y = tv.y; if (back) { x = -x; y = -y; const l = Math.max(Math.abs(x), Math.abs(y), .01); x /= l; y /= l; x *= 2; y *= 2; } const mx = 1 - 150 / innerWidth, off = Math.abs(x) > mx || y > .62 || y < -.55, ang = Math.atan2(x * camera.aspect, y); if (off) { const s = Math.min(mx / Math.max(Math.abs(x), .001), y > 0 ? .62 / Math.max(y, .001) : .5 / Math.max(-y, .001)); x *= Math.min(1, s); y *= Math.min(1, s); }
  m.style.transform = `translate(${(x * .5 + .5) * innerWidth}px,${(-y * .5 + .5) * innerHeight}px)`; m.style.opacity = d < 16 ? .25 : 1; $('#arw').setAttribute('transform', off ? `rotate(${ang * 180 / PI})` : 'rotate(180) translate(0,-1)'); m.querySelector('span').textContent = `${G.targetName} ${Math.round(d)} m`;
}

/* ---------- loop ---------- */
let resize = false, last = 0, acc = 0, nF = 0, sT = 0; const heels = [V(), V()];
function frame(now, once) {
  if (once !== true) requestAnimationFrame(frame); const raw = Math.min(.25, (now - last) / 1000 || .016); last = now; let dt = Math.min(raw, .05); poll(dt);
  if (take('pause') && (mode === 'play' || mode === 'pause')) pause(mode === 'play'); if (mode === 'pause') { take('smash'); take('view'); return; }
  if (slow > 0) { slow -= dt; dt *= .18; } G.t += dt; clock.value = G.t; const t = G.t;
  if (mode === 'title') { take('smash'); take('view'); G.titleT += dt; const port = camera.aspect < 1, a = PI * .05 + Math.sin(t * .16) * .34 + (port ? 0 : .0), R = port ? 7.4 : 6.1; ground = G.pos.y; suit.pose = 'hero'; suit.run = 0; suit.thrust = .16; suit.root.position.set(G.pos.x, G.pos.y + 1.36, G.pos.z); suit.root.rotation.set(0, bodyYaw, 0); suit.update(dt, Math.sin(t * .5) * .16); camera.up.set(0, 1, 0); camera.fov = port ? 52 : 40; camera.position.set(G.pos.x + Math.sin(a) * R, G.pos.y + 1.0 + Math.sin(t * .2) * .2, G.pos.z + Math.cos(a) * R); tv.set(G.pos.x, G.pos.y + (port ? 1.75 : 1.62), G.pos.z); if (!port) { rt.set(Math.cos(a), 0, -Math.sin(a)); tv.addScaledVector(rt, -1.25 * Math.min(1.4, camera.aspect / 1.6)); } camera.lookAt(tv); camera.updateProjectionMatrix(); cam.pos.copy(camera.position); comp.film.blur.value = 0; fx.speed.material.uniforms.o.value = 0; bea.visible = false; lastYaw = bodyYaw; }
  else { if (take('view')) { vis = !vis; $('#visor').classList.toggle('on', vis); sound.click(); } fly(dt); mis.update(dt, t); chase(dt); marker(); $('#spd span').textContent = Math.round(G.speed * 3.6 * 2); const pw = Math.round(bl.power * 100); if (pw !== hud.pw) { hud.pw = pw; $('#pow i').style.width = pw + '%'; document.body.classList.toggle('mega', pw >= 100); phoneTell({ mega: pw >= 100 }); } if (hud.keyT > 0 && (hud.keyT -= dt) <= 0) $('#keys').classList.add('off'); if (G.tow) { for (let i = 0; i < 2; i++) { tv.lerpVectors(G.pos, G.tow.position, Math.random()); tv.y += 1; fx.emit(tv, tv2.set(0, 0, 0), C('#5fd0ff'), .5, .35); } } if (G.party > 0) { G.party -= dt; if (Math.random() < dt * 3) { tv.copy(G.pos).add(tv2.set((Math.random() - .5) * 130, 15 + Math.random() * 45, (Math.random() - .5) * 130)); const c = ['#ff3a6a', '#3aa0ff', '#4aff7a', '#ffd23a', '#d06aff'][Math.random() * 5 | 0]; fx.burst(tv, 110, [c, '#ffffff', c], 34, 1.8, 1.9, 5); sound.ring(); } } }
  G.titleOff = 0; suit.root.updateMatrixWorld(true); ['L', 'R'].forEach((s, i) => suit.flames[i * suit.flames.length / 2].getWorldPosition(heels[i])); W.grumble.update && mode === 'title' && W.grumble.update(t, dt, 0);
  fx.update(dt, heels, tv2.copy(suit.root.position), camera, mode === 'play' && !vis ? smooth(18, 60, G.speed) * .9 : 0); W.tick(t, dt, mode === 'title' ? G.pos : G.pos, camera); comp.film.flash.value.w = Math.max(0, comp.film.flash.value.w - dt * 2.4); drawFace(t);
  if (G.free) { camera.position.set(...G.free[0]); camera.lookAt(...G.free[1]); camera.fov = G.free[2] || 60; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); W.tick(t, 0, tv.set(...(G.free[3] || G.free[1])), camera); }
  if (G.mute) return; if (resize) { resize = false; size(); } renderer.info.reset(); comp.render(dt);
  // keep it smooth: trade resolution for frame rate. Only ever steps down, and only right before a draw (see above), so the picture never blanks.
  if (once !== true) { acc += raw; nF++; sT += raw; if (sT > 3) { G.fps = nF / acc; if (G.fps < 42 && dpr > .7 && G.t > 4) { dpr = Math.max(.7, dpr * .85); resize = true; } acc = nF = sT = 0; } }
}
