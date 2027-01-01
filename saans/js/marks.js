// The marks that bullets leave. One sheet of drawn marks, one pool of small squares.
import * as THREE from 'three';
import { MARKS } from './config/impacts.js?v=5';
const PI2 = Math.PI * 2;
function sheet() {
  const c = document.createElement('canvas'), S = 128; c.width = S * 4; c.height = S * 2; const x = c.getContext('2d'); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  const at = (i, f) => { x.save(); x.beginPath(); x.rect(i % 4 * S, (i >> 2) * S, S, S); x.clip(); x.translate(i % 4 * S + 64, (i >> 2) * S + 64); f(); x.restore() }, blot = (R, col, a, n = 26, k = .3) => { x.beginPath(); for (let i = 0; i <= n; i++) { const q = R * (1 - k + r() * 2 * k), w = i / n * PI2; x.lineTo(Math.cos(w) * q, Math.sin(w) * q) } x.closePath(); x.globalAlpha = a; x.fillStyle = col; x.fill(); x.globalAlpha = 1 }, soft = (R, col, a) => { const g = x.createRadialGradient(0, 0, 1, 0, 0, R); g.addColorStop(0, col); g.addColorStop(1, col + '00'); x.globalAlpha = a; x.fillStyle = g; x.fillRect(-64, -64, 128, 128); x.globalAlpha = 1 }, bits = (n, a, b, col, q = 2) => { for (let i = 0; i < n; i++) { const w = r() * PI2, d = a + r() * (b - a); x.globalAlpha = .3 + r() * .6; x.fillStyle = col; x.fillRect(Math.cos(w) * d, Math.sin(w) * d, 1 + r() * q, 1 + r() * q) } x.globalAlpha = 1 };
  at(0, () => { soft(58, '#3a2c1f', .75); blot(26, '#2a1f15', .8); blot(13, '#120d08', .9); bits(70, 18, 56, '#6d5840', 3) });
  at(1, () => { soft(44, '#2a1c10', .5); x.strokeStyle = '#d3ad7c'; for (let i = 0; i < 26; i++) { const w = (r() - .5) * .5 + (i % 2 ? 0 : Math.PI), a = 12 + r() * 6, b = a + 8 + r() * 34; x.lineWidth = 1 + r() * 3; x.globalAlpha = .5 + r() * .5; x.beginPath(); x.moveTo(Math.sin(w) * a + (r() - .5) * 16, Math.cos(w) * a); x.lineTo(Math.sin(w) * b, Math.cos(w) * b); x.stroke() } x.globalAlpha = 1; blot(17, '#5a3d22', 1); blot(12, '#0c0805', 1) });
  at(2, () => { soft(56, '#17181a', .6); blot(30, '#b9bcbf', .95, 30, .12); blot(24, '#6c6f73', 1, 30, .12); blot(17, '#070809', 1, 30, .10) });
  at(3, () => { soft(60, '#8f8a82', .55); blot(38, '#a8a298', .85); blot(27, '#c6c0b5', .8); blot(12, '#4a463f', .9); bits(60, 20, 58, '#d8d2c6', 3); x.strokeStyle = '#3b3833'; for (let i = 0; i < 6; i++) { let w = r() * PI2, d = 12; x.globalAlpha = .7; x.lineWidth = 1.2; x.beginPath(); x.moveTo(Math.cos(w) * d, Math.sin(w) * d); while (d < 34 + r() * 22) { d += 7; w += (r() - .5) * .3; x.lineTo(Math.cos(w) * d, Math.sin(w) * d) } x.stroke() } x.globalAlpha = 1 });
  at(4, () => { x.strokeStyle = '#f0f6fa'; for (let i = 0; i < 17; i++) { let w = i / 17 * PI2 + r() * .3, d = 7; x.globalAlpha = .5 + r() * .5; x.lineWidth = .8 + r(); x.beginPath(); x.moveTo(Math.cos(w) * d, Math.sin(w) * d); const e = 24 + r() * 38; while (d < e) { d += 8; w += (r() - .5) * .16; x.lineTo(Math.cos(w) * d, Math.sin(w) * d) } x.stroke() } for (const R of [16, 29]) { x.globalAlpha = .45; x.beginPath(); for (let i = 0; i <= 14; i++) { const w = i / 14 * PI2, q = R * (.85 + r() * .3); x.lineTo(Math.cos(w) * q, Math.sin(w) * q) } x.stroke() } x.globalAlpha = 1; blot(8, '#0a0d10', 1) });
  at(5, () => { soft(60, '#ffffff', .8); blot(28, '#9fb0c6', .7); blot(16, '#5f7088', .8); bits(40, 24, 58, '#ffffff', 4) });
  at(6, () => { soft(40, '#1a1510', .5); blot(13, '#0b0806', 1) });
  // burnt ground: soot that gets thinner outwards, and dark rays
  at(7, () => { soft(62, '#0b0908', .85); soft(40, '#060505', .8); for (let i = 0; i < 34; i++) { const w = r() * PI2, b = 34 + r() * 27; x.globalAlpha = .10 + r() * .22; x.fillStyle = '#0a0807'; x.beginPath(); x.moveTo(Math.cos(w - .09) * 14, Math.sin(w - .09) * 14); x.lineTo(Math.cos(w) * b, Math.sin(w) * b); x.lineTo(Math.cos(w + .09) * 14, Math.sin(w + .09) * 14); x.fill() } x.globalAlpha = 1; bits(50, 14, 52, '#3a342d', 2) });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _p = new THREE.Vector3(), _n = new THREE.Vector3(), _s = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
export class Marks {
  constructor(scene) {
    const g = new THREE.PlaneGeometry(1, 1), m = new THREE.MeshLambertMaterial({ map: sheet(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); this.cell = new THREE.InstancedBufferAttribute(new Float32Array(MARKS), 1); g.setAttribute('cell', this.cell);
    m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float cell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (vec2(mod(cell, 4.), 1. - floor(cell / 4.)) + uv * .96 + .02) * vec2(.25, .5);') };
    this.o = new THREE.InstancedMesh(g, m, MARKS); this.o.count = 0; this.o.frustumCulled = false; this.o.renderOrder = 2; this.o.receiveShadow = true; this.i = 0; scene.add(this.o)
  }
  // p: where, n: which way the surface looks, k: cell, s: size, flat: wood splinters go along the grain, so they are not turned
  add(p, n, k, s, flat) { _n.set(...n).normalize(); _q.setFromUnitVectors(Z, _n); if (!flat) _q.multiply(_r.setFromAxisAngle(Z, Math.random() * PI2)); s *= .85 + Math.random() * .35; _m.compose(_p.set(...p).addScaledVector(_n, .006), _q, _s.set(s, s, s)); const i = this.i++ % MARKS; this.o.setMatrixAt(i, _m); this.cell.setX(i, k); this.cell.needsUpdate = this.o.instanceMatrix.needsUpdate = true; this.o.count = Math.min(MARKS, this.i) }
  clear() { this.i = 0; this.o.count = 0 }
}
