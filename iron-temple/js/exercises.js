// Every exercise in the gym: where it is done, how the body moves through one rep, what the camera
// and phone should watch, and real-gym coaching. p goes 0 -> 1 through the lifting (concentric) part
// of a rep: bar up on a press, hands up on a curl, bar down on a pulldown, standing up on a squat.
const L = (a, b, t) => a + (b - a) * t;
const LA = (a, b, t) => a.map((v, i) => L(v, b[i], t));
const sm = p => { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p) };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const side = (k, v) => k === 'L' ? -v : v;
const both = fn => ({ L: fn('L', -1), R: fn('R', 1) });

const FEET = { L: [-0.14, 0.08, 0.02], R: [0.14, 0.08, 0.02] };
const KP = { L: [-0.3, 0.6, -1.2], R: [0.3, 0.6, -1.2] };
const SH = (tp, k, fem) => tp(side(k, fem ? 0.19 : 0.215), 0.43, 0);

// ---------- pose families. Each returns a pose for athlete.setPose. o: { fem, shake (0..1 effort tremble), t }
const F = {
  // standing curls: elbows pinned at the sides, forearm sweeps up
  curl(p, o, v = 'db') {
    const a = L(0.14, 2.3, sm(p)), tr = o.shake * Math.sin(o.t * 40) * 0.012;
    const w = v === 'bar' ? 0.17 : v === 'cable' ? 0.16 : null;
    return {
      pelvis: [0, 0.975, 0], torso: [0.03 * sm(p) + tr, 0, 0], head: [0.08, 0, 0], feet: FEET, kpole: KP,
      handsFn: tp => both((k, s) => {
        const sh = SH(tp, k, o.fem), el = add(sh, [s * 0.015, -0.28, 0.04 - 0.07 * sm(p)]);
        const h = add(el, sc([0, -Math.cos(a), -Math.sin(a)], 0.285));
        if (w != null) h[0] = s * w;
        return h;
      }),
      epole: both((k, s) => [s * 0.35, 0.9, 0.9]),
      db: v === 'db' || v === 'hammer' ? { L: 1, R: 1 } : null, dbYaw: v === 'hammer' ? Math.PI / 2 : 0,
    };
  },
  // seated / standing overhead press with dumbbells (seat height 0.49)
  ohp(p, o) {
    const e = sm(p), tr = o.shake * Math.sin(o.t * 38) * 0.01;
    return {
      pelvis: [0, 0.6, 0.05], pelvisRot: [0.12, 0, 0], torso: [0.02, 0, 0], head: [-0.05, 0, 0],
      feet: { L: [-0.26, 0.08, -0.5], R: [0.26, 0.08, -0.5] }, kpole: { L: [-0.4, 1.0, -1.6], R: [0.4, 1.0, -1.6] }, footRot: { L: [0, 0.25, 0], R: [0, -0.25, 0] },
      handsFn: tp => both((k, s) => { const sh = SH(tp, k, o.fem); return add(sh, [s * L(0.2, 0.05, e), L(0.12, 0.6, e) + tr, L(-0.08, -0.04, e)]) }),
      epole: both((k, s) => [s * 1.2, 0.6, 0.2]), db: { L: 1, R: 1 }, dbYaw: Math.PI / 2,
    };
  },
  // overhead triceps extension, one dumbbell in both hands behind the head (seated)
  ohext(p, o) {
    const a = L(2.5, 0.12, sm(p));
    return {
      pelvis: [0, 0.6, 0.05], pelvisRot: [0.12, 0, 0], torso: [0, 0, 0], head: [0.05, 0, 0],
      feet: { L: [-0.26, 0.08, -0.5], R: [0.26, 0.08, -0.5] }, kpole: { L: [-0.4, 1.0, -1.6], R: [0.4, 1.0, -1.6] }, footRot: { L: [0, 0.25, 0], R: [0, -0.25, 0] },
      handsFn: tp => both((k, s) => {
        const el = tp(s * 0.1, 0.72, 0.0);
        return add(el, [s * 0.035, Math.cos(a) * 0.27, Math.sin(a) * 0.27]);
      }),
      epole: both((k, s) => [s * 0.25, 2.6, -0.6]), db: { R: 1 }, dbYaw: 0,
    };
  },
  // dumbbell raises: lateral (out to the sides) or front
  raise(p, o, v = 'lat') {
    const a = L(0.18, 1.5, sm(p)), R = 0.54;
    return {
      pelvis: [0, 0.965, 0], torso: [-0.06, 0, 0], head: [0.05, 0, 0], feet: FEET, kpole: KP,
      handsFn: tp => both((k, s) => {
        const sh = SH(tp, k, o.fem);
        return v === 'lat' ? add(sh, [s * Math.sin(a) * R + s * 0.03, -Math.cos(a) * R, -0.08 - 0.06 * sm(p)]) : add(sh, [s * 0.02, -Math.cos(a) * R, -Math.sin(a) * R]);
      }),
      epole: both((k, s) => v === 'lat' ? [s * 0.4, 2.2, 0.4] : [s * 0.6, 0.4, 0.4]), db: { L: 1, R: 1 }, dbYaw: v === 'lat' ? 0 : Math.PI / 2,
    };
  },
  // lying presses: bench press (bar) and incline dumbbell press. incl = bench angle (rad)
  press(p, o, incl = 0, bar = true) {
    const e = sm(p), th = Math.PI / 2 - incl;
    const pel = incl ? [0, 0.66, -0.12] : [0, 0.6, -0.25];
    const tr = o.shake * Math.sin(o.t * 36) * 0.012;
    return {
      pelvis: pel, pelvisRot: [th, 0, 0], torso: [-0.06, 0, 0], head: [incl ? 0.25 : 0.1, 0, 0],
      feet: { L: [-0.32, 0.08, incl ? -0.62 : -0.78], R: [0.32, 0.08, incl ? -0.62 : -0.78] },
      kpole: { L: [-0.5, 1.4, -1.4], R: [0.5, 1.4, -1.4] }, footRot: { L: [0, 0.3, 0], R: [0, -0.3, 0] },
      handsFn: tp => both((k, s) => {
        // in the torso's space: -z is out of the chest
        const lo = bar ? [s * 0.42, 0.3, -0.21] : [s * 0.38, 0.4, -0.12], hi = bar ? [s * 0.42, 0.42, -0.62] : [s * 0.16, 0.43, -0.66];
        const q = LA(lo, hi, e); q[2] += tr;
        return tp(q[0], q[1], q[2]);
      }),
      epole: both((k, s) => incl ? [s * 1.2, 0.2, 0.2] : [s * 1.1, -0.4, 0.2]),
      db: bar ? null : { L: 1, R: 1 }, dbYaw: Math.PI / 2,
      blob: [0, 0.05], blobZ: 1.6,
    };
  },
  // cable crossover fly, staggered stance, slight forward lean
  fly(p, o) {
    const a = L(0.0, 1.35, sm(p));
    return {
      pelvis: [0, 0.94, 0.02], torso: [-0.22, 0, 0], head: [-0.15, 0, 0],
      feet: { L: [-0.14, 0.08, -0.28], R: [0.15, 0.08, 0.3] }, kpole: KP, footRot: { L: [0, 0.1, 0], R: [-0.3, -0.2, 0] },
      handsFn: tp => both((k, s) => tp(s * L(0.78, 0.07, sm(p)), L(0.42, 0.18, sm(p)), -Math.sin(a) * 0.5 - 0.05)),
      epole: both((k, s) => [s * 0.8, 1.7, 0.6]),
    };
  },
  // lat pulldown (seated, thighs under the pads)
  pulldown(p, o) {
    const e = sm(p);
    return {
      pelvis: [0, 0.64, 0.04], pelvisRot: [0.1 + 0.22 * e, 0, 0], torso: [0.03, 0, 0], head: [-0.15 + 0.1 * e, 0, 0],
      feet: { L: [-0.17, 0.08, -0.42], R: [0.17, 0.08, -0.42] }, kpole: { L: [-0.2, 1.0, -1.4], R: [0.2, 1.0, -1.4] },
      handsFn: tp => both((k, s) => {
        const hi = [s * 0.5, 1.72, -0.12], lo = add(tp(s * 0.36, 0.48, -0.24), [0, 0, 0]);
        return LA(hi, lo, e);
      }),
      epole: both((k, s) => [s * 1.1, 0.8, 0.5]),
    };
  },
  // seated cable row (V handle)
  row(p, o) {
    const e = sm(p);
    return {
      pelvis: [0, 0.56, 0.1], pelvisRot: [L(-0.35, 0.05, e), 0, 0], torso: [0, 0, 0], head: [0.15, 0, 0],
      feet: { L: [-0.13, 0.32, -0.56], R: [0.13, 0.32, -0.56] }, kpole: { L: [-0.2, 1.4, -0.5], R: [0.2, 1.4, -0.5] }, footRot: { L: [0.6, 0, 0], R: [0.6, 0, 0] },
      handsFn: tp => both((k, s) => {
        const sh = SH(tp, k, o.fem), far = add(sh, [-s * 0.16, -0.12, -0.55]), near = tp(s * 0.05, 0.1, -0.2);
        return LA(far, near, e);
      }),
      epole: both((k, s) => [s * 0.4, 0.9, 1.4]),
    };
  },
  // bent-over dumbbell row: hips back, flat back ~45 deg, pull to the hips
  bentrow(p, o) {
    const e = sm(p);
    return {
      pelvis: [0, 0.86, 0.12], pelvisRot: [-0.85, 0, 0], torso: [-0.1, 0, 0], head: [0.6, 0, 0],
      feet: { L: [-0.15, 0.08, 0.0], R: [0.15, 0.08, 0.0] }, kpole: { L: [-0.25, 0.6, -1.4], R: [0.25, 0.6, -1.4] },
      handsFn: tp => both((k, s) => {
        const sh = SH(tp, k, o.fem), down = add(sh, [s * 0.0, -0.56, -0.03]), up = add(sh, [s * 0.05, -0.26, 0.3]);
        return LA(down, up, e);
      }),
      epole: both((k, s) => [s * 0.3, 2.0, 0.9]), db: { L: 1, R: 1 }, dbYaw: Math.PI / 2,
    };
  },
  // face pull (rope at head height), standing, facing the pulley
  facepull(p, o) {
    const e = sm(p);
    return {
      pelvis: [0, 0.95, 0.05], pelvisRot: [0.08, 0, 0], torso: [0.03, 0, 0], head: [0, 0, 0],
      feet: { L: [-0.16, 0.08, -0.05], R: [0.16, 0.08, 0.1] }, kpole: KP,
      handsFn: tp => both((k, s) => LA([s * 0.06, 1.55, -0.62], [s * 0.3, 1.66, -0.1], e)),
      epole: both((k, s) => [s * 1.3, 1.7, 0.1]),
    };
  },
  // cable rope pushdown, facing the pulley, slight lean
  pushdown(p, o) {
    const a = L(1.95, 0.08, sm(p));
    return {
      pelvis: [0, 0.95, 0.04], torso: [-0.2, 0, 0], head: [-0.1, 0, 0], feet: FEET, kpole: KP,
      handsFn: tp => both((k, s) => {
        const sh = SH(tp, k, o.fem), el = add(sh, [s * -0.02, -0.27, -0.06]);
        return add(el, [s * 0.06 * sm(p), -Math.cos(a) * 0.285, -Math.sin(a) * 0.285]);
      }),
      epole: both((k, s) => [s * 0.25, 0.8, 0.9]),
    };
  },
  // back squat: p = 1 standing, 0 = bottom (hips below parallel-ish)
  squat(p, o) {
    const e = sm(p);
    return {
      pelvis: [0, L(0.52, 0.96, e), L(0.3, 0.0, e)], pelvisRot: [L(-0.62, -0.05, e), 0, 0], torso: [L(-0.1, 0, e), 0, 0], head: [L(0.55, 0.06, e), 0, 0],
      feet: { L: [-0.22, 0.08, 0.02], R: [0.22, 0.08, 0.02] }, footRot: { L: [0, 0.38, 0], R: [0, -0.38, 0] },
      kpole: { L: [-0.6, 0.6, -1.2], R: [0.6, 0.6, -1.2] },
      handsFn: tp => both((k, s) => { const b = tp(0, 0.47, 0.1); return [s * 0.46, b[1] + 0.02, b[2] - 0.02] }),
      epole: both((k, s) => [s * 0.8, 0.6, 1.0]),
    };
  },
  // conventional deadlift: p = 0 bar on the floor, 1 standing tall
  deadlift(p, o) {
    const e = sm(p), k2 = sm(Math.min(1, p * 1.6));
    return {
      pelvis: [0, L(0.6, 0.97, e), L(0.25, 0.02, e)], pelvisRot: [L(-1.05, 0.0, sm(p)), 0, 0], torso: [L(-0.05, 0.02, e), 0, 0], head: [L(0.75, 0.0, e), 0, 0],
      feet: { L: [-0.15, 0.08, -0.04], R: [0.15, 0.08, -0.04] }, footRot: { L: [0, 0.12, 0], R: [0, -0.12, 0] },
      kpole: { L: [-0.45, 0.6, -1.2], R: [0.45, 0.6, -1.2] },
      handsFn: tp => both((k, s) => { const sh = SH(tp, k, o.fem); return [s * 0.25, Math.max(0.225, sh[1] - 0.565), L(-0.1, -0.06, k2)] }),
      epole: both((k, s) => [s * 0.6, 0.6, 1.2]),
    };
  },
  // push-ups on the mat: p = 1 arms straight
  pushup(p, o) {
    const e = sm(p), shY = L(0.2, 0.56, e), foot = 1.05, len = 1.43;
    const al = Math.asin(Math.min(0.95, (shY - 0.1) / len));
    const pelvisZ = foot - Math.cos(al) * 0.9, pelvisY = 0.1 + Math.sin(al) * 0.9;
    return {
      pelvis: [0, pelvisY, pelvisZ], pelvisRot: [-(Math.PI / 2 - al), 0, 0], torso: [0, 0, 0], head: [-0.35, 0, 0],
      feet: { L: [-0.1, 0.1, foot], R: [0.1, 0.1, foot] }, footRot: { L: [-1.2, 0, 0], R: [-1.2, 0, 0] }, kpole: { L: [-0.1, -1, 0.3], R: [0.1, -1, 0.3] },
      handsFn: tp => both((k, s) => { const sh = SH(tp, k, o.fem); return [s * 0.33, 0.07, sh[2] + 0.02] }),
      epole: both((k, s) => [s * 0.8, 1.0, 0.8]),
    };
  },
  // bench dips: hands on the bench behind, legs out front. p = 1 arms straight
  dips(p, o) {
    const e = sm(p);
    return {
      pelvis: [0, L(0.25, 0.53, e), 0.18], pelvisRot: [0.08, 0, 0], torso: [0, 0, 0], head: [0.05, 0, 0],
      feet: { L: [-0.15, 0.08, -0.85], R: [0.15, 0.08, -0.85] }, footRot: { L: [-0.6, 0, 0], R: [-0.6, 0, 0] }, kpole: { L: [-0.2, 1.5, -1.0], R: [0.2, 1.5, -1.0] },
      hands: { L: [-0.2, 0.47, 0.32], R: [0.2, 0.47, 0.32] },
      epole: both((k, s) => [s * 0.3, 0.9, 1.2]),
    };
  },
};

