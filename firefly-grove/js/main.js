// Firefly Grove: guide a swarm of fireflies through a sleeping night forest, trace glowing shapes to
// wake the glades, and bring the moon back one piece at a time.
import * as THREE from 'three';
import { makeRenderer, makeSky, makeMoon, Q, qs, isTouch, softDot } from './scene.js?v=1';
import { buildForest } from './forest.js?v=1';
import { makeSleeper } from './sleepers.js?v=1';
import { makeSwarm, PCOL } from './swarm.js?v=1';
import { makeMoths } from './moths.js?v=1';
import { makeTracer } from './trace.js?v=1';
import { makeWand, makeShake, tiltAim } from './wand.js?v=1';
import { makeTilt } from './tilt.js?v=1';
import { createCamera, loadTracker } from './camera.js?v=1';
import { audio } from './audio.js?v=1';
import { LEVELS, SHAPE_OF, NAME_OF, missionText, missionState, loadStars, saveStars, unlocked, moonPieces } from './levels.js?v=1';
import * as net from './net.js?v=1';
import { clamp, smooth, rng } from './noise.js?v=1';

const $ = id => document.getElementById(id);
const show = (el, on = true) => (typeof el === 'string' ? $(el) : el).classList.toggle('hide', !on);
if (isTouch) document.body.classList.add('touch');
const MODE = location.hash.startsWith('#join') ? 'pad' : location.hash.startsWith('#screen') ? 'screen' : 'solo';
const HEX = c => '#' + new THREE.Color(c).getHexString();

// ======================================================================= phone controller page
if (MODE === 'pad') runPad();
else runGame();

function runPad() {
  show('loading', false); $('loading').classList.add('done'); show('ctl');
  const code = (location.hash.split('-')[1] || '').toUpperCase(); $('ctlCode').textContent = code;
  const tilt = makeTilt(); let tiltOn = localStorage.getItem('fg-pad-tilt') !== '0', link = null, color = '#c8ff6a';
  let x = 0, y = 0, touchId = null;
  const pad = $('ctlPad'), dot = $('ctlDot');
  const setTiltUI = () => { $('ctlTilt').textContent = tiltOn ? 'Tilt on' : 'Tilt off'; $('ctlHelp').textContent = tiltOn ? 'Tilt your phone to move your fireflies' : 'Drag here to move your fireflies' };
  setTiltUI();
  const shake = makeShake(() => link && link.emit('flick', {}), () => link && link.emit('flash', {}));
  const startSensors = async () => { await tilt.start(); shake.start() };
  // iPhones need a tap before they share motion
  document.addEventListener('pointerdown', () => { startSensors(); audio.unlock() }, { once: true });
  $('ctlTilt').onclick = () => { tiltOn = !tiltOn; localStorage.setItem('fg-pad-tilt', tiltOn ? '1' : '0'); setTiltUI(); startSensors() };
  $('ctlCen').onclick = () => { tilt.recenter(); x = 0; y = 0 };
  $('ctlFlash').onclick = () => { link && link.emit('flash', {}); navigator.vibrate && navigator.vibrate(30) };
  const fromTouch = e => { const r = pad.getBoundingClientRect(); x = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); y = clamp(1 - (e.clientY - r.top) / r.height * 2, -1, 1) };
  pad.addEventListener('pointerdown', e => { if (tiltOn) return; touchId = e.pointerId; fromTouch(e) });
  pad.addEventListener('pointermove', e => { if (!tiltOn && (touchId === e.pointerId || e.pointerType === 'mouse')) fromTouch(e) });
  addEventListener('pointerup', e => { if (touchId === e.pointerId) touchId = null });
  setInterval(() => {
    if (tiltOn) { const a = tiltAim(tilt); if (a) { x = a.x; y = a.y } }
    dot.style.left = (50 + x * 45) + '%'; dot.style.top = (50 - y * 45) + '%';
    if (link) link.emit('aim', { x: +x.toFixed(3), y: +y.toFixed(3) });
  }, 40);
  const connect = () => {
    $('ctlStat').textContent = 'Connecting to ' + code + '…';
    net.join(code).then(l => {
      link = l; $('ctlStat').textContent = 'Connected. Watch the big screen.';
      l.presence({ name: 'Phone' });
      l.on('hello', d => { color = d.color; dot.style.background = color; dot.style.boxShadow = `0 0 20px 8px ${color}88`; $('ctlStat').textContent = `You are player ${d.idx + 1}. Watch the big screen.` });
      l.on('buzz', d => { navigator.vibrate && navigator.vibrate(d.ms || 12) });
      l.onLost = () => { link = null; $('ctlStat').textContent = 'Lost the screen. Reconnecting…'; setTimeout(connect, 1500) };
    }).catch(e => { $('ctlStat').textContent = 'Could not join: ' + (e.code || e.message || e) + '. Retrying…'; setTimeout(connect, 3000) });
  };
  connect();
}

