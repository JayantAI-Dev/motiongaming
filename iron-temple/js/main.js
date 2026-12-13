// Iron Temple: the game. A session is a list of exercises; each exercise is sets of reps at a weight
// you choose, with rest in between, like a real gym. Reps come from the webcam, the phone in your
// hand, or holding a key/button.
import * as THREE from 'three';
import { createStage } from './stage.js?v=1';
import { EX, MUSCLES, repsAt, poseFor } from './exercises.js?v=1';
import { LEVELS, PROGS, TIPS } from './levels.js?v=1';
import { createCamera, loadTracker } from './camera.js?v=1';
import { createMotion } from './motion.js?v=1';
import { initAudio, sfx, setMusic, musicIsOn, treadHum } from './audio.js?v=1';
import { createAthlete, KITS, SKINS } from './athlete.js?v=1';
import { dumbbell } from './equip.js?v=1';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');
const qs = new URLSearchParams(location.search);
const Q = qs.has('q') ? clamp(+qs.get('q'), 0, 2) : (isTouch ? 1 : 2);
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const show = (el, on = true) => (typeof el === 'string' ? $(el) : el).classList.toggle('hide', !on);

// ---------- saved data
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v } catch (e) { return d } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} };
const meta = Object.assign({ name: '', hero: 'm', skin: 1, kit: 'black', ctl: 'cam', ctlM: 'cam' }, load('it-meta', {}));
const stars = load('it-stars', {}), rms = load('it-rm', {}), prs = load('it-pr', {});
const totalStars = () => Object.values(stars).reduce((a, b) => a + b, 0);
const rmOf = id => rms[id] || EX[id].rm;

// ---------- stage
const st = createStage($('view'), { Q, loads: { bench: 40, squat: 50, dead: 60 } });
let A = st.makePlayer(meta);
const { S, gym } = st;

// ---------- other people training (lite athletes looping their own sets)
const npcs = [];
function addNpc(o) {
  const a = createAthlete({ lite: Q === 0, female: o.f, skin: SKINS[o.skin], kit: KITS[o.kit], hair: '#1a120c' });
  st.scene.add(a.root); a.root.position.set(...o.pos); a.root.rotation.y = o.ry || 0;
  if (o.db) a.setDumbbell(() => dumbbell(o.db));
  npcs.push(Object.assign({ a, t: Math.random() * 5 }, o));
}
addNpc({ ex: 'bench', pos: [-6.7, 0, -1.8], f: true, skin: 0, kit: 1, bar: gym.dyn.npcBench.bar, bp: gym.dyn.npcBench.g, per: 3.4 });
addNpc({ ex: 'squat', pos: [13.2, 0, -7.54], f: false, skin: 2, kit: 2, bar: gym.dyn.npcRack.bar, bp: gym.dyn.npcRack.g, per: 4.2 });
addNpc({ ex: 'tread', pos: [-13.3, 0.215, 1.5], ry: Math.PI / 2, f: false, skin: 1, kit: 3, speed: 2.7 });
addNpc({ ex: 'hammer', pos: [-6.4, 0, -7.6], f: true, skin: 2, kit: 0, db: 8, per: 2.8 });
addNpc({ stretch: true, pos: [-4.4, 0, 6.2], ry: Math.PI / 2, f: false, skin: 0, kit: 1 });
const npcV = new THREE.Vector3(), npcV2 = new THREE.Vector3();
function npcCycle(t, per) { // a natural rep: up 0.35, pause, down 0.45, pause; with a short break every 8 reps
  const n = Math.floor(t / per); if (n % 9 === 8) return -1;
  const f = (t % per) / per; return f < 0.32 ? f / 0.32 : f < 0.42 ? 1 : f < 0.85 ? 1 - (f - 0.42) / 0.43 : 0;
}
function updateNpcs(dt) {
  for (const n of npcs) {
    n.t += dt;
    if (n.stretch) { n.a.walk({ dt, speed: 0, hands: 'stretch' }); continue }
    if (n.ex === 'tread') { n.a.walk({ dt, speed: n.speed }); gym.dyn.treads[0].beltTex.offset.y += n.speed * dt / 0.57; continue }
    const e = EX[n.ex]; const p = npcCycle(n.t, n.per);
    if (p < 0) { n.a.walk({ dt, speed: 0, hands: 'hips' }); if (n.bar) { n.bar.position.set(0, n.ex === 'squat' ? 1.36 : 1.115, n.ex === 'squat' ? -0.5 : 0.34) } continue }
    n.a.setPose(poseFor(e, n.ex === 'squat' ? 1 - p * 0.95 : p, { fem: n.f, shake: 0, t: n.t }));
    if (n.bar) { n.a.root.updateMatrixWorld(true); n.a.handW('L', npcV); n.a.handW('R', npcV2); npcV.add(npcV2).multiplyScalar(0.5); n.bar.position.copy(n.bp.worldToLocal(npcV)) }
  }
}

// ---------- controls
const cam = createCamera({ step: () => onStep('cam') });
const mot = createMotion({ step: () => onStep('phone') });
let motionOn = true;
function ctl() { const c = isTouch ? meta.ctlM : meta.ctl; return motionOn ? c : (isTouch ? 'touch' : 'keys') }
const usesCam = () => ctl() === 'cam', usesPhone = () => ctl() === 'phone';
function renderCtlChips() {
  const opts = isTouch ? [['cam', 'Camera'], ['phone', 'Phone in hand'], ['touch', 'Touch']] : [['cam', 'Play with camera'], ['keys', 'Keyboard']];
  const cur = isTouch ? meta.ctlM : meta.ctl;
  $('ctlChips').innerHTML = opts.map(([k, t]) => `<button class="chip ${k === cur ? 'on' : ''}" data-ctl="${k}">${t}</button>`).join('');
  $('ctlChips').querySelectorAll('[data-ctl]').forEach(b => b.onclick = () => { if (isTouch) meta.ctlM = b.dataset.ctl; else meta.ctl = b.dataset.ctl; save('it-meta', meta); renderCtlChips(); if (b.dataset.ctl === 'cam') loadTracker().catch(() => {}) });
}
async function ensureControl() {
  const c = ctl();
  if (c === 'cam') {
    show('camWrap'); $('camHold').innerHTML = ''; $('camHold').appendChild(cam.preview);
    try { await cam.start(s => { $('camMsg').textContent = s }); $('camMsg').textContent = '' }
    catch (e) { $('camMsg').textContent = 'Camera not available: using ' + (isTouch ? 'touch' : 'the keyboard') + '.'; motionOn = false; updateMotionBtn() }
  } else { show('camWrap', false); cam.stop && cam.st.on && cam.stop() }
  if (c === 'phone') { const ok = await mot.start(); if (!ok) { motionOn = false; updateMotionBtn(); toast('Motion sensors blocked', '#ff8a5a') } }
  updateMotionBtn();
}
function updateMotionBtn() {
  const base = isTouch ? meta.ctlM : meta.ctl, b = $('hMotion');
  if (base === 'keys' || base === 'touch') { b.classList.add('hide'); return }
  b.classList.remove('hide');
  b.textContent = (base === 'cam' ? 'Camera ' : 'Motion ') + (motionOn ? 'on' : 'off'); b.classList.toggle('on', motionOn);
}
$('hMotion').onclick = async () => { motionOn = !motionOn; await ensureControl(); applyTrack(); refreshTouchUI() };

