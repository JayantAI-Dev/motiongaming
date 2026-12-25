// The board and the marbles on it. No drawing in here, so the same code runs in the browser and in tools/bot.mjs.
// Boards are written as text (see levels.js). Everything is in the board's own frame: x right, z towards you, y up.
export const C = 1.4, H = .5, R = .3, WT = .17, WH = .4, HOLE = .33;     // cell, height of one storey, marble, wall thickness, wall height, hole radius
const ACC = 5.2, GRAV = 16, ROLL = 5 / 7, cl = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot;
const DIR = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

export function parse(L) {
  const rows = L.map.replace(/^\n/, '').split('\n').map(r => r.replace(/\s+$/, '')), nr = (rows.length - 1) / 2, nc = Math.round((Math.max(...rows.map(r => r.length)) - 1) / 3);
  if (nr % 1) throw new Error(L.n + ': bad number of rows ' + rows.length);
  const at = (r, c) => (rows[r] || '')[c] || ' ', B = { L, nr, nc, w: nc * C, d: nr * C, cells: [], walls: [], items: [], beads: [], lamps: [], x: [] }, X = c => c * C - B.w / 2, Z = r => r * C - B.d / 2; B.X = X; B.Z = Z;
  for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
    const k = at(r * 2 + 1, c * 3 + 1) + at(r * 2 + 1, c * 3 + 2), hc = L.h ? (L.h[r] || '')[c] || '0' : '0', cell = { r, c, k, h: k === '##' ? -9 : +hc, solid: k !== '##', ramp: null, holes: [], surf: '', x: X(c + .5), z: Z(r + .5) }; B.cells.push(cell);
    const sp = at(r * 2 + 1, c * 3); if (!' |AB!='.includes(sp)) throw new Error(L.n + ': row ' + r + ' is out of step at cell ' + c); const a = k[0], b = k[1], it = (t, o) => B.items.push(Object.assign({ t, x: cell.x, z: cell.z, r, c, h: cell.h }, o));
    if (k === '##' || k === '  ') continue;
    if (a === 'r') cell.ramp = DIR[b]; else if (a === 'S') { B.start = { x: cell.x, z: cell.z, h: cell.h }; } else if (a === 'F') B.finish = { x: cell.x, z: cell.z, h: cell.h, r, c };
    else if (a === 'O') { const q = b === ' ' ? 5 : +b, ox = ((q - 1) % 3 - 1), oz = 1 - Math.floor((q - 1) / 3), o = C / 2 - WT / 2 - HOLE; cell.holes.push({ x: cell.x + ox * o, z: cell.z + oz * o, r: HOLE }) }
    else if (a === '*') B.beads.push({ x: cell.x, z: cell.z, h: cell.h }); else if (a === '$') B.beads.push({ x: cell.x, z: cell.z, h: cell.h, gold: 1 });
    else if (a === 'C') B.lamps.push({ x: cell.x, z: cell.z, h: cell.h, i: B.lamps.length }); else if (a === 'P') it('power', { kind: { s: 'steel', l: 'shield', h: 'hop', t: 'slow' }[b] });
    else if (a === 'D') it('dhol'); else if (a === 'G') cell.surf = 'ghee'; else if (a === 'I') cell.surf = 'ice'; else if (a === 'T') { cell.surf = 'papad'; cell.cr = 0 } else if (a === 'c') { cell.surf = 'belt'; cell.belt = DIR[b] }
    else if (/[a-b]/.test(a)) it('button', { id: a.toUpperCase() }); else throw new Error(L.n + ': what is ' + k + ' at ' + r + ',' + c);
  }
  const cellAt = B.cell = (r, c) => r < 0 || c < 0 || r >= nr || c >= nc ? null : B.cells[r * nc + c];
  // a wall stands on the higher of its two neighbours, and slopes with a ramp
  const top = (cs, x, z) => { let m = -9; for (const q of cs) if (q && q.solid) m = Math.max(m, topAt(q, x, z)); return m < -8 ? 0 : m }, low = cs => { let m = 9; for (const q of cs) if (q && q.solid) m = Math.min(m, q.h * H); return m > 8 ? 0 : m };
  const add = (r1, c1, r2, c2, ch, cs) => { const x1 = X(c1), z1 = Z(r1), x2 = X(c2), z2 = Z(r2), w = { x1, z1, x2, z2, t1: top(cs, x1, z1) + WH, t2: top(cs, x2, z2) + WH, y0: low(cs) - .1, k: 'wall' }; if (/[AB]/.test(ch)) { w.k = 'door'; w.id = ch; w.open = 0 } else if (ch === '!') { w.k = 'clay' } else if (ch === '=') { w.k = 'rail'; w.t1 -= .24; w.t2 -= .24 } B.walls.push(w) };
  for (let r = 0; r <= nr; r++) for (let c = 0; c < nc; c++) { const ch = at(r * 2, c * 3 + 1); if (ch !== ' ') add(r, c, r, c + 1, ch, [cellAt(r - 1, c), cellAt(r, c)]) }
  for (let c = 0; c <= nc; c++) for (let r = 0; r < nr; r++) { const ch = at(r * 2 + 1, c * 3); if (ch !== ' ') add(r, c, r + 1, c, ch, [cellAt(r, c - 1), cellAt(r, c)]) }
  for (const o of L.x || []) {
    const q = Object.assign({}, o); if (q.x != null) { q.cx = q.x; q.cz = q.y; const ce = cellAt(Math.floor(q.y), Math.floor(q.x)); q.h = q.h != null ? q.h : ce && ce.solid ? ce.h : 0; q.x = X(q.x); q.z = Z(q.y) } delete q.y;
    if (q.t === 'arc') { const n = Math.max(4, Math.ceil(Math.abs(q.a1 - q.a0) / 15)), rr = q.r * C, y = q.h * H; for (let i = 0; i < n; i++) { const a = (q.a0 + (q.a1 - q.a0) * i / n) * Math.PI / 180, b = (q.a0 + (q.a1 - q.a0) * (i + 1) / n) * Math.PI / 180; B.walls.push({ x1: q.x + Math.cos(a) * rr, z1: q.z + Math.sin(a) * rr, x2: q.x + Math.cos(b) * rr, z2: q.z + Math.sin(b) * rr, t1: y + WH, t2: y + WH, y0: y - .1, k: 'wall', arc: 1, end0: i === 0, end1: i === n - 1 }) } continue }
    if (q.t === 'line') { const y = q.h * H; B.walls.push({ x1: q.x, z1: q.z, x2: X(q.x2), z2: Z(q.y2), t1: y + WH, t2: y + WH, y0: y - .1, k: 'wall', arc: 1, end0: 1, end1: 1 }); continue }
    if (q.t === 'bead') { B.beads.push({ x: q.x, z: q.z, h: q.h, gold: q.gold, y: q.up, well: q.well }); continue }
    if (q.t === 'bowl') { const rr = q.r * C; q.R = rr; for (const ce of B.cells) if (ce.solid && hyp(cl(q.x, ce.x - C / 2, ce.x + C / 2) - q.x, cl(q.z, ce.z - C / 2, ce.z + C / 2) - q.z) < rr) ce.holes.push({ x: q.x, z: q.z, r: rr, bowl: q }); q.y0 = q.h * H }
    if (q.t === 'hole') { const ho = { x: q.x, z: q.z, r: HOLE }; for (const ce of B.cells) if (ce.solid && hyp(cl(q.x, ce.x - C / 2, ce.x + C / 2) - q.x, cl(q.z, ce.z - C / 2, ce.z + C / 2) - q.z) < HOLE) ce.holes.push(ho); continue }
    if (q.t === 'slide') { q.x2 = X(q.x2); q.z2 = Z(q.y2) } if (q.t === 'top') { q.path = q.path.map(p => [X(p[0]), Z(p[1])]); q.h = q.h || 0; const ce = cellAt(Math.floor(o.path[0][1]), Math.floor(o.path[0][0])); q.h = o.h != null ? o.h : ce.h } if (q.t === 'disc') q.R = q.r * C; if (q.t === 'spin') q.R = q.r * C;
    if (q.t === 'spring') { q.tx = X(q.tx); q.tz = Z(q.ty); const ce = cellAt(Math.floor(o.ty), Math.floor(o.tx)); q.th = ce.h } if (q.t === 'tube') { q.p = q.pts.map(p => [X(p[0]), p[2] * H + R, Z(p[1])]); q.x = q.p[0][0]; q.z = q.p[0][2]; q.h = q.pts[0][2] }
    if (q.t === 'fan') { q.d = DIR[q.dir]; q.L = q.len * C; q.W = (q.wid || 1) * C } if (q.t === 'lift') { const ce = cellAt(Math.floor(o.y), Math.floor(o.x)); ce.lift = q; q.cell = ce }
    if (q.t === 'chase') { q.box = [X(q.box[0]), Z(q.box[1]), X(q.box[2]), Z(q.box[3])] }
    B.x.push(q);
  }
  // walls near each cell
  B.near = B.cells.map(q => B.walls.filter(w => { const x0 = Math.min(w.x1, w.x2), x1 = Math.max(w.x1, w.x2), z0 = Math.min(w.z1, w.z2), z1 = Math.max(w.z1, w.z2), m = C / 2 + R + WT; return x1 > q.x - m && x0 < q.x + m && z1 > q.z - m && z0 < q.z + m }));
  return B;
}
export function topAt(q, x, z) { if (!q.ramp) return q.h * H; const u = ((x - q.x) * q.ramp[0] + (z - q.z) * q.ramp[1]) / C + .5; return (q.h + cl(u, 0, 1)) * H }

