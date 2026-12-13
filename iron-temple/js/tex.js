// Canvas-painted textures for the gym: rubber floor, oak platform, concrete, brick, turf, posters, signs.
// Everything is drawn in code (no image downloads). Height maps are turned into normal maps so
// surfaces catch the light like the real thing.
import * as THREE from 'three';

export let ANISO = 4;
export const setAniso = a => { ANISO = a };
let seed = 90210;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 };
export const pick = a => a[Math.floor(rnd() * a.length)];
export function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }
export function tex(c, rep = true, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISO;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// normal map from a grey height canvas (white = high)
export function normalFrom(c, strength = 2) {
  const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data;
  const [o, g] = cv(w, h), img = g.createImageData(w, h), d = img.data;
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return tex(o, true, false);
}
function noiseFill(g, w, h, n, cols, size = 2, a0 = 0.05, a1 = 0.15) {
  for (let i = 0; i < n; i++) { g.fillStyle = pick(cols); g.globalAlpha = a0 + rnd() * (a1 - a0); const s = size * rnd() + 0.6; g.fillRect(rnd() * w, rnd() * h, s, s) }
  g.globalAlpha = 1;
}

// Black rubber gym tiles, 1 m each, 2x2 per texture, with coloured flecks and seams.
export function rubber() {
  const S = 512, [c, g] = cv(S, S), [hc, hg] = cv(S, S);
  g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, S, S);
  hg.fillStyle = '#909090'; hg.fillRect(0, 0, S, S);
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
    g.fillStyle = `rgba(${rnd() < .5 ? '255,255,255' : '0,0,0'},${0.012 + rnd() * 0.02})`; g.fillRect(tx * 256, ty * 256, 256, 256);
  }
  // EPDM flecks: grey and a few blue
  for (let i = 0; i < 26000; i++) {
    const x = rnd() * S, y = rnd() * S, s = 0.8 + rnd() * 1.8;
    g.fillStyle = rnd() < 0.06 ? '#3a6fb0' : pick(['#5a5c62', '#44464b', '#6e7076', '#2b2c30']); g.globalAlpha = 0.5 + rnd() * 0.5; g.fillRect(x, y, s, s);
    hg.fillStyle = '#b8b8b8'; hg.globalAlpha = 0.6; hg.fillRect(x, y, s, s);
  }
  g.globalAlpha = hg.globalAlpha = 1;
  noiseFill(hg, S, S, 30000, ['#6a6a6a', '#a8a8a8'], 1.4, 0.3, 0.6);
  // scuffs and chalk dust
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(200,200,205,${0.02 + rnd() * 0.04})`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); const x = rnd() * S, y = rnd() * S; g.moveTo(x, y); g.quadraticCurveTo(x + rnd() * 40 - 20, y + rnd() * 40 - 20, x + rnd() * 80 - 40, y + rnd() * 80 - 40); g.stroke() }
  // seams
  for (const p of [0, 256]) {
    g.fillStyle = '#0b0b0d'; g.fillRect(p, 0, 2, S); g.fillRect(0, p, S, 2);
    hg.fillStyle = '#303030'; hg.fillRect(p - 1, 0, 3, S); hg.fillRect(0, p - 1, S, 3);
  }
  const map = tex(c), normal = normalFrom(hc, 1.4);
  return { map, normal };
}

// Oak lifting platform boards with grain
export function oak() {
  const S = 512, [c, g] = cv(S, S), [hc, hg] = cv(S, S);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, S, S);
  const boards = 6, bw = S / boards;
  for (let b = 0; b < boards; b++) {
    const base = new THREE.Color().setHSL(0.08 + rnd() * 0.02, 0.45 + rnd() * 0.1, 0.42 + rnd() * 0.08);
    g.fillStyle = '#' + base.getHexString(); g.fillRect(b * bw, 0, bw, S);
    for (let i = 0; i < 70; i++) {
      const x = b * bw + rnd() * bw, wv = rnd() * 6;
      g.strokeStyle = `rgba(${rnd() < 0.5 ? '60,30,10' : '230,190,140'},${0.05 + rnd() * 0.12})`; g.lineWidth = 0.5 + rnd() * 2;
      g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= S; y += 16) g.lineTo(x + Math.sin(y * 0.02 + i) * wv, y); g.stroke();
    }
    g.fillStyle = 'rgba(30,15,5,.6)'; g.fillRect(b * bw, 0, 2, S);
    hg.fillStyle = '#404040'; hg.fillRect(b * bw, 0, 3, S);
    const knot = rnd() * S; g.fillStyle = 'rgba(70,35,12,.35)'; g.beginPath(); g.ellipse(b * bw + bw / 2, knot, 6, 14, 0, 0, 7); g.fill();
  }
  noiseFill(hg, S, S, 8000, ['#707070', '#909090'], 2, 0.2, 0.4);
  // chalk marks
  for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(255,255,255,.05)'; g.beginPath(); g.ellipse(rnd() * S, rnd() * S, 10 + rnd() * 30, 5 + rnd() * 10, rnd() * 3, 0, 7); g.fill() }
  return { map: tex(c), normal: normalFrom(hc, 1.2) };
}

// Polished concrete for walls (dark painted)
export function concrete(base = '#3a3d42') {
  const S = 512, [c, g] = cv(S, S), [hc, hg] = cv(S, S);
  g.fillStyle = base; g.fillRect(0, 0, S, S); hg.fillStyle = '#808080'; hg.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) {
    const x = rnd() * S, y = rnd() * S, r = 30 + rnd() * 120, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${0.03 + rnd() * 0.04})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  noiseFill(g, S, S, 16000, ['#000', '#fff'], 1.6, 0.02, 0.06);
  noiseFill(hg, S, S, 20000, ['#5a5a5a', '#aaaaaa'], 2.2, 0.2, 0.5);
  return { map: tex(c), normal: normalFrom(hc, 0.9) };
}

// Exposed brick, painted charcoal
export function brick() {
  const W = 512, H = 512, [c, g] = cv(W, H), [hc, hg] = cv(W, H);
  g.fillStyle = '#2a2b2e'; g.fillRect(0, 0, W, H); hg.fillStyle = '#303030'; hg.fillRect(0, 0, W, H);
  const bh = 32, bw = 96;
  for (let r = 0; r < H / bh; r++) for (let k = -1; k < W / bw + 1; k++) {
    const x = k * bw + (r % 2 ? bw / 2 : 0), y = r * bh;
    const l = 0.17 + rnd() * 0.06; g.fillStyle = `hsl(220,4%,${l * 100}%)`; g.fillRect(x + 3, y + 3, bw - 6, bh - 6);
    hg.fillStyle = '#b0b0b0'; hg.fillRect(x + 4, y + 4, bw - 8, bh - 8);
    for (let i = 0; i < 30; i++) { hg.fillStyle = rnd() < 0.5 ? '#909090' : '#c8c8c8'; hg.fillRect(x + 4 + rnd() * (bw - 10), y + 4 + rnd() * (bh - 10), 2 + rnd() * 4, 2 + rnd() * 3) }
  }
  noiseFill(g, W, H, 9000, ['#000', '#888'], 1.6, 0.04, 0.12);
  return { map: tex(c), normal: normalFrom(hc, 2.2) };
}

// Artificial turf strip (sled track) with white lines
export function turf() {
  const S = 512, [c, g] = cv(S, S), [hc, hg] = cv(S, S);
  g.fillStyle = '#2f6b2c'; g.fillRect(0, 0, S, S); hg.fillStyle = '#707070'; hg.fillRect(0, 0, S, S);
  for (let i = 0; i < 60000; i++) {
    const x = rnd() * S, y = rnd() * S; g.strokeStyle = pick(['#3d8a37', '#2a5e27', '#4a9a40', '#25521f']); g.globalAlpha = 0.6; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 2 - 1, y - 2 - rnd() * 3); g.stroke();
    hg.fillStyle = rnd() < 0.5 ? '#a0a0a0' : '#505050'; hg.fillRect(x, y, 1, 1);
  }
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(240,240,240,.85)'; g.fillRect(0, 0, S, 10); g.fillRect(0, S - 10, S, 10);
  return { map: tex(c), normal: normalFrom(hc, 1.0) };
}

// Knurled steel for bars (bump only)
export function knurl() {
  const [c, g] = cv(64, 64); g.fillStyle = '#808080'; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#d0d0d0'; g.lineWidth = 1.4;
  for (let i = -64; i < 128; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke(); g.beginPath(); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke() }
  return normalFrom(c, 3);
}

// Brushed metal streaks (roughness variation)
export function brushed() {
  const [c, g] = cv(256, 256); g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.05 + rnd() * 0.1})`; g.fillRect(0, rnd() * 256, 256, 0.6 + rnd()) }
  return tex(c, true, false);
}

