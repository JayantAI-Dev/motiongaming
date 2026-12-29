// What happens, without any pictures: running, jumping, climbing, ropes, traps, things that chase you.
// G is plain data, so a robot can copy it and look ahead. The level (L, from build.js) never changes.
import { DIR } from './build.js?v=1';
export const DT = 1 / 120, HW = .27, TALL = 1.7, LOW = .82, REACH = 2.0;
export const V = { run: 5.3, acc: 34, air: 15, jump: 6.35, g: 16, climb: 2.0, shim: 1.8, roll: 7.0, rollT: .58, rope: 5.2 };
const cl = (x, a, b) => x < a ? a : x > b ? b : x, len = Math.hypot, SG = Math.sign;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function prep(L) { // a grid of blocks so that only near ones are asked
  const m = new Map(); L.cell = 4; for (const s of L.solids) { const e = s.mv ? Math.abs(s.mv.dx) + Math.abs(s.mv.dz) + 1 : s.base === 'crate' ? 12 : 0; for (let i = Math.floor((s.x0 - e - 1) / 4); i <= Math.floor((s.x1 + e + 1) / 4); i++) for (let j = Math.floor((s.z0 - e - 1) / 4); j <= Math.floor((s.z1 + e + 1) / 4); j++) { const k = i * 4096 + j; if (!m.has(k)) m.set(k, []); m.get(k).push(s) } } L.grid = m; return L;
}
const NONE = [];
export function newGame(L, o = {}) {
  const P = { x: L.route[0].x, y: L.route[0].y, z: L.route[0].z + 0, vx: 0, vy: 0, vz: 0, yaw: Math.atan2(...DIR[L.route[0].h]), st: 'run', t: 0, ground: 0, hp: o.hp || 3, inv: 0, coy: 0, buf: 0, rbuf: 0, on: -1, face: 0, hold: -1, no: -1, noT: 0, s: 0, ph: 0, top: 0, tip: 0 };
  const [dx, dz] = DIR[L.route[0].h]; P.x += dx * 1.2; P.z += dz * 1.2;
  return { t: 0, P, crum: L.solids.map(s => s.crumble ? -1 : 0), mv: L.solids.map(() => [0, 0, 0]), door: L.doors.map(() => ({ k: 0, open: false, T: 0 })), ropes: L.ropes.map(() => ({ x: 0, z: 0, vx: 0, vz: 0 })), crate: L.crates.map(() => 0), sink: L.crates.map(() => 0), lev: L.levers.map(() => 0), tile: L.tiles.map(() => -9), hz: L.haz.map(() => 0), coin: L.coins.map(() => 0), fire: L.fires.map(() => 0), cp: null, chase: L.chases.map(() => null), said: L.says.map(() => 0), relic: 0, took: 0, takeT: 0, n: 0, hurt: 0, falls: 0, jumps: 0, ev: [], over: 0, easy: o.easy || 0, prog: 0 };
}
export const copy = G => { const e = G.ev; G.ev = []; const c = structuredClone(G); G.ev = e; return c };
const ev = (G, k, o) => { if (G.ev.length < 60) G.ev.push({ k, ...o }) };

// where a block is now; null when it is not there
const bx = { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0 };
export function now(L, G, s, o = bx) {
  const i = s.i; let dx = 0, dy = 0, dz = 0; if (s.crumble && G.crum[i] > .75) return null; if (G.fell && G.fell[i]) return null;
  if (s.mv) { const m = G.mv[i]; dx = m[0]; dy = m[1]; dz = m[2] } else if (s.base === 'crate') { const c = L.crates.find(c => c.solid === i), d = G.crate[c.i]; dx = c.dx * d; dz = c.dz * d; dy = -G.sink[c.i] * 1.5 } else if (s.base === 'door') { const d = G.door.find((d, k) => L.doors[k] && L.doors[k].solid === i); dy = d.k * (s.y1 - s.y0 - .05); if (d.k > .97) return null }
  o.x0 = s.x0 + dx; o.x1 = s.x1 + dx; o.y0 = s.y0 + dy; o.y1 = s.y1 + dy; o.z0 = s.z0 + dz; o.z1 = s.z1 + dz; return o;
}
export const near = (L, x, z) => L.grid.get(Math.floor(x / 4) * 4096 + Math.floor(z / 4)) || NONE;
function hit(L, G, x, y, z, h, skip = -1, r = HW) { // first block that overlaps the body
  for (const s of near(L, x, z)) { if (s.i === skip) continue; if (x + r <= s.x0 - 9 || x - r >= s.x1 + 9) continue; const b = now(L, G, s); if (b && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && y + h > b.y0 + .001 && y < b.y1 - .001) return s } return null;
}
export function rampAt(L, x, z) { for (const r of L.ramps) if (x > r.x0 - .01 && x < r.x1 + .01 && z > r.z0 - .01 && z < r.z1 + .01) { const k = cl(((x - r.ox) * r.dx + (z - r.oz) * r.dz) / r.n, 0, 1); return { r, y: r.y - r.drop * k, k } } return null }
export function floorAt(L, G, x, y, z, r = HW * .9) { let best = -1e9, on = -1; for (const s of near(L, x, z)) { const b = now(L, G, s); if (b && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && b.y1 <= y + .02 && b.y1 > best) { best = b.y1; on = s.i } } const q = rampAt(L, x, z); if (q && q.y <= y + .35 && q.y > best) { best = q.y; on = -2 } return { y: best, on } }

// progress along the route
export function track(L, G) { const P = G.P, R = L.route; let i = G.n, best = 1e9, bi = i; for (let k = Math.max(0, i - 2); k < Math.min(R.length - 1, i + 5); k++) { const a = R[k], b = R[k + 1], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = dx * dx + dy * dy + dz * dz || 1, t = cl(((P.x - a.x) * dx + (P.y - a.y) * dy + (P.z - a.z) * dz) / l, 0, 1), d = (P.x - a.x - dx * t) ** 2 + (P.y - a.y - dy * t) ** 2 * .8 + (P.z - a.z - dz * t) ** 2 - (k > i ? .02 : k === i ? .01 : 0); if (d < best) { best = d; bi = k; G.nt = t } } G.n = bi; const a = R[bi], b = R[bi + 1]; P.s = a.s + (b.s - a.s) * G.nt; G.prog = Math.max(G.prog, P.s); return P.s }
export const routeAt = (L, s) => { const R = L.route; let i = 0; while (i < R.length - 2 && R[i + 1].s < s) i++; const a = R[i], b = R[i + 1], k = cl((s - a.s) / (b.s - a.s || 1), 0, 1); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, i, a, b } };

