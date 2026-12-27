// The show itself, without pictures: how a machine sticks to the wall, stunts, balance, notes, traffic, power cuts, the crowd.
// The speed is the real thing: push out against the wood hard enough and the tyres hold you up. Stunts need your hands,
// so the throttle closes and every second of showing off is paid for in speed.
import { R, SW, SM, CABLE, Y3, R0, A1, prof, sOf, wrap, TAU } from './well.js?v=1';
export const cl = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const G = 9.81, RND = Math.random;
export const STUNTS = [null, { n: 'Salaam', d: 'One hand to the crowd' }, { n: 'Azaad', d: 'No hands' }, { n: 'Side Saddle', d: 'Both legs on one side' }, { n: 'Lie Back', d: 'Flat on the seat' }, { n: 'The Falcon', d: 'Standing up, arms wide' }];
const AT = [0, 0, .95, 2.0, 3.1, 4.3], RATE = [0, 7, 18, 30, 44, 64], WOB = [.0, .5, 1.5, 2.2, 2.9, 3.7], COST = [0, .25, .85, .95, 1.0, 1.05];
export const VAL = [10, 50, 100, 500], valOf = y => y > 7.25 ? 3 : y > 6.2 ? 2 : y > 4.9 ? 1 : 0;
const HOT = 4.3;   // more g than this and your eyes go dark
let ID = 1;

export class Ride {
  constructor(L, players, on = {}, { ease = 0 } = {}) {
    this.L = L; this.on = on; this.t = 0; this.cd = 3.2; this.state = 'count'; this.time = L.time || 0; this.notes = []; this.haz = []; this.ask = null; this.askT = L.ask ? 6 : 1e9; this.nT = .2; this.hT = 3; this.dark = 0; this.cutT = L.dark ? 9 : 1e9; this.ease = ease; this.level = 0; this.assist = .4; this.r = []; this.me = [];
    players.forEach((p, i) => { const r = this.rider({ ...p, human: 1, pi: i, th: i * TAU / Math.max(2, players.length + (L.cast || []).length) }); this.r.push(r); this.me.push(r) });
    (L.cast || []).forEach((c, i) => { const n = players.length + (L.cast || []).length; this.r.push(c.k === 'car' ? this.car(c, (i + players.length) * TAU / n) : this.rider({ ...c, th: (i + players.length) * TAU / n })) });
  }
  rider(p) { const u = p.stats || [1, 1, 1], r = { kind: 'bike', id: ID++, take: p.take ?? 1, name: p.name, look: p.look, bike: p.bike, human: p.human ? 1 : 0, pi: p.pi, role: p.role || '', skill: p.skill ?? .8, eng: 1 + .07 * (u[0] - 1), grip: 1 + .06 * (u[1] - 1), bal: 1 + .13 * (u[2] - 1), th: p.th, s: R0 + A1 * .4, v: 4.6, a: 0, sl: 0, tip: 0, tv: 0, st: 0, stT: 0, pot: 0, back: 0, bo: 0, josh: .12, money: 0, falls: 0, down: 0, ghost: 0, turn: 0, grabT: 0, grabCd: 0, shock: 0, last: [], pad: p.pad || null, n: { notes: 0, perfect: 0, five: 0, laps: 0, high: 0, peak: 0, bank2: 0, bank3: 0, bank4: 0, bank5: 0, asks: 0, close: 0, car: 0, hold: 0, cuts: 0, mult: 1, clean: 1, stunts: 0 }, in: { steer: 0, gas: 0, brake: 0, stunt: 0, grab: 0 }, L: .95, W: .42, p: {} }; prof(r.s, r.p); return r }
  car(c, th) { const r = { kind: 'car', id: ID++, name: c.name || 'Chacha', role: 'car', human: 0, th, y0: c.y || 5, amp: c.amp ?? .9, w: c.w || .42, ph: th, v: 4, v0: c.v || 12.6, s: sOf(1.6), a: 0, L: 1.75, W: .82, st: 0, tip: 0, bo: 0, p: {}, money: 0, note: null, noteT: c.note ? 7 : 1e9, noteE: c.note || 0, turn: 0, n: {} }; prof(r.s, r.p); return r }
  say(e, ...a) { const f = this.on[e]; f && f(...a) }
  mult(r) { return 1 + Math.min(4, Math.floor(r.josh * 4.999)) }
  get vg() { return Math.sqrt(G * R / .85) }
  earn(r, v, why) { const k = Math.round(v * this.mult(r) * r.take); r.money += k; if (this.dark && k) r.n.darkM = (r.n.darkM || 0) + k; this.say('money', r, k, why); return k }
  // value of a goal's counter for a rider
  val(r, g) { return g.c === 'money' ? r.money : g.c === 'lead' ? (r.money > Math.max(0, ...this.r.filter(q => q !== r && q.role === 'rival').map(q => q.money)) ? 1 : 0) : g.c === 'clean' ? (r.falls ? 0 : 1) : r.n[g.c] || 0 }
  step(dt) {
    this.t += dt; if (this.state === 'count') { const c = Math.ceil(this.cd - .2); this.cd -= dt; const d = Math.ceil(this.cd - .2); if (d !== c && d > 0 && d < 4) this.say('count', d); if (this.cd <= .2) { this.state = 'go'; this.say('go') } for (const r of this.r) this.roll(r, dt, true); return }
    if (this.state === 'go' && this.time) { this.time -= dt; if (this.time <= 0) { this.time = 0; this.end('time') } }
    if (this.state === 'over') { for (const r of this.r) { if (r.human && !r.down) { this.wind(r, dt) } } }
    this.level += dt; this.spawn(dt); for (const r of this.r) { if (r.kind === 'car') this.drive(r, dt); else { if (!r.human) this.think(r, dt); this.ride(r, dt) } } this.meet(dt);
  }
  wind(r) { const I = r.in; I.stunt = I.grab = I.brake = 0; I.gas = r.v < 14 ? 1 : 0; I.steer = cl((5.2 - r.p.y) * .8 - r.a * 2, -1, 1) }   // lap of honour
  end(why) { if (this.state !== 'go') return; this.state = 'over'; for (const r of this.me) if (r.st) this.bank(r); this.say('end', why) }
  roll(r, dt) { r.v = damp(r.v, 4.6, 2, dt); r.th += r.v / r.p.r * dt }

