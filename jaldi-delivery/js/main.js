// Jaldi Delivery: pick up parcels and deliver them across Rangpur, an open city, on a cycle, scooties,
// bikes or a tempo. Story jobs with stars, a free ride with endless orders, a garage, phone tilt,
// webcam handlebars, keys, or a big screen with the phone as the handlebar.
import * as THREE from 'three';
import { makeRenderer, qs, isTouch, Q, clamp, lerp, canvasTex, softDot } from './scene.js?v=3';
import { buildWorld, collide, places, lots, addressOf, nodes, edges, nearestEdge, HW, LANE, EDGE, P, X, N, LAKE, districtAt, DISTRICT_NAME, onSand, BEACH_X, path as gpath, edgeKey } from './world.js?v=3';
import { RIDES, rideById, makeRide, drive, lightMat, tailMat } from './vehicles.js?v=3';
import { makeTraffic, bump, route, routeLen, makeRibbon, makeRival, SIG, light, lightLeft, makeSignals, makeJams } from './traffic.js?v=3';
import { LEVELS, CHAPTERS, ITEMS, PEOPLE } from './levels.js?v=3';
import { makeTilt, needPerm } from './tilt.js?v=3';
import { createCamera } from './camera.js?v=3';
import { audio } from './audio.js?v=3';
import * as net from './net.js?v=3';

const $ = id => document.getElementById(id);
const show = (el, v = true) => (typeof el === 'string' ? $(el) : el).classList.toggle('hide', !v);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + String(s).padStart(2, '0') };
if (isTouch) document.body.classList.add('touch');

// ---------- saves
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v } catch (e) { return d } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const S = { stars: load('jd-stars', {}), coins: load('jd-coins', 0), owned: load('jd-owned', ['saathi']), ride: load('jd-ride', 'saathi'), cups: load('jd-cups', []), best: load('jd-best', {}) };
if (qs.has('all')) { LEVELS.forEach(l => S.stars[l.id] = S.stars[l.id] || 1); S.owned = RIDES.map(r => r.id); S.coins = Math.max(S.coins, 5000) }
const saveAll = () => { save('jd-stars', S.stars); save('jd-coins', S.coins); save('jd-owned', S.owned); save('jd-ride', S.ride); save('jd-cups', S.cups); save('jd-best', S.best) };
const totalStars = () => Object.values(S.stars).reduce((a, b) => a + b, 0);
const unlocked = id => id === 1 || (S.stars[id - 1] || 0) > 0;

// ---------- phone controller page (#join-CODE): just the handlebar, no city
const joinM = location.hash.match(/^#join-([A-Za-z]{4})/);
if (joinM) startPad(joinM[1].toUpperCase());
else boot();

function boot() {
const R3 = makeRenderer($('view'));
const { renderer, scene, camera } = R3;
const W = buildWorld(scene);
const traffic = makeTraffic(scene);
const ribbon = makeRibbon(scene);
const signals = makeSignals(scene);
const jams = makeJams(scene);
traffic.setAvoid((a, b) => jams.has(a, b));

// GPS travel time for a road, in seconds: jams crawl, red lights cost a wait on average
const RIDE_V = () => Math.max(7, pl.def ? pl.def.max * 0.72 : 10);
const roadCost = (u, v) => P / RIDE_V() + (jams.has(u, v) ? 38 : 0) + (SIG.at.has(v) ? 5 : 0);
function eta(pts) {
  if (!pts) return 0; let t = routeLen(pts) / RIDE_V();
  const ns = pts.nodes || []; for (let i = 0; i < ns.length; i++) { if (SIG.at.has(ns[i])) t += 5; if (i && jams.has(ns[i - 1], ns[i])) t += 38 }
  return t;
}
// jams: a couple on the obvious way to the first drop (so there is a choice to make), a few elsewhere
function pickJams(seed) {
  const list = [], keys = new Set(), add = (a, b) => { const k = edgeKey(a, b); if (!keys.has(k)) { keys.add(k); list.push({ a, b }) } };
  const o = G.orders.find(x => x.state !== 'done');
  if (o && !G.free) {
    const f = places[o.state === 'carry' ? o.to : o.from], st = nearestEdge(pl.x, pl.z), en = nearestEdge(f.x, f.z);
    const pth = gpath(st.e.a, en.e.a);
    if (pth && pth.nodes.length > 3) { const k = Math.floor(pth.nodes.length / 2); add(pth.nodes[k - 1], pth.nodes[k]) }
  }
  const n = G.free && (Math.abs(G.hour % 24 - 9) < 1.5 || Math.abs(G.hour % 24 - 18.5) < 1.5) ? 7 : 4;
  for (let k = 0; list.length < n && k < 200; k++) {
    const e = edges[Math.floor(Math.random() * edges.length)], A = nodes[e.a], B = nodes[e.b];
    if (Math.hypot((A.x + B.x) / 2 - pl.x, (A.z + B.z) / 2 - pl.z) < 60) continue;
    add(e.a, e.b);
  }
  jams.set(list);
}

// ---------- coins and power-ups lying on the road
const PU = {
  chai: { icon: '⚡', name: 'Turbo chai', text: 'Faster for 8 s' },
  wrap: { icon: '🫧', name: 'Bubble wrap', text: 'Next 3 bumps do no damage' },
  thermo: { icon: '🧊', name: 'Thermo bag', text: 'Food back to fresh' },
  wave: { icon: '🚦', name: 'Green wave', text: 'Signals go green for you for 20 s' },
};
const coinMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 16).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffcf3a', emissive: '#c88400', emissiveIntensity: 0.5, metalness: 0.85, roughness: 0.25 }), 260);
coinMesh.castShadow = Q > 0; coinMesh.frustumCulled = false; scene.add(coinMesh);
const coins = [];
{
  const used = new Set();
  for (let r = 0; r < 40; r++) {
    const e = edges[Math.floor(Math.random() * edges.length)], k = edgeKey(e.a, e.b); if (used.has(k)) continue; used.add(k);
    const A = nodes[e.a], B = nodes[e.b], dx = (B.x - A.x) / P, dz = (B.z - A.z) / P, side = Math.random() < 0.5 ? -1 : 1, off = side * (Math.random() < 0.3 ? 6 : LANE);
    for (let i = 0; i < 6 && coins.length < 260; i++) { const t = 18 + i * 3.4; coins.push({ x: A.x + dx * t - dz * off * -1, z: A.z + dz * t + dx * off * -1, got: -1, i: coins.length }) }
  }
  coinMesh.count = coins.length;
}
const puGroup = new THREE.Group(); scene.add(puGroup);
const pus = [];
{
  const kinds = Object.keys(PU);
  for (let k = 0; k < 18; k++) {
    const e = edges[Math.floor(Math.random() * edges.length)], A = nodes[e.a], B = nodes[e.b], t = 0.35 + Math.random() * 0.3, side = Math.random() < 0.5 ? -1 : 1;
    const dx = (B.x - A.x) / P, dz = (B.z - A.z) / P;
    const kind = kinds[k % kinds.length], g = new THREE.Group();
    g.position.set(A.x + (B.x - A.x) * t + dz * side * LANE, 0, A.z + (B.z - A.z) * t - dx * side * LANE);
    const bub = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 14), new THREE.MeshStandardMaterial({ color: '#bff6ff', transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2, emissive: '#4fd8ff', emissiveIntensity: 0.25, depthWrite: false })); bub.position.y = 1.2; g.add(bub);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex2(PU[kind].icon), depthWrite: false })); sp.scale.set(0.95, 0.95, 1); sp.position.y = 1.2; g.add(sp);
    puGroup.add(g); pus.push({ kind, g, x: g.position.x, z: g.position.z, got: -1 });
  }
}
function emojiTex2(e) { return canvasTex(128, 128, (g) => { g.font = '96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 72) }) }
const coinDummy = new THREE.Object3D();
function updatePickups(dt, live) {
  const spin = simT * 3;
  for (const c of coins) {
    const on = c.got < 0 || simT - c.got > 90; if (c.got >= 0 && on) c.got = -1;
    if (on && live && Math.abs(c.x - pl.x) < 1.6 && Math.abs(c.z - pl.z) < 1.6) { c.got = simT; S.coins += 2; G.coinsRun = (G.coinsRun || 0) + 2; G.coinPick = (G.coinPick || 0) + 1; audio.coin(); G.saveT = 2 }
    coinDummy.position.set(c.x, on && c.got < 0 ? 0.75 + Math.sin(spin + c.i) * 0.1 : -50, c.z); coinDummy.rotation.set(0, spin + c.i * 0.3, 0); coinDummy.updateMatrix(); coinMesh.setMatrixAt(c.i, coinDummy.matrix);
  }
  coinMesh.instanceMatrix.needsUpdate = true;
  for (const p of pus) {
    const on = p.got < 0 || simT - p.got > 60; if (p.got >= 0 && on) p.got = -1;
    p.g.visible = p.got < 0; p.g.children[1].position.y = 1.2 + Math.sin(simT * 2.4 + p.x) * 0.15;
    if (p.got < 0 && live && Math.hypot(p.x - pl.x, p.z - pl.z) < 1.9) { p.got = simT; power(p.kind) }
  }
  if (G.saveT > 0) { G.saveT -= dt; if (G.saveT <= 0) saveAll() }
}
function power(kind) {
  const P2 = PU[kind]; audio.power();
  if (kind === 'chai') G.boostT = 8;
  if (kind === 'wrap') G.wrap = 3;
  if (kind === 'thermo') { for (const o of carried()) o.heat = 100; G.thermoT = 25 }
  if (kind === 'wave') G.waveT = 20;
  toast(`${P2.icon} ${P2.name}! ${P2.text}`, 'gold');
}
const rival = makeRival(scene);
const tilt = makeTilt();
const cam = createCamera();
rival.cost = (u, v) => roadCost(u, v);

// ---------- lights
const hemi = new THREE.HemisphereLight('#cfe4ff', '#6b5a48', 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff2dc', 2.4); scene.add(sun, sun.target);
sun.castShadow = renderer.shadowMap.enabled;
if (sun.castShadow) { const s = sun.shadow; s.mapSize.set(Q === 2 ? 2048 : 1024, Q === 2 ? 2048 : 1024); const c = s.camera; c.left = c.bottom = -60; c.right = c.top = 60; c.near = 1; c.far = 400; s.bias = -0.0004; s.normalBias = 0.03 }
const headL = new THREE.SpotLight('#fff1cc', 0, 60, 0.5, 0.55, 1.2); scene.add(headL, headL.target);
scene.fog = new THREE.Fog('#cfe0ee', 120, 700);

// ---------- time of day: key frames of sky, sun and light colours
const KEYS = [
  [0, { zen: '#0b1026', hor: '#1d2547', glow: '#334', sun: '#8ea0ff', si: 0.25, hemi: 0.32, fog: '#141a33', night: 1, exp: 1.05 }],
  [5.5, { zen: '#1d2c5a', hor: '#c4807a', glow: '#ff9a6a', sun: '#ffb38a', si: 0.6, hemi: 0.45, fog: '#5a5470', night: 0.75, exp: 1.0 }],
  [7, { zen: '#4f8fd6', hor: '#f6c79a', glow: '#ffcf8a', sun: '#ffd6a8', si: 1.9, hemi: 0.8, fog: '#d9c9b8', night: 0, exp: 1.0 }],
  [12, { zen: '#3f86d8', hor: '#cfe3f2', glow: '#fff2d0', sun: '#fff6e6', si: 2.6, hemi: 0.95, fog: '#cfe0ee', night: 0, exp: 1.0 }],
  [16.5, { zen: '#4a86d0', hor: '#f2d6a8', glow: '#ffd08a', sun: '#ffe0b0', si: 2.2, hemi: 0.85, fog: '#e6d6bf', night: 0, exp: 1.0 }],
  [18.3, { zen: '#3d4f8f', hor: '#ff9e6a', glow: '#ff7a3a', sun: '#ff9a5a', si: 1.3, hemi: 0.6, fog: '#c48a78', night: 0.45, exp: 1.02 }],
  [19.5, { zen: '#141c42', hor: '#6a4a72', glow: '#a05a6a', sun: '#c08aa0', si: 0.45, hemi: 0.4, fog: '#3a3355', night: 0.92, exp: 1.05 }],
  [24, { zen: '#0b1026', hor: '#1d2547', glow: '#334', sun: '#8ea0ff', si: 0.25, hemi: 0.32, fog: '#141a33', night: 1, exp: 1.05 }],
];
const cA = new THREE.Color(), cB = new THREE.Color();
const mixC = (a, b, t) => cA.set(a).lerp(cB.set(b), t).clone();
let env = { hour: 12, rain: 0, wet: 0, night: 0 };
function applyTime(h, rain) {
  h = ((h % 24) + 24) % 24; env.hour = h; env.rain = rain;
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
  const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1], t = clamp((h - h0) / (h1 - h0), 0, 1);
  const k = {}; for (const key in a) k[key] = typeof a[key] === 'string' ? mixC(a[key], b[key], t) : lerp(a[key], b[key], t);
  // rain: grey everything down
  const r = rain;
  const grey = c => c.lerp(new THREE.Color(k.night > 0.5 ? '#1a1e2a' : '#8a929c'), r * 0.6);
  W.skyU.uZen.value.copy(grey(k.zen)); W.skyU.uHor.value.copy(grey(k.hor));
  // if a graphics card ever skips the sky dome, show the horizon colour, never black
  if (!scene.background) scene.background = new THREE.Color(); scene.background.copy(W.skyU.uHor.value); W.skyU.uGlow.value.copy(k.glow).multiplyScalar(1 - r * 0.8);
  // sun goes round: up at noon, down at 6 pm, the moon side at night
  const ang = (h - 6) / 12 * Math.PI, sd = new THREE.Vector3(Math.cos(ang) * 0.8, Math.sin(ang), 0.45).normalize();
  const light = sd.y > 0.02 ? sd : new THREE.Vector3(-sd.x, Math.max(0.35, -sd.y), -0.4).normalize();
  W.skyU.uSun.value.copy(sd.y > -0.1 ? sd : light.clone().negate());
  env.sunDir = light;
  sun.color.copy(k.sun); sun.intensity = k.si * (1 - r * 0.6);
  hemi.intensity = k.hemi * (1 - r * 0.25); hemi.color.copy(k.zen).lerp(new THREE.Color('#ffffff'), 0.55);
  scene.fog.color.copy(grey(k.fog)); scene.fog.near = r > 0.3 ? 40 : 120; scene.fog.far = r > 0.3 ? 320 : (k.night > 0.5 ? 520 : 760);
  renderer.toneMappingExposure = k.exp;
  scene.environmentIntensity = lerp(0.9, 0.12, k.night) * (1 - r * 0.35);
  env.night = k.night; W.U.uNight.value = k.night;
  env.wet = Math.max(env.wet, r); W.U.uWet.value = env.wet;
  W.lampHeadMat.emissiveIntensity = k.night * 3; W.poolMat.opacity = k.night * 0.55;
  for (const m of W.signs) m.emissiveIntensity = k.night * 0.6;
  lightMat.emissiveIntensity = 0.3 + k.night * 2.5; tailMat.emissiveIntensity = 0.3 + k.night * 2;
  headL.intensity = k.night > 0.3 ? 22 * k.night : 0;
  if (R3.grade) R3.grade.uniforms.uWarm.value = clamp(1 - Math.abs(h - 18) / 2, 0, 1) * 0.8;
  if (R3.bloom) R3.bloom.strength = 0.18 + k.night * 0.35;
}

// ---------- rain streaks
const rainN = [500, 1200, 2000][Q];
const rainGeo = new THREE.BufferGeometry(); const rainPos = new Float32Array(rainN * 6); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainMesh = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#b8c8dc', transparent: true, opacity: 0.45, fog: false })); rainMesh.frustumCulled = false; rainMesh.visible = false; scene.add(rainMesh);
for (let i = 0; i < rainN; i++) { rainPos[i * 6] = (Math.random() - 0.5) * 60; rainPos[i * 6 + 1] = Math.random() * 30; rainPos[i * 6 + 2] = (Math.random() - 0.5) * 60 }
function updateRain(dt, cx, cz) {
  rainMesh.visible = env.rain > 0.05; if (!rainMesh.visible) return;
  for (let i = 0; i < rainN; i++) {
    let x = rainPos[i * 6], y = rainPos[i * 6 + 1] - 26 * dt, z = rainPos[i * 6 + 2];
    if (y < 0) { y += 30; x = cx + (Math.random() - 0.5) * 60; z = cz + (Math.random() - 0.5) * 60 }
    rainPos[i * 6] = x; rainPos[i * 6 + 1] = y; rainPos[i * 6 + 2] = z; rainPos[i * 6 + 3] = x - 0.1; rainPos[i * 6 + 4] = y + 0.9; rainPos[i * 6 + 5] = z;
  }
  rainGeo.attributes.position.needsUpdate = true; rainMesh.material.opacity = 0.45 * env.rain;
}

// ---------- markers: a beam of light, a ring on the road and the item floating above
const beamMat = (col) => new THREE.ShaderMaterial({
  uniforms: { uCol: { value: new THREE.Color(col) }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 uCol; uniform float uT; varying vec2 vUv; void main(){ float a = pow(1.0 - vUv.y, 1.6) * (0.55 + 0.15 * sin(vUv.y * 30.0 - uT * 4.0)); gl_FragColor = vec4(uCol * a, a); }',
});
const iconTex = {};
function emojiTex(e) {
  if (iconTex[e]) return iconTex[e];
  return iconTex[e] = canvasTex(128, 128, (g, w, h) => { g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill(); g.font = '72px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 70) });
}
function makeMarker(kind) {
  const col = kind === 'pick' ? '#ffa24a' : kind === 'cup' ? '#ffd23f' : '#4cff9a';
  const g = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 26, 24, 1, true).translate(0, 13, 0), beamMat(col)); g.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.7, 3.3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, depthWrite: false, fog: false })); ring.position.y = 0.1; g.add(ring);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex('📦'), depthWrite: false, fog: false })); sp.scale.set(1.6, 1.6, 1); sp.position.y = 3.6; g.add(sp);
  g.userData = { beam, ring, sp, kind }; scene.add(g); return g;
}
const markerPool = [];
function markers(list) { // list: [{x,z,kind,icon}]
  while (markerPool.length < list.length) markerPool.push(makeMarker('drop'));
  markerPool.forEach((m, i) => {
    const d = list[i]; m.visible = !!d; if (!d) return;
    if (m.userData.kind !== d.kind) { const col = d.kind === 'pick' ? '#ffa24a' : '#4cff9a'; m.userData.beam.material.uniforms.uCol.value.set(col); m.userData.ring.material.color.set(col); m.userData.kind = d.kind }
    m.position.set(d.x, 0, d.z); m.userData.sp.material.map = emojiTex(d.icon || '📦'); m.userData.sp.material.needsUpdate = true;
  });
}
function tickMarkers(t) { for (const m of markerPool) if (m.visible) { m.userData.beam.material.uniforms.uT.value = t; m.userData.sp.position.y = 3.6 + Math.sin(t * 2.5) * 0.3; m.userData.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.05) } }

