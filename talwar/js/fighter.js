// The duellists: loads a rigged character (models/*.glb, built by tools/warriors.py) and moves it with inverse
// kinematics. A pose says where the sword hand is and where the blade points; arms, hips, feet and cloth follow.
// Body space: +y up, +z the way the fighter faces, -x their right. In the pose tables x is "towards the sword side".
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from '../vendor/jsm/utils/SkeletonUtils.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ss = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const base = new URL('../', import.meta.url).href;
const loader = new GLTFLoader(), cache = {};
export function loadModel(name) { return cache[name] = cache[name] || loader.loadAsync(base + 'models/' + name + '.glb?v=1').catch(e => { delete cache[name]; throw e }) }

// quaternion whose local +y runs along `up` and local +z faces `face`
const mX = V(), mY = V(), mZ = V(), mM = new THREE.Matrix4();
export function frame(up, face, out) { mY.copy(up).normalize(); mX.crossVectors(mY, face); if (mX.lengthSq() < 1e-6) mX.set(1, 0, 0); mX.normalize(); mZ.crossVectors(mX, mY); mM.makeBasis(mX, mY, mZ); return out.setFromRotationMatrix(mM) }

// ---------- poses: h hand, t where the blade points, e where its edge faces; tw twist of the trunk (+ = sword shoulder back),
// ln lean forward, sd lean to the sword side, cr crouch, l the other hand, st step forward (metres)
const P = (h, t, e, tw = 0, ln = .08, sd = 0, cr = .07, l = [-.24, 1.08, .34], st = 0) => ({ h, t, e, tw, ln, sd, cr, l, st });
const GUARD = {
  N: P([.22, 1.02, .40], [-.10, .74, .62], [0, -.6, .8], .28, .10, 0, .085, [-.22, 1.10, .36]),
  R: P([.34, 1.10, .34], [.20, .94, .20], [.3, 0, 1], .16, .08, .02, .08, [-.22, 1.04, .32]),
  L: P([-.10, 1.10, .42], [-.42, .88, .16], [-.4, 0, 1], -.22, .08, -.02, .08, [-.30, .98, .22]),
  U: P([.26, 1.50, .28], [-.95, .16, .18], [0, .75, .65], .10, .02, 0, .10, [-.24, 1.16, .34]),
};
// each cut: wind-up, the moment of contact, follow-through
export const CUT = {
  R: [P([.54, 1.40, -.16], [.50, .66, -.56], [.7, .1, .5], .85, .0, .06, .10, [-.20, 1.16, .42], -.05), P([.12, 1.22, .56], [-.12, .16, .98], [-.98, -.1, -.1], -.05, .16, 0, .12, [-.30, 1.02, .16], .42), P([-.36, .96, .30], [-.86, -.12, .30], [-.3, -.4, -.85], -.75, .14, -.06, .11, [-.34, .96, -.06], .46)],
  L: [P([-.30, 1.34, .16], [-.78, .50, -.38], [-.6, .1, .6], -.85, .02, -.06, .10, [-.36, 1.02, .02], -.05), P([.04, 1.22, .56], [.10, .14, .98], [.98, -.1, -.1], .0, .16, 0, .12, [-.36, 1.0, .04], .42), P([.54, 1.02, .20], [.90, -.05, .22], [.25, -.4, -.88], .70, .12, .06, .10, [-.38, .98, .08], .46)],
  U: [P([.16, 1.72, -.02], [.06, .42, -.90], [0, .9, .4], .35, -.10, 0, .04, [-.20, 1.22, .38], -.08), P([.05, 1.27, .58], [-.06, .30, .95], [0, -.95, .3], -.10, .24, 0, .13, [-.30, 1.0, .10], .42), P([-.04, .80, .46], [-.10, -.60, .72], [0, -.75, -.65], -.30, .36, 0, .20, [-.34, .94, -.04], .48)],
  D: [P([.42, .74, -.10], [.36, -.62, -.62], [.2, -.6, .7], .55, .20, .04, .20, [-.22, 1.10, .40], -.02), P([.10, 1.10, .56], [.0, -.10, .99], [0, .95, .3], .0, .10, 0, .12, [-.30, 1.02, .14], .40), P([-.14, 1.62, .28], [-.42, .84, .10], [-.2, .3, -.9], -.45, -.06, 0, .05, [-.36, .98, .02], .44)],
  T: [P([.40, 1.12, -.16], [-.12, .06, 1], [0, -1, .1], .80, .04, 0, .13, [-.18, 1.20, .46], -.10), P([.06, 1.22, .72], [.0, .03, 1], [0, -1, 0], -.35, .30, 0, .20, [-.38, 1.0, -.14], .62), P([.08, 1.20, .68], [.02, .05, 1], [0, -1, 0], -.30, .28, 0, .19, [-.38, 1.0, -.12], .58)],
};
const key = (a, b, u, o) => { for (let i = 0; i < 3; i++) { o.h[i] = lerp(a.h[i], b.h[i], u); o.l[i] = lerp(a.l[i], b.l[i], u) } o.tw = lerp(a.tw, b.tw, u); o.ln = lerp(a.ln, b.ln, u); o.sd = lerp(a.sd, b.sd, u); o.cr = lerp(a.cr, b.cr, u); o.st = lerp(a.st, b.st, u); return o };
const blank = () => ({ h: [0, 0, 0], l: [0, 0, 0], q: Q(), tw: 0, ln: 0, sd: 0, cr: 0, st: 0 });

