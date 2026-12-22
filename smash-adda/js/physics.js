// Table tennis ball flight and bounce, in metres and seconds. x right, y up, z towards the player.
// Drag, Magnus lift from spin, and a bounce where the spin grips the table (topspin kicks on, backspin holds up).
export const TW = 1.525, TL = 2.74, TH = 0.76, NET = 0.1525, R = 0.02;
const G = 9.81, KD = 0.115, KM = 0.0042, EN = 0.88, MU = 0.24;

export const ball = () => ({ x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 });
export const copyBall = (b, o = {}) => Object.assign(o, { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, wx: b.wx, wy: b.wy, wz: b.wz });

export function fly(b, dt) {
  const v = Math.hypot(b.vx, b.vy, b.vz), d = KD * v;
  const ax = -d * b.vx + KM * (b.wy * b.vz - b.wz * b.vy);
  const ay = -d * b.vy + KM * (b.wz * b.vx - b.wx * b.vz) - G;
  const az = -d * b.vz + KM * (b.wx * b.vy - b.wy * b.vx);
  b.x += b.vx * dt + ax * dt * dt / 2; b.y += b.vy * dt + ay * dt * dt / 2; b.z += b.vz * dt + az * dt * dt / 2;
  b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt;
  const k = 1 - 0.22 * dt; b.wx *= k; b.wy *= k; b.wz *= k;
}
export const overTable = (x, z) => Math.abs(x) <= TW / 2 + R * 0.6 && Math.abs(z) <= TL / 2 + R * 0.6;

export function bounce(b, e = EN, mu = MU) {
  const vn = -b.vy; b.vy = vn * e; b.y = TH + R;
  // speed of the ball's skin where it touches the table
  const ux = b.vx + b.wz * R, uz = b.vz - b.wx * R, u = Math.hypot(ux, uz); if (u < 1e-6) return;
  const j = Math.min(0.4 * u, mu * (1 + e) * vn), jx = -ux / u * j, jz = -uz / u * j;
  b.vx += jx; b.vz += jz;
  b.wz += 1.5 * jx / R; b.wx -= 1.5 * jz / R; b.wy *= 0.92;
}
// one step; returns 'table', 'net', 'floor' or ''
export function step(b, dt, net = true) {
  const z0 = b.z, y0 = b.y; fly(b, dt);
  if (net && (z0 > 0) !== (b.z > 0)) {
    const k = z0 / (z0 - b.z), y = y0 + (b.y - y0) * k;
    if (y < TH + NET + R * 0.5 && y > TH - 0.05 && Math.abs(b.x) < TW / 2 + 0.15) {
      const cord = y > TH + NET - R * 0.7;
      if (!cord) { b.z = z0 > 0 ? 0.025 : -0.025; b.vz *= -0.10; b.vx *= 0.35; b.vy = b.vy * 0.2 - 0.2; b.wx *= .2; return 'net' }
      b.vz *= 0.62; b.vy = Math.abs(b.vy) * 0.45 + 0.75; b.y = TH + NET + R; b.wx *= 0.5; return 'cord';
    }
  }
  if (b.vy < 0 && b.y <= TH + R && y0 >= TH + R - 0.03 && overTable(b.x, b.z)) { bounce(b); return 'table' }
  if (b.y <= R && b.vy < 0) { b.vy *= -0.72; b.y = R; b.vx *= .8; b.vz *= .8; return 'floor' }
  return '';
}

