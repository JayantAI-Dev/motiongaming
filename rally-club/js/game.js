// The match: players, ball, rules (serve boxes, faults, lets, outs, double bounce), tennis scoring,
// computer players, and the swing timing that turns your phone swing into a shot.
import * as THREE from 'three';
import { C, R, DT, step, bounce, netHit, predict, solveShot, inCourt, inBox } from './physics.js?v=5';
import { createPlayer, KITS } from './player.js?v=5';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.75;
const PTS = ['0', '15', '30', '40'];
export const DIFF = [
  { name: 'Easy', scale: 0.7, cpuSpeed: 5.4, q: [0.35, 0.92], pace: 21 },
  { name: 'Club', scale: 0.8, cpuSpeed: 6.2, q: [0.5, 0.98], pace: 24 },
  { name: 'Pro', scale: 0.9, cpuSpeed: 7.2, q: [0.66, 1], pace: 28 },
];
const WIN = 0.3; // swing window either side of the perfect moment (game seconds)

// measure where the racket head is at contact for each stroke and contact height, in the player's own frame
const HS = [0.5, 0.8, 1.1, 1.4, 1.7];
let OFFS = null;
function measure() {
  if (OFFS) return OFFS;
  const p = createPlayer({ q: 0 }), o = {}, v = new THREE.Vector3();
  for (const type of ['fh', 'bh', 'sv']) {
    o[type] = HS.map(h => {
      for (let i = 0; i < 4; i++) p.update({ vx: 0, vz: 0, dt: 1, ready: true, stroke: { type, u: 0, h } });
      p.racket.updateMatrixWorld(true); p.racket.localToWorld(v.set(0, 0.45, 0)); return v.clone();
    });
  }
  OFFS = o; return o;
}
function offAt(type, h) {
  const a = OFFS[type]; if (type === 'sv') return a[2];
  const f = clamp((h - HS[0]) / 0.3, 0, HS.length - 1.001), i = Math.floor(f);
  return new THREE.Vector3().lerpVectors(a[i], a[i + 1], f - i);
}

