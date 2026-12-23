// The people: loads a rigged footballer (models/*.glb, built by tools/people.py) and poses it with inverse kinematics.
// Everything is worked out in world space. Feet are planted by a list of footfalls, so nobody skates, and the
// kicking foot is keyed around the moment of contact, so the boot really meets the ball.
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

// ---- gloves
let gloveG = null; const gTex = {}; const tl = new THREE.TextureLoader();
export async function loadGloves() { if (!gloveG) { const g = await loader.loadAsync(base + 'models/glove.glb?v=1'); g.scene.traverse(o => { if (o.isMesh) gloveG = o }) } return gloveG }
function gloveMap(k, l) { const n = k + (l ? '-l' : ''); if (!gTex[n]) { let ok; const t = gTex[n] = tl.load(base + 'models/glove-' + n + '.webp?v=1', () => ok(), undefined, () => ok()); t.userData = { ready: new Promise(r => { ok = r }) }; t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4 } return gTex[n] }
export function makeGlove(kind, left) { const m = new THREE.Mesh(gloveG.geometry, new THREE.MeshStandardMaterial({ map: gloveMap(kind, left), roughness: .72, side: left ? THREE.BackSide : THREE.FrontSide })); if (left) { m.material.side = THREE.FrontSide; m.scale.x = -1 } m.castShadow = true; m.frustumCulled = false; m.userData.left = left; return m }
export function skinGlove(m, kind) { m.material.map = gloveMap(kind, m.userData.left); m.material.needsUpdate = true }
export const glovesReady = k => Promise.all([gloveMap(k, false).userData.ready, gloveMap(k, true).userData.ready]);

const emptyPose = () => ({ hip: V(), hq: Q(), sp: [0, 0, 0], hL: V(), hR: V(), eL: V(), eR: V(), fL: V(), fR: V(), pL: 0, pR: 0, yL: 0, yR: 0, kn: V(0, 0, 1), knL: null, look: V(0, 1.4, 10), smile: 0, cheer: 0, frown: 0, qL: null, qR: null });
const VK = ['hip', 'hL', 'hR', 'eL', 'eR', 'fL', 'fR', 'kn', 'look'], NK = ['pL', 'pR', 'yL', 'yR', 'smile', 'cheer', 'frown'];

