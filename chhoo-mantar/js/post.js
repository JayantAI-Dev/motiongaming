// The last step of every frame: glow, light hanging in the air around each spell, magic smoke, and film-like colour.
import * as THREE from 'three';
const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const DOWN = 'precision highp float; varying vec2 u; uniform sampler2D a; uniform vec2 px; uniform float first; vec3 s(vec2 o){ return min(texture2D(a, u + o * px).rgb, vec3(40.)); } void main(){ vec3 c = (s(vec2(-1.,-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.,1.))) * .15 + s(vec2(0.)) * .2 + (s(vec2(2.,0.)) + s(vec2(-2.,0.)) + s(vec2(0.,2.)) + s(vec2(0.,-2.))) * .05; if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.55, 2.2, l); } gl_FragColor = vec4(c, 1.); }';
const UP = 'precision highp float; varying vec2 u; uniform sampler2D a, b; uniform vec2 px; uniform float k; vec3 s(vec2 o){ return texture2D(b, u + o * px).rgb; } void main(){ vec3 c = s(vec2(0.)) * .25 + (s(vec2(1.,0.)) + s(vec2(-1.,0.)) + s(vec2(0.,1.)) + s(vec2(0.,-1.))) * .125 + (s(vec2(1.,1.)) + s(vec2(-1.,1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,-1.))) * .0625; gl_FragColor = vec4(texture2D(a, u).rgb + c * k, 1.); }';
const FIN = `precision highp float; varying vec2 u; uniform sampler2D a, b, d, z; uniform float bl, fl, t, expo, vig, sat, haze, near, far; uniform vec3 lp[4], lc[4], cp, tint; uniform mat4 inv; uniform vec3 red;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){
  vec3 dye = fl > 0. ? texture2D(d, u).rgb : vec3(0.); float ink = dot(dye, vec3(.33)); vec2 q = u; vec3 c = texture2D(a, q).rgb;
  // light scattered on its way through the air, worked out exactly along each line of sight
  vec4 p = inv * vec4(u * 2. - 1., 1., 1.); vec3 r = normalize(p.xyz / p.w - cp); float zz = texture2D(z, u).x, e = near * far / (far - zz * (far - near)); vec4 f = inv * vec4(0., 0., 1., 1.); vec3 fw = normalize(f.xyz / f.w - cp); float dist = min(e / max(.1, dot(r, fw)), 60.);
  for (int i = 0; i < 4; i++) { vec3 o = cp - lp[i]; float bb = dot(r, o), cc = dot(o, o), s = 1. / sqrt(max(0., cc - bb * bb) + .05); c += lc[i] * haze * s * (atan((dist + bb) * s) - atan(bb * s)); }
  c += dye * fl * (.75 + .5 * ink); c += texture2D(b, u).rgb * bl; c *= tint * expo; vec2 v = u - .5; c *= 1. - vig * dot(v, v) * 1.5; c = aces(c); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, sat); c = mix(c, red * (.4 + l), clamp(length(red) * smoothstep(.12, .55, dot(v, v) * 1.5), 0., .8));
  c = pow(max(c, 0.), vec3(1. / 2.2)); c += (h(u * 917. + fract(t)) - .5) * .022; gl_FragColor = vec4(c, 1.); }`;
export class Post {
  constructor(r, L) { this.r = r; this.sc = new THREE.Scene(); this.cam = new THREE.Camera(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q); const M = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false, uniforms: u }), t = () => ({ value: null }), v = x => ({ value: x }); this.dn = M(DOWN, { a: t(), px: v(new THREE.Vector2()), first: v(0) }); this.up = M(UP, { a: t(), b: t(), px: v(new THREE.Vector2()), k: v(1) }); this.fin = M(FIN, { a: t(), b: t(), d: t(), z: t(), bl: v(.10), fl: v(0), t: v(0), expo: v(.9), vig: v(.55), sat: v(1.08), haze: v(.009), near: v(.05), far: v(1200), lp: L.lp, lc: L.lc, cp: v(new THREE.Vector3()), inv: v(new THREE.Matrix4()), tint: v(new THREE.Color(1, 1, 1)), red: v(new THREE.Color(0, 0, 0)) }); this.u = this.fin.uniforms }
  size(w, h, q) {
    this.w = w; this.h = h; if (this.main) { this.main.depthTexture.dispose(); this.main.dispose(); this.D.forEach(t => t.dispose()); this.U.forEach(t => t.dispose()) } const T = THREE.HalfFloatType; this.main = new THREE.WebGLRenderTarget(w, h, { type: T, samples: q > 1 ? 4 : q > 0 ? 2 : 0 }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.D = []; this.U = []; let x = w, y = h; const n = q > 0 ? 6 : 4; for (let i = 0; i < n; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); const mk = () => new THREE.WebGLRenderTarget(x, y, { type: T, depthBuffer: false }); this.D.push(mk()); if (i < n - 1) this.U.push(mk()) }
  }
  draw(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam) }
  finish(cam, dye) {
    const { D, U, dn, up, u } = this; let src = this.main.texture, w = this.w, h = this.h; D.forEach((t, i) => { dn.uniforms.a.value = src; dn.uniforms.px.value.set(1 / w, 1 / h); dn.uniforms.first.value = i ? 0 : 1; this.draw(dn, t); src = t.texture; w = t.width; h = t.height });
    for (let i = U.length - 1; i >= 0; i--) { up.uniforms.a.value = D[i].texture; up.uniforms.b.value = src; up.uniforms.px.value.set(1 / w, 1 / h); up.uniforms.k.value = 1.05; this.draw(up, U[i]); src = U[i].texture; w = U[i].width; h = U[i].height }
    u.a.value = this.main.texture; u.b.value = src; u.z.value = this.main.depthTexture; u.d.value = dye; u.fl.value = dye ? 1 : 0; u.near.value = cam.near; u.far.value = cam.far; u.cp.value.setFromMatrixPosition(cam.matrixWorld); u.inv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); this.draw(this.fin, null);
  }
}
