// A motorbike and its rider: how they sit, lean, punch, kick, swing a weapon, fall, get up, run back and climb on again.
// The paint is worked out from the shape, so any colours fit. The rider is moved by targets for hips, back, hands and feet.
import * as THREE from 'three';
import { mat, AIR } from './gfx.js?v=1';
import { shape } from './geo.js?v=1';
import { Person, loadModel, damp } from './person.js?v=1';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), cl = (v, a, b) => Math.max(a, Math.min(b, v)), E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }, mix = (a, b, t) => a + (b - a) * t;
const PARTS = `uniform vec3 c0, c1, c2; uniform float lit, tail; varying vec3 oP; varying vec4 vK;`;
// ck.b holds the part: 0 paint, 1 rubber, 2 chrome, 3 cast metal, 4 black metal, 5 leather, 6 lamp, 7 tail lamp, 8 dark glass, 9 white, 10 trim
export function metal(u, stripe, key) {
  return mat(new THREE.MeshStandardMaterial({ roughness: .4, envMapIntensity: 1.35 }), s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ck; varying vec3 oP; varying vec4 vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\noP = position; vK = ck;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D grain;\n' + PARTS).replace('#include <color_fragment>', `
      float part = floor(vK.b * 10.2 + .5), rg = .28, mt = 0.; vec3 a = c0, em = vec3(0.), p = oP; float ax = abs(p.x), dirt = texture2D(grain, p.zy * 1.3 + p.x).g;
      if (part < .5) { rg = .22; ${stripe} }
      else if (part < 1.5) { a = vec3(.022) + .03 * smoothstep(.5, .8, dirt); rg = .82; }
      else if (part < 2.5) { a = vec3(.78, .76, .73); rg = .12 + .12 * dirt; mt = 1.; }
      else if (part < 3.5) { a = vec3(.42, .41, .40) * (.75 + .4 * dirt); rg = .42; mt = .85; }
      else if (part < 4.5) { a = vec3(.026); rg = .36; mt = .2; }
      else if (part < 5.5) { a = c2 * (.9 + .25 * dirt); rg = .5; }
      else if (part < 6.5) { a = vec3(.9, .85, .7); rg = .08; em = vec3(1., .82, .52) * (.7 + 9. * lit); }
      else if (part < 7.5) { a = vec3(.5, .01, .01); rg = .15; em = vec3(1., .03, .01) * (.8 + 3. * tail); }
      else if (part < 8.5) { a = vec3(.03, .04, .045); rg = .06; mt = .1; }
      else if (part < 9.5) { a = vec3(.86, .84, .78); rg = .4; }
      else { a = c1; rg = .3; }
      diffuseColor.rgb = a;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rg;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mt;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += em;').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vK.r; reflectedLight.indirectSpecular *= smoothstep(.05, .75, vK.r); reflectedLight.directDiffuse *= .5 + .5 * vK.r;');
  }, key);
}
const BIKE_PAINT = `float sw = p.y - .845 - .06 * sin(p.z * 9. + 1.); if (p.z > -.14 && p.z < .38 && p.y > .74) { a = mix(a, c1, smoothstep(.026, .021, abs(sw)) * step(.05, ax)); a = mix(a, c1, smoothstep(.006, .003, abs(sw + .04)) * step(.05, ax)); } else if (ax < .012) a = c1; if (p.y > .45 && p.y < .67 && p.z < 0. && ax > .11) { vec2 q = vec2(p.z + .20, p.y - .56); a = mix(a, c1, smoothstep(.078, .073, length(q)) - smoothstep(.062, .057, length(q))); }`;
const SPORT_PAINT = `float q0 = p.y - .62 - p.z * .42; a = mix(a, c1, smoothstep(.006, .002, abs(q0) - .030)); a = mix(a, c1, smoothstep(.006, .002, abs(q0 + .062) - .009)); a = mix(a, c1 * .9, smoothstep(.0, .01, -q0 - .2) * step(p.z, .5));`;
export const lookU = c => ({ c0: { value: new THREE.Color(c[0]) }, c1: { value: new THREE.Color(c[1]) }, c2: { value: new THREE.Color(c[2]) }, lit: { value: 0 }, tail: { value: 0 } });
// where hips, hands and feet belong on each kind of bike; hr, bk, hd: how far the hips, back and head bend forward
const SIT = { classic: { hip: [0, .915, -.36], grip: [.335, 1.072, .272], peg: [.215, .325, .0], hr: .16, bk: .34, hd: -.28, arm: .36 }, sport: { hip: [0, .915, -.36], grip: [.31, .885, .355], peg: [.205, .385, -.24], hr: .44, bk: .52, hd: -.70, arm: .2 } };
const UP = V(0, 1, 0), _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _q = Q(), _q2 = Q(), _m = new THREE.Matrix4(), _o = V(1, 1, 1);

