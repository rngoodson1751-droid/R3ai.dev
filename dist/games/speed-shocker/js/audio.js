// All sound is synthesised here: score, boosters, chimes, smashes. Voices go through voice().
import { beat, songs, bars } from './folk.js';
let A = null, master, music, sfx, verb, verbM, jet, jetF, windF, wind, nbuf;
export const audio = { on: true, voiceOn: true, voice: 'emma', vol: 1, speaking: false };
const mtof = m => 440 * 2 ** ((m - 69) / 12);

export function unlock() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }   // keep sound on when an iPhone's silent switch is set
  if (A) { A.resume?.(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; A = new X();
  master = A.createGain(); master.gain.value = audio.on ? .8 : 0; const cmp = A.createDynamicsCompressor(); master.connect(cmp).connect(A.destination); music = A.createGain(); music.gain.value = audio.mate ? 0 : .32; sfx = A.createGain(); sfx.gain.value = .75; music.connect(master); sfx.connect(master);
  nbuf = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = A.createBuffer(2, A.sampleRate * 2.6, A.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3; } verb = A.createConvolver(); verb.buffer = ir; const vg = A.createGain(); vg.gain.value = .5; verb.connect(vg).connect(master); verbM = A.createConvolver(); verbM.buffer = ir; const vm = A.createGain(); vm.gain.value = .5; verbM.connect(vm).connect(music);
  const loop = (type, f, q) => { const s = A.createBufferSource(); s.buffer = nbuf; s.loop = true; const b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = A.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(sfx); s.start(); return [g, b]; };
  [jet, jetF] = loop('lowpass', 300, 2); [wind, windF] = loop('bandpass', 600, .6); next = A.currentTime + .1; setInterval(score, 120);
}
export const asleep = () => !A || A.state !== 'running';
export function setSound(on) { audio.on = on; if (master) master.gain.setTargetAtTime(on ? .8 : 0, A.currentTime, .05); if (!on) hush(); }
export function engine(thrust, speed) { if (!A) return; const t = A.currentTime; jet.gain.setTargetAtTime(.05 + thrust * .32, t, .08); jetF.frequency.setTargetAtTime(160 + thrust * 900, t, .1); wind.gain.setTargetAtTime(Math.min(.3, speed / 260), t, .15); windF.frequency.setTargetAtTime(350 + speed * 16, t, .15); }
export function quiet() { if (A) { jet.gain.setTargetAtTime(0, A.currentTime, .1); wind.gain.setTargetAtTime(0, A.currentTime, .1); } }

function tone(f, t, dur, type, vol, out, f2, wet = .4) { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0004, t + dur); o.connect(g).connect(out); if (wet) { const w = A.createGain(); w.gain.value = wet; g.connect(w).connect(verb); } o.start(t); o.stop(t + dur + .05); }
function hiss(t, dur, f0, f1, vol, type = 'bandpass') { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = nbuf; b.type = type; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(b).connect(g).connect(sfx); g.connect(verb); s.start(t, Math.random()); s.stop(t + dur); }
let chimeN = 0;
export const sound = {
  chime() { if (!A) return; const t = A.currentTime, s = [0, 2, 4, 7, 9, 12, 14, 16][chimeN++ % 8]; tone(mtof(76 + s), t, .7, 'sine', .22, sfx); tone(mtof(88 + s), t + .05, .6, 'sine', .1, sfx); },
  ring() { if (!A) return; const t = A.currentTime;[0, 4, 7, 12].forEach((s, i) => tone(mtof(72 + s), t + i * .045, .6, 'triangle', .16, sfx)); hiss(t, .5, 800, 5000, .1); },
  boost() { if (!A) return; const t = A.currentTime; hiss(t, 1.1, 180, 2600, .5); tone(60, t, .7, 'sawtooth', .16, sfx, 190, .2); },
  dash() { if (!A) return; const t = A.currentTime; hiss(t, .35, 3500, 400, .35); tone(900, t, .25, 'square', .05, sfx, 120, .3); },
  smash() { if (!A) return; const t = A.currentTime; tone(150, t, .8, 'sine', .9, sfx, 32, .3); hiss(t, .9, 2400, 120, .8, 'lowpass'); for (let i = 0; i < 7; i++) tone(1400 + Math.random() * 2600, t + .03 + Math.random() * .3, .35, 'triangle', .07, sfx); },
  thud() { if (!A) return; const t = A.currentTime; tone(110, t, .25, 'sine', .4, sfx, 45, .1); hiss(t, .15, 900, 200, .2, 'lowpass'); },
  blip() { if (!A) return; const t = A.currentTime; tone(1180, t, .09, 'sine', .1, sfx, 0, .2); tone(1760, t + .07, .12, 'sine', .08, sfx, 0, .2); },
  click() { if (!A) return; tone(720, A.currentTime, .08, 'triangle', .15, sfx, 1100, .1); },
  win() { if (!A) return; const t = A.currentTime;[[60, 0], [64, .12], [67, .24], [72, .36], [76, .5], [79, .5], [84, .5]].forEach(([m, d]) => { tone(mtof(m), t + d, 1.4, 'triangle', .2, sfx); tone(mtof(m + 12), t + d, 1, 'sine', .08, sfx); }); },
  pew(s) { if (!A) return; const t = A.currentTime; tone(s ? 1250 : 1120, t, .16, 'sawtooth', .07, sfx, 210, .15); tone(s ? 2100 : 1900, t, .09, 'sine', .07, sfx, 500, .1); },
  tick() { if (!A) return; tone(620, A.currentTime, .07, 'square', .04, sfx, 260, .1); },
  pop() { if (!A) return; const t = A.currentTime; tone(260, t, .16, 'sine', .4, sfx, 900, .3); hiss(t, .3, 3000, 600, .22); [0, 4, 7].forEach((s, i) => tone(mtof(79 + s), t + .08 + i * .05, .35, 'triangle', .1, sfx)); },
  ready() { if (!A) return; const t = A.currentTime; [0, 7, 12, 19].forEach((s, i) => tone(mtof(64 + s), t + i * .07, .5, 'triangle', .15, sfx)); },
  mega() { if (!A) return; const t = A.currentTime; tone(70, t, 2.5, 'sawtooth', .3, sfx, 55, .3); tone(220, t, 2.4, 'sawtooth', .1, sfx, 440, .4); hiss(t, 2.5, 900, 3400, .4); },
  land() { if (!A) return; const t = A.currentTime; tone(95, t, .7, 'sine', .8, sfx, 30, .4); hiss(t, .5, 900, 100, .5, 'lowpass'); },
  horn() { if (!A) return; const t = A.currentTime; for (const [f, d, g] of [[87, 0, .4], [130.8, .1, .26], [174.6, .2, .2], [87, 2.2, .4], [130.8, 2.3, .28], [196, 2.4, .22]]) tone(f, t + d, 2.1, 'sawtooth', g * .5, sfx, f * 1.01, 1.2); },
  jump() { if (!A) return; const t = A.currentTime; tone(70, t, 1.8, 'sine', .4, sfx, 420, .8); tone(1400, t + .3, 1.4, 'sine', .08, sfx, 220, .8); hiss(t, 1.6, 300, 3800, .22); },
  scan() { if (!A) return; const t = A.currentTime; tone(420, t, 1.3, 'sine', .16, sfx, 1900, .7); tone(840, t + .12, 1.1, 'sine', .08, sfx, 3200, .7); },
  seekers() { if (!A) return; const t = A.currentTime; for (let i = 0; i < 8; i++) { tone(700 + i * 60, t + i * .07, .3, 'sawtooth', .05, sfx, 1900, .3); hiss(t + i * .07, .2, 1200, 4200, .08); } },
  shieldUp() { if (!A) return; const t = A.currentTime; tone(180, t, .7, 'triangle', .28, sfx, 520, .5); tone(360, t + .05, .8, 'sine', .14, sfx, 1040, .6); },
  shieldHit() { if (!A) return; const t = A.currentTime; tone(900, t, .5, 'sine', .25, sfx, 220, .7); hiss(t, .2, 4000, 900, .15); },
  plates() { if (!A) return; const t = A.currentTime; for (let i = 0; i < 11; i++) { const d = i * .075 + Math.random() * .03; tone(1500 + Math.random() * 1700, t + d, .06, 'square', .04, sfx, 500, .2); hiss(t + d, .04, 5200, 2400, .12); } tone(95, t + .85, .35, 'sine', .4, sfx, 48, .2); },
  love() { if (!A) return; const t = A.currentTime; tone(46, t, 2.6, 'sine', 1, sfx, 24, .4); hiss(t, 1.9, 3200, 90, .9, 'lowpass'); hiss(t + .05, 2.2, 160, 2200, .35); tone(90, t, 1.2, 'sawtooth', .22, sfx, 40, .4); [57, 61, 64, 69, 73, 76].forEach((m, i) => tone(mtof(m), t + .5 + i * .16, 2.6 - i * .2, 'triangle', .11, sfx, 0, .9)); hiss(t + 2.1, .85, 300, 5200, .4); },
  beat() { if (!A) return; const t = A.currentTime; for (const [d, v] of [[0, .95], [.2, .65]]) { tone(72, t + d, .22, 'sine', v, sfx, 40, .15); hiss(t + d, .06, 500, 120, .2 * v, 'lowpass'); } },
  splash() { if (!A) return; const t = A.currentTime; hiss(t, .8, 500, 3000, .4); tone(300, t, .3, 'sine', .3, sfx, 90); },
  ribbit() { if (!A) return; const t = A.currentTime; for (const d of [0, .13]) tone(210, t + d, .11, 'sawtooth', .14, sfx, 390, .1); },
  rumble() { if (!A) return; const t = A.currentTime; tone(50, t, 1.4, 'sawtooth', .3, sfx, 30, .4); hiss(t, 1.4, 240, 60, .6, 'lowpass'); },
};

