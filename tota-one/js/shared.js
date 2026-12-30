// Things every surface needs: tiling noise, and the light and marks of the fire (a small picture of the whole forest).
import * as THREE from 'three';
export const PLAY = 2560;   // metres across the ground where fire can spread
let noiseT = null; export function noise() {   // tiling grain: r soft clumps, g grit, b ripples
  if (noiseT) return noiseT; const n = 256, D = new Uint8Array(n * n * 4), H = [0, 1, 2].map(() => new Float32Array(n * n)); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const val = (p, a, out) => { const g = Float32Array.from({ length: p * p }, r); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * p, v = y / n * p, i = u | 0, j = v | 0, f = (u - i) ** 2 * (3 - 2 * (u - i)), h = (v - j) ** 2 * (3 - 2 * (v - j)), q = (a, b) => g[(b % p) * p + a % p]; out[y * n + x] += a * ((q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - h) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * h - .5) } };
  for (const [p, a] of [[6, .5], [13, .35], [29, .3], [64, .25]]) val(p, a, H[0]); for (const [p, a] of [[32, .3], [64, .5], [128, .6]]) val(p, a, H[1]);
  for (let k = 0; k < 70; k++) { const a = r() * 6.283, f = 3 + r() ** 1.5 * 26, kx = Math.round(Math.cos(a) * f), kz = Math.round(Math.sin(a) * f), L = Math.hypot(kx, kz) || 1, A = 1 / L ** 1.15, ph = r() * 6.283; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[2][y * n + x] += A * Math.sin((kx * x + kz * y) / n * 6.2831853 + ph) }
  for (let i = 0; i < n * n; i++) { D[i * 4] = 128 + H[0][i] * 190; D[i * 4 + 1] = 128 + H[1][i] * 170; D[i * 4 + 2] = Math.max(0, Math.min(255, 128 + H[2][i] * 52)); D[i * 4 + 3] = 255 } const t = noiseT = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// fireT: red burning, green burnt, blue wet, alpha about to burn. glowT: how much light the fire throws around.
export const FIRE = { fireT: { value: null }, glowT: { value: null }, glowK: { value: 1 }, lamp: { value: new THREE.Vector4(0, 0, 60, 0) } };   // lamp: the searchlight at night, x z radius strength
export const FIRE_FN = `uniform sampler2D fireT, glowT; uniform float glowK; uniform vec4 lamp;
vec4 fireAt(vec2 p){ vec2 u = p / ${PLAY}. + .5; vec2 e = step(vec2(.004), u) * step(u, vec2(.996)); return texture2D(fireT, u) * e.x * e.y; }
vec3 glowAt(vec3 p){ vec2 u = p.xz / ${PLAY}. + .5; vec2 e = smoothstep(vec2(0.), vec2(.05), u) * smoothstep(vec2(1.), vec2(.95), u); return vec3(1., .36, .09) * texture2D(glowT, u).r * e.x * e.y * glowK * 3.2 + vec3(.95, .92, .80) * lamp.w * smoothstep(lamp.z, lamp.z * .25, distance(p.xz, lamp.xy)); }`;
