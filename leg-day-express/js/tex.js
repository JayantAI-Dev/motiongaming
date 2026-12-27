// Canvas-painted textures: road, pavement, building fronts, shop signs, stripes, banners, the bus.
// Everything is drawn in code so the game needs no image downloads.
import * as THREE from 'three';
import FastNoiseLite from '../vendor/FastNoiseLite.min.js?v=49'; // Auburn/FastNoiseLite (MIT): natural, non-repeating wear on the road

export let ANISO = 4;
export const setAniso = a => { ANISO = a };

let seed = 1234567;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 };
export const pick = a => a[Math.floor(rnd() * a.length)];

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }
function tex(c, rep = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function speckle(g, w, h, n, cols, size = 2) {
  for (let i = 0; i < n; i++) { g.fillStyle = pick(cols); g.globalAlpha = 0.05 + rnd() * 0.12; g.fillRect(rnd() * w, rnd() * h, size * rnd() + 0.6, size * rnd() + 0.6) }
  g.globalAlpha = 1;
}
const shade = (hex, f) => {
  const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString();
};

// Road for one 30 m segment: u spans x -4.5..4.5, v spans the 30 m length.
// FastNoise Lite fractal noise, drawn at quarter size and scaled up (cheap on phones); tiles along v (the road's length)
function noiseWear(g, W, H, seedN, freq, dark, light) {
  const n = new FastNoiseLite(seedN); n.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2); n.SetFractalType(FastNoiseLite.FractalType.FBm); n.SetFractalOctaves(4);
  const w = W >> 2, h = H >> 2, [c, q] = cv(w, h), im = q.createImageData(w, h), R = h / (2 * Math.PI);
  for (let y = 0; y < h; y++) { const a = y / h * Math.PI * 2, cy = Math.cos(a) * R, cz = Math.sin(a) * R;
    for (let x = 0; x < w; x++) { const v = n.GetNoise(x * freq, cy * freq, cz * freq), i = (y * w + x) * 4;
      if (v < 0) { im.data[i] = dark[0]; im.data[i + 1] = dark[1]; im.data[i + 2] = dark[2]; im.data[i + 3] = Math.min(255, -v * dark[3]) }
      else { im.data[i] = light[0]; im.data[i + 1] = light[1]; im.data[i + 2] = light[2]; im.data[i + 3] = Math.min(255, v * light[3]) } } }
  q.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, W, H);
}
export function road() {
  // v49: 512x1024 asphalt (about 1.8 cm per pixel across): grain, tyre polish, tar seams, cracks, patches, a manhole
  const W = 512, Hh = 1024; const [c, g] = cv(W, Hh);
  g.fillStyle = '#47484d'; g.fillRect(0, 0, W, Hh);
  speckle(g, W, Hh, 42000, ['#2a2b2f', '#6e6f74', '#3a3b3f', '#5a5b60', '#7c7a74'], 2.4);
  speckle(g, W, Hh, 6000, ['#8d8a82', '#1e1f22'], 1.2);
  const X = x => (x + 4.5) / 9 * W, V = m => m / 30 * Hh;
  // natural tonal variation (FastNoise Lite): darker oily stretches and lighter dusty ones
  noiseWear(g, W, Hh, 1337 + Math.floor(rnd() * 999), 2.2, [22, 22, 26, 110], [140, 136, 128, 70]);
  noiseWear(g, W, Hh, 77 + Math.floor(rnd() * 999), 9, [18, 18, 22, 60], [150, 148, 140, 40]);
  for (let k = 0; k < 10; k++) { const x = rnd() * W, y = rnd() * Hh, r = 30 + rnd() * 90; const gr = g.createRadialGradient(x, y, 0, x, y, r); const dk = rnd() < 0.6; gr.addColorStop(0, dk ? 'rgba(25,25,30,.16)' : 'rgba(120,118,112,.10)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r) }
  // tyre polish (darker, smoother) and a dark oily strip in the middle of each lane
  for (const lx of [-2.4, 0, 2.4]) {
    for (const o of [-0.65, 0.65]) { const x = X(lx + o); const gr = g.createLinearGradient(x - 16, 0, x + 16, 0); gr.addColorStop(0, 'rgba(20,20,24,0)'); gr.addColorStop(0.5, 'rgba(20,20,24,.2)'); gr.addColorStop(1, 'rgba(20,20,24,0)'); g.fillStyle = gr; g.fillRect(x - 16, 0, 32, Hh) }
    const x = X(lx); const gr = g.createLinearGradient(x - 14, 0, x + 14, 0); gr.addColorStop(0, 'rgba(10,10,12,0)'); gr.addColorStop(0.5, 'rgba(10,10,12,.14)'); gr.addColorStop(1, 'rgba(10,10,12,0)'); g.fillStyle = gr; g.fillRect(x - 14, 0, 28, Hh);
    for (let k = 0; k < 4; k++) { const y = rnd() * Hh; g.fillStyle = 'rgba(12,12,14,.18)'; g.beginPath(); g.ellipse(x + (rnd() - 0.5) * 10, y, 6 + rnd() * 10, 10 + rnd() * 26, 0, 0, 7); g.fill() }
  }
  // repair patches with a tar outline
  for (let k = 0; k < 4; k++) { const w = 40 + rnd() * 70, h = 40 + rnd() * 120, x = rnd() * (W - w), y = rnd() * (Hh - h); g.fillStyle = rnd() < 0.5 ? 'rgba(28,28,32,.45)' : 'rgba(105,104,102,.25)'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(15,15,18,.55)'; g.lineWidth = 2.5; g.strokeRect(x, y, w, h) }
  // hairline cracks
  g.strokeStyle = 'rgba(22,22,26,.28)'; g.lineWidth = 1;
  for (let k = 0; k < 9; k++) { let x = rnd() * W, y = rnd() * Hh; g.beginPath(); g.moveTo(x, y); for (let s2 = 0; s2 < 8; s2++) { x += (rnd() - 0.5) * 26; y += 6 + rnd() * 16; g.lineTo(x, y) } g.stroke() }
  // a manhole cover in the left lane
  { const x = X(-2.4 + 0.9), y = V(18), r = 18; g.fillStyle = '#2c2c30'; g.beginPath(); g.arc(x, y, r + 3, 0, 7); g.fill(); g.fillStyle = '#55545a'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#3a393e'; g.lineWidth = 2; for (let a = -r; a < r; a += 5) { const hw = Math.sqrt(r * r - a * a); g.beginPath(); g.moveTo(x - hw, y + a); g.lineTo(x + hw, y + a); g.stroke() } }
  // paint: worn, slightly rough edges
  const paint = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(70,70,74,.5)'; for (let k = 0; k < w * h / 18; k++) g.fillRect(x + rnd() * w, y + rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2) };
  for (const lx of [-1.2, 1.2]) for (let m = 0; m < 30; m += 6) paint(X(lx) - 5, V(m), 10, V(3), '#e9e6dc');
  for (const lx of [-3.75, 3.75]) paint(X(lx) - 5, 0, 10, Hh, '#e6c24a');
  speckle(g, W, Hh, 3000, ['#222', '#555'], 1.5);
  return tex(c);
}

export function pavement(tint = '#b9aa98') {
  // v49: 512 px, 30 cm chequered footpath tiles with dark grout, chips, stains and grime
  const N = 512; const [c, g] = cv(N, N);
  g.fillStyle = shade(tint, 0.45); g.fillRect(0, 0, N, N);
  const n = 8, t = N / n, alt = shade(tint, 0.78);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const base = (x + y) % 2 ? tint : alt;
    const gr = g.createLinearGradient(x * t, y * t, x * t + t, y * t + t); gr.addColorStop(0, shade(base, 1.04 + rnd() * 0.06)); gr.addColorStop(1, shade(base, 0.88 + rnd() * 0.06));
    g.fillStyle = gr; g.fillRect(x * t + 2.5, y * t + 2.5, t - 5, t - 5);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x * t + 2.5, y * t + 2.5, t - 5, 2);
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x * t + 2.5, y * t + t - 4.5, t - 5, 2);
    // little raised dots on the darker tiles (common footpath tile)
    if ((x + y) % 2 === 0) { g.fillStyle = 'rgba(0,0,0,.10)'; for (let a = 0; a < 3; a++) for (let b2 = 0; b2 < 3; b2++) { g.beginPath(); g.arc(x * t + t * (0.25 + a * 0.25), y * t + t * (0.25 + b2 * 0.25), 3, 0, 7); g.fill() } }
    if (rnd() < 0.08) { g.fillStyle = shade(tint, 0.5); g.beginPath(); g.moveTo(x * t + rnd() * t, y * t); g.lineTo(x * t + t, y * t + rnd() * t); g.lineTo(x * t + t * 0.7, y * t + t * 0.3); g.fill() }
  }
  speckle(g, N, N, 9000, ['#5d554c', '#d9cdbd', '#3e3832'], 2.2);
  for (let k = 0; k < 7; k++) { const x = rnd() * N, y = rnd() * N, r = 20 + rnd() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(50,40,30,.18)'); gr.addColorStop(1, 'rgba(50,40,30,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r) }
  return tex(c);
}

export function grass() {
  const [c, g] = cv(256, 256);
  g.fillStyle = '#5f8f3c'; g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 9000, ['#4a7a2c', '#78a94a', '#3f6a26', '#8fbf57'], 3);
  return tex(c);
}