// ---------- game state
const G = { mode: 'menu', phase: 'menu', paused: false, t: 0 };
window.__it = { G, st, EX, LEVELS, cam, mot, A: () => A };
let view = 0;

// ---------- small UI helpers
let toastT = 0;
function toast(t, col = '#fff') { const el = $('toast'); el.textContent = t; el.style.color = col; el.classList.add('show'); toastT = 1.3 }
let coachT = 0;
function coach(t, secs = 6) { const el = $('coachLine'); el.querySelector('span').textContent = t; show(el); coachT = secs }
const fades = [];
function fadeCut(fn, ms = 260) { const f = $('fadeB'); f.classList.add('on'); const job = { fn, done: false }; fades.push(job); setTimeout(() => { runFade(job); setTimeout(() => f.classList.remove('on'), 60) }, ms) }
function runFade(job) { if (job.done) return; job.done = true; fades.splice(fades.indexOf(job), 1); job.fn() }
function flushFades() { while (fades.length) runFade(fades[0]) }
function later(fn, ms) { const job = { fn, done: false }; fades.push(job); setTimeout(() => runFade(job), ms) }

// ---------- menu, athlete sheet, map
function renderWho() {
  $('whoName').textContent = meta.name || 'Set up your athlete'; $('who').querySelector('i').textContent = (meta.name || '?')[0].toUpperCase();
  $('progStars').textContent = `${totalStars()} / ${LEVELS.length * 3} ★`;
  $('bMusic').textContent = 'Music ' + (musicIsOn() ? 'on' : 'off');
}
function openAthlete(then) {
  show('athlete'); $('aName').value = meta.name;
  const draw = () => {
    document.querySelectorAll('[data-hero]').forEach(b => b.classList.toggle('on', b.dataset.hero === meta.hero));
    $('aSkin').innerHTML = SKINS.map((c, i) => `<button class="sw ${i === meta.skin ? 'on' : ''}" style="background:${c}" data-skin="${i}"></button>`).join('');
    $('aKit').innerHTML = KITS.map(k => { const lock = k.unlock && totalStars() < k.unlock; return `<button class="chip ${k.id === meta.kit ? 'on' : ''}" data-kit="${k.id}" ${lock ? 'disabled' : ''}><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${k.top};margin-right:6px"></span>${k.name}${lock ? ` · ${k.unlock}★` : ''}</button>` }).join('');
    $('aSkin').querySelectorAll('[data-skin]').forEach(b => b.onclick = () => { meta.skin = +b.dataset.skin; draw(); rebuild() });
    $('aKit').querySelectorAll('[data-kit]').forEach(b => b.onclick = () => { meta.kit = b.dataset.kit; draw(); rebuild() });
  };
  document.querySelectorAll('[data-hero]').forEach(b => b.onclick = () => { meta.hero = b.dataset.hero; draw(); rebuild() });
  const rebuild = () => { save('it-meta', meta); A = st.makePlayer(meta); menuPose() };
  draw();
  $('aDone').onclick = () => { meta.name = $('aName').value.trim().slice(0, 16) || meta.name || 'Athlete'; save('it-meta', meta); show('athlete', false); renderWho(); then && then() };
}
function needName(then) { if (!meta.name) openAthlete(then); else then() }
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('.sheet').classList.add('hide'));
$('bAthlete').onclick = () => openAthlete();
$('who').onclick = () => openAthlete();
$('bHow').onclick = () => show('how');
$('bMusic').onclick = () => { initAudio(); setMusic(!musicIsOn()); renderWho() };
$('bProgram').onclick = () => { initAudio(); needName(openMap) };
$('bOpen').onclick = () => { initAudio(); needName(startOpen) };
$('mapClose').onclick = () => show('map', false);

function unlocked(i) { return i === 0 || (stars[LEVELS[i - 1].id] || 0) > 0 || qs.has('all') }
function openMap() {
  show('map');
  const cur = LEVELS.findIndex((l, i) => unlocked(i) && !stars[l.id]);
  $('nodes').innerHTML = LEVELS.map((l, i) => {
    const s = stars[l.id] || 0, u = unlocked(i);
    const what = l.plan.map(p => EX[p.ex].short).join(' · ');
    return `<button class="node ${i === cur ? 'cur' : ''}" data-i="${i}" ${u ? '' : 'disabled'}>
      <div class="n">SESSION ${i + 1} · ${l.tag.toUpperCase()}</div><b class="disp">${l.title}</b><div class="what">${what}</div>
      ${u ? `<div class="st">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></div>` : '<div class="lock">🔒</div>'}</button>`;
  }).join('');
  $('nodes').querySelectorAll('.node').forEach(b => b.onclick = () => openLevel(+b.dataset.i));
}
function openLevel(i) {
  const l = LEVELS[i]; show('lvl');
  $('lvN').textContent = `Session ${i + 1} of ${LEVELS.length}`; $('lvT').textContent = l.title;
  $('lvChat').innerHTML = l.intro.map(t => `<div class="bub">${t.replace('{name}', meta.name)}</div>`).join('');
  $('lvPlan').innerHTML = l.plan.map(p => `<li>${EX[p.ex].name}<span>${p.m ? (p.m >= 1000 ? p.m / 1000 + ' km' : p.m + ' m') : `${p.sets} × ${p.reps}`}</span></li>`).join('');
  $('lvMis').innerHTML = `<li>★ Finish every set</li>` + l.missions.map(m => `<li>★ ${m.t}</li>`).join('');
  $('lvGo').onclick = () => { show('lvl', false); show('map', false); startLevel(i) };
}

// ---------- sessions
function newStats() { return { reps: 0, good: 0, form: 0, formN: 0, fails: 0, vol: 0, minRest: Infinity, kgDone: {}, safety: 0, runTime: 0, muscle: {}, t0: performance.now(), sets: 0, gains: [] } }
async function startLevel(i) {
  G.mode = 'story'; G.lv = LEVELS[i]; G.li = i; G.pi = -1; G.stats = newStats(); G.energy = {}; G.kgMem = {};
  show('menu', false); show('hud'); G.paused = false;
  await ensureControl();
  coach(G.lv.intro[0], 5);
  nextItem();
}
function nextItem() {
  G.pi++;
  const plan = G.lv.plan;
  renderLog();
  if (G.pi >= plan.length) return finishLevel();
  G.item = plan[G.pi]; G.ex = EX[G.item.ex]; G.si = 0; G.target = G.item.reps || 0;
  walkTo(G.ex);
}
function renderLog() {
  if (G.mode !== 'story') { $('hLog').innerHTML = ''; return }
  $('hLog').innerHTML = G.lv.plan.map((p, i) => `<div class="${i < G.pi ? 'done' : i === G.pi ? 'on' : ''}">${i < G.pi ? '✓' : i === G.pi ? '▸' : '·'} ${EX[p.ex].short}${p.sets ? ` ${p.sets}×${p.reps}` : ` ${p.m} m`}</div>`).join('');
}

