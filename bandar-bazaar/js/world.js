// The four places of Jaipur behind the play area, built from shapes and painted canvases:
// Johari Bazaar (pink-city morning), Galta Ji (the monkey temple at noon), Nahargarh Fort at
// sunset, and the Teej mela at night. Also Nani's juice cart with the order jars, and the two
// carved jharokha balconies where Moti's monkeys sit.
import * as THREE from 'three';
import { canvasTex, rng, softDot, Q } from './scene.js?v=2';

const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85 }, o));

// ---------------------------------------------------------------------------------------------
// painted textures
// ---------------------------------------------------------------------------------------------
function noise(g, w, h, n, cols, R, a = 0.08) { for (let i = 0; i < n; i++) { g.globalAlpha = a; g.fillStyle = cols[(R() * cols.length) | 0]; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3) } g.globalAlpha = 1 }
function archPath(g, x, y, w, h) { const r = w / 2; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y - r * 0.25); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h); g.closePath() }
// a Jaipur facade: pink plaster, white line-work, rows of arched jharokha windows, shop arcades
function facadeTex(opt) {
  const { base = '#e28a72', trim = '#fff1e0', dark = '#3a1a14', rows = 4, cols = 12, shops = true, lit = 0, seed = 1, W = 1024, H = 640 } = opt;
  const glow = [];
  const map = canvasTex(W, H, (g, w, h) => {
    const R = rng(seed);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, base); gr.addColorStop(1, shade(base, -0.12)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    noise(g, w, h, 9000, ['#000', '#fff', shade(base, -0.3)], R, 0.06);
    const cw = w / cols, top = h * 0.08, shopH = shops ? h * 0.28 : 0, rh = (h - top - shopH) / rows;
    // cornices
    g.fillStyle = trim; for (let r = 0; r <= rows; r++) { g.globalAlpha = 0.75; g.fillRect(0, top + r * rh - 3, w, 5) } g.globalAlpha = 1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * cw + cw * 0.22, y = top + r * rh + rh * 0.16, ww = cw * 0.56, hh = rh * 0.7;
      // white outline then dark window with a lattice
      g.fillStyle = trim; archPath(g, x - 5, y - 5, ww + 10, hh + 8); g.fill();
      g.fillStyle = base; archPath(g, x - 2, y - 2, ww + 4, hh + 4); g.fill();
      const lt = lit && R() < lit;
      const wg = g.createLinearGradient(0, y, 0, y + hh); wg.addColorStop(0, lt ? '#ffd27a' : dark); wg.addColorStop(1, lt ? '#ff9a3a' : shade(dark, 0.08));
      g.fillStyle = wg; archPath(g, x, y, ww, hh); g.fill(); if (lt) glow.push([x, y, ww, hh, 0.85]);
      g.save(); archPath(g, x, y, ww, hh); g.clip(); g.strokeStyle = lt ? 'rgba(120,50,10,.6)' : 'rgba(255,230,210,.18)'; g.lineWidth = 1.2;
      for (let k = -hh; k < ww + hh; k += 7) { g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + k - hh, y + hh); g.stroke(); g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + k + hh, y + hh); g.stroke() }
      g.restore();
      // little dots of white line-work between windows
      g.fillStyle = trim; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(c * cw + cw * 0.06, y + hh * (0.2 + k * 0.3), 2, 0, 7); g.fill() }
    }
    if (shops) {
      const y0 = h - shopH;
      g.fillStyle = shade(base, -0.08); g.fillRect(0, y0, w, shopH);
      for (let c = 0; c < cols / 1.5; c++) {
        const sw = w / (cols / 1.5), x = c * sw + sw * 0.1, ww = sw * 0.8, y = y0 + shopH * 0.12, hh = shopH * 0.88;
        g.fillStyle = trim; archPath(g, x - 4, y - 4, ww + 8, hh + 4); g.fill();
        const sg = g.createLinearGradient(0, y, 0, y + hh); sg.addColorStop(0, '#ffcf7a'); sg.addColorStop(0.5, '#e8823a'); sg.addColorStop(1, '#6a2a14');
        g.fillStyle = sg; archPath(g, x, y, ww, hh); g.fill(); glow.push([x, y, ww, hh, 0.6]);
        // goods on shelves: bangles, cloth, pots
        for (let s = 0; s < 3; s++) { const yy = y + hh * (0.4 + s * 0.18); g.fillStyle = 'rgba(80,30,10,.6)'; g.fillRect(x + 4, yy, ww - 8, 3); for (let k = 0; k < 7; k++) { g.fillStyle = ['#ff3a6a', '#3ac0ff', '#ffd23a', '#7a3aff', '#3aff8a', '#ff7a1a'][(R() * 6) | 0]; g.fillRect(x + 8 + k * (ww - 16) / 7, yy - 10 - R() * 8, (ww - 16) / 9, 10 + R() * 8) } }
      }
    }
  });
  // night: the lit windows and shops glow
  map.userData.emis = canvasTex(W, H, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    glow.forEach(([x, y, ww, hh, k]) => { const gr = g.createLinearGradient(0, y, 0, y + hh); gr.addColorStop(0, `rgba(255,200,120,${k})`); gr.addColorStop(1, `rgba(255,120,40,${k * 0.8})`); g.fillStyle = gr; archPath(g, x, y, ww, hh); g.fill() });
  });
  return map;
}
function facadeMat(opt, k = 0.75) { const map = facadeTex(opt); return std({ map, color: '#5a4a6e', emissiveMap: map.userData.emis, emissive: '#ffffff', emissiveIntensity: k, roughness: 0.92 }) }
function shade(hex, k) { const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + k))); return '#' + c.getHexString() }
function stoneTex(base, seed, lines = true) {
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h); noise(g, w, h, 14000, ['#000', '#fff', shade(base, -0.25)], R, 0.07);
    if (lines) { g.strokeStyle = 'rgba(40,20,10,.25)'; g.lineWidth = 2; for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = ((y / 64) % 2) * 64; x < w; x += 128) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke() } } }
  }, { repeat: [1, 1] });
}
const stripeTex = (a, b, n = 8) => canvasTex(256, 64, (g, w, h) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * w / n, 0, w / n, h) } g.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < n * 2; i++) { g.beginPath(); g.arc((i + 0.5) * w / n / 2, h, w / n / 4, 0, Math.PI, true); g.fill() } });

