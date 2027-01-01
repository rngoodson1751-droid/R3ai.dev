// All sound is synthesised here: score, boosters, chimes, smashes. Voices go through voice().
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
  splash() { if (!A) return; const t = A.currentTime; hiss(t, .8, 500, 3000, .4); tone(300, t, .3, 'sine', .3, sfx, 90); },
  ribbit() { if (!A) return; const t = A.currentTime; for (const d of [0, .13]) tone(210, t + d, .11, 'sawtooth', .14, sfx, 390, .1); },
  rumble() { if (!A) return; const t = A.currentTime; tone(50, t, 1.4, 'sawtooth', .3, sfx, 30, .4); hiss(t, 1.4, 240, 60, .6, 'lowpass'); },
};

/* ---------- music: an upbeat adventure theme, played live. Every world has its own key, speed and band, and the action brings in more of it ---------- */
let next = 0, step = 0, song = 'isles'; audio.energy = 0; audio.song = 'isles';
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
// chords and tunes are steps of the scale. A tune is [sixteenth, step of the scale, length]
const TUNE = [
  [[0, 7, 2], [2, 9, 2], [4, 11, 3], [7, 11, 1], [8, 12, 2], [10, 11, 2], [12, 9, 4]], [[0, 8, 4], [4, 9, 4], [8, 11, 7]], [[0, 10, 2], [2, 12, 2], [4, 14, 3], [7, 14, 1], [8, 13, 2], [10, 12, 2], [12, 10, 4]], [[0, 11, 8], [10, 10, 2], [12, 9, 2], [14, 8, 2]],
  [[0, 9, 3], [3, 9, 3], [6, 7, 2], [8, 5, 4], [12, 7, 4]], [[0, 10, 3], [3, 10, 3], [6, 9, 2], [8, 7, 4], [12, 8, 4]], [[0, 8, 2], [2, 9, 2], [4, 10, 2], [6, 11, 2], [8, 12, 2], [10, 13, 2], [12, 15, 4]], [[0, 14, 11]]], HOOK = [[[0, 14, 2], [3, 12, 2], [6, 11, 4], [11, 9, 1], [12, 11, 4]], [[0, 12, 2], [3, 11, 2], [6, 9, 4], [11, 8, 1], [12, 9, 4]], [[0, 10, 2], [3, 9, 2], [6, 7, 4], [11, 9, 1], [12, 10, 4]], [[0, 11, 6], [8, 12, 2], [10, 13, 2], [12, 11, 4]]];
const SONGS = {
  isles: { bpm: 128, key: 50, sc: MAJ, ch: [0, 0, 3, 4, 5, 3, 4, 4], lead: 'sawtooth', arp: 'square', kit: 1 },
  city: { bpm: 124, key: 52, sc: MIN, ch: [0, 0, 5, 6, 0, 2, 5, 6], lead: 'square', arp: 'sawtooth', kit: 2 },
  asgard: { bpm: 132, key: 50, sc: MIN, ch: [0, 6, 5, 6, 0, 2, 5, 4], lead: 'sawtooth', arp: 'triangle', kit: 3 },
  reef: { bpm: 120, key: 53, sc: MAJ, ch: [0, 5, 3, 4, 0, 5, 3, 4], lead: 'triangle', arp: 'sine', kit: 4 } };
