// Ghost Tracker: the 3D ghosts, drawn with three.js over the live camera.
// Every ghost is an original design built from code: no models, images or textures are loaded.
// The world uses earth axes (x east, y north, z up); a ghost's own front is its +z, turned to face the viewer.
import * as THREE from './vendor/three.module.min.js';

THREE.Object3D.DEFAULT_UP.set(0, 0, 1);
THREE.ColorManagement.enabled = false; // colours are used exactly as written, matching the camera picture
const TAU = Math.PI * 2;
const col = h => new THREE.Color(h);

// look of each ghost; ids match TYPES in the page
const LOOKS = {
  banshee: { kind:'human', skin:'#d4e4ff', deep:'#1d2c4f', glow:'#58a6ff', eye:'#eaf6ff', hair:'long', hairCol:'#e4f0ff', gaunt:1.0, age:0.35, socket:1.1, nose:0.75, female:true, robe:'#4f8dff' },
  ghoul:   { kind:'human', skin:'#b9c4a0', deep:'#232a19', glow:'#86ff62', eye:'#ffe94d', hair:'wisps', hairCol:'#c9d6b0', gaunt:1.35, age:1.0, socket:1.3, nose:0.9, drips:'#9bff3e', robe:'#4d7a33', bigEye:true },
  warden:  { kind:'human', skin:'#eadcc0', deep:'#3a2a17', glow:'#ffad42', eye:'#fff0a0', hair:'beard', hairCol:'#f3ead6', gaunt:0.9, age:1.0, socket:1.0, nose:1.15, robe:'#b8741f' },
  wraith:  { kind:'human', skin:'#8f9cad', deep:'#06080c', glow:'#86e0ff', eye:'#c6f7ff', hair:'none', gaunt:1.5, age:0.6, socket:1.4, nose:0.6, hood:true, dim:0.35, robe:'#24304a' },
  lich:    { kind:'human', skin:'#d6e4ff', deep:'#172452', glow:'#6f9bff', eye:'#ff3a30', hair:'wisps', hairCol:'#cfe0ff', gaunt:1.8, age:0.5, socket:1.5, nose:0.45, crown:true, sparks:true, robe:'#3550ff' },
  mallow:  { kind:'mallow', glow:'#b44dff', eye:'#ff4df0' },
  gloop:   { kind:'gloop', skin:'#7fd3ff', deep:'#0c3f7a', glow:'#3db8ff', eye:'#ffffff' },
  poohead: { kind:'poo', skin:'#9a6a35', deep:'#2e1a08', glow:'#8cff3a', eye:'#ff2a14' }
};

const NOISE = `
float h3(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n3(p); p*=2.03; a*=.5; } return s; }`;

