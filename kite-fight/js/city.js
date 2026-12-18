// The old city seen from Mihir's terrace: hundreds of flat roofs with parapets, water tanks, stair
// rooms and washing lines, painted pol houses with shuttered windows, neem trees, domes, minarets and
// a temple spire on the skyline, people flying kites on the roofs, a festival sky full of far kites,
// pigeons, and for each place its own touches (the Sabarmati at sunset, lanterns and fireworks at night).
import * as THREE from 'three';
import { canvasTex, softDot, rng, SKIES, Q } from './scene.js?v=1';

export const GROUND = -16;
const TINTS = ['#f4e3c3', '#eab9a2', '#cfe3d6', '#f2d27a', '#bcd3e8', '#ece6da', '#ddaa80', '#d3c5df', '#f6c9a8', '#a9d6cf', '#f0dfb0', '#e7a7a1'];
const SHUT = ['#1f7a74', '#2f5d9b', '#3b8a4e', '#8a3b2f', '#6b4a2f', '#2a7fa8'];

// facade: 3 bays x 4 floors per tile, 9 m x 12.8 m
function facadeTextures() {
  const W = 512, H = 512, r = rng(7);
  const wins = [];
  const col = canvasTex(W, H, (g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    // plaster blotches and rain streaks
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${120 + r() * 60},${100 + r() * 50},${80 + r() * 40},${r() * 0.07})`; const s = 10 + r() * 60; g.fillRect(r() * W, r() * H, s, s * (0.5 + r())) }
    for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * H, l = 30 + r() * 120; const gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, 'rgba(60,50,40,.12)'); gr.addColorStop(1, 'rgba(60,50,40,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + r() * 5, l) }
    const bw = W / 3, fh = H / 4;
    for (let f = 0; f < 4; f++) {
      // floor band / chajja (sunshade ledge)
      g.fillStyle = 'rgba(70,55,40,.22)'; g.fillRect(0, f * fh + 6, W, 7);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, f * fh + 2, W, 4);
      for (let b = 0; b < 3; b++) {
        const kind = r(), x0 = b * bw, y0 = f * fh;
        const sh = SHUT[Math.floor(r() * SHUT.length)];
        if (kind < 0.18) continue; // blank wall
        const ww = bw * (0.34 + r() * 0.16), wh = fh * 0.5, wx = x0 + (bw - ww) / 2, wy = y0 + fh * 0.3;
        // arch top for some
        g.fillStyle = 'rgba(40,30,25,.35)'; g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
        g.fillStyle = '#1a1714'; g.fillRect(wx, wy, ww, wh);
        wins.push([wx, wy, ww, wh]);
        if (kind < 0.6) { // open wooden shutters
          g.fillStyle = sh; g.fillRect(wx - ww * 0.42, wy, ww * 0.4, wh); g.fillRect(wx + ww * 1.02, wy, ww * 0.4, wh);
          g.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 1; k < 5; k++) { g.fillRect(wx - ww * 0.42, wy + wh * k / 5, ww * 0.4, 2); g.fillRect(wx + ww * 1.02, wy + wh * k / 5, ww * 0.4, 2) }
        } else { // window grill
          g.strokeStyle = 'rgba(200,200,200,.5)'; g.lineWidth = 2; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(wx + ww * k / 4, wy); g.lineTo(wx + ww * k / 4, wy + wh); g.stroke() }
        }
        if (kind > 0.78) { // carved wooden balcony (jharokha)
          g.fillStyle = '#6b4226'; g.fillRect(wx - 14, wy + wh - 4, ww + 28, 26);
          g.fillStyle = '#8b5a33'; for (let k = 0; k < 9; k++) g.fillRect(wx - 12 + k * (ww + 24) / 9, wy + wh, 5, 20);
          g.fillStyle = '#4a2d1a'; g.fillRect(wx - 16, wy - 18, ww + 32, 12);
        }
        // sunshade
        g.fillStyle = 'rgba(50,40,32,.4)'; g.fillRect(wx - 10, wy - 12, ww + 20, 6);
      }
      // a door on the ground floor tiles
      if (f === 3) { g.fillStyle = '#5a3a22'; g.fillRect(bw * 1.3, fh * 3.3, bw * 0.4, fh * 0.7) }
    }
  }, { repeat: [1, 1] });
  // lit windows at night
  const lit = canvasTex(W, H, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    for (const [x, y, w, h] of wins) {
      if (r() < 0.45) { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, r() < 0.3 ? '#ffd9a0' : '#ffb35c'); gr.addColorStop(1, '#ff8a2a'); g.fillStyle = gr; g.fillRect(x + 2, y + 2, w - 4, h - 4) }
    }
  }, { repeat: [1, 1] });
  return { col, lit };
}
function roofTexture() {
  const r = rng(11);
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d8d2c8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${90 + r() * 60},${80 + r() * 60},${70 + r() * 50},${r() * 0.12})`; const s = 4 + r() * 30; g.beginPath(); g.arc(r() * w, r() * h, s, 0, 7); g.fill() }
    g.strokeStyle = 'rgba(80,70,60,.18)'; g.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.stroke() }
  }, { repeat: [1, 1] });
}

