// A motorbike with its rider, and the little car. The paint is worked out from the shape, so any colours fit.
// A rider is a set of targets (hips, back, hands, feet); a stunt is just another set, and the body travels between them.
import * as THREE from 'three';
import { mat, AIR } from './gfx.js?v=1';
import { shape, paint, merge } from './geo.js?v=1';
import { Person, loadModel, damp } from './person.js?v=1';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (v, a, b) => Math.max(a, Math.min(b, v)), E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const PARTS = `uniform vec3 c0, c1, c2; uniform float lit; varying vec3 oP; varying vec4 vK;`;
// ck.b holds the part: 0 paint, 1 rubber, 2 chrome, 3 cast metal, 4 black metal, 5 leather, 6 lamp, 7 tail lamp, 8 window, 9 white
function metal(u, stripe, key) {
  return mat(new THREE.MeshStandardMaterial({ roughness: .4, envMapIntensity: 1.35 }), s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ck; varying vec3 oP; varying vec4 vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\noP = position; vK = ck;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D cloudT;\n' + PARTS).replace('#include <color_fragment>', `
      float part = floor(vK.b * 10.2 + .5), rg = .28, mt = 0.; vec3 a = c0, em = vec3(0.), p = oP; float ax = abs(p.x), dirt = texture2D(cloudT, p.zy * 1.3 + p.x).g;
      if (part < .5) { rg = .22; ${stripe} }
      else if (part < 1.5) { a = vec3(.022) + .03 * smoothstep(.5, .8, dirt); rg = .82; }
      else if (part < 2.5) { a = vec3(.78, .76, .73); rg = .12 + .12 * dirt; mt = 1.; }
      else if (part < 3.5) { a = vec3(.42, .41, .40) * (.75 + .4 * dirt); rg = .42; mt = .85; }
      else if (part < 4.5) { a = vec3(.026); rg = .36; mt = .2; }
      else if (part < 5.5) { a = c2 * (.9 + .25 * dirt); rg = .5; }
      else if (part < 6.5) { a = vec3(.9, .85, .7); rg = .08; em = vec3(1., .82, .52) * (1.6 + 9. * lit); }
      else if (part < 7.5) { a = vec3(.5, .01, .01); rg = .15; em = vec3(1., .03, .01) * 2.4; }
      else if (part < 8.5) { a = vec3(.03, .04, .045); rg = .06; mt = .1; }
      else { a = vec3(.86, .84, .78); rg = .4; }
      diffuseColor.rgb = a;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rg;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mt;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += em;').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vK.r; reflectedLight.indirectSpecular *= smoothstep(.05, .75, vK.r); reflectedLight.directDiffuse *= .5 + .5 * vK.r;');
  }, key);
}
const BIKE_PAINT = `float sw = p.y - .845 - .06 * sin(p.z * 9. + 1.); if (p.z > -.14 && p.z < .38 && p.y > .74) { a = mix(a, c1, smoothstep(.026, .021, abs(sw)) * step(.05, ax)); a = mix(a, c1, smoothstep(.006, .003, abs(sw + .04)) * step(.05, ax)); a = mix(a, vec3(.7), smoothstep(-.05, -.055, p.y - .82) * step(.09, ax) * 0.); } else if (ax < .012) a = c1; if (p.y > .45 && p.y < .67 && p.z < 0. && ax > .11) { vec2 q = vec2(p.z + .20, p.y - .56); a = mix(a, c1, smoothstep(.078, .073, length(q)) - smoothstep(.062, .057, length(q))); }`;
const CAR_PAINT = `float up = p.y - .56; a = mix(c2, c0, smoothstep(-.008, .008, up)); a = mix(a, c1, smoothstep(.022, .017, abs(up))); if (p.y > .8) a = mix(c0, c1, step(.5, fract(p.x * 2.8 + .25)) * step(1.2, p.y)); if (p.y > .55 && ax > .6) { vec2 q = vec2(p.z * 1. + .42, p.y - .72); float d = length(q); a = mix(a, c1, smoothstep(.135, .130, d)); a = mix(a, c0, smoothstep(.105, .10, d)); float an = atan(q.y, q.x), k = abs(fract(an / 6.2831853 * 5. + .25) - .5) * 2.; a = mix(a, vec3(.95, .9, .75), smoothstep(.01, -.01, d - mix(.04, .092, 1. - k))); }`;
const lookU = c => ({ c0: { value: new THREE.Color(c[0]) }, c1: { value: new THREE.Color(c[1]) }, c2: { value: new THREE.Color(c[2]) }, lit: { value: 0 } });

