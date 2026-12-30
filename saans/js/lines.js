// F6: what the rules see. Yellow: ways of bullets. Green: solid boxes that a bullet can pass, blue: those it cannot, and tree trunks. Red: where a person or a vehicle can be hit.
import * as THREE from 'three';
import { STUFF } from './config/ballistics.js?v=2';
const MAX = 60000, NEAR = 45, RED = [3, .25, .15], GRN = [.3, 2.2, .5], BLU = [.35, .9, 3], YEL = [4, 3, .4], ORG = [4, 1.2, .2];
export class Lines {
  constructor(scene) { const g = this.g = new THREE.BufferGeometry(); this.P = new Float32Array(MAX * 3); this.C = new Float32Array(MAX * 3); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.C, 3).setUsage(THREE.DynamicDrawUsage)); this.o = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, depthWrite: false, transparent: true })); this.o.frustumCulled = false; this.o.renderOrder = 99; scene.add(this.o); this.ways = new Map(); this.n = 0 }
  seg(a, b, c) { const i = this.n; if (i + 2 > MAX) return; this.P.set(a, i * 3); this.P.set(b, i * 3 + 3); this.C.set(c, i * 3); this.C.set(c, i * 3 + 3); this.n += 2 }
  ball(x, y, z, r, c) { const n = 14; for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const f = j => { const w = j / n * Math.PI * 2, u = Math.cos(w) * r, v = Math.sin(w) * r; return k === 0 ? [x + u, y + v, z] : k === 1 ? [x + u, y, z + v] : [x, y + u, z + v] }; this.seg(f(i), f(i + 1), c) } }
  box(q, c) { const p = []; for (let i = 0; i < 8; i++) { const X = i & 1 ? q.a : -q.a, Y = i & 2 ? q.b : -q.b, Z = i & 4 ? q.c : -q.c; p.push([q.x + X * q.k + Z * q.s, q.y + Y, q.z - X * q.s + Z * q.k]) } for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) this.seg(p[a], p[b], c) }
  frame(h) {
    this.n = 0; const e = h.eye, W = h.V || h.S, seen = new Set(), soft = q => (STUFF[q.m]?.deep || 0) > .03 ? GRN : BLU; for (const b of h.bul) { let w = this.ways.get(b); if (!w) { w = [e.slice()]; this.ways.set(b, w) } const l = w[w.length - 1], p = b.p; if (Math.hypot(l[0] - p[0], l[1] - p[1], l[2] - p[2]) > .01) w.push(p.slice()); if (this.ways.size > 24) this.ways.delete(this.ways.keys().next().value) }
    for (const w of this.ways.values()) for (let i = 1; i < w.length; i++) { this.seg(w[i - 1], w[i], YEL); if (i === w.length - 1) this.ball(...w[i], .08, ORG) }
    const near = q => Math.hypot(q.x - e[0], q.z - e[2]) < NEAR; if (W.G) { for (const c of W.G) { for (const q of c.b) if (!seen.has(q) && (seen.add(q), near(q))) this.box(q, soft(q)); for (const q of c.t) if (!seen.has(q) && (seen.add(q), near(q))) this.box({ x: q.x, y: q.y + q.h * .4, z: q.z, a: q.r, b: q.h * .4, c: q.r, s: 0, k: 1 }, BLU) } } else for (const q of W.b || []) this.box(q, soft(q));
    for (const m of h.men) if (m.st !== 'down') for (const c of h.body(m)) this.ball(c[0], c[1], c[2], c[3], c[4] ? ORG : RED); for (const V of h.vehs || (h.veh ? [h.veh] : [])) for (const [f, y, r, x] of V.k === 'jeep' ? [[1.45, .95, .85, 1], [-.6, 1.1, 1, 0]] : [[3, 1.25, 1.15, 1], [.2, 1.9, 1.45, 0], [-2.4, 1.9, 1.5, 0]]) this.ball(V.x + V.dx * f, V.y + y, V.z + V.dz * f, r, x ? ORG : RED)
    this.g.setDrawRange(0, this.n); this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true
  }
  free() { this.o.removeFromParent(); this.g.dispose(); this.o.material.dispose() }
}
