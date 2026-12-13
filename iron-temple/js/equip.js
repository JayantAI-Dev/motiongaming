// Gym equipment, modelled in code at real sizes (metres): Olympic barbells and plates, hex dumbbells,
// benches, power rack, cable crossover, lat pulldown, seated row, treadmills and the small stuff.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { knurl, brushed, vinyl, label, cv, tex } from './tex.js?v=1';

export const M = {};
export function initMaterials(Q) {
  const br = brushed(), kn = knurl(), vi = vinyl();
  Object.assign(M, {
    frame: new THREE.MeshStandardMaterial({ color: '#1c1d20', roughness: 0.42, metalness: 0.55 }),
    frameRed: new THREE.MeshStandardMaterial({ color: '#b3231d', roughness: 0.38, metalness: 0.4 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#d9dbe0', roughness: 0.18, metalness: 1, roughnessMap: br }),
    bar: new THREE.MeshStandardMaterial({ color: '#b9bcc2', roughness: 0.35, metalness: 1, normalMap: kn, normalScale: new THREE.Vector2(0.6, 0.6) }),
    sleeve: new THREE.MeshStandardMaterial({ color: '#e4e6ea', roughness: 0.15, metalness: 1, roughnessMap: br }),
    pad: new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.55, metalness: 0, normalMap: vi, normalScale: new THREE.Vector2(0.5, 0.5) }),
    padRed: new THREE.MeshStandardMaterial({ color: '#8e1d1a', roughness: 0.5, normalMap: vi, normalScale: new THREE.Vector2(0.4, 0.4) }),
    rubber: new THREE.MeshStandardMaterial({ color: '#141518', roughness: 0.85 }),
    stack: new THREE.MeshStandardMaterial({ color: '#2a2c30', roughness: 0.35, metalness: 0.75 }),
    cable: new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: 0.4, metalness: 0.3 }),
    grip: new THREE.MeshStandardMaterial({ color: '#202124', roughness: 0.9 }),
    white: new THREE.MeshStandardMaterial({ color: '#e9eaec', roughness: 0.5 }),
    plastic: new THREE.MeshStandardMaterial({ color: '#2b2d31', roughness: 0.45, metalness: 0.1 }),
    belt: null,
  });
  return M;
}
const RB = (w, h, d, r = 0.012) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
// square steel tube from a to b (11-gauge 3x3" style: 7.5 cm)
function tube(parent, a, b, s = 0.075, mat = M.frame) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const m = add(parent, RB(s, len, s, 0.01), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
const v = (x, y, z) => new THREE.Vector3(x, y, z);
function cyl(parent, r, len, mat, x, y, z, axis = 'y', seg = 24) {
  const m = add(parent, new THREE.CylinderGeometry(r, r, len, seg), mat, x, y, z);
  if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.x = Math.PI / 2;
  return m;
}

// ---------- plates: rubber bumpers for 10-25 kg (IWF colours), cast iron for small ones
const PLATE = {
  25: { d: 0.45, w: 0.06, c: '#c8251f' }, 20: { d: 0.45, w: 0.052, c: '#1f5fbf' }, 15: { d: 0.45, w: 0.042, c: '#e6b81e' },
  10: { d: 0.45, w: 0.032, c: '#2c8a3e' }, 5: { d: 0.23, w: 0.026, c: '#ececec' }, 2.5: { d: 0.19, w: 0.02, c: '#202124' }, 1.25: { d: 0.16, w: 0.016, c: '#202124' },
};
const plateGeo = {}, plateMat = {};
export function plateMesh(kg) {
  const P = PLATE[kg];
  if (!plateGeo[kg]) {
    const r = P.d / 2, w = P.w;
    // profile: hub, recessed face, raised rim
    const pts = [[0.026, -w / 2], [0.07, -w / 2], [0.075, -w / 2 + 0.006], [r - 0.03, -w / 2 + 0.006], [r - 0.02, -w / 2], [r - 0.004, -w / 2], [r, -w / 2 + 0.006], [r, w / 2 - 0.006], [r - 0.004, w / 2], [r - 0.02, w / 2], [r - 0.03, w / 2 - 0.006], [0.075, w / 2 - 0.006], [0.07, w / 2], [0.026, w / 2]];
    const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 40); g.rotateZ(Math.PI / 2); g.computeVertexNormals();
    plateGeo[kg] = g;
    const iron = kg < 10 && kg !== 5;
    plateMat[kg] = new THREE.MeshStandardMaterial({ color: P.c, roughness: iron ? 0.4 : 0.72, metalness: iron ? 0.6 : 0.05 });
  }
  const m = new THREE.Mesh(plateGeo[kg], plateMat[kg]); m.castShadow = true; m.receiveShadow = true; m.userData.w = P.w; return m;
}
// split one side's load into plates, biggest first
export function platesFor(sideKg) { const out = []; for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) while (sideKg >= p - 1e-6) { out.push(p); sideKg -= p } return out }

