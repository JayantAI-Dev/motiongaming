// The rules of one night, without any pictures: Billi, guards that see, hear, remember and forget, cameras, beams, light.
import { Grid, C, cl, damp, wrap, NOISE } from './grid.js?v=2';
const H2 = Math.hypot, TAU = Math.PI * 2;
export const SNEAK = 1.95, RUN = 4.3, TORCH = .44, TORCH_R = 8.5, WIDE = 1.2;
export class Heist {
  // lux(x, z) -> [moon, lamps] measured from the baked picture; on(event, ...) tells the show and the sound
  constructor(place, L, on = () => { }, lux = null) {
    this.P = place; this.L = L; this.on = on; this.seed = L.seed || L.id * 77 + 5; const vd = place.doors.find(d => d.vault);
    this.grid = new Grid(place, { closed: [...(L.closed || []), ...(vd ? [vd.id] : [])] }); this.lux = lux || this.guess.bind(this); this.dark = L.dark == null ? 1 : L.dark;
    this.lamp = place.rooms.map(r => (L.lit || []).includes(r.id) ? 1 : 0); this.lampT = this.lamp.slice(); this.base = this.lamp.slice(); this.t = 0; this.spots = 0; this.caught = 0; this.fooled = 0; this.thrown = 0; this.stood = 0; this.state = 'go'; this.alarm = 0; this.step_ = 0;
    const e = place.doors.find(d => d.id === L.exit); this.exit = { x: e.a === 'x' ? (e.x < 9 ? e.x + 1.1 : e.x - 1.1) : e.x, z: e.a === 'z' ? (e.z < 9 ? e.z + 1.1 : e.z - 1.1) : e.z, d: e };
    this.me = { x: L.start[0], z: L.start[1], a: L.start[2], v: 0, run: false, vis: 0, lit: 0, st: null, step: 0, hid: 0 }; this.coins = L.coins || 0; this.gulal = L.gulal || 0; this.fly = []; this.dust = [];
    this.pages = L.mis && L.mis.at ? L.mis.at.map(p => { const [x, z] = this.grid.near(...p); return { x, z, got: 0 } }) : []; this.tasks = L.tasks.map(t => ({ ...t, done: 0, open: 0, got: [] })); this.ti = 0;
    this.guards = L.guards.map((g, i) => this.makeGuard(g, i)); this.cams = (L.cams || []).map(c => ({ ...c, m: 0, off: 0, a0: c.a })); this.lasers = (L.lasers || []).map(l => ({ on: 1, off: 0, ph: 0, ...l, live: 1, show: 0, dead: 0 })); this.fuses = (L.fuses || []).map(f => ({ ...f, left: 0 }));
    this.save();
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647 }
  makeGuard(g, i) { const path = g.path.map(q => this.grid.free(q[0], q[1]) ? q : [...this.grid.near(q[0], q[1]), ...q.slice(2)]), p = path[0]; return { i, who: g.who, sharp: g.sharp ? 1.35 : 1, path, x: p[0], z: p[1], a: p[3] ?? 0, v: 0, st: g.sleep ? 'sleep' : 'walk', sleep: !!g.sleep, wp: 0, wait: g.sleep ? 1e9 : p[2] || 0, way: null, m: 0, cool: 0, last: null, t: 0, look: 0, fooled: {}, peer: 0, step: 0 } }
  save() { this.cp = { x: this.me.x, z: this.me.z, a: this.me.a, ti: this.ti, coins: Math.max(this.coins, Math.min(2, this.L.coins || 0)), gulal: this.gulal } }
  // back to the last safe point after being caught
  retry() { const c = this.cp, m = this.me; Object.assign(m, { x: c.x, z: c.z, a: c.a, v: 0, st: null, vis: 0 }); this.coins = c.coins; this.gulal = Math.max(c.gulal, Math.min(2, this.L.gulal || 0)); this.guards = this.L.guards.map((g, i) => this.makeGuard(g, i)); for (const k of this.cams) { k.m = 0; k.off = 0 } for (const f of this.fuses) f.left = 0; this.lampT = this.base.slice(); this.alarm = 0; this.state = 'go'; this.fly = []; if (this.tasks[this.ti - 1]?.alarm) { // the second try at the escape starts with everybody at the far end of their round
      const e = this.cp; for (const g of this.guards) { let b = 0; g.path.forEach((p, i) => { if (H2(p[0] - e.x, p[1] - e.z) > H2(g.path[b][0] - e.x, g.path[b][1] - e.z)) b = i }); [g.x, g.z] = g.path[b]; g.wp = b } this.panic() } }
  // rough light for tests without the baked picture
  guess(x, z) { let m = .06, l = 0; const i = this.grid.roomAt(x, z), R = this.P.rooms[i]; if (!R) return [0, 0]; const [mx, , mz] = this.P.moon, h = this.P.wallH; for (const s of R.sky) { const a = x - mx * h, b = z - mz * h; if (a > s[0] && a < s[2] && b > s[1] && b < s[3]) m = .85 } for (const q of R.lamps) l += .75 / (1 + (H2(x - q[0], z - q[1]) / 2.6) ** 2); return [m, Math.min(1, l)] }
  light(x, z) { const [m, l] = this.lux(x, z), r = this.grid.roomAt(x, z); return cl(m * this.dark + l * (this.lamp[r] || 0)) }
  get task() { return this.tasks[this.ti] || null }
  get goal() { const t = this.task; return t ? { x: t.x, z: t.z, t: t.t, k: t.k } : { x: this.exit.x, z: this.exit.z, t: this.finale ? 'Run for the drain!' : 'Slip out through the door', k: 'exit' } }

