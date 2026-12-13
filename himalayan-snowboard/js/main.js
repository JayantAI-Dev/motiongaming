// Himalayan Snowboard: carve down a Himalayan mountain at sunrise. Lean your body in front of a webcam,
// tilt your phone, use your phone as the controller for a big screen, or the keyboard.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { G as SLOPE, H, ground, cx, halfW, setSeed, makeTerrain, makeSky, makePeaks, makeClouds, skyU, cloudU, SUN, snowU, CH } from './world.js?v=2';
import { makeScenery, makeCourse, flagU } from './props.js?v=2';
import { makeRider, OUTFITS } from './rider.js?v=2';
import { makePowder, makeTrail, makeDust, makeAvalanche, makeMist, fxU } from './fx.js?v=2';
import { makeTilt } from './tilt.js?v=2';
import { createCamera } from './camera.js?v=2';
import { audio } from './audio.js?v=2';
import * as net from './net.js?v=2';
import { LEVELS, stars, starsFor, challengeText } from './levels.js?v=2';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrapPI = a => Math.atan2(Math.sin(a), Math.cos(a));
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');
const hash = location.hash.slice(1);

addEventListener('hashchange', () => { if (/^#join-/i.test(location.hash) || location.hash === '#screen') location.reload() });
if (/^join-/i.test(hash)) runController(hash.slice(5).toUpperCase()); else runGame();

function runGame() {
  const qs = new URLSearchParams(location.search);
  const Q = qs.has('q') ? clamp(+qs.get('q'), 0, 2) : (isTouch ? 1 : 2);
  const NCH = [6, 7, 8][Q];

  // ---------- renderer, scene, lights
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  let pr = Math.min(devicePixelRatio, [1, 1.5, 2][Q]);
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('view').appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xe9cfc4, 0.00026);
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.2, 9000);

  const sky = makeSky(); scene.add(sky);
  const peaks = makePeaks(); scene.add(peaks);
  const clouds = makeClouds(); scene.add(clouds);
  const hemi = new THREE.HemisphereLight(0x9fb6ec, 0xffffff, 1.5); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffc9a0, 2.3); scene.add(sun, sun.target);
  sun.castShadow = true; const SM = [1024, 2048, 2048][Q]; sun.shadow.mapSize.set(SM, SM);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 220 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
  // reflections from the sky (goggles, board, ice)
  const envScene = new THREE.Scene(); envScene.add(makeSky().clone());
  const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;
  function rebuildEnv() { if (envRT) envRT.dispose(); envRT = pmrem.fromScene(envScene, 0, 1, 6000); scene.environment = envRT.texture; scene.environmentIntensity = 0.35 }

  const terrain = makeTerrain(scene, NCH);
  const scenery = makeScenery(scene);
  const course = makeCourse(scene);
  const rider = makeRider(OUTFITS[+localStorage.getItem('hs-outfit') || 0] || OUTFITS[0]); scene.add(rider.root);
  const powder = makePowder([1400, 2200, 3000][Q]); scene.add(powder.mesh);
  const trail = makeTrail(); scene.add(trail.mesh);
  const dust = makeDust([200, 350, 500][Q]); scene.add(dust.mesh);
  const aval = makeAvalanche(Q ? 90 : 50); scene.add(aval.mesh);
  const mist = makeMist([10, 20, 28][Q]); scene.add(mist.mesh);

  // ---------- post: gentle bloom, colour grade, vignette
  // multisampled render target: smooth edges on trees, flags and peaks
  const rt = new THREE.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, { type: THREE.HalfFloatType, samples: [0, 4, 4][Q] });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.32, 0.55, 0.9);
  bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); if (!(texel.r < 1e4 && texel.g < 1e4 && texel.b < 1e4)) texel = vec4(0.0);');
  bloom.materialHighPassFilter.needsUpdate = true;
  if (Q > 0) composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uV: { value: 0.32 }, uWhite: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uV, uWhite; varying vec2 vUv;
