// Balance check: how often three kinds of player beat each rival.  node tools/sim.mjs [matches]
import { Match, Mind, rnd, SIGNS } from '../js/rules.js'; import { LEVELS } from '../js/story.js';
const N = +process.argv[2] || 3000, R = rnd(7);
// guess = the rival's next number if the player knows the habit (the plan without its random part)
function play(L, kind) {
  const m = new Match({ order: L.youBat ? ['you', 'riv'] : ['riv', 'you'], overs: L.overs, wkts: L.wkts, guards: L.guards, twos: L.twos }), q = new Mind(L.habit, L.steady, R), k = new Mind(L.habit, 1, R);
  for (;;) {
    if (m.wantsGuard) m.setGuard(m.I.bat === 'you' ? q.guard(m, 'riv') : 6);
    const s = { ...q }, p = q.think(m, 'riv', 'you'); let n = Math.floor(R() * 7); const bat = m.I.bat === 'you';
    if (kind === 'greedy') n = R() < .7 ? 4 + Math.floor(R() * 3) : n;
    if (kind === 'knows' && R() < .8) { const D = { ladder: 1, copy: 1, greedy: 1, bill: 1, pi: 1, mirror: 1, favourite: 1 }; let set;
      if (D[L.habit]) { k.mine = q.mine; k.yours = q.yours; k.since = q.since; k.think(m, 'riv', 'you'); set = [k.plan.n] } else if (L.habit === 'parity') set = bat ? [1, 3, 5] : [2, 4, 6]; else if (L.habit === 'liar') set = m.I.balls % 6 < 3 ? [p.say] : SIGNS.slice(1).filter(v => v !== p.say); else if (L.habit === 'eyes') set = p.look > 0 ? [4, 5, 6] : [1, 2, 3]; else if (L.habit === 'whistle') set = [p.whistle * 2, p.whistle * 2 - 1]; else set = null;
      if (set) { if (bat) { const o = [6, 5, 4, 3, 2].filter(v => !set.includes(v) && v !== m.I.guard); n = Math.min(...set) >= 5 ? 0 : o.length ? o[0] : p.say } else n = set[Math.floor(R() * set.length)] } }
    const r = m.ball({ you: [n], riv: p.hands }); q.saw(r, 'riv', 'you'); if (r.end) break; if (r.innEnd) m.start();
  } const w = m.result(); return [w.win === 'you' ? 1 : w.win ? 0 : .5, m.inn.find(i => i.bat === 'you').runs];
}
for (const L of LEVELS) console.log(L.id.padEnd(9), ['random', 'greedy', 'knows'].map(k => { let w = 0, r = 0; for (let i = 0; i < N; i++) { const a = play(L, k); w += a[0]; r += a[1] } return `${k} ${(w / N * 100).toFixed(0)}% (${(r / N).toFixed(0)})` }).join('   '));
