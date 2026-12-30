// The push-up counter: turns one number (how low you are) into push-ups. No camera code here, so it can be tested on its own.
//
// Two kinds of number come in:
//   face   ln(width of your face in the picture). The phone lies under your face: closer = bigger
//   side   how far the shoulders have dropped towards the hands, in arm lengths. The camera watches from the side or the front
// A push-up is: from a steady top, down by a real amount, and most of the way back up. The top is measured again
// after every push-up, so sliding forward on the mat or the phone being nudged does not break the count.
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export const KIND = {
  face: { first: .85, least: .42, jump: 2.6 },
  side: { first: .42, least: .20, jump: 1.6 },
  hold: { first: 1, least: .55, jump: 99 },      // a finger or a key: always 0..1
};
export class PushUps {
  constructor(kind = 'face', on = {}) { this.on = on; this.setKind(kind) }
  setKind(k) { this.kind = k; this.K = KIND[k]; this.range = this.K.first; this.reset(); this.good = [] }
  reset() { this.x = null; this.top = null; this.d = 0; this.phase = 'up'; this.count = this.count || 0; this.low = 0; this.t = 0; this.t0 = 0; this.steady = 0; this.gapT = 0; this.h = [] }
  // x: the number, t: ms. Call for every camera frame that saw you
  feed(x, t) {
    if (this.gapT) { const gone = t - this.gapT; this.gapT = 0; if (gone > 4500) { this.x = null; this.top = null; this.phase = 'up' } }      // you stood up: start again from wherever you are now
    this.h.push(x); if (this.h.length > 3) this.h.shift(); const m = this.h.slice().sort((a, b) => a - b)[this.h.length >> 1];                                                       // one wild frame never counts
    const dt = cl((t - this.t) / 1000, .001, .25); this.t = t; if (this.x == null) { this.x = m; this.top = m; this.tt = t } const k = 1 - Math.exp(-dt * (this.kind === 'hold' ? 60 : 22)); this.x += (m - this.x) * k; x = this.x;
    const need = Math.max(this.K.least, this.range * .55);
    if (this.phase === 'up') {
      if (x < this.top) { this.top = x; this.tt = t } else if (x - this.top < need * .5 && t - this.tt > 1200) this.top += (x - this.top) * (1 - Math.exp(-dt * 1.2));      // follow slow drifts
      if (x - this.top > need) { this.phase = 'down'; this.low = x; this.lt = t; this.t0 = this.ts || t }
      if (x - this.top < need * .18) this.ts = t;                                                                    // the last moment you were at the top
    } else if (t - this.lt > 12000 || x - this.top > this.K.jump) { this.phase = 'up'; this.top = x; this.tt = t; this.ts = t      // nobody stays down that long: the first guess at the top was wrong
    } else {
      if (x > this.low) { this.low = x; this.lt = t } const depth = this.low - this.top, back = (this.low - x) / depth;
      if (back > .72) {
        const dur = t - this.t0, q = cl(depth / this.range, 0, 1.4); if (dur > 480) { this.count++; this.good.push(depth); if (this.good.length > 5) this.good.shift(); if (!this.set && this.kind !== 'hold') { const s = this.good.slice().sort((a, b) => a - b); this.range = this.range * .5 + s[Math.min(s.length - 1, Math.round(s.length * .7))] * .5 }
          const r = { n: this.count, depth: q, full: q > .68, down: this.lt - this.t0, up: t - this.lt, ms: dur }; this.last = r; this.on.rep && this.on.rep(r) }
        this.phase = 'up'; this.top = x; this.tt = t; this.ts = t;
      }
    }
    this.d = cl((x - this.top) / (this.range * .92), 0, 1); return this.d;
  }
  // for drawing: c = how coiled the climber is, u = how far this push has carried them
  get c() { return this.phase === 'up' ? this.d : cl((this.low - this.top) / (this.range * .92), 0, 1) } get u() { return this.phase === 'up' || this.top == null ? 0 : cl((this.low - this.x) / (this.low - this.top) / .72, 0, 1) }
  // the camera lost you. Very close to the phone that is normal: the face is bigger than the picture
  lost(t) { if (!this.gapT) this.gapT = t; if (this.phase === 'down' && t - this.gapT > 4500) { this.phase = 'up'; this.top = null; this.x = null; this.d = 0 } return this.d }
  // two practice push-ups teach the counter how deep yours are
  learn(a) { if (a.length) { this.range = Math.max(this.K.least * 1.3, a.reduce((s, v) => s + v, 0) / a.length * .95); this.set = false } }
}

// ---- side view: from body landmarks to one number
// lm: MediaPipe pose landmarks (x, y 0..1), ar: picture width / height. Returns { x, plank, why }
export function bodyNumber(lm, ar) {
  const P = i => ({ x: lm[i].x * ar, y: lm[i].y, v: lm[i].visibility ?? 1 }), D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y); const A = [[11, 13, 15, 23, 25], [12, 14, 16, 24, 26]].map(a => a.map(P)), vis = a => Math.min(a[0].v, a[1].v, a[2].v), sees = A.filter(a => vis(a) > .45);
  if (!sees.length) return { x: null, why: 'arms' };
  let s = 0, w = 0, L = 0; for (const [sh, el, wr] of sees) { const v = vis([sh, el, wr]), arm = D(sh, el) + D(el, wr), up = wr.y - sh.y; s += up * v; L += arm * v; w += v } const rise = s / w, arm = L / w;
  // is this a push-up position? hands on the floor below the shoulders, and the body lying out rather than standing
  const sh = mid(A[0][0], A[1][0]), hp = mid(A[0][3], A[1][3]), hv = Math.max(A[0][3].v, A[1][3].v), torso = D(sh, hp), wide = D(A[0][0], A[1][0]); const upright = hv > .4 && torso > .02 ? (hp.y - sh.y) / Math.max(torso, wide * .9) : 0;
  if (rise < arm * .05) return { x: null, why: 'hands' }; if (upright > .82) return { x: null, why: 'standing' };
  return { rise, arm, x: null, plank: true };
}
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
// the arm's true length is only seen when it is straight, so remember the longest one lately
export class ArmLength { constructor() { this.L = 0 } feed(b, dt = .05) { const m = Math.max(b.arm, b.rise); if (!this.L) this.L = m; else if (m > this.L) this.L += (m - this.L) * .5; else this.L += (m - this.L) * Math.min(1, dt * .06); return 1 - b.rise / Math.max(this.L, .02) } }
