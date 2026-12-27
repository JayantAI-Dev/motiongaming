// Reads the packed shapes in models/ (tools/build.py writes them).
import * as THREE from 'three';
import { base, VER } from './gfx.js?v=1';
const cache = {};
export const loadBin = n => cache[n] || (cache[n] = fetch(base + 'models/' + n + '.bin?v=' + VER).then(r => { if (!r.ok) throw Error(n); return r.arrayBuffer() }).then(b => {
  const hl = new Uint32Array(b, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))), o = 4 + hl;
  h.geo = h.lods.map(l => {
    const g = new THREE.BufferGeometry(), q = new Uint16Array(b, o + l.p, l.n * 4), p = new Float32Array(l.n * 3), nr = new Int8Array(b, o + l.nr, l.n * 4), nn = new Float32Array(l.n * 3), fur = new Float32Array(l.n);
    for (let i = 0; i < l.n; i++) { for (let k = 0; k < 3; k++) { p[i * 3 + k] = q[i * 4 + k] * l.sc + l.lo[k]; nn[i * 3 + k] = nr[i * 4 + k] / 127 } fur[i] = nr[i * 4 + 3] / 127 * .12 }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('fur', new THREE.BufferAttribute(fur, 1));
    if (l.uv != null) g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b, o + l.uv, l.n * 2), 2, true));
    if (l.c != null) { const c = new Uint8Array(b, o + l.c, l.n * 4), f = new Float32Array(l.n * 3); for (let i = 0; i < l.n; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] = Math.pow(c[i * 4 + k] / 255, 2.2); g.setAttribute('color', new THREE.BufferAttribute(f, 3)) }
    if (l.j != null) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(b, o + l.j, l.n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(b, o + l.w, l.n * 4), 4, true)) }
    g.setIndex(new THREE.BufferAttribute(l.big ? new Uint32Array(b, o + l.i, l.ni) : new Uint16Array(b, o + l.i, l.ni), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  });
  return h;
}));
