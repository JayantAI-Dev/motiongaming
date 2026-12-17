// The sleeping things of the grove. Each one is dim and grey while it sleeps; tracing its shape wakes
// it (how fully depends on how well you traced): the banyan's lanterns light, the lotus opens, the
// deer rise, the frozen falls flow, the mushroom ring glows, and the Moon Tree blossoms.
// make(kind) -> { group, focus (world point to trace over), wake(amount 0..1), update(dt,t), woken }
import * as THREE from 'three';
import { vnoise, rng, clamp, smooth } from './noise.js?v=1';
import { merge, paint } from './forest.js?v=1';
import { softDot } from './scene.js?v=1';

const grey = new THREE.Color(0x3a4450);
function wakeMat(sleep, awake, opts = {}) {
  const { glow, gk, ...rest } = opts;
  const m = new THREE.MeshStandardMaterial(Object.assign({ color: sleep.clone(), roughness: 0.8, metalness: 0 }, rest));
  m.userData = { sleep: sleep.clone(), awake: awake.clone(), glow: glow ? new THREE.Color(glow) : null, gk: gk || 1 };
  return m;
}
function applyWake(mats, w) {
  for (const m of mats) {
    m.color.copy(m.userData.sleep).lerp(m.userData.awake, w);
    if (m.userData.glow) { m.emissive.copy(m.userData.glow); m.emissiveIntensity = w * m.userData.gk }
  }
}
function petalTex() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(16, 16, 6, 13, 0.5, 0, 7); g.fill(); const t = new THREE.CanvasTexture(c); return t;
}
let PT = null;
// petals drifting down around an awake sleeper
function petals(n, radius, height, color) {
  PT = PT || petalTex();
  const pos = new Float32Array(n * 3), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * radius; pos.set([Math.cos(a) * r, Math.random() * height, Math.sin(a) * r], i * 3); ph[i] = Math.random() * 6.28 }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.BufferAttribute(ph, 1));
  const U = { map: { value: PT }, uTime: { value: 0 }, uA: { value: 0 }, uH: { value: height }, uC: { value: new THREE.Color(color) }, uPx: { value: 600 } };
  const m = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute float aP; uniform float uTime, uH, uPx; varying float vR;
void main(){ vec3 p = position; float fall = mod(p.y - uTime * (0.35 + fract(aP) * 0.3), uH);
  p.y = fall; p.x += sin(uTime * 0.9 + aP * 7.0) * 0.6; p.z += cos(uTime * 0.7 + aP * 5.0) * 0.6; vR = aP + uTime * (1.0 + fract(aP * 3.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 0.11 * uPx / max(-mv.z, 0.5); }`,
    fragmentShader: `uniform sampler2D map; uniform float uA; uniform vec3 uC; varying float vR;
void main(){ vec2 q = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR); q = mat2(c, -s, s, c) * q * vec2(1.0, 1.0 + 0.6 * sin(vR * 1.7)); float a = texture2D(map, q + 0.5).a; gl_FragColor = vec4(uC * 1.3, a * uA); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return { mesh: p, U };
}
// a soft glowing disc on the ground
function groundGlow(r, color) {
  const m = new THREE.MeshBasicMaterial({ map: softDot(), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), m); mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.06; return mesh;
}
// shimmering water disc (lotus pond, falls pool)
export function waterMat() {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), { uTime: { value: 0 }, uW: { value: 0 }, uMoon: { value: 0.2 } }), transparent: true, depthWrite: false, fog: true,
    vertexShader: `varying vec3 vW; varying vec2 vU; #include <fog_pars_vertex>
void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex> }`.replace(/#include <(\w+)>/g, '\n#include <$1>\n'),
    fragmentShader: `uniform float uTime, uW, uMoon; varying vec3 vW; varying vec2 vU; #include <fog_pars_fragment>
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec2 d = vU - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard;
  vec3 V = normalize(cameraPosition - vW);
  float fres = pow(1.0 - max(V.y, 0.0), 3.0);
  float rip = n(vW.xz * 1.6 + vec2(uTime * 0.25, -uTime * 0.18)) + n(vW.xz * 3.1 - vec2(uTime * 0.3, uTime * 0.2)) * 0.5;
  float rings = sin(r * 26.0 - uTime * 1.6) * 0.5 + 0.5;
  vec3 deep = vec3(0.01, 0.03, 0.05), sky = mix(vec3(0.05, 0.12, 0.18), vec3(0.15, 0.4, 0.5), uMoon);
  vec3 c = mix(deep, sky, fres * 0.8 + rip * 0.12);
  // glints of moon and firefly light, more of them as the water wakes
  float gl = smoothstep(0.86 - uW * 0.06, 1.0, rip * 0.75 + h(floor(vW.xz * 9.0)) * 0.3);
  c += vec3(0.5, 0.9, 0.95) * gl * (0.25 + 1.2 * uW);
  c += vec3(0.2, 0.8, 0.75) * uW * rings * 0.12 * smoothstep(1.0, 0.2, r);
  float a = smoothstep(1.0, 0.92, r) * 0.95;
  gl_FragColor = vec4(c, a);
  #include <fog_fragment>
}`.replace(/#include <(\w+)>/g, '\n#include <$1>\n'),
  });
}

