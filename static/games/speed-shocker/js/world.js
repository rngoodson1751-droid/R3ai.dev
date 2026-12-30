// Lays out the floating isles and everything on them.
import * as THREE from 'three';
import { V, C, TAU, PI, clamp, lerp, rng, damp, mesh, part, place, G, join, crystalGeo, glow, clock } from './util.js';
import { Isle, isles, colliders, water, waterfall, plant, fallSpots, patches, propMat, crystalMat, instanced } from './terrain.js';
import { SUN, makeSky, makeClouds } from './sky.js';
import * as P from './props.js';

export function buildWorld(renderer, scene, Q) {
  const W = { isles, people: [], mills: [], update: [], heal: {} };
  W.sky = makeSky(renderer, scene, Q); scene.fog = new THREE.FogExp2('#000', .00105);
  const hemi = new THREE.HemisphereLight('#8d86ff', '#8a4a6a', .9), sun = new THREE.DirectionalLight('#ffbe86', 3.9), fill = new THREE.DirectionalLight('#6f6bff', 1.15); fill.position.set(-.8, .35, -.4); scene.add(hemi, sun, sun.target, fill);
  sun.castShadow = Q.shadow > 0; if (Q.shadow) { sun.shadow.mapSize.setScalar(Q.shadow); const s = sun.shadow.camera; s.left = s.bottom = -Q.shadowR; s.right = s.top = Q.shadowR; s.near = 1; s.far = 420; sun.shadow.bias = -.0006; sun.shadow.normalBias = .08; } W.sun = sun;

  /* ---- isles ---- */
  const stone = '#a98fa6', sand = '#d9b083', soil = '#c79a6c';
  new Isle({ id: 'cauldron', name: 'Cauldron Isle', x: 0, y: 0, z: 0, r: 62, seed: 1, hills: 5, theme: 'violet', trees: 16, flowers: 90, crystals: 30, pads: [{ x: 0, z: 0, r: 17, h: .6, c: stone }, { x: 25, z: 22, r: 5, c: soil }, { x: 0, z: 36, r: 7, c: stone }], paths: [[0, 0, 60, 5, 3.4], [0, 0, 25, 22, 2.6], [0, 0, 0, 38, 3.4], [0, 0, -58, -12, 3]] });
  const houses = [[-52, -28, 0], [-60, 16, 1], [-28, -58, 1], [-46, 50, 0], [-14, 34, 0], [-82, -8, 0], [54, -26, 0], [66, 18, 1], [48, 48, 0], [80, -14, 0], [38, -62, 1], [88, 40, 0], [-12, -34, 1], [40, 12, 0]];
  const vill = new Isle({ id: 'village', name: 'Windmill Village', x: 235, y: 12, z: 40, r: 116, seed: 4, hills: 7, theme: 'green', river: 14, trees: 56, flowers: 260, crystals: 16, terrace: [.7, -.5, 15], pads: [{ x: -36, z: 2, r: 13, h: 2, c: sand }, { x: 4, z: 0, r: 5, h: 1.6, c: stone }, { x: 31, z: 0, r: 5, h: 1.6, c: stone }, { x: 70, z: 66, r: 7 }, { x: -64, z: -52, r: 7 }, ...houses.map(([x, z]) => ({ x, z, r: 6.8, c: '#b99a7a' }))], paths: [[-112, -2, 4, 0, 4], [31, 0, 60, -8, 3], [60, -8, 66, 18, 2.6], [60, -8, 80, -14, 2.6], [60, -8, 38, -62, 2.6], [31, 0, 48, 48, 2.6], [-36, 2, -28, -58, 2.6], [-36, 2, -46, 50, 2.6], [-36, 2, -82, -8, 2.4]] });
  new Isle({ id: 'castle', name: 'Crystal Castle', x: 345, y: 105, z: -215, r: 58, seed: 6, hills: 4, theme: 'teal', trees: 14, flowers: 110, crystals: 38, pads: [{ x: 0, z: 0, r: 31, h: 2, c: '#9f9ad0' }, { x: 0, z: 40, r: 6, h: 1.6, c: '#9f9ad0' }] });
  new Isle({ id: 'mills', name: 'Three Mill Isle', x: 120, y: 42, z: -225, r: 60, seed: 8, hills: 6, theme: 'green', trees: 22, flowers: 150, crystals: 8, pads: [{ x: -26, z: -10, r: 7.5 }, { x: 6, z: -30, r: 7.5 }, { x: 28, z: 2, r: 7.5 }, { x: 0, z: 26, r: 6, c: soil }], paths: [[0, 26, -26, -8, 2.4], [0, 26, 6, -28, 2.4], [0, 26, 28, 4, 2.4]] });
  new Isle({ id: 'crystal', name: 'Crystal Garden', x: -235, y: 62, z: -120, r: 58, seed: 11, hills: 8, theme: 'violet', trees: 18, flowers: 120, crystals: 80, pads: [{ x: 22, z: 18, r: 9, c: '#8f7ac0' }] });
  new Isle({ id: 'high', name: 'Stargazer Rock', x: -330, y: 120, z: 60, r: 34, seed: 12, hills: 4, theme: 'violet', trees: 8, flowers: 50, crystals: 34, pads: [{ x: 0, z: 0, r: 10, c: '#8f7ac0' }] });
  new Isle({ id: 'lagoon', name: 'Bubble Lagoon', x: 75, y: -28, z: 255, r: 70, seed: 14, hills: 4, theme: 'sand', bowl: 42, trees: 26, flowers: 100, crystals: 14, pads: [{ x: -52, z: -20, r: 5, c: sand }] });
  new Isle({ id: 'frog', name: 'Frog Pond', x: -150, y: -14, z: 175, r: 50, seed: 17, hills: 5, theme: 'teal', bowl: 22, trees: 24, flowers: 130, crystals: 10, pads: [{ x: 32, z: -8, r: 5, c: soil }] });
  new Isle({ id: 'titan', name: 'Grumble Rock', x: -40, y: 70, z: -430, r: 78, seed: 21, hills: 5, theme: 'dark', trees: 0, flowers: 0, crystals: 26, pads: [{ x: 0, z: 0, r: 24, c: '#5b4668' }] });
  const r = rng(42); for (let i = 0; i < Q.islets; i++) { const a = i / Q.islets * TAU + r() * .3, d = 130 + r() * 330, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Object.values(isles).some(I => Math.hypot(I.x - x, I.z - z) < I.r + 34)) continue; const R = 8 + r() * 15; new Isle({ id: 'i' + i, x, y: -40 + r() * 190, z, r: R, depth: R * 1.5, seed: 50 + i, hills: 2.5, theme: x < 0 ? 'violet' : r() < .5 ? 'green' : 'teal', trees: 2 + r() * 4 | 0, flowers: 14, crystals: x < 0 ? 12 : 4 }); }
  for (const id in isles) scene.add(isles[id].build(Q));

  const on = (id, lx, lz, o = {}) => { const I = isles[id]; return { x: I.x + lx, y: I.y + I.local(lx, lz) + (o.dy || 0), z: I.z + lz, ry: o.ry || 0 }; };
  const put = (g, p) => { g.position.set(p.x, p.y, p.z); g.rotation.y = p.ry || 0; scene.add(g); return g; }; W.on = on; W.put = put;

  /* ---- cauldron isle ---- */
  const cl = W.cauldron = P.cauldron(); put(cl, on('cauldron', 0, 0)); colliders.push({ x: 0, y: .4, z: 0, r: 8.2, h: 11 }); W.update.push((t, dt) => cl.update(t, dt));
  W.brew = V(0, 13, 0);
  const big = []; for (const [x, z, s, k] of [[-20, 10, 11, 0], [-15, -20, 13, 0], [17, -22, 9, 1], [22, 6, 8, 0], [-28, -8, 8, 2], [10, 26, 7, 1], [-14, 28, 9, 0]]) for (let i = 0; i < 5; i++) { const a = i * 1.9, d = i ? s * .22 : 0, h = s * (i ? .55 : 1), p = on('cauldron', x + Math.cos(a) * d, z + Math.sin(a) * d); big.push(place(crystalGeo(h, h * .13, i, ...[['#3b1690', '#dc9aff'], ['#0f4fa8', '#8ff4ff'], ['#a01a78', '#ffb0e0']][k], .4), { ...p, rx: Math.sin(a) * (i ? .35 : 0), rz: -Math.cos(a) * (i ? .35 : 0) })); } scene.add(mesh(join(big), crystalMat));

  /* ---- the card path from the cauldron to the crystal garden ---- */
  W.cards = []; const nC = 11; for (let i = 0; i < nC; i++) { const t = (i + .5) / nC, c = P.card(i % 4, 17 - i * .35), x = lerp(-66, -182, t), z = lerp(-12, -98, t) + Math.sin(t * PI) * 34, y = lerp(6, 62, t) + Math.sin(t * PI * 2) * -4; c.position.set(x, y, z); c.rotation.set(0, Math.atan2(-116, -86) + Math.cos(t * PI) * -.6 + .1, 0); scene.add(c); W.cards.push(c); colliders.push({ x, y: y - 1, z, r: 8, h: 1.08, flat: 1 }); }

  /* ---- village ---- */
  const vg = []; houses.forEach(([x, z, k], i) => { const p = on('village', x, z, { ry: Math.atan2(-36 - x, 2 - z) + (r() - .5) * .5 }); if (x > 20) p.ry = Math.atan2(30 - x, -z) + (r() - .5) * .4; vg.push(place(P.house(i + 3, k), p)); colliders.push({ x: p.x, y: p.y, z: p.z, r: 4.4, h: 7 }); });
  [['#e8433a', -44, 8, 2.6], ['#3a7be8', -36, 12, PI], ['#e8a02a', -28, 9, -2.7], ['#9a4ae0', -46, -5, 1.3], ['#2fae6a', -29, -7, -.7]].forEach(([c, x, z, ry]) => { const p = on('village', x, z, { ry }); vg.push(place(P.stall(c), p)); colliders.push({ x: p.x, y: p.y, z: p.z, r: 2, h: 3.2 }); });
  const bp = on('village', 17.6, 0); bp.y = vill.y + 1.5; vg.push(place(P.bridge(26), bp)); for (let i = -4; i <= 4; i++) { const t = (i + 4.5) / 9; colliders.push({ x: bp.x + i * 2.8, y: bp.y - 2, z: bp.z, r: 2.3, h: 2.4 + Math.sin(t * PI) * 3.6 }); }
  scene.add(mesh(join(vg), propMat));
  [[70, 66, -2.2], [-64, -52, .8]].forEach(([x, z, ry]) => { const p = on('village', x, z, { ry }), m = P.windmill(1); m.scale.setScalar(1.25); put(m, p); m.speed = m.go = .8; W.mills.push(m); colliders.push({ x: p.x, y: p.y, z: p.z, r: 4.4, h: 17 }); });
  // river: a ribbon that follows the channel and pours off both ends
  { const S = [], I = [], n = 70; let z0 = -200, z1 = 200; while (Math.hypot(vill.riverX(z0), z0) > vill.edgeAt(vill.riverX(z0), z0) - .3) z0 += .5; while (Math.hypot(vill.riverX(z1), z1) > vill.edgeAt(vill.riverX(z1), z1) - .3) z1 -= .5; for (let i = 0; i <= n; i++) { const z = lerp(z0, z1, i / n), x = vill.riverX(z), w = 8.6 - 2.2 * (i < 3 || i > n - 3); S.push(x - w, 0, z, x + w, 0, z); if (i < n) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(S, 3)); g.setIndex(I); g.computeVertexNormals(); scene.add(water(g, { x: vill.x, y: vill.y - 1.6, z: vill.z })); scene.add(waterfall(vill.x + vill.riverX(z0), vill.y - 1.6, vill.z + z0, PI, 13, 105), waterfall(vill.x + vill.riverX(z1), vill.y - 1.6, vill.z + z1, 0, 13, 105)); }

  /* ---- castle, mills, ponds ---- */
  { const p = on('castle', 0, 0, { ry: -.95 }), c = P.castle(); put(c, p); for (const [x, z, R, h] of [[0, 0, 6, 56], [11, 4, 4.5, 38], [-11, 3, 4.5, 40], [5, -11, 4, 34], [-6, -10, 4, 30], [18, -4, 3.4, 25], [-18, -5, 3.4, 26]]) { const cs = Math.cos(p.ry), sn = Math.sin(p.ry); colliders.push({ x: p.x + x * cs + z * sn, y: p.y, z: p.z - x * sn + z * cs, r: R, h }); } }
  W.millSpots = [[-26, -10], [6, -30], [28, 2]].map(([x, z], i) => { const p = on('mills', x, z, { ry: Math.atan2(-x, 26 - z) }), m = P.windmill(i); m.scale.setScalar(1.35); put(m, p); m.go = 0; W.mills.push(m); colliders.push({ x: p.x, y: p.y, z: p.z, r: 4.8, h: 18 }); return { p, m }; });
  W.update.push((t, dt) => W.mills.forEach(m => { m.speed = damp(m.speed, m.go, .8, dt); m.blades.rotation.z -= m.speed * dt; }));
  for (const [id, y] of [['lagoon', -1.3], ['frog', -1.1]]) { const I = isles[id]; scene.add(water(new THREE.CircleGeometry(I.bowl * 1.12, 64).rotateX(-PI / 2), { x: I.x, y: I.y + y, z: I.z })); I.waterY = I.y + y; }
  { const L = []; for (let i = 0; i < 16; i++) { const a = r() * TAU, d = 4 + r() * 15, s = 1.2 + r() * 1.4; L.push(part(new THREE.CylinderGeometry(s, s, .12, 22, 1, false, .3, TAU - .5), '#3fae4c', { x: Math.cos(a) * d, z: Math.sin(a) * d, ry: r() * 6 })); if (i % 3 === 0) for (let k = 0; k < 9; k++) L.push(part(G.sph(.32, 8, 6), '#ffa8e0', { x: Math.cos(a) * d + Math.cos(k / 9 * TAU) * .4, z: Math.sin(a) * d + Math.sin(k / 9 * TAU) * .4, y: .35, sy: 1.5, rx: Math.sin(k / 9 * TAU) * .8, rz: -Math.cos(k / 9 * TAU) * .8, glow: .25 })); } scene.add(mesh(join(L), propMat, { x: isles.frog.x, y: isles.frog.waterY + .1, z: isles.frog.z })); }
  const fall = (id, a, w, h) => { const I = isles[id], R = I.edgeAt(Math.cos(a), Math.sin(a)) - 1.2, lx = Math.cos(a) * R, lz = Math.sin(a) * R; scene.add(waterfall(I.x + lx, I.y + I.local(lx, lz) + .8, I.z + lz, Math.atan2(lx, lz), w, h)); };
  fall('crystal', .6, 9, 90); fall('crystal', 2.7, 6, 70); fall('castle', 1.9, 9, 95); fall('castle', 2.6, 6, 80); fall('high', .4, 6, 70); fall('cauldron', 2.4, 8, 70); fall('lagoon', 3.6, 11, 60); fall('frog', -.5, 8, 60); fall('mills', 1.2, 7, 80); Object.keys(isles).filter(k => /^i\d/.test(k)).forEach((k, i) => i % 3 === 0 && fall(k, i * 1.7, 3.4, 45));
  plant(scene, Q);

  /* ---- people ---- */
  const person = (id, lx, lz, look, o) => { const p = on(id, lx, lz), v = P.villager({ seed: W.people.length + 3, ...o }); p.ry = look; put(v, p); v.castShadow = false; W.people.push(v); return v; };
  W.npc = {
    prof: person('cauldron', 25, 22, -2.3, { beard: 1, goggles: 1, vest: 1, skin: '#ffd3b0', hair: '#f6f2ec', style: 1, cloth: '#e8dcc0', scale: 1.5, excite: 1 }),
    mari: person('mills', 0, 26, .2, { style: 3, hair: '#4a2b1a', cloth: '#a56bd8', skin: '#e8ab7e', excite: 1 }), tim: person('frog', 32, -8, .9, { style: 0, hair: '#3a2214', skin: '#c98656', cloth: '#3fb5b0', scale: 1.05, excite: 1 }),
    juni: person('crystal', 22, 18, .9, { style: 0, hair: '#1f1713', skin: '#6b3f28', cloth: '#e8a13c', excite: 1 }), coral: person('lagoon', -52, -20, -2.6, { style: 1, hat: 1, vest: 1, hair: '#a8572a', skin: '#ffd3b0', cloth: '#3f7fd0', scale: 1.4, excite: 1 }),
    prisma: person('castle', 0, 40, .1, { style: 3, hair: '#6b3a8a', skin: '#8d5636', cloth: '#7ad0f0', scale: 1.4, excite: 1 }), mayor: person('village', -36, 0, -PI / 2, { style: 1, hat: 1, vest: 1, hair: '#1f1713', skin: '#e8ab7e', cloth: '#58b368', scale: 1.5, excite: 1 }) };
  for (let i = 0; i < Q.people; i++) { const a = r() * TAU, d = 6 + r() * 9; person('village', -36 + Math.cos(a) * d, 2 + Math.sin(a) * d * .8, -PI / 2 + (r() - .5) * 1.6, { scale: r() < .4 ? .8 : 1.2, excite: .3 + r() * .6 }); }
  for (const [x, z] of [[17.6, 0], [60, -8], [48, 40], [-46, 42], [-60, 6], [-18, 28], [70, 8]]) person('village', x, z, -PI / 2, { excite: .6 }).position.y += x === 17.6 ? vill.y + 1.5 + 4 - (vill.y + vill.local(17.6, 0)) : 0;
  for (const [x, z] of [[28, 14], [10, 38], [-8, 39]]) person('cauldron', x, z, Math.atan2(-x, -z), { scale: .85, excite: .7 });
  // the friendly green giant by the bridge
  W.giant = person('village', 8, 34, -PI / 2, { style: 1, hair: '#4a2b1a', vest: 1, skin: '#ffd3b0', cloth: '#4f9a4a', scale: 5.2, excite: 1.1 }); colliders.push({ x: W.giant.position.x, y: W.giant.position.y, z: W.giant.position.z, r: 2.6, h: 11 });
  W.update.push(t => W.people.forEach(p => { if (p.near) p.update(t); }));

  /* ---- ambient bubbles, quark trios and photons drifting by ---- */
  const am = [], QC = ['#ff3a4a', '#3aff6a', '#3a7aff']; for (let i = 0; i < Q.bubbles; i++) { const g = new THREE.Group(), a = r() * TAU, d = 40 + r() * 300, R = 1.6 + r() * 2.4; g.add(P.bubble(R, '#9fd0ff')); if (i % 2 === 0) { const q = new THREE.Group(); QC.forEach((c, k) => { const s = new THREE.Mesh(G.sph(R * .3, 14, 10), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .8, roughness: .25 })); s.position.set(Math.cos(k * 2.094) * R * .38, Math.sin(k * 2.094) * R * .38, 0); q.add(s); }); g.add(q); g.q = q; } g.position.set(Math.cos(a) * d, r() * 130 - 10, Math.sin(a) * d); g.b = g.position.clone(); g.r = R + 1; g.bubble = 1; scene.add(g); am.push(g); } W.bubbles = am;
  W.update.push((t, dt) => am.forEach((g, i) => { if (g.gone > 0) { g.gone -= dt; if (g.gone <= 0) { g.visible = true; } return; } g.position.set(g.b.x + Math.sin(t * .11 + i) * 12, g.b.y + Math.sin(t * .3 + i * 2) * 4, g.b.z + Math.cos(t * .09 + i) * 12); if (g.q) { g.q.rotation.z += dt * 1.2; g.q.rotation.y = t * .5; } }));

  /* ---- collectable photons ---- */
  W.photons = []; const pr = rng(9), Is = Object.values(isles); for (let i = 0; i < 60; i++) { const I = Is[i % Is.length], a = pr() * TAU, d = I.r * (.5 + pr() * .9), g = P.photon(2.6); g.position.set(I.x + Math.cos(a) * d, I.y + I.hills + 5 + pr() * 14, I.z + Math.sin(a) * d); g.b = g.position.clone(); g.pid = i; scene.add(g); W.photons.push(g); }

  const sun1 = W.sunny = P.photonBig(); sun1.visible = false; sun1.position.set(0, 60, 0); scene.add(sun1); W.update.push((t, dt) => { if (sun1.visible) sun1.position.lerp(new THREE.Vector3(Math.cos(t * .12) * 48, 62 + Math.sin(t * .7) * 5, Math.sin(t * .12) * 48), 1 - Math.exp(-.35 * dt)); });

  /* ---- clouds ---- */
  const spots = []; for (let i = 0; i < Q.clouds; i++) { const a = r() * TAU, d = 90 + r() ** .7 * 520; spots.push([Math.cos(a) * d, -95 + r() * 60 + (r() < .3 ? 90 : 0), Math.sin(a) * d, 22 + r() * 34]); } for (const id of ['village', 'castle', 'crystal', 'lagoon', 'cauldron', 'mills']) { const I = isles[id]; for (let i = 0; i < 3; i++) { const a = r() * TAU; spots.push([I.x + Math.cos(a) * I.r * 1.05, I.y - I.depth * .75, I.z + Math.sin(a) * I.r * 1.05, I.r * .38]); } } for (const [x, y, z, w] of fallSpots) spots.push([x, y, z, w * 1.1]); makeClouds(scene, spots, Q);

  /* ---- Grumble ---- */
  const gr = W.grumble = P.grumble(); { const p = on('titan', 0, 0, { ry: .15 }); put(gr, p); gr.p = p; }

  W.setProgress = n => { W.done = n; W.millSpots.forEach(s => s.m.go = n > 1 ? 1.1 : 0); W.brewK = n > 2 ? 1 : .22; if (n > 7) gr.friendly = 1; sun1.visible = n > 8; };
  const tmp = V(); W.tick = (t, dt, pos, cam) => {
    cl.k.value = damp(cl.k.value, W.brewK ?? .22, .8, dt); W.sky.update(cam); sun.target.position.copy(pos); sun.position.copy(pos).addScaledVector(SUN, 200);
    for (const p of W.people) { const d = p.position.distanceToSquared(cam.position); p.near = d < 170 ** 2; p.visible = d < (p === W.giant ? 700 : 420) ** 2; }
    for (const [m, c, R] of patches) m.visible = c.distanceToSquared(cam.position) < R * R; for (const f of W.update) f(t, dt); for (const g of W.photons) if (g.visible) { g.position.y = g.b.y + Math.sin(t * 2 + g.pid) * .5; }
  };
  return W;
}
