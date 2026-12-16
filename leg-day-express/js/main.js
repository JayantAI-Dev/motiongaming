// Leg Day Express: a three-lane city runner driven by your own legs.
import * as THREE from 'three';
import * as WX from './weather.js?v=43';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { TOON, StylizeShader, paperOverlay } from './toon.js?v=43';
import { createPainted } from './paint2d.js?v=43';
import { createWorld, LANES, L, districtOf, DIST_LEN } from './world.js?v=43';
import { createRunner, OUTFITS } from './runner.js?v=43';
import { createObstacles, POWERS, SNACKS } from './obstacles.js?v=43';
import { createMotion, motionPossible } from './motion.js?v=43';
import { createCamera, loadTracker } from './camera.js?v=43';
import { shareCard } from './share.js?v=43';
import { createFitness, GOALS, BADGES, kcal, km } from './fitness.js?v=43';
import { createAudio } from './audio.js?v=43';
import { createDuo } from './duo.js?v=43';
import * as net from './net.js?v=43';
import { CHAPTERS, CAST, loadStory, saveStory, unlocked, setHero, heroBlurb, heroName } from './story.js?v=43';

const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isMac = /Mac/.test(navigator.platform || navigator.userAgent) && !(navigator.maxTouchPoints > 1);
const isTouch = matchMedia('(pointer:coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
if (isTouch) document.body.classList.add('touch');
const F = createFitness();
const GOAL_ = () => F.goal();
const A = createAudio();
const fmt = n => Math.round(n).toLocaleString('en-IN');

// ---------- shared UI bits
function ringSVG(el, steps) {
  const GOAL = GOAL_(), p = clamp(steps / GOAL, 0, 1), r = 44, C = 2 * Math.PI * r;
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
    if (ev.type === 'star') { toast('⭐', `Star ${ev.n} of 20`, `${fmt(ev.n * GOAL_() / 20)} steps today`); A.star() }
    else if (ev.type === 'badge') { toast(ev.b.icon, `New badge: ${ev.b.name}`, `${fmt(ev.b.at)} steps today`, true, 4200); A.badge() }
    else if (ev.type === 'goal') { toast('🏆', `${fmt(GOAL_())} steps today!`, 'Daily goal reached. Legend.', true, 5000); setTimeout(() => toast('📤', 'Share your card', 'Tap Share on the results screen.', false, 3500), 1500) }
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
  const showToday = () => { const s = F.today(); $('padToday').style.width = (clamp(s / GOAL_(), 0, 1) * 100) + '%'; $('padTodayN').textContent = fmt(s) + ' today'; $('padStars').textContent = F.stars() + ' ★' };
  showToday();
  const send = (t, d) => conn && conn.emit(t, d);
  let C = null; // this phone's camera, when it is used to watch you instead of being held
  const cad = () => Math.round(C ? C.cadence() : M.cadence());
  const ctlCbs = {
    step: n => {
      const evs = F.add(n); fitEvents(evs); showToday();
      if (state === 'run') { runSteps += n; $('padN').textContent = fmt(runSteps) }
      send('steps', { n, spm: cad(), today: F.today(), ev: evs.map(e => e.type === 'badge' ? { type: 'badge', id: e.b.id } : e) });
    },
    lane: d => { send('in', { k: d > 0 ? 'right' : 'left' }); navigator.vibrate && navigator.vibrate(15) },
    jump: () => send('in', { k: 'jump' }),
    duck: () => send('in', { k: 'duck' }),
  };
  const M = createMotion(ctlCbs);
  $('pCam').onclick = async () => {
    if (C) return;
    $('pCam').textContent = 'Starting the camera…';
    try {
      C = createCamera(ctlCbs);
      await C.start(t => { $('pCam').textContent = t });
      M.stop(); M.st.gestures = false;
      C.preview.className = 'padCamPrev'; $('padCam').appendChild(C.preview); $('padCam').classList.remove('hide');
      $('pCam').classList.add('hide'); $('padHelp').textContent = 'Stand the phone upright about 2 m away, facing you, so Head, Hips and Knees are ticked. Jog on the spot, lean to switch lanes, hop to jump.';
      document.body.classList.add('padCamOn'); A.init(); awake(true);
    } catch (e) { C = null; $('pCam').textContent = e && e.name === 'NotAllowedError' ? 'Camera blocked. Allow it in the browser and tap again.' : 'The camera didn\'t start. Tap to try again.' }
  };
  let started = false;
  const ensure = async () => { if (started || C) return; started = true; await M.start(); A.init(); awake(true) };
  document.addEventListener('pointerdown', ensure, { once: true });
  if (typeof DeviceMotionEvent === 'undefined' || typeof DeviceMotionEvent.requestPermission !== 'function') ensure();
  setInterval(() => { const s = cad(); $('padSpm').textContent = s; send('spm', C ? { spm: s, live: C.live(), cam: 1, arms: C.arms(), tilt: C.tilt() } : { spm: s, live: M.live() }) }, 200);
  for (const b of document.querySelectorAll('#padGrid [data-k]')) b.addEventListener('pointerdown', e => { e.preventDefault(); ensure(); send('in', { k: b.dataset.k }); navigator.vibrate && navigator.vibrate(10) });
  $('pStart').addEventListener('click', () => { ensure(); send('start', {}) });
  const connect = async () => {
    $('padStatus').textContent = 'Connecting…';
    try {
      conn = await net.join(code);
      $('padStatus').innerHTML = '<b>Connected</b>' + (conn.via === 'relay' ? ' (via relay)' : '');
      conn.onLost = () => { conn.leave(); conn = null; $('padStatus').textContent = 'Connection lost. Reconnecting…'; setTimeout(connect, 800) };
      conn.presence({ kind: 'runner' });
      conn.on('state', d => {
        state = d.s;
        if (d.s === 'count') { runSteps = 0; $('padN').textContent = '0' }
        if (d.s === 'calib') { M.calibrate(); if (C) C.calibrate() }
        $('pStart').textContent = d.s === 'run' || d.s === 'count' ? 'Running…' : d.s === 'over' ? 'Run again' : 'Start run';
      });
    } catch (e) {
      $('padStatus').textContent = (e.code === 'no screen with that code' ? 'No screen with that code yet. Check the code on the big screen.' : 'Could not reach the screen (' + (e.code || 'error') + ').') + ' Retrying…';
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
const ENERGY_PER_M = 0.14; // a full bar lasts about 700 m
const padMatch = location.hash.match(/^#join-([a-z]{4})/i);
if (padMatch) runPad(padMatch[1].toUpperCase());
else startGame();


function startGame() {
  // the painted 2D street is the game's look; ?3d=1 brings back the 3D street (which then also sets the quality)
  const PAINT = qs.get('3d') !== '1';
  const Q = PAINT ? 0 : qs.has('q') ? clamp(+qs.get('q'), 0, 2) : (isTouch ? 1 : 2);
  const renderer = new THREE.WebGLRenderer({ antialias: Q === 2 || (isTouch && devicePixelRatio < 2), powerPreference: 'high-performance' });
  const maxPR = Q === 2 ? 2 : Q === 1 ? 1.75 : 1;
  let pr = Math.min(devicePixelRatio, maxPR);
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = Q > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('view').appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 600);
  const world = createWorld(scene, Q);
  const paint = PAINT ? createPainted($('view'), { maxDpr: isTouch ? 1.5 : 2, lanes: LANES }) : null;
  if (paint) renderer.domElement.style.display = 'none';
  let stridePh = 0, sideHint = false;
  // computers: soft glow on lamps, signs and the sun's warmth, plus a gentle vignette and colour grade.
  // Turned off by itself if the computer can't keep up. ?fx=0 turns it off, ?fx=1 forces it on.
  let composer = null, bloom = null, stylize = null, paperSheet = null;
  if (!PAINT && (qs.get('fx') === '1' || (Q === 2 && qs.get('fx') !== '0'))) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.12, 0.35, 0.95);
    // one bad pixel (NaN/inf) would smear over the whole screen through the blur: drop it at the source
    bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );',
      'vec4 texel = texture2D( tDiffuse, vUv ); if (any(isnan(texel)) || any(isinf(texel))) texel = vec4(0.); texel = min(texel, vec4(64.));');
    bloom.materialHighPassFilter.needsUpdate = true;
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    // painted look: soft ink lines, watercolour blotches and paper grain (also the old contrast and vignette)
    stylize = new ShaderPass(StylizeShader); if (!TOON) { stylize.uniforms.ink.value = 0; stylize.uniforms.paper.value = 0 }
    composer.addPass(stylize);
  }
  if (composer) stylize.uniforms.texel.value.set(1 / (innerWidth * renderer.getPixelRatio()), 1 / (innerHeight * renderer.getPixelRatio()));
  else if (TOON || PAINT) paperSheet = paperOverlay($('view'));
  // image-based light from the morning sky, so skin, cloth, metal and paint pick up soft colour
  // (rebuilt whenever the time of day or the weather changes)
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(world.sky.geometry, world.sky.material));
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(30, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1d6').multiplyScalar(6) })); sunBall.position.set(-200, 260, 230); envScene.add(sunBall);
  { const gnd = new THREE.Mesh(new THREE.CircleGeometry(450, 24), new THREE.MeshBasicMaterial({ color: '#6f675e' })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -5; envScene.add(gnd) }
  let skyNow = null, pedList = null, wearLong = false;
  // people on the pavement dress for the weather: hoodies, sweaters, beanies and scarves when it's cold,
  // caps when it's hot, umbrellas (or hoods up) in the rain. The runner pulls on long sleeves when it's cold.
  const UMB = ['#1b1e24', '#c0392b', '#2f6fd0', '#f4c81e', '#7d3c98', '#16a085', '#e8e2d6'], WOOL = ['#c8423a', '#2f6fd0', '#e7b416', '#3a7d44', '#6b4a8f', '#d9d4c7'];
  function dressCrowd(s) {
    const feel = WX.feel(s.temp), wet = s.wx === 'rain' || s.wx === 'storm' || s.wx === 'drizzle';
    runner.setWear({ long: feel === 'cold' }); wearLong = feel === 'cold'; if (paint) paint.setWear(feel, wet);
    if (!pedList) return;
    pedList.forEach((p, i) => {
      const h = k => ((i * 7919 + k * 104729) % 97) / 97; // steady per person, so outfits don't flicker
      const cold = feel === 'cold', hot = feel === 'hot';
      const umb = wet && h(1) < (s.wx === 'drizzle' ? 0.55 : 0.8) ? UMB[i % UMB.length] : null;
      p.r.setWear({
        long: cold || (wet && !umb) || h(2) < 0.15, pants: cold || h(3) < 0.35,
        hood: (cold && h(4) < 0.5) || (wet && !umb), beanie: cold && h(5) < 0.45 && !(cold && h(4) < 0.5) ? WOOL[i % WOOL.length] : null,
        scarf: cold && h(6) < 0.45 ? WOOL[(i + 3) % WOOL.length] : null, cap: hot && h(7) < 0.6 && !umb ? UMB[(i + 2) % UMB.length] : null, umbrella: umb,
      });
      p.sp = p.base * (wet ? 1.25 : hot ? 0.85 : 1); // hurrying in the rain, strolling in the heat
    });
  }
  function applySky(s) {
    skyNow = s; dressCrowd(s);
    $('keyArt').src = s.wx === 'rain' || s.wx === 'storm' || s.wx === 'drizzle' ? 'img/key-rain.webp' : 'img/key-dawn.webp';
    if (paint) paint.setSky(s);
    const r = world.setSky(s.time, s.wx);
    if (paint) return;
    renderer.toneMappingExposure = r.exposure; if (bloom) bloom.strength = r.bloom;
    sunBall.material.color.copy(r.sunCol).multiplyScalar(Math.max(0.3, r.sunI * 2.5));
    const old = scene.environment; scene.environment = pm.fromScene(envScene, 0.03).texture; scene.environmentIntensity = r.envI;
    if (old) old.dispose();
  }
  let skyPref = WX.loadPref(), skyLive = null;
  const skyState = () => WX.resolve(skyPref, skyLive);
  const female = () => F.meta.hero === 'f';
  let runner = createRunner(Q, { female: female() }); scene.add(runner.root);
  let heroThen = null;
  const applyHero = () => {
    setHero(female(), F.meta.name); $('storyBlurb').textContent = heroBlurb(female(), F.meta.name);
    const c = $('meChip'); c.textContent = F.meta.name ? `${female() ? '🏃‍♀️' : '🏃‍♂️'} ${heroName(F.meta.name)} · change` : '✎ Set your name and runner'; c.classList.toggle('set', !!F.meta.name);
  };
  applyHero();
  const obs = createObstacles(scene, Q);
  const outfit = () => OUTFITS.find(o => o.id === F.meta.outfit) || OUTFITS[0];
  runner.setOutfit(outfit());
  const portrait = () => camera.aspect < 0.85;
  function resize() {
    if (paint) paint.resize();
    renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight;
    if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); stylize.uniforms.texel.value.set(1 / (innerWidth * renderer.getPixelRatio()), 1 / (innerHeight * renderer.getPixelRatio())) }
    camera.fov = camera.aspect < 0.6 ? 72 : camera.aspect < 0.85 ? 68 : camera.aspect < 1.3 ? 64 : 58; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  // ---------- people on the pavements
  const peds = [];
  const PED_COLS = [['#f2efe6', '#4b4f58'], ['#e2304a', '#22252c'], ['#2f6fe0', '#e9e4d8'], ['#f4c81e', '#2b2d42'], ['#9b59b6', '#f2efe6'], ['#16a085', '#20242c']];
  for (let i = 0; i < (Q === 2 ? 9 : Q === 1 ? 6 : 0); i++) {
    const r = createRunner(1, { lite: true, cast: false, skin: ['#8d5a3b', '#b47552', '#6e4630', '#c58c66'][i % 4], noBand: true, hair: i % 3 ? '#120d0a' : '#3b2a20' });
    const c = PED_COLS[i % PED_COLS.length]; r.setOutfit({ shirt: c[0], shorts: c[1], band: '#fff', sole: '#333', shoe: '#4a3a2e' });
    scene.add(r.root); peds.push({ r, x: 0, d: 0, v: 0, sp: 1.1 + Math.random() * 0.5, base: 1.1 + Math.random() * 0.5, init: false });
  }
  pedList = peds; applySky(skyState());
  world.panoReady.then(() => skyNow && applySky(skyNow)); // bake the painted sky into the lighting once it's here
  function placePed(p, near) {
    const side = Math.random() < 0.5 ? -1 : 1; p.x = side * (5.9 + Math.random() * 0.4);
    p.d = R.dist + (near ? 15 + Math.random() * 90 : 100 + Math.random() * 50); p.v = (Math.random() < 0.5 ? 1 : -1) * p.sp; p.init = true;
    p.r.root.rotation.y = p.v > 0 ? 0 : Math.PI;
  }
  // dust puffs on impact
  const dustMat = new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(225,205,180,.9)'); gr.addColorStop(1, 'rgba(225,205,180,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t })(), transparent: true, depthWrite: false });
  const dust = Array.from({ length: 14 }, () => { const s = new THREE.Sprite(dustMat.clone()); s.visible = false; scene.add(s); return { s, t: 0, v: new THREE.Vector3() } });
  function puff(x, y, z, n = 8) {
    let k = 0; for (const p of dust) { if (p.t > 0) continue; p.t = 0.7; p.s.visible = true; p.s.position.set(x + (Math.random() - .5) * 0.6, y, z + (Math.random() - .5) * 0.6); p.v.set((Math.random() - .5) * 2.4, 0.6 + Math.random() * 1.4, (Math.random() - .5) * 2); if (++k >= n) break }
  }

  // ---------- run state
  let mode = isTouch ? 'solo' : 'keys'; // solo (phone sensors), keys (desktop), screen (big screen + phone)
  let state = 'menu';
  let dur = +(localStorage.getItem('b11-dur') ?? 5);
  let story = null;          // current chapter object while in story mode
  let storyIdx = 0;
  const SP = loadStory();
  const R = {};
  function resetRun(startD = 0) {
    Object.assign(R, { dist: startD, start: startD, speed: 0, lane: 1, prevLane: 1, moving: false, queued: null, x: 0, y: 0, vy: 0, air: false, duckT: 0, coins: 0, steps: 0, time: 0, hearts: 3, inv: 0, stumble: 0, pw: { magnet: 0, x2: 0, shoe: 0 }, shield: false, shake: 0, stoodT: 0, crashT: 0, fallDir: -1, crashes: 0, items: 0, blockedT: 0, energy: 100, backT: 0, carry: 0, blocker: null, rush: 0, electro: 0, restT: 0, breakT: 0, autoBreak: false, breakToast: false, lowWarned: false, tipI: 0, itemSpawned: 0, busT0: 0, bus: null, busStopT: 0, nextStop: 0, done: false });
    runner.shield.visible = false;
    for (const p of peds) p.init = false;
  }
  resetRun();
  let remote = null, remoteSpm = 0, remoteSpmT = 0, remoteLive = false, remoteToday = null, remoteCam = null;

  // ---------- sensors on this device
  const motion = createMotion({
    step: n => { const evs = F.add(n); fitEvents(evs); if (state === 'run') { R.steps += n; A.step() } },
    lane: d => act(d > 0 ? 'right' : 'left'),
    jump: () => act('jump'),
    duck: () => act('duck'),
  });
  // webcam on computers: jog on the spot in front of it
  let camLane = null, camWait = 0;
  const cam = createCamera({
    step: n => { const evs = F.add(n); fitEvents(evs); if (state === 'run') { R.steps += n; A.step() } },
    lane: d => act(d > 0 ? 'right' : 'left'),
    jump: () => act('jump'),
    duck: () => act('duck'),
  });
  document.body.appendChild(cam.preview);
  const CTL_KEY = isTouch ? 'b11-ctl-m' : 'b11-ctl';
  let ctl = localStorage.getItem(CTL_KEY) || 'cam';
  function ctlChips() {
    const box = $('ctlChips');
    box.innerHTML = '<span class="lab" style="align-self:center;margin-right:2px">Play with</span>' + (isTouch ? [['cam', '📷 Camera'], ['hold', '📱 Hold phone'], ['keys', '🎮 Normal']] : [['cam', '📷 Camera'], ['keys', '🎮 Normal']]).map(([k, l]) => `<button class="chip${k === ctl ? ' on' : ''}" data-c="${k}">${l}</button>`).join('');
    box.querySelectorAll('.chip').forEach(b => b.onclick = () => { ctl = b.dataset.c; localStorage.setItem(CTL_KEY, ctl); ctlChips() });
    $('keysSub').textContent = ctl === 'cam' ? 'Jog on the spot' : 'Normal: arrow keys';
    $('soloSub').textContent = ctl === 'cam' ? 'Jog in front of the camera' : ctl === 'keys' ? 'Normal: swipe to play' : 'Run on this phone';
  }
  const sensorsLive = () => mode === 'solo' ? motion.live() : mode === 'screen' ? (remote && remoteLive) : mode === 'cam' ? cam.live() : false;
  function cadence() {
    if (mode === 'solo') return motion.cadence();
    if (mode === 'cam') return cam.cadence();
    if (mode === 'screen') return performance.now() - remoteSpmT < 1500 ? remoteSpm : 0;
    return 0;
  }
  const spmToSpeed = s => s < 40 ? 0 : s < 100 ? 2.5 + (s - 40) / 60 * 3.5 : s < 150 ? 6 + (s - 100) / 50 * 4 : Math.min(14, 10 + (s - 150) / 50 * 4);
  const paceName = s => s < 40 ? 'Stand' : s < 100 ? 'Walk' : s < 140 ? 'Jog' : s < 175 ? 'Run' : 'Sprint';

  // ---------- actions
  function act(k) {
    if (state !== 'run') return;
    // knocked down: remember a lane change and do it the moment you're back up
    if (R.crashT > 0.35) { if (k === 'left' || k === 'right') R.queued = k; return }
    if (k === 'left' || k === 'right') {
      const nl = clamp(R.lane + (k === 'left' ? -1 : 1), 0, 2);
      if (nl !== R.lane) { R.prevLane = R.lane; R.lane = nl; R.moving = true; A.lane() }
    } else if (k === 'jump') {
      if (!R.air) { R.air = true; R.vy = R.pw.shoe > 0 ? 11.5 : 9.2; R.duckT = 0; A.jump() }
    } else if (k === 'duck') {
      R.duckT = 0.95; if (R.air) R.vy = Math.min(R.vy, -11); A.duck();
    }
  }
  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const k = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'duck', KeyS: 'duck' }[e.code];
    if (k && state === 'run') { e.preventDefault(); if (!e.repeat) { act(k); camLane = null } }
    if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'run') pause(); else if (state === 'pause') resume() }
  });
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
    ringSVG($('ring'), s); $('stars').innerHTML = starsHTML(F.stars(s)); $('tSteps').textContent = `${fmt(s)} / ${fmt(GOAL_())} steps`; $('tStarsN').textContent = F.stars(s);
    $('tKcal').textContent = kcal(s); $('tKm').textContent = km(s).toFixed(1); $('tStreak').textContent = F.streak();
    $('todayBadges').textContent = BADGES.filter(b => s >= b.at).map(b => b.icon).join(' ') || '';
    const done = CHAPTERS.filter(c => SP.stars[c.id]).length, st = CHAPTERS.reduce((a, c) => a + (SP.stars[c.id] || 0), 0);
    $('storyProg').textContent = done ? `${done} of ${CHAPTERS.length} done · ${st} ★` : `${CHAPTERS.length} chapters`;
  }
  function chips(box) {
    box.innerHTML = (box.id === 'durChips' ? '<span class="lab" style="align-self:center;margin-right:2px">Free run</span>' : '') + [3, 5, 10, 0].map(d => `<button class="chip${d === dur ? ' on' : ''}" data-d="${d}">${d ? d + ' min' : 'Endless'}</button>`).join('');
    box.querySelectorAll('.chip').forEach(b => b.onclick = () => { dur = +b.dataset.d; localStorage.setItem('b11-dur', dur); chips($('durChips')); chips($('durChips2')) });
  }
  chips($('durChips')); chips($('durChips2')); ctlChips();
  function showMenu() {
    state = 'menu'; story = null; duoRun = false; renderToday(); $('bDuo').textContent = duo.open ? `👥 Room ${duo.code}${duo.paired ? ' · ' + (duo.friend ? duo.friend.name : '') : ''}` : '👥 Run with a friend';
    ['hud', 'over', 'pause', 'calib', 'chat', 'chapters'].forEach(i => $(i).classList.add('hide'));
    cam.preview.classList.remove('show');
    if (mode === 'screen' && remote) { $('lobby').classList.remove('hide'); $('menu').classList.add('hide') }
    else { $('menu').classList.remove('hide'); $('lobby').classList.add('hide') }
    obs.reset(); if (finishArch) { obs.put(finishArch); finishArch = null } A.stopMusic(); awake(false);
    if (remote) remote.emit('state', { s: 'menu' });
  }
  $('today').onclick = openSheet;
  // warm up body tracking in the background so Play starts quickly
  setTimeout(() => { if (ctl === 'cam' && !padMatch && location.hash !== '#screen') loadTracker().catch(() => {}) }, 2500);
  // which input to use for a run started from the menu
  async function pickInput() {
    if (mode !== 'screen') {
      mode = ctl === 'cam' ? 'cam' : ctl === 'keys' ? 'keys' : isTouch ? 'solo' : 'keys'; // Normal mode = 'keys': the runner runs by itself
      if (mode === 'solo') await motion.start();
      if (mode === 'cam') {
        $('camLoad').classList.remove('hide');
        // Cancel always works, even if loading hangs
        const cancelled = new Promise(res => { $('camCancel').onclick = () => res('cancel') });
        try {
          const r = await Promise.race([cam.start(t => { $('camLoadT').textContent = t }), cancelled]);
          if (r === 'cancel') { cam.stop(); mode = 'keys'; toast('🎮', 'Normal mode', isTouch ? 'The runner runs by itself. Swipe to switch lanes, jump and roll.' : 'The runner runs by itself. Arrow keys to steer, up to jump, down to roll.', false, 3000) }
        }
        catch (e) {
          console.warn('[cam]', e); cam.stop(); mode = 'keys';
          toast('📷', e && e.name === 'NotAllowedError' ? 'Camera blocked' : 'Camera didn\'t start', e && e.name === 'NotAllowedError' ? 'Allow the camera in the address bar, then try again. Playing in Normal mode now.' : (e && /timed out/.test(e.message) ? 'Body tracking took too long to load. ' : '') + 'Playing in Normal mode now. Reload to try the camera again.', false, 5200);
        }
        $('camLoad').classList.add('hide');
      }
    }
    A.init();
  }
  // the first time anyone plays, ask who they are
  const askName = f => { if (F.meta.name) return f(); heroThen = f; openHero(); setTimeout(() => $('heroName').focus(), 60) };
  $('bSolo').onclick = () => askName(async () => { mode = 'solo'; await pickInput(); startRun() });
  $('bKeys').onclick = () => askName(async () => { mode = 'keys'; await pickInput(); startRun() });
  $('bWalk').onclick = () => { $('menu').classList.add('hide'); runWalk(() => { showMenu() }) };
  $('bJoin').onclick = () => { const c = $('joinCode').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) { location.hash = 'join-' + c; location.reload() } };
  $('joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('bJoin').click() });
  $('bScreen').onclick = () => openScreen();
  $('bJoinOpen').onclick = () => { $('joinOv').classList.remove('hide'); setTimeout(() => $('joinCode').focus(), 50) };
  $('joinX').onclick = () => $('joinOv').classList.add('hide');
  // runner picker: Ravi or Riya, plus outfit
  function setRunner(h) {
    if (F.meta.hero === h || (!F.meta.hero && h === 'm')) return;
    F.meta.hero = h; F.save();
    scene.remove(runner.root);
    runner = createRunner(Q, { female: h === 'f' }); runner.setOutfit(outfit()); scene.add(runner.root); if (skyNow) dressCrowd(skyNow);
    if (window.__b11) window.__b11.runner = runner;
    applyHero();
  }
  function openHero() {
    $('heroName').value = F.meta.name || '';
    $('heroName').oninput = () => { F.meta.name = $('heroName').value.trim().slice(0, 14); F.save(); applyHero() };
    document.querySelectorAll('.hero').forEach(b => { b.classList.toggle('on', b.dataset.h === (F.meta.hero || 'm')); b.onclick = () => { setRunner(b.dataset.h); openHero() } });
    $('heroOutfits').innerHTML = outfitButtons();
    $('heroOutfits').querySelectorAll('.outfit').forEach(b => b.onclick = () => { F.meta.outfit = b.dataset.o; F.save(); runner.setOutfit(outfit()); openHero() });
    goalPick($('heroGoal'));
    $('heroOv').classList.remove('hide');
  }
  $('meChip').onclick = openHero;
  // daily step goal: presets plus your own number
  function goalPick(box) {
    const g = F.goal(), custom = !GOALS.includes(g);
    box.innerHTML = GOALS.map(v => `<button class="chip${v === g ? ' on' : ''}" data-g="${v}">${v >= 1000 ? (v / 1000) + 'k' : v}</button>`).join('') +
      `<input type="number" inputmode="numeric" min="500" max="50000" step="500" placeholder="Custom" value="${custom ? g : ''}" class="${custom ? 'on' : ''}" aria-label="Custom daily step goal">`;
    const after = () => { renderToday(); ['heroGoal', 'sheetGoal'].forEach(id => id !== box.id && goalPick($(id))) };
    box.querySelectorAll('.chip').forEach(b => b.onclick = () => { F.setGoal(+b.dataset.g); goalPick(box); after() });
    const inp = box.querySelector('input');
    inp.onchange = () => { const v = +inp.value; if (v >= 500) { F.setGoal(v); goalPick(box); after() } };
  }
  function shareData() {
    const s = mode === 'screen' && remoteToday != null ? remoteToday : F.today();
    return { name: F.meta.name || '', steps: s, goal: F.goal(), km: km(s), kcal: kcal(s), streak: F.streak(), badges: BADGES.filter(b => s >= b.at).map(b => b.icon) };
  }
  async function doShare() {
    const r = await shareCard(shareData());
    if (r === 'fallback') toast('📤', 'Card saved', 'Attach the picture in WhatsApp to share it.', false, 3200);
  }
  $('bShare').onclick = doShare; $('bShare2').onclick = doShare;
  $('heroX').onclick = () => { $('heroOv').classList.add('hide'); const f = heroThen; heroThen = null; if (f) { if (!F.meta.name) { F.meta.name = 'Runner'; F.save(); applyHero() } f() } };
  $('bHow').onclick = () => $('howOv').classList.remove('hide');

  // ---------- sky: live (your clock and the weather where you are) or picked by hand
  function skyButton() { const st = skyState(); $('bSky').textContent = `${WX.icon(st)} Sky${skyPref.mode === 'live' ? ': live' : ''}` }
  async function refreshLive(ask = false) {
    const w = await WX.liveWeather(ask); if (w) skyLive = w;
    if (skyPref.mode === 'live' && (state === 'menu' || state === 'over')) applySky(skyState());
    skyButton(); if (!$('skyOv').classList.contains('hide')) renderSky();
    $('skyAsk').classList.add('hide');
    return w;
  }
  function renderSky() {
    const live = skyPref.mode === 'live', st = skyState();
    $('skyMode').innerHTML = [['live', '🌍 Live'], ['pick', '🎨 Pick my own']].map(([k, l]) => `<button class="chip${skyPref.mode === k ? ' on' : ''}" data-m="${k}">${l}</button>`).join('');
    $('skyMode').querySelectorAll('.chip').forEach(b => b.onclick = () => { skyPref.mode = b.dataset.m; WX.savePref(skyPref); applySky(skyState()); renderSky(); skyButton(); if (skyPref.mode === 'live') refreshLive() });
    $('skyNowT').textContent = WX.describe(st);
    const noLoc = live && !skyLive;
    $('skyHelp').textContent = live ? (skyLive ? 'The game follows your clock and the weather where you are right now. Rain there means rain on the road.' : 'The game follows your clock. Allow your location to bring in the weather where you are too.') : 'Pick the time of day and the weather for your runs.';
    $('skyLoc').classList.toggle('hide', !noLoc);
    $('skyPick').classList.toggle('hide', live);
    const chipsOf = (list, key) => list.map(([k, i, l]) => `<button class="chip${skyPref[key] === k ? ' on' : ''}" data-k="${k}">${i} ${l}</button>`).join('');
    if (!skyPref.temp) skyPref.temp = 'mild';
    $('skyTimes').innerHTML = chipsOf(WX.TIMES, 'time'); $('skyWx').innerHTML = chipsOf(WX.WEATHERS, 'wx'); $('skyTemp').innerHTML = chipsOf(WX.TEMPS, 'temp');
    for (const [box, key] of [['skyTimes', 'time'], ['skyWx', 'wx'], ['skyTemp', 'temp']]) $(box).querySelectorAll('.chip').forEach(b => b.onclick = () => { skyPref[key] = b.dataset.k; WX.savePref(skyPref); applySky(skyState()); renderSky(); skyButton() });
  }
  $('bSky').onclick = () => { renderSky(); $('skyOv').classList.remove('hide') };
  $('skyDone').onclick = () => $('skyOv').classList.add('hide');
  $('skyLoc').onclick = async () => { $('skyLoc').textContent = '📍 Finding your weather…'; const w = await refreshLive(true); $('skyLoc').textContent = '📍 Use my location for live weather'; if (!w) $('skyHelp').textContent = 'Couldn\'t get your location or weather. Allow location for this site in the browser settings, or pick your own sky.' };
  $('skyYes').onclick = () => refreshLive(true);
  $('skyNo').onclick = () => { WX.declineLocation(); $('skyAsk').classList.add('hide') };
  skyButton();
  // live weather: fetched quietly if location is already allowed; otherwise asked once, on the home screen
  WX.permission().then(p => {
    if (p === 'granted') refreshLive();
    else if (p !== 'denied' && skyPref.mode === 'live' && WX.locationAnswer() == null) $('skyAsk').classList.remove('hide');
  });
  // ---------- run with a friend, from anywhere
  const DUO_GOALS = [1000, 2000, 5000, 10000];
  let duoGoal = +(localStorage.getItem('lde-duo-goal') || 2000), duoRun = false, duoTeamDone = false, ghost = null;
  const who = () => ({ name: F.meta.name || 'Runner', hero: F.meta.hero || 'm', outfit: F.meta.outfit || '' });
  const duo = createDuo({
    paired: f => { toast('👥', `${f.name} joined!`, state === 'run' ? '' : 'Press Start together when you\'re both ready.', false, 2600); renderDuo(); makeGhost() },
    left: () => { renderDuo(); if (ghost) ghost.root.visible = false; if (state !== 'menu') toast('👥', 'Your friend left the run', 'Keep going on your own, or wait for them to rejoin.', false, 3000) },
    lost: () => { renderDuo(); toast('📶', 'Connection dropped', 'Reconnecting to your friend…', false, 2600) },
    go: () => duoStart(false),
    goal: () => renderDuo(),
    team: m => { if (m.steps != null) duo.lastFSteps = m.steps; if (state === 'run' && duoRun && !duoTeamDone) { duoTeamDone = true; endRun('team') } },
  });
  // what the friend sees of me
  const duoState = () => ({ s: state, run: state === 'run' && duoRun, steps: duoRun ? R.steps : 0, dist: duoRun ? runDist() : 0, x: +R.x.toFixed(2), y: +R.y.toFixed(2), air: R.air, duck: R.duckT > 0, speed: +R.speed.toFixed(2), fall: R.crashT > 0.3 ? R.fallDir : 0, keys: mode === 'keys' });
  function makeGhost() {
    const f = duo.friend; if (!f) return;
    if (ghost && ghost.fem === (f.hero === 'f')) { ghost.setName(f.name); return }
    if (ghost) scene.remove(ghost.root);
    const r = createRunner(Q, { female: f.hero === 'f', cast: false });
    r.setOutfit(OUTFITS.find(o => o.id === f.outfit && o.id !== F.meta.outfit) || OUTFITS.find(o => o.id !== (F.meta.outfit || OUTFITS[0].id)) || OUTFITS[1]);
    // a name over their head, so you always know which runner is your friend
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, depthTest: false })); tag.scale.set(0.9, 0.225, 1); tag.position.y = 2.15; tag.renderOrder = 5; r.root.add(tag);
    r.setName = n => { g.clearRect(0, 0, 256, 64); g.fillStyle = 'rgba(12,40,70,.82)'; g.beginPath(); g.roundRect ? g.roundRect(8, 8, 240, 48, 24) : g.rect(8, 8, 240, 48); g.fill(); g.fillStyle = '#9fd0ff'; g.font = '800 28px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n.slice(0, 14), 128, 33); tex.needsUpdate = true };
    // see-through, so a friend just ahead never hides the road from you
    r.root.traverse(o => { if (o.isMesh && o.material && o !== r.shield) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { m.transparent = true; m.opacity = Math.min(m.opacity, 0.6); m.depthWrite = false }) } });
    r.setName(f.name); r.fem = f.hero === 'f'; r.root.visible = false; r.gx = 0; r.gz = 0; scene.add(r.root); ghost = r;
  }
  function renderDuo() {
    const inRoom = duo.open || duo.connecting;
    $('duoStart').classList.toggle('hide', inRoom); $('duoRoom').classList.toggle('hide', !inRoom);
    const goals = id => { $(id).innerHTML = DUO_GOALS.map(g => `<button class="chip${g === (inRoom ? duo.goal : duoGoal) ? ' on' : ''}" data-g="${g}">${fmt(g)}</button>`).join(''); $(id).querySelectorAll('.chip').forEach(b => b.onclick = () => { duoGoal = +b.dataset.g; localStorage.setItem('lde-duo-goal', duoGoal); if (duo.open) duo.setGoal(duoGoal); renderDuo() }) };
    goals('duoGoals'); goals('duoGoals2');
    $('duoCodeT').textContent = duo.code || '····';
    $('duoInvite').classList.toggle('hide', duo.role !== 'host');
    $('duoMe').textContent = F.meta.name || 'You';
    const f = duo.friend, here = duo.paired;
    $('duoFriend').textContent = f ? f.name : duo.role === 'guest' ? 'Connecting…' : 'Waiting…';
    $('duoFriendS').textContent = here ? 'ready' : duo.role === 'guest' ? 'joining the room' : 'share the code';
    $('duoFriendBox').classList.toggle('on', here);
    $('duoGoalT').textContent = `Team goal: ${fmt(duo.goal)} steps together`;
    $('duoGoals2').classList.toggle('hide', duo.role !== 'host');
    $('duoNote').textContent = mode === 'keys' || (ctl === 'keys') ? 'Normal mode doesn\'t count steps. Pick 📷 Camera or 📱 Hold phone on the home screen to add steps to the team goal.' : 'Each of you plays with your own camera or phone. Your steps also count toward your own daily goal.';
    $('duoGo').disabled = !here;
  }
  function openDuo() { renderDuo(); $('duoOv').classList.remove('hide') }
  $('bDuo').onclick = () => askName(openDuo);
  $('duoClose').onclick = () => $('duoOv').classList.add('hide');
  $('duoCreate').onclick = async () => {
    $('duoCreate').disabled = true; $('duoCreate').textContent = 'Opening a room…';
    try { await duo.create(who(), duoGoal, duoState); renderDuo() }
    catch (e) { toast('📶', 'Couldn\'t open a room', 'Check your internet connection and try again.', false, 3200) }
    $('duoCreate').disabled = false; $('duoCreate').textContent = 'Create a run and invite';
  };
  async function duoJoin(code) {
    if (!/^[A-Z]{4}$/.test(code)) { toast('👥', 'Room codes have 4 letters'); return }
    duo.role = 'guest'; duo.code = code; openDuo();
    $('duoFriend').textContent = 'Connecting…';
    try { await duo.join(code, who(), duoState); renderDuo() }
    catch (e) { duo.leave(); renderDuo(); toast('👥', 'Couldn\'t find that run', e && e.code === 'no screen with that code' ? `No room called ${code}. Check the code with your friend.` : 'Check the code and your internet, then try again.', false, 3600) }
  }
  $('duoJoinB').onclick = () => duoJoin($('duoCode').value.trim().toUpperCase());
  $('duoCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('duoJoinB').click() });
  const inviteText = () => `Run with me in Leg Day Express! We need ${fmt(duo.goal)} steps together. Room ${duo.code}: ${duo.inviteLink()}`;
  $('duoWa').onclick = async () => { const t = inviteText(); try { if (navigator.share && isTouch) { await navigator.share({ text: t, title: 'Leg Day Express' }); return } } catch (e) { return } window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener') };
  $('duoCopy').onclick = async () => { try { await navigator.clipboard.writeText(duo.inviteLink()); toast('🔗', 'Link copied', 'Send it to your friend.', false, 1800) } catch (e) { prompt('Copy this link', duo.inviteLink()) } };
  $('duoLeave').onclick = () => { duo.leave(); if (ghost) ghost.root.visible = false; renderDuo() };
  $('duoGo').onclick = () => { if (!duo.paired) return; duo.go(); duoStart(true) };
  async function duoStart() {
    if (state === 'run' || state === 'count') return;
    $('duoOv').classList.add('hide');
    story = null; makeGhost();
    await pickInput(); duoRun = true; duoTeamDone = false; startRun();
  }
  // an invite link opens straight into the friend's room
  { const m = location.hash.match(/^#run-([a-z]{4})$/i); if (m) { history.replaceState(null, '', location.pathname + location.search); setTimeout(() => askName(() => duoJoin(m[1].toUpperCase())), 400) } }
  // every frame: the friend's runner on my road, and the team goal
  function duoTick(dt) {
    const f = duo.live();
    if (ghost) {
      const show = !!(f && f.run && duoRun && (state === 'run' || state === 'count' || state === 'pause'));
      ghost.root.visible = show;
      ghost.f = f;
      if (show) {
        ghost.gx += (f.x - ghost.gx) * Math.min(1, dt * 8);
        const tz = -f.dist - (f.speed || 0) * (performance.now() - duo.fsT) / 1000; // where they are now, not 0.3 s ago
        ghost.gz = Math.abs(ghost.gz - tz) > 20 ? tz : ghost.gz + (tz - ghost.gz) * Math.min(1, dt * 6);
        ghost.root.position.set(ghost.gx, 0, ghost.gz);
        ghost.pose({ speed: f.speed || 0, y: f.y || 0, air: !!f.air, duck: !!f.duck, dt, lean: 0, fall: f.fall ? 1 : 0, fallDir: f.fall || -1, roll: 0, tired: 0, stumble: 0 });
      }
    }
    const bar = $('duoBar'), on = duoRun && (state === 'run' || state === 'count' || state === 'pause');
    bar.classList.toggle('hide', !on);
    if (!on) return;
    const fs = f && f.run ? f.steps : (duo.lastFSteps || 0); if (f && f.run) duo.lastFSteps = f.steps;
    const team = R.steps + fs, g = duo.goal || 2000;
    $('duoTeamT').textContent = `👥 Team ${fmt(team)} / ${fmt(g)}`;
    $('duoFillMe').style.width = Math.min(100, R.steps / g * 100) + '%'; $('duoFillF').style.width = Math.min(100 - Math.min(100, R.steps / g * 100), fs / g * 100) + '%';
    const fn = duo.friend ? duo.friend.name : 'Friend';
    $('duoMeT').textContent = `You ${fmt(R.steps)}`; $('duoFT').textContent = f ? `${fn} ${fmt(fs)}${f.keys ? ' (Normal mode)' : ''}` : `${fn}: reconnecting…`;
    if (f && f.run) { const gap = f.dist - runDist(); $('duoGap').textContent = Math.abs(gap) < 3 ? 'side by side' : `${fn} ${Math.round(Math.abs(gap))} m ${gap > 0 ? 'ahead' : 'behind'}` } else $('duoGap').textContent = '';
    if (state === 'run' && team >= g && !duoTeamDone) { duoTeamDone = true; duo.team(R.steps); endRun('team') }
  }
  // the clock moves on: check the time of day again every few minutes while on the menu
  setInterval(() => { if (skyPref.mode === 'live' && state === 'menu') { const st = skyState(); if (!skyNow || st.time !== skyNow.time || st.wx !== skyNow.wx) applySky(st); if (skyLive && Date.now() - skyLive.t > 20 * 6e4) refreshLive() } }, 120000);
  $('howX').onclick = () => $('howOv').classList.add('hide');
  $('bLobbyBack').onclick = () => { if (remote) { remote.leave(); remote = null } mode = isTouch ? 'solo' : 'keys'; history.replaceState(null, '', location.pathname + location.search); showMenu() };
  $('bLobbyGo').onclick = () => { A.init(); startRun() };

  // ---------- story: chapter list and chat scenes
  const av = w => `<span class="av" style="background:${CAST[w].col}">${CAST[w].ini}</span>`;
  function openChapters() {
    // the story is about you: ask for a name the first time
    if (!F.meta.name) return askName(openChapters);
    $('chapList').innerHTML = CHAPTERS.map((c, i) => {
      const st = SP.stars[c.id] || 0, ok = unlocked(SP, i);
      return `<button class="chap" data-i="${i}" ${ok ? '' : 'disabled'}><span class="n">${i + 1}</span><span><b>${c.title}</b><small>${ok ? c.goal : '🔒 Finish chapter ' + i + ' first'}</small></span><span class="st">${'★'.repeat(st)}<i>${'★'.repeat(3 - st)}</i></span></button>`;
    }).join('');
    $('chapList').querySelectorAll('.chap').forEach(b => b.onclick = () => { $('chapters').classList.add('hide'); openChat(+b.dataset.i, 'intro') });
    $('chapters').classList.remove('hide');
  }
  $('bStory').onclick = () => { A.init(); openChapters() };
  $('chapX').onclick = () => $('chapters').classList.add('hide');
  $('chapters').addEventListener('click', e => { if (e.target === $('chapters')) $('chapters').classList.add('hide') });
  let chatTimer = null;
  function openChat(i, part, after) {
    const c = CHAPTERS[i]; storyIdx = i;
    $('menu').classList.add('hide'); $('lobby').classList.add('hide');
    $('chTitle').textContent = part === 'win' ? `${c.title} · done!` : `Chapter ${i + 1}: ${c.title}`;
    $('chPlace').textContent = c.place;
    const msgs = part === 'win' ? c.win : c.intro;
    const box = $('chMsgs'); box.innerHTML = '';
    $('chGoal').innerHTML = part === 'intro' ? `<b>Goal:</b> ${c.goal}${c.time ? ` · ${Math.floor(c.time / 60)}:${String(c.time % 60).padStart(2, '0')} on the clock` : ''}` : (after || '');
    $('chGoal').classList.toggle('hide', !$('chGoal').innerHTML);
    $('chGo').textContent = part === 'intro' ? 'Let\'s run' : (i + 1 < CHAPTERS.length ? 'Next chapter ›' : 'The end ❤️');
    $('chBack').textContent = part === 'intro' ? 'Back' : 'Menu';
    $('chat').classList.remove('hide');
    let k = 0; clearTimeout(chatTimer);
    const next = () => {
      if (k >= msgs.length) return;
      const [w, txt] = msgs[k++]; const me = CAST[w].me;
      const typ = document.createElement('div'); typ.className = 'typing'; typ.textContent = `${CAST[w].name} is typing…`; box.appendChild(typ); box.scrollTop = 1e6;
      chatTimer = setTimeout(() => {
        typ.remove();
        const d = document.createElement('div'); d.className = 'msg' + (me ? ' me' : '');
        d.innerHTML = `${av(w)}<div class="bub">${me ? '' : `<small style="color:${CAST[w].col}">${CAST[w].name}</small>`}${txt}</div>`;
        box.appendChild(d); box.scrollTop = 1e6; A.lane();
        chatTimer = setTimeout(next, 450);
      }, k === 1 ? 350 : 650 + Math.min(900, txt.length * 14));
    };
    next();
    $('chBack').onclick = () => { clearTimeout(chatTimer); $('chat').classList.add('hide'); showMenu() };
    $('chGo').onclick = async () => {
      clearTimeout(chatTimer); $('chat').classList.add('hide');
      if (part === 'intro') { await pickInput(); story = c; startRun() }
      else if (i + 1 < CHAPTERS.length) openChat(i + 1, 'intro');
      else showMenu();
    };
  }
  function chatToast(w, txt) {
    const d = document.createElement('div'); d.className = 'toast panel';
    d.innerHTML = `<span class="chatToast">${av(w)}<span><small style="color:${CAST[w].col};font-weight:800">${CAST[w].name}</small>${txt}</span></span>`;
    const box = $('toasts'); box.appendChild(d); while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 450) }, 3600);
  }

  // ---------- big screen
  async function openScreen() {
    mode = 'screen'; A.init();
    const code = net.newCode();
    $('menu').classList.add('hide'); $('lobby').classList.remove('hide');
    $('codeOut').textContent = code; history.replaceState(null, '', location.pathname + location.search + '#screen');
    const url = location.origin + location.pathname + '#join-' + code;
    $('joinUrl').textContent = url.replace(/^https?:\/\//, '');
    $('lobbyStatus').textContent = 'Opening the room…'; $('lobbyStatus').className = '';
    try { remote = await net.host(code) } catch (e) { $('lobbyStatus').textContent = 'Could not open a room (' + (e.code || 'error') + '). Check the internet and try again.'; return }
    $('lobbyStatus').textContent = 'Waiting for your phone…';
    remote.onPeers(ps => {
      const n = ps.length;
      $('lobbyStatus').textContent = n ? 'Phone connected. Ready!' : 'Waiting for your phone…'; $('lobbyStatus').className = n ? 'ok' : '';
      $('bLobbyGo').disabled = !n; if (!n) remoteLive = false;
      if (n && state !== 'menu') remote.emit('state', { s: state });
    });
    remote.on('in', d => act(d.k));
    remote.on('spm', d => { remoteSpm = d.spm; remoteSpmT = performance.now(); remoteLive = !!d.live; remoteCam = d.cam ? { arms: d.arms, tilt: d.tilt || 0, t: performance.now() } : null });
    remote.on('steps', d => {
      remoteSpm = d.spm; remoteSpmT = performance.now(); remoteLive = true; remoteToday = d.today;
      if (state === 'run') { R.steps += d.n; A.step() }
      if (d.ev && d.ev.length) fitEvents(d.ev.map(e => e.type === 'badge' ? { type: 'badge', b: BADGES.find(b => b.id === e.id) } : e).filter(e => e.type !== 'badge' || e.b));
      if (state === 'menu') renderToday();
    });
    remote.on('start', () => {
      if (!$('chat').classList.contains('hide')) { $('chGo').click(); return }
      if (state === 'menu' || state === 'over') { A.init(); startRun() } else if (state === 'pause') resume();
    });
  }

  // ---------- run flow
  let countT = 0, finishArch = null, stopSign = null;
  function startRun() {
    const sd = story ? story.startDist : 0;
    { const st = skyState(); if (!skyNow || st.time !== skyNow.time || st.wx !== skyNow.wx || st.temp !== skyNow.temp) applySky(st);
      if (skyPref.mode === 'live' && (st.wx !== 'clear' || st.time === 'night' || st.time === 'dawn' || st.time === 'dusk')) setTimeout(() => toast(WX.icon(st), st.from === 'live' ? 'Live weather' : 'Your time of day', WX.describe(st) + (st.wx === 'rain' || st.wx === 'storm' ? '. Wet roads ahead!' : st.time === 'night' ? '. Street lights are on.' : ''), false, 2600), 600) }
    resetRun(sd); obs.reset(sd); world.reset(); world.prebuild(-sd);
    if (finishArch) { obs.put(finishArch); finishArch = null }
    ['menu', 'lobby', 'over', 'pause', 'chat', 'chapters'].forEach(i => $(i).classList.add('hide'));
    $('hud').classList.remove('hide');
    $('hearts').classList.toggle('hide', !!story || dur !== 0 || duoRun);
    $('goal').classList.toggle('hide', !story);
    $('sense').classList.toggle('hide', mode === 'keys');
    $('bNext').classList.add('hide');
    if (story) {
      finishArch = obs.get('arch', story.gate); finishArch.position.set(0, 0, -(sd + story.target));
      obs.stopAt(sd + story.target);
      if (story.race) {
        obs.setAvoid([0]);
        const b = obs.addObs('bus', 0, sd + 4, { racer: true, wake: 1e9 }); b.o.rotation.y = Math.PI; b.o.position.z = -(b.d + 11); b.speed = 0;
        R.bus = b; R.nextStop = sd + story.race.stopEvery;
      }
    }
    state = 'count'; countT = mode === 'keys' ? 2.4 : 4.2; camWait = 0;
    $('calib').classList.remove('hide');
    $('calib').querySelector('h2').textContent = story ? story.title : 'Get ready';
    $('calib').querySelector('p').textContent = mode === 'keys' ? (isTouch ? 'Normal mode: the runner runs by itself. Swipe left or right to switch lanes, up to jump, down to roll.' : 'Normal mode: the runner runs by itself. Arrow keys or WASD: left and right to switch lanes, up or Space to jump, down to duck.') : mode === 'cam' ? (isTouch ? 'Stand the phone upright (portrait) against something about 1 to 1.5 m away. Waist up is enough; head to knees tracks best.' : 'Step back until you fit in the tall box from the shoulders down to your hips at least. Knees in view track best.') : mode === 'screen' ? 'Stand facing the screen, hold the phone at your chest with both hands.' : 'Stand up, hold the phone at your chest with both hands, screen facing you.';
    $('calib').querySelector('.gdemo').classList.toggle('hide', mode === 'keys');
    $('calib').querySelector('.gdemo').innerHTML = mode === 'cam' ? '<div><b>🏃</b>Jog on the spot. Only your legs make the runner run: knee lifts, or your body bouncing with each step</div><div><b>↔</b>Lean left or right to change lanes</div><div><b>⤒</b>Hop to jump, duck down to roll. Raise a hand and so does the runner</div>' : '<div><b>🏃</b>Jog on the spot to run</div><div><b>↔</b>Lean to switch lanes</div><div><b>⤒</b>Hop to jump</div>';
    cam.preview.classList.toggle('show', mode === 'cam'); cam.preview.classList.add('camBig');
    if (remote) remote.emit('state', { s: 'count' });
    awake(true); A.startMusic(); A.setTempo(0);
    lastD = -1; hud();
  }
  function beginRun() {
    $('calib').classList.add('hide'); state = 'run';
    if (mode === 'solo') motion.calibrate();
    if (mode === 'cam') { cam.calibrate(); camLane = null; cam.preview.classList.remove('camBig') }
    if (remote) { remote.emit('state', { s: 'calib' }); remote.emit('state', { s: 'run' }) }
  }
  function pause() { if (state !== 'run') return; state = 'pause'; $('pause').classList.remove('hide'); A.stopMusic(); if (remote) remote.emit('state', { s: 'pause' }) }
  function resume() { if (state !== 'pause') return; $('pause').classList.add('hide'); state = 'run'; A.startMusic(); if (mode === 'solo') motion.calibrate(); if (mode === 'cam') { cam.calibrate(); camLane = null } if (remote) remote.emit('state', { s: 'run' }) }
  $('bPause').onclick = pause; $('bResume').onclick = resume;
  $('bQuit').onclick = () => { $('pause').classList.add('hide'); endRun('quit') };
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'run') pause() });
  const runDist = () => R.dist - R.start;
  function endRun(why) {
    if (state === 'over') return;
    state = 'over'; A.stopMusic(); awake(false); F.save();
    const score = Math.round(runDist()) + R.coins * 10;
    F.meta.coins = (F.meta.coins || 0) + R.coins; F.meta.runs = (F.meta.runs || 0) + 1;
    const fmtD = d => d >= 1000 ? (d / 1000).toFixed(2) + ' km' : Math.round(d) + ' m';
    $('oSteps').textContent = mode === 'keys' ? '—' : fmt(R.steps); $('oCoins').textContent = fmt(R.coins);
    $('oDist').textContent = fmtD(runDist()); $('oKcal').textContent = mode === 'keys' ? '—' : kcal(R.steps);
    const s = mode === 'screen' && remoteToday != null ? remoteToday : F.today();
    const todayTxt = mode === 'keys' ? 'Play on your phone to count real steps toward stars and badges.' : `Today: ${fmt(s)} steps, ${F.stars(s)} of 20 stars. ${s >= GOAL_() ? 'Daily goal done!' : fmt(GOAL_() - s) + ' to go for your ' + fmt(GOAL_()) + ' goal.'}`;
    if (story) {
      const c = story, won = why === 'win';
      if (won) {
        const st = 1 + (R.crashes <= 1 ? 1 : 0) + (R.coins >= 40 ? 1 : 0);
        SP.stars[c.id] = Math.max(SP.stars[c.id] || 0, st); saveStory(SP);
        A.badge(); F.save();
        if (remote) remote.emit('state', { s: 'over' });
        // the win plays out as a chat, then the results card
        setTimeout(() => {
          $('hud').classList.add('hide');
          openChat(storyIdx, 'win', `${'★'.repeat(st)}${'☆'.repeat(3 - st)} · ${fmt(R.coins)} coins · ${R.crashes} crash${R.crashes === 1 ? '' : 'es'}${mode === 'keys' ? '' : ` · ${fmt(R.steps)} steps`}<br><small style="color:var(--dim)">${todayTxt}</small>`);
        }, 1400);
        return;
      }
      $('overLab').textContent = `Chapter ${storyIdx + 1}: ${c.title}`;
      $('overTitle').textContent = why === 'quit' ? 'Run ended' : 'Not this time';
      $('overNew').textContent = why === 'quit' ? '' : (typeof why === 'string' && why.length > 12 ? why : c.fail);
      $('bAgain').textContent = 'Try again';
    } else {
      const best = F.meta.best || 0, isBest = score > best;
      if (isBest) F.meta.best = score;
      $('overLab').textContent = why === 'time' ? 'Workout done' : why === 'crash' ? 'Out of hearts' : why === 'team' ? 'Team goal done!' : 'Run ended';
      $('overTitle').textContent = why === 'team' ? 'You did it together!' : R.steps >= 500 ? 'Great workout!' : 'Nice run!';
      $('overNew').textContent = isBest && score > 0 ? `New best score: ${fmt(score)}` : `Score ${fmt(score)} · best ${fmt(F.meta.best || 0)}`;
      $('bAgain').textContent = 'Run again';
      if (duoRun) {
        const f = duo.live(), fs = Math.max(f && f.run ? f.steps : 0, duo.lastFSteps || 0), fn = duo.friend ? duo.friend.name : 'Your friend';
        $('overNew').textContent = `👥 You ${fmt(R.steps)} + ${fn} ${fmt(fs)} = ${fmt(R.steps + fs)} of ${fmt(duo.goal)} team steps`;
        $('bAgain').textContent = duo.open ? 'Run again together' : 'Run again';
        if (why === 'team') { A.badge(); toast('🏆', 'Team goal done!', `${fmt(duo.goal)} steps with ${fn}.`, true, 3200) }
      }
    }
    F.save();
    $('oToday').textContent = todayTxt;
    $('over').classList.remove('hide'); cam.preview.classList.remove('show');
    if (remote) remote.emit('state', { s: 'over' });
  }
  $('bAgain').onclick = () => { A.init(); if (duoRun && duo.open) { showMenu(); openDuo() } else startRun() };
  $('bMenu').onclick = showMenu;

  // ---------- crashes: nothing solid can be run through
  function crash(ob) {
    ob.hit = true;
    if (R.shield) {
      R.shield = false; runner.shield.visible = false; ob.cleared = true; ob.smash = 0.3;
      puff(ob.x, 0.8, -ob.d, 10); toast('🛡️', 'Shield smashed through!'); A.power(); R.inv = 0.6; return;
    }
    R.crashes++; R.energy = Math.max(0, R.energy - 6); A.hit(); navigator.vibrate && navigator.vibrate([90, 40, 90]);
    R.speed = 0; R.shake = 0.55; R.air = false; R.y = 0; R.vy = 0; R.duckT = 0;
    R.crashT = ob.kind === 'jump' ? 1.15 : 1.45; R.fallDir = ob.kind === 'jump' ? 1 : -1; R.inv = R.crashT + 0.6;
    puff(R.x, 0.4, -R.dist - 0.5, 9);
    if (ob.type === 'barrier') { ob.knock = 0.01; ob.cleared = true }
    if (ob.speed && !ob.racer) { ob.stopped = true; if (ob.type === 'auto') A.honk() }
    if (ob.wander) ob.stopped = true;
    const who = { bus: 'the No. 11 bus', auto: 'an auto', cow: 'a cow', cart: 'a fruit cart', cyclist: 'the milkman\'s cycle', barrier: 'a hurdle', pipe: 'a pipe', banner: 'a banner' }[ob.type];
    if (story) {
      if (story.maxCrashes != null && R.crashes > story.maxCrashes) { setTimeout(() => state === 'run' && endRun('crash'), 1300); toast('💥', `Crash ${R.crashes}!`, 'That\'s three.', false, 1600); return }
      toast('💥', `Ouch! You ran into ${who}`, story.maxCrashes != null ? `Crash ${R.crashes} of ${story.maxCrashes + 1}` : 'Get up and go round it', false, 1700);
    } else if (dur === 0 && !duoRun) {
      R.hearts--; if (R.hearts <= 0) setTimeout(() => state === 'run' && endRun('crash'), 1300);
      toast('💥', `Ouch! You ran into ${who}`, R.hearts > 0 ? `${R.hearts} heart${R.hearts > 1 ? 's' : ''} left` : '', false, 1600);
    } else toast('💥', `Ouch! You ran into ${who}`, 'Get up and go round it', false, 1600);
  }
  function laneClear(l) {
    return !obs.live.some(o => !o.cleared && (o.wide || Math.abs(o.x - LANES[l]) < 1.0) && o.d + o.len > R.dist - 0.5 && o.d < R.dist + 4);
  }
  // get past something by itself, so the run can never stall
  function autoPass(ob) {
    ob.cleared = true; R.blockedT = 0; R.backT = 0;
    if (ob.kind === 'duck') { R.duckT = 0.95; R.carry = ob.len + 1.2; A.duck(); toast('🙇', 'Rolled under!', 'Duck down next time.', false, 1600) }
    else if (ob.kind === 'jump' || ob.top) { R.air = true; R.vy = 10; R.duckT = 0; R.carry = ob.len + 1.2; A.jump(); if (ob.type === 'barrier') ob.knock = 0.01; toast('💪', 'Up and over!', 'Hop next time.', false, 1600) }
    else { ob.smash = 0.3; puff(ob.x, 0.8, -ob.d, 8); A.bump(); toast('😅', 'Squeezed past!', 'Lean left or right to go round.', false, 1600) }
  }
  function sidestep() {
    const opts = [R.lane - 1, R.lane + 1].filter(l => l >= 0 && l <= 2).sort(() => Math.random() - 0.5);
    const l = opts.find(laneClear) ?? opts.find(l => !obs.live.some(o => !o.cleared && o.kind === 'block' && Math.abs(o.x - LANES[l]) < 1.0 && o.d + o.len > R.dist - 0.5 && o.d < R.dist + 1.5));
    if (l == null) return;
    R.prevLane = R.lane; R.lane = l; R.moving = true; R.blockedT = 0; A.lane(); camLane = null;
  }
  function collide() {
    for (const ob of obs.live) {
      if (ob.cleared) continue;
      const near = ob.d, far = ob.d + ob.len;
      if (far < R.dist - 0.3 || near > R.dist + 0.36) continue;
      if (!ob.wide && Math.abs(R.x - ob.x) > 1.05) continue;
      let pass = false;
      if (ob.kind === 'jump') pass = R.y > ob.top * 0.62;
      else if (ob.kind === 'block' && ob.top) pass = R.y > ob.top * 0.8;
      else if (ob.kind === 'duck') pass = R.duckT > 0 && R.y < 0.4;
      if (pass) continue;
      const depth = R.dist - (near - 0.36);
      // moving sideways into something beside you: bump back to the lane you came from.
      // Never for the thing in the lane you're leaving: stepping out from behind a blocker must always work.
      const leaving = !ob.wide && Math.abs(ob.x - LANES[R.prevLane]) < 0.7;
      if (leaving && R.moving) continue;
      if (ob.kind === 'block' && R.moving && !leaving && (depth > 0.45 || Math.abs(R.x - LANES[R.lane]) > 0.5) && Math.abs(R.x - ob.x) > 0.35) {
        R.lane = R.prevLane; R.speed *= 0.6; R.shake = 0.2; A.bump(); R.blockedT = 0; continue;
      }
      if (ob.kind !== 'block' && depth > 0.6) continue; // already past its front edge (landed on it): let it go
      if (!ob.hit && R.inv <= 0 && (R.speed > 0.8 || ob.speed || R.air)) crash(ob);
      // hold position in front of it: you have to switch lanes (or jump / duck) to get past
      if (!ob.cleared) { R.dist = Math.min(R.dist, near - 0.36); R.speed = 0; R.isBlocked = true; R.blocker = ob }
    }
  }

  // ---------- sheet (steps, badges, outfits, settings)
  function outfitButtons() {
    const tb = F.totalBadges();
    return OUTFITS.map(o => `<button class="outfit${o.id === outfit().id ? ' on' : ''}" data-o="${o.id}" ${o.unlock && tb < o.unlock ? 'disabled' : ''}><i style="background:${o.shirt};border-color:${o.band}"></i>${o.name}${o.unlock && tb < o.unlock ? `<br><small>${o.unlock} badges</small>` : ''}</button>`).join('');
  }
  function openSheet() {
    $('lifeFacts').innerHTML = `<span><b>${fmt(F.lifetime())}</b> steps all time</span><span><b>${F.totalBadges()}</b> badges</span><span>Best score <b>${fmt(F.meta.best || 0)}</b></span>`;
    const wk = F.week(); const GOAL = GOAL_(); const mx = Math.max(GOAL, ...wk.map(d => d.steps));
    $('week').innerHTML = wk.map(d => `<div><span>${d.steps >= 1000 ? (d.steps / 1000).toFixed(1) + 'k' : d.steps}</span><i class="${d.steps >= GOAL ? 'goal' : ''}" style="height:${Math.max(2, d.steps / mx * 100)}px"></i>${d.day}</div>`).join('');
    $('badgeGrid').innerHTML = BADGES.map(b => { const n = F.meta.badges[b.id] || 0; return `<div class="badge${n ? ' got' : ''}">${n > 1 ? `<sup>×${n}</sup>` : ''}<span class="e">${b.icon}</span>${b.name}<br><small style="color:var(--mute)">${fmt(b.at)} steps</small></div>` }).join('');
    const tb = F.totalBadges();
    $('outfits').innerHTML = outfitButtons();
    $('outfits').querySelectorAll('.outfit').forEach(b => b.onclick = () => { F.meta.outfit = b.dataset.o; F.save(); runner.setOutfit(outfit()); openSheet() });
    $('sMusic').checked = A.musicOn; $('sSfx').checked = A.sfxOn; $('sGest').checked = motion.st.gestures; $('sFlip').checked = motion.st.flip;
    goalPick($('sheetGoal'));
    $('sheet').classList.remove('hide');
  }
  $('sMusic').onchange = e => A.setMusic(e.target.checked);
  $('sSfx').onchange = e => A.setSfx(e.target.checked);
  $('sGest').onchange = e => motion.setGestures(e.target.checked);
  $('sFlip').onchange = e => motion.setFlip(e.target.checked);
  $('sheetX').onclick = () => $('sheet').classList.add('hide');
  $('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').classList.add('hide') });

  // ---------- story logic each frame
  function storyTick(dt) {
    const c = story, rd = runDist();
    // tips and chat as you go
    while (R.tipI < (c.tips || []).length && rd >= c.tips[R.tipI][0]) { const [, w, a, b] = c.tips[R.tipI++]; chatToast(w, mode === 'keys' && b ? b : a) }
    // pickups along the way
    if (c.items) {
      const want = Math.ceil(c.target / c.items.every) + 1;
      R.itemSpawned = R.itemSpawned || 0;
      while (R.itemSpawned < want && R.start + 40 + R.itemSpawned * c.items.every < R.dist + 120) {
        const d = R.start + 40 + R.itemSpawned * c.items.every + Math.random() * 20;
        const free = [0, 1, 2].filter(l => !obs.live.some(o => !o.wide && o.lane === l && Math.abs(o.d - d) < 6) && !obs.live.some(o => o.wide && Math.abs(o.d - d) < 4));
        obs.addItem(c.items.kind, free.length ? free[Math.floor(Math.random() * free.length)] : 1, d); R.itemSpawned++;
      }
      for (const it of obs.items) if (it.alive && !it.snack && Math.abs(it.d - R.dist) < 0.9 && Math.abs(LANES[it.lane] - R.x) < 1.0 && R.y < 2) {
        it.alive = false; R.items++; A.power();
        if (R.items === c.items.need) chatToast(c.items.kind === 'tiffin' ? 'maa' : 'priya', `That's ${c.items.need}! Now get to the ${c.gate.toLowerCase()}.`);
      }
    }
    // the bus race
    if (c.race && R.bus) {
      const b = R.bus, rc = c.race;
      if (R.busStopT > 0) { R.busStopT -= dt; b.speed = 0; if (R.busStopT <= 0) A.honk() }
      else {
        let v = rc.speed;
        // the bus brakes rather than run you over if you cut in front of it
        if (Math.abs(R.x - b.x) < 1.1 && R.dist > b.d + 11 - 0.2 && R.dist - (b.d + 11) < 3) v = Math.min(v, R.speed * 0.9);
        b.speed = -v * clamp((performance.now() - (R.busT0 || (R.busT0 = performance.now()))) / 2500, 0.2, 1);
        if (b.d + 11 >= R.nextStop) { R.busStopT = rc.stopFor; R.nextStop += rc.stopEvery; if (Math.abs(b.d - R.dist) < 120) chatToast('pinto', 'Bus stop! Ting-ting 🔔') }
      }
      if (b.d + 11 >= R.start + c.target) return 'The bus got there first. Pinto waves from the door 👋';
    }
    if (rd >= c.target) {
      if (c.items && R.items < c.items.need) return `You reached the ${c.gate.toLowerCase()} with ${R.items} of ${c.items.need} ${c.items.label}.`;
      if (c.steps && mode !== 'keys' && R.steps < c.steps) return `You finished, but with ${fmt(R.steps)} of ${fmt(c.steps)} steps. Jog for real!`;
      return 'win';
    }
    if (c.time && R.time >= c.time) return c.fail;
    return null;
  }

  // ---------- frame loop
  const clock = new THREE.Clock();
  let t = 0, lastD = -1, nudgeT = 0, fpsAcc = 0, fpsN = 0, prT = 0;
  const camLook = new THREE.Vector3(); let camOff = 0;
  const h = { coins: $('hCoins'), score: $('hScore'), time: $('hTime'), hearts: $('hearts'), steps: $('hSteps'), spm: $('hSpm'), pace: $('hPace'), fill: $('todayFill'), todayN: $('hTodayN'), starsN: $('hStarsN'), nudge: $('nudge'), powers: $('powers'), district: $('district'), dot: $('senseDot'), stxt: $('senseTxt'), goal: $('goalTxt'), gfill: $('goalFill'), gbus: $('goalBus'), energy: $('energy'), efill: $('eFill'), epct: $('ePct'), etxt: $('eTxt') };
  let hudT = 0;
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function hud() {
    h.coins.textContent = fmt(R.coins);
    const rd = runDist();
    h.score.textContent = (rd >= 1000 ? (rd / 1000).toFixed(2) + ' km' : Math.round(rd) + ' m');
    const limit = story ? story.time : duoRun ? 0 : dur * 60;
    h.time.textContent = limit ? mmss(Math.max(0, limit - R.time)) : mmss(R.time);
    h.hearts.textContent = '❤'.repeat(Math.max(0, R.hearts)) + '♡'.repeat(Math.max(0, 3 - R.hearts));
    h.steps.innerHTML = (mode === 'keys' ? '—' : fmt(R.steps)) + '<small>steps this run</small>';
    const c = cadence(); h.spm.textContent = Math.round(c); h.pace.textContent = mode === 'keys' ? 'Auto' : paceName(c);
    const s = mode === 'screen' && remoteToday != null ? remoteToday : F.today();
    h.fill.style.width = (clamp(s / GOAL_(), 0, 1) * 100) + '%'; h.todayN.textContent = fmt(s) + ' today'; h.starsN.textContent = F.stars(s);
    h.efill.style.width = R.energy + '%'; const rest = R.breakT > 0 || (R.restT > 0.4 && R.energy < 100);
    h.energy.className = 'pill' + (rest ? ' rest' : R.energy < 22 ? ' low' : R.energy < 45 ? ' mid' : '');
    h.epct.textContent = Math.round(R.energy) + '%';
    h.etxt.textContent = R.breakT > 0 ? 'Water break' : rest ? 'Catching breath' : R.energy >= 75 ? 'Fresh' : R.energy >= 45 ? 'Warming up' : R.energy >= 20 ? 'Tired' : 'Exhausted';
    h.powers.innerHTML = (R.rush > 0 ? `<div class="pill">⚡ Glucose rush ${Math.ceil(R.rush)}s</div>` : '') + Object.entries(R.pw).filter(([k, v]) => v > 0).map(([k, v]) => `<div class="pill">${POWERS[k].name} ${Math.ceil(v)}s</div>`).join('') + (R.shield ? '<div class="pill">🛡️ Shield</div>' : '');
    const live = sensorsLive(); h.dot.classList.toggle('on', !!live);
    h.stxt.textContent = mode === 'cam' ? (live ? 'camera sees you' : 'camera: no one in view') : mode === 'screen' ? (remote && remote.peers().length ? (live ? 'phone sensors on' : 'phone connected, no motion yet') : 'phone not connected') : (live ? 'motion sensors on' : 'no motion data: swipe to play');
    if (story) {
      const p = clamp(rd / story.target, 0, 1);
      let g = `${story.gate.charAt(0) + story.gate.slice(1).toLowerCase()} · ${Math.max(0, Math.round(story.target - rd))} m`;
      if (story.items) g = `${story.items.kind === 'tiffin' ? '🍱' : '🌼'} ${R.items}/${story.items.need} · ${g}`;
      if (story.maxCrashes != null) g = `💥 ${R.crashes}/${story.maxCrashes + 1} · ${g}`;
      if (story.steps && mode !== 'keys') g += ` · 👟 ${fmt(R.steps)}/${fmt(story.steps)}`;
      h.goal.textContent = g; h.gfill.style.width = (p * 100) + '%';
      if (story.race && R.bus) { h.gbus.style.display = 'block'; h.gbus.style.left = (clamp((R.bus.d + 11 - R.start) / story.target, 0, 1) * 100) + '%' } else h.gbus.style.display = 'none';
    }
  }
  $('calSkip').onclick = () => { if (state !== 'count') return; cam.stop(); cam.preview.classList.remove('show'); mode = 'keys'; $('sense').classList.add('hide'); $('calSkip').classList.add('hide'); countT = 1.2; toast('🎮', 'Normal mode', isTouch ? 'The runner runs by itself. Swipe to switch lanes, jump and roll.' : 'The runner runs by itself. Arrow keys to steer, up to jump, down to roll.', false, 3000) };
  // the painted street: hand the runner, obstacles and friend to the 2D view
  function drawPaint(dt, rc) {
    const run_ = state === 'run', sp = R.backT > 0 ? 2.2 : R.speed;
    stridePh += sp * dt / 2.4 * Math.PI * 2 * (R.backT > 0 ? -1 : 1);
    const o = outfit();
    const rest = run_ && R.restT > 0.5 && R.speed < 1.2 ? (R.breakT > 0 ? (R.energy < 35 && R.breakT < 2.5 ? 'knees' : 'drink') : 'breathe') : null;
    const pose = { ph: stridePh, sp, air: R.air, roll: R.duckT > 0 && !R.air ? 1 - R.duckT / 0.95 : 0, fall: R.crashT > 0.3 ? 1 : 0, rest, tired: run_ ? clamp((55 - R.energy) / 50, 0, 1) : 0 };
    const look = { shirt: o.shirt, shorts: o.shorts, shoe: o.shoe, band: o.band, skin: '#b47552', hair: '#120d0a', fem: female(), long: wearLong, bib: true };
    let gh = null;
    if (ghost && ghost.root.visible && ghost.f) {
      const f = ghost.f; ghost.ph = (ghost.ph || 0) + (f.speed || 0) * dt / 2.4 * Math.PI * 2;
      const go = OUTFITS.find(x => x.id === (duo.friend && duo.friend.outfit)) || OUTFITS[1];
      gh = { d: -ghost.gz, x: ghost.gx, y: f.y || 0, name: (duo.friend && duo.friend.name || 'Friend').slice(0, 14), pose: { ph: ghost.ph, sp: f.speed || 0, air: !!f.air, roll: f.duck ? 0.5 : 0, fall: f.fall ? 1 : 0 }, look: { shirt: go.shirt, shorts: go.shorts, shoe: go.shoe, band: go.band, skin: '#8d5a3b', fem: duo.friend && duo.friend.hero === 'f', bib: true } };
    }
    const finish = finishArch && story ? { d: -finishArch.position.z, text: story.gate } : null;
    paint.draw({ t, dt, R, obs, ghost: gh, finish, look, pose, state });
    if (run_ && paint.portrait && !sideHint && R.time > 2) { sideHint = true; toast('📱', 'Turn your phone sideways', 'The street is much bigger in landscape.', false, 2600) }
  }
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 1 / 20); t += dt;
    const c = cadence(); A.setTempo(c);
    if (state === 'count') {
      countT -= dt;
      // with the camera, hold the count at 3 until it can see your legs
      if (mode === 'cam' && !(cam.st.full && cam.st.body) && countT < 3.2) { countT = 3.2; camWait += dt }
      $('calSkip').classList.toggle('hide', !(mode === 'cam' && camWait > 4));
      const n = Math.ceil(countT - 0.2);
      $('count').textContent = n > 0 ? n : 'GO!';
      $('calLive').textContent = mode === 'keys' ? '' : mode === 'cam' ? (cam.live() ? (cam.st.full ? (cam.st.legs ? 'I can see you. Start jogging on the spot!' : cam.st.body ? 'Waist up works. Jog on the spot! Knees in view track best.' : (camWait > 4 && isMac && cam.st.view === 'head' ? 'Only your face in view? Turn off Center Stage: click the green camera icon in the Mac menu bar, then Center Stage.' : camWait > 8 && !isTouch ? 'Still no hips? Tilt the screen back or raise the laptop, or use your phone as the camera: Big screen, then join from the phone.' : 'Step back a little until your hips are in the tall box.')) : 'Face the camera so it can see your shoulders.') : 'Looking for you… stand in front of the camera.') : sensorsLive() ? 'Sensors ready. Start jogging on the spot!' : (mode === 'screen' ? 'Waiting for motion from the phone…' : 'No motion data yet. You can still swipe to play.');
      if (countT <= 0) beginRun();
    }
    const running = state === 'run';
    if (running) {
      R.time += dt;
      if (!story && dur && !duoRun && R.time >= dur * 60) endRun('time');
      // with the camera the runner only moves when you do; no auto-jog
      const auto = mode === 'keys' || (mode !== 'cam' && !sensorsLive() && R.time > 3);
      let target = auto ? 8 + Math.min(5, runDist() / 450) : spmToSpeed(c);
      // stamina: running drains it (sprinting more), stopping lets you catch your breath, snacks refill it.
      // Low stamina makes the runner tire and slow down.
      const sprint = 1 + Math.max(0, R.speed - 9) / 7;
      R.electro = Math.max(0, R.electro - dt);
      R.energy = Math.max(0, R.energy - R.speed * dt * ENERGY_PER_M * sprint * (story && story.easy ? 0.6 : 1) * (R.electro > 0 ? 0.45 : 1));
      // a keyboard (auto-running) runner stops for a water break when it's spent
      if (auto && R.energy < 6 && R.crashT <= 0) { R.autoBreak = true }
      if (R.autoBreak) { target = 0; if (R.energy >= 65) R.autoBreak = false }
      const resting = R.speed < 1.2 && R.crashT <= 0;
      R.restT = resting ? R.restT + dt : 0;
      if (resting && R.restT > 0.4) R.energy = Math.min(100, R.energy + (R.energy < 40 ? 9 : 6) * dt);
      else if (R.speed < 4.5 && R.crashT <= 0) R.energy = Math.min(100, R.energy + 1.5 * dt);
      // a water break: stand still while tired and the runner drinks
      R.breakT = resting && R.restT > 0.8 && R.energy < 85 ? R.breakT + dt : 0;
      if (R.breakT > 0 && !R.breakToast) { R.breakToast = true; toast('💧', 'Water break', R.autoBreak ? 'Out of breath. Back in a moment.' : 'Stamina refilling. Jog when you\'re ready.', false, 2200) }
      if (!resting) R.breakToast = false;
      target *= 0.5 + 0.5 * Math.min(1, R.energy / 35);
      if (R.rush > 0) { R.rush -= dt; target *= 1.18 }
      obs.setHunger(clamp((60 - R.energy) / 50, 0, 1));
      if (R.energy < 22 && !R.lowWarned) { R.lowWarned = true; toast('🥵', 'Getting tired', mode === 'keys' ? 'Grab water, a banana or electrolytes.' : 'Stop for a water break, or grab a snack on the road.', false, 2600) }
      if (R.energy > 45) R.lowWarned = false;
      if (R.crashT > 0) { R.crashT -= dt; target = 0; R.speed = 0 }
      // walking back for a run-up at something you have to hop over or duck under
      if (R.backT > 0 && R.crashT <= 0) { R.backT -= dt; target = 0; R.speed = 0; R.dist -= 4.2 * dt }
      // carried over / under something the runner got past by itself
      if (R.carry > 0) { const m = Math.min(R.carry, 3.2 * dt); R.carry -= m; R.dist += m }
      R.speed += clamp(target - R.speed, -(mode === 'cam' ? 7 : 4.5) * dt, (R.speed < 3 ? 10 : 6.5) * dt); // quick to start, and quick to stop when you stop
      R.dist += R.speed * dt;
      // nudges
      // time spent pressed against something (frame-rate independent)
      const blk = R.isBlocked ? R.blocker : null;
      R.blockedT = R.isBlocked ? R.blockedT + dt : Math.max(0, R.blockedT - dt * 2); R.isBlocked = false;
      // never stay stuck: in front of a hurdle, pipe or banner the runner walks back for a run-up;
      // after two misses (or if anything holds you for 3 s) the runner gets past by itself
      if (blk && R.crashT <= 0 && R.backT <= 0) {
        const mustHop = blk.kind !== 'block' || blk.wide;
        if (mustHop && R.blockedT > 0.7) {
          blk.tries = (blk.tries || 0) + 1; R.blockedT = 0;
          if (blk.tries >= 3) autoPass(blk);
          else { R.backT = 0.75; R.hint = blk.kind === 'duck' ? 'duck' : 'jump'; toast('↩️', 'Run-up!', blk.kind === 'duck' ? (mode === 'keys' ? 'Back up a bit, then press ↓ to roll under.' : 'Back up a bit, then duck down to roll under.') : (mode === 'keys' ? 'Back up a bit, then press ↑ to jump over.' : 'Back up a bit, then hop to jump over.'), false, 2000) }
        } else if (R.blockedT > 3) { R.blockedT = 0; autoPass(blk) }
      }
      if (!auto && R.speed < 0.5 && R.crashT <= 0) R.stoodT += dt; else R.stoodT = 0;
      let nud = '';
      if (R.backT > 0) nud = R.hint === 'duck' ? 'Now duck!<small>Duck down as you reach it to roll under.</small>' : 'Now hop!<small>Hop as you reach it to jump over.</small>';
      else if (R.blockedT > 0.4 && R.crashT <= 0) nud = mode === 'keys' ? 'Blocked!<small>Press ← or → to go round it.</small>' : mode === 'cam' ? 'Blocked!<small>Lean left or right to go round it.</small>' : 'Blocked!<small>Lean left or right (or swipe) to get round it.</small>';
      // never stay stuck: after a moment the runner side-steps into the nearest clear lane
      if (R.blockedT > 0.8 && R.crashT <= 0 && !R.moving) sidestep();
      else if (R.breakT > 0 && !(mode === 'cam' && !cam.live())) nud = '';
      else if (R.stoodT > 1.2 && mode === 'cam') nud = cam.live() ? (!cam.st.body ? (isMac && cam.st.view === 'head' ? 'Step back<small>Only your face is in view. On a Mac, turn off Center Stage: green camera icon in the menu bar.</small>' : 'Step back a little<small>I need to see you from the waist up. Only your legs make the runner run.</small>') : 'Jog on the spot!<small>' + (cam.st.legs ? 'Lift your knees.' : 'Bounce with each step.') + ' The faster you step, the faster the runner goes.</small>') : 'I can\'t see you<small>Face the camera so it sees your head and shoulders.</small>';
      else if (R.stoodT > 1.2) nud = sensorsLive() ? 'Jog on the spot!<small>Your legs are the bus. The faster you step, the faster you go.</small>' : (mode === 'screen' ? 'Waiting for your phone…<small>Hold it at your chest and jog on the spot.</small>' : 'Waiting for motion…<small>Allow motion access if asked. Swipes work too.</small>');
      if (nud && nudgeT <= 0) { h.nudge.innerHTML = nud; nudgeT = 0.5 }
      h.nudge.classList.toggle('show', !!nud); nudgeT -= dt;
    } else if (state === 'menu') {
      R.speed += (5.5 - R.speed) * Math.min(1, dt * 2); R.dist += R.speed * dt; R.lane = 1; R.crashT = 0;
    } else if (state === 'over') { R.speed = Math.max(0, R.speed - dt * 6); R.dist += R.speed * dt; h.nudge.classList.remove('show'); R.crashT = Math.max(0, R.crashT - dt) }
    // lane slide & jump physics
    R.x += (LANES[R.lane] - R.x) * Math.min(1, dt * 13);
    if (Math.abs(LANES[R.lane] - R.x) < 0.12) R.moving = false;
    if (R.queued && R.crashT <= 0.35 && state === 'run') { const k = R.queued; R.queued = null; act(k) }
    if (R.air) { R.vy -= (R.duckT > 0 ? 46 : R.vy > 0 ? 19 : 22) * dt; R.y += R.vy * dt; if (R.y <= 0) { R.y = 0; R.air = false; R.vy = 0 } }
    R.duckT = Math.max(0, R.duckT - dt);
    R.inv = Math.max(0, R.inv - dt);
    for (const k in R.pw) R.pw[k] = Math.max(0, R.pw[k] - (running ? dt : 0));

    if (running) {
      const f = clamp(runDist() / 2500, 0, 1) * (story && story.easy ? 0.3 : 1);
      obs.update(R.dist, dt, t, f);
      collide();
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
          toast(p.k === 'magnet' ? '🧲' : p.k === 'x2' ? '✖️2' : p.k === 'shield' ? '🛡️' : '👟', POWERS[p.k].name, p.k === 'shoe' ? 'Jumps go much higher.' : p.k === 'shield' ? 'Smashes through one thing.' : `${POWERS[p.k].dur} seconds`, false, 1800);
        }
      }
      for (const it of obs.items) {
        if (!it.alive || !it.snack) continue;
        if (Math.abs(it.d - R.dist) < 0.95 && Math.abs(LANES[it.lane] - R.x) < 1.05 && R.y < 2.2) {
          const sn = SNACKS[it.kind]; it.alive = false; A.power();
          R.energy = Math.min(100, R.energy + sn.e); if (sn.rush) R.rush = sn.rush; if (sn.slow) R.electro = sn.slow;
          toast(sn.icon, sn.name, sn.msg, false, 1500);
        }
      }
      if (story) { const r = storyTick(dt); if (r === 'win') { R.done = true; endRun('win') } else if (r) endRun(r) }
      const k = Math.floor(R.dist / L), dk = Math.floor(k / DIST_LEN);
      if (dk !== lastD) { lastD = dk; h.district.textContent = districtOf(k).name; h.district.classList.add('show'); setTimeout(() => h.district.classList.remove('show'), 2600) }
    } else if (state !== 'count' && state !== 'pause' && !R.done) obs.update(-1e9, 0, t, 0);
    else obs.update(R.dist, 0, t, 0);
    // a finished story run jogs on through the arch
    if (state === 'over' && R.done) { R.speed = Math.min(6, R.speed + dt * 4); R.dist += R.speed * dt }

    runner.shield.material.opacity = 0.14 + Math.sin(t * 6) * 0.05;
    const running_ = state === 'run';
    const rc = mode === 'screen' && remoteCam && performance.now() - remoteCam.t < 800 ? remoteCam : null;
    runner.pose({ tired: running_ ? clamp((55 - R.energy) / 50, 0, 1) : 0, rest: running_ && R.restT > 0.5 && R.speed < 1.2 ? (R.breakT > 0 ? (R.energy < 35 && R.breakT < 2.5 ? 'knees' : 'drink') : 'breathe') : null, arms: state === 'run' ? (mode === 'cam' ? cam.arms() : rc ? rc.arms : null) : null, tilt: state === 'run' ? Math.max(-0.5, Math.min(0.5, mode === 'cam' ? cam.tilt() : rc ? rc.tilt : 0)) : 0, roll: R.duckT > 0 && !R.air ? 1 - R.duckT / 0.95 : 0, speed: R.backT > 0 ? 2.2 : R.speed, y: R.y, air: R.air, duck: R.duckT > 0, dt, lean: (LANES[R.lane] - R.x) / 2.4, stumble: R.stumble, fall: R.crashT > 0.3 ? 1 : 0, fallDir: R.fallDir });
    runner.root.position.x = R.x; runner.root.position.z = -R.dist;
    duoTick(dt);
    // pedestrians
    if (!paint) for (const p of peds) {
      if (!p.init || p.d < R.dist - 10 || p.d > R.dist + 170) placePed(p, !p.init);
      p.d += p.v * dt; p.r.root.position.set(p.x, 0.18, -p.d);
      p.r.pose({ speed: Math.abs(p.v), y: 0.18, dt });
    }
    for (const p of dust) if (p.t > 0) { p.t -= dt; p.s.position.addScaledVector(p.v, dt); p.v.y -= dt * 1.5; const k = 1 - p.t / 0.7; p.s.scale.setScalar(0.4 + k * 1.4); p.s.material.opacity = Math.max(0, p.t / 0.7) * 0.8; if (p.t <= 0) p.s.visible = false }

    R.shake = Math.max(0, R.shake - dt);
    if (paint) drawPaint(dt, rc);
    else {
    // camera
    const pt = portrait();
    const sh = R.shake * 0.3;
    if (qs.has('look')) {
      camera.position.set(R.x + 1.7, 1.25, -R.dist - 2.2); camLook.set(R.x, 1.0, -R.dist);
    } else if (state === 'menu' || (state === 'over' && !R.done) || state === 'chat') {
      const a = t * 0.12;
      camera.position.set((pt ? 2.2 : 3.2) + Math.sin(a) * 0.6, pt ? 1.7 : 2.0, -R.dist + (pt ? 4.2 : 5.5));
      camLook.set(-0.3, pt ? 1.5 : 1.25, -R.dist - 4);
    } else {
      camOff += ((R.crashT > 0 ? 1 : 0) - camOff) * Math.min(1, dt * 4); const cx = R.x * 0.6, cy = (pt ? 2.75 : 2.85) + R.y * 0.35 + camOff * 0.9, cz = -R.dist + (pt ? 4.9 : 6.0) + camOff * 1.3;
      camera.position.x += (cx - camera.position.x) * Math.min(1, dt * 7); camera.position.y += (cy - camera.position.y) * Math.min(1, dt * 6); camera.position.z = cz;
      camera.position.x += (Math.random() - 0.5) * sh; camera.position.y += (Math.random() - 0.5) * sh;
      camLook.set(R.x * 0.7, (pt ? 1.25 : 1.15) + R.y * 0.3, -R.dist - (pt ? 8 : 10));
    }
    camera.lookAt(camLook);
    world.update(-R.dist, camera.position, dt);
    if (composer) composer.render(dt); else renderer.render(scene, camera);
    }

    hudT -= dt; if (hudT <= 0 && (running || state === 'count')) { hudT = 0.12; hud() }
    fpsAcc += dt; fpsN++; prT += dt;
    if (prT > 2) {
      const avg = fpsAcc / fpsN; fpsAcc = 0; fpsN = 0; prT = 0; let npr = pr;
      if (avg > 1 / 40 && composer && pr <= 1 && qs.get('fx') !== '1') { composer = null; bloom = null; stylize = null; if (TOON && !paperSheet) paperSheet = paperOverlay($('view')); console.info('[fx] glow off to keep the frame rate up') }
      if (avg > 1 / 45 && pr > 0.75) npr = Math.max(0.75, pr - 0.15); else if (avg < 1 / 58 && pr < Math.min(devicePixelRatio, maxPR)) npr = Math.min(devicePixelRatio, maxPR, pr + 0.1);
      if (paint) { if (avg > 1 / 45) paint.setDpr(paint.dpr - 0.25); else if (avg < 1 / 58) paint.setDpr(paint.dpr + 0.25) }
      else if (npr !== pr) { pr = npr; renderer.setPixelRatio(pr); resize() }
    }
  }
  obs.reset();
  world.prebuild(0);
  frame();
  // let the key art be seen for a moment, even on a fast load
  setTimeout(() => $('loading').classList.add('done'), Math.max(300, 1600 - performance.now()));
  if (location.hash === '#screen') openScreen(); else showMenu();
  if (isTouch && motionPossible()) $('sense').classList.remove('hide');
  window.__b11 = { paint, peds, applySky, WX, R, obs, world, act, F, motion, cam, startRun, endRun, scene, camera, renderer, setMode: m => mode = m, state: () => state, runner, openChat, openChapters, setStory: i => { story = CHAPTERS[i]; storyIdx = i }, SP };
}