function base(kind) {
  const group = new THREE.Group(), mats = [], tick = [];
  const pet = petals(kind === 'moon' ? 260 : 140, kind === 'moon' ? 12 : 8, kind === 'banyan' || kind === 'moon' ? 10 : 5, kind === 'lotus' ? 0xffb6dc : kind === 'deer' ? 0xd8ffe8 : kind === 'shrooms' ? 0xb8d0ff : kind === 'falls' ? 0xcff4ff : 0xffd6ec);
  group.add(pet.mesh);
  const glow = groundGlow(kind === 'moon' ? 16 : 9, kind === 'lotus' ? 0xff9fd4 : 0x6fe8d4); group.add(glow);
  const light = new THREE.PointLight(kind === 'lotus' ? 0xff9fd4 : 0x7ff0dc, 0, 22, 1.4); light.position.y = 3; group.add(light);
  const S = { group, mats, tick, woken: 0, target: 0, focus: new THREE.Vector3(0, 3, 0), pet, glow, light, kind };
  return S;
}
function finish(S) {
  return Object.assign(S, {
    wake(a) { S.target = clamp(a, 0, 1) },
    update(dt, t) {
      S.woken += (S.target - S.woken) * Math.min(1, dt * 0.7);
      const w = S.woken;
      applyWake(S.mats, w);
      S.pet.U.uTime.value = t; S.pet.U.uA.value = smooth(0.2, 0.7, w) * 0.85;
      S.glow.material.opacity = w * 0.55; S.light.intensity = w * 9 * (0.92 + 0.08 * Math.sin(t * 2));
      for (const f of S.tick) f(dt, t, w);
    },
  });
}

