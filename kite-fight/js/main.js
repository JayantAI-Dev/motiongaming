// Kite Fight: menus, the road map, the fight HUD, the big screen + phones, and the phone spool.
import * as THREE from 'three';
import { makeRenderer, makeSky, SKIES, qs, isTouch, Q, clamp } from './scene.js?v=1';
import { buildCity } from './city.js?v=1';
import { createGame } from './game.js?v=2';
import { LEVELS, PLACES, DESIGNS, REWARDS, MISSION_TEXT, GOAL_TEXT, loadStars, saveStars, totalStars, unlockedTo, rewardsOwned, designOpen } from './levels.js?v=1';
import { audio } from './audio.js?v=1';
import { makeKeys, makeMotion, makeTouch, buzz, buzzPattern } from './input.js?v=1';
import { createCamera } from './camera.js?v=1';
import { host, join, newCode } from './net.js?v=1';
import { kiteTexture } from './kite.js?v=1';

const $ = id => document.getElementById(id);
const show = id => $(id).classList.remove('hide'), hide = id => $(id).classList.add('hide');
const MODE = location.hash.startsWith('#join') ? 'pad' : location.hash.startsWith('#screen') ? 'screen' : 'solo';
if (isTouch) document.body.classList.add('touch');
const fmt = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

if (MODE === 'pad') padMain(); else screenMain();

// =====================================================================================
// The phone as a spool for a big screen
// =====================================================================================
function padMain() {
  hide('loading'); $('loading').classList.add('done'); show('ctl');
  const code = (location.hash.split('-')[1] || '').toUpperCase(); $('ctlCode').textContent = code;
  const motion = makeMotion();
  let tiltOn = localStorage.getItem('kf-pad-tilt') !== '0', net = null, steer = 0, pull = 0, padSteer = 0, yank = false, lastTap = 0;
  const setTilt = v => { tiltOn = v; localStorage.setItem('kf-pad-tilt', v ? '1' : '0'); $('ctlTilt').textContent = v ? 'Tilt on' : 'Tilt off'; $('ctlPad').classList.toggle('hide', v); $('ctlSteerTxt').textContent = v ? 'Tilt the phone like a wheel to steer' : 'Slide to steer' };
  setTilt(tiltOn);
  const startMotion = async () => { const ok = await motion.start(); $('ctlMotion').classList.add('hide'); return ok };
  if (motion.needPerm()) show('ctlMotion'); else startMotion();
  $('ctlMotion').onclick = () => startMotion();
  $('ctlTilt').onclick = () => { setTilt(!tiltOn); if (tiltOn && motion.needPerm()) startMotion() };
  $('ctlCen').onclick = () => motion.recenter();
  const P = $('cPull');
  P.addEventListener('pointerdown', e => { P.setPointerCapture(e.pointerId); pull = 1; P.classList.add('on'); const n = performance.now(); if (n - lastTap < 280) yank = true; lastTap = n; if (motion.needPerm() && !motion.live()) startMotion() });
  const up = () => { pull = 0; P.classList.remove('on') }; P.addEventListener('pointerup', up); P.addEventListener('pointercancel', up);
  const pad = $('ctlPad'), nub = $('ctlNub');
  pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); mv(e) });
  pad.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') mv(e) });
  const pend = () => { padSteer = 0; nub.style.transform = '' }; pad.addEventListener('pointerup', pend); pad.addEventListener('pointercancel', pend);
  function mv(e) { const r = pad.getBoundingClientRect(), half = r.width * 0.36, dx = clamp((e.clientX - (r.left + r.width / 2)) / half, -1, 1); padSteer = dx; nub.style.transform = `translateX(${dx * half}px)` }
  const stat = t => $('ctlStat').textContent = t;
  stat('Connecting to ' + code + '…');
  join(code).then(n => {
    net = n; stat('Connected. Look at the big screen.');
    n.presence({ name: localStorage.getItem('kf-pad-name') || '' });
    n.on('st', d => {
      $('cPech').textContent = d.pech ? `Pech! ${d.m > 0.3 ? 'You are winning' : d.m < -0.3 ? 'Pull harder' : 'Pull in strokes'}` : d.msg || '';
      P.classList.toggle('hot', !!d.hot);
      if (d.col) document.documentElement.style.setProperty('--me', d.col);
    });
    n.on('buzz', d => { if (d.k === 'cut') buzzPattern([60, 40, 90]); else if (d.k === 'lost') buzz(180); else if (d.k === 'pech') buzz(70); else buzz(25) });
    n.onLost = () => stat('Lost the big screen. Reload to join again.');
  }).catch(e => stat('Could not join: ' + (e.code || e.message || e)));
  setInterval(() => {
    const live = motion.live();
    steer = tiltOn && live ? motion.steer() : padSteer;
    if (tiltOn && live && motion.takeYank()) yank = true;
    $('ctlKite').style.transform = `rotate(${45 + steer * 50}deg)`;
    if (net) { net.emit('in', { s: +steer.toFixed(3), p: pull, y: yank ? 1 : 0 }); yank = false }
  }, 33);
}