// ======================================================================= the game
function runGame() {
  const R = makeRenderer($('view')), { scene, camera, renderer } = R;
  scene.fog = new THREE.FogExp2(0x05121a, 0.034);
  const sky = makeSky(); scene.add(sky.group);
  const moon = makeMoon(); scene.add(moon.group);
  const MOON_DIR = new THREE.Vector3(0.18, 0.36, -1).normalize(); sky.U.uMoon.value.copy(MOON_DIR);
  const hemi = new THREE.HemisphereLight(0x2f6280, 0x050b0a, 0.4); scene.add(hemi);
  const moonL = new THREE.DirectionalLight(0xa8d8ff, 0.3); moonL.position.copy(MOON_DIR).multiplyScalar(50); scene.add(moonL); scene.add(moonL.target);
  const swarm = makeSwarm(scene), moths = makeMoths(scene), tracer = makeTracer($('fx'));

  // ---- Jugnu, the lantern spirit: a paper-lantern glow that floats ahead of you
  const spirit = new THREE.Group();
  {
    const prof = []; for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push(new THREE.Vector2(Math.sin(t * Math.PI) * 0.16 + 0.03, (t - 0.5) * 0.36)) }
    const shell = new THREE.Mesh(new THREE.LatheGeometry(prof, 18), new THREE.MeshBasicMaterial({ color: 0x3fb89e, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
    spirit.add(shell);
    for (let k = 0; k < 6; k++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(1, 0.006, 4, 24, Math.PI), new THREE.MeshBasicMaterial({ color: 0x2a4a44 })); rib.scale.set(0.19, 0.18, 0.19); rib.rotation.set(0, k / 6 * Math.PI, Math.PI / 2); spirit.add(rib) }
    for (const yy of [0.2, -0.2]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.04, 10), new THREE.MeshStandardMaterial({ color: 0x1a2a2a, roughness: 0.6 })); cap.position.y = yy; spirit.add(cap) }
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xe8fff4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); core.scale.setScalar(0.3); core.material.color.set(0xfff4c8); spirit.add(core);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff6d0 })); flame.scale.y = 1.5; spirit.add(flame);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0x7ff0dc, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(0.7); halo.material.opacity = 0.22; spirit.add(halo);
    const pl = new THREE.PointLight(0xd8fff0, 1.0, 7, 1.6); pl.position.y = 0.5; spirit.add(pl); spirit.userData.light = pl;
    // two little eyes so it reads as a spirit, not a lamp
    for (const x of [-0.05, 0.05]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0x0a2420 })); e.position.set(x, 0.03, 0.17); spirit.add(e) }
    spirit.scale.setScalar(0.62); scene.add(spirit);
  }
  const flashEl = document.createElement('div'); flashEl.style.cssText = 'position:fixed;inset:0;z-index:4;pointer-events:none;opacity:0;background:radial-gradient(circle at 50% 50%,rgba(230,255,248,.9),rgba(127,240,220,.25) 60%,rgba(127,240,220,0));transition:opacity .6s'; document.body.appendChild(flashEl);

  // ---- state
  let stars = loadStars();
  const G = { state: 'menu', li: 0, L: null, forest: null, sl: [], s: 0, v: 0, t: 0, st: null, next: 0, mothT: 0, wT: 0, look: new THREE.Vector3(), lookB: 0, wake: 0, wakeT: 0, paused: false, endT: 0, orb: null, sumWake: 0, firstTime: false, cloudsLeft: 0 };
  let ctl = localStorage.getItem('fg-ctl') || (isTouch ? 'tilt' : 'cam');
  if (isTouch && ctl === 'cam') ctl = 'tilt'; if (!isTouch && ctl === 'tilt') ctl = 'cam';
  let tiltOn = localStorage.getItem('fg-tilt') !== '0';
  const tilt = makeTilt(); const cam = createCamera(); let camReady = false;
  const P = []; // players: {idx, wand, sp, remote, local}
  const local = () => P.find(p => p && p.local);

  function addPlayer(idx, remote) {
    const wand = makeWand(); if (remote) wand.smooth = 12;
    const sp = swarm.addPlayer(idx);
    const p = { idx, wand, sp, remote: remote || null, local: !remote };
    wand.onFlick = () => onFlick(p); wand.onFlash = () => onFlash(p);
    P[idx] = p; return p;
  }
  function removePlayer(idx) { swarm.removePlayer(idx); tracer.dropWand(idx); P[idx] = undefined }
  const shake = makeShake(() => { const p = local(); p && p.wand.flick() }, () => { const p = local(); p && p.wand.flash() });

  // ---- level building
  const KIND = { banyan: { r: 12, l: 6, back: 17 }, lotus: { r: 9, l: 9, back: 14 }, deer: { r: 7, l: 4, back: 11 }, falls: { r: 10, l: 7, back: 15 }, shrooms: { r: 8, l: 6.5, back: 12 }, moon: { r: 14, l: 0, back: 19 } };
  let uPxList = [];
  function collectPx() { uPxList = []; scene.traverse(o => { const m = o.material; if (m && m.uniforms && m.uniforms.uPx && o !== sky.stars) uPxList.push(m.uniforms.uPx) }) }
  function buildLevel(li) {
    if (G.forest) { scene.remove(G.forest.group); G.forest.dispose() }
    for (const s of G.sl) scene.remove(s.S.group);
    swarm.clear(); moths.clear(); tracer.stop();
    const L = LEVELS[li]; G.L = L; G.li = li;
    const n = L.sleepers.length, at = [];
    L.sleepers.forEach((k, j) => {
      const K = KIND[k], last = j === n - 1;
      const stop = 30 + (L.len - 30) * (j + 1) / n;
      const l = last ? 0 : (j % 2 ? -K.l : K.l);
      at.push({ kind: k, s: stop + K.back, l, r: K.r, stop });
    });
    const F = buildForest(L, at); G.forest = F; scene.add(F.group);
    G.sl = at.map((a, j) => {
      const S = makeSleeper(a.kind, L.seed + j * 7);
      const p = F.toWorld(a.s, a.l, F.H(a.s, a.l)); S.group.position.copy(p);
      const f = F.frame(a.stop), cp = new THREE.Vector3(f.x, p.y, f.z); S.group.lookAt(cp);
      scene.add(S.group); S.group.updateMatrixWorld(true);
      if (a.kind === 'falls') S.spray = (q, w) => swarm.sparks(q, 1, 0xcff4ff, 1.4, 0.07, 0.9, 0.5);
      return { S, ...a, done: false, amount: 0 };
    });
    // firefly clouds along the path, and rare blue ones a little out of the way
    const r = rng(L.seed * 3 + 1);
    G.cloudsLeft = 0;
    for (let k = 0; k < L.clouds; k++) {
      const s = 16 + k * (L.len - 6) / L.clouds + r() * 5, l = (r() - 0.5) * 6, y = F.H(s, l) + 1.3 + r() * 1.5;
      const nn = 12 + Math.floor(r() * 12); swarm.addCloud(F.toWorld(s, l, y), nn); G.cloudsLeft += nn;
    }
    for (let k = 0; k < L.blue; k++) {
      const s = 40 + (k + 0.5) * (L.len - 50) / L.blue + r() * 6, l = (r() < 0.5 ? -1 : 1) * (2.6 + r()), y = F.H(s, l) + 2.6 + r() * 0.6;
      swarm.addCloud(F.toWorld(s, l, y), 1, true);
    }
    collectPx();
  }

  // ---- players' wands in world and on screen
  const tmpV = new THREE.Vector3();
  function wandWorld(w, out, depth = 6) { tmpV.set(w.x * 0.95, w.y * 0.92, 0.5).unproject(camera).sub(camera.position).normalize(); return out.copy(camera.position).addScaledVector(tmpV, depth) }
  const wandPx = w => ({ x: (w.x * 0.95 + 1) / 2 * innerWidth, y: (1 - w.y * 0.92) / 2 * innerHeight });
  const pxToWand = (x, y) => ({ x: (x / innerWidth * 2 - 1) / 0.95, y: (1 - y / innerHeight * 2) / 0.92 });

  // ---- gestures
  function onFlick(p) {
    if (!['walk', 'trace'].includes(G.state)) return;
    const n = moths.scatter(p.sp.target, 3.2);
    if (n) { G.st.scattered += n; audio.flick(); swarm.sparks(p.sp.target, 10, p.sp.color, 2.5, 0.08, 0.7); toast(n > 1 ? `Scattered ${n} moths` : 'Scattered a moth'); buzz(p, 25) }
  }
  function onFlash(p) {
    if (!['walk', 'trace'].includes(G.state)) return;
    const gone = swarm.release(p.idx, 0.15); G.st.lost += gone; G.st.flashes++;
    moths.clearAll(); audio.flash(); swarm.sparks(p.sp.center, 40, 0xe8fff8, 5, 0.12, 1.1, 0.2);
    flashEl.style.transition = 'none'; flashEl.style.opacity = '0.85'; requestAnimationFrame(() => { flashEl.style.transition = 'opacity .9s'; flashEl.style.opacity = '0' });
    toast(gone ? `Flash! ${gone} fireflies flew off` : 'Flash!'); buzz(p, 60);
  }
  swarm.onCatch = (idx, blue, at) => {
    if (!G.st) return; G.st.gathered++; if (blue) { G.st.blue++; toast('A blue firefly!'); swarm.sparks(at, 16, 0x58b4ff, 2, 0.1, 1) }
    audio.catch(blue); const p = P[idx]; if (p && p.remote && Math.random() < 0.3) buzz(p, 10);
  };
  moths.onEat = (idx, at) => { const q = swarm.eat(idx, at); if (q) { G.st.lost++; audio.eat(); swarm.sparks(q, 5, 0x8a5cff, 0.8, 0.07, 0.6) } };
  function buzz(p, ms) { if (p.remote && link) link.emit('buzz', { ms }, p.remote); else if (p.local && isTouch && navigator.vibrate) navigator.vibrate(ms) }

  // ---- local input
  let pointerOn = false;
  const usePointer = () => ctl === 'normal' || (ctl === 'tilt' && !tiltOn) || (ctl === 'cam' && !cam.live());
  addEventListener('pointermove', e => { if (e.target.closest && e.target.closest('button,.ov,#menu')) return; const p = local(); if (p && usePointer() && (e.pointerType === 'mouse' || pointerOn)) { const w = pxToWand(e.clientX, e.clientY); p.wand.aim(w.x, w.y) } });
  $('view').addEventListener('pointerdown', e => { pointerOn = true; const p = local(); if (p && usePointer()) { const w = pxToWand(e.clientX, e.clientY); p.wand.aim(w.x, w.y) } });
  addEventListener('pointerup', () => { pointerOn = false });
  const keys = {};
  addEventListener('keydown', e => {
    keys[e.key] = true;
    if (e.key === 'Escape' || e.key === 'p') { if (['walk', 'trace', 'wake'].includes(G.state)) togglePause() }
    if ((e.key === 'f' || e.key === ' ') && local()) { e.preventDefault(); local().wand.flash() }
  });
  addEventListener('keyup', e => { keys[e.key] = false });
  $('flashB').addEventListener('pointerdown', e => { e.stopPropagation(); const p = local(); p && p.wand.flash() });
  $('tiltB').onclick = () => { tiltOn = !tiltOn; localStorage.setItem('fg-tilt', tiltOn ? '1' : '0'); setTiltUI(); if (tiltOn) { tilt.start(); tilt.recenter() } };
  const setTiltUI = () => { $('tiltB').textContent = tiltOn ? 'Tilt on' : 'Tilt off'; $('tiltB').classList.toggle('off', !tiltOn) };
  setTiltUI();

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
      link.on('aim', (d, id) => { const p = P.find(q => q && q.remote === id); if (p) p.wand.aim(d.x, d.y) });
      link.on('flick', (d, id) => { const p = P.find(q => q && q.remote === id); p && p.wand.flick() });
      link.on('flash', (d, id) => { const p = P.find(q => q && q.remote === id); p && p.wand.flash() });
    } catch (e) { $('lobbyStatus').textContent = 'Could not open a room (' + (e.code || e.message || e) + '). Check your connection and try again.' }
  }
  function syncPeers(peers) {
    const ids = peers.map(p => p.id);
    for (const p of P) if (p && p.remote && !ids.includes(p.remote)) { removePlayer(p.idx); toast(`Player ${p.idx + 1} left`) }
    for (const id of ids) if (!P.some(p => p && p.remote === id)) {
      // a phone takes the local player's slot if it is the only one, else the first free one
      let idx = P.findIndex((p, i) => i < 4 && !p); if (idx < 0) idx = P.length < 4 ? P.length : -1;
      if (idx < 0) { const lp = local(); if (lp) { removePlayer(lp.idx); idx = lp.idx } else continue }
      const p = addPlayer(idx, id); p.wand.aim(0, 0); if (G.st) swarm.seed(idx, 12);
      link.emit('hello', { idx, color: HEX(PCOL[idx]) }, id); toast(`Player ${idx + 1} joined`);
    }
    renderLobby();
  }
  function renderLobby() {
    const ps = P.filter(p => p && p.remote);
    $('lobbyPlayers').innerHTML = ps.map(p => `<span><i style="background:${HEX(PCOL[p.idx])};box-shadow:0 0 8px ${HEX(PCOL[p.idx])}"></i>Player ${p.idx + 1}</span>`).join('');
    $('lobbyGo').disabled = !link; $('lobbyStatus').textContent = ps.length ? `${ps.length} phone${ps.length > 1 ? 's' : ''} ready. Open the map when everyone is in.` : 'Room open. Join with up to four phones.';
  }

  // ---- HUD helpers
  let toastT = 0;
  function toast(t, ms = 2000) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms) }
  function pop(t) { const e = $('pop'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on') }
  function hint(t) { const e = $('hint'); e.textContent = t || ''; e.classList.toggle('on', !!t) }
  function renderBar() {
    const L = G.L; $('hBar').innerHTML = '<i id="hBarI"></i>' + G.sl.map((s, j) => `<u data-j="${j}" style="left:${s.stop / L.len * 100}%"></u>`).join('');
  }

  // ---- menus
  function setCtl(c) { ctl = c; localStorage.setItem('fg-ctl', c); document.querySelectorAll('[data-ctl]').forEach(b => b.classList.toggle('sel', b.dataset.ctl === c)) }
  document.querySelectorAll('[data-ctl]').forEach(b => b.onclick = () => { setCtl(b.dataset.ctl); audio.unlock(); if (b.dataset.ctl === 'cam') loadTracker().catch(() => {}) });
  setCtl(ctl);
  const setMute = () => { $('muteB').textContent = audio.muted ? 'Sound off' : 'Sound on'; $('hMute').classList.toggle('off', audio.muted) };
  $('muteB').onclick = () => { audio.toggle(); setMute() }; $('hMute').onclick = () => { audio.toggle(); setMute() }; setMute();
  $('howB').onclick = () => show('sheet'); $('sheetX').onclick = () => show('sheet', false);
  $('playB').onclick = () => { audio.unlock(); audio.start(); openMap() };
  $('screenB').onclick = () => { location.hash = '#screen'; location.reload() };
  $('joinB').onclick = () => { const c = prompt('Code shown on the big screen'); if (c && /^[A-Za-z]{4}$/.test(c.trim())) { location.hash = '#join-' + c.trim().toUpperCase(); location.reload() } };
  $('lobbyGo').onclick = () => { audio.unlock(); audio.start(); show('lobby', false); openMap() };
  $('lobbyX').onclick = () => { location.hash = ''; location.reload() };
  function moonTag() { const n = moonPieces(stars); $('moonTag').innerHTML = n ? `<b>${n} of 12</b> moon pieces back in the sky` : 'The moon has gone out' }
  function openMenu() {
    G.state = 'menu'; show('hud', false); show('flashB', false); show('tiltB', false); show('map', false); show('over', false); show('intro', false); show('pause', false);
    if (MODE === 'screen') { show('lobby'); renderLobby() } else show('menu');
    moonTag(); hint(''); tracer.stop(); startAttract();
  }
  function moonSvg(el) {
    let h = '<circle r="1.04" fill="none" stroke="rgba(127,240,220,.25)" stroke-width=".04"/>';
    for (let i = 0; i < 12; i++) {
      const a0 = -Math.PI / 2 + i * Math.PI / 6, a1 = a0 + Math.PI / 6 - 0.03;
      const lit = stars[i] > 0;
      h += `<path d="M0 0 L${Math.cos(a0) * 0.98} ${Math.sin(a0) * 0.98} A0.98 0.98 0 0 1 ${Math.cos(a1) * 0.98} ${Math.sin(a1) * 0.98} Z" fill="${lit ? '#e8fbff' : 'rgba(255,255,255,.08)'}" ${lit ? 'style="filter:drop-shadow(0 0 .08px #9ff)"' : ''}/>`;
    }
    el.innerHTML = h;
  }
  function openMap() {
    G.state = 'map'; show('menu', false); show('over', false); show('intro', false); show('pause', false); show('hud', false); show('flashB', false); show('tiltB', false); show('map');
    stars = loadStars(); moonSvg($('moonMini'));
    const tot = stars.reduce((a, b) => a + b, 0); $('mapSub').innerHTML = `<em>${tot}</em> of 36 stars · ${moonPieces(stars)} of 12 moon pieces`;
    const list = $('mapList'), H = 118, top = 70, W = list.clientWidth || 600;
    const pts = LEVELS.map((_, i) => ({ x: 50 + Math.sin(i * 1.25) * 26, y: top + i * H }));
    list.style.height = (top + LEVELS.length * H) + 'px';
    const next = LEVELS.findIndex((_, i) => !stars[i] && unlocked(stars, i));
    let svg = `<svg viewBox="0 0 100 ${top + LEVELS.length * H}" preserveAspectRatio="none">`;
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; svg += `<path class="trail ${stars[i] ? 'done' : ''}" d="M${a.x} ${a.y} C${a.x} ${a.y + H / 2} ${b.x} ${b.y - H / 2} ${b.x} ${b.y}"/>` }
    svg += '</svg>';
    list.innerHTML = svg + LEVELS.map((L, i) => {
      const s = stars[i], un = unlocked(stars, i), cls = s ? 'done' : !un ? 'locked' : i === next ? 'next' : '';
      return `<button class="node ${cls}" data-i="${i}" style="left:${pts[i].x}%;top:${pts[i].y}px"><i>${un ? i + 1 : '·'}</i><b>${L.name}</b><span class="st">${[0, 1, 2].map(k => `<u class="${k < s ? 'on' : ''}">★</u>`).join('')}</span></button>`;
    }).join('');
    list.querySelectorAll('.node').forEach(b => b.onclick = () => {
      const i = +b.dataset.i; audio.click();
      if (!unlocked(stars, i)) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return }
      openIntro(i);
    });
    const el = list.querySelector('.node.next') || list.querySelector('.node'); if (el) setTimeout(() => el.scrollIntoView({ block: 'center' }), 30);
  }
  $('mapBack').onclick = () => openMenu();

  // ---- level intro (story card + mission), then play
  function openIntro(i) {
    show('menu', false); show('lobby', false); show('map', false); show('over', false); show('intro'); G.state = 'intro';
    const L = LEVELS[i]; G.pending = i;
    $('inNum').textContent = `Glade ${i + 1} of 12`; $('inName').textContent = L.name;
    $('inStory').innerHTML = L.story.join('<br>');
    const who = L.sleepers.length > 1 ? L.sleepers.map(k => NAME_OF[k]).join(', ').replace(/, ([^,]*)$/, ' and $1') : NAME_OF[L.sleepers[0]];
    $('inMis').innerHTML = `<div><u>★</u>Wake ${who}</div><div><u>★</u>${missionText(L.m)}</div><div><u>★</u>Wake ${L.sleepers.length > 1 ? 'them' : 'it'} fully (80% or more)</div>`;
    $('inCam').innerHTML = ''; $('readyStat').textContent = '';
    const lp = MODE === 'solo' || !P.some(p => p && p.remote);
    if (lp && ctl === 'cam') {
      $('inCam').appendChild(cam.preview); $('readyStat').textContent = 'Starting the camera…';
      cam.start(t => $('readyStat').textContent = t).then(() => { camReady = true; $('readyStat').textContent = 'Raise a hand: your fireflies will follow it.' })
        .catch(e => { $('readyStat').textContent = 'Camera unavailable, so you will play with the mouse. (' + (e.message || e) + ')'; setCtl('normal') });
    } else if (lp && ctl === 'tilt') $('readyStat').textContent = 'Hold the phone comfortably. Tilt to move your fireflies.';
    else if (lp) $('readyStat').textContent = isTouch ? 'Drag your finger to move your fireflies.' : 'Move the mouse to move your fireflies.';
    else $('readyStat').textContent = 'Phones: tilt (or drag) to move your fireflies.';
  }
  $('inGo').onclick = async () => {
    audio.unlock(); audio.start();
    if (ctl === 'tilt' && isTouch) { await tilt.start(); tilt.recenter() }
    if (isTouch) shake.start();
    show('intro', false); startLevel(G.pending);
  };
  $('inBack').onclick = () => openMap();

  function startLevel(i) {
    stopAttract();
    buildLevel(i);
    // players: phones on the big screen; else one local player
    const remotes = P.filter(p => p && p.remote);
    if (!remotes.length && !local()) addPlayer(0);
    if (remotes.length && local()) removePlayer(local().idx);
    for (const p of P) if (p) { p.sp.first = true; p.wand.aim(0, -0.1); p.wand.x = 0; p.wand.y = -0.1 }
    G.s = 0; G.v = 0; G.next = 0; G.mothT = 0; G.wake = 0.06; G.sumWake = 0; G.endT = 0; G.orb = null; G.lookB = 0;
    G.st = { gathered: 0, lost: 0, scattered: 0, blue: 0, flashes: 0 };
    placeCamera(0, true);
    for (const p of P) if (p) { wandWorld(p.wand, p.sp.target); swarm.seed(p.idx, 12) }
    G.state = 'walk'; show('hud'); renderBar(); $('hName').textContent = G.L.name;
    show('flashB', isTouch && MODE === 'solo'); show('tiltB', isTouch && MODE === 'solo' && ctl === 'tilt');
    $('camPip').innerHTML = ''; if (local() && ctl === 'cam' && cam.st.on) { $('camPip').appendChild(cam.preview); $('camPip').classList.add('show') } else $('camPip').classList.remove('show');
    hint(MODE === 'screen' ? 'Sweep your fireflies through the glowing clouds' : ctl === 'cam' ? 'Move your hand to sweep through the firefly clouds' : ctl === 'tilt' && tiltOn ? 'Tilt to sweep through the firefly clouds' : 'Sweep through the glowing clouds to gather fireflies');
    setTimeout(() => hint(''), 5000);
    if (G.L.moths && G.li === 2) setTimeout(() => G.state === 'walk' && hint('Gloom moths! Flick your wand at them'), 12000);
  }

  // ---- camera along the path
  const camPos = new THREE.Vector3(), lookW = new THREE.Vector3(), lookS = new THREE.Vector3();
  function placeCamera(s, snap, t = 0) {
    const F = G.forest, f = F.frame(s), h = F.H(s, 0);
    camPos.set(f.x, h + 2.05 + Math.sin(t * 0.9) * 0.05, f.z);
    const fa = F.frame(s + 12); lookW.set(fa.x, F.H(s + 12, 0) + 1.55 + Math.sin(t * 0.6) * 0.05, fa.z);
    if (G.lookB > 0 && G.sl[G.next]) { const foc = G.sl[G.next].S.group.localToWorld(G.sl[G.next].S.focus.clone()); lookW.lerp(foc, smooth(0, 1, G.lookB)) }
    if (snap) lookS.copy(lookW); else lookS.lerp(lookW, 0.06);
    camera.position.copy(camPos); camera.lookAt(lookS);
  }

  // ---- the trace at a glade
  let lastTraceIdx = 0;
  function startTrace() {
    const sl = G.sl[G.next]; G.state = 'trace'; G.wT = 0;
    moths.clearAll();
    const foc = sl.S.group.localToWorld(sl.S.focus.clone()).project(camera);
    tracer.start(SHAPE_OF[sl.kind], { x: (foc.x + 1) / 2 * innerWidth, y: (1 - foc.y) / 2 * innerHeight });
    lastTraceIdx = 0; hint('Bring your fireflies to the bright light, then follow the line');
    pop(`Trace the ${SHAPE_OF[sl.kind] === 'moon' ? 'crescent' : SHAPE_OF[sl.kind]}`);
  }
  function finishTrace() {
    const sl = G.sl[G.next], acc = tracer.accuracy;
    const count = P.reduce((a, p) => a + (p ? p.sp.count : 0), 0), need = 25 + G.li * 8;
    const amount = clamp(acc * 0.8 + Math.min(1, count / need) * 0.2, 0.2, 1);
    sl.amount = amount; sl.done = true; sl.S.wake(amount); G.sumWake += amount;
    const foc = sl.S.group.localToWorld(sl.S.focus.clone());
    for (const p of P) if (p) swarm.stream(p.idx, foc, 0.55);
    swarm.sparks(foc, 120, 0xbff8ee, 6, 0.16, 2.2, 0.3); swarm.sparks(foc, 60, 0xffb6dc, 4, 0.12, 2.4, 0.5);
    audio.wake(amount); tracer.stop(); hint('');
    const name = NAME_OF[sl.kind]; pop(`${name[0].toUpperCase() + name.slice(1)} wakes · ${Math.round(amount * 100)}%`);
    G.state = 'wake'; G.wT = 0;
    const u = $('hBar').querySelector(`u[data-j="${G.next}"]`); u && u.classList.add('on');
  }

  // ---- end of the level: a piece of the moon flies home, then stars
  function launchOrb() {
    const sl = G.sl[G.sl.length - 1]; const from = sl.S.group.localToWorld(sl.S.focus.clone());
    const orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xe8fff8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); orb.scale.setScalar(2.4); scene.add(orb);
    G.orb = { orb, from, t: 0 }; audio.moon(); hint('A piece of the moon goes home');
  }
  function endLevel() {
    G.state = 'over'; show('flashB', false); show('tiltB', false); hint('');
    const L = G.L, ms = missionState(L.m, G.st), avg = G.sumWake / G.sl.length;
    const got = [true, ms.done && !ms.fail, avg >= 0.8];
    const n = got.filter(Boolean).length; const before = stars[G.li];
    stars = saveStars(G.li, n); G.firstTime = !before;
    $('ovNum').textContent = `Glade ${G.li + 1} of 12`; $('ovT').textContent = G.li === 11 && moonPieces(stars) === 12 ? 'The moon is whole again' : `${L.name} is awake`;
    $('ovStars').querySelectorAll('i').forEach((e, k) => { e.classList.toggle('on', k < n); e.style.animationDelay = (0.25 + k * 0.25) + 's' });
    const who = L.sleepers.length > 1 ? 'every sleeper' : NAME_OF[L.sleepers[0]];
    $('ovGoals').innerHTML = [`Woke ${who}`, `${missionText(L.m)} (${ms.txt})`, `Woke ${L.sleepers.length > 1 ? 'them' : 'it'} fully: ${Math.round(avg * 100)}%`].map((t, k) => `<div class="goal ${got[k] ? 'ok' : ''}">${t}</div>`).join('');
    const count = P.reduce((a, p) => a + (p ? p.sp.count : 0), 0);
    $('ovStats').innerHTML = `<div><b>${G.st.gathered}</b><span>gathered</span></div><div><b>${count}</b><span>still with you</span></div><div><b>${G.st.scattered}</b><span>moths scattered</span></div>`;
    $('ovStory').textContent = G.li === 11 ? (moonPieces(stars) === 12 ? 'The forest is awake, and the moon shines again. Thank you, little Jugnu.' : `The Moon Tree is awake. ${12 - moonPieces(stars)} more piece${12 - moonPieces(stars) > 1 ? 's' : ''} still sleep in the glades you haven't woken.`) : `${moonPieces(stars)} of 12 moon pieces are back in the sky.`;
    $('ovNext').classList.toggle('hide', G.li >= 11);
    show('over');
  }
  $('ovNext').onclick = () => openIntro(Math.min(11, G.li + 1));
  $('ovRe').onclick = () => openIntro(G.li);
  $('ovMap').onclick = () => openMap();

  // ---- pause
  function togglePause() { G.paused = !G.paused; show('pause', G.paused) }
  $('hPause').onclick = togglePause; $('pzGo').onclick = togglePause;
  $('pzRe').onclick = () => { G.paused = false; show('pause', false); openIntro(G.li) };
  $('pzMap').onclick = () => { G.paused = false; show('pause', false); openMap() };
  $('pzHome').onclick = () => { G.paused = false; show('pause', false); openMenu() };
  document.addEventListener('visibilitychange', () => { if (document.hidden && ['walk', 'trace'].includes(G.state) && !G.paused) togglePause() });

  // ---- attract mode behind the menus: drift along the first glade with a swarm drawing loops
  let attract = false;
  function startAttract() {
    if (attract) return; attract = true;
    if (!G.forest || G.li !== 0) buildLevel(0);
    for (const p of P) if (p && p.local) removePlayer(p.idx);
    G.attractP = addPlayer(4); // a slot of its own, so phones joining keep numbers 1 to 4 G.attractP.local = false; G.attractP.attract = true;
    G.s = 6; G.lookB = 0; G.st = null; placeCamera(G.s, true); wandWorld(G.attractP.wand, G.attractP.sp.target); swarm.seed(G.attractP.idx, 70);
  }
  function stopAttract() { if (!attract) return; attract = false; if (G.attractP) removePlayer(G.attractP.idx); G.attractP = null }

  // ---- main loop
  let last = performance.now(), fpsAvg = 60, lastRes = 0;
  const FIXDT = window.__fgDt || 0;
  function frame(nowT) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.05, (nowT - last) / 1000); last = nowT; if (FIXDT) dt = FIXDT;
    fpsAvg += (1 / Math.max(dt, 1e-3) - fpsAvg) * 0.05;
    if (!G.paused) step(dt);
    R.render();
    // keep the frame rate up on slower devices
    if (!qs.has('fixres') && nowT - lastRes > 3000) { lastRes = nowT; const max = Math.min(devicePixelRatio, [1, 1.5, 2][Q]); const npr = fpsAvg < 40 ? Math.max(0.6, R.pr - 0.2) : fpsAvg > 56 ? Math.min(max, R.pr + 0.1) : R.pr; if (Math.abs(npr - R.pr) > 0.01) R.setPR(npr) }
  }
  function step(dt) {
    G.t += dt; const t = G.t, F = G.forest;
    // move along the path
    if (G.state === 'walk') {
      const sl = G.sl[G.next], stop = sl ? sl.stop : G.L.len + 60;
      const target = Math.min(3.7, Math.sqrt(Math.max(0, 2 * 1.1 * (stop - G.s))));
      G.v += (target - G.v) * Math.min(1, dt * 1.5); G.s += G.v * dt;
      if (sl && stop - G.s < 0.4) { G.lookB = Math.min(1, G.lookB + dt * 0.8); if (G.lookB >= 1 || stop - G.s < 0.05) startTrace() }
      else if (sl && stop - G.s < 12) G.lookB = Math.min(1, G.lookB + dt * 0.35);
      // gloom moths
      if (G.L.moths && G.s > 22 && sl) { G.mothT += dt * G.L.moths; if (G.mothT >= 1) { G.mothT = 0; const ps = P.filter(Boolean); if (moths.alive() < 2 + Math.round(G.L.moths * 10) && ps.length) moths.spawn(camera, ps[Math.floor(Math.random() * ps.length)].idx) } }
    } else if (G.state === 'trace') {
      G.lookB = Math.min(1, G.lookB + dt * 0.8);
      const wands = P.filter(Boolean).map(p => Object.assign(wandPx(p.wand), { id: p.idx }));
      if (tracer.update(dt, wands)) finishTrace();
      else { const k = Math.floor(tracer.progress * 20); if (k > lastTraceIdx) { lastTraceIdx = k; audio.traceStep(tracer.progress) } if (tracer.started && G.wT < 1) { hint('Follow the line'); G.wT = 1 } }
    } else if (G.state === 'wake') {
      G.wT += dt;
      if (G.wT > 4.5) {
        G.next++; G.lookB = 0;
        if (G.next < G.sl.length) { G.state = 'walk'; G.v = 0 } else { G.state = 'ending'; G.endT = 0; launchOrb() }
      }
    } else if (G.state === 'ending') {
      G.endT += dt; G.lookB = Math.max(0, 1 - G.endT * 0.5);
      if (G.orb) {
        const o = G.orb; o.t += dt / 3.2; const k = smooth(0, 1, o.t), to = camera.position.clone().addScaledVector(MOON_DIR, 400);
        o.orb.position.lerpVectors(o.from, to, k).y += Math.sin(k * Math.PI) * 30; o.orb.scale.setScalar(2.4 + k * 30);
        if (o.t >= 1) { scene.remove(o.orb); G.orb = null; const lit = stars.slice(); lit[G.li] = Math.max(1, lit[G.li]); setMoon(lit); pop('A piece of the moon returns'); audio.wake(1) }
      }
      if (G.endT > 5.2) endLevel();
    } else if (attract) {
      G.s += dt * 0.7; if (G.s > 120) G.s = 6;
      const w = G.attractP.wand; w.aim(Math.sin(t * 0.45) * 0.55, -0.05 + Math.sin(t * 0.9) * 0.28);
    }
    if (F) {
      placeCamera(G.s, false, t);
      F.update(dt, t);
      // the grove brightens as its sleepers wake
      const woke = G.sl.reduce((a, s) => a + (s.done ? s.amount : 0), 0) / Math.max(1, G.sl.length);
      G.wake += ((attract ? 0.25 : 0.08 + woke * 0.92) - G.wake) * Math.min(1, dt * 0.6);
      F.glowU.uWake.value = G.wake; F.shaftU.uMoon.value = moonFill;
      for (const s of G.sl) s.S.update(dt, t);
      if (!attract && G.st) { const count = P.reduce((a, p) => a + (p ? p.sp.count : 0), 0); audio.setGrow(woke * 0.75 + Math.min(1, count / 160) * 0.35, moonPieces(stars) / 24) }
    }
    // wands -> swarm targets
    const lp = local();
    if (lp && !lp.attract) {
      if (ctl === 'cam' && cam.live()) { const a = cam.read(); lp.wand.aim(a.x, a.y) }
      else if (ctl === 'tilt' && tiltOn && isTouch) { const a = tiltAim(tilt); if (a) lp.wand.aim(a.x, a.y) }
      const kx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0), ky = (keys.ArrowUp || keys.w ? 1 : 0) - (keys.ArrowDown || keys.s ? 1 : 0);
      if (kx || ky) lp.wand.aim(lp.wand.tx + kx * dt * 1.6, lp.wand.ty + ky * dt * 1.6);
    }
    for (const p of P) if (p) { p.wand.update(dt); wandWorld(p.wand, p.sp.target); const px = wandPx(p.wand); if (G.state === 'walk' || G.state === 'trace') tracer.pushWand(p.idx, px.x, px.y, t); }
    swarm.update(dt, t, 2.1);
    camVel.subVectors(camera.position, camPrev).divideScalar(Math.max(dt, 1e-3)); camPrev.copy(camera.position);
    moths.update(dt, t, swarm.players, camera, camVel);
    // Jugnu floats ahead, leaning toward your fireflies
    {
      const fwd = camera.getWorldDirection(new THREE.Vector3()), right = new THREE.Vector3().crossVectors(fwd, camera.up).normalize();
      const p0 = P.find(Boolean), wx = p0 ? p0.wand.x : 0;
      const target = camera.position.clone().addScaledVector(fwd, 3.0).addScaledVector(right, (-0.95 + wx * 0.3) * Math.min(1, camera.aspect * 0.9) + Math.sin(t * 0.7) * 0.08).add(new THREE.Vector3(0, -0.78 + Math.sin(t * 1.6) * 0.06, 0));
      if (spirit.position.lengthSq() === 0) spirit.position.copy(target);
      spirit.position.lerp(target, Math.min(1, dt * 3)); spirit.rotation.y = Math.atan2(-fwd.x, -fwd.z) + Math.PI; spirit.rotation.z = -wx * 0.25;
      spirit.userData.light.intensity = 0.9 + Math.sin(t * 2.3) * 0.12;
      if (Math.random() < dt * 14) swarm.sparks(spirit.position.clone().add(new THREE.Vector3(0, -0.12, 0)), 1, 0x9ff8e0, 0.25, 0.05, 1.1, -0.2);
    }
    // sky follows the camera
    sky.group.position.copy(camera.position); sky.U.uTime.value = t;
    moon.group.position.copy(camera.position).addScaledVector(MOON_DIR, 420); moon.group.lookAt(camera.position);
    moonFill = moon.update(dt, t); sky.U.uWake.value = moonFill;
    moonL.intensity = 0.18 + moonFill * 0.55; hemi.intensity = 0.3 + moonFill * 0.3 + G.wake * 0.12;
    moonL.position.copy(camera.position).addScaledVector(MOON_DIR, 50); moonL.target.position.copy(camera.position);
    // point sizes in pixels
    const px = innerHeight * R.pr / (2 * Math.tan(camera.fov * Math.PI / 360));
    swarm.U.uPx.value = px; sky.stars.material.uniforms.uPx.value = R.pr; for (const u of uPxList) u.value = px;
    // overlay (trace + wand trails)
    tracer.draw(t, Object.fromEntries(P.filter(Boolean).map(p => [p.idx, HEX(PCOL[p.idx])])));
    if (G.state !== 'walk' && G.state !== 'trace') for (const p of P) if (p) tracer.dropWand(p.idx);
    hudTick(dt);
  }
  let moonFill = 0; const camVel = new THREE.Vector3(), camPrev = new THREE.Vector3();
  function setMoon(lit) { moon.pieces.forEach((p, i) => p.target = lit[i] > 0 ? 1 : 0) }
  let hudT = 0;
  function hudTick(dt) {
    hudT += dt; if (hudT < 0.1 || !G.st || !['walk', 'trace', 'wake', 'ending'].includes(G.state)) return; hudT = 0;
    const ps = P.filter(Boolean), count = ps.reduce((a, p) => a + p.sp.count, 0);
    $('hN').textContent = count;
    $('plist').innerHTML = ps.length > 1 ? ps.map(p => `<div class="ffc"><i style="background:${HEX(PCOL[p.idx])};box-shadow:0 0 10px 2px ${HEX(PCOL[p.idx])}"></i>${p.sp.count}</div>`).join('') : '';
    const ms = missionState(G.L.m, G.st), e = $('hMisT');
    e.textContent = `${missionText(G.L.m)} · ${ms.txt}`; e.className = ms.fail ? 'fail' : (ms.done && G.L.m.k !== 'keep' && G.L.m.k !== 'noflash') ? 'ok' : '';
    const bi = $('hBarI'); if (bi) bi.style.width = clamp(G.s / G.L.len * 100, 0, 100) + '%';
  }

  // ---- boot
  setMoon(stars); moon.pieces.forEach(p => p.lit = p.target);
  buildLevel(0);
  requestAnimationFrame(t => { last = t; requestAnimationFrame(frame) });
  setTimeout(() => $('loading').classList.add('done'), 200);
  if (MODE === 'screen') { openRoom().then(() => {}); G.state = 'menu'; startAttract() } else openMenu();
  if (!isTouch && ctl === 'cam') setTimeout(() => loadTracker().catch(() => {}), 1500);

  // test hooks
  window.__fg = { cam, G, P, swarm, moths, tracer, camera, R, openIntro, startLevel, openMap, openMenu, endLevel, setMoon, stars: () => stars, step, finishTrace, startTrace };
}