export function curb() {
  const [c, g] = cv(128, 16);
  for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#1d1d1f' : '#e8c64b'; g.fillRect(i * 32, 0, 32, 16) }
  speckle(g, 128, 16, 300, ['#000', '#777'], 1.5);
  return tex(c);
}

export function stripes(a = '#f2c230', b = '#1c1c1e', n = 6, diag = true) {
  const [c, g] = cv(128, 32);
  g.fillStyle = a; g.fillRect(0, 0, 128, 32);
  g.fillStyle = b;
  const w = 128 / n;
  for (let i = -1; i < n + 1; i += 1) {
    if (i % 2) continue;
    g.beginPath(); const x = i * w;
    if (diag) { g.moveTo(x, 32); g.lineTo(x + w, 32); g.lineTo(x + w + 16, 0); g.lineTo(x + 16, 0) } else { g.rect(x, 0, w, 32) }
    g.fill();
  }
  speckle(g, 128, 32, 200, ['#000', '#fff'], 1.5);
  return tex(c, false);
}

// Building front, one tile = one 3 m bay by one 3 m floor.
const WALLS = ['#e9b8a8', '#a8d8c9', '#f1d58a', '#9fc4e6', '#e7a96b', '#d6c8ef', '#f0ece2', '#c7dba0', '#f2b6c6', '#b8e0e8'];
const FRAMES = ['#2f6b5f', '#3a5f9c', '#7b3b2c', '#efefe6', '#2e2e33', '#b3542f'];
export function facade(i) {
  // v49: drawn at 512 px (twice as sharp), plaster texture and stains on top of the 256-unit layout
  const [c, g] = cv(512, 512); g.scale(2, 2);
  const wall = WALLS[i % WALLS.length];
  g.fillStyle = wall; g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 9000, [shade(wall, .9), shade(wall, 1.06)], 1.2);
  for (let k = 0; k < 10; k++) { const x = rnd() * 256, y = rnd() * 256, r = 14 + rnd() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() < 0.5 ? 'rgba(90,70,50,.10)' : 'rgba(255,255,255,.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r) }
  g.strokeStyle = 'rgba(60,45,35,.25)'; g.lineWidth = 0.7; for (let k = 0; k < 3; k++) { let x = rnd() * 256, y = rnd() * 256; g.beginPath(); g.moveTo(x, y); for (let s2 = 0; s2 < 5; s2++) { x += (rnd() - 0.5) * 14; y += 4 + rnd() * 8; g.lineTo(x, y) } g.stroke() }
  // weathering: rain streaks and grime near the bottom
  speckle(g, 256, 256, 3000, [shade(wall, .82), shade(wall, 1.08), '#8a8070'], 2.5);
  for (let k = 0; k < 6; k++) { const x = rnd() * 256; const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(60,50,40,0)'); gr.addColorStop(1, 'rgba(60,50,40,.18)'); g.fillStyle = gr; g.fillRect(x, 120 + rnd() * 60, 3 + rnd() * 6, 140) }
  const fr = FRAMES[(i * 3 + 1) % FRAMES.length];
  const style = i % 3;
  // floor slab line
  g.fillStyle = shade(wall, .78); g.fillRect(0, 244, 256, 12);
  g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 242, 256, 2);
  if (style === 0) {
    // window with grill and sunshade
    g.fillStyle = '#26323b'; g.fillRect(64, 70, 128, 120);
    const gl = g.createLinearGradient(64, 70, 192, 190); gl.addColorStop(0, '#8fb3c9'); gl.addColorStop(.5, '#3d5566'); gl.addColorStop(1, '#2b3a46');
    g.fillStyle = gl; g.fillRect(70, 76, 116, 108);
    g.strokeStyle = fr; g.lineWidth = 8; g.strokeRect(64, 70, 128, 120);
    g.lineWidth = 3; for (let x = 84; x < 190; x += 18) { g.beginPath(); g.moveTo(x, 74); g.lineTo(x, 188); g.stroke() }
    g.fillStyle = shade(wall, .7); g.fillRect(52, 52, 152, 16);
    g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(56, 68, 144, 8);
  } else if (style === 1) {
    // two tall shuttered windows
    for (const x of [44, 146]) {
      g.fillStyle = fr; g.fillRect(x, 60, 66, 140);
      g.fillStyle = shade(fr, .75); for (let y = 66; y < 196; y += 9) g.fillRect(x + 5, y, 56, 5);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, 200, 66, 6);
    }
  } else {
    // balcony with railing and clothes line
    g.fillStyle = '#3b3430'; g.fillRect(40, 50, 176, 150);
    g.fillStyle = '#5a4c42'; g.fillRect(48, 58, 160, 140);
    g.fillStyle = '#2b2520'; g.fillRect(90, 70, 70, 128);
    g.fillStyle = shade(wall, .85); g.fillRect(30, 160, 196, 10);
    g.strokeStyle = '#2c2c2c'; g.lineWidth = 3;
    for (let x = 36; x < 226; x += 12) { g.beginPath(); g.moveTo(x, 170); g.lineTo(x, 236); g.stroke() }
    g.fillRect(30, 232, 196, 6);
    g.beginPath(); g.moveTo(40, 96); g.lineTo(216, 96); g.stroke();
    for (let k = 0; k < 4; k++) { g.fillStyle = pick(['#d83f5a', '#3f7fd8', '#f0d040', '#45b36b', '#fff']); g.fillRect(52 + k * 40, 96, 22, 30 + rnd() * 18) }
  }
  // the occasional AC unit
  if (i % 4 === 1) { g.fillStyle = '#e8e8e2'; g.fillRect(196, 176, 46, 34); g.fillStyle = '#aaa'; for (let y = 182; y < 206; y += 5) g.fillRect(200, y, 38, 2) }
  return tex(c);
}

