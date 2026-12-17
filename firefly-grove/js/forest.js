// The night forest of one level: a winding path, mossy ground, trees, ferns, glowing mushrooms,
// sleeping flowers that open as the grove wakes, drifting mist and shafts of moonlight.
// Everything is placed in path coordinates: s = metres along the path, l = metres to the right.
import * as THREE from 'three';
import { fbm, rng, clamp, smooth, vnoise } from './noise.js?v=1';
import { softDot, Q } from './scene.js?v=1';

// ---------- small geometry helpers
export function merge(list) {
  // list of non-indexed or indexed geometries with position/normal/color
  let n = 0; const gs = list.map(g => { const x = g.index ? g.toNonIndexed() : g; n += x.attributes.position.count; return x });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const g of gs) {
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3); else col.fill(1, o * 3, (o + g.attributes.position.count) * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
export function paint(g, fn) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v, col, i); c.set([col.r, col.g, col.b], i * 3) }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
function blob(r, det, seed, squash = 0.8) {
  const g = new THREE.IcosahedronGeometry(r, det), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const n = v.clone().normalize();
    const k = 1 + 0.28 * vnoise(n.x * 2.3 + seed, n.y * 2.3 + n.z * 1.7) + 0.12 * vnoise(n.x * 6 + seed, n.z * 6 - n.y * 3);
    v.copy(n).multiplyScalar(r * k); v.y *= squash; p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}

