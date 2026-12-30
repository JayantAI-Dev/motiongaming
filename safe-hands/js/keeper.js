// The keeper's body, second by second: shuffles on two feet, bounces, crouches and pushes off, flies, lands, slides,
// hugs the ball and gets up again. Everything lives as plain numbers on k, so a replay is only a copy of k.
//  x, y, z   middle of the two hands      bx        where the feet want to be
//  hx,hy,hz  hips                         phi       lean, radians, + towards +x      d  0 standing .. 1 flying or lying
//  lx,ly,lz / rx,ry,rz (f-)  feet         grip      hands closed on the ball         hug  ball pulled into the chest
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ss = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }, ap = (r, dt) => 1 - Math.exp(-r * dt);
export const REST_Y = 1.16, HAND_Z = -.30; const FOOT = .27, SOLE = .075, LIE = .17;

export function makeKeeper() { return freshKeeper({}) }
export function freshKeeper(k) {
  return Object.assign(k, { x: 0, y: REST_Y, z: HAND_Z, vx: 0, vy: 0, hold: false, two: false, llx: 0, lly: 0, rrx: 0, rry: 0, bx: 0, hx: 0, hy: .70, hz: .12, phi: 0, d: 0, bend: 0, load: 0, hop: 0, lean: .18, grip: 0, hug: 0, clap: 0, lag: 0, tense: 0, head: 0, flx: -FOOT, fly: SOLE, flz: .10, frx: FOOT, fry: SOLE, frz: .10, flt: 1, frt: 1, fla: -FOOT, fra: FOOT, flb: -FOOT, frb: FOOT, pl: 0, pr: 0, kn: 0, act: null, at: 0, s: null, quick: false, com: false, ct: 0, cx: 0, ctau: 0, tired: false, rt: 0, up: 1 });
}

// one foot after the other, never both, never sliding
function feet(k, dt, want) {
  for (const f of ['fl', 'fr']) {
    const o = f === 'fl' ? 'fr' : 'fl', w = want + (f === 'fl' ? -FOOT : FOOT); if (k[f + 't'] >= 1 && k[o + 't'] >= .75 && Math.abs(w - k[f + 'x']) > .11 && Math.abs(w - k[f + 'x']) >= Math.abs(want + (o === 'fl' ? -FOOT : FOOT) - k[o + 'x']) - .02) { k[f + 't'] = 0; k[f + 'a'] = k[f + 'x']; k[f + 'b'] = w + Math.sign(w - k[f + 'x']) * .05 }
    if (k[f + 't'] < 1) { k[f + 't'] = Math.min(1, k[f + 't'] + dt / .15); const u = k[f + 't']; k[f + 'x'] = lerp(k[f + 'a'], k[f + 'b'], ss(u)); k[f + 'y'] = SOLE + Math.sin(u * Math.PI) * .075 } else k[f + 'y'] = SOLE; k[f + 'z'] += (.10 - k[f + 'z']) * ap(10, dt);
  }
  k.pl = Math.max(0, .5 * Math.sin(k.flt * Math.PI)); k.pr = Math.max(0, .5 * Math.sin(k.frt * Math.PI));
}

