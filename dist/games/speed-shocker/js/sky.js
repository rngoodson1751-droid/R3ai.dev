// Painted sky: spiral galaxy and nebula in the west, sunset clouds in the east. Baked once to a cube map.
import * as THREE from 'three';
import { V, C, clock, noiseTex, canvasTex, rng, TAU, lerp, clamp, smooth, noise, fbm } from './util.js';

export const SUN = V(.78, .30, .38).normalize();

const skyFrag = `
varying vec3 vD;
float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ float s=0.,a=.5; for(int i=0;i<7;i++){ s+=a*n(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
void main(){
  vec3 d=normalize(vD); float w1=fb(d*2.+4.);
  float e=smoothstep(-.55,.8,d.x+(w1-.5)*.6), y=d.y;
  vec3 night=mix(vec3(.075,.05,.30),vec3(.012,.008,.075),smoothstep(-.05,.65,y));
  night=mix(vec3(.10,.10,.42),night,smoothstep(-.15,.25,y));
  vec3 day=mix(vec3(.88,.34,.28),vec3(.46,.17,.50),smoothstep(-.02,.24,y)); day=mix(day,vec3(.09,.07,.38),smoothstep(.16,.62,y));
  vec3 c=mix(night,day,e);
  // nebula ribbons
  vec3 q=d*2.4+vec3(w1*1.6,0.,-w1); float nb=fb(q+7.), nb2=fb(q*1.7+vec3(3.,1.,8.)+nb*1.5);
  float neb=smoothstep(.46,.82,nb)*(1.-e*.75);
  c+=neb*mix(vec3(.42,.07,.62),vec3(.05,.36,.62),smoothstep(.35,.65,nb2))*1.15;
  c+=pow(smoothstep(.5,.85,nb2),2.)*vec3(.85,.22,.62)*.7*(1.-e*.6);
  c*=1.-.45*smoothstep(.55,.75,fb(q*2.2+20.))*(1.-e);
  // cumulus banks near the sunset horizon
  vec3 cp=vec3(d.x,d.y*2.6,d.z)*3.2; float cl=fb(cp+fb(cp*1.6)*.9), lit=fb(cp+vec3(.22,.35,.1)+fb(cp*1.6+.2)*.9);
  float band=smoothstep(.50,.02,abs(y-.08))*smoothstep(.1,.75,e);
  float ca=smoothstep(.50,.66,cl)*band; vec3 cc=mix(vec3(.50,.25,.62),vec3(1.35,.62,.48),smoothstep(-.10,.14,cl-lit+.03));
  c=mix(c,cc,ca*.9);
  // sun
  float s=max(dot(d,normalize(vec3(.82,.10,.30))),0.); c+=vec3(1.3,.5,.2)*pow(s,22.)*.5+vec3(2.6,1.6,.8)*pow(s,420.)*2.2;
  c=mix(c,mix(vec3(.10,.07,.36),vec3(.62,.24,.36),e),smoothstep(.03,-.12,y));
  gl_FragColor=vec4(c,1.);
}`;

