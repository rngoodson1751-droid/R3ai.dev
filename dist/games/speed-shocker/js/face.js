// River under the mask: a cartoon hero face, sculpted here from simple curves. No photograph is used or stored.
import * as THREE from 'three';
import { V, clamp, lerp, damp } from './util.js';
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, g2 = (x, y, a, b) => Math.exp(-(x * x) / (a * a) - (y * y) / (b * b));
const EX = .0345, EY = .1055, MY = .0510, MW = .0290;
// half width and depth of the head at each height (chin to hood)
const W = [[-.030, .030, .055], [-.014, .050, .074], [.006, .0665, .0865], [.03, .0785, .0930], [.065, .0850, .0965], [.11, .0865, .0995], [.15, .0865, .101], [.19, .080, .097], [.225, .064, .084], [.25, .045, .066]];
const prof = (y, i) => { let k = 0; while (k < W.length - 2 && y > W[k + 1][0]) k++; const t = ss(0, 1, (y - W[k][0]) / (W[k + 1][0] - W[k][0])); return lerp(W[k][i], W[k + 1][i], clamp((y - W[k][0]) / (W[k + 1][0] - W[k][0])) * .6 + t * .4); };
// almond eye: >0 inside, in metres from the lid
const eye = (x, y) => { const u = (Math.abs(x) - EX) / .0200, v = y - EY - u * .0012; return u * u >= 1 ? -Math.abs(u * .02) + .02 - .004 : Math.min((1 - u * u) * .0122 - v, v + (1 - u * u) * .0100); };
// grin: >0 inside the open mouth
const grin = (x, y) => { const u = x / MW; if (Math.abs(u) >= 1) return -Math.hypot(Math.abs(x) - MW, y - MY - .0085); const c = MY + u * u * .0070; return Math.min(c + (1 - u * u) * .0032 - y, y - (c - (1 - u ** 4) * .0082)); };
function bump(x, y) {
  const ax = Math.abs(x); let h = 0;
  h += .0088 * g2(x, y - .0775, .0098, .0078) + .0028 * g2(x, y - .094, .0070, .016) + .0034 * g2(ax - .0086, y - .0752, .0050, .0054) - .0018 * g2(ax - .0046, y - .0702, .0025, .0019);       // button nose
  h += .0088 * g2(ax - .042, y - .0665, .021, .0165) - .0040 * g2(ax - EX, y - EY, .023, .015) + .0016 * g2(ax - .034, y - .132, .021, .0070) + .0036 * g2(ax - EX, y - .0895, .018, .0045);       // round cheeks, sockets, brow, lower lids
  h += .0048 * g2(x, y - .0215, .0165, .0105) - .0013 * g2(x, y - .0365, .016, .0040) - .0011 * g2(ax - .0355, y - .0615, .0045, .010);      // chin, under the lip, smile folds
  const m = grin(x, y); h += .0026 * Math.exp(-(((m + .0022) / .0023) ** 2)); h -= .0095 * ss(-.0002, .0022, m);
  const e = eye(x, y); h += .0016 * Math.exp(-(((e + .0014) / .0014) ** 2)); h -= .0110 * ss(-.0002, .0018, e); return h;
}
const mix = (c, d, t) => { for (let i = 0; i < 3; i++) c[i] += (d[i] - c[i]) * t; };
function paint(x, y, a) {       // sRGB 0..1
  const ax = Math.abs(x), c = [.955, .755, .655]; mix(c, [.985, .80, .71], .5 * g2(x, y - .17, .05, .03)); mix(c, [.93, .50, .46], .50 * g2(ax - .045, y - .068, .020, .016) + .34 * g2(x, y - .077, .011, .008)); mix(c, [.78, .50, .47], .30 * g2(ax - EX, y - .088, .016, .005));
  mix(c, [.60, .34, .30], .75 * g2(ax - .0048, y - .0702, .0023, .0015)); mix(c, [.80, .52, .45], .20 * g2(ax - .0355, y - .061, .0022, .010));
  const bu = (ax - .0345) / .0195, by = y - (.1345 + .0030 * (1 - bu * bu) + bu * .0012); if (Math.abs(bu) < 1.1) { const n = .5 + .5 * Math.sin(ax * 5200 + y * 2600); mix(c, [.60, .415, .27], (1 - ss(.0013, .0032, Math.abs(by) + .0012 * ss(.5, 1, Math.abs(bu)))) * (.62 + .25 * n) * (1 - ss(.9, 1.08, Math.abs(bu)))); }
  const m = grin(x, y); mix(c, [.87, .50, .47], (1 - ss(.0022, .0046, Math.abs(m + .0022))) * .8); mix(c, [.23, .05, .07], ss(-.0004, .0010, m));
  const e = eye(x, y); if (ax > .01 && ax < .06) { mix(c, [.30, .17, .13], (1 - ss(.0005, .0016, Math.abs(e + .0004))) * (y > EY ? .95 : .35)); mix(c, [.62, .38, .34], ss(0, .002, e)); }
  // the soft black hood around the face
  const hd = Math.hypot(x / .0735, (y - .092) / (y > .092 ? .092 : .0855)); mix(c, [.045, .05, .065], ss(.955, .985, hd)); return c;
}
export function makeFace() {
  const g = new THREE.Group(), NX = 130, NY = 130, P = [], U = [], I = [], A = 1.45, y0 = -.030, y1 = .25; const at = (u, v, out) => { const a = (u * 2 - 1) * A, y = lerp(y0, y1, v), w = prof(y, 1), d = prof(y, 2), x = w * Math.sin(a), z = d * Math.cos(a), h = bump(x, y) * ss(1.35, 1.0, Math.abs(a)); return out.set(x + Math.sin(a) * h * .55, y, z + Math.cos(a) * h); };
  const q = V(); for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const s = i / NX * 2 - 1, u = (s * (.62 + .38 * s * s)) * .5 + .5, v = j / NY; at(u, v, q); P.push(q.x, q.y, q.z); U.push(u, v); if (i < NX && j < NY) { const k = j * (NX + 1) + i; I.push(k, k + 1, k + NX + 2, k, k + NX + 2, k + NX + 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals();
  const N = 768, D = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) { const y = lerp(y0, y1, (j + .5) / N), w = prof(y, 1); for (let i = 0; i < N; i++) { const a = ((i + .5) / N * 2 - 1) * A, c = paint(w * Math.sin(a), y, a), o = (j * N + i) * 4; D[o] = clamp(c[0]) * 255; D[o + 1] = clamp(c[1]) * 255; D[o + 2] = clamp(c[2]) * 255; D[o + 3] = 255; } }
  const tex = new THREE.DataTexture(D, N, N); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  const skin = new THREE.MeshPhysicalMaterial({ map: tex, roughness: .52, metalness: 0, envMapIntensity: .55, sheen: .5, sheenRoughness: .5, sheenColor: new THREE.Color('#ff9a80'), emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .20 }); g.add(new THREE.Mesh(geo, skin));
  // eyes
  const iris = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#f6f4f2'; x.fillRect(0, 0, 256, 256); let r = x.createRadialGradient(128, 128, 8, 128, 128, 62); r.addColorStop(0, '#a9c3cf'); r.addColorStop(.55, '#7e9fb0'); r.addColorStop(.86, '#557689'); r.addColorStop(1, '#2c404d'); x.fillStyle = r; x.beginPath(); x.arc(128, 128, 62, 0, 7); x.fill(); x.globalAlpha = .28; x.strokeStyle = '#e6f2f6'; x.lineWidth = 1.5; for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283; x.beginPath(); x.moveTo(128 + Math.cos(a) * 28, 128 + Math.sin(a) * 28); x.lineTo(128 + Math.cos(a) * (46 + i % 5 * 3), 128 + Math.sin(a) * (46 + i % 5 * 3)); x.stroke(); } x.globalAlpha = 1; x.fillStyle = '#0b0d10'; x.beginPath(); x.arc(128, 128, 27, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(108, 104, 11, 0, 7); x.fill(); x.globalAlpha = .6; x.beginPath(); x.arc(148, 150, 5, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const R = .0222, sg = new THREE.SphereGeometry(R, 36, 28); { const p = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); uv.setXY(i, z > 0 ? .5 + p.getX(i) / R * .36 : .01, z > 0 ? .5 + p.getY(i) / R * .36 : .01); } }
  const em = new THREE.MeshPhysicalMaterial({ map: iris, roughness: .12, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .8, emissive: '#fff', emissiveMap: iris, emissiveIntensity: .24 }), lidM = new THREE.MeshPhysicalMaterial({ color: '#eab49c', roughness: .55, emissive: '#eab49c', emissiveIntensity: .16 }), lidG = new THREE.SphereGeometry(R * 1.045, 30, 14, 0, 6.2832, 0, 1.62);
  const eyes = [-1, 1].map(s => { const e = new THREE.Group(), a = Math.asin(s * EX / prof(EY, 1)); e.position.set(s * (EX - .0012), EY + .0006, prof(EY, 2) * Math.cos(a) - .0262); const ball = new THREE.Mesh(sg, em), lid = new THREE.Mesh(lidG, lidM); e.add(ball, lid); g.add(e); return { ball, lid, s }; });
  // small gappy teeth, on a curve just inside the lips
  const tm = new THREE.MeshPhysicalMaterial({ color: '#fbf6ea', roughness: .22, clearcoat: .6, emissive: '#fbf6ea', emissiveIntensity: .22 }), tooth = (w, h) => { const s = new THREE.Shape(), r = w * .26; s.moveTo(-w / 2, h / 2); s.lineTo(w / 2, h / 2); s.lineTo(w / 2, -h / 2 + r); s.quadraticCurveTo(w / 2, -h / 2, w / 2 - r, -h / 2); s.lineTo(-w / 2 + r, -h / 2); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2, -h / 2 + r); const q = new THREE.ExtrudeGeometry(s, { depth: .0018, bevelEnabled: true, bevelSize: .0004, bevelThickness: .0006, bevelSegments: 2, curveSegments: 5 }); return q; };
  for (const [row, n, w, h] of [[1, 8, .0047, .0060], [-1, 8, .0040, .0034]]) for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2), x = u * (row > 0 ? .0063 : .0056), t = new THREE.Mesh(tooth(w * (row > 0 && Math.abs(u) < 1 ? 1.12 : 1), h * (1 - Math.abs(u) * .05)), tm), uu = x / MW, a = Math.asin(clamp(x / .075, -1, 1)), base = MY + uu * uu * .0070; t.position.set(x, row > 0 ? base + .0002 : base - .0068 + uu * uu * .003, prof(MY, 2) * Math.cos(a * .95) - .0062); t.rotation.set(0, a, -uu * .16 * row + Math.sin(i * 7.3) * .035); t.scale.y = row; g.add(t); }
  let bl = 2, bk = 0, lx = 0, ly = 0, tx = 0, ty = 0, lt = 0;
  g.tick = dt => { bl -= dt; if (bl < 0) { bl = 2 + Math.random() * 3.4; bk = 1; } bk = Math.max(0, bk - dt * 6.5); lt -= dt; if (lt < 0) { lt = 1 + Math.random() * 2; tx = (Math.random() - .5) * .34; ty = (Math.random() - .5) * .14; } lx = damp(lx, tx, 16, dt); ly = damp(ly, ty, 16, dt); const c = Math.sin(Math.min(1, bk) * Math.PI); for (const e of eyes) { e.ball.rotation.set(ly, lx, 0); e.lid.rotation.x = lerp(-.62, 1.0, c); } };
  g.tick(0); return g;
}
