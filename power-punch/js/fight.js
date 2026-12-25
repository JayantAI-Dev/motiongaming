// The bout. Your state, the opponent's plan, who hits whom, stamina, power, knockdowns, rounds. No drawing here: the
// boxers are told what to do and the screen is told what happened through on.*
import { clamp as cl, sweat } from './fighter.js?v=1';
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
export const KIND = { j: 'jab', c: 'cross', h: 'hook', u: 'upper', s: 'smash' };
export const isStraight = t => t === 'jab' || t === 'cross' || t === 'smash';
const MY = { jab: [3.0, 5], cross: [5.0, 7.5], hook: [5.6, 8.5], upper: [7.0, 11] };      // damage, stamina
const SEE = { jab: .22, cross: .22, hook: .24, upper: .26, smash: .34 };                 // reach: which part of a guard stops what
const STOPS = { closed: { jab: 1, cross: 1, hook: 0, upper: 0 }, wide: { jab: 0, cross: 0, hook: 1, upper: 0 }, low: { jab: 0, cross: 0, hook: 0, upper: 1 } };

export class Fight {
  // cfg: {ai, st, place, rounds, secs, mission, ease, endless}
  constructor(foe, me, on, cfg) {
    this.f = foe; this.me = me; this.on = on; this.cfg = cfg; this.ai = cfg.ai; this.st = cfg.st || 1; this.t = 0; this.round = 1; this.clock = cfg.secs; this.state = 'intro'; this.wait = 1.6;
    this.pl = { hp: 100, stam: 100, power: 0, x: 0, duck: 0, lunge: 0, back: 0, block: 0, fall: 0, tired: 0, kick: 0, full: false }; this.hp = this.max = cfg.ai.hp; this.ups = cfg.ai.ups; this.fdowns = 0; this.downs = 0; this.want = { slip: 0, duck: 0, block: 0 }; this.def = null; this.pun = null; this.queue = []; this.combo = 0; this.lastHit = -9; this.rest = -9; this.slow = 1; this.stop = 0;
    this.S = { thrown: 0, landed: 0, best: 0, slip: 0, duck: 0, parry: 0, hook: 0, counter: 0, power: 0, taunt: 0, dealt: 0, taken: 0, bycombo: 0, stopped: 0 }; this.plan = { k: 'guard', t: 0, d: 1.2 }; this.guardK = pick(this.ai.guards); foe.gk = this.guardK; foe.bounce = cfg.bo ?? .5; foe.fidget = true; foe.free(0); foe.tired = 0; me.act = null; this.gapT = 1.4; this.same = 0; this.hist = []; this.mis = cfg.mission ? { ...cfg.mission, v: 0, done: false } : null; sweat.value = .15; this.aimJit = 0;
  }
  get live() { return this.state === 'fight' }
  // ---------------------------------------------------------------- what the player does
  punch(type, q, sp = .6) {   // q +1 left hand, -1 right. sp 0..1 how fast it was thrown
    if (this.state === 'down') { this.getUp(sp); return false } if (!this.live) return false; const now = this.t; if (this.pun && this.pun.t < this.pun.tot - .07) { if (this.queue.length < 1) this.queue.push([type, q, sp, now]); return false } if (this.pl.hurt > .18) return false;
    const [dmg, cost] = MY[type], P = this.pl; const weak = P.stam < cost ? .45 : 1; P.stam = Math.max(0, P.stam - cost * (.8 + .2 * sp)); this.rest = now; const w = type === 'upper' ? .075 : type === 'hook' ? .065 : .035, s = type === 'upper' ? .10 : type === 'hook' ? .10 : .075; this.pun = { type, q, t: 0, hit: w + s, tot: w + s + (weak < 1 ? .36 : type === 'jab' ? .15 : .21), dmg: dmg * weak * (.8 + .35 * sp), done: false, sp }; this.me.do('punch', { type, q, w, s, f: .045, r: .20, cut: .03 }); this.S.thrown++; this.on.throw(type, q); if (this.def && this.def.k !== 'block') this.def.end = true; return true;
  }
  slip(d, hold) { if (!this.live || this.pl.hurt > .25) return; if (this.def && this.def.k === 'slip' && this.def.d === d && !this.def.end) { this.def.hold = hold; return } if (this.t - (this.lastDef || -9) < .16) return; this.lastDef = this.t; this.def = { k: 'slip', d, t: 0, hold, dur: .46 }; this.on.move('slip') }
  duck(hold) { if (!this.live || this.pl.hurt > .25) return; if (this.def && this.def.k === 'duck' && !this.def.end) { this.def.hold = hold; return } if (this.t - (this.lastDef || -9) < .16) return; this.lastDef = this.t; this.def = { k: 'duck', d: 0, t: 0, hold, dur: .50 }; this.on.move('duck') }
  release(k) { if (this.def && (!k || this.def.k === k)) this.def.hold = false }
  block(v) { if (v && !this.want.block) { this.blockT = this.t } this.want.block = v ? 1 : 0 }
  getUp(sp) { const D = this.dn; if (!D || D.t < .8) return; D.n += .75 + .5 * sp; this.pl.kick = (this.pl.kick || 0) + .6 * (Math.random() < .5 ? 1 : -1); this.on.rise(cl(D.n / D.need, 0, 1)); if (D.n >= D.need) { this.state = 'rising'; this.wait = .9; this.pl.hp = Math.max(38, 62 - this.downs * 9); this.pl.stam = 100; this.on.up() } }

