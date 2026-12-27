// The rules of a duel, with no pictures. Two magicians, spells in the air between them, and what happens when spells meet.
// A spell's p runs from 0 (the wand it left) to 1 (the one it is aimed at). Side 0 is the player, side 1 the rival or a friend.
import { ELS, COUNTER, beats, EL } from './levels.js?v=1';
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), R = Math.random, pick = a => a[Math.floor(R() * a.length)];
export const COST = .19, WARD = .16, PERFECT = .24;
const side = o => ({ hp: o.hp || 100, max: o.max || o.hp || 100, dum: 1, jadu: 0, ward: 0, wardT: 9, cool: 0, stun: 0, armor: '', ...o });

export class Duel {
  constructor(on) { this.on = on; this.state = 'idle'; this.sp = []; this.imps = []; this.n = 0 }
  // cfg: me {hp, dmg, dum, jadu}, foe ai, els, place favour, mission, swarm waves, vs (two people), net (friend elsewhere)
  start(cfg) {
    this.cfg = cfg; this.ai = cfg.foe ? { ...cfg.foe } : null; this.S = [side({ hp: 100, ...(cfg.me || {}), hp0: 0 }), side(cfg.vs ? { hp: 100 } : { hp: cfg.foe ? cfg.foe.hp : 1 })]; if (cfg.hp0) this.S[0].hp = cfg.hp0; this.sp = []; this.imps = []; this.lock = null; this.sup = null; this.draw = null; this.after = []; this.t = 0; this.state = 'fight'; this.rest = cfg.vs ? 0 : 1.6; this.q = []; this.strI = 0; this.phase = 1; this.armT = cfg.foe && cfg.foe.arm ? cfg.foe.arm * .5 : 1e9; this.freeze = null; this.taught = {};
    this.stats = { cast: 0, counter: 0, rally: 0, neat: 0, hits: 0, wards: 0, pward: 0, shell: 0, interrupt: 0, lock: 0, chain: 0, super: 0, pop: 0, sum: 0, noward: 0 }; this.mission = cfg.mission ? { ...cfg.mission, v: 0 } : null; if (cfg.waves) { this.wave = -1; this.left = 0; this.gap = 1.5; this.wT = 0 }
  }
  later(t, f) { this.after.push([t, f]) }
  get swarm() { return !!this.cfg.waves } get live() { return this.state === 'fight' }
  coming(i) { let b = null; for (const s of this.sp) if (s.by !== i && !s.dead && (!b || s.p > b.p)) b = s; return b }

