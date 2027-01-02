// The multiverse: moves the game between the floating isles and other worlds. Each world has its own sky, light, ground and walls.
import * as THREE from 'three';
import { V, C, clamp, clock, noiseTex } from './util.js';
import { buildCity } from './city.js';
import { buildAsgard } from './asgard.js';
import { buildReef } from './reef.js';

/* a real sky: sun, scattering, wind-blown clouds, and stars or aurora when it is dark. Baked once to a cube. */
const skyFrag = `varying vec3 vD; uniform vec3 zen,mid,hor,sunC,cl0,cl1,S; uniform float cover,stars,aur;
float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*n(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), s=max(dot(d,S),0.);
  vec3 c=mix(hor,mid,smoothstep(0.,.22,y)); c=mix(c,zen,smoothstep(.12,.75,y)); c+=sunC*(pow(s,5.)*.16+pow(s,28.)*.32)*smoothstep(-.1,.1,d.y+.05);
  if(stars>0.){ vec3 q=d*190.; vec3 g=floor(q); float r=h(g); vec3 o=fract(q)-.5; c+=stars*step(.985,r)*smoothstep(.45,.0,length(o))*vec3(.8,.9,1.2)*(.4+fract(r*77.))*smoothstep(.02,.3,y); c+=stars*vec3(.10,.08,.20)*pow(fb(d*3.+2.),3.)*1.4; }
  if(aur>0.){ for(int i=0;i<3;i++){ float fi=float(i); vec2 p=d.xz/(y+.18)*(.9+fi*.35); float w=p.y+sin(p.x*1.3+fi*2.)*.55+fb(vec3(p*.9,fi))*1.5-1.6-fi*.7; float b=exp(-w*w*26.)+exp(-abs(w)*5.)*.22*step(0.,w); float st=.55+.45*n(vec3(p.x*16.,fi,2.)); c+=aur*b*st*smoothstep(.04,.25,y)*mix(vec3(.10,1.0,.55),vec3(.55,.2,1.),clamp(w*1.8+.3+fi*.15,0.,1.))*.85; } }
  vec2 cp=d.xz/(y+.13); float e=fb(vec3(cp*.8,1.)+fb(vec3(cp*1.7,4.))*.7), l=fb(vec3(cp*.8+S.xz*.16,1.)+fb(vec3(cp*1.7+S.xz*.16,4.))*.7);
  float a=smoothstep(cover,cover+.17,e)*smoothstep(.015,.13,d.y); vec3 cc=mix(cl0,cl1,smoothstep(-.05,.13,e-l+.03)); cc+=sunC*pow(s,9.)*.4*(1.-a*.5); c=mix(c,cc,a*.92);
  c+=sunC*pow(s,900.)*9.*(1.-a); if(d.y<0.) c=mix(hor,hor*.45,smoothstep(0.,-.35,d.y)); gl_FragColor=vec4(c,1.); }`;
export function bakeSky(renderer, size, o) {
  const u = { cover: { value: o.cover ?? .52 }, stars: { value: o.stars || 0 }, aur: { value: o.aur || 0 }, S: { value: o.sun } }; for (const k of ['zen', 'mid', 'hor', 'sunC', 'cl0', 'cl1']) u[k] = { value: V(...o[k]) };
  const s = new THREE.Scene(), b = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: skyFrag })); s.add(b);
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }); new THREE.CubeCamera(.1, 50, rt).update(renderer, s); const pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemap(rt.texture).texture; pm.dispose(); b.geometry.dispose(); b.material.dispose(); return { bg: rt.texture, env };
}

