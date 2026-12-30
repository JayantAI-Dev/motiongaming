// The stall you stand at. A path-traced picture (tools/places.py) is stretched over a grid of its own depth so it shifts
// properly as the camera sways; its lamps flicker. The props, the stall keeper, shadows, sparks and mist are live 3D on top.
import * as THREE from 'three';
import { PLACES } from './levels.js?v=1';
import { Person, loadModel, base } from './person.js?v=1';
export const TOP = .90, EYE = [0, 1.62, 2.05], PITCH = -6 * Math.PI / 180;
const HFOV = 100 * Math.PI / 180, ASPECT = 1.5, GW = 321, GH = 215, VER = '1';
export const isTouch = matchMedia('(pointer: coarse)').matches;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ss = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t) }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const back = t => { t = cl(t, 0, 1) - 1; return 1 + 2.4 * t * t * t + 1.4 * t * t };

async function picture(url, r) { const im = new Image(); im.src = url; await im.decode(); const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; r.initTexture(t); return t }
// Radiance .hdr reader (RGBE, run-length coded), to half floats
async function loadHDR(url) {
  const b = new Uint8Array(await (await fetch(url)).arrayBuffer()); let p = 0; const line = () => { let s = ''; while (b[p] !== 10) s += String.fromCharCode(b[p++]); p++; return s }; while (line() !== ''); const [, h, , w] = line().split(' '), W = +w, H = +h, out = new Uint16Array(W * H * 4), row = new Uint8Array(W * 4), hf = THREE.DataUtils.toHalfFloat;
  for (let y = 0; y < H; y++) {
    if (b[p] === 2 && b[p + 1] === 2 && !(b[p + 2] & 128)) { p += 4; for (let c = 0; c < 4; c++) for (let x = 0; x < W;) { let n = b[p++]; if (n > 128) { n -= 128; const v = b[p++]; while (n--) row[c * W + x++] = v } else while (n--) row[c * W + x++] = b[p++] } }
    else for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) row[c * W + x] = b[p++];
    for (let x = 0; x < W; x++) { const e = Math.pow(2, row[3 * W + x] - 136), o = ((H - 1 - y) * W + (x + W * 3 / 4) % W) * 4; for (let c = 0; c < 3; c++) out[o + c] = hf(Math.min(40, row[c * W + x] * e)); out[o + 3] = 15360 }
  }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.LinearSRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// widen near things a little and soften the steps, or the picture tears when the camera moves
function tidy(h) {
  const a = new Float32Array(h.length); for (let i = 0; i < a.length; i++) a[i] = THREE.DataUtils.fromHalfFloat(h[i]);
  const pass = (s, f, r, dx, dy) => { const o = new Float32Array(s.length); for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let m = s[y * GW + x], n = 1; for (let k = -r; k <= r; k++) { const X = x + k * dx, Y = y + k * dy; if (!k || X < 0 || Y < 0 || X >= GW || Y >= GH) continue; const v = s[Y * GW + X]; if (f === 0) { m += v; n++ } else if (v > m) m = v } o[y * GW + x] = m / n } return o };
  const both = (s, f, r) => pass(pass(s, f, r, 1, 0), f, r, 0, 1); return both(both(both(a, 1, 1), 0, 2), 0, 1);
}
function backGeo(half) {
  const depth = tidy(half), g = new THREE.BufferGeometry(), pos = new Float32Array(GW * GH * 3), uv = new Float32Array(GW * GH * 2), t = Math.tan(HFOV / 2), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(PITCH, 0, 0)), p = V();
  for (let j = 0, k = 0; j < GH; j++) for (let i = 0; i < GW; i++, k++) { const u = i / (GW - 1), w = 1 - j / (GH - 1), d = Math.min(400, 1 / Math.max(1e-4, depth[k])); p.set((u * 2 - 1) * t * d, (w * 2 - 1) * t / ASPECT * d, -d).applyQuaternion(q); pos[k * 3] = p.x + EYE[0]; pos[k * 3 + 1] = p.y + EYE[1]; pos[k * 3 + 2] = p.z + EYE[2]; uv[k * 2] = u; uv[k * 2 + 1] = w }
  const ix = new Uint32Array((GW - 1) * (GH - 1) * 6); let n = 0; for (let j = 0; j < GH - 1; j++) for (let i = 0; i < GW - 1; i++) { const a = j * GW + i, b = a + 1, c = a + GW, e = c + 1; ix.set([a, c, b, b, c, e], n); n += 6 }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}