/* ---------- music: an upbeat adventure theme, played live. Every world has its own key, speed and band, and the action brings in more of it ---------- */
// the band itself is in folk.js
let next = 0, step = 0, song = 'isles'; audio.energy = 0; audio.song = 'isles';
function score() {
  if (!A || A.state !== 'running' || audio.mate) return; if (audio.song !== song && step % bars(song) === 0) { song = songs.includes(audio.song) ? audio.song : 'isles'; step = 0; } if (next < A.currentTime - 1) next = A.currentTime + .05;
  while (next < A.currentTime + .3) { next += beat(A, music, verbM, nbuf, song, step, next, audio.energy); step++; }
}
// renders a stretch of music without playing it, for checking levels and for sharing
export async function bounce(name, secs, e = .5, from = 0, till = secs - 1) { const keep = [A, music, verb, verbM, nbuf, song, step], R = 44100; A = new OfflineAudioContext(2, secs * R, R); const c = A.createDynamicsCompressor(); c.connect(A.destination); music = A.createGain(); music.gain.value = .34; music.connect(c); nbuf = A.createBuffer(1, R * 2, R); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const ir = A.createBuffer(2, R * 2, R); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3; } verb = verbM = A.createConvolver(); verb.buffer = ir; const g = A.createGain(); g.gain.value = .16; verb.connect(g).connect(c); song = name; step = from * bars(name); let t = .05; while (t < till + .04) { t += beat(A, music, verbM, nbuf, song, step, t, e); step++; } const ctx = A;[A, music, verb, verbM, nbuf, song, step] = keep; return ctx.startRendering(); }

