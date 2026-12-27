// The place you duel in. The backdrop is a path-traced picture (tools/places.py) stretched over a grid of its own depth, so it
// shifts properly when the camera moves. It keeps the real brightness of its lamps, and comes with the colour and slope of every
// surface, so flying spells can light the walls up. Magicians, shadows and reflections in water and ice are live 3D on top.
import * as THREE from 'three';
import { PLACES } from './levels.js?v=1';
import { base } from './fighter.js?v=1';
const EYE = [0, 1.62, 3.05], PITCH = -7 * Math.PI / 180, HFOV = 112 * Math.PI / 180, ASPECT = 1.6, GW = 321, GH = 201, EX = 34, VER = '1';
async function tex(url, r) { const im = new Image(); im.src = url; await im.decode(); const t = new THREE.Texture(im); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; r.initTexture(t); return t }
// Radiance .hdr reader (RGBE, run-length coded), to half floats
async function loadHDR(url) {
  const b = new Uint8Array(await (await fetch(url)).arrayBuffer()); let p = 0; const line = () => { let s = ''; while (b[p] !== 10) s += String.fromCharCode(b[p++]); p++; return s }; let l; while ((l = line()) !== ''); const [, h, , w] = line().split(' '); const W = +w, H = +h, out = new Uint16Array(W * H * 4), row = new Uint8Array(W * 4), hf = THREE.DataUtils.toHalfFloat;
  for (let y = 0; y < H; y++) {
    if (b[p] === 2 && b[p + 1] === 2 && !(b[p + 2] & 128)) { p += 4; for (let c = 0; c < 4; c++) for (let x = 0; x < W;) { let n = b[p++]; if (n > 128) { n -= 128; const v = b[p++]; while (n--) row[c * W + x++] = v } else while (n--) row[c * W + x++] = b[p++] } }
    else for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) row[c * W + x] = b[p++];
    for (let x = 0; x < W; x++) { const e = Math.pow(2, row[3 * W + x] - 136), o = ((H - 1 - y) * W + (x + W * 3 / 4) % W) * 4; for (let c = 0; c < 3; c++) out[o + c] = hf(Math.min(60, row[c * W + x] * e)); out[o + 3] = 15360 }
  }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.LinearSRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// tidy the depth: drop thin things in front of far ones (light strings, window bars), close thin gaps (shutters, leaves),
// then soften the steps, or the picture tears along them when the camera moves
function tidy(h) {
  const a = new Float32Array(h.length); for (let i = 0; i < a.length; i++) a[i] = THREE.DataUtils.fromHalfFloat(h[i]);
  const pass = (src, f, r, dx, dy) => { const o = new Float32Array(src.length); for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let m = src[y * GW + x], n = 1; for (let k = -r; k <= r; k++) { const X = x + k * dx, Y = y + k * dy; if (!k || X < 0 || Y < 0 || X >= GW || Y >= GH) continue; const v = src[Y * GW + X]; if (f === 0) { m += v; n++ } else if (f > 0 ? v > m : v < m) m = v } o[y * GW + x] = m / n } return o };
  const both = (s, f, r) => pass(pass(s, f, r, 1, 0), f, r, 0, 1); let d = both(both(a, -1, 1), 1, 1); d = both(both(d, 1, 3), -1, 3); return both(both(both(d, 0, 2), 0, 2), 0, 2);
}
// the picture ends just in front of your feet, so EX more rows mirror the ground back under the camera
function backGeo(half) {
  const depth = tidy(half), g = new THREE.BufferGeometry(), pos = new Float32Array(GW * (GH + EX) * 3), uv = new Float32Array(GW * (GH + EX) * 2), t = Math.tan(HFOV / 2), c = Math.cos(PITCH), s = Math.sin(PITCH);
  for (let j = 0, k = 0; j < GH; j++) for (let i = 0; i < GW; i++, k++) {
    const u = i / (GW - 1), v = 1 - j / (GH - 1), d = Math.min(900, 1 / Math.max(1e-4, depth[k])), x = (u * 2 - 1) * t * d, y = (v * 2 - 1) * t / ASPECT * d, z = -d;
    pos[k * 3] = EYE[0] + x; pos[k * 3 + 1] = EYE[1] + y * c - z * s; pos[k * 3 + 2] = EYE[2] + y * s + z * c; uv[k * 2] = u; uv[k * 2 + 1] = v;
  }
  for (let e = 1; e <= EX; e++) for (let i = 0; i < GW; i++) { const k = (GH - 1 + e) * GW + i, s = (GH - 1 - e * 2) * GW + i, b = (GH - 1) * GW + i; pos[k * 3] = pos[s * 3]; pos[k * 3 + 1] = Math.min(.01, pos[s * 3 + 1]); pos[k * 3 + 2] = 2 * pos[b * 3 + 2] - pos[s * 3 + 2]; uv[k * 2] = uv[s * 2]; uv[k * 2 + 1] = uv[s * 2 + 1] }
  const ix = new Uint32Array((GW - 1) * (GH + EX - 1) * 6); let n = 0; for (let j = 0; j < GH + EX - 1; j++) for (let i = 0; i < GW - 1; i++) { const a = j * GW + i, b = a + 1, c = a + GW, e = c + 1; ix[n++] = a; ix[n++] = c; ix[n++] = b; ix[n++] = b; ix[n++] = c; ix[n++] = e }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}
