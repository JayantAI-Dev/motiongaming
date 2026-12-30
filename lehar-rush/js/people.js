// The tourists: every one is posed from scratch each frame (hands and feet reach for real targets), so they can tread water,
// tire, swim, climb on to a moving ski, sit, brace and step off, and flow from one into the next. Bodies: tools/tourists.py.
import * as THREE from 'three';
import { mat, base, VER } from './gfx.js?v=3';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), files = {}, TAU = 6.2832;
export const FOLK = ['asha', 'dev', 'emma', 'leo'];
const PAR = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', eyeL: 'head', eyeR: 'head', claL: 'chest', armL: 'claL', foreL: 'armL', handL: 'foreL', claR: 'chest', armR: 'claR', foreR: 'armR', handR: 'foreR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };
function load(n) {
  return files[n] = files[n] || (async () => {
    const [b, map] = await Promise.all([fetch(base + 'models/t-' + n + '.bin?v=' + VER).then(r => r.arrayBuffer()), new THREE.TextureLoader().loadAsync(base + 'models/t-' + n + '.webp?v=' + VER)]), hl = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))); let o = 4 + hl;
    map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; map.premultiplyAlpha = false; const geo = h.lod.map(l => { const N = l.v, take = (T, k) => { const a = new T(b.slice(o, o + k * T.BYTES_PER_ELEMENT)); o += k * T.BYTES_PER_ELEMENT; return a }, q = take(Uint16Array, N * 3), uv = take(Uint16Array, N * 2), bi = take(Uint8Array, N * 4), bw = take(Uint8Array, N * 4), nq = take(Int8Array, N * 3), pt = take(Uint8Array, N); o += o - 4 - hl & 1; const ix = take(Uint16Array, l.t * 3); o += o - 4 - hl & 1;
      const P = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) P[i] = l.min[i % 3] + (l.max[i % 3] - l.min[i % 3]) * q[i] / 65535; const g = new THREE.BufferGeometry(), A = (k, a, s, n) => g.setAttribute(k, new THREE.BufferAttribute(a, s, n)); A('position', P, 3); A('normal', new Float32Array(nq).map(v => v / 127), 3); A('uv', uv, 2, true); A('bi', new Float32Array(bi), 4); A('bw', bw, 4, true); A('pt', new Float32Array(pt), 1); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); return g });
    const J = {}; for (const k in h.joints) J[k] = new THREE.Vector3(...h.joints[k]); return { J, bones: h.bones, geo, map };
  })();
}
// ---------------------------------------------------------------- poses
// one pose = 24 numbers: hips xyz, tilt, bend, twist, side, left hand xyz, right hand xyz, left foot xyz, right foot xyz, head nod, head turn, knees out, elbows, toes
const N = 24, S = Math.sin, C = Math.cos, set = (o, ...a) => { let i = 0; for (const v of a) if (Array.isArray(v)) for (const w of v) o[i++] = w; else o[i++] = v; return o };
export const POSE = {
  // y = 0 is the water. Hands scull under the surface, legs pedal; the head stays just clear.
  tread(o, t) { const a = t * 3.4, b = t * 4.4; return set(o, [.02 * S(a * .5), -.60 + .025 * S(a * 2), 0], .10, .10, .10 * S(a * .5), 0, [.44 + .13 * C(a), -.20 + .06 * S(a * 2), .26 + .14 * S(a)], [-.44 - .13 * C(a + .5), -.20 + .06 * S(a * 2 + 1), .26 + .14 * S(a + .5)], [.20 + .12 * C(b), -1.24 + .12 * S(b), .06 + .20 * S(b)], [-.20 - .12 * C(b + 3.1), -1.24 + .12 * S(b + 3.1), .06 + .20 * S(b + 3.1)], -.14, .22 * S(t * .7), .5, -.6, .7) },
  // one arm up and waving, the kick is harder, the body lifts and drops with it
  wave(o, t) { const a = t * 3.6, b = t * 6, w = t * 5.2, u = S(t * 1.9) * .5 + .5; return set(o, [.03 * S(w), -.55 + .05 * S(w * .5), 0], .04, .06, .16 * S(w * .5), -.10, [.46 + .12 * C(a), -.16 + .08 * S(a * 2), .24 + .16 * S(a)], [-.24 - .20 * S(w), .50 + .08 * u + .05 * C(w * 2), .10 + .06 * C(w)], [.20 + .14 * C(b), -1.18 + .14 * S(b), .04 + .22 * S(b)], [-.20 - .14 * C(b + 3.1), -1.18 + .14 * S(b + 3.1), .04 + .22 * S(b + 3.1)], -.20, .12 * S(t), .5, -.4, .7) },
  // worn out: upright, head tipped back, arms pressing down on the water beside the body, little kick
  tired(o, t) { const a = t * 6.4, d = Math.max(0, S(t * 1.25)) ** 3; return set(o, [.02 * S(a * .3), -.62 - .06 * d + .02 * S(a), -.03], -.06, -.02, .08 * S(a * .25), .06 * S(a * .5), [.50 + .04 * S(a), -.02 - .20 * (.5 + .5 * S(a)), .16 + .05 * C(a)], [-.50 - .04 * S(a), -.02 - .20 * (.5 + .5 * S(a + 2.4)), .16 + .05 * C(a)], [.10, -1.42 + .04 * S(a * .5), .02 + .06 * S(a * .5)], [-.10, -1.42 - .04 * S(a * .5), .02 - .06 * S(a * .5)], -.52 + .1 * d, .25 * S(t * .9), .3, -.1, .9) },
  // head-up crawl
  swim(o, t) { const a = t * 6.2, k = t * 13, arm = q => { const c = C(q), s = S(q); return [.24 + .08 * Math.max(0, s), .02 + .30 * s, .38 + .52 * c] }, L = arm(a), Rr = arm(a + 3.14); return set(o, [0, -.26 + .02 * S(a * 2), -.42], 1.18, .06, .34 * S(a), .08 * C(a), L, [-Rr[0], Rr[1], Rr[2]], [.12, -.30 + .13 * S(k), -1.18], [-.12, -.30 - .13 * S(k), -1.18], -.95, -.1 * S(a), .2, .5, 1.3) },
  // on a deck; y = 0 is the planks
  stand(o, t) { const a = t * 1.6; o.grow = 1; return set(o, [.015 * S(a), .86, 0], .02, .03 + .01 * S(a * 1.3), .06 * S(a * .5), 0, [.27, .84 + .01 * S(a), .08], [-.27, .84 + .01 * S(a), .08], [.13, .09, .03], [-.13, .09, -.03], .04, .25 * S(t * .5), .15, -.6, 0) },
  hail(o, t) { const w = t * 5; o.grow = 1; return set(o, [.02 * S(w * .5), .86, 0], .0, .0, .08 * S(w * .5), -.06, [.26, .86, .10], [-.30 - .18 * S(w), 1.72 + .05 * C(w * 2), .10], [.14, .09, .04], [-.14, .09, -.04], -.10, 0, .15, -.6, 0) },
  // sitting on the planks, arms round the knees, getting the breath back
  rest(o, t) { const a = t * 2.4; return set(o, [0, .15, 0], -.10, .50 + .03 * S(a), .05 * S(t * .4), 0, [.05, .42, .44], [-.05, .38, .46], [.13, .09, .56], [-.13, .09, .56], .10 + .03 * S(a), .30 * S(t * .6), .35, -.5, 0) },
  // kneeling at the edge with both hands out, ready to pull someone up
  reach(o, t) { const a = t * 2; return set(o, [0, .50, -.05], .35, .42 + .02 * S(a), .04 * S(a), 0, [.20, .38 + .02 * S(a), .74], [-.20, .38, .74 + .02 * S(a)], [.16, .10, -.42], [-.18, .09, .24], -.40, .1 * S(t), .3, -.5, .4) },
  // q = how far through the stride (one full turn = two steps)
  walk(o, t, q = 0) { const c = C(q), s = S(q); o.grow = 1; return set(o, [0, .84 + .015 * C(q * 2), 0], .05, .05, .10 * c, 0, [.27, .88, -.20 * c], [-.27, .88, .20 * c], [.11, .09 + .10 * Math.max(0, -s), .27 * c], [-.11, .09 + .10 * Math.max(0, s), -.27 * c], 0, 0, .15, -.6, .1) },
  // from the ski to the deck: u 0 = half standing on the ski, 1 = standing on the raft
  step(o, t, u) { const e = u * u * (3 - 2 * u), m = S(u * 3.1416); o.grow = 1; return set(o, [0, .70 + .15 * e - .05 * m, 0], .16 - .12 * e, .30 * (1 - e) + .06, .12 * m, 0, [.40 + .12 * m, .98 - .14 * e, .32 * (1 - e) + .08], [-.40 - .12 * m, .98 - .14 * e, .32 * (1 - e) + .08], [.13, .09 + .30 * S(cl(u * 2, 0, 1) * 3.1416), -.05 + .36 * S(cl(u * 1.3, 0, 1) * 3.1416)], [-.13, .09 + .26 * S(cl(u * 2 - 1, 0, 1) * 3.1416), -.02 - .36 * m], -.1, 0, .25, -.5, .1 * m) },
  // thrown about in a runaway boat: knees bent, holding on
  brace(o, t) { const a = t * 7.3; return set(o, [.05 * S(a * .43), .62 + .035 * S(a), -.10], .20, .25 + .04 * S(a), .08 * S(a * .37), .10 * S(a * .43), [.34, .82, .38], [-.34, .82, .38], [.24, .09, .02], [-.24, .09, -.06], -.30, .3 * S(t * 1.1), .5, -.4, 0) },
  braceWave(o, t) { const a = t * 7.3, w = t * 6; POSE.brace(o, t); o[10] = -.32 - .2 * S(w); o[11] = 1.52 + .05 * C(w); o[12] = .10; o[1] = .72 + .03 * S(a); return o },
  // behind the driver; frame of the ski, z = the seat
  sit(o, t, z) { const a = t * 2.2; return set(o, [0, .715 + .004 * S(a), z], .06, .16, .02 * S(a * .4), 0, [.17, .86, z + .50], [-.17, .86, z + .50], [.37, .235, z + .34], [-.37, .235, z + .34], .02, .16 * S(t * .7), 1.3, -.7, 0) },
};
// climbing on over the stern, in the frame of the ski: u 0 = holding on in the water, 1 = seated at z
const KEY = [
  [0, [0, -.50, -2.18], .30, .10, 0, 0, [.24, .30, -1.52], [-.24, .30, -1.52], [.14, -1.15, -2.45], [-.14, -1.10, -2.40], -.35, 0, .4, -.3, .8],
  [.30, [0, .06, -1.98], .62, .16, .05, .03, [.25, .32, -1.42], [-.25, .32, -1.42], [.13, -.60, -2.42], [-.13, -.62, -2.36], -.55, .05, .4, .2, .9],
  [.55, [.03, .50, -1.72], .85, .20, .10, .08, [.17, .66, -1.12], [-.17, .66, -1.12], [.24, .32, -1.95], [-.20, -.10, -2.22], -.65, 0, .8, 0, .9],
  [.78, [0, .92, -1.40], .45, .25, 0, 0, [.17, 1.02, -.95], [-.17, 1.02, -.95], [.27, .30, -1.38], [-.27, .30, -1.42], -.35, 0, .6, -.2, 0]];
