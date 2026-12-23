// The main characters: loads a rigged person (models/*.glb, built by tools/people.py) and moves them with inverse kinematics.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from '../vendor/jsm/utils/SkeletonUtils.js';
import { mat, base, VER } from './gfx.js?v=1';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const loader = new GLTFLoader(), cache = {};
export function loadModel(name) { return cache[name] = cache[name] || loader.loadAsync(base + 'models/' + name + '.glb?v=' + VER).catch(e => { delete cache[name]; throw e }) }
const mX = V(), mY = V(), mZ = V(), mM = new THREE.Matrix4();
export function frame(up, face, out) { mY.copy(up).normalize(); mX.crossVectors(mY, face).normalize(); mZ.crossVectors(mX, mY); mM.makeBasis(mX, mY, mZ); return out.setFromRotationMatrix(mM) }
// a closed, smooth path through keys [u, ...values]
export function keyed(K, u) { const n = K.length; let i = n - 1; while (i > 0 && K[i][0] > u) i--; const g = j => { const k = ((j % n) + n) % n, o = Math.floor(j / n); return [K[k][0] + o, K[k]] }; const [t0, a] = g(i - 1), [t1, b] = g(i), [t2, c] = g(i + 1), [t3, d] = g(i + 2), t = (u - t1) / (t2 - t1), h = t2 - t1, A = 2 * t ** 3 - 3 * t * t + 1, B = t ** 3 - 2 * t * t + t, C = 1 - A, D = t ** 3 - t * t; return b.slice(1).map((v, j) => A * v + B * (c[j + 1] - a[j + 1]) / (t2 - t0) * h + C * c[j + 1] + D * (d[j + 1] - v) / (t3 - t1) * h) }
//        u   lower hand        upper hand        lean twist
const HELM = [[0, .40, 1.00, .50, .10, 1.44, .44, .42, -.35], [.33, .42, .94, .08, .10, 1.34, .36, .14, .16], [.47, .42, 1.08, .10, .10, 1.46, .36, .08, .1], [.8, .38, 1.18, .50, .12, 1.60, .42, .2, -.3]];

