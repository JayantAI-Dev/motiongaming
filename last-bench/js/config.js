// Every number worth tuning is here.
export const CFG = {
  beat: .56,              // seconds between "hand", "cricket" and "show"
  readFrom: .10,          // after "show": start trusting what the camera sees (s)
  readTo: .52,            // ... and decide here if the hand is steady
  readMax: 1.25,          // ... or wait this long for a hand that came late
  readySeen: .45,         // the hand must be in view this long before a count starts
  holdPick: .85,          // hold a number this long to choose with the camera
  twoHold: .5,            // both hands must be up this long before "show" to count as a two-hand ball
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