  // ---------------------------------------------------------------- one machine, one moment
  ride(r, dt) {
    const I = r.in, P = r.p; if (r.ghost > 0) r.ghost -= dt; if (r.shock > 0) r.shock -= dt; if (r.grabCd > 0) r.grabCd -= dt;
    if (r.down) { this.fallen(r, dt); return }
    // eyes: too many g for too long
    const g = r.v * r.v / P.r / G * Math.sin(P.a); r.g = g; r.bo = cl(r.bo + (g > HOT ? (g - HOT) * .62 : -.42) * dt, 0, 1); if (r.bo >= 1 && !r.faint) { r.faint = 1.3; if (r.st) this.drop(r, 'dark'); this.say('faint', r) } if (r.faint > 0) { r.faint -= dt; if (r.faint <= 0) r.faint = 0 }
    // hands
    if (r.grabT > 0) { r.grabT -= dt; this.reach(r); if (r.grabT <= 0 && !r.got) { r.grabCd = .38; this.say('whiff', r); if (r.st > 1) r.tv += (RND() < .5 ? -1 : 1) * .8 } }
    if (I.grab) { I.grab = 0; if (r.grabCd <= 0 && r.grabT <= 0 && P.a > 1 && r.back <= 0) { r.grabT = .34; r.got = null; this.say('grab', r); this.reach(r) } }
    if (I.stunt && !r.lock) { if (!r.st && r.back <= 0 && P.a > 1.45 && !r.faint) { if (r.v > this.vg * 1.06) { r.st = 1; r.stT = 0; r.pot = 0; r.tip = (RND() < .5 ? -1 : 1) * .06; r.tv = 0; r.wind = 0; this.say('stunt', r, 1) } else { r.lock = 1; this.say('slow', r) } } } else if (!I.stunt) { r.lock = 0; if (r.st) this.bank(r) }
    if (r.back > 0) r.back -= dt;
    let steer = cl(I.steer, -1, 1) * (r.faint ? .25 : 1); const gas = r.st > 1 || r.faint ? 0 : r.st ? I.gas * .75 : I.gas;
    if (r.st) this.show(r, dt, steer); else { r.tv += (-r.tip * 60 - r.tv * 9) * dt; r.tip += r.tv * dt }
    // speed
    const slip = this.slick(r); let acc = gas * 6.4 * r.eng * (1 - (r.v / 21.5) ** 3) - (.5 + .0031 * r.v * r.v) - (I.brake ? 7 : 0) - (r.st ? COST[r.st] : 0); acc -= G * Math.sin(r.a) * Math.sin(P.a) * .34; r.v = Math.max(r.human && P.a < .5 ? 2.5 : 1.5, r.v + acc * dt); r.acc = acc;
    // line: the bar points the wheel up or down the wall
    const lift = P.a < 1.5 && r.v > 7 && gas ? .22 * (1 - P.a / 1.7) + .05 : 0; let want = r.st ? r.tip * .10 : Math.sign(steer) * Math.abs(steer) ** 1.25 * .34 + lift * (steer < -.2 ? 0 : 1); if (r.shock > 0) want += Math.sin(this.t * 31) * .05; r.turn = damp(r.turn, steer, 12, dt); r.a = damp(r.a, want, r.st ? 3 : 8.5, dt);
    // grip against weight
    const mu = .85 * r.grip * slip, N = r.v * r.v / P.r * Math.sin(P.a) + G * Math.cos(P.a), miss = G * Math.sin(P.a) - mu * N; r.hold = mu * N / Math.max(.1, G * Math.sin(P.a)); if (miss > 0) { r.sl += miss * .85 * dt; if (!r.slid && r.sl > .5) { r.slid = 1; this.say('slide', r) } } else { r.sl = damp(r.sl, 0, 7, dt); if (r.sl < .1) r.slid = 0 }
    r.s += (r.v * Math.sin(r.a) - r.sl) * dt; const th0 = r.th; r.th += r.v * Math.cos(r.a) / P.r * dt; if (r.s < 3.6) { r.s = 3.6; r.a = Math.max(0, r.a) } prof(r.s, P); const y = P.y;
    // the safety cable
    if (y > CABLE - .12) { r.s = sOf(CABLE - .16); r.a = -.24; if (!(r.ghost > 0)) { r.v -= 2.6; r.ghost = .7; r.shock = .6; r.josh *= .75; this.say('cable', r); if (r.st > 1) this.drop(r, 'cable') } }
    // laps, and the show time above the white line
    if (P.a > 1.5 && r.s > SW) { r.up = 1; if (y > 5) { r.arc = (r.arc || 0) + r.th - th0; if (r.arc > TAU) { r.arc -= TAU; r.n.laps++; this.say('lap', r) } } else r.arc = Math.max(0, (r.arc || 0) - (r.th - th0) * .5) } else r.arc = 0;
    if (y > r.n.high) r.n.high = y; r.josh = cl(r.josh - (.014 + .010 * r.josh) * dt, 0, 1); const m = this.mult(r); if (m > r.n.mult) { r.n.mult = m } if (m !== r.mm) { if (r.mm && m > r.mm) this.say('josh', r, m); r.mm = m }
    this.boards(r); if (this.L.endless && r.human && this.state === 'go' && this.level > 8) { r.josh = cl(r.josh - .006 * Math.min(4, this.level / 45) * dt, 0, 1) }
  }
  // showing off: the bike is a broom on a fingertip, and the bar is your finger
  show(r, dt, steer) {
    r.stT += dt; const mx = this.L.max || 5; if (r.st < Math.min(5, mx) && r.stT > AT[r.st + 1]) { r.st++; r.tv += (RND() < .5 ? -1 : 1) * (.25 + .07 * r.st); this.say('stunt', r, r.st) }
    const w = WOB[r.st] / r.bal * (1 - .09 * this.ease), P = r.p; r.wind = damp(r.wind || 0, (RND() - .5) * 6.5, 2.2, dt); const slow = Math.max(0, 1.18 - r.v / this.vg) * 4; r.tv += (r.tip * w * 1.15 + r.wind * (.25 + .16 * r.st) * (1 + slow) + steer * (3.0 + .72 * r.st) - r.tv * (.95 + this.assist)) * dt; r.tip += r.tv * dt;
    r.pot += RATE[r.st] * (.7 + .75 * cl((P.y - Y3) / 5.4, 0, 1)) * dt * (1 + .25 * Math.max(0, 1 - Math.abs(r.tip) * 2.5)); if (Math.abs(r.tip) > 1) this.drop(r, 'tip'); else if (r.v < this.vg * .93) this.drop(r, 'slow');
  }
  bank(r) {
    const k = r.st, T = r.stT; r.st = 0; r.back = .28; if (T < .3) return; let v = r.pot; const old = r.last.filter(x => x === k).length; if (k > 1) { if (old > 1) v *= .6; r.last.push(k); if (r.last.length > 3) r.last.shift() }
    r.n.stunts++; r.n.peak = Math.max(r.n.peak, k); for (let i = 2; i <= k; i++) r.n['bank' + i]++; let hit = 0; const A = this.ask; if (A && k === A.k && r.human) { hit = 1; v += A.val; r.n.asks++; this.ask = null; this.askT = 8 } r.josh = cl(r.josh + .025 + .045 * k + hit * .12 - (old > 1 ? .04 * k : 0), 0, 1); const m = this.earn(r, v, 'stunt'); this.say('bank', r, k, m, { stale: old > 1 && k > 1, hit });
  }
  drop(r, why) { const k = r.st; r.st = 0; r.pot = 0; r.back = .5; if ((k >= 3 && why !== 'dark') || why === 'gap' || why === 'crash') return this.fall(r, why); r.tip = cl(r.tip, -.8, .8); r.v = Math.max(5, r.v - 1.6); r.shock = .7; r.josh *= .7; this.say('wobble', r, why) }
  fall(r, why) { if (r.down || r.ghost > 0 && why !== 'tip' && why !== 'slow') return; r.st = 0; r.pot = 0; r.down = .001; r.vy = 0; r.falls++; r.josh *= .4; r.n.clean = 0; r.bo = 0; r.faint = 0; r.spin = (RND() < .5 ? -1 : 1); this.say('fall', r, why) }
  // bike and rider skid down the wood into the straw, then get up again
  fallen(r, dt) {
    r.down += dt; const P = r.p; if (P.a > .3) r.vy = Math.min(8, r.vy + G * Math.sin(P.a) * .7 * dt); else r.vy = damp(r.vy, 0, 5, dt); r.s = Math.max(4.4, r.s - r.vy * dt); r.v = damp(r.v, 0, P.a > .8 ? .5 : 2.6, dt); r.th += r.v / Math.max(3, P.r) * dt; r.a = damp(r.a, 0, 4, dt); prof(r.s, P);
    if (r.human && this.L.hearts && r.falls >= this.L.hearts && r.down > 1.7 && this.state === 'go' && this.me.length === 1) { this.end('hearts'); return }
    if (r.down > 2.7 && this.state !== 'over') { r.down = 0; r.s = R0 + A1 * .5; r.v = 6.5; r.a = 0; r.sl = 0; r.tip = r.tv = 0; r.ghost = 2.2; r.shock = 0; prof(r.s, P); this.say('again', r) }
  }

