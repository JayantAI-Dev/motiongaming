// How a body moves. Speeds in m/s, times in seconds
export const PLAYER = {
  walk: 4, run: 6.6, crouch: 2.3, crawl: 1.1, aim: .45,           // aim: times the speed while looking through the glass
  start: 9, runUp: 4.5, stop: 11, turn: 7, air: 1.6,              // how fast the speed follows the wish: from standing, up to a run, stopping, turning round, in the air
  up: .55, down: .12, steepest: .9,                               // on a slope of 1:1: share of speed lost climbing, won going down. steepest: slope counted at most
  slide: 1.15, slideG: 7, slideMax: 7,                            // ground steeper than this carries one down
  runFor: 14, rest: 5, climbCost: 1.3, jumpCost: .10, vaultCost: .12, tired: .25,   // seconds of running and of full rest, extra cost uphill, share for a jump and a vault, and how much must come back before one can run again
  jump: 4.4, fallG: 13, safe: 8.5, hurt: .11, heavy: 5.5, slow: .45,                // speed of a landing that does no harm, harm per m/s above, a landing that is felt, seconds one is slow after it
};
// what a step sounds like: material of the floor -> [sound, pitch, loudness, how far it carries]
export const STEPS = { plank: ['stepP', 1, 1, 1.15], wood: ['stepP', 1.05, 1, 1.15], bunk: ['stepP', .9, 1, 1.1], deck: ['stepM', .9, 1, 1.3], metal: ['stepM', 1, 1, 1.35], hull: ['stepM', .9, 1, 1.35], rock: ['stepS', 1, 1, 1], stone: ['stepS', 1.05, 1, 1], rubble: ['stepR', .9, 1, 1.15], road: ['stepR', 1, 1, 1], grass: ['stepG', 1, 1, .9], snow: ['stepN', 1, 1, .8], water: ['stepW', 1, 1, 1.2], cloth: ['stepG', .8, .8, .7] };