// ---------------- the Old Banyan: a wide canopy on many trunks, aerial roots, lantern-like glow fruit
function banyan(seed = 3) {
  const S = base('banyan'), r = rng(seed);
  const bark = wakeMat(new THREE.Color(0x2e3036), new THREE.Color(0x4b3c3c), { roughness: 0.95 });
  const leaf = wakeMat(new THREE.Color(0x1b2a2e), new THREE.Color(0x2f7a5c), { roughness: 0.8, glow: 0x0c3a2a, gk: 0.9 });
  S.mats.push(bark, leaf);
  const trunks = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.28 + r(), d = i ? 0.9 : 0, h = 8;
    const g = new THREE.CylinderGeometry(0.45, 0.9, h, 9, 8, true); g.translate(0, h / 2, 0);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k), t = y / h; p.setX(k, p.getX(k) * (1 + Math.pow(1 - t, 5) * 1.2) + Math.cos(a) * d + Math.sin(t * 3 + i) * 0.35); p.setZ(k, p.getZ(k) * (1 + Math.pow(1 - t, 5) * 1.2) + Math.sin(a) * d + Math.cos(t * 2.5 + i) * 0.35) }
    g.computeVertexNormals(); trunks.push(g);
  }
  // branches spreading out
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * 6.28 + r() * 0.4, L = 5 + r() * 3;
    const g = new THREE.CylinderGeometry(0.12, 0.32, L, 6, 4, true); g.translate(0, L / 2, 0); g.rotateZ(-1.15 - r() * 0.2); g.rotateY(a); g.translate(0, 6.8 + r(), 0); trunks.push(g);
  }
  const tm = new THREE.Mesh(merge(trunks.map(g => paint(g, (v, c) => c.setRGB(1, 1, 1)))), bark); S.group.add(tm);
  const cans = [];
  for (let i = 0; i < 16; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 8, rr = 2.6 + r() * 1.6;
    const g = new THREE.IcosahedronGeometry(rr, 2), p = g.attributes.position, v = new THREE.Vector3();
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); const n = v.clone().normalize(); v.copy(n).multiplyScalar(rr * (1 + 0.25 * vnoise(n.x * 2.5 + i, n.y * 2 + n.z * 2))); v.y *= 0.6; p.setXYZ(k, v.x, v.y, v.z) }
    g.computeVertexNormals(); g.translate(Math.cos(a) * d, 9 + r() * 1.6 - d * 0.12, Math.sin(a) * d);
    cans.push(paint(g, (v, c) => { const k = clamp((v.y - 7.5) / 4, 0, 1); c.setRGB(0.55 + k * 0.5, 0.55 + k * 0.5, 0.55 + k * 0.5) }));
  }
  const lm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }); lm.userData = leaf.userData; S.mats[1] = lm; lm.emissive = new THREE.Color();
  S.group.add(new THREE.Mesh(merge(cans), lm));
  // aerial roots hanging from the branches, and glowing threads on them when awake
  const roots = [], rootPts = [];
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.28, d = 2.5 + r() * 6.5, top = 8.4 - d * 0.12, L = top * (0.55 + r() * 0.45);
    const g = new THREE.CylinderGeometry(0.03, 0.05, L, 4); g.translate(Math.cos(a) * d, top - L / 2, Math.sin(a) * d); roots.push(paint(g, (v, c) => c.setRGB(1, 1, 1)));
    rootPts.push([Math.cos(a) * d, top - L * (0.3 + r() * 0.6), Math.sin(a) * d]);
  }
  S.group.add(new THREE.Mesh(merge(roots), bark));
  // glow fruit: little lantern lights hanging all over the tree
  const n = 90, fp = new Float32Array(n * 3), fc = new Float32Array(n * 3), fa = new Float32Array(n), fs = new Float32Array(n), fph = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const src = i < rootPts.length ? rootPts[i] : (() => { const a = r() * 6.28, d = Math.sqrt(r()) * 8.5; return [Math.cos(a) * d, 7.2 + r() * 1.5 - d * 0.1, Math.sin(a) * d] })();
    fp.set(src, i * 3); const c = new THREE.Color().setHSL(0.42 + r() * 0.12, 0.8, 0.65); fc.set([c.r, c.g, c.b], i * 3); fs[i] = 0.3 + r() * 0.35; fph[i] = r() * 6.28;
  }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('color', new THREE.BufferAttribute(fc, 3)); fg.setAttribute('aS', new THREE.BufferAttribute(fs, 1)); fg.setAttribute('aP', new THREE.BufferAttribute(fph, 1));
  const fu = { map: { value: softDot() }, uW: { value: 0 }, uTime: { value: 0 }, uPx: { value: 600 } };
  const fruit = new THREE.Points(fg, new THREE.ShaderMaterial({
    uniforms: fu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: `attribute float aS, aP; uniform float uW, uTime, uPx; varying vec3 vC; varying float vA;
void main(){ vec3 p = position; p.y += sin(uTime * 0.8 + aP) * 0.08; vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv;
  float on = smoothstep(aP / 6.28 * 0.7, aP / 6.28 * 0.7 + 0.3, uW);
  vA = on * (0.75 + 0.25 * sin(uTime * 2.0 + aP * 4.0)); vC = color; gl_PointSize = aS * uPx / max(-mv.z, 0.5) * (0.4 + 0.6 * on); }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(vC * 1.6 * a * vA, a * vA); }`,
  }));
  fruit.frustumCulled = false; S.group.add(fruit); S.fu = fu;
  S.tick.push((dt, t, w) => { fu.uW.value = w; fu.uTime.value = t });
  S.focus.set(0, 5.5, 0); S.light.position.y = 6;
  return finish(S);
}

