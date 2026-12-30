// Hours and weather. Any hour goes with any weather: "gold+rain". The hours themselves are LOOKS in trail.js
export const HOURS = [['dawn', 'Dawn'], ['noon', 'Noon'], ['day', 'Afternoon'], ['gold', 'Dusk'], ['night', 'Night']];
export const SKIES = [['clear', 'Clear'], ['fog', 'Fog'], ['rain', 'Rain'], ['snow', 'Snow'], ['turning', 'Changing']];
// sun, hemi, env: times the light of the hour. grey: how far its colours go to the grey of the weather. fog: times as thick, never less than min. see: how far the others see
export const WEATHER = {
  fog: { sun: .42, hemi: .85, env: .80, grey: .70, c: '#b6c0c6', fog: 4, min: .0070, h: 14, far: .0009, clouds: .4, sat: .90, gust: .5, mist: 2.2, see: .62, ex: 1.05 },
  rain: { sky: 'storm', sun: .26, hemi: .82, env: .62, grey: .85, c: '#77838e', fog: 2, min: .0030, h: 20, far: .0006, clouds: 0, sat: .82, gust: 1.8, mist: 1.4, rain: .8, wet: 1, dryK: .2, see: .85, ex: 2.0 },
  snow: { sky: 'ice', sun: .34, hemi: .95, env: .80, grey: .80, c: '#a9b4be', fog: 2.4, min: .0036, h: 24, far: .0007, clouds: 0, sat: .80, gust: 1, mist: 1.2, snow: .8, cover: .85, dryK: .55, see: .8, ex: 1.0 },
};
// lower sun, darker clouds: how much the eye opens in bad weather at each hour
export const OPEN = { dawn: 1.6, noon: 1, day: 1.3, gold: 1.4 };
// how much of the sun still comes through as hard light at each hour (no white glare on a wet road from a low sun). The sky gives back what it loses
export const HARD = { dawn: .45, noon: 1, day: .75, gold: .18 };
export const TURN = { stay: [110, 200], take: 28, wet: 14, dry: 70, cover: 60, melt: 80, order: ['clear', 'fog', 'clear', 'rain', 'clear', 'snow'] };   // seconds: how long a weather stays, how long it takes to come, to get wet, to dry, to turn white, to melt
