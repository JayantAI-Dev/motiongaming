// The club: an outdoor hard court in a hill-station club at late afternoon. Acrylic court with
// grain, a sagging net with real mesh, chain-link fence and windscreens, umpire chair, benches,
// pine and broadleaf trees, misty hills and a soft sky. Lit by a low, warm sun (no glare).
import * as THREE from 'three';
import { C } from './physics.js?v=1';

const rnd = (a, b) => a + Math.random() * (b - a);
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }
function tex(c, rep, srgb = true) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]) }
  t.anisotropy = 8; return t;
}
// merge non-indexed copies of geometries (positions, normals, optional per-geometry colour)
export function merge(list) {
  const parts = list.map(({ g, color }) => { const n = g.index ? g.toNonIndexed() : g; return { n, color } });
  let count = 0; for (const p of parts) count += p.n.attributes.position.count;
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3);
  let o = 0;
  for (const { n, color } of parts) {
    pos.set(n.attributes.position.array, o * 3); nor.set(n.attributes.normal.array, o * 3);
    const c = new THREE.Color(color || '#ffffff');
    for (let i = 0; i < n.attributes.position.count; i++) col.set([c.r, c.g, c.b], (o + i) * 3);
    o += n.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0, s = null) => {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), s || new THREE.Vector3(1, 1, 1));
  return g.clone().applyMatrix4(m);
};

