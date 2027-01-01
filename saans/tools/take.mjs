// Guns one can collect: each lies where one can walk to, can be taken, stays after a fall, and men leave theirs. node tools/take.mjs
import { Vale } from '../js/vale.js?v=5'; import { Roam } from '../js/roam.js?v=5'; import { TREKS, FREE } from '../js/trail.js?v=5';
import { between } from '../js/apart.js?v=5'; import { WEAPONS } from '../js/config/weapons.js?v=5';
const V = new Vale(), hyp = Math.hypot; let bad = 0; const ok = (n, c, t = '') => { if (!c) bad++; console.log((c ? 'ok   ' : 'BAD  ') + n, t) };
const use = h => { for (let i = 0; i < 40; i++) h.frame(1 / 60, { use: i > 2 && i < 30 }) }, put = (h, x, z, y) => { h.p.x = x; h.p.z = z; h.p.y = y ?? V.floor(x, z, V.h(x, z) + .3) };
const all = new Set();
for (const M of [FREE, ...TREKS]) {
  const h = new Roam(M, V, { easy: true, seed: 2 }); h.god = 1; h.men = []; h.vehs = []; h.wait = 1e9; const S = [h.p.x, h.p.z];
  for (const q of h.loot) { all.add(q.id); const P = V.path(S[0], S[1], q.x, q.z, 3000000), e = P && P.at(-1); ok(`${M.name}: ${q.id} can be reached`, e && hyp(e[0] - q.x, e[1] - q.z) < 2 && V.ok(q.x, q.z, 400000), e ? hyp(e[0] - q.x, e[1] - q.z).toFixed(1) + ' m off' : 'no way'); put(h, q.x + .6, q.z + .6, q.y); const n = h.guns.length; h.ev = []; use(h); ok(`${M.name}: ${q.id} taken`, h.guns.length === n + 1 && h.has(q.id) && q.t && h.ev.some(e => e.e === 'took'), h.guns.map(g => g.a.id).join() + ' ' + (h.can?.t || '') + (h.over?.why || '') + ` ${(h.p.x - q.x).toFixed(1)},${(h.p.z - q.z).toFixed(1)},${(h.p.y - q.y).toFixed(1)}`) }
}
ok('every gun but the first two lies somewhere', Object.keys(WEAPONS).filter(k => !WEAPONS[k].start).every(k => all.has(k)), [...all].join());
{ const h = new Roam(TREKS[1], V, { easy: true, seed: 2 }); h.god = 1; const m = h.men[0]; h.men = [m]; h.vehs = []; m.st = 'down'; m.dT = 0; put(h, m.x + .8, m.z, m.y); use(h); ok('a man who fell leaves his gun', h.guns.length === 3 && m.bare, h.guns.map(g => g.a.id).join()); const k = h.guns.at(-1); for (let i = 0; i < 90; i++) h.frame(1 / 60, {}); ok('it comes into the hands', h.arm === k.a, h.arm.id);
  h.keep(); const g = new Roam(TREKS[1], V, { easy: true, seed: 2, save: JSON.parse(JSON.stringify(h.snap)) }); ok('after a fall it is still there', g.guns.length === 3 && g.has(k.a.id)) }
{ const C = { k: 'lorry', x: 0, z: 0, y: 0, dx: 0, dz: 1 }, h = { vehs: [C] }; ok('nobody looks or shoots through a lorry', between(h, [-6, 1.6, 0], [6, 1.6, 0]) && !between(h, [-6, 1.6, 6], [6, 1.6, 6]) && !between(h, [-6, 4, 0], [6, 4, 0])); C.k = 'jeep'; ok('over the bonnet of a jeep, yes', !between(h, [-6, 1.6, 1.3], [6, 1.6, 1.3]) && between(h, [-6, 1, 1.3], [6, 1, 1.3]) && between(h, [-6, 1.5, -.5], [6, 1.5, -.5])) }
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
