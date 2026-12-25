// What you see: camera, your arm and kettle, glasses on the counter, and the pictures around them.
import * as THREE from 'three';
import { World } from './world.js?v=1';
import { Rig, damp, trim } from './cust.js?v=1';
import { makeKettle, Glass, Stream, FX, TOP, GH, RT, TIP, HANDLE } from './props.js?v=1';
import { GZ } from './game.js?v=1';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export const isTouch = matchMedia('(pointer: coarse)').matches;
const a1 = V(), a2 = V(), a3 = V(), a4 = V(), q1 = new THREE.Quaternion();
export class View {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = THREE.AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setClearColor('#14232e'); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, .05, 1200); this.world = new World(r, this.scene); this.fx = new FX(this.scene); this.stream = new Stream(this.scene); this.dpr = Math.min(devicePixelRatio || 1, 2); this.slow = 0; this.t = 0; this.shake = 0; this.pos = V(0, 1.62, 1.15); this.tgt = V(0, 1.1, -.5); this.fov = 50; this.mode = 'home'; this.cut = true; this.gl = new Map(); this.pool = []; this.tk = 0; this.lean = 0; this.kk = 1;
    const blob = new THREE.MeshBasicMaterial({ map: this.fx.dot, color: '#000', transparent: true, opacity: .5, depthWrite: false, toneMapped: false }); this.blobM = blob; this.blobG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.kb = new THREE.Mesh(this.blobG, blob.clone()); this.kb.position.y = TOP + .0045; this.kb.renderOrder = 2; this.scene.add(this.kb); this.size(); addEventListener('resize', () => this.size());
  }
  size() { const w = innerWidth, h = innerHeight; this.port = h > w * .95; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.cut = true }
  pace(ms) { if (ms > 27 && ms < 200) this.slow++; else this.slow = Math.max(0, this.slow - .5); if (this.slow > 70 && this.dpr > .9) { this.dpr = Math.max(.9, this.dpr * .82); this.slow = 0; this.size(); this.cut = false } }
  setKettle(d) { if (this.ket) this.scene.remove(this.ket); this.ket = makeKettle(d); this.scene.add(this.ket) }
  // Tara's own model with everything but the right arm cut away
  setArm(gltf) {
    const p = this.me = new Rig(gltf, 1.14); p.root.rotation.y = Math.PI; const keep = { foreR: 1, handR: 1 };
    p.obj.traverse(o => { if (!o.isSkinnedMesh || !trim(o, keep, true)) return; o.geometry.morphAttributes = {}; o.morphTargetInfluences = undefined; o.morphTargetDictionary = undefined; o.frustumCulled = false });
    this.sleeve = new THREE.Mesh(new THREE.CylinderGeometry(.060, .112, 1, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#96301f', roughness: .85, side: THREE.DoubleSide, toneMapped: false })); this.sleeve.frustumCulled = false; const hem = new THREE.Mesh(new THREE.TorusGeometry(.0605, .005, 10, 32).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c9962c', roughness: .8, toneMapped: false })); hem.position.y = .5; this.sleeve.add(hem); this.hem = hem; this.scene.add(p.root, this.sleeve); this.sh0 = null;
  }
  showArm(v) { if (this.me) { this.me.root.visible = v; this.sleeve.visible = v } if (this.ket) this.ket.visible = v; this.kb.visible = v }
  // world x on the glasses' line under a point of the screen
  toX(px, py) { a1.set(px / innerWidth * 2 - 1, 0, .5); a2.set(0, TOP + .08, GZ).project(this.cam); a1.y = a2.y; a1.unproject(this.cam).sub(this.cam.position); const k = (GZ - this.cam.position.z) / a1.z; return this.cam.position.x + a1.x * k }
  range() { return (this.toX(innerWidth, 0) - this.toX(0, 0)) / 2 * .86 }
  project(p) { a4.copy(p).project(this.cam); return { x: (a4.x * .5 + .5) * innerWidth, y: (-a4.y * .5 + .5) * innerHeight } }
  // ---- glasses
  glass(g) { let o = this.gl.get(g); if (!o) { o = this.pool.pop(); if (!o) { o = new Glass(); this.scene.add(o.g); o.bl = new THREE.Mesh(this.blobG, this.blobM.clone()); o.bl.renderOrder = 2; o.bl.scale.setScalar(.15); this.scene.add(o.bl) } o.reset(); o.setLine(g.line, g.tol); o.g.visible = o.bl.visible = true; o.in = 0; o.go = 0; o.out = 0; this.gl.set(g, o) } return o }
  drop(g) { const o = this.gl.get(g); if (o && !o.held) o.out = .001 }
  free(g) { const o = this.gl.get(g); if (!o) return; o.g.visible = o.bl.visible = false; o.held = null; this.gl.delete(g); this.pool.push(o) }
  give(g, c) { const o = this.glass(g); o.held = c; c.cup = o.g; o.bl.visible = false }
  clear() { for (const g of [...this.gl.keys()]) { const o = this.gl.get(g); if (o.held) o.held.cup = null; this.free(g) } this.stream.clear() }

  frame(dt, S, C) {        // S: the shift (or null), C: {folk, talk: person talking}
    this.t += dt; const t = this.t, k = S ? S.k : null, W = this.world, fx = this.fx; let P, T, fov;
    if (this.mode === 'talk') { const x = C.talk ? C.talk.x : 0, y = C.talk ? C.talk.shY * C.talk.scale : 1.35; if (this.port) { P = V(Math.sin(t * .3) * .03, 1.60, 1.22); T = V(x, y - .28, -.5); fov = 52 } else { P = V(.02 + Math.sin(t * .3) * .03, 1.60, 1.15); T = V(x - .34 * Math.min(2, this.cam.aspect) * .8, y - .02, -.5); fov = 36 } }
    else if (this.mode === 'home') { P = V(Math.sin(t * .16) * .10, 1.63 + Math.sin(t * .11) * .02, this.port ? 1.42 : 1.16); T = V(Math.sin(t * .16) * .04, this.port ? 1.24 : 1.16, -.6); fov = this.port ? 72 : 58 }
    else { const x = k ? k.x : 0; if (this.port) { P = V(x * .10, 1.72, 1.46); T = V(x * .16, 1.235, -.5); fov = 70 } else { P = V(x * .10, 1.66, 1.14); T = V(x * .16, 1.235, -.5); fov = 55 } const hw = ((this.half || .5) + .01) / Math.max(.5, P.z - GZ); fov = cl(2 * Math.atan(hw / this.cam.aspect) * 57.3, this.port ? 60 : 44, 86) * (innerHeight < 460 ? 1.16 : 1) }
    const e = this.cut ? 1 : 1 - Math.exp(-dt * (this.mode === 'play' ? 4 : 2.4)); this.cut = false; this.pos.lerp(P, e); this.tgt.lerp(T, e); this.fov = lerp(this.fov, fov, e); this.shake *= Math.exp(-dt * 3); this.cam.position.copy(this.pos); this.cam.position.x += Math.sin(t * 67) * this.shake * .010; this.cam.position.y += Math.sin(t * 81) * this.shake * .010; this.cam.lookAt(this.tgt); if (this.cam.fov !== this.fov) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix() } this.cam.updateMatrixWorld();
    // ---- kettle and arm
    if (k && this.ket) {
      const tl = k.tilt * (.50 + .10 * k.h) - .03 * (1 - k.tilt) + Math.sin(t * 31) * k.shake * .20, K = this.ket; K.rotation.set(0, .30, 0); K.rotation.order = 'YZX'; K.rotation.z = tl; K.updateMatrixWorld(true); a1.copy(TIP).applyQuaternion(K.quaternion); K.position.set(k.tipx - a1.x, k.tipy - a1.y + Math.sin(t * 1.7) * .003 * (1 - k.tilt) + Math.abs(Math.sin(t * 27)) * k.shake * .03, GZ - a1.z); K.updateMatrixWorld(true);
      const gold = S.kadak > 0, gm = this.gm = damp(this.gm || 0, gold ? 1 : 0, 6, dt); for (const m of K.userData.mats) { m.emissive.set('#ff9a1f'); m.emissiveIntensity = gm * (.30 + .12 * Math.sin(t * 9)) } this.stream.m.emissive.set(gold ? '#ffae2b' : '#74400f'); this.stream.m.emissiveIntensity = gold ? .8 : .4;
      this.kb.position.x = K.position.x; this.kb.position.z = GZ + .02; const hh = K.position.y - TOP; this.kb.scale.set(.30 + hh * .3, 1, .24 + hh * .3); this.kb.material.opacity = cl(.42 - hh * .7, 0, .42);
      if (this.me) {
        const m = this.me, B = m.B; const hp = K.localToWorld(a2.copy(HANDLE)); if (!this.sh0) { m.root.position.set(0, 0, 0); m.root.updateMatrixWorld(true); this.sh0 = B.armR.getWorldPosition(V()) } const sx = hp.x + .26, sy = hp.y - .17, sz = hp.z + .36; m.root.position.set(sx - this.sh0.x, sy - this.sh0.y, sz - this.sh0.z); m.root.updateMatrixWorld(true);
        const iq = m.root.getWorldQuaternion(q1).invert(); a1.copy(hp); m.root.worldToLocal(a1); a3.set(-1, 0, 0).applyQuaternion(K.quaternion).applyQuaternion(iq); a4.set(0, -1, 0).applyQuaternion(K.quaternion).applyQuaternion(iq); m.hold(a1, a3, a4, PE); m.root.updateMatrixWorld(true);
        const el = B.foreR.getWorldPosition(a1), sh = B.armR.getWorldPosition(a2); a3.subVectors(sh, el).normalize(); a4.copy(el).addScaledVector(a3, -.02); const end = a2.set(sx + .44, sy - .42, sz + .75), L = a4.distanceTo(end); this.sleeve.position.copy(a4).add(end).multiplyScalar(.5); this.sleeve.quaternion.setFromUnitVectors(UP, a3.subVectors(a4, end).normalize()); this.sleeve.scale.set(1, L, 1); this.hem.scale.set(1, 1 / L, 1);
      }
    }
    // ---- glasses
    this.tk += dt; const puff = this.tk > .16; if (puff) this.tk = 0; const col = W.P ? W.P.steam : '#fff';
    if (S) {
      for (const g of S.glasses()) this.glass(g); for (const [g, o] of this.gl) {
        const G = o.g; if (o.held) { o.lvl = Math.max(.05, g.lvl * (1 - cl((o.held.state === 'drink' ? o.held.st : 2) / 1.1, 0, 1) * .8)); o.froth = cl((g.fr || 0) / Math.max(.05, g.lvl), 0, 1); o.draw(dt, t, 'done'); if (o.held.state === 'away') { o.held.cup = null; this.free(g) } continue }
        o.in = Math.min(1, o.in + dt * 5); const u = 1 - Math.pow(1 - o.in, 3), od = g.slot.order, sv = od && od.g.includes(g) && od.state === 'served'; if (sv || o.go) o.go = Math.min(1, o.go + dt * 4.4); const s = o.go * o.go * (3 - 2 * o.go); if (o.out) { o.out += dt * 5; if (o.out >= 1) { this.free(g); continue } }
        const jig = this.rumble ? Math.sin(t * 52 + g.x * 9) * this.rumble * .0018 : 0; G.position.set(g.x + jig, TOP + .001 + (1 - u) * .10 + Math.abs(jig), lerp(g.z, -.13, s)); G.scale.setScalar(o.out ? 1 - o.out : lerp(.5, 1, u)); G.rotation.z = g.st === 'spoil' ? Math.sin(g.sp * 26) * .10 * (1 - g.sp) : 0; o.bl.position.set(G.position.x, TOP + .0045, G.position.z); o.bl.material.opacity = .55 * u * (o.out ? 1 - o.out : 1);
        o.lvl = damp(o.lvl, g.st === 'spoil' ? Math.max(0, 1 - g.sp * 1.9) : g.lvl, g.st === 'spoil' ? 30 : 40, dt); o.froth = cl((g.fr || 0) / Math.max(.05, g.lvl), 0, 1); if (g.hit < .05) o.wob = 1; o.spice = damp(o.spice, g.mix ? 1 : 0, 6, dt); const p = g.pred ?? g.lvl, d = p - g.line; o.draw(dt, t, g.st !== 'fill' ? 'done' : Math.abs(d) <= g.tol * .72 ? 'stop' : d > 0 ? 'over' : p > .04 && d > -.24 ? 'go' : 'idle');
        if (puff && g.lvl > .1 && Math.random() < .55) fx.steam(G.position.x, TOP + GH * (g.lvl * .9 + .1), G.position.z, .55, col, .30);
      }
      if (puff && k) { if (Math.random() < .5) fx.steam(this.ket.position.x, this.ket.position.y + .16, GZ, .55, col, .22); if (k.shake > .2) for (let i = 0; i < 2; i++) fx.steam(this.ket.position.x + (Math.random() - .5) * .1, this.ket.position.y + .16, GZ, 1, col, .5) }
    }
    if (puff) fx.steam(-1.16 + (Math.random() - .5) * .22, TOP + .32, .17 + (Math.random() - .5) * .2, 1.7, col, .34); this.rumble = Math.max(0, (this.rumble || 0) - dt * .28); if (this.rumble > .3) this.shake = Math.max(this.shake, this.rumble * .35);
    W.wind = S ? S.wind : Math.sin(t * .5) * .4; this.stream.draw(t); fx.update(dt, W.wind);
    const look = k ? a2.set(k.x, 1.18, GZ) : null; for (const c of C.folk || []) if (!c.free || c === C.talk) c.update(dt, { look: c === C.talk ? this.cam.position : c.state === 'wait' && c.mad < .72 ? (Math.sin(c.t * .5 + c.seed * 9) > .1 ? look : this.cam.position) : c.state === 'take' || c.state === 'drink' ? (c.cupAt || look) : this.cam.position, cup: c.cupAt });
    W.update(dt); this.r.render(this.scene, this.cam);
  }
}
const UP = V(0, 1, 0), PE = V(-.8, -.9, -.35);
