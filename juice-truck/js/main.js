// Midnight Juice Truck: menus, the road map, the HUD with the juice glass, the big screen + phones,
// and the phone as a knife.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeRenderer, makeSky, SKIES, qs, isTouch, Q, clamp } from './scene.js?v=3';
import { buildWorld } from './world.js?v=3';
import { createGame } from './game.js?v=3';
import { setFruitEnv, fruitIcon, TYPES } from './fruit.js?v=3';
import { KNIVES } from './fx.js?v=3';
import { LEVELS, PLACES, MISSION_TEXT, GOAL_TEXT, CLEAN_TEXT, loadStars, saveStars, totalStars, unlockedTo, stickers } from './levels.js?v=3';
import { audio } from './audio.js?v=3';
import { makePointer, makeAirPointer, makeTiltKnife, buzz, buzzPattern } from './input.js?v=3';
import { createCamera } from './camera.js?v=3';
import { host, join, newCode } from './net.js?v=3';

const $ = id => document.getElementById(id);
const show = id => $(id).classList.remove('hide'), hide = id => $(id).classList.add('hide');
const MODE = location.hash.startsWith('#join') ? 'pad' : location.hash.startsWith('#screen') ? 'screen' : 'solo';
if (isTouch) document.body.classList.add('touch');
const fmt = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const PCOL = ['#ffb43a', '#3ee0c8', '#ff5a82', '#9a7aff'];

if (MODE === 'pad') padMain(); else screenMain();

// =====================================================================================
// The phone as a knife for a big screen
// =====================================================================================
function padMain() {
  $('loading').classList.add('done'); show('ctl');
  const code = (location.hash.split('-')[1] || '').toUpperCase(); $('ctlCode').textContent = code;
  const air = makeAirPointer();
  let swingOn = localStorage.getItem('mj-pad-swing') !== '0', net = null, padPos = null, down = false;
  const pad = $('ctlPad'), dot = $('ctlDot');
  const setSwing = v => {
    swingOn = v; localStorage.setItem('mj-pad-swing', v ? '1' : '0'); $('ctlTilt').textContent = v ? 'Swing on' : 'Swing off';
    $('ctlTxt').textContent = v ? 'Point the phone at the big screen and swing it like a sword. Centre if the knife drifts.' : 'Swipe on this pad to cut on the big screen.';
    $('ctlKnife').classList.toggle('hide', !v);
  };
  setSwing(swingOn);
  const startMotion = async () => { await air.start(); $('ctlMotion').classList.add('hide') };
  if (air.needPerm()) show('ctlMotion'); else startMotion();
  $('ctlMotion').onclick = e => { e.stopPropagation(); startMotion() };
  $('ctlTilt').onclick = () => { setSwing(!swingOn); if (swingOn && air.needPerm()) startMotion() };
  $('ctlCen').onclick = () => air.centre();
  // swipe pad (swing off): relative moves, like a laptop trackpad but bigger
  let last = null;
  pad.addEventListener('pointerdown', e => { if (swingOn) return; pad.setPointerCapture(e.pointerId); last = { x: e.clientX, y: e.clientY }; down = true; if (!padPos) padPos = { x: 0.5, y: 0.5 } });
  pad.addEventListener('pointermove', e => {
    if (swingOn || !last) return; const r = pad.getBoundingClientRect();
    padPos.x = clamp(padPos.x + (e.clientX - last.x) / r.width * 1.3, -0.05, 1.05); padPos.y = clamp(padPos.y + (e.clientY - last.y) / r.height * 1.3, -0.05, 1.05);
    last = { x: e.clientX, y: e.clientY }; dot.style.display = 'block'; dot.style.left = e.clientX - r.left + 'px'; dot.style.top = e.clientY - r.top + 'px';
  });
  const up = () => { last = null; down = false; dot.style.display = 'none' }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  const stat = t => $('ctlStat').textContent = t;
  stat('Connecting to ' + code + '…');
  join(code).then(n => {
    net = n; stat('Connected. Look at the big screen.');
    n.presence({ name: '' });
    n.on('st', d => { if (d.col) document.documentElement.style.setProperty('--me', d.col); if (d.msg != null) $('ctlMsg').textContent = d.msg });
    n.on('buzz', d => { if (d.k === 'combo') buzzPattern([40, 30, 40, 30, 80]); else if (d.k === 'hive') buzz(220); else if (d.k === 'crack') buzz(20); else buzz(35) });
    n.onLost = () => stat('Lost the big screen. Reload to join again.');
  }).catch(e => stat('Could not join: ' + (e.code || e.message || e)));
  setInterval(() => {
    if (!net) return;
    if (swingOn) { if (air.live()) { net.emit('k', { x: +air.st.x.toFixed(4), y: +air.st.y.toFixed(4), d: 1 }); $('ctlKnife').style.transform = `translate(${(air.st.x - 0.5) * 60}px,${(air.st.y - 0.5) * 40}px) rotate(${(air.st.x - 0.5) * 50}deg)` } }
    else if (padPos) net.emit('k', { x: +padPos.x.toFixed(4), y: +padPos.y.toFixed(4), d: down ? 1 : 0 });
  }, 20);
}