function set(P, st) { P.st = st; P.t = 0 }
export function hurt(L, G, why, fx = 0, fz = 0, dead = false) {
  const P = G.P; if (P.st === 'dead' || P.st === 'win' || G.over) return; if (P.inv > 0 && !dead) return;
  P.hp--; G.hurt++; ev(G, 'hurt', { why, x: P.x, y: P.y + 1, z: P.z }); if (dead) { G.falls++; die(G, why); return } if (P.hp <= 0) { die(G, why); return }
  P.inv = 1.5; const l = len(fx, fz) || 1; P.vx = fx / l * 4.2; P.vz = fz / l * 4.2; P.vy = 2.6; P.ground = 0; P.y += .02; P.no = P.hold; P.noT = .5; set(P, 'hurt');
}
function die(G, why) { set(G.P, 'dead'); G.P.why = why; ev(G, 'dead', { why }) }
export function respawn(L, G) { // back to the last fire
  const P = G.P, c = G.cp || { x: L.route[0].x, y: L.route[0].y, z: L.route[0].z, h: L.route[0].h, n: 0 }, [dx, dz] = DIR[c.h]; if (P.hp <= 0) { P.hp = 3; G.lost = (G.lost || 0) + 1 }
  Object.assign(P, { x: c.x + (c.n ? 0 : dx * 1.2), y: c.y + .01, z: c.z + (c.n ? 0 : dz * 1.2), vx: 0, vy: 0, vz: 0, yaw: Math.atan2(dx, dz), inv: 1.6, hold: -1, no: -1, on: -1, ground: 1, buf: 0, rbuf: 0 }); set(P, 'run'); G.n = c.n; track(L, G); G.prog = P.s;
  L.solids.forEach((s, i) => { if (s.crumble) G.crum[i] = -1 }); G.fell = null; L.chases.forEach((c, i) => { const g = G.chase[i]; if (g && !g.done) G.chase[i] = null }); G.tile = G.tile.map(() => -9); G.shots = []; L.crates.forEach((c, i) => { if (G.crate[i] < c.max - .05) G.crate[i] = 0 }); L.levers.forEach((q, i) => { if (q.T && G.door[q.door].T > 0) { G.door[q.door].T = 0; G.door[q.door].open = false; G.lev[i] = 0 } }); ev(G, 'back');
}

