// One match in the box: people, ball, nets, runs, wickets, arguments, cameras. main.js feeds it input and shows its events.
// Axes: the batter stands near z = 0 looking towards -z, the bowler lets go near z = -17.4, off side = +x.
import * as THREE from 'three';
import { World, BOX } from './world.js?v=13';
import { Trail, Bits, Crowd } from './fx.js?v=13';
import { Replay } from './replay.js?v=13';
import { Player, clamp, lerp, ss, damp } from './player.js?v=13';
import { loadEffects, effectsLayer, stepEffects, burst } from './effects.js?v=13';
import { loadPhysics, loosen } from './physics.js?v=13';
import { makeBall, makeStumps, makeBat } from './props.js?v=13';
import { TEAMS, CAST, TRAIT, SKILL, BOWL, BSKILL } from './levels.js?v=13';
import { squad, look, me, SHIRTS } from './me.js?v=13';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// outcomes use a seeded generator: online, both devices seed it the same way for every ball
let rs = (Math.random() * 4294967296) >>> 0; export const seedR = s => { rs = s >>> 0 };
const R = () => { rs = (rs + 0x6D2B79F5) >>> 0; let t = rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
const rnd = (a, b) => a + R() * (b - a), gauss = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) };
const pick = a => a[Math.floor(Math.random() * a.length)];
const G = 9.8, BR = .04, REL = V(.36, 2.02, -17.35), STUMP_Z = 1.0, LEG = 2.6, RUN_D = 16.3;
export const HIT_Z = .2, WIN = .24;
export const TYPES = { fast: { name: 'Fast', v: 21, swing: 0, turn: 0 }, swing: { name: 'Swing', v: 18, swing: 2.6, turn: 0 }, off: { name: 'Off-spin', v: 13, swing: 0, turn: -1.7 }, leg: { name: 'Leg-spin', v: 13, swing: 0, turn: 1.7 }, slow: { name: 'Slower one', v: 11, swing: 0, turn: 0 } };
const TK = Object.keys(TYPES);
const TURF = { roof: { roll: 3.2, bounce: .60, turn: 1, skid: .86 }, metro: { roll: 3.0, bounce: .60, turn: 1, skid: .86 }, rain: { roll: 1.7, bounce: .50, turn: .65, skid: .96 }, old: { roll: 3.2, bounce: .62, turn: 1.1, skid: .87 } };
const FIELD = [[5.6, -7.5], [-5.6, -10.5], [2.8, -22.5]];
const roofY = x => BOX.h + 2.6 * Math.sqrt(Math.max(0, 1 - (x / BOX.x) ** 2));

