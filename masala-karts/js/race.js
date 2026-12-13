// The race: kart physics (arcade), drifting and mini-turbos, ramps, AI drivers, items, laps and places.
import * as THREE from 'three';
import { clamp, lerp, wrapAng, canvasTex } from './util.js?v=7';
import { makeKart } from './kart.js?v=7';

export const ITEMS = {
  chilli: { name: 'Chilli Turbo', icon: '🌶️' },
  coconut: { name: 'Coconut', icon: '🥥' },
  lassi: { name: 'Lassi Spill', icon: '🥛' },
  cracker: { name: 'Firecracker', icon: '🧨' },
  shield: { name: 'Rangoli Shield', icon: '🛡️' },
};
const ITEM_KEYS = Object.keys(ITEMS);
// weights by how far back you are (0 = leading, 1 = last)
function rollItem(back, rnd = Math.random) {
  const w = {
    chilli: lerp(0.05, 0.4, back), coconut: lerp(0.35, 0.12, back), lassi: lerp(0.38, 0.05, back),
    cracker: lerp(0.0, 0.33, back), shield: lerp(0.22, 0.12, back),
  };
  let t = 0; for (const k of ITEM_KEYS) t += w[k];
  let r = rnd() * t; for (const k of ITEM_KEYS) { r -= w[k]; if (r <= 0) return k }
  return 'coconut';
}

const G = 30;