// ---------- the player
const pl = { x: 0, z: 0, yaw: 0, v: 0, steer: 0, lean: 0, dist: 0, ride: null, def: null, crank: 0, tickT: 0 };
function setRide(id) {
  if (pl.ride) scene.remove(pl.ride.root);
  pl.def = rideById(id); pl.ride = makeRide(pl.def, '#ff6b3d'); scene.add(pl.ride.root);
  // carried parcels sit in the box (tempo: on the bed)
  pl.ride.cargo = pl.ride.cargo || null;
}
function placeAt(key, back = 0) {
  const p = places[key];
  if (!p) return;
  // start on the road outside the door, pointing along the road
  pl.x = p.x + p.nx * 2.6; pl.z = p.z + p.nz * 2.6; G.homeA = Math.atan2(p.nx, p.nz);
  pl.yaw = Math.atan2(p.nz, -p.nx); // along the road, left side traffic: face so the door is on the left
  pl.v = 0; pl.steer = 0; pl.lean = 0;
}
function respawn() {
  const ne = nearestEdge(pl.x, pl.z), A = nodes[ne.e.a], B = nodes[ne.e.b];
  const dx = (B.x - A.x) / P, dz = (B.z - A.z) / P;
  pl.yaw = Math.atan2(dx, dz); pl.x = ne.px + dz * LANE; pl.z = ne.pz - dx * LANE; pl.v = 0;
}

