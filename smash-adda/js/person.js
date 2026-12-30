// The people: loads a rigged character (models/*.glb, built by tools/humans.py) and moves it with
// inverse kinematics. Strokes are keyed around the moment of contact, so the racket really meets the ball.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from '../vendor/jsm/utils/SkeletonUtils.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ss = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const loader = new GLTFLoader(), cache = {};
export const base = new URL('../', import.meta.url).href;
export function loadModel(name) { return cache[name] = cache[name] || loader.loadAsync(base + 'models/' + name + '.glb?v=1').catch(e => { delete cache[name]; throw e }) }

// quaternion whose local +y runs along `up` and local +z faces `face`
const mX = V(), mY = V(), mZ = V(), mM = new THREE.Matrix4();
export function frame(up, face, out) { mY.copy(up).normalize(); mX.crossVectors(mY, face).normalize(); mZ.crossVectors(mX, mY); mM.makeBasis(mX, mY, mZ); return out.setFromRotationMatrix(mM) }

function shapeOf(blade = 1) {
  const s = new THREE.Shape(), a = 0.0755, b = 0.079; s.moveTo(-0.0145, -b + .003);
  for (let i = 0; i <= 48; i++) { const t = -Math.PI / 2 - 0.19 - (Math.PI * 2 - 0.38) * i / 48; s.lineTo(Math.cos(t) * a, Math.sin(t) * b) } s.lineTo(0.0145, -b + .003); return s;
}
let pimple = null;
function pimpleTex() {
  if (pimple) return pimple; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#8080ff'; g.fillRect(0, 0, 64, 64);
  for (const [x, y] of [[16, 16], [48, 48], [48, 16], [16, 48]]) { const r = g.createRadialGradient(x - 2, y - 2, 1, x, y, 9); r.addColorStop(0, '#8c8cff'); r.addColorStop(.7, '#7474f4'); r.addColorStop(1, '#8080ff'); g.fillStyle = r; g.fillRect(x - 10, y - 10, 20, 20) }
  pimple = new THREE.CanvasTexture(c); pimple.wrapS = pimple.wrapT = THREE.RepeatWrapping; pimple.repeat.set(160, 160); pimple.anisotropy = 4; return pimple;
}
// racket: origin at the middle of the blade, +y towards the tip, +z = forehand side
export function makeRacket({ front = '#c4161c', back = '#15161a', wood = '#c99a5b', grip = '#7a2f1c', band = '#1a1a1a', glow = 0, stripe = '#f3e3bd' } = {}) {
  const g = new THREE.Group(), sh = shapeOf(); const M = (c, r, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
  const wd = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: false, curveSegments: 4 }), M(wood, .5)); wd.position.z = -0.003; g.add(wd);
  const rb = shapeOf(); const rg = new THREE.ExtrudeGeometry(rb, { depth: 0.002, bevelEnabled: true, bevelSize: 0.0004, bevelThickness: 0.0005, bevelSegments: 1 });
  const cut = geo => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.066) p.setY(i, -0.066 - (p.getY(i) + .066) * .0); return geo }; cut(rg);
  const f = new THREE.Mesh(rg, M(front, .34, { normalMap: pimpleTex(), normalScale: new THREE.Vector2(.25, .25), emissive: glow ? front : '#000', emissiveIntensity: glow })); f.position.z = 0.0032; g.add(f);
  const b = new THREE.Mesh(rg, M(back, .34, { normalMap: pimpleTex(), normalScale: new THREE.Vector2(.25, .25) })); b.position.z = -0.0032; b.rotation.y = Math.PI; g.add(b);
  const pr = []; for (const [y, r] of [[-0.180, 0], [-0.180, .0150], [-0.176, .0168], [-0.150, .0145], [-0.115, .0128], [-0.088, .0136], [-0.074, .0125], [-0.070, .006]]) pr.push(new THREE.Vector2(r, y));
  const h = new THREE.Mesh(new THREE.LatheGeometry(pr, 20), M(grip, .55)); h.scale.z = .74; g.add(h);
  const st = new THREE.Mesh(new THREE.CylinderGeometry(.0149, .0158, .010, 20), M(stripe, .5)); st.scale.z = .75; st.position.y = -.157; g.add(st);
  const ed = new THREE.Mesh(new THREE.TorusGeometry(.0772, .0021, 6, 48, Math.PI * 2 - .5), M(band, .6)); ed.rotation.z = -Math.PI / 2 + .25; ed.scale.set(.985, 1.03, 2.0); g.add(ed);
  g.traverse(o => { if (o.isMesh) o.castShadow = true }); g.userData = { f, b };
  return g;
}
export const HANDLE = -0.128;   // where the palm sits, along the racket's y