// ---------------- lotus pond: dark water, lily pads, buds that open into glowing lotuses
function lotus(seed = 5) {
  const S = base('lotus'), r = rng(seed);
  const R = 6.5;
  const wm = waterMat(); const water = new THREE.Mesh(new THREE.CircleGeometry(R, 48), wm); water.rotation.x = -Math.PI / 2; water.position.y = 0.08; water.renderOrder = 2; S.group.add(water); S.water = wm;
  // stones around the rim
  const st = [];
  for (let i = 0; i < 30; i++) { const a = i / 30 * 6.28 + r() * 0.1, g = new THREE.IcosahedronGeometry(0.35 + r() * 0.35, 1); g.scale(1.3, 0.55, 1); g.translate(Math.cos(a) * (R + 0.2), 0.08, Math.sin(a) * (R + 0.2)); st.push(paint(g, (v, c) => c.setRGB(0.6 + r() * 0.2, 0.62, 0.6))) }
  const stoneM = wakeMat(new THREE.Color(0x2b3236), new THREE.Color(0x3b5450), { roughness: 0.9 }); S.mats.push(stoneM);
  S.group.add(new THREE.Mesh(merge(st), stoneM));
  // lily pads
  const pads = [];
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.28, d = 1 + Math.sqrt(r()) * (R - 1.6), s = 0.35 + r() * 0.4;
    const g = new THREE.CircleGeometry(s, 14, 0.25, 6.0); g.rotateX(-Math.PI / 2); g.rotateY(r() * 6.28); g.translate(Math.cos(a) * d, 0.11, Math.sin(a) * d);
    pads.push(paint(g, (v, c) => c.setRGB(1, 1, 1)));
  }
  const padM = wakeMat(new THREE.Color(0x1c2c2a), new THREE.Color(0x2f6a48), { roughness: 0.6, side: THREE.DoubleSide, glow: 0x0a2a1a, gk: 0.6 }); S.mats.push(padM);
  S.group.add(new THREE.Mesh(merge(pads), padM));
  // lotus flowers: two rings of petals around a glowing heart; each opens on its own schedule
  const petalG = new THREE.SphereGeometry(0.5, 10, 8, 0, Math.PI * 0.42, 0, Math.PI * 0.5); petalG.scale(0.55, 1, 0.55); petalG.translate(0, 0, 0);
  const petM = wakeMat(new THREE.Color(0x4a4656), new THREE.Color(0xffc4e2), { roughness: 0.5, side: THREE.DoubleSide, glow: 0xff5fae, gk: 0.55 }); S.mats.push(petM);
  const heartM = wakeMat(new THREE.Color(0x3a3a30), new THREE.Color(0xfff2a0), { glow: 0xffe27a, gk: 2.2 }); S.mats.push(heartM);
  const flowers = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * 6.28 + r() * 0.5, d = i === 0 ? 0 : 1.6 + r() * (R - 2.8), fl = new THREE.Group(), ps = [];
    fl.position.set(Math.cos(a) * d, 0.12, Math.sin(a) * d); fl.scale.setScalar(i === 0 ? 1.5 : 0.9 + r() * 0.4);
    for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 8; k++) {
      const pv = new THREE.Group(); pv.rotation.y = k / 8 * 6.28 + ring * 0.39;
      const m = new THREE.Mesh(petalG, petM); m.position.y = 0.0; m.rotation.y = -Math.PI * 0.21; pv.add(m);
      fl.add(pv); ps.push({ pv, m, ring });
    }
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), heartM); heart.position.y = 0.18; fl.add(heart);
    S.group.add(fl); flowers.push({ fl, ps, delay: r() * 0.35 });
  }
  S.tick.push((dt, t, w) => {
    wm.uniforms.uTime.value = t; wm.uniforms.uW.value = w;
    for (const f of flowers) {
      const o = smooth(f.delay, f.delay + 0.55, w);
      for (const p of f.ps) { const open = p.ring ? 0.25 + o * 0.85 : 0.1 + o * 0.6; p.pv.rotation.x = 0; p.m.rotation.x = -open; p.m.position.y = 0.02 }
      f.fl.position.y = 0.12 + Math.sin(t * 0.8 + f.delay * 10) * 0.02;
    }
  });
  S.focus.set(0, 2.6, 0); S.light.position.y = 2;
  return finish(S);
}

