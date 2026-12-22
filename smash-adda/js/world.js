// The place you play in. The backdrop is a path-traced picture (tools/places.py) stretched over a grid of its own
// depth, so the view shifts properly when the camera moves. The table, net, racket, ball and people are live 3D on top.
import * as THREE from 'three';
import { PLACES } from './levels.js?v=1';
import { TW, TL, TH, NET } from './physics.js?v=1';
import { base } from './person.js?v=1';
const EYE = [0, 1.62, 3.05], PITCH = -7 * Math.PI / 180, HFOV = 112 * Math.PI / 180, ASPECT = 1.6, GW = 321, GH = 201;
const VER = '1';

async function bitmapTex(url, r, mips) {
  const im = new Image(); im.src = url; await im.decode(); const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = !!mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.needsUpdate = true; r.initTexture(t); return t;
}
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
function backdropGeo(half) {
  const depth = tidy(half);
  const g = new THREE.BufferGeometry(), pos = new Float32Array(GW * GH * 3), uv = new Float32Array(GW * GH * 2), t = Math.tan(HFOV / 2), c = Math.cos(PITCH), s = Math.sin(PITCH);
  for (let j = 0, k = 0; j < GH; j++) for (let i = 0; i < GW; i++, k++) {
    const u = i / (GW - 1), v = 1 - j / (GH - 1), d = Math.min(900, 1 / Math.max(1e-4, depth[j * GW + i])), x = (u * 2 - 1) * t * d, y = (v * 2 - 1) * t / ASPECT * d, z = -d;
    pos[k * 3] = EYE[0] + x; pos[k * 3 + 1] = EYE[1] + y * c - z * s; pos[k * 3 + 2] = EYE[2] + y * s + z * c; uv[k * 2] = u; uv[k * 2 + 1] = v;
  }
  const ix = new Uint32Array((GW - 1) * (GH - 1) * 6); let n = 0;
  for (let j = 0; j < GH - 1; j++) for (let i = 0; i < GW - 1; i++) { const a = j * GW + i, b = a + 1, c2 = a + GW, d = c2 + 1; ix[n++] = a; ix[n++] = c2; ix[n++] = b; ix[n++] = b; ix[n++] = c2; ix[n++] = d }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}

