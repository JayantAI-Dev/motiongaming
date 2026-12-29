// Turns the script of a level into solid blocks, ropes, traps, rooms and a route. No pictures here.
// Headings: 0 = +z, 1 = +x, 2 = -z, 3 = -x. Every piece starts where the last one ended.
export const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const FACE = [1, 2, 4, 8]; // bits for climbable faces, by the way the face looks: +z, +x, -z, -x

export class Build {
  constructor() {
    Object.assign(this, { x: 0, y: 0, z: 0, h: 0, s: 0, W: 7, H: 9, D: 10, w: 3.4, base: 'mass', prevY: 0, face: null, low: 0 });
    this.solids = []; this.ramps = []; this.ropes = []; this.zips = []; this.haz = []; this.coins = []; this.fires = []; this.levers = []; this.crates = []; this.doors = []; this.plates = []; this.tiles = []; this.movers = [];
    this.route = [{ x: 0, y: 0, z: 0, h: 0, s: 0, act: 'run', cam: null }]; this.rooms = []; this.deco = []; this.says = []; this.chases = []; this.relic = null; this.treasure = null; this.goal = null; this.camNow = null; this.auto = true;
  }
  // ---- helpers in the local frame: f forward, r to the right, y up
  at(f = 0, r = 0, y = 0) { const [dx, dz] = DIR[this.h]; return [this.x + dx * f - dz * r, this.y + y, this.z + dz * f + dx * r] }
  box(f0, f1, r0, r1, y0, y1, o = {}) {
    const a = this.at(f0, r0, y0), b = this.at(f1, r1, y1), s = { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: a[1], y1: b[1], z0: Math.min(a[2], b[2]), z1: Math.max(a[2], b[2]), s: this.s + Math.max(f0, f1), i: this.solids.length, h: this.h, ...o };
    this.solids.push(s); return s;
  }
  room(f0, f1, l, r, d, u, o = {}) { const a = this.at(f0, -l, -d), b = this.at(f1, r, u); this.rooms.push({ x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: a[1], y1: b[1], z0: Math.min(a[2], b[2]), z1: Math.max(a[2], b[2]), h: this.h, s: this.s, sky: !!this.sky, ...o }) }
  wp(act = 'run', o = {}, f = 0, r = 0) { const [x, y, z] = this.at(f, r); this.route.push({ x, y, z, h: this.h, s: this.s + f, act, cam: this.camNow, w: this.w, ...o }); return this }
  fwd(n) { const [dx, dz] = DIR[this.h]; this.x += dx * n; this.z += dz * n; this.s += n }
  coin(f, r = 0, y = .9) { const [x, yy, z] = this.at(f, r, y); this.coins.push({ x, y: yy, z }) }
  dec(k, f = 0, r = 0, y = 0, o = {}) { const [x, yy, z] = this.at(f, r, y); this.deco.push({ k, x, y: yy, z, h: this.h, ...o }); return this }
  // ---- settings
  hall(W, H, D, o = {}) { this.W = W; this.H = H; this.D = D; if ('sky' in o) this.sky = o.sky; if ('w' in o) this.w = o.w; if ('base' in o) this.base = o.base; return this }
  cam(o) { this.camNow = o; return this }
  // ---- pieces
  go(n, o = {}) {
    const w = o.w || this.w, r = o.r || 0, base = o.base || this.base, up = Math.max(0, this.y - this.prevY), th = base === 'mass' ? this.D + 2 : base === 'slab' ? Math.max(.9, up + .9) : base;
    this.last = this.box(0, n, r - w / 2, r + w / 2, -Math.max(th, up + 1), 0, { base, climb: this.face ? FACE[(this.h + 2) % 4] : 0, ...(o.x || {}) }); if (this.face) this.last.vine = this.face; this.face = null; this.prevY = this.y;
    this.room(-2, n + 2, this.W, this.W, this.D + up, this.H); if (this.auto && n > 5 && !o.nocoin) for (let f = n / 2 - 1.5; f <= n / 2 + 1.6; f += 1.5) this.coin(f, r);
    this.n = n; this.fwd(n); if (r) { const p = this.at(0, r); this.x = p[0]; this.z = p[2] } return this.wp('run', o.wp);
  }
  gap(n, o = {}) { Object.assign(this.route[this.route.length - 1], { act: 'jump', gap: n }); this.room(-2, n + 2, this.W, this.W, this.D, this.H); if (this.auto && !o.nocoin) for (const k of [.25, .5, .75]) this.coin(n * k, 0, 1.0 + Math.sin(k * Math.PI) * .7); this.fwd(n); return this }
  up(h, o = {}) { const p = this.route[this.route.length - 1]; if (h > .35) { p.act = o.climb ? 'climb' : 'jump'; p.up = h } this.room(-2, 2, this.W, this.W, this.D, this.H + h); this.prevY = Math.min(this.prevY, this.y); this.y += h; this.s += h * .8; if (o.climb) this.face = o.climb === true ? 'vine' : o.climb; return this }
  climb(h, k = 'vine') { this.up(h, { climb: k }); if (this.auto) for (let y = 2; y < h - .6; y += 1.8) this.coin(-.55, 0, y - h + .4); return this }
  down(h) { const p = this.route[this.route.length - 1]; p.act = 'drop'; this.room(-2, 4, this.W, this.W, this.D + 0, this.H + 0); this.y -= h; this.prevY = this.y; this.room(-2, 4, this.W, this.W, this.D, this.H + h); this.s += h * .5; return this }
  turn(d, w = this.w) { // d: 1 = right, -1 = left. A square landing.
    const a = this.auto; this.auto = false; this.go(w, { w }); this.auto = a; const p = this.route.pop(); this.fwd(-w / 2); this.room(-this.W, this.W, this.W, this.W, this.D, this.H); this.route.push({ ...p, x: this.x, z: this.z, s: this.s, turn: d }); this.h = (this.h + (d > 0 ? 3 : 1)) % 4; this.fwd(w / 2); return this.wp('run');
  }
  steps(n, h) { const k = Math.round(Math.abs(h) / .3), a = this.auto; this.auto = false; for (let i = 0; i < k; i++) { this.y += h / k; this.go(n / k, { step: 1 }) } this.auto = a; return this }
  beam(n) { const a = this.auto; this.auto = false; this.box(-.4, n + .4, -.27, .27, -.6, 0, { base: 'beam', beam: 1 }); this.room(-2, n + 2, this.W, this.W, this.D, this.H); if (a) for (let f = 1.5; f < n - .5; f += 2) this.coin(f); this.auto = a; this.fwd(n); this.prevY = this.y; return this.wp('run', { beam: 1 }) }
  rope(n = 7.4, o = {}) { const p = this.route[this.route.length - 1]; p.act = 'rope'; p.gap = n; const [x, y, z] = this.at(n / 2 + (o.f || -.15), o.r || 0, o.top || 5.6); this.ropes.push({ x, y, z, len: o.len || 4.6, s: this.s + n / 2 }); p.rope = this.ropes.length - 1; this.room(-2, n + 2, this.W, this.W, this.D, Math.max(this.H, (o.top || 5.6) + 2)); if (this.auto) for (const k of [.3, .5, .7]) this.coin(n * k, 0, 1.5 - Math.sin(k * 3.14) * .5); this.fwd(n); return this }
  zip(n, drop) { const p = this.route[this.route.length - 1]; p.act = 'zip'; const a = this.at(.3, 0, 2.7), b = this.at(n + 1, 0, 2.5 - drop); this.zips.push({ a, b, s: this.s }); p.zip = this.zips.length - 1; this.room(-2, n + 2, this.W, this.W, this.D + drop, this.H); if (this.auto) for (let k = .15; k < .9; k += .12) this.coin(n * k, 0, 1.1 - drop * k); this.y -= drop; this.prevY = this.y; this.fwd(n); this.s += drop * .3; return this }
  slide(n, drop, o = {}) { // a steep polished ramp
    const w = o.w || 4.4, a = this.at(0, -w / 2), b = this.at(n, w / 2), [dx, dz] = DIR[this.h]; this.ramps.push({ x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[2], b[2]), z1: Math.max(a[2], b[2]), ox: this.x, oz: this.z, dx, dz, n, y: this.y, drop, w, h: this.h, s: this.s }); this.room(-2, n + 2, this.W, this.W, this.D + drop, this.H);
    if (this.auto) for (let k = .1, j = 0; k < .95; k += .09, j++) this.coin(n * k, (o.weave || 0) * Math.sin(k * 9), .8 - drop * k); const m = this.route[this.route.length - 1]; m.act = 'slide'; this.y -= drop; this.prevY = this.y; this.fwd(n); return this.wp('run');
  }
  stones(list, w = 1.7) { const a = this.auto; for (const [g, r, y = 0, k] of list) { this.auto = a; this.gap(g, { nocoin: 1 }); this.auto = false; const p = this.at(0, r); this.x = p[0]; this.z = p[2]; this.y += y; const q = this.route[this.route.length - 1]; q.lat = r; if (y > .35) q.up = y; this.go(w, { w, x: k ? { crumble: 1, base: 'slab' } : {} }); if (k) this.crum(); if (a) this.coin(-w / 2) } this.auto = a; return this }
  crum() { const s = this.last; s.crumble = 1; s.y0 = s.y1 - .7; s.base = 'crumble'; return this }
  crumble(n, k = 3) { const a = this.auto; this.auto = false; for (let i = 0; i < k; i++) { this.go(n / k, { base: .7 }); this.crum() } this.auto = a; return this }
  ferry(n, o = {}) { // a stone barge that goes to and fro over a gap
    const w = 2.4, L = 2.4, T = o.T || 6, p = this.route[this.route.length - 1]; p.act = 'ferry'; const s = this.box(.15, .15 + L, -w / 2, w / 2, -.6, 0, { base: 'mover' }); const [dx, dz] = DIR[this.h], m = n - L - .3; s.mv = { dx: dx * m, dz: dz * m, dy: o.dy || 0, T, ph: o.ph || 0 }; this.movers.push(s.i); p.mover = s.i; p.gap = n; this.room(-2, n + 2, this.W, this.W, this.D, this.H + (o.dy || 0)); if (this.auto) for (let f = 3; f < n - 2; f += 2) this.coin(f, 0, 1 + (o.dy || 0) * f / n); this.fwd(n); if (o.dy) { this.y += o.dy; this.s += o.dy * .5 } this.prevY = this.y - .1; return this }
  vines(n, side = 1) { // a gap crossed along vines on the side wall
    const p = this.route[this.route.length - 1]; p.act = 'side'; p.side = side; p.gap = n; const w = this.w / 2, r0 = side > 0 ? w : -w - 2, r1 = r0 + 2; this.box(-2.2, n + 2.2, r0, r1, -4, 3.6, { base: 'wall', climb: FACE[(this.h + (side > 0 ? 1 : 3)) % 4], vine: 'vine' }); this.room(-2, n + 2, this.W, this.W, this.D, this.H); if (this.auto) for (let f = 1; f < n; f += 1.6) this.coin(f, side * (w - .5), 1.1); this.fwd(n); return this }
  // ---- things standing on the piece just built; f is measured back from its end
  hz(k, f, o = {}) { const [x, y, z] = this.at(f, o.r || 0); this.haz.push({ k, x, y, z, h: this.h, s: this.s + f, T: 2.6, ph: 0, ...o, i: this.haz.length }); return this }
  blade(f, o) { return this.hz('blade', f, { T: 2.7, top: 6.2, amp: 1.05, ...o }) }        // axe on a rod, swinging across
  spikes(f, o) { return this.hz('spikes', f, { T: 2.8, up: 1.1, l: 1.5, w: this.w, ...o }) }  // points that rise out of the floor
  arm(f, o) { return this.hz('arm', f, { T: 3.2, len: 2.6, lift: .55, ...o }) }                // a stone arm turning round a post: jump it (lift .55) or roll under (1.25)
  crush(f, o) { return this.hz('crush', f, { T: 3.4, l: 1.8, w: this.w, ...o }) }           // a block that drops from above
  jaws(f, o) { return this.hz('jaws', f, { T: 3.2, l: 1.8, w: this.w, ...o }) }             // walls that clap together
  flame(f, o) { return this.hz('flame', f, { T: 3, on: 1.2, ...o }) }                          // fire from the floor
  darts(f, o) { const [x, y, z] = this.at(f); this.tiles.push({ x, y, z, w: this.w, h: this.h, s: this.s + f, k: 'dart', lift: o && o.lift || 1.25, f: 3.0, i: this.tiles.length }); return this } // a loose tile, then a volley from the wall
  fist(f, o) { return this.hz('fist', f, { T: 4.2, l: 2.6, w: 2.6, near: 13, ...o }) }        // the stone giant's fist
  fire(f = -1.6, r = null) { const rr = r ?? this.w / 2 - .45, [x, y, z] = this.at(f, rr), [px, , pz] = this.at(f, 0); this.fires.push({ x, y, z, px, py: y, pz, h: this.h, s: this.s + f, i: this.fires.length }); return this }
  lever(f, door, o = {}) { const r = o.r ?? this.w / 2 - .4, [x, y, z] = this.at(f, r); this.levers.push({ x, y, z, h: this.h, door, T: o.T || 0, s: this.s + f, i: this.levers.length }); return this.wpBack('lever', { lever: this.levers.length - 1 }, f, r * .55) }
  wpBack(act, o, f, r) { const q = this.route.pop(); this.wp(act, o, f, r); this.route.push(q); return this }
  // a wall across the hall with a doorway; id: opened by a lever or a plate
  gate(id = null, o = {}) { const w = o.w || 2.4, t = 1.2, hgt = o.hgt || 3, W = Math.ceil(this.W / 2) * 2 + 2; this.box(0, t, -W, -w / 2, -this.D - 2, this.H + 2, { base: 'wall', nog: 1 }); this.box(0, t, w / 2, W, -this.D - 2, this.H + 2, { base: 'wall', nog: 1 }); this.box(0, t, -w / 2, w / 2, hgt, this.H + 2, { base: 'wall', nog: 1 }); const a = this.auto; this.auto = false; if (id !== null) { const s = this.box(.35, .85, -w / 2, w / 2, 0, hgt, { base: 'door', nog: 1 }); this.doors[id] = { solid: s.i, id } } this.dec('gate', t / 2, 0, 0, { w, hgt }); this.go(t, { w: w + .1, base: this.base === 'mass' ? 'mass' : 1.2, x: { sill: 1 } }); if (id !== null) this.route[this.route.length - 1].door = id; this.auto = a; return this }
  crate(f, len, door, o = {}) { const S = 1.5, [dx, dz] = DIR[this.h], s = this.box(f, f + S, -S / 2, S / 2, 0, S, { base: 'crate' }); this.crates.push({ solid: s.i, dx, dz, max: len, door, i: this.crates.length }); const [x, y, z] = this.at(f + S / 2 + len, 0); this.plates.push({ x, y, z, door }); const q = this.route.pop(); this.wp('push', { crate: this.crates.length - 1 }, f - .8, 0); this.wp('pushed', { crate: this.crates.length - 1 }, f + len + .4, 0); for (const e of [-1.4, S + .9]) this.wp('run', { fine: 1 }, f + len + e, 1.4); this.route.push(q); return this }
  gold(f, r, y = 0) { const [x, yy, z] = this.at(f, r, y); this.relic = { x, y: yy + .9, z }; return this }
  nook(f, side, o = {}) { // a side shelf over the drop with the hidden idol
    const g = o.g || 2.6, r0 = side * (this.w / 2 + g), r1 = r0 + side * 2, dy = o.dy || 0; this.box(f - 1, f + 1, Math.min(r0, r1), Math.max(r0, r1), -this.D - 2 + 0, dy, { base: 'mass' }); return this.gold(f, side * (this.w / 2 + g + 1), dy) }
  say(t, f = 0, who = 'tara') { this.says.push({ s: this.s + f, t, who, i: this.says.length }); return this }
  tip(k, f = 0) { this.says.push({ s: this.s + f, tip: k, i: this.says.length }); return this }
  chase(k, o = {}) { this.ch = { v: 4.3, ...o, k, s0: this.s + (o.from || -8), at: this.s + (o.at || 0), y0: this.y - this.D }; this.chases.push(this.ch); this.ch.i = this.chases.length - 1; return this } // k: boulder, fall, flood, lava
  calm(f = 0) { this.ch.s1 = this.s + f; this.ch = null; return this }
  take(o = {}) { const [x, y, z] = this.at(o.f || -2.5, 0); this.treasure = { x, y, z, h: this.h, s: this.s + (o.f || -2.5), k: o.k || 'disc' }; return this.wpBack('take', {}, o.f || -2.5, 0) }
  end() { const [x, y, z] = this.at(-1.2, 0); this.goal = { x, y, z, s: this.s - 1.2, h: this.h }; this.len = this.s; return this }
}
export function level(def) { const b = new Build(); if (def.h) b.h = b.route[0].h = def.h; def.make(b); b.def = def; let o = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const r of b.rooms) { o = [Math.min(o[0], r.x0), Math.min(o[1], r.y0), Math.min(o[2], r.z0), Math.max(o[3], r.x1), Math.max(o[4], r.y1), Math.max(o[5], r.z1)] } b.bounds = o; return b }
