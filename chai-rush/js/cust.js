// The people at the counter: loads a rigged character (models/*.glb, built by tools/people.py) and moves it with
// inverse kinematics. They walk in, order, wait, get cross, take the glass, drink, pay and walk off.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from '../vendor/jsm/utils/SkeletonUtils.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ss = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const loader = new GLTFLoader(), cache = {};
export const base = new URL('../', import.meta.url).href;
export function loadModel(name) { return cache[name] = cache[name] || loader.loadAsync(base + 'models/' + name + '.glb?v=1').catch(e => { delete cache[name]; throw e }) }

// quaternion whose local +y runs along `up` and local +z faces `face`
const mX = V(), mY = V(), mZ = V(), mM = new THREE.Matrix4();
export function frame(up, face, out) { mY.copy(up).normalize(); mX.crossVectors(mY, face).normalize(); mZ.crossVectors(mX, mY); mM.makeBasis(mX, mY, mZ); return out.setFromRotationMatrix(mM) }

// ---------------------------------------------------------------- a rigged body with two-bone arms and legs
export class Rig {
  constructor(gltf, scale = 1) {
    const sc = this.obj = skClone(gltf.scene); this.root = new THREE.Group(); this.root.add(sc); this.ud = gltf.scene.userData; this.root.scale.setScalar(scale); this.scale = scale; const B = this.B = {}; this.rest = {};
    sc.traverse(o => { if (o.isBone) { B[o.name] = o; this.rest[o.name] = o.position.clone() } if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; tune(o); if (o.morphTargetInfluences) (this.faces = this.faces || []).push(o) } });
    const len = b => this.rest[b].length(); this.L = {};
    for (const s of 'LR') this.L[s] = { ua: len('fore' + s), fa: len('hand' + s), th: len('shin' + s), sh: len('foot' + s), ud: this.rest['fore' + s].clone().normalize(), fd: this.rest['hand' + s].clone().normalize(), td: this.rest['shin' + s].clone().normalize(), sd: this.rest['foot' + s].clone().normalize() };
    this.hipY = this.rest.hips.y; this.footY = this.hipY + this.rest.thighL.y + this.rest.shinL.y + this.rest.footL.y; this.ftX = Math.abs(this.rest.thighL.x);
    this.shY = this.hipY + this.rest.spine.y + this.rest.chest.y + this.rest.claL.y + this.rest.armL.y;
    // how a glass (or a kettle handle) sits in the half-closed right hand
    const kn = V(...this.ud.knuckle), pn = V(...this.ud.palmN), al = V(...this.ud.along); this.palm = V(...this.ud.palm).addScaledVector(pn, .020).addScaledVector(al, .012);
    const bl = kn.clone().addScaledVector(al, .12).normalize(); this.gripQ = frame(bl, pn.clone().addScaledVector(bl, -pn.dot(bl)).normalize(), Q()); this.gripInv = this.gripQ.clone().invert();
  }
  // put the right palm at p with the held thing standing along `up`, palm looking along `face` (all in body space)
  hold(p, up, face, pole) { frame(up, face, qh); qh.multiply(this.gripInv); hp.copy(this.palm).applyQuaternion(qh); hp.subVectors(p, hp); this.arm('R', hp, qh, pole) }
  // two-bone arm to a target in body space; q = wanted hand orientation (body space)
  arm(s, p, q, pole) {
    const B = this.B, L = this.L[s], a = B['arm' + s], f = B['fore' + s], h = B['hand' + s], root = this.root;
    a.parent.getWorldQuaternion(pq); a.getWorldPosition(t3); root.worldToLocal(t3); root.getWorldQuaternion(q3).invert(); pq.premultiply(q3);        // everything in body space
    t4.copy(p).sub(t3); let d = t4.length(); const mx = L.ua + L.fa - .004, mn = Math.abs(L.ua - L.fa) + .03; if (d > mx) { t4.multiplyScalar(mx / d); d = mx } if (d < mn) { t4.normalize().multiplyScalar(mn); d = mn }
    const ca = clamp((L.ua * L.ua + d * d - L.fa * L.fa) / (2 * L.ua * d), -1, 1), A = Math.acos(ca); t5.copy(t4).normalize(); t6.copy(pole).addScaledVector(t5, -pole.dot(t5)).normalize();
    const el = t7.copy(t5).multiplyScalar(ca * L.ua).addScaledVector(t6, Math.sin(A) * L.ua);
    aimBone(L.ud, t8.copy(el).normalize(), RP[s], t6, q4); a.quaternion.copy(pq).invert().multiply(q4); aimBone(L.fd, t8.copy(t4).sub(el).normalize(), RP[s], t6, q5);
    if (q) { q6.copy(q5).invert().multiply(q); q5.multiply(q8.identity().slerp(twistOf(q6, L.fd, q7), .55)) }      // share the wrist's twist with the forearm
    f.quaternion.copy(q4).invert().multiply(q5); if (q) h.quaternion.copy(q5).invert().multiply(q); else h.quaternion.identity();
  }
  leg(s, p, fwd = V001) {
    const B = this.B, L = this.L[s], a = B['thigh' + s], f = B['shin' + s], h = B['foot' + s]; a.parent.getWorldQuaternion(pq); a.getWorldPosition(t3); this.root.worldToLocal(t3); this.root.getWorldQuaternion(q3).invert(); pq.premultiply(q3);
    t4.copy(p).sub(t3); const d = Math.min(t4.length(), L.th + L.sh - .002); t5.copy(t4).normalize(); const ca = clamp((L.th * L.th + d * d - L.sh * L.sh) / (2 * L.th * d), -1, 1), A = Math.acos(ca); t6.copy(fwd).addScaledVector(t5, -fwd.dot(t5)).normalize();
    const kn = t7.copy(t5).multiplyScalar(ca * L.th).addScaledVector(t6, Math.sin(A) * L.th); aimBone(L.td, t8.copy(kn).normalize(), V001, t6, q4); a.quaternion.copy(pq).invert().multiply(q4);
    aimBone(L.sd, t8.copy(t5).multiplyScalar(d).sub(kn).normalize(), V001, t6, q5); f.quaternion.copy(q4).invert().multiply(q5); h.quaternion.copy(q5).invert();
  }
}
const V001 = V(0, 0, 1), t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), t7 = V(), t8 = V(), t9 = V(), hp = V(), q3 = Q(), q1 = Q(), q4 = Q(), q5 = Q(), q6 = Q(), q7 = Q(), q8 = Q(), pq = Q(), qa = Q(), qb = Q(), qh = Q();
const RP = { L: V(.35, -.3, -1).normalize(), R: V(-.35, -.3, -1).normalize() };
// rotation taking rest direction d0 to d1, with the rest pole turning towards the wanted pole
function aimBone(d0, d1, p0, p1, out) { frame(d0, t9.copy(p0).addScaledVector(d0, -p0.dot(d0)), qa); frame(d1, t9.copy(p1).addScaledVector(d1, -p1.dot(d1)), qb); return out.copy(qb).multiply(qa.invert()) }
function twistOf(q, ax, out) { const d = q.x * ax.x + q.y * ax.y + q.z * ax.z; out.set(ax.x * d, ax.y * d, ax.z * d, q.w); if (out.lengthSq() < 1e-8) return out.identity(); out.normalize(); if (out.w < 0) out.set(-out.x, -out.y, -out.z, -out.w); return out }
function tune(o) {
  const m = o.material; if (m.userData.done) return; m.userData.done = 1; const n = m.name; if (m.map) m.map.anisotropy = 4;
  if (n === 'skin') { m.roughness = .56; skinShade(m) } else if (n === 'hair') { m.roughness = .5; m.alphaTest = .42; m.side = THREE.DoubleSide; m.alphaToCoverage = true } else if (n === 'eyebrows' || n === 'eyelashes') { m.alphaTest = .3; m.alphaToCoverage = true; o.castShadow = false } else if (n === 'eyes') { m.roughness = .06; m.envMapIntensity = 1.6; o.castShadow = false }
}
// cheap light bleeding through skin: warm the shadow edge and lift the rim a little
function skinShade(m) { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0); outgoingLight += diffuseColor.rgb * vec3(0.30, 0.10, 0.05) * (0.18 + rim * 0.9) * dot(reflectedLight.indirectDiffuse, vec3(0.6)) / max(0.05, dot(diffuseColor.rgb, vec3(0.6)));\n#include <opaque_fragment>`) } }

