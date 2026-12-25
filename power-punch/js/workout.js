// Mitt work with Master Anbu. He calls a combination and holds the pads out in time with the drums; you hit them. Now and
// then he swings a pad at you and you slip or duck. Rounds of a minute and a half with half a minute to breathe.
import { clamp as cl } from './fighter.js?v=1';
const pick = a => a[Math.floor(Math.random() * a.length)];
export const NAME = { j: ['jab', 1, 'Jab'], c: ['cross', -1, 'Cross'], h: ['hook', 1, 'Hook'], H: ['hook', -1, 'Right hook'], u: ['upper', -1, 'Uppercut'], U: ['upper', 1, 'Left uppercut'], s: ['slip', 0, 'Slip'], d: ['duck', 0, 'Duck'] };
const SETS = [['j', 'jj', 'jc', 'jjc'], ['jc', 'jch', 'jcs', 'hc', 'jcjc'], ['jch', 'jchc', 'cdh', 'jcu', 'jsc', 'huc'], ['jchu', 'jcdhc', 'uhc', 'jjcH', 'hcs', 'cUch'], ['jchcu', 'jsjch', 'uUcH', 'dhchc', 'jcjchc']];
export const WORK = 90, REST = 30;
const TIPS = ['Hands back to your chin after every punch.', 'Breathe out when you hit. Short and sharp, like blowing out a match.', 'Turn your foot when you throw the cross. The power comes from the floor.', 'Shoulders down. You are not carrying ice now.', 'Bend your knees. A tall boxer is an easy boxer.', 'Loose until the last moment, then tight. That is the whole secret.'];

