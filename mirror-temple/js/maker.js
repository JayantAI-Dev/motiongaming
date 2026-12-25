// Makes puzzles that can always be solved: it lays the finished light path first, hides it by turning the mirrors,
// then the checker counts the ways to solve it. Used to choose the 24 story puzzles and, live, for Endless.
import { search, solved, settle, STATES, moves, D45, trace, stateAng } from './optics.js';
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DZ = [0, 1, 1, 1, 0, -1, -1, -1], K = (x, z) => x + ',' + z, m8 = d => ((d % 8) + 8) % 8;
// spec: { len: mirrors on the path, split, prism, filter, gate, portal, cobra, lock, decoy, block, shard, src2 }
export function attempt(spec, rand) {
  const ri = n => Math.floor(rand() * n), pick = a => a[ri(a.length)], used = new Map(), ps = []; const inside = (x, z) => Math.abs(x) <= 3 && Math.abs(z) <= 3;
  const put = p => { p.i = ps.length; ps.push(p); used.set(K(p.x, p.z), p); return p }, light = new Set(); let gates = spec.gate || 0, ports = spec.portal || 0, locks = spec.lock || 0, filt = spec.filter || 0, keyN = 0; const pendKeys = [];
  // which jobs the path must do, in a random order
  const jobs = []; for (let i = 0; i < (spec.split || 0); i++) jobs.push('split'); for (let i = 0; i < (spec.prism || 0); i++) jobs.push('prism'); let mir = spec.len; const M = () => mir > 0;
  const free = (x, z) => inside(x, z) && !used.has(K(x, z));
  // walk from (x,z) in direction d: choose how far, marking cells as lit
  function run(x, z, d, min = 1) { const o = []; let cx = x + DX[d], cz = z + DZ[d]; while (free(cx, cz)) { o.push([cx, cz]); cx += DX[d]; cz += DZ[d] } const ok = o.map((c, i) => [c, i]).filter(([c, i]) => i + 1 >= min && !light.has(K(...c))); if (!ok.length) return null; const [c, i] = pick(ok); return { x: c[0], z: c[1], via: o.slice(0, i) } }
  const edge = []; for (let i = -3; i <= 3; i++) edge.push([i, -3, 2], [i, 3, 6], [-3, i, 0], [3, i, 4]); const e = pick(edge); const s = put({ t: 'src', x: e[0], z: e[1], d: e[2], c: 7 }); const Q = [{ x: s.x, z: s.z, d: s.d, c: 7, n: 0 }]; let ends = 0;
  while (Q.length) {
    const b = Q.splice(ri(Q.length), 1)[0], r = run(b.x, b.z, b.d); if (!r) return null; const mark = () => { for (const c of r.via) light.add(K(...c)); light.add(K(r.x, r.z)) };
    // things a beam can meet on the way
    if (r.via.length > 0) { const spots = r.via.filter(c => !light.has(K(...c)));
      if (ports > 0 && b.n > 0 && rand() < .5 && spots.length) { const c = pick(spots), k = 'p' + ports, cells = []; for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (free(x, z) && !light.has(K(x, z)) && (x !== c[0] || z !== c[1])) cells.push([x, z]); const o = pick(cells); if (!o) return null; ports--; for (const v of r.via) { if (v === c) break; light.add(K(...v)) } put({ t: 'portal', x: c[0], z: c[1], k }); put({ t: 'portal', x: o[0], z: o[1], k }); Q.push({ x: o[0], z: o[1], d: b.d, c: b.c, n: b.n }); continue }
      if (filt > 0 && b.c === 7 && b.n > 0 && rand() < .6 && spots.length) { const c = pick(spots), col = pick([1, 2, 4]); filt--; for (const v of r.via) { if (v === c) break; light.add(K(...v)) } put({ t: 'filter', x: c[0], z: c[1], c: col }); Q.push({ x: c[0], z: c[1], d: b.d, c: col, n: b.n }); continue }
      if (gates > 0 && b.n > 1 && rand() < .5 && spots.length) { const c = pick(spots); gates--; const k = 'k' + (++keyN); for (const v of r.via) { if (v === c) break; light.add(K(...v)) } const g = put({ t: 'gate', x: c[0], z: c[1], k }); pendKeys.push(g); Q.push({ x: c[0], z: c[1], d: b.d, c: b.c, n: b.n }); continue } }
    const left = Q.length, job = jobs.length && (rand() < .55 || mir <= left) ? (b.n > 0 || jobs[0] === 'prism' ? jobs[0] : null) : null;
    if (job === 'prism') { if (b.c !== 7) { Q.push(b); if (rand() < .05 || !Q.some(q => q.c === 7)) return null; continue } jobs.shift(); mark(); const f = ri(2); put({ t: 'prism', x: r.x, z: r.z, sol: f, a: f }); const q = f ? -1 : 1; Q.push({ x: r.x, z: r.z, d: m8(b.d + q), c: 1, n: b.n + 1 }, { x: r.x, z: r.z, d: b.d, c: 2, n: b.n + 1 }, { x: r.x, z: r.z, d: m8(b.d - q), c: 4, n: b.n + 1 }); continue }
    if (mir > 0 && (job === 'split' || rand() < .8 || jobs.length)) { mark(); const nd = m8(b.d + pick([1, 2, 2, 2, 3, 5, 6, 6, 6, 7])), a = m8(b.d + nd); mir--; const lk = !job && locks > 0 && rand() < .4 && b.n > 0; if (lk) locks--; const p = put({ t: job === 'split' ? 'split' : 'mirror', x: r.x, z: r.z, sol: a, a }); if (lk) p.lock = 1; Q.push({ x: r.x, z: r.z, d: nd, c: b.c, n: b.n + 1 }); if (job === 'split') { jobs.shift(); Q.push({ x: r.x, z: r.z, d: b.d, c: b.c, n: b.n + 1 }) } continue }
    if (b.n === 0 && b.x === s.x) return null; mark(); put({ t: 'target', x: r.x, z: r.z, c: b.c }); ends++;
  }
  if (mir > 1 || jobs.length || ports || gates || filt || locks > 0) return null;
  // the finished picture must really work
  const sol = p => p.sol ?? p.a ?? 0; const cells = () => { const o = []; for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (free(x, z)) o.push([x, z]); return o };
  // gems that open the gates sit on the light, before the gate
  for (const g of pendKeys) { const r = trace(ps, p => stateAng(p, sol(p)), q => q !== g && true), on = []; for (const sg of r.segs) { const l = Math.round(Math.max(Math.abs(sg.x1 - sg.x0), Math.abs(sg.z1 - sg.z0))); for (let i = 1; i < l; i++) { const x = Math.round(sg.x0 + (sg.x1 - sg.x0) * i / l), z = Math.round(sg.z0 + (sg.z1 - sg.z0) * i / l); if (free(x, z) && sg.d > 0) on.push([x, z]) } } const c = pick(on); if (!c) return null; put({ t: 'key', x: c[0], z: c[1], k: g.k }) }
  let r = settle(ps, sol); if (!solved(ps, r)) return null;
  const dark = () => { const L = new Set(); for (const sg of settle(ps, sol).segs) { const l = Math.max(Math.abs(sg.x1 - sg.x0), Math.abs(sg.z1 - sg.z0)); for (let i = 0; i <= l * 2 + .01; i++) L.add(K(Math.round(sg.x0 + (sg.x1 - sg.x0) * Math.min(1, i / (l * 2 || 1))), Math.round(sg.z0 + (sg.z1 - sg.z0) * Math.min(1, i / (l * 2 || 1))))) } return cells().filter(c => !L.has(K(...c))) };
  for (let i = 0; i < (spec.decoy || 0); i++) { const c = pick(dark()); if (!c) return null; put({ t: 'mirror', x: c[0], z: c[1], a: ri(8) }) }
  for (let i = 0; i < (spec.block || 0); i++) { const c = pick(dark()); if (!c) return null; put({ t: 'block', x: c[0], z: c[1] }) }
  for (let i = 0; i < (spec.cobra || 0); i++) { const c = pick(dark()); if (!c) return null; put({ t: 'cobra', x: c[0], z: c[1] }) }
  if (!solved(ps, settle(ps, sol))) return null;
  // turn everything away from the answer
  for (const p of ps) if (STATES[p.t] && !p.lock && p.sol != null) { const n = STATES[p.t]; p.a = n === 2 ? 1 - p.sol : (p.sol + 1 + ri(n - 1)) % n } r = settle(ps, p => p.a || 0); if (solved(ps, r) || ps.some(p => p.t === 'target' && r.got.get(p) === p.c) || ps.some(p => p.t === 'cobra' && r.got.get(p))) return null;
  return ps;
}
// how good is it? counts the answers and the fewest mirrors to touch
export function rate(ps, budget = 40000) {
  const S = search(ps, r => solved(ps, r), budget); if (S.out || !S.sols.length) return null; let best = null, par = 99; for (const s of S.sols) { const m = moves(s, ps); if (m < par) { par = m; best = s } } return { ways: S.sols.length, par, tries: S.n, best };
}
// a cell for the hidden sun coin: some position of the mirrors reaches it, but the finished light does not
export function shard(ps, rand, best) {
  const seen = new Map(), as = new Map(); let n = 0; const base = settle(ps, p => best.has(p) ? best.get(p) : p.a || 0), on = r => { const L = new Set(); for (const sg of r.segs) { const l = Math.max(Math.abs(sg.x1 - sg.x0), Math.abs(sg.z1 - sg.z0)); for (let i = 1; i < l + .3; i++) { const x = sg.x0 + (sg.x1 - sg.x0) * i / l, z = sg.z0 + (sg.z1 - sg.z0) * i / l; if (Math.abs(x) < 3.2 && Math.abs(z) < 3.2 && Math.abs(x - Math.round(x)) < .1 && Math.abs(z - Math.round(z)) < .1) L.add(K(Math.round(x), Math.round(z))) } } return L }, no = on(base); for (const c of on(settle(ps, p => p.a || 0))) no.add(c); for (const p of ps) no.add(K(p.x, p.z));
  for (let k = 0; k < 400; k++) { const st = new Map(); let ch = 0; for (const p of ps) if (STATES[p.t] && !p.lock) { const a = rand() < .55 && best.has(p) ? best.get(p) : Math.floor(rand() * STATES[p.t]); st.set(p, a) } const r = settle(ps, p => st.has(p) ? st.get(p) : p.a || 0); if (ps.some(p => p.t === 'cobra' && r.got.get(p))) continue; for (const c of on(r)) if (!no.has(c)) seen.set(c, (seen.get(c) || 0) + 1) }
  const o = [...seen].sort((a, b) => a[1] - b[1]); if (!o.length) return null; const [c] = o[Math.floor(rand() * Math.min(o.length, 5))], [x, z] = c.split(',').map(Number); return { t: 'shard', x, z };
}
export function make(spec, seed, tries = 400, ms = 250) {
  const rand = rng(seed), t0 = Date.now(); let top = null; for (let k = 0; k < tries && (Date.now() - t0 < ms || !top) && k < 9000; k++) {
    const ps = attempt(spec, rand); if (!ps) { tries++; continue } const q = rate(ps, spec.budget || 6000); if (!q || q.par < (spec.minPar || 1)) continue; const sc = q.par * 3 - Math.log2(q.ways) * 2.2 + Math.log2(q.tries) * .5; if (!top || sc > top.sc) { const sh = shard(ps, rand, q.best); if (!sh) continue; top = { ps, sc, ...q, sh } }
  } if (top) { top.sh.i = top.ps.length; top.ps.push(top.sh) } return top;
}