const _a = new Float32Array(N), _b = new Float32Array(N), kf = (o, i, z, d) => { const k = KEY[i]; set(o, ...k.slice(1)); if (i > 1) { o[9] += d; o[12] += d } return o };
export function climb(o, u, z, t) {
  u = cl(u, 0, 1); let i = KEY.length - 1; while (i && KEY[i][0] > u) i--; const d = z + .77, u0 = KEY[i][0], u1 = i + 1 < KEY.length ? KEY[i + 1][0] : 1, k = (u - u0) / (u1 - u0), e = k * k * (3 - 2 * k); kf(_a, i, z, d); if (i + 1 < KEY.length) kf(_b, i + 1, z, d); else POSE.sit(_b, t, z); for (let j = 0; j < N; j++) o[j] = _a[j] + (_b[j] - _a[j]) * e; if (u < .3) { o[1] += .03 * S(t * 5) } return o;
}
const _one = new THREE.Vector3(1, 1, 1);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), E = new THREE.Euler();
const _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _q0 = Q(), _q1 = Q(), _t = V(), _d = V(), _p = V(), _el = V(), _en = V(), _ax = V(), _ah = V();
const fr = (a, b, out) => { _y.copy(a).normalize(); _x.crossVectors(_y, b).normalize(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)) };
const rot = (q, x, y, z) => q.setFromEuler(E.set(x, y, z, 'YXZ'));
export class Person {
  constructor(folk, type, look = {}) { this.f = folk; this.type = type; this.K = folk.kinds[type]; this.o = new Float32Array(N); this.has = false; this.root = new THREE.Matrix4(); this.on = false; this.vest = 0; this.wet = 1; this.t = Math.random() * 9; this.c1 = new THREE.Color(look.c1 || '#ff5a3c'); this.c2 = new THREE.Color(look.c2 || '#1d3f8a'); this.G = {}; this.P = {}; for (const b of this.K.bones) { this.G[b] = Q(); this.P[b] = V() } this.look = 0; this.head = V() }
  // moves towards a pose; k = how quickly (big = at once)
  to(pose, dt, k = 7) { const o = this.o; if (pose.grow) { const g = this.K.J.hips.y / .86; pose[1] *= g; pose[8] *= g; pose[11] *= g; pose.grow = 0 } if (!this.has) { o.set(pose); this.has = true; return } const e = 1 - Math.exp(-k * dt); for (let i = 0; i < N; i++) o[i] += (pose[i] - o[i]) * e }
  // puts the person in a new frame (sea, ski, raft) without a jump: the joints keep their place in the world and flow on
  place(key, x, y, z, q, dt, k = 9) {
    if (!this.rq) { this.rq = q.clone(); this.rp = V(x, y, z) } else if (this.key !== key && this.has) { const o = this.o, i = _q1.copy(this.rq).invert(); for (const j of [0, 7, 10, 13, 16]) { _t.set(o[j], o[j + 1], o[j + 2]).applyQuaternion(this.rq).add(this.rp); _t.x -= x; _t.y -= y; _t.z -= z; _t.applyQuaternion(i); o[j] = _t.x; o[j + 1] = _t.y; o[j + 2] = _t.z } this.calm = 0 }
    this.key = key; this.calm = Math.min(1, (this.calm == null ? 1 : this.calm) + dt * 2.2); this.rp.set(x, y, z); this.rq.slerp(q, 1 - Math.exp(-k * (1 + 9 * (this.calm >= 1 ? 1 : 0)) * dt)); this.root.compose(this.rp, this.rq, _one); this.on = true;
  }
  solve(row, dst) {
    const { o, G, P } = this, J = this.K.J; P.hips.set(o[0], o[1], o[2]); const tilt = o[3], bend = o[4], tw = o[5], sd = o[6];
    rot(G.hips, tilt + bend * .2, tw * .3, sd * .5); const ch = b => { const p = PAR[b]; P[b].subVectors(J[b], J[p]).applyQuaternion(G[p]).add(P[p]) };
    ch('spine'); rot(G.spine, tilt + bend * .6, tw * .65, sd * .8); ch('chest'); rot(G.chest, tilt + bend, tw, sd); const hn = o[19], ht = o[20] + this.look; ch('neck'); rot(G.neck, (tilt + bend) * .75 + hn * .45, tw * .6 + ht * .4, sd * .6); ch('head'); rot(G.head, (tilt + bend) * .45 + hn, tw * .3 + ht, sd * .3);
    for (const s of 'LR') { ch('eye' + s); G['eye' + s].copy(G.head); ch('cla' + s); G['cla' + s].copy(G.chest) }
    this.limb('armL', 'foreL', 'handL', o, 7, _p.set(.9, o[22], -.45), _d.set(.35, -.3, -1)); this.limb('armR', 'foreR', 'handR', o, 10, _p.set(-.9, o[22], -.45), _d.set(-.35, -.3, -1));
    this.limb('thighL', 'shinL', 'footL', o, 13, _p.set(o[21], .5, 1), _d.set(0, 0, 1)); this.limb('thighR', 'shinR', 'footR', o, 16, _p.set(-o[21], .5, 1), _d.set(0, 0, 1));
    for (const s of 'LR') { _q0.copy(G['shin' + s]); G['foot' + s].identity().slerp(_q0, cl(o[23], 0, 1)); if (o[23] > 0) G['foot' + s].multiply(_q1.setFromAxisAngle(_ax.set(1, 0, 0), o[23] * .7)) }
    const B = this.K.bones; for (let i = 0; i < B.length; i++) { const b = B[i]; _t.copy(J[b]).applyQuaternion(G[b]); _m.makeRotationFromQuaternion(G[b]); _m.setPosition(P[b].x - _t.x, P[b].y - _t.y, P[b].z - _t.z); _m.premultiply(this.root); const e = _m.elements, q = (row * 63 + i * 3) * 4; for (let r = 0; r < 3; r++) { dst[q + r * 4] = e[r]; dst[q + r * 4 + 1] = e[4 + r]; dst[q + r * 4 + 2] = e[8 + r]; dst[q + r * 4 + 3] = e[12 + r] } }
    this.head.copy(P.head).applyMatrix4(this.root);
  }
  limb(a, f, h, o, i, pole, rp) {
    const J = this.K.J, G = this.G, P = this.P, p = PAR[a]; P[a].subVectors(J[a], J[p]).applyQuaternion(G[p]).add(P[p]); const A = P[a], la = J[f].distanceTo(J[a]), lf = J[h].distanceTo(J[f]), d = _t.set(o[i] - A.x, o[i + 1] - A.y, o[i + 2] - A.z), D = Math.max(1e-3, d.length()), D2 = cl(D, Math.abs(la - lf) + .04, la + lf - .004); d.divideScalar(D); if (a[0] === 't') pole.applyQuaternion(G.hips); else pole.applyQuaternion(G.chest);
    const c = cl((la * la + D2 * D2 - lf * lf) / (2 * la * D2), -1, 1); pole.addScaledVector(d, -pole.dot(d)); if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1); pole.normalize(); _el.copy(d).multiplyScalar(c * la).addScaledVector(pole, Math.sqrt(1 - c * c) * la); _en.copy(d).multiplyScalar(D2);
    _ax.subVectors(J[f], J[a]); fr(_ax, rp, _q0).invert(); fr(_el, pole, G[a]).multiply(_q0); P[f].addVectors(A, _el); _ax.subVectors(J[h], J[f]); fr(_ax, rp, _q0).invert(); _ah.subVectors(_en, _el); fr(_ah, pole, G[f]).multiply(_q0); P[h].addVectors(A, _en); G[h].copy(G[f]);
  }
}
const VS = `attribute vec4 bi, bw, iA; attribute float pt; attribute vec3 iC1, iC2; uniform highp sampler2D bT; varying vec4 vI; varying vec3 vC1, vC2, vO; varying float vPt;
mat4 bM(float b){ int x = int(b) * 3, y = int(iA.x); vec4 a = texelFetch(bT, ivec2(x, y), 0), c = texelFetch(bT, ivec2(x + 1, y), 0), d = texelFetch(bT, ivec2(x + 2, y), 0); return transpose(mat4(a, c, d, vec4(0., 0., 0., 1.))); }
mat4 skinM(){ return bM(bi.x) * bw.x + bM(bi.y) * bw.y + bM(bi.z) * bw.z + bM(bi.w) * bw.w; }`;
const HIDE = 'if (pt > 1.5 && iA.y < .5) transformed = vec3(0., -9999., 0.);';
export class Folk {
  static async make(scene, max, { quality = 2, types = FOLK } = {}) { const k = {}; await Promise.all(types.map(async t => { k[t] = await load(t) })); return new Folk(scene, max, k, quality) }
  constructor(scene, max, kinds, quality) {
    this.kinds = kinds; this.max = max; this.list = []; this.d = new Float32Array(63 * max * 4); this.tex = new THREE.DataTexture(this.d, 63, max, THREE.RGBAFormat, THREE.FloatType); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.near = [14, 26, 38][quality]; this.sets = []; const u = this.u = { bT: { value: this.tex } };
    for (const t in kinds) for (const l of [0, 1]) {
      const g = new THREE.BufferGeometry(), s = kinds[t].geo[l]; for (const n in s.attributes) g.setAttribute(n, s.attributes[n]); g.setIndex(s.index); g.boundingSphere = s.boundingSphere; const A = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a }, iA = A('iA', 4), c1 = A('iC1', 3), c2 = A('iC2', 3);
      const m = mat(new THREE.MeshStandardMaterial({ map: kinds[t].map, roughness: .5, envMapIntensity: 1 }), sh => {
        Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VS).replace('#include <beginnormal_vertex>', 'mat4 sM = skinM(); vec3 objectNormal = mat3(sM) * normal; vI = iA; vC1 = iC1; vC2 = iC2; vPt = pt; vO = position;').replace('#include <begin_vertex>', 'vec3 transformed = (sM * vec4(position, 1.)).xyz; ' + HIDE);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vI; varying vec3 vC1, vC2, vO; varying float vPt; float skK;').replace('#include <map_fragment>', `vec4 tx = texture2D(map, vMapUv); vec3 a = tx.rgb; float ro = .38; skK = 1.; if (vPt > 1.5) { skK = 0.; ro = .72; float ax = abs(vO.x); a = vec3(.95, .17, .012); float y = vO.y; a = mix(a, vec3(.015), smoothstep(.004, .001, abs(ax)) * step(0., vO.z)); a = mix(a, vec3(.02, .022, .026), smoothstep(.015, .012, abs(y - 1.04)) + smoothstep(.015, .012, abs(y - 1.17))); a = mix(a, vec3(.80, .82, .80), smoothstep(.016, .013, abs(y - 1.27)) * step(.05, ax)); }
          else if (vPt > .5) { skK = 0.; ro = .30; } else if (tx.a < .5) { a *= vC2 * 1.15; ro = .5; skK = 0.; } else if (tx.a < .84) { a *= vC1 * 1.15; ro = .46; skK = 0.; } diffuseColor.rgb = a;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(ro + .28, ro, vI.z);').replace('#include <opaque_fragment>', 'float rm = pow(1. - saturate(dot(normalize(vViewPosition), normal)), 3.); outgoingLight += diffuseColor.rgb * vec3(1.15, .75, .6) * skK * (rm * .9 + .10) * reflectedLight.indirectDiffuse;\n#include <opaque_fragment>');
      }, 'folk'); const o = new THREE.InstancedMesh(g, m, max); for (let i = 0; i < max; i++) o.setMatrixAt(i, _m.identity()); o.frustumCulled = false; o.count = 0; o.castShadow = o.receiveShadow = true;
      const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VS).replace('#include <begin_vertex>', 'vec3 transformed = (skinM() * vec4(position, 1.)).xyz; ' + HIDE) }; d.customProgramCacheKey = () => 'folkd'; o.customDepthMaterial = d; scene.add(o); this.sets.push({ t, l, o, iA, c1, c2, d });
    }
  }
  add(type, look) { const p = new Person(this, type, look); this.list.push(p); return p }
  draw(eye) {
    let row = 0; for (const s of this.sets) s.o.count = 0; for (const p of this.list) { if (!p.on || !p.has || row >= this.max) continue; p.solve(row, this.d); const far = p.head.distanceTo(eye) > this.near ? 1 : 0, s = this.sets.find(q => q.t === p.type && q.l === far), i = s.o.count++; s.iA.setXYZW(i, row, p.vest, p.wet, 1); s.c1.setXYZ(i, p.c1.r, p.c1.g, p.c1.b); s.c2.setXYZ(i, p.c2.r, p.c2.g, p.c2.b); row++ } for (const s of this.sets) { s.o.visible = s.o.count > 0; if (s.o.count) s.iA.needsUpdate = s.c1.needsUpdate = s.c2.needsUpdate = true } this.tex.needsUpdate = true;
  }
  free() { this.tex.dispose(); for (const s of this.sets) { s.o.removeFromParent(); s.o.geometry.dispose(); s.o.material.dispose(); s.d.dispose(); s.o.dispose() } }
}