  // ---------------------------------------------------------------- the opponent
  say(kind, o) { this.plan = { k: kind, t: 0, ...o } }
  attack(set) {
    const A = this.ai, seq = []; for (let i = 0; i < set.length; i++) { let c = set[i], fake = false; if (c === '.') { fake = true; seq.push({ type: pick(['jab', 'hook']), fake: true, big: false }); continue } const big = c !== c.toLowerCase(); seq.push({ type: KIND[c.toLowerCase()], big }) } this.seq = seq; this.nextPunch(true);
  }
  nextPunch(first) {
    const A = this.ai, p = this.seq.shift(); if (!p) return; const e = this.cfg.ease || 0, f = this.f, lead = this.st, q = p.type === 'jab' ? lead : p.type === 'cross' || p.type === 'smash' ? -lead : (this.lastQ = first ? (Math.random() < .5 ? 1 : -1) : -(this.lastQ || 1)), wind = (first ? A.wind : A.wind * .62) * (p.big ? 1.28 : 1) * (p.type === 'jab' ? .82 : 1) * (1 + e * .35) * rnd(.94, 1.08); const s = p.big ? .15 : p.type === 'jab' ? .10 : .125; const kind = p.type === 'hook' && p.big ? 'hay' : p.type;
    this.cur = { ...p, kind, q, w: wind, s, done: false }; f.do('punch', { type: kind, q, w: wind, s, f: .06, r: p.type === 'jab' ? .24 : .32, power: p.big, cut: first ? .14 : .08, amp: 1 }); this.say('attack', { d: wind + s }); this.on.wind(this.cur);
  }
  openUp(d, why) { this.say('open', { d: d * (1 + (this.cfg.ease || 0) * .3), why }); this.f.setGuard('drop', .16); this.f.crouch = .03; this.on.open(d) }
  reguard(avoid) { const g = this.ai.guards.filter(k => k !== this.guardK); let k = pick(g.length ? g : this.ai.guards); if (avoid) { const c = ['closed', 'wide', 'low'].filter(z => STOPS[z][avoid]); if (c.length && Math.random() < .8) k = pick(c) } this.guardK = k; this.f.setGuard(k, .2); this.f.crouch = 0; this.same = 0 }

  think(dt) {
    const p = this.plan, A = this.ai, f = this.f; p.t += dt; if (p.k === 'guard') {
      this.gapT -= dt * (this.hp < this.max * .3 ? 1.2 : 1); if (this.gapT <= 0) { if (A.taunt && Math.random() < .28 * A.taunt) { const d = rnd(1.0, 1.6); f.do('taunt', { d, v: A.taunt === 2 ? 2 : pick([1, 3]) }); this.say('taunt', { d }); this.gapT = rnd(.3, .8); this.on.taunt(); return } this.attack(pick(A.sets)); return }
      if (p.t > (p.d || 2)) { p.t = 0; p.d = rnd(1.4, 3); this.reguard() }
      // circle a little
      this.cx = this.cx || 0; if (Math.random() < dt * .7) this.cx = rnd(-.16, .16);
    } else if (p.k === 'attack') {
      const c = this.cur; if (c.fake) { if (f.act && f.act.kind === 'punch' && p.t > c.w * .86) { f.free(.12); if (this.seq.length) this.nextPunch(); else this.toGuard() } return }
      if (!c.done && p.t >= c.w + c.s) { c.done = true; this.land(c) } if (this.plan !== p) return; if (p.t > c.w + c.s + (this.seq.length ? .16 : .30)) { if (this.seq.length) this.nextPunch(); else if (c.missed) this.openUp(A.open * (c.big ? 1.25 : 1), 'miss'); else this.toGuard() }
    } else if (p.k === 'open' || p.k === 'taunt' || p.k === 'stun' || p.k === 'dodge' || p.k === 'hitlock') { if (p.t > p.d) { if (p.k === 'dodge' && p.counter) { this.attack(pick(['c', 'h', 'c'])); return } this.toGuard() } }
  }
  toGuard() { const f = this.f; f.crouch = 0; if (f.act && f.act.kind === 'stun') f.free(.2); this.say('guard', { d: rnd(1.4, 2.8) }); this.reguard(); this.gapT = rnd(...this.ai.gap) * (1 + (this.cfg.ease || 0) * .3) * (this.round > 1 ? .92 : 1) }