// a small domed pavilion (chhatri) on four pillars
function chhatri(mat, domeMat, s = 1) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.15, 1.4), mat); base.position.y = 0.07; g.add(base);
  for (const x of [-0.55, 0.55]) for (const z of [-0.55, 0.55]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 8), mat); p.position.set(x, 0.6, z); g.add(p) }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 1.6), mat); roof.position.y = 1.1; g.add(roof);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), domeMat); dome.scale.y = 1.15; dome.position.y = 1.16; g.add(dome);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.4, 8), new THREE.MeshStandardMaterial({ color: '#d8a83a', metalness: 0.8, roughness: 0.3 })); fin.position.y = 2.0; g.add(fin);
  g.scale.setScalar(s); return g;
}
// marigold garland or a string of bulbs along a sagging curve
function stringOf(a, b, sag, n, geo, matFn, parent) {
  const inst = new THREE.InstancedMesh(geo, matFn, n); const m4 = new THREE.Matrix4(), p = new THREE.Vector3();
  const R = rng(n * 13 + (a.x * 10 | 0));
  for (let i = 0; i < n; i++) { const t = i / (n - 1); p.lerpVectors(a, b, t); p.y -= Math.sin(t * Math.PI) * sag; m4.makeRotationY(R() * 6); m4.setPosition(p); inst.setMatrixAt(i, m4); if (inst.setColorAt && matFn.userData.cols) inst.setColorAt(i, new THREE.Color(matFn.userData.cols[(R() * matFn.userData.cols.length) | 0])) }
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  parent.add(inst); return inst;
}
function garland(a, b, sag, parent) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, color: '#ffffff' }); m.userData.cols = ['#ff8a00', '#ffb000', '#ff6a00', '#ffc83a'];
  const geo = new THREE.IcosahedronGeometry(0.11, 1);
  return stringOf(a, b, sag, Math.round(a.distanceTo(b) * 9), geo, m, parent);
}
function bulbs(a, b, sag, parent, cols = ['#ffd27a', '#ff6a9a', '#7ad0ff', '#aaff7a'], k = 2.2) {
  const m = new THREE.MeshBasicMaterial({ color: '#ffffff' }); m.userData.cols = cols.map(c => '#' + new THREE.Color(c).multiplyScalar(k).getHexString());
  // MeshBasic with instance colours above 1 glows through the bloom
  const inst = stringOf(a, b, sag, Math.round(a.distanceTo(b) * 2.4), new THREE.SphereGeometry(0.07, 8, 6), m, parent);
  if (inst.instanceColor) for (let i = 0; i < inst.count; i++) { const c = new THREE.Color(); inst.getColorAt(i, c); c.multiplyScalar(k); inst.setColorAt(i, c) }
  return inst;
}
function bunting(a, b, sag, parent) {
  const n = Math.round(a.distanceTo(b) * 2.2), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.2, 0, 0, 0.2, 0, 0, 0, -0.42, 0], 3)); geo.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }); m.userData.cols = ['#ff3a6a', '#ffd23a', '#3ac0ff', '#3ad06a', '#ff7a1a', '#c03aff'];
  return stringOf(a, b, sag, n, geo, m, parent);
}
// god rays: soft additive planes
function rays(parent, from, n, col, R) {
  const tex = canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.5, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = gx; g.fillRect(0, 0, w, h) });
  const list = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6 + R() * 2.4, 26), new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: 0.07 + R() * 0.07, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.geometry.translate(0, -13, 0); m.position.copy(from).add(new THREE.Vector3((R() - 0.5) * 16, 0, (R() - 0.5) * 6)); m.rotation.z = 0.5 + (R() - 0.5) * 0.15; parent.add(m); list.push(m);
  }
  return list;
}

