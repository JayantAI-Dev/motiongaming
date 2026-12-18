// Renderer, soft shadows, reflections, bloom, colour grade, and small helpers for canvas-made textures.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const qs = new URLSearchParams(location.search);
export const isTouch = matchMedia('(pointer:coarse)').matches;
export const Q = qs.has('q') ? Math.max(0, Math.min(2, +qs.get('q'))) : (isTouch ? 1 : 2);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// a canvas texture made by a drawing function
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
  dot = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64) }, { srgb: false });
  return dot;
}
let blob = null;
// a soft dark patch for contact shadows under cars and props
export function shadowBlob() {
  if (blob) return blob;
  blob = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(0.55, 'rgba(0,0,0,.32)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64) }, { srgb: false });
  return blob;
}

// colour grade, vignette and a touch of speed blur at the edges
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uVig: { value: 0.32 }, uSpeed: { value: 0 }, uWarm: { value: 0 }, uSat: { value: 1.16 }, uCon: { value: 1.06 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig, uSpeed, uWarm, uSat, uCon; varying vec2 vUv;
void main(){
  vec2 d = vUv - 0.5; float r = length(d);
  vec4 c = texture2D(tDiffuse, vUv);
  if (uSpeed > 0.01) { vec4 acc = c; float w = 1.0; for (int i = 1; i <= 5; i++) { float k = float(i) * 0.005 * uSpeed * smoothstep(0.18, 0.7, r); acc += texture2D(tDiffuse, vUv - d * k); w += 1.0; } c = acc / w; }
  c.rgb *= 1.0 - uVig * smoothstep(0.35, 0.85, r);
  c.rgb = mix(c.rgb, c.rgb * vec3(1.04, 1.0, 0.95), uWarm);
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
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = Q > 0 || qs.has('shadows'); renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1400);
  // soft studio reflections for car paint, chrome and glossy floors
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  let composer = null, bloom = null, grade = null;
  if (Q > 0 && !qs.has('nobloom')) {
    const rt = new THREE.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, { type: THREE.HalfFloatType, samples: Q === 2 ? 4 : 0 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.25, 0.5, 0.92);
    composer.addPass(bloom);
    grade = new ShaderPass(GradeShader); composer.addPass(grade);
    composer.addPass(new OutputPass());
  }
  const resize = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.userData.baseFov = camera.aspect < 0.8 ? 80 : 62;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    if (composer) { composer.setSize(innerWidth, innerHeight); bloom.resolution.set(innerWidth / 2, innerHeight / 2) }
  };
  addEventListener('resize', resize); resize();
  return {
    renderer, scene, camera, bloom, grade, resize,
    render() { composer ? composer.render() : renderer.render(scene, camera) },
    setPR(v) { pr = v; renderer.setPixelRatio(pr); if (composer) composer.setPixelRatio(pr); resize() },
    get pr() { return pr },
  };
}