  // ---------- what a magician can do
  // a finished rune. q = how neat it was, 0..1. Returns what became of it
  cast(i, el, q = .7, o = {}) {
    const a = this.S && this.S[i]; if (!this.live || !a) return ''; if (this.lock) return 'lock'; if (this.sup) return this.sup.i === i ? this.superRune(el, q) : ''; if (a.stun > 0) return 'stun';
    const inc = this.coming(i), right = inc && beats(el, inc.el); if (this.freeze) { if (!right) { this.on.wrong(this.freeze.el, el); return 'wrong' } this.taught[this.freeze.el] = 1; this.freeze = null; this.on.freeze(null) }
    if (!o.free && a.dum < COST) { this.on.dry(i); return 'dry' } if (!o.free) a.dum -= COST; if (i === 0) { this.stats.cast++; this.stats.sum += q; if (q > .85) { this.stats.neat++; this.count('neat') } }
    if (this.swarm) return this.zap(el, q);
    const fav = this.cfg.favour === el ? 1.15 : 1, me = i === 0 || this.cfg.vs, T = o.T || (me ? 1.15 : this.ai.T), pow = o.pow || (me ? 7.5 + 6.5 * q : this.ai.dmg) * fav * (1 + (a.dmg || 0)); return this.throwSpell(i, el, pow, T, q, 0, o), 'cast';
  }
  throwSpell(i, el, pow, T, q, rally, o = {}) { const s = { id: ++this.n, by: i, el, pow, T, q, rally, p: o.p || 0, lie: o.lie || '', dead: false, sup: o.sup, fake: Math.random() }; this.sp.push(s); this.on.launch(s); if (!this.cfg.vs && i === 0 && !o.sup) s.react = .26 + R() * .22; if (this.net && i === 0) this.net('c', { el, q: +q.toFixed(2), pw: +pow.toFixed(1), ra: rally, T: +T.toFixed(2) }); return s }
  ward(i) { const a = this.S && this.S[i]; if (!this.live || !a || a.stun > 0 || a.cool > 0 || this.lock || this.sup || this.freeze) return false; if (a.dum < WARD) { this.on.dry(i); return false } a.dum -= WARD; a.ward = .85; a.wardT = 0; a.cool = 1.05; if (i === 0) { this.stats.wards++; if (this.mission && this.mission.k === 'noward') this.mission.lost = true } this.on.ward(i); if (this.net && i === 0) this.net('w', {}); return true }
  push(i, v) { const L = this.lock; if (L) L.v[i] = Math.min(1.9, L.v[i] + v) }
  super(i) {
    const a = this.S && this.S[i]; if (!this.live || !a || a.jadu < 1 || a.stun > 0 || this.lock || this.sup || this.freeze) return false; a.jadu = 0;
    if (this.cfg.vs) { this.on.super(i, null); if (this.net && i === 0) this.net('su', {}); const l = [...this.cfg.els].sort(() => R() - .5).slice(0, 3); l.forEach((el, k) => this.later(.05 + k * .42, () => { if (this.live) { const s = this.throwSpell(i, el, 10, 1.25, .9, 0, { sup: 1 }); s.el = el } })); return true }
    const seq = []; while (seq.length < 5) { const e = pick(this.cfg.els); if (e !== seq[seq.length - 1]) seq.push(e) } this.sup = { i, seq, k: 0, t: this.cfg.supT || 8.5, T: this.cfg.supT || 8.5, hit: 0 }; this.draw = null; this.q = []; this.on.super(i, this.sup); return true;
  }
  superRune(el, q) {
    const s = this.sup, b = this.S[1]; if (el !== s.seq[s.k]) { this.on.wrong(s.seq[s.k], el); return 'wrong' } s.k++; s.hit++; this.on.superHit(el, s, q); if (this.swarm) { const l = this.imps.filter(m => !m.dead).sort((x, y) => y.p - x.p).slice(0, 2); l.forEach(m => this.pop(m, el)) } else { b.armor = ''; this.hurt(1, (6 + 4 * q) * (1 + (this.S[0].dmg || 0)), el, { sup: 1 }) } if (!this.live) return 'super'; if (s.k >= s.seq.length) this.endSuper(true); return 'super';
  }
  endSuper(all) { const s = this.sup; this.sup = null; if (all) { this.stats.super++; this.count('super'); if (!this.swarm) { this.S[1].stun = 2; this.hurt(1, 9, 'fire', { sup: 1 }) } } this.sp.forEach(x => { if (x.by === 1) this.kill(x, 'gone') }); this.rest = Math.max(this.rest, 1.2); this.on.superEnd(all, s) }

