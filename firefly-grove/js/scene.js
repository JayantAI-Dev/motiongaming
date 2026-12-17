// Renderer, bloom, the night sky with its stars, and the broken moon of twelve pieces.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { rng } from './noise.js?v=1';

export const qs = new URLSearchParams(location.search);
export const isTouch = matchMedia('(pointer:coarse)').matches;
export const Q = qs.has('q') ? Math.max(0, Math.min(2, +qs.get('q'))) : (isTouch ? 1 : 2);

// a soft round dot, used by every glow sprite
let dotTex = null;
export function softDot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,.85)'); gr.addColorStop(0.45, 'rgba(255,255,255,.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c); return dotTex;
}

export function makeRenderer(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: Q === 0, powerPreference: 'high-performance', preserveDrawingBuffer: qs.has('shot') });
  let pr = Math.min(devicePixelRatio, [1, 1.5, 2][Q]);
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 900);
  let composer = null, bloom = null;
  if (Q > 0 && !qs.has('nobloom')) {
    const rt = new THREE.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, { type: THREE.HalfFloatType, samples: Q === 2 ? 4 : 0 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.95, 0.62, 0.55);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }
  const resize = () => {
    camera.aspect = innerWidth / innerHeight;
    // keep the view wide enough on a phone held upright
    camera.fov = camera.aspect < 0.8 ? 78 : 62;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    if (composer) { composer.setSize(innerWidth, innerHeight); bloom.resolution.set(innerWidth, innerHeight) }
  };
  addEventListener('resize', resize); resize();
  return {
    renderer, scene, camera, bloom, resize,
    render() { composer ? composer.render() : renderer.render(scene, camera) },
    setPR(v) { pr = v; renderer.setPixelRatio(pr); if (composer) composer.setPixelRatio(pr); resize() },
    get pr() { return pr },
  };
}

// ---------------- sky: a deep gradient dome, a faint band of stars, and the twinkling stars
export function makeSky() {
  const g = new THREE.Group();
  const U = { uTime: { value: 0 }, uWake: { value: 0 }, uMoon: { value: new THREE.Vector3(0, 0.4, -1).normalize() } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform float uTime, uWake; uniform vec3 uMoon; varying vec3 vD;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec3 d = normalize(vD); float y = d.y;
  vec3 zen = mix(vec3(0.010,0.018,0.050), vec3(0.020,0.040,0.095), uWake);
  vec3 hor = mix(vec3(0.018,0.055,0.080), vec3(0.045,0.140,0.170), uWake);
  vec3 c = mix(hor, zen, smoothstep(-0.02, 0.55, y));
  // a soft band of distant stars and dust across the sky
  float band = exp(-pow((d.x * 0.6 + d.y * 0.8 - 0.35) * 3.2, 2.0));
  float dust = n2(d.xz * 9.0 + d.y * 4.0) * 0.6 + n2(d.xz * 23.0) * 0.4;
  c += vec3(0.05, 0.08, 0.13) * band * dust * smoothstep(0.0, 0.3, y);
  // moon glow, stronger as the moon fills
  float m = max(dot(d, uMoon), 0.0);
  c += vec3(0.45, 0.75, 0.85) * pow(m, 24.0) * (0.08 + 0.5 * uWake) + vec3(0.2, 0.4, 0.5) * pow(m, 5.0) * (0.03 + 0.12 * uWake);
  c = mix(c, vec3(0.018, 0.045, 0.062), smoothstep(0.02, -0.2, y));
  gl_FragColor = vec4(c, 1.0);
}`,
  }));
  dome.renderOrder = -10; g.add(dome);
  // stars
  const N = 1400, r = rng(7), pos = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let x, y, z; do { x = r() * 2 - 1; y = r(); z = r() * 2 - 1 } while (x * x + y * y + z * z > 1 || y < 0.06);
    const l = Math.hypot(x, y, z); pos.set([x / l * 560, y / l * 560, z / l * 560], i * 3);
    sz[i] = 0.6 + Math.pow(r(), 6) * 3.2; ph[i] = r() * 6.28;
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('aS', new THREE.BufferAttribute(sz, 1)); sg.setAttribute('aP', new THREE.BufferAttribute(ph, 1));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: Object.assign({ map: { value: softDot() }, uPx: { value: 1 } }, U), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aS, aP; uniform float uTime, uPx; varying float vA; void main(){ vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; vA = 0.55 + 0.45 * sin(uTime * (1.3 + aP * 0.4) + aP * 7.0); gl_PointSize = aS * 2.2 * uPx; }`,
    fragmentShader: `uniform sampler2D map; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.8,0.9,1.0) * vA, texture2D(map, gl_PointCoord).a * vA); }`,
  }));
  stars.renderOrder = -9; stars.frustumCulled = false; g.add(stars);
  return { group: g, U, stars };
}

// ---------------- the moon: twelve wedge pieces. Dark pieces still wait in the grove.
function moonTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(5);
  const gr = g.createRadialGradient(110, 110, 10, 128, 128, 128); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#cfe6ee');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) {
    const x = r() * 256, y = r() * 256, s = 4 + Math.pow(r(), 2) * 30;
    const cg = g.createRadialGradient(x, y, 0, x, y, s); cg.addColorStop(0, 'rgba(120,160,175,.35)'); cg.addColorStop(0.8, 'rgba(140,175,190,.18)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = cg; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function makeMoon() {
  const g = new THREE.Group(), tex = moonTex(), pieces = [];
  for (let i = 0; i < 12; i++) {
    const a0 = Math.PI / 2 - (i + 1) * Math.PI / 6;
    const geo = new THREE.CircleGeometry(1, 10, a0 + 0.012, Math.PI / 6 - 0.024);
    // shrink each wedge toward its own centre a little so thin seams show between the pieces
    const mid = a0 + Math.PI / 12, cx = Math.cos(mid) * 0.5, cy = Math.sin(mid) * 0.5, p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { p.setX(k, cx + (p.getX(k) - cx) * 0.985); p.setY(k, cy + (p.getY(k) - cy) * 0.985) }
    const m = new THREE.MeshBasicMaterial({ map: tex, color: 0x1a2536, transparent: true, opacity: 0.9, fog: false, depthWrite: false });
    const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = -8; g.add(mesh);
    pieces.push({ mesh, lit: 0, target: 0 });
  }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0x9fe8ee, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(5.5); halo.renderOrder = -9; g.add(halo);
  g.scale.setScalar(26);
  const dark = new THREE.Color(0x1a2536), lit = new THREE.Color(1.9, 2.05, 2.1);
  return {
    group: g, pieces,
    set(n, instant) { pieces.forEach((p, i) => { p.target = i < n ? 1 : 0; if (instant) p.lit = p.target }) },
    count() { return pieces.filter(p => p.target > 0).length },
    update(dt, t) {
      let sum = 0;
      pieces.forEach((p, i) => {
        p.lit += (p.target - p.lit) * Math.min(1, dt * 1.6);
        const pulse = p.target > 0 && p.lit < 0.98 ? 0.6 * (1 - p.lit) : 0;
        p.mesh.material.color.copy(dark).lerp(lit, p.lit).multiplyScalar(1 + pulse);
        p.mesh.material.opacity = 0.32 + 0.68 * p.lit;
        sum += p.lit;
      });
      halo.material.opacity = 0.08 + 0.5 * sum / 12 + 0.03 * Math.sin(t * 0.7);
      halo.scale.setScalar(4.2 + 2.6 * sum / 12);
      return sum / 12;
    },
  };
}