// ---------- input
const keys = {};
addEventListener('keydown', e => {
  if (e.repeat) return; keys[e.code] = true;
  if (G.mode === 'play') {
    if (e.code === 'KeyH') honk();
    if (e.code === 'KeyR') respawn();
    if (e.code === 'Escape' || e.code === 'KeyP') pause(true);
    if (e.code === 'KeyM') $('mini').classList.toggle('big');
    if (e.code === 'KeyG') switchRoute();
  }
  if (G.mode === 'dlg' && (e.code === 'Space' || e.code === 'Enter')) nextLine();
});
addEventListener('keyup', e => { keys[e.code] = false });
const touch = { s: 0, g: 0, b: 0, padId: null, padX: 0 };
let tiltOn = isTouch && localStorage.getItem('jd-tilt') !== '0';
function setTilt(v) { tiltOn = v; localStorage.setItem('jd-tilt', v ? '1' : '0'); $('tiltBtn').textContent = 'Tilt: ' + (v ? 'on' : 'off'); $('tiltBtn').classList.toggle('sel', v); show('steerPad', !v); if (v) tilt.start().then(() => tilt.recenter()) }
function bindHold(el, on, off) {
  const d = e => { e.preventDefault(); el.classList.add('down'); on(e) }, u = e => { e.preventDefault(); el.classList.remove('down'); off(e) };
  el.addEventListener('pointerdown', d); el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); el.addEventListener('pointerleave', u);
}
bindHold($('goBtn'), () => touch.g = 1, () => touch.g = 0);
bindHold($('brakeBtn'), () => touch.b = 1, () => touch.b = 0);
$('hornBtn').addEventListener('pointerdown', e => { e.preventDefault(); honk() });
{
  const pad = $('steerPad'), knob = $('steerKnob');
  const mv = e => { if (touch.padId !== e.pointerId) return; const r = pad.getBoundingClientRect(); const dx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width * 0.38), -1, 1); touch.s = dx; knob.style.transform = `translateX(${dx * r.width * 0.3}px)` };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); touch.padId = e.pointerId; pad.setPointerCapture(e.pointerId); mv(e) });
  pad.addEventListener('pointermove', mv);
  const up = e => { if (touch.padId !== e.pointerId) return; touch.padId = null; touch.s = 0; knob.style.transform = '' };
  pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
}
$('tiltBtn').addEventListener('click', () => { audio.click(); setTilt(!tiltOn) });
let kS = 0;
const remote = { s: 0, g: 0, b: 0, t: 0 };
function readInput(dt) {
  const inp = { s: 0, g: 0, b: 0 };
  // keys: steering eases in so a tap is a small nudge
  const kl = keys.ArrowLeft || keys.KeyA, kr = keys.ArrowRight || keys.KeyD;
  const want = (kr ? 1 : 0) - (kl ? 1 : 0);
  kS += clamp(want - kS, -dt * 5, dt * 5); if (!want) kS *= Math.max(0, 1 - dt * 10);
  inp.s = kS; inp.g = keys.ArrowUp || keys.KeyW ? 1 : 0; inp.b = keys.ArrowDown || keys.KeyS || keys.Space ? 1 : 0;
  if (isTouch) {
    if (tiltOn && tilt.live()) inp.s = clamp(tilt.read().bank * 1.15, -1, 1); else if (touch.padId != null) inp.s = touch.s;
    inp.g = Math.max(inp.g, touch.g); inp.b = Math.max(inp.b, touch.b);
  }
  if (G.ctl === 'cam') { const c = cam.read(); if (c) { inp.s = c.steer; if (c.grip) inp.g = 1; else inp.b = 0.8 } else inp.b = 0.5 }
  if (G.ctl === 'phone' && performance.now() - remote.t < 800) { inp.s = remote.s; inp.g = remote.g; inp.b = remote.b }
  if (G.auto) autopilot(inp);
  return inp;
}
function autopilot(inp) {
  const pts = G.routePts; if (!pts || pts.length < 2) return;
  // aim at a point ~7 m down the route
  let tx = pts[pts.length - 1][0], tz = pts[pts.length - 1][1], acc = 0;
  for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); acc += L; if (acc > 7 + Math.abs(pl.v) * 0.5) { tx = pts[i][0]; tz = pts[i][1]; break } }
  const ty = Math.atan2(tx - pl.x, tz - pl.z); let d = ty - pl.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  inp.s = clamp(-d * 2.2, -1, 1); const sharp = Math.abs(d) > 0.6;
  inp.g = sharp && pl.v > 6 ? 0 : 1; inp.b = sharp && pl.v > 8 ? 1 : 0;
  // stuck against something: back out for a moment
  G.apStuck = Math.abs(pl.v) < 0.6 ? (G.apStuck || 0) + 1 / 30 : 0;
  if (G.apStuck > 1) G.apBack = 1.2;
  if (G.apBack > 0) { G.apBack -= 1 / 30; inp.g = 0; inp.b = 1; inp.s = -inp.s }
}
let hornT = 0;
function switchRoute() { if (!G.routes) { toast('This is already the best way'); return } G.altRoute = !G.altRoute; G.routeT = 0; audio.click(); toast(G.altRoute ? 'Shortest way (through the traffic)' : 'Fastest way (around the traffic)') }
function honk() { if (G.mode !== 'play' || hornT > 0) return; hornT = 0.5; audio.horn(pl.def.kind); for (const p of traffic.people) if (Math.hypot(p.x - pl.x, p.z - pl.z) < 12) p.dodge = 1 }

// ---------- game state
const G = { mode: 'menu', level: null, orders: [], t: 0, ctl: isTouch ? 'touch' : (localStorage.getItem('jd-ctl') || 'keys'), auto: qs.has('auto'), free: false, routePts: null, routeT: 0, toastT: 0, rocky: 0, hour: 12, coinsRun: 0 };
window.__jd = { G, pl, S, W, traffic, rival, places, step: (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) update(dt); render() }, sim: (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) update(dt) }, startLevel: id => startLevel(LEVELS.find(l => l.id === id)), startFree: () => startFree(), applyTime, env, finish: () => finishLevel(), jamsList: () => jams.st.list.map(e => ({ A: nodes[e.a], B: nodes[e.b] })) };

function capOf() { return pl.def.cap }
function carried() { return G.orders.filter(o => o.state === 'carry') }
function toast(t, cls = '') { const el = $('toast'); el.textContent = t; el.className = cls; el.classList.remove('hide'); G.toastT = 2.6 }

// story level
function startLevel(L) {
  G.level = L; G.free = false; G.mode = 'play'; G.t = 0; G.finishIn = 0; G.coinsRun = 0; G.rocky = 0; G.failed = false; G.rivalWon = false; G.crashes = 0;
  const rideId = L.ride || (S.owned.includes(S.ride) && S.ride !== 'saathi' ? S.ride : (S.owned.includes('chameli') ? 'chameli' : S.ride));
  setRide(rideId);
  G.orders = L.orders.map((o, i) => ({ i, from: o.from, to: o.to, item: o.item, state: 'wait', cond: 100, heat: 100, pay: 0 }));
  placeAt(L.start);
  G.hour = L.hour; env.wet = L.rain ? 1 : 0; applyTime(L.hour, L.rain ? 1 : 0); audio.rain(L.rain ? 1 : 0);
  rival.stop();
  if (L.rival && !L.rival.beat) { const a = places[L.rival.from], b = places[L.rival.to]; rival.start(pl.x + Math.cos(pl.yaw) * 2.2, pl.z - Math.sin(pl.yaw) * 2.2 - 0, pl.yaw, b.x, b.z, L.rival.speed) }
  if (L.rival && L.rival.beat) { G.rockyNext = L.rival.every; rockyWander() }
  // level 10: the train waits at the platform until it leaves
  G.trainWait = L.id === 10;
  // parcels at the shop you start from are handed over straight away
  for (const o of G.orders) if (o.from === L.start && carried().length < capOf()) { o.state = 'carry'; o.tPick = 0 }
  faceRoute();
  startPlayUI();
}
// turn round at the start if the first job is behind you
function faceRoute() {
  let t = navTarget(); if (!t) return;
  if (t.kind === 'pick' && Math.hypot(t.x - pl.x, t.z - pl.z) < 8) t = places[t.o.to];
  const pts = route(pl.x, pl.z, t.x, t.z); if (pts.length < 3) return;
  const a = pts[1], b = pts[2], dx = b[0] - a[0], dz = b[1] - a[1];
  if (dx * Math.sin(pl.yaw) + dz * Math.cos(pl.yaw) < 0) { pl.yaw += Math.PI; const fx = Math.sin(pl.yaw), fz = Math.cos(pl.yaw); pl.x += fz * 2.4; pl.z -= fx * 2.4 }
}
function rockyWander() { const keys = Object.keys(places).filter(k => places[k].d === 'station' || places[k].d === 'lake'); const b = places[keys[Math.floor(Math.random() * keys.length)]]; const st = rival.st; rival.start(st.on ? st.x : places.godown.x - places.godown.nx * 3.6, st.on ? st.z : places.godown.z - places.godown.nz * 3.6, st.on ? st.yaw : 0, b.x, b.z, 13) }

// free ride: offers at the shops, endless
const SHOPS = Object.keys(places).filter(k => places[k].kind === 'shop');
const FREE_ITEMS = ['parcel', 'parcel', 'phone', 'saree', 'flowers', 'samosa', 'tiffin', 'chai', 'pickle', 'cake', 'medicine', 'laptop'];
function newOffer() {
  const from = SHOPS[Math.floor(Math.random() * SHOPS.length)];
  let lot; for (let k = 0; k < 30; k++) { lot = lots[Math.floor(Math.random() * lots.length)]; const d = Math.hypot(lot.fx - places[from].x, lot.fz - places[from].z); if (d > 120 && d < 520) break }
  const toKey = '_' + lot.num;
  if (!places[toKey]) places[toKey] = { key: toKey, name: addressOf(lot), kind: 'home', x: lot.fx, z: lot.fz, nx: lot.nx, nz: lot.nz, lot, d: lot.d };
  const item = FREE_ITEMS[Math.floor(Math.random() * FREE_ITEMS.length)];
  const dist = routeLen(route(places[from].x, places[from].z, lot.fx, lot.fz));
  // the customer gives you a time: enough for a smart route, not for a jam
  const allow = Math.round((dist / 11 + 22) / 5) * 5;
  return { from, to: toKey, item, state: 'wait', cond: 100, heat: 100, dist, allow, born: G.t, base: Math.round(20 + dist / 9 + (ITEMS[item].fragile > 1.4 ? 15 : 0)) };
}
function startFree() {
  G.level = null; G.free = true; G.mode = 'play'; G.t = 0; G.coinsRun = 0; G.doneRun = 0;
  setRide(S.ride);
  G.orders = [];
  for (let k = 0; k < 4; k++) addOffer();
  placeAt('didi'); faceRoute(); G.hour = 8; env.wet = 0; G.rainT = 120 + Math.random() * 200; G.rainOn = 0; applyTime(G.hour, 0); audio.rain(0);
  rival.stop();
  startPlayUI();
}
function addOffer() { const taken = new Set(G.orders.filter(o => o.state === 'wait').map(o => o.from)); let o; for (let k = 0; k < 10; k++) { o = newOffer(); if (!taken.has(o.from)) break } o.i = Math.random(); G.orders.push(o) }

function startPlayUI() {
  ['menu', 'map', 'brief', 'result', 'garage', 'pauseCard', 'dlg', 'help'].forEach(id => show(id, false));
  show('hud', true); show('touchCtl', isTouch && G.ctl !== 'phone');
  if (isTouch) { $('tiltBtn').textContent = 'Tilt: ' + (tiltOn ? 'on' : 'off'); $('tiltBtn').classList.toggle('sel', tiltOn); show('steerPad', !tiltOn) }
  show('camBox', G.ctl === 'cam'); if (G.ctl === 'cam' && !$('camBox').contains(cam.preview)) $('camBox').appendChild(cam.preview);
  show('rivalTag', false);
  G.routeT = 0; G.navTarget = null; G.boostT = 0; G.wrap = 0; G.thermoT = 0; G.waveT = 0; G.redJumps = 0; G.altRoute = false; G.coinPick = 0; SIG.wave = null;
  pickJams(); G.jamT = 100;
  audio.unlock();
  renderObjectives();
}