// Ground-floor shop front: 4 m wide tile, shutter half open with goods inside.
const GOODS = [['#e5443a', '#f2a93b', '#f4d35e', '#6ab04c'], ['#d6e4f0', '#eaeaea', '#4a90d9', '#9b59b6'], ['#ffcf6e', '#ff8f6e', '#f4f1de', '#c97b4a'], ['#2e86de', '#ee5253', '#10ac84', '#feca57']];
export function shop(i) {
  const [c, g] = cv(256, 192);
  g.fillStyle = '#3a3330'; g.fillRect(0, 0, 256, 192);
  // interior glow
  const gr = g.createLinearGradient(0, 40, 0, 192); gr.addColorStop(0, '#6b5a48'); gr.addColorStop(1, '#2d241d');
  g.fillStyle = gr; g.fillRect(12, 40, 232, 152);
  // shelves of goods
  const cols = GOODS[i % GOODS.length];
  for (let s = 0; s < 4; s++) {
    const y = 64 + s * 30;
    g.fillStyle = '#4b3b2e'; g.fillRect(16, y + 22, 224, 4);
    for (let x = 20; x < 236;) { const w = 8 + rnd() * 16; g.fillStyle = pick(cols); g.fillRect(x, y + 22 - (10 + rnd() * 12), w - 2, 22); x += w }
  }
  // counter
  g.fillStyle = '#7a5b3e'; g.fillRect(12, 160, 232, 32); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(12, 160, 232, 4);
  // half-raised rolling shutter
  g.fillStyle = '#8b9096'; g.fillRect(8, 0, 240, 52);
  g.fillStyle = '#6d7278'; for (let y = 3; y < 52; y += 6) g.fillRect(8, y, 240, 2);
  g.fillStyle = '#2b2b2b'; g.fillRect(0, 0, 10, 192); g.fillRect(246, 0, 10, 192);
  return tex(c, false);
}