  // their punch arrives
  land(c) {
    const P = this.pl, d = this.def, t = c.type, up = d && !d.end && d.t > .05, slip = up && d.k === 'slip' && Math.abs(P.x) > .10, duck = up && d.k === 'duck' && P.duck > .35, blk = this.want.block && P.block > .4, dm = this.ai.dmg * (c.big ? 1.45 : 1) * (t === 'jab' ? .7 : t === 'cross' ? 1 : t === 'smash' ? 1.35 : 1.05) * (1 - (this.cfg.ease || 0) * .4), sx = c.q;
    const miss = k => { c.missed = true; this.f.act && (this.f.act.miss = true); this.S[k]++; this.mission(k); this.gain(13); this.on.evade(k, c) };
    if (slip && (isStraight(t) || t === 'upper')) return miss('slip'); if (duck && (isStraight(t) || t === 'hook')) return miss('duck');
    if (blk) { const late = this.t - this.blockT; if (!c.big && late < .24) { c.missed = true; this.S.parry++; this.mission('parry'); this.gain(16); this.f.jolt(1.2); this.f.hit('jab', 0, .5); P.kick += .2 * sx; this.on.parry(c); this.seq = []; this.openUp(this.ai.open * .9, 'parry'); return } const g = c.big ? .55 : t === 'upper' ? .30 : .12; P.hp -= dm * g; P.stam = Math.max(0, P.stam - (c.big ? 26 : 8)); this.S.taken += dm * g; this.me.jolt && this.me.jolt(c.big ? 1.6 : 1); P.back = c.big ? .7 : .3; this.on.blocked(c, c.big); if (P.hp <= 0) this.floor(c); return }
    const k = t === 'upper' && duck ? 1.4 : 1; P.hp -= dm * k; this.S.taken += dm * k; P.hurt = c.big ? .42 : .26; P.back = c.big ? 1 : .6; P.kick += sx * (c.big ? 2 : 1.2); P.power = Math.max(0, P.power - 8); P.full = P.power >= 100; this.combo = 0; this.pun = null; this.queue.length = 0; this.def = null; this.on.hurt(c, dm * k, duck ? 'You ducked into it' : ''); if (P.hp <= 0) this.floor(c);
  }
  gain(n) { const P = this.pl; if (P.full) return; P.power = Math.min(100, P.power + n); if (P.power >= 100) { P.full = true; this.on.full() } }
  mission(k, n = 1) { const m = this.mis; if (!m || m.done || m.k !== k) return; if (k === 'combo') m.v = Math.max(m.v, n); else m.v += n; if (m.v >= m.n) { m.v = m.n; m.done = true; this.on.mission(m) } else this.on.progress(m) }
  floor(c) { const P = this.pl; P.hp = 0; this.downs++; this.state = 'down'; this.dn = { t: 0, n: 0, need: 9 + this.downs * 5, c: 0 }; this.def = null; this.pun = null; this.want.block = 0; this.f.free(.2); this.f.setGuard('low'); this.on.down(this.downs) }

