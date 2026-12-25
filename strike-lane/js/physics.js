// The lane, the ball and the ten pins. Rapier (the deterministic build) moves the solid bodies, so the same throw gives
// the same pins on two devices. The ball's grip on the oil is worked out here: it skids, hooks, then rolls.
// Axes: x right, y up, the foul line at z = 0 and the pins towards -z. Metres, kilograms, seconds.
import * as RAPIER from '../vendor/rapier.mjs';
export const LW = 1.0541, HW = LW / 2, GUT = .235, R = .1085, HEAD = -18.288, GAP = .3048, DECK = -19.32, PIT = -20.55, DT = 1 / 240;
const ROW = GAP * .8660254;
export const PIN = [[0, 0], [-.5, 1], [.5, 1], [-1, 2], [0, 2], [1, 2], [-1.5, 3], [-.5, 3], [.5, 3], [1.5, 3]].map(([a, r]) => ({ x: a * GAP, z: HEAD - r * ROW }));
// radius of a real pin by height, metres
export const PROFILE = [[0, .0258], [.004, .0285], [.019, .0359], [.0572, .0496], [.0857, .0573], [.1143, .0605], [.1492, .0579], [.1842, .0470], [.2191, .0314], [.2381, .0250], [.2540, .0228], [.2762, .0237], [.2985, .0266], [.3207, .0306], [.3429, .0323], [.3600, .0287], [.3730, .0196], [.3795, .0095], [.3810, 0]];
export const PIN_H = .381;
let ready = null;
export const load = src => ready = ready || RAPIER.init({ module_or_path: src || fetch(new URL('../vendor/rapier.wasm', import.meta.url)) });

// circle points without Math.sin/cos: those differ between browsers in the last digit
const C8 = [[1, 0], [.9238795, .3826834], [.7071068, .7071068], [.3826834, .9238795]], RING = []; for (const [q, w] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) for (const [c, s] of C8) RING.push([c * q - s * w, s * q + c * w]);
const hull = (from, to) => { const p = []; for (const [y, r] of PROFILE) if (y >= from && y <= to) { if (r === 0) p.push(0, y, 0); else for (const [c, s] of RING) p.push(c * r, y, s * r) } return new Float32Array(p) };
const G_LANE = 1, G_BALLFLOOR = 2, G_BALL = 4, G_PIN = 8, G_WALL = 16, grp = (m, f) => (m << 16) | f;