export function createRace(track, scene, entrants, fx, hooks, opts = {}) {
  const LAPS = opts.laps || 3;
  const N = track.N;
  const karts = [];
  const projectiles = [], slicks = [];
  const coconutTex = canvasTex(64, 32, (g, w, h) => { g.fillStyle = '#5a3a1e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${30 + Math.random() * 60},${20 + Math.random() * 30},10,.6)`; g.fillRect(Math.random() * w, Math.random() * h, 3, 1) } });
  const cocoGeo = new THREE.SphereGeometry(0.45, 16, 12), cocoMat = new THREE.MeshStandardMaterial({ map: coconutTex, roughness: 0.9 });
  const crackGeo = new THREE.CylinderGeometry(0.18, 0.18, 1.1, 12); crackGeo.rotateX(Math.PI / 2);
  const crackMat = new THREE.MeshStandardMaterial({ color: '#d42a3a', roughness: 0.5, emissive: '#400', emissiveIntensity: 1 });
  const slickTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, w, h); g.fillStyle = '#fbfaf0'; g.beginPath(); for (let a = 0; a < 6.3; a += 0.2) { const r = 40 + Math.sin(a * 5) * 8 + Math.sin(a * 3 + 1) * 6; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r) } g.fill(); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(52, 52, 12, 6, -0.6, 0, 7); g.fill() });
  const slickMat = new THREE.MeshPhysicalMaterial({ map: slickTex, transparent: true, roughness: 0.05, clearcoat: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 });
  const slickGeo = new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2);

  // grid: two columns behind the line
  entrants.forEach((e, i) => {
    const s = N - 9 - i * 5.5, d = (i % 2 ? 3.6 : -3.6);
    const a = track.at(s);
    const model = makeKart(e.R, i + 1);
    model.night = !!track.theme.night;
    scene.add(model.root); scene.add(model.blob);
    const k = {
      i, R: e.R, name: e.name || e.R.name, human: !!e.human, pid: e.pid ?? -1,
      x: a.x + a.nx * d, z: a.z + a.nz * d, y: a.y, vy: 0, h: Math.atan2(a.tx, a.tz), vx: 0, vz: 0,
      s, d, hint: Math.round(s), lap: 0, half: true, finished: false, time: 0, lapStart: 0, lapTimes: [], best: 0,
      item: null, roulette: 0, rouletteItem: null, boost: 0, boostLvl: 0, drift: 0, driftDir: 0, driftT: 0, spin: 0, spinDir: 1, shield: 0,
      air: false, airT: 0, place: i + 1, prog: 0, steerVis: 0, offroad: false, input: { steer: 0, gas: 0, brake: 0, drift: 0, item: 0 }, itemPrev: 0,
      startBoost: 0, gasEarly: 0, lastGround: a.y,
      ai: { lane: (Math.random() - 0.5) * 8, skill: e.skill ?? 0.5, itemT: 1 + Math.random() * 3, wob: Math.random() * 10 },
      model,
    };
    karts.push(k);
  });

  const R = { karts, LAPS, state: 'countdown', t: -4, finishedCount: 0, projectiles, slicks };

  // precomputed: the sharpest bend in the next 50 m from every point (AI speed planning without per-frame work)
  const curvAhead = new Float32Array(N);
  for (let i = 0; i < N; i++) { let m = 0; for (let u = 6; u < 50; u += 3) m = Math.max(m, Math.abs(track.curv[(i + u) % N])); curvAhead[i] = m }
  const hStat = { n: 0, best: 0, worst: 0 };
  const vmaxOf = k => (24.5 + k.R.spd * 3.5) * (k.human ? 1 : (0.9 + k.ai.skill * 0.09));

  function hit(k, big, by) {
    if (k.finished) return;
    if (k.shield > 0) { k.shield = 0; k.model.shield.visible = false; fx.burst(k.x, k.y + 1, k.z, fx.COL.teal, 24); hooks.sfx && hooks.sfx('shieldPop', k); return }
    k.spin = big ? 1.5 : 1.05; k.spinDir = Math.random() < 0.5 ? -1 : 1; k.drift = 0; k.boost = 0;
    const sp = Math.hypot(k.vx, k.vz) * (big ? 0.15 : 0.35); const f = sp / (Math.hypot(k.vx, k.vz) || 1); k.vx *= f; k.vz *= f;
    if (big) { k.vy = 7; k.air = true }
    fx.burst(k.x, k.y + 1, k.z, big ? fx.COL.pink : fx.COL.gold, big ? 40 : 22);
    hooks.onHit && hooks.onHit(k, big, by);
  }

  function useItem(k) {
    const it = k.item; if (!it || k.roulette > 0) return; k.item = null;
    const f = { x: Math.sin(k.h), z: Math.cos(k.h) };
    if (it === 'chilli') { k.boost = Math.max(k.boost, 1.5); k.boostLvl = 2; hooks.sfx && hooks.sfx('boost', k) }
    else if (it === 'shield') { k.shield = 9; k.model.shield.visible = true; hooks.sfx && hooks.sfx('shield', k) }
    else if (it === 'lassi') {
      const x = k.x - f.x * 2.6, z = k.z - f.z * 2.6, q = track.query(x, z, k.hint);
      const m = new THREE.Mesh(slickGeo, slickMat); m.position.set(x, track.groundY(q.s, q.d) + 0.1, z); m.rotation.y = Math.random() * 6; m.renderOrder = 2; scene.add(m);
      slicks.push({ x, z, m, t: 30, owner: k, safe: 1 });
      hooks.sfx && hooks.sfx('drop', k);
    } else if (it === 'coconut' || it === 'cracker') {
      const m = new THREE.Mesh(it === 'coconut' ? cocoGeo : crackGeo, it === 'coconut' ? cocoMat : crackMat); m.castShadow = true; scene.add(m);
      // firecracker targets the kart one place ahead
      let target = null;
      if (it === 'cracker') target = karts.find(o => o.place === k.place - 1 && !o.finished) || null;
      projectiles.push({ type: it, s: k.s + 2.5, d: k.d, y: k.y + 0.6, v: (it === 'coconut' ? 42 : 50) + Math.hypot(k.vx, k.vz) * 0.4, t: it === 'coconut' ? 3.5 : 7, owner: k, target, m, safe: 0.25, bounce: 0 });
      hooks.sfx && hooks.sfx(it === 'coconut' ? 'throw' : 'cracker', k);
    }
  }

  // put a kart back in the middle of the road, facing the right way
  function rescue(k) {
    const s0 = k.s, a = track.at(s0);
    k.x = a.x + a.nx * clamp(k.d * 0.3, -3, 3); k.z = a.z + a.nz * clamp(k.d * 0.3, -3, 3);
    k.h = Math.atan2(a.tx, a.tz); k.vx = a.tx * 6; k.vz = a.tz * 6; k.vy = 0;
    k.y = track.groundY(s0, 0) + 1.2; k.air = true; k.airT = 0; k.lastGround = k.y;
    k.drift = 0; k.driftT = 0; k.backT = 0; k.stuckT = 0; k.backs = 0; k.spin = 0;
    fx.burst(k.x, k.y + 0.6, k.z, fx.COL.teal, 18);
    hooks.sfx && hooks.sfx('hop', k);
  }

  function stepKart(k, dt) {
    const inp = k.input;
    const vmax0 = vmaxOf(k);
    const f = { x: Math.sin(k.h), z: Math.cos(k.h) }, r = { x: -Math.cos(k.h), z: Math.sin(k.h) };
    let vf = k.vx * f.x + k.vz * f.z, vl = k.vx * r.x + k.vz * r.z;
    const racing = R.state === 'race' && !k.finished;
    const auto = k.finished; // finished karts cruise
    let gas = racing ? inp.gas : (auto ? 0.6 : 0), brake = racing ? inp.brake : 0, steer = racing || auto ? inp.steer : 0;
    if (k.spin > 0) { k.spin -= dt; gas = 0; brake = 0; steer = 0; k.h += k.spinDir * dt * 11 * Math.min(1, k.spin + 0.3) }

    // stuck (nose in a wall, no speed): back out by itself, turning toward the road; still stuck after a while = put back on the road
    if (k.wallT > 0) k.wallT -= dt;
    if (racing && k.spin <= 0 && !k.air) {
      const trying = gas > 0 && !brake;
      if (k.backT > 0) {
        k.backT -= dt;
        const a0 = track.at(k.s), err = wrapAng(Math.atan2(a0.tx, a0.tz) - k.h);
        gas = 0; brake = 1; steer = Math.sign(err) * (vf < 0 ? 1 : -1) * Math.min(1, Math.abs(err) * 2);
        if (Math.abs(err) < 0.25 && vf < -2) k.backT = Math.min(k.backT, 0.15);
      } else if (trying && vf < 2.5) {
        k.stuckT = (k.stuckT || 0) + dt;
        if (k.stuckT > 0.8) { k.stuckT = 0; k.backT = 1.1; k.drift = 0; k.driftT = 0; k.backs = (k.backs || 0) + 1 }
      } else { k.stuckT = 0; if (vf > 8) k.backs = 0 }
      // backed out twice and still not going: lift it back to the middle of the road
      if (k.backs >= 3) k.needRescue = true;
    }

    // punch boost (camera: two quick punches toward the screen), with a short recharge
    if (k.punchCd > 0) k.punchCd -= dt;
    if (inp.punch && racing && k.spin <= 0) {
      if (k.punchCd > 0) hooks.onPunchWait && hooks.onPunchWait(k);
      else { k.boost = Math.max(k.boost, 1.0); k.boostLvl = 2; k.punchCd = 3.5; hooks.sfx && hooks.sfx('turbo2', k); hooks.onPunch && hooks.onPunch(k) }
    }
    // drifting: hold drift while turning at speed
    const onGround = !k.air;
    if (inp.drift && racing && k.spin <= 0) {
      if (!k.drift && onGround && !(k.wallT > 0) && !(k.backT > 0) && Math.abs(steer) > 0.25 && vf > 11) { k.drift = 1; k.driftDir = Math.sign(steer); k.driftT = 0; k.vy = 3; k.air = true; hooks.sfx && hooks.sfx('hop', k) }
    } else if (k.drift) {
      // release: mini-turbo by charge
      if (k.driftT > 2.0) { k.boost = Math.max(k.boost, 1.25); k.boostLvl = 2; hooks.sfx && hooks.sfx('turbo2', k) }
      else if (k.driftT > 0.95) { k.boost = Math.max(k.boost, 0.7); k.boostLvl = 1; hooks.sfx && hooks.sfx('turbo1', k) }
      k.drift = 0; k.driftT = 0;
    }
    if (k.drift && vf < 7) { k.drift = 0; k.driftT = 0 }
    if (k.drift) k.driftT += dt * (0.6 + 0.6 * Math.max(0, steer * k.driftDir + 0.2));

    // speed
    // camera drivers pick their speed with a wrist tip (inp.vcap 0.8..1); everyone else drives flat out
    let vmax = vmax0 * (k.offroad && k.boost <= 0 ? 0.52 : 1) * (inp.vcap == null ? 1 : inp.vcap);
    if (k.boost > 0) { vmax = vmax0 * (k.boostLvl >= 2 ? 1.38 : 1.25); k.boost -= dt }
    const acc = (11 + k.R.acc * 6) * (vf < vmax * 0.5 ? 1.25 : 1);
    if (onGround) {
      if (k.boost > 0) vf += 40 * dt;
      else if (gas > 0 && vf < vmax) vf += acc * gas * dt * (1 - Math.pow(Math.max(0, vf) / vmax, 2) * 0.6);
      if (brake > 0) vf -= (vf > 0 ? 28 : 9) * brake * dt;
      if (vf < -8) vf = -8;
      if (vf > vmax) vf = lerp(vf, vmax, 1 - Math.exp(-dt * (k.offroad ? 3.2 : 1.6)));
      if (!gas && !brake) vf *= Math.exp(-dt * 0.35);
    }
    // turning
    const sp = Math.abs(vf);
    const han = 1.85 + k.R.han * 0.7;
    let yaw;
    if (k.drift) yaw = -k.driftDir * (1.35 + 0.95 * clamp(steer * k.driftDir + 0.4, 0, 1.4) * 0.75) * clamp(sp / 14, 0, 1);
    else yaw = -steer * han * clamp(sp / 7, 0, 1) * (1 - 0.32 * clamp(sp / vmax0, 0, 1.2)) * Math.sign(vf || 1);
    if (k.air && !k.drift) yaw *= 0.4;
    if (k.spin <= 0) k.h += yaw * dt;
    k.steerVis = lerp(k.steerVis, k.drift ? k.driftDir * 0.9 : steer, 1 - Math.exp(-dt * 10));
    // grip: sideways velocity bleeds away
    const grip = k.spin > 0 ? 1.2 : k.drift ? 3.0 : k.air ? 0.4 : 10;
    vl *= Math.exp(-dt * grip);
    // rebuild velocity in the (new) heading frame
    const f2 = { x: Math.sin(k.h), z: Math.cos(k.h) }, r2 = { x: -Math.cos(k.h), z: Math.sin(k.h) };
    if (k.spin > 0) { k.vx *= Math.exp(-dt * 1.4); k.vz *= Math.exp(-dt * 1.4) }
    else { k.vx = f2.x * vf + r2.x * vl; k.vz = f2.z * vf + r2.z * vl }
    if (k.drift) { k.vx += r2.x * -k.driftDir * sp * 0.12 * dt * 6; k.vz += r2.z * -k.driftDir * sp * 0.12 * dt * 6 }

    // move
    const ps = k.s, pd = k.d, ox = k.x, oz = k.z;
    k.x += k.vx * dt; k.z += k.vz * dt;
    let q = track.query(k.x, k.z, k.hint); k.hint = q.s;
    // walls
    const lim = track.WALL - 0.95;
    if (Math.abs(q.d) > lim) {
      const sg = Math.sign(q.d), a = q.a;
      k.x -= a.nx * (q.d - sg * lim); k.z -= a.nz * (q.d - sg * lim);
      const vn = k.vx * a.nx + k.vz * a.nz;
      if (vn * sg > 0) {
        // a drift that slams into the wall ends there (no turbo), so it can't keep pinning the kart to it
        if (k.drift && Math.abs(vn) > 1.5) { k.drift = 0; k.driftT = 0; k.wallT = 0.6 }
        // bounce off by the push into the wall only; scrape speed is lost in proportion to how hard you hit
        // (an old flat 10%-per-frame loss pinned karts that leaned on a curving wall: they crept along at walking pace)
        const hard = Math.abs(vn), bounce = hard > 3 ? 1.35 : 1.0;
        k.vx -= a.nx * vn * bounce; k.vz -= a.nz * vn * bounce;
        const keep = hard > 3 ? Math.max(0.72, 1 - hard * 0.02) : 0.998;
        k.vx *= keep; k.vz *= keep;
        if (Math.abs(vn) > 5) { hooks.onBump && hooks.onBump(k, Math.abs(vn)); fx.burst(k.x + a.nx * sg, k.y + 0.6, k.z + a.nz * sg, fx.COL.white, 8) }
        // turn the nose along the wall a bit
        const along = Math.atan2(a.tx, a.tz), back = Math.cos(k.h - along) < 0;
        if (!back) k.h += wrapAng(along - k.h) * 0.3;
      }
      q = track.query(k.x, k.z, k.hint);
    }
    // ramp sides are solid: driving into the side of a ramp bumps you off it instead of popping you up onto it
    if (!k.air && track.rampH(q.s, q.d) - track.rampH(ps, pd) > 0.45) {
      const a = q.a, vn = k.vx * a.nx + k.vz * a.nz;
      k.x = ox; k.z = oz; k.vx -= a.nx * vn * 1.3; k.vz -= a.nz * vn * 1.3;
      if (Math.abs(vn) > 4) hooks.onBump && hooks.onBump(k, Math.abs(vn));
      q = track.query(k.x, k.z, k.hint);
    }
    k.s = q.s; k.d = q.d;
    k.offroad = Math.abs(q.d) > track.W + track.CURB + 0.2;
    // vertical
    const gy = track.groundY(q.s, q.d);
    // (use where the kart WAS: running off the side of a ramp is a jump too, not a drop through it)
    const wasRamp = track.rampH(ps, pd) > 0.2;
    if (!k.air) {
      const climb = (gy - k.lastGround) / dt;
      k.y = gy; k.vy = Math.max(climb, -2);
      if (wasRamp && track.rampH(q.s, q.d) < 0.05 && sp > 8) { k.air = true; k.vy = Math.max(k.vy, 0) + 4.5; k.airT = 0; k.rampJump = true; hooks.sfx && hooks.sfx('jump', k) }
      else if (k.vy > 2.5 && gy < k.lastGround + 0.001) k.air = true;
    } else {
      // off a ramp the wings come out: the kart floats down instead of dropping
      // the moment they open, the wings give a lift; then gravity is gentler and the fall is capped
      if (k.rampJump && !k.wing && k.airT > 0.1 && k.spin <= 0) { k.wing = true; k.vy = Math.max(k.vy, 4.5); hooks.sfx && hooks.sfx('hop', k) }
      k.airT += dt; k.vy -= (k.wing ? 10 : k.rampJump ? 20 : G) * dt; if (k.wing) k.vy = Math.max(k.vy, -4); k.y += k.vy * dt;
      if (k.y <= gy) {
        const fall = -k.vy;
        k.y = gy; k.air = false; k.vy = 0;
        if (k.rampJump && k.airT > 0.35 && k.spin <= 0) { k.boost = Math.max(k.boost, 0.6); k.boostLvl = 1; hooks.sfx && hooks.sfx('trick', k) }
        k.rampJump = false; k.wing = false;
        if (fall > 5) hooks.onLand && hooks.onLand(k, fall);
      }
    }
    k.lastGround = gy;

    // laps
    const ds = k.s - ps;
    if (k.s > N * 0.4 && k.s < N * 0.6) k.half = true;
    if (ds < -N / 2) { // crossed the line forwards
      if (k.half) {
        k.lap++; k.half = false;
        if (k.lap >= 2) { const lt = R.t - k.lapStart; k.lapTimes.push(lt); if (!k.best || lt < k.best) k.best = lt }
        k.lapStart = R.t;
        if (k.lap > LAPS && !k.finished) { k.finished = true; k.time = R.t; R.finishedCount++; k.ai.skill = 0.3; hooks.onFinish && hooks.onFinish(k) }
        else if (k.lap > 1) hooks.onLap && hooks.onLap(k);
      }
    } else if (ds > N / 2) { k.lap--; k.half = true }
    k.prog = k.lap + k.s / N;

    // boost pads
    for (const b of track.boosts) {
      let u = k.s - b.s; if (u < -N / 2) u += N;
      if (u > 0 && u < b.len && Math.abs(k.d - b.off) < b.hw + 0.6 && !k.air) { if (k.boost < 0.9) { k.boost = 1.0; k.boostLvl = 2; hooks.sfx && hooks.sfx('pad', k) } }
    }
    // gems
    for (const g of track.gems) {
      if (g.t > 0) continue;
      if ((g.x - k.x) ** 2 + (g.z - k.z) ** 2 < 2.4 && Math.abs(g.y - k.y - 0.8) < 2) {
        g.t = 3.5; g.m.visible = false; fx.burst(g.x, g.y, g.z, fx.COL.teal, 16);
        if (!k.item && !k.roulette) { k.roulette = 1.1; k.rouletteItem = rollItem(clamp((k.place - 1) / Math.max(1, karts.length - 1), 0, 1)); hooks.sfx && hooks.sfx('gem', k); hooks.onGem && hooks.onGem(k) }
      }
    }
    if (k.roulette > 0) { k.roulette -= dt; if (k.roulette <= 0) { k.roulette = 0; k.item = k.rouletteItem; hooks.onItem && hooks.onItem(k) } }
    // item button (edge)
    if (inp.item && !k.itemPrev && racing && k.spin <= 0) useItem(k);
    k.itemPrev = inp.item;
    if (k.shield > 0) { k.shield -= dt; if (k.shield <= 0) k.model.shield.visible = false }
    if (k.needRescue) { k.needRescue = false; rescue(k) }
  }

  function ai(k, dt) {
    const inp = k.input, a = k.ai;
    const sp = Math.hypot(k.vx, k.vz);
    const look = 7 + sp * 0.55;
    const ta = track.at(k.s + look), tb = track.at(k.s + look + 14);
    const turn = (tb.tx - ta.tx) * ta.nx + (tb.tz - ta.tz) * ta.nz; // + means bending to the right
    let lane = a.lane + Math.sin(R.t * 0.3 + a.wob) * 1.5 + clamp(turn * 18, -1, 1) * 4.5;
    // go for gems when empty-handed
    if (!k.item && !k.roulette) {
      for (const g of track.gems) { let u = g.s - k.s; if (u < -N / 2) u += N; if (u > 4 && u < 40 && g.t <= 0) { lane = g.d; break } }
    }
    // dodge slicks ahead
    for (const sl of slicks) { const dx = sl.x - k.x, dz = sl.z - k.z; const fw = dx * Math.sin(k.h) + dz * Math.cos(k.h); if (fw > 3 && fw < 25 && Math.abs(dx * -Math.cos(k.h) + dz * Math.sin(k.h)) < 3) { lane += 4.5 * (k.d > 0 ? -1 : 1) } }
    lane = clamp(lane, -track.W + 1.4, track.W - 1.4);
    const tx = ta.x + ta.nx * lane, tz = ta.z + ta.nz * lane;
    const want = Math.atan2(tx - k.x, tz - k.z);
    const err = wrapAng(want - k.h);
    inp.steer = clamp(-err * 2.6, -1, 1);
    // speed for the bend ahead
    const maxC = curvAhead[Math.floor(k.s) % N];
    const vt = Math.min(60, Math.sqrt(32 / Math.max(maxC, 0.004)));
    inp.gas = sp < vt ? 1 : 0.3; inp.brake = sp > vt + 4 ? 0.6 : 0;
    inp.drift = 0;
    // rubber band: keep them near the humans
    if (hStat.n) {
      const best = hStat.best, worst = hStat.worst;
      const gapA = k.prog - best, gapB = k.prog - worst;
      a.skill = clamp((a.base ?? (a.base = a.skill)) + (gapA > 0.06 ? -0.35 : 0) + (gapB < -0.08 ? 0.6 : 0), 0, 1.2);
    }
    // items
    inp.item = 0;
    if (k.item) {
      a.itemT -= dt;
      if (a.itemT <= 0) {
        const ahead = karts.find(o => o.place === k.place - 1);
        const near = ahead && Math.abs(ahead.prog - k.prog) * N < 45;
        if (k.item === 'coconut' && !near && a.itemT > -4) { } else { inp.item = 1; a.itemT = 2 + Math.random() * 4 }
      }
    }
  }

  function step(dt) {
    R.t += dt;
    if (R.state === 'countdown' && R.t >= 0) { R.state = 'race'; for (const k of karts) { if (k.human && k.input.gas && k.gasEarly > 0.2 && k.gasEarly < 1.2) { k.boost = 1.1; k.boostLvl = 2; hooks.sfx && hooks.sfx('turbo2', k) } k.lapStart = 0 } }
    if (R.state === 'countdown') for (const k of karts) { if (k.human) k.gasEarly = k.input.gas ? k.gasEarly + dt : 0 }
    hStat.n = 0; hStat.best = -1e9; hStat.worst = 1e9;
    for (const k of karts) if (k.human) { hStat.n++; if (k.prog > hStat.best) hStat.best = k.prog; if (k.prog < hStat.worst) hStat.worst = k.prog }
    for (const k of karts) { if (!k.human || k.finished) ai(k, dt) }
    for (const k of karts) stepKart(k, dt);
    // kart vs kart
    for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j]; const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
      if (d2 > 4.4 || Math.abs(a.y - b.y) > 1.6) continue;
      const d = Math.sqrt(d2) || 0.01, nx = dx / d, nz = dz / d, push = (2.1 - d) / 2;
      a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
      const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (rv < 0) {
        const wa = a.boost > 0 || a.R.spd > 0.7 ? 0.35 : 0.5, wb = b.boost > 0 || b.R.spd > 0.7 ? 0.35 : 0.5;
        const imp = -rv * 1.2;
        a.vx -= nx * imp * (1 - wa); a.vz -= nz * imp * (1 - wa); b.vx += nx * imp * (1 - wb); b.vz += nz * imp * (1 - wb);
        if (imp > 3) hooks.onBump && (hooks.onBump(a, imp), hooks.onBump(b, imp));
      }
    }
    // slipstream: tuck in right behind another kart for a second and you get slung past it
    if (R.state === 'race') for (const k of karts) {
      if (k.air || k.finished || k.boost > 0 || k.drift) { k.slipT = Math.max(0, (k.slipT || 0) - dt * 2); k.slip = false; continue }
      const fx0 = Math.sin(k.h), fz0 = Math.cos(k.h), sp = k.vx * fx0 + k.vz * fz0;
      let behind = false;
      if (sp > 14) for (const o of karts) {
        if (o === k) continue;
        const dx = o.x - k.x, dz = o.z - k.z, fw = dx * fx0 + dz * fz0, lat = Math.abs(dx * fz0 - dz * fx0);
        if (fw > 2.5 && fw < 16 && lat < 2.2) { behind = true; break }
      }
      k.slip = behind;
      k.slipT = behind ? (k.slipT || 0) + dt : Math.max(0, (k.slipT || 0) - dt * 1.5);
      // a few faint wind wisps off the kart's sides
      if (behind && Math.random() < 0.25) { const sd = Math.random() < 0.5 ? -1 : 1; fx.dust(k.x + fz0 * sd * 1.1 + fx0 * 1.5, k.y + 0.7, k.z - fx0 * sd * 1.1 + fz0 * 1.5, k.vx, k.vz, fx.COL.white, 0.12) }
      if (k.slipT > 1.1) { k.slipT = 0; k.boost = Math.max(k.boost, 0.75); k.boostLvl = 1; hooks.sfx && hooks.sfx('turbo1', k); hooks.onSlip && hooks.onSlip(k) }
    }
    // projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i]; p.t -= dt; p.safe -= dt;
      p.s = (p.s + p.v * dt) % N;
      if (p.type === 'cracker' && p.target && !p.target.finished) p.d = lerp(p.d, p.target.d, 1 - Math.exp(-dt * 3));
      const a = track.at(p.s);
      const gy = track.groundY(p.s, p.d);
      const x = a.x + a.nx * p.d, z = a.z + a.nz * p.d;
      p.m.position.set(x, gy + (p.type === 'coconut' ? 0.45 + Math.abs(Math.sin(p.t * 9)) * 0.6 : 1.0), z);
      p.m.rotation.set(p.type === 'coconut' ? p.t * 12 : 0, Math.atan2(a.tx, a.tz), 0);
      if (p.type === 'cracker') { fx.flame(x - a.tx, gy + 1, z - a.tz, -a.tx * 4, -a.tz * 4, fx.COL.gold); if (Math.random() < 0.6) fx.sparkle(x, gy + 1, z, fx.COL.pink, 1) }
      let done = p.t <= 0;
      for (const k of karts) {
        if (done) break;
        if (k === p.owner && p.safe > 0) continue;
        if ((k.x - x) ** 2 + (k.z - z) ** 2 < (p.type === 'cracker' ? 4.5 : 3.2) && Math.abs(k.y - gy) < 2.5) { hit(k, p.type === 'cracker', p.owner); done = true }
      }
      if (done) { scene.remove(p.m); fx.burst(x, gy + 1, z, p.type === 'cracker' ? fx.COL.pink : fx.COL.gold, 26); projectiles.splice(i, 1); hooks.sfx && hooks.sfx('pop', null) }
    }
    for (let i = slicks.length - 1; i >= 0; i--) {
      const s = slicks[i]; s.t -= dt; s.safe -= dt;
      let gone = s.t <= 0;
      for (const k of karts) {
        if (gone) break; if (k === s.owner && s.safe > 0) continue;
        if (!k.air && (k.x - s.x) ** 2 + (k.z - s.z) ** 2 < 3.2) { hit(k, false, s.owner); gone = true }
      }
      if (gone) { scene.remove(s.m); slicks.splice(i, 1) }
    }
    // places
    const order = R.order || (R.order = karts.slice()); order.sort((a, b) => (a.finished && b.finished) ? a.time - b.time : a.finished ? -1 : b.finished ? 1 : b.prog - a.prog);
    order.forEach((k, i) => { k.place = i + 1 });
    if (R.state === 'race' && karts.some(k => k.human) && karts.filter(k => k.human).every(k => k.finished)) { R.state = 'done'; R.doneT = R.t }
  }

  function sync(dt, t) {
    for (const k of karts) {
      const m = k.model;
      m.root.position.set(k.x, k.y, k.z); m.root.rotation.y = k.h;
      const sp = Math.hypot(k.vx, k.vz);
      // body lean and pitch
      const lean = k.drift ? -k.driftDir * 0.09 : -k.steerVis * 0.05 * Math.min(1, sp / 15);
      m.body.rotation.z = lerp(m.body.rotation.z, lean, 1 - Math.exp(-dt * 8));
      const a = track.at(k.s), b = track.at(k.s + 2), pitch = k.air ? -k.vy * 0.015 : -Math.atan2(b.y - a.y + track.rampH(k.s + 1.2, k.d) - track.rampH(k.s - 1.2, k.d), 2.4) * Math.cos(k.h - Math.atan2(a.tx, a.tz));
      m.body.rotation.x = lerp(m.body.rotation.x, pitch, 1 - Math.exp(-dt * 10));
      m.body.position.y = Math.sin(t * 30 + k.i) * 0.006 * Math.min(1, sp / 10);
      m.root.rotation.z = 0;
      m.animate(sp * (k.air ? 1.2 : 1), k.steerVis, dt, t, k.boost > 0 ? (k.boostLvl >= 2 ? 2 : 1) : 0);
      m.wings(k.wing && k.air ? 1 : 0, dt, t);
      m.blob.position.set(k.x, track.groundY(k.s, k.d) + 0.06, k.z); m.blob.rotation.y = k.h; m.blob.material.opacity = k.air ? 0.4 : 1;
      // particles
      const f = { x: Math.sin(k.h), z: Math.cos(k.h) }, r = { x: -Math.cos(k.h), z: Math.sin(k.h) };
      if (k.drift && !k.air) {
        const c = k.driftT > 2.0 ? fx.COL.pink : k.driftT > 0.95 ? fx.COL.teal : null;
        for (const sx of [-0.8, 0.8]) {
          const x = k.x - f.x * 0.95 + r.x * sx, z = k.z - f.z * 0.95 + r.z * sx;
          if (c) fx.sparkle(x, k.y + 0.15, z, c, 1);
          if (Math.random() < 0.5) fx.dust(x, k.y, z, k.vx, k.vz, fx.COL.smoke, 0.8);
        }
      }
      // tyre marks while drifting, braking hard or sliding sideways
      const slide = Math.abs(k.vx * r.x + k.vz * r.z);
      const marking = !k.air && !k.offroad && (k.drift || k.spin > 0 || slide > 3.5 || (k.input.brake && sp > 12));
      for (const [j, sx] of [[0, -0.8], [1, 0.8]]) fx.skid.mark(k.i * 2 + j, k.x - f.x * 0.95 + r.x * sx, k.y, k.z - f.z * 0.95 + r.z * sx, marking);
      if (k.offroad && sp > 6 && !k.air && Math.random() < 0.6) fx.dust(k.x - f.x, k.y, k.z - f.z, k.vx, k.vz, track.theme.night ? fx.COL.smoke : fx.COL.dust, 1.2);
      if (k.boost > 0) for (const sx of [-0.22, 0.22]) fx.flame(k.x - f.x * 1.75 + r.x * sx, k.y + 0.55, k.z - f.z * 1.75 + r.z * sx, -f.x * 6 + k.vx * 0.8, -f.z * 6 + k.vz * 0.8, k.boostLvl >= 2 ? fx.COL.pink : fx.COL.teal, 0.6);
    }
  }

  R.step = step; R.sync = sync; R.hit = hit; R.useItem = useItem;
  R.dispose = () => { fx.skid.clear(); for (const k of karts) { scene.remove(k.model.root); scene.remove(k.model.blob) } for (const p of projectiles) scene.remove(p.m); for (const s of slicks) scene.remove(s.m) };
  return R;
}
