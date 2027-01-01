// The two heroes. Their armor is sculpted in Blender (tools/speed-shocker/armor) and arrives here as small files:
// one mesh per joint, sharing one set of textures. This file puts it on a skeleton, moves it, and makes it flow on like living metal.
import * as THREE from 'three';
import { makeFace } from './face.js';
import { V, C, TAU, PI, clamp, lerp, damp, clock, glow, G } from './util.js';

/* ---------- loading ---------- */
const FILES = { 1: 'ss1', 2: 'ss2', 3: 'talos' }, cache = {}, texL = new THREE.TextureLoader();
export const TALOS = 3, isTalos = mk => mk === TALOS;
async function grab(url) { for (let i = 0; ; i++) try { const r = await fetch(url); if (!r.ok) throw Error(r.status); return new Uint8Array(await r.arrayBuffer()); } catch (e) { if (i > 2) throw e; await new Promise(k => setTimeout(k, 500 * (i + 1))); } }
async function open(u8) { if (u8[0] !== 0x1f || u8[1] !== 0x8b) return u8.buffer; if ('DecompressionStream' in window) return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); const { gunzipSync } = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/fflate.module.js'); return gunzipSync(u8).slice().buffer; }
export function loadSuit(mk, hq) {      // resolves to { parts, tex }; asked for twice, it answers from memory
  const n = FILES[mk], q = hq ? 'hq' : 'lq'; return cache[n + q] ||= (async () => {
    const T = (k, srgb) => new Promise((ok, no) => texL.load(`suits/${n}-${k}-${q}.webp`, t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; ok(t); }, undefined, no));
    const [raw, map, nor, orm] = await Promise.all([grab(`suits/${n}-${q}.bin`).then(open), T('c', 1), T('n'), T('o')]);
    const len = new DataView(raw).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, len))), O = 4 + len;
    const parts = H.parts.map(p => { const g = new THREE.BufferGeometry(), A = (n, T, o, c, k) => g.setAttribute(n, new THREE.BufferAttribute(new T(raw, O + o, p.n * c), c, k));
      A('position', Uint16Array, p.p, 4, true); A('normal', Int8Array, p.nr, 4, true); A('uv', Uint16Array, p.uv, 2, true); A('ord', Uint8Array, p.o, 1, true);
      g.setIndex(new THREE.BufferAttribute(new (p.w === 2 ? Uint16Array : Uint32Array)(raw, O + p.ix, p.i), 1)); g.boundingSphere = new THREE.Sphere(V(.5, .5, .5), .9); g.boundingBox = new THREE.Box3(V(), V(1, 1, 1)); return { ...p, g }; });
    return { parts, map, nor, orm };
  })().catch(e => { delete cache[n + q]; throw e; });
}