  // ---------------------------------------------------------------- notes held out over the rim
  reach(r) {
    if (r.got) return; let best = null, bd = 9; for (const n of this.notes) { if (n.gone) continue; const d = wrap(n.th - r.th) * (R - 1), h = n.y - r.p.y; if (Math.abs(d) < .85 && h < 1.0 && h > -.8 && Math.abs(d) < bd) { best = n; bd = Math.abs(d) } }
    if (!best) for (const c of this.r) if (c.note && c !== r) { const d = wrap(c.th - r.th) * R - .1, h = c.p.y - r.p.y; if (Math.abs(d) < 1.7 && Math.abs(h) < 2.5) { best = c.note; best.car = c } }
    if (!best) return; const h = Math.abs(best.y - .1 - r.p.y), per = !best.car && h < .34; best.gone = 1; r.got = best; r.grabCd = .2; r.n.notes++; if (per) r.n.perfect++; if (best.v === 3) r.n.five++; if (best.car) { r.n.car++; best.car.note = null; best.car.noteT = 5 } r.josh = cl(r.josh + .035 + .012 * best.v + (per ? .02 : 0), 0, 1); const m = this.earn(r, VAL[best.v] * (per ? 1.5 : 1) * (r.st ? 2 : 1), 'note'); this.say('note', r, best, m, { per, st: r.st });
  }
  // is a note about to come into reach? (lights up the GRAB button)
  near(r) { return !r.down && r.grabCd <= 0 && (this.notes.some(n => { const d = wrap(n.th - r.th) * (R - 1), h = n.y - r.p.y; return !n.gone && d > -.6 && d < 1.3 + r.v * .10 && h < 1 && h > -.8 }) || this.r.some(c => c.note && Math.abs(wrap(c.th - r.th)) * R < 1.7 && Math.abs(c.p.y - r.p.y) < 2.5)) }
  spawn(dt) {
    const L = this.L; this.nT -= dt; for (const n of this.notes) { n.t += dt; if (n.t > n.life && !n.gone) { n.gone = 2; this.say('left', n) } if (n.gone) n.gt = (n.gt || 0) + dt } this.notes = this.notes.filter(n => !n.gone || n.gt < .5);
    const wantN = (L.notes ?? 3) + (this.me.length > 2 ? 2 : this.me.length > 1 ? 1 : 0); if (this.nT <= 0 && this.notes.filter(n => !n.gone).length < wantN && this.state !== 'over') { this.nT = .5 + RND() * .9; for (let k = 0; k < 12; k++) { const th = RND() * TAU; if (this.notes.some(n => Math.abs(wrap(n.th - th)) < .75) || this.me.some(r => Math.abs(wrap(th - r.th - .3)) < .6)) continue; const u = RND(), hi = L.hi ?? .5, y = 3.9 + (7.85 - 3.9) * cl(u * .62 + hi * RND() * .75, 0, 1); this.notes.push({ id: ID++, th, y, v: valOf(y), t: 0, life: (L.life || 13) + RND() * 5 }); this.say('hang', this.notes[this.notes.length - 1]); break } }
    for (const c of this.r) if (c.noteE) { if (c.note) { c.note.y = c.p.y; c.note.th = c.th } else { c.noteT -= dt; if (c.noteT <= 0) { c.note = { id: ID++, v: c.noteE - 1 + (RND() < .3 ? 1 : 0), y: c.p.y, th: c.th, t: 0 }; c.note.v = Math.min(3, c.note.v); this.say('window', c) } } }
    // bad boards
    const H = L.haz; if (H) { this.hT -= dt; for (const h of this.haz) { h.t += dt; if (h.t > h.life) h.off = 1 } this.haz = this.haz.filter(h => !h.off || h.t < h.life + .6); if (this.hT <= 0 && this.haz.filter(h => !h.off).length < H.n) { this.hT = 1.4 + RND() * 2; const k = H.k[Math.floor(RND() * H.k.length)], th = RND() * TAU, y = 3.6 + RND() * 3.9; if (!this.haz.some(h => Math.abs(wrap(h.th - th)) < .7) && !this.me.some(r => { const d = wrap(th - r.th); return d > -.2 && d < 2.2 })) { this.haz.push({ id: ID++, k, th, y, w: k === 'gap' ? .05 : k === 'oil' ? .20 : .08, h: k === 'gap' ? .85 : k === 'oil' ? .75 : .6, t: 0, life: 12 + RND() * 8, off: 0 }); this.say('bad', this.haz[this.haz.length - 1]) } } }
    if (L.ask && this.state === 'go') { if (this.ask) { this.ask.t -= dt; if (this.ask.t <= 0) { this.ask = null; this.askT = 4; this.say('askOff') } } else { this.askT -= dt; if (this.askT <= 0) { const m = Math.min(5, L.max || 5), k = 2 + Math.floor(RND() * (m - 1)); this.ask = { k, t: 15, T: 15, val: 35 * k }; this.say('ask', this.ask) } } }
    if (L.dark && this.state === 'go') { if (this.dark > 0) { this.dark -= dt; if (this.dark <= 0) { this.dark = 0; this.cutT = L.dark; for (const r of this.me) if (!r.fellDark) r.n.cuts++; this.say('light') } } else { this.cutT -= dt; if (this.cutT <= 0) { this.dark = L.cut || 5.5; for (const r of this.me) r.fellDark = r.p.a < 1.4 || r.down ? 1 : 0; this.say('cut') } } if (this.dark) for (const r of this.me) if (r.down || r.p.a < 1.2) r.fellDark = 1 }
  }
  slick(r) { let k = 1; r.oil = 0; for (const h of this.haz) if (h.k === 'oil' && !h.off && h.t > .5 && Math.abs(wrap(h.th - r.th)) < h.w && Math.abs(h.y - r.p.y) < h.h) { k = .42; r.oil = 1 } return k }
  boards(r) { for (const h of this.haz) { if (h.k === 'oil') { if (r.oil && r.human && h.hit !== r.id && Math.abs(wrap(h.th - r.th)) < h.w && Math.abs(h.y - r.p.y) < h.h) { h.hit = r.id; r.v -= .8; r.sl += 1.6; if (r.st) r.tv += (RND() < .5 ? -1 : 1) * 1.6; this.say('oil', r) } continue } if (h.off || h.t < .8 || r.ghost > 0) continue; const d = wrap(h.th - r.th), was = h['d' + r.id]; h['d' + r.id] = d; if (was > 0 && d <= 0 && was < .5 && Math.abs(h.y - r.p.y) < h.h + .12) { if (h.k === 'gap') { if (r.human || RND() < .3) { this.fall(r, 'gap'); r.v *= .8 } } else { r.shock = .5; r.v -= .7; r.tv += (RND() < .5 ? -1 : 1) * (r.st ? 1.5 : .8); this.say('bump', r) } } else if (was > 0 && d <= 0 && h.k === 'gap' && r.human && Math.abs(h.y - r.p.y) < h.h + .75) this.closeCall(r, 'gap') } }
  closeCall(r, what) { r.n.close++; r.josh = cl(r.josh + .05, 0, 1); const m = this.earn(r, 20, 'close'); this.say('close', r, what, m) }

