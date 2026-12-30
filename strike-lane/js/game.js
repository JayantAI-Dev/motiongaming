// One game of bowling: whose turn it is, the throw, what the pins did, and the score. Screens and sounds listen through `on`.
import { Throw, rack, HEAD, R, HW, DT, PIN } from './physics.js?v=1';
import { sums, total, best, done, fresh, isSplit } from './score.js?v=1';
import { WHO } from './levels.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), gauss = r => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return (s - 3) / .7071 };
export const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };

// where a throw reaches the head pin if nothing is in the way: the ball on the oil, without the pins
export function reach({ x, v, ang, hook }, lane) {
  const L = { oil: 12, slick: .035, grip: .2, tilt: 0, ...lane }; let z = -.15, vx = v * ang, vz = -v, wx = -v / R * .35, wz = hook * 3.4 / R; const dt = 1 / 120;
  for (let i = 0; i < 900 && z > HEAD + .15; i++) { const sx = vx + wz * R, sz = vz - wx * R, s = Math.sqrt(sx * sx + sz * sz), t = cl((-z - L.oil) / 1.6, 0, 1), mu = L.slick + (L.grip - L.slick) * t; if (s > 1e-4) { const j = Math.min(mu * 9.81 * dt, s * 2 / 7), ix = -sx / s * j, iz = -sz / s * j; vx += ix; vz += iz; wz += ix * 2.5 / R; wx -= iz * 2.5 / R } vx += (L.tilt || 0) * dt; if (vz > -2.2) vz -= 1.6 * dt; x += vx * dt; z += vz * dt } return x;
}
// the angle that brings this throw to `target` at the pins
export function aimFor(shot, target, lane) { let a = -.12, b = .12; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; reach({ ...shot, ang: m }, lane) < target ? a = m : b = m } return (a + b) / 2 }
// what to hit: the pocket on a full rack; otherwise the front pin, a little towards its neighbours, or thin on a split
export function targetFor(pins, side = 1) { const up = pins.filter(Boolean); if (up.length === 10) return .072 * side; if (!up.length) return 0; const f = up.reduce((a, b) => b.z > a.z + .01 ? b : a), rest = up.filter(p => p !== f && Math.abs(p.x - f.x) < .47); let off = 0; if (rest.length) { const m = rest.reduce((s, p) => s + p.x, 0) / rest.length - f.x; off = isSplit(pins) ? (rest.every(p => Math.abs(p.z - f.z) < .06) ? m / 2 : -Math.sign(m) * (Math.abs(m) > .4 ? .14 : .055)) : cl(m * .45, -.08, .08) } return cl(f.x + off, -HW + .06, HW - .06) }

