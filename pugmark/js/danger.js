// Animals that defend themselves. Each one warns you first, and each one is survived in its own way:
//   face  (tiger, leopard, bear): stand up, look at it, back away slowly, shout. Turn your back, crouch or run, and it pounces.
//   dodge (boar, elephant):       it runs straight at you and cannot turn late. Step aside at the last moment, or stand behind a tree.
//   bank  (crocodile):            ripples come towards you. Get away from the edge of the water.
// A caught walker is knocked down, struggles, is helped by Tai, and loses hearts. Nobody dies here.
import * as THREE from 'three';
import { audio } from './audio.js?v=2';
import { buzz } from './motion.js?v=2';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), sn = Math.sin, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) };
// near: comes closer than this and it warns you; mad: so close that a fully alarmed one attacks instead of leaving; hold: how fast your stare works;
// lock: how far away its line is fixed; wide: how far you must be from that line; hurt: hearts lost
export const DANGER = {
  tiger: { way: 'face', near: 9, mad: 15, hold: .13, run: 9, lose: 1, voice: 'tiger', low: 'growl' }, leopard: { way: 'face', near: 7, mad: 10, hold: .16, run: 9.5, lose: 1, voice: 'growl', low: 'growl' }, bear: { way: 'face', near: 7, mad: 11, hold: .15, run: 7, lose: 1, voice: 'bear', low: 'bear' },
  boar: { way: 'dodge', near: 5, mad: 9, warn: 2.2, run: 7.4, lock: 6.4, wide: .8, lose: 1, voice: 'boar', again: 1 }, eleph: { way: 'dodge', near: 11.5, mad: 17, warn: 2.8, run: 6.6, lock: 8.6, wide: 1.55, lose: 2, voice: 'eleph', bluff: 1 },
  croc: { way: 'bank', near: 4.2, lose: 1, voice: 'croc' },
};
export const HEARTS = 3;

