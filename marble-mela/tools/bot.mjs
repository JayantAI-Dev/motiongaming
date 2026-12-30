// A robot player: finds its own way through every board and rolls it with a careful thumb. Used to prove that a board can be finished and to set the par times.
//   node tools/bot.mjs [board number] [--v]
import { World, C, H, R, topAt } from '../js/physics.js'; import { LEVELS } from '../js/levels.js';
const hyp = Math.hypot;
export function route(W, want = []) {
  const B = W.B, key = (c, m) => (c.r * B.nc + c.c) + '|' + m, bit = { A: 1, B: 2, steel: 4, hop: 8 }; const s = B.cell(Math.floor((B.start.z + B.d / 2) / C), Math.floor((B.start.x + B.w / 2) / C));
  const wallAt = (a, b, m) => B.walls.some(w => { if (w.arc || w.gone) return false; const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, on = Math.abs((w.x1 + w.x2) / 2 - mx) < .1 && Math.abs((w.z1 + w.z2) / 2 - mz) < .1; if (!on) return false; if (w.k === 'door') return !(m & bit[w.id]); if (w.k === 'clay') return !(m & 4); return true });
  const gain = (c, m) => { for (const i of W.items) if (i.r === c.r && i.c === c.c) { if (i.t === 'button') m |= bit[i.id]; if (i.t === 'power' && i.kind === 'steel') m |= 4; if (i.t === 'power' && i.kind === 'hop') m |= 8 } return m };
  const fin = B.finish ? B.cell(B.finish.r, B.finish.c) : null, wh = B.x.find(q => q.t === 'wheel'), bw = B.x.find(q => q.t === 'bowl'); const goal = c => fin ? c === fin : wh && Math.abs(c.x - wh.x) < C / 2 && Math.abs(c.z - wh.z) < C / 2;
  const Q = [[0, s, gain(s, 0), null, null]], seen = new Map(); const blocked = c => W.items.some(i => i.t === 'dhol' && i.r === c.r && i.c === c.c) || B.x.some(q => q.t === 'spin' && hyp(q.x - c.x, q.z - c.z) < .3) || c.k === 'O ' || c.k === 'O5' || c.holes.some(o => !o.bowl && hyp(o.x - c.x, o.z - c.z) < .2);
  while (Q.length) {
    Q.sort((a, b) => a[0] - b[0]); const [d, c, m, p, via] = Q.shift(), k = key(c, m); if (seen.has(k)) continue; seen.set(k, [p, via, c, m]);
    if (goal(c)) { const P = []; let q = k; while (q) { const [pp, v, cc] = seen.get(q); P.unshift({ c: cc, via: v }); q = pp } return P }
    for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      let n = B.cell(c.r + dr, c.c + dc), via = null, cost = 1; if (n && !n.solid && (m & 8)) { const f = B.cell(c.r + 2 * dr, c.c + 2 * dc); if (f && f.solid) { n = f; via = 'hop'; cost = 4 } }
      if (!n || !n.solid || blocked(n) || wallAt(c, n, m)) continue; const ha = c.ramp && c.ramp[0] === dc && c.ramp[1] === dr ? c.h + 1 : c.h, hb = n.ramp && n.ramp[0] === -dc && n.ramp[1] === -dr ? n.h + 1 : n.h; let L = n.lift || c.lift; if (hb > ha + .2 && !L) continue; if (n.lift) via = 'liftin'; if (c.lift) via = 'liftout'; if (n.holes.some(o => !o.bowl)) cost += 1.2; if (n.surf === 'papad') cost += .5; const clay = B.walls.some(w => w.k === 'clay' && Math.abs((w.x1 + w.x2) / 2 - (c.x + n.x) / 2) < .1 && Math.abs((w.z1 + w.z2) / 2 - (c.z + n.z) / 2) < .1); Q.push([d + cost, n, gain(n, clay ? m & ~4 : m), k, via]);
    }
    for (const q of B.x) if ((q.t === 'spring' || q.t === 'tube') && (q.t === 'tube' && bw ? c.holes.some(o => o.bowl) : Math.abs(c.x - q.x) < C / 2 && Math.abs(c.z - q.z) < C / 2)) { const e = q.t === 'spring' ? [q.tx, q.tz] : [q.p.at(-1)[0], q.p.at(-1)[2]], n = B.cell(Math.floor((e[1] + B.d / 2) / C), Math.floor((e[0] + B.w / 2) / C)); Q.push([d + 2, n, gain(n, m), k, q]) }
  } return null;
}
// where to aim inside a cell: away from its holes
const aim = (B, c) => { let x = c.x, z = c.z; for (const o of c.holes) if (!o.bowl) { const dx = c.x - o.x, dz = c.z - o.z, l = hyp(dx, dz) || 1; x = c.x + dx / l * .2; z = c.z + dz / l * .2 } return [x, z] };
export function makeBot(W, vmax = 2.7) {
  const P = route(W); if (!P) return null; const B = W.B; let i = 1, stuck = 0, last = 0, best = 9;
  return { P, step(b, dt) {
    if (b.dead || b.ride) { if (b.ride) this.rode = 1; if (b.dead) { let d = 99; P.forEach((p, k) => { const e = hyp(p.c.x - b.cp.x, p.c.z - b.cp.z); if (e < d - .01) { d = e; i = Math.max(1, k) } }) } return [0, 0] }
    if (this.rode) { this.rode = 0; let e = 99; P.forEach((q, k) => { const f = hyp(q.c.x - b.x, q.c.z - b.z); if (f < e) { e = f; i = k + 1 } }) } const wh = B.x.find(q => q.t === 'wheel'); if (i >= P.length) { const g = B.finish || wh, tx = g.x - b.x, tz = g.z - b.z; return [tx * 1.6 - b.vx * .6, tz * 1.6 - b.vz * .6] }
    const p = P[i]; let [x, z] = aim(B, p.c), v = vmax; if (i === P.length - 1 && B.finish) { x = B.finish.x; z = B.finish.z }
    // pump round the bowl until the drain opens
    const here = B.cell(Math.floor((b.z + B.d / 2) / C), Math.floor((b.x + B.w / 2) / C)); if (p.via && p.via.t === 'tube' && p.via.need && (b.well || 0) < p.via.need) { const q = B.x.find(q => q.t === 'bowl'), dx = b.x - q.x, dz = b.z - q.z, d = hyp(dx, dz) || .1, s = d > q.R * .80 ? -.7 : .55; return [-dz / d + dx / d * s, dx / d + dz / d * s] }
    if (p.via && p.via.t) { x = p.via.x; z = p.via.z; v = 1.8 }
    if (p.via === 'liftin') { const f = P[i - 1].c, up = Math.abs(p.c.h - f.h) > .08; if (up || p.c.lift.u > .01) { x = f.x; z = f.z } }
    if (p.via === 'liftout' && Math.abs(P[i - 1].c.h - p.c.h) > .08) { x = P[i - 1].c.x; z = P[i - 1].c.z }
    let dx = x - b.x, dz = z - b.z, d = hyp(dx, dz);
    if (p.via === 'hop') { v = 3.9; const f = P[i - 1].c, ux = Math.sign(p.c.x - f.x), uz = Math.sign(p.c.z - f.z), u = (b.x - f.x) * ux + (b.z - f.z) * uz; if (u > C / 2 - .12 && u < C / 2 + .1) W.hop(b.i) }
    if (d < (P[i + 1] && !P[i + 1].via && !p.via ? .34 : .2)) { if (this.back != null && i > this.back) i--; else { this.back = null; i++ } best = 9; stuck = 0; return this.step(b, dt) }
    if (d < best - .05) { best = d; stuck = 0 } else if ((stuck += dt) > 5) { stuck = 0; best = 9; if (b.steel <= 0 && B.walls.some(w => w.k === 'clay' && !w.gone)) { let k = i; while (k > 0 && !W.items.some(q => q.kind === 'steel' && q.r === P[k].c.r && q.c === P[k].c.c)) k--; if (k && i - k < 15) { this.back = k; i--; return [0, 0] } } let e = 99; P.forEach((q, k) => { const f = hyp(q.c.x - b.x, q.c.z - b.z); if (f < e) { e = f; i = Math.max(1, k) } }) }
    // brake for a corner
    const n = P[i + 1], turn = !n || (n.c.x - p.c.x) * dx + (n.c.z - p.c.z) * dz < d * C * .8, sp = Math.min(v, turn ? .7 + d * 2.0 : v), wx = dx / (d || 1) * sp, wz = dz / (d || 1) * sp; let gx = 0, gz = 0; if (here && here.ramp) { gx = here.ramp[0] * .75; gz = here.ramp[1] * .75 } return [(wx - b.vx) * .9 + wx * .16 + gx, (wz - b.vz) * .9 + wz * .16 + gz];
  } };
}
export function play(L, { limit = 150, delay = 0, vmax } = {}) {
  const log = {}; const W = new World(L, 1, (k, b, o) => { log[k] = (log[k] || 0) + 1; if (k === 'fall') (log.at ||= []).push([((b.x + W.B.w / 2) / C).toFixed(1), ((b.z + W.B.d / 2) / C).toFixed(1)].join(',')) }), bot = makeBot(W, vmax); if (!bot) return { ok: false, why: 'no way through' }; const dt = 1 / 120, b = W.ball; let t = 0; for (; t < delay; t += dt) W.step(dt);
  for (t = 0; t < limit; t += dt) { const [x, z] = bot.step(b, dt); W.input(0, x, z); W.step(dt); if (b.done > .3 && (!b.ride || b.ride.top)) return { ok: true, t: +t.toFixed(1), falls: b.falls, log, n: bot.P.length }; if (Number.isNaN(b.x)) return { ok: false, why: 'NaN' } }
  return { ok: false, why: 'time', falls: b.falls, log, at: [((b.x + W.B.w / 2) / C).toFixed(2), ((b.z + W.B.d / 2) / C).toFixed(2), b.y.toFixed(2)] };
}
if (typeof process !== 'undefined' && process.argv[1].endsWith('bot.mjs')) {
  if (process.argv.includes('--gen')) { const { makeBoard } = await import('../js/gen.js'); let bad = 0, T = []; for (let s = 0; s < 40; s++) for (let k = 0; k < 14; k += 1) { const r = play(makeBoard(s, k), { limit: 90 }); if (!r.ok) { bad++; console.log(s, k, r.why, r.at, r.falls) } else (T[k] ||= []).push(r.t) } console.log('stuck', bad, 'of 560; mean seconds', T.map(a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(0)).join(' ')); process.exit() }
  const one = +process.argv[2] || 0; LEVELS.forEach((L, i) => { if (one && one !== i + 1) return; const r = [0, 1.3, 2.9].map(delay => { try { return play(L, { delay }) } catch (e) { return { ok: false, why: e.stack.split('\n').slice(0, 2).join(' ') } } }); console.log(i + 1, L.n, 'par', L.par, r.map(q => q.ok ? `${q.t}s/${q.falls}f` : 'FAIL ' + q.why + ' @' + q.at + ' f' + q.falls).join('  '), process.argv.includes('--v') ? JSON.stringify(r[0].log) : '') });
}