// ---------- the loop
let last = performance.now(), simT = 0, stopLoop = qs.has('stop');
function frame(now) {
  if (!stopLoop) requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); render();
}
requestAnimationFrame(frame);

const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
let camInit = false, menuAng = 0;
function update(dt) {
  simT += dt;
  W.sky.position.copy(camera.position);
  W.U.uTime.value = simT;
  ribbon.tick(simT); tickMarkers(simT);
  hornT -= dt;
  // the train: every couple of minutes along the line (waits at the platform in level 10)
  const tr = W.train;
  if (G.trainWait && G.mode === 'play') tr.position.x = places.station.x + 90;
  else { tr.position.x += 22 * dt; if (tr.position.x > 1600) tr.position.x = -1600 - Math.random() * 1200 }
  if (Math.abs(tr.position.x - pl.x) < 120 && !G.trainHorned && G.mode === 'play') { G.trainHorned = true; audio.trainHorn(0.6) } else if (Math.abs(tr.position.x - pl.x) > 300) G.trainHorned = false;
  for (const c of W.cups) { c.m.rotation.y += dt * 2; c.m.position.y = 1.1 + Math.sin(simT * 2 + c.i) * 0.15; c.m.visible = !S.cups.includes(c.i) }

  if (G.mode === 'play') playStep(dt);
  else if (G.mode === 'count') { SIG.t = simT; signals.update(); jams.update(dt, simT); updatePickups(dt, false); traffic.update(dt, pl); poseRide(dt, { s: 0, g: 0, b: 0 }); chaseCam(dt); markers(markerList()); drawMini() }
  else if (G.mode === 'menu' || G.mode === 'garage') {
    // parked outside Didi's shop, the camera slowly circles
    traffic.update(dt, pl);
    menuAng += dt * 0.25;
    const r = G.mode === 'garage' ? 4.2 : 6.8, hgt = G.mode === 'garage' ? 1.5 : 2.2, a = (G.homeA || 0) + Math.sin(menuAng) * 1.1 + (G.mode === 'garage' ? 0 : 0.5);
    camera.position.set(pl.x + Math.sin(a) * r, hgt, pl.z + Math.cos(a) * r);
    { const ha = G.homeA || 0, nx = Math.sin(ha), nz = Math.cos(ha), gm = G.mode === 'garage';
      // home: the rider sits on the left third, the shop behind, the buttons below
      camera.lookAt(pl.x - nx * (gm ? 0 : 2) + (gm ? 0 : nz * 3.2), gm ? 0.9 : 1.2, pl.z - nz * (gm ? 0 : 2) - (gm ? 0 : nx * 3.2)) }
    poseRide(dt, { s: 0, g: 0, b: 0 });
  } else if (G.mode === 'pause' || G.mode === 'result' || G.mode === 'dlg' || G.mode === 'brief' || G.mode === 'map') {
    traffic.update(dt * (G.mode === 'pause' ? 0 : 1), pl);
  }
  // shadows follow the player
  if (sun.castShadow || true) {
    const sd = env.sunDir || new THREE.Vector3(0.4, 1, 0.3);
    const sx = Math.round(pl.x / 4) * 4, sz = Math.round(pl.z / 4) * 4;
    sun.position.set(sx + sd.x * 150, sd.y * 150, sz + sd.z * 150); sun.target.position.set(sx, 0, sz);
  }
}

function playStep(dt) {
  if (G.finishIn > 0) { G.finishIn -= dt; if (G.finishIn <= 0) { G.finishIn = 0; finishLevel(); return } }
  else G.t += dt;
  const inp = readInput(dt);
  // env
  if (G.free) {
    G.hour += dt / 25; // one hour every 25 seconds
    G.rainT -= dt; if (G.rainT < 0) { G.rainOn = G.rainOn ? 0 : 1; G.rainT = G.rainOn ? 50 + Math.random() * 60 : 160 + Math.random() * 220; audio.rain(G.rainOn) }
    env.rainCur = lerp(env.rainCur || 0, G.rainOn, dt * 0.3); if (!G.rainOn) env.wet = Math.max(0, env.wet - dt / 60);
    applyTime(G.hour, env.rainCur);
  } else if (Math.floor(G.t * 4) !== Math.floor((G.t - dt) * 4)) applyTime(G.hour + G.t / 120, G.level.rain ? 1 : 0);
  const heavy = carried().length >= 3 && pl.def.kind !== 'tempo';
  const sand = onSand(pl.x);
  const before = { x: pl.x, z: pl.z };
  const def = G.boostT > 0 ? Object.assign({}, pl.def, { max: pl.def.max * 1.28, acc: pl.def.acc * 1.5 }) : pl.def;
  G.boostT = Math.max(0, (G.boostT || 0) - dt); G.thermoT = Math.max(0, (G.thermoT || 0) - dt); G.waveT = Math.max(0, (G.waveT || 0) - dt);
  drive(pl, def, inp, dt, { sand, wet: env.wet > 0.5, heavy });
  // walls, kerbs of blocks, trees
  const hit = collide(pl, 0.55);
  let impact = 0;
  if (hit) { const fx = Math.sin(pl.yaw), fz = Math.cos(pl.yaw), into = -(fx * hit.nx + fz * hit.nz); if (into > 0.2) { impact = Math.abs(pl.v) * into; pl.v *= 1 - 0.85 * into } }
  // traffic, cows, people
  for (const o of traffic.bumpers().concat(jams.st.cars.map(c => ({ x: c.x, z: c.z, yaw: c.yaw, len: c.K.len, wid: c.K.wid, kind: c.kind, ref: c, v: 0 })))) {
    if (Math.abs(o.x - pl.x) > 8 || Math.abs(o.z - pl.z) > 8) continue;
    const h = bump(pl, o.kind === 'person' ? 0.45 : 0.55, o); if (!h) continue;
    const fx = Math.sin(pl.yaw), fz = Math.cos(pl.yaw), into = -(fx * h.nx + fz * h.nz) * Math.sign(pl.v || 1);
    const rel = Math.abs(pl.v) * Math.max(0, into) + (o.v || 0) * 0.3;
    if (rel > 0.8) {
      impact = Math.max(impact, rel); pl.v *= 0.3;
      if (o.ref && o.kind !== 'cow' && o.kind !== 'person') { o.ref.v = 0; o.ref.honkNow = true }
      if (o.kind === 'cow') { if (!o.ref.moo || simT - o.ref.moo > 3) { o.ref.moo = simT; audio.moo(); toast('🐄 Moooo!') } }
      if (o.kind === 'person') { o.ref.dodge = 1; if (!o.ref.say || simT - o.ref.say > 3) { o.ref.say = simT; toast(['Arre, dekh ke!', 'Oye! Careful!', 'Bhaiya, footpath hai!'][Math.floor(Math.random() * 3)]) } }
    }
  }
  if (rival.st.on) { const rs = rival.st, d = Math.hypot(rs.x - pl.x, rs.z - pl.z); if (d < 1.2 && d > 0.01) { const nx = (pl.x - rs.x) / d, nz = (pl.z - rs.z) / d; pl.x = rs.x + nx * 1.2; pl.z = rs.z + nz * 1.2 } }
  if (impact > 2) {
    audio.bump(impact); G.crashes++;
    let dmg = (impact - 2) * 3.2;
    if (G.wrap > 0 && carried().length) { G.wrap--; dmg = 0; toast(`🫧 Bubble wrap saved your parcels (${G.wrap} left)`, 'gold') }
    for (const o of carried()) { o.cond = Math.max(0, o.cond - dmg * ITEMS[o.item].fragile); }
    if (carried().length && dmg * 1.2 > 6) toast(`Bump! Parcels −${Math.round(dmg * Math.max(...carried().map(o => ITEMS[o.item].fragile)))}%`, 'bad');
    shake = Math.min(1, impact / 10);
    if (navigator.vibrate && isTouch) navigator.vibrate(Math.min(80, impact * 8));
  }
  // food cools (or melts) while you carry it
  for (const o of G.orders) { if (o.state !== 'carry') continue; const h = ITEMS[o.item].heat; if (h && !(G.thermoT > 0)) o.heat = Math.max(0, o.heat - h * dt * (env.rain > 0.5 ? 1.15 : 1)) }

  // pickups and drops
  const sp = Math.abs(pl.v);
  for (const o of G.orders) {
    if (o.state === 'wait') {
      const p = places[o.from]; if (Math.hypot(p.x - pl.x, p.z - pl.z) < 4.6 && sp < 7.5) {
        if (carried().length >= capOf()) { if (!o.fullT || simT - o.fullT > 3) { o.fullT = simT; toast(`${pl.def.name} is full (${capOf()} max). Deliver first!`, 'bad') } }
        else { o.state = 'carry'; o.tPick = G.t; if (o.allow) o.due = G.t + Math.max(o.allow, Math.round(o.dist / (RIDE_V() * 0.9) + 20)); audio.pick(); toast(`Picked up: ${ITEMS[o.item].icon} ${ITEMS[o.item].name} for ${places[o.to].name}`); G.routeT = 0; if (G.free) addOffer() }
      }
    } else if (o.state === 'carry') {
      const p = places[o.to]; if (Math.hypot(p.x - pl.x, p.z - pl.z) < 4.6 && sp < 8) deliver(o);
    }
  }
  if (G.free) for (const o of G.orders.slice()) if (o.state === 'wait' && G.t - o.born > 120 && Math.hypot(places[o.from].x - pl.x, places[o.from].z - pl.z) > 40) { G.orders = G.orders.filter(x => x !== o); addOffer(); G.routeT = 0 }
  // the rival
  rival.update(dt, pl);
  if (G.level && G.level.rival) {
    if (!G.level.rival.beat && rival.st.done && !G.rivalWon && G.orders.some(o => o.state !== 'done')) { G.rivalWon = true; toast('Rocky reached Sky Heights first! Deliver anyway.', 'bad') }
    if (G.level.rival.beat) {
      G.rockyNext -= dt; if (G.rockyNext <= 0 && G.rocky < G.orders.length) { G.rocky++; G.rockyNext = G.level.rival.every; toast(`Rocky delivered ${G.rocky}/${G.orders.length}`, 'bad'); if (G.rocky >= G.orders.length && G.orders.some(o => o.state !== 'done')) G.rivalWon = true }
      if (rival.st.done) rockyWander();
    }
  }
  // golden chai cups
  for (const c of W.cups) if (!S.cups.includes(c.i) && Math.hypot(c.x - pl.x, c.z - pl.z) < 2.2) { S.cups.push(c.i); S.coins += 25; saveAll(); audio.cup(); toast(`☕ Golden chai cup! ${S.cups.length}/${W.cups.length} found  +₹25`, 'gold') }
  // deadline
  if (G.level && G.level.deadline && G.t > G.level.deadline && !G.failed) { G.failed = true; failLevel() }

  // signals: a green wave turns the lights ahead green on your road
  SIG.t = simT;
  if (G.waveT > 0) { const h = Math.abs(Math.sin(pl.yaw)) > Math.abs(Math.cos(pl.yaw)); SIG.wave = new Map(); for (const sg of SIG.list) { const n = nodes[sg.n]; if (Math.hypot(n.x - pl.x, n.z - pl.z) < 90) SIG.wave.set(sg.n, h) } } else SIG.wave = null;
  // jumping a red light: a challan
  {
    let inBox = -1; for (const sg of SIG.list) { const n = nodes[sg.n]; if (Math.abs(n.x - pl.x) < HW - 0.5 && Math.abs(n.z - pl.z) < HW - 0.5) { inBox = sg.n; break } }
    if (inBox >= 0 && G.lastBox !== inBox && Math.abs(pl.v) > 2.5) {
      const h = Math.abs(Math.sin(pl.yaw)) > Math.abs(Math.cos(pl.yaw));
      if (light(inBox, h) === 'r') { const fine = 20; S.coins = Math.max(0, S.coins - fine); G.coinsRun = (G.coinsRun || 0) - fine; G.redJumps++; saveAll(); audio.whistle(); toast(`🚨 Red light jumped! Challan ₹${fine}`, 'bad') }
    }
    G.lastBox = inBox;
  }
  signals.update(); jams.update(dt, simT); updatePickups(dt, true);
  // free ride: the jams move around (more at rush hour)
  if (G.free) { G.jamT -= dt; if (G.jamT < 0) { G.jamT = 100; pickJams(); G.routeT = 0; toast('📻 Traffic update: new jams on the map', '') } }
  traffic.update(dt, pl, rival.st.on ? [rival.st] : []);
  for (const c of traffic.cars) if (c.honkNow) { c.honkNow = false; const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < 40) audio.honk(d / 40) }

  // GPS
  G.routeT -= dt;
  if (G.routeT <= 0) {
    G.routeT = 0.35;
    const tgt = navTarget();
    G.navTarget = tgt;
    if (tgt) {
      // the fastest way with today's traffic, and the plain shortest one
      const fast = route(pl.x, pl.z, tgt.x, tgt.z, roadCost), short = route(pl.x, pl.z, tgt.x, tgt.z);
      const same = (fast.nodes || []).join() === (short.nodes || []).join();
      G.routes = same ? null : { fast, short, fastEta: eta(fast), shortEta: eta(short) };
      if (G.routes && Math.abs(G.routes.shortEta - G.routes.fastEta) < 8) { G.routes = null; G.altRoute = false }
      if (same) G.altRoute = false;
      G.routePts = G.altRoute && G.routes ? short : fast;
      ribbon.set(G.routePts, tgt.kind === 'pick' ? '#ffb15e' : '#5dffa8'); ribbon.mesh.visible = true;
    } else { G.routePts = null; G.routes = null; ribbon.mesh.visible = false }
    markers(markerList());
  }
  poseRide(dt, inp);
  chaseCam(dt);
  audio.engine(pl.def.ev ? 'ev' : pl.def.kind, pl.v, inp.g, true);
  if (pl.def.kind === 'cycle' && inp.g < 0.1 && Math.abs(pl.v) > 2) { pl.tickT -= dt; if (pl.tickT < 0) { pl.tickT = 0.9 / Math.abs(pl.v); audio.tick() } }
  updateRain(dt, camera.position.x, camera.position.z);
  hud(dt);
  if (G.toastT > 0) { G.toastT -= dt; if (G.toastT <= 0) show('toast', false) }
}

