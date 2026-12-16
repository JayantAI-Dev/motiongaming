// Canvas-painted textures: road, pavement, building fronts, shop signs, stripes, banners, the bus.
// Everything is drawn in code so the game needs no image downloads.
import * as THREE from 'three';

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
export function road() {
  const [c, g] = cv(256, 512);
  g.fillStyle = '#4a4b50'; g.fillRect(0, 0, 256, 512);
  speckle(g, 256, 512, 9000, ['#2c2d31', '#6b6c70', '#3a3b3f', '#58595e'], 2.2);
  // tyre wear: slightly darker bands in each lane
  for (const lx of [-2.4, 0, 2.4]) {
    for (const o of [-0.6, 0.6]) {
      const x = (lx + o + 4.5) / 9 * 256;
      const gr = g.createLinearGradient(x - 10, 0, x + 10, 0);
      gr.addColorStop(0, 'rgba(20,20,24,0)'); gr.addColorStop(0.5, 'rgba(20,20,24,.16)'); gr.addColorStop(1, 'rgba(20,20,24,0)');
      g.fillStyle = gr; g.fillRect(x - 10, 0, 20, 512);
    }
  }
  // patches
  for (let i = 0; i < 5; i++) { g.fillStyle = rnd() < .5 ? 'rgba(30,30,34,.35)' : 'rgba(110,110,112,.18)'; g.fillRect(rnd() * 230, rnd() * 480, 18 + rnd() * 40, 14 + rnd() * 50) }
  const X = x => (x + 4.5) / 9 * 256, V = m => m / 30 * 512;
  // dashed lane lines
  g.fillStyle = '#e9e6dc';
  for (const lx of [-1.2, 1.2]) for (let m = 0; m < 30; m += 6) g.fillRect(X(lx) - 2.5, V(m), 5, V(3));
  // solid edge lines (yellow)
  g.fillStyle = '#e6c24a';
  for (const lx of [-3.75, 3.75]) g.fillRect(X(lx) - 2.5, 0, 5, 512);
  speckle(g, 256, 512, 1400, ['#222', '#555'], 1.5);
  const t = tex(c); return t;
}

export function pavement(tint = '#b9aa98') {
  const [c, g] = cv(256, 256);
  g.fillStyle = tint; g.fillRect(0, 0, 256, 256);
  // 50 cm tiles, 4x4 per texture (2 m)
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    g.fillStyle = shade(tint, 0.9 + rnd() * 0.18); g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
    g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 3);
  }
  speckle(g, 256, 256, 2200, ['#7d7266', '#d9cdbd', '#5d554c'], 2);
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
  const [c, g] = cv(256, 256);
  const wall = WALLS[i % WALLS.length];
  g.fillStyle = wall; g.fillRect(0, 0, 256, 256);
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

const BANNERS = [['KEEP MOVING!', '#1b998b', '#fffbea'], ['MORNING RUN 11 KM', '#3d348b', '#f7b801'], ['DIWALI SALE', '#c1121f', '#fdf0d5'], ['YOGA CAMP', '#2a9d8f', '#ffffff'], ['GANPATI UTSAV', '#e76f51', '#fff3b0'], ['10,000 STEPS', '#264653', '#7cf0a8']];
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
