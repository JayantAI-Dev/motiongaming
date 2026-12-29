// The stone: thousands of worn blocks drawn as copies of one shape, each bent, chipped and tinted differently by the shader.
import * as THREE from 'three';
import { U, LIGHT, NOISE, allU } from './gfx.js?v=1';
const u = value => ({ value }), V3 = (...a) => new THREE.Vector3(...a);
export const SU = { sA: u(null), sN: u(null), carve: u(null), c1: u(V3(1, 1, 1)), c2: u(V3(1, 1, 1)), mossK: u(0), wet: u(0), goldK: u(0), waterY: u(-999) };
// one block: a front with a few points in it, a bevel and the sides. x, y from -1 to 1; z: 0 front, 1 edge, 2 back
function blockGeo(k) {
  const p = [], n = [], ix = [], g = []; for (let i = 0; i <= k; i++) g.push(-1 + 2 * i / k); const N = k + 1;
  for (const y of g) for (const x of g) { p.push(x, y, 0); n.push(0, 0, 1) } for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const a = j * N + i; ix.push(a, a + 1, a + N + 1, a, a + N + 1, a + N) }
  const S = [g.map(t => [t, -1, 0, -1]), g.map(t => [1, t, 1, 0]), g.map(t => [-t, 1, 0, 1]), g.map(t => [-1, -t, -1, 0])];
  for (const s of S) { const b = p.length / 3; for (const [z, q] of [[0, .72], [1, .72], [1, 0], [2, 0]]) for (const [x, y, nx, ny] of s) { p.push(x, y, z); n.push(nx * (q ? .7 : 1), ny * (q ? .7 : 1), q ? .7 : 0) } for (const r of [0, 2]) for (let i = 0; i < k; i++) { const a = b + r * N + i, c = a + N; ix.push(a, c, c + 1, a, c + 1, a + 1) } }
  return { p: new THREE.Float32BufferAttribute(p, 3), n: new THREE.Float32BufferAttribute(n, 3), ix };
}
const HI = blockGeo(3), LO = blockGeo(1);
export function blocksGeo(iP, iS, hi) { const T = hi ? HI : LO, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', T.p); g.setAttribute('normal', T.n); g.setIndex(T.ix); g.setAttribute('iP', iP); g.setAttribute('iS', iS); g.instanceCount = iP.count; return g }

const FRAG = LIGHT + NOISE + `
precision highp sampler2DArray; uniform sampler2DArray sA, sN; uniform sampler2D carve; uniform vec3 c1, c2; uniform float mossK, wet, goldK, waterY; uniform mat4 modelMatrix;
centroid varying vec3 vP, vQ, vN; varying vec4 vB; varying vec3 vX; // vB: seed, band, carve u, carve v; vX: edge wear, shade, gold
#ifdef NMAP
uniform sampler2D nm; varying vec2 vUv;
#endif
void main(){
  vec3 n0 = normalize(vN), a = abs(n0), T, B; vec2 tc; if (a.y > a.x && a.y > a.z) { T = vec3(1., 0., 0.); B = vec3(0., 0., 1.); tc = vQ.xz; } else if (a.x > a.z) { T = vec3(0., 0., 1.); B = vec3(0., 1., 0.); tc = vQ.zy; } else { T = vec3(1., 0., 0.); B = vec3(0., 1., 0.); tc = vQ.xy; }
  T = normalize(T - n0 * dot(T, n0)); B = normalize(B - n0 * dot(B, n0)); float sd = vB.x; tc = tc * .42 + vec2(sd * 17.3, sd * 41.7); if (fract(sd * 7.) > .5) tc = tc.yx;
  vec3 al = texture(sA, vec3(tc, 0.)).rgb, m = texture(sN, vec3(tc, 0.)).rgb; vec2 nn = (m.xy * 2. - 1.) * 1.15; float ro = m.z, me = 0., ao = vX.y, big = vn3(vQ * .23) * .6 + vn3(vQ * .9 + 7.) * .4;
  vec3 col = al * 2.1 * mix(c1, c2, smoothstep(.30, .72, big + (fract(sd * 3.7) - .5) * .5)); col *= .80 + .38 * fract(sd * 11.3); col *= .42;
  #ifdef NMAP
  { vec3 t = texture(nm, vUv).rgb; vec3 dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 du1 = dFdx(vUv), du2 = dFdy(vUv); vec3 q1 = cross(dp2, n0), q2 = cross(n0, dp1); vec3 tt = q1 * du1.x + q2 * du2.x, bb = q1 * du1.y + q2 * du2.y; float im = inversesqrt(max(max(dot(tt, tt), dot(bb, bb)), 1e-12)); vec2 e = t.xy * 2. - 1.; vec3 nw = normalize(tt * im * e.x + bb * im * e.y + n0 * sqrt(max(.05, 1. - dot(e, e)))); if (dot(nw, nw) > .5) n0 = nw; ao *= t.z; nn *= .5; }
  #endif
  float cav = 0.;
  if (vB.y > .5 && vB.y < 4.5) { vec3 c = texture(carve, vec2(vB.z, 1. - (floor(vB.y - .5) + clamp(1. - vB.w, .01, .99)) * .25)).rgb; vec2 e = c.xy * 2. - 1.; e.x *= sign(dot(cross(vec3(0., 1., 0.), n0), T)); nn = nn * .55 + e * 1.25; ao *= mix(.45, 1.06, c.z); cav = 1. - c.z; col *= mix(.62, 1.12, smoothstep(.55, 1., c.z)); }
  float up = normalize(mat3(modelMatrix) * n0).y;
  col = mix(col, col * 1.0 + vec3(.075, .07, .06), vX.x); // worn edges
  if (mossK > 0.) { float w = vn3(vQ * .45 + 3.) * .55 + vn3(vQ * 1.7) * .3 + vn3(vQ * 6.) * .15; float k = smoothstep(.50, .66, w + up * .20 + cav * .25 - (1. - mossK) * .28 - vX.x * .35 - .05) * step(-.6, up); if (k > .01) { vec3 g = texture(sA, vec3(tc * 1.6, 1.)).rgb, h = texture(sN, vec3(tc * 1.6, 1.)).rgb; col = mix(col, g * vec3(.62, .60, .50), k * .92); nn = mix(nn, (h.xy * 2. - 1.) * 1.4, k * .8); ro = mix(ro, .95, k); } }
  float gd = vX.z; if (goldK > 0. && vB.y > .5) gd = max(gd, goldK * smoothstep(.62, .92, 1. - cav * 1.4) * step(vB.y, 4.5)); if (gd > .02) { vec3 g = texture(sA, vec3(tc * 1.3, 2.)).rgb, h = texture(sN, vec3(tc * 1.3, 2.)).rgb; float worn = smoothstep(.25, .45, g.r); gd *= mix(1., worn, .75); col = mix(col, vec3(1.0, .70, .28) * (.45 + g.r * .75), gd); me = gd; ro = mix(ro, clamp(h.z * .75, .22, .6), gd); nn = mix(nn, nn * .5 + (h.xy * 2. - 1.) * .4, gd); }
  float dr = wet * smoothstep(.45, .75, vn3(vQ * vec3(.8, .18, .8) + 11.) + (up > .6 ? .12 : 0.)); dr = max(dr, smoothstep(1.6, .1, vP.y - waterY) * step(-900., waterY)); col *= 1. - .45 * dr * (1. - me); ro = mix(ro, .22, dr * .8); nn *= 1. - .5 * dr;
  vec3 N = normalize(n0 + T * nn.x + B * nn.y); N = normalize(mat3(modelMatrix) * N); vec3 G = normalize(mat3(modelMatrix) * normalize(vN)), V = normalize(cameraPosition - vP); if (dot(N, V) < 0.) N = normalize(N - V * dot(N, V) * 1.02);
  gl_FragColor = vec4(shade(vP, N, G, V, col, clamp(ro, .12, 1.), me, ao, 0.), 1.);
}`;
const FR3 = f => f.replace(/texture2D/g, 'texture'); const D0 = 'void main(){ gl_FragColor = vec4(1.); }';
const VB = `attribute vec4 iP, iS; centroid varying vec3 vP, vQ, vN, vX; varying vec4 vB; ${NOISE}
void main(){ float dir = mod(iS.w, 8.), band = floor(iS.w / 8.); vec3 n = dir < .5 ? vec3(1., 0., 0.) : dir < 1.5 ? vec3(-1., 0., 0.) : dir < 2.5 ? vec3(0., 1., 0.) : dir < 3.5 ? vec3(0., -1., 0.) : dir < 4.5 ? vec3(0., 0., 1.) : vec3(0., 0., -1.); vec3 v = abs(n.y) > .5 ? vec3(0., 0., 1.) : vec3(0., 1., 0.), uu = cross(v, n);
  float sd = iP.w, L = position.z; vec2 hf = iS.xy * .5, sg = sign(position.xy) * step(.99, abs(position.xy)); float cr = step(1.5, abs(sg.x) + abs(sg.y)), fine = step(.5, band) * step(band, 4.5); float bev = min(.022 + .04 * fract(sd * 5.1), min(hf.x, hf.y) * .3) * (1. - .5 * fine);
  vec3 w0 = iP.xyz + uu * position.x * hf.x + v * position.y * hf.y; float ch = cr * step(.74, fract(sin(dot(vec3(sg, sd), vec3(12.9, 78.2, 37.7))) * 4375.5)) * (1. - fine) * (dir > 1.5 && dir < 2.5 ? .35 : 1.), er = vn3(w0 * 2.3 + sd * 9.); vec2 q = position.xy * hf - sg * (.006 + ch * .10 * min(1., hf.y * 2.)); if (L < .5) q -= sg * bev * (.7 + er * 1.2 + ch * 1.5); float z = L < .5 ? (er - .5) * .055 * (1. - fine) - ch * .05 : L < 1.5 ? -bev * (.8 + er) - ch * .09 : -iS.z; vec3 p = iP.xyz + uu * q.x + v * q.y + n * z;
  vN = normalize(uu * normal.x + v * normal.y + n * normal.z); vQ = p; vP = (modelMatrix * vec4(p, 1.)).xyz; float us = dot(iP.xyz, uu) + q.x; vB = vec4(sd, band, us / (iS.y * 8.) , position.y * .5 + .5); if (L > .5 && fine > .5) vB.y = 0.;
  vX = vec3((L > .5 && L < 1.5 || length(sg) > .5 && L < .5 ? .55 * er + ch * .4 : 0.) * (band > 4.5 && band < 5.5 ? 1.8 : 1.), L < .5 ? 1. : L < 1.5 ? .72 : .10, band > 5.5 ? 1. : 0.); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
const VPL = `attribute vec4 aB; centroid varying vec3 vP, vQ, vN, vX; varying vec4 vB; varying vec2 vUv; uniform float sd0, gold; void main(){ vec4 p = vec4(position, 1.); vec3 n = normal; float sd = sd0;
  #ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n; sd = fract(instanceMatrix[3][0] * .37 + instanceMatrix[3][2] * .73 + sd0);
  #endif
  vUv = uv; vQ = p.xyz; vN = normalize(n); vec4 w = modelMatrix * p; vP = w.xyz; vB = vec4(sd, aB.x, uv); vX = vec3(aB.z, aB.y, max(gold, aB.w)); gl_Position = projectionMatrix * viewMatrix * w; }`;
const uni = o => allU({ ...SU, ...o });
const mk = (vs, fs, o, un) => new THREE.ShaderMaterial({ uniforms: un, vertexShader: vs, fragmentShader: FR3(fs), ...o });
export const blockM = mk(VB, FRAG, {}, uni({}));
export const plainM = (o = {}) => mk(VPL, FRAG, { side: o.side || THREE.FrontSide }, uni({ sd0: u(o.sd || .3), gold: u(o.gold || 0) }));
export const propM = (nm, o = {}) => mk(VPL, FRAG, { defines: { NMAP: 1 } }, uni({ nm: u(nm), sd0: u(o.sd || .6), gold: u(o.gold || 0) }));
// shadow twins
const PD = { side: THREE.DoubleSide, colorWrite: false };
export const depM = new THREE.ShaderMaterial({ ...PD, vertexShader: 'void main(){ vec4 p = vec4(position, 1.);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\ngl_Position = projectionMatrix * modelViewMatrix * p; }', fragmentShader: D0 });
// what lies behind the blocks: dark mortar
export const coreM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: allU({}), vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: LIGHT + 'varying vec3 vP; void main(){ gl_FragColor = vec4(airLight(vP) * .05, 1.); }' });