function navTarget() {
  const mine = carried(), room = carried().length < capOf();
  let best = null, bd = 1e9;
  for (const o of G.orders) {
    let p = null, kind;
    if (o.state === 'carry') { p = places[o.to]; kind = 'drop' }
    else if (o.state === 'wait' && room) { p = places[o.from]; kind = 'pick' }
    if (!p) continue;
    // in free ride: carried parcels come first; otherwise nearest
    const d = Math.hypot(p.x - pl.x, p.z - pl.z) * (G.free && kind === 'pick' && mine.length ? 1.8 : 1);
    if (d < bd) { bd = d; best = { x: p.x, z: p.z, kind, o, name: p.name } }
  }
  return best;
}
function markerList() {
  const out = [], room = carried().length < capOf(), seen = new Set();
  for (const o of G.orders) {
    if (o.state === 'wait' && !seen.has('p' + o.from)) { seen.add('p' + o.from); const p = places[o.from]; out.push({ x: p.x, z: p.z, kind: 'pick', icon: room ? ITEMS[o.item].icon : '⛔' }) }
    if (o.state === 'carry') { const p = places[o.to]; out.push({ x: p.x, z: p.z, kind: 'drop', icon: '🏠' }) }
  }
  return out;
}

function deliver(o) {
  o.state = 'done'; o.tDrop = G.t;
  const I = ITEMS[o.item];
  const q = I.heat ? (0.55 * o.cond + 0.45 * o.heat) / 100 : o.cond / 100;
  o.rating = clamp(Math.round((1 + q * 4) * 2) / 2, 1, 5);
  const dist = o.dist || routeLen(route(places[o.from].x, places[o.from].z, places[o.to].x, places[o.to].z));
  o.base = o.base || Math.round(15 + dist / 10);
  o.tip = Math.round(o.base * 0.6 * Math.max(0, q - 0.4) / 0.6);
  o.late = o.due && G.t > o.due ? Math.round(G.t - o.due) : 0;
  if (o.late) { o.tip = 0; o.base = Math.round(o.base * 0.6); o.rating = Math.max(1, o.rating - 1.5) }
  o.pay = o.base + o.tip;
  S.coins += o.pay; G.coinsRun = (G.coinsRun || 0) + o.pay; saveAll();
  audio.drop(Math.round(o.rating) - 2);
  const msg = o.rating >= 4.5 ? 'Shabash!' : o.rating >= 3.5 ? 'Thank you!' : o.rating >= 2.5 ? 'Hmm, okay.' : 'It is all broken!';
  toast(o.late ? `Late by ${fmt(o.late)}! ${I.icon} ${places[o.to].name} · ${'★'.repeat(Math.round(o.rating))} no tip  +₹${o.pay}` : `Delivered ${I.icon} to ${places[o.to].name} · ${'★'.repeat(Math.round(o.rating))} ${msg}  +₹${o.pay}`, o.late ? 'bad' : 'good');
  G.routeT = 0;
  if (G.free) { G.doneRun++; G.orders = G.orders.filter(x => x !== o); if (G.orders.filter(x => x.state === 'wait').length < 3) addOffer() }
  else if (G.orders.every(x => x.state === 'done')) G.finishIn = 1.0;
  renderObjectives();
}

// ---------- ride pose and camera
let shake = 0;
function poseRide(dt, inp) {
  const r = pl.ride; if (!r) return;
  r.root.position.set(pl.x, onSand(pl.x) ? 0.02 : 0, pl.z); r.root.rotation.set(0, pl.yaw, 0);
  r.body.rotation.z = pl.lean; r.steer.rotation.y = -pl.steer * 0.45;
  // the front of the scooty dips under braking
  r.body.rotation.x = lerp(r.body.rotation.x, inp.b && pl.v > 1 ? 0.035 : inp.g ? -0.015 : 0, Math.min(1, dt * 6));
  const wr = r.kind === 'cycle' ? 0.34 : r.kind === 'scooty' ? 0.26 : 0.31;
  for (const w of r.wheels) w.rotation.x += pl.v * dt / wr;
  if (r.kind === 'cycle') { pl.crank += (inp.g ? 1 : 0.0) * Math.abs(pl.v) * dt * 1.6; r.rider.pedal(pl.crank) }
  r.rider.head.rotation.y = -pl.steer * 0.3;
  // parcels visible in the box / on the bed
  const n = carried().length;
  if (r.box) r.box.visible = r.kind !== 'tempo';
  if (r.cargo && r.cargo.children.length !== n) {
    while (r.cargo.children.length) r.cargo.remove(r.cargo.children[0]);
    for (let k = 0; k < n; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.42), new THREE.MeshStandardMaterial({ color: ['#c89a60', '#d9b07a', '#b8864e'][k % 3], roughness: 0.9 })); b.position.set((k % 2 - 0.5) * 0.6, 0.2 + Math.floor(k / 4) * 0.38, (Math.floor(k / 2) % 2 - 0.5) * 0.7); b.castShadow = true; r.cargo.add(b) }
  }
  // headlight
  if (env.night > 0.3) { const fx = Math.sin(pl.yaw), fz = Math.cos(pl.yaw); headL.position.set(pl.x + fx * 0.8, 1.1, pl.z + fz * 0.8); headL.target.position.set(pl.x + fx * 16, 0, pl.z + fz * 16) }
  if (r.headlight) r.headlight.material.emissiveIntensity = 0.8 + env.night * 3;
}
function chaseCam(dt) {
  const k = pl.def.kind, back = k === 'tempo' ? 7.5 : k === 'cycle' ? 4.6 : 5.4, up = k === 'tempo' ? 3.4 : 2.5;
  const fx = Math.sin(pl.yaw), fz = Math.cos(pl.yaw);
  const sp = Math.abs(pl.v);
  const want = new THREE.Vector3(pl.x - fx * (back + sp * 0.06), up + sp * 0.03, pl.z - fz * (back + sp * 0.06));
  const look = new THREE.Vector3(pl.x + fx * 4, 1.2, pl.z + fz * 4);
  // keep the camera out of buildings: pull in if the spot behind is inside a block
  const tp = { x: want.x, z: want.z }; collide(tp, 0.8); want.x = tp.x; want.z = tp.z;
  if (!camInit) { camPos.copy(want); camLook.copy(look); camInit = true }
  camPos.lerp(want, Math.min(1, dt * 4.5)); camLook.lerp(look, Math.min(1, dt * 8));
  camera.position.copy(camPos);
  if (shake > 0) { camera.position.x += (Math.random() - 0.5) * shake * 0.4; camera.position.y += (Math.random() - 0.5) * shake * 0.3; shake = Math.max(0, shake - dt * 3) }
  camera.lookAt(camLook);
  const base = camera.userData.baseFov || 62; camera.fov = lerp(camera.fov, base + sp * 0.45, Math.min(1, dt * 3)); camera.updateProjectionMatrix();
  if (R3.grade) R3.grade.uniforms.uSpeed.value = clamp((sp - 12) / 14, 0, 1);
}

