// From a gun and its pieces to the numbers the rules use. Nothing else knows about single guns.
import { WEAPONS, FIRST } from './config/weapons.js?v=5';
import { ATTACH, SLOTS, FITS } from './config/attachments.js?v=5';
import { BULLET } from './config/ballistics.js?v=5';
const LONG = Object.keys(WEAPONS).filter(k => WEAPONS[k].slot === 1), PLAIN = { ammo: 'std', skin: 'plain' };
export const fits = (id, a) => (FITS[a] || LONG).includes(id);
export const options = (id, slot) => Object.keys(ATTACH).filter(a => ATTACH[a].slot === slot && fits(id, a));
// the pieces really on the gun: what it is born with, and what was chosen if it fits
export function worn(id, att = {}) { const W = WEAPONS[id], o = {}; for (const [s] of SLOTS) { const a = att[s], b = s === 'optic' ? W.opt : PLAIN[s]; o[s] = a && ATTACH[a]?.slot === s && fits(id, a) ? a : b || null } return o }
export function arm(id, att) {
  if (!WEAPONS[id]) id = FIRST.long; const W = WEAPONS[id], on = worn(id, att), A = { id, seenShot: 1, seen: 1, ...W, hit: W.hit.slice() }; for (const s in on) { const p = ATTACH[on[s]]; if (!p) continue; for (const k in p.x || {}) A[k] = (A[k] ?? 1) * p.x[k]; Object.assign(A, p.set) }
  A.mag = Math.max(1, Math.round(A.mag)); A.most = Math.round(A.most); A.on = on; A.key = id + ':' + SLOTS.map(([s]) => on[s] || '').join(); A.c = { ...BULLET, v0: A.v0, drag: A.drag, pierce: A.pierce, zero: id === 'baaz' || id === 'cheel' ? BULLET.zero : A.pel ? 25 : 50 }; return A
}
// what the bars of the workbench show, 0 to 1
export function bars(A) { const c = v => Math.max(.03, Math.min(1, v)); return { Harm: c(A.hit[0] * (A.pel || 1) / 1.6 + .2 * (A.hit[0] >= 1)), Reach: c((A.v0 / 620) * Math.exp(-A.drag * 260) * 1.17), 'Rate of fire': c(.075 / A.cyc + .04), Steadiness: c(1.15 - A.sway * .55 - A.aim * 60), 'Recoil control': c(1 - A.up * 22 - A.side * 22), 'Speed to aim': c(A.ads / 22), Quiet: c(1 - A.loud / 210), Rounds: c(A.mag / 50) } }
// is it unlocked? got: { mission: stars }, found: places. Gives null, or what is missing
export function locked(p, got = {}, found = [], guns = []) { const n = p.need; if (!n || guns.some(id => WEAPONS[id] === p)) return null; const T = Object.values(got).reduce((a, b) => a + (Array.isArray(b) ? b.reduce((x, y) => x + y, 0) : b || 0), 0); if (n.trek && !got[n.trek]) return { trek: n.trek }; if (n.stars && T < n.stars) return { stars: n.stars - T }; if (n.find && !found.includes(n.find)) return { find: n.find }; return null }
