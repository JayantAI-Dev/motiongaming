// Rally Club: screens, modes, camera, big-screen room and the phone controller.
// Hashes: #join-CODE opens the phone controller for a room. ?q=0/1/2 sets graphics quality.
import * as THREE from 'three';
import { buildWorld } from './court.js?v=5';
import { createGame, DIFF } from './game.js?v=5';
import { createAudio } from './audio.js?v=5';
import { askMotion, createRacketSensor, buzz } from './motion.js?v=5';
import { makeWebcam, preloadCamera } from './webcam.js?v=5';
import { host as hostRoom, join as joinRoom, newCode } from './net.js?v=5';

const $ = id => document.getElementById(id);
const show = (el, v = true) => (typeof el === 'string' ? $(el) : el).classList.toggle('hide', !v);
const params = new URLSearchParams(location.search);
const touch = matchMedia('(pointer:coarse)').matches;
const Q = params.has('q') ? +params.get('q') : (touch ? 1 : 2);
const audio = createAudio();

// ---------- renderer & scene (only built when there is something to draw)
let renderer, scene, camera, world;
function initGfx() {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, Q >= 2 ? 2 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = Q > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 2000);
  world = buildWorld(scene, renderer, Q);
  resize(); addEventListener('resize', resize);
  renderer.setAnimationLoop(frame);
}
function resize() {
  if (!renderer) return;
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w / h < 1 ? 66 : 42; camera.updateProjectionMatrix();
}

// ---------- state
let game = null, demo = null, mode = 'home', setup = { where: 'big', mode: 's-cpu', diff: 1, games: 3, ctrl: touch ? 'keys' : 'cam' };
let cam = null;
let room = null, slots = [null, null], roomCode = '';
let last = performance.now(), camT = 0;
const camPos = new THREE.Vector3(0, 6, 22), camLook = new THREE.Vector3(0, 0.8, -2);

function frame() {
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
  const g = game || demo;
  // webcam players: the racket follows each person's arm
  if (game && cam && setup.ctrl === 'cam' && setup.where === 'here') for (const s of [0, 1]) if (cam.live(s)) { game.setRacket(s, cam.arms[s].q); game.setBody(s, cam.arms[s].body) }
  if (g) g.update(dt);
  world.crowd.update(dt);
  camT += dt;
  // camera: broadcast view from behind the near baseline; the home screen drifts around the court
  const portrait = camera.aspect < 1;
  const bx = g ? g.ball.x : 0;
  let p, l;
  if (!game) {
    const a = Math.sin(camT * 0.06) * 0.55 - 0.25;
    p = new THREE.Vector3(Math.sin(a) * 25, 7.5 + Math.sin(camT * 0.11) * 1.2, Math.cos(a) * 25);
    l = new THREE.Vector3(0, 0.4, 0);
  } else {
    const dbl = MODES[setup.mode].mode === 'doubles';
    p = portrait ? new THREE.Vector3(bx * 0.12, 12.5, 18.6) : (dbl ? new THREE.Vector3(bx * 0.2, 6.6, 23.6) : new THREE.Vector3(bx * 0.22, 5.6, 21.8));
    l = portrait ? new THREE.Vector3(bx * 0.08, 0, 3) : (dbl ? new THREE.Vector3(bx * 0.16, 0.5, -2.2) : new THREE.Vector3(bx * 0.18, 0.7, -2.6));
  }
  const k = 1 - Math.exp(-dt * (game ? 3 : 1.2));
  camPos.lerp(p, k); camLook.lerp(l, k);
  camera.position.copy(camPos); camera.lookAt(camLook);
  if (window.__rc && window.__rc.view) { const v = window.__rc.view; camera.position.set(v[0], v[1], v[2]); camera.lookAt(v[3], v[4], v[5]) }
  renderer.render(scene, camera);
}

// ---------- home demo: two computer players rallying
function startDemo() {
  if (demo) return;
  demo = createGame(scene, { demo: true, mode: 'singles', diff: 2, teams: [[{ kind: 'cpu', kit: 0 }], [{ kind: 'cpu', kit: 1 }]], q: Q });
}
function stopDemo() { if (demo) { demo.destroy(); demo = null } }