// ---------- HUD
const mini = $('mini'), mg = mini.getContext('2d');
const mapC = document.createElement('canvas'); mapC.width = mapC.height = 900; // 1 px = 1 m, centre = (450,450)
{
  const g = mapC.getContext('2d'), o = 450;
  g.fillStyle = '#3c4a34'; g.fillRect(0, 0, 900, 900);
  g.fillStyle = '#d9c08a'; g.fillRect(o + EDGE, 0, BEACH_X - EDGE, 900);
  g.fillStyle = '#2f7f9a'; g.fillRect(o + BEACH_X, 0, 900, 900);
  g.fillStyle = '#6e6a62'; g.fillRect(0, o + EDGE + 15, 900, 6);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x0 = X(i) + HW, z0 = X(j) + HW, s = P - 2 * HW;
    const d = (i >= 1 && i <= 2 && j >= 6 && j <= 7) ? 'w' : ((i === 4 && j === 5) || (i === 8 && j === 1)) ? 'p' : 'b';
    g.fillStyle = d === 'p' ? '#4f7a3a' : d === 'w' ? '#2f7f9a' : i < 5 && j < 5 ? '#6a5048' : i >= 5 && j < 5 ? '#4a5466' : i < 5 ? '#5a5a44' : '#5e5244';
    g.fillRect(o + x0, o + z0, s, s);
  }
  g.fillStyle = '#2f7f9a'; g.fillRect(o + LAKE.x0, o + LAKE.z0, LAKE.x1 - LAKE.x0, LAKE.z1 - LAKE.z0);
  g.fillStyle = '#c9c4b8';
  for (const e of edges) { const A = nodes[e.a], B = nodes[e.b]; g.fillRect(o + Math.min(A.x, B.x) - 5, o + Math.min(A.z, B.z) - 5, Math.abs(B.x - A.x) + 10, Math.abs(B.z - A.z) + 10) }
}
function drawMini() {
  const big = mini.classList.contains('big'), w = mini.width, h = mini.height, sc = big ? w / 820 : 1.25;
  mg.save(); mg.clearRect(0, 0, w, h);
  mg.beginPath(); if (big) mg.rect(0, 0, w, h); else mg.arc(w / 2, h / 2, w / 2, 0, 7); mg.clip();
  mg.fillStyle = '#25301f'; mg.fillRect(0, 0, w, h);
  mg.translate(w / 2, h / 2);
  if (!big) mg.rotate(Math.PI + pl.yaw);
  mg.scale(sc, sc);
  const cx = big ? 0 : pl.x, cz = big ? 0 : pl.z;
  mg.drawImage(mapC, -450 - cx, -450 - cz);
  const T = (x, z) => [x - cx, z - cz];
  mg.strokeStyle = '#ff3b30'; mg.lineWidth = (big ? 9 : 7) / sc * (big ? 1 : 0.8); mg.lineCap = 'round';
  for (const e of jams.st.list) { const A = nodes[e.a], B = nodes[e.b], [ax, az] = T(A.x, A.z), [bx, bz] = T(B.x, B.z), k = HW / P; mg.beginPath(); mg.moveTo(ax + (bx - ax) * k, az + (bz - az) * k); mg.lineTo(bx - (bx - ax) * k, bz - (bz - az) * k); mg.stroke() }
  for (const sg of SIG.list) { const n = nodes[sg.n], [x, z] = T(n.x, n.z); mg.fillStyle = '#ffd23f'; mg.fillRect(x - 2.5 / sc, z - 2.5 / sc, 5 / sc, 5 / sc) }
  for (const p of pus) if (p.got < 0) { const [x, z] = T(p.x, p.z); mg.fillStyle = '#4fd8ff'; mg.beginPath(); mg.arc(x, z, (big ? 6 : 4) / sc, 0, 7); mg.fill() }
  if (G.routePts) { mg.strokeStyle = G.navTarget && G.navTarget.kind === 'pick' ? '#ffb15e' : '#5dffa8'; mg.lineWidth = (big ? 6 : 4) / sc * (big ? 1 : 1); mg.lineJoin = 'round'; mg.beginPath(); G.routePts.forEach((p, i) => { const [x, z] = T(p[0], p[1]); i ? mg.lineTo(x, z) : mg.moveTo(x, z) }); mg.stroke() }
  for (const m of markerList()) { const [x, z] = T(m.x, m.z); mg.fillStyle = m.kind === 'pick' ? '#ffa24a' : '#4cff9a'; mg.beginPath(); mg.arc(x, z, (big ? 9 : 6) / sc, 0, 7); mg.fill(); mg.strokeStyle = '#0008'; mg.lineWidth = 2 / sc; mg.stroke() }
  if (rival.st.on) { const [x, z] = T(rival.st.x, rival.st.z); mg.fillStyle = '#b388ff'; mg.beginPath(); mg.arc(x, z, (big ? 8 : 5) / sc, 0, 7); mg.fill() }
  if (big) { for (const c of W.cups) if (!S.cups.includes(c.i)) { mg.fillStyle = '#ffd23f'; mg.fillRect(c.x - 3 / sc, c.z - 3 / sc, 6 / sc, 6 / sc) } }
  // you
  mg.save(); const [px, pz] = T(pl.x, pl.z); mg.translate(px, pz); mg.rotate(-pl.yaw + Math.PI); mg.scale(1 / sc, 1 / sc);
  mg.fillStyle = '#fff'; mg.strokeStyle = '#ff6b3d'; mg.lineWidth = 3; mg.beginPath(); mg.moveTo(0, -10); mg.lineTo(7, 8); mg.lineTo(0, 4); mg.lineTo(-7, 8); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
  mg.restore();
  if (!big) { mg.strokeStyle = 'rgba(255,255,255,.5)'; mg.lineWidth = 3; mg.beginPath(); mg.arc(w / 2, h / 2, w / 2 - 1.5, 0, 7); mg.stroke(); mg.fillStyle = '#fff'; mg.font = '700 13px system-ui'; mg.textAlign = 'center'; const a = Math.PI + pl.yaw; mg.fillText('N', w / 2 + Math.sin(-a) * (w / 2 - 12) * -1, h / 2 - Math.cos(-a) * (w / 2 - 12) + 4) }
}
mini.addEventListener('click', () => mini.classList.toggle('big'));
let hudT = 0;
function hud(dt) {
  drawMini();
  hudT -= dt; if (hudT > 0) return; hudT = 0.12;
  $('spd').textContent = Math.round(Math.abs(pl.v) * 3.6);
  $('rideName').textContent = pl.def.name;
  if (G.free) {
    const h = Math.floor(G.hour % 24), m = Math.floor((G.hour % 1) * 60);
    $('timer').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    $('timerSub').textContent = `₹${G.coinsRun || 0} today · ${G.doneRun || 0} delivered`;
  } else {
    const L = G.level;
    $('timer').textContent = L.deadline ? fmt(L.deadline - G.t) : fmt(G.t);
    $('timer').classList.toggle('warn', !!L.deadline && L.deadline - G.t < 20);
    $('timerSub').textContent = L.deadline ? 'left' : L.goal.type === 'time' ? `goal ${fmt(L.goal.t)}` : '';
  }
  const t = G.navTarget;
  if (t) {
    const d = routeLen(G.routePts || []), e = eta(G.routePts), due = t.o && t.o.due ? t.o.due - G.t : null;
    const etaTxt = `ETA ${fmt(e)}` + (due != null ? ` · <span class="${e > due ? 'late' : 'ok'}">${due < 0 ? 'late' : fmt(due) + ' left'}</span>` : '');
    $('nav').innerHTML = `<b>${t.kind === 'pick' ? 'Pick up' : 'Deliver'}</b> ${esc(t.name)} · ${d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km'} · ${etaTxt}`; show('nav', true);
  } else show('nav', false);
  // two ways to go: say what each one costs, let the rider pick
  if (G.routes) {
    const r = G.routes, other = G.altRoute ? 'fast' : 'short', oe = other === 'fast' ? r.fastEta : r.shortEta, ce = G.altRoute ? r.shortEta : r.fastEta;
    $('routeBtn').innerHTML = `⇄ ${other === 'fast' ? 'Avoid traffic' : 'Shortest way'} <small>${fmt(oe)} (${oe < ce ? '−' : '+'}${Math.round(Math.abs(oe - ce))} s)</small>`; show('routeBtn', true);
  } else show('routeBtn', false);
  // the signal ahead and how long it stays that way
  {
    let best = null, bd = 50; const fx = Math.sin(pl.yaw), fz = Math.cos(pl.yaw);
    for (const sg of SIG.list) { const n = nodes[sg.n], dx = n.x - pl.x, dz = n.z - pl.z, ah = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx); if (ah > HW && ah < bd && lat < 8) { bd = ah; best = sg.n } }
    if (best != null) { const h = Math.abs(fx) > Math.abs(fz), li = light(best, h); $('sigTag').innerHTML = `<i class="l ${li}"></i>${G.waveT > 0 ? 'Green wave' : Math.ceil(lightLeft(best, h)) + ' s'} · ${Math.round(bd)} m`; show('sigTag', true) } else show('sigTag', false);
  }
  const ups = []; if (G.boostT > 0) ups.push(`⚡ ${Math.ceil(G.boostT)}s`); if (G.wrap > 0) ups.push(`🫧 ×${G.wrap}`); if (G.thermoT > 0) ups.push(`🧊 ${Math.ceil(G.thermoT)}s`); if (G.waveT > 0) ups.push(`🚦 ${Math.ceil(G.waveT)}s`);
  $('ups').textContent = ups.join('  '); show('ups', ups.length > 0);
  $('where').textContent = DISTRICT_NAME[districtAt(pl.x, pl.z)] || '';
  if (G.level && G.level.rival) { show('rivalTag', true); $('rivalTag').textContent = G.level.rival.beat ? `Rocky ${G.rocky}/${G.orders.length} · You ${G.orders.filter(o => o.state === 'done').length}/${G.orders.length}` : (rival.st.done ? 'Rocky arrived' : `Rocky: ${Math.round(routeLen(rival.st.pts.slice(rival.st.i)) + Math.hypot(rival.st.pts[Math.min(rival.st.i, rival.st.pts.length - 1)][0] - rival.st.x, rival.st.pts[Math.min(rival.st.i, rival.st.pts.length - 1)][1] - rival.st.z))} m to go`) }
  renderObjectives(true);
}
let objHTML = '';
function renderObjectives(light) {
  let h = '';
  if (G.free) {
    h += `<div class="objT">Free ride · ${pl.def.name} carries ${capOf()}</div>`;
    const c = carried(); if (c.length) h += c.map(o => orderRow(o)).join('');
    const w = G.orders.filter(o => o.state === 'wait').slice(0, 3);
    h += w.map(o => `<div class="ord off"><i>${ITEMS[o.item].icon}</i><span>${esc(places[o.from].name)} → ${esc(places[o.to].name)}<small>₹${o.base}+tip · ${Math.round(o.dist / 10) * 10} m · ${fmt(o.allow)} to deliver</small></span></div>`).join('');
    h += `<div class="objG">☕ ${S.cups.length}/${W.cups.length} golden cups · ₹${S.coins}</div>`;
  } else if (G.level) {
    h += `<div class="objT">${esc(G.level.title)}</div><div class="objG">★ ${esc(G.level.goal.text)}</div>`;
    h += G.orders.map(o => orderRow(o)).join('');
  }
  if (h !== objHTML) { objHTML = h; $('obj').innerHTML = h }
}
function orderRow(o) {
  const I = ITEMS[o.item], st = o.state === 'done' ? '✓' : o.state === 'carry' ? '' : '';
  const bar = (v, cls) => `<b class="bar ${cls}"><u style="width:${Math.round(v)}%"></u></b>`;
  const left = o.due ? o.due - G.t : null;
  const sub = o.state === 'wait' ? `at ${esc(places[o.from].name)}` : o.state === 'carry' ? `to ${esc(places[o.to].name)}${left != null ? ` · <em class="${left < 0 ? 'late' : left < 20 ? 'soon' : ''}">${left < 0 ? 'late ' + fmt(-left) : fmt(left) + ' left'}</em>` : ''}` : `done ${'★'.repeat(Math.round(o.rating || 0))}`;
  return `<div class="ord ${o.state}"><i>${I.icon}</i><span>${esc(I.name)} ${st}<small>${sub}</small>${o.state === 'carry' ? bar(o.cond, o.cond < 60 ? 'low' : '') + (I.heat ? bar(o.heat, I.cold ? 'cold' : 'hot') : '') : ''}</span></div>`;
}

