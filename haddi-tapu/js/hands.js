// What you see of yourself: Ruku's arms and hands, what they hold, and your legs when you look down.
// Everything hangs from the view. Each hand has a place, a turn and a bend for every finger; the arms follow by themselves.
import * as THREE from 'three';
import { mat, tex, AIR } from './gfx.js?v=2';
import { loadBin } from './geo.js?v=2';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = (x = 0, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), clamp = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) };
const SC = .5; // the arms are drawn at half size and half the distance: it looks the same, and they poke into bushes less
const _a = V(), _b = V(), _c = V(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _m = new THREE.Matrix4(), ONE = V(1, 1, 1);

// ---- poses. p: wrist, r: turn (pitch, yaw, roll), f: bends of thumb, index, middle, ring, little finger [base, middle, tip], s: how far the fingers spread,
// t: the thumb's base [pitch, yaw, roll]
const FIST = [[.2, .5, .5], [1.25, 1.2, .7], [1.3, 1.25, .7], [1.32, 1.28, .7], [1.34, 1.3, .7]], OPEN = [[0, .15, .1], [.12, .2, .12], [.1, .18, .1], [.14, .22, .12], [.22, .28, .18]];
export const POSE = {
  walk: { p: [.19, -.225, -.40], r: [.30, .20, -.95], f: [[.1, .35, .3], [.62, .75, .4], [.70, .8, .4], [.76, .84, .42], [.82, .88, .45]], s: .03, t: [0, 0, .2] },
  run: { p: [.17, -.235, -.42], r: [.75, .28, -1.15], f: FIST, s: 0, t: [.1, -.2, .4] },
  low: { p: [.17, -.20, -.40], r: [.16, .16, -.55], f: [[.1, .3, .25], [.35, .45, .25], [.38, .48, .25], [.42, .5, .28], [.5, .55, .3]], s: .10, t: [0, .1, .2] },
  part: { p: [.17, -.17, -.44], r: [.30, -.42, -.75], f: [[0, .2, .15], [.25, .35, .2], [.22, .35, .2], [.26, .38, .24], [.34, .42, .26]], s: .12, t: [0, 0, 0] },
  item: { p: [.185, -.175, -.40], r: [.62, .22, -1.05], f: [[.25, .45, .35], [.78, .85, .5], [.84, .9, .5], [.88, .92, .5], [.92, .95, .5]], s: .05, t: [.1, -.25, .5] },
  stick: { p: [.19, -.185, -.40], r: [.50, .18, -1.35], f: [[.3, .5, .5], [1.1, 1.15, .7], [1.15, 1.2, .7], [1.2, 1.2, .7], [1.2, 1.25, .7]], s: 0, t: [.1, -.35, .5] },
  back: { p: [.22, .02, -.30], r: [1.7, .25, -1.0], f: [[.25, .45, .35], [.78, .85, .5], [.84, .9, .5], [.88, .92, .5], [.92, .95, .5]], s: .05, t: [.1, -.25, .5] },
  cast: { p: [.08, -.02, -.56], r: [-.25, -.10, -.5], f: OPEN, s: .2, t: [0, 0, 0] },
  reach: { p: [.09, -.17, -.52], r: [-.18, -.08, -.5], f: [[0, .25, .2], [.35, .45, .25], [.38, .48, .25], [.42, .5, .28], [.48, .55, .3]], s: .12, t: [0, 0, .1] },
  crank: { p: [.10, -.16, -.46], r: [.22, -.05, -1.25], f: FIST, s: 0, t: [.1, -.35, .5] },
  fend: { p: [.155, -.045, -.40], r: [1.25, .22, .10], f: OPEN, s: .2, t: [0, .1, .1] },
  hide: { p: [.115, -.21, -.38], r: [.55, .5, -.35], f: [[0, .2, .15], [.2, .3, .2], [.2, .3, .2], [.24, .34, .22], [.3, .4, .25]], s: .06, t: [0, 0, .1] },
  // on the wheel rim, at rest: placed again every frame, see wheel()
  rim: { p: [.2, -.3, -.4], r: [.95, 0, -.9], f: [[.25, .55, .5], [1.05, 1.15, .75], [1.1, 1.2, .75], [1.12, 1.2, .75], [1.15, 1.25, .75]], s: .02, t: [.1, -.45, .55] },
  rest: { p: [.24, -.55, -.10], r: [-.9, .1, -.9], f: [[0, .3, .2], [.4, .5, .3], [.42, .52, .3], [.45, .55, .32], [.5, .6, .35]], s: .04, t: [0, 0, 0] },
};

class Arm {
  constructor(side, H, M) {
    this.side = side; const m = side; this.J = H.J.map(j => V(j[0] * m, j[1], j[2])); this.tips = H.tips.map(j => V(j[0] * m, j[1], j[2])); this.names = H.bones;
    this.bones = H.bones.map((n, i) => { const b = new THREE.Bone(), p = H.parents[i]; b.position.copy(this.J[i]); if (p >= 0) b.position.sub(this.J[p]); return b }); H.parents.forEach((p, i) => p >= 0 && this.bones[p].add(this.bones[i])); this.g = new THREE.Group(); this.g.add(this.bones[0]);
    const sk = new THREE.Skeleton(this.bones, this.J.map(j => _m.clone().makeTranslation(-j.x, -j.y, -j.z))); this.m = {};
    H.names.forEach((n, i) => { if ((n === 'watch' && side > 0) || (n === 'thread' && side < 0)) return; let g = H.geo[i]; if (side < 0) { g = g.clone(); const p = g.attributes.position, q = g.attributes.normal, x = g.index.array.slice(); for (let k = 0; k < p.count; k++) { p.setX(k, -p.getX(k)); q.setX(k, -q.getX(k)) } for (let k = 0; k < x.length; k += 3) { const t = x[k]; x[k] = x[k + 1]; x[k + 1] = t } g.setIndex(new THREE.BufferAttribute(x, 1)) } const s = new THREE.SkinnedMesh(g, M[n]); s.bind(sk, new THREE.Matrix4()); s.frustumCulled = false; s.receiveShadow = true; this.g.add(s); this.m[n] = s }); this.m.band.visible = false;
    const J = this.J; this.ax = []; for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) { const a = J[4 + i * 3 + k], b = k < 2 ? J[5 + i * 3 + k] : this.tips[i], d = b.clone().sub(a).normalize(); this.ax.push(i ? d.cross(V(0, -1, 0)).normalize() : d.cross(V(.03 * m, -.05, -.06).sub(a)).normalize()) }
    this.Lu = J[1].distanceTo(J[0]); this.Lf = J[1].length(); this.rf = J[1].clone().negate().normalize(); this.ru = J[1].clone().sub(J[0]).normalize(); this.p = V(side * .2, -.5, -.1); this.q = new THREE.Quaternion(); this.f = new Float32Array(15); this.s = 0; this.t = [0, 0, 0]; this.sh = V(side * .165, -.24, .06);
  }
  // k: how quickly it moves there; off: a small shift; abs: an exact place and turn, for a hand that holds something fixed
  to(P, k, off, abs) {
    const m = this.side; if (abs) { _a.copy(abs.p); _q.copy(abs.q) } else { _a.set(P.p[0] * m * (innerHeight > innerWidth ? .68 : 1), P.p[1], P.p[2]); _q.copy(Q(P.r[0], P.r[1] * m, P.r[2] * m)); if (off) _a.add(off) }
    this.k = abs ? Math.min(1, (this.k || 0) + k * .5) : 0; const e = abs && this.k > .97 ? 1 : k; this.p.lerp(_a, e); this.q.slerp(_q, e); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) this.f[i * 3 + j] += (P.f[i][j] - this.f[i * 3 + j]) * k; this.s += (P.s - this.s) * k; for (let i = 0; i < 3; i++) this.t[i] += (P.t[i] - this.t[i]) * k;
  }
  solve(sh) {
    const B = this.bones, m = this.side, S = _c.copy(this.sh).add(sh), W = this.p, d = _a.copy(W).sub(S), D = Math.min(d.length(), (this.Lu + this.Lf) * .999), dir = d.normalize(); const a = Math.acos(clamp((this.Lu ** 2 + D * D - this.Lf ** 2) / (2 * this.Lu * D), -1, 1)), pole = _b.set(m * .55, -1, .15); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const E = V().copy(S).addScaledVector(dir, Math.cos(a) * this.Lu).addScaledVector(pole, Math.sin(a) * this.Lu), fd = V().copy(W).sub(E).normalize(), ud = V().copy(E).sub(S).normalize();
    // the forearm turns with the hand, half of the way at the elbow
    const r = this.rf.clone().applyQuaternion(this.q), Qf = _q.setFromUnitVectors(r, fd).multiply(this.q).clone(), rest = new THREE.Quaternion().setFromUnitVectors(this.rf, fd), Qa = rest.clone().slerp(Qf, .55), Qu = new THREE.Quaternion().setFromUnitVectors(this.ru, ud), u2 = this.ru.clone().applyQuaternion(Qa), Qs = new THREE.Quaternion().setFromUnitVectors(u2, ud).multiply(Qa); Qu.slerp(Qs, .5);
    // arms that are too short for a pose simply slide the shoulder forward
    const Sx = V().copy(E).addScaledVector(ud, -this.Lu).add(V().copy(W).sub(V().copy(E).addScaledVector(fd, this.Lf))); B[0].position.copy(Sx); B[0].quaternion.copy(Qu); B[1].quaternion.copy(Qu).invert().multiply(Qa); B[2].quaternion.copy(Qa).invert().multiply(Qf); B[3].quaternion.copy(Qf).invert().multiply(this.q);
    for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) { const b = B[4 + i * 3 + k]; b.quaternion.setFromAxisAngle(this.ax[i * 3 + k], this.f[i * 3 + k]); if (!k) { if (i) b.quaternion.premultiply(_r.setFromAxisAngle(_b.set(0, 1, 0), -m * ((i - 2.4) * this.s ))); else b.quaternion.premultiply(Q(this.t[0], this.t[1] * m, this.t[2] * m)) } }
  }
}

