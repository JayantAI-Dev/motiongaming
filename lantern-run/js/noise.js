// Small seeded noise helpers: 3D value-gradient noise for cave shapes, periodic 2D noise for tileable textures.
export function rng(seed) {
  let s = (seed * 9301 + 49297) % 233280 || 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 };
}

function perm(seed) {
  const r = rng(seed), p = new Uint8Array(512), a = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]] }
  for (let i = 0; i < 512; i++) p[i] = a[i & 255];
  return p;
}
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;
function grad3(h, x, y, z) {
  const u = (h & 15) < 8 ? x : y, v = (h & 15) < 4 ? y : ((h & 15) === 12 || (h & 15) === 14) ? x : z;
  return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
}
export function makeNoise3(seed) {
  const p = perm(seed);
  const n = (x, y, z) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = fade(x), v = fade(y), w = fade(z);
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
    return lerp(lerp(lerp(grad3(p[AA], x, y, z), grad3(p[BA], x - 1, y, z), u), lerp(grad3(p[AB], x, y - 1, z), grad3(p[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(grad3(p[AA + 1], x, y, z - 1), grad3(p[BA + 1], x - 1, y, z - 1), u), lerp(grad3(p[AB + 1], x, y - 1, z - 1), grad3(p[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  };
  n.fbm = (x, y, z, oct = 4) => { let a = 0.5, f = 1, s = 0; for (let i = 0; i < oct; i++) { s += a * n(x * f, y * f, z * f); a *= 0.5; f *= 2.03 } return s };
  return n;
}

// Periodic 2D gradient noise with period P (integer cells), for seamless textures.
export function makeNoise2P(seed) {
  const p = perm(seed);
  const g = (ix, iy, P, x, y) => {
    const h = p[(p[((ix % P) + P) % P & 255] + (((iy % P) + P) % P)) & 511] & 7;
    const a = h * Math.PI / 4; return Math.cos(a) * x + Math.sin(a) * y;
  };
  return (x, y, P) => {
    const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fade(fx), v = fade(fy);
    return lerp(lerp(g(X, Y, P, fx, fy), g(X + 1, Y, P, fx - 1, fy), u), lerp(g(X, Y + 1, P, fx, fy - 1), g(X + 1, Y + 1, P, fx - 1, fy - 1), u), v);
  };
}