  // ---------- every frame
  update(dt) {
    if (!this.S || this.state === 'idle') return; for (let i = this.after.length - 1; i >= 0; i--) { const e = this.after[i]; e[0] -= dt; if (e[0] <= 0) { this.after.splice(i, 1); e[1]() } } if (!this.live || this.freeze) return; this.t += dt;
    this.S.forEach((a, i) => { a.dum = cl(a.dum + dt * (.125 + (this.cfg.vs ? .02 : 0)) * (1 + (a.dumP || 0))); a.ward = Math.max(0, a.ward - dt); a.wardT += dt; a.cool = Math.max(0, a.cool - dt); if (a.stun > 0) { a.stun -= dt; if (a.stun <= 0) this.on.wake(i) } });
    if (this.sup) { this.sup.t -= dt; if (this.sup.t <= 0) this.endSuper(false); return }
    if (this.lock) return this.tug(dt);
    for (const s of this.sp) if (!s.dead) { s.p += dt / s.T; if (s.react != null && (s.react -= dt) <= 0) { s.react = null; this.reply(s) } }
    // spells that pass each other meet
    for (const a of this.sp) if (a.by === 0 && !a.dead) for (const b of this.sp) if (b.by === 1 && !b.dead && !a.dead && a.p + b.p >= 1 && a.p > .04) this.meet(a, b);
    if (this.lock) return; for (const s of this.sp) if (!s.dead && s.p >= 1) { if (this.net && s.by === 0) { s.p = 1; s.wait = (s.wait || 0) + dt; if (s.wait > .7) this.kill(s, 'gone') } else this.arrive(s) } this.sp = this.sp.filter(s => !s.dead); if (!this.live) return;
    if (this.cfg.teach && !this.cfg.auto) { const s = this.coming(0); if (s && !this.taught[s.el] && s.p > .42 && Object.keys(this.taught).length < 3) { this.freeze = s; this.on.freeze(s) } }
    if (this.swarm) this.hatch(dt); else if (!this.cfg.vs) this.think(dt);
  }
  kill(s, why) { s.dead = true; this.on.gone(s, why) }
  meet(a, b) {
    const w = beats(a.el, b.el) ? a : beats(b.el, a.el) ? b : null, on = this.on;
    if (w) {      // the better rune swallows the other and flies on with its strength
      const l = w === a ? b : a, i = w.by; l.dead = true; w.pow = Math.min(46, w.pow * .62 + l.pow * .80); w.rally = Math.max(w.rally, l.rally) + 1; w.T = Math.max(.72, Math.min(w.T, l.T) * (i === 0 ? .92 : .95)); w.turned = 1; if (!this.cfg.vs && i === 0) w.react = .16 + R() * .18; else w.react = null; const S = this.S[i]; S.dum = cl(S.dum + .17); this.fill(i, .10 + .08 * w.q); if (i === 0) { this.stats.counter++; this.stats.rally = Math.max(this.stats.rally, w.rally); this.count('counter') } this.best('rally', w.rally); on.turn(w, l);
    } else if (a.el === b.el) { if (this.cfg.vs || a.sup || b.sup || this.sp.filter(s => !s.dead).length > 2) { a.dead = b.dead = true; on.clash(a, b) } else { this.lock = { a, b, el: a.el, x: 0, t: 0, v: [0, 0], pow: (a.pow + b.pow) * .85, at: a.p }; this.draw = null; this.q = []; on.lock(this.lock) } }
    else { const [s, t] = a.pow >= b.pow ? [a, b] : [b, a]; t.dead = true; s.pow -= t.pow * .75; if (s.pow < 3) s.dead = true; else s.T *= 1.1; on.clash(a, b, s) }
  }
  tug(dt) {
    const L = this.lock; L.t += dt; const foe = this.ai ? this.ai.push * (1 + L.t * .10) * (.85 + .3 * Math.sin(L.t * 2.1)) : 0; L.v[0] *= Math.exp(-dt * 2.6); L.x = cl(L.x + (L.v[0] * .62 - foe * .55) * dt, -1, 1); L.pow += dt * 2.5; if (Math.abs(L.x) < 1 && L.t < 7) return;
    this.lock = null; const w = L.x > 0 ? 0 : 1; L.a.dead = L.b.dead = true; this.on.unlock(w, L); if (w === 0) { this.stats.lock++; this.count('lock'); this.fill(0, .25); this.S[1].armor = ''; this.S[1].stun = 1.4 } this.hurt(1 - w, L.pow * (w ? .8 : 1.1), L.el, { big: 1 }); this.rest = Math.max(this.rest, 1.1);
  }
  arrive(s) {
    const i = 1 - s.by, b = this.S[i], mine = i === 0; s.dead = true;
    if (b.ward > 0) { const p = b.wardT < PERFECT, d = p ? 0 : s.pow * .25; if (p) { b.dum = cl(b.dum + .22); this.fill(i, .12) } if (mine && p) { this.stats.pward++; this.count('pward') } b.ward = Math.min(b.ward, .15); this.on.block(i, s, p); if (d) this.hurt(i, d, s.el, { soft: 1 }); this.tell(i, p ? 'p' : 'w'); return }
    if (b.armor) { if (beats(s.el, b.armor)) { const was = b.armor; b.armor = ''; b.stun = 2.3; this.armT = this.ai.arm; this.on.shell(i, was, s); if (!mine) { this.stats.shell++; this.count('shell') } this.hurt(i, s.pow * 1.3, s.el, { big: 1, s }) } else { this.on.shell(i, '', s); this.hurt(i, s.pow * .3, s.el, { soft: 1 }) } return }
    if (!mine && this.draw && !this.cfg.vs) { this.draw = null; this.q = []; this.rest = Math.max(this.rest, .9); this.stats.interrupt++; this.count('interrupt'); this.on.interrupt() } this.hurt(i, s.pow * (b.stun > 0 ? 1.3 : 1), s.el, { s, big: s.rally > 1 }); this.tell(i, 'h');
  }
  tell(i, r) { if (this.net && i === 0) this.net('h', { hp: +this.S[0].hp.toFixed(1), r }) }
  hurt(i, d, el, o = {}) {
    const b = this.S[i]; if (!this.live) return; b.hp = Math.max(0, b.hp - d); if (i === 0) { if (!o.soft) this.stats.hits++; this.fill(0, .05) } else this.fill(0, o.sup ? 0 : .05); if (this.cfg.vs) this.fill(1 - i, .06); this.on.hit(i, d, el, o);
    if (b.hp <= 0) { if (this.net && i === 1) { b.hp = .1; return } return this.finish(1 - i) }
    if (i === 1 && this.ai && this.ai.phase && this.phase === 1 && b.hp < b.max * .5) { this.phase = 2; Object.assign(this.ai, { w: this.ai.w * .86, T: this.ai.T * .90, rest: this.ai.rest * .8, hide: .45, arm: 9 }); this.draw = null; this.q = []; this.rest = 2.8; this.on.rage() }
  }
  // the friend's device says how our spell ended
  verdict(hp, r) { const s = this.sp.find(x => x.by === 0 && x.p >= .8) || this.sp.find(x => x.by === 0), b = this.S[1], d = b.hp - hp; if (s) s.dead = true; if (r === 'p' || r === 'w') this.on.block(1, s || { el: 'fire', by: 0 }, r === 'p'); b.hp = Math.max(0, hp); if (d > .01) this.on.hit(1, d, s ? s.el : 'fire', { s, soft: r === 'w' }); this.sp = this.sp.filter(x => !x.dead); if (hp <= 0) this.finish(0) }
  fill(i, v) { const a = this.S[i], was = a.jadu; a.jadu = cl(a.jadu + v * (1 + (a.jaduP || 0))); if (was < 1 && a.jadu >= 1) this.on.ready(i) }
  count(k) { const M = this.mission; if (!M || M.done || M.k !== k) return; M.v++; if (M.v >= M.n) { M.done = true; this.on.mission(M) } }
  best(k, v) { const M = this.mission; if (!M || M.done || M.k !== k) return; M.v = Math.max(M.v, v); if (M.v >= M.n) { M.done = true; this.on.mission(M) } }
  finish(w) { if (!this.live) return; this.state = 'over'; this.winner = w; this.lock = this.sup = this.draw = null; this.sp.forEach(s => { if (!s.dead) this.kill(s, 'gone') }); this.sp = []; const M = this.mission; if (M && !M.done && w === 0) { if (M.k === 'nohit') M.done = this.stats.hits <= M.n; if (M.k === 'noward') M.done = !M.lost } this.on.finish(w) }

