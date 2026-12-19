// The rides (a cycle, scooties, bikes and a three-wheeler tempo), the rider on them, their handling,
// and the traffic models (cars, autos, buses, other riders), each merged into a couple of meshes.
import * as THREE from 'three';
import { canvasTex, clamp, Q, shadowBlob } from './scene.js?v=3';

export const RIDES = [
  { id: 'saathi', name: 'Saathi', kind: 'cycle', blurb: 'Your old cycle. Slow, steady, rings a bell.', max: 9.5, acc: 3.4, brake: 9, cap: 2, cost: 0, col: '#2e7d32' },
  { id: 'chameli', name: 'Chameli', kind: 'scooty', blurb: "Pinky Didi's scooty. Big boot, easy to ride.", max: 16, acc: 4.8, brake: 11, cap: 3, cost: 0, col: '#e65a8a', story: 3 },
  { id: 'bijli', name: 'Bijli EV', kind: 'scooty', blurb: 'Electric. Silent and quick off the line.', max: 17.5, acc: 7.4, brake: 12, cap: 3, cost: 350, col: '#26c6da', ev: true },
  { id: 'raftaar', name: 'Raftaar 150', kind: 'bike', blurb: 'A proper delivery bike with a big box.', max: 21, acc: 5.8, brake: 12, cap: 4, cost: 800, col: '#d32f2f' },
  { id: 'tempo', name: 'Tempo Rani', kind: 'tempo', blurb: 'Three wheels and a cargo bed. Carries 8 parcels.', max: 14.5, acc: 3.8, brake: 10, cap: 8, cost: 1200, col: '#ffb300' },
  { id: 'toofan', name: 'Toofan 250', kind: 'sports', blurb: 'The fastest thing in Rangpur. Small box though.', max: 27, acc: 8, brake: 14, cap: 2, cost: 2000, col: '#1e1e28' },
];
export const rideById = id => RIDES.find(r => r.id === id) || RIDES[0];

const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5 }, o));
const tyre = std('#1b1b1d', { roughness: 0.9 }), chrome = std('#d7dde2', { metalness: 0.9, roughness: 0.2 }), black = std('#222428', { roughness: 0.6 }), dark = std('#33363b', { roughness: 0.7 });
const skin = std('#b07a55', { roughness: 0.8 }), jeans = std('#2c3e66', { roughness: 0.9 });

// a limb (capsule) between two points
function limb(parent, mat, r) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, 1, 3, 8), mat); m.castShadow = Q > 0; parent.add(m);
  const up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  m.set = (p, q) => { a.set(...p); b.set(...q); d.subVectors(b, a); const L = d.length(); m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); m.scale.set(1, Math.max(0.05, L / (1 + 2 * r)), 1) };
  return m;
}
const boxTex = (() => { let t = null; return () => t || (t = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#ff6b3d'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23f'; g.fillRect(0, h * 0.62, w, h * 0.12);
  g.fillStyle = '#fff'; g.font = '900 58px system-ui'; g.textAlign = 'center'; g.fillText('JALDI', w / 2, 96); g.font = '800 34px system-ui'; g.fillText('DELIVERY', w / 2, 140);
  g.fillStyle = '#7a2a10'; g.font = '700 22px system-ui'; g.fillText('Rangpur · 24x7', w / 2, 220);
})) })();

