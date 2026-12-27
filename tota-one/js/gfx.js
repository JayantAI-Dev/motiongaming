// Renderer, sky, air (sun-tinted haze and low mist), and the final picture: bloom, tone curve, grade. From Garuda Squadron, with the sunbeams of Lehar Rush.
import * as THREE from 'three';
export const base = new URL('../', import.meta.url).href, VER = '2';
export const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && innerWidth < 1100;
// shared by every material: the air and the sun, kept in view space
export const AIR = { fogSunV: { value: new THREE.Vector3() }, fogUp: { value: new THREE.Vector4() }, fogSunC: { value: new THREE.Color() }, fogK: { value: new THREE.Vector3(.002, .0, .5) }, sunC: { value: new THREE.Color() }, uT: { value: 0 }, sunW: { value: new THREE.Vector3() } };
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
const load = new THREE.TextureLoader();
export const tex = (n, o = {}) => load.loadAsync(base + 'img/' + n + '.webp?v=' + VER).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; Object.assign(t, o); return t });

export class Gfx {
  constructor(canvas, q) {
    this.q = q; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }); r.autoClear = false; r.shadowMap.enabled = q > 0; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    const S = this.scene = new THREE.Scene(); S.fog = new THREE.FogExp2('#fff', .001); this.cam = new THREE.PerspectiveCamera(60, 1, 1, 30000); this.pm = new THREE.PMREMGenerator(r);
    this.sun = new THREE.DirectionalLight('#fff', 1); this.sun.castShadow = q > 0; const c = this.sun.shadow; c.mapSize.set(q > 1 ? 2048 : 1024, q > 1 ? 2048 : 1024); c.camera.near = 1; c.camera.far = 120; const sc = c.camera; sc.left = sc.bottom = -13; sc.right = sc.top = 13; c.bias = -.0005; c.normalBias = .04; c.radius = 2; S.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight('#fff', '#345', .4); S.add(this.hemi);
    this.skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: { map: { value: null }, low: { value: new THREE.Color() }, flash: { value: 0 }, gain: { value: 1 } }, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99995; }',
      fragmentShader: `varying vec3 d; uniform sampler2D map; uniform vec3 low; uniform float flash, gain; ${UNTM}
      void main(){ vec3 n = normalize(d); float el = asin(clamp(n.y, -1., 1.)) * 57.29578, v = pow(clamp((el + 1.5) / 91.5, 0., 1.), 1. / 1.7); vec2 uv = vec2(atan(n.x, -n.z) / 6.2831853 + .5, v);
        vec3 c = unaces(textureGrad(map, uv, vec2(0.), vec2(0.)).rgb) * gain; c = mix(low, c, smoothstep(-4., -.5, el)); c += flash * vec3(.55, .6, .75) * (.4 + n.y); gl_FragColor = vec4(c, 1.); }` });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), this.skyM); this.sky.frustumCulled = false; this.sky.renderOrder = 5; S.add(this.sky);
    const quad = this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(quad); this.qc = new THREE.Camera();
    const P = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: FS, fragmentShader: 'varying vec2 vUv;' + f, depthTest: false, depthWrite: false });
    this.brightM = P({ t: { value: null }, px: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 px; vec3 g(vec2 o){ vec3 c = clamp(texture2D(t, vUv + o * px).rgb, 0., 12.); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(.95, 2.6, l) / (1. + l * .12); } void main(){ gl_FragColor = vec4((g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.))) * .25, 1.); }`);
    this.blurM = P({ t: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, vUv).rgb * .227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316; c += (texture2D(t, vUv + d * 3.23).rgb + texture2D(t, vUv - d * 3.23).rgb) * .0703; gl_FragColor = vec4(c, 1.); }`);
    // sunbeams: bright sky smeared away from the sun, so smoke and trees cut shafts in it
    this.rayM = P({ t: { value: null }, s: { value: new THREE.Vector3() } }, `uniform sampler2D t; uniform vec3 s; void main(){ vec2 d = (s.xy - vUv) * .052; vec2 u = vUv; vec3 a = vec3(0.); float w = 1.; for (int i = 0; i < 18; i++) { a += min(texture2D(t, u).rgb, vec3(3.)) * w; w *= .94; u += d; } gl_FragColor = vec4(a / 18. * s.z, 1.); }`);
    this.outM = P({ ry: { value: null }, rk: { value: 0 }, heat: { value: 0 }, dim: { value: 1 }, t: { value: null }, b0: { value: null }, b1: { value: null }, bl: { value: .5 }, grade: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1.1 }, ex: { value: 1 }, vig: { value: .3 }, rush: { value: 0 }, asp: { value: 1 }, drops: { value: 0 }, uT: AIR.uT }, `uniform sampler2D t, b0, b1, ry; uniform float rk, heat, dim, bl, sat, ex, vig, rush, asp, uT; uniform vec3 grade; ${TM}
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 c = vUv - .5; vec2 uv = vUv; if (heat > .01) uv += vec2(sin(uv.y * 60. + uT * 7.) + sin(uv.y * 131. - uT * 11.), cos(uv.x * 47. + uT * 9.)) * .0011 * heat; vec3 x = texture2D(t, uv).rgb;
        if (rush > .01) { float e = smoothstep(.25, .75, length(c * vec2(min(asp, 1.6) / 1.6, 1.))); vec3 s = x; for (int i = 1; i < 5; i++) s += texture2D(t, uv - c * float(i) * .018 * rush * e).rgb; x = s / 5.; }
        x = clamp(x, 0., 200.); x += (texture2D(b0, uv).rgb * .6 + texture2D(b1, uv).rgb * .8) * bl; if (rk > 0.) x += texture2D(ry, uv).rgb * rk; x *= ex * grade * dim; x = aces(x); float l = dot(x, vec3(.3, .59, .11)); x = max(mix(vec3(l), x, sat), 0.); x = mix(x, x * x * (3. - 2. * x), .22); x *= 1. - vig * smoothstep(.35, .95, length(c * vec2(1., 1.1)) * 1.25);
        x = mix(12.92 * x, 1.055 * pow(max(x, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, x)); gl_FragColor = vec4(x + (h(gl_FragCoord.xy + uT) - .5) / 180., 1.); }`);
    this.scale = 1; this.ms = 16; this.size();
  }
  size() {
    const w = innerWidth, h = innerHeight, max = this.q > 1 ? 2 : this.q > 0 ? 1.75 : 1.2, pr = Math.min(devicePixelRatio || 1, max) * this.scale; this.r.setPixelRatio(1); this.r.setSize(Math.round(w * pr), Math.round(h * pr), false); const W = Math.round(w * pr), H = Math.round(h * pr); if (W === this.W && H === this.H) return; this.W = W; this.H = H;
    for (const k of ['rt', 'a0', 'b0', 'a1', 'b1', 'c1']) if (this[k]) this[k].dispose(); const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.q > 0 ? 4 : 2 });
    const s = d => [Math.max(2, W >> d), Math.max(2, H >> d)]; this.a0 = new THREE.WebGLRenderTarget(...s(2), o); this.b0 = new THREE.WebGLRenderTarget(...s(2), o); this.a1 = new THREE.WebGLRenderTarget(...s(4), o); this.b1 = new THREE.WebGLRenderTarget(...s(4), o); this.c1 = new THREE.WebGLRenderTarget(...s(4), o);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.outM.uniforms.asp.value = w / h; if (this.onSize) this.onSize(W, H);
  }
  // keep it smooth: drop the resolution a little when frames run long
  pace(ms) { if (this.fixed || ms > 200) return; this.ms += (ms - this.ms) * .05; this.pt = (this.pt || 0) + 1; if (this.pt < 80) return; if (this.ms > 21 && this.scale > .5) { this.scale = Math.max(.5, this.scale * .86); this.size(); this.pt = 0 } else if (this.ms < 17.6 && this.scale < 1 && this.pt > 420) { this.scale = Math.min(1, this.scale * 1.09); this.size(); this.pt = 0 } }
  async setPlace(P) {
    this.P = P; const old = this.skyM.uniforms.map.value; const t = await tex('sky-' + P.sky, { generateMipmaps: false, minFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping }); this.skyM.uniforms.map.value = t; if (old) old.dispose(); this.skyM.uniforms.low.value.set(P.low); this.skyM.uniforms.gain.value = P.gain || 1;
    const env = new THREE.Scene(), m = new THREE.Mesh(this.sky.geometry, this.skyM); m.frustumCulled = false; env.add(m); if (this.envT) this.envT.dispose(); this.envT = this.pm.fromScene(env, 0, .1, 50); this.scene.environment = this.envT.texture; this.scene.environmentIntensity = P.env;
    const a = P.sun[0] * Math.PI / 180, e = P.sun[1] * Math.PI / 180; this.sunD = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); this.lightD = this.sunD.clone(); if (this.lightD.y < .28) { this.lightD.y = .28; this.lightD.normalize() }
    this.sun.color.set(P.sunC); this.sun.intensity = P.sunI; AIR.sunC.value.set(P.sunC).multiplyScalar(P.sunI); this.hemi.color.set(P.hemi[0]); this.hemi.groundColor.set(P.hemi[1]); this.hemi.intensity = P.hemi[2]; this.scene.fog.color.set(P.fog); AIR.fogSunC.value.set(P.fogSun); AIR.fogK.value.set(...P.fogK); AIR.sunW.value.copy(this.sunD); const u = this.outM.uniforms; u.grade.value.set(...P.grade); u.sat.value = P.sat; u.ex.value = P.ex; u.bl.value = P.bloom; u.vig.value = P.vig; this.rays = P.rays || 0;
  }
  air(cam) { const v = cam.matrixWorldInverse; AIR.fogSunV.value.copy(this.sunD).transformDirection(v); const up = AIR.fogUp.value; _v.set(0, 1, 0).transformDirection(v); up.set(_v.x, _v.y, _v.z, cam.matrixWorld.elements[13]) }
  pass(m, to, t) { if (t) m.uniforms.t.value = t.texture; this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc) }
  render() {
    const r = this.r; this.cam.updateMatrixWorld(); this.sky.position.copy(this.cam.position); this.air(this.cam); r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.cam);
    const B = this.brightM.uniforms.px.value; B.set(1.2 / this.W, 1.2 / this.H); this.pass(this.brightM, this.a0, this.rt); const D = this.blurM.uniforms.d.value; const bl = (a, b, k) => { D.set(k / a.width, 0); this.pass(this.blurM, b, a); D.set(0, k / a.height); this.pass(this.blurM, a, b) }; bl(this.a0, this.b0, 1.1); this.pass(this.blurM, this.a1, this.a0); bl(this.a1, this.b1, 1.2); bl(this.a1, this.b1, 2.2);
    const u = this.outM.uniforms; u.b0.value = this.a0.texture; u.b1.value = this.a1.texture; const c = this.cam, s = this.rayM.uniforms.s.value; _v.copy(this.sunD).transformDirection(c.matrixWorldInverse); const front = -_v.z; u.rk.value = 0; if (front > .15 && this.rays > 0 && this.q > 0) { _w.copy(c.position).addScaledVector(this.sunD, 1000).project(c); s.set(_w.x * .5 + .5, _w.y * .5 + .5, Math.min(1, (front - .15) * 2)); this.pass(this.rayM, this.c1, this.a1); u.rk.value = this.rays; u.ry.value = this.c1.texture } this.pass(this.outM, null, this.rt);
  }
}
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
