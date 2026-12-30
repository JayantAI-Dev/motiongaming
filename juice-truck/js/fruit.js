// The fruit: shapes, skins (painted on canvases), and cutting. A cut fruit becomes two halves,
// each clipped by its own plane. The flat cut face is drawn with a stencil cap whose shader paints
// the inside of that fruit (watermelon seeds, orange segments, pomegranate arils, honeycomb...).
import * as THREE from 'three';
import { canvasTex, rng, softDot } from './scene.js?v=3';

const C = c => new THREE.Color(c);

// ---------------------------------------------------------------------------------------------
// geometry
// ---------------------------------------------------------------------------------------------
function ellGeo(s, warp, seg = [48, 32]) {
  const g = new THREE.SphereGeometry(1, seg[0], seg[1]);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (warp) warp(v); p.setXYZ(i, v.x * s[0], v.y * s[1], v.z * s[2]) }
  g.computeVertexNormals();
  // the sphere seam has doubled vertices: average their normals so no line shows
  const n = g.attributes.normal, key = new Map();
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; (key.get(k) || key.set(k, []).get(k)).push(i) }
  for (const ids of key.values()) if (ids.length > 1) { const a = new THREE.Vector3(); ids.forEach(i => a.add(v.fromBufferAttribute(n, i))); a.normalize(); ids.forEach(i => n.setXYZ(i, a.x, a.y, a.z)) }
  return g;
}
// a curved, closed tube (banana, chilli): centre line is an arc of radius R around (cx, 0)
function tubeGeo(R, rad, arc, { ridges = 0, tipA = 0.15, tipB = 0.25, segU = 40, segV = 18 } = {}) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segU; i++) {
    const u = i / segU, th = (u - 0.5) * arc;
    const cx = Math.cos(th) * R - R, cy = Math.sin(th) * R;
    const nx = Math.cos(th), ny = Math.sin(th);
    // radius: rounded ends, slightly thinner tip at one end
    const e = Math.min(1, Math.min(u / tipA, (1 - u) / tipB));
    const rr = rad * Math.sqrt(Math.max(0, 1 - Math.pow(1 - e, 2))) * (1 - 0.15 * u);
    for (let j = 0; j <= segV; j++) {
      const ph = j / segV * Math.PI * 2, k = 1 + (ridges ? 0.07 * Math.cos(ph * ridges) : 0);
      const ox = Math.cos(ph) * rr * k, oz = Math.sin(ph) * rr * k;
      pos.push(cx + nx * ox, cy + ny * ox, oz); uv.push(u, j / segV);
    }
  }
  for (let i = 0; i < segU; i++) for (let j = 0; j < segV; j++) { const a = i * (segV + 1) + j, b = a + segV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); g.computeBoundingSphere();
  // centre the tube on its bounding box
  g.computeBoundingBox(); const c = new THREE.Vector3(); g.boundingBox.getCenter(c); g.translate(-c.x, -c.y, -c.z);
  g.userData.tor = new THREE.Vector4(-R - c.x, -c.y, R, rad);
  return g;
}
function hiveGeo() {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, y = 1 - t * 2;
    let r = Math.sin(Math.acos(Math.max(-1, Math.min(1, y * 0.98)))) * (1 + 0.08 * Math.cos(t * Math.PI * 14));
    if (t < 0.06) r *= t / 0.06 * 0.6 + 0.4;
    pts.push(new THREE.Vector2(Math.max(0.001, r * 0.7), y * 0.85));
  }
  pts[0].x = 0.001; pts[pts.length - 1].x = 0.001;
  const g = new THREE.LatheGeometry(pts, 40); g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------------------------------------
