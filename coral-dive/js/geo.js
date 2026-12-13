// Geometry helpers and the procedural reef pieces (rocks, corals, sponges, fans, grass).
// Every piece carries: color (rgb), aSway (0 at the base .. 1 at loose tips), aGlow (fluorescent tips).
import * as THREE from 'three';
import { rng, vnoise, fbm } from './noise.js?v=3';

const ATTRS = { position: 3, normal: 3, uv: 2, color: 3, aSway: 1, aGlow: 1 };

// tag a geometry with constant/derived attributes
export function tag(g, { color = 0xffffff, sway = null, glow = null } = {}) {
  g = g.index ? g.toNonIndexed() : g;
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count, p = g.attributes.position;
  if (!g.attributes.color) {
    const c = new THREE.Color(color), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  }
  const s = new Float32Array(n), gl = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    s[i] = typeof sway === 'function' ? sway(p.getX(i), p.getY(i), p.getZ(i)) : (sway || 0);
    gl[i] = typeof glow === 'function' ? glow(p.getX(i), p.getY(i), p.getZ(i)) : (glow || 0);
  }
  if (!g.attributes.aSway) g.setAttribute('aSway', new THREE.BufferAttribute(s, 1));
  if (!g.attributes.aGlow) g.setAttribute('aGlow', new THREE.BufferAttribute(gl, 1));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}

