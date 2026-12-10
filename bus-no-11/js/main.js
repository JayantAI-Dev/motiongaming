// Bus No. 11: a three-lane city runner driven by your own legs.
import * as THREE from 'three';
import { createWorld, LANES, L, districtOf, DIST_LEN } from './world.js';
import { createRunner, OUTFITS } from './runner.js';
import { createObstacles, POWERS } from './obstacles.js';
import { createMotion, motionPossible } from './motion.js';
import { createFitness, GOAL, BADGES, kcal, km } from './fitness.js';
import { createAudio } from './audio.js';
import * as net from './net.js';

const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isTouch = matchMedia('(pointer:coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
if (isTouch) document.body.classList.add('touch');
const F = createFitness();
const A = createAudio();
const fmt = n => Math.round(n).toLocaleString('en-IN');

// ---------- shared UI bits
function ringSVG(el, steps) {
  const p = clamp(steps / GOAL, 0, 1), r = 44, C = 2 * Math.PI * r;
  const ticks = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return `<line x1="${50 + Math.cos(a) * 38}" y1="${50 + Math.sin(a) * 38}" x2="${50 + Math.cos(a) * 41}" y2="${50 + Math.sin(a) * 41}" stroke="rgba(255,255,255,.25)" stroke-width="1"/>` }).join('');
  el.innerHTML = `<svg viewBox="0 0 100 100"><defs><linearGradient id="rg" x1="0" x2="1"><stop offset="0" stop-color="#3cc9a0"/><stop offset="1" stop-color="${p >= 1 ? '#ffd23f' : '#9ff7c2'}"/></linearGradient></defs>
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="8"/>${ticks}
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="url(#rg)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C * p} ${C}"/></svg>
    <div class="num"><div><b>${fmt(steps)}</b><small>of ${fmt(GOAL)} steps</small></div></div>`;
}
function starsHTML(n) { return Array.from({ length: 20 }, (_, i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('') }
let toastQ = 0;
function toast(e, title, sub = '', gold = false, ms = 3200) {
  const d = document.createElement('div'); d.className = 'toast panel' + (gold ? ' gold' : '');
  d.innerHTML = `<span class="e">${e}</span><span>${title}${sub ? `<small>${sub}</small>` : ''}</span>`;
  const box = $('toasts'); box.appendChild(d); while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 450) }, ms);
}
function fitEvents(evs) {
  for (const ev of evs) {
    if (ev.type === 'star') { toast('⭐', `Star ${ev.n} of 20`, `${fmt(ev.n * 500)} steps today`); A.star() }
    else if (ev.type === 'badge') { toast(ev.b.icon, `New badge: ${ev.b.name}`, `${fmt(ev.b.at)} steps today`, true, 4200); A.badge() }
    else if (ev.type === 'goal') { toast('🏆', '10,000 steps today!', 'Daily goal reached. Legend.', true, 5000) }
  }
}
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null }) }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null }
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && keepAwake.want) keepAwake(true) });
const awake = v => { keepAwake.want = v; keepAwake(v) };