const ST = {   // strokes: racket hand relative to contact; [t, dx (away from body), dy, dz (towards the net), bladeUp(xyz), face(xyz)] in body space
  fh: { twist: [-.75, .15, .55], lean: [.0, .10, .16], k: [[-.42, .06, -.10, -.34], [-.16, .10, -.16, -.40], [0, 0, 0, 0], [.10, -.16, .16, .18], [.26, -.36, .34, .16]] },
  bh: { twist: [.35, .05, -.22], lean: [.05, .10, .10], k: [[-.36, -.08, -.10, -.16], [-.13, -.10, -.12, -.20], [0, 0, 0, 0], [.10, .12, .10, .16], [.24, .24, .16, .14]] },
  chop: { twist: [-.2, .05, .15], lean: [0, .16, .22], k: [[-.36, .02, .22, -.16], [-.13, .02, .22, -.18], [0, 0, 0, 0], [.12, -.02, -.14, .20], [.28, -.03, -.16, .24]] },
  smash: { twist: [-1.0, .2, .8], lean: [-.10, .14, .28], k: [[-.44, .10, .10, -.42], [-.17, .16, .22, -.46], [0, 0, 0, 0], [.09, -.22, -.14, .24], [.26, -.44, -.26, .16]] },
  serve: { twist: [-.5, .0, .3], lean: [.10, .18, .16], k: [[-.42, .14, .12, -.26], [-.14, .14, .10, -.28], [0, 0, 0, 0], [.10, -.10, -.02, .16], [.28, -.20, .06, .14]] },
};
const key3 = (k, t) => { if (t <= k[0][0]) return k[0]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const u = ss((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return k[i].map((v, j) => lerp(k[i - 1][j], v, i === 2 ? u * u * .4 + u * .6 : u)) } return k[k.length - 1] };

export class Person {
  constructor(gltf, { racket, mode = 'play', scale = 1 } = {}) {
    const sc = this.obj = skClone(gltf.scene); this.root = new THREE.Group(); this.root.add(sc); this.ud = gltf.scene.userData; this.hand = this.ud.hand || 'R'; this.sgn = this.hand === 'R' ? -1 : 1;   // racket side in body space (body faces +z)
    this.root.scale.setScalar(scale); this.scale = scale; const B = this.B = {}; this.rest = {};
    sc.traverse(o => { if (o.isBone) { B[o.name] = o; this.rest[o.name] = o.position.clone() } if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; tune(o); if (o.morphTargetInfluences) (this.faces = this.faces || []).push(o) } });
    this.mode = mode; this.racket = racket || null; if (racket) { this.root.parent; this.rk = racket }
    // rest geometry
    const len = (a, b) => this.rest[b].length();
    this.L = {}; for (const s of 'LR') this.L[s] = { ua: len('arm', 'fore' + s), fa: len('fore', 'hand' + s), th: len('', 'shin' + s), sh: len('', 'foot' + s), ud: this.rest['fore' + s].clone().normalize(), fd: this.rest['hand' + s].clone().normalize(), td: this.rest['shin' + s].clone().normalize(), sd: this.rest['foot' + s].clone().normalize() };
    this.hipY = this.rest.hips.y; this.footY = this.hipY + this.rest.thighL.y + this.rest.shinL.y + this.rest.footL.y; this.ftX = Math.abs(this.rest.thighL.x);
    this.shY = this.hipY + this.rest.spine.y + this.rest.chest.y + this.rest['claL'].y + this.rest['armL'].y;
    // grip: how the racket sits in the racket hand at rest (hand bone frame = model frame)
    const kn = V(...this.ud.knuckle), pn = V(...this.ud.palmN), al = V(...this.ud.along); this.palm = V(...this.ud.palm);
    const bl = kn.clone().multiplyScalar(.80).addScaledVector(al, .62).normalize(); this.gripQ = frame(bl, pn.clone().addScaledVector(bl, -pn.dot(bl)).normalize(), Q());
    this.gripInv = this.gripQ.clone().invert(); this.palmInR = this.palm.clone().applyQuaternion(this.gripInv);      // palm offset in racket axes
    // state
    this.x = 0; this.z = -2.0; this.vx = 0; this.t = Math.random() * 10; this.stroke = null; this.mood = 'ready'; this.moodT = 0; this.blink = 2; this.expr = [0, 0, 0, 0]; this.look = V(0, 1, 1); this.twist = 0; this.leanF = .22; this.leanS = 0; this.crouch = .075;
    this.rp = V(this.sgn * .28, this.shY * .70, .42); this.rq = frame(V(-this.sgn * .35, .55, .6), V(0, .1, 1), Q()); this.feet = { L: { x: .2, z: 0, t: 1, fx: 0, fz: 0, tx: 0, tz: 0 }, R: { x: -.2, z: 0, t: 1, fx: 0, fz: 0, tx: 0, tz: 0 } }; for (const s of 'LR') this.feet[s].wx = null;
  }
  // meet the ball at world point p in `t` seconds. kind: fh | bh | chop | smash | serve
  swing(kind, p, t, dirX = 0) { this.stroke = { kind, p: p.clone(), t: -t, dirX, side: 1 } }
  setMood(m, d = 1.6) { this.mood = m; this.moodT = d; this.mt = 0 }
  // where the body should stand so this kind of stroke reaches p
  stance(kind, px) { return px - this.sgn * (kind === 'bh' ? .10 : kind === 'smash' ? .48 : .46) * this.scale }

  update(dt, ball) {
    const B = this.B, S = this.sgn, s = this.stroke; this.t += dt; const T = this.t; if (this.moodT > 0) { this.moodT -= dt; this.mt += dt; if (this.moodT <= 0) this.mood = 'ready' }
    if (s) { s.t += dt; if (s.t > .42) this.stroke = null }
    const inv = 1 / this.scale, W2 = p => [(p.x - this.x) * inv, p.y * inv, (p.z - this.z) * inv];
    let twist = Math.sin(T * 1.1) * .03 + S * -.12, lean = .20, crouch = .07 + Math.abs(Math.sin(T * 4.2)) * .012, rx = S * .26, ry = this.shY * .74 + Math.sin(T * 4.2) * .01, rz = .40, up = [-S * .35, .60, .62], fc = [S * -.05, .05, 1], follow = 7;
    let lx = -S * .27, ly = this.shY * .72 + Math.sin(T * 4.2 + 1) * .01, lz = .30, smile = 0, cheer = 0, frown = 0, tilt = 0, bob = 0;
    if (this.mode === 'watch' && !s) { lx = -S * .195; ly = this.shY * .565 + Math.sin(T * 1.3) * .006; lz = .055 + Math.sin(T * .7) * .012; lean = .03; crouch = .012; twist = Math.sin(T * .6 + this.shY) * .05 }
    if (s) {
      const K = ST[s.kind], k = key3(K.k, s.t), [cx, cy, cz] = W2(s.p), u = s.t < 0 ? ss((s.t + .42) / .26) : 1; const w = s.t < -.42 ? 0 : u;
      rx = lerp(rx, cx + S * k[1], w); ry = lerp(ry, cy + k[2], w); rz = lerp(rz, cz + k[3], w); follow = s.t > -.2 && s.t < .16 ? 60 : 16;
      const ph = clamp((s.t + .16) / .16, 0, 1), po = clamp(s.t / .2, 0, 1); twist = -S * -1 * lerp(lerp(K.twist[0], K.twist[1], ph), K.twist[2], po) * w; lean = lerp(.2, lerp(lerp(K.lean[0], K.lean[1], ph), K.lean[2], po) + .12, w); crouch += .05 * w * (1 - po);
      const F = { fh: [[S * .80, .22, .42], [-.1 * S, -.10, 1]], bh: [[-S * .86, .30, .30], [0, -.08, 1]], chop: [[S * .72, .45, .35], [0, .42, 1]], smash: [[S * .55, .72, .15], [0, -.34, 1]], serve: [[S * .75, -.35, .5], [0, .3, 1]] }[s.kind];
      const cl = clamp(-s.t / .16, 0, 1), fo = clamp(s.t / .2, 0, 1); up = F[0].map((v, i) => lerp(up[i], v + (i === 1 ? -.25 * cl * (s.kind === 'chop' ? -1 : 1) + .45 * fo * (s.kind === 'chop' ? -.8 : 1) : 0), w)); fc = F[1].map((v, i) => lerp(fc[i], v + (i === 0 ? S * .55 * cl * (s.kind === 'bh' ? -.6 : 1) - S * .5 * fo * (s.kind === 'bh' ? -.6 : 1) + s.dirX * .25 : 0), w));
      if (s.kind === 'serve') { lx = -S * .06; lz = .46; ly = this.shY * .80 + (s.t < -.05 ? .06 : -.02) }
      else { lx = lerp(lx, -S * (.30 + .1 * ph), w); lz = lerp(lz, .34 - .2 * po, w); ly += .06 * w }
    } else if (this.mood !== 'ready') {
      const m = this.mt, w = ss(m * 4) * ss(this.moodT * 3);
      if (this.mood === 'clap') { const c = Math.abs(Math.sin(m * 11)) * .09; lx = lerp(lx, -S * (.035 + c), w); ly = lerp(ly, this.shY * .86, w); lz = lerp(lz, .30, w); smile = w }
      if (this.mood === 'win') { rx = lerp(rx, S * .30, w); ry = lerp(ry, this.shY * (1.10 + .10 * Math.sin(m * 9)), w); rz = lerp(rz, .22, w); lx = lerp(lx, -S * .26, w); ly = lerp(ly, this.shY * (.98 + .08 * Math.sin(m * 9)), w); lz = lerp(lz, .26, w); lean = lerp(lean, .02, w); crouch = lerp(crouch, .02 + .05 * Math.abs(Math.sin(m * 9)), w); smile = w; cheer = w * .8; up = [-S * .2, .9, .2] }
      if (this.mood === 'champ') { rx = lerp(rx, S * .34, w); ry = lerp(ry, this.shY * 1.42, w); rz = lerp(rz, .08, w); lx = lerp(lx, -S * .36, w); ly = lerp(ly, this.shY * 1.40, w); lz = lerp(lz, .08, w); lean = lerp(lean, -.08, w); bob = Math.abs(Math.sin(m * 7)) * .07 * w; crouch = lerp(crouch, .02, w); cheer = w; smile = w; up = [0, 1, .1] }
      if (this.mood === 'lose') { rx = lerp(rx, S * .26, w); ry = lerp(ry, this.shY * .52, w); rz = lerp(rz, .14, w); lx = lerp(lx, -S * .24, w); ly = lerp(ly, this.shY * .54, w); lz = lerp(lz, .12, w); lean = lerp(lean, .24, w); tilt = .42 * w; frown = w; crouch = lerp(crouch, .03, w); up = [0, -.6, .8] }
      if (this.mood === 'talk') { rx = lerp(rx, S * .24, w); ry = lerp(ry, this.shY * .66, w); rz = lerp(rz, .26, w); lx = lerp(lx, -S * (.28 + .05 * Math.sin(m * 2.3)), w); ly = lerp(ly, this.shY * (.80 + .06 * Math.sin(m * 3.1)), w); lz = lerp(lz, .34, w); lean = lerp(lean, .02, w); crouch = lerp(crouch, .015, w); smile = w * (.45 + .4 * Math.max(0, Math.sin(m * 9)) * Math.max(0, Math.sin(m * 1.7 + 1))); up = [-S * .2, .7, .6] }
      if (this.mood === 'taunt') { rx = lerp(rx, S * .30, w); ry = lerp(ry, this.shY * .98, w); rz = lerp(rz, .36, w); up = [0, 1, 0]; lean = lerp(lean, .02, w); crouch = lerp(crouch, .02, w); smile = w }
    }
    this.pose(dt, { twist, lean, crouch, rx, ry, rz, up, fc, follow, lx, ly, lz, tilt, bob });
    // face
    this.blink -= dt; if (this.blink < -.14) this.blink = 1.6 + Math.random() * 3.4; const bl = this.blink < 0 ? Math.sin(-this.blink / .14 * Math.PI) : 0;
    const want = [bl, smile, cheer, frown]; for (let i = 0; i < 4; i++) this.expr[i] = i ? damp(this.expr[i], want[i], 9, dt) : bl;
    if (this.faces) for (const f of this.faces) for (let i = 0; i < 4; i++) f.morphTargetInfluences[i] = this.expr[i];
    this.gaze(dt, ball, tilt);
  }

  pose(dt, o) {
    const B = this.B; this.twist = damp(this.twist, o.twist, o.follow > 20 ? 26 : 9, dt); this.leanF = damp(this.leanF, o.lean, 9, dt); this.crouch = damp(this.crouch, o.crouch, 10, dt); this.leanS = damp(this.leanS, clamp(-this.vx * .05, -.16, .16), 8, dt);
    this.root.position.set(this.x, o.bob, this.z);
    const sit = this.mode === 'sit', drop = sit ? 0 : this.crouch * this.hipY * 1.1;
    B.hips.position.set(0, this.hipY - drop, sit ? 0 : -this.leanF * .28 * this.hipY * .5); B.hips.rotation.set(sit ? 0 : this.leanF * .35, this.twist * .35, this.leanS * .5);
    B.spine.rotation.set(this.leanF * .5, this.twist * .3, this.leanS * .4); B.chest.rotation.set(this.leanF * .35, this.twist * .35, this.leanS * .3);
    this.root.updateMatrixWorld(true);
    // racket arm
    const k = 1 - Math.exp(-o.follow * dt); this.rp.x += (o.rx - this.rp.x) * k; this.rp.y += (o.ry - this.rp.y) * k; this.rp.z += (o.rz - this.rp.z) * k;
    frame(t1.set(...o.up), t2.set(...o.fc), q1); this.rq.slerp(q1, 1 - Math.exp(-Math.max(14, o.follow) * dt));
    const s = this.hand, l = s === 'R' ? 'L' : 'R';
    // racket centre rp, orientation rq (body space) -> hand bone world transform
    t1.set(0, HANDLE, 0).applyQuaternion(this.rq).add(this.rp); q2.copy(this.rq).multiply(this.gripInv); t2.copy(this.palm).applyQuaternion(q2); t1.sub(t2);
    if (this.rk || this.mode === 'play') this.arm(s, t1, q2, V3e.set(this.sgn * 1.0, -.75, -.35), true);
    else this.arm(s, t1.set(this.sgn * Math.abs(o.lx), o.ly, o.lz), null, V3e.set(this.sgn * .9, -.8, -.4));
    this.arm(l, t1.set(o.lx, o.ly, o.lz), null, V3e.set(-this.sgn * .9, -.8, -.4));
    if (this.rk) { this.root.updateMatrixWorld(true); const h = B['hand' + s]; h.getWorldQuaternion(q1); this.rk.quaternion.copy(q1).multiply(this.gripQ); t1.copy(this.palm).applyQuaternion(q1).multiplyScalar(this.scale); h.getWorldPosition(t2).add(t1); t1.set(0, -HANDLE, 0).applyQuaternion(this.rk.quaternion); this.rk.position.copy(t2).add(t1) }
    if (!sit) this.legs(dt); else this.sitLegs();
  }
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
  legs(dt) {
    const B = this.B; root0.set(this.x, 0, this.z); const sp = Math.abs(this.vx);
    for (const s of 'LR') {
      const F = this.feet[s], sd = s === 'L' ? 1 : -1; let hx = this.x + sd * (this.ftX + .11) * this.scale, hz = this.z + (s === this.hand ? -.10 : .04) * this.scale; if (F.wx == null) { F.wx = hx; F.wz = hz }
      const o = this.feet[s === 'L' ? 'R' : 'L'], dx = hx - F.wx, dz = hz - F.wz;
      if (F.t >= 1) { if (Math.hypot(dx, dz) > .05 + .02 * sp && o.t >= .55) { F.t = 0; F.fx = F.wx; F.fz = F.wz } }
      if (F.t < 1) { F.t = Math.min(1, F.t + dt / clamp(.24 - sp * .03, .13, .24)); const u = ss(F.t); F.wx = lerp(F.fx, hx + this.vx * .07, u); F.wz = lerp(F.fz, hz, u) }
      const lift = F.t < 1 ? Math.sin(F.t * Math.PI) * .07 : 0, t = t1.set((F.wx - this.x) / this.scale, this.footY + lift, (F.wz - this.z) / this.scale);
      this.leg(s, t);
    }
  }
  leg(s, p, fwd = V001) {
    const B = this.B, L = this.L[s], a = B['thigh' + s], f = B['shin' + s], h = B['foot' + s]; a.parent.getWorldQuaternion(pq); a.getWorldPosition(t3); this.root.worldToLocal(t3); this.root.getWorldQuaternion(q3).invert(); pq.premultiply(q3);
    t4.copy(p).sub(t3); let d = Math.min(t4.length(), L.th + L.sh - .002); t5.copy(t4).normalize(); const ca = clamp((L.th * L.th + d * d - L.sh * L.sh) / (2 * L.th * d), -1, 1), A = Math.acos(ca); t6.copy(fwd).addScaledVector(t5, -fwd.dot(t5)).normalize();
    const kn = t7.copy(t5).multiplyScalar(ca * L.th).addScaledVector(t6, Math.sin(A) * L.th); aimBone(L.td, t8.copy(kn).normalize(), V001, t6, q4); a.quaternion.copy(pq).invert().multiply(q4);
    aimBone(L.sd, t8.copy(t5).multiplyScalar(d).sub(kn).normalize(), V001, t6, q5); f.quaternion.copy(q4).invert().multiply(q5); h.quaternion.copy(q5).invert();
  }
  sitLegs() { for (const s of 'LR') this.leg(s, t1.set((s === 'L' ? 1 : -1) * (this.ftX + .05), this.footY + this.sitLift, .40)) }
  gaze(dt, ball, tilt) {
    const B = this.B; const p = ball || t1.set(0, 1.3, 3); this.look.x = damp(this.look.x, p.x, 10, dt); this.look.y = damp(this.look.y, p.y, 10, dt); this.look.z = damp(this.look.z, p.z, 10, dt);
    B.head.getWorldPosition(t2); t3.copy(this.look).sub(t2); this.root.getWorldQuaternion(q1).invert(); t3.applyQuaternion(q1);
    const yaw = clamp(Math.atan2(t3.x, Math.max(.2, t3.z)), -1, 1), pit = clamp(-Math.atan2(t3.y - .12, Math.hypot(t3.x, t3.z)), -.5, .7) ; const ty = this.twist, lf = this.leanF * (this.mode === 'sit' ? .85 : 1.2);
    B.neck.rotation.set((pit * .75 - lf + tilt) * .5, (yaw - ty) * .4, -this.leanS * .6); B.head.rotation.set((pit * .75 - lf + tilt) * .5, (yaw - ty) * .4, -this.leanS * .5); const ex = clamp(pit * .25, -.3, .3), ey = clamp((yaw) * .2, -.35, .35); B.eyeL.rotation.set(ex, ey, 0); B.eyeR.rotation.set(ex, ey, 0);
  }
}
const V001 = V(0, 0, 1), root0 = V(), V3e = V(); const t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), t7 = V(), t8 = V(), t9 = V(); const q1 = Q(), q2 = Q(), q3 = Q(), q4 = Q(), q5 = Q(), q6 = Q(), q7 = Q(), q8 = Q(), pq = Q(), qa = Q(), qb = Q();
const RP = { L: V(.35, -.3, -1).normalize(), R: V(-.35, -.3, -1).normalize() }, restPole = s => RP[s];
// rotation taking rest direction d0 to d1, with the rest pole turning towards the wanted pole
function aimBone(d0, d1, p0, p1, out) { frame(d0, t9.copy(p0).addScaledVector(d0, -p0.dot(d0)), qa); frame(d1, t9.copy(p1).addScaledVector(d1, -p1.dot(d1)), qb); return out.copy(qb).multiply(qa.invert()) }
function twistOf(q, ax, out) { const d = q.x * ax.x + q.y * ax.y + q.z * ax.z; out.set(ax.x * d, ax.y * d, ax.z * d, q.w); if (out.lengthSq() < 1e-8) return out.identity(); out.normalize(); if (out.w < 0) out.set(-out.x, -out.y, -out.z, -out.w); return out }

function tune(o) {
  const m = o.material; if (m.userData.done) return; m.userData.done = 1; const n = m.name;
  if (m.map) m.map.anisotropy = 4;
  if (n === 'skin') { m.roughness = .56; skinShade(m) } else if (n === 'hair') { m.roughness = .5; m.alphaTest = .42; m.side = THREE.DoubleSide; m.alphaToCoverage = true } else if (n === 'eyebrows' || n === 'eyelashes') { m.alphaTest = .3; m.alphaToCoverage = true; o.castShadow = false } else if (n === 'eyes') { m.roughness = .06; m.envMapIntensity = 1.6; o.castShadow = false }
}
// cheap light bleeding through skin: warm the shadow edge and lift the rim a little
function skinShade(m) { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0); outgoingLight += diffuseColor.rgb * vec3(0.30, 0.10, 0.05) * (0.18 + rim * 0.9) * dot(reflectedLight.indirectDiffuse, vec3(0.6)) / max(0.05, dot(diffuseColor.rgb, vec3(0.6)));\n#include <opaque_fragment>`) } }