export function merge(list) {
  const total = list.reduce((s, g) => s + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const [name, size] of Object.entries(ATTRS)) {
    const arr = new Float32Array(total * size); let o = 0;
    for (const g of list) { const a = g.attributes[name]; if (a) arr.set(a.array.subarray(0, a.count * size), o); o += g.attributes.position.count * size }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  out.computeBoundingSphere();
  return out;
}

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
// cylinder from a to b (radii ra, rb), colored by a function of the height fraction
function limb(a, b, ra, rb, seg, colA, colB, swayA, swayB, glowB = 0) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(rb, ra, len, seg, 1, true);
  g.translate(0, len / 2, 0);
  const n = g.attributes.position.count, col = new Float32Array(n * 3), sw = new Float32Array(n), gw = new Float32Array(n);
  const ca = new THREE.Color(colA), cb = new THREE.Color(colB), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const t = g.attributes.position.getY(i) / len;
    c.copy(ca).lerp(cb, t); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    sw[i] = swayA + (swayB - swayA) * t; gw[i] = glowB * Math.pow(t, 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSway', new THREE.BufferAttribute(sw, 1));
  g.setAttribute('aGlow', new THREE.BufferAttribute(gw, 1));
  tmpQ.setFromUnitVectors(up, tmpV.subVectors(b, a).normalize());
  g.applyMatrix4(tmpM.compose(a, tmpQ, new THREE.Vector3(1, 1, 1)));
  return tag(g);
}
function cap(p, r, col, sway, glow) {
  const g = new THREE.SphereGeometry(r, 5, 3); g.translate(p.x, p.y, p.z);
  return tag(g, { color: col, sway, glow });
}

const PATCH = [0x8a5ca8, 0xc9b64a, 0xb0607a, 0x5fa39a, 0x9fbf5a, 0xd08a9a].map(c => new THREE.Color(c));
// Rock / reef boulder: noise displaced sphere with encrusting colour (coralline pinks, algae greens)
export function rockGeo(seed, detail = 3) {
  const R = rng(seed);
  const g = new THREE.SphereGeometry(1, 10 * detail, 7 * detail);
  const p = g.attributes.position, n = p.count;
  const ox = R() * 100, oy = R() * 100;
  for (let i = 0; i < n; i++) {
    tmpV.fromBufferAttribute(p, i);
    const d = 1 + 0.35 * fbm(tmpV.x * 1.3 + ox, tmpV.y * 1.3 + tmpV.z * 0.9 + oy, 4) + 0.12 * vnoise(tmpV.x * 5 + oy, tmpV.z * 5 + ox);
    tmpV.multiplyScalar(d); tmpV.y = tmpV.y < 0 ? tmpV.y * 0.4 : tmpV.y * 0.8;
    p.setXYZ(i, tmpV.x, tmpV.y, tmpV.z);
  }
  g.computeVertexNormals(); const ng = g.toNonIndexed();
  const q = ng.attributes.position, nn = ng.attributes.normal, cnt = q.count, col = new Float32Array(cnt * 3);
  const base = new THREE.Color(0x5b5446), algae = new THREE.Color(0x56603a), pink = new THREE.Color(0xa86a7c), pale = new THREE.Color(0x9a8f78), c = new THREE.Color();
  for (let i = 0; i < cnt; i++) {
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i), ny = nn.getY(i);
    c.copy(base).lerp(pale, 0.5 + 0.5 * vnoise(x * 3 + ox, z * 3));
    c.lerp(algae, Math.max(0, ny) * (0.4 + 0.4 * vnoise(x * 2, z * 2 + oy)));
    c.lerp(pink, Math.max(0, vnoise(x * 4 + 7, y * 4 + z * 3)) * 0.8);
    const pn = vnoise(x * 2.2 + oy, y * 2.2 + z * 1.7 + ox);
    if (ny > -0.1 && pn > 0.25) c.lerp(PATCH[Math.floor((vnoise(x * 0.9 + 3, z * 0.9) * 0.5 + 0.5) * PATCH.length) % PATCH.length], Math.min(1, (pn - 0.25) * 3));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  ng.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return tag(ng);
}

// Branching staghorn coral
export function branchCoral(seed, base, tip, lite = false) {
  const R = rng(seed), parts = [];
  const grow = (a, dir, len, r, depth) => {
    const b = a.clone().addScaledVector(dir, len);
    const sw = 0.02 * (4 - depth);
    parts.push(limb(a, b, r, r * 0.72, lite ? 4 : 5, base, depth <= 1 ? tip : base, sw, sw + 0.03, depth <= 1 ? 1 : 0));
    if (depth <= 0) { if (!lite) parts.push(cap(b, r * 0.72, tip, sw + 0.03, 1)); return }
    const k = 2 + (R() < 0.6 ? 1 : 0);
    for (let i = 0; i < k; i++) {
      const d = dir.clone().add(new THREE.Vector3(R() - 0.5, R() * 0.5, R() - 0.5).multiplyScalar(1.3)).normalize();
      if (d.y < 0.2) { d.y = 0.2; d.normalize() }
      grow(b, d, len * (0.65 + R() * 0.2), r * 0.72, depth - 1);
    }
  };
  const trunks = (lite ? 3 : 4) + Math.floor(R() * (lite ? 2 : 3));
  for (let i = 0; i < trunks; i++) {
    const a = new THREE.Vector3((R() - 0.5) * 0.5, 0, (R() - 0.5) * 0.5);
    grow(a, new THREE.Vector3((R() - 0.5) * 1.2, 1, (R() - 0.5) * 1.2).normalize(), 0.3 + R() * 0.12, 0.038, 3);
  }
  return merge(parts);
}

// Table coral: a wide, slightly dished plate on a short stalk, with a wavy rim
export function tableCoral(seed, col, rim) {
  const R = rng(seed), parts = [];
  parts.push(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 0.45, 0), 0.14, 0.1, 8, col, col, 0, 0));
  const NR = 48, NRing = 7, ca = new THREE.Color(col), cr = new THREE.Color(rim), c = new THREE.Color();
  const P = [], C = [], idx = [];
  const rimR = a => 1 + 0.12 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 7 + seed * 2) + 0.03 * Math.sin(a * 13);
  for (const side of [1, -1]) {
    const off = P.length / 3;
    for (let r = 0; r <= NRing; r++) for (let k = 0; k <= NR; k++) {
      const a = k / NR * Math.PI * 2, f = r / NRing, rr = f * rimR(a);
      const y = 0.45 + rr * rr * 0.14 + 0.035 * Math.sin(a * 5 + f * 4) * f + 0.02 * vnoise(Math.cos(a) * rr * 6, Math.sin(a) * rr * 6) + (side < 0 ? -0.07 * (1 - f * 0.6) : 0);
      P.push(Math.cos(a) * rr, y, Math.sin(a) * rr);
      c.copy(ca).lerp(cr, Math.pow(f, 6)); C.push(c.r, c.g, c.b);
    }
    for (let r = 0; r < NRing; r++) for (let k = 0; k < NR; k++) {
      const i0 = off + r * (NR + 1) + k, i1 = i0 + 1, i2 = i0 + NR + 1, i3 = i2 + 1;
      if (side > 0) idx.push(i0, i2, i1, i1, i2, i3); else idx.push(i0, i1, i2, i1, i3, i2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  parts.push(tag(g.toNonIndexed(), { glow: (x, y, z) => Math.max(0, Math.hypot(x, z) - 0.85) * 3 }));
  return merge(parts);
}

// Brain / boulder coral: a lumpy dome; the meander grooves are drawn in its shader (aGlow = 0, uv = dome coords)
export function domeCoral(seed) {
  const R = rng(seed);
  const g = new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    tmpV.fromBufferAttribute(p, i);
    const d = 1 + 0.12 * vnoise(tmpV.x * 2 + seed, tmpV.z * 2);
    p.setXYZ(i, tmpV.x * d, (tmpV.y - 0.25) * d * 0.8, tmpV.z * d);
  }
  g.computeVertexNormals();
  return tag(g.toNonIndexed());
}

// Soft coral / anemone cluster: many thin swaying tentacles with glowing tips
export function anemone(seed, stem, tip, count = 40, h = 0.45) {
  const R = rng(seed), parts = [];
  for (let i = 0; i < count; i++) {
    const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 0.32;
    const base = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
    const dir = new THREE.Vector3(base.x * 1.6 + (R() - 0.5) * 0.4, 1, base.z * 1.6 + (R() - 0.5) * 0.4).normalize();
    const len = h * (0.6 + R() * 0.6);
    const mid = base.clone().addScaledVector(dir, len * 0.55);
    const end = mid.clone().addScaledVector(dir.clone().lerp(new THREE.Vector3(base.x, 0.3, base.z).normalize(), 0.4).normalize(), len * 0.45);
    parts.push(limb(base, mid, 0.013, 0.01, 4, stem, stem, 0, 0.5));
    parts.push(limb(mid, end, 0.01, 0.005, 4, stem, tip, 0.5, 1, 1));
    parts.push(cap(end, 0.009, tip, 1, 1));
  }
  const disc = new THREE.CylinderGeometry(0.34, 0.3, 0.06, 12); disc.translate(0, 0.02, 0);
  parts.push(tag(disc, { color: stem }));
  return merge(parts);
}

// Tube sponges: open-topped columns
export function spongeTubes(seed, col) {
  const R = rng(seed), parts = [];
  const k = 3 + Math.floor(R() * 4);
  for (let i = 0; i < k; i++) {
    const h = 0.4 + R() * 0.9, r = 0.07 + R() * 0.06;
    const g = new THREE.CylinderGeometry(r * 1.15, r, h, 10, 4, true);
    const p = g.attributes.position;
    for (let j = 0; j < p.count; j++) p.setX(j, p.getX(j) + Math.pow((p.getY(j) + h / 2) / h, 2) * 0.08 * (R() - 0.5));
    g.translate((R() - 0.5) * 0.35, h / 2, (R() - 0.5) * 0.35);
    g.rotateZ((R() - 0.5) * 0.35); g.rotateX((R() - 0.5) * 0.35);
    const c = new THREE.Color(col).multiplyScalar(0.8 + R() * 0.4);
    const t = tag(g, { color: c, sway: (x, y) => y * 0.04 });
    // render the inside as well: duplicate flipped
    const inner = t.clone(); const ip = inner.attributes.position, inn = inner.attributes.normal;
    for (let j = 0; j < ip.count; j += 3) { // flip winding
      for (const arr of [ip, inn, inner.attributes.color]) {
        const sz = arr.itemSize; for (let s = 0; s < sz; s++) { const tmp = arr.array[j * sz + s]; arr.array[j * sz + s] = arr.array[(j + 1) * sz + s]; arr.array[(j + 1) * sz + s] = tmp }
      }
    }
    for (let j = 0; j < inn.count; j++) inn.setXYZ(j, -inn.getX(j), -inn.getY(j), -inn.getZ(j));
    const ic = inner.attributes.color; for (let j = 0; j < ic.count; j++) ic.setXYZ(j, ic.getX(j) * 0.35, ic.getY(j) * 0.3, ic.getZ(j) * 0.35);
    parts.push(t, inner);
  }
  return merge(parts);
}

// Sea fan: a flat lattice (alpha texture) bending in the current
export function seaFan(seed) {
  const g = new THREE.PlaneGeometry(1.6, 1.4, 8, 8);
  g.translate(0, 0.7, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.12 * Math.sin(x * 2 + seed) + 0.08 * y * y) }
  return tag(g, { sway: (x, y) => y * 0.18 });
}
export function fanTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.clearRect(0, 0, 256, 256);
  const R = rng(7);
  x.strokeStyle = '#fff'; x.lineCap = 'round';
  const br = (px, py, a, len, w, d) => {
    const nx = px + Math.cos(a) * len, ny = py - Math.sin(a) * len;
    x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke();
    if (d > 0) { br(nx, ny, a + 0.35 + R() * 0.2, len * 0.8, w * 0.75, d - 1); br(nx, ny, a - 0.35 - R() * 0.2, len * 0.8, w * 0.75, d - 1) }
  };
  br(128, 256, Math.PI / 2, 46, 7, 6);
  // fine mesh
  x.globalAlpha = 0.55; x.lineWidth = 1.1;
  for (let i = 0; i < 70; i++) { x.beginPath(); const a = R() * Math.PI, r = 30 + R() * 200; x.arc(128, 256, r, Math.PI + 0.25, Math.PI * 2 - 0.25); x.stroke() }
  for (let i = 0; i < 90; i++) { const a = Math.PI * (0.12 + 0.76 * i / 90); x.beginPath(); x.moveTo(128, 256); x.lineTo(128 + Math.cos(a) * 250, 256 - Math.sin(a) * 250); x.stroke() }
  // round mask
  x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1;
  const gr = x.createRadialGradient(128, 240, 20, 128, 200, 150); gr.addColorStop(0, '#fff'); gr.addColorStop(0.85, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.beginPath(); x.ellipse(128, 150, 125, 120, 0, 0, Math.PI * 2); x.fill(); x.fillRect(118, 150, 20, 106);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
  return t;
}

