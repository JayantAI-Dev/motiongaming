// Gully Cricket: app flow. Home → road map → match intro (story, mission, how to play) → the match → result.
// Controls: Phone (swing the phone; big screen + phone pad, or this phone alone), Camera (empty hands), Buttons/keys.
// #join or #join-CODE turns this page into the phone pad (bat or ball) for a big screen.
import * as THREE from 'three';
import { loadKids, Kid, CAST } from './kids.js?v=1';
import { Match, TYPES, TYPE_KEYS } from './match.js?v=7';
import { TEAMS, PLACES, LEVELS, loadStars, saveStars, unlocked, missionDone, missionProgress } from './levels.js?v=1';
import { askMotion, createSensor, buzz, hitBuzz, motionNeedsTap } from './motion.js?v=2';
import { createAudio } from './audio.js?v=1';
import { host, join, newCode } from './net.js?v=1';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const Q = new URLSearchParams(location.search);
const touch = matchMedia('(pointer:coarse)').matches;
const mobile = touch && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
const audio = createAudio();
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v) } catch (e) { } };

// ---------------- phone pad (#join) ----------------
if (location.hash.startsWith('#join')) { import('./pad.js?v=4').then(m => m.startPad(location.hash.slice(6).toUpperCase())); }
else startGame();

