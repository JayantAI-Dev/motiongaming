// One shift at the stall: who comes, what they want, where the chai lands and what it earns. No drawing in here.
import { KINDS, CAST } from './levels.js?v=1';
export const TOP = .922, GH = .150, RT = .046, GZ = .17, STAND = -.52;
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const FLOW = .62, PERFECT = .036, KADAK = 10, KADAK_T = 8, SHAKES = 4, G = 9.8;
export class Shift {
  /* o: {cfg, xs: [slot x...], gx: glass x per slot, pool: [customers], kettle, on: {events}, auto, skill} */
  constructor(o) {
    Object.assign(this, o); const c = this.cfg; this.t = 0; this.left = c.time || 0; this.money = 0; this.cups = 0; this.machine = 0; this.streak = 0; this.best = 0; this.angry = 0; this.kadak = 0; this.kN = 0; this.done = false; this.closing = false; this.over = 0; this.S = { perfect: 0, long: 0, streak: 0, tray: 0, masala: 0, kadak: 0, fast: 0, spill: 0, people: 0 };
    this.slots = this.xs.map((x, i) => ({ i, x, gx: this.gx[i], cust: null, order: null, busy: 0 })); this.next = .1; this.rushT = 0; this.rushI = 0; this.first = 2; this.chai = 1; this.cap = this.kettle.cap; this.calm = this.kettle.calm || 1; this.wait = this.kettle.wait || 1;
    this.k = { x: this.gx[0], y: TOP + GH + .10, h: 0, tilt: 0, on: false, flow: 0, tipx: 0, tipy: 0, shake: 0 }; this.pour = 0; this.gapT = 9; this.cur = null; this.curT = 9; this.wind = 0; this.missed = 0; this.a = { t: 0, g: null, n: 0 }; this.lowSaid = false; this.input = { x: this.gx[0], pour: false, h: 0, shakes: 0 };
  }
  get mult() { return Math.min(2, 1 + Math.floor(this.streak / 5) * .25) }
  get rush() { return this.rushT > 0 }
  glasses() { const o = []; for (const s of this.slots) if (s.order) o.push(...s.order.g); return o }
  // endless mode grows harder with time
  params() { const c = this.cfg; if (!c.endless) return c; const u = cl(this.t / 210, 0, 1), m = this.t; return { ...c, gap: 3.9 - 2.1 * u, pat: 23 - 11 * u, tol: .115 - .04 * u, max: m < 18 ? 1 : m < 50 ? 2 : 3, mix: { cut: 3, full: m > 12 ? 2 : 0, masala: m > 28 ? 2 : 0, long: m > 50 ? 2 : 0 } } }

