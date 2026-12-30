// Life on the streets: cars, autos, buses and other riders driving on the left, people on the
// footpaths, cows that stand wherever they like, the GPS route, and Rocky (the rival rider).
import * as THREE from 'three';
import { nodes, edges, P, HW, LANE, X, N, nearestEdge, path as gpath, EDGE, edgeKey } from './world.js?v=3';
import { TRAFFIC_KINDS, trafficMesh, personGeo, cowGeo, vcMat, makeRide, rideById } from './vehicles.js?v=3';
import { clamp, Q, rng, canvasTex } from './scene.js?v=3';

const R = rng(99);
const dirOf = (a, b) => { const A = nodes[a], B = nodes[b], L = Math.hypot(B.x - A.x, B.z - A.z); return [(B.x - A.x) / L, (B.z - A.z) / L] };
const leftOf = d => [d[1], -d[0]];
// lane start / end points of a directed edge (driving on the left)
function laneEnds(a, b, off = LANE) {
  const A = nodes[a], B = nodes[b], d = dirOf(a, b), l = leftOf(d);
  return { s: [A.x + d[0] * HW + l[0] * off, A.z + d[1] * HW + l[1] * off], e: [B.x - d[0] * HW + l[0] * off, B.z - d[1] * HW + l[1] * off], d, l };
}
let avoid = () => false;
const pickNext = (a, b) => { let nb = nodes[b].nb.filter(n => n !== a); const ok = nb.filter(n => !avoid(b, n)); if (ok.length) nb = ok; return nb.length ? nb[Math.floor(Math.random() * nb.length)] : a };
const bez = (p0, p1, p2, t) => { const u = 1 - t; return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]] };

// ---------- traffic signals at every other big crossing
export const SIG = { list: [], at: new Map(), t: 0, wave: null };
for (const n of nodes) if (n.nb.length === 4 && (n.i + n.j) % 2 === 0) { const s = { n: n.id, off: Math.random() * 18 }; SIG.list.push(s); SIG.at.set(n.id, s) }
const CYC = 18; // east-west green 0-7, amber 7-9; north-south green 9-16, amber 16-18
const phase = (s, t) => (((t + s.off) % CYC) + CYC) % CYC;
// h: travelling east-west. Returns 'g', 'y' or 'r'
export function light(id, h, t = SIG.t) {
  const s = SIG.at.get(id); if (!s) return 'g';
  if (SIG.wave && SIG.wave.has(id)) return SIG.wave.get(id) === h ? 'g' : 'r';
  const k = phase(s, t);
  if (h) return k < 7 ? 'g' : k < 9 ? 'y' : 'r';
  return k < 9 ? 'r' : k < 16 ? 'g' : 'y';
}
// seconds until this light changes colour
export function lightLeft(id, h, t = SIG.t) {
  const s = SIG.at.get(id); if (!s) return 0; const k = phase(s, t);
  const ends = h ? [7, 9, 18] : [9, 16, 18];
  for (const e of ends) if (k < e) return e - k; return 0;
}
export function makeSignals(scene) {
  const appr = [];
  for (const s of SIG.list) { const n = nodes[s.n]; for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) appr.push({ s, n, d, h: d[0] !== 0 }) }
  const dummy = new THREE.Object3D();
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.11, 3.9, 6).translate(0, 1.95, 0), new THREE.MeshStandardMaterial({ color: '#3a3d42', roughness: 0.5, metalness: 0.4 }), appr.length);
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 1.25, 0.3), new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.6 }), appr.length);
  const lamp = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), appr.length * 3);
  pole.castShadow = head.castShadow = Q > 0;
  appr.forEach((a, i) => {
    // on the near-left corner, facing the traffic that comes along d
    const l = leftOf(a.d), x = a.n.x - a.d[0] * (HW - 0.4) + l[0] * (HW - 0.7), z = a.n.z - a.d[1] * (HW - 0.4) + l[1] * (HW - 0.7), ry = Math.atan2(-a.d[0], -a.d[1]);
    dummy.position.set(x, 0, z); dummy.rotation.set(0, ry, 0); dummy.updateMatrix(); pole.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 3.75, z); dummy.updateMatrix(); head.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < 3; k++) { dummy.position.set(x - a.d[0] * 0.17, 4.15 - k * 0.4, z - a.d[1] * 0.17); dummy.updateMatrix(); lamp.setMatrixAt(i * 3 + k, dummy.matrix); lamp.setColorAt(i * 3 + k, new THREE.Color('#222')) }
  });
  scene.add(pole, head, lamp);
  const ON = [new THREE.Color('#ff2a1a').multiplyScalar(2.2), new THREE.Color('#ffb020').multiplyScalar(2), new THREE.Color('#20ff70').multiplyScalar(1.8)], OFF = new THREE.Color('#1e1e1e');
  return {
    update() {
      appr.forEach((a, i) => { const li = light(a.s.n, a.h); const on = li === 'r' ? 0 : li === 'y' ? 1 : 2; for (let k = 0; k < 3; k++) lamp.setColorAt(i * 3 + k, k === on ? ON[k] : OFF) });
      lamp.instanceColor.needsUpdate = true;
    },
  };
}