/* ---------- materials ---------- */
function skinMat(L, u) {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign(u, { uSkin:{ value:col(L.skin) }, uDeep:{ value:col(L.deep) }, uGlow:{ value:col(L.glow) }, uAge:{ value:L.age }, uDim:{ value:L.dim || 1 } }),
    transparent: true, side: THREE.DoubleSide, depthWrite: true,
    vertexShader: `attribute float ao; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vAo;
      void main(){ vP=position; vAo=ao; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: NOISE + `uniform vec3 uSkin,uDeep,uGlow; uniform float uAlpha,uTime,uAge,uDim,uFlare;
      varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vAo;
      void main(){
        vec3 N=normalize(vN); float back=gl_FrontFacing?1.:0.; if(!gl_FrontFacing) N=-N;
        float rim=pow(1.-max(dot(N,normalize(vV)),0.),2.2);
        float lam=clamp(dot(N,normalize(vec3(.3,.75,.6)))*.55+.45,0.,1.);
        float wr=fbm(vP*vec3(7.,30.,7.));                       // horizontal creases
        float pores=fbm(vP*38.);
        float crease=smoothstep(.52,.72,wr)*uAge;
        float blot=fbm(vP*3.5+4.)*uAge;
        vec3 c=mix(uDeep,uSkin,.3+.7*lam)*1.12;
        c*=1.-crease*.4-blot*.18-pores*.1;
        c=mix(c,uDeep*.15,clamp(vAo*2.2,0.,1.));                 // sockets and hollows sink into shadow
        c*=uDim*mix(.25,1.,back);
        c+=uGlow*rim*(1.25+uFlare);
        float fl=.88+.12*sin(uTime*21.+vP.y*34.)*sin(uTime*5.3);
        float a=uAlpha*(.72+.28*rim)*fl;
        gl_FragColor=vec4(c,a);
      }`
  });
}
function robeMat(L, u, top, len) {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign({ uCol:{ value:col(L.robe || L.glow) }, uGlow:{ value:col(L.glow) }, uTop:{ value:top }, uLen:{ value:len } }, u),
    transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime,uTop,uLen; varying float vV; varying float vA; varying vec3 vN; varying vec3 vW;
      void main(){ vec3 p=position; float v=clamp((uTop-p.y)/uLen,0.,1.); float a=atan(p.z,p.x);
        p.x+=sin(uTime*1.7+a*3.+v*4.)*.22*v; p.z+=cos(uTime*1.4+a*2.+v*3.)*.22*v; p.y+=sin(uTime*2.+a*5.)*.08*v;
        vV=v; vA=a; vec4 mv=modelViewMatrix*vec4(p,1.); vN=normalize(normalMatrix*normal); vW=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: NOISE + `uniform vec3 uCol,uGlow; uniform float uAlpha,uTime; varying float vV; varying float vA; varying vec3 vN; varying vec3 vW;
      void main(){
        float n=fbm(vec3(vA*2.2,vV*3.5-uTime*.35,1.7));
        if(n<vV*1.1-.28) discard;                                  // torn, tattered hem
        float rim=pow(1.-abs(dot(normalize(vN),normalize(vW))),1.6);
        float a=uAlpha*pow(1.-vV,.7)*(.18+.6*rim)*(.7+.3*n);
        gl_FragColor=vec4(mix(uCol*.5,uGlow,rim)*1.1,a);
      }`
  });
}
function gloopMat(L, u) {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign({ uSkin:{ value:col(L.skin) }, uDeep:{ value:col(L.deep) }, uGlow:{ value:col(L.glow) } }, u),
    transparent: true, depthWrite: true,
    vertexShader: NOISE + `uniform float uTime,uSquish; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vec3 p=position; p+=normal*(sin(uTime*6.+p.y*5.)*.025+(n3(p*2.2+uTime*.8)-.5)*.09*(1.+uSquish));
        vP=p; vec4 mv=modelViewMatrix*vec4(p,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uSkin,uDeep,uGlow; uniform float uAlpha,uTime; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vec3 N=normalize(vN), V=normalize(vV), Ld=normalize(vec3(.4,.8,.6));
        float rim=pow(1.-max(dot(N,V),0.),2.);
        float lam=clamp(dot(N,Ld)*.5+.5,0.,1.);
        float spec=pow(max(dot(reflect(-Ld,N),V),0.),36.);
        vec3 c=mix(uDeep,uSkin,lam)+uGlow*rim*1.2+vec3(1.)*spec*.9;
        gl_FragColor=vec4(c,uAlpha*(.55+.4*rim+spec*.4));
      }`
  });
}

let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return glowTex = new THREE.CanvasTexture(c);
}
const glowSprite = (hex, s, op) => {
  const m = new THREE.SpriteMaterial({ map:glowTexture(), color:col(hex), transparent:true, opacity:op, blending:THREE.AdditiveBlending, depthWrite:false, depthTest:false });
  const sp = new THREE.Sprite(m); sp.scale.set(s, s, 1); sp.userData.base = op; return sp;
};

/* ---------- a human head, sculpted from a sphere ---------- */
const headCache = {};
const MOUTH_Y = -0.45;
function headGeometry(id, L) {
  if (headCache[id]) return headCache[id];
  const g = new THREE.SphereGeometry(1, 120, 90);
  const pos = g.attributes.position, n = pos.count, ao = new Float32Array(n), unit = new Float32Array(n * 3);
  const G = (x, y, cx, cy, w) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / w);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    unit.set([x, y, z], i * 3);
    let sx = L.female ? 0.74 : 0.79, sy = 1.0, sz = 0.9;
    if (y < -0.15) { const k = (-0.15 - y) / 0.85; sx *= 1 - 0.4 * k * k * (0.8 + 0.2 * L.gaunt); sz *= 1 - 0.1 * k; }
    if (z < 0) sz *= 1.12;
    const fr = Math.max(0, z);
    let d = 0, a = 0;
    for (const sd of [-1, 1]) {
      const e = G(x, y, sd * 0.32, 0.13, 0.017) * fr; d -= 0.21 * e * L.socket; a += e;            // eye sockets
      const c = G(x, y, sd * 0.42, -0.32, 0.028) * fr; d -= 0.11 * c * L.gaunt; a += c * 0.5 * L.gaunt; // hollow cheeks
      d += 0.055 * G(x, y, sd * 0.47, -0.03, 0.018) * fr;                                           // cheekbones
      const tp = G(x, y, sd * 0.72, 0.22, 0.03); d -= 0.05 * tp * L.gaunt; a += tp * 0.2;           // temples
      a += G(x, y, sd * 0.05, -0.2, 0.0012) * fr * 0.7;                                             // nostrils
      a += G(x, y, sd * 0.3, -0.02, 0.006) * fr * 0.35 * L.age;                                     // bags under the eyes
    }
    d += 0.06 * Math.exp(-((y - 0.27) ** 2) / 0.004) * Math.max(0, 1 - Math.abs(x) / 0.55) * fr * (L.female ? 0.5 : 1); // brow
    if (y > -0.21 && y < 0.2) {                                                                      // nose
      const tip = y < -0.13 ? (y + 0.21) / 0.08 : 1 - (y + 0.13) / 0.33 * 0.85;
      d += 0.19 * L.nose * tip * Math.exp(-(x * x) / (0.003 + (0.2 - y) * 0.012)) * fr;
    }
    d += 0.03 * Math.exp(-((y - MOUTH_Y) ** 2) / 0.0018) * Math.max(0, 1 - Math.abs(x) / 0.3) * fr; // lips
    a += 0.6 * Math.exp(-((y - MOUTH_Y) ** 2) / 0.0006) * Math.max(0, 1 - Math.abs(x) / 0.25) * fr; // mouth line
    d += 0.06 * G(x, y, 0, -0.86, 0.02) * fr;                                                        // chin
    pos.setXYZ(i, x * sx + x * d, y * sy + y * d, z * sz + z * d);
    ao[i] = a;
  }
  g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  g.computeVertexNormals();
  // split off the lower jaw so it can really drop open
  const idx = g.index.array, upper = [], lower = [];
  for (let t = 0; t < idx.length; t += 3) {
    let cy = 0, cz = 0;
    for (let k = 0; k < 3; k++) { cy += unit[idx[t + k] * 3 + 1]; cz += unit[idx[t + k] * 3 + 2]; }
    cy /= 3; cz /= 3;
    (cy < MOUTH_Y && cz > -0.25 ? lower : upper).push(idx[t], idx[t + 1], idx[t + 2]);
  }
  const head = g, jaw = g.clone();
  head.setIndex(upper); jaw.setIndex(lower);
  return headCache[id] = { head, jaw };
}

function teeth(group, y, up, count, lenBase, seed) {
  const m = new THREE.MeshBasicMaterial({ color:'#e8dcb6', transparent:true, opacity:0.9 });
  for (let i = 0; i < count; i++) {
    const x = -0.2 + i * (0.4 / (count - 1));
    const fang = (i === 1 || i === count - 2) ? 1.7 : 1;
    const len = lenBase * fang * (0.7 + 0.6 * Math.abs(Math.sin(i * 12.9 + seed)));
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.026, len, 5), m);
    const z = 0.82 * Math.sqrt(Math.max(0, 1 - (x / 0.62) ** 2)) - 0.03;
    t.position.set(x, y + (up ? len / 2 : -len / 2), z);
    if (!up) t.rotation.x = Math.PI;
    t.rotation.z = (Math.sin(i * 7.7 + seed)) * 0.15;
    group.add(t);
  }
  return m;
}

function hairStrands(L, kind) {
  const roots = [], dirs = [];
  const want = kind === 'long' ? 170 : kind === 'beard' ? 90 : kind === 'wisps' ? 34 : 0;
  let tries = 0;
  while (roots.length < want && tries++ < 20000) {
    const u = Math.random() * 2 - 1, th = Math.random() * TAU, r = Math.sqrt(1 - u * u);
    const x = r * Math.cos(th), y = u, z = r * Math.sin(th);
    if (kind === 'beard') { if (!(y < -0.5 && y > -0.95 && z > 0.25 && Math.abs(x) < 0.55)) continue; }
    else if (!(y > 0.15 && z < 0.55)) continue;
    roots.push(new THREE.Vector3(x * 0.8, y, z * 0.95));
    dirs.push(new THREE.Vector3(x, y, z).normalize());
  }
  const SEG = 12, geo = new THREE.BufferGeometry(), arr = new Float32Array(roots.length * (SEG - 1) * 6);
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mat = new THREE.LineBasicMaterial({ color:col(L.hairCol || '#ffffff'), transparent:true, opacity:kind === 'long' ? 0.55 : 0.45, blending:THREE.AdditiveBlending, depthWrite:false });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.userData = { roots, dirs, SEG, kind, ph:roots.map(() => Math.random() * TAU), len:roots.map(() => 0.7 + Math.random() * 0.6) };
  return lines;
}
function updateHair(lines, t, wild) {
  const { roots, dirs, SEG, kind, ph, len } = lines.userData, arr = lines.geometry.attributes.position.array;
  let o = 0; const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let s = 0; s < roots.length; s++) {
    const r = roots[s], d = dirs[s], L = len[s] * (kind === 'long' ? 1.9 : kind === 'beard' ? 1.0 : 0.55), seg = L / SEG;
    p.copy(r);
    for (let j = 1; j < SEG; j++) {
      q.copy(p);
      const k = j / SEG;
      const fall = kind === 'long' ? -0.25 + 0.5 * wild : kind === 'beard' ? -1 : 0.2;
      p.x += (d.x * (1 - k) * 0.9 + Math.sin(t * 1.6 + ph[s] + j * 0.45) * 0.35 * k) * seg;
      p.y += (d.y * (1 - k) * 0.6 + fall * k * 1.4) * seg;
      p.z += (d.z * (1 - k) * 0.9 + Math.cos(t * 1.3 + ph[s] + j * 0.4) * 0.3 * k - (kind === 'long' ? 0.25 * k : 0)) * seg;
      arr[o++] = q.x; arr[o++] = q.y; arr[o++] = q.z; arr[o++] = p.x; arr[o++] = p.y; arr[o++] = p.z;
    }
  }
  lines.geometry.attributes.position.needsUpdate = true;
}

function buildHuman(id, L) {
  const u = { uAlpha:{ value:1 }, uTime:{ value:0 }, uFlare:{ value:0 } };
  const root = new THREE.Group(), fades = [];
  const { head, jaw } = headGeometry(id, L);
  const skin = skinMat(L, u);
  const headMesh = new THREE.Mesh(head, skin); root.add(headMesh);
  // jaw hinges just in front of the ears
  const hinge = new THREE.Group(); hinge.position.set(0, -0.3, -0.18); root.add(hinge);
  const jawIn = new THREE.Group(); jawIn.position.set(0, 0.3, 0.18); hinge.add(jawIn);
  jawIn.add(new THREE.Mesh(jaw, skin));
  // mouth cavity and throat glow
  const cav = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color:'#090205' }));
  cav.scale.set(0.3, 0.26, 0.32); cav.position.set(0, -0.5, 0.42); root.add(cav);
  fades.push(teeth(root, MOUTH_Y + 0.01, false, 8, 0.08, 1.3));
  fades.push(teeth(jawIn, MOUTH_Y - 0.03, true, 8, 0.07, 4.1));
  // burning eyes deep in the sockets
  const eyes = [];
  for (const sd of [-1, 1]) {
    const big = L.bigEye && sd > 0 ? 1.35 : 1;
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.065 * big, 16, 12), new THREE.MeshBasicMaterial({ color:col(L.eye), transparent:true }));
    e.position.set(sd * 0.29, 0.12, 0.6); root.add(e);
    const gl = glowSprite(L.eye, 0.5 * big, 0.85); gl.position.copy(e.position).add(new THREE.Vector3(0, 0, 0.05)); root.add(gl);
    gl.renderOrder = 5; eyes.push(gl); fades.push(e.material);
  }
  // hair or beard
  let hair = null;
  if (L.hair && L.hair !== 'none') { hair = hairStrands(L, L.hair); (L.hair === 'beard' ? jawIn : root).add(hair); }
  if (L.hair === 'beard') { const top = hairStrands(L, 'wisps'); root.add(top); root.userData.hair2 = top; }
  // hood
  if (L.hood) {
    const hg = new THREE.SphereGeometry(1.2, 48, 32, Math.PI / 2 + 0.75, TAU - 1.5, 0, Math.PI * 0.74);
    const hm = new THREE.MeshBasicMaterial({ color:'#04050a', transparent:true, opacity:0.93, side:THREE.DoubleSide });
    const hood = new THREE.Mesh(hg, hm); hood.scale.set(1, 1.08, 1.05); hood.position.y = 0.05; root.add(hood);
    const rimG = glowSprite(L.glow, 3.2, 0.25); rimG.material.depthTest = true; rimG.position.set(0, 0.1, -0.6); root.add(rimG); fades.push(hm);
  }
  // crown of iron spikes
  if (L.crown) {
    const iron = new THREE.MeshBasicMaterial({ color:'#3b4459', transparent:true });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 40), iron); band.rotation.x = Math.PI / 2; band.position.y = 0.72; root.add(band);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU, sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, i % 2 ? 0.22 : 0.38, 4), iron);
      sp.position.set(Math.cos(a) * 0.6, 0.85 + (i % 2 ? 0 : 0.08), Math.sin(a) * 0.6); sp.rotation.z = -Math.cos(a) * 0.25; sp.rotation.x = Math.sin(a) * 0.25; root.add(sp);
    }
    fades.push(iron);
  }
  // robe
  const robeG = new THREE.CylinderGeometry(0.5, 1.35, 2.7, 48, 30, true); robeG.translate(0, -0.75 - 1.35, 0);
  root.add(new THREE.Mesh(robeG, robeMat(L, u, -0.75, 2.7)));
  // reaching arms with long bony fingers
  const arms = [];
  for (const sd of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(sd * 0.55, -0.95, 0.05);
    const sg = new THREE.CylinderGeometry(0.2, 0.08, 1.15, 16, 8, true); sg.translate(0, 0.575, 0);
    arm.add(new THREE.Mesh(sg, robeMat(L, u, 0, 1.5)));
    const hand = new THREE.Group(); hand.position.y = 1.2; arm.add(hand);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), skin); palm.scale.set(0.09, 0.11, 0.05); hand.add(palm);
    for (let f = 0; f < 4; f++) {
      const fg = new THREE.CylinderGeometry(0.01, 0.02, 0.26, 6); fg.translate(0, 0.13, 0);
      const fin = new THREE.Mesh(fg, skin); fin.position.set((f - 1.5) * 0.045, 0.08, 0); fin.rotation.z = (f - 1.5) * -0.22; fin.rotation.x = 0.5;
      const nail = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.08, 5), new THREE.MeshBasicMaterial({ color:'#1a1510' })); nail.position.y = 0.29; fin.add(nail);
      hand.add(fin);
    }
    arm.userData.sd = sd; arms.push(arm); root.add(arm);
  }
  // ectoplasm drips
  const drips = [];
  if (L.drips) {
    const dm = new THREE.MeshBasicMaterial({ color:col(L.drips), transparent:true, blending:THREE.AdditiveBlending, depthWrite:false });
    for (let i = 0; i < 8; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), dm); d.scale.y = 1.8; d.userData.k = Math.random(); d.userData.x = (Math.random() - 0.5) * 0.4; drips.push(d); root.add(d); }
    fades.push(dm);
  }
  // crackling lightning
  let sparks = null;
  if (L.sparks) {
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * 8 * 6), 3));
    sparks = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color:col(L.glow), transparent:true, blending:THREE.AdditiveBlending, depthWrite:false }));
    sparks.frustumCulled = false; root.add(sparks); fades.push(sparks.material);
  }
  const aura = glowSprite(L.glow, 5, 0.4); aura.material.depthTest = true; aura.position.set(0, -0.7, -0.5); aura.renderOrder = -1; root.add(aura);
  Object.assign(root.userData, { kind:'human', u, hinge, eyes, hair, arms, drips, sparks, aura, fades, sparkT:0 });
  return root;
}

/* ---------- Bloop, the goofy blue slime ghost ---------- */
let gloopGeo = null;
function buildGloop(L) {
  const u = { uAlpha:{ value:1 }, uTime:{ value:0 }, uSquish:{ value:0 } };
  gloopGeometry();
  const root = new THREE.Group(), fades = [];
  return finishGloop(L, u, root, fades);
}
function gloopGeometry() {
  if (!gloopGeo) {
    gloopGeo = new THREE.SphereGeometry(1, 72, 54);
    const p = gloopGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y < 0) { const k = -y; const s = 1 - Math.pow(k, 1.4) * 0.88; x *= s; z *= s; y *= 1.9; x += Math.sin(k * 3.2) * 0.45 * k * k; }
      p.setXYZ(i, x * 0.95, y, z * 0.9);
    }
    gloopGeo.computeVertexNormals();
  }
  return gloopGeo;
}
function finishGloop(L, u, root, fades) {
  const body = new THREE.Mesh(gloopGeo, gloopMat(L, u)); root.add(body);
  // big mismatched googly eyes
  const eyeM = new THREE.MeshBasicMaterial({ color:'#ffffff', transparent:true }), pupM = new THREE.MeshBasicMaterial({ color:'#0b0f1c', transparent:true });
  const eyes = [];
  [[-0.33, 0.38, 0.27], [0.3, 0.45, 0.2]].forEach(([x, y, r]) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), eyeM); e.position.set(x, y, 0.78); root.add(e);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(r * 0.45, 16, 12), pupM); pu.userData = { x, y, r }; root.add(pu); eyes.push(pu);
  });
  // small lopsided grin with a single buck tooth
  const grin = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 24, Math.PI * 0.85), new THREE.MeshBasicMaterial({ color:'#06213d', transparent:true }));
  grin.position.set(0.03, 0.02, 0.9); grin.rotation.z = Math.PI + 0.2; root.add(grin);
  const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.03), new THREE.MeshBasicMaterial({ color:'#ffffff', transparent:true }));
  tooth.position.set(0.0, -0.2, 0.92); root.add(tooth);
  // a curly slime cowlick on top
  const curve = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4, 5, 6].map(i => { const a = i * 1.1; return new THREE.Vector3(Math.cos(a) * 0.18 * (1 - i / 9), 0.92 + i * 0.07, Math.sin(a) * 0.18 * (1 - i / 9)); }));
  root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.06, 8), gloopMat(L, u)));
  // bubbles floating up inside
  const bubM = new THREE.MeshBasicMaterial({ color:'#d8f4ff', transparent:true, opacity:0.6, blending:THREE.AdditiveBlending, depthWrite:false });
  const bubbles = [];
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.04 + Math.random() * 0.05, 8, 6), bubM); b.userData = { k:Math.random(), x:(Math.random() - 0.5) * 0.9, z:(Math.random() - 0.5) * 0.6 }; bubbles.push(b); root.add(b); }
  // slime drips from the tail
  const drips = [];
  const dm = new THREE.MeshBasicMaterial({ color:col(L.skin), transparent:true, opacity:0.8 });
  for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), dm); d.scale.y = 1.6; d.userData.k = i / 5; drips.push(d); root.add(d); }
  const aura = glowSprite(L.glow, 4.5, 0.4); aura.material.depthTest = true; aura.position.z = -0.6; aura.renderOrder = -1; root.add(aura);
  fades.push(eyeM, pupM, grin.material, tooth.material, dm);
  Object.assign(root.userData, { kind:'gloop', u, eyes, bubbles, drips, aura, fades, body });
  return root;
}

/* ---------- Poo Poo Head: River's mean ghost, a grumpy brown swirl with a stink cloud ---------- */
function buildPoo(L) {
  const u = { uAlpha:{ value:1 }, uTime:{ value:0 }, uSquish:{ value:0 } };
  gloopGeometry();
  const root = new THREE.Group(), fades = [];
  const mat = gloopMat(L, u);
  const body = new THREE.Mesh(gloopGeo, mat); body.scale.set(1.05, 0.95, 1); root.add(body);
  // the swirl on top: three coils getting smaller, then a curled tip
  const swirl = new THREE.Group(); body.add(swirl);
  [[0.62, 0.78, 0.2], [0.46, 1.08, 0.17], [0.3, 1.33, 0.14]].forEach(([r, y, t], i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 14, 40), mat); m.rotation.x = Math.PI / 2; m.rotation.z = i * 0.9; m.position.y = y; swirl.add(m);
  });
  const tipCurve = new THREE.CatmullRomCurve3([[0, 1.4, 0], [0.06, 1.56, 0.02], [0.14, 1.64, 0.06], [0.2, 1.6, 0.1]].map(v => new THREE.Vector3(...v)));
  swirl.add(new THREE.Mesh(new THREE.TubeGeometry(tipCurve, 20, 0.08, 10), mat));
  // furious eyes: white with glowing red pupils
  const whiteM = new THREE.MeshBasicMaterial({ color:'#fff6e8', transparent:true }), pupM = new THREE.MeshBasicMaterial({ color:col(L.eye), transparent:true });
  const eyes = [], brows = [];
  for (const sd of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), whiteM); e.scale.set(1, 0.7, 0.6); e.position.set(sd * 0.3, 0.32, 0.8); root.add(e);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), pupM); pu.position.set(sd * 0.27, 0.3, 0.93); root.add(pu);
    const gl = glowSprite(L.eye, 0.5, 0.8); gl.position.set(sd * 0.27, 0.3, 0.98); gl.renderOrder = 5; root.add(gl); eyes.push(gl);
    // thick angry eyebrows sloping down to the middle
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.08), new THREE.MeshBasicMaterial({ color:'#1a0d03', transparent:true }));
    b.position.set(sd * 0.3, 0.52, 0.86); b.rotation.z = sd * 0.42; b.userData = { sd }; root.add(b); brows.push(b); fades.push(b.material);
  }
  // a mean frown full of jagged teeth
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 8, 24, Math.PI), new THREE.MeshBasicMaterial({ color:'#140802', transparent:true }));
  mouth.position.set(0, -0.12, 0.88); root.add(mouth);
  const toothM = new THREE.MeshBasicMaterial({ color:'#fff3c4', transparent:true });
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.12 + i * 0.19), tt = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 6), toothM);
    tt.position.set(Math.cos(a) * 0.26, -0.12 + Math.sin(a) * 0.26 - 0.05, 0.9); tt.rotation.z = Math.PI; root.add(tt);
  }
  // the stink cloud: green puffs that rise around him
  const stink = [];
  for (let i = 0; i < 10; i++) { const p = glowSprite(L.glow, 0.6, 0.35); p.material.depthTest = true; p.userData.k = i / 10; p.userData.a = Math.random() * TAU; stink.push(p); root.add(p); }
  const aura = glowSprite(L.glow, 5, 0.38); aura.material.depthTest = true; aura.position.z = -0.6; aura.renderOrder = -1; root.add(aura);
  fades.push(whiteM, pupM, mouth.material, toothM);
  Object.assign(root.userData, { kind:'poo', u, body, swirl, eyes, brows, stink, aura, fades, iconScale:0.85 });
  return root;
}

/* ---------- River's Marshmallow Man: nine marshmallows on toothpicks, drawn with purple marker ---------- */
let SCENE = null; const NOZ = new THREE.Vector3(); const FLY = []; const EVENTS = [];
let boxGeo = null;
function roundedBox(w, h, d, r, seg) {
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), p = g.attributes.position;
  const v = new THREE.Vector3(), n = new THREE.Vector3(), lo = new THREE.Vector3(-w / 2 + r, -h / 2 + r, -d / 2 + r), hi = lo.clone().negate();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const c = v.clone().clamp(lo, hi); n.copy(v).sub(c);
    if (n.lengthSq() > 0) n.normalize().multiplyScalar(r); v.copy(c).add(n);
    const puff = 1 + 0.05 * Math.cos(v.y * 2.4); v.x *= puff; v.z *= puff;   // soft, squishy sides
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
function mallowTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#f3efec'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.6})`; x.fillRect(Math.random() * 256, Math.random() * 256, 1.6, 1.6); }
  for (let i = 0; i < 200; i++) { x.fillStyle = `rgba(200,190,185,${Math.random() * 0.25})`; x.fillRect(Math.random() * 256, Math.random() * 256, 1.4, 1.4); }
  const fuzz = (px, py, r, n) => { for (let k = 0; k < n; k++) { const a = Math.random() * TAU, rr = r * (0.8 + Math.random() * 0.35); x.fillStyle = 'rgba(130,25,150,.35)'; x.fillRect(px + Math.cos(a) * rr, py + Math.sin(a) * rr, 1.6, 1.6); } };
  const dot = (cx, cy, r = 21) => {   // a marker dot: dark centre, soft bleed at the edge
    const g = x.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0, '#4a0a5e'); g.addColorStop(0.2, '#7a148f'); g.addColorStop(0.78, '#8e22a6'); g.addColorStop(0.93, 'rgba(155,45,175,.55)'); g.addColorStop(1, 'rgba(165,60,185,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); fuzz(cx, cy, r, 40);
  };
  const L = 68, M = 128, H = 188;
  const dice = { 4:[[L, L], [H, L], [L, H], [H, H]], 5:[[L, L], [H, L], [M, M], [L, H], [H, H]] };
  if (kind === 'face') {          // River's face: two dot eyes and one big smile
    dot(88, 82, 22); dot(170, 82, 22);
    x.lineCap = 'round'; x.strokeStyle = '#7d1592'; x.lineWidth = 30;
    x.beginPath(); x.arc(128, 112, 74, 0.18 * Math.PI, 0.82 * Math.PI); x.stroke();
    for (let a = 0.18; a < 0.82; a += 0.01) fuzz(128 + Math.cos(a * Math.PI) * 74, 112 + Math.sin(a * Math.PI) * 74, 15, 4);
  } else if (dice[kind]) dice[kind].forEach(([px, py]) => dot(px, py));
  else if (kind === 'L') [[80, 60], [80, 110], [88, 162], [138, 178], [190, 170]].forEach(([px, py]) => dot(px, py, 20));
  else if (kind === 'curve') [[70, 90], [118, 60], [128, 110], [90, 140], [190, 115]].forEach(([px, py]) => dot(px, py, 20));
  else { // a clump of dots, like the busiest marshmallows
    const n = parseInt(kind.slice(1), 10) || 7;
    for (let i = 0; i < n; i++) { const a = i * 2.4, r = 18 + Math.sqrt(i) * 30; dot(128 + Math.cos(a) * r * 1.1, 128 + Math.sin(a) * r * 0.9, 19); }
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
function mallowMat(map, u) {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign({ tMap:{ value:map }, uGlow:{ value:col('#b44dff') } }, u),
    transparent: true, depthWrite: true,
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D tMap; uniform vec3 uGlow; uniform float uAlpha,uFlare; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vec3 N=normalize(vN), V=normalize(vV);
        float lam=clamp(dot(N,normalize(vec3(.35,.8,.5)))*.5+.5,0.,1.); float rim=pow(1.-max(dot(N,V),0.),2.4);
        vec3 c=texture2D(tMap,vUv).rgb*(.6+.42*lam)+vec3(1.,.97,.95)*pow(lam,7.)*.1;   // powdery, soft-lit sugar
        c+=uGlow*rim*(.55+uFlare);
        gl_FragColor=vec4(c,uAlpha*(.95+.05*rim)); }`
  });
}
function buildMallow(L) {
  const u = { uAlpha:{ value:1 }, uTime:{ value:0 }, uFlare:{ value:0 } };
  if (!boxGeo) boxGeo = roundedBox(1, 1.05, 0.95, 0.24, 7);
  const plain = mallowMat(mallowTexture('plain'), u);
  const stickM = new THREE.MeshBasicMaterial({ color:'#d8b886', transparent:true });
  const cube = (kind, sc) => { const m = new THREE.Mesh(boxGeo, [plain, plain, plain, plain, mallowMat(mallowTexture(kind), u), plain]); m.scale.setScalar(sc); m.rotation.z = (Math.random() - 0.5) * 0.12; return m; };
  const stick = (parent, a, b) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, len, 6), stickM);
    m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); parent.add(m);
  };
  const root = new THREE.Group(), body = new THREE.Group(); body.position.y = -1.05; root.add(body);
  const head = cube('face', 1.05); head.position.set(0, 2.3, 0); body.add(head);
  const chest = cube('c11', 1.15); chest.position.set(0, 1.05, 0); body.add(chest);
  const belly = cube('5', 1.15); belly.position.set(0, -0.2, 0); body.add(belly);
  stick(body, [0, 1.75, 0], [0, 1.6, 0]); stick(body, [0, 0.35, 0], [0, 0.5, 0]);
  stick(body, [0, 1.6, 0.1], [0, 2.0, 0.1]); stick(body, [0, 0.2, 0.1], [0, 0.75, 0.1]);
  const arms = [], legs = [], pieces = [];
  for (const sd of [-1, 1]) {
    const shoulder = new THREE.Group(); shoulder.position.set(sd * 0.55, 1.25, 0); body.add(shoulder);
    const upper = cube(sd < 0 ? '4' : 'c7', 0.95); upper.position.set(sd * 1.0, -0.15, 0); shoulder.add(upper);
    stick(shoulder, [0, 0, 0], [sd * 1.0, -0.15, 0]);
    const elbow = new THREE.Group(); elbow.position.set(sd * 1.0, -0.15, 0); shoulder.add(elbow);
    const fore = cube(sd < 0 ? 'L' : 'curve', 0.95); fore.position.set(sd * 0.12, -1.15, 0); elbow.add(fore);
    stick(elbow, [0, 0, 0.05], [sd * 0.12, -1.15, 0.05]);
    const hip = new THREE.Group(); hip.position.set(sd * 0.36, -0.75, 0); body.add(hip);
    const leg = cube(sd < 0 ? 'c6' : '4', 1.0); leg.position.set(sd * 0.18, -1.1, 0); hip.add(leg);
    stick(hip, [0, 0, 0], [sd * 0.18, -1.1, 0]);
    arms.push({ shoulder, elbow, sd }); legs.push({ hip, sd }); pieces.push(fore, upper, leg);
  }
  pieces.push(belly, chest);
  const eyes = [];
  for (const sd of [-1, 1]) { const e = glowSprite(L.eye, 0.42, 0.75); e.position.set(sd * 0.17, 0.2, 0.56); e.renderOrder = 5; head.add(e); eyes.push(e); }
  const aura = glowSprite(L.glow, 7, 0.32); aura.material.depthTest = true; aura.renderOrder = -1; aura.position.set(0, 0, -0.8); root.add(aura);
  Object.assign(root.userData, { kind:'mallow', u, body, head, arms, legs, pieces, detached:0, eyes, aura, fades:[stickM], iconScale:0.52 });
  return root;
}

/* ---------- River's ghost trap: a chrome canister with an iris lid (an original design) ---------- */
function metalMat(hex, spec = 0.7) {
  return new THREE.ShaderMaterial({
    uniforms: { uCol:{ value:col(hex) }, uSpec:{ value:spec } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uSpec; varying vec3 vN; varying vec3 vV;
      void main(){ vec3 N=normalize(vN), V=normalize(vV), L=normalize(vec3(.3,.8,.5));
        float lam=dot(N,L)*.5+.5; float sp=pow(max(dot(reflect(-L,N),V),0.),26.); float rim=pow(1.-max(dot(N,V),0.),3.);
        float band=.5+.5*sin(N.y*9.);                                     // a hint of reflected room in the chrome
        vec3 c=uCol*(.28+.8*lam)*(.85+.15*band)+vec3(1.)*sp*uSpec+vec3(.45,.95,1.)*rim*.35;
        gl_FragColor=vec4(c,1.); }`
  });
}
function trapLabel() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d');
  x.clearRect(0, 0, 1024, 64);
  x.font = '900 34px ui-monospace, Menlo, monospace'; x.textBaseline = 'middle'; x.fillStyle = '#7df9ff';
  x.shadowColor = '#7df9ff'; x.shadowBlur = 10;
  for (const off of [0, 512]) { x.fillText("RIVER'S GHOST TRAP", off + 40, 34); x.fillRect(off + 440, 30, 40, 6); }
  return new THREE.CanvasTexture(c);
}
function buildTrap() {
  const root = new THREE.Group(); root.visible = false;
  const up = m => { m.rotation.x = Math.PI / 2; return m; };              // cylinders stand up along the world's z
  const gun = metalMat('#3b424b', 0.5), chrome = metalMat('#aab5bf', 0.9), dark = metalMat('#20252b', 0.4);
  const base = up(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.07, 48), gun)); base.position.z = 0.035; root.add(base);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; const f = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.04), dark); f.position.set(Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0.02); f.rotation.z = a; root.add(f); }
  const body = up(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.17, 48), chrome)); body.position.z = 0.155; root.add(body);
  const lab = up(new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.222, 0.05, 48, 1, true), new THREE.MeshBasicMaterial({ map:trapLabel(), transparent:true, blending:THREE.AdditiveBlending, depthWrite:false })));
  lab.position.z = 0.15; root.add(lab);
  const ringM = new THREE.MeshBasicMaterial({ color:'#7df9ff', transparent:true, blending:THREE.AdditiveBlending, depthWrite:false });
  for (const z of [0.085, 0.215]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.212, 0.009, 8, 64), ringM); r.position.z = z; root.add(r); }
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.022, 10, 64), chrome); lip.position.z = 0.24; root.add(lip);
  // the iris: six blades that twist open
  const iris = [];
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.CircleGeometry(0.19, 10, i / 6 * TAU, TAU / 6 + 0.12), metalMat(i % 2 ? '#2b3138' : '#343b43', 0.6));
    b.position.z = 0.243 + i * 0.0015; b.userData.a = (i + 0.5) / 6 * TAU; root.add(b); iris.push(b);
  }
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.17, 32), new THREE.MeshBasicMaterial({ color:'#02070a' })); hole.position.z = 0.238; root.add(hole);
  const inner = glowSprite('#7df9ff', 0.6, 0); inner.position.z = 0.3; root.add(inner);
  // status lights round the base
  const lights = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; const l = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshBasicMaterial({ color:'#ff3b3b' })); l.position.set(Math.cos(a) * 0.255, Math.sin(a) * 0.255, 0.075); root.add(l); lights.push(l); }
  // the capture beam that shoots up out of the trap
  const colG = new THREE.CylinderGeometry(0.15, 0.32, 2.6, 40, 1, true); colG.translate(0, 1.3, 0);
  const column = up(new THREE.Mesh(colG, new THREE.ShaderMaterial({
    uniforms: { uOn:{ value:0 }, uTime:{ value:0 } }, transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uOn,uTime; varying vec2 vUv;
      void main(){ float v=vUv.y; float s=.55+.45*sin(v*28.-uTime*14.+vUv.x*6.283*3.);
        float a=uOn*pow(1.-v,1.6)*(.12+.22*s); gl_FragColor=vec4(vec3(.45,.97,1.)*a*1.6,a); }`
  })));
  column.position.z = 0.24; root.add(column);
  const halo = glowSprite('#7df9ff', 1.4, 0); halo.position.z = 0.3; root.add(halo);
  Object.assign(root.userData, { iris, inner, lights, column, halo, open:0, want:0, beam:0, state:'hidden', t:0, from:new THREE.Vector3(), to:new THREE.Vector3(), snapT:0 });
  return root;
}
function animateTrap(tr, t, dt) {
  const d = tr.userData; d.t += dt;
  if (d.state === 'fly' || d.state === 'back') {
    const k = Math.min(1, d.t / 0.65), e = d.state === 'fly' ? 1 - (1 - k) * (1 - k) : k * k;
    tr.position.lerpVectors(d.from, d.to, e); tr.position.z += Math.sin(Math.PI * k) * 0.7;
    tr.rotation.x = (1 - k) * 4 * (d.state === 'fly' ? 1 : -1); tr.rotation.z += dt * 9;
    const sc = d.state === 'back' ? 1 - k * 0.8 : 0.3 + 0.7 * k; tr.scale.setScalar(sc);
    if (k >= 1) { if (d.state === 'fly') { d.state = 'set'; tr.rotation.x = 0; EVENTS.push('land'); } else { d.state = 'hidden'; tr.visible = false; } }
  }
  if (d.state === 'set') {
    tr.rotation.x = 0;
    if (d.snapT > 0) { d.snapT -= dt; tr.rotation.x = Math.sin(d.snapT * 60) * 0.06 * d.snapT; tr.rotation.y = Math.cos(d.snapT * 50) * 0.06 * d.snapT; }
    else tr.rotation.y = 0;
  }
  d.open += ((d.snapT > 0.6 ? 0 : d.want) - d.open) * Math.min(1, dt * (d.snapT > 0 ? 25 : 7));
  d.iris.forEach(b => { const a = b.userData.a; b.position.x = Math.cos(a) * d.open * 0.16; b.position.y = Math.sin(a) * d.open * 0.16; b.scale.setScalar(1 - d.open * 0.6); b.rotation.z = d.open * 0.9; });
  d.beam += (d.want * (d.open > 0.6 ? 1 : 0) - d.beam) * Math.min(1, dt * 6);
  d.column.material.uniforms.uOn.value = d.beam; d.column.material.uniforms.uTime.value = t;
  d.inner.material.opacity = d.open * (0.7 + 0.3 * Math.sin(t * 20)); d.halo.material.opacity = d.beam * 0.5 + (d.snapT > 0 ? 0.6 * d.snapT : 0);
  d.lights.forEach((l, i) => {
    const on = d.snapT > 0 ? (Math.floor(t * 10) % 2 === 0) : d.want ? ((Math.floor(t * 12) + i) % 3 === 0) : (Math.floor(t * 2) % 6 === i);
    l.material.color.set(d.snapT > 0 ? (on ? '#5dff9b' : '#0b3a20') : d.want ? (on ? '#ffb12b' : '#3a2606') : (on ? '#ff3b3b' : '#3a0b0b'));
  });
}

function build(id) {
  const L = LOOKS[id] || LOOKS.banshee;
  const g = L.kind === 'gloop' ? buildGloop(L) : L.kind === 'mallow' ? buildMallow(L) : L.kind === 'poo' ? buildPoo(L) : buildHuman(id, L);
  g.userData.fades.forEach(m => { m.userData.base = m.opacity ?? 1; });
  return g;
}

// one frame of animation for a ghost; struggle 0..1 while the beam has it
function animate(obj, t, alpha, struggle, ph) {
  const d = obj.userData;
  d.u.uTime.value = t + ph * 10; d.u.uAlpha.value = alpha;
  d.fades.forEach(m => { m.opacity = m.userData.base * alpha; });
  d.aura.material.opacity = d.aura.userData.base * alpha * (0.85 + 0.15 * Math.sin(t * 9 + ph));
  if (d.kind === 'human') {
    d.u.uFlare.value = struggle * 1.5;
    const moan = Math.max(0, Math.sin(t * 1.5 + ph)) ** 2;
    d.hinge.rotation.x = 0.12 + moan * 0.4 + struggle * 0.35 + Math.sin(t * 30) * 0.03 * struggle;
    d.eyes.forEach(e => { const s = (0.5 + struggle * 0.4) * (0.85 + 0.15 * Math.sin(t * 17 + ph)); e.scale.set(s, s, 1); e.material.opacity = 0.85 * alpha; });
    if (d.hair) updateHair(d.hair, t + ph, 0.5 + struggle);
    if (d.hair2) updateHair(d.hair2, t + ph, 0.5);
    d.arms.forEach(a => {
      const reach = 0.5 + Math.sin(t * 2.2 + ph + a.userData.sd) * 0.25 + struggle * 0.5;
      a.rotation.x = reach; a.rotation.z = -a.userData.sd * (0.55 + Math.sin(t * 1.7 + a.userData.sd) * 0.15 + struggle * 0.3);
    });
    d.drips.forEach(dr => { const k = (dr.userData.k + t * 0.45) % 1; dr.position.set(dr.userData.x, -0.85 - k * 1.8, 0.45 - k * 0.2); dr.scale.setScalar(1 - k * 0.6); dr.scale.y = 1.8 * (1 - k * 0.6); });
    if (d.sparks && t - d.sparkT > 0.07) {
      d.sparkT = t; const arr = d.sparks.geometry.attributes.position.array; let o = 0;
      for (let b = 0; b < 6; b++) {
        let x = (Math.random() - 0.5) * 0.6, y = 0.6 + Math.random() * 0.4, z = (Math.random() - 0.5) * 0.6;
        const ax = (Math.random() - 0.5) * 2, ay = Math.random() * 1.2 - 0.3, az = (Math.random() - 0.5) * 2;
        for (let s = 0; s < 8; s++) {
          const nx = x + ax * 0.12 + (Math.random() - 0.5) * 0.15, ny = y + ay * 0.12 + (Math.random() - 0.5) * 0.15, nz = z + az * 0.12 + (Math.random() - 0.5) * 0.15;
          arr[o++] = x; arr[o++] = y; arr[o++] = z; arr[o++] = nx; arr[o++] = ny; arr[o++] = nz; x = nx; y = ny; z = nz;
        }
      }
      d.sparks.geometry.attributes.position.needsUpdate = true;
    }
  } else if (d.kind === 'mallow') {
    d.u.uFlare.value = struggle * 1.2;
    const step = t * 2.1 + ph, w = struggle ? Math.sin(t * 38) * 0.06 * struggle : 0;
    d.body.position.y = -1.05 + Math.abs(Math.sin(step)) * 0.14;
    d.body.rotation.z = Math.sin(step) * 0.07 + w; d.body.rotation.x = w;
    d.head.rotation.z = Math.sin(t * 1.3 + ph) * 0.14; d.head.rotation.y = Math.sin(t * 0.7 + ph) * 0.25;
    d.legs.forEach(l => { l.hip.rotation.x = Math.sin(step) * 0.38 * l.sd; });
    d.arms.forEach(a => {
      a.shoulder.rotation.z = a.sd * (0.25 + 0.2 * Math.sin(step + a.sd)) + a.sd * struggle * 0.6;
      a.shoulder.rotation.x = -Math.sin(step) * 0.45 * a.sd;
      a.elbow.rotation.x = -0.5 + Math.sin(step * 1.3) * 0.35 - struggle * 0.6;
    });
    d.eyes.forEach(e => { const s = 0.42 * (0.8 + 0.25 * Math.sin(t * 6 + ph) + struggle * 0.6); e.scale.set(s, s, 1); e.material.opacity = 0.75 * alpha; });
    // the beam pulls him apart one marshmallow at a time, head last
    const want = Math.min(d.pieces.length, Math.floor(struggle * (d.pieces.length + 1)));
    while (d.detached < want && SCENE) {
      const m = d.pieces[d.detached++]; SCENE.attach(m);
      FLY.push({ m, t:0, p0:m.position.clone(), s0:m.scale.clone() }); EVENTS.push('pop');
    }
  } else if (d.kind === 'poo') {
    d.u.uSquish.value = struggle * 0.6;
    const sq = Math.sin(t * 3 + ph) * (0.05 + struggle * 0.12);
    d.body.scale.set(1.05 * (1 - sq * 0.6), 0.95 * (1 + sq), 1 - sq * 0.6);
    d.swirl.rotation.y = Math.sin(t * 1.6 + ph) * 0.3 + struggle * t * 6;
    d.brows.forEach(b => { b.position.y = 0.52 + Math.abs(Math.sin(t * 5 + ph)) * 0.03 - struggle * 0.04; b.rotation.z = b.userData.sd * (0.42 + struggle * 0.2); });
    d.eyes.forEach(e => { const s = (0.45 + struggle * 0.35) * (0.85 + 0.15 * Math.sin(t * 15 + ph)); e.scale.set(s, s, 1); e.material.opacity = 0.85 * alpha; });
    d.stink.forEach(p => {
      const k = (p.userData.k + t * 0.18) % 1, a = p.userData.a + t * 0.6;
      p.position.set(Math.cos(a) * (0.9 + k * 0.5), -0.6 + k * 2.6, Math.sin(a) * 0.5);
      const s = 0.5 + k * 0.9; p.scale.set(s, s, 1); p.material.opacity = 0.35 * Math.sin(k * Math.PI) * alpha;
    });
  } else {
    d.u.uSquish.value = struggle;
    const sq = Math.sin(t * 4 + ph) * (0.07 + struggle * 0.12);
    d.body.scale.set(1 - sq * 0.6, 1 + sq, 1 - sq * 0.6);
    d.eyes.forEach((p, i) => {
      const { x, y, r } = p.userData, spin = struggle > 0.2 ? t * 14 * (i ? 1 : -1) : Math.sin(t * (1.3 + i) + ph * (i + 1)) * 1.5;
      p.position.set(x + Math.cos(spin) * r * 0.45, y + Math.sin(spin * 1.3) * r * 0.45, 0.78 + r * 0.72);
    });
    d.bubbles.forEach(b => { const k = (b.userData.k + t * 0.22) % 1; b.position.set(b.userData.x * (1 - k * 0.4), -0.8 + k * 1.6, b.userData.z); });
    d.drips.forEach(dr => { const k = (dr.userData.k + t * 0.35) % 1; dr.position.set(0.18 + Math.sin(k) * 0.05, -1.75 - k * 1.2, 0); dr.scale.setScalar(1 - k * 0.7); });
  }
}

/* ---------- the cinematic pipeline: camera picture, ghosts, glow, shimmer, grain ---------- */
const FS_VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
fsGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function fsPass(frag, uniforms) {
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader:FS_VERT, fragmentShader:frag, depthTest:false, depthWrite:false });
  const mesh = new THREE.Mesh(fsGeo, m); mesh.frustumCulled = false;
  const sc = new THREE.Scene(); sc.add(mesh); return { m, sc };
}
const DOWN = `uniform sampler2D tSrc; uniform vec2 uTx; varying vec2 vUv;
  void main(){ vec4 c=texture2D(tSrc,vUv+uTx*vec2(-1,-1))+texture2D(tSrc,vUv+uTx*vec2(1,-1))+texture2D(tSrc,vUv+uTx*vec2(-1,1))+texture2D(tSrc,vUv+uTx*vec2(1,1));
    c*=.25; float l=dot(c.rgb,vec3(.3,.59,.11)); gl_FragColor=vec4(c.rgb*smoothstep(.5,.95,l),1.); }`;
const BLUR = `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
  void main(){ vec3 c=texture2D(tSrc,vUv).rgb*.227;
    c+=(texture2D(tSrc,vUv+uDir*1.385).rgb+texture2D(tSrc,vUv-uDir*1.385).rgb)*.316;
    c+=(texture2D(tSrc,vUv+uDir*3.231).rgb+texture2D(tSrc,vUv-uDir*3.231).rgb)*.07;
    gl_FragColor=vec4(c,1.); }`;
const COMP = `uniform sampler2D tVideo,tGhost,tB1,tB2; uniform float uHasVideo,uTime,uCA,uFlash,uLum,uAspect;
  uniform vec2 uVS,uVO,uShake,uRes; uniform vec3 uG[4]; uniform int uGN; varying vec2 vUv;
  float hh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
  void main(){
    vec2 uv=vUv+uShake; float near=0.; vec2 off=vec2(0.);
    for(int i=0;i<4;i++){ if(i>=uGN) break;
      vec2 d=(uv-uG[i].xy)*vec2(uAspect,1.); float r=uG[i].z; float f=smoothstep(r*1.9,r*.15,length(d)); near=max(near,f);
      off+=(vec2(vn(uv*16.+uTime*1.6),vn(uv*16.-uTime*1.3+7.))-.5)*.022*f; }
    vec2 vu=uv+off; vec2 dir=vu-.5; float ca=uCA+near*.004;
    vec3 bg;
    if(uHasVideo>.5){ vec2 t=uVO+clamp(vu,0.,1.)*uVS; vec2 cd=dir*ca*uVS;
      bg=vec3(texture2D(tVideo,t+cd).r,texture2D(tVideo,t).g,texture2D(tVideo,t-cd).b); }
    else bg=mix(vec3(.02,.03,.05),vec3(.07,.09,.12),vu.y);
    float l=dot(bg,vec3(.299,.587,.114));
    bg=mix(bg,vec3(l)*vec3(.8,.95,1.15),near*.6)*(1.-near*.28);
    vec2 gd=dir*uCA*1.5; vec4 g=texture2D(tGhost,uv); g.r=texture2D(tGhost,uv+gd).r; g.b=texture2D(tGhost,uv-gd).b;
    vec3 bloom=texture2D(tB1,uv).rgb*.55+texture2D(tB2,uv).rgb*.8;
    vec3 c=bg*(1.-g.a)+g.rgb*mix(1.12,.92,uLum)+bloom*mix(1.3,.6,uLum);
    c+=(hh(vUv*uRes+fract(uTime)*91.)-.5)*.05;
    c*=mix(.7,1.,smoothstep(1.2,.35,length((vUv-.5)*vec2(uAspect*.9,1.))));
    c=mix(c,vec3(.85,1.,1.),uFlash);
    gl_FragColor=vec4(c,1.);
  }`;

export function createGhostWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha:false, antialias:false, powerPreference:'high-performance' });
  renderer.autoClear = false;
  const scene = new THREE.Scene(); SCENE = scene;
  const trap = buildTrap(); scene.add(trap);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 100);
  camera.matrixAutoUpdate = false;
  const BASE = 0.36; // world size of a ghost's head radius at size 1
  let lastT = 0;
  const rt = (w, h, samples = 0) => new THREE.WebGLRenderTarget(w, h, { samples, depthBuffer:samples > 0 });
  let rtG = rt(4, 4, 4), rtA = rt(2, 2), rtB = rt(2, 2), rtC = rt(1, 1), rtD = rt(1, 1);
  const down = fsPass(DOWN, { tSrc:{ value:null }, uTx:{ value:new THREE.Vector2() } });
  const blur = fsPass(BLUR, { tSrc:{ value:null }, uDir:{ value:new THREE.Vector2() } });
  const comp = fsPass(COMP, {
    tVideo:{ value:null }, tGhost:{ value:null }, tB1:{ value:null }, tB2:{ value:null }, uHasVideo:{ value:0 }, uTime:{ value:0 },
    uCA:{ value:0 }, uFlash:{ value:0 }, uLum:{ value:0.4 }, uAspect:{ value:1 }, uVS:{ value:new THREE.Vector2(1, 1) }, uVO:{ value:new THREE.Vector2() },
    uShake:{ value:new THREE.Vector2() }, uRes:{ value:new THREE.Vector2(1, 1) }, uG:{ value:[0, 1, 2, 3].map(() => new THREE.Vector3()) }, uGN:{ value:0 }
  });
  let video = null, vtex = null, frame = 0, W = 1, H = 1;
  const lumC = document.createElement('canvas'); lumC.width = 16; lumC.height = 12;
  const lumX = lumC.getContext('2d', { willReadFrequently:true });
  const fx = { ca:0, flash:0, shake:[0, 0], focus:[] };
  const run = (pass, target) => { renderer.setRenderTarget(target); renderer.render(pass.sc, fsCam); };
  const world = {
    BASE, fx,
    setNozzle(p) { NOZ.set(p[0], p[1], p[2]); },
    trapThrow(from, to) { const d = trap.userData; d.from.set(...from); d.to.set(...to); d.t = 0; d.state = 'fly'; trap.visible = true; trap.position.copy(d.from); },
    trapRecall(to) { const d = trap.userData; d.from.copy(trap.position); d.to.set(...to); d.t = 0; d.state = 'back'; d.want = 0; },
    trapOpen(on) { trap.userData.want = on ? 1 : 0; },
    trapSnap() { trap.userData.snapT = 1.1; EVENTS.push('snap'); },
    trapState() { return trap.userData.state; },
    events() { return EVENTS.splice(0); },
    resize(w, h, DPR, F) {
      W = w; H = h;
      const pr = Math.min(1.6, DPR); renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
      const pw = Math.max(4, Math.round(w * pr)), ph = Math.max(4, Math.round(h * pr));
      rtG.setSize(pw, ph); rtA.setSize(pw >> 2, ph >> 2); rtB.setSize(pw >> 2, ph >> 2); rtC.setSize(pw >> 3, ph >> 3); rtD.setSize(pw >> 3, ph >> 3);
      comp.m.uniforms.uAspect.value = w / h; comp.m.uniforms.uRes.value.set(pw, ph);
      camera.aspect = w / h; camera.fov = 2 * Math.atan(h / 2 / F) * 180 / Math.PI; camera.updateProjectionMatrix();
    },
    setVideo(v) {
      video = v; vtex = v ? new THREE.VideoTexture(v) : null;
      if (vtex) { vtex.minFilter = vtex.magFilter = THREE.LinearFilter; vtex.generateMipmaps = false; }
      comp.m.uniforms.tVideo.value = vtex; comp.m.uniforms.uHasVideo.value = vtex ? 1 : 0;
    },
    setCamera(R, U, B) {
      camera.matrix.makeBasis(new THREE.Vector3(...R), new THREE.Vector3(...U), new THREE.Vector3(...B));
      camera.matrixWorld.copy(camera.matrix); camera.matrixWorldInverse.copy(camera.matrix).invert();
    },
    add(g) { g.obj = build(g.type.id); scene.add(g.obj); },
    remove(g) { if (g.obj) { scene.remove(g.obj); g.obj = null; } },
    // pos: [x,y,z] in the world; spin rotates it about the view (for the suck)
    update(g, t, pos, alpha, struggle, spin = 0, stretch = 0, shrink = 1) {
      if (!g.obj) world.add(g);
      const o = g.obj;
      o.visible = true;
      o.position.set(pos[0], pos[1], pos[2]);
      o.lookAt(0, 0, 0);
      o.rotateY(Math.sin(t * 0.8 + g.ph) * 0.25);
      o.rotateX(Math.sin(t * 1.1 + g.ph) * 0.06);
      if (spin) o.rotateZ(spin);
      const s = BASE * g.size * shrink;
      o.scale.set(s * (1 - stretch * 0.5), s * (1 + stretch), s * (1 - stretch * 0.5));
      animate(o, t, alpha, struggle, g.ph);
    },
    render(t) {
      frame++;
      const dt = Math.min(0.05, Math.max(0, t - lastT)); lastT = t;
      animateTrap(trap, t, dt);
      for (let i = FLY.length - 1; i >= 0; i--) { // marshmallows flying into the tracker
        const f = FLY[i]; f.t += dt; const k = Math.min(1, f.t / 0.65), e = k * k;
        f.m.position.lerpVectors(f.p0, NOZ, e); f.m.scale.copy(f.s0).multiplyScalar(Math.max(0.05, 1 - e * 0.92));
        f.m.rotation.x += dt * 11; f.m.rotation.y += dt * 8;
        if (k >= 1) { scene.remove(f.m); FLY.splice(i, 1); }
      }
      const u = comp.m.uniforms;
      // match the room's light: brighter glow in the dark, more solid in daylight
      if (video && video.readyState >= 2 && frame % 20 === 0) {
        try {
          lumX.drawImage(video, 0, 0, 16, 12); const d = lumX.getImageData(0, 0, 16, 12).data; let sum = 0;
          for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
          u.uLum.value += (sum / (d.length / 4) / 255 - u.uLum.value) * 0.5;
        } catch (e) {}
      }
      if (video && video.videoWidth) { // fit the camera picture to cover the screen
        const A = W / H, V = video.videoWidth / video.videoHeight;
        if (V > A) { u.uVS.value.set(A / V, 1); u.uVO.value.set((1 - A / V) / 2, 0); } else { u.uVS.value.set(1, V / A); u.uVO.value.set(0, (1 - V / A) / 2); }
      }
      renderer.setRenderTarget(rtG); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera);
      down.m.uniforms.tSrc.value = rtG.texture; down.m.uniforms.uTx.value.set(1 / rtG.width, 1 / rtG.height); run(down, rtA);
      blur.m.uniforms.tSrc.value = rtA.texture; blur.m.uniforms.uDir.value.set(1 / rtA.width, 0); run(blur, rtB);
      blur.m.uniforms.tSrc.value = rtB.texture; blur.m.uniforms.uDir.value.set(0, 1 / rtA.height); run(blur, rtA);
      down.m.uniforms.tSrc.value = rtA.texture; down.m.uniforms.uTx.value.set(1 / rtA.width, 1 / rtA.height); run(down, rtC);
      blur.m.uniforms.tSrc.value = rtC.texture; blur.m.uniforms.uDir.value.set(1.5 / rtC.width, 0); run(blur, rtD);
      blur.m.uniforms.tSrc.value = rtD.texture; blur.m.uniforms.uDir.value.set(0, 1.5 / rtC.height); run(blur, rtC);
      u.tGhost.value = rtG.texture; u.tB1.value = rtA.texture; u.tB2.value = rtC.texture;
      u.uTime.value = t; u.uCA.value = fx.ca; u.uFlash.value = fx.flash; u.uShake.value.set(fx.shake[0], fx.shake[1]);
      u.uGN.value = Math.min(4, fx.focus.length);
      for (let i = 0; i < u.uGN.value; i++) u.uG.value[i].set(fx.focus[i][0], fx.focus[i][1], fx.focus[i][2]);
      run(comp, null);
    },
    icon(id) {
      const c = document.createElement('canvas'); c.width = c.height = 160;
      const r = new THREE.WebGLRenderer({ canvas:c, alpha:true, antialias:true, preserveDrawingBuffer:true });
      r.setClearColor(0x0b0e10, 1);
      const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
      cam.position.set(0, 0, 0); cam.lookAt(0, 1, 0);
      const o = build(id); sc.add(o);
      const isc = o.userData.iconScale || 1; o.position.set(0, 7, isc < 1 ? 0.15 : -0.6); o.lookAt(0, 0, o.position.z); o.scale.setScalar(isc);
      animate(o, 1.2, 1, 0, 0.4);
      r.render(sc, cam);
      const url = c.toDataURL('image/png');
      r.dispose();
      return url;
    }
  };
  return world;
}
