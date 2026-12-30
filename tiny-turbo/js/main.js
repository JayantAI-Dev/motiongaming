// Tiny Turbo: race a little RC car through the house. Home, road map, races, results,
// the big screen with phones as controllers, and the phone controller page.
import * as THREE from 'three';
import { makeRenderer, qs, isTouch, Q, clamp, lerp } from './scene.js?v=7';
import { buildTrack } from './track.js?v=7';
import { buildPlace } from './places.js?v=7';
import { makeRace, PCOLS, TOP } from './race.js?v=7';
import { makeFx } from './fx.js?v=7';
import { makeTilt } from './tilt.js?v=7';
import { createCamera, loadTracker } from './camera.js?v=7';
import { audio } from './audio.js?v=7';
import { LEVELS, PLACES, RIVALS, CARS, battBank, addBatts, carUnlocked, selectedCar, selectCar, cleanName, nickOf, carName, setCarName, missionText, missionState, loadStars, saveStars, unlocked, parts as partsOf, timeTarget } from './levels.js?v=7';
import { makePlayerCar } from './car.js?v=7';
import * as net from './net.js?v=7';

const $ = id => document.getElementById(id);
const show = (el, on = true) => (typeof el === 'string' ? $(el) : el).classList.toggle('hide', !on);
if (isTouch) document.body.classList.add('touch');
const MODE = location.hash.startsWith('#join') ? 'pad' : location.hash.startsWith('#screen') ? 'screen' : 'solo';
const HEX = c => '#' + new THREE.Color(c).getHexString();
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const sup = n => `${n}<sup>${ord(n).slice(String(n).length)}</sup>`;
const STYLE = {
  living: { barrier: [0x5fe0c8, 0xf4f7f6], ramp: 'books' },
  kitchen: { barrier: [0xff8a7a, 0xf4f7f6], ramp: 'cardboard' },
  yard: { barrier: [0xffd34d, 0xf4f7f6], ramp: 'planks' },
  roof: { barrier: [0x9d7bff, 0xf4f7f6], ramp: 'bricks' },
};

if (MODE === 'pad') runPad(); else runGame();

// ======================================================================= phone controller page
function runPad() {
  document.body.classList.add('pad');
  show('loading', false); $('loading').classList.add('done'); show('ctl');
  const code = (location.hash.split('-')[1] || '').toUpperCase(); $('ctlCode').textContent = code;
  const tilt = makeTilt(); let tiltOn = localStorage.getItem('tt-pad-tilt') !== '0', link = null;
  const inp = { s: 0, d: 0, b: 0, k: 0 }; let left = false, right = false;
  const setTiltUI = () => { $('ctlTilt').textContent = tiltOn ? 'Tilt on' : 'Tilt off'; show('ctlWheel', tiltOn); show('ctlArrows', !tiltOn) };
  setTiltUI();
  document.addEventListener('pointerdown', () => { tilt.start(); audio.unlock() }, { once: true });
  $('ctlTilt').onclick = () => { tiltOn = !tiltOn; localStorage.setItem('tt-pad-tilt', tiltOn ? '1' : '0'); setTiltUI(); tilt.start(); tilt.recenter() };
  $('ctlCen').onclick = () => tilt.recenter();
  const hold = (id, on, off) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('on'); on() }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { b.classList.remove('on'); off() }) };
  hold('cDrift', () => inp.d = 1, () => inp.d = 0);
  hold('cBrake', () => inp.k = 1, () => inp.k = 0);
  hold('cBoost', () => { inp.b++; navigator.vibrate && navigator.vibrate(20) }, () => {});
  hold('cL', () => left = true, () => left = false);
  hold('cR', () => right = true, () => right = false);
  setInterval(() => {
    if (tiltOn) { const r = tilt.read(); inp.s = +clamp(r.bank * 1.1, -1, 1).toFixed(3) } else inp.s = (right ? 1 : 0) - (left ? 1 : 0);
    $('ctlWheel').style.transform = `rotate(${inp.s * 90}deg)`;
    if (link) link.emit('in', inp);
  }, 40);
  // pick a car from the ones the big screen has unlocked, and name it
  let carsOk = ['chhotu'], csI = 0, greeted = false, myIdx = 0;
  const myCar = () => { const id = localStorage.getItem('tt-pad-car'); return carsOk.includes(id) ? id : carsOk[0] };
  const sendMe = () => { if (link) link.emit('me', { car: myCar(), name: nickOf(myCar()) }) };
  const renderSetup = () => {
    const c = CARS[csI], ok = carsOk.includes(c.id);
    $('csCar').textContent = c.name; $('csSw').style.background = $('csSw').style.color = HEX(c.color);
    $('csDots').innerHTML = CARS.map((q, i) => `<i class="${i === csI ? 'on' : ''} ${carsOk.includes(q.id) ? '' : 'lock'}"></i>`).join('');
    $('csSub').textContent = ok ? c.line : `🔒 Unlocks at ${c.need} batteries`;
    $('csName').value = nickOf(c.id); $('csName').placeholder = `Name ${c.name}…`; $('csName').disabled = !ok;
    $('csGo').disabled = !ok; $('csGo').textContent = ok ? 'Ready' : 'Locked';
  };
  const openSetup = () => { csI = Math.max(0, CARS.findIndex(c => c.id === myCar())); renderSetup(); show('ctlSetup') };
  $('csPrev').onclick = () => { csI = (csI + CARS.length - 1) % CARS.length; renderSetup() };
  $('csNext').onclick = () => { csI = (csI + 1) % CARS.length; renderSetup() };
  $('csName').addEventListener('keydown', e => { if (e.key === 'Enter') $('csName').blur() });
  $('csGo').onclick = () => {
    const c = CARS[csI]; if (!carsOk.includes(c.id)) return;
    localStorage.setItem('tt-pad-car', c.id); setCarName(c.id, $('csName').value);
    $('csName').blur(); show('ctlSetup', false); sendMe(); navigator.vibrate && navigator.vibrate(20);
  };
  $('ctlCar').onclick = openSetup;
  window.__ttPad = { openSetup, setCars: ids => { carsOk = ids } };
  const connect = () => {
    $('ctlStat').textContent = 'Connecting to ' + code + '…';
    net.join(code).then(l => {
      link = l; $('ctlStat').textContent = 'Connected. Watch the big screen.';
      l.presence({ name: 'Phone' });
      l.on('hello', d => {
        myIdx = d.idx; if (Array.isArray(d.cars) && d.cars.length) carsOk = CARS.map(c => c.id).filter(id => d.cars.includes(id));
        const nm = cleanName(d.label) || 'car ' + (d.idx + 1);
        $('ctlStat').innerHTML = `You are <b style="color:${d.color}">${nm}</b>`; $('ctlWheel').style.borderColor = d.color;
        if (d.car !== myCar() || cleanName(d.nick) !== nickOf(myCar())) sendMe();
        if (!greeted) { greeted = true; openSetup() } else if (!$('ctlSetup').classList.contains('hide')) renderSetup();
      });
      l.on('buzz', d => { navigator.vibrate && navigator.vibrate(d.ms || 15) });
      l.on('hud', d => { $('ctlPlace').innerHTML = d.place ? `${ord(d.place)} · lap ${d.lap}` : ''; $('ctlBattsP').textContent = '🔋'.repeat(d.charge || 0) || 'no boosts' });
      l.onLost = () => { link = null; $('ctlStat').textContent = 'Lost the screen. Reconnecting…'; setTimeout(connect, 1500) };
    }).catch(e => { $('ctlStat').textContent = 'Could not join: ' + (e.code || e.message || e) + '. Retrying…'; setTimeout(connect, 3000) });
  };
  connect();
}

