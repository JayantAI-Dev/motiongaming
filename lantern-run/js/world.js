import * as THREE from 'three';
import { makeNoise3, rng } from './noise.js';
import { makeFlame } from './fx.js';

const RING = 0.3, SEG = 72;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) };

// Builds one cave from a level description. Returns the meshes and helpers to place things on the path.
export function buildCave(L, mats, quality) {
  const noise = makeNoise3(L.seed), r = rng(L.seed * 7 + 3);
  const group = new THREE.Group();
  const S0 = -8, S1 = L.len + 7;

  // --- centre line: a wandering, mostly level path heading into -Z
  const pts = []; let yaw = 0, y = 0; const p = new THREE.Vector3();
  for (let s = S0 - 6; s <= S1 + 12; s += 5) {
    pts.push(new THREE.Vector3(p.x, y, p.z));
    const k = s / 5;
    yaw += noise(k * 0.37, 1.3, 0.2) * L.bend * 0.55;
    y += noise(k * 0.41, 5.1, 2.2) * L.rise * 0.9;
    p.x += Math.sin(yaw) * 5; p.z -= Math.cos(yaw) * 5;
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  curve.arcLengthDivisions = 2000;
  const total = curve.getLength();
  const STEP = 0.1, n = Math.ceil((S1 - S0) / STEP) + 1;
  const P = new Float32Array(n * 3), T = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.min(1, (i * STEP + 6) / total);
    const a = curve.getPointAt(u), t = curve.getTangentAt(u);
    P.set([a.x, a.y, a.z], i * 3); T.set([t.x, t.y, t.z], i * 3);
  }
  // shift so s=0 is the origin-ish and the floor starts level
  const frame = (s, out = {}) => {
    const f = Math.min(n - 1.001, Math.max(0, (s - S0) / STEP)), i = Math.floor(f), w = f - i;
    out.pos = out.pos || new THREE.Vector3(); out.tan = out.tan || new THREE.Vector3(); out.right = out.right || new THREE.Vector3(); out.up = out.up || new THREE.Vector3();
    out.pos.set(P[i * 3] + (P[i * 3 + 3] - P[i * 3]) * w, P[i * 3 + 1] + (P[i * 3 + 4] - P[i * 3 + 1]) * w, P[i * 3 + 2] + (P[i * 3 + 5] - P[i * 3 + 2]) * w);
    out.tan.set(T[i * 3] + (T[i * 3 + 3] - T[i * 3]) * w, T[i * 3 + 1] + (T[i * 3 + 4] - T[i * 3 + 1]) * w, T[i * 3 + 2] + (T[i * 3 + 5] - T[i * 3 + 2]) * w).normalize();
    out.right.set(-out.tan.z, 0, out.tan.x).normalize();
    out.up.set(0, 1, 0);
    return out;
  };

  // --- cross-section at s
  const ledgeAt = s => {
    for (const g of L.ledges) { const b = smooth(g.s0 - 1.2, g.s0, s) * (1 - smooth(g.s1, g.s1 + 1.2, s)); if (b > 0) return { b, g } }
    return null;
  };
  const chamberAt = s => { let b = 0; for (const c of (L.chambers || [])) b = Math.max(b, smooth(c.s0 - 4, c.s0, s) * (1 - smooth(c.s1, c.s1 + 1.5, s))); return b };
  const halfW = s => 1.3 * chamberAt(s) + 1.85 + 0.55 * noise(s * 0.07, 3.3, 0.5) + 0.35 * noise(s * 0.21, 7.7, 1.5) + (s > L.len ? (s - L.len) * 0.25 : 0);
  const ceilH = s => 1.1 * chamberAt(s) + 2.95 + 0.8 * noise(s * 0.06, 9.1, 4.5) + 0.3 * noise(s * 0.3, 1.1, 8.5) + (s > L.len ? (s - L.len) * 0.3 : 0);

  const rings = Math.floor((S1 - S0) / RING) + 1;
  const pos = new Float32Array(rings * (SEG + 1) * 3), uv = new Float32Array(rings * (SEG + 1) * 2), col = new Float32Array(rings * (SEG + 1) * 3);
  const local = []; // per ring: [x,y] pairs in ring space (for ceiling lookups)
  const fr = {}; const tmp = new THREE.Vector3();
  for (let ri = 0; ri < rings; ri++) {
    const s = S0 + ri * RING; frame(s, fr);
    let W = halfW(s), Hc = ceilH(s);
    const led = ledgeAt(s);
    if (led) { W += 1.3 * led.b; Hc += 1.0 * led.b }
    // close the back wall and narrow the very start
    const cap = smooth(S0, S0 + 2.2, s);
    const cy = Hc * 0.45, rx = W, ry = Hc * 0.56;
    const ring = []; let per = 0, px = 0, py = 0;
    for (let j = 0; j <= SEG; j++) {
      const th = (j % SEG) / SEG * Math.PI * 2 + Math.PI / 2; // seam runs along the roof, hidden by stalactites
      let x = Math.cos(th) * rx, yy = cy + Math.sin(th) * ry;
      const wx = fr.pos.x + fr.right.x * x, wz = fr.pos.z + fr.right.z * x, wy = fr.pos.y + yy;
      let d = noise.fbm(wx * 0.45, wy * 0.45, wz * 0.45, 4) * 0.75 + noise.fbm(wx * 1.9, wy * 1.9, wz * 1.9, 3) * 0.14;
      let ao = 0.5 + d * 1.2;
      if (yy < 0.05) {
        // floor: flat in the middle, rubbly at the edges
        const edge = smooth(W * 0.45, W * 0.95, Math.abs(x));
        yy = 0.02 * noise(wx * 1.3, 0.5, wz * 1.3) + edge * (0.35 + d * 0.5);
        if (led) {
          const g = led.g, off = Math.abs(x - g.shift) - g.w / 2;
          const drop = smooth(0, 0.3, off) * led.b;
          yy = yy * (1 - drop) - drop * (6.5 + d * 1.5);
          x += Math.sign(x - g.shift) * drop * 0.05;
          ao -= drop * 0.4;
        }
        ao = 0.75 + d * 0.6 - edge * 0.2;
      } else {
        // walls and roof push in and out along the section normal
        const nx = Math.cos(th), ny = Math.sin(th);
        const amt = d * (0.9 + 0.3 * ny);
        x -= nx * amt; yy -= ny * amt * 0.8;
        // hanging lip at wall top
        if (ny > 0.2 && ny < 0.6) yy -= Math.max(0, noise(wx * 0.8, 3, wz * 0.8)) * 0.4;
      }
      x *= cap; yy = cy + (yy - cy) * cap;
      tmp.set(fr.pos.x + fr.right.x * x, fr.pos.y + yy, fr.pos.z + fr.right.z * x);
      const k = (ri * (SEG + 1) + j);
      pos.set([tmp.x, tmp.y, tmp.z], k * 3);
      if (j > 0) per += Math.hypot(x - px, yy - py); px = x; py = yy;
      uv.set([s / 2.6, per / 2.6], k * 2);
      const a = Math.min(1.1, Math.max(0.35, ao));
      col.set([a, a * 0.98, a * 0.96], k * 3);
      ring.push(x, yy);
    }
    local.push(ring);
  }
  // indices, split into chunks for culling
  const CH = 60; // rings per chunk (~18m)
  const geomPos = new THREE.BufferAttribute(pos, 3), geomUv = new THREE.BufferAttribute(uv, 2), geomCol = new THREE.BufferAttribute(col, 3);
  const full = new THREE.BufferGeometry();
  full.setAttribute('position', geomPos); full.setAttribute('uv', geomUv); full.setAttribute('color', geomCol);
  const idx = [];
  for (let ri = 0; ri < rings - 1; ri++) for (let j = 0; j < SEG; j++) {
    const a = ri * (SEG + 1) + j, b = a + 1, c = a + SEG + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  full.setIndex(idx); full.computeVertexNormals();
  // weld seam normals (j=0 and j=SEG are the same place)
  const nrm = full.attributes.normal;
  for (let ri = 0; ri < rings; ri++) {
    const a = ri * (SEG + 1), b = a + SEG;
    const x = nrm.getX(a) + nrm.getX(b), yv = nrm.getY(a) + nrm.getY(b), z = nrm.getZ(a) + nrm.getZ(b), l = Math.hypot(x, yv, z) || 1;
    nrm.setXYZ(a, x / l, yv / l, z / l); nrm.setXYZ(b, x / l, yv / l, z / l);
  }
  for (let c0 = 0; c0 < rings - 1; c0 += CH) {
    const c1 = Math.min(rings - 1, c0 + CH);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', geomPos); g.setAttribute('uv', geomUv); g.setAttribute('color', geomCol); g.setAttribute('normal', nrm);
    g.setIndex(idx.slice(c0 * SEG * 6, c1 * SEG * 6));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mats.rock); m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }

  // ceiling / floor lookups in ring space
  const ringAt = s => local[Math.min(rings - 1, Math.max(0, Math.round((s - S0) / RING)))];
  const ceilingAt = (s, lat) => {
    const ring = ringAt(s); let best = 9, by = 2.6;
    for (let j = 0; j < ring.length; j += 2) { const yy = ring[j + 1]; if (yy < 1.2) continue; const dx = Math.abs(ring[j] - lat); if (dx < best) { best = dx; by = yy } }
    return by;
  };
  const floorAt = (s, lat) => {
    const ring = ringAt(s); let best = 9, by = 0;
    for (let j = 0; j < ring.length; j += 2) { const yy = ring[j + 1]; if (yy > 0.8) continue; const dx = Math.abs(ring[j] - lat); if (dx < best) { best = dx; by = yy } }
    return by;
  };
  const wallAt = (s, side) => { const ring = ringAt(s); let m = 0; for (let j = 0; j < ring.length; j += 2) if (ring[j + 1] > 0.3 && ring[j + 1] < 1.6) m = side > 0 ? Math.max(m, ring[j]) : Math.min(m, ring[j]); return m };

  // --- stalactites, stalagmites and loose rocks (instanced)
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3();
  const spike = new THREE.ConeGeometry(0.16, 1, 9, 8, false); spike.translate(0, -0.5, 0);
  { const a = spike.attributes.position; for (let i = 0; i < a.count; i++) { const yy = a.getY(i); const w = 1 + noise(a.getX(i) * 9, yy * 6, a.getZ(i) * 9) * 0.6; a.setX(i, a.getX(i) * w); a.setZ(i, a.getZ(i) * w) } spike.computeVertexNormals() }
  const nSp = quality > 0 ? Math.floor(L.len * 1.3) : Math.floor(L.len * 0.5);
  const tites = new THREE.InstancedMesh(spike, mats.rockSmall, nSp);
  let used = 0;
  for (let i = 0; i < nSp; i++) {
    const s = r() * (L.len + 4) - 2, lat = (r() * 2 - 1) * halfW(s) * 0.85; frame(s, fr);
    const cy = ceilingAt(s, lat); if (cy < 2.0) continue;
    const len = 0.25 + r() * r() * 1.3, wid = 0.5 + r() * 0.9;
    V.copy(fr.pos).addScaledVector(fr.right, lat); V.y += cy + 0.05;
    Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.3); Sc.set(wid, Math.min(len, cy - 1.95), wid);
    M.compose(V, Q, Sc); tites.setMatrixAt(used++, M);
  }
  tites.count = used; tites.castShadow = true; tites.receiveShadow = true; group.add(tites);

  const mite = spike.clone(); mite.rotateX(Math.PI);
  const nMi = Math.floor(L.len * 0.5); const mites = new THREE.InstancedMesh(mite, mats.rockSmall, nMi); used = 0;
  for (let i = 0; i < nMi; i++) {
    const s = r() * L.len, side = r() < 0.5 ? -1 : 1; if (ledgeAt(s)) continue;
    const lat = side * (halfW(s) * (0.62 + r() * 0.25)); frame(s, fr);
    const fy = floorAt(s, lat);
    V.copy(fr.pos).addScaledVector(fr.right, lat); V.y += fy - 0.05;
    Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.3); const h = 0.2 + r() * r() * 1.1, w = 0.8 + r() * 1.2; Sc.set(w, h, w);
    M.compose(V, Q, Sc); mites.setMatrixAt(used++, M);
  }
  mites.count = used; mites.castShadow = true; mites.receiveShadow = true; group.add(mites);

  const pebble = new THREE.IcosahedronGeometry(0.5, 2);
  { const a = pebble.attributes.position; for (let i = 0; i < a.count; i++) { V.fromBufferAttribute(a, i); const w = 1 + noise(V.x * 3, V.y * 3, V.z * 3) * 0.5; V.multiplyScalar(w); V.y *= 0.6; a.setXYZ(i, V.x, V.y, V.z) } pebble.computeVertexNormals() }
  const nPb = quality > 0 ? Math.floor(L.len * 3) : Math.floor(L.len); const rocks = new THREE.InstancedMesh(pebble, mats.rockSmall, nPb); used = 0;
  for (let i = 0; i < nPb; i++) {
    const s = r() * (L.len + 4) - 3; if (ledgeAt(s)) continue;
    const side = r() < 0.5 ? -1 : 1, lat = side * halfW(s) * (0.35 + Math.pow(r(), 0.6) * 0.6); frame(s, fr);
    const sz = 0.04 + Math.pow(r(), 3) * 0.5 * (Math.abs(lat) / halfW(s));
    V.copy(fr.pos).addScaledVector(fr.right, lat); V.y += floorAt(s, lat) + sz * 0.1;
    Q.setFromEuler(new THREE.Euler(r() * 0.4, r() * 6.3, r() * 0.4)); Sc.set(sz, sz, sz);
    M.compose(V, Q, Sc); rocks.setMatrixAt(used++, M);
  }
  rocks.count = used; rocks.castShadow = quality > 0; rocks.receiveShadow = true; group.add(rocks);

  // --- wall candles (checkpoints)
  const checkpoints = L.checkpoints.map((s, i) => {
    const side = i % 2 ? -1 : 1; frame(s, fr);
    const lat = wallAt(s, side) - side * 0.32;
    const g = new THREE.Group();
    g.position.copy(fr.pos).addScaledVector(fr.right, lat); g.position.y += floorAt(s, lat) + 0.02;
    g.rotation.y = Math.atan2(fr.tan.x, fr.tan.z);
    const shelf = new THREE.Mesh(pebble, mats.rockSmall); shelf.scale.set(0.7, 1.1, 0.6); shelf.position.y = 0.2; shelf.castShadow = shelf.receiveShadow = true; g.add(shelf);
    const flames = [];
    [[0, 0.32, 0.2], [0.12, 0.2, 0.1], [-0.1, 0.14, -0.08]].forEach(([dx, h, dz], k) => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, h, 16), mats.wax);
      c.position.set(dx, 0.5 + h / 2, dz); c.castShadow = true; g.add(c);
      const fl = makeFlame(0.55); fl.position.set(dx, 0.5 + h + 0.045, dz); fl.visible = false; g.add(fl); flames.push(fl);
    });
    const light = new THREE.PointLight(0xff9a4a, 0, 7, 1.6); light.position.set(0, 0.95, 0); g.add(light);
    group.add(g);
    return { s, lat, g, light, flames, lit: false };
  });

  // --- embers: glowing coals you can relight from
  const coalGeo = new THREE.DodecahedronGeometry(0.05, 0);
  const embers = L.embers.map(e => {
    frame(e.s, fr); const g = new THREE.Group();
    g.position.copy(fr.pos).addScaledVector(fr.right, e.lat); g.position.y += floorAt(e.s, e.lat) + 0.03;
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(coalGeo, mats.coal); m.position.set((r() - .5) * 0.22, r() * 0.04, (r() - .5) * 0.22); m.rotation.set(r() * 3, r() * 3, r() * 3); m.scale.setScalar(0.6 + r()); g.add(m) }
    const light = new THREE.PointLight(0xff4a14, 0.6, 3.2, 1.8); light.position.y = 0.15; g.add(light);
    group.add(g); return { ...e, g, light };
  });

  // --- the way out: cold dawn light beyond the last bend
  frame(L.len + 6.5, fr);
  const exitG = new THREE.Group(); exitG.position.copy(fr.pos); exitG.position.y += 1.6;
  exitG.lookAt(frame(L.len + 2, {}).pos.clone().setY(exitG.position.y));
  const glow = new THREE.Mesh(new THREE.CircleGeometry(4.5, 40), mats.exit); exitG.add(glow);
  const exitLight = new THREE.PointLight(0xbfd6ff, 0, 26, 1.3); exitLight.position.z = 1.5; exitG.add(exitLight);
  group.add(exitG);

  return { group, frame, ceilingAt, floorAt, wallAt, halfW, ledgeAt, chamberAt, pebble, checkpoints, embers, exitLight, exitGlow: glow, S0, S1 };
}