/* open water that mirrors the baked sky */
export function realWater(size, y, sky, sun, deep) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ fog: true, uniforms: { uT: clock, uN: { value: noiseTex }, env: { value: sky }, S: { value: sun }, deep: { value: C(deep) }, fogColor: { value: C('#000') }, fogDensity: { value: 0 }, fogNear: { value: 1 }, fogFar: { value: 2 } },
    vertexShader: `varying vec3 vW;\n${THREE.ShaderChunk.fog_pars_vertex}\nvoid main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;\n${THREE.ShaderChunk.fog_vertex}\n}`,
    fragmentShader: `varying vec3 vW; uniform float uT; uniform sampler2D uN; uniform samplerCube env; uniform vec3 S,deep;\n${THREE.ShaderChunk.fog_pars_fragment}\nvoid main(){ vec2 p=vW.xz; float ds=length(vW-cameraPosition); vec4 a=texture2D(uN,p*.012+uT*vec2(.006,.004)), b=texture2D(uN,p*.047-uT*vec2(.011,-.008)), c2=texture2D(uN,p*.19+uT*.02);
      float k=.34/(1.+ds*.006); vec3 N=normalize(vec3((a.g+b.b-1.)*k+(c2.b-.5)*k*.5,1.,(a.b+b.g-1.)*k+(c2.g-.5)*k*.5)); vec3 V=normalize(cameraPosition-vW); float f=.03+.97*pow(1.-clamp(dot(N,V),0.,1.),5.); vec3 R=reflect(-V,N); R.y=abs(R.y)+.01; vec3 c=mix(deep*(.7+.6*a.r),min(textureCube(env,vec3(-R.x,R.y,R.z)).rgb,vec3(3.)),f); c+=vec3(1.6,1.2,.8)*pow(max(dot(R,S),0.),240.)*.8; gl_FragColor=vec4(c,1.);\n${THREE.ShaderChunk.fog_fragment}\n}` })); m.position.y = y; m.renderOrder = -1; return m;
}