const SIGNS = [
  ['CHAI CORNER', '#c0392b', '#fff6d5'], ['MEDICAL', '#1e8449', '#ffffff'], ['KIRANA STORE', '#f4d03f', '#7b241c'],
  ['SWEETS', '#ff6f91', '#ffffff'], ['TAILOR', '#2e4057', '#f6d55c'], ['JUICE CENTRE', '#27ae60', '#fffbe6'],
  ['MOBILE REPAIR', '#2471a3', '#ffffff'], ['HARDWARE', '#5d6d7e', '#f9e79f'], ['VADA PAV', '#d35400', '#fff'],
  ['FRUITS', '#8e44ad', '#fff'], ['XEROX', '#17202a', '#58d68d'], ['SPORTS SHOP', '#0e6655', '#fdfefe'],
  ['DOSA HOUSE', '#b03a2e', '#fcf3cf'], ['PHOTO STUDIO', '#1b2631', '#f5b041'], ['FLOWERS', '#c2185b', '#fff'],
];
export const SIGN_N = SIGNS.length;
export function sign(i) {
  const [txt, bg, fg] = SIGNS[i % SIGNS.length];
  const [c, g] = cv(512, 96);
  g.fillStyle = bg; g.fillRect(0, 0, 512, 96);
  const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.2)');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 96);
  g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(8, 8, 496, 80);
  g.fillStyle = fg; g.font = '800 52px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = 52; while (g.measureText(txt).width > 450 && s > 20) { s -= 2; g.font = `800 ${s}px system-ui, sans-serif` }
  g.fillText(txt, 256, 50);
  speckle(g, 512, 96, 600, ['#000', '#fff'], 2);
  return tex(c, false);
}

