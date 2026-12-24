// Spray, petals, sparks and fireworks: one pool of points thrown by the graphics card. Plus the rain.
import * as THREE from 'three';
import { AIR } from './gfx.js?v=2';
import { LPX } from './land.js?v=2';
export class Fx {
  constructor(g) {
    const N = this.N = g.q > 1 ? 5200 : 3200; this.i = 0; const G = this.geo = new THREE.BufferGeometry(); this.a = new Float32Array(N * 3); this.v = new Float32Array(N * 4); this.c = new Float32Array(N * 4); this.k = new Float32Array(N * 4).fill(-99); const A = (n, a, s) => { const b = new THREE.BufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); G.setAttribute(n, b); return b }; this.at = [A('position', this.a, 3), A('vel', this.v, 4), A('col', this.c, 4), A('tm', this.k, 4)];
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: AIR.uT, px: LPX }, vertexShader: `attribute vec4 vel, col, tm; varying vec4 vc; uniform float uT, px; void main(){ float t = uT - tm.x, k = t / tm.y; vec3 p = position + vel.xyz * (vel.w > 0. ? (1. - exp(-t * vel.w)) / vel.w : t); p.y -= .5 * tm.z * t * t; vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float on = step(0., k) * step(k, 1.) * step(-.05, p.y); gl_PointSize = on * clamp(px * tm.w * (.6 + .7 * k) / -mv.z, 1.5, 120.); vc = vec4(col.rgb, col.a); float f = smoothstep(0., .06, k) * (1. - k * k); vc *= f; if (on < .5) gl_Position = vec4(9., 9., 9., 1.); }`,
      fragmentShader: 'varying vec4 vc; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .25, d); gl_FragColor = vc * a; }' }); const P = this.o = new THREE.Points(G, this.m); P.frustumCulled = false; P.renderOrder = 8; g.scene.add(P); this.lo = N; this.hi = 0;
  }
  // col = premultiplied light, al = how solid (0 = pure glow)
  put(x, y, z, vx, vy, vz, col, al, life, size, grav = 9.8, drag = 0, delay = 0) { const i = this.i = (this.i + 1) % this.N; this.a.set([x, y, z], i * 3); this.v.set([vx, vy, vz, drag], i * 4); this.c.set([col[0], col[1], col[2], al], i * 4); this.k.set([AIR.uT.value + delay, life, grav, size], i * 4); this.dirty = true }
  flush() { if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false } }
  clear() { this.k.fill(-99); this.dirty = true }
  burst(x, y, z, col, n = 70, sp = 9) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), q = sp * (.75 + Math.random() * .3); this.put(x, y, z, Math.cos(a) * r * q, u * q, Math.sin(a) * r * q, col.map(v => v * (1.5 + Math.random() * 2)), 0, 1.3 + Math.random() * .9, .30, 3.2, 1.6) } }
}
export function makeRain(g) {
  const n = g.q > 1 ? 2600 : 1500, p = new Float32Array(n * 6), k = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y, z], i * 6); k[i * 2 + 1] = 1 } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('k', new THREE.BufferAttribute(k, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: AIR.uT, c: { value: new THREE.Vector3() }, dv: { value: new THREE.Vector3() } }, vertexShader: 'attribute float k; uniform float uT; uniform vec3 c, dv; varying float a; void main(){ vec3 b = vec3(34., 20., 34.); vec3 v = vec3(1.6, -17., .5); vec3 w = position * b + v * uT; w = c + mod(w - c, b) - b * .5; w -= (v - dv) * k * .026; vec4 mv = viewMatrix * vec4(w, 1.); a = (1. - k * .8) * .28 * smoothstep(18., 5., -mv.z) * smoothstep(.6, 2.5, -mv.z) * step(0., w.y); gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(vec3(.85, .92, .95), a); }' });
  const o = new THREE.LineSegments(G, m); o.frustumCulled = false; o.renderOrder = 9; g.scene.add(o); return o;
}
