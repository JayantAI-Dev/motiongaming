// The four places: Colony Gully, Terrace, Maidan and Sea-face Beach. Buildings, props and lights are
// made in code (canvas textures, simple meshes); one place is built per match.
import * as THREE from 'three';

export let scene = null, sun = null, ground = null, PLACE = 'gully', night = false;
let R = Math.random;
const v = (x, y, z) => new THREE.Vector3(x, y, z);
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

function tex(w, h, draw, rep, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]) }
  t.anisotropy = 8; return t;
}
const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: .85 }, o));
export { rng, tex, std };

// ---------- bat & ball ----------
const bladeTex = tex(128, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#d9b47c'); gr.addColorStop(.5, '#f0d3a0'); gr.addColorStop(1, '#cfa66c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(120,80,40,.25)'; for (let i = 0; i < 18; i++) { g.lineWidth = 1 + R() * 2; g.beginPath(); const x = R() * w; g.moveTo(x, 0); g.bezierCurveTo(x + 6, h * .3, x - 6, h * .6, x + 3, h); g.stroke() }
  // homemade sticker: teal band with "SHANTI NAGAR"
  g.fillStyle = '#16a394'; g.fillRect(0, 70, w, 70); g.fillStyle = '#fff'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillText('SHANTI', w / 2, 100); g.fillText('NAGAR', w / 2, 126);
  g.fillStyle = '#f5c542'; g.beginPath(); g.arc(w / 2, 300, 26, 0, 7); g.fill(); g.fillStyle = '#16a394'; g.font = 'bold 28px Arial'; g.fillText('11', w / 2, 310);
  g.fillStyle = 'rgba(90,60,30,.35)'; g.fillRect(0, h - 40, w, 40); // scuffed toe
});
function bat() {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(.11, .56, .045), [std({ color: '#c9a067' }), std({ color: '#c9a067' }), std({ color: '#c9a067' }), std({ color: '#b08650' }), std({ map: bladeTex, roughness: .7 }), std({ color: '#c49a62' })]);
  blade.position.y = -.5; blade.castShadow = true; g.add(blade);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .26, 10), std({ map: tex(64, 256, (c, w, h) => { c.fillStyle = '#0f8c80'; c.fillRect(0, 0, w, h); c.strokeStyle = '#0a6b62'; c.lineWidth = 6; for (let y = -64; y < h; y += 18) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 30); c.stroke() } c.fillStyle = '#e8463a'; c.fillRect(0, 0, w, 12) }), roughness: .6 }));
  handle.position.y = -.09; handle.castShadow = true; g.add(handle);
  return g;
}
const ballMat = std({ map: tex(256, 128, (g, w, h) => { g.fillStyle = '#d7e64a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(255,255,200,${R() * .25})`; g.fillRect(R() * w, R() * h, 1, 1) } g.fillStyle = '#d6322b'; g.fillRect(0, h * .42, w, h * .16); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, h * .45, w, 3) }), roughness: .75 });
function ball(r = .036) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), ballMat); m.castShadow = true; return m }

// crate stumps (a wooden fruit crate)
function crate() {
  const g = new THREE.Group();
  const wood = tex(256, 256, (c, w, h) => { c.fillStyle = '#b88a52'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { const y = i * 64 + 6; c.fillStyle = i % 2 ? '#c99a5f' : '#ad7f48'; c.fillRect(0, y, w, 50); c.strokeStyle = 'rgba(80,50,20,.3)'; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(0, y + R() * 50); c.lineTo(w, y + R() * 50); c.stroke() } } c.fillStyle = 'rgba(30,20,10,.55)'; c.font = 'bold 30px Arial'; c.textAlign = 'center'; c.fillText('NASIK', w / 2, 150); c.fillStyle = '#fff'; c.fillRect(30, 20, 18, 220); c.fillRect(119, 20, 18, 220); c.fillRect(208, 20, 18, 220) });
  const m = new THREE.Mesh(new THREE.BoxGeometry(.62, .62, .42), std({ map: wood })); m.position.y = .31; m.castShadow = m.receiveShadow = true; g.add(m);
  return g;
}
function bricks() { const g = new THREE.Group(); const bm = std({ color: '#a4482e' }); for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.22, .07, .11), bm); b.position.set((R() - .5) * .02, .035 + i * .072, 0); b.rotation.y = (R() - .5) * .3; b.castShadow = true; g.add(b) } return g }
export { bat, ball, crate, bricks, ballMat };

