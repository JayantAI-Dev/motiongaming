import * as THREE from 'three';
import { makeNoise2P, rng } from './noise.js';

// Tileable wet-rock textures made in code: colour, normal and roughness from one height field.
export function rockTextures(size = 1024, seed = 7) {
  const N = makeNoise2P(seed), N2 = makeNoise2P(seed + 99), r = rng(seed);
  const H = new Float32Array(size * size), wet = new Float32Array(size * size), stain = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    let h = 0, a = 0.55, P = 4;
    for (let o = 0; o < 7; o++) { h += a * N(u * P, v * P, P); a *= 0.5; P *= 2 }
    // ridged cracks
    let c = 0; a = 0.5; P = 6;
    for (let o = 0; o < 3; o++) { c += a * (1 - Math.abs(N2(u * P, v * P, P)) * 2.2); a *= 0.5; P *= 2 }
    c = Math.max(0, c);
    // sediment layers that wobble
    const strata = Math.sin((v * 22 + N(u * 3, v * 3, 3) * 3.5) * Math.PI) * 0.06;
    const i = y * size + x;
    H[i] = h + strata - Math.pow(Math.max(0, c - 0.55), 2) * 1.6;
    wet[i] = N2(u * 3 + 0.37, v * 5 + 0.11, 3) * 0.5 + N2(u * 2, v * 12, 2) * 0.35;
    stain[i] = N(u * 2 + 0.5, v * 2 + 0.2, 2);
  }
  const col = new Uint8ClampedArray(size * size * 4), nor = new Uint8ClampedArray(size * size * 4), rgh = new Uint8ClampedArray(size * size * 4);
  const at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  const str = size / 256 * 2.4;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, h = H[i], k = i * 4;
    const dx = (at(x + 1, y) - at(x - 1, y)) * str * 6, dy = (at(x, y + 1) - at(x, y - 1)) * str * 6;
    const l = Math.hypot(dx, dy, 1);
    nor[k] = (-dx / l * 0.5 + 0.5) * 255; nor[k + 1] = (dy / l * 0.5 + 0.5) * 255; nor[k + 2] = (1 / l * 0.5 + 0.5) * 255; nor[k + 3] = 255;
    // colour: cool grey limestone, warm brown in hollows, rust stains, pale mineral flecks
    const t = Math.min(1, Math.max(0, h * 1.4 + 0.5));
    let R = 0.16 + 0.24 * t, G = 0.145 + 0.21 * t, B = 0.13 + 0.175 * t;
    const s = Math.max(0, stain[i]) * 1.6; R += s * 0.09; G += s * 0.035; B -= s * 0.01;
    const hollow = Math.max(0, -h) * 0.9; R *= 1 - hollow * 0.5; G *= 1 - hollow * 0.55; B *= 1 - hollow * 0.6;
    if (r() < 0.004) { R += 0.18; G += 0.17; B += 0.15 }
    const w = Math.min(1, Math.max(0, wet[i] * 2 + 0.25));
    const dark = 1 - w * 0.35;
    col[k] = Math.pow(R * dark, 1 / 2.2) * 255; col[k + 1] = Math.pow(G * dark, 1 / 2.2) * 255; col[k + 2] = Math.pow(B * dark, 1 / 2.2) * 255; col[k + 3] = 255;
    const ro = 0.92 - w * 0.62 + (1 - t) * 0.05;
    rgh[k] = rgh[k + 1] = rgh[k + 2] = Math.min(1, Math.max(0.12, ro)) * 255; rgh[k + 3] = 255;
  }
  const mk = (data, srgb) => {
    const tx = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.magFilter = THREE.LinearFilter;
    tx.anisotropy = 8; if (srgb) tx.colorSpace = THREE.SRGBColorSpace; tx.needsUpdate = true; return tx;
  };
  return { map: mk(col, true), normalMap: mk(nor, false), roughnessMap: mk(rgh, false) };
}

// Soft round sprite for dust and glows.
export function dotTexture(size = 64) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Moth wing: dusty brown with eye spots and fine veins, alpha cut-out.
export function wingTexture() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.translate(0, S / 2);
  g.beginPath(); g.moveTo(2, 0); g.bezierCurveTo(30, -60, 110, -62, 124, -30); g.bezierCurveTo(128, -8, 90, 6, 60, 10); g.bezierCurveTo(90, 30, 96, 56, 70, 60); g.bezierCurveTo(40, 62, 12, 30, 2, 0); g.closePath();
  const gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, '#5a4636'); gr.addColorStop(0.6, '#9c8468'); gr.addColorStop(1, '#6d5642');
  g.fillStyle = gr; g.fill(); g.save(); g.clip();
  g.strokeStyle = 'rgba(40,28,20,.55)'; g.lineWidth = 1;
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(3, 0); g.quadraticCurveTo(50, (i - 4) * 8, 125, (i - 5) * 13); g.stroke() }
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '30,20,14' : '200,180,150'},${Math.random() * .25})`; g.fillRect(Math.random() * 128, Math.random() * 128 - 64, 1.5, 1.5) }
  g.fillStyle = '#2a1d14'; g.beginPath(); g.arc(78, -26, 9, 0, 7); g.fill(); g.fillStyle = '#c9a878'; g.beginPath(); g.arc(78, -26, 4, 0, 7); g.fill();
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