  // ---------- the rival's mind
  reply(s) {      // your spell is on its way to them
    const A = this.ai, b = this.S[1]; if (!A || b.stun > 0 || b.armor || s.dead || !this.live) return; const tired = Math.max(0, s.rally) * .085 + (s.q - .5) * .30, busy = this.draw ? .45 : 1, r = R();
    const ans = Math.max(.04, (s.turned ? A.ans * 1.25 : A.ans) - tired) * busy; let el = ''; if (r < ans) el = COUNTER[s.el]; else if (r < ans + A.lock * busy && !s.turned) el = s.el; else { if (R() < A.ward * busy) this.later(Math.max(0, (1 - s.p) * s.T - .3 * R() - .05), () => { if (this.live && !s.dead && b.stun <= 0) { b.ward = .6; b.wardT = R() < .4 ? 0 : .4; this.on.ward(1) } }); return }
    this.draw = null; this.on.answer(el); this.later(.10, () => { if (this.live && !s.dead && b.stun <= 0) this.throwSpell(1, el, A.dmg * .8, Math.max(.95, A.T * .62), .7, s.rally) });
  }
  think(dt) {
    const b = this.S[1], A = this.ai; if (b.stun > 0) { this.draw = null; return } this.armT -= dt; if (A.arm && this.armT <= 0 && !b.armor && !this.draw) { b.armor = pick(this.cfg.els); this.armT = A.arm; this.on.armor(b.armor) }
    const d = this.draw; if (d) { const was = d.t; d.t += dt; if (d.to && d.t > d.w * .55 && was <= d.w * .55) { d.el = d.to; d.to = ''; d.lie = ''; d.w += .30; this.on.feint(d) } if (d.t >= d.w) { this.draw = null; this.throwSpell(1, d.el, A.dmg * (this.cfg.favour === d.el ? 1.1 : 1), A.T, .8, 0, { lie: d.lie }); this.rest = this.q.length ? .22 : A.rest * (.75 + R() * .5) } return }
    this.rest -= dt; if (this.rest > 0) return; if (!this.q.length) { if (this.sp.filter(s => s.by === 1).length) { this.rest = .2; return } const l = A.str; this.q = (this.strI < l.length ? l[this.strI] : pick(l)).split(' '); this.strI++ }
    const [el, to] = this.q.shift().split('>'), hide = R() < A.hide; this.draw = { el, to: to || '', t: 0, w: A.w, hide, lie: R() < A.lie ? pick(ELS.filter(e => e !== el)) : '' }; this.on.draw(this.draw);
  }

