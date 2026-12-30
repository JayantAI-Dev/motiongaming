// The duel: two fighters, their cuts, guards, parries and openings. The same rules move both; a rival is driven by think().
// A cut is named by the side it starts from on the attacker's own body. TO = where it travels, seen by the one who makes it.
import { FIGHTERS } from './levels.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random, pick = a => a[Math.floor(R() * a.length)];
export const MIR = { R: 'L', L: 'R', U: 'U', D: 'D', T: 'T' }, TO = { R: 'L', L: 'R', U: 'D', D: 'U', T: 'F' };
const meets = (mine, theirs) => theirs === 'T' ? mine !== 'D' : TO[mine] === MIR[theirs];
// screen direction of the swipe that meets a cut
export const ANSWER = { R: [-1, 0], L: [1, 0], U: [0, 1], D: [0, -1], T: [-1, 0] };
const side = (f, o) => ({ f, hp: o.hp, max: o.hp, josh: 0, atk: null, lock: 0, sh: false, shE: 1, step: 0, stepD: 0, v: 0, back: 0, open: 0, n: 0, last: '', guard: 'N', g2: '', stun: 0, combo: 0, ...o });

export class Duel {
  constructor(on) { this.on = on; this.theta = 0; this.oz = -.3; this.t = 0; this.state = 'idle' }
  // cfg: me {hp, dmg, ...perks}, foe ai, dist, ease 0..1, teach, mission, vs (two people)
  start(a, b, cfg) {
    this.cfg = cfg; this.show = null; this.S = [side(a, { hp: cfg.me.hp || 100, dmg: 9 * (1 + (cfg.me.dmg || 0)) }), side(b, { hp: cfg.foe.hp, dmg: cfg.foe.dmg })]; if (cfg.hp0) this.S[0].hp = cfg.hp0; this.ai = cfg.foe; this.dist = cfg.dist || 1.95; this.t = 0; this.state = 'fight'; this.seq = null; this.rest = cfg.vs ? 0 : 1.4; this.gT = .5; this.stats = { parry: 0, perfect: 0, dodge: 0, combo: 0, josh: 0, shield: 0, hits: 0, cuts: 0, lost: 0 }; this.mission = cfg.mission || null; this.after = []; this.phase = 1; this.taught = 0; this.freeze = null; this.first = true; this.strI = 0; this.place();
  }
  later(t, f) { this.after.push([t, f]) }
  get me() { return this.S[0] } get foe() { return this.S[1] }
  // duel space to world: the pair stands on an axis that can be turned for the side view
  place(dt = 1) {
    const s = Math.sin(this.theta), c = Math.cos(this.theta), D = this.dist / 2; this.S.forEach((a, i) => { const u = (i ? -1 : 1) * (D + a.back) + (this.off || 0), v = a.v * (i ? -1 : 1); a.f.x = v * c - u * s; a.f.z = v * s + u * c + this.oz }); const [a, b] = this.S; const dx = b.f.x - a.f.x, dz = b.f.z - a.f.z, y = Math.atan2(dx, dz); if (dt >= 1) { a.f.yaw = y; b.f.yaw = y + Math.PI } else { const f = i => this.show === i ? Math.atan2(.4 - this.S[i].f.x, 3 - this.S[i].f.z) : y + i * Math.PI, r = this.show == null ? dt : dt * .4; [a, b].forEach((s, i) => { const k = i === this.show ? r : dt; let d = f(i) - s.f.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); s.f.yaw += d * (1 - Math.exp(-k * 12)) }) }
  }
  turn(th) { this.theta = th; this.place(); for (const a of this.S) { a.f.first = true; for (const k of 'LR') a.f.feet[k].wx = null; for (const c of a.f.chains) c.pts = null } }

  // ---------- what a player can do
  // dir: which cut. ang: tilt of the blade's path. lag: how old the news is (phones, cameras)
  cut(i, dir, { ang = 0, power = 1, lag = 0 } = {}) {
    if (this.state !== 'fight') return ''; const a = this.S[i], b = this.S[1 - i], k = b.atk; if (this.freeze) { if (!meets(dir, k.dir)) { this.on.wrong(i); return 'wrong' } this.freeze = null; this.on.freeze(null); this.taught++; k.t = Math.max(k.t, -.10) }
    if (a.stun > 0 || a.lock > 0) return ''; a.sh = false; a.f.sh = 0;
    if (k && !k.res) {
      const dt = k.t - lag, e = this.ease(i), P = .085 + e * .055 + (this.cfg.me.win || 0) * (i === 0), O = .21 + e * .12;
      if (dt < -O - .05) { if (k.T > .5 || dt < -O - .12) { a.lock = .26; a.f.swing(dir, .14, { reach: .25, ang }); this.on.whoosh(i, .5); this.on.early(i); return 'early' } }
      const t = Math.max(.045, -k.t); a.f.swing(dir, t, { reach: .30, ang: ang * .6 }); a.lock = .18; this.on.whoosh(i, .5); if (meets(dir, k.dir)) { k.res = { perfect: Math.abs(dt) <= P, dt }; return k.res.perfect ? 'perfect' : 'ok' } k.wrong = true; return 'wrong';
    }
    const vs = this.cfg.vs; if (a.atk || a.wait) { if (!vs) a.buf = { dir, ang, t: .22 }; return '' } const T = vs ? .52 : .17; a.atk = { dir, t: -T, T, ang, power, tell: false, storm: vs && a.josh >= 1 }; a.f.swing(dir, T, { wind: T, ang, reach: 1 }); this.on.swing(i, a.atk); this.stats.cuts += i === 0; return 'cut';
  }
  shield(i, v) { const a = this.S[i]; if (this.state !== 'fight') v = false; if (v && (a.stun > 0 || a.shE <= .05 || a.f.two || a.f.off)) return; if (v && !a.sh) this.on.guard(i); a.sh = v; a.f.sh = v ? 1 : 0 }
  step(i, d) { const a = this.S[i]; if (this.state !== 'fight' || a.stun > 0 || a.step > .12 || a.lock > .1) return; a.step = .50; a.stepD = d; a.stepT = 0; a.sh = false; a.f.sh = 0; a.f.dodge = 1; this.on.step(i, d); const k = this.S[1 - i].atk; if (this.freeze && (k.heavy || k.dir === 'T' || k.dir === 'U')) { this.freeze = null; this.on.freeze(null) } }
  // a friend's device tells us what became of our cut
  verdict(o, hp, e) { const w = this.S[0].wait, k = w ? w.k : this.S[0].atk || { dir: 'R' }; this.S[0].wait = null; this.S[0].atk = null; const b = this.S[1], keep = b.hp; this.apply(0, k, o); if (this.state === 'fight' && o !== 'storm') { b.hp = Math.min(keep, hp); b.shE = e; if (b.hp <= 0) this.finish(0, k) } }
  ease(i) { return this.cfg.vs ? .45 : i === 0 ? this.cfg.ease || 0 : 0 }

  // ---------- every frame
  update(dt) {
    if (!this.S) return; this.t += dt; const S = this.S; for (let i = this.after.length - 1; i >= 0; i--) { const e = this.after[i]; e[0] -= dt; if (e[0] <= 0) { this.after.splice(i, 1); e[1]() } }
    if (this.freeze) { this.idle(dt * .15); return }
    S.forEach((a, i) => {
      a.lock = Math.max(0, a.lock - dt); if (a.buf && !a.atk) { const q = a.buf; a.buf = null; this.cut(i, q.dir, q) } if (a.buf && (a.buf.t -= dt) <= 0) a.buf = null; if (a.stun > 0) a.stun -= dt; if (a.sh) { a.shE = Math.max(0, a.shE - dt * .09); if (a.shE <= .02) this.shield(i, false) } else a.shE = Math.min(1, a.shE + dt * .16);
      if (a.step > 0) { a.step -= dt; a.stepT += dt; if (a.step <= 0) a.f.dodge = 0 } const w = a.step > 0 ? a.stepD * .62 : i === 1 && !this.cfg.vs ? Math.sin(this.t * .55) * .24 : Math.sin(this.t * .41 + 1) * .05; a.v += (w - a.v) * (1 - Math.exp(-dt * (a.step > 0 ? 15 : 3.2))); a.back += (0 - a.back) * (1 - Math.exp(-dt * 2.2));
    });
    if (this.state === 'fight') { if (!this.cfg.vs) this.think(dt); S.forEach((a, i) => { const k = a.atk; if (!k) return; const was = k.t; k.t += dt; if (was < -.27 && k.t >= -.27) { k.tell = true; this.on.tell(i, k) }
      if (this.cfg.teach && i === 1 && this.taught < 2 && !k.res && k.t > -.12 && was <= -.12) { this.freeze = k; this.on.freeze(k); return }
      const human = i === 1 || this.cfg.vs, late = k.res || k.wrong ? 0 : human ? this.cfg.grace || .05 : 0; if (k.t >= late) { a.atk = null; this.land(i, k) } }) }
    { const w = S[0].wait; if (w && (w.t += dt) > .8) S[0].wait = null } this.place(dt); this.idle(dt);
    const M = this.mission; if (M && M.k === 'time' && !M.done && this.t > M.n) M.lost = true;
  }
  idle(dt) { const S = this.S; S.forEach((a, i) => { if (!this.cfg.vs && i === 1) a.f.guard = a.open > 0 || a.atk ? 'N' : a.guard; a.f.update(dt, this.eye(1 - i)) }) }
  eye(i) { const f = this.S[i].f; return (this.E = this.E || [f.root.position.clone(), f.root.position.clone()])[i].set(f.wx || f.x, f.ud.eye[1] * f.scale - .05, f.wz || f.z) }

  // ---------- two people: whoever is attacked decides what happened, here or on their own device
  judge(i, k) { const b = this.S[1 - i]; if (k.res) return k.res.perfect ? 'perfect' : 'met'; if (b.step > 0 && b.stepT > .02 && (k.dir === 'U' || k.dir === 'D')) return 'dodge'; if (k.storm) return 'storm'; if (b.sh) return 'shield'; return 'hit' }
  apply(i, k, o) {
    const a = this.S[i], b = this.S[1 - i], sd = k.dir === 'R' ? 1 : k.dir === 'L' ? -1 : 0, on = this.on; a.atk = null;
    if (o === 'perfect' || o === 'met') { const p = o === 'perfect'; on.clash(1 - i, p, k); a.f.push(sd * -.10, 0, -.10); a.back += p ? .16 : .08; b.back += .05; if (i === 1) { this.stats.parry++; if (p) this.stats.perfect++ } this.fill(1 - i, p ? .18 : .08); this.unbalance(i, p ? .85 : .40) }
    else if (o === 'dodge') { on.miss(1 - i, k); if (i === 1) this.stats.dodge++; this.fill(1 - i, .08); this.unbalance(i, .6, true) }
    else if (o === 'shield') { b.shE -= .26; b.f.play('block', .34); b.back += .10; on.shield(1 - i, k); if (b.shE <= 0) { this.shield(1 - i, false); b.stun = .7; b.f.play('recoil', .7, -1); on.broken(1 - i) } else { a.lock = Math.max(a.lock, .4); a.f.play('recoil', .4, sd) } }
    else if (o === 'storm') { b.stun = 1; this.toofan(i, k) } else { this.fill(1 - i, -.08); this.fill(i, .12); this.hurt(1 - i, k, a.dmg, 0); b.stun = Math.max(b.stun, .25) }
  }

  // ---------- a cut arrives
  land(i, k) {
    if (this.cfg.vs) { if (this.net && i === 0) { this.S[0].wait = { k, t: 0 }; return } const o = this.judge(i, k); this.apply(i, k, o); if (this.net) this.net('r', { o, d: k.dir, h: Math.round(this.S[0].hp * 10) / 10, e: Math.round(this.S[0].shE * 100) / 100 }); return }
    const a = this.S[i], b = this.S[1 - i], me = i === 0, on = this.on, sd = k.dir === 'R' ? 1 : k.dir === 'L' ? -1 : 0;
    if (k.res) {   // blade meets blade
      const p = k.res.perfect; on.clash(1 - i, p, k); a.f.push(sd * -.10, 0, -.10); a.back += p ? .16 : .08; b.back += .05; if (!me) { this.stats.parry++; if (p) this.stats.perfect++; this.count('parry'); if (p) this.count('perfect') } this.fill(1 - i, p ? .15 : .06); const last = !this.seq || this.seq.i >= this.seq.l.length;
      if (last || (this.cfg.teach && p)) { this.seq = null; a.big = p; this.unbalance(i, p ? 1.75 + this.ease(0) * .5 : 1.10 + this.ease(0) * .4) } else { a.f.play('recoil', .22, sd); this.seqT = .16 } return;
    }
    if (b.step > 0 && b.stepT > .02 && (k.heavy || k.dir === 'U' || k.dir === 'T')) { on.miss(1 - i, k); this.stats.dodge++; this.count('dodge'); this.fill(1 - i, .06); if (!this.seq || this.seq.i >= this.seq.l.length) { this.seq = null; this.unbalance(i, 1.05, true) } return }
    if (b.sh && !k.heavy) { b.shE -= .24; b.f.play('block', .34); b.back += .10; if (i === 1) this.stats.shield++; if (i === 1 && this.mission && this.mission.k === 'noshield') this.mission.lost = true; on.shield(1 - i, k); if (b.shE <= 0) { this.shield(1 - i, false); b.stun = .7; b.f.play('recoil', .7, -1); on.broken(1 - i) } return }
    // a rival's guard
    if (me) {
      const jf = a.josh >= 1; if (jf) return this.toofan(i, k);
      if (b.open > 0) { if (b.last === k.dir) { on.clash(1, false, k, 'same'); b.open = 0; a.f.play('recoil', .30, sd); a.lock = .30; this.rest = .35; b.f.act = null; return } b.last = k.dir; b.n++; b.open = Math.min(b.open + .22, 1.3); this.stats.combo = Math.max(this.stats.combo, b.n); this.best('combo', b.n); this.fill(0, .05 + b.n * .015); this.hurt(1, k, a.dmg * (.9 + b.n * .16), b.n); if (b.n >= (b.big ? 5 : 4) + (this.cfg.me.combo || 0) && b.hp > 0) { b.open = 0; this.later(.12, () => { if (this.state === 'fight') { b.f.play('shove', .45); a.back += .32; this.rest = .9; b.guard = pick(['L', 'R', 'U']) } }) } return }
      if (b.atk) { this.hurt(1, k, a.dmg * .5, 0, true); return }
      if (b.guard === MIR[k.dir] || b.g2 === MIR[k.dir]) { on.clash(1, false, k, 'guard'); b.f.push(sd * .06, 0, -.05); a.f.play('recoil', .34, sd); a.lock = .34; if (R() < this.ai.ctr) this.rest = Math.min(this.rest, .12); return }
      this.fill(0, .04); this.hurt(1, k, a.dmg * .75, 0); b.guard = MIR[k.dir]; this.gT = 1.1; this.rest = Math.min(this.rest, .5); return;
    }
    this.fill(1 - i, -.08); this.hurt(1 - i, k, a.dmg * (k.heavy ? 1.45 : 1), 0); if (b.sh && k.heavy) { b.shE = 0; this.shield(1 - i, false); on.broken(1 - i) }
  }
  unbalance(i, t, whiff) { const a = this.S[i]; a.open = t; a.n = 0; a.last = ''; a.f.play(whiff ? 'open' : 'recoil', whiff ? t : Math.min(.5, t), 1); if (!whiff && t > .6) this.later(.34, () => { if (a.open > .2 && !a.f.act) a.f.play('open', a.open) }); if (this.cfg.vs) a.stun = t; this.on.open(i, t) }
  hurt(i, k, dmg, n = 0, soft) {
    const a = this.S[i], sd = k.dir === 'R' ? 1 : k.dir === 'L' ? -1 : 0; a.hp = Math.max(0, a.hp - dmg); if (i === 0) { this.stats.hits++; this.stats.lost += dmg } if (!soft) { a.f.play('hit', .42, sd); if (a.open > 0) this.later(.36, () => { if (a.open > .15 && !a.f.act) a.f.play('open', a.open) }) } a.back += .07 + (k.heavy ? .2 : 0) + (k.spec ? .12 : 0); a.f.push(sd * .10, sd * -.15, -.12); this.on.hit(i, k, dmg, n); if (a.hp <= 0) return this.finish(1 - i, k);
    if (this.ai.phase && i === 1 && this.phase === 1 && a.hp < a.max * .5) { this.phase = 2; this.ai = { ...this.ai, w: this.ai.w * .88, rest: this.ai.rest * .8, two: .65 }; this.seq = null; a.atk = null; a.open = 0; this.rest = 2.4; a.f.play('taunt', 1.9); this.on.rage() }
  }
  toofan(i, k) {
    const a = this.S[i], b = this.S[1 - i]; a.josh = 0; this.stats.josh += i === 0; this.count('josh'); b.open = Math.max(b.open, 1.4); b.atk = null; this.seq = null; b.n = 0; this.on.toofan(i); const D = { R: ['L', 'U'], L: ['R', 'U'], U: ['R', 'L'], D: ['L', 'U'], T: ['R', 'L'] }[k.dir]; const h = 12 * (1 + (this.cfg.me.dmg || 0)); this.hurt(1 - i, { ...k, spec: 1 }, h, 1); a.lock = .85; if (this.state !== 'fight') return;
    D.forEach((d, j) => { this.later(.10 + j * .24, () => { if (this.state === 'fight') { a.f.swing(d, .15, { wind: .15 }); this.on.whoosh(i, 1) } }); this.later(.25 + j * .24, () => { if (this.state !== 'fight') return; this.on.bolt(1 - i); this.hurt(1 - i, { dir: d, spec: 1, heavy: j === 1 }, h, j + 2) }) }); this.later(.9, () => { if (this.state === 'fight') { b.open = 0; this.rest = .8 } });
  }
  fill(i, v) { const a = this.S[i], was = a.josh; a.josh = cl(a.josh + v * (v > 0 && i === 0 ? 1 + (this.cfg.me.josh || 0) : 1), 0, 1); if (was < 1 && a.josh >= 1) this.on.ready(i) }
  count(k) { const M = this.mission; if (!M || M.done || M.k !== k) return; M.v = (M.v || 0) + 1; if (M.v >= M.n) { M.done = true; this.on.mission(M) } }
  best(k, v) { const M = this.mission; if (!M || M.done || M.k !== k) return; M.v = Math.max(M.v || 0, v); if (M.v >= M.n) { M.done = true; this.on.mission(M) } }
  finish(w, k) {
    this.state = 'over'; this.winner = w; this.seq = null; for (const a of this.S) { a.atk = null; a.sh = false; a.f.sh = 0; a.open = 0 } const M = this.mission; if (M && !M.done && w === 0) { if (M.k === 'noshield' || M.k === 'time') M.done = !M.lost; if (M.k === 'nohit') M.done = this.stats.hits <= M.n }
    this.on.finish(w, k);
  }

  // ---------- the rival's mind
  think(dt) {
    const b = this.foe, a = this.me, A = this.ai; if (b.open > 0) { b.open -= dt; if (b.open <= 0) { b.f.act = null; this.rest = Math.min(this.rest, .55); b.guard = pick(['L', 'R', 'U']); this.on.shut() } return } if (b.stun > 0) return;
    const q = this.seq; if (q) { if (b.atk) { const k = b.atk; if (k.feint && k.t > -.46 && !k.res) { k.dir = k.feint; k.feint = null; k.t = -.46; b.f.swing(k.dir, .46, { wind: .46 }); this.on.feint(k) } return } this.seqT -= dt; if (this.seqT > 0) return; if (q.i >= q.l.length) { this.seq = null; this.rest = A.rest * (.75 + R() * .5); return }
      const s = q.l[q.i], d = s[0], heavy = s[1] === '!', w = A.w * (q.i ? .74 : 1) * (heavy ? 1.22 : 1) * (this.first ? 1.15 : 1); q.i++; this.first = false; this.seqT = .10; const k = b.atk = { dir: d, t: -w, T: w, heavy }; if (!heavy && w > .62 && R() < A.fe) k.feint = pick(['R', 'L', 'U'].filter(x => x !== d)); b.f.swing(d, w, { wind: w, ang: d === 'R' || d === 'L' ? (R() - .5) * .5 : 0 }); this.on.windup(k); return }
    this.gT -= dt; if (this.gT <= 0) { this.gT = A.gs * (.7 + R() * .6); const o = ['L', 'R', 'U'].filter(x => x !== b.guard); b.guard = pick(o); b.g2 = R() < A.two ? pick(['L', 'R', 'U'].filter(x => x !== b.guard)) : ''; this.on.guardMove(b.guard, b.g2) }
    this.rest -= dt; if (this.rest <= 0 && !a.atk) { const l = A.str; const n = this.strI < l.length ? l[this.strI] : pick(l); this.strI++; this.seq = { l: n.split(' '), i: 0 }; this.seqT = 0 }
  }
}
// plays by itself, for the title screen and for testing. skill 0..1
export function autopilot(D, i, skill, dt) {
  const a = D.S[i], b = D.S[1 - i], k = b.atk; if (D.state !== 'fight') return; const A = a.auto = a.auto || { w: 0 }; if (k && !k.res && !k.wrong) { if (!k.plan) k.plan = { ok: R() < skill, at: R() < skill * .7 ? -.05 : -.17, step: k.heavy && R() < .6 }; if (k.plan.ok && k.t > k.plan.at - (D.freeze ? 1 : 0)) { if (k.plan.step) D.step(i, R() < .5 ? -1 : 1); else D.cut(i, { R: 'R', L: 'L', U: 'D', D: 'U', T: pick(['R', 'L']) }[k.dir]); k.plan.ok = false } return }
  A.w -= dt; if (A.w > 0) return; if (b.open > 0) { D.cut(i, pick(['R', 'L', 'U', 'D'].filter(x => x !== b.last && !(b.n === 0 && x === 'D')))); A.w = .27 + R() * .12 } else if (!k && R() < skill * .02) { D.cut(i, pick(['R', 'L', 'U'].filter(x => MIR[x] !== b.guard))); A.w = .6 + R() }
}
