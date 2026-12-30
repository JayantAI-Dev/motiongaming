// The people: loads a rigged bowler (models/*.glb, built by tools/people.py) and poses it with inverse kinematics.
// Everything is worked out in world space. Feet are planted by a list of footfalls, so nobody skates.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from '../vendor/jsm/utils/SkeletonUtils.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ss = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const loader = new GLTFLoader(), cache = {};
export const base = new URL('../', import.meta.url).href;
export function loadModel(n) { return cache[n] = cache[n] || loader.loadAsync(base + 'models/' + n + '.glb?v=1').catch(e => { delete cache[n]; throw e }) }

const mX = V(), mY = V(), mZ = V(), mM = new THREE.Matrix4();
export function frame(up, face, out) { mY.copy(up).normalize(); mX.crossVectors(mY, face).normalize(); mZ.crossVectors(mX, mY); mM.makeBasis(mX, mY, mZ); return out.setFromRotationMatrix(mM) }
const key = (k, t) => { if (t <= k[0][0]) return k[0].slice(); for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const u = (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]), a = k[Math.max(0, i - 2)], b = k[i - 1], c = k[i], d = k[Math.min(k.length - 1, i + 1)]; return b.map((v, j) => { const m0 = (c[j] - a[j]) / (c[0] - a[0] || 1) * (c[0] - b[0]), m1 = (d[j] - b[j]) / (d[0] - b[0] || 1) * (c[0] - b[0]), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c[j] + (u3 - u2) * m1 }) } return k[k.length - 1].slice() };

const emptyPose = () => ({ hip: V(), hq: Q(), sp: [0, 0, 0], hL: V(), hR: V(), eL: V(), eR: V(), fL: V(), fR: V(), pL: 0, pR: 0, yL: 0, yR: 0, kn: V(0, 0, 1), knL: null, look: V(0, 1.4, 10), smile: 0, cheer: 0, frown: 0, qL: null, qR: null });
const VK = ['hip', 'hL', 'hR', 'eL', 'eR', 'fL', 'fR', 'kn', 'look'], NK = ['pL', 'pR', 'yL', 'yR', 'smile', 'cheer', 'frown'];