// rider: helmet, jacket, arms to the bars, legs to the pegs or pedals. Returns an updater for pedalling
function rider(g, pose, jacketCol = '#ff6b3d', helmetCol = '#f4f4f0') {
  const jacket = std(jacketCol, { roughness: 0.8 });
  const { hip, sh, hand, foot, knee } = pose;
  const torso = limb(g, jacket, 0.17); torso.set(hip, sh);
  const head = new THREE.Group(); head.position.set(sh[0], sh[1] + 0.27, sh[2] + 0.03); g.add(head);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12), std(helmetCol, { roughness: 0.25, metalness: 0.1 })); helm.scale.set(1, 1.02, 1.12); helm.castShadow = Q > 0; head.add(helm);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.157, 16, 8, -1.1, 2.2, 1.0, 0.9), std('#20262e', { roughness: 0.1, metalness: 0.4 })); visor.rotation.y = 0; visor.position.z = 0.012; head.add(visor);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), skin); face.position.set(0, -0.08, 0.06); head.add(face);
  const parts = { torso, head };
  for (const s of [-1, 1]) {
    const S = [sh[0] + s * 0.19, sh[1] - 0.04, sh[2]], H = [hand[0] * s, hand[1], hand[2]];
    const E = [(S[0] + H[0]) / 2 + s * 0.08, (S[1] + H[1]) / 2 - 0.08, (S[2] + H[2]) / 2 - 0.05];
    limb(g, jacket, 0.06).set(S, E); limb(g, skin, 0.05).set(E, H);
    const Hp = [hip[0] + s * 0.11, hip[1], hip[2]];
    parts['th' + s] = limb(g, jeans, 0.08); parts['sh' + s] = limb(g, jeans, 0.065);
    parts['shoe' + s] = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.24), black); g.add(parts['shoe' + s]);
    const K = [knee[0] * s, knee[1], knee[2]], F = [foot[0] * s, foot[1], foot[2]];
    parts['th' + s].set(Hp, K); parts['sh' + s].set(K, F); parts['shoe' + s].position.set(F[0], F[1], F[2] + 0.06);
  }
  // pedalling: feet go round the crank
  parts.pedal = (a) => {
    for (const s of [-1, 1]) {
      const ang = a + (s > 0 ? 0 : Math.PI), F = [0.13 * s, pose.crank[1] + Math.sin(ang) * 0.17, pose.crank[2] + Math.cos(ang) * 0.17];
      const Hp = [hip[0] + s * 0.11, hip[1], hip[2]];
      // knee: up and forward of the line between hip and foot
      const mx = (Hp[1] + F[1]) / 2, mz = (Hp[2] + F[2]) / 2, dl = Math.hypot(F[1] - Hp[1], F[2] - Hp[2]);
      const bend = Math.sqrt(Math.max(0, 0.46 * 0.46 - (dl / 2) ** 2));
      const ny = (F[2] - Hp[2]) / dl, nz = -(F[1] - Hp[1]) / dl;
      const K = [0.13 * s, mx + ny * bend, mz + nz * bend];
      parts['th' + s].set(Hp, K); parts['sh' + s].set(K, F); parts['shoe' + s].position.set(F[0], F[1], F[2] + 0.06);
    }
  };
  return parts;
}

function wheel(r, w, rimCol = '#c8ccd0') {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.TorusGeometry(r - w * 0.45, w * 0.5, 8, 20), tyre); t.rotation.y = Math.PI / 2; t.castShadow = Q > 0; g.add(t);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w * 0.7, 14), std(rimCol, { metalness: 0.7, roughness: 0.3 })); hub.rotation.z = Math.PI / 2; g.add(hub);
  for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(w * 0.4, r * 1.3, 0.03), hub.material); sp.rotation.x = k / 5 * Math.PI; g.add(sp) }
  return g;
}

