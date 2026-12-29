// Tubes (roots, ropes) and leaf cards cut from img/plants.webp.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
// one cell of the 4 by 3 leaf picture
export const cell = i => [(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 3, 1 / 4, 1 / 3];

export class Shape {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = [] }
  get count() { return this.p.length / 3 }
  // a tube along points; v runs along it so bark keeps its size
  tube(pts, rad, sides, tile = 1.6, flute = 0) {
    const b = this.count; let len = 0, nx = V(1, 0, 0), t = V();
    for (let k = 0; k < pts.length; k++) {
      t.copy(pts[Math.min(k + 1, pts.length - 1)]).sub(pts[Math.max(k - 1, 0)]).normalize(); nx.addScaledVector(t, -nx.dot(t)); if (nx.lengthSq() < 1e-4) nx.set(0, 0, 1).addScaledVector(t, -t.z); nx.normalize(); const ny = V().crossVectors(t, nx);
      if (k) len += pts[k].distanceTo(pts[k - 1]); const R = rad[k], rep = Math.max(1, Math.round(rad[0] * 6.28 / tile));
      for (let s = 0; s <= sides; s++) { const a = s / sides * Math.PI * 2, f = 1 + flute * Math.exp(-pts[k].y * 1.3) * (.5 + .5 * Math.cos(a * 5 + 1)) * 1.6, c = Math.cos(a), q = Math.sin(a); const n = V().addScaledVector(nx, c).addScaledVector(ny, q); this.p.push(pts[k].x + n.x * R * f, pts[k].y + n.y * R * f, pts[k].z + n.z * R * f); this.n.push(n.x, n.y, n.z); this.u.push(s / sides * rep, len / tile); this.c.push(Math.min(1, pts[k].y / 12), 0, 0) }
    }
    for (let k = 0; k < pts.length - 1; k++) for (let s = 0; s < sides; s++) { const a = b + k * (sides + 1) + s, d = a + sides + 1; this.i.push(a, a + 1, d, a + 1, d + 1, d) }
  }
  // a leaf spray: a card bent a little along its length. o = stalk end, d = direction, w = side
  card(o, d, w, len, wid, ce, mid, bend = .25, tint = 1, segs = 1) {
    const b = this.count, [u, v, du, dv] = cell(ce), nn = V().crossVectors(w, d).normalize();
    for (let k = 0; k <= segs; k++) { const s = k / segs, c = o.clone().addScaledVector(d, len * s); c.y -= bend * len * s * s; for (const e of [-1, 1]) { const q = c.clone().addScaledVector(w, e * wid * .5).addScaledVector(nn, -.12 * wid * (segs > 1 || 1)); const n = q.clone().sub(mid).normalize().multiplyScalar(1.1).add(nn.y < 0 ? nn.clone().negate() : nn).addScaledVector(UP, .3).normalize(); this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.u.push(u + du * (.5 + e * .485), v + dv * (.01 + .98 * s)); this.c.push(Math.min(1, q.y / 12), s, tint) } }
    for (let k = 0; k < segs; k++) { const a = b + k * 2; this.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  }
  geo() { const g = new THREE.BufferGeometry(), F = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); F('position', this.p, 3); F('normal', this.n, 3); F('uv', this.u, 2); F('color', this.c, 3); g.setIndex(this.i); g.computeBoundingSphere(); return g }
}
