// The fort you fight in. The backdrop is a path-traced picture (tools/forts.py) stretched over a grid of its own depth, so it
// shifts properly when the camera moves. Fighters, their shadows and their reflections in polished floors are live 3D on top.
import * as THREE from 'three';
import { PLACES } from './levels.js?v=1';
import { base } from './fighter.js?v=1';
const EYE = [0, 1.62, 3.05], PITCH = -7 * Math.PI / 180, HFOV = 112 * Math.PI / 180, ASPECT = 1.6, GW = 321, GH = 201, EX = 34, VER = '1';
async function tex(url, r) { const im = new Image(); im.src = url; await im.decode(); const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; r.initTexture(t); return t }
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
// flames and lamps in the picture flicker, water moves, the sky can flash
const BVS = 'varying vec2 q; varying vec3 w; void main(){ q = uv; w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const BFS = `uniform sampler2D map; uniform float t; uniform float lamps; uniform float water; uniform float flash; uniform float dim; varying vec2 q; varying vec3 w;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){ vec2 p = q;
  if (water > 0. && w.y < -.35 && w.z < -7.) { float d = -w.z; float a = water * smoothstep(7., 12., d) * .0016; p.x += a * (n(vec2(w.x * 1.1 + t * .5, d * .8 + t * .9)) - .5) * 2.; p.y += a * .7 * (n(vec2(w.x * .9 - t * .6, d * 1.3 - t * .7)) - .5) * 2.; }
  vec3 k = texture2D(map, p).rgb; float l = max(k.r, k.g);
  if (lamps > 0.) { float hot = smoothstep(.62, 1., l) * smoothstep(.0, .25, k.r - k.b + .12), f = n(q * vec2(70., 44.) + vec2(t * 2.3, -t * 3.1)); k *= 1. + lamps * hot * (f - .55) * .9; }
  if (flash > 0.) { float sky = smoothstep(9., 30., length(w)); k += (k * 2.2 + vec3(.05,.07,.12)) * flash * (.35 + .65 * sky); }
  gl_FragColor = vec4(k * dim, 1.);
#include <colorspace_fragment>
}`;
export class World {
  constructor(r, scene) {
    this.r = r; this.scene = scene; this.g = new THREE.Group(); scene.add(this.g); this.cache = {}; this.t = 0; this.pm = new THREE.PMREMGenerator(r); this.flash = 0; this.rainOn = 0; this.q = 2;
    this.u = { map: { value: null }, t: { value: 0 }, lamps: { value: 0 }, water: { value: 0 }, flash: { value: 0 }, dim: { value: 1 } }; this.back = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ vertexShader: BVS, fragmentShader: BFS, side: THREE.DoubleSide, uniforms: this.u, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 3000 })); this.back.frustumCulled = false; this.back.renderOrder = -5; this.g.add(this.back);
    this.sh = new THREE.Mesh(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .4 })); this.sh.position.set(0, .004, -.5); this.sh.receiveShadow = true; this.sh.renderOrder = -2; this.g.add(this.sh);
    const K = this.key = new THREE.DirectionalLight('#fff', 1); K.castShadow = true; const s = K.shadow; s.mapSize.set(1536, 1536); Object.assign(s.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: .5, far: 16 }); s.bias = -.0006; s.normalBias = .014; s.radius = 4; this.g.add(K, K.target); this.fill = new THREE.HemisphereLight('#fff', '#443322', .4); this.g.add(this.fill); this.fx = new THREE.Group(); this.g.add(this.fx);
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.25, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); this.dot = new THREE.CanvasTexture(c);
    // polished floors: the fighters drawn once more from below, laid softly over the picture
    this.rt = new THREE.WebGLRenderTarget(16, 16, { samples: 0 }); this.vc = new THREE.PerspectiveCamera(); this.tmx = new THREE.Matrix4();
    this.mir = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: this.rt.texture }, m: { value: this.tmx }, k: { value: .4 }, px: { value: new THREE.Vector2(.002, .002) } }, vertexShader: 'uniform mat4 m; varying vec4 p; varying vec3 w; void main(){ w = position; p = m * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(position.x, .003, position.z, 1.); }', fragmentShader: `uniform sampler2D map; uniform float k; uniform vec2 px; varying vec4 p; varying vec3 w;