// build a ride: returns {root, body, steer, wheels[], rider, box, len, wheelbase, headlight}
export function makeRide(def, jacket) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paint = std(def.col, { roughness: 0.28, metalness: 0.15, envMapIntensity: 1.2 });
  const add = (geo, mat, x, y, z, p = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = Q > 0; p.add(m); return m };
  const steer = new THREE.Group(); body.add(steer);
  const out = { root, body, steer, wheels: [], len: 1.8, wheelbase: 1.25, kind: def.kind };
  const box = (s, x, y, z) => { const bt = boxTex(); const bm = std('#ff6b3d', { map: bt, roughness: 0.6 }); const sideM = std('#ff6b3d', { roughness: 0.6 }); const b = add(new THREE.BoxGeometry(s[0], s[1], s[2]), [bm, bm, sideM, sideM, bm, bm], x, y, z); out.box = b; return b };
  let pose;
  if (def.kind === 'cycle') {
    out.wheelbase = 1.05; out.len = 1.7;
    const r = 0.34, wb = 0.52;
    const fw = wheel(r, 0.05, '#aaa'), rw = wheel(r, 0.05, '#aaa'); fw.position.set(0, r, wb); rw.position.set(0, r, -wb); steer.add(fw); body.add(rw); out.wheels = [fw, rw];
    const tube = (a, b, rr = 0.025, m = paint) => { const l = limb(body, m, rr); l.set(a, b); return l };
    tube([0, r, -wb], [0, 0.4, 0.02]); tube([0, 0.4, 0.02], [0, 0.88, -0.16]); tube([0, 0.88, -0.16], [0, 0.9, 0.38]); tube([0, 0.4, 0.02], [0, 0.86, 0.36]);
    tube([0, r, -wb], [0, 0.88, -0.16], 0.02);
    const fork = limb(steer, chrome, 0.02); fork.set([0, r, wb], [0, 1.0, 0.36]);
    const bar = add(new THREE.CylinderGeometry(0.018, 0.018, 0.56), chrome, 0, 1.04, 0.32, steer); bar.rotation.z = Math.PI / 2;
    add(new THREE.BoxGeometry(0.16, 0.06, 0.26), black, 0, 0.95, -0.18);
    // the carrier and a basket in front
    add(new THREE.BoxGeometry(0.3, 0.03, 0.4), chrome, 0, 0.78, -0.42);
    const bk = add(new THREE.CylinderGeometry(0.2, 0.16, 0.24, 10, 1, true), std('#a5773e', { roughness: 0.9, side: THREE.DoubleSide }), 0, 0.98, 0.56, steer);
    box([0.42, 0.34, 0.38], 0, 0.97, -0.44);
    pose = { hip: [0, 1.0, -0.18], sh: [0, 1.48, 0.0], hand: [0.25, 1.05, 0.31], knee: [0.13, 0.9, 0.15], foot: [0.13, 0.42, 0.06], crank: [0, 0.4, 0.02] };
    out.bell = true;
  } else if (def.kind === 'scooty') {
    const r = 0.26, wb = 0.62;
    const fw = wheel(r, 0.12), rw = wheel(r, 0.12); fw.position.set(0, r, wb); rw.position.set(0, r, -wb); steer.add(fw); body.add(rw); out.wheels = [fw, rw];
    add(new THREE.BoxGeometry(0.36, 0.1, 0.62), black, 0, 0.3, 0.05);                      // floorboard
    const shield = add(new THREE.BoxGeometry(0.44, 0.78, 0.12), paint, 0, 0.68, 0.42); shield.rotation.x = -0.28;   // leg shield
    const apron = add(new THREE.SphereGeometry(0.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), paint, 0, 0.58, 0.5); apron.scale.set(0.8, 1.1, 0.45);
    const fend = add(new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), paint, 0, 0.36, wb, steer); fend.scale.set(0.5, 0.6, 1.1);
    const rear = add(new THREE.SphereGeometry(0.5, 20, 14), paint, 0, 0.58, -0.36); rear.scale.set(0.46, 0.5, 0.9);
    add(new THREE.BoxGeometry(0.32, 0.1, 0.7), std('#1f1f22', { roughness: 0.75 }), 0, 0.86, -0.3);   // seat
    add(new THREE.BoxGeometry(0.24, 0.12, 0.06), std('#ff4030', { emissive: '#ff2010', emissiveIntensity: 0.5 }), 0, 0.68, -0.8); // tail light
    const head = add(new THREE.BoxGeometry(0.3, 0.2, 0.22), paint, 0, 1.06, 0.36, steer); head.rotation.x = -0.25;
    out.headlight = add(new THREE.CircleGeometry(0.07, 14), std('#fffbe8', { emissive: '#fff3c0', emissiveIntensity: 1.5 }), 0, 1.04, 0.49, steer);
    const bar = add(new THREE.CylinderGeometry(0.022, 0.022, 0.62), black, 0, 1.08, 0.3, steer); bar.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.008, 0.008, 0.2), chrome, s * 0.22, 1.18, 0.3, steer); add(new THREE.SphereGeometry(0.045, 8, 6), chrome, s * 0.24, 1.29, 0.31, steer).scale.set(1, 1.3, 0.4) }
    const col = limb(steer, paint, 0.05); col.set([0, 0.4, 0.5], [0, 1.0, 0.36]);
    box([0.5, 0.42, 0.46], 0, 1.18, -0.6);
    pose = { hip: [0, 1.0, -0.2], sh: [0, 1.5, -0.08], hand: [0.29, 1.09, 0.3], knee: [0.17, 0.95, 0.24], foot: [0.13, 0.4, 0.12] };
  } else if (def.kind === 'bike' || def.kind === 'sports') {
    const sp = def.kind === 'sports', r = sp ? 0.33 : 0.31, wb = sp ? 0.72 : 0.68;
    out.wheelbase = 1.4; out.len = 2.1;
    const fw = wheel(r, sp ? 0.14 : 0.1, '#30343a'), rw = wheel(r, sp ? 0.18 : 0.1, '#30343a'); fw.position.set(0, r, wb); rw.position.set(0, r, -wb); steer.add(fw); body.add(rw); out.wheels = [fw, rw];
    const eng = add(new THREE.BoxGeometry(0.3, 0.32, 0.46), dark, 0, 0.45, 0.02);
    add(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 8), chrome, 0.16, 0.38, -0.34).rotation.x = Math.PI / 2 - 0.15; // exhaust
    const tank = add(new THREE.SphereGeometry(0.3, 16, 12), paint, 0, 0.88, 0.2); tank.scale.set(0.8, 0.6, 1.15);
    add(new THREE.BoxGeometry(0.28, 0.1, 0.6), std('#1d1d20', { roughness: 0.75 }), 0, 0.9, -0.3);
    const tail = add(new THREE.BoxGeometry(0.24, 0.16, 0.5), paint, 0, 0.84, -0.6); tail.rotation.x = 0.2;
    add(new THREE.BoxGeometry(0.16, 0.08, 0.04), std('#ff4030', { emissive: '#ff2010', emissiveIntensity: 0.6 }), 0, 0.86, -0.86);
    const fork = limb(steer, chrome, 0.03); fork.set([0, r, wb], [0, 1.0, 0.5]);
    if (sp) { const fair = add(new THREE.SphereGeometry(0.34, 16, 10), paint, 0, 0.82, 0.48); fair.scale.set(0.75, 0.75, 0.9); const ws = add(new THREE.BoxGeometry(0.3, 0.2, 0.02), std('#334', { transparent: true, opacity: 0.5, roughness: 0.1 }), 0, 1.08, 0.58); ws.rotation.x = -0.7 }
    out.headlight = add(new THREE.CircleGeometry(0.08, 14), std('#fffbe8', { emissive: '#fff3c0', emissiveIntensity: 1.5 }), 0, 0.95, sp ? 0.8 : 0.62, steer);
    if (!sp) add(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 14), chrome, 0, 0.95, 0.58, steer).rotation.x = Math.PI / 2;
    const bar = add(new THREE.CylinderGeometry(0.022, 0.022, sp ? 0.5 : 0.7), black, 0, sp ? 0.98 : 1.08, 0.44, steer); bar.rotation.z = Math.PI / 2;
    box(sp ? [0.4, 0.3, 0.36] : [0.56, 0.5, 0.52], 0, sp ? 1.12 : 1.24, -0.62);
    pose = sp ? { hip: [0, 1.0, -0.3], sh: [0, 1.38, 0.08], hand: [0.23, 1.0, 0.44], knee: [0.2, 0.86, 0.06], foot: [0.16, 0.5, -0.24] }
      : { hip: [0, 1.02, -0.28], sh: [0, 1.52, -0.08], hand: [0.33, 1.1, 0.42], knee: [0.2, 0.92, 0.18], foot: [0.18, 0.4, 0.0] };
  } else { // tempo: three-wheeler cargo carrier
    out.wheelbase = 1.9; out.len = 3.2;
    const r = 0.3;
    const fw = wheel(r, 0.14); fw.position.set(0, r, 1.15); steer.add(fw);
    const rl = wheel(r, 0.16), rr = wheel(r, 0.16); rl.position.set(-0.62, r, -0.75); rr.position.set(0.62, r, -0.75); body.add(rl, rr); out.wheels = [fw, rl, rr];
    const cab = add(new THREE.BoxGeometry(1.25, 1.2, 1.0), paint, 0, 1.1, 0.75);
    add(new THREE.BoxGeometry(1.1, 0.5, 0.05), std('#2a3a48', { roughness: 0.1, metalness: 0.3 }), 0, 1.4, 1.26);
    add(new THREE.BoxGeometry(1.3, 0.12, 1.06), std('#2a2a2a'), 0, 1.76, 0.75);
    add(new THREE.BoxGeometry(1.4, 0.14, 1.7), dark, 0, 0.6, -0.65);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.4, 1.7), std('#7a5230', { roughness: 0.9 }), s * 0.68, 0.86, -0.65);
    add(new THREE.BoxGeometry(1.4, 0.4, 0.06), std('#7a5230', { roughness: 0.9 }), 0, 0.86, -1.5);
    out.headlight = add(new THREE.CircleGeometry(0.1, 14), std('#fffbe8', { emissive: '#fff3c0', emissiveIntensity: 1.5 }), 0, 0.85, 1.26);
    out.cargo = new THREE.Group(); out.cargo.position.set(0, 0.68, -0.65); body.add(out.cargo);
    pose = { hip: [0, 1.0, 0.6], sh: [0, 1.45, 0.66], hand: [0.25, 1.1, 1.0], knee: [0.15, 0.95, 0.95], foot: [0.13, 0.55, 1.1] };
  }
  out.rider = rider(body, pose, jacket);
  out.pose = pose;
  // a soft contact shadow so the ride sits on the road even without shadow maps
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(def.kind === 'tempo' ? 1.9 : 0.9, out.len + 0.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowBlob(), transparent: true, depthWrite: false, opacity: 0.8 }));
  sh.position.y = 0.04; root.add(sh); out.shadow = sh;
  root.traverse(o => { if (o.isMesh && o !== sh) o.receiveShadow = true });
  return out;
}

