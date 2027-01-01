// How much room people and cars take, and how they keep out of each other.
export const ROOM = {
  man: .36, you: .34, gap: .78,        // half the width of a man and of the player, and how near two men come to each other
  arm: 1.05,                           // nearer than this nobody stands before the player
  back: 3.4, step: 1.7,                // a man in a fight steps back when one is nearer than this, and how fast (m/s)
  out: .55,                            // seconds between two men climbing out of a car
  stop: 2.6, brake: 7,                 // a car stops this far before somebody, and how hard it brakes
};
// how people set their feet: the highest step, half the room a body needs beside a wall, the steepest slope, how soon the height follows, and how long one tries before taking another way
export const FEET = { step: .46, wall: .27, slope: .95, ease: 11, stuck: .7, tries: 3 };
// how people walk: from which pace on it is a run, turning (rad/s; look: when he turns to see something), getting faster and slower (m/s per s), and how slow and how far turned away one still goes forward
export const GAIT = { runs: 2.4, turn: 3.6, turnRun: 7, look: 6.5, up: 2.6, upRun: 7, stop: 9, slow: .08, side: 1.5 };
// what of a car one cannot look or shoot through: from, to (along the car), how high, half width
export const BLOCK = { jeep: [[-1.95, 2.0, 1.12, .92], [-1.7, .55, 1.72, .85]], lorry: [[-4.05, 3.6, 1.5, 1.35], [-4.05, 3.0, 3.0, 1.35]] };
// half width, half length, height, and how far the middle lies before the axle point
export const HULL = { jeep: [1.0, 2.05, 2.0, 0], lorry: [1.42, 3.95, 3.2, -.2] };