// ---------- setup sheet
const MODES = {
  's-cpu': { label: 'Singles vs computer', teams: s => [[H(0)], [cpu(1)]], names: ['You', 'CPU'], humans: 1, mode: 'singles' },
  'd-cpu': { label: 'Doubles, you + computer', teams: s => [[H(0), cpu(5)], [cpu(1), cpu(2)]], names: ['You & CPU', 'CPU'], humans: 1, mode: 'doubles' },
  'd-friend': { label: 'Doubles, you + a friend', teams: s => [[H(0), H(1)], [cpu(1), cpu(2)]], names: ['P1 & P2', 'CPU'], humans: 2, mode: 'doubles', big: true },
  's-friend': { label: 'Friend vs friend', teams: s => [[H(0)], [H(1)]], names: ['P1', 'P2'], humans: 2, mode: 'singles', big: true },
};
const H = slot => ({ kind: 'human', slot, kit: slot === 0 ? 0 : 4, phone: setup.where === 'big' || setup.ctrl === 'cam', name: 'P' + (slot + 1) });
const canUse = m => !m.big || setup.where === 'big' || setup.ctrl === 'cam';
const cpu = kit => ({ kind: 'cpu', kit });
function chips(el, items, get, set) {
  el.innerHTML = '';
  for (const [v, label] of items) {
    const b = document.createElement('button'); b.className = 'chip' + (get() === v ? ' on' : ''); b.textContent = label;
    b.onclick = () => { audio.click(); set(v); chips(el, items, get, set) }; el.appendChild(b);
  }
}
function openSetup(where) {
  setup.where = where;
  $('setupTitle').textContent = where === 'big' ? 'Big screen match' : 'Match on this device';
  const modeChips = () => { if (!canUse(MODES[setup.mode])) setup.mode = 's-cpu'; chips($('cMode'), Object.entries(MODES).filter(([, m]) => canUse(m)).map(([k, m]) => [k, m.label]), () => setup.mode, v => setup.mode = v) };
  show('ctrlBox', where === 'here');
  chips($('cCtrl'), [['cam', 'Camera (swing your arm)'], ['keys', touch ? 'Tap the screen' : 'Keyboard']], () => setup.ctrl, v => { setup.ctrl = v; modeChips(); if (v === 'cam') preloadCamera() });
  if (where === 'here' && setup.ctrl === 'cam') preloadCamera();
  modeChips();
  chips($('cDiff'), DIFF.map((d, i) => [i, d.name]), () => setup.diff, v => setup.diff = v);
  chips($('cLen'), [[2, 'Quick: 2 games'], [3, 'Short: 3 games'], [6, 'Full set: 6 games']], () => setup.games, v => setup.games = v);
  $('bSetupGo').textContent = where === 'big' ? 'Continue' : 'Play';
  show('setup');
}
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { audio.click(); b.closest('.sheet').classList.add('hide'); if (b.closest('#lobby')) closeRoom() });
$('bBig').onclick = () => { audio.init(); openSetup('big') };
$('bHere').onclick = () => { audio.init(); openSetup('here') };
$('bHow').onclick = () => show('howS');
$('bJoin').onclick = () => { show('joinS'); setTimeout(() => $('jCode').focus(), 50) };
$('bSetupGo').onclick = () => { audio.init(); show('setup', false); if (setup.where === 'big') openLobby(); else if (setup.ctrl === 'cam') openCam(); else startMatch() };

// ---------- webcam check before a camera match
async function openCam() {
  show('camS'); mode = 'cam';
  if (!cam) cam = makeWebcam({ onSwing: (slot, s) => { if (game && mode === 'play') game.swing(slot, s, 0.12) } });
  $('camBox').appendChild(cam.preview);
  const go = $('bCamGo'); go.disabled = !cam.st.on;
  const need = MODES[setup.mode].humans;
  const watch = setInterval(() => {
    if (mode !== 'cam') return clearInterval(watch);
    if (!cam.st.on) return;
    const n = [0, 1].filter(s => cam.live(s)).length;
    $('camStat').textContent = n >= need ? (need > 1 ? 'Both players found. Ready!' : 'Found you. Ready!') : (n ? 'Found one player. ' + (need > 1 ? 'The second player should step in.' : '') : 'Step back until your shoulders and arms are in the picture.');
    go.disabled = false; go.textContent = n >= need ? 'Play' : 'Play anyway';
  }, 300);
  try { await cam.start(t => $('camStat').textContent = t) }
  catch (e) { $('camStat').textContent = (e && e.name === 'NotAllowedError') ? 'The camera was blocked. Allow it in the address bar, or go back and pick Keyboard.' : 'The camera could not start (' + (e && (e.message || e.name)) + '). Go back and pick Keyboard.' }
}
$('bCamBack').onclick = () => { show('camS', false); mode = 'home'; if (cam) cam.stop(); openSetup('here') };
$('bCamGo').onclick = () => { show('camS', false); if (cam) cam.recenter(); startMatch() };

