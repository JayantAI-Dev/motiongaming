// The shape of one level for the light baker: node tools/scene.mjs LEVEL > scene.json
import { LEVELS } from '../js/levels.js'; import { level } from '../js/build.js'; import { shell, N6 } from '../js/shell.js'; import { LIGHTS } from '../js/lights.js';
const n = +process.argv[2], L = level(LEVELS[n - 1]), S = shell(L), r = v => Math.round(v * 1000) / 1000;
const boxes = L.solids.filter(s => !['mover', 'crumble', 'door', 'crate'].includes(s.base)).map(s => [s.x0, s.y0, s.z0, s.x1, s.y1, s.z1].map(r));
for (const p of S.pillars) boxes.push([p.x - .55, p.y0, p.z - .55, p.x + .55, p.y1, p.z + .55].map(r));
for (const p of S.statues) boxes.push([p.x - .5, p.y - .6, p.z - .5, p.x + .5, p.y + 1.8, p.z + .5].map(r));
for (const d of L.deco) if (d.k === 'giant') boxes.push([d.x - 3, d.y - 6, d.z - 3, d.x + 3, d.y + 14, d.z + 3].map(r));
console.log(JSON.stringify({ place: L.def.place, light: LIGHTS[L.def.place], b: L.bounds, quads: S.faces.map(f => [f.x, f.y, f.z, f.d]), N: N6, boxes, ramps: L.ramps.map(q => [q.ox, q.y, q.oz, q.dx, q.dz, q.n, q.drop, q.w]), torches: S.torches.map(t => [r(t.x + t.nx * .3), r(t.y + .45), r(t.z + t.nz * .3)]), open: { o: S.o, n: S.n, g: Buffer.from(S.g).toString('base64') } }));
