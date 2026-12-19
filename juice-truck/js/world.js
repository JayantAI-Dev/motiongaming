// The four night cities behind the play area. Each is one painted panorama (city, lights, water)
// on a far plane: the lights glow and twinkle, the water ripples. In front of it: floating diyas,
// rising sky lanterns or far fireworks. At the bottom of the screen: the edge of the juice truck's
// striped awning, which the fruit is tossed up from behind.
import * as THREE from 'three';
import { rng, softDot, Q } from './scene.js?v=3';

const BACK_Z = -70, AWN_Z = 2;
const CW = Q === 2 ? 4096 : 2048, CH = CW / 4, K = CW / 4096; // paint in 4096 x 1024 units, scaled by K

// ---------------------------------------------------------------------------------------------
// painting helpers. g: the colour canvas, l: the light canvas (black, added on top and bloomed)
// ---------------------------------------------------------------------------------------------
function painter() {
  const mk = () => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'); g.scale(K, K); return { c, g } };
  const A = mk(), B = mk(); B.g.fillStyle = '#000'; B.g.fillRect(0, 0, 4096, 1024);
  const lights = [];
  return {
    g: A.g, l: B.g, cA: A.c, cB: B.c, lights,
    // one light: a soft dot on the light canvas (and a tiny solid core on the colour canvas)
    light(x, y, r, col, a = 1, core = true) {
      lights.push([x, y, r, col, a]);
      const l = B.g, gr = l.createRadialGradient(x, y, 0, x, y, r * 3); gr.addColorStop(0, col); gr.addColorStop(0.25, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      l.globalAlpha = a; l.fillStyle = gr; l.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); l.globalAlpha = 1;
      if (core) { A.g.fillStyle = col; A.g.beginPath(); A.g.arc(x, y, r * 0.7, 0, 7); A.g.fill() }
    },
    // a lit window: drawn on both canvases
    win(x, y, w, h, col, a = 0.7) { A.g.fillStyle = col; A.g.fillRect(x, y, w, h); B.g.globalAlpha = a; B.g.fillStyle = col; B.g.fillRect(x, y, w, h); B.g.globalAlpha = 1 },
  };
}
// water below y0: a mirrored, darkened copy of what is above, light streaks, and ripple lines
function water(P, y0, tint, R) {
  const { g, l, cA, lights } = P;
  const tmp = document.createElement('canvas'); tmp.width = CW; tmp.height = CH; tmp.getContext('2d').drawImage(cA, 0, 0);
  g.save(); g.globalAlpha = 0.32; g.translate(0, y0 * 2); g.scale(1, -1);
  g.drawImage(tmp, 0, 0, CW, CH, 0, 0, 4096, 1024); g.restore();
  // water body over it
  const gr = g.createLinearGradient(0, y0, 0, 1024); gr.addColorStop(0, tint + 'b0'); gr.addColorStop(1, '#02030aee');
  g.globalCompositeOperation = 'source-over'; g.fillStyle = gr; g.fillRect(0, y0, 4096, 1024 - y0);
  g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 260; i++) { const y = y0 + Math.pow(R(), 1.6) * (1024 - y0); g.fillRect(R() * 4096, y, 30 + R() * 140, 1.5) }
  // reflections of the lights: long wobbly streaks
  lights.forEach(([x, y, r, col, a]) => {
    if (y > y0 || y < y0 - 520) return;
    const d = y0 - y, ry = y0 + d * 0.9, len = Math.min(260, 14 + r * 8 + d * 0.25);
    l.globalAlpha = a * 0.5 * Math.max(0.2, 1 - d / 600);
    for (let k = 0; k < len; k += 6) { l.fillStyle = col; const w = r * (1.2 + R() * 1.4) * (1 - k / len); l.fillRect(x - w / 2 + (R() - 0.5) * r, ry + k, w, 3) }
    l.globalAlpha = 1;
  });
  l.fillStyle = 'rgba(0,0,0,.0)';
}
const pick = (R, a) => a[(R() * a.length) | 0];
const WARM = ['#ffd27a', '#ffc060', '#ffe6a8', '#ffb050'], COOL = ['#d8ecff', '#bfe0ff', '#fff4dc'];
function block(P, R, x, w, top, base, col, lit = 0.4, wins = WARM, ww = 10, wh = 14, gx = 22, gy = 28) {
  const g = P.g; g.fillStyle = col; g.fillRect(x, top, w, base - top);
  for (let y = top + 14; y < base - 16; y += gy) for (let xx = x + 8; xx < x + w - ww - 4; xx += gx) if (R() < lit) P.win(xx, y, ww, wh, pick(R, wins), 0.45 + R() * 0.4);
}

