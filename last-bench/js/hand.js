// Hands with working fingers. One set of numbers (how far each joint is bent) drives the player's own hand, a friend's
// hand read by their camera, and the hands of the rivals.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;

// a pose: c[finger][joint] = bend in radians (finger 0 is the thumb; for the thumb: [folded across the palm 0..1, bend, bend]), s = spread
const ST = [.06, .05, .04], CU = [1.45, 1.62, 1.05], TO = [0, .05, .02], TI = [.80, .75, .85];
const mk = (t, a, b, c, d, s = .5) => ({ c: [t ? TO : TI, a ? ST : CU, b ? ST : CU, c ? ST : CU, d ? ST : CU].map(x => x.slice()), s });
export const SIGN = [mk(0, 0, 0, 0, 0, 0), mk(0, 1, 0, 0, 0, 0), mk(0, 1, 1, 0, 0, .9), mk(0, 1, 1, 1, 0, .6), mk(0, 1, 1, 1, 1, .5), mk(1, 1, 1, 1, 1, 1), mk(1, 0, 0, 0, 0, 0)];
export const REST = { c: [[.25, .15, .1], [.35, .45, .25], [.42, .5, .28], [.48, .52, .3], [.5, .5, .3]], s: .3 };
export const copyPose = p => ({ c: p.c.map(x => x.slice()), s: p.s });
export function mixPose(a, b, t, out = a) { for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) out.c[i][j] = lerp(a.c[i][j], b.c[i][j], t); out.s = lerp(a.s, b.s, t); return out }

const m4 = new THREE.Matrix4(), q1 = Q(), v1 = V(), v2 = V();
// a rotation whose Y runs along the fingers and whose Z comes out of the palm
export function handQuat(along, palm, out = Q()) { const y = v1.copy(along).normalize(), x = V().crossVectors(y, palm).normalize(), z = V().crossVectors(x, y); return out.setFromRotationMatrix(m4.makeBasis(x, y, z)) }

// bends the 15 finger bones of one hand. bones: name -> Bone. side 'L' or 'R'. Call before anything has been rotated.
export class Fingers {
  constructor(bones, side) {
    const b = (f, j) => bones[`f${f}${side}${j}`], at = o => { const p = V(); while (o && o.name !== 'hand' + side) { p.add(o.position); o = o.parent } return p };
    this.b = [1, 2, 3, 4, 5].map(f => [1, 2, 3].map(j => b(f, j))); const k = this.b.map(r => at(r[0])), along = k[2].clone().normalize(), across = k[4].clone().sub(k[1]);       // index towards little finger
    let palm = V().crossVectors(along, across).normalize(); const th = at(this.b[0][2]); if (palm.dot(th) < 0) palm.negate();   // the thumb lies on the palm side
    this.palm = palm; this.along = along; this.rest = handQuat(along, palm); this.inv = this.rest.clone().invert();
    this.ax = []; for (let f = 1; f < 5; f++) { const d = at(this.b[f][1]).sub(k[f]).normalize(), a = V().crossVectors(d, palm).normalize(); this.ax.push({ flex: a, side: palm.clone(), sgn: Math.sign(V().crossVectors(palm, d).dot(across)) }) }
    // thumb: fold = swing its root over the palm towards the ring finger's root; then bend across the palm
    const d0 = at(this.b[0][1]).sub(k[0]).normalize(), d1 = at(this.b[0][2]).sub(at(this.b[0][1])).normalize(), goal = k[3].clone().multiplyScalar(.72).addScaledVector(palm, .034).sub(k[0]).normalize(); this.fold = Q().setFromUnitVectors(d0, goal);
    const open = across.clone().normalize().negate().addScaledVector(along, .75).addScaledVector(palm, .10).normalize(); this.open = Q().setFromUnitVectors(d0, open); this.tAx = V().crossVectors(d1, across.clone().normalize().addScaledVector(palm, .25)).normalize(); this.len = k[2].length(); this.k = k;
  }
  apply(p) {
    for (let f = 1; f < 5; f++) { const A = this.ax[f - 1], r = this.b[f], sp = (f - 2.4) * .13 * p.s * (1 - clamp(p.c[f][0], 0, 1)); r[0].quaternion.setFromAxisAngle(A.flex, p.c[f][0]).premultiply(q1.setFromAxisAngle(A.side, sp * A.sgn)); r[1].quaternion.setFromAxisAngle(A.flex, p.c[f][1]); r[2].quaternion.setFromAxisAngle(A.flex, p.c[f][2]) }
    const t = p.c[0], r = this.b[0]; r[0].quaternion.copy(this.open).slerp(this.fold, clamp(t[0], 0, 1)); r[1].quaternion.setFromAxisAngle(this.tAx, t[1]); r[2].quaternion.setFromAxisAngle(this.tAx, t[2]);
  }
}

