// The fight itself: kites on strings, wind, pechs (tangled strings) and cuts, cut kites drifting
// down to be caught, the rival flyers' brains, and the camera on Mihir's terrace.
import * as THREE from 'three';
import { makeKite, animKite, makeString, setLineRes } from './kite.js?v=1';
import { softDot, clamp, lerp, SKIES } from './scene.js?v=1';
import { RIVALS } from './levels.js?v=1';

const V3 = THREE.Vector3;
const EYE = new V3(0, 1.75, 3.2);
// rival terraces around the sky (y is set from the actual roofs)
const RIVAL_SPOTS = [[-52, -40], [46, -52], [-24, -96], [30, -112], [-82, -120], [84, -88], [0, -140], [-60, -160]];
const PLAYER_COLS = ['#ff4d6d', '#3ec5ff', '#ffd23f', '#7cf29a'];
const STRING_COLS = { me: '#ff7aa8', ally: '#ffe066' };

// projected direction from the eye, for "do these strings cross as you see them" tests
function proj(p, out) { const dz = Math.max(4, EYE.z - p.z); out.x = (p.x - EYE.x) / dz; out.y = (p.y - EYE.y) / dz; return out }
function segX(a, b, c, d) {
  const r1x = b.x - a.x, r1y = b.y - a.y, r2x = d.x - c.x, r2y = d.y - c.y, den = r1x * r2y - r1y * r2x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * r2y - (c.y - a.y) * r2x) / den, u = ((c.x - a.x) * r1y - (c.y - a.y) * r1x) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}