const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t };
// ---- legs and boots, for when you look at your feet
function legs(cloth) {
  const g = new THREE.Group(), boot = mat(new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: .7 }), null, 'boot'), sole = mat(new THREE.MeshStandardMaterial({ color: '#15110d', roughness: .9 }), null, 'boot');
  const tube = (r0, r1, l, f) => { const n = 36, h = 40, q = new THREE.CylinderGeometry(1, 1, l, n, h, true), P = q.attributes.position; q.translate(0, -l / 2, 0); for (let i = 0; i < P.count; i++) { const y = P.getY(i), u = -y / l, a = Math.atan2(P.getZ(i), P.getX(i)), r = r0 + (r1 - r0) * u + f * (Math.sin(u * 30 + Math.sin(a * 2) * 1.6) * (.4 + u) + .8 * Math.sin(a * 5 + u * 9)) * .6; P.setX(i, Math.cos(a) * r); P.setZ(i, Math.sin(a) * r * 1.06) } q.computeVertexNormals(); return q };
  const T = tube(.088, .066, .43, .003), S = tube(.064, .062, .36, .0045), Bt = new THREE.SphereGeometry(1, 28, 20); { const P = Bt.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const f = ss(-1, 1, z); y = y > 0 ? y * (.105 - .055 * f) : Math.max(y, -.55) * .04; P.setXYZ(i, x * (.042 + .008 * Math.sin(f * 3)), y, z * .135 + .055) } Bt.computeVertexNormals() } const Sl = new THREE.SphereGeometry(1, 28, 12); { const P = Sl.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) * .054, clamp(P.getY(i), -.5, .5) * .03 - .026, P.getZ(i) * .142 + .055) } Sl.computeVertexNormals();
  g.L = [-1, 1].map(s => { const a = new THREE.Group(), b = new THREE.Group(), f = new THREE.Group(); a.position.x = s * .1; b.position.y = -.43; f.position.y = -.42; a.add(new THREE.Mesh(T, cloth), b); b.add(new THREE.Mesh(S, cloth), f); f.add(new THREE.Mesh(Bt, boot), new THREE.Mesh(Sl, sole), new THREE.Mesh(tube(.056, .052, .15, .0008).translate(0, .15, 0), boot)); g.add(a); a.rotation.order = b.rotation.order = 'YXZ'; a.traverse(o => { if (o.isMesh) { o.receiveShadow = o.castShadow = true; o.frustumCulled = false } }); return [a, b, f] }); return g;
}