export class World {
  constructor(L, n = 1, ev = () => { }) {
    this.B = parse(L); this.ev = ev; this.t = 0; this.mt = 0; this.slow = 0; this.balls = []; const B = this.B;
    for (let i = 0; i < n; i++) this.balls.push(this.newBall(i, n)); this.beads = B.beads.map(b => ({ ...b, y: b.h * H + (b.y != null ? b.y : .38), got: false })); this.items = B.items.map(i => ({ ...i, on: true, p: 0, hit: 0 })); this.dyn = [];
    for (const q of B.x) { q.a = q.a || 0; if (['spin', 'slide', 'top', 'hammer', 'chase'].includes(q.t)) this.dyn.push(q); q.px = q.x; q.pz = q.z; q.vx = q.vz = 0; q.hit = 0 } this.move(0);
  }
  newBall(i, n = 1) { const s = this.B.start, o = n > 1 ? [(i % 2 - .5) * .62, (Math.floor(i / 2) - .5) * .62] : [0, 0]; return { i, x: s.x + o[0], y: s.h * H + R + .02, z: s.z + o[1], vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, tx: 0, tz: 0, ix: 0, iz: 0, ground: 0, n: [0, 1, 0], cp: { x: s.x + o[0], z: s.z + o[1], h: s.h }, lit: 0, falls: 0, dead: 0, done: 0, steel: 0, shield: 0, hop: 0, hopT: 0, ride: null, safe: [s.x + o[0], s.h * H + R, s.z + o[1]], st: 0, air: 0, surf: '' } }
  get ball() { return this.balls[0] }
  input(i, x, z) { const b = this.balls[i]; if (!b) return; const m = Math.max(1, hyp(x, z)); b.ix = x / m; b.iz = z / m }
  hop(i) { const b = this.balls[i]; if (!b || !b.hop || b.dead || b.ride || b.hopT > 0 || b.air > .12) return false; b.hop--; b.hopT = .3; b.vy = 5.2; b.air = 1; this.ev('hop', b); return true }
  move(dt) {
    this.mt += dt; const t = this.mt;
    for (const q of this.B.x) {
      if (q.t === 'spin') { q.a = t * q.w + (q.a0 || 0) } else if (q.t === 'disc') { q.a = t * q.w }
      else if (q.t === 'slide') { const u = .5 - .5 * Math.cos((t / q.T + (q.ph || 0)) * 2 * Math.PI), nx = q.px + (q.x2 - q.px) * u, nz = q.pz + (q.z2 - q.pz) * u; if (dt) { q.vx = (nx - q.x) / dt; q.vz = (nz - q.z) / dt } q.x = nx; q.z = nz }
      else if (q.t === 'top') { const P = q.path, seg = [], cyc = q.loop ? [...P, P[0]] : [...P, ...P.slice(0, -1).reverse()]; let L = 0; for (let i = 0; i < cyc.length - 1; i++) { const l = hyp(cyc[i + 1][0] - cyc[i][0], cyc[i + 1][1] - cyc[i][1]); seg.push(l); L += l } let d = ((t * q.v + (q.ph || 0) * L) % L + L) % L, i = 0; while (d > seg[i]) { d -= seg[i]; i++ } const u = d / seg[i], nx = cyc[i][0] + (cyc[i + 1][0] - cyc[i][0]) * u, nz = cyc[i][1] + (cyc[i + 1][1] - cyc[i][1]) * u; if (dt) { q.vx = (nx - q.x) / dt || 0; q.vz = (nz - q.z) / dt || 0 } q.x = nx; q.z = nz }
      else if (q.t === 'chase') { // Lattu himself: wanders after the nearest marble inside his patch
        let b = null, bd = 99; for (const k of this.balls) { if (k.dead || k.done || k.ride || k.x < q.box[0] || k.x > q.box[2] || k.z < q.box[1] || k.z > q.box[3]) continue; const d = hyp(k.x - q.x, k.z - q.z); if (d < bd) { bd = d; b = k } }
        const gx = b && q.hit <= 0 ? b.x : q.px, gz = b && q.hit <= 0 ? b.z : q.pz, d = Math.max(.01, hyp(gx - q.x, gz - q.z)), v = b ? q.v : q.v * .6; q.vx += ((gx - q.x) / d * v * Math.min(1, d) - q.vx) * Math.min(1, dt * 1.7); q.vz += ((gz - q.z) / d * v * Math.min(1, d) - q.vz) * Math.min(1, dt * 1.7); q.x = cl(q.x + q.vx * dt, q.box[0] + .35, q.box[2] - .35); q.z = cl(q.z + q.vz * dt, q.box[1] + .35, q.box[3] - .35) }
      else if (q.t === 'hammer') { const s = Math.sin((t / q.T + (q.ph || 0)) * 2 * Math.PI), a = s * (q.amp || .95), Lh = 2.05, na = a; q.vel = dt ? (na - q.a) / dt * Lh : 0; q.a = na; q.hx = q.px + (q.ax === 'z' ? 0 : Math.sin(a) * Lh); q.hz = q.pz + (q.ax === 'z' ? Math.sin(a) * Lh : 0); q.hy = q.h * H + 2.05 + .42 - Math.cos(a) * Lh }
      else if (q.t === 'lift') { const u = ((t / q.T + (q.ph || 0)) % 1 + 1) % 1, e = x => x * x * (3 - 2 * x), v = u < .3 ? 0 : u < .5 ? e((u - .3) / .2) : u < .8 ? 1 : 1 - e((u - .8) / .2); q.u = v; q.cell.h = q.h0 + (q.h1 - q.h0) * v } else if (q.t === 'wheel') q.a = t * q.w;
      else if (q.t === 'fan') { q.on = !q.T || ((t / q.T + (q.ph || 0)) % 1) < .58; q.pw = (q.pw || 0) + ((q.on ? 1 : 0) - (q.pw || 0)) * Math.min(1, dt * 5) }
      if (q.hit > 0) q.hit -= dt;
    }
    for (const c of this.B.cells) if (c.surf === 'papad') { if (c.cr > 0) { c.cr += dt; if (c.cr > .85 && c.solid) { c.solid = false; this.ev('crack', c) } if (c.cr > 4.6) { c.cr = 0; c.solid = true } } }
    for (const w of this.B.walls) if (w.k === 'door' && w.open > 0 && w.open < 1) w.open = Math.min(1, w.open + dt * 2.2);
  }
  step(dt) {
    this.t += dt; if (this.slow > 0) this.slow -= dt; this.move(dt * (this.slow > 0 ? .35 : 1));
    for (const it of this.items) { if (it.hit > 0) it.hit -= dt; if (it.t === 'power' && !it.on && (it.off += dt) > 15) it.on = true }
    for (const b of this.balls) this.ballStep(b, dt);
    for (let i = 0; i < this.balls.length; i++) for (let j = i + 1; j < this.balls.length; j++) { const a = this.balls[i], b = this.balls[j]; if (a.dead || b.dead || a.done || b.done || a.ride || b.ride) continue; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = hyp(dx, dy, dz); if (d < 2 * R && d > .001) { const nx = dx / d, ny = dy / d, nz = dz / d, p = (2 * R - d) / 2, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz; a.x -= nx * p; a.z -= nz * p; b.x += nx * p; b.z += nz * p; if (v < 0) { const k = -v * .92; a.vx -= nx * k; a.vz -= nz * k; b.vx += nx * k; b.vz += nz * k; if (v < -.5) this.ev('click', a, -v) } } }
  }
  die(b) {
    if (b.shield) { b.shield = 0; b.x = b.safe[0]; b.y = b.safe[1] + .9; b.z = b.safe[2]; b.vx = b.vz = 0; b.vy = 1; this.ev('saved', b); return }
    b.falls++; b.dead = 1.0; this.ev('fall', b);
  }
  ballStep(b, dt) {
    const B = this.B; if (b.done) { b.done += dt; const f = B.finish; if (!b.ride) { b.x += (f.x - b.x) * Math.min(1, dt * 6); b.z += (f.z - b.z) * Math.min(1, dt * 6); b.y += (f.h * H + R * .72 - b.y) * Math.min(1, dt * 6); b.vx *= .9; b.vz *= .9; b.wx *= .95; b.wz *= .95; return } }
    if (b.dead > 0) { b.dead -= dt; b.vy -= GRAV * dt; b.y = Math.max(-3.2, b.y + b.vy * dt); if (b.dead <= 0) { b.dead = 0; b.x = b.cp.x; b.z = b.cp.z; b.y = b.cp.h * H + R + 1.1; b.vx = b.vy = b.vz = 0; b.safe = [b.x, b.cp.h * H + R, b.z]; this.ev('back', b) } return }
    const kT = 1 - Math.exp(-dt / .085); b.tx += (b.ix - b.tx) * kT; b.tz += (b.iz - b.tz) * kT; if (b.steel > 0) b.steel -= dt; if (b.hopT > 0) b.hopT -= dt;
    if (b.ride) { this.ride(b, dt); return }
    const gr = b.air < .05, kA = gr ? 1 : .55; let ax = b.tx * ACC * kA, az = b.tz * ACC * kA, ay = -GRAV * (gr && b.n[1] < .995 ? ROLL : 1);
    const cr = Math.floor((b.z + B.d / 2) / C), cc = Math.floor((b.x + B.w / 2) / C), here = B.cell(cr, cc); let damp = gr ? .85 : .08;
    if (gr && here) {
      if (here.surf === 'ghee') damp = 4.2; else if (here.surf === 'ice') damp = .12; else if (here.surf === 'belt') { ax += (here.belt[0] * 2.6 - b.vx * Math.abs(here.belt[0])) * 2.6; az += (here.belt[1] * 2.6 - b.vz * Math.abs(here.belt[1])) * 2.6 } else if (here.surf === 'papad' && here.solid && !here.cr) { here.cr = .001; this.ev('papad', b) } b.surf = here.surf;
    }
    for (const q of B.x) {
      if (q.t === 'disc' && gr) { const dx = b.x - q.x, dz = b.z - q.z; if (dx * dx + dz * dz < q.R * q.R && Math.abs(b.y - R - q.h * H) < .15) { const w = q.w * (this.slow > 0 ? .35 : 1); ax += (-dz * w - b.vx) * 1.9; az += (dx * w - b.vz) * 1.9 } }
      else if (q.t === 'fan' && q.pw > .05) { const dx = b.x - q.x, dz = b.z - q.z, u = dx * q.d[0] + dz * q.d[1], s = Math.abs(dx * q.d[1]) + Math.abs(dz * q.d[0]); if (u > 0 && u < q.L && s < q.W / 2 && Math.abs(b.y - q.h * H) < 1.4) { const f = q.f * q.pw * (1 - .55 * u / q.L) * (b.steel > 0 ? .2 : 1); ax += q.d[0] * f; az += q.d[1] * f } }
    }
    const e = Math.exp(-damp * dt); b.vx = (b.vx + ax * dt) * e; b.vz = (b.vz + az * dt) * e; b.vy += ay * dt; const sp = hyp(b.vx, b.vz); if (sp > 11) { b.vx *= 11 / sp; b.vz *= 11 / sp }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.air += dt;
    // contacts, deepest first
    for (let it = 0; it < 5; it++) {
      let D = 0, N = null, O = null, V = null; const hit = (d, nx, ny, nz, o, v) => { if (d > D) { D = d; N = [nx, ny, nz]; O = o; V = v } };
      for (let r = cr - 1; r <= cr + 1; r++) for (let c = cc - 1; c <= cc + 1; c++) {
        const q = B.cell(r, c); if (!q || !q.solid) continue; let px = cl(b.x, q.x - C / 2, q.x + C / 2), pz = cl(b.z, q.z - C / 2, q.z + C / 2); const ins = px === b.x && pz === b.z; let ty = topAt(q, px, pz), rim = false, skip = false;
        for (const o of q.holes) { const dx = b.x - o.x, dz = b.z - o.z, d = hyp(dx, dz); if (hyp(px - o.x, pz - o.z) < o.r) {
            if (o.bowl && d < o.r) { const w = o.bowl, y = w.y0 - w.d * (1 - d * d / (o.r * o.r)), g = 2 * w.d * d / (o.r * o.r), l = hyp(1, g), nx = d > .001 ? -dx / d * g / l : 0, nz = d > .001 ? -dz / d * g / l : 0; hit(R - (b.y - y) / l, nx, 1 / l, nz, q); skip = true; break }
            if (!o.bowl && b.y < ty && d > o.r - R && ins) { if (d > .001) hit(d - (o.r - R), -dx / d, 0, -dz / d, q); skip = true; break }
            if (d < .001 || o.bowl) { skip = true; break } px = o.x + dx / d * o.r; pz = o.z + dz / d * o.r; if (Math.abs(px - q.x) > C / 2 + .001 || Math.abs(pz - q.z) > C / 2 + .001) skip = true; rim = true } }
        if (skip) continue;
        if (ins && !rim) { if (q.ramp) { const l = hyp(1, H / C), dy = (b.y - ty) / l; if (dy > -.35) hit(R - dy, -q.ramp[0] * H / C / l, 1 / l, -q.ramp[1] * H / C / l, q) } else if (b.y - ty > -.35) hit(R - (b.y - ty), 0, 1, 0, q) }
        else { const py = Math.min(b.y, ty), dx = b.x - px, dy = b.y - py, dz = b.z - pz, d = hyp(dx, dy, dz); if (d < R && d > .0001) hit(R - d, dx / d, dy / d, dz / d, q) }
      }
      const near = here ? B.near[cr * B.nc + cc] : B.walls;
      for (const w of near) {
        if (w.gone) continue; const ex = w.x2 - w.x1, ez = w.z2 - w.z1, u = cl(((b.x - w.x1) * ex + (b.z - w.z1) * ez) / (ex * ex + ez * ez), 0, 1), px = w.x1 + ex * u, pz = w.z1 + ez * u, tp = w.t1 + (w.t2 - w.t1) * u - (w.open || 0) * .62, dx = b.x - px, dz = b.z - pz, dh = hyp(dx, dz); if (dh > R + WT / 2 || b.y > tp + R || b.y < w.y0 - R) continue;
        if (b.y < tp) { if (dh > .0001) hit(R + WT / 2 - dh, dx / dh, 0, dz / dh, w) } else { const k = Math.min(1, WT / 2 / Math.max(dh, .0001)), qx = dx * (1 - k), qz = dz * (1 - k), dy = b.y - tp, d = hyp(qx, dy, qz); if (d < R && d > .0001) hit(R - d, qx / d, dy / d, qz / d, w) }
      }
      for (const q of this.dyn) {
        if (Math.abs(b.y - R - q.h * H) > 1.2) continue; const sl = this.slow > 0 ? .35 : 1;
        if (q.t === 'spin') { const dx = b.x - q.x, dz = b.z - q.z, dd = hyp(dx, dz); if (dd > q.R + 1 || b.y > q.h * H + .75) continue; if (dd < R + .2) { hit(R + .2 - dd, dx / dd, 0, dz / dd, q); continue } for (let k = 0; k < q.n; k++) { const a = q.a + k * 2 * Math.PI / q.n, ux = Math.cos(a), uz = Math.sin(a), u = cl(dx * ux + dz * uz, 0, q.R), gx = dx - ux * u, gz = dz - uz * u, d = hyp(gx, gz); if (d < R + .09 && d > .0001) hit(R + .09 - d, gx / d, 0, gz / d, q, [-uz * u * q.w * sl, ux * u * q.w * sl]) } }
        else if (q.t === 'hammer') { const dx = b.x - q.hx, dy = b.y - q.hy, dz = b.z - q.hz, d = hyp(dx, dy, dz); if (d < R + .36) { const l = hyp(dx, dz) || 1; hit(R + .36 - d, dx / l, 0, dz / l, q, q.ax === 'z' ? [0, q.vel * sl] : [q.vel * sl, 0]) } }
        else { let px = q.x, pz = q.z, rr = q.t === 'slide' ? .4 : .36; if (q.t === 'slide') { const lx = q.x2 - q.px, lz = q.z2 - q.pz, l = hyp(lx, lz) || 1, u = cl(((b.x - q.x) * lx + (b.z - q.z) * lz) / l, -.38, .38); px += lx / l * u; pz += lz / l * u } const dx = b.x - px, dz = b.z - pz, d = hyp(dx, dz); if (d < R + rr && d > .0001 && b.y < q.h * H + 1.1) hit(R + rr - d, dx / d, 0, dz / d, q, [q.vx, q.vz]) }
      }
      for (const o of this.items) if (o.t === 'dhol') { const dx = b.x - o.x, dz = b.z - o.z, d = hyp(dx, dz); if (d < R + .4 && d > .0001 && Math.abs(b.y - R - o.h * H) < .7) hit(R + .4 - d, dx / d, 0, dz / d, o) }
      if (D <= 1e-5) break; b.x += N[0] * D; b.y += N[1] * D; b.z += N[2] * D; const wx = V ? V[0] : 0, wz = V ? V[1] : 0; let lift = O && O.lift && N[1] > .9 ? (O.lift.dh || 0) : 0; const vn = (b.vx - wx) * N[0] + (b.vy - lift) * N[1] + (b.vz - wz) * N[2];
      if (N[1] > .6) { b.air = 0; b.n = N }
      if (vn < 0) {
        const top = O && (O.t === 'top' || O.t === 'chase'), e = N[1] > .6 ? (vn < -2.2 ? .28 : 0) : top ? .9 : vn < -.7 ? .36 : 0; let j = -vn * (1 + e);
        if (O && O.t === 'dhol') { j = Math.max(j, -vn + 4.6); if (O.hit <= 0) { O.hit = .3; O.n = (O.n || 0) + 1; O.nx = N[0]; O.nz = N[2]; this.ev('dhol', b, O) } } else if (top) { j = Math.max(j, -vn + (b.steel > 0 ? .5 : 2.6)); if (O.hit <= 0) { O.hit = b.steel > 0 ? 2.5 : .9; b.lattu = (b.lattu || 0) + 1; this.ev('top', b, O) } if (O.t === 'chase') { O.vx -= N[0] * 3; O.vz -= N[2] * 3 } }
        else if (O && (O.t === 'spin' || O.t === 'slide' || O.t === 'hammer')) { if (vn < -1 && O.hit <= 0) { O.hit = .25; b.bonk = (b.bonk || 0) + 1; this.ev('bonk', b, O, -vn) } } else if (vn < -.8) { if (O && O.k === 'clay' && b.steel > 0) { O.gone = true; this.ev('smash', b, O); j = -vn * .3 } else this.ev(N[1] > .6 ? 'land' : 'hit', b, -vn, O) }
        b.vx += N[0] * j; b.vy += N[1] * j; b.vz += N[2] * j;
      }
    }
    // spin of the glass: rolls when it touches, keeps turning in the air
    if (b.air < .05) { const k = Math.min(1, dt * 14); b.wx += (b.vz / R - b.wx) * k; b.wz += (-b.vx / R - b.wz) * k; b.wy *= 1 - dt * 2 }
    if (b.y < -1.5 || b.y < (here && here.solid && here.holes.some(o => !o.bowl && hyp(b.x - o.x, b.z - o.z) < o.r) ? topAt(here, b.x, b.z) - .55 : -99)) { this.die(b); return }
    b.st += dt; if (b.st > .25 && b.air < .05 && here && here.solid && here.surf !== 'papad' && !here.lift && hyp(b.vx, b.vz) < 5 && Math.abs(b.x - here.x) < C / 2 - .1 && Math.abs(b.z - here.z) < C / 2 - .1 && !here.holes.length) { b.st = 0; b.safe = [here.x, topAt(here, here.x, here.z) + R, here.z] }
    // things to touch
    const on = (o, r) => { const dx = b.x - o.x, dz = b.z - o.z; return dx * dx + dz * dz < r * r && Math.abs(b.y - R - o.h * H) < .5 };
    this.beads.forEach((o, i) => { if (!o.got && hyp(b.x - o.x, b.z - o.z) < .52 && Math.abs(b.y - o.y) < .7) { o.got = true; o.by = b.i; b.beads = (b.beads || 0) + 1; if (o.well) b.well = (b.well || 0) + 1; this.ev('bead', b, o, i) } });
    for (const o of this.items) { if (o.t === 'power' && o.on && on(o, .55)) { o.on = false; o.off = 0; if (o.kind === 'steel') b.steel = 14; else if (o.kind === 'shield') b.shield = 1; else if (o.kind === 'slow') this.slow = 9; else b.hop += 3; this.ev('power', b, o) } else if (o.t === 'button' && o.on && on(o, .5)) { o.on = false; for (const w of B.walls) if (w.id === o.id) w.open = .001; this.ev('button', b, o) } }
    for (const o of B.lamps) if (!(b.lit >> o.i & 1) && on(o, .85)) { b.lit |= 1 << o.i; b.cp = { x: o.x, z: o.z, h: o.h }; const first = !o.on; o.on = 1; this.ev('lamp', b, o, first) }
    for (const q of B.x) {
      if (q.t === 'spring' && on(q, .42) && b.air < .1) { const T = q.T || .82, y = (q.th - q.h) * H; b.x = q.x; b.z = q.z; b.vx = (q.tx - q.x) / T; b.vz = (q.tz - q.z) / T; b.vy = y / T + GRAV * T / 2; q.hit = .4; b.air = 1; b.ride = { k: 'fly', T, t: 0 }; this.ev('spring', b, q) }
      else if (q.t === 'tube' && (!q.need || b.well >= q.need) && hyp(b.x - q.x, b.z - q.z) < .42 && b.y - R < q.h * H + .2) { b.ride = { k: 'tube', q, u: 0, len: q.p.slice(1).reduce((s, p, i) => s + hyp(p[0] - q.p[i][0], p[1] - q.p[i][1], p[2] - q.p[i][2]), 0) }; this.ev('tube', b, q) }
      else if (q.t === 'wheel' && hyp(b.x - q.x, b.z - q.z) < .55) { const n = q.n || 8; for (let k = 0; k < n; k++) { const a = q.a + k * 2 * Math.PI / n, d = Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2)); if (Math.abs(d) < .2) { b.ride = { k: 'wheel', q, n: k }; b.done = .001; this.ev('board', b, q); break } } }
    }
    const f = B.finish; if (f && !b.done && hyp(b.x - f.x, b.z - f.z) < .36 && Math.abs(b.y - R - f.h * H) < .3) { b.done = .001; this.ev('finish', b) }
  }
  ride(b, dt) {
    const r = b.ride; r.t = (r.t || 0) + dt; const ox = b.x, oy = b.y, oz = b.z;
    if (r.k === 'fly') { b.vy -= GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (r.t >= r.T - .02) { b.ride = null; b.vx *= .25; b.vz *= .25; b.air = .2 } return }
    if (r.k === 'tube') { r.u += dt * (r.q.v || 5) / r.len; const p = spline(r.q.p, Math.min(1, r.u)); b.x = p[0]; b.y = p[1]; b.z = p[2]; b.vx = (b.x - ox) / dt; b.vy = 0; b.vz = (b.z - oz) / dt; b.wx = b.vz / R; b.wz = -b.vx / R; if (r.u >= 1) { b.ride = null; const s = hyp(b.vx, b.vz) || 1, k = Math.min(1, 2.4 / s); b.vx *= k; b.vz *= k; this.ev('out', b, r.q) } return }
    const q = r.q, a = q.a + r.n * 2 * Math.PI / (q.n || 8); b.x = q.x + Math.cos(a) * q.R; b.y = q.h * H + q.R + .32 + Math.sin(a) * q.R; b.z = q.z; r.up = (Math.sin(a) + 1) / 2; b.wx *= .96; b.wz *= .96; if (Math.sin(a) > .995 && !r.top) { r.top = 1; this.ev('wheeltop', b, q) }
  }
}
export function spline(P, u) { const n = P.length - 1, f = cl(u, 0, .99999) * n, i = Math.floor(f), t = f - i, g = k => P[cl(k, 0, n)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)) }
