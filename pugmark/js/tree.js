// Grows the forest's trees from simple rules: wood as tubes, leaves as cards cut from img/plants.webp.
import * as THREE from 'three';

export const rnd = seed => { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } };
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

const bendPath = (r, a, dir, len, n, wob, rise) => { const p = [a.clone()], d = dir.clone(); for (let k = 0; k < n; k++) { d.x += (r() - .5) * wob; d.z += (r() - .5) * wob; d.y += (r() - .5) * wob * .5 + rise / n; d.normalize(); p.push(p[k].clone().addScaledVector(d, len / n)) } return p };
const along = (p, t) => { const x = t * (p.length - 1), i = Math.min(p.length - 2, x | 0); return p[i].clone().lerp(p[i + 1], x - i) }, dirAt = (p, t) => { const i = Math.min(p.length - 2, t * (p.length - 1) | 0); return p[i + 1].clone().sub(p[i]).normalize() };
const out = (r, d, ang, roll) => { const s = V().crossVectors(d, Math.abs(d.y) > .9 ? V(1, 0, 0) : UP).normalize().applyAxisAngle(d, roll); return d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(s, Math.sin(ang)).normalize() };

// h: height, r: trunk, crown: where branches start, b: branches, bl: their length, cells: leaf pictures, ls: leaf spray size
export const SPECIES = {
  sal: { h: 19, r: .27, crown: .42, b: 20, bl: 4.6, ang: 1.05, rise: .5, wob: .12, sub: 5, cells: [0, 0, 0, 1], ls: 1.2, per: 7, flute: .35, bark: 0, top: .35 },
  saltall: { h: 24, r: .36, crown: .5, b: 20, bl: 5.4, ang: 1.0, rise: .5, wob: .12, sub: 5, cells: [0, 0, 1], ls: 1.35, per: 7, flute: .5, bark: 0, top: .35 },
  tendu: { h: 10, r: .16, crown: .3, b: 13, bl: 3.4, ang: 1.0, rise: .35, wob: .3, sub: 5, cells: [2, 2, 0], ls: 1.05, per: 6, flute: .1, bark: 1, top: .45 },
  palash: { h: 8.5, r: .2, crown: .28, b: 11, bl: 3.6, ang: .95, rise: .45, wob: .6, sub: 5, cells: [7, 7, 0, 7], ls: .8, per: 7, flute: .2, bark: 1, top: .6 },
  sapling: { h: 4, r: .04, crown: .15, b: 9, bl: 1.2, ang: .9, rise: .3, wob: .25, sub: 1, cells: [0, 0, 1], ls: .6, per: 6, flute: 0, bark: 1, top: .5 },
  banyan: { h: 15, r: .95, crown: .24, b: 13, bl: 10.5, ang: 1.12, rise: .42, wob: .35, sub: 9, cells: [0, 2, 0], ls: 1.5, per: 7, flute: .75, bark: 1, top: .75, roots: 26 },
  dead: { h: 11, r: .3, crown: .35, b: 8, bl: 3.4, ang: .9, rise: .5, wob: .55, sub: 2, cells: [], ls: 0, per: 0, flute: .3, bark: 1, top: .5 },
};
export function grow(name, seed) {
  const S = SPECIES[name], r = rnd(seed), wood = new Shape(), leaf = new Shape(), wood1 = new Shape(), leaf1 = new Shape(), sm = name === 'sapling', H = S.h * (.88 + .24 * r()), mid = V(0, H * (S.crown + 1) / 2, 0);
  const trunk = bendPath(r, V(0, -.3, 0), V((r() - .5) * .12, 1, (r() - .5) * .12).normalize(), H * (name === 'banyan' ? .55 : .98), 9, S.wob * .35, .1), R = trunk.map((p, k) => S.r * (1.12 - .85 * (k / 9) ** (name === 'banyan' ? 2 : 1.1)) * (k ? 1 : 1.35));
  wood.tube(trunk, R, sm ? 4 : name === 'banyan' ? 16 : 10, 1.5, S.flute); wood1.tube(trunk.filter((_, k) => k % 3 === 0), R.filter((_, k) => k % 3 === 0), sm ? 3 : 6, 1.5, 0);
  let gold = r() * 6; const spray = (o, d, sc) => { const ce = S.cells[r() * S.cells.length | 0], w = out(r, d, Math.PI / 2, r() * 1.8 - .9 + (Math.abs(d.y) > .8 ? r() * 6 : 0)); const l = S.ls * sc * (.8 + .45 * r()); leaf.card(o, d, w, l, l, ce, mid, .22, .82 + .36 * r(), 2); if (r() < .3) leaf1.card(o.clone().addScaledVector(d, -.3 * l), d, w, l * 1.95, l * 1.95, ce, mid, .2, .82 + .3 * r(), 1) };
  for (let k = 0; k < S.b; k++) {
    const t = S.crown + (1 - S.crown) * ((k + .4 * r()) / S.b), a = Math.min(.985, name === 'banyan' ? .5 + .5 * k / S.b : t), o = along(trunk, a), d = out(r, dirAt(trunk, a), S.ang * (1.05 - .7 * (k / S.b)), gold += 2.4), up = k / S.b, L = S.bl * (.42 + .62 * Math.sin(Math.PI * (.16 + .74 * up) ** .8)) * (.75 + .4 * r()), br = bendPath(r, o, d, L, 6, S.wob, S.rise), r0 = Math.max(.02, S.r * (.42 - .22 * up) * (name === 'banyan' ? .95 : 1));
    wood.tube(br, br.map((_, i) => r0 * (1 - .86 * i / 6)), sm ? 3 : name === 'banyan' ? 8 : 5, 1.2); if (!sm) wood1.tube([br[0], br[3], br[6]], [r0, r0 * .6, r0 * .16], 3, 1.2);
    for (let j = 0; j < S.sub; j++) {
      const q = sm ? 1 : .3 + .7 * (j + r() * .6) / S.sub, o2 = along(br, Math.min(1, q)), d2 = out(r, dirAt(br, Math.min(.99, q)), .5 + .5 * r(), r() * 6.28); d2.y = d2.y * .6 + .12; d2.normalize(); const L2 = L * (.24 + .2 * r()), tw = bendPath(r, o2, d2, L2, 3, .35, .2);
      if (!sm) wood.tube(tw, [r0 * .3, r0 * .2, r0 * .12, .006], 3, 1);
      for (let m = 0; m < S.per; m++) { const e = Math.min(1, .25 + .8 * (m + r()) / S.per), dd = out(r, dirAt(tw, Math.min(.99, e)), .35 + .75 * r(), r() * 6.28); dd.y = dd.y * .9 + .1 - .35 * r(); spray(along(tw, e), dd.normalize(), 1) }
    }
  }
  if (S.roots) for (let k = 0; k < S.roots; k++) { const a = r() * 6.28, q = 1.4 + r() * 5.8, x = Math.cos(a) * q, z = Math.sin(a) * q, top = 6.5 + r() * 2.5, w = .02 + .1 * r() ** 2, end = r() < .55 ? -.2 : 1 + 3 * r(); const p = [V(x * .9, top, z * .9), V(x + .1 * r(), (top + end) / 2, z), V(x, end, z)]; wood.tube(p, [w * .8, w, w * (end < 0 ? 1.8 : .4)], 5, 1); if (end < 0) wood1.tube([p[0], p[2]], [w, w], 3, 1) }
  return { name, h: H, crown: S.bl * 1.05, r: S.r, bark: S.bark, parts: [[wood.geo(), S.cells.length ? leaf.geo() : null], [wood1.geo(), S.cells.length ? leaf1.geo() : null]] };
}
// A clump of bamboo: many stems that lean out and hang over at the top
export function bamboo(seed) {
  const r = rnd(seed), w = new Shape(), l = new Shape(), w1 = new Shape(), l1 = new Shape(), n = 24, mid = V(0, 6, 0), H = 11 + 3 * r();
  for (let k = 0; k < n; k++) {
    const a = r() * 6.28, q = .15 + .95 * Math.sqrt(r()), o = V(Math.cos(a) * q, -.2, Math.sin(a) * q), h = H * (.6 + .45 * r()), lean = .05 + .2 * r() * q, p = [], rad = .028 + .026 * r(); for (let i = 0; i <= 9; i++) { const t = i / 9; p.push(V(o.x + Math.cos(a) * h * (lean * t + .3 * t * t * t), -.2 + h * (t - .13 * t * t * t), o.z + Math.sin(a) * h * (lean * t + .3 * t * t * t))) }
    w.tube(p, p.map((_, i) => rad * (1 - .75 * i / 9)), 5, .5); if (k % 2) w1.tube([p[0], p[4], p[7], p[9]], [rad * 1.6, rad * 1.4, rad, .01], 3, .5);
    for (let m = 0; m < 13; m++) { const t = .32 + .68 * (m + r()) / 13, d = out(r, dirAt(p, Math.min(t, .99)), .8 + .5 * r(), r() * 6.28), s = 1.0 + .75 * r(); d.y = d.y * .4 + .05; d.normalize(); const sd = out(r, d, Math.PI / 2, r() * .8 - .4); l.card(along(p, Math.min(1, t)), d, sd, s, s, 3, mid, .45, .8 + .4 * r(), 2); if (r() < .3) l1.card(along(p, Math.min(1, t)).addScaledVector(d, -.4), d, sd, s * 1.9, s * 1.9, 3, mid, .35, .85 + .3 * r(), 1) }
  }
  return { name: 'bamboo', h: H, crown: 3.6, r: .95, bark: 2, parts: [[w.geo(), l.geo()], [w1.geo(), l1.geo()]] };
}
// Three crossed cards for grass and ferns, and a round bush of tilted ones
export function tuft() { const s = new Shape(); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + .3, w = V(Math.cos(a), 0, Math.sin(a)), f = V(-w.z, 0, w.x).multiplyScalar(.14 * (k - 1)), b = s.count; for (let y = 0; y < 3; y++) for (const e of [-1, 1]) { s.p.push(w.x * e * .5 + f.x, y / 2, w.z * e * .5 + f.z); s.n.push(w.x * e * .35, .9, w.z * e * .35); s.u.push(.5 + e * .485, .012 + .976 * y / 2); s.c.push(0, y / 2, 1) } for (let y = 0; y < 2; y++) s.i.push(b + y * 2, b + y * 2 + 1, b + y * 2 + 2, b + y * 2 + 1, b + y * 2 + 3, b + y * 2 + 2) } return s.geo() }
export function bushGeo(seed) { const r = rnd(seed), s = new Shape(); for (let k = 0; k < 15; k++) { const a = k * 2.4, el = .15 + 1.15 * (k / 15), d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), w = V(-Math.sin(a), 0, Math.cos(a)), b = s.count, o = d.clone().multiplyScalar(.02), L = .8 + .25 * r(); for (let y = 0; y < 3; y++) for (const e of [-1, 1]) { const t = y / 2, p = o.clone().addScaledVector(d, L * t).addScaledVector(w, e * .46); p.y -= .22 * t * t; s.p.push(p.x, p.y, p.z); const n = V(p.x, p.y + .4, p.z).normalize(); s.n.push(n.x, n.y, n.z); s.u.push(.5 + e * .485, .012 + .976 * t); s.c.push(0, t, .85 + .3 * r()) } for (let y = 0; y < 2; y++) s.i.push(b + y * 2, b + y * 2 + 1, b + y * 2 + 2, b + y * 2 + 1, b + y * 2 + 3, b + y * 2 + 2) } return s.geo() }
export function rock(seed, det = 3) { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, r = rnd(seed), pl = []; for (let k = 0; k < 11; k++) pl.push([V(r() - .5, r() - .35, r() - .5).normalize(), .62 + .3 * r()]); const v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of pl) { const k = v.dot(n) - d; if (k > 0) v.addScaledVector(n, -k * .92) } const w = 1 + .035 * Math.sin(v.x * 9 + seed) * Math.sin(v.y * 8 + 2) * Math.sin(v.z * 10); p.setXYZ(i, v.x * w, v.y * w * .8, v.z * w) } const G = new THREE.BufferGeometry(); G.setAttribute('position', p); G.computeVertexNormals(); const nn = G.attributes.normal, m = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(x => x.toFixed(3)).join(); (m[k] = m[k] || []).push(i) } for (const k in m) { v.set(0, 0, 0); for (const i of m[k]) v.add(V().fromBufferAttribute(nn, i)); v.normalize(); for (const i of m[k]) nn.setXYZ(i, v.x, v.y, v.z) } G.computeBoundingSphere(); return G }
