// The bullet and what it meets. Metres, seconds
export const BULLET = {
  v0: 620, g: 9.81, drag: .00060,     // speed at the muzzle, gravity, how much the air slows it (per metre)
  wind: 5.2,                          // sideways push for every m/s of wind. More than real, so that wind matters at the distances of the game
  zero: 120,                          // the scope is set so that the bullet hits the middle at this distance
  step: 1 / 240, min: 90,             // longest piece of flight worked out at once, and the speed below which it falls dead
};
// deep: how thick a piece it can go through at full speed (m). keep: share of its speed left after the thickest. skip: it glances off when it comes in flatter than this (degrees). lose: share of speed lost then
export const STUFF = {
  wood: { deep: .22, keep: .45 }, plank: { deep: .22, keep: .45 }, bunk: { deep: .22, keep: .45 }, cloth: { deep: 1.8, keep: .92 }, leaf: { deep: 3, keep: .97 }, glass: { deep: .12, keep: .90 },
  plaster: { deep: .16, keep: .35 }, metal: { deep: .012, keep: .4, skip: 14, lose: .35 }, hull: { deep: .012, keep: .4, skip: 16, lose: .35 }, deck: { deep: .02, keep: .4, skip: 12, lose: .4 }, enamel: { deep: .012, keep: .4, skip: 14, lose: .35 }, gold: { deep: .012, keep: .4, skip: 14, lose: .35 },
  rock: { deep: 0, skip: 11, lose: .45 }, stone: { deep: 0, skip: 10, lose: .45 }, rubble: { deep: 0, skip: 9, lose: .5 }, asph: { deep: 0, skip: 9, lose: .45 }, dirt: { deep: 0, skip: 4, lose: .6 }, water: { deep: 0, skip: 6, lose: .5 },
};
export const BOUNCES = 2;