export class Workout {
  constructor(coach, me, on, mins) {
    this.f = coach; this.me = me; this.on = on; this.rounds = Math.max(1, Math.round(mins * 60 / (WORK + REST))); this.round = 1; this.clock = WORK; this.state = 'ready'; this.wait = 3.2; this.t = 0; this.pl = { hp: 100, stam: 100, power: 0, x: 0, duck: 0, lunge: 0, back: 0, block: 0, fall: 0, tired: 0, kick: 0, full: false }; this.S = { hit: 0, thrown: 0, good: 0, called: 0, streak: 0, best: 0, secs: 0, slips: 0 }; this.lv = 0; this.combo = null; this.gap = 0; this.def = null; this.anim = 0; this.want = {}; this.freeN = 0; coach.do('mitt'); coach.act.cue = null; this.pads = { L: 0, R: 0 }; coach.act.pads = this.pads; this.dt = 0;
  }
  get live() { return this.state === 'work' || this.state === 'burn' } get beat() { return cl(.62 - this.lv * .035 - this.round * .012, .40, .62) }
  punch(type, q, sp = .6) {
    if (!this.live || this.anim > .10) return false; const hook = type === 'hook', up = type === 'upper', w = hook || up ? .06 : .035, s = hook || up ? .09 : .07; this.me.do('punch', { type, q, w, s, f: .04, r: .18, cut: .03 }); this.anim = w + s + .10; this.S.thrown++; this.on.throw(type, q); this.arr = { t: w + s, type, q, sp }; return true;
  }
  slip(d) { if (!this.live) return; this.def = { k: 'slip', d, t: 0 }; this.on.move('slip'); this.dodge('slip') } duck() { if (!this.live) return; this.def = { k: 'duck', d: 0, t: 0 }; this.on.move('duck'); this.dodge('duck') } release() { } block() { }
  dodge(k) { const c = this.combo; if (c && c.L[c.i] && c.L[c.i].k === k && !c.L[c.i].ok) this.good(k) }
  // which punches count for which call: any straight counts for a straight when your hands decide (phone, camera)
  match(a, n) { const st = t => t === 'jab' || t === 'cross'; if (a.type === n.k && (a.q === n.q || this.loose || !st(n.k))) return true; return st(a.type) && st(n.k) && (this.loose || a.q === n.q) }
  good(k, a) { const c = this.combo, n = c.L[c.i]; n.ok = 1; c.i++; c.age = 0; this.S.good++; if (n.q === 0) this.S.slips++; this.S.streak++; this.S.best = Math.max(this.S.best, this.S.streak); this.on.cue(c); if (c.i >= c.L.length) { this.combo = null; this.gap = .62 + Math.random() * .3; this.won = (this.won || 0) + 1; this.on.done(this.S.streak); if (this.won >= 5) { this.won = 0; this.lv = Math.min(4, this.lv + 1); this.on.level(this.lv) } } }
  bad() { const c = this.combo, n = c.L[c.i]; n.no = 1; this.combo = null; this.gap = .9; this.S.streak = 0; this.won = 0; this.bads = (this.bads || 0) + 1; if (this.bads >= 3 && this.lv > 0) { this.lv--; this.bads = 0 } this.on.miss(n) }
  arrive(a) {
    if (this.state === 'burn') { this.S.hit++; this.freeN++; this.pads[a.q > 0 ? 'L' : 'R'] = 1; this.on.pad(a, 1, a.q); return } const c = this.combo, n = c && c.L[c.i]; if (n && n.q !== 0 && c.age > -.25 && this.match(a, n)) { this.S.hit++; this.pads[n.q > 0 ? 'L' : 'R'] = 1; this.bads = 0; this.on.pad(a, cl(1 - Math.max(0, c.age - .5), .4, 1), n.q); this.good(n.k, a) } else { this.on.air(n) }
  }
  call() { let s; do s = pick(SETS[Math.min(4, this.lv)]); while (s === this.last && Math.random() < .8); this.last = s; this.combo = { L: [...s].map(ch => ({ ch, k: NAME[ch][0], q: NAME[ch][1], n: NAME[ch][2] })), i: 0, age: -.45 }; this.S.called += s.length; this.on.call(this.combo) }
  update(dt) {
    this.t += dt; this.dt = dt; const f = this.f, P = this.pl; if (this.state === 'ready') { const n = Math.ceil(this.wait); this.wait -= dt; if (Math.ceil(this.wait) !== n && this.wait > 0) this.on.count(Math.ceil(this.wait)); if (this.wait <= 0) { this.state = 'work'; this.gap = .3; this.on.bell(this.round) } }
    else if (this.state === 'work' || this.state === 'burn') {
      this.clock -= dt; this.S.secs += dt; if (this.arr) { this.arr.t -= dt; if (this.arr.t <= 0) { const a = this.arr; this.arr = null; this.arrive(a) } }
      if (this.state === 'work') { if (this.clock < 12) { this.state = 'burn'; this.combo = null; this.freeN = 0; this.on.burn() } else if (this.combo) { const c = this.combo; c.age += dt; if (c.age > (this.loose ? 2.6 : 2.0) - this.lv * .12) this.bad() } else { this.gap -= dt; if (this.gap <= 0) this.call() } }
      if (this.clock <= 0) { this.combo = null; if (this.round >= this.rounds) { this.state = 'over'; f.act.cue = null; this.on.end() } else { this.state = 'rest'; this.clock = REST; this.on.rest(this.round, pick(TIPS)) } }
    } else if (this.state === 'rest') { const n = Math.ceil(this.clock); this.clock -= dt; if (Math.ceil(this.clock) !== n && this.clock < 4 && this.clock > 0) this.on.count(Math.ceil(this.clock)); if (this.clock <= 0) { this.round++; this.clock = WORK; this.state = 'work'; this.gap = .5; this.on.bell(this.round) } }
    // the pads: out for the punch he wants next, shoved back when you hit one
    const c = this.combo, n = c && c.L[c.i], a = f.act; if (a && a.kind === 'mitt') { if (this.state === 'burn') { a.cue = null; a.both = 1 } else { a.both = 0; if (n && n.q !== 0) { if (!a.cue || a.cue.type !== n.k || a.cue.q !== -n.q) a.cue = { type: n.k, q: -n.q, u: 0 }; a.cue.u = Math.min(1, a.cue.u + dt * 7) } else if (a.cue) { a.cue.u -= dt * 6; if (a.cue.u <= 0) a.cue = null }
      if (n && n.q === 0) { this.sw = (this.sw || 0) + dt; a.swing = { type: n.k === 'duck' ? 'hook' : 'jab', q: 1, ph: Math.min(1.9, this.sw * 1.6) } } else if (a.swing) { a.swing.ph += dt * 5; if (a.swing.ph > 4) a.swing = null; this.sw = 0 } } }
    for (const s of 'LR') this.pads[s] = Math.max(0, this.pads[s] - dt * 7); this.anim = Math.max(0, this.anim - dt); const D = this.def; let tx = 0, td = 0; if (D) { D.t += dt; if (D.t < .42) { if (D.k === 'slip') tx = D.d * .38; else td = 1 } else this.def = null } const ez = (x, y, k) => x + (y - x) * (1 - Math.exp(-dt * k)); P.x = ez(P.x, tx, 15); P.duck = ez(P.duck, td, 14); P.lunge = ez(P.lunge, this.anim > .1 ? 1 : 0, 18); P.kick = ez(P.kick, 0, 7); P.back = ez(P.back, 0, 7); return dt;
  }
}
// calories: boxing pad work is about 7.8 MET for a 60 kg body, and only real punches count
export const kcal = secs => Math.round(7.8 * 60 * secs / 3600);
