// The dinosaurs: shape, hide and movement. Legs are solved from where the feet should be, so feet stay planted.
import * as THREE from 'three';
import { mat, tex, AIR } from './gfx.js?v=2';
import { loadBin } from './geo.js?v=2';

const PI = Math.PI, clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) };
export const wrap = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI };

// One number set per pose. dy: body drop, pp: hips pitch, sp: spine bend, nk: neck, hd: head, fz/rz: feet forward, ff/rf: how folded the lower legs are,
// jw: mouth, tl: tail lift, ar: arms forward
const Z = { dy: 0, pp: 0, sp: 0, nk: 0, hd: 0, fz: 0, rz: 0, ff: 0, rf: 0, jw: 0, tl: 0, ar: 0 }, P = o => ({ ...Z, ...o });
// jaw0 shuts the mouth the model was made with open. heavy: how much the ground shakes. lens in metres and metres a second.
export const KINDS = {
  rex: { bin: 'rex', biped: 1, jaw0: -.56, walk: 1.9, run: 8.6, strideW: 3.3, strideR: 6.2, lift: .42, wag: .16, heavy: 1, sc: 2.2, bump: 1.1, wet: .62, poses: {
    stand: P({ nk: .06 }), walk: P({ nk: .05 }), run: P({ nk: .1, pp: .07, jw: .12, tl: -.05 }), alert: P({ nk: -.2, tl: .06 }), sniff: P({ pp: .26, nk: .42, hd: -.1, dy: .35, jw: .06, tl: .12 }), eat: P({ pp: .4, nk: .5, hd: .25, dy: .6, jw: .3 }),
    roar: P({ pp: -.1, nk: -.26, hd: -.15, jw: .86, dy: .1, tl: -.1 }), bite: P({ pp: .2, nk: .3, jw: .8, dy: .25 }), snap: P({ pp: .24, nk: .36, jw: .05, dy: .3 }), sleep: P({ dy: 1.75, pp: .02, nk: .34, hd: .1, rz: .5, tl: -.1 }) } },
  carno: { bin: 'carno', biped: 1, jaw0: -.60, walk: 1.8, run: 10.5, strideW: 2.8, strideR: 5.8, lift: .36, wag: .2, heavy: .55, sc: 3, bump: .8, wet: .6, poses: {
    stand: P({}), walk: P({ nk: .06 }), run: P({ nk: .14, pp: .1, jw: .1, tl: .04 }), alert: P({ nk: -.16 }), sniff: P({ pp: .24, nk: .4, dy: .25 }), roar: P({ pp: -.12, nk: -.2, jw: .72 }), bite: P({ pp: .22, nk: .1, jw: .7, dy: .15 }), snap: P({ pp: .3, nk: .3, dy: .2 }), ram: P({ pp: .22, nk: .5, hd: .5, dy: .22 }) } },
  raptor: { bin: 'raptor', biped: 1, jaw0: -.24, walk: 1.3, run: 8.2, strideW: 1.7, strideR: 4, lift: .24, wag: .3, sc: 7, bump: .8, wet: .6, poses: {
    stand: P({ nk: .1 }), walk: P({ nk: .28, pp: .05 }), run: P({ nk: .5, pp: .12, hd: .12, tl: .1, ar: .2 }), alert: P({ nk: -.1, tl: .2 }), stalk: P({ dy: .3, pp: .1, nk: .75, tl: .12, ar: .1 }), sniff: P({ pp: .5, nk: .8, dy: .28, tl: .2 }), roar: P({ pp: -.16, nk: .1, jw: .6, tl: .25, ar: -.4 }), crouch: P({ dy: .42, pp: -.1, nk: .5, jw: .2, tl: .3 }), leap: P({ pp: -.4, nk: .4, jw: .6, fz: .8, rz: .75, rf: -.7, ar: -.9, tl: .5 }), bite: P({ pp: .3, nk: .5, jw: .6, dy: .1 }) } },
  galli: { bin: 'galli', biped: 1, jaw0: -.52, walk: 1.4, run: 12, strideW: 1.7, strideR: 4.6, lift: .3, wag: .2, sc: 9, bump: .5, wet: .75, poses: {
    stand: P({}), walk: P({ nk: .05 }), run: P({ nk: .35, pp: .05 }), alert: P({ nk: -.2 }), graze: P({ pp: .5, nk: 1.15, hd: .1, dy: .3 }), roar: P({ nk: -.2, jw: .4 }) } },
  para: { bin: 'para', biped: 1, jaw0: -.16, walk: 1.5, run: 8.5, strideW: 2.8, strideR: 5.4, lift: .32, wag: .16, heavy: .35, sc: 3.4, bump: .9, wet: .66, poses: {
    stand: P({}), walk: P({ nk: .06 }), run: P({ nk: .05, pp: .06, tl: .05 }), alert: P({ nk: -.25, pp: -.15 }), graze: P({ pp: .36, nk: .75, hd: .15, dy: .5, ar: .4 }), roar: P({ nk: -.35, jw: .3, pp: -.1 }) } },
  trike: { bin: 'trike', jaw0: 0, walk: 1.2, run: 8.4, strideW: 2.3, strideR: 4.4, lift: .24, wag: .2, heavy: .5, sc: 3, bump: 1.2, wet: .7, trot: 1, poses: {
    stand: P({}), walk: P({ nk: .05 }), run: P({ nk: .3, hd: .1 }), alert: P({ nk: -.12 }), graze: P({ nk: .42, hd: .1, pp: .05, dy: .06 }), paw: P({ nk: .5, hd: .05, dy: .1, pp: .06 }), roar: P({ nk: -.25, jw: .3 }) } },
  stego: { bin: 'stego', jaw0: 0, walk: 1, run: 4, strideW: 1.9, strideR: 2.6, lift: .2, wag: .3, heavy: .4, sc: 3, bump: 1.1, wet: .7, trot: 1, poses: {
    stand: P({}), walk: P({}), run: P({}), alert: P({ nk: -.15 }), graze: P({ nk: .3, hd: .05 }), roar: P({ nk: -.2, jw: .3 }), swing: P({ pp: .06, nk: -.1 }) } },
  bronto: { bin: 'bronto', paint: 1, jaw0: 0, walk: 1.5, run: 3, strideW: 4.6, strideR: 5.6, lift: .55, wag: .14, heavy: .9, sc: 1.5, bump: 1.3, wet: .75, trot: 1, big: 1, poses: {
    stand: P({}), walk: P({}), run: P({}), alert: P({ nk: -.2 }), graze: P({ nk: -.35, hd: .2 }), low: P({ nk: 1.1, hd: -.2 }), roar: P({ nk: -.2, jw: .3 }) } },
  ptera: { bin: 'ptera', wing: 1, jaw0: -.3, walk: 1, run: 14, strideW: 1, strideR: 1, lift: 0, wag: 0, sc: 5, bump: .6, wet: .6, poses: { stand: P({}), run: P({}), roar: P({ jw: .55 }), swoop: P({ jw: .4 }) } },
};
for (const k in KINDS) KINDS[k].name = k;

