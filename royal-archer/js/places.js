// The four places: sky, sun and air. Directions match tools/forts.py.
const S = (x, y, z) => [Math.atan2(x, -z) * 180 / Math.PI, Math.asin(y / Math.hypot(x, y, z)) * 180 / Math.PI];
export const PLACES = {
  village: { name: 'Potters’ Village', sub: 'Mitti Dhani, under the fort', sky: 'village', sun: S(.62, .42, .48), sunC: '#ffdcae', sunI: 5.2, env: .75, hemi: ['#a9c4f2', '#c99a62', .5], low: '#e8b987', fog: '#e9c49c', fogSun: '#ffe0b0', fogK: [.0010, .0012, .10], wind: .35, grade: [1, 1, 1.01], sat: 1.04, ex: .86, bloom: .45, vig: .25 },
  court: { name: 'Suraj Mahal Court', sub: 'Inside the palace gates', sky: 'court', sun: S(-.55, .50, .52), sunC: '#ffd09a', sunI: 5.0, env: .7, hemi: ['#a8b8ea', '#d09a68', .5], low: '#e2ab80', fog: '#eebd97', fogSun: '#ffd9a8', fogK: [.0012, .0010, .08], wind: .4, grade: [1, 1, 1.01], sat: 1.04, ex: .86, bloom: .45, vig: .28 },
  lake: { name: 'Lake Palace', sub: 'Sunset over Neel Sagar', sky: 'lake', sun: S(-.70, .30, -.42), sunC: '#ffb36e', sunI: 5.0, env: .75, hemi: ['#a59fd2', '#d8a27c', .5], low: '#e39a6c', fog: '#eaa582', fogSun: '#ffcf96', fogK: [.0008, .0012, .10], wind: .5, water: ['#173e4c', '#3e7f7c', '#fff1dc'], grade: [1.02, .99, .99], sat: 1.12, ex: .90, bloom: .55, vig: .28 },
  night: { name: 'Fort at Diwali', sub: 'The ramparts of Amargarh', sky: 'night', sun: S(-.386, .407, -.828), sunC: '#aebcff', sunI: .35, key: [[.55, .62, .60], '#ffb36a', 2.1], env: 1.0, hemi: ['#7f86c8', '#e08a48', 1.0], low: '#141a38', fog: '#1c2040', fogSun: '#33375c', fogK: [.0012, .0010, .05], wind: .4, grade: [1.02, 1, 1.02], sat: 1.12, ex: 1.35, bloom: .85, vig: .35 },
};
export const ORDER = ['village', 'court', 'lake', 'night'];