void main(){ vec2 u = p.xy / p.w; vec4 c = vec4(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture2D(map, u + vec2(float(x), float(y) * 1.6) * px); c /= 9.; if (c.a < .01) discard; gl_FragColor = vec4(c.rgb / c.a, c.a * k); 
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); this.mir.renderOrder = -1; this.mir.frustumCulled = false; this.g.add(this.mir);
  }
  async load(id) {
    if (this.id === id) return; const P = PLACES[id], u = base + 'img/' + id, bin = n => fetch(u + n + '?v=' + VER).then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer() });
    const k = this.cache[id] = this.cache[id] || (async () => { const [map, d, env] = await Promise.all([tex(u + '.webp?v=' + VER, this.r), bin('.depth'), loadHDR(u + '.hdr?v=' + VER)]); const pm = this.pm.fromEquirectangular(env).texture; env.dispose(); return { map, geo: backGeo(new Uint16Array(d)), pm } })();
    let a; try { a = await k } catch (e) { delete this.cache[id]; throw e } for (const o of Object.keys(this.cache)) if (o !== id) { this.cache[o].then(x => { x.map.dispose(); x.geo.dispose(); x.pm.dispose() }).catch(() => { }); delete this.cache[o] }
    this.id = id; this.P = P; this.back.geometry = a.geo; this.u.map.value = a.map; this.u.lamps.value = { sheesh: 1, rampart: 1, lake: .8 }[id] || 0; this.u.water.value = id === 'lake' ? 1 : 0; this.scene.environment = a.pm; this.scene.environmentIntensity = P.env; this.r.toneMappingExposure = Math.pow(2, P.exp); this.key.color.set(P.key[0]); this.key.intensity = this.key0 = P.key[1]; const T = this.key.target.position.set(0, .9, -.5); this.key.position.set(...P.key[2]).setLength(7).add(T); this.sh.material.opacity = P.shade; this.fill.color.set(P.fill[0]); this.fill.intensity = this.fill0 = P.fill[1]; this.mir.material.uniforms.k.value = P.refl; this.effects(id);
  }
  preload(id) { for (const e of ['.webp', '.depth', '.hdr']) fetch(base + 'img/' + id + e + '?v=' + VER).catch(() => { }) }
  effects(id) {
    this.fx.clear(); const add = o => (this.fx.add(o), o), T = [], dotT = this.dot, few = this.q < 1 ? .5 : 1;
    const motes = (n, box, col, size, op, vel, wig = .05, blend = THREE.AdditiveBlending) => { n = Math.round(n * few); const p = new Float32Array(n * 3), s = []; for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) p[i * 3 + a] = box[a] + Math.random() * (box[a + 3] - box[a]); s.push(Math.random() * 6) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: dotT, color: col, size, transparent: true, opacity: op, depthWrite: false, blending: blend, toneMapped: false })); m.frustumCulled = false; add(m); return (dt, t) => { for (let i = 0; i < n; i++) { p[i * 3] += (vel[0] + Math.sin(t * .5 + s[i]) * wig) * dt; p[i * 3 + 1] += (vel[1] + Math.sin(t * .37 + s[i] * 2) * wig * .8) * dt; p[i * 3 + 2] += (vel[2] + Math.cos(t * .43 + s[i]) * wig) * dt; for (let a = 0; a < 3; a++) { const lo = box[a], hi = box[a + 3]; if (p[i * 3 + a] < lo) p[i * 3 + a] = hi; else if (p[i * 3 + a] > hi) p[i * 3 + a] = lo } } g.attributes.position.needsUpdate = true } };
    // marigold petals that tumble as they fall
    const petals = (n, box, cols, wx) => { n = Math.round(n * few); const g = new THREE.CircleGeometry(.022, 6); g.scale(1, .62, 1); const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .7 }), n), P = [], o = new THREE.Object3D(); m.frustumCulled = false; for (let i = 0; i < n; i++) { P.push({ x: box[0] + Math.random() * (box[3] - box[0]), y: Math.random() * box[4], z: box[2] + Math.random() * (box[5] - box[2]), a: Math.random() * 6, s: .7 + Math.random() * .8 }); m.setColorAt(i, new THREE.Color(cols[i % cols.length])) } add(m); return (dt, t) => { P.forEach((p, i) => { p.y -= dt * (.22 + .1 * Math.sin(t * 2 + p.a)); p.x += dt * (wx + Math.sin(t * 1.3 + p.a) * .22); p.z += dt * Math.cos(t * 1.1 + p.a) * .12; if (p.y < .01) { p.y = box[4]; p.x = box[0] + Math.random() * (box[3] - box[0]) } o.position.set(p.x, p.y, p.z); o.rotation.set(t * 1.7 + p.a, t * 1.1 + p.a * 2, p.a); o.scale.setScalar(p.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }); m.instanceMatrix.needsUpdate = true } };
    const glow = (x, y, z, s, col, op) => { const m = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: dotT, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))), a = Math.random() * 9; m.position.set(x, y, z); return (dt, t) => { const f = .8 + .13 * Math.sin(t * 9 + a) + .07 * Math.sin(t * 23 + a * 2); m.material.opacity = op * f; m.scale.setScalar(s * (.92 + f * .1)) } };
    if (id === 'court') T.push(motes(80, [-4, .1, -5, 4, 3, 2], '#ffe2b0', .02, .5, [.05, .01, .02]), petals(26, [-4, 0, -4, 4, 3.4, 1.4], ['#ff9d1c', '#ffbf2e', '#f2541b'], .18));
    if (id === 'sheesh') T.push(motes(110, [-4.5, .1, -6, 4.5, 4, 2], '#ffd79a', .018, .8, [0, .03, 0], .04), petals(18, [-3.5, 0, -4, 3.5, 3.6, 1.2], ['#d9264f', '#f0507a', '#ffd0dc'], .05));
    if (id === 'lake') { T.push(petals(22, [-4, 0, -4, 4, 3.4, 1.4], ['#ff8fb0', '#ffd0a8', '#fff0e0'], .35), motes(34, [-24, 0, -46, 24, 16, -14], '#ffb45e', .42, .75, [.12, .22, 0], .2)) }
    if (id === 'rampart') {
      for (const [x, z] of [[-3.7, -5.9], [3.7, -5.9], [-7.2, -1.2], [7.2, -1.2]]) T.push(glow(x, 1.55, z, 2.3, '#ff7a22', .42)); T.push(motes(60, [-4.4, 1.0, -6.6, 4.4, 4.2, -4.6], '#ff9a3c', .05, .95, [.35, .75, .1], .5), motes(40, [-4, .1, -4, 4, 3.4, 2], '#ff8a3c', .02, .8, [.45, .22, .1], .3));
      const N = this.q < 1 ? 260 : 520, p = new Float32Array(N * 6), s = []; for (let i = 0; i < N; i++) s.push([(Math.random() - .5) * 9, Math.random() * 5, 2.4 - Math.random() * 8, 8 + Math.random() * 4]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#a9c2ee', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }))); m.frustumCulled = false; T.push(dt => { const w = m.material.opacity += ((this.rainOn ? .30 : 0) - m.material.opacity) * (1 - Math.exp(-dt * 1.5)); m.visible = w > .01; if (!m.visible) return; for (let i = 0; i < N; i++) { const q = s[i]; q[1] -= q[3] * dt; q[0] += dt * 1.6; if (q[1] < 0) { q[1] = 5; q[0] = (Math.random() - .5) * 9 } const o = i * 6; p[o] = q[0]; p[o + 1] = q[1]; p[o + 2] = q[2]; p[o + 3] = q[0] - .035; p[o + 4] = q[1] + .20; p[o + 5] = q[2] } g.attributes.position.needsUpdate = true });
    }
    this.tick = (dt, t) => T.forEach(f => f(dt, t));
  }
  lightning(v = 1) { v *= this.id === 'rampart' ? 1 : this.id === 'sheesh' ? .7 : .28; this.fl1 = v; this.flash = Math.max(this.flash, v); this.fl2 = .12 }
  // cx, cz: the middle of the fight, so the light and its shadows follow
  update(dt, cx = 0, cz = -.5) {
    this.t += dt; this.u.t.value = this.t; if (this.fl2 > 0) { this.fl2 -= dt; if (this.fl2 <= 0) this.flash = Math.max(this.flash, this.fl1 * .7) } this.flash *= Math.exp(-dt * 7); const f = this.u.flash.value = this.flash < .01 ? 0 : this.flash; this.fill.intensity = this.fill0 + f * 2.2; if (this.id === 'rampart' || this.id === 'sheesh') this.key.intensity = this.key0 * (1 + .05 * Math.sin(this.t * 9) + .04 * Math.sin(this.t * 21)); if (this.tick) this.tick(dt, this.t);
  }
  // draw the mirror picture. `hide` lists things that should not be reflected
  reflect(cam, hide) {
    const on = this.P && this.P.refl > 0 && this.q > 0; this.mir.visible = on; if (!on) return; const r = this.r, W = Math.max(16, Math.round(r.domElement.width * .4)), H = Math.max(16, Math.round(r.domElement.height * .4)); if (this.rt.width !== W || this.rt.height !== H) { this.rt.setSize(W, H); this.mir.material.uniforms.px.value.set(1.2 / W, 1.2 / H) }
    const v = this.vc, d = cam.getWorldDirection(a1); v.position.set(cam.position.x, -cam.position.y, cam.position.z); v.up.set(0, -1, 0).applyQuaternion(ident); a2.set(v.position.x + d.x, v.position.y - d.y, v.position.z + d.z); v.up.set(0, 1, 0); v.lookAt(a2); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrixInverse.copy(cam.projectionMatrixInverse); v.updateMatrixWorld();
    this.tmx.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const was = hide.map(o => o.visible); hide.forEach(o => o.visible = false); const g = [this.back, this.sh, this.mir, this.fx], gw = g.map(o => o.visible); g.forEach(o => o.visible = false); const sa = r.shadowMap.autoUpdate, tm = r.toneMapping; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.getClearColor(cc); const ca = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, v); r.setRenderTarget(null); r.setClearColor(cc, ca); r.shadowMap.autoUpdate = sa; r.toneMapping = tm; g.forEach((o, i) => o.visible = gw[i]); hide.forEach((o, i) => o.visible = was[i]);
  }
}
const a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), cc = new THREE.Color(), ident = new THREE.Quaternion();