// ---------- traffic jams: roads packed solid with crawling traffic, both ways
export function makeJams(scene) {
  const KS = ['car', 'auto', 'car', 'scooter', 'truck'], MAX = 90;
  const meshes = {};
  for (const k of new Set(KS)) { const m = new THREE.InstancedMesh(TRAFFIC_KINDS[k].make('#ffffff'), vcMat, MAX); m.count = 0; m.castShadow = Q > 0; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); meshes[k] = m }
  const CC = ['#f4f4f2', '#c0c4c8', '#e05050', '#4a5fc8', '#555c66', '#3aa090', '#f2c040', '#a07858'];
  const st = { keys: new Set(), list: [], cars: [] };
  const dummy = new THREE.Object3D();
  const api = {
    st,
    has: (a, b) => st.keys.has(edgeKey(a, b)),
    set(list) {
      st.keys = new Set(list.map(e => edgeKey(e.a, e.b))); st.list = list; st.cars = [];
      const cnt = {}; for (const k in meshes) cnt[k] = 0;
      for (const e of list) for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) {
        const lane = Math.random() * 6;
        for (let t = 1.5; t < P - 2 * HW - 2; t += 5.6 + Math.random() * 1.2) {
          let kind = KS[Math.floor(Math.random() * KS.length)]; if (kind === 'truck' && Math.random() < 0.6) kind = 'car';
          if (cnt[kind] >= MAX) continue;
          const c = { a, b, t, kind, i: cnt[kind]++, lane, K: TRAFFIC_KINDS[kind] };
          meshes[kind].setColorAt(c.i, new THREE.Color(kind === 'auto' ? '#ffffff' : CC[Math.floor(Math.random() * CC.length)]));
          st.cars.push(c);
        }
      }
      for (const k in meshes) { meshes[k].count = cnt[k]; if (meshes[k].instanceColor) meshes[k].instanceColor.needsUpdate = true }
      api.update(0, 0);
    },
    update(dt, t) {
      for (const c of st.cars) {
        // stop and go, the whole lane together
        const v = Math.max(0, Math.sin(t * 0.7 + c.lane)) * 1.4;
        c.t += v * dt; if (c.t > P - 2 * HW - 1.5) c.t -= P - 2 * HW - 3;
        const L = laneEnds(c.a, c.b); c.x = L.s[0] + L.d[0] * c.t; c.z = L.s[1] + L.d[1] * c.t; c.yaw = Math.atan2(L.d[0], L.d[1]); c.v = v;
        dummy.position.set(c.x, 0, c.z); dummy.rotation.set(0, c.yaw, 0); dummy.updateMatrix(); meshes[c.kind].setMatrixAt(c.i, dummy.matrix);
      }
      for (const k in meshes) meshes[k].instanceMatrix.needsUpdate = true;
    },
  };
  return api;
}