export class Fighter {
  constructor(gltf, { weapon, off = null, shield = null, two = 0, scale = 1 } = {}) {
    const sc = this.obj = skClone(gltf.scene); this.root = new THREE.Group(); this.root.add(sc); this.ud = gltf.scene.userData; this.root.scale.setScalar(scale); this.scale = scale; this.B = {}; this.rest = {}; this.abs = {};
    sc.traverse(o => { if (o.isBone) { this.B[o.name] = o; this.rest[o.name] = o.position.clone(); this.abs[o.name] = o.position.clone().add(o.parent && o.parent.isBone ? this.abs[o.parent.name] : V()) } if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; tune(o); if (o.morphTargetInfluences) (this.faces = this.faces || []).push(o) } });
    const R = this.rest; this.L = {}; for (const s of 'LR') this.L[s] = { ua: R['fore' + s].length(), fa: R['hand' + s].length(), th: R['shin' + s].length(), sh: R['foot' + s].length(), ud: R['fore' + s].clone().normalize(), fd: R['hand' + s].clone().normalize(), td: R['shin' + s].clone().normalize(), sd: R['foot' + s].clone().normalize() };
    this.hipY = R.hips.y; this.footY = this.hipY + R.thighL.y + R.shinL.y + R.footL.y; this.ftX = Math.abs(R.thighL.x); this.shY = this.abs.armL.y; this.k = this.shY / 1.40;
    this.grip = {}; for (const s of 'LR') { const d = this.ud.hands[s], kn = V(...d.knuckle), al = V(...d.along), bl = kn.clone().multiplyScalar(.90).addScaledVector(al, .42).normalize(), q = frame(bl, al.clone().addScaledVector(bl, -al.dot(bl)), Q()); this.grip[s] = { palm: V(...d.palm), q, inv: q.clone().invert() } }
    this.w = weapon; this.off = off; this.shield = shield; this.two = two; this.gear = [weapon, off, shield].filter(Boolean); this.chains = this.makeChains(); this.bq = Q(); this.reset(0, 0, 0);
  }
  reset(x, z, yaw) {
    this.x = this.ax = x; this.z = this.az = z; this.yaw = yaw; this.t = Math.random() * 9; this.cur = null; this.guard = 'N'; this.cut = null; this.act = null; this.aim = null; this.sh = 0; this.shT = 0; this.flex = 0; this.vx = this.vz = 0; this.p = blank(); this.want = blank(); this.first = true; this.expr = [0, 0, 0, 0]; this.blink = 2; this.mood = 0; this.look = null; this.lk = V(x + Math.sin(yaw) * 2, 1.5, z + Math.cos(yaw) * 2); this.kneel = 0; this.dropped = false; this.dodge = 0; this.imp = [0, 0, 0]; this.speed = 1; this.w.visible = true; for (const c of this.chains) c.pts = null; this.feet = { L: { t: 1 }, R: { t: 1 } }; this.wv = null; this.breath = 1;
  }
  // start a cut that lands in `t` seconds. lead = seconds spent winding up before the blade comes round, ang = extra tilt
  swing(dir, t, { wind = t, ang = 0, power = 1, reach = 1 } = {}) { this.cut = { dir, t: -t, wind: Math.max(.05, wind), ang, power, reach, from: this.snap() }; this.act = null }
  snap() { const p = this.p; return { h: [...p.h], l: [...p.l], q: p.q.clone(), tw: p.tw, ln: p.ln, sd: p.sd, cr: p.cr, st: p.st } }
  // short whole-body reactions: hit | recoil | block | shove | salute | win | taunt | talk | lose
  play(name, d = .5, side = 0) { this.act = { name, t: 0, d, side }; if (name !== 'block') this.cut = null }
  push(x, y, z) { this.imp[0] += x; this.imp[1] += y; this.imp[2] += z }

  update(dt, foe) {
    this.t += dt; const T = this.t, o = this.want, k = this.k, c = this.cut, a = this.act; let follow = 9, qf = 11;
    // --- resting guard, breathing, weight shifting from foot to foot
    const g = GUARD[this.guard] || GUARD.N, sway = Math.sin(T * 1.9), br = Math.sin(T * 2.6 * this.breath) * .5 + .5; key(g, g, 0, o); frame(t1.set(-g.t[0], g.t[1], g.t[2]), t2.set(-g.e[0], g.e[1], g.e[2]), o.q); o.h[0] += sway * .014; o.h[1] += br * .014; o.h[2] += Math.sin(T * 1.3) * .012; o.l[1] += br * .012; o.cr += Math.abs(Math.sin(T * 1.9)) * .014; o.tw += Math.sin(T * .9) * .03; o.sd += sway * .012;
    if (this.aim && !c) {   // the player's own hand holds the blade: follow the phone
      const d = this.aim; o.h[0] = .20 + d.x * .20; o.h[1] = 1.10 + d.y * .20; o.h[2] = .40 + d.z * .08; frame(t1.set(-d.x, d.y, d.z), t2.set(-.25, -.5 + d.y * .4, 1), o.q); o.tw = .18 + d.x * .25; follow = 24; qf = 24;
    }
    if (this.two) { o.l[0] = 9 }
    const sh = this.shT = damp(this.shT, this.sh, 18, dt); if (sh > .01) { o.l[0] = lerp(o.l[0], -.02, sh); o.l[1] = lerp(o.l[1], 1.24, sh); o.l[2] = lerp(o.l[2], .52, sh); o.tw = lerp(o.tw, .42, sh); o.cr = lerp(o.cr, .14, sh); o.ln = lerp(o.ln, .14, sh); o.h[2] = lerp(o.h[2], .14, sh); o.h[0] = lerp(o.h[0], .36, sh) }
    // --- a cut
    if (c) {
      c.t += dt; const [A, B, C] = CUT[c.dir], w = c.wind, tt = c.t, hit = .15; let u;
      if (tt < -hit) { u = ss((tt + w) / Math.max(.05, (w - hit) * .72)); pk(c.from, A, u, o, true); const hold = clamp((tt + hit + .16) / .16, 0, 1); o.tw += hold * .10; o.h[2] -= hold * .03 }
      else if (tt < 0) { u = (tt + hit) / hit; u = u * u * (1.6 - .6 * u); if (w <= hit) { u = clamp((tt + w) / w, 0, 1); u = u * u * (3 - 2 * u); pk(c.from, B, u, o, true); if (u < .5) blendTo(o, A, Math.sin(u * 2 * Math.PI) * .35) } else pk(A, B, u, o) }
      else if (tt < .13) { u = tt / .13; pk(B, C, 1 - (1 - u) * (1 - u), o) }
      else { u = ss((tt - .13) / .30); pk(C, C, 0, o); const s = o.st; o.st = lerp(s, 0, u); if (tt > .46) { this.cut = null } else if (u > 0) { follow = 9; qf = 9 } }
      if (c.ang) { q1.setFromAxisAngle(ZZ, c.ang); o.q.premultiply(q1); const s = Math.sin(c.ang), co = Math.cos(c.ang), x = -o.h[0], y = o.h[1] - 1.2; o.h[0] = -(x * co - y * s); o.h[1] = 1.2 + x * s + y * co }
      if (this.two) o.l[0] = 9; o.st *= c.reach; if (tt < .13) { follow = 40; qf = 40 } this.mood = tt < .1 ? 1 : .4;
    }
    // --- reactions
    let kn = 0, tilt = 0, smile = 0, cheer = 0, frown = this.mood > .5 ? .55 : .2, lookD = 0; this.mood = Math.max(0, this.mood - dt);
    if (a) {
      a.t += dt * this.speed; const t = a.t, D = a.d, s = a.side, w = ss(t * 9) * ss((D - t) * 5); const to = (h, tp, e, m, f = 14) => { for (let i = 0; i < 3; i++) o.h[i] = lerp(o.h[i], h[i], m); frame(t1.set(-tp[0], tp[1], tp[2]), t2.set(-e[0], e[1], e[2]), q1); o.q.slerp(q1, m); follow = qf = f }, le = (l, m) => { if (!this.two) for (let i = 0; i < 3; i++) o.l[i] = lerp(o.l[i], l[i], m) };
      if (a.name === 'hit') { const e = Math.exp(-t * 5) * ss(t * 22); o.sd += s * .42 * e; o.ln += (s ? -.05 : -.34) * e; o.tw += s * .6 * e; o.cr += .06 * e; o.st -= .20 * ss(t * 8) * ss((D - t) * 4); o.h[1] -= .12 * e; tilt = -.3 * e; frown = 1; cheer = e * .7; follow = 22 }
      if (a.name === 'recoil') { const e = ss(t * 14) * Math.exp(-t * 1.7); to([.62 * (s || 1), 1.42, -.05], [.75 * (s || 1), .62, -.25], [.6, .1, .7], e, 26); le([-.52, 1.24, .02], e); o.ln -= .22 * e; o.tw += .5 * e * (s || 1); o.st -= .26 * ss(t * 9) * ss((D - t) * 4); o.sd += Math.sin(t * 9) * .10 * e; frown = .4; cheer = e * .8; tilt = -.1 * e }
      if (a.name === 'open') { const e = ss(t * 7) * ss((D - t) * 5); to([.40, .82, .14], [.55, -.55, .60], [.2, -.5, .8], e, 8); le([-.40, .88, .10], e); o.ln += (.26 + Math.sin(t * 6) * .04) * e; o.sd += Math.sin(t * 4.2) * .07 * e; o.cr += .05 * e; tilt = .30 * e; frown = .9 }
      if (a.name === 'block') { const e = Math.exp(-t * 8) * ss(t * 40); o.l[2] -= .16 * e; o.st -= .16 * ss(t * 14) * ss((D - t) * 5); o.ln -= .10 * e; o.cr += .06 * e; follow = 26; frown = .8 }
      if (a.name === 'shove') { const e = Math.sin(clamp(t / .34, 0, 1) * Math.PI); le([-.02, 1.22, .40 + .34 * e], w); o.st += .34 * e; o.ln += .20 * e; o.tw += .55 * w; follow = 20; frown = 1; if (this.two || this.off) to([.05, 1.18, .40 + .30 * e], [-.98, .15, .1], [0, 0, 1], w, 20) }
      if (a.name === 'salute') { const e = w, b = ss((t - .9) * 3) * ss((D - .35 - t) * 4); to([.06, 1.34 - b * .10, .32], [0, 1, .04], [1, 0, 0], e, 7); le([-.30, .84, .10], e); o.tw = lerp(o.tw, 0, e); o.ln = lerp(o.ln, .02, e) + .34 * b; o.cr = lerp(o.cr, .02, e); tilt = .25 * b; frown = 0; smile = .2 * e; lookD = 1 }
      if (a.name === 'win') { const e = w; to([.26, 1.78 + Math.sin(t * 3) * .02, .10], [.05, .98, .15], [0, 0, 1], e, 7); le([-.46, 1.02, .10], e); o.ln = lerp(o.ln, -.08, e); o.cr = lerp(o.cr, .02, e); o.tw = lerp(o.tw, 0, e); smile = e; cheer = e * .35 * ss(1.4 - t); frown = 0 }
      if (a.name === 'taunt') { const e = w; to([.38, 1.16 + Math.sin(t * 5) * .04, .46], [-.1, .35 + Math.sin(t * 5) * .10, .9], [0, -.9, .3], e, 9); le([-.46, 1.10, .20], e); o.ln = lerp(o.ln, -.04, e); o.cr = lerp(o.cr, .03, e); smile = e * .8; frown = .5 }
      if (a.name === 'talk') { const e = w; to([.30, .92, .16], [.12, -.72, .65], [0, -.6, -.7], e, 7); le([-.32 + .05 * Math.sin(t * 2.1), 1.06 + .07 * Math.sin(t * 2.9), .34], e); o.ln = lerp(o.ln, .02, e); o.cr = lerp(o.cr, .02, e); o.tw = lerp(o.tw, 0, e); smile = e * (.15 + .5 * Math.max(0, Math.sin(t * 9.5)) * Math.max(0, Math.sin(t * 1.7 + 1))); cheer = e * .30 * Math.max(0, Math.sin(t * 11)) * Math.max(0, Math.sin(t * 1.9 + .6)); frown = .1 }
      if (a.name === 'lose') { const e = ss(t * 1.6); kn = e; to([.30, .70, .22], [.2, -.75, .6], [0, -.6, -.7], e, 7); le([-.10, .74, .44], e); o.ln = lerp(o.ln, .34 + .03 * Math.sin(t * 2.8), e); o.tw = lerp(o.tw, .1, e); o.sd += .05 * e; tilt = .46 * e; frown = 1; lookD = 1 }
      if (a.name === 'roll') { const e = Math.sin(clamp(t / D, 0, 1) * Math.PI * 2); to([.30, 1.20, .30], [Math.sin(t * 13), Math.cos(t * 13), .25], [Math.cos(t * 13), -Math.sin(t * 13), 0], w, 30) }      // a flourish: the blade wheels round
      if (t >= D && a.name !== 'lose') this.act = null;
    }
    this.pose(dt, o, follow, qf, kn, foe, tilt, lookD);
    this.blink -= dt; if (this.blink < -.14) this.blink = 1.6 + Math.random() * 3.4; const bl = this.blink < 0 ? Math.sin(-this.blink / .14 * Math.PI) : 0, want = [bl, smile, cheer, frown]; for (let i = 0; i < 4; i++) this.expr[i] = i ? damp(this.expr[i], want[i], 10, dt) : bl; if (this.faces) for (const f of this.faces) for (let i = 0; i < 4; i++) f.morphTargetInfluences[i] = this.expr[i];
  }

  pose(dt, o, follow, qf, kn, foe, tilt, lookD) {
    const B = this.B, p = this.p, K = this.k, F = this.first ? 1 : 1 - Math.exp(-follow * dt), FQ = this.first ? 1 : 1 - Math.exp(-qf * dt), Fb = this.first ? 1 : 1 - Math.exp(-Math.min(20, follow) * dt);
    if (o.l[0] === 9) { t1.set(0, this.two, 0).applyQuaternion(p.q); o.l = [-(-p.h[0] + t1.x), p.h[1] + t1.y / K, p.h[2] + t1.z / K]; p.l = o.l }
    for (let i = 0; i < 3; i++) { p.h[i] += (o.h[i] - p.h[i]) * F; p.l[i] += (o.l[i] - p.l[i]) * F } p.q.slerp(o.q, FQ); for (const n of ['tw', 'ln', 'sd', 'cr', 'st']) p[n] += (o[n] - p[n]) * Fb; this.kneel = damp(this.kneel, kn, 6, dt); const kneel = this.kneel;
    for (let i = 0; i < 3; i++) this.imp[i] *= Math.exp(-dt * 9);
    if (this.first) { this.px = this.x; this.pz = this.z } this.first = false; const s = Math.sin(this.yaw), c = Math.cos(this.yaw); const ox = this.x, oz = this.z; this.wx = ox + s * p.st * K * this.scale; this.wz = oz + c * p.st * K * this.scale;
    const nvx = dt > 0 ? (this.wx - this.px) / dt : 0, nvz = dt > 0 ? (this.wz - this.pz) / dt : 0; this.vx = damp(this.vx, clamp(nvx, -6, 6), 14, dt); this.vz = damp(this.vz, clamp(nvz, -6, 6), 14, dt); this.px = this.wx; this.pz = this.wz; const lx = this.vx * c - this.vz * s, lz = this.vx * s + this.vz * c;
    const root = this.root; root.position.set(this.wx, 0, this.wz); root.rotation.y = this.yaw; const cr = p.cr + this.dodge * .09, drop = cr * this.hipY * 1.1 + kneel * this.hipY * .47; const ln = p.ln + clamp(lz * .05, -.12, .14) + this.imp[2], sd = -p.sd + clamp(-lx * .10, -.22, .22) + this.imp[0], tw = -p.tw * -1 * -1 + this.imp[1];
    B.hips.position.set(0, this.hipY - drop, -ln * .16 * this.hipY); B.hips.rotation.set(ln * .35, tw * .35, sd * .45); B.spine.rotation.set(ln * .50, tw * .32, sd * .45); B.chest.rotation.set(ln * .35, tw * .40, sd * .35); root.updateMatrixWorld(true);
    // sword arm
    t1.set(-p.h[0] * K, p.h[1] * K - drop * .9, p.h[2] * K); q2.copy(p.q).multiply(this.grip.R.inv); t2.copy(this.grip.R.palm).applyQuaternion(q2); t1.sub(t2); this.arm('R', t1, q2, t10.set(-1, -.72, -.42));
    if (this.off) { q2.copy(p.q); q2.y *= -1; q2.z *= -1; if (this.offQ) q2.slerp(this.offQ, this.offW || 0); t1.set(p.l[0] * -1 * K, p.l[1] * K - drop * .9, p.l[2] * K); q3.copy(q2).multiply(this.grip.L.inv); t2.copy(this.grip.L.palm).applyQuaternion(q3); q2.copy(q3); t1.sub(t2); this.arm('L', t1, q2, t10.set(1, -.72, -.42)) }
    else if (this.two) { t1.set(-p.l[0] * K, p.l[1] * K - drop * .9, p.l[2] * K); q2.copy(p.q).multiply(this.grip.L.inv); t2.copy(this.grip.L.palm).applyQuaternion(q2); t1.sub(t2); this.arm('L', t1, q2, t10.set(1, -.8, -.4)) }
    else { t1.set(-p.l[0] * K, p.l[1] * K - drop * .9, p.l[2] * K); this.arm('L', t1, null, t10.set(1, -.75, -.35)) }
    this.legs(dt, kneel, lx, lz); this.gaze(dt, foe, tilt, lookD, tw, ln); root.updateMatrixWorld(true); this.hold(dt); this.cloth(dt);
  }
  // put the weapons into the hands
  hold(dt) {
    const put = (o, s, dq) => { const h = this.B['hand' + s]; h.getWorldQuaternion(q1); o.quaternion.copy(q1).multiply(this.grip[s].q); t1.copy(this.grip[s].palm).applyQuaternion(q1).multiplyScalar(this.scale); h.getWorldPosition(o.position).add(t1); o.updateMatrixWorld(true) };
    if (!this.dropped) put(this.w, 'R'); else this.fall(dt); if (this.off) put(this.off, 'L');
    if (this.shield) { const h = this.B.handL, f = this.B.foreL; h.getWorldPosition(t1); f.getWorldPosition(t2); t3.copy(t1).sub(t2).normalize(); const y = this.root.quaternion; const sh = this.shT; t4.set(.55 - .55 * sh, .06, 1 - .2 * sh).applyQuaternion(y).normalize(); frame(t5.set(0, 1, 0), t4, q1); this.shield.quaternion.copy(q1); this.shield.position.copy(t1).lerp(t2, .22).addScaledVector(t4, .085 * this.scale) }
  }
  drop(vx, vy, vz) { this.dropped = true; this.wv = { v: V(vx, vy, vz), w: V(9, 2, 7).multiplyScalar(vx < 0 ? 1 : -1), rest: false } }
  fall(dt) {
    const f = this.wv, w = this.w; if (!f || f.rest) return; f.v.y -= 9.8 * dt; w.position.addScaledVector(f.v, dt); const a = f.w.length() * dt; if (a > 0) { q1.setFromAxisAngle(t1.copy(f.w).normalize(), a); w.quaternion.premultiply(q1) }
    if (w.position.y < .05 && f.v.y < 0) { w.position.y = .05; if (f.v.y < -1.2) { f.v.y *= -.32; f.v.x *= .6; f.v.z *= .6; f.w.multiplyScalar(.45); if (this.onClang) this.onClang(w.position) } else { f.v.set(0, 0, 0); t1.set(0, 1, 0).applyQuaternion(w.quaternion); t1.y *= Math.exp(-dt * 16); if (Math.abs(t1.y) < .02) f.rest = true; t1.normalize(); frame(t1, t2.set(t1.z, .15, -t1.x), q1); w.quaternion.slerp(q1, 1 - Math.exp(-dt * 16)); w.position.y = .035 } } w.updateMatrixWorld(true);
  }
  // two-bone arm to a target in body space; q = wanted hand orientation (body space)
  arm(s, p, q, pole) {
    const B = this.B, L = this.L[s], a = B['arm' + s], f = B['fore' + s], h = B['hand' + s], root = this.root;
    // the shoulder reaches with the hand
    const cl = B['cla' + s], sg = s === 'L' ? 1 : -1; cl.rotation.set(0, 0, 0); a.getWorldPosition(t3); root.worldToLocal(t3); const up = clamp((p.y - t3.y) / .5, -.3, 1), fw = clamp((p.z - t3.z) / .6, -.5, 1); cl.rotation.set(0, -sg * fw * .26, sg * Math.max(0, up) * .30); cl.updateMatrixWorld(true);
    a.parent.getWorldQuaternion(pq); a.getWorldPosition(t3); root.worldToLocal(t3); root.getWorldQuaternion(q3).invert(); pq.premultiply(q3);
    t4.copy(p).sub(t3); let d = t4.length(); const mx = L.ua + L.fa - .006, mn = Math.abs(L.ua - L.fa) + .06; if (d > mx) { t4.multiplyScalar(mx / d); d = mx } if (d < mn) { t4.normalize().multiplyScalar(mn); d = mn }
    const ca = clamp((L.ua * L.ua + d * d - L.fa * L.fa) / (2 * L.ua * d), -1, 1), A = Math.acos(ca); t5.copy(t4).normalize(); t6.copy(pole).addScaledVector(t5, -pole.dot(t5)).normalize(); const el = t7.copy(t5).multiplyScalar(ca * L.ua).addScaledVector(t6, Math.sin(A) * L.ua);
    aimBone(L.ud, t8.copy(el).normalize(), RP[s], t6, q4); a.quaternion.copy(pq).invert().multiply(q4); aimBone(L.fd, t8.copy(t4).sub(el).normalize(), RP[s], t6, q5);
    if (q) { q6.copy(q5).invert().multiply(q); const tw = twistOf(q6, L.fd, q7), ta = 2 * Math.acos(clamp(tw.w, -1, 1)); q8.identity().slerp(tw, ta > 2.2 ? 2.2 / ta : 1); q5.multiply(q9.identity().slerp(q8, .6)); q6.copy(q5).invert().multiply(q); if (q6.w < 0) q6.set(-q6.x, -q6.y, -q6.z, -q6.w); const an = 2 * Math.acos(clamp(q6.w, -1, 1)); if (an > 1.35) q6.copy(q9.identity().slerp(q6, 1.35 / an)); h.quaternion.copy(q6) } else h.quaternion.identity();
    f.quaternion.copy(q4).invert().multiply(q5);
  }
  legs(dt, kneel, lx, lz) {
    const sc = this.scale, sp = Math.hypot(this.vx, this.vz), s = Math.sin(this.yaw), c = Math.cos(this.yaw), wide = .10 + this.p.cr * .5;
    for (const n of 'LR') {
      const F = this.feet[n], sd = n === 'L' ? 1 : -1; let bx = sd * (this.ftX + wide) * 1, bz = (n === 'L' ? .20 : -.17) * this.k; const lunge = clamp(this.p.st, 0, .7); if (n === 'L') bz += lunge * .22; else bz -= lunge * .60; bx = lerp(bx, sd * .12, kneel); bz = lerp(bz, n === 'L' ? .30 : -.42, kneel) * 1;
      const hx = this.wx + (bx * c + bz * s) * sc, hz = this.wz + (-bx * s + bz * c) * sc; if (F.wx == null || Math.hypot(hx - F.wx, hz - F.wz) > 1.6) { F.wx = hx; F.wz = hz; F.t = 1 }
      const o = this.feet[n === 'L' ? 'R' : 'L'], ds = Math.hypot(hx - F.wx, hz - F.wz); if (F.t >= 1 && ds > .06 + .03 * sp && (o.t == null || o.t >= .5)) { F.t = 0; F.fx = F.wx; F.fz = F.wz; F.big = ds; if (this.onStep && ds > .16) this.onStep(ds) }
      if (F.t < 1) { F.t = Math.min(1, F.t + dt / clamp(.26 - sp * .05, .11, .26)); const u = ss(F.t); F.wx = lerp(F.fx, hx + this.vx * .05, u); F.wz = lerp(F.fz, hz + this.vz * .05, u) }
      const lift = F.t < 1 ? Math.sin(F.t * Math.PI) * clamp(F.big * .35, .04, .11) : 0, dx = (F.wx - this.wx) / sc, dz = (F.wz - this.wz) / sc; const zz = dx * s + dz * c, heel = clamp(-(zz + .18) * .30, 0, .10) + (n === 'R' ? kneel * .09 : 0); this.leg(n, t1.set(dx * c - dz * s, this.footY + lift + heel, zz), t11.set(sd * .28, 0, 1), heel * 5 + lift * 3);
    }
  }
  leg(s, p, fwd, pitch) {
    const B = this.B, L = this.L[s], a = B['thigh' + s], f = B['shin' + s], h = B['foot' + s]; a.parent.getWorldQuaternion(pq); a.getWorldPosition(t3); this.root.worldToLocal(t3); this.root.getWorldQuaternion(q3).invert(); pq.premultiply(q3);
    t4.copy(p).sub(t3); const d = Math.min(t4.length(), L.th + L.sh - .002); t5.copy(t4).normalize(); const ca = clamp((L.th * L.th + d * d - L.sh * L.sh) / (2 * L.th * d), -1, 1), A = Math.acos(ca); t6.copy(fwd).addScaledVector(t5, -fwd.dot(t5)).normalize();
    const kn = t7.copy(t5).multiplyScalar(ca * L.th).addScaledVector(t6, Math.sin(A) * L.th); aimBone(L.td, t8.copy(kn).normalize(), V001, t6, q4); a.quaternion.copy(pq).invert().multiply(q4); aimBone(L.sd, t8.copy(t5).multiplyScalar(d).sub(kn).normalize(), V001, t6, q5); f.quaternion.copy(q4).invert().multiply(q5); q6.setFromEuler(eu.set(pitch, (s === 'L' ? 1 : -1) * .22, 0, 'YXZ')); h.quaternion.copy(q5).invert().multiply(q6);
  }
  gaze(dt, foe, tilt, lookD, tw, ln) {
    const B = this.B; if (foe) this.lk.lerp(foe, 1 - Math.exp(-dt * 9)); B.head.getWorldPosition(t2); t3.copy(this.lk).sub(t2); this.root.getWorldQuaternion(q1).invert(); t3.applyQuaternion(q1); const yaw = clamp(Math.atan2(t3.x, Math.max(.2, t3.z)), -1.1, 1.1), pit = clamp(-Math.atan2(t3.y - .10, Math.hypot(t3.x, t3.z)), -.5, .6), lf = ln * 1.15;
    const rx = pit * .7 - lf * (1 - lookD * .8) + tilt - this.imp[2] * .6; B.neck.rotation.set(rx * .5, (yaw - tw) * .46, this.p.sd * .5); B.head.rotation.set(rx * .5, (yaw - tw) * .46, this.p.sd * .5); const ex = clamp(pit * .3, -.3, .3), ey = clamp(yaw * .15, -.3, .3); B.eyeL.rotation.set(ex, ey, 0); B.eyeR.rotation.set(ex, ey, 0);
  }

  // ---------- cloth: coat panels, turban tail or plait, cape. Little chains of points that lag behind the body
  makeChains() {
    const out = [], E = this.ud.ends || {}, ch = (names, end, o) => { if (!this.B[names[0]] || !end) return; const j = names.map(n => this.abs[n]), seg = j.map((p, i) => (i + 1 < j.length ? j[i + 1] : V(...end)).clone().sub(p)); out.push({ b: names.map(n => this.B[n]), par: this.B[names[0]].parent, seg, len: seg.map(s => s.length()), dir: seg.map(s => s.clone().normalize()), pts: null, ...o }) };
    for (let i = 0; i < 8; i++) ch([`sk${i}a`, `sk${i}b`], E[`sk${i}`], { stiff: [70, 26], drag: 4.0, g: 5, legs: 1, out: i });
    ch(['tail0', 'tail1', 'tail2'], E.tail, { stiff: [26, 7, 3], drag: 3.2, g: 8, back: 1 }); for (let i = 0; i < 3; i++) ch([`cp${i}a`, `cp${i}b`, `cp${i}c`], E[`cp${i}`], { stiff: [24, 7, 3], drag: 2.6, g: 7, legs: 2, back: 1 }); return out;
  }
  cloth(dt) {
    const S = this.scale, B = this.B, h = Math.min(dt, 1 / 30), wind = this.wind || 0; this.root.getWorldQuaternion(qR); const caps = capB; for (const [i, [a, b, r]] of CAPS.entries()) { B[a].getWorldPosition(caps[i].a); B[b].getWorldPosition(caps[i].b); caps[i].r = r * S * this.k }
    for (const c of this.chains) {
      c.par.getWorldQuaternion(qP); c.b[0].getWorldPosition(o0); const n = c.b.length; if (!c.pts) { c.pts = []; c.old = []; t1.copy(o0); for (let i = 0; i < n; i++) { t1.add(t2.copy(c.seg[i]).applyQuaternion(qP).multiplyScalar(S)); c.pts.push(t1.clone()); c.old.push(t1.clone()) } }
      if (c.pts[0].distanceToSquared(o0) > 4) { c.pts = null; continue } qC.copy(qP); const dr = Math.exp(-c.drag * h); t9.copy(o0);
      for (let i = 0; i < n; i++) {
        const p = c.pts[i], q = c.old[i], L = c.len[i] * S; t1.copy(p).sub(q).multiplyScalar(dr); const m = .22; if (t1.length() > m) t1.setLength(m); q.copy(p); p.add(t1); p.y -= c.g * h * h * 1.0; if (wind) { const g = wind * h * h * (3 + 3 * Math.sin(this.t * 2.3 + p.x * 2) * Math.sin(this.t * 5.1 + i)); p.x += g; p.z += g * .35 }
        t2.copy(c.seg[i]).applyQuaternion(qC).multiplyScalar(S).add(t9); p.lerp(t2, 1 - Math.exp(-c.stiff[i] * h)); if (c.legs) for (const k of caps) out(p, k, c.legs > 1 ? .10 * S : .035 * S); if (c.back) { t3.set(0, 0, 1).applyQuaternion(qR); const zb = t4.copy(p).sub(t9).dot(t3); const lim = -.02 * S; if (zb > lim) p.addScaledVector(t3, lim - zb) }
        if (p.y < .04) p.y = .04; t4.copy(p).sub(t9); if (t4.lengthSq() < 1e-8) t4.copy(c.dir[i]); t4.setLength(L); p.copy(t9).add(t4); t5.copy(t4).normalize(); q1.copy(qC).invert(); t5.applyQuaternion(q1); q2.setFromUnitVectors(c.dir[i], t5); c.b[i].quaternion.copy(q2); qC.multiply(q2); t9.copy(p);
      }
    }
  }
}
// push a point out of a leg
function out(p, k, pad) { cA.copy(k.b).sub(k.a); const l = cA.lengthSq(), t = clamp(cB.copy(p).sub(k.a).dot(cA) / l, 0, 1); cB.copy(k.a).addScaledVector(cA, t); cA.copy(p).sub(cB); const d = cA.length(), r = k.r + pad; if (d < r && d > 1e-5) p.addScaledVector(cA, (r - d) / d) }
const cA = V(), cB = V(), CAPS = [['thighL', 'shinL', .095], ['shinL', 'footL', .07], ['thighR', 'shinR', .095], ['shinR', 'footR', .07]], capB = CAPS.map(() => ({ a: V(), b: V(), r: 0 }));
function pk(A, B, u, o, snap) { key(A, B, u, o); if (snap && A.q) q9.copy(A.q); else frame(t1.set(-A.t[0], A.t[1], A.t[2]), t2.set(-A.e[0], A.e[1], A.e[2]), q9); frame(t1.set(-B.t[0], B.t[1], B.t[2]), t2.set(-B.e[0], B.e[1], B.e[2]), q8); o.q.copy(q9).slerp(q8, u) }
function blendTo(o, B, u) { for (let i = 0; i < 3; i++) o.h[i] = lerp(o.h[i], B.h[i], u); frame(t1.set(-B.t[0], B.t[1], B.t[2]), t2.set(-B.e[0], B.e[1], B.e[2]), q8); o.q.slerp(q8, u); o.tw = lerp(o.tw, B.tw, u) }
const V001 = V(0, 0, 1), ZZ = V(0, 0, 1), eu = new THREE.Euler(), o0 = V(); const t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), t7 = V(), t8 = V(), t9 = V(), t10 = V(), t11 = V(), tA = V(); const q1 = Q(), q2 = Q(), q3 = Q(), q4 = Q(), q5 = Q(), q6 = Q(), q7 = Q(), q8 = Q(), q9 = Q(), pq = Q(), qa = Q(), qb = Q(), qP = Q(), qC = Q(), qR = Q();
const RP = { L: V(.35, -.3, -1).normalize(), R: V(-.35, -.3, -1).normalize() };
// rotation taking rest direction d0 to d1, with the rest pole turning towards the wanted pole
function aimBone(d0, d1, p0, p1, out) { frame(d0, tA.copy(p0).addScaledVector(d0, -p0.dot(d0)), qa); frame(d1, tA.copy(p1).addScaledVector(d1, -p1.dot(d1)), qb); return out.copy(qb).multiply(qa.invert()) }
function twistOf(q, ax, out) { const d = q.x * ax.x + q.y * ax.y + q.z * ax.z; out.set(ax.x * d, ax.y * d, ax.z * d, q.w); if (out.lengthSq() < 1e-8) return out.identity(); out.normalize(); if (out.w < 0) out.set(-out.x, -out.y, -out.z, -out.w); return out }

