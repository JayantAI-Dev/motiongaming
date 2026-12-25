// The mountain: the far range on a mesh of rings around the climber, and the cliff itself, built from the pictures made by tools/.
import * as THREE from 'three';
import { mat, tex, base, VER, isTouch } from './gfx.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const bin = n => fetch(base + 'data/' + n + '.bin?v=' + VER).then(r => { if (!r.ok) throw new Error(n + ' ' + r.status); return r.arrayBuffer() }).then(b => new Uint16Array(b));
export const WX = 13, WY = 12, GX = 209, GY = 193, S0 = 5.2;          // the sheet of rock: metres, grid, and where the climber is on it
const AZ0 = -150, AZW = 200, MW = 513, MH = 257, K = .1;               // the far land: compass range, grid, scale (1 unit = 10 m)

// ---- far mountains. Light is already in the picture; only the air is added here
export async function makeLand(P, name) {
  const [d, t] = await Promise.all([bin('land-' + name), tex('land-' + name, { colorSpace: THREE.NoColorSpace })]); t.anisotropy = 8; const n = MW * MH, g = new THREE.Group(), R = d.subarray(0, n), H = d.subarray(n);
  const m = new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: t }, gain: { value: P.landGain || 1 }, tint: { value: new THREE.Color(P.landTint || '#fff') }, uT2: { value: 0 } }, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vU; varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vU = uv; vW = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `varying vec2 vU; varying vec3 vW; uniform sampler2D map; uniform float gain, uT2; uniform vec3 tint;\n#include <common>\n#include <fog_pars_fragment>
    float h1(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); } float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y), mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z); }
    void main(){ vec3 c = texture2D(map, vU).rgb; c = c * c * 2.6; float r = length(vW.xz); float q = 6. / max(r * .012, .35); float dt = n3(vW * q) * .6 + n3(vW * q * 2.3) * .4; c *= .78 + .44 * dt; gl_FragColor = vec4(c * gain * tint, 1.);\n#include <fog_fragment>\n}` });
  mat(m, null, 'land'); const step = 64, st = isTouch ? 2 : 1;
  for (let a0 = 0; a0 < MW - 1; a0 += step) {
    const p = [], u = [], ix = [], w = step / st + 1, h = (MH - 1) / st + 1; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = a0 + i * st, k = j * st * MW + a, r = R[k] / 4 * K, y = H[k] / 8 * K, az = (AZ0 + AZW * a / (MW - 1)) * Math.PI / 180; p.push(Math.sin(az) * r, y, -Math.cos(az) * r); u.push(a / (MW - 1), 1 - j * st / (MH - 1)) }
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const b = j * w + i; ix.push(b, b + 1, b + w, b + 1, b + w + 1, b + w) } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setIndex(ix); g.add(new THREE.Mesh(q, m));
  }
  g.free = () => { g.removeFromParent(); g.children.forEach(o => o.geometry.dispose()); m.dispose(); t.dispose() }; g.m = m; return g;
}

// ---- the cliff
// seen from above: straight in front of the climber, turning away on the left (that is where the view opens) and coming forward on the right
const PLAN = (() => { const N = 520, P = [], cv = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }; const th = s => 1.85 * cv(-.62, -1.75, s) - .62 * cv(2.0, 5.2, s); let x = 0, z = 0; const at = [];
  for (let k = 0; k <= N; k++) at.push([0, 0, 0]); const i0 = Math.round(S0 / WX * N), ds = WX / N; for (const dir of [1, -1]) { x = z = 0; for (let i = i0; i >= 0 && i <= N; i += dir) { const a = th((i - i0) * ds + dir * ds / 2); at[i] = [x, z, th((i - i0) * ds)]; x += dir * ds * Math.cos(a); z += dir * ds * Math.sin(a) } } return s => { const f = cl(s / WX, 0, 1) * N, i = Math.min(N - 1, Math.floor(f)), t = f - i, A = at[i], B = at[i + 1]; return [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)] } })();
