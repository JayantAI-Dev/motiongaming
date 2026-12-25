// The lake: a mirror of the world broken by small waves, with rings where boats sit and arrows fall in.
import * as THREE from 'three';
import { AIR, FOG_FN } from './gfx.js?v=1';
const NR = 10;
export class Water {
  constructor(g, y0) {
    this.g = g; this.y0 = y0; const N = 256, H = new Float32Array(N * N), rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647 })();
    for (let k = 0; k < 90; k++) { const a = (rnd() - .5) * 2.3 + (rnd() < .3 ? Math.PI / 2 : 0), f = 2 + rnd() ** 1.6 * 26, kx = Math.round(Math.cos(a) * f), kz = Math.round(Math.sin(a) * f), L = Math.hypot(kx, kz) || 1, A = 1 / L ** 1.25, ph = rnd() * 6.28; if (!kx && !kz) continue; const sx = new Float32Array(N), cx = new Float32Array(N), sy = new Float32Array(N), cy = new Float32Array(N); for (let i = 0; i < N; i++) { const p = 6.2831853 * i / N; sx[i] = Math.sin(kx * p + ph); cx[i] = Math.cos(kx * p + ph); sy[i] = Math.sin(kz * p); cy[i] = Math.cos(kz * p) } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] += A * (sx[x] * cy[y] + cx[x] * sy[y]) }
    const D = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x], l = 1 / Math.hypot(dx, dy, .33); D[i * 4] = 127.5 + 127 * dx * l; D[i * 4 + 1] = 127.5 + 127 * dy * l; D[i * 4 + 2] = Math.max(0, Math.min(255, 128 + H[i] * 46)); D[i * 4 + 3] = 255 }
    const nt = this.nt = new THREE.DataTexture(D, N, N); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.anisotropy = 8; nt.needsUpdate = true;
    this.mir = new THREE.PerspectiveCamera(); this.tm = new THREE.Matrix4(); this.plane = new THREE.Plane(); this.rings = Array.from({ length: NR }, () => new THREE.Vector4(0, 0, -99, 0)); this.ri = 0; this.size(g.W, g.H);
    const U = this.u = { mir: { value: this.rt.texture }, tm: { value: this.tm }, nm: { value: nt }, ring: { value: this.rings }, deep: { value: new THREE.Color() }, shal: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() }, fogColor: { value: g.scene.fog.color }, ...AIR };
    this.m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 wp; varying vec4 mu; varying vec3 vp; uniform mat4 tm; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; mu = tm * w; vec4 v = viewMatrix * w; vp = v.xyz; gl_Position = projectionMatrix * v; }',
      fragmentShader: `varying vec3 wp; varying vec4 mu; varying vec3 vp; uniform sampler2D mir, nm; uniform vec3 deep, shal, sunD, fogColor, sunC; uniform vec4 ring[${NR}]; uniform float uT; ${FOG_FN}
      void main(){ vec2 p = wp.xz; float dist = length(vp), fd = 1. / (1. + dist * .012);
        vec3 a = texture2D(nm, p / 13. + vec2(uT * .013, uT * .021)).rgb, b = texture2D(nm, vec2(p.y, -p.x) / 5.3 + vec2(-uT * .035, uT * .022)).rgb, c = texture2D(nm, p / 1.9 + vec2(uT * .05, -uT * .07)).rgb;
        vec2 n = ((a.xy - .5) * .9 + (b.xy - .5) * .8 + (c.xy - .5) * .8 * fd) * .15; float calm = texture2D(nm, p / 95. + uT * .002).b; n *= .35 + 1.1 * smoothstep(.35, .7, calm);
        for (int i = 0; i < ${NR}; i++) { vec2 d = p - ring[i].xy; float l = length(d), t = uT - ring[i].z; if (t < 0. || t > 4. || l > 7.) continue; float r = l - t * 1.5; n += d / max(l, .05) * cos(r * 9.) * exp(-r * r * 3.) * exp(-t * 1.1) * ring[i].w; }
        vec3 N = normalize(vec3(-n.x, 1., -n.y)), V = normalize(cameraPosition - wp); float nv = max(dot(N, V), .02), F = .03 + .97 * pow(1. - nv, 4.2);
        vec2 off = n * (.34 / (1. + dist * .02)); vec2 uv = mu.xy / mu.w + vec2(off.x, abs(off.y) * .9 + off.y * .35); vec3 R = min(texture2D(mir, clamp(uv, .002, .998)).rgb, vec3(3.2));
        vec3 body = mix(deep, shal, .22); body += shal * sunC * .035 * pow(max(dot(-V, sunD), 0.), 3.); vec3 col = mix(body, R, F); vec3 rd = reflect(-V, N); col += sunC * (pow(max(dot(rd, sunD), 0.), 420.) * 20. + pow(max(dot(rd, sunD), 0.), 60.) * .4) * (.4 + F);
        vec4 air = airAt(vp, fogColor); gl_FragColor = vec4(mix(col, air.rgb, air.a), 1.); }` });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.m); this.mesh.scale.set(3000, 1, 3000); this.mesh.position.y = y0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; g.scene.add(this.mesh); this.hide = [];
  }
  size(W, H) { const k = this.g.q > 1 ? .6 : .5; if (this.rt) this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(Math.max(4, Math.round(W * k)), Math.max(4, Math.round(H * k)), { type: THREE.HalfFloatType, samples: 0 }); if (this.u) this.u.mir.value = this.rt.texture }
  setPlace(P) { this.u.deep.value.set(P.water[0]); this.u.shal.value.set(P.water[1]); this.u.sunD.value.copy(this.g.sunD) }
  ring(x, z, w = .5) { this.rings[this.ri = (this.ri + 1) % NR].set(x, z, AIR.uT.value, w) }
  // draw the world upside down, as seen from under the surface
  reflect() {
    const g = this.g, c = g.cam, m = this.mir; c.updateMatrixWorld(); m.near = c.near; m.far = c.far; m.projectionMatrix.copy(c.projectionMatrix); _m.makeScale(1, -1, 1); _m.elements[13] = 2 * this.y0; m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.matrixWorld.copy(_m).multiply(c.matrixWorld).multiply(_f); m.matrixWorldInverse.copy(m.matrixWorld).invert();   // flipped twice, so faces keep their winding; the picture is mirrored left-right
    this.plane.set(_n.set(0, 1, 0), -this.y0 - .02).applyMatrix4(m.matrixWorldInverse, _nm.getNormalMatrix(m.matrixWorldInverse)); const p = this.plane, e = m.projectionMatrix.elements; _q.x = (Math.sign(p.normal.x) + e[8]) / e[0]; _q.y = (Math.sign(p.normal.y) + e[9]) / e[5]; _q.z = -1; _q.w = (1 + e[10]) / e[14]; _c.set(p.normal.x, p.normal.y, p.normal.z, p.constant); _c.multiplyScalar(2 / _c.dot(_q)); e[2] = _c.x; e[6] = _c.y; e[10] = _c.z + 1; e[14] = _c.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    this.tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); _p.copy(c.projectionMatrix).multiply(_f2.copy(m.matrixWorldInverse)); this.tm.multiply(_p); const vis = this.hide.map(h => h.visible); for (const h of this.hide) h.visible = false; this.mesh.visible = false; const sh = g.r.shadowMap.autoUpdate; g.r.shadowMap.autoUpdate = false; g.sky.position.set(m.matrixWorld.elements[12], m.matrixWorld.elements[13], m.matrixWorld.elements[14]); g.sky.updateMatrixWorld(); g.air(m); g.r.setRenderTarget(this.rt); g.r.clear(); g.r.render(g.scene, m); g.r.setRenderTarget(null); g.r.shadowMap.autoUpdate = sh; this.mesh.visible = true; this.hide.forEach((h, i) => { h.visible = vis[i] });
  }
  free() { this.g.scene.remove(this.mesh); this.rt.dispose(); this.m.dispose(); this.nt.dispose() }
}
const _m = new THREE.Matrix4(), _p = new THREE.Matrix4(), _f2 = new THREE.Matrix4(), _f = new THREE.Matrix4().makeScale(-1, 1, 1), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _q = new THREE.Vector4(), _c = new THREE.Vector4();
