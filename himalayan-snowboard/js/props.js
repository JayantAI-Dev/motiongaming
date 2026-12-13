// Things on the mountain: deodar forests, rocks, white chortens, prayer-flag gates, blue poppies to
// collect, kickers, fallen logs and yaks crossing. Also the course builder that lays them out ahead of you.
import * as THREE from 'three';
import { H, cx, halfW, ramps, ground, rng, vnoise, CH, snowMaterial, softDot } from './world.js?v=2';
import { mergeGeometries } from './merge.js?v=2';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

function paint(g, f) {
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) { f(col, p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const strip = g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g };

// ---------- geometry (built once)
function treeGeo() {
  // a snow-laden fir: tiers of jagged, drooping branch skirts, each with a cap of snow lying on top
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.1, 0.24, 2.4, 7); trunk.translate(0, 1.2, 0);
  parts.push(paint(strip(trunk), (c, x, y, z) => { const v = 0.75 + 0.25 * vnoise(x * 20, y * 6); c.setRGB(0.25 * v, 0.17 * v, 0.12 * v) }));
  const tiers = 8;
  const skirt = (r, h, y, seg, k, jag, droop) => {
    const g = new THREE.ConeGeometry(r, h, seg, 3, true); g.translate(0, y + h / 2, 0);
    const pp = g.attributes.position;
    for (let j = 0; j < pp.count; j++) {
      const x = pp.getX(j), z = pp.getZ(j), d = Math.hypot(x, z); if (d < 1e-4) continue;
      const a = Math.atan2(z, x), spike = 1 - jag * (0.5 + 0.5 * Math.cos(a * seg / 2 + k)) - 0.12 * vnoise(a * 3 + k, k);
      const f = d / r; // 0 at the top, 1 at the rim
      pp.setX(j, x * (1 - (1 - spike) * f)); pp.setZ(j, z * (1 - (1 - spike) * f));
      pp.setY(j, pp.getY(j) - droop * f * f * (0.7 + 0.6 * vnoise(a * 2 + k * 3, k)));
    }
    g.computeVertexNormals(); return g;
  };
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), r = 2.5 * Math.pow(1 - t * 0.86, 1.1), h = 2.2 - t * 0.9, y = 1.5 + t * 7.2;
    parts.push(paint(strip(skirt(r, h, y, 16, i * 1.7, 0.32, 0.5)), (c, x, yy, z) => { const v = 0.8 + 0.4 * vnoise(x * 3 + i, z * 3); c.setRGB(0.045 * v, (0.13 + 0.03 * t) * v, 0.1 * v) }));
    // snow resting on the tier
    parts.push(paint(strip(skirt(r * 0.86, h * 0.5, y + h * 0.42, 16, i * 1.7 + 0.4, 0.4, 0.38)), (c, x, yy, z, nx, ny) => { const v = 0.9 + 0.1 * vnoise(x * 5, z * 5); c.setRGB(0.9 * v, 0.93 * v, 1.0 * v) }));
  }
  const top = new THREE.ConeGeometry(0.28, 1.3, 7); top.translate(0, 10.0, 0); parts.push(paint(strip(top), c => c.setRGB(0.86, 0.9, 0.97)));
  return mergeGeometries(parts);
}
function rockGeo(seed) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.72 + 0.5 * vnoise(x * 1.7 + seed, z * 1.7 + y * 1.3) + 0.15 * vnoise(x * 5 + seed, y * 5);
    p.setXYZ(i, x * k * 1.2, Math.max(y, -0.4) * k * 0.8, z * k);
  }
  const ng = strip(g); ng.computeVertexNormals();
  return paint(ng, (c, x, y, z, nx, ny) => { if (ny > 0.72 && y > 0.2) c.setRGB(0.95, 0.96, 1.0); else { const v = 0.17 + 0.08 * vnoise(x * 4, z * 4 + y * 3); c.setRGB(v * 1.04, v, v * 0.98) } });
}
function chortenGeo() {
  const pts = [[0, 0], [2.2, 0], [2.2, 0.9], [1.8, 0.9], [1.8, 1.6], [1.5, 1.6], [1.5, 1.9], [1.6, 2.2], [1.7, 2.9], [1.45, 3.5], [0.9, 3.85], [0.75, 3.95], [0.75, 4.3], [0.55, 4.3], [0.45, 5.6], [0.25, 6.2], [0.4, 6.35], [0.12, 6.7], [0, 6.9]];
  const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 8);
  const sg = strip(g); sg.computeVertexNormals();
  return paint(sg, (c, x, y) => { if (y > 4.25) c.setRGB(0.85, 0.62, 0.22); else if (y > 3.9) c.setRGB(0.55, 0.12, 0.1); else c.setRGB(0.95, 0.94, 0.9) });
}
function poleGeo(col) { const g = new THREE.CylinderGeometry(0.07, 0.09, 4.2, 6); g.translate(0, 2.1, 0); return paint(strip(g), (c, x, y) => c.set(Math.floor(y / 0.6) % 2 ? 0xf2f2f2 : col)) }
function poppyGeo() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const p = new THREE.CircleGeometry(0.24, 14); p.scale(0.8, 1, 1); p.translate(0, 0.22, 0); p.rotateX(-0.5); p.rotateY(i / 5 * TAU);
    parts.push(paint(strip(p), (c, x, y) => c.setRGB(0.22 + y * 0.3, 0.42 + y * 0.35, 1.0)));
  }
  const ctr = new THREE.SphereGeometry(0.09, 10, 8); ctr.translate(0, 0.08, 0); parts.push(paint(strip(ctr), c => c.setRGB(1.0, 0.82, 0.25)));
  const g = mergeGeometries(parts); g.rotateX(Math.PI / 2); return g;
}
function yakGeo() {
  const parts = [], dark = (c, x, y, z) => { const v = 0.08 + 0.05 * vnoise(x * 6, y * 6 + z * 4); c.setRGB(v * 1.15, v, v * 0.9) };
  const body = new THREE.SphereGeometry(1, 14, 10); body.scale(0.7, 0.75, 1.25); body.translate(0, 1.35, 0); parts.push(paint(strip(body), dark));
  const hump = new THREE.SphereGeometry(0.55, 10, 8); hump.translate(0, 1.95, 0.55); parts.push(paint(strip(hump), dark));
  const skirt = new THREE.CylinderGeometry(0.72, 0.85, 0.7, 12, 1, true); skirt.scale(1, 1, 1.6); skirt.translate(0, 0.95, 0); parts.push(paint(strip(skirt), dark));
  const head = new THREE.SphereGeometry(0.42, 10, 8); head.scale(0.8, 0.85, 1.1); head.translate(0, 1.45, 1.45); parts.push(paint(strip(head), (c, x, y, z) => z > 1.7 ? c.setRGB(0.9, 0.88, 0.84) : dark(c, x, y, z)));
  for (const s of [-1, 1]) {
    const horn = new THREE.TorusGeometry(0.28, 0.05, 5, 8, Math.PI * 0.8); horn.rotateZ(s > 0 ? 0.2 : Math.PI - 1.0); horn.translate(s * 0.32, 1.78, 1.38); parts.push(paint(strip(horn), c => c.setRGB(0.82, 0.78, 0.66)));
  }
  const tail = new THREE.ConeGeometry(0.16, 0.9, 6); tail.rotateX(-2.6); tail.translate(0, 1.2, -1.35); parts.push(paint(strip(tail), dark));
  return mergeGeometries(parts);
}
function legGeo() { const g = new THREE.CylinderGeometry(0.1, 0.08, 0.95, 6); g.translate(0, -0.475, 0); return paint(strip(g), c => c.setRGB(0.1, 0.08, 0.07)) }
function logGeo() {
  const parts = [];
  const g = new THREE.CylinderGeometry(0.42, 0.48, 1, 10, 1); g.rotateZ(Math.PI / 2);
  parts.push(paint(strip(g), (c, x, y, z, nx, ny) => { if (Math.abs(nx) > 0.9) c.setRGB(0.62, 0.48, 0.32); else if (ny > 0.55) c.setRGB(0.93, 0.95, 1); else { const v = vnoise(x * 9, y * 30 + z * 30); c.setRGB(0.22 + 0.08 * v, 0.15 + 0.05 * v, 0.1) } }));
  return mergeGeometries(parts);
}
// strings of prayer flags (five colours) between two points; flutter in the vertex shader
const FLAGC = [0x2f6fe0, 0xf4f4f0, 0xd8322c, 0x2c9a4a, 0xf2c230].map(c => new THREE.Color(c));
export const flagU = { uT: { value: 0 } };
function flagString(a, b, sag, n) {
  const pos = [], col = [], ph = [], idx = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, p = new THREE.Vector3().lerpVectors(a, b, t); p.y -= sag * 4 * t * (1 - t);
    const dir = new THREE.Vector3().subVectors(b, a).setY(0).normalize(), w = Math.min(0.42, a.distanceTo(b) / n * 0.8), h = 0.55;
    const c = FLAGC[i % 5], base = pos.length / 3;
    const q = [[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, -h, 1], [-w / 2, -h, 1]];
    for (const [o, dy, f] of q) { pos.push(p.x + dir.x * o, p.y + dy, p.z + dir.z * o); col.push(c.r, c.g, c.b); ph.push(i * 1.7 + a.x * 0.1, f) }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  // the cord
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(ph, 2)); g.setIndex(idx);
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}
const flagMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
flagMat.onBeforeCompile = sh => {
  sh.uniforms.uT = flagU.uT;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aF; uniform float uT;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += aF.y * (sin(uT * 7.0 + aF.x) * 0.16 + 0.12); transformed.x += aF.y * sin(uT * 5.3 + aF.x * 1.3) * 0.06; transformed.y += aF.y * 0.12;');
};

