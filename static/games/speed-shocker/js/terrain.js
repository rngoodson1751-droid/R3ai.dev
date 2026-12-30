// Floating islands: shape, ground height for collision, water, waterfalls, plants.
import * as THREE from 'three';
import { V, C, TAU, PI, clamp, lerp, smooth, rng, noise, fbm, part, join, place, G, lump, uber, crystalCluster, crystalGeo, mesh, clock, noiseTex, mat4 } from './util.js';
import { SUN } from './sky.js';

export const isles = {};
export const colliders = [];     // {x,y,z,r,h}: upright cylinders
export const terrainMat = uber({ terrain: 1, rough: .93, rim: .2 });
export const propMat = uber({ rim: .3 });
export const crystalMat = uber({ rim: .75, rough: .3 });

const edge = (I, a) => I.r * (.84 + .2 * (fbm(Math.cos(a) * 1.7 + I.seed * 9, Math.sin(a) * 1.7 + 5, I.seed, 3) * 2 - .85) * .55 + .03 * Math.sin(a * 5 + I.seed));

export class Isle {
  constructor(o) {
    Object.assign(this, { seed: 1, hills: 4, depth: o.r * .85, pads: [], theme: 'green', trees: 0, flowers: 0, crystals: 0 }, o);
    isles[o.id] = this;
    if (o.river) this.riverX = z => o.river * Math.sin(z * .032 + 1) + 6;
  }
  edgeAt(lx, lz) { return edge(this, Math.atan2(lz, lx)); }
  base(lx, lz) {
    const d = Math.hypot(lx, lz) / this.edgeAt(lx, lz);
    let h = this.hills * (fbm(lx * .021 + this.seed * 3, lz * .021, 1, 4) * 2 - .75) * (1 - smooth(.72, 1, d));
    if (this.terrace) { const [ax, az, amt] = this.terrace; const s = (lx * ax + lz * az) / this.r + (noise(lx * .03, lz * .03, 4) - .5) * .25; h += amt * (smooth(.18, .26, s) + smooth(.48, .56, s)) * (1 - smooth(.86, 1, d) * .5); }
    if (this.bowl) { const b = Math.hypot(lx, lz) / this.bowl; h = lerp(h, -4.5, 1 - smooth(.72, 1.08, b)); }
    if (this.riverX) { const k = Math.abs(lx - this.riverX(lz)); h = lerp(-4, h, smooth(4.5, 10, k)); }
    return h - 2.6 * d ** 9;
  }
  local(lx, lz) {
    let h = this.base(lx, lz);
    for (const p of this.pads) { const d = Math.hypot(lx - p.x, lz - p.z); if (d < p.r * 1.7) { if (p.h === undefined) p.h = this.base(p.x, p.z); h = lerp(p.h, h, smooth(p.r, p.r * 1.7, d)); } }
    return h;
  }
  bottom(d) { return -this.depth * (1 - d ** 1.7) ** .8 - 3; }
  top(x, z) { return this.y + this.local(x - this.x, z - this.z); }
  build(Q) {
    const nT = Math.round(clamp(this.r * 1.7, 36, 180) * Q.detail), nR = Math.round(clamp(this.r * .6, 10, 64) * Q.detail), nB = Math.round(clamp(this.r * .22, 7, 20)), P = [], K = [], idx = [];
    const pal = { green: ['#2f8f3a', '#86d24c', '#c4e35e'], violet: ['#3a7d5c', '#7a5bc0', '#c18be8'], sand: ['#4aa84e', '#ffe0a0', '#ffd48a'], dark: ['#3b2a55', '#58406f', '#74548c'], teal: ['#1f8a6a', '#54cf8e', '#a8ec9a'] }[this.theme].map(C);
    const rocks = ['#6b4a72', '#4a3566', '#8a5f70', '#a77a78'].map(C), dirt = C('#7a5140'), k = C('#000'), v = C('#000');
    for (let i = 0; i <= nR + nB; i++) for (let j = 0; j <= nT; j++) {
      const a = j / nT * TAU, ca = Math.cos(a), sa = Math.sin(a), E = edge(this, a);
      if (i <= nR) {
        const t = (i / nR) ** .82, lx = ca * E * t, lz = sa * E * t, h = this.local(lx, lz); P.push(lx, h, lz);
        const n1 = fbm(lx * .05 + 3, lz * .05, this.seed, 3), n2 = noise(lx * .21, lz * .21, 2), sl = Math.hypot(this.local(lx + 1, lz) - h, this.local(lx, lz + 1) - h);
        k.copy(pal[0]).lerp(pal[1], smooth(.3, .62, n1)).lerp(pal[2], smooth(.62, .9, n2) * .5);
        if (this.bowl) k.lerp(v.set('#f2cf94'), 1 - smooth(this.bowl * .86, this.bowl * 1.18, Math.hypot(lx, lz)));
        if (this.riverX) k.lerp(v.set('#8a7a5e'), 1 - smooth(5, 8.5, Math.abs(lx - this.riverX(lz))));
        for (const p of this.pads) if (p.c) k.lerp(v.set(p.c).multiplyScalar(.85 + n2 * .3), 1 - smooth(p.r * .82, p.r * 1.05, Math.hypot(lx - p.x, lz - p.z) + (n2 - .5) * 2));
        if (this.paths) for (const [x0, z0, x1, z1, w] of this.paths) { const dx = x1 - x0, dz = z1 - z0, u = clamp(((lx - x0) * dx + (lz - z0) * dz) / (dx * dx + dz * dz)), dd = Math.hypot(lx - x0 - dx * u, lz - z0 - dz * u); k.lerp(v.set('#cfa77c').multiplyScalar(.85 + n2 * .3), .85 * (1 - smooth(w * .6, w, dd + (n2 - .5) * 1.5))); }
        k.lerp(rocks[0], smooth(.75, 1.4, sl)); k.lerp(dirt, smooth(.955, 1, t) * .7);
      } else {
        const u = (i - nR) / nB, rn = fbm(ca * 2.3 + this.seed, sa * 2.3, u * 3 + this.seed * 2, 4), st = fbm(ca * 5 + this.seed, sa * 5, this.seed, 2);
        const rr = E * (1 - u ** 1.75) * (1 + (rn - .5) * .75 * Math.sin(u * PI) + .035 * (u < .12 ? 1 : 0)), y = -2.6 - this.depth * (u ** .82) * (.72 + st * .56) + (rn - .5) * 4;
        P.push(ca * rr, i === nR + nB ? -this.depth * .98 : y, sa * rr);
        const b = .5 + .5 * Math.sin(y * .55 + rn * 9); k.copy(rocks[0]).lerp(rocks[1], u).lerp(rocks[b > .62 ? 3 : 2], b * .55); if (u < .13) k.lerp(dirt, .55); if (u < .1 && st > .5) k.lerp(pal[0], .8);
      }
      K.push(k.r, k.g, k.b);
      if (i < nR + nB && j < nT) { const q = i * (nT + 1) + j, w = q + nT + 1; idx.push(q, q + 1, w, q + 1, w + 1, w); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('fx', new THREE.BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
    // weld the seam's normals
    const N = g.attributes.normal; for (let i = 0; i <= nR + nB; i++) { const a = i * (nT + 1), b = a + nT, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
    return this.mesh = mesh(g, terrainMat, this);
  }
}

// Push a sphere out of every island and prop. Returns ground height when standing.
const tmp = V();
export function collide(p, vel, rad = 1) {
  let ground = null, hit = 0;
  for (const id in isles) {
    const I = isles[id], lx = p.x - I.x, lz = p.z - I.z, ly = p.y - I.y; if (ly > I.hills + 30 || ly < -I.depth - 6) continue;
    const dist = Math.hypot(lx, lz), E = I.edgeAt(lx, lz); if (dist > E + rad) continue;
    const d = Math.min(dist / E, 1), top = I.local(lx, lz), bot = I.bottom(d);
    if (ly >= top) { if (dist < E && ly < top + 30) ground = Math.max(ground ?? -1e9, I.y + top); if (ly - top < .02) { if (dist < E) p.y = I.y + top; } continue; }
    if (ly < bot - rad) continue;
    const up = top - ly, out = E + rad - dist, dn = ly - bot + rad;
    if (up < out && up < Math.max(dn, 6)) { p.y = I.y + top; if (vel.y < 0) { hit = Math.max(hit, -vel.y); vel.y = 0; } ground = p.y; }
    else if (out < dn) { const k = out / (dist || 1); p.x += lx * k; p.z += lz * k; tmp.set(lx, 0, lz).normalize(); const vn = vel.dot(tmp); if (vn < 0) { hit = Math.max(hit, -vn); vel.addScaledVector(tmp, -vn * 1.25); } }
    else { p.y = I.y + bot - rad; if (vel.y > 0) { hit = Math.max(hit, vel.y); vel.y *= -.2; } }
  }
  for (const c of colliders) {
    const dx = p.x - c.x, dz = p.z - c.z, R = c.r + rad; if (Math.abs(dx) > R || Math.abs(dz) > R) continue; const dd = Math.hypot(dx, dz);
    if (dd > R || p.y > c.y + c.h || p.y < c.y - 2) continue;
    if (p.y > c.y + c.h - 1.4 && vel.y <= 0) { p.y = c.y + c.h; vel.y = 0; ground = p.y; continue; }
    const k = R / (dd || .01); p.x = c.x + dx * k; p.z = c.z + dz * k; tmp.set(dx, 0, dz).normalize(); const vn = vel.dot(tmp); if (vn < 0) { hit = Math.max(hit, -vn); vel.addScaledVector(tmp, -vn * 1.25); }
    if (p.y - (c.y + c.h) > -.1) ground = c.y + c.h;
  }
  return { ground, hit };
}

/* ---------- water ---------- */
const waterU = { uT: clock, uN: { value: noiseTex }, L: { value: SUN } };
const fogU = { fogColor: { value: C('#000') }, fogDensity: { value: .00105 }, fogNear: { value: 1 }, fogFar: { value: 2 } };
const waterMat = new THREE.ShaderMaterial({ transparent: true, fog: true, uniforms: { ...waterU, ...fogU },
  vertexShader: `varying vec3 vW; \n${THREE.ShaderChunk.fog_pars_vertex}\n void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition; \n${THREE.ShaderChunk.fog_vertex}\n }`,
  fragmentShader: `varying vec3 vW; uniform float uT; uniform sampler2D uN; uniform vec3 L; \n${THREE.ShaderChunk.fog_pars_fragment}\n
  void main(){ vec2 p=vW.xz; vec4 a=texture2D(uN,p*.035+vec2(uT*.02,uT*.012)), b=texture2D(uN,p*.08-vec2(uT*.018,-uT*.025));
    vec3 N=normalize(vec3((a.g+b.b-1.)*.55,1.,(a.b+b.g-1.)*.55)); vec3 V=normalize(cameraPosition-vW); float f=pow(clamp(1.-dot(N,V),0.,1.),3.); vec3 R=reflect(-V,N); float e=smoothstep(-.7,.8,R.x);
    vec3 sky=mix(vec3(.20,.20,.75),vec3(.85,.42,.48),e); vec3 c=mix(vec3(.02,.30,.42),vec3(.06,.62,.68),a.r*b.r*1.9); c=mix(c,sky,.18+f*.75);
    c+=vec3(1.6,1.1,.8)*pow(max(dot(R,L),0.),90.)*1.6; c+=vec3(.7,.95,1.)*smoothstep(.62,.75,a.a*.5+b.r*.5)*.22; gl_FragColor=vec4(c,.88); \n${THREE.ShaderChunk.fog_fragment}\n }` });
export function water(geo, o) { const m = mesh(geo, waterMat, { ...o, cast: false, recv: false }); return m; }

const fallMat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: true, uniforms: { ...waterU, ...fogU },
  vertexShader: `varying vec2 vU; varying float vX; \n${THREE.ShaderChunk.fog_pars_vertex}\n void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vX=w.x; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition; \n${THREE.ShaderChunk.fog_vertex}\n }`,
  fragmentShader: `varying vec2 vU; varying float vX; uniform float uT; uniform sampler2D uN; \n${THREE.ShaderChunk.fog_pars_fragment}\n
  void main(){ float v=vU.y; vec2 q=vec2(vU.x*.55,v*.55); float sp=uT*.55; float n=texture2D(uN,vec2(q.x,q.y*.6+sp*.6)).g, n2=texture2D(uN,vec2(q.x*2.7,q.y*1.1+sp)).b, n3=texture2D(uN,vec2(q.x*6.,q.y*.5+sp*.8)).a;
    float foam=smoothstep(.42,.78,n*.45+n2*.35+n3*.3); vec3 c=mix(vec3(.16,.52,.85),vec3(1.05,1.15,1.35),foam); c=mix(c,c*vec3(1.2,.86,.86),smoothstep(0.,300.,vX)*.6);
    float ed=smoothstep(0.,.14,vU.x+(n-.5)*.12)*smoothstep(1.,.86,vU.x+(n2-.5)*.12); float a=ed*(.55+.45*foam)*smoothstep(1.,.45,v+(n2-.5)*.45); gl_FragColor=vec4(c,a); \n${THREE.ShaderChunk.fog_fragment}\n }` });
const falls = [];
export function waterfall(x, y, z, dir, w, H) {
  const nx = 10, ny = 26, g = new THREE.PlaneGeometry(1, 1, nx, ny), P = g.attributes.position, U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) { const u = U.getX(i), t = 1 - U.getY(i); const out = 1.5 + 6.5 * Math.min(1, t * 5) ** .6 + t * 2, dn = t < .06 ? t * 4 : .24 + (t - .06) * H, ww = w * (1 + t * .5); const s = (u - .5) * ww, curve = Math.cos((u - .5) * 2.6) * 1.6; P.setXYZ(i, s, -dn, out - 3 + curve); U.setXY(i, u, t); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, fallMat); m.position.set(x, y, z); m.rotation.y = dir; m.renderOrder = 2; falls.push([x + Math.sin(dir) * 7, y - H * .8, z + Math.cos(dir) * 7, w]); return m;
}
export const fallSpots = falls;

/* ---------- plants ---------- */
const leaf = (c0, c1) => (x, y) => C(c0).lerp(C(c1), clamp(y * .5 + .45));
function tree(kind, s, D) {
  const L = [part(G.cyl(.16, .34, 2.6, 8), '#7a4a34', { y: 1.3 }), part(G.cyl(.07, .13, 1.3, 6), '#7a4a34', { x: .45, y: 2.3, rz: -.8 }), part(G.cyl(.07, .13, 1.2, 6), '#7a4a34', { x: -.4, y: 2.1, rz: .8 })], r = rng(s);
  const pal = [['#1f7a3a', '#9ade4e'], ['#a23fa8', '#ffb3ea'], ['#167a6e', '#7cf0b8'], ['#c2571f', '#ffd25e']][kind];
  if (kind === 2) for (let i = 0; i < 4; i++) L.push(part(lump(1.5 - i * .3, D, .28, s + i, 2, .8), leaf(...pal), { y: 2.2 + i * 1.05 }));
  else for (let i = 0; i < 7; i++) { const a = i * 2.4, d = i ? 1.15 : 0; L.push(part(lump(i ? 1.05 + r() * .35 : 1.65, i ? D : D + 1, .42, s + i, 3.2, .88), leaf(...pal), { x: Math.cos(a) * d, z: Math.sin(a) * d, y: 3.6 + (i ? (r() - .4) * 1.2 : .5) })); }
  return join(L);
}
function flowerGeo(c) {
  const L = [part(G.cyl(.02, .03, .6, 4), '#3f9b4a', { y: .3 })];
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; L.push(part(G.sph(.13, 6, 4), c, { x: Math.cos(a) * .17, z: Math.sin(a) * .17, y: .62, sy: .45, glow: .12 })); }
  L.push(part(G.sph(.1, 6, 4), '#ffe066', { y: .66, glow: .5 })); return join(L);
}
function grassGeo() {
  const P = [], K = [], r = rng(3), a = C('#2c8a38'), b = C('#94dc52');
  for (let i = 0; i < 5; i++) { const t = r() * TAU, d = r() * .28, x = Math.cos(t) * d, z = Math.sin(t) * d, h = .55 + r() * .45, w = .055, ax = Math.cos(t * 3) * w, az = Math.sin(t * 3) * w, lx = (r() - .5) * .35, lz = (r() - .5) * .35; P.push(x - ax, 0, z - az, x + ax, 0, z + az, x + lx, h, z + lz); K.push(a.r, a.g, a.b, a.r, a.g, a.b, b.r, b.g, b.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('fx', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); return g;
}
export function instanced(geo, mat, list, o = {}) {
  const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => { m.setMatrixAt(i, mat4(p)); if (p.c) m.setColorAt(i, C(p.c)); });
  m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? true; m.computeBoundingSphere(); return m;
}

// one instanced mesh per patch of sky, so off-screen patches (and distant shadows) cost nothing
export const patches = [];
function scatter(scene, geo, mat, list, o = {}) { const cells = {}; for (const p of list) (cells[Math.round(p.x / 190) + ',' + Math.round(p.z / 190)] ??= []).push(p); for (const k in cells) { const m = instanced(geo, mat, cells[k], o); scene.add(m); if (o.far) { const s = m.boundingSphere; patches.push([m, s.center, s.radius + o.far]); } } }
export function plant(scene, Q) {
  const windy = uber({ wind: .045, rim: .3, rough: .85, leafy: 1 }), grassy = uber({ wind: .22, rim: 0, rough: .9, side: THREE.DoubleSide });
  const gg = grassGeo(), trees = [[], [], [], []], flowers = [[], [], []], bushes = [], rocks = [], crys = [[], [], []];
  for (const id in isles) {
    const I = isles[id], r = rng(I.seed * 31 + 5), tufts = [], area = (I.r / 100) ** 2;
    const spot = (lim, clear = 1) => { for (let t = 0; t < 12; t++) { const a = r() * TAU, E = edge(I, a), d = Math.sqrt(r()) * lim * E, x = Math.cos(a) * d, z = Math.sin(a) * d; if (I.pads.some(p => Math.hypot(x - p.x, z - p.z) < p.r * clear + .5)) continue; if (I.bowl && Math.hypot(x, z) < I.bowl * 1.1) continue; if (I.riverX && Math.abs(x - I.riverX(z)) < 10) continue; if (I.paths && clear && I.paths.some(([x0, z0, x1, z1, w]) => { const dx = x1 - x0, dz = z1 - z0, u = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - x0 - dx * u, z - z0 - dz * u) < w; })) continue; return { x: I.x + x, y: I.y + I.local(x, z) - .08, z: I.z + z, ry: r() * TAU }; } };
    const put = (n, arr, lim, f, clear) => { for (let i = 0; i < n; i++) { const p = spot(lim, clear); if (p) arr(i).push({ ...p, ...f() }); } };
    put(I.trees, () => trees[I.theme === 'violet' ? (r() < .7 ? 1 : 2) : I.theme === 'teal' ? (r() < .6 ? 2 : 0) : [0, 0, 1, 2, 3][r() * 5 | 0]], .86, () => ({ s: 1.1 + r() * 1.1 }));
    for (const p of [].concat(...trees).slice(-I.trees)) if (Math.hypot(p.x - I.x, p.z - I.z) < I.r) colliders.push({ x: p.x, y: p.y, z: p.z, r: .5 * p.s, h: 2.6 * p.s });
    put(I.flowers, () => flowers[r() * 3 | 0], .93, () => ({ s: .8 + r() * 1.1 }));
    put(I.trees * 1.1 | 0, () => bushes, .92, () => ({ s: .5 + r() * .9, c: ['#ffffff', '#ffc8ef', '#cfffd8', '#fff0b0'][r() * 4 | 0] }));
    put(I.r * .22 | 0, () => rocks, .95, () => ({ s: .4 + r() * 1.3, rx: r() * 3 }));
    put(I.crystals, () => crys[r() < .65 ? 0 : r() < .6 ? 1 : 2], .93, () => ({ s: 1 + r() * 2.4 }));
    if (I.theme !== 'dark' && I.r > 30) { put(Q.grass * area | 0, () => tufts, .96, () => ({ s: .8 + r() * .9 }), .95); if (tufts.length) scatter(scene, gg, grassy, tufts, { cast: false, far: 150 }); }
  }
  // crystals hanging off undersides
  for (const id in isles) { const I = isles[id], r = rng(I.seed + 99); for (let i = 0; i < I.crystals * .5; i++) { const a = r() * TAU, d = .3 + r() * .55, x = Math.cos(a) * d * I.r, z = Math.sin(a) * d * I.r; crys[r() * 2 | 0].push({ x: I.x + x, z: I.z + z, y: I.y + I.bottom(d) * .82, rx: PI + (r() - .5), rz: (r() - .5), s: 1.5 + r() * 3 }); } }
  trees.forEach((t, k) => t.length && scatter(scene, tree(k, k * 11 + 3, Q.leaf), windy, t));
  flowers.forEach((f, k) => f.length && scatter(scene, flowerGeo(['#d76bff', '#ff7ab8', '#ffffff'][k]), windy, f, { cast: false, far: 170 }));
  scatter(scene, join([part(lump(1, Q.leaf, .4, 5, 3.2, .75), leaf('#1e7d3c', '#8fe05a'), { y: .4 }), ...[0, 1, 2, 3, 4, 5, 6].map(i => part(G.sph(.11, 6, 5), '#ff9be0', { x: Math.cos(i * 2.4) * .75, z: Math.sin(i * 2.4) * .75, y: .75 + (i % 3) * .2, glow: .3 }))]), windy, bushes, { far: 330 });
  scatter(scene, part(lump(1, 1, .5, 8, 1.4, .7), '#8d7390', { flat: 1 }), propMat, rocks, { far: 330 });
  [['#4a1a9a', '#e6a0ff'], ['#0f4fa8', '#8ff4ff'], ['#a01a78', '#ffb0e0']].forEach((c, k) => crys[k].length && scatter(scene, crystalCluster(k + 4, 6, ...c, .42), crystalMat, crys[k]));
}
