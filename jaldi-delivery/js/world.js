// Rangpur: the open city. A 10 x 10 grid of blocks with four districts, a lake, two parks, a beach
// along the east edge and the railway along the south edge. Builds the meshes, the road graph used by
// traffic and the GPS, the named places used by orders, and the solid areas the rider bumps into.
import * as THREE from 'three';
import { canvasTex, rng, clamp, Q, shadowBlob } from './scene.js?v=3';

export const N = 10, P = 70, HW = 7.5, CW = 5, LANE = 2.6;
export const X = i => (i - N / 2) * P;
export const EDGE = X(N) + HW;           // town limit (|x|,|z|)
export const BEACH_X = 404;              // the sand runs from the east road to here
const R = rng(20261218);

// ---------- districts
export const LAKE = { x0: X(1) + HW, x1: X(3) - HW, z0: X(6) + HW, z1: X(8) - HW };
const PARKS = [[4, 5], [8, 1]];
export function district(bi, bj) {
  if (bi >= 1 && bi <= 2 && bj >= 6 && bj <= 7) return 'water';
  if (PARKS.some(p => p[0] === bi && p[1] === bj)) return 'park';
  if (bi < 5 && bj < 5) return 'bazaar';
  if (bi >= 5 && bj < 5) return 'tech';
  if (bi < 5) return 'lake';
  return 'station';
}
export function districtAt(x, z) {
  if (x > EDGE) return 'beach';
  const bi = clamp(Math.floor(x / P + N / 2), 0, N - 1), bj = clamp(Math.floor(z / P + N / 2), 0, N - 1);
  const d = district(bi, bj);
  return d === 'water' || d === 'park' ? (bi < 5 ? 'lake' : 'tech') : d;
}
export const DISTRICT_NAME = { bazaar: 'Old Bazaar', tech: 'Cyber Park', lake: 'Lake Colony', station: 'Station Road', beach: 'Marine Beach' };

// ---------- road graph: nodes at every crossing, edges between neighbours (none through the lake)
const nid = (i, j) => j * (N + 1) + i;
export const nodes = [];
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) nodes.push({ id: nid(i, j), i, j, x: X(i), z: X(j), nb: [] });
const insideLake = (i, j) => i === 2 && j === 7;
const edgeInLake = (i, j, i2, j2) => {
  // the road between two lake blocks
  if (i === i2 && i === 2 && Math.min(j, j2) >= 6 && Math.max(j, j2) <= 8) return true;
  if (j === j2 && j === 7 && Math.min(i, i2) >= 1 && Math.max(i, i2) <= 3) return true;
  return false;
};
export const edges = [];
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
  if (insideLake(i, j)) continue;
  for (const [di, dj] of [[1, 0], [0, 1]]) {
    const i2 = i + di, j2 = j + dj; if (i2 > N || j2 > N || insideLake(i2, j2) || edgeInLake(i, j, i2, j2)) continue;
    const a = nid(i, j), b = nid(i2, j2);
    edges.push({ a, b, h: di === 1 }); nodes[a].nb.push(b); nodes[b].nb.push(a);
  }
}
export const live = n => nodes[n].nb.length > 0;
// shortest path (Dijkstra; the grid is tiny)
// cost(u, v) gives the cost of the road from u to v (default: its length)
export function path(from, to, cost = null) {
  const d = new Float64Array(nodes.length).fill(1e9), prev = new Int32Array(nodes.length).fill(-1), done = new Uint8Array(nodes.length);
  d[from] = 0;
  for (;;) {
    let u = -1, best = 1e9; for (let k = 0; k < nodes.length; k++) if (!done[k] && d[k] < best) { best = d[k]; u = k }
    if (u < 0 || u === to) break; done[u] = 1;
    for (const v of nodes[u].nb) { const w = d[u] + (cost ? cost(u, v) : P); if (w < d[v]) { d[v] = w; prev[v] = u } }
  }
  if (d[to] >= 1e9) return null;
  const out = [to]; while (out[0] !== from) out.unshift(prev[out[0]]);
  return { nodes: out, len: d[to] };
}
export const edgeKey = (a, b) => a < b ? a * 1000 + b : b * 1000 + a;
// the road a point is on: nearest edge + how far along it
export function nearestEdge(x, z) {
  let best = null, bd = 1e9;
  for (const e of edges) {
    const A = nodes[e.a], B = nodes[e.b];
    const t = clamp(e.h ? (x - A.x) / P : (z - A.z) / P, 0, 1);
    const px = A.x + (B.x - A.x) * t, pz = A.z + (B.z - A.z) * t, dd = Math.hypot(x - px, z - pz);
    if (dd < bd) { bd = dd; best = { e, t, d: dd, px, pz } }
  }
  return best;
}

// ---------- lots (building plots) around each block, and named places
export const lots = [];
export const blocks = [];
for (let bj = 0; bj < N; bj++) for (let bi = 0; bi < N; bi++) {
  const d = district(bi, bj), x0 = X(bi) + HW, x1 = X(bi + 1) - HW, z0 = X(bj) + HW, z1 = X(bj + 1) - HW;
  blocks.push({ bi, bj, d, x0, x1, z0, z1 });
  if (d === 'water' || d === 'park') continue;
  const depth = d === 'tech' ? 22 : d === 'station' ? 18 : 15;
  const S = x1 - x0; // 55
  // north and south rows run the full width; east and west rows fill the gap between them
  const rows = [
    { side: 'n', a: 0, b: S, nx: 0, nz: -1 }, { side: 's', a: 0, b: S, nx: 0, nz: 1 },
    { side: 'w', a: depth, b: S - depth, nx: -1, nz: 0 }, { side: 'e', a: depth, b: S - depth, nx: 1, nz: 0 },
  ];
  for (const r of rows) {
    let u = r.a;
    const wMin = d === 'tech' ? 14 : d === 'station' ? 12 : 7, wMax = d === 'tech' ? 22 : d === 'station' ? 20 : 12;
    while (u < r.b - 2) {
      let w = wMin + R() * (wMax - wMin); if (r.b - (u + w) < wMin * 0.8) w = r.b - u;
      const c = u + w / 2;
      let cx, cz, lw, ld;
      if (r.side === 'n' || r.side === 's') { cx = x0 + c; cz = r.side === 'n' ? z0 + depth / 2 : z1 - depth / 2; lw = w; ld = depth }
      else { cz = z0 + c; cx = r.side === 'w' ? x0 + depth / 2 : x1 - depth / 2; lw = depth; ld = w }
      lots.push({ bi, bj, d, side: r.side, nx: r.nx, nz: r.nz, cx, cz, sx: lw, sz: ld, w, depth,
        fx: cx + r.nx * (depth / 2 + 2.2), fz: cz + r.nz * (depth / 2 + 2.2), // door point, out on the footpath
        h: 0, num: lots.length });
      u += w;
    }
  }
}
const H_RANGE = { bazaar: [6.5, 15], lake: [5.5, 10], tech: [22, 62], station: [7, 13] };
for (const l of lots) { const [a, b] = H_RANGE[l.d]; l.h = a + Math.pow(R(), l.d === 'tech' ? 1.4 : 1) * (b - a); if (l.d !== 'tech') l.h = Math.round(l.h / 3.1) * 3.1 + 0.6 }

