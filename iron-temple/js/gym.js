// The gym: a 32 x 20 m warehouse gym with a mirror wall, big windows on the city, exposed ceiling and
// LED strips, rubber floor and an oak platform. Places every station and keeps a walk grid for paths.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import * as T from './tex.js?v=1';
import * as E from './equip.js?v=1';

export const ROOM = { x0: -16, x1: 16, z0: -10, z1: 10, h: 5.2 };

export function buildGym(scene, Q, loads) {
  E.initMaterials(Q);
  const out = { stations: {}, dyn: {}, blocks: [] };
  const block = (x, z, w, d) => out.blocks.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  const place = (obj, x, z, ry = 0, y = 0) => { obj.position.set(x, y, z); obj.rotation.y = ry; scene.add(obj); return obj };

  // ---------- room shell
  const rub = T.rubber(), con = T.concrete('#2f3237'), brk = T.brick(), oakT = T.oak(), trf = T.turf();
  rub.map.repeat.set(16, 10); rub.normal.repeat.set(16, 10);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(32, 20), new THREE.MeshStandardMaterial({ map: rub.map, normalMap: rub.normal, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.82, color: '#d0d0d0' }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // turf sled track along the front wall
  { trf.map.repeat.set(5, 1); trf.normal.repeat.set(5, 1);
    const t = new THREE.Mesh(new THREE.PlaneGeometry(12, 2), new THREE.MeshStandardMaterial({ map: trf.map, normalMap: trf.normal, roughness: 0.95 }));
    t.rotation.x = -Math.PI / 2; t.position.set(-6, 0.006, 8.6); t.receiveShadow = true; scene.add(t) }
  // walls
  const wallM = new THREE.MeshStandardMaterial({ map: con.map, normalMap: con.normal, roughness: 0.75, color: '#bfc3c9' });
  con.map.repeat.set(6, 1); con.normal.repeat.set(6, 1);
  brk.map.repeat.set(10, 3.2); brk.normal.repeat.set(10, 3.2);
  const brickM = new THREE.MeshStandardMaterial({ map: brk.map, normalMap: brk.normal, roughness: 0.85, color: '#c9c9c9' });
  const wall = (w, h, m, x, y, z, ry) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.y = ry; o.receiveShadow = true; scene.add(o); return o };
  wall(32, ROOM.h, brickM, 0, ROOM.h / 2, ROOM.z0, 0);              // back (mirror wall)
  wall(32, ROOM.h, wallM, 0, ROOM.h / 2, ROOM.z1, Math.PI);         // front
  wall(20, ROOM.h, wallM, ROOM.x1, ROOM.h / 2, 0, -Math.PI / 2);    // right
  // left wall: windows from 0.9 m to 4.2 m
  wall(20, 0.9, wallM, ROOM.x0, 0.45, 0, Math.PI / 2);
  wall(20, ROOM.h - 4.2, wallM, ROOM.x0, (ROOM.h + 4.2) / 2, 0, Math.PI / 2);
  // painted stripe + skirting on the walls
  const stripeM = new THREE.MeshStandardMaterial({ color: '#ff5a36', roughness: 0.6 });
  for (const [w, x, z, ry] of [[32, 0, ROOM.z1 - 0.01, Math.PI], [20, ROOM.x1 - 0.01, 0, -Math.PI / 2]]) { wall(w, 0.12, stripeM, x, 1.25, z, ry) }
  // ceiling: matt black with ducts
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(32, 20), new THREE.MeshStandardMaterial({ color: '#121316', roughness: 0.95 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = ROOM.h; scene.add(ceil);
  const ductM = new THREE.MeshStandardMaterial({ color: '#2a2c30', roughness: 0.45, metalness: 0.7 });
  for (const z of [-5.5, 5.5]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 31, 24, 1, true), ductM); d.rotation.z = Math.PI / 2; d.position.set(0, ROOM.h - 0.55, z); scene.add(d) }
  for (let x = -14; x <= 14; x += 4) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.35, 20), new THREE.MeshStandardMaterial({ color: '#17181b', roughness: 0.8 })); b.position.set(x, ROOM.h - 0.18, 0); scene.add(b) }

  // ---------- lights: LED strip lines across the ceiling, a soft key from above for shadows, city glow
  const stripM = new THREE.MeshBasicMaterial({ color: '#fff7ec' });
  scene.add(new THREE.HemisphereLight('#c6cde0', '#3a332c', Q ? 1.1 : 1.6));
  const strips = [];
  for (const z of [-7.5, -2.5, 2.5, 7.5]) for (const x of [-9, 0, 9]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.04, 0.14), stripM); s.position.set(x, ROOM.h - 0.5, z); scene.add(s); strips.push(s);
    const hang = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.06, 0.2), new THREE.MeshStandardMaterial({ color: '#202226', metalness: 0.6, roughness: 0.4 })); hang.position.set(x, ROOM.h - 0.46, z); scene.add(hang);
  }
  if (Q > 0) {
    RectAreaLightUniformsLib.init();
    for (const z of [-7.5, -2.5, 2.5, 7.5]) {
      const r = new THREE.RectAreaLight('#fff3e2', Q > 1 ? 11 : 12, 27, 0.6); r.position.set(0, ROOM.h - 0.55, z); r.lookAt(0, 0, z); scene.add(r);
    }
  } else {
    for (const z of [-6, 0, 6]) for (const x of [-9, 0, 9]) { const p = new THREE.PointLight('#fff0dc', 14, 14, 1.6); p.position.set(x, ROOM.h - 0.8, z); scene.add(p) }
  }
  const key = new THREE.DirectionalLight('#fff4e6', Q ? 1.1 : 1.3);
  key.position.set(4, 14, 6); key.target.position.set(0, 0, -1); scene.add(key, key.target);
  key.castShadow = true; const SM = [1024, 2048, 4096][Q]; key.shadow.mapSize.set(SM, SM);
  Object.assign(key.shadow.camera, { left: -18, right: 18, top: 12, bottom: -12, near: 2, far: 30 });
  key.shadow.bias = -0.0003; key.shadow.normalBias = 0.025; key.shadow.radius = 4;
  out.key = key;
  // warm city light through the windows
  const win = new THREE.DirectionalLight('#ffb28a', 0.55); win.position.set(-30, 6, 2); win.target.position.set(0, 0, 0); scene.add(win, win.target);

  // ---------- windows with the city at dusk
  { const city = T.cityView();
    const v = new THREE.Mesh(new THREE.PlaneGeometry(60, 15), new THREE.MeshBasicMaterial({ map: city, toneMapped: true, color: '#d8d8d8' }));
    v.position.set(ROOM.x0 - 14, 2.6, 0); v.rotation.y = Math.PI / 2; scene.add(v);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.3), new THREE.MeshPhysicalMaterial({ color: '#9fb8cc', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.12, envMapIntensity: 1.5 }));
    glass.position.set(ROOM.x0 + 0.02, 2.55, 0); glass.rotation.y = Math.PI / 2; scene.add(glass);
    const mul = E.M.frame;
    for (let z = -10; z <= 10; z += 2.5) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.3, 0.1), mul); m.position.set(ROOM.x0 + 0.05, 2.55, z); scene.add(m) }
    for (const y of [0.9, 4.2, 2.55]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 20), mul); m.position.set(ROOM.x0 + 0.05, y, 0); scene.add(m) }
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 20), new THREE.MeshStandardMaterial({ color: '#2c2e33', roughness: 0.5 })); sill.position.set(ROOM.x0 + 0.2, 0.9, 0); scene.add(sill);
  }

  // ---------- mirror wall
  { const W = 15, H = 2.3, x = -8.2, y = 0.3 + H / 2, z = ROOM.z0 + 0.04;
    let mir;
    if (Q > 0) {
      mir = new Reflector(new THREE.PlaneGeometry(W, H), { textureWidth: innerWidth * (Q > 1 ? 0.7 : 0.45), textureHeight: innerHeight * (Q > 1 ? 0.7 : 0.45), color: '#c8ccd2', clipBias: 0.003 });
    } else mir = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ color: '#30353c', roughness: 0.05, metalness: 1 }));
    mir.position.set(x, y, z); scene.add(mir); out.mirror = mir;
    const fr = E.M.frame;
    for (const [w, h, px, py] of [[W + 0.1, 0.06, x, 0.3], [W + 0.1, 0.06, x, 0.3 + H], [0.06, H, x - W / 2, y], [0.06, H, x + W / 2, y]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), fr); m.position.set(px, py, z + 0.01); scene.add(m) }
  }

  // ---------- neon sign + posters + banners
  { const t = T.label('IRON TEMPLE', { w: 1024, h: 200, size: 140, weight: 900, color: '#ffe9e2', glow: '#ff4a2a', blur: 30 });
    const n = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.0), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, color: new THREE.Color(2.2, 1.5, 1.4) }));
    n.position.set(7.5, 3.7, ROOM.z0 + 0.03); scene.add(n);
    const s = T.label('EST. 2026  ·  STRENGTH  ·  DISCIPLINE  ·  COMMUNITY', { w: 1024, h: 64, size: 30, weight: 700, color: '#ff7a5a' });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.3), new THREE.MeshBasicMaterial({ map: s, transparent: true, toneMapped: false })); sm.position.set(7.5, 3.0, ROOM.z0 + 0.03); scene.add(sm);
    const posters = [['ONE\nMORE\nREP', 'TRAIN WITH INTENT', '#ff5a36'], ['FORM\nOVER\nEGO', 'LIFT SMART', '#7ff0de'], ['SHOW\nUP', 'EVERY SINGLE DAY', '#ffcf4a'], ['REST\nIS\nWORK', 'RECOVER RIGHT', '#8fb6ff']];
    posters.forEach(([a, b, c], i) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.4), new THREE.MeshStandardMaterial({ map: T.poster(a, b, c), roughness: 0.5 })); p.position.set(ROOM.x1 - 0.02, 2.4, -7 + i * 2.2); p.rotation.y = -Math.PI / 2; scene.add(p) });
    const wt = T.label('NO SHORTCUTS', { w: 1024, h: 160, size: 120, weight: 900, color: 'rgba(255,255,255,.75)' });
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.1), new THREE.MeshBasicMaterial({ map: wt, transparent: true })); wm.position.set(-2, 3.2, ROOM.z1 - 0.02); wm.rotation.y = Math.PI; scene.add(wm);
    // TV screens on the front wall
    for (const x of [6, 9.5]) { const tv = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.92, 0.06), E.M.plastic); tv.position.set(x, 3.0, ROOM.z1 - 0.06); scene.add(tv); const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.84), new THREE.MeshBasicMaterial({ color: '#1d3a5a' })); sc.position.set(x, 3.0, ROOM.z1 - 0.1); sc.rotation.y = Math.PI; scene.add(sc); out.dyn['tv' + x] = sc }
  }

  // ---------- stations
  const S = out.stations;
  const station = (id, name, obj, x, z, ry, refs = {}) => { place(obj, x, z, ry); S[id] = { id, name, obj, pos: new THREE.Vector3(x, 0, z), ry, ...refs }; return S[id] };

  // dumbbell rack in front of the mirror + standing spot
  const rack = E.dbRack(); place(rack, -9.2, -9.15, Math.PI); block(-9.2, -9.1, 4.4, 0.9);
  const rack2 = E.dbRack(); place(rack2, -3.6, -9.15, Math.PI); block(-3.6, -9.1, 4.4, 0.9);
  S.db = { id: 'db', name: 'Dumbbell area', pos: new THREE.Vector3(-9.2, 0, -7.4), ry: 0 };
  S.db2 = { id: 'db2', name: 'Dumbbell area', pos: new THREE.Vector3(-3.6, 0, -7.6), ry: 0 };
  // adjustable bench facing the mirror
  const adj = E.adjBench(0); station('adj', 'Adjustable bench', adj, -5.2, -6.6, 0); block(-5.2, -6.6, 0.6, 1.3);
  S.adj.back = adj.children.find(c => c.type === 'Group');
  // incline variant (separate bench, 30 deg) and the seated-press bench (80 deg)
  const inc = E.adjBench(32); station('incline', 'Incline bench', inc, -2.2, -6.6, 0); block(-2.2, -6.6, 0.6, 1.3);
  const upr = E.adjBench(80); station('seated', 'Shoulder press bench', upr, -12.6, -6.4, 0); block(-12.6, -6.4, 0.6, 1.3);
  // bench press stations
  const bp = E.benchStation(loads.bench || 40); station('bench', 'Bench press', bp.g, -10.5, -1.8, 0, { bar: bp.bar }); block(-10.5, -1.8, 1.3, 1.5);
  const bp2 = E.benchStation(60); place(bp2.g, -6.7, -1.8, 0); block(-6.7, -1.8, 1.3, 1.5); out.dyn.npcBench = bp2;
  // flat bench for dumbbell rows / bench dips
  const fb = E.flatBench(); station('flat', 'Flat bench', fb, -2.6, -1.6, Math.PI / 2); block(-2.6, -1.6, 1.3, 0.5);
  // power racks and the platform
  const pr = E.powerRack(loads.squat || 50); station('rack', 'Squat rack', pr.g, 2.4, -7.6, 0, { bar: pr.bar }); block(2.4, -7.6, 1.4, 1.6);
  const pr2 = E.powerRack(80); place(pr2.g, 13.2, -7.6, 0); block(13.2, -7.6, 1.4, 1.6); out.dyn.npcRack = pr2;
  const plat = E.platform(oakT, rub); place(plat, 7.8, -7.4, 0);
  const dl = E.barbell(loads.dead || 60); dl.position.set(0, 0.225, -0.15);
  const platG = new THREE.Group(); platG.add(dl); station('dead', 'Deadlift platform', platG, 7.8, -7.4, 0, { bar: dl });
  // cable crossover, lat pulldown, seated row
  const cc = E.cableCross(); station('cable', 'Cable crossover', cc.g, 3.6, 3.6, 0, { cc }); block(3.6 - 1.75, 3.6, 0.9, 0.8); block(3.6 + 1.75, 3.6, 0.9, 0.8);
  const lat = E.latMachine(); station('lat', 'Lat pulldown', lat.g, 9.0, 3.9, 0, { m: lat }); block(9.0, 3.4, 0.8, 1.8);
  const row = E.rowMachine(); station('row', 'Seated cable row', row.g, 12.8, 3.9, 0, { m: row }); block(12.8, 3.4, 0.7, 2.6);
  // treadmills facing the windows
  const treads = [];
  for (const z of [1.5, 4.0, 6.5]) { const t = E.treadmill(); place(t.g, -13.3, z, Math.PI / 2); treads.push(t); block(-13.3, z, 2.1, 0.9) }
  S.tread = { id: 'tread', name: 'Treadmill', obj: treads[1].g, pos: new THREE.Vector3(-13.3, 0, 4.0), ry: Math.PI / 2, t: treads[1] };
  out.dyn.treads = treads;
  // mats + push-up spot
  for (const [x, c] of [[-6.8, '#3c6e71'], [-5.6, '#6b3f73'], [-4.4, '#2d4f8a']]) place(E.yogaMat(c), x, 5.4, 0);
  S.mat = { id: 'mat', name: 'Mat area', pos: new THREE.Vector3(-5.6, 0, 5.4), ry: 0 };

  // ---------- props
  place(E.plateTree(), 0.6, -8.9, 0); block(0.6, -8.9, 0.7, 0.7);
  place(E.plateTree(), 5.4, -9.0, 0); block(5.4, -9.0, 0.7, 0.7);
  for (let i = 0; i < 7; i++) place(E.kettlebell([8, 12, 16, 20, 24, 28, 32][i]), 9.8 + i * 0.42, -9.55, 0);
  for (let i = 0; i < 4; i++) place(E.medBall(['#2d5bd1', '#d13a2d', '#2db35a', '#d1a02d'][i]), -1.2 + i * 0.36, 8.0, 0);
  place(E.waterCooler(), 15.4, 5.6, -Math.PI / 2); block(15.4, 5.6, 0.5, 0.5);
  place(E.locker(7), 15.7, -1.2, -Math.PI / 2); block(15.6, -1.2, 0.6, 2.9);
  // reception desk by the door
  { const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.35, metalness: 0.3 });
    const d = new THREE.Mesh(new THREE.BoxGeometry(3, 1.1, 0.7), m); d.position.set(0, 0.55, 0); d.castShadow = d.receiveShadow = true; g.add(d);
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.05, 0.8), new THREE.MeshStandardMaterial({ color: '#c9b08a', roughness: 0.4 })); top.position.y = 1.12; g.add(top);
    const lt = T.label('IRON TEMPLE', { w: 512, h: 96, size: 64, weight: 900, color: '#ff7a5a' });
    const l = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.3), new THREE.MeshBasicMaterial({ map: lt, transparent: true, toneMapped: false })); l.position.set(0, 0.6, -0.36); l.rotation.y = Math.PI; g.add(l);
    place(g, 12.5, 8.4, Math.PI); block(12.5, 8.4, 3.2, 0.9) }
  // speakers and wall fans
  for (const x of [-12, 0, 12]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.35), E.M.plastic); s.position.set(x, 4.2, ROOM.z1 - 0.25); scene.add(s) }
  // gym floor markings: a painted lane down the middle aisle
  { const m = new THREE.MeshBasicMaterial({ color: '#f1c44a', transparent: true, opacity: 0.55 });
    for (const z of [-4.35, 0.95]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(26, 0.06), m); l.rotation.x = -Math.PI / 2; l.position.set(1, 0.004, z); scene.add(l) } }
  // room edges
  block(0, ROOM.z0 + 0.2, 32, 0.6); block(0, ROOM.z1 - 0.2, 32, 0.6); block(ROOM.x0 + 0.3, 0, 0.8, 20); block(ROOM.x1 - 0.2, 0, 0.6, 20);

  // everything casts/receives
  scene.traverse(o => { if (o.isMesh && o.material && !o.material.isMeshBasicMaterial && o !== floor && o !== ceil) { o.receiveShadow = true } });
  out.floor = floor; out.strips = strips;
  out.grid = makeGrid(out.blocks);
  return out;
}

