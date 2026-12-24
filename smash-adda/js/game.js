// The match: rules, the player's shots, the rival's brain, missions. No DOM in here; it talks through `on` callbacks.
import * as THREE from 'three';
import { TW, TL, TH, NET, R, ball as mkBall, copyBall, step, fly, aim, aimServe, plan, bounce } from './physics.js?v=1';
import { damp } from './person.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a), sg = v => v < 0 ? -1 : 1;
const tv = new THREE.Vector3();
export const HITZ = 1.60;
const SWEET = .045, LOCK = .30;                    // touch: seconds either side of the ball for a perfect hit, and how long a swipe at air costs
const START = .25, UP = .03, MAXUP = .60;      // extra speed on the serve, added by every hit in the rally, and the most it reaches

// what a flick does. s = speed of the paddle across the view (m/s), vx right, vy up. y = height of the ball
export function readShot(vx, vy, y, ez = 0, P = {}) {
  const s = Math.hypot(vx, vy), p = cl((s - .9) / 6.2, 0, 1), o = { s, p, v: [vx, vy], kind: 'block', top: 0, back: 0, side: 0, tx: 0, tz: -.95, T: .60, over: 0 };
  if (s < .9) { o.tx = cl(vx * .25, -.3, .3); return o }
  const flat = Math.abs(vx) > Math.abs(vy) * 1.7, k = Math.min(1, s / 2.4);
  o.tx = .64 * cl(vx / Math.max(1.1, Math.abs(vy)) * .95, -1, 1) * k;
  if (flat) { o.kind = 'side'; o.side = sg(vx) * lerp(.5, 1, p); o.top = .25; o.T = lerp(.56, .36, p); o.tx = sg(vx) * lerp(.22, .5, p); o.tz = -lerp(.9, 1.1, p) }
  else if (vy < 0) { o.kind = p < .22 && vy > -2.4 ? 'drop' : 'chop'; o.back = lerp(.45, 1, p); o.T = o.kind === 'drop' ? .60 : lerp(.66, .52, p); o.tz = o.kind === 'drop' ? -.38 : -lerp(.95, 1.15, p) }
  else {
    const high = y > TH + .34; if (high && p > .5) { o.kind = 'smash'; o.top = .3; o.T = lerp(.26, .19, p); o.tz = -lerp(.9, 1.1, p) } else { o.kind = 'top'; o.top = lerp(.35, 1, p) * (1 + (P.spin || 0)); o.T = lerp(.54, .30, p); o.tz = -lerp(.92, 1.16, p) }
    const max = .52 + cl(y - TH - .10, 0, .5) * 1.7 + (P.power || 0) + ez; o.over = Math.max(0, p - max);
  }
  return o;
}
const spinVec = (o, dir, b) => { b.wx = dir * (o.top * 330 - o.back * 260); b.wy = -(o.side || 0) * 230 * 1; b.wz = (o.side || 0) * dir * 60 };

