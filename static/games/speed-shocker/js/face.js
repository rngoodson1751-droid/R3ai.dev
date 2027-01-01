// Who is under the mask: a real photo, chosen on this device and kept only in this browser. It is never uploaded, and none ships with the game.
import * as THREE from 'three';
const KEY = 'speed-shocker-face', W = 512, H = 640; let url = null, tex = null; try { url = localStorage.getItem(KEY); } catch { }
if (!/^data:image\/(jpeg|png|webp);base64,/.test(url || '')) url = null;
export const hasFace = () => !!url, faceUrl = () => url;
function texture() { if (!tex) { tex = new THREE.Texture(); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; } if (url) { const i = new Image(); i.onload = () => { tex.dispose(); tex.image = i; tex.needsUpdate = true; }; i.src = url; } return tex; }
export function setFace(u) { url = u; let kept = true; try { u ? localStorage.setItem(KEY, u) : localStorage.removeItem(KEY); } catch { kept = false; } texture(); return kept; }
// A gently rounded surface just inside the helmet. The photo is shown as it is: no drawing, no changes to the face.
export function makeFace() {
  const g = new THREE.Group(), NX = 48, NY = 56, P = [], U = [], I = [], cy = .094, hw = .0885, hh = .1106; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = i / NX * 2 - 1, v = j / NY * 2 - 1, r = Math.min(1, u * u * .78 + v * v * .5); P.push(u * hw, cy + v * hh, .034 + .064 * Math.sqrt(1 - r) + .0085 * Math.exp(-(u * u) / .03 - (v - .03) ** 2 / .035)); U.push(i / NX, j / NY); if (i < NX && j < NY) { const k = j * (NX + 1) + i; I.push(k, k + 1, k + NX + 2, k, k + NX + 2, k + NX + 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals();
  const m = new THREE.ShaderMaterial({ uniforms: { t: { value: texture() } }, vertexShader: 'varying vec2 u; varying vec3 n; void main(){ u=uv; n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    // undo the film grade, so skin looks like the photo, then let the padded lining shade its edge
    fragmentShader: 'varying vec2 u; varying vec3 n; uniform sampler2D t; void main(){ vec3 c=texture2D(t,u).rgb; float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l),c,.80); c=pow(c,vec3(.84))*.80; vec2 p=(u-.5)*2.; float e=length(p*vec2(1.08,1.04)); if(e>1.1) discard; c*=.80+.20*max(0.,n.z); c=mix(c,vec3(.012,.014,.02),smoothstep(.78,1.02,e)); gl_FragColor=vec4(c,1.); }' });
  g.add(new THREE.Mesh(geo, m)); g.tick = () => { }; return g;
}
/* ---------- choosing and placing the photo ---------- */
export function faceEditor(cv, zoom, onReady) {
  const x = cv.getContext('2d'); cv.width = W; cv.height = H; let im = null, px = 0, py = 0, s = 1, s0 = 1; const pts = new Map(); let d0 = 0;
  const paint = () => { x.fillStyle = '#0b0d14'; x.fillRect(0, 0, W, H); if (im) { const k = s0 * s; x.drawImage(im, W / 2 + px - im.width * k / 2, H / 2 + py - im.height * k / 2, im.width * k, im.height * k); } };
  const show = () => { paint(); x.save(); x.fillStyle = 'rgba(8,10,40,.62)'; x.beginPath(); x.rect(0, 0, W, H); x.moveTo(W * .932, H / 2); x.ellipse(W / 2, H / 2, W * .432, H * .445, 0, 0, 7, true); x.fill('evenodd'); x.setLineDash([10, 10]); x.strokeStyle = 'rgba(255,200,58,.9)'; x.lineWidth = 3; x.beginPath(); x.moveTo(W * .2, H * .27); x.lineTo(W * .8, H * .27); x.stroke(); x.restore(); };
  const fit = () => { const k = im ? s0 * s : 1, mx = im ? im.width * k / 2 + W * .3 : 0, my = im ? im.height * k / 2 + H * .3 : 0; px = Math.max(-mx, Math.min(mx, px)); py = Math.max(-my, Math.min(my, py)); show(); };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); d0 = 0; }; cv.onpointerup = cv.onpointercancel = e => { pts.delete(e.pointerId); d0 = 0; };
  cv.onpointermove = e => { const p = pts.get(e.pointerId); if (!p || !im) return; const k = W / cv.clientWidth; if (pts.size === 1) { px += (e.clientX - p[0]) * k; py += (e.clientY - p[1]) * k; } pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0) { set(s * d / d0); } d0 = d; } fit(); };
  const set = v => { const o = s; s = Math.max(1, Math.min(6, v)); px *= s / o; py *= s / o; zoom.value = s; }; cv.onwheel = e => { e.preventDefault(); set(s * Math.exp(-e.deltaY * .0012)); fit(); }; zoom.oninput = () => { set(+zoom.value); fit(); };
  show(); return { async open(file) { im = await createImageBitmap(file, { imageOrientation: 'from-image' }); s0 = Math.max(W / im.width, H / im.height); s = 1; px = py = 0; zoom.value = 1; fit(); onReady(true); }, nudge(a, b) { px += a; py += b; fit(); }, save() { paint(); const u = cv.toDataURL('image/jpeg', .9); show(); return u; }, get ready() { return !!im; }, set, fit };
}
