// Sea life: fish schools (instanced, swimming in the vertex shader), a humpback whale, manta rays,
// sea turtles and jellyfish. All shaded with the shared underwater look.
import * as THREE from 'three';
import { underwater, U, GLSL_COMMON, GLSL_FOG } from './uw.js?v=3';
import { rng, clamp, lerp } from './noise.js?v=3';

// smooth normals for a non-indexed mesh: average face normals of vertices that share a position (and fin flag)
export function smoothNormals(g) {
  const p = g.attributes.position.array, n = p.length / 3, fin = g.attributes.aFin ? g.attributes.aFin.array : null;
  const nor = new Float32Array(n * 3), map = new Map(), keys = new Array(n);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < n; i++) keys[i] = `${Math.round(p[i * 3] * 1000)},${Math.round(p[i * 3 + 1] * 1000)},${Math.round(p[i * 3 + 2] * 1000)},${fin ? fin[i] : 0}`;
  for (let i = 0; i < n; i += 3) {
    a.fromArray(p, i * 3); b.fromArray(p, i * 3 + 3); c.fromArray(p, i * 3 + 6);
    const fnm = b.sub(a).cross(c.sub(a)); // area weighted
    for (let k = 0; k < 3; k++) { const key = keys[i + k]; let acc = map.get(key); if (!acc) { acc = [0, 0, 0]; map.set(key, acc) } acc[0] += fnm.x; acc[1] += fnm.y; acc[2] += fnm.z }
  }
  for (let i = 0; i < n; i++) { const acc = map.get(keys[i]); const l = Math.hypot(acc[0], acc[1], acc[2]); if (l < 1e-9) { nor[i * 3 + 1] = 1; continue } nor[i * 3] = acc[0] / l; nor[i * 3 + 1] = acc[1] / l; nor[i * 3 + 2] = acc[2] / l }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}

// ---------- fish body generator
// Local frame: nose toward +z, back toward +y. Attributes: aS (0 nose .. 1 tail tip), aFin (0 body, 1 tail, 2 dorsal/anal, 3 pectoral).
export function fishGeo({ len = 1, h = 0.32, w = 0.12, seg = 22, rad = 12, tailH = 0.3, dorsal = 0.18, anal = 0.1, pect = 0.12, fork = 0.6, bodyEnd = 0.84, blunt = 0.6, belly = 1.0, vertical = false, profile = null } = {}) {
  const P = [], N = [], UV = [], S = [], F = [];
  const env = profile || (t => { const e = Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), blunt)), 0.75); return Math.max(e, t > 0.5 ? 0.09 : 0.02) });
  const ring = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, s = t * bodyEnd, e = env(t);
    const z = len / 2 - s * len, r = [];
    for (let j = 0; j <= rad; j++) {
      const a = j / rad * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const yy = sa * h * e * (sa < 0 ? belly : 1) / 2, xx = ca * w * e / 2;
      r.push([xx, yy, z, s, sa]);
    }
    ring.push(r);
  }
  const push = (p, s, f, v, u) => { P.push(p[0], p[1], p[2]); S.push(s); F.push(f); UV.push(u ?? s, v) };
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) {
    const a = ring[i][j], b = ring[i + 1][j], c = ring[i + 1][j + 1], d = ring[i][j + 1];
    for (const q of [a, b, c, a, c, d]) push(q, q[3], 0, q[4]);
  }
  // flat fin helper: polygon given as list of [s, y] in side view, centred x=0, double sided
  const fin = (pts, f, x = 0, thick = 0.004 * len) => {
    const tri = [];
    for (let k = 1; k < pts.length - 1; k++) tri.push(pts[0], pts[k], pts[k + 1]);
    for (const sideSign of [1, -1]) {
      const order = sideSign > 0 ? tri : tri.slice().reverse();
      for (const [s, y, xo] of order) push([x + (xo || 0) + sideSign * thick, y, len / 2 - s * len], s, f, y / (h / 2));
    }
  };
  const ph = h * env(1) / 2;
  if (!vertical) {
    // caudal fin (forked)
    fin([[bodyEnd - 0.02, ph], [1.0, tailH * h * 1.25], [1.0 - 0.08 * fork, 0], [1.0, -tailH * h * 1.25], [bodyEnd - 0.02, -ph]], 1);
    if (dorsal > 0) fin([[0.28, h * 0.45], [0.42, h * (0.5 + dorsal)], [0.66, h * 0.36], [0.66, h * 0.2], [0.3, h * 0.38]], 2);
    if (anal > 0) fin([[0.55, -h * 0.3], [0.62, -h * (0.35 + anal)], [0.76, -h * 0.14], [0.76, -h * 0.05]], 2);
  }
  if (pect > 0) for (const sx of [1, -1]) {
    const x0 = sx * w * 0.45, s0 = 0.25, y0 = -h * 0.1;
    const tip = [s0 + pect * 1.1, y0 - pect * h * 1.2];
    const tri = [[s0, y0, x0], [tip[0], tip[1], x0 + sx * pect * len * 0.6], [s0 + pect * 0.5, y0 - h * 0.05, x0]];
    for (const order of [tri, tri.slice().reverse()]) for (const [s, y, x] of order) push([x, y, len / 2 - s * len], s, 3, -0.3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1));
  g.setAttribute('aFin', new THREE.Float32BufferAttribute(F, 1));
  smoothNormals(g);
  g.computeBoundingSphere(); g.boundingSphere.radius *= 1.5;
  return g;
}