// ---------------------------------------------------------------- a customer
// keep (or drop) the triangles that hang mostly on some bones
export function trim(o, set, keep) {
  const g = o.geometry, ix = g.index, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, out = [], on = i => { let s = 0; for (let k = 0; k < 4; k++) if (set[o.skeleton.bones[si.getComponent(i, k)].name]) s += sw.getComponent(i, k); return s > .5 === keep };
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (on(a) && on(b) && on(c)) out.push(a, b, c) } if (!out.length) { o.visible = false; return false }
  const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); for (const k in g.morphAttributes) n.morphAttributes[k] = g.morphAttributes[k]; n.morphTargetsRelative = g.morphTargetsRelative; n.setIndex(out); o.geometry = n; return true;
}
export const STAND = -.52;                       // where people stand (the counter's edge is near -.2)
const SCALE = { zoya: 1.05, meena: 1.0, maushi: 1.06, sethi: .95, pawar: .96, dev: .96 };
export class Cust extends Rig {
  constructor(name, gltf) {
    super(gltf, SCALE[name] || 1); this.name = name; this.t = Math.random() * 20; this.seed = Math.random(); this.x = 9; this.z = -3; this.yaw = 0; this.v = 0; this.ph = 0; this.path = []; this.state = 'away'; this.st = 0; this.free = true;
    this.expr = [0, 0, 0, 0]; this.blink = 2; this.look = V(0, 1.4, 1); this.mad = 0; this.lean = .03; this.twist = 0; this.nod = 0; this.bob = 0; this.wk = 0; this.up = 0;
    if (name === 'maushi') this.obj.traverse(o => { if (o.isSkinnedMesh && !/sari/i.test(o.material.name)) trim(o, { thighL: 1, thighR: 1, shinL: 1, shinR: 1 }, false) });      // legs would poke through the sari as she walks
    const y = this.shY; this.h = { L: V(.24, y * .6, .05), R: V(-.24, y * .6, .05) }; this.cup = null; this.idle = Math.floor(Math.random() * 4); this.root.visible = false;
  }
  // walk through a list of [x, z] points; done() when there
  go(path, speed, done) { this.path = path.slice(); this.speed = speed; this.done = done; this.free = false; this.root.visible = true }
  put(x, z) { this.x = x; this.z = z; this.v = 0 }
  set(s) { this.state = s; this.st = 0 }
  // hand target (body space) of a world point
  local(p, out) { out.copy(p); return this.root.worldToLocal(out) }