const TABLE_FS = `
uniform vec3 col; uniform sampler2D lm; uniform float lmMax; uniform sampler2D env; uniform vec4 ball; uniform vec4 pad; uniform vec4 opp; uniform float flash; uniform vec2 flashP; uniform vec3 flashC;
varying vec3 wp; varying vec2 q;
float line(float d, float w){ float a = fwidth(d) * .8; return 1. - smoothstep(w - a, w + a, abs(d)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
void main(){
  vec2 p = q; float hx = ${(TW / 2).toFixed(4)}, hz = ${(TL / 2).toFixed(4)};
  float ln = max(line(p.x, .0016), max(smoothstep(hx - .0205, hx - .0195, abs(p.x)), smoothstep(hz - .0205, hz - .0195, abs(p.y))));
  vec3 L = texture2D(lm, vec2(p.x / ${TW.toFixed(3)} * ${(TW / TL * 512 / 288).toFixed(4)} + .5, .5 - p.y / ${TL.toFixed(3)})).rgb * lmMax;
  float n = (hash(floor(p * 900.)) - .5) * .05 + (hash(floor(p * 170.)) - .5) * .02; vec3 alb = mix(col * (1. + n), vec3(.86), ln);
  // soft shadows under the ball and the rackets
  float h = max(ball.y - ${TH.toFixed(3)}, 0.), r = .022 + h * .10; float sb = exp(-dot(p - ball.xz, p - ball.xz) / (r * r)) * ball.w * .75 / (1. + h * 5.);
  float hp = max(pad.y - ${TH.toFixed(3)}, 0.), rp = .09 + hp * .25; float sp = exp(-dot(p - pad.xz, p - pad.xz) / (rp * rp)) * pad.w * .4 / (1. + hp * 3.);
  float so = exp(-pow((p.x - opp.x) / .42, 2.) - pow((p.y + hz + .12) / .34, 2.)) * opp.w * .35;
  L *= (1. - sb) * (1. - sp) * (1. - so);
  vec3 c = alb * L;
  vec3 v = normalize(cameraPosition - wp); vec3 rd = reflect(-v, vec3(0., 1., 0.)); float fr = .035 + .55 * pow(1. - max(v.y, 0.), 5.);
  // look up what the table would mirror, from the middle of the room
  vec3 rr = normalize(rd * 5. + vec3(wp.x, 0., wp.z + 1.7)); vec2 e = vec2(atan(rr.x, -rr.z) / 6.2831853 + .25, asin(clamp(rr.y, -1., 1.)) / 3.14159265 + .5);
  c += min(textureLod(env, e, 3.2).rgb, vec3(6.)) * fr * (1. - .5 * sb) * (1. - so * .8);
  if (flash > 0.) { float d = length(p - flashP), k = 1. - flash; c += flashC * exp(-pow((d - k * .16) / .018, 2.)) * flash * 1.6; }
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class World {
  constructor(renderer, scene) { this.r = renderer; this.scene = scene; this.group = new THREE.Group(); scene.add(this.group); this.cache = {}; this.t = 0; this.flash = 0; this.pmrem = new THREE.PMREMGenerator(renderer); this.build() }
  build() {
    const G = this.group; this.back = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide, fog: false })); this.back.frustumCulled = false; this.back.renderOrder = -5; G.add(this.back);
    this.tm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL1, vertexShader: 'varying vec3 wp; varying vec2 q; void main(){ vec4 w = modelMatrix * vec4(position,1.); wp = w.xyz; q = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: TABLE_FS, uniforms: { col: { value: new THREE.Color() }, lm: { value: null }, lmMax: { value: 1 }, env: { value: null }, ball: { value: new THREE.Vector4() }, pad: { value: new THREE.Vector4() }, opp: { value: new THREE.Vector4() }, flash: { value: 0 }, flashP: { value: new THREE.Vector2() }, flashC: { value: new THREE.Color('#fff') } } });
    const top = new THREE.Mesh(new THREE.PlaneGeometry(TW, TL).rotateX(-Math.PI / 2), this.tm); top.position.y = TH; G.add(top);
    this.edgeM = new THREE.MeshStandardMaterial({ color: '#dfe5ea', roughness: .5 }); this.underM = new THREE.MeshStandardMaterial({ color: '#0f1f33', roughness: .7, envMapIntensity: .35 }); this.legM = new THREE.MeshStandardMaterial({ color: '#20242a', roughness: .4, metalness: .7, envMapIntensity: .7 });
    const bx = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); G.add(o); return o };
    bx(TW, .022, TL, 0, TH - .0112, 0, this.edgeM); bx(TW - .06, .05, TL - .06, 0, TH - .047, 0, this.underM);
    for (const sx of [-1, 1]) { for (const sz of [-1, 1]) { bx(.05, TH - .07, .05, sx * .55, (TH - .07) / 2, sz * .95, this.legM); const w = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .03, 16).rotateZ(Math.PI / 2), this.legM); w.position.set(sx * .55, .035, sz * .95); G.add(w) } bx(.035, .035, 1.9, sx * .55, .36, 0, this.legM) }
    for (const sz of [-1, 1]) bx(1.1, .035, .035, 0, .36, sz * .95, this.legM);
    // net: a fine mesh drawn as a texture, a white tape, posts with clamps
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(232,238,242,.95)'; g.lineWidth = 7; g.strokeRect(0, 0, 64, 64); const nt = new THREE.CanvasTexture(c); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(150, 11); nt.anisotropy = 2; nt.generateMipmaps = true;
    this.netG = new THREE.PlaneGeometry(TW + .30, NET - .012, 40, 6); this.netM = new THREE.MeshStandardMaterial({ map: nt, transparent: true, roughness: .9, side: THREE.DoubleSide, depthWrite: false, opacity: .85, color: '#cfd6da' }); this.net = new THREE.Mesh(this.netG, this.netM); this.net.position.set(0, TH + (NET - .012) / 2, 0); this.net.renderOrder = 2; G.add(this.net); this.net0 = this.netG.attributes.position.array.slice();
    this.tape = bx(TW + .30, .013, .006, 0, TH + NET - .0065, 0, new THREE.MeshStandardMaterial({ color: '#f4f5f2', roughness: .8 })); this.tape.renderOrder = 3;
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, NET + .05, 12), this.legM); p.position.set(sx * (TW / 2 + .15), TH + NET / 2 - .02, 0); G.add(p); bx(.17, .02, .05, sx * (TW / 2 + .07), TH - .035, 0, this.legM) }
    this.key = new THREE.DirectionalLight('#fff', 1); this.key.castShadow = true; const s = this.key.shadow; s.mapSize.set(1024, 1024); s.camera.left = s.camera.bottom = -1.5; s.camera.right = s.camera.top = 1.5; s.camera.near = .5; s.camera.far = 14; s.bias = -.0006; s.normalBias = .012; s.radius = 4; G.add(this.key, this.key.target); this.fill = new THREE.HemisphereLight('#fff', '#443322', .3); G.add(this.fill);
    this.wob = 0; this.wobX = 0; this.fx = new THREE.Group(); G.add(this.fx);
    this.dust = null;
  }
  async load(id) {
    if (this.id === id) return; const P = PLACES[id], k = this.cache[id] = this.cache[id] || (async () => { const u = base + 'img/' + id; const [map, d, env, lm, mx] = await Promise.all([bitmapTex(u + '.webp?v=' + VER, this.r, false), fetch(u + '.depth?v=' + VER).then(r => r.arrayBuffer()), loadHDR(u + '.hdr?v=' + VER), bitmapTex(u + '-table.webp?v=' + VER, this.r, true), fetch(u + '.txt?v=' + VER).then(r => r.text())]); return { map, geo: backdropGeo(new Uint16Array(d)), env, lm, mx: +mx, pm: this.pmrem.fromEquirectangular(env).texture } })();
    const a = await k; for (const o of Object.keys(this.cache)) if (o !== id) { this.cache[o].then(x => { x.map.dispose(); x.geo.dispose(); x.env.dispose(); x.lm.dispose(); x.pm.dispose() }).catch(() => { }); delete this.cache[o] }
    this.id = id; this.place = P; this.back.geometry = a.geo; this.back.material.map = a.map; this.back.material.needsUpdate = true; this.scene.environment = a.pm; this.scene.environmentIntensity = P.env; this.r.toneMappingExposure = Math.pow(2, P.exp);
    const u = this.tm.uniforms; u.col.value.set(P.table); u.lm.value = a.lm; u.lmMax.value = a.mx; u.env.value = a.env; this.key.color.set(P.key[0]); this.key.intensity = P.key[1]; this.keyP = P.key[2]; this.fill.color.set(P.fill[0]); this.fill.intensity = P.fill[1]; this.effects(id);
  }
  preload(id) { /* warm the browser cache for the next place */ for (const e of ['.webp', '.depth', '.hdr', '-table.webp']) fetch(base + 'img/' + id + e + '?v=' + VER).catch(() => { }) }
  effects(id) {
    this.fx.clear(); this.tick = null; const add = (o) => (this.fx.add(o), o);
    const dotT = this.dotT = this.dotT || (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })();
    const motes = (n, box, col, size, op, vel) => { const p = new Float32Array(n * 3), s = []; for (let i = 0; i < n; i++) { p[i * 3] = box[0] + Math.random() * (box[3] - box[0]); p[i * 3 + 1] = box[1] + Math.random() * (box[4] - box[1]); p[i * 3 + 2] = box[2] + Math.random() * (box[5] - box[2]); s.push(Math.random() * 6) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: dotT, color: col, size, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.frustumCulled = false; add(m); return (dt, t) => { for (let i = 0; i < n; i++) { p[i * 3] += (vel[0] + Math.sin(t * .5 + s[i]) * .05) * dt; p[i * 3 + 1] += (vel[1] + Math.sin(t * .37 + s[i] * 2) * .04) * dt; p[i * 3 + 2] += (vel[2] + Math.cos(t * .43 + s[i]) * .05) * dt; for (let a = 0; a < 3; a++) { const lo = box[a], hi = box[a + 3]; if (p[i * 3 + a] < lo) p[i * 3 + a] = hi; else if (p[i * 3 + a] > hi) p[i * 3 + a] = lo } } g.attributes.position.needsUpdate = true } };
    const T = [];
    if (id === 'club') {
      T.push(motes(90, [-4.2, .2, -5, 1.2, 2.8, 1.5], '#ffdca8', .022, .5, [.02, -.01, .02]));
      // sun shafts from the shutters
      const sh = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float t; void main(){ float a = pow(1.-u.y, 1.3) * smoothstep(0.,.25,u.x) * smoothstep(1.,.75,u.x) * smoothstep(0.,.08,u.y); a *= .72 + .28*sin(u.x*38.+sin(u.x*9.)*2.); a *= .9+.1*sin(t*.7+u.x*4.); gl_FragColor = vec4(vec3(1.,.80,.52)*a*.115, 1.); }' });
      for (const z of [-4.7, -2.2, .3]) for (let k = 0; k < 2; k++) { const g = new THREE.BufferGeometry(), o = (k - .5) * .5, z0 = z - .5 + o * .2, z1 = z + .5 + o * .2, dx = 3.7, dy = -2.67, dz = -1.8, y = 2.95 - k * .55; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-4.6, y, z0, -4.6, y, z1, -4.6 + dx, y + dy, z0 + dz, -4.6 + dx, y + dy, z1 + dz]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2)); g.setIndex([0, 1, 2, 2, 1, 3]); const m = new THREE.Mesh(g, sh); m.renderOrder = 4; add(m) }
      T.push((dt, t) => { sh.uniforms.t.value = t });
    }
    if (id === 'roof') T.push(motes(26, [-5, .4, -6.5, 5, 2.4, -1.2], '#d8ff7a', .05, .8, [.05, .02, .03]), motes(40, [-20, -4, -40, 20, 14, -20], '#ffb060', .35, .22, [.3, .1, 0]));
    if (id === 'hill') {
      T.push(motes(60, [-4, .2, -6, 4, 3, 2], '#ffe0b8', .02, .5, [.10, .01, .05]));
      const steam = []; for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotT, color: '#ffeeda', transparent: true, opacity: 0, depthWrite: false })); s.userData.p = i / 9; steam.push(add(s)) }
      T.push((dt, t) => { for (const s of steam) { s.userData.p = (s.userData.p + dt * .09) % 1; const p = s.userData.p; s.position.set(-5.3 + p * 1.7 + Math.sin(p * 7 + s.id) * .2, -.3 + p * 1.6, -7.2 + p * .8); s.scale.setScalar(.5 + p * 2.4); s.material.opacity = Math.sin(p * Math.PI) * .20 } });
    }
    if (id === 'arena') {
      const n = 26, fl = []; for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotT, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.scale.setScalar(.5); fl.push(add(s)); s.userData.w = Math.random() * 5 }
      T.push((dt, t) => { for (const s of fl) { s.userData.w -= dt * (1 + this.hype * 6); if (s.userData.w < 0) { s.userData.w = 1 + Math.random() * 7; s.material.opacity = 1; const side = Math.random(), h = Math.random(); if (side < .5) s.position.set((Math.random() - .5) * 14, 1.8 + h * 4, -10.4 - h * 8); else s.position.set((side < .75 ? -1 : 1) * (8.4 + h * 7), 1.8 + h * 4, -8 + Math.random() * 7) } s.material.opacity *= Math.exp(-dt * 11) } });
      T.push(motes(70, [-4, .5, -6, 4, 5, 1], '#cfe4ff', .02, .35, [.02, -.02, 0]));
    }
    this.hype = 0; this.tick = (dt, t) => T.forEach(f => f(dt, t));
  }
  netHit(x) { this.wob = 1; this.wobX = x }
  bounce(x, z, col = '#ffffff') { this.flash = 1; this.tm.uniforms.flashP.value.set(x, z); this.tm.uniforms.flashC.value.set(col) }
  update(dt, S) {
    this.t += dt; const u = this.tm.uniforms; this.flash = Math.max(0, this.flash - dt * 2.6); u.flash.value = this.flash; this.hype = Math.max(0, this.hype - dt * .5);
    if (S) { u.ball.value.set(S.ball.x, S.ball.y, S.ball.z, S.ballOn ? 1 : 0); u.pad.value.set(S.pad.x, S.pad.y, S.pad.z, 1); u.opp.value.set(S.oppX, 0, 0, 1); const k = this.keyP; if (k) { this.key.target.position.set(S.oppX, 1.0, -1.9); this.key.position.set(S.oppX + k[0], 1.0 + k[1], -1.9 + k[2]) } }
    if (this.wob > .001) { this.wob *= Math.exp(-dt * 4.5); const a = this.netG.attributes.position.array, o = this.net0, w = this.wob * .05 * Math.cos(this.t * 26); for (let i = 0; i < a.length; i += 3) { const d = o[i] - this.wobX; a[i + 2] = w * Math.exp(-d * d * 9) * (.5 - Math.abs(o[i + 1] / NET - .1)) * 1.6 } this.netG.attributes.position.needsUpdate = true; this.tape.position.z = w * .15 }
    if (this.tick) this.tick(dt, this.t);
  }
}
