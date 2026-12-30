// The game: Nanu tosses fruit up from the truck in patterns, knives cut it (mouse, fingers, camera
// hands, phones), the juice flies into the glass, bugs fly across, power fruits, and Don Bhinbhin.
import * as THREE from 'three';
import { Fruit, TYPES } from './fruit.js?v=3';
import { makeJuice, makeTrail, makeFlashes, makeSeeds, makeBees, makeBolts, KNIVES } from './fx.js?v=3';
import { makeDon } from './don.js?v=3';
import { clamp, lerp } from './scene.js?v=3';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const pick = a => a[(Math.random() * a.length) | 0];
const ATTRACT = { fruits: ['mango', 'mosambi', 'watermelon', 'banana', 'pineapple', 'pomegranate', 'guava'], pats: ['one', 'two', 'fan', 'line'], rate: 0.7, bad: 0.06, bads: ['rotten'], fly: 0.15, flies: ['mosquito', 'fly', 'bee'], pow: 0.08, pows: ['racket', 'jamun', 'chilli', 'golden'], cup: 6 };
const ENDLESS = { fruits: ['mango', 'mosambi', 'watermelon', 'banana', 'pineapple', 'pomegranate', 'guava', 'coconut'], pats: ['one', 'two', 'fan', 'line', 'stagger', 'cross', 'big'], rate: 0.95, bad: 0.07, bads: ['rotten', 'beetle'], fly: 0.25, flies: ['mosquito', 'fly', 'bee'], pow: 0.1, pows: ['racket', 'jamun', 'chilli', 'golden'], cup: 6, seeds: true };

