// The penalties: who shoots, how the ball flies, where the gloves are, and whether it's a save.
// No drawing here. View reads m.now(), which is either live or a replay frame.
import { keeperBody, makeBody, makeKeeper, freshKeeper, live, act, startAct, REST_Y } from './keeper.js?v=2';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, G = 9.81, BR = .11, HZ = -.30, rnd = (a, b) => a + Math.random() * (b - a);
const pick = m => { let s = 0; for (const k in m) s += m[k]; s *= Math.random(); for (const k in m) if ((s -= m[k]) <= 0) return k; return 'place' };
export const NAMES = { place: 'Placed shot', power: 'Power shot', low: 'Low drive', chip: 'Chip', curl: 'Curler', knuck: 'Wobbler', stut: 'Stutter' };

export class Match {
  constructor(pl, on) { this.pl = pl; this.on = on; this.k = makeKeeper(); this.body = makeBody(); this.input = { x: 0, y: REST_Y, mode: 'direct' }; this.b = { x: 0, y: BR, z: -pl.D, vx: 0, vy: 0, vz: 0, sx: 0, sy: 0 }; this.trail = []; this.phase = 'idle'; this.t = 0; this.tau = -9; this.ts = 1; this.rec = []; this.rep = null; this.role = 'keep'; this.res = []; this.dent = null; this.clock = 0 }
  start(cfg) {
    Object.assign(this, { cfg, ai: cfg.ai, n: cfg.n || 5, res: [], theirs: [], ours: [], saves: 0, goals: 0, row: 0, best: 0, catches: 0, tips: 0, focus: 0, done: false, i: 0, lives: cfg.lives || 0, stat: {}, role: 'keep', glove: cfg.glove || { grip: 1, speed: 1, focus: 1 }, ease: cfg.ease || 0 }); this.mission = cfg.mission ? { ...cfg.mission, v: 0 } : null; if (cfg.duel) this.role = cfg.duel.first; this.next(true);
  }
  // ------------------------------------------------ a new kick
  next(first) {
    const D = this.pl.D; this.reb = false; this.out = null; this.flying = false; this.trail.length = 0; Object.assign(this.b, { x: 0, y: BR, z: -D, vx: 0, vy: 0, vz: 0, sx: 0, sy: 0 }); freshKeeper(this.k); this.dive = null; this.resetK = true; this.dent = null; this.ts = 1; this.useFocus = false; this.rec.length = 0; this.rep = null; this.t = 0; this.tau = -9; this.arr = null; this.sw = 0;
    this.phase = 'ready'; this.wait = first ? 1.5 : rnd(.9, 1.7); const d = this.cfg.duel; this.plan = null; if (this.role === 'shoot') { this.phase = 'aim'; this.idle() } else if (d && d.remote) { this.wait = 1e9; this.idle(); if (d.queue && d.queue.i === this.i) { const q = d.queue; d.queue = null; this.remoteShot(q) } } else this.makeShot(); this.on.next(this.i, this.role);
  }
  idle() { this.plan = { bx: 0, bz: -this.pl.D, ang: -.42, len: 3.2, T: 1.25, hold: 0, cue: 0, pow: .5, flip: 1, tell: { x: 0, y: 1, z: 0 }, kind: 'place' } }
  // the computer picks a corner. The body gives it away, the eyes may not
  makeShot(o = {}) {
    const A = this.ai, { gw, gh, D } = this.pl; let kind = o.kind || pick(A.mix); if (A.last && this.i === this.n - 1 && !this.reb) kind = A.last; const w = A.wide, sd = Math.random() < .5 ? -1 : 1, hw = gw / 2, edge = hw - .24; let x = sd * lerp(.7, edge, cl(w + rnd(-.35, .12), 0, 1)), y = rnd(.35, gh - .32), T = A.T * rnd(.95, 1.05), curl = 0, kn = 0, hold = 0;
    if (kind === 'power') { T *= .84; x *= rnd(.75, .97); y = rnd(.5, gh - .28) } if (kind === 'low') { y = rnd(.12, .3); T *= .95 } if (kind === 'chip') { x = rnd(-.35, .35); y = rnd(1.0, 1.6); T = 1.42 } if (kind === 'curl') { curl = -Math.sign(x) * rnd(.9, 1.5); T *= 1.08 } if (kind === 'knuck') { kn = rnd(.35, .6) * (Math.random() < .5 ? -1 : 1); T *= 1.02; x *= .85 } if (kind === 'stut') hold = rnd(.35, .7);
    this.setShot({ kind, x, y, T, curl, kn, hold, flip: Math.random() < .84 ? 1 : -1, lie: Math.random() < A.lie });
  }
  setShot(s) { const D = this.pl.D, hw = this.pl.gw / 2, c = cl(s.x / hw, -1, 1), lk = s.lie ? -Math.sign(s.x || 1) * hw * .9 : s.x; this.shot = s; this.plan = { bx: 0, bz: -D, ang: -.42 * s.flip, len: 3.3, T: 1.25, hold: s.hold || 0, cue: c, pow: s.kind === 'chip' ? .15 : s.kind === 'power' ? 1 : .6, flip: s.flip, tell: { x: lk, y: s.y, z: 0 }, kind: s.kind } }
  remoteShot(s) { const { gw } = this.pl; this.setShot({ kind: 'place', x: cl(+s.x || 0, -gw, gw), y: cl(+s.y || .3, .1, 5), T: cl(+s.T || .9, .5, 1.6), curl: cl(+s.curl || 0, -3, 3), kn: 0, hold: 0, flip: 1, lie: false }); this.wait = .15 }
  // your own kick, when you are the one shooting
  shoot(x, y, T, curl) { if (this.phase !== 'aim') return false; const s = { x, y: Math.max(.11, y), T, curl, i: this.i }; this.remoteShot(s); this.phase = 'ready'; const d = this.cfg.duel; if (d.remote) d.send('shot', s); else this.cpuGuess(); return true }
  cpuGuess() { const s = this.shot, sk = this.cfg.duel.skill ?? .5, wrong = Math.random() > sk + .18; this.auto2 = { at: wrong ? -.12 : rnd(.06, .22), x: wrong ? -s.x * rnd(.5, 1) : s.x + rnd(-.3, .3), y: s.y + rnd(-.25, .25) } }

