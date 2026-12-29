// Renderer, light and air, and the final picture: mist, sunbeams through the trees, lens blur, bloom, colour.
import * as THREE from 'three';

export const VER = '1';
export const base = new URL('../', import.meta.url).href;
export const isTouch = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && innerWidth < 1100);

// Values shared by every material.
export const AIR = {
  uT: { value: 0 }, uWind: { value: .4 }, uWindD: { value: new THREE.Vector2(1, 0) },
  camW: { value: new THREE.Matrix4() }, sunV: { value: new THREE.Vector3(0, 1, 0) }, sunW: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color() },
  fogA: { value: new THREE.Color() }, fogB: { value: new THREE.Color() }, fogK: { value: new THREE.Vector4(.006, .02, .25, 0) },
  shadeT: { value: null }, shadeR: { value: new THREE.Vector4(-120, -120, 1 / 240, 1 / 240) }, shadeK: { value: new THREE.Vector3(1, 1, 40) },
  uEye: { value: new THREE.Vector3() }, uPart: { value: 0 }, uWet: { value: 0 },
};

THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogP = mvPosition.xyz;\n#endif';
// fogK: thickness everywhere, extra thickness near the ground, how fast that fades with height, ground level of the mist
export const FOG_FN = `
uniform vec3 fogA, fogB, sunW, uEye; uniform vec4 fogK; uniform mat4 camW;
vec4 airTo(vec3 wp) {
  vec3 d = wp - uEye; float L = length(d); vec3 n = d / max(L, .001);
  float h0 = uEye.y - fogK.w, k = fogK.z * d.y;
  float low = exp(-fogK.z * max(h0, -2.)) * (abs(k) > .003 ? (1. - exp(-clamp(k, -6., 60.))) / k : 1.);
  float a = 1. - exp(-L * (fogK.x + fogK.y * low));
  float s = max(dot(n, sunW), 0.);
  return vec4(mix(fogA, fogB, pow(s, 6.) * .85 + pow(s, 2.) * .15), a);
}`;
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogP;\n' + FOG_FN + '\n#endif';
THREE.ShaderChunk.fog_fragment = '#ifdef USE_FOG\n{ vec4 air = airTo((camW * vec4(vFogP, 1.)).xyz); gl_FragColor.rgb = mix(gl_FragColor.rgb, air.rgb, air.a); }\n#endif';

// The trees' roof, stored as a small map of the place: red = how much sky is seen, green = how much sun gets through.
const SHADE = `
#ifdef USE_FOG
{ vec3 wp = (camW * vec4(vFogP, 1.)).xyz; vec4 sh = texture2D(shadeT, (wp.xz - shadeR.xy) * shadeR.zw);
  float up = smoothstep(2., 15., wp.y - sh.b * 12.); float sky = mix(mix(1., sh.r, shadeK.x), 1., up); float far = smoothstep(shadeK.z * .7, shadeK.z, length(vFogP));
  reflectedLight.indirectDiffuse *= sky; reflectedLight.indirectSpecular *= sky * sky;
  reflectedLight.directDiffuse *= mix(1., mix(sh.g, 1., up), far * shadeK.y); reflectedLight.directSpecular *= mix(1., mix(sh.g, 1., up), far * shadeK.y); }
#endif`;

// Every material goes through here so that it shares the air and the shade.
export function mat(m, patch, key) {
  m.onBeforeCompile = s => {
    for (const k in AIR) s.uniforms[k] = AIR[k];
    s.fragmentShader = s.fragmentShader.replace('#include <common>', 'uniform sampler2D shadeT; uniform vec4 shadeR; uniform vec3 shadeK; uniform float uT, uWet; uniform vec3 sunV, sunC;\n#include <common>');
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n/*extra light*/\n' + SHADE);
    if (patch) patch(s);
  };
  m.customProgramCacheKey = () => key || (patch ? patch.toString() : 'air');
  return m;
}

const loader = new THREE.TextureLoader();
export const tex = (n, o = {}) => loader.loadAsync(base + 'img/' + n + '.webp?v=' + VER).then(t => {
  t.colorSpace = n.endsWith('-n') ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; Object.assign(t, o); return t;
});

