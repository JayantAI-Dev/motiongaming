// Prints a plan of a place, so that things can be put where they fit.  node tools/plan.mjs moorti
import { PLACES } from '../js/places.js'; import { Grid } from '../js/grid.js';
for (const n of process.argv.slice(2)) { const p = PLACES[n], g = new Grid(p); console.log(n); let top = '    '; for (let x = 0; x < p.size[0]; x++) top += x % 2 ? '  ' : String(x).padEnd(2); console.log(top);
  for (let z = .25; z < p.size[1]; z += .5) { let s = z % 1 < .5 ? String(Math.floor(z)).padStart(3) + ' ' : '    '; for (let x = .25; x < p.size[0]; x += .5) { const h = Math.max(g.h(x - .12, z - .12), g.h(x + .12, z + .12)); s += h >= 9 ? '█' : h > 1.6 ? 'T' : h > .6 ? 'o' : h > .1 ? '_' : g.no[g.i(x, z)] ? '·' : ' ' } console.log(s) }
  const r0 = p.rooms[0].r, q = p.rooms.filter(r => !g.path((r0[0] + r0[2]) / 2, (r0[1] + r0[3]) / 2, (r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2)); console.log('cut off:', q.map(r => r.id).join(' ') || 'none') }
