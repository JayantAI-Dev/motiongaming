// Old stone: domed pavilions, steps, a fort gate and broken walls. Also the poachers' camp.
import * as THREE from 'three';
import { mat } from './gfx.js?v=2';
import { rnd } from './tree.js?v=2';
const PI = Math.PI;

class Heap { // gathers simple shapes into one
  constructor() { this.p = []; this.n = []; this.c = []; this.m = new THREE.Matrix4() }
  add(g, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx, col = null) {
    if (g.index) g = g.toNonIndexed(); const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz)).premultiply(this.m), N = new THREE.Matrix3().getNormalMatrix(M), v = new THREE.Vector3(), P = g.attributes.position, Q = g.attributes.normal, c = col ? new THREE.Color(col) : null;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z); if (c) this.c.push(c.r, c.g, c.b) } return this;
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g }
}
const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const DOME = lathe([[1.0, 0], [1.06, .05], [1.05, .22], [.98, .45], [.82, .68], [.58, .86], [.3, .98], [.13, 1.04], [.16, 1.09], [.1, 1.15], [.05, 1.2], [.09, 1.27], [.03, 1.36], [.0, 1.5]], 28);
const PILL = lathe([[.2, 0], [.2, .16], [.14, .24], [.13, .5], [.16, .56], [.13, .62], [.115, 1.5], [.15, 1.56], [.12, 1.62], [.12, 1.86], [.2, 1.96], [.2, 2.05]], 12);
const EAVE = lathe([[1.0, .1], [1.42, -.08], [1.42, -.03], [1.0, .2]], 8);

