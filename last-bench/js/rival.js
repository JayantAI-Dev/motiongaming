// The person across the desk: sits, leans on the desk, looks at you, pumps a fist and shows a number.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
import { Fingers, SIGN, REST, copyPose, mixPose, handQuat } from './hand.js?v=2';
import { clamp, lerp, damp, ss } from './toys.js?v=2';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const loader = new GLTFLoader(), cache = {}; export const base = new URL('../', import.meta.url).href;
export const loadModel = n => cache[n] = cache[n] || loader.loadAsync(base + 'models/' + n + '.glb?v=1').catch(e => { delete cache[n]; throw e });
const mX = V(), mY = V(), mZ = V(), mM = new THREE.Matrix4(), eu = new THREE.Euler(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), t7 = V(), t8 = V(), t9 = V(), q1 = Q(), q4 = Q(), q5 = Q(), pq = Q(), qa = Q(), qb = Q(), v0 = V(), v2 = V();
function frame(up, face, out) { mY.copy(up).normalize(); mX.crossVectors(mY, face).normalize(); mZ.crossVectors(mX, mY); return out.setFromRotationMatrix(mM.makeBasis(mX, mY, mZ)) }
function aim(d0, d1, p0, p1, out) { frame(d0, t9.copy(p0).addScaledVector(d0, -p0.dot(d0)), qa); frame(d1, t9.copy(p1).addScaledVector(d1, -p1.dot(d1)), qb); return out.copy(qb).multiply(qa.invert()) }
const RP = { L: V(.35, -.3, -1).normalize(), R: V(-.35, -.3, -1).normalize() };

