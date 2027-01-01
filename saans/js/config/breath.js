// The breath and the heart: seconds, beats a minute, and how much of it reaches the aim (radians)
export const BREATH = {
  hold: 7, back: 3, backHard: 5, gasp: 2.4,      // how long it lasts, how fast it returns, how long the gasping goes on
  settle: .55, let: .30,                         // how fast the aim comes to rest, and how fast that is lost again
  shake: .36, shakeBy: .0028,                    // below this much breath the arms begin to tremble, and how badly
  again: .22,                                    // after a gasp one cannot hold again before this much has come back
  zoom: .06,                                     // the picture closes in a little
};
export const HEART = {
  rest: 66, calm: 44, run: 62, fear: 34, gasp: 40, hurt: 18,   // beats: at rest, breath held, added by running, danger, gasping, wounds
  up: 1.6, down: .42,                            // how fast it rises and falls
  kick: .00034, still: .35,                      // the push of one beat on the aim, and what is left of it when calm
};
export const HEAR = { open: 20000, glass: 4600, calm: 850, bed: .30, heart: [.30, .95] };   // what is left of the world, in hertz, and how loud the heart is
