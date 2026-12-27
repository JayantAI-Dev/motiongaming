// A small live fluid: magic smoke that swirls where spells fly. Two-dimensional stable fluids on the graphics card, in screen space.
import * as THREE from 'three';
const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', H = 'precision highp float; varying vec2 u; uniform vec2 px; ';
const FS = {
  splat: H + 'uniform sampler2D a; uniform vec2 at, to; uniform vec3 c; uniform float r, asp; void main(){ vec2 d = u - to, l = to - at; d.x *= asp; l.x *= asp; vec2 q = u - at; q.x *= asp; float h = clamp(dot(q, l) / max(dot(l, l), 1e-7), 0., 1.); q -= l * h; gl_FragColor = vec4(texture2D(a, u).xyz + exp(-dot(q, q) / r) * c, 1.); }',
  move: H + 'uniform sampler2D v, a; uniform float dt, k, asp; void main(){ vec2 p = u - dt * texture2D(v, u).xy * vec2(1. / asp, 1.); gl_FragColor = vec4(texture2D(a, p).xyz / (1. + k * dt), 1.); }',
  curl: H + 'uniform sampler2D v; void main(){ gl_FragColor = vec4(texture2D(v, u + vec2(px.x, 0.)).y - texture2D(v, u - vec2(px.x, 0.)).y - texture2D(v, u + vec2(0., px.y)).x + texture2D(v, u - vec2(0., px.y)).x, 0., 0., 1.); }',
  vort: H + 'uniform sampler2D v, a; uniform float dt; void main(){ float l = abs(texture2D(a, u - vec2(px.x, 0.)).x), r = abs(texture2D(a, u + vec2(px.x, 0.)).x), b = abs(texture2D(a, u - vec2(0., px.y)).x), t = abs(texture2D(a, u + vec2(0., px.y)).x), c = texture2D(a, u).x; vec2 f = vec2(t - b, l - r); f = f / (length(f) + 1e-4) * 9. * c; gl_FragColor = vec4(clamp(texture2D(v, u).xy + (f + vec2(0., .02)) * dt, -4., 4.), 0., 1.); }',
  div: H + 'uniform sampler2D v; void main(){ gl_FragColor = vec4(.5 * (texture2D(v, u + vec2(px.x, 0.)).x - texture2D(v, u - vec2(px.x, 0.)).x + texture2D(v, u + vec2(0., px.y)).y - texture2D(v, u - vec2(0., px.y)).y), 0., 0., 1.); }',
  jac: H + 'uniform sampler2D v, a; void main(){ gl_FragColor = vec4((texture2D(a, u - vec2(px.x, 0.)).x + texture2D(a, u + vec2(px.x, 0.)).x + texture2D(a, u - vec2(0., px.y)).x + texture2D(a, u + vec2(0., px.y)).x - texture2D(v, u).x) * .25, 0., 0., 1.); }',
  grad: H + 'uniform sampler2D v, a; void main(){ gl_FragColor = vec4(texture2D(v, u).xy - .5 * vec2(texture2D(a, u + vec2(px.x, 0.)).x - texture2D(a, u - vec2(px.x, 0.)).x, texture2D(a, u + vec2(0., px.y)).x - texture2D(a, u - vec2(0., px.y)).x), 0., 1.); }',
};
export class Fluid {
  constructor(r, sim = 96, dye = 320) {
    this.r = r; this.sim = sim; this.dyeN = dye; this.sc = new THREE.Scene(); this.cam = new THREE.Camera(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q); this.m = {}; this.asp = 1; this.queue = []; this.idle = 99;
    for (const k in FS) this.m[k] = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS[k], depthTest: false, depthWrite: false, uniforms: Object.fromEntries([['v', null], ['a', null], ['px', new THREE.Vector2()], ['at', new THREE.Vector2()], ['to', new THREE.Vector2()], ['c', new THREE.Vector3()], ['r', 0], ['asp', 1], ['dt', 0], ['k', 0]].map(([n, value]) => [n, { value }])) });
  }
  size(asp) {
    asp = Math.max(.4, Math.min(2.6, asp)); if (this.V && Math.abs(asp - this.asp) < .01) return; this.asp = asp; this.free(); const d = n => asp > 1 ? [Math.round(n * asp), n] : [n, Math.round(n / asp)], t = (s, f = THREE.LinearFilter) => new THREE.WebGLRenderTarget(s[0], s[1], { type: THREE.HalfFloatType, minFilter: f, magFilter: f, depthBuffer: false }); const s = this.s = d(this.sim), y = this.y = d(this.dyeN); this.V = [t(s), t(s)]; this.D = [t(y), t(y)]; this.P = [t(s), t(s)]; this.C = t(s); this.G = t(s); this.all = [...this.V, ...this.D, ...this.P, this.C, this.G]; const c = this.r.getRenderTarget(); for (const x of this.all) { this.r.setRenderTarget(x); this.r.clear() } this.r.setRenderTarget(c);
  }
  free() { if (this.all) this.all.forEach(t => t.dispose()); this.V = null }
  // colour and push along the way from a to b (0..1, y up)
  splat(ax, ay, bx, by, col, r = .0012, push = 6) { if (this.queue.length < 14) this.queue.push([ax, ay, bx, by, col.r, col.g, col.b, r, push]); this.idle = 0 }
  pass(m, to, set, sz) { const M = this.m[m], U = M.uniforms; for (const k in set) { const u = U[k]; if (u.value && u.value.isVector2) u.value.set(...set[k]); else if (u.value && u.value.isVector3) u.value.set(...set[k]); else u.value = set[k] } U.px.value.set(1 / sz[0], 1 / sz[1]); U.asp.value = this.asp; this.q.material = M; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam) }
  get tex() { return this.V ? this.D[0].texture : null }
  step(dt) {
    if (!this.V) return; this.idle += dt; if (this.idle > 5) return; dt = Math.min(dt, 1 / 30); const sw = a => a.reverse(), was = this.r.getRenderTarget(), ac = this.r.autoClear; this.r.autoClear = false; const { V, D, P, s, y } = this;
    for (const q of this.queue) { const [ax, ay, bx, by, r, g, b, w, k] = q, l = 1 / Math.max(dt, .008), vx = Math.max(-3, Math.min(3, (bx - ax) * this.asp * l)), vy = Math.max(-3, Math.min(3, (by - ay) * l)); this.pass('splat', V[1], { a: V[0].texture, at: [ax, ay], to: [bx, by], r: w, c: [vx * k * .05, vy * k * .05 + .02, 0] }, s); sw(V); this.pass('splat', D[1], { a: D[0].texture, at: [ax, ay], to: [bx, by], r: w * .6, c: [r, g, b] }, y); sw(D) } this.queue.length = 0;
    this.pass('curl', this.C, { v: V[0].texture }, s); this.pass('vort', V[1], { v: V[0].texture, a: this.C.texture, dt }, s); sw(V); this.pass('div', this.G, { v: V[0].texture }, s); for (let i = 0; i < 12; i++) { this.pass('jac', P[1], { v: this.G.texture, a: P[0].texture }, s); sw(P) } this.pass('grad', V[1], { v: V[0].texture, a: P[0].texture }, s); sw(V);
    this.pass('move', V[1], { v: V[0].texture, a: V[0].texture, dt, k: .5 }, s); sw(V); this.pass('move', D[1], { v: V[0].texture, a: D[0].texture, dt, k: 1.7 }, y); sw(D); this.r.setRenderTarget(was); this.r.autoClear = ac;
  }
}
