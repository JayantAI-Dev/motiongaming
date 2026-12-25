// The bow (horn and wood, painted, its limbs really bend), the arrow and the quiver.
import * as THREE from 'three';
import { mat } from './gfx.js?v=1';
import { canvasTex } from './geo.js?v=1';
export const BOWS = [
  { id: 'mitti', name: 'Clay Bow', stars: 0, note: 'Mango wood, tied with red thread. Yours since you were eight.', c: ['#8a5228', '#5c3318', '#c5322f'], steady: 1 },
  { id: 'neem', name: 'Peacock', stars: 6, note: 'Painted by the village. Your aim rests a little longer.', c: ['#0e6f78', '#0a4350', '#e8b23c'], steady: 1.12 },
  { id: 'sher', name: 'Tiger', stars: 13, note: 'Zorawar’s old war bow. Draws faster.', c: ['#d9781c', '#241510', '#f3d9a0'], steady: 1.12, quick: 1.18 },
  { id: 'chand', name: 'Moon', stars: 21, note: 'Silver and night blue. Wind pushes the arrow less.', c: ['#2a3672', '#161b40', '#dfe6f2'], steady: 1.2, quick: 1.18, wind: .85 },
  { id: 'suraj', name: 'Sun Bow', stars: 30, note: 'The royal bow of Amargarh.', c: ['#e0a12c', '#8d1a2a', '#fff0c0'], steady: 1.3, quick: 1.25, wind: .8, metal: .75 },
];
const NS = 18, NR = 8, L = .66;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Bow {
  constructor(kind = BOWS[0]) {
    this.o = new THREE.Group(); const n = (NS + 1) * (NR + 1); this.limb = [1, -1].map(s => { const g = new THREE.BufferGeometry(), ix = [], uv = []; for (let i = 0; i <= NS; i++) for (let j = 0; j <= NR; j++) { uv.push(j / NR, i / NS); if (i < NS && j < NR) { const a = i * (NR + 1) + j, b = a + NR + 1; s > 0 ? ix.push(a, a + 1, b, b, a + 1, b + 1) : ix.push(a, b, a + 1, b, b + 1, a + 1) } } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const m = new THREE.Mesh(g, null); m.frustumCulled = false; m.castShadow = true; this.o.add(m); return m });
    this.grip = new THREE.Mesh(new THREE.CylinderGeometry(.0165, .0165, .13, 14), null); this.grip.scale.z = 1.25; this.grip.castShadow = true; this.o.add(this.grip); this.sM = mat(new THREE.MeshStandardMaterial({ color: '#efe4cc', roughness: .8 }), null, 'air'); this.str = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.0018, .0018, 1, 5), this.sM); m.frustumCulled = false; this.o.add(m); return m }); this.nock = V(0, 0, -.17); this.tip = [V(), V()]; this.skin(kind); this.bend(0, null);
  }
  skin(k) {
    this.kind = k; const [a, b, c] = k.c; const t = canvasTex(256, 1024, (g, w, h) => {
      g.fillStyle = a; g.fillRect(0, 0, w, h); const d = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }; g.fillStyle = b; g.fillRect(0, h - 130, w, 130); g.fillRect(0, 0, w, 120); for (const y of [h - 136, h - 118, 116, 98]) { g.fillStyle = c; g.fillRect(0, y, w, 7) }
      if (k.id === 'sher') { g.fillStyle = b; for (let y = 150; y < 880; y += 58) { g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(w * .5, y + 46, w, y + 4); g.lineTo(w, y + 20); g.quadraticCurveTo(w * .5, y + 60, 0, y + 26); g.fill() } }
      else for (let y = 170; y < 880; y += 74) for (let i = 0; i < 4; i++) { const x = i * 64 + (Math.floor(y / 74) % 2) * 32 + 16; for (let p = 0; p < 6; p++) d(x + Math.cos(p * 1.047) * 13, y + Math.sin(p * 1.047) * 13, 7, k.id === 'neem' ? (p % 2 ? '#58c4a0' : c) : c); d(x, y, 6, b) }
    }); const M = o => mat(new THREE.MeshStandardMaterial(o), null, 'air'); if (this.m) { this.m.map.dispose(); this.m.dispose(); this.gm.dispose() } this.m = M({ map: t, roughness: k.metal ? .28 : .36, metalness: k.metal || 0, envMapIntensity: 1.2 }); this.gm = M({ color: b, roughness: .75 }); for (const l of this.limb) l.material = this.m; this.grip.material = this.gm;
  }
  // d: how far it is drawn 0..1 ; nock: where the string is held, in the bow's own space (or null for a straight string); buzz: string still humming
  bend(d, nock, buzz = 0) {
    this.limb.forEach((m, k) => {
      const s = k ? -1 : 1, P = m.geometry.attributes.position.array, N = m.geometry.attributes.normal.array; let y = .055, z = .004, th = .10; const ds = L / NS; let q = 0; for (let i = 0; i <= NS; i++) {
        const u = i / NS, bell = Math.sin(Math.min(1, u / .72) * Math.PI); th = .06 + .78 * Math.min(1, u / .42) ** 1.3 - 1.75 * Math.max(0, (u - .56) / .44) ** 1.25 + d * (.62 * Math.min(1, u * 1.5)); if (i) { y += Math.cos(th) * ds; z -= Math.sin(th) * ds } const w = .0165 * (1 - .52 * u) * (u > .93 ? 1.15 : 1), h = .0115 * (1 - .42 * u) * (1 + .15 * bell); const ny = Math.cos(th), nz = -Math.sin(th);
        for (let j = 0; j <= NR; j++) { const a = j / NR * Math.PI * 2, cx = Math.cos(a) * w, cz = Math.sin(a) * h; P[q] = cx; P[q + 1] = s * (y - nz * cz); P[q + 2] = z + ny * cz; N[q] = Math.cos(a) * .8; N[q + 1] = -s * nz * Math.sin(a); N[q + 2] = ny * Math.sin(a); q += 3 }
        if (i === NS - 1) this.tip[k].set(0, s * y, z);
      } m.geometry.attributes.position.needsUpdate = m.geometry.attributes.normal.needsUpdate = true;
    }); const n = nock ? this.nock.copy(nock) : this.nock.set(buzz * .012, 0, this.tip[0].z); this.str.forEach((m, k) => { const t = this.tip[k]; m.position.copy(t).add(n).multiplyScalar(.5); m.scale.y = t.distanceTo(n); m.quaternion.setFromUnitVectors(UP, _a.copy(t).sub(n).normalize()) });
  }
  get brace() { return this.tip[0].z }
}
const UP = V(0, 1, 0), _a = V();
let AG = null; const FC = {};
export const ALEN = .80;
// an arrow points along +z; its origin is the nock
export function makeArrow(col = '#c5322f', fire = false) {
  if (!AG) { const sh = new THREE.CylinderGeometry(.0042, .0042, ALEN - .03, 7).rotateX(Math.PI / 2).translate(0, 0, ALEN / 2 - .015), tp = new THREE.ConeGeometry(.0085, .045, 8).rotateX(Math.PI / 2).translate(0, 0, ALEN - .012), nk = new THREE.CylinderGeometry(.0055, .0055, .02, 7).rotateX(Math.PI / 2), f = new THREE.BufferGeometry(), p = [], ix = []; for (let k = 0; k < 3; k++) { const a = k * 2.094 + 1.57, c = Math.cos(a), s = Math.sin(a), o = p.length / 3; [[.004, .03], [.026, .045], [.030, .10], [.016, .155], [.004, .175]].forEach(([r, z]) => p.push(c * r, s * r, z)); ix.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 3, o + 4) } f.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); f.setIndex(ix); f.computeVertexNormals(); const M = o => mat(new THREE.MeshStandardMaterial(o), null, 'air'); AG = { sh, tp, nk, f, wood: M({ color: '#c99a5e', roughness: .6 }), steel: M({ color: '#cfd6dd', metalness: .9, roughness: .3 }), rag: M({ color: '#5a2c12', roughness: 1 }), wrap: new THREE.SphereGeometry(.022, 10, 8).scale(1, 1, 2.1).translate(0, 0, ALEN - .06) } }
  FC[col] = FC[col] || mat(new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, roughness: .8 }), null, 'air'); const o = new THREE.Group(); for (const [g, m] of [[AG.sh, AG.wood], [AG.tp, AG.steel], [AG.nk, FC[col]], [AG.f, FC[col]]]) { const x = new THREE.Mesh(g, m); x.castShadow = g === AG.sh; o.add(x) } if (fire) o.add(new THREE.Mesh(AG.wrap, AG.rag)); o.userData.fire = fire; return o;
}
export function makeQuiver(col = '#7a2c1d', fl = '#c5322f') {
  const o = new THREE.Group(), t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = '#e2a93c'; for (const y of [0, 22, 210, 236]) g.fillRect(0, y, w, 9); for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(32 + i * 64 + Math.cos(k * 1.047) * 15, 120 + Math.sin(k * 1.047) * 15, 8, 0, 7); g.fill() } }), M = mat(new THREE.MeshStandardMaterial({ map: t, roughness: .7, side: THREE.DoubleSide }), null, 'air'); const c = new THREE.Mesh(new THREE.CylinderGeometry(.055, .040, .46, 16, 1, true).translate(0, .23, 0), M); c.castShadow = true; o.add(c); const b = new THREE.Mesh(new THREE.SphereGeometry(.041, 14, 8), M); o.add(b); o.userData.arrows = [];
  for (let i = 0; i < 7; i++) { const a = makeArrow(i % 3 ? fl : '#f3e3c0'); const q = i * 2.4, r = i ? .028 : 0; a.rotation.x = Math.PI / 2; a.position.set(Math.cos(q) * r, .70 + (i % 3) * .018, Math.sin(q) * r); a.rotation.z = q; o.add(a); o.userData.arrows.push(a) } return o;
}
