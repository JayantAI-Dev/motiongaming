// How the animals think. Each kind keeps one simple rule that the player can learn:
//   rex: follows the loudest thing, cannot reach into hiding places      raptor: waits while you look at it, fears fire
//   carno: sees only what moves                                          trike: warns, then charges in a straight line
//   stego: swings its tail at whatever stands behind it                  ptera: dives at anything under open sky
//   para, galli: run and scream, which the hunters hear                  bronto: does not see you at all, so mind its feet
import * as THREE from 'three';
import { makeBeast, wrap } from './beast.js?v=1';
import { audio } from './audio.js?v=1';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, hyp = Math.hypot, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _a = V();
// r: body radius, see: metres, ear: hearing, run/walk speeds on foot missions, reach: bite, turn: radians a second, size
export const FOE = {
  rex: { r: .95, see: 46, ear: 1.25, run: 6.3, walk: 2.0, reach: 4.6, turn: 1.5, hunter: 1, snd: 'roar1', big: 1 },
  carno: { r: .7, see: 40, ear: .75, run: 7.2, walk: 1.9, reach: 3.3, turn: 1.7, hunter: 1, snd: 'kalia', big: .6 },
  raptor: { r: .35, see: 34, ear: 1, run: 6.6, walk: 1.5, reach: 1.7, turn: 4.5, hunter: 1, snd: 'r_call', fire: 1 },
  trike: { r: .9, see: 30, ear: .6, run: 9.6, walk: 1.2, turn: 1.6, snd: 'trike', big: .5 }, stego: { r: .9, see: 20, ear: .5, run: 3, walk: .9, turn: .7, snd: 'snort', big: .4 },
  para: { r: .6, see: 32, ear: 1, run: 8.5, walk: 1.3, turn: 2, snd: 'para', shy: 1 }, galli: { r: .4, see: 34, ear: 1, run: 10.5, walk: 1.3, turn: 3, snd: 'r_growl', shy: 1 },
  bronto: { r: 1.6, see: 0, ear: 0, run: 3, walk: 1.5, turn: .35, snd: 'bronto', big: 1 }, ptera: { r: .5, see: 90, ear: 0, run: 15, walk: 9, turn: 1.6, snd: 'ptera', fly: 1 },
};
export const NAMES = { rex: 'Rani', carno: 'Kalia', raptor: 'A Sister', trike: 'The three-horn', stego: 'The spike-tail', para: 'The herd', galli: 'The runners', bronto: 'The giant', ptera: 'The sky hunter' };

