// A rigged person (models/*.glb, built by tools/people.py) moved with inverse kinematics: the bones, arms and legs. js/machine.js decides the poses.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from '../vendor/jsm/utils/SkeletonUtils.js';
import { mat, base, VER } from './gfx.js?v=1';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const loader = new GLTFLoader(), cache = {};
export function loadModel(name) { return cache[name] = cache[name] || loader.loadAsync(base + 'models/' + name + '.glb?v=' + VER).catch(e => { delete cache[name]; throw e }) }
const mX = V(), mY = V(), mZ = V(), mM = new THREE.Matrix4();
export function frame(up, face, out) { mY.copy(up).normalize(); mX.crossVectors(mY, face).normalize(); mZ.crossVectors(mX, mY); mM.makeBasis(mX, mY, mZ); return out.setFromRotationMatrix(mM) }
export class Person {
  constructor(gltf, { scale = 1 } = {}) {
    const sc = this.obj = skClone(gltf.scene); this.root = new THREE.Group(); this.root.add(sc); this.ud = gltf.scene.userData; this.root.scale.setScalar(scale); this.scale = scale; const B = this.B = {}; this.rest = {};
    sc.traverse(o => { if (o.isBone) { B[o.name] = o; this.rest[o.name] = o.position.clone() } if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; tune(o); if (o.morphTargetInfluences) (this.faces = this.faces || []).push(o) } });
    const len = b => this.rest[b].length(); this.L = {}; for (const s of 'LR') this.L[s] = { ua: len('fore' + s), fa: len('hand' + s), th: len('shin' + s), sh: len('foot' + s), ud: this.rest['fore' + s].clone().normalize(), fd: this.rest['hand' + s].clone().normalize(), td: this.rest['shin' + s].clone().normalize(), sd: this.rest['foot' + s].clone().normalize() };
    this.hipY = this.rest.hips.y; this.footY = this.hipY + this.rest.thighL.y + this.rest.shinL.y + this.rest.footL.y; const kn = V(...this.ud.knuckle), al = V(...this.ud.along), fx = v => V(-v.x, v.y, v.z); this.kn = { R: kn, L: fx(kn) }; this.al = { R: al, L: fx(al) };
    this.t = Math.random() * 9; this.blink = 2; this.expr = [0, 0, 0, 0]; this.smile = .3; this.cheer = 0;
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
const t13 = V(), t14 = V(); const V001 = V(0, 0, 1); const t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), t7 = V(), t8 = V(), t9 = V(); const q1 = Q(), q2 = Q(), q3 = Q(), q4 = Q(), q5 = Q(), q6 = Q(), q7 = Q(), q8 = Q(), pq = Q(), qa = Q(), qb = Q();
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
