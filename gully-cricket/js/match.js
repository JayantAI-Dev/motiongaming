// One match on the 3D pitch: the kids, the ball, the rules of each place, the computer's bowling and batting,
// fielding, runs, wickets and the camera. main.js feeds it input (swing, aim, bowl) and shows its events.
import * as THREE from 'three';
import { buildWorld, ball as makeBall, crate as makeCrate, bricks as makeBricks, glowTex } from './world.js?v=1';
import { Kid, CAST, teamKid } from './kids.js?v=1';
import { TEAMS } from './levels.js?v=1';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
// outcomes use a seeded generator: in an online match both devices seed it the same way for every ball
let rs = (Math.random() * 4294967296) >>> 0;
export const seedR = s => { rs = s >>> 0 };
const R = () => { rs = (rs + 0x6D2B79F5) >>> 0; let t = rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
const rnd = (a, b) => a + R() * (b - a);
const gauss = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) };
const G = 9.8, BR = 0.036;
export const HIT_Z = 0.2;           // where the bat meets the ball
export const WIN = 0.16;            // timing window (s) either side of perfect
const RELEASE_Z = -17.2;
export const TYPES = {
  fast: { name: 'Fast', v: 21, swing: 0, turn: 0 },
  swing: { name: 'Swing', v: 18, swing: 2.6, turn: 0 },
  off: { name: 'Off-spin', v: 13, swing: 0, turn: -1.7 },
  leg: { name: 'Leg-spin', v: 13, swing: 0, turn: 1.7 },
  slow: { name: 'Slower', v: 11, swing: 0, turn: 0 },
};
export const TYPE_KEYS = Object.keys(TYPES);

// rules and fielding positions of each place
const PLACE = {
  gully: {
    roll: 2.6, bounce: 0.66,
    field: [[2.8, -8], [-2.8, -13], [2.4, -24], [-2.6, -30], [3.2, -2.5]],
    crowd: [[-3.8, -4, 'sit', 0.45], [-3.7, -6.2, 'cheer'], [3.9, -17, 'sit', 0.45], [-3.9, -20, 'watch']],
    cam: { bat: [[1.5, 3.0, 6.0], [-0.3, 0.1, -8], 40], bowl: [[-1.4, 3.0, -27.5], [0.1, 0.3, -6], 30] },
  },
  roof: {
    roll: 3.0, bounce: 0.6,
    field: [[3.5, -7], [-3.8, -11], [4.2, -20], [-4.6, -21], [-4.4, -2]],
    crowd: [[-6.5, 3.5, 'cheer'], [-6.2, 4.2, 'watch']],
    tanks: [[-5, -22], [5.2, -21], [-5.5, 2]],
    cam: { bat: [[1.5, 3.0, 6.0], [-0.3, 0.1, -8], 40], bowl: [[-1.0, 5.4, -24.4], [0.1, 0.2, -4.5], 32] },
  },
  maidan: {
    roll: 3.4, bounce: 0.58,
    field: [[7, -8], [-8, -12], [4, -28], [-12, -24], [12, -2], [-6, 2]],
    crowd: [[-24, 2, 'cheer'], [-23, 4, 'watch'], [22, 0, 'cheer'], [23, -3, 'sit', 0.0]],
    cam: { bat: [[1.5, 3.0, 6.0], [-0.3, 0.1, -8], 40], bowl: [[-1.4, 3.0, -27.5], [0.1, 0.3, -6], 30] },
  },
  beach: {
    roll: 5.2, bounce: 0.5,
    field: [[6, -8], [-7, -11], [3, -24], [-9, -22], [9, -1], [-6, 2]],
    crowd: [[-8, -2, 'cheer'], [-9, -4, 'cheer'], [8.5, -4, 'cheer'], [9.5, -2, 'watch'], [-11, -14, 'watch']],
    cam: { bat: [[1.5, 3.0, 6.0], [-0.3, 0.1, -8], 40], bowl: [[-1.4, 3.0, -27.5], [0.1, 0.3, -6], 30] },
  },
};

// boundary test: 0 = inside, 1 = past the boundary
function outside(place, p) {
  if (place === 'gully') return p.z < -34 ? 1 : 0;
  if (place === 'roof') return (Math.abs(p.x) > 6.85 || p.z < -24.85 || p.z > 4.85) ? 1 : 0;
  if (place === 'maidan') return (p.x / 26) ** 2 + ((p.z + 10) / 30) ** 2 > 1 ? 1 : 0;
  if (place === 'beach') return (p.x / 17) ** 2 + ((p.z + 9) / 20) ** 2 > 1 ? 1 : 0;
  return 0;
}