// colour patterns: vUv.x = s (0 nose..1 tail), vUv.y = -1 belly .. 1 back; vFin; vLP local pos
const PAT = {
  sardine: `vec3 top = vec3(0.06, 0.16, 0.2), side = vec3(0.72, 0.78, 0.8), bel = vec3(0.92, 0.94, 0.95);
    c = mix(side, top, smoothstep(0.15, 0.6, v)); c = mix(c, bel, smoothstep(-0.2, -0.7, v));
    c *= 1.0 - 0.5 * smoothstep(0.02, 0.0, abs(v - 0.28)) * step(0.2, s);
    if (vFin > 0.5) c = vec3(0.5, 0.55, 0.55);`,
  bluetang: `c = vec3(0.04, 0.22, 0.85);
    float band = smoothstep(0.12, 0.05, abs(v - 0.35 - 0.35 * sin(s * 3.14 * 1.1 - 0.4))) * step(0.15, s) * step(s, 0.8);
    c = mix(c, vec3(0.01, 0.01, 0.03), band);
    if (vFin > 0.5 && vFin < 1.5) c = vec3(0.95, 0.8, 0.08);
    if (vFin > 1.5 && vFin < 2.5) c = mix(vec3(0.02, 0.05, 0.25), vec3(0.03, 0.2, 0.8), 0.5);
    if (vFin > 2.5) c = vec3(0.95, 0.78, 0.1);`,
  yellowtang: `c = vec3(0.98, 0.78, 0.04) * (0.85 + 0.15 * v);
    if (vFin > 0.5) c = vec3(0.95, 0.72, 0.03);`,
  butterfly: `c = mix(vec3(0.95, 0.93, 0.85), vec3(0.98, 0.8, 0.1), smoothstep(0.3, 0.7, s));
    float l = smoothstep(0.08, 0.0, abs(fract((s * 7.0 + v * 2.0)) - 0.5) - 0.38); c *= 1.0 - 0.45 * l * step(s, 0.7);
    c = mix(c, vec3(0.02), smoothstep(0.03, 0.0, abs(s - 0.13) - 0.025));
    if (vFin > 0.5) c = vec3(0.98, 0.82, 0.12);
    if (vFin > 2.5) c = vec3(0.98, 0.95, 0.85);`,
  clown: `c = vec3(0.98, 0.42, 0.06);
    float b = smoothstep(0.035, 0.02, abs(s - 0.2)) + smoothstep(0.045, 0.03, abs(s - 0.5)) + smoothstep(0.03, 0.02, abs(s - 0.8));
    float e = smoothstep(0.05, 0.035, abs(s - 0.2)) + smoothstep(0.06, 0.045, abs(s - 0.5)) + smoothstep(0.042, 0.03, abs(s - 0.8));
    c = mix(c, vec3(0.03), clamp(e - b, 0.0, 1.0)); c = mix(c, vec3(0.97), clamp(b, 0.0, 1.0));
    if (vFin > 0.5) c = mix(vec3(0.98, 0.42, 0.06), vec3(0.05), 0.35);`,
  snapper: `c = mix(vec3(0.98, 0.82, 0.18), vec3(0.95, 0.95, 0.9), smoothstep(-0.1, -0.6, v));
    float st = step(-0.2, v) * smoothstep(0.06, 0.03, abs(fract(v * 2.2 + 0.1) - 0.5) - 0.44);
    c = mix(c, vec3(0.15, 0.45, 0.95), st * step(0.08, s) * step(s, 0.85));
    if (vFin > 0.5) c = vec3(0.98, 0.85, 0.2);`,
  parrot: `vec2 q = vec2(s * 22.0, v * 7.0); vec2 f = fract(q + vec2(0.0, floor(q.x) * 0.5)) - 0.5;
    float edge = smoothstep(0.32, 0.48, max(abs(f.x), abs(f.y)));
    c = mix(vec3(0.1, 0.62, 0.52), vec3(0.85, 0.42, 0.6), edge * 0.8);
    c = mix(c, vec3(0.2, 0.75, 0.85), smoothstep(-0.2, -0.8, v) * 0.5);
    if (vFin > 0.5) c = mix(vec3(0.15, 0.55, 0.75), vec3(0.9, 0.5, 0.6), 0.3);`,
};

