// The invisible flight line through the city. Buildings stay low under it, hazards sit near it,
// and the sky lanterns trace it. s = distance flown (world z = -s).
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

let P = [0, 0, 0, 0, 0, 0];
export function setPathSeed(seed) {
  const r = rng(seed * 977 + 13);
  P = P.map(() => r() * Math.PI * 2);
}

export function pathX(s) {
  const k = Math.max(0, Math.min(1, s / 400)); // the first stretch is almost straight
  return k * (17 * Math.sin(s * 0.0058 + P[0]) + 11 * Math.sin(s * 0.0131 + P[1]) + 4 * Math.sin(s * 0.029 + P[2]));
}
export function pathY(s) {
  return 36 + 8 * Math.sin(s * 0.0047 + P[3]) + 5 * Math.sin(s * 0.0119 + P[4]);
}
export function pathParams() { return P }
