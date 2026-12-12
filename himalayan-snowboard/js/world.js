// The mountain: the run's shape (height function shared by physics and meshes), snow terrain in chunks
// that follow the course, sunrise sky, a ring of far Himalayan peaks, a sea of clouds below, and the
// shared snow material (fine ripples + sun-side sparkle).
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };

// ---------- noise
function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5 } return s }
function ridged(x, y, o = 5) { let s = 0, a = 0.55, f = 1; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(vnoise(x * f, y * f) * 2 - 1); s += a * n * n; f *= 2.1; a *= 0.48 } return s }
export function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 } }

// ---------- the run. Distance down the run is s; the world's -z axis points down the run.
export const G = 0.3; // overall steepness (about 17 degrees)
let SEED = 0;
export function setSeed(v) { SEED = v }
export function cx(s) { return 34 * Math.sin(s / 190 + SEED) + 15 * Math.sin(s / 73 + SEED * 2.1) + 5 * Math.sin(s / 31 + SEED * 3.7) }
export function halfW(s) { return 30 + 7 * Math.sin(s / 260 + SEED * 1.3) }
export function H(x, s) {
  const u = x - cx(s), W = halfW(s), a = Math.abs(u);
  let y = -G * s + 2.4 * Math.sin(s / 41 + SEED) + 1.1 * Math.sin(s / 19.7 + SEED * 1.9);
  const m = Math.min(a, W); y += 0.0055 * m * m;
  if (a > W) { const o = a - W; y += o * (0.22 + 0.95 * sstep(0, 46, o)) + (fbm(x / 70, s / 70, 3) - 0.35) * 46 * sstep(10, 90, o) }
  y += (vnoise(x / 7, s / 7) - 0.5) * 0.55 + (vnoise(x / 23, s / 23) - 0.5) * 1.4;
  return y;
}
// kickers add to the ground: a curved face up to a lip, then a sharp drop (which throws you into the air)
export const ramps = [];
export function rampAdd(x, s) {
  let add = 0;
  for (const r of ramps) {
    const ds = s - r.s0; if (ds < 0 || ds > r.L + 1.6) continue;
    const f = sstep(r.w + 1.2, r.w - 0.6, Math.abs(x - r.x0)); if (f <= 0) continue;
    const t = ds / r.L, h = t <= 1 ? r.h * Math.pow(t, 1.6) : r.h * (1 - (ds - r.L) / 1.6);
    add = Math.max(add, h * f);
  }
  return add;
}
export const ground = (x, s) => H(x, s) + rampAdd(x, s);