// ---------------------------------------------------------------------------------------------
// the four cities
// ---------------------------------------------------------------------------------------------
const PAINT = {
  // Mumbai, Marine Drive: open sea on the left, the curve of street lamps, art deco blocks and
  // the towers of Malabar Hill on the right
  mumbai(P, R) {
    const g = P.g, sea = 720;
    // far hill on the right with towers
    g.fillStyle = '#0d1230'; g.beginPath(); g.moveTo(2900, sea); g.bezierCurveTo(3200, 520, 3700, 470, 4096, 500); g.lineTo(4096, sea); g.fill();
    for (let i = 0; i < 16; i++) { const x = 2950 + i * 72 + R() * 30, h = 220 + R() * 260, w = 40 + R() * 30; block(P, R, x, w, sea - 120 - h, sea, '#101634', 0.42, COOL, 6, 8, 12, 16); if (R() < 0.6) P.light(x + w / 2, sea - 120 - h - 4, 4, '#ff3a3a', 0.9) }
    // art deco front along the bay
    for (let x = 1500; x < 3000;) { const w = 90 + R() * 110, h = 110 + R() * 150; block(P, R, x, w, sea - h, sea, pick(R, ['#16183a', '#1a1a40', '#141632']), 0.45, WARM, 9, 12, 18, 22); g.fillStyle = '#1e2048'; g.fillRect(x + w * 0.3, sea - h - 18, w * 0.4, 18); x += w + 6 }
    // far ships on the horizon
    for (let i = 0; i < 6; i++) { const x = 100 + R() * 1300, y = sea - 6 - R() * 10; g.fillStyle = '#0a0e22'; g.fillRect(x, y, 50 + R() * 50, 8); P.light(x + 10, y - 2, 2.5, '#fff2c0', 0.8) }
    // the necklace: a curved road with street lamps, coming toward us on the left
    const curve = t => { const x = t * 4096, y = sea + 4 + Math.pow(1 - t, 2.4) * 200; return [x, y] };
    g.strokeStyle = '#1a1c34'; g.lineWidth = 16; g.beginPath(); for (let t = 0; t <= 1.0001; t += 0.01) { const [x, y] = curve(t); t ? g.lineTo(x, y) : g.moveTo(x, y) } g.stroke();
    g.strokeStyle = 'rgba(255,190,90,.35)'; g.lineWidth = 3; g.stroke();
    for (let t = 0; t <= 1; t += 0.008) { const [x, y] = curve(t), s = 1 + (1 - t) * 1.6; P.light(x, y - 12 * s, 3.2 * s, '#ffcf6a', 0.95); if (t % 0.04 < 0.008) { g.strokeStyle = '#2a2c44'; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 12 * s); g.stroke() } }
    // headlights on the road
    for (let i = 0; i < 40; i++) { const t = R(), [x, y] = curve(t); P.light(x, y - 3, 2.2 * (1 + (1 - t)), R() < 0.5 ? '#fff6e0' : '#ff4a3a', 0.7) }
    water(P, sea + 2, '#0c1a3a', R);
  },
  // Varanasi on Dev Deepawali: the ghats lined with diyas, temples above, boats on the Ganga
  kashi(P, R) {
    const g = P.g, river = 770, gTop = 590;
    // buildings and temples above the ghats
    for (let x = -20; x < 4100;) {
      const w = 110 + R() * 160, h = 120 + R() * 170;
      block(P, R, x, w, gTop - h, gTop, pick(R, ['#24142a', '#2a1830', '#20122a']), 0.32, WARM, 10, 16, 24, 30);
      // chhatri on top
      if (R() < 0.45) { const cx = x + w / 2; g.fillStyle = '#2a1830'; g.fillRect(cx - 22, gTop - h - 26, 44, 26); g.beginPath(); g.arc(cx, gTop - h - 26, 24, Math.PI, 0); g.fill(); P.light(cx, gTop - h - 14, 3, '#ffb84a', 0.8) }
      x += w + 4;
    }
    // temple shikharas
    [700, 1900, 3300].forEach((cx, i) => {
      const h = 360 + i % 2 * 60, w = 150, base = gTop - 40;
      g.fillStyle = '#2c1630'; g.beginPath(); g.moveTo(cx - w, base); g.bezierCurveTo(cx - w, base - h * 0.5, cx - 30, base - h * 0.85, cx, base - h); g.bezierCurveTo(cx + 30, base - h * 0.85, cx + w, base - h * 0.5, cx + w, base); g.fill();
      for (let k = 0; k < 7; k++) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - w + k * w / 3.5, base); g.quadraticCurveTo(cx - w * 0.2 + k * w / 12, base - h * 0.6, cx, base - h); g.stroke() }
      for (let t = 0.04; t < 1; t += 0.045) { const y = base - h * t, ww = w * Math.pow(1 - t, 0.7); P.light(cx - ww, y, 2.6, '#ffb040', 0.85); P.light(cx + ww, y, 2.6, '#ffb040', 0.85) }
      g.fillStyle = '#ffcf6a'; g.beginPath(); g.arc(cx, base - h - 10, 8, 0, 7); g.fill(); P.light(cx, base - h - 10, 6, '#ffd27a', 1, false);
      g.fillStyle = '#ff7a1a'; g.beginPath(); g.moveTo(cx, base - h - 18); g.lineTo(cx, base - h - 70); g.lineTo(cx + 46, base - h - 58); g.lineTo(cx, base - h - 46); g.fill();
    });
    // the ghat steps, each edge lined with diyas
    for (let y = gTop, k = 0; y < river; y += 18, k++) {
      g.fillStyle = k % 2 ? '#2a1a26' : '#22141e'; g.fillRect(0, y, 4096, 18);
      for (let x = (k % 2) * 9; x < 4096; x += 15 + R() * 8) if (R() < 0.86) P.light(x, y + 2, 2.4 + R() * 0.8, pick(R, ['#ffb03a', '#ffc860', '#ff9a2a']), 0.85);
    }
    // boats
    for (let i = 0; i < 7; i++) { const x = R() * 3900, y = river + 50 + R() * 150, w = 120 + R() * 80; g.fillStyle = '#0c0810'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w - 20, y + 16); g.lineTo(x + 20, y + 16); g.fill(); P.light(x + w * 0.5, y - 8, 4, '#ffbf5a', 0.9) }
    water(P, river, '#3a1830', R);
  },
  // Jaipur rooftops on Sankranti night: Nahargarh's walls on the hill, the city of lit windows,
  // the honeycomb palace front in the middle, and our own rooftop with string lights
  jaipur(P, R) {
    const g = P.g;
    // hills with the fort wall
    g.fillStyle = '#0a1a24'; g.beginPath(); g.moveTo(0, 640); for (let x = 0; x <= 4096; x += 64) g.lineTo(x, 560 - Math.sin(x / 600) * 60 - Math.sin(x / 210) * 18); g.lineTo(4096, 700); g.lineTo(0, 700); g.fill();
    for (let x = 200; x < 3900; x += 14) { const y = 556 - Math.sin(x / 600) * 60 - Math.sin(x / 210) * 18; if (R() < 0.8) P.light(x, y - 6, 2, '#ffcf7a', 0.7) }
    g.fillStyle = '#0e2230'; g.fillRect(1180, 470, 160, 70); g.beginPath(); g.arc(1220, 470, 22, Math.PI, 0); g.arc(1300, 470, 22, Math.PI, 0); g.fill(); P.light(1260, 500, 4, '#ffd27a', 0.9);
    // the city
    for (let x = -10; x < 4100;) { const w = 50 + R() * 90, h = 60 + R() * 110; block(P, R, x, w, 760 - h, 800, pick(R, ['#162430', '#1a2834', '#14202c']), 0.4, WARM, 8, 10, 16, 20); x += w + 2 }
    // the honeycomb palace front
    const cx = 2048; g.fillStyle = '#3a1e2a';
    g.beginPath(); g.moveTo(cx - 360, 800); for (let k = 0; k <= 8; k++) { const t = k / 8, ww = 360 - t * 300; g.lineTo(cx - ww, 800 - 70 - t * 300); g.lineTo(cx - ww + 18, 800 - 70 - t * 300) } g.lineTo(cx, 410);
    for (let k = 8; k >= 0; k--) { const t = k / 8, ww = 360 - t * 300; g.lineTo(cx + ww - 18, 800 - 70 - t * 300); g.lineTo(cx + ww, 800 - 70 - t * 300) } g.lineTo(cx + 360, 800); g.fill();
    for (let y = 440; y < 790; y += 22) { const t = (800 - 70 - y) / 300, ww = y > 730 ? 340 : 360 - t * 300 - 26; for (let x = cx - ww; x < cx + ww - 10; x += 22) if (R() < 0.8) { P.win(x, y, 12, 14, pick(R, ['#ffb070', '#ff9a8a', '#ffd08a']), 0.55); g.fillStyle = '#3a1e2a'; g.beginPath(); g.arc(x + 6, y, 6, Math.PI, 0); g.fill() } }
    // our rooftop: parapets, a water tank, poles and string lights
    g.fillStyle = '#070c12'; g.fillRect(0, 860, 4096, 164);
    for (let x = 0; x < 4096; x += 40) g.fillRect(x, 846, 26, 16);
    g.fillRect(400, 760, 140, 100); g.fillRect(420, 740, 100, 22); g.fillRect(3500, 790, 90, 70);
    const poles = [150, 980, 1700, 2500, 3200, 3950];
    poles.forEach(x => { g.fillRect(x - 4, 700, 8, 160) });
    for (let i = 0; i < poles.length - 1; i++) { const a = poles[i], b = poles[i + 1]; for (let t = 0.02; t < 1; t += 0.035) { const x = a + (b - a) * t, y = 704 + Math.sin(t * Math.PI) * 60; P.light(x, y, 3, pick(R, ['#ff5a8a', '#ffd23a', '#5ad0ff', '#7aff8a', '#ff9a3a']), 0.9) } }
    // a kite caught on the wire
    g.fillStyle = '#c83a5a'; g.beginPath(); g.moveTo(1300, 700); g.lineTo(1330, 740); g.lineTo(1300, 780); g.lineTo(1270, 740); g.fill();
  },
  // Kolkata during Durga Puja: the Howrah bridge over the Hooghly, a glowing pandal gate
  kolkata(P, R) {
    const g = P.g, river = 750;
    // city on both banks
    for (let x = -10; x < 4100;) { const w = 60 + R() * 120, h = 70 + R() * 160; block(P, R, x, w, river - 40 - h, river - 30, pick(R, ['#1e0e24', '#22102a', '#1a0c20']), 0.35, WARM, 8, 12, 18, 22); x += w + 3 }
    g.fillStyle = '#150a1a'; g.fillRect(0, river - 34, 4096, 34);
    // the bridge: two towers, the truss of the cantilever arms, the deck
    const t1 = 1500, t2 = 2900, top = 300, deck = river - 50;
    g.strokeStyle = '#3a2a44'; g.lineWidth = 9;
    const chord = x => { if (x < t1) return top + (t1 - x) / (t1 - 700) * (deck - 60 - top); if (x > t2) return top + (x - t2) / (3700 - t2) * (deck - 60 - top); const m = (t1 + t2) / 2, d = Math.abs(x - m) / (m - t1); return top + 200 * (1 - d * d) };
    g.beginPath(); for (let x = 700; x <= 3700; x += 20) { x === 700 ? g.moveTo(x, chord(x)) : g.lineTo(x, chord(x)) } g.stroke();
    g.beginPath(); g.moveTo(700, deck); g.lineTo(3700, deck); g.stroke();
    g.lineWidth = 4; for (let x = 700; x <= 3700; x += 70) { g.beginPath(); g.moveTo(x, deck); g.lineTo(x, chord(x)); g.stroke(); g.beginPath(); g.moveTo(x, deck); g.lineTo(x + 70, chord(x + 70)); g.stroke() }
    [t1, t2].forEach(x => { g.fillStyle = '#3a2a44'; g.fillRect(x - 16, top - 20, 32, deck - top + 60); P.light(x, top - 26, 5, '#ff3a3a', 1) });
    for (let x = 700; x <= 3700; x += 22) { P.light(x, chord(x) - 4, 2.6, '#ffe6a0', 0.9); P.light(x, deck - 3, 2.4, '#ffc86a', 0.8) }
    // the pandal gate on the right bank
    const px = 3820, pb = river - 30;
    for (let k = 0; k < 6; k++) { const r = 250 - k * 34, col = ['#ff4a9a', '#ffd23a', '#4ad0ff', '#ff7a2a', '#b07aff', '#7affb0'][k]; for (let a = Math.PI; a <= Math.PI * 2 + 0.001; a += 0.07) P.light(px + Math.cos(a) * r, pb + Math.sin(a) * r * 1.2, 3, col, 0.95) }
    g.fillStyle = '#2a1030'; g.fillRect(px - 270, pb - 30, 30, 30); g.fillRect(px + 240, pb - 30, 30, 30);
    // country boats
    for (let i = 0; i < 6; i++) { const x = R() * 3900, y = river + 40 + R() * 160, w = 110 + R() * 70; g.fillStyle = '#0c0610'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y + 22, x + w, y); g.fill(); g.fillRect(x + w * 0.3, y - 16, w * 0.35, 12); P.light(x + w * 0.5, y - 20, 3.5, '#ffbf5a', 0.9) }
    water(P, river, '#2a0c2a', R);
  },
};