  // ---------- ink blots
  hatch(dt) {
    const W = this.cfg.waves; if (this.left <= 0 && !this.imps.length) { this.gap -= dt; if (this.gap <= 0) { this.wave++; if (this.wave >= W.length) return this.finish(0); this.left = W[this.wave][0]; this.wT = .3; this.gap = 1.6; this.on.wave(this.wave, W.length) } }
    if (this.left > 0) { this.wT -= dt; if (this.wT <= 0) { this.left--; const last = this.imps[this.imps.length - 1], twin = last && !last.twin && R() < .5, el = twin ? last.el : pick(this.cfg.els); this.wT = W[this.wave][1] * (.8 + R() * .4) * (twin ? 1.5 : .7); const lane = [-1, 1, -.4, .5, 0][this.n % 5] + (R() - .5) * .3; const m = { id: ++this.n, el, twin, p: 0, T: W[this.wave][2], lane, up: R(), ph: R() * 6 }; this.imps.push(m); this.on.hatch(m) } }
    for (const m of this.imps) if (!m.dead) { m.p += dt / m.T; if (m.p >= 1) { m.dead = true; const a = this.S[0]; if (a.ward > 0) { this.on.block(0, m, a.wardT < PERFECT); this.on.pop(m, '') } else { this.on.splat(m); this.hurt(0, 12, m.el, {}) } } } this.imps = this.imps.filter(m => !m.dead);
  }
  zap(el, q) {
    const l = this.imps.filter(m => !m.dead && !m.hit && beats(el, m.el)).sort((a, b) => b.p - a.p); if (!l.length) { this.on.fizz(el); return 'fizz' } const hit = l.slice(0, q > .8 ? 2 : 1); hit.forEach((m, k) => { m.hit = 1; this.on.zap(el, m, k); this.later(.24 + k * .10, () => { if (!m.dead) this.pop(m, el) }) }); if (hit.length > 1) { this.stats.chain++; this.count('chain') } this.S[0].dum = cl(this.S[0].dum + .12 * hit.length); this.fill(0, .055 * hit.length + .03 * q); return 'cast';
  }
  pop(m, el) { m.dead = true; this.stats.pop++; this.on.pop(m, el); this.imps = this.imps.filter(x => !x.dead) }
}
// plays by itself: for the title picture and for testing. skill 0..1
export function autopilot(D, i, skill, dt) {
  if (!D.live) return; const a = D.S[i], A = a.auto = a.auto || { w: .8 }; if (D.lock) { D.push(i, dt * (1.2 + skill * 1.6) * 2.2); return } A.w -= dt; if (A.w > 0 || a.stun > 0) return; const q = cl(.35 + skill * .55 + (R() - .5) * .4);
  if (D.freeze) { D.cast(i, COUNTER[D.freeze.el], q); A.w = .5; return } if (D.sup) { if (D.sup.i === i) { D.cast(i, D.sup.seq[D.sup.k] || 'fire', q); A.w = 1.5 - skill * .6 } return } if (a.jadu >= 1 && R() < skill * .2) { D.super(i); A.w = .6; return }
  if (D.swarm) { const m = D.imps.filter(m => !m.hit).sort((x, y) => y.p - x.p)[0]; if (m) { const ok = R() < .35 + skill * .62; D.cast(i, ok ? COUNTER[m.el] : pick(D.cfg.els), q); A.w = 1.75 - skill * .9 } return }
  const s = D.coming(i); if (s) { if (s.seen !== i) { s.seen = i; A.w = .95 - skill * .45; return } const left = (1 - s.p) * s.T; if (s.done) { return } if (R() < .30 + skill * .62) { D.cast(i, COUNTER[s.el], q); s.done = 1; A.w = .35 } else if (left < .5 && R() < .5) { D.ward(i); s.done = 1; A.w = .4 } else { if (R() < .5) D.cast(i, pick(D.cfg.els), q); A.w = .5 } return }
  const b = D.S[1 - i]; if (a.dum > .55 && R() < .5) { D.cast(i, b.armor && R() < skill ? COUNTER[b.armor] : pick(D.cfg.els), q); A.w = 1.7 - skill * .8 } else A.w = .3;
}