export class Match {
  constructor({ rival, pad, world, on }) {
    this.on = on; this.rival = rival; this.pad = pad; this.world = world; this.b = mkBall(); this.ballOn = false; this.state = 'idle'; this.t = 0; this.ts = .65; this.slow = 1; this.hold = 0; this.trail = []; this.padX = .3; this.padY = 1.0; this.padZ = HITZ; this.vis = { x: .3, y: 1, z: HITZ + .05 }; this.input = { x: .3, y: 1, vx: 0, vy: 0, mode: 'direct' }; this.auto = false; this.spinCol = 'none'; this.swingA = 0;
  }
  start(o) {   // {to, ai, ease, mission, paddle, remote, serveFirst}
    Object.assign(this, { to: o.to, ai: o.ai, ease: o.ease || 0, mission: o.mission || null, P: o.paddle || {}, remote: o.remote || null, me: 0, them: 0, first: o.first == null ? (Math.random() < .5) : o.first, josh: 0, streak: 0, rally: 0, stats: { hits: 0, perfect: 0, best: 0, smash: 0, top: 0, side: 0, saves: 0, topwin: 0, josh: 0, lead: 0, streak: 0, winners: 0 }, over: false, done: false, ts0: o.ai ? o.ai.time : .68, pointN: 0 });
    this.mx = 0; this.rx = 0; this.rz = -2.0; this.rival.x = 0; this.rival.z = -2.0; this.next();
  }
  get myServe() { const n = this.me + this.them, d = this.me >= this.to - 1 && this.them >= this.to - 1; return (d ? n % 2 : (n >> 1) % 2) === 0 ? this.first : !this.first }
  // each rally starts quick and gets quicker with every hit (both screens count the same hits, so online stays in step)
  get heat() { return Math.min(MAXUP, START + Math.max(0, this.rally - 1) * UP) }
  next() {
    this.rally = 0; this.ts = this.ts0 * (1 + this.heat); this.lateT = 0; this.lock = 0; this.offX = 0; this.ballOn = true; this.plan = null; this.rplan = null; this.trail.length = 0; this.last = 0; this.nb = 0; this.serve = true; this.spinCol = 'none'; this.bij = false; this.hold = 0; this.slow = 1; this.sw = null; this.opSmash = false; this.high = false; this.ok = true;
    this.state = this.myServe ? 'serve' : 'rserve'; this.st = 0; this.kindMe = null; this.rx = 0; this.rz = -2.0; this.on.serve && this.on.serve(this.myServe); if (this.late) { const d = this.late; this.late = null; if (!this.myServe) this.remoteHit(d) }
  }
  get missionVal() { const m = this.mission, s = this.stats; return !m ? 0 : m.k === 'rally' ? Math.max(s.best, this.rally) : s[m.k] }
  bump(k, n = 1) { this.stats[k] += n; this.check() }
  check() { const m = this.mission; if (m && !m.done && this.missionVal >= m.n) { m.done = true; this.on.mission && this.on.mission(m) } }

  // ---- every frame. dt = real seconds
  update(dt) {
    this.t += dt; this.st += dt; const I = this.input; if (this.state === 'idle') { this.moveRival(dt); return }
    // paddle follows the input, and leans in to the ball when it is close
    let tx = I.x, ty = I.y, tz = HITZ + .06; const pl = this.plan, b = this.b;
    // a phone paddle that tells us how it leans (I.lean) moves the player; nothing else does
    const led = I.mode === 'swing' && !this.auto && I.lean != null; if (led) this.ax = lerp(this.ax ?? .3, I.lean, 1 - Math.exp(-dt * 16));
    if (this.auto) this.autoPlay(dt); if (this.auto || I.mode === 'swing') { tx = this.ax ?? .3; ty = 1.02 }
    if (I.mode === 'swing' && !led && !pl && this.swingA < .2) this.ax = lerp(this.ax ?? .3, .28, 1 - Math.exp(-dt * 3));
    if (pl && led) { const left = pl.t / this.ts; tz = pl.z + .05; if (this.sw) { tx = pl.x; ty = pl.y } else ty = lerp(ty, pl.y, cl(.8 - left * 1.2, 0, .6)) }
    else if (pl) { const left = pl.t / this.ts, d = pl.x - tx, reach = this.reach() + .10; tz = pl.z + .05; ty = lerp(ty, pl.y, cl(1.25 - left * 1.2, .3, .96)); if (Math.abs(d) < reach) tx += d * cl(1 - left * 2.6, 0, 1) * .92; if (I.mode === 'swing') { const s = 1 - Math.exp(-dt * 7); this.ax = lerp(this.ax ?? .3, pl.x, s); tx = this.ax } }
    else tx += (this.offX || 0) * this.swingA;      // follow through where the ball was before going back to your hand
    const f = 1 - Math.exp(-dt * (this.swingA > 0 ? 40 : 26)); const v = this.vis; v.x = lerp(v.x, tx, f); v.y = lerp(v.y, cl(ty, TH + .06, 1.55), f); v.z = lerp(v.z, tz, 1 - Math.exp(-dt * 14)); this.swingA = Math.max(0, this.swingA - dt * 3.4); this.padX = tx;
    if (this.state === 'serve') this.playerServe(dt); else if (this.state === 'toss') this.tossing(dt); else if (this.state === 'rserve') this.rivalServe(dt); else if (this.state === 'rally' || this.state === 'point') this.rallyStep(dt);
    if (this.state === 'point' && this.st > (this.done ? 2.2 : 1.7)) { if (this.done) { if (!this.over) { this.over = true; this.state = 'idle'; this.ballOn = false; this.on.end && this.on.end(this.me > this.them) } } else this.next() }
    this.moveRival(dt); this.trailStep(dt);
  }
  leanReach() { return .40 + this.ease * .45 + (this.P.sweet || 0) * .3 }
  reach() { return .27 + this.ease * .25 + (this.P.sweet || 0) * .3 + (this.input.mode === 'swing' ? 2 : 0) }