// ---------- places ----------
function windowsTex(col, seed) {
  const r = rng(seed);
  return tex(512, 1024, (g, w, h) => {
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${r() * .05})`; g.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 10) }
    g.fillStyle = 'rgba(60,40,20,.2)'; for (let i = 0; i < 6; i++) { g.fillRect(r() * w, 0, 3 + r() * 6, h) } // rain stains
    const fl = 6, cols = 3;
    for (let f = 0; f < fl; f++) for (let c = 0; c < cols; c++) {
      const x = 40 + c * 160, y = 30 + f * 165;
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x - 6, y - 6, 112, 102);
      g.fillStyle = r() < .2 && night ? '#ffd88a' : (r() < .5 ? '#2c3a44' : '#3d4c55'); g.fillRect(x, y, 100, 90);
      g.fillStyle = '#ddd5c5'; g.fillRect(x + 48, y, 5, 90); g.fillRect(x, y + 42, 100, 5);
      g.strokeStyle = '#555'; g.lineWidth = 2; for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(x + 6 + k * 12, y); g.lineTo(x + 6 + k * 12, y + 90); g.stroke() } // grills
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - 8, y + 96, 116, 8); // sill
      if (r() < .4) { g.fillStyle = ['#e85d75', '#f4c542', '#4aa3df', '#7bc96f', '#fff'][Math.floor(r() * 5)]; g.fillRect(x + 10 + r() * 40, y + 50, 30 + r() * 20, 40) } // drying clothes
    }
  });
}
const PASTEL = ['#e9c9a3', '#d9e3c4', '#f0d8cf', '#c9dce6', '#efe1b5', '#e3c7d8', '#d6d0c4', '#bfe0d6'];
function building(x, z, wdt, dep, hgt, col, seed, face) {
  const g = new THREE.Group(); const wt = windowsTex(col, seed); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(wdt / 8, hgt / 16);
  const side = std({ map: wt }); const plain = std({ color: col });
  const mats = [side, side, plain, plain, side, side];
  const m = new THREE.Mesh(new THREE.BoxGeometry(wdt, hgt, dep), mats); m.position.y = hgt / 2; m.castShadow = m.receiveShadow = true; g.add(m);
  // balconies along the street face
  const r = rng(seed + 5);
  const nb = Math.floor(hgt / 2.9);
  for (let i = 1; i < nb; i++) {
    if (r() < .45) continue;
    const bw = 1.6 + r() * 1.2, bz = (r() - .5) * (dep - bw);
    const b = new THREE.Mesh(new THREE.BoxGeometry(.9, .9, bw), std({ color: r() < .5 ? '#f4f0e8' : col }));
    b.position.set(face * (wdt / 2 + .45), i * 2.9 - .5, bz); b.castShadow = true; g.add(b);
    if (r() < .5) { const ac = new THREE.Mesh(new THREE.BoxGeometry(.4, .45, .7), std({ color: '#e8e8e4' })); ac.position.set(face * (wdt / 2 + .2), i * 2.9 + .8, bz + bw / 2 + .7); ac.castShadow = true; g.add(ac) }
    if (r() < .35) { const pl = new THREE.Mesh(new THREE.SphereGeometry(.25, 8, 6), std({ color: '#3f8a3a' })); pl.position.set(face * (wdt / 2 + .75), i * 2.9 + .15, bz); g.add(pl) }
  }
  // water tank on top
  const tk = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 1.1, 16), std({ color: '#1c1c1c', roughness: .5 })); tk.position.set((r() - .5) * wdt * .5, hgt + .55, (r() - .5) * dep * .5); tk.castShadow = true; g.add(tk);
  g.position.set(x, 0, z); scene.add(g); return g;
}
function clothesLine(x1, x2, y, z) {
  const line = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, Math.abs(x2 - x1), 4), std({ color: '#333' })); line.rotation.z = Math.PI / 2; line.position.set((x1 + x2) / 2, y, z); scene.add(line);
  const cols = ['#e85d75', '#f4c542', '#4aa3df', '#ffffff', '#7bc96f', '#b06ad9', '#ff8c5a'];
  for (let x = Math.min(x1, x2) + .4; x < Math.max(x1, x2) - .4; x += .5 + R() * .5) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(.35 + R() * .35, .45 + R() * .4), std({ color: cols[Math.floor(R() * cols.length)], side: THREE.DoubleSide }));
    c.position.set(x, y - .3, z); c.rotation.y = (R() - .5) * .3; c.castShadow = true; scene.add(c);
  }
}
function wire(x1, y1, z1, x2, y2, z2, sag = .6) {
  const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(v(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - Math.sin(t * Math.PI) * sag, z1 + (z2 - z1) * t)) }
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .012, 4), std({ color: '#151515' })));
}
function scooter(x, z, ry, col) {
  const g = new THREE.Group(); const m = std({ color: col, roughness: .35, metalness: .2 }); const blk = std({ color: '#151515' });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.22, .7, 6, 12), m); body.rotation.z = Math.PI / 2; body.position.y = .45; body.scale.set(1, 1, .8); g.add(body);
  const front = new THREE.Mesh(new THREE.BoxGeometry(.12, .8, .4), m); front.position.set(.55, .65, 0); front.rotation.z = -.25; g.add(front);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(.6, .1, .3), blk); seat.position.set(-.15, .7, 0); g.add(seat);
  for (const wx of [.55, -.45]) { const w = new THREE.Mesh(new THREE.TorusGeometry(.17, .07, 8, 16), blk); w.position.set(wx, .2, 0); g.add(w) }
  const hb = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .6, 6), blk); hb.rotation.x = Math.PI / 2; hb.position.set(.62, 1.08, 0); g.add(hb);
  g.traverse(o => { if (o.isMesh) o.castShadow = true }); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
}
function tree(x, z, sc = 1, col = '#3f7a35') {
  const g = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(.18 * sc, .3 * sc, 3 * sc, 8), std({ color: '#5a4030' })); tr.position.y = 1.5 * sc; g.add(tr);
  const lm = std({ color: col, roughness: .9 });
  for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry((1 + R() * .7) * sc, 1), lm); b.position.set((R() - .5) * 2.2 * sc, (3.2 + R() * 1.4) * sc, (R() - .5) * 2.2 * sc); g.add(b) }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true } }); g.position.set(x, 0, z); scene.add(g);
}
function palm(x, z, sc = 1) {
  const g = new THREE.Group(); const tm = std({ color: '#6b5238' }); const lm = std({ color: '#2f6b3a', side: THREE.DoubleSide });
  let px = 0, py = 0; for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.14 * sc, .18 * sc, 1 * sc, 7), tm); px += .08 * sc * i * .3; py += .95 * sc; s.position.set(px, py, 0); s.rotation.z = -.05 * i; g.add(s) }
  for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(.5 * sc, 2.6 * sc), lm); l.position.set(px, py + .2, 0); l.rotation.set(1.1, i / 9 * Math.PI * 2, 0); l.translateY(1.2 * sc); g.add(l) }
  g.position.set(x, 0, z); scene.add(g);
}
function kite(x, y, z, col) {
  const k = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), std({ color: col, side: THREE.DoubleSide, emissive: col, emissiveIntensity: .15 })); k.position.set(x, y, z); k.rotation.set(-.2, R() * .6, Math.PI / 4); scene.add(k);
  const t = new THREE.Mesh(new THREE.PlaneGeometry(.2, .5), std({ color: '#fff', side: THREE.DoubleSide })); t.position.set(x, y - .8, z); scene.add(t);
}
function bulbString(x1, x2, y, z, n) {
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x1 + (x2 - x1) * t, yy = y - Math.sin(t * Math.PI) * .7;
    const c = ['#ffd27a', '#7ff0e0', '#ff9db0', '#fff3c4'][i % 4];
    const b = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: c })); b.position.set(x, yy, z); scene.add(b);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .8 })); sp.scale.set(.8, .8, .8); sp.position.copy(b.position); scene.add(sp);
  }
}
const glowTex = tex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64) }, null, false);

function buildGully() {
  let z = 8; let i = 0;
  while (z > -60) { const d = 5 + R() * 5; building(-6.6 - R() * .8, z - d / 2, 4.5, d - .3, 9 + R() * 8, PASTEL[i % 8], 100 + i, 1); building(6.6 + R() * .8, z - d / 2, 4.5, d - .3, 9 + R() * 8, PASTEL[(i + 3) % 8], 200 + i, -1); z -= d; i++ }
  building(0, -62, 14, 4, 18, '#e2cfa5', 999, 1);
  // compound walls / shutters at street level
  const shutter = tex(256, 256, (g, w, h) => { g.fillStyle = '#7d8a8c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 10) { g.fillStyle = y % 20 ? '#8f9c9e' : '#6c7779'; g.fillRect(0, y, w, 6) } g.fillStyle = '#1e7f74'; g.fillRect(0, 0, w, 56); g.fillStyle = '#fff'; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.fillText('KIRANA', w / 2, 40) });
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.6), std({ map: shutter })); sh.position.set(-4.3, 1.3, -14); sh.rotation.y = Math.PI / 2; scene.add(sh);
  for (let k = 0; k < 6; k++) clothesLine(-4.3, 4.3, 5 + R() * 6, -6 - k * 7 - R() * 3);
  for (let k = 0; k < 5; k++) wire(-4.2, 8 + R() * 2, -3 - k * 9, 4.2, 8 + R() * 2, -8 - k * 9, .8);
  scooter(-3.3, -24, .2, '#2f7fd0'); scooter(3.4, -6, Math.PI + .3, '#d94b4b'); scooter(-3.4, 2.5, -.1, '#f2f2f2');
  tree(3.6, -30, .9);
  // water drum & cycle-ish things
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, .9, 16), std({ color: '#2a63b8', roughness: .4 })); drum.position.set(3.7, .45, -15); drum.castShadow = true; scene.add(drum);
}
function buildRoof() {
  // parapet
  const pm = std({ color: '#cfc4b4' });
  const wall = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), pm); m.position.set(x, .5, z); m.castShadow = m.receiveShadow = true; scene.add(m) };
  wall(-7, -10, .3, 30); wall(7, -10, .3, 30); wall(0, -25, 14, .3); wall(0, 5, 14, .3);
  for (const [x, z] of [[-5, -22], [5.2, -21], [-5.5, 2]]) { const tk = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, 1.4, 20), std({ color: '#151515', roughness: .45 })); tk.position.set(x, .7, z); tk.castShadow = true; scene.add(tk); const lid = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .1, 12), std({ color: '#151515' })); lid.position.set(x, 1.45, z); scene.add(lid) }
  const dish = new THREE.Mesh(new THREE.SphereGeometry(.5, 16, 8, 0, Math.PI * 2, 0, .9), std({ color: '#eee', side: THREE.DoubleSide })); dish.position.set(6, 1.6, -12); dish.rotation.set(-1, -.8, 0); scene.add(dish);
  clothesLine(-6.5, 6.5, 2.1, -18);
  // neighbouring rooftops below and around
  for (let k = 0; k < 30; k++) { const a = R() * Math.PI * 2, d = 22 + R() * 60; const bx = Math.cos(a) * d, bz = -10 + Math.sin(a) * d; if (Math.abs(bx) < 12 && bz > -30 && bz < 10) continue; const g = building(bx, bz, 6 + R() * 8, 6 + R() * 8, 8 + R() * 14, PASTEL[k % 8], 300 + k, 1); g.position.y = -14 }
  const own = new THREE.Mesh(new THREE.BoxGeometry(14.2, 14, 30.2), std({ map: windowsTex('#e9c9a3', 42) })); own.position.set(0, -7.01, -10); scene.add(own);
  // lower the ground of the terrace? terrace is the ground; neighbours sit lower. Place a big low plane for the city floor
  const city = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), std({ color: '#8b8a80' })); city.rotation.x = -Math.PI / 2; city.position.y = -14; scene.add(city);
  ground.geometry = new THREE.PlaneGeometry(14, 30); ground.position.set(0, 0, -10); ground.material.map.repeat.set(2, 4);
  const cols = ['#ff3d6e', '#ffd23f', '#2bd4c0', '#7d5cff', '#ff7a2f', '#3fa7ff'];
  for (let k = 0; k < 9; k++) kite(-22 + R() * 44, 7 + R() * 12, -26 - R() * 30, cols[k % cols.length]);
}
function buildMaidan() {
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; tree(Math.cos(a) * (38 + R() * 8), -12 + Math.sin(a) * (40 + R() * 8), 1.3 + R() * .6, R() < .5 ? '#3c6a2e' : '#52773a') }
  for (let k = 0; k < 10; k++) { building(-60 + k * 13, -95 - R() * 10, 10, 8, 14 + R() * 18, PASTEL[k % 8], 500 + k, 1) }
  // boundary: a rope of flags / stones
  for (let k = 0; k < 60; k++) { const a = k / 60 * Math.PI * 2; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(.25), std({ color: '#ddd' })); st.position.set(Math.cos(a) * 26, .12, -10 + Math.sin(a) * 30); scene.add(st) }
  // old goalpost
  const gp = std({ color: '#e8e8e8' }); for (const x of [-2, 2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2.4, 8), gp); p.position.set(x + 18, 1.2, -38); scene.add(p) } const bar = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 4, 8), gp); bar.rotation.z = Math.PI / 2; bar.position.set(18, 2.4, -38); scene.add(bar);
  scooter(-12, 6, .8, '#2bb3a3');
  // sun disc
  const sd = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffcf8a', fog: false })); sd.scale.set(40, 40, 1); sd.position.set(-90, 20, -130); scene.add(sd);
  const sd2 = new THREE.Mesh(new THREE.CircleGeometry(5, 32), new THREE.MeshBasicMaterial({ color: '#fff1c9', fog: false })); sd2.position.set(-90, 20, -131); sd2.lookAt(0, 2, 0); scene.add(sd2);
}
function buildBeach() {
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(500, 200), new THREE.MeshStandardMaterial({ color: '#0d1d3d', roughness: .15, metalness: .6 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, .02, -130); scene.add(sea);
  // foam line
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(500, 1.2), new THREE.MeshBasicMaterial({ color: '#c8d8ff', transparent: true, opacity: .45 })); foam.rotation.x = -Math.PI / 2; foam.position.set(0, .03, -30.5); scene.add(foam);
  // moon + reflection
  const moon = new THREE.Mesh(new THREE.CircleGeometry(4, 32), new THREE.MeshBasicMaterial({ color: '#f6f1dc', fog: false })); moon.position.set(40, 45, -200); moon.lookAt(0, 0, 0); scene.add(moon);
  const mg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#9fb0ff', fog: false, transparent: true, opacity: .6 })); mg.scale.set(40, 40, 1); mg.position.set(40, 45, -199); scene.add(mg);
  // city skyline lights far right
  for (let k = 0; k < 24; k++) { const b = building(40 + R() * 70, 10 - k * 9, 8, 8, 12 + R() * 30, '#2a3350', 700 + k, -1) }
  // stalls
  const sign = (txt, col) => tex(256, 64, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.fillText(txt, w / 2, 46) });
  const stall = (x, z, txt, col) => {
    const g = new THREE.Group(); const cart = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, 1.1), std({ color: '#3a5f8f' })); cart.position.y = .7; g.add(cart);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, .08, 1.6), std({ color: col })); roof.position.y = 2.3; g.add(roof);
    for (const px of [-1.1, 1.1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 2.2, 6), std({ color: '#ccc' })); p.position.set(px, 1.2, .5); g.add(p) }
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .6), new THREE.MeshBasicMaterial({ map: sign(txt, col) })); s.position.set(0, 2.05, .81); g.add(s);
    const L = new THREE.PointLight('#ffcf88', 6, 9, 1.6); L.position.set(0, 1.9, 1); g.add(L);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffc070', transparent: true, blending: THREE.AdditiveBlending, opacity: .9 })); gl.scale.set(3, 3, 1); gl.position.set(0, 1.9, .9); g.add(gl);
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, -z + 8) * .5; scene.add(g);
  };
  stall(-12, -6, 'BHEL PURI', '#16a394'); stall(-13, -16, 'KULFI', '#c2417a'); stall(12, 1, 'CHAI', '#2b6cc2'); stall(13, -12, 'PAV BHAJI', '#d48a1f');
  bulbString(-10, 10, 4.2, -26, 22); bulbString(-10, 10, 4.5, 2, 22);
  for (const x of [-10, 10]) for (const z of [-26, 2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 4.6, 6), std({ color: '#666' })); p.position.set(x, 2.3, z); scene.add(p) }
  palm(-18, -24, 1); palm(19, -22, 1.1); palm(-20, 6, .9);
  // floodlight from a halogen pole on the batting end
  const flood = new THREE.SpotLight('#fff2d8', 120, 60, .7, .6, 1.2); flood.position.set(-6, 9, 6); flood.target.position.set(0, 0, -9); flood.castShadow = true; flood.shadow.mapSize.set(2048, 2048); scene.add(flood, flood.target);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 9, 8), std({ color: '#555' })); pole.position.set(-6.3, 4.5, 6.3); scene.add(pole);
  sun.castShadow = false;
}
const BUILD = { gully: buildGully, roof: buildRoof, maidan: buildMaidan, beach: buildBeach };

// build a place into a new scene; returns the scene
export function buildWorld(place, renderer) {
  PLACE = place; R = rng(place.length * 97 + 11); scene = new THREE.Scene();
// ---------- sky ----------
const SKY = {
  gully: ['#7fb6dc', '#f6d6a8', '#ffc98a'], roof: ['#4c9be0', '#a9d6f5', '#e8f4fb'],
  maidan: ['#3d4f8a', '#f08a5d', '#ffd08a'], beach: ['#070d24', '#18264d', '#3a3f6b'], studio: ['#cfe9e4', '#e9f4f1', '#f7fbfa'],
}[PLACE];
scene.background = tex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, SKY[0]); gr.addColorStop(.62, SKY[1]); gr.addColorStop(1, SKY[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h) });
const fogCol = new THREE.Color(SKY[1]);
scene.fog = new THREE.Fog(fogCol, PLACE === 'gully' ? 30 : 45, PLACE === 'beach' ? 120 : 160);

// ---------- light ----------
night = PLACE === 'beach';
const hemi = new THREE.HemisphereLight(night ? 0x5a6aa8 : 0xdfefff, night ? 0x2a2018 : 0x8a6a4a, night ? 0.75 : 1.3); scene.add(hemi);
sun = new THREE.DirectionalLight(night ? 0xbfd0ff : (PLACE === 'maidan' ? 0xffb070 : 0xfff0d8), night ? 0.9 : (PLACE === 'maidan' ? 2.6 : 2.9));
const sunPos = { gully: [-14, 26, 10], roof: [8, 30, 14], maidan: [-30, 12, -20], beach: [10, 30, 10], studio: [6, 14, 10] }[PLACE];
sun.position.set(...sunPos); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -30, far: 90 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = .02;
sun.target.position.set(0, 0, -10); scene.add(sun, sun.target);

// ---------- ground ----------
function groundTex() {
  return tex(1024, 1024, (g, w, h) => {
    const base = { gully: '#6f6a64', roof: '#b9ada0', maidan: '#a98a62', beach: '#c9b18a', studio: '#e4efec' }[PLACE];
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = R(); g.fillStyle = `rgba(${v > .5 ? 255 : 0},${v > .5 ? 255 : 0},${v > .5 ? 255 : 0},${.03 + R() * .05})`; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3) }
    if (PLACE === 'gully') { g.strokeStyle = 'rgba(30,25,20,.35)'; g.lineWidth = 2; for (let i = 0; i < 14; i++) { g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R() - .5) * 60; y += (R() - .5) * 60; g.lineTo(x, y) } g.stroke() } for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(40,35,30,.18)'; g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 50, 10 + R() * 30, R() * 3, 0, 7); g.fill() } }
    if (PLACE === 'roof') { g.strokeStyle = 'rgba(90,80,70,.35)'; g.lineWidth = 3; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * w / 8, 0); g.lineTo(i * w / 8, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 8); g.lineTo(w, i * h / 8); g.stroke() } }
    if (PLACE === 'maidan') { for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${90 + R() * 40},${120 + R() * 40},60,${.25 + R() * .3})`; g.beginPath(); g.ellipse(R() * w, R() * h, 6 + R() * 30, 4 + R() * 16, R() * 3, 0, 7); g.fill() } }
    if (PLACE === 'beach') { for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(120,95,60,.2)'; g.lineWidth = 2; g.beginPath(); const y = R() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 20, w * .6, y - 20, w, y + 8); g.stroke() } }
  }, [PLACE === 'gully' ? 4 : 8, PLACE === 'gully' ? 12 : 8]);
}
const gsize = PLACE === 'gully' ? [10, 70] : [200, 200];
ground = new THREE.Mesh(new THREE.PlaneGeometry(...gsize), std({ map: groundTex(), roughness: .95 }));
ground.rotation.x = -Math.PI / 2; ground.position.z = PLACE === 'gully' ? -20 : -20; ground.receiveShadow = true; scene.add(ground);

// chalk pitch
if (PLACE !== 'studio') {
  const chalk = tex(256, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 7; g.lineCap = 'round';
    const wob = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); const n = 10; for (let i = 1; i <= n; i++) g.lineTo(x1 + (x2 - x1) * i / n + (R() - .5) * 4, y1 + (y2 - y1) * i / n + (R() - .5) * 4); g.stroke() };
    wob(20, 60, 236, 60); wob(20, h - 60, 236, h - 60); wob(30, 20, 30, 120); wob(226, 20, 226, 120); wob(30, h - 120, 30, h - 20); wob(226, h - 120, 226, h - 20);
    if (PLACE === 'maidan' || PLACE === 'beach') { g.fillStyle = PLACE === 'maidan' ? 'rgba(200,170,120,.5)' : 'rgba(220,200,160,.4)'; g.fillRect(24, 40, w - 48, h - 80) }
  }, null);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 19.5), new THREE.MeshStandardMaterial({ map: chalk, transparent: true, roughness: 1, depthWrite: false }));
  p.rotation.x = -Math.PI / 2; p.position.set(0, .012, -9); p.receiveShadow = true; scene.add(p);
}
  BUILD[PLACE]();
  return scene;
}
export { glowTex, kite, tree };
