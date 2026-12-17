// Things on the road: hurdles to jump, banners to duck, carts, cows, wrong-side autos and the No. 11 bus
// to dodge; coins and power-ups to collect. Distances are "metres run" (world z = -distance).
import * as THREE from 'three';
import * as T from './tex.js?v=48';
import { LANES } from './world.js?v=48';
import { createRunner } from './runner.js?v=48';
import { toon } from './toon.js?v=48';
import { propParts } from './figure.js?v=48';

const std = (o) => toon(Object.assign({ roughness: 0.75, metalness: 0 }, o), THREE.MeshStandardMaterial);
const lam = (o) => toon(o);

// printed label for the snack packs
function snackLabel(text, bg, fg, pack) {
  const c = document.createElement('canvas'); c.width = 256; c.height = pack ? 320 : 96; const x = c.getContext('2d');
  x.fillStyle = pack ? '#f7f4ee' : bg; x.fillRect(0, 0, c.width, c.height);
  if (pack) {
    x.fillStyle = bg; x.fillRect(0, 96, 256, 128);
    x.fillStyle = '#ffd23f'; x.beginPath(); x.moveTo(150, 30); x.lineTo(110, 92); x.lineTo(138, 92); x.lineTo(118, 140); x.lineTo(170, 70); x.lineTo(142, 70); x.closePath(); x.fill();
    x.fillStyle = fg; x.font = '900 44px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 172);
    x.fillStyle = '#3a3a3a'; x.font = '700 26px system-ui'; x.fillText('instant energy', 128, 262);
  } else { x.fillStyle = fg; x.font = '900 54px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 52) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function group(...meshes) { const g = new THREE.Group(); meshes.forEach(m => g.add(m)); return g }
function m(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; o.receiveShadow = true; return o }

// ---------- models (each returns a Group whose origin is on the road at the obstacle's near edge centre)
const BANNER_MATS = [];
function makeModels() {
  const stripeT = T.stripes(); stripeT.wrapS = THREE.RepeatWrapping; stripeT.repeat.set(2, 1);
  const stripe = lam({ map: stripeT }), metal = std({ color: '#7d848c', roughness: 0.5, metalness: 0.4 }), white = lam({ color: '#efefe9' });
  const bamboo = lam({ color: '#c9a66b' }), concrete = lam({ color: '#a9a49b' }), dark = lam({ color: '#222326' }), tyre = lam({ color: '#1a1a1a' });
  const wood = lam({ color: '#8a5a33' }), woodD = lam({ color: '#6a4325' });
  // banners light up from their own print at night so the text stays readable (setNight)
  const BANN = Array.from({ length: 6 }, (_, i) => { const t = T.banner(i); return lam({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.04, side: THREE.DoubleSide }) });
  BANNER_MATS.push(...BANN);
  const blinkM = new THREE.MeshBasicMaterial({ color: '#ff3b30' });
  const M = {};
  M.barrier = () => {
    const g = new THREE.Group();
    for (const s of [-1, 1]) { g.add(m(new THREE.BoxGeometry(0.08, 1.05, 0.5), white, s * 0.9, 0.52, -0.2, 0.12)); g.add(m(new THREE.BoxGeometry(0.08, 1.05, 0.5), white, s * 0.9, 0.52, -0.2, -0.12)) }
    g.add(m(new THREE.BoxGeometry(2.0, 0.3, 0.06), stripe, 0, 0.82, -0.2));
    g.add(m(new THREE.BoxGeometry(2.0, 0.22, 0.06), stripe, 0, 0.42, -0.2));
    const lt = m(new THREE.SphereGeometry(0.07, 10, 8), blinkM, 0.75, 1.04, -0.2); lt.castShadow = false; lt.userData.blink = true; g.add(lt);
    return g;
  };
  M.pipe = () => {
    const g = new THREE.Group();
    const p = m(new THREE.CylinderGeometry(0.44, 0.44, 2.1, 22, 1, true), concrete, 0, 0.44, -0.5, 0, 0, Math.PI / 2);
    p.material = concrete; g.add(p);
    const inner = m(new THREE.CylinderGeometry(0.36, 0.36, 2.11, 22, 1, true), dark, 0, 0.44, -0.5, 0, 0, Math.PI / 2); inner.material = lam({ color: '#3a3733', side: THREE.BackSide }); g.add(inner);
    for (const s of [-1, 1]) g.add(m(new THREE.TorusGeometry(0.4, 0.05, 6, 22), concrete, s * 1.05, 0.44, -0.5, 0, Math.PI / 2));
    // a cone beside it
    g.add(m(new THREE.ConeGeometry(0.2, 0.55, 12), lam({ color: '#ff5a2a' }), 0.9, 0.28, 0.05));
    return g;
  };
  M.banner = (i = 0, wide = false) => {
    if (wide) i = 5; const g = new THREE.Group(); const w = wide ? 7.9 : 2.3, px = w / 2 + 0.05;
    for (const s of [-1, 1]) g.add(m(new THREE.CylinderGeometry(0.06, 0.07, 3.2, 7), bamboo, s * px, 1.6, -0.1));
    const b = m(new THREE.PlaneGeometry(w, 1.15), BANN[i % BANN.length], 0, 1.9, -0.1); b.castShadow = true; g.add(b);
    g.add(m(new THREE.CylinderGeometry(0.035, 0.035, w + 0.3, 6), bamboo, 0, 2.5, -0.1, 0, 0, Math.PI / 2));
    g.add(m(new THREE.CylinderGeometry(0.035, 0.035, w + 0.3, 6), bamboo, 0, 1.3, -0.1, 0, 0, Math.PI / 2));
    return g;
  };
  M.cart = () => {
    const g = new THREE.Group();
    g.add(m(new THREE.BoxGeometry(1.5, 0.12, 2.0), wood, 0, 0.82, -1.0));
    for (const s of [-1, 1]) { g.add(m(new THREE.BoxGeometry(0.06, 0.18, 2.0), woodD, s * 0.75, 0.94, -1.0)); g.add(m(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 16), tyre, s * 0.82, 0.42, -1.0, 0, 0, Math.PI / 2)); g.add(m(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 8), metal, s * 0.85, 0.42, -1.0, 0, 0, Math.PI / 2)) }
    for (const s of [-1, 1]) g.add(m(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), woodD, s * 0.55, 0.8, 0.2, Math.PI / 2 - 0.15));
    const fruit = [lam({ color: '#f39c12' }), lam({ color: '#e74c3c' }), lam({ color: '#f1c40f' }), lam({ color: '#27ae60' })];
    for (let i = 0; i < 46; i++) { const r = 0.09 + Math.random() * 0.04; g.add(m(new THREE.SphereGeometry(r, 8, 6), fruit[i % 4], (Math.random() - .5) * 1.25, 0.95 + Math.random() * 0.3 * (1 - Math.abs((i % 10) - 5) / 6), -0.2 - Math.random() * 1.6)) }
    // a shade umbrella
    g.add(m(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 6), metal, 0.6, 1.5, -1.8));
    const um = m(new THREE.ConeGeometry(1.0, 0.35, 10, 1, true), lam({ color: '#2d7dd2', side: THREE.DoubleSide }), 0.6, 2.25, -1.8); g.add(um);
    return g;
  };
  M.cow = () => {
    const g = new THREE.Group(); const hide = lam({ color: '#efe9e0' }), horn = lam({ color: '#cbb89a' }), nose = lam({ color: '#c99b8c' });
    const bd = m(new THREE.CapsuleGeometry(0.38, 0.9, 4, 12), hide, 0, 1.0, -0.6, 0, 0, Math.PI / 2); bd.scale.set(1, 1, 0.9); g.add(bd);
    g.add(m(new THREE.SphereGeometry(0.22, 10, 8), hide, -0.3, 1.32, -0.6));                         // hump
    for (const [x, z] of [[-0.45, -0.4], [-0.45, -0.8], [0.45, -0.4], [0.45, -0.8]]) g.add(m(new THREE.CylinderGeometry(0.07, 0.06, 0.8, 7), hide, x, 0.4, z));
    const hd = m(new THREE.BoxGeometry(0.42, 0.3, 0.26), hide, -0.88, 1.18, -0.6, 0, 0, -0.4); g.add(hd);
    g.add(m(new THREE.BoxGeometry(0.16, 0.18, 0.22), nose, -1.07, 1.05, -0.6, 0, 0, -0.4));
    for (const s of [-1, 1]) g.add(m(new THREE.ConeGeometry(0.035, 0.25, 6), horn, -0.78, 1.42, -0.6 + s * 0.11, s * 0.4));
    for (const s of [-1, 1]) g.add(m(new THREE.BoxGeometry(0.06, 0.08, 0.16), hide, -0.8, 1.3, -0.6 + s * 0.2));
    g.add(m(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 5), hide, 0.82, 0.85, -0.6, 0, 0, 0.3));
    // a marigold garland
    g.add(m(new THREE.TorusGeometry(0.2, 0.04, 6, 14), lam({ color: '#f6a500' }), -0.68, 1.12, -0.6, 0, Math.PI / 2, 0.5));
    return g;
  };
  M.auto = () => {
    const g = new THREE.Group(); const green = std({ color: '#1f8f4e', roughness: 0.45 }), yellow = std({ color: '#f4c81e', roughness: 0.5 }), canopy = std({ color: '#1d1d1f', roughness: 0.8 });
    const glass = std({ color: '#9fc7d8', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.6 });
    const cad = propParts('auto');
    if (cad) {
      // CAD model (tools/props): front at z = 0, facing the runner
      const body = new THREE.Group(); body.rotation.y = Math.PI; g.add(body);
      const mt = { green, yellow, canopy, glass, tyre, metal: std({ color: '#9aa0a6', roughness: 0.4, metalness: 0.5 }), dark: lam({ color: '#26262a' }), light: new THREE.MeshBasicMaterial({ color: '#fff6c8' }), tail: new THREE.MeshBasicMaterial({ color: '#ff8a2a' }) };
      for (const k in cad) { const o = m(cad[k], mt[k] || green); if (k === 'glass' || k === 'light' || k === 'tail') o.castShadow = false; body.add(o) }
      g.add(m(new THREE.SphereGeometry(0.13, 10, 8), lam({ color: '#6b4a35' }), 0, 1.35, -0.95));
      return g;
    }
    g.add(m(new THREE.BoxGeometry(1.4, 0.7, 2.2), green, 0, 0.6, -1.4));
    const nose = m(new THREE.CylinderGeometry(0.5, 0.65, 0.7, 12, 1, false, -Math.PI / 2, Math.PI), green, 0, 0.6, -0.3, 0, 0, 0); g.add(nose);
    g.add(m(new THREE.BoxGeometry(1.42, 0.62, 1.7), yellow, 0, 1.25, -1.6));
    const top = m(new THREE.CapsuleGeometry(0.2, 1.0, 4, 10), canopy, 0, 1.75, -1.4, Math.PI / 2, 0, 0); top.scale.set(3.6, 1, 1.1); g.add(top);
    const ws = m(new THREE.PlaneGeometry(1.15, 0.6), glass, 0, 1.3, -0.62, -0.25); ws.castShadow = false; g.add(ws);
    const hl = m(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff6c8' }), 0, 0.72, 0.03); g.add(hl);
    g.add(m(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 14), tyre, 0, 0.24, -0.2, 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) g.add(m(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 14), tyre, s * 0.66, 0.26, -2.2, 0, 0, Math.PI / 2));
    // little driver silhouette
    g.add(m(new THREE.SphereGeometry(0.13, 10, 8), lam({ color: '#6b4a35' }), 0, 1.4, -1.05));
    return g;
  };
  M.bus = () => {
    const g = new THREE.Group(); const side = lam({ map: T.busSide() }), front = lam({ map: T.busFront() }), red = lam({ color: '#b82520' });
    const mats = [side, side, red, red, front, red];
    const b = m(new THREE.BoxGeometry(2.55, 4.0, 11), mats, 0, 2.35, -5.5); g.add(b);
    for (const z of [-1.6, -8.8]) for (const s of [-1, 1]) g.add(m(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16), tyre, s * 1.2, 0.5, z, 0, 0, Math.PI / 2));
    return g;
  };
  M.cyclist = () => {
    const g = new THREE.Group(); const frameM = std({ color: '#c0392b', roughness: 0.4, metalness: 0.3 }), steel = std({ color: '#9aa1a8', roughness: 0.35, metalness: 0.6 });
    const bike = new THREE.Group(); bike.rotation.y = Math.PI / 2; bike.position.z = -0.8; g.add(bike); // built along x, turned to run along z
    for (const x of [-0.55, 0.55]) { bike.add(m(new THREE.TorusGeometry(0.34, 0.03, 8, 24), tyre, x, 0.36, 0)); bike.add(m(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 6), steel, x, 0.36, 0, Math.PI / 2)) }
    const bar = (x1, y1, x2, y2) => { const l = Math.hypot(x2 - x1, y2 - y1); const b = m(new THREE.CylinderGeometry(0.022, 0.022, l, 6), frameM, (x1 + x2) / 2, (y1 + y2) / 2, 0, 0, 0, Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2); bike.add(b) };
    bar(-0.55, 0.36, -0.1, 0.36); bar(-0.1, 0.36, -0.2, 0.8); bar(-0.2, 0.8, 0.42, 0.85); bar(-0.1, 0.36, 0.42, 0.85); bar(0.42, 0.85, 0.55, 0.36); bar(-0.55, 0.36, -0.2, 0.8);
    bike.add(m(new THREE.BoxGeometry(0.22, 0.05, 0.12), dark, -0.22, 0.86, 0));
    bike.add(m(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6), steel, 0.45, 1.0, 0, Math.PI / 2));
    // a milk can on the carrier, like the morning doodhwala
    bike.add(m(new THREE.CylinderGeometry(0.13, 0.15, 0.34, 12), steel, -0.62, 0.62, 0.0));
    const rider = createRunner(2, { lite: true, skin: '#8d5a3b', noBand: true });
    rider.setOutfit({ shirt: '#f2efe6', shorts: '#4b4f58', band: '#fff', sole: '#333', shoe: '#5a4636' });
    rider.root.position.set(0, -0.12, -0.6); g.add(rider.root);
    const J = rider.J; J.pelvis.position.y = 0.98;
    J.torso.rotation.x = -0.35; J.A.L.sh.rotation.x = J.A.R.sh.rotation.x = 1.1; J.A.L.el.rotation.x = J.A.R.el.rotation.x = 0.3;
    g.userData.pedal = t => { for (const [k, o] of [['L', 0], ['R', Math.PI]]) { J.G[k].hip.rotation.x = 1.25 + Math.sin(t * 6 + o) * 0.35; J.G[k].knee.rotation.x = -1.55 + Math.cos(t * 6 + o) * 0.35 } };
    g.userData.pedal(0);
    return g;
  };
  M.tiffin = () => {
    const g = new THREE.Group(); const steel = std({ color: '#d9dde2', roughness: 0.22, metalness: 0.85 });
    for (let i = 0; i < 3; i++) { g.add(m(new THREE.CylinderGeometry(0.2, 0.2, 0.15, 20), steel, 0, i * 0.17, 0)); g.add(m(new THREE.TorusGeometry(0.2, 0.012, 6, 20), steel, 0, i * 0.17 + 0.075, 0, Math.PI / 2)) }
    g.add(m(new THREE.SphereGeometry(0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), steel, 0, 0.42, 0));
    const h = m(new THREE.TorusGeometry(0.15, 0.015, 6, 16, Math.PI), steel, 0, 0.55, 0); g.add(h);
    for (const s of [-1, 1]) g.add(m(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 6), steel, s * 0.21, 0.25, 0));
    return g;
  };
  M.marigold = () => {
    const g = new THREE.Group(); const a = lam({ color: '#ff9f1c', emissive: '#5a2a00', emissiveIntensity: 0.3 }), b = lam({ color: '#ffd23f', emissive: '#5a4000', emissiveIntensity: 0.3 });
    for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2; g.add(m(new THREE.IcosahedronGeometry(0.075, 0), i % 3 ? a : b, Math.cos(t) * 0.28, 0.3 + Math.sin(t) * 0.28, 0)) }
    g.add(m(new THREE.ConeGeometry(0.05, 0.18, 6), lam({ color: '#3f8f3a' }), 0, 0.02, 0, Math.PI));
    return g;
  };
  // energy snacks
  M.water = () => {
    const g = new THREE.Group();
    const plastic = new THREE.MeshPhysicalMaterial({ color: '#9fd8ff', roughness: 0.08, metalness: 0, transmission: 0.55, thickness: 0.2, transparent: true, opacity: 0.75, ior: 1.4 });
    const label = lam({ map: snackLabel('WATER', '#1f7bd6', '#ffffff') }), cap = std({ color: '#1f6fd0', roughness: 0.4 });
    g.add(m(new THREE.CylinderGeometry(0.13, 0.13, 0.42, 18), plastic, 0, 0.21, 0));
    g.add(m(new THREE.CylinderGeometry(0.134, 0.134, 0.15, 18), label, 0, 0.22, 0));
    g.add(m(new THREE.CylinderGeometry(0.05, 0.13, 0.12, 18), plastic, 0, 0.48, 0));
    g.add(m(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 14), cap, 0, 0.57, 0));
    return g;
  };
  M.banana = () => {
    const g = new THREE.Group(); const peel = std({ color: '#f5d33a', roughness: 0.55 }), tip = lam({ color: '#5a4320' });
    for (const [a, z] of [[-0.18, -0.06], [0, 0], [0.18, 0.06]]) {
      const b = new THREE.Group(); b.rotation.set(0, a, 0); b.position.z = z;
      const arc = m(new THREE.TorusGeometry(0.3, 0.06, 10, 20, Math.PI * 0.62), peel, 0, 0.42, 0, 0, 0, Math.PI * 1.19); arc.scale.set(1, 1, 0.9); b.add(arc);
      g.add(b);
    }
    g.add(m(new THREE.CylinderGeometry(0.035, 0.03, 0.12, 8), tip, 0.2, 0.36, 0, 0, 0, 0.6));
    return g;
  };
  M.glucose = () => {
    const g = new THREE.Group();
    const front = lam({ map: snackLabel('GLUCOSE', '#d8343c', '#ffffff', true) }), side = lam({ color: '#f4f1ea' });
    g.add(m(new THREE.BoxGeometry(0.42, 0.52, 0.12), [side, side, side, side, front, front], 0, 0.3, 0));
    return g;
  };
  M.electro = () => {
    // a sports-drink bottle: green liquid, white sports cap
    const g = new THREE.Group();
    const liquid = std({ color: '#36c98a', roughness: 0.25, metalness: 0 }), cap = std({ color: '#f4f4f0', roughness: 0.5 });
    const label = lam({ map: snackLabel('ELECTRO', '#0f7a5c', '#ffffff') });
    g.add(m(new THREE.CylinderGeometry(0.12, 0.12, 0.4, 18), liquid, 0, 0.2, 0));
    g.add(m(new THREE.CylinderGeometry(0.124, 0.124, 0.17, 18), label, 0, 0.2, 0));
    g.add(m(new THREE.CylinderGeometry(0.06, 0.12, 0.1, 18), liquid, 0, 0.45, 0));
    g.add(m(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 14), cap, 0, 0.53, 0));
    g.add(m(new THREE.CylinderGeometry(0.025, 0.035, 0.06, 10), cap, 0, 0.59, 0));
    return g;
  };
  // snacks show a bit bigger than life so you can spot them at speed
  for (const k of ['water', 'banana', 'electro', 'glucose']) { const f = M[k]; M[k] = () => { const g = new THREE.Group(), in_ = f(); in_.scale.setScalar(1.6); g.add(in_); return g } }
  M.arch = (label = 'FINISH') => {
    const g = new THREE.Group(); const red = lam({ color: '#c4261f' }), white = lam({ color: '#f3efe6' });
    for (const s of [-1, 1]) { g.add(m(new THREE.BoxGeometry(0.5, 5.2, 0.5), red, s * 4.5, 2.6, 0)); g.add(m(new THREE.BoxGeometry(0.62, 0.3, 0.62), white, s * 4.5, 0.15, 0)) }
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#c4261f'; x.fillRect(0, 0, 1024, 128); x.fillStyle = '#fff'; x.font = '900 78px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, 512, 68);
    for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#111' : '#fff'; x.fillRect(i * 64, 0, 64, 10); x.fillStyle = i % 2 ? '#fff' : '#111'; x.fillRect(i * 64, 118, 64, 10) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    g.add(m(new THREE.BoxGeometry(9.5, 1.1, 0.4), [red, red, red, red, lam({ map: t }), lam({ map: t })], 0, 4.8, 0));
    return g;
  };
  return M;
}