  // your punch arrives
  strike(p) {
    const k = this.plan.k, f = this.f, t = p.type, A = this.ai, sx = isStraight(t) ? p.q * -.12 : p.q; let dm = p.dmg, clean = true, tag = ''; const open = k === 'open' || k === 'stun', winding = k === 'attack' && !this.cur.done;
    if (/down|over/.test(k)) return; if (k === 'dodge') { this.combo = 0; this.on.air(); return }
    if (k === 'guard' || k === 'hitlock') {
      const lazy = this.t - this.lastHit > .7; if (k === 'guard' && A.dodge && Math.random() < A.dodge * (lazy ? 1 : .35) * (1 - (this.cfg.ease || 0))) { const how = t === 'hook' ? 'duck' : t === 'upper' ? 'lean' : 'slip'; f.do(how, { q: Math.random() < .5 ? 1 : -1, d: .42 }); this.say('dodge', { d: .40, counter: A.counter && Math.random() < A.counter }); this.combo = 0; this.on.air(); return }
      if (STOPS[this.guardK][t]) { f.jolt(1); this.pl.stam = Math.max(0, this.pl.stam - 3); this.combo = 0; this.S.stopped++; this.same++; this.on.stopped(t, this.guardK, this.same); if (Math.random() < .25) this.gapT = Math.min(this.gapT, .35); return }
    }
    if (open) { dm *= 1.45; tag = 'counter'; this.S.counter++; this.mission('counter') } else if (k === 'taunt') { dm *= 1.6; tag = 'taunt'; this.S.taunt++; this.mission('taunt') } else if (winding) { dm *= 1.2; tag = 'stop' }
    this.combo = this.t - this.lastHit < 1.1 ? this.combo + 1 : 1; this.lastHit = this.t; dm *= 1 + Math.min(.5, .08 * (this.combo - 1)); const pw = this.pl.full && t !== 'jab'; if (pw) { dm = dm * 1.6 + this.max * .13; this.pl.full = false; this.pl.power = 0; this.S.power++; this.mission('power') } else this.gain(tag ? 7 : 4.5); this.S.landed++; this.S.dealt += dm; this.S.best = Math.max(this.S.best, this.combo); this.mission('combo', this.combo); if (t === 'hook') { this.S.hook++; this.mission('hook') }
    this.hp -= dm; const big = cl(dm / 8, .45, 1.5); f.hit(t, sx, pw ? 1.7 : big); this.on.land(p, { dm, pw, tag, combo: this.combo, big });
    if (this.hp <= 0) return this.drop(p, pw); if (pw) { this.seq = []; f.do('stun', {}); this.say('stun', { d: 1.7 }); return } if (tag === 'stop' && (t !== 'jab' || Math.random() < .35)) { this.seq = []; f.free(.12); this.openUp(.55, 'stop'); return } if (k === 'taunt') { f.free(.1); this.openUp(.9, 'taunt'); return }
    if (k === 'guard' || k === 'hitlock') { this.hist.push(t); if (this.hist.length > 4) this.hist.shift(); if (Math.random() < A.react * (.5 + .25 * this.combo)) { this.reguard(t); this.gapT = Math.min(this.gapT, rnd(.25, .9)) } } else if (open && this.combo > 5) { this.toGuard(); this.gapT = .5 }
  }
  drop(p, pw) { this.hp = 0; this.fdowns++; const stay = this.fdowns > this.ups; this.f.crouch = 0; this.f.do('down', { q: p.q > 0 ? 1 : -1, cut: .06 }); this.say('down', { stay }); this.state = 'count'; this.cnt = { t: 0, c: 0, stay, till: 5 + Math.floor(Math.random() * 3) }; this.slow = .28; this.slowT = .75; this.on.floored(stay, pw) }
  over(win, how) { if (this.state === 'over') return; this.state = 'over'; this.how = how; this.f.fidget = false; this.on.end(win, how) }