// ---------- shared materials
const vc = (o = {}) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.85, metalness: 0 }, o));
let M = null, GEO = null;
function init() {
  if (M) return;
  M = { tree: vc({ roughness: 0.9 }), rock: vc({ roughness: 0.92, flatShading: true }), chorten: vc({ roughness: 0.7 }), pole: vc({ roughness: 0.6 }), yak: vc({ roughness: 1 }), log: vc({ roughness: 0.95 }),
    poppy: vc({ roughness: 0.5, emissive: 0x2a4dff, emissiveIntensity: 0.45, side: THREE.DoubleSide }), ramp: snowMaterial({ vertexColors: false }),
    glow: new THREE.SpriteMaterial({ map: softDot(), color: 0x7fb0ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }) };
  GEO = { tree: treeGeo(), rocks: [0, 1, 2, 3].map(i => rockGeo(i * 17.3)), chorten: chortenGeo(), poleB: poleGeo(0x2f6fe0), poleR: poleGeo(0xd8322c), poppy: poppyGeo(), yak: yakGeo(), leg: legGeo(), log: logGeo() };
}

// ---------- forests and chortens along the sides, per terrain chunk
export function makeScenery(scene) {
  init();
  const PER = 170, pool = new Map();
  function build(k) {
    const r = rng(k * 7919 + 13), m = new THREE.InstancedMesh(GEO.tree, M.tree, PER); m.castShadow = true; m.receiveShadow = false;
    const d = new THREE.Object3D(); let n = 0;
    for (let i = 0; i < PER * 3 && n < PER; i++) {
      const s = k * CH + r() * CH, W = halfW(s), side = r() < 0.5 ? -1 : 1;
      const o = Math.pow(r(), 0.8) * 120 + 2; // distance outside the run's edge
      if (vnoise(s / 40 + side * 9, o / 30) < 0.38 && o > 12) continue; // clearings
      const x = cx(s) + side * (W + o);
      const sc = 0.65 + r() * 0.75 + (o < 10 ? -0.15 : 0);
      d.position.set(x, H(x, s) - 0.35, -s); d.rotation.set((r() - 0.5) * 0.06, r() * TAU, (r() - 0.5) * 0.06); d.scale.set(sc, sc * (0.9 + r() * 0.35), sc); d.updateMatrix();
      m.setMatrixAt(n++, d.matrix);
    }
    m.count = n; m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere();
    const g = new THREE.Group(); g.add(m);

    // a chorten (small white stupa) with flags, now and then, at the run's edge
    if (r() < 0.45) {
      const s = k * CH + 20 + r() * 40, side = r() < 0.5 ? -1 : 1, x = cx(s) + side * (halfW(s) + 7 + r() * 6);
      const ch = new THREE.Mesh(GEO.chorten, M.chorten); ch.position.set(x, H(x, s) - 0.25, -s); ch.rotation.y = r() * TAU; ch.castShadow = true; g.add(ch);
      const top = new THREE.Vector3(x, H(x, s) + 6.6, -s);
      for (let j = 0; j < 3; j++) {
        const a = r() * TAU, L = 12 + r() * 8, bx = x + Math.cos(a) * L, bs = s + Math.sin(a) * L;
        const end = new THREE.Vector3(bx, H(bx, bs) + 0.6, -bs);
        g.add(new THREE.Mesh(flagString(top, end, 1.2, Math.round(L / 0.6)), flagMat));
      }
    }
    return g;
  }
  return {
    sync(keep) { // keep = set of chunk indexes that exist
      for (const [k, g] of pool) if (!keep.has(k)) { scene.remove(g); g.traverse(o => { if (o.isInstancedMesh) o.dispose() }); pool.delete(k) }
      for (const k of keep) if (!pool.has(k)) { const g = build(k); scene.add(g); pool.set(k, g) }
    },
    clear() { this.sync(new Set()) },
  };
}

