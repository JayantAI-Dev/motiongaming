// The halls round the way: rooms become a grid of 2 m cells, the border of the open cells becomes wall, floor and roof.
// Also decides where pillars, torches and statues stand. No pictures here: tools/bake.py uses the same data for the light.
import { DIR } from './build.js?v=1';
export const C = 2;
export const rnd = seed => { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } };
export const hsh = (a, b, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 974634777) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 };
export const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export const TORCH = { van: 9, jal: 11, agni: 16, hem: 7 };
export function shell(L) {
  const b = L.bounds, o = [Math.floor(b[0] / C) - 1, Math.floor(b[1] / C) - 1, Math.floor(b[2] / C) - 1], n = [Math.ceil(b[3] / C) + 1 - o[0], Math.ceil(b[4] / C) + 1 - o[1], Math.ceil(b[5] / C) + 1 - o[2]], g = new Uint8Array(n[0] * n[1] * n[2]);
  const id = (i, j, k) => i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? -1 : i + n[0] * (j + n[1] * k);
  for (const r of L.rooms) { const lo = (v, a) => Math.ceil(v / C - .5 - 1e-6) - o[a], hi = (v, a) => Math.floor(v / C - .5 + 1e-6) - o[a]; for (let k = lo(r.z0, 2); k <= hi(r.z1, 2); k++) for (let j = lo(r.y0, 1); j <= hi(r.y1, 1); j++) for (let i = lo(r.x0, 0); i <= hi(r.x1, 0); i++) { const q = id(i, j, k); if (q >= 0) g[q] |= r.sky ? 3 : 1 } }
  const S = { o, n, g, id, C, faces: [], holes: [], pillars: [], torches: [], statues: [], braziers: L.fires };
  S.cell = (x, y, z) => id(Math.floor(x / C) - o[0], Math.floor(y / C) - o[1], Math.floor(z / C) - o[2]); S.open = (x, y, z) => { const q = S.cell(x, y, z); return q >= 0 && g[q] > 0 };
  S.col = (x, y, z) => { let a = Math.floor(y / C); while (S.open(x, a * C - .1, z)) a--; let t = Math.floor(y / C) + 1; while (S.open(x, t * C + .1, z)) t++; return [a * C, t * C] };
  const place = L.def.place;
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    const v = g[id(i, j, k)]; if (!v) continue; const x = (i + o[0] + .5) * C, y = (j + o[1] + .5) * C, z = (k + o[2] + .5) * C;
    for (let d = 0; d < 6; d++) { const [a, c, e] = N6[d], q = id(i + a, j + c, k + e); if (q >= 0 && g[q]) continue; const f = { x: x + a, y: y + c, z: z + e, d: d ^ 1, cx: x, cy: y, cz: z }; // d: the way the face looks (into the room)
      if (d === 2) { const gi = Math.floor((i + o[0]) / 3), gk = Math.floor((k + o[2]) / 4), h = hsh(gi, gk, 5), hole = v & 2 || h < (place === 'jal' ? .34 : place === 'hem' ? .36 : place === 'agni' ? .15 : .22) && (i + o[0]) - gi * 3 < 2 && (k + o[2]) - gk * 4 < 3; if (hole) { S.holes.push({ ...f, sky: !!(v & 2) }); continue } }
      S.faces.push(f) }
  }
  dress(L, S); return S;
}
const over = (a, b, m) => a.x + m > b.x0 && a.x - m < b.x1 && a.z + m > b.z0 && a.z - m < b.z1;
// nothing may stand where somebody runs, swings or slides
function clear(L, x, z, y0, y1, m) {
  for (const s of L.solids) if (over({ x, z }, s, m) && s.y1 > y0 && s.y0 < y1 && !(s.base === 'mass' && s.y1 < y0 + 1)) return false;
  for (const r of L.ramps) if (over({ x, z }, r, m + .5)) return false;
  for (let i = 0; i < L.route.length - 1; i++) { const a = L.route[i], b = L.route[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l)), d = Math.hypot(a.x + dx * t - x, a.z + dz * t - z); if (d < 3.1 + m && Math.max(a.y, b.y) + 7 > y0 && Math.min(a.y, b.y) - 1 < y1) return false }
  for (const s of L.solids) if (s.mv && x > Math.min(s.x0, s.x0 + s.mv.dx) - m && x < Math.max(s.x1, s.x1 + s.mv.dx) + m && z > Math.min(s.z0, s.z0 + s.mv.dz) - m && z < Math.max(s.z1, s.z1 + s.mv.dz) + m) return false;
  return true;
}
function dress(L, S) {
  const place = L.def.place, P = S.pillars, big = L.deco.filter(d => /giant|wheel|bell|sundoor/.test(d.k)); let last = -9, side = 0;
  for (let i = 0; i < L.route.length - 1; i++) { const a = L.route[i], b = L.route[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); if (l < 1) continue; const [fx, fz] = DIR[a.h];
    for (let t = 0; t < l; t += 1) { const cx = a.x + dx * t / l, cz = a.z + dz * t / l, cy = a.y + (b.y - a.y) * t / l; const along = fx ? cx : cz, g = Math.round(along / 6) * 6; if (Math.abs(along - g) > .5) continue; const x0 = fx ? g : cx, z0 = fx ? cz : g;
      for (const s of [1, -1]) { const rx = -fz * s, rz = fx * s; let w = 0; while (w < 20 && S.open(x0 + rx * (w + 1), cy + 2, z0 + rz * (w + 1))) w += 1; if (w < 5 || w >= 20) continue; w = Math.floor(w); let x = x0 + rx * (w - .55), z = z0 + rz * (w - .55); if (fx) z = Math.round(z * 2) / 2; else x = Math.round(x * 2) / 2;
        if (P.some(p => Math.hypot(p.x - x, p.z - z) < 4.2) || big.some(d => Math.hypot(d.x - x, d.z - z) < (d.k === 'giant' ? 9 : 5))) continue; const [y0, y1] = S.col(x, cy + 2, z); if (y1 - y0 < 5 || !clear(L, x, z, y0, y1, 1.0)) continue;
        const sky = !!(S.g[S.cell(x, y1 - 1, z)] & 2), hh = hsh(Math.round(x), Math.round(z), 9), brk = sky || place === 'van' ? hh < .45 : hh < .08, top = brk ? Math.max(y0 + 4, y0 + Math.round((y1 - y0) * (.35 + hsh(x, z, 2) * .4))) : y1; const p = { x, z, y0, y1: top, brk, h: fx ? (rz > 0 ? 2 : 0) : (rx > 0 ? 3 : 1), py: cy, s: a.s + t, sky }; P.push(p);
        const T = p => ({ x: p.x - rx * .82, y: cy + 2.1, z: p.z - rz * .82, nx: -rx, nz: -rz, s: a.s + t }); if (!brk && !(place === 'van' && sky) && (p.s - last > TORCH[place] - 4 || side !== s && p.s - last > 3.5)) { if (p.s - last > 3) { S.torches.push(T(p)); last = p.s; side = s } }
      } } }
  // statues on ledges between the pillars, looking at the way
  let c = 0; for (const p of P) { const [fx, fz] = DIR[p.h], ax = -fz, az = fx, x = p.x + ax * 3 - fx * 0, z = p.z + az * 3; if (hsh(Math.round(x), Math.round(z), 31) > .62) continue; const y = p.py + (hsh(x, z, 4) < .5 ? -.5 : 1.6); if (!S.open(x, y + 1, z) || !S.open(x, y + 3.5, z) || S.open(x - fx * 2.2, y + 1, z - fz * 2.2) || !clear(L, x, z, y - 2, y + 4, 1.1)) continue; if (S.statues.some(q => Math.hypot(q.x - x, q.z - z) < 4)) continue; S.statues.push({ x: x - fx * .2, y, z: z - fz * .2, h: p.h, k: ['lion', 'elephant', 'singha', 'sphinx'][c++ % 4] }) }
}
// how high the abyss floor is under a point