  // ------------------------------------------------ hands
  // target from a swipe: ux, uy in -1..1 of a full stretch
  swipe(ux, uy) { if (this.role !== 'keep' || !['ready', 'run', 'fly'].includes(this.phase) || (this.dive && this.dive.lock)) return; const { gw, gh } = this.pl, m = Math.hypot(ux, uy); this.dive = { x: cl(ux, -1, 1) * (gw / 2 - .15), y: cl(REST_Y + (uy > 0 ? uy * (gh - .1 - REST_Y) : uy * (REST_Y - .14)), .12, gh), t: 0, big: m > .3, tau: this.tau }; const er = Math.min(1, m) * (.17 - this.ease * .16); this.dive.x += rnd(-er, er); this.dive.y = cl(this.dive.y + rnd(-er, er), .12, gh); if (this.phase === 'fly') this.snap() }
  // on touch, a dive that is nearly right becomes right. Less so as the story goes on
  snap() { const d = this.dive; if (!d || d.sn || !this.shot) return; const a = this.aim(), r = .24 + this.ease * .62, e = Math.hypot(d.x - a.x, (d.y - a.y) * .8); if (e < r) { const k = .35 + this.ease * .7 - e / r * .3; d.x = lerp(d.x, a.x, k); d.y = lerp(d.y, a.y, k); d.sn = 1 } }
  aim() { const s = this.shot; return { x: s.x, y: Math.max(.12, s.y) } }
  moveHands(dt) {
    if (this.k.act) return this.actHands(dt); const k = this.k, I = this.input, { gw, gh } = this.pl, rx = gw / 2 - .12, top = gh - .04; let tx = 0, ty = REST_Y, sp = 6.5 * this.glove.speed, two = null; const d = this.dive;
    if (this.resetK) { k.x *= Math.exp(-dt * 9); k.y += (REST_Y - k.y) * (1 - Math.exp(-dt * 9)); k.two = false; if (Math.abs(k.x) < .05) this.resetK = false; k.vx = k.vy = 0; if (this.phase === 'ready' && this.tau < -1) return this.body1(dt) }
    if (this.auto || (this.role === 'shoot' && !this.cfg.duel.remote)) { const a = this.role === 'shoot' ? this.auto2 : this.autoP; if (a && this.tau > a.at && this.phase !== 'idle') { tx = a.x; ty = a.y } }
    else if (this.role === 'shoot') { const r = this.rk; if (r) { tx = r.x; ty = r.y; sp = 20 } }
    else if (I.mode === 'swipe') {
      if (d) { d.t += dt * 1; tx = d.x; ty = d.y; if (d.big) { d.lock = d.t > .12; const hang = d.tau > -.3 && this.phase === 'fly' && this.shot ? Math.max(.72, this.shot.T - Math.min(0, d.tau) - Math.max(0, d.tau) + .08) : .72; if (d.t > hang && this.phase !== 'after') { this.dive = null; if (k.d > .45) { startAct(k, 'early'); k.quick = true; return this.actHands(dt) } } } else if (d.t > .5) this.dive = null }
    } else { tx = I.x * rx; ty = I.y; if (I.two && I.L) two = I; if (this.phase === 'ready' || (this.phase === 'run' && this.tau < -.28)) tx = cl(tx, k.bx - .42, k.bx + .42) } // on her feet until the kick is close
    if (this.phase === 'done' || this.phase === 'idle') { tx = 0; ty = REST_Y; two = null }
    tx = cl(tx, -rx, rx); ty = cl(ty, .12, top); const back = Math.abs(tx) < Math.abs(k.x) - .05 && Math.abs(k.x) > .7 ? .42 : 1, dx = tx - k.x, dy = ty - k.y, l = Math.hypot(dx, dy), v = Math.min(sp * back, l * 16), a = 1 - Math.exp(-dt * 26); k.vx = lerp(k.vx, l > .001 ? dx / l * v : 0, a); k.vy = lerp(k.vy, l > .001 ? dy / l * v : 0, a); k.x += k.vx * dt; k.y += k.vy * dt;
    if (two) { const f = 1 - Math.exp(-dt * 22); if (!k.two) { k.llx = k.x - .13; k.rrx = k.x + .13; k.lly = k.rry = k.y } k.two = true; k.llx = lerp(k.llx, k.x + (two.L[0] - two.x) * rx, f); k.lly = lerp(k.lly, cl(k.y + two.L[1] - two.y, .1, top), f); k.rrx = lerp(k.rrx, k.x + (two.R[0] - two.x) * rx, f); k.rry = lerp(k.rry, cl(k.y + two.R[1] - two.y, .1, top), f) } else k.two = false;
    if (this.arr == null && this.phase === 'fly' && l < .16) this.arr = this.tau; this.body1(dt);
  }
  ev(n, k) { if (this.pend) this.pend.push({ n, t: this.tau, x: k.hx, d: k.d0 }); else if (this.on[n]) this.on[n](k.hx, k.d0) }
  body1(dt) { live(this.k, dt, { tau: this.tau, phase: this.phase, big: this.dive ? this.dive.big : this.auto || this.role === 'shoot', hw: this.pl.gw / 2, ev: (n, k) => this.ev(n, k) }); this.pose() }
  actHands(dt) { act(this.k, dt, { hw: this.pl.gw / 2, ev: (n, k) => this.ev(n, k) }); this.pose() }
  pose() { const b = this.b; keeperBody(this.k, this.body, this.clock); this.body.look = { x: b.x, y: b.y, z: Math.min(b.z, -1.2) } }