  update(dt, W) {        // W: {look, cup: glass object when drinking}
    this.t += dt; this.st += dt; const T = this.t, s = this.state, y = this.shY, h = this.h;
    // ---- walking: feet stay planted while they carry the body
    let want = 0, yawT = 0; const p = this.path[0];
    if (p) { const dx = p[0] - this.x, dz = p[1] - this.z, d = Math.hypot(dx, dz), last = this.path.length === 1; yawT = Math.atan2(dx, dz); want = last ? Math.min(this.speed, .25 + d * 3.2) : this.speed; if (last && d < .3) yawT *= clamp(d / .3, 0, 1); if (d < (last ? .02 : .22)) { this.path.shift(); if (!this.path.length) { const f = this.done; this.done = null; if (last) { this.x = p[0]; this.z = p[1] } if (f) f() } } this.v = damp(this.v, want, 7, dt); const m = Math.min(d, this.v * dt); this.x += dx / (d || 1) * m; this.z += dz / (d || 1) * m } else this.v = damp(this.v, 0, 10, dt);
    let dy = yawT - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * (1 - Math.exp(-dt * 8)); const w = this.wk = damp(this.wk, clamp(this.v / .9, 0, 1), 9, dt), stride = (this.name === 'maushi' ? .19 : .30) * clamp(this.v / 1.2, .5, 1.25); this.ph += dt * this.v / (4 * stride) * (this.v > .02 ? 1 : 0);
    const cyc = u => { u -= Math.floor(u); return u < .5 ? [1 - 4 * u, 0] : [-1 + 4 * (u - .5), Math.sin((u - .5) * 2 * Math.PI)] }, fL = cyc(this.ph), fR = cyc(this.ph + .5);
    // ---- what the hands, head and face are doing
    const m = this.mad; let lean = .03 + .02 * Math.sin(T * .7 + this.seed * 6), twist = Math.sin(T * .53 + this.seed * 9) * .06, nod = 0, smile = .12, cheer = 0, frown = 0, bob = Math.sin(T * 1.5) * .004, k = 9, cup = null, tip = 0, Lq = null;
    const L = t1.set(.235, y * .60 + Math.sin(T * 1.2) * .006, .05), R = t2.set(-.235, y * .60 + Math.sin(T * 1.2 + 1) * .006, .05), top = (.982 - 0) / this.scale, edge = (-.25 - STAND) / this.scale; let up = null, face = null;
    if (w > .02) { const sw = Math.sin(this.ph * 6.283) * .17 * w; L.z += -sw; R.z += sw; L.y += Math.abs(sw) * .25; R.y += Math.abs(sw) * .25; lean += .05 * w; bob += (Math.abs(Math.cos(this.ph * 6.283)) * .024 - .02) * w; twist += Math.sin(this.ph * 6.283) * .10 * w; k = 14 }
    if (s === 'wait' || s === 'order') {
      const id = this.idle, tm = m > .72 ? 2 : m > .42 ? 1 : 0; smile = tm ? 0 : .3; frown = tm === 2 ? .95 : tm ? .4 : 0;
      if (s === 'order') { const u = Math.sin(clamp(this.st / 1.3, 0, 1) * Math.PI); R.set(-.20, lerp(y * .72, y * 1.10, u), .26); R.x += Math.sin(this.st * 13) * .045 * u; L.set(.20, top, edge); smile = .5 + .4 * Math.max(0, Math.sin(this.st * 17)); lean = .08 }
      else if (tm === 0) { if (id === 0) { L.set(.19, top, edge); R.set(-.19, top, edge); lean = .12 } else if (id === 1) { L.set(.21, top, edge); lean = .07; twist -= .10 } else if (id === 2) { R.set(-.05, y * .80, .30); L.set(.07, y * .76, .27); nod = .28 } else { L.set(.13, y * .70, .16); R.set(-.10, y * .70, .18); lean = 0 } }
      else if (tm === 1) { const c = (T * .28 + this.seed) % 1; if (c < .5) { L.set(.19, top + Math.max(0, Math.sin(T * 13)) * .035, edge + .02); lean = .13; R.set(-.22, top, edge) } else { L.set(-.02, y * .84, .27); R.set(-.20, y * .62, .10); nod = .34; twist += .1; Lq = 1 } }       // drums on the counter, looks at the watch
      else { const u = .5 + .5 * Math.sin(T * 7), b2 = Math.sin(T * 2.1) > -.2; if (b2) { L.set(.33, y * (.86 + .10 * u), .28); R.set(-.33, y * (.86 + .10 * u), .28) } else { L.set(.19, top + Math.max(0, Math.sin(T * 17)) * .06, edge + .02); R.set(-.19, top + Math.max(0, -Math.sin(T * 17)) * .06, edge + .02) } lean = .16 + .04 * u; bob -= .012 * u; k = 16 }
    } else if (s === 'take' && W && W.cup) { const u = ss(this.st / .34); this.local(t9b.copy(W.cup).add(t8b.set(0, .06, 0)), R); R.x = lerp(-.22, R.x, u); R.y = lerp(y * .72, R.y, u); R.z = lerp(.18, R.z, u); lean = .20 * u; smile = .8; cheer = .35; up = [0, 1, 0]; face = [1, 0, .15]; k = 26; L.set(.20, top, edge) }
    else if (s === 'drink') {       // first a sip, then a longer one, then "aah"
      const t = this.st, sip = Math.max(ss((t - .18) / .3) * (1 - ss((t - .85) / .2)), 0); const mx = -.012, my = this.rest.head.y * .0 + this.ud.eye[1] - .088, mz = this.ud.eye[2] + .072; R.set(lerp(-.15, mx, sip), lerp(y * .80, my, sip), lerp(.30, mz, sip)); up = [0, 1 - .45 * sip, .18 - .95 * sip]; face = [1, .1, .1]; nod = -.24 * sip; smile = 1; cheer = t > 1.0 ? .55 * ss((t - 1.0) * 5) : 0; k = 15; tip = sip; L.set(.20, top, edge); if (t > 1.05) { L.set(.24, y * (.94 + .05 * Math.sin(t * 9)), .24) } lean = .02 - .07 * sip }
    else if (s === 'leave') { smile = .9; if (this.cup) { R.set(-.17, y * .76, .27); up = [0, 1, .1]; face = [1, 0, .2] } if (this.st < .7) L.set(.30, y * 1.16 + Math.sin(this.st * 16) * .03, .15) }
    else if (s === 'storm') { frown = 1; smile = 0; if (this.st < .8) { const u = Math.sin(this.st / .8 * Math.PI); L.set(.34, y * lerp(.7, 1.18, u), .24); R.set(-.34, y * lerp(.7, 1.18, u), .24); nod = -.12 * u } else { lean += .06; nod = .10 } k = 15 }
    else if (s === 'cheer') { const u = Math.abs(Math.sin(T * 7 + this.seed * 6)); L.set(.30, y * (1.18 + .10 * u), .12); R.set(-.30, y * (1.18 + .10 * u), .12); smile = 1; cheer = 1; bob += u * .05 }
    else if (s === 'film') { R.set(-.06, y * .98, .38); L.set(.08, y * .90, .34); smile = .7; lean = .02 }
    if (s === 'wait' && this.film && m < .5) { R.set(-.07, y * 1.0, .36); L.set(.06, y * .93, .33); nod = 0; smile = .8 }
    const kk = 1 - Math.exp(-k * dt); h.L.lerp(L, kk); h.R.lerp(R, kk); this.lean = damp(this.lean, lean, 7, dt); this.twist = damp(this.twist, twist, 7, dt); this.nod = damp(this.nod, nod, 9, dt); this.bob = damp(this.bob, bob, 18, dt); this.up = damp(this.up, up ? 1 : 0, 14, dt);
    // ---- pose
    const B = this.B; this.root.position.set(this.x, 0, this.z); this.root.rotation.y = this.yaw; B.hips.position.set(Math.sin(this.ph * 6.283) * .012 * w, this.hipY - .012 - .018 * w + this.bob, 0); B.hips.rotation.set(this.lean * .35, this.twist * .4, 0); B.spine.rotation.set(this.lean * .4, this.twist * .3, 0); B.chest.rotation.set(this.lean * .35 + Math.sin(T * 1.5) * .008, this.twist * .3, 0); this.root.updateMatrixWorld(true);
    if (up) { this.uv = this.uv || V(0, 1, 0); this.fv = this.fv || V(1, 0, 0); this.uv.lerp(t9b.set(...up), kk); this.fv.lerp(t9b.set(...face), kk) }
    if (this.up > .5 && this.uv) this.hold(h.R, this.uv, this.fv, PR); else this.arm('R', h.R, null, PR); this.arm('L', h.L, null, PL);
    this.leg('L', t9b.set(this.ftX + .035, this.footY + fL[1] * .085 * w, fL[0] * stride * w)); this.leg('R', t9b.set(-this.ftX - .035, this.footY + fR[1] * .085 * w, fR[0] * stride * w));
    // glass in the hand
    if (this.cup) { this.root.updateMatrixWorld(true); const hd = B.handR; hd.getWorldQuaternion(q1); this.cup.quaternion.copy(q1).multiply(this.gripQ); t9b.copy(this.palm).applyQuaternion(q1).multiplyScalar(this.scale); hd.getWorldPosition(this.cup.position).add(t9b); t9b.set(0, -.062, 0).applyQuaternion(this.cup.quaternion); this.cup.position.add(t9b); this.sip = tip }
    // ---- face and eyes
    this.blink -= dt; if (this.blink < -.14) this.blink = 1.6 + Math.random() * 3.4; const bl = this.blink < 0 ? Math.sin(-this.blink / .14 * Math.PI) : s === 'drink' ? tip * .9 : 0, wantE = [bl, smile, cheer, frown]; for (let i = 0; i < 4; i++) this.expr[i] = i ? damp(this.expr[i], wantE[i], 8, dt) : bl; if (this.faces) for (const f of this.faces) for (let i = 0; i < 4; i++) f.morphTargetInfluences[i] = this.expr[i];
    const g = Lq ? t9b.copy(h.L).applyMatrix4(this.root.matrixWorld) : w > .5 ? t9b.set(this.x + Math.sin(this.yaw) * 3, 1.4, this.z + Math.cos(this.yaw) * 3) : W && W.look ? t9b.copy(W.look) : t9b.set(0, 1.5, 1.1); this.look.lerp(g, 1 - Math.exp(-dt * 6)); B.head.getWorldPosition(t2); t3.copy(this.look).sub(t2); this.root.getWorldQuaternion(q1).invert(); t3.applyQuaternion(q1);
    const yaw = clamp(Math.atan2(t3.x, Math.max(.15, t3.z)), -.9, .9), pit = clamp(-Math.atan2(t3.y - .10, Math.hypot(t3.x, t3.z)), -.35, .55), sway = Math.sin(T * .9 + this.seed * 5) * .03;
    B.neck.rotation.set((pit * .6 - this.lean + this.nod) * .5, (yaw * .8 - this.twist) * .45, sway); B.head.rotation.set((pit * .6 - this.lean + this.nod) * .5, (yaw * .8 - this.twist) * .45, sway); const ex = clamp(pit * .35, -.3, .3), ey = clamp(yaw * .25, -.35, .35); B.eyeL.rotation.set(ex, ey, 0); B.eyeR.rotation.set(ex, ey, 0);
  }
  headTop(out) { this.B.head.getWorldPosition(out); out.y += .25 * this.scale; return out }
}
const t8b = V(), t9b = V(), PR = V(-.75, -.8, -.45), PL = V(.75, -.8, -.45);
