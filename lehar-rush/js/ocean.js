// The sea. Rolling waves come from an inverse Fourier transform of a wind-sea spectrum, worked out once at the start as a
// loop in time (a block of frames the graphics card blends between). On top of that: ripples, a live wave and foam
// simulation around the skis, a mirror of the world, clear water over the reef, and the giant curling wave.
import * as THREE from 'three';
import { AIR, FOG_FN, SKY_FN, mat } from './gfx.js?v=3';
import { rng } from './geo.js?v=3';

// ---------------------------------------------------------------- the spectrum, baked
function fft(re, im, N) {   // 2D inverse, in place
  const lg = Math.log2(N), line = (o, st) => {
    for (let i = 0; i < N; i++) { let j = 0; for (let b = 0; b < lg; b++) j |= (i >> b & 1) << lg - 1 - b; if (j > i) { const a = o + i * st, c = o + j * st; let t = re[a]; re[a] = re[c]; re[c] = t; t = im[a]; im[a] = im[c]; im[c] = t } }
    for (let L = 2; L <= N; L <<= 1) { const h = L >> 1, an = 2 * Math.PI / L; for (let k = 0; k < h; k++) { const cr = Math.cos(an * k), ci = Math.sin(an * k); for (let i = k; i < N; i += L) { const a = o + i * st, b = o + (i + h) * st, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi } } }
  }; for (let y = 0; y < N; y++) line(y * N, 1); for (let x = 0; x < N; x++) line(x, N);
}
function spectrum(N, L, T, F, { lo, hi, wind, seed, pow }) {
  const R = rng(seed), G = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2831853 * R()), n2 = N * N, hr = new Float32Array(n2), hi_ = new Float32Array(n2), kx = new Float32Array(n2), kz = new Float32Array(n2), om = new Float32Array(n2), w0 = 2 * Math.PI / T;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, X = (x < N / 2 ? x : x - N) * 2 * Math.PI / L, Z = (y < N / 2 ? y : y - N) * 2 * Math.PI / L, k = Math.hypot(X, Z); kx[i] = X; kz[i] = Z; if (!k) continue; const lam = 2 * Math.PI / k; om[i] = Math.max(1, Math.round(Math.sqrt(9.81 * k) / w0)) * w0; if (lam < lo || lam > hi) continue; const c = (X * Math.sin(wind) + Z * Math.cos(wind)) / k, d = .12 + .88 * Math.max(0, c) ** 2 + (c < 0 ? .05 : 0), a = Math.sqrt(Math.exp(-1.2 * (lam / hi) ** 4) / k ** pow * d); hr[i] = G() * a; hi_[i] = G() * a }
  const H = new Float32Array(n2 * F), DX = new Float32Array(n2 * F), DZ = new Float32Array(n2 * F), SX = new Float32Array(n2 * F), SZ = new Float32Array(n2 * F), a = new Float32Array(n2), b = new Float32Array(n2), c = new Float32Array(n2), d = new Float32Array(n2), e = new Float32Array(n2), f = new Float32Array(n2);
  for (let q = 0; q < F; q++) { const t = q / F * T; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, j = (N - y) % N * N + (N - x) % N, co = Math.cos(om[i] * t), si = Math.sin(om[i] * t), r = hr[i] * co + hi_[i] * si + hr[j] * co + hi_[j] * si, m = hi_[i] * co - hr[i] * si - hi_[j] * co + hr[j] * si, k = Math.hypot(kx[i], kz[i]) || 1, X = kx[i], Z = kz[i];
      // height + i * push x;   push z + i * 0;   slope x + i * slope z
      const ux = X / k, uz = Z / k; a[i] = r; b[i] = m; const pr = -ux * m, pm = ux * r; a[i] -= pm; b[i] += pr; c[i] = -uz * m; d[i] = uz * r; const sr = -X * m, sm = X * r, tr = -Z * m, tm = Z * r; e[i] = sr - tm; f[i] = sm + tr }
    fft(a, b, N); fft(c, d, N); fft(e, f, N); const o = q * n2; H.set(a, o); DX.set(b, o); DZ.set(c, o); SX.set(e, o); SZ.set(f, o) }
  let s = 0; for (let i = 0; i < H.length; i++) s += H[i] * H[i]; s = 1 / Math.sqrt(s / H.length); for (const A of [H, DX, DZ, SX, SZ]) for (let i = 0; i < A.length; i++) A[i] *= s; return { N, L, T, F, H, DX, DZ, SX, SZ };
}
const tex3 = (d, N, F, type) => { const t = new THREE.Data3DTexture(d, N, N, F); t.format = THREE.RGBAFormat; t.type = type; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t };
let sea = null; export const CHOP = .62;
export function bakeSea() {
  if (sea) return sea; const A = spectrum(64, 104, 13, 52, { lo: 7, hi: 62, wind: .5, seed: 11, pow: 3.2 }), B = spectrum(128, 21, 6, 32, { lo: .42, hi: 6.5, wind: .8, seed: 5, pow: 3.0 }), hf = THREE.DataUtils.toHalfFloat, n = A.H.length, P = new Uint16Array(n * 4), Q = new Uint16Array(n * 4), cell = A.L / A.N;
  for (let q = 0; q < A.F; q++) for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const o = q * 4096, i = o + y * 64 + x, xr = o + y * 64 + (x + 1) % 64, xl = o + y * 64 + (x + 63) % 64, zr = o + (y + 1) % 64 * 64 + x, zl = o + (y + 63) % 64 * 64 + x, k = .5 / cell, J = (1 + CHOP * (A.DX[xr] - A.DX[xl]) * k) * (1 + CHOP * (A.DZ[zr] - A.DZ[zl]) * k) - (CHOP * (A.DX[zr] - A.DX[zl]) * k) ** 2; P[i * 4] = hf(A.H[i]); P[i * 4 + 1] = hf(A.DX[i]); P[i * 4 + 2] = hf(A.DZ[i]); P[i * 4 + 3] = hf(J); Q[i * 4] = hf(A.SX[i]); Q[i * 4 + 1] = hf(A.SZ[i]); Q[i * 4 + 2] = hf(A.H[i]); Q[i * 4 + 3] = hf(J) }
  const m = B.H.length, C = new Uint8Array(m * 4); let sm = 0; for (let i = 0; i < m; i++) sm += B.SX[i] ** 2 + B.SZ[i] ** 2; const ks = 1 / Math.sqrt(sm / m / 2) / 3.6; for (let i = 0; i < m; i++) { C[i * 4] = Math.max(0, Math.min(255, 127.5 + 127 * B.SX[i] * ks)); C[i * 4 + 1] = Math.max(0, Math.min(255, 127.5 + 127 * B.SZ[i] * ks)); C[i * 4 + 2] = Math.max(0, Math.min(255, 127.5 + 36 * B.H[i])); C[i * 4 + 3] = 255 }
  const rt = tex3(C, 128, B.F, THREE.UnsignedByteType); rt.minFilter = THREE.LinearMipmapLinearFilter; rt.generateMipmaps = true; rt.anisotropy = 4; return sea = { A, B, P: tex3(P, 64, A.F, THREE.HalfFloatType), Q: tex3(Q, 64, A.F, THREE.HalfFloatType), rip: rt };
}
// one array out of the block, blended in space and time, as the graphics card does it
const _o = [0, 0, 0]; function pick(x, z, t) {
  const A = sea.A, N = 64, F = A.F; let u = x / A.L * N - .5, v = z / A.L * N - .5, w = t / A.T * F - .5; const iu = Math.floor(u), iv = Math.floor(v), iw = Math.floor(w); u -= iu; v -= iv; w -= iw; _o[0] = _o[1] = _o[2] = 0;
  for (let c = 0; c < 2; c++) { const kw = (c ? w : 1 - w), o = ((iw + c) % F + F) % F * 4096; for (let b = 0; b < 2; b++) { const kv = kw * (b ? v : 1 - v), r = o + ((iv + b) & 63) * 64; for (let a = 0; a < 2; a++) { const k = kv * (a ? u : 1 - u), i = r + ((iu + a) & 63); _o[0] += k * A.H[i]; _o[1] += k * A.DX[i]; _o[2] += k * A.DZ[i] } } } return _o;
}
// how high the open sea stands at a spot. amp in metres
export function swell(x, z, t, amp) { let q = pick(x, z, t); const X = x - q[1] * CHOP * amp, Z = z - q[2] * CHOP * amp; q = pick(X, Z, t); return q[0] * amp }
export const SWELL = `uniform mediump sampler3D swP; uniform float amp, uT; uniform sampler2D bedT; uniform vec4 bedK;
float calm(vec2 p){ float b = texture2D(bedT, (p - bedK.xy) * bedK.z + .5).r; return smoothstep(.1, -3.4, b); }
vec3 swellAt(vec2 p){ vec4 s = textureLod(swP, vec3(p / 104., uT / 13.), 0.); float k = amp * calm(p); return vec3(s.y * ${CHOP}, s.x, s.z * ${CHOP}) * k; }`;

