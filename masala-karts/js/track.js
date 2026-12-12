// Tracks: a closed spline sampled every metre, the road and its curbs, walls, terrain,
// scenery, item gems, boost pads, ramps and the start gantry.
import * as THREE from 'three';
import { clamp, lerp, smooth, rng, fbm, vnoise, merge, canvasTex, glowTex } from './util.js?v=5';

export const TRACKS = [
  {
    id: 'marine', name: 'Marine Loop', sub: 'Seaside sunset circuit',
    pts: [[-150, 0, 0], [0, 0, 0], [120, 0, 0.5], [205, -25, 2], [245, -100, 5], [228, -190, 8], [155, -232, 9], [85, -185, 6], [5, -220, 5], [-60, -258, 7], [-150, -250, 8], [-218, -185, 5], [-235, -110, 3], [-238, -40, 1]],
    ramps: [{ f: 0.295, off: 0, hw: 5, len: 11, h: 1.9 }, { f: 0.765, off: 3, hw: 4, len: 9, h: 1.5 }],
    boosts: [{ f: 0.14, off: -4 }, { f: 0.47, off: 4 }, { f: 0.62, off: -3 }, { f: 0.9, off: 0 }],
    items: [0.075, 0.355, 0.56, 0.83],
    theme: {
      night: false, sea: true,
      zen: '#2f6fc0', hor: '#d6e6ee', glow: '#ffd9a8', fog: '#b9cfdc', fogNear: 160, fogFar: 1400,
      sun: [0.55, 0.42, -0.7], sunI: 2.4, sunCol: '#fff1dc', hemiSky: '#bcd8f0', hemiGround: '#6f7d4e', hemiI: 0.9,
      exposure: 0.92, bloom: 0.32, envI: 0.8,
      grass: ['#5f8f3a', '#7fa84a'], sand: '#d9c08e', rock: '#8a8170', road: '#4a4d54', wall: ['#2b6fd6', '#f3f6fb'],
    },
  },
  {
    id: 'bazaar', name: 'Bazaar Nights', sub: 'A night race through festival lights',
    pts: [[0, 0, 0], [140, 0, 0], [225, 35, 1], [245, 120, 3], [190, 185, 5], [100, 160, 4], [35, 200, 3], [-45, 220, 2], [-130, 195, 1], [-185, 130, 1], [-165, 65, 2], [-150, 15, 1], [-90, -5, 0]],
    ramps: [{ f: 0.42, off: 0, hw: 5, len: 11, h: 1.8 }, { f: 0.83, off: -3, hw: 4, len: 9, h: 1.4 }],
    boosts: [{ f: 0.18, off: 3 }, { f: 0.36, off: -3 }, { f: 0.66, off: 0 }, { f: 0.93, off: 4 }],
    items: [0.09, 0.3, 0.55, 0.76],
    theme: {
      night: true, sea: false,
      zen: '#060a1c', hor: '#283a66', glow: '#7f8fd8', fog: '#1a2340', fogNear: 120, fogFar: 950,
      sun: [-0.4, 0.55, -0.6], sunI: 1.1, sunCol: '#9db4ff', hemiSky: '#6a7ac0', hemiGround: '#3a3040', hemiI: 1.25,
      exposure: 1.15, bloom: 0.55, envI: 0.45,
      grass: ['#2c3a2a', '#3a4434'], sand: '#5a5148', rock: '#4a4650', road: '#2e3036', wall: ['#7b4dff', '#e9e6ff'],
    },
  },
  {
    id: 'hills', name: 'Tea Hills', sub: 'Up and over the tea gardens',
    pts: [[0, 0, 0], [130, 0, 2], [210, -30, 6], [250, -110, 11], [215, -175, 15], [140, -170, 13], [90, -120, 10], [20, -140, 12], [-50, -200, 16], [-140, -210, 13], [-200, -150, 9], [-190, -80, 5], [-120, -40, 2], [-60, -5, 0]],
    ramps: [{ f: 0.33, off: 0, hw: 5, len: 11, h: 1.9 }, { f: 0.71, off: -3, hw: 4, len: 9, h: 1.5 }],
    boosts: [{ f: 0.12, off: 3 }, { f: 0.43, off: -3 }, { f: 0.6, off: 3 }, { f: 0.88, off: 0 }],
    items: [0.07, 0.27, 0.52, 0.79],
    theme: {
      night: false, sea: false, tea: true,
      zen: '#4a82c4', hor: '#e9dcc6', glow: '#ffd2a0', fog: '#c9d3c6', fogNear: 150, fogFar: 1200,
      sun: [-0.5, 0.48, -0.62], sunI: 2.2, sunCol: '#ffeccc', hemiSky: '#c4dbe8', hemiGround: '#55703a', hemiI: 0.95,
      exposure: 0.9, bloom: 0.28, envI: 0.8,
      grass: ['#3d7a2c', '#5e9c3a'], sand: '#b89a6a', rock: '#7a7466', road: '#46494f', wall: ['#16a37a', '#f4f6f2'],
    },
  },
];

export const W = 9, CURB = 1.3, WALL = 15;