  // ---------------------------------------------------------------- the others on the wall
  drive(c, dt) { const t = this.t, k = cl((t - 5) / 6, 0, 1), y = 1.6 + (c.y0 + c.amp * Math.sin(t * c.w + c.ph) - 1.6) * k, s = sOf(y), s0 = c.s; c.v = damp(c.v, c.v0 * (.45 + .55 * k), 1.2, dt); c.s = damp(c.s, s, 1.6, dt); c.a = Math.atan2((c.s - s0) / Math.max(dt, 1e-4), c.v); c.turn = c.a * 3; prof(c.s, c.p); c.th += c.v / c.p.r * dt }
  meet(dt) {
    const Q = this.r; for (let i = 0; i < Q.length; i++) for (let j = i + 1; j < Q.length; j++) {
      const a = Q[i], b = Q[j]; if (a.down || b.down || a.p.a < 1 || b.p.a < 1) continue; const d = wrap(b.th - a.th) * R, dy = b.s - a.s, l = a.L + b.L, w = a.W + b.W, key = 'm' + b.id, was = a[key]; a[key] = d; const h = a.human ? a : b.human ? b : null;
      if (h && was != null && was * d < 0 && Math.abs(d) < 2 && Math.abs(dy) >= w * .92 && Math.abs(dy) < w + .95 && !(h.near > this.t)) { h.near = this.t + 1.5; this.closeCall(h, h === a ? b : a) }
      if (Math.abs(d) < l && Math.abs(dy) < w) {
        const px = l - Math.abs(d), py = w - Math.abs(dy), ma = a.kind === 'car' ? 0 : b.kind === 'car' ? 1 : .5, mb = 1 - ma, sd = Math.sign(d) || 1, sy = Math.sign(dy) || 1; if (py < px * .8) { a.s -= sy * py * ma; b.s += sy * py * mb } else { a.th -= sd * px / R * ma * .5; b.th += sd * px / R * mb * .5; const v = (a.v - b.v) * sd; if (v > 0) { if (a.kind !== 'car') a.v -= v * (ma + .1); if (b.kind !== 'car') b.v += v * mb * .6 } }
        for (const q of [a, b]) if (q.kind !== 'car' && !(q.ghost > 0) && !(q.bmp > this.t)) { q.bmp = this.t + .8; q.shock = .5; q.v = Math.max(5, q.v - .7); q.tv += (RND() < .5 ? -1 : 1) * 1.1; this.say('knock', q, q === a ? b : a); if (q.st > 1) this.drop(q, 'crash') } }
    }
    // hand in hand with Shabnam
    const p = Q.find(q => q.role === 'partner'), r = this.me[0]; if (p && r) { const d = wrap(p.th - r.th) * R, dy = p.s - r.s, near = !r.down && !p.down && Math.abs(d) < 1.6 && dy > .75 && dy < 2.3 && r.p.a > 1.4; r.can = near; const go = near && r.in.hold && !r.st; if (go) { if (!r.hand) { r.hand = 1; this.say('hands', r, p) } r.n.hold += dt; r.josh = cl(r.josh + .05 * dt, 0, 1); r.handM = (r.handM || 0) + dt; if (r.handM > .5) { r.handM -= .5; this.earn(r, 14, 'hand') } p.s = damp(p.s, r.s + 1.12, 2, dt); p.th += cl(-d, -1, 1) / R * 2.5 * dt } else if (r.hand) { r.hand = 0; this.say('apart', r, p) } }
  }
  // a rider run by the computer. skill 0..1
  think(r, dt) {
    const I = r.in, P = r.p, k = r.skill; if (r.down) return; r.tk = (r.tk || 0) - dt; if (r.role === 'partner' && this.me[0]) { const m = this.me[0], d = wrap(m.th - r.th) * R; I.gas = r.v < cl(m.v + d * .45, 10.6, 17.6) ? 1 : 0; I.steer = cl((cl(m.p.y + 1.45, 4.4, 7.4) - P.y) * .8 - r.a * 2.6, -.8, .8); I.stunt = 0; return }
    const near = this.ahead(r); I.gas = r.v < 16.4 + k ? 1 : 0; I.brake = 0;
    if (!r.st) {
      if (r.tk <= 0) { r.tk = 1.2 + RND() * 1.6; const N = this.notes.filter(n => !n.gone).sort((a, b) => ((wrap(a.th - r.th) + TAU) % TAU) - ((wrap(b.th - r.th) + TAU) % TAU)); r.nt = RND() < .35 + .5 * k ? N[0] : null; r.yT = 5.1 + RND() * 2; r.go = RND() < .45 + .4 * k; r.pk = 1 + Math.ceil(RND() * (1.2 + 3.4 * k)) }
      let y = r.nt && !r.nt.gone ? r.nt.y - .1 : r.yT || 5.6; if (near) y = near.y > P.y ? near.y - near.h - .7 : near.y + near.h + .7; I.steer = cl((cl(y, 3.2, 7.7) - P.y) * .85 - r.a * 2.9, -1, 1); if (r.nt && !r.nt.gone && Math.abs(wrap(r.nt.th - r.th)) * R < .5 && Math.abs(y - P.y) < .8 && RND() < .10 + k * .3) I.grab = 1;
      I.stunt = r.go && r.v > 15.2 && P.y > 4.4 && P.y < 7.5 && !near && Math.abs(r.a) < .12 && !(r.bo > .5) && !r.nt ? 1 : 0;
    } else { r.see = damp(r.see || 0, r.tip, 5 + 14 * k, dt); I.steer = cl(-(r.see * 2.4 + r.tv * (.35 + .55 * k)) + (RND() - .5) * (1 - k) * 1.8, -1, 1); if (r.st >= Math.min(r.pk, this.L.max || 5) && r.stT > AT[r.st] + .5 || r.v < this.vg * 1.05 || Math.abs(r.tip) > .45 + .3 * k || near) { I.stunt = 0; r.go = 0; r.tk = .6 } }
  }
  ahead(r) { let b = null; for (const h of this.haz) { const d = (wrap(h.th - r.th) + TAU) % TAU; if (!h.off && d < 1.1 && Math.abs(h.y - r.p.y) < h.h + .6) b = { y: h.y, h: h.h } } for (const c of this.r) if (c !== r && !c.down) { const d = wrap(c.th - r.th); if (d > 0 && d < .75 && c.v < r.v + .5 && Math.abs(c.p.y - r.p.y) < c.W + r.W + .5) b = { y: c.p.y, h: c.W + r.W } } return b }
}
