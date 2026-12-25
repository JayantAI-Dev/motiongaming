// One chamber in play: which mirror you hold, how it turns and clicks into its notches, and what the light does then.
import * as THREE from 'three';
import { trace, settle, STATES, N8, lit } from './optics.js?v=1';
import { build, colOf, Ring, tone } from './pieces.js?v=1';
import { YB, ease } from './view.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), mod = (a, n) => ((a % n) + n) % n;
export class Chamber {
  constructor(view, on) { this.v = view; this.on = on; this.group = new THREE.Group(); view.scene.add(this.group); this.ring = new Ring(); view.scene.add(this.ring.root); this.ps = []; this.phase = 'idle'; this.sel = null }
  open(ps, P) {
    this.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.material && o.material.isMeshPhysicalMaterial) o.material.dispose() }); this.group.clear(); tone(P); this.ps = ps.map((p, i) => ({ ...p, i })); this.o = build(this.ps, P); for (const o of this.o) this.group.add(o.root); this.sel = null; this.held = null; this.turns = 0; this.last = null; this.gates = new Set(); this.t = 0; this.phase = 'rise'; this.woken = false; this.coin = false; this.hints = 0; this.lit = new Set(); this.settledKey = ''; this.dirty = true; this.solvedT = 0;
    this.moving = this.o.filter(o => STATES[o.p.t] && !o.p.lock); for (const o of this.o) { o.unit = o.p.t === 'prism' ? 1 : N8; o.n = STATES[o.p.t] || 0; o.a = o.p.a || 0; o.ang = o.a * o.unit; if (o.p.t !== 'src') o.lift = 0 } this.v.bmM.uniforms.uReveal.value = 0; this.v.revealV = 0; this.light();
  }
  // ---- holding and turning. `turn` is in the piece's own units: radians for mirrors, flips for prisms
  select(o) { if (!o || o === this.sel) return; if (this.held) this.release(); this.sel = o; this.on.select && this.on.select(o) }
  step(d) { const m = this.moving, i = m.indexOf(this.sel); this.select(m[mod(i < 0 ? 0 : i + d, m.length)]) }
  grab(o) { if (this.phase !== 'play' || !o) return false; this.select(o); if (this.held === o) return true; this.held = o; o.g0 = o.ang; o.gA = o.a; o.goal = null; this.ring.hold = 1; return true }
  turn(d) { const o = this.held; if (!o) return; const was = Math.round(o.ang / o.unit); o.ang = o.g0 + (o.p.t === 'prism' ? cl(d / 1.1, -1, 1) : d); const now = Math.round(o.ang / o.unit); if (was !== now) this.on.notch(o, now) }
  release() { const o = this.held; if (!o) return; this.held = null; this.ring.hold = 0; this.aim(o, Math.round(o.ang / o.unit), o.gA) }
  nudge(d, o = this.sel) { if (this.phase !== 'play' || !o) return; if (this.held) this.release(); this.select(o); const from = o.goal != null ? o.goal : Math.round(o.ang / o.unit); this.on.notch(o, from + d); this.aim(o, from + d, o.a) }
  aim(o, to, from) { o.goal = to; const a = mod(to, o.n); if (a !== from && a !== o.a) { if (this.last !== o) { this.turns++; this.last = o; this.on.turned && this.on.turned() } } o.a = a }
  // a hint never wakes a cobra if another turn will do
  hint() { if (this.phase !== 'play') return null; const w = this.moving.filter(o => o.p.s != null && o.a !== o.p.s); if (!w.length) return null; const S = this.segs || [], seen = o => { const s = S.find(s => s.end === o.p); return s ? s.s0 : 99 }; w.sort((a, b) => seen(a) - seen(b)); const by = new Map(this.moving.map(o => [o.p, o])), calm = o => { const r = settle(this.ps, p => p === o.p ? p.s : by.has(p) ? by.get(p).a : p.a || 0); return !this.ps.some(p => p.t === 'cobra' && r.got.get(p)) }; const o = w.find(calm) || w[0]; this.hints++; this.select(o); let d = mod(o.p.s - o.a, o.n); if (d > o.n / 2) d -= o.n; this.aim(o, Math.round(o.ang / o.unit) + d, o.a); return o }
  get rest() { return !this.held && this.moving.every(o => o.goal == null) && this.o.every(o => o.p.t !== 'gate' || o.o === (o.on ? 1 : 0)) }
  light() {
    const O = p => p.o, r = trace(this.ps, p => p.t === 'prism' ? mod(Math.round(O(p).ang), 2) : O(p).ang, g => O(g).clear); const S = this.segs = r.segs; let k = 0;
    for (const s of S) { let par = null; if (s.d > 0) for (let i = k - 1; i >= 0; i--) if (S[i].end === s.from || (s.from && s.from.t === 'portal' && S[i].end && S[i].end.t === 'portal' && S[i].end.k === s.from.k)) { par = S[i]; break } s.s0 = par ? par.s0 + par.len : 0; s.len = Math.hypot(s.x1 - s.x0, s.z1 - s.z0); k++ }
    const F = []; for (const s of S) { const c = colOf(s.c), e = s.end; F.push({ x: s.x1, z: s.z1, c, s: !e ? .5 : e.t === 'target' || e.t === 'portal' ? .3 : e.t === 'mirror' || e.t === 'split' ? .75 : .6, k: e ? .75 : .55, s0: s.s0 + s.len }) } this.got = r.got; this.v.beams(S, colOf, F); const rv = this.v.bmM.uniforms.uReveal.value, hot = new Set(); for (const s of S) if (s.end && rv >= s.s0 + s.len) hot.add(s.end); this.hot = hot;
  }
  update(dt) {
    this.t += dt; const t = this.v.t; let mv = !!this.held;
    if (this.phase === 'rise') { let done = true; for (const o of this.o) { if (o.p.t === 'src') continue; const k = cl((this.t - .5 - (o.p.x + 3 + (o.p.z + 3) * .6) * .06) / .55, 0, 1); o.lift = ease(k); if (k < 1) done = false; else if (!o.up) { o.up = 1; if (o.moving) this.on.up && this.on.up() } } const sun = this.o.filter(o => o.p.t === 'src'); if (this.t > .3) for (const s of sun) s.k = 1; if (done && this.t > 1.5) { this.phase = 'play'; this.v.revealV = 9; this.on.ray && this.on.ray() } }
    for (const o of this.moving) if (o.goal != null) { const g = o.goal * o.unit, d = g - o.ang; o.ang += d * (1 - Math.exp(-dt * 15)); if (Math.abs(d) < .006 * o.unit / N8) { o.goal = null; o.ang = o.a * o.unit; this.on.thunk(o) } }
    this.light(); const got = this.got, live = this.phase !== 'rise'; for (const o of this.o) { const p = o.p, g = this.hot.has(p) ? got.get(p) || 0 : 0; if (p.t === 'gate') continue; o.on = live && (p.t === 'target' ? g === p.c : g > 0) ? 1 : 0; if (p.t === 'target') { if (o.on && !this.lit.has(o)) { this.lit.add(o); this.on.lotus(o, this.lit.size) } else if (!o.on && this.lit.has(o)) { this.lit.delete(o); this.phase === 'play' && this.on.dim(o) } } }
    // the rules only look once everything has come to rest, exactly like the checker does
    const rv = this.v.bmM.uniforms.uReveal, end = this.segs.reduce((m, s) => Math.max(m, s.s0 + s.len), 0); if (rv.value > end + .3 && this.phase !== 'rise') rv.value = 99;
    if (this.phase === 'play' && rv.value > 90 && !this.held && this.moving.every(o => o.goal == null)) {
      const keys = new Set(this.ps.filter(p => p.t === 'key' && got.get(p)).map(p => p.k)); for (const o of this.o) if (o.p.t === 'gate') { const w = keys.has(o.p.k) ? 1 : 0; if (w !== o.on) { o.on = w; this.on.gate(o, w) } }
      const cob = this.o.filter(o => o.p.t === 'cobra' && got.get(o.p)); if (cob.length && !this.angry) { this.woken = true; this.on.cobra(cob[0]) } this.angry = cob.length > 0;
      const c = this.o.find(o => o.p.t === 'shard'); if (c && !c.got && got.get(c.p)) { c.got = .001; this.coin = true; this.on.coin(c) }
      if (this.rest && !cob.length && this.ps.every(p => p.t !== 'target' || lit(p, got))) { this.solvedT += dt; if (this.solvedT > .45) { this.phase = 'done'; this.sel = null; this.on.solved() } } else this.solvedT = 0;
    }
    for (const o of this.o) o.update(dt, t); this.ring.update(dt, t, this.phase === 'play' ? this.sel : null);
  }
  // nearest thing you can turn to a point on the screen
  near(px, py, max = 1) { let b = null, bd = 1e9; const c = this.cell(); for (const o of this.moving) { for (const y of [.12, YB]) { const q = this.v.toScreen(o.p.x, y, o.p.z), d = Math.hypot(q[0] - px, (q[1] - py) * 1.1); if (d < bd) { bd = d; b = o } } } return bd < c * max ? b : null }
  cell() { const a = this.v.toScreen(0, 0, 0), b = this.v.toScreen(1, 0, 0); return Math.abs(b[0] - a[0]) }
}