export class Game {
  // cfg: { kind, n, players: [{ name, who, by: 'me' | 'ai' | 'net', ball, sig }], lane, bumpers, level bits, seed }
  constructor(cfg, on) { this.cfg = cfg; this.on = on; this.lane = cfg.lane; this.rand = mulberry(cfg.seed ?? (Math.random() * 1e9 | 0)); this.players = cfg.players.map(p => ({ ...p, frames: Array.from({ length: cfg.kind === 'match' ? cfg.n : cfg.kind === 'hearts' ? 99 : 1 }, () => []), hearts: cfg.hearts || 0, stat: { st: 0, sp: 0, row: 0, rowNow: 0, gutter: 0, balls: 0, curve: 0, first8: 0, split: 0, corner: 0 } })); this.turn = 0; this.frame = 0; this.phase = 'idle'; this.pts = 0; this.cleared = 0; this.li = 0; this.left = cfg.s || 0; this.slow = 1; this.over = false; this.x = 0; this.acc = 0 }
  get p() { return this.players[this.turn] } get f() { return this.p.frames[this.frame] }
  start() { this.newRack(); this.ready() }
  newRack() { this.pins = this.cfg.kind === 'leaves' ? rack(this.cfg.leaves[this.li]) : rack() }
  ready() { this.phase = 'aim'; this.t = 0; this.shot = null; this.x = this.p.by === 'ai' ? WHO[this.p.who].from : this.p.lx ?? 0; this.aim = 0; this.on.ready(this) }
  // the ball leaves the hand. shot: { x, v, ang, hook }
  release(shot) { if (this.phase !== 'aim' && this.phase !== 'swing') return; const b = this.p.ball || {}; const s = this.shot = { x: +cl(shot.x, -HW + .11, HW - .11).toFixed(4), v: +cl(shot.v * (shot.done ? 1 : b.v || 1), 4.2, 10.8).toFixed(3), ang: +cl(shot.ang, -.13, .13).toFixed(5), hook: +cl(shot.hook * (shot.done ? 1 : b.hook || 1), -1.5, 1.5).toFixed(3), mass: b.mass || 6.4, done: true }; if (this.p.by === 'me') this.p.lx = this.x; if (this.th) this.th.free(); this.th = new Throw(this.pins, this.lane, this.cfg.bumpers); this.th.release(s); this.phase = 'roll'; this.acc = 0; this.p.stat.balls++; this.on.release(this, s) }
  // a rival's throw: aims well, misses by about `sig` metres
  think() { const p = this.p, w = WHO[p.who], full = this.pins.filter(Boolean).length === 10, hk = full ? w.hook : w.hook * .35, x = full ? w.from : cl(-targetFor(this.pins) * .3, -.3, .3), v = w.v + gauss(this.rand) * .15, s = { x, v, hook: hk, ang: 0 }; const miss = gauss(this.rand) * p.sig * (full ? 1 : .72); s.ang = aimFor({ ...s, v: v, hook: hk }, targetFor(this.pins) + miss, this.lane); this.x = x; return { ...s, done: true } }
  update(dt) {
    this.t += dt; if (this.cfg.kind === 'clock' && !this.over && (this.phase === 'aim' || this.phase === 'swing' || this.phase === 'roll')) { const a = Math.ceil(this.left); this.left = Math.max(0, this.left - dt); if (Math.ceil(this.left) !== a) this.on.tick(this); if (this.left <= 0 && this.phase !== 'roll') return this.finish() }
    if (this.phase === 'roll') { this.acc += dt * this.slow; let n = 0; while (this.acc >= DT && n++ < 24) { this.acc -= DT; this.th.step(); if (this.th.over) { this.settle(); break } } if (n >= 24) this.acc = 0; const e = this.th.drain(); if (e.length) this.on.hits(this, e) }
  }
  // finish the throw at once (skipping a rival's turn)
  skip() { if (this.phase !== 'roll') return; while (!this.th.over) this.th.step(); this.th.drain(); this.settle() }
  settle() {
    const th = this.th, had = this.pins.filter(Boolean).length, left = (this.on.result && this.on.result(this)) || th.left(), down = had - left.filter(Boolean).length, p = this.p, s = p.stat, k = this.cfg.kind; this.phase = 'done'; const wasSplit = isSplit(this.pins), full = had === 10, corner = [6, 9].some(i => this.pins[i] && !left[i]); if (th.inGutter && down === 0) s.gutter++; if (corner && !full) s.corner++;
    const r = this.res = { down, left, full, strike: full && down === 10, spare: !full && down === had && k !== 'leaves', clear: down === had, gutter: th.inGutter && down === 0, split: false, wasSplit, hook: this.shot.hook }; if (full && down >= 8) s.first8++; if (r.strike) { s.st++; if (Math.abs(this.shot.hook) > .25) s.curve++; s.row = Math.max(s.row, ++s.rowNow) } if (r.spare) s.sp++; if (r.strike) s.sp++; if (wasSplit && r.clear) s.split++; if (full && !r.strike) s.rowNow = 0; r.split = full && isSplit(left);
    if (k === 'match') { this.f.push(down); r.done = done(this.f, this.frame === this.cfg.n - 1); if (r.spare === false && full === false) r.open = true } else if (k === 'leaves') { this.f.push(r.clear ? 1 : 0); if (r.clear) this.cleared++; r.done = true } else if (k === 'clock') { this.f.push(down); this.pts += down + (r.strike ? 10 : r.spare ? 5 : 0); r.done = r.clear || !full } else { this.p.frames[this.frame].push(down); r.done = true }
    r.keep = k === 'match' ? (r.done || fresh(this.f) ? null : left) : k === 'clock' && !r.done ? left : null; r.last = k === 'match' && r.done && this.frame === this.cfg.n - 1 && this.turn === this.players.length - 1;
    this.on.settled(this, r);
  }
  // after the cheering: who and what comes next. Returns the pins the machine should keep (null = new rack)
  next() {
    const r = this.res, k = this.cfg.kind, P = this.players; let keep = null;
    if (k === 'match') { if (!r.done) { keep = fresh(this.f) ? null : r.left } else { this.turn++; if (this.turn >= P.length) { this.turn = 0; this.frame++ } if (this.frame >= this.cfg.n) return this.finish() } if (this.decided()) return this.finish() }
    else if (k === 'leaves') { this.li++; if (this.li >= this.cfg.leaves.length) return this.finish() } else if (k === 'clock') { if (this.left <= 0) return this.finish(); if (!r.done) keep = r.left }
    else { this.turn++; if (this.turn >= P.length) { this.turn = 0; const a = P[0].frames[this.frame][0], b = P[1].frames[this.frame][0]; if (a !== b) { const lo = a < b ? P[0] : P[1]; lo.hearts--; this.on.heart(this, lo) } this.frame++; if (P.some(p => p.hearts <= 0)) return this.finish() } }
    if (keep) this.pins = keep; else this.newRack(); this.phase = 'machine'; return { keep };
  }
  // the player can no longer be caught, or can no longer win, once only the rival still has balls to throw
  decided() { if (this.players.length !== 2 || this.frame < this.cfg.n - 1 || this.turn !== 1) return false; const [a, b] = this.players; if (b.by !== 'ai') return false; return total(b.frames) > total(a.frames) && done(a.frames[this.cfg.n - 1], true) }
  score(i = 0) { return total(this.players[i].frames) } sheet(i) { return sums(this.players[i].frames) } top(i) { return best(this.players[i].frames) }
  finish() { this.over = true; this.phase = 'over'; this.on.end(this); return null }
  free() { if (this.th) { this.th.free(); this.th = null } }
}
