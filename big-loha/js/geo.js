// Loads the sculpted shapes (tools/shapes.py) and holds small helpers for building the rest of the world.
import * as THREE from 'three';
import { base, VER } from './gfx.js?v=1';
const cache = {};
export const shape = n => cache[n] = cache[n] || (async () => {
  const b = await (await fetch(base + 'models/' + n + '.bin?v=' + VER)).arrayBuffer(), hl = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))); let o = 4 + hl; const N = h.v, g = new THREE.BufferGeometry(), take = (A, k) => { const a = new A(b.slice(o, o + N * k * A.BYTES_PER_ELEMENT)); o += N * k * A.BYTES_PER_ELEMENT; return a };
  g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, 4), 4, true)); const ck = take(Uint8Array, 4); g.setAttribute('ck', new THREE.BufferAttribute(ck, 4, true)); if (h.uv) g.setAttribute('uv', new THREE.BufferAttribute(take(Uint16Array, 2), 2, true));
  if (h.skin) { g.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, 4), 4, true)) } else if (h.bones) { const si = new Uint8Array(N * 4), sw = new Float32Array(N * 4); for (let i = 0; i < N; i++) { si[i * 4] = ck[i * 4 + 3]; sw[i * 4] = 1 } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)) }
  const q = take(Uint16Array, 3), p = new Float32Array(N * 3); if (h.uv && N % 2) o += 2; for (let i = 0; i < N * 3; i++) p[i] = h.min[i % 3] + (h.max[i % 3] - h.min[i % 3]) * q[i] / 65535; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(h.wide ? new Uint32Array(b.slice(o, o + h.t * 12)) : new Uint16Array(b.slice(o, o + h.t * 6)), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); g.userData = h; return g;
})();
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
// merges plain geometries; each gets a flat colour (and optional part number in .a)
const _c = new THREE.Color();
export function paint(g, c, a = 1) { g = g.index ? g.toNonIndexed() : g; _c.set(c); const n = g.attributes.position.count, C = new Float32Array(n * 4); for (let i = 0; i < n; i++) C.set([_c.r, _c.g, _c.b, a], i * 4); g.setAttribute('color', new THREE.BufferAttribute(C, 4)); return g }
export function merge(L) {
  let n = 0; for (const g of L) n += g.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 4).fill(1); let o = 0;
  for (const g of L) { const a = g.attributes, k = a.position.count; P.set(a.position.array.subarray(0, k * 3), o * 3); N.set(a.normal.array.subarray(0, k * 3), o * 3); if (a.uv) U.set(a.uv.array.subarray(0, k * 2), o * 2); if (a.color) C.set(a.color.array, o * 4); o += k; g.dispose() }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.BufferAttribute(U, 2)); G.setAttribute('color', new THREE.BufferAttribute(C, 4)); G.computeBoundingSphere(); return G;
}
export const box = (w, h, d, x, y, z, c, a, ry = 0, rx = 0, rz = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z), c, a);
export const cyl = (r0, r1, h, n, x, y, z, c, a, rx = 0, rz = 0) => paint(new THREE.CylinderGeometry(r0, r1, h, n).rotateX(rx).rotateZ(rz).translate(x, y, z), c, a);
export const cone = (r, h, n, x, y, z, c, a) => paint(new THREE.ConeGeometry(r, h, n).translate(x, y, z), c, a);
export const ball = (r, n, x, y, z, c, a, sy = 1) => paint(new THREE.SphereGeometry(r, n, Math.max(4, n >> 1)).scale(1, sy, 1).translate(x, y, z), c, a);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _u = new THREE.Vector3(0, 1, 0), _s = new THREE.Vector3(1, 1, 1);
export function rod(a, b, r, c, n = 6, k = 1) { _a.set(...a); _b.set(...b); const l = _a.distanceTo(_b), g = new THREE.CylinderGeometry(r, r, l, n, 1, true); _q.setFromUnitVectors(_u, _b.clone().sub(_a).normalize()); _m.compose(_a.clone().add(_b).multiplyScalar(.5), _q, _s); return paint(g.applyMatrix4(_m), c, k) }
export const mtx = (x, y, z, ry = 0, s = 1, sy = s) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(_u, ry), new THREE.Vector3(s, sy, s));
export function inst(g, m, list, { cols, cast = false, recv = true } = {}) { const o = new THREE.InstancedMesh(g, m, list.length); list.forEach((x, i) => o.setMatrixAt(i, x)); if (cols) cols.forEach((c, i) => o.setColorAt(i, _c.set(c))); o.castShadow = cast; o.receiveShadow = recv; o.computeBoundingSphere(); return o }