function fishMat(species, env, vertical = false, extra = {}) {
  const metal = species === 'sardine' ? 0.85 : species === 'snapper' ? 0.35 : 0.12;
  const rough = species === 'sardine' ? 0.28 : 0.45;
  const m = new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal, envMap: env, envMapIntensity: species === 'sardine' ? 1.6 : 0.8, side: THREE.DoubleSide });
  return underwater(m, {
    key: 'fish-' + species, caustic: 0.8,
    uniforms: { uLen: { value: 1 }, uFreq: { value: 9 }, uAmp: { value: 0.09 }, uEye: { value: new THREE.Vector3(0.38, 0.06, 0.035) }, ...extra },
    vertexHead: `attribute float aS; attribute float aFin; attribute float iPhase; attribute float iFreq; varying float vFin; varying vec3 vLP; varying vec2 vFUv; uniform float uLen; uniform float uFreq; uniform float uAmp;`,
    vertex: `
      vLP = position; vFin = aFin; vFUv = uv;
      float sw = aS;
      float ph = uTime * uFreq * iFreq + iPhase - sw * 5.5;
      float amp = uAmp * (0.12 + sw * sw * 1.3) * uLen;
      transformed.x += sin(ph) * amp;
      if (aFin > 2.5) { transformed.y += sin(uTime * 7.0 * iFreq + iPhase) * 0.03 * uLen * abs(position.x) / max(uLen * 0.1, 1e-3); }`,
    fragHead: `varying float vFin; varying vec3 vLP; varying vec2 vFUv; uniform vec3 uEye; uniform float uLen;`,
    color: `{
      float s = vFUv.x, v = vFUv.y; vec3 c = vec3(1.0);
      ${PAT[species]}
      // scales: a faint lattice that catches the light
      vec2 sq = vec2(s * 40.0, v * 12.0); vec2 sf = fract(sq + vec2(0.0, floor(sq.x) * 0.5)) - 0.5;
      if (vFin < 0.5) c *= 0.93 + 0.07 * smoothstep(0.5, 0.25, length(sf));
      // eye
      float ed = length(vec2(vLP.z - uEye.x * uLen, vLP.y - uEye.y * uLen));
      float er = uEye.z * uLen;
      if (vFin < 0.5 && abs(vLP.x) > 0.0) {
        c = mix(c, vec3(0.75, 0.7, 0.5), smoothstep(er * 1.25, er * 1.05, ed));
        c = mix(c, vec3(0.0), smoothstep(er * 0.85, er * 0.7, ed));
      }
      diffuseColor.rgb = c;
    }`,
  });
}

// ---------- schools
const SPECIES = {
  sardine: { geo: { len: 1, h: 0.2, w: 0.11, tailH: 0.35, dorsal: 0.12, anal: 0.06, pect: 0.07, blunt: 0.75 }, size: [0.22, 0.3], speed: 3.2, freq: 13 },
  bluetang: { geo: { len: 1, h: 0.5, w: 0.13, tailH: 0.26, dorsal: 0.12, anal: 0.16, pect: 0.13, fork: 0.25, blunt: 0.5 }, size: [0.25, 0.32], speed: 1.4, freq: 7 },
  yellowtang: { geo: { len: 1, h: 0.62, w: 0.12, tailH: 0.22, dorsal: 0.18, anal: 0.2, pect: 0.12, fork: 0.1, blunt: 0.45 }, size: [0.18, 0.24], speed: 1.2, freq: 7 },
  butterfly: { geo: { len: 1, h: 0.66, w: 0.1, tailH: 0.18, dorsal: 0.2, anal: 0.2, pect: 0.1, fork: 0.0, blunt: 0.42 }, size: [0.16, 0.22], speed: 1.1, freq: 6 },
  clown: { geo: { len: 1, h: 0.42, w: 0.16, tailH: 0.22, dorsal: 0.16, anal: 0.12, pect: 0.12, fork: 0.1, blunt: 0.55 }, size: [0.09, 0.12], speed: 0.8, freq: 8 },
  snapper: { geo: { len: 1, h: 0.34, w: 0.13, tailH: 0.3, dorsal: 0.14, anal: 0.1, pect: 0.1, fork: 0.5, blunt: 0.6 }, size: [0.35, 0.45], speed: 1.6, freq: 7 },
  parrot: { geo: { len: 1, h: 0.36, w: 0.16, tailH: 0.26, dorsal: 0.08, anal: 0.06, pect: 0.13, fork: 0.15, blunt: 0.5 }, size: [0.55, 0.8], speed: 1.3, freq: 5 },
};