// ---------- the course: features laid out ahead, each with what it does when you meet it
// thing = { kind, s, x, r, mesh, ... }
export function makeCourse(scene, opts) {
  init();
  const things = [];
  const MIX0 = [0.3, 0.17, 0.17, 0.12, 0.1, 0.08, 0.06]; // slalom, poppies, kicker, rocks, log, yaks, trees
  let nextS = 60, r = rng(1), mode = 'avalanche', gateN = 0, len = Infinity, MIX = MIX0, diff = null, gapAdd = 0;
  // the finish: a wide banner of flags right across the run, and a chorten either side
  function finishLine(s) {
    const g = new THREE.Group(), W = halfW(s) + 4, c = cx(s);
    const a = new THREE.Vector3(c - W, 0, -s), b = new THREE.Vector3(c + W, 0, -s); a.y = H(a.x, s); b.y = H(b.x, s);
    for (const p of [a, b]) { const ch = new THREE.Mesh(GEO.chorten, M.chorten); ch.position.copy(p); ch.castShadow = true; g.add(ch) }
    for (let k = 0; k < 3; k++) g.add(new THREE.Mesh(flagString(a.clone().setY(a.y + 6.4 - k * 0.9), b.clone().setY(b.y + 6.4 - k * 0.9), 2.2 + k * 0.5, 60), flagMat));
    return add({ kind: 'finish', s, x: c, mesh: g });
  }
  const add = t => { things.push(t); if (t.mesh) scene.add(t.mesh); return t };
  const atGround = (o, x, s, dy = 0) => o.position.set(x, H(x, s) + dy, -s);

  function gate(s, off, last = false) {
    const x = cx(s) + off, hw = 5, g = new THREE.Group();
    const dir = Math.atan2(cx(s + 2) - cx(s - 2), 4); // run direction here, so the gate faces you
    const a = new THREE.Vector3(x - Math.cos(dir) * hw, 0, -s - Math.sin(dir) * hw), b = new THREE.Vector3(x + Math.cos(dir) * hw, 0, -s + Math.sin(dir) * hw);
    a.y = H(a.x, -a.z); b.y = H(b.x, -b.z);
    const pa = new THREE.Mesh(GEO.poleB, M.pole), pb = new THREE.Mesh(GEO.poleR, M.pole); pa.position.copy(a); pb.position.copy(b); pa.castShadow = pb.castShadow = true; g.add(pa, pb);
    g.add(new THREE.Mesh(flagString(a.clone().setY(a.y + 4.1), b.clone().setY(b.y + 4.1), 0.7, 16), flagMat));
    const ring = new THREE.Mesh(new THREE.RingGeometry(hw - 0.2, hw, 40, 1, Math.PI * 0.05, Math.PI * 0.9), new THREE.MeshBasicMaterial({ color: 0x9ff2e6, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    ring.position.set(x, (a.y + b.y) / 2 + 0.3, -s); ring.rotation.y = -dir; g.add(ring);
    return add({ kind: 'gate', s, x, hw, mesh: g, ring, n: ++gateN, last });
  }
  function poppy(s, x, y = null) {
    const g = new THREE.Group(), f = new THREE.Mesh(GEO.poppy, M.poppy); f.position.y = 0; g.add(f);
    const gl = new THREE.Sprite(M.glow); gl.scale.setScalar(1.6); g.add(gl);
    const gy = y == null ? ground(x, s) + 1.1 : y; g.position.set(x, gy, -s);
    return add({ kind: 'poppy', s, x, y: gy, r: 1.7, mesh: g, flower: f, ph: r() * TAU });
  }
  function rock(s, x, sc) {
    const m = new THREE.Mesh(GEO.rocks[Math.floor(r() * 4)], M.rock); m.scale.setScalar(sc); atGround(m, x, s, -0.2 * sc); m.rotation.y = r() * TAU; m.castShadow = m.receiveShadow = true;
    return add({ kind: 'rock', s, x, r: sc * 1.05, h: sc * 0.8, mesh: m });
  }
  function tree(s, x) {
    const m = new THREE.Mesh(GEO.tree, M.tree), sc = 0.7 + r() * 0.5; m.scale.set(sc, sc, sc); atGround(m, x, s, -0.3); m.rotation.y = r() * TAU; m.castShadow = true;
    return add({ kind: 'tree', s, x, r: 0.75, h: 9, mesh: m });
  }
  function log(s, x0, x1) {
    const m = new THREE.Mesh(GEO.log, M.log), L = Math.abs(x1 - x0), mx = (x0 + x1) / 2;
    m.scale.set(L, 1, 1); const he = (H(x0, s) + H(x1, s)) / 2, hm = H(mx, s); m.position.set(mx, he - (he - hm) * 0.75 + 0.2, -s); m.rotation.z = Math.atan2(H(Math.max(x0, x1), s) - H(Math.min(x0, x1), s), L); m.castShadow = m.receiveShadow = true;
    return add({ kind: 'log', s, x0: Math.min(x0, x1), x1: Math.max(x0, x1), x: mx, h: 0.6, mesh: m });
  }
  function yak(s, x, dir) {
    const g = new THREE.Group(), body = new THREE.Mesh(GEO.yak, M.yak); body.castShadow = true; g.add(body);
    const legs = [];
    for (const [lx, lz] of [[-0.35, 0.75], [0.35, 0.75], [-0.35, -0.75], [0.35, -0.75]]) { const l = new THREE.Mesh(GEO.leg, M.yak); l.position.set(lx, 0.98, lz); g.add(l); legs.push(l) }
    g.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; atGround(g, x, s);
    return add({ kind: 'yak', s, x, dir, r: 1.5, h: 2.2, mesh: g, legs, sp: 1.1 + r() * 0.7, ph: r() * TAU });
  }
  function kicker(s, off) {
    const x0 = cx(s) + off, R = { s0: s, x0, L: 8.5, h: 2.2 + r() * 0.8, w: 4.2 };
    ramps.push(R);
    // mesh follows ground() exactly; the edges tuck under the snow
    const NX = 14, NS = 18, pos = [], uv = [], idx = [];
    const xa = x0 - R.w - 1.4, xb = x0 + R.w + 1.4;
    for (let j = 0; j <= NS; j++) {
      const ds = j <= 14 ? j / 14 * R.L : R.L + (j - 14) / 4 * 1.7, ss = s + ds;
      for (let i = 0; i <= NX; i++) {
        const x = xa + (xb - xa) * i / NX, edge = i === 0 || i === NX || j === 0 || j === NS;
        pos.push(x, ground(x, ss) + (edge ? -0.35 : 0.04), -ss); uv.push(x / 9, ss / 9);
      }
    }
    for (let j = 0; j < NS; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, b, c, b, d, c) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, M.ramp); m.receiveShadow = m.castShadow = true;
    // marker flags at the lip
    const grp = new THREE.Group(); grp.add(m);
    for (const sd of [-1, 1]) { const p = new THREE.Mesh(GEO.poleB, M.pole); p.scale.set(1, 0.45, 1); const xx = x0 + sd * (R.w + 0.6); p.position.set(xx, ground(xx, s + R.L), -(s + R.L)); grp.add(p) }
    add({ kind: 'kicker', s, x: x0, mesh: grp, R });
    // poppies along the flight
    const v = 24, vy = v * (R.h / R.L) * 1.6 + 2.5;
    for (let i = 1; i <= 4; i++) { const t = i * 0.28, ss = s + R.L + v * t; poppy(ss, x0 + (cx(ss) - cx(s + R.L)) * 0.3, ground(x0, s + R.L) + vy * t - 4.9 * t * t + 1.0 - (H(x0, s + R.L) - H(x0, ss)) * 0) }
    return R.L + 30;
  }

  // what comes next, getting busier the further you go
  function spawn() {
    const s = nextS, lvl = diff != null ? diff : clamp(s / 3000, 0, 1), W = halfW(s);
    if (len < Infinity && s > len - 140) { finishLine(len); nextS = Infinity; return }
    // which feature comes next: weighted by the level's mix
    let pick = r() * MIX.reduce((a, b) => a + b, 0), kind = 0;
    while (kind < MIX.length - 1 && pick >= MIX[kind]) { pick -= MIX[kind]; kind++ }
    let used = 60;
    if (kind === 0) { // slalom: gates swinging side to side
      const n = 3 + Math.floor(r() * 3), side = r() < 0.5 ? -1 : 1, gap = 52 - lvl * 8;
      for (let i = 0; i < n; i++) gate(s + i * gap, side * (i % 2 ? -1 : 1) * (4 + r() * (3 + lvl * 4)));
      used = n * gap + 20;
    } else if (kind === 1) { // a line of poppies on a carving curve
      const A = 6 + r() * 10, ph = r() * TAU, n = 8;
      for (let i = 0; i < n; i++) { const ss = s + i * 7; poppy(ss, cx(ss) + A * Math.sin(ph + i * 0.5)) }
      if (r() < 0.4 + lvl * 0.4) rock(s + 30, cx(s + 30) - A * Math.sin(ph + 2.1), 1.1 + r());
      used = 70;
    } else if (kind === 2) { used = kicker(s, (r() - 0.5) * 14) }
    else if (kind === 3) { // rock garden
      const n = 3 + Math.floor(r() * (3 + lvl * 4));
      for (let i = 0; i < n; i++) { const ss = s + r() * 40; rock(ss, cx(ss) + (r() - 0.5) * W * 1.6, 0.8 + r() * 1.4) }
      used = 55;
    } else if (kind === 4) { // fallen log across one side: go round it or hop over
      const side = r() < 0.5 ? -1 : 1, c = cx(s);
      log(s, c + side * (W + 2), c + side * (W + 2) - side * (W * (0.9 + r() * 0.5)));
      poppy(s, c + side * W * 0.45, ground(c, s) + 2.4);
      used = 50;
    } else if (kind === 5) { // yaks crossing
      const n = 1 + Math.floor(r() * (1.5 + lvl * 2)), dir = r() < 0.5 ? -1 : 1;
      for (let i = 0; i < n; i++) { const ss = s + i * 3.2 + r() * 2; yak(ss, cx(ss) - dir * (W * 0.9) + dir * (i * 3 + r() * 8), dir) }
      used = 55;
    } else { // a little island of trees in the middle
      const off = (r() - 0.5) * 12, n = 3 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) { const ss = s + r() * 14; tree(ss, cx(ss) + off + (r() - 0.5) * 7) }
      used = 45;
    }
    nextS = s + used * (1.05 - lvl * 0.25) + 10 + (gapAdd || 0);
  }

  return {
    things,
    reset(seed, m, length, opts = {}) {
      MIX = opts.mix || MIX0; diff = opts.diff != null ? opts.diff : null; gapAdd = opts.gap || 0;
      for (const t of things) if (t.mesh) { scene.remove(t.mesh); t.mesh.traverse(o => { if (o.geometry && o.geometry !== GEO.tree && !Object.values(GEO).includes(o.geometry) && !GEO.rocks.includes(o.geometry)) o.geometry.dispose() }) }
      things.length = 0; ramps.length = 0; r = rng(seed); nextS = 70; gateN = 0; mode = m; len = length || Infinity;
    },
    // keep features generated up to s + ahead and drop ones well behind
    update(s, ahead = 480) {
      while (nextS < s + ahead) spawn();
      for (let i = things.length - 1; i >= 0; i--) {
        const t = things[i]; if (t.s > s - 30) continue;
        if (t.mesh) { scene.remove(t.mesh); t.mesh.traverse(o => { if (o.geometry && !Object.values(GEO).includes(o.geometry) && !GEO.rocks.includes(o.geometry)) o.geometry.dispose() }) }
        if (t.R) ramps.splice(ramps.indexOf(t.R), 1);
        things.splice(i, 1);
      }
    },
    animate(dt, time) {
      for (const t of things) {
        if (t.kind === 'poppy' && t.mesh.visible) { t.flower.rotation.z = time * 1.4 + t.ph; t.mesh.position.y = t.y + Math.sin(time * 2.2 + t.ph) * 0.12 }
        else if (t.kind === 'yak') {
          const W = halfW(t.s), c = cx(t.s);
          t.x += t.dir * t.sp * dt; if (Math.abs(t.x - c) > W + 12) { t.dir = -t.dir; t.mesh.rotation.y = t.dir > 0 ? Math.PI / 2 : -Math.PI / 2 }
          t.mesh.position.set(t.x, H(t.x, t.s), -t.s); t.ph += dt * t.sp * 4.5;
          t.legs.forEach((l, i) => l.rotation.x = Math.sin(t.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.45);
        } else if (t.kind === 'gate' && t.ring.material.opacity > 0) { t.ring.material.opacity = Math.max(0, t.ring.material.opacity - dt * 1.4); t.ring.scale.setScalar(1 + (0.8 - t.ring.material.opacity) * 0.3) }
      }
    },
    totalGates: () => gateN,
  };
}