export function createGame(eng, city, roofTop) {
  const { scene, camera } = eng;
  let S = SKIES.dawn, sunDir = new V3(0, 1, 0), night = 0, backK = 1;
  const kites = [], loose = [], pechs = [];
  const lineMats = [];
  eng.onResize((w, h) => setLineRes(lineMats, w, h));
  let mode = null, lvl = null, onEvent = () => {}, bonus = {};
  const G = { windBase: 0, gust: 0, t: 0, clock: 0, cuts: 0, loots: 0, lost: 0, kitesLeft: 3, done: false, high: 0, cutTimes: [], quick: 99, wind: 0, paused: false, scores: [], over: false, shake: 0 };

  // ---- sparks ----
  const SP = 260, spPos = new Float32Array(SP * 3), spCol = new Float32Array(SP * 3), spV = new Float32Array(SP * 3), spL = new Float32Array(SP);
  const spG = new THREE.BufferGeometry(); spG.setAttribute('position', new THREE.BufferAttribute(spPos, 3)); spG.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
  const sparks = new THREE.Points(spG, new THREE.PointsMaterial({ size: 0.55, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sparks.frustumCulled = false; scene.add(sparks);
  let spI = 0;
  function spark(p, n, spd = 6, col = [1, 0.8, 0.4]) {
    for (let k = 0; k < n; k++) {
      const i = spI++ % SP; spPos.set([p.x, p.y, p.z], i * 3);
      const d = new V3().randomDirection().multiplyScalar(spd * (0.3 + Math.random()));
      spV.set([d.x, d.y, d.z], i * 3); spL[i] = 0.5 + Math.random() * 0.6; spCol.set(col, i * 3);
    }
  }
  // tukkal lanterns hanging on strings at night
  const lanternTex = softDot();
  function lanterns(n) {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: lanternTex, color: i % 2 ? '#ffb347' : '#ff7b3a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.scale.setScalar(1.15); g.add(s);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.32, 8), new THREE.MeshBasicMaterial({ color: '#ffcf8a' })); s.userData.core = core; g.add(core);
    }
    scene.add(g); return g;
  }

  // ---- a kite fighter ----
  function addKite(o) {
    const k = Object.assign({ steer: 0, pull: 0, yank: false, ang: 0, vel: new THREE.Vector2(), heat: 0, burn: 0, yankCd: 0, state: 'launch', launchT: 0, pech: null, ai: null, L: 92, team: 'r', name: '', score: 0, lostT: 0, lowT: 0, respawnT: 0, kitesLeft: 99, aiT: 0, aiTarget: new THREE.Vector2(), strokeT: 0, strokeOn: false, eng: null }, o);
    k.mesh = makeKite({ design: k.design, col: k.col, col2: k.col2, scale: k.scale || (k.human ? 2.3 : 2.0) });
    scene.add(k.mesh);
    k.string = makeString(k.strCol || '#f7f1e3', k.human ? 2.1 : k.ally ? 1.8 : 1.4);
    lineMats.push(k.string.mat); setLineRes([k.string.mat], innerWidth, innerHeight);
    scene.add(k.string.line);
    k.pos = new V3(); k.home = new THREE.Vector2(k.anchor.x * 0.45, 30);
    if (lvl && lvl.lanterns) k.lan = lanterns(k.human ? 5 : 3);
    launch(k);
    kites.push(k); return k;
  }
  function launch(k) {
    k.state = 'launch'; k.launchT = 0; k.ang = 0; k.vel.set(0, 0); k.heat = 0; k.burn = 0; k.pech = null;
    k.pos.set(k.anchor.x + (k.human ? 0 : (Math.random() - 0.5) * 4), k.anchor.y + 3, k.z);
    k.mesh.visible = true; k.string.line.visible = true; if (k.lan) k.lan.visible = true;
  }
  function removeKite(k) {
    scene.remove(k.mesh); scene.remove(k.string.line); if (k.lan) scene.remove(k.lan);
    if (k.fig) scene.remove(k.fig);
    const i = kites.indexOf(k); if (i >= 0) kites.splice(i, 1);
  }
  // a little figure on the rival's roof
  function figure(k) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.0, 3, 8), new THREE.MeshStandardMaterial({ color: k.col === '#111114' || k.col === '#2a2a33' ? '#1f1f24' : k.col, roughness: 0.8 })); body.position.y = 0.82;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), new THREE.MeshStandardMaterial({ color: '#7a4e34', roughness: 0.7 })); head.position.y = 1.78;
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.7, 2, 6), body.material); arm.position.set(0.3, 1.55, 0); arm.rotation.z = -0.5;
    g.add(body, head, arm); g.position.set(k.anchor.x - 0.3, k.anchor.y - 1.3, k.anchor.z);
    g.traverse(o => { if (o.isMesh) o.castShadow = true }); scene.add(g); k.fig = g;
  }

  // ---- loose (cut) kites drifting down ----
  function addLoose(pos, design, col, col2, scale = 1.6, lootable = true, vel = null) {
    const m = makeKite({ design, col, col2, scale }); m.position.copy(pos); scene.add(m);
    const s = makeString('#f7f1e3', 1.2); lineMats.push(s.mat); setLineRes([s.mat], innerWidth, innerHeight); scene.add(s.line);
    loose.push({ m, s, vel: vel || new V3((Math.random() - 0.5) * 2, -0.6, 0), spin: (Math.random() - 0.5) * 2, life: 0, lootable, ang: 0, gone: 0 });
  }
  function clearAll() {
    while (kites.length) removeKite(kites[0]);
    for (const l of loose) { scene.remove(l.m); scene.remove(l.s.line) } loose.length = 0; pechs.length = 0;
  }

  // ---- start a level / battle / the menu sky ----
  function rivalSpot(i) {
    const [x, z] = RIVAL_SPOTS[i % RIVAL_SPOTS.length];
    return new V3(x, roofTop(x, z) + 1.3, z);
  }
  let rivalQueue = [], rivalIdx = 0, spawnT = 0, usedSpots = new Set();
  function spawnRival(key) {
    const R = RIVALS[key];
    let si = 0; for (let i = 0; i < RIVAL_SPOTS.length; i++) if (!usedSpots.has(i)) { si = i; break }
    if (key === 'vicky') si = 2;
    usedSpots.add(si);
    const a = rivalSpot(si);
    const k = addKite({ team: 'r', name: R.name, key, design: R.design, col: R.col, col2: R.col2, anchor: a, z: R.boss ? -64 : clamp(a.z - 32, -100, -54), str: R.str, agg: R.agg, ai: true, boss: R.boss, scale: R.boss ? 3.0 : 2.0, L: 120, spot: si, strCol: R.boss ? '#d4a017' : '#f7f1e3' });
    figure(k);
    return k;
  }
  function begin(m, level, opts = {}) {
    clearAll(); mode = m; lvl = level; onEvent = opts.onEvent || (() => {}); bonus = opts.bonus || {};
    Object.assign(G, { t: 0, clock: 0, cuts: 0, loots: 0, lost: 0, kitesLeft: 3, done: false, high: 0, cutTimes: [], quick: 99, over: false, shake: 0, bossCuts: 0 });
    usedSpots = new Set(); rivalIdx = 0; spawnT = 1.5;
    S = SKIES[opts.sky || 'dawn']; sunDir.set(...S.sunDir).normalize(); night = opts.sky === 'night' ? 0.22 : 0; backK = opts.sky === 'night' ? 0.15 : opts.sky === 'noon' ? 0.5 : 1;
    G.windBase = (level ? level.wind : 0.4) * (Math.random() < 0.5 ? -1 : 1); G.gust = level ? level.gust : 0.2;
    if (m === 'story') {
      const d = opts.design;
      G.me = addKite({ human: true, team: 'p', name: 'You', design: d.key, col: d.col, col2: d.col2, anchor: new V3(0.4, 1.25, 0.6), z: -50, L: bonus.firki ? 100 : 86, strCol: STRING_COLS.me });
      if (level.ally) G.ally = addKite({ ally: true, ai: true, team: 'p', name: 'Zoya', design: 'half', col: '#ffd23f', col2: '#ff4d6d', anchor: new V3(-5, 1.25, 0.2), z: -56, L: 90, str: 0.22, agg: 0, strCol: STRING_COLS.ally });
      rivalQueue = level.rivals.slice();
      for (let i = 0; i < level.at; i++) spawnRival(rivalQueue[rivalIdx++ % rivalQueue.length]);
      for (let i = 0; i < level.loose; i++) looseFromSky();
      if (level.boss) G.bossLeft = level.goal.n;
    } else if (m === 'battle') {
      G.players = opts.players.map((p, i) => addKite({ human: true, team: 'h' + i, name: p.name, pid: p.id, design: p.design || ['moon', 'half', 'stripe', 'tri'][i], col: PLAYER_COLS[i], col2: '#ffffff', anchor: new V3([-9, -3, 3, 9][i] || 0, 1.25, 0.6), z: -60 - i * 2, L: 96, strCol: PLAYER_COLS[i] }));
      G.duration = opts.duration || 180;
      rivalQueue = ['tinku', 'golu', 'sonu', 'bablu'];
      for (let i = 0; i < 3; i++) spawnRival(rivalQueue[rivalIdx++ % rivalQueue.length]);
      for (let i = 0; i < 3; i++) looseFromSky();
    } else {
      // the menu: a calm sky with a few kites
      G.me = addKite({ ai: true, team: 'p', name: '', design: 'moon', col: '#f43f5e', col2: '#fff4d6', anchor: new V3(0.4, 1.25, 0.6), z: -60, L: 90, str: 0.3, agg: 0 });
      G.me.home.set(6, 34);
      for (let i = 0; i < 3; i++) { const k = spawnRival(['tinku', 'sonu', 'bablu'][i]); k.agg = 0 }
    }
    if (m === 'attract') for (const k of kites) { k.state = 'fly'; k.pos.set(k.home.x + (Math.random() - 0.5) * 20, 22 + Math.random() * 16, k.z) }
    if (G.ally) { G.ally.pos.set(-14, 26, G.ally.z); G.ally.state = 'fly' }
  }
  function looseFromSky() {
    const r = Math.random;
    const d = ['moon', 'half', 'stripe', 'tri'][Math.floor(r() * 4)], cols = ['#ef4444', '#f97316', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#facc15'];
    addLoose(new V3((r() - 0.5) * 80, 40 + r() * 20, -54 - r() * 12), d, cols[Math.floor(r() * cols.length)], '#ffffff', 2.0, true, new V3((r() - 0.5) * 2, -0.5 - r() * 0.4, 0));
  }

  // ---- AI ----
  function aiThink(k, dt) {
    k.aiT -= dt;
    const p = k.pos;
    if (k.pech) {
      // pull in strokes, steer a little away
      k.strokeT -= dt; if (k.strokeT < 0) { k.strokeOn = !k.strokeOn; k.strokeT = k.strokeOn ? 0.5 + Math.random() * 0.5 : 0.3 + Math.random() * 0.5 }
      k.pull = k.strokeOn ? 1 : 0.15; k.steer = clamp((p.x - k.home.x) * -0.02, -0.5, 0.5);
      return;
    }
    if (k.aiT < 0) {
      k.aiT = 2.5 + Math.random() * 3;
      k.hunt = null;
      // look for a target string to cross
      if (mode !== 'attract' && Math.random() < k.agg) {
        const foes = kites.filter(o => o.team !== k.team && o.state === 'fly' && !o.pech && (k.human ? !o.human : (o.human || o.ally)));
        if (foes.length) {
          let f = foes[Math.floor(Math.random() * foes.length)];
          if (G.ally && G.ally.state === 'fly' && !G.ally.pech && lvl && lvl.ally && Math.random() < 0.6) f = G.ally;
          k.hunt = f; k.huntSide = Math.random() < 0.5 ? -1 : 1;
        }
      }
      k.aiTarget.set(k.home.x + (Math.random() - 0.5) * 50, 22 + Math.random() * 26);
    }
    let tx = k.aiTarget.x, ty = k.aiTarget.y;
    if (k.hunt && k.hunt.state === 'fly') {
      const q = k.hunt.string.point(0.62);
      tx = q.x + k.huntSide * 6; ty = q.y + 3;
      if (Math.abs(p.x - tx) < 4) k.huntSide *= -1; // sweep across their string
    }
    const dx = tx - p.x, dy = ty - p.y, dist = Math.hypot(dx, dy);
    let want = Math.atan2(dx, Math.max(dy, -2) + 6);
    if (p.y < 14) want *= 0.3;
    k.steer = clamp(want / 1.15, -1, 1);
    k.pull = p.y < 14 ? 1 : clamp(dist / 14, 0.15, 1) * (dy > -6 ? 1 : 0.25);
  }

  // highest point of the kite's flying plane that stays on screen
  function viewCeil(k) {
    const vf = camera.fov * Math.PI / 180, battle = mode === 'battle';
    const ey = battle ? 5 : EYE.y, ez = battle ? 16 : EYE.z;
    const maxPitch = vf / 2 - (battle ? 10 : 9) * Math.PI / 180;
    // top of the view at full tilt, less ~18% of the view for the HUD bars and the kite's own size
    const top = maxPitch + vf / 2 - vf * 0.18;
    return ey + Math.tan(top) * (ez - k.z) - k.mesh.scale.x * 1.2;
  }
  // ---- physics for one kite ----
  const tmp = new V3();
  function fly(k, dt) {
    if (k.state === 'launch') {
      k.launchT += dt;
      // Zoya tosses it up; the string pulls it into the wind
      k.steer = k.human ? k.steer * 0.3 : 0; k.pull = 1;
      if (k.launchT > 1.6 || k.pos.y > 16) k.state = 'fly';
    }
    const th = k.steer * 1.15;
    k.ang += (th - k.ang) * Math.min(1, dt * 7);
    const slack = 1 - clamp(k.pull, 0, 1);
    k.ang += Math.sin(G.t * 2.7 + k.anchor.x) * 0.7 * slack * dt;
    const thrust = 36 * clamp(k.pull, 0, 1) * (k.burn > 0 ? 0.6 : 1);
    k.vel.x += Math.sin(k.ang) * thrust * dt; k.vel.y += Math.cos(k.ang) * thrust * dt;
    if (k.yank) { k.vel.x += Math.sin(k.ang) * 7; k.vel.y += Math.cos(k.ang) * 7 }
    k.vel.y -= 7.5 * slack * dt + 1.5 * dt;
    k.vel.x += G.wind * 4 * dt;
    const dr = Math.exp(-1.9 * dt); k.vel.multiplyScalar(dr);
    if (k.pech) { k.vel.multiplyScalar(Math.exp(-2.5 * dt)) } // tangled strings hold the kites near each other
    k.pos.x += k.vel.x * dt; k.pos.y += k.vel.y * dt; k.pos.z = k.z;
    // string length: the kite flies on a dome around the hand
    const dz = k.z - k.anchor.z, rxy = Math.sqrt(Math.max(100, k.L * k.L - dz * dz));
    const ox = k.pos.x - k.anchor.x, oy = k.pos.y - k.anchor.y, rr = Math.hypot(ox, oy);
    if (rr > rxy) {
      k.pos.x = k.anchor.x + ox / rr * rxy; k.pos.y = k.anchor.y + oy / rr * rxy;
      const nx = ox / rr, ny = oy / rr, vo = k.vel.x * nx + k.vel.y * ny; if (vo > 0) { k.vel.x -= nx * vo; k.vel.y -= ny * vo }
    }
    // keep inside the view
    const lim = (48 + Math.max(0, k.pos.y - 30) * 0.4) * clamp(camera.aspect / 1.6, 0.55, 1);
    if (Math.abs(k.pos.x) > lim) { k.vel.x -= Math.sign(k.pos.x) * (Math.abs(k.pos.x) - lim) * 3 * dt }
    // never above the top of the view: the camera stops tipping up (to keep the roofs in sight),
    // so the sky the camera can show sets the ceiling, with room left for the HUD at the top
    const ceil = viewCeil(k);
    if (k.pos.y > ceil - 4) k.vel.y -= (k.pos.y - ceil + 4) * 6 * dt;
    if (k.pos.y > ceil) { k.pos.y = ceil; if (k.vel.y > 0) k.vel.y = 0 }
    // heat in the manja while pulling hard in a pech
    if (k.human) {
      if (k.burn > 0) { k.burn -= dt; if (k.burn <= 0) k.heat = 0.4 }
      else if (k.pech && k.pull > 0.35) { k.heat += dt / (bonus.manja2 ? 2.0 : 1.5); if (k.heat >= 1) { k.burn = 1.0; k.heat = 1; onEvent('burn', { k }) } }
      else k.heat = Math.max(0, k.heat - dt / 0.7);
    }
  }

  // ---- strings and their crossings ----
  const pa = new THREE.Vector2(), pb = new THREE.Vector2(), pc = new THREE.Vector2(), pd = new THREE.Vector2(), A3 = new V3(), B3 = new V3(), C3 = new V3(), D3 = new V3();
  function layString(k) {
    if (k.state !== 'fly' && k.state !== 'launch') return;
    tmp.copy(k.pos); tmp.y -= 0.3 * k.mesh.scale.x;
    const sag = (1.5 + 7 * (1 - clamp(k.pull, 0, 1))) * clamp(k.pos.distanceTo(k.anchor) / 70, 0.2, 1.4);
    if (k.pech) { const P = k.pech; k.string.set(k.anchor, tmp, sag * 0.6, P.C, P.a === k ? P.ta : P.tb) }
    else k.string.set(k.anchor, tmp, sag);
    if (k.lan) {
      k.lan.children.forEach((c, i) => {
        const n = k.lan.children.length / 2, j = Math.floor(i / 2), t = 0.28 + j / n * 0.42;
        const q = k.string.point(t); if (c.isSprite) { c.position.copy(q); c.position.y -= 0.55; c.material.opacity = 0.55 + Math.sin(G.t * 6 + j) * 0.1 } else { c.position.copy(q); c.position.y -= 0.55 }
      });
    }
  }
  function findCrossings() {
    for (let i = 0; i < kites.length; i++) for (let j = i + 1; j < kites.length; j++) {
      const a = kites[i], b = kites[j];
      if (a.team === b.team || a.state !== 'fly' || b.state !== 'fly') continue;
      if (!(a.human || b.human || a.ally || b.ally)) continue;
      // a kite already in a pech can only be taken over by a human (helping Zoya)
      if (a.pech || b.pech) {
        const h = a.human ? a : b.human ? b : null, o = h === a ? b : a;
        if (!h || h.pech || !o.pech || !(o.pech.a.ally || o.pech.b.ally)) continue;
      }
      const sa = a.string.pts, sb = b.string.pts, N = a.string.N;
      let hit = null;
      for (let u = 6; u < N && !hit; u += 2) {
        proj(A3.fromArray(sa, u * 3), pa); proj(B3.fromArray(sa, Math.min(N, u + 2) * 3), pb);
        for (let v = 6; v < N; v += 2) {
          proj(C3.fromArray(sb, v * 3), pc); proj(D3.fromArray(sb, Math.min(N, v + 2) * 3), pd);
          const r = segX(pa, pb, pc, pd);
          if (r) { hit = [(u + r[0] * 2) / N, (v + r[1] * 2) / N]; break }
        }
      }
      if (hit) startPech(a, b, hit[0], hit[1]);
    }
  }
  function startPech(a, b, ta, tb) {
    // taking over from Zoya
    for (const k of [a, b]) if (k.pech) { const P = k.pech; endPech(P); onEvent('rescue', { k }) }
    const P = { a, b, ta, tb, m: 0, t: 0, C: new V3() };
    a.string.point(ta, P.C); P.C.lerp(b.string.point(tb, C3), 0.5);
    a.pech = P; b.pech = P; pechs.push(P);
    if (b.human && !a.human) { P.a = b; P.b = a; P.ta = tb; P.tb = ta } // the human is always side a when there is one
    onEvent('pech', { P });
  }
  function endPech(P) { P.a.pech = null; P.b.pech = null; const i = pechs.indexOf(P); if (i >= 0) pechs.splice(i, 1) }
  function push(k, dt) {
    if (k.human) {
      let p = clamp(k.pull, 0, 1) * 0.62 * (bonus.manja1 ? 1.2 : 1);
      if (k.burn > 0) p = -0.25;
      return p * dt + (k.yank && k.burn <= 0 ? 0.1 : 0);
    }
    if (k.ally) return 0.2 * dt;
    return (k.pull > 0.5 ? k.str * 0.9 : 0.02) * dt;
  }
  function stepPech(P, dt) {
    P.t += dt;
    P.m += push(P.a, dt) - push(P.b, dt);
    if (P.a.yank) P.a.heat += 0.12;
    // the crossing point slides slowly along the strings
    const q = P.a.string.point(P.ta, A3), w = P.b.string.point(P.tb, B3);
    P.C.lerp(q.lerp(w, 0.5), Math.min(1, dt * 4));
    if (Math.random() < dt * (8 + 20 * (P.a.pull + P.b.pull))) spark(P.C, 2, 3, [1, 0.85, 0.5]);
    if (P.m >= 1) cut(P.b, P.a, P); else if (P.m <= -1) cut(P.a, P.b, P);
  }
  function cut(loser, winner, P) {
    endPech(P);
    spark(P.C, 40, 9, [1, 0.9, 0.6]);
    loser.state = 'cut'; loser.respawnT = 0;
    // the cut kite drifts away on the wind with a bit of string; it can be caught
    loser.mesh.visible = false; loser.string.line.visible = false; if (loser.lan) loser.lan.visible = false;
    addLoose(loser.pos.clone(), loser.design, loser.col, loser.col2, loser.mesh.scale.x, !loser.human, new V3(G.wind * 3 + (Math.random() - 0.5) * 2, 0.8, 0));
    G.shake = 0.5;
    onEvent('cut', { loser, winner, time: P.t });
    if (mode === 'story') {
      if (winner.human) {
        G.cuts++; G.cutTimes.push(G.clock); G.quick = Math.min(G.quick, P.t);
        if (loser.boss) G.bossCuts++;
      }
      if (loser.human) { G.lost++; G.kitesLeft--; loser.respawnT = 2.2 }
      if (loser.ally) { finish(false, 'Zoya\'s kite was cut') }
      if (!loser.human && !loser.ally) loser.respawnT = 3.5 + Math.random() * 2;
      checkGoal();
    } else if (mode === 'battle') {
      if (winner.human) winner.score++;
      if (loser.human) { loser.lostN = (loser.lostN || 0) + 1; loser.respawnT = 2.5 } else loser.respawnT = 3;
    } else loser.respawnT = 2;
  }
  function checkGoal() {
    if (G.done || mode !== 'story') return;
    const g = lvl.goal;
    if ((g.t === 'cut' || g.t === 'guard') && G.cuts >= g.n) finish(true);
    if (g.t === 'loot' && G.loots >= g.n) finish(true);
    if (g.t === 'boss' && G.bossCuts >= g.n) finish(true);
  }
  function finish(won, why = '') {
    if (G.done) return; G.done = true;
    const m = lvl.mission;
    let mis = false;
    if (m.t === 'time') mis = G.clock <= m.n;
    else if (m.t === 'loot') mis = G.loots >= m.n;
    else if (m.t === 'cut') mis = G.cuts >= m.n;
    else if (m.t === 'combo') mis = G.cutTimes.some((t, i) => G.cutTimes.slice(i + 1).some(u => u - t <= 10));
    else if (m.t === 'quick') mis = G.quick <= m.n;
    else if (m.t === 'high') mis = G.high >= m.n;
    const stars = won ? 1 + (mis ? 1 : 0) + (G.lost === 0 ? 1 : 0) : 0;
    setTimeout(() => onEvent('end', { won, why, stars, mis, clean: G.lost === 0 }), won ? 1600 : 1300);
  }
  // live mission readout for the HUD
  function missionNow() {
    const m = lvl.mission;
    if (m.t === 'time') return { ok: G.clock <= m.n, fail: G.clock > m.n, v: m.n - G.clock };
    if (m.t === 'loot') return { ok: G.loots >= m.n, v: G.loots };
    if (m.t === 'cut') return { ok: G.cuts >= m.n, v: G.cuts };
    if (m.t === 'combo') return { ok: G.cutTimes.some((t, i) => G.cutTimes.slice(i + 1).some(u => u - t <= 10)), v: 0 };
    if (m.t === 'quick') return { ok: G.quick <= m.n, v: G.quick };
    if (m.t === 'high') return { ok: G.high >= m.n, v: G.high };
  }

  // ---- camera ----
  const look = new V3(0, 24, -60), camPos = EYE.clone();
  function updateCamera(dt) {
    let tgt;
    if (mode === 'battle') {
      camPos.lerp(tmp.set(0, 5, 16), Math.min(1, dt * 2)); tgt = A3.set(0, 26, -60);
      const hs = kites.filter(k => k.human && k.state === 'fly');
      if (hs.length) { B3.set(0, 0, 0); hs.forEach(k => B3.add(k.pos)); B3.divideScalar(hs.length); tgt.lerp(B3, 0.45) }
      const maxPitch = (camera.fov / 2 - 10) * Math.PI / 180;
      tgt.y = clamp(tgt.y, 16, camPos.y + Math.tan(maxPitch) * (camPos.z - tgt.z));
    }
    else if (mode === 'attract') {
      camPos.lerp(tmp.set(Math.sin(G.t * 0.05) * 3, 2.2, 3.2), Math.min(1, dt * 2));
      tgt = A3.set(Math.sin(G.t * 0.07) * 14, 23 + Math.sin(G.t * 0.11) * 3, -60);
    } else {
      camPos.lerp(EYE, Math.min(1, dt * 2));
      const k = G.me; tgt = A3.set(0, 22, -60);
      if (k && (k.state === 'fly' || k.state === 'launch')) tgt.lerp(k.pos, k.state === 'launch' ? 0.35 : camera.aspect < 1 ? 0.75 : 0.55);
      if (k && k.pech) tgt.lerp(k.pech.C, 0.25);
      // keep the roofs in view: the camera never tips up past half the view minus a bit
      const maxPitch = (camera.fov / 2 - 9) * Math.PI / 180;
      tgt.y = clamp(tgt.y, 13, EYE.y + Math.tan(maxPitch) * (EYE.z - tgt.z));
    }
    look.lerp(tgt, Math.min(1, dt * 2.6));
    camera.position.copy(camPos);
    if (G.shake > 0) { G.shake -= dt; camera.position.x += (Math.random() - 0.5) * G.shake * 0.25; camera.position.y += (Math.random() - 0.5) * G.shake * 0.25 }
    camera.lookAt(look);
  }

  // ---- step ----
  function step(dt) {
    if (G.paused) return;
    G.t += dt; if (!G.done && mode !== 'attract') G.clock += dt;
    G.wind = G.windBase * (0.7 + 0.3 * Math.sin(G.t * 0.21)) + G.gust * Math.sin(G.t * 0.53) * Math.sin(G.t * 0.17 + 1);
    for (const k of kites.slice()) {
      if (k.state === 'cut') {
        k.respawnT -= dt;
        if (k.respawnT <= 0) {
          if (mode === 'story') {
            if (k.human) { if (G.kitesLeft > 0 && !G.done) { launch(k); onEvent('relaunch', { k }) } else if (!G.done) finish(false, 'Out of kites') }
            else if (!k.ally) {
              usedSpots.delete(k.spot); removeKite(k);
              const g = lvl.goal;
              const need = g.t === 'boss' ? (G.bossCuts < g.n && !kites.some(o => o.boss)) : !G.done;
              if (need && kites.filter(o => o.team === 'r').length < lvl.at) spawnRival(rivalQueue[rivalIdx++ % rivalQueue.length]);
            }
          } else if (mode === 'battle') { if (k.human) launch(k); else { usedSpots.delete(k.spot); removeKite(k); spawnRival(rivalQueue[rivalIdx++ % rivalQueue.length]) } }
          else { usedSpots.delete(k.spot); removeKite(k); const nk = spawnRival(['tinku', 'sonu', 'bablu', 'golu'][Math.floor(Math.random() * 4)]); nk.agg = 0 }
        }
        continue;
      }
      if (k.ai) aiThink(k, dt);
      fly(k, dt);
      // a human kite too low catches on a roof
      if (k.human && k.state === 'fly' && mode !== 'attract') {
        if (k.pos.y < 6) { k.lowT += dt; if (k.lowT > 0.1 && !k.lowWarned) { k.lowWarned = true; onEvent('low', { k }) } } else { k.lowT = 0; k.lowWarned = false }
        if (k.pos.y < 2.2 && !k.pech) {
          k.state = 'cut'; k.mesh.visible = false; k.string.line.visible = false; if (k.lan) k.lan.visible = false;
          spark(k.pos, 16, 3, [1, 1, 1]);
          if (mode === 'story') { G.lost++; G.kitesLeft--; k.respawnT = 2.2 } else k.respawnT = 2.5;
          onEvent('snag', { k });
          continue;
        }
      }
      if (mode === 'story' && k.human && k.pos.y > 38 && k.state === 'fly') G.high += dt;
    }
    for (const k of kites) layString(k);
    for (const P of pechs.slice()) stepPech(P, dt);
    if (mode !== 'attract') findCrossings();
    for (const k of kites) k.yank = false;
    // loose kites
    for (const l of loose.slice()) {
      l.life += dt;
      l.vel.x += (G.wind * 1.2 - l.vel.x) * dt * 0.5; l.vel.y += (-1.1 - l.vel.y) * dt * 0.4;
      l.m.position.addScaledVector(l.vel, dt);
      l.ang += l.spin * dt + Math.sin(l.life * 1.3) * dt * 0.8;
      l.m.userData.body.rotation.z = l.ang; l.m.userData.body.rotation.x = Math.sin(l.life * 2) * 0.4;
      tmp.copy(l.m.position); tmp.y -= 1.2;
      B3.copy(tmp); B3.y -= 9; B3.x -= l.vel.x * 2;
      l.s.set(tmp, B3, 1.5);
      animKite(l.m, G.t, l.ang, 2, camera.position, sunDir, night, backK);
      // caught by a human kite or string
      if (l.lootable && l.life > 1.2 && !G.done) {
        for (const k of kites) {
          if (!k.human || k.state !== 'fly') continue;
          proj(l.m.position, pa); proj(k.pos, pb);
          let hit = pa.distanceTo(pb) < 0.065;
          if (!hit) for (let u = 14; u <= k.string.N && !hit; u += 2) { proj(A3.fromArray(k.string.pts, u * 3), pc); if (pa.distanceTo(pc) < 0.02) hit = true }
          if (hit) {
            l.lootable = false; l.gone = 0.01; spark(l.m.position, 22, 4, [1, 0.95, 0.6]);
            if (mode === 'story') { G.loots++; checkGoal() } else k.score += 0.5;
            onEvent('loot', { k }); break;
          }
        }
      }
      if (l.gone > 0) { l.gone += dt; l.m.scale.multiplyScalar(Math.exp(-dt * 5)); l.s.line.visible = false }
      if (l.m.position.y < -6 || l.gone > 0.8 || Math.abs(l.m.position.x) > 160) {
        scene.remove(l.m); scene.remove(l.s.line); loose.splice(loose.indexOf(l), 1);
        if (mode === 'story' && lvl.goal.t === 'loot' && !G.done && loose.filter(o => o.lootable).length < 3) looseFromSky();
      }
    }
    if (mode === 'story' && !G.done && lvl.goal.t !== 'loot' && loose.filter(o => o.lootable).length < 1 && Math.random() < dt * 0.05) looseFromSky();
    if (mode === 'battle' && !G.over && G.clock >= G.duration) { G.over = true; onEvent('battleEnd', {}) }
    // visuals
    for (const k of kites) if (k.state !== 'cut') { k.mesh.position.copy(k.pos); animKite(k.mesh, G.t, k.ang, k.vel.length(), camera.position, sunDir, night, backK) }
    for (let i = 0; i < SP; i++) {
      if (spL[i] <= 0) continue; spL[i] -= dt;
      spPos[i * 3] += spV[i * 3] * dt; spPos[i * 3 + 1] += spV[i * 3 + 1] * dt; spPos[i * 3 + 2] += spV[i * 3 + 2] * dt; spV[i * 3 + 1] -= 6 * dt;
      if (spL[i] <= 0) spCol.fill(0, i * 3, i * 3 + 3); else { const f = Math.min(1, spL[i] * 2); spCol[i * 3] *= 0.98 + 0 * f }
    }
    spG.attributes.position.needsUpdate = true; spG.attributes.color.needsUpdate = true;
    updateCamera(dt);
    if (city) city.update(G.t, dt, G.wind);
  }

  // screen position of a world point, for name tags and arrows
  const sv = new V3();
  function toScreen(p) { sv.copy(p).project(camera); return { x: (sv.x + 1) / 2 * innerWidth, y: (1 - sv.y) / 2 * innerHeight, behind: sv.z > 1 } }

  return { G, kites, loose, pechs, begin, step, toScreen, missionNow, finish, get mode() { return mode }, setCity(c) { city = c }, clearAll };
}