// ---------- Olympic barbell, 2.2 m, 20 kg. Centre at origin, along x.
export function barbell(load = 20, barKg = 20) {
  const g = new THREE.Group(), L = barKg < 20 ? 2.0 : 2.2;
  cyl(g, 0.014, 1.31, M.bar, 0, 0, 0, 'x', 16);
  for (const s of [-1, 1]) {
    cyl(g, 0.026, 0.03, M.sleeve, s * 0.67, 0, 0, 'x');
    cyl(g, 0.025, (L - 1.38) / 2, M.sleeve, s * (0.69 + (L - 1.38) / 4), 0, 0, 'x');
  }
  const plates = new THREE.Group(); g.add(plates);
  g.userData.setLoad = kg => {
    plates.clear();
    const list = platesFor(Math.max(0, (kg - barKg) / 2));
    for (const s of [-1, 1]) {
      let x = 0.7;
      for (const p of list) { const m = plateMesh(p); x += m.userData.w / 2; m.position.x = s * x; plates.add(m); x += m.userData.w / 2 + 0.002 }
      if (list.length) { const c = cyl(plates, 0.04, 0.04, M.frameRed, s * (x + 0.02), 0, 0, 'x', 16) }
    }
  };
  g.userData.setLoad(load);
  return g;
}
// EZ curl bar (shorter, with the wavy grip shown as two kinks)
export function ezBar(load = 20) {
  const g = new THREE.Group();
  const pts = [v(-0.62, 0, 0), v(-0.3, 0, 0), v(-0.24, 0.0, 0.03), v(-0.16, 0, -0.02), v(-0.1, 0, 0.0), v(0.1, 0, 0), v(0.16, 0, -0.02), v(0.24, 0, 0.03), v(0.3, 0, 0), v(0.62, 0, 0)];
  const curve = new THREE.CatmullRomCurve3(pts);
  add(g, new THREE.TubeGeometry(curve, 60, 0.014, 10), M.bar);
  for (const s of [-1, 1]) cyl(g, 0.025, 0.22, M.sleeve, s * 0.5, 0, 0, 'x');
  const plates = new THREE.Group(); g.add(plates);
  g.userData.setLoad = kg => {
    plates.clear(); const list = platesFor(Math.max(0, (kg - 10) / 2));
    for (const s of [-1, 1]) { let x = 0.41; for (const p of list) { const m = plateMesh(p); x += m.userData.w / 2; m.position.x = s * x; plates.add(m); x += m.userData.w / 2 + 0.002 } }
  };
  g.userData.setLoad(load);
  return g;
}

// ---------- hex dumbbell. Centre of the handle at origin, along x.
const dbCache = {};
export function dumbbell(kg = 10) {
  const k = Math.round(kg * 2) / 2;
  if (!dbCache[k]) {
    const r = 0.045 + Math.cbrt(k) * 0.018, w = 0.03 + k * 0.0032;
    const head = new THREE.CylinderGeometry(r, r, w, 6); head.rotateZ(Math.PI / 2);
    const parts = [];
    for (const s of [-1, 1]) { const h = head.clone(); h.translate(s * (0.075 + w / 2), 0, 0); parts.push(h) }
    dbCache[k] = { head: mergeGeometries(parts), r, w };
  }
  const g = new THREE.Group(), d = dbCache[k];
  add(g, d.head, M.rubber);
  cyl(g, 0.016, 0.15, M.bar, 0, 0, 0, 'x', 14);
  for (const s of [-1, 1]) cyl(g, d.r * 0.55, 0.012, M.chrome, s * 0.07, 0, 0, 'x', 18);
  // weight on the end cap
  if (k >= 5) { const t = label(String(k), { w: 64, h: 64, size: 34, color: '#d8d8d8' }); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.CircleGeometry(d.r * 0.6, 6), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6 })); m.position.x = s * (0.076 + d.w); m.rotation.y = s * Math.PI / 2; g.add(m) } }
  return g;
}

