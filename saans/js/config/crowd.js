// How much room people and cars take, and how they keep out of each other.
export const ROOM = {
  man: .36, you: .34, gap: .78,        // half the width of a man and of the player, and how near two men come to each other
  arm: 1.05,                           // nearer than this nobody stands before the player
  back: 3.4, step: 1.7,                // a man in a fight steps back when one is nearer than this, and how fast (m/s)
  out: .55,                            // seconds between two men climbing out of a car
  stop: 2.6, brake: 7,                 // a car stops this far before somebody, and how hard it brakes
};
// what of a car one cannot look or shoot through: from, to (along the car), how high, half width
export const BLOCK = { jeep: [[-1.95, 2.0, 1.12, .92], [-1.7, .55, 1.72, .85]], lorry: [[-4.05, 3.6, 1.5, 1.35], [-4.05, 3.0, 3.0, 1.35]] };
// half width, half length, height, and how far the middle lies before the axle point
export const HULL = { jeep: [1.0, 2.05, 2.0, 0], lorry: [1.42, 3.95, 3.2, -.2] };