  // ------------------------------------------------ the ball
  at(u, o) {
    const s = this.shot, p = this.plan, T = s.T, w = u * (1.10 - .10 * u), g = s.kind === 'low' || s.y < .32 ? .30 : 1; o.x = lerp(p.bx, s.x, u) + (s.curl || 0) * 3.4 * u * u * (1 - u) + (s.kn || 0) * Math.sin(u * 10.5) * u * (1 - u) * 3.2; o.y = BR + (s.y - BR) * u + g * G / 2 * T * T * u * (1 - u) + (s.kn || 0) * Math.sin(u * 8 + 1) * u * (1 - u) * 1.2; o.z = lerp(p.bz, HZ, w); o.y = Math.max(BR, o.y); return o;
  }
  fly(dt) {
    const s = this.shot, b = this.b, u = this.tau / s.T; if (u < 1) { const c = this.at(u, {}), n = this.at(Math.min(1.02, u + .01), {}); Object.assign(b, c); const q = .01 * s.T; b.vx = (n.x - c.x) / q; b.vy = (n.y - c.y) / q; b.vz = (n.z - c.z) / q; b.sx = -b.vz * (s.kind === 'knuck' ? .1 : 1.2); b.sy = -(s.curl || 0) * 14; return } if (!this.judged) { const c = this.at(1, {}); Object.assign(b, c); this.judge() }
  }
  judge() {
    const b = this.b, d = this.cfg.duel; if (this.role === 'shoot' && d.remote) { if (!this.rres) { this.hang = (this.hang || 0) + 1; return } }
    this.judged = true; this.flying = false; const { gw, gh } = this.pl, hw = gw / 2, k = this.k, s = this.shot; const Ls = k.two ? [[k.llx, k.lly], [k.rrx, k.rry]] : [[k.x - this.body.ax.y * .125, k.y + this.body.ax.x * .125], [k.x + this.body.ax.y * .125, k.y - this.body.ax.x * .125], [k.x, k.y]]; let dm = 9; for (const h of Ls) dm = Math.min(dm, Math.hypot(b.x - h[0], b.y - h[1])); const g = this.glove.grip * (1 + this.ease * .25), v = Math.hypot(b.vx, b.vy, b.vz);
    // body and legs stop balls too
    const B = this.body, seg = (p, q, r) => { const vx = q.x - p.x, vy = q.y - p.y, t = cl(((b.x - p.x) * vx + (b.y - p.y) * vy) / (vx * vx + vy * vy || 1), 0, 1); return Math.hypot(b.x - p.x - vx * t, b.y - p.y - vy * t) - r - BR }; const bd = Math.min(seg(B.hip, B.head, .15), seg(B.hip, B.fL, .06), seg(B.hip, B.fR, .06));
    let kind; if (this.rres) { kind = this.rres; this.rres = null } else if (Math.abs(b.x) > hw + BR * .4 || b.y > gh + BR * .4) kind = 'wide'; else if (dm < (.235 - cl((v - 12) * .006, 0, .05)) * (1 - .24 * B.d) * (s.kind === 'power' ? .72 : 1) * g) kind = 'catch'; else if (dm < .27 * g) kind = 'parry'; else if (dm < .43 * g) kind = 'tip'; else if (bd < 0) kind = 'block'; else if (Math.hypot(Math.abs(b.x) - hw, 0) < .10 || Math.abs(b.y - gh) < .09) kind = 'post'; else kind = 'goal';
    this.off = dm; this.outcome(kind, v);
  }
  outcome(kind, v) {
    const b = this.b, { gw, gh } = this.pl, hw = gw / 2, k = this.k, sd = Math.sign(b.x || Math.random() - .5), s = this.shot; this.out = kind; const save = kind !== 'goal', real = save && kind !== 'wide' && kind !== 'post'; b.sx *= .3;
    if (kind === 'catch') { k.hold = true; b.vx = b.vy = b.vz = 0 } if (kind === 'parry') { const a = b.x - k.x, up = b.y - k.y; b.vx = a * 14 + sd * rnd(.5, 2.4); b.vy = 1.6 + up * 6; b.vz = -rnd(3.2, 5.2) } if (kind === 'block') { b.vx = sd * rnd(.5, 2); b.vy = rnd(.6, 2); b.vz = -rnd(2.5, 4.5) }
    if (kind === 'tip') { const over = b.y / gh > Math.abs(b.x) / hw + .12, z = Math.abs(b.vz) * .72, tz = .30 / z; b.vz = z; if (over) { b.vy = (gh + rnd(.18, .4) - b.y) / tz * 1.0 + 1; b.vx *= .5 } else { b.vx = sd * ((hw + rnd(.2, .45)) - Math.abs(b.x)) / tz; b.vy = b.vy * .4 + 1 } if (Math.random() < .3) this.ting = 1 } if (kind === 'post') { b.vx = -sd * rnd(1, 4); b.vz = -rnd(4, 8); b.vy = rnd(.5, 2) }
    this.impT = 0; this.phase = 'after'; this.stage = 'imp'; this.goalV = v; if (this.role === 'keep') {
      const near = this.arr != null && s.T - this.arr < .13, pf = real && near && kind !== 'block'; this.perfect = pf; const M = this.mission, add = (key, n = 1) => { if (M && M.k === key && !M.done) { M.v += n; if (M.v >= M.n) { M.done = true; this.on.mission(M) } } };
      if (save) { this.row++; this.best = Math.max(this.best, this.row); add('save'); if (M && M.k === 'row' && !M.done) { M.v = this.row; if (M.v >= M.n) { M.done = true; this.on.mission(M) } } if (kind === 'catch') { this.catches++; add('catch'); if (k.d > .5) add('dive') } if (kind === 'tip') { this.tips++; add('tip') } if (real) { if (s.kind === 'chip') add('chip'); if (s.kind === 'curl') add('curl'); if (this.reb) add('reb') } if (!this.useFocus) this.focus = cl(this.focus + (kind === 'catch' ? .5 : pf ? .45 : .34) * this.glove.focus, 0, 1) } else { this.row = 0; if (M && M.k === 'row' && !M.done) M.v = 0 }
    }
    const loose = kind === 'parry' || kind === 'block'; this.willReb = this.role === 'keep' && !this.cfg.duel && loose && !this.reb && Math.random() < (this.ai.reb || 0); const d = this.cfg.duel; if (d && d.remote && this.role === 'keep') d.send('res', { i: this.i, k: kind }); this.on.out(kind, this);
    this.big = this.cfg.replay !== false && !this.willReb && (kind === 'catch' || kind === 'tip' || (kind === 'parry' && (this.perfect || Math.abs(k.x) > 1.5)) || (this.i === this.n - 1 && !this.lives)) && this.role === 'keep';
    if (!this.k.act) startAct(k, kind, kind === 'catch' ? b : null); k.quick = this.willReb; if (!this.willReb) this.score(kind);
  }
  score(kind) {
    const good = kind !== 'goal'; if (this.role === 'keep') { good ? this.saves++ : this.goals++; this.theirs.push(!good) } else this.ours.push(!good); if (this.lives && !good) this.lives--; this.on.score(this);
  }
  physics(dt) {
    const b = this.b, k = this.k, { gw, gh } = this.pl, hw = gw / 2; if (k.hold) { b.x = lerp(b.x, k.x, 1 - Math.exp(-dt * 110)); b.y = lerp(b.y, k.y, 1 - Math.exp(-dt * 110)); b.z = lerp(b.z, k.z - .03, 1 - Math.exp(-dt * 110)); return }
    const z0 = b.z; b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (this.ting && b.z > -.02) { this.ting = 0; this.on.post(); if (Math.abs(b.x) > hw - .1) { b.vx *= .6 } else b.vy *= .7 }
    if (b.y < BR) { b.y = BR; if (b.vy < -.9) { this.on.bounce(b, -b.vy); b.vy *= -(this.pl.rain ? .34 : .5) } else b.vy = 0; const f = Math.exp(-dt * (this.pl.rain ? 2.2 : 1.1)); b.vx *= f; b.vz *= f; b.sx = b.vz * 9 * -1; b.sy = 0 }
    // the net: back slopes from the bar to the ground, sides hang straight
    if (b.z > .02 && z0 < 3) { const inside = Math.abs(b.x) < hw && b.y < gh + .02; if (this.inNet == null) this.inNet = inside; if (this.inNet) { const back = lerp(1.7, .95, cl(b.y / gh, 0, 1)); if (b.z > back - BR) { if (!this.dent || !this.dent.on) this.on.net(b); this.dent = { x: b.x, y: b.y, v: Math.min(1, Math.abs(b.vz) / 14), t: 0, on: 1 }; b.z = back - BR; b.vz *= -.10; b.vx *= .35; b.vy *= .3 } if (Math.abs(b.x) > hw - BR) { b.x = Math.sign(b.x) * (hw - BR); b.vx *= -.12; b.vz *= .5; this.dent = this.dent || { x: b.x, y: b.y, v: .4, t: 0, on: 1 } } if (b.y > gh - .1 && b.z > .3) { b.vy = -Math.abs(b.vy) * .2 } } }
  }
  // the striker chases a loose ball for a second go
  startReb() {
    const b = this.b, A = this.ai; b.x = cl(b.x, -1.6, 1.6); const S = this.on.strikerAt(), dx = b.x - S.x, dz = Math.max(1, b.z - S.z), fl = 1; this.reb = true; this.judged = false; this.out = null; this.inNet = null; b.vx = b.vy = b.vz = 0; b.y = BR; const ang = cl(Math.atan2(dx, dz), -1.1, 1.1), len = cl(Math.hypot(dx, dz), 1.2, 6), T = cl(len / 4.8, .62, 1.15); const hw = this.pl.gw / 2, sd = Math.random() < .7 ? -Math.sign(this.k.x || 1) : Math.sign(this.k.x || 1), dist = -b.z;
    this.shot = { kind: 'place', x: sd * rnd(.6, hw - .5), y: rnd(.2, 1.5), T: cl(dist * .105 + .20, .5, .85), curl: 0, kn: 0, hold: 0, flip: fl }; this.plan = { bx: b.x, bz: b.z, ang, len, T, hold: 0, cue: cl(this.shot.x / hw, -1, 1), pow: .7, flip: fl, lin: true, tell: { x: this.shot.x, y: 1, z: 0 }, kind: 'place' }; this.tau = -T; this.phase = 'run'; this.dive = null; this.resetK = true; this.arr = null; this.flying = false; this.ts = 1; this.on.rebound(this); this.autoPlan();
  }
  autoPlan() { if (this.auto) { const s = this.shot, ok = Math.random() < this.auto; this.autoP = { at: rnd(.02, .12), x: ok ? s.x + rnd(-.12, .12) : -s.x, y: s.y + rnd(-.12, .12) } } }

