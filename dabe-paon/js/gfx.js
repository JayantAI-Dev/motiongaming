// The picture: one shared light model for everything (baked moon and lamps, live torches, moon shadows of people),
// mirror image for polished floors, light marched through dusty air, then bloom, tone curve and grade.
import * as THREE from 'three';
export const base = new URL('../', import.meta.url).href, VER = '1';
export const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && innerWidth < 1100;
const u = v => ({ value: v }), blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
export const NP = 6;
// one set of uniforms for every material in the museum
export const U = { size: u(new THREE.Vector2(36, 28)), H: u(4.4), focus: u(new THREE.Vector3()), cutLow: u(.5), cutOn: u(1), uRefl: u(0), uT: u(0), moonD: u(new THREE.Vector3(.5, -1, -.4)), moonC: u(new THREE.Color(.62, .80, 1.12)), lampC: u(new THREE.Color(1, 1, 1)), torchC: u(new THREE.Color(1.0, .84, .60)), moonK: u(1), kM: u(1), kL: u(1), alarm: u(0),
  kT: u(blank), torchT: u(blank), redT: u(blank), skyT: u(blank), idT: u(blank), fmT: u(blank), flT: u(blank), envT: u(blank), dustT: u(blank), grainT: u(blank), shT: u(blank), shM: u(new THREE.Matrix4()), shOn: u(0), reflT: u(blank), reflM: u(new THREE.Matrix4()), reflOn: u(0), ppl: u(Array.from({ length: NP }, () => new THREE.Vector4(-99, 0, 0, 0))) };
export const LIGHT = `
uniform vec2 size; uniform float H, uRefl, uT, moonK, kM, kL, cutLow, cutOn, shOn, alarm; uniform vec3 focus, moonD, moonC, lampC, torchC; uniform sampler2D kT, torchT, redT, skyT, idT, fmT, flT, envT, shT, grainT; uniform mat4 shM; uniform vec4 ppl[${NP}];
float cutY(vec2 p){ return uRefl > .5 || cutOn < .5 ? 99. : mix(H + .6, cutLow, smoothstep(-.7, .3, p.y - focus.z)); }
vec3 mo(vec3 m){ m = max(m, vec3(0.)); return m * m * kM + m * .19 + .021; }
vec3 la(vec3 l){ return l * l * kL; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 envAt(vec3 r, float rough){ vec3 c = textureLod(envT, vec2(atan(r.x, -r.z) / 6.2831853 + .5, asin(clamp(r.y, -1., 1.)) / 3.14159265 + .5), rough * 6.).rgb; return c * c * 2.; }
// is this point in a shaft of moonlight?
float moonAt(vec3 p){ vec2 q = (p.xz - moonD.xz * (H - p.y) / -moonD.y) / size; return texture2D(skyT, q).r * step(abs(texture2D(idT, q).r - texture2D(idT, p.xz / size).r), .002); }
float moonShadow(vec3 p){ if (shOn < .5) return 1.; vec3 s = (shM * vec4(p, 1.)).xyz; if (any(greaterThan(abs(s.xy - .5), vec2(.495)))) return 1.; float z = s.z - .0016, a = 0.; vec2 t = vec2(1. / 1024.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -.8 : .8, i == 0 || i == 2 ? -.8 : .8) * t * 1.3; a += step(z, texture2D(shT, s.xy + o).r); } return a * .25; }
// the torch map holds, for every spot: direction to the torch, how strong, how far
vec3 torchLight(vec3 p, vec3 n, vec3 v, float rough, vec3 f0, inout vec3 spec){
  vec4 t = texture2D(torchT, (p.xz + n.xz * .16) / size); vec3 o = vec3(0.); if (t.z > .003) { vec2 d2 = t.xy / t.z; float d = max(t.w / t.z, .2); vec3 L = normalize(vec3(d2.x * d, 1.32 - p.y, d2.y * d)); float cy = 1.32 - d * .10, vy = smoothstep(.62, .22, abs(p.y - cy) / (d * .62 + .9)); float nl = max(dot(n, L), 0.); nl = mix(nl, sqrt(nl), .55); o = torchC * t.z * vy * nl * 1.55; vec3 h = normalize(L + v); float a = rough * rough + .02, nh = max(dot(n, h), 0.), q = nh * nh * (a * a - 1.) + 1.; spec += torchC * t.z * vy * min(a * a / (3.14159 * q * q), 9.) * nl * .55 * f0 * 3.; }
  float r = texture2D(redT, (p.xz + n.xz * .16) / size).r; o += vec3(1., .07, .03) * r * smoothstep(3.2, .4, p.y) * (.55 + .45 * n.y); o += vec3(1., .05, .03) * alarm * (.5 + .5 * n.y); return o; }
float feet(vec3 p){ float a = 1.; for (int i = 0; i < ${NP}; i++) { vec2 d = p.xz - ppl[i].xy; float k = dot(d, d); a *= 1. - ppl[i].z * .62 * exp(-k * 9.) * smoothstep(1.1, 0., p.y - ppl[i].w); } return a; }
`;
export const allU = extra => Object.assign({}, U, extra);
const FS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const load = new THREE.TextureLoader();
export const tex = (n, o = {}) => load.loadAsync(base + 'img/' + n + '.webp?v=' + VER).then(t => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; Object.assign(t, o); return t });
export const tile = n => tex(n, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
const HF = THREE.HalfFloatType, rtO = { type: HF, depthBuffer: false };
export const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), { ...rtO, ...o });