export function awning(i) {
  const cols = [['#d63031', '#f5f6fa'], ['#0984e3', '#f5f6fa'], ['#00b894', '#ffeaa7'], ['#e17055', '#ffeaa7'], ['#6c5ce7', '#dfe6e9'], ['#fdcb6e', '#d63031']][i % 6];
  const [c, g] = cv(128, 64);
  for (let k = 0; k < 8; k++) { g.fillStyle = cols[k % 2]; g.fillRect(k * 16, 0, 16, 64) }
  const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,.15)'); gr.addColorStop(1, 'rgba(0,0,0,.25)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 64);
  // scalloped edge
  g.fillStyle = 'rgba(0,0,0,0)';
  return tex(c, false);
}

const BANNERS = [['KEEP MOVING!', '#1b998b', '#fffbea'], ['MORNING RUN 11 KM', '#3d348b', '#f7b801'], ['DIWALI SALE', '#c1121f', '#fdf0d5'], ['YOGA CAMP', '#2a9d8f', '#ffffff'], ['GANPATI UTSAV', '#e76f51', '#fff3b0'], ['MONSOON MELA', '#264653', '#7cf0a8']];
export function banner(i) {
  const [txt, bg, fg] = BANNERS[i % BANNERS.length];
  const [c, g] = cv(512, 160);
  g.fillStyle = bg; g.fillRect(0, 0, 512, 160);
  g.fillStyle = fg; g.globalAlpha = .9;
  for (let k = 0; k < 16; k++) { g.beginPath(); g.arc(16 + k * 32, 0, 12, 0, Math.PI); g.fill(); g.beginPath(); g.arc(16 + k * 32, 160, 12, Math.PI, 0); g.fill() }
  g.globalAlpha = 1;
  g.font = '900 64px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = 64; while (g.measureText(txt).width > 470 && s > 24) { s -= 2; g.font = `900 ${s}px system-ui, sans-serif` }
  g.fillText(txt, 256, 82);
  return tex(c, false);
}

// Side of the red city bus (No. 11), 12 m long, 4.2 m tall.
export function busSide() {
  const [c, g] = cv(512, 192);
  const gr = g.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, '#d8312b'); gr.addColorStop(1, '#a51e1a');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 192);
  g.fillStyle = '#f3efe6'; g.fillRect(0, 88, 512, 10); g.fillRect(0, 172, 512, 6);
  // two decks of windows
  for (const [y, h] of [[18, 56], [104, 52]]) for (let x = 16; x < 496; x += 60) {
    const w = g.createLinearGradient(0, y, 0, y + h); w.addColorStop(0, '#9cc3d5'); w.addColorStop(1, '#30414d');
    g.fillStyle = '#222'; g.fillRect(x - 2, y - 2, 52, h + 4); g.fillStyle = w; g.fillRect(x, y, 48, h);
  }
  // door
  g.fillStyle = '#2a2a2a'; g.fillRect(420, 100, 44, 80);
  g.fillStyle = '#ffd34d'; g.font = '900 30px system-ui'; g.textAlign = 'center'; g.fillText('11', 380, 192 - 28);
  return tex(c, false);
}
export function busFront() {
  const [c, g] = cv(256, 256);
  g.fillStyle = '#c4261f'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#111'; g.fillRect(16, 10, 224, 38);
  g.fillStyle = '#ffb300'; g.font = '900 30px ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('11  STATION', 128, 30);
  const w = g.createLinearGradient(0, 56, 0, 120); w.addColorStop(0, '#a9cfe0'); w.addColorStop(1, '#2b3c47');
  g.fillStyle = w; g.fillRect(16, 58, 224, 62); g.fillRect(16, 138, 224, 60);
  g.fillStyle = '#f3efe6'; g.fillRect(0, 124, 256, 8);
  g.fillStyle = '#fff7c2'; g.beginPath(); g.arc(40, 226, 12, 0, 7); g.arc(216, 226, 12, 0, 7); g.fill();
  return tex(c, false);
}