export function makeTraffic(scene) {
  const G = new THREE.Group(); scene.add(G);
  const cars = [];
  const COUNT = [18, 30, 42][Q];
  const KINDS = ['car', 'car', 'car', 'car', 'scooter', 'scooter', 'scooter', 'auto', 'auto', 'auto', 'bus', 'truck'];
  const placeCar = (c, near) => {
    for (let k = 0; k < 40; k++) {
      const e = edges[Math.floor(Math.random() * edges.length)], fw = Math.random() < 0.5;
      c.a = fw ? e.a : e.b; c.b = fw ? e.b : e.a; c.phase = 'road'; c.t = Math.random() * (P - 2 * HW);
      const L = laneEnds(c.a, c.b), x = L.s[0] + L.d[0] * c.t, z = L.s[1] + L.d[1] * c.t;
      if (near) { const d = Math.hypot(x - near.x, z - near.z); if (d < 110 || d > 230) continue }
      if (avoid(c.a, c.b) || cars.some(o => o !== c && o.a === c.a && o.b === c.b && Math.abs(o.t - c.t) < 14)) continue;
      c.x = x; c.z = z; c.yaw = Math.atan2(L.d[0], L.d[1]); break;
    }
  };
  for (let i = 0; i < COUNT; i++) {
    const kind = KINDS[i % KINDS.length], K = TRAFFIC_KINDS[kind];
    const c = { kind, K, m: trafficMesh(kind), v: 0, vmax: K.max * (0.8 + Math.random() * 0.35), wait: 0, honk: 0 };
    placeCar(c); c.v = c.vmax * 0.6; G.add(c.m); cars.push(c);
  }

  // footpath walkers
  const pg = personGeo(), PC = [24, 44, 70][Q];
  const shirtM = new THREE.MeshStandardMaterial({ roughness: 0.85 }), restM = vcMat;
  const shirts = new THREE.InstancedMesh(pg.shirt, shirtM, PC), rest = new THREE.InstancedMesh(pg.rest, restM, PC);
  shirts.castShadow = rest.castShadow = Q > 0; G.add(shirts, rest);
  const SHIRT = ['#e53935', '#fdd835', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#f5f5f5', '#00acc1', '#ec407a', '#6d4c41'];
  const people = [];
  for (let i = 0; i < PC; i++) {
    const e = edges[Math.floor(R() * edges.length)], fw = R() < 0.5;
    const p = { a: fw ? e.a : e.b, b: fw ? e.b : e.a, t: R() * P, side: R() < 0.5 ? 1 : -1, v: 1 + R() * 0.6, ph: R() * 6, dodge: 0, x: 0, z: 0, yaw: 0 };
    people.push(p); shirts.setColorAt(i, new THREE.Color(SHIRT[i % SHIRT.length]));
  }
  // cows: stand at the kerb, chew, turn now and then
  const cg = cowGeo(), CC = 14;
  const cowM = new THREE.InstancedMesh(cg, vcMat, CC); cowM.castShadow = Q > 0; G.add(cowM);
  const cows = [];
  for (let i = 0; i < CC; i++) {
    const e = edges[Math.floor(R() * edges.length)], A = nodes[e.a], B = nodes[e.b], t = 0.25 + R() * 0.5, s = R() < 0.5 ? -1 : 1;
    const x = A.x + (B.x - A.x) * t + (e.h ? 0 : s * 4.6), z = A.z + (B.z - A.z) * t + (e.h ? s * 4.6 : 0);
    cows.push({ x, z, yaw: (e.h ? 0 : Math.PI / 2) + (R() < 0.5 ? 0 : Math.PI) + (R() - 0.5) * 0.5, t: R() * 10, r: 1.0 });
  }
  const dummy = new THREE.Object3D();
  const drawCows = () => { cows.forEach((c, i) => { dummy.position.set(c.x, 0, c.z); dummy.rotation.set(0, c.yaw, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); cowM.setMatrixAt(i, dummy.matrix) }); cowM.instanceMatrix.needsUpdate = true };
  drawCows();

  // ---------- update
  const tmp = { x: 0, z: 0 };
  function update(dt, pl, extra = []) {
    // cars
    for (const c of cars) {
      if (Math.hypot(c.x - pl.x, c.z - pl.z) > 260 || (c.phase === 'road' && avoid(c.a, c.b))) { placeCar(c, pl); c.v = c.vmax * 0.5 }
      // gap to whatever is ahead
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      let gap = 40;
      const test = (x, z, r) => { const dx = x - c.x, dz = z - c.z, ahead = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx); if (ahead > 0 && lat < c.K.wid / 2 + r + 0.3) gap = Math.min(gap, ahead - c.K.len / 2 - r) };
      for (const o of cars) if (o !== c && Math.abs(o.x - c.x) < 30 && Math.abs(o.z - c.z) < 30) test(o.x, o.z, o.K.len / 2 * 0.6);
      test(pl.x, pl.z, 0.8);
      for (const o of extra) test(o.x, o.z, 1);
      for (const p of people) if (p.cross) test(p.x, p.z, 0.4);
      // give way at crossings: wait while another car is turning in the box
      if (c.phase === 'road') {
        const left = (P - 2 * HW) - c.t;
        if (left < 7 && cars.some(o => o !== c && o.phase === 'turn' && o.node === c.b && !(o.a === c.a))) gap = Math.min(gap, left - 1.5);
        // red light (or amber with room to stop): wait at the line
        if (left < 12 && SIG.at.has(c.b)) { const d = dirOf(c.a, c.b), li = light(c.b, Math.abs(d[0]) > 0.5); if (li === 'r' || (li === 'y' && left > 4)) gap = Math.min(gap, left - 1.2) }
      }
      const want = clamp((gap - 2.5) * 0.9, 0, c.vmax) * (c.phase === 'turn' && c.turning ? 0.65 : 1);
      c.v += clamp(want - c.v, -9 * dt, 2.6 * dt);
      if (gap < 4 && Math.hypot(pl.x - c.x, pl.z - c.z) < 9) { c.honk -= dt; if (c.honk < 0) { c.honk = 3 + Math.random() * 3; c.honkNow = true } }
      if (c.phase === 'road') {
        c.t += c.v * dt;
        const L = laneEnds(c.a, c.b);
        if (c.t >= P - 2 * HW) {
          // start the turn through the crossing
          c.next = pickNext(c.a, c.b); const L2 = laneEnds(c.b, c.next);
          c.p0 = L.e; c.p2 = L2.s; const B = nodes[c.b];
          c.turning = Math.abs(L.d[0] * L2.d[0] + L.d[1] * L2.d[1]) < 0.5;
          c.p1 = c.turning ? [B.x + (L.l[0] + L2.l[0]) * LANE, B.z + (L.l[1] + L2.l[1]) * LANE] : [(c.p0[0] + c.p2[0]) / 2, (c.p0[1] + c.p2[1]) / 2];
          if (c.next === c.a) c.p1 = [B.x + L.d[0] * 4, B.z + L.d[1] * 4]; // dead end: U-turn
          c.clen = Math.hypot(c.p1[0] - c.p0[0], c.p1[1] - c.p0[1]) + Math.hypot(c.p2[0] - c.p1[0], c.p2[1] - c.p1[1]);
          c.u = 0; c.phase = 'turn'; c.node = c.b;
        } else { c.x = L.s[0] + L.d[0] * c.t; c.z = L.s[1] + L.d[1] * c.t; c.yaw = Math.atan2(L.d[0], L.d[1]) }
      }
      if (c.phase === 'turn') {
        c.u += c.v * dt / c.clen;
        if (c.u >= 1) { c.a = c.b; c.b = c.next; c.t = 0; c.phase = 'road' }
        else {
          const q = bez(c.p0, c.p1, c.p2, c.u), q2 = bez(c.p0, c.p1, c.p2, Math.min(1, c.u + 0.02));
          c.x = q[0]; c.z = q[1]; if (Math.hypot(q2[0] - q[0], q2[1] - q[1]) > 1e-4) c.yaw = Math.atan2(q2[0] - q[0], q2[1] - q[1]);
        }
      }
      c.m.position.set(c.x, 0, c.z); c.m.rotation.y = c.yaw;
      if (c.kind === 'scooter') c.m.rotation.z = c.phase === 'turn' && c.turning ? -0.15 : 0;
    }
    // people
    for (let i = 0; i < people.length; i++) {
      const p = people[i];
      const A = nodes[p.a], B = nodes[p.b], d = dirOf(p.a, p.b), l = leftOf(d);
      const dpl = Math.hypot(p.x - pl.x, p.z - pl.z);
      // step out of the way of a rider on the footpath
      p.dodge += ((dpl < 6 && Math.abs(pl.v) > 2 ? 1 : 0) - p.dodge) * Math.min(1, dt * 4);
      p.t += p.v * dt * (1 - p.dodge * 0.8);
      if (p.t > P) { const nx = pickNext(p.a, p.b); p.a = p.b; p.b = nx; p.t = 0 }
      const off = 6.25 * p.side + p.dodge * 0.9 * p.side;
      p.x = A.x + d[0] * p.t + l[0] * off; p.z = A.z + d[1] * p.t + l[1] * off; p.yaw = Math.atan2(d[0], d[1]) + (p.dodge > 0.3 ? p.side * 0.8 : 0);
      const bob = Math.abs(Math.sin(p.ph + p.t * 3.2)) * 0.05 * (1 - p.dodge);
      dummy.position.set(p.x, bob, p.z); dummy.rotation.set(0, p.yaw, 0); dummy.scale.setScalar(0.95 + (i % 5) * 0.03); dummy.updateMatrix();
      shirts.setMatrixAt(i, dummy.matrix); rest.setMatrixAt(i, dummy.matrix);
    }
    shirts.instanceMatrix.needsUpdate = rest.instanceMatrix.needsUpdate = true;
    // cows chew and turn
    let moved = false;
    for (const c of cows) { c.t -= dt; if (c.t < 0) { c.t = 6 + Math.random() * 10; c.yaw += (Math.random() - 0.5) * 0.9; moved = true } }
    if (moved) drawCows();
  }

  // obstacles the rider can bump into: [{x,z,yaw,len,wid,kind,ref}]
  function bumpers() {
    const out = [];
    for (const c of cars) out.push({ x: c.x, z: c.z, yaw: c.yaw, len: c.K.len, wid: c.K.wid, kind: c.kind, ref: c, v: c.v });
    for (const c of cows) out.push({ x: c.x, z: c.z, yaw: c.yaw, len: 2.0, wid: 0.8, kind: 'cow', ref: c, v: 0 });
    for (const p of people) out.push({ x: p.x, z: p.z, yaw: p.yaw, len: 0.5, wid: 0.5, kind: 'person', ref: p, v: 0 });
    return out;
  }
  return { cars, people, cows, update, bumpers, group: G, setAvoid(f) { avoid = f } };
}