// ---------------- deer: spirit deer that lie asleep in the ferns and rise when woken
function deerModel(mat, antlers) {
  const parts = [], add = (g, f) => { parts.push(paint(g, f || ((v, c) => c.setRGB(1, 1, 1)))) };
  const body = new THREE.SphereGeometry(0.5, 16, 12); body.scale(1.55, 0.95, 0.85); body.translate(0, 1.15, 0); add(body);
  const chest = new THREE.SphereGeometry(0.42, 14, 10); chest.scale(1, 1.1, 0.95); chest.translate(0.55, 1.22, 0); add(chest);
  const neck = new THREE.CylinderGeometry(0.17, 0.26, 0.85, 10); neck.rotateZ(-0.6); neck.translate(0.95, 1.6, 0); add(neck);
  const head = new THREE.SphereGeometry(0.2, 12, 10); head.scale(1.45, 0.95, 0.85); head.translate(1.28, 2.0, 0); add(head);
  const snout = new THREE.ConeGeometry(0.11, 0.32, 8); snout.rotateZ(-Math.PI / 2 - 0.25); snout.translate(1.55, 1.93, 0); add(snout);
  for (const z of [-1, 1]) { const ear = new THREE.ConeGeometry(0.07, 0.28, 6); ear.scale(1, 1, 0.45); ear.rotateZ(0.7); ear.rotateX(z * 0.6); ear.translate(1.12, 2.2, z * 0.14); add(ear) }
  const tail = new THREE.ConeGeometry(0.07, 0.22, 6); tail.rotateZ(1.9); tail.translate(-0.8, 1.32, 0); add(tail);
  const g = merge(parts); const m = new THREE.Mesh(g, mat);
  const legs = [];
  for (const [x, z] of [[0.55, 0.2], [0.55, -0.2], [-0.5, 0.2], [-0.5, -0.2]]) {
    const leg = new THREE.Group(); leg.position.set(x, 1.0, z);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.55, 6).translate(0, -0.27, 0), mat); leg.add(up);
    const low = new THREE.Group(); low.position.y = -0.52; leg.add(low);
    low.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.5, 6).translate(0, -0.25, 0), mat));
    legs.push({ leg, low, front: x > 0 });
  }
  const root = new THREE.Group(), bodyG = new THREE.Group(); bodyG.add(m); legs.forEach(l => bodyG.add(l.leg)); root.add(bodyG);
  if (antlers) {
    const tube = (a, b, r0) => { const d = new THREE.Vector3().subVectors(b, a), c = new THREE.CylinderGeometry(r0 * 0.7, r0, d.length(), 5); c.translate(0, d.length() / 2, 0); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); c.translate(a.x, a.y, a.z); return c };
    const ap = [];
    for (const z of [-1, 1]) {
      const s = new THREE.Vector3(1.2, 2.15, z * 0.1), m1 = new THREE.Vector3(1.05, 2.6, z * 0.35), m2 = new THREE.Vector3(0.95, 3.0, z * 0.45);
      ap.push(tube(s, m1, 0.04), tube(m1, m2, 0.03), tube(m1, new THREE.Vector3(1.3, 2.85, z * 0.42), 0.025), tube(m2, new THREE.Vector3(1.15, 3.25, z * 0.5), 0.02), tube(m2, new THREE.Vector3(0.75, 3.2, z * 0.58), 0.02));
    }
    bodyG.add(new THREE.Mesh(merge(ap.map(g => paint(g, (v, c) => c.setRGB(1, 1, 1)))), mat));
  }
  return { root, bodyG, legs };
}
function deer(seed = 7) {
  const S = base('deer'), r = rng(seed);
  // translucent spirit-light body with a bright rim
  const U = { uW: { value: 0 }, uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    vertexShader: `varying vec3 vN, vV; varying float vY; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uW, uTime; varying vec3 vN, vV; varying float vY;
void main(){ float f = 1.0 - abs(dot(normalize(vN), vV)); float rim = pow(f, 2.2);
  vec3 sleep = vec3(0.25, 0.35, 0.45), awake = vec3(0.45, 1.0, 0.85);
  vec3 c = mix(sleep, awake, uW);
  float shimmer = 0.85 + 0.15 * sin(vY * 9.0 - uTime * 2.0);
  float a = (0.12 + 0.1 * uW + rim * (0.55 + 1.4 * uW)) * shimmer;
  gl_FragColor = vec4(c * a * (1.2 + 1.6 * uW), a); }`,
  });
  const herd = [];
  for (let i = 0; i < 3; i++) {
    const d = deerModel(mat, i === 0); const a = -0.6 + i * 1.6 + r() * 0.5;
    d.root.position.set(i === 0 ? 0 : Math.cos(a) * 3.2, 0, i === 0 ? 0 : Math.sin(a) * 2.4); d.root.rotation.y = (i === 0 ? -Math.PI / 2 : r() * 6.28);
    d.root.scale.setScalar(i === 0 ? 1.45 : 1.1 + r() * 0.15); S.group.add(d.root);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0x7ff0dc, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.set(4, 2.4, 1); halo.position.y = 1.1; d.root.add(halo); d.halo = halo; herd.push(Object.assign(d, { ph: r() * 6.28, delay: i * 0.12 }));
  }
  S.tick.push((dt, t, w) => {
    U.uW.value = w; U.uTime.value = t;
    for (const d of herd) {
      const up = smooth(d.delay, d.delay + 0.5, w);
      // lying: body low, legs folded under; awake: standing, head up, gentle breathing
      d.bodyG.position.y = -0.85 * (1 - up) + Math.sin(t * 1.3 + d.ph) * 0.015;
      for (const l of d.legs) { l.leg.rotation.z = (l.front ? -1.25 : 1.2) * (1 - up); l.low.rotation.z = (l.front ? 2.3 : -2.2) * (1 - up) }
      d.bodyG.rotation.z = -0.12 * (1 - up) + 0.03 * Math.sin(t * 0.5 + d.ph) * up;
      d.halo.material.opacity = 0.12 + 0.4 * w; d.halo.position.y = 0.4 + up * 0.8;
    }
  });
  S.focus.set(0, 2.2, 0); S.light.position.y = 2.5;
  return finish(S);
}