const mats = {};
let scaleN; // pebbled hide, laid on from three sides so that it has no seams
export async function hide(K) {
  if (mats[K.bin]) return mats[K.bin];
  return mats[K.bin] = (async () => {
    scaleN = scaleN || tex('scales-n'); const [map, nm, sc] = await Promise.all([K.paint ? null : tex(K.bin, { flipY: false }), K.paint ? null : tex(K.bin + '-n', { flipY: false }), scaleN]);
    const o = { roughness: K.wet, metalness: 0, envMapIntensity: .8 }; if (map) { map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping; o.map = map } else o.vertexColors = true; if (nm) { o.normalMap = nm; o.normalScale = new THREE.Vector2(1, 1) }
    const u = { scT: { value: sc }, scK: { value: new THREE.Vector2(K.sc * .42, K.bump) }, shine: shine }, m = mat(new THREE.MeshStandardMaterial(o), s => {
      Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fur; varying float vEye; varying vec3 vP, vPn; varying vec3 vTx, vTy, vTz;').replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\nvP = position; vPn = normal; vEye = fur / .12;\n#ifdef USE_SKINNING\nvTx = normalMatrix * mat3(skinMatrix) * vec3(1., 0., 0.); vTy = normalMatrix * mat3(skinMatrix) * vec3(0., 1., 0.); vTz = normalMatrix * mat3(skinMatrix) * vec3(0., 0., 1.);\n#else\nvTx = normalMatrix[0]; vTy = normalMatrix[1]; vTz = normalMatrix[2];\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEye; varying vec3 vP, vPn, vTx, vTy, vTz; uniform sampler2D scT; uniform vec2 scK; uniform float shine; vec3 dN; float cav;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          { vec3 w = pow(abs(normalize(vPn)), vec3(4.)); w /= w.x + w.y + w.z; vec3 q = vP * scK.x; float fade = smoothstep(26., 7., length(vViewPosition)) * step(vEye, .5);
            vec4 a = texture2D(scT, q.zy), b = texture2D(scT, q.xz), c = texture2D(scT, q.xy); vec4 a2 = texture2D(scT, q.zy * .31 + .2), b2 = texture2D(scT, q.xz * .31 + .2), c2 = texture2D(scT, q.xy * .31 + .2);
            vec2 na = a.xy + a2.xy - 1., nb = b.xy + b2.xy - 1., nc = c.xy + c2.xy - 1.; dN = (vec3(0., na.y, na.x) * w.x + vec3(nb.x, 0., nb.y) * w.y + vec3(nc.x, nc.y, 0.) * w.z) * fade; cav = mix(1., (a.b * w.x + b.b * w.y + c.b * w.z) * .7 + .3 * (a2.b * w.x + b2.b * w.y + c2.b * w.z) , fade); diffuseColor.rgb *= .5 + .72 * cav; diffuseColor.rgb *= 1. - .28 * uWet * step(vEye, .5); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vEye > .5 ? .08 : clamp(roughness + (1. - cav) * .35 - .28 * uWet, .2, 1.);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (vTx * dN.x + vTy * dN.y + vTz * dN.z) * scK.y);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vEye > .5) totalEmissiveRadiance += diffuseColor.rgb * .05 + shine * vec3(1., .62, .18) * (diffuseColor.r + .15) * 2.2;')
        .replace('/*extra light*/', `{ float e = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 3.); reflectedLight.directDiffuse += diffuseColor.rgb * sunC * e * (.08 + .5 * pow(max(dot(-normalize(vViewPosition), sunV), 0.), 2.)) * directShade; }`).replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nfloat directShade = clamp(dot(reflectedLight.directDiffuse, vec3(.4)) * 6., 0., 1.);');
    }, 'hide' + (K.paint ? 'p' : '')); return m;
  })();
}
export const shine = { value: 0 }; // eyes that throw your light back at night