export class Gfx {
  constructor(canvas, q) {
    this.q = q; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }); r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0x000000, 1); r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, 1, 90); this.rcam = this.cam.clone(); this.rcam.layers.enable(2); this.cam.layers.enable(1);   // layer 1: only seen directly (floors), layer 2: only in the mirror (the ceiling)
    const quad = this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(quad); this.qc = new THREE.Camera();
    const P = this.P = (un, f) => new THREE.ShaderMaterial({ uniforms: un, vertexShader: FS, fragmentShader: 'varying vec2 vUv;' + f, depthTest: false, depthWrite: false, toneMapped: false });
    this.brightM = P({ t: u(null), px: u(new THREE.Vector2()) }, `uniform sampler2D t; uniform vec2 px; vec3 g(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(10.)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(.75, 2.4, l) / (1. + l * .12); } void main(){ gl_FragColor = vec4((g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.))) * .25, 1.); }`);
    this.blurM = P({ t: u(null), d: u(new THREE.Vector2()) }, `uniform sampler2D t; uniform vec2 d; void main(){ vec4 c = texture2D(t, vUv) * .227; c += (texture2D(t, vUv + d * 1.385) + texture2D(t, vUv - d * 1.385)) * .316; c += (texture2D(t, vUv + d * 3.23) + texture2D(t, vUv - d * 3.23)) * .0703; gl_FragColor = c; }`);
    // light through dust: march from the eye to whatever it sees, adding what the moon, the torches and the red eyes put into the air
    this.airM = P(allU({ dep: u(null), iv: u(new THREE.Matrix4()), eye: u(new THREE.Vector3()), fr: u(0), dustT: U.dustT, amt: u(1) }), `${LIGHT} uniform sampler2D dep, dustT; uniform mat4 iv; uniform vec3 eye; uniform float fr, amt;
      void main(){ float z = texture2D(dep, vUv).r; vec4 w = iv * vec4(vec3(vUv, z) * 2. - 1., 1.); vec3 e = w.xyz / w.w, d = e - eye; float L = length(d); d /= L; float a = d.y < 0. ? max((H - eye.y) / d.y, 0.) : 0., b = min(L, d.y < 0. ? (.02 - eye.y) / d.y : 40.); if (b <= a) { gl_FragColor = vec4(0.); return; }
        const int N = STEPS; float st = (b - a) / float(N), j = ign(gl_FragCoord.xy + fr * 5.588); vec3 s = vec3(0.); for (int i = 0; i < N; i++) { vec3 p = eye + d * (a + (float(i) + j) * st); vec2 uv = p.xz / size; if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) continue; vec4 du = texture2D(dustT, uv); float n = texture2D(grainT, p.xz * .07 + vec2(p.y * .11 - uT * .006, p.y * .05 + uT * .004)).b, k = .35 + du.r * (.35 + n * 1.1); vec3 pk = mix(vec3(1.), vec3(1., .20, .52), clamp(du.g * 2., 0., 1.)); k += du.g * 7.;
          float so = mix(1., .30, smoothstep(.5, 3., p.z - focus.z)); float m = moonAt(p); vec3 c = moonC * m * moonK * .30 * so; vec4 t = texture2D(torchT, uv); if (t.z > .003) { vec2 q = t.xy / t.z; float D = t.w / t.z, vy = smoothstep(1., 0., abs(p.y - 1.32 + D * .10) / (D * .42 + .16)); c += torchC * t.z * vy * (.40 + .5 * pow(max(dot(vec3(q.x, 0., q.y), d), 0.), 3.)); }
          c += vec3(1., .06, .03) * texture2D(redT, uv).r * smoothstep(3., .2, p.y) * .22; s += c * k * pk + pk * vec3(.8, .25, .5) * du.g * .10; } gl_FragColor = vec4(s * st * .062 * amt, 1.); }`.replace('STEPS', q > 1 ? '22' : q ? '15' : '9'));
    this.outM = P({ t: u(null), b0: u(null), b1: u(null), air: u(null), bl: u(.55), grade: u(new THREE.Vector3(1, 1, 1)), sat: u(1.08), ex: u(1.36), vig: u(.42), asp: u(1), uT: U.uT, seen: u(0), dim: u(0) }, `uniform sampler2D t, b0, b1, air; uniform float bl, sat, ex, vig, asp, uT, seen, dim; uniform vec3 grade; vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 c = vUv - .5; vec3 x = texture2D(t, vUv).rgb + texture2D(air, vUv).rgb; x += (texture2D(b0, vUv).rgb * .5 + texture2D(b1, vUv).rgb * .8) * bl; x *= ex * grade; float l0 = dot(x, vec3(.3, .59, .11)); x = mix(x, l0 * vec3(.62, .88, 1.32), .30 * smoothstep(.10, .0, l0)); x = aces(x); float l = dot(x, vec3(.3, .59, .11)); x = max(mix(vec3(l), x, sat), 0.); float e = length(c * vec2(1.05, 1.1)) * 1.25; x *= 1. - vig * smoothstep(.35, .95, e); x = mix(x, x * vec3(1., .42, .34) + vec3(.10, .006, 0.) , seen * smoothstep(.40, .95, e)); x *= 1. - dim;
        x = mix(12.92 * x, 1.055 * pow(max(x, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, x)); gl_FragColor = vec4(x + (h(gl_FragCoord.xy + uT) - .5) / 160., 1.); }`);
    this.shC = new THREE.OrthographicCamera(-8, 8, 8, -8, 1, 40); this.shR = new THREE.WebGLRenderTarget(1024, 1024, { depthTexture: new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType) }); this.shR.depthTexture.minFilter = this.shR.depthTexture.magFilter = THREE.NearestFilter; this.shMat = new THREE.MeshBasicMaterial({ colorWrite: false }); this.casters = new THREE.Scene(); this.over = [];
    this.scale = 1; this.ms = 16; this.fr = 0; this.size();
  }
  size() {
    const w = innerWidth, h = innerHeight, max = this.q > 1 ? 2 : this.q > 0 ? 1.6 : 1.1, pr = Math.min(devicePixelRatio || 1, max) * this.scale; this.r.setPixelRatio(1); const W = Math.round(w * pr), H = Math.round(h * pr); if (W === this.W && H === this.H) return; this.r.setSize(W, H, false); this.W = W; this.H = H;
    for (const k of ['rt', 'a0', 'b0', 'a1', 'b1', 'v0', 'v1', 'rf', 'rg']) if (this[k]) this[k].dispose(); this.rt = new THREE.WebGLRenderTarget(W, H, { type: HF, samples: this.q > 0 ? 4 : 2, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    this.a0 = rt(W / 4, H / 4); this.b0 = rt(W / 4, H / 4); this.a1 = rt(W / 16, H / 16); this.b1 = rt(W / 16, H / 16); const vd = this.q > 1 ? 3 : 4; this.v0 = rt(W / vd, H / vd); this.v1 = rt(W / vd, H / vd); const rd = this.q > 1 ? 2 : 3; if (this.q > 0) { this.rf = rt(W / rd, H / rd, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); U.reflT.value = this.rf.texture }
    this.cam.aspect = W / H; this.cam.updateProjectionMatrix(); this.outM.uniforms.asp.value = W / H; if (this.onSize) this.onSize(W, H);
  }
  // keep it smooth: drop the resolution a little when frames run long
  pace(ms) { if (this.fixed || ms > 200) return; this.ms += (ms - this.ms) * .05; this.pt = (this.pt || 0) + 1; if (this.pt < 80) return; if (this.ms > 21 && this.scale > .5) { this.scale = Math.max(.5, this.scale * .86); this.size(); this.pt = 0 } else if (this.ms < 17.6 && this.scale < 1 && this.pt > 420) { this.scale = Math.min(1, this.scale * 1.09); this.size(); this.pt = 0 } }
  pass(m, to, t) { if (t) m.uniforms.t.value = t.texture; this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc) }
  // moonlight only needs the shadows of people: everything else is baked
  shadows() {
    if (!this.q || !U.moonK.value) { U.shOn.value = 0; return } const f = U.focus.value, d = U.moonD.value, c = this.shC; c.position.set(f.x - d.x * 14, 14, f.z - d.z * 14 - 1); c.up.set(0, 0, 1); c.lookAt(f.x, 0, f.z - 1); c.updateMatrixWorld(); const r = this.r, vis = []; for (const o of this.scene.children) if (!o.userData.cast && o.visible) { vis.push(o); o.visible = false } this.scene.overrideMaterial = this.shMat; r.setRenderTarget(this.shR); r.clear(); r.render(this.scene, c); this.scene.overrideMaterial = null; for (const o of vis) o.visible = true;
    U.shT.value = this.shR.depthTexture; U.shOn.value = 1; U.shM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  }
  mirror() {
    if (!this.q || this.noMirror) { U.reflOn.value = 0; return } const c = this.cam, m = this.rcam; m.fov = c.fov; m.aspect = c.aspect; m.near = c.near; m.far = c.far; m.projectionMatrix.copy(c.projectionMatrix); m.projectionMatrixInverse.copy(c.projectionMatrixInverse); _d.set(0, 0, -1).transformDirection(c.matrixWorld); m.position.set(c.position.x, -c.position.y, c.position.z); m.up.set(0, -1, 0).transformDirection(c.matrixWorld); _u.set(0, 1, 0).transformDirection(c.matrixWorld); m.up.set(_u.x, -_u.y, _u.z); m.lookAt(c.position.x + _d.x, -c.position.y - _d.y, c.position.z + _d.z); m.updateMatrixWorld();
    U.reflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse); U.uRefl.value = 1; m.layers.set(0); m.layers.enable(2); this.r.setRenderTarget(this.rf); this.r.clear(); this.r.render(this.scene, m); U.uRefl.value = 0; U.reflOn.value = 1;
  }
  render(after) {
    const r = this.r, c = this.cam; r.info.reset(); this.fr = (this.fr + 1) % 64; c.updateMatrixWorld(); this.shadows(); this.mirror(); r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, c); const D = this.blurM.uniforms.d.value, bl = (a, b, k) => { D.set(k / a.width, 0); this.pass(this.blurM, b, a); D.set(0, k / a.height); this.pass(this.blurM, a, b) };
    const A = this.airM.uniforms; A.dep.value = this.rt.depthTexture; A.iv.value.copy(c.projectionMatrixInverse).premultiply(c.matrixWorld); A.eye.value.copy(c.position); A.fr.value = this.fr % 8; this.pass(this.airM, this.v0); bl(this.v0, this.v1, 1);
    this.brightM.uniforms.px.value.set(1.2 / this.W, 1.2 / this.H); this.pass(this.brightM, this.a0, this.rt); bl(this.a0, this.b0, 1.1); this.pass(this.blurM, this.a1, this.a0); bl(this.a1, this.b1, 1.2); bl(this.a1, this.b1, 2.2);
    const o = this.outM.uniforms; o.b0.value = this.a0.texture; o.b1.value = this.a1.texture; o.air.value = this.v0.texture; this.pass(this.outM, null, this.rt); if (after) { r.clearDepth(); after(r) }
  }
}
const _d = new THREE.Vector3(), _u = new THREE.Vector3();
