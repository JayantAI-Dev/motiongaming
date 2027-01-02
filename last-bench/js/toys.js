// The match on the desk. Players are erasers in paper sleeves with matchstick arms and legs, the pitch is a ruler, the bat is an
// ice-cream stick. Every ball of hand cricket is acted out here. Units are metres on a real desk; the field's middle is the origin.
import * as THREE from 'three';
import { CFG } from './config.js?v=2';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ss = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const RX = .333, RZ = .245, END = .098, G = 2.1;                 // rope, wickets, how heavy things look at this size
export const ROPE = [RX, RZ];

// ---------------------------------------------------------------- parts shared by every figure
function rbox(w, h, d, r, s = 3) {
  const q = new THREE.BoxGeometry(w, h, d, s * 2, s * 2, s * 2), p = q.attributes.position, v = V(), c = V(); const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r, n = q.attributes.normal;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz)); v.sub(c); if (v.lengthSq() > 1e-12) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r) } v.add(c); p.setXYZ(i, v.x, v.y, v.z) }
  return q;
}
const GEO = { body: rbox(.0175, .023, .0115, .0022), sleeve: rbox(.0182, .0150, .0122, .0012, 2), head: new THREE.SphereGeometry(.0088, 24, 18), cap: new THREE.SphereGeometry(.0094, 24, 10, 0, TAU, 0, Math.PI * .46), brim: new THREE.CylinderGeometry(.0068, .0068, .0012, 20, 1), leg: new THREE.CylinderGeometry(.0017, .0017, .017, 8), arm: new THREE.CylinderGeometry(.0014, .0014, .0165, 8), tip: new THREE.SphereGeometry(.0026, 12, 8), bat: rbox(.0076, .030, .0022, .0009, 2), grip: new THREE.CylinderGeometry(.0013, .0013, .013, 8), stump: new THREE.CylinderGeometry(.0013, .0013, .028, 8), stip: new THREE.SphereGeometry(.0019, 10, 8), bail: new THREE.CylinderGeometry(.0007, .0007, .0052, 6), ball: new THREE.SphereGeometry(.0050, 20, 14) };
GEO.leg.translate(0, -.0085, 0); GEO.arm.translate(0, -.00825, 0); GEO.bat.translate(0, -.026, 0); GEO.grip.translate(0, -.0055, 0);
const std = (c, r = .6, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
function canvas(w, h, f, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
const wood = canvas(64, 256, (g, w, h) => { g.fillStyle = '#e9c994'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(150,100,50,${Math.random() * .16})`; g.fillRect(Math.random() * w, 0, 1 + Math.random() * 2, h) } });
const M = { rubber: std('#f4f1e8', .75), match: std('#e8cf9f', .8), tip: std('#b9302a', .55), tip2: std('#2b2f3a', .55), bat: new THREE.MeshStandardMaterial({ map: wood, roughness: .6 }), ball: std('#c81e22', .28), bail: std('#f2e2bd', .6), flag: std('#ffffff', .8, 0, { side: THREE.DoubleSide }) };
const FACES = ['#e3b184', '#c98d5e', '#a86d43', '#f0c8a0', '#8a5636'].map((c, k) => new THREE.MeshStandardMaterial({ roughness: .42, map: canvas(256, 128, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); const x = w * .25, e = 15; g.fillStyle = '#1b1512'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * e, h * .47, 5, 7.5, 0, 0, 7); g.fill() } g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * e + 1.6, h * .445, 1.8, 0, 7); g.fill() } g.strokeStyle = '#1b1512'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.arc(x, h * .53, 11, .5 + k * .06, Math.PI - .5 - k * .06); g.stroke(); g.fillStyle = 'rgba(214,80,70,.28)'; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * 24, h * .59, 7, 0, 7); g.fill() } }) }));

class Kit {             // one team's colours, shared by its players
  constructor(col, trim) { this.cap = std(col, .5); this.col = col; this.trim = trim; this.sl = {} }
  set(col, trim) { this.col = col; this.trim = trim; this.cap.color.set(col); for (const n in this.sl) { const m = this.sl[n]; m.map.dispose(); m.map = this.tex(+n) } }
  tex(n) { return canvas(192, 128, (g, w, h) => { g.fillStyle = this.col; g.fillRect(0, 0, w, h); g.fillStyle = this.trim; g.fillRect(0, h * .08, w, h * .09); g.fillRect(0, h * .83, w, h * .09); g.fillStyle = '#fffaf0'; g.font = '700 72px "Patrick Hand",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, w / 2, h * .54) }) }
  sleeve(n) { return this.sl[n] = this.sl[n] || new THREE.MeshStandardMaterial({ map: this.tex(n), roughness: .8 }) }
}
const sh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o };
class Fig {
  constructor(kit, n, face) {
    const r = this.root = new THREE.Group(), b = this.body = new THREE.Group(); r.add(b); this.kit = kit; b.position.y = .0285; b.add(sh(GEO.body, M.rubber)); const s = sh(GEO.sleeve, kit.sleeve(n)); s.position.y = -.0022; b.add(s);
    this.head = new THREE.Group(); this.head.position.y = .0192; const h = sh(GEO.head, FACES[face % FACES.length]); h.rotation.y = 0; const c = sh(GEO.cap, kit.cap), br = sh(GEO.brim, kit.cap); c.position.y = .0005; br.position.set(0, .0030, .0068); br.scale.set(1, 1, .9); this.head.add(h, c, br); b.add(this.head);
    const limb = (g, x, y, tip) => { const o = new THREE.Group(); o.position.set(x, y, 0); o.add(sh(g, M.match)); const t = sh(GEO.tip, tip); t.position.y = g === GEO.leg ? -.0165 : -.0160; o.add(t); b.add(o); return o };
    this.lL = limb(GEO.leg, .0046, -.0112, M.tip2); this.lR = limb(GEO.leg, -.0046, -.0112, M.tip2); this.aL = limb(GEO.arm, .0098, .0082, M.tip); this.aR = limb(GEO.arm, -.0098, .0082, M.tip); this.t = Math.random() * 9; this.p = V(); this.face = 0; this.sp = 0; this.goal = null; this.mood = 'idle'; this.mt = 0; this.home = V(); this.sw = 0;
  }
  put(x, z, f) { this.p.set(x, 0, z); this.home.copy(this.p); this.face = f; this.goal = null; this.sp = 0; this.root.position.copy(this.p); this.root.rotation.y = f }
  giveBat() { const b = this.bat = new THREE.Group(); b.add(sh(GEO.bat, M.bat), sh(GEO.grip, M.tip2)); b.position.y = -.0158; this.aR.add(b) }
  to(x, z, v = .16) { this.goal = { x, z, v } }
  set(m) { if (this.mood !== m) { this.mood = m; this.mt = 0 } }
  update(dt, look) {
    this.t += dt; this.mt += dt; const g = this.goal; let run = 0;
    if (g) { const dx = g.x - this.p.x, dz = g.z - this.p.z, d = Math.hypot(dx, dz); this.sp = damp(this.sp, d > .004 ? g.v : 0, 12, dt); if (d > .004) { const s = Math.min(d, this.sp * dt); this.p.x += dx / d * s; this.p.z += dz / d * s; this.turn(Math.atan2(dx, dz), dt, 12); run = 1 } else { this.goal = null; if (g.done) g.done() } } else { this.sp = damp(this.sp, 0, 12, dt); if (look) this.turn(Math.atan2(look.x - this.p.x, look.z - this.p.z), dt, 5) }
    const ph = this.t * 17, w = clamp(this.sp / .12, 0, 1) * run; let y = Math.abs(Math.sin(ph)) * .004 * w, lean = .22 * w, aL = -Math.sin(ph) * .9 * w, aR = Math.sin(ph) * .9 * w, zL = .25, zR = -.25, lL = Math.sin(ph) * .85 * w, lR = -Math.sin(ph) * .85 * w, roll = Math.sin(this.t * 1.7) * .03 * (1 - w), hy = Math.sin(this.t * .7) * .3 * (1 - w);
    const m = this.mt; if (this.mood === 'cheer') { y += Math.abs(Math.sin(m * 9 + this.home.x * 20)) * .014; aL = aR = 2.9 + Math.sin(m * 14) * .25; zL = .35; zR = -.35 } else if (this.mood === 'sad') { lean = .25; aL = aR = -.1; hy = Math.sin(m * 3) * .35; this.head.rotation.x = damp(this.head.rotation.x, .5, 6, dt) } else if (this.mood === 'ready') { lean = .30; y -= .0018 + Math.abs(Math.sin(m * 5)) * .0012; aL = aR = -.9; zL = .1; zR = -.1 } else if (this.mood === 'catch') { aL = aR = -2.6; zL = -.25; zR = .25; y += Math.sin(clamp(m * 4, 0, 1) * Math.PI) * .016 } if (this.mood !== 'sad') this.head.rotation.x = damp(this.head.rotation.x, 0, 6, dt);
    const o = this.pose; if (o) { if (o.aR != null) { aR = o.aR; zR = o.zR ?? zR } if (o.aL != null) { aL = o.aL; zL = o.zL ?? zL } if (o.lean != null) lean = o.lean; if (o.y) y += o.y; if (o.roll != null) roll = o.roll }
    this.root.position.set(this.p.x, 0, this.p.z); this.root.rotation.y = this.face; this.body.position.y = .0285 + y; this.body.rotation.set(lean, o && o.tw || 0, roll); this.head.rotation.y = hy; this.lL.rotation.x = lL - lean * .7; this.lR.rotation.x = lR - lean * .7; this.aL.rotation.set(aL, 0, zL); this.aR.rotation.set(aR, 0, zR);
  }
  turn(a, dt, k) { let d = (a - this.face) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; this.face += d * (1 - Math.exp(-k * dt)) }
}

class Wicket {
  constructor(z) { this.g = new THREE.Group(); this.g.position.z = z; this.s = []; for (let i = -1; i <= 1; i++) { const o = new THREE.Group(), a = sh(GEO.stump, M.match), t = sh(GEO.stip, M.tip); t.position.y = .0142; o.add(a, t); this.s.push({ o, x: i * .0042, y: .014, z: 0, k: 0 }); this.g.add(o) } for (const s of [-1, 1]) { const o = sh(GEO.bail, M.bail); this.s.push({ o, x: s * .0021, y: .0292, z: 0, k: 1 }); this.g.add(o) } this.reset() }
  reset() { for (const s of this.s) { s.o.position.set(s.x, s.y, s.z); s.o.rotation.set(0, 0, s.k ? Math.PI / 2 : 0); s.v = null } this.hit = 0 }
  smash(dir) { this.hit = 1; this.s.forEach((s, i) => { const k = s.k ? 1.5 : 1; s.v = V((Math.random() - .5) * .14 * k, (.18 + Math.random() * .22) * k, dir * (.12 + Math.random() * .22) * k); s.w = V(dir * (6 + Math.random() * 14), Math.random() * 6 - 3, (Math.random() - .5) * 16) }) }
  update(dt) { if (!this.hit) return; for (const s of this.s) { if (!s.v) continue; s.v.y -= G * dt; s.o.position.addScaledVector(s.v, dt); s.o.rotation.x += s.w.x * dt; s.o.rotation.z += s.w.z * dt; const r = s.k ? .0009 : .0016; if (s.o.position.y < r) { s.o.position.y = r; if (Math.abs(s.v.y) < .05) { s.v.y = 0; s.w.multiplyScalar(.6); s.v.multiplyScalar(.7); s.o.rotation.x += (Math.PI / 2 * Math.sign(s.o.rotation.x || 1) - s.o.rotation.x) * .3 * (s.k ? 0 : 1) } else { s.v.y *= -.42; s.v.x *= .7; s.v.z *= .7; s.w.multiplyScalar(.7) } } } }
}

// ---------------------------------------------------------------- pencils and crayons that watch the match
class Crowd {
  constructor(n) {
    const pc = ['#e23b30', '#f0b41f', '#2f8f4e', '#2b62c4', '#f07b2a', '#8a46b0', '#e8588f', '#1fa3a3', '#f2e6c8', '#4a4f5c'], body = new THREE.CylinderGeometry(.0052, .0052, .046, 6).toNonIndexed(), cone = new THREE.ConeGeometry(.0052, .012, 6), nib = new THREE.ConeGeometry(.0019, .0044, 6), eye = new THREE.SphereGeometry(.00125, 8, 6); body.computeVertexNormals(); body.translate(0, .023, 0); cone.translate(0, .052, 0); nib.translate(0, .0562, 0);
    this.n = n; this.at = []; for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, k = i >> 1, row = k % 2, a = (Math.floor(k / 2) / Math.max(1, Math.ceil(n / 4) - 1) - .5) * 1.75, r = 1.13 + row * .075; this.at.push({ x: side * Math.cos(a) * RX * r, z: Math.sin(a) * RZ * r * 1.05 + .005, h: .82 + Math.random() * .36, p: Math.random() * 9, f: Math.atan2(-side * Math.cos(a) * RX, -Math.sin(a) * RZ) }) }
    const im = (g, m, c = n) => { const o = new THREE.InstancedMesh(g, m, c); o.castShadow = true; o.frustumCulled = false; return o }; this.b = im(body, std('#ffffff', .38)); this.c = im(cone, std('#e6c394', .8)); this.k = im(nib, std('#ffffff', .5)); this.e = im(eye, std('#15110f', .2), n * 2); this.e.castShadow = false; const c = new THREE.Color(); this.at.forEach((a, i) => { c.set(pc[(i * 7 + (i >> 3)) % pc.length]); this.b.setColorAt(i, c); this.k.setColorAt(i, c) }); this.g = new THREE.Group(); this.g.add(this.b, this.c, this.k, this.e); this.joy = 0; this.t = 0; this.update(0);
  }
  update(dt) {
    this.t += dt; this.joy = Math.max(0, this.joy - dt * .42); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(), s = V();
    for (let i = 0; i < this.n; i++) { const a = this.at[i], j = Math.min(1, this.joy), hop = Math.abs(Math.sin(this.t * 8.5 + a.p)) * .018 * j + Math.abs(Math.sin(this.t * 1.3 + a.p)) * .0008; p.set(a.x, hop, a.z); q.setFromEuler(e.set(Math.sin(this.t * 1.1 + a.p) * .03, a.f, Math.sin(this.t * (1.4 + j * 7) + a.p) * (.04 + .12 * j), 'YXZ')); s.set(1, a.h, 1); m.compose(p, q, s); this.b.setMatrixAt(i, m); this.c.setMatrixAt(i, m); this.k.setMatrixAt(i, m); for (const k of [0, 1]) { s.set(1, 1.25, .7); m.compose(V((k ? 1 : -1) * .0021, .034 * a.h, .0046).applyQuaternion(q).add(p), q, s); this.e.setMatrixAt(i * 2 + k, m) } } for (const o of [this.b, this.c, this.k, this.e]) o.instanceMatrix.needsUpdate = true;
  }
}

// where the eight fielders stand, for a batter at the near end hitting away from us (turned round for the other end)
const FIELD = [[.10, -.155], [-.11, -.15], [.215, -.04], [-.22, -.03], [.14, .085], [-.15, .09], [.045, -.20], [-.03, .165]];
const DIRS = { 1: [.55, -.6, 1.2], 2: [.95, -1.0, .3], 3: [1.25, -1.2, -.35], 4: [.42, -.48, 1.0, -.95], 5: [.28, -.75, .8], 6: [.18, -.25, .62, -.6] };   // gaps, radians from straight

export class Toys {
  constructor(crowd = 40) {
    const g = this.g = new THREE.Group(); this.kA = new Kit('#2456b0', '#ffd35a'); this.kB = new Kit('#b3242f', '#ffffff');
    // the ruler
    const rt = canvas(1024, 128, (c, w, h) => { c.fillStyle = '#e6bb72'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(140,88,36,${Math.random() * .13})`; c.fillRect(0, Math.random() * h, w, 1 + Math.random() * 2) } c.fillStyle = '#2a1c10'; for (let i = 0; i <= 240; i++) { const x = 32 + i * 4; c.fillRect(x, 0, 1.6, i % 10 ? i % 5 ? 16 : 24 : 34) } c.font = '600 26px "Mukta",sans-serif'; c.textAlign = 'center'; for (let i = 0; i <= 24; i++) c.fillText(i, 32 + i * 40, 62); c.font = '700 24px "Mukta",sans-serif'; c.fillText('LAST BENCH   24 cm', w / 2, 108); c.strokeStyle = '#ffffff'; c.lineWidth = 6; for (const x of [132, w - 132]) { c.beginPath(); c.moveTo(x, 4); c.lineTo(x, h - 4); c.stroke() } }), rm = new THREE.MeshStandardMaterial({ map: rt, roughness: .38 }), side = std('#c99a55', .6), ruler = new THREE.Mesh(new THREE.BoxGeometry(.258, .0024, .034), [side, side, rm, side, side, side]); ruler.rotation.y = Math.PI / 2; ruler.position.y = .0030; ruler.receiveShadow = ruler.castShadow = true; g.add(ruler); this.Y = .0042;
    // the rope: cotton thread laid round the edge, twisted
    class Oval extends THREE.Curve { getPoint(t, o = V()) { const a = t * TAU; return o.set(Math.cos(a) * RX * (1 + .004 * Math.sin(a * 9)), .0040 + .0005 * Math.sin(a * 5), Math.sin(a) * RZ * (1 + .005 * Math.sin(a * 7 + 1))) } } const tw = canvas(64, 64, (c, w, h) => { c.fillStyle = '#f5efe0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a89c84'; c.lineWidth = 7; for (let i = -1; i < 3; i++) { c.beginPath(); c.moveTo(0, i * 32 + 32); c.lineTo(w, i * 32 - 0); c.stroke() } }); tw.wrapS = tw.wrapT = THREE.RepeatWrapping; tw.repeat.set(190, 1); const rope = new THREE.Mesh(new THREE.TubeGeometry(new Oval(), 260, .0024, 8, true), new THREE.MeshStandardMaterial({ map: tw, roughness: .95 })); rope.castShadow = rope.receiveShadow = true; g.add(rope);
    this.w = [new Wicket(END), new Wicket(-END)]; this.w.forEach(w => { w.g.position.y = this.Y; g.add(w.g) }); this.crowd = new Crowd(crowd); g.add(this.crowd.g);
    // batting pair in kit A or B, everyone else in the other
    this.bats = [0, 1].map(i => { const f = new Fig(this.kA, [7, 10][i], i + 1); f.giveBat(); g.add(f.root); return f }); this.bowl = new Fig(this.kB, 3, 0); this.keep = new Fig(this.kB, 1, 3); g.add(this.bowl.root, this.keep.root); this.fld = FIELD.map((p, i) => { const f = new Fig(this.kB, [4, 5, 8, 9, 11, 12, 14, 18][i], i); g.add(f.root); return f });
    this.ball = sh(GEO.ball, M.ball); g.add(this.ball); this.bp = this.ball.position; this.bp.set(.02, .01, 0); this.trail = []; this.flagG = new THREE.Group(); const pole = sh(new THREE.CylinderGeometry(.0009, .0009, .052, 6), M.match); pole.position.y = .026; this.flagT = {}; this.flag = new THREE.Mesh(new THREE.PlaneGeometry(.026, .020, 6, 1), std('#ffffff', .8, 0, { side: THREE.DoubleSide })); this.flag.castShadow = true; this.flag.position.set(.0135, .042, 0); this.flagG.add(pole, this.flag); this.flagG.visible = false; g.add(this.flagG);
    this.end = 1; this.act = null; this.t = 0; this.dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(240), 3)), new THREE.PointsMaterial({ size: .0035, color: '#fff4cf', transparent: true, opacity: 0, depthWrite: false })); this.dust.frustumCulled = false; this.dv = Array.from({ length: 80 }, () => V()); g.add(this.dust); this.setEnd(1);
  }
  // near = the side at our end is batting. near side always wears colour a
  teams(a, at, b, bt) { this.ca = [a, at]; this.cb = [b, bt]; this.setEnd(this.end) }
  setEnd(near) { this.end = near ? 1 : -1; if (this.ca) { const [x, y] = near ? [this.ca, this.cb] : [this.cb, this.ca]; this.kA.set(...x); this.kB.set(...y) } this.home(true) }
  flip(x, z) { return [x * this.end, z * this.end] }
  home(now) {
    const e = this.end, B = this.bats, put = (f, x, z, a) => { [x, z] = this.flip(x, z); if (now) f.put(x, z, a + (e < 0 ? Math.PI : 0)); else { f.home.set(x, 0, z); if (Math.hypot(f.p.x - x, f.p.z - z) > .004) f.to(x, z, .2) } f.pose = null; f.set('idle') };
    put(B[0], .0125, END - .012, Math.PI); put(B[1], -.022, -END + .006, 0); put(this.bowl, .012, -END - .075, 0); put(this.keep, 0, END + .045, Math.PI); this.fld.forEach((f, i) => put(f, ...FIELD[i], Math.atan2(-FIELD[i][0], -FIELD[i][1]))); this.keep.set('ready'); B[0].pose = this.stance(0); this.w.forEach(w => w.reset()); this.ball.visible = true; this.setGuard(this.gn); this.bp.set(...(() => { const [x, z] = this.flip(.006, -END - .075); return [x, .03, z] })()); this.held = this.bowl;
  }
  stance(s) { return { aR: lerp(-.25, -2.5, s), zR: .25, aL: lerp(-.25, -2.3, s), zL: -.3, lean: .16, tw: .9 } }
  setGuard(n) {
    this.gn = n; const ok = n != null && n > 0; this.flagG.visible = ok; this.gf = null; if (!ok) return; const a = DIRS[n][0], r = n >= 4 ? .9 : .55 + n * .07, x = Math.sin(a) * RX * r, z = END - Math.cos(a) * (RZ * .9 + END) * (n >= 4 ? .92 : .35 + n * .13), f = this.gf = this.fld[n >= 4 ? 0 : 2], [wx, wz] = this.flip(x, z); f.home.set(wx, 0, wz); f.to(wx, wz, .22); this.flagG.position.set(wx + .016, .001, wz); this.flag.material = this.flagT[n] = this.flagT[n] || std('#ffffff', .8, 0, { side: THREE.DoubleSide, map: canvas(128, 96, (c, w, h) => { c.fillStyle = '#ffd23c'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b2a66'; c.font = '700 84px "Patrick Hand",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, w / 2, h * .55) }) }); this.ga = a; this.gd = Math.hypot(x, z - END);
  }
  // r: {out, runs, guarded, stolen}. Calls on(event) at the moments the sound and the camera care about
  play(r, on = () => { }) {
    const a = this.act = { r, on, t: 0, ph: 0, T: 1.05, hit: .74 }; this.bowl.set('idle'); a.how = r.out ? (Math.random() < .55 ? 'bowled' : 'caught') : r.runs === 0 ? 'block' : 'hit'; const n = clamp(r.runs, 1, 6), L = DIRS[n]; a.n = r.runs; a.big = r.runs >= 6; a.four = r.runs === 4 || r.runs === 5; let ang = L[Math.floor(Math.random() * L.length)] + (Math.random() - .5) * .14; if (r.guarded && this.gf) ang = this.ga; a.ang = ang; this.last = null;
    a.dist = a.how === 'block' ? .03 : a.how === 'caught' ? 0 : a.big ? .62 : a.four ? .47 : r.guarded ? this.gd : .15 + .04 * r.runs; if (a.how === 'caught') { const f = a.f = this.fld[[0, 1, 2, 3, 6][Math.floor(Math.random() * 5)]], dx = f.p.x * this.end, dz = f.p.z * this.end - END; a.ang = Math.atan2(dx, -dz); a.dist = Math.hypot(dx, dz) }
    a.len = a.how === 'bowled' ? 2.1 : a.how === 'caught' ? 2.5 : a.how === 'block' ? 1.6 : a.big ? 2.75 : a.four ? 2.5 : 1.75 + Math.min(3, r.runs) * .42; a.done = a.T + a.len - .6; return a.done / CFG.deskRate;
  }
  burst(p, col = '#fff4cf', v = .35) { const a = this.dust.geometry.attributes.position; for (let i = 0; i < 80; i++) { a.setXYZ(i, p.x, p.y, p.z); const q = Math.random() * TAU, e = Math.random(); this.dv[i].set(Math.cos(q) * v * e, Math.random() * v * 1.1, Math.sin(q) * v * e) } this.dust.material.color.set(col); this.dust.material.opacity = 1 }
  world(ang, d, out = V()) { const [x, z] = this.flip(Math.sin(ang) * d, END - .012 - Math.cos(ang) * d); return out.set(x, 0, z) }
  update(dt) {
    dt *= CFG.deskRate; this.t += dt; const a = this.act, e = this.end, B = this.bats, b = this.bp;
    if (a) {
      const t0 = a.t; a.t += dt; const t = a.t, T = a.T, rel = .62, at = (k, f) => { if (t0 < k && t >= k) f() };
      if (t < rel + .5) { const u = clamp(t / rel, 0, 1), z = lerp(-END - .075, -END - .006, u); const [x, zz] = this.flip(.012, z); this.bowl.p.set(x, 0, zz); this.bowl.sp = t < rel ? .2 : .05; this.bowl.pose = { aR: t < .35 ? -.5 : lerp(-.5, -6.6, ss((t - .35) / .40)), lean: .15 + .3 * ss((t - .5) / .2), y: t < rel ? Math.abs(Math.sin(t * 16)) * .004 : 0 }; this.bowl.face = e > 0 ? 0 : Math.PI; this.bowl.lL.rotation.x = Math.sin(t * 16) }
      if (t < rel) { this.bowl.aR.updateWorldMatrix(true, false); const p = V(0, -.0185, 0).applyMatrix4(this.bowl.aR.matrixWorld); this.g.worldToLocal(p); b.copy(p) } else if (t < T) { const u = (t - rel) / (T - rel), bo = .66, [x, z] = this.flip(lerp(.012, .004, u), lerp(-END, END - .014, u)), y = u < bo ? lerp(.045, .006, (u / bo) ** 1.6) : .006 + .012 * Math.sin((u - bo) / (1 - bo) * 1.6); b.set(x, y + this.Y, z) }
      at(rel + (T - rel) * .66, () => { this.burst(b, '#ffffff', .06); a.on('bounce') });
      // the batter
      const sw = clamp((t - T + .22) / .30, 0, 1), lift = ss((t - .25) / .45); B[0].pose = t < T + .55 ? (a.how === 'block' ? { aR: -.55 * lift, zR: .2, aL: -.5 * lift, zL: -.25, lean: .28, tw: .5 } : { aR: sw < .55 ? lerp(-2.5 * lift, .1, ss(sw / .55)) : lerp(.1, -2.7, ss((sw - .55) / .45)), zR: lerp(.25, .5, sw), aL: lerp(-2.3 * lift, -2.2, sw), zL: -.35, lean: .16, tw: lerp(.9, -.9, ss(sw)) }) : null;
      at(T, () => { if (a.how === 'bowled') { this.w[e > 0 ? 0 : 1].smash(e); this.burst(V(0, .02, END * e), '#ffe9b0', .3); a.on('bowled') } else { this.burst(b, a.big ? '#ffd23c' : '#fff4cf', a.big ? .5 : .22); a.on(a.how === 'block' ? 'block' : 'hit') } });
      if (t >= T) {
        const s = t - T;
        if (a.how === 'bowled') { const [x, z] = this.flip(.004 + s * .02, END + Math.min(.05, s * .16)); b.set(x, .006 + Math.abs(Math.sin(s * 8)) * .012 * Math.exp(-s * 3), z) }
        else if (a.how === 'caught') { const D = 1.05, u = clamp(s / D, 0, 1); this.world(a.ang, a.dist * u, b); b.y = .01 + .20 * 4 * u * (1 - u) + .045 * u; a.f.goal = null; if (s > D - .28) a.f.set('catch'); at(T + D, () => { this.held = a.f; a.on('caught') }); if (u >= 1) { b.copy(a.f.p); b.y = .058 } }
        else if (a.how === 'block') { const u = 1 - Math.exp(-s * 5); this.world(a.ang * .5, a.dist * u + .004, b); b.y = .0062 + Math.abs(Math.sin(s * 14)) * .006 * Math.exp(-s * 6) }
        else if (a.big) { const D = 1.35, u = s / D; this.world(a.ang, a.dist * u * 1.05, b); b.y = .01 + .31 * 4 * u * (1 - u) * (u < 1 ? 1 : 2.4); if (a.n > 6) b.y *= 1.25; at(T + .78, () => a.on('six')) }
        else {
          const D = a.four ? 1.5 : .85 + a.dist, k = 3 / D, u = (1 - Math.exp(-s * k * .8)) / (1 - Math.exp(-2.4)); let d = a.dist * Math.min(u, 1.02); if (a.n === 5) { const q = clamp(s / .55, 0, 1); this.world(a.ang, d, b); b.y = .006 + (q < 1 ? .09 * 4 * q * (1 - q) : Math.abs(Math.sin((s - .55) * 7)) * .035 * Math.exp(-(s - .55) * 2)) } else { this.world(a.ang, d, b); b.y = .0062 + Math.abs(Math.sin(s * 11)) * .010 * Math.exp(-s * 3.5) } const q = Math.hypot(b.x / RX, b.z / RZ); if (a.four && !a.crossed && q > 1) { a.crossed = 1; this.burst(b, '#ffffff', .2); a.on('four') }
          if (!a.ch) { let bd = 9, tg = this.world(a.ang, Math.min(a.dist, .30)); for (const f of this.fld) { const d2 = Math.hypot(f.p.x - tg.x, f.p.z - tg.z); if (d2 < bd) { bd = d2; a.ch = f } } if (!(a.r.guarded && a.ch === this.gf)) a.ch.to(tg.x, tg.z, a.four ? .22 : clamp(bd / .9, .05, .3)) }
          if (!a.four && !a.back && s > D * .95) { a.back = s; a.from = b.clone(); a.on('field') } if (a.back) { const q = clamp((s - a.back) / .42, 0, 1); b.lerpVectors(a.from, V(0, .02, (END + .03) * e), q); b.y = .01 + .05 * 4 * q * (1 - q) + .02 * q }
        }
        // the batters run, or stand and watch
        if (a.how === 'hit' && !a.four && !a.big && s > .2) { const n = a.r.guarded ? 1 : Math.min(3, a.n), u = clamp((s - .2) / (n * .44 + .05), 0, 1) * n, leg = Math.floor(u), f = u - leg, k = leg % 2 ? 1 - ss(f) : ss(f), go = u < n; const run = (g, x, z0, z1, up) => { const [wx, wz] = this.flip(x, lerp(z0, z1, k)); g.p.set(wx, 0, wz); g.sp = go ? .2 : 0; g.goal = go ? { x: wx, z: wz + (up ^ (leg % 2) ? -1 : 1) * e * .02, v: .0001 } : null; if (go) { g.face = ((up ^ (leg % 2)) ? Math.PI : 0) + (e < 0 ? Math.PI : 0); g.sp = .2 } }; B[0].pose = B[1].pose = null; run(B[0], .020, END - .010, -END + .010, 1); run(B[1], -.022, -END + .006, END - .006, 0) }
        at(T + .5, () => { const out = a.r.out, side = a.how === 'bowled' || a.how === 'caught' || a.big || a.four; if (!side) return; if (out && a.how === 'caught') return; (out ? [this.bowl, this.keep, ...this.fld] : B).forEach(f => { f.pose = null; f.set('cheer') }); (out ? [B[0]] : [this.bowl]).forEach(f => { f.pose = null; f.set('sad') }); this.crowd.joy = out || a.big ? 1.8 : 1.2 });
        if (a.how === 'caught') at(T + 1.3, () => { [this.bowl, this.keep, ...this.fld].forEach(f => { f.pose = null; f.set('cheer') }); B[0].pose = null; B[0].set('sad'); this.crowd.joy = 1.8 });
      }
      if (t > a.done + .25 && !a.fin) { a.fin = 1; a.on('end') } if (t > a.T + a.len) { this.act = null; this.home(false) }
    } else if (this.held === this.bowl) { const [x, z] = [this.bowl.p.x, this.bowl.p.z]; b.set(x - .010 * e, .020, z + .002 * e) }
    const look = a && a.t > a.T ? b : V(0, 0, 0); B.forEach((f, i) => f.update(dt, f.goal || a ? null : V(0, 0, i ? END * e : -END * e))); this.bowl.update(dt, a && a.t < a.T + .3 ? null : look); this.keep.update(dt, V(0, 0, 0)); this.fld.forEach(f => f.update(dt, look)); this.w.forEach(w => w.update(dt)); this.crowd.update(dt); this.ball.rotation.x += dt * 14;
    if (this.flagG.visible) { const p = this.flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(this.t * 5 + p.getX(i) * 190) * .0022 * (p.getX(i) + .013) / .026); p.needsUpdate = true }
    const d = this.dust; if (d.material.opacity > 0) { const p = d.geometry.attributes.position; for (let i = 0; i < 80; i++) { this.dv[i].y -= 1.2 * dt; p.setXYZ(i, p.getX(i) + this.dv[i].x * dt, Math.max(.003, p.getY(i) + this.dv[i].y * dt), p.getZ(i) + this.dv[i].z * dt) } p.needsUpdate = true; d.material.opacity = Math.max(0, d.material.opacity - dt * 1.7) }
  }
}
