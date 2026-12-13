// The reef: an endless winding route along -z through zones (coral garden, kelp forest, the drop-off
// where whales pass, a glowing night reef). Built in chunks of terrain with instanced corals and rocks.
import * as THREE from 'three';
import { underwater, U } from './uw.js?v=2';
import { fbm, vnoise, rng, smooth, clamp } from './noise.js?v=2';
import * as G from './geo.js?v=2';

export const CHUNK = 60;
// zone schedule along the route (distance = -z). Each zone is ZONE metres long.
export const ZONE = 700;
export const ZONES = ['garden', 'kelp', 'dropoff', 'garden', 'night', 'dropoff'];
export function zoneAt(d) { const i = Math.floor(Math.max(d, 0) / ZONE); return { name: ZONES[i % ZONES.length], i, f: (Math.max(d, 0) % ZONE) / ZONE } }
// weight (0..1) of a zone kind at distance d, with soft 80 m blends at the edges
export function zoneW(d, name) {
  const z = zoneAt(d), e = 80;
  const cur = z.name === name ? 1 : 0;
  const nxt = ZONES[(z.i + 1) % ZONES.length] === name ? 1 : 0;
  const prv = z.i > 0 && ZONES[(z.i - 1) % ZONES.length] === name ? 1 : 0;
  const pos = z.f * ZONE;
  if (pos > ZONE - e) return cur + (nxt - cur) * smooth(ZONE - e, ZONE + e, pos);
  if (pos < e) return cur + (prv - cur) * (1 - smooth(-e, e, pos));
  return cur;
}

// route centre line and the swim height
export const pathX = z => 26 * Math.sin(z * 0.0071) + 11 * Math.sin(z * 0.019 + 1.3);
export const pathY = z => -10 + 2.5 * Math.sin(z * 0.011 + 0.5) - 6 * zoneW(-z, 'dropoff');
export const pathDX = z => (pathX(z + 0.5) - pathX(z - 0.5));

// seabed height
export function floorH(x, z) {
  const d = -z, dx = x - pathX(z);
  const drop = zoneW(d, 'dropoff'), kelp = zoneW(d, 'kelp');
  let h = -17 + 2.2 * fbm(x * 0.025, z * 0.025, 4) + 0.6 * fbm(x * 0.18, z * 0.18, 2);
  // reef walls on both sides of the route
  const wall = smooth(9, 26, Math.abs(dx)) * (6.5 + 4 * fbm(x * 0.04 + 5, z * 0.04, 3));
  h += wall * (1 - drop * (dx > 0 ? 1 : 0.3)) * (1 - kelp * 0.6);
  // the drop-off: the right side falls away into the blue
  if (drop > 0) {
    h -= drop * 4;
    if (dx > 0) h -= drop * smooth(4, 34, dx) * 75;
  }
  return h;
}
export function floorN(x, z, out = new THREE.Vector3()) {
  const e = 0.6;
  return out.set(floorH(x - e, z) - floorH(x + e, z), 2 * e, floorH(x, z - e) - floorH(x, z + e)).normalize();
}

// ---------- materials
function swayVertex(amp) {
  return `{
    vec3 ip = vec3(0.0);
    #ifdef USE_INSTANCING
      ip = instanceMatrix[3].xyz;
    #endif
    float ph = ip.x * 0.37 + ip.z * 0.23;
    float s = aSway * aSway;
    transformed.x += s * ${amp.toFixed(3)} * (sin(uTime * 1.1 + ph) + 0.4 * sin(uTime * 2.3 + ph * 1.7));
    transformed.z += s * ${amp.toFixed(3)} * 0.6 * cos(uTime * 0.9 + ph);
  }`;
}
const VH = 'attribute float aSway; attribute float aGlow; varying float vGlow;';
const FH = 'varying float vGlow;';
function reefMat({ amp = 0.15, glow = '0.0,0.0,0.0', rough = 0.85, side = THREE.FrontSide, key, map = null, alphaTest = 0, extraColor = '', caustic = 1, bump = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0, side, map, alphaTest, transparent: false });
  return underwater(m, {
    key, caustic, bump: bump || undefined,
    vertexHead: VH,
    vertex: swayVertex(amp) + '\nvGlow = aGlow;',
    fragHead: FH,
    color: extraColor,
    emissive: `{ float pulse = 0.75 + 0.25 * sin(uTime * 1.7 + vUwWP.x * 0.8 + vUwWP.z * 0.6);
      totalEmissiveRadiance += diffuseColor.rgb * vGlow * pulse * uGlow * vec3(${glow}); }`,
  });
}