// lane: { oil: metres of oil, slick: friction on it, grip: friction after it, tilt: sideways pull m/s2 }
export class Throw {
  // pins: list of 10, null for a pin that is down, else {x, z}
  constructor(pins, lane = {}, bumpers = false) {
    const w = this.w = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); w.timestep = DT; w.numSolverIterations = 6; w.integrationParameters.maxCcdSubsteps = 2;
    this.q = new RAPIER.EventQueue(true); this.lane = { oil: 12, slick: .035, grip: .2, tilt: 0, ...lane }; this.n = 0; this.ev = []; this.ball = null; this.inGutter = false; this.hitT = -1; this.fresh = true; this.bumpers = bumpers;
    const D = RAPIER.ColliderDesc, fix = (d, x, y, z, g, f = .3, e = .2) => w.createCollider(d.setTranslation(x, y, z).setFriction(f).setRestitution(e).setCollisionGroups(g)), pinG = grp(G_LANE, G_PIN), ballG = grp(G_BALLFLOOR, G_BALL), both = grp(G_LANE | G_BALLFLOOR, G_BALL | G_PIN), L = (3 - DECK) / 2;
    fix(D.cuboid(HW, .1, L), 0, -.1, DECK + L, pinG, .34, .25); this.floorB = fix(D.cuboid(HW, .1, L), 0, -.1, DECK + L, ballG, 0, .12); this.floorB.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
    // gutters: a flat bottom and two slopes each, deeper by the pins
    for (const s of [-1, 1]) {
      fix(D.cuboid(GUT / 2, .05, L), s * (HW + GUT / 2), -.05 - .085, DECK + L, both, .05, .1); const k = Math.SQRT1_2, q = { x: 0, y: 0, z: s * .3826834, w: .9238795 };
      w.createCollider(D.cuboid(.05, .05, L).setTranslation(s * (HW + GUT), -.085, DECK + L).setRotation(q).setFriction(.05).setCollisionGroups(both));
      fix(D.cuboid(.05, 1, 1.4), s * (HW + GUT + .05), 0, -18.95, both, .25, .45);           // side boards by the pins
      fix(D.cuboid(.05, .3, L), s * (HW + GUT + .05), -.29, DECK + L, both, .1, .1);
      if (bumpers) fix(D.cuboid(.02, .1, 9), s * (HW + .02), .1, -8.7, grp(G_WALL, G_BALL), 0, .75);
    }
    fix(D.cuboid(1, .1, 1), 0, -.42, DECK - 1, both, .6, .05); fix(D.cuboid(1, 1, .05), 0, .2, PIT - .1, both, .7, .02);   // pit floor and the cushion
    fix(D.cuboid(1, .05, 1.2), 0, 1.05, -19.2, both, .3, .2);
    this.pins = pins.map((p, i) => {
      if (!p) return null; const b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, .0004, p.z).setLinearDamping(.05).setAngularDamping(.25).setCcdEnabled(true).setCanSleep(true)); b.sleep();
      for (const [a, c] of [[0, .2191], [.1842, .2985], [.2540, .381]]) { const d = D.convexHull(hull(a, c)); d.setDensity(a === 0 ? 640 : a > .2 ? 640 : 160).setFriction(.24).setRestitution(.62).setCollisionGroups(grp(G_PIN, G_LANE | G_BALL | G_PIN)).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS); w.createCollider(d, b) }
      b.userData = i; return b;
    });
    this.start = pins.map(p => p && { x: p.x, z: p.z }); this.own = new Map(); this.pins.forEach((b, i) => { if (b) for (let k = 0; k < b.numColliders(); k++) this.own.set(b.collider(k).handle, i) });
  }
  // x: where it crosses the foul line; v: speed; ang: sideways speed / forward speed; hook: -1 (right) .. 1 (left)
  release({ x = 0, v = 7.5, ang = 0, hook = 0, mass = 6.4 }) {
    const w = this.w, b = this.ball = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, R + .02, -.15).setLinvel(v * ang, -.2, -v).setAngvel({ x: -v / R * .35, y: 0, z: hook * 3.4 / R }).setCcdEnabled(true).setCanSleep(false));
    const c = w.createCollider(RAPIER.ColliderDesc.ball(R).setMass(mass).setFriction(.12).setRestitution(.35).setCollisionGroups(grp(G_BALL, G_BALLFLOOR | G_PIN | G_WALL)).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), b); this.own.set(c.handle, 10); this.mass = mass; this.v0 = v;
  }
  step() {
    const b = this.ball, L = this.lane; this.n++;
    if (b) {
      const p = b.translation(), v = b.linvel(), o = b.angvel();
      if (!this.inGutter && p.y < R - .035 && p.z > -19) { this.inGutter = true; this.ev.push({ k: 'gutter', x: p.x, z: p.z }) }
      if (p.y < R + .012 && p.z > DECK) {
        const g = this.inGutter, sx = v.x + o.z * R, sz = v.z - o.x * R, s = Math.sqrt(sx * sx + sz * sz), t = (-p.z - L.oil) / 1.6, u = t < 0 ? 0 : t > 1 ? 1 : t; let mu = L.slick + (L.grip - L.slick) * u; if (g) mu = .05;
        if (s > 1e-4) { const j = Math.min(mu * 9.81 * DT, s * 2 / 7) * this.mass, ix = -sx / s * j, iz = -sz / s * j; b.applyImpulseAtPoint({ x: ix, y: 0, z: iz }, { x: p.x, y: p.y - R, z: p.z }, true) }
        if (L.tilt && !g) b.applyImpulse({ x: L.tilt * DT * this.mass, y: 0, z: 0 }, true);
        // old boards never let a ball stop on its way
        if (v.z > -2.2 && p.z > -17.6) b.applyImpulse({ x: 0, y: 0, z: -1.6 * DT * this.mass }, true);
      }
    }
    this.w.step(this.q);
    this.q.drainCollisionEvents((a, c, on) => {
      if (!on) return; const i = this.own.get(a), j = this.own.get(c); if (i == null && j == null) return; const B = k => k == null ? null : k === 10 ? this.ball : this.pins[k], A = B(i), C = B(j), va = A ? A.linvel() : Z, vc = C ? C.linvel() : Z, dx = va.x - vc.x, dy = va.y - vc.y, dz = va.z - vc.z, s = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const ballIn = i === 10 || j === 10, pinIn = (i != null && i < 10) + (j != null && j < 10); if (ballIn && pinIn && this.hitT < 0) { this.hitT = this.n; this.ev.push({ k: 'first', pin: i === 10 ? j : i }) }
      const at = (A || C).translation(); if (s > .35) this.ev.push({ k: ballIn && pinIn ? 'ball' : pinIn === 2 ? 'pin' : ballIn ? 'bump' : 'floor', s, x: at.x, z: at.z });
    });
  }
  drain() { const e = this.ev; this.ev = []; return e }
  up(i) { const b = this.pins[i]; if (!b) return false; const p = b.translation(), q = b.rotation(), uy = 1 - 2 * (q.x * q.x + q.z * q.z); return uy > .92 && p.y > -.03 && p.z > DECK }
  // settled? fixed step counts only, so that two devices stop on the same step
  get over() {
    const n = this.n; if (!this.ball) return false; const z = this.ball.translation().z; if (n > 240 * 12) return true;
    if (this.hitT < 0) { if (z > -19.6) return false; this.doneN = this.doneN || n + 150; return n >= this.doneN }
    if (n < this.hitT + 420) return false; if (n > this.hitT + 1080) return true; if (n % 12) return false;
    for (let i = 0; i < 10; i++) { const b = this.pins[i]; if (!b || b.isSleeping()) continue; const p = b.translation(), v = b.linvel(), o = b.angvel(); if (p.z < DECK || p.y < -.03) continue; if (v.x * v.x + v.y * v.y + v.z * v.z > .0025 || (this.up(i) && o.x * o.x + o.z * o.z > .02)) return false } return true;
  }
  // pins still standing, where they now stand
  left() { return this.pins.map((b, i) => { if (!this.up(i)) return null; const p = b.translation(); return { x: Math.round(p.x * 1e4) / 1e4, z: Math.round(p.z * 1e4) / 1e4 } }) }
  free() { this.q.free(); this.w.free() }
}
const Z = { x: 0, y: 0, z: 0 };
export const rack = only => PIN.map((p, i) => !only || only.includes(i + 1) ? { x: p.x, z: p.z } : null);
// run a throw to its end without drawing it (the computer's plans, tests)
export function simulate(pins, shot, lane, bumpers) { const t = new Throw(pins, lane, bumpers); t.release(shot); let zx = null; while (!t.over) { t.step(); if (zx == null && t.ball.translation().z < HEAD + .3) zx = t.ball.translation().x } const left = t.left(), v = t.ball.linvel(), r = { left, down: pins.filter(p => p).length - left.filter(p => p).length, x: zx, gutter: t.inGutter, n: t.n }; t.free(); return r }
