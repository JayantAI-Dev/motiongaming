// One race: the cars' physics (grip, drift, jumps, barrier hits), the computer drivers,
// batteries and boosts, laps and places.
import * as THREE from 'three';
import { EDGE, W } from './track.js?v=6';
import { DS } from './path.js?v=6';
import { makeCar, makeChhotu, makePlayerCar, makeBattery } from './car.js?v=6';
import { RIVALS } from './levels.js?v=6';
import { clamp } from './scene.js?v=6';

export const TOP = 9.4, GRAV = 17;
const wrapA = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a };
export const PCOLS = [0x5fe0c8, 0xff7a6b, 0x6aa8ff, 0xffd34d];

// humans: [{id, name, color}] ; parts: Chhotu's parts ; ev: event callbacks
export function makeRace(scene, track, L, humans, parts, ev = {}) {
  const P = track.path, N = P.N, group = new THREE.Group(); scene.add(group);
  const cars = [];
  const grid = [];
  // computer cars start in front, people at the back of the grid
  const rivals = L.rivals.map(id => RIVALS.find(r => r.id === id));
  rivals.forEach(r => grid.push({ r }));
  humans.forEach(h => grid.push({ h }));
  grid.forEach((g, k) => {
    const a = P.at(-1.6 - k * 1.25, (k % 2 ? -1 : 1) * 0.8);
    let model, name, isH = !!g.h;
    const cs = isH && g.h.car ? g.h.car : null;
    if (isH) { const pp = humans.length === 1 ? parts : {}; if (cs) model = makePlayerCar(cs, pp); else { model = makeChhotu(g.h.color, pp); model.setParts(pp) } name = g.h.name }
    else { model = makeCar({ body: g.r.body, color: g.r.color, trim: g.r.trim, metal: g.r.metal }); name = g.r.name }
    group.add(model.group); group.add(model.shadow);
    const c = {
      k, name, human: isH, hid: isH ? g.h.id : null, model, color: isH ? g.h.color : g.r.color,
      x: a.x, z: a.z, y: 0, vy: 0, a: Math.atan2(a.tx, a.tz), v: 0, vl: 0, steer: 0, yawRate: 0, acc: 0, t: Math.random() * 10, ground: 0, air: false, airT: 0,
      i: a.i, prevI: a.i, lap: 0, half: false, prog: 0, finished: false, finishT: 0, place: 0,
      boostT: 0, charge: 0, maxCharge: (cs ? cs.charge : 3) + (isH && parts.battery && humans.length === 1 ? 1 : 0), drift: false, driftT: 0, spark: 0, stuckT: 0, wrongT: 0, lapStart: 0, lapTimes: [], bump: 0,
      topK: isH ? (parts.spoiler && humans.length === 1 ? 1.03 : 1) * (cs ? cs.top : 1) : 1, gripK: (isH && parts.tyres && humans.length === 1 ? 1.2 : 1) * (cs ? cs.grip : 1),
      input: { steer: 0, brake: false, drift: false, boost: false, throttle: 1 },
      st: { batts: 0, hits: 0, jumps: 0, drift: 0, boosts: 0, time: 0, finished: false },
      ai: isH ? null : { lane: (Math.random() - 0.5) * 1.6, laneT: 0, skill: L.skill * (g.r.id === 'rex' ? 1.02 : 0.97 + Math.random() * 0.03), boostWait: 2 + Math.random() * 3 },
    };
    cars.push(c);
  });
  // batteries: rows of three across the track
  const batts = [];
  (L.batts || []).forEach((f, j) => { for (const l of (j % 2 ? [-0.95, 0.35] : [-0.35, 0.95])) {
    const a = P.at(f * P.L, l), m = makeBattery(); m.position.set(a.x, a.h + 0.45, a.z); group.add(m);
    batts.push({ m, x: a.x, z: a.z, y: a.h, off: 0 });
  } });
  const R = {
    cars, batts, group, state: 'count', t: -3.2, finishOrder: [],
    human: () => cars.filter(c => c.human),
    dispose() { scene.remove(group); group.traverse(o => { if (o.geometry && !o.geometry.userData.shared) { } }) },
  };

  const fwd = new THREE.Vector2(), tmp = new THREE.Vector3();
  function surface(c) {
    for (const p of track.patches) {
      const s = c.i * DS; if (s < p.s0 || s > p.s1) continue;
      if (Math.abs(P.lat(c.x, c.z, c.i) - p.l) < p.w) return p.kind;
    }
    return null;
  }

  function ai(c, dt) {
    const A = c.ai, s = c.i * DS;
    A.laneT -= dt; if (A.laneT < 0) { A.laneT = 2 + Math.random() * 3; A.lane = clamp(A.lane + (Math.random() - 0.5) * 1.2, -1.1, 1.1) }
    // move over for a car just ahead in the same lane
    let lane = A.lane;
    for (const o of cars) { if (o === c) continue; const ds = ((o.i - c.i + N) % N) * DS; if (ds > 0.2 && ds < 3) { const ol = P.lat(o.x, o.z, o.i); if (Math.abs(ol - lane) < 0.9) lane = ol > 0 ? ol - 1.3 : ol + 1.3 } }
    lane = clamp(lane, -1.15, 1.15);
    const look = 2.2 + Math.abs(c.v) * 0.32, tg = P.at(s + look, lane);
    const want = Math.atan2(tg.x - c.x, tg.z - c.z), diff = wrapA(want - c.a);
    c.input.steer = clamp(-diff * 2.8, -1, 1);
    // slow for the bend ahead
    let cmax = 0; for (let d = 1; d < 5 + c.v * 0.7; d += 0.5) cmax = Math.max(cmax, Math.abs(P.curv[P.idx(s + d)]));
    const vt = Math.sqrt(26 * A.skill / Math.max(cmax, 0.01));
    c.input.brake = c.v > vt + 1.2;
    c.input.drift = cmax > 0.14 && c.v > 6.5 && Math.random() < 0.6;
    // rubber band: stay near the people
    const hs = cars.filter(h => h.human);
    const lead = hs.length ? Math.max(...hs.map(h => h.prog)) : c.prog;
    const gap = c.prog - lead;
    c.topK = A.skill * (gap > 14 ? 0.9 : gap > 6 ? 0.96 : gap < -14 ? 1.1 : gap < -6 ? 1.04 : 1);
    A.boostWait -= dt;
    c.input.boost = false;
    if (c.charge > 0 && A.boostWait < 0 && cmax < 0.06) { c.input.boost = true; A.boostWait = 3 + Math.random() * 4 }
  }

  function physics(c, dt) {
    const inp = c.input; c.t += dt;
    const surf = surface(c);
    const go = R.state === 'go' && !c.finished, coast = c.finished;
    // boost
    if (inp.boost && !c._boostHeld && c.charge >= 1 && go) { c.charge--; c.boostT = 1.3; c.st.boosts++; ev.boost && ev.boost(c) }
    c._boostHeld = inp.boost;
    c.boostT = Math.max(0, c.boostT - dt);
    const top = TOP * c.topK * (c.boostT > 0 ? 1.42 : 1) * (surf === 'flour' ? 0.58 : 1) * (coast ? 0.6 : 1);
    const v0 = c.v;
    if (!c.air) {
      if (!go && !coast) c.v *= Math.exp(-6 * dt);
      else if (inp.brake) c.v = Math.max(-3, c.v - 15 * dt);
      else if (c.v < top) c.v += (c.boostT > 0 ? 24 : 15) * (1 - c.v / (top + 0.01)) * dt * (inp.throttle ?? 1) + (c.v < 0 ? 15 * dt : 0);
      else c.v -= (c.v - top) * 2.2 * dt;
      if (!go && !coast && R.state === 'count') c.v = 0;
    }
    c.acc = (c.v - v0) / Math.max(dt, 1e-3);
    // steering
    c.steer += (inp.steer - c.steer) * Math.min(1, dt * (c.human ? 12 : 8));
    const sp = Math.abs(c.v), drifting = go && inp.drift && sp > 4 && Math.abs(c.steer) > 0.25 && !c.air;
    if (drifting && !c.drift) c.driftDir = Math.sign(c.steer);
    c.drift = drifting;
    const turn = 2.75 * (drifting ? 1.32 : 1) * clamp(sp / 2.5, 0, 1) * (1 - 0.3 * clamp(sp / TOP, 0, 1.2));
    c.yawRate = -c.steer * turn * Math.sign(c.v || 1);
    c.a += c.yawRate * dt * (c.air ? 0.35 : 1);
    // slip
    const grip = (drifting ? 2.4 : surf === 'puddle' ? 2.8 : 10) * c.gripK;
    if (!c.air) { c.vl += c.yawRate * c.v * (drifting ? 0.55 : 0.2) * dt; c.vl *= Math.exp(-grip * dt) }
    if (drifting) { c.v *= Math.exp(-0.12 * dt); c.driftT += dt; if (c.human) c.st.drift += dt; if (c.driftT > 0.9 && !c.spark) { c.spark = 1; ev.spark && ev.spark(c) } }
    else { if (c.spark && c.driftT > 0.9) { c.boostT = Math.max(c.boostT, 0.55); ev.miniBoost && ev.miniBoost(c) } c.driftT = 0; c.spark = 0 }
    const sa = Math.sin(c.a), ca = Math.cos(c.a);
    let vx = sa * c.v - ca * c.vl, vz = ca * c.v + sa * c.vl;
    c.x += vx * dt; c.z += vz * dt;
    // track
    c.prevI = c.i; c.i = P.nearest(c.x, c.z, c.i);
    const i = c.i, nx = -P.tz[i], nz = P.tx[i], lat = (c.x - P.X[i]) * nx + (c.z - P.Z[i]) * nz;
    if (Math.abs(lat) > EDGE) {
      const sg = Math.sign(lat), push = Math.abs(lat) - EDGE; c.x -= nx * sg * push; c.z -= nz * sg * push;
      const vn = (vx * nx + vz * nz) * sg;
      if (vn > 0) {
        vx -= nx * sg * vn * 1.2; vz -= nz * sg * vn * 1.2;
        const keep = 1 - clamp(vn * 0.05, 0, 0.35); vx *= keep; vz *= keep;
        c.v = vx * sa + vz * ca; c.vl = -vx * ca + vz * sa;
        // turn the nose back along the track
        const ta = Math.atan2(P.tx[i], P.tz[i]); c.a += wrapA(ta - c.a) * clamp(vn * 0.06, 0, 0.5);
        if (vn > 2.2 && go) { if (c.human) c.st.hits++; ev.hit && ev.hit(c, vn, { x: c.x + nx * sg * 0.4, y: c.y + 0.2, z: c.z + nz * sg * 0.4 }) }
      }
    }
    // ground and jumps
    // ground height between samples (so the ramp is a smooth slope, not steps)
    const along = (c.x - P.X[i]) * P.tx[i] + (c.z - P.Z[i]) * P.tz[i];
    const j = along >= 0 ? (i + 1) % N : (i - 1 + N) % N, f = Math.min(1, Math.abs(along) / DS);
    const ground = P.h[i] + (P.h[j] - P.h[i]) * f; c.ground = ground;
    if (!c.air) {
      // off the lip of a ramp: fly (with a little extra kick, it's a toy car)
      if (c.y - ground > 0.05 && c.vy > 0.3) { c.air = true; c.airT = 0; c.vy = c.vy * 1.5 + 0.8; ev.launch && ev.launch(c) }
      else { const nv = (ground - c.y) / Math.max(dt, 1e-3); c.vy = ground > 0.01 ? nv : 0; c.y = ground }
    }
    if (c.air) {
      c.vy -= GRAV * 0.8 * dt; c.y += c.vy * dt; c.airT += dt;
      if (c.y <= ground) { c.y = ground; c.air = false; if (c.airT > 0.22) { if (c.human && go) c.st.jumps++; ev.land && ev.land(c, c.airT) } c.bump = -0.05; c.vy = 0 }
    }
    c.bump *= Math.exp(-10 * dt);
    // patches and pads
    if (surf && Math.abs(c.v) > 3) ev.surface && ev.surface(c, surf);
    for (const p of track.pads) if (Math.abs(((c.i * DS - p.s + P.L * 1.5) % P.L) - P.L / 2) < 0.9 && Math.abs(lat) < 0.8 && go) { if (c.boostT < 0.6) ev.pad && ev.pad(c); c.boostT = Math.max(c.boostT, 0.8) }
    // laps
    if (c.prevI > N * 0.75 && c.i < N * 0.25) { if (c.half) { c.lap++; c.half = false; const lt = R.t - c.lapStart; c.lapStart = R.t; c.lapTimes.push(lt); if (go) { if (c.lap >= L.laps) finish(c); else ev.lap && ev.lap(c) } } }
    else if (c.prevI < N * 0.25 && c.i > N * 0.75) { /* rolled back over the line */ }
    if (c.i > N * 0.4 && c.i < N * 0.6) c.half = true;
    c.prog = c.lap * P.L + (c.i * DS > P.L * 0.5 && !c.half ? c.i * DS - P.L : c.i * DS);
    // stuck or facing the wrong way: put it back on the track
    const tdot = sa * P.tx[i] + ca * P.tz[i];
    c.wrongT = tdot < -0.2 && go ? c.wrongT + dt : 0;
    c.stuckT = go && Math.abs(c.v) < 0.7 && !inp.brake ? c.stuckT + dt : 0;
    if (c.stuckT > 1.6 || c.wrongT > (c.human ? 3 : 1.2)) respawn(c);
  }
  function respawn(c) {
    const a = P.at(c.i * DS, 0); c.x = a.x; c.z = a.z; c.a = Math.atan2(a.tx, a.tz); c.v = 2; c.vl = 0; c.stuckT = 0; c.wrongT = 0; c.y = a.h; c.air = false;
    ev.respawn && ev.respawn(c);
  }
  R.respawn = respawn;
  function finish(c) {
    c.finished = true; c.finishT = R.t; R.finishOrder.push(c); c.place = R.finishOrder.length;
    if (c.human) { c.st.finished = true; c.st.time = R.t }
    ev.finish && ev.finish(c);
  }

  function collide() {
    for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
      const A = cars[a], B = cars[b]; if (Math.abs(A.y - B.y) > 0.5) continue;
      const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz);
      if (d > 0.82 || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d, push = (0.82 - d) / 2;
      A.x -= nx * push; A.z -= nz * push; B.x += nx * push; B.z += nz * push;
      const va = [Math.sin(A.a) * A.v - Math.cos(A.a) * A.vl, Math.cos(A.a) * A.v + Math.sin(A.a) * A.vl], vb = [Math.sin(B.a) * B.v - Math.cos(B.a) * B.vl, Math.cos(B.a) * B.v + Math.sin(B.a) * B.vl];
      const rel = (vb[0] - va[0]) * nx + (vb[1] - va[1]) * nz;
      if (rel < 0) {
        const j = -rel * 0.6; va[0] -= nx * j; va[1] -= nz * j; vb[0] += nx * j; vb[1] += nz * j;
        for (const [C, v] of [[A, va], [B, vb]]) { const s = Math.sin(C.a), c = Math.cos(C.a); C.v = v[0] * s + v[1] * c; C.vl = -v[0] * c + v[1] * s }
        if (-rel > 2) ev.bump && ev.bump(A, B, -rel);
      }
    }
  }

  R.step = (dt) => {
    R.t += dt;
    if (R.state === 'count' && R.t >= 0) { R.state = 'go'; cars.forEach(c => c.lapStart = 0); ev.go && ev.go() }
    for (const c of cars) if (!c.human) { if (c.ai) ai(c, dt); else { c.input.steer *= 0.9; c.input.brake = false; c.input.drift = false; c.input.boost = false } }
    // test autopilot for people's cars
    if (R.autoHuman) for (const c of cars) if (c.human && !c.finished) { if (!c.ai) c.ai = { lane: 0, laneT: 0, skill: R.autoHuman, boostWait: 2 }; ai(c, dt) }
    // finished people's cars drive themselves home
    for (const c of cars) if (c.human && c.finished) { if (!c.ai) c.ai = { lane: 0, laneT: 0, skill: 0.7, boostWait: 99 }; ai(c, dt) }
    for (const c of cars) physics(c, dt);
    collide();
    // places
    const order = cars.slice().sort((a, b) => (b.finished - a.finished) || (a.finished ? a.finishT - b.finishT : b.prog - a.prog));
    order.forEach((c, k) => { if (!c.finished) c.place = k + 1; });
    for (const c of cars) if (c.human && !c.finished && R.state === 'go') c.st.time = R.t;
    // batteries
    for (const b of batts) {
      if (b.off > 0) { b.off -= dt; b.m.visible = b.off <= 0; if (b.off <= 0) b.m.scale.setScalar(0.01); continue }
      b.m.scale.setScalar(Math.min(1, b.m.scale.x + dt * 3));
      b.m.userData.inner.rotation.y += dt * 2.4; b.m.position.y = b.y + 0.45 + Math.sin(R.t * 3 + b.x) * 0.06;
      for (const c of cars) if (Math.abs(c.x - b.x) < 0.55 && Math.abs(c.z - b.z) < 0.55 && c.y - b.y < 0.8) {
        b.off = 5; b.m.visible = false;
        if (c.charge < c.maxCharge) c.charge++;
        if (c.human && !c.finished) c.st.batts++;
        ev.batt && ev.batt(c, b); break;
      }
    }
    if (R.state === 'go' && cars.some(c => c.human) && cars.filter(c => c.human).every(c => c.finished)) { R.doneT = (R.doneT || 0) + dt; if (R.doneT > 0.1 && !R.over) { R.over = true; ev.allDone && ev.allDone() } }
  };
  R.pose = (dt) => { for (const c of cars) c.model.pose(c, dt) };
  return R;
}
