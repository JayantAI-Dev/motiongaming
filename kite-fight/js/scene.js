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
  dawn: { top: '#5d7fb8', mid: '#c9a2c4', hor: '#ffc59a', sun: '#ffd2a0', sunDir: [0.35, 0.13, -1], sunSize: 1500, sunLight: '#ffd7b0', sunI: 2.4, hemiSky: '#c7d4ff', hemiGround: '#a07a66', hemiI: 0.9, fog: '#f2c3a6', fogD: 0.0034, cloud: '#ffe2cf', cloudShade: '#b48aa6', clouds: 0.5, exposure: 1.0, stars: 0, windows: 0.05 },
  noon: { top: '#2f78d0', mid: '#69a8e6', hor: '#d6ecf8', sun: '#fff6e0', sunDir: [-0.25, 0.85, -0.55], sunSize: 1600, sunLight: '#fff4e2', sunI: 3.0, hemiSky: '#cfe6ff', hemiGround: '#b89a78', hemiI: 1.05, fog: '#cfe2ee', fogD: 0.0036, cloud: '#ffffff', cloudShade: '#a8bccf', clouds: 0.62, exposure: 1.0, stars: 0, windows: 0 },
  dusk: { top: '#36407e', mid: '#c0618a', hor: '#ff9a52', sun: '#ffb469', sunDir: [-0.42, 0.07, -1], sunSize: 900, sunLight: '#ffa865', sunI: 2.6, hemiSky: '#a99ad8', hemiGround: '#7a4a3c', hemiI: 0.85, fog: '#f39a6e', fogD: 0.005, cloud: '#ffc08a', cloudShade: '#7c4d79', clouds: 0.55, exposure: 1.0, stars: 0.15, windows: 0.35 },
  night: { top: '#050a1f', mid: '#0f1a3d', hor: '#2a2f5a', sun: '#dfe6ff', sunDir: [0.42, 0.42, -1], sunSize: 2600, sunLight: '#9fb2ff', sunI: 0.75, hemiSky: '#3a4a8a', hemiGround: '#3a2620', hemiI: 0.55, fog: '#1b2246', fogD: 0.0058, cloud: '#56608e', cloudShade: '#141a38', clouds: 0.35, exposure: 1.05, stars: 1, windows: 1, moon: true },
};

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uVig: { value: 0.3 }, uSat: { value: 1.12 }, uCon: { value: 1.05 }, uWarm: { value: 0 } },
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
  const renderer = new THREE.WebGLRenderer({ antialias: Q === 0, powerPreference: 'high-performance', preserveDrawingBuffer: qs.has('shot') });
  let pr = Math.min(devicePixelRatio, [1, 1.5, 2][Q]);
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = Q > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.1, 900);
  let composer = null, bloom = null, grade = null;
  if (Q > 0 && !qs.has('nobloom')) {
    const rt = new THREE.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, { type: THREE.HalfFloatType, samples: Q === 2 ? 4 : 0 });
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
    camera.userData.baseFov = camera.aspect < 0.8 ? 78 : camera.aspect < 1.2 ? 66 : 56;
    camera.fov = camera.userData.baseFov;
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
  c += uSun * (disc * (uMoon > 0.5 ? 1.6 : 7.0) + pow(s, 14.0) * 0.32 + pow(s, 3.0) * 0.14 * (1.0 - uMoon * 0.7));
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
