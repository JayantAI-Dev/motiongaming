// The race: how a jet ski moves on water, gates, ramps, pearls, dolphins, the giant wave, rivals, order, missions.
// No pictures here, so a whole race can be run in a moment for testing and balance.
import { swell } from './ocean.js?v=2';
import { RACERS } from './levels.js?v=2';
import { rng } from './geo.js?v=2';
import { Rescue } from './rescue.js?v=2';
export const cl = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
export const RAMP = { len: 11, w: 7.4, h: 2.3 }, GATE = 4.6, G0 = 13, VMAX = 25, TRICKS = { flip: 'Backflip', rollL: 'Barrel roll', rollR: 'Barrel roll', spin: 'Full spin', super: 'Superman' };
const REST = .30;   // how deep the hull sits

// what lies on a course: gates, ramps, pearls. The same every time, so it can be learned.
export function layout(W) {
  const C = W.C, P = W.P, L = C.len, R = rng(P.seed * 31), ramps = P.ramps.map(f => { const s = f * L; const i = Math.round(s / C.ds) % C.N; return { s, d: cl((R() - .5) * 14, -C.bL[i] + 6, C.bR[i] - 6) } }), inB = (s, m) => (P.barrel || []).some(([a, b]) => s > a * L - m && s < b * L + m), nearR = (s, a, b) => ramps.some(r => { const q = C.wrapD(s - r.s); return q > -a && q < b }), arch = s => P.arch.some(f => Math.abs(C.wrapD(s - f * L)) < 30);
  const gates = [], pearls = []; let side = 1, s = 95; while (s < L - 30) { if (nearR(s, 22, 62) || arch(s) || inB(s, 14)) { s += 9; continue } const i = Math.round(s / C.ds) % C.N, bl = C.bL[i] - 7, br = C.bR[i] - 7; side = R() < .72 ? -side : side; const d = side > 0 ? br * (.25 + R() * .5) : -bl * (.25 + R() * .5); gates.push({ s, d }); s += 82 + R() * 26 }
  for (let i = 0; i < gates.length; i++) { const a = gates[i], b = gates[(i + 1) % gates.length], g = C.mod(b.s - a.s); if (g > 150 || i % 2) continue; const n = 7; for (let k = 1; k <= n; k++) { const u = .22 + .56 * k / n, q = u * u * (3 - 2 * u); pearls.push({ s: C.mod(a.s + g * u), d: a.d + (b.d - a.d) * q, y: .9 }) } }
  for (const r of ramps) for (let k = 0; k < 5; k++) { const t = .25 + k * .22; pearls.push({ s: C.mod(r.s + RAMP.len + 24 * t), d: r.d, y: 2.6 + 9.2 * t - 6.5 * t * t, air: 1 }) }
  for (const [a, b, sd] of P.barrel || []) for (let k = 0; k < 14; k++) { const u = .22 + .56 * k / 13; pearls.push({ s: (a + (b - a) * u) * L, d: sd * (3.6 + 1.6 * Math.sin(k * .9)), wave: 1, y: .9 }) }
  return { ramps, gates, pearls, pods: P.dolphins.map(f => ({ s: f * L })) };
}

export class Rider {
  constructor(o) { Object.assign(this, { x: 0, z: 0, y: 0, h: 0, vx: 0, vz: 0, vy: 0, w: 0, pit: 0, rol: 0, vp: 0, vr: 0, s: 0, d: 0, p: 0, lap: 0, air: 0, wet: true, jump: false, turbo: .35, on: false, fires: 0, trick: null, tricks: 0, airT: 0, streak: 0, best: 0, gates: 0, pearls: 0, dolphin: 0, podT: 0, barrel: 0, crash: 0, out: false, done: 0, wipe: 0, draft: 0, stun: 0, spd: 0, acc: 0, steer: 0, thr: 0, maxV: 0, slot: 0, lat: 0, inn: false, stats: [0, 0, 0] }, o); this.in = { steer: 0, gas: 1, brake: 0, turbo: false, trick: 0 } }
}

