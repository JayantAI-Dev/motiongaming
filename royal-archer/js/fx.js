// Dust, colour powder, sparks, petals and fireworks (one pool of points thrown by the graphics card), and living flames.
import * as THREE from 'three';
import { AIR } from './gfx.js?v=1';
export const PX = { value: 900 };        // pixels per unit at one metre
export class Fx {
  constructor(g) {
    const N = this.N = g.q > 1 ? 5200 : 3200; this.i = 0; const G = this.geo = new THREE.BufferGeometry(); this.a = new Float32Array(N * 3); this.v = new Float32Array(N * 4); this.c = new Float32Array(N * 4); this.k = new Float32Array(N * 4).fill(-99); const A = (n, a, s) => { const b = new THREE.BufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); G.setAttribute(n, b); return b }; this.at = [A('position', this.a, 3), A('vel', this.v, 4), A('col', this.c, 4), A('tm', this.k, 4)];
    this.wind = { value: 0 };
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: AIR.uT, px: PX, wind: this.wind }, vertexShader: `attribute vec4 vel, col, tm; varying vec4 vc; uniform float uT, px, wind; void main(){ float t = uT - tm.x, k = t / tm.y; vec3 p = position + vel.xyz * (vel.w > 0. ? (1. - exp(-t * vel.w)) / vel.w : t); p.y -= .5 * tm.z * t * t; p.x += wind * t * t * step(.5, vel.w) * .5; vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float on = step(0., k) * step(k, 1.); gl_PointSize = on * clamp(px * abs(tm.w) * (.6 + .9 * k) / -mv.z, 1.5, 160.); vc = vec4(col.rgb, col.a); float f = smoothstep(0., .05, k) * (1. - k * k); vc *= f; if (on < .5) gl_Position = vec4(9., 9., 9., 1.); }`,
      fragmentShader: 'varying vec4 vc; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .2, d); gl_FragColor = vc * a; }' }); const P = this.o = new THREE.Points(G, this.m); P.frustumCulled = false; P.renderOrder = 8; g.scene.add(P);
  }
  // col = light, al = how solid (0 = pure glow)
  put(x, y, z, vx, vy, vz, col, al, life, size, grav = 9.8, drag = 0, delay = 0) { const i = this.i = (this.i + 1) % this.N; this.a.set([x, y, z], i * 3); this.v.set([vx, vy, vz, drag], i * 4); this.c.set([col[0], col[1], col[2], al], i * 4); this.k.set([AIR.uT.value + delay, life, grav, size], i * 4); this.dirty = true }
  flush() { if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false } }
  clear() { this.k.fill(-99); this.dirty = true }
  // a puff of coloured powder or dust
  puff(p, col, n = 26, sp = 1.6, size = .16, life = .9, al = .55) { const c = new THREE.Color(col); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 1.5 - .5, q = sp * (.3 + Math.random()), k = .75 + Math.random() * .4, e = al * (.5 + Math.random() * .5), b = this.bright || 1; this.put(p.x, p.y, p.z, Math.cos(a) * q, u * q + .3, Math.sin(a) * q, [c.r * k * e * b, c.g * k * e * b, c.b * k * e * b], e, life * (.6 + Math.random() * .7), size * (.6 + Math.random()), .5, 2.6) } }
  sparks(p, col, n = 20, sp = 3, life = .5, size = .035) { const c = new THREE.Color(col); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), q = sp * (.4 + Math.random()); this.put(p.x, p.y, p.z, Math.cos(a) * r * q, u * q + 1, Math.sin(a) * r * q, [c.r * 5, c.g * 5, c.b * 5], 0, life * (.5 + Math.random()), size, 7, 1) } }
  burst(x, y, z, col, n = 90, sp = 16) { const c = new THREE.Color(col); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), q = sp * (.82 + Math.random() * .22), k = 3 + Math.random() * 4; this.put(x, y, z, Math.cos(a) * r * q, u * q, Math.sin(a) * r * q, [c.r * k, c.g * k, c.b * k], 0, 1.5 + Math.random() * 1.1, .42, 3.0, 1.5) } }
  splash(p) { for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, q = .3 + Math.random() * 1.1, e = .5; this.put(p.x, p.y, p.z, Math.cos(a) * q, 1.4 + Math.random() * 2.6, Math.sin(a) * q, [.8 * e, .62 * e, .55 * e], e, .7, .05, 9.8, .3) } }
}
// flames: [x, y, z, size]. Each is a little sprite that licks upwards; lit fades a flame in
export class Flames {
  constructor(max, add = 1) {
    this.max = max; this.n = 0; const G = this.geo = new THREE.BufferGeometry(); this.p = new Float32Array(max * 3); this.s = new Float32Array(max * 2); G.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); G.setAttribute('s', new THREE.BufferAttribute(this.s, 2)); G.setDrawRange(0, 0);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: AIR.uT, px: PX, wind: { value: 0 }, gain: { value: add } }, vertexShader: `attribute vec2 s; uniform float uT, px; varying float ph, on; void main(){ vec4 mv = modelViewMatrix * vec4(position + vec3(0., s.x * .7, 0.), 1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(px * s.x * 3.6 / -mv.z, 420.); ph = fract(dot(position, vec3(1.37, 2.1, 3.7))) * 40.; on = s.y; }`,
      fragmentShader: `uniform float uT, wind, gain; varying float ph, on; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main(){ vec2 q = vec2(gl_PointCoord.x - .5, .82 - gl_PointCoord.y) * 3.2; float y = q.y; float w = (n(vec2(q.x * 1.6 + ph, y * 1.7 - uT * 3.2 + ph)) - .5) * .9 * smoothstep(-.1, 1.3, y) + wind * max(y, 0.) * .25; q.x += w; float wd = .42 * smoothstep(-.42, .05, y) * pow(max(1. - y / (1.7 + .35 * n(vec2(uT * 4., ph))), 0.), .8); float b = smoothstep(wd, wd * .15, abs(q.x)) * step(.001, wd); float core = smoothstep(wd * .7, 0., abs(q.x)) * smoothstep(1.1, .0, y); float g = exp(-dot(q - vec2(0., .3), q - vec2(0., .3)) * 1.7) * smoothstep(1.55, .9, length(gl_PointCoord - .5) * 3.1); vec3 c = b * mix(vec3(3.6, .75, .06), vec3(5., 2.6, .55), core) + g * vec3(.55, .19, .04); gl_FragColor = vec4(c * on * gain, 1.); }` });
    this.o = new THREE.Points(G, m); this.o.frustumCulled = false; this.o.renderOrder = 7; this.wind = m.uniforms.wind;
  }
  add(x, y, z, size, on = 1) { const i = this.n++; if (i >= this.max) { this.n = this.max; return 0 } this.p.set([x, y, z], i * 3); this.s.set([size, on], i * 2); this.touch(); return i }
  set(i, x, y, z, on) { this.p.set([x, y, z], i * 3); this.s[i * 2 + 1] = on; this.touch() }
  touch() { this.geo.setDrawRange(0, this.n); this.geo.attributes.position.needsUpdate = this.geo.attributes.s.needsUpdate = true }
}
