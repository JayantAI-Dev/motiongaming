// Renderer, sky, dusty air, the follow spot, and the final picture: light shafts, bloom, dark eyes, tone curve, grade. Draws one view or several (split screen).
import * as THREE from 'three';
export const base = new URL('../', import.meta.url).href, VER = '1';
export const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && innerWidth < 1100;
// shared by every material: the dusty air, and how much of the electricity is on (1 = all lamps, 0 = power cut)
export const AIR = { fogSunV: { value: new THREE.Vector3() }, fogUp: { value: new THREE.Vector4() }, fogSunC: { value: new THREE.Color() }, fogK: { value: new THREE.Vector3(.002, .0, .5) }, uT: { value: 0 }, PX: { value: 600 }, pow: { value: 1 }, cloudT: { value: null } };
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vFogP;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vFogP = mvPosition.xyz;
#endif`;
export const FOG_FN = `uniform vec3 fogSunV; uniform vec4 fogUp; uniform vec3 fogSunC; uniform vec3 fogK;
vec4 airAt(vec3 P, vec3 base){ float d = length(P), t = fogK.z * dot(P, fogUp.xyz); float hf = exp(-fogK.z * max(fogUp.w, 0.)) * (abs(t) > .002 ? (1. - exp(-clamp(t, -8., 60.))) / t : 1.); float a = 1. - exp(-d * (fogK.x + fogK.y * hf)); float s = pow(max(dot(P / d, fogSunV), 0.), 5.); return vec4(mix(base, fogSunC, s), a); }`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogP;
${FOG_FN}
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
{ vec4 air = airAt(vFogP, fogColor); gl_FragColor.rgb = mix(gl_FragColor.rgb, air.rgb, air.a); }
#endif`;
// every material goes through here so that it shares the air; patch(shader) may add its own code
export function mat(m, patch, key) { m.onBeforeCompile = s => { for (const k in AIR) s.uniforms[k] = AIR[k]; if (patch) patch(s) }; m.customProgramCacheKey = () => key || (patch ? patch.toString() : 'air'); return m }
const FS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const TM = `vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }`;
export const UNTM = `vec3 unaces(vec3 y){ y = min(y, vec3(.985)); vec3 a = 2.43 * y - 2.51, b = .59 * y - .03, c = .14 * y; return (-b - sqrt(max(b * b - 4. * a * c, 0.))) / (2. * a); }`;
export const SKY_FN = `uniform sampler2D skyT; uniform float skyG; ${UNTM}
vec3 skyAt(vec3 n){ float el = asin(clamp(n.y, -1., 1.)) * 57.29578, v = pow(clamp((el + 1.5) / 91.5, 0., 1.), 1. / 1.7); return unaces(textureGrad(skyT, vec2(atan(n.x, -n.z) / 6.2831853 + .5, v), vec2(0.), vec2(0.)).rgb) * skyG; }`;
const load = new THREE.TextureLoader();
export const tex = (n, o = {}) => load.loadAsync(base + 'img/' + n + '.webp?v=' + VER).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; Object.assign(t, o); return t });
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export class Gfx {
  constructor(canvas, q) {
    this.q = q; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }); r.autoClear = false; r.shadowMap.enabled = q > 0; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    const S = this.scene = new THREE.Scene(); S.fog = new THREE.FogExp2('#fff', .001); this.cam = new THREE.PerspectiveCamera(70, 1, .08, 400); this.pm = new THREE.PMREMGenerator(r);
    // the follow spot hangs over the middle and always points at the rider in this view
    this.spot = new THREE.SpotLight('#fff', 1, 0, .22, .55, 1.4); this.spot.position.set(0, 14.5, 0); this.spot.castShadow = q > 0; const c = this.spot.shadow; c.mapSize.set(q > 1 ? 1024 : 512, q > 1 ? 1024 : 512); c.camera.near = 3; c.camera.far = 22; c.bias = -.0006; c.normalBias = .02; c.radius = 3; S.add(this.spot, this.spot.target); this.hemi = new THREE.HemisphereLight('#fff', '#345', .4); S.add(this.hemi);
    this.skyU = { skyT: { value: null }, skyG: { value: 1 } };
    this.skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: { ...this.skyU, low: { value: new THREE.Color() } }, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99995; }',
      fragmentShader: `varying vec3 d; uniform vec3 low; ${SKY_FN} void main(){ vec3 n = normalize(d); float el = asin(clamp(n.y, -1., 1.)) * 57.29578; vec3 c = skyAt(n); gl_FragColor = vec4(mix(low, c, smoothstep(-1.2, -.1, el)), 1.); }` });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), this.skyM); this.sky.frustumCulled = false; this.sky.renderOrder = 3; S.add(this.sky);
    const quad = this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(quad); this.qc = new THREE.Camera();
    const P = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: FS, fragmentShader: 'varying vec2 vUv;' + f, depthTest: false, depthWrite: false });
    this.brightM = P({ t: { value: null }, px: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 px; vec3 g(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(12.)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(1.0, 2.6, l) / (1. + l * .12); } void main(){ gl_FragColor = vec4((g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.))) * .25, 1.); }`);
    this.blurM = P({ t: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, vUv).rgb * .227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316; c += (texture2D(t, vUv + d * 3.23).rgb + texture2D(t, vUv - d * 3.23).rgb) * .0703; gl_FragColor = vec4(c, 1.); }`);
    // light shafts: bright spots smeared away from the lamp, so riders and flags cut shadows in them
    this.rayM = P({ t: { value: null }, s: { value: new THREE.Vector3() } }, `uniform sampler2D t; uniform vec3 s; void main(){ vec2 d = (s.xy - vUv) * .052; vec2 u = vUv; vec3 a = vec3(0.); float w = 1.; for (int i = 0; i < 18; i++) { a += min(texture2D(t, u).rgb, vec3(3.)) * w; w *= .94; u += d; } gl_FragColor = vec4(a / 18. * s.z, 1.); }`);
    this.outM = P({ t: { value: null }, b0: { value: null }, b1: { value: null }, ry: { value: null }, rk: { value: 0 }, bl: { value: .5 }, grade: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1.1 }, ex: { value: 1 }, vig: { value: .3 }, rush: { value: 0 }, asp: { value: 1 }, eyes: { value: 0 }, uT: AIR.uT }, `uniform sampler2D t, b0, b1, ry; uniform float bl, sat, ex, vig, rush, asp, uT, rk, eyes; uniform vec3 grade; ${TM}
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 c = vUv - .5; vec2 uv = vUv; vec3 x = texture2D(t, uv).rgb;
        if (rush > .01) { float e = smoothstep(.22, .75, length(c * vec2(min(asp, 1.6) / 1.6, 1.))); vec3 s = x; for (int i = 1; i < 6; i++) s += texture2D(t, uv - c * float(i) * .020 * rush * e).rgb; x = s / 6.; }
        x += (texture2D(b0, uv).rgb * .6 + texture2D(b1, uv).rgb * .8) * bl; if (rk > 0.) x += texture2D(ry, uv).rgb * rk; x *= ex * grade; x = aces(x); float l = dot(x, vec3(.3, .59, .11)); x = max(mix(vec3(l), x, sat), 0.); x = mix(x, x * x * (3. - 2. * x), .22); x *= 1. - vig * smoothstep(.35, .95, length(c * vec2(1., 1.1)) * 1.25); if (eyes > .01) { float e = length(c * vec2(min(asp, 1.5), 1.)); float k = smoothstep(.95 - eyes * .9, .62 - eyes * .60, e); x = mix(vec3(dot(x, vec3(.33))) * .25, x, k) * mix(1. - eyes * .92, 1., k); }
        x = mix(12.92 * x, 1.055 * pow(max(x, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, x)); gl_FragColor = vec4(x + (h(gl_FragCoord.xy + uT) - .5) / 180., 1.); }`);
    this.scale = 1; this.ms = 16; this.n = 1; this.size();
  }
  // where view i sits on the canvas (in pixels), for n players
  rect(i) { const W = this.CW, H = this.CH, n = this.n; if (n === 1) return [0, 0, W, H]; if (n === 2) return W > H ? [i * (W >> 1), 0, W >> 1, H] : [0, (1 - i) * (H >> 1), W, H >> 1]; return [(i % 2) * (W >> 1), (1 - (i >> 1)) * (H >> 1), W >> 1, H >> 1] }
  views(n) { this.n = n; this.W = 0; this.size() }
  size() {
    const w = innerWidth, h = innerHeight, max = this.q > 1 ? 2 : this.q > 0 ? 1.6 : 1.1, pr = Math.min(devicePixelRatio || 1, max) * this.scale; this.r.setPixelRatio(1); this.CW = Math.round(w * pr); this.CH = Math.round(h * pr); this.r.setSize(this.CW, this.CH, false); const [, , W, H] = this.rect(0); if (W === this.W && H === this.H) return; this.W = W; this.H = H;
    for (const k of ['rt', 'a0', 'b0', 'a1', 'b1']) if (this[k]) this[k].dispose(); const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.q > 0 ? 4 : 2 });
    const s = d => [Math.max(2, W >> d), Math.max(2, H >> d)]; this.a0 = new THREE.WebGLRenderTarget(...s(2), o); this.b0 = new THREE.WebGLRenderTarget(...s(2), o); this.a1 = new THREE.WebGLRenderTarget(...s(4), o); this.b1 = new THREE.WebGLRenderTarget(...s(4), o); this.c1 = new THREE.WebGLRenderTarget(...s(4), o);
    this.cam.aspect = W / H; this.cam.updateProjectionMatrix(); this.outM.uniforms.asp.value = W / H; if (this.onSize) this.onSize(W, H);
  }
  // keep it smooth: drop the resolution a little when frames run long
  pace(ms) { if (this.fixed || ms > 200) return; this.ms += (ms - this.ms) * .05; this.pt = (this.pt || 0) + 1; if (this.pt < 80) return; if (this.ms > 21 && this.scale > .5) { this.scale = Math.max(.5, this.scale * .86); this.size(); this.pt = 0 } else if (this.ms < 17.6 && this.scale < 1 && this.pt > 420) { this.scale = Math.min(1, this.scale * 1.09); this.size(); this.pt = 0 } }
  async setPlace(P) {
    this.P = P; const old = this.skyU.skyT.value, t = await tex('sky-' + P.id, { generateMipmaps: false, minFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping }); this.skyU.skyT.value = t; if (old) old.dispose(); this.skyM.uniforms.low.value.set(P.fog); this.skyU.skyG.value = P.gain || 1; if (!AIR.cloudT.value) AIR.cloudT.value = await tex('cloud', { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, colorSpace: THREE.NoColorSpace });
    this.spotC = new THREE.Color(P.spotC); this.hemi.color.set(P.hemi[0]); this.hemi.groundColor.set(P.hemi[1]); this.scene.fog.color.set(P.fog); AIR.fogSunC.value.set(P.fogSun); AIR.fogK.value.set(...P.fogK); const u = this.outM.uniforms; u.grade.value.set(...P.grade); u.sat.value = P.sat; u.ex.value = P.ex; u.bl.value = P.bloom; u.vig.value = P.vig; this.power(1);
  }
  // take a look round from the middle of the well and light everything that shines or moves with it
  capture() { const r = this.r, rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(.1, 200, rt); cc.position.set(0, 5.6, 0); this.scene.environment = null; this.sky.position.copy(cc.position); this.sky.updateMatrixWorld(); const v = this.spot.visible; this.spot.visible = false; this.air(cc.children[0]); cc.update(r, this.scene); this.spot.visible = v; if (this.envT) this.envT.dispose(); this.envT = this.pm.fromCubemap(rt.texture); this.scene.environment = this.envT.texture; rt.dispose(); this.power(AIR.pow.value) }
  power(p) { const P = this.P; AIR.pow.value = p; this.scene.environmentIntensity = P.env * (.12 + .88 * p); this.hemi.intensity = P.hemi[2] * (.35 + .65 * p); this.spot.color.copy(this.spotC); this.spot.intensity = P.spot * p; this.outM.uniforms.ex.value = P.ex * (1 + .25 * (1 - p)) }
  air(cam) { const v = cam.matrixWorldInverse; _w.set(0, 14.5, 0).applyMatrix4(v).normalize(); AIR.fogSunV.value.copy(_w); const up = AIR.fogUp.value; _v.set(0, 1, 0).transformDirection(v); up.set(_v.x, _v.y, _v.z, cam.matrixWorld.elements[13]) }
  aim(p) { this.spot.target.position.copy(p); this.spot.target.updateMatrixWorld(); this.r.shadowMap.needsUpdate = true }
  pass(m, to, t) { if (t) m.uniforms.t.value = t.texture; this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc) }
  render(i = 0) {
    const r = this.r, c = this.cam; this.sky.position.copy(c.position); this.sky.updateMatrixWorld(); this.air(c); AIR.PX.value = this.H / (2 * Math.tan(c.fov * Math.PI / 360)); r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, c);
    const B = this.brightM.uniforms.px.value; B.set(1.2 / this.W, 1.2 / this.H); this.pass(this.brightM, this.a0, this.rt); const D = this.blurM.uniforms.d.value, bl = (a, b, k) => { D.set(k / a.width, 0); this.pass(this.blurM, b, a); D.set(0, k / a.height); this.pass(this.blurM, a, b) }; bl(this.a0, this.b0, 1.1); this.pass(this.blurM, this.a1, this.a0);
    const u = this.outM.uniforms, s = this.rayM.uniforms.s.value; _w.copy(this.spot.position).applyMatrix4(c.matrixWorldInverse); const front = -_w.z / _w.length(); u.rk.value = 0; if (front > .1 && this.P.rays > 0 && this.q > 0 && AIR.pow.value > .1) { _w.copy(this.spot.position).project(c); s.set(_w.x * .5 + .5, _w.y * .5 + .5, Math.min(1, (front - .1) * 2)); this.pass(this.rayM, this.c1, this.a1); u.rk.value = this.P.rays; u.ry.value = this.c1.texture }
    bl(this.a1, this.b1, 1.2); bl(this.a1, this.b1, 2.2); u.b0.value = this.a0.texture; u.b1.value = this.a1.texture; r.setRenderTarget(null); const R = this.rect(i); r.setViewport(...R); this.outM.uniforms.t.value = this.rt.texture; this.quad.material = this.outM; r.render(this.qs, this.qc);
  }
}