// ---------- coin & power-up visuals
function iconTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const col = { magnet: '#ff4d6d', x2: '#7cf0a8', shield: '#6fc8ff', shoe: '#ffd23f' }[kind];
  const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, col); gr.addColorStop(0.62, col); gr.addColorStop(0.64, 'rgba(255,255,255,.9)'); gr.addColorStop(0.7, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 64, 0, 7); g.fill();
  g.fillStyle = '#10151c'; g.strokeStyle = '#10151c'; g.lineWidth = 12; g.lineCap = 'round';
  if (kind === 'magnet') { g.beginPath(); g.arc(64, 58, 20, Math.PI, 0, true); g.stroke(); g.beginPath(); g.moveTo(44, 58); g.lineTo(44, 80); g.moveTo(84, 58); g.lineTo(84, 80); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.moveTo(44, 74); g.lineTo(44, 84); g.moveTo(84, 74); g.lineTo(84, 84); g.stroke() }
  else if (kind === 'x2') { g.font = '900 50px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('2×', 64, 66) }
  else if (kind === 'shield') { g.beginPath(); g.moveTo(64, 34); g.lineTo(88, 44); g.quadraticCurveTo(88, 80, 64, 94); g.quadraticCurveTo(40, 80, 40, 44); g.closePath(); g.fill() }
  else { g.beginPath(); g.moveTo(38, 82); g.lineTo(38, 58); g.lineTo(60, 52); g.quadraticCurveTo(74, 70, 92, 72); g.lineTo(92, 84); g.closePath(); g.fill() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export const POWERS = { magnet: { name: 'Magnet', dur: 10 }, x2: { name: 'Double coins', dur: 12 }, shield: { name: 'Shield', dur: 0 }, shoe: { name: 'Spring shoes', dur: 10 } };


// snacks that refill the energy bar
export const SNACKS = {
  water: { name: 'Water', icon: '💧', e: 22, msg: 'Sip sip. +22 stamina' },
  banana: { name: 'Banana', icon: '🍌', e: 32, msg: 'Potassium power. +32 stamina' },
  electro: { name: 'Electrolytes', icon: '🧃', e: 35, slow: 12, msg: '+35 stamina, and you tire slower for 12 s' },
  glucose: { name: 'Glucose', icon: '⚡', e: 45, rush: 5, msg: '+45 stamina and a 5 s rush' },
};

const SPEC = {
  barrier: { len: 0.45, top: 1.05, kind: 'jump' }, pipe: { len: 1.0, top: 0.92, kind: 'jump' },
  banner: { len: 0.35, bottom: 1.3, kind: 'duck' }, cart: { len: 2.3, top: 1.25, kind: 'block' }, cow: { len: 1.4, top: 1.45, kind: 'block' },
  auto: { len: 2.6, kind: 'block' }, bus: { len: 11, kind: 'block' }, cyclist: { len: 1.6, top: 1.6, kind: 'block' },
};

export function createObstacles(scene, Q) {
  const MODELS = makeModels();
  const pools = {}; const live = [];
  const get = (type, variant) => {
    const key = type + (variant != null ? ':' + variant : '');
    const p = pools[key] || (pools[key] = []);
    const o = p.pop() || (() => { const g = MODELS[type](variant, variant === 'wide'); g.userData.key = key; if (Q === 0) g.traverse(c => { c.castShadow = false }); return g })();
    o.visible = true; o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
    scene.add(o); return o;
  };
  const put = o => { scene.remove(o); (pools[o.userData.key] || (pools[o.userData.key] = [])).push(o) };

  // coins: one instanced mesh
  const MAXC = 260;
  const coinGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.07, 22); coinGeo.rotateX(Math.PI / 2);
  const coinT = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(50, 46, 6, 64, 64, 66); gr.addColorStop(0, '#fff2a8'); gr.addColorStop(0.55, '#ffc928'); gr.addColorStop(1, '#c98a00');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#a86f00'; g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,250,210,.7)'; g.lineWidth = 2; g.beginPath(); g.arc(64, 64, 46, 0, 7); g.stroke();
    g.fillStyle = '#b07400'; g.font = '900 64px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₹', 66, 68);
    g.fillStyle = '#fff4b8'; g.fillText('₹', 63, 65);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const coinMat = new THREE.MeshStandardMaterial({ map: coinT, color: '#ffffff', roughness: 0.28, metalness: 0.75, emissive: '#6a4500', emissiveIntensity: 0.35 });
  const coinsM = new THREE.InstancedMesh(coinGeo, coinMat, MAXC); coinsM.castShadow = Q > 0; coinsM.frustumCulled = false; scene.add(coinsM);
  const coins = [];
  const dummy = new THREE.Object3D();
  const powMats = {}; for (const k of Object.keys(POWERS)) powMats[k] = new THREE.SpriteMaterial({ map: iconTex(k), depthWrite: false });
  const pows = [];
  const items = []; // story pickups {kind, lane, d, o, alive}

  let nextD = 0, rowN = 0, avoid = new Set(), noSpawnUntil = 0, hunger = 0;
  const R = Math.random;
  const laneSet = [0, 1, 2];
  function addObs(type, lane, d, extra = {}) {
    const variant = type === 'banner' ? (extra.wide ? 'wide' : Math.floor(R() * 6)) : undefined;
    const o = get(type, variant);
    const x = extra.wide ? 0 : LANES[lane];
    o.position.set(x, 0, -d);
    const ob = Object.assign({ type, lane, d, o, x, speed: 0, vx: 0, wide: !!extra.wide, hit: false, cleared: false, knock: 0, wake: 40 }, SPEC[type], extra);
    if (type === 'cow') {
      o.userData.flip = R() < 0.5;
      if (o.userData.flip) { o.rotation.y = Math.PI; o.position.z = -d - 1.2 }
    }
    if (type === 'auto') ob.wake = 48;
    live.push(ob); return ob;
  }
  function coinLine(lane, d0, n, arcAt = null) {
    if (avoid.has(lane)) return;
    for (let i = 0; i < n; i++) {
      const d = d0 + i * 2.2; let y = 0.9;
      if (arcAt != null) { const u = (d - arcAt) / 5; if (Math.abs(u) < 1) y += 2.1 * (1 - u * u) }
      coins.push({ x: LANES[lane], y, d, alive: true });
    }
  }
  function addPow(lane, d) {
    const keys = Object.keys(POWERS); const k = keys[Math.floor(R() * keys.length)];
    const s = new THREE.Sprite(powMats[k]); s.scale.set(1.1, 1.1, 1); s.position.set(LANES[lane], 1.2, -d); scene.add(s);
    pows.push({ k, lane, d, s, alive: true });
  }
  function addItem(kind, lane, d) {
    const o = get(kind); o.position.set(LANES[lane], 0.7, -d);
    const it = { kind, lane, d, o, alive: true }; items.push(it); return it;
  }

  // a snack between rows: more of them when the runner is tired
  function snack(lane, d) {
    if (lane == null || R() > 0.16 + hunger * 0.34) return;
    const r = R(); const k = r < 0.35 ? 'water' : r < 0.63 ? 'banana' : r < 0.85 ? 'electro' : 'glucose';
    addItem(k, lane, d).snack = true;
  }
  // one row of the course at distance d, with difficulty f (0..1). Returns the gap to the next row.
  function row(d, f) {
    rowN++;
    const free = laneSet.filter(l => !avoid.has(l));
    const sh = free.slice().sort(() => R() - 0.5);
    const p = R();
    const jumpT = () => R() < 0.55 ? 'barrier' : 'pipe';
    const blockT = () => { const r = R(); return r < 0.3 ? 'cart' : r < 0.55 ? 'cow' : r < 0.8 ? 'auto' : 'cyclist' };
    let gap = 17 + R() * 10 - f * 5;
    const place = (t, lane, dd) => {
      const o = addObs(t, lane, dd);
      if (t === 'auto') { o.speed = 3.5 + f * 3.5; o.d += 14; o.o.position.z = -o.d }
      if (t === 'cyclist') { o.speed = -(2.5 + R()); gap += 10 }
      if (t === 'cow' && R() < 0.35 + f * 0.3) { o.vx = (R() < 0.5 ? -1 : 1) * (0.7 + f * 0.5); o.wander = true }
      return o;
    };
    if (rowN < 3 || free.length < 3) {
      // gentle start (and story rows that keep a lane clear): single things
      const t = rowN < 3 ? jumpT() : (R() < 0.5 ? jumpT() : R() < 0.5 ? 'banner' : blockT());
      place(t, sh[0], d); if (sh[1] != null) coinLine(sh[1], d - 6, 6);
      if (rowN >= 3) snack(sh[1] ?? sh[0], d + gap * 0.72 + 1);
      return gap + (rowN < 3 ? 6 : 0);
    }
    if (p < 0.24) {
      const r = R(); const t = r < 0.38 ? jumpT() : r < 0.6 ? 'banner' : blockT();
      const o = place(t, sh[0], d);
      if (o.kind === 'jump' && R() < 0.5) coinLine(sh[0], d - 8, 8, d); else coinLine(sh[1], d - 6, 7);
    } else if (p < 0.46) {
      place(blockT(), sh[0], d); place(R() < 0.5 ? blockT() : jumpT(), sh[1], d + (R() < 0.5 ? 0 : 4));
      coinLine(sh[2], d - 4, 7);
    } else if (p < 0.58) {
      for (const l of laneSet) addObs('barrier', l, d);
      coinLine(sh[0], d - 8, 8, d);
    } else if (p < 0.69) {
      addObs('banner', 1, d, { wide: true });
      coinLine(sh[0], d - 6, 6);
    } else if (p < 0.82) {
      addObs('bus', sh[0], d);
      place(R() < 0.5 ? jumpT() : 'banner', sh[1], d + 4 + R() * 4);
      coinLine(sh[2], d, 9);
      gap += 9;
    } else {
      const a = place('auto', sh[0], d + 10);
      if (R() < 0.5 + f * 0.3) { const b = place('auto', sh[1], d + 26); b.speed = a.speed }
      coinLine(sh[2], d - 4, 8);
    }
    if (R() < 0.12) addPow(sh[sh.length - 1], d + gap * 0.5);
    if (p < 0.82) snack(sh[1], d + gap * 0.72 + 1);
    return gap;
  }

  return {
    live, coins, pows, items, MODELS, get, put, addObs, addItem,
    setAvoid(lanes) { avoid = new Set(lanes || []) },
    setHunger(h) { hunger = h },
    setNight(k) { for (const m of BANNER_MATS) m.emissiveIntensity = 0.04 + k * 0.62 },
    reset(startD = 0) {
      while (live.length) put(live.pop().o);
      coins.length = 0; for (const p of pows) scene.remove(p.s); pows.length = 0;
      while (items.length) put(items.pop().o);
      nextD = startD + 40; rowN = 0; avoid = new Set();
    },
    // stop new rows past a distance (story finish line)
    stopAt(d) { noSpawnUntil = d },
    update(dist, dt, t, f) {
      while (nextD < dist + 190 && !(noSpawnUntil && nextD > noSpawnUntil - 25)) nextD += row(nextD, f);
      for (let i = live.length - 1; i >= 0; i--) {
        const ob = live[i];
        // moving things wake up when you get close, so they don't drive through other rows
        if (ob.speed && !ob.stopped && ob.d - dist < ob.wake) { ob.d -= ob.speed * dt; ob.o.position.z = ob.racer ? -(ob.d + ob.len) : -ob.d }
        if (ob.wander && !ob.stopped && ob.d - dist < 45) {
          ob.x += ob.vx * dt; if (Math.abs(ob.x) > 3.0) { ob.x = Math.sign(ob.x) * 3.0; ob.vx = -ob.vx }
          ob.o.position.x = ob.x; ob.o.rotation.y = ob.vx < 0 ? 0 : Math.PI; ob.o.position.z = -ob.d - (ob.vx < 0 ? 0 : 1.2);
          ob.lane = ob.x < -1.2 ? 0 : ob.x > 1.2 ? 2 : 1;
        }
        if (ob.type === 'cyclist' && !ob.stopped) ob.o.userData.pedal(t);
        if (ob.knock > 0 && ob.knock < 1) { ob.knock = Math.min(1, ob.knock + dt * 3); ob.o.rotation.x = -Math.PI / 2 * ob.knock * ob.knock }
        if (ob.smash > 0) { ob.smash -= dt; const s = Math.max(0.01, ob.smash / 0.3); ob.o.scale.set(s, s, s); if (ob.smash <= 0) ob.o.visible = false }
        if (ob.d + ob.len < dist - 10) { put(ob.o); live.splice(i, 1) }
      }
      // coins
      let n = 0;
      for (let i = coins.length - 1; i >= 0; i--) { if (coins[i].d < dist - 6 || !coins[i].alive && coins[i].fly <= 0) coins.splice(i, 1) }
      for (const c of coins) {
        if (n >= MAXC) break;
        let s = 1, y = c.y;
        if (!c.alive) { c.fly -= dt; s = Math.max(0.01, c.fly / 0.25); y += (0.25 - c.fly) * 6 }
        dummy.position.set(c.x, y + Math.sin(t * 3 + c.d) * 0.06, -c.d); dummy.rotation.set(0, t * 3.2 + c.d * 0.3, 0); dummy.scale.setScalar(s); dummy.updateMatrix();
        coinsM.setMatrixAt(n++, dummy.matrix);
      }
      coinsM.count = n; coinsM.instanceMatrix.needsUpdate = true;
      for (let i = pows.length - 1; i >= 0; i--) { const p = pows[i]; p.s.position.y = 1.25 + Math.sin(t * 2.5) * 0.15; if (!p.alive || p.d < dist - 6) { scene.remove(p.s); pows.splice(i, 1) } }
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i]; it.o.rotation.y = t * 1.8; it.o.position.y = 0.6 + Math.sin(t * 2.4 + it.d) * 0.12;
        if (!it.alive) { it.fly = (it.fly || 0.3) - dt; it.o.scale.setScalar(Math.max(0.01, it.fly / 0.3)); it.o.position.y += (0.3 - it.fly) * 4 }
        if ((!it.alive && it.fly <= 0) || it.d < dist - 8) { put(it.o); items.splice(i, 1) }
      }
      for (const ob of live) if (ob.type === 'barrier' && !ob.knock) ob.o.traverse(c => { if (c.userData.blink) c.visible = Math.floor(t * 2.5 + ob.d) % 2 === 0 });
    },
  };
}
