// The people: a rigged model (models/*.glb, built by tools/people.py) posed with inverse kinematics.
// Body space: +z is where the body faces, +x is its left. Each action fills in a pose; the solver bends the limbs to it.
// The swing is keyed around the moment of contact and is given the ball's real position, so the bat meets the ball.
import * as THREE from 'three';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from '../vendor/jsm/utils/SkeletonUtils.js';
import { kitMaterial } from './kit.js?v=13';
import { makeBat } from './props.js?v=13';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ss = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), cache = {}, base = new URL('../', import.meta.url).href;
export function loadModel(n) { return cache[n] = cache[n] || loader.loadAsync(base + 'models/' + n + '.glb?v=13').then(g => { cache[n].v = g; return g }).catch(e => { delete cache[n]; throw e }) }
export const model = n => cache[n] && cache[n].v;

const mX = V(), mY = V(), mZ = V(), mM = new THREE.Matrix4();
export function frame(up, face, out) { mY.copy(up).normalize(); mX.crossVectors(mY, face).normalize(); mZ.crossVectors(mX, mY); mM.makeBasis(mX, mY, mZ); return out.setFromRotationMatrix(mM) }
// smooth curve through keys [t, a, b, ...]
const key = (k, t) => { if (t <= k[0][0]) return k[0].slice(1); for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const u = (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]), a = k[Math.max(0, i - 2)], b = k[i - 1], c = k[i], d = k[Math.min(k.length - 1, i + 1)]; return b.map((v, j) => { const m0 = (c[j] - a[j]) / (c[0] - a[0] || 1) * (c[0] - b[0]), m1 = (d[j] - b[j]) / (d[0] - b[0] || 1) * (c[0] - b[0]), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c[j] + (u3 - u2) * m1 }).slice(1) } return k[k.length - 1].slice(1) };
const mix = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));

const emptyPose = () => ({ hip: V(), hq: Q(), sp: [0, 0, 0], hL: V(), hR: V(), eL: V(), eR: V(), fL: V(), fR: V(), pL: 0, pR: 0, yL: 0, yR: 0, kL: V(0, 0, 1), kR: V(0, 0, 1), look: V(0, 1.4, 10), smile: 0, cheer: 0, frown: 0, bg: V(), bd: V(0, -1, 0), gL: 0, gR: 0 });
const VK = ['hip', 'hL', 'hR', 'eL', 'eR', 'fL', 'fR', 'kL', 'kR', 'look', 'bg', 'bd'], NK = ['pL', 'pR', 'yL', 'yR', 'smile', 'cheer', 'frown', 'gL', 'gR'];
export const SWEET = .60;     // from the top hand down to the middle of the blade
const HOLD = { L: .055, R: .150 };     // where each hand sits on the handle, measured from the top of the bat
const FIST = [.022, .072, .019];     // the line of a handle inside the closed right hand: along the knuckles, towards the fingers, out of the palm
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'eyeL', 'eyeR', ...['L', 'R'].flatMap(s => ['arm' + s, 'fore' + s, 'hand' + s, 'thigh' + s, 'shin' + s, 'foot' + s])];