// heading a: the wall's own x axis is (cos a, sin a) in x,z; it faces (-sin a, cos a)
export async function makeWall(P, name) {
  const [d, map, nrm] = await Promise.all([bin('wall-' + name), tex('wall-' + name, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }), tex('wall-' + name + '-n', { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping })]); nrm.colorSpace = THREE.NoColorSpace; map.anisotropy = nrm.anisotropy = 8; const amp = P.relief || 1;
  const hv = (s, y) => { const f = cl(s / WX, 0, .9999) * (GX - 1), i = Math.floor(f), t = f - i; let v = y / WY; v = (v - Math.floor(v)) * (GY - 1); const j = Math.floor(v), q = v - j, a = (i, j) => d[j * GX + i] / 20000 - 1; return lerp(lerp(a(i, j), a(i + 1, j), t), lerp(a(i, j + 1), a(i + 1, j + 1), t), q) * amp };
  const st = isTouch ? 2 : 1, w = (GX - 1) / st + 1, h = (GY - 1) / st + 1, p = [], n = [], tg = [], u = [], ix = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = i * st / (GX - 1) * WX, y = j * st / (GY - 1) * WY, [x, z, a] = PLAN(s), H = hv(s, y), nx = -Math.sin(a), nz = Math.cos(a); p.push(x + nx * H, y, z + nz * H); n.push(nx, 0, nz); tg.push(Math.cos(a), 0, Math.sin(a), 1); u.push(s / WX, y / WY) }
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const b = j * w + i; ix.push(b, b + 1, b + w, b + 1, b + w + 1, b + w) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geo.setAttribute('tangent', new THREE.Float32BufferAttribute(tg, 4)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); geo.setIndex(ix);
  const m = rockMat(map, nrm, P); const g = new THREE.Group(); const T = []; for (let k = 0; k < 4; k++) { const o = new THREE.Mesh(geo, m); o.receiveShadow = true; o.castShadow = true; g.add(o); T.push(o) }
  // stone for loose pieces (holds, falling rocks): same picture, wrapped by position
  g.surf = (x, y) => hv(S0 + x, y); g.map = map; g.nrm = nrm; g.mat = m;
  g.at = (y, top = 1e9) => { const k0 = Math.floor((y - 7) / WY); T.forEach((o, i) => { o.position.y = (k0 + i) * WY; o.visible = o.position.y < top }) };
  g.free = () => { g.removeFromParent(); geo.dispose(); m.dispose(); map.dispose(); nrm.dispose() }; return g;
}
export function rockMat(map, nrm, P) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap: nrm, roughness: P.rough ?? .92, metalness: 0, envMapIntensity: P.wallEnv ?? 1 }); m.normalScale.set(P.bump ?? 1, P.bump ?? 1);
  return mat(m, s => {
    s.uniforms.uDet = { value: P.det ?? .5 }; s.uniforms.uSss = { value: new THREE.Color(P.sss || '#000') };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDet; uniform vec3 uSss;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n{ vec3 dc = texture2D(map, vMapUv * vec2(5.3, 5.) + .37).rgb; float dl = dot(dc, vec3(.33)); vec3 avg = textureLod(map, vMapUv, 9.).rgb; diffuseColor.rgb *= mix(1., clamp(dl / max(.02, dot(avg, vec3(.33))), .45, 1.7), .55); }`)
      .replace('#include <normal_fragment_maps>', `vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1.; vec3 dn = texture2D(normalMap, vNormalMapUv * vec2(5.3, 5.) + .37).xyz * 2. - 1.; mapN.xy += dn.xy * uDet; mapN.xy *= normalScale; normal = normalize(tbn * mapN);`)
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * uSss * (.45 + .55 * (1. - saturate(dot(normal, normalize(vViewPosition))))); \n#include <opaque_fragment>`);
  }, 'rock' + (P.sss ? 1 : 0));
}
// a lump of the same stone. flat = how much of a shelf it has on top
export function stoneGeo(seed, r, sx = 1, sy = .6, sz = .8, det = 2) {
  let q = seed * 7919 + 13; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, pl = Array.from({ length: 9 }, () => { const v = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize(); return [v, .62 + rnd() * .3] }); pl.push([new THREE.Vector3(.1, 1, .15).normalize(), .55]); const v = new THREE.Vector3(), uv = g.attributes.uv, u0 = rnd(), v0 = rnd();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let k = 1; for (const [n, d] of pl) { const e = v.dot(n); if (e > d) k = Math.min(k, d / e) } v.multiplyScalar(k); p.setXYZ(i, v.x * r * sx, v.y * r * sy, v.z * r * sz * (v.z < 0 ? 2.6 : 1)); uv.setXY(i, u0 + (v.x + v.z * .6) * r / 6, v0 + (v.y + v.z * .5) * r / 6) } g.computeVertexNormals(); return g;
}

// the holds: handholds and footholds of the route, chalked by everyone who came before. The next one glows
const HN = 26, M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), EE = new THREE.Euler(), PP = new THREE.Vector3(), SS = new THREE.Vector3();
export function makeHolds(wall, P) {
  const g = new THREE.Group(), hm = wall.mat.clone(); hm.onBeforeCompile = wall.mat.onBeforeCompile; hm.customProgramCacheKey = wall.mat.customProgramCacheKey; hm.color.set(P.axes ? '#ffffff' : '#fff4e4'); hm.color.multiplyScalar(P.axes ? 1.05 : 1.35);
  const L = [0, 1, 2].map(i => { const o = new THREE.InstancedMesh(stoneGeo(11 + i * 5, .16, 1.15, .62, .95), hm, HN * 2); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); return o });
  const glow = new THREE.Mesh(stoneGeo(11, .168, 1.17, .64, .97), new THREE.MeshBasicMaterial({ color: '#ff9a1f', transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false })); glow.renderOrder = 6; g.add(glow); let last = null; const c = [0, 0, 0];
  // spots(k) -> [{x,y,z,r,s}] for row k
  g.lay = (k0, spots) => { if (k0 === last) return; last = k0; c.fill(0); for (let k = k0; k < k0 + HN; k++) for (const p of spots(k)) { const i = Math.abs(Math.round(p.y * 31 + p.x * 17)) % 3; M4.compose(PP.set(p.x, p.y, p.z), QQ.setFromEuler(EE.set(.1 * Math.sin(k), .3 * Math.sin(k * 3.1), .35 * Math.sin(k * 1.7))), SS.setScalar(p.s)); if (c[i] < HN * 2) L[i].setMatrixAt(c[i]++, M4) } L.forEach((o, i) => { o.count = c[i]; o.instanceMatrix.needsUpdate = true }) };
  g.next = (p, a, col) => { glow.visible = a > .01; glow.position.copy(p); glow.position.y -= .03; glow.position.z -= .07; glow.scale.setScalar(1.05 + .1 * a); glow.material.opacity = a * .4; if (col) glow.material.color.set(col) }; g.reset = () => { last = null };
  g.free = () => { g.removeFromParent(); L.forEach(o => { o.geometry.dispose(); o.dispose() }); hm.dispose() }; return g;
}
