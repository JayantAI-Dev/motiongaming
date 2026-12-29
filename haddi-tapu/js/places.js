// The island of Haddi Tapu: four places to walk and four roads to drive. How the land lies, what grows there, and the light.
// Distances are metres. North is -z, east is +x. A place to walk is a circle of about 118 m; a road is a valley that runs from +z to -z.
export const R = 118;
const jungle = { fig: 4, kapok: 1.6, gum: 3, palm: 2.2, treefern: 3.4, cycad: 2.2, sapling: 2 };
const morning = { sun: [-118, 30], sunC: '#ffdfb0', sunI: 4.8, hemi: ['#bfd8f2', '#6d6a44', .6], env: .72, shade: [.72, 1], ex: 1.02, tcol: [1.02, 1, .97], sat: 1.1, bloom: .4, vig: .24, beam: .9, rays: .2, wind: .55,
  sky: { top: ['#3f86cf', .9], mid: ['#bcd6e4', .98], low: ['#ffe9c8', 1.02], cloud: ['#fff6e6', 1.15], shade: ['#93a6bd', .9], glow: ['#ffcf8c', 1], ck: [1.2, .47, .26, 3] }, fogA: ['#a9bfc6', .7], fogB: ['#ffe0b0', 1], fogK: [.0026, .010, .2, 2] };
const rainy = { sun: [40, 52], sunC: '#e6eee8', sunI: 1.9, hemi: ['#c4d9dc', '#4a5a3a', 1.0], env: .95, shade: [.62, .85], ex: 1.12, tcol: [1, 1, 1], sat: 1.0, bloom: .32, vig: .3, beam: .6, rays: .05, wind: .9, wet: 1, rain: 1,
  sky: { top: ['#7e949e', .72], mid: ['#aabbbf', .85], low: ['#c6d2ce', .92], cloud: ['#bfcbce', .95], shade: ['#5f6f78', .7], glow: ['#e6eef0', .25], ck: [.8, .3, .4, 4] }, fogA: ['#a3b0ae', .58], fogB: ['#c9d2cc', .7], fogK: [.0056, .015, .16, 2] };
const moon = { night: 1, sun: [150, 42], sunC: '#a9c4f2', sunI: 2.5, hemi: ['#7c98c6', '#47525e', 1.5], env: 1.3, shade: [.5, .9], ex: 1.62, tcol: [.96, 1, 1.05], sat: .85, bloom: .8, vig: .4, beam: .8, rays: .1, wind: .35,
  sky: { top: ['#0b1730', .9], mid: ['#1a3052', .9], low: ['#3a5070', .85], cloud: ['#6d83ab', .6], shade: ['#1a263f', .6], glow: ['#a9c2ff', .22], ck: [1.1, .52, .3, 9] }, fogA: ['#20324c', .75], fogB: ['#6886b2', .8], fogK: [.0036, .016, .24, 1.8] };
const ember = { sun: [-160, 13], sunC: '#ff9a58', sunI: 3.9, hemi: ['#b4a6b2', '#6e5244', 1.7], env: 1.15, shade: [.55, 1], ex: 1.16, tcol: [1, .99, .97], sat: .94, bloom: .5, vig: .3, beam: 1.1, rays: .26, wind: .6, ash: 1, lava: 1,
  sky: { top: ['#3b3444', .8], mid: ['#8d5a4e', .9], low: ['#ff9b52', 1.05], cloud: ['#8b5f58', .95], shade: ['#2c2430', .8], glow: ['#ff7a34', 1.2], ck: [.9, .36, .34, 6] }, fogA: ['#6f5f60', .62], fogB: ['#f59a62', .8], fogK: [.0044, .013, .2, 2] };
