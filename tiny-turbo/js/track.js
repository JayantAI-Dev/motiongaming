// The race track laid on the floor: a rubber mat with white edges, foam barriers on both sides,
// the start line and its arch, ramps (books, planks or bricks under them), boost pads, and
// flour or puddle patches.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makePath, DS } from './path.js?v=1';
import { canvasTex, rng } from './scene.js?v=1';

export const W = 3.6;           // track width
export const EDGE = W / 2 - 0.3; // how far from the centre a car's middle may go

let matTex = null, chevTex = null, checkTex = null;
function trackTex() {
  if (matTex) return matTex;
  matTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3b3f45'; g.fillRect(0, 0, w, h);
    const r = rng(7);
    for (let i = 0; i < 2600; i++) { const v = 50 + r() * 26 | 0; g.fillStyle = `rgba(${v},${v + 3},${v + 8},.5)`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2) }
    g.fillStyle = '#eef3f2'; g.fillRect(6, 0, 7, h); g.fillRect(w - 13, 0, 7, h);
    g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(w / 2 - 2, 0, 4, h * 0.45);
  }, { repeat: [1, 1] });
  return matTex;
}
function chevrons() {
  if (chevTex) return chevTex;
  chevTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#0f4a44'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8ffff0'; g.lineWidth = 16; g.lineJoin = 'round';
    for (const y of [20, 84]) { g.beginPath(); g.moveTo(18, y + 34); g.lineTo(64, y); g.lineTo(110, y + 34); g.stroke() }
  }, { repeat: [1, 1] });
  chevTex.wrapS = chevTex.wrapT = THREE.RepeatWrapping;
  return chevTex;
}
function checker() {
  if (checkTex) return checkTex;
  checkTex = canvasTex(128, 32, (g, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f4'; g.fillRect(x * 8, y * 8, 8, 8) } });
  checkTex.magFilter = THREE.NearestFilter; return checkTex;
}
function bannerTex(text, bg, fg) {
  return canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 24) { g.fillStyle = (x / 24) % 2 ? '#111' : '#f2f2f2'; g.fillRect(x, 0, 24, 10); g.fillStyle = (x / 24) % 2 ? '#f2f2f2' : '#111'; g.fillRect(x, h - 10, 24, 10) }
    g.fillStyle = fg; g.font = '800 54px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
  });
}
function spineTex(seed) {
  return canvasTex(256, 64, (g, w, h) => {
    const r = rng(seed), cols = ['#8d2f2f', '#2f5d8d', '#d9a441', '#3d7a52', '#6b3d8a', '#c95b3c', '#e8e1cf', '#22313f'];
    let x = 0; while (x < w) { const bw = 10 + r() * 20; g.fillStyle = cols[r() * cols.length | 0]; g.fillRect(x, 0, bw, h); g.fillStyle = 'rgba(255,230,160,.7)'; g.fillRect(x + 2, h * 0.2, bw - 4, 3); g.fillRect(x + 2, h * 0.75, bw - 4, 3); x += bw + 1 }
  }, { repeat: [1, 1] });
}

