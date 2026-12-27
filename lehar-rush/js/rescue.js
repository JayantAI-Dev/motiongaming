// Lifeguard missions: who needs help, how long they can hold on, picking up, dropping off. No pictures here (see rescue3d.js).
// The jobs: swim (tired tourists, two fit behind you), net (free a dolphin), boat (stop a runaway), and sharks that drift towards a swimmer.
// Picking someone up takes a moment, as it would: stop close by, they swim to the stern, pull themselves up and sit down.
// At a raft the ski is drawn alongside and they step off one at a time.
export const SEATS = 2, REACH = 8.5, DOCK = 8.2, STERN = 2.15, CLIMB = 2.0, STEP = 1.15, BERTH = 4.05;
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const HOLD = { swim: 46, net: 44, boat: 40 };   // seconds before the lifeguard boat has to step in

export class Rescue {
  constructor(race) {
    const L = race.L, C = race.C, P = race.W.P; this.race = race; this.C = C; this.R = race.R; this.saved = 0; this.lost = 0; this.pairs = 0; this.scared = 0; this.open = L.open || 2; this.miss = L.miss == null ? 2 : L.miss; this.hold = (1 + race.easy * .16) * (race.L.hold || 1); this.wait = .6; this.seats = []; this.past = []; this.off = null; this.berth = null;
    this.busy = [...race.ramps.map(r => [r.s - 26, r.s + 60]), ...(P.barrel || []).map(([a, b]) => [a * C.len - 25, b * C.len + 25]), ...P.arch.map(f => [f * C.len - 26, f * C.len + 26])];
    // rafts: a place to bring people, never far ahead
    const n = Math.max(4, Math.round(C.len / 240)); this.rafts = []; for (let i = 0; i < n; i++) { const s = this.free(40 + (i + .35) * C.len / n, 26), d = this.side(s, i % 2 ? 1 : -1, .62); this.raft(s, d) }
    // the jobs, mixed but always in the same order
    const J = []; for (const [k, m] of Object.entries(L.jobs)) for (let i = 0; i < m; i++) J.push(k); for (let i = J.length - 1; i > 0; i--) { const j = Math.floor(this.R() * (i + 1)); [J[i], J[j]] = [J[j], J[i]] } this.todo = J; this.all = []; this.n = J.length + (L.ferry || 0);
    if (L.ferry) { const s = this.free(150, 60), d = this.side(s, 1, .15); const [x, z] = C.at(s, d); this.ferry = { s, d, x, z, h: C.head(s) + .7, sink: 0, T: (L.sinks || 95) * this.hold }; this.raft(this.free(s + 85, 30), this.side(s + 85, -1, .5)); for (let i = 0; i < L.ferry; i++) { const a = i / L.ferry * 6.283 + .4, r = 9.5 + (i % 2) * 2.5; this.put('swim', s + Math.cos(a) * r, d + Math.sin(a) * r, this.ferry.T * (.62 + .38 * (i + 1) / L.ferry)) } }
  }
  raft(s, d) { const [x, z] = this.C.at(s, d); this.rafts.push({ s: this.C.mod(s), d, x, z, h: this.C.head(s), n: 0 }) }
  side(s, sd, f) { const C = this.C, i = Math.round(C.mod(s) / C.ds) % C.N; return sd * Math.min(16, (sd > 0 ? C.bR[i] : C.bL[i]) - 7) * f }
  // the next spot from s on without a ramp, an arch or the big wave
  free(s, m = 12) { const C = this.C; for (let k = 0; k < 90; k++) { const q = C.mod(s); if (!this.busy.some(([a, b]) => C.mod(q - a + m) < C.mod(b - a) + 2 * m) && !(this.rafts || []).some(r => Math.abs(C.wrapD(r.s - q)) < m + 14) && !(this.all || []).some(t => t.on && Math.abs(C.wrapD(t.s - q)) < 26)) return q; s += 9 } return C.mod(s) }
  put(k, s, d, T) { const [x, z] = this.C.at(s, d), t = { k, s: this.C.mod(s), d, d0: d, x, z, h: this.C.head(s) + (k === 'boat' ? 0 : (this.R() - .5) * 5), T, air: T, on: 1, work: 0, id: this.all.length, v: k === 'boat' ? 13.5 + this.R() * 2.5 : k === 'swim' ? this.race.L.drift || 0 : 0 }; this.all.push(t); return t }
  spawn(r) {
    const k = this.todo.shift(), s = this.free(r.s + (k === 'boat' ? 55 : 105) + this.R() * 85), sd = this.R() < .5 ? 1 : -1, t = this.put(k, s, this.side(s, sd, .15 + this.R() * .6), HOLD[k] * this.hold);
    if (k === 'swim' && this.sharks < (this.race.L.sharks || 0)) { t.shark = { a: 62, gone: 0 }; this.sharks++; t.T = t.air = 30 * this.hold } this.race.on.help(t);
  }
  sharks = 0;
  get live() { return this.all.filter(t => t.on) }
  step(dt) {
    const { race, C } = this, r = race.me[0]; if (r.done) return; const live = this.live; this.wait -= dt; if (this.todo.length && this.wait <= 0 && live.length < this.open + (this.ferry && live.some(t => t.T > 50) ? 3 : 0)) { this.spawn(r); this.wait = 3.5 }
    if (this.ferry) this.ferry.sink = Math.min(1, this.ferry.sink + dt / this.ferry.T);
    for (const t of live) {
      const dist = Math.hypot(t.x - r.x, t.z - r.z); if (!t.st) t.air -= dt;
      if (t.v && !t.st) { t.s = C.mod(t.s + t.v * dt); if (t.k === 'boat') t.d = cl(t.d0 + Math.sin(t.air * .55 + t.id) * 6, -this.side(t.s, -1, -1), this.side(t.s, 1, 1)); [t.x, t.z] = C.at(t.s, t.d); if (t.k === 'boat') t.h = C.head(t.s) + Math.cos(t.air * .55 + t.id) * -.18 }
      if (t.shark) { const q = t.shark; if (q.gone) q.gone += dt; else { q.a = 6 + 56 * Math.max(0, t.air / t.T); const s = t.s - q.a, d = t.d + Math.sin(t.air * .8) * 2.2, [x, z] = C.at(s, d); q.h = Math.atan2(x - (q.x == null ? x - 1 : q.x), z - (q.z == null ? z : q.z)); q.x = x; q.z = z; if (Math.hypot(x - r.x, z - r.z) < 7) { q.gone = .01; this.scared++; t.air = t.T = t.T * 1.1; r.turbo = Math.min(1, r.turbo + .3); race.on.scare(r, t) } } }
      if (t.air <= 0) { t.on = 0; t.lost = 1; t.q = 0; this.past.push(t); this.lost++; race.on.missed(t); continue }
      if (t.k === 'swim') this.swimmer(t, r, dist, dt);
      else { const near = dist < (t.k === 'net' ? 6.5 : 8); t.work = near ? t.work + dt / (t.k === 'net' ? 1.2 : 2) : Math.max(0, t.work - dt * .25); if (near && !t.was) race.on.work(r, t); t.was = near; if (t.work >= 1) { t.on = 0; t.done = 1; t.q = 0; this.past.push(t); this.saved++; r.turbo = Math.min(1, r.turbo + .35); race.on.helped(r, t) } }
    }
    // whoever is behind us now: a stopped boat glides to rest, a missed swimmer waits for the lifeguard boat
    for (const t of this.past) { t.q += dt; if (t.k === 'boat' && t.done) { t.v *= Math.exp(-.9 * dt); t.s = C.mod(t.s + t.v * dt); [t.x, t.z] = C.at(t.s, t.d) } }
    this.dock(r, dt);
    for (const f of this.rafts) { if (this.berth && this.berth.f === f) continue; const dx = r.x - f.x, dz = r.z - f.z, q = Math.hypot(dx, dz); if (q < 4.3 && q > .01) { r.x += dx / q * (4.3 - q); r.z += dz / q * (4.3 - q); const v = (r.vx * dx + r.vz * dz) / q; if (v < 0) { r.vx -= dx / q * v * 1.2; r.vz -= dz / q * v * 1.2 } } }
    if (this.ferry) { const F = this.ferry, s = Math.sin(F.h), k = Math.cos(F.h), dx = r.x - F.x, dz = r.z - F.z, a = (dx * s + dz * k) / 9.2, b = (-dx * k + dz * s) / 4, q = Math.hypot(a, b); if (q < 1 && q > .01) { const nx = a / 9.2 * s - b / 4 * k, nz = a / 9.2 * k + b / 4 * s, n = Math.hypot(nx, nz), v = (r.vx * nx + r.vz * nz) / n; r.x += nx / n * (1 - q) * 4; r.z += nz / n * (1 - q) * 4; if (v < 0) { r.vx -= nx / n * v * 1.2; r.vz -= nz / n * v * 1.2 } } }
    if (this.lost > this.miss) race.finish(r, true); else if (this.saved + this.lost >= this.n) race.finish(r);
  }
  back(t) { t.st = 0; const q = this.C.near(t.x, t.z, t.s); t.s = this.C.mod(q.s); t.d = t.d0 = q.d }
  // st 0 = waiting, 1 = swimming to the stern, 2 = climbing on (u 0..1)
  swimmer(t, r, dist, dt) {
    const { race } = this, taken = (r.load || 0) + this.live.filter(q => q !== t && q.st).length;
    if (!t.st) {
      if (dist < REACH && r.wet && taken < SEATS && !this.berth) { if (r.spd < 5.5 && !r.on) { t.st = 1; t.u = 0; race.on.come(r, t) } else if (dist < 5 && r.spd > 9 && !(t.fast > race.t)) { t.fast = race.t + 4; race.on.fast(r, t) } } else if (dist < 6.5 && (r.load || 0) >= SEATS && !(t.fast > race.t)) { t.fast = race.t + 6; race.on.full(r) } return;
    }
    const s = Math.sin(r.h), k = Math.cos(r.h), dx = t.x - r.x, dz = t.z - r.z, f = dx * s + dz * k, l = -dx * k + dz * s;   // ahead, and to the right
    if (t.st === 1) {
      if (dist > 13 || r.spd > 8.5) { this.back(t); return } const sd = l < 0 ? -1 : 1, wide = f > -1.7 && Math.abs(l) < 1.35, back = STERN + (this.live.some(q => q !== t && (q.st === 2 || q.st === 1 && q.id < t.id)) ? 1.5 : 0), tf = f > -1.5 ? (wide ? f : -back) : -back, tl = f > -1.5 ? sd * 1.55 : 0, ax = (tf - f) * s - (tl - l) * k, az = (tf - f) * k + (tl - l) * s, D = Math.hypot(ax, az), v = Math.min(2.3 * dt, D); if (D > .001) { t.x += ax / D * v; t.z += az / D * v; t.h = Math.atan2(ax, az) }
      if (Math.abs(f + STERN) < .35 && Math.abs(l) < .4 && r.spd < 4 && !this.live.some(q => q.st === 2)) { t.st = 2; t.u = 0; t.seat = r.load || 0; race.on.grab(r, t) }
    } else {
      t.x = r.x - s * STERN; t.z = r.z - k * STERN; if (r.spd > 7.5 && t.u < .8) { this.back(t); race.on.slip(r, t); return } t.u += dt / CLIMB; if (t.u >= 1) { t.on = 0; t.up = 1; t.st = 0; this.seats.push(t); r.load = this.seats.length; if (r.load === SEATS) this.pairs++; race.on.aboard(r, t, r.load) }
    }
  }
  // draws the ski alongside the raft and lets people step off
  dock(r, dt) {
    const wr = a => Math.atan2(Math.sin(a), Math.cos(a)); if (this.berth && (r.on || !r.load && !this.off)) this.berth = null;
    if (r.load && !this.berth && !r.on && r.wet && r.spd < 6 && !this.live.some(q => q.st === 2)) for (const f of this.rafts) if (Math.hypot(f.x - r.x, f.z - r.z) < DOCK) { const s = Math.sin(f.h), k = Math.cos(f.h), l = -(r.x - f.x) * k + (r.z - f.z) * s, sd = l < 0 ? -1 : 1; this.berth = { f, sd, x: f.x - sd * BERTH * k, z: f.z + sd * BERTH * s, h: Math.abs(wr(r.h - f.h)) < 1.7 ? f.h : f.h + Math.PI, n: 0 }; this.race.on.dock(r, f); break }
    const b = this.berth; if (!b) { this.off = null; return } const e = 1 - Math.exp(-2.6 * dt), D = Math.hypot(b.x - r.x, b.z - r.z); r.x += (b.x - r.x) * e; r.z += (b.z - r.z) * e; r.h = wr(r.h + wr(b.h - r.h) * e); const q = Math.exp(-5 * dt); r.vx *= q; r.vz *= q; r.w *= q;
    if (this.off) { this.off.u += dt / STEP; if (this.off.u >= 1) { this.off = null; b.f.n++; b.n++; this.saved++; r.turbo = Math.min(1, r.turbo + .3); if (!r.load) { this.race.on.safe(r, b.n, b.f); this.berth = null } } } else if (D < .7 && Math.abs(wr(b.h - r.h)) < .3 && r.load) { const t = this.seats.pop(); r.load = this.seats.length; this.off = { t, f: b.f, u: 0, sd: b.sd, seat: r.load }; this.race.on.stepoff(r, t) }
  }
  // how far along the course; behind counts as further, because you have to turn
  way(r, s) { const a = this.C.wrapD(s - r.s); return a > -4 ? a : 40 - a * 1.2 }
  // where to go next: for the arrow and for the automatic rider
  goal(r) {
    let b = null, bd = 1e9; if ((r.load || 0) < SEATS) for (const t of this.live) { const w = Math.max(0, this.way(r, t.s)) - Math.max(0, 32 - t.air) * 9 + t.id * .01; if (w < bd) { bd = w; b = t } } else for (const t of this.live) if (t.k !== 'swim') { const w = this.way(r, t.s); if (w < bd) { bd = w; b = t } }
    if (r.load) for (const f of this.rafts) { const w = this.way(r, f.s) + (r.load < SEATS ? 12 : 0); if (w < bd) { bd = w; b = f } } return b;
  }
  // the engine eases off by itself when you point at someone who needs help, so every way of steering can stop. The turbo overrides it.
  cap(r) {
    if (r.on || r.done) return 99; if (this.berth) return 0; let c = 99; const busy = this.live.some(t => t.st); if (busy) return .15; const s = Math.sin(r.h), k = Math.cos(r.h), see = (x, z, near, v, reach) => { const dx = x - r.x, dz = z - r.z, f = dx * s + dz * k, l = Math.abs(dz * s - dx * k); if (f > -near && f < 60 && l < reach) c = Math.min(c, Math.sqrt(v * v + 2 * 7.5 * Math.max(0, f - near * .5))) };
    for (const t of this.live) { if (t.k === 'swim' && (r.load || 0) < SEATS) see(t.x, t.z, 5.4, .7, 6.5); else if (t.k === 'net') see(t.x, t.z, 6, 5, 8.5); else if (t.k === 'boat') { const dx = t.x - r.x, dz = t.z - r.z, f = dx * s + dz * k; if (Math.hypot(dx, dz) < 16) c = Math.min(c, t.v + cl((f + 1) * .9, -4, 12)) } }
    if (r.load) for (const f of this.rafts) see(f.x, f.z, 9, 4, 11); return c;
  }
  think(r) {
    const C = this.C, g = this.goal(r), I = r.in; if (this.berth || this.live.some(t => t.st)) { I.gas = 1; I.steer = 0; I.brake = 0; I.turbo = false; return } if (r.pace) r.sk = r.pace; I.gas = 1; I.brake = 0; I.turbo = false; if (!g) { const [x, z] = C.at(r.s + 22, 0), e = wrap(Math.atan2(x - r.x, z - r.z) - r.h); I.steer = cl(-e * 2.6 + r.w * .25, -1, 1); return }
    const a = C.wrapD(g.s - r.s); let x, z; const off = g.n != null ? (r.d > g.d ? 5.5 : -5.5) : g.k === 'swim' ? (r.d > g.d ? 1.8 : -1.8) : r.d > g.d ? 3 : -3; if (a > 24) { const u = cl(24 / a, 0, 1); [x, z] = C.at(r.s + 20, r.d + (g.d + off - r.d) * Math.max(.35, u)) } else if (a < -26) [x, z] = C.at(r.s - 20, cl(r.d, -8, 8)); else [x, z] = C.at(g.s, g.d + off); const e = wrap(Math.atan2(x - r.x, z - r.z) - r.h); I.steer = cl(-e * 3 + r.w * .25, -1, 1); I.brake = Math.abs(e) > .8 && r.spd > 8 ? 1 : 0; I.turbo = r.on ? a > 45 && r.turbo > .08 : a > 95 && r.turbo > .3 && Math.abs(e) < .25;
  }
  stars(r) { return r.fail ? 0 : 1 | (this.race.mission(r) >= this.race.L.mis.n ? 2 : 0) | (r.done <= this.race.L.par ? 4 : 0) }
}
