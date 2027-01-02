// Speed Shocker's ten systems. The AI, blasters and rockets live in their own files; this one adds the Shock Core,
// Shock Scan, Seekers, Shock Shield, Thunder Fists, the dodge roll, self-repair, target marks and the Suit Lab list.
import * as THREE from 'three';
import { V, C, TAU, PI, clamp, lerp, damp, smooth, glow, clock } from './util.js';
import { sound } from './audio.js';

const a = V(), b = V(), c = V(), $ = s => document.querySelector(s);
export const GADGETS = [['scan', 'Scan', 9], ['seek', 'Seekers', 8], ['shield', 'Shield', 13], ['fists', 'Fists', 16]];
export const TALOS_NAMES = { scan: 'Genius', seek: 'Fins', shield: 'Guardian', fists: 'Titan' };

/* the Suit Lab: name, what it is, how to use it (touch, controller, keyboard), and the part of the suit to look at */
export const SYSTEMS = [
  ['C.L.A.R.U.S.', 'Your suit’s AI. She talks you through every mission and can fly you to the goal.', ['Hold Guide', 'Hold Y', 'Hold E'], 'head'],
  ['Shock Core', 'A lightning bolt of clean power in your chest. It fills up as you free photons, then feeds the Mega Shock.', ['Fill the bar, then Blast', 'Fill the bar, then RT', 'Fill the bar, then click'], 'chest'],
  ['Hero Vision', 'A glowing display inside your helmet with height, power, armor and what is nearby.', ['Tap the eye', 'View button', 'Press V'], 'head'],
  ['Hand Blasters', 'Bolts of light from both palms. They find their own way to the target.', ['Hold Blast', 'Hold RT', 'Hold the mouse button'], 'hands'],
  ['Rocket Boots', 'Fly, hover, boost, or spin out of the way with a dodge roll.', ['Tap Boost twice to roll', 'LB to roll', 'Press Q to roll'], 'feet'],
  ['Smart Plates', 'Armor that builds itself around you, one plate at a time. It can grow a pair of giant Thunder Fists.', ['Tap Fists', 'D-pad right', 'Press 4'], 'fists'],
  ['Shock Shield', 'A bubble of energy that bounces boulders back. If one gets too close, it switches on by itself.', ['Tap Shield', 'D-pad down', 'Press 3'], 'shield'],
  ['Shock Scan', 'A wave that spots friends, photons and Gloomies, even behind an island.', ['Tap Scan', 'D-pad up', 'Press 1'], 'scan'],
  ['Seekers', 'Eight sparks that race out and chase eight different targets.', ['Tap Seekers', 'D-pad left', 'Press 2'], 'back'],
  ['Self-Check', 'The suit tests itself all the time and mends its own dents while you fly.', ['Always on', 'Always on', 'Always on'], 'body'],
];

export const TALOS_SYSTEMS = [
  ['C.L.A.R.U.S.', 'She plans, she warns, she jokes. She rides along in Talos and in Speed Shocker at the same time.', ['Hold Guide', 'Hold Y', 'Hold E'], 'head'],
  ['Trinity Core', 'Three lights, three jobs: moving, protecting and fighting. When it is full it fires the Trinity Beam.', ['Fill the bar, then Blast', 'Fill the bar, then RT', 'Fill the bar, then click'], 'chest'],
  ['Hero Vision', 'A glowing display inside the helmet with height, power, armor and what is nearby.', ['Tap the eye', 'View button', 'Press V'], 'head'],
  ['Palm Repulsors', 'Bolts of light from both palms. They find their own way to the target.', ['Hold Blast', 'Hold RT', 'Hold the mouse button'], 'hands'],
  ['Vector Fins', 'Six blades that fold away on the ground, spread to hover and sweep back for speed.', ['Tap Boost twice to roll', 'LB to roll', 'Press Q to roll'], 'fins'],
  ['Titan Mode', 'The armor flows outward until Talos towers over everything, with fists to match.', ['Tap Titan', 'D-pad right', 'Press 4'], 'titan'],
  ['Guardian Dome', 'The fins open into a canopy and a big dome of light. Stay close and it covers your teammate too.', ['Tap Guardian', 'D-pad down', 'Press 3'], 'dome'],
  ['Genius Mode', 'The world slows down while Talos thinks. A line of light shows the way he has worked out.', ['Tap Genius', 'D-pad up', 'Press 1'], 'scan'],
  ['Fin Blades', 'All six fins fly off, strike up to three targets each, then come home and click back on.', ['Tap Fins', 'D-pad left', 'Press 2'], 'fins'],
  ['Self-Repair', 'Living metal. Dents close by themselves while you fly.', ['Always on', 'Always on', 'Always on'], 'body'],
];

