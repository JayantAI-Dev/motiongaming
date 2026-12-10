// Things on the road: hurdles to jump, banners to duck, carts, cows, wrong-side autos and the No. 11 bus
// to dodge; coins and power-ups to collect. Distances are "metres run" (world z = -distance).
import * as THREE from 'three';
import * as T from './tex.js';
import { LANES } from './world.js';

const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.75, metalness: 0 }, o));
const lam = (o) => new THREE.MeshLambertMaterial(o);

function group(...meshes) { const g = new THREE.Group(); meshes.forEach(m => g.add(m)); return g }
function m(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; o.receiveShadow = true; return o }

// ---------- models (each returns a Group whose origin is on the road at the obstacle's near edge centre)
function makeModels() {
  const stripeT = T.stripes(); stripeT.wrapS = THREE.RepeatWrapping; stripeT.repeat.set(2, 1);
  const stripe = lam({ map: stripeT }), metal = std({ color: '#7d848c', roughness: 0.5, metalness: 0.4 }), white = lam({ color: '#efefe9' });
  const bamboo = lam({ color: '#c9a66b' }), concrete = lam({ color: '#a9a49b' }), dark = lam({ color: '#222326' }), tyre = lam({ color: '#1a1a1a' });
  const wood = lam({ color: '#8a5a33' }), woodD = lam({ color: '#6a4325' });
  const BANN = Array.from({ length: 6 }, (_, i) => lam({ map: T.banner(i), side: THREE.DoubleSide }));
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

export function createObstacles(scene, Q) {
  const MODELS = makeModels();
  const pools = {}; const live = [];
  const get = (type, variant) => {
    const key = type + (variant != null ? ':' + variant : '');
    const p = pools[key] || (pools[key] = []);
    const o = p.pop() || (() => { const g = MODELS[type](variant, variant === 'wide'); g.userData.key = key; if (Q === 0) g.traverse(c => { c.castShadow = false }); return g })();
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
  const coinMat = new THREE.MeshPhongMaterial({ map: coinT, color: '#ffffff', specular: '#fff3b8', shininess: 80, emissive: '#5a3a00', emissiveIntensity: 0.35 });
  const coinsM = new THREE.InstancedMesh(coinGeo, coinMat, MAXC); coinsM.castShadow = Q > 0; coinsM.frustumCulled = false; scene.add(coinsM);
  const coins = []; // {x,y,d,alive,lane}
  const dummy = new THREE.Object3D();
  // power-ups: sprites
  const powMats = {}; for (const k of Object.keys(POWERS)) powMats[k] = new THREE.SpriteMaterial({ map: iconTex(k), depthWrite: false });
  const pows = [];

  let nextD = 0, rowN = 0;
  const R = Math.random;
  const laneSet = [0, 1, 2];
  function addObs(type, lane, d, extra = {}) {
    const variant = type === 'banner' ? (extra.wide ? 'wide' : Math.floor(R() * 6)) : undefined;
    const o = get(type, type === 'banner' ? (extra.wide ? 'wide' : variant) : undefined);
    const x = extra.wide ? 0 : LANES[lane];
    o.position.set(x, 0, -d); o.rotation.set(0, 0, 0);
    const spec = {
      barrier: { len: 0.45, top: 1.05, kind: 'jump' }, pipe: { len: 1.0, top: 0.92, kind: 'jump' },
      banner: { len: 0.35, bottom: 1.3, kind: 'duck' }, cart: { len: 2.3, kind: 'block' }, cow: { len: 1.4, kind: 'block' },
      auto: { len: 2.6, kind: 'block' }, bus: { len: 11, kind: 'block' },
    }[type];
    const ob = Object.assign({ type, lane, d, o, x, speed: 0, wide: !!extra.wide, hit: false, passed: false }, spec, extra);
    if (type === 'cow' && R() < 0.5) { o.rotation.y = Math.PI; o.position.z = -d - 1.2 }
    live.push(ob); return ob;
  }
  function coinLine(lane, d0, n, arcAt = null) {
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

  // one row of the course at distance d, with difficulty f (0..1). Returns the gap to the next row.
  function row(d, f) {
    rowN++;
    const shuffled = laneSet.slice().sort(() => R() - 0.5);
    const p = R();
    const jumpT = () => R() < 0.55 ? 'barrier' : 'pipe';
    const blockT = () => { const r = R(); return r < 0.35 ? 'cart' : r < 0.65 ? 'cow' : 'auto' };
    let gap = 16 + R() * 10 - f * 5;
    if (rowN < 3) { // gentle start: single hurdles
      addObs(jumpT(), shuffled[0], d); coinLine(shuffled[1], d - 6, 6); return gap + 6;
    }
    if (p < 0.26) {
      // one thing in one lane, coins in another
      const r = R(); const t = r < 0.4 ? jumpT() : r < 0.65 ? 'banner' : blockT();
      const o = addObs(t, shuffled[0], d);
      if (t === 'auto') { o.speed = 3 + f * 3; o.d += 18 }
      if (o.kind === 'jump' && R() < 0.5) coinLine(shuffled[0], d - 8, 8, d); else coinLine(shuffled[1], d - 6, 7);
    } else if (p < 0.5) {
      // two lanes blocked, one free
      addObs(blockT(), shuffled[0], d); addObs(R() < 0.5 ? blockT() : jumpT(), shuffled[1], d + (R() < 0.5 ? 0 : 4));
      coinLine(shuffled[2], d - 4, 7);
    } else if (p < 0.62) {
      // hurdles across the whole road: jump!
      for (const l of laneSet) addObs('barrier', l, d);
      coinLine(shuffled[0], d - 8, 8, d);
    } else if (p < 0.74) {
      // one wide banner across the road: duck!
      addObs('banner', 1, d, { wide: true });
      coinLine(shuffled[0], d - 6, 6);
    } else if (p < 0.86) {
      // the No. 11 bus parked in a lane, something else beside it
      addObs('bus', shuffled[0], d);
      addObs(R() < 0.5 ? jumpT() : 'banner', shuffled[1], d + 4 + R() * 4);
      coinLine(shuffled[2], d, 9);
      gap += 9;
    } else {
      // wrong-side autos coming at you
      const a = addObs('auto', shuffled[0], d + 22); a.speed = 4 + f * 4;
      if (R() < 0.5 + f * 0.3) { const b = addObs('auto', shuffled[1], d + 40); b.speed = 4 + f * 4 }
      coinLine(shuffled[2], d - 4, 8);
    }
    if (R() < 0.12) addPow(shuffled[2], d + gap * 0.5);
    return gap;
  }

  let blinkT = 0;
  return {
    live, coins, pows,
    reset() {
      while (live.length) put(live.pop().o);
      coins.length = 0; for (const p of pows) scene.remove(p.s); pows.length = 0;
      nextD = 40; rowN = 0;
    },
    update(dist, dt, t, f) {
      while (nextD < dist + 190) nextD += row(nextD, f);
      for (let i = live.length - 1; i >= 0; i--) {
        const ob = live[i];
        if (ob.speed) { ob.d -= ob.speed * dt; ob.o.position.z = -ob.d }
        if (ob.d + ob.len < dist - 8) { put(ob.o); live.splice(i, 1) }
      }
      blinkT += dt;
      // coins
      let n = 0;
      for (let i = coins.length - 1; i >= 0; i--) { if (coins[i].d < dist - 6 || !coins[i].alive && coins[i].fly <= 0) coins.splice(i, 1) }
      for (const c of coins) {
        if (n >= MAXC) break;
        let s = 1, y = c.y, x = c.x, z = -c.d;
        if (!c.alive) { c.fly -= dt; s = Math.max(0.01, c.fly / 0.25); y += (0.25 - c.fly) * 6 }
        dummy.position.set(x, y + Math.sin(t * 3 + c.d) * 0.06, z); dummy.rotation.set(0, t * 3.2 + c.d * 0.3, 0); dummy.scale.setScalar(s); dummy.updateMatrix();
        coinsM.setMatrixAt(n++, dummy.matrix);
      }
      coinsM.count = n; coinsM.instanceMatrix.needsUpdate = true;
      for (let i = pows.length - 1; i >= 0; i--) { const p = pows[i]; p.s.position.y = 1.25 + Math.sin(t * 2.5) * 0.15; if (!p.alive || p.d < dist - 6) { scene.remove(p.s); pows.splice(i, 1) } }
      for (const ob of live) if (ob.type === 'barrier') ob.o.traverse(c => { if (c.userData.blink) c.visible = Math.floor(t * 2.5 + ob.d) % 2 === 0 });
    },
  };
}
