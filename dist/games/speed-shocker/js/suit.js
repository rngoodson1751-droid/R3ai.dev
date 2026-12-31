// The Speed Shocker armour, built plate by plate from River and Clarus's two design sheets.
import * as THREE from 'three';
import { V, C, TAU, PI, clamp, lerp, smooth, damp, rng, fbm, canvasTex, clock, glow, G, mat4, noise } from './util.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* A loft is a stack of rounded cross-sections: [y, halfWidth, front, back, squareness, zOffset, xOffset] */
class Loft {
  constructor(rows) { this.rows = rows.map(r => [r[0], r[1], r[2], r[3] ?? r[2], r[4] ?? 2, r[5] ?? 0, r[6] ?? 0]); this.y0 = rows[0][0]; this.y1 = rows[rows.length - 1][0]; }
  row(y) {
    const R = this.rows; let i = 0; while (i < R.length - 2 && y > R[i + 1][0]) i++;
    const a = R[Math.max(i - 1, 0)], b = R[i], c = R[i + 1], d = R[Math.min(i + 2, R.length - 1)], t = clamp((y - b[0]) / (c[0] - b[0]));
    return b.map((_, k) => { const m0 = (c[k] - a[k]) / Math.max(c[0] - a[0], 1e-5) * (c[0] - b[0]), m1 = (d[k] - b[k]) / Math.max(d[0] - b[0], 1e-5) * (c[0] - b[0]), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1; });
  }
  at(th, y, o = V()) { const [, w, f, b, n, oz, ox] = this.row(y), s = Math.sin(th), c = Math.cos(th), e = 2 / n; return o.set(Math.sign(s) * Math.abs(s) ** e * w + ox, y, Math.sign(c) * Math.abs(c) ** e * (c > 0 ? f : b) + oz); }
  normal(th, y) { const a = this.at(th - .03, y), b = this.at(th + .03, y), c = this.at(th, y - .006), d = this.at(th, y + .006); return b.sub(a).cross(d.sub(c)).multiplyScalar(-1).normalize().multiplyScalar(-1); }
  body(k = .94, ns = 26, nt = 16) { return grid(ns, nt, (s, t, o) => { const y = lerp(this.y0, this.y1, t), r = this.row(y); this.at(s * TAU, y, o); o.x = r[6] + (o.x - r[6]) * k; o.z = r[5] + (o.z - r[5]) * k; }); }
}
function grid(ns, nt, f, S, T) {
  const P = [], U = [], I = [], o = V(); S = S || Array.from({ length: ns + 1 }, (_, i) => i / ns); T = T || Array.from({ length: nt + 1 }, (_, i) => i / nt);
  for (const t of T) for (const s of S) { f(s, t, o); P.push(o.x, o.y, o.z); U.push(s, t); }
  const w = S.length; for (let j = 0; j < T.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + w; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const F = v => typeof v === 'function' ? v : () => v;
const EDGE = [0, .035, .075, .11], ticks = n => [...EDGE, ...Array.from({ length: n }, (_, i) => lerp(.11, .89, (i + 1) / (n + 1))), ...EDGE.map(e => 1 - e).reverse()];
/* One armour plate hugging a loft. a0,a1: angle edges; y0,y1: height edges (numbers or functions); h: thickness; ridge: raised centre crease */
function plate(L, a0, a1, y0, y1, o = {}) {
  const h = o.h ?? .014, A0 = F(a0), A1 = F(a1), Y0 = F(y0), Y1 = F(y1), sp = F(o.ridge || 0), T = ticks(o.nt ?? 5), S = ticks(o.ns ?? 5);
  const wA = Math.abs(A1(.5) - A0(.5)) * L.row((Y0(.5) + Y1(.5)) / 2)[1], hA = Math.abs(Y1(.5) - Y0(.5)), bev = o.bev ?? .008;
  const prof = (u, size) => { const e = Math.min(u, 1 - u) * size; return clamp(e / bev); };
  const g = grid(0, 0, (s, t, p) => {
    // chamfer the corners a little so that plates read as machined
    const c = o.cut ?? .12, cs = Math.min(s, 1 - s), ct = Math.min(t, 1 - t), k = Math.max(0, c - cs - ct) * .5; const s2 = s < .5 ? s + k : s - k, t2 = t < .5 ? t + k : t - k;
    const th = lerp(A0(t2), A1(t2), s2), y = lerp(Y0(s2), Y1(s2), t2), n = L.normal(th, y), m = Math.min(prof(s, wA), prof(t, hA));
    const d = -.004 + (h + .004) * (m < .01 ? 0 : m < .99 ? .8 : 1) + sp(s) * (1 - Math.abs(s * 2 - 1)) * (m > .5 ? 1 : 0);
    L.at(th, y, p).addScaledVector(n, d);
  }, S, T);
  const U = g.attributes.uv, hs = (o.uv ?? 1) * 2.2; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * wA * hs + A0(.5), U.getY(i) * hA * hs + Y0(.5) * 3);
  return g;
}
const mirror = g => { const q = g.clone(); q.scale(-1, 1, 1); const I = q.index; if (I) { const a = I.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } } q.computeVertexNormals(); return q; };
const at = (g, o) => g.clone().applyMatrix4(mat4(o));
function bevelBox(w, h, d, b = .15) { const r = Math.min(w, h, d) * b, s = new THREE.Shape(); const x = w / 2 - r, y = h / 2 - r; s.moveTo(-x, -h / 2 + r); s.lineTo(x, -h / 2 + r); s.lineTo(x, y); s.lineTo(-x, y); const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2, steps: 1 }); g.translate(0, 0, -(d - 2 * r) / 2); return g; }
function poly(pts, depth, bev = .008) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2 }); g.translate(0, 0, -depth / 2); return g; }