void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, c * vec3(0.93, 0.98, 1.08), smoothstep(0.5, 0.0, l) * 0.6);   // cool shadows
  c = mix(c, c * vec3(1.04, 1.0, 0.95), smoothstep(0.45, 1.0, l) * 0.5);   // warm light
  vec2 d = vUv - 0.5; c *= 1.0 - dot(d, d) * uV * 1.6;
  c = mix(c, vec3(0.97, 0.98, 1.0), uWhite);
  gl_FragColor = vec4(c, 1.0); }`,
  });
  composer.addPass(grade);
  function resize() {
    renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    fxU.uPx.value = innerHeight * pr * 0.9;
  }
  addEventListener('resize', resize); resize();

  // ---------- time of day: the sun climbs as you ride down
  const C = {
    dawn: { zen: 0x24447e, hor: 0xf3b49c, glow: 0xffa878, low: 0xb9a4c0, sun: 0xffc48e, hemiS: 0x8fb0f4, fog: 0xe6cdc4, cl: 0xffc2a2, sh: 0x7c84b0, el: 0.2, I: 2.4 },
    morn: { zen: 0x2f66b4, hor: 0xf4dccb, glow: 0xffd2a0, low: 0xc6cbdc, sun: 0xffe6cc, hemiS: 0xa4c2f8, fog: 0xe4e0e2, cl: 0xfff0e2, sh: 0x96a2c6, el: 0.5, I: 2.6 },
  };
  const tc = new THREE.Color(), tc2 = new THREE.Color();
  const mix = (k, a, b) => tc.set(C.dawn[a]).lerp(tc2.set(C.morn[a]), k);
  let todK = -1;
  function setTOD(k) {
    k = clamp(k, 0, 1); if (Math.abs(k - todK) < 0.002) return; const big = Math.abs(k - todK) > 0.08; todK = k;
    const el = lerp(C.dawn.el, C.morn.el, k);
    SUN.dir.set(-0.93, 0, -0.36).normalize().multiplyScalar(Math.cos(el)).setY(Math.sin(el));
    skyU.uZen.value.copy(mix(k, 'zen')); skyU.uHor.value.copy(mix(k, 'hor')); skyU.uGlow.value.copy(mix(k, 'glow')); skyU.uLow.value.copy(mix(k, 'low'));
    sun.color.copy(mix(k, 'sun')); sun.intensity = lerp(C.dawn.I, C.morn.I, k); hemi.color.copy(mix(k, 'hemiS'));
    scene.fog.color.copy(mix(k, 'fog')); cloudU.uSunC.value.copy(mix(k, 'cl')); cloudU.uShade.value.copy(mix(k, 'sh'));
    fxU.uGlow.value.copy(mix(k, 'glow')); fxU.uLit.value.copy(mix(k, 'sun')).lerp(tc2.set(0xffffff), 0.6);
    if (big || !envRT) rebuildEnv();
  }
  setTOD(0);

  // ---------- inputs
  const keys = {}; let keyJump = 0;
  addEventListener('keydown', e => {
    if (e.repeat) return; keys[e.code] = true;
    if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) { keyJump++; e.preventDefault() }
    if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
    if (e.code === 'KeyC' && cam) cam.calibrate();
    if (e.code === 'Enter' && state === 'over') again();
  });
  addEventListener('keyup', e => { keys[e.code] = false });
  const tilt = makeTilt();
  let cam = null, ctl = localStorage.getItem('hs-ctl') || (isTouch ? 'tilt' : 'cam');
  if (isTouch && ctl === 'cam') ctl = 'tilt';
  if (!isTouch && ctl === 'tilt') ctl = 'cam';
  // touch: drag to steer (when there is no tilt), tap to jump, buttons for jump and tuck
  const touch = { steer: 0, tuck: 0, jumps: 0, drag: null };
  $('view').addEventListener('pointerdown', e => { if (state !== 'play') return; touch.drag = { x: e.clientX, id: e.pointerId, t: performance.now(), moved: false } });
  $('view').addEventListener('pointermove', e => { const d = touch.drag; if (!d || d.id !== e.pointerId) return; const dx = (e.clientX - d.x) / (innerWidth * 0.18); if (Math.abs(dx) > 0.1) d.moved = true; touch.steer = clamp(dx, -1, 1) });
  const endDrag = e => { const d = touch.drag; if (!d || d.id !== e.pointerId) return; if (!d.moved && performance.now() - d.t < 300) touch.jumps++; touch.drag = null; touch.steer = 0 };
  $('view').addEventListener('pointerup', endDrag); $('view').addEventListener('pointercancel', endDrag);
  const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); on() }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, off) };
  hold($('bJump'), () => touch.jumps++, () => {}); hold($('bTuck'), () => touch.tuck = 1, () => touch.tuck = 0);
  // a phone acting as the controller for the big screen
  const remote = { on: false, steer: 0, tuck: 0, jumps: 0, last: 0 };
  let room = null;

  let lastJumps = 0;
  function readInput() {
    let steer = 0, tuck = 0, jumps = keyJump;
    const kL = keys.ArrowLeft || keys.KeyA, kR = keys.ArrowRight || keys.KeyD, kT = keys.ArrowDown || keys.KeyS;
    if (remote.on && performance.now() - remote.last < 1500) { steer = remote.steer; tuck = remote.tuck; jumps += remote.jumps }
    else if (ctl === 'cam' && cam && cam.live()) { const r = cam.read(); steer = r.steer; tuck = r.tuck; jumps += r.jumps }
    else if (ctl === 'tilt' && tilt.live()) { const r = tilt.read(); steer = r.bank; tuck = Math.max(0, r.pitch) > 0.45 ? 1 : 0 }
    if (isTouch) { if (!(ctl === 'tilt' && tilt.live())) steer = touch.steer || steer; tuck = Math.max(tuck, touch.tuck) }
    jumps += touch.jumps + (cam ? 0 : 0);
    if (kL || kR) steer = (kR ? 1 : 0) - (kL ? 1 : 0);
    if (kT) tuck = 1;
    const j = jumps > lastJumps; lastJumps = jumps;
    return { steer, tuck, jump: j };
  }

  // ---------- game state
  const S = {
    mode: 'attract', s: 0, x: 0, y: 0, vy: 0, air: false, h: 0, v: 12, spin: 0, spinV: 0, airT: 0, grabT: 0, crashT: 0, tumble: new THREE.Euler(),
    score: 0, combo: 0, best: 0, poppies: 0, gates: 0, missed: 0, tricks: 0, bestTrick: '', t: 0, sa: -90, over: false, why: '', edge: 0, steer: 0, tuck: 0, maxV: 0, pen: 0, finished: false,
  };
  let state = 'menu', seed = 1;
  function resetRun(mode, li = 0) {
    const L = mode === 'level' ? LEVELS[li] : null; S.L = L; S.li = li;
    seed = L ? L.seed : (Math.random() * 1e6) | 0; setSeed((seed % 1000) / 159);
    course.reset(seed, mode, L ? L.len : 0, L ? { mix: L.mix, diff: L.diff, gap: L.gap } : {});
    terrain.reset(); powder.clear(); trail.clear(); aval.hide(); mist.reset();
    Object.assign(S, { mode, s: 0, x: cx(0), vy: 0, air: false, h: 0, v: mode === 'attract' ? 16 : 9, spin: 0, spinV: 0, airT: 0, grabT: 0, crashT: 0, score: 0, combo: 0, poppies: 0, gates: 0, missed: 0, tricks: 0, bestTrick: '', bestPts: 0, t: 0, sa: -140, over: false, why: '', maxV: 0, pen: 0, finished: false, crashes: 0, bestSpin: 0, stars: 0 });
    S.y = ground(S.x, 0); todK = -1; setTOD(0);
    terrain.update(0); syncScenery(); course.update(0, NCH * CH - 120);
    camPos.set(S.x, S.y + 4, 8); camLook.set(S.x, S.y, -10);
  }
  function syncScenery() { const k0 = Math.floor(S.s / CH) - 1, keep = new Set(); for (let i = 0; i < NCH; i++) keep.add(k0 + i); scenery.sync(keep) }

  const mult = () => 1 + Math.min(7, Math.floor(S.combo / 3));
  function addScore(p, label) { const m = mult(), got = Math.round(p * m); S.score += got; if (label) pop(label + (got ? `  +${got}` : '')); return got }
  function crash(why) {
    if (S.crashT > 0 || S.mode === 'attract') return;
    S.crashT = 1.5; S.v *= 0.28; S.combo = 0; S.crashes++; S.air = false; S.spin = 0; S.spinV = 0;
    S.tumble.set((Math.random() - 0.5) * 1.5, Math.random() * 6, (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random()));
    audio.crash(); toast(why || 'Wipeout!');
    const p = rider.root.position; powder.emit(p, new THREE.Vector3(0, 2, 0), 70, 3, 0.9, 1.6);
    if (navigator.vibrate) try { navigator.vibrate(120) } catch (e) {}
    if (room) room.emit('buzz', { ms: 160 });
  }

  // ---------- the ride: physics in small fixed steps
  const tmpV = new THREE.Vector3(), side = new THREE.Vector3(), dirV = new THREE.Vector3();
  let sprayAcc = 0;
  function step(dt, inp) {
    const prevS = S.s;
    S.t += dt;
    if (S.crashT > 0) {
      S.crashT -= dt; S.v = Math.max(0, S.v - 8 * dt);
      const dirC = Math.atan2(cx(S.s + 3) - cx(S.s - 3), 6); S.h += (dirC - S.h) * Math.min(1, dt * 2);
      S.x += S.v * Math.sin(S.h) * dt; S.s += S.v * Math.cos(S.h) * dt; S.y = ground(S.x, S.s); S.vy = 0;
      if (S.crashT <= 0) { S.v = Math.max(S.v, 6); S.spin = 0 }
    } else {
      const steer = S.mode === 'attract' ? autoSteer() : inp.steer, tuck = S.mode === 'attract' ? 0 : inp.tuck;
      S.steer = steer; S.tuck = lerp(S.tuck, tuck, Math.min(1, dt * 8));
      const e = 0.5, gx = (ground(S.x + e, S.s) - ground(S.x - e, S.s)) / (2 * e), gs = (ground(S.x, S.s + e) - ground(S.x, S.s - e)) / (2 * e);
      if (!S.air) {
        const dirC = Math.atan2(cx(S.s + 4) - cx(S.s - 4), 8);
        const tgt = dirC + steer * 1.12 * (S.tuck > 0.5 ? 0.6 : 1), hp = S.h;
        S.h += (tgt - S.h) * Math.min(1, dt * 3.1);
        S.h += -gx * Math.cos(S.h) * 9.8 / Math.max(S.v, 5) * dt * 0.3; // the slope's side tilt pulls you down it
        S.h = clamp(S.h, dirC - 1.45, dirC + 1.45);
        const turn = Math.abs(S.h - hp) / dt;
        const along = -(gx * Math.sin(S.h) + gs * Math.cos(S.h));
        const drag = lerp(0.0026, 0.00105, S.tuck);
        const a = 9.8 * along * 0.95 - drag * S.v * S.v - turn * S.v * 0.05 - 0.3;
        S.v = clamp(S.v + a * dt, 0, 36);
        S.edge = lerp(S.edge, clamp((S.h - hp) / dt * 0.55 + steer * 0.35, -0.75, 0.75), Math.min(1, dt * 10));
        if (inp.jump) { S.vy = Math.max(S.vy, 0) + 6; S.air = true; S.airT = 0; S.spin = 0; S.grabT = 0; S.ollie = true; audio.jump() }
        // spray from the board's edge when carving
        sprayAcc += dt * (Math.abs(S.edge) * 90 + S.v * 1.2) * (Q ? 1 : 0.5);
      } else {
        S.spinV = lerp(S.spinV, steer * 7.2, Math.min(1, dt * 6)); S.spin += S.spinV * dt;
        // let go and the board settles to the nearest straight (or switch) landing
        if (Math.abs(steer) < 0.25) { const nearest = Math.round(S.spin / Math.PI) * Math.PI; S.spin += (nearest - S.spin) * Math.min(1, dt * 2.5) }
        if (tuck > 0.5) S.grabT += dt;
        S.edge = lerp(S.edge, 0, dt * 4); S.airT += dt;
        S.v = clamp(S.v - 0.0012 * S.v * S.v * dt, 0, 36);
      }
      S.x += S.v * Math.sin(S.h) * dt; S.s += S.v * Math.cos(S.h) * dt;
      const gy = ground(S.x, S.s);
      if (!S.air) {
        const yb = S.y + S.vy * dt - 9.8 * dt * dt;
        if (yb - gy > 0.14 && S.vy > -2) { S.air = true; S.y = yb; S.vy -= 9.8 * dt; S.airT = 0; S.spin = 0; S.grabT = 0; S.ollie = false }
        else { const nv = (gy - S.y) / dt; S.vy = lerp(S.vy, nv, 0.5); S.y = gy }
      } else {
        S.y += S.vy * dt; S.vy -= 9.8 * dt;
        if (S.y <= gy) land(gy);
      }
    }
    S.maxV = Math.max(S.maxV, S.v);
    if (S.L && S.s > S.L.len && !S.finished && state === 'play') finish();
    if (S.mode !== 'attract') collide(prevS);
    else for (const t of course.things) if (t.kind === 'poppy' && !t.done && Math.abs(t.s - S.s) < 1) { t.done = true; t.mesh.visible = false }
  }
  function land(gy) {
    S.air = false; S.y = gy;
    const r = wrapPI(S.spin), off = Math.min(Math.abs(r), Math.PI - Math.abs(r));
    const hard = -S.vy;
    S.vy = 0;
    if (S.mode !== 'attract' && off > 0.95) { crash('Landed sideways!'); return }
    S.spin = Math.abs(r) > Math.PI / 2 ? Math.PI : 0; // land straight, or switch (backwards)
    S.switch = S.spin !== 0;
    audio.land(clamp(hard / 10, 0.3, 1));
    tmpV.copy(rider.root.position); powder.emit(tmpV, new THREE.Vector3(0, 1.2, 0), Math.round(clamp(hard * 4, 6, 50)), 2.2, 0.7, 1.2);
    if (S.mode === 'attract' || S.airT < 0.45) return;
    const deg = Math.round(Math.abs(S.spinTotal || 0) / Math.PI) * 180, grab = S.grabT > 0.25;
    let name = [], pts = 0;
    if (deg >= 180) { name.push(deg + ''); pts += deg / 180 * 140 }
    if (grab) { name.push(deg >= 180 ? 'Grab' : 'Indy grab'); pts += 120 + S.grabT * 160 }
    if (S.airT > 0.9) pts += S.airT * 70;
    if (!name.length) name.push(S.airT > 1.2 ? 'Big air' : 'Air');
    if (pts > 0) {
      S.combo += deg >= 360 ? 2 : 1; S.tricks++; if (off <= 0.55) S.bestSpin = Math.max(S.bestSpin, deg);
      const label = name.join(' ') + (S.switch ? ' (switch)' : '') + (off > 0.55 ? ' · sketchy' : '');
      const got = addScore(pts * (off > 0.55 ? 0.6 : 1), label);
      if (got > (S.bestPts || 0)) { S.bestPts = got; S.bestTrick = label }
      audio.trick(got); if (room) room.emit('buzz', { ms: 60 });
    }
  }
  function collide(prevS) {
    const base = H(S.x, S.s), above = S.y - base;
    for (const t of course.things) {
      if (t.done || Math.abs(t.s - S.s) > 4) continue;
      if (t.kind === 'gate') {
        if (prevS < t.s && S.s >= t.s) {
          t.done = true;
          if (Math.abs(S.x - t.x) < t.hw) { S.gates++; S.combo++; addScore(100, t.last ? 'Finish!' : 'Gate'); audio.gate(S.combo); t.ring.material.opacity = 0.9 }
          else if (!t.last) { S.missed++; S.combo = 0; audio.miss(); toast('Missed a gate') }
          if (t.last) finish();
        }
      } else if (t.kind === 'poppy') {
        const d = Math.hypot(S.x - t.x, S.s - t.s, (S.y + 0.9) - t.mesh.position.y);
        if (d < t.r) { t.done = true; t.mesh.visible = false; S.poppies++; S.combo++; addScore(25); audio.poppy(S.poppies); tmpV.copy(t.mesh.position); powder.emit(tmpV, new THREE.Vector3(0, 0.5, 0), 8, 0.8, 0.35, 0.6) }
      } else if (t.kind === 'log') {
        if (Math.abs(S.s - t.s) < 0.7 && S.x > t.x0 && S.x < t.x1 && above < t.h) { t.done = true; crash('Hit a log! Jump over them') }
      } else if (t.kind === 'rock' || t.kind === 'tree' || t.kind === 'yak') {
        if (Math.hypot(S.x - t.x, S.s - t.s) < t.r + 0.35 && above < t.h) { t.done = true; crash(t.kind === 'yak' ? 'Ran into a yak!' : t.kind === 'tree' ? 'Hit a tree!' : 'Hit a rock!') }
      }
    }
  }
  // attract mode on the menu: smooth S-carves, aiming at poppies and kickers
  function autoSteer() {
    const W = halfW(S.s), u = S.x - cx(S.s);
    let aim = Math.sin(S.t * 0.75) * W * 0.35;
    for (const t of course.things) if ((t.kind === 'kicker') && t.s > S.s && t.s - S.s < 60) aim = t.x - cx(t.s);
    return clamp((aim - u) * 0.06 + Math.sin(S.t * 0.75 + 1.2) * 0.25, -0.9, 0.9);
  }

  // ---------- run start / end
  function finish() {
    if (S.finished) return; S.finished = true; audio.finish();
    setTimeout(() => endRun('Run complete!'), 900);
  }
  function endRun(why) {
    if (state !== 'play') return;
    state = 'over'; S.over = true; audio.over(); $('toast').classList.remove('on'); toastT = 0;
    const L = S.L;
    if (S.mode === 'avalanche') { const b = +localStorage.getItem('hs-best') || 0; if (S.s > b) localStorage.setItem('hs-best', Math.round(S.s)) }
    $('overT').textContent = why;
    $('overStars').classList.toggle('hide', !L); $('next').classList.add('hide'); $('mapB2').classList.toggle('hide', !L);
    if (L) {
      const got = starsFor(L, { finished: S.finished, score: S.score, poppies: S.poppies, missed: S.missed, crashes: S.crashes, bestSpin: S.bestSpin, time: S.t });
      S.stars = got; stars.set(S.li, got);
      $('overWhy').textContent = `Run ${S.li + 1} · ${L.name}`;
      const rows = [['Reach the finish', S.finished], [`Score ${L.target} points`, S.finished && S.score >= L.target], [challengeText(L), got === 3 || (got === 2 && S.score < L.target)]];
      $('overStars').innerHTML = `<div class="bigStars">${[0, 1, 2].map(i => `<i class="${i < got ? 'on' : ''}" style="animation-delay:${0.25 + i * 0.35}s">★</i>`).join('')}</div>` + rows.map(([t, ok]) => `<div class="goal ${ok ? 'ok' : ''}">${t}</div>`).join('');
      if (S.finished && S.li + 1 < LEVELS.length) $('next').classList.remove('hide');
    } else $('overWhy').textContent = 'Best run: ' + (localStorage.getItem('hs-best') || 0) + ' m';
    const stats = L ? [['Time', fmt(S.t)], ['Score', S.score], ['Gates', `${S.gates}/${course.totalGates()}`], ['Poppies', S.poppies]] : [['Distance', Math.round(S.s) + ' m'], ['Score', S.score], ['Top speed', Math.round(S.maxV * 3.6) + ' km/h'], ['Poppies', S.poppies]];
    $('overStats').innerHTML = stats.map(([a, b]) => `<div><b>${b}</b><span>${a}</span></div>`).join('') + (S.bestTrick ? `<p class="bt">Best trick: <b>${S.bestTrick}</b></p>` : '');
    setTimeout(() => { if (state === 'over') show('over') }, L && S.finished ? 300 : 1600);
    if (room) room.emit('st', { st: 'over', score: S.score, dist: Math.round(S.s), stars: L ? S.stars : null });
  }
  const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1) };
  const avOn = () => S.mode === 'avalanche' || !!(S.L && S.L.aval);
  function start(mode, li = 0) {
    lookBack = 0; $('avHaze').style.opacity = 0;
    resetRun(mode, li); state = 'play'; show(null); audio.start(); hud(true);
    $('hTime').classList.toggle('hide', mode !== 'level'); $('avMeter').classList.toggle('hide', !avOn());
    toast(S.L ? `${S.L.name}: ${challengeText(S.L)}` + (S.L.aval ? ' · avalanche behind you!' : '') : 'Avalanche behind you! Keep moving', 3.5);
    if (cam && cam.live()) cam.calibrate(); tilt.recenter();
    if (room) room.emit('st', { st: 'play' });
  }
  function again() { start(S.mode === 'attract' ? 'avalanche' : S.mode, S.li) }
  function home() { $('avHaze').style.opacity = 0; lookBack = 0; state = 'menu'; resetRun('attract'); show('menu'); hud(false); if (room) room.emit('st', { st: 'menu' }) }
  function togglePause() {
    if (state === 'play') { state = 'paused'; show('paused') } else if (state === 'paused') { state = 'play'; show(null) }
  }

  // ---------- HUD
  let toastT = 0, popT = 0;
  function toast(t, sec = 2.2) { $('toast').textContent = t; $('toast').classList.add('on'); toastT = sec }
  function pop(t) { const el = $('pop'); el.textContent = t; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); popT = 1.6 }
  function hud(on) { $('hud').classList.toggle('hide', !on) }
  function updHud(dt) {
    $('hDist').innerHTML = S.L ? `${Math.max(0, Math.round(S.L.len - S.s))}<small>m to go</small>` : `${Math.round(S.s)}<small>m</small>`;
    $('hScore').innerHTML = `<b>${S.score}</b> · ${S.poppies} <i class="pp"></i>`;
    $('hSpeed').innerHTML = `${Math.round(S.v * 3.6)}<small>km/h</small>`;
    if (S.L) { const c = S.L.ch, prog = c.k === 'poppies' ? ` · ${S.poppies}/${c.n}` : c.k === 'gates' ? (S.missed ? ' · missed one' : ' · all gates so far') : c.k === 'clean' ? (S.crashes ? ' · crashed' : ' · no crashes yet') : c.k === 'spin' ? ` · best ${S.bestSpin}` : c.k === 'time' ? ` · ${fmt(S.t)} / ${fmt(c.n)}` : ''; $('hTime').textContent = challengeText(S.L) + prog; $('hTime').classList.toggle('done', starsFor(S.L, { finished: true, score: 0, poppies: S.poppies, missed: S.missed, crashes: S.crashes, bestSpin: S.bestSpin, time: S.t }) > 1) }
    const m = mult(); $('combo').textContent = m > 1 ? `x${m}` : ''; $('combo').classList.toggle('on', m > 1);
    if (avOn()) {
      const gap = Math.max(0, S.s - S.sa); $('avGap').textContent = Math.round(gap) + ' m';
      $('avBar').style.width = clamp(gap / 160 * 100, 0, 100) + '%'; $('avMeter').classList.toggle('bad', gap < 45);
      $('avHaze').style.opacity = state === 'play' ? clamp(1 - gap / 60, 0, 1) * 0.9 : 0;
    }
    if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
    if (popT > 0 && (popT -= dt) <= 0) $('pop').classList.remove('on');
    $('camPip').classList.toggle('show', state === 'play' && ctl === 'cam' && !!cam && cam.live());
    $('touchBtns').classList.toggle('hide', !(isTouch && state === 'play' && !remote.on));
  }

  // ---------- camera follow
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(); let shake = 0, lookBack = 0;
  function follow(dt) {
    const p = rider.root.position, k = 1 - Math.exp(-dt * 4.5);
    dirV.set(Math.sin(S.h), 0, -Math.cos(S.h));
    const back = S.crashT > 0 ? 7 : lerp(5.2, 6.6, clamp(S.v / 34, 0, 1)), up = S.air ? 2.9 : 2.25;
    const want = tmpV.copy(p).addScaledVector(dirV, -back); want.y = Math.max(p.y + up, ground(want.x, -want.z) + 1.4);
    if (lookBack > 0) { want.copy(p).addScaledVector(dirV, 9).setY(p.y + 3.5) }
    camPos.lerp(want, k);
    const look = new THREE.Vector3().copy(p).addScaledVector(dirV, lookBack > 0 ? -10 : 7); look.y = p.y + (lookBack > 0 ? 6 : 0.2);
    camLook.lerp(look, k * 1.3);
    camera.position.copy(camPos); if (shake > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0));
    camera.lookAt(camLook);
    const fov = lerp(60, 74, clamp((S.v - 8) / 26, 0, 1)) + S.tuck * 3; if (Math.abs(fov - camera.fov) > 0.05) { camera.fov = lerp(camera.fov, fov, k); camera.updateProjectionMatrix() }
  }

  // ---------- frame
  let last = performance.now(), time = 0;
  function frame(nowT) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.05, (nowT - last) / 1000); last = nowT; if (window.__hsDt) dt = window.__hsDt;
    const playing = state === 'play' || state === 'menu' || (state === 'over' && S.crashT >= -5);
    const inp = readInput();
    if (state === 'play' || state === 'menu' || state === 'over') {
      const n = Math.ceil(dt / (1 / 120)), h = dt / n;
      for (let i = 0; i < n; i++) {
        const live = state === 'play' || state === 'menu';
        step(h, live ? (i === 0 ? inp : Object.assign({}, inp, { jump: false })) : { steer: 0, tuck: 0, jump: false });
        if (S.air && S.airT < h * 1.5) S.spinTotal = 0;
        if (S.air) S.spinTotal = (S.spinTotal || 0) + S.spinV * h;
      }
      time += dt;
      // the avalanche
      if (avOn() && state === 'play') {
        const va = Math.min(30, 12.5 + S.t * 0.06 + Math.max(0, S.sa) / 600);
        S.sa = Math.max(S.sa + va * dt, S.s - 170);
        const gap = S.s - S.sa;
        audio.rumble(clamp(1 - gap / 90, 0, 1)); shake = clamp(1 - gap / 70, 0, 1) * 0.25;
        if (gap < 0) { lookBack = 1; endRun('Caught by the avalanche') }
      } else if (state !== 'over') { audio.rumble(0); shake = 0 }
      if (avOn() && (S.s - S.sa < 140 || state === 'over')) aval.update(S.sa, time, sun.color); else aval.hide();
      if (state === 'over' && avOn() && lookBack) { S.sa += 22 * dt; grade.uniforms.uWhite.value = clamp((S.sa - S.s) / 25, 0, 0.92) } else grade.uniforms.uWhite.value = 0;
      if (state === 'over' && !lookBack) S.v = Math.max(0, S.v - 6 * dt);
    }
    // world upkeep
    const built = terrain.update(S.s); if (built.length) syncScenery();
    course.update(S.s, NCH * CH - 120);
    setTOD(S.mode === 'attract' ? 0.35 : S.L ? S.L.tod + S.s / S.L.len * 0.12 : S.s / 4500);
    // rider pose
    const p = rider.root.position; p.set(S.x, S.y + 0.03, -S.s);
    const n = new THREE.Vector3(-(ground(S.x + 0.5, S.s) - ground(S.x - 0.5, S.s)), 1, (ground(S.x, S.s + 0.6) - ground(S.x, S.s - 0.6)) / 1.2 * 1).normalize();
    if (!S.air && S.crashT <= 0) rider.root.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n), Math.min(1, dt * 10));
    else if (S.crashT > 0) rider.root.quaternion.slerp(new THREE.Quaternion(), dt * 3);
    rider.yaw.rotation.set(0, -S.h + S.spin, 0);
    if (S.crashT > 0) { rider.yaw.rotation.x = Math.sin(S.crashT * 9) * S.tumble.x; rider.yaw.rotation.z = S.tumble.z * Math.min(1, (1.5 - S.crashT) * 4) * (S.crashT > 0.4 ? 1.4 : S.crashT * 3.5) }
    else { rider.yaw.rotation.x = 0; rider.yaw.rotation.z = 0 }
    const P = rider.pose; P.edge = S.edge; P.crouch = S.air ? 0.45 : lerp(0.2, 0.95, S.tuck) + Math.abs(S.edge) * 0.25; P.grab = lerp(P.grab, S.air && S.tuck > 0.5 ? 1 : 0, Math.min(1, dt * 10));
    P.armsL = S.air ? 0.9 : lerp(0.55, 0.1, S.tuck) + (S.edge < 0 ? 0.3 : 0); P.armsR = S.air ? 0.9 : lerp(0.55, 0.1, S.tuck) + (S.edge > 0 ? 0.3 : 0);
    P.twist = S.air ? clamp(S.spinV / 7, -1, 1) : S.steer * 0.6;
    rider.apply(time); rider.root.updateMatrixWorld(true);
    // spray + trail
    if (!S.air && S.crashT <= 0 && S.v > 3) {
      rider.tail(tmpV); side.set(Math.cos(S.h), 0, Math.sin(S.h));
      const out = Math.sign(S.edge || 1), sv = new THREE.Vector3(side.x * -out * (2 + Math.abs(S.edge) * 6), 1.0 + Math.abs(S.edge) * 3.2, side.z * -out * (2 + Math.abs(S.edge) * 6)).addScaledVector(dirV.set(Math.sin(S.h), 0, -Math.cos(S.h)), S.v * 0.35);
      const nn = Math.floor(sprayAcc); sprayAcc -= nn; if (nn > 0) powder.emit(tmpV, sv, Math.min(nn, 40), 0.9 + Math.abs(S.edge) * 1.2, 0.32 + Math.abs(S.edge) * 0.3, 0.9 + Math.abs(S.edge) * 0.6);
    } else sprayAcc = 0;
    trail.push(p, side.set(Math.cos(S.h), 0, Math.sin(S.h)), !S.air && S.crashT <= 0);
    powder.update(dt); course.animate(dt, time); flagU.uT.value = time; cloudU.uT.value = time;
    follow(dt); if (state === 'over' && lookBack) lookBack = 1;
    dust.update(time, camera.position); mist.update(S.s, cloudU.uSunC.value);
    sky.position.copy(camera.position); peaks.position.set(camera.position.x, camera.position.y - 20, camera.position.z);
    clouds.position.set(camera.position.x, camera.position.y - 125, camera.position.z); cloudU.uOff.value.set(0, 0);
    sun.position.copy(p).addScaledVector(SUN.dir, 120); sun.target.position.copy(p); sun.target.updateMatrixWorld();
    if (state === 'play' || state === 'over') updHud(dt); else updHud(0);
    if (room && state === 'play' && (time * 10 | 0) % 3 === 0) room.emit('st', { st: 'play', score: S.score, v: Math.round(S.v * 3.6) });
    composer.render();
    // dynamic resolution: keep it smooth on slower machines
    fpsAvg = lerp(fpsAvg, 1 / Math.max(dt, 1e-3), 0.03);
    if (!qs.has('fixres') && nowT - lastRes > 3000) { lastRes = nowT; const max = Math.min(devicePixelRatio, [1, 1.5, 2][Q]); const npr = fpsAvg < 40 ? Math.max(0.6, pr - 0.2) : fpsAvg > 56 ? Math.min(max, pr + 0.1) : pr; if (Math.abs(npr - pr) > 0.01) { pr = npr; renderer.setPixelRatio(pr); composer.setPixelRatio(pr); resize() } }
  }
  let fpsAvg = 60, lastRes = 0;

  // ---------- screens
  const screens = ['menu', 'ready', 'paused', 'over', 'lobby', 'sheet', 'map'];
  function show(id) { screens.forEach(s => $(s).classList.toggle('hide', s !== id)) }
  function setCtl(c) {
    ctl = c; localStorage.setItem('hs-ctl', c); if ($('tiltB')) $('tiltB').classList.toggle('off', c !== 'tilt');
    document.querySelectorAll('.chip[data-ctl]').forEach(b => b.classList.toggle('sel', b.dataset.ctl === c));
  }
  document.querySelectorAll('.chip[data-ctl]').forEach(b => b.onclick = () => setCtl(b.dataset.ctl)); setCtl(ctl);
  let pendingMode = 'avalanche', pendingLevel = 0;
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); if (b.dataset.mode === 'map') return openMap(); pendingMode = b.dataset.mode; ready() });
  // ---------- the road map: twelve runs down the mountain
  const nextLevel = () => { let i = 0; while (i < LEVELS.length - 1 && stars.get(i) > 0) i++; return i };
  function openMap() {
    const list = $('mapList'), H0 = 132, pts = [];
    list.innerHTML = '';
    LEVELS.forEach((L, i) => {
      const x = 50 + Math.sin(i * 1.15 + 0.4) * 27, y = 70 + i * H0; pts.push([x, y]);
      const st = stars.get(i), open = stars.unlocked(i), b = document.createElement('button');
      b.className = 'node' + (open ? '' : ' locked') + (i === nextLevel() && open ? ' next' : '') + (st ? ' done' : '');
      b.style.left = x + '%'; b.style.top = y + 'px';
      b.innerHTML = `<i>${open ? i + 1 : '🔒'}</i><b>${L.name}</b><span class="st">${[0, 1, 2].map(k => `<u class="${k < st ? 'on' : ''}">★</u>`).join('')}</span><small>${(L.len / 1000).toFixed(1)} km · ${challengeText(L)}${L.aval ? ' · avalanche' : ''}</small>`;
      b.onclick = () => { if (!open) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return } pendingMode = 'level'; pendingLevel = i; ready() };
      list.appendChild(b);
    });
    list.style.height = (70 + LEVELS.length * H0) + 'px';
    // the trail between the runs, drawn as a ski track
    const W = 1000, d = pts.map(([x, y], i) => { if (!i) return `M${x * 10},${y}`; const [px, py] = pts[i - 1]; return `C${px * 10},${py + H0 * 0.55} ${x * 10},${y - H0 * 0.55} ${x * 10},${y}` }).join(' ');
    const done = pts.slice(0, Math.min(pts.length, nextLevel() + 1));
    const d2 = done.map(([x, y], i) => { if (!i) return `M${x * 10},${y}`; const [px, py] = done[i - 1]; return `C${px * 10},${py + H0 * 0.55} ${x * 10},${y - H0 * 0.55} ${x * 10},${y}` }).join(' ');
    list.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 ${W} ${70 + LEVELS.length * H0}" preserveAspectRatio="none"><path d="${d}" class="trail"/><path d="${d2}" class="trail done"/></svg>`);
    $('mapTotal').textContent = `★ ${stars.total()} / ${LEVELS.length * 3}`;
    show('map');
    const nx = list.querySelector('.node.next'); if (nx) setTimeout(() => nx.scrollIntoView({ block: 'center' }), 30);
  }
  $('mapX').onclick = () => { show('menu'); bestLine() };
  function bestLine() {
    const b = localStorage.getItem('hs-best');
    $('best').textContent = b ? `Avalanche best ${b} m` : '';
    $('runsStars').textContent = `★ ${stars.total()} / ${LEVELS.length * 3}`;
  }
  bestLine();
  // ready screen: shows how to ride with the chosen controls, and checks them
  async function ready() {
    show('ready'); const mode = pendingMode;
    $('readyCam').classList.toggle('hide', ctl !== 'cam'); $('readyTilt').classList.toggle('hide', ctl !== 'tilt'); $('readyKeys').classList.toggle('hide', ctl !== 'keys');
    const L = mode === 'level' ? LEVELS[pendingLevel] : null;
    $('readyMode').textContent = L ? `Run ${pendingLevel + 1} · ${L.name}` : 'Avalanche run';
    $('readyGoals').innerHTML = L ? [`Reach the finish (${(L.len / 1000).toFixed(1)} km)`, `Score ${L.target} points`, challengeText(L)].map((t, i) => `<div class="${i < stars.get(pendingLevel) ? 'ok' : ''}"><u>★</u> ${t}</div>`).join('') + (L.aval ? '<p>The avalanche is chasing you on this run!</p>' : '') : '';
    $('readyGo').disabled = false; $('readyStat').textContent = '';
    if (ctl === 'cam') {
      if (!cam) cam = createCamera();
      $('readyPrev').replaceChildren(cam.preview); $('camPip').replaceChildren();
      $('readyGo').disabled = true;
      try { await cam.start(t => $('readyStat').textContent = t); $('readyStat').textContent = 'Stand where the camera sees your shoulders, then lean to try it'; $('readyGo').disabled = false }
      catch (e) { $('readyStat').textContent = 'The camera did not start (' + (e && e.message || e) + '). You can use the keyboard instead.'; $('readyGo').disabled = false; setCtl('keys') }
    } else if (ctl === 'tilt') {
      const ok = await tilt.start(); $('readyStat').textContent = ok ? 'Hold the phone sideways like a steering wheel' : 'No motion sensor: drag on the screen to steer';
    }
  }
  $('readyGo').onclick = () => { if (cam && ctl === 'cam') { $('camPip').replaceChildren(cam.preview) } start(pendingMode, pendingLevel) };
  $('readyBack').onclick = () => show('menu');
  $('pauseB').onclick = togglePause; $('resume').onclick = togglePause; $('quit').onclick = home;
  $('again').onclick = again; $('home').onclick = home;
  $('next').onclick = () => { pendingMode = 'level'; pendingLevel = Math.min(LEVELS.length - 1, S.li + 1); show(null); ready() };
  $('mapB2').onclick = () => { home(); openMap() };
  // phones: switch tilt steering on or off at any time (off = drag on the screen to steer)
  const updTiltB = () => $('tiltB').classList.toggle('off', ctl !== 'tilt');
  $('tiltB').onclick = async e => {
    e.stopPropagation();
    if (ctl === 'tilt') { setCtl('keys'); toast('Tilt off: drag on the screen to steer') }
    else { const ok = await tilt.start(); setCtl('tilt'); tilt.recenter(); toast(ok ? 'Tilt steering on' : 'No motion sensor found: drag to steer') }
    updTiltB();
  };
  updTiltB();
  $('muteB').onclick = () => { $('muteB').classList.toggle('off', !audio.toggle()) }; $('muteB').classList.toggle('off', !audio.on);
  $('outfitB').onclick = () => { const i = ((+localStorage.getItem('hs-outfit') || 0) + 1) % OUTFITS.length; localStorage.setItem('hs-outfit', i); rider.setOutfit(OUTFITS[i]) };
  $('howB').onclick = () => show('sheet'); $('sheetX').onclick = () => show('menu');
  $('screenB').onclick = () => { location.hash = '#screen' };
  $('joinB').onclick = () => { const c = $('joinCode').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) location.hash = '#join-' + c; else $('joinCode').focus() };

  // ---------- big screen mode: a phone is the controller
  async function hostRoom() {
    show('lobby'); const code = net.newCode();
    $('codeOut').textContent = code; const url = location.href.split('#')[0] + '#join-' + code; $('joinUrl').textContent = url.replace(/^https?:\/\//, '');
    $('lobbyStatus').textContent = 'Opening the room…';
    try {
      room = await net.host(code);
      $('lobbyStatus').textContent = 'Open this page on your phone and type the code, or scan the link.';
      room.onPeers(ps => {
        remote.on = ps.length > 0;
        $('lobbyStatus').textContent = ps.length ? 'Phone connected! Pick a run on the phone (or here).' : 'Waiting for a phone…';
        $('lobbyStatus').classList.toggle('ok', ps.length > 0);
      });
      room.on('in', d => { remote.steer = clamp(+d.s || 0, -1, 1); remote.tuck = clamp(+d.t || 0, 0, 1); remote.jumps = +d.j || 0; remote.last = performance.now() });
      room.on('go', d => { audio.start(); d.mode === 'level' ? start('level', nextLevel()) : start('avalanche') });
      room.on('cmd', d => { if (d.c === 'pause') togglePause(); if (d.c === 'home') home(); if (d.c === 'again' && state === 'over') again() });
    } catch (e) { $('lobbyStatus').textContent = 'Could not open a room (' + (e.code || e.message || e) + '). Reload to try again.' }
  }
  $('lobbyGo').onclick = () => { audio.start(); start('avalanche') };
  $('lobbyGo2').onclick = () => { audio.start(); start('level', nextLevel()) };

  resetRun('attract');
  requestAnimationFrame(t => { last = t; requestAnimationFrame(frame) });
  setTimeout(() => $('loading').classList.add('done'), 300);
  if (hash === 'screen') hostRoom(); else show('menu');
  window.__hs = { S, autoSteer: () => autoSteer(), crash, cx, ground, halfW, warp(s, x = 0) { S.s = s; S.x = cx(s) + x; S.y = ground(S.x, s); S.h = Math.atan2(cx(s + 4) - cx(s - 4), 8); camPos.set(S.x, S.y + 3, -s + 7); camLook.set(S.x, S.y, -s - 7) }, start, step, course, camera, setTOD, resetRun, get state() { return state }, show, cam: () => cam, rider, scene, renderer };
}