const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _fwd = new THREE.Vector3(0, 0, 1), _e = new THREE.Euler();
export class School {
  // kind 'school' = tight moving shoal around a wandering centre; 'reef' = loose group loitering near an anchor
  constructor(scene, species, n, env, kind = 'reef', seed = 1) {
    const sp = SPECIES[species]; this.sp = sp; this.kind = kind; this.kindName = species; this.n = n; this.R = rng(seed);
    const geo = fishGeo({ ...sp.geo, seg: species === 'sardine' ? 14 : 20, rad: species === 'sardine' ? 8 : 10 });
    const ph = new Float32Array(n), fr = new Float32Array(n);
    for (let i = 0; i < n; i++) { ph[i] = this.R() * 6.28; fr[i] = 0.85 + this.R() * 0.3 }
    geo.setAttribute('iPhase', new THREE.InstancedBufferAttribute(ph, 1));
    geo.setAttribute('iFreq', new THREE.InstancedBufferAttribute(fr, 1));
    this.mat = fishMat(species, env);
    this.mat.userData.freq = sp.freq;
    const prev = this.mat.onBeforeCompile;
    this.mat.onBeforeCompile = (sh, r) => { prev(sh, r); sh.uniforms.uFreq.value = sp.freq };
    this.mesh = new THREE.InstancedMesh(geo, this.mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.mesh);
    this.f = [];
    for (let i = 0; i < n; i++) {
      const size = sp.size[0] + this.R() * (sp.size[1] - sp.size[0]);
      this.f.push({ p: new THREE.Vector3(), v: new THREE.Vector3(0, 0, -1), off: new THREE.Vector3((this.R() - 0.5), (this.R() - 0.5) * 0.6, (this.R() - 0.5)).multiplyScalar(kind === 'school' ? 1 : 1), size, wob: this.R() * 100 });
    }
    this.c = new THREE.Vector3(); this.cv = new THREE.Vector3(0, 0, -1); this.anchor = new THREE.Vector3();
    this.radius = kind === 'school' ? Math.cbrt(n) * 0.55 : 3.5;
    this.t = 0; this.scared = 0;
  }
  place(anchor) {
    this.anchor.copy(anchor); this.c.copy(anchor);
    for (const f of this.f) f.p.copy(anchor).addScaledVector(f.off, this.radius * 2);
  }
  update(dt, t, player) {
    this.t += dt;
    const sp = this.sp, R = this.radius;
    // centre: schools cruise in a slow loop around the anchor, reef fish hover at it
    if (this.kind === 'school') {
      const a = t * 0.12 + this.anchor.x;
      _v.set(this.anchor.x + Math.sin(a) * 9, this.anchor.y + Math.sin(a * 1.7) * 1.5, this.anchor.z + Math.cos(a * 0.8) * 9);
      this.cv.lerp(_v.sub(this.c).normalize().multiplyScalar(sp.speed), dt * 0.8);
      this.c.addScaledVector(this.cv, dt);
    } else this.c.copy(this.anchor);
    const pp = player.pos;
    let near = 0;
    for (let i = 0; i < this.n; i++) {
      const f = this.f[i];
      // target spot in the shoal (it breathes and swirls)
      const sw = t * 0.3 + f.wob;
      _v.set(f.off.x * R * (1 + 0.2 * Math.sin(sw)), f.off.y * R, f.off.z * R * (1 + 0.2 * Math.cos(sw * 1.3)));
      if (this.kind === 'reef') _v.add(_s.set(Math.sin(sw * 0.7) * 1.2, Math.sin(sw * 1.1) * 0.4, Math.cos(sw * 0.6) * 1.2));
      _v.add(this.c);
      const steer = _v.sub(f.p);
      const dist = steer.length();
      const want = sp.speed * (this.kind === 'reef' ? clamp(dist * 0.5, 0.25, 1.4) : clamp(0.6 + dist * 0.3, 0.6, 2.2));
      steer.normalize().multiplyScalar(want);
      // flee the diver
      const dx = f.p.x - pp.x, dy = f.p.y - pp.y, dz = f.p.z - pp.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 36) { const k = (6 - Math.sqrt(d2)) * 1.6; steer.x += dx * k; steer.y += dy * k * 0.6; steer.z += dz * k; near++ }
      f.v.lerp(steer, clamp(dt * (this.kind === 'school' ? 2.2 : 1.5), 0, 1));
      f.p.addScaledVector(f.v, dt);
      // orient along velocity (bank slightly)
      const sp2 = f.v.length();
      if (sp2 > 0.05) {
        _v.copy(f.v).divideScalar(sp2);
        _q.setFromUnitVectors(_fwd, _v);
      }
      _s.setScalar(f.size);
      _m.compose(f.p, _q, _s);
      this.mesh.setMatrixAt(i, _m);
    }
    this.scared = near / this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.parent && this.mesh.parent.remove(this.mesh); this.mesh.geometry.dispose(); this.mat.dispose() }
}

