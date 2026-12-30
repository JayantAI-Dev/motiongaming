// The rules of one part of a story. No pictures and no sound: it says what happened through this.on(name, data).
import { GHOSTS } from './levels.js?v=3';
import { clamp } from './grid.js?v=3';
const H = Math.hypot, EYE = 1.62;
export const REACH = 2.3;
// what the furniture of a place means for the rules
export function cast(props) {
  const pics = [], hides = [], sleepers = []; for (const [n, x, z, ry, y = 0] of props) { const s = Math.sin(ry), c = Math.cos(ry); if (n.startsWith('pic')) pics.push({ i: pics.length, x, y, z, ry }); else if (n === 'locker') hides.push({ x, z, ry, kind: n }); else if (n === 'freeberth') hides.push({ x, z, ry, y: 1.0, kind: 'berth' }); else if (n.startsWith('sleeper')) sleepers.push(n === 'sleeperlie' ? { x, y: y + .15, z: z + .7 } : { x: x + s * .25, y: 1.25, z: z + c * .25 }) } return { pics, hides, sleepers }
}
export class Night {
  // o: { lv, grid, pics: [{i,x,y,z,ry}], hides: [{x,z,ry}], sleepers: [{x,y,z}], noteAt: [[x,y,z]], seed, ease (0..2 lost tries), endless }
  constructor(o) {
    Object.assign(this, o); this.G = o.grid; let s = (o.seed || 1) >>> 0; this.R = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
    const st = o.start; this.p = { x: st[0], z: st[1], yaw: st[2], pitch: 0, v: 0, run: false, bob: 0, noise: 0 }; this.aim = { yaw: st[2], pitch: 0 }; this.torch = { on: true, c: 1, wind: 0, blink: 0 }; this.hearts = o.endless ? 3 : 3; this.t = 0; this.fear = 0; this.ghosts = {}; this.si = -1; this.st = null; this.caught = 0; this.note = null; this.gotNote = false; this.hid = null; this.hides = (o.hides || []).map(h => ({ ...h, hide: 1, p: [h.x + Math.sin(h.ry) * .35, h.y || 1.25, h.z + Math.cos(h.ry) * .35] })); this.sleepers = (o.sleepers || []).map((q, i) => ({ ...q, i, w: 0 })); this.over = null; this.hold = 0; this.focus = null; this.stat = { wind: 0, lit: 0, steps: 0 }; this.calm = 6; this.pf = this.G.field(this.p.x, this.p.z); this.pfT = 0; this.stagesDone = 0; this.lure = null; this.ev = []; this.scareT = 12; this.pause = 0;
    this.on = o.on || (() => { });
    this.G.clear0(); for (const d of this.G.doors) if (d.kind !== 'D') d.lock = false; for (const [x, z] of this.lv.locks || []) { const d = this.door(x, z); if (d) { d.lock = true; this.G.block(x, z, .55) } } this.pf = this.G.field(this.p.x, this.p.z);
    if (o.noteAt) { const near = p => (this.lv.stages || []).some(s => Array.isArray(s.at) && s.at.length <= 6 && s.at.some(q => q.length === 3 && H(q[0] - p[0], q[2] - p[2]) < .9)), ok = p => this.G.dist(this.pf, p[0], p[2]) < 90 || [-1, 1].some(a => this.G.dist(this.pf, p[0] + a * .8, p[2]) < 90 || this.G.dist(this.pf, p[0], p[2] + a * .8) < 90), L1 = o.noteAt.filter(ok), L0 = L1.filter(p => !near(p)), L = L0.length ? L0 : o.noteAt, i = Math.floor(this.R() * L.length); this.note = { p: L[i], what: 'note' }; this.used = [L[i]] } else this.used = [];
    if (!o.hold0) this.next();
  }
  door(x, z) { return this.G.doors.find(d => Math.hypot(d.x - x, d.z - z) < .3) }
  pick(list, n) { const L = list.filter(p => !this.used.includes(p)); const out = []; while (out.length < n && L.length) out.push(L.splice(Math.floor(this.R() * L.length), 1)[0]); return out }
  // ---- stages
  next() {
    if (this.st) { const u = this.st.unlock; if (u) { const d = this.door(...u); if (d) d.lock = false; this.G.clear0(); this.pf = this.G.field(this.p.x, this.p.z, this.pf) } if (this.st.end) this.on('end', this.st.end) } this.si++; const S = this.lv.stages[this.si]; this.hold = 0; this.focus = null; if (!S) { if (this.endless) { this.lv.more(this); this.si--; this.st = null; return this.next() } return this.finish(true) }
    const s = this.st = { ...S, i: this.si, left: 0, T: [], t0: this.t, prog: 0 }; s.hold = s.hold || .55;
    if (s.k === 'get' || s.k === 'hunt' || s.k === 'do') { const L = s.at.length > s.n ? this.pick(s.at, s.n) : s.at.slice(); if (s.at.length > s.n && L.length < s.n) L.push(...s.at.filter(p => !L.includes(p)).slice(0, s.n - L.length)); s.T = L.map(p => ({ p, item: s.item, loop: s.loop, hidden: s.k === 'hunt' })); if (s.k !== 'do') this.used = [...(this.note ? [this.note.p] : []), ...L] }
    else if (s.k === 'rooms') { let r = s.rooms.slice(); if (s.pick) { r = []; const q = s.rooms.slice(); while (r.length < s.pick) r.push(q.splice(Math.floor(this.R() * q.length), 1)[0]) } s.T = r.map(n => ({ p: s.at[n], room: n, loop: s.loop })); s.seq = 1 }
    else if (s.k === 'odd') { s.count = s.n; this.oddOne() }
    else if (s.k === 'go' || s.k === 'stay') s.T = [{ p: [s.at[0], 0, s.at[1]], floor: 1 }];
    else if (s.k === 'hide') { s.T = this.hides.filter(h => this.G.dist(this.pf, h.x + Math.sin(h.ry) * 1.2, h.z + Math.cos(h.ry) * 1.2) < 60).map(h => ({ p: h.p, nook: 1 })); s.hid = 0; s.wait = 0 }
    else if (s.k === 'run') { s.T = s.path.map(p => ({ p: [p[0], 0, p[1]], floor: 1 })); s.seq = 1; s.lim = s.t; this.fires = s.block || []; for (const [x, z] of this.fires) this.G.block(x, z, 1.15); this.pf = this.G.field(this.p.x, this.p.z, this.pf) }
    else if (s.k === 'free') { const g = this.ghosts[s.who] || this.wake(s.who, 1); g.give = 1; g.cool = 0; if (!g.here) this.place(g, 7, 16); s.T = [{ who: s.who }] }
    s.total = s.k === 'odd' ? s.n : s.k === 'hide' || s.k === 'run' ? 1 : s.T.length; if (s.lim) s.lim *= 1 + .15 * (this.ease || 0); s.lt = 0; const w = s.g || {}; for (const k in GHOSTS) { if (w[k]) this.wake(k, w[k] * (1 - .12 * (this.ease || 0))); else if (this.ghosts[k] && !(s.k === 'free' && s.who === k)) this.ghosts[k].lvl = 0 }
    if (s.chase) this.chase(s.chase); if (s.k === 'hide') this.wake(s.who, .8).pass = 1; if (s.meet && this.ghosts[s.meet]) this.ghosts[s.meet].cool = Math.min(this.ghosts[s.meet].cool, 3.5); { const h = this.hid; this.p0 = h ? this.exit(h) : { x: this.p.x, z: this.p.z } } this.on('stage', s);
  }
  oddOne() { const s = this.st, L = this.pics.filter(p => p !== s.odd && (!this.lv.pics || this.lv.pics.includes(p.i))); s.odd = L[Math.floor(this.R() * L.length)]; s.T = this.pics.map(p => ({ p: [p.x, p.y + .4, p.z], pic: p, odd: p === s.odd, hidden: true })); this.on('odd', s.odd) }
  // what the goal line should say
  goal() { const s = this.st; if (!s) return ''; let t = s.text; if (s.k === 'rooms') { const r = s.T.find(q => !q.done); t = t.replace('#', r ? r.room : '') } if (s.total > 1) t += `  ${s.done || 0}/${s.total}`; return t }
  // ---- the way to the next step
  // a place to stand from which one can reach the thing: never on the other side of a wall
  stand(q) { if (q.sp) return q.sp; const p = q.p; if (q.floor) return q.sp = [p[0], p[2]]; let b = null, bs = 1e9; for (let r = .35; r < 1.9; r += .15) for (let a = 0; a < 24; a++) { const x = p[0] + Math.sin(a / 24 * 6.2832) * r, z = p[2] + Math.cos(a / 24 * 6.2832) * r; if (this.G.sdf(x, z) < .29 || !this.G.clear(x, z, x + (p[0] - x) * .75, z + (p[2] - z) * .75, 0)) continue; if (this.G.dist(this.pf, x, z) < 95 && r < bs) { bs = r; b = [x, z] } } if (!b) return [p[0], p[2]]; return q.sp = b }
  // { q: the target, d: metres on foot, at: where the marker points, see, near: close enough to search, path: the way there }
  guide() {
    const s = this.st, P = this.p, G = this.G; if (!s || this.hid || this.over || this.pause > 0) return this.lead = null; let L = s.k === 'free' ? [this.ghosts[s.who]].filter(g => g && g.here).map(g => this.fq = Object.assign(this.fq || {}, { p: [g.x, 1.3, g.z], floor: 1, sp: null, who: s.who })) : s.T.filter(q => !q.done && q.p); if (s.k === 'odd') { const l = L.filter(q => !(q.looked > .35)); if (l.length) L = l; else L.forEach(q => q.looked = 0) } if (!L.length) return this.lead = null;
    let b = L[0], bd = 1e9; if (s.seq) bd = G.dist(this.pf, ...this.stand(b)); else for (const q of L) { const d = G.dist(this.pf, ...this.stand(q)) - (this.lead && this.lead.q === q ? 2.5 : 0); if (d < bd) { bd = d; b = q } }
    const [tx, tz] = this.stand(b), F = this.gF = G.field(tx, tz, this.gF), path = G.way(F, P.x, P.z, 14), d = Math.max(H(b.p[0] - P.x, b.p[2] - P.z), G.dist(F, P.x, P.z) * .92), see = G.clear(P.x, P.z, P.x + (b.p[0] - P.x) * .75, P.z + (b.p[2] - P.z) * .75, 0) && H(b.p[0] - P.x, b.p[2] - P.z) < 11, near = !!b.hidden && see && d < 5; let at = b.p, turn = null;
    if (!see && path.length > 1) { turn = path[1]; for (let i = 2; i < path.length && H(turn[0] - P.x, turn[1] - P.z) < 1.3; i++) turn = path[i]; at = [turn[0], 1.15, turn[1]] } return this.lead = { q: b, d, at, see, near, path, turn }
  }
  // where the marker should point, or null
  mark() { const s = this.st; if (!s || this.hid || s.k === 'hunt' || s.k === 'odd' || s.k === 'free') return null; let b = null, bd = 1e9; for (const q of s.T) if (!q.done) { const d = H(q.p[0] - this.p.x, q.p[2] - this.p.z); if (s.seq) return q; if (d < bd) { bd = d; b = q } } return b }
  // ---- ghosts
  wake(k, lvl) { const g = this.ghosts[k] = this.ghosts[k] || { k, x: 0, z: 0, yaw: 0, here: false, cool: 2 + this.R() * 4, lit: 0, st: 'away', v: 0, seen: 0, mad: 0, F: null, ft: 0, step: 0, pose: 0 }; g.lvl = lvl; return g }
  place(g, lo, hi, test) { const s = this.G.spot(this.pf, lo, hi, this.R, (x, z) => !this.G.los(this.p.x, this.p.z, x, z) && (!test || test(x, z))) || test && this.G.spot(this.pf, lo - 1, hi, this.R, test) || this.G.spot(this.pf, lo, hi * 1.6, this.R) || this.G.spot(this.pf, 3, 60, this.R); if (!s) return; g.x = s.x; g.z = s.z; g.here = true; g.yaw = Math.atan2(this.p.x - g.x, this.p.z - g.z); g.lit = 0; g.st = 'hunt'; g.mad = 0; g.F = null; g.age = g.tries = 0; this.on('appear', g) }
  leave(g, cool) { if (!g.here) return; g.here = false; g.st = 'away'; g.cool = cool; g.lit = 0; this.on('leave', g) }
  // somebody runs after the player until the stage is over
  chase(k) { const g = this.wake(k, 1); for (const q in this.ghosts) if (q !== k && this.ghosts[q].here) this.leave(this.ghosts[q], 99); g.lvl = 1; g.run = 1; g.here = false; g.cool = this.st.k === 'run' ? 1.6 : 5 }
  // look angle between where the player faces and a point
  off(x, z) { const P = this.p; return Math.abs(Math.atan2(Math.sin(Math.atan2(-(x - P.x), -(z - P.z)) - P.yaw), Math.cos(Math.atan2(-(x - P.x), -(z - P.z)) - P.yaw))) }
  arrive(g) { // where and how each kind turns up
    const P = this.p, k = GHOSTS[g.k].kind; if (g.run) { const q = this.st.k === 'run' && this.st.T.find(t => !t.done), F = q && this.G.field(q.p[0], q.p[2]), d0 = q && this.G.dist(F, P.x, P.z); this.place(g, 5.5, 10, (x, z) => !q || this.G.dist(F, x, z) > d0 + 4); if (g.here) { g.st = 'mad'; this.on('scream', g) } return }
    if (k === 'look') { const s = this.G.spot(this.pf, 4.5, 13, this.R, (x, z) => H(x - P.x, z - P.z) > 4 && this.off(x, z) < .8 && this.G.los(P.x, P.z, x, z)); if (!s) { g.cool = .5; return } Object.assign(g, { x: s.x, z: s.z, here: true, st: 'hunt', lit: 0, age: 0, away: 0, F: null, yaw: Math.atan2(P.x - s.x, P.z - s.z) }); return this.on('appear', g) }
    if (k === 'behind') { Object.assign(g, { here: true, st: 'hunt', age: 0, ref: P.yaw, turn: 0, said: 0, len: 7 + this.R() * 2.5, F: null }); this.shadow(g); return this.on('appear', g) }
    if (k === 'wake') { g.cool = 1; return } this.place(g, k === 'burn' ? 7 : 8, 17) }
  shadow(g) { const P = this.p, fx = Math.sin(g.ref), fz = Math.cos(g.ref), d = Math.max(.9, Math.min(2.3 - Math.min(1.1, g.age * .12), this.G.ray(P.x, P.z, fx, fz, 3) - .3)); g.x = P.x + fx * d; g.z = P.z + fz * d; g.yaw = g.ref + Math.PI }
  // sleepers stir when lit or when somebody runs past
  sleep(dt) { const P = this.p, G = this.ghosts.passenger; if (!G || G.gone) return; for (const q of this.sleepers) { const d = H(q.x - P.x, q.z - P.z); if (q.up || d > 7) { q.w = Math.max(0, q.w - dt * .2); continue } const lit = d < 6 ? this.beam(q.x, q.z, q.y) : 0, w0 = q.w; q.w = clamp(q.w + dt * ((lit > .4 ? .62 * (G.lvl || 0) : 0) + (d < 3.2 && P.noise > 3.4 ? .75 * (G.lvl || 0) : 0) || -.22), 0, 1); if (w0 < .4 && q.w >= .4) this.on('stir', q); if (q.w >= 1 && !G.here && !(this.safe > 0)) { q.up = 1; q.w = 0; const s = this.G.spot(this.G.field(q.x, q.z), 0, 2.4, this.R) || this.G.spot(this.pf, 2, 7, this.R); if (s) { Object.assign(G, { x: s.x, z: s.z, here: true, st: 'mad', mad: 3, age: 0, F: null, yaw: Math.atan2(P.x - s.x, P.z - s.z), q }); this.on('appear', G); this.on('scream', G) } } } }
  // paintings one has already looked at
  seen1(dt) { const s = this.st; if (s && s.k === 'odd') for (const q of s.T) if (H(q.p[0] - this.p.x, q.p[2] - this.p.z) < 4 && this.beam(q.p[0], q.p[2], q.p[1]) > .5) q.looked = (q.looked || 0) + dt }
  // light on a body: 0..1, how much of the beam reaches (x, z)
  beam(x, z, y = 1.3) { const T = this.torch; if (this.hid) return 0; if (!T.on || T.c <= 0 || T.blink > 0) return 0; const dx = x - this.p.x, dz = z - this.p.z, d = H(dx, dz); if (d > 13) return 0; const ya = Math.atan2(-dx, -dz); let e = ya - this.aim.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); const py = Math.atan2(y - EYE + .15, d), ep = clamp(Math.abs(this.aim.pitch - py) - .55 / Math.max(d, .8), 0, 9), a = H(Math.max(0, Math.abs(e) - .22 / Math.max(d, .5)), ep); if (a > .30) return 0; if (!this.G.los(this.p.x, this.p.z, x, z)) return 0; return clamp((.30 - a) / .10, 0, 1) }
  walk(g, F, v, dt) { const o = this.G.step1(F, g.x, g.z, {}), dx = o.x - g.x, dz = o.z - g.z, l = H(dx, dz); if (l > .02) { const m = Math.min(l, v * dt); g.x += dx / l * m; g.z += dz / l * m; const y = Math.atan2(dx, dz); let e = Math.atan2(Math.sin(y - g.yaw), Math.cos(y - g.yaw)); g.yaw += e * Math.min(1, dt * 7) } g.v = l > .02 ? v : 0; g.step += g.v * dt; if (g.step > .72) { g.step = 0; this.on('gstep', g) } for (const d of this.G.doors) if (d.want < .8 && !d.lock && H(d.x - g.x, d.z - g.z) < .95) { d.want = 1; d.side = (d.ax === 'x' ? g.z - d.z : g.x - d.x) > 0 ? -1 : 1; d.fast = 1; this.on('doorbang', d) } }
  face(g, k) { const y = Math.atan2(this.p.x - g.x, this.p.z - g.z), e = Math.atan2(Math.sin(y - g.yaw), Math.cos(y - g.yaw)); g.yaw += e * k }
  ghost(g, dt) {
    const P = this.p, d = H(P.x - g.x, P.z - g.z), k = GHOSTS[g.k].kind, slow = 1 - .10 * (this.ease || 0); g.age += dt; g.fd = this.G.dist(this.pf, g.x, g.z); const lit = g.lb = this.beam(g.x, g.z), see = this.G.los(P.x, P.z, g.x, g.z); g.see = see; g.d = d; g.v = 0; if (see && (lit > .3 || d < 6 && !this.hid && k !== 'behind') && !g.met) { g.met = 1; this.on('meet', g) }
    if (g.run) { if (g.age > .7) this.walk(g, this.pf, (this.st.k === 'run' ? 2.5 : .62) * slow, dt); if (d < .95 && !this.hid) this.hit(g); return }
    if (k === 'seek') return this.seek(g, dt, d, see, slow);
    if (k === 'look') { const looked = see && !this.hid && this.off(g.x, g.z) < (d < 2.5 ? .8 : .62); this.face(g, dt * 5); if (looked) { g.lit = Math.min(3, g.lit + dt); g.away = 0; if (g.lit > .7) { if (g.st !== 'mad') { g.st = 'mad'; this.on('scream', g) } this.walk(g, this.pf, Math.min(2.7, 1.1 + g.lit * .8) * g.lvl * slow, dt) } } else { g.lit = Math.max(0, g.lit - dt * .6); g.away += dt; if (g.away > 2.3) return this.leave(g, 7 + this.R() * 8 / g.lvl) } if (d < .95) this.hit(g); return }
    if (k === 'behind') { let e = Math.atan2(Math.sin(P.yaw - g.ref), Math.cos(P.yaw - g.ref)); g.turn = Math.abs(e) / 1.75; if (g.turn >= 1) { this.shadow(g); return this.hit(g) } g.ref += clamp(e, -dt * .75, dt * .75); this.shadow(g); g.here = true; if (g.age > g.len) return this.leave(g, 8 + this.R() * 9 / g.lvl); const n = Math.floor(g.age / 2.6); if (n > g.said && n < 4) { g.said = n; this.on('lure', g) } return }
    if (k === 'wake') { if (g.age < 1.5) { if (d < 3) this.face(g, dt * 3); return } const T = this.torch.on && this.torch.c > 0, bad = T || P.noise > .3; g.mad = bad ? Math.min(3, g.mad + dt) : g.mad - dt * 1.3; if (g.mad <= 0) { this.on('calm', g); return this.leave(g, 6) } this.walk(g, this.pf, (bad ? 2.0 : .45) * slow, dt); if (d < 2) this.face(g, dt * 6); if (d < .9) this.hit(g); return }
    if (k === 'dark') {
      if (lit > .15) { if (!g.froze) { g.froze = 1; this.on('freeze', g) } g.lit += dt * (g.give ? 0 : 1); this.stat.lit += dt; if (g.give) { if (d < 1.7) { g.giveT = (g.giveT || 0) + dt; if (g.giveT > 2.4) return this.freed(g) } } else if (g.lit > (d > 1.2 ? 3.2 : 4.4)) return this.leave(g, 9 + this.R() * 9 / g.lvl) }
      else { if (g.froze) { g.froze = 0; g.pose = Math.floor(this.R() * 5) } g.giveT = 0; g.lit = Math.max(0, g.lit - dt * .5); this.walk(g, this.pf, (g.give ? .9 : 1.75) * g.lvl * slow * (d < 3 ? .85 : 1), dt); if (d < 2.5) this.face(g, dt * 9) }
    } else if (k === 'light') {
      const T = this.torch.on && this.torch.c > 0; g.step2 = (g.step2 || 0) + dt;
      if (g.give) { if (T) { if (see && lit > .1) { g.fleeT = 1.2 } } if (g.fleeT > 0) { g.fleeT -= dt; if (g.fleeT <= 0) { this.place(g, 7, 16); this.on('vanish', g) } } else if (!T && d < 1.5) { g.giveT = (g.giveT || 0) + dt; this.face(g, dt * 4); if (g.giveT > 1.8) return this.freed(g) } else { g.giveT = 0; if (g.age % 9 > 5) this.wander(g, .55, dt, 4) } return }
      if (g.st === 'mad') { g.mad -= dt * (T ? .12 : 1.0); this.walk(g, this.pf, (T ? 3.3 : 1.5) * g.lvl * slow, dt); if (g.mad <= 0) { g.st = 'hunt'; g.calmT = 5; this.on('calm', g) } }
      else { this.wander(g, (T ? .95 : .7) * g.lvl * slow, dt, 0); g.calmT = Math.max(0, (g.calmT || 0) - dt); const near = see && T && (lit > .2 ? d < 11 : d < 4.6); g.seen = clamp(g.seen + (near ? dt / (lit > .2 ? 1.05 : 1.7) : -dt * .8), 0, 1); if (g.seen >= 1) { g.st = 'mad'; g.mad = 1.5; g.seen = 0; this.on('scream', g) } if (g.age > 38 && !see || !T && g.age > 14 && d > 6) return this.leave(g, 11 + this.R() * 9 / g.lvl) }
    } else if (k === 'hear') {
      if (g.give) { if (P.noise > 4 && d < 8) { this.on('hear', g); this.face(g, 1); g.turnT = 3 } if (g.turnT > 0) { g.turnT -= dt; this.walk(g, this.pf, 1.3 * slow, dt) } else { this.wander(g, .4, dt, 3); if (d < 1.5) { g.giveT = (g.giveT || 0) + dt; if (g.giveT > 1.5) return this.freed(g) } else g.giveT = 0 } if (d < .8 && g.turnT > 0) return this.hit(g); return }
      if (P.noise > .3 && g.fd < P.noise * 1.9 * (g.lvl * .4 + .6)) { const nw = !g.hx || g.st !== 'mad'; g.hx = P.x; g.hz = P.z; g.F = null; if (nw) { g.st = 'mad'; this.on('hear', g) } g.mad = 5 }
      if (g.st === 'mad') { g.ft -= dt; if (!g.F || g.ft <= 0) { g.F = this.G.field(g.hx, g.hz, g.F0 = g.F0 || new Float32Array(this.G.cw * this.G.ch)); g.ft = .5 } if (this.G.dist(g.F, g.x, g.z) > .7) this.walk(g, g.F, 2.25 * g.lvl * slow, dt); else { g.mad -= dt; g.sniff = 1; if (g.mad < 0) { g.st = 'hunt'; g.tries = (g.tries || 0) + 1; g.sniff = 0; g.F = null } } } else { g.sniff = 0; this.wander(g, .85 * g.lvl * slow, dt, 0); if (g.age > 45 && d > 7 || g.tries > 1 && d > 4) return this.leave(g, 9 + this.R() * 8) }
      if (d < .85 && (P.noise > .25 || this.stillT < .5 || g.st === 'mad' && P.noise > .1)) return this.hit(g); if (d < .8) { g.bump = 1; return } return
    } else if (k === 'burn') {
      if (g.st === 'hunt') { this.walk(g, this.pf, 1.5 * g.lvl * slow, dt); if (see && d < 9 && g.age > 1) { g.st = 'wait'; g.w = 1.5 / g.lvl; this.on('laugh', g) } }
      else if (g.st === 'wait') { this.face(g, dt * 5); g.w -= dt * (lit > .2 ? .6 : 1); if (g.w <= 0) { g.st = 'mad'; this.on('scream', g) } }
      else { if (g.back > 0) { g.back -= dt } else this.walk(g, this.pf, 3.0 * g.lvl * slow * (1 - .74 * lit), dt) }
      if (lit > .25 && d < 10 && g.st !== 'hunt') { g.lit += dt * (.5 + .5 * lit); if (!g.burn) { g.burn = 1; this.on('burn', g) } if (g.lit > 1.7 * (.75 + g.lvl * .25)) { this.on('burst', g); return this.leave(g, 8 + this.R() * 7 / g.lvl) } } else { g.burn = 0; g.lit = Math.max(0, g.lit - dt * .35) }
    }
    if (g.here && d < (k === 'dark' ? .85 : .95) && !(k === 'dark' && lit > .15) && !(k === 'light' && g.st !== 'mad') && !g.give) this.hit(g); else if (k === 'dark' && g.give && d < .8 && lit <= .15) this.hit(g);
  }
  // walks his rounds, runs when he sees somebody, gives up when he cannot find them
  seek(g, dt, d, see, slow) {
    const P = this.p, T = this.torch.on && this.torch.c > 0 && !this.hid, fr = Math.abs(Math.atan2(Math.sin(Math.atan2(P.x - g.x, P.z - g.z) - g.yaw), Math.cos(Math.atan2(P.x - g.x, P.z - g.z) - g.yaw))), sees = see && !this.hid && d < (T ? 11 : 5.5) && (fr < 1.25 || d < 1.6);
    if (g.pass) { // the first meeting: he comes to where you were and goes on
      if (this.hid) { g.seen = 0; const h = this.hid; g.ft -= dt; if (!g.goal) { g.goal = 1; g.F = this.G.field(h.x + Math.sin(h.ry) * 1.0, h.z + Math.cos(h.ry) * 1.0, g.F0 = g.F0 || new Float32Array(this.G.cw * this.G.ch)) } if (g.goal === 1) { this.walk(g, g.F, 1.35, dt); if (this.G.dist(g.F, g.x, g.z) < .9 || g.age > 16) { g.goal = 2; g.w = 2.2; this.on('sniff', g) } } else if (g.goal === 2) { this.face(g, dt * 3); if ((g.w -= dt) <= 0) { g.goal = 3; g.F = null } } else { this.wander(g, 1.3, dt, 9); if ((g.w -= dt) < -3.5) { g.pass = 0; g.goal = 0; return this.leave(g, 9) } } return } if (g.goal) { g.pass = 0; g.goal = 0 } }
    if (sees) { g.lx = P.x; g.lz = P.z; g.lost = 0; if (g.st !== 'mad') { g.seen = clamp((g.seen || 0) + dt * (d < 4 ? 2.2 : 1.1) * g.lvl, 0, 1); if (g.seen >= 1) { g.st = 'mad'; this.on('scream', g) } } }
    if (g.st === 'mad') { if (!sees) g.lost = (g.lost || 0) + dt; if (this.hid && !g.pull) g.lost = Math.max(g.lost, 1.2);
      if (g.pull) { this.walk(g, this.pf, 2.4 * slow, dt); if (d < 1.15) { g.pull = 0; const h = this.hid; if (h) this.out(1); return this.hit(g) } return }
      if (sees) this.walk(g, this.pf, 2.35 * (g.lvl * .5 + .5) * slow, dt); else { g.ft -= dt; if (!g.F || g.ft <= 0) { g.F = this.G.field(g.lx, g.lz, g.F0 = g.F0 || new Float32Array(this.G.cw * this.G.ch)); g.ft = .6 } if (this.G.dist(g.F, g.x, g.z) > .8) this.walk(g, g.F, 1.9 * slow, dt); else { g.sniff = 1; g.yaw += dt * Math.sin(g.age * 1.6) * 1.6 } if (g.lost > 5.5) { g.st = 'hunt'; g.seen = 0; g.sniff = 0; g.F = null; g.mild = 7; this.on('calm', g) } } }
    else { if (!sees) g.seen = Math.max(0, (g.seen || 0) - dt * .4); g.mild = Math.max(0, (g.mild || 0) - dt); this.wander(g, .95 * g.lvl * slow, dt, g.mild > 0 ? 9 : 0); if (g.age > 30 && (!see || this.hid) || g.age > 60) return this.leave(g, 9 + this.R() * 10 / g.lvl) }
    if (d < .95 && !this.hid) this.hit(g);
  }
  // in and out of a locker or berth
  into(h) { for (const k in this.ghosts) { const g = this.ghosts[k]; if (g.here && GHOSTS[k].kind === 'seek' && g.st === 'mad' && g.see && g.d < 5 && !this.over) g.pull = 1 } this.hid = h; const P = this.p; P.x = h.x + Math.sin(h.ry) * .30; P.z = h.z + Math.cos(h.ry) * .30; P.v = P.moved = 0; this.hidT = 0; this.wasOn = this.torch.on; this.torch.on = false; this.on('hide', h) }
  exit(h) { let b = null; for (const r of [.85, 1.05, 1.15, 1.25, 1.4]) { const x = h.x + Math.sin(h.ry) * r, z = h.z + Math.cos(h.ry) * r, d = Math.min(.3, this.G.sdf(x, z)); if (!b || d > b.d + .02) b = { x, z, d } } return { x: b.x, z: b.z } }
  out(q) { const h = this.hid; if (!h) return; this.hid = null; Object.assign(this.p, this.exit(h)); this.hideT = 1.2; if (this.wasOn) this.torch.on = true; if (!q) this.on('unhide', h) }
  // drift about, keeping within earshot of the player
  wander(g, v, dt, near) { g.ft -= dt; if (!g.F || g.ft <= 0 || this.G.dist(g.F, g.x, g.z) < .8) { const s = this.G.spot(this.pf, near || (this.stillT > 5 || !this.torch.on ? 8 : 2), near ? near + 8 : this.stillT > 5 ? 22 : 11, this.R) || this.p; g.F = this.G.field(s.x, s.z, g.F0 = g.F0 || new Float32Array(this.G.cw * this.G.ch)); g.ft = 9 } this.walk(g, g.F, v, dt) }
  freed(g) { g.here = false; g.gone = 1; g.lvl = 0; this.on('freed', g); if (this.st && this.st.k === 'free') { this.st.T[0].done = 1; this.st.done = 1; this.pause = 5.5; this.nextAfter = 1 } }
  hit(g) {
    if (this.safe > 0 || this.god) return; if (this.hid) this.out(1); this.hearts--; this.caught++; for (const k in this.ghosts) { const q = this.ghosts[k]; if (q.here) this.leave(q, 14 + this.R() * 6); if (q.give) { q.cool = 0; q.giveT = 0 } } this.safe = 7; this.hold = 0; this.on('caught', { g, dead: this.hearts <= 0 });
    if (this.hearts <= 0) { this.over = { win: false }; return } this.pause = 3.4; this.wakeUp = 1;
  }
  finish(win) { this.over = { win, caught: this.caught, note: this.gotNote, t: this.t }; this.on('over', this.over) }
  // ---- one step. inp: { mx, mz (move, -1..1, mz+ = forward), yaw, pitch (view), ay, ap (torch), run, wind (0..1), toggle, shake }
  step(dt, inp) {
    if (this.over) return; if (this.pause > 0) { this.pause -= dt; if (this.pause <= 0) { if (this.wakeUp) { this.wakeUp = 0; const q = this.p0; this.p.x = q.x; this.p.z = q.z; this.torch.c = Math.max(this.torch.c, .7); this.torch.on = true; this.pf = this.G.field(q.x, q.z, this.pf); const S = this.st; if (S.k === 'run') { S.T.forEach(t => { t.done = 0 }); S.lt = 0 } if (S.lim) { S.lt = 0; if (S.pull) { this.hold = 0; S.pn = 0 } } if (S.chase) this.chase(S.chase); if (S.k === 'hide') { S.hid = 0; S.wait = 0; this.ghosts[S.who].pass = 1; this.ghosts[S.who].goal = 0 } if (this.st.k === 'free') this.place(this.ghosts[this.st.who], 7, 16); this.on('wake') } if (this.nextAfter) { this.nextAfter = 0; this.next() } } return }
    this.t += dt; this.seen1(dt); const P = this.p, T = this.torch, G = this.G; this.safe = Math.max(0, (this.safe || 0) - dt); P.yaw = inp.yaw; P.pitch = inp.pitch; this.aim.yaw = inp.ay == null ? inp.yaw : inp.ay; this.aim.pitch = inp.ap == null ? inp.pitch : inp.ap;
    if (this.hid) { this.hidT += dt; P.moved = 0; P.noise = inp.wind > .2 ? 3 : 0; if (inp.toggle) this.on('switch', false); this.leaveT = H(inp.mx, inp.mz) > .5 && this.hidT > .5 ? (this.leaveT || 0) + dt : 0; if (this.leaveT > .22) this.out(); inp = { ...inp, mx: 0, mz: 0, wind: 0, toggle: false } } this.hideT = Math.max(0, (this.hideT || 0) - dt);
    // walking
    const m = Math.min(1, H(inp.mx, inp.mz)), top = (inp.run ? 3.0 : 1.75) * (this.water ? .82 : 1) * (inp.wind > .2 ? .6 : 1), want = m * top; P.v += clamp(want - P.v, -dt * 9, dt * 5.5); const c = Math.cos(P.yaw), s = Math.sin(P.yaw), l = m > .01 ? 1 / H(inp.mx, inp.mz) : 0, vx = (inp.mx * c - inp.mz * s) * l * P.v, vz = (-inp.mx * s - inp.mz * c) * l * P.v; const ox = P.x, oz = P.z;
    if (l) { P.x += vx * dt; P.z += vz * dt;
      for (const d of G.doors) { const a = d.ax === 'x', al = a ? P.x - d.x : P.z - d.z, ac = a ? P.z - d.z : P.x - d.x, toward = (a ? vz : vx) * -Math.sign(ac); if (Math.abs(al) < .6 && Math.abs(ac) < .8 && toward > .15 && d.want < .9) { if (d.lock) { if (!(d.rat > this.t)) { d.rat = this.t + 2; this.on('locked', d) } } else { if (d.want < .1) this.on('door', d); d.want = 1; d.side = ac > 0 ? -1 : 1; d.fast = inp.run ? 1 : 0 } } } }
    if (!this.hid) G.slide(P, .25); const mv = H(P.x - ox, P.z - oz); P.moved = mv / Math.max(dt, 1e-4); P.bob += mv; this.stat.steps += mv; this.stillT = P.moved > .15 ? 0 : (this.stillT || 0) + dt; if ((P.stepD = (P.stepD || 0) + mv) > (inp.run ? .95 : .72)) { P.stepD = 0; this.on('step', inp.run ? 1 : .5) }
    for (const d of G.doors) { const v = d.fast ? 4.5 : 1.15; if (d.open !== d.want) d.open += clamp(d.want - d.open, -dt * v, dt * v) }
    // torch
    if (inp.toggle) { T.on = !T.on; this.on('switch', T.on) } if (T.on) { T.c = Math.max(0, T.c - dt / (this.endless ? 85 : 100)); if (T.c === 0 && !T.dead) { T.dead = 1; this.on('dead') } } T.wind = inp.wind > .15 ? 1 : 0; if (T.wind) { T.c = Math.min(1, T.c + dt * .30 * inp.wind); T.dead = T.c > .04 ? 0 : T.dead; this.stat.wind += dt } T.blink = Math.max(0, T.blink - dt);
    P.noise = Math.max(P.moved > 2.3 ? 7 : P.moved > .3 ? (P.moved > 1.2 ? 3.1 : 1.7) : 0, T.wind ? 6 : 0, inp.shake > 1 ? 2.5 : 0, this.din || 0); this.din = Math.max(0, (this.din || 0) - dt * 6);
    if ((this.pfT -= dt) <= 0) { this.pfT = .3; const q = this.hid ? this.exit(this.hid) : P; this.pf = G.field(q.x, q.z, this.pf) }
    // ghosts
    let fear = 0; for (const k in this.ghosts) { const g = this.ghosts[k]; if (g.gone) continue; if (g.here) { this.ghost(g, dt); if (this.pause > 0 || this.over) return; if (g.here) { if (!g.lvl && !g.give) { if (!g.see || g.d > 8 || g.k === 'churail') this.leave(g, 5) } fear = Math.max(fear, clamp(1.15 - g.fd / 13, 0, 1) * (g.st === 'mad' || g.k === 'churail' ? 1 : .75)) } } else if (g.lvl > 0 || g.give) { g.cool -= dt; if (g.cool <= 0 && !(this.safe > 0)) this.arrive(g) } }
    if (this.sleepers.length) this.sleep(dt);
    this.fear += (fear - this.fear) * Math.min(1, dt * 2);
    this.tasks(dt, inp); if (this.over || this.pause > 0) return; if ((this.scareT -= dt) <= 0) { this.scareT = 13 + this.R() * 17; if (fear < .35) this.on('eerie', this.R()) }
  }
  // hold the light on a thing within reach
  look(q) { const P = this.p, dx = q[0] - P.x, dz = q[2] - P.z, d = H(dx, dz); if (d > REACH + (q[1] > 1.6 ? .3 : 0)) return 0; const ya = Math.atan2(-dx, -dz), e = Math.atan2(Math.sin(ya - this.aim.yaw), Math.cos(ya - this.aim.yaw)), ep = Math.atan2(q[1] - EYE, d) - this.aim.pitch, w = .16 + .16 / Math.max(d, .5); if (Math.abs(e) > w || Math.abs(ep) > w * 1.5) return 0; return 1 - Math.abs(e) / w * .5 }
  tasks(dt) {
    const s = this.st, P = this.p, L = this.torch.on && this.torch.c > 0 && !(this.torch.blink > 0); if (!s) return; let best = null, bs = 0;
    if (s.lim) { s.lt += dt; if (s.k !== 'run') s.prog = 0; if (s.lt > s.lim) { s.lt = 0; const g = this.ghosts[s.chase]; this.on('late'); this.safe = 0; return this.hit(g) } }
    if (s.k === 'hide') { const g = this.ghosts[s.who]; if (this.hid) { s.hid += dt; if (!g.here) g.cool = Math.min(g.cool, 1.5); if (!g.pass && !g.here) { this.on('done', { floor: 1 }); s.done = 1; return this.next() } } else s.wait += dt }
    if (this.hid) { this.focus = null; this.hold = 0; return }
    if (L) { for (const q of s.T) if (!q.done && !q.floor && !q.nook && q.p) { const a = this.look(q.p) * (q === this.focus ? 1.6 : 1); if (a > bs) { if (s.seq && q !== s.T.find(r => !r.done)) continue; bs = a; best = q } } if (this.note && !this.note.done) { const a = this.look(this.note.p) * (this.note === this.focus ? 1.6 : 1); if (a > bs) { bs = a; best = this.note } } }
    if (!best && this.hides.length && !(this.hideT > 0) && P.moved < 1.2) for (const h of this.hides) if (H(h.p[0] - P.x, h.p[2] - P.z) < 1.75) { const a = this.look(h.p) * (h === this.focus ? 1.6 : 1); if (a > bs) { bs = a; best = h } }
    if (best && !this.G.los(P.x, P.z, P.x + (best.p[0] - P.x) * .75, P.z + (best.p[2] - P.z) * .75)) best = null;
    if (best !== this.focus) { if (s.noisy && !s.pull && this.focus) this.focus.h = this.hold * .85; this.focus = best; if (!s.pull) this.hold = best && best.h || 0; if (best) this.on('focus', best) }
    if (best) { const need = best.hide ? (Object.values(this.ghosts).some(g => g.here && GHOSTS[g.k].kind === 'seek') ? .45 : 1.0) : best.what ? .6 : best.pic ? 1.2 : s.hold; this.hold += dt / need; if (s.noisy && !best.hide) this.din = s.noisy; if (s.pull && !best.hide && Math.floor(this.hold * 4) > (s.pn || 0)) { s.pn = Math.floor(this.hold * 4); this.on('pull', s.pn) } if (this.hold >= 1) { if (best.hide) { this.hold = 0; this.focus = null; return this.into(best) } this.got(best) } } else if (s.pull) this.hold = Math.max(0, this.hold - dt * .04); else this.hold = 0; if (this.over || this.hid) return;
    if (s.k === 'go' && H(P.x - s.at[0], P.z - s.at[1]) < 1.4) { s.T[0].done = 1; s.done = 1; this.on('done', s.T[0]); this.next() }
    else if (s.k === 'run') { const q = s.T.find(t => !t.done); s.inn = 1; s.prog = 1 - s.lt / s.lim; if (q && H(P.x - q.p[0], P.z - q.p[2]) < 1.5) { q.done = 1; this.on('leg', q); if (s.T.every(t => t.done)) { s.done = 1; this.on('done', q); this.next() } } }
    else if (s.k === 'stay') { const inn = H(P.x - s.at[0], P.z - s.at[1]) < s.r; s.inn = inn; if (inn) s.prog += dt / s.t; else s.prog = Math.max(0, s.prog - dt / s.t * .3); if (s.prog >= 1) { s.done = 1; s.T[0].done = 1; this.on('done', s.T[0]); this.next() } }
  }
  got(q) {
    const s = this.st; this.hold = 0; this.focus = null; if (q.what === 'note') { q.done = 1; this.gotNote = true; return this.on('note', q) }
    if (s.k === 'odd') { if (!q.odd) { this.torch.blink = 1.1; this.din = 7; return this.on('wrong', q) } s.done = (s.done || 0) + 1; this.on('done', q); if (s.done >= s.n) return this.next(); return this.oddOne() }
    q.done = 1; s.done = (s.done || 0) + 1; this.on('done', q); if (s.T.every(r => r.done)) { this.stagesDone++; if (s.call) { this.on('call', s.call) } this.next() } else if (s.seq) this.on('goal')
  }
}
