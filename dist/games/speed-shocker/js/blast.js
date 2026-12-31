// Hand blasters, the Mega Shock beam, and the Gloomies: grumpy crystal puffs with a photon trapped inside.
import * as THREE from 'three';
import { V, C, TAU, PI, clamp, lerp, damp, smooth, glow, clock, noiseTex } from './util.js';
import { gloomy, gloomKing, photon } from './props.js';
import { sound } from './audio.js';

const DOWN = V(0, -1, 0), a = V(), b = V(), d = V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), s1 = V();
const COLS = ['#5fd0ff', '#ffd24a', '#ffffff'];

export class Blasters {
  constructor(G, Q) {
    this.G = G; const { scene } = G; this.power = G.save.power || 0; this.fire = 0; this.cd = 0; this.side = 0; this.mega = 0; this.aim = 0;
    const N = this.N = 36; this.im = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.2, 3, 4, 10).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 2.4, 4.6), fog: false }), N); this.im.frustumCulled = false; scene.add(this.im);
    this.bolts = Array.from({ length: N }, () => ({ t: 0, p: V(), v: V() })); for (let i = 0; i < N; i++) this.im.setMatrixAt(i, m4.makeScale(0, 0, 0));
    this.palm = [0, 1].map(() => { const g = glow('#6fd8ff', 1.7, 0); scene.add(g); return g; });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, .5, 0).rotateX(PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: clock, uN: { value: noiseTex }, k: { value: 0 } },
      vertexShader: 'varying vec2 u; varying vec3 n,v; void main(){ u=uv; n=normalMatrix*normal; vec4 m=modelViewMatrix*vec4(position,1.); v=-m.xyz; vec3 ax=normalize((modelViewMatrix*vec4(0.,0.,1.,0.)).xyz); v-=ax*dot(v,ax); gl_Position=projectionMatrix*m; }',
      fragmentShader: 'varying vec2 u; varying vec3 n,v; uniform float uT,k; uniform sampler2D uN; void main(){ float f=clamp(abs(dot(normalize(n),normalize(v))),0.,1.); float w=texture2D(uN,vec2(u.x*2.,u.y*3.+uT*5.)).g; float e=smoothstep(.35,.7,w); vec3 c=mix(vec3(.04,.32,1.7),vec3(1.7,.95,.12),e*.75); c=mix(c,vec3(.5,1.1,1.9),pow(f,8.)*.5); float a=pow(f,1.3)*k*(.6+.4*e)*smoothstep(3.,14.,1./gl_FragCoord.w)*.8; gl_FragColor=vec4(c*a,a); }' }));
    this.beam.visible = false; this.beam.frustumCulled = false; this.beam.renderOrder = 7; scene.add(this.beam); this.tri = [0, 1].map(() => { const m = this.beam.clone(); m.frustumCulled = false; scene.add(m); return m; });
    this.gl = []; this.loose = []; this.max = Q.gloomies; this.spawnT = 2; this.pops = 0;
  }
  charge(n) { const o = this.power; this.power = clamp(this.power + n); if (o < 1 && this.power >= 1) { this.G.hud.toast(this.G.suit().talos ? 'Trinity Beam ready!' : 'Mega Shock ready!'); sound.ready(); } }

  /* ---- Gloomies ---- */
  spawn(p, o = {}) { const g = gloomy(); g.position.copy(p); g.scale.setScalar(.01); g.s = o.s || 1.25; g.hp = 2; g.r = 2.6 * g.s; g.ph = Math.random() * 9; g.home = p.clone(); g.v = V(); g.keep = o.keep; g.gloomy = 1; this.G.scene.add(g); this.gl.push(g); return g; }
  clear() { this.gl.forEach(g => this.G.scene.remove(g)); this.gl.length = 0; }
  pop(g, dir) {
    if (g.dead) return; g.dead = 1; const { fx, scene } = this.G; scene.remove(g); this.pops++; fx.shatter(g.position, 9, dir || d.set(0, 1, 0), 15, .7); fx.burst(g.position, 46, ['#ff3ad0', '#b04aff', '#ffd24a'], 17, .8, 1, 5); fx.ring(g.position, 9, '#ffb0f4', .5, this.G.cam.position); sound.pop();
    const p = photon(2.2); p.position.copy(g.position); p.t = 0; scene.add(p); this.loose.push(p);      // the freed photon does a happy loop, then joins you
  }
  hit(o, n, dir) {      // damage anything shootable; returns true if it counted
    if (o.gloomy) { o.hp -= n; o.flash = 1; if (o.hp <= 0) this.pop(o, dir); else o.v.addScaledVector(dir, 16); return true; }
    if (o.rock) { o.t = 0; this.G.fx.shatter(o.position, 12, dir, 16, 1.1); sound.smash(); this.charge(.05); return true; }
    if (o.bubble) { o.popBubble(); return true; }
    if (o.boss) return o.onHit(n, dir);
    if (this.G.breakCd > 0) return false; o.hp = (o.hp ?? 6) - n; if (o.hp <= 0) this.G.breakIt(o, dir); return true;
  }
  *targets() { const G = this.G; for (const g of this.gl) if (!g.dead) yield g; for (const o of G.breakables) if (!o.broken) yield o; for (const o of G.rocks || []) if (o.t > 0) yield o; for (const o of G.bosses || []) if (!o.gone) yield o; }
  center(o, v) { v.copy(o.position); if (!o.gloomy && !o.rock && !o.boss && !o.bubble) v.y += o.r * .4; return v; }
  pick(from, f) { let best = null, bs = -1; for (const o of this.targets()) { this.center(o, a).sub(from); const l = a.length(); if (l > 130) continue; const c = a.normalize().dot(f); if (c < .72) continue; const s = c * 2 - l / 130 + (o.gloomy ? .1 : 0); if (s > bs) { bs = s; best = o; } } if (!best && this.G.R.id === 'isles') for (const o of this.G.W.bubbles) { if (o.gone > 0) continue; a.copy(o.position).sub(from); const l = a.length(); if (l < 85 && a.normalize().dot(f) > .95) { best = o; break; } } return best; }

  // called after the suit is posed, so the arms can be turned toward the target
  update(dt, held, f, suit, seen) {
    const G = this.G, { fx } = G, from = b.copy(G.pos); from.y += 1.4; this.cd -= dt; const edge = held && !this.was; this.was = held;
    const tgt = held || this.mega > 0 ? this.pick(from, f) : null; if (tgt) this.center(tgt, d).sub(from).normalize(); else d.copy(f); if (!this.dir) this.dir = d.clone(); this.dir.lerp(d, 1 - Math.exp(-16 * dt)).normalize();
    if (edge && this.power >= 1 && this.mega <= 0) { const mt = G.net?.on && G.net.mate?.close; this.mega = mt ? 3.8 : 2.4; this.power = 0; sound.mega(); fx.zap(2.4); fx.ring(G.pos, 11, '#ffd24a', .7, G.cam.position); G.kick(.6); G.hud.toast(mt ? 'Father and Son Overcharge!' : suit.talos ? 'Trinity Beam!' : 'Mega Shock!'); if (suit.talos) suit.guard = 0; }
    this.fire = held || this.mega > 0 ? .45 : this.fire - dt; this.aim = damp(this.aim, this.fire > 0 && !(suit.talos && this.mega > 0) ? 1 : 0, this.fire > 0 ? 18 : 7, dt);
    const dad = suit.talos, hands = [suit.b.handL, suit.b.handR], P = this._p ||= [V(), V()];
    if (this.aim > .02) {      // point both arms along the shot, palms out
      suit.root.updateMatrixWorld(true); suit.b.chest.getWorldQuaternion(q).invert(); a.copy(this.dir).applyQuaternion(q); q2.setFromUnitVectors(DOWN, a); const kick = [this.side ? 0 : 1, this.side ? 1 : 0];
      ['L', 'R'].forEach((s, i) => { const sh = suit.b['shoulder' + s], fo = suit.b['fore' + s], ha = suit.b['hand' + s]; sh.quaternion.slerp(q2, this.aim); fo.rotation.x = lerp(fo.rotation.x, -.12 - kick[i] * clamp(this.cd * 5) * .5, this.aim); fo.rotation.y *= 1 - this.aim; fo.rotation.z *= 1 - this.aim; ha.rotation.x = -1.15 * this.aim; }); suit.root.updateMatrixWorld(true);
    } else { hands.forEach(h => h.rotation.x = 0); }
    hands.forEach((h, i) => { h.getWorldPosition(P[i]); P[i].addScaledVector(this.dir, .28); const g = this.palm[i]; g.position.copy(P[i]); g.material.opacity = this.aim * (.55 + .4 * Math.sin(G.t * 40 + i * 3)); g.visible = seen && this.aim > .05; });

    // rapid fire, alternating hands
    if (held && this.mega <= 0 && this.cd <= 0) { this.cd = .13; const B = this.bolts.find(x => x.t <= 0); if (B) { this.side ^= 1; B.p.copy(P[this.side]); if (!seen) B.p.copy(G.cam.position).addScaledVector(f, 1.6).add(a.set(-f.z, 0, f.x).multiplyScalar(this.side ? .7 : -.7)).setY(B.p.y - .5); this.tgtDir = a.copy(tgt ? this.center(tgt, a).sub(B.p).normalize() : f); B.v.copy(a).multiplyScalar(165).addScaledVector(G.vel, .6); B.t = 1.1; B.o = tgt; sound.pew(this.side); fx.emit(B.p, s1.copy(G.vel).multiplyScalar(.9), C('#8fe4ff'), .9, .16); G.kick(.05); } }
    this.bolts.forEach((B, i) => { if (B.t <= 0) return; B.t -= dt; const step = B.v.length() * dt; if (B.o && !B.o.dead && !B.o.broken) { this.center(B.o, a).sub(B.p); const l = a.length(), sp = B.v.length(); B.v.lerp(a.normalize().multiplyScalar(sp), 1 - Math.exp(-9 * dt)).setLength(sp); if (l < step + B.o.r) { s1.copy(B.v).normalize(); fx.burst(B.p.addScaledVector(s1, Math.max(0, l - B.o.r)), 12, COLS, 11, .45, .4, 0); if (this.hit(B.o, 1, s1)) sound.tick(); B.t = 0; } }
      if (B.t > 0) { B.p.addScaledVector(B.v, dt); if (Math.random() < .5) fx.emit(B.p, s1.set(0, 0, 0), C('#4fb8ff'), .55, .3); for (const o of this.targets()) if (o !== B.o && this.center(o, a).distanceTo(B.p) < o.r) { s1.copy(B.v).normalize(); fx.burst(B.p, 12, COLS, 11, .45, .4, 0); this.hit(o, 1, s1); B.t = 0; break; } }
      if (B.t > 0) { q.setFromUnitVectors(s1.set(0, 0, 1), a.copy(B.v).normalize()); m4.compose(B.p, q, s1.setScalar(1)); } else m4.makeScale(0, 0, 0); this.im.setMatrixAt(i, m4); this.im.instanceMatrix.needsUpdate = true; });

    // Mega Shock: both palms, one river of lightning
    const u = this.beam.material.uniforms.k; this.mega -= dt; u.value = damp(u.value, this.mega > 0 ? 1 : 0, 14, dt); this.beam.visible = u.value > .02; if (!this.beam.visible) this.tri.forEach(m => m.visible = false);
    if (this.beam.visible) { if (dad) { suit.b.chest.localToWorld(a.set(0, .39, .2)); } else a.copy(P[0]).add(P[1]).multiplyScalar(.5); if (!seen) a.copy(G.cam.position).addScaledVector(f, 2).setY(a.y - .3); this.beam.position.copy(a).addScaledVector(this.dir, 1.2); this.beam.quaternion.setFromUnitVectors(s1.set(0, 0, 1), this.dir); const w = (1.05 + .2 * Math.sin(G.t * 50)) * u.value; this.beam.scale.set(w, w, 130); this.tri.forEach((m, i) => { m.visible = dad; if (!dad) return; const an = G.t * 7 + i * PI; m.quaternion.copy(this.beam.quaternion); m.position.copy(this.beam.position).add(s1.set(Math.cos(an) * 1.5 * w, Math.sin(an) * 1.5 * w, 0).applyQuaternion(m.quaternion)); m.scale.set(w * .5, w * .5, 130); }); if (this.mega > 0) { G.kick(.22); for (let k = 0; k < 4; k++) { const l = Math.random() * 110; fx.emit(s1.copy(a).addScaledVector(this.dir, l), V((Math.random() - .5) * 14, (Math.random() - .5) * 14, (Math.random() - .5) * 14), C(COLS[k % 2]), 1, .5); } for (const o of [...this.targets()]) { this.center(o, s1).sub(a); const l = s1.dot(this.dir); if (l > 0 && l < 130 && s1.addScaledVector(this.dir, -l).length() < o.r + 2.6) this.hit(o, dt * 14, this.dir); } } }

    // Gloomies drift, circle and grumble. They bump, they never hurt.
    for (const g of this.gl) { if (g.dead) continue; g.scale.setScalar(damp(g.scale.x, g.s * (1 + (g.flash || 0) * .25), 9, dt)); g.flash = Math.max(0, (g.flash || 0) - dt * 5); a.copy(G.pos).sub(g.position); const l = a.length(); if (l > 260 && !g.keep) { g.dead = 1; G.scene.remove(g); continue; }
      const w = s1.set(Math.sin(G.t * .7 + g.ph) * 8, Math.sin(G.t * 1.3 + g.ph * 2) * 5, Math.cos(G.t * .6 + g.ph) * 8); if (l < 60 && !g.keep) w.addScaledVector(a.normalize(), l > 24 ? 13 : -9); else w.addScaledVector(d.copy(g.home).sub(g.position), .5); g.v.lerp(w, 1 - Math.exp(-1.6 * dt)); g.position.addScaledVector(g.v, dt); g.lookAt(G.cam.position); g.rotation.z += Math.sin(G.t * 3 + g.ph) * .18; if (G.pos.distanceTo(g.position) < g.r + 2) { if (G.dash > -.1 || G.speed > 40 || G.gad.on.fists > 0) this.pop(g, d.copy(G.vel).normalize()); else { g.v.addScaledVector(d.copy(g.position).sub(G.pos).normalize(), 12); } } }
    this.gl = this.gl.filter(g => !g.dead);
    if (this.roam) { this.spawnT -= dt; if (this.spawnT <= 0 && this.gl.length < this.max) { this.spawnT = 2.2; const t = Math.atan2(f.x, f.z) + (Math.random() - .5) * 1.5, R = 75 + Math.random() * 50; a.set(G.pos.x + Math.sin(t) * R, G.pos.y + (Math.random() - .2) * 28, G.pos.z + Math.cos(t) * R); a.y = Math.max(a.y, G.solidTop(a.x, a.z) + 9); this.spawn(a); } }
    this.loose = this.loose.filter(p => { p.t += dt; const k = smooth(.35, 1.4, p.t); s1.copy(G.pos).setY(G.pos.y + 1.5); if (p.t < .7) { p.position.y += dt * 9 * (1 - k); p.position.x += Math.sin(p.t * 14) * dt * 9; } p.position.lerp(s1, k * k * Math.min(1, dt * 14)); if (p.position.distanceTo(s1) < 2.2 || p.t > 4) { G.scene.remove(p); sound.chime(); fx.burst(p.position, 10, ['#ffd24a'], 6, .5, .5, 0); this.charge(.12); G.save.freed = (G.save.freed || 0) + 1; return false; } return true; });
    this.power = clamp(this.power + dt * .006); G.save.power = this.power;
  }
}

