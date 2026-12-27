// How bright the floor is, measured from the baked picture: u16 width, u16 depth, then moon bytes and lamp bytes, one per half metre.
export function luxFrom(buf) {
  const v = new DataView(buf), w = v.getUint16(0, true), d = v.getUint16(2, true), M = new Uint8Array(buf, 4, w * d), A = new Uint8Array(buf, 4 + w * d, w * d);
  const s = (T, x, z) => { x = Math.max(0, Math.min(w - 1.001, x * 2 - .5)); z = Math.max(0, Math.min(d - 1.001, z * 2 - .5)); const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, k = j * w + i; return ((T[k] * (1 - a) + T[k + 1] * a) * (1 - b) + (T[k + w] * (1 - a) + T[k + w + 1] * a) * b) / 255 };
  return (x, z) => [s(M, x, z), s(A, x, z)];
}