// ---------------- the frozen falls: a cliff, an ice curtain that melts into flowing light-water, a pool
function falls(seed = 9) {
  const S = base('falls'), r = rng(seed);
  const rockM = wakeMat(new THREE.Color(0x252b33), new THREE.Color(0x2f3d40), { roughness: 0.95 }); S.mats.push(rockM);
  const rocks = [];
  for (let i = 0; i < 22; i++) {
    const x = (r() - 0.5) * 16, y = r() * 10, s = 1.5 + r() * 2.5;
    if (Math.abs(x) < 1.8 && y > 1) continue;
    const g = new THREE.IcosahedronGeometry(s, 1), p = g.attributes.position, v = new THREE.Vector3();
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); v.multiplyScalar(1 + 0.25 * vnoise(v.x * 0.9 + i, v.y * 0.9 + v.z)); p.setXYZ(k, v.x, v.y * 0.85, v.z * 0.7) }
    g.computeVertexNormals(); g.translate(x, y, -3.6 - r() * 1.5); rocks.push(paint(g, (v, c) => { const k = 0.6 + 0.4 * clamp((v.y + 1) / 12, 0, 1); c.setRGB(k, k, k * 1.05) }));
  }
  // the top ledge the water pours over
  const ledge = new THREE.BoxGeometry(5, 1.4, 3); ledge.translate(0, 10.2, -3.6); rocks.push(paint(ledge, (v, c) => c.setRGB(0.7, 0.7, 0.75)));
  const rm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }); rm.userData = rockM.userData; S.mats[0] = rm;
  S.group.add(new THREE.Mesh(merge(rocks), rm));
  const FU = { uTime: { value: 0 }, uW: { value: 0 } };
  const curtain = new THREE.PlaneGeometry(3.2, 10.4, 8, 30); const cp = curtain.attributes.position;
  for (let k = 0; k < cp.count; k++) { const y = cp.getY(k), t = (y + 5.2) / 10.4; cp.setZ(k, Math.pow(1 - t, 0.5) * 0.4 - Math.pow(t, 3) * 0.9); cp.setX(k, cp.getX(k) * (1 + (1 - t) * 0.25)) }
  curtain.translate(0, 5.2, -2.6);
  const fm = new THREE.ShaderMaterial({
    uniforms: FU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime, uW; varying vec2 vU;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  float x = vU.x, y = vU.y;
  // frozen: pale still ice with cracks
  float crack = smoothstep(0.03, 0.0, abs(n(vec2(x * 8.0, y * 14.0)) - 0.5));
  vec3 ice = vec3(0.35, 0.5, 0.62) + crack * 0.25 + n(vec2(x * 20.0, y * 40.0)) * 0.06;
  // flowing: bright streaks rushing down
  float flow = n(vec2(x * 18.0, y * 3.0 + uTime * 2.4)) * 0.6 + n(vec2(x * 40.0, y * 6.0 + uTime * 3.6)) * 0.4;
  vec3 water = vec3(0.35, 0.85, 0.95) * (0.35 + flow * 1.3) + vec3(0.9) * smoothstep(0.75, 1.0, flow);
  vec3 c = mix(ice, water, uW);
  float edge = smoothstep(0.0, 0.18, x) * smoothstep(1.0, 0.82, x);
  float a = edge * mix(0.75, 0.55 + 0.35 * flow, uW);
  gl_FragColor = vec4(c * (0.5 + uW * 1.1), a);
}`,
  });
  const cm = new THREE.Mesh(curtain, fm); S.group.add(cm);
  // the pool, and a frozen crust that fades as it thaws
  const wm = waterMat(); const pool = new THREE.Mesh(new THREE.CircleGeometry(4.6, 40), wm); pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.08, -0.4); S.group.add(pool); S.water = wm;
  const iceM = new THREE.MeshStandardMaterial({ color: 0x9fc4d8, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.7 });
  const crust = new THREE.Mesh(new THREE.CircleGeometry(4.4, 40), iceM); crust.rotation.x = -Math.PI / 2; crust.position.set(0, 0.11, -0.4); S.group.add(crust);
  // icicles along the ledge
  const ic = []; for (let i = 0; i < 16; i++) { const g = new THREE.ConeGeometry(0.08 + r() * 0.08, 0.6 + r() * 1.3, 5); g.rotateX(Math.PI); g.translate(-2.4 + i * 0.32, 9.2, -2.2 + r() * 0.3); ic.push(paint(g, (v, c) => c.setRGB(1, 1, 1))) }
  const icicles = new THREE.Mesh(merge(ic), iceM); S.group.add(icicles);
  let sprayT = 0;
  S.tick.push((dt, t, w) => {
    FU.uTime.value = t; FU.uW.value = w; wm.uniforms.uTime.value = t; wm.uniforms.uW.value = w;
    iceM.opacity = 0.7 * (1 - smooth(0.1, 0.6, w)); crust.visible = icicles.visible = iceM.opacity > 0.02;
    icicles.scale.y = 1 - w * 0.6;
    if (w > 0.3 && S.spray) { sprayT += dt; if (sprayT > 0.05) { sprayT = 0; S.spray(S.group.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 2.6, 0.4, -2.2)), w) } }
  });
  S.focus.set(0, 5.2, -1); S.light.position.set(0, 3, 0);
  return finish(S);
}

// ---------------- mushroom ring: a fairy ring of tall toadstools that light up one by one
function shrooms(seed = 13) {
  const S = base('shrooms'), r = rng(seed);
  const stemM = wakeMat(new THREE.Color(0x3a3f48), new THREE.Color(0xcfe4e8), { roughness: 0.7, glow: 0x3a6e78, gk: 0.4 }); S.mats.push(stemM);
  const caps = [];
  const N = 15;
  for (let i = 0; i < N + 10; i++) {
    const inner = i >= N, a = inner ? r() * 6.28 : i / N * 6.28, d = inner ? 1 + r() * 2.2 : 4.3 + r() * 0.6, h = inner ? 0.3 + r() * 0.5 : 0.7 + r() * 1.6, cr = h * (0.45 + r() * 0.2) + 0.15;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(cr * 0.18, cr * 0.28, h, 8).translate(0, h / 2, 0), stemM); stem.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); stem.rotation.z = (r() - 0.5) * 0.25;
    const hue = [0.47, 0.55, 0.62, 0.75][Math.floor(r() * 4)];
    const capM = new THREE.MeshStandardMaterial({ color: 0x40464f, roughness: 0.45, emissive: new THREE.Color().setHSL(hue, 0.85, 0.55), emissiveIntensity: 0 });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(cr, 16, 10, 0, 6.29, 0, 1.75).scale(1, 0.62, 1), capM); cap.position.y = h; stem.add(cap);
    // gills glow under the cap
    const gill = new THREE.Mesh(new THREE.CircleGeometry(cr * 0.95, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(hue, 0.9, 0.6), transparent: true, opacity: 0 })); gill.position.y = h + cr * 0.05; stem.add(gill);
    S.group.add(stem); caps.push({ capM, gill, order: inner ? 0.2 + r() * 0.6 : i / N * 0.7, hue });
  }
  S.tick.push((dt, t, w) => {
    for (const c of caps) {
      const on = smooth(c.order, c.order + 0.3, w);
      c.capM.emissiveIntensity = on * (1.5 + 0.4 * Math.sin(t * 2 + c.order * 20)); c.capM.color.setRGB(0.25 + on * 0.3, 0.27 + on * 0.3, 0.3 + on * 0.3);
      c.gill.material.opacity = on * 0.9;
    }
  });
  S.focus.set(0, 2.4, 0); S.light.position.y = 1.5;
  return finish(S);
}

// ---------------- the Moon Tree on the hill: silver bark, and a crown that blossoms into moonlight
function moonTree(seed = 17) {
  const S = base('moon'), r = rng(seed);
  const bark = wakeMat(new THREE.Color(0x3a3f48), new THREE.Color(0xc4d6dc), { roughness: 0.6, glow: 0x24484e, gk: 0.6 }); S.mats.push(bark);
  const parts = [];
  const branch = (a, b, r0, r1) => { const d = new THREE.Vector3().subVectors(b, a), c = new THREE.CylinderGeometry(r1, r0, d.length(), 8, 3); c.translate(0, d.length() / 2, 0); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); c.translate(a.x, a.y, a.z); parts.push(paint(c, (v, cc) => cc.setRGB(1, 1, 1))) };
  const tips = [];
  const grow = (p, dir, len, rad, depth) => {
    const e = p.clone().addScaledVector(dir, len); branch(p, e, rad, rad * 0.68);
    if (depth === 0) { tips.push(e); return }
    for (let k = 0; k < 2 + (depth > 2 ? 1 : 0); k++) {
      const nd = dir.clone().add(new THREE.Vector3((r() - 0.5) * 1.3, 0.15 + r() * 0.4, (r() - 0.5) * 1.3)).normalize();
      grow(e, nd, len * 0.72, rad * 0.68, depth - 1);
    }
  };
  grow(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0, 1, 0), 4.2, 0.9, 4);
  S.group.add(new THREE.Mesh(merge(parts), bark));
  // blossom: a cloud of pale glowing points at every tip
  const n = tips.length * 26, bp = new Float32Array(n * 3), bph = new Float32Array(n);
  tips.forEach((tp, i) => { for (let k = 0; k < 26; k++) { const j = i * 26 + k; bp.set([tp.x + (r() - 0.5) * 2.4, tp.y + (r() - 0.4) * 1.6, tp.z + (r() - 0.5) * 2.4], j * 3); bph[j] = r() * 6.28 } });
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bg.setAttribute('aP', new THREE.BufferAttribute(bph, 1));
  const bu = { map: { value: softDot() }, uW: { value: 0 }, uTime: { value: 0 }, uPx: { value: 600 } };
  const bl = new THREE.Points(bg, new THREE.ShaderMaterial({
    uniforms: bu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aP; uniform float uW, uTime, uPx; varying float vA; varying vec3 vC;
void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; float on = smoothstep(aP / 6.28 * 0.6, aP / 6.28 * 0.6 + 0.4, uW);
  vA = on * (0.7 + 0.3 * sin(uTime * 1.5 + aP * 5.0)); gl_PointSize = (0.35 + fract(aP * 3.0) * 0.3) * uPx / max(-mv.z, 0.5); vC = mix(vec3(0.75, 0.95, 1.0), vec3(1.0, 0.85, 0.95), fract(aP * 7.0)); }`,
    fragmentShader: `uniform sampler2D map; varying float vA; varying vec3 vC; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(vC * 1.5 * a * vA, a * vA); }`,
  }));
  bl.frustumCulled = false; S.group.add(bl); S.bu = bu;
  // a beam of light that rises to the sky once the tree is awake
  const beamM = new THREE.ShaderMaterial({
    uniforms: { uW: { value: 0 }, uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uW, uTime; varying vec2 vU; void main(){ float a = smoothstep(0.0, 0.5, vU.x) * smoothstep(1.0, 0.5, vU.x); a = pow(a, 3.0) * smoothstep(1.0, 0.0, vU.y) * smoothstep(0.6, 1.0, uW) * (0.5 + 0.1 * sin(uTime * 3.0 + vU.y * 20.0)); gl_FragColor = vec4(vec3(0.7, 0.95, 1.0) * a, a); }`,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 0.8, 200, 20, 1, true), beamM); beam.position.y = 100; S.group.add(beam);
  S.tick.push((dt, t, w) => { bu.uW.value = w; bu.uTime.value = t; beamM.uniforms.uW.value = w; beamM.uniforms.uTime.value = t });
  S.focus.set(0, 7, 0); S.light.position.y = 8;
  return finish(S);
}

export function makeSleeper(kind, seed) {
  switch (kind) {
    case 'banyan': return banyan(seed);
    case 'lotus': return lotus(seed);
    case 'deer': return deer(seed);
    case 'falls': return falls(seed);
    case 'shrooms': return shrooms(seed);
    case 'moon': return moonTree(seed);
  }
}
