// Wands, made from code. Origin in the middle of the grip, +y towards the tip. userData.len = distance from the grip to the tip.
import * as THREE from 'three';
const N = (x, y) => Math.sin(x * 12.9 + y * 4.1) * Math.cos(y * 23.7 - x * 7.3);
export function makeWand(wood = '#4a2a18', gem = '#7fe9ff', { len = .30, twist = 0 } = {}) {
  const g = new THREE.Group(), pos = [], uv = [], ix = [], R = 14, S = 44, L = len + .07;
  for (let i = 0; i <= S; i++) { const t = i / S, y = -.07 + L * t, w = (.0105 - .0066 * t) * (1 + .10 * Math.sin(t * 34) * (t < .3 ? 1 : .3)) + (t < .34 ? .0022 : 0), bx = Math.sin(t * 5.2) * .006 * t + (twist ? Math.sin(t * 11) * .005 * t : 0), bz = Math.cos(t * 4.1) * .005 * t; for (let k = 0; k <= R; k++) { const a = k / R * 6.2832, r = w * (1 + .07 * N(a * 2 + t * 5, t * 6)); pos.push(bx + Math.cos(a) * r, y, bz + Math.sin(a) * r); uv.push(k / R, t * 5) } }
  for (let i = 0; i < S; i++) for (let k = 0; k < R; k++) { const a = i * (R + 1) + k; ix.push(a, a + R + 1, a + 1, a + 1, a + R + 1, a + R + 2) } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(ix); G.computeVertexNormals(); const add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o };
  add(G, new THREE.MeshStandardMaterial({ color: wood, roughness: .42 })); const brass = new THREE.MeshStandardMaterial({ color: '#e0aa48', roughness: .24, metalness: 1, envMapIntensity: 1.5 });
  for (const [y, r, w] of [[-.068, .0145, .006], [.050, .0128, .0035], [.060, .0120, .0022]]) { const o = add(new THREE.TorusGeometry(r, w, 8, 24), brass); o.rotation.x = Math.PI / 2; o.position.y = y } const e = pos.length - 3 * (R + 1), tx = pos[e] - .0039, tz = pos[e + 2];
  // three little claws that hold the stone
  for (let i = 0; i < 3; i++) { const a = i * 2.094, o = add(new THREE.TorusGeometry(.0125, .0017, 6, 14, 2.5), brass); o.position.set(tx, len + .008, tz); o.rotation.set(0, a, .35) }
  const stone = add(new THREE.OctahedronGeometry(.0115, 1), new THREE.MeshStandardMaterial({ color: gem, emissive: gem, emissiveIntensity: 3, roughness: .05, flatShading: true })); stone.position.set(tx, len + .010, tz); stone.castShadow = false; g.userData = { len: len + .01, stone, from: 0 }; return g;
}