// people who ask their device for less motion get no camera shake
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export class Match {
  constructor(gfx, L, ev) {
    this.gfx = gfx; this.L = L; this.ev = ev || (() => { }); this.place = L.place; this.T = TURF[L.place]; this.scene = new THREE.Scene(); this.W = new World(L.place, gfx.q, this.scene, gfx.r); this.crowd = new Crowd(gfx.r, this.scene, L.place, gfx.q); gfx.floors = this.W.floors; gfx.wet = !!this.W.wet; gfx.u.grade.value.set(...this.W.L.grade);
    this.cam = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, .08, 420); this.cp = V(1.3, 2.35, 5.4); this.cl = V(-.1, .9, -9); this.cf = 44; this.shake = 0; this.time = 0; this.slow = 1; this.slowT = 0;
    this.us = TEAMS.night; this.them = TEAMS[L.opp]; this.wind = (L.wind || 0) * 1.1; this.bits = new Bits(this.scene); this.trail = new Trail(this.scene);
    this.ball = makeBall(); this.ball.scale.setScalar(1.25); this.scene.add(this.ball); this.ball.visible = false; this.glow = new THREE.PointLight('#e8ff9a', 0, 3, 2); this.scene.add(this.glow);
    this.st1 = makeStumps(this.us.col); this.st1.position.z = STUMP_Z; this.st2 = makeStumps(this.us.col); this.st2.position.z = -19.1; this.st2.rotation.y = Math.PI; this.scene.add(this.st1, this.st2);
    this.marks(); this.people(); this.shades(); if (gfx.q > 0) { this.scene.add(effectsLayer(gfx)); loadEffects(gfx.r) } this.rec = new Replay(this);
    this.st = { runs: 0, wkts: 0, fours: 0, sixes: 0, outs: 0, ballsFaced: 0, dots: 0, wktsTaken: 0, timingSum: 0, timingN: 0, oppRuns: 0, oppWkts: 0, oppBalls: 0, perfect: 0, nets: 0, dham: 0, josh: 0, best: 0 }; this.over = [];
    this.friend = !!(L.vs && L.vs.friend); this.setFirst(L.vs ? L.vs.first : 'bowl'); this.inn = 0; this.target = L.target; this.state = 'idle'; this.aim = { x: .15, z: -5.5, type: 'fast' }; this.win = WIN; this.lag = .04; this.josh = [0, 0]; this.leg = LEG; this.batX = 0; this.shot = null; this.dn = 0;
  }
  setFirst(f) { this.innings = this.L.kind === 'both' || this.L.kind === 'vs' ? (f === 'bat' ? ['bat', 'bowl'] : ['bowl', 'bat']) : [this.L.kind] }
  get two() { return this.innings.length > 1 }
  get batting() { return this.innings[this.inn] === 'bat' }
  get hb() { return this.batting || this.friend }          // a person bats
  get hw() { return !this.batting || this.friend }         // a person bowls
  trait(k, p = this.striker) { const t = this.hb && p && TRAIT[SKILL[p.key]]; return (t && t[2][k]) || (k === 'reach' ? 0 : 1) }
  get win() { return this.win0 * this.trait('win') }
  set win(v) { this.win0 = v }
  // the first ball of every over: runs count double, a wicket also costs five
  get magic() { return !this.L.practice && this.inBalls % 6 === 0 }
  hbP(a, b) { return this.online || this.friend ? (a + b) / 2 : this.batting ? a : b }
  get joshI() { return this.batting ? 0 : 1 }
  get camKind() { return this.hb && !(this.friend && !this.padView && (this.state === 'aim' || this.state === 'idle')) ? 'bat' : 'bowl' }

  people() {
    this.P = {}; const mk = this.mk = (n, kit) => { const c = CAST[n], p = this.P[n] = new Player(n, { ...(n === 'me' ? { ...SHIRTS[me.shirt], look: look() } : kit), num: c.num, name: c.name.toUpperCase().split(' ')[0], say: c.say }); p.key = n; this.scene.add(p.root); return p }; this.ours = squad().map(n => mk(n, this.us.kit)); const T = [this.them.cap, ...['karan', 'vani', 'deepu', 'sultan', 'tenzin'].filter(n => n !== this.them.cap)]; this.theirs = T.map(n => mk(n, this.them.kit));
    this.ump = mk('imran', { base: '#f7f7f2', mid: '#dfe6ea', trim: '#19b8a6', style: 'yoke', bottom: '#23262f' }); this.fan = mk('nikhat', { base: '#ff3d8b', mid: '#ff9ac0', trim: '#fff', style: 'sash', bottom: '#20233a' }); this.all = Object.values(this.P);
  }
  // the player changed how they look: put the new person where the old one stood
  remake() { const o = this.P.me, i = this.ours.indexOf(o); if (!o) return; this.scene.remove(o.root); const p = this.mk('me', this.us.kit); this.ours[i] = p; this.all = Object.values(this.P); for (const k of ['striker', 'non', 'bowler', 'keeper']) if (this[k] === o) this[k] = p; p.place(o.x, o.z, o.yaw); p.look.copy(o.look); if (o.bat) p.giveBat(this.batSkin(p)); p.play(o.act); this.settle([p]) }
  marks() {
    const m = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide }), flat = (g, mt, y) => { const o = new THREE.Mesh(g.rotateX(-Math.PI / 2), mt); o.position.y = y; o.visible = false; o.renderOrder = 4; this.scene.add(o); return o }; this.ring = flat(new THREE.RingGeometry(.21, .30, 40), m('#d6ff3d'), .045); this.dotM = flat(new THREE.CircleGeometry(.08, 24), m('#d6ff3d'), .046); this.ring.material.color.multiplyScalar(1.4);
    this.bands = new THREE.Group(); for (const [c, a, b] of [['#ff5d7a', -10, -7.2], ['#ffd23f', -7.2, -4.6], ['#6fe0ff', -4.6, -2.4], ['#d6ff3d', -2.4, -.9]]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(1.6, b - a - .06).rotateX(-Math.PI / 2), m(c)); o.material.opacity = .30; o.position.set(0, .042, (a + b) / 2); this.bands.add(o) } this.bands.visible = false; this.scene.add(this.bands);
    this.path = new THREE.InstancedMesh(new THREE.SphereGeometry(.035, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .75, depthWrite: false }), 26); this.path.frustumCulled = false; this.path.visible = false; this.scene.add(this.path);
    const g = new THREE.Group(), am = m('#d6ff3d'), s = new THREE.Shape(); s.moveTo(-.08, 0); s.lineTo(-.08, 2.1); s.lineTo(-.32, 2.1); s.lineTo(0, 2.75); s.lineTo(.32, 2.1); s.lineTo(.08, 2.1); s.lineTo(.08, 0); s.closePath(); g.add(new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), am)); g.visible = false; g.renderOrder = 5; this.arrow = g; this.arrowM = am; this.scene.add(g);
  }
  // who does what this innings
  arrange() {
    const bat = this.batting, B = bat ? this.ours : this.theirs, F = bat ? this.theirs : this.ours; for (const p of this.all) { p.takeBat(); p.v = 0 } const w = this.inWkts || 0; this.order = B; if (!w) { this.gone = []; this.striker = B[0]; this.non = B[1] }
    this.bowler = bat ? F[0] : F[0]; if (this.L.opp === 'nets' && bat) { this.bowler = this.theirs[0] } this.keeper = F[4]; this.fld = [F[1], F[2], F[3]]; this.fld.forEach((f, i) => { f.home = V(FIELD[i][0], 0, FIELD[i][1]) }); this.fz = undefined; this.lastB = null; this.seen = []; this.hist = []; this.weak = {}; this.bench = B.filter(p => p !== this.striker && p !== this.non); this.st1.traverse(() => { }); this.reset(true);
  }
  // who bowls this over. Nobody bowls two in a row; a person picks from the rest, the computer sends its captain first and then changes
  pickBowler(cb) {
    const all = [this.bowler, ...this.fld, this.keeper], l = all.filter(p => p !== this.lastB), go = k => { if (this.state !== 'pickbowl') return; this.setBowler(l.find(p => p.key === k) || l[0]); this.reset(true); cb() }; this.state = 'pickbowl';
    if (this.hw && !this.auto) { this.setCam(true); this.ev('nextBowl', { l: l.map(p => p.key), go }) } else go(!this.lastB ? this.bowler.key : l.find(p => p === this.capB || p !== this.keeper).key);
  }
  // the old bowler takes over the place in the field that the new one leaves
  setBowler(p) { const o = this.bowler; if (!this.lastB) this.capB = o; this.lastB = p; if (p === o) return; const i = this.fld.indexOf(p); if (i >= 0) { o.home = p.home; this.fld[i] = o } else this.keeper = o; this.bowler = p }
  skillB(k, d) { const s = this.hw && this.bowler && BOWL[BSKILL[this.bowler.key]]; return (s && s[2][k]) ?? d }
  // a wicket fell: the batting side sends in somebody who has not been out yet, and they take strike
  wicket(r, cb) {
    const out = r.who === 'non' ? this.non : this.striker, stay = out === this.striker ? this.non : this.striker; this.gone.push(out); let l = this.order.filter(p => p !== stay && !this.gone.includes(p)); if (!l.length) l = this.order.filter(p => p !== stay && p !== out);
    const n = this.inn + '.' + this.inWkts, go = k => { if (this.state !== 'pickbat') return; const p = l.find(q => q.key === k) || l[0]; this.striker = p; this.non = stay; this.bench = this.order.filter(q => q !== p && q !== stay); for (const q of this.order) { q.takeBat(); q.v = 0 } this.reset(true); if (this.hb) { if (this.online) this.online.send('nb', { n, k: p.key }); this.ev('batIn', { k: p.key }) } cb() };
    this.state = 'pickbat'; if (this.online && !this.hb) { this.nbGo = [n, go]; this.nbTry() } else if (this.auto || !this.hb || l.length < 2) go(l[0].key); else { this.setCam(true); this.ev('nextBat', { l: l.map(p => p.key), go }) }
  }
  remoteNext(d) { (this.rnb = this.rnb || {})[d.n] = d.k; this.nbTry() }
  nbTry() { const g = this.nbGo; if (g && this.rnb && this.rnb[g[0]]) { this.nbGo = null; g[1](this.rnb[g[0]]) } }
  reset(snap) {
    this.batX = 0; this.batZ = 0; const s = this.striker; s.place(-.42, .05, Math.PI / 2); s.giveBat(this.batSkin(s)); s.play('bat', { lift: 0 }); const n = this.non; n.place(-2.35, -17.7, .25); n.giveBat(this.batSkin(n)); n.play('stand'); this.bowler.place(.62, -22.9, 0); this.bowler.play('stand'); this.keeper.place(-.25, 3.0, Math.PI + .05); this.keeper.play('stand');
    this.fld.forEach(f => { if (snap) f.place(f.home.x, f.home.z, Math.atan2(-f.home.x, -f.home.z)); f.goal = null; f.play('stand'); f.fid = Math.random() * 3 }); if (snap) { const S = this.W.seats, b = this.bench; b.forEach((p, i) => { const [x, z, y] = S[i + 1]; p.place(x, z, y); p.play('sit') }); this.ump.place(2.7, -20.0, -.12); this.ump.play('hips'); this.fan.place(...S[7]); this.fan.play('sit') } else this.ump.play('hips');
    this.st1.reset(); this.st2.reset(); this.ball.visible = false; this.trail.clear(); this.held = null; this.ball.userData.magic(false); for (const k of ['ring', 'dotM', 'path', 'bands']) this[k].visible = false; this.runner = null; this.chaser = null; this.fielded = false; this.diving = false; this.dead = false; this.end = 0;
  }
  batSkin(p) { return this.ours.includes(p) ? { a: this.us.col, b: '#4a2fd0', name: 'BAAZI' } : { a: this.them.kit.trim, b: this.them.kit.mid, name: 'DHONA' } }

  start() { this.inn = 0; this.beginInnings() }
  beginInnings() {
    this.inBalls = 0; this.inRuns = 0; this.inWkts = 0; this.over = []; this.dn = 0; this.arrange(); if (this.two) this.target = this.inn === 0 ? 0 : (this.innings[0] === 'bat' ? this.st.runs : this.st.oppRuns) + 1; if (this.inn) this.target = Math.max(1, this.target); this.argued = !!(this.online || this.friend || this.L.noArg); this.josh = [0, 0]; this.setDham();
    this.ev('innings', { bat: this.batting, target: this.target, balls: this.L.balls, wkts: this.L.wkts }); if (this.L.practice) this.nextBall(1.5); else this.pickBowler(() => this.nextBall(1.5));
  }
  // the Dhamaka board moves every over (same place on both devices)
  setDham() { const k = (this.inn * 7 + Math.floor(this.inBalls / 6) * 3 + this.place.length) % 5; this.W.setDhamaka([[0, 4.2], [1, -15], [-1, -13], [0, -4.6], [1, -9]][k]) }
  nextBall(w = 1.1) { this.setField(); this.reset(); this.state = 'wait'; this.wait = w; if (this.hw) { this.state = 'aim'; this.showAim() } const mg = this.magic; this.ball.userData.magic(mg); this.ring.material.color.set(mg ? '#ffb52e' : '#d6ff3d').multiplyScalar(1.4); if (this.hw) this.ev('aim', {}); if (mg) this.ev('magic', {}); this.setCam(true); this.board() }
  board(sub) { const b = this.batting; this.W.score({ a: (b ? this.us : this.them).short, b: this.L.balls < 90 ? `${Math.floor(this.inBalls / 6)}.${this.inBalls % 6}` : '', big: this.L.balls < 90 ? `${this.inRuns}/${this.inWkts}` : '2:00', r: this.target && this.L.balls < 90 ? 'T ' + this.target : '', sub: sub || (this.L.balls < 90 ? PLACE_SUB[this.place] : 'AM · NIGHT SLOT') }) }

  // ---------------------------------------------------------------- bowling
  setAim(x, z) { this.aim.x = clamp(x, -1.1, 1.1); this.aim.z = clamp(z, -10, -.6); this.updAim() }
  nudgeAim(dx, dz) { this.setAim(this.aim.x + dx, this.aim.z + dz) }
  // two friends with a phone each (padView): the bowler aims on the phone, so the screen keeps the batter's view and gives nothing away
  showAim() { if (this.state !== 'aim') return; const v = !this.padView; this.bands.visible = this.ring.visible = this.dotM.visible = v; this.updAim() }
  updAim() {
    if (!this.hw) return; this.ring.position.set(this.aim.x, .045, this.aim.z); this.dotM.position.set(this.aim.x, .046, this.aim.z); const d = this.plan0(this.aim.type, this.aim.x, this.aim.z, .7, false, this.arm()), p = d.p0.clone(), v = d.v0.clone(), M = new THREE.Matrix4(); let n = 0; for (let i = 0; i < 26 * 9 && p.z < 1; i++) { if (i % 9 === 0) this.path.setMatrixAt(n++, M.makeTranslation(p.x, p.y, p.z)); this.fly(p, v, d, 1 / 160, null, true) } this.path.count = n; this.path.instanceMatrix.needsUpdate = true; this.path.visible = !this.padView; this.ev('aimInfo', { type: this.aim.type, len: this.lenName(this.aim.z), line: this.lineName(this.aim.x) });
  }
  // what the bowler's own skill does to the ball
  arm() { return { sp: this.skillB('sp', 1), sw: this.skillB('sw', 1), tn: this.skillB('tn', 1) * (this.padView ? .5 : 1), f: this.skillB('f', 0) } }
  lenName(z) { return z > -2.4 ? 'yorker' : z > -4.6 ? 'full' : z > -7.2 ? 'good length' : 'short' }
  lineName(x) { return x < -.25 ? 'leg side' : x < .3 ? 'on the stumps' : x < .65 ? 'off stump' : 'wide outside off' }
  typeFor(p) { return p >= .7 ? 'fast' : p >= .42 ? 'swing' : this.aim.x > .15 ? 'off' : 'leg' }
  previewPower(p) { const t = this.typeFor(p); if (t !== this.aim.type) { this.aim.type = t; this.updAim() } }
  bowl(power = .7) {
    if (this.state !== 'aim') return false; const pw = this.pw = clamp(power, 0, 1); this.aim.type = this.typeFor(pw); this.path.visible = false; const josh = this.josh[1 - this.joshI] >= 1, sc = (.09 + (1 - pw) * .11) * (josh ? .4 : 1) * this.skillB('sc', 1) * (this.place === 'rain' ? 1.25 : 1); this.useJosh(1 - this.joshI, josh);
    this.pl = { k: this.key(), type: this.aim.type, bx: this.aim.x + gauss() * sc, bz: this.aim.z + gauss() * sc * 1.6, power: pw, josh, ...this.arm(), seed: (Math.random() * 4294967296) >>> 0 }; if (this.online) this.online.send('ob', this.pl); this.go(); return true;
  }
  useJosh(i, on) { if (on) { this.josh[i] = 0; this.ev('josh', { v: 0, i }) } }
  addJosh(i, v) { if (this.L.practice) return; const a = this.josh[i]; this.josh[i] = clamp(a + v, 0, 1); if (this.josh[i] !== a) this.ev('josh', { v: this.josh[i], i, full: a < 1 && this.josh[i] >= 1 }) }
  bandAt() { const z = this.aim.z; return z < -7.2 ? 'Short' : z < -4.6 ? 'Good' : z < -2.4 ? 'Full' : 'Yorker' }
  key() { return this.inn + '.' + this.dn }
  // online the batter's device decides every ball, so both screens always agree on the score
  remoteResult(d) { (this.rr = this.rr || {})[d.k] = d.r } remoteBowl(d) { (this.rb = this.rb || {})[d.k] = d } remoteSwing(d) { (this.rsw = this.rsw || {})[d.k] = d }
  tally() { if (this.batting) { this.st.runs = this.inRuns; this.st.wkts = this.inWkts } else { this.st.oppRuns = this.inRuns; this.st.oppWkts = this.inWkts; this.st.oppBalls = this.inBalls } }
  // the run-up starts
  go() { this.rec.clear(); this.state = 'runup'; this.tau = -1.35; this.delivery = null; this.swung = false; this.pend = null; this.live = null; this.fld.forEach(f => { if (this.online || Math.hypot(f.x - f.home.x, f.z - f.home.z) > 3) f.place(f.home.x, f.home.z); f.v = 0 }); if (this.friend) this.setCam(true); if (this.hb) { this.bands.visible = false; this.ring.visible = this.dotM.visible = false } }
  aiBowl() {
    if (this.L.practice) return { k: this.key(), type: 'slow', bx: rnd(-.05, .22), bz: rnd(-5.6, -4.4), power: .75 };     // the camera school: easy balls, all alike
    const pace = this.L.pace || .7, cap = this.bowler.key; let type = pick(TK); const q = Math.random(); if (cap === 'sultan') type = q < .7 ? 'fast' : q < .85 ? 'swing' : 'slow'; else if (cap === 'vani') type = q < .6 ? 'swing' : q < .8 ? 'fast' : 'slow'; else if (cap === 'deepu') type = q < .4 ? 'off' : q < .75 ? 'leg' : 'fast'; else if (this.L.opp === 'nets') type = q < .8 ? 'slow' : 'swing';
    let bx = rnd(-.22, .55); if (this.solo && this.L.opp !== 'nets') { const w = Object.entries(this.weak || {}).sort((a, b) => b[1] - a[1])[0]; if (w && w[1] > .5 && Math.random() < .2 + .25 * pace) type = w[0]; if (this.fz === -1) bx = rnd(.05, .62); else if (this.fz === 1) bx = rnd(-.28, .2) }
    return { k: this.key(), type, bx, bz: rnd(-7.2, -2.6) + (Math.random() < .1 ? -2 : 0), power: .5 + .5 * pace };
  }
  plan0(type, bx, bz, power, josh, a = {}) {
    const T = TYPES[type], v = T.v * (.78 + .32 * power) * (this.padView ? type === 'fast' || type === 'swing' ? .74 : .82 : this.online || this.friend ? .85 : !this.hw ? .62 + .3 * (this.L.pace || .7) : 1) * (josh ? 1.15 : 1) * (a.sp || 1), p0 = REL.clone(), dh = Math.hypot(bx - p0.x, bz - p0.z), tb = dh / v, sw = T.swing * (a.sw || 1) * (type === 'swing' ? (bx > .2 ? -1 : 1) : 0) + this.wind * .6;
    return { type, p0, v0: V((bx - p0.x - .5 * sw * tb * tb) / tb, (-p0.y + BR + .5 * G * tb * tb) / tb, (bz - p0.z) / tb), sw, turn: T.turn * (a.tn || 1) * this.T.turn * (josh ? 1.3 : 1), sly: a.f || 0, speed: v, bx, bz, kmh: Math.round(v * 3.6 * 1.35), josh, bounced: false };
  }
  fly(p, v, d, dt, cb, dry) { v.x += (d.bounced ? this.wind * .3 : d.sw) * dt; v.y -= G * dt; p.addScaledVector(v, dt); if (p.y < BR && v.y < 0) { p.y = BR; v.y *= -this.T.bounce; if (!d.bounced) { d.bounced = true; v.x += d.turn * (d.tk ?? 1); v.z *= this.T.skid; v.x *= .9; cb && cb() } else { v.x *= .85; v.z *= .85 } } }
  predict(d) { const p = d.p0.clone(), v = d.v0.clone(), q = { ...d, bounced: false }; let t = 0, at = null, stumps = false; for (let i = 0; i < 1200; i++) { const z = p.z; this.fly(p, v, q, 1 / 240); t += 1 / 240; if (!at && z < this.hitZ && p.z >= this.hitZ) at = { t, p: p.clone(), v: v.clone() }; if (z < STUMP_Z && p.z >= STUMP_Z) { stumps = Math.abs(p.x) < .19 && p.y < .80; break } } return { at, stumps } }
  release() {
    const a = this.pl; if (a.seed != null) seedR(a.seed); const d = this.plan0(a.type, a.bx, a.bz, a.power, a.josh, a); d.tk = .8 + R() * .4; this.delivery = d; d.pr = this.predict(d); this.ball.visible = true; this.bp = d.p0.clone(); this.ball.position.copy(this.bp); this.bv = d.v0.clone(); this.trail.clear(); this.trail.style(a.josh ? 1 : this.magic ? 2 : 0); this.state = 'flight'; this.ft = 0; this.broke = false; const pr = d.pr; d.wide = !pr.at || pr.at.p.x < -.78 || pr.at.p.x > 1.15 || pr.at.p.y > 1.85; if (this.online) this.dn++;
    // how slowly the ball seems to die behind the bat while a late swing can still count
    this.setHang(); this.ev('release', { eta: pr.at ? pr.at.t : .9, kmh: d.kmh, type: a.type, bat: this.hb, josh: a.josh }); if (this.hb) { this.ring.position.set(a.bx, .045, a.bz); this.ring.visible = true } this.ai = null; if (!this.hb) this.aiPlan(d);
  }

  // ---------------------------------------------------------------- batting
  // ---------------------------------------------------------------- the other side pays attention
  // only against the computer: a friend must read you with their own eyes
  get solo() { return !this.online && !this.friend }
  // two of the last three shots went the same way: their captain moves the field there, and leaves the other side open
  setField() {
    if (!this.fld || !this.batting) return; const l = (this.seen || []).slice(-3), n = s => l.filter(a => s === 0 ? Math.abs(a) < .3 : a * s >= .3).length, z = !this.solo || this.L.practice || l.length < 2 ? null : [-1, 0, 1].find(s => n(s) > 1) ?? null, F = z === null ? FIELD : z ? [[5.6 * z, -6.4], [-3.4 * z, -11.5], [5.2 * z, -17.5]] : [[4.2, -9], [-4.2, -12], [.9, -24]]; if (z === this.fz) return; const first = this.fz === undefined; this.fz = z;
    // everybody takes the nearest new place
    const left = F.slice(); for (const f of this.fld) { left.sort((a, b) => Math.hypot(a[0] - f.home.x, a[1] - f.home.z) - Math.hypot(b[0] - f.home.x, b[1] - f.home.z)); const p = left.shift(); f.home = V(p[0], 0, p[1]) } if (first || z === null) return; this.bowler.play('point', { to: V(z * 5, 1, -9) }); this.ev('field2', { z });
  }
  // what the bowler has learnt about you: which ball you mistimed, and which side you like
  learn(type, dt, ok) { const m = this.weak = this.weak || {}, bad = !ok ? 1 : Math.abs(dt) / this.win; m[type] = (m[type] ?? .4) * .5 + bad * .5 }
  // bowling the same ball again and again: the batter has read it. A clear change of pace or length does the opposite
  readBall(d) { const h = this.hist = this.hist || [], band = d.bz > -2.4 ? 3 : d.bz > -4.6 ? 2 : d.bz > -7.2 ? 1 : 0; let n = 0; for (let i = h.length - 1; i >= 0 && h[i].band === band && h[i].type === d.type; i--) n++; const p = h.at(-1), mix = p ? Math.min(1, Math.abs(p.v - d.speed) / 7) * .22 + (p.band !== band ? .10 : 0) : 0; h.push({ band, type: d.type, v: d.speed }); if (n > 1) this.ev('read', { n }); return n > 1 ? -.16 * Math.min(3, n) : mix }

  // sideways across the crease, and down the pitch (front foot, z below 0) or back towards the stumps (back foot)
  moveBat(dx, dz = 0) { this.setBat(this.batX + dx, this.batZ + dz) }
  // camera play: this.hands is where the player holds their hands right now (null when they are out of the picture)
  // still hands are smoothed, quick ones are followed at once; g = how far the hands are through a swing
  handAt(dt) { const h = this.hands, o = this.hs = this.hs || { x: 0, y: -1, w: 0, g: 0 }; o.w = damp(o.w, h && this.hb ? 1 : 0, h ? 9 : 4, dt); o.g = damp(o.g || 0, h && h.sw ? 1 : 0, h && h.sw ? 24 : 5, dt); if (h) { const f = o.w < .1 ? 1 : 1 - Math.exp(-dt * (14 + 8 * Math.min(7, h.fast || 0))); o.x += (h.x - o.x) * f; o.y += (h.y - o.y) * f } return o.w > .01 ? { ...o } : null }
  setBat(x, z) {
    if (!this.hb || this.swung || this.scn || !['wait', 'runup', 'flight', ...(this.padView ? ['aim'] : [])].includes(this.state)) return; x = clamp(x, -.75, .75); z = clamp(z, -1.3, .4); const mz = Math.abs(z - this.batZ) > .002; if (!mz && Math.abs(x - this.batX) < .002) return; this.batX = x; this.batZ = z; if (mz) this.replanAt(); if (this.online) { const n = this.time; if (n - (this.mvT || 0) > .08) { this.mvT = n; this.online.send('mv', { k: this.key(), x, z }) } }
  }
  get hitZ() { return HIT_Z + this.batZ }
  // the ball meets a batter on the front foot earlier
  replanAt() { const d = this.delivery; if (!d || this.state !== 'flight') return; const a = this.predict(d).at; if (a) { d.pr.at = a; this.setHang() } }
  setHang() { const at = this.delivery.pr.at; this.hang = at ? clamp((STUMP_Z - this.hitZ) / (at.v.z * (this.win * .8 + this.lag)), .10, 1) : 1 }
  get foot() { return this.batZ < -.4 ? 'front' : this.batZ > .18 ? 'back' : '' }
  // power 0..1, aim -1 leg .. 1 off, loft 0..1, dt = seconds from perfect if the phone measured it
  // live(): camera play, the shot as the hands are making it, read again right up to the moment the bat meets the ball
  swing({ power = .7, aim = 0, dt = null, loft = null, live = null } = {}) {
    if (!this.hb || this.swung || !['flight', 'wait', 'runup'].includes(this.state)) return null; if (this.state !== 'flight') { this.air = .9; this.striker.play('bat', { sw: { t: -.2, at: V(0, .7, .2), aim, loft: loft ?? power } }, .06); return { early: true } }
    const pr = this.delivery.pr, t = dt != null ? dt : this.ft - (pr.at ? pr.at.t : 9), josh = this.josh[this.joshI] >= 1; const h = { dt: t, power, aim, loft: loft ?? power, win: this.win, batX: this.batX, batZ: this.batZ, josh }; if (live) this.live = live; this.take(h); if (this.online) { if (live && h.ok) this.lateOs = true; else this.online.send('os', { k: this.pl.k, ...h }) } return { dt: t, contact: this.canHit(h) };
  }
  take(h) { if (h.batZ != null && h.batZ !== this.batZ) { this.batZ = h.batZ; this.replanAt() } this.swung = true; this.pend = h; const pr = this.delivery.pr, w = pr.at ? Math.max(this.live ? .05 : .055, pr.at.t - this.ft) : .1; h.go = this.ft + w; h.ok = this.canHit(h) && !this.broke; this.batX = h.batX ?? 0; const at = pr.at ? pr.at.p.clone() : V(.2, .7, .2); if (!h.ok) at.y += .22; this.sw = { t: -Math.min(.32, w), at, aim: h.aim, loft: h.loft }; this.striker.play('bat', { sw: this.sw }, .07) }
  canHit(h) { const a = this.delivery && this.delivery.pr.at, bx = h.batX ?? 0; return !!(a && Math.abs(h.dt) <= h.win && a.p.x - bx > -.80 - this.trait('reach') && a.p.x - bx < 1.15 + this.trait('reach')) }
  aiPlan(d) {
    const pr = d.pr, sk = this.them.skill ?? .45; if (!pr.at || d.wide || Math.abs(pr.at.p.x) > .85) return; let f = pr.stumps ? .35 : 0; const z = d.bz; f += z > -2.4 && z < -.9 ? .45 : z > -7.2 && z < -4.6 ? .25 : z <= -7.2 ? -.25 : z > -.9 ? -.35 : 0; if (d.type === 'slow') f += .3; if (d.type === 'off' || d.type === 'leg') f += .15; f += (d.speed - 15) / 30; if (d.josh) f += .6; f += d.sly; if (this.solo) f += this.readBall(d); f = Math.max(-.6, f);
    const dt = clamp(gauss() * .078 * (1 + f) * (1.4 - sk), -.32, .32), pw = clamp((f < .3 ? rnd(.72, 1) : rnd(.4, .8)) + sk * .15, 0, 1); this.ai = { at: pr.at.t + Math.min(dt, .04) - .32, h: { dt, power: pw, aim: rnd(-.8, .8), loft: R() < .12 + sk * .25 ? .7 + .2 * sk : pw * .4, win: .24, batX: 0, josh: false } };
  }
  contact(h) {
    const d = this.delivery, pr = d.pr, q = 1 - Math.pow(Math.min(1, Math.abs(h.dt) / h.win), 1.8), pct = Math.round(q * 100); this.bp.copy(pr.at.p); // a person's shot goes where they aimed it; timing decides how clean it is
    let phi = this.hb ? h.aim * 1.12 + (h.dt / h.win) * .10 + gauss() * (1 - q) * .08 : h.aim * .85 + (h.dt / h.win) * .5 + gauss() * (1 - q) * .25, sp = 8 + 17.5 * h.power * (.28 + .72 * q) + .2 * d.speed, el = (h.loft > .62 ? .30 + .28 * (h.loft - .62) / .38 : .05 + h.loft * .2) + (1 - q) * (this.hb ? h.loft > .62 ? rnd(-.05, .20) : rnd(0, .14) : rnd(-.05, .35)), edge = false; sp *= this.trait('pw'); if (h.josh) { sp *= 1.28; el = Math.max(el, .16) }
    if (q < .2 && R() < this.hbP(.3, .5)) { edge = true; phi = rnd(2.3, 3.1) * (R() < .5 ? -1 : 1); sp *= .45; el = rnd(.1, .6) } this.bv.set(Math.sin(phi) * sp * Math.cos(el), sp * Math.sin(el), -Math.cos(phi) * sp * Math.cos(el)); { // front foot suits full balls, back foot suits short ones
      const f = this.foot, short = d.bz < -7.2, full = d.bz > -4.6; if (f === 'front') { this.bv.multiplyScalar(full ? 1.10 : short ? .82 : 1.03) } else if (f === 'back') this.bv.multiplyScalar(short ? 1.12 : full ? .86 : .98) }
    if (this.batting && !edge) (this.seen = this.seen || []).push(h.aim); if (this.batting) this.learn(d.type, h.dt, true); this.state = 'play'; this.pt = 0; this.rec.mark('hit', this.bp, h.josh); this.H = { q, pct, edge, sp, bounces: 0, net: 0, bonus: 0, josh: h.josh, nets: 0, by: [] }; if (this.batting) { this.st.timingSum += pct; this.st.timingN++; if (pct >= 90) this.st.perfect++; if (h.josh) this.st.josh++ } this.useJosh(this.joshI, h.josh); if (!edge) this.addJosh(this.joshI, (.08 + .30 * q * q) * this.trait('josh')); this.leg = LEG * (this.trait('leg') + this.trait('leg', this.non)) / 2 * (this.selfRun ? .7 : 1);
    this.trail.clear(); this.trail.style(h.josh ? 1 : this.magic ? 2 : 0); this.bits.burst(this.bp, h.josh ? 50 : 10 + 20 * q | 0, { v: 3 + 4 * q, c: h.josh ? ['#ff8a1f', '#ffd34d', '#ff3d3d'] : ['#fff6c2', '#d6ff3d'], s: .07, d: .4 }); if (!edge && (q > .84 || h.josh)) this.flash(this.bp, h.josh); if (q > .72 || h.josh) { this.slow = .22; this.slowT = h.josh ? .34 : .16; this.shake = .05 + q * .05 } this.ring.visible = false;
    this.ev('hit', { pct, power: h.power, edge, bat: this.hb, josh: h.josh, foot: this.foot, aim: h.aim, loft: h.loft, kmh: Math.round(sp * 3.6 * 1.2) }); this.think = 0; this.fld.forEach(f => { f.rt = .13 + Math.random() * .10 }); this.planField(); this.runner = { on: false, t: 0, leg: 0, done: 0, want: 0, back: false, ai: this.selfRun ? .06 : .3 };
  }

  // ---------------------------------------------------------------- the ball in the box
  // one small step; E collects what it touched. Used for the real ball and for the fielders' guess.
  step(p, v, h, H, E) {
    v.y -= G * h; v.x += this.wind * .4 * h; p.addScaledVector(v, h); const X = BOX.x - .05;
    if (p.y < BR && v.y < 0) { p.y = BR; if (v.y < -1) E && E('bounce'); v.y *= -this.T.bounce; v.x *= .8; v.z *= .8; H.bounces++ } if (p.y <= BR + .01 && Math.abs(v.y) < .6) { v.y = 0; p.y = BR; const s = Math.hypot(v.x, v.z), n = Math.max(0, s - this.T.roll * h); if (s > 0) { v.x *= n / s; v.z *= n / s } }
    const board = p.y < BOX.wall; if (Math.abs(p.x) > X) { const s = Math.sign(p.x); p.x = s * X; v.x *= board ? -.42 : -.20; v.z *= board ? .72 : .5; if (!board) v.y *= .45; H.net++; if (E && E('side', s)) return true } if (p.z < BOX.z0 + .08) { p.z = BOX.z0 + .08; if (E && E('far')) return true; v.z *= -.3 } if (p.z > BOX.z1 - .08) { p.z = BOX.z1 - .08; v.z *= board ? -.4 : -.2; v.x *= .5; if (E && E('back')) return true }
    const r = roofY(p.x) - .06; if (p.y > r && v.y > 0) { p.y = r; H.net++; v.y *= -.12; v.x *= .62; v.z *= .62; if (E && E('roof')) return true } return false;
  }
  inDham(p, side) { const d = this.W.dSpot; if (!d) return false; return d[0] === side && Math.abs((side === 0 ? p.x : p.z) - d[1]) < 1.5 && Math.abs(p.y - 2.1) < .95 }
  hitNet(kind, s) {
    const H = this.H, p = this.bp, f = H.bounces === 0; if (kind === 'bounce') { this.ev('bounce', {}); this.bits.burst(p, 5, { v: 1.3, up: 1, c: this.place === 'rain' ? '#bfe6ff' : ['#16210f', '#5c7a3a'], d: .32, s: .035 }); return } this.W.netHit(p); this.rec.mark('net', p); this.bits.burst(p, 12, { v: 2.5, c: '#fff6c2', d: .35, s: .05 });
    if ((kind === 'far' || kind === 'side') && this.inDham(p, kind === 'far' ? 0 : s)) { this.bits.burst(p, 90, { v: 7, c: ['#ff3d8b', '#ffd34d', '#fff', '#ff8a1f'], d: 1, s: .11 }); if (this.batting) this.st.dham++; burst('hit', tv.copy(p), { scale: 1.1, t: 1.6, tint: [255, 190, 80, 255] }); this.ballResult({ runs: 8, six: true, dham: true, text: 'DHAMAKA!', sub: 'Eight runs off the board' }); return true }
    if (kind === 'far') { if (f) this.ballResult({ runs: 6, six: true, text: 'CHHAKKA!', sub: H.net ? 'Side net, then the far net. Six!' : 'Far net on the full. Six!' }); else this.ballResult({ runs: 4, four: true, text: 'CHAUKA!', sub: 'Off the turf into the far net. Four!' }); return true }
    this.ev('net', { roof: kind === 'roof', board: p.y < BOX.wall }); if (kind === 'side') { H.nets++; if (H.nets === 1) { H.bonus = f && p.y > BOX.wall ? 2 : 1; if (this.batting) this.st.nets++; this.ev('bonus', { n: H.bonus }) } } else if (kind === 'back' && !H.nets) { H.nets++; H.bonus = 1; this.ev('bonus', { n: 1 }) }
    if (this.replan !== false) this.think = .20; return false; // they keep running on the old line until they have seen where it went
  }
  sim() { const p = this.bp.clone(), v = this.bv.clone(), H = { bounces: this.H.bounces, net: this.H.net }, out = []; let end = false; for (let i = 0; i < 420; i++) { out.push({ t: i / 60, p: p.clone(), b: H.bounces, y: v.y }); for (let k = 0; k < 4 && !end; k++) end = this.step(p, v, 1 / 240, H, e => e === 'far'); if (end) break } return out }
  planField() {
    const pts = this.sim(); let best = null; const P = [...this.fld, this.bowler]; if (this.bp.z > -3) P.push(this.keeper); for (const f of P) { const late = f === this.bowler ? .55 : this.pt > .3 ? .08 : .36; for (const s of pts) { if (s.t < .12 || s.p.y > 2.35) continue; const d = Math.hypot(s.p.x - f.x, s.p.z - f.z), stand = late + Math.max(0, d - .7) / 5.9, dive = late + Math.max(0, d - 1.75) / 5.9; if (dive <= s.t && s.p.y < 1.35 && stand > s.t && s.b === this.H.bounces && s.t < 2.2) { const c = s.t + .55; if (!best || c < best.c) best = { f, c, t: s.t, p: s.p.clone(), dive: true }; } if (stand <= s.t) { if (!best || s.t < best.c) best = { f, c: s.t, t: s.t, p: s.p.clone(), dive: false }; break } } }
    this.chaser = best ? best.f : null; this.chase = best; if (best) best.t0 = this.pt; for (const f of P) f.goal = null; if (best) { let { x, z } = best.p; if (best.dive) { const dx = x - best.f.x, dz = z - best.f.z, d = Math.hypot(dx, dz) || 1, k = Math.max(0, d - 1.35) / d; x = best.f.x + dx * k; z = best.f.z + dz * k } best.f.goal = V(clamp(x, -8.9, 8.9), 0, clamp(z, -27.3, 5.6)) }
  }
  updPlay(dt) {
    const p = this.bp, v = this.bv, H = this.H; this.pt += dt; const ns = Math.max(1, Math.ceil(dt * 239.9)); if (!this.fielded) for (let i = 0; i < ns; i++) { if (this.step(p, v, dt / ns, H, (k, s) => this.hitNet(k, s))) { if (this.state !== 'play') return } if (this.state !== 'play') return }
    if (this.think > 0 && !this.fielded && (this.think -= dt) <= 0) this.planField(); if (!this.fielded && p.y < .12) { const s = Math.hypot(v.x, v.z); if (this.place === 'rain' && s > 1.5 && Math.random() < dt * 26) this.bits.burst(p, 2, { v: .5 + s * .10, up: 1.2, c: '#cfe9ff', d: .32, s: .045 }) }
    const f = this.chaser, C = this.chase; if (f && !this.fielded) {
      const d = Math.hypot(p.x - f.x, p.z - f.z), left = C.t0 + C.t - this.pt; if (C.dive && !this.diving && left < .24 && d < 3.2) { this.diving = true; const yaw = Math.atan2(v.x, v.z) + Math.PI; f.yaw = yaw; const l = f.toL(C.p); f.goal = null; f.play('dive', { at: C.p.clone(), side: l[0] >= 0 ? 1 : -1, got: true }, .1) }
      const reach = this.diving ? (left < .03 ? 9 : 0) : d < .95 && p.y < 2.35 ? 9 : 0; if (reach) {
        if (H.bounces === 0 && !H.net && p.y > .12) {      // off a net it is never out, the ball just stays live
          const s = v.length(); let pc = clamp(1.0 - s / 34, .2, .9) * this.hbP(.72, 1); if (this.diving) pc *= .62; if (R() < pc) { this.caught(f); return } this.ev('drop', {}); f.play(this.diving ? 'dive' : 'catch', { ...f.p, at: p.clone(), got: false, keep: this.diving }); v.multiplyScalar(.3); v.y = 1.2; H.dropped = true; this.chaser = null; this.diving = false; this.again = .7; return }
        if (p.y < 1.0 || H.net) { this.gather(f); return } } }
    if (this.again > 0 && (this.again -= dt) <= 0) this.planField(); if (!this.chaser && !(this.again > 0) && !this.fielded) this.planField(); if (f && !this.fielded && C && this.pt > C.t0 + C.t + .5) { this.diving = false; this.planField() }
    if (this.fielded) { this.retT -= dt; const G0 = V(.1, 1, this.endZ()); if (this.retT > this.retD) this.fielder.hand('R', p); else { if (!this.thrown) { this.thrown = true; this.from = p.clone() } const u = clamp(1 - this.retT / this.retD, 0, 1); p.lerpVectors(this.from, G0, u); p.y += Math.sin(u * Math.PI) * (this.retD * 1.7) } if (this.retT <= 0) { if (!this.dead) this.home0(); if (this.state !== 'play') return; if (!this.runner.on) { this.done(); return } } } if (this.pt > 14) this.done();
  }
  done() { const n = this.runner.done, b = this.H.bonus, t = n + b; this.ballResult({ runs: t, ran: n, text: t ? `${t} RUN${t > 1 ? 'S' : ''}` : 'DOT BALL', sub: b ? `${b} off the net${n ? ` + ${n} run` : ''}` : n ? 'Quick between the wickets' : this.H.edge ? 'Off the edge' : 'Straight to a fielder' }) }
  // the end the throw goes to: 0 = the keeper, 1 = the bowler's stumps
  endZ() { return this.end ? -19.5 : 2.3 }
  // the throw has come in. Somebody still running is run out; otherwise the ball is dead.
  home0() {
    this.dead = true; const q = this.runner, g = this.end ? this.bowler : this.keeper; g.play('catch', { at: this.bp.clone() }); this.held = g; if (!q.on) return; const left = this.leg - q.t; if (left < .12 || R() > .85) { this.ev('safe', { close: left < .5 }); return }
    if (!this.online || this.hb) this.breakAt(this.end); const n = q.done, b = this.H.bonus; this.ballResult({ out: 'runout', runs: n + b, ran: n, end: this.end, who: (!this.end === (n % 2 === 0)) !== q.back ? 'non' : 'striker', text: 'RUN OUT!', sub: `Short of the crease${n + b ? `. ${n + b} run${n + b > 1 ? 's' : ''} counted` : ''}` });
  }
  breakAt(e) { const z = e ? -19.1 : STUMP_Z; (e ? this.st2 : this.st1).hit(.03, .8); this.ev('stumps', {}); this.rec.mark('runout', V(0, .75, z)); this.bits.burst(V(0, .75, z), 24, { v: 4, c: ['#ff3d3d', '#ffd34d'], d: .5 }) }
  // the batters run only when told to. Another call while running asks for one more.
  callRun(net) { const q = this.runner; if (this.state !== 'play' || !q || this.dead || this.scn || q.done + q.want >= 3) return false; if (q.back) { q.back = false; return true } if (q.want >= 2) return false; q.want++; if (!q.on) { q.on = true; q.t = -.12 } if (this.online && this.hb && !net) this.online.send('rn', { k: this.pl.k, a: 1 }); this.ev('run', { n: q.done + q.want }); return true }
  callBack(net) { const q = this.runner; if (this.state !== 'play' || !q || !q.on || q.back || q.t > this.leg * .55) return false; q.back = true; q.want = 1; if (this.online && this.hb && !net) this.online.send('rn', { k: this.pl.k, a: 0 }); this.ev('run', { n: q.done, back: true }); return true }
  remoteRun(d) { if (this.pl && d.k === this.pl.k) d.a ? this.callRun(true) : this.callBack(true) }
  remoteMove(d) { if (d.k === this.key() && !this.hb && !this.swung) { this.batX = d.x; this.batZ = d.z; this.replanAt() } }
  // seconds until the ball could be back at the stumps, as a batter would guess it
  timeLeft() { if (this.fielded) return this.retT; const c = this.chase; if (!c) return 3.2; return Math.max(0, c.t0 + c.t - this.pt) + (c.dive ? 1.25 : .5) + .35 + Math.min(Math.hypot(c.p.x, c.p.z - 2.3), c.p.z < -11 ? Math.hypot(c.p.x, c.p.z + 19.5) : 99) / 24 }
  // the computer's batters, and the player's own in camera mode (selfRun: quicker on their feet and careful) decide runs here
  autoRun(dt) { const q = this.runner; if (this.dead || (q.ai -= dt) > 0) return; q.ai = this.selfRun ? .08 : .25; const rest = q.on ? this.leg - q.t : 0; if (q.want > (q.on ? 1 : 0) || (q.on && rest > .6)) return; if (this.timeLeft() - rest > this.leg + (this.selfRun ? .38 : .22 + (q.n0 = q.n0 ?? gauss() * .22))) { if (this.chase && this.chase.p.y > .3 && !this.H.bounces && !this.H.net && !this.fielded && this.chase.f && !this.chase.dive) return; this.callRun(); q.n0 = null } }
  // legs, turns and the last reach for the crease
  running(dt) {
    const S = this.state, q = this.runner, s = this.striker, n = this.non; if (!q || (S !== 'play' && S !== 'result' && S !== 'hold')) return; const live = S === 'play'; if (live && (this.auto || !this.hb || this.selfRun) && (!this.online || this.hb)) this.autoRun(dt); if (this.sw && this.sw.t < .42 && live) { if (q.on) q.t = Math.min(q.t, 0); return }
    const dir = q.done % 2 ? -1 : 1, prog = t => { const ta = .60, td = .34, v = 1 / (this.leg - ta / 2 - td / 2); t = clamp(t, 0, this.leg); return t < ta ? v * t * t / ta / 2 : t < this.leg - td ? v * (t - ta / 2) : 1 - v * (this.leg - t) ** 2 / td / 2 };
    if (q.on) {
      q.t += dt * (q.back ? -1 : 1); if (q.back && q.t <= 0) { q.on = q.back = false; q.want = 0; q.t = 0 } else if (q.t >= this.leg) { if (live) { q.done++; q.want--; this.ev('ran', { n: q.done }) } q.t = 0; if (!live || q.want <= 0 || this.dead) { q.on = false; q.want = 0 } }
      if (q.on && q.t > 0) { const d2 = q.done % 2 ? -1 : 1, u = prog(q.t), face = (d2 > 0) !== q.back; for (const [p, z0, sg, x] of [[s, -.35, 1, -1.15], [n, -.35 - RUN_D, -1, 1.75]]) { const z = z0 - sg * (d2 > 0 ? u : 1 - u) * RUN_D; p.x = damp(p.x, x, 4, dt); p.v = Math.min(8, Math.abs(z - p.z) / Math.max(dt, .001)); p.z = z; p.turnTo((sg > 0) === face ? Math.PI : 0, 11, dt); p.set('move', { reach: q.back ? 0 : ss((q.t - this.leg + .55) / .3) * (1 - ss((q.t - this.leg + .08) / .08) * .4) }) } return }
    }
    // not running: ground the bat, turn round and watch the ball
    const odd = q.done % 2; for (const [p, a] of [[s, odd], [n, !odd]]) { if (p === s && !q.done && s.act === 'bat') continue; const z = a ? -17.0 : -.5, x = p === s ? -1.15 : 1.75; if (Math.abs(p.z - z) > .5) { p.goTo(x, z, 2.2, dt); continue } p.v = 0; if (p.act === 'move') p.play('stand', {}, .3); p.turnTo(a ? 0 : Math.PI, 6, dt) }
  }
  gather(f) {
    this.fielded = true; this.thrown = false; this.fielder = f; this.ev('field', {}); if (!this.diving) f.play(this.bp.y > .8 ? 'catch' : 'pick', { at: this.bp.clone() }); this.v0 = 0; const wait = this.diving ? 1.25 : .5; this.end = this.bp.z < -11 && f !== this.bowler ? 1 : 0; this.retD = .35 + Math.hypot(this.bp.x, this.bp.z - this.endZ()) / 24; this.retT = this.retD + wait; this.later(wait - .28, () => { f.yaw = Math.atan2(-f.x, this.endZ() - f.z); f.play('throw') });
  }
  caught(f) {
    this.held = f; if (!this.diving) f.play('catch', { at: this.bp.clone() }); this.ev('catch', {}); this.rec.mark('catch', this.bp); const r = { out: f === this.keeper ? 'behind' : 'caught', text: 'OUT!', sub: f === this.keeper ? 'Caught behind' : this.diving ? 'What a diving catch!' : 'Caught', by: f.key };
    if (!this.argued && !this.auto && R() < (this.L.arg ?? .65)) { this.argued = true; this.fielded = true; this.state = 'argue'; this.later(.9, () => this.argue(r)); return } this.ballResult(r);
  }

  // ---------------------------------------------------------------- ball by ball
  update(dt) {
    if (this.slowT > 0) { this.slowT -= dt; dt *= this.slow } this.time += dt; if (this.timers) { const l = this.timers; this.timers = l.filter(t => (t.t -= dt) > 0); l.filter(t => t.t <= 0).forEach(t => t.f()) }
    const S = this.state; if (this.scn) this.updScene(dt); else {
      if (S === 'wait') { this.wait -= dt; if (this.wait <= 0 && !this.hw && (this.online || this.wait < -2 || this.fld.every(f => Math.hypot(f.x - f.home.x, f.z - f.home.z) < 1.2))) { if (this.online) { const a = this.rb && this.rb[this.key()]; if (a) { this.pl = a; this.go() } } else { this.pl = this.aiBowl(); this.go() } } } else if (S === 'runup' || S === 'flight') { this.tau += dt; if (S === 'runup' && this.tau >= 0) this.release(); if (this.state === 'flight') this.updFlight(dt) } else if (S === 'play') this.updPlay(dt); else if (S === 'hold') { if (this.rr && this.rr[this.pl.k]) this.ballResult(this.mine) } else if (S === 'result') { this.resT -= dt; if (this.resT <= 0) this.after() }
      this.act(dt) }
    if (this.rec.on) dt *= this.rec.speed; else { for (const p of this.all) p.update(dt); this.st1.update(dt); this.st2.update(dt); this.updBall(dt); this.rec.take(dt) } this.W.update(dt); stepEffects(dt); this.bits.update(dt); this.crowd.update(dt); this.updCam(this.rec.on ? dt / this.rec.speed : dt);
  }
  updBall(dt) {
    const b = this.ball; if (this.held) { this.held.hand('R', b.position); b.position.lerp(this.held.hand('L', tv), .5); b.visible = true; return } const st = this.state; if ((st === 'runup' || st === 'aim' || st === 'wait') && !this.scn) { b.visible = true; this.bowler.hand('R', b.position); b.position.y += .02; this.trail.clear(); return } if (!b.visible || !this.bp) { this.trail.clear(); return } b.position.copy(this.bp); if (st === 'flight' && !this.delivery.passed && this.bp.z > this.hitZ) b.position.z = this.hitZ + (this.bp.z - this.hitZ) * this.hang; b.rotation.x += dt * 18; if (st === 'flight' || st === 'play') this.trail.push(b.position, this.cam); else this.trail.clear();
  }
  updFlight(dt) {
    const d = this.delivery, n = 4, h = dt / n; for (let i = 0; i < n; i++) {
      this.ft += h; this.fly(this.bp, this.bv, d, h, () => { this.ev('pitch', {}); this.bits.burst(this.bp, 9, { v: 1.6, up: 1, c: this.place === 'rain' ? '#bfe6ff' : '#cfe8b0', k: 1, d: .4, s: .05 }) }); let rep = null; if (this.online && !this.hb) { rep = this.rsw && this.rsw[this.pl.k]; if (rep && !rep.none && !this.swung) this.take({ ...rep }) } if (this.ai && !this.swung && this.ft >= this.ai.at) { const h = this.ai.h; this.take(h); h.go = Math.max(d.pr.at.t, d.pr.at.t + h.dt); this.sw.t = this.ft - h.go }
      const P = this.pend; if (P && this.live) { const l = this.live(); P.aim = this.sw.aim = l.aim; P.loft = this.sw.loft = l.loft; P.power = Math.max(P.power, l.power) } if (P && P.ok && this.ft >= P.go) { this.pend = null; if (this.lateOs) { this.lateOs = false; this.online.send('os', { k: this.pl.k, ...P }) } this.contact(P); return }
      const zv = this.hitZ + (this.bp.z - this.hitZ) * this.hang; if (d.pr.stumps && !d.wide && !this.broke && !(P && P.ok) && zv >= STUMP_Z - .05 && (!this.online || this.hb || rep || this.ft > 25)) { this.broke = true; this.st1.hit(this.bp.x, clamp(d.speed / 18, .5, 1.3), clamp(this.bp.y, .12, .7)); this.ev('stumps', {}); this.rec.mark('stumps', V(this.bp.x, .75, STUMP_Z)); this.bits.burst(V(this.bp.x, .75, STUMP_Z), 26, { v: 4, c: ['#ff3d3d', '#ffd34d'], d: .5 }) }
      const dl = (d.pr.at ? d.pr.at.t : .9) + this.win + this.lag, heard = !this.online || this.hb || rep || this.ft > 25; if (this.ft > dl && heard && !(P && P.ok)) { if (this.online && this.hb && !this.swung) this.online.send('os', { k: this.pl.k, none: true }); if (!d.passed && !this.broke) { d.passed = true; this.bp.z = zv; this.bv.z = Math.max(this.bv.z, 9) } if (d.wide) { this.keep(); this.ballResult({ runs: 1, wide: true, text: 'WIDE', sub: 'One run, bowl it again' }); return } if (this.broke) { this.ballResult({ out: 'bowled', text: 'BOWLED!', sub: 'Danda ud gaya! Stumps gone' }); return } if (this.bp.z > 2.4) { this.keep(); if (this.hb && this.batZ < -.5 && R() < .8) { this.keeper.play('catch', { at: V(.02, .82, 1.3) }); this.later(.3, () => { this.st1.hit(.05, .7); this.ev('stumps', {}); this.rec.mark('stumps', V(0, .75, STUMP_Z)) }); this.ballResult({ out: 'stumped', text: 'STUMPED!', sub: 'You left the crease and missed' }); return } this.ballResult({ runs: 0, text: this.hb ? this.swung ? 'MISSED' : 'LEFT IT' : 'DOT BALL', sub: this.hb && this.swung ? (P && P.dt < 0 ? 'Too early' : 'Too late') : '' }); return } }
      if (this.ft > (this.online ? 28 : 4)) { this.ballResult({ runs: 0, text: 'DOT BALL', sub: '' }); return }
    }
  }
  keep() { this.keeper.play('catch', { at: V(clamp(this.bp.x, -.9, .5), clamp(this.bp.y, .3, 1.5), 2.6) }); this.held = this.keeper }
  // everybody's body, every frame
  act(dt) {
    const S = this.state, bp = this.ball.visible && this.bp && (S === 'flight' || S === 'play') ? this.ball.position : this.bowler.head(tb), s = this.striker, n = this.non, w = this.bowler; for (const p of this.all) p.look.lerp(p === w && S !== 'play' ? tv.set(-.2, 1, 0) : bp, 1 - Math.exp(-dt * 9));
    // batter
    if (S === 'wait' || S === 'aim' || S === 'runup' || S === 'flight' || (S === 'play' && this.sw && this.sw.t < .42)) { s.p.hand = this.handAt(dt); if (S !== 'play') { const tx = -.42 + this.batX, tz = .05 + this.batZ, d = Math.hypot(tx - s.x, tz - s.z), k = d > 1e-4 ? Math.min(1, 2.6 * dt / d, 12 * dt) : 0; s.x += (tx - s.x) * k; s.z += (tz - s.z) * k } if (this.sw) this.sw.t += dt; else if (this.air > 0) { this.air -= dt; if (s.p.sw) s.p.sw.t += dt; if (this.air <= 0) s.play('bat', { lift: 0 }) } else { s.set('bat', { lift: S === 'runup' ? clamp((this.tau + .7) * 2, 0, 1) : S === 'flight' ? 1 : 0 }); s.p.sw = null } } else if (S === 'result' && s.act === 'bat' && this.sw) this.sw.t += dt;
    this.running(dt);
    // bowler
    if (S === 'runup' || S === 'flight') { const t = this.tau; w.z = t < 0 ? -17.75 + 4.4 * t * (t < -1 ? 1 : 1) : -17.75 + 1.5 * (1 - Math.exp(-t * 2.6)); w.x = lerp(.62, .56, clamp(t + 1, 0, 1)); w.yaw = 0; if (t < 1.1) { w.set('bowl', { tau: t, v: 4.4 }); w.p.tau = t } else w.set('field') } else if (S === 'wait' || S === 'aim') w.set('stand');
    // keeper
    const k = this.keeper; if (S === 'result' && this.last.out === 'stumped') k.z = damp(k.z, 1.95, 9, dt); if (S === 'runup' || S === 'flight') k.set('keep', { up: S === 'flight' ? clamp(this.ft * 2.2, 0, 1) : 0 }); else if (S === 'wait' || S === 'aim') { if (this.home(k, -.25, 3.0, dt)) k.turnTo(Math.PI + .05, 8, dt) }
    // fielders
    const F = S === 'play' ? [...this.fld, w, k] : this.fld; for (const f of F) {
      const busy = ['catch', 'pick', 'throw', 'dive'].includes(f.act) && f.at < (f.act === 'dive' ? 1.6 : .75); if (busy) continue; if (S === 'play') { if (this.pt < (f.rt ?? .16)) { f.v = 0; f.set('field'); continue } if (f === this.chaser && f.goal && !this.fielded && !this.diving) { const near = Math.hypot(this.bp.x - f.x, this.bp.z - f.z) < 2.6 && this.bp.y < .6 && this.H.bounces > 0, gx = near ? this.bp.x : f.goal.x, gz = near ? this.bp.z : f.goal.z, d = Math.hypot(gx - f.x, gz - f.z); if (d > .35) f.goTo(gx, gz, Math.min(5.9, d / dt), dt); else { f.v = 0; f.set('field'); f.turnTo(Math.atan2(this.bp.x - f.x, this.bp.z - f.z), 14, dt) } } else if (f === k || (f === w && this.pt < .8)) { if (this.fielded && f === k && this.home(k, .1, 2.6, dt)) { k.set('field'); k.turnTo(Math.atan2(this.bp.x - k.x, this.bp.z - k.z), 9, dt) } } else { const back = f === w && (this.end || this.runner && (this.runner.on || this.runner.done)), h = f === w ? back ? tw.set(.1, 0, -19.9) : tw.set(.6, 0, -16) : f.home, dx = back ? 0 : clamp((this.bp.x - h.x) * .28, -2.4, 2.4), dz = back ? 0 : clamp((this.bp.z - h.z) * .22, -2.4, 2.4); if (f.goTo(h.x + dx, h.z + dz, back ? 4.4 : 3.2, dt)) { f.set('field'); f.turnTo(Math.atan2(this.bp.x - f.x, this.bp.z - f.z), 9, dt) } } }
      else if (S === 'runup' || S === 'flight') { const h = f.home, l = Math.hypot(h.x, h.z), q = 1 - 1.1 / l; if (S === 'flight' || f.goTo(h.x * q, h.z * q, 1.3, dt)) { f.v = 0; f.set('field'); f.turnTo(Math.atan2(-f.x, -f.z), 9, dt) } } else if (S === 'wait' || S === 'aim' || S === 'idle') { if (this.home(f, f.home.x, f.home.z, dt)) { f.turnTo(Math.atan2(-f.x, -f.z), 6, dt); f.fid -= dt; if (f.fid <= 0) { f.fid = 2.2 + Math.random() * 3; f.play(pick(['stand', 'hips', 'clap', 'fold', 'stand', 'field'])) } } } }
    this.arrow.visible = !!this.shot && this.hb && !this.swung && ['wait', 'runup', 'flight'].includes(S); if (this.arrow.visible) { this.arrow.position.set(s.x + .4, .047, -.5); this.arrow.rotation.y = -this.shot.aim * .85; this.arrowM.color.set(this.shot.loft ? '#ff9a2e' : '#d6ff3d') }
  }
  home(p, x, z, dt) { if (Math.hypot(p.x - x, p.z - z) < .15 || p.goTo(x, z, Math.hypot(p.x - x, p.z - z) > 2.2 ? 4.2 : 1.9, dt)) { p.v = 0; if (p.act === 'move') p.play('stand'); return true } return false }
  later(t, f) { (this.timers = this.timers || []).push({ t, f }) }

  // ---------------------------------------------------------------- results
  ballResult(r) {
    if (this.state === 'result') return;
    if (this.online) { const k = this.pl.k; if (this.hb) this.online.send('rs', { k, r }); else { const a = this.rr && this.rr[k]; if (!a) { this.state = 'hold'; this.mine = r; return } r = /MISSED|LEFT IT/.test(a.text) ? { ...a, text: 'DOT BALL', sub: '' } : a; if (r.out === 'runout') this.breakAt(r.end) } }
    if (this.magic && !r.wide && !r.void) { r = { ...r, magic: true }; const n = r.runs || 0; if (r.out) { r.runs = n * 2 - 5; r.sub = `Magic ball! ${r.sub || 'Out'}, and 5 runs gone` } else if (n) { r.runs = n * 2; r.sub = `Magic ball! ${n} becomes ${n * 2}` } }
    if (this.batting && this.swung && this.state === 'flight' && this.delivery) this.learn(this.delivery.type, 0, false);
    this.state = 'result'; this.resT = r.six ? 2.5 : r.out ? 2.6 : r.four ? 2 : 1.45; this.last = r; this.fielded = true; const bat = this.batting, st = this.st, runs = r.runs || 0; if (!r.wide && !r.void) this.inBalls++; this.inRuns += runs; if (r.out) this.inWkts++; this.tally(); st.best = Math.max(st.best, bat ? runs : 0);
    if (bat) { if (!r.wide && !r.void) st.ballsFaced++; if (r.four) st.fours++; if (r.six && !r.dham) st.sixes++; if (r.out) st.outs++ } else { if (r.out) st.wktsTaken++; if (!runs && !r.wide && !r.void) st.dots++ } if (!r.void) this.over.push(r.out ? 'W' : r.wide ? 'wd' : String(runs)); if (r.out) this.addJosh(1 - this.joshI, .6); else if (!runs && !r.void) this.addJosh(1 - this.joshI, .3); if (runs >= 4) this.addJosh(this.joshI, .2);
    const s = this.striker, big = runs >= 4; this.ump.play(r.out ? 'out' : r.wide ? 'wide' : r.six ? 'six' : r.four ? 'four' : 'hips'); if (r.out) { (r.who === 'non' ? this.non : s).play('sad'); (this.held || this.bowler).p && this.fld.concat(this.keeper, this.bowler).forEach((f, i) => { if (f !== this.held) f.play(i % 2 ? 'cheer' : 'fist') }); this.later(.8, () => { if (this.held) { this.held.play('cheer'); this.held = null; this.ball.visible = false } }); this.crowd.cheer(bat ? .5 : 1) } else if (big) { this.later(.35, () => { s.play('cheer'); this.non.play('fist'); this.bench.forEach(b => b.play('cheer')) }); this.fld.forEach(f => f.play(pick(['head', 'hips', 'sad']))); this.bowler.play('head'); this.crowd.cheer(r.six ? 1 : .6); if (r.six) { this.shake = .10; if (this.hb || this.friend) this.rockets(r.dham ? 5 : 3) } } else if (runs === 0 && !bat) this.bowler.play('fist'); else this.crowd.cheer(.15);
    if (bat && !r.out && runs) this.bench.forEach(b => { if (!big) b.play('sit', { clap: 1 }) }); this.sw && (this.swEnd = this.sw); this.board(r.text); this.ev('ball', { bat, score: this.inRuns, wkts: this.inWkts, balls: this.inBalls, total: this.L.balls, target: this.target, over: this.over.slice(-6), ...r });
  }
  after() {
    this.delivery = null; this.sw = null; this.pend = null; this.live = null; this.lateOs = false; this.swung = false; this.timers = null; this.diving = false; this.again = 0; const L = this.L, r = this.last, tgt = this.target, chased = tgt && this.inRuns >= tgt, end = this.inBalls >= L.balls || this.inWkts >= L.wkts || chased;
    if (!L.practice && this.rec.wants(r)) { this.rec.play(r, () => this.next(end)); return } this.next(end);
  }
  next(end) {
    const L = this.L, tgt = this.target, r = this.last; if (L.practice) { this.bench.forEach(b => b.play('sit')); if (r.out) for (const q of this.order) { q.takeBat(); q.v = 0 } this.setDham(); return this.nextBall(.8) } if (r && r.out && !end && !r.in) { r.in = 1; return this.wicket(r, () => this.next(end)) } if (r && !r.out && r.ran % 2 === 1 && !end) [this.striker, this.non] = [this.non, this.striker]; this.bench.forEach(b => b.play('sit')); if (!end) { if (!r.wide && !r.void && this.inBalls % 6 === 0 && this.inBalls > 0 && L.balls > 6) { this.setDham(); this.state = 'overbreak'; this.reset(); this.ev('overDone', { over: this.inBalls / 6, overs: L.balls / 6, runs: this.inRuns, wkts: this.inWkts, target: tgt, left: L.balls - this.inBalls, bat: this.batting, thisOver: this.over.filter(x => x !== 'wd').slice(-6) }); return } this.nextBall(); return }
    if (this.inn + 1 < this.innings.length) { this.inn++; const first = this.innings[0] === 'bat' ? this.st.runs : this.st.oppRuns; this.state = 'switch'; this.ev('switch', { first, target: Math.max(1, first + 1), wkts: this.inWkts }); return }
    const win = L.kind === 'bat' ? this.inRuns >= tgt : L.kind === 'bowl' ? this.inRuns < tgt : this.batting ? this.inRuns >= tgt : this.inRuns < tgt - 1, tie = this.two && this.inRuns === tgt - 1; this.state = 'over'; const fin = () => this.ev('end', { win, tie, st: this.st }); if (this.auto || tie || (!win && !this.friend)) return fin(); this.reset(true); this.dance(win ? this.ours : this.theirs, 4.5, fin, true, win);
  }
  resumeOver() { if (this.state === 'overbreak') this.pickBowler(() => this.nextBall(.7)) }

  // ---------------------------------------------------------------- scenes: a list of shots
  // shot: { d seconds, cam [pos, look, fov, pos2, look2], say [who, words, english], on(), up(t, dt), hold (wait for go()) }
  play(shots, done) { this.scn = { l: shots, i: -1, t: 0, done }; this.ev('scene', { on: true }); this.nextShot() }
  nextShot() { const S = this.scn; if (!S) return; S.i++; S.t = 0; const s = S.l[S.i]; if (!s) { this.scn = null; this.ev('sub', null); this.ev('scene', { on: false }); this.setCam(true); S.done && S.done(); return } s.on && s.on(); if (this.scn !== S) return; if (s.say) this.ev('sub', { who: s.say[0], h: s.say[1], e: s.say[2] }); else if (!s.keep) this.ev('sub', null); if (s.d == null) s.d = s.say ? clamp(1.1 + s.say[1].length * .052, 1.9, 4.6) : 2; if (s.cam) this.camShot(s, 0, true) }
  skip(all) { const S = this.scn; if (!S || (this.online && this.rec.on)) return false; const s = S.l[S.i]; if (s && s.hold) return false; if (S.t < .25 && !all) return false; if (all) { while (this.scn === S && S.l[S.i] && !S.l[S.i].hold) this.nextShot() } else this.nextShot(); return true }
  updScene(dt) { const S = this.scn, s = S.l[S.i]; S.t += dt; s.up && s.up(S.t, dt); if (s.cam) this.camShot(s, clamp(S.t / (s.hold ? 6 : s.d), 0, 1)); if (this.scn === S && !s.hold && S.t >= s.d) this.nextShot() }
  camShot(s, u, snap) { const [a, b, f, a2, b2] = s.cam; u = u * u * (3 - 2 * u) * .6 + u * .4; this.cp.copy(tv.set(...a)); if (a2) this.cp.lerp(tw.set(...a2), u); this.cl.copy(tv.set(...b)); if (b2) this.cl.lerp(tw.set(...b2), u); this.cf = f }
  // look at one person's face from the front, a little to one side
  face(p, side = .5, dist = 1.7, f = 34) { const h = p.head(V()), a = p.yaw + side; h.y -= .10; return [[h.x + Math.sin(a) * dist, h.y + .02, h.z + Math.cos(a) * dist], [h.x, h.y - .03, h.z], f, [h.x + Math.sin(a - .10 * Math.sign(side)) * dist * .88, h.y + .02, h.z + Math.cos(a - .10 * Math.sign(side)) * dist * .88], [h.x, h.y - .02, h.z]] }
  settle(l) { for (const p of l) for (let i = 0; i < 24; i++) p.update(.02) }
  meet(who) {    // the two sides face each other in the middle
    for (const p of this.all) { p.takeBat(); p.v = 0 } this.held = null; this.arrow.visible = false; for (const k of ['ring', 'dotM', 'path', 'bands']) this[k].visible = false; const z = -7.5; const put = (l, s) => l.forEach((p, i) => { p.place(s * (i ? 1.75 + (i % 2) * .55 : .82), z + (i ? (i - 2.5) * 1.05 : 0), -s * Math.PI / 2); p.play(i ? pick(['hips', 'fold', 'stand', 'lean']) : 'talk'); p.look.set(-s * .8, 1.45, z) }); put(who || this.ours, -1); put(this.theirs, 1); this.ump.place(0, z - 1.7, 0); this.ump.play('hips'); this.ump.look.set(0, 1.4, z); this.fan.place(...this.W.seats[7]); this.fan.play('sit'); this.ball.visible = false; this.settle(this.all)
  }
  lines(l) { return l.map(([w, h, e], i) => { const p = this.P[w]; if (!p) return { say: [w, h, e], cam: [[-3.4, 1.7, -3.2], [0, 1.35, -7.5], 34, [-2.6, 1.7, -2.9], [0, 1.35, -7.5]], on: () => { this.ours.forEach(q => q.play('head')) } }; return { say: [w, h, e], cam: this.face(p, (this.ours.includes(p) ? 1 : -1) * (i % 2 ? .62 : .45)), on: () => { this.all.forEach(q => { if (q.act === 'talk' || q.act === 'head') q.play('hips') }); p.play('talk') } } }) }
  intro(done) { this.meet(); const c = this.L.pre || [], wide = { d: 2.6, cam: [[7.4, 3.4, 4.8], [0, 1.3, -8], 46, [4.6, 2.3, .6], [0, 1.25, -7.6]] }; this.state = 'idle'; this.play([wide, ...this.lines(c)], done) }
  // bat flip instead of a coin: Pahaad (the ridge side) or Maidaan (the flat side)
  flip(side, done) {
    this.meet(); const b = this.tb = this.tb || this.scene.add(makeBat({ a: '#ffd34d', b: '#ff3d8b', name: 'TOSS' })).children.at(-1); b.visible = true; const u = this.ump; const T = 1.35; this.play([{ d: .5, cam: [[0, 1.75, -3.6], [0, 1.35, -7.5], 40], on: () => u.play('fist') }, { d: T, cam: [[0, 1.75, -3.6], [0, 1.5, -7.5], 40, [0, 1.2, -4.6], [0, .7, -7.4]], on: () => this.ev('whoosh', {}), up: t => { const k = clamp(t / T, 0, 1); b.position.set(0, 1.35 + 3.3 * k * (1 - k) * 1.5 - 1.29 * k + .38 * (1 - k) * 0, -7.6); b.rotation.set(-Math.PI / 2 * k + k * Math.PI * 10 + (side === 'H' ? 0 : Math.PI) * k, 0, .3 * (1 - k)); if (k >= 1) b.rotation.x = -Math.PI / 2 + (side === 'H' ? 0 : Math.PI) } }, { d: 1.25, cam: [[.3, 1.5, -6.2], [0, .05, -7.25], 40], on: () => { b.position.y = .07; this.ev('thud', {}); this.ours[0].play('fist') } }], () => { b.visible = false; done && done() });
  }
  dance(l, d, done, all, win) {
    const act = pick(['bhangra', 'train', 'filmy']), z = all ? -6.5 : -3.2, n = l.length; for (const p of l) p.takeBat(); const others = this.all.filter(p => !l.includes(p)); if (all) { const lose = l === this.ours ? this.theirs : this.ours; lose.forEach((p, i) => { p.takeBat(); p.place((i - 2) * 1.5 + 5.5 * (i < 2 ? -1 : 1) * .9, -14 - (i % 2), Math.random() - .5); p.play(pick(['sad', 'head', 'hips'])) }); this.ump.place(-4.4, -9.5, .5); this.ump.play('clap') } l.forEach((p, i) => { const tr = act === 'train'; p.place(tr ? (i - (n - 1) / 2) * .85 : (i - (n - 1) / 2) * (all ? 1.15 : 1.3), z - (tr ? 0 : (i % 2) * .9), tr ? Math.PI / 2 : 0); p.look.set(0, 1.6, 6); p.play(act) }); this.ball.visible = false; this.settle(this.all); this.ev('dance', { win, all }); if (all && win !== false) { this.bits.confetti(170, z); this.crowd.cheer(1.2) } let bt = 0; const r = all ? 5.4 : 3.6;
    this.play([{ d, cam: [[-r * .55, all ? 1.0 : .9, z + r], [0, 1.05, z], 44, [r * .55, all ? 2.1 : 1.6, z + r * .9], [0, 1.05, z]], up: (t, dt) => { bt += dt * 2.15; l.forEach((p, i) => { p.set(act, { beat: bt + (act === 'filmy' ? 0 : 0) }); if (act === 'train') { p.x += dt * .55; p.look.set(p.x, 1.5, 6) } }); if (all && win !== false) this.crowd.cheer(1) } }], done);
  }
  // the argument: the catch is not that clear...
  argue(r) {
    const bat = this.batting, truth = R() < .5, cat = this.held, them = this.theirs[0], z = this.P.zoya, cap = this.P.kavya; this.held = null; this.ball.visible = false; this.meet(); this.all.forEach(p => { if (p !== this.ump && p !== this.fan) p.play(pick(['shout', 'shrug', 'hips', 'point', 'shout'])) }); const claim = bat ? pick([['Out hai! Saaf out!', 'Out! Clean as anything!'], ['Catch poora tha. Bat chhodo!', 'Full catch. Drop the bat!']]) : pick([['Zameen pe lagi thi! Not out!', 'It touched the ground! Not out!'], ['Net ko lagi thi! Not out!', 'It touched the net! Not out!']]), back = bat ? pick([['Zameen pe lagi thi, bhai!', 'It touched the ground, brother!'], ['Usne haath hi nahi lagaya!', 'They barely touched it!']]) : pick([['Aankhein check karao. OUT hai!', 'Get your eyes checked. That is OUT!'], ['Poora catch tha. Chalo bahar!', 'Full catch. Off you go!']]);
    const end = (out, why) => { this.ev('verdict', { out, good: bat ? !out : out, why }); this.play([{ d: 1.7, say: ['imran', out ? 'OUT! Faisla ho gaya.' : 'NOT OUT! Khel chalu.', out ? 'OUT! That is final.' : 'NOT OUT! Play on.'], cam: this.face(this.ump, .25, 2.4, 40), on: () => { this.ump.play(out ? 'out' : 'wide'); (bat !== out ? this.ours : this.theirs).forEach(p => p.play('cheer')); (bat !== out ? this.theirs : this.ours).forEach(p => p.play('head')) } }], () => { this.reset(true); this.state = 'argue'; this.ballResult(out ? { ...r, sub: why } : { runs: bat ? 1 : 0, text: 'NOT OUT!', sub: why }) }) };
    const pickd = c => { this.scn = null; if (c === 'reball') { this.play([{ say: [bat ? 'kavya' : them.key, 'Chalo theek hai. Dobara ball!', 'Fine. Bowl it again!'], cam: this.face(bat ? cap : them, bat ? .5 : -.5), on: () => (bat ? cap : them).play('shrug') }], () => { this.reset(true); this.state = 'argue'; this.ballResult({ runs: 0, void: true, text: 'RE-BALL', sub: 'Nobody is happy. So it is fair.' }) }) } else if (c === 'video') { const n = this.fan; n.place(0, -6.5, Math.PI); if (!this.cell) { this.cell = new THREE.Mesh(new THREE.BoxGeometry(.075, .15, .01), [0, 0, 0, 0, 0, 1].map(k => new THREE.MeshBasicMaterial({ color: k ? '#9fe0ff' : '#15151c' }))); this.scene.add(this.cell) } this.cell.visible = true; const held = () => { n.hand('L', tv).lerp(n.hand('R', tw), .5); this.cell.position.copy(tv); this.cell.position.y += .07; this.cell.rotation.set(.5, Math.PI, 0, 'YXZ') }; this.play([{ say: ['nikhat', 'Ruko! Mere phone pe record hua hai.', 'Wait! I have it on my phone.'], cam: [[1.0, 1.75, -8.8], [0, 1.35, -6.5], 36, [.7, 1.7, -8.4], [0, 1.32, -6.5]], up: held, on: () => { n.play('phone'); this.all.forEach(p => { if (p !== n) { p.look.set(0, 1.2, -6.7); p.play(pick(['hips', 'fold', 'lean'])) } }) } }, { d: 1.8, say: ['nikhat', 'Slow motion... dekho... dekho...', 'Slow motion... look... look...'], up: held, cam: [[.25, 1.62, -7.9], [0, 1.28, -6.55], 30, [.15, 1.55, -7.45], [0, 1.26, -6.55]] }], () => { this.cell.visible = false; end(truth, truth ? 'The video shows a clean catch' : 'The video shows it touched the turf') }) } else { this.play([{ hold: true, cam: [[2.6, 1.7, -3.9], [0, 1.4, -7.5], 40, [-2.6, 1.7, -3.9], [0, 1.4, -7.5]], on: () => { this.cell && (this.cell.visible = false); [...this.ours, ...this.theirs].forEach((p, i) => p.play(i % 3 === 1 ? 'point' : 'shout', { to: V(p.x < 0 ? .8 : -.8, 1.4, -7.5) })); this.ev('tug', { go: w => { this.scn = null; end(bat ? !w : w, w ? 'You shouted louder' : 'They shouted louder') } }) } }]) } };
    this.play([{ say: [them.key, ...claim], cam: this.face(them, -.5), on: () => them.play(bat ? 'appeal' : 'shout') }, { say: ['zoya', ...back], cam: this.face(z, .5), on: () => z.play('point', { to: V(.8, 1.4, -7.5) }) }, { hold: true, cam: [[0, 2.0, -2.9], [0, 1.35, -7.5], 44, [1.2, 1.9, -3.0], [0, 1.35, -7.5]], on: () => { this.all.forEach(p => { if (p !== this.ump && p !== this.fan) p.play(pick(['shout', 'shrug', 'point', 'plead', 'shout']), { to: V(p.x < 0 ? .8 : -.8, 1.4, -7.5) }) }); this.ev('choice', { t: bat ? 'They say you are out. What now?' : 'They say it is not out. What now?', o: [['video', '📱 Check the phone video', 'The truth decides'], ['shout', '📣 Shout them down', 'Tap fast or shake the phone'], ['reball', '🔁 Bowl it again', 'Safe, nobody wins']], go: pickd }) } }]);
  }

  // ---------------------------------------------------------------- camera
  setCam(snap) { const up = innerHeight > innerWidth, low = !up && innerHeight <= 520; const c = this.camKind === 'bat' ? [[1.35, 2.35, 5.5], [-.1, up ? 1.0 : .9, -9], low ? 38 : 43] : [[-.3, 4.0, -27.5], [.02, .1, up ? -8.5 : low ? -9.2 : -7.2], up ? 27 : low ? 19 : 31]; this.goal = c; if (snap) { this.cp.set(...c[0]); this.cl.set(...c[1]); this.cf = c[2] } }
  updCam(dt) {
    if (!this.scn && this.goal) { const [a, b, f] = this.goal; tv.set(...a); tw.set(...b); let F = f; const S = this.state, live = S === 'play' || (S === 'result' && this.pt > 0 && this.last && !this.last.wide && this.bp && this.H); if (live) { const p = this.bp, far = clamp(Math.hypot(p.x, p.z) / 26, 0, 1); if (this.camKind === 'bat') { tw.set(p.x * .75, clamp(p.y * .7, .6, 5.5), Math.min(p.z, -2.5)); tv.x += p.x * .12; tv.z -= far * 2.2; F = f - far * 9 } else { tw.set(p.x * .7, clamp(p.y * .6, .6, 4), clamp(p.z, -14, 4)); tv.set(-.6 + p.x * .1, 4.6, -27.2); F = 44 } } this.cp.lerp(tv, 1 - Math.exp(-dt * 3)); this.cl.lerp(tw, 1 - Math.exp(-dt * 6)); this.cf = damp(this.cf, F, 4, dt) }
    if (CALM) this.shake = 0; this.shake = Math.max(0, this.shake - dt * .28); const c = this.cam, s = this.shake; c.position.copy(this.cp); c.position.x += Math.sin(this.time * 71) * s; c.position.y += Math.sin(this.time * 83) * s; c.lookAt(this.cl); const a = c.aspect, fv = a < 1 ? 2 * Math.atan(Math.tan(this.cf * Math.PI / 360) * lerp(1.62, 1, clamp((a - .45) / .55, 0, 1))) * 180 / Math.PI : this.cf; if (Math.abs(c.fov - fv) > .01) { c.fov = fv; c.updateProjectionMatrix() }
  }
  resize(w, h) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.bits.m.uniforms.h.value = h; this.goal && this.setCam() }
  // while batting on a wide screen the picture sits a little higher, so the timing bar never covers the batter's feet
  lift() { const c = this.cam, up = this.hb && !this.scn && !this.hideHud && (c.aspect > 1.2 || c.aspect < 1) && !['idle', 'over'].includes(this.state) ? innerHeight <= 520 ? .17 : .085 : 0; if (up) c.setViewOffset(1000 * c.aspect, 1000, 0, 1000 * up, 1000 * c.aspect, 1000); else if (c.view) c.clearViewOffset() }
  // light effects made in Effekseer: a crack of light when bat meets ball just right, fireworks behind the far net for a six
  flash(p, big) { const s = big ? .5 : .2; burst('hit', tv.set(p.x, p.y - s * .5, p.z - .1), { scale: s, t: 1.2, tint: big ? [255, 170, 70, 255] : null }) }
  // stumps that fall by the laws of physics, once the engine has arrived
  realStumps() { loadPhysics().then(() => { if (this.gone0) return; const t = () => this.gone0 ? 0 : ['idle', 'wait', 'aim', 'overbreak', 'switch'].includes(this.state) ? (loosen(this.st1, 0), loosen(this.st2, 1)) : setTimeout(t, 500); t() }); }
  rockets(n = 3) { for (let i = 0; i < n; i++) setTimeout(() => { if (!this.gone0) burst('fireworks', tv.set((i - (n - 1) / 2) * 7, 1, BOX.z0 - 7), { scale: 1.3, t: 3, tint: [[255, 200, 90, 255], [120, 230, 255, 255], [255, 120, 200, 255]][i % 3] }) }, i * 260) }
  // a soft dark patch under every shoe, tighter the closer it is to the turf
  shades() { const m = this.shM = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'attribute float k; varying vec2 u; varying float a; void main(){ u = uv * 2. - 1.; a = k; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; varying float a; void main(){ float r = clamp(1. - length(u), 0., 1.); gl_FragColor = vec4(0., 0., 0., a * r * r * (3. - 2. * r)); }' }), this.all.length * 3 + 1); this.shK = new Float32Array(m.count); m.geometry.setAttribute('k', new THREE.InstancedBufferAttribute(this.shK, 1)); m.frustumCulled = false; m.renderOrder = 1; this.scene.add(m) }
  shadeNow() { const m = this.shM, K = this.shK, M4 = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), s = V(), p = V(); let i = 0; const put = (x, y, z, ry, w, l, k) => { K[i] = k * clamp(1 - y / 1.1, 0, 1); M4.compose(p.set(x, .012, z), q.setFromEuler(e.set(0, ry, 0)), s.set(w * (1 + y), 1, l * (1 + y))); m.setMatrixAt(i++, M4) }; for (const a of this.all) { a.root.updateMatrixWorld(); for (const f of ['L', 'R']) { a.B['foot' + f].getWorldPosition(tv); put(tv.x + Math.sin(a.yaw) * .06, Math.max(0, tv.y - .09), tv.z + Math.cos(a.yaw) * .06, a.yaw, .30, .52, .72) } a.B.hips.getWorldPosition(tv); put(tv.x, Math.max(0, tv.y - .9) * .5, tv.z, 0, 1.5, 1.5, .34) } const b = this.ball; put(b.position.x, b.visible ? Math.max(0, b.position.y - .04) : 9, b.position.z, 0, .24, .24, .8); m.instanceMatrix.needsUpdate = m.geometry.attributes.k.needsUpdate = true }
  render() { this.lift(); this.shadeNow(); this.gfx.render(this.scene, this.cam) }
  dispose() { this.gone0 = true; this.crowd.rt.dispose(); const seen = new Set(); this.scene.traverse(o => { if (o.isSkinnedMesh) { o.skeleton && o.skeleton.dispose(); return } if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) if (!seen.has(m)) { seen.add(m); for (const k in m) if (m[k] && m[k].isTexture && !m[k].userData.keep && !m[k].isRenderTargetTexture) m[k].dispose(); for (const k in m.uniforms || {}) { const t = m.uniforms[k].value; if (t && t.isTexture && !t.isRenderTargetTexture && !t.userData.keep) t.dispose() } m.dispose() } if (o.shadow && o.shadow.map) o.shadow.map.dispose() }) }
}
const PLACE_SUB = { roof: 'BYTEPE ROOF · 2 AM', metro: 'PILLAR 114', rain: 'TOWER C TURF', old: 'THE 2 AM CUP' };
const tv = V(), tw = V(), tb = V();