export function createGame(scene, opts) {
  const doubles = opts.mode === 'doubles', D = DIFF[opts.diff ?? 1], demo = !!opts.demo;
  const target = opts.games || 3, emit = opts.on || (() => { }), audio = opts.audio;
  const offs = measure();
  const W = doubles ? C.WD : C.WS;

  // ---------- players. team 0 = near half (z > 0), team 1 = far half. idx 0 covers the deuce half
  const players = [];
  const team = (t, ctrls) => ctrls.forEach((c, i) => {
    const kit = c.kit != null ? KITS[c.kit] : KITS[(t * 2 + i + 1) % KITS.length];
    const av = createPlayer({ kit, female: c.female ?? Math.random() < 0.4, cap: c.cap ?? Math.random() < 0.5, q: opts.q });
    scene.add(av.root);
    const side = t === 0 ? 1 : -1;
    av.root.rotation.y = t === 0 ? 0 : Math.PI;
    players.push({ t, i, side, ctrl: c, av, name: c.name || 'CPU', pos: new THREE.Vector3(0, 0, side * 12), vel: new THREE.Vector3(), goal: new THREE.Vector3(0, 0, side * 12), plan: null, stroke: null, pend: null, q: null, qT: -9, cd: 0 });
  });
  team(0, opts.teams[0]); team(1, opts.teams[1]);
  const human = p => p.ctrl.kind === 'human';
  const speedOf = p => human(p) ? 8.2 : D.cpuSpeed;

  // ---------- ball
  const ballTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#d4e34a'; g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,220' : '120,140,20'},0.15)`; g.fillRect(Math.random() * 256, Math.random() * 128, 1.5, 1.5) }
    g.strokeStyle = 'rgba(250,250,240,0.95)'; g.lineWidth = 5; g.beginPath();
    for (let x = 0; x <= 256; x += 2) { const y = 64 + Math.sin(x / 256 * Math.PI * 4) * 34; x ? g.lineTo(x, y) : g.moveTo(x, y) } g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const VR = 0.052; // drawn a little larger than life so it reads on a TV from the sofa
  const ballM = new THREE.Mesh(new THREE.SphereGeometry(VR, 20, 14), new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.85, emissive: '#3a4010', emissiveIntensity: 0.25 }));
  ballM.castShadow = true; scene.add(ballM);
  const trail = []; for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(VR * (0.85 - i * 0.09), 10, 8), new THREE.MeshBasicMaterial({ color: '#e7f27a', transparent: true, opacity: 0.22 - i * 0.03, depthWrite: false })); scene.add(m); trail.push(m) }
  const hist = [];
  const shadowC = document.createElement('canvas'); shadowC.width = shadowC.height = 32; { const g = shadowC.getContext('2d'); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32) }
  const bShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowC), transparent: true, depthWrite: false }));
  bShadow.rotation.x = -Math.PI / 2; bShadow.position.y = 0.01; scene.add(bShadow);
  // a soft ring where the ball lands, so you can read the bounce
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.16, 32), new THREE.MeshBasicMaterial({ color: '#bff3ea', transparent: true, opacity: 0, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; scene.add(ring);
  let ringA = 0;

  const ball = { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 };
  let held = null; // player holding the ball before the toss

  // ---------- match state
  const S = { pts: [0, 0], games: [0, 0], order: [], srv: 0, fault: 0, over: false };
  if (doubles) S.order = [players[0], players[2], players[1], players[3]]; else S.order = [players[0], players[1]];
  if (opts.firstServe === 1) S.order.push(S.order.shift());
  let phase = 'pre', pt = 0, t = 0, lastTeam = 0, bounces = 0, served = false, netTouched = false, rallyN = 0, liveT = 0;
  let server = null, receiver = null, deuce = true, toss = null;

  const scoreText = () => {
    const [a, b] = S.pts;
    if (a >= 3 && b >= 3) return a === b ? 'Deuce' : (a > b ? 'Advantage ' + teamName(0) : 'Advantage ' + teamName(1));
    return PTS[Math.min(a, 3)] + '–' + PTS[Math.min(b, 3)];
  };
  const teamName = k => opts.names ? opts.names[k] : (k === 0 ? 'Near' : 'Far');
  const scoreState = () => ({ pts: S.pts.map((p, k) => { const o = S.pts[1 - k]; if (p >= 3 && o >= 3) return p > o ? 'AD' : '40'; return PTS[Math.min(p, 3)] }), games: S.games.slice(), server: server ? server.t : 0, text: scoreText(), names: [teamName(0), teamName(1)] });

  function setupPoint() {
    server = S.order[S.srv % S.order.length];
    const n = S.pts[0] + S.pts[1]; deuce = n % 2 === 0;
    const s = server.side, r = -s;
    const opp = players.filter(p => p.t !== server.t), mates = players.filter(p => p.t === server.t && p !== server);
    receiver = doubles ? opp.find(p => p.i === (deuce ? 0 : 1)) : opp[0];
    const xs = deuce ? s : -s, xr = deuce ? r : -r;
    server.goal.set(xs * (doubles ? 2.2 : 0.75), 0, s * (C.L + 0.35));
    receiver.goal.set(xr * (doubles ? 3.0 : 2.9), 0, r * (C.L + 0.5));
    for (const m of mates) m.goal.set(-xs * 2.9, 0, s * (C.L + 0.3));
    for (const p of opp) if (p !== receiver) p.goal.set(-xr * 2.9, 0, r * (C.L + 0.3));
    for (const p of players) { p.plan = null; p.stroke = null; p.pend = null }
    held = server; phase = 'pre'; pt = 0; served = false; netTouched = false; bounces = 0; rallyN = 0;
    emit('serve', { pl: server, fault: S.fault, score: scoreState() });
  }

  // ---------- planning: where should a player meet the ball?
  function planFor(teamIdx) {
    const preds = predict(ball, 3.4, 2);
    const land = preds.find(p => p.land);
    for (const p of players) p.plan = null;
    if (!land) return;
    const side = teamIdx === 0 ? 1 : -1;
    if (Math.sign(land.z) !== side) return;              // won't land on our side
    if (!served && !inCourt(land.x, land.z, side, doubles)) return;   // going out: let it go
    if (served && !inBox(land.x, land.z, side, deuce)) return;
    let best = null;
    const cands = players.filter(p => p.t === teamIdx && (!served || p === receiver));
    for (const p of cands) {
      const sp = speedOf(p);
      let pick = null, late = null;
      for (const c of preds) {
        if (c.b !== 1 || c.land || c.net) continue;
        if (c.y < 0.45 || c.y > 1.55 || Math.abs(c.z) < 2) continue;
        const type = (c.x - p.pos.x) * side >= -0.25 ? 'fh' : 'bh';
        const o = offAt(type, c.y);
        const sx = c.x - o.x * side, sz = c.z - o.z * side;
        const reach = Math.hypot(sx - p.pos.x, sz - p.pos.z) / sp + 0.12;
        const cand = { t: t + c.t, x: c.x, y: c.y, z: c.z, type, sx, sz, slack: c.t - reach };
        cand.good = Math.abs(c.z) < C.L + 2.2 && c.y > 0.75 && c.y < 1.35;
        if (cand.slack >= 0) {
          if (!pick) { pick = cand; if (cand.good) break }
          else if (cand.good) { pick = cand; break }
        } else if (!late || cand.slack > late.slack) late = cand;
      }
      const c = pick || late; if (!c) continue;
      let score = c.slack >= 0 ? c.t : 100 - c.slack;
      // in doubles each player looks after their own half first
      if (doubles && Math.sign(c.x * side) !== (p.i === 0 ? 1 : -1) && Math.abs(c.x) > 0.6) score += 0.5;
      if (!best || score < best.score) best = { p, c, score };
    }
    if (!best) return;
    best.p.plan = best.c;
    best.p.goal.set(best.c.sx, 0, best.c.sz);
    if (!human(best.p) || !best.p.ctrl.phone) best.p.stroke = { type: best.c.type, tc: best.c.t, h: best.c.y, hold: human(best.p) };
  }

  // ---------- strike the ball
  function strike(p, { q = 1, e = 0, s = 0.6 }) {
    const side = p.side, type = p.plan ? p.plan.type : 'fh';
    const lob = human(p) && s < 0.1;
    let tx, tz, vh, spin, clear;
    if (human(p)) {
      const aim = (type === 'bh' ? 1 : -1) * clamp(-e / 0.15, -1, 1) * 0.85 + gauss() * 0.15;
      tx = clamp(aim, -1, 1) * side * (W - 1.0);
      tz = -side * (lob ? 10.4 : lerp(8.8, 10.6, Math.random()));
      vh = lob ? 13 : lerp(21, 33, s); spin = lob ? 30 : 70 + s * 150; clear = lob ? 3.2 : 0.35;
    } else {
      const opps = players.filter(o => o.t !== p.t);
      const opts2 = [-1, -0.45, 0.45, 1].map(k => k * (W - 1.1));
      let bx = 0, bd = -1; for (const x of opts2) { const d = Math.min(...opps.map(o => Math.abs(o.pos.x - x))) + Math.random() * 2.2; if (d > bd) { bd = d; bx = x } }
      tx = bx; tz = -side * rnd(8.4, 10.6);
      vh = D.pace + rnd(0, 5); spin = 90 + rnd(0, 90); clear = 0.4;
      if (Math.random() < 0.07) { vh = 13; clear = 3; spin = 30 } // the odd lob
      q = rnd(D.q[0], D.q[1]);
      if (demo) q = Math.max(q, 0.8);
    }
    const err = Math.pow(1 - q, 1.3);
    tx += gauss() * err * 2.0;
    tz += -side * gauss() * err * 2.2;
    if (human(p) && s > 0.92) tz += -side * Math.random() * 1.6;          // overhit can go long
    if (q < 0.18 && Math.random() < 0.5) { tz = -side * 1.2; clear = -5 }   // framed it into the net
    const v = solveShot(ball, tx, tz, vh, spin, clear);
    ball.vx = v.vx; ball.vy = v.vy; ball.vz = v.vz; ball.spin = spin;
    lastTeam = p.t; bounces = 0; served = false; netTouched = false; rallyN++;
    p.plan = null; p.pend = null;
    if (p.stroke) p.stroke.tc = t; else p.stroke = { type, tc: t, h: ball.y };
    p.stroke.hold = false;
    audio && audio.hit(q, ball.x / 8, p.t === 1);
    emit('hit', { pl: p, q, human: human(p) });
    planFor(1 - p.t);
  }

  function serveStrike(p, { q = 1, e = 0, s = 0.6 }) {
    const side = p.side, r = -side;
    const xs = deuce ? r : -r;
    let u, vh;
    if (human(p)) { u = clamp(0.55 + e / 0.3 * 0.6 + gauss() * 0.1, 0.05, 0.95); vh = lerp(20, 31, s) * (S.fault ? 0.88 : 1) }
    else { u = Math.random() < 0.5 ? rnd(0.1, 0.3) : rnd(0.7, 0.95); vh = (D.pace + 6 + rnd(0, 5)) * (S.fault ? 0.85 : 1); q = rnd(D.q[0] + 0.15, 1); if (demo) q = 1 }
    let tx = xs * lerp(0.35, C.WS - 0.35, u), tz = r * rnd(4.6, 5.8);
    const err = Math.pow(1 - q, 1.4) * (S.fault ? 0.6 : 1);
    tx += gauss() * err * 1.6; tz += r * gauss() * err * 2.0;
    let clear = 0.12;
    if (q < 0.2 && Math.random() < 0.5) { tz = r * 1.0; clear = -5 }
    const v = solveShot(ball, tx, tz, vh, 40, clear);
    ball.vx = v.vx; ball.vy = v.vy; ball.vz = v.vz; ball.spin = 40;
    lastTeam = p.t; bounces = 0; served = true; netTouched = false; rallyN = 0;
    p.stroke = { type: 'sv', tc: t, h: ball.y };
    audio && audio.hit(q, ball.x / 8, p.t === 1);
    emit('hit', { pl: p, q, human: human(p), serve: true });
    phase = 'live'; liveT = 0;
    planFor(1 - p.t);
  }

  function startToss() {
    const p = server, o = offAt('sv', 0);
    ball.x = p.pos.x + o.x * p.side; ball.z = p.pos.z + o.z * p.side; ball.y = 1.45;
    const apex = o.y + 0.35;
    ball.vx = ball.vz = 0; ball.vy = Math.sqrt(2 * 9.81 * (apex - 1.45)); ball.spin = 0;
    // time when the ball falls back through the contact height
    const b = Object.assign({}, ball); let tt = 0; while (tt < 3) { step(b, DT); tt += DT; if (b.vy < 0 && b.y <= o.y) break }
    toss = { t0: t, ti: t + tt };
    held = null; phase = 'toss';
    p.stroke = human(p) && p.ctrl.phone ? null : { type: 'sv', tc: toss.ti, h: o.y, hold: human(p) };
  }

  function endPoint(winner, call) {
    if (phase === 'dead') return;
    phase = 'dead'; pt = 0;
    for (const p of players) { p.plan = null; p.pend = null }
    if (demo) { emit('call', { text: call }); return }
    S.fault = 0;
    S.pts[winner]++;
    const [a, b] = S.pts;
    let gameWon = -1;
    if (S.pts[winner] >= 4 && S.pts[winner] - S.pts[1 - winner] >= 2) gameWon = winner;
    const youWon = winner === 0;
    audio && audio.point(youWon);
    emit('point', { winner, call, score: scoreState() });
    if (gameWon >= 0) {
      S.games[gameWon]++; S.pts = [0, 0]; S.srv++;
      const g = S.games;
      const matchWon = (g[gameWon] >= target && g[gameWon] - g[1 - gameWon] >= 2) || g[gameWon] > target;
      audio && audio.game(gameWon === 0);
      emit('game', { winner: gameWon, score: scoreState(), match: matchWon });
      if (matchWon) { S.over = true; emit('match', { winner: gameWon, score: scoreState() }) }
    }
  }

  function onBounce() {
    bounces++;
    const bs = Math.sign(ball.z) || 1, hs = lastTeam === 0 ? 1 : -1;
    const near = Math.abs(ball.z) > 0;
    audio && audio.bounce(ball.x / 8, ball.z < 0);
    ring.position.set(ball.x, 0.012, ball.z); ringA = 1;
    if (phase !== 'live') return;
    const other = 1 - lastTeam;
    if (bounces === 1) {
      if (served) {
        const ok = bs === -hs && inBox(ball.x, ball.z, bs, deuce);
        if (!ok) {
          if (demo) return endPoint(other, '');
          S.fault++;
          if (S.fault >= 2) { emit('call', { text: 'Double fault' }); endPoint(other, 'Double fault') }
          else { phase = 'dead'; pt = 0; emit('call', { text: 'Fault', fault: true }); faultPending = true }
          return;
        }
        if (netTouched) { phase = 'dead'; pt = 0; emit('call', { text: 'Let' }); letPending = true; return }
      } else {
        if (bs === hs) return endPoint(other, 'Net');
        if (!inCourt(ball.x, ball.z, bs, doubles)) return endPoint(other, 'Out');
      }
    } else if (bounces >= 2) {
      if (bs === hs) return endPoint(other, 'Net');
      endPoint(lastTeam, served ? 'Ace' : (rallyN > 6 ? 'Winner' : 'Point'));
    }
  }
  let faultPending = false, letPending = false;

  // ---------- your swing (slot = which human), s = strength 0..1, lag = seconds it took to arrive
  function swing(slot, s = 0.6, lag = 0) {
    const p = players.find(x => human(x) && x.ctrl.slot === slot); if (!p || p.cd > 0) return;
    p.cd = 0.3;
    const ts = t - lag * D.scale;
    if (phase === 'serve' && held === p) { startToss(); return }
    if (phase === 'toss' && server === p) {
      const e = ts - toss.ti;
      if (Math.abs(e) <= WIN + 0.05) {
        const q = 1 - Math.pow(clamp(Math.abs(e) / (WIN + 0.05), 0, 1), 1.2);
        emit('timing', { pl: p, e, q });
        if (e < 0) p.pend = { at: toss.ti, q, e, s, serve: true }; else serveStrike(p, { q, e, s });
      } else if (!p.ctrl.phone) p.stroke = { type: 'sv', tc: ts + 0.1, h: 2.6 };
      return;
    }
    if (phase !== 'live') return;
    const pl = p.plan;
    if (pl) {
      const e = ts - pl.t;
      const far = p.body && performance.now() - p.body.t < 700 && Math.hypot(p.pos.x - pl.sx, p.pos.z - pl.sz) > 1.7;
      if (far && Math.abs(e) <= WIN) { emit('timing', { pl: p, e, q: 0, far: true }); return }
      if (Math.abs(e) <= WIN) {
        const q = 1 - Math.pow(clamp((Math.abs(e) - 0.04) / (WIN - 0.04), 0, 1), 1.2);
        emit('timing', { pl: p, e, q });
        if (e < 0) { p.pend = { at: pl.t, q, e, s }; if (!p.ctrl.phone) p.stroke = { type: pl.type, tc: pl.t, h: pl.y } }
        else strike(p, { q, e, s });
        return;
      }
      if (e < -WIN) emit('timing', { pl: p, e, q: 0, early: true });
    }
    if (!p.ctrl.phone) p.stroke = { type: pl ? pl.type : 'fh', tc: ts + 0.12, h: 1.0 };
  }
  function setBody(slot, b) { const p = players.find(x => human(x) && x.ctrl.slot === slot); if (!p) return; p.body = p.body || {}; p.body.x = b.x; p.body.z = b.z; p.body.t = performance.now() }
  function setRacket(slot, q) { const p = players.find(x => human(x) && x.ctrl.slot === slot); if (!p) return; p.q = p.q || new THREE.Quaternion(); p.q.copy(q); p.qT = performance.now() }

  // ---------- frame
  const _q = new THREE.Quaternion();
  function update(rdt) {
    const dt = Math.min(rdt, 0.05) * D.scale;
    t += dt; pt += dt;
    for (const p of players) p.cd = Math.max(0, p.cd - dt);

    if (phase === 'pre') {
      if (pt > 0.25) {
        const far = players.some(p => p.pos.distanceTo(p.goal) > 0.3);
        if (!far || pt > 2.6) { for (const p of players) p.pos.copy(p.goal); phase = 'serve'; pt = 0 }
      }
    } else if (phase === 'serve') {
      if (!human(server) && pt > (demo ? 0.6 : 0.9)) startToss();
      else if (human(server) && pt > 1.4) startToss();
    } else if (phase === 'toss') {
      const p = server;
      if (p.pend && t >= p.pend.at) { const k = p.pend; p.pend = null; serveStrike(p, k) }
      else if (!human(p) && t >= toss.ti) serveStrike(p, {});
      else if (ball.y < 0.9) { phase = 'serve'; pt = 0.5; held = p; emit('call', { text: 'Toss again', soft: true }) }
    } else if (phase === 'live') {
      liveT += dt;
      for (const p of players) {
        if (!p.plan) continue;
        if (p.pend && t >= p.pend.at) { const k = p.pend; strike(p, k); break }
        if (!human(p) && t >= p.plan.t) {
          const close = Math.hypot(p.pos.x - p.plan.sx, p.pos.z - p.plan.sz) < 0.6;
          if (close && Math.random() > (demo ? 0 : 0.03)) { strike(p, {}); break }
          p.plan = null;
        }
        if (human(p) && t > p.plan.t + WIN) { p.plan = null; p.stroke = null }
      }
      if (liveT > 9) endPoint(1 - lastTeam, 'Point');
    } else if (phase === 'dead') {
      if (pt > (demo ? 0.9 : 1.8)) {
        if (S.over) { phase = 'over' }
        else if (faultPending || letPending) { faultPending = letPending = false; setupPoint() }
        else setupPoint();
      }
    }

    // ball physics
    if (held) {
      const p = held;
      ball.x = p.pos.x + 0.28 * p.side * -1; ball.y = 1.0; ball.z = p.pos.z - 0.25 * p.side;
      ball.vx = ball.vy = ball.vz = 0;
    } else {
      let n = Math.round(dt / DT); if (n < 1) n = 1;
      for (let i = 0; i < n; i++) {
        const pz = ball.z; step(ball, DT);
        if (netHit(ball, pz)) { netTouched = true; audio && audio.net(); if (phase === 'live' && !served) emit('call', { text: 'Net', soft: true }) }
        if (bounce(ball)) onBounce();
        if (Math.abs(ball.x) > 10.1) { ball.x = Math.sign(ball.x) * 10.1; ball.vx *= -0.3 }
        if (Math.abs(ball.z) > 19.3) { ball.z = Math.sign(ball.z) * 19.3; ball.vz *= -0.3; if (phase === 'live' && bounces === 0) { endPoint(1 - lastTeam, 'Out') } }
      }
    }

    // players move
    for (const p of players) {
      const bodyLive = human(p) && p.body && performance.now() - p.body.t < 700;
      if (bodyLive && phase === 'live') {
        // camera play: the player stands where you stand. Step sideways to move across, forward/back to move up/back
        const home = doubles ? (p.i === 0 ? p.side : -p.side) * 2.6 : 0, range = doubles ? 3.4 : W + 0.4;
        let gx = home + p.side * p.body.x * range, gz = p.side * (C.L + 0.6);
        // forward/back is automatic: you move up or back to meet the ball. Sideways is yours, with a little help near the ball
        if (p.plan) {
          gz = p.plan.sz;
          const d = Math.abs(gx - p.plan.sx), k = p.plan.t - t < 1.2 ? 0.85 * clamp(1 - (d - 0.9) / 1.8, 0, 1) : 0;
          gx = lerp(gx, p.plan.sx, k);
        }
        p.goal.set(clamp(gx, -W - 1.4, W + 1.4), 0, p.side * clamp(gz * p.side, 2.5, 17));
      } else if (phase === 'live' && !p.plan) {
        // drift back to a ready spot, shading towards the ball
        const home = doubles ? (p.i === 0 ? p.side : -p.side) * 2.6 : 0;
        const gx = clamp(home + ball.x * (doubles ? 0.2 : 0.35), -W, W);
        p.goal.set(gx, 0, p.side * (C.L + 0.6));
      }
      p.goal.z = clamp(p.goal.z, -18.6, 18.6); p.goal.x = clamp(p.goal.x, -9.4, 9.4);
      const dx = p.goal.x - p.pos.x, dz = p.goal.z - p.pos.z, d = Math.hypot(dx, dz);
      const sp = (phase === 'pre' ? 4.5 : speedOf(p)) * (p.plan || bodyLive ? (bodyLive ? 1.45 : 1) : 0.55);
      const want = d > (bodyLive ? 0.08 : 0.02) ? Math.min(sp, d * (bodyLive ? 9 : 6)) : 0;
      const vx = d > 0.02 ? dx / d * want : 0, vz = d > 0.02 ? dz / d * want : 0;
      const acc = bodyLive ? 16 : 10;
      p.vel.x += (vx - p.vel.x) * (1 - Math.exp(-dt * acc)); p.vel.z += (vz - p.vel.z) * (1 - Math.exp(-dt * acc));
      p.pos.addScaledVector(p.vel, dt);
      p.av.root.position.copy(p.pos);
      // avatar pose
      let stroke = null, rq = null;
      const phoneLive = human(p) && p.q && performance.now() - p.qT < 600;
      if (phoneLive) {
        rq = _q.copy(p.q);
      } else if (p.stroke) {
        let u = t - p.stroke.tc;
        if (p.stroke.hold) u = Math.min(u, p.stroke.type === 'sv' ? -0.42 : -0.22);
        if (u > 0.9) p.stroke = null; else stroke = { type: p.stroke.type, u, h: p.stroke.h };
      }
      const tossing = phase === 'toss' && p === server && t - toss.t0 < 0.4;
      p.av.update({ vx: p.vel.x * p.side, vz: p.vel.z * p.side, dt: rdt, racketQ: rq, stroke, ready: phase === 'live' || (phase === 'serve' && p !== server), serveToss: tossing || (phase === 'serve' && p === server && pt > 0.7) });
    }

    // ball visuals
    ballM.position.set(ball.x, Math.max(VR, ball.y), ball.z);
    ballM.rotation.x += ball.spin * 0.02 * dt;
    bShadow.position.set(ball.x, 0.011, ball.z); bShadow.material.opacity = clamp(1 - ball.y / 6, 0.15, 1);
    hist.unshift([ball.x, ball.y, ball.z]); if (hist.length > 16) hist.pop();
    const fast = Math.hypot(ball.vx, ball.vz) > 6 && !held;
    trail.forEach((m, i) => { const h = hist[(i + 1) * 2]; m.visible = fast && !!h; if (h) m.position.set(h[0], Math.max(VR, h[1]), h[2]) });
    ringA = Math.max(0, ringA - rdt * 1.4); ring.material.opacity = ringA * 0.7; ring.scale.setScalar(1 + (1 - ringA) * 1.5);
  }

  setupPoint();
  return {
    update, swing, setRacket, setBody, players,
    get ball() { return ball }, get t() { return t }, get toss() { return toss }, get phase() { return phase }, get server() { return server }, get over() { return S.over },
    score: scoreState,
    destroy() { for (const p of players) scene.remove(p.av.root); scene.remove(ballM, bShadow, ring); trail.forEach(m => scene.remove(m)) },
  };
}