const NOISE = `float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + 1.), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 17.; a *= .5; } return s; }`;
const SKY = `varying vec3 d; uniform vec3 top, mid, low, cloudC, cloudS, sunCol; uniform vec4 ck; uniform float night; ${NOISE}
void main(){ vec3 n = normalize(d); float y = max(n.y, 0.), s = max(dot(n, sunW), 0.);
  vec3 c = mix(low, mid, smoothstep(0., .22, y)); c = mix(c, top, smoothstep(.15, .8, y)); c += sunCol * (pow(s, 6.) * .12 + pow(s, 40.) * .35 + pow(s, 900.) * 6.);
  if (night > .5) { vec2 g = vec2(atan(n.x, n.z) * 95., n.y * 150.); vec2 gi = floor(g); float r = h21(gi); vec2 o = vec2(h21(gi + 3.), h21(gi + 9.)) - .5; float st = r > .93 ? smoothstep(.12, .0, length(fract(g) - .5 - o * .6)) * (r - .93) * 14. : 0.; c += vec3(.8, .9, 1.) * st * smoothstep(.05, .3, y) * .7; float m = smoothstep(.99945, .99965, dot(n, sunW)); c = mix(c, vec3(3.4, 3.3, 3.) * (.75 + .35 * fbm(n.xz * 60.)), m); }
  // clouds: a sheet at a fixed height, lit from the sun's side by a few steps towards it
  if (n.y > .015) { vec2 p = n.xz / (n.y + .12) * ck.x + ck.w; float q = fbm(p) , e = smoothstep(ck.y, ck.y + ck.z, q); float t = 0.; vec2 dir = sunW.xz * .09; for (int i = 1; i < 5; i++) t += max(fbm(p + dir * float(i)) - ck.y, 0.); vec3 cc = mix(cloudC, cloudS, 1. - exp(-t * 3.2)); cc += sunCol * pow(s, 8.) * .25 * exp(-t * 4.); c = mix(c, cc, e * smoothstep(.015, .16, n.y)); }
  c = mix(fogMix(n), c, smoothstep(-.01, .11, n.y)); gl_FragColor = vec4(c, 1.); }`;