// ---- the things a hand can hold: a stone, a flare, a torch
function things(rockG, rockM) {
  const M = (c, r, o = {}) => mat(new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o }), null, 'it'), G = n => { const g = new THREE.Group(); g.visible = false; g.name = n; return g }, add = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.frustumCulled = false; q.receiveShadow = true; g.add(q); return q };
  const st = G('stone'); const s = add(st, new THREE.IcosahedronGeometry(.036, 3), M('#8b8478', .95)); { const p = s.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .13 * Math.sin(x * 90 + y * 40) * Math.cos(z * 80) + .06 * Math.sin(y * 210 + z * 130); p.setXYZ(i, x * k * 1.2, y * k * .85, z * k) } s.geometry.computeVertexNormals() }
  const fl = G('flare'); add(fl, new THREE.CylinderGeometry(.0125, .0125, .20, 16), M('#a8291c', .6)); add(fl, new THREE.CylinderGeometry(.0132, .0132, .03, 16), M('#d8b13a', .5), 0, -.06); add(fl, new THREE.CylinderGeometry(.0135, .0135, .022, 16), M('#2a2622', .8), 0, .105); const tip = add(fl, new THREE.SphereGeometry(.015, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 2.6, .8), fog: false }), 0, .122); tip.visible = false; fl.userData.tip = tip;
  const to = G('torch'); add(to, new THREE.CylinderGeometry(.0155, .0155, .13, 18), M('#23262a', .45, { metalness: .5 })); add(to, new THREE.CylinderGeometry(.027, .018, .045, 22), M('#2c3035', .4, { metalness: .5 }), 0, .085); add(to, new THREE.CylinderGeometry(.024, .024, .004, 22), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 3, 2.2), fog: false }), 0, .108); for (let i = 0; i < 5; i++) add(to, new THREE.TorusGeometry(.016, .0012, 6, 20), M('#111', .6), 0, -.05 + i * .02, 0, Math.PI / 2); return { stone: st, flare: fl, torch: to };
}