// ---------------------------------------------------------------------------------------------
// the far plane: colour + lights, twinkle, water ripple
// ---------------------------------------------------------------------------------------------
const BACK_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const BACK_FS = `uniform sampler2D uMap, uLit; uniform float uTime, uWater, uGlow; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 uv = vUv;
  if (uWater > 0.0 && uv.y < uWater) { float k = (uWater - uv.y) / uWater; uv.x += sin(uv.y * 700.0 + uTime * 1.6) * 0.0012 * (0.4 + k); uv.y += sin(uv.y * 260.0 - uTime * 1.1) * 0.0018 * k; }
  vec4 c = texture2D(uMap, uv);
  vec3 L = texture2D(uLit, uv).rgb;
  float tw = 0.7 + 0.3 * sin(uTime * (1.5 + h(floor(uv * vec2(900.0, 225.0))) * 3.0) + h(floor(uv * vec2(900.0, 225.0)) + 3.1) * 40.0);
  gl_FragColor = vec4(c.rgb * 0.9 + L * uGlow * tw, max(c.a, max(L.r, max(L.g, L.b))));
}`;

function awningTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d');
  const n = 16, w = 1024 / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? '#f4ead2' : '#14a39a';
    g.beginPath(); g.moveTo(i * w, 0); g.lineTo(i * w + w, 0); g.lineTo(i * w + w, 70); g.arc(i * w + w / 2, 70, w / 2, 0, Math.PI); g.closePath(); g.fill();
    const sh = g.createLinearGradient(0, 0, 0, 120); sh.addColorStop(0, 'rgba(0,0,0,.45)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = sh; g.fill();
  }
  g.fillStyle = '#c8962a'; g.fillRect(0, 0, 1024, 12);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}

