// Joins non-indexed geometries that share the same attributes into one.
import * as THREE from 'three';
export function mergeGeometries(list) {
  const keys = Object.keys(list[0].attributes), out = new THREE.BufferGeometry();
  for (const k of keys) {
    const size = list[0].attributes[k].itemSize, total = list.reduce((n, g) => n + g.attributes[k].count, 0);
    const arr = new Float32Array(total * size); let o = 0;
    for (const g of list) { const a = g.attributes[k]; for (let i = 0; i < a.count; i++) for (let c = 0; c < size; c++) arr[o++] = a.array[i * size + c] }
    out.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  out.computeBoundingSphere();
  return out;
}
