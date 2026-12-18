// Renderer, bloom and colour grade, the sky dome (gradient, sun or moon, drifting clouds, stars)
// and the four times of day.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const qs = new URLSearchParams(location.search);
export const isTouch = matchMedia('(pointer:coarse)').matches;
export const Q = qs.has('q') ? Math.max(0, Math.min(2, +qs.get('q'))) : (isTouch ? 1 : 2);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

export function canvasTex(w, h, draw, { repeat = null, srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]) }
  t.anisotropy = aniso; return t;
}
let dot = null;
export function softDot() {
  if (dot) return dot;
  dot = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.22, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64) }, { srgb: false });
  return dot;
}

// The times of day. sun: direction toward the sun (the player looks toward -z, so the sun sits in
// front and the paper kites glow with it behind them).
export const SKIES = {
  // Johari Bazaar night market: deep indigo, a big moon
  morning: { top: '#040820', mid: '#0e1a46', hor: '#3a2a62', sun: '#e8eeff', sunDir: [0.5, 0.42, -1], sunSize: 2400, sunLight: '#9fb0ff', sunI: 0.9, hemiSky: '#3a4a9a', hemiGround: '#3a2030', hemiI: 0.5, fog: '#1a1838', fogD: 0.022, cloud: '#3a4278', cloudShade: '#0c1028', clouds: 0.3, exposure: 0.95, stars: 1, moon: true, bloom: 0.75, thr: 0.62, warm: 0.1 },
  // Galta Ji: blue night, diyas on the steps
  noon: { top: '#020a1e', mid: '#0a2240', hor: '#1e3a5a', sun: '#e8f2ff', sunDir: [-0.4, 0.5, -1], sunSize: 2600, sunLight: '#8fb8ff', sunI: 0.8, hemiSky: '#2a5a8a', hemiGround: '#2a2018', hemiI: 0.5, fog: '#0e2034', fogD: 0.02, cloud: '#2a4a6a', cloudShade: '#081420', clouds: 0.25, exposure: 0.95, stars: 1, moon: true, bloom: 0.75, thr: 0.62, warm: 0.05 },
  // Nahargarh: last violet light, the city sparkling below
  sunset: { top: '#070420', mid: '#1c0e40', hor: '#4a1a50', sun: '#ffe6d0', sunDir: [-0.3, 0.38, -1], sunSize: 2400, moon: true, sunLight: '#c08aff', sunI: 0.8, hemiSky: '#5a3a9a', hemiGround: '#3a1a24', hemiI: 0.4, fog: '#1e0e34', fogD: 0.006, cloud: '#5a2a6a', cloudShade: '#1a0a2a', clouds: 0.4, exposure: 0.95, stars: 0.8, bloom: 0.75, thr: 0.62, warm: 0.15 },
  // the Teej mela
  night: { top: '#060a22', mid: '#151c48', hor: '#3a2a5e', sun: '#e6ecff', sunDir: [0.45, 0.45, -1], sunSize: 2600, sunLight: '#a7b6ff', sunI: 0.8, hemiSky: '#4a4f9a', hemiGround: '#4a2a22', hemiI: 0.45, fog: '#1c1a40', fogD: 0.016, cloud: '#56608e', cloudShade: '#141a38', clouds: 0.3, exposure: 0.95, stars: 1, moon: true, bloom: 0.75, thr: 0.62, warm: 0.1 },
};

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uVig: { value: 0.55 }, uSat: { value: 1.3 }, uCon: { value: 1.12 }, uWarm: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig, uSat, uCon, uWarm; varying vec2 vUv;
void main(){
  vec2 d = vUv - 0.5; float r = length(d);
  vec4 c = texture2D(tDiffuse, vUv);
  c.rgb *= 1.0 - uVig * smoothstep(0.4, 0.9, r);
  c.rgb = mix(c.rgb, c.rgb * vec3(1.05, 1.0, 0.93), uWarm);
  float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
  c.rgb = max(mix(vec3(l), c.rgb, uSat), 0.0);
  c.rgb = max((c.rgb - 0.18) * uCon + 0.18, 0.0);
  gl_FragColor = c;
}`,
};

export function makeRenderer(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: Q === 0, stencil: true, powerPreference: 'high-performance', preserveDrawingBuffer: qs.has('shot') });
  let pr = Math.min(devicePixelRatio, [1, 1.5, 2][Q]);
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = Q > 0; renderer.localClippingEnabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 900);
  let composer = null, bloom = null, grade = null;
  if (Q > 0 && !qs.has('nobloom')) {
    const rt = new THREE.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, { type: THREE.HalfFloatType, samples: Q === 2 ? 4 : 0, stencilBuffer: true });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.55, 0.86);
    composer.addPass(bloom);
    grade = new ShaderPass(GradeShader); composer.addPass(grade);
    composer.addPass(new OutputPass());
  }
  const listeners = [];
  const resize = () => {
    camera.aspect = innerWidth / innerHeight;
        camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    if (composer) { composer.setSize(innerWidth, innerHeight); bloom.resolution.set(innerWidth, innerHeight) }
    listeners.forEach(f => f(innerWidth, innerHeight));
  };
  addEventListener('resize', resize); resize();
  return {
    renderer, scene, camera, bloom, grade, resize,
    onResize(f) { listeners.push(f); f(innerWidth, innerHeight) },
    render() { composer ? composer.render() : renderer.render(scene, camera) },
    get pr() { return pr },
  };
}

// Sky dome with a three-colour gradient, sun or moon, soft drifting clouds and stars.
export function makeSky() {
  const U = {
    uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
    uSun: { value: new THREE.Color() }, uDir: { value: new THREE.Vector3(0, 1, 0) }, uSize: { value: 800 },
    uCloud: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uCov: { value: 0.5 },
    uStars: { value: 0 }, uMoon: { value: 0 }, uTime: { value: 0 },
  };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 24), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uTop, uMid, uHor, uSun, uDir, uCloud, uShade; uniform float uSize, uCov, uStars, uMoon, uTime; varying vec3 vD;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a*n2(p); p = p*2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vD); float y = d.y;
  float yy = max(y, 0.0);
  vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.22, yy));
  c = mix(c, uTop, smoothstep(0.18, 0.75, yy));
  float s = max(dot(d, normalize(uDir)), 0.0);
  // sun disc, glow and wide haze
  float disc = smoothstep(1.0 - 1.3/uSize, 1.0 - 0.9/uSize, s);
  c += uSun * (disc * (uMoon > 0.5 ? 1.6 : 7.0) + (pow(s, 14.0) * 0.32 + pow(s, 3.0) * 0.14) * (1.0 - uMoon * 0.75));
  // moon craters
  if (uMoon > 0.5 && disc > 0.0) { c -= vec3(0.25, 0.22, 0.18) * fbm(d.xy * 400.0) * disc; }
  // stars
  if (uStars > 0.0) {
    vec2 sp = d.xz / (d.y + 0.25) * 160.0; vec2 cell = floor(sp); float r = h21(cell);
    vec2 off = vec2(h21(cell + 7.1), h21(cell + 3.7)) * 0.6 + 0.2;
    float st = step(0.975, r) * smoothstep(0.09, 0.0, length(fract(sp) - off)) * (0.5 + 0.5 * sin(uTime * 2.0 + r * 50.0)) * (0.4 + 1.6 * fract(r * 91.0));
    c += vec3(0.85, 0.9, 1.0) * st * uStars * smoothstep(0.05, 0.3, y);
  }
  // clouds: flat layer, projected
  if (y > 0.0) {
    vec2 cp = d.xz / (y + 0.08) * 1.3 + vec2(uTime * 0.012, uTime * 0.004);
    float n = fbm(cp * 1.1);
    float cov = smoothstep(1.0 - uCov, 1.0 - uCov + 0.32, n);
    float shade = fbm(cp * 1.1 + vec2(0.06, 0.04));
    vec3 cc = mix(uCloud, uShade, smoothstep(0.35, 0.75, shade) * 0.8);
    cc += uSun * pow(s, 6.0) * 0.6 * (1.0 - cov * 0.5);
    float fade = smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.55, 0.95, y) * 0.6);
    c = mix(c, cc, cov * fade * 0.9);
  }
  c = mix(c, uHor * 0.92, smoothstep(0.0, -0.08, y));
  gl_FragColor = vec4(c, 1.0); }`,
  }));
  mesh.renderOrder = -10; mesh.frustumCulled = false;
  return {
    mesh, U,
    set(k) {
      const S = SKIES[k];
      U.uTop.value.set(S.top); U.uMid.value.set(S.mid); U.uHor.value.set(S.hor); U.uSun.value.set(S.sun);
      U.uDir.value.set(...S.sunDir).normalize(); U.uSize.value = S.sunSize; U.uCloud.value.set(S.cloud); U.uShade.value.set(S.cloudShade);
      U.uCov.value = S.clouds; U.uStars.value = S.stars; U.uMoon.value = S.moon ? 1 : 0;
    },
  };
}