// ---------- walking to a station
const ghost = new THREE.Object3D();
function spotOf(ex) { st.placeAt(ex, ghost); return { pos: ghost.position.clone(), ry: ghost.rotation.y } }
function approachOf(ex) {
  const s = spotOf(ex), c = Math.cos(s.ry), sn = Math.sin(s.ry);
  for (const [x, z] of [[0, -1.0], [0.9, 0], [-0.9, 0], [0, 1.3], [1.3, -0.8], [-1.3, -0.8], [1.4, 1.2], [-1.4, 1.2]]) {
    const p = new THREE.Vector3(s.pos.x + x * c + z * sn, 0, s.pos.z - x * sn + z * c);
    if (gym.grid.free(p.x, p.z)) return { pos: p, ry: s.ry };
  }
  return { pos: s.pos.clone(), ry: s.ry };
}
function walkTo(ex) {
  clearPanels();
  st.clearGear();
  A.root.position.y = 0;
  const ap = approachOf(ex);
  G.phase = 'walk'; G.walk = { path: gym.grid.path(A.root.position.clone(), ap.pos), i: 1, ap };
  st.camFollow(true);
  $('hEx').textContent = ex.short; $('hSet').innerHTML = `Next: <b>${ex.name}</b>`;
  show('prompt'); $('prompt').textContent = isTouch ? 'Tap to skip the walk' : 'Walking to the ' + S[ex.st].name.toLowerCase() + ' · Enter to skip';
  $('prompt').onclick = () => arrive();
}
function stepWalk(dt) {
  const w = G.walk, r = A.root;
  const tgt = w.path[Math.min(w.i, w.path.length - 1)];
  const d = new THREE.Vector3(tgt.x - r.position.x, 0, tgt.z - r.position.z), len = d.length();
  const sp = 1.7;
  if (len < 0.08) { w.i++; if (w.i >= w.path.length) return arrive(); return }
  d.divideScalar(len);
  const yaw = Math.atan2(-d.x, -d.z);
  let dy = yaw - r.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.rotation.y += dy * Math.min(1, dt * 8);
  r.position.addScaledVector(d, Math.min(len, sp * dt));
  A.walk({ dt, speed: sp });
}
function arrive() {
  if (G.phase !== 'walk') return;
  G.phase = 'arriving'; show('prompt', false);
  fadeCut(() => { if (G.ex.cardio) startTread(); else enterLoad() });
}

// ---------- load the bar
const kgStep = ex => ex.step || 2.5;
function suggest(ex, reps) { if (ex.bw) return 0; const raw = rmOf(ex.id) / (1 + (reps + 4) / 30); return Math.max(ex.min, Math.round(raw / kgStep(ex)) * kgStep(ex)) }
function inPlace() {
  st.placeAt(G.ex); A.root.position.y = 0; st.setGear(G.ex, G.kg); poseNow(G.ex.startTop ? 1 : 0);
  st.camView(G.ex.cams[view % G.ex.cams.length], true);
}
function poseNow(p) { G.p = G.pv = p; st.pose(G.ex, p, { dt: 0.016, t: G.t }) }
function enterLoad() {
  const ex = G.ex;
  G.kg = G.kgMem[ex.id] ?? suggest(ex, G.target || 10);
  G.phase = 'load';
  inPlace();
  clearPanels(); show('loadP');
  $('lpT').textContent = ex.name;
  $('lpTip').textContent = usesCam() ? '📷 ' + ex.cam : ex.tip;
  drawKg();
  if (G.si === 0) coach(ex.tip, 7);
  hudSet();
  G.autoGo = usesCam() || usesPhone() ? 10 : 0;
  applyTrack();
}
function drawKg() {
  const ex = G.ex;
  if (ex.bw) { $('kgV').innerHTML = `BW<small>BODYWEIGHT</small>`; $('kgM').style.visibility = $('kgP').style.visibility = 'hidden'; $('lpSug').textContent = `${G.target || 10} reps`; return }
  $('kgM').style.visibility = $('kgP').style.visibility = 'visible';
  $('kgV').innerHTML = `${G.kg}<small>${ex.each ? 'KG EACH' : 'KG'}${ex.gear === 'bar' ? ' · BAR 20' : ''}</small>`;
  const sug = suggest(ex, G.target || 10), can = Math.floor(repsAt(G.kg, rmOf(ex.id)) * Math.pow(0.95, G.si));
  $('lpSug').innerHTML = `Target <b>${G.target || 10} reps</b> · Coach suggests <b>${sug} kg</b>` + (usesCam() || usesPhone() ? '' : ` · you can do about ${can} fresh`);
}
function changeKg(d) {
  const ex = G.ex; if (ex.bw) return;
  G.kg = clamp(Math.round((G.kg + d * kgStep(ex)) * 100) / 100, ex.min, 400); G.kgMem[ex.id] = G.kg;
  st.setGear(ex, G.kg); poseNow(G.p); drawKg(); sfx.clank(0.5); G.autoGo = 0; $('lpGo').textContent = 'Start set';
}
$('kgM').onclick = () => changeKg(-1); $('kgP').onclick = () => changeKg(1);
$('lpGo').onclick = () => startSet();

