// The four places the races happen in, built at RC-car scale (a car is about 1 unit long, so a
// metre is about 2.4 units): the living room, the kitchen, the backyard and the rooftop at sunset.
// Each returns its group, its lights (one sun-like light casts the shadows), sky and grade.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, rng, makeSky, softDot, shadowBlob } from './scene.js?v=6';
import { W } from './track.js?v=6';

const M = (c, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function add(g, geo, mat, x, y, z, ry = 0, cast = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = cast; m.receiveShadow = true; g.add(m); return m }
const RB = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
function blobUnder(g, x, z, w, d, o = 0.5) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadowBlob(), transparent: true, depthWrite: false, opacity: o })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.006, z); g.add(m) }

// ------------------------------------------------------------------ textures
const T = {};
function woodFloor() {
  return T.wood || (T.wood = canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(3), rows = 10, rh = h / rows;
    for (let y = 0; y < rows; y++) {
      let x = -r() * 300;
      while (x < w) {
        const pw = 260 + r() * 300, v = r();
        const base = [150 + v * 40, 96 + v * 28, 58 + v * 18];
        g.fillStyle = `rgb(${base.map(c => c | 0).join(',')})`; g.fillRect(x, y * rh, pw, rh);
        for (let k = 0; k < 14; k++) { g.strokeStyle = `rgba(70,38,18,${0.08 + r() * 0.12})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const yy = y * rh + r() * rh; g.moveTo(x, yy); g.bezierCurveTo(x + pw * 0.3, yy + (r() - 0.5) * 10, x + pw * 0.7, yy + (r() - 0.5) * 10, x + pw, yy); g.stroke() }
        g.fillStyle = 'rgba(40,20,8,.55)'; g.fillRect(x, y * rh, 3, rh);
        x += pw;
      }
      g.fillStyle = 'rgba(40,20,8,.5)'; g.fillRect(0, y * rh, w, 3);
    }
  }, { repeat: [10, 7] }));
}
function rugTex() {
  return T.rug || (T.rug = canvasTex(1024, 640, (g, w, h) => {
    g.fillStyle = '#7a1f2b'; g.fillRect(0, 0, w, h);
    const bands = [['#e9dcc0', 18], ['#1f2f55', 30], ['#e9dcc0', 8], ['#b8862e', 14], ['#7a1f2b', 10]];
    let o = 0; for (const [c, t] of bands) { g.strokeStyle = c; g.lineWidth = t; g.strokeRect(o + t / 2, o + t / 2, w - 2 * o - t, h - 2 * o - t); o += t }
    // a border of little motifs
    g.fillStyle = '#e9dcc0'; for (let x = 40; x < w - 30; x += 28) { g.beginPath(); g.arc(x, 33, 6, 0, 7); g.fill(); g.beginPath(); g.arc(x, h - 33, 6, 0, 7); g.fill() }
    for (let y = 40; y < h - 30; y += 28) { g.beginPath(); g.arc(33, y, 6, 0, 7); g.fill(); g.beginPath(); g.arc(w - 33, y, 6, 0, 7); g.fill() }
    // central medallion and a field of small flowers
    const r = rng(9);
    for (let i = 0; i < 420; i++) { const x = 110 + r() * (w - 220), y = 110 + r() * (h - 220); g.fillStyle = ['#b8862e', '#e9dcc0', '#2c3f6e', '#9b3a3a'][i % 4]; g.globalAlpha = 0.7; g.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; g.ellipse(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 5, 3, a, 0, 7) } g.fill() }
    g.globalAlpha = 1;
    g.translate(w / 2, h / 2);
    for (let k = 0; k < 4; k++) { g.fillStyle = ['#1f2f55', '#e9dcc0', '#b8862e', '#7a1f2b'][k]; g.beginPath(); g.ellipse(0, 0, 210 - k * 45, 140 - k * 30, 0, 0, 7); g.fill() }
    for (let k = 0; k < 16; k++) { g.rotate(Math.PI / 8); g.fillStyle = '#e9dcc0'; g.beginPath(); g.ellipse(120, 0, 30, 10, 0, 0, 7); g.fill() }
    // fibre noise
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},.06)`; g.fillRect(r() * w, r() * h, 2, 2) }
  }));
}
function tileTex() {
  return T.tile || (T.tile = canvasTex(512, 512, (g, w, h) => {
    const r = rng(4), n = 4, s = w / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dk = (x + y) % 2, v = r() * 10;
      g.fillStyle = dk ? `rgb(${120 + v | 0},${170 + v | 0},${160 + v | 0})` : `rgb(${236 + v / 2 | 0},${232 + v / 2 | 0},${222 + v / 2 | 0})`; g.fillRect(x * s, y * s, s, s);
      g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x * s + 6, y * s + 6, s * 0.5, 6);
    }
    g.strokeStyle = '#9da39f'; g.lineWidth = 5; for (let k = 0; k <= n; k++) { g.beginPath(); g.moveTo(k * s, 0); g.lineTo(k * s, h); g.stroke(); g.beginPath(); g.moveTo(0, k * s); g.lineTo(w, k * s); g.stroke() }
  }, { repeat: [7, 4.5] }));
}
function grassTex() {
  return T.grass || (T.grass = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#4f8a35'; g.fillRect(0, 0, w, h); const r = rng(5);
    for (let i = 0; i < 5200; i++) { const v = r(); g.strokeStyle = `rgba(${60 + v * 70 | 0},${110 + v * 70 | 0},${40 + v * 30 | 0},.7)`; g.lineWidth = 1.5; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y - 4 - r() * 8); g.stroke() }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(30,60,20,.12)'; g.beginPath(); g.arc(r() * w, r() * h, 20 + r() * 40, 0, 7); g.fill() }
  }, { repeat: [12, 8] }));
}
function roofTex() {
  return T.roof || (T.roof = canvasTex(512, 512, (g, w, h) => {
    const r = rng(6), n = 4, s = w / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = r() * 18; g.fillStyle = `rgb(${190 + v | 0},${120 + v * 0.6 | 0},${96 + v * 0.4 | 0})`; g.fillRect(x * s, y * s, s, s) }
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '60,30,20' : '255,230,210'},.08)`; g.fillRect(r() * w, r() * h, 2, 2) }
    g.strokeStyle = '#d9cfc4'; g.lineWidth = 6; for (let k = 0; k <= n; k++) { g.beginPath(); g.moveTo(k * s, 0); g.lineTo(k * s, h); g.stroke(); g.beginPath(); g.moveTo(0, k * s); g.lineTo(w, k * s); g.stroke() }
  }, { repeat: [7, 4.5] }));
}
function plaster(c) { return canvasTex(256, 256, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},.03)`; g.fillRect(r() * w, r() * h, 3, 3) } }, { repeat: [6, 2] }) }
function windowsTex(seed) {
  return canvasTex(128, 256, (g, w, h) => {
    const r = rng(seed); g.fillStyle = '#2a2633'; g.fillRect(0, 0, w, h);
    for (let y = 8; y < h - 8; y += 22) for (let x = 8; x < w - 8; x += 22) { const on = r() < 0.45; g.fillStyle = on ? `rgba(255,${200 + r() * 40 | 0},${120 + r() * 60 | 0},${0.7 + r() * 0.3})` : 'rgba(80,80,100,.5)'; g.fillRect(x, y, 12, 14) }
  });
}