export class Rival {
  constructor(gltf) {
    const sc = this.obj = gltf.scene; this.root = new THREE.Group(); this.root.add(sc); const B = this.B = {}, R = {}; this.faces = [];
    sc.traverse(o => { if (o.isBone) { B[o.name] = o; R[o.name] = o.position.clone() } if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; tune(o); if (o.morphTargetInfluences) this.faces.push(o) } });
    for (const n in B) { if (this.rest0) break } this.R = R; this.L = {}; for (const s of 'LR') this.L[s] = { ua: R['fore' + s].length(), fa: R['hand' + s].length(), ud: R['fore' + s].clone().normalize(), fd: R['hand' + s].clone().normalize() };
    this.F = { L: new Fingers(B, 'L'), R: new Fingers(B, 'R') }; this.fp = { L: copyPose(REST), R: copyPose(REST) }; this.ft = { L: REST, R: REST };
    const eye = R.hips.y + R.spine.y + R.chest.y + R.neck.y + R.head.y + R.eyeL.y, sit = clamp(.515 + (eye - 1.3) * .14, .505, .60); this.y0 = sit - eye; this.hipY = R.hips.y; this.z = -.68 - (eye - 1.3) * .10; this.chY = eye - R.head.y - R.eyeL.y - R.neck.y;
    this.h = { L: V(.16, .035, -.37), R: V(-.16, .035, -.37) }; this.hv = { L: V(), R: V() }; this.ht = { L: V(.16, .035, -.37), R: V(-.16, .035, -.37) }; this.hq = { L: Q(), R: Q() }; this.hqt = { L: Q(), R: Q() }; this.k = { L: 9, R: 9 };
    this.t = Math.random() * 9; this.mood = 'idle'; this.mt = 0; this.look = V(0, .5, .7); this.lk = V(0, .5, .7); this.ex = [0, 0, 0, 0]; this.blink = 1; this.lean = 0; this.tw = 0; this.talk = 0; this.show = null; this.pump = 0; this.hy = this.hp = 0; this.eyes = [0, 0]; this.tell = 0;
  }
  set(m) { if (this.mood !== m) { this.mood = m; this.mt = 0 } }
  hand(s, p, along, palm, pose, k = 11) { this.ht[s].copy(p); handQuat(along, palm, this.hqt[s]).multiply(this.F[s].inv); this.ft[s] = pose; this.k[s] = k }
  // what the hands do in each mood. pump: -1 no count running, otherwise how high the fist is (0..1). show: [n] or [n, m]
  act() {
    const T = this.t, m = this.mt, S = this.show; if (S || this.pump >= 0) {
      const y = S ? 0 : this.pump * .055, n = S ? SIGN[S[0]] : SIGN[0]; this.hand('R', V(-.072, .125 + y + (S ? .012 : 0), -.335 + (S ? .025 : 0)), V(.05, 1, S ? .16 : .32), V(.06, -.1, 1), n, S ? 30 : 16);
      if (this.two || S && S.length > 1) this.hand('L', V(.105, .125 + y, -.335), V(-.05, 1, S ? .16 : .32), V(-.06, -.1, 1), S && S.length > 1 ? SIGN[S[1]] : SIGN[0], S ? 30 : 16); else this.hand('L', V(.19, .030, -.395), V(-.75, -.05, .6), V(0, -1, 0), REST); return;
    }
    const w = .006 * Math.sin(T * 1.9); let L = [V(.15, .032, -.385), V(-.7, -.04, .7), V(0, -1, .05), REST], R = [V(-.15, .034, -.385), V(.7, -.04, .7), V(0, -1, .05), REST];
    if (this.mood === 'win') { const b = Math.abs(Math.sin(m * 8)) * .05; L = [V(.27, .50 + b, -.50), V(.15, 1, 0), V(-.3, 0, 1), SIGN[0]]; R = [V(-.27, .50 + b, -.50), V(-.15, 1, 0), V(.3, 0, 1), SIGN[0]] }
    else if (this.mood === 'lose') { L = [V(.10, .52, -.56), V(-.35, 1, -.15), V(0, .2, -1), REST]; R = [V(-.10, .52, -.56), V(.35, 1, -.15), V(0, .2, -1), REST] }
    else if (this.mood === 'talk') { R = [V(-.13 + .02 * Math.sin(T * 1.7), .15 + .03 * Math.sin(T * 2.6), -.36), V(-.25, .8, .5), V(.4, .35, .6), SIGN[5]] }
    else if (this.mood === 'think') { R = [V(-.045, this.chY + this.y0 + .01, -.53), V(.45, .85, -.1), V(.2, -.1, -1), SIGN[1]] }
    else if (this.mood === 'clap') { const c = Math.abs(Math.sin(m * 10)) * .05; L = [V(.03 + c, .30, -.42), V(-.1, .9, .3), V(-1, 0, 0), SIGN[5]]; R = [V(-.03 - c, .30, -.42), V(.1, .9, .3), V(1, 0, 0), SIGN[5]] }
    L[0].y += w; R[0].y -= w; this.hand('L', ...L, 8); this.hand('R', ...R, 8);
  }
  update(dt) {
    this.t += dt; this.mt += dt; const B = this.B, T = this.t, mo = this.mood; this.act(); const cnt = this.show || this.pump >= 0;
    const lean = cnt ? .20 : mo === 'win' ? -.05 : mo === 'lose' ? .22 : mo === 'think' ? .16 : .13; this.lean = damp(this.lean, lean, 7, dt); this.tw = damp(this.tw, cnt ? .10 : Math.sin(T * .43) * .05, 5, dt); const br = Math.sin(T * 1.6) * .008;
    this.root.position.set(0, 0, 0); B.hips.position.set(Math.sin(T * .5) * .008, this.hipY + this.y0 + .012, this.z); B.hips.quaternion.setFromEuler(eu.set(this.lean * .5, 0, 0)); B.spine.quaternion.setFromEuler(eu.set(this.lean * .6 + br, this.tw * .5, 0)); B.chest.quaternion.setFromEuler(eu.set(this.lean * .3 - br, this.tw * .5, 0)); for (const s of 'LR') { B['thigh' + s].quaternion.setFromEuler(eu.set(-1.45, 0, 0)) } this.root.updateMatrixWorld(true);
    // head and eyes: the eyes get there first
    const tgt = v0.copy(this.look); if (this.tell) tgt.set(.10 * this.tell, this.tell > 0 ? 1.55 : -.10, -.12); if (mo === 'lose') tgt.set(0, 0, -.2); this.lk.lerp(tgt, 1 - Math.exp(-9 * dt)); B.chest.getWorldQuaternion(q1).invert(); B.head.getWorldPosition(v2); v2.subVectors(this.lk, v2).applyQuaternion(q1); const yw = clamp(Math.atan2(v2.x, v2.z), -1.1, 1.1), pt = clamp(-Math.atan2(v2.y - .05, Math.hypot(v2.x, v2.z)), -.75, .75), nod = mo === 'talk' ? Math.sin(T * 3.1) * .05 : mo === 'win' ? Math.sin(T * 9) * .08 : mo === 'lose' ? Math.sin(T * 4) * .09 : 0; this.hy = damp(this.hy, yw * .72 + Math.sin(T * .6) * .03, 7, dt); this.hp = damp(this.hp, pt * (this.tell ? .55 : .72) + nod * (mo === 'lose' ? 0 : 1), 7, dt); B.neck.quaternion.setFromEuler(eu.set(this.hp * .35, this.hy * .35, 0)); B.head.quaternion.setFromEuler(eu.set(this.hp * .65, this.hy * .65 + (mo === 'lose' ? nod * 2 : 0), Math.sin(T * .8) * .03)); const ey = clamp(yw - this.hy, -.5, .5), ep = clamp(pt - this.hp, -.38, .38); for (const s of 'LR') B['eye' + s].quaternion.setFromEuler(eu.set(ep, ey, 0));
    for (const s of 'LR') {
      const k = this.k[s]; this.h[s].lerp(this.ht[s], 1 - Math.exp(-k * dt)); this.hq[s].slerp(this.hqt[s], 1 - Math.exp(-k * dt)); mixPose(this.fp[s], this.ft[s], 1 - Math.exp(-(k > 20 ? 34 : 12) * dt)); const g = s === 'L' ? 1 : -1; this.root.updateMatrixWorld(true);
      this.ik('arm' + s, 'fore' + s, this.L[s], this.h[s], t5.set(g * 1, -.75, -.15), RP[s]); B['fore' + s].getWorldQuaternion(q1).invert(); B['hand' + s].quaternion.copy(q1).multiply(this.hq[s]); this.F[s].apply(this.fp[s]);
    }
    this.root.updateMatrixWorld(true);
    this.blink -= dt; if (this.blink < -.14) this.blink = 1.2 + Math.random() * 3; const bl = this.blink < 0 ? Math.sin(-this.blink / .14 * Math.PI) : 0, tk = this.talk > 0 ? (this.talk -= dt, .5 + .5 * Math.sin(T * 17) * Math.sin(T * 7.3 + 1)) : 0, w = [Math.max(bl, this.tell < 0 ? .12 : 0), mo === 'win' || mo === 'clap' ? 1 : mo === 'lose' ? 0 : .28, Math.max(mo === 'win' ? .8 : 0, tk * .62), mo === 'lose' ? 1 : cnt ? .25 : 0]; for (let i = 0; i < 4; i++) this.ex[i] = i ? damp(this.ex[i], w[i], i === 2 ? 26 : 8, dt) : w[i]; for (const f of this.faces) for (let i = 0; i < 4; i++) f.morphTargetInfluences[i] = this.ex[i];
  }
  ik(an, bn, { ua: l1, fa: l2, ud: d1, fd: d2 }, target, pole, rp) {
    const a = this.B[an], f = this.B[bn]; a.parent.getWorldQuaternion(pq).invert(); a.getWorldPosition(t3); t4.copy(target).sub(t3); let d = t4.length(); const mx = l1 + l2 - .003, mn = Math.abs(l1 - l2) + .04; if (d > mx) { t4.multiplyScalar(mx / d); d = mx } if (d < mn) { t4.multiplyScalar(mn / d); d = mn }
    t6.copy(pole).addScaledVector(t4, -pole.dot(t4) / (d * d)).normalize(); const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c); t7.copy(t4).multiplyScalar(c * l1 / d).addScaledVector(t6, s * l1);
    aim(d1, t8.copy(t7).normalize(), rp, t6, q4); a.quaternion.copy(pq).multiply(q4); aim(d2, t8.copy(t4).sub(t7).normalize(), rp, t6, q5); f.quaternion.copy(q4).invert().multiply(q5);
  }
  headPos(o = V()) { return this.B.head.getWorldPosition(o) }
  dispose() { this.root.removeFromParent() }
}
function tune(o) {
  const m = o.material; if (m.userData.done) return; m.userData.done = 1; const n = m.name; if (m.map) m.map.anisotropy = 4;
  if (n === 'skin') { m.roughness = .56; skinShade(m) } else if (n === 'hair') { m.roughness = .48; m.alphaTest = .42; m.side = THREE.DoubleSide } else if (n === 'eyebrows' || n === 'eyelashes') { m.alphaTest = .3; o.castShadow = false } else if (n === 'eyes') m.roughness = .08;
}
// light bleeding through skin: warm the shadow side and the rim a little
export function skinShade(m, tint) {
  m.onBeforeCompile = s => { s.uniforms.uTint = tint || { value: new THREE.Color(1, 1, 1) }; s.fragmentShader = 'uniform vec3 uTint;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= uTint;').replace('#include <opaque_fragment>', `float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0); outgoingLight += diffuseColor.rgb * vec3(0.20, 0.07, 0.035) * (0.35 + rim * 0.9); \n#include <opaque_fragment>`) };
}