// four shared lights: the spells in the air. The walls, the magicians and the haze all use the same ones
export const LIGHTS = { lp: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, -50, 0)) }, lc: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) } };
const BVS = 'varying vec2 q; varying vec3 w; void main(){ q = uv; w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const BFS = `uniform sampler2D map, alb, nrm; uniform float t, gain, water, wy, dim, wet, relit; uniform vec3 lp[4], lc[4]; varying vec2 q; varying vec3 w;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){ vec2 p = q; vec3 N = normalize(texture2D(nrm, q).rgb * 2. - 1.); float pool = water * step(abs(w.y - wy), .06);
  if (pool > 0.) { vec2 s = w.xz * 1.7; float a = n(s + vec2(t * .5, t * .35)) - .5, b = n(s * 1.3 + vec2(-t * .4, t * .55) + 7.) - .5, d = max(1.5, cameraPosition.z - w.z); p += vec2(a, b * .8) * .016 / d * 1.6; N = normalize(vec3(a * .16, 1., b * .16)); }
  vec3 k = pow(texture2D(map, p).rgb, vec3(2.2)); k = k / max(vec3(.012), 1. - k); float l = max(k.r, k.g);
  float hot = smoothstep(1.1, 4., l) * smoothstep(-.1, .3, (k.r - k.b) / max(l, .01)); k *= 1. + hot * (n(q * vec2(70., 44.) + vec2(t * 2.3, -t * 3.1)) - .5) * .7; k *= gain * dim;
  if (relit > 0.) { vec3 A = pow(texture2D(alb, p).rgb, vec3(2.2)), V = normalize(cameraPosition - w), sum = vec3(0.); float fl = smoothstep(.7, .95, N.y) * wet;
    for (int i = 0; i < 4; i++) { vec3 L = lp[i] - w; float d2 = dot(L, L); L *= inversesqrt(d2); float at = 1. / (d2 + .35); sum += A * lc[i] * (max(dot(N, L), 0.) * .92 + .08) * at; vec3 H = normalize(L + V); float nh = max(dot(N, H), 0.); sum += lc[i] * fl * at * (pow(nh, 90.) * 3.2 + pow(nh, 700.) * 16.) * (.15 + .85 * pow(1. - max(dot(V, H), 0.), 3.)) * (.5 + d2 * .12); }
    k += sum * relit; }
  gl_FragColor = vec4(k, 1.);
}`;
// light falling through the air: soft sheets that turn towards you
const SFS = 'uniform vec3 c; uniform float t, k; varying vec2 u; void main(){ float x = u.x * 2. - 1., a = exp(-x * x * 5.) * smoothstep(0., .25, u.y) * smoothstep(1., .55, u.y); a *= .8 + .2 * sin(t * .4 + u.x * 9.) * sin(t * .23 + u.x * 23.); gl_FragColor = vec4(c * a * k, 0.); }';
const MFS = `uniform sampler2D map; uniform float k, t; uniform vec2 px; uniform vec4 rp[6]; varying vec4 p; varying vec3 w;
void main(){ vec2 g = vec2(0.); for (int i = 0; i < 6; i++) { vec2 d = w.xz - rp[i].xy; float r = length(d), a = rp[i].z, x = r - a * 1.5; g += d / max(r, .05) * sin(x * 22.) * exp(-x * x * 9.) * rp[i].w * exp(-a * 1.5) * step(r, a * 1.5 + .6); }
  vec2 u = p.xy / p.w + g * .022; vec4 c = vec4(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture2D(map, u + vec2(float(x), float(y) * 1.6) * px); c /= 9.; float gl = max(0., g.x * .7 + g.y) ; float e = smoothstep(7.5, 5., length(w.xz - vec2(0., -2.5)));
  gl_FragColor = vec4(c.rgb * k * e + vec3(.5, .6, .8) * gl * .10 * e, c.a * k * e); }`;
export class World {
  constructor(r, scene) {
    this.r = r; this.scene = scene; this.g = new THREE.Group(); scene.add(this.g); this.cache = {}; this.t = 0; this.pm = new THREE.PMREMGenerator(r); this.flash = 0; this.q = 2; this.rn = 0;
    this.u = { map: { value: null }, alb: { value: null }, nrm: { value: null }, t: { value: 0 }, gain: { value: 1 }, water: { value: 0 }, wy: { value: 0 }, dim: { value: 1 }, wet: { value: .5 }, relit: { value: 1 }, lp: LIGHTS.lp, lc: LIGHTS.lc }; this.back = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ vertexShader: BVS, fragmentShader: BFS, side: THREE.DoubleSide, uniforms: this.u, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 3000 })); this.back.frustumCulled = false; this.back.renderOrder = -5; this.g.add(this.back);
    this.sh = new THREE.Mesh(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .4 })); this.sh.position.set(0, .006, -2.5); this.sh.receiveShadow = true; this.sh.renderOrder = -2; this.g.add(this.sh);
    const K = this.key = new THREE.DirectionalLight('#fff', 1); K.castShadow = true; const s = K.shadow; s.mapSize.set(1536, 1536); Object.assign(s.camera, { left: -3, right: 3, top: 3, bottom: -3, near: .5, far: 18 }); s.bias = -.0006; s.normalBias = .014; s.radius = 4; this.g.add(K, K.target); this.fill = new THREE.HemisphereLight('#fff', '#443322', .4); this.g.add(this.fill); this.fx = new THREE.Group(); this.g.add(this.fx);
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.25, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); this.dot = new THREE.CanvasTexture(c);
    // polished floors: the fighters drawn once more from below, laid softly over the picture
    this.rt = new THREE.WebGLRenderTarget(16, 16, { samples: 0, type: THREE.HalfFloatType }); this.vc = new THREE.PerspectiveCamera(); this.tmx = new THREE.Matrix4();
    this.rp = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 9, 0)); this.mir = new THREE.Mesh(new THREE.PlaneGeometry(18, 18).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { map: { value: this.rt.texture }, m: { value: this.tmx }, k: { value: .4 }, t: this.u.t, wy: { value: 0 }, rp: { value: this.rp }, px: { value: new THREE.Vector2(.002, .002) } }, vertexShader: 'uniform mat4 m; uniform float wy; varying vec4 p; varying vec3 w; void main(){ w = vec3(position.x, wy, position.z - 2.5); p = m * vec4(w, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(w.x, wy + .004, w.z, 1.); }', fragmentShader: MFS })); this.mir.renderOrder = -1; this.mir.frustumCulled = false; this.g.add(this.mir);
  }
  async load(id) {
    if (this.id === id) return; const P = PLACES[id], u = base + 'img/' + id, bin = n => fetch(u + n + '?v=' + VER).then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer() });
    const k = this.cache[id] = this.cache[id] || (async () => { const [map, alb, nrm, d, env] = await Promise.all([tex(u + '.webp?v=' + VER, this.r), tex(u + '-a.webp?v=' + VER, this.r), tex(u + '-n.webp?v=' + VER, this.r), bin('.depth'), loadHDR(u + '.hdr?v=' + VER)]); const pm = this.pm.fromEquirectangular(env).texture; env.dispose(); return { map, alb, nrm, geo: backGeo(new Uint16Array(d)), pm } })();
    let a; try { a = await k } catch (e) { delete this.cache[id]; throw e } for (const o of Object.keys(this.cache)) if (o !== id) { this.cache[o].then(x => { x.map.dispose(); x.alb.dispose(); x.nrm.dispose(); x.geo.dispose(); x.pm.dispose() }).catch(() => { }); delete this.cache[o] }
    this.id = id; this.P = P; this.floor = 0; this.back.geometry = a.geo; const U = this.u; U.map.value = a.map; U.alb.value = a.alb; U.nrm.value = a.nrm; U.gain.value = P.gain; U.water.value = P.water; U.wy.value = P.wy; U.wet.value = P.wet; this.mir.material.uniforms.wy.value = P.wy; this.mir.material.uniforms.k.value = P.wet; this.scene.environment = a.pm; this.env0 = P.env; this.key.color.set(P.key[0]); this.key0 = P.key[1]; this.kd = new THREE.Vector3(...P.key[2]).setLength(8); this.fill.color.set(P.fill[0]); this.fill.groundColor.set(P.fill[1]); this.fill0 = P.fill[2]; this.effects(id);
  }
  preload(id) { for (const e of ['.webp', '-a.webp', '-n.webp', '.depth', '.hdr']) fetch(base + 'img/' + id + e + '?v=' + VER).catch(() => { }) }
  effects(id) {
    this.fx.clear(); const add = o => (this.fx.add(o), o), T = [], dotT = this.dot, few = this.q < 1 ? .5 : 1;
    const motes = (n, box, col, size, op, vel, wig = .05, blend = THREE.AdditiveBlending) => { n = Math.round(n * few); const p = new Float32Array(n * 3), s = []; for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) p[i * 3 + a] = box[a] + Math.random() * (box[a + 3] - box[a]); s.push(Math.random() * 6) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: dotT, color: col, size, transparent: true, opacity: op, depthWrite: false, blending: blend, toneMapped: false })); m.frustumCulled = false; add(m); return (dt, t) => { for (let i = 0; i < n; i++) { p[i * 3] += (vel[0] + Math.sin(t * .5 + s[i]) * wig) * dt; p[i * 3 + 1] += (vel[1] + Math.sin(t * .37 + s[i] * 2) * wig * .8) * dt; p[i * 3 + 2] += (vel[2] + Math.cos(t * .43 + s[i]) * wig) * dt; for (let a = 0; a < 3; a++) { const lo = box[a], hi = box[a + 3]; if (p[i * 3 + a] < lo) p[i * 3 + a] = hi; else if (p[i * 3 + a] > hi) p[i * 3 + a] = lo } } g.attributes.position.needsUpdate = true } };
    const shaft = (x, y, z, w, h, lean, col, k) => { const m = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { c: { value: new THREE.Color(col) }, t: this.u.t, k: { value: k } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: SFS }))); m.position.set(x, y, z); m.rotation.z = lean; const a = Math.random() * 9; return (dt, t) => { m.material.uniforms.k.value = k * this.u.dim.value * (.85 + .15 * Math.sin(t * .3 + a)) } };
    if (id === 'baoli') T.push(motes(90, [-6, -.2, -9, 6, 5, 2], '#ffb050', .035, .9, [.05, .16, .02], .16), motes(50, [-5, 0, -8, 5, 3, 2], '#9fc0ff', .018, .6, [0, .02, 0], .06), shaft(-3.4, 4.6, -9, 3.4, 12, -.42, '#7f9cff', .05), shaft(-1.2, 4.6, -10, 2.0, 12, -.42, '#7f9cff', .04));
    if (id === 'yantra') T.push(motes(170, [-7, .1, -10, 7, 5, 2], '#ffd890', .022, 1, [.04, .05, .02], .08), motes(60, [-6, .2, -9, 6, 4, 1], '#c0a0ff', .03, .8, [0, .04, 0], .1));
    if (id === 'bargad') T.push(motes(120, [-7, .2, -9, 7, 4, 2], '#c8ff6a', .045, 1, [.03, .03, 0], .42), motes(80, [-6, .1, -8, 6, 4.5, 2], '#a8ffe0', .016, .6, [.04, -.04, 0], .07), shaft(-2.6, 3.6, -6.4, 1.6, 9, .24, '#8fffd8', .09), shaft(.6, 3.6, -7.4, 1.2, 9, .20, '#b8ffd0', .07), shaft(3.2, 3.6, -5.8, 1.9, 9, .28, '#c8ffd8', .08));
    if (id === 'mahal') T.push(motes(520, [-7, 0, -11, 7, 6, 2.6], '#eaf2ff', .030, .85, [.12, -.55, .06], .22, THREE.NormalBlending), shaft(2.4, 4.4, -9, 3.0, 12, .34, '#9db8ff', .07), shaft(.2, 4.4, -10, 1.8, 12, .34, '#9db8ff', .05));
    this.tick = (dt, t) => T.forEach(f => f(dt, t));
  }
  ripple(x, z, a = 1) { this.rp[this.rn++ % 6].set(x, z, 0, a) }
  // cx, cz: whoever the camera cares about, so the key light and its shadow follow them
  update(dt, cx = 0, cz = -4, dim = 1) {
    this.t += dt; this.u.t.value = this.t; for (const r of this.rp) if (r.z < 9) r.z += dt; this.u.dim.value = dim; if (!this.P) return; this.key.intensity = this.key0 * (.35 + .65 * dim); this.fill.intensity = this.fill0 * dim; this.scene.environmentIntensity = this.env0 * (.3 + .7 * dim); this.key.target.position.set(cx, .9, cz); this.key.position.copy(this.kd).add(this.key.target.position); this.sh.position.set(cx, this.floor + .006, cz); if (this.tick) this.tick(dt, this.t);
  }
  // draw the mirror picture. `hide` lists things that should not be reflected
  reflect(cam, hide) {
    const on = this.P && this.P.wet > 0 && this.q > 0; this.mir.visible = on; if (!on) return; const r = this.r, W = Math.max(16, Math.round(r.domElement.width * .5)), H = Math.max(16, Math.round(r.domElement.height * .5)); if (this.rt.width !== W || this.rt.height !== H) { this.rt.setSize(W, H); this.mir.material.uniforms.px.value.set(1.2 / W, 1.2 / H) }
    const v = this.vc, d = cam.getWorldDirection(a1); v.position.set(cam.position.x, 2 * this.P.wy - cam.position.y, cam.position.z); v.up.set(0, -1, 0).applyQuaternion(ident); a2.set(v.position.x + d.x, v.position.y - d.y, v.position.z + d.z); v.up.set(0, 1, 0); v.lookAt(a2); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrixInverse.copy(cam.projectionMatrixInverse); v.updateMatrixWorld();
    this.tmx.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const was = hide.map(o => o.visible); hide.forEach(o => o.visible = false); const g = [this.back, this.sh, this.mir, this.fx], gw = g.map(o => o.visible); g.forEach(o => o.visible = false); const sa = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.getClearColor(cc); const ca = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, v); r.setRenderTarget(null); r.setClearColor(cc, ca); r.shadowMap.autoUpdate = sa; g.forEach((o, i) => o.visible = gw[i]); hide.forEach((o, i) => o.visible = was[i]);
  }
}
const a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), cc = new THREE.Color(), ident = new THREE.Quaternion();
