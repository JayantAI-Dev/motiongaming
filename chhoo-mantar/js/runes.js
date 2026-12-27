// The six runes and how a drawn line is read. A line is a list of [x, y] points, y up, any size.
// Every rune is one stroke and may be drawn from either end; wave and zigzag may also be mirrored.
const seg = (...p) => p, TAU = Math.PI * 2, range = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
export const SHAPE = {
  fire: seg([-.68, -.72], [0, .78], [.68, -.72]),
  water: range(40, t => [-.95 + 1.9 * t, .46 * Math.sin(t * TAU)]),
  ice: seg([0, .92], [0, -.92]),
  bolt: seg([-.68, .70], [.68, .70], [-.68, -.70], [.68, -.70]),
  stone: range(48, t => [-.78 * Math.sin(t * TAU), .78 * Math.cos(t * TAU)]),
  vine: range(40, t => { const a = Math.PI * (1 + t); return [.72 * Math.cos(a), .55 + 1.25 * Math.sin(a)] }),
};
const N = 48, len = p => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l };
export function resample(p, n = N) {
  const L = len(p), step = L / (n - 1), out = [p[0].slice()]; if (!L) return Array.from({ length: n }, () => p[0].slice()); let d = 0, a = p[0];
  for (let i = 1; i < p.length; i++) { let b = p[i], s = Math.hypot(b[0] - a[0], b[1] - a[1]); while (d + s >= step && out.length < n) { const u = (step - d) / s, q = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; out.push(q); a = q; s = Math.hypot(b[0] - a[0], b[1] - a[1]); d = 0 } d += s; a = b }
  while (out.length < n) out.push(p[p.length - 1].slice()); return out;
}
export function box(p) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) } return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 } }
// centre it and make it one unit big, keeping its proportions
function norm(p) { const b = box(p), s = Math.max(b.w, b.h) || 1; let cx = 0, cy = 0; for (const q of p) { cx += q[0] / p.length; cy += q[1] / p.length } return p.map(q => [(q[0] - cx) / s, (q[1] - cy) / s]) }
const flip = p => p.map(([x, y]) => [-x, y]), back = p => [...p].reverse(), turn = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return p.map(([x, y]) => [x * c - y * s, x * s + y * c]) };
const dist = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]); return d / a.length };
const BANK = []; for (const el of Object.keys(SHAPE)) {
  if (el === 'ice') continue; const base = resample(SHAPE[el]), v = []; if (el === 'stone') { for (let k = 0; k < 8; k++) v.push(turn(base, k * TAU / 8)); v.push(...v.map(back)) } else { v.push(base, back(base)); if (el === 'water' || el === 'bolt') v.push(flip(base), back(flip(base))) }
  // people draw them squat or tall
  for (const s of v) for (const k of [.72, 1, 1.35]) BANK.push([el, norm(s.map(([x, y]) => [x, y * k])), k === 1 ? 0 : .012]);
}
// how much of the box the line fills in height, how far apart its ends are, how much it turns in all
function facts(p) { const b = box(p), L = len(p), ends = Math.hypot(p[0][0] - p[N - 1][0], p[0][1] - p[N - 1][1]); let tw = 0; for (let i = 6; i < N - 3; i += 3) { const a = Math.atan2(p[i - 3][1] - p[i - 6][1], p[i - 3][0] - p[i - 6][0]), c = Math.atan2(p[i][1] - p[i - 3][1], p[i][0] - p[i - 3][0]); let d = c - a; d = Math.atan2(Math.sin(d), Math.cos(d)); tw += d } return { b, L, ends, straight: ends / (L || 1), gap: ends / (Math.max(b.w, b.h) || 1), tw } }
// drop the little hooks a hand makes when it starts and stops
function trim(p) { const q = resample(p, 72), c = 3; return q.slice(c, 72 - c) }
export function read(line) {      // -> {el, q 0..1 neatness, d} ; el '' when it is no rune
  if (line.length < 3) return { el: '', q: 0 }; const p = resample(trim(line)), f = facts(p); const thin = slim(p); if (f.straight > .90 || (f.straight > .74 && thin.up > .82 && (thin.k < .16 || f.b.h > 2.3 * f.b.w))) { const a = Math.abs(Math.atan2(p[N - 1][0] - p[0][0], p[N - 1][1] - p[0][1])), tilt = Math.min(a, Math.PI - a); return tilt < .66 ? { el: 'ice', q: cl(1.18 - tilt * 1.4 - (1 - f.straight) * 3), d: .05 } : { el: '', q: 0, why: 'line' } }
  const n = norm(p), best = {}; for (const [el, t, pen] of BANK) for (const a of [-.24, -.12, 0, .12, .24]) { const d = dist(n, a ? turn(t, a) : t) + pen + Math.abs(a) * .05; if (!(best[el] <= d)) best[el] = d }
  // a round needs its ends to meet, a hanging vine and a flame need them apart
  if (f.L > 5.2 * Math.max(f.b.w, f.b.h)) return { el: '', q: 0, why: 'scribble' }; if (f.gap > .72) best.stone += .08; if (f.gap < .58) best.vine += .06; if (f.gap < .30) { best.vine += .10; best.fire += .10; best.water += .08; best.bolt += .06 } if (Math.abs(f.tw) > 4.4) best.stone -= .03;
  const s = Object.entries(best).sort((a, b) => a[1] - b[1]), [el, d] = s[0], next = s[1][1]; if (d > .235 || (d > .15 && next - d < .010)) return { el: '', q: 0, d }; return { el, q: cl(((el === 'bolt' ? .205 : .178) - d) / .128), d, next: s[1][0] };
}
// a line's own length and breadth, and how upright it stands
function slim(p) { let mx = 0, my = 0, a = 0, b = 0, c = 0; for (const q of p) { mx += q[0] / N; my += q[1] / N } for (const q of p) { const x = q[0] - mx, y = q[1] - my; a += x * x; b += x * y; c += y * y } const m = (a + c) / 2, k = Math.hypot((a - c) / 2, b), t = .5 * Math.atan2(2 * b, a - c); return { k: Math.sqrt(Math.max(0, m - k) / (m + k || 1)), up: Math.abs(Math.sin(t)) } }
const cl = v => Math.max(0, Math.min(1, v));
// the ideal rune laid over a drawn line, point for point, so that the scribble can settle into the real thing
export function ideal(el, line) {
  const p = resample(line), b = box(p), s = Math.max(b.w, b.h) / 1.7, V = [resample(SHAPE[el])]; V.push(back(V[0])); if (el === 'water' || el === 'bolt') V.push(flip(V[0]), back(flip(V[0]))); if (el === 'stone') for (let k = 1; k < 12; k++) V.push(turn(V[0], k * TAU / 12), back(turn(V[0], k * TAU / 12)));
  const n = norm(p); let m = V[0], d0 = 1e9; for (const v of V) { const d = dist(n, norm(v)); if (d < d0) { d0 = d; m = v } } return m.map(([x, y]) => [b.cx + x * s, b.cy + y * s]);
}
export const path = (el, S = 40, o = 50) => 'M' + (SHAPE[el].length < 5 ? SHAPE[el] : resample(SHAPE[el], 26)).map(([x, y]) => (o + x * S).toFixed(1) + ' ' + (o - y * S).toFixed(1)).join('L');