// ---------- benches
export function flatBench() {
  const g = new THREE.Group();
  add(g, RB(0.29, 0.07, 1.22, 0.03), M.pad, 0, 0.43, 0);
  add(g, RB(0.25, 0.02, 1.18, 0.008), M.frame, 0, 0.385, 0);
  tube(g, v(0, 0.36, -0.55), v(0, 0.36, 0.55), 0.07);
  for (const z of [-0.5, 0.5]) { tube(g, v(0, 0.035, z), v(0, 0.36, z), 0.07); add(g, RB(0.5, 0.06, 0.08, 0.01), M.frame, 0, 0.03, z) }
  for (const s of [-1, 1]) cyl(g, 0.035, 0.03, M.rubber, s * 0.24, 0.035, -0.5, 'x', 12);
  return g;
}
// adjustable bench: seat + back pad at `deg` incline (0 flat, 90 upright). Back points to +z.
export function adjBench(deg = 30) {
  const g = new THREE.Group(), a = deg * Math.PI / 180;
  add(g, RB(0.3, 0.07, 0.4, 0.03), M.pad, 0, 0.45, -0.25);
  const back = new THREE.Group(); back.position.set(0, 0.46, -0.04); back.rotation.x = -a; g.add(back);
  add(back, RB(0.3, 0.07, 0.86, 0.03), M.pad, 0, 0.0, 0.43).rotation.x = 0;
  add(back, RB(0.24, 0.02, 0.8, 0.008), M.frame, 0, -0.045, 0.43);
  tube(g, v(0, 0.36, -0.6), v(0, 0.36, 0.6), 0.07);
  for (const z of [-0.55, 0.55]) { tube(g, v(0, 0.035, z), v(0, 0.36, z), 0.07); add(g, RB(0.52, 0.06, 0.08, 0.01), M.frame, 0, 0.03, z) }
  tube(g, v(0, 0.38, 0.45), v(0, 0.46 + Math.sin(a) * 0.5 - 0.06, -0.04 + Math.cos(a) * 0.5), 0.05);
  tube(g, v(0, 0.36, -0.25), v(0, 0.43, -0.25), 0.06);
  return g;
}
// bench press station: flat bench + uprights with J-hooks; returns { g, bar }
export function benchStation(load) {
  const g = new THREE.Group();
  const b = flatBench(); g.add(b);
  for (const s of [-1, 1]) {
    tube(g, v(s * 0.55, 0.0, 0.42), v(s * 0.55, 1.35, 0.42), 0.07);
    add(g, RB(0.07, 0.05, 0.55, 0.01), M.frame, s * 0.55, 0.025, 0.55);
    add(g, RB(0.07, 0.05, 0.55, 0.01), M.frame, s * 0.55, 0.025, 0.25);
    // J-hooks with plastic liners
    for (const y of [1.08, 1.02]) { add(g, RB(0.085, 0.035, 0.1, 0.008), M.frameRed, s * 0.55, y, 0.36) }
    for (let y = 0.2; y < 1.33; y += 0.05) add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.002, 8), M.rubber, s * 0.55, y, 0.384).rotation.x = Math.PI / 2;
    // weight horn
    cyl(g, 0.025, 0.25, M.chrome, s * 0.68, 0.4, 0.48, 'x');
  }
  tube(g, v(-0.55, 0.06, 0.42), v(0.55, 0.06, 0.42), 0.07);
  const bar = barbell(load); bar.position.set(0, 1.115, 0.34); g.add(bar);
  return { g, bar };
}

