// Things one throws, the knife, explosions and what a car can take
export const THROWS = {   // fuse: seconds, v: metres a second, have: how many one carries
  frag: { name: 'Grenade', text: 'Loud. Walls and slopes protect from it, you too.', fuse: 3, v: 15, have: 2 },
  smoke: { name: 'Smoke', text: 'Nobody sees through it for a while.', fuse: 1.3, v: 14, have: 3, r: 6, last: 16, need: { trek: 1 } },
  decoy: { name: 'Decoy', text: 'Sounds like shots, and draws them away.', fuse: 1, v: 17, have: 3, last: 7, every: .8, loud: 75, need: { trek: 2 } },
};
export const TOSS = { up: .20, wind: .32, time: .85, skip: .42, roll: .55, clink: 9 };         // aims a little up, seconds until it leaves the hand, whole time, what a bounce leaves, how far the clink is heard
export const FRAG = { r: 9, core: 2.2, harm: 5, me: 1.5, car: 2.6, loud: 240 };
export const KNIFE = { reach: 2, cone: .55, time: .62, at: .16, loud: 7 };
// springs of a car: how stiff, how damped, how far the body dips when it brakes, leans in a bend, and shakes on the road
export const BURNT = [7, .62];   // the mark an explosion leaves: cell in the sheet of marks, size as a share of its reach
export const SPRING = { k: 70, c: 7.5, dip: .011, lean: .012, most: .085, bump: .022, drop: .05 };
export const CARS = {
  tyre: .55, slow: .5, burst: 2,                 // size of a wheel for a bullet, speed left with one flat, flats that stop it
  fire: 2, burn: 6.5, blast: { r: 8.5, core: 2.5, harm: 5, me: 1.4, car: 1.5, loud: 260 },     // hits on a dead engine until it burns, seconds until it goes up
  wheels: { jeep: [[1.18, .38, .72], [-1.18, .38, .72]], lorry: [[2.3, .5, .95], [-1.9, .5, .95]] }, glass: { jeep: [.55, 1.45, .62], lorry: [2.0, 2.1, .8] },
};
