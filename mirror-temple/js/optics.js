// How light travels. Nothing here draws anything, so the game, the puzzle maker and the checker all share the same rules.
// The board is 7 x 7, cells at -3..3. A beam has an angle (0 = right, 90 = towards the player) and a colour mask: 1 red, 2 green, 4 blue.
// Mirrors stop on 8 notches of 22.5 degrees, so a settled beam always runs along a row, a column or a diagonal.
export const N8 = Math.PI / 8, D45 = Math.PI / 4, HALF = .42;
export const R = { target: .27, prism: .27, filter: .27, portal: .36, cobra: .27, key: .17, src: .25, shard: .24, block: .42, gate: .42 };
export const STATES = { mirror: 8, split: 8, prism: 2 };
export const turns = p => STATES[p.t] && !p.lock ? STATES[p.t] : 0;
const norm = a => { a %= Math.PI * 2; return a < 0 ? a + Math.PI * 2 : a };

// distance along the ray to a piece, or -1. a = the piece's angle in radians (mirrors)
function hit(p, ang, ox, oz, dx, dz) {
  const x = p.x - ox, z = p.z - oz, along = x * dx + z * dz, off = x * dz - z * dx;
  if (p.t === 'mirror' || p.t === 'split') {
    const mx = Math.cos(ang), mz = Math.sin(ang), det = dx * mz - dz * mx;
    if (Math.abs(det) < .03) return Math.abs(off) < .06 && along > HALF + .01 ? along - HALF : -1;           // edge on: the rim stops it
    const t = (x * mz - z * mx) / det, s = (x * dz - z * dx) / det; return t > 1e-4 && Math.abs(s) <= HALF ? t : -1;
  }
  if (p.t === 'block' || p.t === 'gate') {
    const h = R.block; let a = -1e9, b = 1e9; for (const [c, d] of [[x, dx], [z, dz]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(c) > h) return -1; continue } let u = (c - h) / d, v = (c + h) / d; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v) } return b > a + 1e-6 && a > 1e-4 ? a : -1;
  }
  const r = R[p.t]; if (!r) return -1; if (Math.abs(off) > r) return -1; const t = along - Math.sqrt(r * r - off * off); return t > 1e-4 ? t : -1;
}
const X1 = 8.7, Z0 = -4.75, Z1 = 8.6;      // the walls of the chamber, well outside the board
const wall = (ox, oz, dx, dz) => Math.min(dx > 1e-9 ? (X1 - ox) / dx : dx < -1e-9 ? (-X1 - ox) / dx : 1e9, dz > 1e-9 ? (Z1 - oz) / dz : dz < -1e-9 ? (Z0 - oz) / dz : 1e9);