class Rider extends Person {
  constructor(gltf, helmet, c, open) {
    super(gltf, { scale: 1.70 / gltf.scene.userData.height }); const K = this.K = this.scale; this.hL = V(.33, 1.07, .27); this.hR = V(-.33, 1.07, .27); this.gL = this.gR = 1; this.t = Math.random() * 9; this.lie = 0;
    const lo = V(9, 9, 9), hi = V(-9, -9, -9), hb = this.B.head, w = V(), own = new Map(); this.obj.updateMatrixWorld(true); hb.getWorldPosition(w); this.root.worldToLocal(w);
    this.obj.traverse(o => { if (o.isSkinnedMesh && o.material.name === 'skin') { const p = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, h = o.skeleton.bones.indexOf(hb); for (let i = 0; i < p.count; i++) if (si.getX(i) === h && sw.getX(i) > .85) { const v = V().fromBufferAttribute(p, i); lo.min(v); hi.max(v) } } if (!o.material) return; const n = o.material.name; if (n === 'hair' || !open && /eye/.test(n)) o.visible = false; if (n === 'cloth' && c[0]) { if (!own.has(o.material)) { const m = o.material.clone(); m.userData = { done: 1 }; mat(m); m.color.set(c[0]); own.set(o.material, m) } o.material = own.get(o.material) } });
    this.own = [...own.values()]; this.hu = lookU([c[4], c[1], '#1a120e']); this.hm = metal(this.hu, 'a = mix(a, c1, smoothstep(.016, .013, abs(ax - .034)));', 'helm'); const h = this.helmet = new THREE.Mesh(helmet, this.hm); h.castShadow = true; h.frustumCulled = false; const W = (hi.x - lo.x) / 2, k = W / .108; h.scale.set(k * 1.03, k * 1.07, k * 1.07); h.position.set(0, hi.y - .128 * k, (lo.z + hi.z) / 2 - .008).sub(w); hb.add(h);
  }
  // all places below are in metres; the body may be scaled, so targets are divided by its scale
  body(p, hr, hy, hz, bx, by, bz, nx, ny, nz) { const B = this.B, K = this.K; B.hips.position.set(p[0] / K, p[1] / K, p[2] / K); B.hips.quaternion.copy(E(hr, hy, hz)); B.spine.rotation.set(bx * .5, by * .5, bz * .5); B.chest.rotation.set(bx * .5, by * .5, bz * .5); B.neck.rotation.set(nx * .5, ny * .5, nz * .5); B.head.rotation.set(nx * .5, ny * .5, nz * .5); this.root.updateMatrixWorld(true) }
  hand(s, p, grip, ax, dt, fast = 14) { const H = s === 'L' ? this.hL : this.hR, d = s === 'L' ? 1 : -1, k = 'g' + s; this[k] = damp(this[k], grip ? 1 : 0, 14, dt); _e.copy(p).divideScalar(this.K); H.lerp(_e, 1 - Math.exp(-(grip && this[k] > .85 ? 70 : fast) * dt)); let q = null; if (ax) q = this.grip(s, ax, H, _q2); this.arm(s, H, q, _d.set(d * .95, -.55, -.55)) }
  foot(s, p, kn) { this.leg(s, _a.copy(p).divideScalar(this.K), kn.normalize()) }
  look(dt, squint) { this.blink -= dt; if (this.blink < -.14) this.blink = 1.6 + Math.random() * 3.4; const w = [this.blink < 0 ? Math.sin(-this.blink / .14 * Math.PI) : 0, .35, squint, 0]; for (let i = 0; i < 4; i++) this.expr[i] = i ? damp(this.expr[i], w[i], 9, dt) : w[0]; if (this.faces) for (const m of this.faces) for (let i = 0; i < 4; i++) m.morphTargetInfluences[i] = this.expr[i] }
}

