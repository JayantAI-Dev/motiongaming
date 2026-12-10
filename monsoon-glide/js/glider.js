// The paper glider, folded from a page of a Hindi evening paper, plus two faint wingtip trails.
import * as THREE from 'three';

function paperTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#ece4d2'; g.fillRect(0, 0, 512, 512);
  // fibres
  for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(120,100,70,${Math.random() * 0.06})`; g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1) }
  g.fillStyle = '#2a2622';
  g.font = '700 54px "Noto Sans Devanagari", "Nirmala UI", Mangal, serif';
  g.fillText('संध्या समाचार', 40, 70);
  g.font = '700 30px Georgia, serif'; g.fillText('MONSOON ARRIVES EARLY', 40, 118);
  g.fillRect(40, 132, 432, 3);
  for (let col = 0; col < 3; col++) for (let ln = 0; ln < 26; ln++) {
    const w = 120 + Math.random() * 12 - (ln % 7 === 6 ? 60 : 0);
    g.fillStyle = `rgba(40,36,32,${0.45 + Math.random() * 0.2})`;
    g.fillRect(40 + col * 148, 150 + ln * 13, w, 5);
  }
  g.fillStyle = 'rgba(40,36,32,.55)'; g.fillRect(188, 300, 130, 90);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function canvasTex(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const TEX = {
  dart: () => paperTexture(),
  swallow: () => canvasTex(g => { // ruled notebook page
    g.fillStyle = '#e9eef6'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(70,110,200,.45)'; g.lineWidth = 2; for (let y = 14; y < 256; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke() }
    g.strokeStyle = 'rgba(220,60,70,.6)'; g.beginPath(); g.moveTo(40, 0); g.lineTo(40, 256); g.stroke();
    g.fillStyle = 'rgba(30,40,90,.55)'; g.font = 'italic 22px Georgia, serif'; g.fillText('homework…', 60, 60);
  }),
  patang: () => canvasTex(g => { // kite paper: two bright halves and a circle
    g.fillStyle = '#ff2f7a'; g.fillRect(0, 0, 128, 256); g.fillStyle = '#ffd21f'; g.fillRect(128, 0, 128, 256);
    g.fillStyle = '#1f8fff'; g.beginPath(); g.arc(128, 110, 40, 0, 7); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.stroke();
  }),
  crane: () => canvasTex(g => { // washi origami paper
    g.fillStyle = '#d8323a'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,${180 + Math.random() * 60 | 0},120,.5)`; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 10, 0, 7); g.fill() }
  }),
  jet: () => canvasTex(g => { // gold foil
    const gr = g.createLinearGradient(0, 0, 256, 256); gr.addColorStop(0, '#fff1a8'); gr.addColorStop(0.4, '#d9a62e'); gr.addColorStop(0.7, '#ffe27a'); gr.addColorStop(1, '#a8741a');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(120,70,10,.35)'; for (let i = 0; i < 30; i++) { g.beginPath(); g.moveTo(Math.random() * 256, 0); g.lineTo(Math.random() * 256, 256); g.stroke() }
  }),
};

// Triangles for each plane (nose points to -z). Wingtips feed the trails.
export const MODELS = {
  dart: { tips: [[-1.05, 0.14, 0.78], [1.05, 0.14, 0.78]], tris: (() => {
    const N = [0, 0.02, -1.45], C = [0, 0.04, 0.75], LW = [-1.05, 0.14, 0.78], RW = [1.05, 0.14, 0.78], K = [0, -0.32, 0.62], LF = [-0.16, 0.06, 0.74], RF = [0.16, 0.06, 0.74];
    return [N, LF, LW, N, C, LF, N, RW, RF, N, RF, C, N, K, C, N, C, K] })() },
  swallow: { tips: [[-1.65, 0.2, 0.6], [1.65, 0.2, 0.6]], tris: (() => {
    const N = [0, 0, -1.2], C = [0, 0.03, 0.55], LW = [-1.65, 0.2, 0.6], RW = [1.65, 0.2, 0.6], LB = [-0.5, 0.06, 0.95], RB = [0.5, 0.06, 0.95], K = [0, -0.2, 0.45];
    return [N, C, LW, C, LB, LW, N, RW, C, C, RW, RB, N, K, C, N, C, K] })() },
  patang: { tips: [[-1.25, 0.05, 0], [1.25, 0.05, 0]], tris: (() => {
    const N = [0, 0.02, -1.35], L = [-1.25, 0.05, 0], R = [1.25, 0.05, 0], T = [0, 0.02, 1.05], C = [0, 0.1, -0.1], T1 = [-0.22, 0, 1.75], T2 = [0.22, 0, 1.75];
    return [N, C, L, L, C, T, N, R, C, C, R, T, T, T1, T2] })() },
  crane: { tips: [[-1.3, 0.55, 0.15], [1.3, 0.55, 0.15]], tris: (() => {
    const H = [0, 0.45, -1.45], Nk = [0, 0.05, -0.55], B = [0, 0.15, 0.1], Bt = [0, -0.25, 0.1], Tl = [0, 0.4, 1.3], LW = [-1.3, 0.55, 0.15], RW = [1.3, 0.55, 0.15], WF = [0, 0.16, -0.25], WB = [0, 0.16, 0.45];
    return [H, Nk, Bt, Nk, B, Bt, B, Tl, Bt, WF, LW, WB, WF, WB, RW, Nk, Bt, H, B, Nk, Bt] })() },
  jet: { tips: [[-0.95, 0, 0.75], [0.95, 0, 0.75]], tris: (() => {
    const N = [0, 0, -1.7], C = [0, 0.08, 0.9], L1 = [-0.22, 0, -0.1], R1 = [0.22, 0, -0.1], LW = [-0.95, 0, 0.75], RW = [0.95, 0, 0.75], LT = [-0.2, 0, 0.9], RT = [0.2, 0, 0.9], F = [0, 0.5, 0.95], Fb = [0, 0.05, 0.5], K = [0, -0.14, 0.3];
    return [N, L1, C, N, C, R1, L1, LW, LT, L1, LT, C, R1, RT, RW, R1, C, RT, Fb, F, C, N, K, C, N, C, K] })() },
};
export const PLANES = [
  { id: 'dart', name: 'Newspaper Dart', blurb: 'Balanced', turn: 1, sink: 1, trim: 0 },
  { id: 'swallow', name: 'Notebook Swallow', blurb: 'Floats longer, wide turns', turn: 0.8, sink: 0.7, trim: -2 },
  { id: 'patang', name: 'Patang Glider', blurb: 'Super nimble', turn: 1.35, sink: 1.1, trim: 0 },
  { id: 'crane', name: 'Origami Crane', blurb: 'Light and quick', turn: 1.12, sink: 0.82, trim: 1, unlock: 150 },
  { id: 'jet', name: 'Golden Jet', blurb: 'Fastest of all', turn: 1.15, sink: 1, trim: 5, unlock: 400 },
];

