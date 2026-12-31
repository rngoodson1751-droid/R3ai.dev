// The game's side of the phone controller: shows the code, then hands the phone to input.js as if it were a gamepad.
import { wire, newCode, CODE } from './wire.js';

const KEY = 'speed-shocker-pad'; let link = null, last = 0, seq = -1, pad = null, was = false, sentPw = '', latch = 0;
export const phone = { on: false, direct: false, code: '', supported: 'WebSocket' in window && /(^|\.)r3ai\.dev$|^localhost$|^127\./.test(location.hostname) };
export function phoneStart(cb) {
  if (link || !phone.supported) return phone.code; let c = ''; try { c = localStorage.getItem(KEY) || ''; } catch { } if (!CODE.test(c)) c = newCode(); phone.code = c; phone.cb = cb;
  link = wire('game', c, { data, state(s) { phone.direct = s.direct; phone.online = s.online; if (!s.peer) { pad = null; if (was) { was = phone.on = false; cb('off'); } } cb('state'); }, replaced() { link = null; phone.on = was = false; pad = null; cb('replaced'); } });
  return c;
}
export const phoneSaved = () => { try { return CODE.test(localStorage.getItem(KEY) || ''); } catch { return false; } };
function data(t, direct) {          // "seq,lx,ly,rx,ry,buttons": sticks are -100 to 100, buttons are bits in the standard gamepad order
  const v = t.split(',').map(Number); if (v.length !== 6 || v.some(n => !Number.isFinite(n))) return; if (v[0] <= seq && seq - v[0] < 5000) return; seq = v[0]; last = performance.now();
  latch |= v[5]; const ax = v.slice(1, 5).map(n => Math.max(-1, Math.min(1, n / 100))); pad = { connected: true, remote: true, axes: ax, buttons: Array.from({ length: 17 }, (_, i) => { const p = v[5] >> i & 1; return { pressed: !!p, value: p }; }) };
  if (!was) { was = phone.on = true; try { localStorage.setItem(KEY, phone.code); } catch { } phone.cb('on'); }
}
export function phonePad() {       // if the phone goes quiet, let go of everything instead of flying on by itself
  if (!pad) return null; if (performance.now() - last > (phone.direct ? 700 : 2600)) { pad.axes = [0, 0, 0, 0]; pad.buttons.forEach(b => { b.pressed = false; b.value = 0; }); }
  const l = latch; latch = 0; return l ? { ...pad, buttons: pad.buttons.map((b, i) => l >> i & 1 ? { pressed: true, value: 1 } : b) } : pad;      // a tap quicker than one frame still counts
}
export function phoneTell(o) { const t = JSON.stringify({ k: 'hud', ...o }); if (was && t !== sentPw && link) { sentPw = t; link.send(t); } }

/* ---------- a small QR code maker: byte mode, error level L, versions 1 to 5 ---------- */
export function qr(text) {
  const D = new TextEncoder().encode(text), CAP = [19, 34, 55, 80, 108], EC = [7, 10, 15, 20, 26], v = CAP.findIndex(c => c >= D.length + 2) + 1; if (!v) return null; const N = 17 + v * 4, bits = []; const put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >> i & 1); };
  put(4, 4); put(D.length, 8); D.forEach(b => put(b, 8)); put(0, Math.min(4, CAP[v - 1] * 8 - bits.length)); while (bits.length % 8) bits.push(0); const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let p = 0xEC; cw.length < CAP[v - 1]; p ^= 0xEC ^ 0x11) cw.push(p);
  const mul = (a, b) => { let r = 0; for (let i = 7; i >= 0; i--) { r = r << 1 ^ (r >> 7) * 0x11D; r ^= (b >> i & 1) * a; } return r; }, n = EC[v - 1]; let g = Array(n).fill(0), root = 1; g[n - 1] = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { g[j] = mul(g[j], root); if (j + 1 < n) g[j] ^= g[j + 1]; } root = mul(root, 2); }
  const ec = Array(n).fill(0); for (const b of cw) { const f = b ^ ec.shift(); ec.push(0); g.forEach((c, i) => ec[i] ^= mul(c, f)); }
  const M = Array.from({ length: N }, () => Array(N).fill(null)), set = (x, y, d) => { if (x >= 0 && y >= 0 && x < N && y < N) M[y][x] = d; };
  for (let i = 0; i < N; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); } for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  if (v > 1) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(N - 7 + dx, N - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  let f = 1 << 3, r = f; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537; f = (f << 10 | r) ^ 0x5412; const b = i => !!(f >> i & 1);      // level L, mask 0
  for (let i = 0; i <= 5; i++) set(8, i, b(i)); set(8, 7, b(6)); set(8, 8, b(7)); set(7, 8, b(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, b(i)); for (let i = 0; i < 8; i++) set(N - 1 - i, 8, b(i)); for (let i = 8; i < 15; i++) set(8, N - 15 + i, b(i)); set(8, N - 8, true);
  const all = cw.concat(ec); let k = 0; for (let x = N - 1; x > 0; x -= 2) { if (x === 6) x = 5; const up = (x + 1 & 2) === 0; for (let i = 0; i < N; i++) for (const c of [x, x - 1]) { const y = up ? N - 1 - i : i; if (M[y][c] === null) { const d = k < all.length * 8 ? all[k >> 3] >> 7 - (k & 7) & 1 : 0; k++; M[y][c] = !!d !== ((c + y) % 2 === 0); } } }
  return M;
}
export function qrSvg(text) { const M = qr(text); if (!M) return ''; const N = M.length; return `<svg viewBox="-3 -3 ${N + 6} ${N + 6}" shape-rendering="crispEdges" role="img" aria-label="QR code that opens the controller"><path fill="#fff" d="M-3-3h${N + 6}v${N + 6}h-${N + 6}z"/><path d="${M.map((r, y) => r.map((d, x) => d ? `M${x} ${y}h1v1h-1z` : '').join('')).join('')}"/></svg>`; }