const BVS = 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
// lamps breathe, and the picture can be dimmed behind the play area so the props stand out
const BFS = `uniform sampler2D map; uniform float t, dim, dark; varying vec2 q;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
float tw(vec2 c){ float r = h(c); return sin(t * (1.2 + r * 3.) + r * 40.); }
void main(){ vec3 k = texture2D(map, q).rgb; float l = dot(k, vec3(.3,.6,.1)); vec2 cc = q * vec2(90., 60.), c = floor(cc), u = smoothstep(0., 1., fract(cc)); float f = 1. - smoothstep(.35, .8, l) * .20 * (.5 + .5 * mix(mix(tw(c), tw(c + vec2(1., 0.)), u.x), mix(tw(c + vec2(0., 1.)), tw(c + vec2(1.)), u.x), u.y)); vec2 d = (q - vec2(.5, .52)) * vec2(1.25, 1.7); float s = exp(-dot(d, d) * 7.); k *= f * (1. - dim * s) * (1. - dark); gl_FragColor = vec4(k, 1.);
#include <colorspace_fragment>
}`;
export function dotTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.22, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) }
export function puffTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, d = Math.random() * 30, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = 14 + Math.random() * 20, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128) } return new THREE.CanvasTexture(c) }

export class Stage {
  constructor(cv) {
    const r = this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = THREE.AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setClearColor('#120d33'); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(46, 1, .05, 900); this.pm = new THREE.PMREMGenerator(r); this.dpr = Math.min(devicePixelRatio || 1, 2); this.slow = 0; this.t = 0; this.cache = {}; this.dot = dotTex(); this.puff = puffTex();
    this.back = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ vertexShader: BVS, fragmentShader: BFS, uniforms: { map: { value: null }, t: { value: 0 }, dim: { value: .3 }, dark: { value: 0 } } })); this.back.frustumCulled = false; this.back.renderOrder = -9; this.scene.add(this.back);
    // the counter in the picture catches live shadows; people behind it are hidden by an invisible block
    this.sh = new THREE.Mesh(new THREE.PlaneGeometry(5, 1).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .5 })); this.sh.position.set(0, TOP + .002, -.15); this.sh.receiveShadow = true; this.sh.renderOrder = -7;
    this.hide = new THREE.Mesh(new THREE.BoxGeometry(5.2, TOP, 1.0), new THREE.MeshBasicMaterial({ colorWrite: false })); this.hide.position.set(0, TOP / 2, -.15); this.hide.renderOrder = -8; this.scene.add(this.sh, this.hide);
    const K = this.key = new THREE.DirectionalLight('#fff', 1); K.castShadow = true; const s = K.shadow; s.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048); Object.assign(s.camera, { left: -2.1, right: 2.1, top: 1.8, bottom: -1.5, near: .5, far: 8 }); s.bias = -.0006; s.normalBias = .012; s.radius = 4; K.target.position.set(0, 1.2, -.3); this.rim = new THREE.DirectionalLight('#fff', 1); this.rim.position.set(1.8, 2.6, -3); this.rim.target.position.set(0, 1.2, 0); this.scene.add(K, K.target, this.rim, this.rim.target);
    this.props = new THREE.Group(); this.scene.add(this.props); this.people = {}; this.host = null; this.mode = 'home'; this.pos = V(...EYE); this.tgt = V(0, 1.4, 0); this.fov = 46; this.cut = true; this.shake = 0; this.dimTo = .3; this.sprinkle(); this.size(); addEventListener('resize', () => this.size());
  }
  size() { const w = this.w = innerWidth, h = this.h = innerHeight; this.port = h > w * 1.05; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.onSize) this.onSize() }
  pace(ms) { if (ms > 26 && ms < 200) this.slow++; else this.slow = Math.max(0, this.slow - .5); if (this.slow > 70 && this.dpr > .9) { this.dpr = Math.max(.9, this.dpr * .82); this.slow = 0; this.size() } }
  playFov() { const a = this.w / this.h; return a < 1.05 ? cl(62 - (a - .46) * 26, 48, 63) : a < 1.5 ? 48 : 45 }
  // what you can see of an upright plane at depth z: centre and size, in metres
  rect(z = -.2) { const d = EYE[2] - z, f = this.playFov() * Math.PI / 360, h = 2 * d * Math.tan(f), a = this.w / this.h; return { w: Math.min(h * a, 3.4), h, y: EYE[1] + d * Math.tan(PITCH), top: EYE[1] + d * Math.tan(PITCH + f), bot: EYE[1] + d * Math.tan(PITCH - f) } }
  async load(id) {
    if (this.id === id) return; const u = base + 'img/' + id, P = PLACES[id]; const k = this.cache[id] = this.cache[id] || (async () => { const [map, d, env] = await Promise.all([picture(u + '.webp?v=' + VER, this.r), fetch(u + '.depth?v=' + VER).then(r => { if (!r.ok) throw new Error('depth'); return r.arrayBuffer() }), loadHDR(u + '.hdr?v=' + VER)]); const pm = this.pm.fromEquirectangular(env).texture; env.dispose(); return { map, geo: backGeo(new Uint16Array(d)), pm } })();
    let a; try { a = await k } catch (e) { delete this.cache[id]; throw e } for (const o of Object.keys(this.cache)) if (o !== id) { this.cache[o].then(x => { x.map.dispose(); x.geo.dispose(); x.pm.dispose() }).catch(() => { }); delete this.cache[o] }
    this.id = id; this.P = P; this.back.geometry = a.geo; this.back.material.uniforms.map.value = a.map; this.scene.environment = a.pm; this.scene.environmentIntensity = P.env; this.r.toneMappingExposure = Math.pow(2, P.exp); this.key.color.set(P.key[0]); this.key.intensity = P.key[1]; this.key.position.set(...P.key[2]).multiplyScalar(1.25); this.key.position.y += .7; this.rim.color.set(P.rim[0]); this.rim.intensity = P.rim[1]; this.sh.material.opacity = P.shade; this.motes.material.color.set(P.air); this.fogOn = id === 'fog' ? 1 : 0;
  }
  preload(id) { for (const e of ['.webp', '.hdr', '.depth']) fetch(base + 'img/' + id + e + '?v=' + VER).catch(() => { }) }
  async person(n) { if (!this.people[n]) { const g = await loadModel(n); if (!this.people[n]) { const p = this.people[n] = new Person(g); p.name = n; p.root.visible = false; this.scene.add(p.root) } } return this.people[n] }
  // put somebody behind the counter. side: -1 left, 0 middle, 1 right
  async setHost(n, side = 0) { const p = await this.person(n); this.hostSide = side; if (this.host !== p) { if (this.host) { this.host.root.visible = false; this.host.hands = null } this.host = p; p.place(this.hostX(), n === 'gulab' ? -.84 : -.88, 0); p.mood = ''; p.set('rest'); p.bw = 0; p.pop = 0 } return p }
  hostX() { return this.hostSide * (this.port ? 0 : Math.min(1.05, this.rect(-.9).w * .32)) }

  // ---------------------------------------------------------------- sparks, dust, mist, sky lanterns, fireworks
  sprinkle() {
    const N = this.PN = 520; this.pp = new Float32Array(N * 3); this.pc = new Float32Array(N * 3); this.pv = new Float32Array(N * 6); this.pi = 0; const g = this.pg = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.pc, 3)); this.parts = new THREE.Points(g, new THREE.PointsMaterial({ map: this.dot, size: .045, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.parts.frustumCulled = false; this.parts.renderOrder = 12; this.scene.add(this.parts);
    const M = 60, mp = this.mp = new Float32Array(M * 3); this.ms = Array.from({ length: M }, (_, i) => { mp.set([Math.random() * 5 - 2.5, .6 + Math.random() * 2.2, -Math.random() * 5 + .6], i * 3); return Math.random() * 9 }); const mg = this.mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); this.motes = new THREE.Points(mg, new THREE.PointsMaterial({ map: this.dot, size: .022, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.motes.frustumCulled = false; this.scene.add(this.motes);
    this.mist = []; for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puff, color: '#a99be0', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); s.userData = { x: Math.random() * 6 - 3, y: .75 + Math.random() * .9, z: -.95 - Math.random() * 1.8 + (i < 3 ? 1.3 : 0), v: .05 + Math.random() * .10, r: 1.2 + Math.random() * 1.1, near: i < 3 }; s.renderOrder = s.userData.near ? 11 : -3; this.scene.add(s); this.mist.push(s) }
    // paper lanterns let go by other people, far away
    this.sky = []; for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: '#ffb45e', transparent: true, opacity: .9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.userData = { x: Math.random() * 50 - 25, y: Math.random() * 16 + 2, z: -22 - Math.random() * 22, v: .22 + Math.random() * .3, p: Math.random() * 9 }; s.renderOrder = -8.5; this.scene.add(s); this.sky.push(s) } this.fire = 0;
  }
  spark(x, y, z, n, col, sp = .8, o = {}) { const c = new THREE.Color(col), g = o.g ?? 1.1, life = o.life || 1; for (let i = 0; i < n; i++) { const k = this.pi++ % this.PN, a = Math.random() * 6.28, e = Math.random() * 2 - 1, q = Math.sqrt(1 - e * e), s = sp * (.35 + Math.random() * .8); this.pp.set([x, y, z], k * 3); const b = o.bright || 1.4; this.pc.set([c.r * b, c.g * b, c.b * b], k * 3); this.pv.set([Math.cos(a) * q * s, e * s + (o.up ?? sp * .4), Math.sin(a) * q * s * (o.flat ? .15 : 1), life * (.6 + Math.random() * .5), g, 0], k * 6) } }
  party(s = 4) { this.fire = Math.max(this.fire, s) }
  effects(dt) {
    const t = this.t; for (let i = 0; i < this.PN; i++) { const a = i * 6, p = i * 3; if (this.pv[a + 3] <= 0) continue; this.pv[a + 3] -= dt; const d = Math.exp(-dt * 1.9); this.pv[a] *= d; this.pv[a + 1] = this.pv[a + 1] * d - dt * this.pv[a + 4]; this.pv[a + 2] *= d; for (let e = 0; e < 3; e++) { this.pp[p + e] += this.pv[a + e] * dt; this.pc[p + e] *= Math.exp(-dt * 1.9) } if (this.pv[a + 3] <= 0) this.pc.fill(0, p, p + 3) } this.pg.attributes.position.needsUpdate = this.pg.attributes.color.needsUpdate = true;
    this.ms.forEach((s, i) => { const k = i * 3; this.mp[k] += Math.sin(t * .4 + s) * .04 * dt; this.mp[k + 1] += (.03 + .03 * Math.sin(t * .7 + s * 3)) * dt; if (this.mp[k + 1] > 2.9) this.mp[k + 1] = .7 }); this.mg.attributes.position.needsUpdate = true; this.motes.material.opacity = .4 + .15 * Math.sin(t * 1.3);
    const fo = this.fogA = damp(this.fogA || 0, Math.max(this.fogOn, this.fogKick || 0), 1.5, dt); this.fogKick = Math.max(0, (this.fogKick || 0) - dt * .3); for (const s of this.mist) { const u = s.userData; u.x += u.v * dt; if (u.x > 3.4) u.x = -3.4; s.position.set(u.x, u.y + Math.sin(t * .3 + u.r * 5) * .05, u.z); s.scale.setScalar(u.r); s.material.opacity = fo * (u.near ? .10 : .34) * cl((3.4 - Math.abs(u.x)) * 1.2, 0, 1); s.visible = fo > .02 }
    const show = this.id !== 'mirror'; for (const s of this.sky) { const u = s.userData; s.visible = show; u.y += u.v * dt; u.x += .12 * dt; if (u.y > 22) { u.y = 1; u.x = Math.random() * 44 - 24 } s.position.set(u.x + Math.sin(t * .3 + u.p) * .5, u.y, u.z); const k = .42 + .06 * Math.sin(t * 5 + u.p); s.scale.set(k, k * 1.35, 1); s.material.opacity = (this.id === 'fog' ? .35 : .85) * cl(u.y / 4, 0, 1) * cl((22 - u.y) / 6, 0, 1) }
    if (this.fire > 0) { this.fire -= dt; this.fn = (this.fn || 0) - dt; if (this.fn <= 0) { this.fn = .28 + Math.random() * .4; const x = Math.random() * 3.2 - 1.6, y = 2.0 + Math.random() * .8, c = ['#ff5f9a', '#ffb52e', '#2bd0c0', '#a88bff', '#fff0cc'][Math.floor(Math.random() * 5)]; this.spark(x, y, -2.2, 46, c, 1.3, { up: 0, g: .5, life: 1.2, bright: 2 }); if (this.onBang) this.onBang() } }
  }
  project(v) { v0.copy(v).project(this.cam); return { x: v0.x, y: v0.y } }
  // the ray from the eye through a point on the screen, met with an upright plane at z
  toPlane(x, y, z) { v0.set(x, y, .5).unproject(this.cam).sub(this.cam.position); const k = (z - this.cam.position.z) / v0.z; return V(this.cam.position.x + v0.x * k, this.cam.position.y + v0.y * k, z) }

  frame(dt) {
    this.t += dt; if (!this.P) return; const t = this.t, h = this.host, L = this.port; let C, T, F, sp = 3;
    if (this.mode === 'talk' && h) { const y = h.shY + h.obj.position.y; C = v1.set(h.x * .5 + (L ? 0 : .16) + Math.sin(t * .3) * .03, L ? 1.55 : 1.5, L ? 1.35 : 1.62); T = v2.set(h.x + (L ? 0 : .50), L ? Math.min(y - .28, 1.46) : Math.min(1.47, lerp(y, 1.38, .55)), h.z); F = L ? 50 : 39 }
    else if (this.mode === 'home') { C = v1.set(Math.sin(t * .16) * .16, 1.62 + Math.sin(t * .21) * .04, 1.98); T = v2.set(Math.sin(t * .16) * .06, L ? 1.42 : 1.40, 0); F = this.playFov() }
    else { C = v1.set(EYE[0] + Math.sin(t * .4) * .012 + (this.lookX || 0) * .05, EYE[1] + Math.sin(t * .53) * .008 + (this.lookY || 0) * .03, EYE[2]); T = v2.set((this.lookX || 0) * .02, EYE[1] + Math.tan(PITCH) * 2.25, -.2); F = this.playFov(); sp = 5 }
    const f = this.cut ? 1 : 1 - Math.exp(-dt * sp); this.cut = false; this.pos.lerp(C, f); this.tgt.lerp(T, f); this.fov = lerp(this.fov, F, f); this.shake *= Math.exp(-dt * 8); const c = this.cam; c.position.copy(this.pos); c.position.x += Math.sin(t * 71) * this.shake * .02; c.position.y += Math.sin(t * 83) * this.shake * .02; c.lookAt(this.tgt); if (Math.abs(c.fov - this.fov) > .001) { c.fov = this.fov; c.updateProjectionMatrix() } c.updateMatrixWorld();
    const u = this.back.material.uniforms; u.t.value = t; u.dim.value = damp(u.dim.value, this.mode === 'play' ? this.dimTo : .06, 3, dt); u.dark.value = damp(u.dark.value, this.darkTo || 0, 3, dt);
    if (h) { h.root.visible = !(this.mode === 'play' && this.hostHidden); h.pop = Math.min(1, h.pop + dt * 2.2); h.obj.position.y = 0; h.root.position.y = -.9 * (1 - back(h.pop)); const X = this.hostX(); if (Math.abs(h.x - X) > .02) h.x = damp(h.x, X, 4, dt); if (this.mode === 'play' && this.hostLook) h.look.copy(this.hostLook); else h.look.copy(c.position); h.stand(dt); h.update(dt) }
    this.effects(dt); this.r.render(this.scene, c);
  }
}
const v0 = V(), v1 = V(), v2 = V();
