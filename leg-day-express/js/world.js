// The street: an endless road through three districts (bazaar, sea face, park), built in 30 m segments
// that are recycled as you run. Static pieces of a segment are merged per material to keep draw calls low.
import * as THREE from 'three';
import * as T from './tex.js?v=49';
import { toon } from './toon.js?v=49';
import { propParts } from './figure.js?v=49';

export const L = 30;          // segment length (m)
export const LANES = [-2.4, 0, 2.4];
let NSEG = 9;                 // segments kept ahead
export const DISTRICTS = [
  { id: 'bazaar', name: 'Bazaar Lane' },
  { id: 'sea', name: 'Sea Face' },
  { id: 'park', name: 'Garden Road' },
];
export const DIST_LEN = 20;   // segments per district (600 m)
export const districtOf = k => DISTRICTS[Math.floor(Math.max(0, k) / DIST_LEN) % DISTRICTS.length];

// ---------- geometry helpers
function boxUV(w, h, d, tu, tv) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / tu, uv.getY(i) * dims[f][1] / tv);
  }
  return g;
}
function mergeGeos(list) {
  let n = 0; const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; n += q.attributes.position.count; return q });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of gs) {
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function place(g, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
  _e.set(rx, ry, rz); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz);
  _m.compose(_p, _q, _s); g.applyMatrix4(_m); return g;
}

// Collects geometry per material, then makes one mesh per material.
class Bucket {
  constructor() { this.b = new Map() }
  add(mat, g) { let a = this.b.get(mat); if (!a) this.b.set(mat, a = []); a.push(g) }
  build(group, cast) {
    for (const [mat, list] of this.b) {
      const m = new THREE.Mesh(mergeGeos(list), mat);
      m.receiveShadow = true; m.castShadow = cast && !mat.userData.noCast; m.matrixAutoUpdate = false; m.updateMatrix();
      group.add(m);
    }
  }
}