// =====================================================================
// Phone as controller for a big screen (no 3D here, saves battery)
// =====================================================================
async function runPad(code) {
  $('loading').classList.add('done'); $('pad').classList.remove('hide');
  $('padCode').textContent = code;
  let conn = null, runSteps = 0, state = 'menu';
  const showToday = () => { const s = F.today(); $('padToday').style.width = (clamp(s / GOAL, 0, 1) * 100) + '%'; $('padTodayN').textContent = fmt(s) + ' today'; $('padStars').textContent = F.stars() + ' ★' };
  showToday();
  const send = (t, d) => conn && conn.emit(t, d);
  const M = createMotion({
    step: n => {
      const evs = F.add(n); fitEvents(evs); showToday();
      if (state === 'run') { runSteps += n; $('padN').textContent = fmt(runSteps) }
      send('steps', { n, spm: Math.round(M.cadence()), today: F.today(), ev: evs.map(e => e.type === 'badge' ? { type: 'badge', id: e.b.id } : e) });
    },
    lane: d => { send('in', { k: d > 0 ? 'right' : 'left' }); navigator.vibrate && navigator.vibrate(15) },
    jump: () => send('in', { k: 'jump' }),
    duck: () => send('in', { k: 'duck' }),
  });
  let started = false;
  const ensure = async () => { if (started) return; started = true; await M.start(); A.init(); awake(true) };
  document.addEventListener('pointerdown', ensure, { once: true });
  if (typeof DeviceMotionEvent === 'undefined' || typeof DeviceMotionEvent.requestPermission !== 'function') ensure();
  setInterval(() => { const s = Math.round(M.cadence()); $('padSpm').textContent = s; send('spm', { spm: s, live: M.live() }) }, 400);
  for (const b of document.querySelectorAll('#padGrid [data-k]')) b.addEventListener('pointerdown', e => { e.preventDefault(); ensure(); send('in', { k: b.dataset.k }); navigator.vibrate && navigator.vibrate(10) });
  $('pStart').addEventListener('click', () => { ensure(); send('start', {}) });
  const connect = async () => {
    $('padStatus').textContent = 'Connecting…';
    try {
      conn = await net.join(code);
      $('padStatus').innerHTML = '<b>Connected</b>';
      conn.presence({ kind: 'runner' });
      conn.on('state', d => {
        state = d.s;
        if (d.s === 'count') { runSteps = 0; $('padN').textContent = '0' }
        if (d.s === 'calib') M.calibrate();
        $('pStart').textContent = d.s === 'run' || d.s === 'count' ? 'Running…' : d.s === 'over' ? 'Run again' : 'Start run';
      });
    } catch (e) {
      $('padStatus').textContent = 'Could not connect: ' + (e.code || 'error') + '. Retrying…';
      setTimeout(connect, 2500);
    }
  };
  connect();
}

// =====================================================================
// Walk mode: a plain step counter
// =====================================================================
function runWalk(onDone) {
  $('walk').classList.remove('hide');
  const show = () => { const s = F.today(); ringSVG($('wRing'), s); $('wStars').innerHTML = starsHTML(F.stars()); $('wKcal').textContent = kcal(s); $('wKm').textContent = km(s).toFixed(1) };
  show();
  const M = createMotion({ step: n => { fitEvents(F.add(n)); show() } });
  M.setGestures(false); M.st.gestures = false;
  M.start(); A.init(); awake(true);
  const iv = setInterval(() => { $('wSpm').textContent = Math.round(M.cadence()); if (!M.live()) $('wNote').textContent = 'No motion data yet. On iPhone, allow Motion & Orientation access when asked. Steps count after a few in a row.' }, 500);
  $('bWalkDone').onclick = () => { clearInterval(iv); M.stop(); localStorage.setItem('b11-gest', '1'); awake(false); F.save(); $('walk').classList.add('hide'); onDone() };
}