// ------------------------------------------------------------------ helpers
function clearOf(P) {
  // is a round thing of radius r at (x,z) clear of the track (and its barriers)?
  return (x, z, r) => { const i = P.nearest(x, z); return Math.hypot(P.X[i] - x, P.Z[i] - z) > W / 2 + 0.7 + r };
}
function scatter(g, n, seed, box, r, clear, make) {
  const rr = rng(seed); let placed = 0;
  for (let t = 0; t < n * 30 && placed < n; t++) {
    const x = box[0] + rr() * (box[1] - box[0]), z = box[2] + rr() * (box[3] - box[2]);
    if (!clear(x, z, r)) continue; make(x, z, rr); placed++;
  }
}
function lightRig(o) {
  const sun = new THREE.DirectionalLight(o.sunCol, o.sunI);
  sun.castShadow = true; const sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 120;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  const hemi = new THREE.HemisphereLight(o.sky, o.ground, o.hemiI);
  return { sun, hemi, dir: new THREE.Vector3(...o.sunDir).normalize() };
}
// a box room: floor, four walls facing in (the near one disappears from overhead views), skirting
function room(g, w, d, hgt, floorMat, wallMat) {
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; g.add(fl);
  const sk = M(0xf2ede4, 0.5);
  for (const [x, z, ry, len] of [[0, -d / 2, 0, w], [0, d / 2, Math.PI, w], [-w / 2, 0, Math.PI / 2, d], [w / 2, 0, -Math.PI / 2, d]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, hgt), wallMat); m.position.set(x, hgt / 2, z); m.rotation.y = ry; m.receiveShadow = true; g.add(m);
    const s = new THREE.Mesh(new THREE.BoxGeometry(len, 0.35, 0.08), sk); s.position.set(x, 0.17, z); s.rotation.y = ry; s.translateZ(0.04); g.add(s);
  }
}
function windowOn(g, x, y, z, ry, w, h, glow) {
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = ry; g.add(grp);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: glow })); pane.position.z = 0.02; grp.add(pane);
  const fr = M(0xf4f1ea, 0.4);
  for (const [px, py, sw, sh] of [[0, h / 2, w + 0.3, 0.18], [0, -h / 2, w + 0.5, 0.22], [-w / 2, 0, 0.18, h], [w / 2, 0, 0.18, h], [0, 0, 0.1, h], [0, 0, w, 0.1]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.16), fr); b.position.set(px, py, 0.08); grp.add(b) }
  return grp;
}
function plant(g, x, z, s, potCol = 0xb5562f) {
  const pot = add(g, new THREE.CylinderGeometry(0.55 * s, 0.4 * s, 1.0 * s, 18), M(potCol, 0.75), x, 0.5 * s, z);
  add(g, new THREE.TorusGeometry(0.55 * s, 0.07 * s, 8, 20), M(potCol, 0.7), x, 1.0 * s, z).rotation.x = Math.PI / 2;
  const lm = M(0x2f7a3a, 0.6), r = rng(x * 31 + z * 7 | 0);
  for (let k = 0; k < 11; k++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.42 * s, 10, 6), lm); leaf.scale.set(0.35, 1, 0.12);
    const a = k / 11 * Math.PI * 2 + r(); leaf.position.set(x + Math.cos(a) * 0.3 * s, 1.5 * s + r() * 0.5 * s, z + Math.sin(a) * 0.3 * s); leaf.rotation.set(Math.sin(a) * 0.7, a, Math.cos(a) * 0.7); leaf.castShadow = true; g.add(leaf);
  }
  blobUnder(g, x, z, 1.8 * s, 1.8 * s, 0.4);
}
function toyBlock(g, x, z, s, ry, col, letter) {
  const tex = canvasTex(64, 64, (c) => { c.fillStyle = col; c.fillRect(0, 0, 64, 64); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 5; c.strokeRect(5, 5, 54, 54); c.fillStyle = '#fff'; c.font = '800 38px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(letter, 32, 35) });
  add(g, RB(s, s, s, 0.05), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), x, s / 2, z, ry);
}
function table(g, x, z, ry, w, d, h, topMat, legMat) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.rotation.y = ry; g.add(t);
  add(t, RB(w, 0.22, d, 0.06), topMat, 0, h, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(t, RB(0.3, h, 0.3, 0.05), legMat, sx * (w / 2 - 0.3), h / 2, sz * (d / 2 - 0.3));
  return t;
}

// ------------------------------------------------------------------ the places
export function buildPlace(id, tr, L) {
  const g = new THREE.Group(), P = tr.path, clear = clearOf(P), up = [];
  let rig, sky = null, bg = 0x000000, look = {};
  const decor = L.decor || {};
  // where a table straddles the track
  const overTrack = (f, along, across, h, build) => {
    const a = P.at(f * P.L); build(a.x, a.z, Math.atan2(a.tx, a.tz) + Math.PI / 2, across, along, h);
  };
  if (id === 'living') {
    room(g, 52, 34, 9, new THREE.MeshPhysicalMaterial({ map: woodFloor(), roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25 }), new THREE.MeshStandardMaterial({ map: plaster('#dcc7ae'), roughness: 0.95 }));
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(30, 18.75), new THREE.MeshStandardMaterial({ map: rugTex(), roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.y = 0.004; rug.receiveShadow = true; g.add(rug);
    windowOn(g, -8, 4.6, -16.95, 0, 7, 5, 0xcfe4ff); windowOn(g, 10, 4.6, -16.95, 0, 7, 5, 0xcfe4ff);
    // curtains
    for (const x of [-12.2, -3.8, 5.8, 14.2]) add(g, RB(1.2, 7.4, 0.3, 0.12), M(0x2e8c7e, 0.9), x, 3.9, -16.6);
    // sofa on the back wall
    const sofa = new THREE.Group(); sofa.position.set(1, 0, -15.2); g.add(sofa);
    const sm = new THREE.MeshStandardMaterial({ color: 0x41607a, roughness: 0.92 });
    add(sofa, RB(11, 1.2, 3.2, 0.3), sm, 0, 0.9, 0); add(sofa, RB(11, 2.6, 0.9, 0.35), sm, 0, 2.1, -1.2);
    for (const s of [-1, 1]) add(sofa, RB(0.9, 2.0, 3.3, 0.35), sm, s * 5.4, 1.2, 0);
    for (const k of [-1, 0, 1]) add(sofa, RB(3.2, 0.5, 2.6, 0.22), M(0x4d6f8c, 0.95), k * 3.3, 1.75, 0.1);
    for (const [x, c] of [[-3.5, 0xe8b13a], [3.6, 0x5fe0c8]]) { const p = add(sofa, RB(1.6, 1.6, 0.5, 0.25), M(c, 0.95), x, 2.6, -0.6); p.rotation.z = 0.15 * Math.sign(x) }
    for (const x of [-5, 5]) add(sofa, new THREE.CylinderGeometry(0.12, 0.08, 0.35, 8), M(0x3a2618, 0.5), x, 0.17, 1.2);
    blobUnder(g, 1, -14.8, 13, 5, 0.6);
    // TV unit and TV on the right wall
    add(g, RB(2.2, 2.0, 9, 0.08), M(0x7a5232, 0.55), 24.8, 1.0, 1);
    const tv = add(g, RB(0.25, 3.6, 6.4, 0.06), new THREE.MeshPhysicalMaterial({ color: 0x08090b, roughness: 0.15, clearcoat: 1 }), 25.3, 4.4, 1);
    add(g, new THREE.PlaneGeometry(6.0, 3.3), new THREE.MeshBasicMaterial({ color: 0x0f2c33 }), 25.16, 4.4, 1, -Math.PI / 2, false);
    // bookshelf on the left wall
    const sh = new THREE.Group(); sh.position.set(-25.2, 0, -2); g.add(sh);
    add(sh, RB(1.4, 8, 7, 0.06), M(0x6b4528, 0.6), 0, 4, 0);
    const br = rng(12);
    for (let row = 0; row < 4; row++) { let z = -3.1; while (z < 3.0) { const bw = 0.25 + br() * 0.3, bh = 1.0 + br() * 0.6; add(sh, new THREE.BoxGeometry(1.0, bh, bw), M([0x8d2f2f, 0x2f5d8d, 0xd9a441, 0x3d7a52, 0x6b3d8a, 0xe8e1cf][br() * 6 | 0], 0.7), 0.3, 0.6 + row * 1.9 + bh / 2, z + bw / 2); z += bw + 0.03 } }
    // floor lamp with a warm light
    const lampX = -21, lampZ = -12;
    add(g, new THREE.CylinderGeometry(0.9, 1.0, 0.2, 20), M(0x222222, 0.3, 0.8), lampX, 0.1, lampZ);
    add(g, new THREE.CylinderGeometry(0.08, 0.08, 7, 8), M(0x222222, 0.3, 0.8), lampX, 3.6, lampZ);
    add(g, new THREE.CylinderGeometry(1.0, 1.6, 1.6, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 0.5, side: THREE.DoubleSide, roughness: 0.9 }), lampX, 7.2, lampZ, 0, false);
    const lamp = new THREE.PointLight(0xffc98a, 14, 22, 1.8); lamp.position.set(lampX, 6.6, lampZ); g.add(lamp);
    plant(g, 22, -14, 1.6); plant(g, -22.5, 13.5, 1.8, 0x2c6f66);
    // toys around the floor
    const cols = ['#e0484e', '#3a8de0', '#f2b134', '#33b38a', '#8a5ce0'];
    scatter(g, 9, 21, [-23, 23, -15, 15], 0.8, clear, (x, z, r) => toyBlock(g, x, z, 0.9 + r() * 0.4, r() * 3, cols[r() * 5 | 0], 'ABCTURBO'[r() * 8 | 0]));
    scatter(g, 2, 22, [-20, 20, -12, 12], 1.2, clear, (x, z) => { add(g, new THREE.SphereGeometry(1.0, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0xff6b5a, roughness: 0.35, clearcoat: 0.6 }), x, 1.0, z); blobUnder(g, x, z, 2.4, 2.4, 0.55) });
    scatter(g, 3, 23, [-20, 20, -12, 12], 1.0, clear, (x, z, r) => { const c = add(g, RB(2.0, 0.6, 2.0, 0.28), M([0xe8b13a, 0x5fe0c8, 0xd4566a][r() * 3 | 0], 0.95), x, 0.3, z, r() * 3) });
    if (decor.table) overTrack(decor.table, 3.2, W + 1.6, 2.1, (x, z, ry, w, d, h) => { table(g, x, z, ry, w, d, h, new THREE.MeshPhysicalMaterial({ color: 0x8a5a34, roughness: 0.35, clearcoat: 0.8 }), M(0x5b3a22, 0.5)); const cup = add(g, new THREE.CylinderGeometry(0.3, 0.25, 0.6, 16), M(0xf2f2f2, 0.3), x + 0.8, h + 0.4, z) });
    rig = lightRig({ sunCol: 0xffe2c0, sunI: 2.3, sunDir: [-0.35, 0.8, 0.5], sky: 0xcfe0ff, ground: 0x7a5234, hemiI: 0.45 });
    bg = 0xd9c8b4; look = { exposure: 0.92, envI: 0.3, warm: 0.5 };
  } else if (id === 'kitchen') {
    room(g, 52, 34, 9, new THREE.MeshPhysicalMaterial({ map: tileTex(), roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.1 }), new THREE.MeshStandardMaterial({ map: plaster('#e4ddd0'), roughness: 0.9 }));
    // counters along the back and left walls
    const cab = M(0x2f7f74, 0.55), top = new THREE.MeshPhysicalMaterial({ color: 0x2a2c30, roughness: 0.25, clearcoat: 1 }), handle = M(0xd8dde4, 0.2, 1);
    for (let x = -24; x < 16; x += 3.2) { add(g, RB(3.1, 3.4, 2.8, 0.05), cab, x + 1.6, 1.7, -15.6); add(g, new THREE.BoxGeometry(1.2, 0.12, 0.12), handle, x + 1.6, 3.0, -14.15, 0, false) }
    add(g, RB(40.5, 0.3, 3.1, 0.05), top, -3.85, 3.55, -15.5);
    for (let z = -12; z < 12; z += 3.2) { add(g, RB(2.8, 3.4, 3.1, 0.05), cab, -24.6, 1.7, z + 1.6); add(g, new THREE.BoxGeometry(0.12, 0.12, 1.2), handle, -23.15, 3.0, z + 1.6, 0, false) }
    add(g, RB(3.1, 0.3, 24.5, 0.05), top, -24.5, 3.55, 0.2);
    // upper cabinets, backsplash
    for (let x = -24; x < 16; x += 4.1) add(g, RB(4, 3.2, 1.6, 0.05), M(0xf4f2ee, 0.5), x + 2, 7.4, -16.2);
    add(g, new THREE.PlaneGeometry(40, 2.2), new THREE.MeshStandardMaterial({ map: tileTex(), roughness: 0.2 }), -4, 4.8, -16.98, 0, false);
    // fridge
    add(g, RB(4.4, 8.4, 3.6, 0.25), new THREE.MeshPhysicalMaterial({ color: 0xdfe4e8, roughness: 0.25, metalness: 0.6, clearcoat: 0.6 }), 21.5, 4.2, -15);
    add(g, new THREE.BoxGeometry(0.15, 2.4, 0.15), handle, 19.7, 5, -13.1); blobUnder(g, 21.5, -14.5, 6, 5, 0.6);
    // stove top with pots, a kettle, a fruit bowl, steel tumblers on the counter
    for (const [x, c] of [[-14, 0x9aa1a8], [-10.5, 0xb8402f]]) { add(g, new THREE.CylinderGeometry(1.1, 1.0, 1.1, 24), new THREE.MeshStandardMaterial({ color: c, roughness: 0.25, metalness: c === 0x9aa1a8 ? 1 : 0.1 }), x, 4.25, -15.3); }
    for (let k = 0; k < 4; k++) add(g, new THREE.CylinderGeometry(0.32, 0.26, 0.8, 16), M(0xd5dadf, 0.18, 1), -3 + k * 0.8, 4.1, -15.2);
    windowOn(g, 2, 6.0, -16.95, 0, 6, 3.6, 0xdff0ff);
    // dining table (straddling the track in "Under the Table", otherwise off to the side)
    const tm = new THREE.MeshPhysicalMaterial({ color: 0x9c6a3f, roughness: 0.4, clearcoat: 0.5 }), lm2 = M(0x6b4528, 0.5);
    const dressTable = (t, h, w) => { add(t, new THREE.CylinderGeometry(1.4, 0.9, 0.6, 24), M(0xe8e2d4, 0.4), 0, h + 0.4, 0); for (const [x, z, c] of [[-0.4, 0.1, 0xe0402e], [0.3, -0.3, 0xf2b134], [0.2, 0.4, 0x5aa83c]]) add(t, new THREE.SphereGeometry(0.4, 16, 12), M(c, 0.4), x, h + 0.9, z); add(t, new THREE.CylinderGeometry(0.35, 0.35, 0.1, 18), M(0xd5dadf, 0.15, 1), w * 0.3, h + 0.16, 0.5) };
    if (decor.table) overTrack(decor.table, 4, W + 2.2, 3.1, (x, z, ry, w, d, h) => { const t = table(g, x, z, ry, w, d, h, tm, lm2); dressTable(t, h, w) });
    else scatter(g, 1, 31, [-14, 14, -6, 6], 4.2, clear, (x, z) => { const t = table(g, x, z, 0, 7, 4.4, 3.1, tm, lm2); dressTable(t, 3.1, 7) });
    // chairs and kitchen things on the floor
    scatter(g, 4, 32, [-22, 22, -13, 14], 1.4, clear, (x, z, r) => { const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = r() * 6; g.add(c); add(c, RB(2.0, 0.2, 2.0, 0.06), tm, 0, 1.9, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(c, RB(0.2, 1.9, 0.2, 0.05), lm2, sx * 0.8, 0.95, sz * 0.8); add(c, RB(2.0, 2.0, 0.2, 0.06), tm, 0, 3.0, -0.9) });
    scatter(g, 3, 33, [-22, 22, -13, 14], 0.9, clear, (x, z, r) => { const k = r(); if (k < 0.5) { add(g, new THREE.CylinderGeometry(0.4, 0.4, 1.4, 16), M(0xd5dadf, 0.2, 1), x, 0.7, z) } else { const b = add(g, new THREE.CylinderGeometry(0.9, 0.9, 1.6, 20), M(0xe7c26a, 0.7), x, 0.9, z); b.rotation.z = Math.PI / 2 } });
    // the flour tin, tipped over by the flour patches
    for (const p of tr.patches) if (p.kind === 'flour') { const a = P.at((p.s0 + p.s1) / 2, Math.sign(p.l || 1) * (W / 2 + 1.6)); if (clear(a.x, a.z, 0.8)) { const tin = add(g, new THREE.CylinderGeometry(0.7, 0.7, 1.5, 20), M(0xc93b3b, 0.4, 0.3), a.x, 0.7, a.z); tin.rotation.z = Math.PI / 2; tin.rotation.y = Math.random() * 6 } }
    plant(g, 23, 14, 1.4, 0xe8e2d4);
    rig = lightRig({ sunCol: 0xfff6ea, sunI: 2.5, sunDir: [0.3, 0.85, 0.45], sky: 0xe6f2ff, ground: 0x8aa8a0, hemiI: 0.55 });
    bg = 0xe6e1d6; look = { exposure: 0.9, envI: 0.35, warm: 0.2 };
  } else if (id === 'yard') {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 90), new THREE.MeshStandardMaterial({ map: grassTex(), roughness: 0.95 })); grassTex().repeat.set(26, 20); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
    sky = makeSky(0x3f86d6, 0xcfe6f5, 0xfff2cc, [0.4, 0.75, -0.5], 600);
    // fence
    const fm = M(0xc9a27a, 0.8), r = rng(41);
    for (const [x0, z0, x1, z1] of [[-30, -20, 30, -20], [30, -20, 30, 20], [30, 20, -30, 20], [-30, 20, -30, -20]]) {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / 0.9), ry = Math.atan2(x1 - x0, z1 - z0);
      for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, h = 4.2 + r() * 0.3; add(g, new THREE.BoxGeometry(0.75, h, 0.15), fm, x0 + (x1 - x0) * f, h / 2, z0 + (z1 - z0) * f, ry + Math.PI / 2, k % 2 === 0) }
      for (const y of [1.2, 3.2]) { const rail = add(g, new THREE.BoxGeometry(0.15, 0.3, len), M(0xa98460, 0.8), (x0 + x1) / 2, y, (z0 + z1) / 2, ry, false); rail.translateX(0.15) }
    }
    // the house wall behind
    add(g, new THREE.BoxGeometry(70, 16, 1), new THREE.MeshStandardMaterial({ map: plaster('#efe3cf'), roughness: 0.95 }), 0, 8, -24, 0, false);
    windowOn(g, -12, 8, -23.4, 0, 6, 5, 0xa8c8e0); windowOn(g, 12, 8, -23.4, 0, 6, 5, 0xa8c8e0);
    // trees beyond the fence
    const leaf = [M(0x2f6b2c, 0.85), M(0x3d7d32, 0.85), M(0x24592a, 0.85)];
    const tree = (x, z, s, mango) => {
      add(g, new THREE.CylinderGeometry(0.5 * s, 0.75 * s, 7 * s, 10), M(0x5a3d26, 0.9), x, 3.5 * s, z);
      const tr2 = rng(x * 13 + z | 0);
      for (let k = 0; k < 9; k++) { const m = add(g, new THREE.IcosahedronGeometry((2.2 + tr2() * 1.4) * s, 1), leaf[k % 3], x + (tr2() - 0.5) * 5 * s, (7.5 + tr2() * 3) * s, z + (tr2() - 0.5) * 5 * s); m.rotation.set(tr2() * 3, tr2() * 3, 0) }
      if (mango) for (let k = 0; k < 14; k++) add(g, new THREE.SphereGeometry(0.28 * s, 10, 8), M(k % 3 ? 0xf2b134 : 0x8fbf3a, 0.5), x + (tr2() - 0.5) * 6 * s, (6.3 + tr2() * 2) * s, z + (tr2() - 0.5) * 6 * s).scale.set(0.8, 1.1, 0.8);
      blobUnder(g, x, z, 9 * s, 9 * s, 0.35);
    };
    for (const [x, z, s] of [[-38, -10, 1.3], [-36, 12, 1.1], [38, -6, 1.4], [37, 14, 1.2], [-20, 30, 1.3], [16, 31, 1.5], [0, 34, 1.2]]) tree(x, z, s);
    if (decor.tree) { let best = null; for (const [x, z] of [[6, 4], [4, 2], [8, 6], [0, 0], [-4, 0], [3, -4]]) if (clear(x, z, 1.4)) { best = [x, z]; break } if (best) tree(best[0], best[1], 0.85, true) }
    // flower pots, a bench, a ball, a watering can, stepping stones, extra puddles
    const marigold = [M(0xff9a1f, 0.6), M(0xffc933, 0.6), M(0xe2492f, 0.6)];
    scatter(g, 9, 42, [-27, 27, -18, 18], 1.0, clear, (x, z, rr) => { add(g, new THREE.CylinderGeometry(0.8, 0.55, 1.3, 16), M(0xb5562f, 0.8), x, 0.65, z); for (let k = 0; k < 7; k++) add(g, new THREE.SphereGeometry(0.28, 10, 8), marigold[k % 3], x + (rr() - 0.5) * 1.0, 1.55 + rr() * 0.3, z + (rr() - 0.5) * 1.0); for (let k = 0; k < 6; k++) { const lf = add(g, new THREE.SphereGeometry(0.35, 8, 6), M(0x3a7d2e, 0.7), x + (rr() - 0.5) * 1.1, 1.35, z + (rr() - 0.5) * 1.1); lf.scale.set(1, 0.3, 0.6) } blobUnder(g, x, z, 2.4, 2.4, 0.4) });
    scatter(g, 1, 43, [-24, 24, 12, 18], 2.6, clear, (x, z) => { const b = new THREE.Group(); b.position.set(x, 0, z); g.add(b); for (let k = 0; k < 4; k++) add(b, RB(6, 0.2, 0.5, 0.05), M(0x8a5a34, 0.7), 0, 2.0, -0.8 + k * 0.55); for (const s of [-1, 1]) add(b, RB(0.3, 2.0, 2.2, 0.05), M(0x2b2d30, 0.4, 0.6), s * 2.6, 1.0, 0) });
    scatter(g, 2, 44, [-24, 24, -16, 16], 1.3, clear, (x, z) => { add(g, new THREE.SphereGeometry(1.1, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4, clearcoat: 0.5, map: canvasTex(128, 64, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#222'; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(k * 24 + 8, 18 + (k % 2) * 26, 8, 0, 7); c.fill() } }) }), x, 1.1, z); blobUnder(g, x, z, 2.6, 2.6, 0.5) });
    scatter(g, 1, 45, [-24, 24, -16, 16], 1.4, clear, (x, z) => { add(g, new THREE.CylinderGeometry(0.9, 1.0, 1.8, 20), M(0x2fa58c, 0.35, 0.2), x, 0.9, z); const sp = add(g, new THREE.CylinderGeometry(0.1, 0.16, 2.2, 8), M(0x2fa58c, 0.35, 0.2), x + 1.3, 1.3, z); sp.rotation.z = -1.0; add(g, new THREE.TorusGeometry(0.6, 0.1, 8, 16, Math.PI), M(0x2fa58c, 0.35), x - 0.2, 1.9, z).rotation.z = 0.2 });
    // the garden hose, snaking across the yard (under the ramps in "Hose Hop")
    if (decor.hose) {
      const ramps = (L.ramps || []).map(r => P.at(r.f * P.L + r.len + 0.4));
      const pts = [new THREE.Vector3(-29, 0.25, -6)];
      for (const a of ramps) { pts.push(new THREE.Vector3(a.x - a.tz * 4, 0.25, a.z + a.tx * 4), new THREE.Vector3(a.x, 0.25, a.z), new THREE.Vector3(a.x + a.tz * 4, 0.25, a.z - a.tx * 4)) }
      pts.push(new THREE.Vector3(26, 0.25, 15));
      add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.22, 10), new THREE.MeshPhysicalMaterial({ color: 0x3aa35a, roughness: 0.4, clearcoat: 0.6 }), 0, 0, 0);
    }
    rig = lightRig({ sunCol: 0xfff1d8, sunI: 2.9, sunDir: [0.4, 0.75, -0.5], sky: 0xbfdcff, ground: 0x4f7a35, hemiI: 0.6 });
    bg = 0xcfe6f5; look = { exposure: 0.92, envI: 0.4, warm: 0.3, fog: [0xcfe6f5, 60, 220] };
  } else {
    // rooftop at sunset
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(58, 40), new THREE.MeshStandardMaterial({ map: roofTex(), roughness: 0.85 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; g.add(fl);
    sky = makeSky(0x3a3f7a, 0xffb27a, 0xffc68a, [-0.75, 0.12, -0.65], 350);
    // sun disc low over the city
    const sunD = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xffd9a0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending })); sunD.position.set(-190, 32, -165); sunD.scale.setScalar(60); g.add(sunD);
    // parapet
    const pm = new THREE.MeshStandardMaterial({ map: plaster('#e8d9c4'), roughness: 0.9 });
    for (const [x, z, w, d] of [[0, -20, 58, 0.8], [0, 20, 58, 0.8], [-29, 0, 0.8, 40], [29, 0, 0.8, 40]]) { add(g, new THREE.BoxGeometry(w, 2.6, d), pm, x, 1.3, z); add(g, new THREE.BoxGeometry(w + 0.4, 0.25, d + 0.4), M(0xd8cbb8, 0.8), x, 2.7, z) }
    // water tanks on a stand
    const tankAt = (x, z) => { add(g, new THREE.BoxGeometry(5.5, 1.6, 5.5), M(0xbdb2a2, 0.9), x, 0.8, z); for (const dx of [-1.3, 1.3]) { const t = add(g, new THREE.CylinderGeometry(1.25, 1.25, 3.6, 24), M(0x1d1f22, 0.45), x + dx, 3.4, z); for (let k = 0; k < 4; k++) add(g, new THREE.TorusGeometry(1.27, 0.06, 6, 24), M(0x2a2d31, 0.4), x + dx, 2.0 + k * 0.9, z).rotation.x = Math.PI / 2; add(g, new THREE.CylinderGeometry(0.5, 0.6, 0.3, 16), M(0x2a2d31, 0.5), x + dx, 5.35, z) } };
    tankAt(23.5, -15); if (clear(-23, 15, 3.5)) tankAt(-23, 15);
    if (decor.cup !== 1 && clear(1, 1, 3.4)) tankAt(1, 1);
    // clothes line
    const pole = M(0x6c6f73, 0.4, 0.7); const lx0 = -24, lx1 = -6, lz = -17.5;
    add(g, new THREE.CylinderGeometry(0.1, 0.1, 6, 8), pole, lx0, 3, lz); add(g, new THREE.CylinderGeometry(0.1, 0.1, 6, 8), pole, lx1, 3, lz);
    add(g, new THREE.CylinderGeometry(0.02, 0.02, lx1 - lx0, 4), M(0xdddddd, 0.5), (lx0 + lx1) / 2, 5.8, lz).rotation.z = Math.PI / 2;
    const cloth = []; const cc = [0xe0484e, 0x3a8de0, 0xf2b134, 0x5fe0c8, 0xf4f4f4, 0x8a5ce0];
    for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.6, 4, 4), new THREE.MeshStandardMaterial({ color: cc[k], roughness: 0.9, side: THREE.DoubleSide })); c.position.set(lx0 + 1.6 + k * 2.6, 4.5, lz); c.castShadow = true; g.add(c); cloth.push(c) }
    up.push((dt, t) => cloth.forEach((c, k) => { c.rotation.x = 0.25 + Math.sin(t * 2.2 + k) * 0.18; c.rotation.y = Math.sin(t * 1.3 + k * 0.7) * 0.12 }));
    // city around: blocks of houses with lit windows
    const city = new THREE.Group(); g.add(city); const cr = rng(77);
    const wins = [windowsTex(1), windowsTex(2), windowsTex(3)];
    for (let k = 0; k < 90; k++) {
      const a = cr() * Math.PI * 2, d = 55 + cr() * 140, x = Math.cos(a) * d, z = Math.sin(a) * d, w = 8 + cr() * 14, h = 6 + cr() * 22, dd = 8 + cr() * 12;
      const mat = new THREE.MeshStandardMaterial({ color: [0xd9c2a8, 0xc9b6c8, 0xb8a58e, 0xe3d3bd][k % 4], roughness: 0.9, emissive: 0xffffff, emissiveMap: wins[k % 3], emissiveIntensity: 0.6 });
      mat.emissiveMap = wins[k % 3].clone(); mat.emissiveMap.needsUpdate = true; mat.emissiveMap.wrapS = mat.emissiveMap.wrapT = THREE.RepeatWrapping; mat.emissiveMap.repeat.set(w / 8, h / 16);
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mat); b.position.set(x, h / 2 - 8, z); b.rotation.y = cr(); city.add(b);
    }
    // kites over the roof
    const kites = [];
    for (let k = 0; k < 7; k++) {
      const kg = new THREE.Group(), col = [0xe0484e, 0xf2b134, 0x5fe0c8, 0x8a5ce0, 0x3a8de0, 0xff6fa8, 0xffffff][k];
      const sh2 = new THREE.Shape(); sh2.moveTo(0, 1.2); sh2.lineTo(0.9, 0); sh2.lineTo(0, -1.4); sh2.lineTo(-0.9, 0); sh2.closePath();
      kg.add(new THREE.Mesh(new THREE.ShapeGeometry(sh2), new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, roughness: 0.8, emissive: col, emissiveIntensity: 0.15 })));
      const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 2.2), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); tail.position.y = -2.4; kg.add(tail);
      const a = k / 7 * Math.PI * 2 + 0.4, d = 34 + (k % 3) * 16; kg.position.set(Math.cos(a) * d, 26 + (k % 4) * 6, Math.sin(a) * d - 10); kg.scale.setScalar(1.3 + (k % 2) * 0.6); g.add(kg); kites.push(kg);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 3), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })); g.add(str); kg.userData.str = str; kg.userData.base = kg.position.clone(); kg.userData.anchor = new THREE.Vector3(Math.cos(a) * 90, -10, Math.sin(a) * 90);
    }
    up.push((dt, t) => kites.forEach((k, i) => { const b = k.userData.base; k.position.set(b.x + Math.sin(t * 0.5 + i) * 2, b.y + Math.sin(t * 0.8 + i * 2) * 1.2, b.z + Math.cos(t * 0.4 + i) * 1.5); k.rotation.set(0, Math.atan2(-k.position.x, -k.position.z), Math.sin(t * 1.3 + i) * 0.3); const s = k.userData.str, A = k.userData.anchor, v = new THREE.Vector3().subVectors(k.position, A); s.scale.y = v.length(); s.position.copy(A).addScaledVector(v, 0.5); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()) }));
    // pots, plastic chairs, Nanu's chair
    scatter(g, 6, 51, [-27, 27, -18, 18], 1.0, clear, (x, z) => plant(g, x, z, 1.1));
    scatter(g, 2, 52, [-26, 26, -18, 18], 1.6, clear, (x, z, rr) => { const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = rr() * 6; g.add(c); const pmc = M(0xe9e6df, 0.45); add(c, RB(2.2, 0.2, 2.2, 0.08), pmc, 0, 1.9, 0); add(c, RB(2.2, 2.2, 0.2, 0.1), pmc, 0, 3.0, -1.0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(c, RB(0.18, 1.9, 0.18, 0.05), pmc, sx * 0.9, 0.95, sz * 0.9) });
    if (decor.cup) {
      // the Terrace Cup on a stool next to the start
      const a = P.at(-4, W / 2 + 2.4);
      if (clear(a.x, a.z, 1)) {
        add(g, new THREE.CylinderGeometry(1.0, 1.1, 2.4, 20), M(0x2f7f74, 0.4), a.x, 1.2, a.z);
        const gold = new THREE.MeshStandardMaterial({ color: 0xffcf5a, metalness: 1, roughness: 0.2 });
        add(g, new THREE.CylinderGeometry(0.4, 0.55, 0.4, 20), gold, a.x, 2.6, a.z); add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.7, 10), gold, a.x, 3.1, a.z);
        add(g, new THREE.CylinderGeometry(0.8, 0.3, 1.1, 24, 1, true), gold, a.x, 3.95, a.z);
        for (const s of [-1, 1]) add(g, new THREE.TorusGeometry(0.35, 0.07, 8, 16, Math.PI), gold, a.x + s * 0.8, 4.0, a.z).rotation.z = s * Math.PI / 2;
      }
    }
    rig = lightRig({ sunCol: 0xffb07a, sunI: 2.6, sunDir: [-0.75, 0.32, -0.6], sky: 0x9a8cd8, ground: 0xb5745a, hemiI: 0.6 });
    bg = 0xffb27a; look = { exposure: 0.95, envI: 0.35, warm: 0.7, fog: [0xd9a08a, 70, 320] };
  }
  g.add(rig.hemi); g.add(rig.sun); g.add(rig.sun.target);
  if (sky) g.add(sky);
  return {
    group: g, rig, sky, bg, look,
    update(dt, t) { for (const f of up) f(dt, t) },
    dispose() { g.traverse(o => { if (o.geometry) o.geometry.dispose() }) },
  };
}