/* a tear between universes */
export function rift(r, c0 = '#7a3cff', c1 = '#38d6ff') {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: clock, uN: { value: noiseTex }, a: { value: C(c0) }, b: { value: C(c1) }, k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float uT,k; uniform sampler2D uN; uniform vec3 a,b; void main(){ float r=length(u), th=atan(u.y,u.x); float n=texture2D(uN,vec2(th*.32+uT*.03,r*.35-uT*.09)).g, n2=texture2D(uN,u*.7+vec2(uT*.02,0.)).b; float e=.80+(n-.5)*.26; float edge=exp(-pow((r-e)*13.,2.)); float in_=smoothstep(e+.02,e-.06,r); float sw=texture2D(uN,vec2(th*.48+log(r+.05)*.9-uT*.05,log(r+.05)*.6)).r;
      vec3 c=mix(vec3(.008,.004,.03),a*.55,smoothstep(.45,.85,sw)); c+=b*pow(smoothstep(.55,.9,sw*n2*1.9),2.)*.8; c+=step(.80,texture2D(uN,u*3.1).a)*step(.70,n2)*vec3(1.2); c=c*in_+mix(a,b,n2)*edge*1.7; float al=clamp(in_*.96+edge,0.,1.)*k*smoothstep(1.,.93,r); gl_FragColor=vec4(c,al); }` })); m.scale.setScalar(r); m.renderOrder = 4; return m;
}

/* walls are upright boxes in a grid, so a city of a thousand buildings stays quick to test */
export class Walls {
  constructor(cell = 45) { this.c = cell; this.g = new Map(); this.floor = () => 0; }
  key(i, j) { return i * 4096 + j; }
  add(x, z, w, d, y0, y1) { const b = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1 }, c = this.c; for (let i = Math.floor((b.x0 - 2) / c); i <= Math.floor((b.x1 + 2) / c); i++) for (let j = Math.floor((b.z0 - 2) / c); j <= Math.floor((b.z1 + 2) / c); j++) { const k = this.key(i, j); (this.g.get(k) || this.g.set(k, []).get(k)).push(b); } return b; }
  near(x, z) { return this.g.get(this.key(Math.floor(x / this.c), Math.floor(z / this.c))) || []; }
  inside(p, m = 0) { for (const b of this.near(p.x, p.z)) if (p.x > b.x0 - m && p.x < b.x1 + m && p.z > b.z0 - m && p.z < b.z1 + m && p.y < b.y1 + m && p.y > b.y0 - m) return b; return p.y < this.floor(p.x, p.z) ? 1 : null; }
  top(x, z) { let y = this.floor(x, z); for (const b of this.near(x, z)) if (x > b.x0 - 1 && x < b.x1 + 1 && z > b.z0 - 1 && z < b.z1 + 1) y = Math.max(y, b.y1); return y; }
  collide(p, vel, rad = 1) {
    let ground = null, hit = 0; const fl = this.floor(p.x, p.z); if (p.y < fl + 30) ground = fl; if (p.y <= fl) { p.y = fl; if (vel.y < 0) { hit = -vel.y; vel.y = 0; } }
    for (const b of this.near(p.x, p.z)) { if (p.x < b.x0 - rad || p.x > b.x1 + rad || p.z < b.z0 - rad || p.z > b.z1 + rad || p.y < b.y0 - 2.6) continue;
      if (p.y >= b.y1 - .02) { if (p.y < b.y1 + 30) ground = Math.max(ground ?? -1e9, b.y1); continue; }
      const up = b.y1 - p.y, dx0 = p.x - b.x0 + rad, dx1 = b.x1 + rad - p.x, dz0 = p.z - b.z0 + rad, dz1 = b.z1 + rad - p.z, dn = p.y + 2.6 - b.y0, s = Math.min(dx0, dx1, dz0, dz1);
      if (up < s + 1.2 && vel.y <= 6) { p.y = b.y1; if (vel.y < 0) { hit = Math.max(hit, -vel.y); vel.y = 0; } ground = p.y; continue; } if (dn < s) { p.y = b.y0 - 2.6; if (vel.y > 0) { hit = Math.max(hit, vel.y); vel.y *= -.2; } continue; }
      const ax = s === dx0 || s === dx1 ? 'x' : 'z', sg = s === dx0 || s === dz0 ? -1 : 1; p[ax] += sg * s; const vn = vel[ax] * sg; if (vn < 0) { hit = Math.max(hit, -vn); vel[ax] -= vn * sg * 1.2; } }
    return { ground, hit };
  }
  clip(from, to) { for (let i = 1; i <= 7; i++) { const k = i / 7, q = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z: from.z + (to.z - from.z) * k }; if (this.inside(q, .5)) { const s = Math.max(.08, (i - 1.2) / 7); to.lerpVectors(from, to, s); return; } } }
}

export const PLACES = { city: { name: 'New York, Universe 7', build: buildCity }, asgard: { name: 'Asgard', build: buildAsgard }, reef: { name: 'The Sunken City', build: buildReef } };
export function makeRealms(G, renderer, Q, kids) {
  const { scene, W } = G, made = {}, home = { bg: scene.background, env: scene.environment, fog: scene.fog.density, fogC: scene.fog.color.clone() }, L = scene.children.filter(o => o.isLight), base = L.map(l => [l, l.color.clone(), l.groundColor?.clone(), l.intensity]);
  const hemi = L.find(l => l.isHemisphereLight), fill = L.find(l => l.isDirectionalLight && l !== W.sun); let away = null;
  const R = { cur: null, id: 'isles', walls: null,
    enter(id) { if (R.id === id) return; if (R.cur) R.cur.root.visible = false; if (id === 'isles') { R.cur = R.walls = null; R.id = id; away?.forEach(k => k.visible = true); away = null; scene.background = home.bg; scene.environment = home.env; scene.fog.density = home.fog; scene.fog.color.copy(home.fogC); base.forEach(([l, c, g, i]) => { l.color.copy(c); if (g) l.groundColor.copy(g); l.intensity = i; }); return; }
      if (!away) { away = [...kids, ...(W.frogs || []), ...(W.protons || []), ...(W.finn ? [W.finn] : [])].filter(k => k.visible && !k.isLight && k !== W.sun.target); away.forEach(k => k.visible = false); }
      let r = made[id]; if (!r) { r = made[id] = PLACES[id].build(renderer, Q); scene.add(r.root); } r.root.visible = true; R.cur = r; R.walls = r.walls; R.id = id; scene.background = r.sky.bg; scene.environment = r.sky.env; scene.fog.color.copy(r.fog); scene.fog.density = r.fogD; W.sun.color.set(r.sunC); W.sun.intensity = r.sunI; hemi.color.set(r.hemi[0]); hemi.groundColor.set(r.hemi[1]); hemi.intensity = r.hemi[2]; fill.intensity = r.fill || .25; fill.color.set(r.fillC || '#8fb0e0'); },
    dusk(on) { const r = R.cur; if (!r) return; if (on && !r.dark) r.dark = bakeSky(renderer, Q.skySize, { sun: r.sun, zen: [.03, .03, .14], mid: [.16, .12, .34], hor: [.95, .42, .40], sunC: [2.0, 1.0, .7], cl0: [.16, .12, .28], cl1: [1.0, .52, .55], cover: .54, stars: 1, aur: 1.1 }); const s = on ? r.dark : r.sky; scene.background = s.bg; scene.environment = s.env; W.sun.intensity = r.sunI * (on ? .72 : 1); scene.fog.color.copy(r.fog); if (on) scene.fog.color.multiply(C('#a88fd8')); },
    tick(t, dt, pos, cam) { const r = R.cur; W.sun.target.position.copy(pos); W.sun.position.copy(pos).addScaledVector(r.sun, 260); r.tick(t, dt, pos, cam); } };
  return R;
}