// circle (the rider) against a box obstacle; pushes the circle out and returns the hit
export function bump(p, r, o) {
  const c = Math.cos(o.yaw), s = Math.sin(o.yaw);
  const dx = p.x - o.x, dz = p.z - o.z;
  // local frame: z along the obstacle, x across
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  const hx = o.wid / 2, hz = o.len / 2;
  const cx = clamp(lx, -hx, hx), cz = clamp(lz, -hz, hz);
  let ex = lx - cx, ez = lz - cz, d = Math.hypot(ex, ez);
  if (d >= r) return null;
  if (d < 1e-4) { if (hx - Math.abs(lx) < hz - Math.abs(lz)) { ex = Math.sign(lx) || 1; ez = 0 } else { ex = 0; ez = Math.sign(lz) || 1 } d = 0 } else { ex /= d; ez /= d }
  const push = r - d + (d === 0 ? Math.min(hx - Math.abs(lx), hz - Math.abs(lz)) : 0);
  const nx = ex * c + ez * s, nz = -ex * s + ez * c;
  p.x += nx * push; p.z += nz * push;
  return { nx, nz };
}

// ---------- GPS: a route along the roads from the rider to a point. cost(u, v) in seconds (default:
// plain distance at 12 m/s). The result is a list of points; .nodes holds the crossings it goes through
export function route(fx, fz, tx, tz, cost = null) {
  const se = nearestEdge(fx, fz), te = nearestEdge(tx, tz);
  const pts = [[fx, fz]]; pts.nodes = [];
  if (se.e === te.e) { pts.push([te.px, te.pz], [tx, tz]); return pts }
  const sn = [se.e.a, se.e.b], tn = [te.e.a, te.e.b];
  const c = cost || (() => P / 12), part = (e, x, z, n) => Math.hypot(nodes[n].x - x, nodes[n].z - z) / P * c(e.a === n ? e.b : e.a, n);
  let best = null;
  for (const a of sn) {
    const da = part(se.e, se.px, se.pz, a);
    for (const b of tn) {
      const pth = gpath(a, b, cost); if (!pth) continue;
      const tot = da + (cost ? pth.len : pth.len / 12) + part(te.e, te.px, te.pz, b);
      if (!best || tot < best.cost) best = { cost: tot, nodes: pth.nodes };
    }
  }
  if (!best) { pts.push([tx, tz]); return pts }
  pts.push([se.px, se.pz]);
  for (const n of best.nodes) pts.push([nodes[n].x, nodes[n].z]);
  pts.push([te.px, te.pz], [tx, tz]);
  pts.nodes = best.nodes; pts.cost = best.cost;
  // drop points that double back on the start edge
  if (pts.length > 3) { const [a, b, c2] = pts; if ((b[0] - a[0]) * (c2[0] - b[0]) + (b[1] - a[1]) * (c2[1] - b[1]) < 0 && Math.hypot(b[0] - a[0], b[1] - a[1]) < 30) pts.splice(1, 1) }
  return pts;
}
export const routeLen = pts => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L };