// a long scarf: a string of points that the wind drags backwards
class Scarf {
  constructor(col) { const n = this.n = 11; this.p = Array.from({ length: n }, () => V()); this.o = Array.from({ length: n }, () => V()); const G = this.geo = new THREE.BufferGeometry(); this.a = new Float32Array(n * 6); G.setAttribute('position', new THREE.BufferAttribute(this.a, 3)); const u = [], ix = []; for (let i = 0; i < n; i++) u.push(i / (n - 1), 0, i / (n - 1), 1); for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); G.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 6), 3)); G.setIndex(ix); this.m = mat(new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, roughness: .75 }), s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 sU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nsU = uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 sU;').replace('#include <map_fragment>', 'vec2 g = fract(vec2(sU.x * 14., sU.y * 3.)) - .5; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .9, .8), smoothstep(.2, .14, length(g * vec2(1., .8)))); diffuseColor.rgb *= 1. - .3 * step(.9, fract(sU.y + .05));') }, 'scarf'); this.o3 = new THREE.Mesh(G, this.m); this.o3.frustumCulled = false; this.o3.castShadow = true; this.on = false }
  // the string rides along with the bike, so only the wind bends it
  shift(root) { if (!this.on) return; _a.copy(root).sub(this.p[0]); for (let i = 1; i < this.n; i++) { this.p[i].add(_a); this.o[i].add(_a) } }
  update(dt, root, side, wind, t) { if (!this.on) { this.p.forEach((p, i) => { p.copy(root).addScaledVector(wind, i * .004); this.o[i].copy(p) }); this.on = true } dt = Math.min(dt, .033); const L = .085; this.p[0].copy(root); for (let i = 1; i < this.n; i++) { const p = this.p[i], o = this.o[i]; _a.copy(p).sub(o).multiplyScalar(.90); o.copy(p); p.add(_a).addScaledVector(wind, dt * dt * 9); p.y -= 9 * dt * dt; p.addScaledVector(side, Math.sin(t * 19 - i * .9) * .0035 * i * Math.min(1, wind.length() / 10)) } for (let k = 0; k < 3; k++) for (let i = 1; i < this.n; i++) { const a = this.p[i - 1], b = this.p[i]; _a.copy(b).sub(a); const d = _a.length() || 1e-4; b.copy(a).addScaledVector(_a, L / d) } for (let i = 0; i < this.n; i++) { const w = .055 + .02 * Math.sin(i * .8 + t * 6), p = this.p[i]; _b.copy(side).multiplyScalar(w); this.a.set([p.x + _b.x, p.y + _b.y, p.z + _b.z, p.x - _b.x, p.y - _b.y, p.z - _b.z], i * 6) } this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals() }
}

const WCOL = { lathi: ['#a8763e', '#5a3a1e', '#5a3a1e'], bat: ['#d8b070', '#1f4fa0', '#c4261a'], belan: ['#c8955c', '#a8763e', '#a8763e'], chappal: ['#2f6fb0', '#f4ead6', '#2f6fb0'], chain: ['#8a8a90', '#8a8a90', '#8a8a90'] };
// weapon in the hand: stick shapes point along +y from the grip; the chain is a string of links that swings
export class Arms { static async make() { const n = ['lathi', 'bat', 'belan', 'chappal', 'link'], g = await Promise.all(n.map(shape)), A = new Arms(); A.g = {}; n.forEach((k, i) => A.g[k] = g[i]); A.m = {}; for (const k in WCOL) A.m[k] = metal(lookU(WCOL[k]), 'a *= .8 + .4 * dirt;', 'arms'); A.m.chain = metal(lookU(WCOL.chain), 'a = vec3(.55); mt = 1.; rg = .3;', 'chain'); return A }
  mesh(k) { let o; if (k === 'chain') { o = new THREE.InstancedMesh(this.g.link, this.m.chain, 15); o.userData.chain = Array.from({ length: 16 }, () => V()); o.userData.old = Array.from({ length: 16 }, () => V()) } else o = new THREE.Mesh(this.g[k], this.m[k]); o.castShadow = true; o.frustumCulled = false; return o } }