// ---------- the set
function hudSet() {
  const ex = G.ex;
  $('hEx').textContent = ex.short;
  const sets = G.mode === 'story' ? G.item.sets : null;
  $('hSet').innerHTML = `${sets ? `Set <b>${G.si + 1}</b> of ${sets} · ` : `Set <b>${G.si + 1}</b> · `}${G.target} reps${ex.bw ? '' : ` @ <b>${G.kg} kg</b>${ex.each ? ' each' : ''}`}`;
}
function applyTrack() {
  if (!G.ex) return;
  if (usesCam()) cam.setTrack(G.ex.track);
  if (usesPhone()) mot.setMode(G.ex.phone === 'steps' ? 'rot' : G.ex.phone);
}
function startSet() {
  if (G.phase !== 'load') return;
  initAudio();
  clearPanels(); hudSet();
  G.phase = 'ready'; G.readyT = usesCam() || usesPhone() ? 3 : 1.2;
  show('repBox'); $('hReps').innerHTML = `0<small>/${G.target}</small>`; $('hCue').textContent = 'Get ready';
  show('gauge'); show('gl'); show('energy', !(usesCam() || usesPhone()));
  refreshTouchUI();
  G.kgMem[G.ex.id] = G.kg;
}
function beginReps() {
  const ex = G.ex;
  G.phase = 'set';
  if (usesPhone()) mot.zero();
  applyTrack();
  const E0 = G.energy[ex.id] ?? 1;
  G.set = { reps: 0, armed: !ex.startTop, peak: 0, E: E0, cap: Math.max(1.5, repsAt(ex.bw ? 1 : G.kg, ex.bw ? 0 : rmOf(ex.id)) * Math.pow(0.95, G.si)) * (ex.bw ? 1.2 : 1),
    hold: false, topT: 0, lastHalf: 0, counted: !!ex.startTop, leftBot: G.t, leftTop: 0, downT: null, stall: 0, fails: 0, src: usesCam() ? 'cam' : usesPhone() ? 'phone' : 'hold', form: 0, n: 0, graded: true, startRest: G.restGame };
  if (G.restGame != null) G.stats.minRest = Math.min(G.stats.minRest, G.restGame);
  G.restGame = null;
  $('hCue').textContent = ex.startTop ? (ex.down + ' first') : ex.up;
}
let holding = false;
function updateSet(dt) {
  const ex = G.ex, s = G.set;
  // keyboard / touch always work as a fallback; camera or phone take over when they see movement
  if (holding && s.src !== 'hold') s.src = 'hold';
  let p = G.p;
  const TOP = s.src === 'hold' ? 0.97 : 0.82, BOT = s.src === 'hold' ? 0.04 : 0.22;
  if (s.src === 'hold') {
    const speed = 1 / (0.8 / (0.22 + 0.78 * Math.pow(Math.max(0, s.E), 0.6)));
    if (holding) {
      if (p < 1) {
        if (s.E <= 0.0005 && !ex.bw) { s.stall += dt; p = Math.max(0, p - dt * 0.05); if (s.stall > 1.4) return failRep() }
        else { const dp = Math.min(1 - p, speed * dt); p += dp; s.E -= dp / s.cap }
      } else s.E -= dt * 0.25 / s.cap;
    } else {
      p -= dt / 1.15; s.stall = 0;
    }
    p = clamp(p, 0, 1); s.E = Math.max(0, s.E);
  } else {
    const src = s.src === 'cam' ? cam.st.p : mot.st.p;
    const live = s.src === 'cam' ? cam.live() : mot.live();
    if (live) p = src;
  }
  // rep detection: down to the bottom arms it, up to the top counts it
  const prev = G.p; G.p = p;
  if (p > s.peak) s.peak = p;
  if (prev >= TOP && p < TOP && s.leftTop === 0) s.leftTop = G.t;
  if (p <= BOT) {
    if (!s.armed) { s.armed = true; s.downT = s.leftTop ? G.t - s.leftTop : null; if (s.peak > 0.45 && s.peak < TOP && !s.counted) halfRep('Half rep! All the way up') }
    s.leftBot = G.t; s.peak = p; s.counted = false; s.leftTop = 0;
  }
  if (p >= TOP && !s.counted) {
    if (s.armed) countRep();
    else if (s.peak > 0 && s.src !== 'hold') { /* came back up without reaching the bottom */ }
    else if (s.src === 'hold' && G.t - s.lastHalf > 0.8) halfRep('Lower all the way first');
    s.counted = true; s.topT = G.t;
  }
  // keyboard: let go too early = half rep
  if (s.src === 'hold' && s.wasHolding && !holding) {
    if (p < TOP && p > 0.3 && !s.counted) halfRep('Half rep! Hold until the top');
    else if (s.counted && !s.graded) gradeHold(G.t - s.topT);
  }
  s.wasHolding = holding;
  $('hCue').textContent = p >= TOP ? ex.down : p <= BOT ? ex.up : (G.p > prev ? ex.up + '…' : ex.down + '…');
  if (G.set.reps >= G.target && (s.src !== 'hold' || p <= 0.5 || ex.startTop && p >= TOP && !holding)) {
    if (s.src === 'hold' && !s.graded) gradeHold(G.t - s.topT);
    return endSet();
  }
}
function halfRep(msg) { G.set.lastHalf = G.t; toast(msg, '#ffcf4a'); sfx.half(); G.set.counted = true }
function countRep() {
  const s = G.set, ex = G.ex;
  s.reps++; s.armed = false; G.stats.reps++;
  $('hReps').innerHTML = `${s.reps}<small>/${G.target}</small>`;
  if (s.src !== 'hold') s.E -= 1 / s.cap;
  for (const [m, w] of Object.entries(ex.muscles)) G.stats.muscle[m] = (G.stats.muscle[m] || 0) + w;
  if (navigator.vibrate && s.src === 'phone') navigator.vibrate(40);
  if (s.src === 'hold') { s.graded = false; sfx.rep(true); return }
  // camera / phone: judge the speed of this rep and the lowering of the last one
  const up = G.t - s.leftBot; let sc = 100, why = '';
  if (up < 0.35) { sc -= 35; why = 'Too fast: slow down' }
  if (s.downT != null && s.downT < 0.55) { sc -= 25; why = why || 'Control the way down' }
  grade(sc, why);
}
function gradeHold(atTop) {
  const s = G.set; s.graded = true;
  let sc = 100, why = '';
  if (atTop > 0.55) { sc = atTop > 1.6 ? 72 : 86; why = 'Don\'t hang at the top' }
  if (s.stall > 0.3) { sc -= 10 }
  grade(sc, why);
}
function grade(sc, why) {
  const s = G.set; sc = clamp(sc, 0, 100);
  G.stats.form += sc; G.stats.formN++; s.form += sc; s.n++;
  if (sc >= 95) { G.stats.good++; toast('Perfect', '#7be0a0'); sfx.rep(true) }
  else { toast(sc >= 80 ? 'Good · ' + why : why || 'OK', sc >= 80 ? '#fff' : '#ffcf4a'); sfx.rep(false) }
}
function failRep() {
  const s = G.set; s.fails++; G.stats.fails++; (G.stats.failAt = G.stats.failAt || []).push(G.ex.id + ' set ' + (G.si + 1) + ' rep ' + (s.reps + 1)); s.stall = 0; s.E = 0.22; G.p = 0;
  sfx.fail(); toast('Failed rep! The spotter helps you rack it', '#ff6a50');
  if (s.fails >= 2) { coach('Too heavy today. Take some weight off next set: good form builds more muscle than grinding.', 6); return endSet() }
}
function endSet() {
  const ex = G.ex, s = G.set;
  G.phase = 'setdone'; holding = false; refreshTouchUI();
  const full = s.reps >= G.target;
  const vol = (ex.bw ? 0 : G.kg * (ex.each ? 2 : 1)) * s.reps;
  G.stats.vol += vol; G.stats.sets++;
  if (full && !ex.bw) { G.stats.kgDone[ex.id] = Math.max(G.stats.kgDone[ex.id] || 0, G.kg); const pr = prs[ex.id]; if (!pr || G.kg > pr) { if (pr) G.stats.newPr = (G.stats.newPr || []).concat(`${ex.short}: ${G.kg} kg × ${s.reps}`); prs[ex.id] = G.kg; save('it-pr', prs) } }
  G.energy[ex.id] = Math.max(0, s.E);
  sfx.clank(1);
  toast(full ? `Set done · ${s.reps} reps` : `Set over · ${s.reps} reps`, full ? '#7be0a0' : '#ffcf4a');
  show('repBox', false); show('gauge', false); show('gl', false); show('energy', false);
  G.si++;
  const sets = G.mode === 'story' ? G.item.sets : Infinity;
  later(() => {
    if (G.si < sets) startRest();
    else {
      // strength gain when the exercise was done well
      const f = s.n ? s.form / s.n : 0;
      if (!ex.bw && f >= 75) { rms[ex.id] = Math.round(rmOf(ex.id) * 1.025 * 10) / 10; save('it-rm', rms); G.stats.gains.push(ex.short) }
      G.energy[ex.id] = 1; nextItem();
    }
  }, 900);
}

