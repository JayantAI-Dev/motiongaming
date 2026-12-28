// The road itself: where it runs, how it climbs and bends, the shape of the ground beside it, and the plants. No pictures here.
// d is metres to the right of the middle. Traffic keeps left, as in India, so your side is d < 0.
export const cl = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
export const HALF = 5.2, EDGE = 7.25, LANE = 2.6;   // half the tarmac, where the parapets stand, the middle of a lane
export class Line {
  // back = ride it from the far end
  constructor(buf, back = false) {
    const n = new DataView(buf).getUint32(0, true), h = this.H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n; this.n = h.n; this.ds = h.ds; this.s0 = h.s0; this.s1 = h.s0 + (h.n - 1) * h.ds; this.T = new Float32Array(buf.slice(o, o += h.n * 24)); this.off = h.off; this.G = new Int16Array(buf.slice(o, o += h.n * 36)); this.plants = new Uint16Array(buf.slice(o, o += h.plants * 8)); this.plantY = new Uint16Array(buf.slice(o, o += h.plants * 2));
    this.side = h.side; this.cloud = h.cloud; this.floor = h.floor; let F = x => x; this.back = back;
    if (back) { const S = this.s0 + this.s1, T = new Float32Array(this.T.length), G = new Int16Array(this.G.length); for (let i = 0; i < this.n; i++) { const j = this.n - 1 - i; for (let k = 0; k < 6; k++) T[i * 6 + k] = this.T[j * 6 + k] * (k > 3 ? -1 : 1) + (k === 3 ? Math.PI : 0); for (let k = 0; k < 18; k++) G[i * 18 + k] = this.G[j * 18 + 17 - k] } this.T = T; this.G = G; this.side = -h.side; F = x => S - x }
    const up = (a, b) => a - b; this.sta = h.sta.map(F).sort(up); this.humps = h.humps.map(F).sort(up); this.bridges = h.bridges.map(([c, w, d]) => ({ a: F(c) - w, b: F(c) + w, c: F(c), d })).sort((a, b) => a.c - b.c); this.bends(); this.walls();
  }
  val(k, s) { const u = cl((s - this.s0) / this.ds, 0, this.n - 1.001), i = u | 0, f = u - i, T = this.T; return T[i * 6 + k] * (1 - f) + T[i * 6 + 6 + k] * f }
  // height and slope follow a smooth curve through the points, so a wheel feels no corners
  y(s) { const u = cl((s - this.s0) / this.ds, 0, this.n - 1.001), i = u | 0, f = u - i, T = this.T, a = T[i * 6 + 1], b = T[i * 6 + 7], m = T[i * 6 + 5] * this.ds, n = T[i * 6 + 11] * this.ds, f2 = f * f, f3 = f2 * f; return a * (2 * f3 - 3 * f2 + 1) + m * (f3 - 2 * f2 + f) + b * (3 * f2 - 2 * f3) + n * (f3 - f2) }
  at(s, d = 0, y = 0, o = {}) { const h = this.val(3, s); o.x = this.val(0, s) + Math.cos(h) * d; o.y = this.y(s) + y; o.z = this.val(2, s) + Math.sin(h) * d; o.h = h; return o }
  head(s) { return this.val(3, s) } bend(s) { return this.val(4, s) } grade(s) { return this.val(5, s) }
  // height of the ground beside the road, measured from the tarmac
  ground(s, d) { const a = Math.abs(d); if (a < HALF) return 0; const u = cl((s - this.s0) / this.ds, 0, this.n - 1.001), i = u | 0, f = u - i, O = this.off; if (a < O[0]) { const e = (a - HALF) / (O[0] - HALF); return this.ground(s, Math.sign(d) * O[0]) * e } let k = 0; while (k < 7 && O[k + 1] < a) k++; const t = cl((a - O[k]) / (O[k + 1] - O[k]), 0, 1), c = d > 0 ? 9 + k : 8 - k, e = d > 0 ? 1 : -1, g = (i, c) => this.G[i * 18 + c] / 100; return (g(i, c) * (1 - t) + g(i, c + e) * t) * (1 - f) + (g(i + 1, c) * (1 - t) + g(i + 1, c + e) * t) * f }
  // the bends, for the arrow boards and for riders who look ahead
  bends() { const L = this.boards = []; let q = null; for (let i = 0; i < this.n; i++) { const s = this.s0 + i * this.ds, k = this.T[i * 6 + 4]; if (Math.abs(k) > 1 / 210) { if (!q || Math.sign(q.k) !== Math.sign(k)) { if (q) L.push(q); q = { a: s, k } } if (Math.abs(k) > Math.abs(q.k)) q.k = k; q.b = s } else if (q) { L.push(q); q = null } } if (q) L.push(q); this.boards = L.filter(b => b.b - b.a > 24) }
  // where the land drops away there is a low parapet: W[i] bit 1 = left, bit 2 = right
  walls() { const W = this.W = new Uint8Array(this.n), gap = s => this.sta.some(a => Math.abs(a - s) < 95); for (let i = 0; i < this.n; i++) { const s = this.s0 + i * this.ds; if (gap(s)) continue; const br = this.onBridge(s, 6); for (const [d, b] of [[-1, 1], [1, 2]]) if (br || Math.min(this.ground(s, d * 13.5), this.ground(s, d * 17) + 2) < -2.6) W[i] |= b } for (const b of [1, 2]) { let r = 0; for (let i = 0; i <= this.n; i++) { if (i < this.n && W[i] & b) r++; else { if (r && r < 6) for (let j = i - r; j < i; j++) W[j] &= ~b; r = 0 } } } }
  wall(s, d) { const i = cl(Math.round((s - this.s0) / this.ds), 0, this.n - 1); return !!(this.W[i] & (d < 0 ? 1 : 2)) }
  onBridge(s, m = 0) { return this.bridges.find(t => s > t.a - m && s < t.b + m) }
}