// hips: place, turn · back: bend forward, twist, side · head: nod, turn · hands, feet: place; grip = holds the bar · knee: which way they point
const SEAT = [0, .915, -.36], PEG = s => [s * .215, .325, .0], KN = s => [s * .42, .35, 1];
const P0 = { hip: SEAT, hr: [.16, 0, 0], bk: [.30, 0, 0], hd: [-.25, 0], L: null, R: null, fL: PEG(1), fR: PEG(-1), kL: KN(1), kR: KN(-1), ft: 0 };
const POSES = [P0,
  { ...P0, bk: [.12, -.12, -.05], hd: [-.12, -.35], R: [-.46, 1.86, -.02] },
  { ...P0, hr: [-.04, 0, 0], bk: [-.08, 0, 0], hd: [-.12, 0], L: [.80, 1.56, -.32], R: [-.80, 1.56, -.32] },
  { ...P0, hip: [-.06, .93, -.36], hr: [-.02, -1.35, 0], bk: [-.05, .1, 0], hd: [-.05, .75], L: [-.12, 1.62, .42], R: [-.16, 1.62, -1.16], fL: [-.42, .46, -.22], fR: [-.44, .46, -.44], kL: [-1, .5, .1], kR: [-1, .5, -.1] },
  { ...P0, hip: [0, .90, -.20], hr: [-1.02, 0, 0], bk: [-.36, 0, 0], hd: [.55, 0], L: [.62, 1.0, -1.02], R: [-.62, 1.0, -1.02], fL: [.20, 1.10, .34], fR: [-.20, 1.10, .34], kL: [.35, 1, .3], kR: [-.35, 1, .3] },
  { ...P0, hip: [0, 1.70, -.34], hr: [.02, 0, 0], bk: [-.05, 0, 0], hd: [-.08, 0], L: [.82, 2.30, -.42], R: [-.82, 2.30, -.42], fL: [.085, .925, -.20], fR: [-.085, .925, -.50], kL: [.25, .1, 1], kR: [-.25, .1, 1] },
];
const SLIDE = { ...P0, hip: [.0, .16, -.3], hr: [-.55, 0, 0], bk: [-.05, 0, 0], hd: [.35, 0], L: [.55, 1.0, -.2], R: [-.55, 1.0, -.2], fL: [.22, .16, .55], fR: [-.2, .22, .45], kL: [.3, 1, .2], kR: [-.3, 1, .2] };
const flat = p => [...p.hip, ...p.hr, ...p.bk, ...p.hd, ...p.fL, ...p.fR, ...p.kL, ...p.kR];