export function soft(colA = 'rgba(255,255,255,1)') {
  const [c, g] = cv(64, 64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, colA); gr.addColorStop(1, colA.replace(/[\d.]+\)$/, '0)'));
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return tex(c, false);
}

export function leaves(col = '#4f8f35') {
  const [c, g] = cv(128, 128);
  g.fillStyle = col; g.fillRect(0, 0, 128, 128);
  speckle(g, 128, 128, 2600, [shade(col, .6), shade(col, 1.3), shade(col, .8), '#c9e27a'], 5);
  return tex(c);
}

export function sea() {
  const [c, g] = cv(256, 256);
  g.fillStyle = '#2f7f9a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.strokeStyle = pick(['rgba(255,255,255,.18)', 'rgba(20,60,80,.25)', 'rgba(140,210,220,.2)']); g.lineWidth = 1 + rnd() * 2; const x = rnd() * 256, y = rnd() * 256, w = 6 + rnd() * 18; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 2, x + w, y); g.stroke() }
  return tex(c);
}

// Night: only the windows of a facade glow (same layout as facade(i)), warm room light.
export function facadeGlow(i) {
  const [c, g] = cv(128, 128); g.scale(0.5, 0.5);
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  const lit = (x, y, w, h) => { const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, '#ffd59a'); gr.addColorStop(1, '#e89a52'); g.fillStyle = gr; g.fillRect(x, y, w, h) };
  const style = i % 3;
  if (style === 0) lit(70, 76, 116, 108);
  else if (style === 1) { for (const x of [44, 146]) { g.fillStyle = '#c98a4a'; for (let y = 66; y < 196; y += 9) g.fillRect(x + 5, y + 5, 56, 3) } }
  else lit(90, 70, 70, 128);
  return tex(c, true);
}