function lotOf(bi, bj, side, frac = 0.5) {
  const ls = lots.filter(l => l.bi === bi && l.bj === bj && l.side === side);
  if (!ls.length) return null;
  return ls[clamp(Math.floor(frac * ls.length), 0, ls.length - 1)];
}
// named places (keys are used by levels.js). kind: shop (pickup) / home / office / special
const PLACE_DEF = [
  ['didi', 'Jaldi Delivery', 'shop', 2, 2, 's', 0.5, '#ff6b3d'],
  ['nani', "Nani's house", 'home', 0, 1, 'e', 0.4],
  ['lalit', 'Lalit Sweets', 'shop', 3, 1, 'n', 0.6, '#e83f6f'],
  ['verma', 'Verma House', 'home', 1, 3, 'w', 0.5],
  ['shaadi', 'Shubh Vivah Hall', 'special', 3, 4, 's', 0.5, '#d9a400'],
  ['chemist', 'Shiv Medicals', 'shop', 4, 3, 'e', 0.5, '#20a060'],
  ['repair', 'FixIt Mobiles', 'shop', 4, 1, 'n', 0.3, '#2f7de1'],
  ['kirana', 'Gupta Kirana', 'shop', 1, 0, 's', 0.5, '#7a5cff'],
  ['chai', 'Chotu Chai', 'shop', 0, 4, 'e', 0.5, '#c0662b'],
  ['bakery', 'Rosy Bakery', 'shop', 3, 5, 'e', 0.5, '#ff7aa8'],
  ['bday', 'Lakeview Apts', 'home', 0, 6, 'e', 0.5],
  ['lake1', 'Lake Colony B-4', 'home', 0, 8, 'n', 0.3],
  ['lake2', 'Lake Colony C-11', 'home', 3, 7, 'e', 0.6],
  ['lake3', 'Lake Colony D-2', 'home', 4, 9, 'n', 0.5],
  ['lake4', 'Lake Colony A-7', 'home', 3, 6, 'w', 0.5],
  ['clinic', "Dr Fatima's Clinic", 'special', 2, 8, 'n', 0.5, '#2bb3c0'],
  ['school', 'Sunrise School', 'special', 1, 9, 'n', 0.5, '#f2a900'],
  ['mess', 'Annapurna Mess', 'shop', 5, 3, 'w', 0.5, '#ff9a2e'],
  ['towerB', 'Cyber Tower B', 'office', 7, 1, 'w', 0.5],
  ['off1', 'Byte Labs', 'office', 6, 0, 's', 0.5],
  ['off2', 'Nimbus Infotech', 'office', 8, 2, 'n', 0.5],
  ['off3', 'Orbit Systems', 'office', 9, 3, 'w', 0.5],
  ['off4', 'Pixel Works', 'office', 6, 4, 'e', 0.5],
  ['rockyC', 'Sky Heights', 'home', 9, 0, 's', 0.5],
  ['kulfi', 'Kulfi Corner', 'shop', 6, 7, 'e', 0.5, '#4fc3f7'],
  ['godown', 'Mega Sale Godown', 'shop', 8, 6, 'w', 0.5, '#9c27b0'],
  ['sta1', 'Railway Colony 14', 'home', 5, 8, 'n', 0.5],
  ['sta2', 'Railway Colony 27', 'home', 7, 9, 'n', 0.4],
  ['sta3', 'Station Mandi', 'shop', 9, 8, 'w', 0.5, '#8bc34a'],
  ['sta4', 'Anchor Lane 5', 'home', 6, 5, 'n', 0.5],
];
export const places = {};
for (const [key, name, kind, bi, bj, side, frac, col] of PLACE_DEF) {
  const l = lotOf(bi, bj, side, frac); if (!l) { console.warn('no lot for', key); continue }
  l.place = key; if (col) l.sign = col;
  places[key] = { key, name, kind, x: l.fx, z: l.fz, nx: l.nx, nz: l.nz, lot: l, col: col || '#ffd86a', d: l.d };
}
// specials outside the blocks
places.station = { key: 'station', name: 'Rangpur Junction', kind: 'special', x: (X(7) + X(8)) / 2, z: EDGE - 1.5, nx: 0, nz: 1, col: '#e53935', d: 'station' };
for (const [k, z, n] of [['stall1', 40, 'Sea Breeze Stall'], ['stall2', 150, 'Bhel Bhai'], ['stall3', 270, 'Coconut Raja']]) places[k] = { key: k, name: n, kind: 'special', x: EDGE + 14, z, nx: -1, nz: 0, col: '#ffca28', d: 'beach' };
// every other lot is an address for free-ride orders
const STREET = { bazaar: ['Chandni Gali', 'Kapda Bazaar', 'Purani Mandi', 'Ghanta Ghar Rd'], lake: ['Lake Colony', 'Kamal Vihar', 'Jheel Marg'], tech: ['Cyber Park', 'Silicon Ave', 'IT Towers'], station: ['Railway Colony', 'Godown Rd', 'Anchor Lane'] };
export function addressOf(l) { if (l.place) return places[l.place].name; const s = STREET[l.d]; return `${(l.num % 97) + 1}, ${s[(l.bi * 7 + l.bj) % s.length]}` }

// ---------- solids
export const solids = []; // axis aligned boxes {x0,x1,z0,z1}
for (const b of blocks) if (b.d !== 'park') solids.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, d: b.d });
export const trees = []; // round obstacles {x,z,r}

