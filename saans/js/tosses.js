// What one throws and the knife, made here in code. Sizes in metres; the blade looks along -z
import * as THREE from 'three';
import { slices } from './guns.js?v=3';
const C = THREE.CylinderGeometry, X = THREE.BoxGeometry, W = [255, 255, 255];
export function buildToss(k, M) {
  const g = new THREE.Group(), put = (q, m, x = 0, y = 0, z = 0, c = W) => { const n = q.attributes.position.count, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a.set([...c, 255], i * 4); q.setAttribute('color', new THREE.BufferAttribute(a, 4, true)); const o = new THREE.Mesh(q, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o };
  if (k === 'knife') {
    const s = new THREE.Shape(); s.moveTo(0, .013); s.lineTo(.105, .013); s.quadraticCurveTo(.145, .010, .165, -.004); s.quadraticCurveTo(.13, -.014, .10, -.014); s.lineTo(0, -.013); s.lineTo(0, .013); put(new THREE.ExtrudeGeometry(s, { depth: .0012, bevelEnabled: true, bevelThickness: .0014, bevelSize: .0035, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -.0006).rotateY(Math.PI / 2), M.bright, 0, 0, -.008);
    put(new X(.011, .040, .008), M.metal, 0, 0, -.004); put(slices([[0, .013, -.013, .0095], [.03, .015, -.016, .0115], [.07, .013, -.014, .0105], [.105, .016, -.017, .0115], [.115, .012, -.013, .009]]), M.rub); return g
  }
  if (k === 'frag') { const L = []; for (let i = 0; i <= 30; i++) { const a = i / 30, y = -.034 + a * .068, r = .029 * Math.sqrt(Math.max(.02, 1 - (a * 2 - 1) ** 2 * .92)); L.push(new THREE.Vector2(r * (i % 6 === 0 && i && i < 30 ? .92 : 1), y)) } put(new THREE.LatheGeometry(L, 26), M.poly) } else if (k === 'smoke') { put(new C(.026, .026, .098, 24), M.poly); put(new C(.0265, .0265, .012, 24, 1, true), M.bright, 0, .022, 0); for (const y of [-.049, .049]) put(new C(.0272, .0272, .004, 24), M.metal, 0, y) } else { put(new X(.046, .070, .034), M.poly); for (let i = 0; i < 4; i++) put(new X(.030, .003, .0355), M.rub, 0, .018 - i * .009, 0); put(new C(.0016, .0016, .060, 8), M.steel, .016, .062, 0) }
  if (k !== 'decoy') { const h = k === 'frag' ? .036 : .052; put(new C(.0085, .0105, .016, 16), M.metal, 0, h + .006); put(new X(.010, .0025, .030), M.steel, 0, h + .015, .012); const l = put(new X(.010, .056, .0022), M.steel, 0, h - .014, .031); l.rotation.x = -.08; const r = put(new THREE.TorusGeometry(.0105, .0011, 8, 22), M.bright, .017, h + .004, 0); r.rotation.y = 1.2 } return g
}