const p = o => o;
export const PLACES = {
  coast: p({
    ...morning, name: 'Wreck Beach', seed: 11, base: 3, hills: 1.8, start: [-34, 66, 2.6], sea: 1, level: 1.3, vol: [40, -1],
    clear: [[58, -18, 27], [14, 44, 9], [22, -70, 14], [80, 52, 13]], water: [[-150, 0, 112, 330]],
    paths: [[[-30, 70], [-8, 56], [14, 44], [36, 26], [52, 4], [58, -20], [46, -50], [22, -70], [-6, -78], [-26, -70]], [[14, 44], [44, 50], [80, 52], [92, 20], [78, -8], [58, -20]]],
    trees: { ...jungle, palm: 5 }, dens: 1, banyan: [[30, 66], [92, -30]], dead: [[36, -34]], rocks: 60, tall: [[50, -8, 13, 1], [70, -30, 12, 1], [38, -46, 9, .9], [26, 34, 8, .9]],
    cover: { grass: 1.05, dry: .1, fern: 1, bush: .8, flower: .8, taro: 1 }, tint: [1, 1, .84], gtint: [.98, 1, .78], ttint: [1.9, 1.72, 1.38], wcol: '#0d3f46',
  }),
  valley: p({
    ...rainy, name: 'Horn Valley', seed: 29, base: 3.2, hills: 3, start: [0, 100, 0], level: 2.0, vol: [-30, -1],
    clear: [[0, 98, 9], [-54, -20, 24], [40, 40, 20], [54, -56, 21], [-6, 16, 12]], water: [[-24, 44, 11, 8], [-12, 36, 10, 7], [0, 30, 9, 6], [12, 22, 9, 6], [24, 14, 10, 7], [40, 8, 11, 8], [58, 2, 14, 9], [80, -6, 16, 10]],
    paths: [[[0, 118], [0, 98], [-12, 78], [-34, 62], [-46, 36], [-52, 6], [-54, -22], [-30, -46], [4, -52], [34, -54], [56, -58]], [[-12, 78], [18, 64], [40, 42], [60, 24]], [[-52, 6], [-24, 8], [-6, 14], [6, -10], [4, -52]]],
    trees: jungle, dens: .95, banyan: [[-24, -78], [82, 34]], dead: [[-74, 14], [36, -20]], rocks: 60, tall: [[40, 40, 13, .95], [-40, -8, 11, 1], [44, -46, 11, .9]],
    cover: { grass: 1, dry: 0, fern: 1.5, bush: 1, flower: .5, taro: 1.6 }, tint: [.92, .98, .76], gtint: [.86, .96, .62],
  }),
  night: p({
    ...moon, name: 'Station 9', seed: 53, base: 2.8, hills: 2.2, start: [4, 98, 0], level: 1.7, vol: [14, -1], camp: [0, -22],
    clear: [[0, -22, 25], [4, 96, 9], [-62, -56, 14], [58, 20, 15]], water: [[60, 24, 12, 9]],
    paths: [[[4, 118], [4, 96], [10, 66], [2, 38], [0, 6], [0, -24], [-28, -36], [-60, -56]], [[2, 38], [32, 32], [56, 38], [74, 12], [52, -12], [20, -26]], [[10, 66], [-28, 56], [-50, 24], [-44, -8], [-22, -22]]],
    trees: jungle, dens: .95, banyan: [[34, 56], [-66, 40]], dead: [[24, -48], [-30, 4]], rocks: 50, tall: [[-14, 22, 11, 1], [30, 8, 11, .95], [-36, 40, 10, 1], [28, -42, 9, 1]],
    cover: { grass: 1, dry: .2, fern: 1.2, bush: .9, flower: .3, taro: 1.2 }, tint: [.86, .98, .9], gtint: [.84, .96, .86],
  }),
  ash: p({
    ...ember, name: 'The Lighthouse', seed: 71, base: 3.6, hills: 3.4, start: [70, 78, .75], sea: 1, level: 1.3, vol: [60, .6], house: [-34, -60],
    clear: [[30, 20, 26], [-20, -30, 20], [70, 78, 10], [-30, -60, 16]], water: [[-150, -60, 100, 230]], bare: .9,
    paths: [[[80, 92], [70, 78], [56, 52], [34, 26], [10, 2], [-14, -24], [-30, -50], [-36, -66]], [[34, 26], [64, 8], [60, -30], [26, -50], [-14, -52], [-32, -56]]],
    trees: { pine: 3, gum: 1.2, palm: 2, dead: 1.6, cycad: 2, treefern: .8, sapling: .6 }, dens: .62, banyan: [], dead: [[20, 40], [-6, -8]], rocks: 120, tall: [[44, 40, 11, .9], [-22, -36, 9, .8], [54, -10, 11, .9]],
    cover: { grass: .8, dry: .9, fern: .4, bush: .6, flower: .1, taro: .2 }, tint: [.86, .82, .68], gtint: [.82, .76, .6], ttint: [.72, .66, .64], ltint: [.62, .56, .54], rtint: [.55, .5, .5], wcol: '#1d2a30',
  }),
  // roads
  road1: p({ ...morning, name: 'Old Jeep Road', seed: 101, road: { len: 1500, bend: 26, s: 1.3 }, base: 3, hills: 2.4, level: 0, vol: [-8, -1], clear: [], paths: [], water: [], trees: jungle, dens: 1, rocks: 190, tall: [], sun: [-140, 34],
    cover: { grass: 1.1, dry: .1, fern: 1.3, bush: 1, flower: .7, taro: 1.4 }, tint: [1, 1, .84], gtint: [.98, 1, .76], ttint: [1.15, .92, .74] }),
  road2: p({ ...morning, name: 'Stampede Flats', seed: 131, road: { len: 1500, bend: 20, s: 4.1 }, base: 3, hills: 1.6, level: 0, vol: [6, -1], clear: [], paths: [], water: [], open: 1, trees: { palm: 1.4, gum: 2, cycad: 2.4, treefern: 1, sapling: 1.2, fig: .7 }, dens: .42, rocks: 150, tall: [], sun: [128, 22], sunC: '#ffc27e', wind: .8,
    cover: { grass: 1.25, dry: .22, fern: .6, bush: .7, flower: .5, taro: .5 }, tint: [1, .97, .78], gtint: [.88, .92, .56], ttint: [1.35, 1.08, .8], fogA: ['#b9bdb0', .7], fogB: ['#ffd090', 1.05] }),
  road3: p({ ...moon, name: 'Kalia’s Pass', seed: 151, road: { len: 1500, bend: 28, s: 2.2 }, base: 3, hills: 2.8, level: 0, vol: [4, -1], clear: [], paths: [], water: [], trees: jungle, dens: 1, rocks: 200, tall: [], wet: .7, rain: 1,
    cover: { grass: 1, dry: 0, fern: 1.4, bush: 1, flower: .3, taro: 1.4 }, tint: [.86, .98, .9], gtint: [.84, .96, .86], ttint: [.9, .85, .8] }),
  road4: p({ ...ember, name: 'The Burning Road', seed: 173, road: { len: 1600, bend: 24, s: 5.6 }, base: 3, hills: 2.6, level: 0, vol: [170, .6], clear: [], paths: [], water: [], trees: { pine: 3, dead: 2.2, gum: 1.4, palm: 1.2, cycad: 1.4, sapling: .6 }, dens: .66, rocks: 240, tall: [], bare: .6,
    cover: { grass: .7, dry: .9, fern: .4, bush: .6, flower: 0, taro: .2 }, tint: [.86, .8, .66], gtint: [.8, .72, .56], ttint: [.66, .58, .55], ltint: [.6, .54, .52], rtint: [.5, .46, .46] }),
};
for (const k in PLACES) { PLACES[k].key = k; PLACES[k].tintOut = PLACES[k].tcol }