// arcade handling for two-wheelers (and the tempo): returns the new state
export function drive(st, def, inp, dt, env) {
  const max = def.max * (env.sand ? 0.55 : 1) * (env.heavy ? 0.88 : 1);
  const g = clamp(inp.g, 0, 1), b = clamp(inp.b, 0, 1);
  if (g > 0 && st.v >= -0.2) st.v += g * def.acc * (1 - clamp(st.v / max, 0, 1.2) ** 2) * dt * (st.v > max ? -1 : 1);
  if (b > 0) { if (st.v > 0.3) st.v -= b * def.brake * dt; else st.v = Math.max(-3.2, st.v - b * 3 * dt) }
  if (g > 0 && st.v < 0) st.v = Math.min(0, st.v + def.brake * dt);
  // rolling drag
  st.v -= Math.sign(st.v) * Math.min(Math.abs(st.v), (0.35 + Math.abs(st.v) * 0.03 + (env.sand ? 2.2 : 0)) * dt * (g > 0 ? 0.3 : 1));
  // steering: wheel angle shrinks at speed; rain makes the bars a little slower to answer
  const grip = env.wet ? 0.6 : 1;
  st.steer += (clamp(inp.s, -1, 1) - st.steer) * Math.min(1, dt * 9 * grip);
  const sp = Math.abs(st.v), ang = (def.kind === 'tempo' ? 0.5 : 0.62) * (1 - 0.6 * clamp(sp / 22, 0, 1));
  const wb = def.kind === 'tempo' ? 1.9 : def.kind === 'cycle' ? 1.05 : 1.3;
  let yr = st.v / wb * Math.tan(st.steer * ang);
  st.yaw -= yr * dt;
  st.x += Math.sin(st.yaw) * st.v * dt; st.z += Math.cos(st.yaw) * st.v * dt;
  const leanT = def.kind === 'tempo' ? 0 : clamp(-yr * sp * 0.07, -0.55, 0.55);
  st.lean += (leanT - st.lean) * Math.min(1, dt * 7);
  st.dist += Math.abs(st.v) * dt;
  return st;
}

