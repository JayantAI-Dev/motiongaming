// Where people have played on the turf: worn creases and run-ups, rubber crumb gathered along the boards, patches of older grass.
// Noise by FastNoise Lite (MIT, github.com/Auburn/FastNoiseLite). Writes raw RGB, seen from above, 19 x 34.5 m.
//   npm i fastnoise-lite && node wear.mjs wear.rgb   then   ffmpeg -f rawvideo -pix_fmt rgb24 -s 512x928 -i wear.rgb -quality 86 ../img/wear.webp
// red = patches (light and shade), green = wear, blue = crumbs and scuffs
import FastNoiseLite from 'fastnoise-lite'; import fs from 'fs';
const W = 512, H = 928, out = Buffer.alloc(W * H * 3), mk = (seed, f, type, oct, frac = 'FBm') => { const n = new FastNoiseLite(seed); n.SetNoiseType(FastNoiseLite.NoiseType[type]); n.SetFrequency(f); n.SetFractalType(FastNoiseLite.FractalType[frac]); n.SetFractalOctaves(oct); return n };
const big = mk(3, .16, 'OpenSimplex2S', 4), mid = mk(8, .8, 'OpenSimplex2', 3), fine = mk(21, 3.2, 'OpenSimplex2', 3), scuff = mk(5, 1.5, 'OpenSimplex2', 3, 'Ridged'), warp = new FastNoiseLite(12); warp.SetDomainWarpType(FastNoiseLite.DomainWarpType.OpenSimplex2); warp.SetDomainWarpAmp(1.6); warp.SetFrequency(.35);
const g = (x, z, cx, cz, a, b) => Math.exp(-(((x - cx) / a) ** 2 + ((z - cz) / b) ** 2)), c = v => Math.max(0, Math.min(255, Math.round(v * 255)));
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const x = (i + .5) / W * 19 - 9.5, z = (j + .5) / H * 34.5 - 28, w = { x, y: z }; warp.DomainWrap ? warp.DomainWrap(w) : warp.DomainWarp(w);
  const patch = .5 + .34 * big.GetNoise(w.x, w.y) + .16 * mid.GetNoise(w.x, w.y), edge = Math.min(9.5 - Math.abs(x), z + 28, 6.5 - z);
  let use = 1.0 * g(x, z, -.35, .1, .55, .8) + .8 * g(x, z, .3, -17.5, .6, 1.3) + .55 * g(x, z, .6, -21, .5, 2.6) + .4 * g(x, z, .1, -4.4, .55, 2.4) + .5 * g(x, z, -.2, 3, .7, .7) + .35 * g(x, z, 5.6, -7.5, 1, 1) + .35 * g(x, z, -5.6, -10.5, 1, 1) + .3 * g(x, z, 2.8, -22.5, 1, 1) + .35 * (g(x, 0, -1.15, 0, .3, 1) + g(x, 0, 1.75, 0, .3, 1)) * (z < .4 && z > -18 ? 1 : 0); use = Math.min(1, use * (.62 + .75 * (.5 + .5 * mid.GetNoise(x, z))));
  const sc = Math.max(0, scuff.GetNoise(w.x, w.y * .45) - .35) * 1.2, crumb = Math.exp(-edge * 1.5) * (.55 + .6 * fine.GetNoise(x, z)) + Math.max(0, fine.GetNoise(x * 1.7, z * 1.7) - .38) * .8;
  const o = (j * W + i) * 3; out[o] = c(patch); out[o + 1] = c(use * .8 + sc * use * .5); out[o + 2] = c(crumb + sc * .22);
}
fs.writeFileSync(process.argv[2], out);
