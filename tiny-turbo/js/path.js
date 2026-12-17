// The racing line of a track: a closed centripetal Catmull-Rom curve through the level's points,
// sampled every DS units, relaxed so no bend is tighter than a little RC car can take, with
// the height profile of its ramps. Plain numbers only (no three.js), so it can be checked in node.
export const DS = 0.5;

function catmull(P, n) {
  // centripetal Catmull-Rom through closed control points, n steps per segment
  const out = [], N = P.length;
  for (let i = 0; i < N; i++) {
    const p0 = P[(i - 1 + N) % N], p1 = P[i], p2 = P[(i + 1) % N], p3 = P[(i + 2) % N];
    const tj = (a, b) => Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.5) || 1e-4;
    const t0 = 0, t1 = t0 + tj(p0, p1), t2 = t1 + tj(p1, p2), t3 = t2 + tj(p2, p3);
    for (let k = 0; k < n; k++) {
      const t = t1 + (t2 - t1) * k / n;
      const L = (a, b, ta, tb) => [0, 1].map(j => ((tb - t) * a[j] + (t - ta) * b[j]) / (tb - ta));
      const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
      const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
      out.push(L(B1, B2, t1, t2));
    }
  }
  return out;
}
function resample(poly, ds) {
  const N = poly.length, cum = [0];
  for (let i = 1; i <= N; i++) { const a = poly[i - 1], b = poly[i % N]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])) }
  const L = cum[N], n = Math.round(L / ds), out = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const s = k * L / n; while (cum[j + 1] < s) j++;
    const a = poly[j], b = poly[(j + 1) % N], f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}
// radius of the circle through three points
function radius(a, b, c) {
  const ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ca = Math.hypot(a[0] - c[0], a[1] - c[1]);
  const cr = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  return cr < 1e-9 ? 1e9 : ab * bc * ca / (2 * cr);
}

export function makePath(def, rMin = 4.2) {
  let pts = resample(catmull(def.pts, 24), DS);
  // relax: pull any too-tight stretch toward its neighbours until every bend is at least rMin
  const span = Math.round(2.5 / DS);
  for (let it = 0; it < 400; it++) {
    let worst = 1e9; const N = pts.length, nx = pts.map(p => p.slice());
    for (let i = 0; i < N; i++) {
      const a = pts[(i - span + N) % N], b = pts[i], c = pts[(i + span) % N], r = radius(a, b, c);
      worst = Math.min(worst, r);
      if (r < rMin * 1.06) { const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]; nx[i] = [b[0] + (m[0] - b[0]) * 0.18, b[1] + (m[1] - b[1]) * 0.18] }
    }
    pts = nx; if (worst >= rMin) break;
    if (it % 10 === 9) pts = resample(pts, DS);
  }
  // a few passes of gentle smoothing take out small kinks the relax leaves behind
  for (let it = 0; it < 12; it++) { const M = pts.length; pts = pts.map((p, i) => { const a = pts[(i - 2 + M) % M], b = pts[(i - 1 + M) % M], c = pts[(i + 1) % M], d = pts[(i + 2) % M]; return [(a[0] + b[0] * 2 + p[0] * 2 + c[0] * 2 + d[0]) / 8, (a[1] + b[1] * 2 + p[1] * 2 + c[1] * 2 + d[1]) / 8] }) }
  pts = resample(pts, DS);
  const N = pts.length, L = N * DS;
  const tx = new Float32Array(N), tz = new Float32Array(N), curv = new Float32Array(N), h = new Float32Array(N), slope = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = pts[(i - 1 + N) % N], c = pts[(i + 1) % N], d = Math.hypot(c[0] - a[0], c[1] - a[1]);
    tx[i] = (c[0] - a[0]) / d; tz[i] = (c[1] - a[1]) / d;
  }
  for (let i = 0; i < N; i++) {
    // signed turning per unit (positive = turning left when looking along +t, in x/z with y up)
    const j = (i + 2) % N, k = (i - 2 + N) % N;
    const cr = tx[k] * tz[j] - tz[k] * tx[j];
    curv[i] = Math.asin(Math.max(-1, Math.min(1, cr))) / (4 * DS);
  }
  // ramps: rise linearly to h over len, then end in a drop (the car flies off)
  for (const r of def.ramps || []) {
    const s0 = r.f * L;
    for (let k = 0; k * DS <= r.len; k++) { const i = Math.round(s0 / DS + k) % N; h[i] = Math.max(h[i], r.h * (k * DS) / r.len) }
  }
  for (let i = 0; i < N; i++) slope[i] = (h[(i + 1) % N] - h[i]) / DS;
  const X = new Float32Array(N), Z = new Float32Array(N); pts.forEach((p, i) => { X[i] = p[0]; Z[i] = p[1] });
  return {
    N, L, X, Z, tx, tz, curv, h, slope,
    // nearest sample to (x,z), searching around hint (or everywhere when hint < 0)
    nearest(x, z, hint = -1) {
      let best = 1e18, bi = 0;
      if (hint < 0) { for (let i = 0; i < N; i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < best) { best = d; bi = i } } return bi }
      for (let o = -28; o <= 28; o++) { const i = (hint + o + N) % N, d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < best) { best = d; bi = i } }
      return bi;
    },
    // signed lateral offset of (x,z) from sample i (positive = left of the direction of travel)
    lat(x, z, i) { return (x - X[i]) * -tz[i] + (z - Z[i]) * tx[i] },
    // point at distance s along, offset l to the left
    at(s, l = 0) {
      const f = ((s % L) + L) % L / DS, i = Math.floor(f) % N, j = (i + 1) % N, u = f - Math.floor(f);
      const x = X[i] + (X[j] - X[i]) * u, z = Z[i] + (Z[j] - Z[i]) * u, ttx = tx[i] + (tx[j] - tx[i]) * u, ttz = tz[i] + (tz[j] - tz[i]) * u, n = Math.hypot(ttx, ttz) || 1;
      return { x: x - ttz / n * l, z: z + ttx / n * l, tx: ttx / n, tz: ttz / n, h: h[i] + (h[j] - h[i]) * u, i };
    },
    idx: s => Math.round((((s % L) + L) % L) / DS) % N,
    // smallest distance between parts of the track that are far apart along it (to keep tracks from overlapping)
    minGap() {
      let m = 1e9, at = null; const skip = Math.round(14 / DS);
      for (let i = 0; i < N; i += 2) for (let j = i + skip; j < N - (i < skip ? skip - i : 0); j += 2) {
        const d = Math.hypot(X[i] - X[j], Z[i] - Z[j]); if (d < m) { m = d; at = [i, j] }
      }
      return { m, at };
    },
    minRadius() { let m = 1e9; for (let i = 0; i < N; i++) m = Math.min(m, Math.abs(curv[i]) > 1e-6 ? 1 / Math.abs(curv[i]) : 1e9); return m },
  };
}