// ---------- dumbbell rack: two tiers, 2.5 kg to 30 kg pairs along x, facing -z (you stand at -z)
export function dbRack() {
  const g = new THREE.Group(), W = 4.2;
  for (const x of [-W / 2, -W / 6, W / 6, W / 2]) { tube(g, v(x, 0, -0.1), v(x, 0.9, 0.05), 0.075); tube(g, v(x, 0, 0.35), v(x, 0.9, 0.2), 0.075); tube(g, v(x, 0.03, -0.2), v(x, 0.03, 0.45), 0.075) }
  for (const [y, z] of [[0.55, -0.05], [0.88, 0.14]]) {
    const tray = add(g, RB(W + 0.1, 0.04, 0.32, 0.01), M.frame, 0, y, z); tray.rotation.x = -0.35;
  }
  const kgs = [2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 27.5, 30];
  const slots = [];
  kgs.forEach((kg, i) => {
    const tier = i < 6 ? 1 : 0, j = i % 6, x = -W / 2 + 0.36 + j * (W - 0.6) / 5;
    for (const s of [-1, 1]) {
      const d = dumbbell(kg); d.position.set(x + s * 0.17 - 0.0, tier ? 0.98 : 0.66, tier ? 0.11 : -0.09); d.rotation.set(0, Math.PI / 2, 0); d.rotation.x = 0;
      d.scale.setScalar(1); g.add(d);
      slots.push({ kg, d });
    }
  });
  g.userData.slots = slots;
  return g;
}

// ---------- weight stack: plates in guide rods; returns { g, top } (top moves up)
export function weightStack(n = 14, h = 0.03) {
  const g = new THREE.Group();
  for (const x of [-0.12, 0.12]) cyl(g, 0.012, 2.0, M.chrome, x, 1.05, 0, 'y', 12);
  const bottom = new THREE.Group(); g.add(bottom);
  const plateG = RB(0.34, h - 0.003, 0.2, 0.006);
  for (let i = 0; i < n; i++) add(bottom, plateG, M.stack, 0, 0.12 + i * h + h / 2, 0);
  const top = new THREE.Group(); g.add(top);
  for (let i = 0; i < 6; i++) add(top, plateG, M.stack, 0, 0.12 + (n + i) * h + h / 2, 0);
  cyl(top, 0.01, 0.12, M.chrome, 0, 0.12 + (n + 6) * h + 0.06, 0, 'y', 10);
  const pin = cyl(g, 0.008, 0.14, M.frameRed, 0, 0.12 + (n - 0.5) * h, -0.08, 'z', 8);
  add(g, RB(0.5, 0.06, 0.4, 0.01), M.frame, 0, 0.03, 0);
  // shroud
  const sh = add(g, RB(0.46, 1.9, 0.02, 0.01), new THREE.MeshStandardMaterial({ color: '#1a1b1e', roughness: 0.3, metalness: 0.2, transparent: true, opacity: 0.35 }), 0, 1.05, -0.16);
  g.userData.top = top; g.userData.topY0 = 0;
  return { g, top };
}
export function pulley(r = 0.055) {
  const g = new THREE.Group();
  add(g, new THREE.TorusGeometry(r, 0.012, 8, 24), M.chrome);
  add(g, new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.02, 20), M.frame).rotation.x = Math.PI / 2;
  add(g, RB(0.03, r * 2.6, 0.05, 0.008), M.frame, 0, r * 0.4, 0);
  return g;
}
// a thin cable between two moving points (updated each frame)
export function cableLine() {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 1, 6), M.cable); m.castShadow = false;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  m.userData.set = (p, q) => { a.copy(p); b.copy(q); d.subVectors(b, a); const l = d.length(); m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(1, Math.max(0.001, l), 1); if (l > 1e-5) m.quaternion.setFromUnitVectors(up, d.divideScalar(l)) };
  return m;
}
// handles
export function dHandle() { const g = new THREE.Group(); add(g, new THREE.TorusGeometry(0.07, 0.009, 8, 20, Math.PI * 1.25), M.chrome, 0, 0.0, 0, 0, 0, -Math.PI * 1.12); cyl(g, 0.016, 0.12, M.grip, 0, -0.045, 0, 'x', 12); return g }
export function rope() { const g = new THREE.Group(); const mat = new THREE.MeshStandardMaterial({ color: '#2a2b2f', roughness: 0.95 }); for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([v(0, 0, 0), v(s * 0.05, -0.12, 0), v(s * 0.1, -0.3, 0)]); add(g, new THREE.TubeGeometry(c, 12, 0.016, 8), mat); add(g, new THREE.SphereGeometry(0.03, 10, 8), M.rubber, s * 0.1, -0.31, 0) } add(g, new THREE.SphereGeometry(0.022, 10, 8), M.chrome); return g }
export function latBar() { const g = new THREE.Group(); const c = new THREE.CatmullRomCurve3([v(-0.6, -0.08, 0), v(-0.42, -0.02, 0), v(0, 0, 0), v(0.42, -0.02, 0), v(0.6, -0.08, 0)]); add(g, new THREE.TubeGeometry(c, 40, 0.014, 10), M.chrome); for (const s of [-1, 1]) cyl(g, 0.019, 0.2, M.grip, s * 0.48, -0.05, 0, 'x', 12).rotation.z = Math.PI / 2 - s * 0.3; return g }
export function vHandle() { const g = new THREE.Group(); add(g, RB(0.03, 0.02, 0.2, 0.006), M.chrome, 0, 0, 0.05); for (const s of [-1, 1]) cyl(g, 0.016, 0.13, M.grip, s * 0.05, -0.02, -0.03, 'z', 12); return g }