  // ---- serving
  playerServe(dt) {
    const b = this.b, v = this.vis, I = this.input; b.x = v.x - .16; b.y = v.y + .02 + Math.sin(this.t * 3) * .008; b.z = v.z - .10; b.vx = b.vy = b.vz = 0; if (this.st < .45) return;
    let go = null; if (this.auto && this.st > .9) go = [rnd(-1.5, 1.5), rnd(1.5, 3)]; if (this.sw) { go = [this.sw.side * 4, this.sw.up * 4 * (.5 + this.sw.p)]; this.sw = null } else if (I.mode === 'direct' && I.down !== false && Math.hypot(I.vx, I.vy) > 1.4 && I.armed) go = [I.vx, I.vy]; if (I.tap) { I.tap = false; go = go || [0, 1.6] }
    if (go) { this.sv = readShot(go[0], go[1], 1.0, 1); this.state = 'toss'; this.st = 0; this.sx = b.x; this.sy = b.y; this.sz = b.z; this.swingA = 0; this.on.toss && this.on.toss() }
  }
  tossing(dt) {
    const b = this.b, T = .34, u = this.st / T; b.x = this.sx + .10 * u; b.y = this.sy + 1.15 * u * (1 - u) * .8; b.z = this.sz; if (u < .72) return; this.swingA = 1; if (u < 1) return;
    const s = this.sv, q = mkBall(); q.x = b.x; q.y = Math.max(b.y, .98); q.z = 1.52; spinVec({ top: s.vyUp === 0 ? 0 : s.kind === 'chop' || s.kind === 'drop' ? 0 : Math.max(.3, s.top * .7), back: s.back * .7, side: s.side * .8 }, -1, q);
    const a = aimServe(q, cl(s.tx * 1.0, -.55, .55), -lerp(.75, 1.1, s.p), -1, s.p) || { vx: 0, vy: .4, vz: -4 }; Object.assign(q, { vx: a.vx, vy: a.vy, vz: a.vz }); this.launch(q, 1, { kind: 'serve', p: s.p, side: s.side, top: q.wx < 0 ? .4 : 0, back: q.wx > 0 ? .6 : 0 });
  }
  rivalServe(dt) {
    const b = this.b, P = this.rival, S = P.sgn; this.rx = -.05 * S; this.rz = -1.98; const cx = P.x + S * .34, cy = .99, cz = P.z + .36;
    if (this.remote) { b.x = P.x - S * .05; b.y = 1.02; b.z = P.z + .42; return }
    const t = this.st - .75; if (t < 0) { b.x = P.x - S * .10; b.y = P.shY * .80 * P.scale + .05; b.z = P.z + .47; if (t + dt >= 0) { P.swing('serve', tv.set(cx, cy, cz), .52); } return }
    const u = cl(t / .52, 0, 1); b.x = lerp(P.x - S * .10, cx, u); b.y = lerp(P.shY * .80 * P.scale + .05, cy, u) + 1.4 * u * (1 - u) * .75; b.z = lerp(P.z + .47, cz + .03, u);
    if (u >= 1) { const q = mkBall(), m = this.pick(1.0, true); q.x = cx; q.y = cy; q.z = Math.min(cz, -1.45); spinVec({ top: m.top * .6, back: m.back * .6, side: m.side * .7 }, 1, q); const a = aimServe(q, rnd(-.5, .5) * (.4 + this.ai.smart * .6), rnd(.7, 1.05), 1, this.ai.pace) || { vx: 0, vy: .4, vz: 4 }; Object.assign(q, { vx: a.vx, vy: a.vy, vz: a.vz }); this.launch(q, -1, { ...m, kind: 'serve' }) }
  }
  // ---- a racket sends the ball off. who: 1 = player, -1 = rival
  launch(q, who, o) {
    copyBall(q, this.b); this.state = 'rally'; this.ownB = false; this.quiet = 0; this.last = who; this.nb = 0; this.serve = o.kind === 'serve'; this.sh = o; this.rally++; this.ts = this.ts0 * (1 + this.heat); if (this.rally > this.stats.best) { this.stats.best = this.rally; this.check() } this.spinCol = o.bij ? 'bij' : o.kind === 'smash' ? 'smash' : (o.back || 0) > .35 ? 'back' : Math.abs(o.side || 0) > .4 ? 'side' : (o.top || 0) > .35 ? 'top' : 'none';
    this.plan = this.rplan = null; if (who > 0) { this.stats.hits++; this.kindMe = o; this.rivalThinks(o) } else { this.plan = plan(this.b, 1, 0, HITZ); this.sw = null; if (this.serve) this.plan = this.planServe(1); this.opSmash = o.kind === 'smash'; this.high = !!(this.plan && this.plan.y > TH + .34); this.on.incoming && this.on.incoming(this.plan ? this.plan.t / this.ts : 0, this.plan) }
    this.on.hit && this.on.hit(who, o, this.b); if (who > 0 && this.remote) this.remote.sendHit(this.sendable(this.b, o));
  }
  planServe(side) { const q = copyBall(this.b); let t = 0; for (let i = 0; i < 400; i++) { const e = step(q, 1 / 240); t += 1 / 240; if (e === 'table') { const p = plan(q, side, 0, side > 0 ? HITZ : 1.6); if (p) p.t += t; return p } if (e === 'net' || e === 'floor') return null } return null }

