// One evening at the stalls: takes a list of [stall, difficulty], runs each round (banner, show, go, reveal) and keeps score.
// phases: 'banner' the stall is announced, 'show' the puzzle is presented, 'go' players answer, 'reveal' the truth, 'wait' for friends.
import { KIND } from './stalls.js?v=1';
import { STALLS } from './levels.js?v=1';
import { audio } from './audio.js?v=1';
export const rngOf = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } };
export class Game {
  constructor(S, on) { this.S = S; this.on = on; this.kinds = {}; this.P = []; this.phase = 'off'; this.rng = Math.random; this.stall = null; this.paused = false; S.onSize = () => { if (this.stall && this.phase !== 'off' && this.stall.n !== undefined || this.stall && this.stall.nx) this.stall.layout() } }
  kind(id) { if (!this.kinds[id]) { const k = this.kinds[id] = new KIND[id](this.S, this); k.id = id; k.g.visible = false; this.S.props.add(k.g); if (!['cups', 'genie'].includes(id)) k.g.traverse(o => { o.castShadow = false }) } return this.kinds[id] }
  player(o) { return { name: 'You', col: '#ffd35a', x: 0, y: 0, has: false, score: 0, row: 0, best: 0, right: 0, done: false, ok: false, log: [], ...o } }
  start(cfg, players) { this.cfg = cfg; this.P = players; players.forEach((p, i) => Object.assign(p, { i, score: 0, row: 0, best: 0, right: 0, wrong: 0, fast: 0, clean: 0, msHits: 0, ms: 9999, log: [], bestMs: 9999, cleans: 0, time: 0 })); this.i = -1; this.seed = cfg.seed ?? Math.floor(Math.random() * 1e9); this.paused = false; this.last = null; this.next() }
  stop() { this.phase = 'off'; if (this.stall) { this.stall.leave(); this.stall.g.visible = false; if (this.S.host) this.S.host.hands = null } this.stall = null; this.S.hostLook = null; this.S.hostHidden = false; audio.hush(false) }
  async next() {
    this.i++; const r = this.cfg.at ? this.cfg.at(this.i) : this.cfg.seq[this.i]; if (!r) { this.phase = 'over'; this.on.over(); return } const [id, d] = r, k = this.kind(id), fresh = this.stall !== k; this.d = d; if (fresh && this.stall) { this.stall.leave(); this.stall.g.visible = false; if (this.S.host) this.S.host.hands = null }
    this.stall = k; this.rng = rngOf(this.seed + this.i * 7919); k.hov = null; k.setup(d); if (this.cfg.slow) k.limit *= this.cfg.slow; if (this.cfg.slow && k.lim) k.lim *= 1 + (this.cfg.slow - 1) * .6; k.g.visible = true; k.enterT = fresh ? 0 : 1; this.S.hostHidden = k.hideHost(); this.P.forEach(p => { p.done = false; p.ok = false; p.pts = 0; p.msg = ''; p.clean1 = 0; p.ms = 9999; p.clean = false }); this.t = 0; this.phase = 'banner'; this.fresh = fresh; this.bt = fresh ? (this.cfg.quick ? 1.3 : 1.7) : .35; audio.hush(id === 'bells'); this.on.round(this.i, id, fresh);
    const h = this.cfg.host || STALLS[id].host; this.S.setHost(h, k.hostFor()).then(p => { if (this.stall === k) p.set(fresh ? 'show' : 'rest') });
  }
  set(ph) { this.phase = ph; this.t = 0; this.on.phase(ph) }
  update(dt) {
    if (this.paused || this.phase === 'off' || this.phase === 'over' || !this.stall) return; const k = this.stall; this.t += dt; const e = k.enterT = Math.min(1, k.enterT + dt * 1.8); k.g.position.y = e < 1 ? (1 - e) * (1 - e) * .9 : 0; k.g.scale.setScalar(1);
    if (this.phase === 'banner') { if (this.t > this.bt) { const h = this.S.host; if (h) h.set('rest'); this.set('show') } }
    else if (this.phase === 'show') { if (k.show(this.t, dt)) this.set('go') }
    else if (this.phase === 'go') { k.go(this.t, dt); if (this.phase === 'go') { this.hover(); if (!k.noTimer) { const left = k.limit - this.t; if (left < 3 && Math.ceil(left) !== this.tk) { this.tk = Math.ceil(left); if (left > 0) audio.tick(.3) } } if (this.t > k.limit && !k.res) { if (!k.timeout()) this.P.forEach(p => { if (!p.done) this.answer(p, false, 'Out of time') }) } if (this.P.every(p => p.done)) this.finish() } }
    else if (this.phase === 'reveal') { k.reveal(this.t); if (this.t > (k.revealTime ? k.revealTime() : 1.35)) { this.phase = 'wait'; this.t = 0; this.on.roundOver(this.i) } }
    else if (this.phase === 'wait') { if (!this.cfg.gate || this.cfg.gate(this.i, this.t)) { if (this.cfg.stop && this.cfg.stop()) { this.phase = 'over'; this.on.over() } else this.next() } }
    k.update(dt);
  }
  hover() { const k = this.stall; k.hov = null; for (const p of this.P) if (p.has && !p.done) { const t = k.at(p); p.on = t ? t.id : null; if (t && k.hov == null) k.hov = t.id } }
  live(p) { return this.phase === 'go' && !p.done && !this.paused }
  press(p, pt, late = 0) { if (!this.live(p)) return false; let t = this.stall.at(pt || p); if (!t && this.stall.id === 'scale' && Math.abs((pt || p).x) > .10) t = this.stall.targets[(pt || p).x > 0 ? 1 : 0]; this.stall.press(p, t, late); this.on.progress(p); return !!t }
  lean(p, dir) { if (this.live(p) && this.stall.lean !== undefined && this.stall.id === 'scale') { this.stall.lean(p, dir); this.on.progress(p) } }
  shake(p, late = 0) { if (this.live(p) && this.stall.id === 'genie') { this.stall.shake(p, late); this.on.progress(p) } }
  note(p, t, good) { this.on.note(p, t, good) }
  answer(p, ok, msg = '', ms) {
    if (p.done) return; p.done = true; p.ok = ok; p.msg = msg; const k = this.stall; p.log.push(ok ? 1 : 0); if (ok) { p.right++; p.row++; p.best = Math.max(p.best, p.row); const left = k.noTimer ? (ms ? Math.max(0, 1 - ms / 700) : .6) : Math.max(0, 1 - this.t / k.limit); p.pts = 100 + Math.round(100 * left) + 20 * Math.min(5, p.row - 1); p.score += p.pts; p.time = this.t; if (p.clean) p.cleans = (p.cleans || 0) + 1; if (ms) p.bestMs = Math.min(p.bestMs, p.ms, ms) } else { p.row = 0; p.wrong++; p.pts = 0 } this.on.answer(p, ok, msg, ms);
  }
  finish() { const any = this.P.some(p => p.ok); this.set('reveal'); const h = this.S.host; if (h) { h.hands = null; const bad = h.name === 'bhool'; h.set(any ? (bad ? 'think' : this.P[0].row % 3 === 0 || Math.random() < .4 ? 'cheer' : 'clap') : bad ? 'laugh' : 'sad') } this.on.reveal(any) }
}