// ---------- tree models (merged, vertex coloured, instanced later)
const TRUNK = new THREE.Color(0x2a2228), TRUNK2 = new THREE.Color(0x3b2f35);
function trunk(h, r0, r1, bend, seed) {
  const g = new THREE.CylinderGeometry(r1, r0, h, 8, 8, true); g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), t = y / h, flare = 1 + Math.pow(1 - t, 6) * 0.9;
    p.setX(i, p.getX(i) * flare + Math.sin(t * 2.2 + seed) * bend * t); p.setZ(i, p.getZ(i) * flare + Math.cos(t * 1.7 + seed) * bend * 0.6 * t);
  }
  g.computeVertexNormals();
  return paint(g, (v, c) => { c.copy(TRUNK).lerp(TRUNK2, clamp(v.y / h, 0, 1) * 0.6 + 0.2 * vnoise(v.y * 3, v.x * 9)) });
}
function canopy(r, cx, cy, cz, seed, dark, light, det = 1) {
  const g = blob(r, det, seed, 0.72); g.translate(cx, cy, cz);
  return paint(g, (v, c) => {
    const up = clamp((v.y - (cy - r * 0.6)) / (r * 1.4), 0, 1);
    c.copy(dark).lerp(light, up * 0.9 + 0.12 * vnoise(v.x * 1.7 + seed, v.z * 1.7));
  });
}
function broadleaf(seed, det) {
  const r = rng(seed), h = 6 + r() * 3, parts = [trunk(h, 0.42, 0.2, 0.5, seed)];
  const dark = new THREE.Color(0x0d2420), light = new THREE.Color(0x2b5a48);
  const n = det ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = i ? 1.2 + r() * 1.4 : 0, rr = (i ? 1.6 : 2.4) + r() * 0.9;
    parts.push(canopy(rr, Math.cos(a) * d, h + (i ? -0.6 + r() * 1.6 : 0.6), Math.sin(a) * d, seed + i * 3, dark, light, det));
  }
  return merge(parts);
}
function tallTree(seed, det) {
  // a tall forest tree with layered canopy (like a sal or a silk-cotton tree)
  const r = rng(seed), h = 11 + r() * 4, parts = [trunk(h, 0.5, 0.18, 0.35, seed)];
  const dark = new THREE.Color(0x0b1f1e), light = new THREE.Color(0x24504a);
  const layers = det ? 4 : 2;
  for (let i = 0; i < layers; i++) {
    const y = h * (0.55 + i * 0.14), rr = 2.6 - i * 0.45;
    for (let k = 0; k < (det ? 2 : 1); k++) {
      const a = r() * 6.28, d = 0.8 + r() * 0.8;
      parts.push(canopy(rr, Math.cos(a) * d, y, Math.sin(a) * d, seed + i * 5 + k, dark, light, det));
    }
  }
  return merge(parts);
}
function pine(seed) {
  const r = rng(seed), h = 9 + r() * 4, parts = [trunk(h * 0.4, 0.3, 0.2, 0.1, seed)];
  const dark = new THREE.Color(0x0a1c1f), light = new THREE.Color(0x1f4448);
  for (let i = 0; i < 5; i++) {
    const y = h * 0.28 + i * h * 0.15, rr = 2.4 * (1 - i * 0.17);
    const g = new THREE.ConeGeometry(rr, h * 0.3, 9, 2); const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const yy = p.getY(k); if (yy < 0) { p.setX(k, p.getX(k) * (1 + 0.15 * vnoise(k, seed))); p.setY(k, yy - 0.25 * Math.abs(vnoise(k * 0.7, i))) } }
    g.computeVertexNormals(); g.translate(0, y + h * 0.15, 0);
    parts.push(paint(g, (v, c) => c.copy(dark).lerp(light, clamp((v.y - y) / (h * 0.3), 0, 1) * 0.8)));
  }
  return merge(parts);
}
function fern(seed) {
  // a fan of curved fronds
  const r = rng(seed), parts = [], dark = new THREE.Color(0x0f2a22), light = new THREE.Color(0x3c7a5c);
  const n = 7 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const L = 0.9 + r() * 0.7, g = new THREE.PlaneGeometry(0.22, L, 1, 6); g.translate(0, L / 2, 0);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const t = p.getY(k) / L; p.setX(k, p.getX(k) * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05))); p.setZ(k, -t * t * L * 0.75) }
    g.rotateX(-0.5 - r() * 0.4); g.rotateY(i / n * 6.28 + r() * 0.3); g.computeVertexNormals();
    parts.push(paint(g, (v, c) => c.copy(dark).lerp(light, clamp(v.y / 0.9, 0, 1))));
  }
  return merge(parts);
}
function grass(seed) {
  const r = rng(seed), parts = [], dark = new THREE.Color(0x0e2620), light = new THREE.Color(0x4a8a68);
  for (let i = 0; i < 9; i++) {
    const L = 0.35 + r() * 0.45, g = new THREE.PlaneGeometry(0.05, L, 1, 3); g.translate(0, L / 2, 0);
    const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const t = p.getY(k) / L; p.setX(k, p.getX(k) * (1 - t)); p.setZ(k, t * t * 0.18) }
    g.rotateY(r() * 6.28); g.translate((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3); g.computeVertexNormals();
    parts.push(paint(g, (v, c) => c.copy(dark).lerp(light, clamp(v.y / 0.7, 0, 1))));
  }
  return merge(parts);
}
function rock(seed) { const g = blob(0.7, 1, seed, 0.55); return paint(g, (v, c) => c.setRGB(0.12, 0.14, 0.16).lerp(new THREE.Color(0.2, 0.3, 0.24), clamp(v.y * 1.5, 0, 1))) }

// glowing mushroom: stem + cap, unlit so it can glow
function mushroom() {
  const stem = new THREE.CylinderGeometry(0.035, 0.05, 0.22, 6); stem.translate(0, 0.11, 0);
  const cap = new THREE.SphereGeometry(0.12, 10, 6, 0, 6.29, 0, 1.6); cap.scale(1, 0.6, 1); cap.translate(0, 0.21, 0);
  paint(stem, (v, c) => c.setRGB(0.25, 0.32, 0.34)); paint(cap, (v, c) => c.setRGB(1, 1, 1));
  return merge([stem, cap]);
}
// a five-petal flower head that opens (petals rotate) as the grove wakes, done in the vertex shader
function flowerGeo() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.CircleGeometry(0.07, 6); g.scale(0.6, 1, 1); g.translate(0, 0.075, 0);
    g.rotateZ(i / 5 * 6.28); parts.push(paint(g, (v, c) => c.setRGB(1, 1, 1)));
  }
  const m = merge(parts); m.rotateX(-Math.PI / 2); return m;
}

