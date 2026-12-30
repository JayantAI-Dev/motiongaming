// Small modelling helpers: build many simple shapes into one mesh with colours painted per vertex.
import * as THREE from 'three';
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
const M4 = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
export const TRS = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
export class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = [] }
  // shade: darkens towards the bottom of the shape, a cheap stand-in for the light lost near the ground
  add(g, m, col = '#fff', { shade = 0, uv = 1 } = {}) {
    const o = this.p.length / 3, q = g.attributes.position, nn = g.attributes.normal, t = g.attributes.uv, N3 = new THREE.Matrix3().getNormalMatrix(m || M4.identity()); C.set(col); g.computeBoundingBox(); const b = g.boundingBox, h = b.max.y - b.min.y || 1, v = new THREE.Vector3(), flip = m && m.determinant() < 0;
    for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); const k = 1 - shade * (1 - (v.y - b.min.y) / h); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(nn, i).applyMatrix3(N3).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(C.r * k, C.g * k, C.b * k); this.u.push(t ? t.getX(i) * uv : 0, t ? t.getY(i) * uv : 0) }
    const ix = g.index ? g.index.array : [...Array(q.count).keys()]; for (let i = 0; i < ix.length; i += 3) this.i.push(ix[i] + o, ix[i + (flip ? 2 : 1)] + o, ix[i + (flip ? 1 : 2)] + o); return this;
  }
  box(w, h, d, m, c, o) { return this.add(new THREE.BoxGeometry(w, h, d), m, c, o) }
  cyl(r0, r1, h, n, m, c, o) { return this.add(new THREE.CylinderGeometry(r0, r1, h, n, 1), m, c, o) }
  tube(pts, r, n, c, o) { const k = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); return this.add(new THREE.TubeGeometry(k, Math.max(2, pts.length * 4), r, n), null, c, o) }
  // free quads: rows of points [[x,y,z],...]
  sheet(rows, c, o = {}) { const R = rows.length, K = rows[0].length, g = new THREE.BufferGeometry(), p = [], u = [], x = []; rows.forEach((r, j) => r.forEach((v, i) => { p.push(...v); u.push(i / (K - 1), j / (R - 1)) })); for (let j = 0; j < R - 1; j++) for (let i = 0; i < K - 1; i++) { const a = j * K + i; x.push(a, a + K, a + 1, a + 1, a + K, a + K + 1) } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(x); g.computeVertexNormals(); return this.add(g, o.m || null, c, o) }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); return g }
}
export function canvasTex(w, h, f, o = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t }
export function noise(g, w, h, n, a, r = 1, cols = ['#000', '#fff'], R = Math.random) { for (let i = 0; i < n; i++) { g.globalAlpha = R() * a; g.fillStyle = cols[Math.floor(R() * cols.length)]; const s = (R() * R() * r + .6); g.fillRect(R() * w, R() * h, s, s) } g.globalAlpha = 1 }
