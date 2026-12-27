// Finds nights for the endless mode that can be done without being seen: node tools/nights.mjs PLACE > PLACE.json, then node tools/nights.mjs join a.json b.json ...
// Slow wings can be split: NIGHTS=1-7 node tools/nights.mjs PLACE, then put the lists together.
import fs from 'fs'; import { PLACES } from '../js/places.js'; import { makeNight } from '../js/nights.js'; import { loadLux } from './lux.mjs'; import { solve, play } from '../js/bot.js';
const [place, ...rest] = process.argv.slice(2);
if (place === 'join') { const o = Object.assign({}, ...rest.map(f => JSON.parse(fs.readFileSync(f)))); fs.writeFileSync(new URL('../js/nightlist.js', import.meta.url), '// made by tools/nights.mjs\nexport const NIGHTS = ' + JSON.stringify(o) + ';\n'); process.exit() }
const P = PLACES[place], lux = loadLux(place), out = []; let tried = 0, s = 1;
const [from, to] = (process.env.NIGHTS || '1-20').split('-').map(Number); for (let n = from; n <= to; n++) { const l = [], seen = new Set(); while (l.length < 3) { tried++; const L = makeNight(n, ++s, place), key = L.tasks[0].at + L.prize; if (seen.has(key)) continue; const plan = solve(P, L, lux, 240); if (!plan.ok) continue; const r = play(P, L, plan, lux); if (r.state !== 'won' || r.spots) continue; seen.add(key); l.push(s) } out.push(l); console.error(place, n, l.join(), tried) }
console.log(JSON.stringify({ [place]: out }));