const _p = new THREE.Vector3(), _q = new THREE.Vector3();
export async function makeBeast(kind) { const K = KINDS[kind], [H, C] = await Promise.all([loadBin(K.bin), hide(K)]); return new Beast(kind, K, H, C) }

export class Beast {
  constructor(kind, K, H, C) {
    this.kind = kind; this.K = K; this.H = H; this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; this.size = 1;
    this.b = {}; this.bones = H.bones.map((n, i) => { const b = new THREE.Bone(), p = H.parents[i], j = H.J[i], q = p < 0 ? [0, 0, 0] : H.J[p]; b.position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); b.rotation.order = 'YXZ'; b.userData.r = b.position.clone(); this.b[n] = b; return b });
    this.J = Object.fromEntries(H.bones.map((n, i) => [n, H.J[i]])); this.par = Object.fromEntries(H.bones.map((n, i) => [n, H.parents[i] < 0 ? null : H.bones[H.parents[i]]]));
    this.root = new THREE.Group(); this.g.add(this.root); H.bones.forEach((n, i) => { H.parents[i] < 0 ? this.root.add(this.bones[i]) : this.bones[H.parents[i]].add(this.bones[i]) });
    this.sk = new THREE.Skeleton(this.bones, H.J.map(j => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2]))); const s = this.m = new THREE.SkinnedMesh(H.geo[0], C); s.bind(this.sk, new THREE.Matrix4()); s.bindMode = 'detached'; s.frustumCulled = false; s.updateMatrixWorld = function (f) { THREE.Mesh.prototype.updateMatrixWorld.call(this, f) }; s.matrixAutoUpdate = false; s.castShadow = s.receiveShadow = true;
    this.pos = this.g.position; this.yaw = 0; this.speed = 0; this.pose = 'stand'; this.c = { ...K.poses.stand }; this.ph = Math.random(); this.t = Math.random() * 50; this.turn = 0; this.lx = this.ly = 0; this.look = null; this.run = 0; this.slope = 0; this.rate = 4; this.lod = 0; this.tw = Math.random() * 9; this.air = 0; this.lean = 0; this.vis = true; this.nerv = 0; this.step1 = [0, 0, 0, 0]; this.om = 0; this.sl = .3; this.onStep = null; this.flap = 0; this.glide = 0; this.tsw = 0;
    const L = ['uaL', 'faL', 'h1L', 'h2L'], R = ['feL', 'tiL', 'mtL', 'ftL'], sd = (n, s) => n.map(x => x.slice(0, -1) + s); this.legs = K.wing ? [] : K.biped ? [[R, 'L', 0, 0], [R, 'R', .5, 0]].map(([n, s, ph, f]) => this.leg(sd(n, s), ph, f, s === 'L' ? 1 : -1)) : [[R, 'L', 0, 0], [L, 'L', .25, 1], [R, 'R', .5, 0], [L, 'R', .75, 1]].map(([n, s, ph, f]) => this.leg(sd(n, s), ph, f, s === 'L' ? 1 : -1));
    this.hw = this.legs.length ? Math.abs(this.legs[0].x) : 1; const zs = this.legs.map(l => this.J[l.n[3]][2]); this.hip = zs.length ? zs.reduce((a, b) => a + b, 0) / zs.length : 0; this.nose = H.geo[0].boundingBox.max.z;
    this.nt = 0; while (this.b['t' + (this.nt + 1)]) this.nt++;
  }
  addTo(s) { s.add(this.g, this.m); this.s = s; return this }
  remove() { this.s && this.s.remove(this.g, this.m) }
  show(v) { this.vis = this.g.visible = this.m.visible = v }
  leg(n, ph, front, side) {
    const J = this.J, v = (a, b) => [J[b][1] - J[a][1], J[b][2] - J[a][2]], a = v(n[0], n[1]), b = v(n[1], n[2]), c = v(n[2], n[3]), w = v(n[0], n[2]);
    return { x: J[n[3]][0], k: 1, n, ph, front, side, i: n[0][0] === 'f' ? (side > 0 ? 0 : 1) : (side > 0 ? 2 : 3), L1: Math.hypot(...a), L2: Math.hypot(...b), a1: Math.atan2(a[1], a[0]), a2: Math.atan2(b[1], b[0]), c, toe: [J[n[3]][1], J[n[3]][2]], s: Math.sign(wrap(Math.atan2(a[1], a[0]) - Math.atan2(w[1], w[0]))) || 1, up: front ? 'cl' + n[0].slice(-1) : 'c1' };
  }
  // where a joint is, in the animal's own side view, after the spine has bent
  fk(name) { const p = this.par[name], b = this.b[name].position; if (!p) return [b.y, b.z, 0]; const q = this.S[p] || (this.S[p] = this.fk2(p)); const c = Math.cos(q[2]), s = Math.sin(q[2]); return [q[0] + b.y * c - b.z * s, q[1] + b.y * s + b.z * c, q[2]] }
  fk2(p) { const f = this.fk(p); f[2] += this.b[p].rotation.x; return f }
  update(dt, cam, tan) {
    const K = this.K, B = this.b, C = this.c, t = this.t += dt, T = K.poses[this.pose] || K.poses.stand, e = 1 - Math.exp(-dt * this.rate); for (const k in C) C[k] += (T[k] - C[k]) * e; if (K.wing) return this.fly(dt, cam, tan);
    // legs carry both the walk and the turn: a beast that turns on the spot steps round, one side forward and the other back
    if (dt > 0) { const w = this.py == null ? 0 : clamp(wrap(this.yaw - this.py) / dt, -3, 3); this.py = this.yaw; this.om += (w - this.om) * Math.min(1, dt * 10) } if (Math.abs(this.om) < .02) this.om = 0; const v = this.speed / this.size, va = Math.abs(v), vv = this.vv = Math.max(va, Math.abs(this.om) * this.hw), run = this.run += ((va > K.walk * 2.1 ? 1 : 0) - this.run) * Math.min(1, dt * 5), mv = this.mv = (this.mv || 0) + (clamp(vv / (K.walk * .4), 0, 1) - (this.mv || 0)) * Math.min(1, dt * 7); this.sl += (clamp(vv / (K.walk * .85), .28, 1) ** .7 - this.sl) * Math.min(1, dt * 3); const stride = mix(K.strideW * this.sl, K.strideR, clamp((va - K.walk) / (K.run - K.walk), 0, 1) ** .7);
    this.ph = (this.ph + vv * dt / stride) % 1; const ph = this.ph, w = 2 * PI, sn = Math.sin, br = sn(t * (1.1 + run * 4 + this.nerv * 2)), hv = K.lift;
    const bi = K.biped, bob = mv * hv * (bi ? (.16 + .22 * run) * sn(2 * w * ph + (run > .5 ? 2.4 : .9)) : .07 * sn(2 * w * ph)), sway = mv * (bi ? .11 : .04) * (1 - run * .5);
    B.c1.position.y = B.c1.userData.r.y - C.dy + bob; B.c1.position.x = mv * hv * (bi ? .22 : .1) * (1 - .6 * run) * sn(w * ph); const pit = C.pp + (bi ? mv * .03 * sn(2 * w * ph) : 0); B.c1.rotation.set(pit, sway * sn(w * ph), mv * (bi ? .055 : .035) * sn(w * ph), 'YXZ');
    const sd = clamp(-this.turn, -1.4, 1.4) * -.10, n = ['c2', 'c3', 'c4'].filter(k => B[k]); n.forEach((k, i) => B[k].rotation.set(C.sp + .006 * br, sd - sway * .5 * sn(w * ph), -mv * .02 * sn(w * ph))); const bs = 1 + .014 * br; if (B.c3) B.c3.scale.set(bs, 1, 1);
    // the head stays level and steady while the body moves under it, and follows what it is looking at
    let ty = 0, tp = 0; if (this.look) { _p.copy(this.look).sub(this.pos); const d = Math.hypot(_p.x, _p.z), hy = this.J.head[1] * this.size; ty = clamp(wrap(Math.atan2(_p.x, _p.z) - this.yaw), -1.3, 1.3); tp = clamp(-Math.atan2(_p.y - hy, Math.max(d, 3)), -.6, .75) } else { ty = .3 * sn(t * .31 + this.tw) * (1 - mv * .6) + .12 * sn(t * .83 + this.tw * 2); tp = .05 * sn(t * .43) }
    const he = 1 - Math.exp(-dt * (this.look ? 4.5 : 1.6)); this.lx += (ty - this.lx) * he; this.ly += (tp - this.ly) * he; const nk = ['n1', 'n2', 'n3'].filter(k => B[k]), long = K.big ? .3 : 1; let sum = B.c1.rotation.x, sy = B.c1.rotation.y; n.forEach(k => { sum += B[k].rotation.x; sy += B[k].rotation.y }); const lk = this.look ? .45 * this.ly : 0, still = pit - C.pp, cy = -(sy - sd * n.length) * .8;
    nk.forEach((k, i) => { const a = (C.nk + lk - still) / nk.length + (K.big ? .05 * sn(t * .4 - i) : 0); B[k].rotation.set(a, (this.lx * .66 + cy) / nk.length, 0); sum += a }); const lvl = C.jw > .3 ? C.hd - .25 * C.jw + (this.look ? this.ly * .4 : 0) : clamp(this.ly - sum * (C.nk > .3 ? .55 : 1) * long + C.hd, -1, 1); B.head.rotation.set(lvl, this.lx * .34, -this.lx * .1 + (this.tilt || 0));
    if (B.jaw) B.jaw.rotation.x = (K.jaw0 || 0) + C.jw + (this.pant ? .05 + .04 * sn(t * 7) : .012 * br) + (this.chew ? .1 * Math.max(0, sn(t * 7)) : 0) + (C.jw > .4 ? .05 * sn(t * 31) : 0);
    if (bi) for (const [s, m] of [['L', 1], ['R', -1]]) if (B['ua' + s]) { const q = mv * .16 * sn(w * ph + (m > 0 ? PI : 0)) - C.ar; B['ua' + s].rotation.set(q + .05 * sn(t * 1.3 + m), 0, 0); B['fa' + s].rotation.set(-q * .6 - .06 + .05 * sn(t * 1.7 + m * 2), 0, 0); if (B['h1' + s]) B['h1' + s].rotation.set(.12 * sn(t * 1.1 + m), 0, 0) }
    // the tail balances the hips and lags behind every turn
    this.tl = this.tl || 0; this.tl += (sd - this.tl) * Math.min(1, dt * 2.5); for (let i = 1; i <= this.nt; i++) B['t' + i].rotation.set(-(i === 1 ? C.tl - pit * .75 : C.tl * .12) + .02 * sn(t * 1.1 - i * .5) + mv * .02 * sn(2 * w * ph - i * .6), K.wag * (.28 * sn(t * (.8 + this.nerv * 2) - i * .6) * (1 - .4 * mv) + mv * .55 * sn(w * ph + PI - i * .55)) * (i === 1 ? .6 : 1) * .6 + this.tl * .9 + this.tsw / this.nt, 0);
    this.S = {}; for (const L of this.legs) this.foot(L, C, ph, run, mv, stride); this.finish(dt, cam, tan);
  }
  foot(L, C, ph, run, mv, stride) {
    const K = this.K, B = this.b, p = (ph + L.ph) % 1, duty = K.biped ? mix(.62, .42, run) : run > .5 ? .55 : .66, half = stride * duty / 2; let z = 0, y = 0, f = 0;
    if (p < duty) { const s = p / duty; z = half * (1 - 2 * s); f = ss(.62, 1, s) * .62 * (1 + run * .35); if (L.was > duty && mv > .4 && this.onStep) this.onStep(this, L) } else { const s = (p - duty) / (1 - duty); z = half * (2 * (s * s * (3 - 2 * s)) - 1); y = sinp(s) * K.lift * (1 + run * .9); f = (1 - s) * .62 + Math.sin(PI * Math.min(1, s * 1.15)) * (L.front ? .9 : .7) } L.was = p;
    { const k = this.vv > .03 ? clamp((this.speed / this.size - L.x * this.om) / this.vv, -1.2, 1.2) : L.k; L.k += (k - L.k) * .2; z *= L.k } y *= mv; f *= mv; if (this.pawT && L.front && L.side > 0) { const q = this.t * 5 % 1; z += .5 * (q < .4 ? 1 - q * 5 : -1 + (q - .4) * 3.3); y += q > .4 ? .3 * Math.sin((q - .4) / .6 * PI) : 0 } if (L.front && B[L.up]) B[L.up].rotation.set(z * -.12, 0, 0);
    const H = this.fk(L.n[0]), up = L.front, sl = Math.tan(this.slope || 0) * 0, ty = L.toe[0] + y + sl, tz = L.toe[1] + z + (up ? C.fz : C.rz), fi = f + (up ? C.ff : C.rf), c = Math.cos(fi), s = Math.sin(fi), wy = ty - (L.c[0] * c - L.c[1] * s), wz = tz - (L.c[0] * s + L.c[1] * c); let dy = wy - H[0], dz = wz - H[1], D = Math.hypot(dy, dz); const D2 = clamp(D, Math.abs(L.L1 - L.L2) * 1.02 + .01, (L.L1 + L.L2) * .998), A = Math.acos(clamp((L.L1 * L.L1 + D2 * D2 - L.L2 * L.L2) / (2 * L.L1 * D2), -1, 1)), a1 = Math.atan2(dz, dy) + L.s * A, ey = H[0] + L.L1 * Math.cos(a1), ez = H[1] + L.L1 * Math.sin(a1), a2 = Math.atan2(H[1] + dz * D2 / D - ez, H[0] + dy * D2 / D - ey), t1 = wrap(a1 - L.a1), t2 = wrap(a2 - L.a2);
    B[L.n[0]].rotation.x = wrap(t1 - H[2]); B[L.n[1]].rotation.x = wrap(t2 - t1); B[L.n[2]].rotation.x = wrap(fi - t2); B[L.n[3]].rotation.x = -fi + (y > .02 ? .55 * Math.sin(PI * clamp((p - duty) / (1 - duty), 0, 1)) * mv : 0);
  }
  // wings: flap 0..1 is how hard they beat, glide holds them out
  fly(dt, cam, tan) {
    const B = this.b, C = this.c, t = this.t, f = this.flap; this.ph += dt * (1.1 + 1.6 * f); const a = Math.sin(this.ph * 6.283), b = Math.sin(this.ph * 6.283 - .9), k = .1 + .62 * f, sw = this.glide; for (const [s, m] of [['L', 1], ['R', -1]]) { B['ua' + s].rotation.set(0, m * sw * .5, m * (a * k - .06 - .15 * f)); B['fa' + s].rotation.set(0, m * -sw * .55, m * (b * k * .7)); B['h1' + s].rotation.set(0, m * sw * .8, m * (b * k * .55 + .05)); B['h2' + s].rotation.set(0, m * sw * .3, m * b * k * .4) }
    B.c1.position.y = B.c1.userData.r.y - a * .16 * f; B.n1.rotation.x = .1 + .1 * b * f; B.head.rotation.set(-.1 + (this.look ? .3 : 0), .2 * Math.sin(t * .7), 0); if (B.jaw) B.jaw.rotation.x = this.K.jaw0 + C.jw; for (const s of 'LR') if (B['fe' + s]) B['fe' + s].rotation.x = -.1 + this.claw * .9 + .06 * Math.sin(t * 1.7); this.finish(dt, cam, tan);
  }
  finish(dt, cam, tan) {
    const g = this.g; g.scale.setScalar(this.size); g.rotation.set(this.slope + this.air, this.yaw, this.lean || 0); g.updateMatrixWorld(true); if (!cam) return; const d = _q.copy(this.pos).distanceTo(cam), z = d * tan / this.size, G = this.H.geo.length - 1, L = this.K.heavy ? [16, 46] : [9, 26], l = Math.min(G, z < L[0] ? 0 : z < L[1] ? 1 : 2); if (l !== this.lod) { this.lod = l; this.m.geometry = this.H.geo[l] }
  }
  at(name, out = new THREE.Vector3()) { return out.setFromMatrixPosition(this.b[name].matrixWorld) }
}
Beast.prototype.claw = 0;
const sinp = s => Math.sin(PI * Math.min(1, s * 1.02)) ** 1.2;
