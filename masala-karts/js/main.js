// Masala Karts: app shell. Home, big-screen lobby, split-screen race view, results, and the phone wheel.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { TRACKS, buildTrack } from './track.js?v=8';
import { RACERS } from './kart.js?v=8';
import { createRace, ITEMS } from './race.js?v=8';
import { makeFx } from './fx.js?v=8';
import { createAudio } from './audio.js?v=8';
import { makeTilt } from './tilt.js?v=8';
import { host, join, newCode } from './net.js?v=8';
import { makeCamera, preloadTracker } from './camera.js?v=8';
import { clamp, lerp, smooth, wrapAng } from './util.js?v=8';

const $ = id => document.getElementById(id);
const isTouch = matchMedia('(pointer:coarse)').matches || ('ontouchstart' in window && innerWidth < 1100);
if (isTouch) document.body.classList.add('touch');
const qs = new URLSearchParams(location.search);
const Q = qs.has('q') ? clamp(+qs.get('q'), 0, 2) : (isTouch ? 1 : 2);
const A = createAudio();
const LAPS = qs.has('laps') ? clamp(+qs.get('laps'), 1, 9) : 3;
let toastT = 0;
function toast(t, ms = 2600) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms) }
const vib = p => { try { navigator.vibrate && navigator.vibrate(p) } catch (e) {} };
const ord = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
const ordHTML = n => { const o = ord(n); return o.slice(0, -2) + '<sup>' + o.slice(-2) + '</sup>' };
const fmt = t => { if (!(t > 0)) return '--:--.--'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2) };
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('.sheet').classList.add('hide')));
addEventListener('hashchange', () => location.reload());

// ---------------------------------------------------------------- racer picker (shared by all modes)
function racerPicker({ title, sub, go, taken = {}, players = false, onGo }) {
  $('pickTitle').textContent = title; $('pickSub').textContent = sub; $('pickGo').textContent = go;
  $('nPlayers').classList.toggle('hide', !players);
  let sel = localStorage.getItem('mk-racer') || 'tara';
  if (taken[sel]) sel = (RACERS.find(r => !taken[r.id]) || RACERS[0]).id;
  let n = 1;
  const draw = () => {
    $('racers').innerHTML = RACERS.map(r => `<button class="racer${r.id === sel ? ' on' : ''}" data-id="${r.id}" ${taken[r.id] ? 'disabled' : ''}><i style="background:${r.paint}"></i><b>${r.name}</b><small>${r.spd > 0.7 ? 'Top speed' : r.acc > 0.65 ? 'Quick start' : r.han > 0.65 ? 'Handling' : 'All-round'}</small></button>`).join('');
    $('racers').querySelectorAll('.racer').forEach(b => b.onclick = () => { sel = b.dataset.id; draw() });
  };
  $('nPlayers').querySelectorAll('.chip').forEach(c => c.onclick = () => { n = +c.dataset.n; $('nPlayers').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)) });
  draw();
  $('pickSheet').classList.remove('hide');
  $('pickGo').onclick = () => { localStorage.setItem('mk-racer', sel); $('pickSheet').classList.add('hide'); onGo(RACERS.find(r => r.id === sel), n) };
  return { update(t) { taken = t; if (taken[sel]) sel = (RACERS.find(r => !taken[r.id]) || RACERS[0]).id; draw() } };
}

// ---------------------------------------------------------------- touch pad (phone solo + controller)
function makePad(onItem) {
  const st = { drift: 0, brake: 0, gas: 0, item: 0, touchSteer: 0, touchOn: false, L: 0, R: 0, btnSteer: 0, btnOn: false };
  let driftBtn = 0;
  const steerHeld = () => st.L || st.R;
  const hold = (el, key, onUp) => {
    const dn = e => { e.preventDefault(); st[key] = 1; el.classList.add('down'); vib(12) };
    const up = e => { st[key] = 0; el.classList.remove('down'); onUp && onUp() };
    el.addEventListener('pointerdown', dn); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
  };
  // steering buttons. DRIFT also stays on while you keep turning after you let go of it, so one thumb can steer
  // and the other just taps DRIFT going into a bend: let go of the turn and the turbo fires
  const steerUp = () => { if (!steerHeld() && !driftBtn) st.drift = 0 };
  hold($('bLeft'), 'L', steerUp); hold($('bRight'), 'R', steerUp);
  const dEl = $('bDrift');
  const dDn = e => { e.preventDefault(); driftBtn = 1; st.drift = 1; dEl.classList.add('down'); vib(12) };
  const dUp = () => { driftBtn = 0; dEl.classList.remove('down'); if (!steerHeld()) st.drift = 0 };
  dEl.addEventListener('pointerdown', dDn); dEl.addEventListener('pointerup', dUp); dEl.addEventListener('pointercancel', dUp); dEl.addEventListener('pointerleave', dUp);
  hold($('bBrake'), 'brake'); hold($('bGas'), 'gas');
  $('bItem').addEventListener('pointerdown', e => { e.preventDefault(); st.item = 1; $('bItem').classList.add('down'); onItem && onItem(); setTimeout(() => { st.item = 0; $('bItem').classList.remove('down') }, 140) });
  // touch steering: drag sideways in the middle of the screen (phone-only mode without a tilt sensor)
  const z = $('steerZone'); let id = null, x0 = 0;
  z.addEventListener('pointerdown', e => { id = e.pointerId; x0 = e.clientX; z.setPointerCapture(id) });
  z.addEventListener('pointermove', e => { if (e.pointerId === id) st.touchSteer = clamp((e.clientX - x0) / (innerWidth * 0.14), -1, 1) });
  const end = e => { if (e.pointerId === id) { id = null; st.touchSteer = 0 } };
  z.addEventListener('pointerup', end); z.addEventListener('pointercancel', end);
  // smooth the buttons into a steering value: quick to turn, quicker to straighten
  let lt = performance.now();
  st.update = () => {
    const t = performance.now(), dt = Math.min(0.1, (t - lt) / 1000); lt = t;
    const want = st.R - st.L;
    st.btnSteer += clamp(want - st.btnSteer, -dt * (want === 0 ? 9 : 5), dt * (want === 0 ? 9 : 5));
    st.btnOn = want !== 0 || Math.abs(st.btnSteer) > 0.02;
    return st.btnSteer;
  };
  return st;
}

function tiltSteer(tilt) { if (!tilt.live()) return null; return clamp(dz(tilt.st.roll / 30, 0.05), -1, 1) * (tilt.st.invert ? -1 : 1) }

