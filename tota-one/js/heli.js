// How Tota flies, and how the bucket swings under it. No pictures here.
import * as THREE from 'three';
const V3 = THREE.Vector3, cl = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)); const _a = new V3(), _b = new V3();
export const ROPE = 9.5, CRUISE = 56, LOW = 27, SKIM = 10.6;
export class Heli {
  // land: at(x, z) with water at 0, deep(x, z) true over water. up: upgrades
  constructor(land, up = {}) { this.land = land; this.up = up; this.top = 54 * (1 + .09 * (up.eng || 0)); this.cap = 1 + .28 * (up.tank || 0); this.p = new V3(); this.v = new V3(); this.yaw = 0; this.w = 0; this.bank = 0; this.pit = 0; this.b = new V3(); this.bv = new V3(); this.fill = 0; this.heat = 0; this.drops = []; this.bucket = true; this.rot = 0; this.spd = 0; this.low = 0; this.acc = 0; this.dip = 0; this.limit = 1240 }
  place(x, z, yaw = 0, h = CRUISE) { this.p.set(x, Math.max(0, this.land.at(x, z)) + h, z); this.v.set(0, 0, 0); this.yaw = yaw; this.b.copy(this.p); this.b.y -= ROPE; this.bv.set(0, 0, 0); this.low = 0; this.hh = this.p.y }
  get f() { return _a.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)) }
  // c: x turn -1..1, y forward -1..1, low 0..1, drop 0..1. env: wind x/z, pull (vector or null)
  step(dt, c, env = {}) {
    const p = this.p, v = this.v; this.low = damp(this.low, c.low ? 1 : 0, 3.2, dt); const sp = Math.hypot(v.x, v.z), turn = 1.45 - .45 * cl(sp / 54, 0, 1); this.w = damp(this.w, -c.x * turn, 4.2, dt); this.yaw += this.w * dt;
    const f = this.f, want = (c.y > 0 ? c.y * this.top * (1 - .34 * this.low) : c.y * 15) * (this.hot ? .7 : 1); _b.copy(f).multiplyScalar(want); if (this.dip) _b.multiplyScalar(.62); const k = c.y ? 1.15 : 1.5; const ax = (_b.x - v.x) * k, az = (_b.z - v.z) * k; v.x += ax * dt; v.z += az * dt; if (env.pull) { v.x += env.pull.x * dt; v.z += env.pull.z * dt } if (env.wx) { v.x += env.wx * dt; v.z += env.wz * dt }
    const R = Math.hypot(p.x, p.z); this.edge = R > this.limit; if (this.edge) { const o = (R - this.limit) * .5; v.x -= p.x / R * o * dt * 2; v.z -= p.z / R * o * dt * 2 } p.x += v.x * dt; p.z += v.z * dt;
    // height looks after itself: it follows the ground ahead, and LOW brings you down
    let g = -9, wet = true; for (const t of [0, .5, 1.1, 1.8]) { const x = p.x + v.x * t, z = p.z + v.z * t, h = this.land.at(x, z); if (h > g) g = h; if (t < 1 && !this.land.deep(x, z)) wet = false } this.over = wet; const tall = Math.max(0, g) + CRUISE, lo = wet && g < 1.5 ? SKIM : Math.max(0, g) + LOW; let goal = tall + (lo - tall) * (c.low && !this.hot ? 1 : 0); if (this.hh == null) this.hh = p.y; const dy = goal - p.y; const vy = cl(dy * 1.5, -21, 26); v.y = damp(v.y, vy, 3.4, dt); p.y += v.y * dt; const gn = Math.max(0, this.land.at(p.x, p.z)) + 9; if (p.y < gn) { p.y = gn; if (v.y < 0) v.y = 0 } this.agl = p.y - Math.max(0, this.land.at(p.x, p.z)); this.spd = sp;
    this.bank = damp(this.bank, cl(this.w * (.20 + sp / 54 * .40), -.75, .75), 4, dt); this.pit = damp(this.pit, cl(-(ax * f.x + az * f.z) * .011 - sp / 54 * .11 * Math.sign(c.y || 1), -.42, .42), 3.5, dt); this.rot += dt * 34;
    this.heat = cl(this.heat + (env.heat || 0) * dt * (.34 - .05 * (this.up.cool || 0)) - dt * .10, 0, 1.02); if (this.heat >= 1) this.hot = true; if (this.heat < .45) this.hot = false;
    if (this.bucket) this.swing(dt, c, env); this.fall(dt, env);
  }
  swing(dt, c, env) {
    const n = 3, h = dt / n, b = this.b, bv = this.bv, hx = this.p.x - Math.sin(this.yaw) * -.1, hz = this.p.z; this.dip = 0;
    for (let i = 0; i < n; i++) {
      const deep = this.land.deep(b.x, b.z), under = deep ? .3 - b.y : -1; bv.y -= 19 * h; bv.x -= bv.x * .10 * h; bv.z -= bv.z * .10 * h; if (env.wx) { bv.x += env.wx * h * 1.5; bv.z += env.wz * h * 1.5 }
      if (under > 0) { this.dip = cl(under / 1.4, 0, 1); bv.y += 34 * h * Math.min(1, under / 1.2); bv.x -= bv.x * 1.6 * h; bv.z -= bv.z * 1.6 * h; bv.y -= bv.y * 2.5 * h; if (!c.drop) this.fill = Math.min(1, this.fill + h / 1.5 * this.dip) }
      const g = deep ? -9 : this.land.at(b.x, b.z) + 2.2; if (b.y < g) { b.y = g; bv.multiplyScalar(.9); if (bv.y < 0) bv.y = 0 }
      b.addScaledVector(bv, h); _b.set(b.x - hx, b.y - this.p.y + 1.2, b.z - hz); if (_b.y > -ROPE * .5) { b.y -= _b.y + ROPE * .5; _b.y = -ROPE * .5; if (bv.y > this.v.y) bv.y = this.v.y; bv.x += (this.v.x - bv.x) * 2 * h; bv.z += (this.v.z - bv.z) * 2 * h } const l = _b.length(); if (l > ROPE) { _b.multiplyScalar(1 / l); b.addScaledVector(_b, ROPE - l); const r = (bv.x - this.v.x) * _b.x + (bv.y - this.v.y) * _b.y + (bv.z - this.v.z) * _b.z; if (r > 0) bv.addScaledVector(_b, -r) }
    }
    this.pour = 0; if (c.drop && this.fill > 0) { const q = Math.min(this.fill, dt / 2.1); this.fill -= q; this.pour = 1; this.acc += q; while (this.acc >= .035) { this.acc -= .035; this.drops.push({ p: b.clone(), v: bv.clone().multiplyScalar(.72), a: .035 * this.cap, h: b.y, t: 0 }) } if (this.fill < .002) this.fill = 0 }
  }
  // where a drop poured right now would land
  aim(env, o) { let x = this.b.x, y = this.b.y, z = this.b.z, vx = this.bv.x * .72, vy = this.bv.y * .72, vz = this.bv.z * .72; for (let i = 0; i < 60; i++) { const h = .08; vx += (env.dx * .5 - vx * .22) * h; vz += (env.dz * .5 - vz * .22) * h; vy -= (15 + vy * .3) * h; x += vx * h; y += vy * h; z += vz * h; const g = Math.max(0, this.land.at(x, z)); if (y < g + 6) { o.set(x, g, z); return Heli.wide(this.b.y - g) } } o.set(x, 0, z); return 26 }
  static wide(h) { return cl(13.5 + h * .34, 16, 38) }
  fall(dt, env) { for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i], v = d.v; v.x += ((env.dx || 0) * .5 - v.x * .22) * dt; v.z += ((env.dz || 0) * .5 - v.z * .22) * dt; v.y -= (15 + v.y * .3) * dt; d.p.addScaledVector(v, dt); d.t += dt; const g = Math.max(0, this.land.at(d.p.x, d.p.z)); if (d.p.y < g + 6) { this.drops.splice(i, 1); const r = Heli.wide(d.h - g); if (this.onLand) this.onLand(d.p.x, d.p.z, r, d.a * 15 * (15 / r) ** 1.15, g) } } }
}