// ---------- rest between sets
function startRest() {
  G.phase = 'rest'; G.rest = { t: 0, E0: G.energy[G.ex.id] ?? 1, drink: G.si % 2 === 1 };
  const ap = approachOf(G.ex);
  fadeCut(() => {
    st.clearGear(); A.root.position.copy(ap.pos); A.root.position.y = 0; A.root.rotation.y = ap.ry + Math.PI * 0.85;
    st.camView([[1.4, 1.6, -2.3], [0, 1.2, 0]], true);
  });
  clearPanels(); show('restP');
  const want = restWant();
  $('restNext').textContent = `Next: set ${G.si + 1}${G.mode === 'story' ? ' of ' + G.item.sets : ''} · ${G.ex.short}. Aim for ${mmss(want)}.`;
  $('restTip').textContent = '💡 ' + TIPS[Math.floor(Math.random() * TIPS.length)];
  $('restGo').textContent = G.mode === 'open' ? 'Next set' : 'I\'m ready';
  if (G.mode === 'open') { $('restGo').insertAdjacentElement('afterend', doneBtn) }
}
const doneBtn = Object.assign(document.createElement('button'), { className: 'pbtn alt', id: 'restDone', textContent: 'Done with this exercise' });
doneBtn.onclick = () => { if (G.mode === 'open') backToFree() };
function restWant() { const m = G.mode === 'story' && G.lv.missions.find(m => m.k === 'rest'); return m ? m.v : (G.ex.muscles.legs || G.ex.muscles.back ? 120 : 90) }
function updateRest(dt) {
  const r = G.rest; r.t += dt; const game = r.t * 3, want = restWant();
  const rec = 1 - (1 - r.E0) * Math.exp(-game / 40);
  G.energy[G.ex.id] = rec; G.restGame = game;
  $('restT').innerHTML = `${mmss(game)}<small>Rest · clock runs 3×</small>`;
  $('restArc').setAttribute('stroke-dashoffset', 264 * (1 - Math.min(1, game / want)));
  $('restArc').setAttribute('stroke', game >= want ? '#7be0a0' : '#ffcf4a');
  $('recTxt').textContent = Math.round(rec * 100) + '%'; $('recM').querySelector('i').style.width = rec * 100 + '%';
  A.walk({ dt, speed: 0, drink: r.drink && (r.t % 9) < 4, hands: 'hips', tired: 1 - rec });
  // hands-free players: start the next set on their own once rested
  if ((usesCam() || usesPhone()) && game >= want + 6) restReady();
}
function restReady() { if (G.phase !== 'rest') return; fadeCut(() => enterLoad()) }
$('restGo').onclick = () => restReady();

// ---------- treadmill
function startTread() {
  const ex = G.ex;
  G.phase = 'tread'; clearPanels(); show('treadP');
  st.placeAt(ex); A.root.position.y = 0.215; st.setGear(ex, 0);
  st.camView(ex.cams[view % ex.cams.length], true);
  const prog = G.mode === 'story' ? G.item.prog : 'free';
  G.tr = { m: 0, t: 0, belt: 0, kmh: 0, prog, goal: G.mode === 'story' ? G.item.m : 0, drift: 0, steps: [], v: 0, stop: 0, base: A.root.position.clone() };
  $('hEx').textContent = 'Treadmill'; $('hSet').innerHTML = G.tr.goal ? `Run <b>${G.tr.goal} m</b>` : 'Free run';
  $('tDistL').textContent = G.tr.goal ? `of ${G.tr.goal} m` : 'metres';
  show('tSpdBtns', prog === 'free');
  applyTrack(); refreshTouchUI();
  coach(ex.tip, 6);
}
function onStep(src) {
  if (G.phase !== 'tread') return;
  if (src === 'cam' && !usesCam()) return; if (src === 'phone' && !usesPhone()) return;
  G.tr.steps.push(G.t); sfx.step();
}
const stepLen = kmh => clamp(0.6 + kmh * 0.035, 0.6, 1.1);
function updateTread(dt) {
  const T = G.tr, ex = G.ex;
  T.steps = T.steps.filter(t => G.t - t < 2.2);
  let cad = 0;
  if (T.steps.length >= 2 && G.t - T.steps[T.steps.length - 1] < 1.0) cad = (T.steps.length - 1) / (T.steps[T.steps.length - 1] - T.steps[0]);
  if (T.prog === 'free' && T.t < 0.05) T.kmh = 0;
  const want = T.prog === 'free' ? (T.set ?? (T.set = 6)) : PROGS[T.prog](T.m);
  if (T.stop > 0) { T.stop -= dt; T.kmh = 0; if (T.stop <= 0) toast('Belt restarting', '#fff') }
  else T.kmh += (want - T.kmh) * Math.min(1, dt * 0.8);
  const belt = T.kmh / 3.6;
  const v = cad * stepLen(T.kmh);
  T.v += (v - T.v) * Math.min(1, dt * 3);
  T.drift = clamp(T.drift + (T.v - belt) * dt * 0.3, -1, 0.28);
  if (T.drift <= -0.95 && T.stop <= 0) { T.stop = 3; T.drift = 0; G.stats.safety++; sfx.fail(); toast('Safety stop! Keep stepping with the belt', '#ff6a50') }
  if (T.stop > 0 && T.kmh < 0.3) T.drift *= 0.95;
  T.m += belt * dt; T.t += dt;
  // athlete: runs at the belt's pace while keeping up; drifts back if not
  A.root.position.copy(T.base); A.root.position.addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(A.root.quaternion), -T.drift);
  A.walk({ dt, speed: belt > 0.2 ? Math.max(belt * 0.6, Math.min(belt, T.v + 0.3)) : T.v });
  const tm = S.tread.t; tm.beltTex.offset.y += belt * dt / 0.57; tm.screen(T.kmh, T.m, T.t);
  treadHum(T.kmh);
  $('tSpd').textContent = T.kmh.toFixed(1); $('tDist').textContent = Math.floor(T.m); $('tTime').textContent = mmss(T.t);
  $('paceBar').querySelector('i').style.left = clamp((T.drift + 1) / 1.28 * 100, 0, 100) + '%';
  $('tMsg').textContent = T.stop > 0 ? 'Stopped' : T.drift < -0.45 ? 'Faster! You\'re falling behind' : T.drift > 0.15 ? 'Ease off, too close' : 'Keeping pace';
  if (T.goal && T.m >= T.goal) endTread();
}
function endTread() {
  const T = G.tr; treadHum(0);
  G.stats.runTime += T.t;
  G.stats.muscle.cardio = (G.stats.muscle.cardio || 0) + T.m / 20; G.stats.muscle.legs = (G.stats.muscle.legs || 0) + T.m / 60;
  G.stats.dist = (G.stats.dist || 0) + T.m;
  sfx.bell(); toast(`Run done · ${Math.round(T.m)} m in ${mmss(T.t)}`, '#7be0a0');
  G.phase = 'setdone'; refreshTouchUI();
  later(() => { if (G.mode === 'open') backToFree(); else nextItem() }, 1200);
}
$('tSlow').onclick = () => { if (G.tr) G.tr.set = Math.max(3, (G.tr.set ?? 6) - 1) };
$('tFast').onclick = () => { if (G.tr) G.tr.set = Math.min(18, (G.tr.set ?? 6) + 1) };
$('tStop').onclick = () => { if (G.phase === 'tread') endTread() };