// ---------- cable crossover: two towers 3.2 m apart, adjustable pulleys. Returns stacks and pulley positions.
export function cableCross() {
  const g = new THREE.Group(), W = 3.2, out = { g, stacks: [], pulleyHi: [], pulleyLo: [] };
  for (const s of [-1, 1]) {
    const x = s * W / 2;
    for (const z of [-0.25, 0.25]) tube(g, v(x, 0, z), v(x, 2.4, z), 0.08);
    tube(g, v(x - s * 0.1, 0, -0.3), v(x - s * 0.1, 0, 0.3), 0.07);
    const st = weightStack(16); st.g.position.set(x + s * 0.32, 0, 0); st.g.rotation.y = s * Math.PI / 2; g.add(st.g); out.stacks.push(st);
    tube(g, v(x + s * 0.32, 2.15, -0.2), v(x, 2.15, -0.2), 0.06); tube(g, v(x + s * 0.32, 2.15, 0.2), v(x, 2.15, 0.2), 0.06);
    const ph = pulley(); ph.position.set(x - s * 0.08, 2.0, 0); ph.rotation.y = Math.PI / 2; g.add(ph); out.pulleyHi.push(new THREE.Vector3(x - s * 0.08, 2.0, 0));
    const pl = pulley(); pl.position.set(x - s * 0.08, 0.35, 0); pl.rotation.y = Math.PI / 2; g.add(pl); out.pulleyLo.push(new THREE.Vector3(x - s * 0.08, 0.35, 0));
  }
  tube(g, v(-W / 2, 2.4, -0.25), v(W / 2, 2.4, -0.25), 0.08); tube(g, v(-W / 2, 2.4, 0.25), v(W / 2, 2.4, 0.25), 0.08);
  // pull-up handles across the top
  for (const s of [-1, 1]) tube(g, v(s * 0.6, 2.4, -0.25), v(s * 0.6, 2.4, -0.45), 0.04, M.chrome);
  // single centre pulley for pushdowns/curls/face pulls (hangs from the top beam)
  const pc = pulley(); pc.position.set(0, 2.25, 0); g.add(pc); out.pulleyMid = new THREE.Vector3(0, 2.25, 0);
  const pcl = pulley(); pcl.position.set(0, 0.25, 0.25); g.add(pcl); out.pulleyMidLo = new THREE.Vector3(0, 0.25, 0.25);
  return out;
}