// ---------- textures
function snowNormalTex() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const img = g.createImageData(N, N), h = new Float32Array(N * N);
  // tileable value noise: lattice wraps every p cells
  const pn = (x, y, p) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const w = i => ((i % p) + p) % p, a = hash2(w(xi), w(yi)), b = hash2(w(xi + 1), w(yi)), c = hash2(w(xi), w(yi + 1)), d = hash2(w(xi + 1), w(yi + 1));
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    // wind ripples plus fine grain
    const fx = x / N, fy = y / N;
    let v = 0, a = 0.5, f = 8;
    for (let o = 0; o < 5; o++) { v += a * pn(fx * f, fy * f, f); a *= 0.5; f *= 2 }
    v += 0.16 * Math.sin((fy * 6 + 0.06 * Math.sin(fx * Math.PI * 4) + 0.5 * pn(fx * 4, fy * 4, 4)) * Math.PI * 2);
    h[y * N + x] = v;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const L = h[y * N + (x + N - 1) % N], R = h[y * N + (x + 1) % N], U = h[((y + N - 1) % N) * N + x], D = h[((y + 1) % N) * N + x];
    let nx = (L - R) * 3, ny = (U - D) * 3, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * N + x) * 4; img.data[i] = (nx * 0.5 + 0.5) * 255; img.data[i + 1] = (ny * 0.5 + 0.5) * 255; img.data[i + 2] = (nz * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
export function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

// The shared snow look: soft white, blue in shade (from the sky light), fine ripples, and glints that
// twinkle as you move, only on the sunny side.
export const SUN = { dir: new THREE.Vector3(-0.92, 0.3, -0.35).normalize() };
export const snowU = { uSun: { value: SUN.dir }, uSpark: { value: 1 } };
export function snowMaterial(opts = {}) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ color: 0xffffff, roughness: 0.8, metalness: 0, vertexColors: true, normalMap: snowNormal(), normalScale: new THREE.Vector2(0.22, 0.22) }, opts));
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, snowU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW; uniform vec3 uSun; uniform float uSpark;
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 V = normalize(cameraPosition - vW);
  vec3 c = floor(vW * 6.0);
  float h = h31(c);
  float tw = fract(h * 91.7 + dot(V, vec3(17.3, 9.1, 13.7)) * 1.6);
  float d = length(cameraPosition - vW);
  float sunny = clamp(dot(normal, (viewMatrix * vec4(uSun, 0.0)).xyz) * 2.0, 0.0, 1.0);
  float sp = smoothstep(0.993, 1.0, tw) * (1.0 - smoothstep(10.0, 30.0, d)) * sunny * uSpark;
  totalEmissiveRadiance += vec3(1.0, 0.95, 0.88) * sp * 2.4;
}`);
  };
  return m;
}
let _sn = null; function snowNormal() { return _sn || (_sn = snowNormalTex()) }

// ---------- terrain chunks: grids laid along the run, so the grid follows its bends
export const CH = 80, CROSS = 96, ALONG = 40, HALF = 175;
const U = new Float32Array(CROSS + 1);
for (let i = 0; i <= CROSS; i++) { const t = i / CROSS * 2 - 1; U[i] = Math.sign(t) * HALF * Math.pow(Math.abs(t), 1.55) }
export function makeTerrain(scene, nChunks) {
  const mat = snowMaterial();
  const chunks = [];
  const rock = new THREE.Color(0x6a6e7c), rockLit = new THREE.Color(0x8a8688), snow = new THREE.Color(0xffffff), groom = new THREE.Color(0xf4f7ff);
  function build(k) {
    const n = (CROSS + 1) * (ALONG + 1);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    const tmp = new THREE.Color();
    let p = 0;
    for (let j = 0; j <= ALONG; j++) {
      const s = k * CH + j / ALONG * CH, c = cx(s);
      for (let i = 0; i <= CROSS; i++, p++) {
        const x = c + U[i], y = H(x, s);
        pos[p * 3] = x; pos[p * 3 + 1] = y; pos[p * 3 + 2] = -s;
        const e = 0.6, dx = (H(x + e, s) - H(x - e, s)) / (2 * e), ds = (H(x, s + e) - H(x, s - e)) / (2 * e);
        // normal of y = H(x, s) with z = -s
        let nx = -dx, ny = 1, nz = ds; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        nor[p * 3] = nx; nor[p * 3 + 1] = ny; nor[p * 3 + 2] = nz;
        uv[p * 2] = x / 9; uv[p * 2 + 1] = s / 9;
        // rock shows through where it is steep, mostly high on the walls
        const a = Math.abs(U[i]), W = halfW(s);
        // rock only breaks through in patches on the steepest, highest parts of the walls
        const steep = sstep(0.66, 0.5, ny) * sstep(W + 25, W + 55, a) * sstep(0.5, 0.62, vnoise(x / 9, s / 9) * 0.6 + vnoise(x / 31, s / 31) * 0.4);
        tmp.copy(a < W ? groom : snow).lerp(nx * SUN.dir.x + nz * SUN.dir.z > 0 ? rockLit : rock, clamp(steep, 0, 0.9));
        col[p * 3] = tmp.r; col[p * 3 + 1] = tmp.g; col[p * 3 + 2] = tmp.b;
      }
    }
    const idx = [];
    for (let j = 0; j < ALONG; j++) for (let i = 0; i < CROSS; i++) {
      const a = j * (CROSS + 1) + i, b = a + 1, c2 = a + CROSS + 1, d = c2 + 1;
      idx.push(a, b, c2, b, d, c2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeBoundingSphere();
    return g;
  }
  for (let i = 0; i < nChunks; i++) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.receiveShadow = true; mesh.frustumCulled = true;
    mesh.userData.k = -999; scene.add(mesh); chunks.push(mesh);
  }
  return {
    mat,
    // make sure chunks cover [s - 1 chunk, s + n-1 chunks]; returns the chunk indexes that were (re)built
    update(s) {
      const k0 = Math.floor(s / CH) - 1, built = [];
      const want = new Set(); for (let i = 0; i < nChunks; i++) want.add(k0 + i);
      const free = chunks.filter(c => !want.has(c.userData.k));
      const have = new Set(chunks.map(c => c.userData.k));
      for (const k of want) if (!have.has(k)) {
        const m = free.pop(); if (!m) break;
        m.geometry.dispose(); m.geometry = build(k); m.userData.k = k; built.push(k);
      }
      return built;
    },
    reset() { chunks.forEach(c => c.userData.k = -999) },
  };
}

// ---------- sky dome with a low sunrise sun
export const skyU = {
  uSun: { value: SUN.dir }, uZen: { value: new THREE.Color(0x2a4f8f) }, uHor: { value: new THREE.Color(0xf7c3a7) },
  uGlow: { value: new THREE.Color(0xffb27a) }, uLow: { value: new THREE.Color(0xc8b4c8) },
};
export function makeSky() {
  const m = new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vD; uniform vec3 uSun, uZen, uHor, uGlow, uLow;
void main(){
  vec3 d = normalize(vD); float y = d.y;
  vec3 c = mix(uHor, uZen, pow(clamp(y, 0.0, 1.0), 0.55));
  c = mix(c, uLow, smoothstep(0.0, -0.25, y));
  float sd = max(dot(d, uSun), 0.0);
  c += uGlow * (pow(sd, 6.0) * 0.45 + pow(sd, 60.0) * 0.6) * (1.0 - 0.5 * clamp(y, 0.0, 1.0));
  c += vec3(1.0, 0.93, 0.8) * smoothstep(0.9993, 0.9997, sd) * 2.2;
  // a few thin high clouds catching the light
  float band = smoothstep(0.08, 0.14, y) * smoothstep(0.42, 0.2, y);
  float st = sin(d.x * 9.0 + d.z * 3.0) * sin(d.z * 7.0 - d.x * 2.0 + y * 20.0);
  c = mix(c, uGlow * 1.05 + 0.1, band * smoothstep(0.55, 0.95, st) * 0.22);
  gl_FragColor = vec4(c, 1.0);
}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), m); mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}

// ---------- the far ranges: a ring of ridged peaks that travels with you
export function makePeaks() {
  const SEG = 640, ROWS = 64, R0 = 1500, R1 = 3900;
  const pos = [], col = [], idx = [];
  const rock = new THREE.Color(0x3b3e4c), snow = new THREE.Color(0xfbf9fb), blue = new THREE.Color(0x7d8db0);
  for (let r = 0; r <= ROWS; r++) {
    const rr = R0 + (R1 - R0) * Math.pow(r / ROWS, 1.2);
    for (let i = 0; i <= SEG; i++) {
      const a = i / SEG * Math.PI * 2, x = Math.sin(a) * rr, z = -Math.cos(a) * rr;
      const fwd = 0.6 + 0.4 * Math.cos(a); // the big ones mostly ahead
      const env = sstep(R0, R0 + 900, rr) * (0.75 + 0.25 * sstep(R1, R1 - 600, rr));
      let h = ridged(x / 1150 + 7.3, z / 1150 - 3.1, 5) * 1750 * fwd * env + fbm(x / 400, z / 400, 3) * 90 - 450;
      if (r === ROWS) h = -500;
      pos.push(x, h, z);
    }
  }
  for (let r = 0; r < ROWS; r++) for (let i = 0; i < SEG; i++) {
    const a = r * (SEG + 1) + i, b = a + 1, c = a + SEG + 1, d = c + 1; idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // snow and rock are picked per pixel from the facet's slope: crisp snowfields, dark cliffs
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false, flatShading: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.uHor = skyU.uHor;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vP; uniform vec3 uHor;
float ph(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 fn = normalize(cross(dFdx(vP), dFdy(vP)));
  if (fn.y < 0.0) fn = -fn;
  float n = ph(floor(vP.xz / 70.0)) * 0.14;
  float sn = smoothstep(0.3, 0.38, fn.y + n) * smoothstep(-420.0, -300.0, vP.y);
  diffuseColor.rgb = mix(vec3(0.3, 0.29, 0.33), vec3(0.98, 0.97, 0.99), sn);
}`)
      .replace('#include <dithering_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uHor * 0.92, 0.12 + 0.6 * smoothstep(300.0, -380.0, vP.y));\n#include <dithering_fragment>');
  };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
  return mesh;
}

