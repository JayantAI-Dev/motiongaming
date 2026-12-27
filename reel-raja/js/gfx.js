// Renderer, sky, air (sun-tinted haze), and the final picture: sunbeams, bloom, tone curve, grade. Draws one view or several (split screen).
import * as THREE from 'three';
export const base = new URL('../', import.meta.url).href, VER = '1';
export const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && innerWidth < 1100;
// shared by every material: the air and the sun, kept in view space, and the clear water over the sea floor
export const AIR = { fogSunV: { value: new THREE.Vector3() }, fogUp: { value: new THREE.Vector4() }, fogSunC: { value: new THREE.Color() }, fogK: { value: new THREE.Vector3(.002, .0, .5) }, sunC: { value: new THREE.Color() }, uT: { value: 0 }, uWind: { value: .3 }, PX: { value: 600 },
  wBot: { value: 10.5 }, wAbs: { value: new THREE.Vector3(.30, .055, .045) }, wScat: { value: new THREE.Color('#0a6f86') }, caus: { value: null }, vInv: { value: new THREE.Matrix4() }, under: { value: 0 }, wK: { value: new THREE.Vector3(.16, .06, .05) }, wC: { value: new THREE.Color('#0a6f86') } };
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vFogP;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vFogP = mvPosition.xyz;
#endif`;
// below the surface: colour fades with every metre, light falls from above and glows towards the sun
export const DEEP_FN = `uniform float under; uniform vec3 wK, wC; uniform mat4 vInv;
vec3 deepAir(vec3 dv){ float up = dot(dv, fogUp.xyz); return wC * (mix(.34, 1.25, smoothstep(-.7, .9, up)) + 1.5 * pow(max(dot(dv, fogSunV) * .5 + .5, 0.), 9.)) * exp(min(fogUp.w, 0.) * .045); }
vec3 deepAt(vec3 col, vec3 vp){ float d = length(vp), wy = min((vInv * vec4(vp, 1.)).y, 0.); return mix(deepAir(vp / max(d, .001)), col * exp(wK * wy * .30), exp(-wK * d)); }`;
export const FOG_FN = `uniform vec3 fogSunV; uniform vec4 fogUp; uniform vec3 fogSunC; uniform vec3 fogK;
vec4 airAt(vec3 P, vec3 base){ float d = length(P), t = fogK.z * dot(P, fogUp.xyz); float hf = exp(-fogK.z * max(fogUp.w, 0.)) * (abs(t) > .002 ? (1. - exp(-clamp(t, -8., 60.))) / t : 1.); float a = 1. - exp(-d * (fogK.x + fogK.y * hf)); float s = pow(max(dot(P / d, fogSunV), 0.), 5.); return vec4(mix(base, fogSunC, s), a); }`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogP;
${FOG_FN}
${DEEP_FN}
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
if (under > .5) gl_FragColor.rgb = deepAt(gl_FragColor.rgb, vFogP); else { vec4 air = airAt(vFogP, fogColor); gl_FragColor.rgb = mix(gl_FragColor.rgb, air.rgb, air.a); }
#endif`;
// what the sea does to anything below it: red goes first, then the rest turns to water colour. Light nets dance on the floor.
export const SEA_FN = `uniform vec3 wAbs, wScat; uniform float wBot; uniform sampler2D caus; uniform float uT;
vec3 undersea(vec3 col, vec3 vp){ vec3 wp = (vInv * vec4(vp, 1.)).xyz; if (wp.y > .15) return col; float dep = max(-wp.y, 0.), up = max(dot(normalize(-vp), fogUp.xyz), .16), path = dep * (1. + .75 / up); vec2 q = wp.xz; float a = texture2D(caus, q / 9. + vec2(uT * .021, uT * .013)).r, b = texture2D(caus, q / 7.1 - vec2(uT * .017, -uT * .023)).r; col *= 1. + (min(a, b) * 5.4 - .55) * smoothstep(0., .8, dep) * exp(-dep * .10); if (under > .5) return col; vec3 T = exp(-wAbs * path) * smoothstep(wBot, wBot * .55, dep); return mix(col, col * T + wScat * (1. - T) , smoothstep(.15, -.1, wp.y)); }`;
// every material goes through here so that it shares the air; patch(shader) may add its own code; sea = parts of it stand under water
export function mat(m, patch, key, sea) {
  m.onBeforeCompile = s => { for (const k in AIR) s.uniforms[k] = AIR[k]; if (patch) patch(s); if (sea) s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + (s.fragmentShader.includes('uniform float uT;') ? SEA_FN.replace('uniform float uT;', '') : SEA_FN)).replace('#include <fog_fragment>', 'gl_FragColor.rgb = undersea(gl_FragColor.rgb, vFogP);\n#include <fog_fragment>') };
  m.customProgramCacheKey = () => (key || (patch ? patch.toString() : 'air')) + (sea ? 'S' : ''); return m;
}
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
    const S = this.scene = new THREE.Scene(); S.fog = new THREE.FogExp2('#fff', .001); this.cam = new THREE.PerspectiveCamera(55, 1, .2, 4200); this.cam.layers.enable(1); this.pm = new THREE.PMREMGenerator(r);
    this.sun = new THREE.DirectionalLight('#fff', 1); this.sun.castShadow = q > 0; const c = this.sun.shadow; c.mapSize.set(q > 1 ? 2048 : 1024, q > 1 ? 2048 : 1024); c.camera.near = 1; c.camera.far = 260; c.bias = -.0005; c.normalBias = .03; c.radius = 2.5; S.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight('#fff', '#345', .4); S.add(this.hemi);
    this.skyU = { skyT: { value: null }, skyG: { value: 1 } };
    this.skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: { ...this.skyU, ...AIR, low: { value: new THREE.Color() } }, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99995; }',
      fragmentShader: `varying vec3 d; uniform vec3 low; ${FOG_FN} ${DEEP_FN} ${SKY_FN} void main(){ vec3 n = normalize(d); if (under > .5) { gl_FragColor = vec4(deepAir(normalize(transpose(mat3(vInv)) * n)), 1.); return; } float el = asin(clamp(n.y, -1., 1.)) * 57.29578; vec3 c = skyAt(n); gl_FragColor = vec4(mix(low, c, smoothstep(-1.2, -.1, el)), 1.); }` });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), this.skyM); this.sky.frustumCulled = false; this.sky.renderOrder = 3; S.add(this.sky);
    const quad = this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(quad); this.qc = new THREE.Camera();
    const P = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: FS, fragmentShader: 'varying vec2 vUv;' + f, depthTest: false, depthWrite: false });
    this.brightM = P({ t: { value: null }, px: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 px; vec3 g(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(12.)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(1.05, 2.8, l) / (1. + l * .12); } void main(){ gl_FragColor = vec4((g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.))) * .25, 1.); }`);
    this.blurM = P({ t: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, vUv).rgb * .227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316; c += (texture2D(t, vUv + d * 3.23).rgb + texture2D(t, vUv - d * 3.23).rgb) * .0703; gl_FragColor = vec4(c, 1.); }`);
    // sunbeams: bright sky smeared away from the sun, so rocks and spray cut shafts in it
    this.rayM = P({ t: { value: null }, s: { value: new THREE.Vector3() } }, `uniform sampler2D t; uniform vec3 s; void main(){ vec2 d = (s.xy - vUv) * .052; vec2 u = vUv; vec3 a = vec3(0.); float w = 1.; for (int i = 0; i < 18; i++) { a += min(texture2D(t, u).rgb, vec3(3.)) * w; w *= .94; u += d; } gl_FragColor = vec4(a / 18. * s.z, 1.); }`);
    this.outM = P({ t: { value: null }, b0: { value: null }, b1: { value: null }, ry: { value: null }, rk: { value: 0 }, bl: { value: .5 }, grade: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1.1 }, ex: { value: 1 }, vig: { value: .3 }, rush: { value: 0 }, dip: { value: 0 }, asp: { value: 1 }, wet: { value: 0 }, uT: AIR.uT }, `uniform sampler2D t, b0, b1, ry; uniform float bl, sat, ex, vig, rush, dip, asp, uT, rk, wet; uniform vec3 grade; ${TM}
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec2 drops(vec2 u, float s){ vec2 g = u * vec2(asp, 1.) * s, c = floor(g), f = fract(g) - .5; float r = h(c), k = fract(uT * .5 + r * 7.); vec2 o = (vec2(h(c + 3.), h(c + 7.)) - .5) * .5; o.y += k * k * .3; f += o; float d = length(f * vec2(1.2, 1.)), z = (.10 + .16 * h(c + 5.)) * (1. - k * .6); return r < wet * .55 ? f * smoothstep(z, z * .5, d) * 1.4 / s * 3. : vec2(0.); }
      void main(){ vec2 c = vUv - .5; vec2 uv = vUv; if (dip > .01) uv += vec2(sin(vUv.y * 9. + uT * 1.3), cos(vUv.x * 8. + uT * 1.1)) * .0016 * dip; if (wet > .01) uv -= drops(vUv, 7.) + drops(vUv + .37, 12.); vec3 x = texture2D(t, uv).rgb;
        if (rush > .01) { float e = smoothstep(.22, .75, length(c * vec2(min(asp, 1.6) / 1.6, 1.))); vec3 s = x; for (int i = 1; i < 6; i++) s += texture2D(t, uv - c * float(i) * .020 * rush * e).rgb; x = s / 6.; }
        x += (texture2D(b0, uv).rgb * .6 + texture2D(b1, uv).rgb * .8) * bl; if (rk > 0.) x += texture2D(ry, uv).rgb * rk; x *= ex * grade; x = aces(x); float l = dot(x, vec3(.3, .59, .11)); x = max(mix(vec3(l), x, sat), 0.); x = mix(x, x * x * (3. - 2. * x), .22); x *= 1. - vig * smoothstep(.35, .95, length(c * vec2(1., 1.1)) * 1.25);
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
    this.P = P; const old = this.skyU.skyT.value, t = await tex('sky-' + P.sky, { generateMipmaps: false, minFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping }); this.skyU.skyT.value = t; if (old) old.dispose(); this.skyM.uniforms.low.value.set(P.deep); this.skyU.skyG.value = P.gain || 1;
    AIR.under.value = 0; const env = new THREE.Scene(), m = new THREE.Mesh(this.sky.geometry, this.skyM); m.frustumCulled = false; env.add(m); if (this.envT) this.envT.dispose(); this.envT = this.pm.fromScene(env, 0, .1, 50); this.scene.environment = this.envT.texture; this.scene.environmentIntensity = P.env;
    const a = P.sun[0] * Math.PI / 180, e = P.sun[1] * Math.PI / 180; this.sunD = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); this.lightD = this.sunD.clone(); if (this.lightD.y < .28) { this.lightD.y = .28; this.lightD.normalize() }
    this.sun.color.set(P.sunC); this.sun.intensity = P.sunI; AIR.sunC.value.set(P.sunC).multiplyScalar(P.sunI); this.hemi.color.set(P.hemi[0]); this.hemi.groundColor.set(P.hemi[1]); this.hemi.intensity = P.hemi[2]; this.scene.fog.color.set(P.fog); AIR.fogSunC.value.set(P.fogSun); AIR.fogK.value.set(...P.fogK); AIR.uWind.value = P.wind; AIR.wAbs.value.set(...P.abs); AIR.wScat.value.set(P.deep); AIR.wBot.value = P.bot || 10.5; AIR.wK.value.set(...P.uk); AIR.wC.value.set(P.uc); const u = this.outM.uniforms; u.grade.value.set(...P.grade); u.sat.value = P.sat; u.ex.value = P.ex; u.bl.value = P.bloom; u.vig.value = P.vig; this.rays = P.rays;
  }
  air(cam) { const v = cam.matrixWorldInverse; AIR.fogSunV.value.copy(this.sunD).transformDirection(v); const up = AIR.fogUp.value; _v.set(0, 1, 0).transformDirection(v); up.set(_v.x, _v.y, _v.z, cam.matrixWorld.elements[13]); AIR.vInv.value.copy(cam.matrixWorld) }
  // sunlight and shadows follow the action
  aim(x, y, z, R) { const S = this.sun, q = S.shadow.camera, k = 2 * R / S.shadow.mapSize.x; S.target.position.set(Math.round(x / k) * k, y, Math.round(z / k) * k); S.position.copy(S.target.position).addScaledVector(this.lightD, 130); S.target.updateMatrixWorld(); if (this.sr !== R) { this.sr = R; q.left = q.bottom = -R; q.right = q.top = R; q.updateProjectionMatrix() } this.r.shadowMap.needsUpdate = true }
  pass(m, to, t) { if (t) m.uniforms.t.value = t.texture; this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc) }
  render(i = 0) {
    const r = this.r, c = this.cam; this.sky.position.copy(c.position); this.sky.updateMatrixWorld(); this.air(c); AIR.PX.value = this.H / (2 * Math.tan(c.fov * Math.PI / 360)); r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, c);
    const B = this.brightM.uniforms.px.value; B.set(1.2 / this.W, 1.2 / this.H); this.pass(this.brightM, this.a0, this.rt); const D = this.blurM.uniforms.d.value, bl = (a, b, k) => { D.set(k / a.width, 0); this.pass(this.blurM, b, a); D.set(0, k / a.height); this.pass(this.blurM, a, b) }; bl(this.a0, this.b0, 1.1); this.pass(this.blurM, this.a1, this.a0);
    const u = this.outM.uniforms, s = this.rayM.uniforms.s.value; _v.copy(this.sunD).transformDirection(c.matrixWorldInverse); const front = -_v.z; u.rk.value = 0; if (front > .15 && this.rays > 0 && this.q > 0) { _w.copy(c.position).addScaledVector(this.sunD, 1000).project(c); s.set(_w.x * .5 + .5, _w.y * .5 + .5, Math.min(1, (front - .15) * 2)); this.pass(this.rayM, this.c1, this.a1); u.rk.value = this.rays; u.ry.value = this.c1.texture }
    bl(this.a1, this.b1, 1.2); bl(this.a1, this.b1, 2.2); u.b0.value = this.a0.texture; u.b1.value = this.a1.texture; r.setRenderTarget(null); const R = this.rect(i); r.setViewport(...R); this.outM.uniforms.t.value = this.rt.texture; this.quad.material = this.outM; r.render(this.qs, this.qc);
  }
}