function tune(o) {
  const m = o.material; if (m.userData.done) return; m.userData.done = 1; const n = m.name; if (m.map) m.map.anisotropy = 4;
  if (n === 'skin') { m.roughness = .52; skinShade(m) } else if (n === 'hair') { m.roughness = .46; m.alphaTest = .42; m.side = THREE.DoubleSide; m.alphaToCoverage = true } else if (n === 'eyebrows' || n === 'eyelashes') { m.alphaTest = .28; m.alphaToCoverage = true; o.castShadow = false } else if (n === 'eyes') { m.roughness = .06; m.envMapIntensity = 1.6; o.castShadow = false }
  else if (n === 'metal') { m.envMapIntensity = 1.5 } else if (['skirt', 'cloth', 'sash', 'turban', 'cape', 'mask'].includes(n)) clothShade(m);
}
// cheap light bleeding through skin: warm the shadow edge and lift the rim a little
function skinShade(m) { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0); outgoingLight += diffuseColor.rgb * vec3(0.30, 0.10, 0.05) * (0.18 + rim * 0.9) * dot(reflectedLight.indirectDiffuse, vec3(0.6)) / max(0.05, dot(diffuseColor.rgb, vec3(0.6)));\n#include <opaque_fragment>`) } }
// silk: a soft sheen along the edges
function clothShade(m) { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float shn = pow(1.0 - saturate(abs(dot(normalize(vViewPosition), normal))), 2.5); outgoingLight += (diffuseColor.rgb * .8 + .05) * shn * (reflectedLight.indirectDiffuse + reflectedLight.directDiffuse * .5) / max(vec3(.08), diffuseColor.rgb);\n#include <opaque_fragment>`) } }