// Sea grass / kelp ribbon blades
export function grassClump(seed, count, h, w, col, tipCol) {
  const R = rng(seed), parts = [];
  for (let i = 0; i < count; i++) {
    const hh = h * (0.6 + R() * 0.6), seg = Math.max(3, Math.round(hh * 2));
    const g = new THREE.PlaneGeometry(w, hh, 1, seg); g.translate(0, hh / 2, 0);
    const p = g.attributes.position;
    for (let j = 0; j < p.count; j++) { const t = p.getY(j) / hh; p.setX(j, p.getX(j) * (1 - t * 0.6)); p.setZ(j, Math.sin(t * 2 + i) * 0.1 * t * hh) }
    g.rotateY(R() * Math.PI); g.translate((R() - 0.5) * 0.6, 0, (R() - 0.5) * 0.6); g.computeVertexNormals();
    const ca = new THREE.Color(col), cb = new THREE.Color(tipCol), c = new THREE.Color();
    const t2 = tag(g.toNonIndexed(), { sway: (x, y) => y / hh });
    const cc = t2.attributes.color; for (let j = 0; j < cc.count; j++) { c.copy(ca).lerp(cb, t2.attributes.position.getY(j) / hh); cc.setXYZ(j, c.r, c.g, c.b) }
    parts.push(t2);
  }
  return merge(parts);
}

