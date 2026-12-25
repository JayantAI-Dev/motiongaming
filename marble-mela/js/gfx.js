// Renderer, the fairground around the table, the power-cut light, and the final picture: bloom, tone curve, grade.
import * as THREE from 'three';
export const base = new URL('../', import.meta.url).href, VER = '1';
export const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && innerWidth < 1100;
// shared by every material: in the power cut only the marble and the lit lamps give light
export const LIT = { uDark: { value: 0 }, uLamp: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uT: { value: 0 } };
export function mat(m, patch, key) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, LIT); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q = vec4(transformed, 1.); \n#ifdef USE_INSTANCING\n q = instanceMatrix * q;\n#endif\n vWP = (modelMatrix * q).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uDark, uT; uniform vec4 uLamp[8];').replace('#include <opaque_fragment>', `if (uDark > .001) { float g = 0.; for (int i = 0; i < 8; i++) { vec3 d = vWP - uLamp[i].xyz; g += uLamp[i].w / (1. + dot(d, d) * .55) * smoothstep(5.2, 1., length(d)); } outgoingLight *= mix(vec3(1.), vec3(.045, .055, .10) + g * vec3(1.25, .98, .66), uDark); }\n#include <opaque_fragment>`);
    if (patch) patch(s);
  }; m.customProgramCacheKey = () => key || (patch ? patch.toString() : 'lit'); return m;
}
const FS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', loader = new THREE.TextureLoader();
export const UNTM = 'vec3 unaces(vec3 y){ y = min(y, vec3(.985)); vec3 a = 2.43 * y - 2.51, b = .59 * y - .03, c = .14 * y; return (-b - sqrt(max(b * b - 4. * a * c, 0.))) / (2. * a); }';
export const loadTex = (n, o = {}) => loader.loadAsync(base + 'img/' + n + '.webp?v=' + VER).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; Object.assign(t, o); return t });
// a small reader for Radiance .hdr pictures: the light of the fair
async function loadHDR(n) {
  const d = new Uint8Array(await (await fetch(base + 'img/' + n + '.hdr?v=' + VER)).arrayBuffer()); let p = 0, line = () => { let s = ''; while (d[p] !== 10) s += String.fromCharCode(d[p++]); p++; return s }; while (line() !== '') { } const [, H, , W] = line().split(' ').map((v, i) => i % 2 ? +v : v), out = new Uint16Array(W * H * 4), row = new Uint8Array(W * 4), hf = THREE.DataUtils.toHalfFloat;
  for (let y = 0; y < H; y++) {
    if (d[p] === 2 && d[p + 1] === 2) { p += 4; for (let c = 0; c < 4; c++) { let x = 0; while (x < W) { let n = d[p++]; if (n > 128) { n -= 128; const v = d[p++]; while (n--) row[c * W + x++] = v } else while (n--) row[c * W + x++] = d[p++] } } } else for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) row[c * W + x] = d[p++];
    for (let x = 0; x < W; x++) { const e = row[3 * W + x], f = e ? Math.pow(2, e - 136) : 0, o = ((H - 1 - y) * W + x) * 4; for (let c = 0; c < 3; c++) out[o + c] = hf(Math.min(60, row[c * W + x] * f)); out[o + 3] = 15360 }
  }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.LinearSRGBColorSpace; t.needsUpdate = true; return t;
}
export class Gfx {
  constructor(canvas, q) {
    this.q = q; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }); r.autoClear = false; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    const S = this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, .2, 400); this.pm = new THREE.PMREMGenerator(r); this.cache = {};
    this.sun = new THREE.DirectionalLight('#fff', 1); this.sun.castShadow = true; const c = this.sun.shadow; c.mapSize.set(q > 0 ? 2048 : 1024, q > 0 ? 2048 : 1024); c.camera.near = 1; c.camera.far = 50; const e = 9.5; Object.assign(c.camera, { left: -e, right: e, top: e, bottom: -e }); c.bias = -.0004; c.normalBias = .025; c.radius = q > 0 ? 3.5 : 2; S.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight('#fff', '#543', .4); S.add(this.hemi);
    this.skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { map: { value: null }, blur: { value: null }, soft: { value: 0 }, gain: { value: 1 }, uDark: LIT.uDark }, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99995; }',
      fragmentShader: `varying vec3 d; uniform sampler2D map, blur; uniform float soft, gain, uDark; ${UNTM}
      void main(){ vec3 n = normalize(d); vec2 uv = vec2(atan(n.x, -n.z) / 6.2831853 + .5, asin(clamp(n.y, -1., 1.)) / 3.14159265 + .5); vec3 c = unaces(textureLod(map, uv, 0.).rgb), b = texture2D(blur, uv).rgb; c = mix(c, b, smoothstep(0., .004, soft));
        gl_FragColor = vec4(c * gain * mix(1., .16, uDark), 1.); }` });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), this.skyM); this.sky.frustumCulled = false; this.sky.renderOrder = 5; S.add(this.sky);
    const quad = this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(quad); this.qc = new THREE.Camera();
    const P = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: FS, fragmentShader: 'varying vec2 vUv;' + f, depthTest: false, depthWrite: false });
    this.brightM = P({ t: { value: null }, px: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 px; vec3 g(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(12.)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(1.1, 2.8, l) / (1. + l * .12); } void main(){ gl_FragColor = vec4((g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.))) * .25, 1.); }`);
    this.blurM = P({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, vUv).rgb * .227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316; c += (texture2D(t, vUv + d * 3.23).rgb + texture2D(t, vUv - d * 3.23).rgb) * .0703; gl_FragColor = vec4(c, 1.); }');
    this.outM = P({ t: { value: null }, b0: { value: null }, b1: { value: null }, bl: { value: .5 }, grade: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1.12 }, ex: { value: 1 }, vig: { value: .32 }, uT: LIT.uT }, `uniform sampler2D t, b0, b1; uniform float bl, sat, ex, vig, uT; uniform vec3 grade; vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 c = vUv - .5; vec3 x = texture2D(t, vUv).rgb; x += (texture2D(b0, vUv).rgb * .6 + texture2D(b1, vUv).rgb * .8) * bl; x *= ex * grade; x = aces(x); float l = dot(x, vec3(.3, .59, .11)); x = max(mix(vec3(l), x, sat), 0.); x = mix(x, x * x * (3. - 2. * x), .16); x *= 1. - vig * smoothstep(.35, .95, length(c * vec2(1., 1.1)) * 1.25);
        x = mix(12.92 * x, 1.055 * pow(max(x, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, x)); gl_FragColor = vec4(x + (h(gl_FragCoord.xy + uT) - .5) / 180., 1.); }`);
    // a lens looking at something close: bright bulbs open into discs. Worked out once for each fair.
    this.lensM = P({ t: { value: null } }, `uniform sampler2D t; ${UNTM} void main(){ vec3 c = vec3(0.); float w = 0.; float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * .0; for (int i = 0; i < 150; i++) { float a = float(i) * 2.39996 + j, r = sqrt((float(i) + .5) / 150.) * .0062; vec2 u = vUv + vec2(cos(a), sin(a) * 2.) * r; vec3 q = unaces(textureLod(t, vec2(u.x, clamp(u.y, .002, .998)), 0.).rgb); float k = 1. + dot(q, vec3(.33)) * 1.2; c += q * k; w += k; } gl_FragColor = vec4(c / w, 1.); }`);
    this.scale = 1; this.ms = 16; this.focus = new THREE.Vector3(); this.size();
  }
  size() {
    const w = innerWidth, h = innerHeight, max = this.q > 1 ? 2 : this.q > 0 ? 2 : 1.25, pr = Math.min(devicePixelRatio || 1, max) * this.scale, W = Math.round(w * pr), H = Math.round(h * pr); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (W === this.W && H === this.H) return; this.W = W; this.H = H; this.r.setPixelRatio(1); this.r.setSize(W, H, false);
    for (const k of ['rt', 'a0', 'b0', 'a1', 'b1']) if (this[k]) this[k].dispose(); const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.q > 0 ? 4 : 2 });
    const s = d => [Math.max(2, W >> d), Math.max(2, H >> d)]; this.a0 = new THREE.WebGLRenderTarget(...s(2), o); this.b0 = new THREE.WebGLRenderTarget(...s(2), o); this.a1 = new THREE.WebGLRenderTarget(...s(4), o); this.b1 = new THREE.WebGLRenderTarget(...s(4), o);
  }
  pace(ms) { if (this.fixed || ms > 200) return; this.ms += (ms - this.ms) * .05; this.pt = (this.pt || 0) + 1; if (this.pt < 80) return; if (this.ms > 21 && this.scale > .5) { this.scale = Math.max(.5, this.scale * .86); this.size(); this.pt = 0 } else if (this.ms < 17.6 && this.scale < 1 && this.pt > 420) { this.scale = Math.min(1, this.scale * 1.09); this.size(); this.pt = 0 } }
  async setPlace(P) {
    if (this.P === P) return; const got = this.cache[P.sky] ||= Promise.all([loadTex(P.sky, { generateMipmaps: false, minFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, colorSpace: THREE.SRGBColorSpace }), loadHDR(P.sky)]); const [t, h] = await got; this.P = P; this.hdr = h; if (!t.lens) { t.lens = new THREE.WebGLRenderTarget(1536, 768, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, generateMipmaps: false, minFilter: THREE.LinearFilter }); this.lensM.uniforms.t.value = t; this.quad.material = this.lensM; this.r.setRenderTarget(t.lens); this.r.render(this.qs, this.qc) } this.skyM.uniforms.blur.value = t.lens.texture; this.skyM.uniforms.map.value = t; this.skyM.uniforms.gain.value = P.gain;
    if (!h.pmrem) h.pmrem = this.pm.fromEquirectangular(h).texture; this.scene.environment = h.pmrem; this.scene.environmentIntensity = this.envI = P.env; this.sun.color.set(P.keyC); this.sun.intensity = this.sunI = P.keyI; this.key = new THREE.Vector3(...P.key).normalize(); this.hemi.color.set(P.hemi[0]); this.hemi.groundColor.set(P.hemi[1]); this.hemi.intensity = P.hemi[2]; const u = this.outM.uniforms; u.grade.value.set(...P.grade); u.ex.value = P.ex;
  }
  pass(m, to, t) { if (t) m.uniforms.t.value = t.texture; this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc) }
  render() {
    const r = this.r; if (!this.P) return; this.cam.updateMatrixWorld(); this.sky.position.copy(this.cam.position); const f = this.focus; this.sun.target.position.copy(f); this.sun.position.copy(f).addScaledVector(this.key, 22); r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.cam);
    this.brightM.uniforms.px.value.set(1.2 / this.W, 1.2 / this.H); this.pass(this.brightM, this.a0, this.rt); const D = this.blurM.uniforms.d.value; const bl = (a, b, k) => { D.set(k / a.width, 0); this.pass(this.blurM, b, a); D.set(0, k / a.height); this.pass(this.blurM, a, b) }; bl(this.a0, this.b0, 1.1); this.pass(this.blurM, this.a1, this.a0); bl(this.a1, this.b1, 1.2); bl(this.a1, this.b1, 2.2);
    const u = this.outM.uniforms; u.b0.value = this.a0.texture; u.b1.value = this.a1.texture; this.pass(this.outM, null, this.rt);
  }
}
