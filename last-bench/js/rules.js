// The rules of Last Bench, with no screen and no camera in them, so they can be tested on their own.
//   Same number = out. Otherwise the batter scores the number shown.
//   Batter shows a fist = steals the bowler's number. The guarded number scores only 1.
//   Once an innings each side may use both hands: two numbers, two chances to score, or two chances to match.
import { CFG } from './config.js?v=2';

export const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } };
export const SIGNS = [0, 1, 2, 3, 4, 5, 6];

// bat: [n] or [n, m]; bowls: [{id, n:[..]}]; guard: number or null
export function resolve(bat, bowls, guard = null) {
  const by = bowls.filter(b => b.n.some(n => bat.includes(n))).map(b => b.id);
  if (by.length) return { out: true, by, runs: 0, stolen: false, guarded: false };
  const top = Math.max(...bowls.flatMap(b => b.n)); let runs = 0, stolen = false, guarded = false;
  for (const h of bat) { if (h === 0) { runs += top; stolen = top > 0 } else if (h === guard) { runs += CFG.guardPays; guarded = h > CFG.guardPays } else runs += h }
  return { out: false, by: [], runs, stolen, guarded };
}

// order: player ids in batting order. Everyone who is not batting bowls. Two players: a chase. More: most points wins.
export class Match {
  constructor({ order, overs = 2, wkts = 2, target = null, guards = true, twos = true, innings = null }) {
    Object.assign(this, { order, overs, wkts, guards, twos, fixedTarget: target }); this.party = order.length > 2;
    this.nInn = innings || order.length; this.inn = []; this.points = Object.fromEntries(order.map(o => [o, 0])); this.log = []; this.start();
  }
  start() { const bat = this.order[this.inn.length]; this.I = { bat, runs: 0, wk: 0, balls: 0, guard: null, two: Object.fromEntries(this.order.map(o => [o, this.twos])), log: [] }; this.inn.push(this.I); return this.I }
  get i() { return this.inn.length - 1 }
  get bowlers() { return this.order.filter(o => o !== this.I.bat) }
  get target() { if (this.party) return null; if (this.fixedTarget != null && this.nInn === 1) return this.fixedTarget; return this.i === 1 ? this.inn[0].runs + 1 : null }
  get ballsLeft() { return this.overs * CFG.ballMs - this.I.balls }
  get wantsGuard() { return this.guards && !this.party && this.I.balls % CFG.ballMs === 0 && this.I.guardOver !== Math.floor(this.I.balls / CFG.ballMs) }
  setGuard(n) { this.I.guard = n; this.I.guardOver = Math.floor(this.I.balls / CFG.ballMs) }
  // what a player may really show: a second hand only counts while it is still unused
  legal(id, n) { const a = n.slice(0, this.I.two[id] ? 2 : 1); return a.length === 2 && a[0] === a[1] ? [a[0]] : a }
  ball(throws) {
    const I = this.I, t = {}; for (const id of this.order) { t[id] = this.legal(id, throws[id]); if (t[id].length === 2) I.two[id] = false }
    const bowls = this.bowlers.map(id => ({ id, n: t[id] })), r = resolve(t[I.bat], bowls, I.guard);
    I.balls++; I.runs += r.runs; if (r.out) { I.wk++; for (const b of r.by) this.points[b] += CFG.partyWicket } this.points[I.bat] += r.runs;
    Object.assign(r, { t, bat: I.bat, inn: this.i, n: I.balls, score: I.runs, wk: I.wk, guard: I.guard, over: I.balls % CFG.ballMs === 0 }); I.log.push(r); this.log.push(r);
    r.innEnd = I.wk >= this.wkts || I.balls >= this.overs * CFG.ballMs || (this.target != null && I.runs >= this.target);
    r.end = r.innEnd && this.inn.length >= this.nInn; return r;
  }
  result() {
    if (this.party) { const b = Math.max(...Object.values(this.points)), w = this.order.filter(o => this.points[o] === b); return { win: w.length === 1 ? w[0] : null, tied: w.length > 1 ? w : [] } }
    const T = this.nInn === 1 ? this.fixedTarget : this.inn[0].runs + 1, L = this.inn[this.inn.length - 1], other = this.order.find(o => o !== L.bat);
    if (L.runs >= T) return { win: L.bat, by: this.wkts - L.wk, how: 'wickets', left: this.ballsLeft }; if (L.runs === T - 1 && this.nInn === 2) return { win: null, tied: this.order }; return { win: other, by: T - 1 - L.runs, how: 'runs' };
  }
}