export class Player {
  constructor(name, kit) {
    const gltf = model(kit && kit.look ? kit.look.model : name), sc = this.obj = skClone(gltf.scene); this.name = name; this.root = new THREE.Group(); this.root.add(sc); const B = this.B = {}, R = this.rest = {}; this.faces = [];
    sc.traverse(o => { if (o.isBone) { B[o.name] = o; R[o.name] = o.position.clone() } });
    this.L = {}; for (const s of 'LR') this.L[s] = { ua: R['fore' + s].length(), fa: R['hand' + s].length(), th: R['shin' + s].length(), sh: R['foot' + s].length(), ud: R['fore' + s].clone().normalize(), fd: R['hand' + s].clone().normalize(), td: R['shin' + s].clone().normalize(), sd: R['foot' + s].clone().normalize() };
    this.hipY = R.hips.y; this.footY = this.hipY + R.thighL.y + R.shinL.y + R.footL.y; this.ftX = Math.abs(R.thighL.x); this.shY = this.hipY + R.spine.y + R.chest.y + R.claL.y + R.armL.y; this.shX = Math.abs(R.claL.x + R.armL.x); this.arm = this.L.L.ua + this.L.L.fa; this.k = this.shY / 1.40; this.height = this.shY * 1.22;
    sc.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; if (o.material.name === 'cloth' && kit) o.material = kitMaterial(o.material, kit, { hip: this.hipY, sh: this.shY }); else { if (kit && kit.look) dye(o, kit.look); tune(o) } if (o.morphTargetInfluences) this.faces.push(o) } });
    const ud = gltf.scene.userData, hs = 1 + (ud.palm[2] / .0423 - 1) * .6, kn = V(...ud.knuckle).normalize(), al = V(...ud.along); al.addScaledVector(kn, -al.dot(kn)).normalize(); const pn = V().crossVectors(kn, al), fc = V().addScaledVector(kn, FIST[0] * hs).addScaledVector(al, FIST[1] * hs).addScaledVector(pn, FIST[2] * hs); this.fist = {}; for (const s of 'LR') { const g = s === 'R' ? 1 : -1, m = v => { v = v.clone(); v.x *= g; return v }; this.fist[s] = { c: m(fc), q: frame(m(kn), m(al), Q()).invert() } }
    this.P = emptyPose(); this.S = emptyPose(); this.bw = 0; this.bd = .2; this.t = Math.random() * 9; this.blink = 1; this.x = 0; this.z = 0; this.yaw = 0; this.act = 'stand'; this.at = 0; this.p = {}; this.ex = [0, 0, 0, 0]; this.look = V(0, 1.2, 0); this.ph = Math.random(); this.v = 0; this.bat = null; this.fst = {}; this.fresh = true; this.seed = Math.random() * 6.28;
  }
  get visible() { return this.root.visible } set visible(v) { this.root.visible = v; if (this.bat) this.bat.visible = v }
  giveBat(o) { if (!this.bat) { this.bat = makeBat(o); this.root.add(this.bat) } this.bat.visible = this.root.visible; return this.bat }
  takeBat() { if (this.bat) { this.root.remove(this.bat); this.bat = null } }
  place(x, z, yaw = this.yaw) { if (Math.hypot(x - this.x, z - this.z) > .8) { this.fresh = true; this.fst = {} } this.x = x; this.z = z; this.yaw = yaw }
  set(a, p) { if (this.act !== a) this.play(a, p); else if (p) Object.assign(this.p, p) }
  play(a, p = {}, d = .22) { this.act = a; this.at = 0; this.p = { ...p }; if (!p.keep) this.cut(d) }
  cut(d = .22) { if (this.fresh) return; const a = this.S, b = this.P; for (const k of VK) a[k].copy(b[k]); for (const k of NK) a[k] = b[k]; a.hq.copy(b.hq); a.sp = b.sp.slice(); this.bw = 1; this.bd = d }
  toW(x, y, z, out) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(this.x + x * c + z * s, y, this.z - x * s + z * c) }
  toL(p) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), dx = p.x - this.x, dz = p.z - this.z; return [dx * c - dz * s, p.y, dx * s + dz * c] }
  dir(a, out) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(a[0] * c + a[2] * s, a[1], -a[0] * s + a[2] * c) }
  faceTo(x, z) { this.yaw = Math.atan2(x - this.x, z - this.z) }
  turnTo(yaw, k, dt) { let d = yaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * (1 - Math.exp(-k * dt)) }
  // walk or run towards a point; true once there
  goTo(x, z, speed, dt, act) { const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz); if (d < .12) { this.v = 0; return true } // a body has weight: it gathers speed, and loses some of it in a sharp turn
    if (this.t - (this.gt ?? -9) > .12) this.gs = Math.min(1, speed); this.gt = this.t; const w = Math.atan2(dx, dz), c = Math.cos(w - (this.gw ?? w)); this.gw = w; if (c < .9) this.gs *= Math.max(.25, .5 + .5 * c); this.gs = Math.min(speed, this.gs + 15 * dt); const s = Math.min(this.gs * dt, d); this.x += dx / d * s; this.z += dz / d * s; this.turnTo(w, 10, dt); this.v = this.gs; this.set(act || 'move'); return false }

  // a body pose from a handful of numbers
  body(o) {
    const P = this.P, hY = this.hipY; this.toW(o.x || 0, hY - (o.crouch || 0) + (o.hop || 0), o.z || 0, P.hip); P.hq.setFromEuler(eu.set(o.tip || 0, this.yaw + (o.turn || 0), o.roll || 0, 'YXZ')); P.sp = [o.lean || 0, o.twist || 0, o.bend || 0];
    this.toW(...o.L, P.hL); this.toW(...o.R, P.hR); this.dir(o.eL || [.6, -.5, -.6], P.eL); this.dir(o.eR || [-.6, -.5, -.6], P.eR); P.smile = o.smile || 0; P.cheer = o.cheer || 0; P.frown = o.frown || 0; P.gL = P.gR = 0; P.look.copy(this.look);
    const k = this.dir(o.kn || [0, 0, 1], v1); P.kL.copy(k); P.kR.copy(k); if (o.splay) { this.dir([o.splay, 0, 1], P.kL); this.dir([-o.splay, 0, 1], P.kR) }
    if (o.fL) { for (const s of 'LR') { const f = o['f' + s]; this.toW(f[0], this.footY + f[1], f[2], P['f' + s]); P['p' + s] = f[3] || 0; P['y' + s] = this.yaw + (f[4] || 0) } this.fst = {} } else this.plant(o.wide || 0, o.hop || 0, o.toe ?? .22);
  }
  // feet stay where they are until the body has moved on, then take a step
  plant(wide, hop, toe) {
    const P = this.P, dt = this.dt; for (const s of 'LR') { const g = s === 'L' ? 1 : -1, want = this.toW(g * (this.ftX + .05 + wide), this.footY, 0, v0), F = this.fst[s] = this.fst[s] || { p: want.clone(), t: 1, a: V(), b: V() }, other = this.fst[s === 'L' ? 'R' : 'L']; if (F.t >= 1 && want.distanceTo(F.p) > .10 && (!other || other.t >= .6)) { F.t = 0; F.a.copy(F.p); F.b.copy(want) } if (F.t < 1) { F.t = Math.min(1, F.t + dt / .26); F.p.lerpVectors(F.a, F.b, ss(F.t)); F.p.y = this.footY + Math.sin(F.t * Math.PI) * .07 } P['f' + s].copy(F.p); P['f' + s].y += hop; P['p' + s] = hop * 2.5; P['y' + s] = this.yaw + g * toe }
  }
  // ---------------------------------------------------------------- walking and running: feet are still while they touch the ground
  move(dt) {
    const v = this.v, f = clamp((v - 1.2) / 4.3, 0, 1), T = lerp(1.06, .54, f), st = lerp(.62, .29, f), rc = this.p.reach || 0, a = Math.min(.62, v * T * st / 2), bat = !!this.bat; this.ph = (this.ph + dt / T) % 1; const F = {}; let bob = 0;
    for (const s of 'LR') { const p = (this.ph + (s === 'L' ? 0 : .5)) % 1; let z, y, pt; if (p < st) { const u = p / st; z = lerp(a, -a, u); y = 0; pt = u < .15 ? -.3 * (1 - u / .15) : u > .7 ? (u - .7) / .3 * .9 : 0; y = Math.max(0, pt) * .10 } else { const u = (p - st) / (1 - st); z = lerp(-a, a, ss(u) * .8 + u * .2) + f * .06 * Math.sin(u * 3.14); y = Math.sin(Math.PI * Math.pow(u, .75)) * lerp(.09, .38, f) + (1 - u) * .09; pt = lerp(.9 + f * .5, -.3, u) } F[s] = [(s === 'L' ? 1 : -1) * lerp(this.ftX + .01, .05, f), y, z - f * .06, pt, (s === 'L' ? 1 : -1) * .08] }
    const w = Math.sin(this.ph * 6.283 + (st - .5) * 3), c = Math.cos(this.ph * 12.566), hY = this.hipY; bob = lerp(.012, .035, f) * c;
    const h = (s, g) => { const sw = -w * g, up = hY + lerp(.02, .24, f) + Math.max(0, sw) * .20 * f; return [g * (this.shX + lerp(.07, .06 - Math.max(0, sw) * .10, f)), up + Math.abs(sw) * .03, sw * lerp(.24, .34, f) + f * .10] };
    const L = h('L', 1), R = h('R', -1); if (bat) { R[1] = lerp(R[1] - .02 * f, hY - .22, rc); R[0] = lerp(R[0] - .05, -this.shX - .04, rc); R[2] = lerp(R[2] + .06, .62, rc) }
    this.body({ crouch: lerp(.015, .075, f) + bob + rc * .10, L, R, eL: [.5, -.25, -1], eR: [-.5, -.25, -1], lean: lerp(.05, .22, f) + rc * .42, tip: f * .10 + rc * .14, turn: w * .10 * (1 + f), twist: -w * .26 * (.6 + f), fL: F.L, fR: F.R, cheer: f * .2, ...(this.p.happy ? { smile: 1 } : {}) });
    if (bat) this.batFrom(this.p.reach ? mix([-.12, .30 - w * .35 * f, .92], [-.05, -.62, .80], this.p.reach) : [-.12, .30 - w * .35 * f - (1 - f) * .75, .92]);
  }
  // hold the bat in the right hand only
  batFrom(d) { const P = this.P; this.dir(d, P.bd).normalize(); P.bg.copy(P.hR).addScaledVector(P.bd, -HOLD.R); P.gR = 1 }

  // ---------------------------------------------------------------- standing about: every mood of a box cricket night
  mood() {
    const T = this.t + this.seed, m = this.at, a = this.act, p = this.p, sY = this.shY, hY = this.hipY, X = this.shX, k = this.k, S = Math.sin; const o = { crouch: .012 + .004 * S(T * 1.7), x: S(T * .55) * .022, lean: .03, twist: S(T * .4) * .06, bend: S(T * .55) * -.03, L: [X + .10, hY - .10, .05], R: [-X - .10, hY - .10, .05], eL: [.5, -.2, -1], eR: [-.5, -.2, -1] };
    const beat = p.beat != null ? p.beat : m * 2.2;     // dances count beats
    switch (a) {
      case 'hips': o.L = [this.ftX + .15, hY + .10, .0]; o.R = [-this.ftX - .15, hY + .10, .0]; o.eL = [1, 0, -.4]; o.eR = [-1, 0, -.4]; break;
      case 'fold': o.L = [-.10, sY - .24, .25]; o.R = [.12, sY - .20, .21]; o.eL = [.9, -.6, .1]; o.eR = [-.9, -.6, .1]; o.lean = -.02; break;
      case 'head': o.L = [.11, sY + .30, .02]; o.R = [-.11, sY + .30, .02]; o.eL = [1, .2, .25]; o.eR = [-1, .2, .25]; o.lean = .06; o.frown = 1; break;
      case 'sad': o.L = [this.ftX + .04, hY - .32, .30]; o.R = [-this.ftX - .04, hY - .32, .30]; o.lean = .62; o.tip = .2; o.crouch = .12; o.z = -.10; o.frown = 1; break;
      case 'clap': { const c = Math.abs(S(m * 9.5)) * .11; o.L = [.03 + c, sY - .10, .30]; o.R = [-.03 - c, sY - .10, .30]; o.smile = 1; o.cheer = .25; break }
      case 'cheer': { const b = Math.abs(S(m * 6.2 + this.seed * .3)), w = S(m * 12) * .06; o.hop = b * .17; o.L = [.32 + w, sY + .44 * k, .12]; o.R = [-.32 + w, sY + .46 * k, .12]; o.eL = [1, -.2, -.3]; o.eR = [-1, -.2, -.3]; o.lean = -.07; o.smile = 1; o.cheer = 1; o.crouch = .02 + .06 * (1 - b); break }
      case 'fist': { const b = ss(m * 5), h = S(m * 9) * .05 * (1 - ss((m - 1) * 2)); o.R = mix(o.R, [-.26, sY + .18 + h, .26], b); o.eR = [-.8, -.8, 0]; o.L = mix(o.L, [.28, hY + .22, .20], b); o.smile = 1; o.cheer = .8 * b; o.lean = -.04; break }
      case 'shout': { const j = S(m * 13) * .03; o.L = [.40, sY - .12 + j, .38]; o.R = [-.40, sY - .10 - j, .38]; o.lean = .16; o.cheer = .5 + .5 * Math.abs(S(m * 7)); o.frown = .8; break }
      case 'appeal': { const u = ss(m * 4); o.crouch = .22 * u; o.lean = -.12; o.tip = -.1; o.L = [.36, sY + .30, .30]; o.R = [-.36, sY + .32, .30]; o.cheer = 1; o.frown = .3; o.wide = .16; o.splay = .5; break }
      case 'shrug': { const b = S(m * 3) * .03; o.L = [X + .27, hY + .28 + b, .24]; o.R = [-X - .27, hY + .28 - b, .24]; o.eL = [.2, -1, -.4]; o.eR = [-.2, -1, -.4]; o.cheer = .3 * Math.abs(S(m * 6)); break }
      case 'plead': { const b = S(m * 7) * .02; o.L = [.025, sY - .13 + b, .30]; o.R = [-.025, sY - .13 + b, .30]; o.eL = [.8, -.8, 0]; o.eR = [-.8, -.8, 0]; o.lean = .14; o.frown = .4; o.cheer = .3; break }
      case 'talk': o.L = [.25, hY + .20 + .05 * S(T * 2.7), .25]; o.R = [-.24, hY + .26 + .09 * S(T * 2.1 + 1), .28]; o.smile = .3; o.cheer = .35 * Math.max(0, S(T * 9)) * Math.max(0, S(T * 1.6)); break;
      case 'point': { const q = p.to ? this.toL(p.to) : [0, sY, 3], l = Math.hypot(q[0], q[1] - sY, q[2]) || 1, r = (this.arm - .05) / l, j = S(m * 8) * .02; o.R = [-X + (q[0] + X) * r, sY + (q[1] - sY) * r + j, q[2] * r]; o.eR = [-.5, -1, 0]; o.L = [this.ftX + .15, hY + .10, .0]; o.eL = [1, 0, -.4]; o.lean = .08; o.frown = .7; o.cheer = .5 * Math.abs(S(m * 7)); break }
      case 'phone': o.R = [-.10, sY - .14, .30]; o.L = [.10, sY - .20, .27]; o.eR = [-.8, -1, 0]; o.eL = [.8, -1, 0]; o.lean = .12; break;
      case 'squat': o.crouch = hY * .58; o.z = -.12; o.tip = .22; o.lean = .28; o.L = [.24, .62, .30]; o.R = [-.24, .62, .30]; o.wide = .09; o.splay = .45; break;
      case 'field': { const b = S(T * 3) * .012; o.crouch = .24 + b; o.z = -.14; o.tip = .32; o.lean = .42; o.L = [.20, hY - .24, .40]; o.R = [-.20, hY - .24, .40]; o.wide = .15; o.splay = .25; break }
      case 'keep': { const u = p.up || 0; o.crouch = lerp(hY * .46, .24, u); o.z = -.15; o.tip = .30; o.lean = .42; o.L = [.07, lerp(.42, .66, u), .50]; o.R = [-.07, lerp(.42, .66, u), .50]; o.eL = [1, -.3, -.2]; o.eR = [-1, -.3, -.2]; o.wide = .16; o.splay = .7; break }
      case 'catch': { const q = this.toL(p.at || v0.set(this.x, 1.4, this.z)), u = ss(m * 7), g = ss((m - .12) * 3), h = mix(q, [0, sY - .25, .24], g); const c = clamp((hY - q[1]) / hY, 0, 1) * (1 - g); o.crouch = .05 + c * hY * .5; o.lean = .1 + c * .5; o.tip = c * .3; o.L = mix(o.L, [h[0] + .05, h[1], h[2]], u); o.R = mix(o.R, [h[0] - .05, h[1], h[2]], u); o.eL = [.8, -.7, 0]; o.eR = [-.8, -.7, 0]; o.cheer = .4; o.smile = g; break }
      case 'pick': { const u = ss(m * 6), q = p.at ? this.toL(p.at) : [-.1, .06, .4]; o.crouch = hY * .46 * u; o.lean = .62 * u; o.tip = .42 * u; o.z = -.12 * u; o.R = mix(o.R, [clamp(q[0], -.4, .3), Math.max(.05, q[1]), clamp(q[2], .15, .6)], u); o.L = mix(o.L, [.22, .40, .34], u); o.wide = .10; o.splay = .3; break }
      case 'throw': { const c = key([[0, -.34, sY - .15, -.10], [.16, -.46, sY + .12, -.42], [.28, -.24, sY + .42 * k, .12], [.36, .02, sY - .05, .55], [.55, .16, hY + .05, .30], [9, .16, hY + .05, .30]], m), tw = key([[0, 0], [.16, -.75], [.30, .5], [.55, .55], [9, .2]], m)[0]; o.R = c; o.eR = [-.9, -.2, -.6]; o.L = mix([.30, sY, .42], [.26, hY + .10, -.12], ss((m - .16) * 7)); o.twist = tw; o.turn = tw * .4; o.lean = lerp(-.06, .30, ss((m - .18) * 6)); o.crouch = .07; o.fL = [this.ftX, 0, .34 * ss(m * 7), 0, 0]; o.fR = [-this.ftX - .02, 0, -.18, m > .28 ? .7 : 0, -.5]; break }
      case 'six': { const u = ss(m * 4); o.L = mix(o.L, [.20, sY + this.arm - .05, .03], u); o.R = mix(o.R, [-.20, sY + this.arm - .05, .03], u); o.eL = [1, 0, -.2]; o.eR = [-1, 0, -.2]; o.smile = .5; break }
      case 'four': { const u = ss(m * 5), q = S(m * 6.5); o.R = mix(o.R, [-.15 + q * .42, sY - .18, .42], u); o.eR = [-.8, -.5, .1]; break }
      case 'out': { const u = ss(m * 3); o.R = mix(o.R, [-.21, sY + this.arm - .06, .08], u); o.eR = [-1, 0, 0]; o.L = [.10, hY + .02, -.16]; break }
      case 'wide': { const u = ss(m * 4); o.L = mix(o.L, [X + this.arm - .04, sY - .02, .02], u); o.R = mix(o.R, [-X - this.arm + .04, sY - .02, .02], u); o.eL = [0, -1, -.2]; o.eR = [0, -1, -.2]; break }
      case 'sit': o.crouch = hY - .47; o.lean = .16; o.L = [.17, .60, .30]; o.R = [-.17, .60, .30]; o.fL = [this.ftX + .05, 0, .42, 0, .15]; o.fR = [-this.ftX - .05, 0, .42, 0, -.15]; if (p.clap) { const c = Math.abs(S(m * 9 + this.seed)) * .10; o.L = [.03 + c, .95, .34]; o.R = [-.03 - c, .95, .34]; o.smile = 1 } break;
      case 'lean': o.lean = .10; o.x = .03; o.L = [X + .06, hY + .02, .12]; o.R = [-.06, sY - .22, .26]; break;
      // ---- dances
      case 'bhangra': { const b = beat % 2, up = Math.abs(S(beat * Math.PI)), g = b < 1 ? 1 : -1, kn = up * .30; o.crouch = .10 - up * .06; o.hop = up * .05; o.L = [X + .22, sY + .28 + (g > 0 ? .20 : 0) * up, .14]; o.R = [-X - .22, sY + .28 + (g < 0 ? .20 : 0) * up, .14]; o.eL = [.3, -1, 0]; o.eR = [-.3, -1, 0]; o.fL = [this.ftX + .10, g > 0 ? kn : 0, g > 0 ? .20 * up : 0, g > 0 ? .25 : 0, .3]; o.fR = [-this.ftX - .10, g < 0 ? kn : 0, g < 0 ? .20 * up : 0, g < 0 ? .25 : 0, -.3]; o.turn = g * .14 * up; o.bend = -g * .12 * up; o.smile = 1; o.cheer = .7; break }
      case 'train': { const w = beat * Math.PI, s = S(w); o.crouch = .17 + .05 * Math.abs(Math.cos(w)); o.lean = .20; o.x = S(w / 2) * .10; o.L = [.27, hY + .18 + s * .10, .30 + Math.cos(w) * .13]; o.R = [-.27, hY + .18 - s * .10, .30 - Math.cos(w) * .13]; o.eL = [.9, 0, -.8]; o.eR = [-.9, 0, -.8]; o.fL = [this.ftX + .08, Math.max(0, s) * .10, Math.max(0, s) * .08, 0, .15]; o.fR = [-this.ftX - .08, Math.max(0, -s) * .10, Math.max(0, -s) * .08, 0, -.15]; o.turn = s * .12; o.smile = 1; o.cheer = .5; break }
      case 'filmy': { const w = beat * Math.PI / 2, s = S(w), g = s > 0 ? 1 : -1, u = ss(Math.abs(s) * 1.6); o.crouch = .14 - .05 * Math.abs(s); o.x = s * .13; o.bend = -s * .28; o.turn = s * .25; const hi = [.44, sY + .40, .10], lo = [.12, hY + .06, .24], f = q => [-q[0], q[1], q[2]]; o.L = mix(lo, hi, g > 0 ? u : 0); o.R = f(mix(lo, hi, g < 0 ? u : 0)); o.eL = [1, -.3, -.2]; o.eR = [-1, -.3, -.2]; o.fL = [this.ftX + .16, 0, 0, g < 0 ? .6 * u : 0, .35]; o.fR = [-this.ftX - .16, 0, 0, g > 0 ? .6 * u : 0, -.35]; o.smile = 1; o.cheer = .4; break }
    }
    if (this.bat && !['sad', 'cheer', 'six'].includes(a)) { if (a === 'stand' || a === 'talk' || a === 'hips' || a === 'clap' || a === 'watch') { o.R = [-X - .10, hY + .06, .16]; o.eR = [-.6, -.3, -1] } }
    this.body(o);
    if (this.bat) this.batFrom(a === 'cheer' || a === 'fist' || a === 'six' ? [-.15, .95, -.1] : [-.10, -.94, .24]);
  }

  // ---------------------------------------------------------------- batting. Body faces the off side; the bowler is on its left (+x)
  // p: { lift 0..1, tap } while waiting; p.sw = { t (seconds from contact), at (world point of contact), aim -1..1, loft 0..1 }
  batting() {
    const p = this.p, k = this.k, hY = this.hipY, T = this.t, sw = p.sw, P = this.P; const l = ss(p.lift || 0), tap = (1 - l) * Math.max(0, Math.sin(T * 5.2)) * .05;
    let h = mix([.04, .84 * k + tap, .36], [-.27, 1.20 * k, .24], l), d = mix([-.14, -1, -.02], [-.42, .86, -.22], l), turn = .10, twist = lerp(.10, -.12, l), lean = .30, crouch = .10, hx = .02, fL = [.24, 0, .10, 0, .75], fR = [-.24, 0, .02, 0, .12], cheer = 0, eL = [.5, -.8, .5], eR = [-.7, -.7, .1], hz = -.06;
    // p.hand = { x, y, w, g }: camera play, the player's own hands hold the bat (x to their right, y up from the shoulders, in shoulder widths).
    // g is 1 during a swing: raised hands are then the follow-through in front of the body, not the backlift behind it
    let thr = null;
    if (p.hand && p.hand.w > 0) {
      const w = p.hand.w, x = clamp(p.hand.x / 1.2, -1, 1), le = Math.max(0, -x), ri = Math.max(0, x), y = clamp(p.hand.y, -1.6, 1.1), el = ss((y + 1.25) / 2.1) * 2.5, s = Math.sin(el);
      const up = ss((y + 1.1) / 1.7), g = ss(p.hand.g || 0); thr = { h: [.30 - .10 * ri + .06 * le, clamp((1.34 + y * .34) * k, .80 * k, 1.62 * k), .30 + .20 * ri - .26 * le], d: [.62 - .25 * ri + .10 * le, -.75 + 1.45 * up, .16 + .75 * ri - 1.0 * le], w };
      h = mix(h, [.04 + .40 * le + .10 * ri, clamp((1.36 + y * .38) * k, .74 * k, 1.66 * k), .36 - .20 * le + .24 * ri], w); d = mix(d, [-.16 - .30 * Math.max(0, -Math.cos(el)) + .55 * s * le, -Math.cos(el), (.22 + .5 * ri - 1.0 * le) * s + .25 * x], w);
      if (g > 0) { h = mix(h, thr.h, g * w); const n = Math.hypot(...d) || 1, m = Math.hypot(...thr.d) || 1; d = mix(d.map(v => v / n), thr.d.map(v => v / m), g * w); turn += .30 * g * w }
      turn += w * (.80 * le - .10 * ri); twist += w * (.35 * le - .12 * ri); lean -= w * .22 * ss((y + 1) / 1.6); hx += w * .06 * le;
    }
    if (sw) {
      const c = this.toL(sw.at), aim = clamp(sw.aim, -1.2, 1.2), lo = clamp(sw.loft, 0, 1), pull = ss((-aim - .3) / .5), cut = ss((aim - .55) / .4), t = sw.t; const cy = clamp(c[1], .12, 1.3), cz = clamp(c[2], .30, 1.25), cx = clamp(c[0], -.25, .55);
      const hy = lerp(1.02, .92, lo) * k, dy = -clamp((hy - cy) / SWEET, -.15, lerp(.93, .70, Math.max(pull, cut))), dx = lerp(.12, -.10, lo), dz = Math.sqrt(Math.max(.02, 1 - dy * dy - dx * dx)), D = [dx, dy, dz], hit = [cx - dx * SWEET, cy - dy * SWEET, cz - dz * SWEET];
      const own = p.hand && p.hand.w > .5, back = own ? h : [-.33, 1.27 * k, .18], bd = own ? d : [-.40, .84, -.30], mid = [cx * .5 - .20, lerp(hit[1], 1.0 * k, .4), .22], md = [-.75, -.30, .30];
      const fin = pull > .5 ? [.10, 1.44 * k, -.12] : cut > .5 ? [.46, 1.18 * k, .44] : mix([.36, 1.34 * k, .20], [.14, 1.62 * k, .02], lo), fd = pull > .5 ? [-.45, .20, -.85] : cut > .5 ? [.62, .10, .75] : mix([.35, .92, .1], [-.62, .30, -.60], lo), ex = [cx + .22 - dx * .3, lerp(hit[1], 1.15 * k, .35), clamp(hit[2] + (pull > .5 ? -.12 : cut > .5 ? .22 : .02), .05, .7)], ed = pull > .5 ? [.85, -.05, -.10] : cut > .5 ? [.60, -.10, .80] : mix([.62, -.45, .20], [.85, .20, .15], lo);
      h = key([[-.32, ...h], [-.17, ...back], [-.065, ...mid], [0, ...hit], [.085, ...ex], [.26, ...fin], [.8, ...fin], [1.2, ...fin]], t); d = key([[-.32, ...d], [-.17, ...bd], [-.065, ...md], [0, ...D], [.085, ...ed], [.26, ...fd], [.8, ...fd], [1.2, ...fd]], t);
      if (thr && t > .06) { const q = ss((t - .06) / .16) * thr.w * (1 - ss((t - .9) / .3)), n = Math.hypot(...d) || 1, m = Math.hypot(...thr.d) || 1; h = mix(h, thr.h, q); d = mix(d.map(v => v / n), thr.d.map(v => v / m), q) }   // and on after the hit the bat goes where the hands go
      const u = ss((t + .20) / .18), o = ss((t + .03) / .24); turn = lerp(turn, lerp(.35, lerp(.55, .95, Math.max(pull, lo * .7)), o), u); twist = lerp(-.28, lerp(.18, lerp(.45, .85, Math.max(pull, lo)), o), ss((t + .13) / .15)); lean = lerp(lerp(.32, .40, u), lerp(.10, -.05, lo), o); crouch = .10 + .05 * u * (1 - o); hx = .02 + .20 * u * (1 - pull * .6);
      fL = [lerp(.24, lerp(.56, .30, Math.max(pull, cut)), u), Math.sin(clamp((t + .22) / .16, 0, 1) * 3.14) * .07, lerp(.10, lerp(.22, -.04, pull), u), 0, .95]; fR = [-.24 + .10 * o, 0, .02, o * .8, .12 + .7 * o]; cheer = .4 * o; eL = [.6, lerp(-.8, -.1, o), .4]; eR = [-.7, lerp(-.7, -.4, o), lerp(.1, .3, o)];
    }
    const n = Math.hypot(...d) || 1; d = d.map(v => v / n);
    this.body({ x: hx, z: hz, crouch, lean, turn, twist, L: h, R: [h[0] + d[0] * .095, h[1] + d[1] * .095, h[2] + d[2] * .095], eL, eR, fL, fR, cheer, frown: .25, kn: [.35, 0, 1] }); this.toW(...h, P.bg); P.bg.addScaledVector(this.dir(d, v2), -HOLD.L); P.bd.copy(v2); P.gL = P.gR = 1;
    // shuffling across the crease: feet lift and step, they never slide
    if (!sw) for (const s of 'LR') { const w = P['f' + s], F = this.fst[s] = this.fst[s] && this.fst[s].b2 ? this.fst[s] : { b2: 1, p: w.clone(), t: 1, a: V(), b: V() }, o = this.fst[s === 'L' ? 'R' : 'L']; if (F.t >= 1 && w.distanceTo(F.p) > .09 && (!o || !o.b2 || o.t >= .55)) { F.t = 0; F.a.copy(F.p) } if (F.t < 1) { F.b.copy(w); F.t = Math.min(1, F.t + this.dt / .17); F.p.lerpVectors(F.a, F.b, ss(F.t)); F.p.y = this.footY + Math.sin(F.t * Math.PI) * .05 } w.copy(F.p) }
  }

  // ---------------------------------------------------------------- bowling: tau = seconds from release. Runs along +z.
  bowling(dt) {
    const t = this.p.tau, k = this.k, sY = this.shY, hY = this.hipY; if (t < -.42) { this.v = this.p.v || 4.6; this.move(dt); return }
    const g = ss((t + .42) / .14), al = key([[-.42, -4.4], [-.30, -3.75], [-.20, -2.95], [-.10, -1.55], [0, .14], [.09, 1.45], [.20, 2.55], [.42, 2.9], [2, 2.9]], t)[0], r = this.arm - .03, crs = ss((t - .05) / .22), hopY = Math.max(0, Math.sin(clamp((t + .42) / .20, 0, 1) * 3.14)) * .13;
    const R = [-this.shX - .02 + crs * .42, sY + Math.cos(al) * r * .98 - .02, Math.sin(al) * r]; if (t < -.22) { const u = ss((t + .42) / .2); R[0] = lerp(-.12, R[0], u); R[1] = lerp(sY - .12, R[1], u); R[2] = lerp(.28, R[2], u) }
    const L = key([[-.42, .12, sY - .08, .30], [-.26, .16, sY + .44 * k, .24], [-.13, .20, sY + .26, .52], [0, .26, hY + .16, .10], [.15, .34, hY + .24, -.30], [.45, .26, hY + .10, -.05], [2, .26, hY + .1, .0]], t), turn = key([[-.42, 0], [-.26, -.75], [-.12, -.55], [0, .15], [.15, .5], [.5, .05], [2, 0]], t)[0], tw = key([[-.42, 0], [-.26, -.35], [-.12, -.45], [0, .35], [.15, .55], [.5, .1], [2, 0]], t)[0], lean = key([[-.42, .1], [-.26, -.12], [-.1, -.10], [0, .22], [.14, .62], [.4, .35], [1, .12], [2, .08]], t)[0], bend = key([[-.42, 0], [-.1, -.10], [0, -.22], [.2, -.1], [.6, 0], [2, 0]], t)[0];
    const fL = key([[-.42, 0, .05, 0], [-.26, .24, .42, 0], [-.10, .04, .56, -.3], [.02, 0, .46, 0], [.22, .02, .02, .7], [.40, .12, .20, .3], [.55, 0, .30, 0], [2, 0, .1, 0]], t), fR = key([[-.42, .08, -.10, .6], [-.30, .12, .02, 0], [-.21, 0, -.10, 0], [-.02, .02, -.42, .9], [.14, .30, -.10, 1.1], [.30, .05, .50, 0], [.40, 0, .34, 0], [2, 0, .0, 0]], t);
    this.body({ L, R, eL: [.7, -.6, -.3], eR: [-1, -.1, -.3], turn: turn * g, twist: tw * g, lean, bend, hop: hopY, crouch: .05 + .08 * ss((t + .1) / .2) * (1 - ss((t - .3) / .3)), fL: [this.ftX, fL[0] + hopY, fL[1], fL[2], 0], fR: [-this.ftX, fR[0] + hopY, fR[1], fR[2], -.4 * (1 - ss(t * 5))], cheer: .35 * (1 - ss((t - .3) * 3)), frown: .4 });
  }
  // a full-length dive to one side
  dive() {
    const p = this.p, m = this.at, g = p.side || 1, u = ss(m / .28), up = ss((m - 1.0) / .5), P = this.P, hY = this.hipY; const q = this.toL(p.at), a = g * -1.25 * u * (1 - up), r = clamp(Math.abs(q[0]) - .55, .3, 1.5) * u; const y = lerp(hY - .15, lerp(.62, .20, ss((m - .22) / .2)), u) * (1 - up) + (hY - .02) * up, H = [q[0], Math.max(.10, lerp(q[1], .12, ss((m - .30) / .15))), q[2]], w = ss(m / .2) * (1 - up);
    const rest = [[this.shX + .1, hY + .1, .2], [-this.shX - .1, hY + .1, .2]]; this.body({ x: g * r, crouch: hY - y, roll: a, lean: .05, bend: a * .2, L: mix(rest[0], [H[0] + .05, H[1], H[2]], w), R: mix(rest[1], [H[0] - .05, H[1] + .03, H[2]], w), eL: [.5, .6, -.5], eR: [-.5, .6, -.5], fL: [lerp(this.ftX, g * r - g * .62, u * (1 - up)) + g * r * up, lerp(0, g > 0 ? .10 : .30, Math.sin(Math.min(1, m / .5) * 3.14)), -.1, .8 * u * (1 - up), 0], fR: [lerp(-this.ftX, g * r - g * .70, u * (1 - up)) + g * r * up, lerp(0, g > 0 ? .30 : .10, Math.sin(Math.min(1, m / .5) * 3.14)), .06, .8 * u * (1 - up), 0], cheer: .5, smile: p.got ? up : 0 });
  }

  update(dt) {
    this.t += dt; this.at += dt; this.dt = dt; if (!this.root.visible) return; if (this.fresh) this.bw = 0;
    const a = this.act; if (a === 'move') this.move(dt); else if (a === 'bat') this.batting(); else if (a === 'bowl') this.bowling(dt); else if (a === 'dive') this.dive(); else this.mood(); this.fresh = false;
    const P = this.P, B = this.B; if (this.bw > 0) { this.bw = Math.max(0, this.bw - dt / this.bd); const w = ss(this.bw), S = this.S; if (w > 0) { for (const k of VK) P[k].lerp(S[k], w); for (const k of NK) P[k] = lerp(P[k], S[k], w); P.hq.slerp(S.hq, w); P.sp = P.sp.map((v, i) => lerp(v, S.sp[i], w)) } }
    B.hips.position.copy(P.hip); B.hips.quaternion.copy(P.hq); eu.set(P.sp[0] * .5, P.sp[1] * .5, P.sp[2] * .5, 'YXZ'); B.spine.quaternion.setFromEuler(eu); B.chest.quaternion.setFromEuler(eu); this.obj.updateMatrixWorld(true);
    B.chest.getWorldQuaternion(q1).invert(); B.head.getWorldPosition(v0); v2.copy(P.look).sub(v0).applyQuaternion(q1); const yw = clamp(Math.atan2(v2.x, v2.z), -1.35, 1.35), pt = clamp(-Math.atan2(v2.y, Math.hypot(v2.x, v2.z)), -.75, .75); this.hy = damp(this.hy || 0, yw, 11, dt); this.hp = damp(this.hp || 0, pt, 11, dt); B.neck.quaternion.setFromEuler(eu.set(this.hp * .4, this.hy * .42, 0, 'YXZ')); B.head.quaternion.setFromEuler(eu.set(this.hp * .45, this.hy * .48, 0, 'YXZ')); for (const s of 'LR') B['eye' + s].quaternion.setFromEuler(eu.set(this.hp * .15, clamp(yw - this.hy * .85, -.45, .45), 0, 'YXZ'));
    if (this.bat && P.gL > .5 && P.gR > .5) this.reachIn();
    B.neck.updateMatrixWorld(true);
    for (const s of 'LR') { const ar = t => this.ik('arm' + s, 'fore' + s, this.L[s].ud, this.L[s].fd, this.L[s].ua, this.L[s].fa, t, P['e' + s], RP[s]); ar(P['h' + s]); B['hand' + s].quaternion.identity(); if (this.bat && P['g' + s] > .001) this.grip(s, P['g' + s], ar); this.ik('thigh' + s, 'shin' + s, this.L[s].td, this.L[s].sd, this.L[s].th, this.L[s].sh, P['f' + s], P['k' + s], V001); B['shin' + s].updateMatrixWorld(true); q2.setFromEuler(eu.set(P['p' + s], P['y' + s], 0, 'YXZ')); B['shin' + s].getWorldQuaternion(q1).invert(); B['foot' + s].quaternion.copy(q1).multiply(q2) }
    if (this.bat) { this.bat.position.copy(P.bg); frame(v2.copy(P.bd).negate(), a === 'bat' ? this.dir([1, 0, .15], v3) : this.dir([0, .2, 1], v3), this.bat.quaternion) }
    this.blink -= dt; if (this.blink < -.14) this.blink = 1.4 + Math.random() * 3.2; const bl = this.blink < 0 ? Math.sin(-this.blink / .14 * Math.PI) : 0, w = [bl, P.smile, P.cheer, P.frown]; for (let i = 0; i < 4; i++) this.ex[i] = i ? damp(this.ex[i], w[i], 9, dt) : bl; for (const f of this.faces) for (let i = 0; i < 4; i++) f.morphTargetInfluences[i] = clamp(this.ex[i], 0, 1);
  }
  // both hands must reach the handle: if they cannot, the body leans and moves towards the ball, as a batter does
  reachIn() {
    const P = this.P, B = this.B; for (let i = 0; i < 4; i++) { g3.set(0, 0, 0); for (const s of 'LR') { B['arm' + s].getWorldPosition(g0); g1.copy(P.bg).addScaledVector(P.bd, HOLD[s]).sub(g0); const d = g1.length(), over = d - (this.arm - .015); if (over > 0) { g1.multiplyScalar(over / d); if (g1.lengthSq() > g3.lengthSq()) g3.copy(g1) } } if (g3.lengthSq() < 1e-6) return; g3.y = Math.max(-.05, g3.y * .7); B.hips.position.add(g3); P.hip.add(g3); this.obj.updateMatrixWorld(true) }
  }
  // close the fist round the handle: the wrist goes where the fist needs it, the forearm turns with it
  grip(s, w, ar) {
    const P = this.P, B = this.B, f = this.fist[s], fore = B['fore' + s], hand = B['hand' + s], at = g0.copy(P.bg).addScaledVector(P.bd, HOLD[s]); const wr = g1;
    for (let i = 0; i < 3; i++) { B['arm' + s].updateMatrixWorld(true); fore.getWorldPosition(g2); g3.copy(at).sub(g2); g3.addScaledVector(P.bd, -g3.dot(P.bd)); if (g3.lengthSq() < 1e-5) g3.set(0, 0, 1); frame(P.bd, g3.normalize(), gq).multiply(f.q); wr.copy(f.c).applyQuaternion(gq).negate().add(at); ar(g2.copy(P['h' + s]).lerp(wr, w)) }
    B['arm' + s].updateMatrixWorld(true); fore.getWorldQuaternion(gf); gl.copy(gf).invert().multiply(gq); if (gl.w < 0) gl.set(-gl.x, -gl.y, -gl.z, -gl.w); const d = this.L[s].fd; let tw = 2 * Math.atan2(gl.x * d.x + gl.y * d.y + gl.z * d.z, gl.w); tw = clamp(tw, -2.6, 2.6);
    fore.quaternion.multiply(gt.setFromAxisAngle(d, tw * .6 * w)); fore.updateMatrixWorld(true); fore.getWorldQuaternion(gf); hand.quaternion.identity().slerp(gl.copy(gf).invert().multiply(gq), w); hand.updateMatrixWorld(true);
  }
  // how far each fist is from the handle (for tests)
  gripError(s) { return this.fist[s].c.clone().applyMatrix4(this.B['hand' + s].matrixWorld).distanceTo(this.P.bg.clone().addScaledVector(this.P.bd, HOLD[s])) }
  hand(s = 'R', out = V()) { return this.B['hand' + s].getWorldPosition(out) }
  head(out = V()) { return this.B.head.getWorldPosition(out) }
  // two bones to a world point; pole = where the elbow or knee points
  ik(an, bn, d1, d2, l1, l2, target, pole, rp) {
    const a = this.B[an], f = this.B[bn]; a.parent.getWorldQuaternion(pq).invert(); a.getWorldPosition(t3); t4.copy(target).sub(t3); let d = t4.length(); const mx = l1 + l2 - .003, mn = Math.abs(l1 - l2) + .04; if (d > mx) { t4.multiplyScalar(mx / d); d = mx } if (d < mn) { t4.setLength(mn); d = mn } t5.copy(t4).normalize(); const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca); t6.copy(pole).addScaledVector(t5, -pole.dot(t5)); if (t6.lengthSq() < 1e-5) t6.set(0, 0, 1); t6.normalize(); t7.copy(t5).multiplyScalar(ca * l1).addScaledVector(t6, sa * l1);
    aim(d1, t8.copy(t7).normalize(), rp, t6, q4); a.quaternion.copy(pq).multiply(q4); aim(d2, t8.copy(t4).sub(t7).normalize(), rp, t6, q5); f.quaternion.copy(q4).invert().multiply(q5);
  }
}
const V001 = V(0, 0, 1), RP = { L: V(.35, -.3, -1).normalize(), R: V(-.35, -.3, -1).normalize() }, eu = new THREE.Euler();
const g0 = V(), g1 = V(), g2 = V(), g3 = V(), gq = Q(), gf = Q(), gl = Q(), gt = Q();
const v0 = V(), v1 = V(), v2 = V(), v3 = V(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), t7 = V(), t8 = V(), t9 = V(), q1 = Q(), q2 = Q(), q4 = Q(), q5 = Q(), pq = Q(), qa = Q(), qb = Q();
function aim(d0, d1, p0, p1, out) { frame(d0, t9.copy(p0).addScaledVector(d0, -p0.dot(d0)), qa); frame(d1, t9.copy(p1).addScaledVector(d1, -p1.dot(d1)), qb); return out.copy(qb).multiply(qa.invert()) }
// a player made by the player: their own skin and hair colour on a material of their own
function dye(o, l) { const n = o.material.name; if (n !== 'skin' && n !== 'hair' && n !== 'eyebrows') return; const m = o.material = o.material.clone(); m.userData = {}; m.color.setRGB(...(n === 'skin' ? l.skin : l.hair)) }
function tune(o) {
  const m = o.material; if (m.userData.done) return; m.userData.done = 1; const n = m.name; if (m.map) m.map.anisotropy = 4;
  if (n === 'skin') { m.roughness = .56; skinShade(m) } else if (n === 'hair') { m.roughness = .5; m.alphaTest = .42; m.side = THREE.DoubleSide; m.alphaToCoverage = true } else if (n === 'eyebrows' || n === 'eyelashes') { m.alphaTest = .3; m.alphaToCoverage = true; o.castShadow = false } else if (n === 'eyes') { m.roughness = .06; m.envMapIntensity = 1.6; o.castShadow = false }
}
// cheap light bleeding through skin: warm the shadow edge and lift the rim a little
function skinShade(m) { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0); outgoingLight += diffuseColor.rgb * vec3(0.30, 0.10, 0.05) * (0.18 + rim * 0.9) * dot(reflectedLight.indirectDiffuse, vec3(0.6)) / max(0.05, dot(diffuseColor.rgb, vec3(0.6)));\n#include <opaque_fragment>`) } }