// ---------- finishing a session
function finishLevel() {
  G.phase = 'sum'; clearPanels(); show('hud', false); refreshTouchUI();
  const L = G.lv, sx = G.stats, form = sx.formN ? sx.form / sx.formN : 0;
  const total = ['squat', 'bench', 'deadlift'].reduce((a, k) => a + (sx.kgDone[k] || 0), 0);
  const ok = m => ({ good: sx.good >= m.v, rest: sx.minRest >= m.v, form: form >= m.v, nofail: sx.fails === 0, kg: (sx.kgDone[m.ex] || 0) >= m.v, volume: sx.vol >= m.v, pace: sx.safety === 0, time: sx.runTime > 0 && sx.runTime <= m.v, total: total >= m.v }[m.k]);
  const res = L.missions.map(ok), got = 1 + res.filter(Boolean).length;
  const prev = stars[L.id] || 0; stars[L.id] = Math.max(prev, got); save('it-stars', stars);
  const log = load('it-log', []); log.push({ d: Date.now(), lv: L.id, vol: sx.vol, reps: sx.reps }); save('it-log', log.slice(-40));
  show('sum');
  $('sumN').textContent = `Session ${G.li + 1} complete`; $('sumT').textContent = L.title;
  $('sumStars').innerHTML = '★'.repeat(got) + `<i>${'★'.repeat(3 - got)}</i>`;
  $('sumMis').innerHTML = `<li class="ok">✓ Finished every set</li>` + L.missions.map((m, i) => `<li class="${res[i] ? 'ok' : ''}">${res[i] ? '✓' : '✗'} ${m.t}</li>`).join('');
  const mins = (performance.now() - sx.t0) / 60000;
  $('sumStats').innerHTML = [[Math.round(sx.vol).toLocaleString() + ' kg', 'Volume'], [sx.reps, 'Reps'], [Math.round(form) + '%', 'Form'], [sx.good, 'Perfect reps']]
    .concat(sx.dist ? [[Math.round(sx.dist) + ' m', 'Run'], [mmss(sx.runTime), 'Run time']] : []).concat([[sx.sets, 'Sets'], [Math.max(1, Math.round(mins)) + ' min', 'Session']])
    .map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');
  $('muscles').innerHTML = muscleSvg(sx.muscle);
  $('prs').innerHTML = (sx.newPr || []).map(t => `🏆 New personal record · ${t}`).concat(sx.gains.length ? [`💪 Stronger at: ${sx.gains.join(', ')}`] : []).join('<br>');
  $('sumCoach').textContent = L.outro;
  sfx.win(); if (L.id === 'test') sfx.cheer();
  const nextI = G.li + 1;
  $('sumNext').textContent = nextI < LEVELS.length ? 'Next session' : 'Back to the gym';
  $('sumNext').onclick = () => { show('sum', false); if (nextI < LEVELS.length) openLevelFromSum(nextI); else toMenu() };
  $('sumMap').onclick = () => { show('sum', false); toMenu(); openMap() };
}
function openLevelFromSum(i) { toMenu(); openMap(); openLevel(i) }
function muscleSvg(m) {
  const mx = Math.max(1, ...Object.values(m));
  const c = k => { const v = (m[k] || 0) / mx; return v > 0 ? `rgba(255,${Math.round(150 - v * 90)},${Math.round(90 - v * 50)},${0.25 + v * 0.75})` : 'rgba(255,255,255,.08)' };
  const base = 'fill="rgba(255,255,255,.06)" stroke="rgba(255,255,255,.18)" stroke-width="1"';
  const body = `<circle cx="50" cy="14" r="10" ${base}/><rect x="40" y="24" width="20" height="8" ${base}/>`;
  const front = `<svg viewBox="0 0 100 200">${body}
    <ellipse cx="30" cy="40" rx="9" ry="8" fill="${c('shoulders')}"/><ellipse cx="70" cy="40" rx="9" ry="8" fill="${c('shoulders')}"/>
    <rect x="37" y="34" width="12.5" height="20" rx="5" fill="${c('chest')}"/><rect x="50.5" y="34" width="12.5" height="20" rx="5" fill="${c('chest')}"/>
    <rect x="40" y="56" width="20" height="30" rx="5" fill="${c('core')}"/>
    <ellipse cx="25" cy="60" rx="6" ry="12" fill="${c('bi')}"/><ellipse cx="75" cy="60" rx="6" ry="12" fill="${c('bi')}"/>
    <ellipse cx="21" cy="86" rx="5" ry="12" fill="${c('forearm')}"/><ellipse cx="79" cy="86" rx="5" ry="12" fill="${c('forearm')}"/>
    <rect x="37" y="90" width="12" height="44" rx="6" fill="${c('legs')}"/><rect x="51" y="90" width="12" height="44" rx="6" fill="${c('legs')}"/>
    <rect x="38" y="140" width="10" height="40" rx="5" ${base}/><rect x="52" y="140" width="10" height="40" rx="5" ${base}/>
    <text x="50" y="196" fill="#888" font-size="9" text-anchor="middle">FRONT</text></svg>`;
  const back = `<svg viewBox="0 0 100 200">${body}
    <ellipse cx="30" cy="40" rx="9" ry="8" fill="${c('shoulders')}"/><ellipse cx="70" cy="40" rx="9" ry="8" fill="${c('shoulders')}"/>
    <path d="M37 34 L63 34 L60 74 L50 82 L40 74 Z" fill="${c('back')}"/>
    <ellipse cx="25" cy="60" rx="6" ry="12" fill="${c('tri')}"/><ellipse cx="75" cy="60" rx="6" ry="12" fill="${c('tri')}"/>
    <ellipse cx="21" cy="86" rx="5" ry="12" ${base}/><ellipse cx="79" cy="86" rx="5" ry="12" ${base}/>
    <ellipse cx="43" cy="92" rx="8" ry="9" fill="${c('glutes')}"/><ellipse cx="57" cy="92" rx="8" ry="9" fill="${c('glutes')}"/>
    <rect x="37" y="102" width="12" height="34" rx="6" fill="${c('legs')}"/><rect x="51" y="102" width="12" height="34" rx="6" fill="${c('legs')}"/>
    <rect x="38" y="140" width="10" height="40" rx="5" fill="${c('cardio')}"/><rect x="52" y="140" width="10" height="40" rx="5" fill="${c('cardio')}"/>
    <text x="50" y="196" fill="#888" font-size="9" text-anchor="middle">BACK</text></svg>`;
  return front + back;
}