// while the player is in charge of the hands. o: {tau, phase, hw, ev}
export function live(k, dt, o) {
  const off0 = k.x - k.bx, run = o.phase === 'run' || o.phase === 'fly', sd = Math.sign(off0 || 1); k.rt += dt; k.lag += (k.vx - k.lag) * ap(14, dt);
  // the feet follow small moves. A big quick reach is a dive instead
  const lim = Math.max(.5, o.hw - 1.3), go = clamp(k.x * (o.big ? .45 : .9), -lim, lim), sp = 2.7 * (1 - k.d); if (k.d < .5) k.bx += clamp(go - k.bx, -sp * dt, sp * dt);
  const off = k.x - k.bx, a = Math.abs(off), want = ss((a - .46) / .62); k.d = want > k.d ? want : Math.max(want, k.d - dt * 3.2);
  k.load += ((a > .30 && k.d < .45 ? 1 : 0) - k.load) * ap(24, dt); k.tense += ((run ? 1 : .35) - k.tense) * ap(4, dt);
  // the little hop every keeper makes just before the kick, so both feet land as the ball leaves
  const t = o.tau, sh = run && t > -.36 && t < -.02 && k.d < .1 ? Math.sin((t + .36) / .34 * Math.PI) : 0; k.hop += (sh * .075 - k.hop) * ap(40, dt); const crouch = run && t >= -.04 && t < .5 ? 1 : 0;
  const toes = Math.abs(Math.sin(k.rt * (4.2 + 2 * k.tense))), low = clamp(1 - (k.y - .15) / 1.7, 0, 1); k.bend += (clamp((.95 - k.y) / .75, 0, 1) - k.bend) * ap(16, dt);
  const s1 = k.x < k.bx ? -1 : 1, ph = lerp(clamp(off, -.6, .6) * .34, s1 * lerp(.80, 1.5, low), k.d); k.phi += (ph - k.phi) * ap(k.d > .2 ? 34 : 14, dt); const s = Math.sin(k.phi), c = Math.cos(k.phi);
  const hx0 = k.bx + clamp(off, -.7, .7) * .42, hy0 = lerp(.715, .47, k.bend) - .022 * toes * (1 - crouch) - .10 * k.load - .055 * crouch + k.hop + clamp((k.y - 1.7) / .7, 0, 1) * .16, fx = k.x - s * 1.02, fy = Math.max(LIE + .02, k.y - c * 1.02);
  k.hx = lerp(hx0, fx, k.d); k.hy = lerp(hy0, fy, k.d); k.hz = lerp(.12, -.05, k.d); k.lean = lerp(lerp(.20, .58, k.bend) + .16 * k.load + .10 * crouch, -.12, k.d); k.z += (HAND_Z - k.z) * ap(14, dt); k.grip += (0 - k.grip) * ap(14, dt); k.hug = 0; k.kn = 0;
  // clapping the gloves together while waiting
  if (o.phase === 'ready' && k.rt > .30 && k.rt < .98 && k.d < .05 && Math.abs(k.vx) < 1.5) { const q = (k.rt - .30) / .34, was = k.clap; k.clap = Math.pow(Math.sin(q % 1 * Math.PI), 2); if (was < .97 && k.clap >= .97 && o.ev) o.ev('clap', k) } else k.clap += (0 - k.clap) * ap(20, dt);
  feet(k, dt, k.bx + clamp(off, -.4, .4) * .25); if (k.hop > .01) { k.fly += k.hop * 1.1; k.fry += k.hop * 1.1; k.pl += k.hop * 3; k.pr += k.hop * 3 } dived(k, s, c, s1, k.d);
}
// feet in the air: the near foot stays on the ground and pushes until the leg is straight, then both trail
function dived(k, s, c, sd, d) {
  if (d < .02) { k.lfx = k.flx; k.lfy = k.fly; k.lfz = k.flz; k.rfx = k.frx; k.rfy = k.fry; k.rfz = k.frz; k.lp = k.pl; k.rp = k.pr; return }
  for (const f of 'lr') { const g = f === 'r' ? 1 : -1, near = g === sd, px = k['f' + f + 'x'], py = k['f' + f + 'y'], pz = k['f' + f + 'z']; const l = near ? .76 : .52, X = k.hx - s * l + g * c * .10, Y = Math.max(.07, k.hy - c * l + (near ? -.05 : .22 * Math.abs(s)) + .035 * g * Math.sin(k.rt * 8)), Z = (near ? .06 : .32) + .05 * g * Math.cos(k.rt * 8); const ex = Math.hypot(k.hx - px, k.hy - py), r = near ? ss((ex - .66) / .20) * ss(d * 1.6) : ss(d * 1.25); k[f + 'fx'] = lerp(px, X, r); k[f + 'fy'] = lerp(py, Y, r); k[f + 'fz'] = lerp(pz, Z, r); k[f + 'p'] = lerp(near ? .9 * d : 0, .95, r) }
}

