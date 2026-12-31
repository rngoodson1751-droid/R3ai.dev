// Shared maths, noise, geometry and material helpers.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2, PI = Math.PI;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const C = c => new THREE.Color(c);
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };

export function rng(seed) {
  let a = seed * 7919 + 13 | 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y = 0, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  let u = x - X, v = y - Y, w = z - Z; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w);
  const l = lerp;
  return l(l(l(hash(X, Y, Z), hash(X + 1, Y, Z), u), l(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v),
    l(l(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), l(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w);
}
export function fbm(x, y = 0, z = 0, o = 4) { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); n += a; a *= .5; x = x * 2.03 + 17; y = y * 2.03 + 5; z = z * 2.03 + 9; } return s / n; }

/* ---------- a tiling noise texture, used by water, clouds, rock and more ---------- */
export const noiseTex = (() => {
  const N = 256, d = new Uint8Array(N * N * 4);
  const lat = (s, p) => { const r = rng(s), a = new Float32Array(p * p); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const chans = [[4, 5], [8, 4], [16, 3], [32, 2]].map(([p0, oct], c) => {
    const L = []; for (let o = 0; o < oct; o++) L.push([p0 << o, lat(c * 10 + o + 1, p0 << o)]);
    return (x, y) => {
      let s = 0, a = .5, n = 0;
      for (const [p, g] of L) {
        const fx = x * p / N, fy = y * p / N, X = fx | 0, Y = fy | 0; let u = fx - X, v = fy - Y; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
        const X1 = (X + 1) % p, Y1 = (Y + 1) % p;
        s += a * lerp(lerp(g[Y * p + X], g[Y * p + X1], u), lerp(g[Y1 * p + X], g[Y1 * p + X1], u), v); n += a; a *= .5;
      }
      return s / n;
    };
  });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) d[(y * N + x) * 4 + c] = clamp((chans[c](x, y) - .5) * 1.5 + .5) * 255;
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ---------- fog that is violet toward the galaxy and peach toward the sunset ---------- */
const CH = THREE.ShaderChunk;
CH.fog_pars_vertex = `#ifdef USE_FOG
varying float vFogDepth; varying vec3 vFogDir;
#endif`;
CH.fog_vertex = `#ifdef USE_FOG
vFogDepth = -mvPosition.z; vFogDir = transpose(mat3(viewMatrix)) * mvPosition.xyz;
#endif`;
CH.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; uniform float fogDensity; varying float vFogDepth; varying vec3 vFogDir;
vec3 skyFog(vec3 d){ if(fogColor.r+fogColor.g+fogColor.b>0.) return fogColor*mix(1.,.72,smoothstep(0.,.45,d.y)); float e = smoothstep(-.75,.85,d.x); vec3 lo = mix(vec3(.10,.07,.36),vec3(.62,.24,.36),e); vec3 hi = mix(vec3(.05,.03,.24),vec3(.26,.14,.50),e); return mix(lo,hi,smoothstep(-.05,.5,d.y)); }
#endif`;
CH.fog_fragment = `#ifdef USE_FOG
float fogFactor = 1.0 - exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
gl_FragColor.rgb = mix(gl_FragColor.rgb, skyFog(normalize(vFogDir)), clamp(fogFactor,0.,1.)*.86);
gl_FragColor.rgb = min(max(gl_FragColor.rgb, vec3(0.)), vec3(5.)); // cap glare: a tiny mirror-bright pixel would bloom into a white flash
#endif`;

export const clock = { value: 0 };           // shared time uniform

/* ---------- one "uber" material for every painted prop: vertex colour + (glow, metal) ---------- */
export function uber(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? .72, metalness: 0, side: o.side ?? THREE.FrontSide, flatShading: !!o.flat });
  m.onBeforeCompile = s => {
    s.uniforms.uT = clock; s.uniforms.uN = { value: noiseTex }; s.uniforms.uGlow = o.glow || { value: 1 };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 fx; varying vec2 vFx; varying vec3 vWP; varying vec3 vWN; uniform float uT;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vFx = fx;
      #ifdef USE_INSTANCING
        vec4 wp0 = modelMatrix*instanceMatrix*vec4(position,1.); vWN = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
      #else
        vec4 wp0 = modelMatrix*vec4(position,1.); vWN = normalize(mat3(modelMatrix)*normal);
      #endif
      vWP = wp0.xyz;
      ${o.wind ? `float wb = max(position.y,0.)*${o.wind.toFixed(3)}; transformed.x += wb*(sin(uT*1.7+wp0.x*.25+wp0.z*.2)+.5*sin(uT*3.1+wp0.z*.7)); transformed.z += wb*.6*cos(uT*1.3+wp0.x*.3);` : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vFx; varying vec3 vWP; varying vec3 vWN; uniform sampler2D uN; uniform float uT,uGlow;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = clamp(diffuseColor.rgb,0.,1.);
      ${o.terrain ? `
        vec3 tb = pow(abs(vWN),vec3(4.)); tb /= tb.x+tb.y+tb.z;
        vec4 nA = texture2D(uN,vWP.yz*.045)*tb.x + texture2D(uN,vWP.xz*.045)*tb.y + texture2D(uN,vWP.xy*.045)*tb.z;
        vec4 nB = texture2D(uN,vWP.yz*.19)*tb.x + texture2D(uN,vWP.xz*.19)*tb.y + texture2D(uN,vWP.xy*.19)*tb.z;
        float dt = (nA.g-.5)*.8 + (nB.b-.5)*.75 + (nB.a-.5)*.4; diffuseColor.rgb *= 1. + dt; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.15,.95,1.2), nA.r*.5);`
      : o.leafy ? `vec4 lf=texture2D(uN,vWP.xz*.23+vWP.y*.31), lg=texture2D(uN,vWP.zy*.41+vWP.x*.17); diffuseColor.rgb *= .62 + .75*smoothstep(.25,.8,lf.b*.6+lg.a*.5);` : `diffuseColor.rgb *= .9 + .2*texture2D(uN,vWP.xz*.11+vWP.y*.13).g;`}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(roughness,.24,vFx.y);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = vFx.y*.8;`)
      .replace('#include <emissivemap_fragment>', `
        float fr = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        vec3 rimC = mix(vec3(.30,.22,.95),vec3(1.,.55,.35),smoothstep(-.6,.7,vWN.x));
        totalEmissiveRadiance += diffuseColor.rgb*vec3(1.,.72,.55)*${(o.lift ?? .04).toFixed(3)}; totalEmissiveRadiance += rimC*fr*${(o.rim ?? .34).toFixed(2)} + diffuseColor.rgb*vFx.x*3.2*uGlow;`);
  };
  m.customProgramCacheKey = () => 'uber' + JSON.stringify([o.wind, o.terrain, o.rim, o.leafy, o.lift]);
  return m;
}

/* ---------- geometry assembly ---------- */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = V(), _s = V();
export function mat4(o) { _e.set(o.rx || 0, o.ry || 0, o.rz || 0, o.order || 'XYZ'); _q.setFromEuler(_e); const s = o.s ?? 1; _s.set(o.sx ?? s, o.sy ?? s, o.sz ?? s); _p.set(o.x || 0, o.y || 0, o.z || 0); return new THREE.Matrix4().compose(_p, _q, _s); }

// paint + place a primitive. c: colour or (x,y,z)=>colour in local space. glow/metal go into fx.
export function part(geo, c, o = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'fx'].includes(k)) g.deleteAttribute(k);
  if (o.flat) { g.deleteAttribute('normal'); g.computeVertexNormals(); }
  const n = g.attributes.position.count, P = g.attributes.position;
  if (c !== null) {
    const col = new Float32Array(n * 3), fn = typeof c === 'function', k = fn ? null : C(c);
    for (let i = 0; i < n; i++) { const q = fn ? C(c(P.getX(i), P.getY(i), P.getZ(i))) : k; col[i * 3] = q.r; col[i * 3 + 1] = q.g; col[i * 3 + 2] = q.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const fx = new Float32Array(n * 2), gf = typeof o.glow === 'function';
    for (let i = 0; i < n; i++) { fx[i * 2] = gf ? o.glow(P.getX(i), P.getY(i), P.getZ(i)) : o.glow || 0; fx[i * 2 + 1] = o.metal || 0; }
    g.setAttribute('fx', new THREE.BufferAttribute(fx, 2));
  }
  return g.applyMatrix4(mat4(o));
}
export const join = list => mergeGeometries(list.flat(9), false);
export const place = (g, o) => g.clone().applyMatrix4(mat4(o));

export const G = {
  box: (x = 1, y = 1, z = 1, a = 1, b = 1, c = 1) => new THREE.BoxGeometry(x, y, z, a, b, c),
  sph: (r = 1, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b),
  dome: (r = 1, a = 20, b = 10) => new THREE.SphereGeometry(r, a, b, 0, TAU, 0, PI / 2),
  cyl: (a = 1, b = 1, h = 1, s = 18, hs = 1, open = false) => new THREE.CylinderGeometry(a, b, h, s, hs, open),
  cone: (r = 1, h = 1, s = 18) => new THREE.ConeGeometry(r, h, s),
  tor: (r = 1, t = .2, a = 10, b = 32, arc = TAU) => new THREE.TorusGeometry(r, t, a, b, arc),
  ico: (r = 1, d = 1) => new THREE.IcosahedronGeometry(r, d),
  lathe: (pts, s = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), s),
  disc: (r = 1, s = 24) => new THREE.CircleGeometry(r, s),
};
// noisy lump for rocks, foliage, bushes
export function lump(r, d, amp, seed, f = 1.3, sy = 1) {
  let g = new THREE.IcosahedronGeometry(r, d); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, r * .001); const P = g.attributes.position, v = V();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = 1 + (fbm(v.x / r * f + seed, v.y / r * f + 7, v.z / r * f + seed * 3, 3) - .5) * 2 * amp; P.setXYZ(i, v.x * n, v.y * n * sy, v.z * n); }
  g.computeVertexNormals();
  
  return g;
}
export function crystalGeo(h = 1, r = .28, seed = 1, c0 = '#3a1a78', c1 = '#e9a8ff', glow = .5) {
  const g = new THREE.CylinderGeometry(r * .86, r, h * .72, 6, 1, true), t = new THREE.ConeGeometry(r * .86, h * .28, 6, 1, true);
  g.translate(0, h * .36, 0); t.translate(0, h * .86, 0);
  const a = C(c0), b = C(c1), f = (x, y) => a.clone().lerp(b, clamp(y / h) ** 1.2);
  return join([part(g, f, { flat: 1, metal: .35, glow: (x, y) => glow * (.12 + .75 * y / h) }), part(t, f, { flat: 1, metal: .35, glow: (x, y) => glow * (.12 + .75 * y / h) })]);
}
export function crystalCluster(seed, n, c0, c1, glow) {
  const r = rng(seed), L = [];
  for (let i = 0; i < n; i++) { const a = r() * TAU, k = i / n, d = k * .75, h = lerp(2.2, .7, k) * (.8 + r() * .4); L.push(place(crystalGeo(h, h * .15, i, c0, c1, glow), { x: Math.cos(a) * d, z: Math.sin(a) * d, rx: Math.sin(a) * d * .8, rz: -Math.cos(a) * d * .8, y: -.1, ry: r() * 6 })); }
  return join(L);
}
export function mesh(geo, mat, o = {}) { const m = new THREE.Mesh(geo, mat); m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? true; m.position.set(o.x || 0, o.y || 0, o.z || 0); return m; }

export const NOISE_GLSL = `uniform sampler2D uN; `;
// glows fade out as the camera gets inside them, so nothing additive ever fills the screen
export function nearFade(m, size) { m.onBeforeCompile = s => { s.uniforms.nf = { value: size }; s.vertexShader = 'varying float vNear; uniform float nf;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vNear = smoothstep(nf*.35, nf*1.3, -mvPosition.z);'); s.fragmentShader = 'varying float vNear;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= vNear;'); }; m.customProgramCacheKey = () => 'near'; return m; }
export function glow(color, size, op = 1) { const s = new THREE.Sprite(nearFade(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), size)); s.scale.setScalar(size); return s; }
export const glowTex = canvasTex(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.55)'); g.addColorStop(.5, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