export class Athlete {
  constructor(gltf, { gloves = null, scale = 1 } = {}) {
    const sc = this.obj = skClone(gltf.scene); this.root = new THREE.Group(); this.root.add(sc); const B = this.B = {}, R = this.rest = {}; this.faces = [];
    sc.traverse(o => { if (o.isBone) { B[o.name] = o; R[o.name] = o.position.clone().multiplyScalar(1) } if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; tune(o); if (o.morphTargetInfluences) this.faces.push(o) } });
    this.L = {}; for (const s of 'LR') this.L[s] = { ua: R['fore' + s].length(), fa: R['hand' + s].length(), th: R['shin' + s].length(), sh: R['foot' + s].length(), ud: R['fore' + s].clone().normalize(), fd: R['hand' + s].clone().normalize(), td: R['shin' + s].clone().normalize(), sd: R['foot' + s].clone().normalize() };
    this.hipY = R.hips.y; this.footY = this.hipY + R.thighL.y + R.shinL.y + R.footL.y; this.ftX = Math.abs(R.thighL.x); this.shY = this.hipY + R.spine.y + R.chest.y + R.claL.y + R.armL.y; this.shX = Math.abs(R.claL.x + R.armL.x); this.arm = this.L.L.ua + this.L.L.fa; this.leg = this.L.L.th + this.L.L.sh;
    this.P = emptyPose(); this.S = emptyPose(); this.bw = 0; this.bd = .2; this.t = Math.random() * 9; this.blink = 1; this.x = 0; this.z = -8; this.yaw = 0; this.mood = 'idle'; this.mt = 0; this.ex = [0, 0, 0, 0]; this.look = V(0, 1.4, 5); this.fst = {};
    if (gloves) this.wear(gloves);
  }
  // keeper gloves replace the bare hands
  wear(kind) {
    if (this.gl) { skinGlove(this.gl.L, kind); skinGlove(this.gl.R, kind); return } this.gl = { L: makeGlove(kind, true), R: makeGlove(kind, false) };
    this.obj.traverse(o => { if (!o.isSkinnedMesh || o.material.name !== 'skin') return; const g = o.geometry, ix = g.index, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, out = [], hand = i => { let s = 0; for (let k = 0; k < 4; k++) if (/^hand/.test(o.skeleton.bones[si.getComponent(i, k)].name)) s += sw.getComponent(i, k); return s > .55 }; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (!(hand(a) && hand(b) && hand(c))) out.push(a, b, c) } const n = g.clone(); n.setIndex(out); o.geometry = n });
    for (const s of 'LR') this.root.add(this.gl[s]);
  }
  place(x, z, yaw = 0) { this.x = x; this.z = z; this.yaw = yaw; this.fst = {} }
  set(mood) { if (this.mood === mood) return; this.mood = mood; this.mt = 0; this.cut(.28) }
  // start a blend from wherever the body is now
  cut(d = .22) { const a = this.S, b = this.P; for (const k of VK) a[k].copy(b[k]); for (const k of NK) a[k] = b[k]; a.hq.copy(b.hq); a.sp = b.sp.slice(); this.bw = 1; this.bd = d }
  toW(x, y, z, out) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(this.x + x * c + z * s, y, this.z - x * s + z * c) }

  // ---------------------------------------------------------------- standing about, cheering, sulking
  stand(dt) {
    const P = this.P, T = this.t, m = this.mt, k = this.mood, sY = this.shY, hY = this.hipY; let cr = .012 + .004 * Math.sin(T * 1.7), sway = Math.sin(T * .55) * .025, hop = 0, lean = .03, tw = Math.sin(T * .4) * .06; P.smile = P.cheer = P.frown = 0;
    let L = [this.shX + .10, hY - .10, .05], R = [-this.shX - .10, hY - .10, .05], eL = [.5, -.2, -1], eR = [-.5, -.2, -1];
    if (k === 'hips') { L = [this.ftX + .13, hY + .10, .02]; R = [-this.ftX - .13, hY + .10, .02]; eL = [1, 0, -.35]; eR = [-1, 0, -.35] }
    if (k === 'wait') { const b = Math.abs(Math.sin(T * 2.6)); cr = .03 + b * .02; L[2] = .16 + .03 * Math.sin(T * 2.6); R[2] = .12; L[1] += .12; R[1] += .12; lean = .08 }
    if (k === 'cheer') { hop = Math.abs(Math.sin(m * 6.4)) * .16; const w = Math.sin(m * 12) * .06; L = [.34 + w, sY + .42, .10]; R = [-.34 + w, sY + .44, .10]; lean = -.06; P.smile = 1; P.cheer = .9; cr = .02 + .05 * (1 - Math.abs(Math.sin(m * 6.4))); eL = [1, -.2, -.3]; eR = [-1, -.2, -.3] }
    if (k === 'clap') { const c = Math.abs(Math.sin(m * 10)) * .10; L = [.03 + c, sY - .16, .30]; R = [-.03 - c, sY - .16, .30]; P.smile = .9; P.cheer = .3 }
    if (k === 'sad') { L = [.13, sY + .20, .06]; R = [-.13, sY + .20, .06]; eL = [1, .1, .3]; eR = [-1, .1, .3]; lean = .22; P.frown = 1; cr = .03 }
    if (k === 'talk') { L = [.24, hY + .20 + .05 * Math.sin(T * 2.7), .24]; R = [-.22, hY + .24 + .07 * Math.sin(T * 2.1 + 1), .27]; P.smile = .35 + .45 * Math.max(0, Math.sin(T * 9)) * Math.max(0, Math.sin(T * 1.6)) }
    if (k === 'flex') { L = [.30, sY + .20, .06]; R = [-.30, sY + .20, .06]; eL = [1, -.1, 0]; eR = [-1, -.1, 0]; P.smile = 1; lean = -.05 }
    this.toW(sway, hY - cr * hY * 2 + hop, -lean * .1, P.hip); P.hq.setFromEuler(eu.set(lean * .5, this.yaw + tw * .4, -sway * .8, 'YXZ')); P.sp = [lean, tw, sway * 1.2]; this.toW(...L, P.hL); this.toW(...R, P.hR); P.hL.y += hop; P.hR.y += hop; dirY(eL, this.yaw, P.eL); dirY(eR, this.yaw, P.eR); dirY([0, 0, 1], this.yaw, P.kn);
    for (const s of 'LR') { const g = s === 'L' ? 1 : -1, F = this.fst[s] = this.fst[s] || { p: this.toW(g * (this.ftX + .04), this.footY, 0, V()), t: 1, a: V(), b: V() }; const want = this.toW(g * (this.ftX + .04), this.footY, 0, v0); if (F.t >= 1 && want.distanceTo(F.p) > .12) { F.t = 0; F.a.copy(F.p); F.b.copy(want) } if (F.t < 1) { F.t = Math.min(1, F.t + dt / .28); F.p.lerpVectors(F.a, F.b, ss(F.t)); F.p.y = this.footY + Math.sin(F.t * Math.PI) * .07 } P['f' + s].copy(F.p); P['f' + s].y += hop; P['p' + s] = hop * 3; P['y' + s] = this.yaw + g * .22 }
    P.look.copy(this.look);
  }

  // ---------------------------------------------------------------- run-up and kick. tau = seconds from contact
  // plan: {bx,bz ball, ang run direction, len, T, hold (stutter), cue -1..1 where the hips point, tell V3 where the eyes go, pow, lin}
  runPos(p, tau, out) {
    let q = tau; if (p.hold) { const h0 = -.62; if (tau < h0) q = tau > h0 - p.hold ? h0 + (tau - h0) * .10 : tau + p.hold * .90 } const u = clamp(1 + q / p.T, 0, 1), dx = Math.sin(p.ang), dz = Math.cos(p.ang), v = p.len * (p.lin ? 1 : 1.55) / p.T; let s = tau < 0 ? -p.len * (1 - (p.lin ? u : Math.pow(u, 1.55))) : v * .16 * (1 - Math.exp(-tau / .22)); const f = p.flip; return out.set(p.bx + dx * (s - .28) + dz * .20 * f, 0, p.bz + dz * (s - .28) - dx * .20 * f);
  }
  kick(tau, p) {
    const P = this.P, dx = Math.sin(p.ang), dz = Math.cos(p.ang), fl = p.flip, K = fl > 0 ? 'R' : 'L', N = fl > 0 ? 'L' : 'R', fy = this.footY, hY = this.hipY; const at = (a, l, y, o) => o.set(p.bx + dx * a + dz * l * fl, y, p.bz + dz * a - dx * l * fl);
    const h = this.runPos(p, tau, v1), sp = tau < 0 ? clamp((this.runPos(p, tau + .02, v2).sub(this.runPos(p, tau - .02, v3))).length() / .04, 0, 6) : 1.5, run = clamp(sp / 3.4, 0, 1);
    // footfalls
    const T0 = -p.T - (p.hold || 0) - .3, falls = (last, side) => { const r = [[-99, 0]]; for (let t = last - .56 * 9; t < last + .01; t += .56) if (t > T0) r.push([t, 1]); return r }, foot = (nm, last, out) => {
      const g = nm === N ? 1 : -1, F = falls(last); let i = 0; while (i < F.length - 1 && F[i + 1][0] <= tau) i++; const pt = (j, o) => { if (F[j][0] < -90) { this.runPos(p, -9, o); return o.add(v4.set(dz * g * fl * .13, fy, -dx * g * fl * .13)) } if (nm === N && j === F.length - 1) return at(-.07, .23, fy, o); this.runPos(p, F[j][0] + .11, o); return o.add(v4.set(dz * g * fl * .07 + dx * .06, fy, -dx * g * fl * .07 + dz * .06)) };
      const a = pt(i, v5), nx = F[i + 1]; if (!nx) { out.copy(a); return 0 } const off = Math.max(F[i][0] + .20, nx[0] - .34); if (tau < off) { out.copy(a); return clamp((tau - off + .08) / .08, 0, 1) * .5 * run } const u = (tau - off) / (nx[0] - off), b = pt(i + 1, v6); out.lerpVectors(a, b, u * u * (3 - 2 * u)); out.y = fy + Math.sin(Math.PI * Math.pow(u, .8)) * (.08 + .26 * run); return (1 - u) * 1.3 * run * Math.sin(Math.min(1, u * 3) * 1.57) - (u > .7 ? (u - .7) * .8 * run : 0);
    };
    const pn = foot(N, -.17, P['f' + N]); let pk; if (tau < -.24) pk = foot(K, -.45, P['f' + K]); else {
      foot(K, -.45, v7); const st = this.runPos(p, -.45 + .11, v8), a0 = (st.x - p.bx) * dx + (st.z - p.bz) * dz + .06, w = p.pow || .6; const k = key([[-.24, a0, -.07, fy, .5], [-.12, -.62, -.17, fy + .30 + .20 * w, 1.35], [-.035, -.32, -.07, fy + .10, 1.0], [0, -.13, -.02, .115, .75], [.08, .38 + .1 * w, .05, .30 + .15 * w, .45], [.20, .62 + .12 * w, .16, .52 + .45 * w, .15], [.42, .56, .06, .34, .05], [.66, .50, -.13, fy, 0], [9, .50, -.13, fy, 0]], tau); at(k[1], k[2], k[3], P['f' + K]); pk = k[4]
    }
    if (tau > .36) { const u = ss((tau - .36) / .34); at(lerp(-.07, .42, u), lerp(.23, .16, u), fy + Math.sin(u * Math.PI) * .08, P['f' + N]) }
    P['p' + N] = tau > -.1 && tau < .36 ? clamp(tau + .1, 0, .3) * .9 : pn; P['p' + K] = pk; const psi = p.ang; P['y' + N] = psi + fl * .10; P['y' + K] = psi - fl * .35 * clamp(1 - Math.abs(tau) * 3, 0, 1);
    // hips, trunk, arms
    const w = p.pow || .6, tz = key([[-9, 0, 0, 0], [-.34, 0, .16, 0], [-.12, -.60, .06, .16], [0, -.05, .10 - .16 * w, .22], [.14, .55, .22, .12], [.45, .25, .12, 0], [.8, 0, .05, 0]], tau), cue = (p.cue || 0) * ss((tau + .75) / .3) * (1 - ss((tau - .1) / .3));
    const al = nm => (P['f' + nm].x - h.x) * dx + (P['f' + nm].z - h.z) * dz, aN = clamp(al(N) / .45, -1, 1), aK = clamp(al(K) / .45, -1, 1), bob = Math.abs(aN - aK) * .5; P.hip.set(h.x, hY - .035 - .05 * bob * run - (tau > -.2 && tau < .2 ? .045 : 0), h.z); if (tau > .4) { at(.42, .02, 0, v2); const u = ss((tau - .4) / .3); P.hip.x = lerp(P.hip.x, v2.x, u); P.hip.z = lerp(P.hip.z, v2.z, u) }
    const hy = psi + tz[1] * .62 * fl + cue * .42 + (aK - aN) * .10 * run * fl * (tau < -.3 ? 1 : 0); P.hq.setFromEuler(eu.set(tz[2] * .5, hy, fl * tz[3] * .55, 'YXZ')); P.sp = [.05 + .10 * run * (tau < -.2 ? 1 : 0) + tz[2] * .8, -tz[1] * .55 * fl + cue * .25 - (aK - aN) * .22 * run * fl * (tau < -.3 ? 1 : 0), fl * tz[3] * .5];
    const kk = ss((tau + .30) / .14) * (1 - ss((tau - .45) / .3)), sh = this.shY; const hand = (nm, opp, g) => { const o = P['h' + nm]; const f1 = opp * .30 * run + .10, y1 = hY + .22 + Math.max(0, opp) * .16 * run, l1 = .22 - Math.max(0, opp) * .06; let f2, y2, l2; if (g > 0) { const u = ss((tau + .02) / .2); f2 = lerp(-.10, .34, u); y2 = lerp(sh + .10, sh - .16, u); l2 = lerp(.60, .20, u) } else { f2 = lerp(.12, -.34, ss((tau + .1) / .2)); y2 = sh - .22; l2 = .50 } const a = lerp(f1, f2, kk), b = lerp(y1, y2, kk), c = lerp(l1, l2, kk) * g * fl; o.set(P.hip.x + dx * a + dz * c, b, P.hip.z + dz * a - dx * c) };
    hand(N, aK, 1); hand(K, aN, -1); dirY([1, -.45, -1], psi, P.eL); dirY([-1, -.45, -1], psi, P.eR); dirY([0, 0, 1], psi + cue * .3, P.kn); P.smile = P.cheer = 0; P.frown = clamp(tau + .5, 0, .5) * (tau < .2 ? 1 : 0);
    const e = tau < -.62 ? 0 : ss((tau + .62) / .12); if (p.tell) P.look.lerpVectors(p.tell, v2.set(p.bx, .1, p.bz), tau < .06 ? e : Math.max(0, 1 - (tau - .06) * 6)); this.x = P.hip.x; this.z = P.hip.z; this.yaw = psi; this.fst = {};
  }

  // ---------------------------------------------------------------- the keeper. body: from keeperBody()
  keep(b, dt) {
    const P = this.P; P.hip.copy(b.hip); P.hq.copy(b.hq); P.sp = [b.lean, 0, 0]; const rs = 1 - Math.min(1, b.off * 1.8), hd = b.hold ? .05 : .085; P.hL.copy(b.hL).addScaledVector(b.ax, -hd); P.hR.copy(b.hR).addScaledVector(b.ax, -hd); for (const q of [P.hL, P.hR]) { q.y -= .22 * rs; q.z -= .04 * rs } P.hL.x -= .10 * rs; P.hR.x += .10 * rs; P.eL.set(-.8, -.6, .5); P.eR.set(.8, -.6, .5); if (b.d > .3) { P.eL.set(0, -b.ax.x * .6 - .2, .8); P.eR.set(0, b.ax.x * .6 - .2, .8) } P.fL.copy(b.fL); P.fR.copy(b.fR); P.pL = b.pL; P.pR = b.pR; P.yL = Math.PI + .3; P.yR = Math.PI - .3; P.kn.copy(b.kn); P.look.copy(b.look); P.smile = b.hold ? .8 : 0; P.cheer = b.d * .4; P.frown = b.hold ? 0 : .35; this.gu = b.ax; this.x = b.hip.x; this.z = b.hip.z; this.yaw = Math.PI; this.fst = {};
  }

  // ---------------------------------------------------------------- solve the skeleton for the pose in P
  update(dt) {
    this.t += dt; this.mt += dt; let P = this.P; if (this.bw > 0) { this.bw = Math.max(0, this.bw - dt / this.bd); const w = ss(this.bw), S = this.S; if (w > 0) { for (const k of VK) P[k].lerp(S[k], w); for (const k of NK) P[k] = lerp(P[k], S[k], w); P.hq.slerp(S.hq, w); P.sp = P.sp.map((v, i) => lerp(v, S.sp[i], w)) } }
    const B = this.B; B.hips.position.copy(P.hip); B.hips.quaternion.copy(P.hq); eu.set(P.sp[0] * .5, P.sp[1] * .5, P.sp[2] * .5, 'YXZ'); B.spine.quaternion.setFromEuler(eu); B.chest.quaternion.setFromEuler(eu); this.root.updateMatrixWorld(true);
    // eyes and head
    B.chest.getWorldQuaternion(q1).invert(); B.head.getWorldPosition(v0); v2.copy(P.look).sub(v0).applyQuaternion(q1); const yw = clamp(Math.atan2(v2.x, v2.z), -1.25, 1.25), pt = clamp(-Math.atan2(v2.y, Math.hypot(v2.x, v2.z)), -.8, .8); this.hy = damp(this.hy || 0, yw, 14, dt); this.hp = damp(this.hp || 0, pt, 14, dt); B.neck.quaternion.setFromEuler(eu.set(this.hp * .4, this.hy * .4, 0, 'YXZ')); B.head.quaternion.setFromEuler(eu.set(this.hp * .45, this.hy * .45, 0, 'YXZ')); for (const s of 'LR') B['eye' + s].quaternion.setFromEuler(eu.set(this.hp * .15, clamp(yw - this.hy * .85, -.45, .45), 0, 'YXZ'));
    for (const s of 'LR') { this.ik('arm' + s, 'fore' + s, this.L[s].ud, this.L[s].fd, this.L[s].ua, this.L[s].fa, P['h' + s], P['e' + s], RP[s]); B['hand' + s].quaternion.identity(); this.ik('thigh' + s, 'shin' + s, this.L[s].td, this.L[s].sd, this.L[s].th, this.L[s].sh, P['f' + s], P['kn' + s] || P.kn, V001); q2.setFromEuler(eu.set(P['p' + s], P['y' + s], 0, 'YXZ')); B['foot' + s].parent.getWorldQuaternion(q1).invert(); B['foot' + s].quaternion.copy(q1).multiply(q2) }
    this.root.updateMatrixWorld(true);
    if (this.gl) for (const s of 'LR') { const g = this.gl[s], h = B['hand' + s]; h.getWorldPosition(g.position); if (this.gu) { frame(v2.copy(this.gu), v3.set(0, 0, -1), g.quaternion) } else { h.getWorldQuaternion(q1); v2.copy(this.L[s].fd).applyQuaternion(q1); frame(v2, v3.set(s === 'L' ? .4 : -.4, -.3, -1).applyQuaternion(P.hq), g.quaternion) } g.position.addScaledVector(v2.normalize(), .012) }
    this.blink -= dt; if (this.blink < -.14) this.blink = 1.4 + Math.random() * 3.2; const bl = this.blink < 0 ? Math.sin(-this.blink / .14 * Math.PI) : 0, w = [bl, P.smile, P.cheer, P.frown]; for (let i = 0; i < 4; i++) this.ex[i] = i ? damp(this.ex[i], w[i], 9, dt) : bl; for (const f of this.faces) for (let i = 0; i < 4; i++) f.morphTargetInfluences[i] = this.ex[i];
  }
  // two bones to a world point; pole = where the elbow or knee points
  ik(an, bn, d1, d2, l1, l2, target, pole, rp) {
    const a = this.B[an], f = this.B[bn]; a.parent.getWorldQuaternion(pq).invert(); a.getWorldPosition(t3); t4.copy(target).sub(t3); let d = t4.length(); const mx = l1 + l2 - .003, mn = Math.abs(l1 - l2) + .04; if (d > mx) { t4.multiplyScalar(mx / d); d = mx } if (d < mn) { t4.setLength(mn); d = mn } t5.copy(t4).normalize(); const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca); t6.copy(pole).addScaledVector(t5, -pole.dot(t5)).normalize(); t7.copy(t5).multiplyScalar(ca * l1).addScaledVector(t6, sa * l1);
    aim(d1, t8.copy(t7).normalize(), rp, t6, q4); a.quaternion.copy(pq).multiply(q4); aim(d2, t8.copy(t4).sub(t7).normalize(), rp, t6, q5); f.quaternion.copy(q4).invert().multiply(q5);
  }
}
const V001 = V(0, 0, 1), RP = { L: V(.35, -.3, -1).normalize(), R: V(-.35, -.3, -1).normalize() }, eu = new THREE.Euler();
const v0 = V(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), v6 = V(), v7 = V(), v8 = V(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), t7 = V(), t8 = V(), t9 = V(), q1 = Q(), q2 = Q(), q4 = Q(), q5 = Q(), pq = Q(), qa = Q(), qb = Q();
const dirY = (a, yaw, o) => { const c = Math.cos(yaw), s = Math.sin(yaw); return o.set(a[0] * c + a[2] * s, a[1], -a[0] * s + a[2] * c) };
function aim(d0, d1, p0, p1, out) { frame(d0, t9.copy(p0).addScaledVector(d0, -p0.dot(d0)), qa); frame(d1, t9.copy(p1).addScaledVector(d1, -p1.dot(d1)), qb); return out.copy(qb).multiply(qa.invert()) }