// a growing bag of triangles with position, normal, uv, colour
function Builder() {
  const P = [], N = [], U = [], C = [];
  const col = new THREE.Color();
  return {
    P, N, U, C,
    // quad from 4 corners (counter-clockwise seen from outside), uv per corner, colour per corner
    quad(a, b, c, d, n, uv, ca, cb = ca) {
      for (const [p, t, cc] of [[a, uv[0], ca], [b, uv[1], ca], [c, uv[2], cb], [a, uv[0], ca], [c, uv[2], cb], [d, uv[3], cb]]) {
        P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); U.push(t[0], t[1]); C.push(cc.r, cc.g, cc.b);
      }
    },
    // walls of a box from y0 to y1; uv in metres scaled by su, sv with offsets
    walls(x0, x1, z0, z1, y0, y1, cBot, cTop, su, sv, ou, ov) {
      const fw = [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], x1 - x0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], z1 - z0],
        [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], x1 - x0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], z1 - z0]];
      let u0 = ou;
      for (const [a, b, c, d, n, L] of fw) {
        const uv = [[u0, ov], [u0 + L * su, ov], [u0 + L * su, ov + (y1 - y0) * sv], [u0, ov + (y1 - y0) * sv]];
        // quad() takes colours per edge: bottom pair then top pair
        for (const [p, t, cc] of [[a, uv[0], cBot], [b, uv[1], cBot], [c, uv[2], cTop], [a, uv[0], cBot], [c, uv[2], cTop], [d, uv[3], cTop]]) {
          P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); U.push(t[0], t[1]); C.push(cc.r, cc.g, cc.b);
        }
        u0 += L * su;
      }
    },
    top(x0, x1, z0, z1, y, c, s = 1 / 8) {
      this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [[x0 * s, z1 * s], [x1 * s, z1 * s], [x1 * s, z0 * s], [x0 * s, z0 * s]], c);
    },
    geo() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      g.computeBoundingSphere(); return g;
    },
  };
}

