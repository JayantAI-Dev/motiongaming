// The climber. Everything the body does comes from one number: how far down you are in your push-up.
// Going down coils the legs and frees a hand; pushing up drives the body up the wall and the hand onto the next hold.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from '../vendor/jsm/utils/SkeletonUtils.js';
import { mat, base, VER } from './gfx.js?v=1';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Qn = () => new THREE.Quaternion();
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t) }; export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const loader = new GLTFLoader(), cache = {};
export const loadModel = n => cache[n] = cache[n] || loader.loadAsync(base + 'models/' + n + '.glb?v=' + VER).catch(e => { delete cache[n]; throw e });
export const R = .56;                       // how much the body rises for one push-up
export const holdX = k => (k & 1 ? 1 : -1) * (.20 + .07 * Math.sin(k * 2.4)), holdY = k => k * R + .05 * Math.sin(k * 5.1);
const mX = V(), mY = V(), mZ = V(), mM = new THREE.Matrix4();
function frame(up, face, out) { mY.copy(up).normalize(); mX.crossVectors(mY, face).normalize(); mZ.crossVectors(mX, mY); mM.makeBasis(mX, mY, mZ); return out.setFromRotationMatrix(mM) }

export class Person {
  constructor(gltf, { helmet = null, visor = null } = {}) {
    const sc = this.obj = skClone(gltf.scene); this.root = new THREE.Group(); this.root.add(sc); this.ud = gltf.scene.userData; const B = this.B = {}; this.rest = {};
    sc.traverse(o => { if (o.isBone) { B[o.name] = o; this.rest[o.name] = o.position.clone() } if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; tune(o); if (o.morphTargetInfluences) (this.faces = this.faces || []).push(o) } });
    const len = b => this.rest[b].length(); this.L = {}; for (const s of 'LR') this.L[s] = { ua: len('fore' + s), fa: len('hand' + s), th: len('shin' + s), sh: len('foot' + s), ud: this.rest['fore' + s].clone().normalize(), fd: this.rest['hand' + s].clone().normalize(), td: this.rest['shin' + s].clone().normalize(), sd: this.rest['foot' + s].clone().normalize() };
    this.hipY = this.rest.hips.y; this.footY = this.hipY + this.rest.thighL.y + this.rest.shinL.y + this.rest.footL.y; const kn = V(...this.ud.knuckle), al = V(...this.ud.along), fx = v => V(-v.x, v.y, v.z); this.kn = { R: kn, L: fx(kn) }; this.al = { R: al, L: fx(al) };
    this.chestY = this.rest.spine.y + this.rest.chest.y; this.shY = this.hipY + this.chestY + this.rest.claL.y + this.rest.armL.y; this.t = Math.random() * 9; this.blink = 2; this.expr = [0, 0, 0, 0]; this.mood = { smile: .2, cheer: 0, frown: 0 };
    if (helmet) this.addHelmet(helmet, visor);
  }
  addHelmet(c, visor) {
    // a shell over the skull: rounder at the back, a short brim, vents and a rim
    const eye = V(...this.ud.eye), hd = V(); { let b = this.B.head; hd.copy(this.rest.head); b = b.parent; while (b && b.isBone) { hd.add(this.rest[b.name]); b = b.parent } } const g = new THREE.SphereGeometry(1, 40, 22, 0, Math.PI * 2, 0, Math.PI * .56), p = g.attributes.position, h = this.ud.height - hd.y, ry = h * .66, cy = this.ud.height - hd.y - ry + .045, v = V(), col = [], A = new THREE.Color(c), D = A.clone().multiplyScalar(.28);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const front = cl(v.z), up = v.y, a = Math.atan2(v.x, v.z); const vent = up > .25 && up < .82 && Math.abs(Math.sin(a * 4)) < .24 && Math.abs(v.z) > -.9, rim = up < -.08; let k = 1 + .035 * Math.cos(a * 4) * (1 - up) * (up > 0 ? 1 : 0); if (vent) k *= .965; if (rim) k *= 1.03; const brim = front * front * ss(.12, -.15, up) * .10; p.setXYZ(i, v.x * h * .56 * k, cy + v.y * ry * k + (front > .3 ? ss(.1, -.2, up) * .035 * front : 0), v.z * h * .66 * k + brim * h * 2.0 + .012); const q = vent || rim ? D : A; col.push(q.r, q.g, q.b) }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, envMapIntensity: .9, side: THREE.DoubleSide }))); m.castShadow = true; m.frustumCulled = false; this.B.head.add(m); this.helmet = m;
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.021, .024, .022, 14), new THREE.MeshBasicMaterial({ color: visor || '#fff3cf' })); lamp.rotation.x = Math.PI / 2; lamp.position.set(0, cy + ry * .36, h * .66 + .026); this.B.head.add(lamp); this.lamp = lamp; lamp.visible = true;
  }
  face(dt) { this.t += dt; this.blink -= dt; if (this.blink < -.14) this.blink = 1.6 + Math.random() * 3.4; const bl = this.blink < 0 ? Math.sin(-this.blink / .14 * Math.PI) : 0, m = this.mood, w = [bl, m.smile, m.cheer, m.frown]; for (let i = 0; i < 4; i++) this.expr[i] = i ? damp(this.expr[i], w[i], 7, dt) : bl; if (this.faces) for (const f of this.faces) for (let i = 0; i < 4; i++) f.morphTargetInfluences[i] = this.expr[i] }
  // two-bone arm to a target in body space; along/kn = where the fingers and the knuckle line point
  arm(s, p, along, knd, pole) {
    const B = this.B, L = this.L[s], a = B['arm' + s], f = B['fore' + s], h = B['hand' + s], root = this.root; let q = null; if (along) { aimBone(this.al[s], t12.copy(along).normalize(), this.kn[s], knd, q9); q = q9 }
    a.parent.getWorldQuaternion(pq); a.getWorldPosition(t3); root.worldToLocal(t3); root.getWorldQuaternion(q3).invert(); pq.premultiply(q3); t4.copy(p).sub(t3); let d = t4.length(); const mx = L.ua + L.fa - .003; if (d > mx) { t4.multiplyScalar(mx / d); d = mx } const mn = Math.abs(L.ua - L.fa) + .04; if (d < mn) { t4.normalize().multiplyScalar(mn); d = mn }
    const ca = cl((L.ua * L.ua + d * d - L.fa * L.fa) / (2 * L.ua * d), -1, 1), A = Math.acos(ca); t5.copy(t4).normalize(); t6.copy(pole).addScaledVector(t5, -pole.dot(t5)).normalize(); const el = t7.copy(t5).multiplyScalar(ca * L.ua).addScaledVector(t6, Math.sin(A) * L.ua);
    aimBone(L.ud, t8.copy(el).normalize(), RP[s], t6, q4); a.quaternion.copy(pq).invert().multiply(q4); aimBone(L.fd, t8.copy(t4).sub(el).normalize(), RP[s], t6, q5);
    if (q) { q6.copy(q5).invert().multiply(q); const tw = twistOf(q6, L.fd, q7); q8.identity().slerp(tw, .55); q5.multiply(q8) } f.quaternion.copy(q4).invert().multiply(q5); if (q) h.quaternion.copy(q5).invert().multiply(q); else h.quaternion.identity();
  }
  leg(s, p, pole, toe = 0) {
    const B = this.B, L = this.L[s], a = B['thigh' + s], f = B['shin' + s], h = B['foot' + s]; a.parent.getWorldQuaternion(pq); a.getWorldPosition(t3); this.root.worldToLocal(t3); this.root.getWorldQuaternion(q3).invert(); pq.premultiply(q3);
    t4.copy(p).sub(t3); const d = cl(t4.length(), Math.abs(L.th - L.sh) + .05, L.th + L.sh - .002); t5.copy(t4).normalize(); const ca = cl((L.th * L.th + d * d - L.sh * L.sh) / (2 * L.th * d), -1, 1), A = Math.acos(ca); t6.copy(pole).addScaledVector(t5, -pole.dot(t5)).normalize(); const kn = t7.copy(t5).multiplyScalar(ca * L.th).addScaledVector(t6, Math.sin(A) * L.th);
    aimBone(L.td, t8.copy(kn).normalize(), V001, t6, q4); a.quaternion.copy(pq).invert().multiply(q4); aimBone(L.sd, t8.copy(t5).multiplyScalar(d).sub(kn).normalize(), V001, t6, q5); f.quaternion.copy(q4).invert().multiply(q5); q6.setFromEuler(eu.set(toe, (s === 'L' ? 1 : -1) * .30, 0)); h.quaternion.copy(q5).invert().multiply(q6);
  }
  // simple poses for the ground, story pictures and the summit
  stand(dt, kind = 'stand') {
    this.face(dt); const B = this.B, T = this.t, a = Math.sin(T * 1.4), h = this.hipY, w = this.shY; B.hips.position.set(.01 * Math.sin(T * .7), h - .012, 0); B.hips.rotation.set(0, 0, .01 * a); B.spine.rotation.set(.02, 0, 0); B.chest.rotation.set(-.01 + .012 * a, 0, 0); B.neck.rotation.set(.03, .06 * Math.sin(T * .5), 0); B.head.rotation.set(-.02, .06 * Math.sin(T * .5), .02 * a);
    let l = V(.27, w - .56, .05), r = V(-.27, w - .56, .05), ak = null; const pl = V(.6, -.4, -.7), pr = V(-.6, -.4, -.7);
    if (kind === 'cheer') { const j = Math.abs(Math.sin(T * 5)); B.hips.position.y += -.03 + .05 * j; l.set(.32 + .05 * Math.sin(T * 10), w + .44, .10); r.set(-.32 + .05 * Math.sin(T * 10 + 1), w + .44, .10); B.head.rotation.x = -.22; pl.set(1, 0, .1); pr.set(-1, 0, .1) }
    else if (kind === 'fists') { l.set(.19, w - .33, .17); r.set(-.19, w - .33, .17); pl.set(1, -.2, -.3); pr.set(-1, -.2, -.3) }
    else if (kind === 'wave') { r.set(-.36 + .10 * Math.sin(T * 6), w + .28, .16); pr.set(-1, -.6, 0) }
    this.root.updateMatrixWorld(true); this.arm('L', l, ak, null, pl); this.arm('R', r, ak, null, pr); this.leg('L', V(.115, this.footY, .01), V001); this.leg('R', V(-.115, this.footY, .03), V001);
  }
}
const V001 = V(0, 0, 1), eu = new THREE.Euler(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), t7 = V(), t8 = V(), t9 = V(), t12 = V(), q3 = Qn(), q4 = Qn(), q5 = Qn(), q6 = Qn(), q7 = Qn(), q8 = Qn(), q9 = Qn(), pq = Qn(), qa = Qn(), qb = Qn(); const RP = { L: V(.35, -.3, -1).normalize(), R: V(-.35, -.3, -1).normalize() };
function aimBone(d0, d1, p0, p1, out) { frame(d0, t9.copy(p0).addScaledVector(d0, -p0.dot(d0)), qa); frame(d1, t9.copy(p1).addScaledVector(d1, -p1.dot(d1)), qb); return out.copy(qb).multiply(qa.invert()) }
function twistOf(q, ax, out) { const d = q.x * ax.x + q.y * ax.y + q.z * ax.z; out.set(ax.x * d, ax.y * d, ax.z * d, q.w); if (out.lengthSq() < 1e-8) return out.identity(); out.normalize(); if (out.w < 0) out.set(-out.x, -out.y, -out.z, -out.w); return out }
function tune(o) {
  const m = o.material; if (m.userData.done) return; m.userData.done = 1; if (m.name !== 'skin') mat(m); const n = m.name; if (m.map) m.map.anisotropy = 4;
  if (n === 'skin') { m.roughness = .56; mat(m, s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0); outgoingLight += diffuseColor.rgb * vec3(0.30, 0.10, 0.05) * (0.18 + rim * 0.9) * dot(reflectedLight.indirectDiffuse, vec3(0.6)) / max(0.05, dot(diffuseColor.rgb, vec3(0.6)));\n#include <opaque_fragment>`) }, 'skin') }
  else if (n === 'cloth') { m.roughness = .62 } else if (n === 'hair') { m.roughness = .5; m.alphaTest = .42; m.side = THREE.DoubleSide; m.alphaToCoverage = true } else if (n === 'eyebrows' || n === 'eyelashes') { m.alphaTest = .3; m.alphaToCoverage = true; o.castShadow = false } else if (n === 'eyes') { m.roughness = .06; m.envMapIntensity = 1.6; o.castShadow = false }
}

// ---- on the wall
// n = push-ups done (holds climbed). act: null | dyno | slip | hug
export class Climber {
  constructor(p, wall, x = 0) { this.p = p; this.x = x; this.wall = wall; this.g = p.root; this.g.rotation.y = Math.PI; this.n = 0; this.c = 0; this.u = 0; this.cs = 0; this.us = 0; this.act = null; this.at = 0; this.hug = 0; this.hugW = 0; this.gust = 0; this.gustW = 0; this.shake = 0; this.rest = 0; this.restW = 0; this.look = 0; this.t = 0; this.h = { L: V(), R: V() }; this.f = { L: V(), R: V() }; this.y = 0; this.chalk = 0; this.sw = 0; this.pos = V(); this.waist = V(); this.off = p.shY + .47; this.ev = null; this.place(0) }
  place(n) { this.n = n; this.c = this.u = this.cs = this.us = 0; this.act = null; this.y = this.baseY(n) }
  baseY(n) { return (n + 1) * R - this.off }           // where the soles of the feet would be
  hold(k, out) { const x = this.x + holdX(k), y = holdY(k); return out.set(x, y, Math.max(this.wall.surf(x, y), this.wall.surf(this.x, y) - .12) + .085) }
  foot(s, n, out) { const x = this.x + (s === 'L' ? -1 : 1) * (.17 + .04 * Math.sin(n * 1.9 + (s === 'L' ? 0 : 2))), y = this.baseY(n) + (s === 'L' ? .30 : .08); return out.set(x, y + .06, Math.max(this.wall.surf(x, y), this.wall.surf(this.x, y + .7) - .10) + .17) }
  // where stones stick out for this climber's row k
  spots(k) { const a = this.hold(k, V()); a.y -= .035; a.z -= .075; a.s = 1; const r = [a]; for (const s of 'LR') { const f = this.foot(s, k, V()); f.y -= .16; f.z -= .10; f.s = .72; r.push(f) } return r }
  // c: how coiled (0 top of the push-up .. 1 chest at the floor); u: how far the push has carried you (0..1)
  set(c, u) { this.c = c; this.u = u }
  done() { if (this.act) { this.pend = (this.pend || 0) + 1; return } this.n++; this.c = 0; this.u = 0; this.us = Math.max(0, this.us - 1); this.just = 0; if (this.us < 0) this.us = 0; this.carry = 1 }
  leap(k = 3) { if (this.act) { this.pend = (this.pend || 0) + k; return } this.act = 'dyno'; this.at = 0; this.k = k; this.from = this.n }
  more() { const p = this.pend || 0; this.pend = 0; if (p > 0) this.leap(p); else if (p < 0) this.slip(-p) }
  slip(k) { if (this.act) { this.pend = (this.pend || 0) - k; return } this.act = 'slip'; this.at = 0; this.k = k; this.from = this.n }
  update(dt) {
    const P = this.p, B = P.B, W = this.wall; this.t += dt; this.at += dt; const T = this.t; P.face(dt); let c, u, n = this.n;
    this.cs = damp(this.cs, this.c, 26, dt); this.us = this.carry ? this.us : damp(this.us, this.u, 26, dt); this.carry = 0; c = this.cs; u = this.us; this.hugW = damp(this.hugW, this.hug, 9, dt); this.gustW = damp(this.gustW, this.gust, 5, dt); this.restW = damp(this.restW, this.rest, 4, dt); this.shake *= Math.exp(-dt * 5);
    const lead = n & 1 ? 'R' : 'L', oth = lead === 'L' ? 'R' : 'L'; let by = this.baseY(n), z = .36, lean = .10, sway = 0, tw = 0, legK = 1, free = 0, lift = 0; const hL = _h1, hR = _h2, fL = _f1, fR = _f2; let headUp = -.42;
    if (this.act === 'dyno') {
      const a = this.at, k = this.k, g = ss(.22, .80, a), fly = Math.sin(cl((a - .22) / .58) * Math.PI); by = lerp(this.baseY(this.from), this.baseY(this.from + k), g) - .16 * ss(0, .16, a) * (1 - ss(.18, .30, a)) - .05 * ss(.78, .86, a) * (1 - ss(.9, 1.25, a)); z += .12 * fly; lean = .10 - .22 * fly; free = fly; legK = 1 - .8 * fly;
      const n2 = this.from + k, le2 = n2 & 1 ? 'R' : 'L'; const h0 = { [lead]: this.hold(this.from, t1), [oth]: this.hold(this.from + 1, t2) }, h1 = { [le2]: this.hold(n2, _a), [le2 === 'L' ? 'R' : 'L']: this.hold(n2 + 1, _b) }; const s1 = ss(.20, .66, a), s2 = ss(.26, .80, a); hL.lerpVectors(h0.L, h1.L, s1); hR.lerpVectors(h0.R, h1.R, s2); hL.z += .16 * Math.sin(s1 * Math.PI); hR.z += .18 * Math.sin(s2 * Math.PI);
      const e = ss(.55, .95, a); fL.lerpVectors(this.foot('L', this.from, t1), this.foot('L', n2, t2), Math.max(g * .9, e)); fR.lerpVectors(this.foot('R', this.from, t1), this.foot('R', n2, t2), Math.max(g * .85, e)); fL.y -= .22 * fly; fR.y -= .16 * fly; fL.z += .12 * fly; fR.z += .10 * fly; headUp = -.65; if (a > .80 && !this.hit) { this.hit = 1; this.ev && this.ev('latch', h1[le2]) } if (a > 1.25) { this.n = n2; this.act = null; this.hit = 0; this.cs = this.us = 0; this.more() }
    } else if (this.act === 'slip') {
      const a = this.at, k = this.k, y0 = this.baseY(this.from), y1 = this.baseY(this.from - k), D = y0 - y1, tf = Math.sqrt(2 * D * 1.12 / 9), f = a < tf ? 4.5 * a * a : D * 1.12 - .12 * D * (1 - Math.exp(-(a - tf) * 4) * Math.cos((a - tf) * 9)); by = y0 - f; const out = ss(0, tf, a) * (1 - ss(tf + .7, tf + 1.5, a)); z += .42 * out; lean = .10 - .35 * out; sway = .22 * Math.sin(a * 3.1) * out; tw = .35 * Math.sin(a * 2.6) * out; free = out; legK = 1 - out; const n2 = this.from - k, le2 = n2 & 1 ? 'R' : 'L', o2 = le2 === 'L' ? 'R' : 'L'; const w = Math.sin(T * 13), gx = this.x + sway; const fl = { L: _a.set(gx - .42 - .06 * w, by + P.shY + .16 + .1 * w, z + .12), R: _b.set(gx + .42 + .05 * w, by + P.shY + .22 - .1 * w, z + .14) }; const re = ss(tf + .7, tf + 1.4, a);
      const h0 = { [lead]: this.hold(this.from, t1), [oth]: this.hold(this.from + 1, t2) }; const h1 = { [le2]: this.hold(n2, _c), [o2]: this.hold(n2 + 1, _d) }; for (const [s, o] of [['L', hL], ['R', hR]]) { o.lerpVectors(h0[s], fl[s], ss(0, .16, a)); o.lerp(h1[s], re) } this.foot('L', n2, t1); this.foot('R', n2, t2); fL.set(gx - .14, by + .02 + .08 * w, z - .02).lerp(t1, re); fR.set(gx + .16, by + .16 - .08 * w, z + .04).lerp(t2, re); headUp = .1; if (a > tf && !this.hit) { this.hit = 1; this.ev && this.ev('catch') } if (a > tf + 1.6) { this.n = n2; this.act = null; this.hit = 0; this.cs = this.us = 0; this.ev && this.ev('back'); this.more() }
    } else {
      // the ordinary climb
      const ue = u * u * (3 - 2 * u), coil = c * (1 - ue); by += R * ue - .13 * coil; z += .05 * coil - .02 * ue; lean += .05 * coil; const s = lead === 'L' ? -1 : 1; sway = s * (-.055 * coil - .03 * ue * (1 - ue) * 4); tw = s * (.20 * coil - .28 * Math.sin(ue * Math.PI));
      this.hold(n, t1); this.hold(n + 2, t2); const g = Math.max(ss(.10, .50, c), ss(0, .1, u)), re = ss(.12, .74, u); const rd = _a.set(this.x + s * .30, by + P.shY + .06 + .10 * Math.sin(T * 2), z + .10); const mv = lead === 'L' ? hL : hR, st = lead === 'L' ? hR : hL; mv.lerpVectors(t1, rd, g); mv.lerp(t2, re); mv.z += .13 * Math.sin(re * Math.PI) * g; this.hold(n + 1, st); free = g * (1 - re);
      if (re > .97 && !this.lt) { this.lt = 1; this.ev && this.ev('grab', t2) } else if (re < .5) this.lt = 0;
      const A = lead === 'L' ? 'R' : 'L', fA = A === 'L' ? fL : fR, fB = A === 'L' ? fR : fL, O = lead, a = Math.max(ss(.25, .85, c), ss(.0, .2, u)), b = ss(.45, .95, u); this.foot(A, n, t1); this.foot(A, n + 1, t2); fA.lerpVectors(t1, t2, a); fA.z += .10 * Math.sin(a * Math.PI); this.foot(O, n, t1); this.foot(O, n + 1, t2); fB.lerpVectors(t1, t2, b); fB.z += .09 * Math.sin(b * Math.PI);
      // tucked in with a hand over the helmet while stones fall
      if (this.hugW > .01) { const h = this.hugW; z -= .07 * h; lean += .14 * h; mv.lerp(_b.set(this.x + sway + s * .07, by + P.shY + .27, z + .02), h); headUp = lerp(headUp, .55, h) }
      // resting: hang on a straight arm and shake the other one out
      if (this.restW > .01) { const r = this.restW, k = T * .35 % 1 < .5, q = ss(0, .08, T * .35 % .5) * (1 - ss(.42, .5, T * .35 % .5)) * r, o = k ? hL : hR, d = k ? -1 : 1; o.lerp(_b.set(this.x + d * .34, by + P.shY - .40 + .03 * Math.sin(T * 26), z + .12 + .03 * Math.cos(T * 23)), q); z += .07 * r; by -= .05 * r; lean -= .06 * r; sway += -d * .05 * q; headUp = lerp(headUp, -.05, r); this.look = damp(this.look, r > .5 ? .8 * Math.sin(T * .45) : 0, 2, dt) } else this.look = damp(this.look, 0, 4, dt);
      if (this.gustW > .01) { const q = this.gustW; sway += q * (.035 * Math.sin(T * 11) + .05); z -= .04 * q; tw += .05 * q * Math.sin(T * 9); headUp = lerp(headUp, .25, q) }
    }
    const br = .006 * Math.sin(T * (2.2 + 1.5 * this.tired || 2.2)); by += br; this.y = by; const X = this.x + sway; let zw = 0; for (const h of [.75, 1.05, 1.3]) zw += W.surf(this.x, by + h) / 3; this.zw = this.zw == null ? zw : damp(this.zw, zw, 7, dt); z += this.zw; if (free > .6 && this.act) z += 0;
    this.g.position.set(X, by, z); this.g.rotation.set(0, Math.PI, 0); const loc = (v, o) => o.set(-(v.x - X), v.y - by, -(v.z - z));
    B.hips.position.set(0, P.hipY - .02, .02 - lean * .1); B.hips.rotation.set(lean * .5, -tw * .5, sway * .8); B.spine.rotation.set(lean * .3, tw * .5, -sway * .5); B.chest.rotation.set(lean * .3 - .05, tw * .8, -sway * .6); B.neck.rotation.set(headUp * .45, -tw * .3 + this.look * .5, 0); B.head.rotation.set(headUp * .55, -tw * .4 + this.look * .6, 0); this.g.updateMatrixWorld(true);
    for (const [s, o] of [['L', hL], ['R', hR]]) { const d = s === 'L' ? 1 : -1; loc(o, t10); const sh = P.shY - .02, down = t10.y < sh - .16, w = ss(sh - .3, sh + .1, t10.y); t11.set(-d * .12, w * 1.0 + .02, .35 + (1 - w) * .7); if (this.axes) t11.set(-d * .05, .5, .85); P.arm(s, t10, t11, _k.set(-d, w * .1, .05), _p.set(d * (.75 + .3 * (1 - w)), -.75, -.25)) }
    for (const [s, o] of [['L', fL], ['R', fR]]) { const d = s === 'L' ? 1 : -1; loc(o, t10); P.leg(s, t10, _p.set(d * .75, .12, .8), -.18) }
    this.h.L.copy(hL); this.h.R.copy(hR); this.pos.set(X, by + P.hipY + .2, z); this.waist.set(X, by + P.hipY + .02, z - .13);
  }
}
const t1 = V(), t2 = V(), t10 = V(), t11 = V(), _a = V(), _b = V(), _c = V(), _d = V(), _k = V(), _p = V(), _h1 = V(), _h2 = V(), _f1 = V(), _f2 = V();