// ---------- level end
function finishLevel() {
  if (G.mode !== 'play') return;
  const L = G.level;
  const minCond = Math.min(...G.orders.map(o => o.cond)), minHeat = Math.min(...G.orders.filter(o => ITEMS[o.item].heat).map(o => o.heat).concat([100]));
  let goal = false;
  if (L.goal.type === 'time') goal = G.t <= L.goal.t;
  if (L.goal.type === 'hot') goal = minHeat >= L.goal.v;
  if (L.goal.type === 'care') goal = minCond >= L.goal.v;
  if (L.goal.type === 'rival' || L.goal.type === 'beat') goal = !G.rivalWon;
  const third = L.goal.type === 'care' ? G.crashes <= 1 : minCond >= 85;
  const stars = 1 + (goal ? 1 : 0) + (third ? 1 : 0);
  const prev = S.stars[L.id] || 0;
  const bonus = Math.max(0, stars - prev) * 25;
  S.stars[L.id] = Math.max(prev, stars); S.coins += bonus;
  if (!S.best[L.id] || G.t < S.best[L.id]) S.best[L.id] = Math.round(G.t * 10) / 10;
  let rewardNote = '';
  if (L.reward && !S.owned.includes(L.reward)) { S.owned.push(L.reward); S.ride = L.reward; rewardNote = `New ride: <b>${rideById(L.reward).name}</b> is yours!` }
  saveAll();
  G.mode = 'result'; audio.win(); audio.engine(pl.def.kind, 0, 0, false); rival.stop();
  show('hud', false); show('touchCtl', false);
  const quote = L.outro[0];
  $('resEyebrow').textContent = `Job ${L.id} · ${CHAPTERS[L.ch].name}`;
  $('resTitle').textContent = stars === 3 ? 'Perfect delivery!' : 'Delivered!';
  $('resStars').innerHTML = [0, 1, 2].map(i => `<i class="${i < stars ? 'on' : ''}" style="animation-delay:${0.2 + i * 0.25}s">★</i>`).join('');
  $('resGoals').innerHTML = `<div class="goal ok">Every order delivered</div><div class="goal ${goal ? 'ok' : ''}">${esc(L.goal.text)}</div><div class="goal ${third ? 'ok' : ''}">${L.goal.type === 'care' ? 'At most one bump' : 'Every parcel 85% safe'}</div>`;
  $('resStats').innerHTML = `<div><b>${fmt(G.t)}</b><span>time</span></div><div><b>${Math.round(minCond)}%</b><span>parcel safe</span></div><div><b>₹${G.coinsRun + bonus}</b><span>earned</span></div><div><b>${G.coinPick || 0}</b><span>coins</span></div>` + (G.redJumps ? `<div><b>${G.redJumps}</b><span>challans</span></div>` : '');
  $('resQuote').innerHTML = dlgHTML(quote) + (L.outro.length > 1 ? L.outro.slice(1).map(dlgHTML).join('') : '');
  $('resNote').innerHTML = rewardNote; show('resNote', !!rewardNote);
  const next = LEVELS.find(l => l.id === L.id + 1);
  show('resNext', !!next); $('resNext').textContent = next ? 'Next job ▶' : '';
  $('resNext').onclick = () => { audio.click(); openBrief(next) };
  $('resRetry').onclick = () => { audio.click(); openBrief(L) };
  show('result', true);
  if (L.id === 12) setTimeout(() => toast('Free ride is open: the whole city is yours!', 'gold'), 600);
}
function failLevel() {
  G.mode = 'result'; audio.fail(); audio.engine(pl.def.kind, 0, 0, false); rival.stop(); show('hud', false); show('touchCtl', false);
  const L = G.level;
  $('resEyebrow').textContent = `Job ${L.id} · ${CHAPTERS[L.ch].name}`;
  $('resTitle').textContent = L.id === 10 ? 'The train has left!' : 'Too late!';
  $('resStars').innerHTML = [0, 1, 2].map(() => '<i>★</i>').join('');
  $('resGoals').innerHTML = `<div class="goal">Deliver before the clock runs out (${fmt(L.deadline)})</div>`;
  $('resStats').innerHTML = `<div><b>${G.orders.filter(o => o.state === 'done').length}/${G.orders.length}</b><span>delivered</span></div>`;
  $('resQuote').innerHTML = dlgHTML(['didi', 'Never mind, Munna. Try a shorter way. Watch the minimap!']);
  show('resNote', false); show('resNext', false);
  $('resRetry').onclick = () => { audio.click(); openBrief(L) };
  show('result', true);
}