// ---------- materials
function noiseCanvas(g, w, h, base, amt, n = 9000, sz = 2) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let k = 0; k < n; k++) { const v = (Math.random() - 0.5) * amt; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(Math.random() * w, Math.random() * h, sz, sz) }
}
const aniso = Q === 2 ? 8 : 4;
function roadTex() {
  // across: 0..15 m (u), along: 0..55 m (v). 17 px per metre across, 18.6 along
  return canvasTex(256, 1024, (g, w, h) => {
    const m = w / 15;
    noiseCanvas(g, w, h, '#4a4c52', 0.09, 26000);
    // tar patches and wear in the wheel tracks
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(20,20,24,${0.05 + Math.random() * 0.12})`; g.beginPath(); g.ellipse(m * (3 + Math.random() * 9), Math.random() * h, 8 + Math.random() * 30, 20 + Math.random() * 60, 0, 0, 7); g.fill() }
    for (const u of [4.2, 6.2, 8.8, 10.8]) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(u * m - 6, 0, 12, h) }
    // footpaths: square tiles with a kerb
    for (const [u0, u1] of [[0, 2.5], [12.5, 15]]) {
      g.fillStyle = '#a49a8b'; g.fillRect(u0 * m, 0, (u1 - u0) * m, h);
      g.strokeStyle = 'rgba(60,50,40,.35)'; g.lineWidth = 1.2;
      for (let v = 0; v < h; v += 0.6 * m) { g.beginPath(); g.moveTo(u0 * m, v); g.lineTo(u1 * m, v); g.stroke() }
      for (let u = u0; u <= u1; u += 0.62) { g.beginPath(); g.moveTo(u * m, 0); g.lineTo(u * m, h); g.stroke() }
      for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.12})`; g.fillRect(u0 * m + Math.random() * (u1 - u0) * m, Math.random() * h, 3, 3) }
    }
    // kerb stones: black and yellow (as on Indian main roads)
    for (const u of [2.5, 12.5]) for (let v = 0, k = 0; v < h; v += 18, k++) { g.fillStyle = k % 2 ? '#e8c43a' : '#2a2a2a'; g.fillRect(u * m - 5, v, 10, 18) }
    // white edge lines and a dashed centre line
    g.fillStyle = 'rgba(240,240,232,.85)'; g.fillRect(2.95 * m, 0, 3, h); g.fillRect(12.05 * m - 3, 0, 3, h);
    for (let v = 20; v < h; v += 80) g.fillRect(7.5 * m - 2.5, v, 5, 44);
  }, { aniso, repeat: [1, 1] });
}
function crossTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const m = w / 15;
    noiseCanvas(g, w, h, '#4a4c52', 0.09, 6000);
    g.fillStyle = '#a49a8b';
    for (const [x, y] of [[0, 0], [12.5, 0], [0, 12.5], [12.5, 12.5]]) g.fillRect(x * m, y * m, 2.5 * m, 2.5 * m);
    // zebra crossings on all four arms
    g.fillStyle = 'rgba(240,240,232,.82)';
    for (let u = 3; u < 12.3; u += 0.9) { g.fillRect(u * m, 0.2 * m, 0.5 * m, 2.1 * m); g.fillRect(u * m, 12.7 * m, 0.5 * m, 2.1 * m); g.fillRect(0.2 * m, u * m, 2.1 * m, 0.5 * m); g.fillRect(12.7 * m, u * m, 2.1 * m, 0.5 * m) }
  }, { aniso });
}
const grassTex = () => canvasTex(256, 256, (g, w, h) => { noiseCanvas(g, w, h, '#6f8f3e', 0.16, 14000, 2); for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(${90 + Math.random() * 60},${80 + Math.random() * 40},40,.18)`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 6 + Math.random() * 20, 0, 7); g.fill() } }, { repeat: [1, 1], aniso });
const sandTex = () => canvasTex(256, 256, (g, w, h) => noiseCanvas(g, w, h, '#c9b385', 0.14, 16000, 2), { repeat: [1, 1], aniso });
const paveTex = () => canvasTex(128, 128, (g, w, h) => { noiseCanvas(g, w, h, '#9c9284', 0.1, 3000); g.strokeStyle = 'rgba(50,40,30,.3)'; for (let k = 0; k <= 8; k++) { g.beginPath(); g.moveTo(k * 16, 0); g.lineTo(k * 16, h); g.moveTo(0, k * 16); g.lineTo(w, k * 16); g.stroke() } }, { repeat: [1, 1] });

// buildings: one box per lot, windows and shopfronts drawn in world space by the shader
function buildingMat(style, U) {
  const m = new THREE.MeshStandardMaterial({ roughness: style === 'tech' ? 0.35 : 0.85, metalness: style === 'tech' ? 0.25 : 0 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uNight = U.uNight; sh.uniforms.uWet = U.uWet;
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN; varying float vTop; varying float vH;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vWP = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; vWN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
      vH = length(instanceMatrix[1].xyz); vTop = (1.0 - position.y) * vH;`);
    const S = {
      bazaar: 'vec2 cs = vec2(3.1, 3.1); float shopH = 3.6; float glassAmt = 0.0;',
      lake: 'vec2 cs = vec2(3.4, 3.1); float shopH = 0.0; float glassAmt = 0.0;',
      tech: 'vec2 cs = vec2(1.8, 3.6); float shopH = 0.0; float glassAmt = 1.0;',
      station: 'vec2 cs = vec2(6.0, 4.0); float shopH = 0.0; float glassAmt = 0.0;',
    }[style];
    sh.fragmentShader = 'uniform float uNight, uWet; varying vec3 vWP; varying vec3 vWN; varying float vTop; varying float vH;\nfloat hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
        ${S}
        float wallF = 1.0 - step(0.6, abs(vWN.y));
        float along = abs(vWN.x) > 0.5 ? vWP.z : vWP.x;
        vec2 wuv = vec2(along, vWP.y - shopH) / cs;
        vec2 cell = floor(wuv), f = fract(wuv);
        float bid = hh(floor(vec2(vWP.x - vWN.x * 2.0, vWP.z - vWN.z * 2.0) / 9.0));
        float win;
        if (glassAmt > 0.5) {
          win = wallF * step(0.07, f.x) * step(0.1, f.y) * step(vWP.y, vH - 1.2);
        } else {
          float ww = ${style === 'station' ? '0.22' : '0.3'};
          win = wallF * step(ww, f.x) * step(f.x, 1.0 - ww) * step(0.28, f.y) * step(f.y, 0.8) * step(0.0, wuv.y) * step(vTop, vH) * step(1.2, vTop);
        }
        float lit = step(0.5, hh(cell + bid * 17.0));
        vec3 glass = glassAmt > 0.5 ? mix(vec3(0.32, 0.5, 0.58), vec3(0.05, 0.08, 0.12), uNight) : mix(vec3(0.14, 0.17, 0.2), vec3(0.05, 0.05, 0.07), uNight);
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, win * 0.95);
        // window sills / slab lines
        diffuseColor.rgb *= 1.0 - wallF * 0.16 * (1.0 - glassAmt) * step(f.y, 0.07) * step(0.0, wuv.y);
        // parapet band at the roof edge, and grime streaks
        diffuseColor.rgb *= 1.0 - wallF * 0.12 * step(vTop, 0.7);
        diffuseColor.rgb *= 1.0 - wallF * 0.1 * (1.0 - glassAmt) * smoothstep(3.0, 0.0, vTop) * hh(vec2(floor(along * 2.0), 3.0));
        float roofF = step(0.6, vWN.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.52, 0.48) * (0.85 + 0.2 * hh(floor(vWP.xz))), roofF * 0.85);
        float shop = 0.0, shopLit = 0.0;
        if (shopH > 0.0 && vWP.y < shopH && wallF > 0.5) {
          float sc = floor(along / 3.6), sf = fract(along / 3.6), sh2 = hh(vec2(sc, bid * 9.0));
          shop = 1.0;
          float open = step(0.35, sh2);
          vec3 shut = mix(vec3(0.42, 0.44, 0.46), vec3(0.55, 0.3, 0.2), step(0.8, sh2)) * (0.8 + 0.2 * step(0.5, fract(vWP.y * 6.0)));
          vec3 inside = mix(vec3(0.16, 0.12, 0.09), vec3(0.95, 0.75, 0.45), step(0.5, hh(vec2(sc, 5.0))) * 0.35);
          vec3 c = mix(shut, inside, open * step(0.06, sf) * step(sf, 0.94) * step(vWP.y, 2.8));
          diffuseColor.rgb = c;
          shopLit = open * step(0.06, sf) * step(sf, 0.94) * step(vWP.y, 2.8);
        }
        float winLit = win * lit * uNight;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.12, win * glassAmt);`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vec3(1.0, 0.74, 0.42) * winLit * (0.45 + 0.6 * hh(cell * 1.7)) * (glassAmt > 0.5 ? 0.7 : 1.0) + vec3(1.0, 0.8, 0.5) * shopLit * (0.25 + uNight * 1.1);`);
  };
  return m;
}

