// The backwater: a mirror of the world, broken by ripples; a live wave simulation around the boats (bow waves, oar rings, foam).
import * as THREE from 'three';
import { AIR, FOG_FN } from './gfx.js?v=2';
export const NB = 4, SPC = .82;
const SIM = 110, COMMON = `
uniform vec4 bt[${NB}]; uniform vec4 bv[${NB}];   // x, z, sin, cos | speed, stroke splash, length ahead, on
float hull(vec2 p, vec4 b){ vec2 d = p - b.xy; float a = -(d.x * b.z + d.y * b.w), l = d.x * b.w - d.y * b.z; float w = .72 * (1. - smoothstep(3., 15.5, a)) * (1. - smoothstep(2., 11., -a)); return smoothstep(w + .35, w - .1, abs(l)) * step(-11., a) * step(a, 15.5) * step(.02, w); }`;
export class Water {
  constructor(g, course) {
    this.g = g; const r = g.r; const n = this.n = g.q > 1 ? 512 : 384; const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }; this.s0 = new THREE.WebGLRenderTarget(n, n, o); this.s1 = new THREE.WebGLRenderTarget(n, n, o); this.org = new THREE.Vector2(); this.acc = 0;
    this.bt = Array.from({ length: NB }, () => new THREE.Vector4()); this.bv = Array.from({ length: NB }, () => new THREE.Vector4()); this.old = this.bt.map(v => v.clone());
    this.simM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, sh: { value: new THREE.Vector2() }, org: { value: this.org }, bt: { value: this.bt }, bo: { value: this.old }, bv: { value: this.bv }, uT: AIR.uT }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 sh, org; uniform vec4 bo[${NB}]; uniform float uT; ${COMMON}
      float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 px = vec2(1. / ${n}.), u = vUv + sh; vec4 c = texture2D(t, u); float hl = texture2D(t, u - vec2(px.x, 0.)).r, hr = texture2D(t, u + vec2(px.x, 0.)).r, hd = texture2D(t, u - vec2(0., px.y)).r, hu = texture2D(t, u + vec2(0., px.y)).r; vec2 q = min(u, 1. - u); float in_ = step(0., min(q.x, q.y));
        float lap = hl + hr + hd + hu - 4. * c.r, h = c.r + (c.r - c.g) * .992 + lap * .085; h *= .9965; float f = c.b * .982; f += (texture2D(t, u + px * vec2(1.5, .5)).b + texture2D(t, u - px * vec2(1.5, .5)).b + texture2D(t, u + px * vec2(-.5, 1.5)).b + texture2D(t, u - px * vec2(-.5, 1.5)).b - 4. * c.b) * .05;
        vec2 p = org + (vUv - .5) * ${SIM}.;
        for (int i = 0; i < ${NB}; i++) { if (bv[i].w < .5) continue; float a = hull(p, bt[i]), b = hull(p, bo[i]); h += (a - b) * .085; vec2 d = p - bt[i].xy; float al = -(d.x * bt[i].z + d.y * bt[i].w), la = d.x * bt[i].w - d.y * bt[i].z, sp = bv[i].x;
          float edge = smoothstep(.62, .75, abs(la)) * smoothstep(1.25, .8, abs(la)); f += edge * step(-9., al) * step(al, 9.) * .0045 * smoothstep(3., 9., sp); f += smoothstep(.55, .1, abs(la)) * smoothstep(1.6, 0., abs(al + 10.)) * .035 * smoothstep(2., 9., sp); f += smoothstep(.8, .3, abs(la)) * smoothstep(1.2, 0., abs(al - 13.6)) * .035 * smoothstep(3., 9., sp);
          if (bv[i].y > 0. && al > -8.6 && al < 11.6) { vec2 e = vec2(mod(al, ${SPC}) - ${SPC} * .5, abs(la) - 1.32); float s = exp(-dot(e, e) * 9.) * bv[i].y; h -= s * .04; f += s * (.22 + .3 * h2(floor(p * 9.))); } }
        gl_FragColor = vec4(clamp(h, -.6, .6), c.r, clamp(f, 0., 1.3), 1.) * in_; }` });
    // ripples as a repeating normal map, summed from a hundred little waves
    const N = 256, H = new Float32Array(N * N), rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647 })();
    for (let k = 0; k < 90; k++) { const a = (rnd() - .5) * 2.3 + (rnd() < .3 ? Math.PI / 2 : 0), f = 2 + rnd() ** 1.6 * 26, kx = Math.round(Math.cos(a) * f), kz = Math.round(Math.sin(a) * f), L = Math.hypot(kx, kz) || 1, A = 1 / L ** 1.25, ph = rnd() * 6.28; if (!kx && !kz) continue; const sx = new Float32Array(N), cx = new Float32Array(N), sy = new Float32Array(N), cy = new Float32Array(N); for (let i = 0; i < N; i++) { const p = 6.2831853 * i / N; sx[i] = Math.sin(kx * p + ph); cx[i] = Math.cos(kx * p + ph); sy[i] = Math.sin(kz * p); cy[i] = Math.cos(kz * p) } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] += A * (sx[x] * cy[y] + cx[x] * sy[y]) }
    const D = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x], l = 1 / Math.hypot(dx, dy, .33); D[i * 4] = 127.5 + 127 * dx * l; D[i * 4 + 1] = 127.5 + 127 * dy * l; D[i * 4 + 2] = Math.max(0, Math.min(255, 128 + H[i] * 46)); D[i * 4 + 3] = 255 }
    const nt = new THREE.DataTexture(D, N, N); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.anisotropy = 8; nt.needsUpdate = true;
    this.mir = new THREE.PerspectiveCamera(); this.tm = new THREE.Matrix4(); this.plane = new THREE.Plane(); this.size(g.W, g.H);
    const U = this.u = { mir: { value: this.rt.texture }, tm: { value: this.tm }, nm: { value: nt }, sim: { value: this.s0.texture }, org: { value: this.org }, deep: { value: new THREE.Color() }, shal: { value: new THREE.Color() }, foamC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() }, spec: { value: 1 }, chop: { value: 1 }, rain: { value: 0 }, wid: { value: 30 }, crv: { value: course.crv }, fogColor: { value: g.scene.fog.color }, flow: { value: 0 }, ...AIR };
    this.m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 wp; varying vec4 mu; varying vec3 vp; uniform mat4 tm; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; mu = tm * w; vec4 v = viewMatrix * w; vp = v.xyz; gl_Position = projectionMatrix * v; }',
      fragmentShader: `varying vec3 wp; varying vec4 mu; varying vec3 vp; uniform sampler2D mir, nm, sim; uniform vec2 org; uniform vec3 deep, shal, foamC, sunD, fogColor, sunC; uniform float spec, chop, rain, wid, uT; uniform vec4 crv; ${FOG_FN}
      float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec2 rings(vec2 p, float s){ vec2 c = floor(p), g = vec2(0.); for (int i = 0; i < 2; i++) { vec2 q = c + vec2(float(i) * 37.); float t = fract(uT * (.9 + .5 * h2(q + 3.)) + h2(q)), k = floor(uT * (.9 + .5 * h2(q + 3.)) + h2(q)); vec2 o = p - c - .3 - .4 * vec2(h2(q + k), h2(q + k + 9.)); float d = length(o), r = t * .3; g += o / max(d, .01) * sin((d - r) * 60.) * exp(-pow((d - r) * 16., 2.)) * (1. - t); } return g; }
      void main(){ vec2 p = wp.xz; float dist = length(vp); float fd = 1. / (1. + dist * .012);
        vec3 a = texture2D(nm, p / 13. + vec2(uT * .013, uT * .021)).rgb, b = texture2D(nm, vec2(p.y, -p.x) / 5.3 + vec2(-uT * .035, uT * .022)).rgb, c = texture2D(nm, p / 1.9 + vec2(uT * .05, -uT * .07)).rgb;
        vec2 n = ((a.xy - .5) * .9 + (b.xy - .5) * .8 + (c.xy - .5) * .8 * fd) * chop * .20; 
        float calm = texture2D(nm, p / 95. + uT * .002).b; n *= .35 + 1.1 * smoothstep(.35, .7, calm);
        vec2 su = (p - org) / ${SIM}. + .5; vec2 e2 = min(su, 1. - su); float in_ = smoothstep(0., .06, min(e2.x, e2.y)), foam = 0.; float hh = 0.;
        if (in_ > 0.) { float px = 1. / ${n}.; vec4 s = texture2D(sim, su); float dx = texture2D(sim, su + vec2(px, 0.)).r - texture2D(sim, su - vec2(px, 0.)).r, dz = texture2D(sim, su + vec2(0., px)).r - texture2D(sim, su - vec2(0., px)).r; n -= vec2(dx, dz) * 1.9 * in_; foam = s.b * in_; hh = s.r; }
        if (rain > 0. && dist < 60.) n += (rings(p * 1.7, 1.) + rings(p * 1.1 + 5., 1.)) * .13 * rain * smoothstep(60., 15., dist);
        vec3 N = normalize(vec3(-n.x, 1., -n.y)), V = normalize(cameraPosition - wp); float nv = max(dot(N, V), .02), F = .025 + .975 * pow(1. - nv, 4.4);
        vec2 off = n * (.30 / (1. + dist * .02)); vec2 uv = mu.xy / mu.w + vec2(off.x, abs(off.y) * .9 + off.y * .35) ; vec3 R = min(texture2D(mir, clamp(uv, .002, .998)).rgb, vec3(3.2));
        float s_ = -p.y, cx = crv.x * sin(s_ * crv.y) + crv.z * sin(s_ * crv.w), ed = wid - abs(p.x - cx), sh = smoothstep(9., 0., ed); vec3 body = mix(deep, shal, sh * .75 + .25 * clamp(hh * 6. + .2, 0., 1.)); body += shal * sunC * .035 * pow(max(dot(-V, sunD), 0.), 3.) * (1. + 9. * clamp(hh * 4., 0., .6));
        vec3 col = mix(body, R, F); vec3 rd = reflect(-V, N); float sp = pow(max(dot(rd, sunD), 0.), 420.) * 26. + pow(max(dot(rd, sunD), 0.), 60.) * .5; col += sunC * sp * spec * (.4 + F);
        float fn = texture2D(nm, p / 1.7 + n * .4).b, f2 = texture2D(nm, p.yx / .83 - n).b; float shore = smoothstep(1.1, .0, ed + (fn - .5) * 1.4) * .5; float fa = smoothstep(.66 - foam * .5, .98 - foam * .42, fn * .5 + f2 * .5 + foam * .10) * smoothstep(.03, .3, foam) * .9 + shore * smoothstep(.45, .7, f2) * .6; col = mix(col, foamC * (.5 + .5 * f2), clamp(fa, 0., .93));
        vec4 air = airAt(vp, fogColor); col = mix(col, air.rgb, air.a); gl_FragColor = vec4(col, 1.); }` });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.m); this.mesh.scale.set(3000, 1, 3000); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; g.scene.add(this.mesh); this.hide = []; this.reset();
  }
  size(W, H) { const k = this.g.q > 1 ? .6 : .5; if (this.rt) this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(Math.max(4, Math.round(W * k)), Math.max(4, Math.round(H * k)), { type: THREE.HalfFloatType, samples: 0 }); if (this.u) this.u.mir.value = this.rt.texture }
  setPlace(P, W) { const u = this.u; u.deep.value.set(P.water[0]); u.shal.value.set(P.water[1]); u.foamC.value.set(P.water[2]); u.sunD.value.copy(this.g.sunD); u.spec.value = P.spec; u.chop.value = P.chop; u.rain.value = P.rain ? 1 : 0; u.wid.value = W }
  reset() { const r = this.g.r; for (const s of [this.s0, this.s1]) { r.setRenderTarget(s); r.setClearColor(0, 0); r.clear() } r.setRenderTarget(null); this.fresh = true }
  // focus: world point the simulated patch is centred on
  sim(dt, fx, fz) {
    const g = this.g, n = this.n, cell = SIM / n; this.acc = Math.min(this.acc + dt, .05); const u = this.simM.uniforms; let k = 0; while (this.acc >= 1 / 60) { this.acc -= 1 / 60; k++ }
    if (!k) return; const x = Math.round(fx / cell) * cell, z = Math.round(fz / cell) * cell; if (this.fresh) { this.org.set(x, z); this.old.forEach((o, i) => o.copy(this.bt[i])); this.fresh = false }
    const tgt = this.bt.map(b => b.clone()), st = this.old.map(b => b.clone());
    for (let i = 0; i < k; i++) { u.sh.value.set((i ? 0 : (x - this.org.x) / SIM), (i ? 0 : (z - this.org.y) / SIM)); if (!i) this.org.set(x, z); for (let b = 0; b < NB; b++) { this.old[b].copy(this.bt[b].copy(st[b]).lerp(tgt[b], i / k)); this.bt[b].copy(st[b]).lerp(tgt[b], (i + 1) / k) } u.t.value = this.s0.texture; g.pass(this.simM, this.s1); [this.s0, this.s1] = [this.s1, this.s0]; if (i === 0) this.bv.forEach(v => { v.y *= .5 }) }
    this.old.forEach((o, b) => o.copy(tgt[b])); this.bv.forEach(v => { v.y = 0 }); this.u.sim.value = this.s0.texture; g.r.setRenderTarget(null);
  }
  // draw the world upside down, as seen from under the surface
  reflect() {
    const g = this.g, c = g.cam, m = this.mir; c.updateMatrixWorld(); m.near = c.near; m.far = c.far; m.projectionMatrix.copy(c.projectionMatrix); const R = _m.makeScale(1, -1, 1); m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.matrixWorld.copy(R).multiply(c.matrixWorld).multiply(_f); m.matrixWorldInverse.copy(m.matrixWorld).invert();   // flipped twice, so faces keep their winding; the picture is mirrored left-right
    this.plane.set(_n.set(0, 1, 0), -.02).applyMatrix4(m.matrixWorldInverse, _nm.getNormalMatrix(m.matrixWorldInverse)); const p = this.plane, e = m.projectionMatrix.elements; _q.x = (Math.sign(p.normal.x) + e[8]) / e[0]; _q.y = (Math.sign(p.normal.y) + e[9]) / e[5]; _q.z = -1; _q.w = (1 + e[10]) / e[14]; _c.set(p.normal.x, p.normal.y, p.normal.z, p.constant); _c.multiplyScalar(2 / _c.dot(_q)); e[2] = _c.x; e[6] = _c.y; e[10] = _c.z + 1; e[14] = _c.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    this.tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); _p.copy(c.projectionMatrix).multiply(_f2.copy(m.matrixWorldInverse)); this.tm.multiply(_p); for (const h of this.hide) h.visible = false; this.mesh.visible = false; const sh = g.r.shadowMap.autoUpdate; g.r.shadowMap.autoUpdate = false; g.sky.position.set(m.matrixWorld.elements[12], m.matrixWorld.elements[13], m.matrixWorld.elements[14]); g.sky.updateMatrixWorld(); g.air(m); g.r.setRenderTarget(this.rt); g.r.clear(); g.r.render(g.scene, m); g.r.setRenderTarget(null); g.r.shadowMap.autoUpdate = sh; this.mesh.visible = true; for (const h of this.hide) h.visible = true;
  }
}
const _m = new THREE.Matrix4(), _p = new THREE.Matrix4(), _f2 = new THREE.Matrix4(), _f = new THREE.Matrix4().makeScale(-1, 1, 1), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _q = new THREE.Vector4(), _c = new THREE.Vector4();