// ---------- dialogue + brief
function face(who) { const p = PEOPLE[who]; return `<span class="face" style="background:${p.col}">${p.ini}</span>` }
function dlgHTML([who, text]) { return `<div class="line">${face(who)}<div><b>${esc(PEOPLE[who].name)}</b><p>${esc(text)}</p></div></div>` }
let dlgQ = [], dlgDone = null;
function dialog(lines, done) { dlgQ = lines.slice(); dlgDone = done; G.mode = 'dlg'; show('dlg', true); nextLine() }
function nextLine() {
  const l = dlgQ.shift();
  if (!l) { show('dlg', false); const d = dlgDone; dlgDone = null; d && d(); return }
  $('dlgBody').innerHTML = dlgHTML(l); audio.click();
}
$('dlg').addEventListener('click', () => nextLine());
function openBrief(L) {
  ['menu', 'map', 'result', 'garage', 'pauseCard'].forEach(id => show(id, false)); show('hud', false); show('touchCtl', false);
  // park at the start and show the story first
  const rideId = L.ride || (S.owned.includes(S.ride) && S.ride !== 'saathi' ? S.ride : (S.owned.includes('chameli') ? 'chameli' : S.ride));
  setRide(rideId); placeAt(L.start); applyTime(L.hour, L.rain ? 1 : 0); env.wet = L.rain ? 1 : 0;
  G.mode = 'brief'; camInit = false; chaseCam(1);
  dialog(L.intro, () => {
    G.mode = 'brief'; $('brCtl').append($('ctlChips'), $('ctlHelp'), $('camPrevBrief'));
    $('brEyebrow').textContent = `Job ${L.id} of 12 · ${CHAPTERS[L.ch].name}`;
    $('brTitle').textContent = L.title;
    $('brOrders').innerHTML = L.orders.map(o => `<div>${ITEMS[o.item].icon} ${esc(ITEMS[o.item].name)}: <b>${esc(places[o.from].name)}</b> → <b>${esc(places[o.to].name)}</b></div>`).join('');
    $('brGoal').innerHTML = `<div><u>★</u>Deliver everything</div><div><u>★</u>${esc(L.goal.text)}</div><div><u>★</u>${L.goal.type === 'care' ? 'At most one bump' : 'Every parcel 85% safe'}</div>` + (L.deadline ? `<div class="dl">⏱ Must arrive within ${fmt(L.deadline)}</div>` : '');
    $('brRide').innerHTML = `Riding <b>${esc(rideById(rideId).name)}</b> · carries ${rideById(rideId).cap}${L.ride ? '' : ' · change in the Garage'}`;
    $('brStart').onclick = () => { audio.click(); begin(() => startLevel(L)) };
    renderCtl();
    show('brief', true);
  });
}
// how will you ride? (laptops: keys or the webcam; phones: touch/tilt)
function renderCtl() {
  const box = $('ctlChips'); if (isTouch) { box.innerHTML = ''; return }
  box.innerHTML = ['keys', 'cam'].map(c => `<button class="chip ${G.ctl === c ? 'sel' : ''}" data-c="${c}">${c === 'keys' ? '⌨️ Keys' : '📷 Camera handlebars'}</button>`).join('');
  box.querySelectorAll('button').forEach(b => b.onclick = () => { audio.click(); G.ctl = b.dataset.c; localStorage.setItem('jd-ctl', G.ctl); renderCtl(); if (G.ctl === 'cam') warmCam() });
  $('ctlHelp').textContent = G.ctl === 'cam' ? 'Hold both fists up like a handlebar. Tip it like a wheel to turn. Drop your hands to brake.' : '↑ go · ↓ brake/back · ← → steer · H horn · R back on road · M big map · G other route';
  show('camPrevBrief', G.ctl === 'cam');
}
async function warmCam() {
  $('ctlHelp').textContent = 'Starting the camera…';
  try { await cam.start(t => $('ctlHelp').textContent = t); $('camPrevBrief').innerHTML = ''; $('camPrevBrief').appendChild(cam.preview); $('ctlHelp').textContent = 'Hold both fists up like a handlebar. Tip it like a wheel to turn. Drop your hands to brake.' }
  catch (e) { $('ctlHelp').textContent = 'Camera did not start (' + (e.message || e) + '). Using keys.'; G.ctl = 'keys'; renderCtl() }
}
async function begin(go) {
  audio.unlock();
  if (isTouch) {
    try { if (document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen(); if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape') } catch (e) {}
    if (tiltOn) { await tilt.start(); setTimeout(() => tilt.recenter(), 300) }
  }
  if (G.ctl === 'cam' && !cam.st.on) { try { await cam.start(() => {}) } catch (e) { G.ctl = 'keys' } }
  camInit = false;
  // a 3-2-1 so you can get a grip
  show('count', true); let n = 3; $('count').textContent = n; audio.beep(false);
  go(); G.mode = 'count';
  const iv = setInterval(() => { n--; if (n > 0) { $('count').textContent = n; audio.beep(false) } else { clearInterval(iv); $('count').textContent = 'Go!'; audio.beep(true); G.mode = 'play'; setTimeout(() => show('count', false), 600) } }, 650);
}

// ---------- map
function openMap() {
  G.mode = 'map'; ['menu', 'result', 'garage', 'pauseCard', 'brief'].forEach(id => show(id, false)); show('hud', false); show('touchCtl', false);
  let h = '';
  CHAPTERS.forEach((c, ci) => {
    h += `<div class="chap" style="--c:${c.col}"><div class="chapT"><b>${ci + 1}. ${esc(c.name)}</b><span>${esc(c.blurb)}</span></div><div class="nodes">`;
    for (const L of LEVELS.filter(l => l.ch === ci)) {
      const st = S.stars[L.id] || 0, ok = unlocked(L.id);
      h += `<button class="node ${ok ? '' : 'locked'} ${st ? 'done' : ''}" data-id="${L.id}" ${ok ? '' : 'disabled'}><em>${ok ? L.id : '🔒'}</em><b>${esc(L.title)}</b><span class="st">${[0, 1, 2].map(i => `<i class="${i < st ? 'on' : ''}">★</i>`).join('')}</span></button>`;
    }
    h += '</div></div>';
  });
  $('mapBody').innerHTML = h;
  $('mapStars').textContent = `★ ${totalStars()}/36 · ₹${S.coins}`;
  $('mapBody').querySelectorAll('.node').forEach(b => b.onclick = () => { audio.click(); openBrief(LEVELS.find(l => l.id === +b.dataset.id)) });
  show('map', true);
}

// ---------- garage
function openGarage() {
  G.mode = 'garage'; ['menu', 'map'].forEach(id => show(id, false));
  let idx = Math.max(0, RIDES.findIndex(r => r.id === S.ride));
  const paint = () => {
    const r = RIDES[idx]; setRide(r.id); placeAt('didi');
    const owned = S.owned.includes(r.id), story = r.story && !owned;
    $('gName').textContent = r.name; $('gBlurb').textContent = r.blurb;
    $('gStats').innerHTML = [['Top speed', Math.round(r.max * 3.6) + ' km/h', r.max / 27], ['Pickup', '', r.acc / 8], ['Carries', r.cap + ' parcels', r.cap / 8]].map(([a, b, v]) => `<div class="gs"><span>${a}</span><b class="bar"><u style="width:${Math.round(v * 100)}%"></u></b><em>${b}</em></div>`).join('');
    const btn = $('gBuy');
    if (owned) { btn.textContent = S.ride === r.id ? 'Riding this ✓' : 'Ride this'; btn.disabled = S.ride === r.id; btn.onclick = () => { S.ride = r.id; saveAll(); audio.click(); paint() } }
    else if (story) { btn.textContent = 'Earned in Job 3'; btn.disabled = true }
    else { btn.textContent = `Buy for ₹${r.cost}`; btn.disabled = S.coins < r.cost; btn.onclick = () => { if (S.coins < r.cost) return; S.coins -= r.cost; S.owned.push(r.id); S.ride = r.id; saveAll(); audio.drop(3); paint() } }
    $('gCoins').textContent = `₹${S.coins}`;
    $('gDots').innerHTML = RIDES.map((x, i) => `<i class="${i === idx ? 'on' : ''} ${S.owned.includes(x.id) ? 'own' : ''}"></i>`).join('');
  };
  $('gPrev').onclick = () => { idx = (idx + RIDES.length - 1) % RIDES.length; audio.click(); paint() };
  $('gNext').onclick = () => { idx = (idx + 1) % RIDES.length; audio.click(); paint() };
  paint(); show('garage', true);
}

// ---------- pause / menus
function pause(v) {
  if (v && G.mode === 'play') { G.mode = 'pause'; show('pauseCard', true); audio.engine(pl.def.kind, 0, 0, false) }
  else if (!v && G.mode === 'pause') { G.mode = 'play'; show('pauseCard', false) }
}
$('pauseBtn').onclick = () => { audio.click(); pause(true) };
$('routeBtn').addEventListener('click', () => switchRoute());
$('pResume').onclick = () => { audio.click(); pause(false) };
$('pRestart').onclick = () => { audio.click(); show('pauseCard', false); if (G.free) begin(startFree); else openBrief(G.level) };
$('pRecenter').onclick = () => { tilt.recenter(); respawn(); pause(false) };
$('pHome').onclick = () => { audio.click(); goHome() };
function goHome() {
  ['map', 'result', 'garage', 'pauseCard', 'brief', 'hud', 'touchCtl', 'dlg', 'help'].forEach(id => show(id, false));
  G.mode = 'menu'; rival.stop(); if (pl.def) audio.engine(pl.def.kind, 0, 0, false); audio.rain(0); ribbon.mesh.visible = false; markers([]);
  setRide(S.ride); placeAt('didi'); applyTime(17.2, 0); env.wet = 0;
  $('progTag').innerHTML = `★ <b>${totalStars()}</b>/36 · ₹<b>${S.coins}</b> · ☕ ${S.cups.length}/${W.cups.length}`;
  $('freeBtn').textContent = (S.stars[12] ? '' : '') + 'Free ride: the open city';
  show('menu', true);
}
$('playBtn').onclick = () => { audio.unlock(); audio.click(); const next = LEVELS.find(l => !S.stars[l.id]); if (next && next.id === 1 && !S.stars[1]) openBrief(next); else openMap() };
$('freeBtn').onclick = () => { audio.unlock(); audio.click(); show('menu', false); G.mode = 'brief'; $('frRide').innerHTML = `Riding <b>${esc(rideById(S.ride).name)}</b> · carries ${rideById(S.ride).cap}`; renderCtl2(); show('freeCard', true) };
$('frStart').onclick = () => { audio.click(); show('freeCard', false); begin(startFree) };
$('frBack').onclick = () => { audio.click(); show('freeCard', false); goHome() };
function renderCtl2() { $('frCtl').append($('ctlChips'), $('ctlHelp'), $('camPrevBrief')); renderCtl() }
$('brBack').onclick = () => { audio.click(); openMap() };
$('garageBtn').onclick = () => { audio.click(); openGarage() };
$('gBack').onclick = () => { audio.click(); goHome() };
$('mapBack').onclick = () => { audio.click(); goHome() };
$('resMap').onclick = () => { audio.click(); openMap() };
$('helpBtn').onclick = () => { audio.click(); show('help', true) };
$('helpClose').onclick = () => { audio.click(); show('help', false) };
$('muteBtn').onclick = () => { const on = audio.toggle(); $('muteBtn').textContent = on ? 'Sound: on' : 'Sound: off' };
$('muteBtn').textContent = audio.muted ? 'Sound: off' : 'Sound: on';

// ---------- big screen with a phone as the handlebar
$('screenBtn').onclick = async () => {
  audio.unlock(); audio.click();
  const code = net.newCode();
  $('roomCode').textContent = code; $('roomUrl').textContent = location.origin + location.pathname + '#join-' + code;
  $('roomStat').textContent = 'Opening the room…'; show('room', true); show('menu', false);
  try {
    const h = await net.host(code);
    $('roomStat').textContent = 'Room open. On your phone, open the link above (or type the code on this page on your phone).';
    h.on('in', d => { remote.s = +d.s || 0; remote.g = +d.g || 0; remote.b = +d.b || 0; remote.t = performance.now(); if (d.h) honk() });
    h.onPeers(ps => { if (ps.length) { $('roomStat').textContent = 'Phone connected! Pick a job.'; G.ctl = 'phone'; setTimeout(() => { show('room', false); openMap() }, 900) } });
  } catch (e) { $('roomStat').textContent = 'Could not open a room (' + (e.code || e.message || e) + '). Check the internet and try again.' }
};
$('roomClose').onclick = () => { show('room', false); goHome() };
$('joinBtn').onclick = () => { const c = prompt('Room code shown on the big screen:'); if (c && /^[a-z]{4}$/i.test(c.trim())) { location.hash = '#join-' + c.trim().toUpperCase(); location.reload() } };

// ---------- portrait phones: ask to turn
const orient = () => { show('rotate', isTouch && innerHeight > innerWidth && (G.mode === 'play' || G.mode === 'count')) };
addEventListener('resize', orient); setInterval(orient, 800);

function render() { R3.render() }

// ---------- start
goHome();
G.ctl = isTouch ? 'touch' : (G.ctl === 'phone' ? 'keys' : G.ctl);
const ql = qs.get('level');
if (ql) { const L = LEVELS.find(l => l.id === +ql); if (L) { startLevel(L); G.mode = 'play' } }
if (qs.has('free')) { startFree(); G.mode = 'play' }
setTimeout(() => $('loading').classList.add('done'), 200);
}

// ---------- the phone as a handlebar for a big screen
function startPad(code) {
  document.body.classList.add('padMode');
  ['loading', 'menu'].forEach(id => $(id) && $(id).classList.add('hide'));
  show('padPage', true);
  const tilt = makeTilt();
  const st = { s: 0, g: 0, b: 0, h: 0, tiltOn: localStorage.getItem('jd-tilt') !== '0', padId: null, padS: 0 };
  $('padCode').textContent = code;
  let link = null;
  $('padStatus').textContent = 'Connecting to the big screen…';
  net.join(code).then(l => { link = l; $('padStatus').textContent = 'Connected! Choose a job on the big screen.'; l.onLost = () => $('padStatus').textContent = 'Lost the screen. Reload to join again.' })
    .catch(e => $('padStatus').textContent = 'Could not join (' + (e.code || e) + '). Check the code.');
  const setT = v => { st.tiltOn = v; localStorage.setItem('jd-tilt', v ? '1' : '0'); $('pTilt').textContent = 'Tilt: ' + (v ? 'on' : 'off'); show('pSteer', !v); if (v) tilt.start().then(() => tilt.recenter()) };
  $('pTilt').onclick = () => setT(!st.tiltOn); setT(st.tiltOn);
  $('pStart').onclick = async () => { show('pStart', false); try { if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen(); if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape') } catch (e) {} if (st.tiltOn) { await tilt.start(); tilt.recenter() } };
  const hold = (el, k) => { el.addEventListener('pointerdown', e => { e.preventDefault(); st[k] = 1; el.classList.add('down') }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, e => { st[k] = 0; el.classList.remove('down') }) };
  hold($('pGo'), 'g'); hold($('pBrake'), 'b');
  $('pHorn').addEventListener('pointerdown', e => { e.preventDefault(); st.h = 1; setTimeout(() => st.h = 0, 200) });
  const pad = $('pSteer'), knob = $('pKnob');
  const mv = e => { if (st.padId !== e.pointerId) return; const r = pad.getBoundingClientRect(); st.padS = clamp((e.clientX - (r.left + r.width / 2)) / (r.width * 0.38), -1, 1); knob.style.transform = `translateX(${st.padS * r.width * 0.3}px)` };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); st.padId = e.pointerId; pad.setPointerCapture(e.pointerId); mv(e) });
  pad.addEventListener('pointermove', mv);
  const up = e => { if (st.padId !== e.pointerId) return; st.padId = null; st.padS = 0; knob.style.transform = '' };
  pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  setInterval(() => {
    st.s = st.tiltOn && tilt.live() ? clamp(tilt.read().bank * 1.15, -1, 1) : st.padS;
    if (link) link.emit('in', { s: +st.s.toFixed(3), g: st.g, b: st.b, h: st.h });
    $('pBar').style.transform = `rotate(${st.s * 35}deg)`;
  }, 40);
}
