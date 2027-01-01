// The picture of the loose crates and barrels. Where they are is worked out in js/bodies.js
import * as THREE from 'three';
import { bin, merge, materials } from './world.js?v=3';
import { ITEMS } from './config/loose.js?v=3';
const M4 = THREE.Matrix4, V3 = THREE.Vector3, Q4 = THREE.Quaternion, _m = new M4(), _p = new V3(), _q = new Q4(), _s = new V3(1, 1, 1);
export class Things {
  static async make(V, root) {
    const t = new Things(), P = await bin('props-fort'), M = await materials(); t.V = V; t.of = {}; for (const k in ITEMS) { const L = t.of[k] = { at: V.loose.filter(o => o.kind === k), M: [] }, C = P.c.filter(c => c.n === k), box = new THREE.Box3(), G = C.map(c => merge([[c]])); for (const g of G) { g.computeBoundingBox(); box.union(g.boundingBox) } const H = ITEMS[k].half, size = box.getSize(new V3()), mid = box.getCenter(new V3()), fit = new M4().makeScale(H[0] * 2 / size.x, H[1] * 2 / size.y, H[2] * 2 / size.z).multiply(new M4().makeTranslation(-mid.x, -mid.y, -mid.z)); G.forEach((g, i) => { g.applyMatrix4(fit); const o = new THREE.InstancedMesh(g, M[C[i].m] || M.enamel, L.at.length); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; root.add(o); L.M.push(o) }) } t.still(); return t
  }
  put(L, i, p, q) { _m.compose(_p.set(...p), _q.set(...q), _s); for (const o of L.M) o.setMatrixAt(i, _m) }
  still() { for (const k in this.of) { const L = this.of[k]; L.at.forEach((o, i) => { o.slot = i; this.put(L, i, [o.x, o.y, o.z], o.w) }); for (const o of L.M) o.instanceMatrix.needsUpdate = true } this.moved = new Set() }
  // B: the bodies, or null while they are not there
  frame(B) { if (!B) return; for (const I of B.items) { const mv = I.p !== I.p1; if (!mv && !this.moved.has(I)) continue; if (mv) this.moved.add(I); else this.moved.delete(I); const L = this.of[I.o.kind]; this.put(L, I.o.slot, ...B.at(I)); for (const o of L.M) o.instanceMatrix.needsUpdate = true } }
}