// ---------------------------------------------------------------- reading 21 hand points from the camera
// w: 21 points in metres, any frame. Returns {pose, count, sure, along, palm}. right = is it a right hand
const P = (w, i, o = V()) => o.set(w[i].x, w[i].y, w[i].z);
const ang = (a, b, c) => { const u = a.clone().sub(b), v = c.clone().sub(b); return Math.PI - u.angleTo(v) };   // 0 = straight
export function readHand(w, right) {
  const p = []; for (let i = 0; i < 21; i++) p.push(P(w, i)); const along = p[9].clone().sub(p[0]).normalize(), across = p[17].clone().sub(p[5]), size = p[9].distanceTo(p[0]) || 1e-3, wide = across.length() || 1e-3, palm = V().crossVectors(along, across).normalize(); if (!right) palm.negate();
  const c = [], ext = [];
  for (let f = 1; f < 5; f++) {
    const m = 1 + f * 4, a = ang(p[0], p[m], p[m + 1]), b = ang(p[m], p[m + 1], p[m + 2]), d = ang(p[m + 1], p[m + 2], p[m + 3]); c[f] = [clamp(a, 0, 1.6), clamp(b, 0, 1.75), clamp(d, 0, 1.2)];
    // straight joints, and the tip clearly further from the wrist than the middle joint: both have a say
    const far = (p[m + 3].distanceTo(p[0]) - p[m + 1].distanceTo(p[0])) / size; ext[f] = clamp((1.55 - b - d * .55) * 1.1, -1, 1) * .5 + clamp((far - .10) * 4.5, -1, 1) * .5;
  }
  // thumb: how far its tip stands out from the palm, sideways (away from the little finger) and up, in palm widths
  const o = across.clone().normalize(), tip = p[4].clone().sub(p[5]), out = -tip.dot(o) / wide, tuck = p[4].distanceTo(p[17]) / wide, near = Math.min(...[5, 6, 9, 10].map(i => p[4].distanceTo(p[i]))) / size, bend = ang(p[2], p[3], p[4]), up = p[4].clone().sub(p[2]).normalize(), root = ang(p[1], p[2], p[3]);
  const fold = ext.slice(1).every(e => e < 0);
  ext[0] = fold ? clamp((near - .36) * 4 + (tuck - 1.25) * .8 - Math.max(0, bend - .55) * .8, -1, 1) : clamp((out - .22) * 1.3 + (near - .34) * 2.2 + (tuck - 1.32) * .8 - Math.max(0, bend - .6) * .8, -1, 1);
  c[0] = [clamp(.5 - ext[0] * .8, 0, 1), clamp(root, 0, .7), clamp(bend, 0, .8)];
  const up5 = ext.map(e => e > 0), n = up5.filter(Boolean).length, count = up5[0] && !up5[1] && !up5[2] && !up5[3] ? 6 : n, spread = clamp((p[8].distanceTo(p[20]) / wide - 1) * .9, 0, 1);      // thumb alone (or with the little finger) = 6
  return { pose: { c, s: spread }, count, sure: Math.min(...ext.map(Math.abs)), ext, along, palm, f: { out, tuck, near, bend, root } };
}