// =====================================================================
// The game (solo phone, keyboard, or big screen)
// =====================================================================
const padMatch = location.hash.match(/^#join-([a-z]{4})/i);
if (padMatch) runPad(padMatch[1].toUpperCase());
else startGame();

function startGame() {
  const Q = qs.has('q') ? clamp(+qs.get('q'), 0, 2) : (isTouch ? 1 : 2);
  const renderer = new THREE.WebGLRenderer({ antialias: Q === 2 || (isTouch && devicePixelRatio < 2), powerPreference: 'high-performance' });
  const maxPR = Q === 2 ? 2 : Q === 1 ? 1.5 : 1;
  let pr = Math.min(devicePixelRatio, maxPR);
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = Q > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('view').appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 600);
  const world = createWorld(scene, Q);
  const runner = createRunner(Q); scene.add(runner.root);
  const obs = createObstacles(scene, Q);
  const outfit = () => OUTFITS.find(o => o.id === F.meta.outfit) || OUTFITS[0];
  runner.setOutfit(outfit());
  function resize() {
    renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 0.8 ? 74 : camera.aspect < 1.2 ? 68 : 60; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  // ---------- run state
  let mode = isTouch ? 'solo' : 'keys'; // solo (phone sensors), keys (desktop), screen (big screen + phone)
  let state = 'menu';
  let dur = +(localStorage.getItem('b11-dur') ?? 5);
  const R = {};
  function resetRun() {
    Object.assign(R, { dist: 0, speed: 0, lane: 1, prevLane: 1, x: 0, y: 0, vy: 0, air: false, duckT: 0, coins: 0, steps: 0, time: 0, hearts: 3, inv: 0, stumble: 0, pw: { magnet: 0, x2: 0, shoe: 0 }, shield: false, distK: 0, shake: 0, dodged: 0, stoodT: 0 });
    runner.shield.visible = false;
  }
  resetRun();
  let remote = null, remoteSpm = 0, remoteSpmT = 0, remoteLive = false, remoteToday = null;
  let menuDist = 0;

  // ---------- sensors on this device
  const motion = createMotion({
    step: n => {
      const evs = F.add(n); fitEvents(evs);
      if (state === 'run') { R.steps += n; A.step() }
    },
    lane: d => act(d > 0 ? 'right' : 'left'),
    jump: () => act('jump'),
    duck: () => act('duck'),
  });
  const sensorsLive = () => mode === 'solo' ? motion.live() : mode === 'screen' ? (remote && remoteLive) : false;
  function cadence() {
    if (mode === 'solo') return motion.cadence();
    if (mode === 'screen') return performance.now() - remoteSpmT < 1500 ? remoteSpm : 0;
    return 0;
  }
  // how fast your feet make the runner go
  const spmToSpeed = s => s < 40 ? 0 : s < 100 ? 2.5 + (s - 40) / 60 * 3.5 : s < 150 ? 6 + (s - 100) / 50 * 4 : Math.min(14, 10 + (s - 150) / 50 * 4);
  const paceName = s => s < 40 ? 'Stand' : s < 100 ? 'Walk' : s < 140 ? 'Jog' : s < 175 ? 'Run' : 'Sprint';

  // ---------- actions
  function act(k) {
    if (state !== 'run') return;
    if (k === 'left' || k === 'right') {
      const nl = clamp(R.lane + (k === 'left' ? -1 : 1), 0, 2);
      if (nl !== R.lane) { R.prevLane = R.lane; R.lane = nl; A.lane() }
    } else if (k === 'jump') {
      if (!R.air) { R.air = true; R.vy = R.pw.shoe > 0 ? 10.8 : 7.6; R.duckT = 0; A.jump() }
    } else if (k === 'duck') {
      R.duckT = 0.95; if (R.air) R.vy = Math.min(R.vy, -11); A.duck();
    }
  }
  // keyboard
  addEventListener('keydown', e => {
    const k = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'duck', KeyS: 'duck' }[e.code];
    if (k) { e.preventDefault(); if (!e.repeat) act(k) }
    if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'run') pause(); else if (state === 'pause') resume() }
    if (e.code === 'Enter' && state === 'menu' && !$('menu').classList.contains('hide') && mode === 'keys') startRun();
  });
  // swipes
  {
    let sx = 0, sy = 0, id = null, done = false;
    const v = $('view');
    v.addEventListener('pointerdown', e => { id = e.pointerId; sx = e.clientX; sy = e.clientY; done = false });
    v.addEventListener('pointermove', e => {
      if (e.pointerId !== id || done) return;
      const dx = e.clientX - sx, dy = e.clientY - sy, th = Math.min(innerWidth, innerHeight) * 0.06;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < th) return;
      done = true;
      if (Math.abs(dx) > Math.abs(dy)) act(dx > 0 ? 'right' : 'left'); else act(dy < 0 ? 'jump' : 'duck');
    });
    const up = () => { id = null }; v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
  }

  // ---------- menu
  function renderToday() {
    const s = mode === 'screen' && remoteToday != null ? remoteToday : F.today();
    ringSVG($('ring'), s); $('stars').innerHTML = starsHTML(Math.min(20, Math.floor(s / 500)));
    $('tKcal').textContent = kcal(s); $('tKm').textContent = km(s).toFixed(1); $('tStreak').textContent = F.streak();
    $('todayBadges').textContent = BADGES.filter(b => s >= b.at).map(b => b.icon).join(' ') || '';
  }
  function chips(box) {
    box.innerHTML = [3, 5, 10, 0].map(d => `<button class="chip${d === dur ? ' on' : ''}" data-d="${d}">${d ? d + ' min' : 'Endless'}</button>`).join('');
    box.querySelectorAll('.chip').forEach(b => b.onclick = () => { dur = +b.dataset.d; localStorage.setItem('b11-dur', dur); chips($('durChips')); chips($('durChips2')) });
  }
  chips($('durChips')); chips($('durChips2'));
  function showMenu() {
    state = 'menu'; renderToday();
    ['hud', 'over', 'pause', 'calib'].forEach(i => $(i).classList.add('hide'));
    if (mode === 'screen' && remote) { $('lobby').classList.remove('hide'); $('menu').classList.add('hide') }
    else { $('menu').classList.remove('hide'); $('lobby').classList.add('hide') }
    obs.reset(); A.stopMusic(); awake(false);
    if (remote) remote.emit('state', { s: 'menu' });
  }
  $('today').onclick = openSheet;
  $('bSolo').onclick = async () => { mode = 'solo'; A.init(); await motion.start(); startRun() };
  $('bKeys').onclick = () => { mode = 'keys'; A.init(); startRun() };
  $('bWalk').onclick = () => { $('menu').classList.add('hide'); runWalk(() => { showMenu() }) };
  $('bJoin').onclick = () => { const c = $('joinCode').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) { location.hash = 'join-' + c; location.reload() } };
  $('joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('bJoin').click() });
  $('bScreen').onclick = () => openScreen();
  $('bLobbyBack').onclick = () => { if (remote) { remote.leave(); remote = null } mode = isTouch ? 'solo' : 'keys'; history.replaceState(null, '', location.pathname + location.search); showMenu() };
  $('bLobbyGo').onclick = () => { A.init(); startRun() };

  // ---------- big screen
  async function openScreen() {
    mode = 'screen'; A.init();
    const code = net.newCode();
    $('menu').classList.add('hide'); $('lobby').classList.remove('hide');
    $('codeOut').textContent = code; history.replaceState(null, '', '#screen');
    const url = location.origin + location.pathname + '#join-' + code;
    $('joinUrl').textContent = url.replace(/^https?:\/\//, '');
    $('lobbyStatus').textContent = 'Opening the room…'; $('lobbyStatus').className = '';
    try {
      remote = await net.host(code);
    } catch (e) { $('lobbyStatus').textContent = 'Could not open a room (' + (e.code || 'error') + '). Check the internet and try again.'; return }
    $('lobbyStatus').textContent = 'Waiting for your phone…';
    remote.onPeers(ps => {
      const n = ps.length;
      $('lobbyStatus').textContent = n ? 'Phone connected. Ready!' : 'Waiting for your phone…'; $('lobbyStatus').className = n ? 'ok' : '';
      $('bLobbyGo').disabled = !n;
      if (!n) remoteLive = false;
      if (n && state !== 'menu') remote.emit('state', { s: state });
    });
    remote.on('in', d => act(d.k));
    remote.on('spm', d => { remoteSpm = d.spm; remoteSpmT = performance.now(); remoteLive = !!d.live });
    remote.on('steps', d => {
      remoteSpm = d.spm; remoteSpmT = performance.now(); remoteLive = true; remoteToday = d.today;
      if (state === 'run') { R.steps += d.n; A.step() }
      if (d.ev && d.ev.length) fitEvents(d.ev.map(e => e.type === 'badge' ? { type: 'badge', b: BADGES.find(b => b.id === e.id) } : e).filter(e => e.type !== 'badge' || e.b));
      if (state === 'menu') renderToday();
    });
    remote.on('start', () => { if (state === 'menu' || state === 'over') { A.init(); startRun() } else if (state === 'pause') resume() });
  }

  // ---------- run flow
  let countT = 0;
  function startRun() {
    resetRun(); obs.reset(); world.reset(); world.prebuild(0);
    ['menu', 'lobby', 'over', 'pause'].forEach(i => $(i).classList.add('hide'));
    $('hud').classList.remove('hide');
    $('hearts').classList.toggle('hide', dur !== 0);
    $('sense').classList.toggle('hide', mode === 'keys');
    state = 'count'; countT = mode === 'keys' ? 2.2 : 4.2;
    $('calib').classList.remove('hide');
    $('calib').querySelector('p').textContent = mode === 'keys' ? 'Arrow keys or WASD: left and right to switch lanes, up or Space to jump, down to duck.' : mode === 'screen' ? 'Stand facing the screen, hold the phone at your chest with both hands.' : 'Stand up, hold the phone at your chest with both hands, screen facing you.';
    $('calib').querySelector('.gdemo').classList.toggle('hide', mode === 'keys');
    if (remote) remote.emit('state', { s: 'count' });
    awake(true); A.startMusic(); A.setTempo(0);
    lastD = -1;
  }
  function beginRun() {
    $('calib').classList.add('hide'); state = 'run';
    if (mode === 'solo') motion.calibrate();
    if (remote) { remote.emit('state', { s: 'calib' }); remote.emit('state', { s: 'run' }) }
  }
  function pause() { if (state !== 'run') return; state = 'pause'; $('pause').classList.remove('hide'); A.stopMusic(); if (remote) remote.emit('state', { s: 'pause' }) }
  function resume() { if (state !== 'pause') return; $('pause').classList.add('hide'); state = 'run'; A.startMusic(); if (mode === 'solo') motion.calibrate(); if (remote) remote.emit('state', { s: 'run' }) }
  $('bPause').onclick = pause; $('bResume').onclick = resume;
  $('bQuit').onclick = () => { $('pause').classList.add('hide'); endRun('quit') };
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'run') pause() });
  function endRun(why) {
    state = 'over'; A.stopMusic(); awake(false); F.save();
    const score = Math.round(R.dist) + R.coins * 10;
    const best = F.meta.best || 0; const isBest = score > best;
    if (isBest) F.meta.best = score; F.meta.coins = (F.meta.coins || 0) + R.coins; F.meta.runs = (F.meta.runs || 0) + 1; F.save();
    $('overLab').textContent = why === 'time' ? 'Workout done' : why === 'crash' ? 'Out of hearts' : 'Run ended';
    $('overTitle').textContent = R.steps >= 500 ? 'Great workout!' : R.steps > 0 ? 'Nice run!' : (mode === 'keys' ? 'Nice run!' : 'Good start');
    $('overNew').textContent = isBest && score > 0 ? `New best score: ${fmt(score)}` : `Score ${fmt(score)} · best ${fmt(F.meta.best || 0)}`;
    $('oSteps').textContent = mode === 'keys' ? '—' : fmt(R.steps); $('oCoins').textContent = fmt(R.coins);
    $('oDist').textContent = R.dist >= 1000 ? (R.dist / 1000).toFixed(2) + ' km' : Math.round(R.dist) + ' m'; $('oKcal').textContent = mode === 'keys' ? '—' : kcal(R.steps);
    const s = mode === 'screen' && remoteToday != null ? remoteToday : F.today();
    $('oToday').textContent = mode === 'keys' ? 'Play on your phone to count real steps toward stars and badges.' : `Today: ${fmt(s)} steps, ${Math.min(20, Math.floor(s / 500))} of 20 stars. ${s >= GOAL ? 'Daily goal done!' : fmt(GOAL - s) + ' to go for 10,000.'}`;
    $('over').classList.remove('hide');
    if (remote) remote.emit('state', { s: 'over' });
  }
  $('bAgain').onclick = () => { A.init(); startRun() };
  $('bMenu').onclick = showMenu;

  function onHit(ob) {
    ob.hit = true;
    if (R.inv > 0) return;
    // ran sideways into something: bounce back to the lane you came from
    if (ob.kind === 'block' && Math.abs(R.x - LANES[R.lane]) > 0.55 && R.prevLane !== R.lane) {
      R.lane = R.prevLane; R.speed *= 0.7; R.shake = 0.25; A.hit(); ob.hit = false; R.inv = 0.4; return;
    }
    if (R.shield) { R.shield = false; runner.shield.visible = false; R.inv = 1.2; toast('🛡️', 'Shield saved you!'); A.power(); return }
    A.hit(); runner.blink(1.5); R.inv = 1.6; R.speed *= 0.25; R.stumble = 1; R.shake = 0.5; R.dodged = 0;
    navigator.vibrate && navigator.vibrate(120);
    if (dur === 0) { R.hearts--; if (R.hearts <= 0) { setTimeout(() => state === 'run' && endRun('crash'), 600) } }
    else toast('💥', 'Ouch!', 'Keep moving, the workout goes on.', false, 1600);
  }

  // ---------- sheet (steps, badges, outfits, settings)
  function openSheet() {
    const s = F.today();
    $('lifeFacts').innerHTML = `<span><b>${fmt(F.lifetime())}</b> steps all time</span><span><b>${F.totalBadges()}</b> badges</span><span>Best score <b>${fmt(F.meta.best || 0)}</b></span>`;
    const wk = F.week(); const mx = Math.max(GOAL, ...wk.map(d => d.steps));
    $('week').innerHTML = wk.map(d => `<div><span>${d.steps >= 1000 ? (d.steps / 1000).toFixed(1) + 'k' : d.steps}</span><i class="${d.steps >= GOAL ? 'goal' : ''}" style="height:${Math.max(2, d.steps / mx * 100)}px"></i>${d.day}</div>`).join('');
    $('badgeGrid').innerHTML = BADGES.map(b => { const n = F.meta.badges[b.id] || 0; return `<div class="badge${n ? ' got' : ''}">${n > 1 ? `<sup>×${n}</sup>` : ''}<span class="e">${b.icon}</span>${b.name}<br><small style="color:var(--mute)">${fmt(b.at)} steps</small></div>` }).join('');
    const tb = F.totalBadges();
    $('outfits').innerHTML = OUTFITS.map(o => `<button class="outfit${o.id === outfit().id ? ' on' : ''}" data-o="${o.id}" ${o.unlock && tb < o.unlock ? 'disabled' : ''}><i style="background:${o.shirt};border-color:${o.band}"></i>${o.name}${o.unlock && tb < o.unlock ? `<br><small>${o.unlock} badges</small>` : ''}</button>`).join('');
    $('outfits').querySelectorAll('.outfit').forEach(b => b.onclick = () => { F.meta.outfit = b.dataset.o; F.save(); runner.setOutfit(outfit()); openSheet() });
    $('sMusic').checked = A.musicOn; $('sSfx').checked = A.sfxOn; $('sGest').checked = motion.st.gestures; $('sFlip').checked = motion.st.flip;
    $('sheet').classList.remove('hide');
  }
  $('sMusic').onchange = e => A.setMusic(e.target.checked);
  $('sSfx').onchange = e => A.setSfx(e.target.checked);
  $('sGest').onchange = e => motion.setGestures(e.target.checked);
  $('sFlip').onchange = e => motion.setFlip(e.target.checked);
  $('sheetX').onclick = () => $('sheet').classList.add('hide');
  $('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').classList.add('hide') });

  // ---------- frame loop
  const clock = new THREE.Clock();
  let t = 0, lastD = -1, nudgeT = 0, fpsAcc = 0, fpsN = 0, prT = 0;
  const camLook = new THREE.Vector3();
  const hudEls = { coins: $('hCoins'), score: $('hScore'), time: $('hTime'), hearts: $('hearts'), steps: $('hSteps'), spm: $('hSpm'), pace: $('hPace'), fill: $('todayFill'), todayN: $('hTodayN'), starsN: $('hStarsN'), nudge: $('nudge'), powers: $('powers'), district: $('district'), dot: $('senseDot'), stxt: $('senseTxt') };
  let hudT = 0;
  function hud() {
    const h = hudEls;
    h.coins.textContent = fmt(R.coins);
    h.score.textContent = (R.dist >= 1000 ? (R.dist / 1000).toFixed(2) + ' km' : Math.round(R.dist) + ' m');
    if (dur) { const left = Math.max(0, dur * 60 - R.time); h.time.textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` }
    else h.time.textContent = `${Math.floor(R.time / 60)}:${String(Math.floor(R.time % 60)).padStart(2, '0')}`;
    h.hearts.textContent = '❤'.repeat(Math.max(0, R.hearts)) + '♡'.repeat(Math.max(0, 3 - R.hearts));
    h.steps.innerHTML = (mode === 'keys' ? '—' : fmt(R.steps)) + '<small>steps this run</small>';
    const c = cadence(); h.spm.textContent = Math.round(c); h.pace.textContent = mode === 'keys' ? 'Auto' : paceName(c);
    const s = mode === 'screen' && remoteToday != null ? remoteToday : F.today();
    h.fill.style.width = (clamp(s / GOAL, 0, 1) * 100) + '%'; h.todayN.textContent = fmt(s) + ' today'; h.starsN.textContent = Math.min(20, Math.floor(s / 500));
    h.powers.innerHTML = Object.entries(R.pw).filter(([k, v]) => v > 0).map(([k, v]) => `<div class="pill">${POWERS[k].name} ${Math.ceil(v)}s</div>`).join('') + (R.shield ? '<div class="pill">🛡️ Shield</div>' : '');
    const live = sensorsLive(); h.dot.classList.toggle('on', !!live);
    h.stxt.textContent = mode === 'screen' ? (remote && remote.peers().length ? (live ? 'phone sensors on' : 'phone connected, no motion yet') : 'phone not connected') : (live ? 'motion sensors on' : 'no motion data: swipe to play');
  }
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 1 / 20); t += dt;
    const c = cadence(); A.setTempo(c);
    if (state === 'count') {
      countT -= dt; const n = Math.ceil(countT - 0.2);
      $('count').textContent = n > 0 ? n : 'GO!';
      $('calLive').textContent = mode === 'keys' ? '' : sensorsLive() ? 'Sensors ready. Start jogging on the spot!' : (mode === 'screen' ? 'Waiting for motion from the phone…' : 'No motion data yet. You can still swipe to play.');
      if (countT <= 0) beginRun();
    }
    const running = state === 'run';
    if (running) {
      R.time += dt;
      if (dur && R.time >= dur * 60) { endRun('time') }
      // with no motion data (keyboard, or a phone that sends none) the runner jogs by itself
      const auto = mode === 'keys' || (!sensorsLive() && R.time > 3);
      let target = auto ? 8 + Math.min(5, R.dist / 450) : spmToSpeed(c);
      if (R.stumble > 0) { R.stumble = Math.max(0, R.stumble - dt * 1.2); target *= 1 - R.stumble * 0.6 }
      R.speed += clamp(target - R.speed, -4.5 * dt, 5 * dt);
      R.dist += R.speed * dt;
      // nudge to move when standing still
      if (!auto && R.speed < 0.5) R.stoodT += dt; else R.stoodT = 0;
      const showNudge = R.stoodT > 1.2;
      if (showNudge && nudgeT <= 0) { hudEls.nudge.innerHTML = sensorsLive() ? 'Jog on the spot!<small>Your legs are the bus. The faster you step, the faster you go.</small>' : (mode === 'screen' ? 'Waiting for your phone…<small>Hold it at your chest and jog on the spot.</small>' : 'Waiting for motion…<small>Allow motion access if asked. Swipes work too.</small>'); nudgeT = 1 }
      hudEls.nudge.classList.toggle('show', showNudge); nudgeT -= dt;
    } else if (state === 'menu') {
      // backdrop: the runner jogs through the empty city
      R.speed += (6 - R.speed) * Math.min(1, dt * 2); R.dist += R.speed * dt; R.lane = 1;
    } else if (state === 'over') { R.speed = Math.max(0, R.speed - dt * 6); R.dist += R.speed * dt; hudEls.nudge.classList.remove('show') }
    // lane slide & jump physics
    R.x += (LANES[R.lane] - R.x) * Math.min(1, dt * 13);
    if (R.air) { R.vy -= (R.duckT > 0 ? 46 : 23) * dt; R.y += R.vy * dt; if (R.y <= 0) { R.y = 0; R.air = false; R.vy = 0 } }
    R.duckT = Math.max(0, R.duckT - dt);
    R.inv = Math.max(0, R.inv - dt);
    for (const k in R.pw) R.pw[k] = Math.max(0, R.pw[k] - (running ? dt : 0));

    if (running) {
      const f = clamp(R.dist / 2500, 0, 1);
      obs.update(R.dist, dt, t, f);
      for (const ob of obs.live) {
        if (ob.hit) continue;
        if (ob.d + ob.len < R.dist - 0.35 || ob.d > R.dist + 0.35) continue;
        if (!ob.wide && Math.abs(R.x - ob.x) > 1.05) continue;
        let hit = false;
        if (ob.kind === 'jump') hit = R.y < ob.top - 0.28;
        else if (ob.kind === 'duck') hit = !(R.duckT > 0 && R.y < 0.4);
        else hit = true;
        if (hit) onHit(ob);
      }
      // coins & power-ups
      const mag = R.pw.magnet > 0, py = R.y + 0.9;
      for (const cn of obs.coins) {
        if (!cn.alive) continue;
        if (mag && cn.d - R.dist < 18 && cn.d > R.dist - 1) { const k = Math.min(1, dt * 9); cn.x += (R.x - cn.x) * k; cn.y += (py - cn.y) * k; cn.d += (R.dist - cn.d) * k * 0.6 }
        if (Math.abs(cn.d - R.dist) < 0.85 && Math.abs(cn.x - R.x) < 0.95 && Math.abs(cn.y - py) < 1.3) { cn.alive = false; cn.fly = 0.25; R.coins += R.pw.x2 > 0 ? 2 : 1; A.coin() }
      }
      for (const p of obs.pows) {
        if (!p.alive) continue;
        if (Math.abs(p.d - R.dist) < 1 && Math.abs(LANES[p.lane] - R.x) < 1.05 && R.y < 2.6) {
          p.alive = false; A.power();
          if (p.k === 'shield') { R.shield = true; runner.shield.visible = true } else R.pw[p.k] = POWERS[p.k].dur;
          toast(p.k === 'magnet' ? '🧲' : p.k === 'x2' ? '✖️2' : p.k === 'shield' ? '🛡️' : '👟', POWERS[p.k].name, p.k === 'shoe' ? 'Jumps go much higher.' : p.k === 'shield' ? 'Saves you from one bump.' : `${POWERS[p.k].dur} seconds`, false, 1800);
        }
      }
      // district names
      const k = Math.floor(R.dist / L), dk = Math.floor(k / DIST_LEN);
      if (dk !== lastD) { lastD = dk; hudEls.district.textContent = districtOf(k).name; hudEls.district.classList.add('show'); setTimeout(() => hudEls.district.classList.remove('show'), 2600) }
    }
    runner.shield.material.opacity = 0.14 + Math.sin(t * 6) * 0.05;
    runner.pose({ speed: R.speed, y: R.y, air: R.air, duck: R.duckT > 0, dt, lean: (LANES[R.lane] - R.x) / 2.4, stumble: R.stumble });
    runner.root.position.x = R.x; runner.root.position.z = -R.dist;

    // camera
    const portrait = camera.aspect < 0.8;
    R.shake = Math.max(0, R.shake - dt);
    const sh = R.shake * 0.25;
    if (state === 'menu' || state === 'over') {
      const a = t * 0.12;
      camera.position.set(3.2 + Math.sin(a) * 0.8, 2.0, -R.dist + 5.5);
      camLook.set(-0.3, 1.25, -R.dist - 4);
    } else {
      const cx = R.x * 0.55, cy = (portrait ? 3.4 : 2.9) + R.y * 0.35, cz = -R.dist + (portrait ? 6.6 : 6.0);
      camera.position.x += (cx - camera.position.x) * Math.min(1, dt * 7); camera.position.y += (cy - camera.position.y) * Math.min(1, dt * 6); camera.position.z = cz;
      camera.position.x += (Math.random() - 0.5) * sh; camera.position.y += (Math.random() - 0.5) * sh;
      camLook.set(R.x * 0.7, 1.15 + R.y * 0.3, -R.dist - 10);
    }
    camera.lookAt(camLook);
    world.update(-R.dist, camera.position, dt);
    if (!running) obs.update(state === 'menu' ? -1e9 : R.dist, 0, t, 0);
    renderer.render(scene, camera);

    hudT -= dt; if (hudT <= 0 && (running || state === 'count')) { hudT = 0.12; hud() }
    // adaptive resolution
    fpsAcc += dt; fpsN++; prT += dt;
    if (prT > 2) {
      const avg = fpsAcc / fpsN; fpsAcc = 0; fpsN = 0; prT = 0; let npr = pr;
      if (avg > 1 / 45 && pr > 0.7) npr = Math.max(0.7, pr - 0.15); else if (avg < 1 / 58 && pr < Math.min(devicePixelRatio, maxPR)) npr = Math.min(devicePixelRatio, maxPR, pr + 0.1);
      if (npr !== pr) { pr = npr; renderer.setPixelRatio(pr); resize() }
    }
  }
  // the backdrop city must not have obstacles while in the menu
  obs.reset();
  world.prebuild(0);
  frame();
  setTimeout(() => $('loading').classList.add('done'), 300);
  if (location.hash === '#screen') openScreen(); else showMenu();
  if (isTouch && motionPossible()) $('sense').classList.remove('hide');
  window.__b11 = { R, obs, world, act, F, motion, startRun, endRun, scene, camera, renderer, setMode: m => mode = m, state: () => state, runner };
}