export class Person {
  constructor(gltf, { scale = 1, oar = null } = {}) {
    const sc = this.obj = skClone(gltf.scene); this.root = new THREE.Group(); this.root.add(sc); this.ud = gltf.scene.userData; this.root.scale.setScalar(scale); this.scale = scale; const B = this.B = {}; this.rest = {};
    sc.traverse(o => { if (o.isBone) { B[o.name] = o; this.rest[o.name] = o.position.clone() } if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; tune(o); if (o.morphTargetInfluences) (this.faces = this.faces || []).push(o) } });
    const len = b => this.rest[b].length(); this.L = {}; for (const s of 'LR') this.L[s] = { ua: len('fore' + s), fa: len('hand' + s), th: len('shin' + s), sh: len('foot' + s), ud: this.rest['fore' + s].clone().normalize(), fd: this.rest['hand' + s].clone().normalize(), td: this.rest['shin' + s].clone().normalize(), sd: this.rest['foot' + s].clone().normalize() };
    this.hipY = this.rest.hips.y; this.footY = this.hipY + this.rest.thighL.y + this.rest.shinL.y + this.rest.footL.y; const kn = V(...this.ud.knuckle), al = V(...this.ud.along), fx = v => V(-v.x, v.y, v.z); this.kn = { R: kn, L: fx(kn) }; this.al = { R: al, L: fx(al) };
    this.oar = oar; if (oar) this.root.add(oar); this.t = Math.random() * 9; this.blink = 2; this.expr = [0, 0, 0, 0]; this.smile = .3; this.cheer = 0; this.c = null; this.side = 1; this.sw = 1; this.look = 0;
  }
  // u = place in the stroke (0 = the oar goes in); mood: row | stand | cheer | sad
  update(dt, u = 0, mood = 'row', steer = 0) {
    this.t += dt; const T = this.t, h = this.hipY / .95; let k, oar = !!this.oar, head = .02, hipDrop = 0, roll = 0;
    if (mood === 'row') { k = keyed(HELM, u); hipDrop = .045 }
    else if (mood === 'cheer') { const a = Math.sin(T * 9), b = Math.cos(T * 9); k = [.34 + .06 * a, 1.80 + .06 * b, .14, -.34 + .06 * a, 1.80 - .06 * b, .14, -.05, .1 * a]; hipDrop = .02 + .03 * Math.abs(a); oar = false; head = -.15; roll = .04 * a }
    else if (mood === 'sad') { k = [.22, .80, .10, -.22, .80, .10, .14, .02 * Math.sin(T)]; oar = false; head = .45 }
    else { const a = Math.sin(T * 1.3); k = oar ? [.34, 1.02 + .01 * a, .30, .08, 1.46 + .01 * a, .34, .06, -.08 + .03 * a] : [.24, .84, .08, -.24, .84, .08, .02, .05 * a]; hipDrop = .012 }
    if (!this.c) this.c = k.slice(); const f = 1 - Math.exp(-(mood === 'row' ? 40 : 8) * dt); for (let i = 0; i < 8; i++) this.c[i] += (k[i] - this.c[i]) * f; k = this.c; this.side = damp(this.side, steer, 6, dt);
    const S = this.sw, B = this.B, lean = k[6], tw = k[7] * S; B.hips.position.set(0, this.hipY - hipDrop * h, -lean * .12); B.hips.rotation.set(lean * .35, tw * .3, roll - this.side * .05); B.spine.rotation.set(lean * .3, tw * .3, roll - this.side * .05); B.chest.rotation.set(lean * .35, tw * .4, -this.side * .05); B.neck.rotation.set(-lean * .4 + head * .5, -tw * .5 + this.look * .5, this.side * .05); B.head.rotation.set(-lean * .4 + head * .5, -tw * .4 + this.look * .5, this.side * .06);
    this.root.updateMatrixWorld(true); const lo = t10.set(k[0] * S, k[1], k[2]).multiplyScalar(h), up = t11.set(k[3] * S, k[4], k[5]).multiplyScalar(h), a = S > 0 ? 'L' : 'R', b = S > 0 ? 'R' : 'L'; let qa1 = null, qb1 = null;
    if (oar) { const ax = t12.copy(up).sub(lo).normalize(); qa1 = this.grip(a, ax, lo, q9); qb1 = this.grip(b, ax, up, q10); this.oar.visible = true; frame(ax, V001, this.oar.quaternion); this.oar.position.copy(lo).addScaledVector(t9.copy(this.al[a]).applyQuaternion(qa1), .075) } else if (this.oar) this.oar.visible = false;
    this.arm(a, t1.copy(lo), qa1, V3e.set(S * .9, -.75, -.4)); this.arm(b, t1.copy(up), qb1, V3e.set(-S * .9, -.75, -.4)); for (const s of 'LR') { const d = s === 'L' ? 1 : -1, w = mood === 'row' ? 1 : .5; this.leg(s, t1.set(d * (.12 + .08 * w), this.footY, d * S * .2 * w)) }
    this.blink -= dt; if (this.blink < -.14) this.blink = 1.6 + Math.random() * 3.4; const bl = this.blink < 0 ? Math.sin(-this.blink / .14 * Math.PI) : 0, want = [bl, mood === 'sad' ? 0 : this.smile, mood === 'cheer' ? .9 : this.cheer, mood === 'sad' ? .8 : 0]; for (let i = 0; i < 4; i++) this.expr[i] = i ? damp(this.expr[i], want[i], 9, dt) : bl; if (this.faces) for (const f of this.faces) for (let i = 0; i < 4; i++) f.morphTargetInfluences[i] = this.expr[i];
  }
  // hand orientation that wraps the fingers round a shaft running along ax
  grip(s, ax, p, out) { const sh = t13.set((s === 'L' ? 1 : -1) * .19, this.hipY * 1.45, .05), fd = t14.copy(p).sub(sh); aimBone(this.kn[s], ax, this.al[s], fd, out); return out }
  // two-bone arm to a target in body space; q = wanted hand orientation (body space)
  arm(s, p, q, pole, hard) {
    const B = this.B, L = this.L[s], a = B['arm' + s], f = B['fore' + s], h = B['hand' + s]; const root = this.root;
    a.parent.getWorldQuaternion(pq); a.getWorldPosition(t3); root.worldToLocal(t3); root.getWorldQuaternion(q3).invert(); pq.premultiply(q3);        // everything in body space
    t4.copy(p).sub(t3); let d = t4.length(), mx = L.ua + L.fa - .004; if (d > mx) { t4.multiplyScalar(mx / d); d = mx } const mn = Math.abs(L.ua - L.fa) + .03; if (d < mn) { t4.normalize().multiplyScalar(mn); d = mn }
    const ca = clamp((L.ua * L.ua + d * d - L.fa * L.fa) / (2 * L.ua * d), -1, 1), A = Math.acos(ca); t5.copy(t4).normalize(); t6.copy(pole).addScaledVector(t5, -pole.dot(t5)).normalize();
    const el = t7.copy(t5).multiplyScalar(ca * L.ua).addScaledVector(t6, Math.sin(A) * L.ua);      // elbow from shoulder
    aimBone(L.ud, t8.copy(el).normalize(), restPole(s), t6, q4); a.quaternion.copy(pq).invert().multiply(q4);
    aimBone(L.fd, t8.copy(t4).sub(el).normalize(), restPole(s), t6, q5);
    if (q) {   // share the wrist's twist with the forearm so the skin doesn't wring
      q6.copy(q5).invert().multiply(q); const tw = twistOf(q6, L.fd, q7); q8.identity().slerp(tw, .55); q5.multiply(q8);
    }
    f.quaternion.copy(q4).invert().multiply(q5); if (q) h.quaternion.copy(q5).invert().multiply(q); else h.quaternion.identity();
  }
  leg(s, p, fwd = V001) {
    const B = this.B, L = this.L[s], a = B['thigh' + s], f = B['shin' + s], h = B['foot' + s]; a.parent.getWorldQuaternion(pq); a.getWorldPosition(t3); this.root.worldToLocal(t3); this.root.getWorldQuaternion(q3).invert(); pq.premultiply(q3);
    t4.copy(p).sub(t3); let d = Math.min(t4.length(), L.th + L.sh - .002); t5.copy(t4).normalize(); const ca = clamp((L.th * L.th + d * d - L.sh * L.sh) / (2 * L.th * d), -1, 1), A = Math.acos(ca); t6.copy(fwd).addScaledVector(t5, -fwd.dot(t5)).normalize();
    const kn = t7.copy(t5).multiplyScalar(ca * L.th).addScaledVector(t6, Math.sin(A) * L.th); aimBone(L.td, t8.copy(kn).normalize(), V001, t6, q4); a.quaternion.copy(pq).invert().multiply(q4);
    aimBone(L.sd, t8.copy(t5).multiplyScalar(d).sub(kn).normalize(), V001, t6, q5); f.quaternion.copy(q4).invert().multiply(q5); h.quaternion.copy(q5).invert();
  }
}
const t10 = V(), t11 = V(), t12 = V(), t13 = V(), t14 = V(), q9 = Q(), q10 = Q(); const V001 = V(0, 0, 1), root0 = V(), V3e = V(); const t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), t7 = V(), t8 = V(), t9 = V(); const q1 = Q(), q2 = Q(), q3 = Q(), q4 = Q(), q5 = Q(), q6 = Q(), q7 = Q(), q8 = Q(), pq = Q(), qa = Q(), qb = Q();
const RP = { L: V(.35, -.3, -1).normalize(), R: V(-.35, -.3, -1).normalize() }, restPole = s => RP[s];
// rotation taking rest direction d0 to d1, with the rest pole turning towards the wanted pole
function aimBone(d0, d1, p0, p1, out) { frame(d0, t9.copy(p0).addScaledVector(d0, -p0.dot(d0)), qa); frame(d1, t9.copy(p1).addScaledVector(d1, -p1.dot(d1)), qb); return out.copy(qb).multiply(qa.invert()) }
function twistOf(q, ax, out) { const d = q.x * ax.x + q.y * ax.y + q.z * ax.z; out.set(ax.x * d, ax.y * d, ax.z * d, q.w); if (out.lengthSq() < 1e-8) return out.identity(); out.normalize(); if (out.w < 0) out.set(-out.x, -out.y, -out.z, -out.w); return out }

function tune(o) {
  const m = o.material; if (m.userData.done) return; m.userData.done = 1; if (o.material.name !== 'skin') mat(m); const n = m.name;
  if (m.map) m.map.anisotropy = 4;
  if (n === 'skin') { m.roughness = .56; skinShade(m) } else if (n === 'hair') { m.roughness = .5; m.alphaTest = .42; m.side = THREE.DoubleSide; m.alphaToCoverage = true } else if (n === 'eyebrows' || n === 'eyelashes') { m.alphaTest = .3; m.alphaToCoverage = true; o.castShadow = false } else if (n === 'eyes') { m.roughness = .06; m.envMapIntensity = 1.6; o.castShadow = false }
}
// cheap light bleeding through skin: warm the shadow edge and lift the rim a little
function skinShade(m) { mat(m, s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0); outgoingLight += diffuseColor.rgb * vec3(0.30, 0.10, 0.05) * (0.18 + rim * 0.9) * dot(reflectedLight.indirectDiffuse, vec3(0.6)) / max(0.05, dot(diffuseColor.rgb, vec3(0.6)));\n#include <opaque_fragment>`) }, 'skin') }