  spawn() {
    const free = this.slots.filter(s => !s.cust); if (!free.length) return false; const av = this.pool.filter(c => c.free && !(this.lastWho === c.name)); if (!av.length) return false; const s = free[Math.random() * free.length | 0], c = av[Math.random() * av.length | 0]; this.lastWho = c.name; s.cust = c; c.slot = s; c.mad = 0; c.film = false; c.cup = null; c.idle = Math.random() * 4 | 0; const side = (s.i < this.slots.length / 2 ? -1 : 1) * (Math.random() < .85 ? 1 : -1), far = this.far || 2.4;
    c.put(side * far, -1.5 - Math.random() * .5); c.yaw = -side * Math.PI / 2; c.set('walk'); c.go([[s.x + side * .30, -1.12], [s.x, STAND]], this.rush ? 2.1 : 1.65, () => this.arrive(s, c)); return true;
  }
  arrive(s, c) {
    if (this.closing) { this.leave(s, c); return } const P = this.params(), C = CAST[c.name], w = {}; let sum = 0; for (const k in P.mix) if (P.mix[k]) sum += w[k] = P.mix[k] * (1 + (C.like[k] || 0)) * (this.rush && k === 'cut' ? 2 : 1); let r = Math.random() * sum, kind = 'cut'; for (const k in w) { r -= w[k]; if (r <= 0) { kind = k; break } }
    let n = 1; if (P.max > 1) { const more = (C.more ? .30 : 0) + (this.rush ? .25 : 0); n = Math.random() < .38 + more ? 2 : 1; if (n === 2 && P.max > 2 && Math.random() < .30 + more) n = 3 } if (kind === 'long' || kind === 'masala') n = Math.min(n, 2);
    const K = KINDS[kind], gs = [], dx = this.gd || .105; for (let i = 0; i < n; i++) gs.push({ x: s.gx + (i - (n - 1) / 2) * dx, z: GZ, kind, line: K.line, tol: P.tol, lvl: 0, fr: 0, st: 'fill', hit: 9, mix: 0, pid: 0, born: this.t + i * .07, slot: s });
    s.order = { kind, n, g: gs, pat: (P.pat * C.pat + (n - 1) * 4 + (K.mix ? 2.5 : 0)) * this.wait, t: 0, pay: 0, cust: c }; c.film = kind === 'long' && c.name === 'rhea'; c.set('order'); this.on.order && this.on.order(s);
  }
  leave(s, c, how = 'leave') {
    const side = Math.random() < .5 ? -1 : 1, far = this.far || 2.4; c.set(how); s.cust = null; s.order = null; c.go([[c.x + side * .22, -1.05], [side * far * 1.05, -1.3 - Math.random() * .6]], how === 'storm' ? 2.3 : 1.5, () => { c.free = true; c.root && (c.root.visible = false); c.set('away'); this.on.gone && this.on.gone(c) });
  }
  // ---------------------------------------------------------------- what happens to a glass
  judge(g) {
    const s = g.slot, o = s.order, d = g.lvl - g.line, K = KINDS[g.kind]; let q = Math.abs(d) <= PERFECT ? 2 : Math.abs(d) <= g.tol ? 1 : 0, why = q === 2 ? 'Perfect' : q ? 'Good' : 'Too much'; const froth = g.fr / Math.max(.05, g.lvl); g.froth = froth;
    if (K.froth && froth < K.froth && q) { q = 0; why = 'Lift it higher' } if (this.kadak > 0) { q = 2; why = 'Kadak!' }
    g.q = q; if (q) { this.streak++; if (this.kadak <= 0) this.kN++; this.best = Math.max(this.best, this.streak); this.S.streak = this.best; if (q === 2) this.S.perfect++; if (K.froth) this.S.long++; if (this.kN >= KADAK) { this.kN = 0; this.kadak = KADAK_T; this.S.kadak++; this.chai = Math.max(this.chai, .8); this.on.kadak && this.on.kadak(true) } } else this.streak = this.kN = 0;
    o.t = Math.max(0, o.t - o.pat * .08); g.st = K.mix ? 'mix' : 'done'; this.on.judge && this.on.judge(g, why, q); if (g.st === 'done') this.finish(g);
  }
  finish(g) {
    const s = g.slot, o = s.order; if (!o) return; this.cups++; const K = KINDS[g.kind]; if (K.mix) this.S.masala++; o.pay += K.pay * [.5, 1, 1.5][g.q]; if (o.g.some(q => q.st !== 'done')) return;
    // the whole order is ready
    const c = s.cust, C = CAST[c.name], one = o.n > 1 && o.g.every(q => q.pid === o.g[0].pid && q.q), happy = 1 - o.t / o.pat; let pay = o.pay * C.pay + 5 * Math.max(0, happy) + (one ? 6 * o.n : 0); pay = Math.round(pay * this.mult * (this.kadak > 0 ? 2 : 1)); if (one) this.S.tray++; if (happy > .5) this.S.fast++; this.S.people++;
    o.state = 'served'; o.st = 0; o.total = pay; o.one = one; this.on.served && this.on.served(s, pay, one);
  }
  spoil(g) { g.st = 'spoil'; g.sp = 0; this.streak = this.kN = 0; this.S.spill++; const o = g.slot.order; o.t = Math.min(o.pat * .97, o.t + o.pat * .10); this.on.spoil && this.on.spoil(g) }
  shake(p = 1) {
    this.k.shake = 1; const m = this.glasses().filter(g => g.st === 'mix').sort((a, b) => Math.abs(a.x - this.k.x) - Math.abs(b.x - this.k.x) - (a.mix - b.mix) * .3)[0];
    if (m) { m.mix += p; this.on.mix && this.on.mix(m); if (m.mix >= SHAKES) { m.st = 'done'; this.on.mixed && this.on.mixed(m); this.finish(m) } return 'mix' }
    if (this.chai < .97) { this.chai = Math.min(1, this.chai + .24 * p); this.on.brew && this.on.brew(this.chai); if (this.chai > .5) this.lowSaid = false; return 'brew' } return '';
  }
  // called by the stream for every bit of chai (see props.js Stream)
  land(b, y0) {
    const rim = TOP + GH; if (!b.in && y0 >= rim && b.y < rim) { for (const s of this.slots) if (s.order) for (const g of s.order.g) if (g.st === 'fill' && Math.hypot(b.x - g.x, b.z - g.z) < RT + .004) { b.in = g; g.lvl += b.q; g.fr += b.q * cl(b.h * 1.25, 0, 1); g.hit = 0; if (!g.pid || g.pid !== this.pour) g.pid = g.pid && g.lvl > .12 ? -1 - Math.random() : this.pour; this.cur = g; this.curT = 0; if (g.lvl > 1.0) { this.spoil(g); this.cur = null } break } }
    if (b.in) { const g = b.in, sy = TOP + .013 + (GH - .016) * Math.min(1, g.lvl); if (b.y < sy || g.st !== 'fill') { b.dead = 1; this.on.plop && this.on.plop(g, b) } b.x += (cl(b.x, g.x - RT * .6, g.x + RT * .6) - b.x) * .5 }
    else if (b.y < TOP + .004) { b.dead = 1; if (b.z > -.25) { this.missed += b.q; this.on.spill && this.on.spill(b.x, b.z, b.q) } }
  }
  update(dt, stream) {
    this.t += dt; const P = this.params(), I = this.input, k = this.k, cfg = this.cfg; if (this.auto) this.play(dt);
    // ---- time, crowds, wind
    if (!this.closing) {
      if (!cfg.endless) { this.left -= dt; if (this.left <= 0) { this.left = 0; this.close() } } const rl = cfg.rush || []; if (this.rushT > 0) { this.rushT -= dt; if (this.rushT <= 0) this.on.rush && this.on.rush(false) } else if (cfg.endless ? this.t > 34 + this.rushI * 32 : this.rushI < rl.length && this.t > rl[this.rushI]) { this.rushI++; this.rushT = 9; this.next = 0; this.on.rush && this.on.rush(true) }
      this.next -= dt; if (this.next <= 0) { const ok = this.spawn(); this.next = ok ? (this.first-- > 0 ? .7 : this.rush ? .75 : P.gap * (.8 + Math.random() * .4)) : .25 } if (cfg.vs) { const m = Math.floor(this.t / cfg.vs); if (m > this.machine) { this.machine = m; this.on.machine && this.on.machine(m) } }
    }
    const wT = (cfg.wind || 0) * (Math.sin(this.t * .55) * .8 + Math.sin(this.t * 1.27 + 2) * .45); this.wind = damp(this.wind, wT, 2, dt); if (this.kadak > 0) { this.kadak -= dt; if (this.kadak <= 0) this.on.kadak && this.on.kadak(false) }
    // ---- orders lose patience
    for (const s of this.slots) {
      const o = s.order, c = s.cust; if (!o) continue; for (const g of o.g) { g.hit += dt; if (g.st === 'spoil') { g.sp += dt; if (g.sp > .55) { g.st = 'fill'; g.lvl = 0; g.fr = 0; g.pid = 0; g.hit = 9; this.on.fresh && this.on.fresh(g) } } }
      if (o.state === 'served') { o.st += dt; if (o.st > .26 && !o.a) { o.a = 1; c.set('take') } if (o.st > .62 && o.a === 1) { o.a = 2; this.on.take && this.on.take(s, o.g[0]); c.set('drink') } if (o.st > 1.45 && o.a === 2) { o.a = 3; this.money += o.total; this.on.pay && this.on.pay(s, o.total, o) } if (o.st > 2.05 && o.a === 3) { this.on.clear && this.on.clear(o); this.leave(s, c) } continue }
      if (c.state === 'order' && c.st > 1.2) c.set('wait'); if (!this.closing) o.t += dt; c.mad = o.t / o.pat; if (o.t >= o.pat) { this.angry++; this.streak = this.kN = 0; this.on.angry && this.on.angry(s, c); this.on.clear && this.on.clear(o); this.leave(s, c, 'storm'); if (this.angry >= 3 && !this.done) this.close(true) }
    }
    // ---- the kettle
    if (!isFinite(I.x)) I.x = 0; const need = this.glasses().filter(g => g.st === 'fill'); let tx = I.x; let near = null, nd = 9; for (const g of need) { const d = Math.abs(g.x - I.x); if (d < nd) { nd = d; near = g } } const reach = I.snap || .07; if (near && nd < reach) tx = I.x + (near.x - I.x) * (cfg.wind ? (I.snapW ?? .55) : .9); this.near = nd < reach ? near : null;
    const want = I.pour && !this.done; k.h = damp(k.h, want ? cl(I.h, 0, 1) : 0, want ? 7 : 6, dt); k.x = damp(k.x, tx, want ? 17 : 15, dt); k.y = TOP + GH + .045 + k.h * .34 + .085 * (1 - k.tilt); k.tilt = damp(k.tilt, want ? 1 : 0, want ? 24 : 34, dt); k.shake = Math.max(0, k.shake - dt * 4);
    if (want && !k.on && this.gapT > .18) this.pour++; this.gapT = want ? 0 : this.gapT + dt; k.on = want; const cur = this.cur, air = stream.air(); let block = false; if (this.kadak > 0 && this.near && this.near.lvl + air * .9 >= this.near.line - .012) block = true;
    const flow = want && k.tilt > .62 && this.chai > 0 && !block ? FLOW * (this.kadak > 0 ? 1.5 : 1) * cl((k.tilt - .5) * 2.4, .4, 1) : 0; k.flow = flow; if (flow) { this.chai = Math.max(0, this.chai - flow * dt / this.cap * (this.kadak > 0 ? 0 : 1)); if (this.chai < .16 && !this.lowSaid) { this.lowSaid = true; this.on.low && this.on.low() } if (this.chai <= 0) this.on.dry && this.on.dry() }
    // the spout sits a little to the side so that, in still air, the stream lands where you aim
    const fall = k.y - (TOP + GH), vy = -.45, vx = -.34, tf = (vy + Math.sqrt(vy * vy + 2 * G * Math.max(.01, fall))) / G, sway = (Math.sin(this.t * 3.1) * .55 + Math.sin(this.t * 7.3 + 1) * .3) * .9 * this.calm * k.h; k.tipx = k.x - vx * tf; k.tipy = k.y; const n0 = stream.p.length;
    stream.update(dt, { x: k.tipx, y: k.tipy, z: GZ }, { x: vx, y: vy, z: 0 }, flow, (this.kadak > 0 ? 0 : 1) * (sway + this.wind * 2.6 * this.calm), (b, y0) => this.land(b, y0)); for (let i = Math.max(0, Math.min(n0, stream.p.length) - 3); i < stream.p.length; i++) if (stream.p[i].h == null) stream.p[i].h = k.h;
    // ---- a glass is judged once the chai has stopped falling into it
    this.curT += dt; for (const g of this.glasses()) { if (g.st !== 'fill') continue; g.pred = g.lvl + (g === this.cur && this.curT < .08 ? stream.air() : 0); if (g.hit > .11 && g.lvl >= g.line - g.tol && !(g === this.cur && this.curT < .11)) this.judge(g) }
    if (this.closing) { this.over += dt; if (!this.done && (this.lost || this.over > 1.0) && !this.slots.some(s => s.order && s.order.state === 'served')) { this.done = true; this.on.end && this.on.end(this.result()) } }
  }
  close(lost) { if (this.closing) return; this.closing = true; this.lost = !!lost; this.over = 0; this.on.bell && this.on.bell(lost); this.input.pour = false; for (const s of this.slots) if (s.order && s.order.state !== 'served') { this.on.clear && this.on.clear(s.order); this.leave(s, s.cust, 'leave') } }
  get score() { return this.cfg.vs ? this.cups : this.money }
  result() { const c = this.cfg, win = c.endless ? true : !this.lost && (c.vs ? this.cups > this.machine : this.money >= c.goal), ms = c.mission; return { win, lost: this.lost, money: this.money, cups: this.cups, machine: this.machine, stars: win && !c.endless ? 1 | (ms && this.S[ms.k] >= ms.n ? 2 : 0) | (this.angry ? 0 : 4) : 0, S: this.S, best: this.best, angry: this.angry, t: this.t } }
  // ---------------------------------------------------------------- a pretend player, for tests and the home screen
  play(dt) {
    const I = this.input, a = this.a, sk = this.skill ?? .9; a.t -= dt; I.snap = .07; const gs = this.glasses(), mix = gs.find(g => g.st === 'mix'), low = this.chai < .12 || (this.chai < .3 && !gs.some(g => g.st === 'fill'));
    if ((mix && !I.pour) || low) { I.pour = false; if (a.t <= 0) { this.shake(); a.t = .16 + (1 - sk) * .4 } return }
    if (!a.g || a.g.st !== 'fill' || !gs.includes(a.g)) { const same = a.g && gs.filter(g => g.st === 'fill' && g.slot === a.g.slot); const l = same && same.length ? same : gs.filter(g => g.st === 'fill' && this.t > g.born + .15); l.sort((p, q) => (p.slot.order.pat - p.slot.order.t) - (q.slot.order.pat - q.slot.order.t) || p.x - q.x); const sweep = same && same.length; a.g = l[0] || null; a.err = (Math.random() + Math.random() - 1) * (1 - sk) * .55; if (!sweep) { I.pour = false; a.t = .12 + (1 - sk) * .9 } if (a.g && sweep && I.pour) a.k = 1 }
    const g = a.g; if (!g) { I.pour = false; return } const lead = cfgWind(this); I.x = g.x - lead; I.h = KINDS[g.kind].froth ? .78 : .22; if (a.t > 0 && !I.pour) return; if (Math.abs(this.k.x - g.x) > .05 && !I.pour) return; const pred = g === this.cur && this.curT < .08 ? g.lvl + this.stream.air() : g.lvl; const more = this.glasses().some(q => q !== g && q.slot === g.slot && q.st === 'fill' && q.lvl < q.line - q.tol);
    if (pred >= g.line + a.err - .02) { if (more && sk > .8) { const o = this.glasses().filter(q => q !== g && q.slot === g.slot && q.st === 'fill' && q.lvl < q.line - q.tol); o.sort((p, q) => Math.abs(p.x - g.x) - Math.abs(q.x - g.x)); a.g = o[0]; a.err = (Math.random() + Math.random() - 1) * (1 - sk) * .5 } else { I.pour = false; a.t = .16; if (g.lvl < g.line - g.tol && g.hit > .25) a.err = 0 } } else I.pour = true;
  }
}
const cfgWind = s => (s.cfg.wind ? s.wind * 2.6 * s.calm * .5 * .025 : 0);