const FSV = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export class Gfx {
  constructor(canvas, q) {
    this.q = q; this.canvas = canvas;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
    r.autoClear = false; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    const S = this.scene = new THREE.Scene(); S.fog = new THREE.FogExp2('#fff', .001);
    this.cam = new THREE.PerspectiveCamera(60, 1, .08, 900); this.cam.rotation.order = 'YXZ'; S.add(this.cam); this.pm = new THREE.PMREMGenerator(r);
    this.sun = new THREE.DirectionalLight('#fff', 1); this.sun.castShadow = true;
    const c = this.sun.shadow, ss = q > 1 ? 2048 : 1024; c.mapSize.set(ss, ss); c.camera.near = 1; c.camera.far = 190; c.bias = -.00012; c.normalBias = .025; c.radius = 2; this.R = q > 1 ? 42 : 30; const R = this.R; Object.assign(c.camera, { left: -R, right: R, top: R, bottom: -R }); c.camera.updateProjectionMatrix();
    this.hemi = new THREE.HemisphereLight('#fff', '#345', .4); S.add(this.sun, this.sun.target, this.hemi);
    // two lamps for fire and flares, and one beam for the torch or the headlights: always there, usually at zero, so nothing has to be rebuilt when one is lit
    this.pl = [0, 1].map(() => { const l = new THREE.PointLight('#ff8a3c', 0, 34, 1.6); S.add(l); return l }); this.spot = new THREE.SpotLight('#ffe9c4', 0, 95, .5, .75, 1.15); S.add(this.spot, this.spot.target);
    const U = this.skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, cloudC: { value: new THREE.Color() }, cloudS: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() }, ck: { value: new THREE.Vector4(1, .5, .3, 0) }, night: { value: 0 }, sunW: AIR.sunW, fogA: AIR.fogA, fogB: AIR.fogB };
    this.skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99999; }', fragmentShader: SKY.replace('void main()', 'uniform vec3 sunW, fogA, fogB; vec3 fogMix(vec3 n){ float s = max(dot(n, sunW), 0.); return mix(fogA, fogB, pow(s, 6.) * .85 + pow(s, 2.) * .15); }\nvoid main()') });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), this.skyM); this.sky.frustumCulled = false; this.sky.renderOrder = 5; S.add(this.sky);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    const P = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: FSV, fragmentShader: 'varying vec2 vUv;\n' + f, depthTest: false, depthWrite: false });
    const DEP = 'uniform sampler2D dT; uniform vec2 nf; float lin(vec2 u){ float z = texture2D(dT, u).r * 2. - 1.; return 2. * nf.x * nf.y / (nf.y + nf.x - z * (nf.y - nf.x)); }\n';
    this.brightM = P({ t: { value: null }, px: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 px; vec3 g(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(9.)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(.95, 2.6, l) / (1. + l * .15); } void main(){ gl_FragColor = vec4((g(vec2(-1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1.))) * .25, 1.); }');
    this.blurM = P({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 d; void main(){ vec4 c = texture2D(t, vUv) * .227; c += (texture2D(t, vUv + d * 1.385) + texture2D(t, vUv - d * 1.385)) * .316; c += (texture2D(t, vUv + d * 3.23) + texture2D(t, vUv - d * 3.23)) * .0703; gl_FragColor = c; }');
    // Light in the mist: walk along each line of sight and ask the shadow map whether the sun reaches that point.
    this.volM = P({ dT: { value: null }, nf: { value: new THREE.Vector2() }, sm: { value: null }, sM: { value: new THREE.Matrix4() }, iP: { value: new THREE.Matrix4() }, uEye: AIR.uEye, camW: AIR.camW, sunW: AIR.sunW, fogK: AIR.fogK, uT: AIR.uT, k: { value: 1 } }, DEP + `
      #include <packing>
      uniform sampler2D sm; uniform mat4 sM, iP, camW; uniform vec3 uEye, sunW; uniform vec4 fogK; uniform float k, uT;
      float lit(vec3 p){ vec3 s = (sM * vec4(p, 1.)).xyz; if (s.x < .01 || s.y < .01 || s.x > .99 || s.y > .99 || s.z > 1.) return .55; return step(s.z - .002, unpackRGBAToDepth(texture2D(sm, s.xy))); }
      void main(){ vec4 v = iP * vec4(vUv * 2. - 1., 1., 1.); vec3 vd = v.xyz / v.w; vd /= -vd.z; float z = min(lin(vUv), 60.); vec3 w = mat3(camW) * vd; float L = z * length(vd); vec3 n = normalize(w);
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), a = 0.; const int N = 22; float st = L / float(N);
        for (int i = 0; i < N; i++) { vec3 p = uEye + n * st * (float(i) + j); a += lit(p) * (fogK.x + fogK.y * exp(-fogK.z * max(p.y - fogK.w, 0.))); }
        float s = max(dot(n, sunW), 0.), ph = .10 + .9 * pow(s, 5.); gl_FragColor = vec4(vec3(1. - exp(-a * st * 1.7)) * ph * k, 1.); }`);
    this.rayM = P({ t: { value: null }, s: { value: new THREE.Vector3() } }, 'uniform sampler2D t; uniform vec3 s; void main(){ vec2 d = (s.xy - vUv) * .05, u = vUv; vec3 a = vec3(0.); float w = 1.; for (int i = 0; i < 18; i++) { a += min(texture2D(t, u).rgb, vec3(3.)) * w; w *= .94; u += d; } gl_FragColor = vec4(a / 18. * s.z, 1.); }');
    // The long lens: anything away from the focus distance melts into soft discs.
    this.dofM = P({ t: { value: null }, dT: { value: null }, nf: { value: new THREE.Vector2() }, fd: { value: 10 }, ap: { value: 0 }, px: { value: new THREE.Vector2() }, mx: { value: 14 } }, DEP + `uniform sampler2D t; uniform float fd, ap, mx; uniform vec2 px;
      float coc(float z){ return clamp((1. / fd - 1. / z) * ap, -1., 1.); }
      void main(){ float z = lin(vUv), c0 = coc(z), a0 = abs(c0); vec3 s = texture2D(t, vUv).rgb; float w = 1.; float R = 0.; vec2 q; float ga = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831;
        for (int i = 1; i < 42; i++) { float r = sqrt(float(i) / 41.), g = float(i) * 2.39996 + ga; q = vec2(cos(g), sin(g)) * r * mx * px; float zz = lin(vUv + q), c = coc(zz), e = zz > z ? min(abs(c), a0 * 1.2) : abs(c); float m = smoothstep(r - .12, r + .04, e); vec3 x = min(texture2D(t, vUv + q).rgb, vec3(6.)); m *= 1. + dot(x, vec3(.33)) * .7; s += x * m; w += m; }
        gl_FragColor = vec4(s / w, 1.); }`);
    this.outM = P({ t: { value: null }, b0: { value: null }, b1: { value: null }, ry: { value: null }, vl: { value: null }, vk: { value: new THREE.Color(0, 0, 0) }, rk: { value: 0 }, bl: { value: .5 }, tint: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1 }, ex: { value: 1 }, vig: { value: .3 }, flash: { value: 0 }, fear: { value: 0 }, px: { value: new THREE.Vector2() }, uT: AIR.uT }, `uniform sampler2D t, b0, b1, ry, vl; uniform float bl, sat, ex, vig, uT, rk, flash, fear; uniform vec3 tint, vk; uniform vec2 px;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 c = vUv - .5; vec3 x = texture2D(t, vUv).rgb; vec3 bx = (texture2D(t, vUv + vec2(px.x, 0.)).rgb + texture2D(t, vUv - vec2(px.x, 0.)).rgb + texture2D(t, vUv + vec2(0., px.y)).rgb + texture2D(t, vUv - vec2(0., px.y)).rgb) * .25; x = max(x + clamp(x - bx, -.25, .25) * .35, 0.);
        x += (texture2D(b0, vUv).rgb * .5 + texture2D(b1, vUv).rgb * .8) * bl; if (rk > 0.) x += texture2D(ry, vUv).rgb * rk; x += texture2D(vl, vUv).r * vk;
        x = aces(x * ex * tint); float l = dot(x, vec3(.3, .59, .11)); x = max(mix(vec3(l), x, sat - fear * .5), 0.); x = mix(x, x * x * (3. - 2. * x), .25); x *= 1. - (vig + fear * .6) * smoothstep(.3, .95, length(c * vec2(1., 1.1)) * 1.25);
        x = mix(12.92 * x, 1.055 * pow(max(x, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, x)); gl_FragColor = vec4((flash < 0. ? x * (1. + flash) : mix(x, vec3(1.), flash)) + (h(gl_FragCoord.xy + fract(uT)) - .5) / 90., 1.); }`);
    this.clear = 0; this.scale = 1; this.ms = 16; this.focus = 0; this.fd = 10; this.size();
  }
  size() {
    const w = innerWidth, h = innerHeight, max = this.q > 1 ? 1.75 : this.q > 0 ? 1.4 : 1, pr = Math.min(devicePixelRatio || 1, max) * this.scale, W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr));
    this.r.setPixelRatio(1); this.r.setSize(W, H, false); if (W === this.W && H === this.H) return; this.W = W; this.H = H;
    for (const k of ['rt', 'rf', 'a0', 'b0', 'a1', 'b1', 'c1', 'v0', 'v1']) if (this[k]) this[k].dispose();
    const o = { type: THREE.HalfFloatType, depthBuffer: false }, T = (d, x = {}) => new THREE.WebGLRenderTarget(Math.max(2, W >> d), Math.max(2, H >> d), { ...o, ...x });
    const D = new THREE.DepthTexture(W, H); D.type = THREE.UnsignedIntType; this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.q > 0 ? 4 : 2, depthTexture: D });
    this.rf = T(0); this.a0 = T(2); this.b0 = T(2); this.a1 = T(4); this.b1 = T(4); this.c1 = T(4); this.v0 = T(2); this.v1 = T(2);
    this.cam.aspect = W / H; this.cam.updateProjectionMatrix(); if (this.onSize) this.onSize(W, H);
  }
  // Keep it smooth: draw fewer pixels when frames run long.
  pace(ms) {
    if (this.fixed || ms > 200) return; this.ms += (ms - this.ms) * .05; this.pt = (this.pt || 0) + 1; if (this.pt < 80) return;
    if (this.ms > 22 && this.scale > .5) { this.scale = Math.max(.5, this.scale * .86); this.size(); this.pt = 0 }
    else if (this.ms < 17.6 && this.scale < 1 && this.pt > 420) { this.scale = Math.min(1, this.scale * 1.09); this.size(); this.pt = 0 }
  }
  setPlace(P) {
    this.P = P; this.volcano(P); const U = this.skyU, C = (c, v, g = 1) => c.set(v).multiplyScalar(g);
    const a = P.sun[0] * Math.PI / 180, e = P.sun[1] * Math.PI / 180; this.sunD = AIR.sunW.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); this.lightD = this.sunD.clone(); if (this.lightD.y < .3) { this.lightD.y = .3; this.lightD.normalize() }
    C(U.top.value, ...P.sky.top); C(U.mid.value, ...P.sky.mid); C(U.low.value, ...P.sky.low); C(U.cloudC.value, ...P.sky.cloud); C(U.cloudS.value, ...P.sky.shade); C(U.sunCol.value, ...P.sky.glow); U.ck.value.set(...P.sky.ck); U.night.value = P.night ? 1 : 0;
    C(AIR.fogA.value, ...P.fogA); C(AIR.fogB.value, ...P.fogB); AIR.fogK.value.set(...P.fogK); AIR.uWind.value = P.wind; AIR.uWet.value = P.wet || 0;
    this.sun.color.set(P.sunC); this.sun.intensity = P.sunI; AIR.sunC.value.set(P.sunC).multiplyScalar(P.sunI); this.hemi.color.set(P.hemi[0]); this.hemi.groundColor.set(P.hemi[1]); this.hemi.intensity = P.hemi[2]; AIR.shadeK.value.set(P.shade[0], P.shade[1], this.R);
    const env = new THREE.Scene(), m = new THREE.Mesh(this.sky.geometry, this.skyM); m.frustumCulled = false; env.add(m); if (this.envT) this.envT.dispose(); this.envT = this.pm.fromScene(env, 0, .1, 50); this.scene.environment = this.envT.texture; this.scene.environmentIntensity = P.env;
    const u = this.outM.uniforms; u.tint.value.set(...P.tcol); u.sat.value = P.sat; u.ex.value = P.ex; u.bl.value = P.bloom; u.vig.value = P.vig; this.vol = new THREE.Color(P.sunC).multiplyScalar(P.beam); this.rays = P.rays;
  }
  // The mountain on the horizon: a cone with ridges, snow of ash, and a slow column of smoke. vol: [compass direction, how angry it is]
  volcano(P) {
    if (this.volc) { this.scene.remove(this.volc); this.volc = null } if (!P.vol) return; const [dir, hot] = P.vol, a = dir * Math.PI / 180, n = 96, m = 26, pos = [], ix = [], g = new THREE.BufferGeometry(), H = 235, W = 470; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const t = j / m, b = i / n * Math.PI * 2, ridge = Math.abs(Math.sin(b * 7 + Math.sin(b * 3) * 1.4 + t * 1.3)) * .5 + Math.abs(Math.sin(b * 17 + t * 3)) * .22, r = 34 + (W - 34) * Math.pow(t, 1.35) * (1 + .16 * ridge * Math.sin(t * Math.PI)), y = H * Math.pow(1 - t, 1.75) + (j === 0 ? 5 * Math.sin(b * 5) : 0) + ridge * 22 * Math.sin(t * Math.PI); pos.push(Math.cos(b) * r, y - 14, Math.sin(b) * r); if (j < m && i < n) { const k = j * (n + 1) + i; ix.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1) } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const U = { sunW: AIR.sunW, sunC: AIR.sunC, fogA: AIR.fogA, fogB: AIR.fogB, uT: AIR.uT, hot: { value: Math.max(0, hot) }, day: { value: P.night ? .12 : 1 } };
    const G = this.volc = new THREE.Group(), M = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: 'varying vec3 p, n, w; void main(){ p = position; n = normal; vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * q; }', fragmentShader: `varying vec3 p, n, w; uniform vec3 sunW, sunC, fogA, fogB; uniform float uT, hot, day; ${NOISE}
      void main(){ vec3 N = normalize(n); float l = max(dot(N, sunW), 0.); float t = clamp((p.y + 14.) / 235., 0., 1.); float f = fbm(p.xz * .05 + p.y * .02); vec3 c = mix(vec3(.05, .085, .035), vec3(.12, .10, .09), smoothstep(.22, .5, t + (f - .5) * .3)); c *= .7 + .7 * f; vec3 o = c * (sunC * l * .34 + mix(fogA, vec3(.5), .3) * .55);
        float a = atan(p.z, p.x), k = 0.; for (int i = 0; i < 5; i++) { float b = float(i) * 1.29 + .4; float d = abs(sin((a - b) * .5)) * 2. + .06 * (fbm(vec2(p.y * .06, float(i))) - .5) * 4.; k = max(k, smoothstep(.028 + .02 * (1. - t), .0, d) * smoothstep(.22 + .1 * float(i % 3), .5, t)); } o += hot * k * vec3(5., 1.05, .12) * (.6 + .4 * fbm(p.xy * .1 - uT * .3)); o += hot * smoothstep(.93, 1., t) * vec3(3., .7, .1);
        vec3 v = normalize(w); float s = max(dot(v, sunW), 0.); vec3 fg = mix(fogA, fogB, pow(s, 6.) * .85 + pow(s, 2.) * .15); o = mix(o, fg, mix(.80, .52, t)); gl_FragColor = vec4(o, 1.); }` })); M.frustumCulled = false; G.add(M);
    const S = new THREE.Mesh(new THREE.PlaneGeometry(300, 420, 1, 1), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u = uv; vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * q; }', fragmentShader: `varying vec2 u; varying vec3 w; uniform vec3 sunC, fogA, sunW; uniform float uT, hot, day; ${NOISE} void main(){ float y = u.y; vec2 p = vec2((u.x - .5) * 2. - y * y * .55, y * 3.2 - uT * .035); float wd = .10 + .55 * pow(y, .8); float n = fbm(p * vec2(2.4, 1.5) + fbm(p * 3.) * .8); float a = smoothstep(wd, wd * .25, abs(p.x) + (n - .5) * .42) * smoothstep(1., .55, y) * smoothstep(0., .03, y); float lit = fbm(p * vec2(2.4, 1.5) + sunW.xy * .16); vec3 c = mix(fogA * .55, sunC * .20 + fogA * .5, clamp(.5 + (n - lit) * 3., 0., 1.)); c = mix(c, vec3(.10, .085, .085), hot * .7); c += hot * vec3(2.4, .5, .08) * smoothstep(.28, 0., y) * (.4 + n); gl_FragColor = vec4(c, a * (.55 + .4 * hot)); }` })); S.position.y = 235 - 22 + 200; S.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a)) * -1; S.frustumCulled = false; S.renderOrder = 6; G.add(S); G.position.set(Math.sin(a) * 640, 0, -Math.cos(a) * 640); G.traverse(o => { if (o.material) o.material.fog = false }); this.scene.add(G); this.volA = G.position.clone();
  }
  // Sunlight and shadows follow the player.
  aim(x, y, z, fx = 0, fz = 0) {
    const S = this.sun, k = 2 * this.R / S.shadow.mapSize.x * 4; x += fx * this.R * .55; z += fz * this.R * .55;
    S.target.position.set(Math.round(x / k) * k, Math.round(y), Math.round(z / k) * k); S.position.copy(S.target.position).addScaledVector(this.lightD, 85); S.target.updateMatrixWorld(); this.r.shadowMap.needsUpdate = true;
  }
  pass(m, to, t) { if (t) m.uniforms.t.value = t.texture; this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc) }
  // clear 0..1: a lens hood, less haze between you and the subject
  air(c) { if (this.P) { const k = 1 - .62 * this.clear, f = this.P.fogK; AIR.fogK.value.set(f[0] * k, f[1] * k, f[2], f[3]) } c.updateMatrixWorld(); AIR.camW.value.copy(c.matrixWorld); AIR.uEye.value.setFromMatrixPosition(c.matrixWorld); AIR.sunV.value.copy(this.sunD).transformDirection(c.matrixWorldInverse) }
  // After a frame: which of these places can really be seen, and which have a leaf or a trunk in front? [x, y, z, how thick the body is there]
  probe(pts, cam) {
    const n = pts.length; if (!this.pbT) { this.pbT = new THREE.WebGLRenderTarget(128, 1, { depthBuffer: false }); this.pbB = new Uint8Array(512); this.pbD = new THREE.DataTexture(new Float32Array(512), 128, 1, THREE.RGBAFormat, THREE.FloatType); this.pbM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { P: { value: this.pbD }, dT: { value: null }, nf: { value: new THREE.Vector2() }, t: { value: null } }, vertexShader: FSV, fragmentShader: 'varying vec2 vUv; uniform sampler2D P, dT; uniform vec2 nf; float lin(vec2 u){ float z = texture2D(dT, u).r * 2. - 1.; return 2. * nf.x * nf.y / (nf.y + nf.x - z * (nf.y - nf.x)); } void main(){ vec4 p = texture2D(P, vec2(vUv.x, .5)); gl_FragColor = vec4(step(p.z - p.w, lin(p.xy)), 0., 0., 1.); }' }) }
    const d = this.pbD.image.data; d.fill(0); for (let i = 0; i < Math.min(128, n); i++) { const [x, y, z, r] = pts[i]; _v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); const dep = -_v.z; _v.set(x, y, z).project(cam); d.set([_v.x * .5 + .5, _v.y * .5 + .5, dep, r], i * 4) } this.pbD.needsUpdate = true; const u = this.pbM.uniforms; u.dT.value = this.rt.depthTexture; u.nf.value.set(cam.near, cam.far); this.pass(this.pbM, this.pbT); this.r.readRenderTargetPixels(this.pbT, 0, 0, 128, 1, this.pbB); this.r.setRenderTarget(null); return pts.slice(0, 128).map((p, i) => d[i * 4] < 0 || d[i * 4] > 1 || d[i * 4 + 1] < 0 || d[i * 4 + 1] > 1 ? -1 : this.pbB[i * 4] > 127 ? 1 : 0);
  }
  reshow() { this.quad.material = this.outM; this.r.setRenderTarget(null); this.r.render(this.qs, this.qc) } // the canvas again, after a probe
  render() {
    const r = this.r, c = this.cam; this.sky.position.copy(AIR.uEye.value.setFromMatrixPosition(c.matrixWorld)); this.air(c); this.sky.position.copy(AIR.uEye.value); this.sky.updateMatrixWorld();
    if (this.volc) this.volc.position.set(this.volA.x + c.position.x * .8, 0, this.volA.z + c.position.z * .8);
    if (this.before) this.before(c); this.air(c); this.sky.position.copy(AIR.uEye.value); this.sky.updateMatrixWorld();
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, c);
    let src = this.rt; const nf = [c.near, c.far];
    if (this.focus > .01) { const u = this.dofM.uniforms; u.dT.value = this.rt.depthTexture; u.nf.value.set(...nf); u.fd.value = this.fd; u.ap.value = this.focus; u.px.value.set(1 / this.W, 1 / this.H); u.mx.value = this.H * .026; this.pass(this.dofM, this.rf, this.rt); src = this.rf }
    this.brightM.uniforms.px.value.set(1.2 / this.W, 1.2 / this.H); this.pass(this.brightM, this.a0, src);
    const D = this.blurM.uniforms.d.value, bl = (a, b, k) => { D.set(k / a.width, 0); this.pass(this.blurM, b, a); D.set(0, k / a.height); this.pass(this.blurM, a, b) };
    bl(this.a0, this.b0, 1.1); this.pass(this.blurM, this.a1, this.a0);
    const u = this.outM.uniforms; u.vk.value.setRGB(0, 0, 0); u.vl.value = this.v0.texture; u.rk.value = 0;
    if (this.q > 0 && this.P && this.P.beam > 0 && this.sun.shadow.map) {
      const v = this.volM.uniforms; v.dT.value = this.rt.depthTexture; v.nf.value.set(...nf); v.sm.value = this.sun.shadow.map.texture; v.sM.value.copy(this.sun.shadow.matrix); v.iP.value.copy(c.projectionMatrixInverse); this.pass(this.volM, this.v0); bl(this.v0, this.v1, 1.2); u.vk.value.copy(this.vol).multiplyScalar(1 - .72 * this.clear);
    }
    _v.copy(this.sunD).transformDirection(c.matrixWorldInverse); const front = -_v.z;
    if (front > .15 && this.rays > 0) { _w.copy(AIR.uEye.value).addScaledVector(this.sunD, 500).project(c); this.rayM.uniforms.s.value.set(_w.x * .5 + .5, _w.y * .5 + .5, Math.min(1, (front - .15) * 2)); this.pass(this.rayM, this.c1, this.a1); u.rk.value = this.rays; u.ry.value = this.c1.texture }
    bl(this.a1, this.b1, 1.2); bl(this.a1, this.b1, 2.2); u.b0.value = this.a0.texture; u.b1.value = this.a1.texture; u.px.value.set(1 / this.W, 1 / this.H); u.t.value = src.texture; this.quad.material = this.outM; r.setRenderTarget(null); r.render(this.qs, this.qc);
  }
}
