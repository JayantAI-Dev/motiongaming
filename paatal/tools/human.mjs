// An ordinary player: holds the stick forward, jumps a little early or late, reads the traps with some error and reacts late.  node tools/human.mjs [levels] [runs] [skill 0..1] [log]
import * as R from '../js/rules.js'; import { level } from '../js/build.js'; import { LEVELS } from '../js/levels.js'; import { makePlayer } from './player.mjs';
const [, , which, runs = 5, skill = .5, log] = process.argv, ids = which && which !== 'all' ? which.split(',').map(x => x - 1) : LEVELS.map((_, i) => i), S = +skill;
for (const id of ids) { const out = [], where = {}; for (let r = 0; r < +runs; r++) {
  const L = R.prep(level(LEVELS[id])), G = R.newGame(L); const me = makePlayer(R, L, { seed: 71 + r * 997 + id * 13, skill: S }); let fails = 0, tl = 0, stuck = 0, ps = 0;
  while (!G.over && G.t < 400) { const P = G.P, I = me(G);
    if (log && G.t > tl && +log.split(',')[0] < P.s && +log.split(',')[1] > P.s && r === 0 && G.t < 120) { tl = G.t + .1; console.log(G.t.toFixed(1), 's', P.s.toFixed(1), 'xyz', P.x.toFixed(2), P.y.toFixed(2), P.z.toFixed(2), P.st, L.route[G.n].act, G.n, I.sx.toFixed(2), I.sy, I.jump ? 'J' : '', L.solids[P.on]?.base) }
    R.step(L, G, I); for (const e of G.ev) { if (e.k === 'hurt') { const k = `${e.why}@${Math.round(G.P.s)}`; where[k] = (where[k] || 0) + 1 } if (e.k === 'dead' && (++fails === 4 || fails === 9)) G.easy = Math.min(2, G.easy + 1) } G.ev.length = 0; if (Math.abs(P.s - ps) > .5) { ps = P.s; stuck = G.t } if (G.t - stuck > 25) { if (log) console.log(JSON.stringify(P), JSON.stringify(G.chase), G.t); break } }
  out.push(`${G.over ? 'won' : 'STUCK@' + G.P.s.toFixed(0) + ' ' + G.P.st + ' ' + L.route[G.n].act} ${G.t.toFixed(0)}s hurt ${G.hurt} falls ${G.falls}`) }
  console.log(id + 1, LEVELS[id].name, '\n  ', out.join(' | '), '\n  ', Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 9).map(x => x.join(' x')).join(', ')) }