export function createGame(eng, world, onEvent = () => {}) {
  const { scene, camera } = eng;
  const play = new THREE.Group(); scene.add(play);
  const juice = makeJuice(scene), flashes = makeFlashes(scene), seeds = makeSeeds(scene), bees = makeBees(scene), bolts = makeBolts(scene);
  const ext = { W: 8, H: 5, ppu: 50, D: 16, fs: 1 };
  const G = { mode: 'attract', L: null, paused: false };
  const fruits = [], halves = [], blades = new Map();
  let boss = null, shake = 0, clockT = 0, glassAt = { x: 80, y: 400 };

  // ---------- screen shape ----------
  function fit(w, h) {
    const asp = w / h, tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const D = Math.max(16, 5.2 / (tan * asp), 5.6 / tan);
    ext.D = Math.min(34, D); ext.H = ext.D * tan; ext.W = ext.H * asp; ext.ppu = h / (2 * ext.H);
    ext.fs = clamp(ext.H / 6.2, 1, 1.45);
    camera.position.set(0, 0, ext.D); camera.lookAt(0, 0, 0);
    world.layout(ext.W, ext.H, ext.D);
  }
  eng.onResize(fit);
  const grav = () => ext.H * 2 * 0.6;

  // ---------- screen <-> world ----------
  const ray = new THREE.Raycaster(), plane0 = new THREE.Plane(V(0, 0, 1), 0), ndc = new THREE.Vector2();
  function toWorld(x, y, z = 0, out = V()) {
    ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
    plane0.constant = -z; ray.ray.intersectPlane(plane0, out); return out;
  }
  const tp = V();
  function toScreen(p) { tp.copy(p).project(camera); return { x: (tp.x + 1) / 2 * innerWidth, y: (1 - tp.y) / 2 * innerHeight } }

  // ---------- knives ----------
  let knife = KNIVES[0];
  const zapK = { cols: ['#ffffff', '#6ae0ff', '#2a6aff'], spark: '#8ae8ff' };
  function blade(id) {
    let b = blades.get(id);
    if (!b) { b = { id, pts: [], trail: makeTrail(scene), stroke: 0, strokeT: 0, last: 0, down: false, score: 0, slices: 0, k: null }; styleB(b); blades.set(id, b) }
    return b;
  }
  function styleB(b) { b.trail.style(G.zap > 0 ? zapK : (b.k || knife), G.fire > 0) }
  function restyle() { blades.forEach(styleB) }
  function bladeMove(id, x, y, down = true) {
    const b = blade(id), t = clockT;
    if (!down) { endStroke(b); b.down = false; b.pts.length = 0; b.trail.hide(); return }
    if (!b.down) { b.pts.length = 0; b.down = true }
    b.pts.unshift({ x, y, t }); if (b.pts.length > 40) b.pts.pop();
    b.last = performance.now();
  }
  function bladeEnd(id) { const b = blades.get(id); if (b) bladeMove(id, 0, 0, false) }
  function bladeDrop(id) { const b = blades.get(id); if (b) { b.trail.dispose(); blades.delete(id) } }
  function setKnife(k) { knife = k; restyle() }
  function setBladeKnife(id, k) { const b = blade(id); b.k = k; styleB(b) }
  function endStroke(b) {
    if (b.stroke >= 3 && G.mode !== 'attract') {
      G.combos++; const bonus = b.stroke * 5 * G.mult, tb = b.stroke - 2; G.coins += bonus; b.score += bonus; G.left += tb;
      addFill(b.stroke - 2, b.comboCol || '#ffd23a');
      if (b.stroke >= 4) G.slow = Math.max(G.slow, 0.5);
      onEvent('combo', { n: b.stroke, at: b.comboAt, bonus, id: b.id, time: tb });
    }
    if (b.stroke > G.bestCombo) G.bestCombo = b.stroke;
    b.stroke = 0;
  }

  // ---------- the glass ----------
  function addFill(units, color) {
    if (G.mode === 'attract' || G.over) return;
    const cup = (G.L || ENDLESS).cup;
    G.fill += units / cup; G.layers.push({ c: color, k: units / cup });
    while (G.fill >= 1 - 1e-6) {
      G.fill -= 1; G.served++; const pay = 25 * G.mult; G.coins += pay; G.left += 3;
      const over = G.fill; G.layers = over > 0 ? [{ c: color, k: over }] : [];
      onEvent('served', { pay, time: 3, n: G.served });
      if (G.mode === 'story' && G.served >= G.L.goal && (!boss || boss.hp <= 0)) finish(true);
    }
    onEvent('fill', { fill: G.fill, layers: G.layers });
  }
  function spoil() { G.fill = 0; G.layers = []; onEvent('fill', { fill: 0, layers: [], spoiled: true }) }

  // ---------- spawning ----------
  const cfg = () => G.L || (G.mode === 'endless' ? ENDLESS : ATTRACT);
  function chooseKey(goodOnly = false) {
    const L = cfg(), r = Math.random();
    if (!goodOnly && G.rain <= 0) {
      const bad = G.mode === 'endless' ? Math.min(0.16, L.bad + G.clock / 1500) : L.bad;
      if (L.bads.length && r < bad) return pick(L.bads);
      if (L.pows.length && r < bad + L.pow && G.powCD <= 0) { G.powCD = 5; return pick(L.pows) }
    }
    return pick(L.fruits);
  }
  function launch(key, from, vel) {
    const f = new Fruit(key, play); f.g.position.copy(from); f.vel.copy(vel); f.g.scale.setScalar(ext.fs); f.r = f.B.r * ext.fs; fruits.push(f);
    if (TYPES[key].torus) { f.spin.set(0, 2, 0.6); f.g.rotation.set(0.3, 0, 0.2) }
    return f;
  }
  // toss from below so it peaks at height `top` (0..1 of the screen above the middle)
  function tossAt(x, tx, top, key) {
    const g = grav(), H = ext.H, y0 = -H - 1.2, peak = -H * 0.05 + top * H * 0.85, h = peak - y0;
    const vy = Math.sqrt(2 * g * h), tf = 2 * vy / g;
    return launch(key, V(x, y0, (Math.random() - 0.5) * 0.6), V((tx - x) / tf, vy, 0));
  }
  // Nanu's toss patterns
  function pattern(name) {
    const W = ext.W * 0.7, R = Math.random, good = G.rain > 0;
    const k = () => chooseKey(good);
    if (name === 'one') { const x = (R() * 2 - 1) * W; tossAt(x, x * 0.3 + (R() - 0.5) * W * 0.4, 0.45 + R() * 0.45, k()); return 0.9 }
    if (name === 'two') { const x = W * (0.4 + R() * 0.5); tossAt(-x, x * 0.4, 0.5 + R() * 0.3, k()); tossAt(x, -x * 0.4, 0.5 + R() * 0.3, k()); return 1.1 }
    if (name === 'fan') { const n = 3 + ((R() * 2.5) | 0), x = (R() - 0.5) * W * 0.6; for (let i = 0; i < n; i++) tossAt(x, x + (i / (n - 1) - 0.5) * W * 1.4, 0.55 + R() * 0.3, k()); return 1.5 }
    if (name === 'line') { const n = 4 + ((R() * 2) | 0), top = 0.5 + R() * 0.3; for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * W * 1.6; tossAt(x, x, top, k()) } return 1.6 }
    if (name === 'stagger') { const n = 4 + ((R() * 2) | 0), s = R() < 0.5 ? -1 : 1; for (let i = 0; i < n; i++) later(i * 0.22, () => { const x = s * (i / (n - 1) - 0.5) * W * 1.6; tossAt(x, x * 0.8, 0.45 + R() * 0.35, k()) }); return 1.9 }
    if (name === 'cross') { for (let i = 0; i < 2; i++) later(i * 0.35, () => { tossAt(-W, W * 0.5, 0.7, k()); tossAt(W, -W * 0.5, 0.7, k()) }); return 1.8 }
    if (name === 'big') { onEvent('bigThrow', {}); const n = 6 + ((R() * 3) | 0); for (let i = 0; i < n; i++) later(i * 0.09, () => { const x = (R() * 2 - 1) * W; tossAt(x, x * 0.4, 0.5 + R() * 0.45, chooseKey(R() < 0.75)) }); return 2.4 }
    return 1;
  }
  const timers = [];
  function later(t, f) { timers.push({ t, f }) }
  // bugs fly across in wobbly lines. A mosquito squad comes in a V.
  function spawnFlyer(key, side, y, delay = 0) {
    later(delay, () => {
      const s = side, f = launch(key, V(-s * (ext.W + 1.2), y, 0.3), V(s * ext.W * (key === 'fly' ? 0.55 : key === 'bee' ? 0.32 : 0.4) * (0.85 + Math.random() * 0.3), 0, 0));
      f.flyer = { y0: y, ph: Math.random() * 6, amp: 0.4 + Math.random() * 0.8, f: 1.3 + Math.random() * 1.4, zig: 0 };
      const sc = key === 'mosquito' ? 1.7 : 1.5; f.g.scale.setScalar(ext.fs * sc); f.r = f.B.r * ext.fs * sc * (key === 'mosquito' ? 0.85 : 1); f.spin.set(0, 0, 0); f.g.rotation.set(0.25, s * Math.PI / 2, 0);
    });
  }
  function flyers() {
    const L = cfg(), key = pick(L.flies), s = Math.random() < 0.5 ? -1 : 1, y = (Math.random() * 1.0 - 0.25) * ext.H;
    if (key === 'mosquito' && Math.random() < 0.35 && G.mode !== 'attract') { spawnFlyer(key, s, y, 0); spawnFlyer(key, s, y + 0.9, 0.35); spawnFlyer(key, s, y - 0.9, 0.35) }
    else spawnFlyer(key, s, y);
  }

  // ---------- cutting ----------
  function slice(f, b, dirScreen, perfect) {
    const p = f.pos.clone(), T = f.T, at = toScreen(p);
    const dirW = V(dirScreen.x, -dirScreen.y, 0).normalize();
    const view = p.clone().sub(camera.position).normalize();
    const fire = G.fire > 0, kn = b.k || knife;
    // bugs and rotten fruit
    if (T.bad) {
      fruits.splice(fruits.indexOf(f), 1);
      if (G.zap > 0 || G.mode === 'attract') { zapBug(f, p); return }
      if (f.flyer) f.remove(); else halves.push(...f.cut(dirW, view));
      if (f.key === 'bee') bees.release(p, 10);
      juice.spray(p, dirW, 60, T.juice, 5 * ext.fs, 1.3);
      G.lives--; G.lost++; G.streak = 0; G.mult = 1; shake = 0.6; G.slow = 0.6; spoil();
      onEvent('bad', { key: f.key, name: T.name, at, id: b.id, lives: G.lives });
      if (G.lives <= 0) finish(false, `${T.name === 'Fly' ? 'A fly' : T.name === 'Bee' ? 'A bee' : T.name === 'Mosquito' ? 'A mosquito' : 'A ' + T.name.toLowerCase()} got in the juice`);
      return;
    }
    if (f.hp > 1 && !fire) {
      f.crack(); f.vel.addScaledVector(dirW, 1.5); f.vel.y += 1.2; f.spin.multiplyScalar(2); f.hitCD = 0.22;
      juice.sparks(p, 14, '#fff2d8', 4); onEvent('crack', { id: b.id, at }); return;
    }
    fruits.splice(fruits.indexOf(f), 1);
    if (T.noCut) f.remove(); else halves.push(...f.cut(dirW, view));
    juice.spray(p, dirW, f.key === 'watermelon' ? 70 : 42, T.juice, 4.5 * ext.fs);
    flashes.add(p, dirW, f.r * 1.4, fire ? '#ff7a2a' : G.zap > 0 ? '#8ae8ff' : kn.spark);
    juice.sparks(p, perfect ? 26 : 10, fire ? '#ff7a2a' : kn.spark, perfect ? 9 : 7);
    b.slices++; G.slices++; if (fire) G.fireSlices++;
    b.stroke++; b.comboAt = at; b.comboCol = T.juice;
    if (G.mode === 'attract') return;
    G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak); const m = Math.min(4, 1 + Math.floor(G.streak / 6));
    if (m > G.mult) onEvent('mult', { m, at }); G.mult = m;
    const x2 = G.gold > 0 ? 2 : 1;
    const pts = (T.pts + (perfect ? 5 : 0)) * G.mult * x2; G.coins += pts; b.score += pts;
    if (perfect) G.perfects++;
    if (T.power === 'fire') { G.fire = 6; restyle(); onEvent('fire', { at, id: b.id }) }
    if (T.power === 'frost') { G.frost = 5; onEvent('frost', { at }) }
    if (T.power === 'gold') { G.gold = 8; onEvent('gold', { at }) }
    if (T.power === 'zap') { G.zap = 5; restyle(); fruits.filter(x => x.T.bad).forEach(x => { fruits.splice(fruits.indexOf(x), 1); zapBug(x, p) }); onEvent('zapOn', { at, id: b.id }) }
    if (f.key === 'coconut') G.coconuts++;
    if (T.seeds && cfg().seeds !== false) seeds.burst(p, 26, 4.5);
    // juice into the glass
    if (!T.power || T.power === 'gold' || T.power === 'frost') {
      const to = toWorld(glassAt.x, glassAt.y, 0), units = (perfect ? 1.5 : 1) * x2;
      juice.stream(p, to, perfect ? 22 : 14, T.juice, () => addFill(units, T.juice));
    }
    onEvent('slice', { key: f.key, at, id: b.id, pts, perfect, n: b.stroke });
  }
  function zapBug(f, from) {
    const p = f.pos.clone(); f.remove();
    bolts.add(from, p); juice.sparks(p, 24, '#8ae8ff', 6);
    if (G.mode === 'attract') return;
    G.zaps++; G.coins += 15 * G.mult; onEvent('zap', { at: toScreen(p), pts: 15 * G.mult });
  }
  function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = clamp(t, 0, 1); return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) }
  function cutTest(b) {
    if (!b.down || b.pts.length < 2) return;
    const a = b.pts[1], c = b.pts[0], len = Math.hypot(c.x - a.x, c.y - a.y), sdt = Math.max(1 / 120, c.t - a.t);
    const speed = len / sdt / innerHeight;
    if (speed < 0.9) { if (clockT - b.strokeT > 0.18) endStroke(b); return }
    b.strokeT = clockT;
    const dir = { x: (c.x - a.x) / (len || 1), y: (c.y - a.y) / (len || 1) };
    const fireK = G.fire > 0 ? 1.55 : 1;
    for (let i = fruits.length - 1; i >= 0; i--) {
      const f = fruits[i]; if (!f || f.hitCD > 0) continue;
      const s = toScreen(f.pos), r = f.r * ext.ppu * 0.92 * (f.T.bad ? 0.85 : fireK), d = segDist(s.x, s.y, a.x, a.y, c.x, c.y);
      if (d < r) slice(f, b, dir, !f.T.bad && !f.T.power && d < r * 0.3 && len > r * 0.6);
    }
    const sl = seeds.list;
    for (let i = sl.length - 1; i >= 0; i--) { const s = toScreen(sl[i].p); if (segDist(s.x, s.y, a.x, a.y, c.x, c.y) < 26) { sl.splice(i, 1); G.seeds++; G.coins += 2; onEvent('seed', { at: s }) } }
    if (boss && boss.phase !== 'gone') {
      const p = toScreen(boss.don.root.position), R = 1.2 * ext.ppu * ext.fs;
      if (segDist(p.x, p.y, a.x, a.y, c.x, c.y) < R && boss.cd <= 0) {
        boss.cd = 0.5;
        if (boss.phase === 'dive') {
          boss.hp--; boss.hurt = 0.6; shake = 0.4; G.bossHits++; boss.phase = 'back'; boss.t = 0;
          juice.sparks(boss.don.root.position, 50, '#ffd36a', 9); juice.spray(boss.don.root.position, V(dir.x, -dir.y, 0), 40, '#c02030', 5);
          onEvent('bossHit', { hp: boss.hp, max: boss.max, at: p, id: b.id });
          if (boss.hp <= 0) { boss.phase = 'gone'; boss.t = 0; onEvent('bossDown', {}); if (G.served >= G.L.goal) finish(true) }
        } else { juice.sparks(boss.don.root.position, 12, '#ffffff', 5); onEvent('tink', { at: p }) }
      }
    }
  }

  // ---------- the run ----------
  function clear() {
    fruits.forEach(f => f.remove()); fruits.length = 0; halves.forEach(h => h.remove()); halves.length = 0;
    seeds.clear(); bees.clear(); timers.length = 0;
    if (boss) { scene.remove(boss.don.root); boss = null }
  }
  function begin(mode, L) {
    clear(); G.mode = mode; G.L = L; G.paused = false;
    Object.assign(G, { served: 0, coins: 0, slices: 0, drops: 0, lives: 2, lost: 0, streak: 0, bestStreak: 0, mult: 1, slow: 0, rain: 0, rainT: 24, flyT: 3, powCD: 3,
      combos: 0, bestCombo: 0, perfects: 0, zaps: 0, coconuts: 0, fireSlices: 0, seeds: 0, bossHits: 0, fill: 0, layers: [],
      fire: 0, frost: 0, gold: 0, zap: 0, clock: 0, left: L ? L.time : mode === 'endless' ? 60 : 0, spawnT: 1.0, over: false });
    if (L && L.boss) { const don = makeDon(); scene.add(don.root); boss = { don, hp: L.boss, max: L.boss, phase: 'enter', t: 0, x: 0, y: ext.H + 4, vx: 0, cd: 0, hurt: 0, tx: 0, ty: 0, dropT: 3 } }
    blades.forEach(b => { b.score = 0; b.slices = 0; styleB(b) });
    onEvent('fill', { fill: 0, layers: [] });
  }
  function finish(won, why) {
    if (G.over) return; G.over = true;
    const L = G.L;
    let stars = 0, mis = false, clean = G.lost === 0;
    if (L && won) {
      const m = L.mission;
      mis = { combo: G.bestCombo >= m.n, combos: G.combos >= m.n, perfect: G.perfects >= m.n, zap: G.zaps >= m.n, coconut: G.coconuts >= m.n, fire: G.fireSlices >= m.n, seeds: G.seeds >= m.n, slices: G.slices >= m.n, boss: G.bossHits >= m.n, streak: G.bestStreak >= m.n }[m.t];
      stars = 1 + (mis ? 1 : 0) + (clean ? 1 : 0);
    }
    setTimeout(() => onEvent('end', { won, why, stars, mis, clean }), won ? 900 : 700);
  }
  function dropped(f) {
    if (f.T.bad || f.T.power || G.mode === 'attract' || G.over) return;
    G.drops++; if (G.streak >= 3) onEvent('drop', { at: toScreen(f.pos), streak: G.streak }); G.streak = 0; G.mult = 1;
  }

  // autopilot knife for the menu (and ?auto testing)
  const ai = { t: 0, from: null, to: null, dur: 0.12, wait: 0 };
  function autopilot(dt) {
    if (ai.from) {
      ai.t += dt; const k = Math.min(1, ai.t / ai.dur);
      bladeMove('ai', lerp(ai.from.x, ai.to.x, k), lerp(ai.from.y, ai.to.y, k));
      if (k >= 1) { ai.from = null; bladeEnd('ai'); ai.wait = 0.15 + Math.random() * 0.3 }
      return;
    }
    ai.wait -= dt; if (ai.wait > 0) return;
    const c = fruits.filter(f => !f.T.bad && f.vel.y < ext.H * 0.5 && f.pos.y > -ext.H * 0.4 && !f.flyer);
    if (!c.length) return;
    const f = c[0], s = toScreen(f.pos), a = Math.random() * Math.PI * 2, R = Math.max(70, f.r * ext.ppu * 2.2);
    ai.from = { x: s.x - Math.cos(a) * R, y: s.y - Math.sin(a) * R }; ai.to = { x: s.x + Math.cos(a) * R, y: s.y + Math.sin(a) * R }; ai.t = 0;
  }

  const lookAt = V();
  function update(dt) {
    dt = Math.min(dt, 1 / 20);
    if (G.paused) return;
    const rdt = dt;
    if (G.slow > 0) { G.slow -= rdt; dt *= 0.35 } else if (G.frost > 0) dt *= 0.45;
    clockT += dt; G.clock += rdt;
    const L = cfg(), g = grav(), live = G.mode !== 'menu' && !G.over;
    for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].f; timers.splice(i, 1); if (live) f() } }
    if (live) {
      G.powCD -= dt;
      const ramp = G.mode === 'endless' ? Math.min(1.7, 1 + G.clock / 120) : 1;
      G.spawnT -= dt;
      const busy = boss && boss.phase === 'dive';
      if (G.spawnT <= 0 && !busy) { const pats = L.pats.filter(p => G.mode !== 'endless' || G.clock > 20 || p !== 'big'); G.spawnT = pattern(pick(pats)) / (L.rate * ramp) + 0.15 }
      if (G.mode === 'story' || G.mode === 'endless') {
        G.left -= rdt;
        if (G.left <= 0) { G.left = 0; G.mode === 'endless' ? finish(true, 'Time up!') : finish(false, 'Time up! The customers walked off') }
        // fruit rain: a few seconds of good fruit only
        G.rainT -= rdt;
        if (G.rainT <= 0 && G.rain <= 0 && !boss) { G.rain = 4; G.rainT = 26 + Math.random() * 8; onEvent('rain', {}) }
        if (G.rain > 0) { G.rain -= rdt; G.rainSpawn = (G.rainSpawn || 0) - dt; if (G.rainSpawn <= 0) { G.rainSpawn = 0.17; const x = (Math.random() * 2 - 1) * ext.W * 0.7; tossAt(x, x * 0.5, 0.4 + Math.random() * 0.5, chooseKey(true)) } }
      }
      const fly = G.mode === 'endless' ? Math.min(0.5, L.fly + G.clock / 400) : L.fly;
      if (fly && G.rain <= 0) { G.flyT -= dt; if (G.flyT <= 0) { G.flyT = (2 + Math.random() * 3) / fly / 5; flyers() } }
    }
    // power timers (real time)
    if (G.fire > 0) { G.fire -= rdt; if (G.fire <= 0) { restyle(); onEvent('powEnd', { k: 'fire' }) } }
    if (G.zap > 0) { G.zap -= rdt; if (G.zap <= 0) { restyle(); onEvent('powEnd', { k: 'zap' }) } }
    if (G.frost > 0) { G.frost -= rdt; if (G.frost <= 0) onEvent('powEnd', { k: 'frost' }) }
    if (G.gold > 0) { G.gold -= rdt; if (G.gold <= 0) onEvent('powEnd', { k: 'gold' }) }
    // fruit
    for (let i = fruits.length - 1; i >= 0; i--) {
      const f = fruits[i]; f.age += dt; if (f.hitCD > 0) f.hitCD -= dt;
      if (f.ring) { const k = 1 + Math.sin(f.age * 9) * 0.08; f.ring.material.opacity = 0.55 + Math.sin(f.age * 9) * 0.25; f.ring.scale.setScalar(f.B.r * (f.flyer ? 2.6 : 2.5) * k) }
      if (f.flyer) {
        const F = f.flyer;
        if (f.key === 'fly') { F.zig -= dt; if (F.zig <= 0) { F.zig = 0.35 + Math.random() * 0.4; F.vy = (Math.random() - 0.5) * ext.H * 0.5 } f.g.position.y += (F.vy || 0) * dt; f.g.position.y = clamp(f.g.position.y, -ext.H * 0.5, ext.H * 0.8) }
        else f.g.position.y = F.y0 + Math.sin(f.age * F.f + F.ph) * F.amp + Math.sin(f.age * 7.3) * 0.08;
        f.g.position.x += f.vel.x * dt;
        f.wings.forEach(w => { w.rotation.z = w.userData.wing * Math.sin(f.age * 60) * 0.6 });
        f.g.rotation.z = Math.cos(f.age * F.f + F.ph) * 0.3;
        if (Math.abs(f.pos.x) > ext.W + 2.5 && f.age > 1) { fruits.splice(i, 1); f.remove() }
        continue;
      }
      f.vel.y -= g * dt;
      f.g.position.addScaledVector(f.vel, dt);
      f.g.rotation.x += f.spin.x * dt; f.g.rotation.y += f.spin.y * dt; f.g.rotation.z += f.spin.z * dt;
      if (f.pos.y < -ext.H - 2.2 && f.vel.y < 0 || Math.abs(f.pos.x) > ext.W + 3) { fruits.splice(i, 1); f.remove(); dropped(f) }
    }
    for (let i = halves.length - 1; i >= 0; i--) {
      const h = halves[i]; h.age += dt; h.vel.y -= g * dt;
      h.g.position.addScaledVector(h.vel, dt); h.g.rotation.x += h.spin.x * dt; h.g.rotation.y += h.spin.y * dt; h.g.rotation.z += h.spin.z * dt; h.sync();
      if (h.g.position.y < -ext.H - 3) { halves.splice(i, 1); h.remove() }
    }
    // knives
    blades.forEach(b => {
      if (b.down && performance.now() - b.last > 250) bladeEnd(b.id);
      cutTest(b);
      const recent = b.pts.filter(p => clockT - p.t < 0.11);
      if (b.down && recent.length >= 2) b.trail.set(recent.map(p => toWorld(p.x, p.y, 3)), (G.fire > 0 ? 0.16 : 0.09) * (ext.D - 3) / 13, camera.position); else b.trail.hide();
      b.trail.U.uT.value = clockT;
      if (b.pts[0]) lookAt.copy(toWorld(b.pts[0].x, b.pts[0].y));
    });
    if (G.mode === 'attract' || G.auto) autopilot(dt);
    // Don Bhinbhin
    if (boss) {
      const B = boss, H = ext.H, W = ext.W; B.t += dt; B.cd -= dt; B.hurt -= dt;
      const px = B.x, topY = H * 0.36;
      if (B.phase === 'enter') { B.y = lerp(B.y, topY, 0.03); B.x = Math.sin(B.t) * W * 0.3; if (B.t > 2.5) { B.phase = 'hover'; B.t = 0; onEvent('bossIn', {}) } }
      else if (B.phase === 'hover') {
        B.x = Math.sin(clockT * 0.6) * W * 0.5; B.y = lerp(B.y, topY + Math.sin(clockT * 1.7) * 0.4, 0.06);
        B.dropT -= dt; if (B.dropT <= 0 && live) { B.dropT = 2.4; spawnFlyer('mosquito', B.x > 0 ? 1 : -1, B.y - 1.5); onEvent('bossCall', {}) }
        if (B.t > 4.2 && live) { B.phase = 'dive'; B.t = 0; B.tx = (Math.random() - 0.5) * W * 0.8; B.ty = -H * 0.15 + Math.random() * H * 0.25; onEvent('bossDive', {}) }
      } else if (B.phase === 'dive') { B.x = lerp(B.x, B.tx, 0.07); B.y = lerp(B.y, B.ty, 0.07); if (B.t > 2.2) { B.phase = 'back'; B.t = 0 } }
      else if (B.phase === 'back') { B.y = lerp(B.y, topY, 0.05); B.x = lerp(B.x, Math.sin(clockT * 0.6) * W * 0.5, 0.05); if (B.t > 1.5) { B.phase = 'hover'; B.t = 0 } }
      else if (B.phase === 'gone') { B.y += dt * 9; B.x += dt * 6; B.don.root.rotation.z += dt * 6 }
      B.vx = (B.x - px) / Math.max(dt, 1e-3);
      B.don.root.position.set(B.x, B.y, -0.6); B.don.root.scale.setScalar(ext.fs * 1.15);
      B.don.update(dt, B.vx, B.phase === 'dive' && B.t > 0.4, B.hurt);
    }
    // effects
    juice.update(dt, g, innerHeight * 0.9 * eng.pr / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / 2);
    flashes.update(dt); seeds.update(dt, g); bolts.update(rdt);
    bees.update(dt, lookAt, V(ext.W, ext.H, 0));
    world.update(rdt);
    if (shake > 0) { shake -= rdt; const k = shake * 0.25; camera.position.set((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, ext.D) } else camera.position.set(0, 0, ext.D);
  }

  return {
    G, ext, update, begin, fit, setKnife, setBladeKnife, fruits, bladeMove, bladeEnd, bladeDrop, toScreen, toWorld, blades,
    spawn: (k, x, y) => launch(k, V(x, y, 0), V(0, 0, 0)), spawnFlyer, pattern,
    setGlass(x, y) { glassAt = { x, y } },
    get boss() { return boss },
    get mode() { return G.mode },
    stop() { G.mode = 'menu'; clear(); blades.forEach(b => b.trail.hide()) },
  };
}