  // ---- touch: the player runs to the ball alone, a swipe or a tap anywhere is the shot. vx, vy = direction, p = power 0..1
  // timing decides how good it is: inside SWEET = perfect, near the edge of the window = wild, outside = air. The window shrinks level by level
  get win() { return .105 + this.ease * .27 }
  swipe(vx, vy, p) {
    const l = Math.hypot(vx, vy) || 1, w = { p, side: vx / l, up: vy / l, dt: 0 }; if (this.state === 'serve') { this.sw = w; return 'serve' } if (this.state !== 'rally' || !this.plan) return '';
    if (this.sw) return ''; const early = this.lateT > 0 ? -this.lateT : this.plan.t / this.ts, W = this.win; if (early > .6) return ''; if (this.lock > 0) { this.lock = LOCK; return 'early' } if (early > W) { this.lock = LOCK; return 'early' }
    w.off = early - .02; w.bad = w.off > 0 ? cl((w.off - W * .5) / (W * .5 - .02), 0, 1) : cl((-w.off - .045) / (.04 + this.ease * .14), 0, 1); this.sw = w; return 'ok';
  }
  // ---- the player meets the ball
  contact() {
    const I = this.input, b = this.b, pl = this.plan; this.offX = pl.x - (this.auto || I.mode === 'swing' ? this.ax ?? .3 : I.x); let vx = I.vx, vy = I.vy, perfT = 1, tm = null;
    if (I.mode === 'swing') { const w = this.sw; if (!w) return this.whiff('Swing!'); { tm = w; const k = 1.2 + w.p * 6; vx = w.side * k; vy = w.up * k; perfT = I.assist ? (Math.abs(w.off) < SWEET ? 1 : 0) : 1 - Math.abs(w.dt) / .17 } this.sw = null }
    if (this.auto) { vx = this.av[0]; vy = this.av[1] }
    const dx = this.auto ? .03 : I.mode === 'swing' ? 0 : I.x - pl.x, P = this.P, o = readShot(vx, vy, b.y, this.ease * .5 + (I.assist ? .10 : 0), P), inc = this.sh || {}; o.dx = dx;
    const perfect = o.s >= .9 && o.over <= 0 && (I.mode === 'swing' ? perfT > .62 : Math.abs(dx) < .10 * (1 + (P.sweet || 0)) + this.ease * .03) && o.kind !== 'block'; o.perfect = perfect;
    let fail = ''; const q = copyBall(b); let clear = .03;
    if (this.josh >= 1 && o.p > .42 && vy > 0) { o.bij = true; o.kind = 'smash'; o.T = .185; o.over = 0; o.top = .5; o.tz = -1.05; this.josh = 0; this.bij = true; this.on.josh && this.on.josh(0, true) }
    // their spin fights you: backspin needs an upward brush
    if (inc.back > .4 && !o.bij) { const lift = o.kind === 'top' ? .35 + o.top : o.kind === 'chop' || o.kind === 'drop' ? .8 : o.kind === 'smash' ? .6 : o.kind === 'side' ? .5 : 0; if (inc.back - lift > .12 + this.ease * .6) fail = 'net' }
    if (inc.top > .6 && o.kind === 'block') { o.T = .74; clear = .22 }
    if (Math.abs(inc.side || 0) > .4 && o.kind === 'block') o.tx = cl(o.tx + sg(inc.side) * .25, -.6, .6);
    if (!o.bij && o.over > .06) { o.tz = -(1.42 + o.over * 1.6); fail = 'long' } if (perfect) o.T *= .93;
    // a mistimed swipe: a bit off floats up and drifts, far off is lost. Early drags the ball wide, late drops it in the net
    if (I.assist && tm && tm.bad > 0 && !o.bij && !fail) { const u = tm.bad, sd = Math.abs(tm.side) > .15 ? sg(tm.side) : Math.random() < .5 ? -1 : 1; o.tim = tm.off > 0 ? 'Early' : 'Late'; if (u > .6) fail = tm.off > 0 ? 'wide' : 'net'; else { o.T = Math.max(o.T, .5) * (1 + u * .3); o.top *= .5; clear = .12 + u * .2; o.tx += sd * u * .3; o.kind = o.kind === 'smash' ? 'top' : o.kind; o.loose = u } if (fail === 'wide') o.tx = sd * 1.0 }
    if (fail !== 'wide') o.tx = cl(o.tx + rnd(-.04, .04) - (dx > .12 ? .08 : dx < -.12 ? -.08 : 0), -.68, .68); if (o.side && fail !== 'wide') o.tx = cl(o.tx, -.55, .55);
    spinVec(o, -1, q); const a = aim(q, o.tx, o.tz, o.T, clear); q.vx = a.vx; q.vy = a.vy; q.vz = a.vz; if (fail === 'net') { q.vy -= 1.0; q.vz *= .92 } o.fail = fail;
    // counters
    if (perfect) this.bump('perfect'); if (o.kind === 'top') this.bump('top'); if (Math.abs(o.side) > .4) this.bump('side'); if (this.opSmash) this.bump('saves');
    if (!o.bij) this.addJosh(.035 + (perfect ? .10 : 0) + (this.opSmash ? .08 : 0)); this.swingA = 1; this.launch(q, 1, o); if (o.bij || (o.kind === 'smash' && o.p > .7)) this.slowmo = .5;
  }
  addJosh(v) { if (this.josh >= 1) return; const a = this.josh; this.josh = Math.min(1, a + v * (1 + (this.P.josh || 0))); this.on.josh && this.on.josh(this.josh, false) }
  whiff(msg) { this.missed = true; this.plan = null; this.on.miss && this.on.miss(msg) }