// ---------- big screen room
async function openLobby() {
  show('lobby'); updateSlots();
  if (room) return;
  roomCode = newCode(); $('lCode').textContent = roomCode;
  const url = location.origin + location.pathname + '#join-' + roomCode; $('lUrl').textContent = url.replace(/^https?:\/\//, '');
  $('lInfo').textContent = 'Opening the room…';
  try {
    room = await hostRoom(roomCode);
    $('lInfo').textContent = 'Room open. Waiting for phones.';
    room.onPeers(peers => {
      const ids = peers.map(p => p.id);
      slots = slots.map(id => ids.includes(id) ? id : null);
      for (const id of ids) if (!slots.includes(id)) { const i = slots.indexOf(null); if (i >= 0) slots[i] = id }
      slots.forEach((id, i) => id && room.emit('slot', { n: i }, id));
      updateSlots(); sendInfo();
    });
    room.on('sw', (d, id) => { const s = slots.indexOf(id); if (s >= 0 && game) game.swing(s, +d.s || 0, id.startsWith('r-') ? 0.16 : 0.07) });
    room.on('o', (d, id) => { const s = slots.indexOf(id); if (s >= 0 && game && d.q) { _q.fromArray(d.q); game.setRacket(s, _q) } });
    room.on('start', () => { if (mode === 'lobby' || (mode === 'over')) { show('lobby', false); show('endS', false); startMatch() } });
  } catch (e) { $('lInfo').textContent = 'Could not open a room (' + (e.code || 'network') + '). Check the connection and try again.' }
  mode = 'lobby';
}
const _q = new THREE.Quaternion();
function closeRoom() { if (room) { room.leave(); room = null } slots = [null, null]; mode = 'home' }
function updateSlots() {
  const need = MODES[setup.mode].humans;
  for (let i = 0; i < 2; i++) {
    const el = $('slot' + i), ok = !!slots[i];
    el.classList.toggle('ok', ok);
    el.querySelector('span').textContent = ok ? 'Phone connected' : (i < need ? 'Waiting…' : 'Optional');
  }
  const ready = slots.filter(Boolean).length >= need;
  $('bLobbyGo').textContent = ready ? 'Start match' : 'Start anyway';
}
$('bLobbyGo').onclick = () => { show('lobby', false); startMatch() };
function sendInfo(text) {
  if (!room) return;
  const sc = game ? game.score() : null;
  room.emit('info', { text: text || '', score: sc ? `${sc.names[0]} ${sc.games[0]} · ${sc.pts[0]}   –   ${sc.pts[1]} · ${sc.games[1]} ${sc.names[1]}` : '' });
}

// ---------- match
let callT = null, timingT = null;
function call(text, ms = 1400) { const el = $('call'); el.textContent = text; el.classList.add('on'); clearTimeout(callT); callT = setTimeout(() => el.classList.remove('on'), ms) }
function timing(text, col) { const el = $('timing'); el.textContent = text; el.style.color = col; el.classList.add('on'); clearTimeout(timingT); timingT = setTimeout(() => el.classList.remove('on'), 900) }
function board(sc) {
  for (let i = 0; i < 2; i++) { $('n' + i).textContent = sc.names[i]; $('g' + i).textContent = sc.games[i]; $('p' + i).textContent = sc.pts[i]; $('d' + i).classList.toggle('on', sc.server === i) }
}
function startMatch() {
  initGfx(); stopDemo();
  if (game) game.destroy();
  const M = MODES[setup.mode];
  mode = 'play';
  room && room.emit('info', { text: 'Match on. Swing when the ball reaches you.' });
  game = createGame(scene, {
    mode: M.mode, diff: setup.diff, games: setup.games, teams: M.teams(), names: M.names, audio, q: Q,
    on: (type, d) => {
      if (type === 'serve') {
        board(d.score);
        const you = d.pl.ctrl.kind === 'human';
        if (you) call(d.fault ? 'Second serve' : (M.humans > 1 ? d.pl.name + ' to serve' : 'Your serve'), 1500);
        sendInfo(you ? (room ? (slots[d.pl.ctrl.slot] ? 'Your serve: swing as the ball drops' : '') : '') : '');
        if (room && you) room.emit('info', { text: 'Your serve: swing as the ball drops' }, slots[d.pl.ctrl.slot]);
      } else if (type === 'hit') {
        if (d.human) {
          const ms = Math.round(25 + 50 * d.q);
          if (room) { const id = slots[d.pl.ctrl.slot]; id && room.emit('buzz', { ms }, id) }
          else if (touch) buzz(ms);
        }
      } else if (type === 'timing') {
        const t = d.far ? 'Too far: step to the ball' : d.early ? 'Too early' : d.q > 0.85 ? 'Perfect' : d.e < 0 ? 'Early' : 'Late';
        timing(t, d.q > 0.85 ? '#7ff0d8' : '#f3f1ea');
      } else if (type === 'call') { if (!d.soft || d.text !== 'Net') call(d.text, d.soft ? 900 : 1300) }
      else if (type === 'point') { world.crowd.cheer(/Winner|Ace/.test(d.call) ? 1 : 0.5); board(d.score); call(d.call ? d.call + ' · ' + scoreLine(d.score) : scoreLine(d.score), 1600); sendInfo() }
      else if (type === 'game') { board(d.score); if (!d.match) setTimeout(() => call('Game ' + d.score.names[d.winner] + ' · ' + d.score.games[0] + '–' + d.score.games[1], 1700), 1500) }
      else if (type === 'match') setTimeout(() => endMatch(d), 1800);
    },
  });
  board(game.score());
  show('home', false); show('hud');
  const camOn = setup.where === 'here' && setup.ctrl === 'cam' && cam && cam.st.on;
  show('camDock', camOn); if (camOn) { $('camDock').prepend(cam.preview); $('camDockT').textContent = MODES[setup.mode].humans > 1 ? 'Right of picture = P1' : 'Camera' }
  $('hint').textContent = camOn ? 'Step left or right to move · swing your arm to hit · C = centre · F = flip left/right' : room ? 'Swing your phone when the ball reaches you' : (touch ? 'Tap to swing · two-finger tap for a lob' : 'Space to swing · Shift + Space for a lob');
  $('joinchip').textContent = room ? 'Room ' + roomCode : ''; show('joinchip', !!room);
  setTimeout(() => $('hint').style.opacity = '0.55', 6000);
  lockWake();
}
function scoreLine(sc) {
  if (sc.pts[0] === '40' && sc.pts[1] === '40') return 'Deuce';
  if (sc.pts[0] === 'AD') return 'Advantage ' + sc.names[0];
  if (sc.pts[1] === 'AD') return 'Advantage ' + sc.names[1];
  return sc.pts[0] + '–' + sc.pts[1];
}
function endMatch(d) {
  mode = 'over';
  const M = MODES[setup.mode], sc = d.score;
  const you = M.names[0];
  $('eTitle').textContent = d.winner === 0 ? (you === 'You' ? 'You win!' : you + ' win!') : (sc.names[1] === 'CPU' ? 'The computer wins' : sc.names[1] + ' wins!');
  $('eSub').textContent = `${sc.names[0]} ${sc.games[0]} – ${sc.games[1]} ${sc.names[1]}`;
  show('endS');
  room && room.emit('info', { text: $('eTitle').textContent + ' Tap Start to play again.', score: $('eSub').textContent });
  try {
    const st = JSON.parse(localStorage.getItem('rc-stats') || '{}'); st.played = (st.played || 0) + 1; if (d.winner === 0) st.won = (st.won || 0) + 1;
    localStorage.setItem('rc-stats', JSON.stringify(st));
  } catch (e) { }
}
function quit() {
  if (game) { game.destroy(); game = null }
  show('hud', false); show('endS', false); show('home');
  mode = room ? 'lobby' : 'home';
  if (room) show('lobby');
  startDemo();
}
$('bQuit').onclick = () => { if (cam && !room) cam.stop(); quit() }; $('bEndHome').onclick = () => { if (cam) cam.stop(); closeRoom(); quit(); show('lobby', false) };
$('bAgain').onclick = () => { show('endS', false); startMatch() };
const setSoundIcon = () => $('bSound').style.opacity = audio.on ? '1' : '0.45';
$('bSound').onclick = () => { audio.set(!audio.on); setSoundIcon() }; setSoundIcon();

// local controls: keyboard, mouse, touch
addEventListener('keydown', e => {
  if (!game || mode !== 'play' || e.repeat) return;
  if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'Enter') { e.preventDefault(); audio.init(); game.swing(0, e.shiftKey ? 0.05 : 0.68) }
  if (e.code === 'KeyK' && MODES[setup.mode].humans > 1) game.swing(1, 0.68);
  if (e.code === 'KeyC' && cam) { cam.recenter(); call('Centred', 800) }
  if (e.code === 'KeyF' && cam) { const f = localStorage.getItem('rc-camflip') === '1'; localStorage.setItem('rc-camflip', f ? '0' : '1'); cam.recenter(); call(f ? 'Left/right normal' : 'Left/right flipped', 1100) }
});
$('c').addEventListener('pointerdown', e => {
  if (!game || mode !== 'play' || room) return;
  audio.init();
  game.swing(0, e.isPrimary === false ? 0.05 : 0.68);
});
$('c').addEventListener('touchstart', e => { if (e.touches.length === 2 && game && !room) game.swing(0, 0.05) }, { passive: true });