/* ---------- metal ---------- */
const wearRough = canvasTex(512, 512, (x, w) => {
  const im = x.createImageData(w, w); for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const n = fbm(i / 60, j / 60, 2, 5), k = (j * w + i) * 4; const v = 95 + (n - .5) * 170; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; } x.putImageData(im, 0, 0);
  const r = rng(8); for (let i = 0; i < 260; i++) { x.strokeStyle = `rgba(255,255,255,${r() * .3})`; x.lineWidth = r() * 1.4; const a = r() * w, b = r() * w, t = r() * 6, l = r() * 60; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l); x.stroke(); }
}, false); wearRough.wrapS = wearRough.wrapT = THREE.RepeatWrapping;
const wearCol = canvasTex(512, 512, (x, w) => {
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); const r = rng(4);
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(60,50,60,${r() * .13})`; x.beginPath(); x.ellipse(r() * w, r() * w, r() * 50, r() * 22, r() * 3, 0, 7); x.fill(); }
  for (let i = 0; i < 110; i++) { x.strokeStyle = r() < .5 ? `rgba(30,25,35,${r() * .45})` : `rgba(255,255,255,${r() * .6})`; x.lineWidth = r() * 1.6; const a = r() * w, b = r() * w, t = r() * 6, l = r() * 45; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l); x.stroke(); }
}); wearCol.wrapS = wearCol.wrapT = THREE.RepeatWrapping;

export const COL = { red: '#d0101a', blue: '#0b3fe0', green: '#0aa02a', yellow: '#ffc400', grey: '#7c8088', silver: '#e4e8ec', black: '#15161c', pod: '#0b0c10' };
function metals(hq, asm) {
  const M = {}, mk = (c, o = {}) => { const K = hq ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial; const m = new K({ color: c, metalness: .45, roughness: .55, map: wearCol, roughnessMap: wearRough, envMapIntensity: 1.5, side: THREE.DoubleSide, ...o }); if (hq) { m.clearcoat = o.clearcoat ?? 1; m.clearcoatRoughness = .24; }
    m.onBeforeCompile = s => { s.uniforms.asmK = asm;      // Smart Plates: every plate flies in on its own, spins and locks
      s.vertexShader = 'attribute vec4 plt; uniform float asmK; varying float vAs;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float ak = clamp((asmK - plt.w*.72)/.28, 0., 1.); vAs = ak; if (ak < 1.) { float e = 1.-pow(1.-ak,3.), an=(1.-e)*7.; vec3 d = transformed - plt.xyz; d.xy = mat2(cos(an),sin(an),-sin(an),cos(an))*d.xy; vec3 o = normalize(plt.xyz*vec3(1.,.25,1.)+vec3(.001,.0,.02)); transformed = plt.xyz + d*(ak<=0.?0.:.35+.65*e) + o*(1.-e)*1.5 + vec3(0.,(1.-e)*.5,0.); }`);
      s.fragmentShader = 'varying float vAs;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.5,1.,.25)*(1.-vAs)*step(.001,vAs);
      float frs=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.5); totalEmissiveRadiance+=(diffuseColor.rgb*.75+vec3(.05,.09,.16))*frs*.7;`); }; return m; };
  for (const k of ['red', 'blue', 'green', 'yellow']) M[k] = mk(COL[k]);
  M.grey = mk(COL.grey, { metalness: .8, roughness: .7 }); M.silver = mk(COL.silver, { metalness: .85, roughness: .5 });
  M.black = mk(COL.black, { metalness: .3, roughness: .9, clearcoat: .2 }); M.pod = mk(COL.pod, { metalness: .6, roughness: .5 });
  M.eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 4.2, 5), side: THREE.DoubleSide }); M.jet = new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 2.4, 6), side: THREE.DoubleSide }); return M;
}

/* ---------- body shapes ---------- */
const HEAD = new Loft([[-.045, .034, .05, .03, 2, .02], [-.02, .060, .088, .055, 2.2, .012], [.03, .088, .112, .09, 2.2, .006], [.09, .108, .121, .118, 2.1], [.16, .118, .122, .132, 2], [.22, .114, .113, .13, 2], [.275, .095, .088, .108, 2], [.315, .062, .055, .07, 2], [.334, .024, .02, .028, 2], [.337, .002, .002, .002, 2]]);
const CHEST = new Loft([[-.03, .138, .098, .094, 2.5], [.06, .146, .108, .098, 2.5], [.15, .17, .122, .112, 2.5], [.24, .212, .152, .135, 2.5], [.32, .244, .182, .155, 2.4], [.40, .246, .174, .155, 2.3], [.47, .212, .136, .136, 2.2], [.525, .14, .092, .102, 2], [.56, .07, .062, .066, 2]]);
const HIP = new Loft([[-.17, .055, .06, .062, 2], [-.11, .118, .09, .105, 2.3], [-.03, .148, .1, .115, 2.4], [.04, .146, .1, .104, 2.5], [.09, .132, .092, .092, 2.4]]);
const THIGH = new Loft([[-.44, .066, .07, .068, 2.2], [-.36, .076, .084, .074, 2.2], [-.24, .097, .106, .096, 2.2], [-.12, .11, .118, .114, 2.1], [-.02, .106, .108, .12, 2.1], [.05, .08, .08, .09, 2]]);
const SHIN = new Loft([[-.43, .048, .052, .05, 2.3], [-.36, .054, .058, .058, 2.3], [-.26, .067, .066, .082, 2.2], [-.16, .086, .076, .108, 2.2], [-.08, .082, .076, .092, 2.2], [0, .064, .066, .062, 2.2]]);
const ARM = new Loft([[-.29, .05, .05, .05, 2.1], [-.2, .064, .068, .062, 2.1], [-.1, .074, .08, .074, 2.1], [0, .074, .074, .074, 2]]);
const FORE = new Loft([[-.27, .042, .044, .044, 2.4], [-.22, .056, .058, .056, 2.6], [-.12, .072, .074, .07, 2.5], [-.05, .074, .078, .072, 2.3], [0, .056, .058, .056, 2.1]]);
const PAUL = new Loft([[-.13, .118, .118, .118, 2.3], [-.06, .134, .136, .134, 2.2], [.01, .134, .134, .134, 2.1], [.07, .112, .11, .112, 2], [.115, .066, .064, .066, 2], [.132, .008, .008, .008, 2]]);

function bodyParts(mk) {
  const P = {}, add = (bone, mat, ...g) => { ((P[bone] ??= {})[mat] ??= []).push(...g.flat()); };
  const R = mk === 1 ? 'red' : 'blue', Lf = mk === 1 ? 'blue' : 'red';      // wearer's right / left, as drawn on each sheet
  /* helmet */
  add('head', 'black', HEAD.body(.95, 40, 30));
  const half = (a, b, y0, y1, o) => plate(HEAD, a, b, y0, y1, { bev: .005, h: .009, ns: 9, nt: 8, ...o });
  const sideL = [ // left side (+x): crown, brow, cheek, jaw, back
    half(.018, 1.42, s => .172 + s * .012, .326, { cut: .04 }), half(1.44, PI - .012, .12, .326, { cut: .04 }),
    half(.19, 1.42, s => .012 + s * .02, s => .098 + s * .066 + (s > .6 ? .008 : 0), { cut: .1 }), half(.018, t => lerp(.18, .16, t), .012, s => .150, { ns: 3, h: .013, cut: .02 }),
    half(.018, t => .7 + t * .75, s => -.038 + s * .02, s => .006 + s * .018, { h: .009, cut: .1 }), half(1.44, PI - .012, -.012, .114, { cut: .06 })];
  add('head', Lf, sideL); add('head', R, sideL.map(mirror));
  // eyes: sharp, slanted, glowing
  const eye = plate(HEAD, .17, .86, s => .100 + s * .042, s => .134 + s * .052 - (s > .85 ? .012 : 0), { h: .005, bev: .004, cut: .22 }); add('head', 'eye', eye, mirror(eye));
  for (const s of [1, -1]) add('head', 'black', at(G.cyl(.036, .042, .026, 20), { x: s * .121, y: .115, rz: PI / 2 })), add('head', s > 0 ? Lf : R, at(G.cyl(.027, .03, .034, 20), { x: s * .123, y: .115, rz: PI / 2 })), add('head', 'black', at(bevelBox(.012, .1, .03), { x: s * .122, y: .15, z: -.02, rx: -.3 }));
  for (const y of [.03, .05, .07]) add('head', 'black', at(bevelBox(.035 - y * .1, .004, .01), { y: y - .008, z: .127 }));
  add('neck', 'black', at(G.cyl(.052, .062, .13, 18), { y: -.02 }), ...[0, 1, 2, 3].map(i => at(G.tor(.058, .009, 8, 24), { y: -.06 + i * .027, rx: PI / 2 })));
  /* chest */
  add('chest', 'black', CHEST.body(.95, 40, 24));
  const cp = (a, b, y0, y1, o) => { const g = plate(CHEST, a, b, y0, y1, { h: .02, ns: 6, nt: 6, ...o }); return [g, mirror(g)]; };
  add('chest', 'green',
    cp(.012, t => 1.12 + t * .18, s => .272 + s * .035, s => .402 - s * .012, { h: .036, bev: .014, cut: .16 }),        // pecs
    cp(.014, t => 1.0 - t * .25, s => .412 - s * .01, s => .50 - s * .01, { h: .024, cut: .14 }),                    // collar
    cp(.012, t => .74 + t * .1, s => .204 + s * .02, s => .266 + s * .036, { h: .022 }),                              // upper abs
    cp(.012, t => .68 + t * .06, s => .134 + s * .016, s => .199 + s * .02, { h: .02 }),
    cp(.012, t => .62 + t * .06, s => .062 + s * .014, s => .130 + s * .016, { h: .018 }), cp(.012, t => .42 + t * .18, s => -.004 + s * .035, s => .058 + s * .014, { h: .016 }),
    cp(.86, 1.5, s => .222 + s * .03, s => .31 + s * .02, { h: .018 }), cp(t => .76 + t * .06, 1.42, s => .145 + s * .04, s => .216 + s * .03, { h: .015 }), cp(t => .70 + t * .06, 1.3, s => .078 + s * .04, s => .142 + s * .035, { h: .013 }),
    // back
    cp(t => PI - .014, t => PI - .98 - t * .22, s => .285 - s * .02, s => .49 - s * .05, { h: .03, bev: .012, cut: .18 }), cp(PI - .03, t => PI - .55 - t * .3, s => .175 - s * .02, s => .275 - s * .02, { h: .022 }), cp(PI - .03, t => PI - .4 - t * .12, s => .075 + s * .015, .166, { h: .018 }), cp(t => PI - .72 - t * .18, PI - 1.35, s => .15 + s * .06, s => .262, { h: .014 }));
  add('chest', 'black', at(bevelBox(.02, .25, .03), { y: .36, z: -.168 }), ...cp(1.3, 1.85, .12, .38, { h: .008 }));
  /* hips and belt */
  add('hip', 'black', HIP.body(.95, 30, 14));
  const hp = (a, b, y0, y1, o) => { const g = plate(HIP, a, b, y0, y1, { h: .018, ...o }); return [g, mirror(g)]; };
  add('hip', 'silver', hp(.26, 1.2, s => .012 + s * .012, .072, { h: .02 }), hp(1.24, 2.3, .02, .074, { h: .018 }), hp(2.34, PI - .02, .012, .072, { h: .02 }), plate(HIP, -.24, .24, s => -.02 - .05 * (1 - Math.abs(s * 2 - 1)), .08, { h: .032, cut: .2 }));
  add('hip', 'grey', plate(HIP, t => -.18 - t * .5, t => .18 + t * .5, -.15, s => -.03 - .05 * (1 - Math.abs(s * 2 - 1)) + .02, { h: .018 }), hp(.75, 1.7, s => -.10, s => 0, { h: .02 }), hp(1.9, PI - .04, -.12, 0, { h: .02 }));
  /* arms: x>0 is the left arm; the right one is a mirror */
  const limb = (bone, mat, g) => { for (const q of [g].flat()) { add(bone + 'L', mat, q); add(bone + 'R', mat, mirror(q)); } };
  const pl = (L, bone, mat, a, b, y0, y1, o) => limb(bone, mat, plate(L, a, b, y0, y1, o));
  limb('shoulder', 'black', G.sph(.085, 20, 14));
  const O = PI / 2; // outward direction
  const pd = { x: .016, y: .012, rz: -.2, s: 1.1 };
  const paul = (...a) => limb('shoulder', 'yellow', at(plate(PAUL, ...a), pd));
  paul(O - 1.75, O - .04, s => -.03 - .035 * s, .126, { h: .016, ns: 9, nt: 8, bev: .01, cut: .05 }); paul(O + .04, O + 1.75, s => -.065 + .035 * s, .126, { h: .016, ns: 9, nt: 8, bev: .01, cut: .05 }); paul(O - 1.35, O + 1.35, s => -.125 + .06 * Math.abs(s * 2 - 1), s => -.085 + .03 * Math.abs(s * 2 - 1), { h: .012, ns: 10 });
  limb('shoulder', 'black', at(G.cyl(.022, .026, .02, 14), { x: .125, y: .055, z: .075, rz: -1.2, ry: -.5 }));
  limb('upper', 'black', ARM.body(.93, 20, 10));
  pl(ARM, 'upper', 'yellow', O - 1.6, O - .02, s => -.24 + s * .02, -.08, { h: .014 }); pl(ARM, 'upper', 'yellow', O + .02, O + 1.6, s => -.22 - s * .02, -.08, { h: .014 }); pl(ARM, 'upper', 'yellow', -O - 1.0, -O + 1.0, -.2, -.1, { h: .01 });
  limb('fore', 'black', FORE.body(.92, 20, 10)); limb('fore', 'black', G.sph(.055, 16, 12)); limb('fore', 'black', at(G.cyl(.03, .034, .125, 16), { rz: PI / 2 }));
  pl(FORE, 'fore', 'yellow', O - .95, O + .95, s => -.255, s => -.02 + .035 * (1 - Math.abs(s * 2 - 1)), { h: .022, ns: 8, nt: 8, bev: .01, ridge: .006 }); pl(FORE, 'fore', 'yellow', O + 1.02, O + 2.12, -.235, -.045, { h: .017 }); pl(FORE, 'fore', 'yellow', O - 2.12, O - 1.02, -.235, -.045, { h: .017 });
  pl(FORE, 'fore', 'yellow', -O - .92, -O + .92, -.21, -.07, { h: .013 });
  limb('fore', 'yellow', at(new THREE.CylinderGeometry(.056, .061, .035, 24, 1, true), { y: -.245 })); limb('fore', 'black', at(G.cyl(.05, .05, .03, 20), { y: -.262 }));
  // fists
  const hand = []; hand.push(at(bevelBox(.05, .075, .08, .25), { y: -.05 })); for (let i = 0; i < 4; i++) { const z = .031 - i * .0205; hand.push(at(bevelBox(.022, .036, .019, .3), { x: .022, y: -.088, z }), at(bevelBox(.03, .02, .019, .3), { x: .003, y: -.104, z }), at(bevelBox(.02, .032, .019, .3), { x: -.022, y: -.09, z })); } hand.push(at(bevelBox(.022, .05, .022, .3), { x: -.024, y: -.066, z: .046, rx: .5 }), at(bevelBox(.022, .03, .022, .3), { x: -.02, y: -.092, z: .05, rx: -.4 }));
  limb('hand', 'black', hand); limb('hand', 'yellow', at(bevelBox(.012, .05, .066, .3), { x: .03, y: -.05 }));
  /* legs */
  limb('thigh', 'black', THIGH.body(.93, 24, 12));
  pl(THIGH, 'thigh', 'grey', -.66, .325, s => -.36 + .03 * s, s => -.03 - .05 * (1 - s), { h: .02, ns: 7, nt: 8, bev: .01 }); pl(THIGH, 'thigh', 'grey', .345, 1.29, s => -.32, s => -.06 + .06 * s, { h: .018, nt: 8 }); pl(THIGH, 'thigh', 'grey', 1.31, 2.39, s => -.33, s => 0 - s * .03, { h: .018, nt: 8 }); pl(THIGH, 'thigh', 'grey', 2.41, 3.5, -.34, -.06, { h: .016, nt: 8 }); pl(THIGH, 'thigh', 'grey', 3.54, 5.58, -.33, -.14, { h: .012, nt: 7 }); pl(THIGH, 'thigh', 'grey', -.5, 1.4, -.40, -.36, { h: .012 });
  limb('shin', 'black', SHIN.body(.93, 24, 12)); limb('shin', 'black', G.sph(.06, 16, 12)); limb('shin', 'black', at(G.cyl(.036, .036, .14, 18), { rz: PI / 2 }));
  limb('shin', 'silver', at(poly([[-.045, -.10], [.045, -.10], [.062, -.01], [.05, .085], [0, .11], [-.05, .085], [-.062, -.01]], .022, .01), { z: .076, y: .005, rx: -.06 })); limb('shin', 'silver', at(poly([[-.022, -.07], [.022, -.07], [.03, 0], [0, .075], [-.03, 0]], .012, .008), { z: .096, y: .005, rx: -.06 }));
  pl(SHIN, 'shin', 'silver', -.66, .66, s => -.40, s => -.115 + .03 * Math.abs(s * 2 - 1), { h: .022, ns: 8, nt: 8, ridge: .012, bev: .01 }); pl(SHIN, 'shin', 'grey', .74, 1.85, -.36, s => -.05 - .02 * s, { h: .018, nt: 8 }); pl(SHIN, 'shin', 'grey', -1.85, -.74, -.36, s => -.07 + .02 * s, { h: .016, nt: 8 }); pl(SHIN, 'shin', 'grey', 1.93, PI - .03, -.33, -.06, { h: .02, nt: 8 }); pl(SHIN, 'shin', 'grey', PI + .03, 4.35, -.33, -.06, { h: .02, nt: 8 });
  limb('shin', 'silver', at(new THREE.CylinderGeometry(.066, .072, .05, 24, 1, true), { y: -.385 }));
  /* boots: a loft lying along the foot */
  const FOOT = new Loft([[-.085, .034, .045, .03, 2.6, .012], [-.06, .05, .07, .036, 2.8, .006], [0, .055, .082, .038, 2.8], [.07, .058, .058, .038, 2.8], [.13, .062, .036, .036, 2.7, -.004], [.18, .052, .022, .034, 2.5, -.008], [.205, .024, .01, .024, 2.3, -.012]]);
  const lay = { rx: PI / 2, sz: -1 }, foot = g => { const q = g.clone(), P = q.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i), P.getZ(i) - .055, P.getY(i)); const a = q.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } q.computeVertexNormals(); return q; };
  limb('foot', 'black', foot(FOOT.body(.93, 24, 16)));
  limb('foot', 'silver', foot(plate(FOOT, -1.35, 1.35, .078, .196, { h: .014, ns: 9 }))); limb('foot', 'silver', foot(plate(FOOT, -1.35, 1.35, -.005, .07, { h: .018, ns: 9 }))); limb('foot', 'silver', foot(plate(FOOT, .5, 1.6, -.075, -.012, { h: .014 }))); limb('foot', 'silver', foot(plate(FOOT, -1.6, -.5, -.075, -.012, { h: .014 })));
  limb('foot', 'black', at(bevelBox(.128, .02, .285, .3), { y: -.094, z: .06 })); limb('foot', 'silver', at(G.cyl(.03, .034, .02, 18), { x: .062, y: .0, rz: PI / 2 })); limb('foot', 'black', at(G.cyl(.02, .02, .026, 18), { x: .062, y: .0, rz: PI / 2 }));
  /* boosters, one style per sheet */
  if (mk === 1) { // rocket canisters behind the calf
    const c = [[0, .13], [.018, .125], [.03, .1], [.034, .07], [.05, .055], [.055, .03], [.055, -.04], [.049, -.045], [.049, -.052], [.058, -.058], [.058, -.10], [.05, -.11], [.04, -.145], [.034, -.14], [.03, -.10]].map(p => p);
    limb('shin', 'pod', at(G.lathe(c.slice().reverse(), 24), { z: -.165, y: -.27, x: .012 })); limb('shin', 'silver', at(G.tor(.053, .005, 8, 24), { z: -.165, y: -.258, x: .012, rx: PI / 2 })); limb('shin', 'pod', at(bevelBox(.03, .08, .09), { z: -.105, y: -.25 })); limb('shin', 'jet', at(G.disc(.034, 20), { z: -.165, y: -.40, x: .012, rx: PI / 2 }));
  } else { // twin slotted pods hugging the heel
    for (const x of [-.036, .036]) { limb('shin', 'pod', at(poly([[-.05, -.13], [.045, -.13], [.062, -.08], [.062, .05], [.03, .10], [-.035, .10], [-.05, .06]], .046, .01), { x, y: -.34, z: -.118, ry: PI / 2 })); limb('shin', 'jet', at(bevelBox(.012, .105, .012, .3), { x, y: -.345, z: -.186 })); limb('shin', 'silver', at(bevelBox(.026, .012, .04, .3), { x, y: -.228, z: -.12 })); limb('shin', 'jet', at(G.box(.024, .004, .06), { x, y: -.482, z: -.115 })); }
    limb('shin', 'pod', at(bevelBox(.09, .05, .05), { y: -.3, z: -.08 }));
  }
  return P;
}

/* ---------- jets ---------- */
const flameMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: clock, p: { value: .3 }, c: { value: C('#2f9bff') } },
  vertexShader: 'varying vec2 vU; varying vec3 vN,vV; uniform float uT,p; void main(){ vU=uv; vec3 q=position; float t=-q.y; q.xz*=1.+.12*sin(uT*47.+t*9.); q.y*=(.25+p*1.9)*(1.+.10*sin(uT*61.)); vN=normalMatrix*normal; vec4 m=modelViewMatrix*vec4(q,1.); vV=-m.xyz; gl_Position=projectionMatrix*m; }',
  fragmentShader: 'varying vec2 vU; varying vec3 vN,vV; uniform vec3 c; uniform float p; void main(){ float f=abs(dot(normalize(vN),normalize(vV))); float y=clamp(vU.y,0.,1.); f=clamp(f,0.,1.); float a=pow(y,1.6)*pow(f,1.6)*(.45+p); vec3 k=mix(c,vec3(1.),pow(y,3.)*f); gl_FragColor=vec4(k*a*3.4,a); }' });
const flameGeo = (() => { const g = G.lathe([[.002, -1], [.03, -.7], [.05, -.35], [.05, -.12], [.032, 0]], 16); return g; })();

/* ---------- poses: joint -> [x,y,z] for the left side; right side mirrors y,z ---------- */
const POSE = {
  hero: { chest: [-.05, .0, 0], head: [0, 0, 0], shoulderL: [.05, 0, .42], shoulderR: [.05, 0, .42], foreL: [-.5, 0, 0], foreR: [-.5, 0, 0], thighL: [-.10, .15, .19], thighR: [.06, .15, .19], shinL: [.14, 0, 0], shinR: [.10, 0, 0], footL: [-.02, .1, -.17], footR: [-.12, .1, -.17] },
  hover: { chest: [.02, 0, 0], head: [0, 0, 0], shoulderL: [.18, 0, .5], shoulderR: [.18, 0, .5], foreL: [-.55, 0, 0], foreR: [-.55, 0, 0], thighL: [-.42, .05, .10], thighR: [.10, .05, .08], shinL: [.75, 0, 0], shinR: [.25, 0, 0], footL: [.55, 0, 0], footR: [.6, 0, 0] },
  fly: { chest: [-.12, 0, 0], head: [-.75, 0, 0], shoulderL: [.42, 0, .32], shoulderR: [.42, 0, .32], foreL: [-.12, 0, 0], foreR: [-.12, 0, 0], thighL: [.10, 0, .06], thighR: [.02, 0, .06], shinL: [.14, 0, 0], shinR: [.3, 0, 0], footL: [.9, 0, 0], footR: [.9, 0, 0] },
  boost: { chest: [-.10, .12, 0], head: [-.95, 0, 0], shoulderL: [.32, 0, .18], shoulderR: [-3.0, 0, .02], foreL: [-.1, 0, 0], foreR: [-.05, 0, 0], thighL: [.06, 0, .02], thighR: [.0, 0, .02], shinL: [.05, 0, 0], shinR: [.35, 0, 0], footL: [1.05, 0, 0], footR: [1.05, 0, 0] },
  smash: { chest: [-.1, 0, 0], head: [-.8, 0, 0], shoulderL: [-2.95, 0, -.08], shoulderR: [-2.95, 0, -.08], foreL: [-.12, 0, 0], foreR: [-.12, 0, 0], thighL: [.12, 0, .04], thighR: [-.35, 0, .04], shinL: [.1, 0, 0], shinR: [1.1, 0, 0], footL: [1.0, 0, 0], footR: [1.0, 0, 0] },
  aim: { chest: [.02, 0, 0], head: [0, 0, 0], shoulderL: [-1.5, -.12, .12], shoulderR: [-1.5, -.12, .12], foreL: [-.08, 0, 0], foreR: [-.08, 0, 0], handL: [-1.2, 0, 0], handR: [-1.2, 0, 0], thighL: [-.10, .15, .19], thighR: [.06, .15, .19], shinL: [.14, 0, 0], shinR: [.10, 0, 0], footL: [-.02, .1, -.17], footR: [-.12, .1, -.17] },
  land: { chest: [.55, 0, 0], head: [-.45, 0, 0], shoulderL: [.9, 0, .9], shoulderR: [-1.0, 0, .25], foreL: [-.3, 0, 0], foreR: [-.15, 0, 0], thighL: [-1.65, .1, .2], thighR: [-.25, .1, .15], shinL: [1.75, 0, 0], shinR: [1.75, 0, 0], footL: [-.1, 0, 0], footR: [.9, 0, 0] },
  cheer: { chest: [-.15, 0, 0], head: [-.15, 0, 0], shoulderL: [-2.8, 0, .45], shoulderR: [-2.8, 0, .45], foreL: [-.5, 0, 0], foreR: [-.5, 0, 0], thighL: [-.5, 0, .12], thighR: [.05, 0, .1], shinL: [.9, 0, 0], shinR: [.15, 0, 0], footL: [.4, 0, 0], footR: [.5, 0, 0] },
};
const BONES = ['chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'upperL', 'upperR', 'foreL', 'foreR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];

const ORDER = { foot: .06, shin: .18, thigh: .32, hip: .42, chest: .56, shoulder: .68, upper: .72, fore: .8, hand: .88, neck: .9, head: .96 };
export class Suit {
  constructor(mk = 1, hq = true) {
    this.mk = mk; this.root = new THREE.Group(); this.root.rotation.order = 'YXZ';
    const b = this.b = {}, J = (n, p, x, y, z) => { const g = b[n] = new THREE.Group(); g.position.set(x, y, z); (p ? b[p] : this.root).add(g); };
    J('hip', null, 0, 0, 0); J('chest', 'hip', 0, .1, 0); J('neck', 'chest', 0, .57, -.004); J('head', 'neck', 0, .045, .006); b.head.scale.setScalar(1.1);
    for (const [s, k] of [['L', 1], ['R', -1]]) { J('shoulder' + s, 'chest', k * .272, .408, -.004); J('upper' + s, 'shoulder' + s, 0, 0, 0); J('fore' + s, 'shoulder' + s, 0, -.295, 0); J('hand' + s, 'fore' + s, 0, -.255, 0); J('thigh' + s, 'hip', k * .1, -.075, 0); J('shin' + s, 'thigh' + s, 0, -.45, 0); J('foot' + s, 'shin' + s, 0, -.455, 0); }
    this.asm = { value: 1 }; this.M = metals(hq, this.asm); const P = bodyParts(mk); { const bz = depth => { const s = new THREE.Shape(); [[.012, .075], [-.034, -.012], [-.004, -.012], [-.014, -.075], [.034, .016], [.004, .016]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 1 }); }; const g = bz(.012); g.translate(0, .352, .196); this.coreM = new THREE.MeshBasicMaterial({ color: '#fff' }); const m = new THREE.Mesh(g, this.coreM), k = bz(.008); k.scale(1.32, 1.22, 1); k.translate(0, .352, .19); const f = new THREE.Mesh(k, this.M.eye.clone()); f.material.color.set('#0b1020'); b.chest.add(m, f); this.coreG = glow('#6fd0ff', .55, .3); this.coreG.position.set(0, .352, .27); b.chest.add(this.coreG); }
    for (const bone in P) for (const mat in P[bone]) { const gs = P[bone][mat].map(g => { let q = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); q.computeBoundingBox(); const ct = q.boundingBox.getCenter(V()), n = q.attributes.position.count, pl = new Float32Array(n * 4), od = clamp((ORDER[bone.replace(/[LR]$/, '')] ?? .5) + (Math.abs(Math.sin(ct.x * 91 + ct.y * 57 + ct.z * 33)) - .5) * .22); for (let i = 0; i < n; i++) pl.set([ct.x, ct.y, ct.z, mat === 'black' ? -1 : od], i * 4); q.setAttribute('plt', new THREE.BufferAttribute(pl, 4)); return q; }); const m = new THREE.Mesh(mergeGeometries(gs), this.M[mat]); m.castShadow = mat !== 'eye' && mat !== 'jet'; m.receiveShadow = true; b[bone].add(m); }
    this.flames = []; for (const s of ['L', 'R']) for (const [x, y, z, w] of mk === 1 ? [[s === 'L' ? .012 : -.012, -.40, -.165, 1.0]] : [[-.036, -.475, -.118, .72], [.036, -.475, -.118, .72]]) { const f = new THREE.Mesh(flameGeo, flameMat()); f.position.set(x, y, z); f.scale.set(w, .62, w); f.renderOrder = 6; b['shin' + s].add(f); this.flames.push(f); const gl = glow('#3aa8ff', .5, .55); gl.position.set(x, y - .04, z); b['shin' + s].add(gl); f.gl = gl; }
    this.eyes = [-1, 1].map(s => { const g = glow('#8fd8ff', .16, .5); g.position.set(s * .055, .125, .118); b.head.add(g); return g; });
    // Thunder Fists: oversized gauntlets that grow out of the forearms when called
    this.fistK = 0; this.fistWant = 0; this.fists = ['L', 'R'].map(s => { const g = new THREE.Group(), add = (geo, m, y) => { const n = geo.attributes.position.count; geo.setAttribute('plt', new THREE.BufferAttribute(new Float32Array(n * 4).fill(-1), 4)); const q = new THREE.Mesh(geo, this.M[m]); q.position.y = y; q.castShadow = true; g.add(q); return q; };
      add(bevelBox(.30, .27, .31, .22), 'yellow', -.12); add(bevelBox(.325, .06, .335, .3), 'black', -.02); add(bevelBox(.22, .16, .24, .2), 'yellow', .10); add(new THREE.CylinderGeometry(.1, .13, .1, 20), 'black', .21); for (let i = 0; i < 4; i++) add(bevelBox(.066, .09, .07, .3), 'black', -.265).position.set((i - 1.5) * .072, -.265, .07);
      const gl = glow('#ffc83a', 1.1, .5); gl.position.y = -.2; g.add(gl); g.scale.setScalar(.001); g.visible = false; b['hand' + s].add(g); return g; });
    this.pose = 'hover'; this.thrust = .3; this.run = 0; this.runPhase = 0; this.t = 0; this.snap = true;
  }
  assemble() { this.asm.value = 0; }
  fistsOn(v) { this.fistWant = v ? 1 : 0; if (v) this.fistK = Math.max(this.fistK, .02); }
  power(p, t) { const k = .55 + p * .9 + (p >= 1 ? .35 * Math.sin(t * 9) : .08 * Math.sin(t * 2.4)); this.coreM.color.setRGB(lerp(.5, 2.6, p) * k, lerp(1.9, 1.7, p) * k, lerp(3.4, .5, p) * k); this.coreG.material.color.setRGB(lerp(.4, 1, p), lerp(.8, .78, p), lerp(1, .25, p)); this.coreG.material.opacity = .22 + p * .3; }
  update(dt, look = 0) {
    this.asm.value = Math.min(1, this.asm.value + dt / 1.7); const done = this.asm.value > .97; for (const e of this.eyes) e.visible = done; this.M.eye.visible = done; this.coreG.visible = this.coreM.visible = this.asm.value > .7;
    this.fistK = damp(this.fistK, this.fistWant, this.fistWant ? 7 : 10, dt); for (const g of this.fists) { g.visible = this.fistK > .03; g.scale.setScalar(this.fistK * (1 + .35 * Math.sin(this.fistK * PI))); }
    this.t += dt; const T = POSE[this.pose], t = this.t, k = this.snap ? 1 : 1 - Math.exp(-(this.pose === 'smash' ? 18 : 8) * dt); this.snap = false;
    this.runPhase += dt * this.run * 11; const rp = this.runPhase, rn = clamp(this.run);
    for (const n of BONES) { const p = T[n] || (n.startsWith('hand') && this.lab ? [0, 0, 0] : null); if (!p) continue; const r = this.b[n].rotation, m = n.endsWith('R') ? -1 : 1; let [x, y, z] = p;
      const br = Math.sin(t * 1.7 + (m > 0 ? 0 : .9)); if (this.pose === 'hover') { if (n[0] === 's' && n[1] === 'h' && n[2] === 'o') z += br * .06, x += br * .05; if (n.startsWith('thigh')) x += br * .06; if (n.startsWith('shin')) x += br * .07; } else if (this.pose === 'hero') { if (n === 'chest') x += br * .015; } else if (this.pose === 'cheer') { if (n.startsWith('fore')) z += Math.sin(t * 9) * .15; }
      if (rn > .02 && this.pose === 'hero') { const s = Math.sin(rp + (m > 0 ? 0 : PI)), c = Math.cos(rp + (m > 0 ? 0 : PI)); if (n.startsWith('thigh')) x = lerp(x, -.25 - s * .85, rn), z *= .4; if (n.startsWith('shin')) x = lerp(x, .55 + Math.max(0, c) * 1.1, rn); if (n.startsWith('shoulder')) x = lerp(x, s * .8, rn), z = lerp(z, .18, rn); if (n.startsWith('fore')) x = lerp(x, -1.4, rn); if (n === 'chest') x = lerp(x, .22, rn); if (n.startsWith('foot')) z = 0; }
      if (n === 'head') y += look; r.x = lerp(r.x, x, k); r.y = lerp(r.y, y * m, k); r.z = lerp(r.z, z * m, k); }
    for (const f of this.flames) { f.material.uniforms.p.value = damp(f.material.uniforms.p.value, this.thrust, 9, dt); const p = f.material.uniforms.p.value; f.visible = p > .03; f.gl.material.opacity = p * .55; f.gl.scale.setScalar(.25 + p * .55); }
  }
}