  // ---- rival
  pick(y, serve) {
    const m = { ...this.ai.mix }; if (y < 1.04) delete m.smash; if (serve) { delete m.smash; delete m.drop; m.side = (m.side || 0) + 1 } if (y > 1.16) m.smash = (m.smash || 0) + this.ai.pace * 9; const ks = Object.keys(m); if (!ks.length) ks.push('flat'); let s = 0; for (const k of ks) s += m[k] || 1; let r = Math.random() * s, kind = ks[0]; for (const k of ks) { r -= m[k] || 1; if (r <= 0) { kind = k; break } }
    const p = this.ai.pace * rnd(.7, 1.1), o = { kind, p, top: 0, back: 0, side: 0, T: lerp(.62, .36, p), tz: rnd(.75, 1.12) };
    if (kind === 'top') { o.top = lerp(.5, 1, this.ai.pace); o.T = lerp(.58, .33, p) } if (kind === 'chop') { o.back = lerp(.55, .9, this.ai.smart); o.T = .64 } if (kind === 'side') { o.side = (Math.random() < .5 ? -1 : 1) * rnd(.6, 1); o.top = .25 } if (kind === 'smash') { o.T = lerp(.32, .22, this.ai.pace); o.top = .2; o.tz = rnd(.85, 1.1) } if (kind === 'drop') { o.back = .3; o.tz = .42; o.T = .62 } if (kind === 'flat') o.top = .1;
    return o;
  }
  rivalThinks(o) {
    const p = this.serve ? this.planServe(-1) : plan(this.b, -1, 0, 1.62); this.rplan0 = p; if (!p) { this.rplan = null; return } if (this.remote) { this.rplan = p; this.rk = null; p.kind = p.x * -this.rival.sgn > .1 ? 'bh' : 'fh'; this.rx = this.rival.stance(p.kind, p.x); this.rz = p.z - .42; p.ok = true; return }
    const A = this.ai, P = this.rival, m = this.pick(p.y), rel = (p.x - P.x) * P.sgn; p.shot = m; p.kind = m.kind === 'chop' || m.kind === 'drop' ? 'chop' : m.kind === 'smash' ? 'smash' : rel > .12 ? 'fh' : 'bh'; if (m.kind === 'smash' && rel < -.2) p.kind = 'bh';
    const X = P.stance(p.kind, p.x), v = Math.hypot(this.b.vx, this.b.vz), need = Math.max(0, Math.abs(X - P.x) - .16) / A.speed + .10; p.late = need > p.t;
    let e = A.err + Math.max(0, v - 7) * .022 + (o.top || 0) * .05 + Math.abs(o.side || 0) * .09 + (o.back || 0) * .05 + (o.perfect ? .05 : 0) + (o.kind === 'smash' ? .22 : 0) + Math.max(0, need / p.t - .55) * .5 + Math.min(.16, this.rally * .006); if (o.kind === 'serve') e *= .4; if (this.input.assist) e *= .55 + this.ease; if (o.loose) e *= .4; if (o.kind === 'drop') e += .06; if (o.bij) e = .86; p.err = Math.random() < e;
    if (p.late && !(need < p.t * 1.25 && !p.err)) { p.whiff = true } else if (p.err && Math.random() < .25) p.whiff = true; this.rx = X; this.rz = p.z - .44; this.rplan = p; p.sw = false;
  }
  rivalHits() {
    const p = this.rplan, m = p.shot, q = copyBall(this.b), A = this.ai; this.rplan = null; if (p.whiff) { this.rmiss = true; return }
    const away = this.padX > 0 ? -1 : 1; let tx = lerp(rnd(-.45, .45), away * rnd(.35, .62), Math.random() < A.smart ? .9 : .15); let tz = m.tz, T = m.T; if (p.late) T += .12; let bad = '';
    if (p.err) { if (Math.random() < .55) bad = 'net'; else { tz = rnd(1.5, 1.8); bad = 'long' } } spinVec(m, 1, q); const a = aim(q, tx, tz, T, m.kind === 'chop' ? .05 : .03); q.vx = a.vx; q.vy = a.vy; q.vz = a.vz; if (bad === 'net') q.vy -= rnd(.8, 1.2); this.launch(q, -1, { ...m });
  }
  moveRival(dt) {
    const P = this.rival, A = this.ai || { speed: 2 }, sp = (A.speed || 2) * (this.ts || .65) * 1.15; const g = this.rx || 0, idle = !this.rplan && this.state === 'rally' && this.last < 0; const tx = idle ? P.sgn * -.05 : g, tz = idle ? -2.02 : (this.rz ?? -2), ox = P.x; const st = (a, b, m) => { const d = b - a; return a + cl(d * Math.min(1, dt * 7), -m * dt, m * dt) };
    P.x = st(P.x, tx, sp); P.z = st(P.z, tz, sp * .7); P.vx = damp(P.vx, (P.x - ox) / Math.max(dt, .001), 12, dt);
  }

