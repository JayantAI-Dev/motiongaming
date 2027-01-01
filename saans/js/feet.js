// The soft dark place under whatever stands on the ground: jeeps and their wheels, people, crates, bags, houses. Flat pieces that follow the ground and darken what is drawn on it.
import * as THREE from 'three';
import { FEET as F } from './config/light.js?v=3';
const hyp = Math.hypot;
export class Feet {
  constructor(scene, V, HT, u) {
    const n = 10, g = new THREE.InstancedBufferGeometry(), P = [], I = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) P.push(i / n * 2 - 1, 0, j / n * 2 - 1); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2) } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    const at = (k, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(F.max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a }; this.p = at('iP', 4); this.s = at('iS', 4); g.instanceCount = 0; this.V = V; this.g = g;
    const m = new THREE.ShaderMaterial({ uniforms: { uH: u.uH, uS: u.uS }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `${HT} attribute vec4 iP, iS; varying vec2 q; varying vec4 vS; void main(){ vec2 h = iS.xy + iS.z; q = position.xz * h; vS = iS; vec2 w = iP.xy + vec2(q.x * iP.w + q.y * iP.z, -q.x * iP.z + q.y * iP.w); gl_Position = projectionMatrix * viewMatrix * vec4(w.x, hAt(w) + .02, w.y, 1.); }`,
      fragmentShader: 'varying vec2 q; varying vec4 vS; void main(){ vec2 d = abs(q) - vS.xy; float s = length(max(d, 0.)) / vS.z, k = 1. - clamp(s, 0., 1.); gl_FragColor = vec4(vec3(1. - vS.w * k * k), 1.); }' });
    const o = this.o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; scene.add(o); this.still = []; this.at = null;
    this.stand = V.b.filter(b => b.m !== 'rock' && !b.roof && !b.thin && b.a < 14 && b.c < 14 && b.b > .15 && b.y0 < V.h(b.x, b.z) + .35 && b.y1 > V.h(b.x, b.z) + .2)
  }
  frame(eye, men, vehs) {
    const L = [], at = this.at; if (!at || hyp(at[0] - eye[0], at[1] - eye[2]) > 6) { this.at = [eye[0], eye[2]]; this.still = this.stand.map(b => [hyp(b.x - eye[0], b.z - eye[2]) - b.q, b]).filter(q => q[0] < F.reach).sort((a, b) => a[0] - b[0]).slice(0, F.max - 50).map(([, b]) => { const c = Math.max(b.a, b.c) > 1.6 ? F.house : F.box; return [b.x, b.z, b.s, b.k, b.a, b.c, c.soft, c.k] }) }
    const put = (x, z, r, c, f = 1) => L.push([x, z, Math.sin(r), Math.cos(r), c.w, c.d, c.soft, c.k * f]);
    for (const v of vehs) { if (hyp(v.x - eye[0], v.z - eye[2]) > F.reach * 2) continue; const c = F[v.k] || F.jeep, s = Math.sin(v.ry), k = Math.cos(v.ry), w = c.w * .86, d = c.d * .68; put(v.x, v.z, v.ry, c); for (const a of [-1, 1]) for (const b of [-1, 1]) put(v.x + k * w * a + s * d * b, v.z - s * w * a + k * d * b, v.ry, F.wheel) }
    for (const m of men) { const g = m.rag && m.rag.P; if (g && !m.gone) { const a = g.hips.p1, b = g.neck.p1; if (hyp(a[0] - eye[0], a[2] - eye[2]) < F.reach && a[1] - this.V.h(a[0], a[2]) < .6) put((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, Math.atan2(b[0] - a[0], b[2] - a[2]), F.down, Math.min(1, m.rag.t)); continue } if (m.hid1 || m.gone || hyp(m.x - eye[0], m.z - eye[2]) > F.reach || Math.abs(m.y - this.V.h(m.x, m.z)) > .4) continue; if (m.st === 'down') { const u = Math.min(1, (m.fl ?? 1)), r = Math.atan2(m.fx || 0, m.fz || 1); put(m.x + Math.sin(r) * .55 * u, m.z + Math.cos(r) * .55 * u, r, F.down, u) } else put(m.x, m.z, m.yaw || 0, m.low ? F.low : F.man) }
    for (const s of this.still) if (L.length < F.max) L.push(s); const n = Math.min(F.max, L.length), P = this.p.array, S = this.s.array; for (let i = 0; i < n; i++) { const l = L[i]; for (let j = 0; j < 4; j++) { P[i * 4 + j] = l[j]; S[i * 4 + j] = l[4 + j] } } this.p.needsUpdate = this.s.needsUpdate = true; this.g.instanceCount = n
  }
}