// ---------- open gym: walk around, use any station
const OPEN = ['db', 'db2', 'incline', 'seated', 'bench', 'flat', 'rack', 'dead', 'cable', 'lat', 'row', 'tread', 'mat'];
async function startOpen() {
  G.mode = 'open'; G.stats = newStats(); G.energy = {}; G.kgMem = {}; G.lv = null;
  show('menu', false); show('hud'); $('hLog').innerHTML = '';
  await ensureControl();
  A.root.position.set(0, 0, 2.5); A.root.rotation.set(0, Math.PI, 0);
  backToFree(true);
  coach(isTouch ? 'Walk with the stick on the left. Walk up to any machine and tap Use.' : 'Walk with WASD or the arrow keys, drag to look around. Walk up to any machine and press E.', 7);
}
function backToFree(first) {
  clearPanels(); st.clearGear(); treadHum(0);
  const go = () => {
    G.phase = 'free'; G.ex = null;
    if (!first && G.lastSpot) { A.root.position.copy(G.lastSpot.pos); A.root.position.y = 0; A.root.rotation.y = G.lastSpot.ry + Math.PI }
    st.camFollow(); st.cam.yaw = 0; st.cam.pitch = 0;
    $('hEx').textContent = 'Open gym'; $('hSet').innerHTML = `${G.stats.sets} sets · ${Math.round(G.stats.vol).toLocaleString()} kg today`;
    refreshTouchUI();
  };
  if (first) go(); else fadeCut(go);
}
let near = null;
const kv = {};
function updateFree(dt) {
  let mx = (kv.KeyD || kv.ArrowRight ? 1 : 0) - (kv.KeyA || kv.ArrowLeft ? 1 : 0), mz = (kv.KeyS || kv.ArrowDown ? 1 : 0) - (kv.KeyW || kv.ArrowUp ? 1 : 0);
  if (stick.on) { mx = stick.x; mz = stick.y }
  const r = A.root, mag = Math.min(1, Math.hypot(mx, mz));
  let sp = 0;
  if (mag > 0.1) {
    // move relative to the camera
    const yaw = Math.atan2(st.camera.position.x - r.position.x, st.camera.position.z - r.position.z);
    const dx = mx * Math.cos(yaw) + mz * Math.sin(yaw), dz = -mx * Math.sin(yaw) + mz * Math.cos(yaw);
    sp = 1.9 * mag;
    const h = Math.hypot(dx, dz) || 1, nx = r.position.x + dx / h * sp * dt, nz = r.position.z + dz / h * sp * dt;
    if (gym.grid.free(nx, nz)) r.position.set(nx, 0, nz); else if (gym.grid.free(nx, r.position.z)) r.position.x = nx; else if (gym.grid.free(r.position.x, nz)) r.position.z = nz;
    const tgt = Math.atan2(-dx, -dz); let dy = tgt - r.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.rotation.y += dy * Math.min(1, dt * 10);
  }
  A.walk({ dt, speed: sp });
  // nearest station
  let best = null, bd = 2.0;
  for (const id of OPEN) { const s = S[id]; const d = Math.hypot(s.pos.x - r.position.x, s.pos.z - r.position.z); if (d < bd) { bd = d; best = id } }
  if (best !== near) {
    near = best;
    show('prompt', !!near && !isTouch); show('useBtn', !!near && isTouch);
    if (near) { $('prompt').textContent = `E · Use the ${S[near].name.toLowerCase()}`; $('prompt').onclick = useStation; $('useBtn').textContent = 'Use ' + S[near].name.toLowerCase() }
  }
}
function useStation() {
  if (G.phase !== 'free' || !near) return;
  const list = Object.values(EX).filter(e => e.st === near);
  if (!list.length) return;
  show('pick'); $('pickT').textContent = S[near].name;
  $('pickL').innerHTML = list.map(e => `<button data-ex="${e.id}"><b>${e.name}</b><span>${Object.keys(e.muscles).map(m => MUSCLES[m]).join(' · ')}</span></button>`).join('');
  $('pickL').querySelectorAll('[data-ex]').forEach(b => b.onclick = () => {
    show('pick', false);
    const ex = EX[b.dataset.ex]; G.ex = ex; G.si = 0; G.target = ex.f === 'deadlift' || ex.f === 'squat' ? 6 : ex.bw ? 12 : 10;
    G.lastSpot = approachOf(ex); G.item = null;
    show('prompt', false); show('useBtn', false); near = null;
    fadeCut(() => { if (ex.cardio) startTread(); else enterLoad() });
  });
}
$('useBtn').onclick = useStation;

// ---------- pause / quit / menu
function pause(on) { if (G.mode === 'menu') return; G.paused = on; show('pause', on); holding = false }
$('hPause').onclick = () => pause(true);
$('pResume').onclick = () => pause(false);
$('pQuit').onclick = () => { pause(false); toMenu() };
$('hView').onclick = () => cycleView();
function cycleView() {
  if (!G.ex || !['load', 'ready', 'set', 'tread'].includes(G.phase)) return;
  view++; st.cam.yaw = st.cam.pitch = 0; st.camView(G.ex.cams[view % G.ex.cams.length]);
}
function clearPanels() { for (const id of ['loadP', 'restP', 'treadP', 'repBox', 'gauge', 'gl', 'energy']) show(id, false); const d = $('restDone'); if (d) d.remove() }
function toMenu() {
  G.mode = 'menu'; G.phase = 'menu'; G.ex = null; holding = false;
  clearPanels(); show('hud', false); show('prompt', false); show('useBtn', false); show('menu'); treadHum(0);
  st.clearGear(); if (cam.st.on) cam.stop();
  menuPose(); renderWho(); refreshTouchUI();
}
function menuPose() { A.root.position.set(-1.2, 0, 1.2); A.root.rotation.set(0, 0.5, 0); G.menuT = 0 }

// ---------- touch UI: hold button, step buttons, stick
function refreshTouchUI() {
  const t = isTouch, ph = G.phase;
  show('holdBtn', t && ['ready', 'set'].includes(ph) && ctl() !== 'phone');
  show('stepBtns', t && ph === 'tread' && ctl() === 'touch');
  if (!t) return;
}
const hb = $('holdBtn');
hb.addEventListener('pointerdown', e => { e.preventDefault(); holding = true; hb.classList.add('down'); initAudio() });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) hb.addEventListener(ev, () => { holding = false; hb.classList.remove('down') });
for (const id of ['stL', 'stR']) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('down'); if (G.phase === 'tread') { G.tr.steps.push(G.t); sfx.step() } }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => b.classList.remove('down')) }
const stick = { on: false, id: null, x: 0, y: 0, cx: 0, cy: 0 };
const view$ = $('view');
let drag = null;
view$.addEventListener('pointerdown', e => {
  if (G.phase === 'free' && isTouch && e.clientX < innerWidth * 0.45) {
    stick.on = true; stick.id = e.pointerId; stick.cx = e.clientX; stick.cy = e.clientY; const s = $('stick'); s.style.display = 'block'; s.style.left = e.clientX - 60 + 'px'; s.style.top = e.clientY - 60 + 'px'; return;
  }
  if (G.phase === 'walk') { arrive(); return }
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
});
addEventListener('pointermove', e => {
  if (stick.on && e.pointerId === stick.id) {
    let dx = (e.clientX - stick.cx) / 50, dy = (e.clientY - stick.cy) / 50; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m }
    stick.x = dx; stick.y = dy; $('stick').querySelector('i').style.transform = `translate(${dx * 36}px,${dy * 36}px)`; return;
  }
  if (drag && e.pointerId === drag.id) { st.cam.yaw -= (e.clientX - drag.x) * 0.006; st.cam.pitch = clamp(st.cam.pitch + (e.clientY - drag.y) * 0.004, -0.6, 0.8); drag.x = e.clientX; drag.y = e.clientY }
});
const endPtr = e => { if (stick.on && e.pointerId === stick.id) { stick.on = false; stick.x = stick.y = 0; $('stick').style.display = 'none'; $('stick').querySelector('i').style.transform = '' } if (drag && e.pointerId === drag.id) drag = null };
addEventListener('pointerup', endPtr); addEventListener('pointercancel', endPtr);