const T = {};
// where does it come down on the table plane? (no net)
function landing(b, tmax = 1.6) {
  copyBall(b, T); let t = 0, ny = 9; const dt = 1 / 200;
  while (t < tmax) {
    const z0 = T.z, y0 = T.y, x0 = T.x; fly(T, dt); t += dt;
    if ((z0 > 0) !== (T.z > 0)) { const k = z0 / (z0 - T.z); ny = y0 + (T.y - y0) * k }
    if (T.vy < 0 && T.y <= TH + R) { const k = (y0 - TH - R) / (y0 - T.y || 1); return { x: x0 + (T.x - x0) * k, z: z0 + (T.z - z0) * k, t: t - dt + dt * k, ny } }
  }
  return { x: T.x, z: T.z, t, ny };
}
// find the launch velocity that lands at (tx,tz) after about `time` seconds. Flight gets longer if the net is in the way.
export function aim(b, tx, tz, time, clear = 0.03) {
  const o = copyBall(b); let best = null;
  for (let tr = 0; tr < 14; tr++) {
    const Tm = time * (1 + tr * 0.09);
    let vx = (tx - b.x) / Tm, vz = (tz - b.z) / Tm, vy = (TH + R - b.y) / Tm + 0.5 * G * Tm, l;
    for (let i = 0; i < 9; i++) {
      o.x = b.x; o.y = b.y; o.z = b.z; o.vx = vx; o.vy = vy; o.vz = vz; o.wx = b.wx; o.wy = b.wy; o.wz = b.wz;
      l = landing(o); const ex = tx - l.x, ez = tz - l.z, et = Tm - l.t;
      if (Math.abs(ex) + Math.abs(ez) < 0.012 && Math.abs(et) < 0.02) break;
      vx += ex / Tm * 0.95; vz += ez / Tm * 0.95; vy += et * 5.2;
    }
    best = { vx, vy, vz, t: l.t, ny: l.ny, err: Math.hypot(tx - l.x, tz - l.z) };
    if (l.ny > TH + NET + R + clear && best.err < 0.15) break;
  }
  return best;
}
// a serve: bounce on the server's side first, then over the net to (tx,tz). dir = -1 when the player serves
export function aimServe(b, tx, tz, dir, fast = 0.5) {
  let best = null; const S = {};
  for (const zb of [0.45, 0.62, 0.8, 0.95, 1.1]) for (const t1 of [0.11, 0.14, 0.17, 0.21, 0.26, 0.34, 0.42]) {
    const bz = -dir * zb, bx = b.x + (tx - b.x) * Math.abs((bz - b.z) / (tz - b.z));
    copyBall(b, S); let vx = (bx - b.x) / t1, vz = (bz - b.z) / t1, vy = (TH + R - b.y) / t1 + G * t1 / 2;
    for (let i = 0; i < 4; i++) { S.vx = vx; S.vy = vy; S.vz = vz; const l = landing(S, .6); vx += (bx - l.x) / t1; vz += (bz - l.z) / t1; vy += (t1 - l.t) * 5 }
    S.vx = vx; S.vy = vy; S.vz = vz; copyBall(S, S2); let t = 0, n = 0, ny = 9, lx = 0, lz = 0;
    while (t < 1.5) { const z0 = S2.z; fly(S2, 1 / 200); t += 1 / 200; if ((z0 > 0) !== (S2.z > 0)) ny = S2.y; if (S2.vy < 0 && S2.y <= TH + R) { if (n++) { lx = S2.x; lz = S2.z; break } bounce(S2) } }
    if (n < 2) continue;
    const c = Math.abs(lz - tz) * 1.2 + Math.abs(lx - tx) * .5 + (ny < TH + NET + R + .02 ? 3 : 0) + Math.max(0, ny - TH - .32) + Math.abs(t - (0.95 - fast * .4)) * .4;
    if (!best || c < best.c) best = { c, vx, vy, vz };
  }
  return best;
}
const S2 = {};
// run the ball ahead: returns the point where the receiver (side +1 = player) should meet it, or null when it won't come
export function plan(b0, side, bounced = 0, prefer = 1.58) {
  const b = copyBall(b0), dt = 1 / 240; let t = 0, n = bounced, hit = null, bt = 0; const pts = [];
  while (t < 2.6) {
    const e = step(b, dt); t += dt;
    if (e === 'net') return null;
    if (e === 'table') { if (Math.sign(b.z) !== side) { if (n) return null; continue } n++; if (n === 1) bt = t; if (n > 1) break }
    if (e === 'floor') break;
    if (n === 1 && b.z * side > 0) {
      const y = b.y, z = b.z * side;
      // best place to hit: near the preferred line, comfortable height, not falling too low
      const c = Math.abs(z - prefer) * 1.0 + Math.max(0, .90 - y) * 5 + Math.max(0, y - 1.35) * 2 + (t - bt < .07 ? 1.5 : 0) + (z < 1.05 ? .3 : 0);
      if (!hit || c < hit.c) hit = { c, x: b.x, y, z: b.z, t, vx: b.vx, vy: b.vy, vz: b.vz, wx: b.wx, wy: b.wy, wz: b.wz, bt };
    }
    if (Math.abs(b.z) > 3.6) break;
  }
  return hit;
}
