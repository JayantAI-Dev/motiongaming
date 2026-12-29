// Holds the one mission that is being played, on foot or in the jeep, and the quiet scene behind the menus.
import * as THREE from 'three';
import { AIR } from './gfx.js?v=2';
import { World } from './world.js?v=2';
import { PLACES } from './places.js?v=2';
import { Hands } from './hands.js?v=2';
import { Foot } from './foot.js?v=2';
import { Drive } from './drive.js?v=2';
import { makeBeast, shine } from './beast.js?v=2';
import { audio } from './audio.js?v=2';
import { GEAR } from './levels.js?v=2';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Game {
  constructor(gfx, I, ui) { this.gfx = gfx; this.I = I; this.ui = ui; this.W = new World(gfx); this.cam = gfx.cam; this.hands = new Hands(gfx); this.on = false; this.m = null; this.net = () => { }; this.gear = {}; this.guide = true; this.b = [] }
  setGear(stars) { this.gear = {}; for (const g of GEAR) if (stars >= g.stars) this.gear[g.k] = 1 }
  async place(k, say) { if (this.W.P !== PLACES[k] || !this.W.g) { this.gfx.setPlace(PLACES[k]); await this.W.build(PLACES[k], say) } const P = PLACES[k]; shine.value = P.night ? 1 : 0; this.gfx.hemi.intensity = P.hemi[2]; audio.place(P) }
  clear() { if (this.m) { this.m.drop(); this.m = null } for (const b of this.b) b.remove(); this.b = []; this.on = false; this.gfx.focus = 0 }
  async load(L, say = () => { }) { this.clear(); this.L = L; await this.place(L.place, say); await this.hands.load(); this.hands.show(true); this.hands.bandage(0); const m = this.m = new (L.type === 'drive' ? Drive : Foot)(this); if (L.lives) m.lives = L.lives; if (this.gear.belt) { if (L.give) L = { ...L, give: [L.give[0], L.give[1] + 1] }; else if (L.type === 'drive' && L.flares != null) L = { ...L, flares: L.flares + 1 } } if (L.endless && L.flares == null) L = { ...L, flares: this.run.flares }; await m.load(L, say); m.black = 1; m.fade(0, 1.1); for (let i = 0; i < 4; i++) m.update(1 / 60); say(1) }
  // the picture behind the first screen: Rani on the beach at sunrise
  async menu(say) { this.clear(); this.L = null; await this.place('coast', say); this.hands.show(false); const mk = async (k, x, z, yaw, pose) => { const b = await makeBeast(k); b.addTo(this.gfx.scene); b.pos.set(x, this.W.h(x, z), z); b.yaw = yaw; b.pose = pose; this.b.push(b); return b }; await mk('rex', -20, 44, -.65, 'stand'); await mk('bronto', 16, 22, 1.9, 'graze'); await mk('galli', -30, 24, .5, 'graze'); await mk('galli', -26, 18, 1.4, 'stand'); this.mt = 0; say && say(1) }
  menuStep(dt) { const c = this.cam, W = this.W, t = this.mt += dt, tall = innerHeight > innerWidth; AIR.uT.value += dt; const x = -33.5 + .5 * Math.sin(t * .1), z = 57; c.fov = tall ? 60 : 44; c.updateProjectionMatrix(); c.position.set(x, W.h(x, z) + 1.35, z); c.lookAt(tall ? -20 : -26, W.h(-20, 44) + (tall ? -2.6 : 2.4), 40); c.updateMatrixWorld(); const r = this.b[0]; if (r) { const k = t % 17; r.pose = k > 8 && k < 11 ? 'roar' : k > 12 && k < 15 ? 'sniff' : 'stand'; if (k > 8 && !this.rr) { this.rr = 1; audio.at('roar1', r.pos, .5) } if (k < 1) this.rr = 0 } const tan = 2 * Math.tan(c.fov * Math.PI / 360); for (const b of this.b) b.update(dt, c.position, tan); const f = V(0, 0, -1).applyQuaternion(c.quaternion); this.gfx.outM.uniforms.fear.value = 0; this.gfx.outM.uniforms.flash.value = 0; this.gfx.aim(x, W.h(x, z), z, f.x, f.z); W.update(dt, c, tan, null); audio.ear(x, z, c.rotation.y); audio.tense(0, 0) }
  update(dt) { if (this.m) { this.m.update(dt); const m = this.m; if (this.gear.aid && m.lives < 3 && !m.over && !m.calm) { m.heal = m.ouch > 0 ? 0 : (m.heal || 0) + dt; if (m.heal > 35) { m.heal = 0; m.lives++; this.ui.hearts(m.lives); this.hands.bandage(3 - m.lives) } } } else this.menuStep(dt) }
  draw() { if (this.m && this.m.drawMirror) this.m.drawMirror(); this.gfx.render() }
}
// ---- scenes that a mission can call for
Foot.prototype.power = function () { audio.play('gen', { v: .3 }); audio.loop('gen', .25); for (const g of this.obj) if (g.userData.kind === 'lamp') { g.userData.bulb.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 6, 4), fog: false }) } this.gfx.hemi.intensity *= 1.25 };
Foot.prototype.rouse = function (k) { for (const f of this.foes) if (f.kind === k) { f.show(true); f.tgt = [this.p.pos.x, this.p.pos.z]; f.mind = 1.1; f.hunt0(); f.lost = 0 } };
Foot.prototype.meet = function (a, b, r) { const x = this.foes.find(f => f.kind === a), y = this.foes.find(f => f.kind === b); return Math.hypot(x.pos.x - y.pos.x, x.pos.z - y.pos.z) < r };
Foot.prototype.fight = function (a, b) {
  const A = this.foes.find(f => f.kind === a), B = this.foes.find(f => f.kind === b); A.set('fight'); B.set('fight'); audio.at('roar1', A.pos, 1); audio.at('kalia', B.pos, 1); let t = 0, n = -1; const c = [(A.pos.x + B.pos.x) / 2, (A.pos.z + B.pos.z) / 2]; this.scene = dt => {
    t += dt; const an = t * .12 + 1, u = t % 3.4, k = Math.floor(t / 3.4); for (const [f, s] of [[A, 1], [B, -1]]) { const o = f === A ? B : A, near = (k % 2 ? 1 : -1) === s && u > 1.2 && u < 2.0, x = c[0] + Math.sin(an) * s * (near ? 2.4 : 4.4), z = c[1] + Math.cos(an) * s * (near ? 2.4 : 4.4), d = Math.hypot(x - f.pos.x, z - f.pos.z); f.face(dt, o.pos.x, o.pos.z, 1.8); const v = Math.min(d / Math.max(dt, .001), near ? 7 : 2.4); f.pos.x += (x - f.pos.x) / (d || 1) * v * dt; f.pos.z += (z - f.pos.z) / (d || 1) * v * dt; f.pos.y = this.W.h(f.pos.x, f.pos.z); f.b.speed = d > .3 ? v * ((x - f.pos.x) * Math.sin(f.b.yaw) + (z - f.pos.z) * Math.cos(f.b.yaw)) / d : 0; f.b.pose = near ? 'bite' : (k % 2 ? 1 : -1) === s ? (u < 1 ? 'roar' : 'stand') : u > 1.7 && u < 2.6 ? 'alert' : 'stand' } if (k !== n) { n = k; audio.at(k % 2 ? 'roar2' : 'kalia', (k % 2 ? A : B).pos, 1) } if (u > 1.7 && !this.fq) { this.fq = 1; audio.at('chomp', A.pos, 1); this.quake(.35); this.puffs.dust(c[0], this.W.h(...c), c[1], 6, 2) } if (u < 1) this.fq = 0 };
};