export function buildCity(scene, placeKey, seed = 3) {
  const root = new THREE.Group(); scene.add(root);
  const S = SKIES[placeKey];
  const r = rng(seed * 101 + placeKey.length * 7);
  const tex = facadeTextures(), roofT = roofTexture();
  const wallMat = new THREE.MeshStandardMaterial({ map: tex.col, vertexColors: true, roughness: 0.92, emissiveMap: tex.lit, emissive: '#ffffff', emissiveIntensity: S.windows * 1.6 });
  const roofMat = new THREE.MeshStandardMaterial({ map: roofT, vertexColors: true, roughness: 0.95 });
  const W = Builder(), R = Builder();
  const river = placeKey === 'dusk' ? [-88, -150] : null;
  const roofs = []; // flat roof spots for props and people: [x, y, z, w, d]
  const cA = new THREE.Color(), cB = new THREE.Color(), cR = new THREE.Color();

  function house(x0, x1, z0, z1, top, opts = {}) {
    const tint = new THREE.Color(TINTS[Math.floor(r() * TINTS.length)]);
    if (opts.dark) tint.multiplyScalar(0.8);
    cA.copy(tint).multiplyScalar(0.5); cB.copy(tint);
    const ou = Math.floor(r() * 3) / 3, ov = Math.floor(r() * 4) / 4;
    W.walls(x0, x1, z0, z1, GROUND, top, cA, cB, 1 / 9, 1 / 12.8, ou, ov);
    cR.set(r() < 0.25 ? '#d9a68a' : '#e2dcd2').multiplyScalar(0.85 + r() * 0.2);
    R.top(x0, x1, z0, z1, top, cR);
    // parapet on nearer roofs
    if (opts.parapet) {
      const t = 0.22, h = 0.85 + r() * 0.4, y1 = top + h;
      cA.copy(tint).multiplyScalar(0.85);
      for (const [a0, a1, b0, b1] of [[x0, x1, z1 - t, z1], [x0, x1, z0, z0 + t], [x0, x0 + t, z0, z1], [x1 - t, x1, z0, z1]]) {
        W.walls(a0, a1, b0, b1, top, y1, cA, tint, 1 / 9, 0.0001, 0.1, 0.997);
        R.top(a0, a1, b0, b1, y1, cB.copy(tint).multiplyScalar(0.95));
      }
    }
    // stair room (mumty)
    if (opts.props && r() < 0.35) {
      const sw = 2.4, sd = 2.6, sx = x0 + 0.6 + r() * Math.max(0, x1 - x0 - sw - 1.2), sz = z0 + 0.6 + r() * Math.max(0, z1 - z0 - sd - 1.2);
      W.walls(sx, sx + sw, sz, sz + sd, top, top + 2.5, cA.copy(tint).multiplyScalar(0.8), tint, 1 / 9, 1 / 12.8, 0.33, 0.25);
      R.top(sx, sx + sw, sz, sz + sd, top + 2.5, cR);
    }
    roofs.push([x0, top, z0, x1 - x0, z1 - z0]);
  }

  // Mihir's own terrace (the camera stands here) and the houses right around it
  house(-6, 6, -5, 9, 0, { parapet: true });
  // the city: rows of houses, closer ones a bit lower so the sky stays open
  for (let z = -7; z > -330;) {
    const d = 7 + r() * 5; const z1 = z, z0 = z - d;
    z = z0 - (r() < 0.25 ? 2 + r() * 2 : 0.4);
    if (river && z1 < river[0] + 2 && z0 > river[1] - 2) continue;
    const span = 34 + Math.abs(z1) * 1.35;
    for (let x = -span; x < span;) {
      const w = 6 + r() * 6; const x0 = x, x1 = x + w; x = x1 + (r() < 0.2 ? 2 + r() * 2 : 0.3);
      if (z1 > -8 && x1 > -8 && x0 < 8) continue;
      if (r() < 0.06) continue; // a courtyard or a tree gap
      const near = -z0 < 140, mid = -z0 < 220;
      const fl = 3 + Math.floor(r() * (near ? 4 : 5));
      let top = GROUND + fl * 3.2 + (r() - 0.5) * 0.8;
      // keep the near middle low so you can see far roofs under your kite
      if (-z1 < 45 && Math.abs(x0 + w / 2) < 30) top = Math.min(top, -2 - r() * 3);
      if (Math.abs(top) < 0.3) top -= 0.6;
      house(x0, x1, z0, z1, top, { parapet: near, props: mid });
    }
  }
  const walls = new THREE.Mesh(W.geo(), wallMat); walls.castShadow = true; walls.receiveShadow = true; root.add(walls);
  const roofM = new THREE.Mesh(R.geo(), roofMat); roofM.receiveShadow = true; roofM.castShadow = true; root.add(roofM);

  // the ground between houses (lanes), dim
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 900), new THREE.MeshStandardMaterial({ color: '#6a5e52', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, GROUND, -300); root.add(ground);

  // ---- props on roofs: water tanks, people, washing lines ----
  const near = roofs.filter(o => o[2] > -170 && !(Math.abs(o[0] + o[3] / 2) < 7 && o[2] > -6));
  // black plastic water tanks
  const tankG = new THREE.CylinderGeometry(0.7, 0.75, 1.5, 14); tankG.translate(0, 0.75, 0);
  const tankM = new THREE.MeshStandardMaterial({ color: '#1c1c20', roughness: 0.45, metalness: 0.1 });
  const tanks = near.filter(() => r() < 0.5);
  const tankI = new THREE.InstancedMesh(tankG, tankM, tanks.length + 1); tankI.castShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), p3 = new THREE.Vector3();
  tanks.forEach((o, i) => { p3.set(o[0] + 1 + r() * (o[3] - 2), o[1], o[2] + 1 + r() * (o[4] - 2)); sc.setScalar(0.8 + r() * 0.5); m4.compose(p3, q, sc); tankI.setMatrixAt(i, m4) });
  // Mihir's own tank
  m4.compose(p3.set(-4.5, 0, 6), q, sc.setScalar(1)); tankI.setMatrixAt(tanks.length, m4);
  root.add(tankI);

  // people on roofs, many with an arm up holding a kite string
  const bodyG = new THREE.CapsuleGeometry(0.28, 0.9, 3, 8); bodyG.translate(0, 0.75, 0);
  const headG = new THREE.SphereGeometry(0.2, 10, 8); headG.translate(0, 1.62, 0);
  const people = near.filter(o => o[2] > -150 && r() < 0.55).map(o => [o[0] + 0.8 + r() * (o[3] - 1.6), o[1], o[2] + 0.8 + r() * (o[4] - 1.6)]);
  const bodyI = new THREE.InstancedMesh(bodyG, new THREE.MeshStandardMaterial({ roughness: 0.8 }), people.length);
  const headI = new THREE.InstancedMesh(headG, new THREE.MeshStandardMaterial({ color: '#8a5a3c', roughness: 0.7 }), people.length);
  const CL = ['#e11d48', '#f59e0b', '#16a34a', '#2563eb', '#f5f5f4', '#9333ea', '#0891b2', '#facc15', '#db2777', '#ea580c'];
  people.forEach((pp, i) => { m4.compose(p3.set(...pp), q, sc.setScalar(1)); bodyI.setMatrixAt(i, m4); headI.setMatrixAt(i, m4); bodyI.setColorAt(i, new THREE.Color(CL[i % CL.length])) });
  bodyI.castShadow = true; root.add(bodyI, headI);

  // washing lines with saris and clothes
  const clothG = new THREE.PlaneGeometry(1, 1, 4, 1); clothG.translate(0, -0.5, 0);
  const lines = near.filter(o => o[2] > -110 && r() < 0.28);
  const clothI = new THREE.InstancedMesh(clothG, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), lines.length * 4 + 4);
  let ci = 0;
  const addLine = (x0, y, z, len, rot) => {
    for (let k = 0; k < 4; k++) {
      const w = 0.6 + r() * 0.9;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
      m4.compose(p3.set(x0 + Math.cos(rot) * (k + 0.5) * len / 4, y, z - Math.sin(rot) * (k + 0.5) * len / 4), q, sc.set(w, 0.9 + r() * 1.3, 1));
      clothI.setMatrixAt(ci, m4); clothI.setColorAt(ci, new THREE.Color(CL[Math.floor(r() * CL.length)])); ci++;
    }
  };
  lines.forEach(o => addLine(o[0] + 0.5, o[1] + 2.1, o[2] + o[4] / 2, Math.min(o[3] - 1, 6), r() < 0.5 ? 0 : 0.3));
  addLine(1.5, 2.1, 7.5, 4, 0); // Mihir's own, behind him
  clothI.count = ci; q.identity(); root.add(clothI);

  // neem trees poking out between houses
  const leafG = new THREE.IcosahedronGeometry(1, 1);
  const trees = [];
  for (let i = 0; i < 90; i++) { const z = -45 - r() * 220, span = 30 + Math.abs(z) * 1.2; trees.push([(r() - 0.5) * 2 * span, GROUND + 9 + r() * 6, z]) }
  if (river) for (let i = 0; i < 30; i++) trees.push([(r() - 0.5) * 300, GROUND + 6 + r() * 4, river[0] + 3 + r() * 4]);
  const leafI = new THREE.InstancedMesh(leafG, new THREE.MeshStandardMaterial({ color: '#4f7a3a', roughness: 0.9, flatShading: true }), trees.length * 4);
  let li = 0;
  for (const [x, y, z] of trees) for (let k = 0; k < 4; k++) {
    m4.compose(p3.set(x + (r() - 0.5) * 3.5, y + r() * 2.5, z + (r() - 0.5) * 3.5), q, sc.setScalar(1.6 + r() * 1.4)); leafI.setMatrixAt(li, m4);
    leafI.setColorAt(li++, new THREE.Color().setHSL(0.24 + r() * 0.06, 0.4, 0.26 + r() * 0.12));
  }
  leafI.castShadow = true; leafI.receiveShadow = true; root.add(leafI);

  // ---- skyline landmarks ----
  const stone = new THREE.MeshStandardMaterial({ color: '#e7d6b8', roughness: 0.85 });
  const domeM = new THREE.MeshStandardMaterial({ color: '#f1ead9', roughness: 0.5 });
  function mosque(x, z, s = 1) {
    const g = new THREE.Group(); g.position.set(x, GROUND, z); g.scale.setScalar(s);
    const hall = new THREE.Mesh(new THREE.BoxGeometry(34, 16, 18), stone); hall.position.y = 8; g.add(hall);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 4, 24), stone); drum.position.y = 18; g.add(drum);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(7.4, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeM); dome.position.y = 20; dome.scale.y = 1.15; g.add(dome);
    for (const dx of [-11, 11]) { const d2 = dome.clone(); d2.scale.setScalar(0.5); d2.scale.y = 0.6; d2.position.set(dx, 16, 0); g.add(d2) }
    for (const dx of [-15, 15]) {
      const mi = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 34, 12), stone); mi.position.set(dx, 17, 7); g.add(mi);
      for (const y of [14, 24, 32]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.5, 0.8, 12), stone); b.position.set(dx, y, 7); g.add(b) }
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 8), domeM); cap.position.set(dx, 35, 7); g.add(cap);
    }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } });
    root.add(g);
  }
  function temple(x, z, s = 1) {
    const g = new THREE.Group(); g.position.set(x, GROUND, z); g.scale.setScalar(s);
    const base = new THREE.Mesh(new THREE.BoxGeometry(16, 12, 16), stone); base.position.y = 6; g.add(base);
    const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector2(7.2 * Math.pow(1 - t, 0.75) * (1 + 0.06 * Math.sin(t * 40)), 12 + t * 26)) }
    const sh = new THREE.Mesh(new THREE.LatheGeometry(pts, 8), new THREE.MeshStandardMaterial({ color: '#efc9a0', roughness: 0.8, flatShading: true })); g.add(sh);
    const kalash = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), new THREE.MeshStandardMaterial({ color: '#d4a017', metalness: 0.8, roughness: 0.3 })); kalash.position.y = 39; g.add(kalash);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 6, 4), stone); pole.position.set(0, 42, 0); g.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), new THREE.MeshStandardMaterial({ color: '#ff7a1a', emissive: '#ff7a1a', emissiveIntensity: 0.25, side: THREE.DoubleSide }));
    flag.position.set(2, 43.6, 0); g.add(flag); g.userData.flag = flag;
    g.traverse(o => { if (o.isMesh) o.castShadow = true });
    root.add(g); return g;
  }
  mosque(-95, -230, placeKey === 'noon' ? 1.25 : 1);
  if (placeKey === 'noon') mosque(150, -300, 0.9);
  const tmpl = temple(115, -205, 1);
  if (placeKey !== 'noon') temple(-210, -330, 0.9);

  // ---- the Sabarmati at sunset: water with the sun glinting, and an arched bridge ----
  let water = null;
  if (river) {
    const U = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(...S.sunDir).normalize() }, uSunC: { value: new THREE.Color(S.sun) }, uDeep: { value: new THREE.Color('#5a3b5e') }, uSky: { value: new THREE.Color(S.hor) }, fogColor: { value: new THREE.Color(S.fog) }, fogDensity: { value: S.fogD } };
    water = new THREE.Mesh(new THREE.PlaneGeometry(1400, river[0] - river[1] + 6, 1, 1), new THREE.ShaderMaterial({
      uniforms: U, fog: true,
      vertexShader: '#include <fog_pars_vertex>\nvarying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; \n#include <fog_vertex>\n}',
      fragmentShader: `#include <fog_pars_fragment>
uniform float uTime; uniform vec3 uSun, uSunC, uDeep, uSky; varying vec3 vW;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 p = vW.xz * 0.35;
  float a = n(p + vec2(uTime*0.4, uTime*0.2)) + 0.5*n(p*2.3 - vec2(uTime*0.6, 0.0));
  float b = n(p + vec2(0.3, 0.0) + vec2(uTime*0.4, uTime*0.2)) + 0.5*n(p*2.3 + vec2(0.69,0.0) - vec2(uTime*0.6, 0.0));
  float c = n(p + vec2(0.0, 0.3) + vec2(uTime*0.4, uTime*0.2)) + 0.5*n(p*2.3 + vec2(0.0,0.69) - vec2(uTime*0.6, 0.0));
  vec3 nrm = normalize(vec3((a-b)*0.6, 1.0, (a-c)*0.6));
  vec3 v = normalize(vW - cameraPosition);
  vec3 r = reflect(v, nrm);
  float fres = pow(1.0 - max(dot(-v, nrm), 0.0), 3.0);
  vec3 col = mix(uDeep, uSky, 0.35 + fres * 0.6);
  float s = max(dot(r, normalize(uSun)), 0.0);
  col += uSunC * (pow(s, 300.0) * 6.0 + pow(s, 40.0) * 0.6);
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`,
    }));
    water.rotation.x = -Math.PI / 2; water.position.set(0, GROUND + 1.5, (river[0] + river[1]) / 2); root.add(water);
    // arched bridge
    const bridge = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5, 1.2, river[0] - river[1] + 10), stone); deck.position.y = GROUND + 10; bridge.add(deck);
    for (let i = 0; i < 5; i++) {
      const z = river[1] + 6 + i * (river[0] - river[1] - 12) / 4;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(4, 9, 3), stone); pier.position.set(0, GROUND + 5, z); bridge.add(pier);
    }
    bridge.position.x = 70; bridge.rotation.y = 0.15; bridge.traverse(o => { if (o.isMesh) o.castShadow = true }); root.add(bridge);
  }

  // ---- the festival sky: far kites on long strings, pigeons ----
  const farN = Q === 0 ? 50 : 110;
  const farG = new THREE.BufferGeometry();
  farG.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0, -0.9, 0.12, -0.15, 0, -1, 0, 0.9, 0.12, -0.15], 3));
  farG.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 1, 0, 0.5, 0.5, 0, 1, 0.5], 2));
  farG.setIndex([0, 1, 2, 0, 2, 3]); farG.computeVertexNormals();
  const farTex = canvasTex(64, 64, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(32, 0, 32, 64); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(32, 30, 9, 0, 7); g.fill() });
  const farMat = new THREE.MeshStandardMaterial({ map: farTex, side: THREE.DoubleSide, roughness: 0.8, emissive: '#000000' });
  farMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance = diffuseColor.rgb * ' + (placeKey === 'night' ? '0.35' : '0.45') + ';') };
  const farI = new THREE.InstancedMesh(farG, farMat, farN);
  const KC = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899', '#ffffff', '#f43f5e', '#84cc16', '#14b8a6'];
  const far = [];
  for (let i = 0; i < farN; i++) {
    const z = -70 - r() * 260, span = 20 + Math.abs(z) * 1.1;
    const k = { x: (r() - 0.5) * 2 * span, y: 18 + r() * (40 + Math.abs(z) * 0.25), z, ph: r() * 10, s: 1.1 + r() * 0.9, sp: 0.4 + r() * 0.8 };
    k.ax = k.x + (r() - 0.5) * 50; k.az = z + 25 + r() * 40; k.ay = GROUND + 12 + r() * 6;
    far.push(k); farI.setColorAt(i, new THREE.Color(KC[i % KC.length]));
  }
  root.add(farI);
  const farStrPos = new Float32Array(farN * 6);
  const farStrG = new THREE.BufferGeometry(); farStrG.setAttribute('position', new THREE.BufferAttribute(farStrPos, 3));
  const farStr = new THREE.LineSegments(farStrG, new THREE.LineBasicMaterial({ color: placeKey === 'night' ? '#8a90b8' : '#ffffff', transparent: true, opacity: placeKey === 'night' ? 0.08 : 0.11 }));
  farStr.frustumCulled = false; root.add(farStr);

  // pigeons circling in small flocks
  const wingG = new THREE.BufferGeometry();
  wingG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, 0, 0, -0.25, 1, 0, 0], 3)); wingG.computeVertexNormals();
  const birdM = new THREE.MeshStandardMaterial({ color: placeKey === 'night' ? '#1a1d2a' : '#6c6e78', side: THREE.DoubleSide, roughness: 0.9 });
  const birds = [];
  for (let f = 0; f < 2; f++) {
    const c = { x: (r() - 0.5) * 160, y: 26 + r() * 25, z: -90 - r() * 80, R: 18 + r() * 20, sp: 0.25 + r() * 0.15 };
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Group(); const L = new THREE.Mesh(wingG, birdM), Rw = new THREE.Mesh(wingG, birdM); Rw.scale.x = -1;
      const bd = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), birdM); bd.scale.z = 2.2; b.add(L, Rw, bd); b.scale.setScalar(0.9);
      b.userData = { c, off: i * 0.18 + r() * 0.1, dy: (r() - 0.5) * 3, dr: (r() - 0.5) * 4, L, Rw, ph: r() * 6 };
      root.add(b); birds.push(b);
    }
  }

  // ---- night: string lights on parapets, sky lanterns, fireworks ----
  let lights = null, skyL = null, fw = null;
  if (placeKey === 'night' || placeKey === 'dusk') {
    const pts = [], cols = [];
    const LC = [[1, 0.75, 0.3], [1, 0.4, 0.5], [0.5, 1, 0.8], [1, 0.9, 0.5], [0.6, 0.7, 1]];
    for (const o of roofs) {
      if (o[2] < -140 || r() > (placeKey === 'night' ? 0.32 : 0.12)) continue;
      const c = LC[Math.floor(r() * LC.length)];
      const n = Math.floor(o[3] / 0.6);
      for (let i = 0; i < n; i++) { pts.push(o[0] + i * 0.6, o[1] + 1.1 + Math.sin(i / n * Math.PI) * -0.3, o[2] + o[4]); cols.push(...c) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    lights = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.7, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    root.add(lights);
  }
  if (placeKey === 'night') {
    const n = 40, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (r() - 0.5) * 300; pos[i * 3 + 1] = GROUND + r() * 120; pos[i * 3 + 2] = -60 - r() * 240 }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    skyL = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.4, map: softDot(), color: '#ffb05a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    root.add(skyL);
    // fireworks: bursts of sparks
    const FN = 6, PN = 70, fpos = new Float32Array(FN * PN * 3), fcol = new Float32Array(FN * PN * 3);
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fpos, 3)); fg.setAttribute('color', new THREE.BufferAttribute(fcol, 3));
    fw = { pts: new THREE.Points(fg, new THREE.PointsMaterial({ size: 1.3, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), bursts: [], FN, PN, fpos, fcol, next: 0.5 };
    for (let i = 0; i < FN; i++) fw.bursts.push({ t: 99, c: new THREE.Vector3(), col: new THREE.Color(), dirs: Array.from({ length: PN }, () => new THREE.Vector3().randomDirection()) });
    fw.pts.frustumCulled = false; root.add(fw.pts);
  }

  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), eul = new THREE.Euler();
  return {
    root, water, roofs,
    // roof height under a point (the tallest roof there), or a typical roof if none
    roofTop(x, z) { let best = null; for (const o of roofs) if (x >= o[0] && x <= o[0] + o[3] && z >= o[2] && z <= o[2] + o[4]) best = best == null ? o[1] : Math.max(best, o[1]); return best == null ? -3 : best },
    update(t, dt, wind) {
      // far kites drift
      for (let i = 0; i < far.length; i++) {
        const k = far[i], x = k.x + Math.sin(t * 0.21 * k.sp + k.ph) * 6 + wind * 4, y = k.y + Math.sin(t * 0.33 * k.sp + k.ph * 2) * 3;
        eul.set(0, 0, Math.sin(t * 0.7 * k.sp + k.ph) * 0.4); tmpQ.setFromEuler(eul);
        tmpM.compose(tmpP.set(x, y, k.z), tmpQ, tmpS.setScalar(k.s)); farI.setMatrixAt(i, tmpM);
        farStrPos.set([x, y - k.s, k.z, k.ax, k.ay, k.az], i * 6);
      }
      farI.instanceMatrix.needsUpdate = true; farStrG.attributes.position.needsUpdate = true;
      for (const b of birds) {
        const u = b.userData, c = u.c, a = t * c.sp + u.off;
        b.position.set(c.x + Math.cos(a) * (c.R + u.dr), c.y + u.dy + Math.sin(t * 0.5 + u.ph) * 1.5, c.z + Math.sin(a) * (c.R + u.dr));
        b.rotation.y = -a; const f = Math.sin(t * 14 + u.ph) * 0.7; u.L.rotation.z = f; u.Rw.rotation.z = -f;
      }
      if (tmpl.userData.flag) tmpl.userData.flag.rotation.y = Math.sin(t * 3) * 0.25;
      if (water) water.material.uniforms.uTime.value = t;
      if (skyL) { const p = skyL.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * 1.2; if (y > 110) y = GROUND; p.setY(i, y); p.setX(i, p.getX(i) + wind * dt * 0.8) } p.needsUpdate = true }
      if (fw) {
        fw.next -= dt;
        if (fw.next < 0) { const b = fw.bursts.find(b => b.t > 2.2); if (b) { b.t = 0; b.c.set((Math.random() - 0.5) * 260, 30 + Math.random() * 50, -120 - Math.random() * 160); b.col.setHSL(Math.random(), 0.9, 0.62) } fw.next = 0.6 + Math.random() * 1.6 }
        for (let i = 0; i < fw.FN; i++) {
          const b = fw.bursts[i]; b.t += dt; const k = Math.min(b.t, 2.2), rr = 14 * (1 - Math.exp(-k * 2.4)), fade = Math.max(0, 1 - k / 2.2);
          for (let j = 0; j < fw.PN; j++) {
            const d = b.dirs[j], o = (i * fw.PN + j) * 3;
            fw.fpos[o] = b.c.x + d.x * rr; fw.fpos[o + 1] = b.c.y + d.y * rr - k * k * 2; fw.fpos[o + 2] = b.c.z + d.z * rr;
            fw.fcol[o] = b.col.r * fade; fw.fcol[o + 1] = b.col.g * fade; fw.fcol[o + 2] = b.col.b * fade;
          }
        }
        fw.pts.geometry.attributes.position.needsUpdate = true; fw.pts.geometry.attributes.color.needsUpdate = true;
      }
    },
    dispose() {
      scene.remove(root);
      root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.map && m.map.dispose && m.map !== softDot() && m.map.dispose(); m.dispose() }) } });
    },
  };
}
