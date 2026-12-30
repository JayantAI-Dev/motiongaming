// Proves that every story puzzle can be solved, counts the ways, and checks the sun coin can really be reached.  node tools/check.mjs
import { LEVELS, limit } from '../js/levels.js'; import { search, solved, settle, moves } from '../js/optics.js';
let bad = 0; for (const l of LEVELS) {
  const start = settle(l.ps, p => p.a || 0), S = search(l.ps, r => solved(l.ps, r), 3e5), own = settle(l.ps, p => p.s ?? p.a ?? 0), coin = l.ps.find(p => p.t === 'shard'), C = coin ? search(l.ps, r => r.got.get(coin) && !l.ps.some(p => p.t === 'cobra' && r.got.get(p)), 3e5).sols.length : '-'; const par = Math.min(...S.sols.map(s => moves(s, l.ps)));
  const ok = S.sols.length > 0 && solved(l.ps, own) && !solved(l.ps, start) && par === l.par && C !== 0 && !own.unstable; if (!ok) bad++; console.log(ok ? 'ok ' : 'BAD', String(l.id).padStart(2), l.name.padEnd(26), 'answers', S.sols.length, 'mirrors to turn', par, 'turns for a star', limit(l), 'positions tried', S.n, 'coin', C);
} process.exit(bad ? 1 : 0);