// ---------------------------------------------------------------- phone as controller
async function startController(code) {
  $('loading').classList.add('done'); $('ctrl').classList.remove('hide');
  const tilt = makeTilt(); let useTilt = localStorage.getItem('mk-tilt2') === '1';
  const pad = makePad(() => send(true));
  let me = { racer: null, name: '' }, room = null, state = 'lobby', hud = {}, taken = {}, picker = null;
  const setStatus = t => $('cStatus').innerHTML = t;
  const who = () => { const r = RACERS.find(x => x.id === me.racer); $('cWho').innerHTML = r ? `<i style="background:${r.paint}"></i>${r.name}` : '' };
  // steering: the big arrow buttons always work; tilting the phone is an extra you can switch on
  const updTouch = () => { $('cTouch').textContent = useTilt ? 'Tilt: on' : 'Tilt: off'; $('cTouch').classList.toggle('on', useTilt) };
  $('cTouch').onclick = () => { useTilt = !useTilt; localStorage.setItem('mk-tilt2', useTilt ? '1' : '0'); updTouch(); if (useTilt) { tilt.start(); toast('Tilt the phone like a steering wheel. The arrows still work.', 3000) } };
  $('cFull').onclick = () => { try { document.documentElement.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}) } catch (e) {} };
  updTouch();
  let wake = null; const keepAwake = async () => { try { wake = await navigator.wakeLock.request('screen') } catch (e) {} };
  const pick = () => {
    picker = racerPicker({
      title: 'Pick your racer', sub: 'Racers other phones already took are greyed out.', go: 'Ready', taken,
      onGo: r => { me.racer = r.id; room && room.presence(me); who(); useTilt && tilt.start(); keepAwake(); A.init(); render() },
    });
  };
  $('cPick').onclick = pick;
  $('cStart').onclick = () => { room && room.emit('start', {}); useTilt && tilt.start() };
  $('cAgain').onclick = () => { room && room.emit('again', {}); useTilt && tilt.start() };
  function render() {
    const inRace = state === 'race';
    $('pad').classList.toggle('hide', !inRace); document.body.classList.toggle('ctrlRace', inRace);
    $('cPick').classList.toggle('hide', inRace);
    $('cStart').classList.toggle('hide', state !== 'lobby' || !me.racer);
    $('cAgain').classList.toggle('hide', state !== 'results');
    if (!room) return;
    if (!me.racer) setStatus('Pick a racer to join the race.');
    else if (state === 'lobby') setStatus(hud.full ? 'The race is full (4 players). You can watch.' : 'You\'re in! Steer with the big arrow buttons (or switch on Tilt). Start the race here or on the big screen.');
    else if (state === 'results') setStatus(hud.place ? `You finished <b>${ord(hud.place)}</b>${hud.time ? ' in ' + fmt(hud.time) : ''}.` : 'Race over.');
  }
  try { setStatus('Connecting to ' + code + '…'); room = await join(code) }
  catch (e) { setStatus('Could not join <b>' + code + '</b>: ' + (e.code || 'error') + '.<br>Check the code on the big screen. <a href="./" style="color:var(--accent)">Back</a>'); return }
  room.onLost = () => setStatus('Lost the big screen. <a href="" style="color:var(--accent)">Reconnect</a>');
  me.name = localStorage.getItem('mk-name') || '';
  room.on('lobby', d => {
    taken = {}; for (const [rid, pid] of Object.entries(d.taken || {})) if (pid !== d.you) taken[rid] = 1;
    if (d.racer && d.racer !== me.racer) { me.racer = d.racer; who() }
    if (!d.racer && me.racer && taken[me.racer]) { me.racer = null; who(); toast('Someone else took that racer. Pick another.'); pick() }
    picker && picker.update(taken);
    state = d.state; hud.full = d.full; render();
  });
  room.on('hud', d => { hud = Object.assign(hud, d); if (d.state && d.state !== state) { state = d.state; render() } });
  room.on('buzz', d => vib(d.p || 40));
  room.on('res', d => { hud.place = d.place; hud.time = d.time; state = 'results'; render() });
  if (localStorage.getItem('mk-racer')) { me.racer = localStorage.getItem('mk-racer'); room.presence(me); who() }
  room.presence(me);
  render();
  if (!me.racer) pick();
  else setStatus('Connected! Pick your racer and tap <b>Ready</b>.'), pick();
  // input loop
  let last = 0, lastSent = '';
  function send(force) {
    const bs = pad.update();
    let steer = pad.btnOn ? bs : useTilt ? (tiltSteer(tilt) ?? 0) : 0;
    const msg = { s: Math.round(steer * 100) / 100, b: pad.brake, d: pad.drift, i: pad.item, g: pad.brake ? 0 : 1 };
    const j = JSON.stringify(msg);
    const now = performance.now();
    if (force || j !== lastSent || now - last > 120) { room.emit('in', msg); lastSent = j; last = now }
    return steer;
  }
  let ticks = 0;
  (function loop() {
    requestAnimationFrame(loop);
    if (!room) return;
    const steer = state === 'race' ? send(false) : (useTilt ? (tiltSteer(tilt) || 0) : 0);
    $('cWheel').style.transform = `rotate(${steer * 90}deg)`;
    $('tiltBar').firstElementChild.style.left = (50 + steer * 48) + '%';
    if (++ticks % 10 === 0) {
      $('cPlace').innerHTML = state === 'race' && hud.place ? ordHTML(hud.place) : '';
      if (hud.roll) $('bItem').textContent = '🎲'; else if (hud.item) $('bItem').textContent = ITEMS[hud.item].icon; else $('bItem').innerHTML = '<small>ITEM</small>';
      if (state === 'race') setStatus(hud.lap ? `Lap ${Math.min(hud.lap, hud.laps)}/${hud.laps}${useTilt && !tilt.live() ? ' · tilt not detected: use the arrows' : ''}` : 'Get ready! The kart drives itself. Steer with the arrows, tap DRIFT going into a bend.');
    }
  })();
}

// ---------------------------------------------------------------- the game (home / solo / big screen)
class MultiPass extends Pass {
  constructor(scene) { super(); this.scene = scene; this.views = []; this.needsSwap = false; this.onView = null }
  render(renderer, writeBuffer, readBuffer) {
    const rt = this.renderToScreen ? null : readBuffer;
    const W = rt ? rt.width : renderer.domElement.width, H = rt ? rt.height : renderer.domElement.height;
    renderer.setRenderTarget(rt); renderer.setScissorTest(false); renderer.clear();
    for (const v of this.views) {
      const x = Math.round(v.r.x * W), y = Math.round((1 - v.r.y - v.r.h) * H), w = Math.round(v.r.w * W), h = Math.round(v.r.h * H);
      if (rt) { rt.viewport.set(x, y, w, h); rt.scissor.set(x, y, w, h); rt.scissorTest = true; renderer.setRenderTarget(rt) }
      this.onView && this.onView(v, h);
      renderer.render(this.scene, v.cam);
      renderer.shadowMap.needsUpdate = false;
    }
    if (rt) { rt.viewport.set(0, 0, W, H); rt.scissor.set(0, 0, W, H); rt.scissorTest = false }
  }
}