// Fabric/vinyl upholstery bump
export function vinyl() {
  const [c, g] = cv(256, 256); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  noiseFill(g, 256, 256, 30000, ['#6a6a6a', '#9a9a9a'], 1.5, 0.3, 0.7);
  return normalFrom(c, 1.2);
}

// Simple painted text texture (signs, labels, posters)
export function label(text, o = {}) {
  const w = o.w || 512, h = o.h || 128, [c, g] = cv(w, h);
  if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, w, h) }
  g.fillStyle = o.color || '#fff'; g.font = `${o.weight || 800} ${o.size || 72}px ${o.font || 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif'}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = o.blur || 18 }
  const lines = String(text).split('\n'), lh = (o.size || 72) * 1.1;
  lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * lh));
  return tex(c, false);
}

// Motivational poster: big type + stripe
export function poster(title, sub, col) {
  const [c, g] = cv(256, 360);
  const gr = g.createLinearGradient(0, 0, 0, 360); gr.addColorStop(0, '#15161a'); gr.addColorStop(1, '#24262c');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 360);
  g.fillStyle = col; g.fillRect(0, 250, 256, 10); g.fillRect(24, 24, 40, 6);
  // athlete silhouette
  g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.arc(128, 110, 22, 0, 7); g.fill();
  g.fillRect(100, 136, 56, 70); g.fillRect(60, 140, 140, 14); g.fillRect(48, 120, 16, 44); g.fillRect(192, 120, 16, 44);
  g.fillStyle = '#fff'; g.font = '900 38px system-ui, sans-serif'; g.textAlign = 'left';
  title.split('\n').forEach((l, i) => g.fillText(l, 24, 290 + i * 38));
  g.fillStyle = col; g.font = '700 15px system-ui, sans-serif'; g.fillText(sub, 24, 345);
  return tex(c, false);
}

// The city outside the window at dusk
export function cityView() {
  const W = 2048, H = 512, [c, g] = cv(W, H);
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#16203f'); sky.addColorStop(0.45, '#4a3a6a'); sky.addColorStop(0.75, '#d9776a'); sky.addColorStop(1, '#f2b07a');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // far buildings then near buildings with lit windows
  for (const [n, y0, hmax, col, win] of [[60, 0.78, 0.35, '#3c3550', 0.25], [34, 0.86, 0.55, '#1d1a2a', 0.5]]) {
    for (let i = 0; i < n; i++) {
      const bw = 30 + rnd() * 70, x = rnd() * W, bh = (0.1 + rnd() * hmax) * H, y = H * y0 - bh + H * 0.25;
      g.fillStyle = col; g.fillRect(x, y, bw, H - y);
      if (rnd() < 0.3) { g.fillRect(x + bw * 0.4, y - 18, 3, 18); g.fillStyle = '#ff5a4a'; g.fillRect(x + bw * 0.4 - 1, y - 20, 5, 4); g.fillStyle = col }
      for (let wy = y + 6; wy < H - 6; wy += 9) for (let wx = x + 4; wx < x + bw - 6; wx += 8) {
        if (rnd() < win) { g.fillStyle = pick(['#ffd79a', '#ffe9c0', '#ffc46a', '#cfe3ff']); g.globalAlpha = 0.5 + rnd() * 0.5; g.fillRect(wx, wy, 4, 5); g.globalAlpha = 1 }
      }
    }
  }
  // street glow
  const st = g.createLinearGradient(0, H * 0.85, 0, H); st.addColorStop(0, 'rgba(255,170,80,0)'); st.addColorStop(1, 'rgba(255,170,80,.5)');
  g.fillStyle = st; g.fillRect(0, H * 0.85, W, H * 0.15);
  const t = tex(c, false); return t;
}

// soft radial blob (contact shadows, glows)
export function soft(col = 'rgba(0,0,0,0.6)') {
  const [c, g] = cv(128, 128), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return tex(c, false);
}