// skins
// ---------------------------------------------------------------------------------------------
function speckle(g, w, h, n, col, rmin, rmax, R, y0 = 0, y1 = 1) {
  g.fillStyle = col;
  for (let i = 0; i < n; i++) { g.globalAlpha = 0.2 + R() * 0.6; g.beginPath(); g.ellipse(R() * w, (y0 + R() * (y1 - y0)) * h, rmin + R() * (rmax - rmin), (rmin + R() * (rmax - rmin)) * 0.8, 0, 0, 7); g.fill() }
  g.globalAlpha = 1;
}
const SKIN = {
  mango(g, w, h) {
    const R = rng(3), gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#5f9a22'); gr.addColorStop(0.25, '#c9b420'); gr.addColorStop(0.55, '#ffb21c'); gr.addColorStop(1, '#f6a51a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // red blush on one cheek
    const b = g.createRadialGradient(w * 0.3, h * 0.38, 0, w * 0.3, h * 0.38, w * 0.28); b.addColorStop(0, 'rgba(226,58,40,.85)'); b.addColorStop(1, 'rgba(226,58,40,0)'); g.fillStyle = b; g.fillRect(0, 0, w, h);
    const b2 = g.createRadialGradient(w * 1.3, h * 0.38, 0, w * 1.3, h * 0.38, w * 0.28); b2.addColorStop(0, 'rgba(226,58,40,.6)'); b2.addColorStop(1, 'rgba(226,58,40,0)'); g.fillStyle = b2; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 500, '#fff2b0', 0.6, 1.6, R, 0.1, 0.95);
  },
  golden(g, w, h) {
    const R = rng(9), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fff2a8'); gr.addColorStop(0.5, '#ffc93c'); gr.addColorStop(1, '#d48a12'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 300, '#fffbe0', 0.6, 2, R);
  },
  mosambi(g, w, h) {
    const R = rng(5), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9fc23a'); gr.addColorStop(0.5, '#d9dc4a'); gr.addColorStop(1, '#b9cf3e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2600, '#7f9e22', 0.5, 1.3, R); speckle(g, w, h, 900, '#f2f39a', 0.5, 1.2, R);
  },
  watermelon(g, w, h) {
    const R = rng(7); g.fillStyle = '#8cc35a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1f5a1c';
    for (let s = 0; s < 14; s++) {
      const x0 = s / 14 * w; g.beginPath(); g.moveTo(x0, 0);
      for (let y = 0; y <= h; y += 6) g.lineTo(x0 - 8 + Math.sin(y * 0.09 + s) * 5 + (R() - 0.5) * 6, y);
      for (let y = h; y >= 0; y -= 6) g.lineTo(x0 + 10 + Math.sin(y * 0.08 + s * 2) * 5 + (R() - 0.5) * 6, y);
      g.fill();
    }
    speckle(g, w, h, 600, '#c8ec9a', 0.5, 1.6, R);
  },
  banana(g, w, h) {
    const R = rng(11), gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#5a3a1a'); gr.addColorStop(0.05, '#a8b42a'); gr.addColorStop(0.16, '#ffd83a'); gr.addColorStop(0.85, '#ffd23a'); gr.addColorStop(0.93, '#9aa62a'); gr.addColorStop(1, '#3a2a14');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,110,20,.35)'; g.lineWidth = 2; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(0, k / 5 * h); g.lineTo(w, k / 5 * h); g.stroke() }
    speckle(g, w, h, 80, '#6a4416', 1, 3, R);
  },
  coconut(g, w, h) {
    const R = rng(13); g.fillStyle = '#6a4224'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) { g.strokeStyle = R() < 0.5 ? 'rgba(40,22,10,.55)' : 'rgba(170,120,70,.45)'; g.lineWidth = 0.6 + R() * 1.4; const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 8, y + 10 + R() * 26); g.stroke() }
    g.fillStyle = '#24140a'; [0.1, 0.43, 0.76].forEach(u => { g.beginPath(); g.ellipse(u * w, h * 0.06, 9, 6, 0, 0, 7); g.fill() });
  },
  coconutCracked(g, w, h) {
    SKIN.coconut(g, w, h); g.strokeStyle = '#fff6e6'; g.lineWidth = 4; g.shadowColor = '#fff'; g.shadowBlur = 6;
    const R = rng(17); g.beginPath(); let x = 0, y = h * 0.5; g.moveTo(x, y); while (x < w) { x += 10 + R() * 18; y += (R() - 0.5) * 30; g.lineTo(x, y) } g.stroke();
  },
  pomegranate(g, w, h) {
    const R = rng(19), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7a0f1e'); gr.addColorStop(0.4, '#c3182c'); gr.addColorStop(1, '#a01226'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { const b = g.createRadialGradient(R() * w, R() * h, 0, R() * w, R() * h, 40 + R() * 60); b.addColorStop(0, 'rgba(240,160,80,.35)'); b.addColorStop(1, 'rgba(240,160,80,0)'); g.fillStyle = b; g.fillRect(0, 0, w, h) }
    speckle(g, w, h, 500, '#ffd0b0', 0.4, 1.2, R);
  },
  guava(g, w, h) {
    const R = rng(23), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#79b13a'); gr.addColorStop(0.5, '#b4d25a'); gr.addColorStop(1, '#a4c84c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 900, '#5f8a26', 0.6, 2, R); speckle(g, w, h, 200, '#e9f2a0', 1, 3, R);
  },
  pineapple(g, w, h) {
    g.fillStyle = '#8a5a12'; g.fillRect(0, 0, w, h);
    const nx = 12, ny = 10;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = (i + (j % 2) * 0.5) / nx * w, y = j / ny * h, cw = w / nx * 0.5, ch = h / ny * 0.62;
      const gr = g.createRadialGradient(x, y - ch * 0.2, 0, x, y, cw * 1.1); gr.addColorStop(0, '#f6c64a'); gr.addColorStop(0.6, '#c88a1c'); gr.addColorStop(1, '#5a3a0c');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, y - ch); g.lineTo(x + cw, y); g.lineTo(x, y + ch); g.lineTo(x - cw, y); g.closePath(); g.fill();
      g.fillStyle = '#3a6a1a'; g.beginPath(); g.ellipse(x, y + ch * 0.35, 2.4, 3.6, 0, 0, 7); g.fill();
    }
  },
  chilli(g, w, h) {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#2f6a16'); gr.addColorStop(0.12, '#3aa21c'); gr.addColorStop(0.8, '#2f9418'); gr.addColorStop(1, '#d8261a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, h * 0.2, w, h * 0.06);
  },
  rotten(g, w, h) {
    const R = rng(41), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4a4a1a'); gr.addColorStop(0.5, '#6a5a22'); gr.addColorStop(1, '#3a2a12'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const x = R() * w, y = R() * h, r = 10 + R() * 34, b = g.createRadialGradient(x, y, 0, x, y, r); b.addColorStop(0, 'rgba(30,20,8,.95)'); b.addColorStop(0.7, 'rgba(60,40,12,.6)'); b.addColorStop(1, 'rgba(60,40,12,0)'); g.fillStyle = b; g.fillRect(x - r, y - r, r * 2, r * 2) }
    for (let i = 0; i < 14; i++) { const x = R() * w, y = R() * h; for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(230,240,220,${0.3 + R() * 0.5})`; g.fillRect(x + (R() - 0.5) * 22, y + (R() - 0.5) * 16, 1.5, 1.5) } }
  },
  beetle(g, w, h) {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#1a2a12'); gr.addColorStop(0.5, '#3a4a1a'); gr.addColorStop(1, '#1a2a12'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0a0a06'; g.fillRect(0, 0, w, h * 0.12); g.fillRect(w * 0.24, 0, 3, h); g.fillRect(w * 0.74, 0, 3, h);
    g.fillStyle = 'rgba(120,200,90,.25)'; for (let i = 0; i < 6; i++) g.fillRect(0, h * (0.2 + i * 0.13), w, 2);
  },
  fly(g, w, h) { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a4a5a'); gr.addColorStop(0.35, '#1a6a5a'); gr.addColorStop(0.7, '#0e3a40'); gr.addColorStop(1, '#202a30'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 6; i++) g.fillRect(0, (0.45 + i * 0.09) * h, w, 4); g.fillStyle = 'rgba(200,220,230,.3)'; for (let i = 0; i < 4; i++) g.fillRect(i / 4 * w, 0, 6, h * 0.4) },
  mosquito(g, w, h) { g.fillStyle = '#1a1c22'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? 'rgba(230,236,255,.85)' : 'rgba(10,10,14,1)'; g.fillRect(0, (0.35 + i * 0.07) * h, w, h * 0.035) } g.fillStyle = '#2a2e3a'; g.fillRect(0, 0, w, h * 0.3) },
  jamun(g, w, h) {
    const R = rng(51), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a0a3a'); gr.addColorStop(0.5, '#5a1660'); gr.addColorStop(1, '#2a0630'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 900, '#b8a0e8', 0.5, 1.6, R); speckle(g, w, h, 200, '#ffffff', 0.4, 1.0, R);
  },
  racket(g, w, h) { g.fillStyle = '#e8eef8'; g.fillRect(0, 0, w, h); g.fillStyle = '#3ac8ff'; for (let i = 0; i < 8; i++) g.fillRect(i / 8 * w, 0, w / 32, h) },
  bee(g, w, h) { for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#141008' : '#ffc414'; g.fillRect(0, i / 7 * h, w, h / 7 + 1) } g.fillStyle = '#141008'; g.fillRect(0, 0, w, h * 0.16) },
  hive(g, w, h) {
    const R = rng(29), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5a3a1c'); gr.addColorStop(0.3, '#b98a48'); gr.addColorStop(1, '#8a5f2c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 14; k++) { g.fillStyle = k % 2 ? 'rgba(60,36,16,.35)' : 'rgba(240,200,130,.25)'; g.fillRect(0, k / 14 * h, w, h / 28) }
    speckle(g, w, h, 900, '#3a2410', 0.5, 1.8, R);
    g.fillStyle = '#140a04'; g.beginPath(); g.ellipse(w * 0.25, h * 0.62, 18, 13, 0, 0, 7); g.fill();
  },
};
function bumpFor(kind) {
  return canvasTex(256, 128, (g, w, h) => {
    const R = rng(kind.length * 31); g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    if (kind === 'mosambi') speckle(g, w, h, 3000, '#404040', 0.4, 1.0, R);
    else if (kind === 'pineapple') { for (let j = 0; j <= 10; j++) for (let i = 0; i <= 12; i++) { const x = (i + (j % 2) * 0.5) / 12 * w, y = j / 10 * h; const gr = g.createRadialGradient(x, y, 0, x, y, 12); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#303030'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill() } }
    else if (kind === 'coconut' || kind === 'hive') { for (let i = 0; i < 900; i++) { g.strokeStyle = R() < 0.5 ? '#303030' : '#c0c0c0'; g.lineWidth = 1; const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 6, y + 6 + R() * 12); g.stroke() } }
    else speckle(g, w, h, 600, '#6a6a6a', 0.4, 1, R);
  }, { srgb: false });
}

// ---------------------------------------------------------------------------------------------
// the fruit list. cap: how the inside looks (mode picks the pattern in the cap shader)
// ---------------------------------------------------------------------------------------------
export const TYPES = {
  mango: { name: 'Mango', hi: 'Aam', s: [0.62, 0.86, 0.56], warp: v => { v.x += 0.12 * (1 - v.y * v.y) - 0.05; v.y *= 1 + 0.08 * v.x }, skin: 'mango', rough: 0.42, coat: 0.7, juice: '#ffae22', pts: 10,
    cap: { mode: 5, rindW: 0.05, rind: '#d68a14', rind2: '#ffc23a', flesh: '#ffa400', flesh2: '#ffc640', seed: '#f2dfa6' }, extra: 'stem' },
  mosambi: { name: 'Mosambi', hi: 'Mosambi', s: [0.64, 0.62, 0.64], skin: 'mosambi', rough: 0.5, coat: 0.5, juice: '#f2e46a', pts: 10,
    cap: { mode: 1, rindW: 0.11, rind: '#b8c840', rind2: '#fff8e0', flesh: '#f4dc6e', flesh2: '#fff2b0', seg: 10 }, extra: 'nub' },
  watermelon: { name: 'Watermelon', hi: 'Tarbooz', s: [1.08, 0.94, 0.94], skin: 'watermelon', rough: 0.35, coat: 0.6, juice: '#ff2e48', pts: 15,
    cap: { mode: 0, rindW: 0.13, rind: '#2a6a1e', rind2: '#e9f6c8', flesh: '#ff3446', flesh2: '#ff5c68', seed: '#1a100c', seedK: 5.5, seedR: 0.2, seedLo: 0.38, seedHi: 0.78 } },
  banana: { name: 'Banana', hi: 'Kela', tube: [1.5, 0.26, 1.55, { ridges: 5 }], skin: 'banana', rough: 0.5, coat: 0.25, juice: '#fff0b8', pts: 10,
    cap: { mode: 7, rindW: 0.14, rind: '#f2c832', rind2: '#fff4d0', flesh: '#fff0c0', flesh2: '#f6e0a0', seed: '#8a6438', seedK: 16, seedR: 0.12, seedLo: 0, seedHi: 0.26 } },
  coconut: { name: 'Coconut', hi: 'Nariyal', s: [0.74, 0.8, 0.74], warp: v => { if (v.y > 0) { v.x *= 1 - 0.18 * v.y; v.z *= 1 - 0.18 * v.y } }, skin: 'coconut', rough: 0.9, coat: 0, juice: '#f2f6ff', pts: 20, hard: 2,
    cap: { mode: 6, rindW: 0.1, rind: '#4a2c16', rind2: '#e8e2d4', flesh: '#b8c6cc', flesh2: '#c8d4d8' } },
  pomegranate: { name: 'Anaar', hi: 'Anaar', s: [0.68, 0.64, 0.68], skin: 'pomegranate', rough: 0.36, coat: 0.8, juice: '#d0102c', pts: 12, seeds: true,
    cap: { mode: 2, rindW: 0.09, rind: '#9a1424', rind2: '#f8e6c6', flesh: '#f4dcb8', flesh2: '#f8e6c6', seed: '#e0102e' }, extra: 'crownP' },
  guava: { name: 'Guava', hi: 'Amrood', s: [0.62, 0.66, 0.62], warp: v => { const k = 1 + 0.12 * (-v.y); v.x *= k; v.z *= k }, skin: 'guava', rough: 0.5, coat: 0.45, juice: '#ff8496', pts: 10,
    cap: { mode: 0, rindW: 0.1, rind: '#88c23c', rind2: '#ffe0cc', flesh: '#ff7a8a', flesh2: '#ffb0a8', seed: '#fff0c8', seedK: 9, seedR: 0.15, seedLo: 0.05, seedHi: 0.42 }, extra: 'nub' },
  pineapple: { name: 'Pineapple', hi: 'Ananas', s: [0.6, 0.86, 0.6], skin: 'pineapple', rough: 0.6, coat: 0.2, juice: '#ffe04a', pts: 12,
    cap: { mode: 4, rindW: 0.1, rind: '#9a6a1a', rind2: '#ffe27a', flesh: '#ffd23a', flesh2: '#fff2a8' }, extra: 'crownA' },
  golden: { name: 'Golden mango', hi: 'Sona Aam', s: [0.62, 0.86, 0.56], warp: v => { v.x += 0.12 * (1 - v.y * v.y) - 0.05 }, skin: 'golden', rough: 0.18, coat: 1, metal: 0.85, glow: '#ffb020', juice: '#ffd44a', pts: 30, power: 'gold', ring: '#ffd23a',
    cap: { mode: 5, rindW: 0.05, rind: '#e0a020', rind2: '#ffe680', flesh: '#ffd040', flesh2: '#fff0a0', seed: '#fff6d0' }, extra: 'stem' },
  chilli: { name: 'Mirchi', hi: 'Mirchi', tube: [1.4, 0.13, 1.0, {}], skin: 'chilli', rough: 0.2, coat: 1, juice: '#a8f05a', pts: 5, power: 'fire', glow: '#ff5a1a', ring: '#ff7a2a',
    cap: { mode: 7, rindW: 0.18, rind: '#2a8a1e', rind2: '#d8f5b8', flesh: '#eaf8d2', flesh2: '#f8fff0', seed: '#fff6d0', seedK: 18, seedR: 0.2, seedLo: 0, seedHi: 0.5 }, extra: 'stemC' },
  jamun: { name: 'Jamun', hi: 'Jamun', s: [0.42, 0.5, 0.42], skin: 'jamun', rough: 0.12, coat: 1, juice: '#a040c8', glow: '#6a2aff', pts: 15, power: 'frost', ring: '#9a7aff',
    cap: { mode: 0, rindW: 0.08, rind: '#3a0a40', rind2: '#c080d0', flesh: '#9a2aa8', flesh2: '#d070d0', seed: '#efe0b0', seedK: 1.6, seedR: 0.42, seedLo: 0, seedHi: 0.35 }, extra: 'nub' },
  racket: { name: 'Zapper', hi: 'Machhar racket', torus: true, skin: 'racket', rough: 0.3, coat: 1, juice: '#6ad8ff', glow: '#1a8aff', pts: 10, power: 'zap', noCut: true, ring: '#4ad0ff', extra: 'racket',
    cap: { mode: 0, rindW: 0.1, rind: '#000', rind2: '#000', flesh: '#000', flesh2: '#000' } },
  hive: { name: 'Beehive', hi: 'Chhatta', hive: true, skin: 'hive', rough: 0.85, coat: 0, juice: '#f2a81a', pts: 0, hazard: true,
    cap: { mode: 3, rindW: 0.08, rind: '#6a4420', rind2: '#c88a2a', flesh: '#f5a612', flesh2: '#ffc640', seed: '#ffd77a' } },
  // things that are not good for juice (cut one and you lose a heart)
  rotten: { name: 'Rotten mango', hi: 'Sada aam', s: [0.6, 0.8, 0.55], warp: v => { v.x += 0.1 * (1 - v.y * v.y) - 0.05; v.y *= 0.92 + 0.08 * Math.sin(v.x * 9) }, skin: 'rotten', rough: 0.95, coat: 0, juice: '#6a7a1a', rim: '#ff2a1a', bad: true,
    cap: { mode: 0, rindW: 0.06, rind: '#3a2a10', rind2: '#6a5a22', flesh: '#7a6a2a', flesh2: '#5a4a1a', seed: '#2a1a08', seedK: 6, seedR: 0.3, seedLo: 0, seedHi: 0.9 } },
  beetle: { name: 'Beetle', hi: 'Keeda', s: [0.42, 0.24, 0.6], skin: 'beetle', rough: 0.2, coat: 1, metal: 0.4, juice: '#8aff3a', rim: '#ff2a1a', bad: true, extra: 'legs', rot: false,
    cap: { mode: 0, rindW: 0.1, rind: '#1a2a12', rind2: '#5a8a2a', flesh: '#9aff4a', flesh2: '#c8ff7a', seed: '#3a5a1a', seedK: 8, seedR: 0.2, seedLo: 0, seedHi: 0.8 } },
  fly: { name: 'Fly', hi: 'Makkhi', s: [0.26, 0.36, 0.22], rot: true, skin: 'fly', rough: 0.15, coat: 1, metal: 0.3, juice: '#9aff5a', rim: '#ff2a1a', bad: true, flyer: true, extra: 'fly', cap: { mode: 0, rindW: 0.1, rind: '#000', rind2: '#000', flesh: '#000', flesh2: '#000' } },
  mosquito: { name: 'Mosquito', hi: 'Machhar', s: [0.11, 0.46, 0.11], rot: true, skin: 'mosquito', rough: 0.3, coat: 0.6, juice: '#c02030', rim: '#ff5a4a', bad: true, flyer: true, extra: 'mosq', cap: { mode: 0, rindW: 0.1, rind: '#000', rind2: '#000', flesh: '#000', flesh2: '#000' } },
  bee: { name: 'Bee', hi: 'Madhumakkhi', s: [0.3, 0.44, 0.27], rot: true, skin: 'bee', rough: 0.4, coat: 0.6, juice: '#ffd23a', rim: '#ff2a1a', bad: true, flyer: true, extra: 'bee', cap: { mode: 0, rindW: 0.1, rind: '#000', rind2: '#000', flesh: '#000', flesh2: '#000' } },
};
export const BAD_KEYS = ['rotten', 'beetle', 'fly', 'bee', 'mosquito'];
export const FRUIT_KEYS = ['mango', 'mosambi', 'watermelon', 'banana', 'guava', 'pineapple', 'pomegranate', 'coconut'];


// night glow: a soft rim of light in the fruit's own juice colour (it blooms on the dark sky)
export function addRim(mat, color, k = 1.6) {
  const c = new THREE.Color(color).multiplyScalar(k);
  mat.onBeforeCompile = sh => {
    sh.uniforms.uRim = { value: c };
    sh.fragmentShader = 'uniform vec3 uRim;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n float fr = 1.0 - abs(dot(normalize(vViewPosition), normal)); totalEmissiveRadiance += uRim * (pow(fr, 2.2) * 0.9 + 0.12);');
  };
  mat.customProgramCacheKey = () => 'rim';
  mat.userData.rim = color; mat.userData.rimK = k;
  return mat;
}

let ringT = null;
function ringTex() {
  if (ringT) return ringT;
  ringT = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 30, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,.15)'); gr.addColorStop(0.78, 'rgba(255,255,255,1)'); gr.addColorStop(0.86, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h) }, { srgb: false });
  return ringT;
}
let envMap = null;
export function setFruitEnv(e) { envMap = e }
const built = {};
function build(key) {
  if (built[key]) return built[key];
  const T = TYPES[key];
  let geo;
  if (T.tube) geo = tubeGeo(T.tube[0], T.tube[1], T.tube[2], T.tube[3]);
  else if (T.hive) geo = hiveGeo();
  else if (T.torus) { geo = new THREE.TorusGeometry(0.5, 0.06, 10, 40); geo.scale(0.85, 1.1, 1) }
  else geo = ellGeo(T.s, T.warp);
  if (T.rot) geo.rotateX(Math.PI / 2);
  geo.computeBoundingSphere();
  const map = canvasTex(512, 256, SKIN[T.skin]);
  const mat = new THREE.MeshPhysicalMaterial({ map, bumpMap: bumpFor(T.skin), bumpScale: T.skin === 'pineapple' ? 2.2 : 0.6, roughness: T.rough, clearcoat: T.coat, clearcoatRoughness: 0.25, metalness: T.metal || 0, envMap, envMapIntensity: 0.9 });
  if (T.glow) { mat.emissive = C(T.glow); mat.emissiveIntensity = key === 'golden' ? 0.35 : 0.15 }
  if (!T.noGlow) addRim(mat, T.rim || T.juice, T.bad ? 0.9 : 0.6);
  const extras = makeExtras(T.extra, geo);
  const capU = {
    uMode: { value: T.cap.mode }, uRindW: { value: T.cap.rindW }, uRind: { value: C(T.cap.rind) }, uRind2: { value: C(T.cap.rind2) },
    uFlesh: { value: C(T.cap.flesh) }, uFlesh2: { value: C(T.cap.flesh2) }, uSeed: { value: C(T.cap.seed || '#000') }, uSeedK: { value: T.cap.seedK || 6 },
    uSeedR: { value: T.cap.seedR || 0 }, uSeedLo: { value: T.cap.seedLo || 0 }, uSeedHi: { value: T.cap.seedHi || 0 }, uSeg: { value: T.cap.seg || 10 },
    uS: { value: new THREE.Vector3(...(T.s || [1, 1, 1])) }, uTor: { value: geo.userData.tor || new THREE.Vector4(0, 0, 1, 1) },
  };
  const r = geo.boundingSphere.radius;
  return (built[key] = { T, key, geo, mat, extras, capU, r, cracked: key === 'coconut' ? canvasTex(512, 256, SKIN.coconutCracked) : null });
}
function makeExtras(kind, geo) {
  const out = [];
  const bb = geo.boundingBox || (geo.computeBoundingBox(), geo.boundingBox);
  const leaf = new THREE.MeshStandardMaterial({ color: '#3c8a2a', roughness: 0.55, side: THREE.DoubleSide });
  if (kind === 'stem') {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.16, 6), new THREE.MeshStandardMaterial({ color: '#5a3a18', roughness: 0.8 })); s.position.set(0.02, bb.max.y + 0.05, 0); out.push(s);
    const lg = new THREE.SphereGeometry(1, 12, 6); lg.scale(0.09, 0.02, 0.28); const l = new THREE.Mesh(lg, leaf); l.position.set(0.08, bb.max.y + 0.08, 0.16); l.rotation.set(0.3, 0.6, 0.2); out.push(l);
  } else if (kind === 'nub') {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.06, 6), new THREE.MeshStandardMaterial({ color: '#4a5a20', roughness: 0.8 })); s.position.set(0, bb.max.y, 0); out.push(s);
  } else if (kind === 'crownA') {
    const m = new THREE.MeshStandardMaterial({ color: '#4f9a38', roughness: 0.5, side: THREE.DoubleSide });
    for (let i = 0; i < 14; i++) {
      const g = new THREE.ConeGeometry(0.09, 0.75 + (i % 3) * 0.12, 3); g.scale(1, 1, 0.35); g.translate(0, 0.38, 0);
      const l = new THREE.Mesh(g, m); const a = i / 14 * Math.PI * 2; const tilt = i < 5 ? 0.15 : 0.45 + (i % 2) * 0.25;
      l.position.set(0, bb.max.y - 0.06, 0); l.rotation.set(Math.cos(a) * tilt, a, Math.sin(a) * tilt); out.push(l);
    }
  } else if (kind === 'crownP') {
    const m = new THREE.MeshStandardMaterial({ color: '#7a1020', roughness: 0.6 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.12, 10), m); base.position.y = bb.max.y; out.push(base);
    for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 4), m); const a = i / 6 * Math.PI * 2; c.position.set(Math.cos(a) * 0.08, bb.max.y + 0.1, Math.sin(a) * 0.08); c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); out.push(c) }
  } else if (kind === 'fly' || kind === 'bee') {
    const wm = new THREE.MeshPhysicalMaterial({ color: kind === 'fly' ? '#bcd0ff' : '#f0f6ff', roughness: 0.1, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false, iridescence: 1, emissive: '#6a8aff', emissiveIntensity: 0.25 });
    for (const sd of [-1, 1]) {
      const wg = new THREE.CircleGeometry(0.3, 16); wg.scale(1, 0.45, 1); wg.translate(0.3, 0, 0); wg.rotateX(-Math.PI / 2);
      const w = new THREE.Mesh(wg, wm); w.position.set(sd * 0.08, bb.max.y * 0.8, 0.02); w.scale.x = sd; w.userData.wing = sd; out.push(w);
    }
    const eyeM = new THREE.MeshPhysicalMaterial({ color: kind === 'fly' ? '#c0201a' : '#1a1208', roughness: 0.2, clearcoat: 1, emissive: kind === 'fly' ? '#5a0a0a' : '#000' });
    for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(kind === 'fly' ? 0.12 : 0.09, 12, 10), eyeM); e.position.set(sd * 0.12, 0.06, bb.max.z - 0.06); out.push(e) }
    const legM = new THREE.MeshStandardMaterial({ color: '#0a0a0a', roughness: 0.5 });
    for (let i = 0; i < 6; i++) { const sd = i % 2 ? 1 : -1, l = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.34, 4), legM); l.position.set(sd * 0.14, bb.min.y * 0.7, -0.15 + ((i / 2) | 0) * 0.15); l.rotation.z = sd * 0.7; out.push(l) }
    if (kind === 'bee') { const st = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 6), legM); st.rotation.x = -Math.PI / 2; st.position.z = bb.min.z - 0.05; out.push(st) }
  } else if (kind === 'mosq') {
    const wm = new THREE.MeshPhysicalMaterial({ color: '#dfe8ff', roughness: 0.1, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, iridescence: 1, emissive: '#8aa0ff', emissiveIntensity: 0.35 });
    for (const sd of [-1, 1]) { const wg = new THREE.CircleGeometry(0.4, 16); wg.scale(1, 0.22, 1); wg.translate(0.4, 0, 0); wg.rotateX(-Math.PI / 2); const w = new THREE.Mesh(wg, wm); w.position.set(sd * 0.05, 0.08, 0.05); w.scale.x = sd; w.rotation.y = sd * 0.35; w.userData.wing = sd; out.push(w) }
    const legM = new THREE.MeshStandardMaterial({ color: '#202028', roughness: 0.5, emissive: '#3a3a4a', emissiveIntensity: 0.4 });
    for (let i = 0; i < 6; i++) { const sd = i % 2 ? 1 : -1, l = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.8, 4), legM); l.position.set(sd * 0.22, -0.2, 0.12 - ((i / 2) | 0) * 0.14); l.rotation.set(0.3 * (((i / 2) | 0) - 1), 0, sd * 0.75); out.push(l) }
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshPhysicalMaterial({ color: '#2a1a1a', roughness: 0.2, clearcoat: 1, emissive: '#6a0a0a', emissiveIntensity: 0.6 })); head.position.z = bb.max.z + 0.02; out.push(head);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.42, 5), legM); nose.rotation.x = Math.PI / 2 + 0.35; nose.position.set(0, -0.06, bb.max.z + 0.26); out.push(nose);
  } else if (kind === 'racket') {
    const hm = new THREE.MeshStandardMaterial({ color: '#ff3a6a', roughness: 0.4 });
    const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.6, 10), hm); hd.position.y = -0.82; out.push(hd);
    const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.2, 8), new THREE.MeshStandardMaterial({ color: '#e8eef8', roughness: 0.3 })); nk.position.y = -0.6; out.push(nk);
    const net = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(160,230,255,1)'; g.lineWidth = 2; for (let i = 0; i <= w; i += 10) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke() } });
    const nm = new THREE.Mesh(new THREE.CircleGeometry(0.47, 32), new THREE.MeshBasicMaterial({ map: net, color: new THREE.Color('#6ad8ff').multiplyScalar(2), transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); nm.scale.set(0.85, 1.1, 1); out.push(nm);
  } else if (kind === 'legs') {
    const legM = new THREE.MeshStandardMaterial({ color: '#0e120a', roughness: 0.4 });
    for (let i = 0; i < 6; i++) { const sd = i % 2 ? 1 : -1, l = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.015, 0.5, 5), legM); l.position.set(sd * 0.45, -0.1, -0.3 + ((i / 2) | 0) * 0.3); l.rotation.set(0, 0, sd * 1.1); out.push(l) }
    for (const sd of [-1, 1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.5, 4), legM); a.position.set(sd * 0.12, 0.08, bb.max.z + 0.2); a.rotation.set(1.2, 0, sd * 0.4); out.push(a) }
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshPhysicalMaterial({ color: '#0e140a', roughness: 0.2, clearcoat: 1 })); head.position.z = bb.max.z; out.push(head);
  } else if (kind === 'stemC') {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.22, 6), new THREE.MeshStandardMaterial({ color: '#2a6a16', roughness: 0.6 }));
    s.position.set(bb.min.x - 0.02, bb.max.y - 0.12, 0); s.rotation.z = 0.9; out.push(s);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// the cap shader: the inside of a fruit, seen where it was cut
// ---------------------------------------------------------------------------------------------
const CAP_VS = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const CAP_FS = `
uniform mat4 uInv; uniform vec3 uN, uS; uniform vec4 uTor; uniform int uMode;
uniform float uRindW, uSeedK, uSeedR, uSeedLo, uSeedHi, uSeg, uWet;
uniform vec3 uRind, uRind2, uFlesh, uFlesh2, uSeed;
varying vec3 vW;
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
vec2 vor(vec3 p){ vec3 i = floor(p), f = fract(p); float d = 9.0, d2 = 9.0, id = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 o = vec3(float(x), float(y), float(z)); vec3 dv = o + h33(i + o) * 0.8 + 0.1 - f; float dd = dot(dv, dv);
    if (dd < d) { d2 = d; d = dd; id = h31(i + o); } else if (dd < d2) d2 = dd; }
  return vec2(sqrt(d), sqrt(d2) - sqrt(d)); }
void main(){
  vec3 p = (uInv * vec4(vW, 1.0)).xyz;
  vec3 q = p / uS; float r = length(q);
  if (uMode == 7) { vec2 c = p.xy - uTor.xy; r = length(vec2(length(c) - uTor.z, p.z)) / uTor.w; q = vec3(c, p.z) / uTor.w; }
  vec3 col = mix(uFlesh2, uFlesh, smoothstep(0.0, 0.95, r));
  float wet = 1.0;
  float inner = 1.0 - uRindW;
  if (uMode == 0 || uMode == 7) {
    vec2 v = vor(q * uSeedK);
    float sd = smoothstep(uSeedR, uSeedR * 0.7, v.x) * step(uSeedLo, r) * step(r, uSeedHi) * step(0.35, h31(floor(q * uSeedK)));
    col = mix(col, uSeed, sd); col *= 0.94 + 0.06 * sin(r * 70.0 + v.x * 6.0);
  } else if (uMode == 1) {
    float a = atan(q.z, q.x) / 6.2832 * uSeg; float s = abs(fract(a) - 0.5) * 2.0;
    col *= 0.9 + 0.1 * sin(r * 90.0 + a * 12.0);
    col = mix(col, uRind2, smoothstep(0.9, 0.97, s) * step(0.12, r));
    col = mix(col, uRind2, smoothstep(0.15, 0.1, r));
    vec2 v = vor(q * 9.0); col = mix(col, uFlesh2 * 1.1, smoothstep(0.35, 0.0, v.x) * 0.35);
  } else if (uMode == 2) {
    vec2 v = vor(q * 8.0);
    float aril = smoothstep(0.1, 0.03, v.y) ;
    vec3 seed = uSeed * (0.7 + 0.6 * smoothstep(0.5, 0.0, v.x));
    col = mix(seed, uRind2, aril * 0.9); wet = 1.6;
    col = mix(col, uRind2, smoothstep(0.08, 0.02, abs(fract(atan(q.z, q.x) * 0.95) - 0.5)) * 0.5);
  } else if (uMode == 3) {
    vec2 v = vor(q * 6.5);
    col = mix(uFlesh * (0.7 + 0.5 * smoothstep(0.6, 0.0, v.x)), uRind2 * 1.2, smoothstep(0.06, 0.02, v.y)); wet = 2.0;
  } else if (uMode == 4) {
    float rc = length(q.xz); float a = atan(q.z, q.x);
    col *= 0.9 + 0.1 * sin(a * 46.0 + r * 9.0);
    col = mix(col, uFlesh2, smoothstep(0.24, 0.18, rc));
    vec2 v = vor(q * 7.0); col = mix(col, uRind * 0.9, smoothstep(0.06, 0.0, v.x) * step(0.82, r));
  } else if (uMode == 5) {
    vec2 e = vec2(q.x * 1.25, q.y);
    float seed = smoothstep(0.03, 0.0, abs(q.z) - 0.16) * smoothstep(0.74, 0.7, length(e));
    col *= 0.94 + 0.06 * sin(q.y * 80.0 + q.x * 30.0);
    col = mix(col, uSeed * (0.9 + 0.1 * sin(q.y * 140.0)), seed);
  } else if (uMode == 6) {
    inner = 1.0 - uRindW;
    col = mix(uFlesh, uRind2, smoothstep(0.6, 0.64, r)); wet = 0.8;
  }
  // rind: pale inner rind then the skin edge
  col = mix(col, uRind2, smoothstep(inner - 0.03, inner, r) * (uMode == 6 ? 0.0 : 1.0));
  col = mix(col, uRind, smoothstep(1.0 - uRindW * 0.45 - 0.02, 1.0 - uRindW * 0.45, r));
  vec3 N = normalize(uN), L = normalize(vec3(0.35, 0.8, 0.6)), V = normalize(cameraPosition - vW), H = normalize(L + V);
  float diff = 0.6 + 0.5 * max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, H), 0.0), 50.0) * 0.5 * wet;
  float spark = step(0.992, h31(floor(p * 60.0))) * 0.9 * wet * step(r, inner);
  gl_FragColor = vec4(col * diff + col * 0.16 + vec3(spec + spark), 1.0);
}`;

const stencilBase = new THREE.MeshBasicMaterial({ depthWrite: false, depthTest: false, colorWrite: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc });
const capGeo = new THREE.PlaneGeometry(1, 1);
let orderBase = 100;

// ---------------------------------------------------------------------------------------------
// Fruit objects
// ---------------------------------------------------------------------------------------------
export class Fruit {
  constructor(key, parent) {
    const B = build(key); this.B = B; this.key = key; this.T = B.T; this.parent = parent;
    this.g = new THREE.Group();
    this.body = new THREE.Mesh(B.geo, B.mat); this.g.add(this.body);
    this.extras = B.extras.map(e => { const m = e.clone(); this.g.add(m); return m });
    this.wings = this.extras.filter(e => e.userData.wing);
    this.r = B.r; this.hp = B.T.hard || 1;
    if (B.T.bad || B.T.ring) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex(), color: new THREE.Color(B.T.bad ? '#ff2a2a' : B.T.ring).multiplyScalar(1.6), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); h.scale.setScalar(B.r * (B.T.flyer ? 2.6 : 2.5)); h.renderOrder = -1; this.g.add(h); this.ring = h }
    if (!B.T.noGlow && !B.T.bad) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: new THREE.Color(B.T.rim || B.T.juice).multiplyScalar(B.T.bad ? 0.5 : 0.9), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })); h.scale.setScalar(B.r * 2.8); h.renderOrder = -1; this.g.add(h); this.halo = h }
    this.vel = new THREE.Vector3(); this.spin = new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2);
    this.g.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    parent.add(this.g);
    this.alive = true; this.age = 0;
  }
  get pos() { return this.g.position }
  crack() {
    this.hp--; if (this.B.cracked) { if (!this.crackMat) { this.crackMat = this.B.mat.clone(); this.crackMat.map = this.B.cracked } this.body.material = this.crackMat }
  }
  remove() { this.alive = false; this.parent.remove(this.g); if (this.halo) this.halo.material.dispose(); if (this.ring) this.ring.material.dispose() }
  // dirWorld: slice direction (world, unit). viewDir: from camera to the fruit. Returns two halves.
  cut(dirWorld, viewDir) {
    const nW = new THREE.Vector3().crossVectors(dirWorld, viewDir).normalize();
    this.g.updateMatrixWorld();
    const inv = new THREE.Quaternion().copy(this.g.quaternion).invert();
    const nL = nW.clone().applyQuaternion(inv);
    const halves = [new Half(this, nL, 1), new Half(this, nL, -1)];
    halves[0].vel.copy(this.vel).addScaledVector(nW, 1.6).addScaledVector(dirWorld, 0.8);
    halves[1].vel.copy(this.vel).addScaledVector(nW, -1.6).addScaledVector(dirWorld, 0.8);
    // open like a book: both cut faces turn toward the camera
    halves.forEach((h, i) => {
      const s = i ? 1 : -1;
      h.g.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(dirWorld, s * 0.55)); h.sync();
      h.spin.copy(dirWorld).multiplyScalar(s * (2.2 + Math.random() * 1.5)).add(new THREE.Vector3(0, 0, (Math.random() - 0.5) * 3));
    });
    this.remove();
    return halves;
  }
}

class Half {
  constructor(f, nL, sign) {
    const B = f.B; this.parent = f.parent;
    const k = orderBase; orderBase += 4; if (orderBase > 30000) orderBase = 100;
    this.g = new THREE.Group(); this.g.position.copy(f.g.position); this.g.quaternion.copy(f.g.quaternion);
    this.local = new THREE.Plane(nL.clone().multiplyScalar(sign), 0);
    this.plane = new THREE.Plane();
    const pl = [this.plane];
    const skinMat = (f.body.material).clone(); skinMat.clippingPlanes = pl; if (f.body.material.userData.rim) addRim(skinMat, f.body.material.userData.rim, f.body.material.userData.rimK);
    const back = stencilBase.clone(); back.side = THREE.BackSide; back.clippingPlanes = pl;
    back.stencilFail = back.stencilZFail = back.stencilZPass = THREE.IncrementWrapStencilOp;
    const front = stencilBase.clone(); front.side = THREE.FrontSide; front.clippingPlanes = pl;
    front.stencilFail = front.stencilZFail = front.stencilZPass = THREE.DecrementWrapStencilOp;
    this.capU = Object.assign({}, B.capU, { uInv: { value: new THREE.Matrix4() }, uN: { value: new THREE.Vector3() }, uWet: { value: 1 } });
    const capMat = new THREE.ShaderMaterial({ uniforms: this.capU, vertexShader: CAP_VS, fragmentShader: CAP_FS, side: THREE.DoubleSide,
      stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp });
    const mb = new THREE.Mesh(B.geo, back), mf = new THREE.Mesh(B.geo, front), skin = new THREE.Mesh(B.geo, skinMat);
    const cap = new THREE.Mesh(capGeo, capMat); const cs = B.r * 2.4; cap.scale.set(cs, cs, 1);
    cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.local.normal.clone().negate());
    mb.renderOrder = k; mf.renderOrder = k + 1; cap.renderOrder = k + 2; skin.renderOrder = k + 3;
    this.g.add(mb, mf, cap, skin);
    this.mats = [skinMat, back, front, capMat];
    // stems and leaves go with the half they sit on
    f.extras.forEach(e => { if (e.position.dot(this.local.normal) >= 0) { const m = e.clone(); this.g.add(m) } });
    this.vel = new THREE.Vector3(); this.spin = new THREE.Vector3(); this.age = 0; this.alive = true; this.r = B.r;
    this.parent.add(this.g); this.sync();
  }
  sync() {
    this.g.updateMatrixWorld();
    this.plane.copy(this.local).applyMatrix4(this.g.matrixWorld);
    this.capU.uInv.value.copy(this.g.matrixWorld).invert();
    this.capU.uN.value.copy(this.local.normal).negate().transformDirection(this.g.matrixWorld);
  }
  remove() { this.alive = false; this.parent.remove(this.g); this.mats.forEach(m => m.dispose()) }
}

// small picture of a fruit (rendered once, for the order cards and the map)
const iconCache = {};
export function fruitIcon(renderer, key) {
  if (iconCache[key]) return iconCache[key];
  const S = 128, rt = new THREE.WebGLRenderTarget(S, S, { samples: 4 });
  const sc = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20); cam.position.set(0, 0.4, 5); cam.lookAt(0, 0, 0);
  sc.add(new THREE.HemisphereLight('#fff6e8', '#6a5040', 1.6)); const d = new THREE.DirectionalLight('#fff', 2.6); d.position.set(2, 3, 4); sc.add(d);
  if (envMap) sc.environment = envMap;
  const f = new Fruit(key, sc); f.g.rotation.set(0.25, -0.5, key === 'banana' || key === 'chilli' ? 0.5 : 0.1);
  const box = new THREE.Box3().setFromObject(f.g), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  f.g.position.sub(ctr); const k = 1.75 / Math.max(size.x, size.y); f.g.scale.setScalar(k);
  const prevT = renderer.getRenderTarget(), prevTM = renderer.toneMapping;
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(prevT);
  const px = new Uint8Array(S * S * 4); renderer.readRenderTargetPixels(rt, 0, 0, S, S, px);
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S * 4; x++) img.data[(S - 1 - y) * S * 4 + x] = px[y * S * 4 + x];
  // the render target is linear: brighten it toward sRGB
  for (let i = 0; i < img.data.length; i += 4) for (let j = 0; j < 3; j++) img.data[i + j] = Math.round(255 * Math.pow(img.data[i + j] / 255, 1 / 2.2));
  g.putImageData(img, 0, 0); rt.dispose(); renderer.toneMapping = prevTM;
  return (iconCache[key] = c.toDataURL());
}