// ---------- walk grid (0.25 m cells) + A* for auto-walking between stations
function makeGrid(blocks) {
  const C = 0.25, W = Math.round(32 / C), H = Math.round(20 / C), g = new Uint8Array(W * H);
  const cell = (x, z) => [Math.floor((x - ROOM.x0) / C), Math.floor((z - ROOM.z0) / C)];
  for (const [x0, z0, x1, z1] of blocks) {
    const pad = 0.3, [a, b] = cell(x0 - pad, z0 - pad), [c, d] = cell(x1 + pad, z1 + pad);
    for (let j = Math.max(0, b); j <= Math.min(H - 1, d); j++) for (let i = Math.max(0, a); i <= Math.min(W - 1, c); i++) g[j * W + i] = 1;
  }
  const free = (x, z) => { const [i, j] = cell(x, z); return i >= 0 && j >= 0 && i < W && j < H && !g[j * W + i] };
  function path(from, to) {
    const [si, sj] = cell(from.x, from.z), [ti, tj] = cell(to.x, to.z);
    const open = [[si, sj]], came = new Map(), gs = new Map([[sj * W + si, 0]]), key = (i, j) => j * W + i;
    const hfn = (i, j) => Math.hypot(i - ti, j - tj);
    const blockedAt = (i, j) => (i < 0 || j < 0 || i >= W || j >= H) || (g[j * W + i] && !(Math.abs(i - ti) + Math.abs(j - tj) < 6) && !(Math.abs(i - si) + Math.abs(j - sj) < 6));
    let n = 0;
    while (open.length && n++ < 20000) {
      let bi = 0, bf = Infinity; for (let k = 0; k < open.length; k++) { const [i, j] = open[k], f = gs.get(key(i, j)) + hfn(i, j); if (f < bf) { bf = f; bi = k } }
      const [ci, cj] = open.splice(bi, 1)[0];
      if (ci === ti && cj === tj) { const pts = []; let k = key(ci, cj); while (k != null) { pts.push(new THREE.Vector3(ROOM.x0 + (k % W + 0.5) * C, 0, ROOM.z0 + (Math.floor(k / W) + 0.5) * C)); k = came.get(k) } pts.reverse(); return simplify(pts) }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const ni = ci + di, nj = cj + dj; if (blockedAt(ni, nj)) continue;
        const ng = gs.get(key(ci, cj)) + Math.hypot(di, dj);
        if (ng < (gs.get(key(ni, nj)) ?? Infinity)) { gs.set(key(ni, nj), ng); came.set(key(ni, nj), key(ci, cj)); if (!open.some(([a, b]) => a === ni && b === nj)) open.push([ni, nj]) }
      }
    }
    return [from.clone(), to.clone()];
  }
  // drop points that lie on a straight free line
  function simplify(pts) {
    if (pts.length < 3) return pts;
    const out = [pts[0]]; let a = 0;
    for (let i = 2; i < pts.length; i++) if (!lineFree(pts[a], pts[i])) { out.push(pts[i - 1]); a = i - 1 }
    out.push(pts[pts.length - 1]); return out;
  }
  function lineFree(a, b) { const n = Math.ceil(a.distanceTo(b) / 0.12); for (let k = 1; k < n; k++) { const t = k / n; if (!free(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false } return true }
  return { free, path };
}