// Follow every beam. ang(p) gives a piece's angle in radians (or state for prisms), open(p) whether a gate lets light by.
// Returns { segs:[{x0,z0,x1,z1,c,d,end}], got: Map piece -> mask, need } . `need` is set when ang() answered null (used by the checker).
export function trace(pieces, ang, open) {
  const segs = [], got = new Map(), seen = new Set(), Q = []; let need = null;
  for (const p of pieces) if (p.t === 'src') Q.push({ x: p.x, z: p.z, a: p.d * D45, c: p.c || 7, from: p, n: 0 });
  while (Q.length && segs.length < 90) {
    const r = Q.shift(), dx = Math.cos(r.a), dz = Math.sin(r.a); let best = wall(r.x, r.z, dx, dz), who = null;
    for (const p of pieces) {
      if (p === r.from) continue; if (p.t === 'gate' && open(p)) continue; let g = 0;
      if (p.t === 'mirror' || p.t === 'split') { const x = p.x - r.x, z = p.z - r.z; if (Math.abs(x * dz - z * dx) > HALF || x * dx + z * dz < 0) continue; g = ang(p); if (g == null) { const al = x * dx + z * dz; if (al - HALF < best && Math.abs(x * dz - z * dx) < .1) { const t = al; if (t < best) { best = t; who = p } } continue } }
      const t = hit(p, g, r.x, r.z, dx, dz); if (t > 0 && t < best) { best = t; who = p }
    }
    const hx = r.x + dx * best, hz = r.z + dz * best, sg = { x0: r.x, z0: r.z, x1: hx, z1: hz, c: r.c, d: r.n, end: who, from: r.from }; segs.push(sg); if (!who) continue;
    got.set(who, (got.get(who) || 0) | r.c); const A = who.t === 'mirror' || who.t === 'split' || who.t === 'prism' ? ang(who) : 0; if (A == null) { need = who; break }
    const key = who.i + '|' + Math.round(norm(r.a) * 200) % 1257 + '|' + r.c; if (seen.has(key)) continue; seen.add(key);
    const go = (x, z, a, c) => Q.push({ x, z, a: norm(a), c, from: who, n: r.n + 1 }), thru = () => { sg.x1 = who.x + (hx - who.x) * 0; sg.z1 = who.z };
    if (who.t === 'mirror' || who.t === 'split') { const edge = Math.abs(Math.sin(r.a - A)) < .03; if (edge) continue; go(hx, hz, 2 * A - r.a, r.c); if (who.t === 'split') go(hx, hz, r.a, r.c) }
    else if (who.t === 'prism') { thru(); const s = A ? -1 : 1; if (r.c & 1) go(who.x, who.z, r.a + s * D45, 1); if (r.c & 2) go(who.x, who.z, r.a, 2); if (r.c & 4) go(who.x, who.z, r.a - s * D45, 4) }
    else if (who.t === 'filter') { thru(); if (r.c & who.c) go(who.x, who.z, r.a, r.c & who.c) }
    else if (who.t === 'key' || who.t === 'shard') { thru(); go(who.x, who.z, r.a, r.c) }
    else if (who.t === 'portal') { thru(); const o = pieces.find(q => q.t === 'portal' && q !== who && q.k === who.k); if (o) Q.push({ x: o.x, z: o.z, a: r.a, c: r.c, from: o, n: r.n + 1 }) }
  }
  return { segs, got, need };
}
export const stateAng = (p, a) => p.t === 'prism' ? a : a * N8;
// light and gates depend on each other: start from shut gates and let it settle
export function settle(pieces, st, open = new Set()) {
  let r; for (let k = 0; k < 8; k++) { r = trace(pieces, p => { const a = st(p); return a == null ? null : stateAng(p, a) }, g => open.has(g.k)); if (r.need) return { ...r, open }; const o = new Set(); for (const p of pieces) if (p.t === 'key' && r.got.get(p)) o.add(p.k); if (o.size === open.size && [...o].every(x => open.has(x))) return { ...r, open }; open = o } r.unstable = true; return { ...r, open };
}
export const lit = (p, got) => (got.get(p) || 0) === p.c;
export const solved = (pieces, r) => !r.unstable && pieces.every(p => p.t === 'target' ? lit(p, r.got) : p.t === 'cobra' ? !r.got.get(p) : true);

// The checker: tries every position of every piece the light actually reaches. goal(r) says when it is happy.
export function search(pieces, goal, budget = 60000) {
  const sols = [], as = new Map(); let n = 0, out = false;
  (function go() {
    if (out) return; if (++n > budget) { out = true; return } const r = settle(pieces, p => p.lock || !STATES[p.t] ? p.a || 0 : as.has(p) ? as.get(p) : null);
    if (!r.need) { if (goal(r)) sols.push(new Map(as)); return }
    const p = r.need; for (let a = 0; a < STATES[p.t]; a++) { as.set(p, a); go(); if (out) break } as.delete(p);
  })(); return { sols, n, out };
}
export const moves = (sol, pieces) => { let k = 0; for (const [p, a] of sol) if (p.a !== a) k++; return k };