// ---------- humpback whale
export function makeWhale(env) {
  const L = 14;
  const prof = [[0, 0.12], [0.04, 0.42], [0.12, 0.68], [0.25, 0.9], [0.38, 1], [0.5, 0.93], [0.62, 0.74], [0.74, 0.5], [0.86, 0.26], [0.95, 0.13], [1, 0.1]];
  const pf = t => { for (let k = 1; k < prof.length; k++) if (t <= prof[k][0]) { const a = prof[k - 1], b = prof[k], f = (t - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * (f * f * (3 - 2 * f)) } return 0.1 };
  const geo = fishGeo({ len: L, h: 0.19 * L, w: 0.2 * L, seg: 64, rad: 24, tailH: 0, dorsal: 0, anal: 0, pect: 0, bodyEnd: 0.9, belly: 1.2, vertical: true, profile: pf });
  // flukes (horizontal) and long pectoral fins, built as flat shapes with aFin flags
  const extra = [];
  const pushFlat = (pts, f, yOff = 0, thick = 0.05) => {
    const tri = []; for (let k = 1; k < pts.length - 1; k++) tri.push(pts[0], pts[k], pts[k + 1]);
    for (const sgn of [1, -1]) for (const [x, z, s, y] of (sgn > 0 ? tri : tri.slice().reverse())) extra.push([x, (y || 0) + yOff + sgn * thick, z, s, f]);
  };
  const zs = s => L / 2 - s * L;
  // flukes: wide crescent with a notch
  const fl = [];
  for (let k = 0; k <= 12; k++) {
    const a = k / 12, x = (a - 0.5) * 2;
    fl.push([x * 2.4, zs(0.97 + 0.07 * Math.abs(x) - 0.02 * (1 - Math.abs(x))), 0.97 + 0.03 * Math.abs(x)]);
  }
  const fluke = [[0, zs(0.88), 0.88], ...fl.slice(0, 7).reverse().map(p => p), [0, zs(0.88), 0.88]];
  // build as fan from root for each half
  for (const half of [fl.slice(0, 7), fl.slice(6)]) {
    for (let k = 0; k < half.length - 1; k++) pushFlat([[0, zs(0.885), 0.885], half[k], half[k + 1]], 1, 0, 0.06);
  }
  // small dorsal hump
  pushFlat([[0, zs(0.62), 0.62, 1.05], [0, zs(0.68), 0.68, 1.5], [0, zs(0.72), 0.72, 1.0]].map(p => [0.0, p[1], p[2], p[3]]).map(([x, z, s2, y]) => [x, z, s2, y]), 2, 0, 0.0);
  // pectoral fins: long, narrow, with a knobbly leading edge, swept back and down
  for (const sx of [1, -1]) {
    const root = [sx * 1.1, zs(0.3)], pts = [];
    const n = 10;
    for (let k = 0; k <= n; k++) { const a = k / n; pts.push([sx * (1.0 + a * 4.4), zs(0.27 + a * 0.165) + Math.abs(Math.sin(a * 30)) * 0.09 * (1 - a * 0.5), 0.3, -1.0 - a * 1.9]) }
    for (let k = n; k >= 0; k--) { const a = k / n; pts.push([sx * (1.0 + a * 4.3), zs(0.37 + a * 0.07 - a * a * 0.01), 0.3, -1.05 - a * 1.9]) }
    for (let k = 1; k < pts.length - 2; k++) {
      const a = pts[k], b = pts[k + 1], c = pts[pts.length - 1 - k], d = pts[pts.length - 2 - k];
      if (k >= n) break;
      pushFlat([a, b, d, c], 3, 0, 0.07);
    }
  }
  const base = geo.attributes.position.count;
  const P = new Float32Array((base + extra.length) * 3), S = new Float32Array(base + extra.length), F = new Float32Array(base + extra.length), UV = new Float32Array((base + extra.length) * 2);
  P.set(geo.attributes.position.array); S.set(geo.attributes.aS.array); F.set(geo.attributes.aFin.array); UV.set(geo.attributes.uv.array);
  extra.forEach((e, k) => { const i = base + k; P[i * 3] = e[0]; P[i * 3 + 1] = e[1]; P[i * 3 + 2] = e[2]; S[i] = e[3]; F[i] = e[4]; UV[i * 2] = e[3]; UV[i * 2 + 1] = e[1] > 0 ? 1 : -1 });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1)); g.setAttribute('aFin', new THREE.BufferAttribute(F, 1)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  // squash the head flatter and lower jaw line
  const p = g.attributes.position;
  for (let i = 0; i < base; i++) {
    const s = S[i]; let y = p.getY(i), x = p.getX(i);
    if (s < 0.3) { const k = 1 - (0.3 - s) / 0.3; y *= 0.7 + 0.3 * k; if (y > 0) y *= 0.85 + 0.15 * k }
    p.setY(i, y - (s < 0.5 ? (0.5 - s) * 0.6 : 0)); p.setX(i, x);
  }
  smoothNormals(g); g.computeBoundingSphere(); g.boundingSphere.radius = L;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05, envMap: env, envMapIntensity: 0.6, side: THREE.DoubleSide });
  underwater(m, {
    key: 'whale', caustic: 0.8, bump: 1.0,
    uniforms: { uSwim: { value: 0 } },
    vertexHead: 'attribute float aS; attribute float aFin; varying float vFin; varying vec3 vLP; varying float vS; uniform float uSwim;',
    vertex: `vLP = position; vFin = aFin; vS = aS;
      float sw = aS;
      float ph = uSwim - sw * 3.0;
      transformed.y += sin(ph) * (0.05 + sw * sw * 1.1) * 0.9;
      if (aFin > 2.5) { float a = abs(position.x) - 1.0; transformed.y += sin(uSwim * 0.5 + 1.0) * a * 0.18; }`,
    fragHead: 'varying float vFin; varying vec3 vLP; varying float vS;',
    color: `{
      float s = vS; vec3 n0 = normalize(vLP + vec3(0.0, 0.0, 0.0));
      float side = vLP.y / (1.4 + 1.2 * sin(3.14159 * clamp(s / 0.9, 0.0, 1.0)));
      vec3 dark = vec3(0.045, 0.05, 0.058), pale = vec3(0.72, 0.74, 0.74);
      float mott = 0.5 + 0.5 * sin(vLP.x * 3.1 + sin(vLP.z * 1.7) * 2.0) * sin(vLP.z * 2.3 + vLP.y * 2.0);
      float bellyMask = smoothstep(-0.05, -0.5, side + 0.25 * (mott - 0.5));
      vec3 c = mix(dark, pale, bellyMask);
      // throat grooves
      if (s < 0.48 && side < -0.15) { float gr = smoothstep(0.35, 0.5, abs(fract(vLP.x * 3.4) - 0.5)); c *= 0.6 + 0.4 * gr; }
      // tubercle bumps on the head
      if (s < 0.2 && side > 0.0) { vec2 q = fract(vLP.xz * 1.6) - 0.5; c += 0.08 * smoothstep(0.14, 0.05, length(q)); }
      // scars and barnacles
      c += 0.05 * smoothstep(0.92, 1.0, mott) * step(0.0, side);
      if (vFin > 2.5) { float under = gl_FrontFacing ? 1.0 : 0.0; c = mix(dark * 1.3, pale * 0.9, clamp(0.15 + 0.5 * smoothstep(0.4, 0.7, mott) * (1.0 - under) + under * 0.7, 0.0, 1.0)); }
      if (vFin > 0.5 && vFin < 1.5) { c = mix(dark, pale * 0.8, smoothstep(0.55, 0.8, mott) * 0.5); }
      // mouth line
      if (s < 0.3 && vFin < 0.5) c *= 1.0 - 0.6 * smoothstep(0.08, 0.0, abs(side + 0.05 - s * 0.5));
      uwBump = mott * 0.02;
      diffuseColor.rgb = c;
    }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.userData.len = L;
  return mesh;
}

// ---------- manta ray
export function makeManta(env) {
  const nu = 24, nv = 14, W = 2.4, Lh = 1.25;
  const pos = [], uvs = [];
  const shape = (u, v) => { // u -1..1 across the span, v 0 (trailing edge) .. 1 (leading edge)
    const ax = Math.abs(u);
    const lead = 1.0 - 1.15 * Math.pow(ax, 1.25), trail = -0.95 + 0.72 * Math.pow(ax, 0.75);
    const z = trail + (lead - trail) * v;
    const chord = Math.sin(Math.PI * v);
    const t = 0.24 * Math.pow(Math.max(0, 1 - ax), 1.8) * Math.pow(chord, 0.7) + 0.012 * chord;
    return [u * W, t, z * Lh];
  };
  for (const top of [1, -1]) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const quad = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]];
    const ord = top > 0 ? quad : [quad[0], quad[2], quad[1], quad[3], quad[5], quad[4]];
    for (const [a, b] of ord) {
      const u = a / nu * 2 - 1, v = b / nv; const p = shape(u, v);
      pos.push(p[0], p[1] * top * (top < 0 ? 0.5 : 1), p[2]); uvs.push(u, top * (0.02 + v * 0.98));
    }
  }
  // cephalic fins and tail
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  smoothNormals(g);
  const tail = new THREE.CylinderGeometry(0.005, 0.03, 1.6, 4); tail.rotateX(Math.PI / 2); tail.translate(0, 0, -Lh * 0.95 - 0.8);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, envMap: env, envMapIntensity: 0.5, side: THREE.DoubleSide });
  underwater(m, {
    key: 'manta', caustic: 0.8, uniforms: { uFlap: { value: 0 } },
    vertexHead: 'uniform float uFlap; varying vec2 vMU;',
    vertex: `vMU = uv; float au = abs(position.x) / ${W.toFixed(2)};
      float chordPh = (position.z / ${Lh.toFixed(2)}) * 0.6;
      transformed.y += sin(uFlap - au * 1.4 + chordPh) * pow(au, 1.6) * 0.75;
      transformed.y -= pow(au, 2.0) * 0.12;`,
    fragHead: 'varying vec2 vMU;',
    color: `{
      float top = step(0.0, vMU.y); float u = vMU.x, v = abs(vMU.y) * 2.0 - 1.0;
      vec3 c = mix(vec3(0.9, 0.9, 0.88), vec3(0.03, 0.035, 0.045), top);
      // white shoulder patches on top
      c = mix(c, vec3(0.42, 0.44, 0.44), top * smoothstep(0.2, 0.05, length(vec2(abs(u) - 0.2, v - 0.55) * vec2(1.0, 1.6))) * 0.8);
      c *= 0.85 + 0.3 * uwN3(vec3(u * 9.0, v * 9.0, 1.0));
      // belly spots
      float sp = smoothstep(0.06, 0.03, length(fract(vec2(u * 6.0, v * 4.0) + 0.37) - 0.5)) * (1.0 - top) * step(abs(u), 0.35);
      c *= 1.0 - 0.7 * sp;
      // gill slits
      c *= 1.0 - (1.0 - top) * 0.5 * step(abs(abs(u) - 0.12), 0.06) * step(0.0, v - 0.3) * step(fract(v * 12.0), 0.3);
      diffuseColor.rgb = c;
    }`,
  });
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(g, m));
  const tm = underwater(new THREE.MeshStandardMaterial({ color: 0x111316, roughness: 0.6 }), { key: 'mtail' });
  grp.add(new THREE.Mesh(tail, tm));
  // cephalic lobes
  for (const sx of [1, -1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.45), tm);
    c.position.set(sx * 0.3, -0.02, Lh * 1.0 + 0.12); c.rotation.y = sx * 0.12; grp.add(c);
  }
  grp.userData.mat = m;
  return grp;
}

// ---------- sea turtle
export function makeTurtle(env) {
  const grp = new THREE.Group();
  const shellG = new THREE.SphereGeometry(1, 32, 20);
  const sp = shellG.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    let x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i);
    y = y > 0 ? y * 0.34 : y * 0.12; z *= 1.25 - (z < 0 ? 0.25 * -z : 0); x *= 0.95 * (1 - 0.15 * Math.max(0, -z));
    sp.setXYZ(i, x * 0.55, y * 0.55, z * 0.55);
  }
  shellG.computeVertexNormals();
  const shellM = underwater(new THREE.MeshStandardMaterial({ roughness: 0.4, envMap: env, envMapIntensity: 0.6 }), {
    key: 'shell', bump: 1.0, vertexHead: 'varying vec3 vLP;', vertex: 'vLP = position;', fragHead: 'varying vec3 vLP;',
    color: `{
      vec3 p = vLP * 4.5; vec2 i = floor(p.xz), f = fract(p.xz); float f1 = 8.0, f2 = 8.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); vec2 o = 0.5 + 0.35 * sin(6.2831 * uwH22(i + g)); float d = length(g + o - f); if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; }
      float seam = smoothstep(0.02, 0.12, f2 - f1);
      vec3 c = mix(vec3(0.16, 0.09, 0.035), vec3(0.42, 0.27, 0.1), f1);
      c = mix(c, vec3(0.08, 0.05, 0.02), 0.55 * smoothstep(0.2, 0.9, sin(f1 * 16.0 + uwN3(vLP * 30.0) * 3.0)));
      c = mix(c, vec3(0.5, 0.38, 0.16), 0.35 * smoothstep(0.6, 0.9, uwN3(vLP * 12.0)));
      c *= mix(0.35, 1.0, seam);
      uwBump = seam * 0.02 + f1 * 0.01;
      if (vLP.y < 0.0) c = vec3(0.85, 0.78, 0.55);
      diffuseColor.rgb = c;
    }`,
  });
  grp.add(new THREE.Mesh(shellG, shellM));
  const skinM = underwater(new THREE.MeshStandardMaterial({ roughness: 0.6 }), {
    key: 'tskin', bump: 1.0, vertexHead: 'varying vec3 vLP;', vertex: 'vLP = position;', fragHead: 'varying vec3 vLP;',
    color: `{ vec2 q = vLP.xz * 22.0 + vLP.y * 9.0; vec2 f = fract(q) - 0.5; float e = smoothstep(0.32, 0.48, max(abs(f.x), abs(f.y)));
      vec3 c = mix(vec3(0.16, 0.12, 0.06), vec3(0.72, 0.66, 0.48), e * 0.8); diffuseColor.rgb = c; uwBump = (1.0 - e) * 0.004; }`,
  });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), skinM);
  head.scale.set(1, 0.8, 1.45); head.position.set(0, 0.02, 0.78); grp.add(head);
  const fl = [];
  const mkFlip = (len, wid, x, z, back) => {
    const g = new THREE.SphereGeometry(1, 14, 8); g.scale(len, 0.03, wid); g.translate(len * 0.9, 0, 0);
    const pv = g.attributes.position; for (let i = 0; i < pv.count; i++) pv.setZ(i, pv.getZ(i) - Math.pow(Math.max(0, pv.getX(i)) / (len * 1.9), 1.5) * len * (back ? 0.2 : 0.7));
    g.computeVertexNormals();
    const piv = new THREE.Group(); piv.position.set(x, -0.03, z);
    const mm = new THREE.Mesh(g, skinM); if (x < 0) { mm.scale.x = -1 }
    piv.add(mm); grp.add(piv); fl.push({ piv, side: Math.sign(x), back });
  };
  mkFlip(0.42, 0.12, 0.38, 0.4, false); mkFlip(0.42, 0.12, -0.38, 0.4, false);
  mkFlip(0.16, 0.08, 0.25, -0.5, true); mkFlip(0.16, 0.08, -0.25, -0.5, true);
  grp.userData.flip = (t) => {
    for (const f of fl) {
      const a = Math.sin(t * (f.back ? 1.2 : 1.2) + (f.back ? 1 : 0));
      f.piv.rotation.z = f.side * (f.back ? a * 0.2 : a * 0.75 - 0.1);
      f.piv.rotation.y = f.side * (f.back ? 0.5 : 0.2 + Math.cos(t * 1.2) * 0.3);
    }
    head.rotation.y = Math.sin(t * 0.3) * 0.15;
  };
  return grp;
}

// ---------- jellyfish (translucent, glowing)
export function makeJellyMat(color) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uCol: { value: new THREE.Color(color) }, uPulse: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform float uTime; uniform float uPulse; varying vec3 vN; varying vec3 vWP; varying vec3 vLP;
      void main(){ vec3 p = position; float r = length(p.xz); float k = 1.0 - 0.18 * sin(uPulse) * smoothstep(0.0, 0.5, -p.y + 0.5);
        p.xz *= k; p.y *= 1.0 + 0.1 * sin(uPulse); vLP = p;
        vec4 w = modelMatrix * vec4(p, 1.0); vWP = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GLSL_COMMON} ${GLSL_FOG} uniform vec3 uCol; varying vec3 vN; varying vec3 vWP; varying vec3 vLP;
      void main(){ vec3 V = normalize(cameraPosition - vWP); float fr = pow(1.0 - abs(dot(normalize(vN), V)), 2.0);
        float a = atan(vLP.z, vLP.x); float rib = 0.5 + 0.5 * cos(a * 8.0);
        float inner = smoothstep(0.25, 0.0, length(vLP.xz)) * 0.6;
        vec3 c = uCol * (fr * 1.4 + 0.12 + rib * 0.15 + inner) * uGlow;
        vec3 V2 = vWP - cameraPosition; float d = length(V2); c *= exp(-uExt * d * 1.2);
        gl_FragColor = vec4(c, 1.0); }`,
  });
}
export function makeJelly(mat, seed) {
  const R = rng(seed);
  const grp = new THREE.Group();
  const bell = new THREE.SphereGeometry(0.35, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const bp = bell.attributes.position; for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); bp.setY(i, y * 0.85 + (y < 0.1 ? Math.sin(Math.atan2(bp.getZ(i), bp.getX(i)) * 16) * 0.01 : 0)) }
  bell.computeVertexNormals();
  grp.add(new THREE.Mesh(bell, mat));
  // tentacles as thin strips
  const pts = [];
  for (let k = 0; k < 14; k++) {
    const a = k / 14 * Math.PI * 2, r = 0.28;
    const len = 1.2 + R() * 1.2;
    for (let j = 0; j < 12; j++) {
      const t0 = j / 12, t1 = (j + 1) / 12;
      pts.push(Math.cos(a) * r * (1 - t0 * 0.3), -t0 * len + 0.05, Math.sin(a) * r * (1 - t0 * 0.3));
      pts.push(Math.cos(a) * r * (1 - t1 * 0.3), -t1 * len + 0.05, Math.sin(a) * r * (1 - t1 * 0.3));
    }
  }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const tm = new THREE.ShaderMaterial({
    uniforms: { ...U, uCol: mat.uniforms.uCol, uPulse: mat.uniforms.uPulse, uSeed: { value: R() * 10 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime; uniform float uSeed; varying vec3 vWP; varying float vT;
      void main(){ vec3 p = position; vT = -p.y; p.x += sin(uTime * 1.3 + p.y * 2.5 + uSeed) * 0.12 * vT; p.z += cos(uTime * 1.1 + p.y * 2.0 + uSeed) * 0.12 * vT;
        vec4 w = modelMatrix * vec4(p, 1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GLSL_COMMON} uniform vec3 uCol; varying vec3 vWP; varying float vT;
      void main(){ vec3 c = uCol * 0.5 * exp(-vT * 0.8) * uGlow; float d = distance(vWP, cameraPosition); c *= exp(-uExt * d * 1.2); gl_FragColor = vec4(c, 1.0); }`,
  });
  grp.add(new THREE.LineSegments(tg, tm));
  return grp;
}