// ---------- textures
function courtTexture(hi) {
  // 18.3 m (x) by 36.6 m (z) area, the court in the middle
  const W = hi ? 2048 : 1024, H = W * 2, ppm = W / 18.3;
  const [c, g] = canvas(W, H);
  const X = x => (x + 9.15) * ppm, Z = z => (z + 18.3) * ppm;
  g.fillStyle = '#3b6b55'; g.fillRect(0, 0, W, H); // run-off, deep green
  g.fillStyle = '#2b587e'; g.fillRect(X(-C.WD - 0.06), Z(-C.L - 0.06), (2 * C.WD + 0.12) * ppm, (2 * C.L + 0.12) * ppm); // playing area, club blue
  // acrylic grain: fine sand speckle and slight cloudiness
  const img = g.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 16; d[i] += n; d[i + 1] += n; d[i + 2] += n }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},0.014)`; g.beginPath(); g.ellipse(rnd(0, W), rnd(0, H), rnd(20, 120) * ppm / 28, rnd(20, 120) * ppm / 28, rnd(0, 3), 0, 7); g.fill() }
  // scuffs where players stand: behind the baselines
  for (const s of [-1, 1]) for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(210,215,220,0.035)'; g.beginPath(); g.ellipse(X(rnd(-3, 3)), Z(s * rnd(11.4, 13.4)), rnd(4, 14), rnd(2, 6), rnd(0, 3), 0, 7); g.fill() }
  // lines (5 cm, baselines 10 cm)
  g.fillStyle = '#f2f2ec';
  const line = (x1, z1, x2, z2, w = 0.05) => {
    if (x1 === x2) g.fillRect(X(x1) - w * ppm / 2, Z(Math.min(z1, z2)), w * ppm, Math.abs(z2 - z1) * ppm);
    else g.fillRect(X(Math.min(x1, x2)), Z(z1) - w * ppm / 2, Math.abs(x2 - x1) * ppm, w * ppm);
  };
  for (const s of [-1, 1]) {
    line(-C.WD, s * C.L, C.WD, s * C.L, 0.1);
    line(s * C.WD, -C.L, s * C.WD, C.L); line(s * C.WS, -C.L, s * C.WS, C.L);
    line(-C.WS, s * C.SVC, C.WS, s * C.SVC);
    line(0, s * C.L, 0, s * (C.L - 0.1), 0.05); // centre mark
  }
  line(0, -C.SVC, 0, C.SVC);
  // the club name painted behind each baseline
  g.save(); g.fillStyle = 'rgba(240,240,232,0.55)'; g.font = `700 ${Math.round(0.9 * ppm)}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('RALLY  CLUB', X(0), Z(15.6)); g.translate(X(0), Z(-15.6)); g.rotate(Math.PI); g.fillText('RALLY  CLUB', 0, 0); g.restore();
  const t = tex(c); return t;
}
function grainBump() {
  const [c, g] = canvas(256, 256); const img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) { const v = 128 + (Math.random() - 0.5) * 120; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255 }
  g.putImageData(img, 0, 0); return tex(c, [60, 120], false);
}
function netTexture() {
  const [c, g] = canvas(256, 256); g.clearRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(20,22,24,1)'; g.lineWidth = 7;
  for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke() }
  return tex(c, [12.8 / 0.045 / 4, 1 / 0.045 / 4]);
}
function chainTexture() {
  const [c, g] = canvas(128, 128); g.clearRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(70,82,80,1)'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 64); g.lineTo(64, 0); g.lineTo(128, 64); g.lineTo(64, 128); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(-64, 64); g.lineTo(0, 0); g.moveTo(128, 0); g.lineTo(192, 64); g.stroke();
  return tex(c, [1, 1]);
}
function windscreenTexture(text) {
  const [c, g] = canvas(1024, 128);
  g.fillStyle = '#1d3a33'; g.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 1024; i += 3) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(i, 0, 1, 128) }
  if (text) { g.fillStyle = 'rgba(214,236,228,0.8)'; g.font = '600 46px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 66) }
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, 6, 1024, 3); g.fillRect(0, 119, 1024, 3);
  return tex(c);
}
function grassTexture() {
  const [c, g] = canvas(512, 512); g.fillStyle = '#4a6a37'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 24000; i++) { const l = rnd(-22, 22); g.fillStyle = `rgb(${74 + l},${106 + l * 1.1},${55 + l * 0.6})`; g.fillRect(rnd(0, 512), rnd(0, 512), 1.5, rnd(2, 5)) }
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(60,50,30,0.08)'; g.beginPath(); g.ellipse(rnd(0, 512), rnd(0, 512), rnd(20, 70), rnd(20, 70), 0, 0, 7); g.fill() }
  return tex(c, [40, 40]);
}
function paverTexture() {
  const [c, g] = canvas(256, 256); g.fillStyle = '#7d7a72'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 64) { const o = (y / 32) % 2 ? 32 : 0, l = rnd(-12, 12); g.fillStyle = `rgb(${128 + l},${124 + l},${116 + l})`; g.fillRect(x + o + 2, y + 2, 60, 28) }
  return tex(c, [24, 24]);
}

