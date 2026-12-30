// The cameras: behind the bowler, chasing the ball, low by the pins, and back on the bowler's face.
import * as THREE from 'three';
import { Gfx, isTouch } from './gfx.js?v=1';
import { World } from './world.js?v=1';
export { isTouch };
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), V = (x, y, z) => new THREE.Vector3(x, y, z);
const TL = new THREE.Vector3();
export class View {
  constructor(canvas) { const Q = new URLSearchParams(location.search), q = Q.get('q') != null ? +Q.get('q') : isTouch ? 1 : 2; this.g = new Gfx(canvas, q); this.world = new World(this.g); this.cam = this.g.cam; this.scene = this.g.scene; this.mode = 'home'; this.p = V(0, 2.3, 6.4); this.l = V(0, .8, -9); this.fov = 50; this.k = 0; this.shake = 0; this.t = 0; this.wp = V(0, 0, 0); this.wl = V(0, 0, 0); this.side = 1; addEventListener('resize', () => this.g.size()) }
  get tall() { return innerWidth / innerHeight < .8 }
  set(mode, cut) { if (this.mode !== mode) { this.mode = mode; this.mt = 0; this.k = 0 } if (cut) this.cut = true }
  update(dt, o) {
    this.t += dt; this.mt = (this.mt || 0) + dt; const m = this.mode, T = this.tall, p = this.wp, l = this.wl, b = o.ball, x = o.x || 0; let f = T ? 58 : 42, k = 5;
    if (m === 'home') { const a = this.t * .10; p.set(Math.sin(a) * (T ? .8 : 1.7), 1.75 + Math.sin(a * .7) * .18, 5.6); l.set(T ? 0 : -.5, 1.05, -7); f = T ? 62 : 50; k = 2 }
    if (m === 'aim') { p.set(x * .55 + (T ? .06 : .12), T ? 2.42 : 2.28, T ? 6.9 : 6.7); l.set(x * .2, T ? .55 : .62, -9); f = T ? 47 : 36; k = 4 }
    if (m === 'swing') { p.set(x * .55 + (T ? .06 : .12), T ? 2.30 : 2.15, 6.3 + Math.min(0, (o.z ?? 3) - 3) * .75); l.set(x * .2, .5, -10); f = T ? 48 : 38; k = 5 }
    if (m === 'ball') { const z = Math.max(b.z + (T ? 3.1 : 2.7), -14.75), n = cl((-b.z - 9) / 7, 0, 1); p.set(b.x * .55 + .16 * n * this.side, .98 - .12 * n, z); l.set(b.x * .35 * (1 - n), .30 - .10 * n, Math.min(b.z - 6, -12 - 6.6 * n)); f = (T ? 60 : 46) - n * (T ? 14 : 12); k = 3 + Math.min(9, this.mt * 8) }
    if (m === 'pins') { p.set(.34 * this.side, .92, -14.9 - Math.min(1, this.mt * .16) * .7); l.set(0, .17, -18.6); f = T ? 45 : 33; k = 6 }
    if (m === 'react') { const a = this.side * .55; p.set(o.fx + Math.sin(a) * 2.5, 1.32, o.fz - Math.cos(a) * 2.5 + Math.min(1, this.mt * .3) * .25); l.set(o.fx + (T ? 0 : -.42 * this.side), T ? 1.0 : 1.12, o.fz); f = T ? 52 : 40; k = 7 }
    if (m === 'talk') { p.set(T ? .1 : .62, 1.34, .45); l.set(T ? 0 : .66, T ? .93 : 1.12, 3); f = T ? 46 : 42; k = 4 }
    const c = this.cam; if (this.cut) { this.p.copy(p); this.l.copy(l); this.fov = f; this.cut = false } else { const e = 1 - Math.exp(-k * dt); this.p.lerp(p, e); this.l.lerp(l, e); this.fov += (f - this.fov) * (1 - Math.exp(-4 * dt)) } this.shake = Math.max(0, this.shake - dt * 2.6); const s = this.shake * this.shake * .022; // step round the bowler, never through them
    const near = m === 'ball' || m === 'pins' ? Math.exp(-(((this.p.z - o.fz) / 1.15) ** 2)) : 0, by = Math.max(0, o.fx + 1.05 - this.p.x) * near;
    c.position.set(this.p.x + by + Math.sin(this.t * 71) * s, this.p.y + Math.sin(this.t * 83 + 1) * s, this.p.z); c.fov = this.fov; c.updateProjectionMatrix(); TL.copy(this.l); TL.x += by * .35; c.lookAt(TL); c.updateMatrixWorld();
  }
}