class Rider extends Person {
  constructor(gltf, helmet, col) {
    super(gltf, { scale: .98 }); this.c = flat(P0); this.hL = V(.33, 1.07, .27); this.hR = V(-.33, 1.07, .27); this.gL = this.gR = 1; this.t = Math.random() * 9;
    // the helmet sits on the skull, wherever this person's skull is
    const lo = V(9, 9, 9), hi = V(-9, -9, -9), hb = this.B.head, w = V(); this.obj.updateMatrixWorld(true); hb.getWorldPosition(w); this.root.worldToLocal(w); this.obj.traverse(o => { if (o.isSkinnedMesh && o.material.name === 'skin') { const p = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, hi_ = o.skeleton.bones.indexOf(hb); for (let i = 0; i < p.count; i++) if (si.getX(i) === hi_ && sw.getX(i) > .85) { const v = V().fromBufferAttribute(p, i); lo.min(v); hi.max(v) } } if (o.material && o.material.name === 'hair') o.visible = false });
    this.hu = lookU([col[3], col[1], '#1a120e']); this.hm = metal(this.hu, 'float y = p.y; a = mix(a, c1, smoothstep(.016, .013, abs(ax - .030)));', 'helm'); const h = this.helmet = new THREE.Mesh(helmet, this.hm); h.castShadow = true; h.frustumCulled = false; const W = (hi.x - lo.x) / 2, k = W / .108; h.scale.set(k * 1.02, k * 1.06, k * 1.06); h.position.set(0, hi.y - .128 * k, (lo.z + hi.z) / 2 - .008).sub(w); hb.add(h);
  }
  // stunt 0..5, lean -1..1, grab 0..1 with a direction, slide = off the bike
  pose(dt, { stunt = 0, lean = 0, tip = 0, bar = 0, grab = 0, gy = 0, slide = 0, hand = null, look = 0, bump = 0, fork }) {
    this.t += dt; const T = this.t, P = slide ? SLIDE : POSES[stunt], w = flat(P), c = this.c, f = 1 - Math.exp(-(slide ? 7 : 9.5) * dt); for (let i = 0; i < c.length; i++) c[i] += (w[i] - c[i]) * f; const sway = stunt > 1 ? tip : 0, B = this.B, br = Math.sin(T * 2.2) * .012;
    B.hips.position.set(c[0] + lean * .05 + sway * .05, c[1] + bump * .02 + (stunt === 5 ? Math.sin(T * 3.1) * .012 : 0), c[2]); B.hips.quaternion.copy(E(c[3], c[4], c[5] - sway * .20 - lean * .10)); const bx = c[6] / 3, by = c[7] / 3, bz = c[8] / 3; B.spine.rotation.set(bx + br, by, bz - sway * .16 - lean * .05); B.chest.rotation.set(bx, by, bz - sway * .16 - lean * .05); B.neck.rotation.set(bx + c[9] * .5, by + c[10] * .5 + look * .4, sway * .22 + lean * .1); B.head.rotation.set(c[9] * .5, c[10] * .5 + look * .5, sway * .2 + lean * .1);
    this.root.updateMatrixWorld(true);
    for (const s of ['L', 'R']) {
      const d = s === 'L' ? 1 : -1, H = s === 'L' ? this.hL : this.hR, tgt = _a, hh = hand && (hand.x > 0 ? 'L' : 'R') === s, free = P[s] || (s === 'R' && grab > .02) || hh; if (free) { if (P[s]) { tgt.set(...P[s]); tgt.y += -d * sway * .30 + Math.sin(T * 7 + d) * .025 * (stunt > 1 ? 1 : 0); tgt.x += sway * .05; if (stunt === 1) { tgt.x += Math.sin(T * 8) * .10; tgt.y += Math.cos(T * 16) * .02 } if (slide) { tgt.x += Math.sin(T * 13 + d) * .12; tgt.y += Math.cos(T * 11 + d * 2) * .12 } } else tgt.copy(H); if (s === 'R' && grab > .02) tgt.lerp(_b.set(-.62 - gy * .1, 1.55, .10), Math.min(1, grab)); if (hh) tgt.copy(hand) } else { tgt.set(d * .335, 1.072, .272).sub(fork.p).applyQuaternion(fork.q).add(fork.p) }
      const gr = free ? 0 : 1, k = 'g' + s; this[k] = damp(this[k], gr, 12, dt); H.lerp(tgt, 1 - Math.exp(-(gr && this[k] > .9 ? 60 : s === 'R' && grab > .3 ? 26 : 12) * dt)); let q = null; if (this[k] > .6) q = this.grip(s, _c.set(-d * .92, .0, .36).applyQuaternion(fork.q), H, _q); this.arm(s, H, q, _d.set(d * .95, stunt === 5 || stunt === 2 ? -.3 : -.65, -.55));
    }
    this.leg('L', _a.set(c[11], c[12], c[13]), _d.set(c[17], c[18], c[19]).normalize()); this.leg('R', _a.set(c[14], c[15], c[16]), _d.set(c[20], c[21], c[22]).normalize());
    this.blink -= dt; if (this.blink < -.14) this.blink = 1.6 + Math.random() * 3.4; const bl = this.blink < 0 ? Math.sin(-this.blink / .14 * Math.PI) : 0, want = [bl, .4, stunt > 1 ? .8 : slide ? .5 : .1, 0]; for (let i = 0; i < 4; i++) this.expr[i] = i ? damp(this.expr[i], want[i], 9, dt) : bl; if (this.faces) for (const m of this.faces) for (let i = 0; i < 4; i++) m.morphTargetInfluences[i] = this.expr[i];
  }
}
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _q = new THREE.Quaternion(), UP = V(0, 1, 0);

