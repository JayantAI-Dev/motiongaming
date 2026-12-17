// The little RC cars, built from rounded shapes: glossy painted shells, rubber tyres with rims,
// a whip antenna with a ball on top, lights, and (for Chhotu) the parts Nanu adds along the way.
// Car forward is +z. About 1 unit long.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { softDot, shadowBlob } from './scene.js?v=6';

const G = {};
const geo = (k, f) => G[k] || (G[k] = f());
const paint = (c, metal = 0) => new THREE.MeshPhysicalMaterial({ color: c, metalness: metal ? 0.95 : 0.15, roughness: metal ? 0.18 : 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
const rubber = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.88, metalness: 0 });
const chrome = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.16, metalness: 1 });
const dark = new THREE.MeshStandardMaterial({ color: 0x24272d, roughness: 0.55, metalness: 0.3 });
const glass = new THREE.MeshPhysicalMaterial({ color: 0x0c1a22, roughness: 0.05, metalness: 0.2, clearcoat: 1, transparent: true, opacity: 0.88 });
const headM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dc, emissiveIntensity: 2.2 });

function tyreGeo(r, w) {
  // a tyre with rounded shoulders and tread blocks (lathe), rim separate
  return geo('tyre' + r + w, () => {
    const pr = [], n = 10;
    for (let i = 0; i <= n; i++) { const t = i / n, a = t * Math.PI; pr.push(new THREE.Vector2(r * 0.62 + Math.sin(a) * r * 0.38, (t - 0.5) * w)) }
    const g = new THREE.LatheGeometry(pr, 22); g.rotateZ(Math.PI / 2); return g;
  });
}
function treadGeo(r, w) {
  return geo('tread' + r + w, () => {
    const parts = [], box = new THREE.BoxGeometry(w * 0.84, r * 0.09, r * 0.2);
    for (let k = 0; k < 14; k++) { const g = box.clone(); const a = k / 14 * Math.PI * 2; g.translate(0, r * 0.985, 0); g.rotateX(a); parts.push(g) }
    return mergeGeos(parts);
  });
}
function mergeGeos(list) {
  // tiny merge for non-indexed / indexed boxes with position+normal+uv
  let n = 0; const g0 = list.map(g => g.index ? g.toNonIndexed() : g); g0.forEach(g => n += g.attributes.position.count);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of g0) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
function wheel(r, w, rimCol) {
  const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin);
  const tyre = new THREE.Mesh(tyreGeo(r, w), rubber); tyre.castShadow = true; spin.add(tyre);
  const tread = new THREE.Mesh(treadGeo(r, w), rubber); spin.add(tread);
  const rim = new THREE.Mesh(geo('rim' + r + w, () => { const c = new THREE.CylinderGeometry(r * 0.6, r * 0.6, w * 1.02, 18); c.rotateZ(Math.PI / 2); return c }), new THREE.MeshStandardMaterial({ color: rimCol, roughness: 0.25, metalness: 0.9 }));
  spin.add(rim);
  // spokes so the spin reads
  for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(geo('spoke' + r, () => new THREE.BoxGeometry(w * 1.06, r * 0.12, r * 1.05)), dark); s.rotation.x = k / 5 * Math.PI; spin.add(s) }
  const hub = new THREE.Mesh(geo('hub' + r, () => { const c = new THREE.CylinderGeometry(r * 0.16, r * 0.16, w * 1.12, 10); c.rotateZ(Math.PI / 2); return c }), chrome); spin.add(hub);
  g.userData.spin = spin; return g;
}