// ---------- sky (shader dome) used both as background and to light the scene
function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { sunDir: { value: new THREE.Vector3() } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `varying vec3 vD; uniform vec3 sunDir;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
      void main(){
        vec3 d = normalize(vD); float y = max(d.y, 0.);
        vec3 zen = vec3(0.30,0.48,0.72), hor = vec3(0.86,0.84,0.78), low = vec3(0.70,0.73,0.72);
        vec3 col = mix(hor, zen, pow(y, 0.55));
        col = mix(low, col, smoothstep(-0.05, 0.04, d.y));
        float sd = max(dot(d, sunDir), 0.);
        col += vec3(1.0,0.82,0.55) * (pow(sd, 8.) * 0.22 + pow(sd, 400.) * 0.9);
        // soft high clouds
        vec2 uv = d.xz / (d.y + 0.18) * 1.6;
        float c = smoothstep(0.52, 0.85, fbm(uv + vec2(3.1, 1.7)));
        vec3 cc = mix(vec3(0.95,0.93,0.9), vec3(1.0,0.86,0.68), pow(sd, 3.));
        col = mix(col, cc, c * 0.65 * smoothstep(0.02, 0.2, d.y));
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), mat); m.frustumCulled = false; m.renderOrder = -1;
  return m;
}

// ---------- trees
function pineGeo() {
  const parts = [{ g: at(new THREE.CylinderGeometry(0.12, 0.22, 3.2, 7), 0, 1.6, 0), color: '#4a3526' }];
  for (let i = 0; i < 6; i++) {
    const r = 2.1 - i * 0.3, y = 2.2 + i * 1.15;
    const cone = new THREE.ConeGeometry(r, 2.1, 9, 2); const p = cone.attributes.position;
    for (let k = 0; k < p.count; k++) { const s = 1 + (Math.random() - 0.5) * 0.25; p.setX(k, p.getX(k) * s); p.setZ(k, p.getZ(k) * s) }
    cone.computeVertexNormals();
    parts.push({ g: at(cone, 0, y, 0, 0, Math.random() * 3), color: i % 2 ? '#2b4a33' : '#30523a' });
  }
  return merge(parts);
}
function broadGeo() {
  const parts = [{ g: at(new THREE.CylinderGeometry(0.16, 0.26, 3, 7), 0, 1.5, 0), color: '#54402e' }];
  for (let i = 0; i < 7; i++) {
    // a lumpy leaf mass with smooth (spherical) normals so it reads as foliage, not facets
    const ico = new THREE.SphereGeometry(rnd(1.3, 2.0), 18, 12); const p = ico.attributes.position, nn = ico.attributes.normal;
    const ph = rnd(0, 6);
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const s = 1 + 0.12 * Math.sin(x * 3.1 + ph) * Math.cos(z * 2.7 + y * 2.3) + 0.06 * Math.sin(y * 7 + x * 5); p.setXYZ(k, x * s, y * s * 0.85, z * s); nn.setXYZ(k, x, y * 1.15, z) }
    { const v = new THREE.Vector3(); for (let k = 0; k < nn.count; k++) { v.fromBufferAttribute(nn, k).normalize(); nn.setXYZ(k, v.x, v.y, v.z) } }
    parts.push({ g: at(ico, rnd(-1.4, 1.4), rnd(3.6, 5.4), rnd(-1.4, 1.4)), color: ['#47683a', '#3e5f35', '#55743f', '#4b6b3c'][i % 4] });
  }
  return merge(parts);
}

export function buildWorld(scene, renderer, Q) {
  const hi = Q >= 2;
  // sun low in the west, behind and to the left of the near court: long, soft shadows across the court
  const sunDir = new THREE.Vector3(-0.55, 0.52, 0.42).normalize();
  const sky = makeSky(); sky.material.uniforms.sunDir.value.copy(sunDir); scene.add(sky);
  // image-based light from the same sky
  {
    const pm = new THREE.PMREMGenerator(renderer), s2 = new THREE.Scene(); const sk2 = makeSky(); sk2.material.uniforms.sunDir.value.copy(sunDir); s2.add(sk2);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 24), new THREE.MeshBasicMaterial({ color: '#4c5a46' })); ground.rotation.x = -Math.PI / 2; ground.position.y = -2; s2.add(ground);
    scene.environment = pm.fromScene(s2, 0.02).texture; scene.environmentIntensity = 0.55; pm.dispose();
  }
  scene.fog = new THREE.Fog('#b9c2bd', 70, 420);
  const hemi = new THREE.HemisphereLight('#cfe0f0', '#56604a', 0.55); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0dc', 2.3);
  sun.position.copy(sunDir).multiplyScalar(40); sun.castShadow = Q > 0;
  sun.shadow.mapSize.set(hi ? 4096 : 2048, hi ? 4096 : 2048);
  const sc = sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 5; sc.far = 100;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
  scene.add(sun); scene.add(sun.target);

  // ground beyond the court: grass, then a paved walk around the fence
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.95 }));
  grass.rotation.x = -Math.PI / 2; grass.position.y = -0.04; grass.receiveShadow = true; scene.add(grass);
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(26, 44), new THREE.MeshStandardMaterial({ map: paverTexture(), roughness: 0.9 }));
  walk.rotation.x = -Math.PI / 2; walk.position.y = -0.02; walk.receiveShadow = true; scene.add(walk);
  // the court slab
  const courtMat = new THREE.MeshStandardMaterial({ map: courtTexture(hi), roughness: 0.82, bumpMap: grainBump(), bumpScale: 0.35 });
  const court = new THREE.Mesh(new THREE.PlaneGeometry(18.3, 36.6), courtMat); court.rotation.x = -Math.PI / 2; court.receiveShadow = true; scene.add(court);

  // net
  {
    const g = new THREE.PlaneGeometry(12.8, 1, 64, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), top = p.getY(i) > 0, u = Math.abs(x) / 6.4;
      const h = C.NET_C + (C.NET_P - C.NET_C) * u * u;
      p.setY(i, top ? h : 0.02); p.setZ(i, top ? 0 : 0.0);
    }
    g.computeVertexNormals();
    const net = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: netTexture(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9, color: '#cfd2d4' }));
    net.castShadow = true; scene.add(net);
    const pts = []; for (let i = 0; i <= 48; i++) { const x = -6.4 + i * 12.8 / 48, u = Math.abs(x) / 6.4; pts.push(new THREE.Vector3(x, C.NET_C + (C.NET_P - C.NET_C) * u * u - 0.025, 0)) }
    const tape = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.03, 6), new THREE.MeshStandardMaterial({ color: '#f4f4ee', roughness: 0.7 }));
    tape.scale.set(1, 1, 0.5); tape.castShadow = true; scene.add(tape);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, C.NET_C, 0.012), new THREE.MeshStandardMaterial({ color: '#f4f4ee', roughness: 0.7 })); strap.position.y = C.NET_C / 2; scene.add(strap);
    const postM = new THREE.MeshStandardMaterial({ color: '#21392f', roughness: 0.45, metalness: 0.6 });
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.1, 14), postM); post.position.set(s * 6.42, 0.55, 0); post.castShadow = true; scene.add(post);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), postM); cap.position.set(s * 6.42, 1.1, 0); scene.add(cap);
      if (s < 0) { const crank = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.05), postM); crank.position.set(-6.42, 0.9, 0.06); scene.add(crank) }
    }
  }

  // fence with windscreens
  {
    const FX = 10.2, FZ = 19.4, H = 3.6;
    const chain = chainTexture();
    const fenceM = new THREE.MeshStandardMaterial({ map: chain, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.5 });
    const postM = new THREE.MeshStandardMaterial({ color: '#2a3330', roughness: 0.5, metalness: 0.6 });
    const side = (len, x, z, ry, label) => {
      const t = chain.clone(); t.repeat.set(len / 0.07, H / 0.07); t.needsUpdate = true;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(len, H), fenceM.clone()); f.material.map = t; f.position.set(x, H / 2, z); f.rotation.y = ry; scene.add(f);
      const ws = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.9), new THREE.MeshStandardMaterial({ map: windscreenTexture(label), roughness: 0.95, side: THREE.DoubleSide }));
      ws.material.map.repeat.set(Math.max(1, Math.round(len / 12)), 1); ws.material.map.wrapS = THREE.RepeatWrapping;
      ws.position.set(x, 0.98, z); ws.rotation.y = ry; ws.receiveShadow = true; scene.add(ws);
      const n = Math.round(len / 3.2);
      for (let i = 0; i <= n; i++) {
        const u = -len / 2 + i * len / n; const px = x + Math.cos(ry) * u, pz = z - Math.sin(ry) * u;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, H + 0.05, 8), postM); p.position.set(px, H / 2, pz); p.castShadow = true; scene.add(p);
      }
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 8), postM); rail.rotation.z = Math.PI / 2; rail.rotation.y = ry; rail.position.set(x, H, z); scene.add(rail);
    };
    side(2 * FX, 0, -FZ, 0, 'RALLY CLUB  ·  EST. 1952');
    side(2 * FX, 0, FZ, Math.PI, 'RALLY CLUB  ·  EST. 1952');
    side(2 * FZ, -FX, 0, Math.PI / 2, ''); side(2 * FZ, FX, 0, -Math.PI / 2, '');
  }

  // umpire chair, benches, ball basket, light towers
  {
    const wood = new THREE.MeshStandardMaterial({ color: '#8a6446', roughness: 0.7 });
    const metal = new THREE.MeshStandardMaterial({ color: '#2b3a36', roughness: 0.45, metalness: 0.7 });
    const white = new THREE.MeshStandardMaterial({ color: '#e8e8e2', roughness: 0.6 });
    const add = (g, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; o.receiveShadow = true; scene.add(o); return o };
    // umpire chair (left of the net)
    const ux = -7.3;
    for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) { const l = add(new THREE.CylinderGeometry(0.03, 0.035, 2.0, 8), metal, ux + dx * 0.8, 1.0, dz * 0.8); l.rotation.set(dz * 0.12, 0, -dx * 0.12) }
    add(new THREE.BoxGeometry(0.8, 0.06, 0.7), wood, ux, 2.0, 0); add(new THREE.BoxGeometry(0.06, 0.6, 0.7), wood, ux - 0.37, 2.33, 0);
    for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.06, 0.03, 0.5), metal, ux + 0.42, 0.35 + i * 0.36, 0);
    add(new THREE.BoxGeometry(0.62, 0.36, 0.7), new THREE.MeshStandardMaterial({ color: '#1d3a33', roughness: 0.8 }), ux + 0.05, 1.78, 0);
    // benches either side of the umpire chair, with towels and bottles
    for (const s of [-1, 1]) {
      const bx = -8.6, bz = s * 2.2;
      add(new THREE.BoxGeometry(0.5, 0.05, 1.8), wood, bx, 0.46, bz);
      add(new THREE.BoxGeometry(0.06, 0.45, 1.8), wood, bx - 0.24, 0.72, bz);
      for (const e of [-0.8, 0.8]) add(new THREE.BoxGeometry(0.46, 0.44, 0.05), metal, bx, 0.22, bz + e);
      add(new THREE.BoxGeometry(0.36, 0.03, 0.5), new THREE.MeshStandardMaterial({ color: s > 0 ? '#5fd6c8' : '#e9e6dc', roughness: 1 }), bx + 0.02, 0.5, bz - 0.4);
      for (let i = 0; i < 2; i++) add(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 12), new THREE.MeshPhysicalMaterial({ color: '#cfe8ff', roughness: 0.1, transmission: 0.6, thickness: 0.05 }), bx + 0.1, 0.6, bz + 0.3 + i * 0.1);
    }
    // ball basket behind the near baseline
    const bk = add(new THREE.CylinderGeometry(0.22, 0.2, 0.5, 14, 1, true), new THREE.MeshStandardMaterial({ color: '#2b3a36', wireframe: true }), 8.4, 0.6, 16.5);
    for (let i = 0; i < 14; i++) add(new THREE.SphereGeometry(0.034, 10, 8), new THREE.MeshStandardMaterial({ color: '#d5e24a', roughness: 0.9 }), 8.4 + rnd(-0.14, 0.14), 0.75 + rnd(0, 0.08), 16.5 + rnd(-0.14, 0.14));
    for (const [dx, dz] of [[-0.15, -0.15], [0.15, 0.15], [0.15, -0.15], [-0.15, 0.15]]) add(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 6), metal, 8.4 + dx, 0.2, 16.5 + dz);
    // light towers in the corners (off during the day)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.09, 0.14, 11, 10), metal, sx * 11.2, 5.5, sz * 20.4);
      const head = add(new THREE.BoxGeometry(1.4, 0.7, 0.25), metal, sx * 11.2, 11.1, sz * 20.4); head.lookAt(0, 0, 0); head.castShadow = false;
      const lens = add(new THREE.PlaneGeometry(1.25, 0.55), new THREE.MeshStandardMaterial({ color: '#cfd6d4', roughness: 0.2, metalness: 0.1 }), 0, 0, 0); head.add(lens); lens.position.set(0, 0, 0.13); lens.castShadow = false;
    }
    // clubhouse beyond the far fence: a low colonial building with a verandah
    const ch = new THREE.Group(); ch.position.set(-4, 0, -32); scene.add(ch);
    const wallM = new THREE.MeshStandardMaterial({ color: '#e7dfcf', roughness: 0.85 }), roofM = new THREE.MeshStandardMaterial({ color: '#7a3f32', roughness: 0.8 });
    const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; ch.add(o); return o };
    box(22, 4.2, 8, wallM, 0, 2.1, 0);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 6.4, 2.4, 4, 1), roofM); roof.rotation.y = Math.PI / 4; roof.scale.set(2.6, 1, 1.05); roof.position.y = 5.4; ch.add(roof);
    box(23, 0.18, 3.2, roofM, 0, 3.6, 5.2);
    for (let i = 0; i < 9; i++) box(0.22, 3.5, 0.22, white, -10.6 + i * 2.65, 1.75, 6.6);
    for (let i = 0; i < 7; i++) box(1.1, 1.6, 0.06, new THREE.MeshStandardMaterial({ color: '#2d3b3f', roughness: 0.3, metalness: 0.3 }), -9 + i * 3, 2.1, 4.03);
    box(23, 0.3, 3.4, new THREE.MeshStandardMaterial({ color: '#9a9488', roughness: 0.9 }), 0, 0.15, 5.3);
  }

  // trees around the club, and hills
  {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: false });
    const kinds = [pineGeo(), broadGeo(), pineGeo(), broadGeo()];
    const spots = [[], [], [], []];
    const N = Q >= 2 ? 120 : Q === 1 ? 80 : 45;
    for (let i = 0; i < N; i++) {
      let x, z; do { x = rnd(-90, 90); z = rnd(-110, 60) } while ((Math.abs(x) < 16 && Math.abs(z) < 26) || (Math.abs(x + 4) < 16 && z < -26 && z > -42) || (z > 20 && Math.abs(x) < 26));
      spots[i % 4].push([x, z, rnd(0.8, 1.5)]);
    }
    // a row of tall trees framing the far end
    for (let i = 0; i < 12; i++) spots[i % 2 ? 0 : 2].push([-30 + i * 5.5 + rnd(-1, 1), -46 + rnd(-3, 3), rnd(1.2, 1.7)]);
    for (let i = 0; i < 8; i++) spots[1].push([(i < 4 ? -1 : 1) * rnd(14, 20), -12 + (i % 4) * 9, rnd(1, 1.4)]);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    kinds.forEach((g, k) => {
      const im = new THREE.InstancedMesh(g, mat, spots[k].length);
      spots[k].forEach(([x, z, sc], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6); s.set(sc, sc * rnd(0.9, 1.2), sc); m4.compose(p.set(x, -0.05, z), q, s); im.setMatrixAt(i, m4) });
      im.castShadow = true; im.receiveShadow = true; scene.add(im);
    });
    // misty hills: displaced rings
    const hillM = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, fog: true });
    [[180, 40, '#59705a'], [260, 70, '#6f8679'], [340, 95, '#8ea3a2']].forEach(([r, h, c], k) => {
      const g = new THREE.CylinderGeometry(r, r, 1, 128, 6, true); const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i), z = pa.getZ(i), y = pa.getY(i), a = Math.atan2(z, x);
        const top = (y > 0) ? h * (0.35 + 0.35 * Math.sin(a * 3 + k) + 0.2 * Math.sin(a * 7.3 + k * 2) + 0.1 * Math.sin(a * 17 + k)) : -2;
        pa.setY(i, y > 0 ? Math.max(4, top) : -2);
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, hillM(c)); m.material.side = THREE.BackSide; scene.add(m);
    });
  }

  return { sun, sunDir };
}