export function buildWorld(scene) {
  const root = new THREE.Group(); scene.add(root);
  const U = { uMap: { value: null }, uLit: { value: null }, uTime: { value: 0 }, uWater: { value: 0 }, uGlow: { value: 1.25 } };
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: U, vertexShader: BACK_VS, fragmentShader: BACK_FS, transparent: true, depthWrite: false, fog: false }));
  back.renderOrder = -5; root.add(back);
  // the truck's awning across the bottom, with bulbs along it
  const awT = awningTex();
  const awn = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: awT, transparent: true, fog: false, toneMapped: true, color: '#b8b0c0' }));
  awn.renderOrder = 50; root.add(awn);
  const NB = 24, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd890').multiplyScalar(2.4), fog: false }), NB);
  bulbs.renderOrder = 51; root.add(bulbs);
  // things in front of the city: diyas floating, sky lanterns, fireworks
  const live = new THREE.Group(); root.add(live);
  const sprM = c => new THREE.SpriteMaterial({ map: softDot(), color: new THREE.Color(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  let floaters = [], fw = null, place = null, geo = { W: 10, H: 6, wp: 40, hp: 10, by: -10, sx: 1 };
  const texCache = {};

  function makeFireworks() {
    const N = 360, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
    const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gm.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(gm, new THREE.PointsMaterial({ size: 0.9, map: softDot(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    pts.position.z = BACK_Z + 2; live.add(pts);
    let next = 1, head = 0; const c = new THREE.Color();
    return {
      update(dt) {
        next -= dt;
        if (next <= 0) {
          next = 2.5 + Math.random() * 3.5; c.setHSL(Math.random(), 0.9, 0.6);
          const cx = (Math.random() - 0.5) * geo.W * 1.6, cy = geo.by + geo.hp + Math.random() * geo.H * 0.5;
          for (let k = 0; k < 90; k++) { const i = head; head = (head + 1) % N; const a = Math.random() * 6.283, s = 3 + Math.random() * 4; pos.set([cx, cy, 0], i * 3); vel.set([Math.cos(a) * s, Math.sin(a) * s, 0], i * 3); life[i] = 1.6 + Math.random() * 0.6; col.set([c.r * 2, c.g * 2, c.b * 2], i * 3) }
        }
        for (let i = 0; i < N; i++) {
          if (life[i] <= 0) { pos[i * 3 + 1] = -9999; continue }
          life[i] -= dt; vel[i * 3 + 1] -= 2.2 * dt; vel[i * 3] *= 0.985; vel[i * 3 + 1] *= 0.985;
          pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
          const f = Math.max(0, life[i] / 2); col[i * 3] *= 0.985; col[i * 3 + 1] *= 0.985; col[i * 3 + 2] *= 0.985; if (f <= 0) pos[i * 3 + 1] = -9999;
        }
        gm.attributes.position.needsUpdate = true; gm.attributes.color.needsUpdate = true;
      },
    };
  }
  function setLive(key) {
    live.clear(); floaters = []; fw = null;
    if (key === 'kashi') for (let i = 0; i < 46; i++) { const s = new THREE.Sprite(sprM('#ffaa40')); s.userData = { u: Math.random(), v: 0.78 + Math.random() * 0.2, sp: 0.004 + Math.random() * 0.01, ph: Math.random() * 6 }; live.add(s); floaters.push(s) }
    if (key === 'jaipur') for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(sprM('#ff9a3a')); s.userData = { u: Math.random(), v: Math.random(), sp: 0.015 + Math.random() * 0.02, ph: Math.random() * 6, rise: true }; live.add(s); floaters.push(s) }
    if (key === 'kolkata' || key === 'mumbai') fw = makeFireworks();
  }
  function place3(s) {
    // u, v: 0..1 across the panorama (v down from its top). Lanterns rise above the top.
    const d = s.userData, x = (d.u - 0.5) * geo.wp * geo.sx, y = geo.by + geo.hp * (1 - d.v);
    s.position.set(x, y, BACK_Z + (d.rise ? 6 : 1));
    const k = d.rise ? geo.hp * 0.03 * (1 + 0.6 * Math.sin(d.ph)) : geo.hp * 0.022 * (0.6 + 0.8 * d.v);
    s.scale.setScalar(k);
  }

  const api = {
    root,
    set(key) {
      if (key === place) return; place = key;
      if (!texCache[key]) {
        const P = painter(), R = rng(key.length * 977 + 13);
        PAINT[key](P, R);
        const ta = new THREE.CanvasTexture(P.cA), tb = new THREE.CanvasTexture(P.cB);
        ta.colorSpace = tb.colorSpace = THREE.SRGBColorSpace; ta.anisotropy = tb.anisotropy = 4;
        texCache[key] = { ta, tb, water: { mumbai: 1 - 722 / 1024, kashi: 1 - 770 / 1024, kolkata: 1 - 750 / 1024 }[key] || 0 };
      }
      const T = texCache[key]; U.uMap.value = T.ta; U.uLit.value = T.tb; U.uWater.value = T.water;
      setLive(key); this.layout(geo.W0 || 10, geo.H0 || 6, geo.D || 20);
    },
    // W, H: half sizes of the play plane (z = 0) seen from distance D
    layout(W, H, D) {
      geo.W0 = W; geo.H0 = H; geo.D = D;
      const tan = H / D, asp = W / H;
      // far plane
      const hz = (D - BACK_Z) * tan, wz = hz * asp;
      const hp = hz * 2 * 0.6, wp = hp * 4, sx = Math.max(1, wz * 2.04 / wp);
      back.scale.set(wp * sx, hp, 1); back.position.set(0, -hz + hp / 2 - hz * 0.02, BACK_Z);
      Object.assign(geo, { W: wz, H: hz, wp, hp, by: -hz - hz * 0.02, sx });
      floaters.forEach(place3);
      // awning: a strip at the very bottom, in front of everything
      const ha = (D - AWN_Z) * tan, wa = ha * asp, stripH = ha * 2 * 0.075;
      awn.scale.set(wa * 2.1, stripH, 1); awn.position.set(0, -ha + stripH / 2 - ha * 0.005, AWN_Z);
      awT.repeat.x = Math.max(1, wa * 2.1 / (stripH * 8)); awT.needsUpdate = true;
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < NB; i++) { const x = (i / (NB - 1) - 0.5) * wa * 2; m4.makeScale(stripH * 0.09, stripH * 0.09, stripH * 0.09); m4.setPosition(x, -ha + stripH * 0.96, AWN_Z + 0.05); bulbs.setMatrixAt(i, m4) }
      bulbs.instanceMatrix.needsUpdate = true;
      api.awnTop = -H + stripH * (D / (D - AWN_Z)) * 0.8;
    },
    awnTop: -5,
    update(dt) {
      U.uTime.value += dt;
      floaters.forEach(s => {
        const d = s.userData; d.ph += dt;
        if (d.rise) { d.v -= d.sp * dt; d.u += Math.sin(d.ph * 0.5) * 0.0004; if (d.v < -0.9) { d.v = 0.85; d.u = Math.random() } s.material.opacity = Math.min(1, (d.v + 0.9) * 2) * (0.75 + 0.25 * Math.sin(d.ph * 7)) }
        else { d.u += d.sp * dt * 0.2; if (d.u > 1.02) d.u = -0.02; s.material.opacity = 0.7 + 0.3 * Math.sin(d.ph * 5) }
        place3(s);
      });
      if (fw) fw.update(dt);
    },
  };
  return api;
}