const deg = (S, n, o = 0) => S.key + S.sc[((n % 7) + 7) % 7] + 12 * (Math.floor(n / 7) + o);
function synth(m, t, dur, type, vol, cut, wet = .2, det = 7) { const g = A.createGain(), f = A.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(cut * 2.2, t); f.frequency.exponentialRampToValueAtTime(cut, t + Math.min(.18, dur)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.setValueAtTime(vol * .8, t + Math.max(.02, dur - .05)); g.gain.linearRampToValueAtTime(0, t + dur + .04); for (const d of det ? [-det, det] : [0]) { const o = A.createOscillator(); o.type = type; o.frequency.value = mtof(m); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur + .06); } f.connect(g).connect(music); if (wet) { const w = A.createGain(); w.gain.value = wet; g.connect(w).connect(verbM); } }
function drum(k, t, v) {
  if (k === 'kick') tone(155, t, .2, 'sine', .85 * v, music, 44, 0); else if (k === 'tom') tone(150, t, .26, 'sine', .55 * v, music, 78, .15); else if (k === 'low') tone(96, t, .5, 'sine', .8 * v, music, 50, .25); else hit(k, t, v);
}
function hit(k, t, v) { const [f, q, d, type] = { clap: [1700, 1.1, .15, 'bandpass'], snare: [2300, .6, .17, 'bandpass'], hat: [8800, .8, .035, 'highpass'], open: [7600, .8, .16, 'highpass'], shake: [6200, 1.6, .05, 'bandpass'] }[k], s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = nbuf; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0006, t + d); s.connect(b).connect(g).connect(music); s.start(t, Math.random()); s.stop(t + d + .02); if (k === 'snare') tone(210, t, .1, 'triangle', v * .5, music, 130, 0); }
function beat(t, e) {
  const S = SONGS[song], q = 15 / S.bpm, s = step % 16, bar = step >> 4, b8 = bar % 8, sect = (bar >> 3) % 4, root = S.ch[b8], calm = sect === 2, full = e > .4, K = S.kit, fill = b8 === 7 && s >= 12;
  // sections: 0 theme, 1 hook, 2 a lighter breather that still moves, 3 theme with everyone in
  const kick = { 1: [0, 4, 8, 12], 2: [0, 6, 10], 3: [0, 3, 8, 11], 4: [0, 7, 8] }[K]; if (!fill && kick.includes(s) && !(calm && b8 < 4 && s % 8)) drum(K === 3 ? 'low' : 'kick', t, full ? 1 : .8);
  if (s === 4 || s === 12) drum(K === 1 ? 'clap' : K === 4 ? 'shake' : 'snare', t, (K === 4 ? .5 : .34) * (calm ? .6 : 1)); if (fill) drum(K === 3 ? 'tom' : 'snare', t, .16 + (s - 12) * .07);
  if (s % 4 === 2) drum(K === 4 ? 'shake' : 'open', t, .11); if (!calm || full) drum('hat', t, s % 2 ? .05 : .085); if (K === 3 && (s === 6 || s === 14)) drum('tom', t, .8);
  const bass = K === 2 ? { 0: 0, 3: 0, 6: 7, 8: 0, 10: 4, 11: 0, 14: 7 }[s] : K === 4 ? { 0: 0, 4: 4, 6: 7, 8: 0, 12: 4, 14: 2 }[s] : s % 2 ? undefined : s % 4 ? 7 : 0; if (bass !== undefined) synth(deg(S, root + bass, -1), t, q * (K === 4 ? 2.4 : 1.6), K === 4 ? 'triangle' : 'sawtooth', K === 4 ? .34 : .2, 260 + e * 500, 0, 6);
  const A_ = [0, 2, 4, 7, 4, 2, 9, 7]; synth(deg(S, root + A_[(s + (bar % 2) * 3) % 8], 1), t, q * .8, S.arp, (S.arp === 'sine' ? .13 : S.arp === 'triangle' ? .1 : .04) * (calm ? 1.25 : 1), 1500 + 1600 * e + 500 * Math.sin(step * .05), .3, 0);
  if (s === 0 || (s === 8 && full)) for (const d of [0, 2, 4]) synth(deg(S, root + d, 1), t, q * (s ? 3 : 7), 'sawtooth', .032, 900 + e * 900, .5, 11); if ([3, 6, 11, 14].includes(s) && !calm) for (const d of [0, 2, 4]) synth(deg(S, root + d, 1), t, q * .7, 'sawtooth', .03, 1700, .15, 8);
  const L = sect === 1 ? HOOK[bar % 4] : sect === 2 ? (b8 > 3 ? HOOK[bar % 4] : null) : TUNE[b8]; if (L) for (const [at, n, len] of L) if (at === s) { const m = deg(S, n, 1); synth(m, t, len * q * .92, S.lead, S.lead === 'triangle' ? .2 : .085, 2300 + e * 1400, .45, 9); if (sect === 3 || full) synth(m - 12, t, len * q * .92, 'triangle', .07, 1800, .2, 0); if (K === 4) synth(m + 12, t, .12, 'sine', .07, 5000, .5, 0); }
  return q;
}
function score() {
  if (!A || A.state !== 'running' || audio.mate) return; if (audio.song !== song && step % 16 === 0) { song = SONGS[audio.song] ? audio.song : 'isles'; step = 0; } if (next < A.currentTime - 1) next = A.currentTime + .05;
  while (next < A.currentTime + .3) { next += beat(next, audio.energy); step++; }
}
// renders a stretch of music without playing it, for checking levels and for sharing
export async function bounce(name, secs, e = .5) { const keep = [A, music, verb, verbM, nbuf, song, step], R = 44100; A = new OfflineAudioContext(2, secs * R, R); const c = A.createDynamicsCompressor(); c.connect(A.destination); music = A.createGain(); music.gain.value = .34; music.connect(c); nbuf = A.createBuffer(1, R * 2, R); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const ir = A.createBuffer(2, R * 2, R); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3; } verb = verbM = A.createConvolver(); verb.buffer = ir; const g = A.createGain(); g.gain.value = .16; verb.connect(g).connect(c); song = name; step = 0; let t = .05; while (t < secs - 1) { t += beat(t, e); step++; } const ctx = A;[A, music, verb, verbM, nbuf, song, step] = keep; return ctx.startRendering(); }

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