// v49: the inside of a ground-floor shop, seen through its open front (sits at the back of a recess).
// 6 kinds, each with its own goods; a tube light along the top lights it, so it reads day and night.
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() };
const SHOPK = [
  { wall: '#e8dcc4', shelf: '#7a5434', kind: 'jars' },     // sweets / kirana jars
  { wall: '#dfe9ef', shelf: '#c9ced4', kind: 'boxes' },    // medical
  { wall: '#d9c9a6', shelf: '#6b4a2c', kind: 'sacks' },    // grains / kirana
  { wall: '#efe0cf', shelf: '#5a3a26', kind: 'cloth' },    // tailor / sarees
  { wall: '#e4efd8', shelf: '#8a6239', kind: 'fruit' },    // fruit / juice
  { wall: '#dde3f0', shelf: '#3a3f48', kind: 'phones' },   // mobile / electronics
];
export const SHOP_N = SHOPK.length;
export function shopInt(i) {
  const K = SHOPK[i % SHOPK.length], W = 768, H = 512;
  const [c, g] = cv(W, H);
  // back wall, brighter near the light
  let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, shade(K.wall, 1.05)); gr.addColorStop(0.55, K.wall); gr.addColorStop(1, shade(K.wall, 0.62));
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  speckle(g, W, H, 2500, [shade(K.wall, .85), shade(K.wall, 1.1)], 3);
  const shelfY = [118, 212, 306];
  const top = 40;
  // goods on three shelves
  const goods = (x, y, w, h) => {
    const k = K.kind;
    if (k === 'jars') {
      const col = pick(['#f2a93b', '#e5443a', '#f4d35e', '#ffcf6e', '#c97b4a', '#f7e7b4', '#6ab04c', '#ff8fa3']);
      g.fillStyle = 'rgba(210,230,235,.55)'; rr(g, x, y + h * 0.18, w, h * 0.82, 6); g.fill();
      g.fillStyle = col; rr(g, x + 3, y + h * 0.4, w - 6, h * 0.58, 4); g.fill();
      g.fillStyle = 'rgba(0,0,0,.18)'; for (let k2 = 0; k2 < 5; k2++) { g.beginPath(); g.arc(x + 6 + rnd() * (w - 12), y + h * 0.5 + rnd() * h * 0.4, 2 + rnd() * 2, 0, 7); g.fill() }
      g.fillStyle = pick(['#c0392b', '#2e86de', '#e1b12c', '#27ae60']); g.fillRect(x + 2, y + h * 0.1, w - 4, h * 0.12);
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + 4, y + h * 0.25, 3, h * 0.6);
    } else if (k === 'boxes') {
      const col = pick(['#ffffff', '#f3f6f9', '#4a90d9', '#e74c3c', '#2ecc71', '#f1c40f', '#9b59b6', '#ecf0f1']);
      g.fillStyle = col; g.fillRect(x, y + h * (0.1 + rnd() * 0.3), w, h);
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x + w * 0.75, y, w * 0.25, h);
      g.fillStyle = pick(['#c0392b', '#2471a3', '#1e8449', '#7d3c98']); g.fillRect(x + 2, y + h * 0.55, w - 4, 4);
    } else if (k === 'sacks') {
      const col = pick(['#e9d8a6', '#f4e3b2', '#d4a373', '#fefae0', '#b5835a', '#e76f51', '#f4a261']);
      g.fillStyle = shade('#d8c39a', 0.9); rr(g, x - 2, y + h * 0.2, w + 4, h * 0.8, 10); g.fill();
      g.fillStyle = col; g.beginPath(); g.ellipse(x + w / 2, y + h * 0.28, w / 2 - 2, h * 0.14, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(80,60,40,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + w * 0.3, y + h * 0.45); g.lineTo(x + w * 0.35, y + h); g.moveTo(x + w * 0.7, y + h * 0.5); g.lineTo(x + w * 0.65, y + h); g.stroke();
    } else if (k === 'cloth') {
      const col = pick(['#c2185b', '#1565c0', '#2e7d32', '#f9a825', '#6a1b9a', '#d84315', '#00838f', '#ad1457', '#ef6c00']);
      gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, shade(col, .65)); gr.addColorStop(0.4, shade(col, 1.15)); gr.addColorStop(1, shade(col, .7));
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.fillStyle = pick(['#ffd54f', '#ffffff', '#ffe082']); g.fillRect(x, y + h * 0.15, w, 3); g.fillRect(x, y + h * 0.8, w, 3);
    } else if (k === 'fruit') {
      g.fillStyle = '#a97c50'; g.fillRect(x, y + h * 0.45, w, h * 0.55); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + h * 0.7, w, 3);
      const col = pick(['#e53935', '#fb8c00', '#fdd835', '#7cb342', '#8e24aa', '#ffb300']);
      for (let k2 = 0; k2 < 9; k2++) { const r = w * 0.13 + rnd() * 3; const fx = x + r + rnd() * (w - 2 * r), fy = y + h * 0.45 - rnd() * h * 0.25; g.fillStyle = shade(col, 0.8 + rnd() * 0.35); g.beginPath(); g.arc(fx, fy, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(fx - r * 0.35, fy - r * 0.35, r * 0.3, 0, 7); g.fill() }
    } else {
      g.fillStyle = '#1c1f26'; rr(g, x + 2, y + h * 0.15, w - 4, h * 0.85, 5); g.fill();
      gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, pick(['#4fc3f7', '#81c784', '#ba68c8', '#ffb74d'])); gr.addColorStop(1, '#263238');
      g.fillStyle = gr; rr(g, x + 5, y + h * 0.2, w - 10, h * 0.72, 3); g.fill();
      g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x + 6, y + h * 0.22, 3, h * 0.5);
    }
  };
  // wall posters/boards above the top shelf (no text), a clock or a calendar
  g.fillStyle = shade(K.wall, 0.8); g.fillRect(W * 0.12, top + 8, 90, 50); g.fillStyle = pick(['#e74c3c', '#3498db', '#f39c12']); g.fillRect(W * 0.12 + 6, top + 14, 78, 22);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(W * 0.8, top + 34, 20, 0, 7); g.fill(); g.strokeStyle = '#333'; g.lineWidth = 3; g.stroke(); g.beginPath(); g.moveTo(W * 0.8, top + 34); g.lineTo(W * 0.8, top + 20); g.moveTo(W * 0.8, top + 34); g.lineTo(W * 0.8 + 10, top + 38); g.stroke();
  // marigold garland across the top (very Indian shop)
  for (let x = 20; x < W - 20; x += 13) { const yy = top - 6 + Math.sin((x / (W - 40)) * Math.PI * 3) ** 2 * 18; g.fillStyle = (x / 13) % 2 < 1 ? '#ff9f1c' : '#ffbf00'; g.beginPath(); g.arc(x, yy, 7, 0, 7); g.fill() }
  for (const sy of shelfY) {
    const sh = 74;
    for (let x = 26; x < W - 34;) { const w = K.kind === 'fruit' ? 56 + rnd() * 20 : K.kind === 'cloth' ? 22 + rnd() * 16 : 26 + rnd() * 22; if (x + w > W - 30) break; goods(x, sy - sh + 6 + (K.kind === 'boxes' ? 0 : rnd() * 8), w - 3, sh - 8 - (K.kind === 'boxes' ? rnd() * 20 : 0)); x += w + 2 }
    // shelf plank with a lit top edge and a shadow under
    g.fillStyle = K.shelf; g.fillRect(14, sy, W - 28, 12);
    g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(14, sy, W - 28, 3);
    gr = g.createLinearGradient(0, sy + 12, 0, sy + 34); gr.addColorStop(0, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(14, sy + 12, W - 28, 22);
  }
  // shopkeeper's counter: glass top case of goods for sweets/medical/phones, wood for the rest
  const cy = 360;
  g.fillStyle = shade(K.shelf, 1.1); g.fillRect(0, cy, W, H - cy);
  gr = g.createLinearGradient(0, cy, 0, H); gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = gr; g.fillRect(0, cy, W, H - cy);
  if (K.kind === 'jars' || K.kind === 'boxes' || K.kind === 'phones') {
    g.fillStyle = 'rgba(30,40,48,.85)'; g.fillRect(30, cy + 18, W - 60, 74);
    for (let x = 40; x < W - 60; x += 46) { g.fillStyle = K.kind === 'jars' ? pick(['#f5c16c', '#f7e7b4', '#e8a87c', '#fff3c4', '#ff9eb5']) : pick(['#90caf9', '#e0e0e0', '#ffcc80']); for (let k2 = 0; k2 < 3; k2++) { rr(g, x + k2 * 13, cy + 48 - (k2 % 2) * 6, 12, 10, 3); g.fill() } }
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(30, cy + 18, W - 60, 4); g.fillRect(30, cy + 18, 4, 74);
  }
  g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, cy, W, 4);
  // tube light glow at the top
  gr = g.createRadialGradient(W / 2, 6, 10, W / 2, 6, W * 0.55); gr.addColorStop(0, 'rgba(255,250,235,.55)'); gr.addColorStop(1, 'rgba(255,250,235,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H * 0.7);
  g.fillStyle = '#fffdf4'; rr(g, W * 0.3, 8, W * 0.4, 9, 4); g.fill();
  // darker edges: the side walls shade the corners
  gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(0,0,0,.35)'); gr.addColorStop(0.1, 'rgba(0,0,0,0)'); gr.addColorStop(0.9, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  return tex(c, false);
}
// side walls / ceiling of a shop recess: painted plaster, darker toward the back
export function shopSide() {
  const [c, g] = cv(128, 128);
  const gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, '#b8ab94'); gr.addColorStop(1, '#6b5f50');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); speckle(g, 128, 128, 600, ['#5a5045', '#d0c4ad'], 2);
  return tex(c, false);
}
// a rolled-up shutter housing: ribbed grey metal with rust
export function shutter() {
  const [c, g] = cv(64, 64);
  g.fillStyle = '#8b9096'; g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) { g.fillStyle = '#6d7278'; g.fillRect(0, y, 64, 2); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, y + 2, 64, 1) }
  speckle(g, 64, 64, 120, ['#7a4a2a', '#5a5f66'], 3);
  return tex(c);
}
// zebra crossing: worn white bars on transparent, 7.4 m x 3.2 m
export function zebra() {
  const [c, g] = cv(512, 224);
  for (let i = 0; i < 12; i++) { const x = 8 + i * 42; g.fillStyle = '#ecebe4'; g.fillRect(x, 6, 26, 212);
    g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 90; k++) { g.globalAlpha = 0.5 + rnd() * 0.5; g.fillRect(x + rnd() * 26, 6 + rnd() * 212, 1 + rnd() * 4, 1 + rnd() * 4) } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' }
  return tex(c, false);
}