export function buildTrack(def, scene, renderer, opts = {}) {
  const Q = opts.q ?? 2;
  const TH = def.theme;
  const group = new THREE.Group(); scene.add(group);
  // ---------- spline
  const curve = new THREE.CatmullRomCurve3(def.pts.map(p => new THREE.Vector3(p[0], p[2], p[1])), true, 'centripetal');
  const L = curve.getLength(), N = Math.round(L);
  const pts = curve.getSpacedPoints(N); pts.pop();
  const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N), tx = new Float32Array(N), tz = new Float32Array(N), curv = new Float32Array(N);
  for (let i = 0; i < N; i++) { px[i] = pts[i].x; py[i] = pts[i].y; pz[i] = pts[i].z }
  // relax the line so no bend is tighter than the walls allow (Catmull-Rom pinches at control points)
  for (let k = 0; k < 20; k++) { const cx = px.slice(), cz = pz.slice(); for (let i = 0; i < N; i++) { let sx = 0, sz = 0; for (let j = -4; j <= 4; j++) { sx += cx[(i + j + N) % N]; sz += cz[(i + j + N) % N] } px[i] = sx / 9; pz[i] = sz / 9 } }
  // smooth the heights a little
  for (let k = 0; k < 3; k++) { const c = py.slice(); for (let i = 0; i < N; i++) py[i] = (c[(i - 2 + N) % N] + c[(i - 1 + N) % N] + c[i] + c[(i + 1) % N] + c[(i + 2) % N]) / 5 }
  for (let i = 0; i < N; i++) {
    const a = (i - 1 + N) % N, b = (i + 1) % N;
    const dx = px[b] - px[a], dz = pz[b] - pz[a], l = Math.hypot(dx, dz);
    tx[i] = dx / l; tz[i] = dz / l;
  }
  let minR = 1e9;
  for (let i = 0; i < N; i++) {
    const a = (i - 3 + N) % N, b = (i + 3) % N;
    const ang = Math.atan2(tx[a] * tz[b] - tz[a] * tx[b], tx[a] * tx[b] + tz[a] * tz[b]);
    curv[i] = ang / 6; if (Math.abs(curv[i]) > 1e-4) minR = Math.min(minR, 1 / Math.abs(curv[i]));
  }
  const nx = i => -tz[i], nz = i => tx[i];
  const wrap = s => ((s % N) + N) % N;

  // continuous sample at distance s
  function at(s) {
    s = wrap(s); const i = Math.floor(s), j = (i + 1) % N, f = s - i;
    const x = lerp(px[i], px[j], f), y = lerp(py[i], py[j], f), z = lerp(pz[i], pz[j], f);
    let ttx = lerp(tx[i], tx[j], f), ttz = lerp(tz[i], tz[j], f); const l = Math.hypot(ttx, ttz); ttx /= l; ttz /= l;
    return { x, y, z, tx: ttx, tz: ttz, nx: -ttz, nz: ttx, curv: lerp(curv[i], curv[j], f) };
  }
  const point = (s, d, lift = 0) => { const a = at(s); return new THREE.Vector3(a.x + a.nx * d, a.y + lift, a.z + a.nz * d) };

  // nearest sample search (local around a hint, or global)
  function query(x, z, hint = -1) {
    let best = -1, bd = 1e18;
    if (hint < 0) { for (let i = 0; i < N; i += 2) { const d = (px[i] - x) ** 2 + (pz[i] - z) ** 2; if (d < bd) { bd = d; best = i } } hint = best }
    bd = 1e18; best = -1;
    for (let k = -14; k <= 14; k++) { const i = (Math.round(hint) + k + N) % N; const d = (px[i] - x) ** 2 + (pz[i] - z) ** 2; if (d < bd) { bd = d; best = i } }
    // refine by projecting on the tangent
    const ex = x - px[best], ez = z - pz[best];
    let s = best + (ex * tx[best] + ez * tz[best]);
    s = wrap(s);
    const a = at(s);
    const d = (x - a.x) * a.nx + (z - a.z) * a.nz;
    return { s, d, y: a.y, a };
  }

  // ---------- ramps / boosts / items placement in track distance
  const ramps = def.ramps.map(r => ({ ...r, s: r.f * N }));
  const boosts = def.boosts.map(b => ({ ...b, s: b.f * N, len: 7, hw: 2.2 }));
  function rampH(s, d) {
    let h = 0;
    for (const r of ramps) {
      let u = s - (r.s - r.len); if (u < -N / 2) u += N; if (u > N / 2) u -= N;
      if (u < 0 || u > r.len) continue;
      const ld = Math.abs(d - r.off); if (ld > r.hw) continue;
      h = Math.max(h, r.h * Math.pow(u / r.len, 1.25));
    }
    return h;
  }
  const groundY = (s, d) => at(s).y + rampH(s, d);

  // ---------- spatial grid of samples for scenery distance tests
  const CELL = 40, grid = new Map();
  const key = (cx, cz) => cx * 100003 + cz;
  for (let i = 0; i < N; i += 2) { const k = key(Math.floor(px[i] / CELL), Math.floor(pz[i] / CELL)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i) }
  function near(x, z) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); let bd = 1e18, bi = -1;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = grid.get(key(cx + a, cz + b)); if (!l) continue; for (const i of l) { const d = (px[i] - x) ** 2 + (pz[i] - z) ** 2; if (d < bd) { bd = d; bi = i } } }
    return bi < 0 ? { d: 1e9, y: 0, i: -1 } : { d: Math.sqrt(bd), y: py[bi], i: bi };
  }
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let i = 0; i < N; i++) { minX = Math.min(minX, px[i]); maxX = Math.max(maxX, px[i]); minZ = Math.min(minZ, pz[i]); maxZ = Math.max(maxZ, pz[i]) }
  const cx0 = (minX + maxX) / 2, cz0 = (minZ + maxZ) / 2;

  // ---------- textures
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const roadTex = canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = TH.road; g.fillRect(0, 0, w, h);
    const R = rng(5);
    for (let i = 0; i < 26000; i++) { const v = R(); g.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.05 + R() * 0.12})` : `rgba(255,255,255,${0.03 + R() * 0.07})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2) }
    // worn racing line, darker
    for (const c of [0.33, 0.67]) { const gr = g.createLinearGradient((c - 0.12) * w, 0, (c + 0.12) * w, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h) }
    // patches
    for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(0,0,0,${0.04 + R() * 0.06})`; g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 50, 30 + R() * 90, R() * 3, 0, 7); g.fill() }
    // edge lines
    g.fillStyle = 'rgba(245,245,240,.92)'; g.fillRect(w * 0.018, 0, w * 0.022, h); g.fillRect(w * 0.96, 0, w * 0.022, h);
    // dashed centre
    g.fillStyle = 'rgba(245,245,240,.55)'; for (let y = 0; y < h; y += 256) g.fillRect(w * 0.494, y, w * 0.012, 120);
  }, { repeat: true, aniso });
  const curbTex = canvasTex(64, 256, (g, w, h) => {
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#f2f2f2' : (TH.night ? '#7b4dff' : '#d8323a'); g.fillRect(0, i * h / 4, w, h / 4) }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, 6, h);
  }, { repeat: true, aniso });
  const wallTex = canvasTex(512, 64, (g, w, h) => {
    g.fillStyle = TH.wall[1]; g.fillRect(0, 0, w, h);
    g.fillStyle = TH.wall[0]; g.fillRect(0, 0, w / 2, h);
    g.font = '900 34px system-ui,sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillStyle = TH.wall[1]; g.fillText('MASALA KARTS', w / 4, h / 2 + 2);
    g.fillStyle = TH.wall[0]; g.fillText('★ ★ ★', w * 3 / 4, h / 2 + 2);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, h - 5, w, 5);
  }, { repeat: true, aniso });

  // ---------- ribbon helper: strip between lateral offsets a..b (per side), height function
  function ribbon(a, b, lift, uScale, vLen, mat, { yfn = null, step = 1 } = {}) {
    const rows = Math.ceil(N / step) + 1, pos = new Float32Array(rows * 2 * 3), uv = new Float32Array(rows * 4), idx = [];
    for (let r = 0; r < rows; r++) {
      const i = (r * step) % N, s = r * step;
      for (let k = 0; k < 2; k++) {
        const d = k ? b : a;
        const y = (yfn ? yfn(i, d) : py[i]) + lift;
        pos.set([px[i] + nx(i) * d, y, pz[i] + nz(i) * d], (r * 2 + k) * 3);
        uv.set([k * uScale, s / vLen], (r * 2 + k) * 2);
      }
      if (r < rows - 1) { const o = r * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    // winding: we want faces up regardless of side order
    g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { const ix = g.index.array; for (let t = 0; t < ix.length; t += 3) { const tmp = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = tmp } g.computeVertexNormals() }
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m); return m;
  }
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: TH.night ? 0.55 : 0.82, metalness: 0.0 });
  ribbon(-W, W, 0.04, 1, 14, roadMat);
  const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.7 });
  ribbon(W, W + CURB, 0.07, 1, 4, curbMat); ribbon(-W - CURB, -W, 0.07, 1, 4, curbMat);
  // runoff strip (packed gravel/grass, slightly darker)
  const runTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = TH.night ? '#3a3a3c' : '#b9a27a'; g.fillRect(0, 0, w, h); const R = rng(9);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${0.05 + R() * 0.12})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2) }
  }, { repeat: true, aniso });
  const runMat = new THREE.MeshStandardMaterial({ map: runTex, roughness: 0.95 });
  ribbon(W + CURB, WALL, 0.03, 2, 4, runMat); ribbon(-WALL, -W - CURB, 0.03, 2, 4, runMat);

  // walls: vertical ribbons + top cap
  {
    const H = 1.1, mk = side => {
      const d = side * WALL, rows = N + 1, pos = [], uv = [], idx = [];
      for (let r = 0; r < rows; r++) {
        const i = r % N, x = px[i] + nx(i) * d, z = pz[i] + nz(i) * d;
        pos.push(x, py[i] - 0.4, z, x, py[i] + H, z); const u = side * r / -9; uv.push(u, 0, u, 1);
        if (r < N) { const o = r * 2; side > 0 ? idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) : idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3) }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.5, side: THREE.DoubleSide }));
      m.castShadow = true; m.receiveShadow = true; group.add(m);
    };
    mk(1); mk(-1);
    const capMat = new THREE.MeshStandardMaterial({ color: TH.night ? '#d8d4ff' : '#ffffff', roughness: 0.4 });
    ribbon(WALL - 0.02, WALL + 0.45, 1.1, 1, 10, capMat, {}); ribbon(-WALL - 0.45, -WALL + 0.02, 1.1, 1, 10, capMat, {});
  }

  // ---------- terrain
  const sea = TH.sea;
  const natural = (x, z) => {
    let h = 1.5 + fbm(x * 0.01, z * 0.01) * 6 - 3;
    const back = minZ - 40 - z; // north: hills
    if (back > 0) h += smooth(0, 260, back) * (30 + 80 * fbm(x * 0.006 + 3, z * 0.006));
    const sideL = minX - 60 - x, sideR = x - maxX - 60;
    if (sideL > 0) h += smooth(0, 300, sideL) * 50 * fbm(x * 0.008, z * 0.008 + 5);
    if (sideR > 0) h += smooth(0, 300, sideR) * 50 * fbm(x * 0.008 + 7, z * 0.008);
    if (sea) { const out = z - (maxZ + 35); if (out > 0) h = lerp(h, -7, smooth(0, 70, out)) }
    if (TH.night) h = h * 0.25 + (back > 0 ? smooth(0, 300, back) * 20 : 0);
    return h;
  };
  const SPAN = Math.max(maxX - minX, maxZ - minZ) + 900, RES = Q === 0 ? 8 : 5;
  const NS = Math.ceil(SPAN / RES);
  {
    const g = new THREE.PlaneGeometry(SPAN, SPAN, NS, NS); g.rotateX(-Math.PI / 2); g.translate(cx0, 0, cz0);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    const cg0 = new THREE.Color(TH.grass[0]), cg1 = new THREE.Color(TH.grass[1]), cs = new THREE.Color(TH.sand), cr = new THREE.Color(TH.rock), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), n = near(x, z);
      const nat = natural(x, z);
      const t = smooth(WALL + 1, WALL + 40, n.d);
      const h = lerp(n.y - 0.25, nat, t);
      p.setY(i, h);
      const v = fbm(x * 0.05, z * 0.05, 3);
      c.copy(cg0).lerp(cg1, v);
      if (sea && h < 1.2 && z > maxZ) c.lerp(cs, smooth(1.2, 0.2, h));
      if (!TH.night && t > 0.5) c.lerp(cr, smooth(18, 45, h) * 0.7 * v);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const detail = canvasTex(256, 256, (cx, w, h) => {
      cx.fillStyle = '#808080'; cx.fillRect(0, 0, w, h); const R = rng(3);
      for (let i = 0; i < 9000; i++) { const b = 90 + R() * 80 | 0; cx.fillStyle = `rgb(${b},${b},${b})`; cx.fillRect(R() * w, R() * h, 1, 1 + R() * 3) }
    }, { repeat: true, aniso, srgb: false });
    detail.repeat.set(SPAN / 6, SPAN / 6);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, roughness: 0.95 }));
    m.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'vec4 texelColor = texture2D( map, vMapUv ); diffuseColor.rgb *= 0.55 + texelColor.r * 0.9;') };
    m.receiveShadow = true; group.add(m);
  }

  // ---------- sea
  let water = null;
  if (sea) {
    const nTex = canvasTex(256, 256, (g, w, h) => {
      const id = g.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const e = 0.6, f = (a, b) => fbm(a / 32, b / 32, 3);
        const hx = f(x + e, y) - f(x - e, y), hy = f(x, y + e) - f(x, y - e);
        const k = (y * w + x) * 4; id.data[k] = 128 + hx * 400; id.data[k + 1] = 128 + hy * 400; id.data[k + 2] = 255; id.data[k + 3] = 255;
      }
      g.putImageData(id, 0, 0);
    }, { repeat: true, srgb: false, aniso });
    nTex.repeat.set(60, 60);
    const g = new THREE.PlaneGeometry(6000, 6000); g.rotateX(-Math.PI / 2);
    water = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#1d6e8f', roughness: 0.12, metalness: 0.1, normalMap: nTex, normalScale: new THREE.Vector2(0.35, 0.35) }));
    water.position.set(cx0, -1.2, cz0); water.receiveShadow = true; group.add(water);
  }

  // ---------- sky dome
  const skyU = {
    uZen: { value: new THREE.Color(TH.zen) }, uHor: { value: new THREE.Color(TH.hor) }, uGlow: { value: new THREE.Color(TH.glow) },
    uSun: { value: new THREE.Vector3(...TH.sun).normalize() }, uNight: { value: TH.night ? 1 : 0 }, uTime: { value: 0 },
  };
  {
    const mat = new THREE.ShaderMaterial({
      uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: `
        uniform vec3 uZen,uHor,uGlow,uSun; uniform float uNight,uTime; varying vec3 vD;
        float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
        float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
        void main(){
          vec3 d=normalize(vD); float y=d.y; vec3 s=normalize(uSun); float sd=max(dot(d,s),0.);
          vec3 col=mix(uHor,uZen,pow(smoothstep(-0.02,0.7,y),0.7));
          col+=uGlow*pow(sd,6.)*0.22*(1.-uNight*0.6);
          col+=vec3(1.,0.95,0.85)*smoothstep(0.9988,0.9993,sd)*(uNight>0.5?1.1:0.3);
          if(uNight>0.5){
            vec2 sp=vec2(atan(d.x,d.z)*140.,y*220.); vec2 id=floor(sp),f=fract(sp)-.5; float h=h21(id);
            col+=vec3(.85,.9,1.)*step(.982,h)*smoothstep(.3,0.,length(f))*(.6+.4*sin(uTime*2.+h*50.))*smoothstep(.03,.3,y)*1.3;
          }
          if(y>-0.02){
            vec2 cp=d.xz/(y+0.12)*0.9+vec2(uTime*0.004,0.);
            float n=fbm(cp*1.3), n2=fbm(cp*4.1+3.);
            float c=smoothstep(0.5,0.85,n*0.8+n2*0.3)*smoothstep(-0.02,0.15,y);
            vec3 cc=uNight>0.5? mix(uZen*1.6,uHor*0.9,0.4) : mix(vec3(1.),uHor,0.35)+uGlow*pow(sd,4.)*0.4;
            cc*=0.82+0.25*n2;
            col=mix(col,cc,c*0.85);
          }
          col=mix(col,uHor*0.92,smoothstep(0.03,-0.1,y));
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat); m.scale.setScalar(3000); m.frustumCulled = false; m.renderOrder = -10; scene.add(m);
    group.userData.sky = m;
  }
  // far mountain ring
  {
    const SEG = 256, R0 = 2200, pos = [], idx = [], col = [];
    const fogC = new THREE.Color(TH.fog), dark = new THREE.Color(TH.night ? '#0d1226' : '#6f8aa0');
    for (let i = 0; i <= SEG; i++) {
      const a = i / SEG * Math.PI * 2, x = cx0 + Math.cos(a) * R0, z = cz0 + Math.sin(a) * R0;
      let h = 90 + 260 * Math.pow(fbm(i * 0.05, 1.3, 4), 1.6) + 60 * vnoise(i * 0.3, 7);
      if (sea && Math.sin(a) > 0.1) h *= 0.15; // open sea to the south
      if (TH.night) h *= 0.45;
      pos.push(x, -20, z, x, h, z);
      col.push(fogC.r, fogC.g, fogC.b, dark.r, dark.g, dark.b);
      if (i < SEG) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
    group.add(m);
  }

  // ---------- scenery
  const R = rng(def.id === 'marine' ? 11 : 23);
  const dummy = new THREE.Object3D();
  function scatter(count, minD, maxD, test, tries = 20) {
    const out = [];
    for (let k = 0; k < count * tries && out.length < count; k++) {
      const x = cx0 + (R() - 0.5) * (SPAN - 300), z = cz0 + (R() - 0.5) * (SPAN - 300);
      const n = near(x, z); if (n.d < minD || n.d > maxD) continue;
      const t = smooth(WALL + 1, WALL + 40, n.d), y = lerp(n.y - 0.25, natural(x, z), t);
      if (test && !test(x, z, y, n)) continue;
      out.push({ x, y, z, n });
    }
    return out;
  }
  const inst = (geo, mat, list, fn, shadow = true) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); fn(p, dummy, i); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix) });
    m.castShadow = shadow; m.receiveShadow = true; group.add(m); return m;
  };
  const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });

  // palm tree
  const palmGeo = (() => {
    const parts = [];
    const trunk = new THREE.CylinderGeometry(0.16, 0.28, 8, 7, 8, true); trunk.translate(0, 4, 0);
    const tp = trunk.attributes.position; for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); tp.setX(i, tp.getX(i) + Math.pow(y / 8, 2) * 1.2) }
    parts.push([trunk, '#7a5a3a']);
    for (let k = 0; k < 8; k++) {
      const f = new THREE.PlaneGeometry(0.9, 4.2, 1, 6); f.translate(0, 2.1, 0);
      const fp = f.attributes.position; for (let i = 0; i < fp.count; i++) { const y = fp.getY(i); fp.setZ(i, -Math.pow(y / 4.2, 1.8) * 2.2); fp.setX(i, fp.getX(i) * (1 - Math.pow(y / 4.2 - 0.4, 2))) }
      f.rotateX(-Math.PI / 2 + 0.5); f.rotateY(k / 8 * Math.PI * 2 + 0.2); f.translate(1.2, 8, 0);
      parts.push([f, k % 2 ? '#3f7d2a' : '#4f8f33']);
    }
    const nut = new THREE.SphereGeometry(0.5, 6, 5); nut.translate(1.2, 7.7, 0); parts.push([nut, '#4a3a20']);
    return merge(parts);
  })();
  // simple broad tree
  const treeGeo = (() => {
    const t = new THREE.CylinderGeometry(0.2, 0.32, 3, 6); t.translate(0, 1.5, 0);
    const c1 = new THREE.IcosahedronGeometry(2.4, 1); c1.translate(0, 4.4, 0);
    const c2 = new THREE.IcosahedronGeometry(1.7, 1); c2.translate(1.1, 5.4, 0.6);
    const c3 = new THREE.IcosahedronGeometry(1.6, 1); c3.translate(-1, 5.2, -0.5);
    return merge([[t, '#6a4a30'], [c1, '#3f6f2a'], [c2, '#4f8232'], [c3, '#47782e']]);
  })();
  // house: body + roof, windows from texture
  // building facades: windows are laid out in world units (one per 3.4 m x 3.1 m), whatever the building size
  const bodyGeo = new THREE.BoxGeometry(1, 1, 1); bodyGeo.translate(0, 0.5, 0);
  const roofGeo = new THREE.ConeGeometry(0.75, 0.5, 4, 1); roofGeo.rotateY(Math.PI / 4); roofGeo.translate(0, 0.25, 0);
  const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.78 });
  bodyMat.onBeforeCompile = sh => {
    sh.uniforms.uNight = { value: TH.night ? 1 : 0 };
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vWP = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; vWN = normalize(mat3(modelMatrix * instanceMatrix) * normal);`);
    sh.fragmentShader = 'uniform float uNight; varying vec3 vWP; varying vec3 vWN;\nfloat hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
        float wallF = 1.0 - step(0.6, abs(vWN.y));
        vec2 wuv = (abs(vWN.x) > 0.5 ? vWP.zy : vWP.xy) / vec2(3.4, 3.1);
        vec2 cell = floor(wuv), f = fract(wuv);
        float win = wallF * step(0.28, f.x) * step(f.x, 0.72) * step(0.3, f.y) * step(f.y, 0.78) * step(0.6, vWP.y - 0.0 + 0.0) * step(1.0, cell.y + 0.5);
        float lit = step(0.42, hh(cell + floor(vWP.xz / 40.)));
        vec3 glass = mix(vec3(0.16,0.22,0.3), vec3(0.06,0.07,0.1), uNight);
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, win * 0.92);
        diffuseColor.rgb *= 1.0 - wallF * 0.12 * step(f.y, 0.08);
        float winLit = win * lit * uNight;`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vec3(1.0, 0.72, 0.4) * winLit * (0.55 + 0.5 * hh(cell * 1.7));`);
  };
  const housePal = TH.night ? ['#3b3f5c', '#4a3e5e', '#2f4a5a', '#5a4048', '#3c4c44'] : ['#f2d9a0', '#e8a0a8', '#a8d4e8', '#f4f0e6', '#b8e0b0', '#f0c0e0', '#ffe0b0', '#d0c8f0'];
  const roofPal = ['#b0503a', '#8f3e30', '#5a6a7a', '#c86a4a'];

  const houses = scatter(TH.night ? 340 : TH.tea ? 70 : 170, WALL + 12, TH.night ? 260 : 420, (x, z, y) => y > -0.2 && !(sea && z > maxZ + 15));
  const hs = houses.map(() => ({ w: 6 + R() * 8, d: 6 + R() * 8, h: TH.night ? 6 + R() * 22 : 4 + R() * 7, r: R() * Math.PI }));
  const hb = inst(bodyGeo, bodyMat, houses, (p, o, i) => { o.position.set(p.x, p.y - 0.3, p.z); o.rotation.set(0, hs[i].r, 0); o.scale.set(hs[i].w, hs[i].h, hs[i].d) });
  houses.forEach((p, i) => hb.setColorAt(i, new THREE.Color(housePal[i % housePal.length])));
  if (!TH.night) {
    const hr = inst(roofGeo, new THREE.MeshStandardMaterial({ roughness: 0.7, flatShading: true }), houses, (p, o, i) => { o.position.set(p.x, p.y - 0.3 + hs[i].h, p.z); o.rotation.set(0, hs[i].r, 0); o.scale.set(hs[i].w * 1.15, hs[i].h * 0.5, hs[i].d * 1.15) });
    houses.forEach((p, i) => hr.setColorAt(i, new THREE.Color(roofPal[i % roofPal.length])));
  }
  const palms = scatter(sea ? 260 : TH.tea ? 20 : 120, WALL + 3, 300, (x, z, y) => y > (sea ? 0.3 : -1));
  inst(palmGeo, vcMat, palms, (p, o) => { o.position.set(p.x, p.y - 0.2, p.z); o.rotation.set(0, R() * 6.28, 0); o.scale.setScalar(0.8 + R() * 0.5) });
  const trees = scatter(TH.night ? 80 : 220, WALL + 4, 500, (x, z, y) => y > 0.5);
  inst(treeGeo, vcMat, trees, (p, o) => { o.position.set(p.x, p.y - 0.2, p.z); o.rotation.set(0, R() * 6.28, 0); o.scale.setScalar(0.8 + R() * 0.8) });
  // tea gardens: rows of round, clipped bushes hugging the hills
  if (TH.tea) {
    const bushGeo = new THREE.SphereGeometry(1, 9, 6); bushGeo.scale(1, 0.62, 1);
    const bushMat = new THREE.MeshStandardMaterial({ roughness: 0.9, color: '#ffffff' });
    const bushes = [], want = Q > 0 ? 3200 : 1300;
    for (let k = 0; k < want * 30 && bushes.length < want; k++) {
      const x = minX - 160 + R() * (maxX - minX + 320), z0 = minZ - 160 + R() * (maxZ - minZ + 320);
      const z = Math.round(z0 / 3.4) * 3.4 + Math.sin(x * 0.03) * 1.2; // rows that follow the hill a little
      const n = near(x, z); if (n.d < WALL + 5) continue; // (beyond the search grid n.d is huge: open country)
      const t = n.d > 1e8 ? 1 : smooth(WALL + 1, WALL + 40, n.d), y = lerp(n.y - 0.25, natural(x, z), t);
      if (y < -0.5) continue;
      bushes.push({ x, y, z });
    }
    const bm = inst(bushGeo, bushMat, bushes, (p, o) => { o.position.set(p.x, p.y + 0.35, p.z); o.rotation.set(0, R() * 6.28, 0); o.scale.set(1.1 + R() * 0.4, 0.9 + R() * 0.3, 1.1 + R() * 0.4) }, Q > 1);
    const tc = [new THREE.Color('#2f6a24'), new THREE.Color('#3f7f2c'), new THREE.Color('#4f8f32'), new THREE.Color('#2a5e22')];
    bushes.forEach((p, i) => bm.setColorAt(i, tc[i % 4]));
  }

  // grandstand with crowd at the start
  const crowdU = { uTime: { value: 0 }, uCheer: { value: 0 } };
  {
    const side = -1; // left of the start straight
    const s0 = N - 40, s1 = 45;
    const stand = new THREE.Group(); group.add(stand);
    const stepMat = new THREE.MeshStandardMaterial({ color: TH.night ? '#5a5f7a' : '#c9ced6', roughness: 0.8 });
    const crowdList = [], steps = [];
    for (let s = s0; s < N + s1; s += 4) {
      const a = at(s), ang = Math.atan2(a.tx, a.tz);
      for (let row = 0; row < 7; row++) {
        const d = side * (WALL + 3 + row * 1.6);
        steps.push({ x: a.x + a.nx * d, y: a.y - 0.3, z: a.z + a.nz * d, h: 0.8 + row * 0.8, ang });
        for (let c = 0; c < 3; c++) if (R() < 0.85) crowdList.push({ x: a.x + a.nx * d + a.tx * (c - 1) * 1.3, y: a.y + 0.8 + row * 0.8 - 0.3, z: a.z + a.nz * d + a.tz * (c - 1) * 1.3, ang });
      }
    }
    // all the stand's steps in one draw call
    const stepGeo = new THREE.BoxGeometry(1.6, 1, 4.05); stepGeo.translate(0, 0.5, 0);
    inst(stepGeo, stepMat, steps, (p, o) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.ang, 0); o.scale.set(1, p.h, 1) }, false);
    // roof
    const a = at(0), ang = Math.atan2(a.tx, a.tz);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(14, 0.4, 90), new THREE.MeshStandardMaterial({ color: TH.night ? '#7b4dff' : '#2b6fd6', roughness: 0.5 }));
    roof.position.set(a.x + a.nx * side * (WALL + 8), a.y + 9.5, a.z + a.nz * side * (WALL + 8)); roof.rotation.set(0, ang, side * 0.12); roof.castShadow = true; group.add(roof);
    const pg = new THREE.CylinderGeometry(0.2, 0.2, 10, 8);
    for (const t of [-40, 0, 40]) { const p = new THREE.Mesh(pg, stepMat); p.position.set(a.x + a.nx * side * (WALL + 14) + a.tx * t, a.y + 4.5, a.z + a.nz * side * (WALL + 14) + a.tz * t); group.add(p) }
    // people: capsule bodies with a head, coloured shirts
    const person = merge([[new THREE.CapsuleGeometry(0.28, 0.5, 3, 8).translate(0, 0.55, 0)], [new THREE.SphereGeometry(0.2, 8, 6).translate(0, 1.18, 0), '#c68e64']]);
    const cm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    cm.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, crowdU);
      sh.vertexShader = 'uniform float uTime,uCheer;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float hh = fract(sin(float(gl_InstanceID)*12.9898)*43758.5453);
        transformed.y += abs(sin(uTime*(5.+hh*4.)+hh*30.))*(0.06+uCheer*0.35)*step(0.3,hh+uCheer);`);
    };
    const shirt = ['#e63946', '#f1faee', '#2b6fd6', '#ffd166', '#06d6a0', '#ef476f', '#8338ec', '#ffffff', '#222222'];
    const cr = inst(person, cm, crowdList, (p, o) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.ang + Math.PI / 2 * -side, 0) }, false);
    crowdList.forEach((p, i) => cr.setColorAt(i, new THREE.Color(shirt[(i * 7) % shirt.length])));
  }

  // start gantry + chequered line
  const lamps = [];
  {
    const a = at(0), ang = Math.atan2(a.tx, a.tz);
    const g = new THREE.Group(); g.position.set(a.x, a.y, a.z); g.rotation.y = ang; group.add(g);
    const pm = new THREE.MeshStandardMaterial({ color: '#20242c', roughness: 0.4, metalness: 0.6 });
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.8, 8, 0.8), pm); p.position.set(sx * (W + 2.2), 4, 0); p.castShadow = true; g.add(p) }
    const chk = canvasTex(512, 64, (c, w, h) => { for (let x = 0; x < 32; x++) for (let y = 0; y < 4; y++) { c.fillStyle = (x + y) % 2 ? '#111' : '#fff'; c.fillRect(x * 16, y * 16, 16, 16) } }, { aniso });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2 * W + 5.2, 1.6, 0.6), [pm, pm, pm, pm, new THREE.MeshStandardMaterial({ map: chk, roughness: 0.5 }), new THREE.MeshStandardMaterial({ map: chk, roughness: 0.5 })]);
    beam.position.set(0, 7.6, 0); beam.castShadow = true; g.add(beam);
    const lg = new THREE.SphereGeometry(0.42, 16, 10);
    for (let k = 0; k < 5; k++) {
      const m = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: '#111', emissive: '#000', roughness: 0.3 }));
      m.position.set((k - 2) * 1.3, 6.3, -0.2); g.add(m); lamps.push(m);
    }
    const line = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, 2.4), new THREE.MeshStandardMaterial({ map: canvasTex(512, 64, (c, w, h) => { for (let x = 0; x < 32; x++) for (let y = 0; y < 4; y++) { c.fillStyle = (x + y) % 2 ? '#151515' : '#f4f4f4'; c.fillRect(x * 16, y * 16, 16, 16) } }, { aniso }), roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }));
    line.rotation.set(-Math.PI / 2, 0, 0); line.rotation.order = 'YXZ'; line.rotation.y = ang; line.position.set(a.x, a.y + 0.06, a.z); line.receiveShadow = true; group.add(line);
  }
  function setLamps(n, green) {
    lamps.forEach((m, k) => { const on = green || k < n; m.material.emissive.set(on ? (green ? '#2bff7a' : '#ff2a2a') : '#000'); m.material.emissiveIntensity = on ? 3 : 0 });
  }

  // bunting / light strings across the track
  const glow = glowTex();
  {
    const flags = [], bulbs = [];
    const spots = [];
    for (let k = 0; k < (TH.night ? 26 : 12); k++) spots.push((k + 0.5) / (TH.night ? 26 : 12) * N);
    const poleMat = new THREE.MeshStandardMaterial({ color: '#3a3a44', roughness: 0.5, metalness: 0.5 });
    const poleGeo = new THREE.CylinderGeometry(0.12, 0.15, 9, 6); poleGeo.translate(0, 4.5, 0);
    const poles = [];
    for (const s of spots) {
      const A = point(s, -WALL - 0.6), B = point(s, WALL + 0.6);
      poles.push(A, B);
      const n = 22;
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = lerp(A.x, B.x, t), z = lerp(A.z, B.z, t), y = lerp(A.y, B.y, t) + 8.7 - Math.sin(t * Math.PI) * 1.2;
        (TH.night ? bulbs : flags).push({ x, y, z, ang: Math.atan2(B.x - A.x, B.z - A.z), i });
      }
    }
    inst(poleGeo, poleMat, poles, (p, o) => o.position.copy(p), false);
    if (flags.length) {
      const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([-0.45, 0, 0, 0.45, 0, 0, 0, -0.9, 0], 3)); fg.computeVertexNormals();
      const fm = inst(fg, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), flags, (p, o) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.ang + Math.PI / 2, 0) }, false);
      const fc = ['#e63946', '#ffd166', '#06d6a0', '#2b6fd6', '#ef476f', '#ffffff'];
      flags.forEach((p, i) => fm.setColorAt(i, new THREE.Color(fc[i % fc.length])));
    }
    if (bulbs.length) {
      const bm = inst(new THREE.SphereGeometry(0.13, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' }), bulbs, (p, o) => o.position.set(p.x, p.y, p.z), false);
      const bc = ['#ffcf6a', '#ff6ad5', '#6ae4ff', '#a8ff6a', '#ffffff'];
      bulbs.forEach((p, i) => bm.setColorAt(i, new THREE.Color(bc[i % bc.length]).multiplyScalar(2.2)));
    }
  }
  // tyre stacks just outside the wall on the outside of every bend
  {
    const tyres = [];
    for (let i = 0; i < N; i += 3) {
      const c = curv[i]; if (Math.abs(c) < 1 / 70) continue;
      // outside of the bend is the side the road turns away from
      const a0 = at(i - 3), a1 = at(i + 3), turn = (a1.tx - a0.tx) * a0.nx + (a1.tz - a0.tz) * a0.nz;
      const side = turn > 0 ? -1 : 1;
      const P = point(i, side * (WALL + 0.75));
      for (let h = 0; h < 4; h++) tyres.push({ x: P.x, y: P.y - 0.3 + h * 0.36, z: P.z, c: (Math.floor(i / 3) + h) % 3 });
    }
    const tg = new THREE.TorusGeometry(0.42, 0.17, 8, 16); tg.rotateX(Math.PI / 2); tg.translate(0, 0.17, 0);
    const tm = inst(tg, new THREE.MeshStandardMaterial({ roughness: 0.85 }), tyres, (p, o) => o.position.set(p.x, p.y, p.z));
    const tc = [new THREE.Color('#1c1c20'), new THREE.Color('#f2f2f2'), new THREE.Color(TH.night ? '#7b4dff' : '#d8323a')];
    tyres.forEach((p, i) => tm.setColorAt(i, tc[p.c]));
  }
  // billboards on the straights: ads for the other games in this collection
  {
    const ads = [
      ['MONSOON GLIDE', 'Fly a paper glider over the rain', '#16233f', '#6fe3d4'],
      ['LEG DAY EXPRESS', 'Run the city with your legs', '#1f5fd1', '#ffd34d'],
      ['RALLY CLUB', 'Your phone is the racket', '#0f3b2a', '#b6ff6a'],
      ['LANTERN RUN', 'Keep the candle alive', '#1b1222', '#ffcf6a'],
      ['CUTTING CHAI', 'Fuel for the fast lane · ₹10', '#5a2b18', '#ffe8c8'],
      ['MASALA KARTS', 'Turn the wheel. Win the cup.', '#0b1424', '#3fe0c5'],
    ];
    const tex = ads.map(([t, sub, bg, fg]) => canvasTex(512, 192, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, bg); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = fg; g.fillRect(0, h - 12, w, 12);
      g.font = '900 italic 64px system-ui,sans-serif'; g.textBaseline = 'middle'; g.fillStyle = fg; g.fillText(t, 26, h * 0.4, w - 52);
      g.font = '600 28px system-ui,sans-serif'; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText(sub, 28, h * 0.74, w - 56);
    }, { aniso }));
    const frameMat = new THREE.MeshStandardMaterial({ color: '#2a2d35', roughness: 0.5, metalness: 0.6 });
    let n = 0;
    for (let i = 20; i < N; i += 9) {
      if (Math.abs(curv[i]) > 1 / 300 || i % 90 > 9) continue;
      const side = (n % 2) ? 1 : -1, a = at(i), P = point(i, side * (WALL + 4));
      const g = new THREE.Group(); g.position.copy(P); g.rotation.y = Math.atan2(a.tx, a.tz) + (side > 0 ? -1 : 1) * Math.PI / 2 * 0.6 + (side > 0 ? Math.PI : 0); group.add(g);
      const m = TH.night ? new THREE.MeshStandardMaterial({ map: tex[n % tex.length], emissiveMap: tex[n % tex.length], emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.5 }) : new THREE.MeshStandardMaterial({ map: tex[n % tex.length], roughness: 0.45 });
      const board = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.4), m); board.position.y = 4.6; g.add(board);
      const back = new THREE.Mesh(new THREE.BoxGeometry(9.3, 3.7, 0.25), frameMat); back.position.set(0, 4.6, -0.15); back.castShadow = true; g.add(back);
      for (const x of [-3, 3]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3, 0.25), frameMat); leg.position.set(x, 1.5, -0.15); g.add(leg) }
      n++;
    }
  }
  // grass tufts on the verges (day track)
  if (!TH.night && Q > 0) {
    const tuftTex = canvasTex(64, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) { const x = 6 + Math.random() * 52, l = 24 + Math.random() * 36; g.strokeStyle = `rgba(${70 + Math.random() * 40 | 0},${120 + Math.random() * 50 | 0},${40 + Math.random() * 20 | 0},1)`; g.lineWidth = 2 + Math.random() * 2; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (Math.random() - 0.5) * 10, h - l / 2, x + (Math.random() - 0.5) * 18, h - l); g.stroke() }
    }, { aniso });
    const tg = merge([[new THREE.PlaneGeometry(1.4, 0.9).translate(0, 0.45, 0)], [new THREE.PlaneGeometry(1.4, 0.9).translate(0, 0.45, 0).rotateY(Math.PI / 2)]]);
    const tufts = scatter(Q === 2 ? 3500 : 1600, WALL + 1.5, 70, (x, z, y) => y > 0.5 && !(sea && z > maxZ + 20), 6);
    inst(tg, new THREE.MeshStandardMaterial({ map: tuftTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }), tufts, (p, o) => { o.position.set(p.x, p.y - 0.15, p.z); o.rotation.set(0, R() * 3, 0); o.scale.setScalar(0.7 + R() * 0.8) }, false);
  }

  // night: street lamps along the walls with pools of light on the road
  if (TH.night) {
    const lampsL = [];
    for (let s = 10; s < N; s += 34) for (const side of [-1, 1]) if ((Math.round(s / 34) + (side > 0 ? 1 : 0)) % 2 === 0) lampsL.push({ s, side });
    const poleGeo = merge([[new THREE.CylinderGeometry(0.1, 0.14, 7, 6).translate(0, 3.5, 0), '#2a2c36'], [new THREE.BoxGeometry(2.4, 0.12, 0.25).translate(-1.1, 7, 0), '#2a2c36']]);
    inst(poleGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), lampsL, (l, o) => { const P = point(l.s, l.side * (WALL + 0.8)); const a = at(l.s); o.position.copy(P); o.rotation.set(0, Math.atan2(a.tx, a.tz) + (l.side > 0 ? 0 : Math.PI) - Math.PI / 2, 0) }, false);
    const heads = lampsL.map(l => point(l.s, l.side * (WALL - 1.4), 6.9));
    inst(new THREE.BoxGeometry(0.5, 0.15, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff2d0').multiplyScalar(3) }), heads, (p, o) => o.position.copy(p), false);
    const poolTex = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,214,150,.32)'); gr.addColorStop(0.6, 'rgba(255,200,130,.1)'); gr.addColorStop(1, 'rgba(255,200,130,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h) });
    const pools = lampsL.map(l => point(l.s, l.side * (WALL - 7), 0.09));
    const pm = inst(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), pools, (p, o) => o.position.copy(p), false);
    pm.receiveShadow = false;
  }

  // ---------- ramps (visible wedges)
  const rampMat = new THREE.MeshStandardMaterial({
    map: canvasTex(128, 256, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f5f5f5' : (TH.night ? '#7b4dff' : '#2b6fd6'); g.fillRect(0, i * h / 8, w, h / 8) } }, { aniso }), roughness: 0.6,
  });
  for (const r of ramps) {
    const rows = 12, pos = [], idx = [], uv = [];
    for (let k = 0; k <= rows; k++) {
      const u = k / rows, s = r.s - r.len + u * r.len, hgt = r.h * Math.pow(u, 1.25) + 0.05;
      const a = at(s);
      for (const d of [r.off - r.hw, r.off + r.hw]) pos.push(a.x + a.nx * d, a.y + hgt, a.z + a.nz * d);
      for (const d of [r.off - r.hw, r.off + r.hw]) pos.push(a.x + a.nx * d, a.y, a.z + a.nz * d);
      uv.push(0, u, 1, u, 0, u, 1, u);
      if (k < rows) { const o = k * 4; idx.push(o, o + 1, o + 4, o + 1, o + 5, o + 4); idx.push(o, o + 4, o + 2, o + 2, o + 4, o + 6); idx.push(o + 1, o + 3, o + 5, o + 3, o + 7, o + 5) }
    }
    const o = rows * 4; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, rampMat); m.material.side = THREE.DoubleSide; m.castShadow = true; m.receiveShadow = true; group.add(m);
  }

  // ---------- boost pads
  const boostTex = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#062a2a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#5ff5e0'; g.lineWidth = 18; g.lineJoin = 'round';
    for (let k = 0; k < 2; k++) { const y = 60 + k * 128; g.beginPath(); g.moveTo(16, y + 50); g.lineTo(64, y); g.lineTo(112, y + 50); g.stroke() }
  }, { repeat: true, aniso });
  boostTex.wrapS = THREE.ClampToEdgeWrapping;
  const boostMat = new THREE.MeshStandardMaterial({ map: boostTex, emissiveMap: boostTex, emissive: '#ffffff', emissiveIntensity: 1.4, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -3 });
  for (const b of boosts) {
    const rows = 6, pos = [], uv = [], idx = [];
    for (let k = 0; k <= rows; k++) {
      const s = b.s + k / rows * b.len, a = at(s);
      for (const d of [b.off + b.hw, b.off - b.hw]) pos.push(a.x + a.nx * d, a.y + 0.08, a.z + a.nz * d);
      uv.push(0, k / rows * 1.5, 1, k / rows * 1.5);
      if (k < rows) { const o = k * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, boostMat); m.material.side = THREE.DoubleSide; m.receiveShadow = true; group.add(m);
  }

  // ---------- item gems
  const gemGeo = new THREE.OctahedronGeometry(0.75, 0); gemGeo.scale(1, 1.35, 1);
  const gemMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', emissive: '#40e0d0', emissiveIntensity: 0.7, roughness: 0.05, metalness: 0.1, transmission: 0, iridescence: 1, iridescenceIOR: 1.6, clearcoat: 1, transparent: true, opacity: 0.92 });
  const gems = [];
  const gemSprite = new THREE.SpriteMaterial({ map: glow, color: '#9ff8ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 });
  for (const f of def.items) for (const off of [-6, -3, 0, 3, 6]) {
    const s = f * N, a = at(s);
    const m = new THREE.Mesh(gemGeo, gemMat.clone()); m.castShadow = true;
    const x = a.x + a.nx * off, z = a.z + a.nz * off;
    m.position.set(x, a.y + 1.2, z); group.add(m);
    const sp = new THREE.Sprite(gemSprite); sp.scale.setScalar(2.6); m.add(sp);
    gems.push({ m, x, z, y: a.y + 1.2, s, d: off, t: 0, hue: (off + 6) / 12 });
  }

  function update(dt, time) {
    skyU.uTime.value = time; crowdU.uTime.value = time;
    boostTex.offset.y = (time * 1.6) % 1;
    if (water) { water.material.normalMap.offset.set(time * 0.004, time * 0.006) }
    for (const g of gems) {
      if (g.t > 0) { g.t -= dt; g.m.visible = g.t <= 0; if (g.t <= 0) g.m.scale.setScalar(0.01) }
      if (g.m.visible) { const sc = Math.min(1, g.m.scale.x + dt * 3); g.m.scale.setScalar(sc) }
      g.m.rotation.y = time * 1.6 + g.hue * 5; g.m.position.y = g.y + Math.sin(time * 2.4 + g.hue * 8) * 0.15;
      g.m.material.emissive.setHSL((time * 0.15 + g.hue) % 1, 0.8, 0.45);
    }
  }

  return {
    def, N, L: N, W, WALL, CURB, px, py, pz, tx, tz, curv, minR, at, point, query, groundY, rampH, ramps, boosts, gems, near, group,
    setLamps, update, crowdU, center: new THREE.Vector3(cx0, 0, cz0), sunDir: new THREE.Vector3(...TH.sun).normalize(), theme: TH, sky: group.userData.sky,
    dispose() { scene.remove(group); scene.remove(group.userData.sky); group.traverse(o => { if (o.geometry) o.geometry.dispose() }) },
  };
}
