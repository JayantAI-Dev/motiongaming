// The rules of a climb. No drawing here: it takes push-ups and gives back heights and events.
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export class Climb {
  // o: { sets, moves, rest, vs, endless, on }
  constructor(o) {
    Object.assign(this, { vs: 0, endless: false, moves: [], rest: 35 }, o); this.on = o.on || {}; this.ledges = []; let s = 0; for (const n of this.sets) this.ledges.push(s += n); this.total = this.endless ? 1e9 : s; this.h = 0; this.set = 0; this.state = 'set'; this.t = 0; this.idle = 0; this.grip = 1; this.sun = 0; this.move = null; this.rt = 0; this.stat = { reps: 0, full: 0, slips: 0, leaps: 0, gems: 0, gust: 0, loose: 0, dash: 0, rocks: 0, beat: 0, run: 0, bestRun: 0, busy: 0 };
    const used = new Set(); this.plan = this.moves.map(([f, k]) => { let at = Math.round(f * this.total); while (used.has(at) || this.ledges.includes(at) || at < 1) at++; used.add(at); return { at, k } }).filter(m => m.at < this.total);
    this.gems = new Set(); if (!this.endless) { const step = this.total > 14 ? 2.6 : 2; for (let i = 2; i < this.total; i += step) { const r = Math.round(i); this.gems.add(r) } } this.riv = { h: 0, f: 0, wait: 1.5, set: 0, done: false }; this.d = 0; this.held = 0; this.next = 12;
  }
  e(k, a, b) { this.on[k] && this.on[k](a, b) }
  get left() { return this.endless ? 0 : (this.ledges[this.set] ?? this.total) - this.h }
  tick(dt, d, live = true) {
    this.d = d; if (this.state === 'done') return; this.t += dt; if (this.vs) this.rival(dt);
    if (this.state === 'rest') { this.rt -= dt; this.grip = Math.min(1, this.grip + dt * .2); if (this.rt <= 0) this.go(); return }
    this.idle += dt; const m = this.move;
    if (m) {
      m.t += dt;
      if (m.k === 'gust') { if (m.t > 1.4) { if (d < .34) { m.p += dt / m.T; m.off = 0 } else { m.off += dt; if (m.off > .5) this.grip -= dt * .30 } if (m.p >= 1) { this.stat.gust++; this.end(true) } } this.idle = Math.min(this.idle, 3) }
      else if (m.k === 'rocks') { if (d > .60) m.low += dt; m.p = cl(m.low / m.T, 0, 1); if (m.p >= 1) { this.stat.rocks++; this.end(true) } else if (m.t > 3.2 && d < .4 && !m.hit) { m.hit = 1; this.end(false); this.slip(1) } else if (m.t > 12) this.end(false) }
      else if (m.k === 'dash') { m.p = m.n / 3; m.left = 1 - m.t / m.T; if (m.t > m.T) this.end(false) }
      else if (m.k === 'loose') m.p = d;
    }
    // hanging about tires the fingers. Kneeling down for a breath is kinder than hanging still
    if (this.idle > 6 && this.stat.reps && !(m && m.k !== 'loose') && !this.hang) this.grip -= dt * (this.endless ? .09 : live ? .040 : .025); if (this.grip <= 0) { this.grip = 0; if (this.endless) { this.finish(false) } else { if (m) this.end(false); this.slip(2); this.hang = true; this.grip = 1 } }
  }
  // one push-up. Returns how many metres it was worth
  rep(r) {
    if (this.state === 'done') return 0; if (this.state === 'rest') this.go(); const s = this.stat; s.reps++; s.busy += Math.min(6000, r.ms) / 1000; if (this.idle > 6) s.run = 0; s.run++; s.bestRun = Math.max(s.bestRun, s.run); this.idle = 0; this.hang = false; this.grip = Math.min(1, this.grip + .34); if (r.full) s.full++;
    const m = this.move; let up = 1, leap = false;
    if (m && m.k === 'loose') { if (r.down >= 1350 || m.tries >= 2) { if (r.down >= 1350) s.loose++; this.end(r.down >= 1350) } else { m.tries++; this.e('crumble', m.tries); return 0 } }
    if (m && m.k === 'dash') { m.n++; if (m.n >= 3) { s.dash++; this.end(true); leap = true } }
    if (m && m.k === 'gust' && m.t > 1.4) up = 1;
    if (!leap) { if (this.sun >= 5) { leap = true; this.sun = 0 } else if (r.full) { this.sun++; if (this.sun === 5) this.e('sun') } } if (leap) { up = 3; s.leaps++ }
    const cap = this.ledges[this.set] ?? this.total; up = Math.min(up, cap - this.h); for (let i = this.h + 1; i <= this.h + up; i++) if (this.gems.has(i) && (r.full || leap)) { this.gems.delete(i); s.gems++; this.e('gem', i) } this.h += up; this.e('up', up, leap && up > 1);
    if (this.h >= this.total) { this.finish(true); return up } if (this.h >= cap && !this.endless) { this.set++; if (this.move) this.end(false); this.state = 'rest'; this.rt = this.rest; this.e('ledge', this.set); return up }
    if (!this.move) { const p = this.plan.find(p => !p.used && p.at <= this.h); if (p) { p.used = 1; this.start(p.k) } else if (this.endless && this.h >= this.next) { this.next = this.h + 6 + Math.floor(Math.random() * 5); this.start(['gust', 'rocks', 'loose', 'dash'][Math.floor(Math.random() * 4)]) } } return up;
  }
  start(k) { this.move = { k, t: 0, p: 0, n: 0, low: 0, off: 0, tries: 0, T: { gust: 4, rocks: 2.2, dash: 10, loose: 1 }[k] }; this.e('move', k) }
  end(ok) { const m = this.move; this.move = null; this.idle = 0; this.e('moveEnd', m.k, ok) }
  slip(k) { const floor = this.ledges[this.set - 1] || 0; k = Math.min(k, this.h - floor); this.stat.slips++; this.stat.run = 0; this.sun = 0; this.h -= k; for (const p of this.plan) if (p.used && p.at > this.h) { /* a move is only met once */ } this.e('slip', k) }
  go() { if (this.state !== 'rest') return; this.state = 'set'; this.idle = 0; this.grip = 1; this.e('set', this.set) }
  finish(top) { this.state = 'done'; if (this.vs && !this.riv.done && top) this.stat.beat = 1; this.e('done', top) }
  // the rival keeps an eye on you: a little ahead when you are slow, a little behind when you are quick
  rival(dt) {
    const r = this.riv; if (r.remote || r.done) return; if (r.wait > 0) { r.wait -= dt; return } const gap = this.h - r.h, pace = (1 / 2.75) * this.vs * cl(1 + gap * .10, .55, 1.5) * (this.t < 4 ? .7 : 1) * (this.state === 'rest' ? .22 : 1); r.f += dt * pace; if (r.f >= 1) { r.f = 0; r.h++; this.e('rival', r.h); if (r.h >= this.total) { r.done = true; this.e('rivalTop') } else if (this.ledges[r.set] === r.h) { r.set++; r.wait = 11 / this.vs } }
  }
}
// stars: 1 reached the ledge, 2 did the mission, 4 good form (seven of every ten at full depth)
export const need = (l, x) => { const m = l.mission; return ['full', 'gem', 'leap'].includes(m.k) ? Math.max(1, (m.k === 'leap' ? Math.floor : Math.round)(m.n * Math.min(1, x))) : m.n };
export const got = (l, s) => ({ full: s.full, gust: s.gust, loose: s.loose, gem: s.gems, leap: s.leaps, beat: s.beat, noslip: s.slips ? 0 : 1 }[l.mission.k]);
export function judge(l, c, x = 1) { const s = c.stat, form = s.full / Math.max(1, s.reps); return { bits: 1 | (got(l, s) >= need(l, x) ? 2 : 0) | (form >= .7 ? 4 : 0), got: got(l, s), form } }
