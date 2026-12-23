// The race: the drum beat, how well the crew rows, steering, rivals, and everything floating on the water.
import * as THREE from 'three';
import { mat, AIR } from './gfx.js?v=1';
import { TRS, rng, Build } from './geo.js?v=1';
import { makeLamps } from './land.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
export const BOWL = 16.4;    // from the middle of the boat to its bow
export const COUNT = 4;      // drum beats before the first stroke
export class Race {
  // cfg: { level, course, on, oar, ease (0..1 kinder), wide (timing window factor), crew (number of phones) }
  constructor(cfg) {
    Object.assign(this, cfg); const l = this.level, W = this.course.W; this.len = l.len; this.t = 0; this.beat = -COUNT - .5; this.state = 'count'; this.time = 0; this.josh = 0; this.aar = 0; this.combo = 0; this.next = 0;
    this.stat = { perfect: 0, good: 0, weak: 0, miss: 0, best: 0, lotus: 0, current: 0, lamp: 0, weeds: 0, aarpo: 0, draft: 0, lead: 0, top: 0 }; const n = l.foes.length + 1, gap = Math.min(11, (W * 2 - 14) / n), order = this.order = l.foes.map((_, i) => i); this.boats = [];
    const slots = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * gap), my = Math.floor((n - 1) / 2); let k = 0; for (let i = 0; i < n; i++) { const me = i === my, f = me ? null : l.foes[k++]; this.boats.push({ me, id: me ? 'ponnan' : f, s: 0, d: slots[i], lane: slots[i], v: 0, lv: 0, yaw: 0, E: 0, slow: 0, boost: 0, cur: 0, rank: 1, ph: me ? 0 : (i * .37) % 1, k: me ? 1 : [1, .978, .955][l.foes.indexOf(f)], w: i * 2.1, bob: 0, done: 0, sync: me ? 1 : .93, think: 0, goal: slots[i] }) } this.me = this.boats[my]; this.boats.sort((a, b) => b.me - a.me);
    this.pw = (.052 + .030 * this.ease) * this.oar.win * this.wide; this.gw = (.105 + .050 * this.ease) * this.oar.win * this.wide; this.ww = Math.max(this.gw + .05, .20); this.items = layout(l, this.course);
  }
  get bpm() { const [a, b] = this.level.bpm, p = cl(this.me.s / this.len, 0, 1); return lerp(a, b, p < .75 ? p * .8 : .6 + (p - .75) * 1.6) }
  get per() { return 60 / this.bpm }
  // when (in seconds from now) does the next stroke fall due
  get eta() { return (this.next - this.beat) * this.per }
  // the player pulls. dt: seconds from the beat if the phone already judged it
  row(dt) {
    if (this.state !== 'go' && !(this.state === 'count' && this.next === 0)) return null; const d = dt === undefined ? -this.eta : dt, a = Math.abs(d); if (this.state === 'count' && d < -this.ww) return null; if (a > this.ww) { if (dt !== undefined || d < -this.per * .62) return null; this.judge('early', d); this.next++; return 'early' }
    const j = a < this.pw ? 'perfect' : a < this.gw ? 'good' : 'weak'; this.judge(j, d); this.next++; return j;
  }
  // several phones in one boat: everyone's stroke for this beat, averaged
  crewRow(js) { const V = { perfect: 1, good: .8, weak: .42, early: .05, miss: 0 }, a = js.reduce((s, j) => s + V[j], 0) / Math.max(1, js.length), all = js.length > 1 && js.every(j => j === 'perfect'); this.judge(a > .93 ? 'perfect' : a > .68 ? 'good' : a > .33 ? 'weak' : 'miss', 0); this.next++; if (all) { const b = this.josh; if (!this.aar) { this.josh = cl(b + .06, 0, 1); if (b < 1 && this.josh >= 1) this.on.full() } this.on.together() } }
  judge(j, d = 0) {
    const S = this.stat, m = this.me, q = { perfect: 1, good: .8, weak: .42, early: .05, miss: 0 }[j]; S[j === 'early' ? 'miss' : j]++; m.E = lerp(m.E, q, q > m.E ? .55 : .34); m.sync = lerp(m.sync, q > .7 ? 1 : q, .4); if (q >= .8) { this.combo++; S.best = Math.max(S.best, this.combo) } else this.combo = 0; if (!this.aar) { const b = this.josh; this.josh = cl(this.josh + ({ perfect: .115, good: .055, weak: 0, early: -.06, miss: -.06 })[j] * this.oar.aar, 0, 1); if (this.josh >= 1 && b < 1) this.on.full() } m.kick = q; this.on.judge(j, d, q);
  }
  aarpo() { if (this.josh < 1 || this.aar || this.state !== 'go') return false; this.aar = 5.2; this.stat.aarpo++; this.on.aarpo(); return true }
  step(dt, steer) {
    const m = this.me, L = this.len, C = this.course; this.t += dt; const b0 = Math.floor(this.beat); if (this.state !== 'over') this.beat += dt / this.per; const b1 = Math.floor(this.beat);
    if (b1 > b0) { this.on.beat(b1); if (b1 === 0 && this.state === 'count') { this.state = 'go'; this.on.go() } }
    if (this.state === 'go' && !this.hold && (this.beat - this.next) * this.per > this.ww) { this.judge('miss'); this.next++ }
    const go = this.state === 'go' || this.state === 'over'; if (this.state === 'go') this.time += dt; if (this.aar) { this.aar = Math.max(0, this.aar - dt); this.josh = this.aar / 5.2; if (!this.aar) this.josh = 0 }
    const A = this.level.ai, vp = A * 1.055 * this.oar.pow * (1 + .035 * this.ease);
    // player
    if (go) { const done = m.done > 0; let tv = vp * (.44 + .56 * m.E); if (this.aar) tv *= 1.2; if (m.boost > 0) tv *= 1.16; if (m.slow > 0) tv *= .62; if (this.draft) tv *= 1.07; if (done) tv = vp * .35; m.v = damp(m.v, tv, m.v < tv ? .95 : m.slow > 0 ? 2.4 : .7, dt); if (m.kick) { m.v += m.kick * .28; m.kick = 0 } m.v -= .32 * dt; this.stat.top = Math.max(this.stat.top, m.v); const sv = done ? 0 : steer * 5.0 * cl(m.v / 6, .25, 1.15); m.lv = damp(m.lv, sv, 3.2, dt) }
    if (m.slow > 0) m.slow -= dt; if (m.boost > 0) m.boost -= dt;
    for (const b of this.boats) if (!b.me && go) this.rival(b, dt, A);
    for (const b of this.boats) { if (!go) { b.v = damp(b.v, 0, 1, dt); continue } const px = b.d; b.s += b.v * dt; b.d += b.lv * dt; const lim = C.W - 3.6; if (Math.abs(b.d) > lim) { b.d = cl(b.d, -lim, lim); if (b.me && Math.abs(b.lv) > 1.5) b.v *= 1 - .5 * dt; b.lv *= .5 } b.yaw = damp(b.yaw, Math.atan2(b.lv, Math.max(4, b.v)) * 1.25, 5, dt) }
    this.bumps(dt); if (go) this.things(dt); this.places(dt);
    const rv = this.boats.filter(b => !b.me), late = rv.length && rv.every(b => b.done && this.time - b.done > 9);   // everyone else is home: do not make a beginner row on alone
    if (this.state === 'go' && (m.s + BOWL >= L || late) && !m.done) { m.done = this.time; m.place = this.boats.filter(b => b.s > m.s || b.done && b !== m).length + 1; this.state = 'over'; this.on.finish(m.place) }
  }
  rival(b, dt, A) {
    const m = this.me, L = this.len, left = L - b.s; b.think -= dt; const gap = m.s - b.s, k = this.level.rub * (left < 90 ? .45 : 1); let tv = A * b.k * (this.level.grit || 1) * (1 + k * (gap > 0 ? .19 : .15) * cl(gap / 24, -1, 1)) * (1 + .025 * Math.sin(this.time * .35 + b.w)) * ss(0, 5, this.time + 1.2); if (this.level.boss && b.id === 'naagam' && left < 230 && left > 90) tv *= 1.045; if (b.slow > 0) { b.slow -= dt; tv *= .7 } if (b.s + BOWL > L) { if (!b.done) b.done = this.time || 1; tv = A * .35 } b.v = damp(b.v, tv, .9, dt);
    if (b.think <= 0) { b.think = .5 + Math.random() * .4; b.goal = b.lane; for (const i of this.items) { const ds = i.s - b.s - BOWL; if (ds < 0 || ds > 38) continue; if (i.k === 'weed' && Math.abs(i.d - b.d) < i.r + 1.4) b.goal = i.d + (b.d > i.d ? 1 : -1) * (i.r + 2.2); if (i.k === 'current' && Math.abs(i.d - b.d) < 5 && Math.random() < .5) b.goal = i.d } if (b.id === 'naagam' && gap < 6 && gap > -26 && left > 60 && Math.random() < .5) b.goal = lerp(b.d, m.d, .55) }
    let g = b.goal; for (const o of this.boats) if (o !== b && Math.abs(o.s - b.s) < 34) { const dd = b.d - o.d; if (Math.abs(dd) < 5.2) g = o.d + (dd >= 0 ? 1 : -1) * 5.6 } b.lv = damp(b.lv, cl((g - b.d) * .8, -2.4, 2.4) * cl(b.v / 6, 0, 1), 2, dt); b.ph = (b.ph + dt * (.35 + b.v * .125)) % 1;
  }
  bumps(dt) {
    const B = this.boats; this.bt = Math.max(0, (this.bt || 0) - dt); for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (Math.abs(a.s - b.s) > 29) continue; const dd = a.d - b.d, lim = 3.1; if (Math.abs(dd) < lim) { const p = (lim - Math.abs(dd)) * (dd >= 0 ? .5 : -.5); a.d += p; b.d -= p; a.lv += p * 3; b.lv -= p * 3; if ((a.me || b.me) && this.bt <= 0) { this.bt = 1.4; a.v *= .93; b.v *= .93; this.on.bump() } } }
    const m = this.me; let dr = null; for (const b of B) if (!b.me && !b.done) { const g = b.s - m.s; if (g > 27 && g < 52 && Math.abs(b.d - m.d) < 2.6) dr = b } this.draft = this.state === 'go' && dr; if (dr) { this.stat.draft += dt; if (!this.wasD) this.on.draft() } this.wasD = !!dr;
  }
  things(dt) {
    const m = this.me, bow = m.s + BOWL, bd = m.d + Math.sin(m.yaw) * BOWL * .9; let inC = false; for (const i of this.items) { if (i.k === 'current') { if (bow > i.s - i.l / 2 && m.s < i.s + i.l / 2 && Math.abs(i.d - bd) < 2.5) { inC = true; m.boost = .5; if (!i.got) { i.got = 1; this.stat.current++; this.on.current() } } continue }
      if (i.got) continue; const ds = i.s - bow; if (i.k === 'lotus' && ds < 1.2 && ds > -5 && Math.abs(i.d - bd) < 2.0) { i.got = 1; this.stat.lotus++; this.josh = this.aar ? this.josh : cl(this.josh + .04, 0, .999); this.on.lotus(i) } if (i.k === 'weed' && ds < i.r * .7 && ds > -6 && Math.abs(i.d - bd) < i.r + .35) { i.got = 1; this.stat.weeds++; m.slow = 1.25; this.combo = 0; this.on.weed(i) } if (i.k === 'lamp' && ds < 8 && ds > -26 && Math.abs(i.d - lerp(bd, m.d, cl(-ds / 16, 0, 1))) < 5.2) { i.got = 1; this.stat.lamp++; this.on.lamp(i) } }
    if (this.state === 'go' && m.rank === 1 && this.time > 3) this.stat.lead += m.v * dt; this.inC = inC;
  }
  places() { const o = this.boats.slice().sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.s - a.s)); const was = this.me.rank; o.forEach((b, i) => { b.rank = i + 1 }); if (this.state === 'go' && this.time > 3 && was !== this.me.rank) this.on.rank(this.me.rank, was) }
  get acc() { const s = this.stat, n = s.perfect + s.good + s.weak + s.miss; return n ? (s.perfect + s.good * .85 + s.weak * .3) / n : 0 }
  get mis() { const m = this.level.mission, s = this.stat; if (m.k === 'clean') return s.weeds ? 0 : 1; if (m.k === 'combo') return s.best; return s[m.k] || 0 }
}
// where things float: every stretch gets something to steer for or around
function layout(l, C) {
  const R = rng(1000 + l.id * 77), W = C.W - 6, o = [], has = { lotus: l.id >= 2, weed: l.id >= 2, current: l.id >= 4, lamp: l.place === 'night' }; if (l.clear) return o; let s = 62, k = 0; const dens = cl(1 - l.id * .02, .75, 1); while (s < l.len - 50) { const d = (R() * 2 - 1) * W * .85, r = R(); k++;
    if (has.current && (r < .26 || l.mission.k === 'current' && k % 2)) o.push({ k: 'current', s: s + 14, d, l: 34 }); else if (has.lamp && (r < .55 || l.mission.k === 'lamp')) for (let i = 0; i < 3; i++) o.push({ k: 'lamp', s: s + i * 8, d: cl(d + i * 1.5 * (R() < .5 ? -1 : 1), -W, W) }); else if (has.lotus) { const bend = (R() - .5) * 5; for (let i = 0; i < 4; i++) o.push({ k: 'lotus', s: s + i * 6, d: cl(d + bend * i / 3, -W, W) }) }
    if (has.weed && R() < .35 + l.id * .035) { const n = l.id > 7 && R() < .4 ? 2 : 1; for (let i = 0; i < n; i++) { let q = (R() * 2 - 1) * W; if (Math.abs(q - d) < 4.5) q = d + (q > d ? 1 : -1) * 5.5; if (Math.abs(q) < W + 2) o.push({ k: 'weed', s: s + 4 + R() * 18, d: q, r: 1.7 + R() * 1.0 }) } } s += (27 + R() * 12) * dens } return o;
}
// the same things, drawn
export class Items {
  constructor(g, land, race) {
    this.g = g; this.land = land; this.race = race; this.G = new THREE.Group(); g.scene.add(this.G); const by = k => race.items.filter(i => i.k === k), P = new THREE.Object3D(); this.free_ = [];
    const lo = this.lo = by('lotus'), b = new Build(); for (const [n, r, e, l, c] of [[8, .16, .42, .62, '#f4a3c4'], [7, .12, .85, .55, '#f07aa8'], [6, .07, 1.2, .44, '#ffd3e3']]) for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r * 9, pt = (u, w) => { const f = Math.sin(Math.min(1, u * 1.05) * 2.7) ** .8 * .15 * (u > .98 ? .1 : 1), rr = r + Math.cos(e) * l * u, y = .12 + Math.sin(e) * l * u + .12 * u * u; return [Math.cos(a) * rr - Math.sin(a) * w * f, y + Math.abs(w) * .03, Math.sin(a) * rr + Math.cos(a) * w * f] }; b.sheet([0, .3, .65, 1].map(u => [pt(u, -1), pt(u, 0), pt(u, 1)]), c) } b.add(new THREE.SphereGeometry(.1, 8, 6), TRS(0, .3, 0, 0, 0, 0, 1, .8, 1), '#ffd23f'); const lg = b.geo(), lm = mat(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .55, emissive: '#ff5f9a', emissiveIntensity: .28 })); this.lotus = new THREE.InstancedMesh(lg, lm, Math.max(1, lo.length)); this.pads = new THREE.InstancedMesh(land.flat, land.lotusM, Math.max(1, lo.length)); this.weed = by('weed'); const wm = this.wm = new THREE.InstancedMesh(land.flat, land.weedM, Math.max(1, this.weed.length * 7)); this.free_.push(lg, lm); this.lotus.count = this.pads.count = lo.length; wm.count = this.weed.length * 7;
    lo.forEach((i, n) => { [i.x, i.z] = land.at(i.s, i.d); i.y = 0; P.position.set(i.x, .04, i.z); P.rotation.set(0, n * 2, 0); P.scale.setScalar(.8); P.updateMatrix(); this.pads.setMatrixAt(n, P.matrix) }); const R = rng(5); this.weed.forEach((i, n) => { [i.x, i.z] = land.at(i.s, i.d); i.off = 0; i.bits = Array.from({ length: 7 }, (_, q) => ({ a: q / 6 * 6.283, r: q ? i.r * .62 : 0, y: .07 + q * .012, s: i.r * (q ? .52 : .7) * (.9 + R() * .3), ro: R() * 6 })) });
    const cu = this.cu = by('current'), cm = this.cm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: AIR.uT, c: { value: new THREE.Color(race.course.P.night ? '#7fd8ff' : '#eafcff') } }, vertexShader: 'varying vec2 u; varying float f; void main(){ u = uv; vec4 m = modelViewMatrix * vec4(position, 1.); f = exp(m.z * .006); gl_Position = projectionMatrix * m; }', fragmentShader: `varying vec2 u; varying float f; uniform float uT; uniform vec3 c; float h(float n){ return fract(sin(n * 91.7) * 4375.5); } void main(){ float a = 0.; for (int i = 0; i < 9; i++) { float n = float(i), x = .08 + .84 * h(n + 1.), y = fract(u.y * .8 - uT * (.55 + .4 * h(n + 5.)) + h(n + 9.)), w = .012 + .012 * h(n + 3.); a += smoothstep(w, 0., abs(u.x + .02 * sin(u.y * 9. + n) - x)) * smoothstep(0., .25, y) * smoothstep(.5, .3, y); } float v = abs(u.x - .5) * 2., ch = fract(u.y * 5. + v * .45 - uT * 1.6); a += .5 * smoothstep(.12, .0, abs(ch - .5) - .06) * smoothstep(.75, .3, v); a *= smoothstep(1., .7, v) * smoothstep(0., .1, u.y) * smoothstep(1., .88, u.y); gl_FragColor = vec4(c, min(a, 1.) * .62 * f); }` }); for (const i of cu) { const rows = 14, q = new THREE.PlaneGeometry(1, 1, 1, rows), p = q.attributes.position; for (let r = 0; r < p.count; r++) { const t = p.getY(r), [x, z] = land.at(i.s + t * i.l, i.d); p.setXYZ(r, x + p.getX(r) * 4.6, .06, z) } const m = new THREE.Mesh(q, cm); m.frustumCulled = false; m.renderOrder = 5; this.G.add(m); this.free_.push(q) } this.free_.push(cm);
    this.la = by('lamp'); if (this.la.length) { this.la.forEach(i => { [i.x, i.z] = land.at(i.s, i.d) }); const bb = new Build(), bm = mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide })); bb.add(new THREE.CylinderGeometry(.62, .36, .22, 12, 1, true), TRS(0, .1, 0), '#4f8a3a'); bb.add(new THREE.CircleGeometry(.5, 12).rotateX(-Math.PI / 2), TRS(0, .12, 0), '#5f9a42'); for (let k = 0; k < 9; k++) bb.add(new THREE.IcosahedronGeometry(.12, 0), TRS(Math.cos(k * .698) * .42, .22, Math.sin(k * .698) * .42), k % 2 ? '#ff9a1a' : '#fff0d0'); bb.cyl(.12, .16, .3, 8, TRS(0, .3, 0), '#8a4a22'); const g2 = bb.geo(); const im = new THREE.InstancedMesh(g2, bm, this.la.length); im.frustumCulled = false; this.la.forEach((i, n) => im.setMatrixAt(n, TRS(i.x, .02, i.z, 0, n, 0, 1.3))); this.G.add(im); this.free_.push(g2, bm); this.fl = makeLamps(this.la.map(i => ({ p: [i.x, .85, i.z], c: '#ffa040', s: 2.6, on: .10 }))); this.G.add(this.fl); this.free_.push(this.fl.geometry, this.fl.material) }
    for (const m of [this.lotus, this.pads, wm]) { m.frustumCulled = false; this.G.add(m) } this.P = P; this.update(0);
  }
  update(dt) {
    const P = this.P, T = AIR.uT.value; this.lo.forEach((i, n) => { if (i.got) i.y += dt; P.position.set(i.x, .05 + Math.sin(T * 1.7 + n) * .03 + i.y * 6, i.z - i.y * 9); P.rotation.set(0, T * .5 + n + i.y * 14, 0); P.scale.setScalar(i.got ? Math.max(.001, 1.9 - i.y * 2.4) : 1.55); P.updateMatrix(); this.lotus.setMatrixAt(n, P.matrix) }); this.lotus.instanceMatrix.needsUpdate = true;
    this.weed.forEach((i, n) => { if (i.got) i.off = Math.min(1, i.off + dt * .7); i.bits.forEach((b, q) => { const k = 1 + i.off * 1.6; P.position.set(i.x + Math.cos(b.a) * b.r * k, b.y - i.off * .02, i.z + Math.sin(b.a) * b.r * k); P.rotation.set(0, b.ro + i.off * 2, 0); P.scale.setScalar(b.s * 1.15); P.updateMatrix(); this.wm.setMatrixAt(n * 7 + q, P.matrix) }) }); this.wm.instanceMatrix.needsUpdate = true;
    if (this.fl) { const a = this.fl.geometry.attributes.sz; let ch = false; this.la.forEach((i, n) => { const v = i.got ? 1.15 : .10; if (Math.abs(a.getY(n) - v) > .01) { a.setY(n, a.getY(n) + (v - a.getY(n)) * Math.min(1, dt * 5)); ch = true } }); if (ch) a.needsUpdate = true }
  }
  free() { this.G.removeFromParent(); for (const m of [this.lotus, this.pads, this.wm]) m.dispose(); this.free_.forEach(f => f.dispose()) }
}
