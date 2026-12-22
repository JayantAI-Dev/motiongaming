// Astra-9: the machine in the final. A white-shelled arm on a rail, with one glowing eye. Same interface as Person.
import * as THREE from 'three';
import { frame, damp, HANDLE } from './person.js?v=1';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.max(a, Math.min(b, v)), ss = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t) };
export class Robot {
  constructor({ racket }) {
    this.root = new THREE.Group(); this.rk = racket; this.hand = 'R'; this.sgn = -1; this.scale = 1; this.x = 0; this.z = -2.0; this.vx = 0; this.t = 0; this.stroke = null; this.mood = 'ready'; this.moodT = 0; this.shY = 1.2; this.look = V(0, 1, 1);
    const sh = this.shell = new THREE.MeshPhysicalMaterial({ color: '#eef1f4', roughness: .28, clearcoat: 1, clearcoatRoughness: .08 }), dk = new THREE.MeshStandardMaterial({ color: '#14171c', roughness: .35, metalness: .8 }), mt = new THREE.MeshStandardMaterial({ color: '#9aa3ad', roughness: .25, metalness: 1 }), gl = this.glow = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#19c8ff', emissiveIntensity: 5, toneMapped: false });
    const M = (g, m, p, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || this.root).add(o); return o }, L = (pts, m, p) => M(new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(...a)), 40), m, p);
    this.rail = new THREE.Group(); M(new THREE.BoxGeometry(3.7, .07, .34), dk, this.rail, 0, .035, 0); for (const z of [-.12, .12]) M(new THREE.CylinderGeometry(.018, .018, 3.7, 12).rotateZ(Math.PI / 2), mt, this.rail, 0, .085, z); M(new THREE.BoxGeometry(3.7, .012, .02), gl, this.rail, 0, .045, .175);
    M(new THREE.BoxGeometry(.62, .12, .46), dk, null, 0, .15, 0); L([[0, .20], [.25, .20], [.255, .24], [.19, .42], [.15, .60], [.14, .66], [0, .66]], sh); const r1 = M(new THREE.TorusGeometry(.152, .008, 10, 48).rotateX(Math.PI / 2), gl, null, 0, .60, 0); 
    this.turn = new THREE.Group(); this.turn.position.y = .66; this.root.add(this.turn); L([[0, 0], [.15, 0], [.17, .04], [.17, .30], [.14, .36], [0, .38]], sh, this.turn); M(new THREE.SphereGeometry(.125, 32, 24), dk, this.turn, 0, .40, 0);
    this.head = new THREE.Group(); this.head.position.y = .60; this.turn.add(this.head); const hd = M(new THREE.SphereGeometry(.17, 40, 32), sh, this.head); hd.scale.set(1.12, .92, 1); const vis = M(new THREE.SphereGeometry(.168, 40, 24, 0, Math.PI * 2, 0, .95), dk, this.head, 0, 0, .012); vis.rotation.x = Math.PI / 2; vis.scale.set(1.1, 1, .9);
    this.eye = M(new THREE.TorusGeometry(.058, .009, 12, 48), gl, this.head, 0, 0, .177); this.pupil = M(new THREE.SphereGeometry(.018, 16, 12), gl, this.head, 0, 0, .178); for (const s of [-1, 1]) M(new THREE.CylinderGeometry(.05, .05, .03, 24).rotateZ(Math.PI / 2), mt, this.head, s * .185, 0, 0);
    this.UA = .42; this.FA = .42; const limb = (len, r) => { const g = new THREE.Group(); this.root.add(g); const a = M(new THREE.CapsuleGeometry(r, len - r * 1.7, 12, 28), sh, g, 0, len / 2, 0); M(new THREE.CylinderGeometry(r * 1.02, r * 1.02, .02, 28), gl, g, 0, len * .5, 0); return g };
    this.a1 = limb(this.UA, .062); this.a2 = limb(this.FA, .05); this.j0 = M(new THREE.SphereGeometry(.088, 28, 20), dk); this.j1 = M(new THREE.SphereGeometry(.072, 28, 20), dk); this.j2 = M(new THREE.SphereGeometry(.046, 24, 16), dk); this.claw = M(new THREE.CylinderGeometry(.027, .024, .09, 20), dk);
    this.rp = V(-.3, 1.15, .45); this.rq = frame(V(.35, .55, .6), V(0, .1, 1), new THREE.Quaternion());
  }
  swing(kind, p, t, dirX = 0) { this.stroke = { kind, p: p.clone(), t: -t, dirX } }
  setMood(m, d = 1.6) { this.mood = m; this.moodT = d; this.mt = 0 }
  stance(kind, px) { return px + (kind === 'bh' ? .1 : .42) }
  update(dt, ball) {
    this.t += dt; const T = this.t, s = this.stroke; if (s) { s.t += dt; if (s.t > .4) this.stroke = null } if (this.moodT > 0) { this.moodT -= dt; this.mt += dt; if (this.moodT <= 0) this.mood = 'ready' }
    let p = t1.set(-.30, 1.08 + Math.sin(T * 2) * .015, .46), up = [.3, .6, .6], fc = [0, .05, 1], k = 9;
    if (s) { const u = s.t < 0 ? ss((s.t + .34) / .2) : 1, w = s.t < -.34 ? 0 : u, b = cl(-s.t / .14, 0, 1), f = cl(s.t / .2, 0, 1), sd = s.kind === 'bh' ? 1 : -1, v = s.kind === 'chop' ? -1 : 1; t2.set(s.p.x - this.x + sd * (.12 * b - .22 * f), s.p.y + v * (-.10 * b + .2 * f), s.p.z - this.z - .28 * b + .16 * f); p.lerp(t2, w); up = [sd * .8, .25 + .4 * f * v, .4]; fc = [s.dirX * .25, s.kind === 'chop' ? .4 : -.08, 1]; k = s.t > -.2 && s.t < .16 ? 60 : 18 }
    else if (this.mood === 'win' || this.mood === 'champ') { p.set(-.3, 1.65 + Math.sin(this.mt * 12) * .06, .2); up = [0, 1, .1] } else if (this.mood === 'lose') { p.set(-.3, .62, .35); up = [0, -.8, .5] }
    const q = 1 - Math.exp(-k * dt); this.rp.lerp(p, q); frame(t2.set(...up), t3.set(...fc), qa); this.rq.slerp(qa, 1 - Math.exp(-Math.max(16, k) * dt)); this.root.position.set(this.x, 0, this.z); this.rail.position.set(0, 0, this.z);
    this.turn.rotation.y = damp(this.turn.rotation.y, cl(-this.rp.x * .6 - .1, -.8, .8), 10, dt);
    const sh = t2.set(-.21, 1.02, .02), h = t3.set(0, HANDLE - .035, 0).applyQuaternion(this.rq).add(this.rp), d = t4.copy(h).sub(sh); let l = d.length(); const mx = this.UA + this.FA - .005; if (l > mx) { h.copy(sh).addScaledVector(d, mx / l); d.copy(h).sub(sh); l = mx } l = Math.max(l, .06);
    const ca = cl((this.UA ** 2 + l * l - this.FA ** 2) / (2 * this.UA * l), -1, 1), n = t5.copy(d).normalize(), po = t6.set(-1, -.35, -.5); po.addScaledVector(n, -po.dot(n)).normalize(); const el = t7.copy(sh).addScaledVector(n, ca * this.UA).addScaledVector(po, Math.sin(Math.acos(ca)) * this.UA);
    this.a1.position.copy(sh); this.a1.quaternion.setFromUnitVectors(Y, t8.copy(el).sub(sh).normalize()); this.a2.position.copy(el); this.a2.quaternion.setFromUnitVectors(Y, t8.copy(h).sub(el).normalize()); this.j0.position.copy(sh); this.j1.position.copy(el); this.j2.position.copy(h); this.claw.quaternion.copy(this.rq); this.claw.position.set(0, .045, 0).applyQuaternion(this.rq).add(h);
    this.rk.quaternion.copy(this.rq); this.rk.position.copy(this.claw.position).sub(t8.set(0, HANDLE - .035 + .045, 0).applyQuaternion(this.rq)).add(this.root.position);
    const b = ball || t8.set(0, 1.2, 3); this.look.lerp(b, 1 - Math.exp(-12 * dt)); t4.copy(this.look).sub(this.root.position); t4.y -= 1.26; this.head.rotation.set(cl(-Math.atan2(t4.y, Math.hypot(t4.x, t4.z)), -.6, .6), cl(Math.atan2(t4.x, Math.max(.2, t4.z)), -1, 1) - this.turn.rotation.y, 0);
    const c = this.mood === 'lose' ? '#ff3b30' : s && s.kind === 'smash' ? '#ff7a1a' : '#19c8ff'; this.glow.emissive.lerp(cc.set(c), 1 - Math.exp(-8 * dt)); const e = this.mood === 'lose' ? .75 : 1; this.eye.scale.setScalar(e * (1 + Math.sin(T * 3) * .03));
  }
}
const Y = V(0, 1, 0), cc = new THREE.Color(), t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), t7 = V(), t8 = V(), qa = new THREE.Quaternion();