// =====================================================================================
// The game screen (solo on a phone or laptop, or the big screen)
// =====================================================================================
function screenMain() {
  const eng = makeRenderer($('view'));
  const { scene, camera, renderer } = eng;
  const sky = makeSky(); scene.add(sky.mesh);
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff', 2); scene.add(sun); scene.add(sun.target);
  sun.castShadow = Q > 0; sun.shadow.mapSize.set(Q === 2 ? 2048 : 1024, Q === 2 ? 2048 : 1024);
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 500 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
  scene.fog = new THREE.FogExp2('#fff', 0.004);
  let city = null, placeKey = null, game = null;
  function setPlace(k) {
    const S = SKIES[k];
    if (placeKey !== k) { if (city) city.dispose(); city = buildCity(scene, k); placeKey = k; game && game.setCity(city) }
    sky.set(k); scene.fog.color.set(S.fog); scene.fog.density = S.fogD;
    hemi.color.set(S.hemiSky); hemi.groundColor.set(S.hemiGround); hemi.intensity = S.hemiI;
    sun.color.set(S.sunLight); sun.intensity = S.sunI;
    const d = new THREE.Vector3(...S.sunDir).normalize();
    // keep the shadow sun above the horizon so the roofs get long, soft shadows
    const ld = d.clone(); ld.y = Math.max(ld.y, 0.28); ld.normalize();
    sun.position.set(0, 0, -50).addScaledVector(ld, 220); sun.target.position.set(0, 0, -50);
    renderer.toneMappingExposure = S.exposure;
    if (eng.bloom) { eng.bloom.strength = k === 'night' ? 0.7 : k === 'dusk' ? 0.42 : 0.3; eng.bloom.threshold = k === 'night' ? 0.6 : 0.85 }
    if (eng.grade) eng.grade.uniforms.uWarm.value = k === 'dusk' ? 0.6 : k === 'dawn' ? 0.3 : 0;
  }
  setPlace('dawn');
  game = createGame(eng, city, (x, z) => city.roofTop(x, z));
  const keys = makeKeys(), motion = makeMotion(), touch = makeTouch($('pad'), $('nub'), $('pullB'));
  const cam = createCamera();
  let ctlMode = localStorage.getItem('kf-ctl') || (isTouch ? 'tilt' : 'normal');
  if (isTouch && ctlMode === 'cam') ctlMode = 'tilt'; if (!isTouch && ctlMode === 'tilt') ctlMode = 'normal';
  let tiltOn = ctlMode === 'tilt';
  const state = { s: 'menu', level: 0, padPeer: null };
  const S = { net: null, peers: [], inputs: new Map(), code: '' };

  // ---------- menu ----------
  function syncChips() { document.querySelectorAll('.chip[data-ctl]').forEach(c => c.classList.toggle('sel', c.dataset.ctl === ctlMode)) }
  document.querySelectorAll('.chip[data-ctl]').forEach(c => c.onclick = () => { ctlMode = c.dataset.ctl; localStorage.setItem('kf-ctl', ctlMode); tiltOn = ctlMode === 'tilt'; syncChips(); audio.unlock(); audio.click(); if (ctlMode === 'tilt') motion.start() });
  syncChips();
  const hideAll = () => ['menu', 'map', 'intro', 'pause', 'over', 'kites', 'sheet', 'hud', 'touchL', 'touchR', 'lobby', 'battleEnd'].forEach(hide);
  function attract() { if (game.mode !== 'attract') { setPlace('dawn'); game.begin('attract', null, { sky: 'dawn' }) } audio.music(true, 'quiet') }
  function openMenu() {
    hideAll(); state.s = 'menu'; show('menu'); attract(); cam.stop(); $('camPip').classList.remove('show');
    const t = totalStars(); $('progTag').innerHTML = t ? `<b>${t}</b> of 36 stars` : 'Uttarayan, Khadia Pol, Ahmedabad';
    $('muteB').textContent = audio.on ? 'Sound on' : 'Sound off';
  }
  $('playB').onclick = () => { audio.unlock(); audio.click(); if (ctlMode === 'tilt') motion.start(); openMap() };
  $('howB').onclick = () => { hideAll(); show('sheet') };
  $('sheetX').onclick = () => openMenu();
  $('muteB').onclick = () => { audio.unlock(); audio.toggle(); $('muteB').textContent = audio.on ? 'Sound on' : 'Sound off' };
  $('hMute').onclick = () => { audio.toggle(); $('hMute').classList.toggle('off', !audio.on) };
  $('screenB').onclick = () => { location.hash = '#screen'; location.reload() };
  $('joinB').onclick = () => { const c = prompt('Code shown on the big screen'); if (c && /^[A-Za-z]{4}$/.test(c.trim())) { location.hash = '#join-' + c.trim().toUpperCase(); location.reload() } };

  // ---------- kites ----------
  let kFrom = 'menu';
  const myDesign = () => { const k = localStorage.getItem('kf-kite'); const d = DESIGNS.find(x => x.key === k); return d && designOpen(d) ? d : DESIGNS[0] };
  function openKites(from) {
    kFrom = from; hideAll(); show('kites');
    const sel = myDesign();
    $('kGrid').innerHTML = '';
    DESIGNS.forEach(d => {
      const open = designOpen(d), b = document.createElement('button'); b.className = 'kopt' + (d === sel ? ' sel' : '') + (open ? '' : ' lock');
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      g.translate(64, 64); g.beginPath(); g.moveTo(0, -60); g.lineTo(52, -6); g.lineTo(0, 60); g.lineTo(-52, -6); g.closePath(); g.clip();
      g.drawImage(kiteTexture(d.key, d.col, d.col2).image, -56, -62, 112, 124);
      b.appendChild(c); b.insertAdjacentHTML('beforeend', `${d.name}<small>${open ? (d === sel ? 'Flying' : 'Tap to fly') : '🔒 ' + d.need + ' stars'}</small>`);
      b.onclick = () => { audio.click(); $('kName').textContent = d.name; $('kLine').textContent = d.line; if (open) { localStorage.setItem('kf-kite', d.key); openKites(kFrom) } };
      $('kGrid').appendChild(b);
    });
    $('kName').textContent = sel.name; $('kLine').textContent = sel.line;
  }
  $('kitesB').onclick = () => openKites('menu'); $('mapKites').onclick = () => openKites('map');
  $('kDone').onclick = () => kFrom === 'map' ? openMap() : openMenu();

  // ---------- road map ----------
  function openMap() {
    hideAll(); state.s = 'map'; show('map'); attract();
    const stars = loadStars(), top = unlockedTo(), own = rewardsOwned();
    $('mapSub').innerHTML = `<em>${totalStars()}</em> of 36 stars`;
    $('parts').innerHTML = `From Ba and Dada: ${Object.entries(REWARDS).map(([k, r]) => `<span class="${own[k] ? 'on' : ''}">${r.name}</span>`).join('')}`;
    const list = $('mapList'), H = 112, PH = 46;
    let y = 30, last = null; const pts = [], heads = [];
    LEVELS.forEach((L, i) => { if (L.place !== last) { heads.push({ y, name: PLACES[L.place].name }); y += PH; last = L.place } pts.push({ x: 50 + Math.sin(i * 1.3) * 24, y: y + 30 }); y += H });
    list.style.height = (y + 20) + 'px';
    let svg = `<svg viewBox="0 0 100 ${y + 20}" preserveAspectRatio="none">`;
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; svg += `<path class="trail ${stars[i] ? 'done' : ''}" d="M${a.x} ${a.y} C${a.x} ${(a.y + b.y) / 2} ${b.x} ${(a.y + b.y) / 2} ${b.x} ${b.y}"/>` }
    svg += '</svg>';
    list.innerHTML = svg + heads.map(h => `<div class="placeHead" style="top:${h.y}px">${h.name}</div>`).join('') + LEVELS.map((L, i) => {
      const s = stars[i] || 0, un = i <= top, cls = s ? 'done' : !un ? 'locked' : i === top ? 'next' : '';
      return `<button class="node ${cls}" data-i="${i}" style="left:${pts[i].x}%;top:${pts[i].y}px"><i><span>${un ? i + 1 : '🔒'}</span></i><b>${L.name}</b><span class="st">${[0, 1, 2].map(k => `<u class="${k < s ? 'on' : ''}">★</u>`).join('')}</span></button>`;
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
  function openIntro(i) {
    hideAll(); state.s = 'intro'; state.level = i; show('intro');
    const L = LEVELS[i], P = PLACES[L.place];
    setPlace(P.sky); if (game.mode !== 'attract') game.begin('attract', null, { sky: P.sky });
    $('inNum').textContent = `Fight ${i + 1} of 12 · ${P.name}`;
    $('inName').textContent = L.name; $('inStory').textContent = L.story;
    $('inMis').innerHTML = `<div><u>★</u>${GOAL_TEXT(L.goal)}</div><div><u>★</u>${MISSION_TEXT(L.mission)}</div><div><u>★</u>Don't lose a kite</div>`;
    $('inCam').innerHTML = ''; $('readyStat').textContent = '';
    const go = $('inGo'); go.disabled = false;
    if (MODE === 'screen') { $('readyStat').textContent = state.padPeer ? 'Phone 1 is your spool.' : 'Join with a phone first, or use the keys.' }
    else if (ctlMode === 'cam') {
      $('inCam').appendChild(cam.preview); go.disabled = true;
      cam.start(t => $('readyStat').textContent = t).then(() => { $('readyStat').textContent = 'Hold up both hands like you hold a kite string.'; go.disabled = false })
        .catch(e => { $('readyStat').textContent = 'Camera did not start (' + (e.message || e) + '). Using the keys.'; ctlMode = 'normal'; syncChips(); go.disabled = false });
    } else if (ctlMode === 'tilt') { $('readyStat').textContent = 'Hold the phone sideways like a spool. Tilt to steer, hold PULL to climb.' }
    else $('readyStat').textContent = isTouch ? 'Slide the pad to steer, hold PULL to climb.' : '← → to steer, Space to pull, Shift for a big tug.';
  }
  $('inBack').onclick = () => openMap();
  $('inGo').onclick = () => { audio.unlock(); audio.click(); if (ctlMode === 'tilt') motion.start(); startLevel(state.level) };

  // ---------- the fight ----------
  let cur = null, hintT = 0, toastT = 0;
  function startLevel(i) {
    const L = LEVELS[i], P = PLACES[L.place];
    hideAll(); state.s = 'play'; state.level = i; show('hud'); hide('scores');
    setPlace(P.sky);
    const own = rewardsOwned();
    const d = myDesign(); document.documentElement.style.setProperty('--me', d.col);
    game.begin('story', L, { sky: P.sky, design: d, bonus: own, onEvent });
    cur = L; state.pechTold = false;
    if (qs.has('auto')) { game.G.me.ai = true; game.G.me.agg = 0.9 }
    $('hName').textContent = L.name;
    if (isTouch && MODE !== 'screen' && ctlMode !== 'cam') { show('touchL'); show('touchR') }
    document.body.classList.toggle('tiltOn', tiltOn && ctlMode === 'tilt');
    $('tiltB').textContent = tiltOn ? 'Tilt on' : 'Tilt off'; $('tiltB').classList.toggle('off', !tiltOn);
    if (ctlMode === 'cam' && MODE !== 'screen') { $('camPip').innerHTML = ''; const c = cam.preview.cloneNode(); $('camPip').appendChild(cam.preview); $('camPip').classList.add('show') }
    $('hMute').classList.toggle('off', !audio.on);
    audio.music(true, P.sky === 'night' ? 'night' : 'day');
    hint(ctlMode === 'tilt' ? 'Hold PULL to climb, tilt to steer' : isTouch ? 'Hold PULL to climb, slide to steer' : 'Hold Space to climb, ← → to steer', 4);
  }
  $('tiltB').onclick = () => { tiltOn = !tiltOn; if (tiltOn) { motion.start(); motion.recenter() } $('tiltB').textContent = tiltOn ? 'Tilt on' : 'Tilt off'; $('tiltB').classList.toggle('off', !tiltOn); document.body.classList.toggle('tiltOn', tiltOn) };
  $('hPause').onclick = () => pause(true);
  function pause(v) { if (state.s !== 'play' && state.s !== 'battle') return; game.G.paused = v; v ? show('pause') : hide('pause'); touch.reset() }
  $('pzGo').onclick = () => pause(false);
  $('pzRe').onclick = () => { hide('pause'); state.s === 'battle' ? startBattle() : startLevel(state.level) };
  $('pzMap').onclick = () => { hide('pause'); openMap() };
  $('pzHome').onclick = () => { hide('pause'); MODE === 'screen' ? openLobby() : openMenu() };
  addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') pause(!game.G.paused) });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true) });

  function big(t, sad = false) { const b = $('big'); b.textContent = t; b.classList.toggle('sad', sad); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on') }
  function toast(t, warn = false, s = 2.4) { const e = $('toast'); e.textContent = t; e.classList.toggle('warn', warn); e.classList.add('on'); toastT = s }
  function hint(t, s = 2.5) { const e = $('hint'); e.textContent = t; e.classList.add('on'); hintT = s }
  function padBuzz(k, kite) {
    if (MODE === 'screen' && S.net && kite && kite.pid) S.net.emit('buzz', { k }, kite.pid);
    else if (MODE === 'screen' && S.net && state.padPeer && kite === game.G.me) S.net.emit('buzz', { k }, state.padPeer);
    else if (MODE !== 'screen' && kite && kite.human) { if (k === 'cut') buzzPattern([60, 40, 90]); else if (k === 'lost') buzz(180); else if (k === 'pech') buzz(70); else buzz(25) }
  }
  function onEvent(type, d) {
    const me = game.G.me;
    if (type === 'pech') {
      const P = d.P, h = P.a.human ? P.a : null;
      audio.pech();
      if (h) { padBuzz('pech', h); if ((h === me && !state.pechTold) || game.mode === 'battle') { state.pechTold = true; toast(`Pech with ${P.b.name}! Pull in short strokes`) } }
      else if (P.a.ally || P.b.ally) toast(`${(P.a.ally ? P.b : P.a).name} is fighting Zoya! Cross his string to help`, true, 3);
    } else if (type === 'cut') {
      const w = d.winner, l = d.loser;
      if (w.human) { audio.cut(); padBuzz('cut', w); big('Kaai po che!'); if (game.mode === 'battle') toast(`${w.name} cut ${l.name}`) }
      else if (l.human) { audio.lost(); padBuzz('lost', l); big(game.mode === 'battle' ? `${l.name}: cut!` : 'Kite cut!', true); if (game.mode === 'story') toast(game.G.kitesLeft > 0 ? `${w.name} shouts "Lapet!" ${game.G.kitesLeft} kite${game.G.kitesLeft > 1 ? 's' : ''} left` : `${w.name} cut your last kite`, true, 3) }
      else if (l.ally) { audio.lost(); big('Zoya\'s kite is cut', true) }
    } else if (type === 'loot') { audio.loot(); padBuzz('tick', d.k); toast(game.mode === 'story' ? `Caught a kite! ${cur.goal.t === 'loot' ? game.G.loots + ' / ' + cur.goal.n : ''}` : `${d.k.name} caught a kite`) }
    else if (type === 'burn') { audio.burn(); hint('Manja too hot! Let go for a moment', 1.6) }
    else if (type === 'low') { audio.warn(); hint('Too low! Pull up', 1.6) }
    else if (type === 'snag') { audio.lost(); padBuzz('lost', d.k); big('Stuck on a roof', true) }
    else if (type === 'relaunch') toast(`Zoya tosses up kite ${4 - game.G.kitesLeft} of 3`)
    else if (type === 'rescue') toast('You took over Zoya\'s pech!')
    else if (type === 'end') showOver(d);
    else if (type === 'battleEnd') showBattleEnd();
  }

  function showOver(d) {
    state.s = 'over'; hide('touchL'); hide('touchR'); touch.reset();
    const i = state.level, L = LEVELS[i];
    if (d.won) { saveStars(i, d.stars); audio.win() }
    show('over');
    $('ovNum').textContent = `Fight ${i + 1} · ${L.name}`;
    $('ovT').textContent = d.won ? (d.stars === 3 ? 'Perfect fight!' : 'You won!') : (d.why || 'Out of kites');
    [...$('ovStars').children].forEach((s, k) => { s.classList.toggle('on', k < d.stars); s.style.animationDelay = (0.25 + k * 0.22) + 's' });
    $('ovGoals').innerHTML = `<div class="goal ${d.won ? 'ok' : ''}">${GOAL_TEXT(L.goal)}</div><div class="goal ${d.won && d.mis ? 'ok' : ''}">${MISSION_TEXT(L.mission)}</div><div class="goal ${d.won && d.clean ? 'ok' : ''}">Don't lose a kite</div>`;
    const G = game.G;
    $('ovStats').innerHTML = `<div><b>${G.cuts}</b><span>Cut</span></div><div><b>${G.loots}</b><span>Caught</span></div><div><b>${fmt(G.clock)}</b><span>Time</span></div><div><b>${G.lost}</b><span>Lost</span></div>`;
    const rw = d.won && L.reward && REWARDS[L.reward];
    $('ovPart').classList.toggle('hide', !rw); if (rw) $('ovPart').innerHTML = `<b>${rw.name}</b>: ${rw.line}`;
    $('ovStory').textContent = d.won ? L.after : 'Zoya winds the string back. "One more try. Pull in short strokes, and keep it high."';
    $('ovNext').classList.toggle('hide', !d.won || i >= LEVELS.length - 1);
    $('ovRe').textContent = d.won ? 'Fly again' : 'Try again';
  }
  $('ovNext').onclick = () => { audio.click(); openIntro(state.level + 1) };
  $('ovRe').onclick = () => { audio.click(); startLevel(state.level) };
  $('ovMap').onclick = () => { audio.click(); openMap() };

  // ---------- inputs each frame ----------
  function soloInput() {
    const k = keys.read();
    let steer = k.steer, pull = k.pull, yank = k.yank;
    if (isTouch && MODE !== 'screen') {
      const t = touch.read();
      if (tiltOn && motion.live()) steer = motion.steer(); else if (t.steer) steer = t.steer;
      pull = Math.max(pull, t.pull); yank = yank || t.yank || (tiltOn && motion.live() && t.pull > 0 && motion.takeYank());
    }
    if (ctlMode === 'cam' && MODE !== 'screen') { const c = cam.read(); if (c && !k.any) { steer = c.steer; pull = c.pull; yank = c.yank } }
    if (MODE === 'screen' && state.padPeer) { const p = S.inputs.get(state.padPeer); if (p && !k.any) { steer = p.s; pull = p.p; yank = p.y; p.y = 0 } }
    return { steer, pull, yank };
  }

  // ---------- big screen ----------
  function openLobby() {
    hideAll(); state.s = 'lobby'; show('lobby'); attract();
    const url = location.href.split('#')[0].split('?')[0]; $('joinUrl').textContent = url.replace(/^https?:\/\//, '') + '#join-' + S.code;
    renderPeers();
  }
  const PCOL = ['#ff4d6d', '#3ec5ff', '#ffd23f', '#7cf29a'];
  function renderPeers() {
    const ps = S.peers;
    $('lobbyPlayers').innerHTML = ps.map((p, i) => `<span><i style="background:${PCOL[i]}"></i>Phone ${i + 1}</span>`).join('');
    $('lobbyStatus').textContent = ps.length ? `${ps.length} phone${ps.length > 1 ? 's' : ''} ready.` : 'Waiting for phones…';
    $('lobbyBattle').disabled = !ps.length; $('lobbyStory').disabled = !ps.length;
    state.padPeer = ps[0] ? ps[0].id : null;
  }
  async function screenSetup() {
    S.code = qs.get('code') || newCode(); $('codeOut').textContent = S.code;
    openLobby();
    try {
      S.net = await host(S.code);
      S.net.onPeers(ps => { S.peers = ps.slice(0, 4); renderPeers() });
      S.net.on('in', (d, id) => S.inputs.set(id, d));
      renderPeers();
    } catch (e) { $('lobbyStatus').textContent = 'Could not open a room (' + (e.code || e) + '). Reload to try again.' }
    setInterval(() => {
      if (!S.net) return;
      for (const k of game.kites) {
        const id = k.pid || (k === game.G.me && game.mode === 'story' ? state.padPeer : null);
        if (!id) continue;
        S.net.emit('st', { pech: !!k.pech, m: k.pech ? (k.pech.a === k ? k.pech.m : -k.pech.m) : 0, hot: k.burn > 0 || k.heat > 0.75, col: k.col }, id);
      }
    }, 120);
  }
  $('lobbyX').onclick = () => { location.hash = ''; location.reload() };
  $('lobbyStory').onclick = () => { audio.unlock(); openMap() };
  $('lobbyBattle').onclick = () => { audio.unlock(); startBattle() };
  let battlePlace = 2;
  function startBattle() {
    hideAll(); state.s = 'battle'; show('hud'); show('scores');
    const P = PLACES[battlePlace % 4]; battlePlace++;
    setPlace(P.sky);
    const players = S.peers.map((p, i) => ({ id: p.id, name: 'Phone ' + (i + 1) }));
    game.begin('battle', { wind: 0.5, gust: 0.3, lanterns: P.sky === 'night' }, { sky: P.sky, players, onEvent, duration: qs.has('short') ? 40 : 180 });
    $('hName').textContent = 'Sky battle'; audio.music(true, P.sky === 'night' ? 'night' : 'day');
    hint('Cross strings to fight. Most cuts in 3 minutes wins', 4);
  }
  function showBattleEnd() {
    state.s = 'battleEnd'; show('battleEnd'); audio.win();
    const ps = game.kites.filter(k => k.human).sort((a, b) => b.score - a.score);
    const best = ps[0];
    $('beT').textContent = ps.length > 1 && ps[1].score === best.score ? 'A tie in the sky!' : `${best.name} wins!`;
    $('beStats').innerHTML = ps.map(k => `<div><b style="color:${k.col}">${Math.floor(k.score)}</b><span>${k.name}</span></div>`).join('');
  }
  $('beAgain').onclick = () => startBattle();
  $('beLobby').onclick = () => openLobby();
  $('beHome').onclick = () => { location.hash = ''; location.reload() };

  // ---------- HUD ----------
  const tagEls = new Map(), arrows = [];
  function hud(dt) {
    const G = game.G, me = G.me;
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on') }
    if (hintT > 0) { hintT -= dt; if (hintT <= 0) $('hint').classList.remove('on') }
    const playing = state.s === 'play' || state.s === 'battle';
    // name tags
    const want = new Set();
    const pr = $('pech').classList.contains('on') ? $('pech').getBoundingClientRect() : null, mr = $('hMis').getBoundingClientRect();
    const topBand = Math.max(mr.bottom, pr && pr.top < innerHeight / 2 ? pr.bottom : 0) + 24;
    if (playing) for (const k of game.kites) {
      if (k.state === 'cut' || !k.name) continue;
      const s = game.toScreen(k.mesh.position); if (s.behind || s.x < -40 || s.x > innerWidth + 40) continue;
      let el = tagEls.get(k); if (!el) { el = document.createElement('div'); el.className = 'tag' + (k === me ? ' me' : ''); $('tags').appendChild(el); tagEls.set(k, el) }
      el.textContent = k === me ? 'You' : k.name; el.style.left = s.x + 'px';
      // above the kite, or below it when that would sit on the bars at the top of the screen
      let ty = s.y - 14 * k.mesh.scale.x - 6; if (ty < topBand) ty = s.y + 14 * k.mesh.scale.x + 26; el.style.top = ty + 'px';
      if (k.human && game.mode === 'battle') el.style.borderColor = k.col, el.style.background = k.col + '66';
      want.add(k);
    }
    for (const [k, el] of tagEls) if (!want.has(k)) { el.remove(); tagEls.delete(k) }
    // arrows to cut kites you can catch, when off screen
    let ai = 0;
    if (playing) for (const l of game.loose) {
      if (!l.lootable) continue;
      const s = game.toScreen(l.m.position), m = 40;
      if (!s.behind && s.x > m && s.x < innerWidth - m && s.y > m && s.y < innerHeight - m) continue;
      let a = arrows[ai]; if (!a) { a = document.createElement('div'); a.className = 'arrow'; $('tags').appendChild(a); arrows.push(a) }
      const x = clamp(s.behind ? innerWidth - s.x : s.x, m, innerWidth - m), y = clamp(s.behind ? m : s.y, m, innerHeight - m);
      a.style.left = x + 'px'; a.style.top = y + 'px'; a.style.display = '';
      a.textContent = y <= m + 1 ? '▲' : y >= innerHeight - m - 1 ? '▼' : x <= m + 1 ? '◀' : '▶'; ai++;
    }
    for (let i = ai; i < arrows.length; i++) arrows[i].style.display = 'none';
    if (!playing) return;
    // wind
    $('wind').textContent = `Wind ${G.wind < 0 ? '◀' : '▶'} ${Math.abs(G.wind) < 0.25 ? 'light' : Math.abs(G.wind) < 0.6 ? 'steady' : 'strong'}`;
    if (game.mode === 'story') {
      $('hKites').innerHTML = [0, 1, 2].map(i => `<u class="${i < G.kitesLeft ? '' : 'off'}"></u>`).join('');
      const g = cur.goal, have = g.t === 'loot' ? G.loots : g.t === 'boss' ? G.bossCuts : G.cuts;
      $('hGoal').innerHTML = `${have} / ${g.n}<small>${g.t === 'loot' ? 'caught' : g.t === 'boss' ? 'Kaali Cheel cut' : 'cut'}</small>`;
      const m = game.missionNow(), mt = MISSION_TEXT(cur.mission);
      const extra = cur.mission.t === 'time' ? ` · ${fmt(m.v)}` : cur.mission.t === 'high' ? ` · ${Math.floor(m.v)}s` : cur.mission.t === 'loot' || cur.mission.t === 'cut' ? ` · ${m.v}/${cur.mission.n}` : '';
      const e = $('hMisT'); e.textContent = (m.ok ? '★ ' : '') + mt + extra; e.className = m.ok ? 'ok' : m.fail ? 'fail' : '';
    } else {
      $('hKites').innerHTML = ''; $('hGoal').innerHTML = `<span id="bTime">${fmt(G.duration - G.clock)}</span>`;
      $('hMisT').textContent = 'Most cuts wins';
      $('scores').innerHTML = game.kites.filter(k => k.human).map(k => `<div><i style="background:${k.col}"></i>${k.name} ${Math.floor(k.score)}</div>`).join('');
    }
    // pech meter for the player (story) or the first phone in a pech (battle)
    const pk = game.mode === 'story' ? (me && me.pech ? me : null) : game.kites.find(k => k.human && k.pech);
    $('pech').classList.toggle('on', !!pk);
    if (pk) {
      const P = pk.pech, m = P.a === pk ? P.m : -P.m;
      $('pKnot').style.left = (50 + clamp(m, -1, 1) * 50) + '%';
      $('pLab').innerHTML = `Pech · <em>${pk === me ? 'you' : pk.name}</em> vs ${(P.a === pk ? P.b : P.a).name}`;
      $('pHeatI').style.width = (pk.heat * 100) + '%';
      const h = $('pHint'); h.className = pk.burn > 0 ? 'hot' : '';
      h.textContent = pk.burn > 0 ? 'Too hot! Let go…' : pk.heat > 0.7 ? 'Manja heating up, ease off' : m > 0.4 ? 'Almost! Keep pulling' : 'Pull in short strokes';
      $('pullB').classList.toggle('hot', pk.burn > 0 || pk.heat > 0.75);
    } else $('pullB').classList.remove('hot');
  }

  // ---------- loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    tick(dt);
    if (!qs.has('stop')) requestAnimationFrame(frame);
  }
  function tick(dt, draw = true) {
    const G = game.G;
    if (game.mode === 'story' && G.me && !G.me.ai && state.s === 'play') {
      const i = soloInput(); G.me.steer = i.steer; G.me.pull = i.pull; G.me.yank = !!i.yank;
      if (G.me.pech && i.pull > 0.5 && Math.random() < dt * 6) audio.tick(G.me.pech.m * 0.5 + 0.5);
    }
    if (game.mode === 'battle') for (const k of game.kites) if (k.pid) { const p = S.inputs.get(k.pid); if (p) { k.steer = p.s; k.pull = p.p; k.yank = !!p.y; p.y = 0 } else { k.steer = 0; k.pull = 0.4 } }
    game.step(dt);
    if (draw) { hud(dt); eng.render() }
  }

  // ---------- go ----------
  window.__kf = { game, eng, setPlace, openIntro, startLevel, openMap, openMenu, startBattle, tick, S, state, step(n = 1, dt = 1 / 30) { for (let i = 0; i < n; i++) tick(dt, false); hud(dt); eng.render() } };
  requestAnimationFrame(() => {
    $('loading').classList.add('done'); setTimeout(() => hide('loading'), 700);
    if (MODE === 'screen') screenSetup(); else openMenu();
    if (qs.has('level')) startLevel(+qs.get('level'));
    if (!qs.has('stop')) requestAnimationFrame(frame); else tick(0.016);
  });
}
