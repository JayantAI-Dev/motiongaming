// Coral Dive: swim an endless reef. Strokes push you forward, lean/tilt steers, air runs down.
// Pearls score, air bubbles refill, ghost nets tangle you until you swim free, currents carry you,
// and holding a creature in the circle takes its photo for your Reef log.
import * as THREE from 'three';
import { makeWorld } from './scene.js?v=4';
import { pathX, pathY, floorH, zoneAt, zoneW } from './world.js?v=4';
import { makeItems } from './items.js?v=4';
import { makeTilt, makeTouch, makeKeys, makeSwing } from './input.js?v=4';
import { createCamera, loadTracker } from './camera.js?v=4';
import { audio } from './audio.js?v=4';
import { makeArms } from './arms.js?v=4';
import * as net from './net.js?v=4';
import { LEVELS, loadStory, saveStory, totalStars, unlocked, missionState } from './story.js?v=4';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const touchDev = matchMedia('(pointer:coarse)').matches && navigator.maxTouchPoints > 0;
document.body.classList.toggle('touch', touchDev);
const hash = location.hash.slice(1);
addEventListener('hashchange', () => { if (/^#join-/i.test(location.hash) || location.hash === '#screen') location.reload() });

export const SPECIES = {
  whale: { name: 'Humpback whale', pts: 1000, far: 70 },
  manta: { name: 'Manta ray', pts: 500, far: 30 },
  turtle: { name: 'Green sea turtle', pts: 400, far: 22 },
  sardine: { name: 'Sardine shoal', pts: 250, far: 28 },
  snapper: { name: 'Blue-striped snapper', pts: 200, far: 22 },
  parrot: { name: 'Parrotfish', pts: 150, far: 16 },
  bluetang: { name: 'Blue tang', pts: 120, far: 14 },
  jelly: { name: 'Jellyfish', pts: 120, far: 14 },
};
const ZNAME = { garden: 'Coral Garden', kelp: 'Kelp Forest', dropoff: 'The Drop-off', night: 'Midnight Reef' };
const ZSUB = { garden: 'Entering', kelp: 'Entering', dropoff: 'The reef ends · open blue', night: 'Night falls · the reef glows' };

function loadLog() { try { return JSON.parse(localStorage.getItem('cd-log') || '{}') } catch (e) { return {} } }
function saveLog(l) { try { localStorage.setItem('cd-log', JSON.stringify(l)) } catch (e) { /* storage full: keep counts only */ try { const s = {}; for (const k in l) s[k] = { n: l[k].n }; localStorage.setItem('cd-log', JSON.stringify(s)) } catch (e2) {} } }

if (/^join-/i.test(hash)) runController(hash.slice(5).toUpperCase());
else main();

function main() {
  const qs = new URLSearchParams(location.search);
  const Q = qs.has('q') ? +qs.get('q') : touchDev ? 0 : (navigator.hardwareConcurrency || 8) <= 4 ? 1 : 2;
  const W = makeWorld($('view'), Q);
  const items = makeItems(W.scene, W.env, Q);
  const cam = W.camera;
  const keys = makeKeys(), tilt = makeTilt(), touch = makeTouch($('view'), e => e.clientX < innerWidth * 0.5);
  let webcam = null;
  // your own arms and gloved hands in front of the camera
  if (!cam.parent) W.scene.add(cam);
  const arms = makeArms(cam, W.env); window.__cdArms = arms;
  // little bubbles off the gloves: they start moving with you and fall behind as the water slows them
  const _bv = new THREE.Vector3(), _bf = new THREE.Vector3();
  arms.onBubble = (p, s) => { cam.getWorldDirection(_bf); _bv.copy(_bf).multiplyScalar((G.speed || 1) * 0.9); W.bubbles.userData.spawn(_bf.multiplyScalar(0.08).add(p), 2 + (Math.random() < 0.5 ? 1 : 0), 0.07, { size: 0.75, rise: 0.4, life: 0.5, vel: _bv }) };

  // ---------- state
  const P = { pos: new THREE.Vector3(0, -10, -5), d: 5, ox: 0, oy: 0, vx: 0, vy: 0, v: 1, air: 100, score: 0, pearls: 0, combo: 0, comboT: 0, photos: [], nets: 0, stuck: 0, net: null, hitT: 0, strokeA: 0, lastStroke: -9, bumpT: 0 };
  // control choice from the menu chips (phone: tilt or thumb; computer: camera or keys)
  const CTLS = touchDev ? ['tilt', 'thumb'] : ['cam', 'keys'];
  const ctlKey = touchDev ? 'cd-ctl-m' : 'cd-ctl';
  let ctl = localStorage.getItem(ctlKey); if (!CTLS.includes(ctl)) ctl = CTLS[0];
  const G = { phase: 'menu', t: 0, zoneI: -1, src: touchDev ? 'tilt' : 'keys', mode: 'free', lvl: 0, d0: 5, airs: 0, rode: false, stings: 0, done: false, hold: 0, curOn: false, lowWarn: false, whaleSung: 0, encounter: { id: null, prog: 0 }, shotIds: new Set(), wantShot: null };
  const remote = { b: 0, p: 0, t: 0 };
  let room = null;
  const botIn = { on: false, bank: 0, pitch: 0 };
  window.__cd = { W, P, G, items, tilt, story: i => { G.mode = 'story'; G.lvl = i; launch() }, free: () => { G.mode = 'free'; launch() }, stroke: s => stroke(s), launch: () => launch(), end: w => end(w), botIn,
    // test hook: run the game without drawing; bot(P, items) may set botIn and return true to stroke
    sim(n, dt = 1 / 30, bot = null) { for (let i = 0; i < n && G.phase === 'play'; i++) { G.t += dt; if (bot && bot(P, items, G)) stroke(0.7); play(dt, G.t); W.update(dt, G.t, P); items.update(dt, G.t, P.pos) } return { phase: G.phase, done: G.done, stars: G.stars, d: P.d, air: P.air, score: P.score, pearls: P.pearls, photos: P.photos.length, nets: P.nets, stuck: P.stuck } } };

  // ---------- helpers
  let toastT = 0, warnT = 0, zoneT = 0, polT = 0;
  const toast = (s, d = 2.2) => { $('toast').innerHTML = s; $('toast').classList.add('on'); toastT = d };
  const warn = (s, d = 2) => { $('warn').textContent = s; $('warn').classList.add('on'); warnT = d };
  const buzz = (big) => { if (room && G.src === 'remote') room.emit('buzz', { big }); else if (navigator.vibrate) try { navigator.vibrate(big ? 160 : 40) } catch (e) {} };
  function show(id, on) { $(id).classList.toggle('hide', !on) }

  // ---------- strokes
  function stroke(s = 0.6) {
    if (G.phase !== 'play') return;
    s = clamp(s, 0.1, 1);
    P.strokeA = 1; P.lastStroke = G.t; arms.stroke();
    if (P.stuck > 0) {
      P.stuck--; audio.net(); buzz(false);
      if (P.net) P.net.m.rotation.z += (Math.random() - 0.5) * 0.3;
      if (P.stuck <= 0) {
        if (P.net) { P.net.done = true; P.net.fade = 1 }
        P.net = null; P.nets++; addScore(150); audio.freed(); toast('Net cut free! The reef thanks you <b>+150</b>', 2.6);
      } else toast(`Keep swimming! ${P.stuck} more`, 1);
      return;
    }
    P.v = Math.min(9, P.v + 1.25 + 1.35 * s);
    P.air = Math.max(0, P.air - 0.35);
    audio.stroke(s);
    const f = new THREE.Vector3(); cam.getWorldDirection(f);
    W.bubbles.userData.spawn(f.multiplyScalar(0.6).add(P.pos).add(new THREE.Vector3(0, 0.25, 0)), 3 + Math.round(s * 4), 0.25);
  }
  function addScore(n) { P.score += n }

  // ---------- input sources
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.code === 'Space' && G.phase === 'play') { e.preventDefault(); stroke(0.65) }
    if ((e.code === 'KeyP' || e.code === 'Escape') && (G.phase === 'play' || G.phase === 'paused')) togglePause();
    if (e.code === 'KeyC' && webcam) webcam.recenter();
    if (e.code === 'KeyC' && G.src === 'tilt') tilt.recenter();
    if (e.code === 'KeyK' && G.phase === 'lobby') { G.src = 'keys'; ctl = 'keys'; toReady() }
  });
  // phone: the Swim button, or a tap anywhere on the right half
  const swimBtn = $('swimBtn');
  swimBtn.addEventListener('pointerdown', e => { e.preventDefault(); stroke(0.7); swimBtn.classList.add('hit'); G.hold = 0.001 });
  const unhold = () => { swimBtn.classList.remove('hit'); G.hold = 0 };
  swimBtn.addEventListener('pointerup', unhold); swimBtn.addEventListener('pointercancel', unhold); swimBtn.addEventListener('pointerleave', unhold);
  $('view').addEventListener('pointerdown', e => { if (G.phase === 'play' && e.pointerType !== 'mouse' && e.clientX > innerWidth * 0.5) stroke(0.6) });

  function steer(dt) {
    let s = { bank: 0, pitch: 0 };
    if (botIn.on) return botIn;
    if (G.src === 'keys') s = keys.read(dt);
    else if (G.src === 'tilt') { s = touch.active() || !tilt.live() ? touch.read() : tilt.read(); const k = keys.read(dt); if (k.bank || k.pitch) s = k }
    else if (G.src === 'thumb') { s = touch.read(); const k = keys.read(dt); if (k.bank || k.pitch) s = k }
    else if (G.src === 'remote') s = performance.now() - remote.t < 1500 ? { bank: remote.b, pitch: remote.p } : s;
    else if (G.src === 'cam' && webcam) { s = webcam.read(); const k = keys.read(dt, true); if (k.bank || k.pitch) s = k }
    return s;
  }

  // ---------- on-screen stick (phones): shows where your thumb steers, and what the tilt is doing
  const stick = $('stick'), knob = stick.querySelector('i');
  function stickUpdate() {
    const on = G.phase === 'play' && (G.src === 'tilt' || G.src === 'thumb');
    stick.classList.toggle('hide', !on); if (!on) return;
    const R = Math.min(innerWidth, innerHeight) * 0.18;
    if (touch.active()) { stick.style.left = touch.st.x0 + 'px'; stick.style.top = touch.st.y0 + 'px'; stick.classList.add('live') }
    else { stick.style.left = ''; stick.style.top = ''; stick.classList.remove('live') }
    const st = G.steer || { bank: 0, pitch: 0 };
    knob.style.transform = `translate(${(st.bank * R * 0.8).toFixed(1)}px,${(-st.pitch * R * 0.8).toFixed(1)}px)`;
    stick.classList.toggle('tilt', G.src === 'tilt' && tilt.live() && !touch.active());
  }

  // ---------- photos
  const _v = new THREE.Vector3(), _n = new THREE.Vector3();
  function subjects() {
    const L = W.life, out = [];
    const w = L.whales[0]; if (w.active) out.push({ k: 'whale', id: 'w' + w.z, p: w.m.position });
    const m = L.mantas[0]; if (m.z) out.push({ k: 'manta', id: 'm' + m.z, p: m.m.position });
    const tu = L.turtles[0]; if (tu.z) out.push({ k: 'turtle', id: 't' + tu.z, p: tu.m.position });
    out.push({ k: 'sardine', id: 's' + L.schools[0].anchor.z, p: L.schools[0].c });
    out.push({ k: 'snapper', id: 'n' + L.schools[1].anchor.z, p: L.schools[1].c });
    L.reefFish.forEach((f, i) => { const k = f.sp === undefined ? null : f.kindName; if (k === 'parrot' || k === 'bluetang') out.push({ k, id: k + i + f.anchor.z, p: f.c }) });
    let bj = null, bd = 1e9; for (const j of L.jellies) { const d = j.m.position.distanceToSquared(P.pos); if (d < bd) { bd = d; bj = j } }
    if (bj) out.push({ k: 'jelly', id: 'j' + bj.p.z, p: bj.m.position });
    return out;
  }
  function photoUpdate(dt) {
    const minWH = Math.min(innerWidth, innerHeight);
    let best = null, bestScore = 1e9;
    for (const s of subjects()) {
      if (G.shotIds.has(s.id)) continue;
      const d = s.p.distanceTo(P.pos); if (d > SPECIES[s.k].far || d < 1.2) continue;
      _v.copy(s.p).project(cam); if (_v.z > 1 || Math.abs(_v.x) > 1.05 || Math.abs(_v.y) > 1.05) continue;
      const px = (_v.x * 0.5 + 0.5) * innerWidth, py = (-_v.y * 0.5 + 0.5) * innerHeight;
      const off = Math.hypot(px - innerWidth / 2, py - innerHeight / 2);
      const sc = off + d * 4; if (sc < bestScore) { bestScore = sc; best = { ...s, px, py, off, d } }
    }
    const ret = $('reticle');
    if (!best) { ret.classList.remove('on'); $('frame').classList.remove('on'); G.encounter.prog = Math.max(0, G.encounter.prog - dt); return }
    if (G.encounter.id !== best.id) { G.encounter.id = best.id; G.encounter.prog = 0 }
    const inFrame = best.off < minWH * 0.23;
    G.encounter.prog = clamp(G.encounter.prog + (inFrame ? dt / 0.9 : -dt * 0.6), 0, 1);
    ret.classList.add('on'); $('frame').classList.toggle('on', !inFrame);
    ret.style.transform = `translate(${best.px}px,${best.py}px)`;
    $('retArc').setAttribute('stroke-dashoffset', (327 * (1 - G.encounter.prog)).toFixed(1));
    const log = loadLog();
    $('retT').textContent = (log[best.k] ? '' : 'New · ') + SPECIES[best.k].name;
    if (G.encounter.prog >= 1) { G.shotIds.add(best.id); G.wantShot = best; G.encounter.prog = 0 }
  }
  const snapC = document.createElement('canvas'); snapC.width = 320; snapC.height = 180;
  function takeShot(s) {
    // called right after rendering, while the frame is still in the canvas
    const src = W.renderer.domElement, sw = src.width, sh = src.height;
    // crop around the subject
    const cw = Math.min(sw, sh * 16 / 9) * 0.8, ch = cw * 9 / 16;
    const cx = clamp(s.px / innerWidth * sw - cw / 2, 0, sw - cw), cy = clamp(s.py / innerHeight * sh - ch / 2, 0, sh - ch);
    let url = '';
    try { snapC.getContext('2d').drawImage(src, cx, cy, cw, ch, 0, 0, 320, 180); url = snapC.toDataURL('image/jpeg', 0.72) } catch (e) {}
    const sp = SPECIES[s.k], log = loadLog(), first = !log[s.k];
    const pts = sp.pts * (first ? 2 : 1);
    addScore(pts); P.photos.push({ k: s.k, img: url });
    log[s.k] = { n: ((log[s.k] && log[s.k].n) || 0) + 1, img: (log[s.k] && log[s.k].img) || url };
    if (first || !log[s.k].img) log[s.k].img = url;
    saveLog(log);
    $('flash').classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => $('flash').classList.remove('on')));
    audio.shutter(); buzz(true);
    if (url) $('polImg').src = url;
    $('polT').textContent = sp.name; $('polaroid').classList.add('on'); polT = 2.8;
    toast(`${first ? 'New in your Reef log! ' : ''}${sp.name} <b>+${pts}</b>`, 2.6);
  }

  // ---------- run lifecycle
  function resetRun() {
    const L = G.mode === 'story' ? LEVELS[G.lvl] : null;
    G.d0 = L ? L.d0 : 5;
    items.setCfg(L ? { nets: L.nets || 0.16, netMin: L.d0 + 40, cur: L.cur || 0.12, curMin: L.d0 + 30 } : {});
    Object.assign(P, { d: G.d0, ox: 0, oy: 0, vx: 0, vy: 0, v: 1.5, air: 100, score: 0, pearls: 0, combo: 0, comboT: 0, photos: [], nets: 0, stuck: 0, net: null, hitT: 0, strokeA: 0 });
    if (L) P.air = L.air || 100;
    G.airs = 0; G.rode = false; G.stings = 0; G.done = false; G.stars = 0; G.misKey = '';
    G.zoneI = -1; G.shotIds.clear(); G.encounter = { id: null, prog: 0 }; G.curOn = false; G.lowWarn = false;
    items.reset();
    P.pos.set(pathX(-P.d), pathY(-P.d), -P.d);
    // make sure the reef around the start is built
    for (let i = 0; i < 12 && !W.reef.ready(P.pos.z); i++) W.reef.update(P.pos.z);
    W.resetLife(G.t, !!(L && L.m.some(m => m.s === 'whale')));
    marker.visible = !!L;
    if (L) { const z = -(L.d0 + L.len); marker.position.set(pathX(z), pathY(z), z) }
  }
  // ---------- story: finish marker (glowing ring with a light shaft above it)
  const marker = new THREE.Group();
  {
    const add = (geo, op) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x9ff4ff, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.userData.op = op; marker.add(m); return m };
    add(new THREE.TorusGeometry(3.4, 0.14, 12, 72), 0.9);
    add(new THREE.TorusGeometry(3.9, 0.05, 8, 72), 0.45);
    add(new THREE.CircleGeometry(3.3, 48), 0.07);
    const beam = add(new THREE.CylinderGeometry(0.35, 0.9, 60, 16, 1, true), 0.12); beam.position.y = 33;
    marker.visible = false; W.scene.add(marker);
  }
  const sR = () => ({ pearls: P.pearls, species: new Set(P.photos.map(p => p.k)), nets: P.nets, airs: G.airs, rode: G.rode, stings: G.stings, score: P.score, air: P.air, airEnd: P.air, done: G.done });
  const starStr = n => '★'.repeat(n) + `<span class="off">${'★'.repeat(3 - n)}</span>`;
  function launch() {
    audio.init();
    resetRun();
    if (G.src === 'tilt') tilt.recenter();
    ['menu', 'ready', 'over', 'paused', 'lobby', 'sheet', 'map', 'brief'].forEach(id => show(id, false));
    show('hud', true); show('swimBtn', G.src === 'tilt' || G.src === 'thumb');
    show('tiltB', G.src === 'tilt' || G.src === 'thumb'); $('tiltB').classList.toggle('off', G.src !== 'tilt'); $('tiltL').textContent = G.src === 'tilt' ? 'Tilt on' : 'Tilt off';
    show('mis', G.mode === 'story'); hudT = 0;
    if (webcam) webcam.preview.classList.toggle('show', G.src === 'cam');
    G.phase = 'play';
    if (room) room.emit('ph', { p: 'play' });
    if (location.hash && location.hash !== '#screen') history.replaceState(null, '', location.pathname + location.search);
    toast(G.src === 'keys' ? '← → ↑ ↓ to steer · tap <b>Space</b> to swim' : G.src === 'cam' ? 'Sweep your arms to swim · lean to turn' : G.src === 'remote' ? 'Tilt your phone to steer · sweep it to swim' : G.src === 'thumb' ? 'Drag your left thumb to steer · tap <b>Swim</b>' : 'Tilt to steer · tap <b>Swim</b>', 3.2);
  }
  function end(why) {
    if (G.phase !== 'play') return;
    G.phase = 'over'; audio.over();
    if (room) room.emit('ph', { p: 'over' });
    show('hud', false); if (webcam) webcam.preview.classList.remove('show');
    const story = G.mode === 'story', L = LEVELS[G.lvl];
    const d = Math.round(P.d - (story ? G.d0 : 0));
    P.score += d;
    let newD = false, newS = false;
    if (!story) {
      const best = JSON.parse(localStorage.getItem('cd-best') || '{"d":0,"s":0}');
      newD = d > best.d; newS = P.score > best.s;
      if (newD || newS) localStorage.setItem('cd-best', JSON.stringify({ d: Math.max(d, best.d), s: Math.max(P.score, best.s) }));
      $('overT').textContent = why === 'air' ? 'Out of air' : 'Back to the surface';
      $('overWhy').textContent = why === 'air' ? 'You kicked up to the surface for a breath. Grab the silver air bubbles to stay down longer.' : '';
    } else {
      G.done = why === 'done';
      const R = sR(), ms = L.m.map(m => missionState(m, R));
      G.stars = G.done ? 1 + ms.filter(m => m.ok).length : 0;
      if (G.done) { const S = loadStory(); if ((S[G.lvl] || 0) < G.stars) { S[G.lvl] = G.stars; saveStory(S) } }
      $('oStars').innerHTML = starStr(G.stars);
      $('overT').textContent = G.done ? `Dive ${G.lvl + 1} complete` : 'Out of air';
      $('overWhy').textContent = G.done ? `Captain Anu: “${L.win}”` : 'You had to surface before the marker. Grab the silver air bubbles, and try again.';
      $('oMis').innerHTML = `<li class="${G.done ? 'ok' : 'no'}">Reach the survey marker</li>` + L.m.map((m, i) => `<li class="${ms[i].ok ? 'ok' : 'no'}">${m.t}</li>`).join('');
    }
    show('oStars', story); show('oMis', story);
    show('nextB', story && G.done && G.lvl < LEVELS.length - 1); show('mapB', story);
    $('againB').textContent = story ? (G.done ? 'Play again' : 'Try again') : 'Dive again';
    $('againB').className = story && G.done && G.lvl < LEVELS.length - 1 ? 'ghost' : 'big';
    $('oDist').textContent = d.toLocaleString() + ' m'; $('oPearl').textContent = P.pearls; $('oPh').textContent = P.photos.length; $('oPts').textContent = P.score.toLocaleString();
    $('stDist').classList.toggle('new', newD); $('stScore').classList.toggle('new', newS);
    $('stDist').querySelector('span').textContent = newD ? 'New best!' : 'Distance';
    $('shots').innerHTML = P.photos.slice(-6).map((p, i) => `<figure style="--r:${(i % 2 ? 1 : -1) * (1 + (i % 3))}deg">${p.img ? `<img src="${p.img}" alt="">` : ''}<figcaption>${SPECIES[p.k].name}</figcaption></figure>`).join('');
    show('over', true);
    refreshMenu();
  }
  function togglePause() {
    if (G.phase === 'play') { G.phase = 'paused'; show('paused', true); audio.pause(true); $('pauseP').textContent = G.src === 'cam' ? 'Recenter sets where you are sitting as the middle.' : ''; if (room) room.emit('ph', { p: 'paused' }) }
    else if (G.phase === 'paused') { G.phase = 'play'; show('paused', false); audio.pause(false); if (room) room.emit('ph', { p: 'play' }) }
  }
  $('pauseB').onclick = togglePause; $('resumeB').onclick = togglePause;
  $('recenterB').onclick = () => { if (webcam) webcam.recenter(); tilt.recenter(); togglePause() };
  $('pMenuB').onclick = () => { audio.pause(false); toMenu() };
  $('menuB').onclick = toMenu;
  $('againB').onclick = () => { if (G.src === 'cam' || (G.src === 'tilt' && !tilt.live())) toReady(); else launch() };
  $('nextB').onclick = () => showBrief(G.lvl + 1);
  $('mapB').onclick = showMap;
  // tilt on/off during play (phone): switch between tilt and thumb steering
  $('tiltB').onclick = async e => {
    e.stopPropagation();
    const on = G.src !== 'tilt';
    G.src = on ? 'tilt' : 'thumb'; setCtl(G.src);
    $('tiltB').classList.toggle('off', !on); $('tiltL').textContent = on ? 'Tilt on' : 'Tilt off';
    if (on) { const ok = await tilt.start(); tilt.recenter(); toast(ok ? 'Tilt steering on' : 'No tilt sensor: drag your left thumb to steer', 1.8) }
    else toast('Tilt off · drag your left thumb to steer', 1.8);
  };
  $('tiltB').addEventListener('pointerdown', e => e.stopPropagation());
  $('muteB').onclick = () => { audio.setMuted(!audio.isMuted()); $('muteB').style.opacity = audio.isMuted() ? 0.4 : 1 };
  $('muteB').style.opacity = audio.isMuted() ? 0.4 : 1;

  function toMenu() {
    G.phase = 'menu'; marker.visible = false; ['hud', 'ready', 'over', 'paused', 'lobby', 'sheet', 'map', 'brief'].forEach(id => show(id, false));
    if (webcam) webcam.preview.classList.remove('show');
    show('menu', true); refreshMenu();
  }
  function refreshMenu() {
    const best = JSON.parse(localStorage.getItem('cd-best') || '{"d":0,"s":0}');
    $('best').textContent = best.d ? `${best.d.toLocaleString()} m · ${best.s.toLocaleString()} pts` : 'none yet';
    const S = loadStory(), ts = totalStars(S); let nx = 0; while (nx < LEVELS.length - 1 && S[nx]) nx++;
    $('storySub').textContent = ts ? `★ ${ts}/${LEVELS.length * 3} · Next: ${LEVELS[nx].t}` : `${LEVELS.length} dives for the reef survey boat. Missions and stars.`;
    document.querySelectorAll('.ctl .chip').forEach(c => c.classList.toggle('on', c.dataset.c === ctl));
    const log = loadLog(); $('logN').textContent = `${Object.keys(log).filter(k => SPECIES[k]).length}/${Object.keys(SPECIES).length}`;
  }
  $('logBtn').onclick = () => {
    const log = loadLog();
    $('logList').innerHTML = Object.entries(SPECIES).map(([k, s]) => log[k] ? `<div class="sp"><i style="background-image:url(${log[k].img || ''})"></i><b>${s.name}</b><span>${log[k].n} photo${log[k].n > 1 ? 's' : ''} · ${s.pts} pts</span></div>` : `<div class="sp no"><i>?</i><b>Not seen yet</b><span>${s.pts} pts</span></div>`).join('');
    show('sheet', true);
  };
  $('sheetX').onclick = () => show('sheet', false);
  $('musChk').checked = audio.musicOn(); $('musChk').onchange = e => { audio.init(); audio.setMusic(e.target.checked) };

  // ---------- ready screens
  async function toReady() {
    if (G.src === 'thumb') { launch(); return }
    G.phase = 'ready'; ['menu', 'over', 'lobby', 'map', 'brief'].forEach(id => show(id, false));
    show('ready', true); show('readyCam', G.src === 'cam'); $('tiltStat').textContent = ''; $('readyAlt').innerHTML = '';
    if (G.src === 'keys') {
      $('readyT').textContent = 'Swim with the keys';
      $('readyP').innerHTML = '<b>← →</b> turn, <b>↑ ↓</b> rise and dive. Tap <b>Space</b> to swim: the faster you tap, the faster you go. Follow the pearls, hold a creature in the circle to photograph it, and swim into silver air bubbles before your air runs out.';
    } else if (G.src === 'tilt') {
      $('readyT').textContent = 'Hold your phone in front of you';
      $('readyP').innerHTML = 'Tilt it left or right to turn, tip it forward to dive and back to rise. Tap <b>Swim</b> (or anywhere on the right) to swim. Hold the Swim button to keep swimming.';
      const ok = await tilt.start();
      $('tiltStat').textContent = ok ? 'Tilt is on. Tilt your phone to try it.' : 'No tilt sensor: drag with your left thumb to steer.';
      $('readyAlt').innerHTML = 'No tilt? <button id="useThumb">Steer with your thumb</button>';
      $('useThumb').onclick = () => { G.src = 'thumb'; setCtl('thumb'); launch() };
    } else if (G.src === 'cam') {
      $('readyT').textContent = 'Swim with your camera';
      $('readyP').innerHTML = 'Sit or stand so your shoulders and arms are in the picture. <b>Sweep your arms</b> like a swimming stroke to swim. <b>Lean</b> left or right to turn, <b>sit up tall</b> to rise and <b>lean in</b> to dive.';
      $('readyTap').disabled = true; $('readyTap').textContent = 'Starting camera…';
      if (!webcam) {
        webcam = createCamera({ stroke: s => { if (G.phase === 'play') stroke(s); else camStrokeTest() }, stroke2: s => { if (G.phase === 'play') P.v = Math.min(9, P.v + 0.5 * s) } });
        document.body.appendChild(webcam.preview);
      }
      $('readyCam').insertBefore(webcam.preview, $('readyCam').firstChild);
      webcam.preview.classList.add('show');
      try {
        await webcam.start(t => { $('tiltStat').textContent = t });
        $('tiltStat').textContent = 'Camera is on. Try a few strokes.'; $('tiltStat').classList.add('ok');
        const iv = setInterval(() => {
          if (G.phase !== 'ready') { clearInterval(iv); return }
          const r = webcam.read();
          $('ctLean').innerHTML = !webcam.live() ? 'Move so your shoulders are in view' : r.bank < -0.3 ? 'Leaning <b>◀ left</b>' : r.bank > 0.3 ? 'Leaning <b>right ▶</b>' : r.pitch > 0.3 ? 'Rising <b>▲</b>' : r.pitch < -0.3 ? 'Diving <b>▼</b>' : 'Lean left and right';
        }, 100);
        $('readyTap').disabled = false; $('readyTap').textContent = 'Dive';
      } catch (e) {
        $('tiltStat').textContent = 'The camera did not start (' + (e && e.message || e) + '). You can swim with the keys instead.';
        $('readyTap').disabled = false; $('readyTap').textContent = 'Swim with keys'; G.src = 'keys';
      }
    }
  }
  let testN = 0;
  function camStrokeTest() { testN = (testN + 1) % 4; $('strokeDots').querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < (testN || 3))); audio.init(); audio.stroke(0.5) }
  $('readyTap').onclick = () => {
    if (G.src === 'cam' && webcam) { document.body.appendChild(webcam.preview); webcam.recenter() }
    if (G.src === 'tilt') tilt.recenter();
    launch();
  };

  // ---------- menu
  function setCtl(c) { if (!CTLS.includes(c)) return; ctl = c; try { localStorage.setItem(ctlKey, c) } catch (e) {} document.querySelectorAll('.ctl .chip').forEach(b => b.classList.toggle('on', b.dataset.c === ctl)) }
  document.querySelectorAll('.ctl .chip').forEach(b => b.onclick = () => setCtl(b.dataset.c));
  const startDive = () => { audio.init(); if (room && G.remoteOk) { G.src = 'remote'; launch() } else { G.src = ctl; toReady() } };
  $('pickFree').onclick = () => { G.mode = 'free'; startDive() };
  $('pickStory').onclick = () => { audio.init(); showMap() };

  // ---------- story map and briefing
  function showMap() {
    G.phase = 'map'; marker.visible = false;
    ['menu', 'over', 'lobby', 'brief', 'hud', 'ready'].forEach(id => show(id, false));
    if (webcam) webcam.preview.classList.remove('show');
    const S = loadStory();
    $('mapStars').textContent = `★ ${totalStars(S)}/${LEVELS.length * 3}`;
    let nextI = LEVELS.findIndex((_, i) => !S[i]); if (nextI < 0) nextI = -1;
    $('path').innerHTML = LEVELS.map((L, i) => {
      const open = unlocked(i, S), st = S[i] || 0;
      return `<button class="node${i === nextI && open ? ' next' : ''}" data-i="${i}" ${open ? '' : 'disabled'}><i>${open ? i + 1 : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#cfe9f0" stroke-width="2"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'}</i><span><em>${L.zone}</em><b>${L.t}</b></span><span class="st">${open && st ? starStr(st) : open ? starStr(0) : ''}</span></button>`;
    }).join('');
    $('path').querySelectorAll('.node').forEach(b => b.onclick = () => showBrief(+b.dataset.i));
    show('map', true);
    const nx = $('path').querySelector('.node.next'); if (nx) nx.scrollIntoView({ block: 'center' });
  }
  function showBrief(i) {
    if (!unlocked(i)) { showMap(); return }
    G.phase = 'map'; G.lvl = i;
    ['menu', 'over', 'lobby', 'map', 'hud'].forEach(id => show(id, false));
    const L = LEVELS[i];
    $('bNum').textContent = `Dive ${i + 1} · ${L.zone}`; $('bT').textContent = L.t;
    $('bText').textContent = `“${L.brief}”`;
    $('bMis').innerHTML = `<li>Reach the survey marker, ${L.len} m away</li>` + L.m.map(m => `<li>${m.t}</li>`).join('');
    show('brief', true);
  }
  $('bGo').onclick = () => { G.mode = 'story'; startDive() };
  $('bBack').onclick = showMap;
  $('mapBack').onclick = () => { if (room) { show('map', false); show('lobby', true); G.phase = 'lobby' } else toMenu() };
  $('pickScreen').onclick = () => { audio.init(); hostRoom() };
  $('pickJoin').onclick = e => { if (e.target.closest('#joinRow')) return; $('joinRow').classList.remove('hide'); $('joinCode').focus() };
  const goJoin = () => { const c = $('joinCode').value.trim().toUpperCase(); if (c.length === 4) { location.hash = 'join-' + c; location.reload() } };
  $('joinGo').onclick = e => { e.stopPropagation(); goJoin() };
  $('joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') goJoin() });
  // warm up the camera tracker while the menu is open (desktop only)
  if (!touchDev) setTimeout(() => { try { loadTracker(() => {}).catch(() => {}) } catch (e) {} }, 2500);

  // ---------- big screen host
  async function hostRoom() {
    G.phase = 'lobby'; show('menu', false); show('lobby', true);
    const code = net.newCode();
    $('codeOut').textContent = code;
    $('joinUrl').textContent = location.host + location.pathname.replace(/index\.html$/, '') + '#join-' + code;
    try { room = await net.host(code) } catch (e) { $('lobbyStatus').textContent = 'Could not open a room: ' + (e.code || 'error'); return }
    room.on('in', d => { remote.b = clamp(+d.b || 0, -1, 1); remote.p = clamp(+d.p || 0, -1, 1); remote.t = performance.now() });
    room.on('sw', d => { if (G.src === 'remote') stroke(+d.s || 0.6) });
    room.on('go', () => { if (G.phase === 'paused') togglePause(); else if (G.phase !== 'play') { if (G.phase === 'map') { if ($('brief').classList.contains('hide')) return; G.mode = 'story' } G.src = 'remote'; launch() } });
    room.on('pause', () => { if (G.phase === 'play') togglePause() });
    room.onPeers(ps => {
      const n = ps.length;
      $('lobbyStatus').textContent = n ? 'Phone connected ✓' : 'Waiting for a phone…'; $('lobbyStatus').classList.toggle('ok', n > 0);
      $('lobbyStart').disabled = !n; G.remoteOk = n > 0;
    });
    $('lobbyStart').onclick = () => { G.mode = 'free'; G.src = 'remote'; launch() };
    $('lobbyStory').onclick = () => { audio.init(); showMap() };
    setInterval(() => { if (room && G.phase === 'play') room.emit('st', { d: Math.round(P.d - G.d0), a: Math.round(P.air) }) }, 1000);
  }

  // ---------- main loop
  let last = performance.now(), fpsT = 0, fpsN = 0, lowFps = 0;
  const look = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (G.phase === 'paused') { W.render(); return }
    G.t += dt;
    const t = G.t;
    if (G.phase === 'play') play(dt, t);
    else attract(dt, t);
    W.update(dt, t, P);
    items.update(dt, t, P.pos);
    items.vents(W.bubbles, dt);
    // nets fading after being cut
    for (const n of items.N) if (n.fade) { n.fade -= dt * 0.7; n.m.scale.setScalar(Math.max(0.01, n.fade)); n.m.position.y += dt * 0.6; if (n.fade <= 0) { n.fade = 0; n.on = false; n.m.visible = false } }
    arms.visible = G.phase === 'play';
    if (G.phase === 'play') { const st = G.steer || { bank: 0, pitch: 0 }; arms.update(dt, st.bank, st.pitch, P.air, Math.max(0, -P.pos.y)) }
    W.render();
    if (G.wantShot) { takeShot(G.wantShot); G.wantShot = null }
    stickUpdate();
    huds(dt);
    // drop resolution if the frame rate is low for a while
    fpsT += dt; fpsN++;
    if (fpsT > 3) { const fps = fpsN / fpsT; fpsT = 0; fpsN = 0; if (fps < 32 && W.pr > 0.7) { lowFps++; if (lowFps >= 2) { W.setPR(Math.max(0.7, W.pr - 0.2)); lowFps = 0 } } else lowFps = 0 }
  }

  function attract(dt, t) {
    P.d += dt * 2.2; const z = -P.d;
    P.pos.set(pathX(z) + Math.sin(t * 0.13) * 4, pathY(z) + 1 + Math.sin(t * 0.21) * 1.5, z);
    look.set(pathX(z - 12) + Math.sin(t * 0.1) * 6, pathY(z - 12) - 1.5, z - 12);
    cam.position.copy(P.pos); cam.up.copy(up); cam.lookAt(look);
  }

  function play(dt, t) {
    const s = steer(dt); G.steer = s;
    // hold to keep swimming (keys: hold Space; phone: hold the Swim button)
    if ((keys.keys.has('Space') && G.src !== 'remote') || G.hold) { G.hold = G.hold ? G.hold + dt : 0; if (t - P.lastStroke > 0.6) stroke(0.5) }
    const d = P.d, z = -d;
    // speed: strokes push, water slows you to a gentle kick
    const cur = items.current(P.pos);
    if (cur > 0.3 && !G.curOn) { G.curOn = true; G.rode = true; toast('Riding the current!', 1.8); audio.bubbles(8) } else if (cur === 0) G.curOn = false;
    if (P.stuck > 0) P.v = 0;
    else P.v += (1.0 - P.v) * (1 - Math.exp(-dt * 0.5));
    const v = P.stuck > 0 ? 0 : P.v + cur * 5;
    // steering: rate control, with soft walls around the route
    P.vx += (s.bank * 7 - P.vx) * (1 - Math.exp(-dt * 3.2));
    P.vy += (s.pitch * 4.8 - P.vy) * (1 - Math.exp(-dt * 3.2));
    if (P.stuck > 0) { P.vx *= 0.2; P.vy *= 0.2 }
    P.ox += P.vx * dt; P.oy += P.vy * dt;
    if (Math.abs(P.ox) > 20) P.ox -= Math.sign(P.ox) * (Math.abs(P.ox) - 20) * Math.min(1, dt * 3);
    P.d += v * dt;
    const nz = -P.d;
    let x = pathX(nz) + P.ox, y = pathY(nz) + P.oy;
    const fl = floorH(x, nz) + 1.0;
    if (y < fl) { y = fl; P.oy = y - pathY(nz) }
    if (y > -1.6) { y = -1.6; P.oy = y - pathY(nz) }
    P.oy = clamp(P.oy, -12, 8);
    P.pos.set(x, y, nz);
    // reef rocks and table corals are solid
    P.bumpT -= dt;
    for (const c of W.reef.colliders) {
      const dx = P.pos.x - c.x, dy = P.pos.y - c.y, dz = P.pos.z - c.z, rr = c.r + 0.55;
      const dd = dx * dx + dy * dy + dz * dz;
      if (dd < rr * rr) {
        const dl = Math.sqrt(dd) || 1, push = rr - dl;
        P.ox += dx / dl * push; P.oy += dy / dl * push; P.d -= dz / dl * push * -1 * 0;
        P.pos.x += dx / dl * push; P.pos.y += dy / dl * push;
        if (P.bumpT <= 0 && P.v > 2) { P.bumpT = 1; P.v *= 0.45; P.air = Math.max(0, P.air - 2); audio.bump(); buzz(false); toast('Careful, don’t touch the coral', 1.4) }
      }
    }
    // air
    const drain = 1.35 + Math.min(0.9, (d - (G.mode === 'story' ? G.d0 : 0)) / 4000) + zoneW(d, 'dropoff') * 0.25;
    P.air = Math.max(0, P.air - drain * dt);
    if (P.air < 25 && !G.lowWarn) { G.lowWarn = true; warn('Low air! Find a silver air bubble', 3); buzz(true) }
    if (P.air > 35) G.lowWarn = false;
    if (P.air <= 0) { end('air'); return }
    if (G.mode === 'story') {
      const L = LEVELS[G.lvl], togo = L.d0 + L.len - P.d;
      if (togo <= 0) { audio.freed(); buzz(true); end('done'); return }
      const k = clamp((150 - togo) / 90, 0, 1), pulse = 0.75 + 0.25 * Math.sin(t * 3);
      marker.children.forEach(m => m.material.opacity = m.userData.op * (0.15 + 0.85 * k) * pulse);
      marker.rotation.z = t * 0.2;
    }
    // pearls
    P.comboT -= dt; if (P.comboT <= 0) P.combo = 0;
    for (const p of items.P) {
      if (!p.on) continue;
      if (p.p.distanceToSquared(P.pos) < 1.6 * 1.6) {
        p.on = false; P.pearls++; P.combo = Math.min(P.combo + 1, 20); P.comboT = 2.6;
        const mult = 1 + Math.floor(P.combo / 5);
        addScore((p.gold ? 60 : 10) * mult);
        audio.pearl(Math.min(P.combo, 10));
        W.bubbles.userData.spawn(p.p, 5, 0.3);
        if (p.gold) { P.air = Math.min(100, P.air + 10); toast('Golden pearl! <b>+air</b>', 1.5) }
      }
    }
    // air pockets
    for (const a of items.A) {
      if (!a.on || a.popT > 0) continue;
      if (a.g.position.distanceToSquared(P.pos) < 2.3 * 2.3) {
        a.popT = 0.3; const got = Math.min(40, 100 - P.air); P.air = Math.min(100, P.air + 40);
        audio.air(); W.bubbles.userData.spawn(a.g.position, 30, 1.6); buzz(false);
        toast(`Fresh air <b>+${Math.round(got)}%</b>`, 1.5); addScore(20); G.airs++;
      }
    }
    // ghost nets
    if (P.stuck <= 0) for (const n of items.N) {
      if (!n.on || n.done) continue;
      const lx = P.pos.x - n.p.x, ly = P.pos.y - n.p.y, lz = P.pos.z - n.p.z;
      if (Math.abs(lz) < 0.7 && Math.abs(lx) < 3.4 && Math.abs(ly) < 2.4) {
        P.stuck = 3; P.net = n; P.v = 0; audio.net(); buzz(true);
        warn('Tangled in a ghost net! Swim hard to break free', 2.5);
      }
    }
    // jellyfish stings
    P.hitT -= dt;
    if (P.hitT <= 0) for (const j of W.life.jellies) {
      const jp = j.m.position, dx = P.pos.x - jp.x, dz = P.pos.z - jp.z, dy = P.pos.y - jp.y;
      if (dx * dx + dz * dz < 0.8 && dy < 0.5 && dy > -2.2) {
        P.hitT = 1.5; P.air = Math.max(0, P.air - 12); G.stings++; P.v *= 0.5; audio.sting(); buzz(true);
        warn('Jellyfish sting! −12 air', 1.6); W.lens.uniforms.uHit.value = 1;
        break;
      }
    }
    W.lens.uniforms.uHit.value = Math.max(0, W.lens.uniforms.uHit.value - dt * 1.5);
    W.lens.uniforms.uAir.value = clamp((30 - P.air) / 30, 0, 1) * (0.7 + 0.3 * Math.sin(t * 5));
    // zones
    const zi = zoneAt(d);
    if (zi.i !== G.zoneI) {
      G.zoneI = zi.i;
      if (d > 20) { $('zoneK').textContent = ZSUB[zi.name]; $('zoneT').textContent = ZNAME[zi.name]; $('zone').classList.add('on'); zoneT = 3.5; audio.zone() }
    }
    audio.setNight(zoneW(d, 'night'));
    // whale song
    const w = W.life.whales[0];
    if (w.active && G.whaleSung !== w.z) { G.whaleSung = w.z; audio.whale(); toast('A humpback whale! Hold it in the circle for a photo', 3) }
    // camera: look down the route, turned by your steering, with a stroke surge and a gentle bob
    P.strokeA = Math.max(0, P.strokeA - dt * 2.2);
    const ahead = 10, az = nz - ahead;
    look.set(pathX(az) + P.ox + P.vx * 1.6, pathY(az) + P.oy + P.vy * 1.8, az);
    cam.position.copy(P.pos);
    cam.position.y += Math.sin(t * 1.4) * 0.05;
    cam.up.set(-P.vx * 0.04, 1, 0).normalize();
    cam.lookAt(look);
    const fov = 66 + Math.min(10, v * 0.9) + P.strokeA * 2;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix() }
    photoUpdate(dt);
    G.speed = v;
  }

  let hudT = 0;
  function huds(dt) {
    toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on');
    warnT -= dt; if (warnT <= 0) $('warn').classList.remove('on');
    zoneT -= dt; if (zoneT <= 0) $('zone').classList.remove('on');
    polT -= dt; if (polT <= 0) $('polaroid').classList.remove('on');
    if (G.phase !== 'play') return;
    hudT -= dt; if (hudT > 0) return; hudT = 0.1;
    $('hDist').innerHTML = `${Math.round(P.d - G.d0).toLocaleString()}<small>m</small>`;
    if (G.mode === 'story') {
      const L = LEVELS[G.lvl], R = sR(), togo = Math.max(0, Math.ceil(L.d0 + L.len - P.d));
      const html = L.m.map(m => { const st = missionState(m, R); const prog = m.k === 'airEnd' ? `<i>${st.v}%</i>` : st.n > 1 ? `<i>${st.v}/${st.n}</i>` : ''; return `<div class="${st.fail ? 'no' : st.ok ? 'ok' : ''}">${m.t}${prog}</div>` }).join('')
        + `<div class="${togo ? '' : 'ok'}">Marker in ${togo} m<div class="bar"><u style="width:${(100 * (1 - togo / L.len)).toFixed(1)}%"></u></div></div>`;
      if (html !== G.misKey) { G.misKey = html; $('mis').innerHTML = html }
    }
    $('hPts').textContent = P.score.toLocaleString(); $('hPearl').textContent = P.pearls; $('hPh').textContent = P.photos.length;
    $('airBar').style.width = P.air.toFixed(1) + '%'; $('airTxt').textContent = Math.ceil(P.air) + '%';
    $('airM').classList.toggle('low', P.air < 25);
    $('spdBar').style.width = clamp((G.speed || 0) / 12 * 100, 3, 100).toFixed(0) + '%';
    $('spdTxt').textContent = (G.speed || 0).toFixed(1) + ' m/s';
    const mult = 1 + Math.floor(P.combo / 5);
    $('combo').textContent = P.combo >= 3 ? `${P.combo} pearls${mult > 1 ? ' · x' + mult : ''}` : '';
    $('combo').classList.toggle('on', P.combo >= 3);
  }

  // ---------- go
  resetRun();
  P.d = 10;
  for (let i = 0; i < 14 && !W.reef.ready(-P.d); i++) W.reef.update(-P.d);
  requestAnimationFrame(t => { last = t; frame(t) });
  setTimeout(() => $('loading').classList.add('done'), 300);
  refreshMenu();
  if (hash === 'screen') hostRoom();
  else if (hash === 'solo') { G.src = 'keys'; launch() }
  else show('menu', true);
}