// ---------- traffic models, merged so each costs two draw calls
function merge(parts) {
  const pos = [], nor = [], col = [];
  const c = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const p of parts) {
    let g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
    e.set(p.r ? p.r[0] : 0, p.r ? p.r[1] : 0, p.r ? p.r[2] : 0); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(...p.p), q, new THREE.Vector3(...(p.s || [1, 1, 1]))); g.applyMatrix4(m4);
    c.set(p.c).convertSRGBToLinear();
    const a = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < a.count; i++) { pos.push(a.getX(i), a.getY(i), a.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b) }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), CY = (r, h, n = 12) => new THREE.CylinderGeometry(r, r, h, n);
const wheelsAt = (list, r, w) => list.map(([x, z]) => ({ g: CY(r, w, 12), p: [x, r, z], r: [0, 0, Math.PI / 2], c: '#18181a' }));
const glass = '#22303c';
export const TRAFFIC_KINDS = {
  car: { len: 3.8, wid: 1.7, max: 11, make: (col) => merge([
    { g: B(1.66, 0.62, 3.7), p: [0, 0.62, 0], c: col }, { g: B(1.5, 0.56, 2.0), p: [0, 1.2, -0.25], c: col },
    { g: B(1.52, 0.46, 1.6), p: [0, 1.2, -0.25], c: glass, s: [1.0, 1, 1.02] }, { g: B(1.4, 0.42, 0.06), p: [0, 1.18, 0.77], r: [-0.5, 0, 0], c: glass },
    { g: B(1.4, 0.4, 0.06), p: [0, 1.18, -1.27], r: [0.45, 0, 0], c: glass },
    { g: B(1.7, 0.18, 0.2), p: [0, 0.42, 1.86], c: '#2a2a2a' }, { g: B(1.7, 0.18, 0.2), p: [0, 0.42, -1.86], c: '#2a2a2a' },
    ...wheelsAt([[-0.78, 1.2], [0.78, 1.2], [-0.78, -1.2], [0.78, -1.2]], 0.32, 0.22),
  ]) },
  auto: { len: 2.7, wid: 1.4, max: 9, make: () => merge([
    { g: B(1.3, 0.5, 1.3), p: [0, 0.6, -0.4], c: '#2e7d32' }, { g: B(1.3, 0.42, 1.2), p: [0, 0.6, 0.75], c: '#f2c500' },
    { g: B(1.36, 0.08, 2.1), p: [0, 1.85, -0.05], c: '#1d1d1d' }, { g: B(1.3, 0.95, 0.06), p: [0, 1.35, -1.05], c: '#1d1d1d' },
    { g: B(1.2, 0.55, 0.06), p: [0, 1.5, 1.0], r: [-0.2, 0, 0], c: glass }, { g: B(0.06, 0.9, 0.06), p: [-0.62, 1.35, 0.98], c: '#1d1d1d' }, { g: B(0.06, 0.9, 0.06), p: [0.62, 1.35, 0.98], c: '#1d1d1d' },
    { g: B(1.2, 0.3, 0.8), p: [0, 1.0, -0.45], c: '#3b2a20' },
    ...wheelsAt([[0, 1.05], [-0.6, -0.7], [0.6, -0.7]], 0.25, 0.14),
  ]) },
  bus: { len: 10.5, wid: 2.5, max: 9, make: () => merge([
    { g: B(2.5, 2.3, 10.4), p: [0, 1.75, 0], c: '#c62828' }, { g: B(2.52, 0.8, 9.6), p: [0, 2.15, -0.2], c: glass },
    { g: B(2.3, 1.1, 0.05), p: [0, 2.1, 5.21], c: glass }, { g: B(2.54, 0.22, 10.42), p: [0, 1.35, 0], c: '#f2f2e8' },
    { g: B(2.4, 0.15, 10.2), p: [0, 2.96, 0], c: '#e8e8e0' },
    ...wheelsAt([[-1.1, 3.4], [1.1, 3.4], [-1.1, -3.3], [1.1, -3.3]], 0.5, 0.32),
  ]) },
  truck: { len: 6.2, wid: 2.2, max: 9, make: () => merge([
    { g: B(2.1, 1.5, 1.6), p: [0, 1.45, 2.2], c: '#f9a825' }, { g: B(1.9, 0.6, 0.05), p: [0, 1.75, 3.01], c: glass },
    { g: B(2.2, 1.8, 4.2), p: [0, 1.75, -0.8], c: '#1565c0' }, { g: B(2.22, 0.3, 4.22), p: [0, 2.55, -0.8], c: '#e53935' },
    { g: B(2.0, 0.3, 6.0), p: [0, 0.65, 0], c: '#2a2a2a' },
    ...wheelsAt([[-0.95, 2.2], [0.95, 2.2], [-0.95, -1.8], [0.95, -1.8]], 0.45, 0.28),
  ]) },
  scooter: { len: 1.8, wid: 0.7, max: 12, rider: true, make: (col) => merge([
    { g: B(0.4, 0.4, 1.2), p: [0, 0.55, -0.15], c: col }, { g: B(0.42, 0.7, 0.14), p: [0, 0.7, 0.45], r: [-0.25, 0, 0], c: col },
    { g: B(0.3, 0.1, 0.6), p: [0, 0.85, -0.25], c: '#222' }, { g: B(0.6, 0.05, 0.05), p: [0, 1.08, 0.3], c: '#222' },
    ...wheelsAt([[0, 0.62], [0, -0.62]], 0.26, 0.12),
    // rider
    { g: B(0.36, 0.55, 0.26), p: [0, 1.25, -0.15], r: [0.15, 0, 0], c: ['#3949ab', '#f4f4f4', '#8d6e63', '#00897b', '#c0ca33'][Math.floor(Math.random() * 5)] },
    { g: new THREE.SphereGeometry(0.15, 10, 8), p: [0, 1.66, -0.08], c: ['#222', '#d32f2f', '#f4f4f0', '#1565c0'][Math.floor(Math.random() * 4)] },
    { g: B(0.14, 0.14, 0.6), p: [-0.14, 0.95, 0.05], c: '#2c3e66' }, { g: B(0.14, 0.14, 0.6), p: [0.14, 0.95, 0.05], c: '#2c3e66' },
    { g: B(0.08, 0.08, 0.5), p: [-0.22, 1.2, 0.1], r: [0.6, 0, 0], c: '#b07a55' }, { g: B(0.08, 0.08, 0.5), p: [0.22, 1.2, 0.1], r: [0.6, 0, 0], c: '#b07a55' },
  ]) },
};
export const CAR_COLS = ['#f4f4f2', '#c0c4c8', '#b71c1c', '#1a237e', '#263238', '#00695c', '#f9a825', '#6d4c41', '#e8e2d0'];
export const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 });
export const lightMat = new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#fff2c0', emissiveIntensity: 0.4 });
export const tailMat = new THREE.MeshStandardMaterial({ color: '#d01010', emissive: '#ff2010', emissiveIntensity: 0.4 });
export function trafficMesh(kind) {
  const K = TRAFFIC_KINDS[kind], col = CAR_COLS[Math.floor(Math.random() * CAR_COLS.length)], g = new THREE.Group();
  const scooterCols = ['#e65a8a', '#f4f4f2', '#1e88e5', '#212121', '#ffb300', '#43a047'];
  const m = new THREE.Mesh(K.make(kind === 'scooter' ? scooterCols[Math.floor(Math.random() * scooterCols.length)] : col), vcMat); m.castShadow = Q > 0; m.receiveShadow = true; g.add(m);
  const hl = new THREE.Mesh(new THREE.BoxGeometry(K.wid * 0.8, 0.12, 0.04), lightMat), tl = new THREE.Mesh(new THREE.BoxGeometry(K.wid * 0.8, 0.12, 0.04), tailMat);
  const hy = kind === 'bus' ? 1.0 : kind === 'truck' ? 1.1 : kind === 'scooter' ? 0.95 : 0.75;
  hl.position.set(0, hy, K.len / 2 + 0.01); tl.position.set(0, hy, -K.len / 2 - 0.01); if (kind === 'scooter') { hl.scale.x = 0.3; tl.scale.x = 0.3; hl.position.z = 0.58; tl.position.z = -0.78 }
  g.add(hl, tl);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(K.wid + 0.6, K.len + 0.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowBlob(), transparent: true, depthWrite: false, opacity: 0.7 })); sh.position.y = 0.04; g.add(sh);
  return g;
}

