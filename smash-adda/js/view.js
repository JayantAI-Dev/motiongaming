// What you see: renderer, camera, your own arm and racket, the ball with its spin trail, sparks.
import * as THREE from 'three';
import { Person, makeRacket, frame, damp, HANDLE } from './person.js?v=1';
import { World } from './world.js?v=1';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const COL = { none: '#ffffff', top: '#ff8a2a', back: '#3fa9ff', side: '#b56bff', smash: '#ffd84a', bij: '#aef1ff' };
const touch = matchMedia('(pointer: coarse)').matches;

export class View {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = THREE.AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setClearColor('#0c2420');
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(46, 1, .05, 1200); this.world = new World(r, this.scene); this.dpr = Math.min(devicePixelRatio || 1, 2); this.slowN = 0; this.shake = 0; this.pos = V(0, 1.62, 3.05); this.tgt = V(0, .95, -1.2); this.fov = 46; this.mode = 'play'; this.t = 0;
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(.0225, 24, 16), new THREE.MeshStandardMaterial({ color: '#fff', roughness: .45, emissive: '#fff', emissiveIntensity: .16 })); this.ball.castShadow = true; this.scene.add(this.ball);
    // printed line on the ball, so you can see it spin
    const st = new THREE.Mesh(new THREE.TorusGeometry(.0224, .0014, 6, 32), new THREE.MeshStandardMaterial({ color: '#d4501e' })); this.ball.add(st);
    const c = document.createElement('canvas'); c.width = c.height = 64; let g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); this.dot = new THREE.CanvasTexture(c);
    const sp = (o = {}) => new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0, ...o }));
    this.glow = sp(); this.scene.add(this.glow);
    const c2 = document.createElement('canvas'); c2.width = c2.height = 128; g = c2.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke(); this.ring = sp({ map: new THREE.CanvasTexture(c2), blending: THREE.NormalBlending, depthTest: false }); this.scene.add(this.ring); this.ring.renderOrder = 8;
    // trail
    const N = this.TN = 64, tg = this.tg = new THREE.BufferGeometry(); this.tp = new Float32Array(N * 6); this.tc = new Float32Array(N * 8); tg.setAttribute('position', new THREE.BufferAttribute(this.tp, 3)); tg.setAttribute('color', new THREE.BufferAttribute(this.tc, 4)); const ix = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) } tg.setIndex(ix);
    this.trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); this.trail.frustumCulled = false; this.trail.renderOrder = 6; this.scene.add(this.trail);
    // soft shadows under people's feet
    this.blob = []; const bg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), bm = new THREE.MeshBasicMaterial({ map: this.dot, color: '#000', transparent: true, opacity: .62, depthWrite: false, toneMapped: false }); for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(bg, bm); m.renderOrder = -1; m.visible = false; this.scene.add(m); this.blob.push(m) }
    // sparks
    const P = this.PN = 140, pg = this.pg = new THREE.BufferGeometry(); this.pp = new Float32Array(P * 3); this.pc = new Float32Array(P * 3); this.pv = new Float32Array(P * 4); pg.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(this.pc, 3)); this.pi = 0; this.parts = new THREE.Points(pg, new THREE.PointsMaterial({ map: this.dot, size: .035, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.parts.frustumCulled = false; this.parts.renderOrder = 7; this.scene.add(this.parts);
    // lightning for the Bijli smash
    this.bolt = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(96 * 3), 3)), new THREE.LineBasicMaterial({ color: '#c9f6ff', transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); this.bolt.frustumCulled = false; this.bolt.renderOrder = 7; this.scene.add(this.bolt);
    this.cc = {}; for (const k in COL) this.cc[k] = new THREE.Color(COL[k]); this.face = 0; this.rq = new THREE.Quaternion(); this.stroke = 0; this.dir = [0, 1]; this.size(); addEventListener('resize', () => this.size());
  }
  size() { const w = innerWidth, h = innerHeight; this.port = h > w; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix() }
  // drop resolution if the device can't keep up
  pace(ms) { if (ms > 26 && ms < 200) this.slowN++; else this.slowN = Math.max(0, this.slowN - .5); if (this.slowN > 70 && this.dpr > .9) { this.dpr = Math.max(.9, this.dpr * .82); this.slowN = 0; this.size() } }
  setRacket(d) { if (this.mine) this.scene.remove(this.mine); this.mine = makeRacket({ ...d, front: d.back, back: d.front }); this.scene.add(this.mine); if (this.me) this.me.rk = null }
  // your arm: Mishti's own model with everything but the racket arm cut away
  setArm(gltf) {
    const p = this.me = new Person(gltf, {}); p.root.rotation.y = Math.PI; p.root.scale.setScalar(1.12); const keep = { armR: 1, foreR: 1, handR: 1 };
    p.obj.traverse(o => {
      if (!o.isSkinnedMesh) return; const g = o.geometry, ix = g.index, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ok = i => { let s = 0; for (let k = 0; k < 4; k++) if (keep[o.skeleton.bones[si.getComponent(i, k)].name]) s += sw.getComponent(i, k); return s > .5 };
      const out = []; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (ok(a) && ok(b) && ok(c)) out.push(a, b, c) } if (!out.length) { o.visible = false; return } const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(out); o.geometry = n; o.morphTargetInfluences = undefined; o.morphTargetDictionary = undefined; o.frustumCulled = false; o.castShadow = true;
    });
    // a longer sleeve, so the arm runs out of the picture instead of ending at the shoulder
    const u = p.L.R.ud, sl = new THREE.Mesh(new THREE.CylinderGeometry(.050, .085, .62, 24), new THREE.MeshStandardMaterial({ color: '#2f9c86', roughness: .85 })); sl.quaternion.setFromUnitVectors(YY, u); sl.position.copy(u).multiplyScalar(.075 - .31); p.B.armR.add(sl);
    this.scene.add(p.root);
  }
  // follow = {pad, swing (1..0), kind, dir:[vx,vy]}
  arm(dt, pad, sw, o) {
    const R = this.mine; if (!R) return; const bx = pad.x * .45 - .06, side = pad.x - bx; if (this.face > -.5 ? side < -.05 : side < .06) this.face = -1; else this.face = 1; const f = this.face, d = this.dir;
    if (sw > .92 && o) { const m = Math.hypot(o[0], o[1]) || 1; d[0] = o[0] / m; d[1] = o[1] / m }
    // the swing: a quick arc through the ball and back
    const u = 1 - sw, arc = sw > 0 ? Math.sin(Math.min(1, u * 1.6) * Math.PI) * (u < .62 ? 1 : 0) : 0, a2 = this.stroke = damp(this.stroke, arc, 30, dt);
    const px = pad.x + d[0] * a2 * .20, py = pad.y + d[1] * a2 * .16, pz = pad.z - a2 * .20;
    const up = V(f * .62 + d[0] * a2 * .4, .62 + (d[1] > 0 ? a2 * .35 : -a2 * .3), -.42 + a2 * .1), fc = V(-d[0] * .12 - side * .15 + d[0] * a2 * -.35, (d[1] > 0 ? -.10 - a2 * .22 : .28), -1); if (f < 0) fc.negate();
    frame(up, fc, q1); this.rq.slerp(q1, 1 - Math.exp(-dt * 16)); R.quaternion.copy(this.rq); R.position.set(px, py, pz);
    const p = this.me; if (!p) return; const root = p.root; t1.set(0, HANDLE, 0).applyQuaternion(this.rq).add(R.position);      // palm in the world
    root.rotation.set(0, Math.PI, 0); const iq = q2.setFromAxisAngle(YY, Math.PI); q3.copy(iq).invert().multiply(this.rq).multiply(p.gripInv);      // hand turn, in body space
    // the shoulder trails below and behind, out of the picture
    const sx = lerp(px, bx, .75) + .16, sy = py - .42, sz = pz + (this.port ? .46 : .40); const so = V(-p.rest.armR.x, 0, 0); root.position.set(sx - .17, sy - p.shY * 1.12, sz); p.B.hips.position.set(0, p.hipY, 0); root.updateMatrixWorld(true);
    t2.copy(p.palm).applyQuaternion(q3); const w = root.worldToLocal(t1).sub(t2); p.arm('R', w, q3, t3.set(-.7, -.8, -.2), true); root.updateMatrixWorld(true);
    // the arm can't stretch: carry the whole shoulder along so the hand really holds the grip
    const h = p.B.handR; h.getWorldPosition(t4); h.getWorldQuaternion(q4); t5.copy(p.palm).multiplyScalar(1.12).applyQuaternion(q4).add(t4); t1.set(0, HANDLE, 0).applyQuaternion(this.rq).add(R.position).sub(t5); root.position.add(t1);
  }
  showMine(v) { if (this.mine) this.mine.visible = v; if (this.me) this.me.root.visible = v }
  spark(x, y, z, n, col, sp = 1.2) { const c = this.cc[col] || new THREE.Color(col); for (let i = 0; i < n; i++) { const k = this.pi++ % this.PN; this.pp.set([x, y, z], k * 3); this.pc.set([c.r, c.g, c.b], k * 3); const a = Math.random() * 6.28, e = Math.random() * 2 - 1, s = sp * (.3 + Math.random()); this.pv.set([Math.cos(a) * s, e * s + .5, Math.sin(a) * s, 1], k * 4) } }
  zap(a, b) { const p = this.bolt.geometry.attributes.position; let n = 0; for (let s = 0; s < 3; s++) { let px = a.x, py = a.y, pz = a.z; for (let i = 1; i <= 16; i++) { const u = i / 16, j = Math.sin(u * Math.PI) * .10, x = lerp(a.x, b.x, u) + (Math.random() - .5) * j, y = lerp(a.y, b.y, u) + (Math.random() - .5) * j, z = lerp(a.z, b.z, u); p.setXYZ(n++, px, py, pz); p.setXYZ(n++, x, y, z); px = x; py = y; pz = z } } p.needsUpdate = true; this.bolt.material.opacity = 1 }
  project(p, o = V()) { o.copy(p).project(this.cam); return { x: (o.x * .5 + .5) * innerWidth, y: (-o.y * .5 + .5) * innerHeight } }

  frame(dt, S) {   // S: {m, rival, folk, look, calm}
    this.t += dt; const m = S.m, b = m.b, on = m.ballOn, w = this.world;
    // ---- camera
    let P, T, fov; const pad = m.vis; if (this.mode === 'talk') { const x = S.rival ? S.rival.x : 0; const wide = this.cam.aspect > 1.2; P = V(.05 + Math.sin(this.t * .3) * .04, 1.60, 3.02); T = V(x - (wide ? .30 * this.cam.aspect : 0), wide ? .98 : .52, -2.0); fov = wide ? 23 : 38.5 }
    else if (this.mode === 'home') { P = V(Math.sin(this.t * .17) * .42, 1.72 + Math.sin(this.t * .11) * .10, 3.12); T = V(Math.sin(this.t * .17) * .1, 1.0, -1.4); fov = this.port ? 66 : 48 }
    else if (this.port) { P = V(pad.x * .46, 1.93, 3.34); T = V(pad.x * .52, 1.04, -.9); fov = 63 } else { P = V(pad.x * .24, 1.66, 3.14); T = V(pad.x * .12, .93, -1.2); fov = 46 }
    // whatever happens, keep the paddle inside the picture
    if (this.mode === 'play') { const lim = Math.max(.12, Math.tan(fov * Math.PI / 360) * this.cam.aspect * 1.66 - .14), s = pad.x - P.x - cl(pad.x - P.x, -lim, lim); P.x += s; T.x += s }
    const k = this.cut ? 1 : 1 - Math.exp(-dt * (this.mode === 'play' ? 8 : 2.6)); this.cut = false; this.pos.lerp(P, k); this.tgt.lerp(T, k); this.fov = lerp(this.fov, fov, k); this.shake *= Math.exp(-dt * 9);
    this.cam.position.copy(this.pos); this.cam.position.x += Math.sin(this.t * 71) * this.shake * .02; this.cam.position.y += Math.sin(this.t * 83) * this.shake * .02; this.cam.lookAt(this.tgt); if (this.cam.fov !== this.fov) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix() }
    // ---- ball
    this.ball.visible = on; this.ball.position.set(b.x, b.y, b.z); const ws = Math.hypot(b.wx, b.wy, b.wz); if (ws > 1) this.ball.rotateOnWorldAxis(t1.set(b.wx, b.wy, b.wz).normalize(), cl(ws * dt * .25, 0, .9));
    const hot = m.plan && m.high && m.state === 'rally', near = m.input.mode === 'swing' && m.plan && m.state === 'rally' && m.plan.t / m.ts < (m.input.assist ? m.win : .4), now = near && m.plan.t / m.ts < .09, g = this.glow; g.position.copy(this.ball.position); const go = !on ? 0 : m.spinCol === 'bij' ? .9 : hot ? .75 + Math.sin(this.t * 22) * .2 : now ? 1 : near ? .5 : .22; g.material.opacity = go; g.material.color.copy(this.cc[hot ? 'smash' : m.spinCol] || this.cc.none); g.scale.setScalar(m.spinCol === 'bij' ? .30 : hot ? .20 : now ? .24 : near ? .15 : .085);
    // ---- where and when to meet it
    const pl = m.plan, rg = this.ring; if (pl && m.state === 'rally' && !m.auto && m.input.mode === 'direct') { const l = pl.t / m.ts; rg.position.set(pl.x, pl.y, pl.z); rg.scale.setScalar(.16 + cl(l, 0, 1) * .5); rg.material.opacity = cl(1 - l * 1.1, 0, .75); rg.material.color.copy(this.cc[hot ? 'smash' : m.spinCol]) } else rg.material.opacity = 0;
    // ---- trail
    const tr = m.trail, n = Math.min(tr.length, this.TN), cp = this.cam.position, wd = (m.spinCol === 'bij' ? .030 : .017); for (let i = 0; i < this.TN; i++) { const q = tr[tr.length - n + Math.min(i, n - 1)]; if (!n || !q) { this.tp.fill(0); break } const q2 = tr[Math.min(tr.length - 1, tr.length - n + Math.min(i, n - 1) + 1)], q0 = tr[Math.max(0, tr.length - n + Math.min(i, n - 1) - 1)]; t1.set(q2.x - q0.x, q2.y - q0.y, q2.z - q0.z); t2.set(cp.x - q.x, cp.y - q.y, cp.z - q.z); t3.crossVectors(t1, t2).normalize().multiplyScalar(wd * cl(q.a, 0, 1)); const c = this.cc[q.c] || this.cc.none, al = i < n ? cl(q.a, 0, 1) * (q.c === 'none' ? .28 : .72) : 0; this.tp.set([q.x + t3.x, q.y + t3.y, q.z + t3.z, q.x - t3.x, q.y - t3.y, q.z - t3.z], i * 6); this.tc.set([c.r, c.g, c.b, al, c.r, c.g, c.b, al], i * 8) } this.trail.visible = n > 2; this.tg.attributes.position.needsUpdate = this.tg.attributes.color.needsUpdate = true;
    for (let i = 0; i < this.PN; i++) { const v = i * 4, p = i * 3; if (this.pv[v + 3] <= 0) continue; this.pv[v + 3] -= dt * 2.6; const f = Math.exp(-dt * 3); this.pv[v] *= f; this.pv[v + 1] = this.pv[v + 1] * f - dt * 1.5; this.pv[v + 2] *= f; for (let a = 0; a < 3; a++) { this.pp[p + a] += this.pv[v + a] * dt; this.pc[p + a] *= Math.exp(-dt * 3.2) } if (this.pv[v + 3] <= 0) this.pc.set([0, 0, 0], p) } this.pg.attributes.position.needsUpdate = this.pg.attributes.color.needsUpdate = true; this.bolt.material.opacity *= Math.exp(-dt * 7);
    // ---- people
    const see = on ? this.ball.position : null; if (S.rival) S.rival.update(dt, this.mode === 'talk' ? cp : see); for (const f of S.folk || []) f.update(dt, this.mode === 'talk' && !see ? null : see);
    let bi = 0; const put = (x, z, a, c) => { const m = this.blob[bi++]; m.visible = true; m.position.set(x, .012 + bi * .0004, z); m.scale.set(a, 1, c) }; for (const p of [S.rival, ...(S.folk || [])]) if (p && p.feet) { put(p.x, p.z, .95, .75); for (const q of 'LR') if (p.feet[q].wx != null) { const f = p.feet[q], a = p.root.rotation.y, dx = (f.wx - p.x), dz = (f.wz - p.z); put(p.x + dx * Math.cos(a) + dz * Math.sin(a), p.z - dx * Math.sin(a) + dz * Math.cos(a) + .05, .30, .42) } } while (bi < 12) this.blob[bi++].visible = false;
    const mv = this.mode === 'play' || (this.mode === 'home'); this.showMine(mv); if (mv) this.arm(dt, pad, m.swingA, m.kindMe && m.kindMe.v ? m.kindMe.v : [.1, 1]);
    w.update(dt, { ball: b, ballOn: on, pad, oppX: S.rival ? S.rival.x : 0 }); this.r.render(this.scene, this.cam);
  }
}
const YY = V(0, 1, 0), t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), q1 = new THREE.Quaternion(), q2 = q1.clone(), q3 = q1.clone(), q4 = q1.clone();
export const isTouch = touch;