/* ---------- the metal ---------- */
function armorMat(A, hq, u, head) {
  const m = new (hq ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ map: A.map, normalMap: A.nor, roughnessMap: A.orm, metalnessMap: A.orm, aoMap: A.orm, metalness: 1, roughness: 1, aoMapIntensity: .9, envMapIntensity: 1.65, color: new THREE.Color(1.15, 1.15, 1.15), emissive: '#000', side: THREE.DoubleSide }); if (hq) { m.clearcoat = .35; m.clearcoatRoughness = .18; }
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); if (head) s.uniforms.fit = { value: new THREE.Vector4(...head.lo, head.s) }; s.vertexShader = 'attribute float ord; varying float vOrd; varying vec3 vLoc; uniform vec4 fit;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOrd = ord; vLoc = position * fit.w + fit.xyz;');
    s.fragmentShader = `varying float vOrd; varying vec3 vLoc; uniform float asmK, glowK, maskK; uniform vec3 hot; float gCov, gEdge;
      float cell(vec2 p){ p.x*=1.1547; float c=floor(p.x); p.y+=mod(c,2.)*.5; vec2 i=vec2(c,floor(p.y)); return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453); }
      ` + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
      gCov=1.; gEdge=0.;
      ${head ? `if(maskK>.001&&vLoc.z>-.01){ float d=length(vec2(vLoc.x/.0765,(vLoc.y-.094)/(vLoc.y>.094?.100:.098)))+(cell(vMapUv*vec2(150.,112.))-.5)*.10*(1.-smoothstep(.8,1.,maskK)); float e=d-maskK*1.02; if(e<0.) discard; gEdge=(1.-smoothstep(0.,.10,e))*(1.-smoothstep(.72,1.,maskK)*.86); }` : ''}
      if(asmK<1.){ float c=asmK*1.32-vOrd-cell(vMapUv*vec2(150.,112.))*.17; gCov=smoothstep(0.,.012,c); gEdge=max(gEdge,(1.-smoothstep(.0,.11,c))*gCov); diffuseColor.rgb=mix(vec3(.010,.011,.015),diffuseColor.rgb,gCov); }`)
      .replace('#include <normal_fragment_maps>', `vec4 nTex=texture2D(normalMap,vNormalMapUv); vec3 mapN=vec3(nTex.xy*2.-1.,0.); mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy))); mapN.xy*=normalScale*gCov; normal=normalize(tbn*mapN);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(.62,roughnessFactor,gCov);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*smoothstep(.25,.8,nTex.z)*glowK*gCov+hot*gEdge;
      float frs=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.6); totalEmissiveRadiance+=(diffuseColor.rgb*.8+vec3(.05,.085,.15))*frs*.42*gCov;`); };
  m.customProgramCacheKey = () => head ? 'suit-head' : 'suit'; return m;
}
const flat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, metalness: .8, roughness: .34, envMapIntensity: 1.5, ...o });
function bevelBox(w, h, d, b = .15) { const r = Math.min(w, h, d) * b, s = new THREE.Shape(); const x = w / 2 - r, y = h / 2 - r; s.moveTo(-x, -h / 2 + r); s.lineTo(x, -h / 2 + r); s.lineTo(x, y); s.lineTo(-x, y); const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2, steps: 1 }); g.translate(0, 0, -(d - 2 * r) / 2); return g; }

/* ---------- jets ---------- */
const flameMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: clock, p: { value: .3 }, c: { value: C('#2f9bff') } },
  vertexShader: 'varying vec2 vU; varying vec3 vN,vV; uniform float uT,p; void main(){ vU=uv; vec3 q=position; float t=-q.y; q.xz*=1.+.12*sin(uT*47.+t*9.); q.y*=(.25+p*1.9)*(1.+.10*sin(uT*61.)); vN=normalMatrix*normal; vec4 m=modelViewMatrix*vec4(q,1.); vV=-m.xyz; gl_Position=projectionMatrix*m; }',
  fragmentShader: 'varying vec2 vU; varying vec3 vN,vV; uniform vec3 c; uniform float p; void main(){ float f=abs(dot(normalize(vN),normalize(vV))); float y=clamp(vU.y,0.,1.); f=clamp(f,0.,1.); float a=pow(y,1.6)*pow(f,1.6)*(.45+p); vec3 k=mix(c,vec3(1.),pow(y,3.)*f); gl_FragColor=vec4(k*a*3.4,a); }' });
const flameGeo = (() => { const g = G.lathe([[.002, -1], [.03, -.7], [.05, -.35], [.05, -.12], [.032, 0]], 16); return g; })();
/* where the fire comes out, in shin space: x, y, z, width */
const JETS = { 1: [[0, -.482, -.118, 1]], 2: [[-.030, -.520, -.105, .62], [.030, -.520, -.105, .62]], 3: [[0, -.352, -.083, .95]] };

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
/* Talos's six fins: height of the hinge, length, then the angle from straight up in each state */
const FIN = [[.43, 1, .72], [.34, .84, 1.18], [.25, .68, 1.62]], SPREAD = { hover: [.72, 1.18, 1.62], fly: [1.42, 1.82, 2.2], boost: [2.12, 2.42, 2.7], guard: [.35, 1.02, 1.72], smash: [2.3, 2.55, 2.8] }, FA = [new THREE.Quaternion(), new THREE.Quaternion(), V(0, 1, 0), V(0, 0, 1)];
const aq = new THREE.Quaternion(), aq2 = new THREE.Quaternion(), ainv = new THREE.Quaternion(), ae = new THREE.Euler(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), a1 = V(), a2 = V(), a3 = V(), lag = V(), aimL = V(), dirT = V(), poleT = V();
const BONES = ['chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'upperL', 'upperR', 'foreL', 'foreR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];

export class Suit {
  constructor(mk = 1, hq = true) {
    const dad = this.talos = isTalos(mk); this.mk = mk; this.size = dad ? 1.1 : 1; this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; const sw = dad ? .300 : .272;
    const b = this.b = {}, J = (n, p, x, y, z) => { const g = b[n] = new THREE.Group(); g.position.set(x, y, z); (p ? b[p] : this.root).add(g); };
    J('hip', null, 0, dad ? .108 : 0, 0); b.hip.scale.setScalar(this.size); J('chest', 'hip', 0, .1, 0); J('neck', 'chest', 0, .57, -.004); J('head', 'neck', 0, dad ? .05 : .022, dad ? .008 : .010);
    for (const [s, k] of [['L', 1], ['R', -1]]) { J('shoulder' + s, 'chest', k * sw, .418, -.004); J('upper' + s, 'shoulder' + s, 0, 0, 0); J('pad' + s, 'chest', k * sw, .418, -.004); J('fore' + s, 'shoulder' + s, 0, -.295, 0); J('hand' + s, 'fore' + s, 0, -.262, 0); b['hand' + s].scale.setScalar(1.2); J('thigh' + s, 'hip', k * .105, -.075, 0); J('shin' + s, 'thigh' + s, 0, -.45, 0); J('foot' + s, 'shin' + s, 0, -.455, 0); b['foot' + s].scale.set(1.12, 1.06, 1.04); }
    this.asm = { value: 1 }; this.u = { asmK: this.asm, glowK: { value: 2.4 }, maskK: { value: 0 }, fit: { value: new THREE.Vector4() }, hot: { value: dad ? new THREE.Color(.25, 2.2, 3.2) : new THREE.Color(2.6, 1.5, .3) } }; this.coreM = new THREE.MeshBasicMaterial({ color: '#fff' }); this.fins = []; this.finOut = [0, 0, 0, 0, 0, 0]; this.finK = 0; this.titan = 0; this.titanWant = 0; this.guard = 0; this.ready = loadSuit(mk, hq).then(A => this.dress(A, hq));
    this.coreG = glow(dad ? '#5fe6ff' : '#ffc860', .55, .3); this.coreG.position.set(0, .39, .27); b.chest.add(this.coreG);
    this.flames = []; for (const s of ['L', 'R']) for (const [x, y, z, w] of JETS[mk]) { const f = new THREE.Mesh(flameGeo, flameMat()); f.position.set(x, y, z); f.scale.set(w, .62, w); f.renderOrder = 6; b['shin' + s].add(f); this.flames.push(f); const gl = glow('#3aa8ff', .5, .55); gl.position.set(x, y - .04, z); b['shin' + s].add(gl); f.gl = gl; }
    this.eyes = [-1, 1].map(s => { const g = glow(dad ? '#5fe6ff' : '#8fd8ff', dad ? .15 : .13, .42); g.position.set(s * .05, dad ? .127 : .124, .128); b.head.add(g); return g; });
    // big fists that grow out of the forearms: Thunder Fists for Speed Shocker, Titan fists for Talos
    const F = dad ? { a: flat('#23407e'), b: flat('#c9ced6'), c: flat('#d8a548', { metalness: 1, roughness: .26 }) } : { a: flat('#e8a800', { metalness: .55 }), b: flat('#1a1c22'), c: flat('#8a8f98') };
    this.fistK = 0; this.fistWant = 0; this.fists = ['L', 'R'].map(s => { const g = new THREE.Group(), add = (geo, m, y) => { const q = new THREE.Mesh(geo, F[m]); q.position.y = y; q.castShadow = true; g.add(q); return q; };
      add(bevelBox(.30, .27, .31, .22), 'a', -.12); add(bevelBox(.325, .06, .335, .3), 'c', -.02); add(bevelBox(.22, .16, .24, .2), 'a', .10); add(new THREE.CylinderGeometry(.1, .13, .1, 20), 'b', .21); for (let i = 0; i < 4; i++) add(bevelBox(.066, .09, .07, .3), 'b', -.265).position.set((i - 1.5) * .072, -.265, .07);
      const gl = glow(dad ? '#5fe6ff' : '#ffc83a', 1.1, .5); gl.position.y = -.2; g.add(gl); g.scale.setScalar(.001); g.visible = false; b['hand' + s].add(g); return g; });
    this.arms = [['L', 1], ['R', -1]].map(([s, k]) => ({ s, k, h: V(k * .1, -.5, .05), v: V(), pole: V(k * .5, -.7, -.5), rest: V(k * sw, .418, -.004), E: { shoulder: V(), fore: V(), hand: V() } })); this.aimT = { dir: V(0, 0, 1), k: 0, side: 0, kick: 0 }; this.lastP = V(); this.lastV = V(); this.acc = V();
    this.pose = 'hover'; this.thrust = .3; this.run = 0; this.runPhase = 0; this.t = 0; this.snap = this.armSnap = true;
  }
  dress(A, hq) {
    const M = this.M = armorMat(A, hq, this.u), hang = (p, to, mat) => { const m = new THREE.Mesh(p.g, mat); m.position.fromArray(p.lo); m.scale.setScalar(p.s); m.castShadow = mat === M; m.receiveShadow = true; to.add(m); return m; };
    for (const p of A.parts) { if (p.b === 'vane') { for (let i = 0; i < 6; i++) { const g = new THREE.Group(), k = i < 3 ? 1 : -1, [y] = FIN[i % 3]; g.position.set(k * .115, y, -.15 - .012 * (i % 3)); hang(p, g, M); g.visible = false; this.b.chest.add(g); this.fins.push(g); } this.finPart = p; continue; } const face = p.b === 'head' && !this.talos, h = hang(p, this.b[p.b.replace(/^shoulder/, 'pad')], p.k === 'core' ? this.coreM : face ? armorMat(A, hq, this.u, p) : M); if (face) { this.helm = h; h.castShadow = true; } }
    this.root.updateMatrixWorld(true); this.on = true; return this;
  }
  openMask(v = !this.maskWant) { this.maskWant = v && !this.talos; return this.maskWant; }      // only Speed Shocker shows who is inside
  loose() { const g = new THREE.Group(), p = this.finPart; if (!p) return g; const i = new THREE.Group(), m = new THREE.Mesh(p.g, this.M); m.position.fromArray(p.lo); m.scale.setScalar(p.s); i.add(m); i.rotation.x = PI / 2; i.position.z = -.6; g.add(i); return g; }      // one free-flying fin, point first along +z
  /* Arms. Every pose or aim only says where a hand would like to be. The hand is a weight on a spring, so it speeds up, overshoots a touch and
     settles; the elbow and shoulder are then worked out from the hand, with the elbow always pointing down and out the way a real one does. */
  aimArms(dir, k, side = 0, kick = 0) { this.aimT.dir.copy(dir); this.aimT.k = k; this.aimT.side = side; this.aimT.kick = kick; }
  moveArms(dt) {
    const A = .295, B = .315, b = this.b, T = this.aimT; if (dt <= 0) return; b.hip.updateWorldMatrix(true, false); b.chest.updateWorldMatrix(false, false); b.chest.getWorldQuaternion(aq); ainv.copy(aq).invert();
    // what the body is doing, felt in the arms
    a1.setFromMatrixPosition(b.chest.matrixWorld); if (this.fresh !== false || a1.distanceTo(this.lastP) > 12) { this.fresh = false; this.lastP.copy(a1); this.lastV.set(0, 0, 0); } a2.copy(a1).sub(this.lastP).divideScalar(Math.max(dt, .008)); a3.copy(a2).sub(this.lastV).divideScalar(Math.max(dt, .008)).clampLength(0, 60); this.lastP.copy(a1); this.lastV.copy(a2); this.acc.lerp(a3, 1 - Math.exp(-9 * dt)); lag.copy(this.acc).applyQuaternion(ainv).multiplyScalar(-.0021);
    aimL.copy(T.dir).applyQuaternion(ainv).normalize(); const ak = T.k * T.k * (3 - 2 * T.k);
    // the chest turns into the shot and gives a little with each one
    const yaw = Math.atan2(aimL.x, Math.max(.05, aimL.z)); this.twist = damp(this.twist || 0, ak * clamp((this.twist || 0) + yaw * .8 + (T.side ? 1 : -1) * T.kick * .16, -.75, .75), 11, dt); this.gaze = damp(this.gaze || 0, ak * clamp(yaw, -.5, .5), 9, dt);
    for (const m of this.arms) {
      const { k, s, E, h, v } = m, mine = (T.side ? 'R' : 'L') === s; aq2.setFromEuler(ae.set(E.shoulder.x, E.shoulder.y, E.shoulder.z)); a1.set(0, -B, 0).applyEuler(ae.set(E.fore.x, E.fore.y, E.fore.z)).add(a2.set(0, -A, 0)).applyQuaternion(aq2);      // where the pose puts the hand, from the shoulder
      if (ak > .001) { a2.copy(aimL).multiplyScalar(mine ? .555 - T.kick * .20 : .475); a2.x -= k * (mine ? .10 : .05); a2.y -= mine ? .02 - T.kick * .05 : .09; a1.lerp(a2, ak); }
      a1.add(lag);
      // keep hands out of the body
      a2.copy(a1).add(m.rest); { const ex = a2.x / .30, ey = (a2.y - .16) / .46, ez = a2.z / .255, l = Math.hypot(ex, ey, ez); if (l < 1 && l > .01) { const g = 1 / l; a2.x *= lerp(1, g, .9); a2.z *= g; if (Math.abs(a2.z) < .12 && Math.abs(a2.x) < .3) a2.z += .1; a1.copy(a2).sub(m.rest); } } if (a1.x * k < -.34) a1.x = -k * .34;
      const L = a1.length(); a1.setLength(clamp(L, .24, .592));
      // spring: quick for shots, looser for gestures
      const w = lerp(13, 26, ak), z = lerp(.72, .82, ak); if (this.armSnap) { h.copy(a1); v.set(0, 0, 0); } else for (let n = Math.ceil(dt / .008), q = dt / n; n--;) { a2.copy(a1).sub(h).multiplyScalar(w * w).addScaledVector(v, -2 * z * w); v.addScaledVector(a2, q); h.addScaledVector(v, q); }
      // a hand travels round the shoulder, never through it
      const l = h.length(); if (l < .24) h.setLength(.24); else if (l > .600) { h.setLength(.600); }
      const d = h.length(), cosE = clamp((d * d - A * A - B * B) / (2 * A * B), -1, 1), th = clamp(Math.acos(cosE), .10, 2.35);
      dirT.copy(h).normalize(); const up = clamp(dirT.y * 1.2 + .15), fw = clamp(dirT.z); a2.set(k * lerp(lerp(.45, .30, fw), .95, up), lerp(-.95, -.10, up), lerp(-.55, -.30, Math.max(up, fw))); m.pole.lerp(a2.normalize(), 1 - Math.exp(-12 * dt)).normalize(); poleT.copy(m.pole).addScaledVector(dirT, -m.pole.dot(dirT)); if (poleT.lengthSq() < 1e-4) poleT.set(k, 0, -.3).addScaledVector(dirT, -k * dirT.x); poleT.normalize();
      // match the arm's own bend plane to the real one
      a1.set(0, -A - B * Math.cos(th), B * Math.sin(th)).normalize(); a3.set(0, -1, 0); a3.addScaledVector(a1, -a3.dot(a1)).normalize(); mA.makeBasis(a1, a3, a2.crossVectors(a1, a3)); mB.makeBasis(dirT, poleT, a2.crossVectors(dirT, poleT)); mA.transpose(); mB.multiply(mA); const S = b['shoulder' + s]; S.quaternion.setFromRotationMatrix(mB); b['fore' + s].rotation.set(-th, 0, 0);
      // the shoulder itself lifts and reaches
      S.position.set(m.rest.x - k * .030 * up, m.rest.y + .040 * up, m.rest.z + .035 * fw * (1 - up)); const P = b['pad' + s]; P.position.copy(S.position); P.quaternion.identity().slerp(S.quaternion, .42);
      // the wrist trails the hand; palms open to fire
      const H = b['hand' + s], wx = lerp(clamp(E.hand.x - .12 - v.z * .05 + v.y * .04, -.6, .5), mine ? -1.12 : -.75, ak), wz = clamp(k * -.10 - v.x * .05, -.4, .4) * (1 - ak); H.rotation.set(damp(H.rotation.x, wx, 16, dt), 0, damp(H.rotation.z, wz, 12, dt));
    }
    this.armSnap = false;
  }
  assemble() { this.asm.value = 0; }
  fistsOn(v) { this.fistWant = v ? 1 : 0; this.titanWant = v && this.talos ? 1 : 0; if (v) this.fistK = Math.max(this.fistK, .02); }
  power(p, t) { const k = .55 + p * .9 + (p >= 1 ? .35 * Math.sin(t * 9) : .08 * Math.sin(t * 2.4)); if (this.talos) this.coreM.color.setRGB(lerp(.7, 2.4, p) * k, lerp(2.9, 3.4, p) * k, lerp(3.6, 3.8, p) * k); else this.coreM.color.setRGB(lerp(2.6, 4.2, p) * k, lerp(1.6, 2.9, p) * k, lerp(.35, 1.1, p) * k); this.coreG.material.opacity = .16 + p * .3; this.u.glowK.value = 2.1 + p * 1.3 + .25 * Math.sin(t * 2.1); }
  wings(dt) {
    const T = this, air = T.pose !== 'hero' && T.pose !== 'land' && T.pose !== 'aim' || T.guard > 0 || T.showFins; T.finK = damp(T.finK, air ? 1 : 0, air ? 6 : 9, dt); const S = SPREAD[T.guard > 0 ? 'guard' : SPREAD[T.pose] ? T.pose : 'hover'], [q, q2, Y, Z] = FA;
    T.fins.forEach((g, i) => { const j = i % 3, k = i < 3 ? 1 : -1, L = FIN[j][1]; g.a = damp(g.a ?? 2.6, lerp(2.9, S[j] + Math.sin(T.t * 1.9 + j * .8) * .035, T.finK), 7 - j, dt); g.s = damp(g.s ?? 0, T.finOut[i] > 0 ? 0 : T.finK, 11 - j * 2, dt); T.finOut[i] -= dt; g.visible = g.s > .03; q.setFromAxisAngle(Y, -k * [.27, .23, .20][j]); g.quaternion.copy(q).multiply(q2.setFromAxisAngle(Z, -k * g.a)); const e = L * g.s; g.scale.set(-k * e, e, e); });
  }
  update(dt, look = 0) {
    this.asm.value = Math.min(1, this.asm.value + (this.on ? dt / 1.7 : 0)); const done = this.asm.value > .97; for (const e of this.eyes) e.visible = done; this.coreG.visible = this.coreM.visible = this.on && this.asm.value > .12; if (this.talos) { this.wings(dt); this.titan = damp(this.titan, this.titanWant, 5, dt); this.b.hip.scale.setScalar(this.size * (1 + .85 * this.titan)); this.guard -= dt; }
    { const u = this.u.maskK, w = this.maskWant && done ? 1 : 0; u.value = w > u.value ? Math.min(1, u.value + dt / .75) : Math.max(0, u.value - dt / .5); if (u.value > 0) { if (!this.face) { this.face = makeFace(); this.face.position.set(0, .002, .004); this.b.head.add(this.face); } this.face.tick(dt); this.eyes.forEach(e => e.visible = false); } if (this.face) this.face.visible = u.value > 0; if (this.helm) this.helm.castShadow = u.value === 0; }
    this.fistK = damp(this.fistK, this.fistWant, this.fistWant ? 7 : 10, dt); for (const g of this.fists) { g.visible = this.fistK > .03; g.scale.setScalar(this.fistK * (this.talos ? .72 : .85) * (1 + .35 * Math.sin(this.fistK * PI))); }
    this.t += dt; const T = POSE[this.pose], t = this.t, k = this.snap ? 1 : 1 - Math.exp(-(this.pose === 'smash' ? 18 : 8) * dt); this.snap = false;
    this.runPhase += dt * this.run * 11; const rp = this.runPhase, rn = clamp(this.run);
    for (const n of BONES) { const p = T[n] || (n.startsWith('hand') && this.lab ? [0, 0, 0] : null); if (!p) continue; const r = this.b[n].rotation, m = n.endsWith('R') ? -1 : 1; let [x, y, z] = p;
      const br = Math.sin(t * 1.7 + (m > 0 ? 0 : .9)); if (this.pose === 'hover') { if (n[0] === 's' && n[1] === 'h' && n[2] === 'o') z += br * .06, x += br * .05; if (n.startsWith('thigh')) x += br * .06; if (n.startsWith('shin')) x += br * .07; } else if (this.pose === 'hero') { if (n === 'chest') x += br * .015; } else if (this.pose === 'cheer') { if (n.startsWith('fore')) z += Math.sin(t * 9) * .15; }
      if (rn > .02 && this.pose === 'hero') { const s = Math.sin(rp + (m > 0 ? 0 : PI)), c = Math.cos(rp + (m > 0 ? 0 : PI)); if (n.startsWith('thigh')) x = lerp(x, -.25 - s * .85, rn), z *= .4; if (n.startsWith('shin')) x = lerp(x, .55 + Math.max(0, c) * 1.1, rn); if (n.startsWith('shoulder')) x = lerp(x, s * .8, rn), z = lerp(z, .18, rn); if (n.startsWith('fore')) x = lerp(x, -1.4, rn); if (n === 'chest') x = lerp(x, .22, rn); if (n.startsWith('foot')) z = 0; }
      const am = /^(shoulder|fore|hand)(.)$/.exec(n); if (am) { this.arms[am[2] === 'L' ? 0 : 1].E[am[1]].set(x, y * m, z * m); continue; }
      if (n === 'chest') { y += this.twist || 0; } if (n === 'head') y += look + (this.gaze || 0); r.x = lerp(r.x, x, k); r.y = lerp(r.y, y * m, k); r.z = lerp(r.z, z * m, k); }
    this.moveArms(dt);
    for (const f of this.flames) { f.material.uniforms.p.value = damp(f.material.uniforms.p.value, this.thrust, 9, dt); const p = f.material.uniforms.p.value; f.visible = p > .03; f.gl.material.opacity = p * .55; f.gl.scale.setScalar(.25 + p * .55); }
  }
}