function buildGeo(m) {
  const pos = [], uv = [];
  for (let i = 0; i < m.tris.length; i++) { const p = m.tris[i]; pos.push(...p); uv.push((p[0] + 1.7) / 3.4, (p[2] + 1.8) / 3.6) }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return g;
}

export function makeGlider() {
  const texCache = {};
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide, emissive: new THREE.Color(0.32, 0.24, 0.2), emissiveIntensity: 0.22, envMapIntensity: 0.6 });
  const mesh = new THREE.Mesh(buildGeo(MODELS.dart), mat);
  mesh.scale.setScalar(1.25);
  const root = new THREE.Group();
  root.add(mesh);
  // a warm lamp that rides with the glider so the paper always reads against the dark
  const lamp = new THREE.PointLight(0xffc58a, 2.5, 7, 2);
  lamp.position.set(0, 1.6, 1.2); root.add(lamp);
  let model = MODELS.dart, wet = 0;

  const TN = 40;
  const trails = [];
  for (let s = 0; s < 2; s++) {
    const pos = new Float32Array(TN * 3), al = new Float32Array(TN);
    for (let i = 0; i < TN; i++) al[i] = 1 - i / (TN - 1);
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    tg.setAttribute('aA', new THREE.BufferAttribute(al, 1));
    const tm = new THREE.ShaderMaterial({
      uniforms: { uO: { value: 0.0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform float uO; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.75,0.82,1.0)*vA*vA*uO, 1.); }',
    });
    const line = new THREE.Line(tg, tm); line.frustumCulled = false;
    trails.push({ line, pos, side: s, init: false });
  }
  const _w = new THREE.Vector3();
  const api = {
    root, mesh, mat, trails: trails.map(t => t.line),
    setModel(id) {
      model = MODELS[id] || MODELS.dart;
      mesh.geometry.dispose(); mesh.geometry = buildGeo(model);
      mat.map = texCache[id] || (texCache[id] = (TEX[id] || TEX.dart)()); mat.emissiveMap = mat.map;
      const gold = id === 'jet';
      mat.metalness = gold ? 0.75 : 0; mat.roughness = gold ? 0.3 : 0.85; mat.envMapIntensity = gold ? 1.4 : 0.6;
      mat.needsUpdate = true; api.setWet(wet); api.resetTrails();
    },
    setWet(w) {
      wet = w;
      // soaked paper goes darker and greyer
      mat.color.setRGB(1 - w * 0.45, 1 - w * 0.42, 1 - w * 0.35);
      mat.emissiveIntensity = 0.22 - w * 0.12;
    },
    updateTrails(opacity) {
      for (const t of trails) {
        _w.set(...model.tips[t.side]); mesh.localToWorld(_w);
        if (!t.init) { for (let i = 0; i < TN; i++) t.pos.set([_w.x, _w.y, _w.z], i * 3); t.init = true }
        t.pos.copyWithin(3, 0, (TN - 1) * 3);
        t.pos.set([_w.x, _w.y, _w.z], 0);
        t.line.geometry.attributes.position.needsUpdate = true;
        t.line.material.uniforms.uO.value = opacity;
      }
    },
    resetTrails() { trails.forEach(t => t.init = false) },
  };
  api.setModel('dart');
  return api;
}