let wake = null;
async function lockWake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => wake = null) } } catch (e) { } }

// ---------- phone controller
async function controller(code) {
  show('home', false); show('pad'); $('padLink').textContent = 'Connecting…'; $('padMsg').textContent = 'Joining room ' + code;
  document.title = 'Rally Club · controller';
  let api;
  try { api = await joinRoom(code) }
  catch (e) { $('padLink').textContent = 'Not connected'; $('padMsg').textContent = 'Could not join ' + code + ' (' + (e.code || 'error') + '). Check the code on the big screen.'; addRetry(); return }
  $('padLink').textContent = api.via === 'relay' ? 'Connected (relay)' : 'Connected';
  api.onLost = () => { $('padLink').textContent = 'Connection lost'; addRetry() };
  api.on('slot', d => { $('padWho').textContent = 'Player ' + (d.n + 1) });
  api.on('buzz', d => { buzz(d.ms || 40); const z = $('swingzone'); z.classList.add('flash'); setTimeout(() => z.classList.remove('flash'), 140) });
  api.on('info', d => { if (d.text != null && d.text !== '') $('padMsg').textContent = d.text; if (d.score) $('padScore').textContent = d.score });
  api.presence({ hi: 1 });
  const sensor = createRacketSensor({
    onSwing: s => { api.emit('sw', { s: +s.toFixed(2) }); const z = $('swingzone'); z.style.transform = 'scale(.985)'; setTimeout(() => z.style.transform = '', 120) },
  });
  // stream the racket angle ~30 times a second (slower through the relay)
  let lastSend = 0;
  const top = new THREE.Vector3();
  (function loop() {
    requestAnimationFrame(loop);
    const now = performance.now();
    if (!sensor.calibrated || !sensor.have) return;
    const gap = api.via === 'relay' ? 70 : 33;
    if (now - lastSend < gap) return; lastSend = now;
    const q = sensor.q; api.emit('o', { q: [+q.x.toFixed(3), +q.y.toFixed(3), +q.z.toFixed(3), +q.w.toFixed(3)] });
    top.set(0, 1, 0).applyQuaternion(q);
    $('rv').setAttribute('transform', `rotate(${(Math.atan2(top.x, top.y) * 180 / Math.PI).toFixed(0)})`);
  })();
  const calib = () => {
    show('cal'); $('calErr').textContent = '';
    $('bCal').onclick = async () => {
      audio.init();
      await askMotion();
      lockWake();
      let tries = 0;
      const attempt = () => {
        if (sensor.calibrate()) { show('cal', false); buzz(30); $('padMsg').textContent = 'Ready. Swing when the ball reaches you.'; return }
        if (++tries < 8) return setTimeout(attempt, 150);
        $('calErr').textContent = 'No motion sensor found. You can still tap the big area to swing.';
        $('bCal').textContent = 'Continue with tapping'; $('bCal').onclick = () => show('cal', false);
      };
      attempt();
    };
  };
  calib();
  $('bRecal').onclick = calib;
  $('bPadStart').onclick = () => api.emit('start', {});
  $('swingzone').addEventListener('pointerdown', e => { e.preventDefault(); api.emit('sw', { s: 0.68 }) });
}
function addRetry() {
  const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Try again'; b.onclick = () => location.reload();
  $('padMsg').after(b);
}
$('bJoinGo').onclick = () => {
  const c = $('jCode').value.trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (c.length !== 4) { $('jErr').textContent = 'The code has four letters.'; return }
  location.hash = 'join-' + c; show('joinS', false); stopDemo(); controller(c);
};
$('jCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('bJoinGo').click() });

// ---------- boot
const m = location.hash.match(/^#join-([a-z]{4})$/i);
if (m) controller(m[1].toUpperCase());
else { initGfx(); startDemo() }
// test hooks
window.__rc = { get cam() { return cam }, get game() { return game }, get demo() { return demo }, startMatch: (o = {}) => { Object.assign(setup, o); startMatch() } };