// the glowing arrow ribbon on the road
export function makeRibbon(scene) {
  const tex = canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,1)';
    g.beginPath(); g.moveTo(8, 44); g.lineTo(32, 18); g.lineTo(56, 44); g.lineTo(46, 52); g.lineTo(32, 36); g.lineTo(18, 52); g.closePath(); g.fill();
  }, { srgb: false, repeat: [1, 1] });
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: '#6ff0d8', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const geo = new THREE.BufferGeometry(); const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 2; scene.add(mesh);
  return {
    mesh, mat,
    set(pts, col) {
      if (col) mat.color.set(col);
      // smooth the corners a little, keep to the left half of the road
      const P2 = [];
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
        let dx = next[0] - prev[0], dz = next[1] - prev[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
        const off = i === 0 || i === pts.length - 1 ? 0 : 1.6;
        P2.push([p[0] + dz * off, p[1] - dx * off]);
      }
      const pos = [], uv = [], idx = []; let acc = 0, w = 0.9;
      const step = 1.5; const dense = [];
      for (let i = 1; i < P2.length; i++) { const a = P2[i - 1], b = P2[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / step)); for (let k = i === 1 ? 0 : 1; k <= n; k++) dense.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]) }
      for (let i = 0; i < dense.length; i++) {
        const p = dense[i], q = dense[Math.min(dense.length - 1, i + 1)], o = dense[Math.max(0, i - 1)];
        let dx = q[0] - o[0], dz = q[1] - o[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
        if (i) acc += Math.hypot(p[0] - dense[i - 1][0], p[1] - dense[i - 1][1]);
        pos.push(p[0] + dz * w, 0.09, p[1] - dx * w, p[0] - dz * w, 0.09, p[1] + dx * w);
        uv.push(0, -acc / 1.8, 1, -acc / 1.8);
        if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1) }
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
      geo.attributes.position.needsUpdate = true; geo.computeBoundingSphere();
    },
    tick(t) { tex.offset.y = -t * 1.4 },
  };
}