  // ---------------------------------------------------------------- time
  update(real) {
    let dt = real; if (this.stop > 0) { this.stop -= real; dt *= .06 } else if (this.slowT > 0) { this.slowT -= real; dt *= this.slow } this.dt = dt; const P = this.pl, st = this.state; this.t += dt;
    if (st === 'intro' || st === 'go') { this.wait -= dt; if (this.wait <= 0) { this.state = 'fight'; this.on.bell(this.round) } }
    if (st === 'fight') {
      this.clock -= dt; if (this.pun) { const p = this.pun; p.t += dt; if (!p.done && p.t >= p.hit) { p.done = true; this.strike(p) } if (this.pun === p && p.t >= p.tot) this.pun = null } if (!this.pun && this.queue.length) { const q = this.queue.shift(); if (this.t - q[3] < .35) this.punch(q[0], q[1], q[2]) }
      if (this.state === 'fight') this.think(dt); if (this.clock <= 0 && this.state === 'fight') { if (this.plan.k === 'attack' && !this.cur.done && this.clock > -1) { } else this.bellEnd() }
    }
    if (st === 'count') { const c = this.cnt; c.t += dt; const n = Math.floor((c.t - 1.1) / .8); if (n > c.c && n <= 10) { c.c = n; this.on.count(n, false); if (!c.stay && n === c.till) { this.f.do('rise', { cut: .1 }); c.up = c.t } if (n === 10) this.over(true, 'ko') } if (c.up && c.t > c.up + 2.2) { this.hp = this.max * (this.fdowns === 1 ? .52 : .36); this.state = 'go'; this.wait = .5; this.say('guard', { d: 2 }); this.reguard(); this.gapT = 1.1; this.on.again() } }
    if (st === 'down') { const D = this.dn; D.t += dt; const n = Math.floor((D.t - .9) / .95); if (n > D.c && n <= 10) { D.c = n; this.on.count(n, true); if (n === 10) this.over(false, 'ko') } } if (st === 'rising') { this.wait -= dt; if (this.wait <= 0) { this.state = 'fight'; this.toGuard(); this.gapT = 1.3 } }
    // your body
    const D = this.def; let tx = 0, td = 0; if (D) { D.t += dt; const on = !D.end && (D.hold ? D.t < 1.6 : D.t < D.dur); if (on) { if (D.k === 'slip') tx = D.d * .40; else td = 1 } else if (D.t > D.dur * .4) this.def = null } const ez = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k)); P.x = ez(P.x, tx, 17); P.duck = ez(P.duck, td, td ? 17 : 11); P.block = ez(P.block, this.want.block, 28); P.lunge = ez(P.lunge, this.pun && this.pun.t < this.pun.hit + .06 ? 1 : 0, 20); P.back = ez(P.back, 0, 7); P.kick = ez(P.kick, 0, 7); P.fall = ez(P.fall, st === 'down' || (st === 'over' && this.downs && P.hp <= 0) ? 1 : 0, st === 'down' ? 6 : 4); P.hurt = Math.max(0, (P.hurt || 0) - dt);
    if (this.t - this.rest > .55) P.stam = Math.min(100, P.stam + dt * (this.want.block ? 16 : 30)); else P.stam = Math.min(100, P.stam + dt * 7); if (st !== 'fight') P.stam = Math.min(100, P.stam + dt * 20); P.tired = ez(P.tired, P.stam < 14 ? 1 : 0, 4); if (this.combo && this.t - this.lastHit > 1.1) { this.combo = 0; this.on.combo0() }
    const f = this.f; f.tired = cl(1 - this.hp / this.max - .45, 0, .5); sweat.value = Math.min(1, .15 + this.t / 130); f.x += ((this.live ? this.cx || 0 : 0) - f.x) * (1 - Math.exp(-dt * 1.6)); return dt;
  }
  bellEnd() { this.seq = []; this.want.block = 0; this.def = null; this.pun = null; this.f.free(.2); this.f.setGuard('low'); this.f.crouch = 0; if (this.round >= this.cfg.rounds) { const a = this.S.dealt, b = this.S.taken * (this.max / 100); this.over(a + this.fdowns * 25 >= b + this.downs * 25, 'points') } else { this.state = 'break'; this.on.rest(this.round) } }
  nextRound() { this.round++; this.clock = this.cfg.secs; this.pl.hp = Math.min(100, this.pl.hp + 25); this.pl.stam = 100; this.hp = Math.min(this.max, this.hp + this.max * .08); this.state = 'go'; this.wait = 1.3; this.say('guard', { d: 2 }); this.gapT = 1.6; this.on.round(this.round) }
}

// a stand-in player for the demo and for tuning. skill 0..1
export function botPlay(F, skill, dt) {
  if (F.state === 'down') { if (Math.random() < dt * (2.4 + 3 * skill)) F.punch('jab', 1); return } if (!F.live) return; const B = F.bot = F.bot || { t: 0, seen: null }; B.t -= dt; const p = F.plan, c = F.cur;
  if (p.k === 'attack' && !c.fake && !c.done) { if (B.seen !== c) { B.seen = c; B.ok = Math.random() < .35 + .62 * skill; B.at = c.w + c.s - rnd(.13, .22) } if (p.t > B.at && !B.did) { B.did = true; if (B.ok) { if (c.type === 'hook') F.duck(false); else if (c.type === 'upper' || Math.random() < .7) F.slip(Math.random() < .5 ? 1 : -1, false); else { F.block(1); B.rel = .3 } } } return } B.did = false; if (B.rel > 0) { B.rel -= dt; if (B.rel <= 0) F.block(0) } if (B.t > 0) return; const go = p.k === 'open' || p.k === 'stun' || p.k === 'taunt'; if (F.pl.stam < 25 && !go) { B.t = .5; return }
  const good = { closed: ['hook', 'upper'], wide: ['jab', 'cross', 'upper'], low: ['jab', 'cross', 'hook'] }[F.guardK], ty = go || Math.random() < .3 + .65 * skill ? (go ? pick(['cross', 'hook', 'upper', 'jab']) : pick(good)) : pick(['jab', 'cross', 'hook', 'upper']); B.q = -(B.q || 1); F.punch(ty, ty === 'jab' ? 1 : ty === 'cross' ? -1 : B.q, .4 + .4 * skill); B.t = go ? rnd(.20, .34) : rnd(.4, 1.1) * (1.4 - .5 * skill);
}
