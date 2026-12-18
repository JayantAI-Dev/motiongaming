// The game: tossing fruit, knives (any number: mouse, fingers, camera hands, phones), cutting,
// juice orders filling the jars on Nani's cart, Moti's monkeys (throwers, snatchers and the boss),
// beehives, mirchi fire, pomegranate seeds, wind, stars.
import * as THREE from 'three';
import { Fruit, TYPES, BAD_KEYS } from './fruit.js?v=2';
import { makeJuice, makeTrail, makeFlashes, makeSeeds, makeBees, KNIVES } from './fx.js?v=2';
import { makeMonkey } from './monkey.js?v=2';
import { RECIPES, CUSTOMERS } from './levels.js?v=2';
import { clamp, lerp } from './scene.js?v=2';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const pick = a => a[(Math.random() * a.length) | 0];

export function createGame(eng, world, onEvent = () => {}) {
  const { scene, camera } = eng;
  const play = new THREE.Group(); scene.add(play);
  const juice = makeJuice(scene), flashes = makeFlashes(scene), seeds = makeSeeds(scene), bees = makeBees(scene);
  const ext = { W: 8, H: 5, ppu: 50, D: 16 };
  const G = { mode: 'attract', L: null, paused: false };
  const fruits = [], halves = [], blades = new Map(), monkeys = [], snatchers = [];
  let boss = null, shake = 0, clockT = 0;

  // ---------- screen shape ----------
  function fit(w, h) {
    const asp = w / h, tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // keep at least ~10 units of width and 11 of height in view
    const D = Math.max(16, 5.2 / (tan * asp), 5.6 / tan);
    ext.D = Math.min(34, D); ext.H = ext.D * tan; ext.W = ext.H * asp; ext.ppu = h / (2 * ext.H);
    ext.fs = clamp(ext.H / 6.2, 1, 1.45);
    camera.position.set(0, 0, ext.D); camera.lookAt(0, 0, 0);
    world.layout(ext.W, ext.H, G.L ? G.L.jars : 2);
    monkeys.forEach((m, i) => placeSeat(m, i));
  }
  eng.onResize(fit);
  const grav = () => ext.H * 2 * 0.62;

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
  function blade(id) {
    let b = blades.get(id);
    if (!b) { b = { id, pts: [], trail: makeTrail(scene), stroke: 0, strokeT: 0, last: 0, down: false, owner: id, hits: new Set(), score: 0, slices: 0, k: null }; b.trail.style(knife, false); blades.set(id, b) }
    return b;
  }
  // a knife moved to screen point (x, y). down = false lifts it (no cutting, no trail).
  function bladeMove(id, x, y, down = true) {
    const b = blade(id), t = clockT;
    if (!down) { endStroke(b); b.down = false; b.pts.length = 0; b.trail.hide(); return }
    if (!b.down) { b.pts.length = 0; b.down = true }
    b.pts.unshift({ x, y, t }); if (b.pts.length > 40) b.pts.pop();
    b.last = performance.now();
  }
  function bladeEnd(id) { const b = blades.get(id); if (b) bladeMove(id, 0, 0, false) }
  function bladeDrop(id) { const b = blades.get(id); if (b) { b.trail.dispose(); blades.delete(id) } }
  function setKnife(k) { knife = k; blades.forEach(b => b.trail.style(b.k || k, G.fire > 0)) }
  function setBladeKnife(id, k) { const b = blade(id); b.k = k; b.trail.style(k, G.fire > 0) }
  function endStroke(b) {
    if (b.stroke >= 3) { G.combos++; const bonus = b.stroke * 5 * G.mult, tb = b.stroke - 2; G.coins += bonus; b.score += bonus; G.left += tb; if (b.stroke >= 4) G.slow = 0.6; onEvent('combo', { n: b.stroke, at: b.comboAt, bonus, id: b.id, time: tb }) }
    if (b.stroke > G.bestCombo) G.bestCombo = b.stroke;
    b.stroke = 0; b.hits.clear();
  }

  // ---------- orders ----------
  function newOrder(i) {
    const L = G.L, fs = L ? L.fruits : ['mango', 'mosambi', 'banana', 'watermelon'];
    let pool = RECIPES.filter(r => Object.keys(r.f).every(k => fs.includes(k)));
    if (L && L.recipes) pool = RECIPES.filter(r => L.recipes.includes(r.name));
    if (!pool.length) pool = RECIPES.slice(0, 2);
    const r = pick(pool);
    const need = []; Object.entries(r.f).forEach(([k, n]) => { for (let j = 0; j < n; j++) need.push(k) });
    const o = { i, name: r.name, who: pick(CUSTOMERS), need, got: need.map(() => false), pending: 0, done: false, servedT: -1 };
    world.jars[i].reset(); G.orders[i] = o; onEvent('order', { i, o });
    return o;
  }
  function wanted() { const w = []; G.orders.forEach(o => { if (o && !o.done) o.need.forEach((k, j) => { if (!o.got[j]) w.push(k) }) }); return w }
  // give a cut fruit to the first glass that wants it (golden mango: any glass)
  function claim(key, wild) {
    for (const o of G.orders) {
      if (!o || o.done) continue;
      const j = o.need.findIndex((k, j2) => !o.got[j2] && (wild || k === key));
      if (j >= 0) { o.got[j] = true; o.pending++; return { o, j } }
    }
    return null;
  }
  function arrive(o, color) {
    o.pending--; world.jars[o.i].add(color, 1 / o.need.length);
    onEvent('fill', { o });
    if (!o.done && o.got.every(Boolean) && o.pending <= 0) {
      o.done = true; o.servedT = 0; world.jars[o.i].straw.visible = true;
      const pay = (20 + o.need.length * 10) * G.mult; G.coins += pay; G.served++; G.left += 4;
      onEvent('served', { o, pay, time: 4 });
    }
  }

  // ---------- monkeys ----------
  function placeSeat(m, i) { m.root.position.copy(world.seats[i]); m.root.scale.setScalar(0.62 * world.balconyScale); m.root.rotation.y = i ? -0.5 : 0.5 }
  function setupMonkeys() {
    monkeys.forEach(m => scene.remove(m.root)); monkeys.length = 0;
    snatchers.forEach(s => scene.remove(s.m.root)); snatchers.length = 0;
    if (boss) { scene.remove(boss.m.root); scene.remove(boss.vine); boss = null }
    for (let i = 0; i < 2; i++) { const m = makeMonkey('macaque'); scene.add(m.root); placeSeat(m, i); m.next = 1 + Math.random() * 3; monkeys.push(m) }
    if (G.L && G.L.boss) {
      const m = makeMonkey('langur', true); scene.add(m.root);
      const vine = vineMesh(); scene.add(vine);
      boss = { m, vine, hp: G.L.boss, max: G.L.boss, phase: 'enter', t: 0, y: ext.H + 3, x: 0, dizzy: 0 };
    }
  }
  const vineMat = new THREE.MeshStandardMaterial({ color: '#4a6a22', roughness: 0.8 });
  function vineMesh() { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), vineMat); m.geometry.translate(0, 0.5, 0); return m }
  function spawnSnatcher(target) {
    const m = makeMonkey('macaque'); m.st.mood = 'hang'; scene.add(m.root);
    const vine = vineMesh(); scene.add(vine);
    const s = { m, vine, target, x: target.pos.x, y: ext.H + 2.5, phase: 'down', hold: null, t: 0 };
    m.root.rotation.z = Math.PI; m.root.scale.setScalar(0.62 * world.balconyScale);
    snatchers.push(s); onEvent('snatcher', {});
  }
  function shooSnatcher(s, b) {
    if (s.phase === 'flee') return;
    s.phase = 'flee'; s.m.shoo(); G.shoo++; onEvent('shoo', { at: toScreen(s.m.root.position), id: b && b.id });
    if (s.hold) { const f = s.hold; s.hold = null; f.held = false; f.vel.set((Math.random() - 0.5) * 2, 2.5, 0) }
  }

  // ---------- spawning ----------
  function chooseKey() {
    const L = G.L, r = Math.random();
    if (G.rain > 0) return pick(L ? L.fruits : ['mango', 'mosambi', 'banana', 'watermelon']);
    const bad = G.mode === 'endless' ? Math.min(0.2, 0.08 + G.clock / 900) : G.mode === 'attract' ? 0.08 : (L && L.bad) || 0;
    const tossBad = (L && L.bads ? L.bads : ['rotten', 'beetle']).filter(k => !TYPES[k].flyer);
    if (bad && r < bad && tossBad.length) return pick(tossBad);
    if (L && L.chilli && r < bad + L.chilli) return 'chilli';
    if ((L ? L.gold : G.mode === 'endless' ? 0.03 : 0) && r < bad + ((L && L.chilli) || 0) + (L ? L.gold : 0.03)) return 'golden';
    const w = wanted();
    if (w.length && Math.random() < 0.6) return pick(w);
    return pick(L ? L.fruits : ['mango', 'mosambi', 'banana', 'watermelon', 'guava', 'pineapple', 'pomegranate']);
  }
  function launch(key, from, vel) {
    const f = new Fruit(key, play); f.g.position.copy(from); f.vel.copy(vel); f.g.scale.setScalar(ext.fs); f.r = f.B.r * ext.fs; fruits.push(f);
    if (key === 'hive') f.spin.multiplyScalar(0.4);
    return f;
  }
  // bugs fly across in wobbly lines (they don't fall)
  function spawnFlyer(key) {
    const s = Math.random() < 0.5 ? -1 : 1, y = (Math.random() * 1.1 - 0.35) * ext.H;
    const f = launch(key, V(-s * (ext.W + 1.2), y, 0.3), V(s * ext.W * (0.32 + Math.random() * 0.22), 0, 0));
    f.flyer = { y0: y, ph: Math.random() * 6, amp: 0.4 + Math.random() * 0.9, f: 1.4 + Math.random() * 1.6 };
    f.g.scale.setScalar(ext.fs * 1.5); f.r = f.B.r * ext.fs * 1.5; f.spin.set(0, 0, 0); f.g.rotation.set(0.25, s * Math.PI / 2, 0);
    if (f.halo) f.halo.visible = false;
  }
  function toss(n) {
    const g = grav(), H = ext.H, W = ext.W;
    for (let i = 0; i < n; i++) {
      const x = (Math.random() * 2 - 1) * W * 0.62, top = H * (0.25 + Math.random() * 0.6), h = top + H + 1.2;
      const vy = Math.sqrt(2 * g * h), tf = 2 * vy / g;
      const tx = (Math.random() * 2 - 1) * W * 0.35;
      launch(chooseKey(), V(x, -H - 1.2, (Math.random() - 0.5) * 0.6), V((tx - x) / tf * 1.2, vy, 0));
    }
  }
  function monkeyThrow(m, i) {
    m.throwAnim();
    setTimeout(() => {
      if (G.mode === 'menu') return;
      const from = m.hand(1).clone(); from.z = 0;
      const g = grav(), tx = (Math.random() - 0.5) * ext.W * 0.8, ty = (Math.random() - 0.3) * ext.H * 0.6;
      const tf = 1.0 + Math.random() * 0.4, vx = (tx - from.x) / tf, vy = (ty - from.y) / tf + 0.5 * g * tf;
      launch(chooseKey(), from, V(vx, vy * 0.85, 0));
      onEvent('throw', { i });
    }, 260);
  }
  function bossThrow() {
    const m = boss.m; m.throwAnim();
    setTimeout(() => {
      const from = m.root.position.clone(); from.z = 0; from.y -= 0.5;
      const n = 3 + ((Math.random() * 3) | 0), g = grav();
      for (let k = 0; k < n; k++) {
        const tx = (k / (n - 1) - 0.5) * ext.W * 1.2, tf = 1.1;
        launch(k === 1 && Math.random() < 0.5 ? pick(['rotten', 'beetle']) : chooseKey(), from.clone().add(V((Math.random() - 0.5) * 0.6, 0, 0)), V((tx - from.x) / tf, 2 + Math.random() * 2, 0));
      }
      onEvent('basket', {});
    }, 260);
  }

  // ---------- cutting ----------
  const tmpA = V(), tmpB = V();
  function slice(f, b, dirScreen) {
    const p = f.pos.clone();
    const dirW = V(dirScreen.x, -dirScreen.y, 0).normalize();
    const view = p.clone().sub(camera.position).normalize();
    const fire = G.fire > 0;
    if (f.hp > 1 && !fire) {
      f.crack(); f.vel.addScaledVector(dirW, 1.5); f.vel.y += 1.2; f.spin.multiplyScalar(2); f.hitCD = 0.22;
      juice.sparks(p, 14, '#fff2d8', 4); onEvent('crack', { f, id: b.id, at: toScreen(p) }); return;
    }
    if (f.flyer) { fruits.splice(fruits.indexOf(f), 1); f.remove() }
    else { const hs = f.cut(dirW, view); halves.push(...hs); fruits.splice(fruits.indexOf(f), 1) }
    const T = f.T, at = toScreen(p);
    juice.spray(p, dirW, f.key === 'watermelon' ? 70 : 42, T.juice, 4.5 * ext.fs);
    const kn = b.k || knife; flashes.add(p, dirW, f.r * 1.4, fire ? '#ff7a2a' : kn.spark);
    juice.sparks(p, 10, fire ? '#ff7a2a' : kn.spark, 7);
    if (T.bad || f.key === 'hive') {
      if (f.key === 'hive' || f.key === 'bee') bees.release(p, f.key === 'bee' ? 10 : 26);
      juice.spray(p, dirW, 60, T.juice, 5 * ext.fs, 1.3);
      G.lives--; G.hives++; G.lost++; G.streak = 0; shake = 0.6; G.slow = 0.7;
      onEvent('bad', { key: f.key, name: T.name, at, id: b.id, lives: G.lives });
      if (G.lives <= 0) finish(false, `Yuck! ${T.name === 'Fly' ? 'A fly' : T.name === 'Bee' ? 'A bee' : 'A ' + T.name.toLowerCase()} got in the juice`);
      return;
    }
    b.slices++; G.slices++; if (fire) G.fireSlices++;
    b.stroke++; b.comboAt = at;
    G.streak++; G.bestStreak = Math.max(G.bestStreak || 0, G.streak); G.mult = Math.min(4, 1 + Math.floor(G.streak / 6));
    if (G.streak > 0 && G.streak % 6 === 0 && G.mult <= 4) onEvent('mult', { m: G.mult, at });
    const pts = T.pts * G.mult; G.coins += pts; b.score += pts;
    if (f.key === 'chilli') { G.fire = 6; blades.forEach(x => x.trail.style(x.k || knife, true)); onEvent('fire', { at, id: b.id }) }
    if (f.key === 'coconut') G.coconuts++;
    if (f.key === 'golden') G.golden++;
    if (T.seeds) seeds.burst(p, 26, 4.5);
    // juice into a glass
    const c = T.power || T.hazard ? null : claim(f.key, T.wild);
    if (c) { const jar = world.jars[c.o.i].top(); juice.stream(p, jar, 18, T.juice, () => arrive(c.o, T.juice)) }
    onEvent('slice', { key: f.key, at, id: b.id, useful: !!c, pts });
  }
  // distance from point to segment, in px
  function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = clamp(t, 0, 1); return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) }
  function cutTest(b, dt) {
    if (!b.down || b.pts.length < 2) return;
    const a = b.pts[1], c = b.pts[0], len = Math.hypot(c.x - a.x, c.y - a.y), sdt = Math.max(1 / 120, c.t - a.t);
    const speed = len / sdt / innerHeight; // screen heights per second
    if (speed < 0.9) { if (clockT - b.strokeT > 0.18) endStroke(b); return }
    b.strokeT = clockT;
    const dir = { x: (c.x - a.x) / (len || 1), y: (c.y - a.y) / (len || 1) };
    const fireK = G.fire > 0 ? 1.55 : 1;
    for (let i = fruits.length - 1; i >= 0; i--) {
      const f = fruits[i]; if (f.held || (f.hitCD > 0)) continue;
      const s = toScreen(f.pos), r = f.r * ext.ppu * 0.92 * fireK;
      if (segDist(s.x, s.y, a.x, a.y, c.x, c.y) < r) slice(f, b, dir);
    }
    // seeds
    const sl = seeds.list;
    for (let i = sl.length - 1; i >= 0; i--) { const s = toScreen(sl[i].p); if (segDist(s.x, s.y, a.x, a.y, c.x, c.y) < 26) { sl.splice(i, 1); G.seeds++; G.coins += 2; onEvent('seed', { at: s }) } }
    // monkeys
    snatchers.forEach(s => { if (s.phase === 'flee') return; const p = toScreen(s.m.root.position.clone().add(V(0, -0.5 * world.balconyScale, 0))); if (segDist(p.x, p.y, a.x, a.y, c.x, c.y) < 0.8 * ext.ppu * world.balconyScale) shooSnatcher(s, b) });
    if (boss && boss.phase === 'low' && boss.dizzy <= 0) {
      const p = toScreen(boss.m.root.position.clone().add(V(0, -0.6, 0)));
      if (segDist(p.x, p.y, a.x, a.y, c.x, c.y) < 1.3 * ext.ppu) {
        boss.hp--; boss.dizzy = 1; boss.m.shoo(); G.bossHits++; shake = 0.35; boss.phase = 'up'; boss.t = 0;
        juice.sparks(boss.m.root.position, 40, '#ffd36a', 8);
        onEvent('bossHit', { hp: boss.hp, max: boss.max, at: p, id: b.id });
        if (boss.hp <= 0) { boss.phase = 'gone'; onEvent('bossDown', {}) }
      }
    }
  }

  // ---------- the run ----------
  function clear() {
    fruits.forEach(f => f.remove()); fruits.length = 0; halves.forEach(h => h.remove()); halves.length = 0;
    seeds.clear(); bees.clear();
  }
  function begin(mode, L, opt = {}) {
    clear(); G.mode = mode; G.L = L; G.paused = false;
    Object.assign(G, { served: 0, coins: 0, slices: 0, drops: 0, lives: 2, lost: 0, streak: 0, bestStreak: 0, mult: 1, slow: 0, rain: 0, rainT: 22, flyT: 4, combos: 0, bestCombo: 0, shoo: 0, hives: 0, coconuts: 0, fireSlices: 0, seeds: 0, golden: 0, bossHits: 0,
      fire: 0, clock: 0, left: L ? L.time : mode === 'endless' ? 60 : 0, spawnT: 1.2, snatchT: 6, over: false, orders: [], wind: 0, windT: 0 });
    world.layout(ext.W, ext.H, L ? L.jars : mode === 'endless' ? 3 : 2);
    world.jars.forEach(j => j.reset());
    if (mode !== 'attract') { const n = L ? L.jars : 3; for (let i = 0; i < n; i++) newOrder(i) }
    setupMonkeys();
    blades.forEach(b => { b.score = 0; b.slices = 0; b.trail.style(b.k || knife, false) });
  }
  function finish(won, why) {
    if (G.over) return; G.over = true;
    const L = G.L;
    let stars = 0, mis = false, clean = G.lost === 0;
    if (L && won) {
      const m = L.mission;
      mis = { combo: G.bestCombo >= m.n, combos: G.combos >= m.n, shoo: G.shoo >= m.n, nohive: G.hives === 0, coconut: G.coconuts >= m.n, fire: G.fireSlices >= m.n, seeds: G.seeds >= m.n, slices: G.slices >= m.n, boss: G.bossHits >= m.n, streak: G.bestStreak >= m.n }[m.t];
      stars = 1 + (mis ? 1 : 0) + (clean ? 1 : 0);
    }
    setTimeout(() => onEvent('end', { won, why, stars, mis, clean }), won ? 900 : 600);
  }
  function dropped(f, how) {
    if (f.T.hazard || f.T.power || f.T.bad) return;
    if (G.mode === 'attract') return;
    G.drops++; G.streak = 0; G.mult = 1; monkeys.forEach(m => m.laugh());
    onEvent('drop', { key: f.key, how, at: toScreen(f.pos) });
  }

  // autopilot knife for the menu (and ?auto testing): swipes through fruit near the top of their arc
  const ai = { t: 0, from: null, to: null, dur: 0.12, wait: 0 };
  function autopilot(dt) {
    if (ai.from) {
      ai.t += dt; const k = Math.min(1, ai.t / ai.dur);
      bladeMove('ai', lerp(ai.from.x, ai.to.x, k), lerp(ai.from.y, ai.to.y, k));
      if (k >= 1) { ai.from = null; bladeEnd('ai'); ai.wait = 0.15 + Math.random() * 0.3 }
      return;
    }
    ai.wait -= dt; if (ai.wait > 0) return;
    const c = fruits.filter(f => !f.T.hazard && !f.T.bad && f.vel.y < ext.H * 0.5 && f.pos.y > -ext.H * 0.4 && !f.held);
    if (!c.length) return;
    const f = c[0], s = toScreen(f.pos), a = Math.random() * Math.PI * 2, R = Math.max(70, f.r * ext.ppu * 2.2);
    ai.from = { x: s.x - Math.cos(a) * R, y: s.y - Math.sin(a) * R }; ai.to = { x: s.x + Math.cos(a) * R, y: s.y + Math.sin(a) * R }; ai.t = 0;
  }

  let lookAt = V();
  function update(dt) {
    dt = Math.min(dt, 1 / 20);
    if (G.paused) return;
    const rdt = dt;
    if (G.slow > 0) { G.slow -= dt; dt *= 0.35 }
    clockT += dt; G.clock += dt;
    const L = G.L, g = grav();
    // spawning
    if (G.mode !== 'menu' && !G.over) {
      const ramp = G.mode === 'endless' ? Math.min(1.6, 0.7 + G.clock / 120) : 1;
      const rate = G.mode === 'attract' ? 0.45 : (L ? L.rate : 0.6) * ramp;
      G.spawnT -= dt;
      if (G.spawnT <= 0) {
        const throwP = G.mode === 'attract' ? 0.3 : L ? (L.throw || 0) : 0.4;
        if (Math.random() < throwP) { const i = (Math.random() * 2) | 0; monkeyThrow(monkeys[i], i) }
        else toss(Math.random() < 0.3 * ramp ? 2 + ((Math.random() * 2 * ramp) | 0) : 1);
        G.spawnT = (0.6 + Math.random() * 0.9) / rate;
      }
      const snP = G.mode === 'endless' ? 0.12 : L ? L.snatch || 0 : 0;
      if (snP) { G.snatchT -= dt; if (G.snatchT <= 0) { G.snatchT = (3 + Math.random() * 4) / (snP * 5); const t = fruits.find(f => !f.T.hazard && !f.T.bad && !f.T.power && !f.held && !f.snatched && f.vel.y > 0 && Math.abs(f.pos.x) < ext.W * 0.7); if (t) { t.snatched = true; spawnSnatcher(t) } } }
      if ((G.mode === 'story' || G.mode === 'endless') && !G.over) {
        G.left -= rdt;
        if (G.left <= 0) { G.left = 0; G.mode === 'endless' ? finish(true, 'Time up!') : finish(false, 'Time up! The customers walked off') }
        // fruit rain: a few seconds of good fruit only, every so often
        G.rainT -= rdt;
        if (G.rainT <= 0 && G.rain <= 0 && !(L && L.boss)) { G.rain = 4.5; G.rainT = 24 + Math.random() * 8; onEvent('rain', {}) }
        if (G.rain > 0) { G.rain -= rdt; G.rainSpawn = (G.rainSpawn || 0) - dt; if (G.rainSpawn <= 0) { G.rainSpawn = 0.16; toss(1) } }
        // bugs flying across
        const fly = G.mode === 'endless' ? Math.min(0.5, 0.15 + G.clock / 300) : (L && L.fly) || 0;
        const flyKinds = (L && L.bads ? L.bads : ['fly', 'bee']).filter(k => TYPES[k].flyer);
        if (fly && flyKinds.length && G.rain <= 0) { G.flyT -= dt; if (G.flyT <= 0) { G.flyT = (2 + Math.random() * 3) / fly; spawnFlyer(pick(flyKinds)) } }
      }
    }
    if (G.fire > 0) { G.fire -= dt; if (G.fire <= 0) { blades.forEach(b => b.trail.style(b.k || knife, false)); onEvent('fireEnd', {}) } }
    // wind
    if (L && L.wind) { G.windT += dt; G.wind = Math.sin(G.windT * 0.35) * L.wind * ext.H * 0.35 + Math.sin(G.windT * 1.3) * L.wind * ext.H * 0.08 } else G.wind = 0;
    // fruit
    for (let i = fruits.length - 1; i >= 0; i--) {
      const f = fruits[i]; f.age += dt; if (f.hitCD > 0) f.hitCD -= dt;
      if (f.held) continue;
      if (f.flyer) {
        const F = f.flyer; f.g.position.x += f.vel.x * dt; f.g.position.y = F.y0 + Math.sin(f.age * F.f + F.ph) * F.amp + Math.sin(f.age * 7.3) * 0.08;
        f.wings.forEach(w => { w.rotation.z = w.userData.wing * Math.sin(f.age * 60) * 0.6 });
        f.g.rotation.z = Math.cos(f.age * F.f + F.ph) * 0.3;
        if (Math.abs(f.pos.x) > ext.W + 2.5 && f.age > 1) { fruits.splice(i, 1); f.remove() }
        continue;
      }
      f.vel.y -= g * dt; f.vel.x += G.wind * dt;
      f.g.position.addScaledVector(f.vel, dt);
      f.g.rotation.x += f.spin.x * dt; f.g.rotation.y += f.spin.y * dt; f.g.rotation.z += f.spin.z * dt;
      if (f.pos.y < -ext.H - 2.2 && f.vel.y < 0 || Math.abs(f.pos.x) > ext.W + 3) { fruits.splice(i, 1); f.remove(); dropped(f, 'fell') }
    }
    for (let i = halves.length - 1; i >= 0; i--) {
      const h = halves[i]; h.age += dt; h.vel.y -= g * dt; h.vel.x += G.wind * dt * 0.5;
      h.g.position.addScaledVector(h.vel, dt); h.g.rotation.x += h.spin.x * dt; h.g.rotation.y += h.spin.y * dt; h.g.rotation.z += h.spin.z * dt; h.sync();
      if (h.g.position.y < -ext.H - 3) { halves.splice(i, 1); h.remove() }
    }
    // knives
    blades.forEach(b => {
      if (b.down && performance.now() - b.last > 250) { /* stale knife (lost hand / phone): lift it */ bladeEnd(b.id) }
      cutTest(b, dt);
      // trail through recent points
      const recent = b.pts.filter(p => clockT - p.t < 0.11);
      if (b.down && recent.length >= 2) b.trail.set(recent.map(p => toWorld(p.x, p.y, 3)), (G.fire > 0 ? 0.16 : 0.09) * (ext.D - 3) / 13, camera.position); else b.trail.hide();
      b.trail.U.uT.value = clockT;
      if (b.pts[0]) lookAt.copy(toWorld(b.pts[0].x, b.pts[0].y));
    });
    if (G.mode === 'attract' || G.auto) autopilot(dt);
    // monkeys on the balconies
    monkeys.forEach((m, i) => { m.update(dt, lookAt) });
    // snatchers swing down on a vine
    for (let i = snatchers.length - 1; i >= 0; i--) {
      const s = snatchers[i], m = s.m, f = s.target, bs = world.balconyScale; s.t += dt;
      if (s.phase === 'down') {
        if (!f.alive || !fruits.includes(f)) { s.phase = 'up' }
        else { s.x = lerp(s.x, f.pos.x, 0.12); s.y = lerp(s.y, f.pos.y + 1.0 * bs, 0.09); if (Math.hypot(s.x - f.pos.x, s.y - (f.pos.y + 1.0 * bs)) < 0.5 && s.t > 0.4) { s.hold = f; f.held = true; s.phase = 'up'; onEvent('grab', { at: toScreen(f.pos) }) } }
        if (s.t > 3.5) s.phase = 'up';
      } else { s.y += (s.phase === 'flee' ? 14 : 6) * dt }
      m.root.position.set(s.x, s.y, -0.3); m.update(dt, lookAt);
      s.vine.position.set(s.x, s.y + 0.1, -0.35); s.vine.scale.y = Math.max(0.01, ext.H + 4 - s.y);
      if (s.hold) { s.hold.g.position.set(s.x, s.y - 1.0 * bs, 0) }
      if (s.y > ext.H + 4) {
        if (s.hold) { const h = s.hold; fruits.splice(fruits.indexOf(h), 1); h.remove(); G.stolen = (G.stolen || 0) + 1; dropped(h, 'stolen') }
        scene.remove(m.root); scene.remove(s.vine); snatchers.splice(i, 1);
      }
    }
    // the boss
    if (boss) {
      const B = boss, m = B.m; B.t += dt; if (B.dizzy > 0) B.dizzy -= dt;
      const topY = ext.H - 2.7, lowY = -ext.H * 0.05;
      if (B.phase === 'enter') { B.y = lerp(B.y, topY, 0.04); if (B.t > 2) { B.phase = 'sit'; B.t = 0 } }
      else if (B.phase === 'sit') { B.y = lerp(B.y, topY, 0.08); B.x = Math.sin(clockT * 0.5) * ext.W * 0.35; if (B.t > 2.4) { bossThrow(); B.phase = 'throw'; B.t = 0 } }
      else if (B.phase === 'throw') { if (B.t > 1.4) { B.phase = 'low'; B.t = 0; m.st.mood = 'hang'; onEvent('bossLow', {}) } }
      else if (B.phase === 'low') { B.y = lerp(B.y, lowY, 0.07); if (B.t > 0.8 && Math.random() < dt * 2) m.laugh(); if (B.t > 2.6) { B.phase = 'up'; B.t = 0 } }
      else if (B.phase === 'up') { m.st.mood = 'sit'; B.y = lerp(B.y, topY, 0.06); if (B.t > 1.4) { B.phase = 'sit'; B.t = 0 } }
      else if (B.phase === 'gone') { B.y += dt * 8 }
      m.root.position.set(B.x, B.y, -0.5); m.root.rotation.z = m.st.mood === 'hang' ? Math.PI : 0;
      m.root.scale.setScalar(0.62 * 1.7 * world.balconyScale);
      if (m.st.mood === 'hang') m.root.position.y += 1.4;
      m.update(dt, lookAt);
      B.vine.visible = m.st.mood === 'hang'; B.vine.position.set(B.x, m.root.position.y + 0.2, -0.55); B.vine.scale.y = Math.max(0.01, ext.H + 3 - m.root.position.y);
    }
    // served glasses lift off and a new customer steps up
    if (G.orders) G.orders.forEach((o, i) => {
      if (!o || o.servedT < 0) return; o.servedT += dt;
      const j = world.jars[i].g; j.position.y = 0.14 + Math.max(0, o.servedT - 0.5) * 3; j.scale.setScalar(Math.max(0.01, 1 - Math.max(0, o.servedT - 0.9) * 2));
      if (o.servedT > 1.5) { j.position.y = 0.14; j.scale.setScalar(1); if (!G.over) newOrder(i); else o.servedT = -1 }
    });
    // win check
    if (G.mode === 'story' && L && !G.over && G.served >= L.goal && (!boss || boss.hp <= 0)) finish(true);
    // effects
    juice.update(dt, g, innerHeight * 0.9 * eng.pr / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / 2);
    flashes.update(dt); seeds.update(dt, g);
    bees.update(dt, lookAt, V(ext.W, ext.H, 0));
    world.update(dt);
    // camera shake
    if (shake > 0) { shake -= dt; const k = shake * 0.25; camera.position.set((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, ext.D) } else camera.position.set(0, 0, ext.D);
  }

  return {
    G, ext, update, begin, fit, setKnife, setBladeKnife, spawn: (k, x, y) => launch(k, V(x, y, 0), V(0, 0, 0)), fruits, bladeMove, bladeEnd, bladeDrop, toScreen, toWorld, blades,
    get boss() { return boss },
    get mode() { return G.mode },
    jarScreen(i) { return toScreen(world.jars[i].top()) },
    stop() { G.mode = 'menu'; clear(); blades.forEach(b => b.trail.hide()) },
  };
}
