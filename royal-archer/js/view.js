// The stage: places, people watching, flames, water, and the camera (over the shoulder, along the arrow, behind the flight).
import * as THREE from 'three';
import { Gfx, AIR, HK, HZ, isTouch } from './gfx.js?v=1';
import { loadSurf, loadFort } from './fort.js?v=1';
import { PLACES } from './places.js?v=1';
import { makeCrowd } from './crowd.js?v=1';
import { Water } from './water.js?v=1';
import { Fx, Flames, PX } from './fx.js?v=1';
import { Shards } from './props.js?v=1';
import { Archer, loadModel, clamp, lerp, ss, damp, OPEN } from './archer.js?v=1';
import { rng } from './geo.js?v=1';
export { isTouch };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180;
export const FLOOR = { village: .07, court: .03, lake: .03, night: .03 }, LAKE = -1.05;
export const dirOf = (yaw, pitch, o = V()) => o.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
// the archer in your hands is drawn through her own lens, so that zooming in on a target does not blow up the bow
export function heroize(o) { o.traverse(m => { if (!m.isMesh || m.material.heroic) return; const a = m.material, c = a.clone(); c.heroic = true; c.onBeforeCompile = s => { a.onBeforeCompile(s); s.uniforms.HK = HK; s.uniforms.HZ = HZ; s.vertexShader = 'uniform float HK, HZ;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.xy *= HK; gl_Position.z = mix(gl_Position.z, gl_Position.z * .05 - .95 * gl_Position.w, HZ);') }; const k = a.customProgramCacheKey() + 'H'; c.customProgramCacheKey = () => k; c.userData = a.userData; m.material = c }) }
const SILK = ['#e8531f', '#f0a321', '#c9302c', '#1f8a86', '#7c2a6d', '#f6ead0', '#d8467a', '#2f5fa8', '#5f8f2f'], TURB = ['#e8531f', '#f0a321', '#c9302c', '#d8467a', '#f6ead0', '#1f8a86', '#e8d24a'];