// opts: body 'sport' | 'buggy' | 'truck', color, trim, metal, number
export function makeCar(opts) {
  const { body = 'sport', color = 0x7ff0dc, trim = 0x1b2b2a, metal = 0 } = opts;
  const car = new THREE.Group(), chassis = new THREE.Group(), shell = new THREE.Group();
  car.add(chassis); chassis.add(shell);
  const pm = paint(color, metal), tm = paint(trim);
  const isTruck = body === 'truck', isBuggy = body === 'buggy';
  const wr = isTruck ? 0.2 : 0.14, ww = isTruck ? 0.16 : 0.12, track = isTruck ? 0.34 : 0.3, base = 0.34;
  const rideY = wr + (isTruck ? 0.1 : 0.02);
  shell.position.y = rideY;
  // chassis plate
  const plate = new THREE.Mesh(geo('plate' + body, () => new RoundedBoxGeometry(0.5, 0.05, 0.9, 2, 0.02)), dark); plate.position.y = 0.02; plate.castShadow = true; shell.add(plate);
  if (body === 'sport') {
    const b = new THREE.Mesh(geo('sportBody', () => { const g = new RoundedBoxGeometry(0.56, 0.16, 1.0, 4, 0.07); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); if (y > 0) p.setY(i, y - Math.max(0, z) * 0.12 + Math.max(0, -z - 0.3) * 0.05) } g.computeVertexNormals(); return g }), pm);
    b.position.y = 0.1; b.castShadow = true; shell.add(b);
    const cab = new THREE.Mesh(geo('sportCab', () => { const g = new THREE.SphereGeometry(0.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1.05, 0.75, 1.6); return g }), glass); cab.position.set(0, 0.17, -0.05); cab.castShadow = true; shell.add(cab);
    const stripe = new THREE.Mesh(geo('stripe', () => new RoundedBoxGeometry(0.1, 0.02, 0.98, 2, 0.008)), tm); stripe.position.set(0, 0.185, 0.0); stripe.rotation.x = 0.06; shell.add(stripe);
    // side pods
    for (const s of [-1, 1]) { const pod = new THREE.Mesh(geo('pod', () => new RoundedBoxGeometry(0.08, 0.1, 0.42, 2, 0.03)), tm); pod.position.set(s * 0.29, 0.1, -0.05); shell.add(pod) }
  } else if (isBuggy) {
    const b = new THREE.Mesh(geo('buggyBody', () => new RoundedBoxGeometry(0.44, 0.13, 0.86, 3, 0.05)), pm); b.position.y = 0.09; b.castShadow = true; shell.add(b);
    const nose = new THREE.Mesh(geo('buggyNose', () => { const g = new RoundedBoxGeometry(0.4, 0.08, 0.3, 2, 0.03); g.rotateX(0.35); return g }), pm); nose.position.set(0, 0.16, 0.3); shell.add(nose);
    // roll cage of tubes
    const tube = new THREE.MeshStandardMaterial({ color: trim, roughness: 0.35, metalness: 0.6 });
    const bar = (a, b) => { const v = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(geo('tube', () => new THREE.CylinderGeometry(0.018, 0.018, 1, 8)), tube); m.scale.y = v.length(); m.position.copy(a).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); m.castShadow = true; shell.add(m) };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    for (const s of [-1, 1]) { bar(V(s * 0.18, 0.15, 0.18), V(s * 0.15, 0.36, 0.02)); bar(V(s * 0.15, 0.36, 0.02), V(s * 0.16, 0.36, -0.22)); bar(V(s * 0.16, 0.36, -0.22), V(s * 0.19, 0.15, -0.34)) }
    bar(V(-0.15, 0.36, 0.02), V(0.15, 0.36, 0.02)); bar(V(-0.16, 0.36, -0.22), V(0.16, 0.36, -0.22));
    const seat = new THREE.Mesh(geo('seat', () => new RoundedBoxGeometry(0.2, 0.16, 0.16, 2, 0.04)), dark); seat.position.set(0, 0.22, -0.12); shell.add(seat);
    const eng = new THREE.Mesh(geo('eng', () => new RoundedBoxGeometry(0.26, 0.12, 0.16, 2, 0.03)), chrome); eng.position.set(0, 0.2, -0.36); shell.add(eng);
  } else {
    const b = new THREE.Mesh(geo('truckBody', () => new RoundedBoxGeometry(0.58, 0.2, 0.96, 4, 0.07)), pm); b.position.y = 0.16; b.castShadow = true; shell.add(b);
    const cab = new THREE.Mesh(geo('truckCab', () => new RoundedBoxGeometry(0.46, 0.18, 0.4, 3, 0.06)), pm); cab.position.set(0, 0.33, -0.04); cab.castShadow = true; shell.add(cab);
    const win = new THREE.Mesh(geo('truckWin', () => new RoundedBoxGeometry(0.47, 0.11, 0.34, 2, 0.04)), glass); win.position.set(0, 0.35, -0.03); shell.add(win);
    const bump = new THREE.Mesh(geo('bump', () => new RoundedBoxGeometry(0.6, 0.06, 0.06, 2, 0.02)), tm); bump.position.set(0, 0.1, 0.5); shell.add(bump);
    for (const s of [-1, 1]) { const lb = new THREE.Mesh(geo('lightbar', () => new THREE.SphereGeometry(0.03, 10, 8)), headM); lb.position.set(s * 0.12, 0.44, 0.08); shell.add(lb) }
  }
  // headlights and tail lights
  const hl = isTruck ? 0.18 : 0.11, hz = isTruck ? 0.48 : body === 'sport' ? 0.49 : 0.43;
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(geo('head', () => new THREE.SphereGeometry(0.035, 10, 8)), headM); h.position.set(s * 0.17, hl, hz); h.scale.z = 0.5; shell.add(h);
  }
  const tailM = new THREE.MeshStandardMaterial({ color: 0x400008, emissive: 0xff2a40, emissiveIntensity: 0.6 });
  for (const s of [-1, 1]) { const t = new THREE.Mesh(geo('tail', () => new THREE.BoxGeometry(0.09, 0.03, 0.02)), tailM); t.position.set(s * 0.18, isTruck ? 0.18 : 0.11, -0.5); shell.add(t) }
  // the RC whip antenna with a ball on top (it sways)
  const ant = new THREE.Group(); ant.position.set(0.18, isTruck ? 0.3 : 0.17, -0.36); shell.add(ant);
  const whip = new THREE.Mesh(geo('whip', () => { const g = new THREE.CylinderGeometry(0.006, 0.009, 0.62, 5); g.translate(0, 0.31, 0); return g }), dark); ant.add(whip);
  const tip = new THREE.Mesh(geo('tip', () => new THREE.SphereGeometry(0.03, 10, 8)), new THREE.MeshStandardMaterial({ color: trim, roughness: 0.4 })); tip.position.y = 0.62; ant.add(tip);
  // spoiler (Chhotu gets one later; Rex and the sport cars always have one)
  const spoiler = new THREE.Group(); spoiler.position.set(0, isTruck ? 0.28 : 0.2, -0.44); shell.add(spoiler);
  const wing = new THREE.Mesh(geo('wing', () => new RoundedBoxGeometry(0.58, 0.025, 0.15, 2, 0.01)), tm); wing.position.y = 0.11; wing.rotation.x = -0.12; wing.castShadow = true; spoiler.add(wing);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(geo('post', () => new THREE.BoxGeometry(0.025, 0.12, 0.05)), dark); p.position.set(s * 0.17, 0.05, 0); spoiler.add(p) }
  spoiler.visible = opts.spoiler ?? body === 'sport';
  // wheels
  const wheels = [];
  const rimCol = opts.rim ?? 0xd8dde4;
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const w = wheel(wr * (opts.bigTyres ? 1.08 : 1), ww * (opts.bigTyres ? 1.15 : 1), rimCol); w.position.set(x * track, wr, z * base); chassis.add(w); wheels.push(w);
  }
  // underglow and boost glow (sprites)
  const glowC = new THREE.Color(opts.glow ?? 0x7ff0dc);
  const under = new THREE.Mesh(geo('under', () => { const g = new THREE.PlaneGeometry(0.9, 1.4); g.rotateX(-Math.PI / 2); return g }), new THREE.MeshBasicMaterial({ map: softDot(), color: glowC, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }));
  under.position.y = 0.012; car.add(under);
  const flames = [];
  for (const s of [-1, 1]) { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0x8ffff0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); f.position.set(s * 0.1, rideY + 0.1, -0.56); f.scale.setScalar(0.3); shell.add(f); flames.push(f) }
  // a soft contact shadow so the car sits on the floor
  const sh = new THREE.Mesh(geo('blob', () => { const g = new THREE.PlaneGeometry(0.95, 1.3); g.rotateX(-Math.PI / 2); return g }), new THREE.MeshBasicMaterial({ map: shadowBlob(), transparent: true, depthWrite: false, opacity: 0.85 }));
  sh.position.y = 0.008; sh.renderOrder = 1;
  const api = {
    group: car, chassis, shell, wheels, ant, spoiler, under, flames, shadow: sh, wr,
    setParts(p) { spoiler.visible = !!p.spoiler || body === 'sport' && !opts.player; under.material.opacity = p.battery ? 0.55 : 0; if (p.tyres) wheels.forEach(w => w.userData.spin.children[0].material = rubberGrip) },
    // pose from the physics each frame
    pose(c, dt) {
      car.position.set(c.x, c.y, c.z); car.rotation.y = c.a;
      const spinA = c.v * dt / wr;
      wheels.forEach((w, i) => { w.userData.spin.rotation.x += spinA; if (i < 2) w.rotation.y = c.steer * 0.45 });
      // body roll into corners, pitch on throttle and brake, a little bounce
      shell.rotation.z += ((-c.yawRate * c.v * 0.012) - shell.rotation.z) * Math.min(1, dt * 8);
      shell.rotation.x += ((-c.acc * 0.006) - shell.rotation.x) * Math.min(1, dt * 6);
      // nose up the ramp and through the air, a little nose-down on the way down
      const pt = -Math.atan2(c.vy, Math.max(2, Math.abs(c.v))) * (c.air ? 0.8 : 1);
      chassis.rotation.x += (clampN(pt, -0.6, 0.6) - chassis.rotation.x) * Math.min(1, dt * (c.air ? 5 : 12));
      shell.position.y = rideY + Math.sin(c.t * 31) * 0.004 * Math.min(1, Math.abs(c.v) / 4) + (c.bump || 0);
      ant.rotation.x = clampN(-c.acc * 0.02 + Math.sin(c.t * 9) * 0.05 * Math.min(1, Math.abs(c.v) / 5), -0.5, 0.5); ant.rotation.z = clampN(c.yawRate * c.v * 0.02, -0.5, 0.5);
      const bo = c.boostT > 0 ? 1 : c.spark > 0 ? 0.5 : 0;
      flames.forEach(f => { f.material.opacity += (bo * (0.75 + Math.random() * 0.25) - f.material.opacity) * Math.min(1, dt * 14); f.scale.setScalar(0.22 + bo * 0.25 + Math.random() * 0.06); f.material.color.set(c.spark > 0 && !(c.boostT > 0) ? 0xfff2a0 : 0x8ffff0) });
      sh.position.set(c.x, c.ground + 0.008, c.z); sh.rotation.y = c.a; const air = Math.max(0, c.y - c.ground);
      sh.material.opacity = 0.85 / (1 + air * 2.5); sh.scale.setScalar(1 + air * 0.4);
    },
  };
  return api;
}
const rubberGrip = new THREE.MeshStandardMaterial({ color: 0x1d2a28, roughness: 0.95, metalness: 0 });
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

