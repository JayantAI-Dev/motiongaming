// The four corners of Kesarvan: how the land lies, what grows there, and the light.
// Distances are metres. North is -z, east is +x. The walkable forest is a circle of about 118 m.
export const R = 118;
const p = o => o;
export const PLACES = {
  meadow: p({
    name: 'Bada Maidan', seed: 11, base: 2.4, hills: 1.6, start: [2, 100, 0],
    clear: [[0, -8, 40], [-70, 34, 15], [62, -58, 22], [2, 98, 9], [30, 40, 9]], water: [[62, -60, 13, 10]], level: 1.55,
    paths: [[[2, 118], [3, 96], [-4, 70], [4, 45], [0, 22], [-8, -10], [6, -42], [40, -52], [58, -44]], [[-4, 68], [-30, 58], [-52, 44], [-70, 34], [-72, 4], [-50, -30], [-20, -44], [6, -42]], [[4, 45], [30, 40], [62, 22], [72, -10], [58, -44]]],
    trees: { sal: 5, saltall: 2.4, tendu: 1.4, palash: .5, sapling: 3 }, dens: 1, bamboo: [[-40, -62, 4], [84, 44, 5]], banyan: [[24, 62], [-44, 8]], dead: [[36, -34]], mounds: [[-26, -58], [48, 58]], rocks: 26, tall: [[-26, -22, 12, 1], [22, -26, 12, 1], [-24, 14, 9, 1], [30, 4, 10, .9], [48, -34, 8, 1], [-84, 24, 8, .8]],
    cover: { grass: 1.05, dry: .7, fern: .2, bush: .8, lantana: .5, litter: 1 }, tint: [1, .96, .82], gtint: [.95, .86, .72],
    sun: [118, 19], sunC: '#ffd09a', sunI: 4.6, hemi: ['#c3d2ea', '#7a6240', .55], env: .62, shade: [.72, 1], ex: .98, tcol: [1.02, 1, .97], sat: 1.06, bloom: .42, vig: .26, beam: .95, rays: .22, wind: .35,
    sky: { top: ['#5d88bd', .8], mid: ['#e6c9a8', .95], low: ['#ffd29a', 1.05], cloud: ['#ffe3c2', 1.05], shade: ['#a58f94', .8], glow: ['#ffb566', 1], ck: [1.1, .5, .28, 2] }, fogA: ['#b9b7a8', .62], fogB: ['#ffc988', 1.0], fogK: [.0034, .022, .3, 2],
  }),
  lake: p({
    name: 'Moti Jheel', seed: 23, base: 2.6, hills: 2, start: [-6, 98, 0],
    clear: [[0, 40, 13], [-62, -4, 14], [8, -74, 20], [66, -10, 10], [-6, 96, 9], [52, 42, 12]], water: [[4, -16, 50, 34], [34, 8, 18, 14]], level: 1.9,
    paths: [[[-6, 118], [-6, 96], [2, 66], [0, 38], [-34, 32], [-60, 12], [-62, -12], [-52, -46], [-22, -64], [8, -66], [40, -60], [64, -36], [68, -6], [58, 34], [30, 44], [0, 38]], [[58, 34], [86, 40], [96, 10]]],
    trees: { sal: 2, tendu: 3, palash: 2.2, saltall: .8, sapling: 2.2 }, dens: .82, bamboo: [[-88, 30, 5], [84, -50, 4]], banyan: [[-36, 44], [34, -76], [-78, -34]], dead: [[62, 14], [-48, 16]], mounds: [[80, 24]], rocks: 34, tall: [[-50, 22, 9, 1], [58, 30, 10, .9], [36, -50, 9, .8], [-40, -50, 10, 1]],
    ruins: [['chhatri', -53, -8, 0, 1.15], ['chhatri', 40, -53, .5, .95], ['ghat', -47, -18, Math.PI / 2], ['gate', 8, -82, 0], ['wall', -16, -84, 0, 9], ['wall', 32, -85, .06, 9], ['wall', -34, -78, -.5, 6], ['chhatri', 8, -20, 0, 1.3], ['pillar', -8, -70, 0], ['pillar', 24, -71, .4]], isle: [[8, -20, 7.5, 2.35]],
    cover: { grass: 1, dry: .45, fern: .4, bush: .9, lantana: .8, litter: .7 }, tint: [.94, 1, .8], gtint: [.92, 1, .72],
    sun: [-128, 24], sunC: '#ffc98c', sunI: 4.8, hemi: ['#bcd0ec', '#7d6643', .55], env: .7, shade: [.7, 1], ex: .95, tcol: [1.03, 1, .95], sat: 1.08, bloom: .4, vig: .24, beam: .7, rays: .22, wind: .5,
    sky: { top: ['#4f86c4', .85], mid: ['#cfd3d2', .95], low: ['#ffdcae', 1], cloud: ['#fff0dc', 1.1], shade: ['#98a0b4', .85], glow: ['#ffbe78', 1], ck: [1.2, .47, .24, 7] }, fogA: ['#a9b7bd', .66], fogB: ['#ffd49a', 1], fogK: [.0026, .012, .22, 1.9],
  }),
  bamboo: p({
    name: 'Bansivan', seed: 37, base: 3, hills: 3.4, start: [0, 100, 0],
    clear: [[0, 98, 8], [-60, -36, 15], [44, 34, 14], [70, -62, 15], [0, -10, 13]], water: [[-14, 30, 9, 7], [-4, 22, 9, 6], [6, 16, 9, 6], [18, 10, 9, 6], [30, 6, 10, 7], [44, 0, 9, 7], [58, -6, 10, 7], [74, -12, 12, 7], [92, -18, 14, 8]], level: 1.95,
    paths: [[[0, 118], [0, 98], [-10, 74], [-30, 50], [-40, 24], [-30, 0], [0, -10], [24, -26], [48, -48], [70, -62]], [[-40, 24], [-62, -4], [-60, -36], [-34, -58], [0, -56], [24, -26]], [[-10, 74], [20, 62], [44, 36], [66, 26], [84, 8]]],
    trees: { sal: 1.4, tendu: 2, saltall: 1.2, sapling: 1.5 }, dens: .5, groves: 1, bamboo: [], banyan: [[-18, -34], [58, 58]], dead: [[-74, 14]], mounds: [[-60, -44], [-70, -34], [-52, -28], [52, 40]], rocks: 46, tall: [[44, 34, 11, .9], [0, -10, 9, .7]], camp: [74, -68, -2.2],
    cover: { grass: 1, dry: .1, fern: 1.3, bush: 1, lantana: .4, litter: .8 }, tint: [.9, .95, .72], gtint: [.84, .92, .56], rain: 1,
    sun: [40, 58], sunC: '#dfe9ea', sunI: 1.5, hemi: ['#c9dbe4', '#4c5a3c', 1.0], env: .95, shade: [.62, .8], ex: 1.12, tcol: [1.0, 1, 1.01], sat: .96, bloom: .3, vig: .32, beam: .55, rays: 0, wind: .75, wet: 1,
    sky: { top: ['#8fa2ae', .75], mid: ['#b4c2c8', .85], low: ['#c9d3d2', .9], cloud: ['#c3ccd2', .95], shade: ['#6d7a86', .7], glow: ['#e6eef0', .25], ck: [.8, .3, .4, 4] }, fogA: ['#aeb4b6', .58], fogB: ['#ccd0d0', .68], fogK: [.0062, .016, .16, 2],
  }),
  night: p({
    name: 'Chand Kund', seed: 53, base: 2.6, hills: 2.4, start: [4, 98, 0], night: 1,
    clear: [[0, -24, 32], [4, 96, 9], [-62, -58, 13], [56, 20, 13]], water: [[0, -28, 21, 15], [14, -20, 11, 9]], level: 1.7,
    paths: [[[4, 118], [4, 96], [10, 66], [2, 38], [0, 10], [-28, -4], [-40, -34], [-60, -56]], [[2, 38], [32, 30], [56, 20], [58, -14], [36, -40], [6, -56], [-30, -56], [-60, -56]]],
    trees: { sal: 3, saltall: 2, tendu: 2, sapling: 2 }, dens: .85, bamboo: [[72, -52, 5]], banyan: [[34, 48], [-36, 20]], dead: [[27, -10], [-30, -46]], mounds: [[60, 28]], rocks: 60, kopje: [[-70, -68, 12]], tall: [[-14, 2, 10, 1], [34, 12, 10, .8], [-36, -26, 9, 1], [28, -44, 10, 1]],
    cover: { grass: .9, dry: .7, fern: .4, bush: .9, lantana: .3, litter: .9 }, tint: [.86, .98, .92], gtint: [.86, .96, .9],
    sun: [152, 40], sunC: '#9fbcf0', sunI: 2.6, hemi: ['#6f86b4', '#3a4050', .95], env: 1.05, shade: [.62, 1], ex: 1.5, tcol: [.97, 1, 1.05], sat: .82, bloom: .75, vig: .4, beam: .75, rays: .1, wind: .3,
    sky: { top: ['#0b1730', .9], mid: ['#1c3154', .9], low: ['#3b5070', .85], cloud: ['#6d83ab', .6], shade: ['#1a263f', .6], glow: ['#a9c2ff', .22], ck: [1.1, .52, .3, 9] }, fogA: ['#22344f', .75], fogB: ['#6d8ab8', .8], fogK: [.0034, .017, .24, 1.8],
  }),
  // the last morning: the night place again, at first light
  dawn: p({ like: 'night', night: 0, sun: [118, 11], sunC: '#ffba7a', sunI: 4.4, hemi: ['#b9c6e6', '#6d5540', .6], env: .75, ex: 1.0, tcol: [1.03, .99, .97], sat: 1.08, bloom: .5, vig: .26, beam: 1.0, rays: .26, tint: [1, .97, .84], gtint: [1.02, .95, .78],
    sky: { top: ['#5b7fb6', .75], mid: ['#f0b48c', .9], low: ['#ffc07a', 1.1], cloud: ['#ffcfa8', 1], shade: ['#8f7690', .75], glow: ['#ff9f4e', 1.1], ck: [1.1, .5, .28, 9] }, fogA: ['#c0a99c', .62], fogB: ['#ffbd7c', 1.0], fogK: [.0032, .02, .24, 1.8] }),
};
for (const k in PLACES) { const q = PLACES[k]; q.key = k; if (q.like) PLACES[k] = { ...PLACES[q.like], ...q } ; PLACES[k].tintOut = PLACES[k].tcol }