export class View {
  constructor(canvas) {
    const q = +(new URLSearchParams(location.search).get('q') ?? (isTouch ? 1 : 2)); const g = this.g = new Gfx(canvas, q); this.scene = g.scene; this.cam = g.cam; this.r = g.r; this.fx = new Fx(g); this.shards = new Shards(g.scene); this.flames = null; this.actors = {}; this.mode = 'home'; this.cut = true; this.look = V(0, 1.4, -20); this.pos = V(0, 1.6, 2); this.fov = 48; this.shake = 0; this.t = 0; this.aimK = 0;
    g.sun.shadow.camera.left = g.sun.shadow.camera.bottom = -4.5; g.sun.shadow.camera.right = g.sun.shadow.camera.top = 4.5; g.sun.shadow.mapSize.set(q > 1 ? 2048 : 1024, q > 1 ? 2048 : 1024); this.sunAt = V(0, 0, 0);
    const c = this.catch = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: '#1a0f18', opacity: .42, transparent: true, depthWrite: false, fog: false })); c.receiveShadow = true; c.renderOrder = 2; g.scene.add(c);
    g.onSize = () => { if (this.water) this.water.size(g.W, g.H) }; addEventListener('resize', () => g.size()); addEventListener('orientationchange', () => setTimeout(() => g.size(), 300));
  }
  async load(name) {
    if (this.place === name) return; const g = this.g; await loadSurf(g.r, isTouch && Math.min(screen.width, screen.height) < 700); const [m] = await Promise.all([loadFort(name)]); this.unload(); this.lampF = null; await g.setPlace(PLACES[name]); this.place = name; this.P = PLACES[name]; this.fort = m; m.userData.u.fogColor.value = g.scene.fog.color; g.scene.add(m); const h = m.userData.h, M = h.marks; this.floor = FLOOR[name]; this.catch.position.y = this.floor + .012; this.catch.material.opacity = name === 'night' ? .3 : .42;
    const F = M.flames || [], T = M.fires || []; this.flames = new Flames(F.length + T.length + 60, 1); const pr = (l, k) => { for (let i = 0; i < l.length; i++) { const e = l[i]; if (e.length === 4) this.flames.add(e[0], e[1], e[2], e[3] * k) } }; pr(F, .9); pr(T, 1.1); g.scene.add(this.flames.o); this.base = this.flames.n; this.fx.bright = name === 'night' ? .5 : name === 'lake' ? 1.6 : 2.2;
    if (name === 'lake') { this.water = new Water(g, LAKE); this.water.setPlace(this.P); this.water.hide.push(this.fx.o, this.catch) }
    if (M.glow) { const p = new Float32Array(M.glow.flat()), G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.glow = new THREE.Points(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: PX, uT: AIR.uT }, vertexShader: 'uniform float px, uT; varying float f; void main(){ vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = max(px * .42 / -v.z, 2.2); f = .75 + .25 * sin(uT * (3. + fract(position.x * 7.3) * 5.) + position.z * 9.); }', fragmentShader: 'varying float f; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(2.4, 1.15, .32) * pow(max(1. - d, 0.), 1.6) * f, 1.); }' })); this.glow.frustumCulled = false; this.glow.renderOrder = 6; g.scene.add(this.glow) }
    // the people watching
    const R = rng(11), near = [[], []], far = [[], []]; if (name === 'night') for (const c of h.crowd) for (const bz of [-14, -44]) { const d = Math.abs(c[2] - bz); if (d < 4.8 && Math.hypot(Math.abs(c[0]) - 10.1, d) < 4.8) c[0] = Math.sign(c[0]) * (10.1 - Math.sqrt(4.8 * 4.8 - d * d)) }   // keep clear of the round bastions
    for (const [x, y, z, ry] of h.crowd) { const w = R() < .48 ? 1 : 0, d = Math.hypot(x, z), l = (d < (g.q > 1 ? 24 : 14) ? near : far)[w], s = (w ? .95 : 1.0) * (.94 + R() * .10); l.push({ m: new THREE.Matrix4().compose(V(x, y + (name === 'village' ? 0 : .01), z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(s, s, s)), clip: 'stand', phase: R(), rate: .28 + R() * .05, tone: .8 + R() * .45, c1: w ? SILK[Math.floor(R() * SILK.length)] : ['#fbf3e2', '#fbf3e2', '#f0e0bb', '#e7d3f0', '#cfe3e6', '#f3c98d'][Math.floor(R() * 6)], c2: (w ? SILK : TURB)[Math.floor(R() * 7)] }) }
    this.crowd = await Promise.all([['man', 0, near[0]], ['woman', 0, near[1]], ['man', 1, far[0]], ['woman', 1, far[1]]].filter(a => a[2].length).map(async a => { const o = await makeCrowd(a[0], a[1], a[2]); o.userData.list = a[2]; o.userData.now = a[2].map(() => 0); o.userData.want = a[2].map(() => ['stand', 0]); g.scene.add(o); return o })); this.cp = 0; this.fx.clear(); this.shards.clear();
  }
  unload() { const s = this.scene, f = o => { if (o) { s.remove(o); o.geometry && o.geometry.dispose(); o.material && o.material.dispose && o.material.dispose() } }; if (this.fort) { s.remove(this.fort); this.fort.userData.free() } if (this.flames) f(this.flames.o); f(this.glow); this.glow = null; if (this.water) { this.water.free(); this.water = null } for (const c of this.crowd || []) { s.remove(c); c.userData.free() } this.crowd = [] }
  // everybody (or some) does something for d seconds
  mood(clip, d = 2.4, share = 1) { for (const o of this.crowd || []) o.userData.want.forEach((w, i) => { if (Math.random() < share) { w[0] = clip; w[1] = this.t + d * (.7 + Math.random() * .6); w[2] = this.t + Math.random() * .45 } }) }
  tickCrowd(dt) { for (const o of this.crowd || []) { const u = o.userData; u.u.phase.value += dt * 3.0; let ch = false; u.want.forEach((w, i) => { const c = w[2] > this.t ? u.now[i] : w[1] > this.t ? w[0] : 'stand'; if (c !== u.now[i]) { u.now[i] = c; const a = u.A; a[i * 4 + 1] = u.clip(c); a[i * 4 + 3] = c === 'stand' ? .10 + (i % 5) * .012 : c === 'clap' ? .55 + (i % 7) * .03 : .42 + (i % 7) * .025; ch = true } }); if (ch) o.geometry.attributes.iA.needsUpdate = true } }
  async person(name, opt = {}) { const k = name + (opt.key || ''); if (!this.actors[k]) { const g = await loadModel(name); this.actors[k] = this.actors[k] || new Archer(g, opt); if (opt.hero) heroize(this.actors[k].root) } const a = this.actors[k]; if (!a.root.parent) this.scene.add(a.root); return a }
  // stance: feet sideways to the target
  static stanceYaw(d) { return Math.atan2(d.x, d.z) - Math.PI / 2 + OPEN }
  get portrait() { return innerWidth < innerHeight }
  wide(f) { const a = innerWidth / innerHeight; return a >= 1 ? f : 2 * Math.atan(Math.tan(f * D / 2) * Math.min(1.75, .86 / a)) / D }
  project(p) { const v = _v.copy(p).project(this.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, z: v.z } }
  // s: { mode, dir, eye, zoom, k (0 rest .. 1 along the arrow), arrow, foe ... }
  camera(dt, s) {
    const m = s.mode || this.mode, P = this.pos, L = this.look; let p = _p, l = _l, f = 48, k = 7, snap = this.cut; HK.value = 1; HZ.value = 0; this.sunAt.set(0, 0, 0);
    if (m === 'aim') {
      const d = s.dir, h = s.hero, y0 = h.root.position.y, sc = h.scale * h.hipY / .95, e = ss(s.k), rt = _r.set(-d.z, 0, d.x).normalize(), fl = _f.set(d.x, 0, d.z).normalize(), po = this.portrait; const eye = _e.copy(h.root.position).add(_t.set(0, 1.515 * sc, 0)); if (h.anchorW) { eye.y = h.root.position.y + (this.ay = damp(this.ay || 1.5, h.anchorW.y - h.root.position.y, 12, dt)) + .088; eye.x = h.anchorW.x; eye.z = h.anchorW.z } eye.addScaledVector(d, -.15).addScaledVector(rt, -.042); p.copy(h.root.position).addScaledVector(fl, po ? -2.05 : -1.75).addScaledVector(rt, po ? .42 : .70); p.y = y0 + 1.72 * sc - d.y * 1.2; p.lerp(eye, e); const rest = this.wide(50); f = lerp(rest, this.wide(s.zoom), ss(s.k * 1.05 - .05)); l.copy(p).addScaledVector(d, 20); const hf = lerp(rest, this.wide(54), e); if (f < hf - .01) { HK.value = Math.tan(f * D / 2) / Math.tan(hf * D / 2); HZ.value = 1 } h.headless(e > .55); snap = snap || this.last === 'aim'; this.sunAt.copy(h.root.position)
    } else if (m === 'fly') {
      const a = s.arrow, d = _t.copy(a.v).normalize(); if (a.live) { this.fd = this.fd || V(); this.fd.copy(d); if (this.last !== 'fly' || !this.fp) { this.fp = (this.fp || V()).copy(a.p).addScaledVector(d, -.6); snap = true } this.fp.copy(a.p).addScaledVector(d, -1.15).add(_e.set(.20, .30, 0)); p.copy(this.fp); l.copy(a.p).addScaledVector(d, 6); f = this.wide(46); k = 30 } else { const c = a.at, q = this.fd; p.copy(c).addScaledVector(q, -2.6 * (s.far || 1)).add(_e.set(.42, .30, 0)); l.copy(c); f = this.wide(40); k = 5 } this.sunAt.copy(a.live ? a.p : a.at)
    } else if (m === 'foe') { const h = s.foe, d = s.dir, y0 = h.root.position.y; const rt = _r.set(-d.z, 0, d.x).normalize(); p.copy(h.root.position).addScaledVector(d, this.portrait ? -2.1 : -1.9).addScaledVector(rt, this.portrait ? .8 : 1.35); p.y = y0 + 1.62; l.copy(h.root.position).addScaledVector(d, 7).addScaledVector(rt, -.15); l.y = y0 + 1.35; f = this.wide(48); k = 4; snap = snap || this.last === 'fly' || this.last === 'aim'; this.sunAt.copy(h.root.position) }
    else if (m === 'talk') { const h = s.talk, y0 = h.root.position.y, u = Math.sin(this.t * .22) * .12, H = h.shY * h.scale; const po = this.portrait, yaw = h.root.rotation.y; const fx = Math.sin(yaw + .30 + u), fz = Math.cos(yaw + .30 + u); p.set(h.root.position.x + fx * (po ? 2.05 : 2.0), y0 + H + .06, h.root.position.z + fz * (po ? 2.05 : 2.0)); l.copy(h.root.position); l.y = y0 + H + (po ? -.42 : .02); if (!po) { l.x -= fz * .46; l.z += fx * .46 } f = this.wide(36); k = 3; this.sunAt.copy(h.root.position) }
    else if (m === 'home') { const h = s.talk, y0 = h.root.position.y, u = Math.sin(this.t * .16) * .16, po = this.portrait, yaw = h.root.rotation.y; const a = yaw + .35 + u, r = po ? 2.7 : 2.9; p.set(h.root.position.x + Math.sin(a) * r, y0 + 1.22, h.root.position.z + Math.cos(a) * r); l.copy(h.root.position); l.y = y0 + (po ? 1.12 : 1.16); const sd = s.over ? -1 : 1; if (!po) { l.x -= Math.cos(a) * .78 * sd; l.z += Math.sin(a) * .78 * sd } else if (s.over) l.y -= .62; f = this.wide(po && s.over ? 50 : 44); k = 3; this.sunAt.copy(h.root.position) }
    else if (m === 'at') { p.copy(s.from); l.copy(s.to); f = this.wide(s.fov || 45); k = s.speed || 2 }
    if (m !== 'aim' && s.hero) s.hero.headless(false); const wasAim = this.last === 'aim'; if (m !== this.last && m !== 'aim') this.k0 = 0; if (snap || (wasAim && m === 'fly')) { P.copy(p); L.copy(l); this.fov = f } else { const e = 1 - Math.exp(-k * dt); P.lerp(p, e); L.lerp(l, e); this.fov += (f - this.fov) * e } this.cut = false; this.last = m;
    this.shake *= Math.exp(-7 * dt); this.cam.position.copy(P); if (this.shake > .01) this.cam.position.add(_e.set(Math.sin(this.t * 71), Math.sin(this.t * 83 + 1), 0).multiplyScalar(this.shake * .02)); this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); this.cam.lookAt(L);
  }
  draw(dt) {
    const g = this.g; this.t += dt; AIR.uT.value += dt; this.tickCrowd(dt); this.shards.update(dt); this.fx.flush(); PX.value = g.H / (2 * Math.tan(g.cam.fov * D / 2)); this.catch.position.x = this.sunAt.x; this.catch.position.z = this.sunAt.z; g.sun.target.position.copy(this.sunAt); g.sun.position.copy(this.sunAt).addScaledVector(g.lightD, 40); this.cam.updateMatrixWorld();
    if (this.water) { this.water.reflect() } g.render();
  }
  // v: how much of the Lamp's light falls on the fort; keep: the Lamp goes on burning after the contest is cleared away
  lamp(v, keep = false) {
    if (!this.fort) return; this.fort.userData.u.lit.value = v; const m = this.fort.userData.h.marks.lamp; if (!m || !keep && !this.lampF) return;
    if (!this.lampF) this.lampF = [[0, .3, 5.2], [-.9, 0, 3.4], [.9, 0, 3.4], [0, -.1, 4]].map(([x, y, s]) => this.flames.add(m[0] + x, m[1] + y, m[2] + .4, s, 0)); for (const i of this.lampF) this.flames.s[i * 2 + 1] = keep ? 1 : 0; this.flames.touch();
  }
}
const _v = V(), _p = V(), _l = V(), _r = V(), _f = V(), _e = V(), _t = V();