// ---------- the level
export function buildForest(L, sleeperAt) {
  const R = rng(L.seed), seedX = L.seed * 17.3;
  const S0 = -40, S1 = L.len + 90;
  // path centre line: control points every 40 m, gentle bends
  const ctrl = []; let x = 0;
  for (let s = S0 - 40; s <= S1 + 80; s += 40) { ctrl.push(new THREE.Vector3(x, 0, -s)); x += (R() - 0.5) * 16; x *= 0.8 }
  const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal');
  const total = curve.getLength(), sOff = 40 + 0; // curve parameter starts at S0-40
  const N = Math.ceil(S1 - S0) + 1, PX = new Float32Array(N), PZ = new Float32Array(N), TX = new Float32Array(N), TZ = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const u = clamp((i + sOff) / total, 0, 1), p = curve.getPointAt(u), t = curve.getTangentAt(u);
    PX[i] = p.x; PZ[i] = p.z; const tl = Math.hypot(t.x, t.z); TX[i] = t.x / tl; TZ[i] = t.z / tl;
  }
  const idx = s => clamp(s - S0, 0, N - 1.001);
  // frame at s: centre point, forward (tx,tz), right = (-tz, tx)
  const frame = s => {
    const f = idx(s), i = Math.floor(f), k = f - i;
    const px = PX[i] + (PX[i + 1] - PX[i]) * k, pz = PZ[i] + (PZ[i + 1] - PZ[i]) * k;
    let tx = TX[i] + (TX[i + 1] - TX[i]) * k, tz = TZ[i] + (TZ[i + 1] - TZ[i]) * k; const tl = Math.hypot(tx, tz); tx /= tl; tz /= tl;
    return { x: px, z: pz, tx, tz, rx: -tz, rz: tx };
  };
  // ground height in path coordinates (soft banks rising away from the path, rolling moss)
  const water = L.sleepers.includes('lotus') || L.sleepers.includes('falls');
  const H = (s, l) => {
    const f = frame(s), wx = f.x + f.rx * l, wz = f.z + f.rz * l, al = Math.abs(l);
    let h = fbm(wx * 0.035 + seedX, wz * 0.035, 4) * 2.2 + smooth(5, 40, al) * (2 + al * 0.08);
    h *= smooth(1.2, 6, al) * 0.9 + 0.1;
    return h;
  };
  const toWorld = (s, l, y = 0) => { const f = frame(s); return new THREE.Vector3(f.x + f.rx * l, y, f.z + f.rz * l) };
  const group = new THREE.Group();
  const tick = []; // per-frame updaters

  // clearings around the sleepers (no trees in them)
  const clear = sleeperAt.map(o => ({ s: o.s, l: o.l, r: o.r || 11 }));
  const inClear = (s, l, pad = 0) => clear.some(c => Math.hypot(s - c.s, l - c.l) < c.r + pad);

  // ----- ground ribbon
  {
    const ls = []; for (let l = -80; l <= 80.01;) { ls.push(l); const a = Math.abs(l); l += a < 4 ? 0.5 : a < 14 ? 1.2 : a < 34 ? 3 : 6 }
    const nS = Math.ceil((S1 - S0) / 1.5) + 1, nL = ls.length;
    const pos = new Float32Array(nS * nL * 3), col = new Float32Array(nS * nL * 3), uv = new Float32Array(nS * nL * 2), ix = [];
    const dirt = new THREE.Color(0x221f27), dirt2 = new THREE.Color(0x2e2933), moss = new THREE.Color(0x0c211c), moss2 = new THREE.Color(0x163a2c), far = new THREE.Color(0x061413), c = new THREE.Color();
    for (let i = 0; i < nS; i++) {
      const s = S0 + i * 1.5, f = frame(s);
      for (let j = 0; j < nL; j++) {
        const l = ls[j], k = i * nL + j, wx = f.x + f.rx * l, wz = f.z + f.rz * l;
        pos[k * 3] = wx; pos[k * 3 + 1] = H(s, l); pos[k * 3 + 2] = wz; uv[k * 2] = wx * 0.25; uv[k * 2 + 1] = wz * 0.25;
        const al = Math.abs(l), edge = al + 0.6 * vnoise(s * 0.7, l * 0.4 + 3);
        const m = vnoise(wx * 0.3, wz * 0.3) * 0.5 + 0.5;
        c.copy(moss).lerp(moss2, m * 0.8);
        if (edge < 1.7) c.copy(dirt).lerp(dirt2, vnoise(wx * 1.3, wz * 1.3) * 0.5 + 0.5);
        else if (edge < 2.4) c.lerp(dirt, (2.4 - edge) / 0.7);
        c.lerp(far, smooth(12, 60, al));
        col.set([c.r, c.g, c.b], k * 3);
        if (i && j) { const a = (i - 1) * nL + j - 1, b = a + 1, d = i * nL + j - 1, e = d + 1; ix.push(a, d, b, b, d, e) }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = false; group.add(mesh);
  }

  // ----- instanced scatter helper
  const dummy = new THREE.Object3D();
  function scatter(geo, mat, list, opts = {}) {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => {
      const f = frame(o.s); dummy.position.set(f.x + f.rx * o.l, H(o.s, o.l) + (o.dy || 0), f.z + f.rz * o.l);
      dummy.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); dummy.scale.setScalar(o.k || 1); if (o.ks) dummy.scale.set(o.ks[0], o.ks[1], o.ks[2]);
      dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      if (o.c) im.setColorAt(i, o.c);
    });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    if (opts.noCull) im.frustumCulled = false; else { im.computeBoundingSphere() }
    group.add(im); return im;
  }

  // ----- trees
  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  const dens = [0.55, 0.85, 1][Q];
  const kinds = [broadleaf(L.seed + 1, 1), broadleaf(L.seed + 2, 1), tallTree(L.seed + 3, 1), pine(L.seed + 4)];
  const farKinds = [broadleaf(L.seed + 5, 0), tallTree(L.seed + 6, 0), pine(L.seed + 7)];
  const near = kinds.map(() => []), far = farKinds.map(() => []), tint = new THREE.Color();
  for (let s = S0; s < S1; s += 1) {
    for (const side of [-1, 1]) {
      // near band
      if (R() < 0.55 * dens) {
        const l = side * (3.6 + Math.pow(R(), 1.3) * 20); if (inClear(s, l, 2)) continue;
        const k = Math.floor(R() * kinds.length); tint.setHSL(0.42 + R() * 0.08, 0.3, 0.42 + R() * 0.25);
        near[k].push({ s, l, ry: R() * 6.28, k: 0.75 + R() * 0.6, dy: -0.2, c: tint.clone() });
      }
      if (R() < 0.6 * dens) {
        const l = side * (24 + R() * 55); if (inClear(s, l, 2)) continue;
        const k = Math.floor(R() * farKinds.length); tint.setHSL(0.45, 0.25, 0.3 + R() * 0.25);
        far[k].push({ s, l, ry: R() * 6.28, k: 0.9 + R() * 0.8, dy: -0.3, c: tint.clone() });
      }
    }
  }
  kinds.forEach((g, k) => near[k].length && scatter(g, treeMat, near[k]));
  farKinds.forEach((g, k) => far[k].length && scatter(g, treeMat, far[k]));

  // ----- undergrowth: ferns, grass, rocks
  const plantMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const ferns = [], grasses = [], rocks = [];
  for (let s = S0; s < S1; s += 0.5) {
    for (const side of [-1, 1]) {
      if (R() < 0.5 * dens) { const l = side * (1.9 + Math.pow(R(), 1.5) * 12); if (!inClear(s, l, -3)) ferns.push({ s, l, ry: R() * 6.28, k: 0.6 + R() * 0.8, c: tint.setHSL(0.38 + R() * 0.1, 0.4, 0.4 + R() * 0.3).clone() }) }
      if (R() < 0.9 * dens) { const l = side * (1.4 + Math.pow(R(), 2) * 10); grasses.push({ s, l, ry: R() * 6.28, k: 0.7 + R() * 0.7, c: tint.setHSL(0.36 + R() * 0.1, 0.35, 0.45 + R() * 0.35).clone() }) }
      if (R() < 0.04) { const l = side * (2.2 + R() * 9); rocks.push({ s, l, ry: R() * 6.28, k: 0.4 + R() * 0.9, dy: -0.1 }) }
    }
  }
  scatter(fern(L.seed + 9), plantMat, ferns); scatter(grass(L.seed + 10), plantMat, grasses); scatter(rock(L.seed + 11), treeMat, rocks);

  // ----- glowing mushrooms and sleeping flowers along the path (they brighten as the grove wakes)
  const glowU = { uWake: { value: 0 }, uTime: { value: 0 } };
  const shroomMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });
  shroomMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, glowU);
    sh.fragmentShader = 'uniform float uWake, uTime;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.35 + 1.9 * uWake;');
  };
  const shrooms = [], cols = [0x5ff2e0, 0x7ab8ff, 0x9dffb0, 0xb59cff];
  for (let s = S0 + 5; s < S1; s += 0.7) {
    if (R() < 0.35) {
      const side = R() < 0.5 ? -1 : 1, l = side * (1.8 + Math.pow(R(), 2) * 6), n = 1 + Math.floor(R() * 4), c = new THREE.Color(cols[Math.floor(R() * cols.length)]);
      for (let k = 0; k < n; k++) shrooms.push({ s: s + (R() - 0.5) * 0.6, l: l + (R() - 0.5) * 0.6, ry: R() * 6, k: 0.5 + R() * 0.9, c });
    }
  }
  scatter(mushroom(), shroomMat, shrooms);
  const flowerMat = new THREE.ShaderMaterial({
    uniforms: glowU, side: THREE.DoubleSide, transparent: false,
    vertexShader: `uniform float uWake, uTime; varying vec3 vC; varying float vR;
void main(){
  vec3 p = position; float r = length(p.xz);
  // petals open from a closed bud as the grove wakes
  float open = clamp(uWake * 1.3, 0.0, 1.0);
  p.y += r * (1.0 - open) * 1.6; p.xz *= 0.45 + 0.55 * open;
  vec4 w = instanceMatrix * vec4(p, 1.0);
  w.y += sin(uTime * 1.3 + w.x * 0.7) * 0.02;
  vC = instanceColor; vR = r / 0.15;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * w;
}`,
    fragmentShader: `uniform float uWake; varying vec3 vC; varying float vR;
void main(){ vec3 c = mix(vC * 1.8, vec3(1.0), smoothstep(0.35, 0.0, vR) * 0.6); gl_FragColor = vec4(c * (0.12 + 1.4 * uWake), 1.0); }`,
  });
  const flowers = [], fcols = [0xff8fc8, 0xffc0e0, 0x9fe8ff, 0xe6b8ff];
  for (let s = S0 + 5; s < S1; s += 0.5) if (R() < 0.45) {
    const side = R() < 0.5 ? -1 : 1, l = side * (1.7 + Math.pow(R(), 1.6) * 7);
    flowers.push({ s, l, ry: R() * 6.28, k: 0.8 + R() * 0.8, dy: 0.12 + R() * 0.25, c: new THREE.Color(fcols[Math.floor(R() * fcols.length)]) });
  }
  // flower stems: small green lines under each head
  scatter(flowerGeo(), flowerMat, flowers);
  {
    const st = new THREE.CylinderGeometry(0.008, 0.012, 1, 4); st.translate(0, 0.5, 0); paint(st, (v, c) => c.setRGB(0.12, 0.3, 0.2));
    scatter(st, plantMat, flowers.map(f => ({ s: f.s, l: f.l, ks: [1, f.dy + 0.04, 1] })));
  }

  // ----- path lanterns: little stone lamps every so often that light up as the grove wakes
  // (kept subtle; most light comes from the fireflies)

  // ----- moonlight shafts through gaps in the canopy
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { uMoon: { value: 0.2 }, uTime: glowU.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: `varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 w = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uMoon, uTime; varying float vY; varying vec3 vN, vV;
void main(){ float e = pow(abs(dot(vN, vV)), 1.6); float a = e * smoothstep(0.0, 0.35, vY) * smoothstep(1.0, 0.55, vY) * (0.05 + 0.12 * uMoon) * (0.85 + 0.15 * sin(uTime * 0.6 + vY * 3.0)); gl_FragColor = vec4(vec3(0.55, 0.85, 0.95) * a, a); }`,
  });
  for (let s = S0 + 25; s < S1; s += 34 + R() * 30) {
    const l = (R() - 0.5) * 14, f = frame(s), h = 26;
    const g = new THREE.CylinderGeometry(1.2 + R() * 1.5, 3 + R() * 2.5, h, 16, 1, true);
    const m = new THREE.Mesh(g, shaftMat); m.position.set(f.x + f.rx * l, H(s, l) + h / 2 - 1, f.z + f.rz * l);
    m.rotation.z = 0.32; m.rotation.y = R() * 0.6; group.add(m);
  }

  // ----- mist: big soft sheets drifting low between the trees
  const mistMat = new THREE.SpriteMaterial({ map: softDot(), color: 0x6a9cac, transparent: true, opacity: 0.028 * (L.mist || 1), depthWrite: false, fog: true });
  const mists = [];
  for (let s = S0; s < S1; s += 10) {
    for (let k = 0; k < (L.mist ? 3 : 1); k++) {
      const sp = new THREE.Sprite(mistMat); const l = (R() - 0.5) * 30, w = 14 + R() * 16;
      const p = toWorld(s + R() * 6, l); p.y = H(s, l) + 0.6 + R() * 1.4; sp.position.copy(p); sp.scale.set(w, w * 0.3, 1);
      group.add(sp); mists.push({ sp, x: p.x, ph: R() * 6 });
    }
  }
  tick.push((dt, t) => { for (const m of mists) m.sp.position.x = m.x + Math.sin(t * 0.08 + m.ph) * 2.5 });

  // ----- slow floating spores, dim little motes that make the air feel alive
  {
    const n = [300, 600, 900][Q], pos = new Float32Array(n * 3), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) { const s = S0 + R() * (S1 - S0), l = (R() - 0.5) * 24, p = toWorld(s, l); pos.set([p.x, H(s, l) + 0.3 + R() * 5, p.z], i * 3); ph[i] = R() * 6.28 }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.BufferAttribute(ph, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { map: { value: softDot() }, uTime: glowU.uTime, uWake: glowU.uWake, uPx: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aP; uniform float uTime, uWake, uPx; varying float vA;
void main(){ vec3 p = position + vec3(sin(uTime*0.3+aP*5.0), sin(uTime*0.4+aP*3.0)*0.6, cos(uTime*0.25+aP*4.0)) * 0.5;
  vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 0.07 * uPx / max(-mv.z, 0.5);
  vA = (0.25 + 0.4 * uWake) * (0.5 + 0.5 * sin(uTime * 1.7 + aP * 11.0)) * smoothstep(60.0, 20.0, -mv.z); }`,
      fragmentShader: `uniform sampler2D map; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.7, 1.0, 0.9) * vA, texture2D(map, gl_PointCoord).a * vA); }`,
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; group.add(pts); glowU.uPx = m.uniforms.uPx;
  }

  return {
    group, frame, H, toWorld, S0, S1, glowU, shaftU: shaftMat.uniforms,
    update(dt, t) { glowU.uTime.value = t; for (const f of tick) f(dt, t) },
    dispose() { group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.dispose) o.material.dispose() }) },
  };
}