// after the ball has arrived (or the dive ran out of air) the body looks after itself
export function startAct(k, kind, ball) {
  const s = k.s = {}; for (const n in k) if (typeof k[n] === 'number') s[n] = k[n]; k.act = kind; k.at = 0; k.landed = false; s.sd = Math.sign(k.phi || k.x || 1); k.d0 = k.d; if (ball) { s.x = ball.x; s.y = ball.y } s.tf = clamp(Math.sqrt(2 * Math.max(.02, s.hy - LIE) / 9.8), .10, .50); s.vx0 = clamp(s.vx * .4, -1.9, 1.9);
}
export function act(k, dt, o) {
  const s = k.s, a = k.at += dt, hold = k.act === 'catch', sd = s.sd, q = k.quick; let done = false; k.rt += dt; k.lag *= Math.exp(-dt * 10); k.vx = k.vy = 0; k.hop = 0; k.load += (0 - k.load) * ap(12, dt); k.clap = 0; k.grip += ((hold ? 1 : 0) - k.grip) * ap(hold ? 45 : 9, dt); const br = Math.sin(k.rt * 3.6);
  // the ball knocks the hands back, then they pull it in
  const give = hold ? Math.sin(clamp(a / .20, 0, 1) * Math.PI) * .12 : k.act === 'parry' || k.act === 'tip' ? Math.sin(clamp(a / .16, 0, 1) * Math.PI) * .07 : 0; k.hug = hold ? ss((a - .09) / .42) : 0;
  let px, py, pz;                                                           // where the hands go when they are not on the ball
  if (s.d < .45) {
    const up = ss((a - .45) / .5), dip = Math.sin(clamp(a / .62, 0, 1) * Math.PI), bad = k.act === 'goal'; k.d = Math.max(0, s.d - a * 3); k.phi = s.phi * (1 - ss(a / .4)); const to = clamp(s.hx, s.bx - .3, s.bx + .3); k.bx = lerp(s.bx, to, ss(a / .3)); k.hx = lerp(s.hx, k.bx, ss(a / .45)); k.hy = lerp(lerp(s.hy, .70, ss(a / .3)) - (hold ? .13 : .05) * dip, bad ? .745 : .765, up) + br * .004; k.hz = lerp(s.hz, .16, ss(a / .25)); k.lean = lerp(s.lean + (hold ? .32 * dip : 0), bad ? .30 : .05, up); k.bend *= Math.exp(-dt * 6);
    feet(k, dt, k.bx); dived(k, Math.sin(k.phi), Math.cos(k.phi), sd, k.d); const re = ss((a - .15) / .5); px = lerp(s.x, k.hx, re); py = lerp(s.y, k.hy + (bad ? .10 : .34), re); pz = lerp(s.z, bad ? -.10 : -.26, re); k.up = 1; if (q && a > .45) done = true;
  } else {
    const tf = s.tf, tg = tf + (q ? .04 : hold ? .52 : .36), du = q ? .46 : .92, u = clamp((a - tg) / du, 0, 1), k1 = ss(u / .5), k2 = ss((u - .42) / .58); k.up = u; if (a >= tf && !k.landed) { k.landed = true; if (o.ev) o.ev('land', k) }
    const fall = a < tf ? s.hy - 4.9 * a * a : LIE + .045 * Math.exp(-(a - tf) * 9) * Math.abs(Math.sin((a - tf) * 17)), slide = s.vx0 * (1 - Math.exp(-3.4 * a)) / 3.4;
    const kneel = lerp(fall, .44, k1); k.hy = lerp(kneel, hold || k.act === 'early' || q ? .755 : .74, k2) + br * .004 * k2; k.hx = clamp(s.hx + slide, -o.hw + .1, o.hw - .1) - sd * (.10 * k1 + .16 * k2); k.hz = lerp(s.hz, .05, ss(a / tf)); k.phi = lerp(lerp(lerp(s.phi, sd * 1.52, ss(a / (tf + .04))), sd * .34, k1), 0, k2); k.d = 1 - ss((u - .25) / .65); k.lean = lerp(lerp(s.lean, hold ? .34 : .02, ss(a / .5)), lerp(.55, k.act === 'goal' ? .30 : .06, k2), k1); k.bend = 0;
    const si = Math.sin(k.phi), c = Math.cos(k.phi); // lying legs: knees come up round the ball, then one knee, then both feet
    for (const f of 'lr') { const g = f === 'r' ? 1 : -1, near = g === sd, tuck = (hold ? .30 : .12) * ss((a - tf * .6) / .4), l = (near ? .72 : .54) - tuck; const X = k.hx - si * l + g * c * .08, Y = Math.max(.07, k.hy - c * l + (near ? -.05 : .20 * Math.abs(si))), Z = (near ? .10 : .28) - tuck * .5; const st = k.hx + g * FOOT * .85, rise = Math.sin(clamp(near ? (u - .42) / .5 : u / .5, 0, 1) * Math.PI) * .10, w = near ? k2 : k1; const kx = near ? k.hx - sd * .30 : st, ky = near ? .10 : SOLE, kz = near ? .42 : -.16; const x1 = lerp(X, kx, k1), y1 = lerp(Y, ky, k1), z1 = lerp(Z, kz, k1); const e = ss(a / .16); k[f + 'fx'] = lerp(s[f + 'fx'], lerp(x1, st, k2), e); k[f + 'fy'] = lerp(s[f + 'fy'], lerp(y1, SOLE, k2) + rise * (1 - (near ? 0 : k2)), e); k[f + 'fz'] = lerp(s[f + 'fz'], lerp(z1, .10, k2), e); k[f + 'p'] = lerp(.95, 0, w) }
    k.kn = Math.sin(clamp(u, 0, 1) * Math.PI); const re = ss((a - .10) / (tf + .15)), rd = ss(u * 1.3); const L = lerp(1.02, .80, re); px = lerp(k.hx + si * L, k.hx + sd * .05, rd); py = lerp(Math.max(.14, k.hy + c * L + (1 - Math.abs(c)) * .02), k.hy + .34, rd); pz = lerp(lerp(s.z, -.22, re), -.28, rd); if (u > 0 && !hold) { const w = ss((u - .38) / .5); px = lerp(k.hx + sd * lerp(L, .48, ss(u / .25)), k.hx + sd * .04, w); py = lerp(.13, k.hy + .34, w); pz = lerp(-.24, -.27, w) } if (a < .05) { px = lerp(s.x, px, a / .05); py = lerp(s.y, py, a / .05) }
    if (q && u >= 1) done = true; if (k.act === 'early' && u >= 1) done = true; for (const f of 'lr') { k['f' + f + 'x'] = k[f + 'fx']; k['f' + f + 'y'] = SOLE; k['f' + f + 'z'] = k[f + 'fz']; k['f' + f + 't'] = 1 }
  }
  if (hold) { const si = Math.sin(k.phi), c = Math.cos(k.phi), w = k.hug, r = s.d < .45 ? 0 : ss(a / .35), rx = lerp(s.x, k.hx + si * .86, r), ry = lerp(s.y, Math.max(.16, k.hy + c * .86), r); k.x = lerp(rx, k.hx + si * .33, w); k.y = Math.max(.15, lerp(ry, k.hy + c * .30, w)); k.z = lerp(HAND_Z - .02, k.hz - .30 - k.lean * .10, w) + give } else { k.x = px; k.y = py; k.z = pz + give }
  if (done) { k.act = null; k.quick = false; k.com = false; k.d = 0; k.bx = k.hx; k.tired = true; k.phi = 0; k.up = 1 }
}