// ---------- a sea of clouds filling the valleys below (three soft layers)
export const cloudU = { uT: { value: 0 }, uSunC: { value: new THREE.Color(0xffc8a8) }, uShade: { value: new THREE.Color(0x8a90b8) }, uHor: skyU.uHor, uOff: { value: new THREE.Vector2() } };
export function makeClouds() {
  const grp = new THREE.Group();
  const geo = new THREE.PlaneGeometry(9000, 9000, 1, 1); geo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const m = new THREE.ShaderMaterial({
      uniforms: Object.assign({ uK: { value: i } }, cloudU), transparent: true, depthWrite: false, fog: false,
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vW; uniform float uT, uK; uniform vec3 uSunC, uShade, uHor; uniform vec2 uOff;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * n(p); p = p * 2.07 + 13.1; a *= 0.5; } return s; }
void main(){
  vec2 p = (vW.xz + uOff) / 420.0 + vec2(uT * 0.004, uT * 0.0015) + uK * 3.7;
  float c = fbm(p) + 0.35 * fbm(p * 3.1 - uT * 0.003);
  float cov = smoothstep(0.55 - uK * 0.05, 0.95, c);
  float d = length(vW.xz - cameraPosition.xz);
  float lit = smoothstep(0.6, 1.1, c + 0.15 * fbm(p * 6.0));
  vec3 col = mix(uShade, uSunC, lit);
  col = mix(col, uHor, smoothstep(900.0, 4200.0, d) * 0.85);
  float a = cov * (0.55 + uK * 0.15) * smoothstep(4400.0, 2600.0, d);
  gl_FragColor = vec4(col, a);
}`,
    });
    const mesh = new THREE.Mesh(geo, m); mesh.position.y = -i * 14; mesh.renderOrder = 2 + i; mesh.frustumCulled = false; grp.add(mesh);
  }
  return grp;
}