// a long scarf: a string of points that the wind drags backwards
class Scarf {
  constructor(col) { const n = this.n = 11; this.p = Array.from({ length: n }, () => V()); this.o = Array.from({ length: n }, () => V()); const G = this.geo = new THREE.BufferGeometry(); this.a = new Float32Array(n * 6); G.setAttribute('position', new THREE.BufferAttribute(this.a, 3)); const u = [], ix = []; for (let i = 0; i < n; i++) u.push(i / (n - 1), 0, i / (n - 1), 1); for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); G.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 6), 3)); G.setIndex(ix); this.m = mat(new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, roughness: .75 }), s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 sU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nsU = uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 sU;').replace('#include <map_fragment>', 'vec2 g = fract(vec2(sU.x * 14., sU.y * 3.)) - .5; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .9, .8), smoothstep(.2, .14, length(g * vec2(1., .8)))); diffuseColor.rgb *= 1. - .3 * step(.9, fract(sU.y + .05));') }, 'scarf'); this.o3 = new THREE.Mesh(G, this.m); this.o3.frustumCulled = false; this.o3.castShadow = true; this.on = false }
  update(dt, root, side, wind, t) { if (!this.on) { this.p.forEach((p, i) => { p.copy(root).addScaledVector(wind, i * .004); this.o[i].copy(p) }); this.on = true } dt = Math.min(dt, .033); const L = .085; this.p[0].copy(root); for (let i = 1; i < this.n; i++) { const p = this.p[i], o = this.o[i]; _a.copy(p).sub(o).multiplyScalar(.90); o.copy(p); p.add(_a).addScaledVector(wind, dt * dt * 9); p.y -= 9 * dt * dt; p.addScaledVector(side, Math.sin(t * 19 - i * .9) * .0035 * i * Math.min(1, wind.length() / 10)) } for (let k = 0; k < 3; k++) for (let i = 1; i < this.n; i++) { const a = this.p[i - 1], b = this.p[i]; _a.copy(b).sub(a); const d = _a.length() || 1e-4; b.copy(a).addScaledVector(_a, L / d) } for (let i = 0; i < this.n; i++) { const w = .055 + .02 * Math.sin(i * .8 + t * 6), p = this.p[i]; _b.copy(side).multiplyScalar(w); this.a.set([p.x + _b.x, p.y + _b.y, p.z + _b.z, p.x - _b.x, p.y - _b.y, p.z - _b.z], i * 6) } this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals() }
}

