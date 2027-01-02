// Every number worth tuning is here.
export const CFG = {
  beat: .68,              // seconds between "hand", "cricket" and "show"
  steady: .36,            // open fingers must show the same number this long to be taken (s)
  thumb: .62,             // the same for 6: a closing or opening fist can look like a lone thumb for a moment
  early: .30,             // a number opened this long before "show" still counts
  fistHold: 1.7,          // everybody starts from a fist, so a fist is only a 0 after it stayed shut this long after "show"
  readMax: 3.6,           // give up this long after "show" and play the ball again
  showFor: 1.15,          // both numbers stay up this long before the desk plays the ball
  deskRate: .93,          // speed of the little match on the desk (1 = as built)
  rest: .3,               // a breath between two balls
  readySeen: .45,         // the hand must be in view this long before a count starts
  holdPick: .85,          // hold a number this long to choose with the camera
  twoHold: .5,            // both hands must be up this long before "show" to count as a two-hand ball
  music: { full: [.42, .40], play: [.27, 0], net: [.16, 0], duck: .5 },   // [guitar, flute] in menus, in a match, online (friends are talking)
  ballMs: 6,              // balls in an over
  partyWicket: 5,         // points a bowler gets for a wicket when 3 or 4 friends play
  guardPays: 1,           // what a guarded number still scores
  peerFrames: 15,         // hand poses sent to friends per second
  video: { w: 640, h: 480, fps: 30 },
  quality: {              // picked by the player or by the frame meter
    low:    { dpr: 1,   shadow: 1024, post: 0, crowd: 24, msaa: 0 },
    medium: { dpr: 1.5, shadow: 1024, post: 1, crowd: 40, msaa: 2 },
    high:   { dpr: 2,   shadow: 2048, post: 1, crowd: 56, msaa: 4 },
    ultra:  { dpr: 2.5, shadow: 4096, post: 1, crowd: 72, msaa: 4 },
  },
};