// ---------- lat pulldown (seat faces -z towards... the user faces +z? No: user faces -z, the tower is in front at -z)
export function latMachine() {
  const g = new THREE.Group(), out = { g };
  // seat and thigh pads; the athlete sits at z = 0 facing -z
  add(g, RB(0.38, 0.08, 0.38, 0.03), M.pad, 0, 0.5, 0);
  tube(g, v(0, 0, 0), v(0, 0.46, 0), 0.08);
  for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.22, 16), M.pad, s * 0.14, 0.73, -0.15).rotation.z = Math.PI / 2;
  tube(g, v(0, 0.7, -0.15), v(0, 0.35, -0.3), 0.06);
  tube(g, v(0, 0.04, 0.0), v(0, 0.04, -0.75), 0.08);
  // tower
  tube(g, v(0, 0, -0.75), v(0, 2.55, -0.75), 0.1);
  tube(g, v(0, 2.5, -0.75), v(0, 2.5, -0.05), 0.08);
  const st = weightStack(16); st.g.position.set(0, 0, -1.05); g.add(st.g); out.stack = st;
  const p1 = pulley(); p1.position.set(0, 2.42, -0.08); p1.rotation.y = Math.PI / 2; g.add(p1);
  const p2 = pulley(); p2.position.set(0, 2.42, -0.78); p2.rotation.y = Math.PI / 2; g.add(p2);
  out.pulley = new THREE.Vector3(0, 2.36, -0.08);
  out.bar = latBar(); g.add(out.bar);
  out.cable = cableLine(); g.add(out.cable);
  return out;
}
// ---------- seated cable row: athlete sits on a long bench at z=0 facing -z, footplate at z = -0.7
export function rowMachine() {
  const g = new THREE.Group(), out = { g };
  add(g, RB(0.34, 0.08, 1.2, 0.03), M.pad, 0, 0.42, 0.25);
  tube(g, v(0, 0.36, -0.35), v(0, 0.36, 0.85), 0.08);
  for (const z of [0.8]) { tube(g, v(0, 0.03, z), v(0, 0.36, z), 0.07); add(g, RB(0.45, 0.06, 0.08), M.frame, 0, 0.03, z) }
  const fp = add(g, RB(0.5, 0.36, 0.06, 0.01), M.frame, 0, 0.3, -0.62); fp.rotation.x = 0.35;
  for (const s of [-1, 1]) add(g, RB(0.16, 0.2, 0.02, 0.01), M.rubber, s * 0.14, 0.32, -0.58).rotation.x = 0.35;
  tube(g, v(0, 0.03, -0.35), v(0, 0.03, -1.1), 0.08);
  tube(g, v(0, 0, -1.1), v(0, 2.2, -1.1), 0.1);
  const st = weightStack(16); st.g.position.set(0, 0, -1.4); g.add(st.g); out.stack = st;
  const p = pulley(); p.position.set(0, 0.42, -0.85); p.rotation.y = Math.PI / 2; g.add(p);
  out.pulley = new THREE.Vector3(0, 0.42, -0.8);
  out.handle = vHandle(); g.add(out.handle);
  out.cable = cableLine(); g.add(out.cable);
  return out;
}
// ---------- power rack with safeties; bar on J-hooks. Athlete stands at z=0 facing -z, rack spans z -0.6..0.6
export function powerRack(load) {
  const g = new THREE.Group(), out = { g };
  const P = [[-0.6, -0.55], [0.6, -0.55], [-0.6, 0.55], [0.6, 0.55]];
  for (const [x, z] of P) {
    tube(g, v(x, 0, z), v(x, 2.3, z), 0.075);
    for (let y = 0.25; y < 2.2; y += 0.05) add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.002, 8), M.rubber, x, y, z + (z < 0 ? 0.038 : -0.038)).rotation.x = Math.PI / 2;
  }
  for (const s of [-1, 1]) { tube(g, v(s * 0.6, 2.3, -0.55), v(s * 0.6, 2.3, 0.55)); tube(g, v(s * 0.6, 0.04, -0.75), v(s * 0.6, 0.04, 0.75)) }
  tube(g, v(-0.6, 2.3, 0.55), v(0.6, 2.3, 0.55)); tube(g, v(-0.6, 2.3, -0.55), v(0.6, 2.3, -0.55), 0.045, M.chrome);
  // safety arms and J-hooks
  for (const s of [-1, 1]) { add(g, RB(0.06, 0.05, 1.2, 0.01), M.frame, s * 0.6, 0.62, 0); add(g, RB(0.09, 0.04, 0.11, 0.01), M.frameRed, s * 0.6, 1.33, -0.5) }
  // plate storage horns with plates
  for (const s of [-1, 1]) { cyl(g, 0.025, 0.25, M.chrome, s * 0.73, 0.3, 0.5, 'x'); for (let i = 0; i < 3; i++) { const p = plateMesh([20, 20, 10][i]); p.position.set(s * (0.66 + 0.03 + i * 0.055), 0.3, 0.5); g.add(p) } }
  out.bar = barbell(load); out.bar.position.set(0, 1.36, -0.5); g.add(out.bar);
  return out;
}
// ---------- deadlift / lifting platform 2.4 x 2.4: oak middle, rubber sides
export function platform(oakT, rubT) {
  const g = new THREE.Group();
  const oakM = new THREE.MeshStandardMaterial({ map: oakT.map, normalMap: oakT.normal, roughness: 0.55, color: '#d8c0a0' });
  const rbM = new THREE.MeshStandardMaterial({ color: '#0e0f11', roughness: 0.9, normalMap: rubT.normal });
  const t = add(g, RB(1.2, 0.04, 2.4, 0.004), oakM, 0, 0.02, 0); t.castShadow = false;
  for (const s of [-1, 1]) { const r = add(g, RB(0.6, 0.04, 2.4, 0.004), rbM, s * 0.9, 0.02, 0); r.castShadow = false }
  const rim = add(g, RB(2.44, 0.03, 2.44, 0.004), M.frame, 0, 0.0, 0); rim.castShadow = false;
  return g;
}
// ---------- treadmill: athlete stands at origin facing -z, console at -z. Belt texture scrolls.
export function treadmill() {
  const g = new THREE.Group(), out = { g };
  add(g, RB(0.82, 0.2, 2.0, 0.04), M.plastic, 0, 0.1, 0.05);
  const [c, gg] = cv(64, 256); gg.fillStyle = '#16171a'; gg.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 900; i++) { gg.fillStyle = Math.random() < 0.5 ? '#202125' : '#0f1012'; gg.fillRect(Math.random() * 64, Math.random() * 256, 1.5, 1.5) }
  gg.fillStyle = '#2a2c30'; gg.fillRect(0, 0, 64, 3);
  const bt = tex(c); bt.repeat.set(1, 3);
  const beltM = new THREE.MeshStandardMaterial({ map: bt, roughness: 0.85 });
  const belt = add(g, new THREE.PlaneGeometry(0.5, 1.7), beltM, 0, 0.205, 0.05, -Math.PI / 2); belt.castShadow = false;
  out.beltTex = bt;
  for (const s of [-1, 1]) add(g, RB(0.13, 0.03, 1.75, 0.01), M.white, s * 0.32, 0.215, 0.05);
  add(g, RB(0.82, 0.12, 0.16, 0.05), M.plastic, 0, 0.17, 1.0);
  // uprights + console
  for (const s of [-1, 1]) { const u = add(g, RB(0.07, 1.25, 0.11, 0.03), M.plastic, s * 0.37, 0.78, -0.88); u.rotation.x = 0.18; add(g, RB(0.05, 0.05, 0.5, 0.02), M.grip, s * 0.37, 1.12, -0.62) }
  const con = add(g, RB(0.8, 0.3, 0.09, 0.03), M.plastic, 0, 1.4, -0.98); con.rotation.x = -0.45;
  const [sc, sg] = cv(512, 192);
  const st = tex(sc, false);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.19), new THREE.MeshBasicMaterial({ map: st, toneMapped: false }));
  scr.position.set(0, 1.42, -0.93); scr.rotation.x = -0.45; g.add(scr);
  add(g, RB(0.7, 0.05, 0.05, 0.02), M.grip, 0, 1.18, -0.78);
  let last = '';
  out.screen = (spd, dist, time, incl) => {
    const s = `${spd.toFixed(1)}|${Math.floor(dist)}|${Math.floor(time)}`; if (s === last) return; last = s;
    sg.fillStyle = '#05080c'; sg.fillRect(0, 0, 512, 192);
    sg.fillStyle = '#7ff0de'; sg.font = '800 22px system-ui,sans-serif'; sg.textAlign = 'center';
    const cell = (x, t, v) => { sg.fillStyle = '#5b7a86'; sg.font = '700 20px system-ui,sans-serif'; sg.fillText(t, x, 46); sg.fillStyle = '#e8fbff'; sg.font = '800 54px ui-monospace,monospace'; sg.fillText(v, x, 112) };
    cell(90, 'KM/H', spd.toFixed(1)); cell(256, 'DIST', (dist / 1000).toFixed(2)); cell(420, 'TIME', `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`);
    sg.fillStyle = '#ff5a36'; sg.fillRect(40, 150, 432 * Math.min(1, spd / 18), 10); sg.strokeStyle = '#2a3a44'; sg.strokeRect(40, 150, 432, 10);
    st.needsUpdate = true;
  };
  out.screen(0, 0, 0);
  return out;
}