/* ---------- speech: recorded lines, the same on every device. The device's own voice only fills in for a missing file ---------- */
export const VOICES = [['emma', 'Emma'], ['isabella', 'Isabella'], ['blend', 'Emma and Isabella']];
export const lineId = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
const clean = s => s.replace(/C\.L\.A\.R\.U\.S\./g, 'Clarus').replace(/[<>*]/g, ''), clips = new Map(); let hushN = 0, src = null, vgain = null;
const url = (text, who) => `voice/${who === 'clarus' ? audio.voice : who}/${lineId(text)}.mp3`;
function clip(text, who) { const u = url(text, who); if (!clips.has(u)) { if (clips.size > 24) clips.delete(clips.keys().next().value); clips.set(u, fetch(u).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((ok, no) => A.decodeAudioData(b, ok, no))).catch(() => { clips.delete(u); return null; })); } return clips.get(u); }
export function preload(lines) { if (A && audio.on && audio.voiceOn) lines.slice(0, 4).forEach(([who, t]) => clip(t, who)); }
export function setVolume(v) { audio.vol = v; if (vgain) vgain.gain.value = v; }
export function hush() { hushN++; try { src?.stop(); } catch { } src = null; try { speechSynthesis.cancel(); } catch { } duck(false); }
function duck(on) { audio.speaking = on; if (music) music.gain.setTargetAtTime(audio.mate ? 0 : on ? .12 : .32, A.currentTime, .25); if (sfx) sfx.gain.setTargetAtTime(on ? .5 : .75, A.currentTime, .2); }
export async function voice(text, who) {           // resolves true once spoken, false if it could not speak
  if (!A || !audio.on || !audio.voiceOn || audio.mate) return false; hush(); const id = hushN; duck(true);
  try {
    const b = await Promise.race([clip(text, who), new Promise(r => setTimeout(r, 3500, null))]); if (id !== hushN) return false;
    if (b) return await new Promise(res => { if (!vgain) { vgain = A.createGain(); vgain.gain.value = audio.vol ?? 1; vgain.connect(master); } const s = src = A.createBufferSource(); s.buffer = b; s.connect(vgain); s.onended = () => res(id === hushN); s.start(); });
    if ('speechSynthesis' in window) return await new Promise(res => { const vs = speechSynthesis.getVoices(), gb = vs.filter(v => /en[-_]GB/i.test(v.lang)), u = new SpeechSynthesisUtterance(clean(text)); u.voice = gb.find(v => /Serena|Kate|Stephanie|Martha|Sonia|Libby|Google UK English Female/.test(v.name)) || gb[0] || null; u.lang = 'en-GB'; u.rate = .98; u.volume = audio.vol ?? 1; let ok = 0; u.onstart = () => ok = 1; u.onend = () => res(id === hushN); u.onerror = () => res(false); setTimeout(() => ok || res(false), 1500); speechSynthesis.speak(u); });
  } catch { return false; } finally { if (id === hushN) duck(false); }
  return false;
}

export const sleep = () => { hush(); A?.suspend?.(); };