// Rocky: the ZipZap rider who goes for the same orders. Follows a road route at his own pace.
export function makeRival(scene) {
  const ride = makeRide(rideById('toofan'), '#7c3aed');
  ride.root.visible = false; scene.add(ride.root);
  const st = { on: false, pts: null, i: 0, x: 0, z: 0, yaw: 0, v: 0, vmax: 15, done: false, lean: 0 };
  const api = {
    ride, st, cost: null,
    start(x, z, yaw, tx, tz, vmax) { Object.assign(st, { on: true, x, z, yaw, v: 0, vmax, done: false, i: 1, pts: route(x, z, tx, tz, api.cost) }); ride.root.visible = true },
    stop() { st.on = false; ride.root.visible = false },
    update(dt, pl) {
      if (!st.on) return;
      if (!st.done) {
        const tgt = st.pts[st.i]; if (!tgt) { st.done = true; return }
        const dx = tgt[0] - st.x, dz = tgt[1] - st.z, d = Math.hypot(dx, dz);
        // look ahead: slow for corners
        const nxt = st.pts[st.i + 1]; let corner = 1;
        if (nxt && d < 14) { const ax = dx / d, az = dz / d, bx = nxt[0] - tgt[0], bz = nxt[1] - tgt[1], bl = Math.hypot(bx, bz) || 1; corner = 0.55 + 0.45 * Math.max(0, (ax * bx + az * bz) / bl) }
        // stay out of the rider's way a bit: slow when right behind them
        const dp = Math.hypot(pl.x - st.x, pl.z - st.z), want = st.vmax * corner * (dp < 3 ? 0.5 : 1);
        st.v += clamp(want - st.v, -10 * dt, 5 * dt);
        if (d < Math.max(1.5, st.v * dt * 1.5)) { st.i++; if (st.i >= st.pts.length) st.done = true }
        else {
          const ty = Math.atan2(dx, dz); let dy = ty - st.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
          st.yaw += clamp(dy, -3.5 * dt, 3.5 * dt); st.lean += (clamp(-dy * 1.2, -0.5, 0.5) - st.lean) * Math.min(1, dt * 5);
          st.x += Math.sin(st.yaw) * st.v * dt; st.z += Math.cos(st.yaw) * st.v * dt;
        }
      } else st.v = Math.max(0, st.v - 8 * dt);
      ride.root.position.set(st.x, 0, st.z); ride.root.rotation.set(0, st.yaw, 0); ride.body.rotation.z = st.lean;
      for (const w of ride.wheels) w.rotation.x += st.v * dt / 0.33;
    },
  };
  return api;
}
