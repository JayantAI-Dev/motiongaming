// The rules of a race, without pictures: riding, jumps, traffic, animals, punches, kicks, weapons, falls, the police, places.
// s runs along the road, d is metres to the right of the middle. Traffic keeps left: your lane is d = -2.6, the other one comes at you.
import { cl, damp, ss, HALF, EDGE, LANE } from './line.js?v=2';
export const G = 12.5, WEAPONS = {
  lathi: { name: 'Lathi', dmg: 21, reach: .55, n: 7, t: .46 }, chain: { name: 'Chain', dmg: 25, reach: .75, n: 6, t: .52 }, bat: { name: 'Cricket bat', dmg: 30, reach: .45, n: 5, t: .56 }, belan: { name: 'Belan', dmg: 19, reach: .25, n: 8, t: .36 }, chappal: { name: 'Chappal', dmg: 15, reach: 0, n: 3, t: .34, fly: 1 } };
export const BIKES = [
  { id: 0, name: 'Buddhu 350', line: 'Mamu\'s old single. Slow to anger.', max: 50, acc: 10.5, grip: 1, tough: 1.1, need: 0, cost: 0, kind: 'classic' },
  { id: 1, name: 'Machhar 220', line: 'Light, nervous, loves bends.', max: 53, acc: 13, grip: 1.12, tough: .85, need: 6, cost: 900, kind: 'sport' },
  { id: 2, name: 'Bhaiya GT', line: 'Long road, loud voice.', max: 57, acc: 12.5, grip: 1.02, tough: 1.2, need: 14, cost: 2400, kind: 'sport' },
  { id: 3, name: 'Toofan', line: 'Mamu\'s own. Come home.', max: 60, acc: 15, grip: 1.15, tough: 1.15, need: 99, cost: 0, kind: 'sport' } ];
export const CARS = { hatch: [3.7, 1.6, 17], jeep: [3.9, 1.75, 16], auto: [2.8, 1.35, 12], lorry: [7.6, 2.45, 13.5], hay: [7.6, 3.0, 11], bus: [9.8, 2.5, 15] };
const TW = { tumble: 1.7, mount: .75 };
export const rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };

export class Race {
  // L: one of LEVELS; humans: [{ name, bike, up: [engine, tyres, armour], ease }]
  constructor(line, L, humans, P, { seed = 7, easy = 0 } = {}) {
    Object.assign(this, { line, L, P, easy }); this.R = rnd(seed); this.t = 0; this.cd = 3.6; this.state = 'grid'; this.a = L.a; this.b = L.b; this.riders = []; this.cars = []; this.herds = []; this.picks = []; this.flying = []; this.on = () => {}; this.log = {}; this.nSpawn = 0; this.done = 0;
    const N = (L.rivals || []).length, all = N + humans.length; let k = 0; const grid = () => { const i = k++; return { s: this.a - 4 - (all - 1 - i) * 3.1, d: [-3.3, -.9, -2.1][i % 3] } };
    humans.forEach((h, i) => { const B = BIKES[h.bike || 0], u = h.up || [0, 0, 0]; this.add({ ...grid(), id: 'p' + i, name: h.name, human: i + 1, bike: B, max: B.max * (1 + .035 * u[0]), acc: B.acc * (1 + .09 * u[0]), grip: B.grip * (1 + .07 * u[1]), arm: 1 / (B.tough * (1 + .16 * u[2])), ease: h.ease || 0, help: h.help || 0, weapon: L.give || null, col: h.col }) });
    (L.rivals || []).forEach(q => { const o = typeof q === 'string' ? { id: q } : q; this.add({ ...grid(), id: o.id, name: FOES[o.id].name, foe: FOES[o.id], bike: { kind: FOES[o.id].kind || 'sport' }, max: 80, acc: 12, grip: 1.25, arm: 1 / (o.hp || 1), pace: L.pace * (1 - .05 * easy) * (o.k || 1) * (1 - .012 * (this.riders.length % 4)), rage: o.rage ?? FOES[o.id].rage, weapon: o.w || null, boss: o.boss, flee: o.flee, lane: this.R() * 4 - 3 }) });
    for (const r of this.riders) if (r.weapon) r.uses = WEAPONS[r.weapon].n; if (L.mode === 'hunt') { const f = this.riders.find(r => r.flee); if (f) f.s = this.a + 60 }
    for (const [s, n = 1] of L.cops || []) for (let i = 0; i < n; i++) this.addCop(this.a + s + i * 9, i);
    this.wait = (L.herds || []).map(([k, s]) => ({ k, s: this.a + s })); this.pq = (L.picks || []).map(([k, s, d]) => ({ k, s: this.a + s, d })); for (const p of this.pq) this.picks.push({ ...p, on: 1 }); this.first = this.H()[0]; this.nextCar = this.a + 60; this.nextOn = this.a + 130; this.order = [...this.riders];
  }
  add(o) { const r = { v: 0, vd: 0, y: 0, vy: 0, air: 0, hp: 100, bk: 100, josh: o.human ? 35 : 0, turbo: 0, state: 'ride', t: 0, atk: null, cool: 0, stag: 0, side: 1, in: { steer: 0, gas: 0, brake: 0 }, buf: {}, falls: 0, kos: 0, near: 0, hits: 0, taken: 0, jumps: 0, snatched: 0, td: o.d, think: 0, bust: 0, steer: 0, lean: 0, help: 0, money: 0, ...o }; r.y = this.line.y(r.s); r.bs = r.s; r.bd = r.d; this.riders.push(r); return r }
  addCop(s, i) { const r = this.add({ s, d: -6.3, id: 'cop' + this.riders.length, name: i ? 'Constable' : 'Inspector Damini', cop: 1, bike: { kind: 'patrol' }, max: 90, acc: 15, grip: 1.3, arm: 1 / (1.1 + .25 * (this.L.copHp || 0)), pace: 50, rage: .8, weapon: 'lathi', lane: -2, park: 1 }); r.uses = 99; return r }
  H() { return this.riders.filter(r => r.human) }
  rank() { const L = this.riders.filter(r => !r.cop); L.sort((a, b) => (a.fin || 1e9) - (b.fin || 1e9) || b.s - a.s); L.forEach((r, i) => r.place = i + 1); this.order = L; return L }
  gy(s, d) { const L = this.line; return L.y(s) + (Math.abs(d) < HALF ? 0 : L.onBridge(s) ? 0 : L.ground(s, d)) }
  // ---------------------------------------------------------------- one step
  step(dt) {
    this.t += dt; if (this.state === 'grid') { const o = Math.ceil(this.cd); this.cd -= dt; if (Math.ceil(this.cd) !== o && this.cd > 0 && o <= 4) this.on('beep', { n: Math.ceil(this.cd) }); if (this.cd <= 0) { this.state = 'go'; this.t = 0; this.on('go', {}) } return }
    const hs = this.H(), lead = hs.reduce((a, r) => r.s > a.s ? r : a, hs[0]), last = hs.reduce((a, r) => r.s < a.s ? r : a, hs[0]); this.lead = lead; this.last = last;
    this.traffic(dt, lead, last); this.animals(dt, lead, last);
    for (const r of this.riders) { if (!r.human || r.auto) this.mind(r, dt); this.fight(r, dt); this.ride(r, dt) }
    this.bumps(dt); this.throws(dt); this.pickup(); this.police(dt); this.rank(); this.judge(dt);
  }
  // ---------------------------------------------------------------- riding
  ride(r, dt) {
    const L = this.line, I = r.in; r.t += dt; r.stag = Math.max(0, r.stag - dt); r.hurt = Math.max(0, (r.hurt || 0) - dt);
    if (r.state === 'gone') return;
    if (r.state === 'tumble') { r.s += r.v * dt; r.d += r.vd * dt; r.v *= Math.exp(-(r.air ? .3 : 1.9) * dt); r.vd *= Math.exp(-1.6 * dt); this.keep(r); this.fall(r, dt); r.bs += r.bv * dt; r.bd = cl(r.bd + r.bvd * dt, -8.6, 8.6); r.bv *= Math.exp(-1.35 * dt); r.bvd *= Math.exp(-1.8 * dt); if (this.line.wall(r.bs, r.bd)) r.bd = cl(r.bd, -6.7, 6.7); if (r.t > TW.tumble * (1 - .3 * r.help) && !r.air) { if (r.out) { r.state = 'gone'; return } r.state = 'run'; r.t = 0; r.v = 0 } return }
    if (r.state === 'run') { const ds = r.bs - r.s, dd = r.bd - .5 * Math.sign(r.bd || 1) - r.d, l = Math.hypot(ds, dd); if (r.buf.hit > 0) { r.buf.hit = 0; r.hurry = .5 } r.hurry = Math.max(0, (r.hurry || 0) - dt); const sp = 6 + r.help * 5 + (r.hurry > 0 ? 3.4 : 0) + Math.min(6, l * .12); r.rs = sp; if (l < .7) { r.state = 'mount'; r.t = 0; r.s = r.bs; r.d = r.bd } else { const k = Math.min(1, sp * dt / l); r.s += ds * k; r.d += dd * k; r.face = Math.atan2(dd, ds) } r.y = this.gy(r.s, r.d); return }
    if (r.state === 'mount') { r.v = 0; r.y = this.gy(r.s, r.d); if (r.t > TW.mount) { r.state = 'ride'; r.t = 0; r.v = 7; r.vd = 0; r.hp = Math.max(r.hp, r.cop ? 60 : 65); r.safe = 2.2 + r.help * 1.2; r.td = r.d; this.on('up', { r }) } return }
    const done = r.fin || this.state === 'end', off = Math.abs(r.d) > HALF + .2 && !r.air, wet = this.P.grip; r.safe = Math.max(0, (r.safe || 0) - dt);
    // engine and brakes
    let gas = done ? 0 : I.gas, br = done ? .35 : I.brake; if (I.turbo && r.josh >= 1 && !done && !r.turbo) { r.turbo = 1; this.on('turbo', { r }) } if (!I.turbo && r.turbo && r.tk <= 0 || r.josh <= 0) r.turbo = 0; r.tk = r.turbo ? Math.max(0, (r.tk ?? .5) - dt) : .5; if (r.turbo) r.josh = Math.max(0, r.josh - 24 * dt);
    const sick = r.bk < 30 ? .93 : 1, max = r.max * sick * (r.turbo ? 1.17 : 1) * (off ? .62 : 1), ac = r.acc * (r.turbo ? 1.7 : 1) * (off ? .8 : 1); if (!r.air) { const g = L.grade(r.s); r.v += (gas * ac * Math.max(-1.4, 1 - (r.v / max) ** 2) - (gas ? 0 : 1.6 + r.v * .05) - 6 * g) * dt; if (r.help && r.slow > br && !r.air) { br = r.slow; r.v -= gas * ac * .6 * dt } if (br) r.v -= br * 19 * wet * dt; if (off && r.v > max) r.v -= 9 * dt } r.v = Math.max(done ? 0 : 0, r.v); if (r.v < 1 && gas) r.v += 3 * dt;
    // leaning: the bend throws you outwards, the steering pulls you in
    const k = L.bend(r.s), sp = Math.min(1, r.v / 13), hold = r.air ? .25 : 1, A = 27 * (.82 + .18 * wet) * Math.min(1.25, r.grip) * sp * hold; let st = cl(I.steer, -1, 1); if (done) st = cl((-LANE - r.d) * .3, -.5, .5); else if (r.help && !r.air) st = this.guide(r, st, k); if (r.stag > 0) st *= .35; r.steer = damp(r.steer, st, r.human ? 13 : 9, dt); const push = r.air ? 0 : k * r.v * r.v * .78 * (1 - (r.ease || 0) * .6) * (r.help ? 1 - r.help * (.6 + .4 * (1 - Math.abs(I.steer))) : 1); r.push = push; r.vd += (r.steer * A - push - r.vd * (2.7 + 1.2 * (r.help || 0))) * dt; r.d += r.vd * dt * 1; r.s += r.v * dt / Math.max(.6, 1 - r.d * k * .9);
    r.lean = damp(r.lean || 0, cl((r.steer * A * .7 + push * .55) / 22, -1.05, 1.05), 9, dt); this.keep(r); this.fall(r, dt); r.bs = r.s; r.bd = r.d; if (r.hp < 100 && r.t - (r.last || 0) > 4) r.hp = Math.min(100, r.hp + 2.2 * dt);
    if (r.human) r.josh = Math.min(100, r.josh + (r.air ? 9 : r.v > r.max * .9 ? 1.2 : 0) * dt);
  }
  // a helping hand for riders who hold a phone and look at a shared screen: calmer steering, a nudge round what is ahead, and back from the edge
  guide(r, st, k) {
    const H = r.help, own = st, T = 1.9; let g = 0, m = 0; r.slow = 0; const see = (s, d, w, len, v) => { const ds = s - r.s, cs = r.v - v, dd = d - r.d; if (ds < 0 || cs < 3) return; const t = (ds - len) / cs, need = w + .55 - Math.abs(dd); if (t > T || need < 0) return; let q = -Math.sign(dd || -r.d || 1); if (Math.abs(d + q * (w + .55)) > 5.3) q = -q; const p = Math.min(1, need / .8 + .35) * (1.15 - .4 * Math.max(0, t) / T); if (p > m) { m = p; g = q * p } if (t < .75 && need > .35) r.slow = Math.max(r.slow, Math.min(1, cs / 14)) };
    for (const c of this.cars) see(c.s, c.d, c.wid / 2 + .36, c.len / 2 + 1, c.v * c.dir); for (const h of this.herds) if (h.k !== 'goat') for (const a of h.A) see(a.s, a.d, h.k === 'camel' ? .9 : 1, 1.6, 0);
    if (own * g < 0 && Math.abs(own) > .6) g *= .4; const e = Math.abs(r.d) - 4.4; if (e > 0) g -= Math.sign(r.d) * Math.min(1, e / 1.1) * .95; r.slow *= H; return cl(own * (1 - .15 * H) + g * H, -1, 1);
  }
  // parapets, banks and ditches
  keep(r) {
    const L = this.line, w = L.wall(r.s, r.d) || L.onBridge(r.s), lim = w ? EDGE - .62 : 9.0, a = Math.abs(r.d); if (a > lim) { const hit = Math.max(0, r.vd * Math.sign(r.d)); r.d = Math.sign(r.d) * lim; if (r.state === 'ride') { if (hit > 8.5 && r.v > 22 && !r.safe && !r.help) return this.crash(r, 'wall', r.by && this.t - r.byT < 1.2 ? r.by : null, r.v * .5); if (hit > 1.2) { this.on('scrape', { r, hard: hit }); r.v *= 1 - Math.min(.16, hit * .018); this.hurtBike(r, hit * .5) } } r.vd = -r.vd * .35 }
  }
  // wheels on the road, or in the air over a hump
  fall(r, dt) { const y = this.gy(r.s, r.d), g = (y - (r.ly ?? y)) / dt; r.ly = y; r.y += r.vy * dt; r.vy -= G * dt; if (r.air ? r.y <= y : r.vy <= g + .015) { if (r.air > .28) { this.on('land', { r, t: r.air, hard: g - r.vy }); if (r.human && r.state === 'ride') { r.jumps++; const m = Math.round(r.air * 60); r.josh = Math.min(100, r.josh + r.air * 16); r.money += m; if (r.air > .55) this.on('jump', { r, m, t: r.air }) } } r.air = 0; r.y = y; r.vy = cl(g, -14, 14) } else { r.air = (r.air || 0) + dt; if (r.y < y) r.y = y } }
  // ---------------------------------------------------------------- fighting
  act(r, k) { r.buf[k] = .28 }      // a button was pressed
  near_(r, reach) { reach += r.help * .45; let B = null, m = 9; for (const o of this.riders) { if (o === r || o.state !== 'ride' || o.park || o.safe > 1) continue; if (r.cop && !o.human) continue; const ds = o.s - r.s, dd = o.d - r.d, a = Math.abs(dd); if (Math.abs(ds) > 2.5 || a > 1.75 + reach || a < .1 || Math.abs(o.y - r.y) > 1.3) continue; const q = a + Math.abs(ds) * .5; if (q < m) { m = q; B = o } } return B }
  fight(r, dt) {
    r.cool = Math.max(0, r.cool - dt); for (const k in r.buf) r.buf[k] -= dt; if (r.state !== 'ride' || r.fin) { r.atk = null; return }
    if (!r.atk && r.cool <= 0 && r.stag <= 0) for (const k of ['kick', 'hit']) if (r.buf[k] > 0) { r.buf[k] = 0; const W = k === 'hit' && WEAPONS[r.weapon], o = this.near_(r, 1.4), T = W ? W.t : k === 'kick' ? .5 : .38; r.side = o ? Math.sign(o.d - r.d) : r.steer > .25 ? 1 : r.steer < -.25 ? -1 : r.side; r.atk = { k, w: W ? r.weapon : null, side: r.side, t: 0, T, at: (r.human ? .36 : .62) * T, done: 0 }; if (!r.human) r.atk.T = T * 1.3; this.on('swing', { r, k, w: r.atk.w }); break }
    const a = r.atk; if (!a) return; a.t += dt; if (!a.done && a.t > a.at) { a.done = 1; const W = a.w && WEAPONS[a.w]; if (W && W.fly) { this.throw_(r); } else { const o = this.near_(r, W ? W.reach : 0); if (o && Math.sign(o.d - r.d) === a.side) this.land_(r, o, a, W); } } if (a.t > a.T) { r.atk = null; r.cool = r.human ? .06 : .25 }
  }
  land_(r, o, a, W) {
    const kick = a.k === 'kick', own = !r.human && !o.human && !r.cop; let dmg = (W ? W.dmg : kick ? 9 : 13) * (r.cop ? .5 : r.human ? 1 : own ? .5 : this.L.foeHit || .7);
    // hit someone who is just raising a weapon and it is yours
    const grab = r.human && !W && !kick && o.weapon && o.atk && !o.atk.done && o.atk.k === 'hit'; if (grab) { r.weapon = o.weapon; r.uses = WEAPONS[r.weapon].n; o.weapon = null; o.atk = null; r.snatched++; this.on('snatch', { r, o, w: r.weapon }); dmg += 6 }
    if (W && !r.cop) { r.uses--; if (r.uses <= 0) { this.on('broke', { r, w: r.weapon }); r.weapon = null } }
    o.vd += a.side * (kick ? 8.8 : W ? 3.6 : 2.4); o.stag = kick ? .42 : .3; if (o.atk && !o.atk.done && (kick || W)) o.atk = null; this.harm(o, dmg, r); r.hits++; r.josh = Math.min(100, r.josh + (kick ? 5 : 7)); this.on('hit', { r, o, k: a.k, w: a.w, dmg, grab });
  }
  harm(o, dmg, by) { o.hp -= dmg * o.arm * (o.human && this.easy ? .7 : 1); o.hurt = .35; o.last = o.t; o.by = by; o.byT = this.t; if (by && by.human) o.mad = by; if (o.human) o.taken += dmg; if (o.hp <= 0) { o.hp = 0; this.crash(o, 'beaten', by, o.v * .3) } }
  hurtBike(r, d) { if (!r.human) return; r.bk = Math.max(r.help >= 1 ? 12 : 0, r.bk - d * r.arm * (this.easy ? .65 : 1) * (1 - .4 * r.help)) }
  // a rider comes off; closing: how hard
  crash(r, why, by, closing = 20) {
    if (r.state !== 'ride') return; r.state = 'tumble'; r.t = 0; r.atk = null; r.turbo = 0; r.falls++; const v = r.v; r.bv = Math.max(4, v * (why === 'beaten' ? .85 : why === 'wall' ? .7 : .38)); r.bvd = r.vd * .4 + (this.R() - .5) * 4; r.vd = r.vd * .7 + (this.R() - .5) * 5; r.v = v * (why === 'beaten' ? .8 : .72); r.vy = 2.6 + Math.min(4.5, closing * .10); r.y += .3; r.air = .01; r.fallV = v; this.hurtBike(r, 9 + Math.min(26, closing * .5)); r.hp = Math.max(0, r.hp - 10); if (r.cop) { r.downs = (r.downs || 0) + 1; if (r.downs > (this.L.copLives || 1) - 1) r.out = 1 } if (r.boss) r.downs = (r.downs || 0) + 1;
    if (by && by !== r) { by.kos++; const m = r.cop ? 250 : r.boss ? 300 : 120; by.money += m; by.josh = Math.min(100, by.josh + 30); this.on('ko', { r, by, why, m }) } if (r.weapon && r.human) r.weapon = null; this.on('crash', { r, why, v, closing }); if (r.human && r.bk <= 0) { r.out = 1; r.wreck = 1 }
  }
  // riders lean on each other
  bumps(dt) {
    const A = this.riders; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j]; if (a.state !== 'ride' || b.state !== 'ride' || a.park || b.park) continue; const ds = b.s - a.s, dd = b.d - a.d; if (Math.abs(ds) > 1.9 || Math.abs(dd) > .82 || Math.abs(a.y - b.y) > 1) continue; const q = Math.sign(dd || (this.R() - .5)), o = (.82 - Math.abs(dd)) / 2; if (Math.abs(ds) < 1.5 || Math.abs(dd) < .5 && Math.abs(ds) < 1.5) { a.d -= q * o; b.d += q * o; const m = (a.vd + b.vd) / 2; if ((a.vd - b.vd) * q > 1) this.on('rub', { a, b }); a.vd = m - q * .8; b.vd = m + q * .8 } else if (Math.abs(dd) < .55) { const f = ds > 0 ? a : b, l = ds > 0 ? b : a; if (f.v > l.v) f.v = Math.max(0, l.v - .5) } }
  }
  // chappals in the air
  throw_(r) { let B = null, m = 34; for (const o of this.riders) if (o !== r && o.state === 'ride' && !o.park && o.s > r.s + 1 && o.s - r.s < m && Math.abs(o.d - r.d) < 5) { m = o.s - r.s; B = o } r.uses--; this.flying.push({ s: r.s + 1, d: r.d, y: r.y + 1.3, v: r.v + 26, o: B, r, t: 0 }); if (r.uses <= 0) r.weapon = null }
  throws(dt) { for (const f of this.flying) { f.t += dt; f.s += f.v * dt; if (f.o) { const T = Math.max(.02, (f.o.s - f.s) / Math.max(4, f.v - f.o.v)); f.d += (f.o.d - f.d) * Math.min(1, dt / T); f.y += (f.o.y + 1.2 - f.y) * Math.min(1, dt / T); if (f.s >= f.o.s - .4 && f.o.state === 'ride') { f.dead = 1; f.o.vd += (this.R() - .5) * 4; f.o.stag = .4; this.harm(f.o, WEAPONS.chappal.dmg, f.r); f.r.hits++; this.on('hit', { r: f.r, o: f.o, k: 'hit', w: 'chappal' }) } } if (f.t > 1.4) f.dead = 1 } this.flying = this.flying.filter(f => !f.dead) }
  pickup() { for (const p of this.picks) { if (!p.on) continue; for (const r of this.riders) if (r.human && r.state === 'ride' && Math.abs(r.s - p.s) < 1.6 && Math.abs(r.d - p.d) < 1.05 && r.y - this.gy(p.s, p.d) < 1.3) { p.on = 0; if (p.k === 'chai') r.hp = Math.min(100, r.hp + 40); else if (p.k === 'tool') r.bk = Math.min(100, r.bk + 40); else if (p.k === 'josh') r.josh = Math.min(100, r.josh + 45); else { r.weapon = p.k; r.uses = WEAPONS[p.k].n } this.on('pick', { r, k: p.k }); break } } }
  // ---------------------------------------------------------------- traffic
  traffic(dt, lead, last) {
    const L = this.line, den = this.L.traffic ?? 1, R = this.R, mix = this.L.mix || ['hatch', 'hatch', 'auto', 'jeep', 'lorry', 'bus'], far = 330 + lead.v * 2; if (!den) return;
    const spawn = (s, dir) => { const k = mix[R() * mix.length | 0], [len, wid, v] = CARS[k]; if (s > this.b + 60 || s > L.s1 - 30) return; this.cars.push({ n: this.nSpawn++, k, s, d: dir * -LANE + (R() - .5) * .35 - (k === 'auto' ? .5 : 0) * dir, d0: 0, v: v * (.9 + R() * .25), v0: v * (.9 + R() * .25), dir, len, wid, c: R(), hk: 0 }) };
    while (this.nextCar < lead.s + far) { spawn(this.nextCar, 1); this.nextCar += (68 + R() * 120) / den } while (this.nextOn < lead.s + far + 120) { spawn(this.nextOn, -1); this.nextOn += (90 + R() * 170) / den } this.nextCar = Math.max(this.nextCar, lead.s + 150); this.nextOn = Math.max(this.nextOn, lead.s + 170);
    for (const c of this.cars) { if (c.stop > 0) { c.stop -= dt; c.v = damp(c.v, 0, 2.5, dt) } else { let v = c.v0; for (const o of this.cars) if (o !== c && o.dir === c.dir) { const g = (o.s - c.s) * c.dir; if (g > 0 && g < (o.len + c.len) / 2 + 9) v = Math.min(v, o.v * .95) } for (const h of this.herds) { const g = (h.s - c.s) * c.dir; if (g > 0 && g < 34) v = Math.min(v, g < 14 ? 0 : 5) } c.v = damp(c.v, v, 1.6, dt) } c.s += c.v * c.dir * dt; c.sway = damp(c.sway || 0, 0, 4, dt);
      for (const r of this.riders) { if (r.state !== 'ride' || r.park) continue; const ds = c.s - r.s, dd = c.d - r.d, ad = Math.abs(dd), cs = r.v - c.v * c.dir, X = c.len / 2 + .95, Y = c.wid / 2 + .36;
        if (r.human && c.dir < 0 && ds > 0 && ds < 55 && ad < 1.7 && !c.hk) { c.hk = 1; this.on('honk', { c }) }
        if (Math.abs(ds) < X && ad < Y && r.y - this.line.y(r.s) < 1.7) { if (r.human || this.t - (r.byT ?? -9) < 1.6) { const side = Math.abs(r.lds ?? 9) < X - .2 && r.lc === c; if (side || ad > Y - .26 - .35 * r.help) { const q = -Math.sign(dd); r.d = c.d + q * Y; const hv = -r.vd * q; if (hv > 7.5) this.crash(r, 'car', r.byT > this.t - 1.6 ? r.by : null, hv + 8); else { r.vd = q * Math.max(1.5, hv * .5); if (hv > .8) { this.on('scrape', { r, c, hard: hv }); this.hurtBike(r, 1.5 + hv * .4); r.v *= .97 } } } else if (r.safe > 0) { r.d = c.d - Math.sign(dd || 1) * Y } else if (Math.abs(cs) > 8) { c.sway = 1; if (c.dir > 0) c.v += 2; else c.stop = 1.5; this.crash(r, 'car', r.byT > this.t - 1.6 ? r.by : null, Math.abs(cs)) } else { r.v = Math.max(0, c.v - 1); this.on('scrape', { r, c, hard: 3 }) } } else { r.d = c.d - Math.sign(dd || 1) * Y; r.vd = 0 } }
        if (r.human) { const p = c['p' + r.human]; if (p > 0 && ds <= 0) { const gap = ad - Y; if (gap < .6 && cs > 15 && !r.air) { r.near++; r.josh = Math.min(100, r.josh + (c.dir < 0 ? 12 : 8)); const m = c.dir < 0 ? 40 : 25; r.money += m; this.on('near', { r, c, m, gap }) } } c['p' + r.human] = ds } if (Math.abs(ds) < X + 3) { r.lc = c; r.lds = ds } }
    }
    this.cars = this.cars.filter(c => c.s > last.s - 70 && c.s < lead.s + far + 260 && c.s < L.s1 - 6 && c.s > L.s0 + 10);
  }
  // ---------------------------------------------------------------- cows, goats and camels own the road
  animals(dt, lead, last) {
    while (this.wait.length && this.wait[0].s < lead.s + 420) { const w = this.wait.shift(), n = { cow: 3, goat: 9, camel: 4 }[w.k], sd = this.R() < .5 ? -1 : 1; const H = { k: w.k, s: w.s, sd, A: [] }; for (let i = 0; i < n; i++) H.A.push(w.k === 'camel' ? { s: w.s + i * 5.2 - 8, d: -sd * (5.0 + (this.R() - .5) * .4), h: 0, run: 0 } : { s: w.s + (this.R() - .5) * (w.k === 'cow' ? 16 : 10), d: w.k === 'cow' ? [-2.8, 1.4, 5.2][i] * sd + (this.R() - .5) : (this.R() - .5) * 6 - sd * 2, h: this.R() * 6.28, run: 0, to: sd }); this.herds.push(H) }
    for (const H of this.herds) for (const a of H.A) { const cam = H.k === 'camel', cow = H.k === 'cow', X = cam ? 1.6 : cow ? 1.25 : .7; if (cam) { a.s += .9 * dt; a.w = 1 } else if (cow) { a.w = Math.max(0, Math.sin(this.t * .4 + a.h * 3)) * .4; a.d = cl(a.d + a.to * a.w * .5 * dt, -6, 6); a.h += (-a.to * Math.PI / 2 - a.h) * Math.min(1, dt * .6) * a.w } else { let sc = 0; for (const r of this.riders) if (Math.abs(r.s - a.s) < 26 + r.v * .5) sc = 1; a.run = damp(a.run, sc, 6, dt); a.w = a.run; a.d = cl(a.d + a.to * a.run * 5.5 * dt, -8.4, 8.4); if (a.run > .1) a.h = -a.to * Math.PI / 2 }
      for (const r of this.riders) if (r.human && r.state === 'ride' && !r.safe && Math.abs(r.s - a.s) < X + .7 && Math.abs(r.d - a.d) < (cam ? .9 : cow ? 1.0 : .5) && r.y - this.line.y(r.s) < (cam ? 2.2 : 1.1)) { if (H.k === 'goat') { if (!a.hit) { a.hit = 1; r.v *= .86; r.vd += (this.R() - .5) * 5; this.on('animal', { r, k: H.k }) } } else { this.on('animal', { r, k: H.k }); this.crash(r, H.k, null, r.v * .7) } } }
    this.herds = this.herds.filter(h => h.s > last.s - 80);
  }
  // ---------------------------------------------------------------- the police
  police(dt) {
    const hs = this.H(); for (const c of this.riders) { if (!c.cop || c.state === 'gone') continue; if (c.park) { const h = hs.find(h => h.state === 'ride' && h.s > c.s - 6); if (h) { c.park = 0; c.v = 16; c.goal = h; this.on('cop', { r: c }) } continue }
      if (!c.goal || c.goal.fin || c.goal.state === 'gone') c.goal = hs.find(h => !h.fin && h.state !== 'gone'); const h = c.goal; if (!h) { c.state = 'gone'; continue } const g = h.s - c.s; c.lost = g > 190 || g < -150 ? (c.lost || 0) + dt : 0; if (c.lost > 3.5 && c.state === 'ride') { c.state = 'gone'; c.v = 0; this.on('lost', { r: c, h }); h.escaped = (h.escaped || 0) + 1 } }
    for (const h of hs) { if (h.fin || h.state === 'gone') { h.bust = 0; continue } const c = this.riders.find(c => c.cop && !c.park && c.state === 'ride' && Math.abs(c.s - h.s) < 15), stop = h.state === 'tumble' && h.t > .8 || h.state === 'run' || h.state === 'ride' && h.v < 6 && this.t > 5; h.bust = cl(h.bust + (c && stop ? dt / (this.easy ? 3.6 : 2.7) : -dt * .5), 0, 1); if (h.bust >= 1) { h.state = 'gone'; h.busted = 1; h.v = 0; this.on('bust', { r: h, c }) } }
  }
  // ---------------------------------------------------------------- how the others ride (and the autopilot of the tests)
  mind(r, dt) {
    const L = this.line, I = r.in; if (r.state !== 'ride') { I.steer = 0; if (r.auto && r.state === 'run') this.act(r, 'hit'); return } if (r.park) { I.gas = 0; I.brake = 1; r.v = 0; return } const hs = this.H(); let h = r.cop ? r.goal : null; if (!h && !r.human) { let m = 1e9; for (const q of hs) if (q.state === 'ride' && Math.abs(q.s - r.s) < m) { m = Math.abs(q.s - r.s); h = q } } const g = h ? r.s - h.s : 0;
    // speed: a steady pace that waits a little for you, or hurries
    let v = r.human ? r.auto * r.max : r.cop ? cl((h ? h.v : 40) + cl(-g * .30 + .8, -8, 10), 14, 61) : r.pace * (1 - cl(g / 520, -.17, .15)); if (r.cop && h && h.state !== 'ride') v = cl((-g - 2) * .7, 0, 45); if (!r.human && !r.cop) { if (r.flee) v = r.pace * (1 - cl((g - 45) / 380, -.05, .26)); if (r.fin) v = 20; if (h && r.rage > .5 && Math.abs(g) < 14 && r.t > 4) v = cl(h.v - g * .55, 20, r.pace * 1.14) }
    const prey = r.auto && r.punch && this.riders.filter(o => o !== r && o.state === 'ride' && !o.park && !o.fin && Math.abs(o.s - r.s) < (o.flee || o.boss ? 45 : 9)).sort((a, b) => Math.abs(a.s - r.s) - Math.abs(b.s - r.s))[0]; r.prey = prey; if (prey && (this.t % 9 < 6 || prey.flee || prey.boss)) v = cl(prey.v + (prey.s - r.s) * .6, 10, v * 1.1); const K = Math.max(Math.abs(L.bend(r.s + 8)), Math.abs(L.bend(r.s + r.v * .8)), Math.abs(L.bend(r.s + r.v * 1.5))), lim = Math.sqrt(21 * (.8 + .2 * this.P.grip) / Math.max(K, 1e-4)); v = Math.min(v, lim);
    r.think -= dt; if (r.think <= 0) { r.think = r.human ? .16 : .13 + this.R() * .08; r.td = this.lane(r, h, g) } let e = r.td - r.d; if (r.jam && r.jam < v) v = Math.max(r.jam, 8);
    I.gas = r.v < v ? 1 : 0; I.brake = r.v > v + 3 ? Math.min(1, (r.v - v) / 9) : 0; const A = 27 * r.grip * Math.min(1, r.v / 13); I.steer = cl((e * 5.2 - r.vd * 1.3 + (r.push || 0)) / Math.max(6, A), -1, 1);
    if (r.human) { I.turbo = r.josh > 60 && K < 1 / 260 && !(r.prey && Math.abs(r.prey.s - r.s) < 8) || r.turbo && r.josh > 5 && K < 1 / 220; if (r.punch && r.cool <= 0 && !r.atk) { const o = this.near_(r, r.weapon ? .3 : 0); if (o && this.R() < dt * r.punch) this.act(r, this.cars.some(c => c.s > r.s - 5 && c.s < r.s + 30 && Math.sign(c.d - o.d) === Math.sign(o.d - r.d)) ? 'kick' : 'hit') } return }
    // swing when next to someone
    r.wait = Math.max(0, (r.wait ?? 2) - dt); if (r.wait <= 0 && !r.atk && !r.fin && this.t > 5) { let o = this.near_(r, r.weapon ? WEAPONS[r.weapon].reach : 0); if (!o && r.weapon === 'chappal' && h && -g > 5 && -g < 26) o = h; if (o && (o.human || r.rage > this.R())) { const mad = r.mad === o ? 1.4 : 1; r.wait = (o.human ? (1.9 + this.R() * 1.8) / (.45 + r.rage) / mad : 3 + this.R() * 4) * (this.easy ? 1.5 : 1); this.act(r, this.R() < .28 && !r.cop ? 'kick' : 'hit') } }
  }
  // which line to take: count what is in the way for the next seconds
  lane(r, h, g) {
    const L = this.line, bad = [], T = 2.6; r.jam = 0; let pref = r.lane ?? -2; if (r.human) pref = r.prey ? cl(r.prey.d + (Math.sign(r.d - r.prey.d) || 1) * 1.3, -4.8, 4.8) : -1.2; const k = L.bend(r.s + r.v); pref += cl(k * 260, -1.6, 1.6); const want = h && !r.human && r.rage > .35 && this.t > 5 && Math.abs(g) < 16 && !(r.flee) ? cl(h.d + (Math.sign(r.d - h.d) || 1) * 1.35, -4.8, 4.8) : null; if (want != null) pref = want;
    for (const c of this.cars) { const ds = c.s - r.s, cs = r.v - c.v * c.dir; if (ds < -c.len / 2 - 2 || ds > 130) continue; const t = Math.max(0, ds - c.len / 2 - 2) / Math.max(4, cs); if (t < T && cs > -1 || Math.abs(ds) < c.len / 2 + 2) bad.push([c.d, c.wid / 2 + .75, 9 * (1 - t / (T + .3)), c, t]) } for (const H of this.herds) for (const a of H.A) { const ds = a.s - r.s; if (ds > -2 && ds < r.v * 2.2) bad.push([a.d + (a.w || 0) * (a.to || 0) * .5, H.k === 'goat' ? .7 : 1.5, 7 * (1 - ds / (r.v * 2.4 + 1)), null, ds / Math.max(5, r.v)]) }
    for (const o of this.riders) if (o !== r && o.state === 'ride' && Math.abs(o.s - r.s) < 12 && o.s > r.s - 2 && (o !== h || want == null)) bad.push([o.d, .9, 1.2, null, 1]); let B = r.d, m = 1e9; for (let d = -4.7; d <= 4.71; d += .47) { let c = Math.abs(d - pref) * (want != null ? .7 : .22) + Math.abs(d - r.d) * .16 + (d > 1 ? .5 : 0); for (const [x, w, p, , t] of bad) { const a = Math.abs(d - x); if (a < w) c += p * 1.6; const lo = Math.min(d, r.d), hi = Math.max(d, r.d); if (x > lo && x < hi && t < Math.abs(d - r.d) / 7 + .25) c += p * 1.3 } if (c < m) { m = c; B = d } }
    for (const [x, w, , c, t] of bad) if (c && c.dir > 0 && Math.abs(B - x) < w && t < 1.6) r.jam = Math.max(5, c.v); return B;
  }
  // ---------------------------------------------------------------- the end
  judge(dt) {
    const L = this.L, hs = this.H(); for (const r of this.riders) if (!r.cop && !r.fin && r.state === 'ride' && r.s >= this.b) { r.fin = this.t; r.josh = 0; this.on('fin', { r }) }
    const f = this.riders.find(r => r.flee || r.boss); if (L.mode === 'hunt' && f && !this.won && (f.falls > 0)) this.win(f.by && f.by.human ? f.by : hs[0]); if (L.mode === 'boss' && f && !this.won && (f.downs || 0) >= (L.downs || 3)) this.win(hs[0]);
    if (L.mode === 'hunt' && f && f.fin && !this.won) return this.end(); if (this.won) { this.wt = (this.wt || 0) + dt; if (this.wt > 2.6) this.end(); return }
    if (hs.every(r => r.fin || r.state === 'gone')) { this.et = (this.et || 0) + dt; if (this.et > 1.6) this.end() } else if (hs.length > 1 && hs.some(r => r.fin)) { this.lt = (this.lt || 0) + dt; if (this.lt > 40) this.end() }
  }
  win(r) { this.won = r; for (const h of this.H()) h.winT = this.t; this.on('won', { r }) }
  end() { if (this.state === 'end') return; this.state = 'end'; this.rank(); this.on('end', {}) }
  // result for rider r: won, and the numbers for the missions
  result(r) {
    const L = this.L, m = L.mode || 'race'; let win = !!r.fin && !r.busted && !r.wreck; if (m === 'race') win = win && r.place <= (L.need || 3); if (m === 'hunt') win = !!this.won; if (m === 'boss') win = !!this.won || win && r.place === 1; const q = { win, place: r.place, time: r.fin || this.t, kos: r.kos, near: r.near, falls: r.falls, jumps: r.jumps, snatched: r.snatched, escaped: r.escaped || 0, hp: r.hp, bk: r.bk, copKo: this.riders.filter(c => c.cop && c.downs && c.by === r).length, busted: !!r.busted, wreck: !!r.wreck }; const ok = c => c && ({ kos: q.kos >= c.n, near: q.near >= c.n, clean: q.falls === 0, first: q.place === 1, jumps: q.jumps >= c.n, snatch: q.snatched >= c.n, escape: q.escaped + q.copKo >= c.n, bk: q.bk >= c.n, time: q.time <= c.n, copko: q.copKo >= c.n })[c.k]; q.stars = win ? 1 | (ok(L.mis) ? 2 : 0) | (ok(L.mis2) ? 4 : 0) : 0; q.money = r.money + (win ? (L.prize || 300) * (m === 'race' ? [1, .7, .5][Math.min(2, r.place - 1)] : 1) : 40) | 0; if (r.busted) q.money = Math.max(0, q.money - 150); return q;
  }
}
// the gang. rage: how often they swing. look: which body; c: jacket, trim, bike paint, bike second, helmet
export const FOES = {
  golu: { name: 'Golu', look: 'gunda', rage: .45, kind: 'classic', c: ['#d8a020', '#2a2a2e', '#1f6b3a', '#e8dcc0', '#e8dcc0'], say: 'Bhaiya, side please!' },
  bijli: { name: 'Bijli', look: 'chhori', rage: .5, c: ['#e8d020', '#1a1a1e', '#e8c814', '#15151a', '#e8c814'], say: 'Blink karo, gaya.' },
  pataka: { name: 'Pataka', look: 'chhori', rage: .75, c: ['#d02a5a', '#f5e0c0', '#c4204a', '#f0e0d0', '#c4204a'], say: 'Diwali aaj hai!' },
  toto: { name: 'Toto', look: 'gunda', rage: .6, c: ['#3a7ac0', '#e8e8e8', '#2a62b0', '#f0f0f0', '#2a62b0'], say: 'Maine kuch nahi kiya!' },
  laila: { name: 'Laila', look: 'chhori', rage: .85, c: ['#5a2a7a', '#d8b050', '#4a2070', '#d8b050', '#2a1240'], say: 'Rasta mera hai.' },
  shera: { name: 'Shera', look: 'gunda', rage: .95, kind: 'classic', c: ['#7a2a1a', '#e0a030', '#6a1a12', '#e0a030', '#2a1210'], say: 'Haddi todunga. Pyaar se.' },
  chintu: { name: 'Chintu', look: 'gunda', rage: .35, c: ['#4aa05a', '#f0f0e0', '#3a9048', '#f4f4e4', '#f4f4e4'], say: 'Mummy ko mat batana.' },
  rudra: { name: 'Rudra', look: 'rudra', rage: 1, c: ['#16161a', '#b01818', '#101014', '#b01818', '#101014'], say: 'Yeh road mere naam hai.' } };
