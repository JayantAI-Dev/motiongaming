// Looks for places beside the roads where a rail fence can stand, and prints them for js/config/breaks.js. Run: node tools/fences.mjs
import { Vale } from '../js/vale.js?v=5'; import { TREKS, FREE } from '../js/trail.js?v=5';
const V = new Vale(), hyp = Math.hypot, out = [], P = 2.4, starts = [...TREKS, FREE].map(t => [t.start[0], t.start[1]]);
const road = (x, z) => V.road[Math.floor(z + 420) * 840 + Math.floor(x + 420)] ?? 60;
for (const { L } of V.tracks) for (let i = 3; i < L.length - 14; i += 3) for (const s of [1, -1]) {
  const [x, , z] = L[i], [X, , Z] = L[i + 10], l = hyp(X - x, Z - z); if (l < 9) continue; const dx = (X - x) / l, dz = (Z - z) / l, n = Math.min(6, Math.floor(l / P)), a = [x - dz * s * 4.6, z + dx * s * 4.6]; let ok = n >= 4;
  for (let k = 0; k <= n * 4 && ok; k++) { const u = k * P / 4, px = a[0] + dx * u, pz = a[1] + dz * u; if (!V.near(px, pz, 0.5) || !V.ok(px, pz) || !V.ok(px - dz * s * 1.6, pz + dx * s * 1.6) || V.steep(px, pz) > .3 || road(px, pz) < .8 || Math.abs(px) > 380 || Math.abs(pz) > 380) ok = false; for (const q of V.trees) if (hyp(q.x - px, q.z - pz) < 1.2) ok = false }
  if (!ok || out.some(o => hyp(o[0] - a[0], o[1] - a[1]) < 34) || starts.some(q => hyp(q[0] - a[0], q[1] - a[1]) < 8)) continue; out.push([+a[0].toFixed(1), +a[1].toFixed(1), +(Math.atan2(dz, dx)).toFixed(3), n])
}
console.log(out.length); console.log(JSON.stringify(out));