  // ------------------------------------------------ time. dt is real seconds
  update(dt) {
    this.clock += dt; if (this.phase === 'idle' || this.phase === 'done') { this.t += dt; this.moveHands(dt); this.ts = 1; return } if (this.stage === 'rep' && this.phase === 'after') return this.replay(dt);
    let left = dt * this.ts; while (left > 1e-6) { const h = Math.min(left, 1 / 120); left -= h; this.step(h, h / this.ts) }
  }
  step(h, real) {
    this.t += real; const p = this.plan;
    if (this.phase === 'ready' && this.t > this.wait) { this.phase = 'run'; this.tau = -(p.T + p.hold) - .02; this.judged = false; this.inNet = null; this.hang = 0; this.rres = null; if (this.focus >= 1 && this.role === 'keep' && !this.cfg.duel) this.useFocus = true; this.autoPlan(); this.on.run(this) }
    else if (this.phase === 'run') { this.tau += h; if (this.reb) { const b = this.b } if (this.tau >= 0) { this.phase = 'fly'; this.flying = true; this.judged = false; this.on.kick(this); if (this.useFocus && !this.reb) { this.ts = .45; this.focus = 0; this.on.focus() } if (this.dive) this.snap() } }
    else if (this.phase === 'fly') { this.tau += h; this.fly(h); if (this.hang > 1200) { this.rres = 'goal' } }
    else if (this.phase === 'after') { this.tau += h; this.physics(h); this.impT += real; if (this.dent) this.dent.t += h }
    this.moveHands(h); const b = this.b; if (this.flying || (this.phase === 'after' && !this.k.hold)) { this.trail.push([b.x, b.y, b.z]); if (this.trail.length > 90) this.trail.shift() } else if (this.trail.length) this.trail.splice(0, 2); if (this.phase === 'fly' || this.phase === 'after') this.rec.push(this.snapS());
    if (this.phase === 'after') this.flow();
  }
  snapS() { const b = this.b, k = this.k; return { tau: this.tau, b: { ...b }, k: { ...k }, dent: this.dent ? { ...this.dent } : null, c: this.clock } }
  flow() {
    const t = this.impT; if (this.stage === 'imp') { this.ts = t < .34 ? .22 : 1; if (this.willReb) { this.ts = 1; if (t > .55 || this.b.z < -4.6) { this.stage = ''; this.startReb() } return } if (t > (this.out === 'catch' ? .80 : this.big ? .50 : .42)) { if (this.big) { // run the rest of the action ahead, then show it slowly from the front
      this.ts = 1; this.pend = []; while (this.tau < this.shot.T + 1.05) { this.tau += 1 / 120; this.physics(1 / 120); if (this.dent) this.dent.t += 1 / 120; this.moveHands(1 / 120); this.rec.push(this.snapS()) } this.evs = this.pend; this.pend = null; this.stage = 'rep'; this.rt = Math.max(-.05, this.shot.T * .30); this.on.replay(true) } else { this.stage = 'aft'; this.at0 = t; this.on.replay(false) } } }
    else if (this.stage === 'aft' && t - this.at0 > (this.big ? 1.35 : this.out === 'catch' ? 1.75 : 1.5)) this.finish();
  }
  replay(dt) { const T = this.shot.T, near = Math.abs(this.rt - T - .05) < .17; this.rt += dt * (near ? .25 : this.rt > T ? .85 : .6); while (this.evs && this.evs.length && this.evs[0].t <= this.rt) { const e = this.evs.shift(); if (this.on[e.n]) this.on[e.n](e.x, e.d) } const r = this.rec; let i = 0; while (i < r.length - 1 && r[i].tau < this.rt) i++; this.rep = r[i]; if (i >= r.length - 1) this.endRep() }
  endRep() { if (this.stage !== 'rep') return; this.rep = null; this.stage = 'aft'; this.at0 = this.impT; this.on.replay(false) }
  finish() {
    this.stage = ''; const c = this.cfg; this.i++; if (c.duel) { const half = this.i % 2 === 0, a = this.ours.length, b = this.theirs.length, x = this.ours.filter(v => v).length, y = this.theirs.filter(v => v).length, n = this.n; if ((half && a >= n && x !== y) || x > y + Math.max(0, n - b) || y > x + Math.max(0, n - a)) return this.end(x > y); this.role = this.role === 'keep' ? 'shoot' : 'keep'; return this.next() }
    if (c.lives) { if (this.lives <= 0) return this.end(false); if (this.on.ramp) this.on.ramp(this); return this.next() } if (c.allow != null && this.goals > c.allow) return this.end(false); if (this.i >= this.n) return c.loop ? (this.i = 0, this.theirs = [], this.next()) : this.end(true); this.next();
  }
  end(win) { const k = this.k, x = k.hx; freshKeeper(k); for (const n of ['x', 'bx', 'hx', 'flx', 'frx', 'fla', 'fra', 'flb', 'frb']) k[n] += x; if (Math.hypot(this.b.x, this.b.z) < 4 && this.out !== 'goal') Object.assign(this.b, { x: x + .55, y: BR, z: -.75, vx: 0, vy: 0, vz: 0 }); this.phase = 'done'; this.done = true; this.win = win; this.ts = 1; this.on.end(win, this) }
  now() { return this.rep || null }
}
