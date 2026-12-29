// A robot that plays a level: it follows the route, and before it commits to anything dangerous it copies the game and looks a moment ahead.
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export function makeBot(R, L, o = {}) {
  const { step, copy, DT } = R, rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(o.seed || 7), sloppy = o.sloppy || 0, Rt = L.route, cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const act = k => { const A = Rt[k]; return A.act }, big = A => A.gap || A.up > .35 || ['rope', 'zip', 'ferry', 'side', 'climb', 'jump'].includes(A.act);
  function done(G, k) { // has goal k been reached?
    const T = Rt[k], A = Rt[k - 1], P = G.P, d = Math.hypot(T.x - P.x, T.z - P.z); if (T.act === 'take') return G.took; if (T.act === 'pushed') return G.crate[T.crate] >= L.crates[T.crate].max - .01; if (T.act === 'lever') return G.lev[T.lever] === 1; if (P.s > T.s + .6 && P.ground && Math.abs(P.y - Rt[Math.min(k + 1, Rt.length - 1)].y) < .8 && !T.turn && T.act !== 'push') return true; if (!P.ground || P.st === 'air' || Math.abs(P.y - T.y) > .8) return false; if (P.on >= 0 && L.solids[P.on].mv) return false; const [fx, fz] = DIRS[A.h], past = (P.x - T.x) * fx + (P.z - T.z) * fz, side = Math.abs(-(P.x - T.x) * fz + (P.z - T.z) * fx);
    if (T.turn || T.fine) return d < .45; if (T.act === 'push') return past > -.1 && side < .4; if (T.act === 'ferry') return past > -.6 && side < .6; if (big(T)) return past > -1.1 && side < 1.2; return past > -.45 && side < 3;
  }
  function press(G, M) {
    const P = G.P, I = { x: 0, z: 0, jump: false, roll: false, hold: true }; while (M.k < Rt.length - 1 && done(G, M.k)) { M.k++; M.j = 0 } const T = Rt[M.k], A = Rt[M.k - 1], [fx, fz] = DIRS[A.h]; let dx = T.x - P.x, dz = T.z - P.z; const d = Math.hypot(dx, dz) || 1, go = (x, z) => { const l = Math.hypot(x, z) || 1, m = Math.min(1, l * 3); I.x = x / l * m; I.z = z / l * m; return I };
    if (P.st === 'rope') { const v = P.rvx * fx + P.rvz * fz, r = P.rx * fx + P.rz * fz, s = v >= 0 ? 1 : -1; I.x = fx * s; I.z = fz * s; if (P.t > .3 && v > 1.6 && r > 1.0 + M.e || P.t > 12) { go(dx, dz); I.jump = true } return I }
    if (P.st === 'climb') { if (A.act === 'side') { if (P.y < A.y + .3) { I.x = P.nx * .8 + fx * .5; I.z = P.nz * .8 + fz * .5 } else { I.x = fx; I.z = fz } return I } I.x = P.nx; I.z = P.nz; return I }
    if (P.st === 'hang') { I.x = P.nx; I.z = P.nz; return I } if (P.st === 'zip') return I; if (P.st === 'slide') { const s = -(T.x - P.x) * fz + (T.z - P.z) * fx; I.x = -fz * cl(s, -1, 1); I.z = fx * cl(s, -1, 1); return I }
    const back = (P.x - A.x) * fx + (P.z - A.z) * fz; if (P.st === 'air' && (big(T) || T.turn)) { dx -= fx * 1.1 + P.vx * .12; dz -= fz * 1.1 + P.vz * .12 } go(dx, dz); if (P.st !== 'run') return I; if (A.gap && back > A.gap - .3) return I; const off = -(P.x - A.x) * fz + (P.z - A.z) * fx, onM = P.on >= 0 && L.solids[P.on].mv;
    if (A.act === 'side') { const s = A.side; if (back < -.5) return go(A.x + fx * -.2 - fz * s * 1.2 - P.x, A.z + fz * -.2 + fx * s * 1.2 - P.z); I.x = -fz * s; I.z = fx * s; return I }
    if (A.act === 'ferry') { const m = L.solids[A.mover], q = G.mv[A.mover], gone = Math.hypot(q[0], q[2]) + Math.abs(q[1]), full = Math.abs(m.mv.dx) + Math.abs(m.mv.dz) + Math.abs(m.mv.dy);
      if (!onM) { if (gone < .1) return go((m.x0 + m.x1) / 2 - P.x, (m.z0 + m.z1) / 2 - P.z); return go(A.x - fx * .35 - P.x, A.z - fz * .35 - P.z) }
      const cx = (m.x0 + m.x1) / 2 + q[0], cz = (m.z0 + m.z1) / 2 + q[2]; if (full - gone > .15) return go((cx - P.x) * .6, (cz - P.z) * .6); I.x = fx; I.z = fz; return I }
    if (big(A) && A.act !== 'climb') { if (Math.abs(off) > .4 && back < -.3) return go(A.x - fx * .1 - P.x, A.z - fz * .1 - P.z); const lead = A.up > .35 && !A.gap ? -1.0 : -.15 + M.je; if (back > lead && back < Math.max(.6, (A.gap || 0) * .5)) I.jump = true }
    return I;
  }
  const M = { k: 1, j: 0, e: 0, je: 0 }; let look = 0, mode = 'go', when = 0, dead = false;
  const bad = (G, how, T, at = 0) => { const C = copy(G), m = { ...M }, h0 = C.hurt; for (let k = 0; k < T / DT; k++) { const I = how === 'wait' ? { x: 0, z: 0 } : press(C, m); if (k === Math.round(at / DT)) { if (how === 'roll') I.roll = true; if (how === 'hop') I.jump = true } step(L, C, I); C.ev.length = 0; if (C.hurt > h0) return k * DT + .01; if (C.over) return 0 } return 0 };
  return G => {
    const P = G.P; if (P.st === 'dead') { dead = true; return { x: 0, z: 0 } } if (dead) { dead = false; let i = 1; while (i < Rt.length - 1 && Rt[i].s <= P.s + .02 && Rt[i].act !== 'lever') i++; M.k = i }
    if (P.st === 'run' && P.ground) {
      if (G.t >= look) { look = G.t + .1; M.e = (rnd() - .5) * sloppy * 3; M.je = -rnd() * sloppy; mode = 'go'; const b = rnd() < sloppy * .5 ? 0 : bad(G, 'go', 1.6); if (b) { const s = L.solids[P.on], chased = L.chases.some((c, i) => G.chase[i] && !G.chase[i].done); { let f = null; for (const at of [0, .25, .5, .75, 1, 1.25]) for (const h of ['roll', 'hop']) if (!f && at < b + .1 && !bad(G, h, at + 1.3, at)) f = [h, at]; if (f) { mode = f[0]; when = G.t + f[1]; look = when + .5 } else if (s && s.crumble) mode = 'go'; else { const w = bad(G, 'wait', 1.0); if (!w || w > b) mode = 'wait' } } } }
      if (globalThis.DBG) Object.assign(DBG, { k: M.k, mode });
      if ((mode === 'roll' || mode === 'hop') && G.t < when) return press(G, M);
      if (mode === 'roll') { mode = 'go'; return { ...press(G, M), roll: true } } if (mode === 'hop') { mode = 'go'; return { ...press(G, M), jump: true } } if (mode === 'wait') return { x: 0, z: 0 };
    } return press(G, M);
  };
}