// Giant kelp: a thin stipe rising to the light with wavy golden blades on alternate sides
export function kelpPlant(seed, h) {
  const R = rng(seed), parts = [];
  const pt = t => new THREE.Vector3(Math.sin(t * 2.2 + seed) * 0.35 * t, t * h, Math.cos(t * 1.7 + seed) * 0.3 * t);
  const n = 10;
  for (let i = 0; i < n; i++) parts.push(limb(pt(i / n), pt((i + 1) / n), 0.03, 0.025, 4, 0x4a3c16, 0x5a4a1c, i / n, (i + 1) / n));
  const blades = Math.floor(h / 0.22);
  const c0 = new THREE.Color(0x4e4418), c1 = new THREE.Color(0x8a7a30), c = new THREE.Color();
  for (let i = 3; i < blades; i++) {
    const t = i / blades, base = pt(t), L = 0.8 + R() * 0.7, Wd = 0.2 + R() * 0.08;
    const g = new THREE.PlaneGeometry(Wd, L, 3, 10); g.translate(0, L / 2, 0);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k) / L, x = p.getX(k);
      p.setX(k, x * Math.sin(Math.PI * Math.min(1, y * 1.15 + 0.08)));
      p.setZ(k, Math.sin(y * 9 + x * 30) * 0.025 + y * y * 0.12); // ruffled edge and a droop
    }
    g.rotateX(-0.9 - R() * 0.3); // blades lean out and up
    g.rotateY(i * 2.4 + R() * 0.6);
    g.translate(base.x, base.y, base.z);
    g.computeVertexNormals();
    const tg = tag(g.toNonIndexed(), { sway: () => t });
    const cc = tg.attributes.color, bc = 0.3 + 0.7 * R(); for (let k = 0; k < cc.count; k++) { c.copy(c0).lerp(c1, bc * (0.8 + 0.2 * (tg.attributes.position.getY(k) - base.y))); cc.setXYZ(k, c.r, c.g, c.b) }
    // a little sway beyond the stipe's for the blade tips
    const sw = tg.attributes.aSway, tp = tg.attributes.position; for (let k = 0; k < sw.count; k++) sw.setX(k, Math.min(1.2, t + 0.08 * Math.max(0, tp.getY(k) - base.y)));
    tg.computeVertexNormals();
    parts.push(tg);
  }
  return merge(parts);
}
