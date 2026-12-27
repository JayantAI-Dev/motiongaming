// Air over the whole wing, seen from above: a small real fluid. People stir it, gulal is thrown into it, and the light beams show it.
import * as THREE from 'three';
import { U, rt } from './gfx.js?v=1';
export class Fluid {
  constructor(g, W, D) {
    this.g = g; const k = g.q > 1 ? 6 : 4, w = W * k, h = D * k; this.V = [rt(w, h), rt(w, h)]; this.D = [rt(w, h), rt(w, h)]; this.p = [rt(w, h), rt(w, h)]; this.div = rt(w, h); const px = { value: new THREE.Vector2(1 / w, 1 / h) }, u = v => ({ value: v }), P = g.P; this.w = [W, D]; this.pts = Array.from({ length: 8 }, () => new THREE.Vector4()); this.vel = Array.from({ length: 8 }, () => new THREE.Vector4());
    this.adv = P({ t: u(null), v: u(null), dt: u(.016), size: u(new THREE.Vector2(W, D)), fade: u(1), rest: u(new THREE.Vector4()), pt: u(this.pts), vl: u(this.vel), uT: U.uT, grainT: U.grainT }, `uniform sampler2D t, v, grainT; uniform float dt, fade, uT; uniform vec2 size; uniform vec4 rest; uniform vec4 pt[8], vl[8]; void main(){ vec4 c = texture2D(t, vUv - texture2D(v, vUv).xy * dt / size); vec4 r = rest; if (rest.x > 0.) r.x = .55 + texture2D(grainT, vUv * size * .045 + uT * .002).b * .9; c = mix(r, c, exp(-dt * vec4(fade, rest.x > 0. ? .16 : fade, fade, fade))); for (int i = 0; i < 8; i++) { vec2 d = vUv * size - pt[i].xy; float k = exp(-dot(d, d) / pt[i].z) * pt[i].w; c += vl[i] * k; } gl_FragColor = clamp(c, vec4(-6.), vec4(6.)); }`);
    this.dv = P({ t: u(null), px }, `uniform sampler2D t; uniform vec2 px; void main(){ gl_FragColor = vec4(.5 * (texture2D(t, vUv + vec2(px.x, 0.)).x - texture2D(t, vUv - vec2(px.x, 0.)).x + texture2D(t, vUv + vec2(0., px.y)).y - texture2D(t, vUv - vec2(0., px.y)).y)); }`);
    this.jac = P({ t: u(null), b: u(this.div.texture), px }, `uniform sampler2D t, b; uniform vec2 px; void main(){ gl_FragColor = vec4((texture2D(t, vUv + vec2(px.x, 0.)).x + texture2D(t, vUv - vec2(px.x, 0.)).x + texture2D(t, vUv + vec2(0., px.y)).x + texture2D(t, vUv - vec2(0., px.y)).x - texture2D(b, vUv).x) * .25); }`);
    this.sub = P({ t: u(null), p: u(null), px, idT: U.idT }, `uniform sampler2D t, p, idT; uniform vec2 px; void main(){ vec2 v = texture2D(t, vUv).xy - .5 * vec2(texture2D(p, vUv + vec2(px.x, 0.)).x - texture2D(p, vUv - vec2(px.x, 0.)).x, texture2D(p, vUv + vec2(0., px.y)).x - texture2D(p, vUv - vec2(0., px.y)).x); gl_FragColor = vec4(v * (1. - texture2D(idT, vUv).g), 0., 1.); }`); this.q = []; this.t = 0; const r = g.r; for (const o of [...this.V, ...this.p, this.div]) { r.setRenderTarget(o); r.setClearColor(0, 1); r.clear() } r.setClearColor(0x808080, 1); for (const o of this.D) { r.setRenderTarget(o); r.setClearColor(new THREE.Color(1, 0, 0), 1); r.clear() } r.setClearColor(0, 1); r.setRenderTarget(null);
  }
  // push the air at x, z with speed vx, vz; dye = pink powder
  stir(x, z, vx, vz, R = .12, dye = 0) { if (this.q.length < 8) this.q.push([x, z, vx, vz, R, dye]) }
  splat(dye) { for (let i = 0; i < 8; i++) { const s = this.q[i]; this.pts[i].set(0, 0, 1, 0); if (s) { this.pts[i].set(s[0], s[1], s[4], 1); if (dye) this.vel[i].set(0, s[5], 0, 0); else this.vel[i].set(s[2], s[3], 0, 0) } } }
  step(dt) {
    const g = this.g, A = this.adv.uniforms; dt = Math.min(dt, .033); this.splat(0); A.v.value = this.V[0].texture; A.dt.value = dt; A.fade.value = .9; A.rest.value.set(0, 0, 0, 0); g.pass(this.adv, this.V[1], this.V[0]); g.pass(this.dv, this.div, this.V[1]); for (let i = 0; i < (g.q > 1 ? 10 : 6); i++) { g.pass(this.jac, this.p[1], this.p[0]); this.p.reverse() } this.sub.uniforms.p.value = this.p[0].texture; g.pass(this.sub, this.V[0], this.V[1]);
    this.splat(1); A.v.value = this.V[0].texture; A.fade.value = .05; A.rest.value.set(1, 0, 0, 0); g.pass(this.adv, this.D[1], this.D[0]); this.D.reverse(); U.dustT.value = this.D[0].texture; this.q.length = 0;
  }
  free() { for (const o of [...this.V, ...this.D, ...this.p, this.div]) o.dispose(); for (const m of [this.adv, this.dv, this.jac, this.sub]) m.dispose() }
}