// ---------- keyboard
const LIFT = new Set(['Space', 'ArrowUp', 'KeyW']);
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  kv[e.code] = true;
  if (e.code === 'Escape') { if (!$('pause').classList.contains('hide')) pause(false); else pause(true); return }
  if (G.paused) return;
  if (['ready', 'set'].includes(G.phase) && LIFT.has(e.code)) { holding = true; e.preventDefault(); initAudio() }
  if (G.phase === 'tread' && ['ArrowLeft', 'ArrowRight', 'Space', 'KeyA', 'KeyD'].includes(e.code) && !e.repeat) { G.tr.steps.push(G.t); sfx.step(); e.preventDefault() }
  if (G.phase === 'tread' && G.tr.prog === 'free') { if (e.code === 'ArrowUp') G.tr.set = Math.min(18, (G.tr.set ?? 6) + 0.5); if (e.code === 'ArrowDown') G.tr.set = Math.max(3, (G.tr.set ?? 6) - 0.5) }
  if (e.code === 'Enter') { if (G.phase === 'load') startSet(); else if (G.phase === 'rest') restReady(); else if (G.phase === 'walk') arrive() }
  if (e.code === 'KeyE' && G.phase === 'free') useStation();
  if (e.code === 'KeyV') cycleView();
  if (G.phase === 'load') { if (e.code === 'ArrowUp' || e.code === 'Equal') changeKg(1); if (e.code === 'ArrowDown' || e.code === 'Minus') changeKg(-1) }
  if (e.code === 'Space' && G.phase !== 'set' && G.phase !== 'ready') e.preventDefault();
});
addEventListener('keyup', e => { kv[e.code] = false; if (LIFT.has(e.code)) holding = false });
addEventListener('blur', () => { holding = false; for (const k in kv) kv[k] = false });

// ---------- main loop
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (window.__itDt) dt = window.__itDt;
  if (!G.paused) tick(dt);
  st.camUpdate(dt);
  st.render();
}
function tick(dt) {
  G.t += dt;
  updateNpcs(dt);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show') }
  if (coachT > 0) { coachT -= dt; if (coachT <= 0) show('coachLine', false) }
  const ph = G.phase;
  if (ph === 'menu') {
    G.menuT = (G.menuT || 0) + dt;
    A.walk({ dt, speed: 0, hands: 'hips' });
    // slow orbit with the athlete on the right of the picture (the title sits on the left)
    const a = 0.55 + Math.sin(G.menuT * 0.05) * 0.3, P = A.root.position, side = innerWidth > innerHeight ? 0.95 : 0;
    st.cam.mode = 'x'; st.cam.tp.set(P.x + Math.sin(a) * 3.3, 1.45, P.z + Math.cos(a) * 3.3);
    st.cam.tl.set(P.x - Math.cos(a) * side, side ? 1.05 : 0.45, P.z + Math.sin(a) * side);
    if (!side) st.cam.tp.set(P.x + Math.sin(a) * 4.6, 1.2, P.z + Math.cos(a) * 4.6);
    st.cam.k = 2;
  } else st.cam.k = 4;
  if (ph === 'walk') stepWalk(dt);
  if (ph === 'free') updateFree(dt);
  if (ph === 'load') {
    poseHold(dt);
    if (G.autoGo > 0) { G.autoGo -= dt; $('lpGo').textContent = `Start set (${Math.ceil(G.autoGo)})`; if (G.autoGo <= 0) startSet() }
  }
  if (ph === 'ready') {
    poseHold(dt); G.readyT -= dt;
    $('hCue').textContent = G.readyT > 0.4 ? (usesCam() ? 'Get in position · ' : '') + Math.ceil(G.readyT) : 'Go';
    if (G.readyT <= 0) beginReps();
  }
  if (ph === 'set') {
    updateSet(dt);
    if (G.phase === 'set' || G.phase === 'setdone') {
      const s = G.set, k = s.src === 'hold' ? 1 : 1 - Math.exp(-dt * 14);
      G.pv = lerp(G.pv ?? G.p, G.p, k);
      const effort = s.src === 'hold' ? (holding ? clamp(1.3 - s.E * 2, 0, 1) : 0) : clamp(1.1 - s.E * 1.5, 0, 0.6);
      st.pose(G.ex, G.pv, { dt, t: G.t, shake: effort });
      A.setPump(Math.min(1, (G.stats.reps || 0) / 60)); A.setSweat(Math.min(1, (performance.now() - G.stats.t0) / 600000));
      $('gauge').querySelector('i').style.height = G.p * 100 + '%';
      const E = s.E; $('energy').querySelector('i').style.width = E * 100 + '%'; $('energy').querySelector('.meter').classList.toggle('low', E < 0.25);
      $('eTxt').textContent = E < 0.1 ? 'Grinding' : E < 0.3 ? 'Tired' : '';
    }
  }
  if (ph === 'rest') updateRest(dt);
  if (ph === 'tread') updateTread(dt);
  if (usesCam() && G.mode !== 'menu') {
    const v = cam.st.view;
    $('camMsg').textContent = !cam.st.on ? $('camMsg').textContent : !cam.live() ? 'Step into view of the camera' : G.ex && G.ex.cardio && !cam.st.legs ? 'Step back so your legs are in view (arms count too)' : G.ex && G.ex.track === 'body' && v === 'upper' ? 'Step back so your hips are in view' : '';
  }
}
function poseHold(dt) { if (!G.ex || G.ex.cardio) return; G.pv = G.p; st.pose(G.ex, G.p, { dt, t: G.t }) }

// ---------- boot
renderCtlChips(); renderWho(); menuPose(); toMenu();
requestAnimationFrame(t => { last = t; requestAnimationFrame(frame) });
setTimeout(() => $('loading').classList.add('done'), 300);
if (!isTouch && meta.ctl === 'cam') loadTracker().catch(() => {});
if (qs.has('level')) { const i = +qs.get('level'); setTimeout(() => startLevel(i), 50) }
// test hook: run the game logic without drawing; bot(G) can press/release like a player
function sim(n, dt = 0.05, bot) { for (let i = 0; i < n; i++) { if (bot) bot(G, v => { holding = v }); tick(dt); flushFades() } return G.phase }
Object.assign(window.__it, { sim, startLevel, startOpen, enterLoad, startSet, toMenu, openMap, setHold: v => { holding = v }, arrive, restReady, step: () => onStep('keys') });