export class Race {
  // players: [{ id, name, stats }]; hooks: on.<event>(rider, ...)
  constructor(W, level, players, on = {}, { easy = 0 } = {}) {
    this.W = W; this.C = W.C; this.L = level; this.kind = level.kind || 'race'; this.on = new Proxy(on, { get: (t, k) => t[k] || (() => { }) }); this.t = 0; this.state = 'count'; this.cd = 3.6; this.easy = easy; Object.assign(this, layout(W)); this.laps = level.laps; this.R = rng(level.id * 77 + 5); if (this.kind === 'patrol') this.gates = []; this.clock = this.kind === 'gates' ? level.t0 : 0; this.add = Math.round((this.C.len * level.laps / VMAX * (level.slack || 1) - level.t0) / (this.gates.length * level.laps) * 10) / 10; this.leg = this.kind === 'out' ? this.C.len / 2 : this.C.len;
    const n = players.length, list = [...level.foes.slice(0, Math.max(0, 6 - n)).map((id, i) => ({ id, name: RACERS[id].name, ai: 1, ...RACERS[id], k: i })), ...players.map((p, i) => ({ ...p, human: 1, pi: i }))]; this.r = list.map((o, i) => { const r = new Rider(o), row = Math.floor(i / 3), col = i % 3; const cnt = Math.min(3, list.length - row * 3); r.i = i; r.d = (col - (cnt - 1) / 2) * 6.5; r.s = -9 - (Math.ceil(list.length / 3) - 1 - row) * 9 + 0; if (list.length === 1) { r.d = 0; r.s = -9 } r.p = r.s; const [x, z] = this.C.at(r.s, r.d); r.x = x; r.z = z; r.h = this.C.head(r.s); r.y = this.surf(x, z, r.s, r.d) - REST; r.pd = r.d; r.got = new Uint8Array(this.pearls.length); r.gi = 0; r.line = (this.R() - .5) * 8; if (r.ai) r.turbo = .75; r.wob = this.R() * 9; r.sk = 1; return r });
    this.me = this.r.filter(r => r.human); this.order = [...this.r]; this.pods.forEach(p => { p.on = 0; p.pos = p.s; p.d = 0 }); this.rank(); if (this.kind === 'patrol') this.job = new Rescue(this);
  }
  // height of the water (or ramp, or the wave) at a spot
  surf(x, z, s, d) { const amp = this.W.P.amp; let y = swell(x, z, this.t0 = this.T || 0, amp * this.C.calm(x, z)); const b = this.W.barrel; if (b && s > b.s0 && s < b.s1) { const [a] = b.shape(s); y = Math.max(y * (1 - a * .85), b.floor(s, d)) } return y }
  ramp(s, d) { for (const r of this.ramps) { const u = this.C.wrapD(s - r.s); if (u > 0 && u < RAMP.len && Math.abs(d - r.d) < RAMP.w / 2) return { r, u, y: .05 + RAMP.h * (u / RAMP.len) ** 1.35 } } return null }
  step(dt, T) {
    this.T = T; this.t += dt; if (this.state === 'count') { const a = Math.ceil(this.cd); this.cd -= dt; const b = Math.ceil(this.cd); if (b !== a && b > 0 && b < 4) this.on.count(b); if (this.cd <= 0) { this.state = 'go'; this.t = 0; this.on.go(); for (const r of this.r) if (r.human && r.in.gas > .5) r.turbo = Math.min(1, r.turbo + .1) } }
    if (this.state === 'go' && this.kind === 'gates' && this.me.some(r => !r.done)) { this.clock -= dt; if (this.clock <= 0) { this.clock = 0; this.finish(this.me[0], true) } }
    if (this.job && this.state === 'go') this.job.step(dt);
    for (const r of this.r) { if (r.out && r.gone > 4) continue; if (r.out) r.gone += dt; if (r.ai || r.auto || r.done || r.out) this.think(r, dt); const n = 2; for (let i = 0; i < n; i++) this.ride(r, dt / n) }
    this.bump(); for (const p of this.pods) this.pod(p, dt); this.rank();
  }
  ride(r, dt) {
    const C = this.C, I = r.in, go = this.state !== 'count', st = r.stats; let gas = go && !r.stun ? I.gas : 0, steer = cl(I.steer, -1, 1); if (r.wipe > 0) { r.wipe -= dt; gas = 0; steer = 0; if (r.wipe <= 0) { r.wipe = 0; r.pit = r.rol = 0; r.h = C.head(r.s); r.vx = Math.sin(r.h) * 7; r.vz = Math.cos(r.h) * 7; this.on.back(r) } }
    r.steer = damp(r.steer, steer, 10, dt); r.thr = damp(r.thr, gas, 8, dt);
    const sh = Math.sin(r.h), ch = Math.cos(r.h); let vf = r.vx * sh + r.vz * ch, vl = -r.vx * ch + r.vz * sh;   // forward, and to the right
    // turbo
    const want = go && I.turbo && !r.wipe && !r.done && !r.out; if (want && !r.on && r.turbo > .06 && !r.lock) { r.on = true; r.fires++; this.on.turbo(r) } if (!I.turbo) r.lock = false; if (r.on) { r.turbo -= dt * .235 / (1 + st[2] * .16); if (r.turbo <= 0) { r.turbo = 0; r.lock = true } if (!want || r.turbo <= 0) r.on = false } else if (go) r.turbo = Math.min(1, r.turbo + dt * .012);
    const top = VMAX * (1 + st[0] * .014) * r.sk * (1 + (r.on ? .33 : 0) + r.draft * .07 + (r.boost > 0 ? .16 : 0)); if (r.boost > 0) r.boost -= dt;
    if (r.wet) {
      const a = gas > 0 ? (r.on ? 21 : 12.5) * (1 - (Math.max(0, vf) / (top * Math.max(.15, gas))) ** 2) : -vf * .75; vf += cl(a, -7, 22) * dt; if (I.brake > 0 && go && !r.wipe) vf -= Math.min(Math.max(0, vf - 5), 13 * I.brake * dt); vf -= vf * Math.abs(r.w) * .055 * dt; if (this.job && r.human && go) { const c = this.job.cap(r); if (vf > c) vf = Math.max(c, vf - 15 * dt) }
      const g = 2.5 + st[1] * .22 + (I.brake > 0 ? -.6 : 0); vl *= Math.exp(-g * dt);
      const wm = 1.08 * (1 + st[1] * .03) * ss(.5, 8, Math.abs(vf)) * (I.brake > 0 ? 1.45 : 1) * (r.on ? .84 : 1) * (1 - .12 * ss(14, 32, vf)); let tw = steer * wm; if (r.human && !r.auto && !r.done) { const e = wrap(C.head(r.s + 9) - r.h); tw -= cl(e * .9, -.5, .5) * (1 - Math.abs(steer)) * (this.assist == null ? .55 : this.assist) * (Math.abs(e) < 1.4 ? 1 : 0) } r.w = damp(r.w, tw, 6.5, dt);
    } else { vf -= vf * .02 * dt; r.w = damp(r.w, steer * .42, 3, dt) }
    r.h = wrap(r.h - r.w * dt); { const s2 = Math.sin(r.h), c2 = Math.cos(r.h); r.vx = s2 * vf - c2 * vl; r.vz = c2 * vf + s2 * vl } r.x += r.vx * dt; r.z += r.vz * dt; r.lat = vl; r.spd = vf; r.maxV = Math.max(r.maxV, vf);
    const ps = r.s, q = C.near(r.x, r.z, r.s); r.s = q.s; r.d = q.d; r.p += C.wrapD(q.s - ps);
    // the edges of the course push back
    const i = Math.round(r.s / C.ds) % C.N; let lim = r.d > 0 ? C.bR[i] : C.bL[i]; const b = this.W.barrel; if (b && r.s > b.s0 && r.s < b.s1 && r.d * b.sd > 0) { const c = b.shape(r.s); lim = Math.min(lim, 25 - c[0] * 18.2) } const over = Math.abs(r.d) - lim; if (over > 0) { const sd = Math.sign(r.d), hd = C.head(r.s), nx = Math.cos(hd) * sd, nz = -Math.sin(hd) * sd, vn = -(r.vx * nx + r.vz * nz), wave = b && b.inside(r.s) && sd === b.sd, k = wave ? 3 : Math.min(1, over); r.x += nx * Math.min(over, 3) * (wave ? .15 : .5); r.z += nz * Math.min(over, 3) * (wave ? .15 : .5); if (vn > 0) { const e = wave ? 1.05 : 1.35; r.vx += nx * vn * e; r.vz += nz * vn * e; if (wave) r.h = wrap(r.h + cl(wrap(hd - r.h), -1, 1) * 2.4 * dt); else { r.h = wrap(r.h + cl(wrap(hd - r.h), -1, 1) * Math.min(.5, vn * .05)); if (vn > 3.5 && !(r.hitT > 0)) { r.hitT = .5; const m = cl(1 - vn * .035, .5, 1); r.vx *= m; r.vz *= m; if (vn > 8) r.crash++; this.on.wall(r, vn) } } } } if (r.hitT > 0) r.hitT -= dt;
    // up and down: the hull rides on four points of the surface
    const f = 1.15, e = .62, S2 = Math.sin(r.h), C2 = Math.cos(r.h), Y = (a, c) => this.surf(r.x + S2 * a - C2 * c, r.z + C2 * a + S2 * c, r.s + a, r.d + c), y1 = Y(f, 0), y2 = Y(-f, 0), y3 = Y(0, e), y4 = Y(0, -e); let sy = (y1 + y2 + y3 + y4) / 4, vs = (sy - (r.sy == null ? sy : r.sy)) / dt; r.sy = sy; let sp = Math.atan2(y1 - y2, 2 * f), sr = Math.atan2(y3 - y4, 2 * e);
    const rp = r.jump ? null : this.ramp(r.s + .8, r.d), was = r.wet, vy0 = r.vy; if (rp && (r.onR || rp.u < 4.5)) { if (!r.onR) { r.onR = rp.r; this.on.ramp(r) } const ty = rp.y, slope = RAMP.h * 1.35 / RAMP.len * (rp.u / RAMP.len) ** .35; r.vy = Math.max(r.vy, slope * Math.max(vf, 8)); r.y = Math.max(r.y, ty); r.pit = damp(r.pit, slope, 10, dt); r.rol = damp(r.rol, 0, 8, dt); r.wet = true; if (vf < 13) { r.vx += S2 * 12 * dt; r.vz += C2 * 12 * dt } r.offR = rp.r }
    else if (r.onR) { r.onR = null; const v = Math.max(vf, 12); r.vy = v * RAMP.h * 1.35 / RAMP.len + 3.4 + (r.on ? 1.0 : 0); r.wet = false; r.jump = true; r.air = 0; r.y += .05; this.on.jump(r, true) }
    else {
      const dep = sy - REST - r.y; if (dep > -.02 && r.vy < 6) { const imp = vs - r.vy; if (!r.wet) { r.wet = true; this.land(r, r.air, Math.max(0, -r.vy + vs)) } vs = cl(vs, -9, 9); r.vy += (cl(dep, 0, 1.2) * 92 + (vs - r.vy) * 9) * dt; if (dep > .55) r.y = sy - REST - .55 } else if (dep < -.02) { r.vy -= G0 * dt; if (dep < (vf > 27 ? -.22 : -.34) && r.wet) { r.wet = false; r.air = 0; r.jump = false } else if (r.wet) r.vy -= 26 * dt * ss(-.02, -.2, dep); else if (!r.jump && dep > -1.4) r.vy -= 9 * dt }
      if (r.wet) { const pl = ss(3, 16, vf) * .075 + (r.thr - .5) * .03 + (r.on ? .035 : 0) - (I.brake > 0 ? .06 : 0); r.vp += ((sp + pl - r.pit) * 95 - r.vp * 11) * dt; r.pit += r.vp * dt; const bank = r.w * ss(4, 18, vf) * .40; r.vr += ((-sr * .7 - 0 + bank - r.rol) * 80 - r.vr * 11) * dt; r.rol += r.vr * dt } else { r.vp = r.vr = 0; const tp = cl(Math.atan2(r.vy, Math.max(8, vf)) * .75 + .04, -.42, .6); r.pit = damp(r.pit, tp, 3.2, dt); r.rol = damp(r.rol, r.steer * .30, 4, dt) }
    }
    r.y += r.vy * dt; r.acc = (r.vy - vy0) / dt; if (!isFinite(r.y)) { r.y = 0; r.vy = 0 }
    // in the air
    if (!r.wet) { r.air += dt; if (go && r.air > .25) r.airT += dt; const bk = I.trick; if (bk && !r.trick && r.air > .04 && (r.jump || r.y - sy > .9) && r.vy > -5) { const k = bk === 1 ? r.on || I.turbo ? 'super' : I.brake > 0 ? 'spin' : r.steer > .35 ? 'rollR' : r.steer < -.35 ? 'rollL' : 'flip' : bk; r.trick = { k, t: 0, T: k === 'super' ? .92 : .86 }; this.on.trick(r, k) } } if (r.trick) { r.trick.t += dt / r.trick.T; if (r.trick.t >= 1) { r.did = (r.did || 0) + 1; r.dk = r.trick.k; r.trick = null; this.on.did(r) } } I.trick = 0;
    this.pass(r, ps, dt);
  }
  land(r, air, hit) {
    if (r.trick) { const u = r.trick.t; if (u < .74) { r.trick = null; r.did = 0; r.wipe = 1.55; r.crash++; r.vx *= .3; r.vz *= .3; r.streak = 0; r.on = false; this.on.wipe(r); return } r.did = (r.did || 0) + 1; r.dk = r.trick.k; r.trick = null } if (r.did && this.state !== 'count') { r.tricks += r.did; r.turbo = Math.min(1, r.turbo + .26 * r.did); r.boost = Math.max(r.boost || 0, 1.1 * r.did); this.on.landed(r, r.did, r.dk) } r.did = 0; if (air > .3) { r.vx *= .97; r.vz *= .97; this.on.land(r, cl(hit / 11, .1, 1)) } r.jump = false;
  }
  // everything you ride through
  pass(r, ps, dt) {
    if (this.state !== 'go' || r.done || r.out) return; const C = this.C, mv = C.wrapD(r.s - ps); if (mv > 0) this.gates.forEach((g, i) => { const a = C.wrapD(g.s - ps); if (a > 0 && a <= mv) { if (Math.abs(r.d - g.d) < GATE + (r.human ? this.easy * .9 : 0)) { r.streak++; r.best = Math.max(r.best, r.streak); r.gates++; r.turbo = Math.min(1, r.turbo + (r.streak > 2 ? .17 : .12)); if (this.kind === 'gates' && r.human) this.clock += this.add; this.on.gate(r, i, true) } else { if (r.human && r.streak > 2) this.on.lost(r); r.streak = 0; this.on.gate(r, i, false) } } });
    if (r.human) { for (let i = 0; i < this.pearls.length; i++) { if (r.got[i]) continue; const p = this.pearls[i], a = C.wrapD(p.s - r.s); if (Math.abs(a) > 1.9 || Math.abs(p.d - r.d) > 1.9) continue; const y = p.air ? p.y : p.y + (r.sy || 0); if (Math.abs(y - r.y - .8) > 2.1) continue; r.got[i] = 1; r.pearls++; this.on.pearl(r, i) } }
    // pulled along behind another ski
    let dr = 0; if (r.wet) for (const o of this.r) { if (o === r || o.out && o.gone > 1) continue; const a = C.wrapD(o.s - r.s); if (a > 3 && a < 16 && Math.abs(o.d - r.d) < 1.9 && r.spd > 14) dr = 1 } if (dr && r.human && r.draft < .02) this.on.draft(r); r.draft = damp(r.draft, dr, dr ? 1.4 : 3, dt);
    const b = this.W.barrel; if (b) { const inn = b.inside(r.s) && r.d * b.sd > .8 && r.d * b.sd < 9; if (inn !== r.inn) { r.inn = inn; if (r.human) this.on.wave(r, inn) } if (inn) { r.barrel += dt; r.turbo = Math.min(1, r.turbo + dt * .10); r.boost = Math.max(r.boost || 0, .2) } }
    // a lap; in a knock-out every half lap counts
    const leg = Math.floor((r.p + .001) / this.leg); if (leg > (r.legs || 0)) { r.legs = leg; if (this.kind === 'out') this.cull() }
    const lap = Math.floor((r.p + .001) / C.len); if (lap > r.lap) { r.lap = lap; r.got.fill(0); r.podL = 0; if (r.out || r.done) return; if (lap >= this.laps && this.kind !== 'out') this.finish(r); else this.on.lap(r, lap) }
  }
  cull() { const L = this.r.filter(r => !r.out), n = this.r.length - L.length + 1; if (L.length < 2 || L.filter(r => (r.legs || 0) >= n).length < L.length - 1) return; const o = L.reduce((a, b) => a.p < b.p ? a : b); o.out = true; o.gone = 0; o.place = L.length; this.on.out(o, L.length); if (o.human) this.finish(o, true); const left = L.filter(r => r !== o); if (left.length === 1) this.finish(left[0]) }
  finish(r, fail) { if (r.done) return; r.done = this.t || .01; r.fail = !!fail; r.place = this.kind === 'out' ? this.r.filter(q => !q.out || q === r).length : this.kind === 'gates' || this.job ? 1 : this.r.filter(q => q.done && !q.fail && q !== r).length + 1; r.on = false; if (this.r.length > 1 && r.human && r.place === 1) this.gap = Math.min(...this.r.filter(q => q !== r).map(q => (r.p - q.p) / VMAX)); this.on.finish(r, r.place); if (this.me.every(m => m.done)) this.state = 'over' }
  rank() { this.order.sort((a, b) => (a.out - b.out) || (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.p - a.p)); this.order.forEach((r, i) => { if (r.rank !== i + 1) { const was = r.rank; r.rank = i + 1; if (was && r.human && this.state === 'go') this.on.rank(r, i + 1, was) } }) }
  bump() { const A = this.r; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j]; if (a.out || b.out || Math.abs(a.y - b.y) > 1.3) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d > 2.5 || d < .01) continue; const nx = dx / d, nz = dz / d, o = (2.5 - d) * .5; a.x -= nx * o; a.z -= nz * o; b.x += nx * o; b.z += nz * o; const v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (v <= 0) continue; const k = v * .72, ma = 1 + (a.stats[1] || 0) * .1, mb = 1 + (b.stats[1] || 0) * .1; a.vx -= nx * k / ma; a.vz -= nz * k / ma; b.vx += nx * k / mb; b.vz += nz * k / mb; if (v > 1.5) { this.on.bump(a, b, v) } } }
  // dolphins swim along with whoever comes by
  pod(p, dt) { const C = this.C; let m = null, bd = 1e9; for (const r of this.me) { if (r.done) continue; const a = C.wrapD(r.s - p.s); if (a > -45 && a < 210 && Math.abs(a) < bd) { bd = Math.abs(a); m = r } } if (m && !p.on) { p.on = 1; p.t = 0; p.pos = p.s; p.v = Math.max(18, m.spd); const i = Math.round(p.s / C.ds) % C.N; p.d = cl(m.d + (m.d > 0 ? -7 : 7), -C.bL[i] + 4, C.bR[i] - 4); this.on.pod(p, m) } if (!p.on) return; p.t += dt; if (!m) { p.on = 0; return } const a = C.wrapD(m.s + 5 - p.pos); p.v = damp(p.v, m.spd + cl(a * .8, -7, 7), 3, dt); p.pos = C.mod(p.pos + p.v * dt); for (const r of this.me) { if (r.podL || r.done) continue; const q = Math.hypot(C.wrapD(p.pos - r.s), p.d - r.d); if (q < 9.5) { r.podT += dt; if (r.podT > 1.4) { r.podT = 0; r.podL = 1; r.dolphin++; r.turbo = Math.min(1, r.turbo + .35); r.boost = 1.6; this.on.dolphin(r) } } } }
  // rivals ride the same ski by the same rules; they only choose where to point it
  think(r, dt) {
    if (this.job && !r.done) return this.job.think(r);
    const C = this.C, I = r.in, L = this.L, sp = Math.max(8, r.spd), la = 8 + sp * .62, s = r.s; r.wob += dt; const b = this.W.barrel; let k = 0; for (const o of [10, 22, 36]) k += C.val(C.k, s + o) / 3; const i = Math.round(C.mod(s + la) / C.ds) % C.N, bl = C.bL[i], br = C.bR[i]; let td = (k > 0 ? -1 : 1) * Math.min(1, Math.abs(k) * 55) * (k > 0 ? bl : br) * .55 + r.line + Math.sin(r.wob * .6) * 1.6;
    // some gates, ramps for the brave, the wave wall for everyone who dares
    const skill = r.auto || (r.ai ? r.brave : .8); if (!r.done) { let g = null, gd = 60; for (const q of this.gates) { const a = C.wrapD(q.s - s); if (a > 2 && a < gd) { gd = a; g = q } } if (g && (r.auto || (Math.sin(g.s * 7.3 + r.i * 5) * .5 + .5) < .35 + skill * .35)) td = g.d + Math.sin(r.wob) * .8; for (const q of this.ramps) { const a = C.wrapD(q.s - s); if (a > -RAMP.len && a < 70 && (r.auto || (Math.sin(q.s * 3.1 + r.i * 9 + r.lap) * .5 + .5) < skill)) td = q.d + (r.i % 3 - 1) * 1.2; else if (a > 0 && a < 45 && Math.abs(td - q.d) < 5.5) td = q.d + (td > q.d ? 6.5 : -6.5) } if (b && s > b.s0 - 40 && s < b.s1 - 15) td = b.sd * (skill > .55 ? 3.8 : 1.5) + Math.sin(r.wob * .9 + r.i) * 1.1 }
    for (const o of this.r) if (o !== r && !o.out) { const a = C.wrapD(o.s - s); if (a > 0 && a < 11 && Math.abs(o.d - r.d) < 3 && o.spd < r.spd + 1.5) td += (r.d >= o.d ? 1 : -1) * 3.4 } td = cl(td, -bl + 2.6, br - 2.6); r.td = damp(r.td == null ? r.d : r.td, td, 2.2, dt);
    const [x, z] = C.at(s + la, r.td), e = wrap(Math.atan2(x - r.x, z - r.z) - r.h); I.steer = cl(-e * 3.2 + r.w * .25, -1, 1); I.brake = Math.abs(e) > .75 && r.spd > 14 ? 1 : 0; I.gas = r.done ? .55 : 1; if (r.out) I.gas = .25;
    if (r.done || r.out) { I.turbo = false; r.sk = 1; return } if (r.auto && r.pace) r.sk = r.pace; if (r.ai) { const m = this.me.reduce((a, c) => a.p > c.p ? a : c), gap = r.p - m.p, hold = this.state === 'count' ? 0 : 1; r.sk = (L.ai * r.pace - this.easy * .025) * (1 + cl(-gap / 900, -.055, .05) * hold) * (this.t < 3 ? 1 : 1 + .15 * ss(24, 9, this.t)) } const str = Math.abs(k) < .006 && Math.abs(e) < .25; if (!r.on && r.turbo > (r.ai ? .6 : .4) && str) I.turbo = true; if (r.on && (r.turbo < .06 || Math.abs(k) > .014)) I.turbo = false; if (!r.on && !str) I.turbo = false;
    if (!r.wet && r.jump && !r.trick && !r.did && r.air > .08 && r.air < .3 && (r.tk = r.tk == null ? this.R() < skill : r.tk)) I.trick = ['flip', 'rollL', 'rollR', 'spin', 'super'][Math.floor(this.R() * 5)]; if (r.wet) r.tk = null;
  }
  // how far the extra task has come
  mission(r) { const m = this.L.mis; return { gates: r.gates, tricks: r.tricks, pearls: r.pearls, dolphin: r.dolphin, clean: r.crash ? 0 : 1, streak: r.best, barrel: r.barrel, turbo: r.fires, air: r.airT, all: this.job && !this.job.lost ? this.job.saved : 0, pair: this.job && this.job.pairs, shark: this.job && this.job.scared }[m.k] }
  // stars: 1 through to the next, 2 mission, 4 won it well
  stars(r) { if (this.job) return this.job.stars(r); const k = this.kind, n = r.place; const pass = k === 'race' ? n <= 3 : k === 'duel' ? n === 1 : k === 'out' ? n <= 2 : !r.fail, well = k === 'gates' ? pass && this.clock >= 8 : k === 'duel' ? pass && (this.gap || 0) >= 2 : pass && n === 1; return pass ? 1 | (this.mission(r) >= this.L.mis.n ? 2 : 0) | (well ? 4 : 0) : 0 }
}