// ---------------------------------------------------------------- live water around one player
export const NB = 6; const SIM = 120;
const COMMON = `uniform vec4 bt[${NB}]; uniform vec4 bv[${NB}];   // x, z, sin, cos of the heading | speed, turn, -, touching the water
float hull(vec2 p, vec4 b){ vec2 d = p - b.xy; float a = d.x * b.z + d.y * b.w, l = d.x * b.w - d.y * b.z; float w = .58 * (1. - smoothstep(.5, 1.75, a)); return smoothstep(w + .30, w - .15, abs(l)) * smoothstep(-1.75, -1.45, a) * step(a, 1.8); }`;
export class Wake {
  constructor(g, n) {
    this.g = g; this.n = n; const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }; this.s0 = new THREE.WebGLRenderTarget(n, n, o); this.s1 = new THREE.WebGLRenderTarget(n, n, o); this.org = new THREE.Vector2(); this.acc = 0; const V = () => Array.from({ length: NB }, () => new THREE.Vector4()); this.bt = V(); this.bv = V(); this.old = V(); this.sp = [0, 1, 2, 3].map(() => new THREE.Vector4()); this.fresh = true; const c2 = (4.4 / 60 / (SIM / n)) ** 2;
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, sh: { value: new THREE.Vector2() }, org: { value: this.org }, bt: { value: this.bt }, bo: { value: this.old }, bv: { value: this.bv }, sp: { value: this.sp }, uT: AIR.uT }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 sh, org; uniform vec4 bo[${NB}], sp[4]; uniform float uT; ${COMMON}
      float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 px = vec2(1. / ${n}.), u = vUv + sh; vec4 c = texture2D(t, u); float hl = texture2D(t, u - vec2(px.x, 0.)).r, hr = texture2D(t, u + vec2(px.x, 0.)).r, hd = texture2D(t, u - vec2(0., px.y)).r, hu = texture2D(t, u + vec2(0., px.y)).r; vec2 q = min(u, 1. - u); float in_ = step(0., min(q.x, q.y));
        float lap = hl + hr + hd + hu - 4. * c.r, h = c.r + (c.r - c.g) * .990 + lap * ${Math.min(.45, c2).toFixed(4)}; h *= .994; float f = c.b * .9945 - .0004; f += (texture2D(t, u + px * vec2(1.5, .5)).b + texture2D(t, u - px * vec2(1.5, .5)).b + texture2D(t, u + px * vec2(-.5, 1.5)).b + texture2D(t, u - px * vec2(-.5, 1.5)).b - 4. * c.b) * .022;
        vec2 p = org + (vUv - .5) * ${SIM}.; float rn = h2(floor(p * 5.) + floor(uT * 24.));
        for (int i = 0; i < ${NB}; i++) { if (bv[i].w < .5) continue; vec2 d = p - bt[i].xy; if (dot(d, d) > 30.) continue; float a = hull(p, bt[i]), b = hull(p, bo[i]); h += (b - a) * .11; float al = d.x * bt[i].z + d.y * bt[i].w, la = d.x * bt[i].w - d.y * bt[i].z, v = bv[i].x, k = smoothstep(4., 18., v);
          f += smoothstep(.62, .1, abs(la)) * smoothstep(1.0, 0., abs(al + 2.1)) * .30 * k * (.5 + rn); h -= smoothstep(.7, 0., abs(la)) * smoothstep(1.2, 0., abs(al + 1.9)) * .035 * k;      // the jet
          float e = smoothstep(.40, .0, abs(abs(la) - .78)); f += e * smoothstep(-1.9, -.9, al) * smoothstep(.9, .1, al) * .10 * k * rn * (1. + 3. * max(0., -sign(la) * bv[i].y)); h += e * smoothstep(-1.4, .2, al) * smoothstep(1.4, .4, al) * .022 * k; }
        for (int i = 0; i < 4; i++) if (sp[i].w > 0.) { float d = length(p - sp[i].xy) / sp[i].z; h += (exp(-pow((d - 1.) * 2.6, 2.)) - .9 * exp(-d * d * 3.)) * sp[i].w * .13; f += smoothstep(1.7, .5, d) * sp[i].w * (.5 + .8 * rn); }
        gl_FragColor = vec4(clamp(h, -.9, .9), c.r, clamp(f, 0., 1.6), 1.) * in_; }` }); this.q = [];
  }
  splash(x, z, r, p) { this.q.push([x, z, r, p]) }
  reset() { const r = this.g.r; r.setClearColor(0, 0); for (const s of [this.s0, this.s1]) { r.setRenderTarget(s); r.clear() } r.setRenderTarget(null); this.fresh = true; this.q = [] }
  step(dt, fx, fz) {
    const g = this.g, n = this.n, cell = SIM / n; this.acc = Math.min(this.acc + dt, .05); const u = this.m.uniforms; let k = 0; while (this.acc >= 1 / 60) { this.acc -= 1 / 60; k++ } if (!k) return; const x = Math.round(fx / cell) * cell, z = Math.round(fz / cell) * cell; if (this.fresh) { this.org.set(x, z); this.old.forEach((o, i) => o.copy(this.bt[i])); this.fresh = false }
    const tgt = this.bt.map(b => b.clone()), st = this.old.map(b => b.clone()); this.sp.forEach((s, i) => { const e = this.q[i]; e ? s.set(...e) : s.set(0, 0, 1, 0) }); this.q = [];
    for (let i = 0; i < k; i++) { u.sh.value.set(i ? 0 : (x - this.org.x) / SIM, i ? 0 : (z - this.org.y) / SIM); if (!i) this.org.set(x, z); for (let b = 0; b < NB; b++) { this.old[b].copy(st[b]).lerp(tgt[b], i / k); this.bt[b].copy(st[b]).lerp(tgt[b], (i + 1) / k) } u.t.value = this.s0.texture; g.pass(this.m, this.s1); [this.s0, this.s1] = [this.s1, this.s0]; this.sp.forEach(s => { s.w = 0 }) }
    this.old.forEach((o, b) => o.copy(tgt[b])); g.r.setRenderTarget(null);
  }
  free() { this.s0.dispose(); this.s1.dispose(); this.m.dispose() }
}

// ---------------------------------------------------------------- the surface
export class Ocean {
  constructor(g) {
    this.g = g; const S = bakeSea(); this.mir = new THREE.PerspectiveCamera(); this.tm = new THREE.Matrix4(); this.plane = new THREE.Plane(); this.size(g.W, g.H);
    const U = this.u = { mir: { value: this.rt.texture }, tm: { value: this.tm }, mirOn: { value: 1 }, swP: { value: S.P }, swQ: { value: S.Q }, rip: { value: S.rip }, sim: { value: null }, org: { value: new THREE.Vector2() }, bedT: { value: null }, bedK: { value: new THREE.Vector4(0, 0, .001, 0) }, foamT: { value: null }, amp: { value: .4 }, shal: { value: new THREE.Color() }, foamC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() }, spec: { value: 1 }, chop: { value: 1 }, murk: { value: .1 }, eye: { value: new THREE.Vector4() }, fogColor: { value: g.scene.fog.color }, ...g.skyU, ...AIR };
    const NR = g.q > 1 ? 150 : 110, NA = g.q > 1 ? 128 : 92, P = new Float32Array((NR + 1) * (NA + 1) * 3), I = []; const k = g.q > 1 ? 1.058 : 1.080, r0 = 5000 * (k - 1) / (k ** NR - 1); for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { const o = i * (NA + 1) + j; P[o * 3] = r0 * (k ** i - 1) / (k - 1); P[o * 3 + 1] = (j / NA - .5) * 3.3; if (i < NR && j < NA) I.push(o, o + 1, o + NA + 1, o + 1, o + NA + 2, o + NA + 1) }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setIndex(I);
    this.m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, vertexShader: `precision mediump sampler3D; varying vec3 wp, vp; varying vec2 p0; varying vec4 mu; varying float hh; uniform mat4 tm; uniform vec4 eye; uniform sampler2D sim; uniform vec2 org; ${SWELL}
      void main(){ float a = position.y + eye.z; vec2 p = eye.xy + position.x * vec2(sin(a), cos(a)); p0 = p; vec3 s = swellAt(p) * smoothstep(1400., 300., position.x); vec2 su = (p - org) / ${SIM}. + .5, e = min(su, 1. - su); if (min(e.x, e.y) > 0.) s.y += clamp(textureLod(sim, su, 0.).r, -.25, .22) * smoothstep(0., .05, min(e.x, e.y)) * .8; hh = s.y; vec4 w = vec4(p.x + s.x, s.y, p.y + s.z, 1.); wp = w.xyz; mu = tm * vec4(w.x, 0., w.z, 1.); vec4 v = viewMatrix * w; vp = v.xyz; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `precision mediump sampler3D; varying vec3 wp, vp; varying vec2 p0; varying vec4 mu; varying float hh; uniform sampler2D mir, sim, bedT, foamT; uniform sampler3D swQ, rip; uniform vec2 org; uniform vec4 bedK; uniform vec3 shal, foamC, sunD, fogColor, sunC; uniform float spec, chop, uT, amp, murk, mirOn; ${FOG_FN} ${SKY_FN}
      void main(){ vec2 p = p0; float dist = length(vp), bed = texture2D(bedT, (wp.xz - bedK.xy) * bedK.z + .5).r, cm = smoothstep(.1, -3.4, bed);
        vec4 q = texture(swQ, vec3(p / 104., uT / 13.)); vec2 n = q.xy * amp * cm; vec2 r1 = (texture(rip, vec3(p / 21., uT / 6.)).xy - .5), r2 = (texture(rip, vec3(vec2(p.y, -p.x) / 6.7 + .3, uT / 4.)).xy - .5); vec2 r3 = (texture(rip, vec3(vec2(p.x * .8 + p.y * .6, p.y * .8 - p.x * .6) / 74., uT / 15.)).xy - .5); float wind = .55 + .9 * smoothstep(.35, .7, texture2D(foamT, p / 210. + uT * .0016).b); vec2 rr = (r1 * 1.05 + vec2(-r2.y, r2.x) * .70 * smoothstep(120., 10., dist) + r3 * .55) * chop * wind; n += rr;
        vec2 su = (p - org) / ${SIM}. + .5, e2 = min(su, 1. - su); float in_ = smoothstep(0., .06, min(e2.x, e2.y)), foam = 0., sh = 0.; if (in_ > 0.) { float px = 1.4 / float(textureSize(sim, 0).x); vec4 s = texture2D(sim, su); float dx = texture2D(sim, su + vec2(px, 0.)).r - texture2D(sim, su - vec2(px, 0.)).r, dz = texture2D(sim, su + vec2(0., px)).r - texture2D(sim, su - vec2(0., px)).r; n += vec2(dx, dz) / (2. * px * ${SIM}.) * .85 * in_; foam = s.b * in_; sh = s.r * in_; }
        vec3 N = normalize(vec3(-n.x, 1., -n.y)), V = normalize(cameraPosition - wp); float nv = max(dot(N, V), .03), F = .022 + .978 * pow(1. - nv, 5.); F *= mix(1., .72, smoothstep(30., 500., dist));
        vec3 rd = reflect(-V, N); rd.y = abs(rd.y) + .01; vec3 R = min(skyAt(normalize(rd)), vec3(2.2)); if (mirOn > 0.) { vec2 off = (n - q.xy * amp * cm * .5) * (.42 / (1. + dist * .02)); vec2 uv = mu.xy / mu.w + vec2(off.x, abs(off.y) * .7 + off.y * .3); vec2 ew = min(uv, 1. - uv); R = mix(R, min(texture2D(mir, clamp(uv, .002, .998)).rgb, vec3(3.)), smoothstep(-.02, .03, min(ew.x, ew.y)) * mirOn); }
        // light that has been through the wave: crests glow green, most of all against the sun
        float thin = clamp((hh + sh * .6) / max(amp, .15) * .30 + .30, 0., 1.); float back = pow(max(dot(-V, sunD) * .5 + .5, 0.), 3.); vec3 body = shal * (sunC * (.12 + .26 * back) + .18) * (.5 + 1.3 * thin * thin); float m = clamp(murk + thin * thin * .30 + smoothstep(8., 0., dist) * 0. + clamp(sh * 1.6, 0., .3), 0., .85); m = max(m, .95 * smoothstep(-1.7, -.35, wp.y - cameraPosition.y));
        vec3 col = R * F + (1. - F) * m * body; float A = 1. - (1. - F) * (1. - m); float sd = max(dot(normalize(reflect(-V, N)), sunD), 0.); col += sunC * spec * (pow(sd, 520.) * 34. + pow(sd, 90.) * .9) * (.25 + F);
        // foam: lace that opens as it ages. Behind the skis, along the shore, and where crests fold
        vec3 f1 = texture2D(foamT, wp.xz / 5.3 + rr * .05).rgb, f2 = texture2D(foamT, wp.zx / 13. - uT * .004).rgb; float lace = f1.g * .62 + f2.g * .38; float wv = sin(bed * 5.2 + uT * 1.15 + f2.b * 5.) * .5 + .5, shore = smoothstep(-1.35, -.08, bed) * (.25 + .85 * wv); float fold = smoothstep(.62, .25, q.w * 1. + (1. - amp * 1.15)) * cm * smoothstep(.2, 1.2, hh / max(amp, .1)); float fm = max(max(foam, shore * .95), fold * .75); float fa = smoothstep(1. - fm * 1.02, 1.28 - fm * .72, lace + fm * .28) * smoothstep(.02, .22, fm); vec3 fc = foamC * (.62 + .42 * f1.b + .25 * max(dot(N, sunD), 0.)); col = mix(col, fc, clamp(fa, 0., .96)); A = mix(A, 1., clamp(fa, 0., .96)); col += shal * .22 * clamp(foam - fa, 0., 1.) * (.4 + sunC * .2); A = max(A, clamp(foam * .35, 0., .4));
        vec4 air = airAt(vp, fogColor); col = mix(col, air.rgb, air.a); A = 1. - (1. - A) * (1. - air.a); gl_FragColor = vec4(col, A); }` });
    this.mesh = new THREE.Mesh(G, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.layers.set(1); g.scene.add(this.mesh);
  }
  size(W, H) { const k = this.g.q > 1 ? .55 : .42; if (this.rt) this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(Math.max(4, Math.round(W * k)), Math.max(4, Math.round(H * k)), { type: THREE.HalfFloatType, samples: 0 }); if (this.u) this.u.mir.value = this.rt.texture }
  setPlace(P, bed, foamT) { const u = this.u; u.shal.value.set(P.shal); u.foamC.value.set(P.foam); u.sunD.value.copy(this.g.sunD); u.spec.value = P.spec; u.chop.value = P.chop; u.murk.value = P.murk; u.amp.value = P.amp; u.bedT.value = bed.tex; u.bedK.value.set(bed.x, bed.z, 1 / bed.S, 0); u.foamT.value = foamT; AIR.caus.value = foamT }
  view(cam, wake) { const e = cam.matrixWorld.elements; this.u.eye.value.set(e[12], e[14], Math.atan2(-e[8], -e[10]), 0); this.u.sim.value = wake.s0.texture; this.u.org.value.copy(wake.org) }
  // draw the world upside down, as seen from under the surface. Only layer 0 takes part.
  reflect(on) {
    this.u.mirOn.value = on ? 1 : 0; if (!on) return; const g = this.g, c = g.cam, m = this.mir; c.updateMatrixWorld(); m.near = c.near; m.far = c.far; m.projectionMatrix.copy(c.projectionMatrix); m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.matrixWorld.copy(_m.makeScale(1, -1, 1)).multiply(c.matrixWorld).multiply(_f); m.matrixWorldInverse.copy(m.matrixWorld).invert();   // flipped twice, so faces keep their winding; the picture is mirrored left-right
    this.plane.set(_n.set(0, 1, 0), -.02).applyMatrix4(m.matrixWorldInverse, _nm.getNormalMatrix(m.matrixWorldInverse)); const p = this.plane, e = m.projectionMatrix.elements; _q.x = (Math.sign(p.normal.x) + e[8]) / e[0]; _q.y = (Math.sign(p.normal.y) + e[9]) / e[5]; _q.z = -1; _q.w = (1 + e[10]) / e[14]; _c.set(p.normal.x, p.normal.y, p.normal.z, p.constant); _c.multiplyScalar(2 / _c.dot(_q)); e[2] = _c.x; e[6] = _c.y; e[10] = _c.z + 1; e[14] = _c.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    this.tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); this.tm.multiply(_p.copy(c.projectionMatrix).multiply(m.matrixWorldInverse)); g.sky.position.set(m.matrixWorld.elements[12], m.matrixWorld.elements[13], m.matrixWorld.elements[14]); g.sky.updateMatrixWorld(); g.air(m); g.r.setRenderTarget(this.rt); g.r.clear(); g.r.render(g.scene, m); g.r.setRenderTarget(null);
  }
}
const _m = new THREE.Matrix4(), _p = new THREE.Matrix4(), _f = new THREE.Matrix4().makeScale(-1, 1, 1), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _q = new THREE.Vector4(), _c = new THREE.Vector4();

