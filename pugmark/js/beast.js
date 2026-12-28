// The animals: shape, coat and movement. Legs are solved from where the feet should be, so paws stay planted.
import * as THREE from 'three';
import { mat, tex, AIR } from './gfx.js?v=2';
import { loadBin } from './geo.js?v=2';

const PI = Math.PI, clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) };
export const wrap = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI };

// One number set per pose. dy: body drop, pp: hips pitch, sp: spine bend, nk: neck, hd: head, fz/rz: feet forward, ff/rf: how folded the lower legs are,
// jw: mouth, er: ears back, tl: tail lift, rl: roll, kt: trunk curl
const Z = { dy: 0, pp: 0, sp: 0, nk: 0, hd: 0, fz: 0, rz: 0, ff: 0, rf: 0, jw: 0, er: 0, tl: 0, kt: 0, sx: 0, up: 0 };
const P = o => ({ ...Z, ...o });
export const KINDS = {
  tiger: { bin: 'cat', map: 'tiger', half: 1, nmap: 'cat-n', size: 1, shells: 14, len: 1, fur: 15, jaw0: -.45, walk: 1.25, run: 11, strideW: 1.5, strideR: 4.4, lift: .1, wag: .22, comb: .9, poses: {
    stand: P({ nk: .12 }), walk: P({ nk: .3, dy: .02, hd: .05 }), run: P({ nk: .1, dy: .06, er: .4, tl: -.7 }), alert: P({ nk: -.18, tl: -.2 }), stalk: P({ dy: .25, nk: .42, hd: -.05, er: .25, ff: .15, rf: -.2 }),
    drink: P({ dy: .33, pp: .22, nk: .66, hd: .5, fz: .16, er: .15 }), sit: P({ dy: .53, pp: -.86, sp: .12, nk: .55, rz: .42, rf: -.85, fz: .02, tl: .75, up: 1 }), lie: P({ dy: .68, nk: -.22, fz: .33, ff: -1.25, rz: .32, rf: -1.05, tl: .45 }),
    roar: P({ nk: -.42, jw: .62, er: .6, dy: .03 }), yawn: P({ dy: .68, nk: -.5, fz: .33, ff: -1.25, rz: .32, rf: -1.05, tl: .45, jw: .75, er: .5 }), leap: P({ dy: -.4, pp: -.28, fz: .55, rz: -.55, ff: .7, rf: .7, nk: .05, tl: -1, jw: .3 }), maul: P({ dy: .27, pp: -.1, nk: .5, hd: .42, jw: .5, er: .8, fz: .22, tl: -.4 }), scratch: P({ dy: .02, pp: -.95, sp: -.1, nk: .5, up: 2 }) } },
  leopard: { bin: 'cat', map: 'leopard', half: 1, nmap: 'cat-n', size: .74, shells: 12, len: .8, fur: 15, jaw0: -.45, walk: 1.05, run: 11, strideW: 1.5, strideR: 4.4, lift: .1, wag: .26, comb: .9 },
  cub: { bin: 'cat', map: 'tiger', half: 1, nmap: 'cat-n', size: .42, shells: 14, len: 1.9, fur: 11, jaw0: -.45, walk: .7, run: 5, strideW: 1.35, strideR: 3, lift: .13, wag: .3, comb: .5, young: 1 },
  stag: { bin: 'stag', map: 'chital', size: 1, shells: 8, len: .5, fur: 14, walk: 1, run: 11, strideW: 1.35, strideR: 4.2, lift: .13, wag: .5, comb: 1, poses: {
    stand: P({}), walk: P({ nk: .12 }), run: P({ nk: .02, tl: -1.1, dy: .03 }), alert: P({ nk: -.1, tl: -.5 }), graze: P({ dy: .05, pp: .1, sp: .05, nk: 2.2, hd: -.6, fz: .16 }), drink: P({ dy: .08, pp: .13, sp: .05, nk: 2.3, hd: -.55, fz: .2 }), leap: P({ dy: -.35, pp: -.2, fz: .3, rz: -.4, ff: 1.5, rf: 1.1, tl: -1.2 }), call: P({ nk: -.25, jw: .25, tl: -.9 }) } },
  doe: { bin: 'doe', map: 'chital', size: .9, like: 'stag' }, fawn: { bin: 'doe', map: 'chital', size: .56, like: 'stag', young: 1 }, sambar: { bin: 'stag', map: 'sambar', size: 1.42, like: 'stag', walk: 1.1, len: .9, fur: 200 },
  eleph: { bin: 'eleph', map: 'eleph', size: 1, shells: 0, walk: 1.2, run: 6, strideW: 2.3, strideR: 3.8, lift: .16, wag: .35, trot: 1, poses: {
    stand: P({ kt: .3 }), walk: P({ nk: .06, kt: .3 }), run: P({ nk: -.1, er: 1, kt: -.5 }), alert: P({ nk: -.12, er: 1, kt: -.25 }), graze: P({ nk: .1, kt: 1.1 }), drink: P({ nk: .12, kt: 1.25 }), roar: P({ nk: -.3, er: 1.1, kt: -1.3, jw: .35 }) } },
  calf: { bin: 'eleph', map: 'eleph', size: .47, like: 'eleph', young: 1 },
  boar: { bin: 'boar', map: 'boar', size: 1, shells: 8, len: .8, fur: 9, walk: 1, run: 8, strideW: 1.1, strideR: 2.8, lift: .09, wag: .5, comb: 1.2, poses: { stand: P({}), walk: P({ nk: .1 }), run: P({ tl: -.9 }), alert: P({ nk: -.14 }), graze: P({ nk: .42, hd: .1, dy: .03 }), drink: P({ nk: .45, dy: .05 }) } },
  bear: { bin: 'bear', map: 'bear', size: 1, shells: 14, len: 1.15, fur: 11, walk: 1, run: 6, strideW: 1.2, strideR: 2.6, lift: .1, wag: 0, comb: 1.4, biped: 1, poses: { stand: P({}), walk: P({}), alert: P({}), graze: P({}) } },
  croc: { bin: 'croc', map: 'croc', size: 1, shells: 0, walk: .5, run: 2.5, strideW: 1.2, strideR: 1.4, lift: .05, wag: .15, flat: 1, poses: { stand: P({}), alert: P({ jw: .05 }), yawn: P({ jw: .55, nk: -.12 }) } },
  monkey: { bin: 'monkey', map: 'monkey', size: 1, shells: 8, len: .7, fur: 13, walk: 1, run: 3, strideW: 1, strideR: 1, lift: 0, wag: .3, flat: 1, comb: 1, poses: { stand: P({}), alert: P({ nk: -.15 }) } },
};
for (const k in KINDS) { const q = KINDS[k]; if (q.like) Object.assign(q, { ...KINDS[q.like], ...q }); if (q.bin === 'cat' && !q.poses) q.poses = KINDS.tiger.poses }