export class Bike {
  static async make(o) { const l = o.lod ? 1 : 0; const [b, f, w, h, p] = await Promise.all([shape('bike' + l), shape('fork' + l), shape('wheel' + l), shape('helmet'), loadModel(o.look)]); return new Bike(b, f, w, h, p, o) }
  constructor(bg, fg, wg, hg, gltf, { bike, scarf }) {
    const h = bg.userData; this.root = new THREE.Group(); this.lean = new THREE.Group(); this.root.add(this.lean); this.u = lookU(bike); const m = this.m = metal(this.u, BIKE_PAINT, 'bike'), add = (g, p) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; p.add(o); return o };
    this.machine = new THREE.Group(); this.lean.add(this.machine); add(bg, this.machine); this.piv = V(...h.steer.p); this.ax = V(...h.steer.a); this.fork = new THREE.Group(); this.machine.add(this.fork); const F = add(fg, this.fork); this.fork.position.copy(this.piv); F.position.copy(this.piv).negate(); this.wf = add(wg, this.fork); this.wf.position.set(...h.front).sub(this.piv); this.wr = add(wg, this.machine); this.wr.position.set(...h.rear); this.rad = h.r;
    this.man = new Rider(gltf, hg, bike); this.lean.add(this.man.root); this.fq = { p: this.piv, q: this.fork.quaternion }; this.scarf = new Scarf(scarf || bike[1]); this.k = 0; this.slide = 0; this.rock = 0;
  }
  paint(c) { ['c0', 'c1', 'c2'].forEach((k, i) => this.u[k].value.set(c[i])); this.man.hu.c0.value.set(c[3]); this.man.hu.c1.value.set(c[1]); this.scarf.m.color.set(c[1]) }
  // r = a rider from js/ride.js
  update(dt, r, hand) {
    const st = r.st || 0, dn = r.down ? 1 : 0; this.wf.rotation.x += r.v / this.rad * dt; this.wr.rotation.x += r.v / this.rad * dt; const turn = dn ? .7 : -r.turn * .22 - (st ? r.tip * .12 : 0) + (r.shock > 0 ? Math.sin(this.man.t * 47) * .10 : 0); this.fork.quaternion.setFromAxisAngle(this.ax, turn);
    this.slide = damp(this.slide, dn, 9, dt); this.machine.rotation.z = this.slide * 1.32 * (r.spin || 1); this.machine.position.set(this.slide * .8 * -(r.spin || 1), this.slide * .16, -this.slide * .3); this.grab = damp(this.grab || 0, r.grabT > 0 ? 1 : 0, r.grabT > 0 ? 30 : 8, dt); const b = r.shock > 0 ? Math.sin(this.man.t * 40) : 0;
    this.lean.rotation.set(0, 0, -(r.st ? r.tip * .5 : r.tip * .35) - r.turn * .20); this.lean.position.y = Math.abs(b) * .03; this.man.pose(dt, { stunt: st, lean: r.turn, tip: r.tip, grab: this.grab, slide: dn, hand, bump: b, fork: this.fq, look: r.turn * -.25 }); this.u.lit.value = damp(this.u.lit.value, AIR.pow.value < .5 ? 1 : .15, 6, dt);
  }
  cloth(dt, t) { const B = this.man.B.neck; B.getWorldPosition(_c); _e.set(1, 0, 0).applyQuaternion(this.lean.getWorldQuaternion(_q)); _d.set(0, 0, -1).applyQuaternion(_q); _c.addScaledVector(_d, .09).addScaledVector(UP, .03); return this.scarf.update(dt, _c, _e, _d.multiplyScalar(this.spd * 1.5 + 1), t) }
  headlight(p, q) { p.set(0, .865, .62); q.set(0, .35, 6); this.lean.localToWorld(p); this.lean.localToWorld(q) }
  free() { this.root.traverse(o => { if (o.skeleton) o.skeleton.dispose() }); this.root.removeFromParent(); this.scarf.o3.removeFromParent(); this.scarf.geo.dispose(); this.scarf.m.dispose(); this.m.dispose(); this.man.hm.dispose() }
}
export class Car {
  static async make() { const [b, w, p] = await Promise.all([shape('car'), shape('cwheel'), loadModel('chacha')]); return new Car(b, w, p) }
  constructor(bg, wg, gltf) {
    this.root = new THREE.Group(); this.lean = new THREE.Group(); this.root.add(this.lean); this.u = lookU(['#e8dcc0', '#c23a22', '#12756f']); const m = this.m = metal(this.u, CAR_PAINT, 'car'), add = (g, x, y, z) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.position.set(x, y, z); this.lean.add(o); return o }; add(bg, 0, 0, 0); this.w = []; for (const [x, y, z] of bg.userData.wheels) for (const s of [1, -1]) { const o = add(wg, s * x, y, z); if (s < 0) o.scale.x = -1; this.w.push(o) } this.fr = [this.w[0], this.w[1]]; this.scale = .92; this.lean.scale.setScalar(this.scale);
    const p = this.man = new Person(gltf, { scale: .96 }); this.lean.add(p.root); p.root.position.set(.02, 0, 0); this.hR = V(-.5, 1.2, .1); this.t = 0; this.out = 0;
  }
  update(dt, r) {
    this.t += dt; const T = this.t, p = this.man, B = p.B; for (const w of this.w) w.rotation.x += r.v / .27 * dt; for (const w of this.fr) w.rotation.y = -cl(r.a * 1.4, -.4, .4); this.lean.rotation.z = -r.a * .25; this.lean.position.y = Math.sin(T * 23) * .004; this.out = damp(this.out, r.note ? 1 : 0, 6, dt); const o = this.out; this.u.lit.value = damp(this.u.lit.value, AIR.pow.value < .5 ? 1 : .2, 6, dt);
    // Chacha drives with one hand; the other comes out of the window with a note
    B.hips.position.set(-.34 - o * .10, .70, -.30); B.hips.quaternion.copy(E(-.12, -o * .3, -o * .10)); B.spine.rotation.set(.06, -o * .15, -o * .14); B.chest.rotation.set(.04, -o * .15, -o * .14); B.neck.rotation.set(0, -.1 - o * .25, 0); B.head.rotation.set(0, -.15 - o * .35 + Math.sin(T * 1.7) * .1, .05); p.root.updateMatrixWorld(true); p.arm('L', _a.set(-.20, .93, .24), null, _d.set(.8, -.7, -.3)); this.hR.lerp(o > .05 ? _b.set(-1.02, 1.36 + Math.sin(T * 6) * .06, .12) : _b.set(-.56, .95, .1), 1 - Math.exp(-9 * dt)); p.arm('R', this.hR, null, _d.set(-.6, -.8, -.3)); p.leg('L', _a.set(-.24, .42, .40), _c.set(.1, 1, .5).normalize()); p.leg('R', _a.set(-.42, .42, .40), _c.set(-.1, 1, .5).normalize());
    p.blink -= dt; if (p.blink < -.14) p.blink = 2 + Math.random() * 3; if (p.faces) for (const m of p.faces) { m.morphTargetInfluences[0] = p.blink < 0 ? 1 : 0; m.morphTargetInfluences[1] = .7; m.morphTargetInfluences[2] = o * .8 }
  }
  cloth() { } headlight(p, q) { p.set(0, .6, 1.7); q.set(0, .3, 8); this.lean.localToWorld(p); this.lean.localToWorld(q) }
  handAt(v) { this.man.B.handR.getWorldPosition(v); return v }
  free() { this.root.traverse(o => { if (o.skeleton) o.skeleton.dispose() }); this.root.removeFromParent(); this.m.dispose() }
}