// ---------------------------------------------------------------- the giant wave: a standing barrel along a stretch of the course
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }, D2 = Math.PI / 180;
export class Barrel {
  // at(s, d) -> [x, z]; the wave stands on side sd (+1 / -1) between s0 and s1
  constructor(g, at, s0, s1, sd, R = 7.6) {
    Object.assign(this, { g, at, s0, s1, sd, R }); const NS = Math.ceil((s1 - s0) / 2.2), NU = 60, P = [], U = [], I = []; for (let i = 0; i <= NS; i++) { const s = s0 + (s1 - s0) * i / NS, [a, c] = this.shape(s); for (let j = 0; j <= NU; j++) { const [e, y] = this.prof(j / NU, a, c), [x, z] = at(s, e * sd); P.push(x, y, z); U.push(s, j / NU, a, c) } }
    const w = NU + 1; for (let i = 0; i < NS; i++) for (let j = 0; j < NU; j++) { const o = i * w + j; sd > 0 ? I.push(o, o + 1, o + w, o + 1, o + w + 1, o + w) : I.push(o, o + w, o + 1, o + 1, o + w, o + w + 1) }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('su', new THREE.Float32BufferAttribute(U, 4)); G.setIndex(I); G.computeVertexNormals(); G.computeBoundingSphere();
    this.m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { foamT: { value: null }, shal: { value: new THREE.Color() }, foamC: { value: new THREE.Color() }, sunD: { value: g.sunD }, deep: AIR.wScat, fogColor: { value: g.scene.fog.color }, ...g.skyU, ...AIR }, vertexShader: 'attribute vec4 su; varying vec4 vs; varying vec3 vN, wp, vp; uniform float uT; void main(){ vs = su; vN = normal; vec3 q = position; float k = smoothstep(.30, .75, su.y) * su.w; q += normal * (sin(su.x * .31 + uT * 1.7 + su.y * 9.) * .28 + sin(su.x * .13 - uT * 1.1) * .35) * k; wp = q; vec4 v = viewMatrix * vec4(q, 1.); vp = v.xyz; gl_Position = projectionMatrix * v; }',
      fragmentShader: `varying vec4 vs; varying vec3 vN, wp, vp; uniform sampler2D foamT; uniform vec3 shal, foamC, sunD, deep, sunC, fogColor; uniform float uT; ${FOG_FN} ${SKY_FN}
      void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - wp); if (dot(N, V) < 0.) N = -N; float u = vs.y, s = vs.x, c = vs.w; float up = u * 46.;
        // water climbs the face and is thrown over: everything streams along the curl
        vec3 a = texture2D(foamT, vec2(s / 7. - up / 40., up / 34. - uT * .42)).rgb, b = texture2D(foamT, vec2(s / 2.3 + up / 60., up / 26. - uT * .55)).rgb, k = texture2D(foamT, vec2(s / 23., up / 30. - uT * .22)).rgb; if (u < .055 * a.g + .012 * sin(s * .9)) discard; float inner = mix(1., 1. - smoothstep(.66, .72, u), c), rise = clamp(wp.y / ${(R * 2).toFixed(1)}, 0., 1.);
        N = normalize(N + (vec3(b.g - .5, (a.g - .5) * .4, a.b - .5)) * .42); float nv = max(dot(N, V), .03), F = .03 + .85 * pow(1. - nv, 5.); vec3 R = min(skyAt(normalize(vec3(0., .02, 0.) + abs(reflect(-V, N)) * vec3(1., 1., 1.) * sign(reflect(-V, N) + vec3(0., 9., 0.)))), vec3(2.)); 
        float glow = smoothstep(.10, .55, rise) * (1. - .45 * smoothstep(.75, 1., rise)); vec3 lit = shal * (sunC * .30 + .32); vec3 col = mix(mix(deep * .75, shal * (sunC * .10 + .12), .45), lit * .85, glow) * (.72 + .5 * k.b); col += lit * vec3(.7, 1.25, .8) * glow * .7 * smoothstep(.45, .8, a.b + .2 * k.g) * (.6 + .6 * max(0., dot(-V, sunD) * .5 + .5)); col = mix(col, R, F * .75);
        float st = smoothstep(.60, .92, b.g * .55 + a.g * .55 + .16 * rise) * (.25 + .75 * smoothstep(.12, .6, rise)); float lip = smoothstep(.60, .70, u) * smoothstep(.80, .70, u) * c; float wash = max(lip * 1.05, smoothstep(.05, .0, u) * .6); float fa = clamp(max(st * .75 * inner, smoothstep(1. - wash, 1.25 - wash * .8, a.g * .6 + b.g * .5 + wash * .3) * step(.01, wash)), 0., .97); fa *= .15 + .85 * c; fa = max(fa, (1. - inner) * smoothstep(.62, .85, a.g * .7 + k.g * .5) * .8 * c); col = mix(col, foamC * (.7 + .4 * b.b), fa); float sd = max(dot(reflect(-V, N), sunD), 0.); col += sunC * pow(sd, 120.) * 2.2; vec4 air = airAt(vp, fogColor); gl_FragColor = vec4(mix(col, air.rgb, air.a), 1.); }` });
    this.mesh = new THREE.Mesh(G, this.m); this.mesh.frustumCulled = true; this.mesh.renderOrder = 2; g.scene.add(this.mesh);
  }
  shape(s) { const u = (s - this.s0) / (this.s1 - this.s0); return u <= 0 || u >= 1 ? [0, 0] : [ss(0, .20, u) * ss(1, .80, u), ss(.12, .34, u) * ss(.97, .74, u)] }   // height, curl
  prof(u, a, c) {
    const R = this.R, x = u / .7, e0 = u <= .7 ? -7 + 17 * x : 10 + 30 * (u - .7) / .3, y0 = R * 1.25 * Math.exp(-(((e0 - 10) / (e0 < 10 ? 6.5 : 11)) ** 2)) - .25; let e, y; const top = 252 * D2;
    if (u <= .7) { const p = x < .06 ? 0 : (x - .06) / .94 * top; e = x < .06 ? -5 + 5 * x / .06 : R * Math.sin(p); y = x < .06 ? -.35 + .35 * x / .06 : R * (1 - Math.cos(p)) } else { const v = (u - .7) / .3; if (v < .42) { const p = top + (150 * D2 - top) * v / .42, r = R + 1.7 * ss(0, .3, v); e = r * Math.sin(p); y = R - r * Math.cos(p) } else { const r = R + 1.7, q = (v - .42) / .58, ea = r * Math.sin(150 * D2), ya = R - r * Math.cos(150 * D2); e = ea + (R + 30 - ea) * q; y = ya * (1 - ss(0, 1, q ** .7)) - .3 * q } }
    const li = u <= .7 ? .55 * ss(-5.2, -1.2, e) : .55 * (1 - (u - .7) / .3); return [e0 + (e - e0) * c, (y0 + (y - y0) * c + li) * a - .3 * (1 - a)];
  }
  // height of the water under a rider at (s, d), and whether they are inside
  floor(s, d) { if (s < this.s0 || s > this.s1) return 0; const [a, c] = this.shape(s), R = this.R, e = d * this.sd, m = R * 1.25 * Math.exp(-(((e - 10) / (e < 10 ? 6.5 : 11)) ** 2)), b = e <= 0 ? 0 : R - Math.sqrt(Math.max(.02, R * R - Math.min(e, R * .97) ** 2)); return a * (m + (b - m) * c + .55 * ss(-5.2, -1.2, e)) }
  inside(s) { return s > this.s0 && s < this.s1 && this.shape(s)[1] > .75 }
  setPlace(P, foamT) { const u = this.m.uniforms; u.foamT.value = foamT; u.shal.value.set(P.shal); u.foamC.value.set(P.foam) }
  free() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.m.dispose() }
}