let furT; const furTex = () => { if (furT) return furT; const n = 256, d = new Uint8Array(n * n * 4); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n * n; i++) { d[i * 4] = 40 + r() * 215; d[i * 4 + 1] = r() * 255; d[i * 4 + 2] = r() * 255; d[i * 4 + 3] = 255 } furT = new THREE.DataTexture(d, n, n); furT.wrapS = furT.wrapT = THREE.RepeatWrapping; furT.magFilter = THREE.LinearFilter; furT.minFilter = THREE.LinearMipmapLinearFilter; furT.generateMipmaps = true; furT.needsUpdate = true; return furT };

const mats = {};
async function coat(K) {
  const key = K.map + K.shells + '_' + K.fur + '_' + K.len; if (mats[key]) return mats[key];
  return mats[key] = (async () => {
    const [map, nm] = await Promise.all([tex(K.map, { flipY: false }), K.nmap ? tex(K.nmap, { flipY: false }) : null]);
    const o = { map, roughness: K.bin === 'eleph' ? .86 : K.bin === 'croc' ? .55 : .8, metalness: 0, envMapIntensity: .75 }, u = { furT: { value: furTex() }, fK: { value: new THREE.Vector4(K.fur, K.shells, K.len, K.comb || 0) }, wet: { value: 0 } };
    if (nm) { nm.repeat.set(2, 1); o.normalMap = nm; o.normalScale = new THREE.Vector2(.8, .8) }
    // light skims the edge of a coat, and glows through it from behind
    const rim = s => { s.fragmentShader = s.fragmentShader.replace('/*extra light*/', `{ float e = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 3.); reflectedLight.directDiffuse += diffuseColor.rgb * sunC * e * (.10 + .5 * pow(max(dot(-normalize(vViewPosition), sunV), 0.), 2.)) * directShade; }`).replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nfloat directShade = clamp(dot(reflectedLight.directDiffuse, vec3(.4)) * 6., 0., 1.);') };
    const skin = mat(new THREE.MeshStandardMaterial(o), rim, 'skin');
    let fur = null;
    if (K.shells) fur = mat(new THREE.MeshStandardMaterial({ ...o, normalMap: null, alphaToCoverage: true }), s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fur; uniform vec4 fK; varying float vL; varying vec2 vF; varying float vFl;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vL = (float(gl_InstanceID) + 1.) / fK.y; vF = uv * fK.x; vFl = fur; vec3 cb = vec3(0., -.55, -1.) * fK.w; cb -= normal * dot(cb, normal);
          transformed += (normal * (1. - .35 * vL * fK.w) + cb * vL * .8) * fur * fK.z * vL;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D furT; varying float vL; varying vec2 vF; varying float vFl;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          { if (vFl < .0015) discard; vec4 f = texture2D(furT, vF); float h = f.r * (.75 + .5 * texture2D(furT, vF * .13).g); float a = (h - vL * .92) / max(fwidth(h) * .8, .06) + .5; if (a < .3) discard; diffuseColor.a = clamp(a, 0., 1.);
            diffuseColor.rgb *= mix(.5, 1.18, vL) * (.86 + .28 * f.g); }`)
        .replace('#include <opaque_fragment>', 'float kA = diffuseColor.a;\n#include <opaque_fragment>\ngl_FragColor.a = kA;');
      rim(s);
    }, 'fur');
    return { skin, fur, u };
  })();
}

const eyeG = new THREE.SphereGeometry(1, 20, 14);
const eyeMat = (iris, slit) => mat(new THREE.MeshStandardMaterial({ roughness: .06, envMapIntensity: 1.6, color: '#fff' }), s => {
  s.uniforms.shine = eyeMat.shine; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; uniform float shine;').replace('#include <map_fragment>', `float rr = length(vO.xy) ; float iris = smoothstep(.95, .85, rr), pu = smoothstep(${slit}, ${slit} - .05, rr); vec3 ic = ${iris} * (1.1 - .75 * smoothstep(.35, .86, rr)) * (.8 + .4 * sin(atan(vO.y, vO.x) * 34.) * .25); diffuseColor.rgb = mix(vec3(.012, .009, .007), ic, iris * (1. - pu)) * (1. - .9 * smoothstep(.15, .6, vO.y));`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += shine * vec3(.55, 1., .45) * smoothstep(.8, .1, rr) * pow(max(dot(normal, normalize(vViewPosition)), 0.), 3.) * 5.;');
}, 'eye' + iris + slit);
eyeMat.shine = { value: 0 };
let catEye;

const _p = new THREE.Vector3(), _q = new THREE.Vector3();
export async function makeBeast(kind) { const K = KINDS[kind], [H, C] = await Promise.all([loadBin(K.bin), coat(K)]); return new Beast(kind, K, H, C) }

class Beast {
  constructor(kind, K, H, C) {
    this.kind = kind; this.K = K; this.H = H; this.C = C; this.g = new THREE.Group(); this.g.scale.setScalar(K.size); this.g.rotation.order = 'YXZ';
    this.b = {}; this.bones = H.bones.map((n, i) => { const b = new THREE.Bone(), p = H.parents[i], j = H.J[i], q = p < 0 ? [0, 0, 0] : H.J[p]; b.position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); b.rotation.order = 'YXZ'; b.userData.r = b.position.clone(); this.b[n] = b; return b });
    this.J = Object.fromEntries(H.bones.map((n, i) => [n, H.J[i]])); this.par = Object.fromEntries(H.bones.map((n, i) => [n, H.parents[i] < 0 ? null : H.bones[H.parents[i]]]));
    this.root = new THREE.Group(); this.g.add(this.root); H.bones.forEach((n, i) => { H.parents[i] < 0 ? this.root.add(this.bones[i]) : this.bones[H.parents[i]].add(this.bones[i]) });
    // inverse of each joint's rest place; the joints rest without rotation
    this.sk = new THREE.Skeleton(this.bones, H.J.map(j => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2])));
    const mk = (geo, m) => { const s = new THREE.SkinnedMesh(geo, m); s.bind(this.sk, new THREE.Matrix4()); s.bindMode = 'detached'; s.frustumCulled = false; s.updateMatrixWorld = function (f) { THREE.Mesh.prototype.updateMatrixWorld.call(this, f) }; this.g.add(s); return s };
    this.m = mk(H.geo[0], C.skin); this.m.castShadow = true; this.m.receiveShadow = true;
    if (C.fur) { const f = H.furG || (H.furG = H.geo.map(x => { const g = new THREE.InstancedBufferGeometry(); g.index = x.index; for (const k in x.attributes) g.setAttribute(k, x.attributes[k]); g.instanceCount = K.shells; return g })); this.f = mk(f[0], C.fur); this.f.receiveShadow = true }
    // skinned in world space: the mesh itself stays at the origin
    for (const s of [this.m, this.f]) if (s) { this.g.remove(s); s.matrixAutoUpdate = false }
    if (H.eye) { catEye = catEye || eyeMat('vec3(.62, .36, .05)', '.3'); this.eyes = [1, -1].map(s => { const e = new THREE.Mesh(eyeG, catEye), h = this.J.head; e.position.set(H.eye[0] * s - h[0], H.eye[1] - h[1], H.eye[2] - h[2]); e.scale.setScalar(.0155); e.rotation.y = s * .45; this.b.head.add(e); return e }) }
    this.pos = this.g.position; this.yaw = 0; this.speed = 0; this.pose = 'stand'; this.c = { ...K.poses.stand }; this.ph = Math.random(); this.t = Math.random() * 50; this.turn = 0; this.lx = this.ly = 0; this.look = null; this.run = 0; this.slope = 0; this.rate = 4; this.lod = 0; this.ear = [0, 0]; this.tw = 0; this.air = 0; this.vis = true; this.nerv = 0;
    const L = ['uaL', 'faL', 'h1L', 'h2L'], R = ['feL', 'tiL', 'mtL', 'ftL']; this.legs = this.J.uaL && !K.flat ? [[R, 'L', 0, 0], [L, 'L', .25, 1], [R, 'R', .5, 0], [L, 'R', .75, 1]].map(([n, s, ph, f]) => this.leg(n.map(x => x.slice(0, -1) + s), ph, f, s === 'L' ? 1 : -1)) : [];
    if (K.young) { this.b.head.scale.setScalar(1.22) }
  }
  addTo(s) { s.add(this.g, this.m); if (this.f) s.add(this.f); this.s = s; return this }
  remove() { this.s && this.s.remove(this.g, this.m, this.f || this.m) }
  show(v) { this.vis = this.g.visible = this.m.visible = v; if (this.f) this.f.visible = v }
  leg(n, ph, front, side) {
    const J = this.J, v = (a, b) => [J[b][1] - J[a][1], J[b][2] - J[a][2]], a = v(n[0], n[1]), b = v(n[1], n[2]), c = v(n[2], n[3]), w = v(n[0], n[2]);
    return { n, ph, front, side, L1: Math.hypot(...a), L2: Math.hypot(...b), a1: Math.atan2(a[1], a[0]), a2: Math.atan2(b[1], b[0]), c, toe: [J[n[3]][1], J[n[3]][2]], s: Math.sign(wrap(Math.atan2(a[1], a[0]) - Math.atan2(w[1], w[0]))) || 1, up: front ? 'cl' + n[0].slice(-1) : 'c1' };
  }
  // where a joint is, in the animal's own side view, after the spine has bent
  fk(name) { const p = this.par[name], b = this.b[name].position; if (!p) return [b.y, b.z, 0]; const q = this.S[p] || (this.S[p] = this.fk2(p)); const c = Math.cos(q[2]), s = Math.sin(q[2]); return [q[0] + b.y * c - b.z * s, q[1] + b.y * s + b.z * c, q[2]] }
  fk2(p) { const f = this.fk(p); f[2] += this.b[p].rotation.x; return f }
  update(dt, cam, tan) {
    const K = this.K, B = this.b, C = this.c, t = this.t += dt, T = K.poses[this.pose] || K.poses.stand, e = 1 - Math.exp(-dt * this.rate); for (const k in C) C[k] += (T[k] - C[k]) * e;
    const v = this.speed / K.size, run = this.run += ((v > (K.walk * 2.6) ? 1 : 0) - this.run) * Math.min(1, dt * 5), mv = clamp(v / (K.walk * .5), 0, 1), stride = mix(K.strideW, K.strideR, clamp((v - K.walk) / (K.run - K.walk), 0, 1) ** .6);
    this.ph = (this.ph + v * dt / stride) % 1; const ph = this.ph, w = 2 * PI, sn = Math.sin, br = sn(t * (1.9 + run * 6 + this.nerv * 2));
    // hips and spine
    const gal = run * (K.trot ? .15 : 1), bob = mv * (run > .5 ? .05 * sn(w * (ph + .1)) : .012 * sn(2 * w * ph)); let flex = gal * .26 * sn(w * (ph + .02));
    B.c1.position.y = B.c1.userData.r.y - C.dy + bob; B.c1.position.x = mv * .012 * sn(w * ph); B.c1.rotation.set(C.pp - gal * .1 * sn(w * (ph - .15)), mv * .05 * sn(w * ph), mv * .04 * sn(w * ph) * (1 - gal), 'YXZ');
    if (K.biped) return this.bear(dt, cam, tan, mv, br);
    const sd = clamp(-this.turn, -1.2, 1.2) * -.09, n = ['c2', 'c3', 'c4']; n.forEach((k, i) => { if (B[k]) B[k].rotation.set(C.sp - flex * (i - .6) * .7 + (i ? 0 : flex * .2), sd - mv * .02 * sn(w * ph), mv * -.02 * sn(w * ph)) });
    const bs = 1 + .012 * br; if (B.c3) B.c3.scale.set(bs, 1, 1);
    // head: follow what it is looking at
    let ty = 0, tp = 0; if (this.look) { _p.copy(this.look).sub(this.pos); const d = Math.hypot(_p.x, _p.z); ty = clamp(wrap(Math.atan2(_p.x, _p.z) - this.yaw), -1.45, 1.45); tp = clamp(-Math.atan2(_p.y - this.J.head[1] * K.size, d), -.7, .6) } else if (!this.still) { ty = .22 * sn(t * .37 + this.tw) * (1 - mv * .7); tp = .04 * sn(t * .5) }
    const he = 1 - Math.exp(-dt * (this.look ? 5 : 2)); this.lx += (ty - this.lx) * he; this.ly += (tp - this.ly) * he; const down = clamp(C.nk, 0, 1), nk = ['n1', 'n2', 'n3'].filter(k => B[k]), hp = C.nk + (this.look ? 0 : C.hd); let sum = B.c1.rotation.x; n.forEach(k => { if (B[k]) sum += B[k].rotation.x }); const nod = mv * .035 * sn(2 * w * ph + 1);
    const lk = this.look ? .35 * this.ly : 0; nk.forEach((k, i) => { const a = hp * mix(1 / nk.length, nk.length < 3 ? 1 / nk.length : [.62, .26, .12][i], ss(.7, 1.6, hp)) + lk / nk.length + nod / 2; B[k].rotation.set(a, this.lx * .62 / nk.length, 0); sum += a });
    const lvl = C.jw > .3 || down > .9 ? C.hd - (C.jw > .3 ? .3 * C.jw : 0) : clamp(this.ly - sum + C.hd * .5, -1.1, 1.1); B.head.rotation.set(lvl, this.lx * .38, -this.lx * .1 + (this.tilt || 0));
    if (B.jaw) B.jaw.rotation.x = (K.jaw0 || 0) + C.jw + (this.pant ? .1 + .04 * sn(t * 17) : 0) + (this.chew ? .07 * Math.max(0, sn(t * 9)) : 0);
    // ears flick by themselves
    for (const [i, s] of [[0, 'L'], [1, 'R']]) if (B['ear' + s]) { this.ear[i] = Math.max(0, this.ear[i] - dt * 4); if (Math.random() < dt * .25) this.ear[i] = 1; const f = sn(this.ear[i] * PI * 2) * .4, m = i ? -1 : 1; if (K.bin === 'eleph') { const o = C.er * .75 + (1 - C.er) * (.18 + .18 * sn(t * 1.5)); B['ear' + s].rotation.set(0, m * o * -1, 0) } else B['ear' + s].rotation.set(-C.er * .5, m * (f + C.er * .6), m * -C.er * .5) }
    // tail and trunk
    for (let i = 1; i < 9; i++) if (B['t' + i]) { const j = i - 1, wg = K.wag * (1 - .4 * run) * (1 + this.nerv); B['t' + i].rotation.set((i === 1 ? C.tl : C.tl * .16) * -1 * (K.bin === 'cat' ? -1 : 1) * (K.bin === 'cat' ? -1 : 1) + (K.bin === 'cat' && i > 5 ? .22 * (1 + .5 * sn(t * .8)) : 0) + .04 * sn(t * 1.3 - i * .6), wg * .5 * sn(t * (1.1 + this.nerv * 2) - i * .75) + sd * .6 + mv * .05 * sn(w * ph - i * .5), 0) }
    for (let i = 1; i < 6; i++) if (B['k' + i]) B['k' + i].rotation.set(-C.kt * (i < 3 ? .32 : .5) + .06 * sn(t * .9 - i * .6) + (C.kt > .8 ? .25 * sn(t * .7) * (i > 2 ? 1 : 0) : 0), .07 * sn(t * .63 - i * .5), 0);
    if (K.flat) { if (K.bin === 'croc' && mv > .02) for (const k of ['c1', 'c2', 'c3', 'c4', 't1', 't2', 't3', 't4', 't5', 't6']) if (B[k]) B[k].rotation.y = .13 * mv * sn(w * ph - (k[0] === 't' ? 1 + k[1] * .6 : -k[1] * .4)) }
    this.S = {}; for (const L of this.legs) this.step(L, C, ph, run, mv, stride);
    this.finish(dt, cam, tan);
  }
  step(L, C, ph, run, mv, stride) {
    const K = this.K, B = this.b; let p; if (run > .5 && !K.trot) p = L.front ? (L.side > 0 ? .62 : .5) : (L.side > 0 ? .1 : 0); else p = L.ph; p = (ph + p) % 1; const duty = run > .5 && !K.trot ? .3 : run > .5 ? .55 : .64, half = stride * duty / 2; let z = 0, y = 0, f = 0;
    if (p < duty) { const s = p / duty; z = half * (1 - 2 * s); f = ss(.7, 1, s) * .45 * (1 + run * .6) } else { const s = (p - duty) / (1 - duty); z = half * (2 * (s * s * (3 - 2 * s)) - 1); y = sinp(s) * K.lift * (1 + run * 1.8); f = (1 - s) * .45 + Math.sin(PI * Math.min(1, s * 1.2)) * (L.front ? 1.1 : .55) * (1 + run * .3) }
    z *= mv; y *= mv; f *= mv; const r = L.rx || 0;
    if (L.front) { const cl = B[L.up]; cl && cl.rotation.set(z * -.35, 0, 0) }
    const H = this.fk(L.n[0]), up = L.front ? 1 : 0, ty = L.toe[0] + y + (C.up === 2 && up ? 1.15 + .12 * Math.sin(this.t * 5 + L.side) : 0) + this.slope * 0, tz = L.toe[1] + z + (up ? C.fz : C.rz) + (C.up === 2 && up ? .25 : 0), fi = f + (up ? C.ff : C.rf), c = Math.cos(fi), s = Math.sin(fi);
    const wy = ty - (L.c[0] * c - L.c[1] * s), wz = tz - (L.c[0] * s + L.c[1] * c); let dy = wy - H[0], dz = wz - H[1], D = Math.hypot(dy, dz); const D2 = clamp(D, Math.abs(L.L1 - L.L2) * 1.02 + .01, (L.L1 + L.L2) * .998), A = Math.acos(clamp((L.L1 * L.L1 + D2 * D2 - L.L2 * L.L2) / (2 * L.L1 * D2), -1, 1)), a1 = Math.atan2(dz, dy) + L.s * A, ey = H[0] + L.L1 * Math.cos(a1), ez = H[1] + L.L1 * Math.sin(a1), a2 = Math.atan2(H[1] + dz * D2 / D - ez, H[0] + dy * D2 / D - ey), t1 = wrap(a1 - L.a1), t2 = wrap(a2 - L.a2);
    B[L.n[0]].rotation.x = wrap(t1 - H[2]); B[L.n[1]].rotation.x = wrap(t2 - t1); B[L.n[2]].rotation.x = wrap(fi - t2); B[L.n[3]].rotation.x = -fi + (fi > .3 && y > .01 ? .35 : 0) + (y > .02 ? .3 * mv : 0);
  }
  // The sloth bear is shaped standing up; on all fours its back tips forward and its arms become front legs.
  bear(dt, cam, tan, mv, br) {
    const B = this.b, t = this.t, w = 2 * PI, sn = Math.sin; this.up = this.up == null ? 1 : this.up; const want = this.pose === 'stand' || this.pose === 'alert' ? 1 : 0; this.up += (want - this.up) * (1 - Math.exp(-dt * 2.2)); const u = ss(0, 1, this.up), d = 1 - u, ph = this.ph;
    B.c1.position.y = B.c1.userData.r.y - d * .2 + mv * .015 * sn(2 * w * ph); B.c1.rotation.set(d * 1.3 + u * .03 * sn(t * .9), mv * .06 * sn(w * ph), mv * .07 * sn(w * ph)); for (const k of ['c2', 'c3', 'c4']) if (B[k]) B[k].rotation.set(d * .1, 0, mv * -.04 * sn(w * ph));
    let ty = 0; if (this.look) { _p.copy(this.look).sub(this.pos); ty = clamp(wrap(Math.atan2(_p.x, _p.z) - this.yaw), -1.2, 1.2) } else ty = .35 * sn(t * .5); this.lx += (ty - this.lx) * Math.min(1, dt * 3); const g = this.pose === 'graze' ? 1 : 0; this.gz = (this.gz || 0) + (g - (this.gz || 0)) * Math.min(1, dt * 2);
    const nk = ['n1', 'n2', 'n3'].filter(k => B[k]); nk.forEach(k => B[k].rotation.set((-d * .75 + this.gz * .5) / nk.length, this.lx * .5 / nk.length, 0)); B.head.rotation.set(-d * .45 + this.gz * .3 + .04 * sn(t * 1.3), this.lx * .5, 0); if (B.jaw) B.jaw.rotation.x = -.5 + u * (.12 + .1 * sn(t * .8)) + .03 * sn(t * 2);
    if (B.c3) B.c3.scale.set(1 + .015 * br, 1, 1); this.S = {}; const C = this.c;
    const back = B.c1.rotation.x + ['c2', 'c3', 'c4'].reduce((a, k) => a + (B[k] ? B[k].rotation.x : 0), 0);
    for (const L of this.legs) {
      if (!L.front) { this.step(L, C, ph, 0, mv, this.K.strideW); continue }
      const [a, b, c, e] = L.n.map(n => B[n]), m = L.side, sw = mv * sn(w * (ph + L.ph)), lift = mv * Math.max(0, -Math.cos(w * (ph + L.ph)));
      a.rotation.order = 'XYZ'; a.rotation.set(d * (-back + .22 + sw * .38) + u * (-.55 - .25 * sn(t * 1.1 + m)), 0, m * -(d * 1.32 + u * .75)); b.rotation.set(-lift * .5 * d, u * m * -(.7 + .35 * sn(t * 1.7 + m * 2)), 0); c.rotation.set(d * .1 + lift * .7, 0, 0); e.rotation.set(-d * .7, 0, 0);
    }
    this.finish(dt, cam, tan);
  }
  finish(dt, cam, tan) {
    const g = this.g; g.rotation.set(this.slope + this.air, this.yaw, this.lean || 0); g.updateMatrixWorld(true);
    if (!cam) return; const d = _q.copy(this.pos).distanceTo(cam), z = d * tan / this.K.size, G = this.H.geo.length - 1, l = Math.min(G, z < 9 ? 0 : z < 24 ? 1 : 2); if (l !== this.lod) { this.lod = l; this.m.geometry = this.H.geo[l]; if (this.f) this.f.geometry = this.H.furG[Math.min(l, G)] }
    if (this.f) { this.f.visible = this.vis && z < 11 && !Beast.noFur; if (this.f.visible && this.f.geometry !== this.H.furG[l]) this.f.geometry = this.H.furG[l] } if (this.eyes) for (const e of this.eyes) e.visible = this.vis && z < 40;
  }
  at(name, out = new THREE.Vector3()) { return out.setFromMatrixPosition(this.b[name].matrixWorld) }
}
const sinp = s => Math.sin(PI * Math.min(1, s * 1.02)) ** 1.2;
export { Beast };