// ---- where a keeper's body is when the hands are at (x, y). Used for the full body and for your own eyes.
const REST_Y = 1.16; export { REST_Y };
export function makeBody() { return { hip: V(), hq: Q(), hL: V(), hR: V(), fL: V(), fR: V(), pL: 0, pR: 0, kn: V(0, 0, -1), look: V(0, 1, -8), ax: V(0, 1, 0), head: V(0, 1.45, .1), d: 0, phi: 0, lean: 0, hold: false } }
export function keeperBody(k, b, t, h = 1.53) {
  const sc = h / 1.53, sd = k.x < 0 ? -1 : 1, ax = Math.abs(k.x), low = clamp(1 - (k.y - .15) / 1.7, 0, 1), d = b.d = ss((ax - .5) / .75), phi = b.phi = d * lerp(.80, 1.5, low) + (1 - d) * k.x * .22 * sd; const s = Math.sin(phi) * sd, c = Math.cos(phi), z = -.30; b.ax.set(s, c, 0);
  // standing: hips under the shoulders, knees bend for low balls. Flying: hips trail behind the hands
  const bob = (1 - d) * Math.abs(Math.sin(t * 5.2)) * .018, bend = clamp((.85 - k.y) / .7, 0, 1), sx = k.x * .55, sy = lerp(.70, .46, bend) * sc - .03 - bob + clamp((k.y - 1.7) / .7, 0, 1) * .14, fx = k.x - s * 1.02 * sc, fy = Math.max(.19, k.y - c * 1.02 * sc);
  b.hip.set(lerp(sx, fx, d), lerp(sy, fy, d), lerp(.12, -.05, d)); q1.setFromAxisAngle(v0.set(0, 0, 1), -phi * sd * (d > 0 ? 1 : .6)); q2.setFromEuler(eu.set((1 - d) * lerp(.30, .85, bend), Math.PI, 0, 'YXZ')); b.hq.copy(q1).multiply(q2); b.lean = (1 - d) * lerp(.18, .55, bend) - d * .12;
  const px = c * .125, py = -s * .125; if (k.two) { b.hR.set(k.rx, k.ry, z); b.hL.set(k.lx, k.ly, z) } else { b.hR.set(k.x + px, k.y + py, z); b.hL.set(k.x - px, k.y - py, z) } const open = k.hold ? 0 : 1; b.hold = k.hold;
  // legs: a wide stance, or stretched out behind with the top knee tucked
  const up = clamp((k.y - 1.9) / .5, 0, 1) * .12 * (1 - d); for (const q of ['L', 'R']) { const g = q === 'R' ? 1 : -1, F = b['f' + q], lead = g === sd ? 1 : 0; const X = g * .27 * sc + k.x * .28, Y = .075 + up; const lx = b.hip.x - s * (lead ? .70 : .52) * sc + g * c * .10, ly = b.hip.y - c * (lead ? .70 : .52) * sc + (lead ? -.06 : .20 * Math.abs(s)); F.set(lerp(X, lx, d), Math.max(.07, lerp(Y, ly, d)), lerp(.10, lead ? .06 : .34, d)); b['p' + q] = d * .9 + up * 4 } b.kn.set(s * .15, .1 * d, -1);
  b.off = k.hold ? 1 : Math.hypot(k.x, k.y - REST_Y); b.head.copy(b.hip).addScaledVector(b.ax, .66 * sc); if (d < 1) b.head.z = lerp(-.12, -.05, d); return b;
}

function tune(o) {
  const m = o.material; if (m.userData.done) return; m.userData.done = 1; const n = m.name; if (m.map) m.map.anisotropy = 4;
  if (n === 'skin') { m.roughness = .58; skinShade(m) } else if (n === 'hair') { m.roughness = .5; m.alphaTest = .42; m.side = THREE.DoubleSide; m.alphaToCoverage = true } else if (n === 'eyebrows' || n === 'eyelashes') { m.alphaTest = .3; m.alphaToCoverage = true; o.castShadow = false } else if (n === 'eyes') { m.roughness = .06; m.envMapIntensity = 1.6; o.castShadow = false }
}
// cheap light bleeding through skin: warm the shadow edge and lift the rim a little
function skinShade(m) { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0); outgoingLight += diffuseColor.rgb * vec3(0.30, 0.10, 0.05) * (0.18 + rim * 0.9) * dot(reflectedLight.indirectDiffuse, vec3(0.6)) / max(0.05, dot(diffuseColor.rgb, vec3(0.6)));\n#include <opaque_fragment>`) } }