export class Bike {
  static async make(kind, look, c, opt = {}) {
    const sp = kind !== 'classic', pat = kind === 'patrol', n = sp && !pat ? 's' : '', b = n ? 'sport' : 'bike'; const [b0, b1, f0, f1, w0, w1, h, p, kit] = await Promise.all([shape(b + 0), shape(b + 1), shape(n + 'fork0'), shape(n + 'fork1'), shape(n + 'wheel0'), shape(n + 'wheel1'), shape(opt.open ? 'helmet' : 'racer'), loadModel(look), pat ? shape('kit') : null]); return new Bike([b0, b1], [f0, f1], [w0, w1], h, p, kit, n ? 'sport' : 'classic', c, opt);
  }
  constructor(bg, fg, wg, hg, gltf, kit, kind, c, opt) {
    const h = bg[0].userData; this.kind = kind; this.S = SIT[kind]; this.all = new THREE.Group(); this.root = new THREE.Group(); this.lean = new THREE.Group(); this.root.add(this.lean); this.all.add(this.root); this.u = lookU([c[2], c[3], '#1c1512']); const m = this.m = metal(this.u, kind === 'sport' ? SPORT_PAINT : BIKE_PAINT, 'bike' + kind); this.lod = [[], []];
    const add = (g, p, v) => { const G = new THREE.Group(); g.forEach((x, i) => { const o = new THREE.Mesh(x, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; G.add(o); this.lod[i].push(o) }); if (v) G.position.copy(v); p.add(G); return G };
    this.machine = new THREE.Group(); this.lean.add(this.machine); add(bg, this.machine); if (kit) add([kit, kit], this.machine); this.piv = V(...h.steer.p); this.ax = V(...h.steer.a); this.fork = new THREE.Group(); this.machine.add(this.fork); this.fork.position.copy(this.piv); add(fg, this.fork, this.piv.clone().negate()); this.wf = add(wg, this.fork, V(...h.front).sub(this.piv)); this.wr = add(wg, this.machine, V(...h.rear)); this.rad = h.r; this.rz = h.rear[2];
    this.body = new THREE.Group(); this.all.add(this.body); this.man = new Rider(gltf, hg, c, opt.open); this.body.add(this.man.root); this.cop = !!kit; if (opt.scarf) { this.scarf = new Scarf(opt.scarf); this.all.add(this.scarf.o3) } this.swing = 0; this.wh = 0; this.turn = 0; this.gp = V(); this.w = null; this.mem = V(); this.bp = V(); this.near = true; this.setLod(0);
    if (kit) { const mk = (x, col) => { const o = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), new THREE.MeshBasicMaterial({ color: col })); o.position.set(x, .885, -.60); this.machine.add(o); return o }; this.lamps = [mk(.29, '#ff2010'), mk(-.29, '#2050ff')] }
  }
  setLod(l) { if (this.l === l) return; this.l = l; this.lod.forEach((L, i) => L.forEach(o => o.visible = i === l)) }
  arm(A, w) { if (this.wk === w) return; this.wk = w; if (this.w) { this.w.removeFromParent(); this.w = null } if (w) { this.w = A.mesh(w); this.w.userData.fresh = 1; this.all.add(this.w) } }
  // r: a rider of js/race.js; line gives the way ahead
  update(dt, r, line, t, A) {
    const S = this.S, M = this.man; M.t += dt; const ride = r.state === 'ride', sp = r.v; this.sp = sp; if (!r.park || !this.set) this.arm(A, r.state === 'ride' || r.state === 'mount' ? r.weapon : null); this.set = 1;
    // ---- the machine
    const bs = ride ? r.s : r.bs, bd = ride ? r.d : r.bd, p = line.at(bs, bd), h = p.h, by = ride ? r.y : this.gy(r, bs, bd, line), slip = ride ? Math.atan2(r.vd, Math.max(8, r.v)) : 0, gr = line.grade(bs); this.yaw = Math.PI - h - slip * .85; const roll = (ride ? 0 : r.bv || 0) * dt; this.wf.rotation.x += (sp + 0) / this.rad * dt * (ride ? 1 : .4) + roll; this.wr.rotation.x += sp / this.rad * dt * (ride ? 1 : .8);
    const down = r.state === 'tumble' ? ss(0, .28, r.t) : r.state === 'run' ? 1 : r.state === 'mount' ? 1 - ss(0, .45, r.t) : 0, sd = this.fs || 1; if (r.state === 'tumble' && r.t < .05) this.fs = Math.sign(r.vd || 1); this.root.position.set(p.x, by + (r.state === 'tumble' ? Math.max(0, Math.sin(cl(r.t / .55, 0, 1) * Math.PI)) * .5 : 0), p.z); const spin = r.state === 'tumble' ? (this.sp0 = (this.sp0 || 0) + (r.bv || 0) * dt * .16) : r.state === 'run' ? this.sp0 || 0 : (this.sp0 = (this.sp0 || 0) * Math.exp(-7 * dt)); this.root.rotation.set(0, this.yaw + spin * sd, 0);
    this.wh = damp(this.wh, ride && r.turbo && !r.air ? .20 : 0, r.turbo ? 5 : 4, dt); const airP = r.air > .05 ? cl(-r.vy * .035, -.16, .14) : -Math.atan(gr); this.pit = damp(this.pit || 0, airP, r.air > .05 ? 4 : 14, dt); const buzz = Math.abs(r.d) > 5.4 && ride && !r.air ? Math.sin(t * 61) * .02 * Math.min(1, sp / 15) : Math.sin(t * 43 + r.s * .3) * .0025 * Math.min(1, sp / 20), dip = this.dip = damp(this.dip || 0, 0, 7, dt);
    const wob = r.stag > 0 ? Math.sin(t * 38) * .10 * r.stag / .4 : 0; this.lean.rotation.set(this.pit - this.wh, 0, (ride ? r.lean * .92 : 0) + wob - down * sd * 1.38); this.lean.position.set(0, buzz - dip * .1 + down * .10 + this.wh * .68, 0); this.turn = damp(this.turn, ride ? -r.steer * .10 * (1 - Math.min(.7, sp / 60)) - r.lean * .04 + wob * .5 : .5 * down, 12, dt); this.fork.quaternion.setFromAxisAngle(this.ax, this.turn); this.root.updateMatrixWorld(true);
    // ---- the rider
    M.look(dt, r.hurt > 0 ? 1 : ride ? .35 : .6); if (this.lamps && r.state !== 'gone') { const on = !r.park, k = Math.floor(t * 5) % 2; this.lamps[0].material.color.set('#ff2010').multiplyScalar(on && k ? 9 : .5); this.lamps[1].material.color.set('#2050ff').multiplyScalar(on && !k ? 9 : .5) }
    if (ride || r.state === 'mount' && r.t > .3) this.seat(dt, r, t); else this.off(dt, r, line, t, h); if (r.state === 'gone') { this.u.tail.value = 0; return }
    this.u.tail.value = r.in && r.in.brake > .2 ? 1 : .15; if (this.w) this.weapon(dt, r, t);
  }
  gy(r, s, d, line) { return line.y(s) + (Math.abs(d) < 5.2 || line.onBridge(s) ? 0 : line.ground(s, d)) }
  seat(dt, r, t) {
    const S = this.S, M = this.man, a = r.atk, L = this.lean; L.getWorldPosition(this.body.position); L.getWorldQuaternion(this.body.quaternion); this.body.updateMatrixWorld(true); const sp = Math.min(1, r.v / 45), tuck = this.tk = damp(this.tk || 0, r.turbo ? 1 : sp * .5, 5, dt), lean = r.lean * (r.state === 'ride' ? 1 : 0), br = Math.sin(M.t * 2.2) * .012, side = a ? -a.side : 0;      // model: +x is the rider's left, which is the road's left
    const u = a ? cl(a.t / a.at, 0, 1) : 0, v = a ? cl((a.t - a.at) / (a.T - a.at), 0, 1) : 0, wind = a ? ss(0, .75, u) * (1 - ss(.75, 1, u)) : 0, hit = a ? ss(.70, 1, u) * (1 - ss(.25, 1, v)) : 0, kick = a && a.k === 'kick', wp = a && a.w, ow = r.hurt > 0 ? Math.sin(r.hurt / .35 * Math.PI) : 0, air = r.air > .1 ? 1 : 0; this.stand = damp(this.stand || 0, air || Math.abs(r.d) > 5.6 && r.v > 8 ? 1 : 0, 8, dt); const st = this.stand;
    // pull towards the blow, twist the shoulders, hang off in the bends
    const tw = (wind * -.35 + hit * .55) * side, hang = -lean; M.body([S.hip[0] + hang * -.10 * 1 - hit * side * (kick ? -.12 : .10), S.hip[1] + st * .13 - Math.abs(lean) * .02, S.hip[2] + st * .10 - tuck * .05], S.hr + tuck * .10 - st * .1, tw * .3, hang * -.10 + (kick ? hit * side * .30 : 0), S.bk * (1 - .12 * st) + tuck * .30 + br - (kick ? hit * .2 : 0) + ow * .25, tw * (wp ? 1.2 : .9), -hit * side * (kick ? -.25 : .32) + lean * -.10 + ow * .15, S.hd - tuck * .34 - ow * .3, (a ? side * .75 * (1 - v) : 0) - lean * .18 * 1, lean * -.30);
    const fork = this.fork, near = a && (wp ? this.hs : side > 0 ? 'L' : 'R');
    for (const s of ['L', 'R']) { const d = s === 'L' ? 1 : -1; const bar = _b.set(d * S.grip[0], S.grip[1], S.grip[2]).sub(this.piv).applyQuaternion(fork.quaternion).add(this.piv); let free = false, ax = null;
      if (a && !kick && !wp && near === s) { free = true; const f = u < .75 ? ss(0, .75, u) : 1, o = hit; _a.set(d * mix(.42, 1.0, o), mix(1.30, 1.26, o), mix(-.12, .16, o)); bar.lerp(_a, a.t > a.at ? Math.max(o, 1 - v) : f); ax = _c.set(-d * .2, .95, .2) }
      else if (r.weapon && s === this.hold(r)) { free = true; const c = a && wp; if (c) { const lift = ss(0, .7, u), o = ss(.66, 1, u); _a.set(mix(d * .42, side * .92, o), mix(1.35, 1.92, lift) - o * .72 + (v > 0 ? 0 : 0), mix(-.02, -.22, lift) + o * .55); if (v > .3) _a.lerp(_d.set(d * .46, 1.28, .02), ss(.3, 1, v)) } else _a.set(d * .46, 1.24 + Math.sin(t * 5) * .012, .05); bar.copy(_a); ax = this.dir(r, s, _c).clone() }
      if (!free) ax = _c.set(-d * .95, .02, -.28).applyQuaternion(fork.quaternion); M.hand(s, bar, !free, ax, dt, a ? 34 : 14) }
    for (const s of ['L', 'R']) { const d = s === 'L' ? 1 : -1, open = Math.max(0, d * -lean) , f = _b.set(d * S.peg[0], S.peg[1], S.peg[2]), kn = _c.set(d * (.30 + open * .95), .35 - open * .15, 1); if (kick && d === side) { const o = Math.max(hit, 0), c = wind; f.lerp(_a.set(d * mix(.26, 1.02, o), mix(.72, .74, o), mix(-.02, .10, o)), Math.max(o, c)); kn.set(d * .7, .8, .7) } M.foot(s, f, kn) }
  }
  hold(r) { if (r.atk && r.atk.w) this.hs = r.atk.side > 0 ? 'R' : 'L'; return this.hs = this.hs || 'R' }
  // which way the stick points, in the rider's frame
  dir(r, s, o) { const d = s === 'L' ? 1 : -1, a = r.atk; if (a && a.w) { const u = cl(a.t / a.at, 0, 1), v = cl((a.t - a.at) / (a.T - a.at), 0, 1), k = ss(.6, 1, u) * (1 - ss(.45, 1, v)), sd = -a.side; return o.set(d * .15, .85, -.55).lerp(_d.set(sd * .95, -.10, .30), k).normalize() } return o.set(d * .22, .92, -.30).normalize() }
  weapon(dt, r, t) {
    const s = this.hold(r), M = this.man, H = M.B['hand' + s], w = this.w; H.getWorldPosition(_a); const pa = M.ud.palm; _b.set(pa[0] * (s === 'L' ? -1 : 1), pa[1], pa[2]); H.localToWorld(_b); this.dir(r, s, _c).applyQuaternion(this.body.quaternion); if (this.wk === 'chain') {
      const P = w.userData.chain, O = w.userData.old, L = .062; const dv = _e.copy(_b).sub(this.mem); if (w.userData.fresh || dv.length() > 4) { P.forEach((p, i) => { p.copy(_b).addScaledVector(_c, i * L); O[i].copy(p) }); w.userData.fresh = 0 } else for (let i = 1; i < 16; i++) { const p = P[i], o = O[i]; _d.copy(p).sub(o).sub(dv).multiplyScalar(.93); o.copy(p).add(dv); p.add(dv).add(_d); p.y -= 9 * dt * dt * 1.5; if (r.atk) p.addScaledVector(_c, dt * 9 * i / 16) ; else p.addScaledVector(_d.set(0, 0, -1).applyQuaternion(this.body.quaternion), dt * dt * r.v * .5) } this.mem.copy(_b); P[0].copy(_b); for (let k = 0; k < 6; k++) for (let i = 1; i < 16; i++) { _d.copy(P[i]).sub(P[i - 1]); P[i].copy(P[i - 1]).addScaledVector(_d, L / (_d.length() || 1e-4)) }
      for (let i = 0; i < 15; i++) { _d.copy(P[i + 1]).sub(P[i]).normalize(); _q.setFromUnitVectors(UP, _d); if (i % 2) _q.multiply(_q2.setFromAxisAngle(UP, 1.57)); w.setMatrixAt(i, _m.compose(_e.copy(P[i]).add(P[i + 1]).multiplyScalar(.5), _q, _o)) } w.instanceMatrix.needsUpdate = true; return }
    this.mem.copy(_b); w.position.copy(_b); w.quaternion.setFromUnitVectors(UP, _c); if (this.wk === 'bat') w.quaternion.multiply(_q2.setFromAxisAngle(UP, 1.57)); if (this.wk === 'chappal') w.scale.setScalar(1.25);
  }
  // away from the bike: thrown, sliding, getting up, running back
  off(dt, r, line, t, h) {
    const M = this.man, B = this.body, p = line.at(r.s, r.d); B.position.set(p.x, r.y, p.z); const sd = this.fs || 1;
    if (r.state === 'tumble' || r.state === 'gone') {
      const T = r.t, air = ss(0, .10, T) * (1 - ss(.62, .85, T)), up = r.out ? 0 : ss(1.25, 1.7, T), lie = ss(.05, .6, T) * (1 - up); this.tu = r.state === 'gone' ? this.tu || 0 : T < .8 ? 1 - ss(0, .8, T) : 0; if (T < .1) this.face = this.yaw; const roll = this.tu * 6.283 * -1; B.quaternion.copy(E(0, this.face ?? this.yaw, 0)).multiply(_q.setFromEuler(new THREE.Euler(-lie * 1.45 - roll * .999, 0, this.tu * 1.2 * sd))); B.position.y += mix(.12, .5, this.tu) * Math.max(lie, this.tu) + (this.tu > 0 ? .35 * Math.sin(this.tu * 3.14) : 0);
      const fl = air * 1.0 + (1 - air) * .15 * lie * Math.min(1, r.v / 5), W = (k, o) => Math.sin(T * k + o) * fl; const cr = up * (1 - up) * 4; M.body([0, .90 - lie * .0 - cr * .38, 0], .1 + cr * .7, 0, 0, .25 + W(9, 0) * .3 + cr * .6, W(7, 1) * .4, W(8, 2) * .3, .3 * lie - cr * .4, W(6, 0) * .3, W(7, 4) * .2);
      for (const s of ['L', 'R']) { const d = s === 'L' ? 1 : -1; M.hand(s, _b.set(d * (.5 + W(11, d) * .2 + lie * .18), 1.25 + W(13, d * 2) * .35 - up * .3, .25 + W(10, d) * .3), false, null, dt, 16); M.foot(s, _b.set(d * (.16 + lie * .10), .09 + Math.max(0, W(12, d * 2)) * .4 + lie * .12 * (d > 0 ? 1.6 : 0), W(12, d * 2) * .35 + lie * (d > 0 ? .25 : .05)), _c.set(d * .3, .1, 1)) } return }
    if (r.state === 'run') { const w = Math.PI - h - (r.face || 0); let q = w - (this.face ?? w); q = Math.atan2(Math.sin(q), Math.cos(q)); this.face = (this.face ?? w) + q * Math.min(1, dt * 11); B.quaternion.copy(E(0, this.face, 0)); this.ph = (this.ph || 0) + dt * (r.rs || 6) * 1.55; const f = this.ph; M.body([0, .86 + Math.abs(Math.sin(f)) * .07, 0], .18, Math.sin(f) * .14, 0, .12, -Math.sin(f) * .4, 0, -.12, 0, 0);
      for (const s of ['L', 'R']) { const d = s === 'L' ? 1 : -1, c = Math.sin(f) * d; M.hand(s, _b.set(d * .30, 1.10 + Math.max(0, -c) * .22, .05 - c * .36), false, null, dt, 40); const lift = Math.max(0, Math.cos(f) * d); M.foot(s, _b.set(d * .10, .09 + lift * .36, c * .46), _c.set(d * .1, 0, 1)) } return }
    // climbing on: from standing beside the bike to the seat
    const k = ss(0, .3, r.t); B.quaternion.copy(E(0, this.yaw, 0)); M.body([mix(.5, 0, k), .95, -.3], .3, 0, 0, .3, 0, 0, 0, 0, 0); for (const s of ['L', 'R']) { const d = s === 'L' ? 1 : -1; M.hand(s, _b.set(d * .3, 1.0, .3), false, null, dt); M.foot(s, _b.set(.4 * (1 - k) + d * .15, .1 + (d < 0 ? Math.sin(k * 3.14) * .5 : 0), -.1), _c.set(d * .2, 0, 1)) }
  }
  cloth(dt, t) { if (!this.scarf) return; this.man.B.neck.getWorldPosition(_c); _e.set(1, 0, 0).applyQuaternion(this.body.quaternion); _d.set(0, 0, -1).applyQuaternion(this.body.quaternion); _c.addScaledVector(_d, .09).addScaledVector(UP, .03); this.scarf.shift(_c); this.scarf.update(dt, _c, _e, _d.multiplyScalar(Math.min(30, this.sp) * 1.1 + 1), t) }
  headlight(p, q) { p.set(0, .9, .75); q.set(0, .2, 14); this.lean.localToWorld(p); this.lean.localToWorld(q) }
  show(on) { this.all.visible = on }
  free() { this.all.traverse(o => { if (o.skeleton) o.skeleton.dispose() }); this.all.removeFromParent(); if (this.scarf) { this.scarf.geo.dispose(); this.scarf.m.dispose() } this.m.dispose(); this.man.hm.dispose(); for (const m of this.man.own) m.dispose() }
}