export class Gadgets {
  constructor(G, Q) {
    this.G = G; const { scene } = G; this.cd = {}; this.on = { shield: 0, fists: 0, scan: 0 }; this.armor = 100; this.fix = 0; this.said = {}; this.rollT = 0; this.near = [];
    // shield: a honeycomb bubble
    this.sh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: clock, k: { value: 0 }, hit: { value: 0 }, hd: { value: V(0, 0, 1) } },
      vertexShader: 'varying vec3 vP,vN,vV; void main(){ vP=position; vN=normalMatrix*normal; vec4 m=modelViewMatrix*vec4(position,1.); vV=-m.xyz; gl_Position=projectionMatrix*m; }',
      fragmentShader: `varying vec3 vP,vN,vV; uniform float uT,k,hit; uniform vec3 hd;
      float hex(vec2 p){ p.x*=1.1547; p.y+=mod(floor(p.x),2.)*.5; p=abs(mod(p,1.)-.5); return abs(max(p.x*1.5+p.y,p.y*2.)-1.); }
      void main(){ vec3 P=normalize(vP); float f=1.-clamp(abs(dot(normalize(vN),normalize(vV))),0.,1.); vec2 q=vec2(atan(P.x,P.z)*2.6,P.y*4.6); float h=smoothstep(.12,.0,hex(q)); float w=.5+.5*sin(P.y*7.-uT*4.); float r=pow(f,2.2); float s=hit*exp(-pow((acos(clamp(dot(P,hd),-1.,1.))-(1.-hit)*2.6)*4.,2.));
        vec3 col=mix(vec3(.12,.55,1.6),vec3(1.6,1.05,.2),clamp(s*1.4,0.,1.)); float al=(h*(.16+.30*w*r+.35*r)+r*.55+s*.8)*k*smoothstep(1.,4.,1./gl_FragCoord.w); gl_FragColor=vec4(min(col*al,vec3(1.6)),al); }` })); this.sh.visible = false; this.sh.renderOrder = 6; scene.add(this.sh);
    // scan: a thin ring of light rolling outward
    this.sc = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec3 p,n,v; void main(){ p=position; n=normalMatrix*normal; vec4 m=modelViewMatrix*vec4(position,1.); v=-m.xyz; gl_Position=projectionMatrix*m; }', fragmentShader: 'varying vec3 p,n,v; uniform float k; void main(){ vec3 P=normalize(p); float g=smoothstep(.93,1.,abs(sin(P.y*26.)))+smoothstep(.96,1.,abs(sin(atan(P.x,P.z)*14.)))*.6; float band=exp(-pow(P.y*3.2,2.)); float a=(g*.42+band*.26)*(1.-k)*(1.-k)*smoothstep(3.,30.,1./gl_FragCoord.w); gl_FragColor=vec4(vec3(.25,1.1,1.5)*a,a); }' })); this.sc.visible = false; this.sc.renderOrder = 6; scene.add(this.sc); this.scT = 9;
    // seekers
    const bolt = new THREE.OctahedronGeometry(.3, 0); bolt.scale(.7, .7, 1.9); this.sk = [...Array(8)].map((_, i) => { const m = new THREE.Mesh(bolt, new THREE.MeshBasicMaterial({ color: i % 2 ? new THREE.Color(3.4, 2.2, .4) : new THREE.Color(.5, 2, 4), fog: false })); m.visible = false; m.v = V(); m.t = 0; m.i = i; scene.add(m); return m; });
    this.fn = [];
    // marks around things worth seeing
    const box = $('#marks'); this.mk = [...Array(Q.marks)].map(() => { const e = document.createElement('div'), s = document.createElement('span'); e.append(s); e.hidden = true; box.append(e); return e; });
  }
  say(k, t, n = 2) { const s = this.said[k] ||= { n: 0, t: -99 }; if (s.n >= n && this.G.t - s.t < 60) return; s.n++; s.t = this.G.t; if (!this.G.hud.busy) this.G.hud.say('clarus', t); }
  get set() { return this.G.suit().talos ? this.fn : this.sk; }
  finsReady(suit) { if (this.fn.of === suit) return; this.fn.forEach(m => this.G.scene.remove(m)); this.fn = [...Array(6)].map((_, i) => { const m = suit.loose(); m.v = V(); m.t = 0; m.i = i; m.fin = 1; m.visible = false; this.G.scene.add(m); return m; }); this.fn.of = suit; }
  useTalos(k) {
    const G = this.G, { fx, hud } = G, suit = G.suit();
    if (k === 'scan') { this.on.scan = 9; this.scT = 0; this.sc.position.copy(G.pos); this.genius = 5; sound.scan(); hud.toast('Genius Mode'); this.say('genius', 'Genius Mode. Take your time. The world can wait, and frankly it should.'); }
    if (k === 'seek') { this.finsReady(suit); const T = [...G.bl.targets()].filter(o => G.bl.center(o, a).distanceTo(G.pos) < 170).sort((p, q) => p.position.distanceTo(G.pos) - q.position.distanceTo(G.pos)); this.launch(T); this.say('fins', T.length ? 'Fins away. They do come back. Unlike your left socks.' : 'No targets. But it does look splendid, so I shall allow it.'); }
    if (k === 'shield') { this.on.shield = 8; suit.guard = 8; sound.shieldUp(); this.say('guard', 'Guardian dome up. Room for two in here. Three, if nobody brings snacks.'); }
    if (k === 'fists') { this.on.fists = 12; sound.plates(); fx.zap(1); suit.fistsOn(true); G.kick(.5); fx.ring(G.pos, 16, '#5fe6ff', .6, G.cam.position); hud.toast('Titan Mode!'); this.say('titan', 'Titan Mode. Please mind your enormous head.'); }
  }
  ready(k) { return !(this.cd[k] > 0); }
  use(k) {
    const G = this.G, { fx, hud } = G; if (!this.ready(k)) { sound.tick(); return false; } this.cd[k] = GADGETS.find(g => g[0] === k)[2]; if (G.suit().talos) { this.useTalos(k); return true; }
    if (k === 'scan') { this.on.scan = 9; this.scT = 0; this.sc.position.copy(G.pos); sound.scan(); this.say('scan', 'Scanning. Everything worth knowing about is now marked. You are welcome.'); }
    if (k === 'seek') { const T = [...G.bl.targets()].filter(o => G.bl.center(o, a).distanceTo(G.pos) < 170).sort((p, q) => p.position.distanceTo(G.pos) - q.position.distanceTo(G.pos)); this.launch(T); this.say('seek', T.length ? 'Seekers away. They never miss. It is a family trait.' : 'Nothing to chase just now, so do enjoy the very expensive fireworks.'); }
    if (k === 'shield') { this.on.shield = 7; sound.shieldUp(); this.say('shield', 'Shock Shield up. Nothing gets through. Not even homework.'); }
    if (k === 'fists') { this.on.fists = 10; sound.plates(); fx.zap(1); G.suit().fistsOn(true); hud.toast('Thunder Fists!'); this.say('fists', 'Smart Plates, forming Thunder Fists. Do be careful with the furniture.'); }
    return true;
  }
  launch(T) { const G = this.G, S = G.suit(); if (S.talos) this.finsReady(S); this.set.forEach((m, i) => { if (m.fin) { m.hits = m.back = 0; S.finOut[i] = 9; S.fins[i]?.getWorldPosition(m.position); } m.visible = true; m.t = m.fin ? 6 : 3.4; m.wait = i * .07; m.o = T.length ? T[i % T.length] : null; m.end = null; }); sound.seekers(); G.kick(.2); }
  roll(dir) { const G = this.G; if (this.rollT > 0) return; this.rollT = .75; G.roll = -dir * TAU; c.set(-Math.cos(G.C.yaw), 0, Math.sin(G.C.yaw)); G.vel.addScaledVector(c, dir * 46); sound.dash(); G.fx.ring(G.pos, 7, '#6fd0ff', .4, G.cam.position); }
  get safe() { return this.on.shield > 0 || this.rollT > .1; }
  shieldHit(from) { const u = this.sh.material.uniforms; u.hit.value = 1; u.hd.value.copy(from).sub(this.sh.position).normalize(); sound.shieldHit(); }
  bump(n) { this.G.sass?.hit(); if (this.on.shield > 0) return; this.armor = Math.max(20, this.armor - n); }

  update(dt, inp, take, suit, seen) {
    const G = this.G, { fx } = G; for (const k in this.cd) this.cd[k] -= dt; for (const k in this.on) this.on[k] -= dt; this.rollT -= dt;
    for (const [k] of GADGETS) if (take(k)) this.use(k);
    if (take('roll')) this.roll(Math.abs(inp.mx) > .2 ? Math.sign(inp.mx) : (this.side = -(this.side || 1)));
    const dad = suit.talos; this.genius = Math.max(0, (this.genius || 0) - dt); if (this.genius > 0 && G.hasTarget) for (let i = 0; i < 2; i++) { const l = Math.min(150, a.copy(G.target).sub(G.pos).length()), n = (((G.t * 1.3 + i * .5) % 1) * 14 | 0) / 14; a.normalize().multiplyScalar(6 + l * n).add(G.pos); a.y += 1.2 + Math.sin(n * PI) * l * .08; fx.emit(a, b.set(0, 0, 0), C('#5fe6ff'), 1.1, .7); }
    // the shield watches for boulders by itself
    if (this.on.shield <= 0) for (const r of G.rocks || []) if (r.t > 0 && r.position.distanceTo(G.pos) < 17 && a.copy(G.pos).sub(r.position).dot(r.v) > 0 && this.ready('shield') && !(G.dash > 0)) { this.use('shield'); this.on.shield = 2.5; suit.guard = 2.5; break; }
    if (this.on.shield > 0) for (const r of G.rocks || []) if (r.t > 0 && !r.back && r.position.distanceTo(G.pos) < (dad ? 9 : 6.5)) { r.back = 1; this.shieldHit(r.position); r.v.multiplyScalar(-1.5); r.v.y += 8; r.t = 2; fx.burst(r.position, 30, ['#6fd0ff', '#ffd24a'], 15, .7, .7, 2); G.hud.toast('Bounced it back!'); G.bl.charge(.06); }
    if (this.on.shield > 0) for (const g of G.bl.gl) if (!g.dead && g.position.distanceTo(G.pos) < g.r + (dad ? 5.6 : 3.6)) { this.shieldHit(g.position); G.bl.pop(g, a.copy(g.position).sub(G.pos).normalize()); }
    this.look(dt, suit, seen);
    // seekers fan out behind the shoulders, then hunt
    for (const m of this.set) { if (m.t <= 0) continue; m.wait -= dt; const an = m.i / this.set.length * TAU; if (m.wait > 0) { m.position.copy(G.pos).add(a.set(Math.cos(an) * 1.6, 2 + Math.sin(an) * 1.2, 0)); m.v.copy(G.vel).add(a.set(Math.cos(an) * 26, 16 + Math.sin(an) * 14, Math.sin(an * 2) * 18)); continue; }
      m.t -= dt; if (m.back || (m.fin && (m.t < 1.6 || !m.o && m.t < 4.4))) { m.back = 1; a.copy(G.pos).setY(G.pos.y + 2).sub(m.position); const l = a.length(); m.v.lerp(a.normalize().multiplyScalar(110 + G.speed), 1 - Math.exp(-9 * dt)); m.position.addScaledVector(m.v, dt); m.lookAt(b.copy(m.position).add(m.v)); if (l < 5 || m.t < .1) { m.t = 0; m.visible = false; suit.finOut[m.i] = 0; sound.tick(); fx.burst(suit.root.position, 6, ['#5fe6ff'], 6, .4, .4, 0); } continue; } const gone = m.o && (m.o.dead || m.o.broken || m.o.gone || m.o.t <= 0); if (gone) m.o = G.bl.pick(m.position, a.copy(m.v).normalize());
      if (m.o) { G.bl.center(m.o, a).sub(m.position); const l = a.length(); b.crossVectors(a, m.v).normalize().multiplyScalar(Math.sin(G.t * 9 + m.i) * 22); m.v.lerp(a.normalize().multiplyScalar(88).add(b), 1 - Math.exp(-5.5 * dt)); if (l < (m.o.r || 2) + 88 * dt) { fx.burst(m.position, 24, ['#ffd24a', '#6fd0ff', '#ff8af0'], 14, .7, .6, 0); G.bl.hit(m.o, 3, a); if (m.fin) { m.hits++; m.v.multiplyScalar(.6).add(b.set((Math.random() - .5) * 60, 30, (Math.random() - .5) * 60)); m.back = m.hits > 2 ? 1 : 0; } else m.t = 0; } } else m.v.addScaledVector(a.set(Math.sin(G.t * 7 + m.i) * 40, 12, Math.cos(G.t * 7 + m.i) * 40), dt);
      m.position.addScaledVector(m.v, dt); m.lookAt(a.copy(m.position).add(m.v)); fx.emit(m.position, a.copy(m.v).multiplyScalar(.1), C(m.fin ? '#5fe6ff' : m.i % 2 ? '#ffc93a' : '#5fc8ff'), .8, .5); if (m.t <= 0) { if (m.fin) suit.finOut[m.i] = 0; else if (!m.o) fx.burst(m.position, 40, [['#ff3a6a', '#3aa0ff', '#4aff7a', '#ffd23a'][m.i % 4], '#ffffff'], 20, .9, 1.2, 5); m.visible = false; } }
    // self-check: dents mend themselves
    if (this.armor < 62 && this.fix <= 0) { this.fix = 3; this.say('fix', 'A few dents. I had just polished that. Repairing it as we fly.', 1); sound.plates(); }
    if (this.fix > 0) { this.fix -= dt; this.armor = Math.min(100, this.armor + dt * 26); if (Math.random() < dt * 26) { a.copy(suit.root.position).add(b.set(Math.random() - .5, Math.random() * 2 - 1, Math.random() - .5)); fx.emit(a, b.multiplyScalar(5), C('#7bffb0'), .32, .5, 5); } }
    this.core = G.bl.power; this.marks(dt, seen); this.tiles();
  }
  // everything that is only for show, shared with the Suit Lab
  look(dt, suit, seen = true) {
    const R = suit.root, u = this.sh.material.uniforms; u.k.value = damp(u.k.value, this.on.shield > 0 ? (this.on.shield < 1.2 ? .55 + .45 * Math.sin(this.G.t * 24) : 1) : 0, 9, dt); u.hit.value = Math.max(0, u.hit.value - dt * 1.7); this.sh.visible = u.k.value > .02; this.sh.position.copy(R.position); this.sh.scale.setScalar((seen ? 2.7 * (.6 + .4 * u.k.value) : 3.4) * (suit.talos ? 1.9 : 1));
    this.scT += dt / 1.5; this.sc.visible = this.scT < 1; if (this.sc.visible) { this.sc.scale.setScalar(4 + this.scT * (this.scR || 190)); this.sc.material.uniforms.k.value = this.scT; }
    if (suit.fistK > 0 && this.on.fists <= 0) suit.fistsOn(false); suit.power(this.G.bl.power, this.G.t);
  }
  list() { const G = this.G, L = [], add = (o, n, c, y = 0) => { const d = o.position.distanceTo(G.pos); L.push([o, n, c, d, y]); }; for (const g of G.bl.gl) if (!g.dead) add(g, 'Gloomy', 'bad'); for (const o of G.breakables) if (!o.broken) add(o, 'Gloom crystal', 'bad', o.r * .4); for (const o of G.bosses || []) if (!o.gone) !o.lock && add(o, o.label || (o.r > 5 ? 'Gloom King' : 'Shield gem'), 'bad'); for (const o of G.rocks || []) if (o.t > 0) add(o, 'Boulder', 'bad'); for (const p of G.W.photons) if (p.visible) add(p, 'Photon', 'good'); if (G.R.id === 'isles') for (const [k, n] of Object.entries(G.names)) if (G.W.npc[k]) add(G.W.npc[k], n, 'pal', 2); return L.filter(q => q[3] < 260).sort((p, q) => (p[2] === 'bad' ? 0 : 60) + p[3] - (q[2] === 'bad' ? 0 : 60) - q[3]); }
  marks(dt, seen) {      // scan marks everything nearby; Hero Vision keeps the close threats marked all the time
    const G = this.G, on = this.on.scan > 0; let L = []; if (on || !seen) { L = this.list(); this.near = L; if (!on) L = L.filter(q => q[3] < 130 && q[2] !== 'pal'); } let n = 0; const w = innerWidth, h = innerHeight;
    for (const [o, name, cls, d, y] of L) { if (n >= this.mk.length) break; a.copy(o.position); a.y += y; a.project(G.cam); if (a.z > 1 || Math.abs(a.x) > .96 || Math.abs(a.y) > .9) continue; if (on && this.scT < 1 && d > this.scT * 190) continue; const e = this.mk[n++], s = clamp(1500 / d, 26, 120); e.hidden = false; e.className = cls; e.style.transform = `translate(${(a.x * .5 + .5) * w - s / 2}px,${(-a.y * .5 + .5) * h - s / 2}px)`; e.style.width = e.style.height = s + 'px'; const t = `${name} ${Math.round(d)} m`; if (e.t !== t) e.firstChild.textContent = e.t = t; }
    for (; n < this.mk.length; n++) this.mk[n].hidden = true;
    if (!seen) { const v = [Math.round(G.pos.y + 170), Math.round(G.bl.power * 100), Math.round(this.armor), this.near.filter(q => q[2] === 'bad' && q[3] < 130).length]; const t = v.join(); if (t !== this.dt) { this.dt = t; ['alt', 'core', 'arm', 'tgt'].forEach((k, i) => { $('#d-' + k).textContent = v[i] + ['  m', '%', '%', ''][i].trim().replace('m', ' m'); }); $('#d-fix').textContent = this.fix > 0 ? 'Repairing' : 'All ten systems good'; } const deg = ((G.C.yaw * -180 / PI + 180) % 360 + 360) % 360; $('#compass i').style.transform = `translateX(${-deg * 2}px)`; }
  }
  tiles() { for (const e of document.querySelectorAll('[data-gad]')) { const k = e.dataset.gad, c = Math.max(0, this.cd[k] || 0) / GADGETS.find(g => g[0] === k)[2], q = Math.ceil(c * 40); if (e.q !== q) { e.q = q; e.style.setProperty('--c', q / 40); e.classList.toggle('wait', q > 0); } e.classList.toggle('live', this.on[k] > 0); } }
}
