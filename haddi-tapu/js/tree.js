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
  fig: { h: 21, r: .42, crown: .44, b: 20, bl: 5.6, ang: 1.02, rise: .5, wob: .2, sub: 5, cells: [0, 0, 0, 1], ls: 1.5, per: 7, flute: 1.1, bark: 0, top: .4, vines: 7 },
  kapok: { h: 27, r: .55, crown: .56, b: 18, bl: 7.2, ang: 1.12, rise: .4, wob: .2, sub: 6, cells: [0, 4, 0], ls: 1.55, per: 7, flute: 1.6, bark: 0, top: .3, vines: 9 },
  gum: { h: 13, r: .2, crown: .34, b: 14, bl: 3.6, ang: 1.0, rise: .4, wob: .35, sub: 5, cells: [4, 4, 0, 7], ls: 1.15, per: 6, flute: .3, bark: 1, top: .45, vines: 3 },
  pine: { h: 25, r: .36, crown: .3, b: 34, bl: 4.6, ang: 1.42, rise: .16, wob: .1, sub: 5, cells: [3, 3], ls: 1.25, per: 6, flute: .1, bark: 1, top: .3 },
  sapling: { h: 4, r: .04, crown: .15, b: 9, bl: 1.2, ang: .9, rise: .3, wob: .25, sub: 1, cells: [0, 4, 1], ls: .7, per: 6, flute: 0, bark: 1, top: .5 },
  banyan: { h: 16, r: 1.0, crown: .24, b: 13, bl: 10.5, ang: 1.12, rise: .42, wob: .35, sub: 9, cells: [0, 4, 0], ls: 1.5, per: 7, flute: .75, bark: 1, top: .75, roots: 30 },
  dead: { h: 13, r: .32, crown: .35, b: 8, bl: 3.4, ang: .9, rise: .5, wob: .55, sub: 2, cells: [], ls: 0, per: 0, flute: .3, bark: 1, top: .5 },
};
// How wide each one shades the ground, and how thick its trunk is for things that bump into it
export const SHADE = { fig: 5, kapok: 6, gum: 3.6, pine: 3.2, sapling: 1.1, banyan: 11, dead: 1, palm: 2.4, treefern: 2, cycad: .8 }, TRUNK = { fig: .55, kapok: .75, gum: .25, pine: .42, sapling: 0, banyan: 1.3, dead: .4, palm: .22, treefern: .2, cycad: .35 };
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
  for (let k = 0; k < (S.vines || 0); k++) { const a = r() * 6.28, q = 1 + r() * S.bl * .75, x = Math.cos(a) * q, z = Math.sin(a) * q, top = H * (S.crown + .12 + .2 * r()), end = r() < .4 ? -.1 : 1.5 + r() * 5, b2 = r() < .4 ? 1 : 0, p = []; for (let i = 0; i <= 5; i++) { const t = i / 5; p.push(V(x * (b2 ? 1 - .7 * t : 1) + .25 * Math.sin(t * 5 + k), top + (end - top) * t, z * (b2 ? 1 - .7 * t : 1) + .25 * Math.cos(t * 4 + k))) } const w = .012 + .03 * r() ** 2; wood.tube(p, p.map(() => w), 4, .6); for (let m = 0; m < 5; m++) { const e = r(), o = along(p, e), d = V(r() - .5, -.7, r() - .5).normalize(), w2 = out(r, d, Math.PI / 2, r() * 6), l = .5 + .35 * r(); leaf.card(o, d, w2, l, l, 4, mid, .1, .7 + .3 * r(), 1) } }
  return { name, h: H, crown: S.bl * 1.05, r: S.r, bark: S.bark, parts: [[wood.geo(), S.cells.length ? leaf.geo() : null], [wood1.geo(), S.cells.length ? leaf1.geo() : null]] };
}
// Palms, tree ferns and cycads: a ringed trunk and a crown of long fronds that arch and hang
export function palm(name, seed) {
  const O = { palm: { h: 9.5, r: .17, n: 24, L: 4.1, W: 2.3, ce: 2, lean: 2.6, dr: .75 }, treefern: { h: 4.6, r: .13, n: 20, L: 3.1, W: 1.7, ce: 6, lean: .5, dr: .55 }, cycad: { h: .75, r: .26, n: 24, L: 1.75, W: .85, ce: 2, lean: .05, dr: .35 } }[name], r = rnd(seed), w = new Shape(), l = new Shape(), w1 = new Shape(), l1 = new Shape(), H = O.h * (.75 + .5 * r()), a0 = r() * 6.28, ln = O.lean * (.3 + .7 * r()), p = [], R = [];
  for (let k = 0; k <= 10; k++) { const t = k / 10; p.push(V(Math.cos(a0) * ln * t * t, -.25 + (H + .25) * t, Math.sin(a0) * ln * t * t)); R.push(O.r * (1.5 - .75 * Math.min(1, t * 2.5)) * (name === 'treefern' ? 1 + .25 * (1 - t) : 1)) }
  w.tube(p, R, 9, .5); w1.tube([p[0], p[5], p[10]], [R[0], R[5], R[10]], 5, .5); const top = p[10], mid = V(top.x, top.y - 1.2, top.z);
  for (let k = 0; k < O.n; k++) { const a = k * 2.39996 + r() * .3, u = k / O.n, el = 1.25 - 1.55 * u + .15 * r(), d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), s = V(-Math.sin(a), 0, Math.cos(a)), L = O.L * (.8 + .3 * r()); l.card(top, d, s, L, O.W * (.85 + .3 * r()), O.ce, mid, O.dr * (.7 + .5 * u), (u > .88 ? .7 : .85) + .3 * r(), 5); if (k % 2 === 0) l1.card(top, d, s, L, O.W * 1.25, O.ce, mid, O.dr * (.7 + .5 * u), .85 + .3 * r(), 2) }
  return { name, h: H + O.L * .75, crown: O.L * .95 + ln * .5, r: O.r, bark: 1, parts: [[w.geo(), l.geo()], [w1.geo(), l1.geo()]] };
}
// Three crossed cards for grass and ferns, and a round bush of tilted ones
export function tuft() { const s = new Shape(); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + .3, w = V(Math.cos(a), 0, Math.sin(a)), f = V(-w.z, 0, w.x).multiplyScalar(.14 * (k - 1)), b = s.count; for (let y = 0; y < 3; y++) for (const e of [-1, 1]) { s.p.push(w.x * e * .5 + f.x, y / 2, w.z * e * .5 + f.z); s.n.push(w.x * e * .35, .9, w.z * e * .35); s.u.push(.5 + e * .485, .012 + .976 * y / 2); s.c.push(0, y / 2, 1) } for (let y = 0; y < 2; y++) s.i.push(b + y * 2, b + y * 2 + 1, b + y * 2 + 2, b + y * 2 + 1, b + y * 2 + 3, b + y * 2 + 2) } return s.geo() }
export function bushGeo(seed) { const r = rnd(seed), s = new Shape(); for (let k = 0; k < 15; k++) { const a = k * 2.4, el = .15 + 1.15 * (k / 15), d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), w = V(-Math.sin(a), 0, Math.cos(a)), b = s.count, o = d.clone().multiplyScalar(.02), L = .8 + .25 * r(); for (let y = 0; y < 3; y++) for (const e of [-1, 1]) { const t = y / 2, p = o.clone().addScaledVector(d, L * t).addScaledVector(w, e * .46); p.y -= .22 * t * t; s.p.push(p.x, p.y, p.z); const n = V(p.x, p.y + .4, p.z).normalize(); s.n.push(n.x, n.y, n.z); s.u.push(.5 + e * .485, .012 + .976 * t); s.c.push(0, t, .85 + .3 * r()) } for (let y = 0; y < 2; y++) s.i.push(b + y * 2, b + y * 2 + 1, b + y * 2 + 2, b + y * 2 + 1, b + y * 2 + 3, b + y * 2 + 2) } return s.geo() }
export function rock(seed, det = 3) { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, r = rnd(seed), pl = []; for (let k = 0; k < 11; k++) pl.push([V(r() - .5, r() - .35, r() - .5).normalize(), .62 + .3 * r()]); const v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of pl) { const k = v.dot(n) - d; if (k > 0) v.addScaledVector(n, -k * .92) } const w = 1 + .035 * Math.sin(v.x * 9 + seed) * Math.sin(v.y * 8 + 2) * Math.sin(v.z * 10); p.setXYZ(i, v.x * w, v.y * w * .8, v.z * w) } const G = new THREE.BufferGeometry(); G.setAttribute('position', p); G.computeVertexNormals(); const nn = G.attributes.normal, m = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(x => x.toFixed(3)).join(); (m[k] = m[k] || []).push(i) } for (const k in m) { v.set(0, 0, 0); for (const i of m[k]) v.add(V().fromBufferAttribute(nn, i)); v.normalize(); for (const i of m[k]) nn.setXYZ(i, v.x, v.y, v.z) } G.computeBoundingSphere(); return G }
