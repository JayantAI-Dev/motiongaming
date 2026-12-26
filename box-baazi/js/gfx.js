// Renderer and the final picture: wet-turf mirror (rain only), bloom, tone curve, grade.
import * as THREE from 'three';
export const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && innerWidth < 1100;
const FS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const P = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: FS, fragmentShader: 'varying vec2 vUv;' + f, depthTest: false, depthWrite: false });
export const MIRROR = { mirT: { value: null }, mirM: { value: new THREE.Matrix4() }, mirK: { value: 0 } };
// one broken pixel must never reach the glow, where it would grow into a white cloud
const OK = 'vec3 ok(vec3 c){ if (any(isnan(c)) || any(isinf(c))) return vec3(0.); return clamp(c, 0., 60.); }';
const HF = THREE.HalfFloatType;
export class Gfx {
  constructor(canvas, q) {
    this.q = q; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); r.autoClear = false; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera(); this.mc = new THREE.PerspectiveCamera(); this.floors = []; this.wet = false;
    this.brightM = P({ t: { value: null }, px: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 px; ' + OK + ' vec3 g(vec2 o){ vec3 c = min(ok(texture2D(t, vUv + o * px).rgb), vec3(14.)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(1.0, 2.6, l) / (1. + l * .10); } void main(){ gl_FragColor = vec4((g(vec2(-1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1.))) * .25, 1.); }');
    this.blurM = P({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, vUv).rgb * .227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316; c += (texture2D(t, vUv + d * 3.23).rgb + texture2D(t, vUv - d * 3.23).rgb) * .0703; gl_FragColor = vec4(c, 1.); }');
    this.outM = P({ t: { value: null }, b0: { value: null }, b1: { value: null }, bl: { value: .5 }, grade: { value: new THREE.Vector3(1, 1, 1) }, lift: { value: new THREE.Vector3() }, sat: { value: 1.1 }, ex: { value: 1 }, vig: { value: .38 }, asp: { value: 1 }, uT: { value: 0 }, rush: { value: 0 }, fade: { value: 0 }, flash: { value: 0 } }, `uniform sampler2D t, b0, b1; uniform float bl, sat, ex, vig, asp, uT, rush, fade, flash; uniform vec3 grade, lift; ${OK}
      vec3 aces(vec3 v){ v = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * v; vec3 a = v * (v + .0245786) - .000090537, b = v * (.983729 * v + .4329510) + .238081; return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * (a / b), 0., 1.); }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 c = vUv - .5; vec3 x = ok(texture2D(t, vUv).rgb); if (rush > .01) { float e = smoothstep(.12, .7, length(c)); vec3 s = x; for (int i = 1; i < 6; i++) s += texture2D(t, vUv - c * float(i) * .02 * rush * e).rgb; x = s / 6.; }
        x += (texture2D(b0, vUv).rgb * .55 + texture2D(b1, vUv).rgb * .85) * bl; x = aces(x * ex * grade * 1.5); float l = dot(x, vec3(.3, .59, .11)); x = max(mix(vec3(l), x, sat), 0.); x += lift * (1. - l) * (1. - l); x *= 1. - vig * smoothstep(.3, .95, length(c * vec2(1., 1.1)) * 1.25); x = mix(x, vec3(1.), flash); x *= 1. - fade;
        x = mix(12.92 * x, 1.055 * pow(max(x, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, x)); gl_FragColor = vec4(x + (h(gl_FragCoord.xy + uT) - .5) / 140., 1.); }`);
    this.u = this.outM.uniforms; this.scale = 1; this.ms = 16; this.size(innerWidth, innerHeight);
  }
  size(w, h) {
    this.w = w; this.h = h; const max = this.q > 1 ? 2 : this.q > 0 ? 1.6 : 1.1, pr = Math.min(devicePixelRatio || 1, max) * this.scale, W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr)); this.r.setPixelRatio(1); this.r.setSize(W, H, false); this.u.asp.value = w / h; if (W === this.W && H === this.H) return; this.W = W; this.H = H;
    for (const k of ['rt', 'mir', 'a0', 'b0', 'a1', 'b1']) if (this[k]) this[k].dispose(); const o = { type: HF, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(W, H, { type: HF, samples: this.q > 0 ? 4 : 2 }); this.mir = new THREE.WebGLRenderTarget(Math.max(2, W * .4 | 0), Math.max(2, H * .4 | 0), { type: HF, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); MIRROR.mirT.value = this.mir.texture;
    const s = d => [Math.max(2, W >> d), Math.max(2, H >> d)]; this.a0 = new THREE.WebGLRenderTarget(...s(2), o); this.b0 = new THREE.WebGLRenderTarget(...s(2), o); this.a1 = new THREE.WebGLRenderTarget(...s(4), o); this.b1 = new THREE.WebGLRenderTarget(...s(4), o);
  }
  // keep it smooth: drop the resolution a little when frames run long
  pace(ms) { if (this.fixed || ms > 200) return; this.ms += (ms - this.ms) * .05; this.pt = (this.pt || 0) + 1; if (this.pt < 80) return; if (this.ms > 21 && this.scale > .5) { this.scale = Math.max(.5, this.scale * .86); this.size(this.w, this.h); this.pt = 0 } else if (this.ms < 17.6 && this.scale < 1 && this.pt > 420) { this.scale = Math.min(1, this.scale * 1.09); this.size(this.w, this.h); this.pt = 0 } }
  mirror(scene, c) {
    const m = this.mc; pos.setFromMatrixPosition(c.matrixWorld); if (pos.y < .02) return; dir.set(0, 0, -1).transformDirection(c.matrixWorld); up.set(0, 1, 0).transformDirection(c.matrixWorld); m.position.set(pos.x, -pos.y, pos.z); m.up.set(up.x, -up.y, up.z); tgt.set(pos.x + dir.x, -(pos.y + dir.y), pos.z + dir.z); m.lookAt(tgt); m.far = c.far; m.near = c.near; m.projectionMatrix.copy(c.projectionMatrix); m.updateMatrixWorld(); m.matrixWorldInverse.copy(m.matrixWorld).invert();
    MIRROR.mirM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    pl.set(new THREE.Vector3(0, 1, 0), -.001).applyMatrix4(m.matrixWorldInverse); const e = m.projectionMatrix.elements, cp = v4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); qv.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(qv)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w;
    const r = this.r, sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; const on = this.floors.map(f => f.visible); for (const f of this.floors) f.visible = false; r.setRenderTarget(this.mir); r.clear(); r.render(scene, m); this.floors.forEach((f, i) => { f.visible = on[i] }); r.shadowMap.autoUpdate = sh;
  }
  pass(m, to, t) { if (t) m.uniforms.t.value = t.texture; this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc) }
  render(scene, cam) {
    const r = this.r; cam.updateMatrixWorld(); scene.updateMatrixWorld(); MIRROR.mirK.value = this.wet && this.q > 0 ? 1 : 0; if (MIRROR.mirK.value) this.mirror(scene, cam); r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam);
    this.brightM.uniforms.px.value.set(1.2 / this.W, 1.2 / this.H); this.pass(this.brightM, this.a0, this.rt); const D = this.blurM.uniforms.d.value, bl = (a, b, k) => { D.set(k / a.width, 0); this.pass(this.blurM, b, a); D.set(0, k / a.height); this.pass(this.blurM, a, b) }; bl(this.a0, this.b0, 1.1); this.pass(this.blurM, this.a1, this.a0); bl(this.a1, this.b1, 1.2); bl(this.a1, this.b1, 2.2);
    const u = this.u; u.b0.value = this.a0.texture; u.b1.value = this.a1.texture; u.uT.value = (u.uT.value + 1.7) % 97; this.pass(this.outM, null, this.rt);
  }
}
const pos = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(), tgt = new THREE.Vector3(), pl = new THREE.Plane(), v4 = new THREE.Vector4(), qv = new THREE.Vector4();