/* the ninth mission: a swarm over the cauldron, then the Gloom King himself */
export function kingSteps(G, clarus) {
  const { W, scene, fx, hud } = G, at = V(6, 104, -34); let king, shields = [], phase = 0;
  const swarm = { start() { this.n0 = G.bl.pops; this.need = 10; this.i = 0; hud.goal('Blast the Gloomies', 0, 10); G.bl.clear(); for (let i = 0; i < 6; i++) this.add(); hud.hint('blast'); }, add() { const t = this.i++ * 2.4; G.bl.spawn(V(at.x + Math.cos(t) * 34, at.y - 34 + (this.i * 7) % 24, at.z + Math.sin(t) * 34), { keep: 1, s: 1.5 }); }, update() { const n = Math.min(this.need, G.bl.pops - this.n0); if (n !== this.last) { this.last = n; hud.goal('Blast the Gloomies', n, 10); if (this.i < 10) { this.add(); if (this.i < 10) this.add(); } if (n === 5) clarus('Rather good shooting, Captain.'); } let best = null, bd = 1e9; for (const g of G.bl.gl) { const l = g.position.distanceTo(G.pos); if (!g.dead && l < bd) { bd = l; best = g; } } if (best) { G.target.copy(best.position); G.standoff = 42; G.targetName = 'Gloomy'; } return n >= this.need; }, stop() { G.standoff = 0; } };
  const boss = { start() { phase = 0; king = gloomKing(); king.position.copy(at).setY(at.y + 60); king.r = 9; king.boss = 1; king.hp = 26; scene.add(king); king.onHit = n => { if (phase < 2) return false; king.hp -= n; king.flash = 1; if (king.hp <= 0) king.gone = 1; return true; };
      shields = [0, 1, 2, 3].map(i => { const s = king.gem(i); s.boss = 1; s.r = 3.2; s.hp = 6; scene.add(s); s.onHit = n => { s.hp -= n; s.flash = 1; if (s.hp <= 0 && !s.gone) { s.gone = 1; scene.remove(s); fx.shatter(s.position, 10, V(0, 1, 0), 16, .9); fx.burst(s.position, 60, ['#ff3ad0', '#ffd24a', '#6fd0ff'], 22, 1, 1.1, 5); sound.smash(); G.kick(.5); G.bl.charge(.12); const n = shields.filter(x => x.gone).length; hud.goal('Break the King\'s shield gems', n, 4); if (n === 4) { phase = 2; G.bosses = [king]; G.bl.power = .99; G.bl.charge(.02); king.shell.visible = false; hud.goal('Blast the Gloom King', 0, 0); clarus('His shield is down! Your Mega Shock is fully charged. Let him have it!'); } } return true; }; return s; });
      G.bosses = [...shields]; hud.goal('Break the King\'s shield gems', 0, 4); hud.banner('The Gloom King', 'Watch out for'); sound.rumble(); G.kick(.8); clarus('Oh my. He’s wearing a crown. Break those four shield gems first.'); this.sp = 4; },
    update(dt, t) { if (king.gone) return true; king.position.lerp(V(at.x + Math.sin(t * .35) * 16, at.y + Math.sin(t * .8) * 4, at.z + Math.cos(t * .3) * 12), 1 - Math.exp(-1.2 * dt)); king.flash = Math.max(0, (king.flash || 0) - dt * 6); king.scale.setScalar(5.2 * (1 + king.flash * .06)); king.lookAt(G.pos.x, king.position.y, G.pos.z); let best = king; shields.forEach((s, i) => { if (s.gone) return; const a = t * .9 + i * PI / 2; s.position.set(king.position.x + Math.cos(a) * 17, king.position.y + Math.sin(t * 1.3 + i) * 4, king.position.z + Math.sin(a) * 17); s.rotation.y = t * 2; s.flash = Math.max(0, (s.flash || 0) - dt * 6); s.scale.setScalar(2.1 * (1 + s.flash * .25)); if (best === king || s.position.distanceTo(G.pos) < best.position.distanceTo(G.pos)) best = s; });
      if (phase === 2) king.crown.rotation.z = Math.sin(t * 20) * .06; G.target.copy(best.position); G.targetName = best === king ? 'Gloom King' : 'Shield gem'; G.standoff = 48; if (king.position.distanceTo(G.pos) < 90) hud.hint('blast'); this.sp -= dt; if (this.sp <= 0 && G.bl.gl.length < 4) { this.sp = 5; G.bl.spawn(king.position.clone().add(V(0, -8, 0)), { keep: 0 }); } },
    stop() { G.standoff = 0; G.bosses = []; shields.forEach(s => scene.remove(s)); if (king) { if (king.gone) { fx.shatter(king.position, 40, V(0, 1, 0), 26, 2); fx.burst(king.position, 220, ['#ff3ad0', '#ffd24a', '#6fd0ff'], 46, 1.8, 1.8, 5); fx.ring(king.position, 60, '#ffd24a', 1.2, G.cam.position); sound.smash(); sound.win(); G.kick(1); W.sunny.visible = true; W.sunny.position.copy(king.position); } scene.remove(king); king = null; } G.bl.clear(); } };
  const after = { start() { this.t = 0; hud.goal('Say hello to Sunny', 0, 0); clarus('Well, look at that. There was a giant happy photon inside him all along.'); }, update(dt) { this.t += dt; G.target.copy(W.sunny.position); G.targetName = 'Sunny'; G.standoff = 34; return this.t > 6; }, stop() { G.standoff = 0; } };
  return [swarm, boss, after];
}
