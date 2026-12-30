// The air of the valley. Haze: what the air itself scatters, blue most of all, so far mountains turn blue. Mist lies on the valley floor. Shafts: how much the sunlight in the air follows the shadows.
// Per hour: [haze strength, haze colour, mist strength, height of the mist in metres, clouds drifting over the sky 0 to 1]
export const AIR = {
  day: [1.0, '#5f9ac4', .0016, 7, .55], dawn: [1.0, '#8aa2bd', .0075, 8, .4], noon: [.8, '#5c9ccc', .0005, 6, .6], gold: [1.0, '#a09aa0', .0035, 7, .45], mist: [.7, '#9fb0c0', .010, 12, .3], storm: [.6, '#6d7f92', .0045, 10, 0], night: [.6, '#33476e', .0035, 7, .25] };
export const HAZE = { beta: [.00020, .00040, .00070], gain: .62 }, SHAFTS = { k: .85, gain: 1.35 }, CLOUDS = { high: 900, drift: [.0032, .0014], scale: .00125 };