// ---------- phone as controller ----------
async function runController(code) {
  $('loading').classList.add('done');
  show2('pad');
  const tilt = makeTilt();
  let room = null, tiltOk = false, phase = 'lobby', tiltOn = localStorage.getItem('cd-pad-tilt') !== '0';
  const tiltLbl = () => { $('padTilt').textContent = tiltOn ? 'Tilt: on' : 'Tilt: off'; $('padTilt').classList.toggle('on', tiltOn) };
  tiltLbl();
  const status = (t, ok) => { $('padStatus').textContent = t; $('padStatus').classList.toggle('ok', !!ok) };
  status(`Joining room ${code}…`);
  try { room = await net.join(code) } catch (e) { status(`Could not join ${code}: ${e.code || 'error'}`); $('padGo').textContent = 'Try again'; $('padGo').onclick = () => location.reload(); return }
  status(`Connected to ${code} ✓`, true);
  room.presence({ name: 'phone' });
  room.on('buzz', d => { if (navigator.vibrate) try { navigator.vibrate(d.big ? 160 : 40) } catch (e) {} });
  room.on('ph', d => { phase = d.p; $('padGo').textContent = phase === 'play' ? 'Pause' : phase === 'paused' ? 'Resume' : phase === 'over' ? 'Dive again' : 'Dive' });
  room.on('st', d => { $('padInfo').textContent = `${d.d.toLocaleString()} m · air ${d.a}%` });
  const swim = s => { room.emit('sw', { s }); $('padSwim').classList.add('hit'); setTimeout(() => $('padSwim').classList.remove('hit'), 140) };
  const swing = makeSwing(s => swim(s));
  // tap the circle to swim; drag on it to steer when there is no tilt
  const drag = { id: null, x0: 0, y0: 0, x: 0, y: 0, moved: false };
  const ps = $('padSwim');
  ps.addEventListener('pointerdown', e => { drag.id = e.pointerId; drag.x0 = drag.x = e.clientX; drag.y0 = drag.y = e.clientY; drag.moved = false });
  ps.addEventListener('pointermove', e => { if (e.pointerId !== drag.id) return; drag.x = e.clientX; drag.y = e.clientY; if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) > 14) drag.moved = true });
  const up = e => { if (e.pointerId !== drag.id) return; if (!drag.moved) swim(0.7); drag.id = null };
  ps.addEventListener('pointerup', up); ps.addEventListener('pointercancel', () => drag.id = null);
  const startSensors = async () => { if (!tiltOk) { tiltOk = await tilt.start(); swing.start(); if (!tiltOk) status('No tilt access: drag on the circle to steer', true) } };
  $('padGo').onclick = async () => { await startSensors(); if (phase === 'play') room.emit('pause', {}); else { tilt.recenter(); room.emit('go', {}) } };
  $('padTilt').onclick = async () => {
    tiltOn = !tiltOn; try { localStorage.setItem('cd-pad-tilt', tiltOn ? '1' : '0') } catch (e) {} tiltLbl();
    if (tiltOn) { await startSensors(); tilt.recenter(); status('Tilt on: tilt the phone to steer', true) } else status('Tilt off: drag on the circle to steer', true);
  };
  $('padCal').onclick = async () => { await startSensors(); tilt.recenter() };
  const R = () => Math.min(innerWidth, innerHeight) * 0.18;
  setInterval(() => {
    let b = 0, p = 0;
    if (drag.id !== null && drag.moved) { b = clamp((drag.x - drag.x0) / R(), -1, 1); p = clamp(-(drag.y - drag.y0) / R(), -1, 1) }
    else if (tiltOn && tilt.live()) { const r = tilt.read(); b = r.bank; p = r.pitch }
    room.emit('in', { b: +b.toFixed(3), p: +p.toFixed(3) });
    $('padDot').style.transform = `translate(${b * 60}px,${-p * 60}px)`;
  }, 33);
}
function show2(id) { document.getElementById(id).classList.remove('hide') }