function startGame(mode) {
  const renderer = new THREE.WebGLRenderer({ antialias: Q >= 1, powerPreference: 'high-performance' });
  const pr = Math.min(devicePixelRatio, [1, 1.5, 2][Q]);
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = Q > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  $('view').appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#b9cfdc', 160, 1400);
  const hemi = new THREE.HemisphereLight('#bcd8f0', '#6f7d4e', 0.9); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1dc', 2.4); scene.add(sun); scene.add(sun.target);
  sun.castShadow = Q > 0; sun.shadow.mapSize.setScalar(Q === 2 ? 2048 : 1024);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  const fx = makeFx(scene, Q);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;

  // multisampled HDR target so edges stay smooth through the post effects
  const rt = new THREE.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, { type: THREE.HalfFloatType, samples: Q >= 1 ? 4 : 0 });
  const composer = new EffectComposer(renderer, rt);
  const multi = new MultiPass(scene); composer.addPass(multi);
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.45, 0.88);
  bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); if (any(isnan(texel)) || any(isinf(texel))) texel = vec4(0.); texel = min(texel, vec4(64.));');
  bloom.materialHighPassFilter.needsUpdate = true;
  if (Q > 0) composer.addPass(bloom);
  composer.addPass(new OutputPass());
  // finishing touch per view: a little contrast and colour, a soft vignette, and speed streaks at the edges on a boost
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uN: { value: 1 }, uR: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 1, 1)) }, uB: { value: [0, 0, 0, 0] }, uT: { value: 0 }, uSat: { value: 1.08 }, uCon: { value: 1.06 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform int uN; uniform vec4 uR[4]; uniform float uB[4]; uniform float uT,uSat,uCon; varying vec2 vUv;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){
        vec4 c=texture2D(tDiffuse,vUv);
        vec2 q=vec2(0.5); float b=0.;
        for(int i=0;i<4;i++){ if(i>=uN) break; vec4 r=uR[i]; if(vUv.x>=r.x&&vUv.x<=r.x+r.z&&vUv.y>=r.y&&vUv.y<=r.y+r.w){ q=(vUv-r.xy)/r.zw; b=uB[i]; } }
        vec2 d=q-0.5; float rr=length(d*vec2(1.25,1.));
        // speed streaks: radial lines near the edges when boosting
        if(b>0.01){ float a=atan(d.y,d.x); float l=step(0.86,h(vec2(floor(a*60.),floor(uT*14.)))); c.rgb=mix(c.rgb,vec3(1.),l*smoothstep(0.36,0.66,rr)*0.13*b); }
        float g=dot(c.rgb,vec3(0.299,0.587,0.114)); c.rgb=mix(vec3(g),c.rgb,uSat); c.rgb=(c.rgb-0.5)*uCon+0.5;
        c.rgb*=1.0-smoothstep(0.45,0.95,rr)*0.32;
        gl_FragColor=vec4(clamp(c.rgb,0.,1.),c.a);
      }`,
  });
  composer.addPass(grade);
  multi.onView = (v, hpx) => fx.setScale(hpx * 0.5 * v.cam.projectionMatrix.elements[5]);

  // ---------- track
  let T = null, trackId = localStorage.getItem('mk-track') || 'marine';
  if (!TRACKS.find(t => t.id === trackId)) trackId = 'marine';
  function loadTrack(id) {
    if (T) T.dispose();
    trackId = id; localStorage.setItem('mk-track', id);
    const def = TRACKS.find(t => t.id === id);
    T = buildTrack(def, scene, renderer, { q: Q });
    const th = def.theme;
    scene.fog.color.set(th.fog); scene.fog.near = th.fogNear; scene.fog.far = th.fogFar;
    hemi.color.set(th.hemiSky); hemi.groundColor.set(th.hemiGround); hemi.intensity = th.hemiI;
    sun.color.set(th.sunCol); sun.intensity = th.sunI;
    renderer.toneMappingExposure = th.exposure; bloom.strength = th.bloom;
    // environment reflections from the sky
    const es = new THREE.Scene(); const sk = T.sky.clone(); sk.scale.setScalar(100); es.add(sk);
    if (envRT) envRT.dispose(); envRT = pmrem.fromScene(es, 0.03, 0.1, 400);
    scene.environment = envRT.texture; scene.environmentIntensity = th.envI;
    drawMapBase();
    renderer.shadowMap.needsUpdate = true;
  }
  const chipsHTML = () => TRACKS.map(t => `<button class="chip${t.id === trackId ? ' on' : ''}" data-t="${t.id}">${t.name}</button>`).join('');
  function bindChips(el) { el.innerHTML = chipsHTML(); el.querySelectorAll('.chip').forEach(c => c.onclick = () => { if (c.dataset.t !== trackId) { loadTrack(c.dataset.t); attract.s = 0 } bindChips(el) }) }

  // ---------- minimap
  const mapC = $('mapC'), mg = mapC.getContext('2d'); let mapBase = null, mapF = null;
  function drawMapBase() {
    const S = 220; mapC.width = mapC.height = S;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.N; i++) { x0 = Math.min(x0, T.px[i]); x1 = Math.max(x1, T.px[i]); z0 = Math.min(z0, T.pz[i]); z1 = Math.max(z1, T.pz[i]) }
    const sc = (S - 30) / Math.max(x1 - x0, z1 - z0);
    mapF = (x, z) => [15 + (x - x0) * sc + ((S - 30) - (x1 - x0) * sc) / 2, 15 + (z - z0) * sc + ((S - 30) - (z1 - z0) * sc) / 2];
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const [w, col] of [[13, 'rgba(0,0,0,.45)'], [8, 'rgba(255,255,255,.9)'], [5, 'rgba(40,52,70,.95)']]) {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath();
      for (let i = 0; i <= T.N; i += 3) { const [x, y] = mapF(T.px[i % T.N], T.pz[i % T.N]); i ? g.lineTo(x, y) : g.moveTo(x, y) }
      g.closePath(); g.stroke();
    }
    const [sx, sy] = mapF(T.px[0], T.pz[0]); g.fillStyle = '#fff'; g.fillRect(sx - 5, sy - 5, 10, 10);
    mapBase = c;
  }
  function drawMap(R) {
    if (!mapBase) return;
    mg.clearRect(0, 0, mapC.width, mapC.height); mg.drawImage(mapBase, 0, 0);
    const ks = [...R.karts].sort((a, b) => a.human - b.human);
    for (const k of ks) {
      const [x, y] = mapF(k.x, k.z); mg.beginPath(); mg.arc(x, y, k.human ? 7.5 : 5, 0, 7);
      mg.fillStyle = k.R.paint; mg.fill(); mg.lineWidth = k.human ? 3 : 1.5; mg.strokeStyle = k.human ? '#fff' : 'rgba(0,0,0,.6)'; mg.stroke();
    }
  }

  // ---------- views (split screen)
  let views = [];
  const hudEl = $('hud');
  function makeView(k, r, label) {
    const cam = new THREE.PerspectiveCamera(70, 1, 0.3, 4000);
    const el = document.createElement('div'); el.className = 'vh';
    el.innerHTML = `<div class="lap"></div><div class="item">·</div><div class="place"></div><div class="speed"></div>${label ? `<div class="tag" style="border:2px solid ${k ? k.R.paint : '#fff'}">${label}</div>` : ''}<div class="msg"></div>`;
    hudEl.appendChild(el);
    const v = { cam, k, r, el, lap: el.querySelector('.lap'), item: el.querySelector('.item'), place: el.querySelector('.place'), speed: el.querySelector('.speed'), msg: el.querySelector('.msg'), msgT: 0, c: { h: k ? k.h : 0, fov: 70, y: 0 }, last: {}, wrongT: 0 };
    return v;
  }
  function layoutViews() {
    hudEl.querySelectorAll('.vsplit').forEach(e => e.remove());
    const n = views.length;
    const rects = n <= 1 ? [[0, 0, 1, 1]] : n === 2 ? [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]] : [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]];
    views.forEach((v, i) => {
      const [x, y, w, h] = rects[i]; v.r = { x, y, w, h };
      Object.assign(v.el.style, { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: h * 100 + '%' });
      v.cam.aspect = (w * innerWidth) / (h * innerHeight); v.cam.updateProjectionMatrix();
    });
    if (n >= 2) { const d = document.createElement('div'); d.className = 'vsplit'; Object.assign(d.style, { left: 0, right: 0, top: 'calc(50% - 2px)', height: '4px' }); hudEl.appendChild(d) }
    if (n >= 3) { const d = document.createElement('div'); d.className = 'vsplit'; Object.assign(d.style, { top: 0, bottom: 0, left: 'calc(50% - 2px)', width: '4px' }); hudEl.appendChild(d) }
    const S = n <= 1 ? Math.min(innerWidth, innerHeight) * 0.26 : Math.min(innerWidth, innerHeight) * 0.2;
    Object.assign(mapC.style, n <= 1 ? { left: 'max(14px,2%)', top: 'auto', bottom: '18%', width: S + 'px', height: S + 'px', transform: 'none' } : { left: '50%', top: '50%', bottom: 'auto', width: S + 'px', height: S + 'px', transform: 'translate(-50%,-50%)' });
  }
  function clearViews() { views.forEach(v => v.el.remove()); views = []; hudEl.innerHTML = '' }
  function msg(v, text, dur = 1.4, small = false) { v.msg.innerHTML = text; v.msg.classList.toggle('small', small); v.msg.classList.add('on'); v.msgT = dur }

  // attract camera (home and lobby): glide along the track
  const attract = { s: 0, cam: null };
  function attractView() { clearViews(); const v = makeView(null, null, ''); v.el.innerHTML = ''; attract.cam = v.cam; views = [v]; layoutViews() }
  function updAttract(dt, t) {
    attract.s = (attract.s + dt * 14) % T.N;
    const a = T.at(attract.s), b = T.at(attract.s + 30);
    const side = Math.sin(t * 0.07) * 10;
    attract.cam.position.set(a.x + a.nx * side, a.y + 6 + Math.sin(t * 0.11) * 3, a.z + a.nz * side);
    attract.cam.lookAt(b.x, b.y + 1.5, b.z);
    sun.position.set(attract.cam.position.x + T.sunDir.x * 120, T.sunDir.y * 120 + 20, attract.cam.position.z + T.sunDir.z * 120); sun.target.position.copy(attract.cam.position);
  }

  // ---------- inputs
  const keys = new Set();
  addEventListener('keydown', e => { keys.add(e.code); if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && race) e.preventDefault() });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  const KB = {
    kb1: { l: ['KeyA'], r: ['KeyD'], g: ['KeyW'], b: ['KeyS'], d: ['Space'], i: ['KeyE'] },
    kb2: { l: ['ArrowLeft'], r: ['ArrowRight'], g: ['ArrowUp'], b: ['ArrowDown'], d: ['ShiftRight', 'Slash'], i: ['Enter', 'NumpadEnter'] },
  };
  KB.kbAll = { l: [...KB.kb1.l, ...KB.kb2.l], r: [...KB.kb1.r, ...KB.kb2.r], g: [...KB.kb1.g, ...KB.kb2.g], b: [...KB.kb1.b, ...KB.kb2.b], d: [...KB.kb1.d, 'ShiftLeft', ...KB.kb2.d], i: [...KB.kb1.i, ...KB.kb2.i, 'KeyX'] };
  const anyK = l => l.some(c => keys.has(c));
  const kbSm = {};
  const tilt = makeTilt(); let pad = null;
  const remote = new Map(); // peer id -> {s,g,b,d,i,t}
  // ---------- webcam steering
  const cam = makeCamera(); let camAsk = null;
  function camTo(where) {
    const c = cam.preview; c.classList.remove('camCorner');
    if (where === 'sheet') $('camBox').appendChild(c);
    else if (where === 'corner') { document.body.appendChild(c); c.classList.add('camCorner') }
    else if (c.parentNode) c.parentNode.removeChild(c);
  }
  // show the camera sheet, start tracking, resolve when the player presses Race (null if they go back)
  function askCamera(go = 'Race!', n = 1) {
    return new Promise(res => {
      cam.setPlayers(n); $('camTwo').classList.toggle('hide', n !== 2);
      $('camSheet').classList.remove('hide'); camTo('sheet'); $('camGo').textContent = go; $('camGo').disabled = true;
      const stat = $('camStat');
      const tick = setInterval(() => {
        if (!cam.st.on) return;
        const r = cam.read();
        $('camWheel').style.transform = `rotate(${r.steer * 90}deg)`;
        if (n === 2) {
          const l0 = cam.live(0), l1 = cam.live(1);
          $('camGo').disabled = !(l0 && l1); stat.className = l0 && l1 ? 'ok' : 'bad';
          stat.textContent = `P1 (left): ${l0 ? 'ready' : 'show one hand'} · P2 (right): ${l1 ? 'ready' : 'show one hand'}`;
        } else if (cam.live()) { $('camGo').disabled = false; stat.className = 'ok'; stat.textContent = 'Hand found: turn it to steer. ' + (r.drift ? 'Open hand = drift' : r.accel > 0.5 ? 'Tipped forward = full speed' : 'Fist = drive') }
        else { stat.className = 'bad'; stat.textContent = 'Looking for your hand… hold one hand up in front of the camera.' }
      }, 60);
      const done = v => { clearInterval(tick); $('camSheet').classList.add('hide'); res(v) };
      $('camGo').onclick = () => { cam.recenter(); done(true) };
      $('camBack').onclick = () => { cam.stop(); camTo('off'); done(null) };
      cam.start(m => { stat.className = ''; stat.textContent = m }).catch(e => {
        console.warn(e); cam.stop();
        stat.className = 'bad';
        stat.textContent = e && e.name === 'Timeout' ? 'Hand tracking took too long to load. Try again in a moment.' : e && e.name === 'NotAllowedError' ? 'Camera access was blocked. Allow it from the camera icon in the address bar, then try again.' : 'No camera was found, or another app is using it.';
      });
    });
  }

  function readInput(k, src, dt) {
    const inp = k.input;
    if (src.startsWith('kb')) {
      const m = KB[src]; const s = (anyK(m.r) ? 1 : 0) - (anyK(m.l) ? 1 : 0);
      kbSm[src] = lerp(kbSm[src] || 0, s, 1 - Math.exp(-dt * 9));
      inp.steer = kbSm[src]; inp.gas = anyK(m.g) ? 1 : 0; inp.brake = anyK(m.b) ? 1 : 0; inp.drift = anyK(m.d) ? 1 : 0; inp.item = anyK(m.i) ? 1 : 0;
      // drift button with no gas still means go
      if (inp.drift && !inp.brake) inp.gas = 1;
    } else if (src === 'touch') {
      const bs = pad.update();
      let s = pad.btnOn ? bs : pad.touchOn ? pad.touchSteer : tiltSteer(tilt); if (s === null) s = pad.touchSteer;
      inp.steer = s; inp.brake = pad.brake; inp.gas = pad.brake ? 0 : 1; inp.drift = pad.drift; inp.item = pad.item;
      $('tiltBar').firstElementChild.style.left = (50 + s * 48) + '%';
    } else if (src === 'cam' || src === 'cam2') {
      // two camera drivers: P1 can also use W A S D, P2 the arrows; one camera driver: any of them
      const ci = src === 'cam2' ? 1 : 0, two = humans.some(h => h.src === 'cam2');
      const c = cam.read(ci), m = two ? (ci ? KB.kb2 : KB.kb1) : KB.kbAll; const ks = (anyK(m.r) ? 1 : 0) - (anyK(m.l) ? 1 : 0);
      // fists = drive at cruise speed, tip them forward = full speed, open a hand = drift (keeps the gas on)
      const kg = anyK(m.g);
      inp.steer = ks || c.steer; inp.brake = anyK(m.b) ? 1 : 0; inp.drift = c.drift || (anyK(m.d) ? 1 : 0);
      inp.gas = inp.brake ? 0 : kg || c.gas || inp.drift ? 1 : 0;
      inp.vcap = kg ? 1 : 0.8 + 0.2 * c.accel;
      // throw your fist at the camera twice quickly: punch boost (one frame of inp.punch per double punch)
      if (k._camBoostN === undefined) k._camBoostN = c.boostN;
      inp.punch = c.boostN !== k._camBoostN ? 1 : 0; k._camBoostN = c.boostN;
      // items go off by themselves a moment after you get one (or press E / Enter)
      k._camItem = k.item && !k.roulette ? (k._camItem || 0) + dt : 0;
      inp.item = anyK(m.i) || k._camItem > 1.1 ? 1 : 0; if (k._camItem > 1.2) k._camItem = 0;
      const v = humanOf(k) && humanOf(k).view;
      if (v && cam.st.on && !cam.live(ci) && race.t > -3 && v.msgT <= 0) msg(v, 'Show your hand to the camera', 0.9, true);
    } else if (src.startsWith('r:')) {
      const r = remote.get(src.slice(2));
      if (!r) { inp.steer = 0; inp.gas = 0; return }
      inp.steer = r.s || 0; inp.gas = r.g ?? 1; inp.brake = r.b || 0; inp.drift = r.d || 0; inp.item = r.i || 0;
    }
  }

  // ---------- race
  let race = null, humans = [], resultsShown = false;
  let room = null, players = new Map(), code = '', lobbyState = 'lobby';
  function startRace(hs) {
    if (race) race.dispose();
    $('home').classList.add('hide'); $('lobby').classList.add('hide'); $('results').classList.add('hide');
    humans = hs;
    const used = new Set(hs.map(h => h.R.id));
    const ai = RACERS.filter(r => !used.has(r.id)).sort(() => Math.random() - 0.5).slice(0, 8 - hs.length);
    // humans start mid-pack: behind some AI, ahead of others
    const ent = ai.map((R, i) => ({ R, skill: 0.25 + Math.random() * 0.6 }));
    const hEnt = hs.map((h, i) => ({ R: h.R, human: true, pid: i, name: h.name }));
    const order = [...ent.slice(0, 3), ...hEnt, ...ent.slice(3)];
    race = createRace(T, scene, order, fx, hooks, { laps: LAPS });
    clearViews();
    hs.forEach((h, i) => { h.k = race.karts.find(k => k.human && k.pid === i); h.view = makeView(h.k, null, hs.length > 1 ? (h.label || ('P' + (i + 1))) : ''); views.push(h.view) });
    if (hs.length === 3) { const v = makeView(null, null, ''); v.el.innerHTML = ''; v.spectate = true; views.push(v) }
    layoutViews();
    mapC.classList.remove('hide'); $('topbar').classList.remove('hide');
    resultsShown = false;
    camTo(hs.some(h => h.src.startsWith('cam')) ? 'corner' : 'off');
    A.init(); A.music(A.musicOn); A.engine(true);
    lastCount = 99;
    for (const v of views) if (v.k) v.c.h = v.k.h;
    if (room) { lobbyState = 'race'; pushLobby() }
  }
  function endRace() { if (race) { race.dispose(); race = null } clearViews(); mapC.classList.add('hide'); $('topbar').classList.add('hide'); $('results').classList.add('hide'); A.engine(false); attractView(); T.setLamps(0); camTo('off'); if (!players.has('cam') && !players.has('cam2')) cam.stop(); $('pad').classList.add('hide'); document.body.classList.remove('padOn', 'padArrows') }

  const hookSfx = { boost: () => A.sfx.boost(), pad: () => A.sfx.turbo(2), turbo1: () => A.sfx.turbo(1), turbo2: () => A.sfx.turbo(2), trick: () => A.sfx.turbo(1), gem: () => A.sfx.gem(), hop: () => A.sfx.hop(), jump: () => A.sfx.jump(), throw: () => A.sfx.throw(), drop: () => A.sfx.throw(), cracker: () => A.sfx.cracker(), pop: () => A.sfx.pop(), shield: () => A.sfx.shield(), shieldPop: () => A.sfx.pop() };
  const humanOf = k => humans.find(h => h.k === k);
  function buzzK(k, p) { const h = humanOf(k); if (!h) return; if (h.src === 'touch') vib(p); else if (h.src.startsWith('r:') && room) room.emit('buzz', { p }, h.src.slice(2)) }
  let bumpT = 0;
  const hooks = {
    sfx(name, k) { if (k && !k.human) { if (name !== 'pop') return } hookSfx[name] && hookSfx[name](); if (k && k.human && (name === 'pad' || name === 'turbo2' || name === 'boost')) buzzK(k, 25) },
    onHit(k, big) { if (!k.human) return; A.sfx.hit(); { const hh = humanOf(k); if (hh && hh.view) hh.view.c.shake = big ? 1.1 : 0.7 } buzzK(k, big ? [160, 60, 220] : [120, 50, 120]); const h = humanOf(k); h && msg(h.view, big ? 'BOOM!' : 'SPLAT!', 1, true) },
    onBump(k, imp) { if (!k.human) return; const now = performance.now(); if (now - (k._bt || 0) < 250) return; k._bt = now; if (now - bumpT > 120) { A.sfx.bump(); bumpT = now } buzzK(k, Math.min(90, 20 + imp * 5)) },
    onLand(k, fall) { if (k.human) { buzzK(k, 30); const hh = humanOf(k); if (hh && hh.view) hh.view.c.shake = Math.min(0.6, fall * 0.06) } },
    onGem(k) { if (k.human) buzzK(k, 20) },
    onPunch(k) { const h = humanOf(k); if (h) msg(h.view, 'PUNCH BOOST!', 0.9, true) },
    onPunchWait(k) { const h = humanOf(k); if (h) msg(h.view, 'Punch boost recharging…', 0.8, true) },
    onSlip(k) { const h = humanOf(k); if (h) { msg(h.view, 'SLIPSTREAM!', 0.9, true); buzzK(k, 25) } },
    onItem(k) { if (k.human) { A.sfx.item(); buzzK(k, [30, 40, 30]) } },
    onLap(k) { const h = humanOf(k); if (!h) return; A.sfx.lap(); msg(h.view, k.lap === race.LAPS ? 'FINAL LAP' : 'LAP ' + k.lap + '/' + race.LAPS, 1.6, true); buzzK(k, 60) },
    onFinish(k) { const h = humanOf(k); if (!h) return; A.sfx.finish(); msg(h.view, ordHTML(k.place) + '!', 3); buzzK(k, [100, 60, 100, 60, 200]); fx.confetti(k.x, k.y, k.z, 90); if (h.src.startsWith('r:') && room) room.emit('res', { place: k.place, time: k.time }, h.src.slice(2)) },
  };

  function placeTimes() {
    const R = race;
    const done = R.karts.filter(k => k.finished).map(k => k.time);
    const lapAvg = R.karts.filter(k => k.lapTimes.length).flatMap(k => k.lapTimes);
    const avg = lapAvg.length ? lapAvg.reduce((a, b) => a + b, 0) / lapAvg.length : 60;
    return R.order.map(k => ({ k, time: k.finished ? k.time : R.t + (R.LAPS + 1 - k.prog) * avg * 1.02, est: !k.finished }));
  }
  function showResults() {
    resultsShown = true;
    const rows = placeTimes();
    rows.sort((a, b) => a.time - b.time);
    $('resTitle').textContent = 'Race results';
    const best = humans.map(h => h.k).sort((a, b) => a.place - b.place)[0];
    $('resSub').textContent = T.def.name + ' · ' + race.LAPS + ' laps' + (humans.length === 1 ? ' · ' + ord(rows.findIndex(r => r.k === best) + 1) + ' place' : '');
    $('resRows').innerHTML = rows.map((r, i) => `<div class="rrow${r.k.human ? ' me' : ''}"><span class="p">${i + 1}</span><i style="background:${r.k.R.paint}"></i><span>${r.k.human && humans.length > 1 ? (humanOf(r.k).label + ' · ') : ''}${r.k.R.name}</span><span class="t">${fmt(r.time)}</span></div>`).join('');
    $('results').classList.remove('hide'); $('pad').classList.add('hide');
    $('resAgain').textContent = 'Race again'; $('resMenu').textContent = room ? 'Back to lobby' : 'Change track';
    if (humans.length === 1) { const k = humans[0].k, key = 'mk-best-' + trackId; const prev = +localStorage.getItem(key) || 0; if (k.finished && (!prev || k.time < prev)) { localStorage.setItem(key, k.time); $('resSub').textContent += ' · new best ' + fmt(k.time) } else if (prev) $('resSub').textContent += ' · best ' + fmt(prev) }
    if (room) { lobbyState = 'results'; pushLobby(); for (const h of humans) if (h.src.startsWith('r:')) room.emit('res', { place: rows.findIndex(r => r.k === h.k) + 1, time: h.k.finished ? h.k.time : 0 }, h.src.slice(2)) }
  }
  $('resAgain').onclick = () => again();
  $('resMenu').onclick = () => { if (room) { endRace(); lobbyState = 'lobby'; showLobby() } else { endRace(); showHome() } };
  function again() { if (!race && !resultsShown) return; if (document.body.classList.contains('padOn')) $('pad').classList.remove('hide'); const hs = humans.map(h => ({ R: h.R, src: h.src, name: h.name, label: h.label })); startRace(hs) }
  $('tbQuit').onclick = () => { if (room) { endRace(); lobbyState = 'lobby'; showLobby() } else { endRace(); showHome() } };
  const musicLabel = () => $('tbMusic').textContent = A.musicOn ? '♪ Music on' : '♪ Music off';
  $('tbMusic').onclick = () => { A.setMusic(!A.musicOn); A.music(A.musicOn); musicLabel() }; musicLabel();

  // ---------- per-frame race view update
  let lastCount = 99;
  function updRaceViews(dt, t) {
    const R = race;
    // countdown lamps + big numbers
    const cnt = R.t < 0 ? Math.ceil(-R.t) : 0;
    if (R.t > -3.2 && R.t < 0) T.setLamps(clamp(Math.floor((R.t + 3.2) / 0.64) + 1, 0, 5), false);
    else if (R.t >= 0 && R.t < 2) T.setLamps(5, true); else T.setLamps(0);
    if (cnt !== lastCount) {
      if (cnt <= 3 && cnt > 0) { views.forEach(v => v.k && msg(v, String(cnt), 0.9)); A.sfx.beep(false) }
      if (cnt === 0 && lastCount > 0 && lastCount < 99) { views.forEach(v => v.k && msg(v, 'GO!', 1)); A.sfx.beep(true) }
      lastCount = cnt;
    }
    let lead = null;
    for (const v of views) {
      if (v.msgT > 0) { v.msgT -= dt; if (v.msgT <= 0) v.msg.classList.remove('on') }
      if (v.spectate) { lead = lead || R.order[0]; chase(v, lead, dt, true); continue }
      const k = v.k; chase(v, k, dt, false);
      // HUD text (only touch the DOM when something changed)
      const lap = Math.max(1, Math.min(k.lap, R.LAPS));
      const lt = k.finished ? 'FINISHED' : `LAP ${lap}<span style="opacity:.6">/${R.LAPS}</span>`;
      const lapS = lt + `<small>${fmt(k.finished ? k.time : Math.max(0, R.t))}</small>`;
      if (v.last.lap !== lapS) { v.lap.innerHTML = lapS; v.last.lap = lapS }
      if (v.last.place !== k.place) { v.place.innerHTML = ordHTML(k.place); v.place.style.color = k.place === 1 ? '#ffe26a' : k.place <= 3 ? '#ffffff' : '#dfe8f5'; v.last.place = k.place }
      const ic = k.roulette > 0 ? ITEMS[Object.keys(ITEMS)[Math.floor(t * 14) % 5]].icon : k.item ? ITEMS[k.item].icon : '';
      if (v.last.ic !== ic) { v.item.textContent = ic; v.item.classList.toggle('roll', k.roulette > 0); v.last.ic = ic; if (humans[0] && humans[0].src === 'touch') { if (ic) $('bItem').textContent = ic; else $('bItem').innerHTML = '<small>ITEM</small>' } }
      const kmh = Math.round(Math.hypot(k.vx, k.vz) * 3.6);
      if (v.last.kmh !== kmh) { v.speed.innerHTML = `<b>${kmh}</b> km/h`; v.last.kmh = kmh }
      // wrong way
      const a = T.at(k.s), fwd = Math.sin(k.h) * a.tx + Math.cos(k.h) * a.tz;
      if (R.state === 'race' && fwd < -0.3 && !k.finished && k.spin <= 0) { v.wrongT += dt; if (v.wrongT > 1.2 && v.msgT <= 0) msg(v, 'WRONG WAY ↺', 0.6, true) } else v.wrongT = 0;
    }
  }
  const tmpV = new THREE.Vector3();
  function chase(v, k, dt, spectate) {
    const c = v.c, cam = v.cam, R = race;
    const sp = Math.hypot(k.vx, k.vz);
    const velH = sp > 4 ? Math.atan2(k.vx, k.vz) : k.h;
    const target = k.spin > 0 ? c.h : (k.drift ? lerp(k.h, k.h + wrapAng(velH - k.h), 0.5) : k.h);
    c.h += wrapAng(target - c.h) * (1 - Math.exp(-dt * (k.drift ? 3.5 : 6)));
    const fx_ = Math.sin(c.h), fz = Math.cos(c.h);
    const boost = k.boost > 0 ? 1 : 0;
    let dist = 6.0 + boost * 1.1 + sp * 0.025, hgt = 2.35 + sp * 0.012;
    let px = k.x - fx_ * dist, pz = k.z - fz * dist;
    c.y = c.y ? lerp(c.y, k.y, 1 - Math.exp(-dt * (k.air ? 3 : 9))) : k.y;
    let py = c.y + hgt;
    let lx = k.x + fx_ * 4, ly = k.y + 1.0, lz = k.z + fz * 4;
    if (R.t < -0.6 && !spectate) {
      const u = smooth(-4, -0.6, R.t), ang = Math.PI * (1 - u) * 1.15, dd = lerp(8.5, dist, u);
      const ox = Math.sin(c.h + ang), oz = Math.cos(c.h + ang);
      px = k.x - ox * dd; pz = k.z - oz * dd; py = k.y + lerp(1.6, hgt, u); lx = k.x; ly = k.y + 0.9; lz = k.z;
    }
    // keep the camera above the ground
    const q = T.query(px, pz, k.s); py = Math.max(py, T.groundY(q.s, clamp(q.d, -T.WALL, T.WALL)) + 1.1);
    if (c.shake > 0) { c.shake = Math.max(0, c.shake - dt * 1.8); const a = c.shake * c.shake * 0.35; px += (Math.random() - 0.5) * a; py += (Math.random() - 0.5) * a; pz += (Math.random() - 0.5) * a }
    cam.position.set(px, py, pz); cam.lookAt(lx, ly, lz);
    c.fov = lerp(c.fov, 68 + boost * 9 + Math.min(sp, 34) * 0.18, 1 - Math.exp(-dt * 4));
    if (Math.abs(cam.fov - c.fov) > 0.05) { cam.fov = c.fov; cam.updateProjectionMatrix() }
  }

  // ---------- home
  function showHome() {
    $('home').classList.remove('hide'); $('lobby').classList.add('hide');
    bindChips($('trackChips'));
  }
  $('hHow').onclick = () => $('howSheet').classList.remove('hide');
  $('hScreen').onclick = () => { location.hash = '#screen' };
  $('joinGo').onclick = () => { const c = $('joinCode').value.trim().toUpperCase(); if (c.length === 4) location.hash = '#join-' + c; else toast('Type the 4-letter code from the big screen') };
  $('joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('joinGo').click() });
  $('hCam').onclick = () => { preloadTracker(); racerPicker({
    title: 'Pick your racer', sub: 'Next you\'ll turn on the camera and steer with one hand. Two players can share one camera, side by side, one hand each.', go: 'Next', players: true,
    onGo: async (R, n) => {
      A.init(); const ok = await askCamera('Race!', n); if (!ok) return;
      if (n === 2) { const R2 = RACERS[(RACERS.indexOf(R) + 1) % RACERS.length]; startRace([{ R, src: 'cam', label: 'P1' }, { R: R2, src: 'cam2', label: 'P2' }]) }
      else startRace([{ R, src: 'cam' }]);
    },
  }) };
  $('hCam').addEventListener('pointerenter', preloadTracker);
  $('hKeys').onclick = () => racerPicker({
    title: 'Pick your racer', sub: 'Player 1: W A S D, Space drift, E item. Player 2: arrows, Right Shift drift, Enter item.', go: 'Race!', players: true,
    onGo: (R, n) => {
      if (n === 2) { const R2 = RACERS[(RACERS.indexOf(R) + 1) % RACERS.length]; startRace([{ R, src: 'kb1', label: 'P1' }, { R: R2, src: 'kb2', label: 'P2' }]) }
      else startRace([{ R, src: 'kbAll' }]);
    },
  });
  $('hSolo').onclick = () => racerPicker({
    title: 'Pick your racer', sub: 'Hold the phone sideways like a steering wheel. It drives itself: you steer, drift and throw.', go: 'Race!',
    onGo: R => {
      tilt.start(); A.init();
      try { document.documentElement.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}) } catch (e) {}
      if (!pad) pad = makePad();
      $('pad').classList.remove('hide'); document.body.classList.add('padOn');
      setTimeout(() => { if (!tilt.live()) { document.body.classList.add('padArrows'); toast('No tilt sensor found: steer with the arrow buttons', 4500) } }, 2500);
      startRace([{ R, src: 'touch' }]);
    },
  });

  // ---------- big screen lobby
  function showLobby() {
    $('home').classList.add('hide'); $('lobby').classList.remove('hide'); $('results').classList.add('hide');
    bindChips($('lobbyTracks'));
    drawSlots(); pushLobby();
  }
  function drawSlots() {
    const list = [...players.values()].sort((a, b) => a.slot - b.slot);
    let h = '';
    for (let s = 0; s < 4; s++) {
      const p = list.find(x => x.slot === s), r = p && RACERS.find(x => x.id === p.racer);
      h += p ? `<div class="slot full"><i style="background:${r ? r.paint : '#556'}"></i><b>P${s + 1} · ${r ? r.name : '…'}</b>${p.id.startsWith('cam') ? '📷 Camera' : r ? 'Ready' : 'Picking a racer'}</div>` : `<div class="slot">P${s + 1}<br>Open</div>`;
    }
    $('slots').innerHTML = h;
    const ready = list.filter(p => p.racer).length;
    $('lobbyStart').disabled = !ready;
    $('lobbyHint').textContent = ready ? `${ready} ready · up to 4 phones · the rest of the 8 karts are computer drivers` : 'Waiting for phones…';
  }
  function pushLobby() {
    if (!room) return;
    const taken = {}; for (const p of players.values()) if (p.racer) taken[p.racer] = p.id;
    for (const p of players.values()) if (!p.id.startsWith('cam')) room.emit('lobby', { state: lobbyState, taken, you: p.id, racer: p.racer, full: p.slot >= 4 }, p.id);
  }
  function startFromLobby() {
    const list = [...players.values()].filter(p => p.racer && p.slot < 4).sort((a, b) => a.slot - b.slot);
    if (!list.length) return toast('Join with a phone first');
    startRace(list.map(p => ({ R: RACERS.find(r => r.id === p.racer), src: p.id.startsWith('cam') ? p.id : 'r:' + p.id, label: 'P' + (p.slot + 1), pid: p.id })));
  }
  $('lobbyStart').onclick = () => { A.init(); startFromLobby() };
  // camera drivers at the big screen: first one, then a second one sharing the camera, then remove both
  const camBtn = () => { $('lobbyCam').textContent = players.has('cam2') ? '📷 Remove camera drivers' : players.has('cam') ? '📷 Add a 2nd camera driver' : '📷 Add a camera driver' };
  $('lobbyCam').onclick = async () => {
    if (players.has('cam2')) { players.delete('cam'); players.delete('cam2'); cam.stop(); camBtn(); drawSlots(); pushLobby(); return }
    const id = players.has('cam') ? 'cam2' : 'cam';
    preloadTracker();
    const ok = await askCamera('Add to the race', id === 'cam2' ? 2 : 1); camTo('off'); if (!ok) return;
    const used = new Set([...players.values()].map(x => x.slot)); let sl = 0; while (used.has(sl)) sl++;
    if (sl >= 4) { toast('The race is full'); return }
    const taken = new Set([...players.values()].map(x => x.racer));
    players.set(id, { id, slot: sl, racer: (RACERS.find(r => !taken.has(r.id)) || RACERS[0]).id });
    camBtn(); drawSlots(); pushLobby();
  };
  async function openRoom() {
    showLobby();
    for (let tries = 0; tries < 3 && !room; tries++) {
      code = qs.get('code') || newCode();
      $('codeOut').textContent = code;
      try { room = await host(code) } catch (e) { if (e.code !== 'code in use') { $('lobbyHint').textContent = 'Could not open a room (' + (e.code || 'network') + '). Check the internet and reload.'; return } }
    }
    const base = location.href.split('#')[0].split('?')[0];
    $('urlOut').innerHTML = `On each phone open <b>${base.replace(/^https?:\/\//, '')}</b> and tap <b>Join a big screen</b>`;
    room.onPeers(list => {
      const ids = new Set(list.map(p => p.id));
      for (const [id, p] of players) if (!ids.has(id) && !id.startsWith('cam')) {
        players.delete(id); remote.delete(id);
        if (race) { const h = humans.find(h => h.src === 'r:' + id); if (h && h.k) { h.k.human = false; toast(h.label + ' left: a computer driver takes over') } }
      }
      for (const { id, p } of list) {
        let pl = players.get(id);
        if (!pl) { const used = new Set([...players.values()].map(x => x.slot)); let s = 0; while (used.has(s)) s++; pl = { id, slot: s, racer: null }; players.set(id, pl); if (s < 4) toast('P' + (s + 1) + ' joined') }
        if (p.racer && p.racer !== pl.racer) {
          const clash = [...players.values()].some(o => o !== pl && o.racer === p.racer);
          if (!clash && !race) pl.racer = p.racer;
        }
      }
      drawSlots(); pushLobby();
    });
    room.on('in', (d, id) => { remote.set(id, d) });
    room.on('start', (d, id) => { if (!race) startFromLobby() });
    room.on('again', () => { if (resultsShown) again() });
  }
  addEventListener('keydown', e => {
    if (e.code === 'Enter' && room && !race && !$('lobby').classList.contains('hide')) startFromLobby();
    else if (e.code === 'Enter' && resultsShown && !$('results').classList.contains('hide')) again();
  });

  // ---------- main loop
  loadTrack(trackId);
  attractView();
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); layoutViews() });
  let last = performance.now(), t = 0, hudT = 0; const perf = { acc: 0, n: 0, scale: 1 };
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    T.update(dt, t);
    if (race) {
      for (const h of humans) if (h.k.human) readInput(h.k, h.src, dt);
      const n = Math.ceil(dt / (1 / 90)), sd = dt / n;
      for (let i = 0; i < n; i++) race.step(sd);
      race.sync(dt, t);
      updRaceViews(dt, t);
      drawMap(race);
      // the crowd cheers at the start and the finish
      T.crowdU.uCheer.value = race.t < 2 || humans.some(h => h.k.finished) ? 1 : 0.15;
      // shadows follow the first player
      const k0 = humans[0].k; sun.position.set(k0.x + T.sunDir.x * 120, k0.y + T.sunDir.y * 120, k0.z + T.sunDir.z * 120); sun.target.position.set(k0.x, k0.y, k0.z);
      const k1 = humans[0].k; A.engineSet(clamp(Math.hypot(k1.vx, k1.vz) / 32, 0, 1.2), k1.boost > 0);
      if (race.state === 'done' && !resultsShown && race.t - race.doneT > 2.5) showResults();
      // give up waiting for stragglers 45 s after the first human finishes
      const firstDone = humans.map(h => h.k).filter(k => k.finished).map(k => k.time).sort((a, b) => a - b)[0];
      if (!resultsShown && firstDone && race.t - firstDone > 45) showResults();
      if (room && (hudT -= dt) <= 0) {
        hudT = 0.2;
        for (const h of humans) if (h.src.startsWith('r:')) room.emit('hud', { state: 'race', place: h.k.place, lap: Math.max(1, h.k.lap), laps: race.LAPS, item: h.k.item, roll: h.k.roulette > 0 ? 1 : 0 }, h.src.slice(2));
      }
    } else updAttract(dt, t);
    fx.update(dt);
    renderer.shadowMap.needsUpdate = true;
    multi.views = views;
    grade.uniforms.uN.value = views.length; grade.uniforms.uT.value = t;
    views.forEach((v, i) => { if (i < 4 && v.r) { grade.uniforms.uR.value[i].set(v.r.x, 1 - v.r.y - v.r.h, v.r.w, v.r.h); const k = v.k; grade.uniforms.uB.value[i] = lerp(grade.uniforms.uB.value[i], k && k.boost > 0 ? 1 : 0, 0.12) } });
    composer.render(dt);
    // keep the frame rate up: render at a lower resolution when the computer struggles, sharper when it copes
    perf.acc += dt; perf.n++;
    if (perf.acc > 1.5 && !qs.has('fixres')) {
      const ms = perf.acc / perf.n * 1000; perf.acc = 0; perf.n = 0;
      let sc = perf.scale;
      if (ms > 24 && sc > 0.6) sc = Math.max(0.6, sc * 0.85); else if (ms < 15 && sc < 1) sc = Math.min(1, sc * 1.12);
      if (sc !== perf.scale && !document.hidden) { perf.scale = sc; renderer.setPixelRatio(pr * sc); composer.setPixelRatio(pr * sc) }
    }
  }
  requestAnimationFrame(frame);
  setTimeout(() => $('loading').classList.add('done'), 200);
  window.__mk = { cam, get race() { return race }, get T() { return T }, startRace, loadTrack, RACERS, views: () => views, keys, renderer };

  if (mode === 'screen') openRoom();
  else if (mode === 'solo' && isTouch) { showHome(); $('hSolo').click() }
  else showHome();
}

// ---------------------------------------------------------------- route
const h = location.hash;
if (h.startsWith('#join-')) startController(h.slice(6).toUpperCase().slice(0, 4));
else startGame(h === '#screen' ? 'screen' : h === '#solo' ? 'solo' : 'home');