export class Foe {
  constructor(G, o) { this.G = G; this.o = o; this.kind = o.kind; this.S = { ...FOE[o.kind], ...(o.set || {}) }; this.on = false; this.pos = V(); this.home = [o.at[0], o.at[1]]; this.id = o.id || o.kind }
  async load() { this.b = await makeBeast(this.kind); this.b.size = this.o.size || 1; this.b.addTo(this.G.gfx.scene); this.b.onStep = (b, l) => this.stepped(l); this.reset(); return this }
  reset(at) {
    const o = this.o, W = this.G.W, [x, z] = at || o.at; this.pos = this.b.pos; this.pos.set(x, W.h(x, z) + (this.S.fly ? 26 : 0), z); this.b.yaw = o.yaw || 0; this.v = 0; this.mind = 0; this.st = o.script ? 'script' : 'calm'; this.t = 0; this.ri = 0; this.wt = 0; this.si = 0; this.cool = 0; this.tgt = [x, z]; this.lost = 0; this.cv = 1; this.cvT = Math.random() * .2; this.stT = 0; this.voice = 2 + Math.random() * 5; this.dodge = Math.random() < .5 ? 1 : -1; this.sw = 0; this.b.pose = this.S.fly ? 'run' : 'stand'; this.b.air = 0; this.b.lean = 0; this.b.tsw = 0; this.b.look = null; this.path = null; this.hold = this.lured = this.nd = this.bump = this.sT = this.sn = this.hit = 0; this.wait2 = null; this.wd = null; this.swoopT = 4; this.show(this.on);
  }
  show(v) { this.on = v; this.b.show(v) }
  remove() { this.b && this.b.remove() }
  get d() { return hyp(this.pos.x - this.G.p.pos.x, this.pos.z - this.G.p.pos.z) }
  set(st) { if (st !== this.st) { this.st = st; this.t = 0 } }
  say(n, v = 1, r = 1) { audio.at(n, this.pos, v, r); this.G.heard(this, n) }
  stepped() { const S = this.S; if (S.big && this.on) { const d = this.d, k = S.big * (this.v > S.walk * 1.6 ? 1.3 : .8); if (d < 60) { audio.at('stomp', this.pos, clamp(k * .9, .2, 1), 1.15 - .3 * S.big); this.G.quake(k * clamp(1 - d / 38, 0, 1) * .8) } if (this.kind === 'bronto' && d < 2.6) this.G.hurt(this, 'stomp') } }
  // ---- walking round things
  go(dt, x, z, v, near = .6) {
    const p = this.pos, W = this.G.W, S = this.S, b = this.b; let dx = x - p.x, dz = z - p.z; const d = hyp(dx, dz); if (d < near) { this.stop(dt); return true }
    this.navT = (this.navT || 0) - dt; if (this.navT <= 0) { this.navT = .16 + Math.random() * .06; const a = Math.atan2(dx, dz); let best = 0, bs = 9; const L = Math.min(d, 2.4 + S.r + v * .35); for (const o of [0, .32, -.32, .65, -.65, 1, -1, 1.45, -1.45, 2, -2]) { const q = Math.abs(o) + Math.abs(wrap(a + o - b.yaw)) * .16 - (o && Math.sign(o) === this.dodge ? .12 : 0); if (q >= bs) continue; if (this.clear(p.x, p.z, a + o, L)) { best = o; bs = q } } this.off = bs === 9 ? this.dodge * 1.9 : best; if (best) this.dodge = Math.sign(best) }
    this.turn(dt, Math.atan2(dx, dz) + (this.off || 0), v > S.walk * 1.8 ? 1.25 : 1); const face = Math.cos(wrap(Math.atan2(dx, dz) + (this.off || 0) - b.yaw)); this.v += (v * clamp(face, .15, 1) - this.v) * Math.min(1, dt * (S.big ? 2.2 : 4)); this.step(dt); return false;
  }
  clear(x, z, a, L) { const W = this.G.W, r = this.S.r, s = Math.sin(a), c = Math.cos(a); for (const l of [L * .5, L]) { const X = x + s * l, Z = z + c * l; if (W.depth(X, Z) > .55 || X * X + Z * Z > 116 * 116) return false; const i = Math.floor(X / 8), j = Math.floor(Z / 8); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const t of W.grid[(i + u) + ',' + (j + v)] || []) if ((t.h == null || t.h > .5) && hyp(X - t.x, Z - t.z) < t.c + r + .1) return false } return true }
  turn(dt, a, k = 1) { const b = this.b, w = wrap(a - b.yaw), m = this.S.turn * k * dt, q = clamp(w, -m, m); b.yaw = wrap(b.yaw + q); b.turn += (clamp(q / Math.max(dt, .001), -2, 2) - b.turn) * Math.min(1, dt * 5); return Math.abs(w) }
  face(dt, x, z, k = 1) { return this.turn(dt, Math.atan2(x - this.pos.x, z - this.pos.z), k) }
  stop(dt) { this.v += (0 - this.v) * Math.min(1, dt * 3.5); if (this.v < .05) this.v = 0; this.step(dt) }
  step(dt) { const p = this.pos, b = this.b, W = this.G.W; if (this.v > .01) { p.x += Math.sin(b.yaw) * this.v * dt; p.z += Math.cos(b.yaw) * this.v * dt; W.block(p, this.S.r, .6) } p.y += (W.h(p.x, p.z) - p.y) * Math.min(1, dt * 9); b.slope += (W.slope(p.x, p.z, b.yaw) * .7 - b.slope) * Math.min(1, dt * 4); b.speed = this.v }

  // ---- senses
  sense(dt) {
    const G = this.G, P = G.p, S = this.S, d = this.d; this.cool = Math.max(0, this.cool - dt); let vis = 0; if (!G.safe && d < S.see && !G.calm) {
      this.cvT -= dt; if (this.cvT <= 0) { this.cvT = .18; const h = this.b.J.head[1] * this.b.size, f = this.b.J.head[2] * this.b.size, x = this.pos.x + Math.sin(this.b.yaw) * f, z = this.pos.z + Math.cos(this.b.yaw) * f; this.cv = G.W.cover(x, this.pos.y + h, z, P.pos.x, P.pos.y + (P.cr ? .7 : 1.4), P.pos.z) }
      const a = Math.abs(wrap(Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z) - this.b.yaw - this.b.lx * .8)); vis = (1 - this.cv) ** 1.5 * P.show * clamp(1.3 - d / S.see, .05, 1) * (a < 1.05 ? 1 : a < 1.7 ? .35 : d < 4 ? .3 : 0); if (this.kind === 'carno') vis = P.v > .25 || G.busy ? vis * 1.7 : d < 2.6 ? vis * .5 : 0 }
    this.vis = vis; if (this.cool > 0 && this.st !== 'hunt') vis *= .15; this.mind = clamp(this.mind + (vis > .03 ? vis * dt * 1.5 * G.keen : -dt * .13), 0, 1.3); if (vis > .08 && !(this.cool > 0 && this.st !== 'hunt')) { this.tgt = [P.pos.x, P.pos.z]; this.lost = 0 } else this.lost += dt;
    const nr = P.noise * 7.5 * S.ear; if (!G.safe && !G.calm && d < nr && this.cool <= 0) { this.mind = Math.max(this.mind, Math.min(.95, this.mind + dt * 1.1)); if (this.mind > .4) this.tgt = [P.pos.x, P.pos.z]; if (d < nr * .5) this.lost = Math.min(this.lost, .4) }
  }
  // something made a noise. r: how far it carries, k: how interesting
  noise(x, z, r, k, src) {
    const S = this.S; if (!this.on || !S.ear || src === this || ['script', 'gone', 'fight', 'charge', 'warn'].includes(this.st) && this.kind !== 'trike') return; const d = hyp(x - this.pos.x, z - this.pos.z); if (d > r * S.ear) return;
    if (S.shy) { if (d < r * .45 && k >= 1) this.scare(x, z); return } if (this.kind === 'trike') { if (d < 13 && this.st === 'calm') { this.tgt = [x, z]; this.set('warn') } return } if (!S.hunter) return;
    if (this.kind === 'carno' && k < 1.5) return; // Kalia hardly hears
    if (this.st === 'hunt' && !(this.kind === 'rex' && (this.lost > .5 || this.d > 9))) return; if (this.kind === 'raptor' && this.st === 'hunt') return; this.tgt = [x, z]; this.lured = 7; this.mind = Math.min(this.mind, .3); if (this.kind === 'rex') this.cool = 7; this.set('look'); this.b.pose = 'alert'; this.hold = .7;
  }
  scare(x, z) { if (this.st === 'flee') return; this.set('flee'); this.fa = Math.atan2(this.pos.x - x, this.pos.z - z); this.say(this.kind === 'para' ? 'para' : 'r_growl', .9); this.G.alarm(this) }

  // ---- every frame
  update(dt, cam, tan) {
    if (!this.on) return; const G = this.G, S = this.S, b = this.b; this.t += dt; if (S.fly) { this.fly(dt); b.update(dt, cam, tan); return } b.rate = 4; if (S.see && this.st !== 'fight') this.sense(dt); const f = this[this.st]; f && f.call(this, dt); const see = this.vis > .05 || this.st === 'warn'; b.look = this.st === 'fight' ? b.look : see ? G.p.head : this.st === 'look' || this.st === 'search' ? (this.lk = (this.lk || V()).set(this.tgt[0], G.W.h(...this.tgt) + 1, this.tgt[1])) : null; b.nerv = this.st === 'hunt' ? 1 : this.st === 'calm' ? 0 : .5;
    this.voice -= dt; if (this.voice < 0) { this.voice = 6 + Math.random() * 9; if (this.d < 55 && S.hunter) this.say(this.st === 'hunt' ? S.snd : this.kind === 'raptor' ? 'r_growl' : 'growl', this.st === 'hunt' ? .8 : .45); else if (this.d < 60 && Math.random() < .5) this.say(S.snd, .4) } b.update(dt, cam, tan);
  }
  calm(dt) {
    const o = this.o, S = this.S, b = this.b, R = o.route; if (S.hunter && this.mind >= .42) { this.set('look'); this.hold = .8; b.pose = 'alert'; this.say(this.kind === 'raptor' ? 'r_hiss' : 'growl', .7); return } if (S.shy) { if (this.mind >= .9 || (this.d < 6 && !this.G.safe && this.G.p.v > .5)) return this.scare(this.G.p.pos.x, this.G.p.pos.z) }
    if (this.kind === 'trike' && this.G.foot && !this.G.safe && !this.G.calm && this.d < (o.terr || 15) && this.cv < .8) { this.tgt = [this.G.p.pos.x, this.G.p.pos.z]; return this.set('warn') } if (this.kind === 'stego') this.tail(dt);
    if (o.sleep) { b.pose = 'sleep'; return this.stop(dt) } if (R && R.length) { const s = R[this.ri % R.length]; if (this.wt > 0) { this.wt -= dt; b.pose = this.wp || (S.hunter ? 'sniff' : 'graze'); this.stop(dt); return } b.pose = 'walk'; if (this.go(dt, s[0], s[1], (s[4] || S.walk) * (o.pace || 1), 1.6)) { this.ri++; this.wt = s[2] || 0; this.wp = s[3] } }
    else { this.wt -= dt; if (this.wt < 0) { this.wt = 5 + Math.random() * 7; const a = Math.random() * 6.28, r = (o.roam || 5) * Math.random(); this.wd = Math.random() < .55 ? [this.home[0] + Math.sin(a) * r, this.home[1] + Math.cos(a) * r] : null } if (this.wd) { b.pose = 'walk'; if (this.go(dt, this.wd[0], this.wd[1], S.walk, 1.2)) this.wd = null } else { b.pose = o.pose || (S.hunter ? 'stand' : 'graze'); this.stop(dt) } }
  }
  // it has heard or half seen something, and comes to see
  look(dt) {
    const S = this.S, b = this.b; if (this.mind >= 1) return this.hunt0(); if (this.hold > 0) { this.hold -= dt; this.face(dt, ...this.tgt); return this.stop(dt) } b.pose = this.kind === 'raptor' ? 'stalk' : 'walk'; if (this.go(dt, this.tgt[0], this.tgt[1], S.walk * (this.lured > 0 ? 2 : 1.35), this.kind === 'raptor' ? 1.5 : 3.2) || this.t > 50) { this.set('search'); this.wt = 0; this.n = 0 }
  }
  search(dt) { const b = this.b; if (this.mind >= 1) return this.hunt0(); this.lured = 0; if (this.t > (this.o.nosy || 8)) { this.cool = 4; this.off2(...this.tgt); return } this.wt -= dt; if (this.wt < 0) { this.wt = 2.6; const a = Math.random() * 6.28; this.wd = this.n++ % 2 ? [this.tgt[0] + Math.sin(a) * 6, this.tgt[1] + Math.cos(a) * 6] : null } if (this.wd) { b.pose = 'walk'; this.go(dt, this.wd[0], this.wd[1], this.S.walk, 1) } else { b.pose = 'sniff'; if (this.t % 2.6 < dt) this.say('sniff', .8); this.stop(dt) } }
  // giving up: back to its round, starting with the part furthest from here, so that you get a chance to leave
  off2(x, z) { this.mind = 0; this.wt = 0; this.wd = null; this.set('calm'); const R = this.o.route; if (R) { let d = 0; R.forEach((q, i) => { const k = hyp(q[0] - x, q[1] - z); if (k > d) { d = k; this.ri = i } }) } }
  hunt0() { this.set('hunt'); this.hold = this.kind === 'raptor' ? .35 : 1.15; this.b.pose = 'roar'; this.say(this.S.snd, 1); this.G.spotted(this); this.side = this.G.flank(this) }
  hunt(dt) {
    const G = this.G, S = this.S, b = this.b, P = G.p, d = this.d; if (this.hold > 0) { this.hold -= dt; b.pose = 'roar'; this.face(dt, P.pos.x, P.pos.z); return this.stop(dt) }
    if (G.safe && this.lost > .1) { // nose at the hiding place, then give up
      const h = G.hide; if (h && this.kind !== 'raptor' && hyp(h.x - this.tgt[0], h.z - this.tgt[1]) < 9) { this.set('nose'); return } if (this.lost > 1.6) { this.set('search'); this.wt = 0; this.n = 0; this.cool = 6; this.mind = .3 } }
    if (this.kind === 'carno' && this.lost > .7 && !G.safe) { this.lost > 2.4 && (this.set('search'), this.n = 0, this.wt = 0, this.mind = .35, this.cool = 1); b.pose = 'sniff'; this.face(dt, ...this.tgt); return this.stop(dt) }
    const fire = S.fire && G.fireAt(this.pos.x, this.pos.z, 1.5); if (fire) { this.hold2 = 1.2; b.pose = 'walk'; const a = Math.atan2(this.pos.x - fire.x, this.pos.z - fire.z) + .5 * this.dodge; if (this.voice > 1.5) this.voice = 1; return this.go(dt, this.pos.x + Math.sin(a) * 6, this.pos.z + Math.cos(a) * 6, S.run * .7) }
    if (S.fire && G.fireAt(P.pos.x, P.pos.z, -.6)) { b.pose = 'stalk'; const a = Math.atan2(this.pos.x - P.pos.x, this.pos.z - P.pos.z) + .3 * this.dodge, r = 11; this.go(dt, P.pos.x + Math.sin(a) * r, P.pos.z + Math.cos(a) * r, S.walk * 1.6); if (this.t > 10) { this.set('calm'); this.mind = 0; this.cool = 8 } return }
    if (this.lost > 1.1 && !G.safe) { b.pose = 'run'; if (this.go(dt, this.tgt[0], this.tgt[1], S.run * .75, 2)) { this.set('search'); this.wt = 0; this.n = 0; this.mind = .45 } return }
    if (d < S.reach && !G.safe && G.ouch <= 0) { this.set('bite'); b.pose = this.kind === 'raptor' ? 'leap' : 'bite'; this.say(this.kind === 'raptor' ? 'r_hiss' : 'chomp', 1); return }
    let v = S.run * G.pace, x = P.pos.x, z = P.pos.z; if (this.kind === 'raptor') { const w = Math.abs(wrap(Math.atan2(-(this.pos.x - P.pos.x), -(this.pos.z - P.pos.z)) - P.yaw)), looked = w < .5 && d < 20; if (G.foes.some(o => o !== this && o.on && o.kind === 'raptor' && (o.st === 'bite' || (o.st === 'hunt' && o.d < d - .5)))) { b.pose = 'stalk'; const a = Math.atan2(this.pos.x - x, this.pos.z - z) + .35 * (this.side || 1); this.go(dt, x + Math.sin(a) * 9.5, z + Math.cos(a) * 9.5, d > 14 ? S.run * .8 : S.walk * 2); return } if (d > 5.5 && this.side) { const a = Math.atan2(this.pos.x - x, this.pos.z - z), q = a + this.side * .55; x += Math.sin(q) * 5; z += Math.cos(q) * 5 } if (looked && P.v < 2.8 && this.wait2 !== 0) { b.pose = 'stalk'; this.wait2 = (this.wait2 ?? 4.5 + Math.random() * 2.5) - dt; if (this.wait2 < 0) this.wait2 = 0; if (d < 6) { const a = Math.atan2(this.pos.x - P.pos.x, this.pos.z - P.pos.z); this.face(dt, P.pos.x, P.pos.z); this.v += (-1 - this.v) * dt * 3; this.pos.x += Math.sin(a) * .8 * dt; this.pos.z += Math.cos(a) * .8 * dt; this.v = 0; this.step(dt); b.speed = .8; return } this.go(dt, P.pos.x + Math.sin(b.yaw + 1.57 * this.dodge) * 6, P.pos.z + Math.cos(b.yaw + 1.57 * this.dodge) * 6, S.walk * 1.4); this.face(dt, P.pos.x, P.pos.z, 1.5); return } if (this.wait2 === 0 && this.t > 12) { this.wait2 = null; this.t = 1 } }
    b.pose = 'run'; this.go(dt, x, z, v, .5);
  }
  bite(dt) { const G = this.G, P = G.p, rp = this.kind === 'raptor', T = rp ? .42 : .46; if (this.t < T) { this.face(dt, P.pos.x, P.pos.z, 1.6); this.v = rp ? 6 : 3.2; this.step(dt); if (rp) this.b.air = -.25 * Math.sin(this.t / T * 3.14); return } if (!this.hit) { this.hit = 1; this.b.air = 0; if (this.d < this.S.reach + .9 && !G.safe) G.hurt(this, 'bite'); this.b.pose = 'snap' } this.stop(dt); if (this.t > T + .45) { this.hit = 0; this.set('back'); this.b.pose = 'roar'; this.say(this.S.snd, .9) } }
  // after a bite it draws itself up and roars, which is your chance to run
  back(dt) { const P = this.G.p; if (this.kind === 'raptor') { this.b.pose = 'run'; const a = Math.atan2(this.pos.x - P.pos.x, this.pos.z - P.pos.z) + this.dodge * .4; this.go(dt, this.pos.x + Math.sin(a) * 8, this.pos.z + Math.cos(a) * 8, 5); if (this.t > 1.9) { this.set('search'); this.wt = 0; this.n = 0; this.mind = .2; this.cool = 6.5; this.wait2 = null } return } this.b.pose = this.t < 1.5 ? 'roar' : 'stand'; this.stop(dt); if (this.t > 2.1) { this.set('hunt'); this.hold = 0 } }
  nose(dt) { const G = this.G, h = G.hide || { x: this.tgt[0], z: this.tgt[1] }, b = this.b; if (!G.hide) { this.mind = 1; return this.set('hunt') } if (this.t < 9 && this.nd !== 1) { b.pose = 'walk'; if (this.go(dt, h.x, h.z, this.S.walk * 1.8, 4.1) || this.t > 6) { this.nd = 1; this.t = 0; this.say('sniff', 1) } return } this.face(dt, h.x, h.z); this.stop(dt); b.pose = this.t < 1.7 ? 'sniff' : this.t < 2.9 ? 'bite' : this.t < 4 ? 'roar' : 'stand'; if (this.t > 1.8 && !this.bump) { this.bump = 1; G.quake(1); audio.at('metal', this.pos, .7); } if (this.t > 3 && this.bump === 1) { this.bump = 2; this.say(this.S.snd, 1); G.quake(.7) } if (this.t > 4.6) { this.nd = this.bump = 0; this.cool = 9; this.off2(h.x, h.z) } }
  // ---- the three-horn
  warn(dt) { const P = this.G.p, b = this.b; if (this.d < 26 && !this.G.safe) this.tgt = [P.pos.x, P.pos.z]; b.pose = 'paw'; b.pawT = 1; const a = this.face(dt, ...this.tgt, 1.5); this.stop(dt); if (this.t < dt * 1.5) { this.say('snort', 1); this.G.warned(this, 'charge') } if (this.t > 1.75 / this.G.keen && a < .25) { b.pawT = 0; this.set('charge'); this.say('trike', 1); this.ca = b.yaw; this.did = 0 } if (this.t > 5) { b.pawT = 0; this.set('calm') } }
  charge(dt) { const G = this.G, b = this.b, p = this.pos; b.pose = 'run'; if (this.t < .7) this.turn(dt, Math.atan2(this.tgt[0] - p.x, this.tgt[1] - p.z), .35); this.v += (this.S.run - this.v) * Math.min(1, dt * 3.4); const x = p.x + Math.sin(b.yaw) * 2.6, z = p.z + Math.cos(b.yaw) * 2.6, gate = G.gateAt && G.gateAt(x, z, 2.4); if (gate && this.v > 3.5) { G.smash(gate, b.yaw); this.G.quake(1); this.v *= .6 } const ox = p.x, oz = p.z; this.step(dt); const got = hyp(p.x - ox, p.z - oz) / Math.max(dt, .001); if (!this.did && !G.safe && hyp(x - G.p.pos.x, z - G.p.pos.z) < 1.75) { this.did = 1; G.hurt(this, 'ram') } if (this.t > 2.9 || (this.t > .8 && got < this.v * .35)) { if (got < this.v * .35) { audio.at('crash', p, .8); G.quake(.6) } this.v *= .3; this.set('spent') } }
  spent(dt) { this.b.pose = this.t < 1.2 ? 'roar' : 'stand'; this.stop(dt); if (this.t > 2.8) { const o = this.o, h = hyp(this.pos.x - this.home[0], this.pos.z - this.home[1]); this.set(h > 30 && this.d > 14 ? 'homeward' : 'calm') } }
  homeward(dt) { this.b.pose = 'walk'; if (this.go(dt, ...this.home, 2, 2)) this.set('calm') }
  tail(dt) { const P = this.G.p.pos, b = this.b, a = wrap(Math.atan2(P.x - this.pos.x, P.z - this.pos.z) - b.yaw), d = this.d; this.sw = Math.max(0, this.sw - dt); if (this.sw <= 0 && !this.G.safe && d < 6.4 && Math.abs(a) > 1.35 && (this.G.p.noise > .5 || d < 3.4)) { this.sw = 2.2; this.sd = Math.sign(a) || 1; this.say('snort', 1); this.G.warned(this, 'tail'); this.sh = 0 } const k = this.sw > 0 ? 2.2 - this.sw : 9; b.tsw = k < .7 ? -this.sd * 1.5 * k / .7 : k < 1 ? this.sd * (-1.5 + 4 * (k - .7) / .3) : k < 1.7 ? this.sd * 2.5 * (1.7 - k) / .7 : 0; if (k > .8 && k < 1.1 && !this.sh) { this.sh = 1; audio.at('wings', this.pos, .9, .7); if (d < 6.2 && Math.abs(a) > 1.2 && !this.G.p.cr) this.G.hurt(this, 'tail') } }
  // ---- the shy ones
  flee(dt) { const a = this.fa + .3 * Math.sin(this.t * 1.3 + this.home[0]), p = this.pos; this.b.pose = 'run'; this.go(dt, p.x + Math.sin(a) * 12, p.z + Math.cos(a) * 12, this.S.run); if (p.x * p.x + p.z * p.z > 108 * 108 && this.t > 1) this.fa += 1.6 * dt; if (this.t > 9) { this.home = [p.x, p.z]; this.mind = 0; this.set('calm') } }
  gone(dt) { const p = this.pos, r = hyp(p.x, p.z) || 1; this.b.pose = 'walk'; this.go(dt, p.x / r * 160, p.z / r * 160, this.S.walk * 1.6); if ((this.d > 70 || this.t > 25) && this.G.cv(this) > .8) this.show(false) }
  // ---- acting out a scene: a list of { go, v } | { pose, t, snd } | { until: 'safe' }
  script(dt) {
    const s = this.o.script[this.si], b = this.b, G = this.G; if (!s) { this.set(this.o.after || 'calm'); this.mind = 0; this.cool = 3; G.played(this); return } this.sT = (this.sT || 0) + dt; const nx = () => { this.si++; this.sT = 0 }; if (s.spot && !G.safe && this.vis > .12 && this.mind > .8) { this.si = 99; this.mind = 1.1; this.hunt0(); return }
    if (s.go) { b.pose = s.v > 3 ? 'run' : 'walk'; if (this.go(dt, s.go[0], s.go[1], s.v || this.S.walk, s.near || 1.6) || this.sT > 40) nx(); return } if (s.until === 'safe') { b.pose = 'stand'; this.stop(dt); if (G.safe || this.sT > (s.t || 30)) nx(); return } if (s.face) this.face(dt, ...(s.face === 'you' ? [G.p.pos.x, G.p.pos.z] : s.face)); b.pose = s.pose || 'stand'; this.stop(dt); if (s.snd && !this.sn) { this.sn = 1; this.say(s.snd, s.vol || 1); if (s.quake) G.quake(s.quake) } if (this.sT > (s.t || 1)) { this.sn = 0; nx() }
  }
  fight() { } // moved by the scene in foot.js
  // ---- wings
  fly(dt) {
    const G = this.G, P = G.p, p = this.pos, b = this.b, S = this.S, W = G.W; b.speed = 0; this.swoopT -= dt; const open = !G.safe && !G.calm && W.roof(P.pos.x, P.pos.z) < .42 && !G.under;
    if (this.st === 'dive') {
      const T = 1.9, u = this.t / T, A = this.A, B = this.B; b.pose = 'swoop'; b.flap = u < .3 ? .6 : 0; b.glide = u < .75 ? .8 : .1; b.claw = clamp((u - .25) * 4, 0, 1); if (u < .55) { const q = V(P.pos.x, P.pos.y + 1.7, P.pos.z); B.lerp(q, Math.min(1, dt * (1 - u) * 3)) } const e = u, x = A.x + (B.x - A.x) * e / .7, z = A.z + (B.z - A.z) * e / .7, y = B.y + (A.y - B.y) * Math.pow(Math.abs(1 - e / .7), 1.7); const ox = p.x, oy = p.y, oz = p.z; p.set(x, Math.max(y, W.h(x, z) + 1.4), z); const dx = p.x - ox, dz = p.z - oz, l = hyp(dx, dz) || 1; b.yaw += wrap(Math.atan2(dx, dz) - b.yaw) * Math.min(1, dt * 8); b.slope += (clamp(-Math.atan2(p.y - oy, l), -.8, 1) - b.slope) * Math.min(1, dt * 7);
      if (!this.hit && hyp(p.x - P.pos.x, p.z - P.pos.z) < 2.0 && p.y - P.pos.y < 3.4) { this.hit = 1; audio.at('wings', p, 1); if (!P.cr && !G.safe) G.hurt(this, 'claw'); else G.dodged(this) } if (u >= 1.35) { this.set('calm'); this.hit = 0; this.swoopT = (this.o.every || 6) * (.8 + .5 * Math.random()) / G.keen; b.claw = 0 } return;
    }
    const c = this.o.center || [P.pos.x, P.pos.z], w = this.o.ring || 24, k = this.ang = (this.ang ?? Math.atan2(p.x - c[0], p.z - c[1])) + dt * .42, hy = W.h(P.pos.x, P.pos.z) + (this.o.high || 19) + 3 * Math.sin(this.t * .5 + this.home[0]); const x = c[0] + Math.sin(k) * w, z = c[1] + Math.cos(k) * w, dx = x - p.x, dz = z - p.z, d = hyp(dx, dz) || 1, v = clamp(d * 1.6, 7, 15); b.pose = 'run'; this.face(dt, x, z); p.x += dx / d * Math.min(d, v * dt); p.z += dz / d * Math.min(d, v * dt); p.y += (hy - p.y) * Math.min(1, dt * .9); b.slope *= 1 - dt * 2; b.lean += (-.35 - b.lean) * dt * 2; b.flap += ((Math.sin(this.t * .6) > .1 ? .75 : .05) - b.flap) * dt * 2; b.glide *= 1 - dt * 3;
    if (open && this.swoopT < 0 && !G.fireAt(P.pos.x, P.pos.z, -1) && !G.diving()) { this.set('dive'); this.A = p.clone(); this.B = V(P.pos.x, P.pos.y + 1.7, P.pos.z); this.hit = 0; b.lean = 0; this.say('ptera', 1); G.warned(this, 'dive') }
  }
}