export function makeSky(renderer, scene, Q) {
  // bake
  const bake = new THREE.Scene();
  const box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: skyFrag }));
  bake.add(box);
  const rt = new THREE.WebGLCubeRenderTarget(Q.skySize, { type: THREE.HalfFloatType, generateMipmaps: false });
  new THREE.CubeCamera(.1, 50, rt).update(renderer, bake);
  scene.background = rt.texture;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromCubemap(rt.texture).texture; pm.dispose();
  box.geometry.dispose(); box.material.dispose();

  const root = new THREE.Group(); scene.add(root);
  // bright twinkling stars
  const r = rng(5), N = 2600, P = [], S = [], K = [];
  while (S.length < N) { const v = V(r() * 2 - 1, r() * 1.1 - .08, r() * 2 - 1).normalize(); if (r() < smooth(-.1, .9, v.x) * .96) continue; P.push(v.x * 1800, v.y * 1800, v.z * 1800); S.push(r() ** 9 * 9 + 1.3); const k = C(['#ffffff', '#bfe0ff', '#ffd7f5', '#ffe9b8'][r() * 4 | 0]); K.push(k.r, k.g, k.b); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('sz', new THREE.Float32BufferAttribute(S, 1)); sg.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: clock, uPR: { value: renderer.getPixelRatio() } },
    vertexShader: 'attribute float sz; attribute vec3 color; varying vec3 vC; uniform float uT,uPR; void main(){ float t=.65+.35*sin(uT*(1.+fract(sz*13.7)*2.)+position.x); vC=color*t*2.2; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=sz*uPR*(.8+.3*t); }',
    fragmentShader: 'varying vec3 vC; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p); float a=exp(-r*r*7.)+.35*max(0.,1.-abs(p.x)*9.)*(1.-r)+.35*max(0.,1.-abs(p.y)*9.)*(1.-r); if(r>1.)discard; gl_FragColor=vec4(vC*a,a); }' }));
  stars.frustumCulled = false; root.add(stars);

  // the great spiral galaxy
  const gal = new THREE.Mesh(new THREE.PlaneGeometry(1150, 1150), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: clock, uN: { value: noiseTex } },
    vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; uniform float uT; uniform sampler2D uN;
    void main(){ float r=length(vU); if(r>1.)discard; float a=atan(vU.y,vU.x), t=uT*.018; float sw=a-log(r+.035)*2.6+t;
      vec2 p=mat2(cos(t),sin(t),-sin(t),cos(t))*vU; vec4 n1=texture2D(uN,p*.9), n2=texture2D(uN,p*2.6+n1.r*.12);
      float arm=pow(.5+.5*cos(sw*2.+ (n1.r-.5)*2.4),2.2), arm2=pow(.5+.5*cos(sw*2.+2.4+(n1.g-.5)*2.),5.);
      float f=pow(1.-r,1.35); vec3 c=mix(vec3(.55,.18,1.),vec3(.12,.55,1.1),n1.g)*arm*f*(.35+1.5*n2.g);
      c+=vec3(1.1,.28,.75)*arm2*f*n2.b*1.1; c+=vec3(1.5,1.1,.8)*exp(-r*r*70.)*2.2+vec3(1.,.5,.75)*exp(-r*r*14.)*.75;
      float st=step(.80,texture2D(uN,p*9.).a)*step(.62,texture2D(uN,p*7.3+.4).b); c+=st*arm*f*vec3(1.2,1.2,1.6)*1.6;
      gl_FragColor=vec4(c*1.05,1.); }` }));
  gal.position.set(-1250, 640, -760); gal.lookAt(0, 0, 0); gal.rotateX(-.75); gal.rotateY(.35); root.add(gal);

  // two storybook planets
  for (const [x, y, z, s, a, b, ring] of [[-900, 300, 1100, 105, '#5fd6d0', '#2a3b9a', 0], [250, 620, -1450, 150, '#ffb27a', '#a2408c', 1]]) {
    const pg = new THREE.Group(), pm = new THREE.Mesh(new THREE.SphereGeometry(s, 48, 32), new THREE.ShaderMaterial({ uniforms: { a: { value: C(a) }, b: { value: C(b) }, uN: { value: noiseTex }, L: { value: SUN }, uT: clock },
      vertexShader: 'varying vec3 vN; varying vec2 vU; varying vec3 vW; void main(){ vN=normalize(mat3(modelMatrix)*normal); vU=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform vec3 a,b,L; uniform sampler2D uN; uniform float uT; varying vec3 vN; varying vec2 vU; varying vec3 vW; void main(){ float n=texture2D(uN,vec2(vU.x*2.+uT*.002,vU.y*1.2)).r; float bd=.5+.5*sin(vU.y*34.+n*7.); vec3 c=mix(a,b,bd*.75); float l=smoothstep(-.35,.9,dot(vN,L)); float f=pow(1.-max(dot(vN,normalize(cameraPosition-vW)),0.),2.5); c=c*(.10+l*1.0)+f*a*.8; gl_FragColor=vec4(mix(c,vec3(.10,.08,.36),.22),1.); }` }));
    pg.add(pm);
    if (ring) { const rg = new THREE.Mesh(new THREE.RingGeometry(s * 1.35, s * 2.15, 96, 1), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { s: { value: s } }, vertexShader: 'varying float r; void main(){ r=length(position.xy); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float s; varying float r; void main(){ float k=r/s; float a=(.35+.65*fract(sin(floor(k*26.)*12.9)*43758.))*smoothstep(1.35,1.42,k)*smoothstep(2.15,2.0,k); gl_FragColor=vec4(mix(vec3(1.,.72,.5),vec3(.8,.45,.95),fract(k*3.))*.8,a*.6); }' })); rg.rotation.set(1.25, .35, 0); pg.add(rg); }
    pg.position.set(x, y, z); root.add(pg);
  }

  // sea of clouds far below
  const sea = new THREE.Mesh(new THREE.CircleGeometry(1900, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uT: clock, uN: { value: noiseTex } }, depthWrite: true,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vW; uniform float uT; uniform sampler2D uN;
    float H(vec2 p){ vec2 q=p*.00021+uT*.0004; float a=texture2D(uN,q).r; float b=texture2D(uN,q*2.7+a*.10-uT*.0008).g; float c=texture2D(uN,q*7.1+b*.05).b; return a*.66+b*.27+c*.07; }
    void main(){ vec2 p=vW.xz; float h=H(p); vec3 N=normalize(vec3(h-H(p+vec2(40.,0.)),.05,h-H(p+vec2(0.,40.)))); vec3 L=normalize(vec3(.8,.38,.35)); float l=clamp(dot(N,L)*.75+.25,0.,1.);
      vec3 d=normalize(vW-cameraPosition); float e=smoothstep(-.75,.85,d.x), px=smoothstep(-700.,700.,vW.x);
      vec3 sh=mix(vec3(.05,.035,.26),vec3(.30,.14,.46),px), hi=mix(vec3(.30,.26,.85),vec3(1.0,.46,.46),px);
      vec3 c=mix(sh,hi,smoothstep(.0,1.,l*.62+(h-.42)*1.1)); float dist=length(vW-cameraPosition); vec3 fg=mix(vec3(.10,.07,.36),vec3(.62,.24,.36),e);
      gl_FragColor=vec4(mix(c,fg,1.-exp(-dist*dist*5.5e-7)),1.); }` }));
  sea.position.y = -170; scene.add(sea);

  return { root, sea, update(cam) { root.position.copy(cam.position); sea.position.x = cam.position.x; sea.position.z = cam.position.z; } };
}

// soft billboard clouds between the islands
const puffTex = canvasTex(256, 256, (x, w) => {
  const im = x.createImageData(w, w);
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const u = i / w * 2 - 1, v = j / w * 2 - 1, r = Math.hypot(u, v), n = fbm(i / 38, j / 38, 3, 5), k = (j * w + i) * 4;
    const a = smooth(1, .15, r + (n - .5) * .8) * smooth(1, .6, r), l = clamp(.55 - v * .5 + (n - .5) * .6);
    im.data[k] = im.data[k + 1] = im.data[k + 2] = 255 * l; im.data[k + 3] = 255 * a;
  }
  x.putImageData(im, 0, 0);
}, false);
export function makeClouds(scene, spots, Q) {
  const r = rng(77), I = [];
  for (const [x, y, z, s] of spots) { const n = Q.cloudPuffs; for (let i = 0; i < n; i++) { const a = r() * TAU, d = r() ** .6; I.push([x + Math.cos(a) * d * s * 1.5, y + (r() - .35) * s * .35, z + Math.sin(a) * d * s, s * lerp(1.7, .95, d) * (.8 + r() * .4), r()]); } }
  const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  g.setAttribute('ip', new THREE.InstancedBufferAttribute(new Float32Array(I.flatMap(a => a.slice(0, 4))), 4)); g.setAttribute('ir', new THREE.InstancedBufferAttribute(new Float32Array(I.map(a => a[4])), 1)); g.instanceCount = I.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: puffTex }, uT: clock },
    vertexShader: `attribute vec4 ip; attribute float ir; varying vec2 vU; varying float vX,vA; uniform float uT;
      void main(){ vec3 c=ip.xyz+vec3(sin(uT*.05+ir*6.)*4.,sin(uT*.2+ir*9.)*.8,0.); vX=c.x; vec4 mv=viewMatrix*vec4(c,1.); float a=ir*6.28+sin(uT*.03+ir*5.)*.2; vec2 p=position.xy*ip.w; mv.xy+=p; vU=uv; if(ir>.5)vU.x=1.-vU.x; vA=smoothstep(6.,45.,-mv.z)*smoothstep(1500.,500.,-mv.z); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vU; varying float vX,vA; void main(){ vec4 t=texture2D(map,vU); float e=smoothstep(-350.,300.,vX); vec3 c=mix(mix(vec3(.16,.12,.55),vec3(.52,.24,.60),e),mix(vec3(.55,.55,1.15),vec3(1.15,.6,.56),e),smoothstep(.15,.95,t.r)); gl_FragColor=vec4(c,t.a*.62*vA); if(gl_FragColor.a<.01)discard; }` }));
  m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return m;
}