function startGame() {
  const canvas = $('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  let W = 0, H = 0;
  function resize() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); if (M) M.resize(W, H) }
  addEventListener('resize', resize);

  let M = null, L = null, LI = -1, mode = 'menu', paused = false;
  const myBowl = () => !!(M && M.hw && M.state === 'aim');
  const myBat = () => !!(M && M.hb && M.state !== 'aim');
  let CTL = store('gc-ctl') || (mobile ? 'phone' : 'keys');
  let tilt = store('gc-tilt') !== '0';
  const faces = {};

  // ---------------- screens ----------------
  function show(id) { for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id); mode = id; $('toast').style.display = 'none'; $('call').style.opacity = 0;
    $('bPause').style.display = id === 'hud' ? 'block' : 'none';
    $('touch').style.display = id === 'hud' && touchButtons() ? 'block' : 'none'; document.body.classList.toggle('tb', id === 'hud' && !!touchButtons());
    $('bTilt').style.display = id === 'hud' && CTL === 'phone' && !remote() && mobile ? 'block' : 'none';
    padSend('mode', padMode());
  }
  const sheet = (id, on) => $(id).classList.toggle('on', on);
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('.sheet').classList.remove('on'));

  // ---------------- loading ----------------
  resize();
  loadKids(p => $('loadBar').style.width = Math.round(p * 100) + '%').then(() => {
    makeFaces();
    attract();
    show('home');
    if (Q.has('level')) openIntro(+Q.get('level'));
  }).catch(e => { $('loadTxt').textContent = 'Could not load the game: ' + e.message });

  // portraits of the cast for the story cards, rendered once from the 3D kids
  function makeFaces() {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(192, 192); r.toneMapping = THREE.NeutralToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8a6a4a, 1.6));
    const d = new THREE.DirectionalLight(0xfff2e0, 2.4); d.position.set(1.5, 2.5, 3); sc.add(d);
    const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
    for (const k of ['golu', 'meera', 'pappu', 'bunty', 'dadi']) {
      const kid = new Kid(CAST[k]); kid.play('idle', {}); kid.update(0.5); sc.add(kid.root);
      kid.model.updateMatrixWorld(true);
      const hp = new THREE.Vector3(); kid.b.head.getWorldPosition(hp);
      cam.position.set(0.35, hp.y + 0.22, 1.45); cam.lookAt(0, hp.y + 0.14, 0);
      r.render(sc, cam); faces[k] = r.domElement.toDataURL('image/png'); sc.remove(kid.root);
    }
    r.dispose();
  }
  const face = k => faces[k] ? `url(${faces[k]})` : 'none';

  // ---------------- home ----------------
  $('bPlay').onclick = () => { audio.init(); openMap() };
  $('bHow').onclick = () => sheet('sHow', true);
  // on a laptop/TV the home button opens the room for a phone; on a phone it joins one
  if (!mobile) $('bJoinSheet').innerHTML = '📺 Play here, phone as the bat';
  $('bJoinSheet').onclick = () => { if (!mobile) { audio.init(); setCtl('phone'); sheet('sScreen', true); return } sheet('sJoin', true); $('joinCode').focus() };
  $('joinGo').onclick = () => { const c = $('joinCode').value.trim().toUpperCase(); if (c.length === 4) { location.hash = '#join-' + c; location.reload() } };
  $('bSound').onclick = () => { audio.set(!audio.on); $('bSound').textContent = audio.on ? 'Sound on' : 'Sound off' };
  $('bSound').textContent = audio.on ? 'Sound on' : 'Sound off';

  // an all-computer match plays behind the menus
  function attract() {
    if (M) M.dispose();
    const places = ['gully', 'roof', 'maidan', 'beach'];
    const place = places[Math.floor(Math.random() * 4)];
    L = { place, title: 'Attract', opp: 'bldgb', kind: 'bat', balls: 999, target: 999, wkts: 99, pace: 0.7, m: { k: 'fours', n: 9, text: '' } };
    LI = -2; M = new Match(renderer, L, () => { }); M.auto = true; M.resize(W, H); M.start();
  }

  // ---------------- map ----------------
  function openMap() {
    if (LI !== -2) attract();
    const st = loadStars(); const tot = st.reduce((a, b) => a + (b || 0), 0); $('totStars').textContent = tot;
    // 12 nodes, three per place, on a winding road
    const P = []; const vert = innerWidth < 760 || innerHeight < 520 || innerHeight > innerWidth * 1.05;
    $('map').classList.toggle('vert', vert);
    if (vert) { for (let r = 0; r < 4; r++) for (let j = 0; j < 3; j++) P.push([(r * 3 + j) % 2 ? 72 : 28, r * 25 + 8 + j * 5.6]) }
    else { const ys = [[46, 64, 44], [64, 45, 63], [45, 63, 46], [64, 46, 58]]; for (let r = 0; r < 4; r++) for (let j = 0; j < 3; j++) P.push([r * 25 + 5.6 + j * 6.9, ys[r][j]]) }
    let d = `M${P[0][0]} ${P[0][1]}`;
    for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; d += ` C ${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6}, ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6}, ${p2[0]} ${p2[1]}` }
    $('mapSvg').setAttribute('viewBox', '0 0 100 100'); $('mapPath').setAttribute('d', d);
    const N = $('nodes'); N.innerHTML = '';
    let cur = LEVELS.findIndex((_, i) => unlocked(i) && !st[i]); if (cur < 0) cur = 11;
    LEVELS.forEach((lv, i) => {
      const el = document.createElement('div'); const lock = !unlocked(i), fin = !!lv.final;
      el.className = 'node' + (lock ? ' lock' : '') + (i === cur && !lock ? ' now' : '') + (fin ? ' final' : '');
      el.style.left = P[i][0] + '%'; el.style.top = P[i][1] + '%';
      const s = st[i] || 0;
      el.innerHTML = `<div class="c">${fin ? 'CUP' : i + 1}</div><div class="s">${lock ? '' : [0, 1, 2].map(j => `<i class="star ${j < s ? '' : 'off'}"></i>`).join('')}</div><span class="t">${lv.title}</span><div class="m">${lock ? '🔒 ' : ''}${lv.m.text}</div>`;
      el.style.cursor = lock ? 'default' : 'pointer';
      el.onclick = () => { if (!lock) { audio.click(); openIntro(i) } };
      N.appendChild(el);
    });
    show('map');
    if ($('map').classList.contains('vert')) { const c = N.querySelector('.now') || N.lastChild; requestAnimationFrame(() => c && c.scrollIntoView({ block: 'center' })) }
  }
  $('mapBack').onclick = () => show('home');
  addEventListener('resize', () => { if (mode === 'map') { clearTimeout(openMap.t); openMap.t = setTimeout(openMap, 150) } });

  // ---------------- intro ----------------
  function quickLevel() {
    const places = ['gully', 'roof', 'maidan', 'beach'], opps = ['bldgb', 'kites', 'station', 'sea', 'lions'];
    const place = places[Math.floor(Math.random() * 4)];
    const kind = Math.random() < 0.5 ? 'bat' : 'bowl';
    return { place, title: 'Quick match', opp: opps[Math.floor(Math.random() * opps.length)], kind, balls: 12, target: 18 + Math.floor(Math.random() * 8), wkts: 2, pace: 0.75,
      m: kind === 'bat' ? { k: 'fours', n: 2, text: 'Hit 2 fours' } : { k: 'dots', n: 4, text: 'Bowl 4 dot balls' },
      pre: ['meera', kind === 'bat' ? 'Quick game before dinner. You bat!' : 'Quick game before dinner. You bowl!'], post: ['meera', 'Good game!'] };
  }
  function openIntro(i, lv) {
    LI = i; L = lv || (i < 0 ? quickLevel() : LEVELS[i]);
    const who = L.pre[0];
    $('inFace').style.backgroundImage = face(who);
    $('inLbl').textContent = (L.kind === 'vs' ? (tour ? 'TOURNAMENT · ' + L.title.toUpperCase() : L.vs.online ? 'ONLINE MATCH' : 'VS MATCH') : i < 0 ? 'QUICK MATCH' : L.final ? 'THE FINAL' : 'MATCH ' + (i + 1)) + ' · ' + PLACES[L.place].name.toUpperCase();
    $('inTitle').textContent = L.title; $('inSub').textContent = PLACES[L.place].sub + ' · vs ' + TEAMS[L.opp].name;
    $('inName').textContent = who[0].toUpperCase() + who.slice(1); $('inSay').textContent = L.pre[1];
    const job = L.kind === 'vs' ? `${L.balls / 6} over${L.balls > 6 ? 's' : ''} each, 2 wickets` : L.kind === 'bat' ? `Score ${L.target} off ${L.balls} balls` : L.kind === 'bowl' ? `Stop them scoring ${L.target} in ${L.balls} balls` : `Bowl ${L.balls} balls, then chase`;
    if (L.kind === 'vs') $('inFacts').innerHTML = `<div><b>${L.vs.online ? '🌐 Vs ' + esc(L.vs.oppName) : L.vs.friend ? '👫 Vs a friend' : '🤖 Vs computer'}</b>${job}</div><div><b>${L.vs.first === 'bat' ? '🏏' : '🎾'} ${L.vs.friend ? (L.vs.first === 'bat' ? P1 + ' bats first' : P2 + ' bats first') : 'You ' + L.vs.first + ' first'}</b>after the toss</div>`;
    else $('inFacts').innerHTML = `<div><b>${L.kind === 'bat' ? '🏏 You bat' : L.kind === 'bowl' ? '🎾 You bowl' : '🎾 + 🏏 Both'}</b>${job}</div><div><b>⭐ Mission</b>${L.m.text}</div><div><b>${L.kind === 'bat' ? L.wkts + ' wickets' : L.wkts + ' wickets'}</b>${L.kind === 'bowl' ? 'take them all to win early' : 'lose them all and it ends'}</div>`;
    if (M) M.dispose();
    M = new Match(renderer, L, onEv); M.resize(W, H); M.arrange(); M.setCam(true);
    setCtl(CTL); show('intro');
  }
  document.querySelectorAll('#ctl button').forEach(b => b.onclick = () => { audio.click(); setCtl(b.dataset.c) });
  function setCtl(c) {
    CTL = c; store('gc-ctl', c);
    document.querySelectorAll('#ctl button').forEach(b => b.classList.toggle('on', b.dataset.c === c));
    const R = $('room');
    if (c === 'phone' && !mobile) { R.style.display = 'block'; openRoom() }
    else if (c === 'phone') { R.style.display = 'block'; R.innerHTML = 'You will swing <b>this phone</b>. Hold it like the bat handle, firmly. Want a big screen? Open this page on a laptop or TV and pick Phone there.' }
    else if (c === 'cam') { R.style.display = 'block'; R.innerHTML = 'Stand back so the camera sees you from the waist up. <b>Batting:</b> hold both hands together like gripping a bat and swing them across as the ball arrives. Small moves are ignored. <b>Bowling:</b> raise a hand to place the ring, swing your arm over to bowl. Nothing leaves this device.'; import('./webcam.js?v=2').then(m => m.preloadCamera()) }
    else { R.style.display = 'none' }
  }
  $('inBack').onclick = () => L && L.kind === 'vs' ? openVs(!!tour) : openMap();
  $('inGo').onclick = () => { audio.init(); startMatch() };

  // ---------------- big screen room for the phone ----------------
  let room = null, roomCode = '', phones = 0, padTilt = true, owdPad = 0.05;
  const remote = () => CTL === 'phone' && !mobile;
  function roomHTML(st) {
    const url = location.origin + location.pathname;
    $('room').innerHTML = $('roomHome').innerHTML = `<div>On your phone open <b>${url.replace(/^https?:\/\//, '')}</b>, tap <b>“Use this phone as the bat”</b> and type</div><b class="code">${roomCode || '····'}</b> <span class="st">${st}</span>`;
  }
  async function openRoom() {
    if (room) { roomHTML(phones ? '✅ Phone connected' : 'Waiting for your phone…'); return }
    roomCode = newCode(); roomHTML('Opening the room…');
    try {
      room = await host(roomCode);
      roomHTML('Waiting for your phone…');
      room.onPeers(p => { const n = p.length; if (n > phones) { audio.click(); toast('📱 Phone connected') } phones = n; if (mode === 'intro' || mode === 'home') roomHTML(n ? '✅ Phone connected' : 'Waiting for your phone…'); updCode(); padSend('mode', padMode()) });
      room.on('sw', d => onPadSwing(d));
      room.on('bowl', d => { if (myBowl()) { if (d.x != null) M.setAim(d.x, d.z); bowlNow(d.power ?? 0.7) } else if (mode !== 'hud') nav() });
      room.on('aim', d => { if (myBowl()) M.setAim(d.x, d.z) });
      room.on('meter', d => { if (myBowl()) { setMeter(d.p); M.previewPower(d.p) } });
      room.on('ok', () => nav());
      room.on('tilt', d => { padTilt = !!d.on; hudCtl() });
      room.on('png', d => room.emit('pong', d));
      room.on('owd', d => { owdPad = clamp(d.v || 0.05, 0, 0.3) });
    } catch (e) { roomHTML('Could not open a room (' + (e.code || e.message || e) + '). Try Camera or Buttons.') }
  }
  function padSend(t, d) { if (room) room.emit(t, d) }
  function padMode() {
    if (mode !== 'hud' || !M) return { v: 'wait', msg: mode === 'result' ? 'Match over! Tap OK for the next one.' : mode === 'intro' ? 'Tap OK to start the match.' : 'Look at the big screen.' };
    return { v: myBowl() || (!M.hb) ? 'bowl' : 'bat', title: L.title, aim: M.aim };
  }
  function updCode() { $('hCode').style.display = remote() ? 'block' : 'none'; $('hCode').textContent = `Room ${roomCode} · ${phones ? '📱 connected' : 'no phone yet'}` }
  // a press of OK on the phone: the main button of whatever is on screen
  function nav() {
    if (mode === 'home') { sheet('sScreen', false); openMap() } else if (mode === 'map') { const st = loadStars(); let c = LEVELS.findIndex((_, i) => unlocked(i) && !st[i]); openIntro(c < 0 ? 11 : c) }
    else if (mode === 'intro') startMatch(); else if (mode === 'result') ($('rNext').style.display !== 'none' ? $('rNext') : $('rRetry')).click();
  }

  // ---------------- the match ----------------
  let sensor = null, cam = null, batAim = 0;
  async function startMatch() {
    if (!(M && M.L === L && M.state === 'idle')) { if (M) M.dispose(); M = new Match(renderer, L, onEv); M.resize(W, H) }
    if (Q.has('auto')) M.auto = true;
    if (isOnline() && ol) { M.online = { send: (t, d) => ol && ol.net.emit(t, d) } }
    M.lag = remote() ? 0.25 : CTL === 'cam' ? 0.12 : 0.04;
    M.win = CTL === 'cam' ? 0.26 : CTL === 'phone' ? 0.2 : 0.24;
    show('hud'); hudStatic(); hudCtl(); hudScore(); updCode();
    if (M.online && ol) { const q = ol.q; ol.q = []; q.forEach(([t, d]) => olMsg(t, d)) }
    if (CTL === 'phone' && mobile) {
      await askMotion();
      if (!sensor) sensor = createSensor({ onSwing: (p, tp) => onLocalSwing(p, tp), onLean: x => { batAim = x } });
      sensor.calibrate();
      setTimeout(motionCheck, 2500);
    }
    if (CTL === 'cam') startCam();
    M.start();
  }
  // solo phone: if no motion data arrives, offer the tap the iPhone needs (or explain where it is blocked)
  function motionCheck() {
    if (!M || mode !== 'hud' || CTL !== 'phone' || !mobile || !tilt || (sensor && sensor.moving)) return;
    let b = $('motionFix');
    if (!b) { b = document.createElement('button'); b.id = 'motionFix'; b.className = 'btn'; b.style.cssText = 'position:fixed;left:50%;top:40%;transform:translate(-50%,-50%);z-index:60;font-size:18px;padding:14px 22px;box-shadow:0 6px 24px rgba(0,0,0,.5)'; document.body.appendChild(b) }
    b.textContent = '📳 Tap to turn on phone swing'; b.style.display = '';
    b.onclick = () => askMotion().then(ok => { b.textContent = ok ? 'Swing is on ✓' : 'Motion is blocked: Settings › Safari › Motion & Orientation'; setTimeout(() => { if (sensor && sensor.moving) b.style.display = 'none'; else motionCheck() }, 2000) });
  }
  function startCam() {
    import('./webcam.js?v=2').then(async m => {
      if (!cam) cam = m.makeWebcam({ onSwing: o => onCamSwing(o) });
      if (!cam.preview.parentNode) $('hud').appendChild(cam.preview);
      try { await cam.start(s => toast('📷 ' + s, 1200)); toast('📷 Camera on. Swing when the ball arrives!') }
      catch (e) { toast('Camera did not start (' + (e.message || e) + '). Using buttons.', 4000); setCtl('keys'); hudCtl(); $('touch').style.display = touchButtons() ? 'block' : 'none' }
    });
  }
  function touchButtons() { return M && touch && (CTL === 'keys' || (CTL === 'phone' && mobile && !tilt)) }
  // timing: how far from perfect (s) a swing made at performance-time tp was
  function dtAt(tp) { const pr = M.delivery && M.delivery.pr; if (!pr || !pr.at || M.state !== 'flight') return null; return M.flightT - pr.at.t - (performance.now() - tp) / 1000 }
  function swingNow(o) {
    if (!M || paused || mode !== 'hud') return;
    if (myBat()) { const r = M.swing(o); if (r && !r.early && r.dt != null) showTiming(r.dt) }
  }
  function onLocalSwing(power, tp) {
    if (!M || mode !== 'hud') return;
    if (myBowl()) bowlNow(power);
    else if (M.hb) swingNow({ power, aim: batAim, loft: power, dt: dtAt(tp) });
  }
  function onCamSwing(o) {
    if (!M || mode !== 'hud') return;
    if (myBowl()) { if (o.over) bowlNow(o.power) }
    else if (M.hb) {
      // only a real shot counts: both hands together on the bat, while the ball is coming, close to its arrival
      if (!o.hands) return;
      const d = dtAt(o.at); if (d == null || d < -0.55 || d > 0.35) return;
      swingNow({ power: o.power, aim: o.aim, loft: o.loft, dt: d - 0.06 });
    }
  }
  function onPadSwing(d) {
    if (!M || mode !== 'hud' || !myBat()) return;
    if (d.id != null && d.id !== ballId) return;
    // the phone measured its own timing against the ball's arrival; trust it
    swingNow({ power: d.power ?? 0.6, aim: d.aim ?? 0, loft: d.loft ?? d.power ?? 0.6, dt: d.dt ?? dtAt(performance.now() - owdPad * 1000) });
  }
  // camera bowling: a raised hand moves the ring
  function camPoint() {
    if (!cam || CTL !== 'cam' || !myBowl()) return;
    const p = cam.point; if (!p) return;
    M.setAim(-p.x * 1.0, -9.2 + p.y * 8.4);
  }

  // ---------------- match events ----------------
  let ballId = 0;
  function onEv(t, d) {
    if (t === 'innings') {
      hudStatic(); hudCtl(); hudScore(); padSend('mode', padMode());
      const need = d.target ? ` Need ${d.target} to win` : '';
      if (M.friend) toast((d.bat ? `${P1} bats, ${P2} bowls.` : `${P2} bats, ${P1} bowls.`) + need, 3000);
      else toast(d.bat ? (d.target ? `Your turn to bat!${need}` : 'You bat!') : (d.target ? `You bowl. They need ${d.target}.` : 'You bowl! Drag the ring, then bowl'), 2600);
    }
    else if (t === 'aim') { hudStatic(); hudCtl(); hudScore(); padSend('mode', padMode()) }
    else if (t === 'aimInfo') { if (!holding()) $('hHint').textContent = `${d.len} · ${d.line} · ${touchButtons() ? 'hold the button' : CTL === 'keys' ? 'hold Space' : CTL === 'cam' ? 'swing your arm over' : 'swing your arm'}: faster = quicker ball` }
    else if (t === 'release') {
      ballId++;
      const pr = M.delivery.pr, hittable = !!(pr.at && !M.delivery.wide && pr.at.p.x > -0.95 && pr.at.p.x < 1.25);
      if (!d.bat || M.friend) { const T = TYPES[d.type]; setMeter(M.pendingPower ?? 0.6); $('hHint').textContent = `${T.name} · ${d.kmh} km/h`; callOut(`${d.kmh} km/h`, T.name, false, true) }
      if (M.friend) { hudStatic(); hudCtl(); padSend('mode', padMode()) }
      if (d.bat) { padSend('ball', { id: ballId, eta: d.eta, hit: hittable, win: M.win }); $('hHint').textContent = `${TYPES[d.type].name} · ${d.kmh} km/h` ; $('hMk').style.opacity = 0; $('hBall').style.opacity = 0 }
      audio.whistle();
    }
    else if (t === 'pitch') audio.bounce();
    else if (t === 'hit') {
      audio[d.edge ? 'edge' : 'hit'](d.pct / 100);
      if (d.bat) {
        // the buzz: the moment the ball meets the bat
        if (CTL === 'phone' && mobile) hitBuzz(d.pct / 100, d.power > 0.8);
        padSend('buzz', { id: ballId, q: d.pct / 100, big: d.power > 0.8 });
        callOut(d.edge ? 'EDGE' : d.pct >= 90 ? 'PERFECT' : d.pct >= 60 ? 'GOOD' : 'OK', `${d.pct}% timing`, false, true);
      }
    }
    else if (t === 'bounce') audio.bounce();
    else if (t === 'stumps') audio.crate();
    else if (t === 'window') audio.glass();
    else if (t === 'wall') audio.wall();
    else if (t === 'tank') { audio.tank(); toast('💦 Water tank!') }
    else if (t === 'drop') toast('Dropped!');
    else if (t === 'ball') {
      const big = d.six || d.four;
      callOut(d.text, d.sub, !!d.out, !big && !d.out);
      if (d.out) audio[d.bat ? 'out' : 'cheer'](true); else if (big) audio[d.bat ? 'cheer' : 'out'](d.six);
      if (d.out && !d.bat) audio.cheer(true);
      padSend('res', { id: ballId, text: d.text });
      if (M.online && ol && M.plan) {
        if (ol.role === 'host') ol.net.emit('sync', { k: M.plan.k, inn: M.inn, inRuns: M.inRuns, inWkts: M.inWkts, inBalls: M.inBalls, over: M.over });
        else if (ol.sync && ol.sync.k === M.plan.k) M.applySync(ol.sync);
      }
      hudScore();
      if (LI >= 0 && missionDone(L, M.st) && !M.misToast) { M.misToast = true; toast('⭐ Mission done: ' + L.m.text, 2600) }
    }
    else if (t === 'switch') {
      const firstName = M.innings[0] === 'bat' ? (M.friend ? P1 : 'You') : (M.friend ? P2 : themName());
      overCard(`INNINGS BREAK`, `${d.first}/${d.wkts}`, null, `${firstName} made ${d.first}. Target: ${d.target}`, () => M.beginInnings(), 4);
    }
    else if (t === 'overDone') {
      const need = d.target ? (d.bat || M.friend ? `Need ${d.target - d.runs} off ${d.left} balls` : `They need ${d.target - d.runs} off ${d.left}`) : `${d.left} balls left in the innings`;
      overCard(`OVER ${d.over} OF ${d.overs} DONE`, `${d.runs}/${d.wkts}`, d.thisOver, need, () => M.resumeOver(), 3);
    }
    else if (t === 'end') setTimeout(() => L.kind === 'vs' ? endVs(d) : endMatch(d.win), 1400);
  }

  // ---------------- over / innings break card ----------------
  let ocTimer = null, ocGo = null;
  function overCard(lbl, score, balls, need, go, secs) {
    $('ocLbl').textContent = lbl; $('ocScore').textContent = score; $('ocNeed').textContent = need;
    $('ocBalls').innerHTML = (balls || []).map(x => `<i class="${x === '4' ? 'b4' : x === '6' ? 'b6' : x === 'W' ? 'w' : ''}">${x === '0' ? '•' : x}</i>`).join('');
    $('overCard').style.display = 'block'; $('call').style.opacity = 0; audio.whistle(); padSend('mode', { v: 'wait', msg: lbl + ' · ' + need });
    let n = secs; ocGo = go; clearInterval(ocTimer);
    const tick = () => { $('ocTap').textContent = `Next in ${n}… tap to start now`; if (n-- <= 0) closeOver() };
    tick(); ocTimer = setInterval(tick, 1000);
  }
  function closeOver() { clearInterval(ocTimer); $('overCard').style.display = 'none'; const g = ocGo; ocGo = null; if (g && M && mode === 'hud') { g(); padSend('mode', padMode()) } }
  $('overCard').onclick = closeOver;

  // ---------------- vs match + tournament ----------------
  const P1 = 'Player 1', P2 = 'Player 2';
  const VS_OPPS = ['bldgb', 'kites', 'station', 'sea', 'lions'];
  const ROUNDS = ['Quarter-final', 'Semi-final', 'Final'];
  let vsCfg = { who: 'cpu', overs: 2, opp: 'station', place: 'maidan' }, tour = null;
  try { Object.assign(vsCfg, JSON.parse(store('gc-vs') || '{}')) } catch (e) { }
  const chipSet = (id, v) => $(id).querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(v)));
  $('vsOpp').innerHTML = VS_OPPS.map(k => `<button class="chip" data-v="${k}">${TEAMS[k].name}</button>`).join('');
  $('vsPlace').innerHTML = Object.keys(PLACES).map(k => `<button class="chip" data-v="${k}">${PLACES[k].name}</button>`).join('');
  for (const [id, key] of [['vsWho', 'who'], ['vsOvers', 'overs'], ['vsOpp', 'opp'], ['vsPlace', 'place']])
    $(id).querySelectorAll('button').forEach(b => b.onclick = () => { audio.click(); vsCfg[key] = key === 'overs' ? +b.dataset.v : b.dataset.v; if (tour && key === 'overs') tour.overs = vsCfg.overs; store('gc-vs', JSON.stringify(vsCfg)); vsUI() });
  function vsUI() {
    chipSet('vsWho', vsCfg.who); chipSet('vsOvers', tour ? tour.overs : vsCfg.overs); chipSet('vsOpp', vsCfg.opp); chipSet('vsPlace', vsCfg.place);
    $('vsWhoTip').textContent = vsCfg.who === 'friend' ? 'Take turns on this screen: one of you bowls, the other bats, then swap.' : '';
    $('vsOppL').textContent = vsCfg.who === 'friend' ? "PLAYER 2'S TEAM" : 'OPPONENT';
    for (const id of ['vsWhoG', 'vsOppG', 'vsPlaceG']) $(id).style.display = tour ? 'none' : '';
    const on = !tour && vsCfg.who === 'online', guest = on && ol && ol.role === 'guest';
    $('vsOnG').style.display = on ? '' : 'none';
    if (on) {
      $('vsWhoTip').textContent = 'Each of you plays on your own phone or laptop, anywhere. One creates the match, the other joins with the code.';
      $('vsOppG').style.display = 'none';
      $('olBtns').style.display = ol ? 'none' : 'flex'; $('olName').style.display = ol ? 'none' : '';
      $('vsOvers').parentNode.style.display = $('vsPlaceG').style.display = guest ? 'none' : '';
      $('vsWhoG').style.display = ol && ol.peer ? 'none' : '';
    } else { $('vsOvers').parentNode.style.display = ''; }
    $('vsNext').style.display = guest ? 'none' : ''; $('vsNext').disabled = on && !(ol && ol.peer);
    if (guest && ol.peer) olStatus(`✅ Playing <b>${esc(ol.oppName)}</b>. They pick the overs and ground:<br><b>${vsCfg.overs} over${vsCfg.overs > 1 ? 's' : ''} at ${PLACES[vsCfg.place].name}</b>. Waiting for them to toss…`);
    if (ol && ol.role === 'host') { if (ol.peer) { olStatus(`✅ <b>${esc(ol.oppName)}</b> joined! Pick overs and ground, then Toss.`); olSendCfg() } }
    const B = $('vsBracket'); B.style.display = tour ? 'flex' : 'none';
    if (tour) B.innerHTML = ROUNDS.map((r, i) => `<div class="${i === tour.round ? 'now' : i < tour.round ? 'won' : ''}"><b>${r}</b>${i < tour.round ? '✓ ' : ''}vs ${TEAMS[tour.opps[i]].name}<br><span class="small">${PLACES[tour.places[i]].name}</span></div>`).join('');
  }
  function openVs(isTour) {
    audio.init();
    if (isTour) { try { tour = JSON.parse(store('gc-tour') || 'null') } catch (e) { tour = null } if (!tour || tour.done) { const o = VS_OPPS.slice().sort(() => Math.random() - 0.5); tour = { overs: vsCfg.overs, round: 0, opps: [o[0], o[1], 'lions'].map((x, i) => i < 2 && x === 'lions' ? o[3] : x), places: ['gully', 'maidan', 'beach'] }; store('gc-tour', JSON.stringify(tour)) } }
    else tour = null;
    $('vsTitle').textContent = tour ? '🏆 Tournament' : 'Vs match';
    $('vsSetup').style.display = ''; $('vsToss').style.display = 'none';
    vsUI(); if (LI !== -2) attract(); show('vs');
  }
  $('bVs').onclick = () => openVs(false);

  // ---------------- online vs: each player on their own device ----------------
  let ol = null; // { net, role: 'host' | 'guest', code, peer, oppName, q: [], sync }
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const myName = () => ($('olName').value.trim() || 'Player').slice(0, 12);
  const isOnline = () => !!(L && L.vs && L.vs.online);
  const themName = () => isOnline() ? L.vs.oppName : TEAMS[L.opp].name;
  $('olName').value = store('gc-name') || '';
  $('olName').oninput = () => store('gc-name', $('olName').value.trim());
  function olStatus(t) { $('olSt').innerHTML = t }
  function olSendCfg() { if (ol && ol.role === 'host' && ol.peer) ol.net.emit('cfg', { overs: vsCfg.overs, place: vsCfg.place, opp: vsCfg.opp }) }
  function olLeave() { if (!ol) return; try { ol.net.emit('bye', {}) } catch (e) { } try { ol.net.leave() } catch (e) { } ol = null }
  function olLost() {
    if (!ol || !ol.peer) return; const n = ol.oppName; ol.peer = false;
    toast(`📴 ${n} left the match`, 3500);
    if (mode === 'vs') { olLeave(); vsUI(); olStatus(`${esc(n)} left. Create or join a new match.`) }
    else if (mode === 'hud' && isOnline()) setTimeout(() => { if (mode === 'hud' && isOnline()) { olLeave(); attract(); show('home') } }, 3500);
    else olLeave();
  }
  // the match engine is ready for the other player's balls and swings once the match screen is up
  const olReady = () => M && M.online && mode === 'hud';
  function olMsg(t, d) {
    if (!olReady()) { ol.q.push([t, d]); return }
    if (t === 'ob') M.remoteBowl(d); else if (t === 'os') M.remoteSwing(d);
    else if (t === 'sync') { ol.sync = d; if (M.plan && M.plan.k === d.k && M.state === 'result') { M.applySync(d); hudScore() } }
  }
  function olWire(net) {
    net.on('hello', d => {
      ol.oppName = String(d.name || 'Friend').slice(0, 12); const first = !ol.peer; ol.peer = true;
      if (ol.role === 'host' && first) net.emit('hello', { name: myName() });
      audio.click(); toast(`🌐 ${ol.oppName} is here`, 2200); if (mode === 'vs') vsUI();
    });
    net.on('cfg', d => { if (ol.role !== 'guest') return; vsCfg.overs = d.overs; vsCfg.place = d.place; vsCfg.opp = d.opp; if (mode === 'vs') vsUI() });
    net.on('toss', d => { if (ol.role === 'guest') { if (mode !== 'vs') openVs(false); olToss(d.side, d.winner === 'guest') } });
    net.on('pick', d => { if (ol.role === 'host') olGo(d.first === 'bat' ? 'bowl' : 'bat') });
    net.on('go', d => { if (ol.role === 'guest') { vsCfg.overs = d.overs; vsCfg.place = d.place; vsCfg.opp = d.opp; olStart(d.first) } });
    for (const t of ['ob', 'os', 'sync']) net.on(t, d => olMsg(t, d));
    net.on('bye', () => olLost());
  }
  $('olHost').onclick = async () => {
    audio.init(); olLeave(); store('gc-name', myName());
    const code = newCode(); ol = { role: 'host', code, peer: false, q: [] }; vsUI();
    olStatus('Opening the match…');
    try {
      ol.net = await host(code); olWire(ol.net);
      ol.net.onPeers(p => { if (!p.length && ol && ol.peer) olLost() });
      olStatus(`Ask your friend to open Gully Cricket, tap <b>Vs match → Friend, own phone → Join with a code</b> and type<b class="code">${code}</b>Waiting for them…`);
    } catch (e) { ol = null; vsUI(); olStatus('Could not open a match (' + esc(e.code || e.message || e) + '). Check the internet and try again.') }
  };
  $('olJoinB').onclick = () => { $('olJoinRow').style.display = 'flex'; $('olCode').focus() };
  $('olJoin').onclick = async () => {
    const code = $('olCode').value.trim().toUpperCase(); if (code.length !== 4) { olStatus('The code has 4 letters.'); return }
    audio.init(); olLeave(); store('gc-name', myName());
    ol = { role: 'guest', code, peer: false, q: [] }; olStatus('Joining…'); $('olJoinRow').style.display = 'none'; vsUI();
    try {
      ol.net = await join(code); olWire(ol.net); ol.net.onLost = () => olLost();
      ol.net.emit('hello', { name: myName() });
    } catch (e) { ol = null; vsUI(); $('olJoinRow').style.display = 'flex'; olStatus('Could not join (' + esc(e.code || e.message || e) + '). Check the code and try again.') }
  };
  // online toss: the match creator flips, whoever wins picks
  function olToss(side, iWon) {
    $('vsSetup').style.display = 'none'; $('vsToss').style.display = ''; $('tossCall').style.display = 'none'; $('tossGo').style.display = 'none'; $('tossPick').style.display = 'none';
    const c = $('coin'); c.classList.remove('flip'); void c.offsetWidth; c.classList.add('flip'); c.textContent = ''; $('tossTxt').textContent = 'Tossing…';
    setTimeout(() => {
      c.textContent = side; const hs = side === 'H' ? 'Heads' : 'Tails';
      if (iWon) { $('tossTxt').textContent = `${hs}! You win the toss. Bat or bowl?`; $('tossPick').style.display = 'flex'; tossPickBy = 'online' }
      else $('tossTxt').textContent = `${hs}. ${ol.oppName} wins the toss and is choosing…`;
      audio.click();
    }, 900);
  }
  function olGo(hostFirst) {
    ol.net.emit('go', { first: hostFirst === 'bat' ? 'bowl' : 'bat', overs: vsCfg.overs, place: vsCfg.place, opp: vsCfg.opp });
    olStart(hostFirst);
  }
  function olStart(first) {
    ol.q = []; ol.sync = null;
    const overs = vsCfg.overs, n = ol.oppName;
    const lv = { place: vsCfg.place, title: `You vs ${n}`, opp: vsCfg.opp, kind: 'vs', balls: overs * 6, target: 0, wkts: 2, pace: 0.8,
      vs: { friend: false, online: true, first, oppName: n, role: ol.role }, m: { k: 'none', n: 0, text: `${overs} over${overs > 1 ? 's' : ''} · 2 wickets` },
      pre: ['meera', `${n} is on their own phone. ${first === 'bat' ? 'You bat first.' : 'You bowl first.'} Press Play when you're ready.`], post: ['meera', 'Good game!'] };
    openIntro(-3, lv);
  }
  $('bTour').onclick = () => openVs(true);
  $('vsBack').onclick = () => { olLeave(); show('home') };
  // the toss
  let tossFirst = 'bat';
  $('vsNext').onclick = () => {
    if (!tour && vsCfg.who === 'online') {
      if (!ol || !ol.peer || ol.role !== 'host') return;
      const side = Math.random() < 0.5 ? 'H' : 'T', winner = Math.random() < 0.5 ? 'host' : 'guest';
      ol.net.emit('toss', { side, winner }); olToss(side, winner === 'host'); return;
    }
    audio.click(); $('vsSetup').style.display = 'none'; $('vsToss').style.display = '';
    $('coin').textContent = '?'; $('tossTxt').textContent = vsCfg.who === 'friend' && !tour ? `${P1}, call it!` : 'Call it!';
    $('tossCall').style.display = 'flex'; $('tossPick').style.display = 'none'; $('tossGo').style.display = 'none';
  };
  $('tossCall').querySelectorAll('button').forEach(b => b.onclick = () => {
    const side = Math.random() < 0.5 ? 'H' : 'T', won = side === b.dataset.c, c = $('coin');
    c.classList.remove('flip'); void c.offsetWidth; c.classList.add('flip'); c.textContent = ''; $('tossCall').style.display = 'none';
    setTimeout(() => {
      c.textContent = side === 'H' ? 'H' : 'T';
      const friend = vsCfg.who === 'friend' && !tour, opp = TEAMS[tour ? tour.opps[tour.round] : vsCfg.opp].name;
      if (won) { $('tossTxt').textContent = `${side === 'H' ? 'Heads' : 'Tails'}! ${friend ? P1 + ' wins' : 'You win'} the toss. Bat or bowl?`; $('tossPick').style.display = 'flex'; tossPickBy = 'P1' }
      else if (friend) { $('tossTxt').textContent = `${side === 'H' ? 'Heads' : 'Tails'}. ${P2} wins the toss. ${P2}, bat or bowl?`; $('tossPick').style.display = 'flex'; tossPickBy = 'P2' }
      else { tossFirst = Math.random() < 0.5 ? 'bat' : 'bowl'; $('tossTxt').textContent = `${side === 'H' ? 'Heads' : 'Tails'}. ${opp} win the toss and ${tossFirst === 'bat' ? 'bowl' : 'bat'} first. You ${tossFirst} first.`; $('tossGo').style.display = 'flex' }
      audio.click();
    }, 900);
  });
  let tossPickBy = 'P1';
  $('tossPick').querySelectorAll('button').forEach(b => b.onclick = () => { const pick = b.dataset.p;
    if (tossPickBy === 'online') { $('tossPick').style.display = 'none'; if (ol.role === 'host') olGo(pick); else ol.net.emit('pick', { first: pick }); return } tossFirst = tossPickBy === 'P1' ? pick : (pick === 'bat' ? 'bowl' : 'bat'); vsGo() });
  $('tossOk').onclick = () => vsGo();
  function vsGo() {
    const friend = vsCfg.who === 'friend' && !tour;
    const opp = tour ? tour.opps[tour.round] : vsCfg.opp, place = tour ? tour.places[tour.round] : vsCfg.place, overs = tour ? tour.overs : vsCfg.overs;
    const rname = tour ? ROUNDS[tour.round] : '';
    const lv = { place, title: tour ? rname : friend ? `${P1} vs ${P2}` : 'Vs match', opp, kind: 'vs', balls: overs * 6, target: 0, wkts: 2,
      pace: tour ? [0.7, 0.8, 0.95][tour.round] : 0.8, vs: { friend, first: tossFirst }, m: { k: 'none', n: 0, text: `${overs} over${overs > 1 ? 's' : ''} · 2 wickets` },
      pre: ['meera', tour ? (tour.round === 2 ? `The final! ${TEAMS[opp].name} stand between us and the trophy.` : `${rname} against ${TEAMS[opp].name}. Win and we go through.`) : friend ? `${P1} is Shanti Nagar, ${P2} is ${TEAMS[opp].name}. ${tossFirst === 'bat' ? P1 : P2} bats first.` : `${overs} over${overs > 1 ? 's' : ''} each, 2 wickets. You ${tossFirst} first.`], post: ['meera', 'Good game!'] };
    openIntro(-3, lv);
  }
  function endVs(d) {
    if (mode !== 'hud') return;
    const st = M.st, friend = M.friend, us = friend ? P1 : 'You', them = friend ? P2 : themName();
    const chaseUs = M.innings[1] === 'bat';
    let title, sub;
    if (d.tie) { title = "It's a tie!"; sub = `Both made ${st.runs}` }
    else {
      const winner = d.win ? us : them, chased = d.win === chaseUs;
      const by = chased ? `${L.wkts - (d.win ? st.wkts : st.oppWkts)} wicket${L.wkts - (d.win ? st.wkts : st.oppWkts) === 1 ? '' : 's'}` : `${Math.abs(st.runs - st.oppRuns)} run${Math.abs(st.runs - st.oppRuns) === 1 ? '' : 's'}`;
      title = friend ? `${winner} wins!` : d.win ? 'You won!' : `${them} won`; sub = `${winner} won by ${by}`;
    }
    audio.win(d.win || friend);
    $('rTitle').textContent = title; $('rSub').textContent = sub;
    $('rStars').innerHTML = ''; $('rWhy').innerHTML = '';
    $('rStats').innerHTML = `<div><b>${st.runs}/${st.wkts}</b>${friend ? P1 : isOnline() ? 'You' : 'Shanti Nagar'}</div><div><b>${st.oppRuns}/${st.oppWkts}</b>${friend ? P2 : isOnline() ? esc(themName()) : TEAMS[L.opp].short}</div><div><b>${st.fours + st.sixes}</b>boundaries</div>`;
    let who = 'meera', line = d.win ? 'What a match!' : 'Next one is ours.';
    $('rNext').style.display = 'none'; $('rRetry').textContent = 'Rematch'; $('rMap').textContent = 'Home';
    if (tour) {
      if (d.win) {
        tour.round++;
        if (tour.round >= 3) { tour.done = true; title = '🏆 Champions!'; $('rTitle').textContent = title; line = 'Shanti Nagar win the tournament! Golu, lift the trophy!'; who = 'dadi' }
        else { line = `Into the ${ROUNDS[tour.round]}! Next up: ${TEAMS[tour.opps[tour.round]].name}.`; $('rNext').style.display = ''; $('rNext').textContent = ROUNDS[tour.round] + ' →' }
      } else { line = `Out in the ${ROUNDS[tour.round]}. Play it again?`; $('rRetry').textContent = 'Try again' }
      store('gc-tour', JSON.stringify(tour));
    }
    $('rFace').style.backgroundImage = face(who); $('rName').textContent = who[0].toUpperCase() + who.slice(1); $('rSay').textContent = line;
    show('result');
  }

  // ---------------- HUD ----------------
  function hudStatic() {
    const bat = myBat() || (!M.hw && M.hb); const them = TEAMS[L.opp];
    $('hTop').textContent = (L.kind === 'vs' ? L.title : LI < 0 ? 'Quick match' : L.final ? 'Final · Sea-face Cup' : `Match ${LI + 1} · ${L.title}`);
    $('hTopSub').textContent = `${PLACES[L.place].name} · ${isOnline() ? (M.batting ? 'you bat' : themName() + ' bats') : M.friend ? (M.batting ? P1 : P2) + ' bats' : bat ? 'you bat' : 'you bowl'}`;
    $('hMis').textContent = L.kind === 'vs' ? (M.friend ? (M.batting ? `${P1} bats · ${P2} bowls` : `${P2} bats · ${P1} bowls`) : L.m.text) : L.m.text;
    document.querySelector('#hud .mission .lbl').textContent = L.kind === 'vs' ? (tour ? 'TOURNAMENT · ' + L.title.toUpperCase() : 'VS MATCH') : 'MISSION';
    const usBat = M.friend ? M.batting : bat;
    $('hTeam').textContent = isOnline() ? (usBat ? 'YOU' : themName().toUpperCase()) : M.friend ? `${usBat ? P1 : P2} · ${(usBat ? TEAMS.shanti : them).short}`.toUpperCase() : (usBat ? TEAMS.shanti.name : them.name).toUpperCase();
    $('hTeam').style.color = usBat ? 'var(--mint)' : '#ff9db0';
    $('hBar').style.display = $('hLab').style.display = bat ? '' : 'none';
    { const z = M.win / METER * 50; $('hBar').style.background = `linear-gradient(90deg,rgba(255,210,63,.55) 0 ${50 - z}%,var(--mint) ${50 - z}% ${50 + z}%,rgba(255,93,122,.55) ${50 + z}%)` }
    $('hMeter').style.display = bat ? 'none' : 'block'; $('hMlab').style.display = bat ? 'none' : 'flex'; setMeter(0);
    $('hHint').textContent = bat ? (touchButtons() ? 'Swipe as the ball hits the green' : 'Swing as the ball hits the green') : '';
    $('hBands').innerHTML = bat ? '' : [['YORKER', -1.65, '#16b3a1'], ['FULL', -3.5, '#7ff0e0'], ['GOOD', -5.9, '#ffd23f'], ['SHORT', -8.6, '#ff5d7a']].map(([t, z, c]) => `<div data-z="${z}" style="color:${c}">‹ ${t}</div>`).join('');
    touchSet(); shotUI();
  }
  function setMeter(p) { $('hMeterI').style.width = Math.round(clamp(p, 0, 1) * 100) + '%' }
  // the bowling meter: hold (touch button or Space) and let go; the longer the hold, the faster the ball
  let holdStart = 0;
  const holding = () => holdStart > 0;
  const holdPower = () => clamp((performance.now() - holdStart) / 900, 0.12, 1);
  function holdBegin() { if (myBowl() && !holdStart) holdStart = performance.now() }
  function holdEnd() { if (!holdStart) return; const p = holdPower(); holdStart = 0; if (myBowl()) bowlNow(p) }
  function bowlNow(p) { setMeter(p); M.bowl(p) }
  function hudCtl() {
    if (!M) return;
    const bat = myBat() || (!M.hw && M.hb); let h = '';
    if (CTL === 'phone') {
      if (remote()) h = bat ? `<b>📱 Your phone = bat ${padTilt ? '· Tilt aim ON' : '· Tilt OFF'}</b>${padTilt ? 'Swing the phone when the ball arrives. Lean it left or right as you swing to aim.' : 'Pick Leg / Straight / Off on the phone, then swing or tap.'}` : `<b>📱 Your phone = ball</b>Drag the ring on your phone, pick a ball, then swing your arm over (or hold and let go).`;
      else h = bat ? `<b>📱 This phone = bat</b>${tilt ? 'Hold it like the handle and swing. Lean to aim.' : 'Swipe toward where you want to hit.'}` : `<b>📱 Bowling</b>Drag to move the ring, pick a ball, swing the phone over (or use the button).`;
    } else if (CTL === 'cam') h = bat ? '<b>🙌 Camera</b>Swing both hands across like a bat. Finish high for a big hit.' : '<b>🙌 Camera</b>Raise a hand and move it to place the ring. Swing your arm over to bowl.';
    else h = touch ? (bat ? '<b>🎮 Touch</b>Pick Ground shot or Lofted. Swipe toward where you want to hit as the ball arrives.' : '<b>🎮 Touch</b>Drag to move the ring, pick a ball, hold the button and let go.') : (bat ? '<b>⌨️ Keys</b>← → shot direction · ↑ lofted / ↓ ground · A D move the batter · Space = swing · Shift+Space = big hit' : '<b>⌨️ Keys</b>Arrows or drag = ring · hold Space, let go = bowl (longer = faster)');
    $('hCtl').innerHTML = h;
    $('bTilt').textContent = 'Tilt aim: ' + (tilt ? 'ON' : 'OFF');
  }
  function hudScore() {
    const bat = M.batting, st = M.st;
    const runs = M.inRuns || 0, w = M.inWkts || 0, b = M.inBalls || 0, tot = L.balls;
    const fr = M.friend, me = fr || bat;
    const tn = isOnline() ? esc(themName()) : TEAMS[L.opp].short;
    $('hRuns').innerHTML = `${runs}/${w}<small>${fr ? (bat ? P1 : P2) + ' batting' : bat ? 'v ' + tn : tn + ' batting'}</small>`;
    const tgt = M.target;
    $('hMeta').textContent = `Ball ${Math.min(b + 1, tot)} of ${tot}` + (tgt ? (me ? ` · Target ${tgt}` : ` · You defend ${tgt - 1}`) : (L.kind === 'vs' ? ' · setting a target' : ' · keep it low'));
    const ov = M.over.slice(-6);
    $('hBalls').innerHTML = ov.map(x => `<i class="${x === '4' ? 'b4' : x === '6' ? 'b6' : x === 'W' ? 'w' : ''}">${x === '0' ? '•' : x}</i>`).join('') + '<i class="next"></i>'.repeat(Math.max(0, Math.min(6 - ov.length, tot - b)));
    const left = tot - b, need = tgt ? tgt - runs : 0;
    $('hNeed').textContent = !tgt ? `${L.wkts - w} wicket${L.wkts - w === 1 ? '' : 's'} left` : me ? (need > 0 ? `Need ${need} off ${left} ball${left === 1 ? '' : 's'}` : 'Target reached!') : (need > 0 ? `They need ${need} off ${left}` : 'They got there');
    $('hNeed').style.color = bat ? 'var(--sun)' : 'var(--mint)';
    $('hProg').parentNode.style.visibility = L.kind === 'vs' ? 'hidden' : '';
    if (LI >= -1) $('hProg').style.width = Math.round(missionProgress(L, st) * 100) + '%';
  }
  const METER = 0.5; // the bar shows half a second either side of perfect
  function showTiming(dt) {
    const x = clamp(50 + dt / METER * 50, 2, 98);
    $('hMk').style.left = x + '%'; $('hMk').style.opacity = 1;
  }
  let callT = 0;
  function callOut(h, p, out, small) {
    const c = $('call'); $('callH').textContent = h; $('callP').textContent = p || '';
    c.className = (out ? 'out' : '') + (small ? ' small' : ''); c.style.opacity = 1; callT = small ? 0.9 : 1.8;
  }
  let toastT = 0;
  function toast(s, ms = 1800) { const t = $('toast'); t.textContent = s; t.style.display = 'block'; toastT = ms / 1000 }

  // name tags and length labels follow the 3D scene
  const _v = new THREE.Vector3();
  function hudFollow() {
    if (!M || mode !== 'hud') return;
    // timing meter: a ball runs along the bar as the real ball comes in; swing when it is in the green
    const hb = $('hBall'), pr = M.delivery && M.delivery.pr;
    if (M.hb && M.state === 'flight' && pr && pr.at) { const x = 50 + (M.flightT - pr.at.t) / METER * 50; hb.style.opacity = x < 0 ? 0.35 : 1; hb.style.left = clamp(x, 0, 100) + '%' }
    else hb.style.opacity = 0;
    const proj = (p) => { _v.copy(p).project(M.cam); return { x: (_v.x + 1) / 2 * W, y: (1 - _v.y) / 2 * H, ok: _v.z < 1 } };
    const tag = $('hTag');
    const who = !M.hw ? M.bowler : M.striker;
    if (who && (M.state === 'wait' || M.state === 'runup' || M.state === 'aim')) {
      const p = proj(_v.copy(who.root.position).add(new THREE.Vector3(0, 1.85, 0)));
      const nm = who.o === CAST.bunty ? 'Bunty' : who.o === CAST.meera ? 'Meera' : who.o === CAST.pappu ? 'Pappu' : TEAMS[L.opp].short.split(' ')[0];
      tag.style.display = p.ok ? 'block' : 'none'; tag.style.left = p.x + 'px'; tag.style.top = p.y + 'px';
      tag.textContent = !M.hw ? `${nm} · ${M.aiNext ? TYPES[M.aiNext.type].name.toLowerCase() : 'bowling'}` : `${nm} · batting`;
    } else tag.style.display = 'none';
    if (M.hw) $('hBands').querySelectorAll('div').forEach(el => { const p = proj(new THREE.Vector3(-0.95, 0, +el.dataset.z)); el.style.left = (p.x + 4) + 'px'; el.style.top = p.y + 'px'; el.style.display = M.state === 'aim' ? 'block' : 'none' });
  }

  // ---------------- touch + keys ----------------
  // batting: pick Ground shot / Lofted, then swipe toward where you want to hit; the swing happens as you swipe.
  // bowling: drag anywhere to move the ring (it moves with your finger, a tap does nothing); hold the button and let go.
  let lofted = false;
  $('tShot').querySelectorAll('button').forEach(b => b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); lofted = b.dataset.s === 'l'; $('tShot').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); audio.click() });
  $('tBowl').onpointerdown = e => { e.preventDefault(); if (myBowl()) { holdBegin(); $('tBowl').classList.add('hold') } };
  const bowlUp = () => { $('tBowl').classList.remove('hold'); holdEnd() };
  $('tBowl').onpointerup = bowlUp; $('tBowl').onpointercancel = bowlUp;
  function touchSet() {
    const bat = M && !myBowl() && M.hb, on = mode === 'hud' && !!touchButtons();
    $('tShot').style.display = bat ? '' : 'none'; $('tBowl').style.display = bat ? 'none' : '';
    $('touch').style.display = on ? 'block' : 'none';
    document.body.classList.toggle('tb', on); document.body.classList.toggle('bowl', on && !bat);
  }
  $('bTilt').onclick = () => { tilt = !tilt; store('gc-tilt', tilt ? '1' : '0'); hudCtl(); touchSet(); if (sensor) sensor.calibrate() };
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const groundAt = (x, y) => { ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, -(y / H) * 2 + 1), M.cam); const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? p : null };
  let drag = null;
  const arrow = $('swArrow');
  function showArrow(d) {
    if (!d) { arrow.style.display = 'none'; return }
    const dx = d.x - d.x0, dy = d.y - d.y0, len = Math.hypot(dx, dy);
    arrow.style.display = len > 8 ? 'block' : 'none'; arrow.style.left = d.x0 + 'px'; arrow.style.top = d.y0 + 'px';
    arrow.style.width = len + 'px'; arrow.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
  }
  function swipeSwing(d, final) {
    if (d.done) return;
    const dx = d.x - d.x0, dy = d.y - d.y0, len = Math.hypot(dx, dy);
    if (len < (final ? 18 : 46)) return;
    d.done = true;
    // straight up the screen = straight back past the bowler; sideways = across the line
    const ang = Math.atan2(dx, -dy);
    const aim = clamp(ang / (Math.PI / 2.4), -1.5, 1.5);
    const sp = len / Math.max(16, performance.now() - d.t0); // px per ms
    const power = clamp(0.45 + sp * 0.35, 0.45, 1);
    swingNow({ power: lofted ? Math.max(power, 0.8) : power, aim, loft: lofted ? 1 : 0.15, dt: dtAt(performance.now()) });
  }
  canvas.addEventListener('pointerdown', e => {
    if (!M || mode !== 'hud' || paused) return;
    if (!myBowl() && M.hb) { if (touchButtons() || CTL === 'keys') { drag = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), bat: true }; try { canvas.setPointerCapture(e.pointerId) } catch (er) { } } return }
    if (M.state !== 'aim') return;
    const p = groundAt(e.clientX, e.clientY);
    drag = { p0: p, a0: { x: M.aim.x, z: M.aim.z }, x0: e.clientX, y0: e.clientY }; try { canvas.setPointerCapture(e.pointerId) } catch (er) { }
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag || !M) return;
    if (drag.bat) { drag.x = e.clientX; drag.y = e.clientY; showArrow(drag); swipeSwing(drag, false); return }
    if (!myBowl()) return;
    const p = groundAt(e.clientX, e.clientY);
    if (p && drag.p0) M.setAim(drag.a0.x + (p.x - drag.p0.x) * 0.45, drag.a0.z + (p.z - drag.p0.z) * 0.8);
    else M.setAim(drag.a0.x - (e.clientX - drag.x0) / 120, drag.a0.z - (e.clientY - drag.y0) / 30);
  });
  const endDrag = e => { if (!drag) return; if (drag.bat) { drag.x = e.clientX; drag.y = e.clientY; swipeSwing(drag, true); setTimeout(() => showArrow(null), 250) } drag = null };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
  const keys = {};
  addEventListener('keydown', e => {
    if (e.repeat) return; keys[e.code] = true;
    if (e.code === 'Escape' && mode === 'hud') { togglePause(); return }
    if (mode !== 'hud' || !M || paused) { if (e.code === 'Enter' || e.code === 'Space') { if (mode !== 'hud' && !document.querySelector('.sheet.on')) { e.preventDefault(); nav() } } return }
    if (!myBowl()) {
      // ← → pick where the shot goes, ↑ lofted / ↓ along the ground, A D step across the crease, Space swings
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); const i = SHOT_DIRS.findIndex(s => s.a === keyShot.aim); keyShot.aim = SHOT_DIRS[clamp(i + (e.code === 'ArrowRight' ? 1 : -1), 0, SHOT_DIRS.length - 1)].a; shotUI() }
      else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { e.preventDefault(); keyShot.loft = e.code === 'ArrowUp'; shotUI() }
      else if (e.code === 'Space') { e.preventDefault(); const big = e.shiftKey; swingNow({ power: big ? 1 : keyShot.loft ? 0.8 : 0.6, aim: keyShot.aim, loft: keyShot.loft ? (big ? 1 : 0.85) : (big ? 0.45 : 0.2), dt: dtAt(performance.now()) }) }
    } else {
      if (e.code === 'Space') { e.preventDefault(); holdBegin() }
    }
  });
  addEventListener('keyup', e => {
    keys[e.code] = false;
    if (e.code === 'Space') holdEnd();
  });
  // keyboard batting: a chosen shot direction (kept between balls) and footwork
  const SHOT_DIRS = [{ a: -1, n: 'Fine leg' }, { a: -0.55, n: 'Mid-wicket' }, { a: 0, n: 'Straight' }, { a: 0.55, n: 'Cover' }, { a: 1, n: 'Point' }];
  const keyShot = { aim: 0, loft: false };
  function shotUI() {
    const kb = M && !touch && myBat() && CTL === 'keys';
    if (M) M.shot = kb ? keyShot : null;
    const el = $('hShot'); if (!el) return; el.style.display = kb ? 'flex' : 'none';
    if (kb) el.innerHTML = SHOT_DIRS.map(s => `<i class="${s.a === keyShot.aim ? 'on' : ''}">${s.n}</i>`).join('') + `<b class="${keyShot.loft ? 'loft' : ''}">${keyShot.loft ? '↑ Lofted' : '↓ Ground'}</b>`;
  }
  function keyAim(dt) {
    if (mode === 'hud' && M && myBat() && !touch) { const mv = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); if (mv) M.moveBat(mv * 1.8 * dt) }
    if (!myBowl() || mode !== 'hud') return;
    const dx = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0), dz = (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0);
    if (dx || dz) M.nudgeAim(dx * 1.2 * dt, dz * 5 * dt);
  }

  // ---------------- pause / result ----------------
  function togglePause() { paused = !paused; sheet('sPause', paused) }
  $('bPause').onclick = togglePause;
  $('pResume').onclick = togglePause;
  $('pRestart').onclick = () => { paused = false; sheet('sPause', false); startMatch() };
  $('pQuit').onclick = () => { paused = false; if (isOnline()) olLeave(); sheet('sPause', false); if (cam) cam.stop(); LI >= 0 ? openMap() : (attract(), show('home')) };

  function endMatch(win) {
    if (mode !== 'hud') return;
    const st = M.st;
    const mis = missionDone(L, st);
    let third, thirdTxt;
    if (L.kind === 'bowl') { third = st.oppRuns <= Math.floor(L.target / 2) || st.oppWkts >= L.wkts; thirdTxt = 'bowl them out or give away half' }
    else { const avg = st.timingN ? st.timingSum / st.timingN : 0; third = avg >= 80; thirdTxt = `timing 80%+ (${Math.round(avg)}%)` }
    const stars = win ? 1 + (mis ? 1 : 0) + (third ? 1 : 0) : 0;
    if (LI >= 0 && stars) saveStars(LI, stars);
    audio.win(win);
    $('rTitle').textContent = win ? (L.final ? 'Sea-face Cup won!' : 'You won!') : 'So close!';
    $('rSub').textContent = L.kind === 'bowl' ? `They made ${st.oppRuns}/${st.oppWkts} (needed ${L.target})` : L.kind === 'bat' ? `You made ${st.runs}/${st.wkts} (needed ${L.target})` : `They made ${st.oppRuns}, you made ${st.runs}/${st.wkts}`;
    $('rStars').innerHTML = [0, 1, 2].map(i => `<i class="star ${i < stars ? '' : 'off'}"></i>`).join('');
    $('rWhy').innerHTML = `<span class="${win ? 'ok' : ''}">${win ? '✓' : '✗'} win</span><span class="${mis ? 'ok' : ''}">${mis ? '✓' : '✗'} ${L.m.text}</span><span class="${third ? 'ok' : ''}">${third ? '✓' : '✗'} ${thirdTxt}</span>`;
    const [who, line] = win ? L.post : ['meera', ['Shake it off. Watch the ring and swing a little earlier.', 'Next time, Golu. Again?', 'Bunty is laughing. Let us show him.'][Math.floor(Math.random() * 3)]];
    $('rFace').style.backgroundImage = face(who); $('rName').textContent = who[0].toUpperCase() + who.slice(1); $('rSay').textContent = line;
    $('rStats').innerHTML = (L.kind !== 'bowl' ? `<div><b>${st.runs}</b>runs</div><div><b>${st.fours}</b>fours</div><div><b>${st.sixes}</b>sixes</div><div><b>${st.timingN ? Math.round(st.timingSum / st.timingN) + '%' : '-'}</b>timing</div>` : '') + (L.kind !== 'bat' ? `<div><b>${st.wktsTaken}</b>wickets</div><div><b>${st.dots}</b>dot balls</div>` : '');
    const next = LI >= 0 && LI < 11 && unlocked(LI + 1);
    $('rNext').style.display = next ? '' : 'none';
    $('rNext').textContent = 'Next match'; $('rRetry').textContent = 'Play again'; $('rMap').textContent = 'Map';
    show('result');
  }
  $('rMap').onclick = () => { if (cam) cam.stop(); if (isOnline()) olLeave(); LI >= 0 ? openMap() : (attract(), show('home')) };
  $('rRetry').onclick = () => { L.kind === 'vs' ? (tour && tour.done ? openVs(true) : openVs(!!tour)) : LI < 0 ? openIntro(-1) : startMatch() };
  $('rNext').onclick = () => L.kind === 'vs' ? openVs(true) : openIntro(LI + 1);

  // ---------------- auto player (menus, tests) ----------------
  function autoPlay() {
    if (!M || !M.auto) return;
    if (M.hb && M.state === 'flight' && !M.swung && M.delivery && M.delivery.pr.at) {
      if (M._autoAt == null) M._autoAt = M.delivery.pr.at.t + (Math.random() - 0.5) * 0.18 * (M.autoSkill ?? 1);
      if (M.flightT >= M._autoAt) { M.swing({ power: Math.random(), aim: Math.random() * 2 - 1, loft: Math.random() }); M._autoAt = null }
    }
    if (M.state !== 'flight') M._autoAt = null;
    if (M.hw && M.state === 'aim') { M._autoW = (M._autoW || 0) + 1 / 60; if (M._autoW > 1) { M._autoW = 0; M.setAim(Math.random() * 0.8 - 0.2, -2 - Math.random() * 6); M.bowl(Math.random()) } }
    if (M.state === 'over' && LI === -2) attract();
  }

  // ---------------- loop ----------------
  let last = performance.now(), fpsN = 0, fpsT = 0, lowQ = false;
  let stopped = Q.has('stop'), simAcc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (stopped) return;
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!M) return;
    if (!paused) {
      autoPlay(); keyAim(dt); camPoint();
      if (holdStart) { if (!myBowl()) holdStart = 0; else { const p = holdPower(); setMeter(p); M.previewPower(p); $('hHint').textContent = `${TYPES[M.typeFor(p)].name} · let go to bowl` } }
      if (M.online) { simAcc = Math.min(simAcc + dt, 0.1); while (simAcc >= 1 / 60) { M.update(1 / 60); simAcc -= 1 / 60 } }
      else M.update(dt);
    }
    // menu camera: a slow drift
    if (mode !== 'hud' && LI === -2) { const t = now / 1000; M.cam.position.x += Math.sin(t * 0.2) * 0.6; M.cam.lookAt(M.camLook) }
    M.render();
    hudFollow();
    if (callT > 0) { callT -= dt; if (callT <= 0) $('call').style.opacity = 0 }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').style.display = 'none' }
    // drop the resolution a little on slow devices
    fpsN++; fpsT += dt; if (fpsT > 3) { const fps = fpsN / fpsT; fpsN = fpsT = 0; if (fps < 32 && !lowQ) { lowQ = true; renderer.setPixelRatio(1); resize() } }
  }
  requestAnimationFrame(frame);

  window.__gc = { stepNR(n = 60, dt = 1 / 60) { for (let i = 0; i < n; i++) { autoPlay(); M.update(dt) } }, step(n = 60, dt = 1 / 60) { for (let i = 0; i < n; i++) { autoPlay(); M.update(dt) } M.render(); hudFollow() }, stop() { stopped = true }, get M() { return M }, openIntro, startMatch, setCtl, nav, get mode() { return mode }, onPadSwing, swingNow, dtAt };
}