  // ---- ball in play
  rallyStep(dt) {
    if (this.lock > 0) this.lock -= dt;
    if (this.slowmo > 0) { this.slowmo -= dt; this.slow = damp(this.slow, .28, 30, dt) } else this.slow = damp(this.slow, 1, 9, dt);
    if (this.hold > 0) { this.hold -= dt; if (this.hold <= 0 && this.pend) { this.pend = false; this.contact() } return }
    let gt = dt * this.ts * this.slow; const b = this.b, h = 1 / 240;
    // online: ease up while the friend's answer travels here
    if (this.remote && this.rplan && this.rplan.t < .10) { gt *= this.rplan.t > .015 ? .25 : 0; this.wait = (this.wait || 0) + dt; if (this.wait > 1.2) gt = dt * this.ts } else this.wait = 0;
    if (this.input.mode === 'swing' && this.plan && this.plan.t < .03 && !this.sw && this.state === 'rally') { this.lateT = (this.lateT || 0) + dt; if (this.lateT < (this.input.assist ? .065 + this.ease * .14 : .17) + (this.input.lag || 0)) gt = Math.min(gt * .12, Math.max(0, this.plan.t - .005) * .1) } else this.lateT = 0;
    this.acc = (this.acc || 0) + gt;
    while (this.acc >= h) {
      this.acc -= h; const vx0 = b.vx, x0 = b.x; const e = step(b, h);
      if (this.plan) { this.plan.t -= h; if (this.plan.t <= 0 && this.state === 'rally') { this.arrive(); if (this.hold > 0 || !this.plan) return } }
      if (this.rplan) { const p = this.rplan; p.t -= h; if (!p.sw && !this.remote && p.t / this.ts < .40) { p.sw = true; const P = this.rival; P.swing(p.kind, tv.set(p.x + (p.whiff ? rnd(.14, .22) * (Math.random() < .5 ? -1 : 1) : 0), p.y, p.z - .02), p.t / this.ts, 0) } if (p.t <= 0 && !this.remote && this.state === 'rally') { this.rivalHits(); if (this.last < 0 && this.state === 'rally' && !this.rmiss) return; this.rmiss = false } }
      if (e) this.event(e, x0); if (this.state === 'point' && e === 'floor') this.floorN = (this.floorN || 0) + 1;
    }
    // nobody called it (a lost message): decide it here
    if (this.remote && this.state === 'rally' && (this.quiet += dt) > 5) { const w = this.last > 0; this.remote.sendPoint({ w, why: '', n: this.me + this.them + 1 }); return this.award(w, '') }
    if (this.state === 'rally' && (Math.abs(b.z) > 5.5 || Math.abs(b.x) > 5)) this.event('floor');
  }
  arrive() {
    const I = this.input, p = this.plan, d = I.x - p.x; if (this.auto) { if (this.avMiss) { this.avMiss = false; return this.whiff('') } return this.contact() }
    if (I.mode === 'direct' && Math.abs(d) > this.reach()) return this.whiff(d < 0 ? 'Too far left' : 'Too far right');
    if (I.mode === 'swing' && !this.sw) return this.whiff(I.lean != null && Math.abs(I.lean - p.x) > this.leanReach() ? I.lean < p.x ? 'Too far left' : 'Too far right' : 'Swing!');
    // a tiny freeze: feels like contact, and catches the end of a late flick
    this.swingA = 1; this.hold = I.mode === 'direct' ? .055 : .02; this.pend = true; I.peak && I.peak();
  }
  event(e, x0) {
    const b = this.b, side = b.z > 0 ? 1 : -1; if (e === 'table') { this.on.bounce && this.on.bounce(b, side); if (this.state === 'point') return; if (this.serve && this.nb === 0 && !this.ownB) { this.ownB = true; if (side !== this.last) return this.lose(this.last, 'Fault'); return } if (side === this.last) return this.lose(this.last, 'Own side'); this.nb++; if (this.nb > 1) this.lose(-this.last, this.last > 0 ? 'Winner!' : 'Two bounces') }
    else if (e === 'net') { this.on.net && this.on.net(b, false); if (this.state === 'rally') this.lose(this.last, 'Net') } else if (e === 'cord') this.on.net && this.on.net(b, true);
    else if (e === 'floor') { this.on.floor && this.on.floor(b); if (this.state === 'rally') this.lose(this.nb ? -this.last : this.last, this.nb ? '' : 'Out') }
  }
  // ---- online: the friend's screen is the truth for the friend's own hits and misses. Their table is ours turned round.
  sendable(b, o) { const r = v => Math.round(v * 1e4) / 1e4; return { b: [b.x, b.y, b.z, b.vx, b.vy, b.vz, b.wx, b.wy, b.wz].map(r), o: { kind: o.kind, p: r(o.p || 0), top: r(o.top || 0), back: r(o.back || 0), side: r(o.side || 0), bij: !!o.bij } } }
  remoteHit(d) {
    if (this.state === 'point' || this.state === 'idle') { this.late = d; return } const [x, y, z, vx, vy, vz, wx, wy, wz] = d.b, q = { x: -x, y, z: -z, vx: -vx, vy, vz: -vz, wx: -wx, wy, wz: -wz }, o = { ...d.o }, P = this.rival, k = o.kind === 'serve' ? 'serve' : o.kind === 'chop' || o.kind === 'drop' ? 'chop' : o.kind === 'smash' ? 'smash' : (q.x - P.x) * P.sgn > .1 ? 'fh' : 'bh';
    P.swing(k, tv.set(q.x, q.y, q.z), .05); this.acc = 0; this.wait = 0; this.launch(q, -1, o);
  }
  remotePoint(d) { if (this.state === 'idle' || this.me + this.them >= d.n) return; this.state = 'rally'; this.award(!d.w, d.why) }
  // `who` lost the point
  lose(who, why) {
    if (this.state !== 'rally') return; this.ownB = false;
    if (this.remote) { const mine = this.last > 0 ? (this.nb === 0 || who > 0) && !this.rplan0 : true; if (!mine) return; this.remote.sendPoint({ w: who < 0, why, n: this.me + this.them + 1 }) }
    this.award(who < 0, why);
  }
  award(iWon, why) {
    this.state = 'point'; this.st = 0; this.ownB = false; this.plan = this.rplan = null; this.floorN = 0; this.pend = false; this.hold = 0; const k = this.kindMe, S = this.stats; if (iWon) { this.me++; this.streak++; if (this.last > 0 && k) { S.winners++; if (k.kind === 'smash') S.smash++; if (k.bij) S.josh++; if (k.kind === 'top') S.topwin++; this.addJosh(.10) } } else { this.them++; this.streak = 0 }
    S.streak = Math.max(S.streak, this.streak); S.lead = Math.max(S.lead, this.me - this.them); this.check(); const hi = Math.max(this.me, this.them); this.done = hi >= this.to && Math.abs(this.me - this.them) >= 2;
    this.rival.setMood(this.done ? (iWon ? 'lose' : 'champ') : iWon ? 'lose' : this.rally > 5 || Math.random() < .5 ? 'win' : 'ready', this.done ? 4 : 1.5); this.rx = this.rival.x; this.on.point && this.on.point(iWon, why, this); this.rmiss = false;
  }
  // ---- demo / test player
  autoPlay(dt) { const p = this.plan; if (p && this.apl !== p) { this.apl = p; const s = this.sh || {}, sk = this.autoSkill ?? .9; this.avMiss = Math.random() > sk + .06; const up = s.back > .4 ? rnd(3, 4.5) : rnd(1.6, 4.4); this.av = [rnd(-1, 1) * up * .8, p.y > TH + .34 ? 6 : up]; if (this.josh >= 1) this.av[1] = 5 } const g = p ? p.x : this.swingA > .2 ? this.ax ?? .25 : .25; this.ax = damp(this.ax ?? .3, g, 9, dt); this.input.x = this.ax }
  trailStep(dt) { const T = this.trail, b = this.b; for (const p of T) p.a -= dt * 3.2; while (T.length && T[0].a <= 0) T.shift(); if (this.state === 'rally' || this.state === 'point') { const l = T[T.length - 1]; if (!l || Math.hypot(l.x - b.x, l.y - b.y, l.z - b.z) > .025) T.push({ x: b.x, y: b.y, z: b.z, a: 1, c: this.spinCol }) } if (T.length > 60) T.shift() }
}