export class Match {
  constructor(renderer, L, ev) {
    this.r = renderer; this.L = L; this.ev = ev || (() => { });
    this.place = L.place; this.P = PLACE[L.place];
    this.scene = buildWorld(L.place, renderer);
    this.cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 400);
    this.camPos = V(0, 3, 6); this.camLook = V(0, 1, -10);
    this.kids = []; this.time = 0;
    this.us = TEAMS.shanti; this.them = TEAMS[L.opp];
    this.wind = L.wind ? 1.1 : 0;
    // props
    this.crate = makeCrate(); this.crate.position.set(0, 0, 1.05); this.scene.add(this.crate);
    this.bricks = makeBricks(); this.bricks.position.set(0, 0, -18.6); this.scene.add(this.bricks);
    this.ball = makeBall(0.05); this.scene.add(this.ball); this.ball.visible = false;
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#fff3b0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.0 }));
    this.glow.scale.set(0.6, 0.6, 1); this.scene.add(this.glow);
    // landing ring (batting: where the ball pitches; bowling: your aim)
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 40), new THREE.MeshBasicMaterial({ color: '#2be0c8', transparent: true, opacity: 0.85, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.02; this.scene.add(this.ring); this.ring.visible = false;
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 24), new THREE.MeshBasicMaterial({ color: '#7ff0e0', transparent: true, opacity: 0.95, depthWrite: false }));
    this.dot.rotation.x = -Math.PI / 2; this.dot.position.y = 0.021; this.scene.add(this.dot); this.dot.visible = false;
    // length bands for bowling
    this.bands = new THREE.Group();
    for (const [c, z1, z2] of [['#ff5d7a', -10, -7.2], ['#ffd23f', -7.2, -4.6], ['#7ff0e0', -4.6, -2.4], ['#16b3a1', -2.4, -0.9]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, z2 - z1), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.3, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(0, 0.015, (z1 + z2) / 2); this.bands.add(m);
    }
    this.scene.add(this.bands); this.bands.visible = false;
    // trail
    this.trailPts = []; this.trailGeo = new THREE.BufferGeometry(); this.trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 40), 3));
    this.trail = new THREE.Line(this.trailGeo, new THREE.LineBasicMaterial({ color: '#bffaf0', transparent: true, opacity: 0.7 }));
    this.trail.frustumCulled = false; this.scene.add(this.trail);
    // keyboard shot direction: an arrow on the ground in front of the batter (mint = along the ground, gold = lofted)
    { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#7ff0e0', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
      const shaft = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 2.2), m); shaft.rotation.x = -Math.PI / 2; shaft.position.z = -1.1;
      const hs = new THREE.Shape(); hs.moveTo(-0.32, 0); hs.lineTo(0.32, 0); hs.lineTo(0, 0.55); hs.closePath();
      const head = new THREE.Mesh(new THREE.ShapeGeometry(hs), m); head.rotation.x = -Math.PI / 2; head.position.z = -2.15;
      g.add(shaft, head); g.visible = false; g.renderOrder = 5; this.shotArrow = g; this.shotMat = m; this.scene.add(g) }
    this.batX = 0; this.shot = null;
    this.aimPath = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 48), 3)), new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 0.25, gapSize: 0.18, transparent: true, opacity: 0.8 }));
    this.aimPath.frustumCulled = false; this.scene.add(this.aimPath); this.aimPath.visible = false;
    this.setupPeople();
    this.st = { runs: 0, wkts: 0, balls: 0, fours: 0, sixes: 0, tanks: 0, roofOuts: 0, outs: 0, ballsFaced: 0, dots: 0, wktsTaken: 0, timingSum: 0, timingN: 0, oppRuns: 0, oppWkts: 0, oppBalls: 0, perfect: 0 };
    this.over = [];
    // innings plan
    this.friend = !!(L.vs && L.vs.friend);
    this.innings = L.kind === 'both' ? ['bowl', 'bat'] : L.kind === 'vs' ? (L.vs.first === 'bat' ? ['bat', 'bowl'] : ['bowl', 'bat']) : [L.kind];
    this.inn = 0; this.target = L.target; this.state = 'idle';
    this.aim = { x: 0.15, z: -5.5, type: 'fast' };
    this.batAim = 0; this.win = WIN; this.lag = 0.03;
  }
  get batting() { return this.innings[this.inn] === 'bat' }
  // a person bats (hb) / bowls (hw) this innings; with a friend both are people
  get hb() { return this.batting || this.friend }
  // online both devices must agree, so use the middle value instead of the easier "you bat" one
  hbP(a, b) { return this.online ? (a + b) / 2 : this.hb ? a : b }
  get hw() { return !this.batting || this.friend }
  get camKind() { return this.hb && !(this.friend && (this.state === 'aim' || this.state === 'idle')) ? 'bat' : 'bowl' }
  setupPeople() {
    const L = this.L, P = this.P;
    // batting side and bowling side change with the innings: we make both sets and show the right one
    this.golu = new Kid(CAST.golu);
    this.meera = new Kid(CAST.meera); this.pappu = new Kid(CAST.pappu);
    const bowlerKey = L.bowler || (L.opp === 'lions' ? 'bunty' : L.opp === 'pappu' ? 'pappu' : null);
    this.oppBowler = bowlerKey === 'meera' ? this.meera : bowlerKey === 'bunty' ? new Kid(CAST.bunty) : new Kid(teamKid(this.them, 3, { v: 'capboy' }));
    this.oppBatter = L.opp === 'lions' ? new Kid(CAST.bunty) : new Kid(teamKid(this.them, 1, { v: 'boy2' }));
    if (this.oppBowler === this.oppBatter) this.oppBatter = new Kid(teamKid(this.them, 2));
    this.ourField = [this.meera, this.pappu, ...[0, 1, 2, 3].map(i => new Kid(teamKid(this.us, i + 4)))];
    this.theirField = [0, 1, 2, 3, 4, 5].map(i => new Kid(teamKid(this.them, i)));
    this.keeperUs = new Kid(teamKid(this.us, 9, { v: 'capboy' }));
    this.keeperThem = new Kid(teamKid(this.them, 9, { v: 'capboy' }));
    this.crowd = P.crowd.map(([x, z, a, seat], i) => {
      const k = new Kid(i === 0 && this.place !== 'beach' ? CAST.dadi : teamKid({ shirt: ['#ff7a2f', '#ffffff', '#3fa7ff', '#f4c542', '#e85d75'][i % 5] }, i + 11));
      k.root.position.set(x, 0, z); k.root.rotation.y = Math.atan2(-x, -10 - z); k.play(a, { seat }); this.scene.add(k.root); return k;
    });
    for (const k of [this.golu, this.meera, this.pappu, this.oppBowler, this.oppBatter, ...this.ourField, ...this.theirField, this.keeperUs, this.keeperThem]) { this.scene.add(k.root); k.root.visible = false }
    if (this.place === 'gully') { const wl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, 4), new THREE.MeshStandardMaterial({ color: '#cfc4b4', roughness: .9 })); wl.position.set(-3.9, 0.25, -5); wl.castShadow = wl.receiveShadow = true; this.scene.add(wl); this.addGullyLine() }
  }
  addGullyLine() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 0.18), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }));
    m.rotation.x = -Math.PI / 2; m.position.set(0, 0.016, -34); this.scene.add(m);
  }
  // place the two sides for this innings
  arrange() {
    const bat = this.batting, P = this.P;
    const all = [this.golu, this.meera, this.pappu, this.oppBowler, this.oppBatter, ...this.ourField, ...this.theirField, this.keeperUs, this.keeperThem];
    all.forEach(k => { k.root.visible = false; k.dropBat() });
    this.striker = bat ? this.golu : this.oppBatter;
    this.bowler = bat ? this.oppBowler : this.golu;
    this.keeper = bat ? this.keeperThem : this.keeperUs;
    // fielders: the bowling side (when we bowl, Meera and Pappu field)
    const pool = bat ? this.theirField.filter(k => k !== this.oppBowler && k !== this.oppBatter) : this.ourField;
    this.fielders = P.field.map((p, i) => { const k = pool[i % pool.length]; return k }).filter((k, i, a) => a.indexOf(k) === i);
    this.fielders.forEach((k, i) => { const [x, z] = P.field[i]; k.home = V(x, 0, z); k.root.visible = true; k.placed = false });
    for (const k of [this.striker, this.bowler, this.keeper]) k.root.visible = true;
    this.resetPositions(true);
  }
  resetPositions(snap) {
    this.batX = 0; const s = this.striker; s.root.position.set(-0.32, 0, 0.1); s.root.rotation.set(0, Math.PI / 2, 0); s.play('bat', { mode: 'ready', w: 0 }); s.holdBat();
    const b = this.bowler; b.root.position.set(0.35, 0, -21.5); b.root.rotation.set(0, 0, 0); b.play('idle', {});
    const kp = this.keeper; kp.root.position.set(-0.85, 0, 2.5); kp.root.rotation.set(0, Math.PI + 0.3, 0); kp.play('field');
    this.fielders.forEach(k => { if (snap || !k.placed) { k.root.position.copy(k.home); k.root.rotation.y = Math.atan2(-k.home.x, -0.5 - k.home.z) ; k.placed = true } k.play('idle', {}); k.target = null; k.fidget = Math.random() * 3 });
    this.ball.visible = false; this.glow.material.opacity = 0; this.trailPts = []; this.updTrail();
    this.ring.visible = false; this.dot.visible = false; this.aimPath.visible = false; this.bands.visible = false;
  }
  start() {
    this.inn = 0; this.st.runs = 0;
    this.beginInnings();
  }
  beginInnings() {
    this.arrange();
    this.inBalls = 0; this.inRuns = 0; this.inWkts = 0; this.over = []; this.dn = 0;
    if (this.L.kind === 'vs') this.target = this.inn === 0 ? 0 : (this.innings[0] === 'bat' ? this.st.runs : this.st.oppRuns) + 1;
    else if (this.batting && this.L.kind === 'both') this.target = this.st.oppRuns + 1;
    this.ev('innings', { bat: this.batting, target: this.target, balls: this.L.balls, wkts: this.L.wkts });
    this.nextBall(1.6);
  }
  nextBall(wait = 1.2) {
    this.resetPositions();
    this.state = 'wait'; this.wait = wait; this.ballN = this.inBalls;
    if (this.hw) { this.state = 'aim'; this.bands.visible = true; this.ring.visible = true; this.dot.visible = true; this.updateAim(); this.ev('aim', {}) }
    this.setCam(true);
  }
  // ---------- your bowling ----------
  setAim(x, z) { this.aim.x = clamp(x, -1.1, 1.1); this.aim.z = clamp(z, -10, -0.6); this.updateAim() }
  nudgeAim(dx, dz) { this.setAim(this.aim.x + dx, this.aim.z + dz) }
  setType(t) { if (TYPES[t]) { this.aim.type = t; this.updateAim() } }
  updateAim() {
    if (!this.hw) return;
    this.ring.position.set(this.aim.x, 0.02, this.aim.z); this.dot.position.set(this.aim.x, 0.021, this.aim.z);
    // dashed path preview
    const d = this.planDelivery(this.aim.type, this.aim.x, this.aim.z, 0.7, V(0.45, 2.05, RELEASE_Z));
    const pos = this.aimPath.geometry.attributes.position; let n = 0;
    const p = d.p0.clone(), vv = d.v0.clone(); let bounced = false;
    for (let i = 0; i < 48 && p.z < 1; i++) {
      pos.setXYZ(n++, p.x, p.y, p.z);
      for (let k = 0; k < 8; k++) { this.stepFlight(p, vv, d, 1 / 160, () => { bounced = true }) }
    }
    for (; n < 48; n++) pos.setXYZ(n, p.x, p.y, p.z);
    pos.needsUpdate = true; this.aimPath.computeLineDistances(); this.aimPath.visible = true;
    this.ev('aimInfo', { type: this.aim.type, len: this.lengthName(this.aim.z), line: this.lineName(this.aim.x) });
  }
  lengthName(z) { return z > -2.4 ? 'yorker' : z > -4.6 ? 'full' : z > -7.2 ? 'good length' : 'short' }
  lineName(x) { return x < -0.25 ? 'leg side' : x < 0.3 ? 'on the stumps' : x < 0.65 ? 'off stump' : 'wide outside off' }
  // you bowl: power 0..1 (arm speed)
  // arm speed decides the ball: fast, medium swing, or spin that turns in towards the stumps
  typeFor(power) { return power >= 0.7 ? 'fast' : power >= 0.42 ? 'swing' : (this.aim.x > 0.15 ? 'off' : 'leg') }
  previewPower(power) { const t = this.typeFor(power); if (t !== this.aim.type) { this.aim.type = t; this.updateAim() } }
  bowl(power = 0.7) {
    if (this.state !== 'aim') return false;
    this.pendingPower = clamp(power, 0, 1); this.aim.type = this.typeFor(this.pendingPower);
    if (this.friend) { this.state = 'runup'; this.setCam(true) }
    this.ring.visible = true; this.aimPath.visible = false; this.bands.visible = true;
    this.state = 'runup'; this.runT = 0; this.runDur = 0.9;
    this.delivery = null;
    if (this.online) {
      const pw = this.pendingPower, sc = 0.1 + (1 - pw) * 0.12;
      this.plan = { k: this.key(), type: this.aim.type, bx: this.aim.x + gauss() * sc, bz: this.aim.z + gauss() * sc * 1.6, power: pw, seed: (Math.random() * 4294967296) >>> 0 };
      this.online.send('ob', this.plan); this.snapField();
    }
    return true;
  }
  // ---------- online: the other player's ball and swing ----------
  key() { return this.inn + '.' + this.dn }
  remoteBowl(d) { (this.rb = this.rb || {})[d.k] = d }
  remoteSwing(d) { (this.rsw = this.rsw || {})[d.k] = d }
  snapField() { this.fielders.forEach(f => { f.root.position.copy(f.home); f.target = null }) }
  // the host's score is the final word if the two devices ever disagree
  applySync(d) {
    if (d.inn !== this.inn) return;
    this.inRuns = d.inRuns; this.inWkts = d.inWkts; this.inBalls = d.inBalls; this.over = d.over.slice();
    if (this.batting) { this.st.runs = this.inRuns; this.st.wkts = this.inWkts } else { this.st.oppRuns = this.inRuns; this.st.oppWkts = this.inWkts; this.st.oppBalls = this.inBalls }
  }
  // ---------- batter footwork: step across the crease before the ball arrives ----------
  moveBat(dx) {
    if (!this.hb || this.swung || this.runner || !['wait', 'runup', 'flight'].includes(this.state)) return;
    this.batX = clamp(this.batX + dx, -0.55, 0.55); this.striker.root.position.x = -0.32 + this.batX;
  }
  // ---------- deliveries ----------
  planDelivery(type, bx, bz, power, rel) {
    const T = TYPES[type]; const v = T.v * (0.78 + 0.32 * power) * (this.online || this.friend ? 0.85 : !this.hw ? (0.62 + 0.3 * (this.L.pace || 0.7)) : 1);
    const p0 = rel.clone();
    const dh = Math.hypot(bx - p0.x, bz - p0.z); const tb = dh / v;
    const sw = T.swing * (type === 'swing' ? (bx > 0.2 ? -1 : 1) : 0) + this.wind * 0.6;
    const vx = (bx - p0.x - 0.5 * sw * tb * tb) / tb, vz = (bz - p0.z) / tb;
    const vy = (0 - p0.y + BR + 0.5 * G * tb * tb) / tb;
    return { type, p0, v0: V(vx, vy, vz), sw, turn: T.turn, speed: v, bx, bz, kmh: Math.round(v * 3.6) };
  }
  stepFlight(p, v, d, dt, onBounce) {
    if (!d.bounced) v.x += d.sw * dt;
    else v.x += this.wind * 0.3 * dt;
    v.y -= G * dt; p.addScaledVector(v, dt);
    if (p.y < BR && v.y < 0) {
      p.y = BR; v.y = -v.y * this.P.bounce;
      if (!d.bounced) { d.bounced = true; v.x += d.turn * (0.8 + R() * 0.4) * (d.turnK ?? 1); v.z *= 0.86; v.x *= 0.9; onBounce && onBounce() }
      else { v.x *= 0.85; v.z *= 0.85 }
    }
  }
  // simulate a delivery forward: when and where does it reach the bat; does it hit the stumps
  predict(d) {
    const p = d.p0.clone(), v = d.v0.clone(), dd = Object.assign({}, d, { bounced: false }); let t = 0, at = null, stumps = false, full = true;
    for (let i = 0; i < 1200; i++) {
      const pz = p.z; this.stepFlight(p, v, dd, 1 / 240, () => { if (p.z > -0.4) full = true; else full = false }); t += 1 / 240;
      if (!at && pz < HIT_Z && p.z >= HIT_Z) at = { t, p: p.clone(), v: v.clone() };
      if (pz < 0.74 && p.z >= 0.74) { stumps = Math.abs(p.x) < 0.33 && p.y < 0.66; break }
    }
    return { at, stumps, fullToss: !dd.bounced || full };
  }
  release(type, bx, bz, power, hand) {
    const d = this.planDelivery(type, bx, bz, power, hand);
    d.bounced = false; d.turnK = 1;
    const pr = this.predict(d); d.pr = pr;
    this.delivery = d;
    this.ball.visible = true; this.ball.position.copy(d.p0); this.bv = d.v0.clone();
    this.state = 'flight'; this.flightT = 0; this.swung = false; this.hitDone = false; this.crateDown = false; this.pendingHit = null; this.trailPts = [];
    d.wide = !pr.at || pr.at.p.x < -0.72 || pr.at.p.x > 1.15 || pr.at.p.y > 1.75;
    if (this.online) this.dn++;
    this.ev('release', { eta: pr.at ? pr.at.t : 0.9, kmh: d.kmh, type, bat: this.hb });
    if (this.hb) { this.ring.position.set(bx, 0.02, bz); this.ring.visible = true }
    else if (!this.hb && !this.online) this.aiPlan(d); else this.aiSwing = null;
    return d;
  }
  // computer bowling at you
  aiBowl() {
    const pace = this.L.pace || 0.7;
    const who = this.L.bowler || (this.L.opp === 'lions' ? 'bunty' : '');
    let type;
    if (who === 'meera') type = Math.random() < 0.7 ? 'slow' : 'swing';
    else if (who === 'bunty') type = Math.random() < 0.75 ? 'fast' : 'swing';
    else if (this.L.opp === 'pappu') type = Math.random() < 0.5 ? 'off' : 'leg';
    else type = TYPE_KEYS[Math.floor(Math.random() * TYPE_KEYS.length)];
    const bx = rnd(-0.25, 0.55), bz = rnd(-7.4, -2.6) + (Math.random() < 0.12 ? -2 : 0);
    return { type, bx, bz, power: 0.5 + 0.5 * pace };
  }
  // ---------- batting ----------
  // you swing: power 0..1, aim -1 (leg) .. 1 (off), dtGiven = timing measured by the phone (s), loft 0..1
  swing({ power = 0.7, aim = 0, dt = null, loft = null } = {}) {
    if (!this.hb || this.swung || (this.state !== 'flight' && this.state !== 'wait' && this.state !== 'runup')) return null;
    if (this.state !== 'flight' || !this.delivery) { this.striker.play('bat', { mode: 'swing', u: 0, aim, loft: power }); this.swingAnim = { t: 0, aim, loft: power }; return { early: true } }
    this.swung = true;
    const d = this.delivery, pr = d.pr;
    const t = dt != null ? dt : this.flightT - (pr.at ? pr.at.t : 9);
    this.swingAnim = { t: 0.12, aim, loft: loft ?? power };
    this.pendingHit = { dt: t, power, aim, loft: loft ?? power, win: this.win, batX: this.batX };
    if (this.online) this.online.send('os', Object.assign({ k: this.plan.k }, this.pendingHit));
    return { dt: t, contact: this.contactOK(t) };
  }
  contactOK(dt, win = this.win, bx = this.batX) { const pr = this.delivery && this.delivery.pr; return !!(pr && pr.at && Math.abs(dt) <= win && pr.at.p.x - bx > -0.95 && pr.at.p.x - bx < 1.25) }
  // the computer bats against your ball
  aiPlan(d) {
    const pr = d.pr; const skill = this.them.skill ?? 0.45;
    if (!pr.at || d.wide) { this.aiSwing = null; return }
    let diff = 0;
    const atx = pr.at.p.x;
    if (pr.stumps) diff += 0.35;
    const z = d.bz;
    if (z > -2.4 && z < -0.9) diff += 0.45; else if (z > -7.2 && z < -4.6) diff += 0.25; else if (z <= -7.2) diff -= 0.25; else if (z > -0.9) diff -= 0.35;
    if (d.type === 'slow') diff += this.L.opp === 'lions' ? 0.5 : 0.2;
    if (d.type === 'off' || d.type === 'leg') diff += 0.15;
    diff += (d.speed - 15) / 30;
    if (Math.abs(atx) > 0.85) { this.aiSwing = null; return } // leaves it
    const sigma = 0.075 * (1 + diff) * (1.3 - skill * 0.6);
    const dt = clamp(gauss() * sigma, -0.3, 0.3);
    const loose = diff < 0.1;
    const power = clamp(loose ? rnd(0.75, 1) : rnd(0.35, 0.75), 0, 1);
    // aim towards a gap
    let aim = rnd(-1, 1);
    const tight = this.place === 'gully' || this.place === 'roof';
    const loft = tight ? (Math.random() < 0.15 ? power : power * 0.3) : (power > 0.8 ? power : power * 0.6);
    if (tight) aim *= 0.6;
    this.aiSwing = { at: pr.at.t + dt - 0.19, dt, power, aim, loft };
  }
  // resolve the bat meeting the ball
  resolveHit(h) {
    const d = this.delivery, pr = d.pr, P = this.P;
    const W = h.win || this.win, q = 1 - Math.pow(Math.min(1, Math.abs(h.dt) / W), 1.8);
    const pct = Math.round(q * 100);
    this.ball.position.copy(pr.at.p);
    let phi = h.aim * 0.85 + (h.dt / W) * 0.55 + gauss() * (1 - q) * 0.25;
    if (this.place === 'gully') phi *= 0.5; else if (this.place === 'roof') phi *= 0.8;
    let speed = 9 + 23 * h.power * (0.35 + 0.65 * q) + 0.2 * d.speed;
    let elev = (h.loft > 0.62 ? 0.32 + 0.35 * (h.loft - 0.62) / 0.38 : 0.05 + h.loft * 0.2) + (1 - q) * rnd(-0.05, 0.35);
    let edge = false;
    if (q < 0.2 && R() < this.hbP(0.3, 0.5)) { edge = true; phi = rnd(2.3, 3.1) * (R() < 0.5 ? -1 : 1); speed *= 0.45; elev = rnd(0.1, 0.6) }
    const dir = V(Math.sin(phi), 0, -Math.cos(phi));
    this.bv = dir.multiplyScalar(speed * Math.cos(elev)); this.bv.y = speed * Math.sin(elev);
    this.delivery.bounced = false; this.delivery.sw = this.wind * 0.5; this.delivery.turn = 0;
    this.state = 'play'; this.playT = 0; this.hitInfo = { q, pct, edge, speed, bounces: 0, tank: false, airborne: true };
    if (this.batting) { this.st.timingSum += pct; this.st.timingN++; if (pct >= 90) this.st.perfect++ }
    this.ev('hit', { pct, power: h.power, edge, six: false, bat: this.hb, kmh: Math.round(speed * 3.6) });
    this.planField();
  }
  // ---------- fielding ----------
  // predict the ball's path, send the best fielder to cut it off
  simPath() {
    const p = this.ball.position.clone(), v = this.bv.clone(), pts = []; let b = 0; const d = { bounced: false, sw: this.wind * 0.5, turn: 0 };
    for (let i = 0; i < 600; i++) {
      const t = i / 60;
      pts.push({ t, p: p.clone(), air: b === 0, b });
      for (let k = 0; k < 4; k++) {
        v.y -= G / 240; v.x += d.sw / 240; p.addScaledVector(v, 1 / 240);
        if (p.y < BR && v.y < 0) { p.y = BR; v.y = -v.y * this.P.bounce; v.x *= 0.8; v.z *= 0.8; b++ }
        if (p.y <= BR + 0.01 && Math.abs(v.y) < 0.6) { v.y = 0; const sp = Math.hypot(v.x, v.z); const ns = Math.max(0, sp - this.P.roll / 240); if (sp > 0) { v.x *= ns / sp; v.z *= ns / sp } }
      }
      if (outside(this.place, p)) break;
    }
    return pts;
  }
  planField() {
    const pts = this.simPath(); this.path = pts;
    let best = null;
    for (const f of this.fielders) {
      const fp = f.root.position;
      for (const s of pts) {
        if (s.t < 0.15) continue;
        if (s.p.y > 2.4) continue;
        const dist = Math.hypot(s.p.x - fp.x, s.p.z - fp.z);
        const need = 0.3 + Math.max(0, dist - 0.9) / 5.6;
        if (need <= s.t) { if (!best || s.t < best.t) best = { f, t: s.t, p: s.p.clone(), air: s.air, b: s.b }; break }
      }
    }
    this.chaser = best ? best.f : null; this.chase = best;
    // others drift towards the ball a little
    for (const f of this.fielders) { f.target = null }
    if (best) best.f.target = V(best.p.x, 0, best.p.z);
  }
  // ---------- main update ----------
  update(dt) {
    this.time += dt;
    const all = [this.striker, this.bowler, this.keeper, ...(this.fielders || []), ...this.crowd];
    // state machine
    if (this.state === 'wait') {
      this.wait -= dt;
      this.striker.set('bat', { mode: 'ready', w: clamp(1 - this.wait, 0, 1) * 0 });
      if (this.wait <= 0) {
        if (!this.hw && this.online) { const a = this.rb && this.rb[this.key()]; if (a) { this.plan = a; this.state = 'runup'; this.runT = 0; this.runDur = 0.9; this.delivery = null; this.snapField() } }
        else if (!this.hw) { this.aiNext = this.aiBowl(); this.state = 'runup'; this.runT = 0; this.runDur = 1.25 + rnd(0, 0.3) }
      }
    } else if (this.state === 'aim') {
      this.bowler.set('idle'); this.bowler.root.position.set(0.35, 0, -21.5);
    } else if (this.state === 'runup') {
      this.runT += dt; const b = this.bowler;
      const total = this.runDur + 0.55;
      if (this.runT < this.runDur) { b.root.position.z = lerp(-21.5, RELEASE_Z - 0.6, this.runT / this.runDur); b.set('bowl', { running: true }) }
      else {
        const u = clamp((this.runT - this.runDur) / 0.55, 0, 1); b.set('bowl', { running: false, u }); b.root.position.z = RELEASE_Z - 0.6 + u * 0.7;
        if (u >= 0.62 && !this.delivery) {
          const hand = b.handWorld('R');
          if (this.online) { const a = this.plan; seedR(a.seed); this.release(a.type, a.bx, a.bz, a.power, V(0.45, 1.95, RELEASE_Z + 0.15)) }
          else if (!this.hw) { const a = this.aiNext; this.release(a.type, a.bx, a.bz, a.power, hand) }
          else {
            const pw = this.pendingPower, sc = 0.1 + (1 - pw) * 0.12;
            this.release(this.aim.type, this.aim.x + gauss() * sc, this.aim.z + gauss() * sc * 1.6, pw, hand);
          }
        }
      }
      // batter lifts the bat as the bowler runs in
      if (this.batting && !this.swingAnim) this.striker.set('bat', { mode: 'ready', w: clamp(this.runT / total * 1.4, 0, 1) });
      if (!this.batting) this.striker.set('bat', { mode: 'ready', w: clamp(this.runT / total * 1.4, 0, 1) });
    }
    if (this.state === 'flight' || (this.state === 'runup' && this.delivery)) this.updFlight(dt);
    else if (this.state === 'play') this.updPlay(dt);
    else if (this.state === 'result') { this.resT -= dt; if (this.resT <= 0) this.afterBall() }
    if (this.state === 'flight' && this.runT != null) { this.runT += dt; const u = clamp((this.runT - this.runDur) / 0.55, 0, 1); if (u < 1) this.bowler.set('bowl', { running: false, u }); else this.bowler.set('idle') }
    // bat swing animation
    if (this.swingAnim && this.striker && !this.runner) {
      this.swingAnim.t += dt; const u = clamp(this.swingAnim.t / 0.38, 0, 1);
      this.striker.set('bat', { mode: 'swing', u, aim: this.swingAnim.aim, loft: this.swingAnim.loft });
      if (u >= 1 && this.state !== 'play' && this.state !== 'flight') { if (this.swingAnim.t > 0.9) { this.swingAnim = null } }
    }
    // keyboard shot arrow
    { const A = this.shotArrow, on = !!this.shot && this.hb && !this.swung && ['wait', 'runup', 'flight'].includes(this.state);
      A.visible = on;
      if (on) { const phi = this.shot.aim * 0.85 * (this.place === 'gully' ? 0.5 : this.place === 'roof' ? 0.8 : 1); A.position.set(this.striker.root.position.x + 0.35, 0.03, -0.35); A.rotation.y = -phi; this.shotMat.color.set(this.shot.loft ? '#ffd23f' : '#7ff0e0') } }
    // fielders
    this.updFielders(dt);
    for (const k of all) if (k && k.root.visible) k.update(dt);
    // ball glow + trail
    if (this.ball.visible) {
      this.glow.position.copy(this.ball.position); this.glow.material.opacity = 0.35;
      this.ball.rotation.x += dt * 20;
      this.trailPts.push(this.ball.position.clone()); if (this.trailPts.length > 26) this.trailPts.shift(); this.updTrail();
    } else this.glow.material.opacity = 0;
    this.updCam(dt);
  }
  updTrail() {
    const a = this.trailGeo.attributes.position; const n = this.trailPts.length;
    for (let i = 0; i < 40; i++) { const p = this.trailPts[Math.min(i, n - 1)] || this.ball.position; a.setXYZ(i, p.x, p.y, p.z) }
    a.needsUpdate = true; this.trailGeo.setDrawRange(0, Math.min(n, 40));
  }
  updFlight(dt) {
    const d = this.delivery; if (!d) return;
    const sub = 4, h = dt / sub;
    for (let i = 0; i < sub; i++) {
      this.flightT += h;
      const pz = this.ball.position.z;
      this.stepFlight(this.ball.position, this.bv, d, h, () => this.ev('pitch', {}));
      // online: the batter's device tells us how they swung (or that they didn't)
      let rep = null;
      if (this.online && !this.hb) { rep = this.rsw && this.rsw[this.plan.k]; if (rep && !rep.none && !this.swung) { if (rep.batX != null) this.striker.root.position.x = -0.32 + rep.batX; this.swung = true; this.swingAnim = { t: 0, aim: rep.aim, loft: rep.loft }; this.pendingHit = rep } }
      // computer swings
      if (!this.hb && this.aiSwing && !this.swung && this.flightT >= this.aiSwing.at) {
        this.swung = true; this.swingAnim = { t: 0, aim: this.aiSwing.aim, loft: this.aiSwing.loft }; this.pendingHit = this.aiSwing;
      }
      // the moment of truth at the bat. A phone's swing message can arrive a little after the ball passed,
      // so out/miss decisions wait until the timing window (plus the link delay) has closed.
      if (pz < HIT_Z && this.ball.position.z >= HIT_Z) this.hitDone = true;
      const ph = this.pendingHit;
      if (ph && this.contactOK(ph.dt, ph.win, ph.batX ?? 0) && (this.hitDone || this.flightT >= d.pr.at.t + ph.dt - 0.004)) {
        this.pendingHit = null; this.crate.rotation.set(0, 0, 0); this.crate.position.set(0, 0, 1.05); this.resolveHit(ph); return;
      }
      if (pz < 0.74 && this.ball.position.z >= 0.74 && d.pr.stumps && !d.wide && !this.crateDown) { this.crateDown = true; this.crateHit(); this.ev('stumps', {}) }
      if (this.ball.position.z > 2.3 && this.ball.visible) { this.ball.visible = false; this.keeper.play('catch', { at: V(0, 0.9, 0.4) }) }
      const deadline = (d.pr.at ? d.pr.at.t : 0.9) + this.win + (this.lag || 0.03);
      const heard = !this.online || this.hb || rep || this.flightT > 9;
      if (this.flightT > deadline && (this.hitDone || !d.pr.at) && heard) {
        if (this.online && this.hb && !this.swung) this.online.send('os', { k: this.plan.k, none: true });
        if (d.wide) { this.ballResult({ runs: 1, wide: true, text: 'WIDE', sub: '+1 run' }); return }
        if (this.crateDown) { this.ballResult({ out: 'bowled', text: 'BOWLED!', sub: 'The crate is down' }); return }
        if (this.ball.position.z > 1.2) { this.ballResult({ runs: 0, text: this.hb ? (this.swung ? 'Missed!' : 'Left alone') : 'Dot ball', sub: '' }); return }
      }
      if (this.flightT > (this.online ? 10 : 4)) { this.ballResult({ runs: 0, text: 'Dot ball', sub: '' }); return }
    }
    // no swing came: start the anim from backlift so it looks natural for the AI/human late swing
  }
  crateHit() { this.crate.rotation.set(-0.5, 0.2, 0.1); this.crate.position.set(0.05, 0.12, 1.35) }
  updPlay(dt) {
    const p = this.ball.position, v = this.bv, H = this.hitInfo;
    this.playT += dt;
    const sub = 4, h = dt / sub;
    for (let i = 0; i < sub; i++) {
      v.y -= G * h; v.x += (this.wind * 0.5) * h; p.addScaledVector(v, h);
      // walls of the gully: windows above the ground floor
      if (this.place === 'gully' && Math.abs(p.x) > 4.3) {
        if (p.y > 2.2 && H.bounces === 0) { this.ev('window', {}); p.x = Math.sign(p.x) * 4.3; this.ballResult({ out: 'window', text: 'WINDOW! OUT', sub: 'Gully rule: hit a window, you are out' }); return }
        p.x = Math.sign(p.x) * 4.3; v.x = -v.x * 0.45; v.z *= 0.7; this.ev('wall', {});
      }
      if (this.place === 'roof' && this.P.tanks) {
        for (const [tx, tz] of this.P.tanks) {
          const dx = p.x - tx, dz = p.z - tz, r = Math.hypot(dx, dz);
          if (r < 0.8 && p.y < 1.45) { if (!H.tank) { H.tank = true; this.st.tanks += this.batting ? 1 : 0; this.ev('tank', {}) } const nx = dx / r, nz = dz / r; const vn = v.x * nx + v.z * nz; if (vn < 0) { v.x -= 1.6 * vn * nx; v.z -= 1.6 * vn * nz } p.x = tx + nx * 0.8; p.z = tz + nz * 0.8 }
        }
      }
      if (p.y < BR && v.y < 0) {
        p.y = BR; if (Math.abs(v.y) > 1) this.ev('bounce', {});
        v.y = -v.y * this.P.bounce; v.x *= 0.8; v.z *= 0.8; H.bounces++; H.airborne = false;
      }
      if (p.y <= BR + 0.01 && Math.abs(v.y) < 0.6) { v.y = 0; p.y = BR; const sp = Math.hypot(v.x, v.z), ns = Math.max(0, sp - this.P.roll * h); if (sp > 0) { v.x *= ns / sp; v.z *= ns / sp } }
      // boundary
      if (outside(this.place, p)) {
        if (this.place === 'roof') {
          if (p.y > 1.0) { this.ev('roofout', {}); if (this.batting) this.st.roofOuts++; this.ballResult({ out: 'roof', text: 'OFF THE ROOF! OUT', sub: 'Terrace rule: over the wall is out' }); return }
          this.ballResult({ runs: 4, four: true, text: 'FOUR!', sub: 'Smashed into the wall' }); return;
        }
        if (H.bounces === 0) { this.ballResult({ runs: 6, six: true, text: 'SIX!', sub: this.place === 'beach' && p.z < -25 ? 'Into the sea!' : this.place === 'gully' ? 'Over the far wall!' : 'Out of the ground!' }); return }
        this.ballResult({ runs: 4, four: true, text: 'FOUR!', sub: 'Races away' }); return;
      }
      // behind the batter (edges): keeper
      if (p.z > 2.2 && p.y < 2.0) {
        if (H.edge && H.bounces === 0 && R() < this.hbP(0.35, 0.55)) { this.keeper.play('catch', { at: V(0, 1, 0.4) }); this.ballResult({ out: 'caught', text: 'CAUGHT BEHIND!', sub: 'A thin edge to the keeper' }); return }
        this.keeper.play('catch', { at: V(0, 0.7, 0.4) }); this.ballResult({ runs: 0, text: 'Edged', sub: 'The keeper stops it' }); return;
      }
    }
    // the chasing fielder
    const f = this.chaser;
    if (f && !this.fielded) {
      const fp = f.root.position; const dx = p.x - fp.x, dz = p.z - fp.z, d = Math.hypot(dx, dz);
      if (d < 1.0 && p.y < 2.4) {
        if (H.bounces === 0 && p.y > 0.25) {
          const pc = clamp(0.98 - Math.hypot(v.x, v.y, v.z) / 30, 0.15, 0.85) * this.hbP(0.7, 1);
          if (R() < pc) { this.caught(f, 'caught'); return }
          this.ev('drop', {}); this.chaser = null; v.multiplyScalar(0.4); H.dropped = true; return;
        }
        if (H.bounces === 1 && p.y > 0.25 && p.y < 1.8 && !H.oneTip) {
          H.oneTip = true;
          if (R() < this.hbP(0.25, 0.4)) { this.caught(f, 'onetip'); return }
        }
        if (p.y < 0.6) { this.field(f); return }
      }
    }
    if (!this.chaser && !this.fielded && Math.hypot(v.x, v.z) < 0.4 && p.y <= BR + 0.02) {
      // nobody near: the closest one walks over
      let best = null, bd = 1e9; for (const k of this.fielders) { const d = k.root.position.distanceTo(p); if (d < bd) { bd = d; best = k } }
      if (best) { this.chaser = best; best.target = V(p.x, 0, p.z) }
    }
    // runs: the striker runs while the ball is out there
    this.updRunning(dt);
    if (this.fielded) {
      this.returnT -= dt;
      // ball flies back to the keeper
      const u = clamp(1 - this.returnT / this.returnDur, 0, 1);
      p.lerpVectors(this.throwFrom, V(0.1, 1.0, 2.2), u); p.y += Math.sin(u * Math.PI) * 2.2;
      if (this.returnT <= 0) { const n = this.runs; this.ballResult({ runs: n, text: n ? (n === 1 ? '1 run' : `${n} runs`) : 'Dot ball', sub: n ? '' : 'Fielded' }) }
    }
    if (this.playT > 14) { const n = this.runs || 0; this.ballResult({ runs: n, text: n ? (n === 1 ? '1 run' : `${n} runs`) : 'Dot ball', sub: '' }) }
  }
  caught(f, how) {
    f.play('catch', { at: V(0, 1.3, 0.35) }); this.ball.visible = false;
    this.ballResult({ out: how, text: how === 'onetip' ? 'ONE TIP ONE HAND!' : 'CAUGHT!', sub: how === 'onetip' ? 'Gully rule: caught after one bounce, one hand. Out!' : 'Taken in the deep' });
  }
  field(f) {
    this.fielded = true; f.play('pick'); this.ev('field', {});
    this.bv.set(0, 0, 0);
    setTimeoutSim(this, 0.35, () => { f.play('throw'); });
    this.throwFrom = this.ball.position.clone(); this.returnDur = 0.6 + this.ball.position.distanceTo(V(0, 1, 2.2)) / 22; this.returnT = this.returnDur + 0.35;
    // how many complete runs by the time the ball is back
    const runT = (this.runner ? this.runner.t : 0) + this.returnT;
    this.runs = clamp(Math.floor(runT / 2.6), 0, 3);
    if (this.place === 'roof') this.runs = Math.min(this.runs, 2);
  }
  updRunning(dt) {
    const s = this.striker, p = this.ball.position;
    if (!this.runner) {
      if (this.playT > 0.4 && Math.hypot(p.x, p.z) > 6 && this.hitInfo.bounces >= 0) {
        this.runner = { t: 0, leg: 0 }; this.swingAnim = null; s.dropBat(); s.play('run', { rate: 14, amt: 1.15 });
      } else return;
    }
    const R = this.runner; R.t += dt;
    const legT = 2.6, leg = Math.floor(R.t / legT), u = (R.t % legT) / legT;
    if (this.fielded && leg >= this.runs) { s.set('idle', { look: 0 }); return }
    const z0 = leg % 2 === 0 ? 0.1 : -16.5, z1 = leg % 2 === 0 ? -16.5 : 0.1;
    // speed up out of the crease, slow and turn at the far end
    const e = u < 0.15 ? (u / 0.15) ** 2 * 0.075 : u > 0.88 ? 1 - ((1 - u) / 0.12) ** 2 * 0.06 : 0.075 + (u - 0.15) / 0.73 * 0.865;
    s.root.position.set(-0.9, 0, lerp(z0, z1, e)); s.root.rotation.y = z1 < z0 ? Math.PI : 0;
    s.set('run', { rate: u > 0.88 ? 9 : 14, amt: u > 0.88 ? 0.7 : 1.15 });
  }
  updFielders(dt) {
    if (!this.fielders) return;
    const bp = this.ball.position, st = this.state;
    const walk = (f, goal, speed, face) => {
      const fp = f.root.position, d = goal.clone().sub(fp); d.y = 0; const L = d.length();
      if (L > 0.25) { fp.addScaledVector(d.normalize(), Math.min(speed * dt, L)); f.root.rotation.y = Math.atan2(d.x, d.z); f.set('run', speed > 3 ? { rate: 12, amt: 1 } : { rate: 6.5, amt: 0.42 }); return false }
      if (face) f.root.rotation.y = Math.atan2(face.x - fp.x, face.z - fp.z);
      return true;
    };
    const toBat = V(-0.3, 0, 0);
    for (const f of this.fielders) {
      const fp = f.root.position;
      if (st === 'play' && !this.fielded) {
        if (f.target) {
          const d = f.target.clone().sub(fp); d.y = 0; const L = d.length();
          // aim for the ball itself once close
          if (f === this.chaser && Math.hypot(bp.x - fp.x, bp.z - fp.z) < 3 && this.hitInfo.bounces > 0) d.set(bp.x - fp.x, 0, bp.z - fp.z);
          if (L > 0.3) { const sp = Math.min(5.6, L / dt); fp.addScaledVector(d.normalize(), sp * dt); f.root.rotation.y = Math.atan2(d.x, d.z); f.set('run', { rate: 12, amt: 1 }) }
          else { f.set('field'); f.root.rotation.y = Math.atan2(bp.x - fp.x, bp.z - fp.z) }
        } else {
          // the others back up: jog a few steps towards where the ball is going, then watch it
          const g = f.home.clone().lerp(V(bp.x, 0, bp.z), 0.25); if (g.distanceTo(f.home) > 3) g.sub(f.home).setLength(3).add(f.home);
          if (walk(f, g, 3.2, bp)) f.set('field');
        }
      } else if (st === 'runup' || st === 'flight') {
        // walking in with the bowler, crouched and ready when the ball is bowled
        const g = f.home.clone().add(toBat.clone().sub(f.home).setLength(1.2));
        if (st === 'flight' || walk(f, g, 1.5, toBat)) { f.root.rotation.y = Math.atan2(toBat.x - fp.x, toBat.z - fp.z); f.set('field') }
      } else if (st === 'wait' || st === 'aim' || st === 'idle') {
        // between balls: stroll back to their spot, then fidget, look around, stretch
        if (walk(f, f.home, 1.4, toBat)) {
          f.fidget -= dt;
          if (f.fidget <= 0) { f.fidget = 2 + Math.random() * 3; const r = Math.random(); f.play(r < 0.25 ? 'watch' : r < 0.4 ? 'field' : 'idle', { look: (Math.random() - 0.5) * 1.4 }) }
        }
      }
    }
    // the keeper crouches as the bowler runs in
    if (this.keeper) { if (st === 'runup' || st === 'flight') { if (this.keeper.anim !== 'catch') this.keeper.set('field') } else if (st === 'wait' || st === 'aim') this.keeper.set('idle', { look: Math.sin(this.time * 0.5) * 0.5 }) }
    // the crowd follows the ball with their heads
    if (this.crowd) this.crowd.forEach((k, i) => { if (k.anim === 'watch' || k.anim === 'sit' || k.anim === 'idle') k.prm.look = this.ball.visible ? clamp(Math.atan2(bp.x - k.root.position.x, bp.z - k.root.position.z) - k.root.rotation.y, -1, 1) : Math.sin(this.time * 0.4 + i) * 0.5 });
    if (this.timers) { for (const t of this.timers) { t.t -= dt; if (t.t <= 0 && !t.done) { t.done = true; t.f() } } this.timers = this.timers.filter(t => !t.done) }
  }
  // ---------- results ----------
  ballResult(r) {
    if (this.state === 'result') return;
    this.state = 'result'; this.resT = r.six ? 2.4 : r.out ? 2.3 : 1.6;
    const bat = this.batting;
    if (!r.wide) this.inBalls++;
    const runs = r.runs || 0;
    this.inRuns += runs;
    if (r.out) this.inWkts++;
    if (bat) {
      this.st.runs = this.inRuns; this.st.wkts = this.inWkts; this.st.ballsFaced += r.wide ? 0 : 1;
      if (r.four) this.st.fours++; if (r.six) this.st.sixes++; if (r.out) this.st.outs++;
    } else {
      this.st.oppRuns = this.inRuns; this.st.oppWkts = this.inWkts; this.st.oppBalls = this.inBalls;
      if (r.out) this.st.wktsTaken++; if (!runs && !r.out && !r.wide) this.st.dots++;
    }
    this.over.push(r.out ? 'W' : r.wide ? 'wd' : String(runs));
    // reactions
    const happy = (bat && (runs >= 4)) || (!bat && r.out);
    const sad = (bat && r.out) || (!bat && runs >= 4);
    this.crowd.forEach(k => { if (happy) k.play('cheer'); });
    if (bat && r.out) { this.striker.play('sad'); this.striker.dropBat(); this.bowler.play('appeal') }
    if (!bat && r.out) { this.bowler.play('cheer'); this.fielders.forEach(f => f.play('cheer')) }
    if (bat && runs >= 4) { this.striker.dropBat(); this.striker.play('cheer') }
    this.runner = null; this.fielded = false; this.chaser = null; this.swingAnim = null;
    this.lastResult = r;
    this.ev('ball', Object.assign({ bat, score: this.inRuns, wkts: this.inWkts, balls: this.inBalls, total: this.L.balls, target: this.target, over: this.over.slice(-6) }, r));
  }
  afterBall() {
    this.delivery = null; this.runT = null;
    this.crate.rotation.set(0, 0, 0); this.crate.position.set(0, 0, 1.05);
    this.crowd.forEach((k, i) => k.play(this.P.crowd[i][2], { seat: this.P.crowd[i][3] }));
    const L = this.L, bat = this.batting;
    const tgt = this.target;
    let done = this.inBalls >= L.balls || this.inWkts >= L.wkts;
    if (tgt && this.inRuns >= tgt) done = true;
    if (!done) {
      if (this.inBalls % 6 === 0 && this.inBalls > 0 && this.L.balls > 6) { this.state = 'overbreak'; this.ev('overDone', { over: this.inBalls / 6, overs: this.L.balls / 6, runs: this.inRuns, wkts: this.inWkts, target: tgt, left: L.balls - this.inBalls, bat: this.batting, thisOver: this.over.slice(-6) }); return }
      this.nextBall(); return
    }
    if (this.inn + 1 < this.innings.length) { this.inn++; const first = this.innings[0] === 'bat' ? this.st.runs : this.st.oppRuns; this.ev('switch', { oppRuns: this.st.oppRuns, first, target: first + 1, nextBat: this.batting, wkts: this.inWkts }); this.state = 'switch'; return }
    // match result
    let win;
    if (L.kind === 'bat') win = this.inRuns >= tgt;
    else if (L.kind === 'bowl') win = this.inRuns < tgt;
    else if (L.kind === 'vs') win = this.st.runs > this.st.oppRuns;
    else win = this.st.runs >= this.target;
    this.state = 'over';
    this.ev('end', { win, tie: L.kind === 'vs' && this.st.runs === this.st.oppRuns, st: this.st });
  }
  resumeOver() { if (this.state === 'overbreak') this.nextBall(0.8) }
  // ---------- camera ----------
  setCam(snap) {
    const c = this.P.cam[this.camKind];
    this.camGoal = { pos: V(...c[0]), look: V(...c[1]), fov: c[2] };
    if (snap) { this.camPos.copy(this.camGoal.pos); this.camLook.copy(this.camGoal.look); this.cam.fov = c[2] * (this.cam.aspect < 1 ? 1.6 : 1); this.cam.updateProjectionMatrix(); this.cam.position.copy(this.camPos); this.cam.lookAt(this.camLook); this.cam.updateMatrixWorld() }
  }
  updCam(dt) {
    let goal = this.camGoal; if (!goal) this.setCam(true), goal = this.camGoal;
    let pos = goal.pos, look = goal.look;
    if (this.state === 'play' || (this.state === 'result' && this.lastResult && !this.lastResult.out && this.ball.visible)) {
      const b = this.ball.position;
      look = V(b.x * 0.8, Math.max(0.8, b.y * 0.8), Math.min(b.z, -2));
      const far = Math.min(1, Math.hypot(b.x, b.z) / 30);
      pos = this.camKind === 'bat' ? V(goal.pos.x + b.x * 0.15, goal.pos.y + 3 * far, goal.pos.z + 3 * far) : V(b.x * 0.2, 6 + 4 * far, -26 - 2 * far);
      if (this.camKind !== 'bat') look = V(b.x, Math.max(0.5, b.y * 0.6), b.z);
    }
    const k = 1 - Math.exp(-dt * 3);
    this.camPos.lerp(pos, k); this.camLook.lerp(look, 1 - Math.exp(-dt * 5));
    this.cam.position.copy(this.camPos); this.cam.lookAt(this.camLook);
    const fov = goal.fov * (this.cam.aspect < 1 ? 1.6 : 1);
    if (Math.abs(this.cam.fov - fov) > 0.01) { this.cam.fov += (fov - this.cam.fov) * k; this.cam.updateProjectionMatrix() }
  }
  resize(w, h) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix() }
  render() { this.r.render(this.scene, this.cam) }
  dispose() { this.scene.traverse(o => { if (o.geometry) o.geometry.dispose() }) }
}
function setTimeoutSim(m, t, f) { (m.timers = m.timers || []).push({ t, f }) }
