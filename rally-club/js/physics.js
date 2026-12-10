// Ball flight: gravity, air drag and topspin (Magnus) on a real-size court, plus a solver that
// finds the launch velocity that lands the ball on a target spot while clearing the net.
// Court: centre at the origin, net along x at z = 0, the near half is z > 0. Metres and seconds.
export const C = {
  L: 11.885,        // half length (net to baseline)
  WD: 5.485,        // half width, doubles
  WS: 4.115,        // half width, singles
  SVC: 6.40,        // net to service line
  NET_C: 0.914, NET_P: 1.07, POST: 6.4,
};
export const R = 0.034, G = 9.81, DRAG = 0.0125, MAG = 0.0009;
export const DT = 1 / 240;

export const netH = x => { const u = Math.min(1, Math.abs(x) / C.POST); return C.NET_C + (C.NET_P - C.NET_C) * u * u };

// one integration step on a plain {x,y,z,vx,vy,vz,spin} object
export function step(b, dt) {
  const sp = Math.hypot(b.vx, b.vy, b.vz), vh = Math.hypot(b.vx, b.vz);
  b.vx -= DRAG * sp * b.vx * dt; b.vz -= DRAG * sp * b.vz * dt;
  b.vy += (-G - DRAG * sp * b.vy - MAG * b.spin * vh) * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
}
// bounce on the court; returns true if it bounced this step
export function bounce(b) {
  if (b.y > R || b.vy >= 0) return false;
  b.y = R; b.vy = -b.vy * 0.7;
  const k = Math.min(0.86, 0.68 + b.spin * 0.0004);
  b.vx *= k; b.vz *= k; b.spin *= 0.45;
  if (b.vy < 0.4) b.vy = 0;
  return true;
}
// net: returns true if the ball touched it this step (prevZ = z before the step)
export function netHit(b, prevZ) {
  if ((prevZ > 0) === (b.z > 0) && b.z !== 0) return false;
  if (Math.abs(b.x) > C.POST) return false;
  if (b.y - R > netH(b.x)) return false;
  b.z = prevZ > 0 ? 0.06 : -0.06;
  b.vz = -b.vz * 0.12; b.vx *= 0.3; b.vy = Math.min(b.vy, 0) * 0.3; b.spin = 0;
  return true;
}

// samples along the future path (until the second bounce or maxT seconds): {t,x,y,z,vy,b:number of bounces so far}
export function predict(src, maxT = 3.2, every = 2) {
  const b = Object.assign({}, src), out = [];
  let t = 0, n = 0, bounces = 0, i = 0;
  while (t < maxT) {
    const pz = b.z; step(b, DT); t += DT; i++;
    if (netHit(b, pz)) { out.push({ t, x: b.x, y: b.y, z: b.z, vy: b.vy, b: bounces, net: true }); break }
    if (bounce(b)) { bounces++; out.push({ t, x: b.x, y: b.y, z: b.z, vy: b.vy, b: bounces, land: true }); if (bounces >= 2) break; continue }
    if (i % every === 0) out.push({ t, x: b.x, y: b.y, z: b.z, vy: b.vy, b: bounces });
    n++;
  }
  return out;
}

// flight from p with horizontal dir (dx,dz) and speeds vh, vy: first landing distance, height over the net, time
function flight(p, dx, dz, vh, vy, spin) {
  const b = { x: p.x, y: p.y, z: p.z, vx: dx * vh, vy, vz: dz * vh, spin };
  let t = 0, clear = 99;
  while (t < 4) {
    const pz = b.z; step(b, DT); t += DT;
    if ((pz > 0) !== (b.z > 0)) clear = Math.min(clear, b.y - R - netH(b.x));
    if (b.y <= R && b.vy < 0) break;
  }
  return { d: Math.hypot(b.x - p.x, b.z - p.z), clear, t };
}

// launch velocity from p to land at (tx,tz). vh = wanted horizontal speed, clear = metres over the net
export function solveShot(p, tx, tz, vh, spin = 0, clear = 0.25) {
  const D = Math.hypot(tx - p.x, tz - p.z) || 1, dx = (tx - p.x) / D, dz = (tz - p.z) / D;
  let best = null;
  for (let k = 0; k < 14; k++) {
    let lo = -10, hi = 18, f = null;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2; f = flight(p, dx, dz, vh, mid, spin);
      if (f.d < D) lo = mid; else hi = mid;
    }
    const vy = (lo + hi) / 2;
    best = { vx: dx * vh, vy, vz: dz * vh, t: f.t, clear: f.clear };
    if (f.clear >= clear) break;
    vh *= 0.92;
  }
  return best;
}

// in the court? side: +1 near half, -1 far half. doubles widens the court; box = service box {side, deuce}
export function inCourt(x, z, side, doubles) {
  const w = (doubles ? C.WD : C.WS) + R;
  return Math.abs(x) <= w && z * side >= -R && z * side <= C.L + R;
}
// service box on half `side`, deuce = the receiver's right: near receiver (facing -z) right is +x, far receiver right is -x
export function inBox(x, z, side, deuce) {
  const xs = deuce ? side : -side;
  return x * xs >= -R && Math.abs(x) <= C.WS + R && z * side >= -R && z * side <= C.SVC + R;
}