export function createWorld(scene, Q) {
  if (Q < 2) NSEG = 7;
  const lam = (o) => toon(o); // cel-shaded, see toon.js
  // ---------- shared materials
  const pbr = o => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.92, metalness: 0 }, o));
  const roadT = T.road(); const M = {
    road: pbr({ map: roadT }),
    pave: pbr({ map: T.pavement(), roughness: 0.95 }),
    paveSea: lam({ map: T.pavement('#c9bfae') }),
    grass: lam({ map: T.grass() }),
    curb: lam({ map: T.curb() }),
    concrete: lam({ color: '#a39d94' }),
    roof: lam({ color: '#6f6a66' }),
    tank: lam({ color: '#2a2b2e' }),
    tankB: lam({ color: '#2f6fb0' }),
    pole: lam({ color: '#5d6166' }),
    lampHead: new THREE.MeshBasicMaterial({ color: '#fff4d6' }),
    trunk: lam({ color: '#6b4b34' }),
    palmTrunk: lam({ color: '#8a6d4f' }),
    leaf: [lam({ map: T.leaves('#4f8f35') }), lam({ map: T.leaves('#3f7d3a') }), lam({ map: T.leaves('#6a9a2f') })],
    gulmohar: lam({ map: T.leaves('#d2452c') }),
    palm: lam({ color: '#4f8a3a', side: THREE.DoubleSide }),
    hedge: lam({ map: T.leaves('#3f7a32') }),
    rail: lam({ color: '#dfe3e6' }),
    bench: lam({ color: '#8c5a3a' }),
    wallLow: lam({ color: '#d9cfbf' }),
    sea: lam({ map: T.sea(), color: '#8fd0de' }),
    rock: lam({ color: '#7d7a74' }),
    wire: new THREE.LineBasicMaterial({ color: '#1e1f22' }),
    tyre: lam({ color: '#1b1b1d' }), terra: lam({ color: '#b5653d' }), paint: lam({ color: '#ecebe4' }),
  };
  M.road.map.anisotropy = 8;
  M.pool = new THREE.MeshBasicMaterial({ map: T.soft('rgba(255,206,140,1)'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 });
  M.halo = new THREE.MeshBasicMaterial({ map: T.soft('rgba(255,226,170,1)'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  M.pool.userData.noCast = M.halo.userData.noCast = true;
  // rain puddles: dark glassy patches that mirror the sky
  M.puddle = new THREE.MeshStandardMaterial({ color: '#2a2f36', roughness: 0.05, metalness: 0.2, envMapIntensity: 1.6, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -1 });
  M.puddle.visible = false; M.puddle.userData.noCast = true;
  const puddleGeo = (() => { const g = new THREE.CircleGeometry(1, 18); const p = g.attributes.position; for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)); const r = 1 + 0.18 * Math.sin(a * 3 + 1) + 0.1 * Math.sin(a * 5); p.setXY(i, p.getX(i) * r, p.getY(i) * r) } g.rotateX(-Math.PI / 2); return g })();
  M.sea.map.repeat.set(1, 1);
  M.lampHead.userData.noCast = true; M.sea.userData.noCast = true; M.palm.userData.noCast = Q < 2;
  const FAC = Array.from({ length: 10 }, (_, i) => lam({ map: T.facade(i) }));
  // on phones only small things cast shadows, to keep the frame rate up
  if (Q < 2) for (const m of [...FAC, M.concrete, M.roof, M.tank, M.tankB]) m.userData.noCast = true;
  // shop interiors glow a little from their own tube light by day and warmly at night (applySky)
  const SHOP = Array.from({ length: T.SHOP_N }, (_, i) => { const t = T.shopInt(i); t.wrapS = THREE.RepeatWrapping; return lam({ map: t, color: '#cfc8bd', emissive: '#fff1dc', emissiveMap: t, emissiveIntensity: 0.06 }) });
  const SHOP_SIDE = lam({ map: T.shopSide() });
  M.shutter = lam({ map: T.shutter() });
  M.zebra = lam({ map: T.zebra(), transparent: true, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }); M.zebra.userData.noCast = true;
  M.stopLine = lam({ color: '#e9e6dc', polygonOffset: true, polygonOffsetFactor: -2 }); M.stopLine.userData.noCast = true;
  M.signalPole = lam({ color: '#2f3336' }); M.signalBox = lam({ color: '#1d2124' });
  M.sigR = new THREE.MeshBasicMaterial({ color: '#ff4a3d' }); M.sigA = new THREE.MeshBasicMaterial({ color: '#4a3a12' }); M.sigG = new THREE.MeshBasicMaterial({ color: '#1a3a22' });
  for (const m of [M.sigR, M.sigA, M.sigG]) m.userData.noCast = true;
  M.shrine = lam({ color: '#f3e9da' }); M.shrineDark = lam({ color: '#c0392b', emissive: '#ff9a3c', emissiveIntensity: 0.15 });
  M.flag = lam({ color: '#ff9933', side: THREE.DoubleSide }); M.marigold = lam({ color: '#ffa31a' });
  // Jayant's watercolour art: a painted apartment block and a chai stall front
  const art = (f, o = {}) => { const t = new THREE.TextureLoader().load(new URL('../img/' + f, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return lam(Object.assign({ map: t }, o)) };
  const PAINTED = art('facade-paint.webp'), CHAI = art('chai.webp');
  const PAINT_WALL = lam({ color: '#e9c6b2' });
  const SIGN = Array.from({ length: T.SIGN_N }, (_, i) => { const t = T.sign(i); return lam({ map: t, emissive: '#ffffff', emissiveIntensity: 0.08, emissiveMap: t }) });
  const AWN = Array.from({ length: 6 }, (_, i) => lam({ map: T.awning(i), side: THREE.DoubleSide }));

  let panoDone; const panoReady = new Promise(r => panoDone = r);
  const panoTex = new THREE.TextureLoader().load(new URL('../img/sky-pano.webp', import.meta.url).href, () => panoDone(), undefined, () => panoDone());
  panoTex.wrapS = THREE.MirroredRepeatWrapping; panoTex.wrapT = THREE.ClampToEdgeWrapping; panoTex.colorSpace = THREE.NoColorSpace;
  // ---------- sky dome (no sun disc in view: the sun is behind you, so no glare)
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#5b8fd6') }, mid: { value: new THREE.Color('#a9cbe8') }, hor: { value: new THREE.Color('#f6d9bd') },
      cloud: { value: new THREE.Color('#fff7ee') }, cloudAmt: { value: 0.35 }, stars: { value: 0 }, flash: { value: 0 }, time: { value: 0 },
      pano: { value: panoTex }, panoAmt: { value: 0.7 }, panoTint: { value: new THREE.Color('#ffffff') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 top, mid, hor, cloud; uniform float cloudAmt, stars, flash, time, panoAmt; uniform vec3 panoTint; uniform sampler2D pano; varying vec3 vP;
      float hash(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){ float h = clamp(vP.y, -0.2, 1.); vec3 c = mix(hor, mid, smoothstep(0.0, 0.18, h)); c = mix(c, top, smoothstep(0.18, 0.7, h));
      // soft clouds band (thicker and lower when it's overcast)
      float cl = smoothstep(0.55 - cloudAmt*0.5, 1.0, sin(vP.x*9.0+time*0.03+sin(vP.z*5.0+time*0.02)*1.7)*0.5+0.5) * smoothstep(0.03,0.15,h) * (1.0-smoothstep(0.25+cloudAmt*0.4,0.45+cloudAmt*0.5,h));
      c = mix(c, cloud, cl*min(1.0, cloudAmt)*(1.0-panoAmt*0.8));
      // the painted watercolour sky (a dawn panorama over the sea), tinted for the time of day
      float u = atan(vP.x, -vP.z) / 6.2831853 * 2.0 + 0.5 + time*0.0004;
      float v = 0.14 + h / 0.62 * 0.86;
      vec3 pc = texture2D(pano, vec2(u, clamp(v, 0.001, 0.999))).rgb;
      pc = pow(pc, vec3(2.2)) * panoTint; // the picture is sRGB; the sky is drawn in linear light
      float pm = panoAmt * (1.0 - smoothstep(0.82, 1.0, v));
      c = mix(c, pc, pm);
      // stars after dark, hidden by cloud
      vec3 q = floor(vP*360.0); float st = step(0.9975, hash(q)) * smoothstep(0.08, 0.35, h) * stars * (1.0-cl);
      c += vec3(st*0.9);
      c += vec3(0.75,0.8,1.0)*flash*(0.4+0.6*h);
      gl_FragColor = vec4(c,1.); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), skyMat);
  sky.renderOrder = -1; scene.add(sky);
  scene.fog = new THREE.Fog('#efd8c2', Q < 2 ? 50 : 70, Q < 2 ? 200 : 255);
  scene.background = new THREE.Color('#efd8c2');

  // ---------- lights: warm low morning sun from behind-left
  const hemi = new THREE.HemisphereLight('#d4e6ff', '#8a7764', 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe1b5', 2.4);
  sun.position.set(-26, 34, 30);
  if (Q > 0) {
    sun.castShadow = true;
    const s = Q === 2 ? 2048 : 1024; sun.shadow.mapSize.set(s, s);
    const c = sun.shadow.camera; c.left = -26; c.right = 26; c.top = 60; c.bottom = -20; c.near = 1; c.far = 140;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  }
  scene.add(sun); scene.add(sun.target);
  const _so = new THREE.Vector3(), _sf = new THREE.Vector3(), _sr = new THREE.Vector3(), _su = new THREE.Vector3(), _st = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
  // after dark: a soft light that travels with you, so the road just ahead is always readable
  const nightLamp = new THREE.PointLight('#ffd9a8', 0, 30, 1); scene.add(nightLamp);
  let sunY = 34, sunX = -26;

  // ---------- rain: streaks falling round the camera
  const RN = Q === 2 ? 1600 : Q === 1 ? 1000 : 600;
  const rainGeo = new THREE.BufferGeometry(), rp = new Float32Array(RN * 6), rv = new Float32Array(RN);
  for (let i = 0; i < RN; i++) { const x = (T.rnd() - 0.5) * 30, y = T.rnd() * 18, z = -T.rnd() * 46 + 6; rp.set([x, y, z, x + 0.05, y + 0.7, z + 0.05], i * 6); rv[i] = 16 + T.rnd() * 8 }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: '#c3d0de', transparent: true, opacity: 0.5, depthWrite: false, fog: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  // drops hitting the road: little rings that spread and fade
  const ringTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = 'rgba(220,232,245,0.9)'; g.lineWidth = 4; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.stroke(); return new THREE.CanvasTexture(c) })();
  const ringGeo = new THREE.PlaneGeometry(1, 1); ringGeo.rotateX(-Math.PI / 2);
  const splashes = Array.from({ length: Q === 0 ? 14 : 34 }, () => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, opacity: 0 })); m.visible = false; m.renderOrder = 2; scene.add(m); return { m, t: 0 } });
  let wet = 0, rainK = 0, storm = false, flashT = 0, nextFlash = 6, baseHemi = 1.25;
  const roadCol = new THREE.Color('#ffffff');

  // ground under everything
  const groundT = T.pavement('#9c8f7d'); groundT.repeat.set(60, 60);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), lam({ map: groundT }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -1.0; ground.receiveShadow = true; scene.add(ground);

  // ---------- prototypes
  function tree(b, x, z, s = 1, kind = 0) {
    const h = (3.2 + T.rnd() * 1.4) * s;
    b.add(M.trunk, place(new THREE.CylinderGeometry(0.16 * s, 0.26 * s, h, 7), x, h / 2, z));
    const mat = kind === 1 ? M.gulmohar : M.leaf[Math.floor(T.rnd() * 3)];
    const n = 5 + Math.floor(T.rnd() * 3);
    for (let i = 0; i < n; i++) {
      const r = (1.1 + T.rnd() * 0.9) * s, a = T.rnd() * 6.28, d = (i ? 0.9 + T.rnd() * 0.8 : 0) * s;
      b.add(mat, place(new THREE.IcosahedronGeometry(r, 1), x + Math.cos(a) * d, h + 0.4 * s + T.rnd() * 1.0 * s, z + Math.sin(a) * d, T.rnd() * 3, 1, 0.8, 1));
    }
  }
  function palm(b, x, z) {
    const h = 6 + T.rnd() * 2.5, lean = (T.rnd() - 0.5) * 0.25, segs = 6;
    let px = x, py = 0;
    for (let i = 0; i < segs; i++) {
      const sh = h / segs; const g = new THREE.CylinderGeometry(0.16, 0.2, sh * 1.04, 6);
      b.add(M.palmTrunk, place(g, px + lean * sh / 2, py + sh / 2, z, 0, 1, 1, 1, 0, -lean)); px += lean * sh; py += sh;
    }
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + T.rnd() * 0.3;
      const g = new THREE.PlaneGeometry(0.9, 3.4, 1, 3);
      const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const yy = p.getY(k) + 1.7; p.setZ(k, -yy * yy * 0.12); p.setX(k, p.getX(k) * (1 - yy / 4)) }
      g.translate(0, 1.7, 0); g.computeVertexNormals();
      b.add(M.palm, place(g, px, py, z, a, 1, 1, 1, 1.05 + T.rnd() * 0.3));
    }
  }
  function lamp(b, x, z, side) {
    const cad = Q > 0 && propParts('lamp');
    if (cad) prop(b, [[M.pole, cad.pole], [M.pole, cad.head], [M.lampHead, cad.light]], x, z, side > 0 ? Math.PI : 0);
    else {
      b.add(M.pole, place(new THREE.CylinderGeometry(0.07, 0.1, 7, 6), x, 3.5, z));
      b.add(M.pole, place(new THREE.BoxGeometry(1.6, 0.08, 0.08), x - side * 0.8, 6.9, z));
      b.add(M.lampHead, place(new THREE.BoxGeometry(0.55, 0.12, 0.25), x - side * 1.5, 6.82, z));
    }
    // light from the lamp: a warm pool on the ground and a glow round the head (only seen after dark)
    b.add(M.pool, place(new THREE.PlaneGeometry(7.5, 7.5), x - side * 1.5, 0.04, z, 0, 1, 1, 1, -Math.PI / 2));
    b.add(M.halo, place(new THREE.PlaneGeometry(2.2, 2.2), x - side * 1.5, 6.6, z + 0.2));
  }
  // composite props: parts are built in local space, then the whole prop is placed
  const _pm = new THREE.Matrix4();
  function prop(b, parts, x, z, ry, y = 0) {
    _e.set(0, ry, 0); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(1, 1, 1); _pm.compose(_p, _q, _s);
    for (const [mat, g] of parts) { g.applyMatrix4(_pm); b.add(mat, g) }
  }
  const SC = ['#d63031', '#0984e3', '#f5f6fa', '#2d3436', '#00b894', '#fdcb6e'].map(c => lam({ color: c }));
  const P = (g, x, y, z, rx = 0, ry = 0, rz = 0) => place(g, x, y, z, ry, 1, 1, 1, rx, rz);
  const SCM = { seat: lam({ color: '#2a2a2c' }), metal: lam({ color: '#a3a8ae' }), tail: lam({ color: '#c0392b' }) };
  function scooter(b, x, z, ry) {
    const c = SC[Math.floor(T.rnd() * SC.length)];
    const cad = Q > 0 && propParts('scooter');
    if (cad) return prop(b, [[c, cad.paint], [SCM.seat, cad.seat], [M.tyre, cad.tyre], [SCM.metal, cad.metal], [M.tyre, cad.dark], [M.lampHead, cad.light], [SCM.tail, cad.tail]], x, z, ry, 0.18);
    prop(b, [
      [M.tyre, P(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 14), 0, 0.22, -0.55, 0, 0, Math.PI / 2)],
      [M.tyre, P(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 14), 0, 0.22, 0.55, 0, 0, Math.PI / 2)],
      [c, P(new THREE.BoxGeometry(0.32, 0.3, 0.78), 0, 0.5, 0.25)],
      [c, P(new THREE.BoxGeometry(0.32, 0.18, 0.5), 0, 0.42, 0.75, 0.25)],
      [c, P(new THREE.BoxGeometry(0.34, 0.7, 0.14), 0, 0.62, -0.42, -0.22)],
      [M.tank, P(new THREE.BoxGeometry(0.3, 0.05, 0.5), 0, 0.31, -0.12)],
      [M.tank, P(new THREE.BoxGeometry(0.3, 0.1, 0.6), 0, 0.71, 0.25)],
      [M.pole, P(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 6), 0, 1.0, -0.47, 0, 0, Math.PI / 2)],
      [M.lampHead, P(new THREE.BoxGeometry(0.14, 0.1, 0.05), 0, 0.92, -0.5)],
    ], x, z, ry, 0.18);
  }
  function stall(b, x, z, ry) {
    const um = SC[Math.floor(T.rnd() * 2)];
    prop(b, [
      [M.bench, P(new THREE.BoxGeometry(1.4, 0.9, 0.8), 0, 0.45, 0)],
      [M.tankB, P(new THREE.CylinderGeometry(0.16, 0.2, 0.3, 10), -0.3, 1.05, 0)],
      [M.pole, P(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), 0.55, 1.1, 0.3)],
      [um, P(new THREE.ConeGeometry(1.3, 0.45, 10, 1, true), 0.55, 2.35, 0.3)],
      [M.rail, P(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8), 0.2, 0.94, -0.1)],
      [M.rail, P(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8), 0.35, 0.94, -0.1)],
    ], x, z, ry);
  }
  function pot(b, x, z) {
    prop(b, [[M.terra, P(new THREE.CylinderGeometry(0.28, 0.2, 0.45, 10), 0, 0.22, 0)], [M.leaf[0], P(new THREE.IcosahedronGeometry(0.38, 1), 0, 0.68, 0)]], x, z, 0, 0.18);
  }
  function zebra(b, z) {
    for (let x = -3.4; x <= 3.4; x += 0.8) b.add(M.paint, P(new THREE.PlaneGeometry(0.45, 3.2), x, 0.012, z, -Math.PI / 2));
  }
  function waterTanks(b, x, y, z) {
    const n = 1 + Math.floor(T.rnd() * 3);
    for (let i = 0; i < n; i++) b.add(T.rnd() < 0.7 ? M.tank : M.tankB, place(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 10), x + (i - n / 2) * 1.3, y + 0.55, z + (T.rnd() - .5) * 2));
  }
  // a row of buildings on one side (side = -1 left, +1 right). shops: ground floor shops with signs + awnings.
  function buildings(b, z0, side, opts) {
    let z = z0 - T.rnd() * 2;
    while (z > z0 - L) {
      const w = Math.min(6 + T.rnd() * 6, z - (z0 - L) + 0.5); if (w < 3) break;
      const floors = opts.floors[0] + Math.floor(T.rnd() * (opts.floors[1] - opts.floors[0] + 1));
      const fh = 3, gh = opts.shops ? 3.6 : 3;
      const d = 9 + T.rnd() * 4, x = side * (opts.x + d / 2 + T.rnd() * 0.6), zc = z - w / 2;
      const fac = FAC[Math.floor(T.rnd() * FAC.length)];
      const H = floors * fh;
      // now and then a painted block from the watercolour art: the picture covers the whole road-facing side
      const painted = floors >= 3 && w / (H + (opts.shops ? 0 : gh)) > 0.42 && w / (H + (opts.shops ? 0 : gh)) < 1.05 && T.rnd() < 0.4;
      if (painted) {
        const up = boxUV(w, H, d, 3, 3); place(up, x, gh + H / 2, zc); b.add(PAINT_WALL, up);
        const ph = opts.shops ? H : H + gh, pf = new THREE.PlaneGeometry(w, ph); pf.rotateY(-side * Math.PI / 2);
        if (opts.shops) { const uv = pf.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 0.15 + uv.getY(i) * 0.85) } // upper floors only
        b.add(PAINTED, place(pf, x - side * (d / 2 + 0.02), (opts.shops ? gh : 0) + ph / 2, zc));
      } else {
      // upper floors
      const up = boxUV(w, H, d, 3, 3); place(up, x, gh + H / 2, zc); b.add(fac, up);
      }
      // ground floor
      if (opts.shops) {
        const sh = SHOP[Math.floor(T.rnd() * SHOP.length)];
        // v49: the shop is a real recess: back wall of goods 1.4 m in, side walls, ceiling, pillars at the ends
        const RD = 1.45;
        b.add(M.concrete, place(boxUV(d - RD - 0.05, gh, w, 3, 3), x + side * (RD + 0.05) / 2, gh / 2, zc));
        for (const e of [-1, 1]) b.add(M.concrete, place(boxUV(d, gh, 0.28, 3, 3), x, gh / 2, zc + e * (w / 2 - 0.14)));
        const recess = (mat, sw, zs) => {
          const back = new THREE.PlaneGeometry(sw, gh - 0.15); back.rotateY(-side * Math.PI / 2);
          { const n = Math.max(1, Math.round(sw / 4.6)), uv = back.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n) }
          // rolled-up shutter box along the top of the opening
          b.add(M.shutter, place(boxUV(0.3, 0.38, sw, 1, 0.38), x - side * (d / 2 - 0.15), gh - 0.19, zs));
          b.add(mat, place(back, x - side * (d / 2 - RD), (gh - 0.15) / 2, zs));
          for (const e of [-1, 1]) { const sp = new THREE.PlaneGeometry(RD, gh - 0.15); sp.rotateY(e > 0 ? Math.PI : 0); b.add(SHOP_SIDE, place(sp, x - side * (d / 2 - RD / 2), (gh - 0.15) / 2, zs + e * sw / 2)) }
          const cl = new THREE.PlaneGeometry(RD, sw); cl.rotateX(Math.PI / 2); b.add(SHOP_SIDE, place(cl, x - side * (d / 2 - RD / 2), gh - 0.15, zs));
          // a low step at the front
          b.add(M.concrete, place(boxUV(0.5, 0.22, sw, 3, 3), x - side * (d / 2 - 0.3), 0.11, zs));
        };
        if (T.rnd() < 0.3 && w > 5) {
          // the chai stall: its own square front, the rest of the ground floor an ordinary shop
          const cw = 3.5, cf = new THREE.PlaneGeometry(cw, gh - 0.2); cf.rotateY(-side * Math.PI / 2);
          b.add(CHAI, place(cf, x - side * (d / 2 - 0.28), gh / 2 - 0.05, zc + (w / 2 - 0.2 - cw / 2)));
          const rw = w - 0.56 - cw;
          recess(sh, rw, zc - (w / 2 - 0.28 - rw / 2));
          b.add(M.concrete, place(boxUV(RD, gh, 0.1, 3, 3), x - side * (d / 2 - RD / 2), gh / 2, zc + (w / 2 - 0.28 - cw)));
        } else {
          recess(sh, w - 0.56, zc);
        }
        // sign board above the shop
        const sg = SIGN[Math.floor(T.rnd() * SIGN.length)];
        const sgw = Math.min(w - 0.6, 5.5); const sgeo = new THREE.BoxGeometry(0.12, 0.95, sgw);
        // put the sign texture only on the road-facing side: use a plane
        const sp = new THREE.PlaneGeometry(sgw, 0.95); sp.rotateY(-side * Math.PI / 2);
        b.add(sg, place(sp, x - side * (d / 2 + 0.07), gh + 0.55, zc)); sgeo.dispose();
        // awning, sloping down toward the road
        if (T.rnd() < 0.75) {
          const aw = new THREE.PlaneGeometry(w - 0.5, 1.6); aw.rotateX(-Math.PI / 2); aw.rotateY(-side * Math.PI / 2);
          b.add(AWN[Math.floor(T.rnd() * AWN.length)], place(aw, x - side * (d / 2 + 0.75), gh - 0.45, zc, 0, 1, 1, 1, 0, side * 0.42));
        }
      } else {
        b.add(painted ? PAINT_WALL : fac, place(boxUV(w, gh, d, 3, 3), x, gh / 2, zc));
      }
      // roof slab + tanks
      b.add(M.roof, place(new THREE.BoxGeometry(w + 0.3, 0.3, d + 0.3), x, gh + H + 0.15, zc));
      if (T.rnd() < 0.7) waterTanks(b, x + side * 1.5, gh + H + 0.3, zc);
      // balcony slabs every floor on some buildings
      if (T.rnd() < 0.5) for (let f = 1; f <= floors; f++) b.add(M.concrete, place(new THREE.BoxGeometry(0.7, 0.14, w * 0.8), x - side * (d / 2 + 0.35), gh + f * fh - 0.07, zc));
      z -= w + (T.rnd() < 0.2 ? 0.8 + T.rnd() * 1.5 : 0.05);
    }
  }
  // v49 landmark every ~200 m in the bazaar: a zebra crossing with traffic signals and a little roadside shrine,
  // so the street has places you recognise instead of one endless repeat
  function junction(b, z) {
    const zb = new THREE.PlaneGeometry(7.4, 3.2); zb.rotateX(-Math.PI / 2); b.add(M.zebra, place(zb, 0, 0.011, z));
    for (const s of [-1, 1]) {
      const x = s * 4.85, zz = z + s * 1.9;
      b.add(M.signalPole, place(new THREE.CylinderGeometry(0.06, 0.07, 3.4, 8), x, 1.7, zz));
      b.add(M.signalBox, place(new THREE.BoxGeometry(0.34, 0.95, 0.3), x, 3.2, zz));
      for (let i = 0; i < 3; i++) { const l = new THREE.CircleGeometry(0.1, 12); l.rotateY(Math.PI); b.add([M.sigR, M.sigA, M.sigG][i], place(l, x, 3.5 - i * 0.29, zz + 0.16)) }
      // a white stop line before the crossing
      const sl = new THREE.PlaneGeometry(3.4, 0.25); sl.rotateX(-Math.PI / 2); b.add(M.stopLine, place(sl, s * 2.0, 0.012, z - s * 2.2));
    }
    // roadside shrine on the left footpath: plinth, little temple with a dome, saffron flag, marigolds
    const x = -7.4, zs = z - 4;
    b.add(M.concrete, place(new THREE.BoxGeometry(1.6, 0.5, 1.6), x, 0.43, zs));
    b.add(M.shrine, place(new THREE.BoxGeometry(1.1, 1.1, 1.1), x, 1.23, zs));
    b.add(M.shrineDark, place(new THREE.BoxGeometry(0.06, 0.7, 0.55), x + 0.53, 1.13, zs));
    b.add(M.shrine, place(new THREE.SphereGeometry(0.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), x, 1.78, zs));
    b.add(M.shrine, place(new THREE.ConeGeometry(0.12, 0.45, 8), x, 2.45, zs));
    b.add(M.signalPole, place(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 5), x, 2.9, zs));
    const fl = new THREE.PlaneGeometry(0.5, 0.32); fl.rotateY(Math.PI / 2); b.add(M.flag, place(fl, x, 3.3, zs - 0.25));
    for (let i = 0; i < 9; i++) b.add(M.marigold, place(new THREE.SphereGeometry(0.07, 6, 4), x + 0.56, 1.7 - Math.sin(i / 8 * Math.PI) * 0.18, zs - 0.4 + i * 0.1));
  }
  function sidewalk(b, z0, side, x0, x1, mat) {
    const w = x1 - x0, xc = side * (x0 + w / 2);
    b.add(mat, place(boxUV(w, 0.18, L, 2, 2), xc, 0.09, z0 - L / 2));
    b.add(M.curb, place(boxUV(0.28, 0.2, L, 2, 0.2), side * (x0 + 0.14), 0.1, z0 - L / 2));
  }

  // ---------- segments
  const segs = new Map();
  const roadGeo = new THREE.PlaneGeometry(9, L); roadGeo.rotateX(-Math.PI / 2);
  function buildSeg(k) {
    const g = new THREE.Group(); const b = new Bucket(); const bNoCast = new Bucket();
    const z0 = -k * L; const D = districtOf(k).id;
    const road = new THREE.Mesh(roadGeo, M.road); road.position.set(0, 0.005, z0 - L / 2); road.receiveShadow = true; g.add(road);
    // a couple of puddles (only shown in the rain), placed from the segment number so the layout never changes
    for (let i = 0; i < 3; i++) { const h = n => ((Math.sin(n) * 43758.5453) % 1 + 1) % 1, a = h(k * 12.9 + i * 78.2), c = h(k * 4.1 + i * 9.7);
      const pd = new THREE.Mesh(puddleGeo, M.puddle); pd.position.set((a - 0.5) * 8, 0.012, z0 - 3 - c * (L - 6)); pd.scale.set(0.5 + c * 0.9, 1, 0.4 + a * 0.6); pd.rotation.y = a * 6; pd.receiveShadow = true; pd.matrixAutoUpdate = false; pd.updateMatrix(); g.add(pd) }
    if (D === 'bazaar') {
      sidewalk(b, z0, -1, 4.5, 8.2, M.pave); sidewalk(b, z0, 1, 4.5, 8.2, M.pave);
      buildings(b, z0, -1, { x: 8.2, floors: [2, 4], shops: true });
      buildings(b, z0, 1, { x: 8.2, floors: [2, 5], shops: true });
      for (const s of [-1, 1]) lamp(b, s * 5.2, z0 - (s > 0 ? 7 : 22), s);
      if (T.rnd() < 0.5) tree(b, (T.rnd() < .5 ? -1 : 1) * 6.4, z0 - 4 - T.rnd() * 20, 0.9, T.rnd() < 0.4 ? 1 : 0);
      for (const sd of [-1, 1]) {
        let z = z0 - 2 - T.rnd() * 4;
        while (z > z0 - L + 2) { const n = 1 + Math.floor(T.rnd() * 3); for (let i = 0; i < n; i++) scooter(b, sd * 5.2, z - i * 0.8, -sd * 0.5 + (T.rnd() - .5) * 0.15); z -= n * 0.75 + 4 + T.rnd() * 8 }
      }
      if (T.rnd() < 0.45) stall(b, (T.rnd() < .5 ? -1 : 1) * 7.2, z0 - 8 - T.rnd() * 14, Math.PI / 2);
      if (T.rnd() < 0.5) pot(b, (T.rnd() < .5 ? -1 : 1) * 7.8, z0 - T.rnd() * L);
      if (k % 7 === 3) junction(b, z0 - 14);
    } else if (D === 'sea') {
      sidewalk(b, z0, -1, 4.5, 13, M.paveSea); sidewalk(b, z0, 1, 4.5, 7.6, M.pave);
      // railing along the promenade, then rocks and the sea
      b.add(M.rail, place(new THREE.BoxGeometry(0.08, 0.08, L), -12.8, 1.15, z0 - L / 2));
      b.add(M.rail, place(new THREE.BoxGeometry(0.06, 0.06, L), -12.8, 0.7, z0 - L / 2));
      for (let z = 0; z < L; z += 2.5) b.add(M.rail, place(new THREE.BoxGeometry(0.1, 1.0, 0.1), -12.8, 0.68, z0 - z));
      for (let i = 0; i < 8; i++) b.add(M.rock, place(new THREE.DodecahedronGeometry(0.8 + T.rnd() * 0.8, 0), -14.2 - T.rnd() * 2, -0.4, z0 - T.rnd() * L, T.rnd() * 3, 1, 0.7, 1));
      const seaG = new THREE.PlaneGeometry(140, L); seaG.rotateX(-Math.PI / 2);
      const uv = seaG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 14, uv.getY(i) * 3);
      bNoCast.add(M.sea, place(seaG, -14 - 70, -0.55, z0 - L / 2));
      for (const z of [6, 21]) palm(b, -9.5, z0 - z - T.rnd() * 3);
      if (T.rnd() < 0.6) { b.add(M.bench, place(new THREE.BoxGeometry(0.5, 0.08, 2), -11.6, 0.62, z0 - 13)); b.add(M.pole, place(new THREE.BoxGeometry(0.4, 0.45, 1.8), -11.6, 0.4, z0 - 13)) }
      lamp(b, -5.2, z0 - 14, -1);
      if (T.rnd() < 0.4) stall(b, -10.5, z0 - 6 - T.rnd() * 16, -Math.PI / 2);
      for (let i = 0; i < 2; i++) if (T.rnd() < 0.6) scooter(b, 5.2, z0 - 4 - T.rnd() * 22, -0.5);
      buildings(b, z0, 1, { x: 7.6, floors: [3, 6], shops: false });
      tree(b, 6.4, z0 - 10 - T.rnd() * 10, 0.9);
    } else {
      // park: grass, low walls, hedges, lots of trees
      for (const s of [-1, 1]) {
        sidewalk(b, z0, s, 4.5, 6.8, M.pave);
        b.add(M.grass, place(boxUV(16, 0.1, L, 4, 4), s * 14.8, 0.05, z0 - L / 2));
        b.add(M.wallLow, place(new THREE.BoxGeometry(0.35, 0.6, L), s * 6.95, 0.3, z0 - L / 2));
        b.add(M.hedge, place(boxUV(0.8, 0.8, L, 2, 2), s * 7.6, 0.4, z0 - L / 2));
        for (let i = 0; i < 4; i++) tree(b, s * (9 + T.rnd() * 8), z0 - i * 7.5 - T.rnd() * 5, 1.1 + T.rnd() * 0.4, T.rnd() < 0.3 ? 1 : 0);
        lamp(b, s * 5.4, z0 - (s > 0 ? 5 : 20), s);
      }
      if (T.rnd() < 0.5) buildings(b, z0, T.rnd() < 0.5 ? -1 : 1, { x: 24, floors: [5, 8], shops: false });
      for (const sd of [-1, 1]) if (T.rnd() < 0.5) { b.add(M.bench, place(new THREE.BoxGeometry(0.5, 0.08, 1.8), sd * 6.2, 0.6, z0 - 12)); b.add(M.pole, place(new THREE.BoxGeometry(0.4, 0.42, 1.6), sd * 6.2, 0.37, z0 - 12)) }
    }
    if (k % 6 === 4) zebra(bNoCast, z0 - 10);
    b.build(g, Q > 0); bNoCast.build(g, false);
    // overhead wires (bazaar + sea right side)
    if (D !== 'park') {
      const pts = []; const px = 7.4, py = 6.2;
      for (const off of [0, -0.4, 0.4]) {
        for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector3(px + off * 0.5, py + off - Math.sin(t * Math.PI) * 0.55, z0 - t * L)) }
      }
      const wg = new THREE.BufferGeometry().setFromPoints(pts.flatMap((p, i) => (i % 13 === 12) ? [] : [p, pts[i + 1]]));
      g.add(new THREE.LineSegments(wg, M.wire));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 7, 6), M.pole); pole.position.set(px, 3.5, z0); pole.castShadow = Q > 0; g.add(pole);
      if (D === 'bazaar') {
        // wires across the street to the other side
        const cross = []; for (let i = 0; i <= 14; i++) { const t = i / 14; cross.push(new THREE.Vector3(px - t * 14.8, py - Math.sin(t * Math.PI) * 0.9, z0)) }
        g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(cross), M.wire));
      }
    }
    // festive bunting across the bazaar now and then
    if (D === 'bazaar' && k % 3 === 0) g.add(bunting(z0 - 15));
    scene.add(g);
    return g;
  }
  const buntMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  function bunting(z) {
    const pos = [], col = []; const C = ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#8e44ad', '#ffffff', '#3a86ff'].map(c => new THREE.Color(c));
    for (const off of [0, 1.6]) {
      const n = 26; for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 0.8) / n; const X = t => -7.5 + t * 15, Y = t => 6.4 - off * 0.3 - Math.sin(t * Math.PI) * 1.1;
        const tm = (t0 + t1) / 2; const c = C[(i + (off ? 3 : 0)) % C.length];
        pos.push(X(t0), Y(t0), z - off, X(t1), Y(t1), z - off, X(tm), Y(tm) - 0.55, z - off);
        for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, buntMat); return m;
  }
  function dropSeg(k) {
    const g = segs.get(k); if (!g) return;
    scene.remove(g);
    g.traverse(o => { if (o.geometry && o.geometry !== roadGeo && o.geometry !== puddleGeo) o.geometry.dispose() });
    segs.delete(k);
  }

  // a few birds wheeling over the street
  const birds = new THREE.Group(); scene.add(birds);
  const birdM = new THREE.MeshBasicMaterial({ color: '#2a2a30', side: THREE.DoubleSide, fog: true });
  const birdList = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(18), 3));
    const m = new THREE.Mesh(g, birdM); m.frustumCulled = false; birds.add(m);
    birdList.push({ m, a: T.rnd() * 6.28, r: 8 + T.rnd() * 10, h: 16 + T.rnd() * 8, sp: 0.25 + T.rnd() * 0.2, ph: T.rnd() * 6, cz: -40 - T.rnd() * 60 });
  }
  function flap(bd, t) {
    const p = bd.m.geometry.attributes.position, w = Math.sin(t * 9 + bd.ph) * 0.35;
    // two wings: body point at 0, tips at +/-0.6
    p.setXYZ(0, 0, 0, 0.12); p.setXYZ(1, 0, 0, -0.12); p.setXYZ(2, -0.6, w, 0);
    p.setXYZ(3, 0, 0, 0.12); p.setXYZ(4, 0, 0, -0.12); p.setXYZ(5, 0.6, w, 0);
    p.needsUpdate = true;
  }
  const PRE = {
    dawn:    { top: '#3d5a8f', mid: '#c49ab0', hor: '#ffb98a', fog: '#e2b39c', hs: '#b8c4e8', hg: '#6a5a55', hi: 0.95, sc: '#ffb47a', si: 1.6, sy: 12, sx: -30, exp: 0.98, night: 0.45, cloud: '#ffd2bf', stars: 0.25, pano: 0.95, pt: '#ffffff' },
    morning: { top: '#5b8fd6', mid: '#a9cbe8', hor: '#f6d9bd', fog: '#efd8c2', hs: '#d4e6ff', hg: '#8a7764', hi: 1.25, sc: '#ffe1b5', si: 2.4, sy: 34, sx: -26, exp: 1.0, night: 0, cloud: '#fff7ee', stars: 0, pano: 0.8, pt: '#e4ecff' },
    noon:    { top: '#3f7fd8', mid: '#9cc8ee', hor: '#e3eef5', fog: '#dde8ef', hs: '#dcecff', hg: '#8f8577', hi: 1.3, sc: '#fff6e6', si: 2.7, sy: 62, sx: -12, exp: 0.98, night: 0, cloud: '#ffffff', stars: 0, pano: 0.5, pt: '#d4e4ff' },
    evening: { top: '#4f6fb8', mid: '#e0a9a0', hor: '#ffc58f', fog: '#efc3a2', hs: '#e6d0d8', hg: '#7a6656', hi: 1.1, sc: '#ffb070', si: 2.1, sy: 16, sx: 28, exp: 1.0, night: 0.15, cloud: '#ffd9c0', stars: 0, pano: 0.85, pt: '#ffe0c4' },
    dusk:    { top: '#232d5c', mid: '#7b5a8c', hor: '#ff8f6a', fog: '#8c6a82', hs: '#9096c6', hg: '#4a3c40', hi: 0.85, sc: '#ff8a5a', si: 0.9, sy: 7, sx: 30, exp: 1.08, night: 0.8, cloud: '#c98a8a', stars: 0.35, pano: 0.55, pt: '#a07890' },
    night:   { top: '#060a1c', mid: '#0f1838', hor: '#28335a', fog: '#1b2342', hs: '#5f72b0', hg: '#2c2834', hi: 0.55, sc: '#a8bcff', si: 0.5, sy: 42, sx: -20, exp: 1.2, night: 1, cloud: '#2a3150', stars: 1, pano: 0, pt: '#20263e' },
  };
  const WX = {
    clear:   { grey: 0, dark: 0, sun: 1, fog: 1, rain: 0, cloud: 0.35, lamps: 0 },
    cloudy:  { grey: 0.45, dark: 0.08, sun: 0.45, fog: 0.85, rain: 0, cloud: 0.85, lamps: 0.1 },
    drizzle: { grey: 0.6, dark: 0.15, sun: 0.3, fog: 0.7, rain: 0.5, cloud: 1, lamps: 0.25 },
    rain:    { grey: 0.72, dark: 0.25, sun: 0.18, fog: 0.55, rain: 1, cloud: 1, lamps: 0.4 },
    storm:   { grey: 0.82, dark: 0.4, sun: 0.1, fog: 0.5, rain: 1.5, cloud: 1, lamps: 0.55 },
    fog:     { grey: 0.6, dark: 0.05, sun: 0.4, fog: 0.3, rain: 0, cloud: 1, lamps: 0.3 },
  };
  const fogNear = Q < 2 ? 50 : 70, fogFar = Q < 2 ? 200 : 255;
  const C = c => new THREE.Color(c), grey = new THREE.Color();
  function applySky(time, wx) {
    const p = PRE[time] || PRE.morning, w = WX[wx] || WX.clear;
    // overcast: colours go grey (darker for rain), keeping how bright the time of day is
    const g = (c, k = 1) => { const col = C(c); const l = col.getHSL({}).l; grey.setHSL(0.6, 0.06, Math.max(0.04, l * (1 - w.dark) * (wx === 'fog' ? 1.08 : 1))); return col.lerp(grey, Math.min(1, w.grey * k)) };
    const u = skyMat.uniforms;
    u.top.value.copy(g(p.top)); u.mid.value.copy(g(p.mid)); u.hor.value.copy(g(p.hor, 0.9));
    u.panoAmt.value = p.pano * (1 - Math.min(1, w.grey * 1.15)); u.panoTint.value.copy(C(p.pt));
    u.cloud.value.copy(g(p.cloud, 0.7)); u.cloudAmt.value = w.cloud; u.stars.value = p.stars * (1 - Math.min(1, w.grey * 1.4)); u.flash.value = 0;
    const fc = g(p.fog, 0.95);
    scene.fog.color.copy(fc); scene.background.copy(fc);
    scene.fog.near = fogNear * (wx === 'fog' ? 0.2 : w.fog); scene.fog.far = fogFar * (wx === 'fog' ? 0.38 : Math.max(0.55, w.fog));
    hemi.color.copy(g(p.hs, 0.6)); hemi.groundColor.copy(C(p.hg)); hemi.intensity = baseHemi = p.hi * (1 - w.dark * 0.35);
    sun.color.copy(C(p.sc)); sun.intensity = p.si * w.sun; sunY = p.sy; sunX = p.sx;
    sun.castShadow = Q > 0 && sun.intensity > 0.6;
    // street lights, lit shop signs and windows after dark (and on dark rainy days)
    const night = Math.min(1, p.night + w.lamps * (1 - p.night));
    M.pool.opacity = night * 0.5; M.halo.opacity = night * 0.85;
    M.pool.visible = M.halo.visible = night > 0.05;
    for (const m of SIGN) m.emissiveIntensity = 0.08 + night * 0.55;
    for (const m of SHOP) m.emissiveIntensity = 0.06 + night * 0.5;
    FAC.forEach((m, i) => {
      const on = night > 0.3; if (on && !m.userData.glow) { m.userData.glow = T.facadeGlow(i); m.userData.glow.repeat.copy(m.map.repeat) }
      if (!!m.emissiveMap !== on) { m.emissiveMap = on ? m.userData.glow : null; m.needsUpdate = true }
      m.emissive.set(on ? '#ffffff' : '#000000'); m.emissiveIntensity = on ? 0.35 + night * 0.65 : 0;
    });
    nightLamp.intensity = night * 30;
    // wet road: a little darker in the rain
    M.road.color.copy(roadCol).multiplyScalar(w.rain ? 0.72 : 1);
    M.pave.color.copy(roadCol).multiplyScalar(w.rain ? 0.82 : 1);
    M.road.roughness = w.rain ? 0.32 : 0.92; M.pave.roughness = w.rain ? 0.45 : 0.95;
    M.road.envMapIntensity = M.pave.envMapIntensity = w.rain ? 1.8 : 1;
    M.puddle.visible = w.rain > 0;

    rainK = w.rain; storm = wx === 'storm'; rain.visible = rainK > 0; flashT = 0; nextFlash = 4;
    rainMat.opacity = (p.night > 0.6 ? 0.32 : 0.5) * Math.min(1, 0.55 + rainK * 0.45);
    const n = Math.round(RN * Math.min(1, rainK / 1.5 + 0.33)); rainGeo.setDrawRange(0, n * 2);
    wet = w.rain;
    return { night, bloom: 0.08 + night * 0.1, wet: w.rain, exposure: p.exp, envI: 0.55 * (0.35 + 0.65 * (1 - p.night)) * (1 - w.dark * 0.5), sunCol: C(p.sc), sunI: p.si * w.sun };
  }

  let t = 0;
  return {
    M, sun, sky, segs, panoReady,
    update(pz, camPos, dt) {
      t += dt; skyMat.uniforms.time.value = t;
      const k0 = Math.floor(-pz / L) - 1;
      for (const k of [...segs.keys()]) if (k < k0 || k > k0 + NSEG + 1) dropSeg(k);
      // build at most two new segments per frame to avoid hitches
      let built = 0;
      for (let k = k0; k <= k0 + NSEG + 1 && built < 2; k++) if (!segs.has(k)) { segs.set(k, buildSeg(k)); built++ }
      sky.position.copy(camPos);
      ground.position.z = pz - 60; groundT.offset.y = (pz - 60) / 4;
      // follow the runner in whole shadow-map texels, so shadow edges don't shimmer as we move
      _so.set(sunX, sunY, 52); _sf.copy(_so).normalize(); _sr.crossVectors(_up, _sf).normalize(); _su.crossVectors(_sf, _sr);
      _st.set(0, 0, pz - 22);
      if (sun.castShadow) {
        const c = sun.shadow.camera, n = sun.shadow.mapSize.x, tx = (c.right - c.left) / n, ty = (c.top - c.bottom) / n;
        const a = Math.round(_st.dot(_sr) / tx) * tx, b = Math.round(_st.dot(_su) / ty) * ty, f = _st.dot(_sf);
        _st.copy(_sr).multiplyScalar(a).addScaledVector(_su, b).addScaledVector(_sf, f);
      }
      sun.target.position.copy(_st); sun.position.copy(_st).add(_so);
      nightLamp.position.set(0, 5.5, pz - 7);
      if (rain.visible) {
        rain.position.set(camPos.x, 0, camPos.z);
        const a = rainGeo.attributes.position.array;
        for (let i = 0; i < RN; i++) {
          const o = i * 6, d = rv[i] * dt * (storm ? 1.25 : 1);
          let y = a[o + 1] - d; if (y < -0.5) y += 18.5;
          a[o + 1] = y; a[o + 4] = y + (storm ? 0.9 : 0.7);
          a[o + 3] = a[o] + (storm ? 0.18 : 0.05);
        }
        rainGeo.attributes.position.needsUpdate = true;
      }
      if (rain.visible) for (const sp of splashes) {
        if (sp.t <= 0) { if (Math.random() < dt * 9 * rainK) { sp.t = 0.38; sp.m.visible = true; sp.m.position.set((Math.random() - 0.5) * 12, 0.03, pz - 1.5 - Math.random() * 22) } else continue }
        sp.t -= dt; const k = 1 - sp.t / 0.38; sp.m.scale.setScalar(0.08 + k * 0.42); sp.m.material.opacity = (1 - k) * 0.7; if (sp.t <= 0) sp.m.visible = false;
      }
      else if (splashes[0].m.visible || splashes.some(s => s.m.visible)) splashes.forEach(s => { s.m.visible = false; s.t = 0 });
      // a storm flashes now and then (silent: no thunder rumble)
      if (storm) {
        nextFlash -= dt;
        if (nextFlash <= 0) { flashT = 0.32; nextFlash = 7 + T.rnd() * 9 }
        if (flashT > 0) { flashT -= dt; const f = flashT > 0.2 || (flashT < 0.12 && flashT > 0.04) ? 1 : 0; skyMat.uniforms.flash.value = f * 0.8; hemi.intensity = baseHemi * (1 + f * 1.6) }
        else { skyMat.uniforms.flash.value = 0; hemi.intensity = baseHemi }
      }
      for (const bd of birdList) { bd.a += bd.sp * dt; flap(bd, t); bd.m.position.set(Math.cos(bd.a) * bd.r, bd.h + Math.sin(bd.a * 2) * 1.5, pz + bd.cz + Math.sin(bd.a) * bd.r); bd.m.rotation.y = -bd.a }
      M.sea.map.offset.x = t * 0.012; M.sea.map.offset.y = Math.sin(t * 0.3) * 0.01;
    },
    // time of day and weather; returns what the renderer needs (exposure, env light)
    setSky(time, wx) { return applySky(time, wx) },
    prebuild(pz) { for (let i = 0; i < 6; i++) this.update(pz, new THREE.Vector3(0, 3, pz), 0) },
    reset() { for (const k of [...segs.keys()]) dropSeg(k) },
  };
}