export function makeMaterials(env) {
  const terrain = underwater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), {
    key: 'terrain',
    color: `{
      vec2 gq = vUwWP.xz;
      float grain = 0.9 + 0.06 * sin(gq.x * 3.1 + sin(gq.y * 2.3)) * sin(gq.y * 2.7 + sin(gq.x * 1.9)) + 0.05 * sin(gq.x * 0.7 + gq.y * 0.4);
      diffuseColor.rgb *= grain;
      // darker rubble and algae patches
      float pt = uwN3(vec3(gq * 0.18, 1.0)) * 0.6 + uwN3(vec3(gq * 0.6, 2.0)) * 0.4;
      diffuseColor.rgb *= mix(1.0, 0.62, smoothstep(0.55, 0.8, pt));
      float dC = distance(vUwWP, cameraPosition);
      float f = 1.0 - smoothstep(12.0, 40.0, dC);
      float w = gq.x * 0.9 + gq.y * 2.3 + 1.6 * sin(gq.x * 0.21 + gq.y * 0.13);
      uwBump = (sin(w * 2.6) * 0.05 + uwN3(vUwWP * 7.0) * 0.012 + uwN3(vUwWP * 1.5) * 0.03) * f;
    }`,
    bump: 1.0,
    normal: '',
  });
  const rock = underwater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), {
    key: 'rock',
    bump: 1.0,
    color: `{ float n = uwN3(vUwWP * 3.0) * 0.6 + uwN3(vUwWP * 9.0) * 0.4; diffuseColor.rgb *= 0.7 + 0.5 * n;
      float pits = smoothstep(0.62, 0.8, uwN3(vUwWP * 5.0 + 7.0));
      diffuseColor.rgb *= 1.0 - 0.35 * pits;
      uwBump = (n * 0.12 - pits * 0.05 + uwN3(vUwWP * 22.0) * 0.015) * (1.0 - smoothstep(20.0, 50.0, distance(vUwWP, cameraPosition))); }`,
  });
  const dome = underwater(new THREE.MeshStandardMaterial({ color: 0xb59a68, roughness: 0.8 }), {
    key: 'dome', bump: 1.0,
    vertexHead: 'varying vec3 vLP;', vertex: 'vLP = position;',
    fragHead: 'varying vec3 vLP;',
    color: `{
      // meandering grooves of a brain coral
      vec3 p = vLP * 34.0;
      p += 1.2 * sin(p.yzx * 0.55 + 1.7);
      float m = sin(p.x + 1.8 * sin(p.z * 0.8 + p.y * 0.6)) + sin(p.z * 1.1 + 1.8 * sin(p.x * 0.7 - p.y * 0.5));
      float groove = smoothstep(0.05, 0.45, abs(m));
      vec3 tint = mix(vec3(0.42, 0.5, 0.26), vec3(0.62, 0.5, 0.3), vnoiseLike(vUwWP.xz * 0.3));
      diffuseColor.rgb = tint * mix(0.45, 1.05, groove);
      uwBump = groove * 0.02 + uwN3(vLP * 60.0) * 0.004;
    }`,
    uniforms: {},
  });
  // tiny helper used above
  const prevDome = dome.onBeforeCompile;
  dome.onBeforeCompile = (sh, r) => { prevDome(sh, r); sh.fragmentShader = sh.fragmentShader.replace('varying vec3 vLP;', 'varying vec3 vLP; float vnoiseLike(vec2 p){ return 0.5 + 0.5 * sin(p.x * 1.3 + sin(p.y * 1.7)) * cos(p.y * 0.9); }') };
  const branch = reefMat({ amp: 0.05, glow: '0.9,1.2,1.6', key: 'branch', rough: 0.7 });
  const table = reefMat({ amp: 0.0, glow: '0.5,0.7,0.6', key: 'table', rough: 0.85, bump: 1.0,
    extraColor: `{ float n = uwN3(vUwWP * 9.0); float pol = uwN3(vUwWP * 48.0); diffuseColor.rgb *= (0.75 + 0.35 * n) * (0.85 + 0.25 * pol); uwBump = n * 0.012 + pol * 0.006; }` });
  const soft = reefMat({ amp: 0.12, glow: '1.6,1.3,1.8', key: 'soft', rough: 0.6 });
  const sponge = reefMat({ amp: 0.03, key: 'sponge', rough: 0.9, side: THREE.FrontSide });
  const grass = reefMat({ amp: 0.25, key: 'grass', rough: 0.75, side: THREE.DoubleSide });
  const kelp = reefMat({ amp: 0.7, key: 'kelp', rough: 0.55, side: THREE.DoubleSide, caustic: 0.6 });
  // light glowing through the blades from above
  const kprev = kelp.onBeforeCompile;
  kelp.onBeforeCompile = (sh, r) => { kprev(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse += diffuseColor.rgb * uSunCol * 0.35 * smoothstep(-18.0, -2.0, vUwWP.y);') };
  const fan = reefMat({ amp: 0.12, key: 'fan', rough: 0.8, side: THREE.DoubleSide, map: G.fanTexture(), alphaTest: 0.4 });
  return { terrain, rock, dome, branch, table, soft, sponge, grass, kelp, fan };
}

// ---------- prototypes (built once, reused by every chunk through instancing)
export function makeProtos(q = 2) {
  const P = {}, lite = q === 0;
  P.rock = [1, 2, 3].map(s => G.rockGeo(s * 17, 3));
  P.branch = [
    G.branchCoral(3, 0x9c7a54, 0x9fd8f0, lite), G.branchCoral(11, 0x8b5f96, 0xe8a0ff, lite), G.branchCoral(19, 0x8a9a4a, 0xe9ff8a, lite),
    G.branchCoral(23, 0xb06a8a, 0xffb0d0, lite), G.branchCoral(29, 0x5a7aa0, 0x9fe8ff, lite),
  ];
  P.table = [G.tableCoral(5, 0x6e6248, 0x9ad0c0), G.tableCoral(9, 0x6a5a46, 0xa8c8ef), G.tableCoral(14, 0x5e6648, 0xc0e0a0)];
  P.dome = [G.domeCoral(2), G.domeCoral(8)];
  P.soft = [
    G.anemone(4, 0xa86e9a, 0xff8fd8, lite ? 36 : 64), G.anemone(6, 0x6a9a74, 0x9affc8, lite ? 32 : 56), G.anemone(13, 0x7e74b8, 0xb6a8ff, lite ? 40 : 70, 0.55),
    G.anemone(17, 0xb8a050, 0xfff08a, lite ? 34 : 60, 0.5),
  ];
  P.sponge = [G.spongeTubes(3, 0x8a4f9a), G.spongeTubes(7, 0xb79a3c), G.spongeTubes(12, 0x4f7f9a)];
  P.grass = [G.grassClump(2, 14, 0.7, 0.05, 0x3f5a2a, 0x8fa860)];
  P.kelp = [G.kelpPlant(5, 11), G.kelpPlant(9, 14), G.kelpPlant(13, 9)];
  P.fan = [G.seaFan(1), G.seaFan(4)];
  return P;
}

// ---------- chunks
export class Reef {
  constructor(scene, mats, protos, q) {
    this.scene = scene; this.M = mats; this.P = protos; this.q = q;
    this.chunks = new Map();
    this.colliders = []; // {x,y,z,r} solid rocks for collision
  }
  update(camZ) {
    const ci = Math.floor(-camZ / CHUNK);
    const want = new Set();
    const ahead = this.q === 0 ? 3 : 4;
    for (let i = ci - 1; i <= ci + ahead; i++) if (i >= -1) want.add(i);
    for (const [i, c] of this.chunks) if (!want.has(i)) { this.scene.remove(c.group); c.dispose(); this.chunks.delete(i) }
    // build at most one chunk per frame (nearest first) so there are no long stalls
    for (const i of [...want].sort((a, b) => Math.abs(a - ci) - Math.abs(b - ci))) {
      if (!this.chunks.has(i)) { const c = this.build(i); this.chunks.set(i, c); this.scene.add(c.group); break }
    }
    this.colliders = [];
    for (const c of this.chunks.values()) for (const k of c.colliders) this.colliders.push(k);
    // fewer small corals in the distance (the water hides them anyway)
    for (const c of this.chunks.values()) {
      const dist = Math.max(0, Math.abs(c.zc - camZ) - CHUNK / 2);
      const f = dist < 25 ? 1 : dist < 70 ? 0.6 : 0.35;
      for (const im of c.ims) if (im.userData.lod) im.count = Math.max(1, Math.ceil(im.userData.full * f));
    }
  }
  ready(camZ) { const ci = Math.floor(-camZ / CHUNK); for (let i = Math.max(-1, ci - 1); i <= ci + 2; i++) if (!this.chunks.has(i)) return false; return true }
  build(i) {
    const group = new THREE.Group(), z0 = -i * CHUNK, z1 = z0 - CHUNK, zc = (z0 + z1) / 2, d = -zc;
    const R = rng(i * 7919 + 13), q = this.q, M = this.M, P = this.P;
    const disposables = [];
    // terrain strip centred on the route
    const W = 190, nx = q === 0 ? 48 : q === 1 ? 72 : 96, nz = q === 0 ? 18 : q === 1 ? 26 : 34;
    const geo = new THREE.PlaneGeometry(W, CHUNK, nx, nz); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    const sand = new THREE.Color(0xb3a27c), sand2 = new THREE.Color(0x8f8264), rockC = new THREE.Color(0x5e5a4c), green = new THREE.Color(0x5d6a42), c = new THREE.Color(), n = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      const lz = pos.getZ(k), z = zc + lz, x = pathX(z) + pos.getX(k);
      const h = floorH(x, z);
      pos.setXYZ(k, x, h, z);
      floorN(x, z, n);
      const steep = smooth(0.92, 0.7, n.y);
      c.copy(sand).lerp(sand2, 0.5 + 0.5 * vnoise(x * 0.15, z * 0.15));
      c.lerp(green, smooth(-13, -9, h) * 0.6 * (0.5 + 0.5 * vnoise(x * 0.3 + 3, z * 0.3)));
      c.lerp(rockC, steep);
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const terrain = new THREE.Mesh(geo, M.terrain); terrain.receiveShadow = false;
    group.add(terrain); disposables.push(geo);

    // instanced reef pieces
    const garden = 1 - zoneW(d, 'kelp') * 0.6, kelpW = zoneW(d, 'kelp'), night = zoneW(d, 'night'), drop = zoneW(d, 'dropoff');
    const dens = q === 0 ? 0.55 : q === 1 ? 0.8 : 1;
    const colliders = [], ims = [];
    const mtx = new THREE.Matrix4(), quat = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), upv = new THREE.Vector3(0, 1, 0), e = new THREE.Euler();
    const place = (geos, mat, count, opt) => {
      count = Math.round(count * dens); if (count <= 0) return;
      const per = geos.map(() => []);
      for (let k = 0; k < count * 3 && per.reduce((s, a) => s + a.length, 0) < count; k++) {
        const z = z0 - R() * CHUNK;
        const side = R() < 0.5 ? -1 : 1;
        const dx = opt.band ? side * (opt.band[0] + R() * (opt.band[1] - opt.band[0])) : (R() - 0.5) * 2 * opt.w;
        const x = pathX(z) + dx;
        const h = floorH(x, z); floorN(x, z, n);
        if (opt.minN && n.y < opt.minN) continue;
        if (opt.maxH !== undefined && h > opt.maxH) continue;
        if (opt.minH !== undefined && h < opt.minH) continue;
        if (opt.clear && Math.abs(dx) < opt.clear && Math.abs(h - pathY(z)) < 6) continue; // keep the swim lane open
        const s = opt.s[0] + R() * (opt.s[1] - opt.s[0]);
        p.set(x, h + (opt.sink || 0) * s, z);
        quat.setFromUnitVectors(upv, n.clone().lerp(upv, opt.upright ?? 0.6).normalize());
        quat.multiply(new THREE.Quaternion().setFromEuler(e.set(opt.tilt ? (R() - 0.5) * opt.tilt : 0, R() * Math.PI * 2, 0)));
        sc.set(s * (opt.sx || 1), s * (opt.sy || 1) * (0.8 + R() * 0.4), s * (opt.sx || 1));
        per[Math.floor(R() * geos.length)].push(mtx.compose(p, quat, sc).clone());
        if (opt.solid) colliders.push({ x, y: h + s * opt.solid[0], z, r: s * opt.solid[1] });
      }
      per.forEach((list, gi) => {
        if (!list.length) return;
        const im = new THREE.InstancedMesh(geos[gi], mat, list.length);
        list.forEach((m, j) => im.setMatrixAt(j, m));
        im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
        im.userData.full = list.length; im.userData.lod = !opt.solid && opt.lod !== false;
        group.add(im); ims.push(im); disposables.push({ dispose: () => im.dispose() });
      });
    };
    // big boulders and bommies forming the reef structure
    place(P.rock, M.rock, 26 * garden + 10, { band: [8, 40], s: [1.4, 4.2], sy: 0.9, sink: -0.25, upright: 0.3, clear: 7, solid: [0.35, 0.95] });
    place(P.rock, M.rock, 20 + drop * 10, { band: [16, 60], s: [2.5, 6.5], sink: -0.3, upright: 0.2, lod: false });
    // coral garden
    const cg = garden * (1 - drop * 0.3);
    place(P.branch, M.branch, 130 * cg, { band: [2.5, 36], s: [1.1, 2.4], minN: 0.35, clear: 3.5 });
    place(P.table, M.table, 40 * cg, { band: [4, 34], s: [1.0, 2.4], minN: 0.5, upright: 0.85, clear: 5, solid: [0.5, 1.1] });
    place(P.dome, M.dome, 50 * cg, { band: [2, 32], s: [0.6, 1.8], minN: 0.4, sink: -0.05, upright: 0.4 });
    place(P.soft, M.soft, (120 * cg) * (1 + night * 0.6), { band: [1.5, 32], s: [0.9, 2.0], minN: 0.3, upright: 0.5 });
    place(P.sponge, M.sponge, 45 * cg, { band: [4, 34], s: [1.0, 2.0], minN: 0.4 });
    place(P.fan, M.fan, 40 * cg, { band: [5, 34], s: [1.2, 2.4], minN: 0.2, upright: 0.9, tilt: 0.2 });
    place(P.grass, M.grass, 60 * (1 - drop * 0.5), { w: 30, s: [0.8, 1.4], minN: 0.85, maxH: -12, upright: 0.9 });
    // kelp forest
    if (kelpW > 0.05) place(P.kelp, M.kelp, 110 * kelpW, { w: 36, s: [0.8, 1.2], minN: 0.6, upright: 1, clear: 2.2 });
    group.userData.i = i;
    return { group, colliders, ims, zc, dispose() { disposables.forEach(o => o.dispose && o.dispose()) } };
  }
}