// style: {barrier:[c1,c2], mat:'#hex' tint, ramp:'books'|'planks'|'bricks'|'cardboard'}
export function buildTrack(def, style) {
  const P = makePath(def);
  const group = new THREE.Group();
  const N = P.N, hw = W / 2;
  // ---- mat ribbon
  {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const k = i % N, nx = -P.tz[k], nz = P.tx[k], y = P.h[k] + 0.012;
      pos.push(P.X[k] + nx * hw, y, P.Z[k] + nz * hw, P.X[k] - nx * hw, y, P.Z[k] - nz * hw);
      const v = i * DS / W; uv.push(0, v, 1, v);
      if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: trackTex(), color: style.mat || 0xffffff, roughness: 0.82, metalness: 0 }));
    m.receiveShadow = true; group.add(m);
  }
  // ---- ramps: sides filled with books / planks / bricks, and a front edge
  for (const r of def.ramps || []) {
    const i0 = P.idx(r.f * P.L), n = Math.round(r.len / DS);
    const pos = [], uv = [], idx = [];
    for (const side of [1, -1]) {
      const base = pos.length / 3;
      for (let k = 0; k <= n; k++) {
        const i = (i0 + k) % N, nx = -P.tz[i] * side, nz = P.tx[i] * side, x = P.X[i] + nx * (hw + 0.02), z = P.Z[i] + nz * (hw + 0.02);
        pos.push(x, 0, z, x, P.h[i] + 0.012, z); uv.push(k / n, 0, k / n, Math.max(0.05, P.h[i] / r.h));
        if (k < n) { const a = base + k * 2; side > 0 ? idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
      }
    }
    // back face where the ramp ends (the drop)
    {
      const i = (i0 + n) % N, base = pos.length / 3, nx = -P.tz[i], nz = P.tx[i], y = P.h[i] + 0.012;
      pos.push(P.X[i] + nx * hw, 0, P.Z[i] + nz * hw, P.X[i] + nx * hw, y, P.Z[i] + nz * hw, P.X[i] - nx * hw, 0, P.Z[i] - nz * hw, P.X[i] - nx * hw, y, P.Z[i] - nz * hw);
      uv.push(0, 0, 0, 1, 1, 0, 1, 1); idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const tex = style.ramp === 'books' ? spineTex(r.f * 999 | 0) : canvasTex(256, 64, (gg, w, h) => {
      const rr = rng(5);
      if (style.ramp === 'bricks') { gg.fillStyle = '#d8cfc2'; gg.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = -1; x < 9; x++) { const v = 150 + rr() * 40 | 0; gg.fillStyle = `rgb(${v},${v * 0.45 | 0},${v * 0.32 | 0})`; gg.fillRect(x * 32 + (y % 2) * 16 + 2, y * 16 + 2, 28, 12) } }
      else if (style.ramp === 'cardboard') { gg.fillStyle = '#c49a62'; gg.fillRect(0, 0, w, h); gg.fillStyle = 'rgba(90,60,30,.25)'; for (let x = 0; x < w; x += 6) gg.fillRect(x, 0, 2, h); gg.fillStyle = '#e6d9b8'; gg.fillRect(0, h * 0.42, w, 10) }
      else { gg.fillStyle = '#9a6a3c'; gg.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { gg.strokeStyle = `rgba(60,35,15,${0.15 + rr() * 0.2})`; gg.lineWidth = 1 + rr() * 2; gg.beginPath(); const y = rr() * h; gg.moveTo(0, y); gg.bezierCurveTo(w * 0.3, y + rr() * 8 - 4, w * 0.6, y + rr() * 8 - 4, w, y); gg.stroke() } }
    });
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = true; group.add(m);
    // a warning stripe on the lip
    const lip = P.at(r.f * P.L + r.len - 0.15);
    const lipM = new THREE.Mesh(new THREE.BoxGeometry(W, 0.03, 0.3), new THREE.MeshStandardMaterial({ map: chevrons(), color: 0xffffff, emissive: 0x2a8f84, emissiveIntensity: 0.4 }));
    lipM.position.set(lip.x, r.h + 0.02, lip.z); lipM.rotation.y = Math.atan2(lip.tx, lip.tz); group.add(lipM);
  }
  // ---- foam barriers (instanced rounded blocks, alternating colours)
  {
    const geo = new RoundedBoxGeometry(0.78, 0.34, 0.26, 2, 0.08);
    const step = 0.82, cnt = Math.floor(P.L / step), mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 }), cnt * 2);
    const d = new THREE.Object3D(), c1 = new THREE.Color(style.barrier[0]), c2 = new THREE.Color(style.barrier[1]);
    let n = 0;
    for (let k = 0; k < cnt; k++) {
      const s = k * P.L / cnt, a = P.at(s);
      for (const side of [1, -1]) {
        const off = side * (hw + 0.15), x = a.x - a.tz * off, z = a.z + a.tx * off;
        d.position.set(x, a.h + 0.17, z); d.rotation.set(0, Math.atan2(a.tx, a.tz) + Math.PI / 2, 0); d.updateMatrix();
        mesh.setMatrixAt(n, d.matrix); mesh.setColorAt(n, (k % 2) ? c1 : c2); n++;
      }
    }
    mesh.count = n; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  }
  // ---- start line, grid boxes and an arch over it
  const s0 = P.at(0), ang = Math.atan2(s0.tx, s0.tz);
  {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.5), new THREE.MeshStandardMaterial({ map: checker(), roughness: 0.6 }));
    line.rotation.set(-Math.PI / 2, 0, ang); line.position.set(s0.x, 0.02, s0.z); line.receiveShadow = true; group.add(line);
    const arch = new THREE.Group(); arch.position.set(s0.x, 0, s0.z); arch.rotation.y = ang; group.add(arch);
    const postM = new THREE.MeshStandardMaterial({ color: style.arch || 0xf2f4f3, roughness: 0.4 });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new RoundedBoxGeometry(0.22, 2.4, 0.22, 2, 0.06), postM); p.position.set(s * (hw + 0.5), 1.2, 0); p.castShadow = true; arch.add(p) }
    const ban = new THREE.Mesh(new RoundedBoxGeometry(W + 1.4, 0.5, 0.12, 2, 0.04), [postM, postM, postM, postM, new THREE.MeshStandardMaterial({ map: bannerTex('TINY TURBO', '#5fe0c8', '#06241f'), roughness: 0.5 }), new THREE.MeshStandardMaterial({ map: bannerTex('TINY TURBO', '#5fe0c8', '#06241f'), roughness: 0.5 })]);
    ban.position.y = 2.3; ban.castShadow = true; arch.add(ban);
    // grid boxes
    const gm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
    for (let k = 0; k < 6; k++) {
      const a = P.at(-1.4 - k * 1.25, (k % 2 ? -1 : 1) * 0.8), g = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.06), gm);
      g.rotation.set(-Math.PI / 2, 0, Math.atan2(a.tx, a.tz)); g.position.set(a.x, 0.022, a.z); group.add(g);
    }
  }
  // ---- boost pads
  const pads = [];
  for (const f of def.pads || []) {
    const a = P.at(f * P.L);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.8), new THREE.MeshStandardMaterial({ map: chevrons().clone(), emissive: 0x7ff0dc, emissiveIntensity: 0.9, emissiveMap: null, roughness: 0.4, transparent: true, opacity: 0.95 }));
    m.material.map.needsUpdate = true; m.material.emissiveMap = m.material.map;
    m.rotation.set(-Math.PI / 2, 0, Math.atan2(a.tx, a.tz) + Math.PI); m.position.set(a.x, a.h + 0.024, a.z); group.add(m);
    pads.push({ s: f * P.L, l: 0, mesh: m });
  }
  // ---- patches: flour (slows) and puddles (slippery)
  const patches = [];
  for (const pt of def.patches || []) {
    const s = pt.f * P.L, a = P.at(s + pt.len / 2, pt.l || 0), isF = pt.kind === 'flour';
    const tex = canvasTex(256, 256, (g, w, h) => {
      const r = rng(Math.round(s * 13));
      for (let i = 0; i < 26; i++) { const x = w / 2 + (r() - 0.5) * w * 0.55, y = h / 2 + (r() - 0.5) * h * 0.6, rad = 20 + r() * 50; const gr = g.createRadialGradient(x, y, 0, x, y, rad); const c = isF ? '250,248,240' : '60,110,140'; gr.addColorStop(0, `rgba(${c},${isF ? 0.95 : 0.9})`); gr.addColorStop(0.7, `rgba(${c},${isF ? 0.7 : 0.8})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill() }
    }, { srgb: true });
    const mat = isF ? new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 1, depthWrite: false })
      : new THREE.MeshPhysicalMaterial({ map: tex, transparent: true, roughness: 0.04, metalness: 0.1, clearcoat: 1, depthWrite: false, color: 0xbfe6ff });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.95, pt.len + 1.5), mat);
    m.rotation.set(-Math.PI / 2, 0, Math.atan2(a.tx, a.tz)); m.position.set(a.x, a.h + 0.026, a.z); m.receiveShadow = true; group.add(m);
    patches.push({ s0: s - 0.5, s1: s + pt.len + 0.5, kind: pt.kind, l: pt.l || 0, w: W * 0.42 });
  }
  return {
    group, path: P, pads, patches,
    update(dt, t) { for (const p of pads) p.mesh.material.map.offset.y = -t * 1.6 },
  };
}