const MAKE = {
  chhatri(h, a, S, r) { // eight pillars, a sloping eave and a dome
    h.add(lathe([[0, .0], [1.95, 0], [1.95, .2], [1.75, .24], [1.75, .5], [1.62, .55], [0, .55]], 8), 0, -.1, 0, PI / 8); for (let k = 0; k < 8; k++) { const t = k * PI / 4 + PI / 8, x = Math.sin(t) * 1.32, z = Math.cos(t) * 1.32; h.add(PILL, x, .44, z); S(x, z, .2, 3); const u = t + PI / 8; h.add(box(1.0, .2, .2), Math.sin(u) * 1.22, 2.56, Math.cos(u) * 1.22, u); for (const e of [-.3, .3]) h.add(box(.34, .1, .16), Math.sin(u) * 1.22 + Math.cos(u) * e, 2.42 - 0, Math.cos(u) * 1.22 - Math.sin(u) * e, u, 0, e > 0 ? .7 : -.7) }
    h.add(EAVE, 0, 2.68, 0, PI / 8, 0, 0, 1.25, 1.1, 1.25); h.add(lathe([[0, 0], [1.28, 0], [1.28, .22], [1.12, .26], [1.12, .42], [0, .42]], 8), 0, 2.72, 0, PI / 8); h.add(DOME, 0, 3.1, 0, 0, 0, 0, 1.06, 1.02, 1.06);
  },
  ghat(h, a, S) { for (let k = 0; k < 9; k++) h.add(box(13 - .0 * k, .3, .62), 0, 1.15 - k * .27, k * .5 - 2.6); for (const e of [-1, 1]) { h.add(box(1.1, 1.7, 1.1), e * 7, .9, -2.5); h.add(DOME, e * 7, 1.75, -2.5, 0, 0, 0, .48); h.add(box(.7, .5, 4.6), e * 6.8, .35, -.2, 0, .5); S(e * 7, -2.5, .75, 2) } },
  gate(h, a, S, r) { // a tall pointed arch between two bastions
    const arch = new THREE.Shape(); arch.moveTo(-3.4, 0); arch.lineTo(3.4, 0); arch.lineTo(3.4, 7.2); arch.lineTo(-3.4, 7.2); const hole = new THREE.Path(); hole.moveTo(-1.6, 0); hole.lineTo(-1.6, 3.2); hole.quadraticCurveTo(-1.55, 4.7, 0, 5.5); hole.quadraticCurveTo(1.55, 4.7, 1.6, 3.2); hole.lineTo(1.6, 0); arch.holes.push(hole); h.add(new THREE.ExtrudeGeometry(arch, { depth: 2, bevelEnabled: false, curveSegments: 10 }), 0, -.4, -1);
    const fr = new THREE.Shape(); fr.moveTo(-2.3, 0); fr.lineTo(2.3, 0); fr.lineTo(2.3, 6.2); fr.lineTo(-2.3, 6.2); fr.holes.push(hole); h.add(new THREE.ExtrudeGeometry(fr, { depth: .25, bevelEnabled: false, curveSegments: 10 }), 0, -.4, 1); h.add(new THREE.ExtrudeGeometry(fr, { depth: .25, bevelEnabled: false, curveSegments: 10 }), 0, -.4, -1.25);
    for (const e of [-1, 1]) { h.add(lathe([[2.5, 0], [2.2, 1], [1.95, 5.6], [2.15, 5.9], [2.15, 6.3], [1.9, 6.4], [1.9, 7.0], [0, 7.0]], 20), e * 4.9, -.4, 0); S(e * 4.9, 0, 2.4, 8); S(e * 2.6, 0, 1.1, 8); for (let k = 0; k < 10; k++) { if (r() < .3) continue; const t = k * PI / 5; h.add(box(.62, .8, .3), e * 4.9 + Math.sin(t) * 1.85, 6.9, Math.cos(t) * 1.85, t) } h.add(PILL, e * 1.9, 6.4, .5, 0, 0, 0, .7) } for (let k = 0; k < 7; k++) if (k !== 2 && k !== 5) h.add(box(.62, .8, .4), -2.7 + k * .9, 7.1, .75);
  },
  wall(h, len, S, r) { let H = 3.4; const n = Math.round(len / 1.2); for (let k = 0; k < n; k++) { H = Math.max(.7, Math.min(4.4, H + (r() - .54) * 1.7)); const x = (k - n / 2) * 1.2; h.add(box(1.24, H + .8, 1.1 + .08 * r()), x, H / 2 - .4, (r() - .5) * .08); if (H > 2.6 && r() < .6) h.add(box(.6, .75, .5), x, H + .35, .2); S(x, 0, .8, H); if (H < 1.8) for (let j = 0; j < 3; j++) h.add(box(.6, .42, .5), x + (r() - .5) * 2, .1, .9 + r() * 1.6, r() * 3, r() * .6, r() * .6) } },
  pillar(h, a, S, r) { h.add(box(1, .5, 1), 0, .1, 0); h.add(lathe([[.36, .3], [.36, .5], [.27, .6], [.24, 3], [.3, 3.1], [.24, 3.2]], 14)); S(0, 0, .5, 3); h.add(lathe([[.24, 0], [.22, 1.6], [0, 1.6]], 14), 1.6, .15, .8, 1, PI / 2) },
};
export function ruin(list, H, lvl, solid) {
  const h = new Heap(), r = rnd(9); for (const [k, x, z, ry, a = 1] of list) { const s = k === 'chhatri' ? a : 1, y = Math.max(H(x, z), k === 'ghat' ? lvl - .5 : -99); h.m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s)); const c = Math.cos(ry), q = Math.sin(ry); MAKE[k](h, a, (u, v, rad, ht) => solid.push({ x: x + (u * c + v * q) * s, z: z + (-u * q + v * c) * s, c: rad * s, h: ht * s }), r) } return h.geo();
}
export function camp([x, z, ry], H, solid) {
  const h = new Heap(); h.m.compose(new THREE.Vector3(x, H(x, z), z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1)); const C = '#4c553c', D = '#2c3024', K = '#16181a', W = '#6d5334';
  // canvas tent
  const t = new THREE.Shape(); t.moveTo(-1.5, 0); t.lineTo(1.5, 0); t.lineTo(1.35, .9); t.lineTo(0, 2); t.lineTo(-1.35, .9); h.add(new THREE.ExtrudeGeometry(t, { depth: 3.2, bevelEnabled: false }), -4, 0, -2, .3, 0, 0, 1, 1, 1, '#5d5a40'); h.add(box(.9, 1.5, .05), -3.05, .75, 1.08, .3, 0, 0, 1, 1, 1, '#1b1a14');
  // jeep
  h.add(box(1.6, .5, 3.6), 1, .75, 0, 0, 0, 0, 1, 1, 1, C); h.add(box(1.5, .35, 1.2), 1, 1.12, 1.1, 0, 0, 0, 1, 1, 1, C); h.add(box(1.5, .06, .7), 1, 1.65, .55, 0, -1.25, 0, 1, 1, 1, '#8fa3a8'); h.add(box(1.56, .9, 1.9), 1, 1.45, -.8, 0, 0, 0, 1, 1, 1, D); for (const e of [-1, 1]) for (const f of [-1.15, 1.15]) h.add(new THREE.CylinderGeometry(.4, .4, .28, 20), 1 + e * .75, .4, f, 0, 0, PI / 2, 1, 1, 1, K); for (const e of [-.55, .55]) h.add(new THREE.SphereGeometry(.13, 12, 8), 1 + e, 1.0, 1.72, 0, 0, 0, 1, 1, .5, '#e8e2c8'); h.add(box(1.3, .25, .05), 1, .95, 1.83, 0, 0, 0, 1, 1, 1, K);
  for (const [a, b, c, s] of [[-1.2, 1.6, .2, .6], [-1.9, 1.9, .9, .5], [-1.3, 1.7, .5, .45]]) h.add(box(s * 1.4, s, s), a, s / 2 + (s === .45 ? .6 : 0), b, c, 0, 0, 1, 1, 1, W); // crates
  for (let k = 0; k < 7; k++) h.add(new THREE.CylinderGeometry(.05, .06, .8, 7), -.6, .1, 3.4, k * .9, 0, 1.45, 1, 1, 1, '#2a211b');
  const m = new THREE.Mesh(h.geo(), mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), null, 'camp')); m.castShadow = m.receiveShadow = true; const c = Math.cos(ry), q = Math.sin(ry); for (const [u, v, r] of [[-3.6, -.4, 1.8], [1, 1, 1.1], [1, -1, 1.1]]) solid.push({ x: x + u * c + v * q, z: z - u * q + v * c, c: r, h: 2 }); return m;
}