// ---------------------------------------------------------------- how a rival thinks
// A habit gets what anyone at the desk could know and returns {n, say, look, whistle}. x = {role, mine: own earlier numbers,
// yours: the other player's numbers, score, ball, rng, last: last result}
const pick = (r, a) => a[Math.floor(r() * a.length)];
const PI = [3, 1, 4, 1, 5, 2, 6, 5, 3, 5, 3, 2, 3, 4, 6, 2, 6, 4, 3, 3, 2, 5, 0, 2]; // the digits of pi with 7, 8 and 9 left out
const L = a => a[a.length - 1];
export const HABITS = {
  ladder: { text: 'Goes up one each time: 1, 2, 3, 4, 5, 6, then starts again', f: x => ({ n: x.mine.length ? L(x.mine) % 6 + 1 : 1 }) },
  copy: { text: 'Copies the number you showed one ball earlier', f: x => ({ n: x.yours.length ? L(x.yours) : pick(x.rng, [2, 3]) }) },
  parity: { text: 'Only even numbers when batting, only odd numbers when bowling', f: x => ({ n: x.role === 'bat' ? pick(x.rng, [2, 4, 6]) : pick(x.rng, [1, 3, 5]) }) },
  greedy: { text: 'Always the biggest number that still pays: 6, or 5 when 6 is guarded', f: x => ({ n: x.since < 1 ? pick(x.rng, [1, 2]) : x.guard === 6 ? 5 : 6 }) },
  bill: { text: 'Shows the last digit of the score, and a fist when that digit is above 6', f: x => { const d = x.score % 10; return { n: d > 6 ? 0 : d } } },
  liar: { text: 'Says the number out loud. True on the first three balls of an over, a lie after that', f: x => { const n = 1 + Math.floor(x.rng() * 6), t = x.ball % 6 < 3; return { n, say: t ? n : (n + 1 + Math.floor(x.rng() * 4)) % 6 + 1 } } },
  pi: { text: 'Shows the digits of pi, 3 1 4 1 5, and skips anything above 6', f: x => ({ n: PI[x.mine.length % PI.length] }) },
  mirror: { text: 'Shows 6 minus the number you showed last', f: x => ({ n: x.yours.length ? 6 - L(x.yours) : 3 }) },
  eyes: { text: 'Looks up before a big number (4, 5, 6) and down before a small one', f: x => { const b = x.rng() < .5; return { n: b ? pick(x.rng, [4, 5, 6]) : pick(x.rng, [1, 2, 3]), look: b ? 1 : -1 } } },
  whistle: { text: 'One whistle means 1 or 2, two mean 3 or 4, three mean 5 or 6', f: x => { const w = 1 + Math.floor(x.rng() * 3); return { n: w * 2 - Math.floor(x.rng() * 2), whistle: w } } },
  favourite: { text: 'Shows the number you have used most in this match', f: x => { const c = Array(7).fill(0); x.yours.forEach((n, i) => c[n] += 1 + i * .01); const m = Math.max(...c); return { n: m ? c.indexOf(m) : pick(x.rng, SIGNS) } } },
  reader: { text: 'Has no habit of his own. He watches yours', f: x => ({ n: read(x) }) },
};
// the principal: weighs what you tend to show after your last one or two numbers, then answers it
function read(x) {
  const y = x.yours, w = Array(7).fill(.5); y.forEach((n, i) => { const k = .9 ** (y.length - 1 - i); w[n] += k * .6; if (i && y[i - 1] === L(y)) w[n] += 2.2 * k; if (i > 1 && y[i - 1] === L(y) && y[i - 2] === y[y.length - 2]) w[n] += 2.5 * k });
  const s = w.reduce((a, b) => a + b), p = w.map(v => v / s);
  if (x.role === 'bowl') { const v = p.map((q, n) => q * (n ? n + 5 : 8)); return roll(x.rng, v.map(q => q ** 2.2)) }        // go where you are likely to be, more so for big numbers
  const exp = p.reduce((a, q, n) => a + q * n, 0), v = p.map((q, n) => Math.max(.01, (1 - q) * (n || exp) - q * 7)); return roll(x.rng, v.map(q => q ** 1.6));
}
function roll(r, w) { let t = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { t -= w[i]; if (t <= 0) return i } return w.length - 1 }