// a clay diya with a little flame
const diyaM = new THREE.MeshStandardMaterial({ color: '#8a4a24', roughness: 0.8 }), flameM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb040').multiplyScalar(3) });
function diya() {
  const g = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), diyaM); cup.scale.y = 0.6; g.add(cup);
  const fl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), flameM); fl.scale.set(1, 2.2, 1); fl.position.y = 0.12; g.add(fl);
  return g;
}
// paper lanterns swinging on a line
function lanterns(root, x0, x1, y, z, n, anim) {
  const cols = ['#ff7a2a', '#ff3a6a', '#ffc23a', '#ff5a1a'];
  for (let i = 0; i < n; i++) {
    const m = new THREE.MeshStandardMaterial({ color: cols[i % 4], emissive: cols[i % 4], emissiveIntensity: 2.0, roughness: 0.6 });
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), m); l.scale.y = 1.25;
    const x = x0 + (x1 - x0) * (i / (n - 1)), yy = y - Math.sin(i / (n - 1) * Math.PI) * 1.2;
    l.position.set(x, yy, z); root.add(l); anim.push(t => { l.position.y = yy + Math.sin(t * 1.4 + i) * 0.08; l.rotation.z = Math.sin(t * 1.1 + i) * 0.1 });
  }
}

// ---------------------------------------------------------------------------------------------
// places
// ---------------------------------------------------------------------------------------------
const PLACE = {
  morning(root, R, anim) {
    const pink = std({ map: stoneTex('#e48d74', 2), color: '#8a6a80', roughness: 0.9 }), dome = std({ color: '#8a5a6a', roughness: 0.7 });
    const far = new THREE.Mesh(new THREE.PlaneGeometry(70, 15), facadeMat({ base: '#d9705a', rows: 3, cols: 20, seed: 3, W: 2048, H: 520, lit: 0.45 }));
    far.position.set(0, 0, -26); root.add(far);
    for (let i = -5; i <= 5; i++) { const c = chhatri(pink, dome, 1.6); c.position.set(i * 6.2, 7.5, -26.5); root.add(c) }
    const par = new THREE.Mesh(new THREE.BoxGeometry(70, 0.8, 1.2), pink); par.position.set(0, 7.5, -26.2); root.add(par);
    // the street sides recede toward the far wall
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(30, 15), facadeMat({ base: s < 0 ? '#de7c62' : '#d26a52', rows: 3, cols: 9, seed: 5 + s, W: 1024, H: 520, lit: 0.4 }));
      side.position.set(s * 15, 0, -12);
      for (let k = 0; k < 3; k++) { const c = chhatri(pink, dome, 1.4); c.position.set(s * (9 + k * 4.4), 7.5, -4 - k * 7.6); root.add(c) } side.rotation.y = -s * 1.05; root.add(side);
      for (let k = 0; k < 4; k++) { const aw = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.6), std({ map: stripeTex(['#ff4a5a', '#2a9aff', '#ffc23a', '#2ad07a'][k], '#fff6e8'), color: '#6a5a7a', side: THREE.DoubleSide, roughness: 0.8 })); const z = -3 - k * 5.5; aw.position.set(s * (8.4 + (-z - 3) * 0.55), -4.4, z); aw.rotation.set(0, -s * 1.05, 0); aw.rotateX(-0.6); root.add(aw) }
    }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), std({ map: stoneTex('#b98a6a', 9), roughness: 0.95 })); ground.material.map.repeat.set(10, 8); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -7.5, -20); root.add(ground);
    garland(new THREE.Vector3(-14, 6.5, -10), new THREE.Vector3(14, 6.5, -10), 2.2, root);
    garland(new THREE.Vector3(-18, 7, -18), new THREE.Vector3(18, 7, -18), 2.6, root);
    bunting(new THREE.Vector3(-16, 7.5, -14), new THREE.Vector3(16, 7.5, -14), 2, root);
    for (const [y, z, sag] of [[6.2, -6, 1.4], [6.8, -16, 2]]) bulbs(new THREE.Vector3(-16, y, z), new THREE.Vector3(16, y, z), sag, root, ['#ffd27a', '#ffb05a', '#fff0c0']);
    lanterns(root, -10, 10, 5.4, -8, 6, anim);
  },
  noon(root, R, anim) {
    const ochre = std({ map: stoneTex('#e0b46a', 4), color: '#6a6080', roughness: 0.9 }), dome = std({ color: '#7a6a70', roughness: 0.7 });
    const far = new THREE.Mesh(new THREE.PlaneGeometry(60, 20), facadeMat({ base: '#e2b064', trim: '#fff6e0', dark: '#2a1a10', rows: 2, cols: 10, shops: false, seed: 7, W: 1600, H: 560, lit: 0.55 }, 0.9));
    far.position.set(0, 1, -30); root.add(far);
    for (let i = -3; i <= 3; i++) { const c = chhatri(ochre, dome, 2 + (i === 0 ? 1.2 : 0)); c.position.set(i * 7.5, 11, -30.5); root.add(c) }
    // Aravalli hills behind
    const hill = new THREE.PlaneGeometry(200, 30, 120, 1), hp = hill.attributes.position;
    for (let i = 0; i < hp.count; i++) if (hp.getY(i) > 0) { const x = hp.getX(i); hp.setY(i, 6 + Math.sin(x * 0.07) * 5 + Math.sin(x * 0.23 + 1) * 2.4 + Math.sin(x * 0.6) * 0.7) }
    hill.computeVertexNormals();
    const hm = new THREE.Mesh(hill, std({ color: '#8a8a52', roughness: 1 })); hm.position.set(0, 4, -60); root.add(hm);
    const hm2 = new THREE.Mesh(hill.clone(), std({ color: '#a8a070', roughness: 1 })); hm2.position.set(20, 6, -80); root.add(hm2);
    // the sacred tank with steps
    const water = new THREE.Mesh(new THREE.PlaneGeometry(40, 26), new THREE.MeshPhysicalMaterial({ color: '#2a8a86', roughness: 0.06, metalness: 0.4, clearcoat: 1, transparent: true, opacity: 0.92 }));
    water.rotation.x = -Math.PI / 2; water.position.set(0, -7.2, -17); root.add(water);
    anim.push(t => { water.material.color.setHSL(0.52, 0.6, 0.1 + Math.sin(t * 0.7) * 0.01) });
    for (let k = 0; k < 7; k++) for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(6, 0.6, 26), ochre); st.position.set(s * (22 - k * 0.9), -7.2 + k * 0.6, -17); root.add(st) }
    for (let k = 0; k < 6; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(46, 0.6, 1.4), ochre); st.position.set(0, -7.2 + k * 0.6, -29.4 - k * 0.0 + (5 - k) * 0.6 - 3); root.add(st) }
    // bells and a saffron flag
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4, 10, 1), std({ color: '#ff7a1a', side: THREE.DoubleSide, roughness: 0.8, emissive: '#5a1a00', emissiveIntensity: 0.2 }));
    flag.geometry.translate(1.1, 0, 0); flag.position.set(0.1, 17.2, -30.2); root.add(flag);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4), std({ color: '#5a3a18' })); pole.position.set(0, 16, -30.4); root.add(pole);
    const fp = flag.geometry.attributes.position, fx0 = Float32Array.from(fp.array);
    anim.push(t => { for (let i = 0; i < fp.count; i++) { const x = fx0[i * 3]; fp.setZ(i, Math.sin(x * 2.4 - t * 6) * 0.18 * x) } fp.needsUpdate = true });
    garland(new THREE.Vector3(-16, 8, -16), new THREE.Vector3(16, 8, -16), 2, root);
    for (let k = 0; k < 28; k++) { const f = diya(), s2 = k % 2 ? 1 : -1, j = (k / 2) | 0; f.position.set(s2 * (19.5 - (j % 7) * 0.9), -6.6 + (j % 7) * 0.6, -6 - j * 1.6); root.add(f); anim.push(t => { f.children[1].scale.y = 1 + Math.sin(t * 12 + k) * 0.18 }) }
    for (let k = 0; k < 16; k++) { const f = diya(); f.position.set(-18 + k * 2.4, -3.3, -28.4); root.add(f) }
    lanterns(root, -12, 12, 7, -12, 7, anim);
  },
  sunset(root, R, anim) {
    const sand = std({ map: stoneTex('#c9875a', 6), color: '#6a5070', roughness: 0.92 }), dome = std({ color: '#6a4a5a' });
    // city far below: thousands of little houses and window lights
    const city = new THREE.Group(); root.add(city);
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    const N = Q === 2 ? 2600 : 1400, im = new THREE.InstancedMesh(box, std({ color: '#4a3a5a', roughness: 0.9 }), N), m4 = new THREE.Matrix4(), c = new THREE.Color();
    const pinks = ['#e6967a', '#f2b090', '#d8806a', '#f6d0b0', '#c87058'];
    for (let i = 0; i < N; i++) { const x = (R() - 0.5) * 220, z = -30 - R() * 140, s = 1 + R() * 2.2; m4.makeScale(s, 0.6 + R() * 2.4, s); m4.setPosition(x, -22, z); im.setMatrixAt(i, m4); im.setColorAt(i, c.set(pinks[(R() * pinks.length) | 0])) }
    city.add(im);
    const gp = new THREE.BufferGeometry(), arr = [];
    for (let i = 0; i < 1600; i++) arr.push((R() - 0.5) * 220, -21 + R() * 2.5, -30 - R() * 140);
    gp.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    const lights = new THREE.Points(gp, new THREE.PointsMaterial({ color: new THREE.Color('#ffc070').multiplyScalar(3), size: 0.35, map: softDot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    city.add(lights); anim.push(t => { lights.material.opacity = 0.7 + 0.3 * Math.sin(t * 1.3) });
    const plain = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), std({ color: '#2a1e2e', roughness: 1 })); plain.rotation.x = -Math.PI / 2; plain.position.set(0, -22.1, -120); root.add(plain);
    // the lake with the water palace
    const lake = new THREE.Mesh(new THREE.CircleGeometry(16, 40), new THREE.MeshPhysicalMaterial({ color: '#4a2a5a', roughness: 0.08, metalness: 0.6, clearcoat: 1 })); lake.rotation.x = -Math.PI / 2; lake.scale.y = 0.5; lake.position.set(-30, -21.9, -70); root.add(lake);
    const jal = new THREE.Mesh(new THREE.BoxGeometry(5, 2, 3), sand); jal.position.set(-30, -21, -70); root.add(jal);
    // hills and the zig-zag fort wall along them
    for (const s of [-1, 1]) {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), std({ color: '#2a1c28', roughness: 1 })); hill.scale.set(1.2, 0.5, 1); hill.position.set(s * 46, -22, -50); root.add(hill);
      for (let k = 0; k < 14; k++) { const t = k / 13, w = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 0.6), sand); w.position.set(s * (20 + t * 40), -8.5 + Math.sin(t * Math.PI) * 4 - t * 4, -30 - t * 30); w.rotation.y = s * (0.6 + Math.sin(k) * 0.2); root.add(w) }
    }
    // our own parapet: battlements just behind the play area
    const wall = new THREE.Mesh(new THREE.BoxGeometry(60, 6, 2), sand); wall.position.set(0, -9.6, -7); root.add(wall);
    for (let i = -14; i <= 14; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 2), sand); m.position.set(i * 2.1, -6, -7); root.add(m) }
    for (const s of [-1, 1]) { const c2 = chhatri(sand, dome, 2.4); c2.position.set(s * 16, -6.6, -8); root.add(c2) }
    for (let i = -14; i <= 14; i += 4) { const f = diya(); f.position.set(i * 2.1 / 2, -5.2, -6.2); root.add(f); anim.push(t => { f.children[1].scale.y = 1 + Math.sin(t * 13 + i) * 0.15 }) }
    // birds circling
    const birdG = new THREE.BufferGeometry(); birdG.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0.15, 0, 0, 0, 0.1, 0, 0, -0.1, 0.5, 0.15, 0, 0, 0, -0.1, 0, 0, 0.1], 3));
    const bm = new THREE.MeshBasicMaterial({ color: '#2a1a24', side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(birdG, bm); const ph = R() * 6, rad = 6 + R() * 8, y = 6 + R() * 6; root.add(b); anim.push(t => { const a = t * 0.25 + ph; b.position.set(Math.cos(a) * rad - 6, y + Math.sin(t * 2 + ph) * 0.4, -34 + Math.sin(a) * rad * 0.4); b.rotation.y = -a; b.scale.y = 1 + Math.sin(t * 9 + ph) * 0.8 }) }
  },
  night(root, R, anim) {
    // the Teej mela: a giant wheel, striped tents, lanterns and fairy lights
    const wheel = new THREE.Group(); wheel.position.set(11, 4, -24); root.add(wheel);
    const steel = std({ color: '#d8d8e8', metalness: 0.7, roughness: 0.35 });
    const spin = new THREE.Group(); wheel.add(spin);
    for (const z of [-0.8, 0.8]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(8, 0.12, 8, 64), steel); rim.position.z = z; spin.add(rim) }
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; for (const z of [-0.8, 0.8]) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 8), steel); sp.position.set(Math.cos(a) * 4, Math.sin(a) * 4, z); sp.rotation.z = a - Math.PI / 2; spin.add(sp) } }
    const bulbG = new THREE.SphereGeometry(0.12, 8, 6), NB = 96, bi = new THREE.InstancedMesh(bulbG, new THREE.MeshBasicMaterial({ color: '#ffffff' }), NB), m4 = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < NB; i++) { const a = i / NB * Math.PI * 2; m4.makeTranslation(Math.cos(a) * 8, Math.sin(a) * 8, (i % 2 ? 0.8 : -0.8)); bi.setMatrixAt(i, m4); bi.setColorAt(i, c.setHSL((i / NB * 3) % 1, 0.9, 0.6).multiplyScalar(3)) }
    spin.add(bi);
    const cars = [];
    const carCols = ['#ff3a6a', '#ffd23a', '#3ac0ff', '#3ad06a', '#ff7a1a', '#c03aff', '#ff3a6a', '#3ac0ff'];
    for (let i = 0; i < 8; i++) { const car = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.4), std({ color: carCols[i], roughness: 0.5, emissive: carCols[i], emissiveIntensity: 0.35 })); wheel.add(car); cars.push({ car, a: i / 8 * Math.PI * 2 }) }
    for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 15), steel); leg.position.set(s * 3.4, -6.5, 1.4); leg.rotation.z = s * 0.42; wheel.add(leg); const leg2 = leg.clone(); leg2.position.z = -1.4; wheel.add(leg2) }
    anim.push(t => { spin.rotation.z = t * 0.12; cars.forEach(o => { const a = o.a + t * 0.12; o.car.position.set(Math.cos(a) * 8, Math.sin(a) * 8 - 0.8, 0) }); for (let i = 0; i < NB; i++) { bi.setColorAt(i, c.setHSL(((i / NB) * 3 + t * 0.15) % 1, 0.9, 0.6).multiplyScalar(2.2 + Math.sin(t * 4 + i) * 0.8)) } bi.instanceColor.needsUpdate = true });
    // tents
    const tentCols = [['#ff3a6a', '#fff2e0'], ['#2a9aff', '#fff2e0'], ['#ffc23a', '#c0204a'], ['#3ad06a', '#fff2e0']];
    for (let i = 0; i < 6; i++) {
      const [a, b] = tentCols[i % 4], m = std({ map: stripeTex(a, b, 12), color: '#8a7a9a', roughness: 0.8, emissive: '#ffb060', emissiveIntensity: 0.05 });
      const t = new THREE.Group(); t.position.set(-22 + i * 6.5 + (i > 2 ? 12 : 0), -7.5, -18 - (i % 2) * 6); root.add(t);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3, 20, 1, true), m); body.position.y = 1.5; t.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 2.4, 20), m); roof.position.y = 4.2; t.add(roof);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb060').multiplyScalar(2.4) })); glow.position.set(0, 1.1, 2.41); t.add(glow);
    }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), std({ color: '#3a2a2a', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -7.5, -20); root.add(ground);
    // lantern strings and fairy lights
    for (const [y, z, sag] of [[7.5, -8, 1.6], [10, -14, 2.2], [6, -20, 1.5]]) bulbs(new THREE.Vector3(-20, y, z), new THREE.Vector3(20, y, z), sag, root);
    const lanM = new THREE.MeshStandardMaterial({ color: '#ff8a3a', emissive: '#ff7a2a', emissiveIntensity: 2.2, roughness: 0.6 });
    for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.6, 14), lanM); const x = -12 + i * 3, y0 = 10.6 - Math.sin((i / 8) * Math.PI) * 2.0; l.position.set(x, y0, -9); root.add(l); anim.push(t => { l.position.y = y0 + Math.sin(t * 1.5 + i) * 0.08; l.rotation.z = Math.sin(t * 1.2 + i) * 0.08 }) }
    // fireworks now and then
    const FW = 400, fg = new THREE.BufferGeometry(), fpos = new Float32Array(FW * 3), fcol = new Float32Array(FW * 3);
    fg.setAttribute('position', new THREE.BufferAttribute(fpos, 3)); fg.setAttribute('color', new THREE.BufferAttribute(fcol, 3));
    const fw = new THREE.Points(fg, new THREE.PointsMaterial({ size: 0.45, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); fw.frustumCulled = false; root.add(fw);
    const parts = []; let next = 1;
    anim.push((t, dt) => {
      next -= dt; if (next < 0) { next = 1.6 + R() * 2.2; const at = new THREE.Vector3((R() - 0.5) * 40, 10 + R() * 8, -40); const col = new THREE.Color().setHSL(R(), 0.9, 0.6).multiplyScalar(3); for (let i = 0; i < 80; i++) parts.push({ p: at.clone(), v: new THREE.Vector3().randomDirection().multiplyScalar(5 + R() * 2), life: 0, col }) }
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life += dt; p.v.y -= 3 * dt; p.v.multiplyScalar(1 - dt * 0.8); p.p.addScaledVector(p.v, dt); if (p.life > 1.8 || i >= FW) parts.splice(i, 1) }
      for (let i = 0; i < FW; i++) { const p = parts[i]; if (p) { fpos.set([p.p.x, p.p.y, p.p.z], i * 3); const k = Math.max(0, 1 - p.life / 1.8); fcol.set([p.col.r * k, p.col.g * k, p.col.b * k], i * 3) } else fcol.set([0, 0, 0], i * 3) }
      fg.attributes.position.needsUpdate = fg.attributes.color.needsUpdate = true;
    });
    // a warm light near the cart
    const pl = new THREE.PointLight('#ffb070', 14, 40, 1.4); pl.position.set(0, 5, -6); root.add(pl);
  },
};