// =====================================================================================
// The game screen (solo on a phone or laptop, or the big screen)
// =====================================================================================
function screenMain() {
  const eng = makeRenderer($('view'));
  const { scene, camera, renderer } = eng;
  const pm = new THREE.PMREMGenerator(renderer); const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env; scene.environmentIntensity = 0.3; setFruitEnv(env);
  const sky = makeSky(); scene.add(sky.mesh);
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff', 2); scene.add(sun); scene.add(sun.target);
  const fill = new THREE.DirectionalLight('#fff4e8', 1.1); fill.position.set(-3, 2, 12); scene.add(fill); // keeps the fruit bright from the front
  sun.castShadow = Q > 0; sun.shadow.mapSize.set(Q === 2 ? 2048 : 1024, Q === 2 ? 2048 : 1024);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.4;
  scene.fog = new THREE.FogExp2('#fff', 0.0);
  const world = buildWorld(scene);
  let placeKey = null;
  function setPlace(k) {
    const S = SKIES[k]; if (placeKey !== k) { world.set(k); placeKey = k }
    sky.set(k); scene.fog.color.set(S.fog); scene.fog.density = S.fogD;
    hemi.color.set(S.hemiSky); hemi.groundColor.set(S.hemiGround); hemi.intensity = S.hemiI;
    sun.color.set(S.sunLight); sun.intensity = S.sunI; fill.intensity = 0.75; fill.color.set('#ffe6c8');
    const d = new THREE.Vector3(...S.sunDir).normalize(); d.y = Math.max(d.y, 0.3); d.z = Math.abs(d.z) * 0.6; d.normalize();
    sun.position.copy(d).multiplyScalar(60); sun.target.position.set(0, 0, -10);
    renderer.toneMappingExposure = S.exposure;
    if (eng.bloom) { eng.bloom.strength = S.bloom; eng.bloom.threshold = S.thr }
    if (eng.grade) eng.grade.uniforms.uWarm.value = S.warm;
  }
  setPlace('mumbai');
  const game = createGame(eng, world, onEvent);
  const pointer = makePointer($('view'), game), tiltK = makeTiltKnife(), cam = createCamera();
  let ctlMode = localStorage.getItem('mj-ctl') || 'touch';
  if (!isTouch && ctlMode === 'tilt') ctlMode = 'touch';
  let tiltOn = ctlMode === 'tilt';
  const state = { s: 'menu', level: 0, run: 'story' };
  const S = { net: null, peers: [], code: '', slot: new Map() };
  const myKnife = () => { const k = KNIVES.find(x => x.key === localStorage.getItem('mj-knife')); return k && totalStars() >= k.need ? k : KNIVES[0] };
  game.setKnife(myKnife());
  if (qs.has('auto')) game.G.auto = true;

  // fruit pictures for the order cards (rendered once)
  const icons = {}; Object.keys(TYPES).forEach(k => { try { icons[k] = fruitIcon(renderer, k) } catch (e) { icons[k] = '' } });

  // ---------- menu ----------
  function syncChips() { document.querySelectorAll('.chip[data-ctl]').forEach(c => c.classList.toggle('sel', c.dataset.ctl === ctlMode)) }
  document.querySelectorAll('.chip[data-ctl]').forEach(c => c.onclick = () => { ctlMode = c.dataset.ctl; localStorage.setItem('mj-ctl', ctlMode); tiltOn = ctlMode === 'tilt'; syncChips(); audio.unlock(); audio.click(); if (ctlMode === 'tilt') tiltK.start() });
  syncChips();
  const hideAll = () => ['menu', 'map', 'intro', 'pause', 'over', 'knives', 'sheet', 'hud', 'touchL', 'lobby'].forEach(hide);
  function attract() { if (game.mode !== 'attract') { game.begin('attract', null) } audio.music(true, 'quiet') }
  function openMenu() {
    hideAll(); state.s = 'menu'; show('menu'); setPlace(['mumbai', 'kashi', 'jaipur', 'kolkata'][Math.min(3, (unlockedTo() / 3) | 0)]); attract(); cam.stop(); $('camPip').classList.remove('show'); handDots(false);
    const t = totalStars(), best = +localStorage.getItem('mj-best') || 0;
    $('progTag').innerHTML = (t ? `<b>${t}</b> of 36 stars` : '12 nights · 4 cities') + (best ? ` · Night Shift best <b>₹${best}</b>` : '');
    $('muteB').textContent = audio.on ? 'Sound on' : 'Sound off';
  }
  $('playB').onclick = () => { audio.unlock(); audio.click(); if (ctlMode === 'tilt') tiltK.start(); openMap() };
  $('endB').onclick = () => { audio.unlock(); audio.click(); if (ctlMode === 'tilt') tiltK.start(); readyThen(() => startEndless()) };
  $('howB').onclick = () => { hideAll(); show('sheet') };
  $('sheetX').onclick = () => MODE === 'screen' ? openLobby() : openMenu();
  $('muteB').onclick = () => { audio.unlock(); audio.toggle(); $('muteB').textContent = audio.on ? 'Sound on' : 'Sound off' };
  $('hMute').onclick = () => { audio.toggle(); $('hMute').classList.toggle('off', !audio.on) };
  $('screenB').onclick = () => { location.hash = '#screen'; location.reload() };
  $('joinB').onclick = () => { const c = prompt('Code shown on the big screen'); if (c && /^[A-Za-z]{4}$/.test(c.trim())) { location.hash = '#join-' + c.trim().toUpperCase(); location.reload() } };

  // ---------- knives ----------
  let kFrom = 'menu';
  function openKnives(from) {
    kFrom = from; hideAll(); show('knives');
    const sel = myKnife(), t = totalStars();
    $('kGrid').innerHTML = '';
    KNIVES.forEach(k => {
      const open = t >= k.need, b = document.createElement('button'); b.className = 'kopt' + (k === sel ? ' sel' : '') + (open ? '' : ' lock');
      b.innerHTML = `<i style="background:linear-gradient(90deg,${k.cols.join(',')})"></i>${k.name}<small>${open ? (k === sel ? 'In your hand' : 'Tap to use') : '🔒 ' + k.need + ' stars'}</small>`;
      b.onclick = () => { audio.click(); $('kName').textContent = k.name; $('kLine').textContent = k.line; if (open) { localStorage.setItem('mj-knife', k.key); game.setKnife(k); openKnives(kFrom) } };
      $('kGrid').appendChild(b);
    });
    $('kName').textContent = sel.name; $('kLine').textContent = sel.line;
  }
  $('knivesB').onclick = () => openKnives('menu'); $('mapKnives').onclick = () => openKnives('map');
  $('kDone').onclick = () => kFrom === 'map' ? openMap() : MODE === 'screen' ? openLobby() : openMenu();

  // ---------- road map ----------
  const LICON = ['mango', 'racket', 'watermelon', 'pomegranate', 'coconut', 'jamun', 'pineapple', 'chilli', 'golden', 'mosambi', 'racket', 'mosquito'];
  function openMap() {
    hideAll(); state.s = 'map'; show('map'); attract();
    const stars = loadStars(), top = unlockedTo(), pg = stickers();
    $('mapSub').innerHTML = ` <em>${totalStars()}</em> of 36 stars`;
    $('parts').innerHTML = `Truck stickers: ${PLACES.map(P => `<span class="${pg.includes(P.short) ? 'on' : ''}">${P.short}</span>`).join('')}`;
    const list = $('mapList'), H = 116, PH = 46;
    let y = 30, last = null; const pts = [], heads = [];
    LEVELS.forEach((L, i) => { if (L.place !== last) { heads.push({ y, name: PLACES[L.place].name }); y += PH; last = L.place } pts.push({ x: 50 + Math.sin(i * 1.3) * 24, y: y + 30 }); y += H });
    list.style.height = (y + 20) + 'px';
    let svg = `<svg viewBox="0 0 100 ${y + 20}" preserveAspectRatio="none">`;
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; svg += `<path class="trail ${stars[i] ? 'done' : ''}" d="M${a.x} ${a.y} C${a.x} ${(a.y + b.y) / 2} ${b.x} ${(a.y + b.y) / 2} ${b.x} ${b.y}"/>` }
    svg += '</svg>';
    list.innerHTML = svg + heads.map(h => `<div class="placeHead" style="top:${h.y}px">${h.name}</div>`).join('') + LEVELS.map((L, i) => {
      const s = stars[i] || 0, un = i <= top, cls = s ? 'done' : !un ? 'locked' : i === top ? 'next' : '';
      return `<button class="node ${cls}" data-i="${i}" style="left:${pts[i].x}%;top:${pts[i].y}px"><i>${un ? `<img src="${icons[LICON[i]]}" alt="">` : '🔒'}</i><b>${i + 1}. ${L.name}</b><span class="st">${[0, 1, 2].map(k => `<u class="${k < s ? 'on' : ''}">★</u>`).join('')}</span></button>`;
    }).join('');
    list.querySelectorAll('.node').forEach(b => b.onclick = () => {
      const i = +b.dataset.i; audio.click();
      if (i > top) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return }
      openIntro(i);
    });
    const el = list.querySelector('.node.next') || list.querySelector('.node'); if (el) setTimeout(() => el.scrollIntoView({ block: 'center' }), 30);
  }
  $('mapBack').onclick = () => MODE === 'screen' ? openLobby() : openMenu();

  // ---------- level intro ----------
  function readyText() {
    if (MODE === 'screen') return S.peers.length ? `${S.peers.length} phone${S.peers.length > 1 ? 's' : ''} ready. Swing to cut!` : 'Join with a phone, or cut with the mouse.';
    if (ctlMode === 'tilt') return 'Tip the phone to move the knife. Flick your wrist to cut. Your finger works too.';
    if (ctlMode === 'cam') return 'Stand back so the camera sees you from the waist up.';
    return isTouch ? 'Swipe through the fruit with your finger.' : 'Hold the mouse button and swipe through the fruit.';
  }
  function camReady(go, done) {
    $('inCam').innerHTML = ''; $('inCam').appendChild(cam.preview); go.disabled = true;
    cam.start(t => $('readyStat').textContent = t).then(() => { $('readyStat').textContent = 'Each hand is a knife. Swipe in the air!'; go.disabled = false; done && done() })
      .catch(e => { $('readyStat').textContent = 'Camera did not start (' + (e.message || e) + '). Using the mouse.'; ctlMode = 'touch'; syncChips(); go.disabled = false });
  }
  function openIntro(i) {
    hideAll(); state.s = 'intro'; state.level = i; state.run = 'story'; show('intro');
    const L = LEVELS[i], P = PLACES[L.place];
    setPlace(P.sky); if (game.mode !== 'attract') game.begin('attract', null);
    $('inNum').textContent = `Night ${i + 1} of 12 · ${P.name}`;
    $('inName').textContent = L.name; $('inStory').textContent = L.story;
    $('inMis').innerHTML = `<div><u>★</u>${GOAL_TEXT(L)} (${fmt(L.time)} on the clock, each glass adds 3 s)</div><div><u>★</u>${MISSION_TEXT(L.mission)}</div><div><u>★</u>${CLEAN_TEXT}</div>`;
    $('inCam').innerHTML = ''; $('readyStat').textContent = readyText();
    $('inGo').textContent = 'Open the truck'; $('inGo').disabled = false;
    if (ctlMode === 'cam' && MODE !== 'screen') camReady($('inGo'));
  }
  // Marathon from the menu: camera users get the same ready card first
  function readyThen(f) {
    if (ctlMode !== 'cam' || MODE === 'screen') return f();
    hideAll(); show('intro'); state.s = 'intro'; state.run = 'endless';
    $('inNum').textContent = 'Night Shift'; $('inName').textContent = 'Endless juice'; $('inStory').textContent = 'One minute on the clock. Every glass adds 3 seconds, combos add more. Two hearts: never cut a bug or rotten fruit. How much can Kiki earn before sunrise?';
    $('inMis').innerHTML = `<div><u>★</u>Beat your best: ₹${+localStorage.getItem('mj-best') || 0}</div>`; $('inGo').textContent = 'Start'; camReady($('inGo'));
  }
  $('inBack').onclick = () => state.run === 'endless' ? openMenu() : openMap();
  $('inGo').onclick = () => { audio.unlock(); audio.click(); if (ctlMode === 'tilt') tiltK.start(); state.run === 'endless' ? startEndless() : startLevel(state.level) };

  // ---------- playing ----------
  let cur = null, hintT = 0, toastT = 0;
  function drawGlass(fill, layers) {
    const el = $('gLiq'); el.innerHTML = layers.map(l => `<i style="height:${(l.k * 100).toFixed(1)}%;background:${l.c}"></i>`).join('');
  }
  function placeGlass() { const r = $('glass').getBoundingClientRect(); game.setGlass(r.left + r.width / 2, r.top + r.height * 0.3) }
  addEventListener('resize', () => setTimeout(placeGlass, 50));
  function common(placeSky) {
    hideAll(); show('hud'); setPlace(placeSky);
    $('pops').innerHTML = ''; hide('scores'); drawGlass(0, []); setTimeout(placeGlass, 30); ['fire', 'frost', 'gold', 'zap'].forEach(k => document.body.classList.remove('p-' + k));
    if (isTouch && MODE !== 'screen') { show('touchL'); $('tiltB').textContent = tiltOn ? 'Tilt on' : 'Tilt off'; $('tiltB').classList.toggle('off', !tiltOn); $('cenB').classList.toggle('hide', !tiltOn) }
    if (ctlMode === 'cam' && MODE !== 'screen' && cam.st.on) { $('camPip').innerHTML = ''; $('camPip').appendChild(cam.preview); $('camPip').classList.add('show'); handDots(true) }
    $('hMute').classList.toggle('off', !audio.on);
    pointer.reset();
  }
  function startLevel(i) {
    const L = LEVELS[i], P = PLACES[L.place]; cur = L; state.level = i; state.s = 'play'; state.run = 'story';
    common(P.sky);
    game.begin('story', L); game.fit(innerWidth, innerHeight);
    $('hName').textContent = `Night ${i + 1} · ${L.name}`; $('hMisT').textContent = MISSION_TEXT(L.mission); $('hMisT').className = '';
    $('bossBar').classList.toggle('hide', !L.boss); $('bossI').style.width = '100%';
    audio.music(true, 'night');
    hint(ctlMode === 'tilt' && tiltOn ? 'Tip the phone to move the knife, flick to cut' : ctlMode === 'cam' ? 'Swipe your hands through the fruit' : MODE === 'screen' ? 'Swing your phone like a sword' : 'Swipe through the fruit. Never cut the bugs!', 3.5);
    syncPads();
  }
  function startEndless() {
    cur = null; state.s = 'play'; state.run = 'endless';
    common(['mumbai', 'kashi', 'jaipur', 'kolkata'][(Math.random() * 4) | 0]);
    game.begin('endless', null); game.fit(innerWidth, innerHeight);
    $('hName').textContent = 'Night Shift'; $('hMisT').textContent = `Best ₹${+localStorage.getItem('mj-best') || 0}`; hide('bossBar');
    audio.music(true, 'night'); hint('Every glass adds 3 seconds. Never cut the bugs!', 3);
    syncPads();
  }
  $('tiltB').onclick = () => { tiltOn = !tiltOn; if (tiltOn) { tiltK.start(); tiltK.recenter() } $('tiltB').textContent = tiltOn ? 'Tilt on' : 'Tilt off'; $('tiltB').classList.toggle('off', !tiltOn); $('cenB').classList.toggle('hide', !tiltOn); if (!tiltOn) game.bladeEnd('tilt') };
  $('cenB').onclick = () => tiltK.recenter();
  $('hPause').onclick = () => pause(true);
  function pause(v) { if (state.s !== 'play') return; game.G.paused = v; v ? show('pause') : hide('pause'); pointer.reset() }
  $('pzGo').onclick = () => pause(false);
  $('pzRe').onclick = () => { hide('pause'); state.run === 'endless' ? startEndless() : startLevel(state.level) };
  $('pzMap').onclick = () => { hide('pause'); game.stop(); openMap() };
  $('pzHome').onclick = () => { hide('pause'); game.stop(); MODE === 'screen' ? openLobby() : openMenu() };
  addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') pause(!game.G.paused) });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true) });

  function big(t, sad = false) { const b = $('big'); b.textContent = t; b.classList.toggle('sad', sad); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on') }
  function toast(t, warn = false, s = 2.4) { const e = $('toast'); e.textContent = t; e.classList.toggle('warn', warn); e.classList.add('on'); toastT = s }
  function hint(t, s = 2.5) { const e = $('hint'); e.textContent = t; e.classList.add('on'); hintT = s }
  function flashBad() { const f = $('redFlash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on') }
  function pop(at, html, cls = 'sm') { if (!at) return; const d = document.createElement('div'); d.className = 'pop ' + cls; d.innerHTML = html; d.style.left = clamp(at.x, 60, innerWidth - 60) + 'px'; d.style.top = clamp(at.y, 80, innerHeight - 60) + 'px'; $('pops').appendChild(d); setTimeout(() => d.remove(), 1150) }
  const COMBO = { 3: 'Wah!', 4: 'Shabaash!', 5: 'Kamaal!', 6: 'Dhamaal!' };
  function knifeBuzz(id, k) {
    if (id && id.startsWith('n')) { if (S.net) S.net.emit('buzz', { k }, id.slice(1)) }
    else if (MODE !== 'screen' && isTouch && (id === 'tilt' || (id && id.startsWith('p')))) { if (k === 'combo') buzzPattern([40, 30, 80]); else if (k === 'hive') buzz(200); else buzz(18) }
  }
  const POW = { fire: 'Mirchi blade!', frost: 'Jamun freeze!', gold: 'Golden juice x2!', zap: 'Zapper!' };
  function powOn(k) { document.body.classList.add('p-' + k); big(POW[k]) }
  function onEvent(type, d) {
    if (type === 'fill') { drawGlass(d.fill, d.layers); if (d.spoiled) { const g = $('glass'); g.classList.remove('spoil'); void g.offsetWidth; g.classList.add('spoil') } else if (d.fill > 0) audio.fill(); return }
    if (game.mode === 'attract') { if (type === 'slice' && state.s === 'menu') audio.slice(0); return }
    if (type === 'slice') { audio.slice(Math.min(4, (d.n || 0))); knifeBuzz(d.id, 'slice'); if (d.perfect) { audio.combo(2); pop(d.at, `Perfect! +${d.pts}`, 'perfect') } else pop(d.at, '+' + d.pts) }
    else if (type === 'crack') { audio.crack(); knifeBuzz(d.id, 'crack'); pop(d.at, 'Crack! Again!') }
    else if (type === 'combo') { audio.combo(d.n); knifeBuzz(d.id, 'combo'); pop(d.at, `${COMBO[Math.min(6, d.n)]}<em>${d.n} fruit combo +${d.bonus} · +${d.time}s</em>`, 'combo') }
    else if (type === 'served') { audio.served(); const g = $('glass'); g.classList.remove('done'); void g.offsetWidth; g.classList.add('done'); pop(gPos(), `Glass ${d.n}! +₹${d.pay} · +${d.time}s`, 'served') }
    else if (type === 'drop') { audio.drop(); pop({ x: d.at.x, y: Math.min(d.at.y, innerHeight - 110) }, 'Missed! Streak lost', 'bad') }
    else if (type === 'bad') { audio.hive(); knifeBuzz(d.id, 'hive'); big('Yuck!', true); flashBad(); toast(d.lives > 0 ? `A ${d.name.toLowerCase()} in the juice! Glass spoiled. One heart left` : `${d.name} in the juice!`, true, 3) }
    else if (type === 'mult') { audio.combo(3); pop(d.at, `Streak x${d.m}!`, 'combo') }
    else if (type === 'rain') { audio.fire(); big('Fruit rain!'); hint('Only good fruit for a few seconds. Slice everything!', 2.5) }
    else if (type === 'bigThrow') { if (!state.toldBig) { state.toldBig = true; hint('Nanu\'s big throw!', 1.5) } }
    else if (type === 'fire') { audio.fire(); powOn('fire') }
    else if (type === 'frost') { audio.frost(); powOn('frost') }
    else if (type === 'gold') { audio.served(); powOn('gold') }
    else if (type === 'zapOn') { audio.zap(); powOn('zap'); if (!state.toldZap) { state.toldZap = true; hint('Your knife zaps bugs for 5 seconds. Go get them!', 2.5) } }
    else if (type === 'zap') { audio.zap(); pop(d.at, `Zap! +${d.pts}`, 'zap') }
    else if (type === 'powEnd') document.body.classList.remove('p-' + d.k);
    else if (type === 'seed') audio.seed();
    else if (type === 'bossIn') { big('Don Bhinbhin!', true); hint('Wait for him to dive low. Slice his glowing belly!', 3) }
    else if (type === 'bossDive') audio.warn();
    else if (type === 'tink') pop(d.at, 'Too high! Wait for the dive', 'bad');
    else if (type === 'bossHit') { audio.bossHit(); pop(d.at, d.hp > 0 ? 'Thwack!' : 'Bye bye, Don!', 'combo'); knifeBuzz(d.id, 'combo'); $('bossI').style.width = (d.hp / d.max * 100) + '%' }
    else if (type === 'bossDown') { big('The Don flies off!'); if (game.G.served < cur.goal) toast(`Now fill ${cur.goal - game.G.served} more glass${cur.goal - game.G.served > 1 ? 'es' : ''}`) }
    else if (type === 'end') state.run === 'endless' ? showEndlessOver(d) : showOver(d);
  }
  function gPos() { const r = $('glass').getBoundingClientRect(); return { x: r.left + r.width / 2 + 70, y: r.top - 10 } }

  function showOver(d) {
    state.s = 'over'; hide('touchL'); pointer.reset(); handDots(false);
    const i = state.level, L = LEVELS[i];
    if (d.won) { saveStars(i, d.stars); audio.win() } else audio.lose();
    show('over');
    $('ovNum').textContent = `Night ${i + 1} · ${L.name}`;
    $('ovT').textContent = d.won ? (d.stars === 3 ? 'Perfect night!' : 'Truck closed. Well done!') : (d.why || 'Try again');
    [...$('ovStars').children].forEach((s, k) => { s.classList.toggle('on', k < d.stars); s.style.animationDelay = (0.25 + k * 0.22) + 's' });
    $('ovGoals').innerHTML = `<div class="goal ${d.won ? 'ok' : ''}">${GOAL_TEXT(L)}</div><div class="goal ${d.won && d.mis ? 'ok' : ''}">${MISSION_TEXT(L.mission)}</div><div class="goal ${d.won && d.clean ? 'ok' : ''}">${CLEAN_TEXT}</div>`;
    const G = game.G;
    $('ovStats').innerHTML = `<div><b>${G.served}</b><span>Served</span></div><div><b>${G.slices}</b><span>Sliced</span></div><div><b>${G.bestCombo}</b><span>Best combo</span></div><div><b>${G.perfects}</b><span>Perfect</span></div><div><b>₹${G.coins}</b><span>Earned</span></div>`;
    $('ovStory').textContent = d.won ? L.after : 'Nanu ruffles Kiki\'s hair. "Kal phir. Tomorrow night we try again."';
    const part = $('ovPart');
    if (d.won && L.sticker) { part.classList.remove('hide'); part.textContent = `New sticker for the truck: ${L.sticker}` }
    else part.classList.add('hide');
    const unlocked = KNIVES.find(k => k.need > totalStars() - d.stars && k.need <= totalStars());
    if (d.won && unlocked) { part.classList.remove('hide'); part.textContent += (part.textContent ? ' · ' : '') + `New knife: ${unlocked.name}` }
    $('ovNext').classList.toggle('hide', !d.won || i >= LEVELS.length - 1);
    if (MODE === 'screen') S.net && S.net.emit('st', { msg: d.won ? '★'.repeat(d.stars) : 'Try again' });
  }
  $('ovNext').onclick = () => openIntro(state.level + 1);
  $('ovRe').onclick = () => state.run === 'endless' ? startEndless() : startLevel(state.level);
  $('ovMap').onclick = () => state.run === 'endless' ? (MODE === 'screen' ? openLobby() : openMenu()) : openMap();
  function showEndlessOver(d) {
    state.s = 'over'; hide('touchL'); pointer.reset(); handDots(false); audio.lose();
    const G = game.G, best = +localStorage.getItem('mj-best') || 0, nb = G.coins > best; if (nb) localStorage.setItem('mj-best', G.coins);
    show('over'); $('ovNum').textContent = 'Night Shift'; $('ovT').textContent = nb ? 'New best!' : (d.why || 'Out of hearts');
    [...$('ovStars').children].forEach(s => s.classList.remove('on'));
    $('ovGoals').innerHTML = `<div class="goal ${nb ? 'ok' : ''}">Best ₹${Math.max(best, G.coins)}</div>`;
    let sc = '';
    if (MODE === 'screen' && S.peers.length) { const bl = [...game.blades.values()].filter(b => b.id.startsWith('n')); sc = bl.map(b => { const k = S.slot.get(b.id.slice(1)); return `<div><b style="color:${PCOL[k] || '#fff'}">₹${b.score}</b><span>Phone ${(k ?? 0) + 1}</span></div>` }).join('') }
    $('ovStats').innerHTML = `<div><b>₹${G.coins}</b><span>Earned</span></div><div><b>${G.served}</b><span>Served</span></div><div><b>${G.slices}</b><span>Sliced</span></div><div><b>${G.bestStreak}</b><span>Best streak</span></div>` + sc;
    $('ovStory').textContent = 'The sun comes up. Nanu counts the coins twice and grins.'; hide('ovPart'); hide('ovNext');
  }

  // ---------- big screen + phones ----------
  function openLobby() {
    hideAll(); state.s = 'lobby'; show('lobby'); setPlace('mumbai'); attract();
    const url = location.href.split('#')[0].split('?')[0];
    $('joinUrl').textContent = url.replace(/^https?:\/\//, '') + ' → Join a screen';
    if (S.net) { renderPeers(); return }
    S.code = newCode(); $('codeOut').textContent = S.code; $('lobbyStatus').textContent = 'Opening a room…';
    host(S.code).then(n => {
      S.net = n; $('lobbyStatus').textContent = 'Waiting for phones. You can also cut with the mouse.';
      $('joinUrl').textContent = url.replace(/^https?:\/\//, '') + '#join-' + S.code;
      n.onPeers(p => { S.peers = p; p.forEach(x => { if (!S.slot.has(x.id)) { const used = new Set(S.slot.values()); let k = 0; while (used.has(k)) k++; S.slot.set(x.id, k) } }); [...S.slot.keys()].forEach(id => { if (!p.find(x => x.id === id)) { S.slot.delete(id); game.bladeDrop('n' + id) } }); renderPeers(); syncPads() });
      n.on('k', (d, id) => {
        if (state.s !== 'play' && state.s !== 'lobby' && state.s !== 'menu') return;
        const k = S.slot.get(id) ?? 0; if (!game.blades.has('n' + id)) game.setBladeKnife('n' + id, KNIVES[[0, 1, 3, 5][k] || 0]);
        game.bladeMove('n' + id, d.x * innerWidth, d.y * innerHeight, !!d.d);
      });
    }).catch(e => { $('lobbyStatus').textContent = 'Could not open a room (' + (e.code || e.message || e) + '). Reload to try again.' });
  }
  function renderPeers() {
    $('lobbyPlayers').innerHTML = S.peers.map(p => { const k = S.slot.get(p.id) ?? 0; return `<span><i style="background:${PCOL[k]}"></i>Phone ${k + 1}</span>` }).join('') || '<span style="opacity:.6">No phones yet</span>';
  }
  function syncPads() { if (!S.net) return; S.peers.forEach(p => { const k = S.slot.get(p.id) ?? 0; S.net.emit('st', { col: PCOL[k], msg: state.s === 'play' ? 'Swing!' : 'Phone ' + (k + 1) }, p.id) }) }
  $('lobbyStory').onclick = () => { audio.unlock(); audio.click(); openMap() };
  $('lobbyEnd').onclick = () => { audio.unlock(); audio.click(); startEndless() };
  $('lobbyX').onclick = () => { if (S.net) S.net.leave(); S.net = null; location.hash = ''; location.reload() };

  // ---------- camera hand markers ----------
  function handDots(v) { $('handDots').style.display = v ? 'block' : 'none' }

  // ---------- loop ----------
  let last = performance.now(), hudT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    step(dt);
    eng.render();
  }
  function step(dt) {
    // knives from the phone tilt and the camera hands
    if (state.s === 'play' && !game.G.paused) {
      if (tiltOn && ctlMode === 'tilt' && MODE !== 'screen') { const t = tiltK.read(); if (t) game.bladeMove('tilt', t.x * innerWidth, t.y * innerHeight) }
      if (ctlMode === 'cam' && cam.st.on) {
        const hs = cam.hands(), dots = $('handDots').children;
        hs.forEach((h, k) => { if (h) { game.bladeMove('cam' + k, h.x * innerWidth, h.y * innerHeight); dots[k].style.display = 'block'; dots[k].style.left = h.x * innerWidth + 'px'; dots[k].style.top = h.y * innerHeight + 'px' } else { game.bladeEnd('cam' + k); dots[k].style.display = 'none' } });
      }
    }
    game.update(dt);
    // HUD
    if (state.s === 'play') {
      const G = game.G;
      hudT -= dt;
      if (hudT <= 0) {
        hudT = 0.1;
        $('hLives').innerHTML = [0, 1].map(k => `<u class="${k < G.lives ? '' : 'off'}">❤️</u>`).join('') + (G.mult > 1 ? `<b class="mult">x${G.mult}</b>` : '');
        $('hGoal').innerHTML = state.run === 'endless' ? `${G.served} glasses` : `${G.served} / ${cur.goal} glasses`;
        $('hTime').textContent = fmt(G.left); $('hTime').classList.toggle('low', G.left < 10);
        $('hCoins').textContent = '₹' + G.coins;
        if (cur) { const m = cur.mission, v = { streak: G.bestStreak, combo: G.bestCombo, combos: G.combos, perfect: G.perfects, zap: G.zaps, coconut: G.coconuts, fire: G.fireSlices, seeds: G.seeds, slices: G.slices, boss: G.bossHits }[m.t]; $('hMisT').textContent = MISSION_TEXT(m) + ` · ${Math.min(v, m.n)}/${m.n}`; $('hMisT').className = v >= m.n ? 'ok' : '' }
        const pw = G.fire > 0 ? G.fire / 6 : G.zap > 0 ? G.zap / 5 : G.frost > 0 ? G.frost / 5 : G.gold > 0 ? G.gold / 8 : 0;
        $('fireBar').classList.toggle('on', pw > 0); $('fireI').style.width = (pw * 100) + '%';
        if (MODE === 'screen' && S.peers.length > 1) { show('scores'); $('scores').innerHTML = S.peers.map(p => { const k = S.slot.get(p.id) ?? 0, b = game.blades.get('n' + p.id); return `<div><i style="background:${PCOL[k]}"></i>₹${b ? b.score : 0}</div>` }).join('') }
      }
    }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on') }
    if (hintT > 0) { hintT -= dt; if (hintT <= 0) $('hint').classList.remove('on') }
  }

  // ---------- start ----------
  setTimeout(() => { $('loading').classList.add('done') }, 200);
  if (MODE === 'screen') openLobby(); else openMenu();
  if (qs.has('level')) { const i = clamp(+qs.get('level') - 1, 0, 11); openIntro(i); if (qs.has('go')) startLevel(i) }
  if (qs.has('endless')) startEndless();
  // test hooks: ?stop freezes the loop; step it by hand
  if (qs.has('stop')) window.__bb = { game, eng, world, step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) step(dt) }, render() { eng.render() }, state, setPlace };
  else requestAnimationFrame(frame);
  window.__bbg = { game, world, state };
}
