// The railway itself: where the track runs, how it climbs and bends, the shape of the ground beside it, and the plants. No pictures here.
export const cl = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
export const VMAX = 22, SIDE = 1.55;   // top speed in m/s, and the push to the side (m/s²) that a bend is built for
export class Line {
  constructor(buf) {
    const n = new DataView(buf).getUint32(0, true), h = this.H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n; this.n = h.n; this.ds = h.ds; this.s0 = h.s0; this.s1 = h.s0 + (h.n - 1) * h.ds; this.T = new Float32Array(buf.slice(o, o += h.n * 24)); this.off = h.off; this.G = new Int16Array(buf.slice(o, o += h.n * 36)); this.plants = new Uint16Array(buf.slice(o, o += h.plants * 8)); this.plantY = new Uint16Array(buf.slice(o, o += h.plants * 2));
    this.sta = h.sta; this.bridges = h.bridges.map(([c, w, d, kind]) => ({ a: c - w, b: c + w, c, d, kind })); this.tunnels = h.tunnels.map(([a, b]) => ({ a, b })); this.side = h.side; this.cloud = h.cloud; this.bends();
  }
  val(k, s) { const u = cl((s - this.s0) / this.ds, 0, this.n - 1.001), i = u | 0, f = u - i, T = this.T; return T[i * 6 + k] * (1 - f) + T[i * 6 + 6 + k] * f }
  // a point d metres to the right of the track and y above the rails
  at(s, d = 0, y = 0, o = {}) { const h = this.val(3, s); o.x = this.val(0, s) + Math.cos(h) * d; o.y = this.val(1, s) + y; o.z = this.val(2, s) + Math.sin(h) * d; o.h = h; return o }
  head(s) { return this.val(3, s) } y(s) { return this.val(1, s) } bend(s) { return this.val(4, s) } grade(s) { return this.val(5, s) }
  // height of the ground beside the track, measured from the rails
  ground(s, d) { const u = cl((s - this.s0) / this.ds, 0, this.n - 1.001), i = u | 0, f = u - i, a = Math.abs(d), O = this.off; let k = 0; while (k < 7 && O[k + 1] < a) k++; const t = cl((a - O[k]) / (O[k + 1] - O[k]), 0, 1), c = d > 0 ? 9 + k : 8 - k, e = d > 0 ? 1 : -1, g = (i, c) => this.G[i * 18 + c] / 100; return (g(i, c) * (1 - t) + g(i, c + e) * t) * (1 - f) + (g(i + 1, c) * (1 - t) + g(i + 1, c + e) * t) * f }
  // the bends, each with the speed on its board
  bends() { const V = this.V = new Float32Array(this.n); for (let i = 0; i < this.n; i++) V[i] = Math.min(VMAX, Math.sqrt(SIDE / Math.max(1e-5, Math.abs(this.T[i * 6 + 4])))); const L = this.boards = []; let q = null; for (let i = 0; i < this.n; i++) { const s = this.s0 + i * this.ds; if (V[i] < 19) { if (!q) q = { a: s, v: 99, k: this.T[i * 6 + 4] }; q.v = Math.min(q.v, V[i]); q.b = s } else if (q) { q.kmh = Math.floor(q.v * 3.6 / 5) * 5; q.dir = Math.sign(q.k); L.push(q); q = null } } }
  vlim(s) { const u = cl((s - this.s0) / this.ds, 0, this.n - 1.001), i = u | 0; return Math.min(this.V[i], this.V[i + 1]) }
  inTunnel(s, m = 0) { return this.tunnels.find(t => s > t.a - m && s < t.b + m) } onBridge(s, m = 0) { return this.bridges.find(t => s > t.a - m && s < t.b + m) }
}