// ---------- small stuff
export function kettlebell(kg = 16) {
  const g = new THREE.Group(), r = 0.075 + kg * 0.0018;
  const m = new THREE.MeshStandardMaterial({ color: kg >= 20 ? '#7d1d1d' : '#1e2023', roughness: 0.5, metalness: 0.4 });
  add(g, new THREE.SphereGeometry(r, 20, 16), m, 0, r * 0.9, 0);
  add(g, new THREE.TorusGeometry(r * 0.62, 0.016, 8, 20, Math.PI), m, 0, r * 1.55, 0);
  return g;
}
export function medBall(c = '#2d5bd1') { const g = new THREE.Group(); add(g, new THREE.SphereGeometry(0.14, 20, 14), new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }), 0, 0.14, 0); return g }
export function plateTree() {
  const g = new THREE.Group(); tube(g, v(0, 0, 0), v(0, 1.2, 0), 0.07); add(g, RB(0.6, 0.05, 0.6, 0.01), M.frame, 0, 0.025, 0);
  [[25, 0.35, 1], [20, 0.35, -1], [15, 0.75, 1], [10, 0.75, -1], [5, 1.05, 1], [2.5, 1.05, -1]].forEach(([kg, y, s], i) => {
    cyl(g, 0.025, 0.22, M.chrome, 0, y, s * 0.12, 'z');
    for (let k = 0; k < 3; k++) { const p = plateMesh(kg); p.rotation.y = Math.PI / 2; p.position.set(0, Math.max(y, PLATE[kg].d / 2 + 0.01), s * (0.06 + k * (PLATE[kg].w + 0.004))); g.add(p) }
  });
  return g;
}
export function yogaMat(c = '#3c6e71') { const g = new THREE.Group(); const m = add(g, RB(0.61, 0.006, 1.83, 0.003), new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }), 0, 0.004, 0); m.castShadow = false; return g }
export function waterCooler() {
  const g = new THREE.Group(); add(g, RB(0.34, 1.0, 0.34, 0.03), M.white, 0, 0.5, 0);
  add(g, new THREE.CylinderGeometry(0.15, 0.15, 0.42, 24), new THREE.MeshPhysicalMaterial({ color: '#8fcfff', roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.6, thickness: 0.1 }), 0, 1.22, 0);
  for (const [x, c] of [[-0.06, '#3a7bd5'], [0.06, '#d53a3a']]) add(g, RB(0.04, 0.05, 0.05, 0.01), new THREE.MeshStandardMaterial({ color: c }), x, 0.72, -0.18);
  return g;
}
export function locker(n = 6) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#2b3a45', roughness: 0.5, metalness: 0.5 });
  for (let i = 0; i < n; i++) {
    add(g, RB(0.38, 1.9, 0.5, 0.01), m, (i - (n - 1) / 2) * 0.4, 0.95, 0);
    for (let k = 0; k < 4; k++) add(g, RB(0.2, 0.01, 0.01, 0.003), M.frame, (i - (n - 1) / 2) * 0.4, 1.6 + k * 0.03, -0.255);
    add(g, RB(0.02, 0.08, 0.02, 0.005), M.chrome, (i - (n - 1) / 2) * 0.4 + 0.14, 1.1, -0.255);
  }
  return g;
}
export { RB, add, tube, cyl, v };