  // what the action button would do here
  act() {
    const m = this.me; if (m.st) return { k: 'down', t: 'Step down' }; const t = this.task, d = (o, r) => H2(o.x - m.x, o.z - m.z) < r; if (t && d(t, 1.15)) return { k: t.k, t: { take: 'Take it', safe: t.vault ? 'Listen to the door' : 'Listen to the safe', swap: 'Pour the sand' }[t.k], task: t };
    for (const f of this.fuses) if (!f.left && d(f, 1.2)) return { k: 'fuse', t: 'Pull the fuse', f }; let b = null, bd = 1.55; for (const s of this.grid.solids) if (s.stand) { const q = H2(s.x - m.x, s.z - m.z); if (q < bd) { bd = q; b = s } } return b ? { k: 'statue', t: 'Be a statue', s: b } : null;
  }
  use() {
    const a = this.act(), m = this.me; if (!a || this.state !== 'go') return null;
    if (a.k === 'statue') { if (this.guards.some(g => g.st === 'chase' && g.see)) { this.on('nostatue'); return null } m.st = { s: a.s, t: 0, bal: 0, bv: 0, from: [m.x, m.z] }; m.x = a.s.x; m.z = a.s.z; m.v = 0; this.stood++; this.on('statue') }
    else if (a.k === 'down') this.down();
    else if (a.k === 'fuse') { a.f.left = a.f.t; for (const r of a.f.rooms) { const i = this.P.rooms.findIndex(q => q.id === r); this.lampT[i] = 0 } for (const c of this.cams) if (a.f.rooms.includes(c.room)) c.off = a.f.t; for (const l of this.lasers) if (a.f.rooms.includes(l.room)) l.dead = a.f.t; this.on('fuse', a.f); const g = this.nearest(a.f.x, a.f.z, 16); if (g) setTimeoutSim(this, 4, () => this.call(g, a.f.x, a.f.z)) }
    else if (a.k === 'take') { this.finish(a.task) }
    return a;
  }
  // Nani's tricks from the van: dark in one room for a while, or a telephone that rings until somebody comes
  cutLights(i, sec = 9) { const r = this.P.rooms[i]; if (!r || this.state !== 'go') return false; this.lampT[i] = 0; for (const c of this.cams) if (c.room === r.id) c.off = Math.max(c.off, sec); setTimeoutSim(this, sec, () => { if (!this.fuses.some(f => f.left && f.rooms.includes(r.id))) this.lampT[i] = this.alarm > 0 ? 1 : this.base[i] }); this.on('fuse', { x: (r.r[0] + r.r[2]) / 2, z: (r.r[1] + r.r[3]) / 2 }, 1); return true }
  ringPhone(i) { const r = this.P.rooms[i]; if (!r || this.state !== 'go') return false; const [x, z] = this.grid.near((r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2); this.on('phone', x, z); for (let k = 0; k < 3; k++) setTimeoutSim(this, .1 + k * 1.6, () => { this.on('noise', x, z, 6, 'phone'); if (!k) { const g = this.nearest(x, z, 18); if (g) this.call(g, x, z) } }); return true }
  // a safe or a swap was finished by the player's hands
  finish(t) { if (t.done) return; t.done = 1; this.ti++; this.on('got', t); if (t.vault) this.openVault(); this.save(); if (t.alarm) { this.finale = 1; this.panic() } }
  openVault() { const d = this.P.doors.find(q => q.vault); this.grid.fill(...[d.x - .5, d.z - d.w / 2, d.x + .5, d.z + d.w / 2], 0); this.grid.clear(); this.vault = 1 }
  panic() { this.alarm = 1e9; const w = this.P.doors.find(q => q.id === this.L.hatch); if (w && !this.hatch) { this.hatch = w; this.grid.open(w) } // Nani opens a way out
    this.on('alarm', this.me.x, this.me.z, 1); this.P.rooms.forEach((r, i) => { this.lampT[i] = .35 }); const d = this.P.doors.find(q => q.vault), far = this.guards.slice().sort((a, b) => H2(a.x - d.x, a.z - d.z) - H2(b.x - d.x, b.z - d.z)); far.forEach((g, i) => { g.sleep = false; this.call(g, d.x - 1.2, d.z, 1); g.pause = 2 + i * 2 }) }
  down(fall) { const m = this.me, s = m.st; if (!s) return; [m.x, m.z] = this.grid.free(...s.from) ? s.from : this.grid.near(...s.from); m.st = null; this.on('down', fall); if (fall) this.noise(m.x, m.z, 6.5, 'fall') }
  nearest(x, z, far = 99) { let b = null, bd = far; for (const g of this.guards) { if (g.sleep || g.st === 'chase') continue; const d = H2(g.x - x, g.z - z); if (d < bd) { bd = d; b = g } } return b }
  call(g, x, z, hot) { if (g.sleep || g.st === 'chase') return; g.st = 'check'; g.t = 0; g.arr = 0; g.base = null; g.pause = hot ? .1 : .55; g.last = [x, z]; g.way = null; g.stare = hot ? 2 : 2.6; this.on('huh', g) }
  toss(x, z) { if (this.state !== 'go' || this.me.st || this.coins < 1) return false; const m = this.me; this.coins--; this.thrown++; this.fly.push({ k: 'coin', x0: m.x, z0: m.z, x, z, t: 0, d: .35 + H2(x - m.x, z - m.z) * .055 }); m.a = Math.atan2(x - m.x, z - m.z); this.on('toss'); return true }
  puff() { if (this.state !== 'go' || this.gulal < 1) return false; this.gulal--; const m = this.me, x = m.x + Math.sin(m.a) * 1.8, z = m.z + Math.cos(m.a) * 1.8; this.dust.push({ x, z, t: 0, d: 9 }); this.on('puff', x, z); return true }
  // where a throw in this direction would land
  aim(a, far = 6) { const m = this.me, d = Math.max(.6, this.grid.ray(m.x, m.z, a, far, 1.9) - .35); return [m.x + Math.sin(a) * d, m.z + Math.cos(a) * d] }
  noise(x, z, r, k) {
    this.on('noise', x, z, r, k); if (this.quiet) return; for (const g of this.guards) { const d = H2(g.x - x, g.z - z), thru = this.grid.sees(g.x, g.z, 2.2, x, z, 2.2) ? 1 : .62; if (d > r * thru * (g.sleep ? .8 : 1) * (g.sharp > 1 ? 1.15 : 1)) continue;
      if (g.sleep) { g.snore = (g.snore || 0) + (k === 'step' ? .34 : 1); this.on('stir', g); if (g.snore >= 1) { g.sleep = false; g.st = 'walk'; g.wait = 3; g.path = [[g.x, g.z, 6, g.a], [g.x, g.z, 6, g.a + 2]]; this.call(g, x, z) } continue }
      if (g.st === 'chase') { if (!g.see) g.last = [x, z] } else if (k === 'step') { g.m = Math.min(.7, g.m + .22); if (g.st !== 'check' || H2(g.last[0] - x, g.last[1] - z) > 1.5) { if (g.m > .4) this.call(g, x, z); else { g.turn = Math.atan2(x - g.x, z - g.z); g.hold = .9 } } } else this.call(g, x, z) }
  }
  // how fast this guard's suspicion grows right now
  eye(g) {
    const m = this.me, dx = m.x - g.x, dz = m.z - g.z, d = H2(dx, dz); if (g.sleep || d > 13) return 0; const off = Math.abs(wrap(Math.atan2(dx, dz) - g.a - (g.look || 0))), hb = m.st ? 1.7 : m.run ? 1.5 : .95; let r = 0;
    if (off < TORCH && d < TORCH_R) r = 4.2 - 2.9 * d / TORCH_R; const far = 1.9 + 8 * m.lit; if (off < WIDE && d < far) r = Math.max(r, (2.6 - 1.8 * d / far) * (.3 + m.lit)); if (d < 1.15 && (off < 1.7 || m.run)) r = Math.max(r, 3); if (!r) return 0;
    if (!this.grid.sees(g.x, g.z, 1.65, m.x, m.z, hb)) return 0; if (m.st) { g.near = 1; return m.st.t < .5 ? r * .4 : 0 } return r * g.sharp * (g.st === 'check' ? 1.25 : 1);
  }
  // in: { x, z } wish -1..1, run, bal (statue balance push)
  step(dt, I) {
    if (this.state !== 'go') return; this.t += dt; const m = this.me, G = this.grid; runTimers(this);
    // ---- lights, fuses, beams
    this.lamp.forEach((v, i) => { const w = this.lampT[i]; this.lamp[i] = w > v ? Math.min(w, v + dt * 3) : Math.max(w, v - dt * 9) });
    for (const f of this.fuses) if (f.left) { f.left = Math.max(0, f.left - dt); if (!f.left) { for (const r of f.rooms) { const i = this.P.rooms.findIndex(q => q.id === r); this.lampT[i] = this.base[i] } this.on('power', f) } }
    if (this.alarm > 0 && this.alarm < 1e8) { this.alarm -= dt; if (this.alarm <= 0) { this.lampT = this.base.map((b, i) => this.fuses.some(f => f.left && f.rooms.includes(this.P.rooms[i].id)) ? 0 : b); this.on('calm') } }
    // ---- Billi
    if (m.st) { const s = m.st; s.t += dt; m.v = 0; const near = Math.min(...this.guards.map(g => g.near ? H2(g.x - m.x, g.z - m.z) : 99)); const push = cl(1.5 - near / 9, .35, 1.25); s.bv += (Math.sin(this.t * 1.7 + 1) * .9 + Math.sin(this.t * 2.9 + 4) * .8 + s.bal * .75) * push * dt; s.bv += cl(I.bal ?? I.x ?? 0, -1, 1) * 3.4 * dt; s.bv *= Math.exp(-1.6 * dt); s.bal += s.bv * dt; if (s.t < .7) { s.bal = 0; s.bv = 0 } if (Math.abs(s.bal) > 1) this.down(true); else if (I.off) this.down() }
    else { let l = H2(I.x || 0, I.z || 0); if (l > 1) l = 1; const busy = this.busy; const want = l < .12 || busy ? 0 : (I.run ? RUN : SNEAK) * (I.run ? 1 : Math.min(1, .35 + l * .75)); m.run = !!I.run && want > 0; m.v = damp(m.v, want, want > m.v ? 9 : 14, dt); if (l > .12 && !busy) m.a += wrap(Math.atan2(I.x, I.z) - m.a) * (1 - Math.exp(-14 * dt)); if (m.v > .05) { const w = G.move(m, Math.sin(m.a) * m.v * dt, Math.cos(m.a) * m.v * dt); m.step += w; m.v = Math.min(m.v, w / dt + .4); if (m.step > (m.run ? 1.15 : .72)) { m.step = 0; const f = G.floor(m.x, m.z), r = NOISE[f][m.run ? 1 : 0]; this.on('foot', f, m.run); this.noise(m.x, m.z, r, 'step') } } }
    m.lit = this.light(m.x, m.z); m.room = G.roomAt(m.x, m.z);
    // ---- things in the air
    for (const c of this.fly) { c.t += dt; if (c.t >= c.d && !c.hit) { c.hit = 1; c.rest = 6; this.on('coin', c.x, c.z); this.noise(c.x, c.z, 8.5, 'coin') } if (c.hit) c.rest -= dt } this.fly = this.fly.filter(c => !c.hit || c.rest > 0); for (const d of this.dust) d.t += dt; this.dust = this.dust.filter(d => d.t < d.d);
    // ---- guards
    let top = 0; for (const g of this.guards) { this.guard(g, dt); top = Math.max(top, g.sleep ? 0 : g.m) } if (this.state !== 'go') return;
    // ---- cameras and beams
    for (const c of this.cams) { c.off = Math.max(0, c.off - dt); c.a = c.a0 + Math.sin(this.t / c.period * TAU + (c.ph || 0)) * c.sweep; if (c.off) { c.m = 0; continue } const dx = m.x - c.x, dz = m.z - c.z, d = H2(dx, dz); const see = !m.st && d < c.range && Math.abs(wrap(Math.atan2(dx, dz) - c.a)) < .4 && G.sees(c.x, c.z, 2.6, m.x, m.z, 1) && !this.quiet; c.m = cl(c.m + (see ? dt / .75 : -dt * .7)); if (see && c.m < .1) this.on('camsee', c); top = Math.max(top, c.m); if (c.m >= 1 && !(this.alarm > 8)) this.trip('cam', c) }
    for (const l of this.lasers) { l.dead = Math.max(0, l.dead - dt); const p = (this.t + l.ph) % (l.on + l.off || 1); l.live = !l.dead && (l.off ? p < l.on : 1) && !this.finale; const s = l.slide ? (1 - Math.cos(this.t / l.slide[2] * TAU)) / 2 : 0; l.ox = l.slide ? l.slide[0] * s : 0; l.oz = l.slide ? l.slide[1] * s : 0; const near = this.dust.some(d => d.t < 8 && segDist(d.x, d.z, l) < 3.6); l.show = damp(l.show, l.hidden ? near ? 1 : 0 : 1, 6, dt); if (l.live && !m.st && segDist(m.x, m.z, l) < .26 && !this.quiet) { if (!(this.alarm > 8.5)) this.trip('laser', l) } }
    m.vis = cl(Math.max(m.lit, this.inTorch() ? 1 : 0)); this.heat = top;
    // ---- pages and the way out
    for (const p of this.pages) if (!p.got && H2(p.x - m.x, p.z - m.z) < .8) { p.got = 1; this.on('page', this.pages.filter(q => q.got).length) }
    if (!this.task && H2(this.exit.x - m.x, this.exit.z - m.z) < 1) { this.state = 'won'; this.on('won') }
  }
  inTorch() { const m = this.me; return this.guards.some(g => !g.sleep && H2(g.x - m.x, g.z - m.z) < TORCH_R && Math.abs(wrap(Math.atan2(m.x - g.x, m.z - g.z) - g.a - g.look)) < TORCH && this.grid.sees(g.x, g.z, 1.3, m.x, m.z, .9)) }
  trip(k, o) { this.spots++; const m = this.me; this.alarm = 10; const r = m.room; if (r >= 0) this.lampT[r] = 1; this.on('alarm', m.x, m.z, 0, k); for (const g of this.guards) if (H2(g.x - m.x, g.z - m.z) < 20) { if (g.sleep) { g.sleep = false; g.st = 'walk' } this.call(g, m.x, m.z, 1) } }
  guard(g, dt) {
    const m = this.me, G = this.grid; g.near = 0; if (g.sleep) { g.snore = Math.max(0, (g.snore || 0) - dt * .06); g.v = 0; return } const r = this.quiet ? 0 : this.eye(g); g.see = r > 0;
    if (r > 0) { g.m = Math.min(1, g.m + r * dt * (g.st === 'chase' ? 9 : 1)); g.cool = .7; g.last = [m.x, m.z] } else { g.cool -= dt; if (g.cool < 0 && g.st !== 'chase') g.m = Math.max(0, g.m - dt * .34) }
    if (g.m >= 1 && g.st !== 'chase') { if (!this.finale) this.spots++; g.st = 'chase'; g.lost = 0; g.way = null; this.on('spotted', g); for (const o of this.guards) if (o !== g && !o.sleep && o.st !== 'chase' && H2(o.x - g.x, o.z - g.z) < 13) this.call(o, m.x, m.z, 1) }
    else if (g.m > .42 && g.st === 'walk') { this.call(g, ...g.last) }
    let to = null, sp = 0, face = null; g.t += dt;
    if (g.st === 'walk') {
      // a new statue is worth a second look
      if (g.near && m.st && m.st.t > .6 && H2(m.x - g.x, m.z - g.z) < 3.4 && !g.fooled[m.st.s.x + '/' + m.st.s.z]) { g.fooled[m.st.s.x + '/' + m.st.s.z] = 1; g.peer = 2.6; this.on('peer', g) }
      if (g.peer > 0) { g.peer -= dt; face = Math.atan2(m.x - g.x, m.z - g.z); if (!m.st) g.peer = 0; else if (g.peer <= 0) { this.fooled++; this.on('fooled', g) } }
      else if (g.hold > 0) { g.hold -= dt; face = g.turn } else { const p = g.path[g.wp]; if (H2(p[0] - g.x, p[1] - g.z) < .22) { if (p[3] != null) face = p[3]; g.idle = (g.idle || 0) + dt; if (g.idle >= g.wait) { g.idle = 0; g.wp = (g.wp + 1) % g.path.length; g.wait = g.path[g.wp][2] || 0; g.way = null } } else { to = p; sp = 1.25 } }
    } else if (g.st === 'check') { // walk over to what I heard or half saw, look round, go back
      if (g.t < g.pause) face = Math.atan2(g.last[0] - g.x, g.last[1] - g.z); else if (!g.arr && H2(g.last[0] - g.x, g.last[1] - g.z) > .8 && g.t < 16) { to = g.last; sp = this.alarm > 0 ? 2.8 : 1.7 } else { g.arr = g.arr || g.t; face = g.base == null ? (g.base = g.a) : g.base + Math.sin((g.t - g.arr) * 2.1) * 1.25; if (g.t - g.arr > g.stare) { g.st = 'walk'; g.arr = 0; g.base = null; g.way = null; g.m = Math.min(g.m, .15); this.on('giveup', g) } }
    } else if (g.st === 'chase') {
      const d = H2(m.x - g.x, m.z - g.z); if (g.see) g.lost = 0; else g.lost += dt; if (d < .82 && !m.st || d < 1.1 && m.st && g.see) { if (this.auto !== 2) { this.state = 'caught'; this.caught++; this.on('caught', g); return } }
      // for half a second after losing sight they still guess where you went
      if (g.lost < .5) g.last = [m.x, m.z]; to = g.last; sp = 3.35 * (g.sharp > 1 ? 1.08 : 1); if (g.lost > .5 && H2(g.last[0] - g.x, g.last[1] - g.z) < .7 || g.lost > 7) { g.st = 'hunt'; g.t = 0; g.spot = null; g.hn = 0; g.m = .6; this.on('lost', g) }
    } else if (g.st === 'hunt') { // look into a few corners near the last place, then give up
      if (!g.spot) { const a = this.rnd() * TAU, d = 2 + this.rnd() * 3.5; g.spot = G.near(g.last[0] + Math.sin(a) * d, g.last[1] + Math.cos(a) * d); g.way = null; g.ht = 0 } g.ht += dt; if (H2(g.spot[0] - g.x, g.spot[1] - g.z) > .5 && g.ht < 4) { to = g.spot; sp = 2 } else { face = (g.base ?? (g.base = g.a)) + Math.sin(g.ht * 2.4) * 1.1; if (g.ht > 5.2 || (g.look2 = (g.look2 || 0) + dt) > 1.5) { g.look2 = 0; g.base = null; g.spot = null; if (++g.hn >= (this.finale ? 6 : 3)) { g.st = 'walk'; g.m = .1; g.way = null; this.on('giveup', g) } } }
    }
    if (to) { g.rt = (g.rt || 0) - dt; if (!g.way || g.st === 'chase' && g.rt < 0 || H2(g.to[0] - to[0], g.to[1] - to[1]) > .6) { g.way = G.path(g.x, g.z, ...to) || []; g.to = to.slice(0, 2); g.rt = .3 } while (g.way.length && H2(g.way[0][0] - g.x, g.way[0][1] - g.z) < .16) g.way.shift(); const w = g.way[0] || to, a = Math.atan2(w[0] - g.x, w[1] - g.z), da = wrap(a - g.a); g.a = wrap(g.a + cl(da, -dt * (sp > 2 ? 7 : 3.6), dt * (sp > 2 ? 7 : 3.6))); g.v = damp(g.v, sp * cl(1.35 - Math.abs(da) * .9, .12, 1), 7, dt); const st = Math.min(g.v * dt, H2(w[0] - g.x, w[1] - g.z)); g.x += Math.sin(a) * st; g.z += Math.cos(a) * st; g.step += st }
    else { g.v = damp(g.v, 0, 10, dt); if (face != null) g.a = wrap(g.a + cl(wrap(face - g.a), -dt * 3, dt * 3)) }
    // the torch swings a little as they walk
    g.look = Math.sin(this.t * (g.st === 'walk' ? .9 : 1.7) + g.i * 2) * (g.st === 'chase' ? .05 : g.v > .3 ? .2 : .34); if (g.st === 'walk' && g.peer > 0) g.look *= .2;
  }
  stars() { const k = this.L.mis; const ok = !k ? 1 : k.k === 'time' ? this.t <= k.n : k.k === 'pages' ? this.pages.every(p => p.got) : k.k === 'nocoin' ? !this.thrown : k.k === 'nostatue' ? !this.stood : k.k === 'fool' ? this.fooled >= k.n : 1; return 1 | (this.spots || this.caught ? 0 : 2) | (ok ? 4 : 0) }
}
export function segDist(x, z, l) { const ax = l.a[0] + (l.ox || 0), az = l.a[1] + (l.oz || 0), bx = l.b[0] + (l.ox || 0) - ax, bz = l.b[1] + (l.oz || 0) - az, t = cl(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)); return Math.hypot(x - ax - bx * t, z - az - bz * t) }
function setTimeoutSim(h, s, f) { (h.tm = h.tm || []).push([h.t + s, f]) }
function runTimers(h) { if (!h.tm || !h.tm.length) return; const a = h.tm.filter(q => q[0] <= h.t); if (a.length) { h.tm = h.tm.filter(q => q[0] > h.t); a.forEach(q => q[1]()) } }