// ======================================================================= the game
function runGame() {
  const Rn = makeRenderer($('view')), { scene, camera, renderer } = Rn;
  const fx = makeFx(scene);
  let stars = loadStars();
  const G = { state: 'menu', li: 0, place: null, track: null, race: null, placeId: null, paused: false, t: 0, camMode: 'chase', attract: false, firstPart: null };
  let ctl = localStorage.getItem('tt-ctl') || (isTouch ? 'tilt' : 'normal');
  if (isTouch && ctl === 'cam') ctl = 'tilt'; if (!isTouch && ctl === 'tilt') ctl = 'normal';
  let tiltOn = ctl === 'tilt';
  const tilt = makeTilt(), cam = createCamera();
  const remotes = new Map(); // peer id -> {idx, inp:{s,d,b,k}, lastB}

  // ---- building a race
  function clearWorld() {
    if (G.race) { scene.remove(G.race.group); G.race = null }
    if (G.track) { scene.remove(G.track.group); G.track = null }
    if (G.place) { scene.remove(G.place.group); G.place.dispose(); G.place = null }
    fx.clear();
  }
  function build(li, humans, opts = {}) {
    clearWorld();
    const L0 = LEVELS[li], L = Object.assign({}, L0, opts.laps ? { laps: opts.laps } : {});
    const tr = buildTrack(L, STYLE[L.place]); scene.add(tr.group); G.track = tr;
    const pl = buildPlace(L.place, tr, L); scene.add(pl.group); G.place = pl; G.placeId = L.place;
    scene.background = new THREE.Color(pl.bg);
    scene.fog = pl.look.fog ? new THREE.Fog(pl.look.fog[0], pl.look.fog[1], pl.look.fog[2]) : null;
    renderer.toneMappingExposure = pl.look.exposure; scene.environmentIntensity = pl.look.envI;
    if (Rn.grade) Rn.grade.uniforms.uWarm.value = pl.look.warm;
    const sm = Q === 2 ? 2048 : 1024; pl.rig.sun.shadow.mapSize.set(sm, sm);
    L.m = Object.assign({}, L0.m); if (L.m.k === 'time') L.m.n = timeTarget(tr.path.L, L.laps);
    G.L = L; G.li = li;
    const race = makeRace(scene, tr, L, humans, humans.length === 1 ? partsOf(stars) : {}, events);
    G.race = race;
    if (humans.length > 1) for (const c of race.cars) if (c.human) c.model.group.add(nameTag(c.name, c.color));
    buildMini();
    return race;
  }

  // a floating name over each phone player's car on the big screen
  function nameTag(txt, col) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d');
    x.font = '900 italic 64px system-ui, -apple-system, Segoe UI, sans-serif'; const w = Math.min(500, x.measureText(txt).width + 70);
    x.fillStyle = 'rgba(6,18,20,.78)'; x.beginPath(); x.roundRect(256 - w / 2, 14, w, 92, 46); x.fill();
    x.strokeStyle = HEX(col); x.lineWidth = 7; x.stroke();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 256, 62);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, toneMapped: false, transparent: true }));
    sp.scale.set(1.9, 0.48, 1); sp.position.y = 1.35; sp.renderOrder = 10; return sp;
  }

  // ---- race events: sounds, particles, toasts, phone buzz
  const isMine = c => c.human;
  const events = {
    go() { audio.beep(true); count('GO!') },
    batt(c, b) { if (isMine(c)) { audio.batt(); buzz(c, 15) } fx.sparks({ x: b.x, y: b.y + 0.5, z: b.z }, 14, 0x8ffff0, 2.2, 0.14, 0.5) },
    boost(c) { if (isMine(c)) { audio.boost(); buzz(c, 40) } },
    pad(c) { if (isMine(c)) audio.pad() },
    spark(c) { if (isMine(c)) audio.spark() },
    miniBoost(c) { if (isMine(c)) { audio.pad(); buzz(c, 20) } },
    hit(c, v, p) { if (isMine(c)) { audio.hit(v); buzz(c, 30); } fx.sparks(p, 8, 0xffffff, 2, 0.08, 0.35) },
    bump(a, b, v) { if (a.human || b.human) audio.hit(v * 0.5) },
    launch(c) { if (isMine(c)) audio.pad() },
    land(c, air) { if (isMine(c)) { audio.land(); buzz(c, 25); if (air > 0.3) toast(`Jump! ${air.toFixed(1)} s`, 900) } fx.puff({ x: c.x, y: c.y, z: c.z }, 6, G.placeId === 'yard' ? 0x8a7a5a : 0xd8d0c4, 0.5, 1.2, 0.6, 0.35) },
    surface(c, kind) { if (Math.random() < 0.5) { const back = { x: c.x - Math.sin(c.a) * 0.4, y: c.y + 0.05, z: c.z - Math.cos(c.a) * 0.4 }; kind === 'flour' ? fx.puff(back, 1, 0xf8f6f0, 0.6, 0.8, 0.9, 0.55) : fx.puff(back, 1, 0xcfe8ff, 0.25, 1.4, 0.4, 0.45) } },
    lap(c) { if (isMine(c)) { audio.lap(); if (c.lap === G.L.laps - 1) toast(G.humans() > 1 ? `${c.name}: final lap!` : 'Final lap!'); else toast(`Lap ${c.lap + 1}`) } },
    finish(c) { if (isMine(c)) { audio.finish(c.place); buzz(c, 80); toast(G.humans() > 1 ? `${c.name} finishes ${ord(c.place)}` : `You finished ${ord(c.place)}!`, 2600) } },
    respawn(c) { if (isMine(c)) toast('Back on the track') },
    allDone() { const R = G.race; setTimeout(() => { if (G.state === 'race' && G.race === R) endRace() }, 2200) },
  };
  G.humans = () => G.race ? G.race.cars.filter(c => c.human).length : 0;
  function buzz(c, ms) {
    if (c.hid == null) return;
    if (MODE === 'screen') { for (const [id, r] of remotes) if (r.idx === c.hid && link) link.emit('buzz', { ms }, id) }
    else if (isTouch && navigator.vibrate) navigator.vibrate(ms);
  }

  // ---- local input
  const keys = {};
  let tSteer = 0, tDrift = false, tBoostN = 0, lastBoostN = 0, kBoost = false;
  addEventListener('keydown', e => {
    if (e.repeat && (e.key === 'Shift' || e.key === 'x' || e.key === 'X')) return;
    keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = true;
    if (e.key === ' ') e.preventDefault();
    if ((e.key === 'Escape' || e.key === 'p') && G.state === 'race') togglePause();
    if (e.key === 'r' && G.state === 'race' && G.race) { const c = G.race.cars.find(c => c.human); c && G.race.respawn(c) }
  });
  addEventListener('keyup', e => { keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false });
  const hold = (id, on, off) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); on() }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { b.classList.remove('on'); off() }) };
  // the round steering pad (left thumb): the knob slides left and right; gentle near the middle
  {
    const pad = $('pad'), nub = $('nub'), sp = k => pad.querySelector('.p' + k);
    let pid = null;
    const set = dx => {
      const x = clamp(dx, -1, 1), R = pad.clientWidth / 2 - nub.clientWidth / 2 - 6;
      nub.style.transform = `translateX(${x * R}px)`;
      const a = Math.max(0, Math.abs(x) - 0.1) / 0.75;
      tSteer = Math.sign(x) * Math.min(1, Math.pow(a, 1.35));
      sp('l').classList.toggle('on', tSteer < -0.05); sp('r').classList.toggle('on', tSteer > 0.05);
    };
    const at = e => { const b = pad.getBoundingClientRect(), h = b.width / 2; set((e.clientX - b.left - h) / (h * 0.78)) };
    pad.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); pid = e.pointerId; try { pad.setPointerCapture(pid) } catch (er) {} nub.classList.remove('back'); at(e) });
    pad.addEventListener('pointermove', e => { if (e.pointerId === pid) at(e) });
    const up = e => { if (e.pointerId !== pid) return; pid = null; nub.classList.add('back'); set(0) };
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  }
  hold('fDrift', () => tDrift = true, () => tDrift = false);
  hold('fBoost', () => { tBoostN++; navigator.vibrate && navigator.vibrate(15) }, () => {});
  $('tiltB').onclick = () => { tiltOn = !tiltOn; localStorage.setItem('tt-tilt', tiltOn ? '1' : '0'); setTiltUI(); if (tiltOn) { tilt.start(); tilt.recenter() } };
  function setTiltUI() { $('tiltB').textContent = tiltOn ? 'Tilt on' : 'Tilt off'; $('tiltB').classList.toggle('off', !tiltOn); document.body.classList.toggle('tiltOn', tiltOn) }
  function localInput(c) {
    const i = c.input;
    let s = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
    if (isTouch && !tiltOn) s = tSteer;
    if (isTouch && tiltOn && tilt.live()) s = clamp(tilt.read().bank * 1.1, -1, 1);
    let camBoost = false;
    if (ctl === 'cam' && cam.live()) { const r = cam.read(); if (!s) s = r.steer; camBoost = r.boost }
    i.steer = s;
    i.brake = !!(keys.ArrowDown || keys.s);
    i.drift = !!(keys[' '] || tDrift);
    const kb = !!(keys.Shift || keys.x || keys.b) || camBoost;
    i.boost = (kb && !kBoost) || tBoostN !== lastBoostN; kBoost = kb; lastBoostN = tBoostN;
    // with the camera, no hand means coast
    i.throttle = ctl === 'cam' && cam.st.on && !cam.live() && !s ? 0 : 1;
  }

  // ---- big screen + phones
  let link = null, code = null;
  async function openRoom() {
    code = net.newCode(); $('codeOut').textContent = code;
    const url = location.href.split('#')[0].split('?')[0]; $('joinUrl').textContent = url.replace(/^https?:\/\//, '') + '#join-' + code;
    show('lobby'); show('menu', false);
    try {
      link = await net.host(code);
      $('lobbyStatus').textContent = 'Room open. Join with up to four phones.';
      link.onPeers(syncPeers);
      link.on('in', (d, id) => { const r = remotes.get(id); if (r) r.inp = d });
      link.on('me', (d, id) => {
        const r = remotes.get(id); if (!r || !d) return;
        const c = CARS.find(q => q.id === d.car); r.car = c && carUnlocked(c) ? c.id : 'chhotu'; r.nick = cleanName(d.name);
        helloAll(); renderLobby(); if (G.state === 'intro') renderGrid();
      });
      renderLobby();
    } catch (e) { $('lobbyStatus').textContent = 'Could not open a room (' + (e.code || e.message || e) + '). Check your connection and try again.' }
  }
  function syncPeers(peers) {
    const ids = peers.map(p => p.id);
    let changed = false;
    for (const [id, r] of remotes) if (!ids.includes(id)) { remotes.delete(id); changed = true; toast(`${rLabel(r)} left`) }
    for (const id of ids) if (!remotes.has(id)) {
      const used = [...remotes.values()].map(r => r.idx); let idx = [0, 1, 2, 3].find(i => !used.includes(i)); if (idx == null) continue;
      remotes.set(id, { idx, inp: { s: 0, d: 0, b: 0, k: 0 }, lastB: 0, car: 'chhotu', nick: '' }); changed = true;
      toast(`Car ${idx + 1} joined`);
    }
    if (changed) helloAll();
    renderLobby();
  }
  // each phone drives a car from this screen's garage, with a name it chose; two of the same car get different paint
  const rList = () => [...remotes.values()].sort((a, b) => a.idx - b.idx);
  const rDef = r => CARS.find(c => c.id === r.car) || CARS[0];
  function rColor(r) {
    const used = [];
    for (const q of rList()) {
      let col = rDef(q).color; if (used.includes(col)) col = [q.idx, 0, 1, 2, 3].map(i => PCOLS[i]).find(c => !used.includes(c));
      used.push(col); if (q === r) return col;
    }
    return PCOLS[r.idx];
  }
  function rLabel(r) {
    if (r.nick) return r.nick;
    const d = rDef(r); return rList().filter(q => !q.nick && q.car === r.car).length > 1 ? `${d.name} ${r.idx + 1}` : d.name;
  }
  const tag = (col, txt) => `<span><i style="background:${HEX(col)}"></i>${txt}</span>`;
  function helloAll() {
    if (!link) return; const cars = CARS.filter(carUnlocked).map(c => c.id);
    for (const [id, r] of remotes) link.emit('hello', { idx: r.idx, color: HEX(rColor(r)), cars, car: r.car, nick: r.nick, label: rLabel(r) }, id);
  }
  function renderLobby() {
    const ps = rList();
    $('lobbyPlayers').innerHTML = ps.map(p => tag(rColor(p), rLabel(p))).join('');
    $('lobbyGo').disabled = !link || !ps.length; $('lobbyStatus').textContent = ps.length ? `${ps.length} phone${ps.length > 1 ? 's' : ''} ready. Open the map when everyone is in.` : 'Room open. Join with up to four phones.';
  }
  function remoteInput(c) {
    for (const [, r] of remotes) if (r.idx === c.hid) {
      const d = r.inp; c.input.steer = clamp(+d.s || 0, -1, 1); c.input.drift = !!d.d; c.input.brake = !!d.k;
      c.input.boost = (d.b | 0) !== r.lastB; r.lastB = d.b | 0;
    }
  }

  // ---- HUD helpers
  let toastT = 0;
  function toast(t, ms = 1800, warn = false) { const e = $('toast'); e.textContent = t; e.classList.add('on'); e.classList.toggle('warn', warn); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms) }
  function hint(t) { const e = $('hint'); e.textContent = t || ''; e.classList.toggle('on', !!t) }
  function count(t) { const e = $('count'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on') }
  let miniPts = null;
  function buildMini() {
    const P = G.track.path; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < P.N; i++) { x0 = Math.min(x0, P.X[i]); x1 = Math.max(x1, P.X[i]); z0 = Math.min(z0, P.Z[i]); z1 = Math.max(z1, P.Z[i]) }
    const sc = Math.min(120 / (x1 - x0), 84 / (z1 - z0));
    // seen from the south (positive z) looking north: screen x = -world x? keep a plain top view with x right, z down
    const mx = x => (x - x0) * sc + (120 - (x1 - x0) * sc) / 2, mz = z => (z - z0) * sc + (84 - (z1 - z0) * sc) / 2;
    let d = ''; for (let i = 0; i < P.N; i += 3) d += (i ? 'L' : 'M') + mx(P.X[i]).toFixed(1) + ' ' + mz(P.Z[i]).toFixed(1); d += 'Z';
    const s0 = P.at(0);
    $('mini').innerHTML = `<svg viewBox="0 0 120 84"><path d="${d}" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="7" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.4" stroke-linejoin="round"/><rect x="${mx(s0.x) - 1.5}" y="${mz(s0.z) - 4}" width="3" height="8" fill="#fff" transform="rotate(${-Math.atan2(s0.tx, s0.tz) * 180 / Math.PI} ${mx(s0.x)} ${mz(s0.z)})"/><g id="miniDots"></g></svg>`;
    miniPts = { mx, mz };
  }
  let hudT = 0;
  function hudTick(dt) {
    hudT += dt; if (hudT < 0.1 || !G.race) return; hudT = 0;
    const R = G.race, hs = R.cars.filter(c => c.human), me = hs[0];
    // minimap dots
    const dots = R.cars.slice().sort((a, b) => a.human - b.human).map(c => `<circle cx="${miniPts.mx(c.x).toFixed(1)}" cy="${miniPts.mz(c.z).toFixed(1)}" r="${c.human ? 4 : 2.8}" fill="${HEX(c.color)}" stroke="${c.human ? '#fff' : 'rgba(0,0,0,.5)'}" stroke-width="${c.human ? 1.4 : 0.8}"/>`).join('');
    const md = $('miniDots'); if (md) md.innerHTML = dots;
    if (G.state !== 'race' || !me) return;
    const n = R.cars.length;
    if (hs.length === 1) {
      $('hPlace').innerHTML = `${sup(me.place)}<small>of ${n}</small>`;
      const lap = Math.min(G.L.laps, me.lap + 1), t = Math.max(0, R.t);
      $('hLap').innerHTML = `Lap ${lap}/${G.L.laps}<span>${fmt(t)}</span>`;
      $('plist').innerHTML = '';
      const ms = missionState(G.L.m, me.st), e = $('hMisT');
      e.textContent = `${missionText(G.L.m)} · ${ms.txt}`; e.className = ms.fail ? 'fail' : (ms.done && !['clean', 'time'].includes(G.L.m.k)) ? 'ok' : '';
      if ($('fCharge')) $('fCharge').textContent = '▮'.repeat(me.charge) || '–';
      $('batts').innerHTML = Array.from({ length: me.maxCharge }, (_, k) => `<u class="${k < me.charge ? 'on' : ''}"></u>`).join('') + (ctl === 'cam' ? '<small>Raise your hand high to boost</small>' : '<small>Shift to boost · Space to drift</small>');
      if (me.wrongT > 0.8) toast('Wrong way!', 900, true);
    } else {
      $('hPlace').innerHTML = `Lap ${Math.min(G.L.laps, Math.max(...hs.map(c => c.lap)) + 1)}<small>of ${G.L.laps}</small>`; $('hLap').innerHTML = `<span style="margin:0">${fmt(Math.max(0, R.t))}</span>`;
      $('plist').innerHTML = hs.map(c => `<div><i style="background:${HEX(c.color)}"></i>${c.name} · ${ord(c.place)} · ${'▮'.repeat(c.charge)}</div>`).join('');
      $('hMisT').textContent = 'Win the race'; $('batts').innerHTML = '';
      if (link) for (const [id, r] of remotes) { const c = hs.find(h => h.hid === r.idx); if (c) link.emit('hud', { place: c.place, lap: Math.min(G.L.laps, c.lap + 1), charge: c.charge }, id) }
    }
  }
  const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

  // ---- menus
  function setCtl(c) { ctl = c; localStorage.setItem('tt-ctl', c); tiltOn = c === 'tilt'; document.querySelectorAll('[data-ctl]').forEach(b => b.classList.toggle('sel', b.dataset.ctl === c)) }
  document.querySelectorAll('[data-ctl]').forEach(b => b.onclick = () => { setCtl(b.dataset.ctl); audio.unlock(); audio.click(); if (b.dataset.ctl === 'cam') loadTracker().catch(() => {}) });
  setCtl(ctl);
  const setMute = () => { $('muteB').textContent = audio.muted ? 'Sound off' : 'Sound on'; $('hMute').classList.toggle('off', audio.muted) };
  $('muteB').onclick = () => { audio.toggle(); setMute() }; $('hMute').onclick = () => { audio.toggle(); setMute() }; setMute();
  $('howB').onclick = () => show('sheet'); $('sheetX').onclick = () => show('sheet', false);
  $('playB').onclick = () => { audio.unlock(); audio.start(); landscape(); openMap() };
  // on phones, go full screen and hold the screen sideways where the browser allows it
  function landscape() { if (!isTouch) return; try { const el = document.documentElement, rq = el.requestFullscreen || el.webkitRequestFullscreen; const p = rq && rq.call(el); const lock = () => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); p && p.then ? p.then(lock).catch(() => {}) : lock() } catch (e) {} }
  $('screenB').onclick = () => { location.hash = '#screen'; location.reload() };
  $('joinB').onclick = () => { const c = prompt('Code shown on the big screen'); if (c && /^[A-Za-z]{4}$/.test(c.trim())) { location.hash = '#join-' + c.trim().toUpperCase(); location.reload() } };
  $('lobbyGo').onclick = () => { audio.unlock(); audio.start(); show('lobby', false); openMap() };
  $('lobbyX').onclick = () => { location.hash = ''; location.reload() };
  function progTag() { const n = stars.reduce((a, b) => a + b, 0), w = stars.filter(Boolean).length; $('progTag').innerHTML = w ? `<b>${n} ★</b> · ${w} of 12 races done · 🔋 ${battBank()}` : 'Twelve races from the living room to the roof' }
  function hideAll() { for (const id of ['menu', 'map', 'intro', 'over', 'pause', 'hud', 'touchL', 'touchR', 'lobby', 'sheet', 'garage']) show(id, false); $('camPip').classList.remove('show') }
  function openMenu() {
    hideAll(); G.state = 'menu'; G.paused = false;
    if (MODE === 'screen') { show('lobby'); renderLobby() } else show('menu');
    progTag(); hint(''); startAttract();
  }
  function openMap() {
    hideAll(); G.state = 'map'; show('map'); if (!G.attract) startAttract();
    stars = loadStars();
    const tot = stars.reduce((a, b) => a + b, 0); $('mapSub').innerHTML = `<em>${tot}</em> of 36 stars`;
    const pa = partsOf(stars);
    $('parts').innerHTML = `Nanu's parts for Chhotu: <span class="${pa.spoiler ? 'on' : ''}">Spoiler</span><span class="${pa.tyres ? 'on' : ''}">Grippy tyres</span><span class="${pa.battery ? 'on' : ''}">Bigger battery</span><span class="${pa.cup ? 'on' : ''}">🏆 Terrace Cup</span>`;
    const list = $('mapList'), H = 112, PH = 46;
    let y = 30; const pts = [], heads = []; let lastPlace = null;
    LEVELS.forEach((L, i) => { if (L.place !== lastPlace) { heads.push({ y, name: PLACES[L.place].name }); y += PH; lastPlace = L.place } pts.push({ x: 50 + Math.sin(i * 1.3) * 24, y: y + 30 }); y += H });
    list.style.height = (y + 20) + 'px';
    const next = LEVELS.findIndex((_, i) => !stars[i] && unlocked(stars, i));
    let svg = `<svg viewBox="0 0 100 ${y + 20}" preserveAspectRatio="none">`;
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; svg += `<path class="trail ${stars[i] ? 'done' : ''}" d="M${a.x} ${a.y} C${a.x} ${(a.y + b.y) / 2} ${b.x} ${(a.y + b.y) / 2} ${b.x} ${b.y}"/>` }
    svg += '</svg>';
    list.innerHTML = svg + heads.map(h => `<div class="placeHead" style="top:${h.y}px">${h.name}</div>`).join('') + LEVELS.map((L, i) => {
      const s = stars[i], un = unlocked(stars, i), cls = s ? 'done' : !un ? 'locked' : i === next ? 'next' : '';
      return `<button class="node ${cls}" data-i="${i}" style="left:${pts[i].x}%;top:${pts[i].y}px"><i><span>${un ? i + 1 : '🔒'}</span></i><b>${L.name}</b><span class="st">${[0, 1, 2].map(k => `<u class="${k < s ? 'on' : ''}">★</u>`).join('')}</span></button>`;
    }).join('');
    list.querySelectorAll('.node').forEach(b => b.onclick = () => {
      const i = +b.dataset.i; audio.click();
      if (!unlocked(stars, i)) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return }
      openIntro(i);
    });
    const el = list.querySelector('.node.next') || list.querySelector('.node'); if (el) setTimeout(() => el.scrollIntoView({ block: 'center' }), 30);
  }
  $('mapBack').onclick = () => openMenu();
  $('garageB').onclick = () => { audio.unlock(); openGarage('menu') };
  $('mapGarage').onclick = () => openGarage('map');

  // ---- the garage: the chosen car turns on the start line, the race cars step aside
  let showcase = null, gIdx = 0, gFrom = 'menu';
  function openGarage(from) {
    if (!G.attract) startAttract();
    hideAll(); G.state = 'garage'; gFrom = from; show('garage');
    gIdx = Math.max(0, CARS.findIndex(c => c.id === selectedCar().id));
    if (G.race) G.race.group.visible = false;
    G.camMode = 'garage'; snapCam = true; renderGarage();
  }
  function closeGarage() {
    if (showcase) { scene.remove(showcase.group); scene.remove(showcase.shadow); showcase = null }
    if (G.race) G.race.group.visible = true; G.camMode = 'tv'; snapCam = true;
    gFrom === 'map' ? openMap() : openMenu();
  }
  function renderGarage() {
    const c = CARS[gIdx], bank = battBank(), un = carUnlocked(c), sel = selectedCar().id === c.id;
    if (showcase) { scene.remove(showcase.group); scene.remove(showcase.shadow) }
    const parts = partsOf(stars); showcase = makePlayerCar(c, parts);
    const a = G.track.path.at(G.track.path.L * 0.5, 0);
    showcase.group.position.set(a.x, a.h, a.z); showcase.shadow.position.set(a.x, a.h + 0.008, a.z); showcase.group.rotation.y = showcase.shadow.rotation.y = 0.6;
    showcase.group.traverse(o => { if (o.isMesh && o !== showcase.under) o.castShadow = true });
    scene.add(showcase.group); scene.add(showcase.shadow);
    $('gBank').textContent = bank;
    $('gName').textContent = carName(c); $('gLine').textContent = (nickOf(c.id) ? c.name + ' · ' : '') + c.line;
    if (document.activeElement !== $('gNick')) { $('gNick').value = nickOf(c.id); $('gNick').placeholder = `Name ${c.name}…` }
    const bar = (lab, v) => `<div class="gStat"><span>${lab}</span><u><i style="width:${Math.round(clamp(v, 0.08, 1) * 100)}%"></i></u></div>`;
    $('gStats').innerHTML = bar('Speed', (c.top - 0.94) / 0.14) + bar('Grip', (c.grip - 0.82) / 0.45) + bar('Boosts', c.charge / 4);
    $('gDots').innerHTML = CARS.map((q, i) => `<i class="${i === gIdx ? 'on' : ''} ${carUnlocked(q) ? '' : 'lock'}"></i>`).join('');
    const btn = $('gPick');
    if (!un) { btn.disabled = true; btn.textContent = `🔒 ${c.need - bank} more batteries`; $('gNeed').textContent = `Unlocks when you have collected ${c.need} batteries in all.` }
    else { btn.disabled = sel; btn.textContent = sel ? 'Driving this one' : `Drive ${c.name}`; $('gNeed').textContent = c.need ? `Unlocked at ${c.need} batteries.` : 'Free from the start.' }
    $('garage').classList.toggle('locked', !un);
  }
  $('gPrev').onclick = () => { gIdx = (gIdx + CARS.length - 1) % CARS.length; audio.click(); renderGarage() };
  $('gNext').onclick = () => { gIdx = (gIdx + 1) % CARS.length; audio.click(); renderGarage() };
  $('gPick').onclick = () => { const c = CARS[gIdx]; if (!carUnlocked(c)) return; selectCar(c.id); audio.batt(); renderGarage() };
  $('gBack').onclick = () => closeGarage();
  $('gNick').addEventListener('input', () => { const c = CARS[gIdx]; setCarName(c.id, $('gNick').value); $('gName').textContent = carName(c) });
  $('gNick').addEventListener('change', () => { $('gNick').value = nickOf(CARS[gIdx].id); renderGarage() });
  $('gNick').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') $('gNick').blur() });
  addEventListener('keydown', e => { if (G.state !== 'garage' || e.target === $('gNick')) return; if (e.key === 'ArrowLeft') $('gPrev').click(); if (e.key === 'ArrowRight') $('gNext').click(); if (e.key === 'Enter') $('gPick').click(); if (e.key === 'Escape') closeGarage() });

  function openIntro(i) {
    hideAll(); show('intro'); G.state = 'intro'; G.pending = i;
    const L = LEVELS[i];
    $('inNum').textContent = `Race ${i + 1} of 12 · ${PLACES[L.place].name}`; $('inName').textContent = L.name;
    $('inStory').innerHTML = L.story.join('<br>');
    const multi = MODE === 'screen' && remotes.size > 0;
    renderGrid();
    const m = Object.assign({}, L.m); if (m.k === 'time') m.n = timeTarget(lengthOf(i), L.laps);
    $('inMis').innerHTML = multi ? `<div><u>★</u>Finish in the top three</div><div><u>★</u>${missionText(m)} (${rLabel(rList()[0])})</div><div><u>★</u>Win the race</div>` : `<div><u>★</u>Finish in the top three</div><div><u>★</u>${missionText(m)}</div><div><u>★</u>Win the race</div>`;
    $('inCam').innerHTML = ''; $('readyStat').textContent = '';
    if (!multi && ctl === 'cam') {
      $('inCam').appendChild(cam.preview); $('readyStat').textContent = 'Starting the camera…';
      cam.start(t => $('readyStat').textContent = t).then(() => { $('readyStat').textContent = 'Hold up one hand. Move it left and right to steer.' })
        .catch(e => { $('readyStat').textContent = 'Camera unavailable, so you will drive with the keys. (' + (e.message || e) + ')'; setCtl('normal') });
    } else if (!multi && isTouch) $('readyStat').textContent = tiltOn ? 'Tilt the phone to steer. Boost and Drift are on the right.' : 'Steer with the round pad on the left. Boost and Drift are on the right.';
    else if (!multi) $('readyStat').textContent = '← → to steer · Space to drift · Shift to boost';
    else $('readyStat').textContent = 'Phones: hold sideways and turn to steer.';
  }
  const lenCache = {};
  function lengthOf(i) { if (!lenCache[i]) { const tr = buildTrack(LEVELS[i], STYLE[LEVELS[i].place]); lenCache[i] = tr.path.L; tr.group.traverse(o => o.geometry && o.geometry.dispose()) } return lenCache[i] }
  $('inGo').onclick = async () => {
    audio.unlock(); audio.start();
    if (isTouch && MODE === 'solo') { await tilt.start(); tilt.recenter() }
    startRace(G.pending);
  };
  $('inBack').onclick = () => openMap();

  function renderGrid() {
    const L = LEVELS[G.pending], multi = MODE === 'screen' && remotes.size > 0;
    const me = multi ? rList().map(r => tag(rColor(r), rLabel(r))).join('') : tag(selectedCar().color, `${carName(selectedCar())} (you)`);
    $('inGrid').innerHTML = me + L.rivals.map(id => { const r = RIVALS.find(q => q.id === id); return tag(r.color, r.name) }).join('');
  }

  function startRace(i) {
    stopAttract(); hideAll();
    const humans = MODE === 'screen' && remotes.size ? rList().map(r => { const color = rColor(r); return { id: r.idx, name: rLabel(r), color, car: Object.assign({}, rDef(r), { color }) } }) : [{ id: 0, name: carName(selectedCar()), color: selectedCar().color, car: selectedCar() }];
    const R = build(i, humans);
    G.state = 'race'; G.paused = false; G.camMode = humans.length > 1 ? 'over' : 'chase'; G.intro = 1;
    show('hud'); $('hName').textContent = G.L.name;
    show('touchL', isTouch && MODE === 'solo'); show('touchR', isTouch && MODE === 'solo'); setTiltUI();
    if (ctl === 'cam' && cam.st.on && MODE === 'solo') { $('camPip').innerHTML = ''; $('camPip').appendChild(cam.preview); $('camPip').classList.add('show') }
    snapCam = true;
    // countdown
    [3, 2, 1].forEach((n, k) => setTimeout(() => { if (G.race === R && G.state === 'race') { count(String(n)); audio.beep(false) } }, 200 + k * 1000));
    hint(humans.length > 1 ? '' : isTouch ? (tiltOn ? 'Tilt the phone to steer' : 'Slide the round pad to steer') : ctl === 'cam' ? 'Hold up one hand to steer' : '← → steer · Space drift · Shift boost');
    setTimeout(() => hint(''), 5200);
    if (G.li === 0 && !stars[0]) setTimeout(() => G.state === 'race' && hint('Grab the batteries, then boost!'), 9000);
    if (G.li === 4 && !stars[4]) setTimeout(() => G.state === 'race' && hint('Hold Drift in the bends: gold sparks, then let go'), 7000);
  }

  // ---- results
  function endRace() {
    const R = G.race, hs = R.cars.filter(c => c.human), me = hs[0], L = G.L;
    G.state = 'over'; show('touchL', false); show('touchR', false); hint('');
    const best = Math.min(...hs.map(c => c.place));
    const ms = missionState(L.m, me.st);
    const got = [best <= 3, ms.done && !ms.fail, best === 1];
    const n = got.filter(Boolean).length; const before = partsOf(stars);
    stars = saveStars(G.li, n); const after = partsOf(stars);
    $('ovNum').textContent = `Race ${G.li + 1} of 12 · ${L.name}`;
    $('ovPlace').innerHTML = hs.length > 1 ? hs.find(c => c.place === best).name : sup(me.place);
    $('ovT').textContent = hs.length > 1 ? `wins it for the team${best === 1 ? '!' : ` in ${ord(best)}`}` : me.place === 1 ? (G.li === 11 ? 'The Terrace Cup is yours!' : 'You won!') : me.place <= 3 ? 'On the podium' : 'Not this time';
    $('ovStars').querySelectorAll('i').forEach((e, k) => { e.classList.toggle('on', k < n); e.style.animationDelay = (0.25 + k * 0.25) + 's' });
    $('ovGoals').innerHTML = [`Finish in the top three`, `${missionText(L.m)} (${ms.txt})`, `Win the race`].map((t, k) => `<div class="goal ${got[k] ? 'ok' : ''}">${t}</div>`).join('');
    const bl = me.lapTimes.length ? Math.min(...me.lapTimes) : 0;
    $('ovStats').innerHTML = hs.length > 1 ? hs.map(c => `<div><b>${ord(c.place)}</b><span>${c.name}</span></div>`).join('') : `<div><b>${fmt(me.st.time)}</b><span>time</span></div><div><b>${bl ? bl.toFixed(1) + 's' : '–'}</b><span>best lap</span></div><div><b>${me.st.batts}</b><span>batteries</span></div>`;
    const bank0 = battBank(), got1 = hs.reduce((a, c) => a + c.st.batts, 0), bank1 = addBatts(got1);
    const newCars = CARS.filter(c => c.need > bank0 && c.need <= bank1);
    const nextCar = CARS.find(c => c.need > bank1);
    const newPart = ['spoiler', 'tyres', 'battery'].find(k => after[k] && !before[k]);
    const pk = { spoiler: 'living', tyres: 'kitchen', battery: 'yard' }[newPart];
    const notes = [];
    if (newPart) notes.push('🔧 ' + PLACES[pk].partNote);
    newCars.forEach(c => notes.push(`🔓 New car: <b>${c.name}</b>! ${hs.length > 1 ? 'Tap My car on your phone to drive it.' : 'Pick it in the Garage.'}`));
    if (MODE === 'screen') helloAll();
    notes.push(`🔋 +${got1} batteries · ${bank1} collected` + (nextCar ? ` · ${nextCar.name} unlocks at ${nextCar.need}` : ' · every car unlocked'));
    $('ovPart').innerHTML = notes.join('<br>'); show('ovPart', true);
    $('ovGarage').classList.toggle('hide', !newCars.length);
    $('ovStory').textContent = after.cup && G.li === 11 ? 'Nanu lifts Chhotu up next to the cup. "Not bad for a radio and a lot of tape."' : best <= 3 ? (G.li < 11 ? 'Next race unlocked on the map.' : 'Win it to take the Terrace Cup home.') : 'Finish in the top three to open the next race.';
    $('ovNext').classList.toggle('hide', G.li >= 11 || !unlocked(stars, G.li + 1));
    show('over');
  }
  $('ovNext').onclick = () => openIntro(Math.min(11, G.li + 1));
  $('ovGarage').onclick = () => openGarage('map');
  $('ovRe').onclick = () => openIntro(G.li);
  $('ovMap').onclick = () => openMap();

  // ---- pause
  function togglePause() { G.paused = !G.paused; show('pause', G.paused) }
  $('hPause').onclick = togglePause; $('pzGo').onclick = togglePause;
  $('pzTrack').onclick = () => { const c = G.race && G.race.cars.find(c => c.human); c && G.race.respawn(c); togglePause() };
  $('pzRe').onclick = () => { G.paused = false; show('pause', false); openIntro(G.li) };
  $('pzMap').onclick = () => { G.paused = false; show('pause', false); openMap() };
  $('pzHome').onclick = () => { G.paused = false; show('pause', false); openMenu() };
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'race' && !G.paused) togglePause() });

  // ---- attract: the computer cars race round the living room behind the menus
  function startAttract() {
    if (G.attract) return; G.attract = true;
    const R = build(0, [], { laps: 999 }); R.t = 0; R.state = 'go';
    G.camMode = 'tv'; snapCam = true;
  }
  function stopAttract() { G.attract = false }

  // ---- camera
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  let snapCam = true, fovNow = 64, tvAng = 0;
  function updateCamera(dt, t) {
    const R = G.race; if (!R) return;
    const hs = R.cars.filter(c => c.human);
    let shadowR = 14;
    const k = snapCam ? 1 : 1 - Math.exp(-dt * 5.5);
    if (G.camMode === 'chase' && hs[0]) {
      const c = hs[0], sa = Math.sin(c.a), ca = Math.cos(c.a);
      const boost = c.boostT > 0 ? 1 : 0, back = 2.3 + boost * 0.35, hgt = 0.98 - boost * 0.08;
      // a slow fly-in from above during the countdown
      const intro = R.state === 'count' ? clamp(-R.t / 3.2, 0, 1) : 0;
      tmpA.set(c.x - sa * back * (1 + intro * 2.5) + ca * intro * 3, c.y + hgt + intro * 4.5, c.z - ca * back * (1 + intro * 2.5) - sa * intro * 3);
      tmpB.set(c.x + sa * 1.6, c.y + 0.35, c.z + ca * 1.6);
      if (snapCam) { camPos.copy(tmpA); camLook.copy(tmpB) }
      camPos.lerp(tmpA, 1 - Math.exp(-dt * (R.state === 'count' ? 2.5 : 7))); camLook.lerp(tmpB, 1 - Math.exp(-dt * 10));
      fovNow = lerp(fovNow, camera.userData.baseFov + Math.min(1, Math.abs(c.v) / TOP) * 8 + boost * 8, 1 - Math.exp(-dt * 4));
      if (Rn.grade) Rn.grade.uniforms.uSpeed.value = lerp(Rn.grade.uniforms.uSpeed.value, boost ? 1 : Math.max(0, Math.abs(c.v) / TOP - 0.75) * 2, 1 - Math.exp(-dt * 4));
    } else if (G.camMode === 'over' && hs.length) {
      // a high camera that keeps every phone's car in view
      let cx = 0, cz = 0; hs.forEach(c => { cx += c.x; cz += c.z }); cx /= hs.length; cz /= hs.length;
      let sp = 0; hs.forEach(c => sp = Math.max(sp, Math.hypot(c.x - cx, c.z - cz)));
      const dist = clamp(9 + sp * 1.5, 11, 40) * (camera.aspect < 1.2 ? 1.4 : 1);
      tmpA.set(cx, dist * 0.82, cz + dist * 0.62); tmpB.set(cx, 0, cz - 1);
      if (snapCam) { camPos.copy(tmpA); camLook.copy(tmpB) }
      camPos.lerp(tmpA, k * 0.6); camLook.lerp(tmpB, k * 0.6); fovNow = lerp(fovNow, 50, k); shadowR = Math.max(14, dist * 0.9);
      if (Rn.grade) Rn.grade.uniforms.uSpeed.value = 0;
    } else if (G.camMode === 'garage' && showcase) {
      // slow turntable round the chosen car
      showcase.group.rotation.y += dt * 0.5; showcase.shadow.rotation.y = showcase.group.rotation.y;
      showcase.ant.rotation.x = Math.sin(t * 2) * 0.06;
      const p = showcase.group.position, wide = camera.aspect < 1.2 ? 1.5 : 1;
      tmpA.set(p.x + 1.9 * wide, p.y + 0.95 * wide, p.z + 2.2 * wide);
      // aim to the right of the car so it sits left of the garage card
      const sh = camera.aspect > 1.2 ? 0.75 : 0; tmpB.set(p.x + 0.76 * sh, p.y + 0.3, p.z - 0.65 * sh);
      if (snapCam) { camPos.copy(tmpA); camLook.copy(tmpB) }
      camPos.lerp(tmpA, k); camLook.lerp(tmpB, k); fovNow = lerp(fovNow, 45, k); shadowR = 5;
      if (Rn.grade) Rn.grade.uniforms.uSpeed.value = 0;
    } else {
      // TV camera: swings slowly round the race leader
      const lead = R.cars.slice().sort((a, b) => b.prog - a.prog)[0]; tvAng += dt * 0.18;
      const r = 6.5 + Math.sin(t * 0.13) * 1.5;
      tmpA.set(lead.x + Math.cos(tvAng) * r, 2.2 + Math.sin(t * 0.21) * 0.8, lead.z + Math.sin(tvAng) * r); tmpB.set(lead.x, 0.4, lead.z);
      if (snapCam) { camPos.copy(tmpA); camLook.copy(tmpB) }
      camPos.lerp(tmpA, k * 0.5); camLook.lerp(tmpB, k * 0.8); fovNow = lerp(fovNow, 52, k);
      if (Rn.grade) Rn.grade.uniforms.uSpeed.value = 0;
    }
    snapCam = false;
    camera.position.copy(camPos); camera.lookAt(camLook);
    if (Math.abs(camera.fov - fovNow) > 0.01) { camera.fov = fovNow; camera.updateProjectionMatrix() }
    // the sun-like light and its shadow follow what we look at
    const rig = G.place.rig, sc = rig.sun.shadow.camera;
    if (sc.right !== shadowR) { sc.left = -shadowR; sc.right = shadowR; sc.top = shadowR; sc.bottom = -shadowR; sc.updateProjectionMatrix() }
    rig.sun.target.position.set(camLook.x, 0, camLook.z); rig.sun.position.copy(rig.sun.target.position).addScaledVector(rig.dir, 50);
    if (G.place.sky) G.place.sky.position.copy(camera.position);
  }

  // ---- main loop
  let last = performance.now(), fpsAvg = 60, lastRes = 0;
  function frame(nowT) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.05, (nowT - last) / 1000); last = nowT; if (window.__ttDt) dt = window.__ttDt;
    fpsAvg += (1 / Math.max(dt, 1e-3) - fpsAvg) * 0.05;
    if (!G.paused) step(dt);
    Rn.render();
    if (!qs.has('fixres') && nowT - lastRes > 3000) { lastRes = nowT; const max = Math.min(devicePixelRatio, [1, 1.5, 2][Q]); const npr = fpsAvg < 40 ? Math.max(0.6, Rn.pr - 0.2) : fpsAvg > 56 ? Math.min(max, Rn.pr + 0.1) : Rn.pr; if (Math.abs(npr - Rn.pr) > 0.01) Rn.setPR(npr) }
  }
  function step(dt) {
    G.t += dt; const t = G.t, R = G.race;
    if (R) {
      // inputs, with two physics steps per frame for steadier handling
      for (const c of R.cars) if (c.human && !c.finished) { if (MODE === 'screen' && remotes.size) remoteInput(c); else localInput(c) }
      const sub = 2; for (let k = 0; k < sub; k++) { R.step(dt / sub); if (k === 0) for (const c of R.cars) c.input.boost = false }
      R.pose(dt);
      // skids, drift sparks, boost trails
      for (const c of R.cars) {
        const sa = Math.sin(c.a), ca = Math.cos(c.a);
        if (!c.air && (c.drift || (c.input.brake && c.v > 4) || Math.abs(c.vl) > 1.6)) for (const s of [-1, 1]) fx.skid(c.x - sa * 0.34 - ca * s * 0.3, c.y, c.z - ca * 0.34 + sa * s * 0.3, c.a);
        if (c.drift && Math.random() < 0.7) fx.sparks({ x: c.x - sa * 0.45 - ca * c.driftDir * 0.3, y: c.y + 0.05, z: c.z - ca * 0.45 + sa * c.driftDir * 0.3 }, 1, c.spark ? 0xffd86a : 0x8ffff0, 1.4, 0.09, 0.3);
        if (c.boostT > 0) fx.trail({ x: c.x - sa * 0.6, y: c.y + 0.25, z: c.z - ca * 0.6 }, 0x8ffff0, 0.32);
        if (G.placeId === 'yard' && !c.air && Math.abs(c.v) > 6 && Math.random() < 0.15) fx.puff({ x: c.x - sa * 0.5, y: c.y, z: c.z - ca * 0.5 }, 1, 0x9a8a68, 0.35, 0.5, 0.6, 0.25);
      }
      G.track.update(dt, t); G.place.update(dt, t);
      const me = R.cars.find(c => c.human);
      if (me && G.state === 'race') { audio.engine(me.v, me.boostT > 0, true); audio.setIntensity(0.4 + Math.min(1, me.v / TOP) * 0.6) } else audio.engine(0, false, false);
      updateCamera(dt, t);
    }
    const px = innerHeight * Rn.pr / (2 * Math.tan(camera.fov * Math.PI / 360));
    fx.update(dt, px);
    hudTick(dt);
  }

  // ---- boot
  requestAnimationFrame(t => { last = t; requestAnimationFrame(frame) });
  setTimeout(() => $('loading').classList.add('done'), 300);
  if (MODE === 'screen') { startAttract(); openRoom(); G.state = 'menu' } else openMenu();
  if (!isTouch && ctl === 'cam') setTimeout(() => loadTracker().catch(() => {}), 1500);

  // test hooks
  window.__tt = { G, remotes, cam, camera, Rn, openIntro, startRace, openMap, openMenu, endRace, step, stars: () => stars, keys, fx, setCtl };
}
