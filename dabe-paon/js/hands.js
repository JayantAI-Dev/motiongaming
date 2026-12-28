// What Billi's hands do: turning a safe dial and pouring sand on a scale. No pictures here.
import { cl } from './grid.js?v=2';
// how far past a deep click the dial may slide (numbers, 3.6 degrees each) before it is lost
const SLIP = 5.5;
export class Dial {
  // nums = how many numbers; decoys = false clicks per number
  constructor(nums, seed = 1, decoys = 0) {
    let r = seed; const R = () => (r = r * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) R(); this.nums = []; this.fake = []; let p = 0;
    for (let i = 0; i < nums; i++) { const d = i % 2 ? -1 : 1, q = (p + d * (24 + Math.floor(R() * 46)) + 200) % 100; this.nums.push(q); this.fake.push(Array.from({ length: decoys }, (_, k) => (p + d * (9 + k * 9 + Math.floor(R() * 5)) + 200) % 100)); p = q }
    this.pos = 0; this.i = 0; this.v = 0; this.armed = 0; this.back = 0; this.rest = 0; this.open = false; this.off = 0; this.first = true;
  }
  get dir() { return this.i % 2 ? -1 : 1 }
  // turn by d numbers in dt seconds; on(event, strength)
  turn(d, dt, on = () => { }) {
    if (this.open) return; this.v += (Math.abs(d) / dt - this.v) * Math.min(1, dt * 12); const n = this.nums[this.i], gap = p => ((p - n + 150) % 100) - 50;
    if (Math.abs(d) > 1e-4) { const steps = Math.ceil(Math.abs(d) / .25), s = d / steps; for (let k = 0; k < steps && !this.open; k++) {
      const a = this.pos, b = a + s; this.pos = (b + 100) % 100; if (Math.floor(a) !== Math.floor(b)) on('tick', cl(this.v / 60)); const g0 = gap(a), g1 = gap(b);
      if (Math.sign(s) === this.dir) { this.back = 0; this.off = 0; if (g0 * g1 <= 0 && Math.abs(g0) < 5 && g0 !== g1 && !this.armed) { if (this.v < 62) { this.armed = 1; this.rest = 0; on('click', 1) } else on('blur') } else for (const f of this.fake[this.i]) { const h0 = ((a - f + 150) % 100) - 50, h1 = ((b - f + 150) % 100) - 50; if (h0 * h1 <= 0 && Math.abs(h0) < 5 && h0 !== h1 && this.v < 62) on('false') } if (this.armed && Math.abs(gap(this.pos)) > SLIP) { this.armed = 0; on('past') } }
      else if (this.armed) { this.back += Math.abs(s); if (this.back > 1.6) this.lock(on) } else { this.off += Math.abs(s); if (this.off > 7) { this.off = -1e9; on('wrong') } } } this.rest = Math.max(0, this.rest - dt * .5) }
    if (this.armed && this.v < 5) { this.rest += dt; if (this.rest > .8) this.lock(on) }
  }
  lock(on) { this.armed = 0; this.back = 0; this.off = 0; this.rest = 0; this.i++; if (this.i >= this.nums.length) { this.open = true; on('open') } else on('set', this.i) }
}
export class Pour {
  constructor(w = .5, shaky = 0) { this.w = w; this.a = 0; this.air = []; this.shaky = shaky; this.t = 0; this.hold = 0; this.done = false; this.needle = -1; this.nv = 0; this.flow = 0; this.over = false }
  // tilt -1..1: right pours in, left shakes some out
  step(tilt, dt, on = () => { }) {
    if (this.done) return; this.t += dt; const f = tilt > .18 ? Math.min(1, (tilt - .18) / .7) ** 1.4 * .20 : tilt < -.3 ? -.10 * Math.min(1, (-tilt - .3) / .5) : 0; this.flow = f; this.air.push([this.t + .32, f * dt]); while (this.air.length && this.air[0][0] <= this.t) this.a = Math.max(0, this.a + this.air.shift()[1]);
    const want = cl((this.a - this.w) / .3, -1, 1) + (this.shaky ? Math.sin(this.t * 2.3) * .10 + Math.sin(this.t * 5.1) * .04 : 0); this.nv += ((want - this.needle) * 60 - this.nv * 9) * dt; this.needle += this.nv * dt;
    if (this.a > this.w + .17 && !this.over) { this.over = true; on('heavy') } if (this.a < this.w + .08) this.over = false;
    if (Math.abs(this.a - this.w) < .036 && Math.abs(f) < .004) { this.hold += dt; if (this.hold > .9) { this.done = true; on('even') } } else this.hold = Math.max(0, this.hold - dt * 2);
  }
}