// nothing under a long skirt is ever drawn, or knees come through when she jumps
function underSari(sc) {
  sc.traverse(o => { if (!o.isSkinnedMesh || !/^(skin|cloth)/.test(o.material.name) || o.geometry.userData.cut) return; const g = o.geometry, p = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, ix = g.index, out = [], leg = i => { if (p.getY(i) > .85 || p.getY(i) < .10) return false; let w = 0; for (let k = 0; k < 4; k++) if (/^(thigh|shin|foot)/.test((o.skeleton.bones[J.getComponent(i, k)] || {}).name)) w += W.getComponent(i, k); return w > .3 }; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (!(leg(a) && leg(b) && leg(c))) out.push(a, b, c) } g.setIndex(out); g.userData.cut = true });
}
export class Bowler {
  constructor(gltf) {
    const sc = this.obj = skClone(gltf.scene); this.root = new THREE.Group(); this.root.add(sc); const B = this.B = {}, R = this.rest = {}; this.faces = [];
    sc.traverse(o => { if (o.isBone) { B[o.name] = o; R[o.name] = o.position.clone().multiplyScalar(1) } if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; tune(o); if (o.morphTargetInfluences) this.faces.push(o) } });
    sc.traverse(o => { if (o.isMesh && /^sari/.test(o.material.name) && !this.sari) { this.sari = true; underSari(sc) } });
    this.L = {}; for (const s of 'LR') this.L[s] = { ua: R['fore' + s].length(), fa: R['hand' + s].length(), th: R['shin' + s].length(), sh: R['foot' + s].length(), ud: R['fore' + s].clone().normalize(), fd: R['hand' + s].clone().normalize(), td: R['shin' + s].clone().normalize(), sd: R['foot' + s].clone().normalize() };
    this.hipY = R.hips.y; this.footY = this.hipY + R.thighL.y + R.shinL.y + R.footL.y; this.ftX = Math.abs(R.thighL.x); this.shY = this.hipY + R.spine.y + R.chest.y + R.claL.y + R.armL.y; this.shX = Math.abs(R.claL.x + R.armL.x); this.arm = this.L.L.ua + this.L.L.fa; this.leg = this.L.L.th + this.L.L.sh;
    this.P = emptyPose(); this.S = emptyPose(); this.bw = 0; this.bd = .2; this.t = Math.random() * 9; this.blink = 1; this.x = 0; this.z = -8; this.yaw = 0; this.mood = 'idle'; this.mt = 0; this.ex = [0, 0, 0, 0]; this.look = V(0, 1.4, 5); this.fst = {};
  }
  place(x, z, yaw = 0) { if (Math.hypot(x - this.x, z - this.z) > .6) this.jump = true; this.x = x; this.z = z; this.yaw = yaw; this.fst = {} }
  set(mood) { if (this.mood === mood) return; this.mood = mood; this.mt = 0; this.cut(.28) }
  // start a blend from wherever the body is now
  cut(d = .22) { if (this.jump) { this.bw = 0; return } const a = this.S, b = this.P; for (const k of VK) a[k].copy(b[k]); for (const k of NK) a[k] = b[k]; a.hq.copy(b.hq); a.sp = b.sp.slice(); this.bw = 1; this.bd = d }
  toW(x, y, z, out) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(this.x + x * c + z * s, y, this.z - x * s + z * c) }

  // ---------------------------------------------------------------- standing about, cheering, sulking
  stand(dt) {
    const P = this.P, T = this.t, m = this.mt, k = this.mood, sY = this.shY, hY = this.hipY; let cr = .012 + .004 * Math.sin(T * 1.7), sway = Math.sin(T * .55) * .025, hop = 0, lean = .03, tw = Math.sin(T * .4) * .06; P.smile = P.cheer = P.frown = 0;
    let L = [this.shX + .10, hY - .10, .05], R = [-this.shX - .10, hY - .10, .05], eL = [.5, -.2, -1], eR = [-.5, -.2, -1];
    if (k === 'hips') { L = [this.ftX + .13, hY + .10, .02]; R = [-this.ftX - .13, hY + .10, .02]; eL = [1, 0, -.35]; eR = [-1, 0, -.35] }
    if (k === 'wait') { const b = Math.abs(Math.sin(T * 2.6)); cr = .03 + b * .02; L[2] = .16 + .03 * Math.sin(T * 2.6); R[2] = .12; L[1] += .12; R[1] += .12; lean = .08 }
    if (k === 'cheer') { hop = Math.abs(Math.sin(m * 6.4)) * .16; const w = Math.sin(m * 12) * .06; L = [.34 + w, sY + .42, .10]; R = [-.34 + w, sY + .44, .10]; lean = -.06; P.smile = 1; P.cheer = .9; cr = .02 + .05 * (1 - Math.abs(Math.sin(m * 6.4))); eL = [1, -.2, -.3]; eR = [-1, -.2, -.3]; if (this.sari) { hop *= .25; cr = .02 } }
    if (k === 'clap') { const c = Math.abs(Math.sin(m * 10)) * .10; L = [.03 + c, sY - .16, .30]; R = [-.03 - c, sY - .16, .30]; P.smile = .9; P.cheer = .3 }
    if (k === 'sad') { L = [.13, sY + .20, .06]; R = [-.13, sY + .20, .06]; eL = [1, .1, .3]; eR = [-1, .1, .3]; lean = .22; P.frown = 1; cr = .03 }
    if (k === 'talk') { L = [.24, hY + .20 + .05 * Math.sin(T * 2.7), .24]; R = [-.22, hY + .24 + .07 * Math.sin(T * 2.1 + 1), .27]; P.smile = .35 + .45 * Math.max(0, Math.sin(T * 9)) * Math.max(0, Math.sin(T * 1.6)) }
    if (k === 'flex') { L = [.30, sY + .20, .06]; R = [-.30, sY + .20, .06]; eL = [1, -.1, 0]; eR = [-1, -.1, 0]; P.smile = 1; lean = -.05 }
    this.toW(sway, hY - cr * hY * 2 + hop, -lean * .1, P.hip); P.hq.setFromEuler(eu.set(lean * .5, this.yaw + tw * .4, -sway * .8, 'YXZ')); P.sp = [lean, tw, sway * 1.2]; this.toW(...L, P.hL); this.toW(...R, P.hR); P.hL.y += hop; P.hR.y += hop; dirY(eL, this.yaw, P.eL); dirY(eR, this.yaw, P.eR); dirY([0, 0, 1], this.yaw, P.kn);
    for (const s of 'LR') { const g = s === 'L' ? 1 : -1, F = this.fst[s] = this.fst[s] || { p: this.toW(g * (this.ftX + .04), this.footY, 0, V()), t: 1, a: V(), b: V() }; const want = this.toW(g * (this.ftX + .04), this.footY, 0, v0); if (F.t >= 1 && want.distanceTo(F.p) > .12) { F.t = 0; F.a.copy(F.p); F.b.copy(want) } if (F.t < 1) { F.t = Math.min(1, F.t + dt / .28); F.p.lerpVectors(F.a, F.b, ss(F.t)); F.p.y = this.footY + Math.sin(F.t * Math.PI) * .07 } P['f' + s].copy(F.p); P['f' + s].y += hop; P['p' + s] = hop * 3; P['y' + s] = this.yaw + g * .22 }
    P.look.copy(this.look);
  }

  // ---------------------------------------------------------------- the approach and the throw. tau = seconds from letting go (0)
  // Four steps, a long slide, the arm swinging like a pendulum. It is a pure function of tau, so it can be scrubbed back and forth.
  bowl(tau, x0, dt) {
    const P = this.P, hY = this.hipY, sY = this.shY, k = hY / .82, fy = this.footY, zf = key(RUN, tau)[1] * k, br = 1 - ss((tau + 2.2) / .5), z = Z0 * k - zf, bob = Math.sin((tau + 1.6) * 7.4) * .012 * (tau < -.35 && tau > -1.7 ? 1 : 0);
    const q = key(BODY, tau), crouch = q[1], lean = q[2], twist = q[3], tip = q[4], breathe = Math.sin(this.t * 1.8) * .006 * br; P.hip.set(x0 - .17 * k + q[5] * k, hY * (1 - crouch) + bob, z); P.hq.setFromEuler(eu.set(lean * .55, Math.PI + twist * .6, tip * .5, 'YXZ')); P.sp = [lean * .75, twist * .7, tip * .7];
    // hands, measured from the middle of the hips: to the right, height (part of the way from hip to shoulder), forward
    const at = (r, y, f, o) => o.set(P.hip.x + r * k, y, P.hip.z - f * k), h = key(ARM, tau), l = key(OFF, tau), Y = v => (hY + (sY - hY) * v) * 1; at(h[1], Y(h[2]) + breathe - crouch * hY * .8, h[3], P.hR); at(l[1], Y(l[2]) + breathe - crouch * hY * .7, l[3], P.hL); P.eR.set(.35, -.5, .9); P.eL.set(-.8, -.6, .5); if (tau > .1) P.eR.set(.8, -.8, .1);
    // footfalls: [lands at, sideways, forward]
    const foot = (F, out) => { let i = 0; while (i < F.length - 1 && F[i + 1][0] <= tau) i++; const a = F[i], n = F[i + 1]; if (!n || tau < n[0] - .42) { out.set(x0 + a[1] * k, fy, Z0 * k - a[2] * k); return 0 } const u = clamp((tau - n[0] + .42) / .42, 0, 1), w = ss(u); out.set(x0 + lerp(a[1], n[1], w) * k, fy + Math.sin(u * Math.PI) * .07, Z0 * k - lerp(a[2], n[2], w) * k); return Math.sin(Math.min(1, u * 2.2) * Math.PI) * .5 - (u > .75 ? (u - .75) * .8 : 0) };
    P.pR = foot(FR, P.fR); P.pL = foot(FL, P.fL); if (tau > -.42 && tau < 1.5) { const u = clamp((tau + .42) / .42, 0, 1); P.fL.z = Z0 * k - lerp(1.93, 2.88, ss(u) * .35 + u * .65) * k; P.fL.y = fy + (u < .2 ? .03 * (1 - u * 5) : 0); P.pL = 0 }
    // the other leg trails behind and across
    if (tau > -.40) { const u = ss((tau + .40) / .42), b = ss((tau - .85) / .5); P.fR.x = x0 + lerp(lerp(.03, -.50, u), .02, b) * k; P.fR.z = Z0 * k - lerp(lerp(1.48, 2.02, u), 2.70, b) * k; P.fR.y = fy + (.05 * u + Math.sin(u * Math.PI) * .05) * (1 - b) + Math.sin(b * Math.PI) * .06; P.pR = lerp(1.15 * u, 0, b) }
    P.yL = Math.PI + .06; P.yR = Math.PI - .16; P.kn.set(0, 0, -1); P.look.set(x0 * .3, .3 + .5 * br, -17); P.smile = 0; P.cheer = 0; P.frown = .25 * (1 - br); this.x = x0 - .17 * k; this.z = z; this.yaw = Math.PI; this.fst = {}; this.tau = tau;
  }
  // where a ball held in the right hand sits: cradled in front, hanging from the fingers in the swing
  ballAt(out, r) {
    const h = this.B.handR, f = this.B.foreR; h.getWorldPosition(v0); f.getWorldPosition(v1); v2.copy(v0).sub(v1).normalize(); const w = ss(((this.tau ?? -9) + 1.75) / .5), up = v3.set(-.35, .95, -.35).normalize(); v4.copy(v2).multiplyScalar(.075).addScaledVector(up, r * .92).multiplyScalar(1 - w); v5.copy(v2).multiplyScalar(.055 + r * .92).multiplyScalar(w); return out.copy(v0).add(v4).add(v5);
  }

  // ---------------------------------------------------------------- solve the skeleton for the pose in P
  update(dt) {
    this.t += dt; this.mt += dt; this.jump = false; let P = this.P; if (this.bw > 0) { this.bw = Math.max(0, this.bw - dt / this.bd); const w = ss(this.bw), S = this.S; if (w > 0) { for (const k of VK) P[k].lerp(S[k], w); for (const k of NK) P[k] = lerp(P[k], S[k], w); P.hq.slerp(S.hq, w); P.sp = P.sp.map((v, i) => lerp(v, S.sp[i], w)) } }
    const B = this.B; B.hips.position.copy(P.hip); B.hips.quaternion.copy(P.hq); eu.set(P.sp[0] * .5, P.sp[1] * .5, P.sp[2] * .5, 'YXZ'); B.spine.quaternion.setFromEuler(eu); B.chest.quaternion.setFromEuler(eu); this.root.updateMatrixWorld(true);
    // eyes and head
    B.chest.getWorldQuaternion(q1).invert(); B.head.getWorldPosition(v0); v2.copy(P.look).sub(v0).applyQuaternion(q1); const yw = clamp(Math.atan2(v2.x, v2.z), -1.25, 1.25), pt = clamp(-Math.atan2(v2.y, Math.hypot(v2.x, v2.z)), -.8, .8); this.hy = damp(this.hy || 0, yw, 14, dt); this.hp = damp(this.hp || 0, pt, 14, dt); B.neck.quaternion.setFromEuler(eu.set(this.hp * .4, this.hy * .4, 0, 'YXZ')); B.head.quaternion.setFromEuler(eu.set(this.hp * .45, this.hy * .45, 0, 'YXZ')); for (const s of 'LR') B['eye' + s].quaternion.setFromEuler(eu.set(this.hp * .15, clamp(yw - this.hy * .85, -.45, .45), 0, 'YXZ'));
    for (const s of 'LR') { this.ik('arm' + s, 'fore' + s, this.L[s].ud, this.L[s].fd, this.L[s].ua, this.L[s].fa, P['h' + s], P['e' + s], RP[s]); B['hand' + s].quaternion.identity(); this.ik('thigh' + s, 'shin' + s, this.L[s].td, this.L[s].sd, this.L[s].th, this.L[s].sh, P['f' + s], P['kn' + s] || P.kn, V001); q2.setFromEuler(eu.set(P['p' + s], P['y' + s], 0, 'YXZ')); B['foot' + s].parent.getWorldQuaternion(q1).invert(); B['foot' + s].quaternion.copy(q1).multiply(q2) }
    this.root.updateMatrixWorld(true);
    this.blink -= dt; if (this.blink < -.14) this.blink = 1.4 + Math.random() * 3.2; const bl = this.blink < 0 ? Math.sin(-this.blink / .14 * Math.PI) : 0, w = [bl, P.smile, P.cheer, P.frown]; for (let i = 0; i < 4; i++) this.ex[i] = i ? damp(this.ex[i], w[i], 9, dt) : bl; for (const f of this.faces) for (let i = 0; i < 4; i++) f.morphTargetInfluences[i] = this.ex[i];
  }
  // two bones to a world point; pole = where the elbow or knee points
  ik(an, bn, d1, d2, l1, l2, target, pole, rp) {
    const a = this.B[an], f = this.B[bn]; a.parent.getWorldQuaternion(pq).invert(); a.getWorldPosition(t3); t4.copy(target).sub(t3); let d = t4.length(); const mx = l1 + l2 - .003, mn = Math.abs(l1 - l2) + .04; if (d > mx) { t4.multiplyScalar(mx / d); d = mx } if (d < mn) { t4.setLength(mn); d = mn } t5.copy(t4).normalize(); const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca); t6.copy(pole).addScaledVector(t5, -pole.dot(t5)).normalize(); t7.copy(t5).multiplyScalar(ca * l1).addScaledVector(t6, sa * l1);
    aim(d1, t8.copy(t7).normalize(), rp, t6, q4); a.quaternion.copy(pq).multiply(q4); aim(d2, t8.copy(t4).sub(t7).normalize(), rp, t6, q5); f.quaternion.copy(q4).invert().multiply(q5);
  }
}
// [tau, how far along the approach]
const RUN = [[-2.1, 0], [-1.7, .16], [-1.25, .68], [-.80, 1.36], [-.40, 1.98], [-.12, 2.42], [.05, 2.60], [.35, 2.68], [9, 2.68]];
// [tau, crouch, lean, twist, tip, sideways]
const BODY = [[-2.1, .035, .10, 0, 0, 0], [-1.6, .05, .16, 0, 0, 0], [-1.0, .06, .26, -.18, 0, 0], [-.62, .08, .38, -.42, .05, 0], [-.25, .19, .56, -.20, .10, .03], [0, .27, .66, .04, .12, .05], [.22, .26, .52, .20, .08, .05], [.7, .22, .36, .16, .05, .05], [1.4, .03, .08, 0, 0, .03], [9, .03, .08, 0, 0, .03]];
// the ball arm and the balance arm: [tau, right of the hips, height 0 hip .. 1 shoulder, forward]
const ARM = [[-2.1, .10, .62, .30], [-1.65, .13, .50, .44], [-1.35, .19, -.05, .38], [-1.08, .22, -.42, -.02], [-.80, .23, .10, -.50], [-.58, .22, .62, -.66], [-.40, .21, .30, -.66], [-.20, .19, -.38, -.34], [-.08, .17, -.56, .02], [0, .16, -.47, .30], [.10, .13, .05, .62], [.24, .08, .85, .58], [.42, .03, 1.32, .34], [.80, .05, 1.25, .32], [1.4, .24, -.15, .06], [9, .24, -.15, .06]];
const OFF = [[-2.1, -.09, .50, .28], [-1.65, -.06, .42, .42], [-1.35, -.20, .40, .40], [-1.0, -.52, .55, .18], [-.6, -.62, .72, .10], [0, -.66, .74, -.12], [.3, -.62, .66, -.18], [.8, -.50, .40, -.05], [1.4, -.24, -.15, .05], [9, -.24, -.15, .05]];
const Z0 = 3.02, FR = [[-99, .02, 0], [-1.42, .03, .42], [-.62, .03, 1.48]], FL = [[-99, -.32, -.02], [-1.02, -.30, .98], [-.42, -.30, 1.93]];
export const START = Z0;
const V001 = V(0, 0, 1), RP = { L: V(.35, -.3, -1).normalize(), R: V(-.35, -.3, -1).normalize() }, eu = new THREE.Euler();
const v0 = V(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), v6 = V(), v7 = V(), v8 = V(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), t7 = V(), t8 = V(), t9 = V(), q1 = Q(), q2 = Q(), q4 = Q(), q5 = Q(), pq = Q(), qa = Q(), qb = Q();
const dirY = (a, yaw, o) => { const c = Math.cos(yaw), s = Math.sin(yaw); return o.set(a[0] * c + a[2] * s, a[1], -a[0] * s + a[2] * c) };
function aim(d0, d1, p0, p1, out) { frame(d0, t9.copy(p0).addScaledVector(d0, -p0.dot(d0)), qa); frame(d1, t9.copy(p1).addScaledVector(d1, -p1.dot(d1)), qb); return out.copy(qb).multiply(qa.invert()) }

function tune(o) {
  const m = o.material; if (m.userData.done) return; m.userData.done = 1; const n = m.name; if (m.map) m.map.anisotropy = 4;
  if (n === 'skin') { m.roughness = .58; skinShade(m) } else if (n === 'hair') { m.roughness = .5; m.alphaTest = .42; m.side = THREE.DoubleSide; m.alphaToCoverage = true } else if (n === 'eyebrows' || n === 'eyelashes') { m.alphaTest = .3; m.alphaToCoverage = true; o.castShadow = false } else if (n === 'eyes') { m.roughness = .06; m.envMapIntensity = 1.6; o.castShadow = false }
}
// cheap light bleeding through skin: warm the shadow edge and lift the rim a little
function skinShade(m) { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0); outgoingLight += diffuseColor.rgb * vec3(0.30, 0.10, 0.05) * (0.18 + rim * 0.9) * dot(reflectedLight.indirectDiffuse, vec3(0.6)) / max(0.05, dot(diffuseColor.rgb, vec3(0.6)));\n#include <opaque_fragment>`) } }