/* one step. I: { x, z: where to (world, length 0..1), jump, roll: pressed this step, hold: jump held } */
export function step(L, G, I) {
  if (G.over) return; const P = G.P, dt = DT; G.t += dt; P.t += dt; if (P.inv > 0) P.inv -= dt; if (P.noT > 0) { P.noT -= dt; if (P.noT <= 0) P.no = -1 }
  world(L, G, dt); if (P.st === 'dead') { if (P.t < 2) { P.vy -= V.g * dt; P.y += P.vy * dt * (P.why === 'fall' ? 1 : 0) } if (P.t > 1.35) respawn(L, G); return }
  if (P.st === 'win') { if (P.t > 1.6) { G.over = 1; ev(G, 'over') } return }
  if (P.st === 'take') { if (P.t > 1.5) { set(P, 'run') } return }
  if (P.st === 'lever') { const q = L.levers[P.hold]; P.yaw += wrap(Math.atan2(q.x - P.x, q.z - P.z) - P.yaw) * .1; if (P.t > .45 && !G.lev[P.hold]) { G.lev[P.hold] = 1; const d = G.door[q.door]; d.open = true; d.T = q.T * (1 + .25 * G.easy); ev(G, 'lever', { i: P.hold }) } if (P.t > .85) { P.hold = -1; set(P, 'run') } return }
  let ix = I.x || 0, iz = I.z || 0, im = len(ix, iz); if (im > 1) { ix /= im; iz /= im; im = 1 } if (I.jump) P.buf = .16; else if (P.buf > 0) P.buf -= dt; if (I.roll) P.rbuf = .16; else if (P.rbuf > 0) P.rbuf -= dt;
  const F = P.st; F === 'run' ? run(L, G, ix, iz, im, dt) : F === 'air' || F === 'hurt' ? air(L, G, ix, iz, im, dt, I) : F === 'roll' ? roll(L, G, ix, iz, dt) : F === 'hang' ? hang(L, G, ix, iz, im, dt) : F === 'pull' ? pull(L, G) : F === 'climb' ? climb(L, G, ix, iz, im, dt) : F === 'rope' ? rope(L, G, ix, iz, im, dt) : F === 'zip' ? zip(L, G, dt) : F === 'slide' ? slide(L, G, ix, iz, dt) : 0;
  if (P.st === 'dead') return; track(L, G); touch(L, G);
  const n = L.route[Math.min(L.route.length - 1, G.n + 1)], a = L.route[G.n]; if (P.y < Math.min(a.y, n.y) - 7 || P.y < L.bounds[1] - 3) hurt(L, G, 'fall', 0, 0, true);
}
function move(L, G, h) { // sideways, with steps
  const P = G.P, dt = DT; let r = 0; for (const a of ['x', 'z']) { const v = 'v' + a, d = P[v] * dt; if (!d) continue; P[a] += d; const s = hit(L, G, P.x, P.y, P.z, h); if (s) { const b = now(L, G, s, {}); if (P.ground && b.y1 - P.y <= .36 && !hit(L, G, P.x, b.y1 + .001, P.z, h)) { P.y = b.y1 + .001; continue } const k = b[a + (d > 0 ? '0' : '1')]; if (Math.abs(k - (P[a] - d)) < 1.2) P[a] = k - SG(d) * (HW + .0005); else P[a] -= d; r = s; P.bump = s.i; P.bax = a; P.bs = SG(d); P[v] = 0 } } return r;
}
function ride(L, G) { const P = G.P, s = L.solids[P.on]; if (s && s.mv) { const m = G.mv[s.i]; P.x += m[3] || 0; P.z += m[5] || 0; P.y += m[4] || 0 } }
function run(L, G, ix, iz, im, dt) {
  const P = G.P; ride(L, G); const S = L.solids[P.on], beam = S && S.beam, top = V.run * (beam ? .62 : 1) * (P.inv > 1 ? .8 : 1); let tx = ix * top, tz = iz * top;
  if (beam) { const ax = S.x1 - S.x0 > S.z1 - S.z0; if (ax) { tz = tz * .12 + ((S.z0 + S.z1) / 2 - P.z) * 5 } else tx = tx * .12 + ((S.x0 + S.x1) / 2 - P.x) * 5 }
  // a gentle walk stops at an edge
  if (im > 0 && im < .55) { const f = floorAt(L, G, P.x + ix / im * .4, P.y + .3, P.z + iz / im * .4, .05); if (f.y < P.y - .9) { tx = tz = 0; P.edge = .2 } }
  const k = Math.min(1, V.acc * dt / Math.max(.01, len(tx - P.vx, tz - P.vz))); P.vx += (tx - P.vx) * k; P.vz += (tz - P.vz) * k; const sp = len(P.vx, P.vz); if (sp > .3 && im > .05) P.yaw += wrap(Math.atan2(P.vx, P.vz) - P.yaw) * (1 - Math.exp(-14 * dt)); P.ph += sp * dt;
  const b = move(L, G, TALL); if (b && b.base === 'crate' && im > .4) { const c = L.crates.find(c => c.solid === b.i); const d = ix * c.dx + iz * c.dz; if (d > .6 && P.bax === (c.dx ? 'x' : 'z') && G.crate[c.i] < c.max) { const m = Math.min(1.5 * dt, c.max - G.crate[c.i]); G.crate[c.i] += m; P.x += c.dx * m; P.z += c.dz * m; P.ph += m; P.push = .12; if (G.crate[c.i] >= c.max - 1e-6) { const e = G.door[c.door]; e.open = true; ev(G, 'plate', { i: c.i }) } } } if (P.push > 0) P.push -= dt; if (P.edge > 0) P.edge -= dt;
  const f = floorAt(L, G, P.x, P.y + .36, P.z); if (f.y > P.y - .38 && f.y > -1e8) { P.y = f.y; P.on = f.on; P.ground = 1; P.coy = .13; if (f.on === -2) { set(P, 'slide'); ev(G, 'slide'); return } if (S && S.crumble && G.crum[S.i] < 0) { G.crum[S.i] = 0; ev(G, 'crack', { x: P.x, y: P.y, z: P.z }) } }
  else { P.coy -= dt; P.on = -1; if (P.coy <= 0 || P.buf <= 0 && P.coy < .1) { P.ground = 0; P.vy = 0; set(P, 'air'); return } }
  // a block to climb in front
  if (b && b.climb && im > .3 && !(P.push > 0)) { if (grabWall(L, G, ix, iz)) return }
  if (P.buf > 0) { jump(L, G, ix, iz, im); return }
  if (P.rbuf > 0) { P.rbuf = 0; const l = im > .2 ? im : 0; P.vx = (l ? ix / l : Math.sin(P.yaw)) * V.roll; P.vz = (l ? iz / l : Math.cos(P.yaw)) * V.roll; P.yaw = Math.atan2(P.vx, P.vz); set(P, 'roll'); ev(G, 'roll') }
}
function jump(L, G, ix, iz, im, up = V.jump) {
  const P = G.P; P.buf = 0; P.coy = 0; P.ground = 0; P.vy = up; P.on = -1; P.y += .01; P.cap = 0; G.jumps++; set(P, 'air'); ev(G, 'jump');
  // bend the leap a little towards the way on, so that a thumb need not be exact
  const R = L.route, a = R[G.n], b = R[G.n + 1]; if (im > .5) { let bx = null; for (let k = G.n + 1; k < Math.min(R.length, G.n + 4); k++) { const q = R[k], dx = q.x - P.x, dz = q.z - P.z, d = len(dx, dz); if (d < 1.2 || d > 9) continue; const c = (dx * ix + dz * iz) / d / im; if (c > .86) { bx = [dx / d, dz / d]; break } } const sp = Math.max(len(P.vx, P.vz), V.run * im * .92), u = bx ? [ix / im * .35 + bx[0] * .65, iz / im * .35 + bx[1] * .65] : [ix / im, iz / im], l = len(...u); P.vx = u[0] / l * sp; P.vz = u[1] / l * sp; P.yaw = Math.atan2(P.vx, P.vz);
    for (const q of [a, b]) if (q && q.act === 'zip') { const z = L.zips[q.zip], l = len(z.b[0] - z.a[0], z.b[2] - z.a[2]), ux = (z.b[0] - z.a[0]) / l, uz = (z.b[2] - z.a[2]) / l, on = Math.max(0, (P.x - z.a[0]) * ux + (P.z - z.a[2]) * uz), cx = z.a[0] + ux * (on + 1.6) - P.x, cz = z.a[2] + uz * (on + 1.6) - P.z, d = len(cx, cz); if (d < 4.5 && (cx * ix + cz * iz) / d / im > .5) { P.vx = cx / d * V.run; P.vz = cz / d * V.run; break } }
    for (const q of [a, b]) if (q && q.act === 'ferry') { const m = L.solids[q.mover], o = G.mv[q.mover], cx = (m.x0 + m.x1) / 2 + o[0] + (o[3] || 0) * 60 - P.x, cz = (m.z0 + m.z1) / 2 + o[2] + (o[5] || 0) * 60 - P.z, d = len(cx, cz); if (d > .3 && d < 4.4 && (cx * ix + cz * iz) / d / im > .7) { P.cap = cl(d / .8, .8, V.run); P.vx = cx / d * P.cap; P.vz = cz / d * P.cap; break } } }
}
function air(L, G, ix, iz, im, dt, I) {
  const P = G.P, h = P.st === 'hurt'; if (h && P.t > .55) set(P, 'air'); const c = h ? .1 : 1; P.vy -= V.g * dt * (P.vy > 0 && !I.hold && P.t > .12 && !P.sw && !h ? 1.55 : 1); if (P.vy < -17) P.vy = -17;
  const tx = ix * (P.cap || V.run), tz = iz * (P.cap || V.run), sp = len(P.vx, P.vz), a = V.air * dt * c * (im > .1 ? 1 : .15); const dx = tx - P.vx, dz = tz - P.vz, d = len(dx, dz); if (d > .01 && !(P.sw && im < .1)) { const k = Math.min(1, a / d) * (sp > V.run && (tx * P.vx + tz * P.vz) > 0 ? .25 : 1); P.vx += dx * k; P.vz += dz * k } if (sp > 1) P.yaw += wrap(Math.atan2(P.vx, P.vz) - P.yaw) * (h ? 0 : 1 - Math.exp(-6 * dt));
  if (P.coy > 0 && P.buf > 0) return jump(L, G, ix, iz, im);
  const vx0 = P.vx, vz0 = P.vz, b = move(L, G, TALL), oy = P.y; P.y += P.vy * dt;
  if (P.vy > 0) { const s = hit(L, G, P.x, P.y, P.z, TALL); if (s) { P.y = oy; P.vy = 0 } }
  else { const f = floorAt(L, G, P.x, Math.max(oy, P.y) + .05, P.z); if (P.y <= f.y) { const v = P.vy; P.y = f.y; P.on = f.on; P.ground = 1; P.vy = 0; P.sw = 0; P.coy = .13; if (f.on === -2) { set(P, 'slide'); ev(G, 'slide') } else { set(P, 'run'); P.land = Math.min(1, -v / 13); ev(G, 'land', { v: -v }) } return } }
  if (h) return;
  // ropes and lines within reach
  for (let i = 0; i < L.ropes.length; i++) { if (P.no === 100 + i) continue; const r = L.ropes[i], q = G.ropes[i], hy = P.y + REACH - .05; if (hy > r.y - .5 || hy < r.y - r.len - .5) continue; const l = r.y - hy, k = l / r.len, d = len(P.x - r.x - q.x * k, P.z - r.z - q.z * k); if (d < .85) { P.hold = i; P.rl = cl(l, 1.6, r.len - .1); const sp = len(P.vx, P.vz); P.rx = P.x - r.x; P.rz = P.z - r.z; P.rvx = P.vx * 1.08; P.rvz = P.vz * 1.08; P.sw = 0; set(P, 'rope'); ev(G, 'rope', { x: P.x, y: hy, z: P.z }); return } }
  for (let i = 0; i < L.zips.length; i++) { if (P.no === 200 + i) continue; const z = L.zips[i], dx = z.b[0] - z.a[0], dz = z.b[2] - z.a[2], l2 = dx * dx + dz * dz, k = ((P.x - z.a[0]) * dx + (P.z - z.a[2]) * dz) / l2; if (k < 0 || k > .85) continue; const y = z.a[1] + (z.b[1] - z.a[1]) * k; if (Math.abs(P.y + REACH - y) < .85 && len(P.x - z.a[0] - dx * k, P.z - z.a[2] - dz * k) < 1) { P.hold = i; P.zk = k; P.zv = 5; set(P, 'zip'); ev(G, 'zip'); return } }
  if (P.t > .08) { let fx = ix, fz = iz; if (im < .3) { fx = vx0; fz = vz0 } if (len(fx, fz) > .3) { if (ledge(L, G, fx, fz)) return; if (P.vy < 4.5 && grabWall(L, G, fx, fz)) return } }
}
// hands on an edge
function ledge(L, G, fx, fz) {
  const P = G.P; for (const [nx, nz] of Math.abs(fx) > Math.abs(fz) ? [[SG(fx), 0], [0, SG(fz)]] : [[0, SG(fz)], [SG(fx), 0]]) { if (!nx && !nz || (nx ? Math.abs(fx) : Math.abs(fz)) < .35 * len(fx, fz)) continue;
    for (const s of near(L, P.x + nx * .5, P.z + nz * .5)) { if (s.nog || s.i === P.no || s.crumble && G.crum[s.i] > .75) continue; const b = now(L, G, s, {}); if (!b) continue; const top = b.y1 - P.y; if (top < .5 || top > 2.25 || top > 1.3 && P.vy > 3.6) continue; const g = nx ? (nx > 0 ? b.x0 - P.x : P.x - b.x1) : nz > 0 ? b.z0 - P.z : P.z - b.z1; if (g < -.05 || g > .52) continue; if (nx ? P.z < b.z0 - .12 || P.z > b.z1 + .12 : P.x < b.x0 - .12 || P.x > b.x1 + .12) continue;
      const ex = P.x + nx * (g + .35), ez = P.z + nz * (g + .35); if (hit(L, G, ex, b.y1 + .02, ez, 1.0, s.i, .2)) continue; if (floorAt(L, G, P.x, P.y + .05, P.z).y > P.y - .25 && top < 1.3 && P.vy < 0) continue;
      P.hold = s.i; P.nx = nx; P.nz = nz; P.top = b.y1; P.yaw = Math.atan2(nx, nz); P.vx = P.vy = P.vz = 0; P.sw = 0; if (nx) { P.x = (nx > 0 ? b.x0 : b.x1) - nx * (HW + .06); P.z = cl(P.z, b.z0 + Math.min(.3, (b.z1 - b.z0) / 2), b.z1 - Math.min(.3, (b.z1 - b.z0) / 2)) } else { P.z = (nz > 0 ? b.z0 : b.z1) - nz * (HW + .06); P.x = cl(P.x, b.x0 + Math.min(.3, (b.x1 - b.x0) / 2), b.x1 - Math.min(.3, (b.x1 - b.x0) / 2)) }
      if (s.crumble && G.crum[s.i] < 0) G.crum[s.i] = 0; if (top < 1.35) { startPull(G, .42); ev(G, 'mantle') } else { P.y = b.y1 - REACH; set(P, 'hang'); ev(G, 'grab', { x: P.x + nx * .3, y: P.top, z: P.z + nz * .3 }) } return true } } return false;
}
function startPull(G, T) { const P = G.P; P.py = P.y; P.px = P.x; P.pz = P.z; P.pT = T; set(P, 'pull') }
function pull(L, G) { const P = G.P, k = Math.min(1, P.t / P.pT), s = L.solids[P.hold], b = s && now(L, G, s, {}); if (!b) { set(P, 'air'); return } const u = cl(k / .7, 0, 1), f = cl((k - .45) / .55, 0, 1); P.y = P.py + (P.top - P.py) * (u * u * (3 - 2 * u)); P.x = P.px + P.nx * .66 * f; P.z = P.pz + P.nz * .66 * f; if (k >= 1) { P.y = P.top; P.on = P.hold; P.hold = -1; P.ground = 1; P.coy = .13; set(P, 'run') } }
function hang(L, G, ix, iz, im, dt) {
  const P = G.P, s = L.solids[P.hold], b = s && now(L, G, s, {}); if (!b) { P.hold = -1; set(P, 'air'); return } if (s.mv) { const m = G.mv[s.i]; P.x += m[3] || 0; P.z += m[5] || 0 } P.top = b.y1; P.y = b.y1 - REACH; const f = ix * P.nx + iz * P.nz, t = P.nx ? iz : ix, a = P.nx ? 'z' : 'x', v = Math.abs(t) > .35 && Math.abs(t) > Math.abs(f) ? SG(t) * V.shim : 0; P.sh = v; if (v) { const o = P[a]; P[a] = cl(P[a] + v * dt, b[a + '0'] + .2, b[a + '1'] - .2); P.ph += Math.abs(P[a] - o); if (P[a] === o) P.sh = 0 }
  if (P.buf > 0 && P.t > .12) { P.buf = 0; if (f < -.4 || Math.abs(t) > .75 && f < .3) return leap(G, ix, iz); startPull(G, .62); return } if (P.rbuf > 0) { P.rbuf = 0; return drop(G) } if (f > .5 && P.t > .22) startPull(G, .62);
}
function leap(G, ix, iz) { const P = G.P; P.cap = 0; const l = len(ix, iz) || 1; P.no = P.hold; P.noT = .45; P.hold = -1; P.vx = ix / l * V.run; P.vz = iz / l * V.run; P.vy = V.jump * .95; P.yaw = Math.atan2(P.vx, P.vz); set(P, 'air'); ev(G, 'jump') }
function drop(G) { const P = G.P; P.no = P.hold; P.noT = .4; P.hold = -1; P.vx = -P.nx * .8; P.vz = -P.nz * .8; P.vy = 0; set(P, 'air') }
// vines, roots and carved holds
const FB = { 1: [0, 1], 2: [1, 0], 4: [0, -1], 8: [-1, 0] };
function grabWall(L, G, fx, fz) {
  const P = G.P, l = len(fx, fz); for (const s of near(L, P.x + fx / l * .4, P.z + fz / l * .4)) { if (!s.climb || s.i === P.no) continue; const [ax, az] = FB[s.climb], nx = -ax, nz = -az; if ((fx * nx + fz * nz) / l < .5) continue; const b = now(L, G, s, {}); if (!b) continue; const g = nx ? (nx > 0 ? b.x0 - P.x : P.x - b.x1) : nz > 0 ? b.z0 - P.z : P.z - b.z1; if (g < -.05 || g > .5) continue; if (nx ? P.z < b.z0 + .05 || P.z > b.z1 - .05 : P.x < b.x0 + .05 || P.x > b.x1 - .05) continue; if (P.y + 1.2 > b.y1 || P.y + 1.6 < b.y0) continue;
    P.hold = s.i; P.nx = nx; P.nz = nz; P.yaw = Math.atan2(nx, nz); P.vx = P.vy = P.vz = 0; P.ground = 0; P.sw = 0; P.on = -1; if (nx) P.x = (nx > 0 ? b.x0 : b.x1) - nx * (HW + .08); else P.z = (nz > 0 ? b.z0 : b.z1) - nz * (HW + .08); P.y += .02; P.cy = 0; set(P, 'climb'); ev(G, 'climb'); return true } return false;
}
function climb(L, G, ix, iz, im, dt) {
  const P = G.P, s = L.solids[P.hold], b = s && now(L, G, s, {}); if (!b) { P.hold = -1; set(P, 'air'); return } const f = ix * P.nx + iz * P.nz, a = P.nx ? 'z' : 'x', t = P.nx ? iz : ix; let vu = Math.abs(f) > .3 ? f : 0, vs = Math.abs(t) > .3 ? t : 0; if (P.lp > 0) { P.lp -= dt; vu = 2.6; vs = 0 } const oy = P.y, oa = P[a]; P.y += vu * V.climb * dt; P[a] = cl(P[a] + vs * V.climb * dt, b[a + '0'] + .28, b[a + '1'] - .28); if (P.y < b.y0 - .4) P.y = b.y0 - .4; const o = hit(L, G, P.x, P.y, P.z, TALL, s.i, .2); if (o) { P[a] = oa; if (hit(L, G, P.x, P.y, P.z, TALL, s.i, .2)) P.y = oy } P.cu = (P.y - oy) / dt; P.cs = (P[a] - oa) / dt; P.ph += Math.abs(P.y - oy) + Math.abs(P[a] - oa); if (Math.floor(P.ph / .55) !== Math.floor((P.ph - Math.abs(P.y - oy) - Math.abs(P[a] - oa)) / .55)) ev(G, 'hand');
  if (s.base === 'wall' && Math.abs(vs) > .3 && P.s > s.s - 2.9 && P.t > .3) { const f2 = floorAt(L, G, P.x, P.y + .2, P.z, .12), f3 = floorAt(L, G, P.x + (a === 'x' ? SG(vs) * .5 : 0), P.y + .2, P.z + (a === 'z' ? SG(vs) * .5 : 0), .1); if (f2.y > P.y - 2.7 && f3.y > P.y - 2.7) { P.no = s.i; P.noT = .6; P.hold = -1; P.vx = P.vz = 0; P[a === 'x' ? 'vx' : 'vz'] = vs * V.climb; P.vy = 0; set(P, 'air'); return } } // over the far bank: down
  if (P.y + REACH >= b.y1 && !s.nog) { P.top = b.y1; P.y = b.y1 - REACH; if (vu > .1) { startPull(G, .62) } } const fl = floorAt(L, G, P.x, P.y + .2, P.z, .12), e = Math.abs(vs) > .3 && !(vu > .3) ? floorAt(L, G, P.x + (a === 'x' ? SG(vs) * .9 : 0), P.y + .2, P.z + (a === 'z' ? SG(vs) * .9 : 0), .1).y : -99; if (P.t > .25 && fl.on !== s.i && (vu < 0 && fl.y > P.y - .12 || fl.y > P.y - .75 && e > P.y - .75)) { P.y = fl.y; P.hold = -1; P.no = s.i; P.noT = .5; P.on = fl.on; P.ground = 1; P.coy = .13; set(P, 'run'); return }
  if (P.buf > 0 && P.t > .15) { P.buf = 0; if (f < -.35 || Math.abs(t) > .8 && f < .3) return leap(G, ix - P.nx * .15, iz - P.nz * .15); if (im < .3) return leap(G, -P.nx, -P.nz); if (!(P.lp > 0)) { P.lp = .30; ev(G, 'heave') } } if (P.rbuf > 0) { P.rbuf = 0; drop(G) }
}
function rope(L, G, ix, iz, im, dt) {
  const P = G.P, r = L.ropes[P.hold], q = G.ropes[P.hold], l = P.rl, d2 = P.rx * P.rx + P.rz * P.rz, h = Math.sqrt(Math.max(.05, l * l - d2)); // a pendulum on a string, pushed along with the legs
  const g = 13; let ax = -g * P.rx * h / (l * l), az = -g * P.rz * h / (l * l); const sw = len(P.rvx, P.rvz), al = sw > .2 ? (P.rvx * ix + P.rvz * iz) / sw : 1; ax += ix * V.rope * (al > -.2 ? 1 : .35); az += iz * V.rope * (al > -.2 ? 1 : .35); P.rvx += ax * dt; P.rvz += az * dt; const k = Math.exp(-.16 * dt); P.rvx *= k; P.rvz *= k; P.rx += P.rvx * dt; P.rz += P.rvz * dt; const m = l * .82, dd = len(P.rx, P.rz); if (dd > m) { P.rx *= m / dd; P.rz *= m / dd; P.rvx *= .5; P.rvz *= .5 }
  const H = Math.sqrt(l * l - P.rx * P.rx - P.rz * P.rz), ox = P.x, oz = P.z; P.x = r.x + P.rx; P.z = r.z + P.rz; P.y = r.y - H - REACH + .05; q.x = P.rx / l * r.len; q.z = P.rz / l * r.len; q.vx = P.rvx; q.vz = P.rvz; if (im > .3) P.yaw += wrap(Math.atan2(ix, iz) - P.yaw) * .04;
  const s = hit(L, G, P.x, P.y, P.z, TALL); if (s) { P.rx = ox - r.x; P.rz = oz - r.z; P.rvx *= -.3; P.rvz *= -.3; P.x = ox; P.z = oz }
  if (P.buf > 0 && P.t > .15) { P.buf = 0; P.no = 100 + P.hold; P.noT = .8; P.hold = -1; const up = P.rvx * P.rx + P.rvz * P.rz > 0 ? sw * dd / l : 0; P.vx = P.rvx * 1.0 + ix * 1.6; P.vz = P.rvz * 1.0 + iz * 1.6; const v = len(P.vx, P.vz); if (v > 8) { P.vx *= 8 / v; P.vz *= 8 / v } P.vy = 4.7 + up * .35; P.yaw = v > 1 ? Math.atan2(P.vx, P.vz) : P.yaw; P.sw = 1; P.cap = 0; set(P, 'air'); ev(G, 'jump') } else if (P.rbuf > 0) { P.rbuf = 0; P.no = 100 + P.hold; P.noT = .8; P.hold = -1; P.vx = P.rvx; P.vz = P.rvz; P.vy = 0; set(P, 'air') }
}
function zip(L, G, dt) { const P = G.P, z = L.zips[P.hold], dx = z.b[0] - z.a[0], dy = z.b[1] - z.a[1], dz = z.b[2] - z.a[2], l = Math.hypot(dx, dy, dz); P.zv = Math.min(11, P.zv + 7 * dt); P.zk += P.zv * dt / l; P.x = z.a[0] + dx * P.zk; P.y = z.a[1] + dy * P.zk - REACH - .1; P.z = z.a[2] + dz * P.zk; P.yaw = Math.atan2(dx, dz); if (P.zk >= .985 || P.buf > 0 && P.t > .2 || P.rbuf > 0) { const j = P.zk < .985; P.buf = P.rbuf = 0; P.no = 200 + P.hold; P.noT = 1; P.hold = -1; P.vx = dx / l * (j ? 6 : 5.4); P.vz = dz / l * (j ? 6 : 5.4); P.vy = j ? 4 : 1; set(P, 'air'); ev(G, 'zipoff') } }
function slide(L, G, ix, iz, dt) {
  const P = G.P, q = rampAt(L, P.x, P.z); if (!q) { const f = floorAt(L, G, P.x, P.y + .4, P.z); if (f.y > P.y - .5) { P.y = f.y; P.on = f.on; set(P, 'run') } else { P.vy = 0; P.ground = 0; set(P, 'air') } return } const r = q.r, rx = -r.dz, rz = r.dx, st = ix * rx + iz * rz, f = ix * r.dx + iz * r.dz; let v = P.vx * r.dx + P.vz * r.dz, u = P.vx * rx + P.vz * rz; v += (8.6 + f * 1.8 - v) * (1 - Math.exp(-1.8 * dt)); u += (st * 5 - u) * (1 - Math.exp(-7 * dt)); P.vx = r.dx * v + rx * u; P.vz = r.dz * v + rz * u; P.lean = u / 5; P.x += P.vx * dt; P.z += P.vz * dt; const o = (P.x - r.ox) * rx + (P.z - r.oz) * rz, m = r.w / 2 - .35; if (Math.abs(o) > m) { const e = o - SG(o) * m; P.x -= rx * e; P.z -= rz * e } const b = hit(L, G, P.x, P.y + .3, P.z, .9); if (b && b.s > r.s - 1) { P.x -= P.vx * dt; P.z -= P.vz * dt } P.y = (rampAt(L, P.x, P.z) || q).y; P.yaw = Math.atan2(P.vx, P.vz); P.ph += v * dt; if (P.buf > 0) { P.buf = 0; P.vy = 5; P.y += .1; P.ground = 0; P.sw = 1; P.cap = 0; set(P, 'air'); ev(G, 'jump') }
}
function roll(L, G, ix, iz, dt) { const P = G.P; ride(L, G); const k = P.t / V.rollT, v = V.roll * (k > .75 ? .75 : 1), l = len(P.vx, P.vz) || 1; P.vx = P.vx / l * v + ix * .02; P.vz = P.vz / l * v + iz * .02; P.ph += v * dt; move(L, G, LOW); const f = floorAt(L, G, P.x, P.y + .36, P.z); if (f.y > P.y - .38) { P.y = f.y; P.on = f.on; if (f.on === -2) return set(P, 'slide') } else { P.ground = 0; P.vy = 0; return set(P, 'air') } if (P.buf > 0 && k > .35 && !hit(L, G, P.x, P.y + .02, P.z, TALL)) return jump(L, G, ix, iz, len(ix, iz)); if (k >= 1) { if (hit(L, G, P.x, P.y + .02, P.z, TALL)) { P.t = V.rollT * .6; return } set(P, 'run') } }