export class Hands {
  constructor(gfx) { this.gfx = gfx; this.sx = this.sy = this.yl = this.pl = 0; this.t = 0; this.reach = 0; this.act = null; this.item = ''; this.torch = false }
  async load() {
    if (this.g) return this; const [H, map, nrm] = await Promise.all([loadBin('arm'), tex('arm'), tex('arm-n')]); map.wrapS = map.wrapT = nrm.wrapS = nrm.wrapT = THREE.ClampToEdgeWrapping;
    const weave = cv(128, 128, (x, w) => { x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, w, w); for (let i = 0; i < w; i += 4) for (let j = 0; j < w; j += 4) { x.fillStyle = (i + j) % 8 ? '#a9a9a9' : '#6c6c6c'; x.fillRect(i, j, 3.4, 3.4) } }); weave.colorSpace = THREE.NoColorSpace; weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(24, 40); const gz = weave.clone(); gz.repeat.set(14, 60);
    const S = o => new THREE.MeshStandardMaterial(o), cloth = mat(S({ color: '#46525a', roughness: .92, bumpMap: weave, bumpScale: .55, side: THREE.DoubleSide }), null, 'camb'), band = mat(S({ color: '#e6dfd0', roughness: .95, bumpMap: gz, bumpScale: 1.6, side: THREE.DoubleSide }), null, 'band');
    // skin: light goes a little way in, so the edge of a shadow is warm
    const skin = mat(S({ map, normalMap: nrm, normalScale: new THREE.Vector2(.9, .9), roughness: .5, envMapIntensity: .8, color: '#d9c4b6' }), s => { s.fragmentShader = s.fragmentShader.replace('/*extra light*/', '{ float w = max(0., (dot(normal, sunV) + .35) / 1.35) - max(0., dot(normal, sunV)); reflectedLight.directDiffuse += diffuseColor.rgb * sunC * w * vec3(.26, .12, .07) * .22; float r = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 3.); reflectedLight.indirectDiffuse *= 1. + r * .5; }') }, 'handskin');
    const vc = mat(S({ vertexColors: true, roughness: .5, metalness: .15 }), null, 'vc'), M = { skin, sleeve: cloth, band, thread: mat(S({ vertexColors: true, roughness: .9 }), null, 'vc'), watch: vc }; this.g = new THREE.Group(); this.g.scale.setScalar(SC); this.A = [new Arm(1, H, M), new Arm(-1, H, M)]; for (const a of this.A) this.g.add(a.g); this.it = things(); for (const k in this.it) this.g.add(this.it[k]); this.gfx.cam.add(this.g);
    this.legs = legs(mat(S({ color: '#5a4d3a', roughness: .93, bumpMap: weave, bumpScale: 1.2 }), null, 'camb')); this.gfx.scene.add(this.legs); this.show(false); return this;
  }
  show(v) { if (!this.g) return; this.vis = v; this.g.visible = v; this.legs.visible = v }
  bandage(n) { if (this.A) { this.A[0].m.band.visible = n > 0; this.A[1].m.band.visible = n > 1 } }
  // a short movement: 'throw', 'take', 'fend'
  play(k, d = .6) { this.act = { k, t: 0, d } }
  // where the held thing sits in a hand: between palm and curled fingers
  place(o, A, len) { const q = A.q, m = A.side; o.quaternion.copy(q); o.position.copy(A.p).add(_a.set(-.004 * m, -.036, -.088).applyQuaternion(q)); if (len) o.quaternion.multiply(_r.setFromEuler(new THREE.Euler(0, 0, m * Math.PI / 2))) }
  // S: { v speed, bob, cs crouch 0..1, yaw, pitch, tall grass 0..1, mode: '' | 'work' | 'hide' | 'drive', wheel: {p, q, r, a}, item, lit, torch, x, y, z }
  update(dt, S) {
    if (!this.g) return; this.t += dt; const t = this.t, sn = Math.sin; this.g.visible = this.vis; const drive = S.mode === 'drive'; this.g.scale.setScalar(drive ? 1 : SC); this.legs.visible = this.vis && !drive && !S.down; if (!this.vis) return;
    const wr = a => Math.atan2(sn(a), Math.cos(a)), dy = wr(S.yaw - this.yl), dp = S.pitch - this.pl; this.yl = S.yaw; this.pl = S.pitch; const kl = Math.min(1, dt * 9); this.sx += (clamp(dy / Math.max(dt, .008) * .035, -.13, .13) - this.sx) * kl; this.sy += (clamp(dp / Math.max(dt, .008) * .03, -.1, .1) - this.sy) * kl;
    const [R, L] = this.A, run = ss(2.6, 4, S.v), v = clamp(S.v / 1.75, 0, 2), br = sn(t * 1.35) * .003 * (1 + run), kk = 1 - Math.exp(-dt * 11), A = this.act; if (A && (A.t += dt) > A.d) this.act = null; const u = A ? A.t / A.d : 0;
    const off = (s, k = 1) => V(this.sx * .28 + sn(S.bob) * .006 * v, (s * sn(S.bob)) * (.012 + .030 * run) * v * k + br - this.sy * .22, (s * sn(S.bob)) * (.02 + .09 * run) * v * k);
    let it = S.item, rp = it ? (it === 'flare' ? POSE.stick : POSE.item) : run > .4 ? POSE.run : S.cs > .5 ? POSE.low : POSE.walk, lp = S.torch ? POSE.stick : run > .4 ? POSE.run : S.cs > .5 ? POSE.low : POSE.walk, ro = off(1, it ? .5 : 1), lo = off(-1, S.torch ? .4 : 1), kr = kk;
    const grass = S.mode === '' && S.v > .15 && !S.torch ? clamp((S.tall || 0) * 1.6, 0, 1) : 0; this.reach += ((grass > .35 ? 1 : 0) - this.reach) * Math.min(1, dt * 4); if (this.reach > .3) { lp = POSE.part; lo = V(sn(S.bob) * .03 - .02, sn(S.bob * .5) * .02, -.02 - Math.cos(S.bob) * .05) }
    if (S.mode === 'work') { rp = lp = POSE.crank; const a = t * 6.5; ro = V(.02 * Math.cos(a), .05 * sn(a), .05 * Math.cos(a)); lo = V(.02 * Math.cos(a + 2.6), .05 * sn(a + 2.6), .05 * Math.cos(a + 2.6)); it = '' } else if (S.mode === 'hide') { lp = POSE.hide; if (!it) rp = POSE.hide; lo.y += sn(t * 17) * .0012; ro.y += sn(t * 19) * .0012 }
    if (A) { if (A.k === 'throw') { rp = u < .32 ? POSE.back : POSE.cast; kr = 1 - Math.exp(-dt * (u < .32 ? 16 : 26)); if (u > .42) it = '' } else if (A.k === 'take') { const q = sn(Math.min(1, u) * Math.PI); lp = POSE.reach; lo = V(0, -.05 * q, -.10 * q + .05) } else if (A.k === 'fend') { rp = lp = POSE.fend; const j = i => (sn(t * 23 + i * 2) + sn(t * 31 + i)) * .008; ro = V(j(1), .03 + j(2), -.07 * sn(u * 3.14)); lo = V(j(3), .05 + j(4), -.06 * sn(u * 3.14)); it = '' } }
    let ra = null, la = null; if (drive) { const w = S.wheel, hold = s => { const a = clamp(w.a, -1.9, 1.9) * .62 + (s > 0 ? .35 : Math.PI - .35), q = w.q, rim = V(Math.cos(a) * w.r, Math.sin(a) * w.r, 0), qh = q.clone().multiply(Q(0, 0, s > 0 ? a + Math.PI : a)).multiply(s > 0 ? RR : RL), p = rim.applyQuaternion(q).add(w.p); return { q: qh, p: p.add(V(.0 * s, .030, .092).applyQuaternion(qh)) } }; lp = POSE.rim; la = hold(-1); if (!A && !it) { rp = POSE.rim; ra = hold(1) } else if (it && !A) ro = V(-.02, .02, -.02) }
    R.to(rp, kr, ro, ra); L.to(lp, kk, lo, la); const sw = V(0, br * 1.5, 0); R.solve(sw); L.solve(sw);
    for (const k in this.it) this.it[k].visible = false; if (it && this.it[it]) { const o = this.it[it]; o.visible = true; this.place(o, R, it === 'flare'); if (it === 'flare') o.userData.tip.visible = !!S.lit } if (S.torch) { const o = this.it.torch; o.visible = true; this.place(o, L, 0); o.quaternion.copy(Q(-1.62 + this.sy * .5, this.sx * .6, 0)) }
    // legs
    const g = this.legs; g.position.set(S.x, S.y, S.z); g.rotation.y = S.yaw + Math.PI; const h = .87 - .42 * S.cs, back = -.10 - .12 * S.cs; g.L.forEach(([a, b, f], i) => { const s = i ? 1 : -1, ph = S.bob + (i ? Math.PI : 0), m = clamp(S.v / 1.2, 0, 1), st = sn(ph) * .30 * m * (1 + run * .5), li = Math.max(0, Math.cos(ph)) * .10 * m * (1 + run); a.position.set(s * .095, h, back); const fy = .075 + li, fz = back * .3 + st + .02 + S.cs * (i ? .16 : -.05), y = h - fy, z = fz - back, D = Math.min(.8499, Math.hypot(y, z)), A = Math.acos(clamp((.43 * .43 + D * D - .42 * .42) / (2 * .43 * D), -1, 1)), K = Math.PI - Math.acos(clamp((.43 * .43 + .42 * .42 - D * D) / (2 * .43 * .42), -1, 1)); a.rotation.set(-(Math.atan2(z, y) + A), s * .1, 0); b.rotation.x = K; f.rotation.x = -(a.rotation.x + K) + li * 2 });
  }
}
// a hand on the right of the rim: fingers go round it from outside, palm on the front; the left one mirrored
export const RR = Q(-.55, -.35, -1.45), RL = Q(-.55, .35, 1.45);
// the jeep's wheel as the hands see it: middle, turn (x right, y up along the rim, z towards the driver), size and angle
const _j = new THREE.Matrix4(), _wx = V(), _wy = V(), _wz = V();
export function wheelIn(cam, J, steer = 0) { _j.copy(cam.matrixWorld).invert().multiply(J.body.matrixWorld); const n = _wz.copy(J.ax).transformDirection(_j), x = _wx.set(-1, 0, 0).transformDirection(_j), y = _wy.crossVectors(n, x).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n)), p = V().copy(J.wheel.position).applyMatrix4(_j); return { p: p.multiplyScalar(1 / SC * SC), q, r: .222, a: steer } }