// ---------------------------------------------------------------------------------------------
// foreground: the jharokha balconies (monkey seats) and Nani's cart with the order jars
// ---------------------------------------------------------------------------------------------
function jharokha(mat, domeMat) {
  const g = new THREE.Group();
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 1.6), mat); g.add(shelf);
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.7, 8), mat); b.position.set(-1.2 + i * 0.8, -0.5, 0.5); g.add(b) }
  const brk = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.4, 4), mat); brk.rotation.y = Math.PI / 4; brk.position.y = -0.9; brk.rotation.x = Math.PI; brk.scale.z = 0.6; g.add(brk);
  for (const x of [-1.4, 1.4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.2, 10), mat); p.position.set(x, 1.2, 0.5); g.add(p) }
  const roof = new THREE.Mesh(new THREE.SphereGeometry(1.8, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeMat); roof.scale.set(1, 0.42, 0.55); roof.position.y = 2.3; g.add(roof);
  const eave = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.18, 1.8), mat); eave.position.y = 2.3; g.add(eave);
  return g;
}
function cartTex() {
  return canvasTex(1024, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a7a6a'); gr.addColorStop(1, '#1a4a44'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // painted border of flowers
    for (let x = 12; x < w; x += 30) for (const y of [14, h - 14]) { g.fillStyle = ['#ff6a3a', '#ffd23a', '#ff3a8a'][(x / 30 | 0) % 3]; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.ellipse(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4, 4, 0, 0, 7) } g.fill(); g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill() }
    g.strokeStyle = '#ffd36a'; g.lineWidth = 5; g.strokeRect(30, 32, w - 60, h - 64);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 92px Georgia, serif'; g.lineWidth = 10; g.strokeStyle = '#6a1a10'; g.strokeText('NANI KA RAS', w / 2, h / 2 - 4);
    const tg = g.createLinearGradient(0, h / 2 - 40, 0, h / 2 + 40); tg.addColorStop(0, '#fff6c0'); tg.addColorStop(1, '#ffb43a'); g.fillStyle = tg; g.fillText('NANI KA RAS', w / 2, h / 2 - 4);
    g.font = '700 26px system-ui, sans-serif'; g.fillStyle = '#fff2d8'; g.fillText('fresh juice · Johari Bazaar · since 1971', w / 2, h - 50);
    for (const x of [90, w - 90]) { g.fillStyle = '#ffb43a'; g.beginPath(); g.arc(x, h / 2, 34, 0, 7); g.fill(); g.fillStyle = '#ff6a1a'; g.beginPath(); g.arc(x, h / 2, 22, 0, 7); g.fill() }
  });
}
function makeJar(env) {
  const g = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.08, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.14, envMap: env, envMapIntensity: 0.5, side: THREE.DoubleSide, depthWrite: false });
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 1.3, 32, 1, true), glass); shell.position.y = 0.65; shell.renderOrder = 40000; g.add(shell);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 8, 32), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.6, envMap: env })); rim.rotation.x = Math.PI / 2; rim.position.y = 1.3; g.add(rim);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 32), new THREE.MeshPhysicalMaterial({ color: '#dff0ff', roughness: 0.05, transparent: true, opacity: 0.5, envMap: env })); bottom.position.y = 0.04; g.add(bottom);
  const liquid = new THREE.Group(); g.add(liquid);
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.7, 10), std({ map: stripeTex('#ff3a6a', '#ffffff', 10), roughness: 0.4 })); straw.position.set(0.15, 1.0, 0); straw.rotation.z = -0.2; straw.visible = false; g.add(straw);
  const layers = [];
  let total = 0;
  return {
    g, straw,
    // add a layer of juice; frac of the jar height
    add(color, frac) {
      const h = frac * 1.15, y = 0.08 + total;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.33 + 0.07 * ((total + h) / 1.15), 0.33 + 0.07 * (total / 1.15), h, 28), new THREE.MeshPhysicalMaterial({ color, roughness: 0.18, clearcoat: 0.6, emissive: color, emissiveIntensity: 0.18, transparent: true, opacity: 0.92 }));
      m.position.y = y + h / 2; m.scale.y = 0.01; liquid.add(m); layers.push({ m, t: 0 }); total += h;
    },
    reset() { layers.forEach(l => { liquid.remove(l.m); l.m.geometry.dispose(); l.m.material.dispose() }); layers.length = 0; total = 0; straw.visible = false },
    update(dt) { layers.forEach(l => { l.t = Math.min(1, l.t + dt * 4); l.m.scale.y = 0.01 + 0.99 * (1 - Math.pow(1 - l.t, 3)) }) },
    top() { return g.localToWorld(new THREE.Vector3(0, 1.35, 0)) },
  };
}
function makeCart(env) {
  const g = new THREE.Group();
  const wood = std({ color: '#7a4a24', roughness: 0.7 }), brass = new THREE.MeshStandardMaterial({ color: '#e0b04a', metalness: 0.9, roughness: 0.25, envMap: env });
  const box = new THREE.Mesh(new THREE.BoxGeometry(8, 2.2, 2.2), [wood, wood, wood, wood, std({ map: cartTex(), roughness: 0.6 }), wood]); box.position.y = -1.1; g.add(box);
  const top = new THREE.Mesh(new THREE.BoxGeometry(8.3, 0.16, 2.5), std({ color: '#8a5a34', roughness: 0.45 })); top.position.y = 0.06; g.add(top);
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 8.4, 10), brass); rail.rotation.z = Math.PI / 2; rail.position.set(0, -0.3, 1.25); g.add(rail);
  for (const s of [-1, 1]) {
    const wh = new THREE.Group(); wh.position.set(s * 3.2, -2.4, 1.2); g.add(wh);
    wh.add(new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.12, 10, 32), wood));
    for (let i = 0; i < 8; i++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2), wood); sp.rotation.z = i / 8 * Math.PI; wh.add(sp) }
    wh.add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.3, 12).rotateX(Math.PI / 2), brass));
  }
  // a pile of fruit at the ends, and the brass juicer
  const juicer = new THREE.Group(); juicer.position.set(3.3, 0.1, -0.3); g.add(juicer);
  const jb = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.9, 20), brass); jb.position.y = 0.45; juicer.add(jb);
  const wheelJ = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 8, 24), brass); wheelJ.position.set(0.55, 0.8, 0); wheelJ.rotation.y = Math.PI / 2; juicer.add(wheelJ);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), brass); bell.position.set(-3.6, 0.3, 0.8); g.add(bell);
  g.traverse(o => { if (o.isMesh) o.receiveShadow = true });
  return { g, juicer: wheelJ };
}