export const tall = P => P.st === 'roll' || P.st === 'slide' ? LOW : TALL;
// ---- traps. Each one is a function of time, so that you can learn it.
const fr = (t, T, ph) => { const k = ((t / T + ph) % 1 + 1) % 1; return k };
export function trap(h, G) { // what a trap is doing now
  const e = 1 + .12 * G.easy, T = h.T * e, k = fr(G.t, T, h.ph); switch (h.k) {
    case 'blade': { const a = Math.sin(k * Math.PI * 2) * h.amp; return { a, off: Math.sin(a) * h.top, y: h.top + .25 - Math.cos(a) * h.top } }
    case 'spikes': { const u = k < .45 ? 0 : k < .62 ? .12 : k < .68 ? .12 + (k - .62) / .06 * .88 : k < .92 ? 1 : 1 - (k - .92) / .08; return { u, warn: k >= .45 && k < .62 } }
    case 'arm': return { a: k * Math.PI * 2 * (h.dir || 1) };
    case 'crush': { const u = k < .5 ? 0 : k < .62 ? -.03 * Math.sin((k - .5) * 300) : k < .68 ? (k - .62) / .06 : k < .82 ? 1 : 1 - (k - .82) / .18; return { u: Math.max(0, u), warn: k >= .5 && k < .64, shake: k >= .5 && k < .62 } }
    case 'jaws': { const u = k < .5 ? 0 : k < .62 ? .06 : k < .67 ? .06 + (k - .62) / .05 * .94 : k < .8 ? 1 : 1 - (k - .8) / .2; return { u, warn: k >= .5 && k < .64 } }
    case 'flame': { const on = h.on / h.T, q = k < 1 - on ? 0 : 1; return { u: q, warn: k > 1 - on - .16 && !q, k: q ? (k - 1 + on) / on : 0 } }
    case 'fist': { const u = k < .42 ? 0 : k < .66 ? .05 : k < .71 ? .05 + (k - .66) / .05 * .95 : k < .86 ? 1 : 1 - (k - .86) / .14; return { u, warn: k >= .42 && k < .68 } }
  } return {};
}
function world(L, G, dt) {
  const P = G.P;
  for (const i of L.movers) { const s = L.solids[i], m = G.mv[i], k = fr(G.t, s.mv.T, s.mv.ph), u = k < .1 ? 0 : k < .45 ? (k - .1) / .35 : k < .6 ? 1 : k < .95 ? 1 - (k - .6) / .35 : 0, q = u * u * (3 - 2 * u), nx = s.mv.dx * q, ny = s.mv.dy * q, nz = s.mv.dz * q; G.mv[i] = [nx, ny, nz, nx - m[0], ny - m[1], nz - m[2]] }
  for (const s of L.solids) if (s.crumble) { const c = G.crum[s.i]; if (c >= 0) { G.crum[s.i] = c + dt / (1 + .3 * G.easy); if (c <= .75 && G.crum[s.i] > .75) ev(G, 'fallen', { x: (s.x0 + s.x1) / 2, y: s.y1, z: (s.z0 + s.z1) / 2 }); if (c > 4.5 && !(P.x > s.x0 - .5 && P.x < s.x1 + .5 && P.z > s.z0 - .5 && P.z < s.z1 + .5 && P.y < s.y1 + .1 && P.y > s.y0 - 2.4)) G.crum[s.i] = -1 } }
  L.crates.forEach((c, i) => { if (G.crate[i] >= c.max - 1e-6 && G.sink[i] < 1) { if (!G.sink[i]) ev(G, 'slab', { x: P.x, y: P.y, z: P.z }); G.sink[i] = Math.min(1, G.sink[i] + dt / 1.1) } }); // the plate goes down and takes the block with it
  G.door.forEach((d, i) => { if (!d) return; if (d.T > 0) { d.T -= dt; if (d.T <= 0) { d.open = false; L.levers.forEach((q, j) => { if (q.door === i) G.lev[j] = 0 }); ev(G, 'shut', { i }) } } const o = d.k; d.k = cl(d.k + (d.open ? dt / .9 : -dt / .5), 0, 1); if (o === 0 && d.k > 0) ev(G, 'door', { i }) });
  L.ropes.forEach((r, i) => { if (P.st === 'rope' && P.hold === i) return; const q = G.ropes[i], w = 12 / r.len; q.vx += -q.x * w * dt; q.vz += -q.z * w * dt; q.vx *= 1 - .5 * dt; q.vz *= 1 - .5 * dt; q.x += q.vx * dt; q.z += q.vz * dt });
  if (P.st === 'dead' || P.st === 'win') return; const h = tall(P);
  for (const z of L.haz) { const dx = P.x - z.x, dz = P.z - z.z; if (Math.abs(dx) + Math.abs(dz) > 14 || Math.abs(P.y - z.y) > 9) continue; const [fx, fz] = DIR[z.h], f = dx * fx + dz * fz, r = -dx * fz + dz * fx, y = P.y - z.y, q = trap(z, G); let b = 0;
    switch (z.k) {
      case 'blade': b = Math.abs(f) < HW + .12 && Math.abs(r - q.off) < HW + .55 && y < q.y + 1.0 && y + h > q.y - .05; break;
      case 'spikes': b = q.u > .5 && Math.abs(f) < z.l / 2 + .1 && Math.abs(r) < z.w / 2 && y < z.up * q.u * .8 && y > -1; break;
      case 'arm': { const ca = Math.cos(q.a), sa = Math.sin(q.a), al = f * ca + r * sa, ac = -f * sa + r * ca; b = Math.abs(al) < z.len && Math.abs(al) > .4 && Math.abs(ac) < HW + .16 && (z.lift < .9 ? y < z.lift + .05 && y > -1 : y + h > z.lift - .1 && y < z.lift + .4); break }
      case 'crush': b = q.u > .35 && q.u < 1 && !(q.u < .97 && fr(G.t, z.T * (1 + .12 * G.easy), z.ph) > .82) && Math.abs(f) < z.l / 2 + .15 && Math.abs(r) < z.w / 2 && y < 3 && y > -1; if (q.u >= 1 && Math.abs(f) < z.l / 2 + HW && Math.abs(r) < z.w / 2 + HW && y < 2) { const e = z.l / 2 + HW + .01; P.x += fx * (SG(f) * e - f); P.z += fz * (SG(f) * e - f) } break;
      case 'jaws': b = q.u > .4 && Math.abs(f) < z.l / 2 + .1 && Math.abs(r) < z.w / 2 + .3 && y < 3.4 && y > -1 && (q.u >= .99 || Math.abs(r) > z.w / 2 * (1 - q.u) - .2); break;
      case 'flame': b = q.u > 0 && q.k > .08 && len(f, r) < .75 && y < 2.8 && y > -1; break;
      case 'fist': b = q.u > .3 && q.u <= 1 && fr(G.t, z.T * (1 + .12 * G.easy), z.ph) < .76 && Math.abs(f) < z.l / 2 + .1 && Math.abs(r) < z.w / 2 + .1 && y < 3 && y > -1; break;
    } if (b) { const s = z.k === 'blade' ? 0 : 1; hurt(L, G, z.k, z.k === 'blade' ? -fx * 1 + fz * SG(Math.cos(G.t)) * .2 : SG(f || -1) * fx, z.k === 'blade' ? -fz : SG(f || -1) * fz) } const e = q.warn ? 1 : q.u > .95 ? 2 : 0; if (e !== G.hz[z.i]) { G.hz[z.i] = e; if (e) ev(G, e === 1 ? 'warn' : 'slam', { t: z.k, x: z.x, y: z.y, z: z.z }) } }
  // loose tiles and the darts they set free
  for (const t of L.tiles) { const dx = P.x - t.x, dz = P.z - t.z, [fx, fz] = DIR[t.h], f = dx * fx + dz * fz, r = -dx * fz + dz * fx, q = G.tile[t.i], a = G.t - q; if (P.ground && Math.abs(f) < .5 && Math.abs(r) < t.w / 2 && Math.abs(P.y - t.y) < .4 && a > 3) { G.tile[t.i] = G.t; ev(G, 'click', { x: t.x, y: t.y, z: t.z }) } else if (a > .5 && a < .95) { const u = (a - .5) / .45, rr = (u * 2 - 1) * 5, ff = f - t.f, y = P.y - t.y; if (a - dt <= .5) ev(G, 'darts', { x: t.x, y: t.y, z: t.z }); if (Math.abs(ff) < .55 + .5 && Math.abs(r - rr) < .4 && (t.lift < .8 ? y < t.lift && y > -1 : y + h > t.lift - .12 && y < t.lift + .3)) hurt(L, G, 'darts', -fx, -fz) } }
  L.chases.forEach((c, i) => chase(L, G, c, i, dt));
}
function chase(L, G, c, i, dt) {
  const P = G.P; let g = G.chase[i]; if (!g) { if (P.s < c.at || P.st === 'dead' || P.s > c.s1 || c.after && !G.took) return; g = G.chase[i] = { s: c.s0, y: c.y0, t: 0, done: 0 }; ev(G, 'chase', { t: c.k }) } if (g.done) return; g.t += dt; const lead = P.s - g.s, e = 1 - .08 * G.easy;
  if (c.k === 'boulder' || c.k === 'fall') { if (g.t > (c.wait || .8)) g.s += c.v * e * (lead > 13 ? 1.9 : lead > 9 ? 1.3 : lead < 4 ? .86 : 1) * dt; if (g.s >= c.s1) { g.done = 1; ev(G, 'calm', { t: c.k }); return }
    if (c.k === 'fall') { if (!G.fell) G.fell = {}; for (const s of L.solids) if (s.s < g.s && s.s > c.s0 - 14 && !G.fell[s.i] && s.base !== 'wall' && s.base !== 'door') { G.fell[s.i] = G.t; ev(G, 'fallen', { x: (s.x0 + s.x1) / 2, y: s.y1, z: (s.z0 + s.z1) / 2, big: 1 }) } }
    else if (lead < 1.7 && lead > -3) { const q = routeAt(L, g.s); if (len(q.x - P.x, q.z - P.z) < 1.9 && Math.abs(q.y + 1.3 - P.y - .8) < 2.4) hurt(L, G, 'boulder', 0, 0, true) } }
  else { const top = c.y1, d = P.y - g.y; if (g.t > (c.wait || 1)) g.y += c.v * e * (d > 9 ? 2.4 : d > 6 ? 1.3 : d < 2.2 ? .7 : 1) * dt; if (P.s >= c.s1) { g.done = 1; ev(G, 'calm', { t: c.k }) } if (top !== undefined && g.y > top) g.y = top; if (P.y + .45 < g.y) hurt(L, G, c.k, 0, 0, true) }
}
function touch(L, G) {
  const P = G.P, y = P.y + .9; for (let i = 0; i < L.coins.length; i++) { if (G.coin[i]) continue; const c = L.coins[i]; if (Math.abs(c.x - P.x) < .75 && Math.abs(c.z - P.z) < .75 && Math.abs(c.y - y) < 1.25) { G.coin[i] = 1; ev(G, 'coin', { i, x: c.x, y: c.y, z: c.z }) } }
  if (L.relic && !G.relic && Math.hypot(L.relic.x - P.x, L.relic.y - y, L.relic.z - P.z) < 1.1) { G.relic = 1; ev(G, 'relic', L.relic) }
  for (const f of L.fires) if (!G.fire[f.i] && Math.abs(P.s - f.s) < 1.4 && Math.abs(P.y - f.y) < 1.2) { G.fire[f.i] = 1; G.cp = { x: f.px, y: f.py, z: f.pz, h: f.h, n: G.n }; if (P.hp < 3) P.hp++; ev(G, 'fire', { i: f.i }) }
  for (const s of L.says) if (!G.said[s.i] && P.s >= s.s && P.s < s.s + 14) { G.said[s.i] = 1; ev(G, 'say', { i: s.i }) }
  if (P.st === 'run') { for (const q of L.levers) if (!G.lev[q.i] && Math.hypot(P.x - q.x, P.z - q.z) < 1.05 && Math.abs(P.y - q.y) < .5) { P.hold = q.i; P.vx = P.vz = 0; set(P, 'lever'); return } const T = L.treasure; if (T && !G.took && Math.hypot(P.x - T.x, P.z - T.z) < 1.0 && Math.abs(P.y - T.y) < 1) { G.took = 1; P.vx = P.vz = 0; P.yaw = Math.atan2(T.x - P.x, T.z - P.z); set(P, 'take'); ev(G, 'take'); return } const g = L.goal; if (P.s > g.s - .4 && Math.hypot(P.x - g.x, P.z - g.z) < 2.2 && Math.abs(P.y - g.y) < 1 && (!T || G.took)) { P.vx = P.vz = 0; set(P, 'win'); ev(G, 'win') } }
}