// ---------- the phone as a controller (#join-CODE): no 3D, just tilt + two buttons
function runController(code) {
  document.body.classList.add('ctlPage');
  ['loading', 'menu', 'hud'].forEach(id => $(id) && $(id).classList.add('hide'));
  const el = $('ctl'); el.classList.remove('hide');
  $('ctlCode').textContent = code;
  const tilt = makeTilt();
  let room = null, jumps = 0, tuck = 0, steerTouch = 0;
  const stat = t => $('ctlStat').textContent = t;
  $('ctlStart').onclick = async () => {
    const ok = await tilt.start(); $('ctlStart').classList.add('hide'); $('ctlPad').classList.remove('hide');
    if (!ok) stat('No motion sensor: drag the bar to steer');
    if (!room) connect();
  };
  async function connect() {
    stat('Connecting to the big screen…');
    try {
      room = await net.join(code);
      stat('Connected · hold the phone sideways like a wheel');
      room.presence({ name: 'rider' });
      room.on('buzz', d => { if (navigator.vibrate) try { navigator.vibrate(d.ms || 80) } catch (e) {} });
      room.on('st', d => { if (d.st === 'over') { $('ctlRuns').classList.remove('hide'); stat(`Run over · ${d.score} points · ${d.dist} m`) } else if (d.st === 'play') { $('ctlRuns').classList.add('hide'); if (d.v != null) $('ctlSpeed').textContent = d.v + ' km/h' } else if (d.st === 'menu') $('ctlRuns').classList.remove('hide') });
      room.onLost = () => stat('Lost the big screen. Reload to reconnect.');
      setInterval(send, 33);
    } catch (e) { stat('Could not connect (' + (e.code || e.message || e) + '). Check the code on the big screen.') }
  }
  function send() {
    const r = tilt.live() ? tilt.read() : { bank: steerTouch, pitch: 0 };
    const s = tilt.live() ? r.bank : steerTouch;
    document.querySelector('#ctlTrack i').style.left = (50 + s * 42) + '%';
    room && room.emit('in', { s: +s.toFixed(3), t: tuck, j: jumps });
  }
  const hold = (b, on, off) => { b.addEventListener('pointerdown', e => { e.preventDefault(); on() }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, off) };
  hold($('ctlJump'), () => { jumps++; if (navigator.vibrate) try { navigator.vibrate(20) } catch (e) {} }, () => {});
  hold($('ctlTuck'), () => tuck = 1, () => tuck = 0);
  const track = $('ctlTrack');
  track.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') { const r = track.getBoundingClientRect(); steerTouch = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1) } });
  track.addEventListener('pointerup', () => steerTouch = 0);
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { room && room.emit('go', { mode: b.dataset.go }); tilt.recenter(); $('ctlRuns').classList.add('hide') });
  $('ctlRe').onclick = () => tilt.recenter();
}