export class Mind {
  // steady: how often the habit is followed, 0..1. Otherwise any number.
  constructor(habit, steady, rng = Math.random) { Object.assign(this, { habit, steady, rng, mine: [], yours: [], since: 9, plan: null }) }
  // decided before the count starts, so a rival can never peek
  think(m, me, you) {
    const I = m.I, role = I.bat === me ? 'bat' : 'bowl', x = { role, mine: this.mine, yours: this.yours, score: I.runs, ball: I.balls, rng: this.rng, since: this.since, guard: I.guard }, h = HABITS[this.habit], p = h.f(x);
    if (this.rng() > this.steady) { p.n = Math.floor(this.rng() * 7); if (p.look) p.look = p.n > 3 ? 1 : -1; if (p.whistle) p.whistle = Math.max(1, Math.ceil(p.n / 2)) }
    p.hands = [p.n]; if (I.two[me] && this.habit !== 'ladder' && I.balls > 2 && this.rng() < (role === 'bat' ? .10 : .12)) { let b = Math.floor(this.rng() * 7); if (b !== p.n) p.hands.push(b) }
    return this.plan = p;
  }
  guard(m, me) { const c = Array(7).fill(0); this.yours.forEach(n => c[n]++); const o = [6, 5, 4]; const best = o.reduce((a, n) => c[n] * n > c[a] * a ? n : a, this.rng() < .6 ? 6 : 5); return best }
  saw(r, me, you) { this.mine.push(r.t[me][0]); this.yours.push(r.t[you][0]); const bad = r.bat === me ? r.out : r.runs >= 4; this.since = bad ? 0 : this.since + 1 }
}

// ---------------------------------------------------------------- what the match says about a player's own hands
export function report(seq) {
  const out = []; if (seq.length < 5) return out; const c = Array(7).fill(0); seq.forEach(n => c[n]++); const top = c.indexOf(Math.max(...c)), miss = SIGNS.filter(n => !c[n]), name = n => n ? String(n) : 'fist';
  if (c[top] / seq.length >= .28) out.push({ k: 'most', n: top, text: `Loves ${top || 'the fist'}: ${c[top]} of ${seq.length} balls` });
  let rep = 0; for (let i = 1; i < seq.length; i++) rep += seq[i] === seq[i - 1]; if (rep === 0 && seq.length > 6) out.push({ k: 'norep', text: 'Never showed the same number twice in a row' }); else if (rep / (seq.length - 1) > .3) out.push({ k: 'rep', text: `Repeated the last number ${rep} times` });
  let up = 0; for (let i = 1; i < seq.length; i++) up += seq[i] === seq[i - 1] + 1; if (up / (seq.length - 1) > .3) out.push({ k: 'up', text: `Went one higher ${up} times` });
  const f = {}; for (let i = 1; i < seq.length; i++) { const k = seq[i - 1]; (f[k] = f[k] || []).push(seq[i]) } let b = null; for (const k in f) for (const n of SIGNS) { const m = f[k].filter(v => v === n).length; if (m >= 3 && m / f[k].length >= .6 && (!b || m > b.m)) b = { k, n, m, of: f[k].length } } if (b) out.push({ k: 'after', text: `After a ${name(+b.k)} came a ${name(b.n)}: ${b.m} of ${b.of} times` });
  if (miss.length && miss.length <= 3 && seq.length > 8) out.push({ k: 'miss', text: `Never showed a ${miss.map(name).join(' or ')}` }); if (!out.length) out.push({ k: 'none', text: 'No habit found. Very hard to read' }); return out.slice(0, 3);
}