// ---- numbers to a full pose, for the player's own eyes and for the view from outside
export function makeBody() { const h = () => ({ p: V(), u: V(0, 1, 0), f: V(0, 0, -1), c: .2 }); return { hip: V(), hq: Q(), hL: V(), hR: V(), L: h(), R: h(), fL: V(), fR: V(), pL: 0, pR: 0, kn: V(0, 0, -1), look: V(0, 1, -8), ax: V(0, 1, 0), head: V(0, 1.45, .1), d: 0, phi: 0, lean: 0, hold: false, off: 0, hug: 0, up: 1 } }
export function keeperBody(k, b, t) {
  const s = Math.sin(k.phi), c = Math.cos(k.phi), d = b.d = k.d; b.phi = k.phi; b.ax.set(s, c, 0); b.hold = k.hold; b.lean = k.lean; b.hug = k.hug; b.up = k.up; b.off = k.act ? 1 : Math.max(Math.hypot(k.x - k.bx, k.y - REST_Y), k.clap); b.hip.set(k.hx, k.hy, k.hz); q1.setFromAxisAngle(v0.set(0, 0, 1), -k.phi); q2.setFromEuler(eu.set((1 - d) * (k.act ? k.lean * .5 : lerp(.30, .85, k.bend) + .15 * k.load), Math.PI, 0, 'YXZ')); b.hq.copy(q1).multiply(q2);
  const free = 1 - k.grip, br = Math.sin((k.rt || 0) * 2.4); for (const n of ['L', 'R']) {
    const g = n === 'R' ? 1 : -1, H = b[n], w = lerp(lerp(.125, .050, k.clap), .128, k.grip); let x = k.x + g * c * w, y = k.y - g * s * w, z = k.z; if (k.two && !k.act) { x = n === 'R' ? k.rrx : k.llx; y = n === 'R' ? k.rry : k.lly }
    // the hand nearer the ball leads, the other one follows. Standing, they are never quite still
    const lead = g * Math.sign(k.lag || 1), l = clamp(Math.abs(k.lag) * .022, 0, .10) * free; x += Math.sign(k.lag) * lead * l; const calm = (1 - d) * free * (k.act ? .4 : 1); y += calm * (.012 * Math.sin((k.rt || 0) * 6.3 + g * 1.4) + .010 * br); z += calm * .014 * Math.sin((k.rt || 0) * 4.1 + g * 2); H.p.set(x, y, z);
    const rest = clamp(1 - Math.hypot(k.x - k.bx, k.y - REST_Y) * 1.6, 0, 1); H.u.set(s + g * .20 * c, c - g * .20 * s, -.10 + .20 * rest); H.f.set(-g * .12, .05, -1); if (k.clap > .01) H.f.lerp(v0.set(-g, 0, -.15), k.clap); if (k.grip > .01) { H.u.lerp(v0.set(s * .8 - g * .10 * c, c * .8 + g * .10 * s, -.62), k.grip); H.f.lerp(v0.set(-g * c * .95, g * s * .95, -.42 + .30 * k.hug), k.grip) } H.u.normalize();
    H.c = lerp(lerp(.34 + .10 * Math.sin((k.rt || 0) * 1.9 + g), .10, clamp(Math.abs(k.vx) * .3 + d, 0, 1)), 1.0, k.grip); (n === 'R' ? b.hR : b.hL).copy(H.p);
  }
  b.fL.set(k.lfx ?? -FOOT, k.lfy ?? SOLE, k.lfz ?? .1); b.fR.set(k.rfx ?? FOOT, k.rfy ?? SOLE, k.rfz ?? .1); b.pL = k.lp || 0; b.pR = k.rp || 0; b.kn.set(s * .15 + (k.act ? 0 : .0), .1 * d, -1); b.head.copy(b.hip).addScaledVector(b.ax, .66 - .10 * k.lean); b.head.z = lerp(-.10 - k.lean * .15, -.05, d); return b;
}
const v0 = V(), q1 = Q(), q2 = Q(), eu = new THREE.Euler();