// people and cows, instanced
export function personGeo() {
  return {
    shirt: merge([{ g: B(0.42, 0.6, 0.26), p: [0, 1.1, 0], c: '#ffffff' }, { g: B(0.1, 0.55, 0.12), p: [-0.27, 1.08, 0], c: '#ffffff' }, { g: B(0.1, 0.55, 0.12), p: [0.27, 1.08, 0], c: '#ffffff' }]),
    rest: merge([
      { g: B(0.16, 0.8, 0.18), p: [-0.11, 0.4, 0], c: '#3a3f4a' }, { g: B(0.16, 0.8, 0.18), p: [0.11, 0.4, 0], c: '#3a3f4a' },
      { g: new THREE.SphereGeometry(0.14, 10, 8), p: [0, 1.58, 0], c: '#a8714d' }, { g: new THREE.SphereGeometry(0.145, 10, 6, 0, 6.3, 0, 1.4), p: [0, 1.6, -0.01], c: '#1b1410' },
      { g: B(0.09, 0.09, 0.09), p: [-0.27, 0.78, 0], c: '#a8714d' }, { g: B(0.09, 0.09, 0.09), p: [0.27, 0.78, 0], c: '#a8714d' },
    ]),
  };
}
export function cowGeo() {
  return merge([
    { g: B(0.75, 0.75, 1.7), p: [0, 1.05, 0], c: '#f1ede4' }, { g: B(0.42, 0.42, 0.55), p: [0, 1.35, 1.05], r: [0.3, 0, 0], c: '#efe9df' },
    { g: B(0.3, 0.26, 0.2), p: [0, 1.22, 1.35], c: '#d9a99a' }, { g: B(0.25, 0.35, 0.25), p: [0, 1.5, 0.65], c: '#e6ddd0' },
    { g: CY(0.04, 0.3, 6), p: [-0.15, 1.68, 1.0], r: [0, 0, 0.5], c: '#3a2a20' }, { g: CY(0.04, 0.3, 6), p: [0.15, 1.68, 1.0], r: [0, 0, -0.5], c: '#3a2a20' },
    ...[[-0.25, 0.6], [0.25, 0.6], [-0.25, -0.6], [0.25, -0.6]].map(([x, z]) => ({ g: B(0.14, 0.7, 0.14), p: [x, 0.35, z], c: '#e9e3d8' })),
    { g: B(0.06, 0.6, 0.06), p: [0, 0.9, -0.88], r: [0.25, 0, 0], c: '#d8d0c2' },
  ]);
}
