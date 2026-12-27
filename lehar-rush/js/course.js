// The line of the course and the ground around it: a loop through the points, shores at the given distances, sea floor, hills.
import * as THREE from 'three';
import { rng } from './geo.js?v=1';
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }, cl = (v, a, b) => Math.max(a, Math.min(b, v));
const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296 };
export const noise = (x, y) => { const a = Math.floor(x), b = Math.floor(y); x -= a; y -= b; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); return (h2(a, b) * (1 - x) + h2(a + 1, b) * x) * (1 - y) + (h2(a, b + 1) * (1 - x) + h2(a + 1, b + 1) * x) * y };
export const fbm = (x, y, o = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); t += a; a *= .5; x = x * 2.03 + 17; y = y * 2.03 + 5 } return s / t };
export const WMAX = 25;
export class Course {
  constructor(P) {
    this.P = P; const c = new THREE.CatmullRomCurve3(P.pts.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal'), n = P.pts.length, L = c.getLength(), N = this.N = Math.round(L / 2); c.arcLengthDivisions = 1500; c.updateArcLengths(); this.len = c.getLength(); this.ds = this.len / N;
    this.x = new Float32Array(N); this.z = new Float32Array(N); this.h = new Float32Array(N); this.k = new Float32Array(N); this.mL = new Float32Array(N); this.mR = new Float32Array(N); const v = new THREE.Vector3(), f = new THREE.Vector3();
    for (let i = 0; i < N; i++) { const t = c.getUtoTmapping(i / N); c.getPoint(t, v); c.getTangent(t, f); this.x[i] = v.x; this.z[i] = v.z; this.h[i] = Math.atan2(f.x, f.z); const u = t * n, a = Math.floor(u) % n, b = (a + 1) % n, k = ss(0, 1, u - Math.floor(u)); this.mL[i] = P.pts[a][2] * (1 - k) + P.pts[b][2] * k; this.mR[i] = P.pts[a][3] * (1 - k) + P.pts[b][3] * k }
    const wr = a => Math.atan2(Math.sin(a), Math.cos(a)); for (let i = 0; i < N; i++) this.k[i] = wr(this.h[(i + 4) % N] - this.h[(i + N - 4) % N]) / (8 * this.ds);
    this.bL = new Float32Array(N); this.bR = new Float32Array(N); for (let i = 0; i < N; i++) { this.bL[i] = Math.min(WMAX, this.mL[i] - 7); this.bR[i] = Math.min(WMAX, this.mR[i] - 7) } for (const q of P.arch || []) for (let i = 0; i < N; i++) { const d = Math.abs(this.wrapD(i * this.ds - q * this.len)); const w = 9.5 + ss(8, 34, d) * 16; this.bL[i] = Math.min(this.bL[i], w); this.bR[i] = Math.min(this.bR[i], w) }
  }
  wrapD(d) { const L = this.len; return d - L * Math.round(d / L) }
  mod(s) { return (s % this.len + this.len) % this.len }
  // value of an array at s
  val(A, s) { const u = this.mod(s) / this.ds, i = Math.floor(u) % this.N, k = u - Math.floor(u); return A[i] * (1 - k) + A[(i + 1) % this.N] * k }
  head(s) { const u = this.mod(s) / this.ds, i = Math.floor(u) % this.N, k = u - Math.floor(u), a = this.h[i], b = this.h[(i + 1) % this.N]; return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k }
  // d > 0 is to the right of the way you are going
  at(s, d = 0) { const h = this.head(s); return [this.val(this.x, s) - Math.cos(h) * d, this.val(this.z, s) + Math.sin(h) * d] }
  near(x, z, hint) { let b = 1e9, j = 0; const N = this.N; if (hint == null) { for (let i = 0; i < N; i += 2) { const q = (x - this.x[i]) ** 2 + (z - this.z[i]) ** 2; if (q < b) { b = q; j = i } } hint = j * this.ds } const c = Math.round(this.mod(hint) / this.ds); b = 1e9; for (let o = -12; o <= 12; o++) { const i = (c + o + N) % N, q = (x - this.x[i]) ** 2 + (z - this.z[i]) ** 2; if (q < b) { b = q; j = i } } const h = this.h[j], dx = x - this.x[j], dz = z - this.z[j]; return { s: this.mod(j * this.ds + dx * Math.sin(h) + dz * Math.cos(h)), d: -dx * Math.cos(h) + dz * Math.sin(h) } }
  // a height map of the whole place
  ground() {
    const P = this.P, S = 1200, G = 300, c = S / G, H = this.H = new Float32Array((G + 1) * (G + 1)), pts = []; let mx = 0, mz = 0; for (let i = 0; i < this.N; i++) { mx += this.x[i]; mz += this.z[i] } this.cx = mx / this.N; this.cz = mz / this.N; this.S = S; this.G = G; for (let i = 0; i < this.N; i += 4) pts.push([this.x[i], this.z[i], this.mL[i], this.mR[i], -Math.cos(this.h[i]), Math.sin(this.h[i]), i * this.ds / this.len]);
    const inReef = u => { let r = 0; for (const [a, b] of P.reef || []) r = Math.max(r, ss(a - .012, a + .01, u) * ss(b + .012, b - .01, u)); return r };
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) {
      const x = this.cx + (i / G - .5) * S, z = this.cz + (j / G - .5) * S; let sd = 1e9, nd = 1e9, nu = 0, side = 0; for (const p of pts) { const dx = x - p[0], dz = z - p[1], q = Math.hypot(dx, dz), t = dx * p[4] + dz * p[5]; const m = q < 1 ? Math.min(p[2], p[3]) : p[2] + (p[3] - p[2]) * ss(-.35, .35, t / q); if (q - m < sd) sd = q - m; if (q < nd) { nd = q; nu = p[6]; side = t } }
      const e = Math.hypot(x - this.cx, z - this.cz); sd += (fbm(x / 38 + 9, z / 38, 3) - .5) * Math.min(18, Math.max(4, sd * .5 + 8)); if (sd > 0) sd *= ss(590, 500, e); let y;
      if (sd < 0) { const rf = inReef(nu) * ss(40, 20, nd); let D = 7.5 + 4 * ss(30, 160, -sd); D = D + (2.5 + 1.1 * (fbm(x / 14, z / 14, 3) - .5) * 2 - D) * rf; y = -D * (1 - Math.exp(sd / 13)) - .02 + (fbm(x / 9, z / 9, 2) - .5) * .7 * ss(0, -8, sd) }
      else { const inn = side > 0 && this.inside(x, z), hh = inn ? P.inner : P.hill; y = .16 * Math.min(sd, 9) + hh * ss(7, inn ? 60 : 110, sd) * (.45 + 1.0 * fbm(x / 70 + 3, z / 70, 4)) + (fbm(x / 13, z / 13, 3) - .5) * 5 * ss(8, 40, sd); y *= ss(600, 520, e) }
      H[j * (G + 1) + i] = e > 590 ? Math.min(y, -11) : y;
    }
    const n = 300, d = new Uint16Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = this.cx + ((i + .5) / n - .5) * S, z = this.cz + ((j + .5) / n - .5) * S; d[j * n + i] = THREE.DataUtils.toHalfFloat(this.y(x, z)) } const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.bed = { tex: t, x: this.cx, z: this.cz, S }; return this;
  }
  inside(x, z) { let c = false; const n = this.N; for (let i = 0, j = n - 4; i < n; j = i, i += 4) if ((this.z[i] > z) !== (this.z[j] > z) && x < (this.x[j] - this.x[i]) * (z - this.z[i]) / (this.z[j] - this.z[i]) + this.x[i]) c = !c; return c }
  y(x, z) { const G = this.G, u = cl(((x - this.cx) / this.S + .5) * G, 0, G - .001), v = cl(((z - this.cz) / this.S + .5) * G, 0, G - .001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, w = G + 1, H = this.H; return (H[j * w + i] * (1 - a) + H[j * w + i + 1] * a) * (1 - b) + (H[(j + 1) * w + i] * (1 - a) + H[(j + 1) * w + i + 1] * a) * b }
  up(x, z) { const e = 3; return [this.y(x - e, z) - this.y(x + e, z), 2 * e, this.y(x, z - e) - this.y(x, z + e)] }
  calm(x, z) { return ss(.1, -3.4, this.y(x, z)) }
}