// ---------- build
export function buildWorld(scene) {
  const G = new THREE.Group(); scene.add(G);
  const U = { uNight: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 } };
  const dummy = new THREE.Object3D();
  const inst = (geo, mat, list, place, { shadow = true, recv = true, color = null } = {}) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    list.forEach((p, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); place(p, dummy, i); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (color) m.setColorAt(i, new THREE.Color(color(p, i))) });
    m.count = list.length; m.castShadow = shadow && Q > 0; m.receiveShadow = recv; G.add(m); return m;
  };

  // ground beyond town: fields to the west and north, sand and sea east, the railway south
  {
    const gt = grassTex(); gt.repeat.set(140, 140);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: gt, roughness: 1 }));
    g.position.y = -0.05; g.receiveShadow = true; G.add(g);
    const st = sandTex(); st.repeat.set(12, 160);
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(130, 1400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: st, roughness: 1 }));
    sand.position.set(EDGE + 58, 0.01, 0); sand.receiveShadow = true; G.add(sand);
  }
  // sea
  const seaU = { uTime: U.uTime, uNight: U.uNight };
  {
    const m = new THREE.MeshStandardMaterial({ color: '#1f7a94', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.94 });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, seaU);
      sh.vertexShader = 'uniform float uTime; varying vec3 vWP2;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wp0 = modelMatrix * vec4(transformed, 1.0); vWP2 = wp0.xyz;
        transformed.z += sin(wp0.x * 0.08 - uTime * 1.3) * 0.35 + sin(wp0.z * 0.05 + uTime * 0.7) * 0.25;`);
      sh.fragmentShader = 'uniform float uTime, uNight; varying vec3 vWP2;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + vec3(sin(vWP2.x * 0.7 + uTime * 2.0) * 0.06 + sin(vWP2.z * 1.3 - uTime) * 0.04, 0.0, cos(vWP2.z * 0.9 + uTime * 1.6) * 0.06));`)
        .replace('#include <map_fragment>', `float foam = smoothstep(${(BEACH_X + 2).toFixed(1)}, ${BEACH_X.toFixed(1)} - 3.0 + sin(vWP2.z * 0.05 + uTime) * 2.0, vWP2.x);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.96, 0.95), foam * 0.8);`);
    };
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1200, 2400, 60, 60).rotateX(-Math.PI / 2), m);
    s.position.set(BEACH_X + 600 - 6, -0.25, 0); s.receiveShadow = true; G.add(s);
  }
  // roads and crossings
  const rt = roadTex(), ct = crossTex();
  const roadMat = new THREE.MeshStandardMaterial({ map: rt, roughness: 0.92 });
  const wetHook = m => { m.onBeforeCompile = sh => { sh.uniforms.uWet = U.uWet; sh.fragmentShader = 'uniform float uWet;\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.22, uWet); diffuseColor.rgb *= 1.0 - uWet * 0.25;') } };
  wetHook(roadMat);
  const segL = P - 2 * HW;
  inst(new THREE.PlaneGeometry(2 * HW, segL).rotateX(-Math.PI / 2), roadMat, edges, (e, o) => {
    const A = nodes[e.a], B = nodes[e.b]; o.position.set((A.x + B.x) / 2, 0.02, (A.z + B.z) / 2); if (e.h) o.rotation.y = Math.PI / 2;
  }, { shadow: false });
  const crossMat = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.92 }); wetHook(crossMat);
  inst(new THREE.PlaneGeometry(2 * HW, 2 * HW).rotateX(-Math.PI / 2), crossMat, nodes.filter(n => n.nb.length), (n, o) => o.position.set(n.x, 0.021, n.z), { shadow: false });
  // block slabs: paving (built), grass (parks)
  {
    const pt = paveTex(); pt.repeat.set(12, 12);
    const slab = new THREE.BoxGeometry(1, 0.24, 1).translate(0, 0.12 - 0.1, 0);
    inst(slab, new THREE.MeshStandardMaterial({ map: pt, roughness: 0.95 }), blocks.filter(b => b.d !== 'park' && b.d !== 'water'), (b, o) => { o.position.set((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2); o.scale.set(b.x1 - b.x0, 1, b.z1 - b.z0) }, { shadow: false });
    const gt = grassTex(); gt.repeat.set(5, 5);
    inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: gt, roughness: 1, color: '#c8e0a0' }), blocks.filter(b => b.d === 'park'), (b, o) => { o.position.set((b.x0 + b.x1) / 2, 0.03, (b.z0 + b.z1) / 2); o.scale.set(b.x1 - b.x0, 1, b.z1 - b.z0) }, { shadow: false });
  }
  // the lake
  {
    const { x0, x1, z0, z1 } = LAKE;
    const m = new THREE.MeshStandardMaterial({ color: '#3d7f86', roughness: 0.06, metalness: 0.3 });
    m.onBeforeCompile = sh => { sh.uniforms.uTime = U.uTime; sh.fragmentShader = 'uniform float uTime;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal + vec3(sin(vViewPosition.x * 1.3 + uTime * 1.5) * 0.03, 0.0, cos(vViewPosition.y * 1.1 + uTime) * 0.03));`) };
    const w = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), m); w.position.set((x0 + x1) / 2, -0.35, (z0 + z1) / 2); w.receiveShadow = true; G.add(w);
    // stone edge + railing posts
    const edge = new THREE.MeshStandardMaterial({ color: '#b3aa98', roughness: 0.9 });
    for (const [cx, cz, sx, sz] of [[(x0 + x1) / 2, z0, x1 - x0 + 1, 1], [(x0 + x1) / 2, z1, x1 - x0 + 1, 1], [x0, (z0 + z1) / 2, 1, z1 - z0 + 1], [x1, (z0 + z1) / 2, 1, z1 - z0 + 1]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.7, sz), edge); b.position.set(cx, 0.1, cz); b.receiveShadow = b.castShadow = true; G.add(b);
    }
    const posts = []; for (let x = x0; x <= x1; x += 2.4) { posts.push([x, z0]); posts.push([x, z1]) } for (let z = z0 + 2.4; z < z1; z += 2.4) { posts.push([x0, z]); posts.push([x1, z]) }
    inst(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6).translate(0, 0.9, 0), new THREE.MeshStandardMaterial({ color: '#2f6f4f', roughness: 0.5, metalness: 0.4 }), posts, (p, o) => o.position.set(p[0], 0, p[1]), { shadow: false });
    // a little island temple and boats
    const isl = new THREE.Mesh(new THREE.CylinderGeometry(7, 8, 1, 24), new THREE.MeshStandardMaterial({ color: '#7e8f52', roughness: 1 })); isl.position.set((x0 + x1) / 2, -0.1, (z0 + z1) / 2); G.add(isl);
    const tm = new THREE.Group(); tm.position.copy(isl.position);
    const wall = new THREE.MeshStandardMaterial({ color: '#f1e6cf', roughness: 0.8 }), saf = new THREE.MeshStandardMaterial({ color: '#f08a24', roughness: 0.6 });
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(5, 3.4, 5), wall); b1.position.y = 2; tm.add(b1);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(2.6, 6.5, 8), wall); sp.position.y = 6.9; tm.add(sp);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), saf); fl.position.set(0.6, 10.4, 0); tm.add(fl);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2), wall); pole.position.y = 10; tm.add(pole);
    tm.traverse(o => { if (o.isMesh) { o.castShadow = Q > 0; o.receiveShadow = true } }); G.add(tm);
    const boatM = new THREE.MeshStandardMaterial({ color: '#c8432f', roughness: 0.7 });
    for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 4), boatM); b.position.set(x0 + 12 + k * 22, -0.2, z0 + 10 + (k % 2) * 60); b.rotation.y = k; G.add(b) }
  }

  // buildings, one mesh per district style
  const PAL = {
    bazaar: ['#f3b8c4', '#f6d77a', '#8fd6cf', '#bfe08a', '#f7c59f', '#eeeae0', '#c9b8ef', '#f29e7a', '#9ec9f0', '#e6d2a8'],
    lake: ['#f4efe3', '#e9dcc0', '#f2d6c9', '#dfe9d4', '#e8e0f0', '#fbe6b8', '#d6e4ea'],
    tech: ['#d8dfe6', '#b8c4cc', '#e6e9ec', '#9fb4c2', '#c7d3d9'],
    station: ['#d9a868', '#c5b49a', '#b7a07e', '#e0c9a0', '#a9b0a6', '#cf8f6b'],
  };
  const bGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const meshes = {};
  for (const st of ['bazaar', 'lake', 'tech', 'station']) {
    const list = lots.filter(l => l.d === st);
    meshes[st] = inst(bGeo, buildingMat(st, U), list, (l, o) => { o.position.set(l.cx, 0.1, l.cz); o.scale.set(l.sx - 0.3, l.h, l.sz - 0.3) }, { color: (l, i) => l.sign && l.place === 'didi' ? '#ffd3b0' : PAL[st][(l.num * 7 + l.bi) % PAL[st].length] });
  }
  // rooftop water tanks (the black ones on every Indian roof), and AC boxes
  {
    const tanks = lots.filter(l => l.d !== 'tech' && R() < 0.55);
    inst(new THREE.CylinderGeometry(0.75, 0.75, 1.4, 12).translate(0, 0.7, 0), new THREE.MeshStandardMaterial({ color: '#1e1f22', roughness: 0.55 }), tanks, (l, o) => o.position.set(l.cx + (R() - 0.5) * (l.sx - 3), l.h + 0.1, l.cz + (R() - 0.5) * (l.sz - 3)));
    const sheds = lots.filter(l => l.d !== 'tech' && R() < 0.35);
    inst(new THREE.BoxGeometry(2.6, 2.2, 2.6).translate(0, 1.1, 0), new THREE.MeshStandardMaterial({ color: '#d8d0c0', roughness: 0.9 }), sheds, (l, o) => o.position.set(l.cx + (R() - 0.5) * (l.sx - 4), l.h + 0.1, l.cz + (R() - 0.5) * (l.sz - 4)));
    const tech = lots.filter(l => l.d === 'tech');
    inst(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#7d8a94', roughness: 0.6, metalness: 0.5 }), tech, (l, o) => { o.position.set(l.cx, l.h + 0.1, l.cz); o.scale.set(l.sx * 0.45, 2.4, l.sz * 0.45) });
    // ACs stuck on bazaar walls
    const acs = [];
    for (const l of lots) if (l.d === 'bazaar' || l.d === 'lake') for (let k = 0; k < 2; k++) if (R() < 0.5) acs.push({ l, u: (R() - 0.5) * (l.w - 2), y: 4.5 + Math.floor(R() * Math.max(1, (l.h - 5) / 3.1)) * 3.1 });
    inst(new THREE.BoxGeometry(0.9, 0.6, 0.5), new THREE.MeshStandardMaterial({ color: '#e8e8e2', roughness: 0.6 }), acs, (a, o) => {
      const l = a.l, f = l.depth / 2 + 0.1; o.position.set(l.cx + l.nx * f + (l.nz ? a.u : 0), a.y, l.cz + l.nz * f + (l.nx ? a.u : 0)); o.rotation.y = Math.atan2(l.nx, l.nz);
    });
  }
  // bazaar awnings (striped cloth over the shops) and balconies
  {
    const aw = lots.filter(l => l.d === 'bazaar' && !l.place && R() < 0.7);
    const awMat = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide });
    const geo = new THREE.BoxGeometry(1, 0.08, 1.6).translate(0, 0, 0.8); geo.rotateX(0.32);
    const col = ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#00897b', '#fdd835'];
    inst(geo, awMat, aw, (l, o) => { const f = l.depth / 2; o.position.set(l.cx + l.nx * f, 3.25, l.cz + l.nz * f); o.rotation.y = Math.atan2(l.nx, l.nz); o.scale.set(l.w * 0.85, 1, 1) }, { color: (l, i) => col[i % col.length] });
    const bal = []; for (const l of lots) if ((l.d === 'bazaar' || l.d === 'lake') && l.h > 7) for (let y = 6.6; y < l.h - 1; y += 3.1) if (R() < 0.45) bal.push({ l, y });
    inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#efe9dd', roughness: 0.8 }), bal, (b, o) => { const l = b.l, f = l.depth / 2 + 0.55; o.position.set(l.cx + l.nx * f, b.y - 0.3, l.cz + l.nz * f); o.rotation.y = Math.atan2(l.nx, l.nz); o.scale.set(Math.min(4, l.w * 0.5), 0.9, 1.1) });
  }
  // signboards with names on the named places, plus generic colourful boards
  const signs = [];
  {
    const mk = (pl) => {
      const tex = canvasTex(512, 128, (g, w, h) => {
        g.fillStyle = pl.col; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 0, w, 10);
        g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
        g.fillStyle = '#fff'; g.font = '900 62px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        let t = pl.name.toUpperCase(); let fs = 62; while (g.measureText(t).width > w - 40 && fs > 20) { fs -= 2; g.font = `900 ${fs}px system-ui,sans-serif` }
        g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 4; g.fillText(t, w / 2, h / 2 + 3);
      });
      const m = new THREE.Mesh(new THREE.BoxGeometry(Math.min(9, (pl.lot ? pl.lot.w : 8) * 0.8), 1.5, 0.25), [0, 1, 2, 3, 4, 5].map(i => i === 4 ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0 }) : new THREE.MeshStandardMaterial({ color: '#333', roughness: 0.6 })));
      return m;
    };
    for (const k in places) {
      const pl = places[k]; if (!pl.lot || pl.kind === 'home') continue;
      const m = mk(pl), l = pl.lot, f = l.depth / 2 + 0.2;
      m.position.set(l.cx + l.nx * f, pl.d === 'tech' ? 4.6 : 4.2, l.cz + l.nz * f); m.rotation.y = Math.atan2(l.nx, l.nz); m.castShadow = Q > 0; G.add(m); signs.push(m.material[4]);
    }
  }
  // street lamps along every road, both sides, staggered
  const lampPts = [];
  for (const e of edges) {
    const A = nodes[e.a], B = nodes[e.b];
    for (const k of [0.3, 0.75]) {
      const side = k < 0.5 ? 1 : -1, x = A.x + (B.x - A.x) * k, z = A.z + (B.z - A.z) * k;
      lampPts.push({ x: x + (e.h ? 0 : side * 6.7), z: z + (e.h ? side * 6.7 : 0), rot: e.h ? (side > 0 ? Math.PI : 0) : (side > 0 ? -Math.PI / 2 : Math.PI / 2) });
    }
  }
  const lampHeadMat = new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffcc80', emissiveIntensity: 0 });
  {
    const pole = new THREE.CylinderGeometry(0.08, 0.12, 7, 6).translate(0, 3.5, 0);
    inst(pole, new THREE.MeshStandardMaterial({ color: '#5b6066', roughness: 0.5, metalness: 0.5 }), lampPts, (p, o) => o.position.set(p.x, 0, p.z));
    const arm = new THREE.BoxGeometry(0.08, 0.08, 1.6).translate(0, 6.95, 0.8);
    inst(arm, new THREE.MeshStandardMaterial({ color: '#5b6066', roughness: 0.5, metalness: 0.5 }), lampPts, (p, o) => { o.position.set(p.x, 0, p.z); o.rotation.y = p.rot });
    const head = new THREE.BoxGeometry(0.4, 0.14, 0.7).translate(0, 6.9, 1.55);
    inst(head, lampHeadMat, lampPts, (p, o) => { o.position.set(p.x, 0, p.z); o.rotation.y = p.rot }, { shadow: false });
  }
  // pools of lamp light on the road at night (cheap: additive discs)
  const poolMat = new THREE.MeshBasicMaterial({ map: (() => canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,200,120,.9)'); gr.addColorStop(0.5, 'rgba(255,170,90,.35)'); gr.addColorStop(1, 'rgba(255,160,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64) }, { srgb: true }))(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  inst(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), poolMat, lampPts, (p, o) => { o.position.set(p.x + Math.sin(p.rot) * 1.6, 0.05, p.z + Math.cos(p.rot) * 1.6) }, { shadow: false, recv: false });

  // trees: neem / gulmohar style round canopies, palms by the sea
  {
    const tlist = [];
    for (const b of blocks) {
      if (b.d === 'park') {
        for (let k = 0; k < 26; k++) { const x = b.x0 + 4 + R() * (b.x1 - b.x0 - 8), z = b.z0 + 4 + R() * (b.z1 - b.z0 - 8); if (Math.abs(x - (b.x0 + b.x1) / 2) < 6 && Math.abs(z - (b.z0 + b.z1) / 2) < 6) continue; tlist.push({ x, z, s: 0.9 + R() * 0.6, k: R() < 0.25 ? 1 : 0 }); trees.push({ x, z, r: 0.6 }) }
      }
    }
    // along the footpaths in the lake colony and the station district
    for (const e of edges) {
      const A = nodes[e.a], B = nodes[e.b], mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
      const d = districtAt(mx + (e.h ? 0 : 1), mz + (e.h ? 1 : 0));
      if (d !== 'lake' && d !== 'station') continue;
      for (const k of [0.15, 0.55, 0.88]) { if (R() < 0.35) continue; const side = R() < 0.5 ? -1 : 1, x = A.x + (B.x - A.x) * k, z = A.z + (B.z - A.z) * k; tlist.push({ x: x + (e.h ? 0 : side * 6.6), z: z + (e.h ? side * 6.6 : 0), s: 0.75 + R() * 0.4, k: R() < 0.3 ? 1 : 0 }) }
    }
    const trunk = new THREE.CylinderGeometry(0.18, 0.28, 3.2, 6).translate(0, 1.6, 0);
    inst(trunk, new THREE.MeshStandardMaterial({ color: '#5a4332', roughness: 1 }), tlist, (t, o) => { o.position.set(t.x, 0, t.z); o.scale.setScalar(t.s) });
    const crown = new THREE.IcosahedronGeometry(2.4, 1).translate(0, 4.6, 0);
    const pos = crown.attributes.position; for (let i = 0; i < pos.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(pos, i); const k = 1 + (Math.sin(v.x * 3.1) * Math.cos(v.z * 2.7) + Math.sin(v.y * 4)) * 0.09; pos.setXYZ(i, v.x * k, 4.6 + (v.y - 4.6) * 0.82 * k, v.z * k) }
    crown.computeVertexNormals();
    inst(crown, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), tlist, (t, o) => { o.position.set(t.x, 0, t.z); o.scale.setScalar(t.s); o.rotation.y = t.x }, { color: t => t.k ? '#d8452e' : ['#4f7a35', '#5d8a3a', '#3f6b2f'][Math.floor(Math.abs(t.x * 13 + t.z)) % 3] });
    // palms along the beach
    const palms = []; for (let z = -EDGE; z < EDGE; z += 11 + R() * 8) palms.push({ x: EDGE + 6 + R() * 30, z, s: 0.9 + R() * 0.4, r: R() * 6 });
    const pt = new THREE.CylinderGeometry(0.16, 0.26, 7.5, 6, 4).translate(0, 3.75, 0); { const p = pt.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + Math.pow(y / 7.5, 2) * 1.2) } }
    inst(pt, new THREE.MeshStandardMaterial({ color: '#7a6248', roughness: 1 }), palms, (t, o) => { o.position.set(t.x, 0, t.z); o.rotation.y = t.r; o.scale.setScalar(t.s) });
    const fr = new THREE.BufferGeometry(); {
      const v = []; for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); v.push(1.2, 7.5, 0, 1.2 + c * 3.6, 6.2, s * 3.6, 1.2 + c * 1.8 - s * 0.6, 7.7, s * 1.8 + c * 0.6) }
      fr.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); fr.computeVertexNormals();
    }
    inst(fr, new THREE.MeshStandardMaterial({ color: '#4c8a32', roughness: 0.8, side: THREE.DoubleSide }), palms, (t, o) => { o.position.set(t.x, 0, t.z); o.rotation.y = t.r; o.scale.setScalar(t.s) });
    for (const p of palms) trees.push({ x: p.x + 1.2 * Math.cos(p.r), z: p.z - 1.2 * Math.sin(p.r), r: 0.5 });
  }
  // beach stalls with fairy lights
  const fairy = [];
  {
    const cloth = new THREE.MeshStandardMaterial({ color: '#ff7043', roughness: 0.8, side: THREE.DoubleSide });
    for (const k of ['stall1', 'stall2', 'stall3']) {
      const p = places[k], g = new THREE.Group(); g.position.set(p.x + 5, 0, p.z);
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 4), new THREE.MeshStandardMaterial({ color: '#8d5a3b', roughness: 0.9 })); counter.position.y = 0.55; g.add(counter);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.6, 4), cloth); roof.position.y = 3.3; roof.rotation.y = Math.PI / 4; g.add(roof);
      for (const [dx, dz] of [[-1, -1.8], [-1, 1.8], [1, -1.8], [1, 1.8]]) { const po = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6), counter.material); po.position.set(dx, 1.3, dz); g.add(po) }
      g.traverse(o => { if (o.isMesh) { o.castShadow = Q > 0; o.receiveShadow = true } }); G.add(g);
      for (let a = 0; a < 16; a++) fairy.push(new THREE.Vector3(p.x + 5 + Math.cos(a / 16 * 6.28) * 3.2, 2.6 + Math.sin(a * 1.7) * 0.1, p.z + Math.sin(a / 16 * 6.28) * 3.2));
      solids.push({ x0: p.x + 3.8, x1: p.x + 6.2, z0: p.z - 2, z1: p.z + 2, d: 'beach' });
    }
  }
  // railway line, station platform and a train that comes by
  const train = new THREE.Group();
  {
    const rz = EDGE + 18;
    const bal = new THREE.Mesh(new THREE.BoxGeometry(2400, 0.3, 5), new THREE.MeshStandardMaterial({ color: '#7d7468', roughness: 1 })); bal.position.set(0, 0.1, rz); bal.receiveShadow = true; G.add(bal);
    const railM = new THREE.MeshStandardMaterial({ color: '#8a8f96', roughness: 0.3, metalness: 0.8 });
    for (const o of [-0.8, 0.8]) { const r = new THREE.Mesh(new THREE.BoxGeometry(2400, 0.15, 0.1), railM); r.position.set(0, 0.35, rz + o); G.add(r) }
    const sl = []; for (let x = -1200; x < 1200; x += 0.9) sl.push(x);
    inst(new THREE.BoxGeometry(0.25, 0.12, 2.4), new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 1 }), sl, (x, o) => o.position.set(x, 0.28, rz), { shadow: false });
    // platform
    const px = places.station.x;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(110, 1, 6), new THREE.MeshStandardMaterial({ color: '#b8ab98', roughness: 0.9 })); plat.position.set(px, 0.5, EDGE + 9.5); plat.receiveShadow = true; G.add(plat);
    const yel = new THREE.Mesh(new THREE.BoxGeometry(110, 0.02, 0.5), new THREE.MeshStandardMaterial({ color: '#f2c200' })); yel.position.set(px, 1.01, EDGE + 12.2); G.add(yel);
    const roofM = new THREE.MeshStandardMaterial({ color: '#a83a2a', roughness: 0.7 });
    const sroof = new THREE.Mesh(new THREE.BoxGeometry(80, 0.3, 7), roofM); sroof.position.set(px, 5.6, EDGE + 9.5); sroof.rotation.x = 0.06; sroof.castShadow = Q > 0; G.add(sroof);
    for (let k = -38; k <= 38; k += 9.5) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 4.6), new THREE.MeshStandardMaterial({ color: '#2f5d50' })); c.position.set(px + k, 3.3, EDGE + 9.5); G.add(c) }
    const board = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#f5d300'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#111'; g.font = '900 56px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RANGPUR JN.', w / 2, h / 2 + 2) });
    const bd = new THREE.Mesh(new THREE.BoxGeometry(8, 2, 0.2), new THREE.MeshStandardMaterial({ map: board, roughness: 0.6 })); bd.position.set(px, 7, EDGE + 7); G.add(bd);
    solids.push({ x0: px - 55, x1: px + 55, z0: EDGE + 6.5, z1: EDGE + 12.5, d: 'station', plat: true });
    // the train: engine + 8 coaches
    const coachM = new THREE.MeshStandardMaterial({ color: '#2f5f8f', roughness: 0.5, metalness: 0.2 });
    const winTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#2f5f8f'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2e8'; g.fillRect(0, h * 0.62, w, 6); g.fillStyle = '#1a2430'; for (let k = 0; k < 10; k++) g.fillRect(10 + k * 25, 14, 15, 18); g.fillStyle = '#d9a400'; g.fillRect(0, h * 0.75, w, 4) });
    const cm = new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.5 });
    for (let k = 0; k < 9; k++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(21, 3.4, 3.1), k === 0 ? new THREE.MeshStandardMaterial({ color: '#c8432f', roughness: 0.5 }) : [cm, cm, coachM, coachM, cm, cm]);
      c.position.set(-k * 22, 2.3, 0); c.castShadow = Q > 0; train.add(c);
      const rf = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 21, 12, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#6c7a84', roughness: 0.6 })); rf.rotation.z = Math.PI / 2; rf.rotation.y = Math.PI / 2; rf.scale.set(1, 1, 0.3); rf.position.set(-k * 22, 4, 0); train.add(rf);
    }
    train.position.set(-2000, 0.3, rz); G.add(train);
  }
  // hills and a hilltop temple to the north, low hills west: something to look at
  {
    const hm = new THREE.MeshStandardMaterial({ color: '#6f8a58', roughness: 1, flatShading: true });
    for (let k = 0; k < 12; k++) {
      const h = new THREE.Mesh(new THREE.ConeGeometry(70 + R() * 80, 40 + R() * 60, 9), hm);
      const north = k < 8; h.position.set(north ? -500 + k * 140 + R() * 40 : -560 - R() * 60, 0, north ? -560 - R() * 80 : -300 + (k - 8) * 200); G.add(h);
    }
    const tw = new THREE.MeshStandardMaterial({ color: '#f3ead6', roughness: 0.8 });
    const t1 = new THREE.Mesh(new THREE.ConeGeometry(7, 20, 8), tw); t1.position.set(-80, 64, -590); G.add(t1);
  }
  // collectible golden chai cups hidden around town
  const cups = [];
  {
    const spots = [];
    for (const b of blocks.filter(b => b.d === 'park')) spots.push([(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]);
    spots.push([EDGE + 30, -200], [EDGE + 36, 320], [places.station.x - 40, EDGE + 2], [LAKE.x0 - 4, LAKE.z0 - 4]);
    const Rc = rng(7);
    while (spots.length < 20) { const e = edges[Math.floor(Rc() * edges.length)], A = nodes[e.a], B = nodes[e.b], t = 0.3 + Rc() * 0.4; spots.push([A.x + (B.x - A.x) * t + (e.h ? 0 : (Rc() < 0.5 ? -6 : 6)), A.z + (B.z - A.z) * t + (e.h ? (Rc() < 0.5 ? -6 : 6) : 0)]) }
    const cg = new THREE.CylinderGeometry(0.42, 0.3, 0.7, 14, 1, true).translate(0, 0.35, 0);
    const gm = new THREE.MeshStandardMaterial({ color: '#ffcf4a', emissive: '#ff9f1a', emissiveIntensity: 0.6, metalness: 0.9, roughness: 0.25, side: THREE.DoubleSide });
    spots.forEach(([x, z], i) => { const m = new THREE.Mesh(cg, gm); m.position.set(x, 1.1, z); m.castShadow = Q > 0; G.add(m); cups.push({ i, x, z, m }) });
  }

  // sky: gradient dome with sun, moon and stars
  const skyU = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uNight: U.uNight, uGlow: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 32, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; gl_Position.z = p.w * 0.9995; }',
    fragmentShader: `uniform vec3 uZen, uHor, uSun, uGlow; uniform float uNight; varying vec3 vD;
      float hh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.0);
        vec3 c = mix(uHor, uZen, pow(smoothstep(0.0, 0.6, y), 0.75));
        float s = max(dot(d, normalize(uSun)), 0.0);
        c += uGlow * (pow(s, 6.0) * 0.5 + pow(s, 900.0) * 8.0 * (1.0 - uNight));
        vec3 md = normalize(-uSun + vec3(0.0, 0.35, 0.0)); float mo = max(dot(d, md), 0.0);
        c += vec3(0.9, 0.95, 1.0) * pow(mo, 2200.0) * 3.0 * uNight;
        vec3 q = floor(d * 260.0); float st = step(0.9965, hh(q)) * smoothstep(0.05, 0.3, d.y);
        c += vec3(st) * uNight * 0.9;
        c = mix(c, uHor * 0.9, 1.0 - smoothstep(-0.15, 0.0, d.y));
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  sky.renderOrder = -1; sky.frustumCulled = false; G.add(sky);

  return { group: G, U, skyU, sky, lampHeadMat, poolMat, signs, train, cups, fairy, meshes };
}

// moving the rider: keep out of solid boxes and trees, stay inside town (+ the beach)
export function collide(p, r) {
  let hit = null;
  for (const s of solids) {
    if (p.x < s.x0 - r || p.x > s.x1 + r || p.z < s.z0 - r || p.z > s.z1 + r) continue;
    const cx = clamp(p.x, s.x0, s.x1), cz = clamp(p.z, s.z0, s.z1);
    let dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d < 1e-4) { // inside: push out the nearest side
      const o = [p.x - s.x0, s.x1 - p.x, p.z - s.z0, s.z1 - p.z], m = Math.min(...o), k = o.indexOf(m);
      dx = [-1, 1, 0, 0][k]; dz = [0, 0, -1, 1][k]; d = 0; p.x += dx * (m + r); p.z += dz * (m + r);
    } else { p.x = cx + dx / d * r; p.z = cz + dz / d * r; dx /= d; dz /= d }
    hit = { nx: dx, nz: dz };
  }
  for (const t of trees) {
    const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz), m = r + t.r;
    if (d < m && d > 1e-4) { p.x = t.x + dx / d * m; p.z = t.z + dz / d * m; hit = { nx: dx / d, nz: dz / d } }
  }
  const lim = EDGE - 0.6;
  if (p.x < -lim) { p.x = -lim; hit = { nx: 1, nz: 0 } }
  if (p.x > BEACH_X - 4) { p.x = BEACH_X - 4; hit = { nx: -1, nz: 0 } }
  if (p.z < -lim) { p.z = -lim; hit = { nx: 0, nz: 1 } }
  if (p.z > lim && !(p.x > EDGE - 1)) { p.z = lim; hit = { nx: 0, nz: -1 } }
  if (p.x > EDGE - 1 && Math.abs(p.z) > EDGE + 40) { p.z = Math.sign(p.z) * (EDGE + 40); hit = { nx: 0, nz: -Math.sign(p.z) } }
  return hit;
}
export const onSand = (x) => x > EDGE + 0.5;