// Chhotu: mint and white, a little scrappy, with tape stripes
export function makeChhotu(color = 0x5fe0c8, parts = {}) {
  return makeCar({ body: 'buggy', color, trim: 0xf4f7f6, player: true, spoiler: parts.spoiler, bigTyres: parts.tyres, glow: 0x7ff0dc, rim: 0xf4f7f6 });
}

// the battery pickup: an AA cell, mint label and steel cap, spinning over the track with a glow
export function makeBattery() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(geo('battBody', () => new THREE.CylinderGeometry(0.11, 0.11, 0.34, 18)), new THREE.MeshPhysicalMaterial({ color: 0x3fd8bf, roughness: 0.3, clearcoat: 1, emissive: 0x0a3a32, emissiveIntensity: 0.6 }));
  const band = new THREE.Mesh(geo('battBand', () => new THREE.CylinderGeometry(0.112, 0.112, 0.1, 18)), new THREE.MeshStandardMaterial({ color: 0x14201f, roughness: 0.5 })); band.position.y = -0.1;
  const cap = new THREE.Mesh(geo('battCap', () => new THREE.CylinderGeometry(0.04, 0.05, 0.05, 12)), chrome); cap.position.y = 0.19;
  const bolt = new THREE.Mesh(geo('bolt', () => { const s = new THREE.Shape(); s.moveTo(0.01, 0.06); s.lineTo(-0.035, -0.005); s.lineTo(0.0, -0.005); s.lineTo(-0.012, -0.06); s.lineTo(0.035, 0.01); s.lineTo(0.0, 0.01); s.closePath(); return new THREE.ShapeGeometry(s) }), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })); bolt.position.z = 0.113;
  const inner = new THREE.Group(); inner.add(body, band, cap, bolt); inner.rotation.z = 0.25; g.add(inner);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0x7ff0dc, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(0.9); g.add(halo);
  body.castShadow = true;
  g.userData.inner = inner; g.userData.halo = halo;
  return g;
}

// a garage car driven by the player, with Nanu's parts
export function makePlayerCar(c, parts = {}) {
  const m = makeCar({ body: c.body, color: c.color, trim: c.trim, metal: c.metal, player: true, spoiler: parts.spoiler || c.body === 'sport', bigTyres: parts.tyres, glow: 0x7ff0dc, rim: c.rim });
  m.setParts(parts); if (c.body === 'sport') m.spoiler.visible = true;
  return m;
}