export class Danger {
  constructor(G) { this.G = G; this.reset() }
  reset() { Object.assign(this, { a: null, phase: '', t: 0, m: 0, hearts: HEARTS, shoutT: 0, cool: 0, down: 0, push: 0, wet: 0, hits: 0, bluffed: false, stalkT: 0, stalked: 0, tapped: 0, last: '', seenBy: 0 }) }
  get on() { return !!this.a }
  get way() { return this.a ? DANGER[this.a.kind].way : '' }
  mode() { return this.phase === 'maul' ? 'fend' : this.shoutT > 0 ? 'shout' : this.phase === 'fall' ? 'fend' : this.on ? 'brace' : '' }
  // ---- when does it start?
  watch(dt) {
    const G = this.G, p = G.p; if (G.L.menu || !G.on || G.over || G.t < 3) return; if (G.L.stalk) this.creep(dt); if (this.on || G.calmZone > 0) return;
    for (const a of G.animals) {
      const D = DANGER[a.kind]; if (!D || !a.on || (!a.b.vis && D.way !== 'bank') || a.o.tame || a.o.blind || (a.o.busy && a.d > 5) || (D.way !== 'bank' && !['calm', 'alert'].includes(a.state))) continue;
      if (D.way === 'bank') { const e = G.W.waterIn(p.pos.x, p.pos.z), under = ['flee', 'gone'].includes(a.state), far = Math.hypot(a.home[0] - p.pos.x, a.home[1] - p.pos.z); this.wet = e > -2.6 && far < 26 ? this.wet + dt : Math.max(0, this.wet - dt * 2); if ((a.d < D.near && !under) || this.wet > (under ? 3.5 : 6)) return this.start(a, 'warn'); continue }
      if (a.cov > .92 && a.d > 3) continue; const cubs = a.kind === 'tiger' && G.animals.some(x => x.kind === 'cub' && x.on), near = D.near * (cubs ? 1.2 : 1) * (p.cr ? .85 : 1);
      if ((a.d < near && a.mind > .3) || a.d < near * .55 || (a.d < D.mad && a.mind >= .98) || (a.kind !== 'eleph' && a.d < D.mad * 1.3 && p.v > 2.8 && a.mind > .45)) return this.start(a, 'warn')
    }
  }
  // a leopard or tiger that follows you: only a growl, a heartbeat and the compass tell you
  creep(dt) {
    const G = this.G, S = G.L.stalk, a = G.animals.find(x => x.o.stalker); if (!a || this.on || this.stalked >= (S.times || 1)) return; if (G.p.v > .3) this.stalkT += dt; const z = G.L.zone; if (this.stalkT < S.after * (1 + this.stalked) || G.calmZone > 0 || G.up || (z && Math.hypot(z[0] - G.p.pos.x, z[1] - G.p.pos.z) < 30) || G.clue < (S.clue || 0)) return;
    for (let k = 0; k < 12; k++) { const y = G.p.yaw + Math.PI + (Math.random() - .5) * 1.1, r = 17 + Math.random() * 3, x = G.p.pos.x - sn(y) * r, zz = G.p.pos.z - Math.cos(y) * r; if (G.W.waterIn(x, zz) > -.4 || Math.hypot(x, zz) > 118) continue; a.on = true; a.state = 'calm'; a.b.show(true); a.place(x, zz, y); a.b.speed = 0; this.stalked++; this.start(a, 'stalk'); return }
  }
  start(a, phase) {
    const G = this.G, D = DANGER[a.kind]; Object.assign(this, { a, phase, t: 0, m: phase === 'stalk' ? .5 : .4, bluff: 0, passes: 0, line: null, calls: 0 }); a.att = 1; a.mind = Math.max(a.mind, .8); a.dive = null; this.cubs = a.kind === 'tiger' && G.animals.some(x => x.kind === 'cub' && x.on); this.under = a.kind === 'croc' && ['flee', 'gone'].includes(a.state); if (this.under) { a.state = 'alert'; a.b.show(false) } G.charging = a; buzz(120); audio.heart(); G.net && G.net('bz', { v: 200 });
    if (phase === 'stalk') { G.call(a, 'growl'); this.say('Behind you', 'Something is following. Turn round and face it.', null) } else if (D.way === 'face') { G.call(a, D.low); this.say(a.kind === 'bear' ? 'Stand tall' : 'Face it', this.how(), .4) } else if (D.way === 'dodge') { G.call(a, D.voice); this.say(a.kind === 'eleph' ? 'Too close' : 'It will charge', a.kind === 'eleph' ? 'Back away, or put a tree between you and her.' : 'Jump aside at the last moment.', null) } else { this.wet = 0; this.say('Get back from the water', 'Something is moving under the surface.', null); a.b.at('head', _v); G.W.ripple(_v.x, _v.z, .5) }
  }
  how() { const G = this.G, n = this.a.S.name; return G.p.cr ? 'Stand up. Crouching makes you look like prey.' : `Look at the ${n}. Shutter button to shout. Never run.` }
  say(h, t, m) { this.G.ui.danger({ h, t, m }) }
  stop(calm = 14) { const a = this.a; if (a) { a.att = 0; a.b.roll = 0 } this.a = null; this.phase = ''; this.G.charging = null; this.G.calmZone = calm; this.G.ui.danger(null) }
  leave(text, calm = 14) { const a = this.a, G = this.G; this.stop(calm); if (a.o.stalker) { a.flee(G.p, G, true); a.gone = 1e6; a.once = 1 } else { a.mind = .2; a.flee(G.p, G, true) } if (text) G.ui.tell(text, 4.5) }
  // ---- the shutter button is your voice, and your strength when you are on the ground
  tap() {
    if (!this.on) return this.grace > 0; const G = this.G; if (this.phase === 'maul') { this.m += .105 * (1 + .15 * (G.mercy || 0)); this.push = 1; buzz(20); audio.thump(); return true } if (this.way !== 'face' || this.phase === 'pounce') return this.phase !== 'warn' && this.way === 'dodge' ? true : this.phase === 'pounce';
    if (this.cool > 0) return true; this.cool = 1.05; this.shoutT = .75; audio.shout(); buzz(40); this.calls++; const a = this.a, f = Math.abs(G.bearing(a.pos.x, a.pos.z)); if (this.phase === 'stalk') return true; if (f < 1) { this.m += .15 / (1 + this.calls * .12); this.flinch = .45 } return true;
  }
  update(dt) {
    const G = this.G, p = G.p; this.grace = (this.grace || 0) - dt; this.cool -= dt; this.shoutT -= dt; this.push = Math.max(0, this.push - dt * 4); this.watch(dt); const lie = this.phase === 'maul' || this.phase === 'fall' ? 1 : 0; this.down += (lie - this.down) * Math.min(1, dt * (lie ? 9 : 3)); if (this.down < .004) this.down = 0; if (!this.on) return;
    const a = this.a, D = DANGER[a.kind], k = 1 + .15 * (G.mercy || 0); this.t += dt; G.fear = Math.min(1, G.fear + dt * 1.6, .75); a.d = Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z); const b = Math.abs(G.bearing(a.pos.x, a.pos.z)); this.beat = (this.beat || 0) - dt; if (this.beat < 0) { this.beat = this.phase === 'warn' ? .85 : .6; audio.heart(); buzz(15) }
    if (this.phase === 'fall') { if (this.t > 1.7) this.rise(); return } if (this.phase === 'maul') return this.maul(dt, D);
    if (this.phase === 'stalk') { if (b < .75 && G.sees(a.pos, a.height())) { if ((this.seenBy += dt) > .25) { this.phase = 'warn'; this.t = 0; this.m = .5; this.calls = 0; G.call(a, D.voice); G.shake = .3; this.say('Face it', this.how(), .5) } } else { this.seenBy = 0; if (this.t > 2.6 + 2.4 * (this.grow = this.grow || 0)) { this.grow++; G.call(a, 'growl') } if (a.d < 5.5) this.pounce() } return }
    if (D.way === 'face') {
      if (this.phase === 'pounce') { if (a.d < 1.9) this.hit(D); else if (this.t > 5) this.leave('Something held it back. Go, slowly.'); return } this.flinch = Math.max(0, (this.flinch || 0) - dt); const dx = p.dx || 0, dz = p.dz || 0, to = p.v > .3 ? (dx * (a.pos.x - p.pos.x) + dz * (a.pos.z - p.pos.z)) / (a.d || 1) * p.v : 0, look = b < (G.up ? .5 : .75); let g; const why = p.v > 2.4 ? 'Do not run' : !look ? 'Do not turn your back' : p.cr ? 'Stand up' : to > .3 ? 'Do not go closer' : '';
      g = p.v > 2.4 ? -.85 : !look ? -.3 : p.cr ? -.14 : to > .3 ? -.16 : D.hold * (this.cubs ? .7 : 1) + (to < -.2 ? .06 : 0); if (this.t < .7) g = Math.max(g, 0); this.m += g * dt * (g > 0 ? k : 1 / k); if (this.m > .72 && !this.bluff && g > 0) { this.bluff = 1; this.rush = .5; G.shake = .7; audio.call(D.voice, 0, 1); buzz(260); this.m = .62 } this.rush = Math.max(0, (this.rush || 0) - dt); this.say(why || (this.bluff ? 'Hold your ground' : 'Face it'), this.how(), clamp(this.m, 0, 1)); if (a.d > D.mad * 1.6 && look) this.m += dt * .4; if (this.m <= 0) this.pounce(); else if (this.m >= 1) { audio.goal(); G.saves = (G.saves || 0) + 1; this.leave(a.kind === 'bear' ? 'He has had enough of you. Well done, now breathe.' : 'She is going. You did not run. I am proud of you.') } return
    }
    if (D.way === 'dodge') return this.dodge(dt, D, k); return this.bank(dt, D, k);
  }
  pounce() { const G = this.G, D = DANGER[this.a.kind]; this.phase = 'pounce'; this.t = 0; audio.call(D.voice, 0, 1); G.shake = .5; buzz(300); this.say('It attacks', '', null) }
  dodge(dt, D, k) {
    const G = this.G, p = G.p, a = this.a; if (this.phase === 'warn') { if (a.d > D.near + (a.kind === 'eleph' ? 7 : 6)) { this.stop(5); a.mind = .4; a.state = 'alert'; G.ui.tell('Good. Give them room.', 3); return } if (this.t > (D.warn + (this.passes && a.kind === 'boar' ? -.9 : 0)) * k) { this.phase = 'run'; this.t = 0; this.line = null; p.cr = false; G.toggleSoft && G.toggleSoft(); audio.charge(); audio.call(D.voice, 0, 1); buzz(250); G.shake = .35; this.mock = D.bluff && !this.bluffed; this.say(this.mock ? 'She is charging' : 'Get ready', this.mock ? 'Hold still. The first one is a warning.' : 'Step to the side when it says NOW.', null) } return }
    if (this.phase === 'run') {
      if (this.mock) { if (a.d < 5.2 || this.t > 4) { this.bluffed = true; this.phase = 'halt'; this.t = 0; G.shake = .9; audio.call(D.voice, 0, 1); buzz(400); this.say('Back away now', 'Next time she will not stop.', null) } return }
      if (!this.line && a.d < D.lock) { const dx = p.pos.x - a.pos.x, dz = p.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1; this.line = [dx / l, dz / l, a.pos.x, a.pos.z, l]; this.tree = null; for (const t of G.W.trees) { if (!t.c || t.c < .12) continue; const x = t.x - a.pos.x, z = t.z - a.pos.z, s = (x * dx + z * dz) / l, o = Math.abs(x * dz - z * dx) / l; if (s > .5 && s < l - .1 && o < t.c * t.s + .35) this.tree = Math.min(this.tree ?? 99, s) } this.say(this.tree != null ? 'Good tree' : 'NOW', this.tree != null ? 'Stay behind it.' : 'Sideways!', null); audio.now(); buzz(90) }
      if (this.line) { const [lx, lz, ax, az, l] = this.line, s = (a.pos.x - ax) * lx + (a.pos.z - az) * lz, px = p.pos.x - a.pos.x, pz = p.pos.z - a.pos.z, along = px * lx + pz * lz, off = Math.abs(px * lz - pz * lx); if (this.tree != null && s > this.tree - 1.1) { G.shake = .5; audio.thump(); this.phase = 'halt'; this.t = 0; this.say('Safe', 'It ran into the tree.', null); this.done = 1; return } if (along < (a.kind === 'eleph' ? 2.1 : 1.0) && along > -.8 && off < D.wide) return this.hit(D); if (s > l + 6 || this.t > 6) { this.passes++; if (D.again && this.passes < 2 && a.d < 16) { this.phase = 'warn'; this.t = 0; this.say('It turns round', 'It will come once more.', null) } else { audio.goal(); G.saves = (G.saves || 0) + 1; this.leave('Well jumped! It has made its point.') } } else if (along < -1 && !this.free) { this.free = 1; this.say('Missed you', '', null) } }
      return
    }
    if (this.phase === 'halt') { this.free = 0; if (this.done) { if (this.t > 1.5) { this.done = 0; this.leave('A tree is a good friend. It is leaving.') } return } const away = p.v > .5 && (p.dx * (a.pos.x - p.pos.x) + p.dz * (a.pos.z - p.pos.z)) < 0; this.yield = away ? (this.yield || 0) + dt : 0; if (a.d > 12 || this.yield > 3) { this.yield = 0; this.leave('She let you go. That is a mother, Ira.', 16); return } if (this.t > 6 * k) { this.phase = 'warn'; this.passes = 1; this.t = 0; this.say('She means it now', 'Get behind a tree, or jump aside.', null); audio.call('eleph', 0, 1) } }
  }
  bank(dt, D, k) {
    const G = this.G, p = G.p, a = this.a, W = G.W; if (this.phase === 'warn') { const e = W.waterIn(p.pos.x, p.pos.z); if ((e < -4 || !this.shoreOf(p)) && (a.d > D.near || this.under)) { G.saves = (G.saves || 0) + 1; audio.splash(.6); this.leave('Mugger crocodile. Never stand that near the water.'); return } this.rp = (this.rp || 0) - dt; const s = this.shoreOf(p), T = 2.7 * k, r = 7 * (1 - this.t / T) + .8; if (s && this.rp < 0) { this.rp = .22; W.ripple(s[0] + sn(s[2]) * r, s[1] + Math.cos(s[2]) * r, .7) } if (this.t > T) { this.phase = 'lunge'; this.t = 0; a.b.pitch = 0; a.b.show(true); if (s && (a.d > D.near || this.under)) a.place(s[0] + sn(s[2]) * 2.6, s[1] + Math.cos(s[2]) * 2.6, s[2] + Math.PI); audio.splash(1); G.shake = .7; W.ripple(a.pos.x, a.pos.z, 1); this.say('Jump back', '', null) } return }
    if (a.d < 1.1 + Math.abs(a.b.J.head[2] * a.b.K.size)) return this.hit(D); if (this.t > 1.3) { G.saves = (G.saves || 0) + 1; this.leave('That was close. Stay three steps from the edge.') }
  }
  shoreOf(p) { const W = this.G.W; if (W.waterIn(p.pos.x, p.pos.z) < -5) return null; const s = this.G.shore(p.pos.x, p.pos.z, 0); return Math.hypot(s[0] - p.pos.x, s[1] - p.pos.z) < 5 ? s : null }
  // ---- caught
  hit(D) {
    const G = this.G, p = G.p, a = this.a; this.hits++; this.t = 0; G.shake = 1.2; G.fear = 1; buzz(500); audio.thump(1); p.cr = false; G.drop(); if (D.way === 'dodge') { this.phase = 'fall'; this.lose = G.L.gentle ? 1 : D.lose; this.say(a.kind === 'boar' ? 'It hit you' : 'She threw you down', '', null); return }
    p.yaw = Math.atan2(-(a.pos.x - p.pos.x), -(a.pos.z - p.pos.z)); p.pitch = a.kind === 'croc' ? -.82 : 0; this.phase = 'maul'; this.m = .34; this.lose = D.lose; audio.call(D.voice === 'croc' ? 'growl' : D.voice, 0, 1); this.say('Push it off', this.G.ui.pushText ? this.G.ui.pushText() : 'Press the shutter button again and again.', this.m)
  }
  maul(dt, D) { const G = this.G; this.m += clamp(G.aimV * .05, 0, .16) * dt - .17 * dt; this.m = clamp(this.m, 0, 1); G.shake = Math.max(G.shake, .32); this.G.ui.danger({ m: this.m }); this.gr = (this.gr || 0) - dt; if (this.gr < 0) { this.gr = 1.2; audio.call('growl', 0, .9); buzz(80) } if (this.m >= 1 || this.t > 6.5) { if (this.m < 1) this.lose = 2; this.rise() } }
  rise() {
    const G = this.G, a = this.a, big = a.kind; this.hearts = Math.max(0, this.hearts - this.lose); G.hurt = HEARTS - this.hearts; this.grace = 1.4; G.ui.hearts(this.hearts); const dead = this.hearts <= 0; audio.shout(1); this.leave(dead ? '' : { tiger: 'HATT! HATT! Get away from her! Ira, hold still, let me tie that arm.', leopard: 'HATT! HATT! It is gone. Let me tie that arm.', bear: 'HATT! He is running. Let me tie that arm.', boar: 'Are you hurt? Only a bruise and a cut. Let me tie it.', eleph: 'Lie flat! She is going. Nothing is broken, thank God.', croc: 'I have you! Pull! Let me tie that arm.' }[big], 20); G.hands && G.hands.bandage(G.hurt); if (dead) G.finish('hurt', { tiger: 'The tigress stopped when Tai fired in the air. She carried you to the jeep. You will be fine, but this outing is over.', eleph: 'Tai carried you to the jeep. A few bruised ribs. Next time, give her more room.' }[big] || 'Tai carried you to the jeep with a bandaged arm. You will be fine, but this outing is over.');
  }
  // ---- how the animal moves while it is angry: {v, pose, yaw, rate}
  drive(a, dt) {
    const G = this.G, p = G.p, D = DANGER[a.kind], yaw = Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z), o = { v: 0, pose: 'alert', yaw, rate: 3, act: 'charge' }, f = this.phase; a.b.look = p.head; a.b.nerv = 1;
    if (f === 'stalk') { o.v = a.d > 9 ? 2 + p.v * .75 : 1.5 + p.v * .85; o.pose = 'stalk'; o.act = 'stalk'; if (a.kind === 'bear') o.pose = 'walk' }
    else if (D.way === 'face') { if (f === 'pounce') { o.v = D.run; o.rate = 9; o.pose = a.d < 4.4 && a.kind !== 'bear' ? 'leap' : 'run'; if (o.pose === 'leap') a.hop = 1 } else if (f === 'maul') { o.pose = a.kind === 'bear' ? 'alert' : 'maul'; this.over(a, .52) } else if (this.rush > 0) { o.v = a.d > 3.4 ? 7 : 0; o.pose = 'roar' } else if (this.flinch > 0) { o.v = -.9; o.pose = 'roar' } else { o.v = a.d > 4.2 ? .65 : 0; o.pose = a.kind === 'bear' ? (this.t % 4 < 2.7 ? 'alert' : 'walk') : (this.t % 3.4 < 1.1 ? 'roar' : 'stalk'); if (a.kind === 'bear' && o.pose === 'alert') o.v = 0 } if (f === 'warn') o.act = 'stare' }
    else if (D.way === 'dodge') { if (f === 'run') { o.pose = 'run'; o.v = D.run; o.rate = 5; if (this.line) { o.yaw = Math.atan2(this.line[0], this.line[1]); o.rate = 9 } } else if (f === 'halt') { o.pose = this.done ? 'stand' : a.kind === 'eleph' ? 'roar' : 'alert' } else if (f === 'fall') { o.v = 2.5; o.pose = 'run'; o.yaw = a.b.yaw } else { o.pose = a.kind === 'eleph' ? 'alert' : 'alert'; a.b.look = p.head; if (this.passes && a.d < D.lock + .6) { o.v = -2.4; o.pose = 'walk' } else if (a.kind === 'boar' && this.t % .9 < .3) o.pose = 'graze' } }
    else { if (this.under && f === 'warn') { o.rate = 0 } else if (f === 'warn') { o.act = 'yawn'; if (a.d < D.near) { o.pose = 'yawn'; o.rate = 1.5 } else { const w = a.o.water; if (w) o.yaw = Math.atan2(w[0] - a.pos.x, w[1] - a.pos.z); o.v = 1.3; o.pose = 'walk'; if (a.S.slide && G.W.depth(a.pos.x, a.pos.z) > .02) a.pos.y -= dt * .3 } } else if (f === 'lunge') { o.pose = 'yawn'; o.v = this.t < .6 ? 5.2 : -1; o.rate = 7 } else if (f === 'maul') { o.pose = 'yawn'; this.over(a, 1.1) } } return o;
  }
  // on top of you
  over(a, gap) { const p = this.G.p, k = Math.min(1, .25), h = a.b.J.head[2] * a.b.K.size, r = (a.kind === 'bear' ? .75 : Math.abs(h)) + gap + .05 * sn(this.t * 11) - this.push * -.12, x = p.pos.x - sn(p.yaw) * r, z = p.pos.z - Math.cos(p.yaw) * r; a.pos.x += (x - a.pos.x) * k; a.pos.z += (z - a.pos.z) * k; a.b.yaw = Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z) + .05 * sn(this.t * 7); a.b.speed = 0; if (a.kind === 'croc') { a.pos.y = p.pos.y + .1; a.b.c.jw = .5 + .12 * sn(this.t * 6) } if (a.kind !== 'croc' && a.b.c) a.b.c.jw = .42 + .2 * sn(this.t * 6.5) }
}
const _v = new THREE.Vector3();