// ---------------------------------------------------------------------------------------------
export function buildWorld(scene, env) {
  const root = new THREE.Group(); scene.add(root);
  let place = null, placeRoot = null, anim = [];
  const pink = std({ map: stoneTex('#e48d74', 12), roughness: 0.88 }), dome = std({ color: '#f2a08a', roughness: 0.6 });
  const balconies = [jharokha(pink, dome), jharokha(pink, dome)]; balconies.forEach(b => root.add(b));
  const cart = makeCart(env); root.add(cart.g);
  const jars = [makeJar(env), makeJar(env), makeJar(env)]; jars.forEach(j => cart.g.add(j.g));
  let t = 0;
  const api = {
    root, cart, jars, balconies,
    seats: [new THREE.Vector3(), new THREE.Vector3()],
    set(key) {
      if (key === place) return;
      if (placeRoot) { root.remove(placeRoot); placeRoot.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose() }) }) }
      placeRoot = new THREE.Group(); placeRoot.position.y = this.drop || 0; root.add(placeRoot); anim = []; place = key;
      PLACE[key](placeRoot, rng(key.length * 101), anim);
      const sandy = key === 'noon' ? '#e0b46a' : key === 'sunset' ? '#c9875a' : '#e48d74';
      pink.color.set(key === 'night' ? '#8a7a9a' : '#9a8aa8'); pink.map.dispose(); pink.map = stoneTex(sandy, 12); pink.needsUpdate = true;
    },
    // place the cart, jars and balconies for this screen shape (W, H: half sizes of the play plane)
    layout(W, H, nJars) {
      // tall screens: sink the backdrop so its ground stays under the cart
      this.drop = -Math.max(0, H - 6.0); if (placeRoot) placeRoot.position.y = this.drop;
      const k = Math.min(1, (W * 2 - 0.4) / 8.4);
      cart.g.scale.setScalar(k); cart.g.position.set(0, -H + 2.1 * k, 1.2);
      const n = nJars || 2, gap = 2.3;
      jars.forEach((j, i) => { j.g.visible = i < n; j.g.position.set((i - (n - 1) / 2) * gap, 0.14, 0) });
      const bs = Math.min(1, W / 5.5);
      const by = H - (W < H ? Math.max(2.4 * bs, H * 0.36) : 2.4 * bs);
      balconies.forEach((b, i) => { const s = i ? 1 : -1; b.scale.setScalar(bs); b.position.set(s * (W - 1.1 * bs), by, -1.2) });
      this.seats[0].set(-(W - 1.1 * bs), by + 0.15 * bs, -0.8); this.seats[1].set(W - 1.1 * bs, by + 0.15 * bs, -0.8);
      this.balconyScale = bs;
    },
    update(dt) { t += dt; anim.forEach(f => f(t, dt)); jars.forEach(j => j.update(dt)); cart.juicer.rotation.x += dt * 1.5 },
  };
  return api;
}