// ---------- the exercise list. place: athlete spot relative to the station [x, z, yaw]
// cam: camera views in the athlete's own space [[pos], [look]]
const CAM = {
  standFront: [[1.6, 1.55, -2.0], [0, 1.15, 0]],
  mirror: [[0.75, 1.75, 2.7], [0, 1.15, -1.5]],
  side: [[2.4, 1.35, -0.4], [0, 1.0, 0]],
  benchSide: [[1.85, 1.45, -0.35], [0, 0.75, 0.05]],
  benchHead: [[0.7, 1.75, 1.6], [0, 0.7, -0.3]],
  seatFront: [[1.4, 1.4, -2.0], [0, 1.0, 0]],
  squatSide: [[2.2, 1.3, -1.2], [0, 0.95, 0]],
  runSide: [[2.4, 1.4, 0.2], [0, 0.95, -0.15]],
  floorSide: [[1.8, 1.0, -0.6], [0, 0.35, 0.2]],
};
export const EX = {
  bench: { name: 'Barbell bench press', short: 'Bench press', st: 'bench', place: [0, 0, 0], f: 'press', args: [0, true], gear: 'bar', kg: 40, step: 2.5, min: 20, rm: 60, muscles: { chest: 1, tri: 0.6, shoulders: 0.5 }, cams: [CAM.benchSide, CAM.benchHead], track: 'press', phone: 'lin', startTop: true,
    tip: 'Feet flat, shoulder blades pinned. Lower the bar to your lower chest, then press up and slightly back.', cam: 'Stand tall and press both hands straight up from your shoulders.', up: 'Press', down: 'Lower' },
  incline: { name: 'Incline dumbbell press', short: 'Incline DB press', st: 'incline', place: [0, -0.1, 0], f: 'press', args: [0.56, false], gear: 'db', kg: 14, step: 2, min: 4, rm: 24, each: true, muscles: { chest: 1, shoulders: 0.6, tri: 0.5 }, cams: [CAM.benchSide, CAM.seatFront], track: 'press', phone: 'lin', startTop: true,
    tip: 'Bench at about 30 degrees. Dumbbells come down beside the upper chest, then press them together over your shoulders.', cam: 'Press both hands up from your shoulders, then bring them back down.', up: 'Press', down: 'Lower' },
  fly: { name: 'Cable crossover fly', short: 'Cable fly', st: 'cable', place: [0, -0.45, 0], f: 'fly', gear: 'cableFly', kg: 10, step: 2.5, min: 2.5, rm: 22, each: true, muscles: { chest: 1, shoulders: 0.3 }, cams: [CAM.standFront, [[0, 1.9, -2.6], [0, 1.2, 0]]], track: 'fly', phone: 'rot',
    tip: 'Soft elbows, hug a big tree. Bring the handles together in front of your chest and squeeze.', cam: 'Open your arms wide, then sweep them together in front of you.', up: 'Squeeze', down: 'Open' },
  pushup: { name: 'Push-ups', short: 'Push-ups', st: 'mat', place: [0, 0, Math.PI / 2], f: 'pushup', gear: null, kg: 0, bw: true, rm: 0, muscles: { chest: 0.9, tri: 0.6, shoulders: 0.4, core: 0.4 }, cams: [CAM.floorSide], track: 'body', phone: 'lin', startTop: true,
    tip: 'Body in one straight line. Chest to a fist above the floor, then push the floor away.', cam: 'Do real push-ups side-on to the camera, or squat down and up if you like.', up: 'Push', down: 'Lower' },
  pulldown: { name: 'Lat pulldown', short: 'Lat pulldown', st: 'lat', place: [0, 0, 0], f: 'pulldown', gear: 'lat', kg: 40, step: 5, min: 10, rm: 65, muscles: { back: 1, bi: 0.5 }, cams: [[[1.4, 1.5, 1.9], [0, 1.25, -0.4]], CAM.seatFront], track: 'pull', phone: 'lin',
    tip: 'Lean back a little and pull the bar to your upper chest, elbows driving down to your back pockets.', cam: 'Reach both hands up high, then pull them down to your shoulders.', up: 'Pull', down: 'Release' },
  row: { name: 'Seated cable row', short: 'Cable row', st: 'row', place: [0, 0.12, 0], f: 'row', gear: 'row', kg: 35, step: 5, min: 10, rm: 60, muscles: { back: 1, bi: 0.4 }, cams: [[[1.9, 1.3, -0.3], [0, 0.8, -0.1]]], track: 'curlish', phone: 'lin',
    tip: 'Chest up, pull the handle to your belly button and squeeze your shoulder blades. Don\'t rock.', cam: 'Reach forward, then pull your elbows back past your body.', up: 'Pull', down: 'Reach' },
  bentrow: { name: 'Bent-over dumbbell row', short: 'DB row', st: 'db2', place: [0, 0, 0], f: 'bentrow', gear: 'db', kg: 16, step: 2, min: 4, rm: 30, each: true, muscles: { back: 1, bi: 0.4 }, cams: [CAM.side, CAM.standFront], track: 'curlish', phone: 'lin',
    tip: 'Hinge at the hips, flat back. Row the dumbbells to your hips, not your chest.', cam: 'Lean forward a little and pull both elbows back.', up: 'Row', down: 'Lower' },
  deadlift: { name: 'Deadlift', short: 'Deadlift', st: 'dead', place: [0, 0, 0], f: 'deadlift', gear: 'bar', kg: 60, step: 5, min: 40, rm: 90, muscles: { back: 0.8, legs: 0.8, glutes: 1, core: 0.5 }, cams: [CAM.squatSide, [[1.6, 1.4, -2.2], [0, 0.8, 0]]], track: 'body', phone: 'lin',
    tip: 'Bar over mid-foot, brace hard, push the floor away. Hips and shoulders rise together.', cam: 'Bend at the hips and knees, then stand up tall and squeeze.', up: 'Stand up', down: 'Lower' },
  ohp: { name: 'Seated dumbbell shoulder press', short: 'Shoulder press', st: 'seated', place: [0, -0.12, 0], f: 'ohp', gear: 'db', kg: 12, step: 2, min: 4, rm: 22, each: true, muscles: { shoulders: 1, tri: 0.5 }, cams: [CAM.seatFront, CAM.mirror], track: 'press', phone: 'lin',
    tip: 'Back against the pad. Press up until the dumbbells nearly touch over your head; lower to ear level.', cam: 'Press both hands straight up over your head, then back to your shoulders.', up: 'Press', down: 'Lower' },
  lateral: { name: 'Lateral raise', short: 'Lateral raise', st: 'db', place: [0, 0, 0], f: 'raise', args: ['lat'], gear: 'db', kg: 6, step: 1, min: 2, rm: 14, each: true, muscles: { shoulders: 1 }, cams: [CAM.standFront, CAM.mirror], track: 'raise', phone: 'rot',
    tip: 'Lead with the elbows, stop at shoulder height. Light weight, no swinging.', cam: 'Raise both arms out to the sides up to shoulder height.', up: 'Raise', down: 'Lower' },
  facepull: { name: 'Cable face pull', short: 'Face pull', st: 'cable', place: [0, -0.7, Math.PI], f: 'facepull', gear: 'ropeHi', kg: 15, step: 2.5, min: 5, rm: 30, muscles: { shoulders: 0.9, back: 0.5 }, cams: [[[1.6, 1.6, 1.6], [0, 1.4, -0.3]], [[0, 1.8, 2.2], [0, 1.4, -0.5]]], track: 'curlish', phone: 'lin',
    tip: 'Pull the rope to your forehead, hands apart, elbows high. Great for healthy shoulders.', cam: 'Hands out in front at face height, pull them back beside your ears.', up: 'Pull', down: 'Release' },
  curl: { name: 'Dumbbell biceps curl', short: 'DB curl', st: 'db', place: [0, 0, 0], f: 'curl', args: ['db'], gear: 'db', kg: 10, step: 1, min: 2, rm: 18, each: true, muscles: { bi: 1 }, cams: [CAM.standFront, CAM.mirror, CAM.side], track: 'curl', phone: 'rot',
    tip: 'Elbows glued to your sides. Curl up, squeeze, and lower slowly: no swinging.', cam: 'Keep your elbows by your sides and curl your hands up to your shoulders.', up: 'Curl', down: 'Lower' },
  hammer: { name: 'Hammer curl', short: 'Hammer curl', st: 'db', place: [0, 0, 0], f: 'curl', args: ['hammer'], gear: 'db', kg: 10, step: 1, min: 2, rm: 20, each: true, muscles: { bi: 1, forearm: 0.6 }, cams: [CAM.standFront, CAM.side], track: 'curl', phone: 'rot',
    tip: 'Thumbs up the whole time. Works the biceps and the forearms.', cam: 'Curl with thumbs up, elbows by your sides.', up: 'Curl', down: 'Lower' },
  bbcurl: { name: 'EZ-bar curl', short: 'EZ curl', st: 'db2', place: [0, 0, 0], f: 'curl', args: ['bar'], gear: 'ez', kg: 20, step: 2.5, min: 10, rm: 35, muscles: { bi: 1 }, cams: [CAM.standFront, CAM.mirror], track: 'curl', phone: 'rot',
    tip: 'Grip the angled part of the bar. Curl to your chin, lower all the way.', cam: 'Curl both hands up together, elbows by your sides.', up: 'Curl', down: 'Lower' },
  cablecurl: { name: 'Cable curl', short: 'Cable curl', st: 'cable', place: [0, -0.35, Math.PI], f: 'curl', args: ['cable'], gear: 'barLo', kg: 15, step: 2.5, min: 5, rm: 30, muscles: { bi: 1 }, cams: [[[1.6, 1.5, 1.7], [0, 1.1, -0.2]]], track: 'curl', phone: 'rot',
    tip: 'Constant tension from the cable. Pin the elbows and curl up.', cam: 'Curl both hands up, elbows by your sides.', up: 'Curl', down: 'Lower' },
  pushdown: { name: 'Rope pushdown', short: 'Pushdown', st: 'cable', place: [0, -0.4, Math.PI], f: 'pushdown', gear: 'ropeMid', kg: 20, step: 2.5, min: 5, rm: 40, muscles: { tri: 1 }, cams: [[[1.5, 1.5, 1.8], [0, 1.15, -0.2]], [[2.2, 1.3, 0.1], [0, 1.1, 0]]], track: 'pushdown', phone: 'rot',
    tip: 'Elbows tucked, push the rope down and spread it apart at the bottom.', cam: 'Elbows at your sides, push your hands down until your arms are straight.', up: 'Push', down: 'Return' },
  ohext: { name: 'Overhead triceps extension', short: 'Overhead extension', st: 'seated', place: [0, -0.12, 0], f: 'ohext', gear: 'db1', kg: 14, step: 2, min: 4, rm: 26, muscles: { tri: 1 }, cams: [[[1.9, 1.6, -0.9], [0, 1.4, 0]], CAM.seatFront], track: 'ohext', phone: 'rot',
    tip: 'Elbows point at the ceiling. Lower the dumbbell behind your head, then straighten your arms.', cam: 'Hands behind your head, elbows up, then straighten your arms overhead.', up: 'Extend', down: 'Lower' },
  dips: { name: 'Bench dips', short: 'Bench dips', st: 'flat', place: [0, 0, Math.PI / 2], f: 'dips', gear: null, kg: 0, bw: true, rm: 0, muscles: { tri: 1, chest: 0.3 }, cams: [CAM.side, CAM.standFront], track: 'body', phone: 'lin', startTop: true,
    tip: 'Shoulders down, elbows point back. Lower until your arms reach 90 degrees.', cam: 'Bend your knees to dip down, then push back up.', up: 'Push up', down: 'Dip' },
  squat: { name: 'Barbell back squat', short: 'Back squat', st: 'rack', place: [0, 0.06, 0], f: 'squat', gear: 'bar', kg: 50, step: 5, min: 20, rm: 80, muscles: { legs: 1, glutes: 0.9, core: 0.4 }, cams: [CAM.squatSide, [[1.2, 1.6, -2.4], [0, 1.0, 0]]], track: 'body', phone: 'lin', startTop: true,
    tip: 'Brace, sit back and down, knees out over the toes. Hips just below the knees, then drive up.', cam: 'Squat down for real, then stand up tall.', up: 'Stand up', down: 'Squat' },
  tread: { name: 'Treadmill run', short: 'Treadmill', st: 'tread', place: [0, 0, 0], f: 'run', gear: 'tread', kg: 0, cardio: true, muscles: { cardio: 1, legs: 0.4 }, cams: [CAM.runSide, [[0.4, 1.8, 2.4], [0, 1.2, -2]]], track: 'run', phone: 'steps',
    tip: 'Run tall with quick light steps. Keep up with the belt: if you fall back, the safety stop kicks in.', cam: 'Jog on the spot in front of the camera.' },
};
for (const [id, e] of Object.entries(EX)) e.id = id;
export const POSE = F;
export function poseFor(ex, p, o) { return F[ex.f](p, o, ...(ex.args || [])) }

export const MUSCLES = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', bi: 'Biceps', tri: 'Triceps', forearm: 'Forearms', legs: 'Legs', glutes: 'Glutes', core: 'Core', cardio: 'Cardio' };
// reps you could do at this weight, from your one-rep max (Epley, turned round)
export const repsAt = (kg, rm) => rm <= 0 ? 25 : Math.max(1, 30 * (rm / Math.max(1, kg) - 1));
