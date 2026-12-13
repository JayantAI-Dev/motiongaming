// Monsoon Glide: an endless paper-glider flight over a monsoon city at dusk.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { makeSky, makeSkyline, SKY, SKYU } from './sky.js';
import { makeCity, glowTexture } from './city.js';
import { THEMES, skies } from './themes.js';
import { setPathSeed, pathX, pathY } from './path.js';
import { makeRain, makeBolt, LensShader, makeFireworks } from './fx.js';
import { makeGlider, PLANES, MODELS } from './glider.js';
import { makeTerrain, terrainH } from './terrain.js';
import { makeTilt, makeTouch, makeKeys } from './input.js?v=10';
import { makeCamera, preloadTracker } from './camera.js?v=14';
import { audio } from './audio.js';
import { missions, REWARD, TOWARD } from './missions.js';
import * as net from './net.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');
const hash = location.hash.slice(1);

// ---------- phone controller page (#join-CODE): no 3D at all ----------
addEventListener('hashchange', () => { if (/^#join-/i.test(location.hash) || location.hash === '#screen') location.reload() });
if (/^join-/i.test(hash)) { runController(hash.slice(5).toUpperCase()) }
else runGame();

function runGame() {
  const qs = new URLSearchParams(location.search);
  const Q = qs.has('q') ? clamp(+qs.get('q'), 0, 2) : (isTouch ? 1 : 2);
  const NCH = [9, 12, 15][Q];

  // ---------- renderer & scene
  const renderer = new THREE.WebGLRenderer({ antialias: Q === 2, powerPreference: 'high-performance' });
  const maxPR = [1, 1.5, 2][Q];
  let pr = Math.min(devicePixelRatio, maxPR);
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;
  $('view').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(SKY.fog, [0.0058, 0.0048, 0.0042][Q]);
  const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.2, 4000);
  const time = { value: 0 };

  const sky = makeSky(); scene.add(sky.mesh);
  const skyline = makeSkyline(); scene.add(skyline.mesh);

  // reflections for wet roofs, glass, the street and the sea come from the sky itself
  const envScene = new THREE.Scene(); envScene.add(makeSky(50).mesh);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;
  function rebuildEnv() {
    const f = SKYU.uFlash.value; SKYU.uFlash.value = 0;
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene, 0.02, 0.1, 200);
    scene.environment = envRT.texture; scene.environmentIntensity = 0.55;
    SKYU.uFlash.value = f;
  }
  const hemi = new THREE.HemisphereLight(0x7a74b8, 0xc0683a, 0.75); scene.add(hemi);
  const dusk = new THREE.DirectionalLight(0xff9a6a, 1.1); dusk.position.set(30, 25, -100); scene.add(dusk); scene.add(dusk.target);

  const litU = { value: 1 };
  const city = makeCity(scene, { chunks: NCH, time, pixel: pr, lit: litU });
  const glider = makeGlider(); scene.add(glider.root); glider.trails.forEach(t => scene.add(t));
  const terrain = makeTerrain(scene, time);
  let PL = PLANES.find(p => p.id === skies.plane) || PLANES[0];
  glider.setModel(PL.id);
  const rain = makeRain([1800, 3200, 5000][Q]); scene.add(rain.mesh);
  const bolt = makeBolt(scene);
  const fireworks = makeFireworks(scene, glowTexture(), [1200, 2000, 2800][Q]);
  const FOG0 = [0.0058, 0.0048, 0.0042][Q];

  // ---------- skies (themes)
  let TH = THEMES[0], runSeed = 7;
  function applyTheme(t, rebuild = true) {
    TH = t;
    SKY.zenith.set(t.zen); SKY.mid.set(t.mid); SKY.horizon.set(t.hor); SKY.glow.set(t.glow); SKY.fog.set(t.fog);
    SKYU.uSunDir.value.set(...t.sun).normalize(); SKYU.uSunDisc.value = t.sunDisc;
    SKYU.uStars.value = t.stars; SKYU.uMoon.value = t.moon; SKYU.uCloudAmt.value = t.clouds;
    SKYU.uCloudDark.value.setRGB(...t.cloudDark); SKYU.uCloudLit.value = t.cloudLit;
    scene.fog.density = FOG0 * t.fogMul;
    renderer.toneMappingExposure = t.exposure;
    bloom.strength = [0.45, 0.55, 0.6][Q] * (t.bloom || 1);
    hemi.color.set(t.hemiSky); hemi.groundColor.set(t.hemiGround);
    dusk.color.set(t.light); dusk.intensity = t.lightI;
    litU.value = t.lit; skyline.uni.uLit.value = t.lit; skyline.uni.uSea.value = t.sea;
    fireworks.on = !!t.fireworks;
    city.setTheme(t);
    terrain.set(t.biome || 0);
    const B = t.biome || 0;
    skyline.uni.uMode.value = [0, 2, 1, 3, 3, 0][B]; skyline.uni.uSide.value = [0, 0, 0, 0, 1, -1][B];
    rebuildEnv();
    audio.music(t.music);
    if (rebuild) { city.reset(runSeed) }
  }

  // ---------- post
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), [0.45, 0.55, 0.6][Q], 0.5, 0.85);
  // one bad pixel (NaN/inf) would smear over the whole screen through the bloom blur: drop it at the source
  bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );',
    'vec4 texel = texture2D( tDiffuse, vUv ); if (any(isnan(texel)) || any(isinf(texel))) texel = vec4(0.); texel = min(texel, vec4(64.));');
  bloom.materialHighPassFilter.needsUpdate = true;
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const lens = new ShaderPass(LensShader);
  lens.uniforms.uDrops.value = Q > 0 ? 1 : 0;
  composer.addPass(lens);
  const resize = () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
    lens.uniforms.uRes.value.set(innerWidth * pr, innerHeight * pr);
  };
  addEventListener('resize', resize); resize();

  // ---------- input
  const tilt = makeTilt(), touch = makeTouch($('view')), keys = makeKeys(), cam = makeCamera();
  document.body.appendChild(cam.preview);
  let src = 'keys';               // keys | tilt | thumb | remote | cam
  const remote = { bank: 0, pitch: 0, t: 0 };
  let room = null;

  // ---------- game state
  const G = {
    phase: 'menu', pos: new THREE.Vector3(), yaw: 0, th: 0, bank: 0, v: 22, wet: 0, folds: 3,
    s: 0, lan: 0, pts: 0, combo: 0, comboT: 0, inv: 0, hitT: 0, upd: 0, dead: 0, why: '', near: new Set(), soakT: 0,
    roll: 0, shake: 0, t: 0, runT: 0, steams: 0, maxCombo: 0, lastU: null, opened: [], chkT: 0,
    nearN: 0, pages: 0, cleanT: 0, cleanBest: 0, lowT: 0, planeSeen: null, misT: 0,
  };
  const best = () => +(localStorage.getItem('mg-best') || 0);
  const bestDist = () => +(localStorage.getItem('mg-bestd') || 0);
  const showBest = () => { $('best').textContent = best() ? `${best().toLocaleString()} pts · ${bestDist().toLocaleString()} m` : 'none yet' };
  showBest();

  // folds (lives) icons
  const foldSvg = '<svg viewBox="-60 -40 120 80"><path d="M0 -34 L52 26 L4 14 L0 30 L-4 14 L-52 26 Z" fill="#f6efe4"/></svg>';
  $('folds').innerHTML = foldSvg.repeat(3);
  const drawFolds = () => [...$('folds').children].forEach((e, i) => e.classList.toggle('lost', i >= G.folds));

  let toastT = 0, warnT = 0, banT = 0, misFresh = false;
  const banQ = [];
  // a card that slides in at the top: unlocks and finished missions
  function banner(kind, title, sub, ico) { banQ.push({ kind, title, sub, ico }); if (banT <= 0) nextBanner() }
  function nextBanner() {
    const b = banQ.shift(); if (!b) { $('banner').classList.remove('on'); return }
    $('banK').textContent = b.kind; $('banT').textContent = b.title; $('banS').textContent = b.sub || '';
    const i = $('banI'); i.removeAttribute('style'); i.className = '';
    if (b.ico && b.ico.sky) { i.textContent = ''; i.style.background = `linear-gradient(180deg,${b.ico.sky[0]},${b.ico.sky[1]} 55%,${b.ico.sky[2]})` }
    else if (b.ico && b.ico.plane) { i.className = 'pl-' + b.ico.plane; i.innerHTML = planeSvg(b.ico.plane) }
    else i.textContent = b.ico || '★';
    $('banner').classList.add('on'); banT = 3.6;
  }
  const planeOpen = p => !p.unlock || skies.total >= p.unlock;
  // the mission list in the corner, plus how close the next unlock is
  function nextGoal() {
    const t = THEMES.find(x => !skies.isOpen(x.id));
    if (t) { const v = Math.max(skies.best(t.goal.stat), runStats()[t.goal.stat] || 0); return { name: t.name, v: Math.min(v, t.goal.n), n: t.goal.n, unit: { dist: ' m', lan: ' lanterns', combo: ' in a row', steam: ' steams' }[t.goal.stat] } }
    const p = PLANES.find(x => x.unlock && skies.total + G.lan < x.unlock);
    if (p) return { name: p.name, v: skies.total + G.lan, n: p.unlock, unit: ' lanterns in total' };
    return null;
  }
  function drawMis() {
    let h = missions.list.map(m => `<div class="${m.ok ? 'ok' : ''}">${missions.label(m)} <i>${m.ok ? '' : `${m.v}/${m.n}`}</i></div>`).join('');
    const g = nextGoal();
    if (g) h += `<div class="next">${g.name} <u><b style="width:${Math.round(g.v / g.n * 100)}%"></b></u> <i>${g.v.toLocaleString()}/${g.n.toLocaleString()}${g.unit}</i></div>`;
    $('mis').innerHTML = h;
  }
  function misList(title) {
    return `<h4>${title}</h4>` + missions.list.map(m => `<div class="${m.ok ? 'ok' : ''}">${missions.label(m)}${m.ok ? `<i>+${REWARD}</i>` : G.phase === 'ready' ? '' : `<i>${m.v}/${m.n}</i>`}</div>`).join('');
  }
  const toast = (msg, dur = 1.6) => { $('toast').textContent = msg; $('toast').classList.add('on'); toastT = dur };
  const warn = (msg, red) => { $('warn').textContent = msg; $('warn').classList.add('on'); $('warn').classList.toggle('red', !!red); warnT = 0.25 };

  function newRun() {
    const seed = (Math.random() * 1e6) | 0;
    runSeed = seed;
    setPathSeed(seed);
    terrain.syncPath();
    city.reset(seed);
    Object.assign(G, { yaw: 0, th: 0, bank: 0, v: 22, wet: 0, folds: 3, s: 0, lan: 0, pts: 0, combo: 0, comboT: 0, inv: 0, hitT: 0, upd: 0, dead: 0, why: '', soakT: 0, roll: 0, shake: 0, runT: 0 });
    G.near.clear(); G.steams = 0; G.maxCombo = 0; G.lastU = null; G.opened = []; G.chkT = 0;
    Object.assign(G, { nearN: 0, pages: 0, cleanT: 0, cleanBest: 0, lowT: 0, misT: 0, allM: false, goalSaid: null, planeSeen: new Set(PLANES.filter(planeOpen).map(p => p.id)) });
    if (!misFresh) missions.pick(); misFresh = false;
    drawMis();
    if (src === 'cam') G.v = 16;
    G.pos.set(pathX(0), pathY(0), 0);
    glider.resetTrails(); drawFolds();
    placeCamera(true);
  }

  // ---------- flight
  // camera flying starts gentler (slower), and eases up to the normal speed over the first 2.5 km
  const camEase = () => src === 'cam' ? Math.min(1, G.s / 2500) : 1;
  const vTrim = () => 21 + PL.trim + 13 * Math.min(1, G.s / 4000) - 6 * (1 - camEase());
  const fwd = new THREE.Vector3(), vel = new THREE.Vector3();
  function readInput(dt) {
    if (src === 'remote') return performance.now() - remote.t < 1500 ? remote : { bank: 0, pitch: 0 };
    if (src === 'tilt') { if (touch.active()) return touch.read(); return tilt.read() }
    if (src === 'thumb') return touch.read();
    if (src === 'cam') {
      // keys still work as a backup while the camera steers
      // only real key presses, never the mouse: the mouse pointer resting off-centre used to steer instead of the camera
      if (keys.pressed()) return keys.read(dt, true);
      return cam.read();
    }
    return keys.read(dt);
  }

  function fly(dt) {
    const inp = readInput(dt);
    const a = 1 - Math.exp(-dt * (src === 'cam' ? 8 : 5)); // the camera input is already smoothed, so follow it more closely
    G.bank += (inp.bank - G.bank) * a;
    // banking turns the glider; with no input it drifts back to straight
    G.yaw += G.bank * 1.05 * PL.turn * dt;
    if (Math.abs(inp.bank) < 0.08) G.yaw -= G.yaw * 0.9 * dt;
    G.yaw = clamp(G.yaw, -0.95, 0.95);
    const thT = inp.pitch * 0.5 - G.wet * 0.12;
    G.th += (thT - G.th) * (1 - Math.exp(-dt * 3.5));
    // diving trades height for speed, climbing spends it
    const acc = -9.8 * Math.sin(G.th) * 0.95 - (G.v - vTrim()) * 0.3;
    G.v = clamp(G.v + acc * dt, 11, 58);
    fwd.set(Math.sin(G.yaw) * Math.cos(G.th), Math.sin(G.th), -Math.cos(G.yaw) * Math.cos(G.th));
    const stall = 14 - 3.5 * (1 - camEase());
    let sink = (1.0 + G.wet * 3.6) * PL.sink + (G.v < stall ? (stall - G.v) * 0.6 : 0);
    // updraft
    const u = inUpdraft();
    if (u) { G.upd = Math.min(1, G.upd + dt * 4); if (u !== G.lastU) { G.lastU = u; G.steams++ } } else G.upd = Math.max(0, G.upd - dt * 2);
    const lift = G.upd * 12;
    vel.copy(fwd).multiplyScalar(G.v); vel.y += lift - sink;
    G.pos.addScaledVector(vel, dt);
    G.s = Math.max(G.s, -G.pos.z);

    // the monsoon soaks the paper; chai steam dries it
    const rainAmt = rainLevel();
    G.wet = clamp(G.wet + dt * (0.0105 + 0.006 * rainAmt + 0.004 * Math.min(1, G.s / 5000)) * (0.7 + 0.3 * TH.rain) - G.upd * dt * 0.9, 0, 1);
    if (G.upd > 0.5 && G.wet < 0.02 && u && !u.told) { u.told = true; toast('Dry and warm ☕') }
    if (G.wet >= 1) G.soakT += dt; else G.soakT = 0;

    // soft walls: crosswinds push you back toward the city's heart
    const off = G.pos.x - pathX(G.s);
    if (Math.abs(off) > 46) { G.yaw -= Math.sign(off) * 1.6 * dt; warn('Crosswind ⟵ turn back'); }
    if (G.pos.y > 92) { G.pos.y -= (G.pos.y - 92) * 2 * dt; G.th = Math.min(G.th, 0); warn('Storm clouds above', true) }
    if (TH.biome) {
      const gy = terrainH(TH.biome, G.pos.x, G.pos.z), wet = [3, 4, 5].includes(TH.biome);
      if (G.pos.y < Math.max(gy, wet ? 0 : -99) + 1.1) { crash(wet && gy < 0.2 ? 'You splashed into the water.' : 'You flew into the ground.'); return }
    } else if (G.pos.y < 2.5) { crash('You touched down in a puddle.'); return }
    if (G.wet > 0.82) warn(G.wet >= 1 ? 'Soaked! Find chai steam ☕' : 'Paper getting heavy, find chai steam ☕');

    collide(dt);
    // score: distance plus lanterns
    G.comboT -= dt; if (G.comboT <= 0 && G.combo) { G.combo = 0; $('combo').classList.remove('on') }
    G.inv = Math.max(0, G.inv - dt);
    G.runT += dt;
    // sky challenges
    G.chkT -= dt;
    if (G.chkT <= 0) {
      G.chkT = 0.5;
      for (const t of skies.check(runStats())) { G.opened.push(t); banner('New sky unlocked', t.name, t.blurb + ' Pick it from the menu.', { sky: t.swatch }); audio.page() }
      for (const p of PLANES) if (p.unlock && !G.planeSeen.has(p.id) && skies.total + G.lan >= p.unlock) { G.planeSeen.add(p.id); G.opened.push({ name: p.name + ' (plane)' }); banner('New plane unlocked', p.name, p.blurb + '. Pick it from the menu.', { plane: p.id }); audio.page() }
      for (const m of missions.update(G)) { G.pts += REWARD; skies.addTotal(TOWARD); banner('Mission complete', missions.label(m), `+${REWARD} points · +${TOWARD} toward new planes`, '★'); audio.page() }
      if (missions.list.length && missions.list.every(m => m.ok) && !G.allM) { G.allM = true; G.pts += 500; banner('All missions done', 'Triple star flight', '+500 bonus points', '✦') }
      const g = nextGoal();
      if (g && g.v / g.n >= 0.8 && G.goalSaid !== g.name) { G.goalSaid = g.name; toast(`Almost there: ${g.name} ${g.v.toLocaleString()}/${g.n.toLocaleString()}${g.unit}`, 2.6) }
      drawMis();
    }
    // mission counters
    G.cleanT += dt; G.cleanBest = Math.max(G.cleanBest, G.cleanT);
    const ground = TH.biome ? Math.max(terrainH(TH.biome, G.pos.x, G.pos.z), [3, 4, 5].includes(TH.biome) ? 0 : -99) : 0;
    if (G.pos.y - ground < (TH.biome ? 9 : 16)) G.lowT += dt;
  }

  function rainLevel() { return 0.55 + 0.45 * Math.sin(G.t * 0.045 + 1.3) * Math.sin(G.t * 0.017) }

  function inUpdraft() {
    for (const ch of city.chunks) {
      const u = ch && ch.updraft; if (!u) continue;
      if (Math.abs(-u.z - G.s) > 20) continue;
      if (Math.hypot(G.pos.x - u.x, G.pos.z - u.z) < u.r + 0.8 && G.pos.y > u.y0 && G.pos.y < u.y1 + 6) return u;
    }
    return null;
  }

  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _p = new THREE.Vector3();
  function segDist(p, a, b) {
    _b.subVectors(b, a); const l2 = _b.lengthSq();
    const t = l2 ? clamp(_p.subVectors(p, a).dot(_b) / l2, 0, 1) : 0;
    return _a.copy(a).addScaledVector(_b, t).distanceTo(p);
  }
  function collide() {
    const p = G.pos, R = 0.65;
    for (const ch of city.chunks) {
      if (!ch || ch.s1 < G.s - 12 || ch.s0 > G.s + 12) continue;
      for (const b of ch.boxes) {
        const cx = clamp(p.x, b[0], b[1]), cy = clamp(p.y, 0, b[2]), cz = clamp(p.z, b[3], b[4]);
        const d = Math.hypot(p.x - cx, p.y - cy, p.z - cz);
        if (d < R) { hit('roof', b); return }
        if (d < 3.2 && !G.near.has(b)) { G.near.add(b); nearMiss() }
      }
      for (const hz of ch.hazards) {
        if (hz.type === 'wire') {
          let md = 1e9;
          for (let i = 1; i < hz.pts.length; i++) md = Math.min(md, segDist(p, hz.pts[i - 1], hz.pts[i]));
          if (md < 0.9) { hit('lights'); return }
          if (md < 3.5 && !G.near.has(hz)) { G.near.add(hz); nearMiss() }
        } else if (hz.type === 'ball') {
          const d = hz.c.distanceTo(p) - hz.r;
          if (d < 0.5) { hit('balloon'); return }
          if (d < 3.5 && !G.near.has(hz)) { G.near.add(hz); nearMiss() }
        } else if (hz.type === 'kite') {
          const k = hz.kite;
          const dk = k.pos.distanceTo(p);
          // the string: sample along the droop
          let ds = 1e9, prev = k.pos;
          for (let i = 1; i <= 3; i++) { const u = i / 3; const q = new THREE.Vector3().lerpVectors(k.pos, k.anchor, u); q.y -= 12 * u * (1 - u); ds = Math.min(ds, segDist(p, prev, q)); prev = q }
          if (dk < 2.1) { hit('kite'); return }
          if (ds < 0.55) { hit('manja'); return }
          if (Math.min(dk, ds) < 3.5 && !G.near.has(hz)) { G.near.add(hz); nearMiss() }
        }
      }
      for (const ln of ch.lanterns) if (!ln.taken && ln.pos.distanceTo(p) < 2.9) {
        ln.taken = true; G.lan++; G.combo++; G.comboT = 3.2; G.maxCombo = Math.max(G.maxCombo, G.combo);
        const mult = 1 + Math.floor(G.combo / 5);
        G.pts += 25 * mult; G.wet = Math.max(0, G.wet - 0.005);
        audio.chime(G.combo);
        $('combo').textContent = mult > 1 ? `×${mult}  ${G.combo} in a row` : `${G.combo} in a row`;
        $('combo').classList.toggle('on', G.combo >= 3);
        if (G.combo % 10 === 0) toast(`${G.combo} lanterns in a row!`);
      }
      for (const pg of ch.pages) if (!pg.taken && pg.pos.distanceTo(p) < 2.9) {
        pg.taken = true; G.pages++; audio.page();
        if (G.folds < 3) { G.folds++; drawFolds(); toast('Fresh paper: a crease mended ✦') } else { G.pts += 250; toast('Golden page +250') }
      }
    }
  }
  function nearMiss() {
    if (G.inv > 0) return;
    G.pts += 40; G.nearN++; audio.swish();
    if (Math.random() < 0.6) toast(['Close shave!', 'Whoosh!', 'Threaded it!', 'Just missed!'][Math.floor(Math.random() * 4)], 0.9);
  }
  const HITS = { roof: ['Bonk! Roof edge', 'You clipped a rooftop.'], lights: ['Tangled in the lights', 'Wedding lights caught your wing.'], kite: ['Kite collision', 'A kite folded you in half.'], manja: ['Caught a kite string', 'Sharp manja cut through the paper.'], balloon: ['Bounced off a balloon', 'A hot-air balloon swallowed your glider.'] };
  function hit(kind, box) {
    if (G.inv > 0) {
      // still push out of buildings while invulnerable
      if (box) pushOut(box);
      return;
    }
    G.folds--; drawFolds(); G.cleanT = 0;
    G.inv = 1.8; G.hitT = 1; G.shake = 1; G.combo = 0; $('combo').classList.remove('on');
    G.v *= 0.75;
    audio.crumple();
    if (room) room.emit('buzz', {});
    if (navigator.vibrate && src !== 'remote') try { navigator.vibrate([60, 40, 90]) } catch (e) {}
    if (box) pushOut(box);
    if (G.folds <= 0) { crash(HITS[kind][1]); return }
    toast(`${HITS[kind][0]} · ${G.folds} ${G.folds === 1 ? 'crease' : 'creases'} left`, 2);
  }
  function pushOut(b) {
    const p = G.pos;
    const opts = [[p.y - b[2], 0, 1, 0], [p.x - b[0], -1, 0, 0], [b[1] - p.x, 1, 0, 0], [p.z - b[3], 0, 0, -1], [b[4] - p.z, 0, 0, 1]];
    // nearest face: top is distance from top, sides use how deep we are
    let bestF = null, bd = 1e9;
    for (const [d, nx, ny, nz] of opts) {
      const depth = ny ? b[2] - p.y : nx < 0 ? p.x - b[0] : nx > 0 ? b[1] - p.x : nz < 0 ? p.z - b[3] : b[4] - p.z;
      if (depth < bd) { bd = depth; bestF = [nx, ny, nz] }
    }
    p.x += bestF[0] * (bd + 0.9); p.y += bestF[1] * (bd + 0.9); p.z += bestF[2] * (bd + 0.9);
    if (bestF[1]) G.th = Math.max(G.th, 0.15);
    if (bestF[0]) G.yaw = -G.yaw * 0.5 + bestF[0] * 0.3;
  }
  function crash(why) {
    if (G.phase !== 'play') return;
    G.phase = 'dying'; G.dead = 0; G.why = why;
    audio.crumple();
    if (navigator.vibrate && src !== 'remote') try { navigator.vibrate(200) } catch (e) {}
    if (room) room.emit('buzz', { big: 1 });
  }
  function runStats() { return { dist: Math.floor(G.s), lan: G.lan, combo: G.maxCombo, steam: G.steams } }
  function gameOver() {
    G.phase = 'over';
    for (const t of skies.check(runStats())) G.opened.push(t);
    skies.addTotal(G.lan);
    for (const pl of PLANES) if (pl.unlock && !G.planeSeen.has(pl.id) && skies.total >= pl.unlock) { G.planeSeen.add(pl.id); G.opened.push({ name: pl.name + ' (plane)' }) }
    for (const m of missions.update(G)) { G.pts += REWARD; skies.addTotal(TOWARD) }
    const nDone = missions.list.filter(m => m.ok).length;
    $('overM').innerHTML = misList(`Missions ${nDone}/3`);
    drawPlanes();
    let skyMsg = '';
    if (G.opened.length) skyMsg = `<b>Unlocked: ${G.opened.map(t => t.name).join(', ')}!</b> Pick it from the menu.`;
    else { const nx = THEMES.find(t => !skies.isOpen(t.id)); if (nx) skyMsg = `Next sky, <b>${nx.name}</b>: ${nx.goal.text.toLowerCase()} (best ${skies.best(nx.goal.stat).toLocaleString()} / ${nx.goal.n.toLocaleString()}).`;
      else { const np = PLANES.find(p => p.unlock && skies.total < p.unlock); if (np) skyMsg = `Next plane, <b>${np.name}</b>: ${(np.unlock - skies.total).toLocaleString()} more lanterns.` } }
    $('overSky').innerHTML = skyMsg;
    drawSkies();
    const dist = Math.floor(G.s), score = G.pts + dist;
    const nb = score > best();
    if (nb) { localStorage.setItem('mg-best', score); }
    if (dist > bestDist()) localStorage.setItem('mg-bestd', dist);
    showBest();
    $('overT').textContent = G.wet >= 1 && /puddle|water|ground/.test(G.why) ? 'Soaked through' : /puddle|water/.test(G.why) ? 'Splashdown' : 'Crumpled';
    $('overWhy').textContent = G.why + (nb ? ' But that is your best flight yet!' : '');
    $('oDist').textContent = `${dist.toLocaleString()} m`; $('oLan').textContent = G.lan; $('oPts').textContent = score.toLocaleString();
    $('stScore').classList.toggle('new', nb);
    $('over').classList.remove('hide'); $('hud').classList.add('hide');
    if (window.gtag) gtag('event', 'mg_over', { dist, score });
  }

  // ---------- camera
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), _o = new THREE.Vector3();
  function placeCamera(snap, dt = 0.016) {
    const back = 4.6 + (G.v - 20) * 0.035, up = 1.35;
    _o.set(-Math.sin(G.yaw) * back, up - Math.sin(G.th) * back * 0.5, Math.cos(G.yaw) * back);
    const target = _o.add(G.pos);
    if (snap) camPos.copy(target); else camPos.lerp(target, 1 - Math.exp(-dt * 6));
    camera.position.copy(camPos);
    if (G.shake > 0) camera.position.add(_a.set((Math.random() - 0.5), (Math.random() - 0.5), 0).multiplyScalar(G.shake * 0.5));
    camLook.copy(G.pos).addScaledVector(fwd.set(Math.sin(G.yaw), Math.sin(G.th) * 0.6, -Math.cos(G.yaw)), 12); camLook.y += 0.8;
    camera.lookAt(camLook);
    camera.rotateZ(-G.bank * 0.22);
    camera.fov = 64 + clamp((G.v - 20) * 0.55, -4, 16) + (camera.aspect < 1 ? 20 : 0);
    camera.updateProjectionMatrix();
  }
  function placeGlider(dt) {
    const g = glider.root;
    g.position.copy(G.pos);
    G.roll += (-G.bank * 0.95 - G.roll) * (1 - Math.exp(-dt * 6));
    const wob = Math.sin(G.t * 9) * 0.015 + (G.upd ? Math.sin(G.t * 23) * 0.04 * G.upd : 0);
    g.rotation.set(0, 0, 0); g.rotation.order = 'YXZ';
    g.rotation.y = -G.yaw; g.rotation.x = G.th; g.rotation.z = G.roll + wob;
    if (G.phase === 'dying') { g.rotation.x = G.th - G.dead * 3; g.rotation.z += G.dead * 7 }
    glider.mesh.visible = !(G.inv > 0 && Math.floor(G.t * 14) % 2 === 0 && G.phase === 'play');
    glider.setWet(G.wet);
  }

  // ---------- lightning
  let nextBolt = 5, flash = 0, flashSeq = [];
  function lightning() {
    const ahead = 550 + Math.random() * 400, side = (Math.random() - 0.5) * 900;
    const from = new THREE.Vector3(G.pos.x + side, 320, G.pos.z - ahead);
    bolt.strike(from, camera.position);
    sky.uni.uFlashDir.value.copy(from).sub(camera.position).normalize();
    flashSeq = [[0, 1], [0.08, 0.2], [0.14, 0.85], [0.3, 0.1]];
    audio.thunder(1 + Math.hypot(ahead, side) / 600);
  }

  // ---------- HUD
  let hudT = 0;
  function hud(dt) {
    hudT -= dt; if (hudT > 0) return; hudT = 0.1;
    $('hDist').innerHTML = `${Math.floor(G.s).toLocaleString()}<small>m</small>`;
    $('hPts').textContent = (G.pts + Math.floor(G.s)).toLocaleString();
    $('hLan').textContent = G.lan;
    $('wetBar').style.width = `${Math.round((1 - G.wet) * 100)}%`;
    $('wetM').classList.toggle('bad', G.wet > 0.7);
    $('wetTxt').textContent = G.wet < 0.25 ? 'dry' : G.wet < 0.55 ? 'damp' : G.wet < 0.85 ? 'wet' : 'soaked';
    if (room && G.phase === 'play') room.emit('st', { d: Math.floor(G.s), f: G.folds, w: G.wet });
  }

  // ---------- main loop
  let last = performance.now(), frames = 0, ftAcc = 0, adaptT = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (G.phase === 'paused') { return }
    G.t += dt; time.value = G.t;

    if (G.phase === 'play') fly(dt);
    else if (G.phase === 'dying') {
      G.dead += dt;
      G.pos.addScaledVector(fwd.set(Math.sin(G.yaw), -0.6, -Math.cos(G.yaw)), G.v * dt * 0.6);
      G.pos.y = Math.max(0.5, G.pos.y - dt * 10);
      if (G.dead > 1.6) gameOver();
    } else if (G.phase === 'menu' || G.phase === 'ready' || G.phase === 'over' || G.phase === 'lobby') {
      // attract mode: the glider follows the line on its own
      const s = G.s + dt * 20, ax = pathX(s + 30), ay = pathY(s + 30) - 2;
      G.s = s; G.pos.set(G.pos.x + (pathX(s) - G.pos.x) * dt, G.pos.y + (ay - G.pos.y) * dt * 0.5, -s);
      G.bank = clamp((ax - G.pos.x) * 0.06, -0.6, 0.6);
      G.yaw += ((ax - G.pos.x) / 30 * 0.6 - G.yaw) * dt; G.th = 0.0; G.v = 20;
    }

    city.update(G.s, G.t, dt, camera.position);
    if (TH.biome) terrain.follow(camera.position);
    placeGlider(dt);
    placeCamera(false, dt);
    glider.updateTrails(clamp((G.v - 18) / 20, 0.15, 0.9) * (G.phase === 'play' ? 1 : 0.6));

    // weather
    const rl = rainLevel();
    rain.uni.uCam.value.copy(camera.position); rain.uni.uTime.value = G.t; rain.uni.uVel.value.copy(vel.lengthSq() ? vel : fwd.set(0, 0, -20));
    rain.uni.uAmt.value = (0.45 + 0.55 * rl) * TH.rain;
    if (G.phase !== 'play') vel.set(Math.sin(G.yaw) * 20, 0, -Math.cos(G.yaw) * 20);
    nextBolt -= dt; if (nextBolt <= 0) { nextBolt = (7 + Math.random() * 12 * (1.4 - rl)) / Math.max(0.2, TH.lightning); if (TH.lightning) lightning() }
    fireworks.update(dt, camera.position, d => audio.firework(1 + d / 300));
    flash = Math.max(0, flash - dt * 4);
    flashSeq = flashSeq.filter(([t0, v]) => { if (t0 <= 0) { flash = Math.max(flash, v); return false } return true }).map(([t0, v]) => [t0 - dt, v]);
    const fl = flash;
    SKYU.uFlash.value = fl; skyline.uni.uFlash.value = fl; rain.uni.uFlash.value = fl;
    sky.uni.uTime.value = G.t; skyline.uni.uTime.value = G.t; sky.uni.uDrift.value = G.s * 0.1;
    hemi.intensity = TH.hemi + fl * 3.5;
    bolt.update(dt);
    sky.mesh.position.copy(camera.position); skyline.mesh.position.set(camera.position.x, -40, camera.position.z);
    dusk.position.copy(G.pos).add(_b.set(60, 50, -200)); dusk.target.position.copy(G.pos);

    // lens
    G.hitT = Math.max(0, G.hitT - dt * 1.8); G.shake = Math.max(0, G.shake - dt * 2.5);
    lens.uniforms.uTime.value = G.t; lens.uniforms.uWet.value = (0.4 + 0.6 * rl) * Math.min(1, TH.rain * 1.5); lens.uniforms.uHit.value = G.hitT; lens.uniforms.uDry.value = G.phase === 'play' ? Math.max(0, G.wet - 0.6) / 0.4 : 0;

    audio.mix({ speed: G.v, rain: (0.45 + 0.55 * rl) * TH.rain, updraft: G.upd, playing: G.phase === 'play' });
    if (G.phase === 'play') hud(dt);
    if (G.phase === 'ready' && src === 'tilt') readyTilt();
    if (G.phase === 'ready' && src === 'cam') readyCam();
    if (G.phase === 'play' && src === 'cam' && cam.st.on && !cam.live()) warn('Can\u2019t see your palm: hold your hand up in front of the camera');
    if (G.phase === 'play' && (src === 'tilt' || src === 'thumb' || src === 'cam')) { const i = readInput(0); $('steer').style.transform = `translate(-50%,${-i.pitch * 14}px) rotate(${i.bank * 35}deg)` }
    toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on');
    if (banT > 0) { banT -= dt; if (banT <= 0) nextBanner() }
    warnT -= dt; if (warnT <= 0) $('warn').classList.remove('on');

    // while hand tracking starts up, the 3D city stays frozen behind the launch card so the tracker gets the graphics card to itself
    const camBusy = G.phase === 'ready' && src === 'cam' && !cam.st.on;
    if (!camBusy) composer.render();

    // adaptive resolution keeps phones smooth
    frames++; ftAcc += dt; adaptT += dt;
    if (adaptT > 2.5) {
      const avg = ftAcc / frames;
      let npr = pr;
      if (avg > 1 / 45 && pr > 0.6) npr = Math.max(0.6, pr - 0.15);
      else if (avg < 1 / 58 && pr < Math.min(devicePixelRatio, maxPR)) npr = Math.min(Math.min(devicePixelRatio, maxPR), pr + 0.1);
      if (npr !== pr) { pr = npr; renderer.setPixelRatio(pr); composer.setPixelRatio(pr); resize() }
      frames = 0; ftAcc = 0; adaptT = 0;
    }
  }

  // ---------- flow
  const show = (id, on) => $(id).classList.toggle('hide', !on);
  function toMenu() {
    if (G.phase === 'paused') audio.pause(false);
    G.phase = 'menu'; ['hud', 'over', 'ready', 'paused', 'lobby'].forEach(i => show(i, false)); show('menu', true);
    cam.stop(); camView('off');
    if (room) { room.leave(); room = null }
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  }
  function toReady() {
    show('menu', false); show('over', false);
    if (src === 'keys' || src === 'remote') { launch(); return }
    G.phase = 'ready'; show('ready', true); readyT0 = performance.now();
    missions.pick(); misFresh = true; $('readyM').innerHTML = misList('Missions this flight');
    $('readyAlt').classList.toggle('hide', src !== 'tilt');
    $('readyPhone').classList.toggle('hide', src !== 'tilt');
    $('tiltStat').classList.toggle('hide', src !== 'tilt' && src !== 'cam');
    $('readyCam').classList.toggle('hide', src !== 'cam');
    $('readyTap').textContent = src === 'cam' && !isTouch ? 'Click or press Space to launch' : 'Tap to launch';
    camView(src === 'cam' ? 'ready' : 'off');
    if (src === 'cam') {
      $('readyT').textContent = 'Fly with your wrist';
      $('readyP').innerHTML = isTouch
        ? 'Stand the phone up so the front camera sees one hand. Your knuckles are the wings: <b>roll your wrist</b> to turn, <b>tip your fingers up or down</b> to climb or dive.'
        : 'Hold one hand up like a little plane. Your knuckles are its wings:<br><b>roll your wrist right or left</b> to turn, <b>tip your fingers up</b> to climb, <b>tip them down</b> to dive. Moving or lifting your arm doesn\'t steer.';
    }
    else if (src === 'thumb') { $('readyT').textContent = 'Steer with your thumb'; $('readyP').textContent = 'Put a thumb anywhere and slide it: sideways to bank, up to climb, down to dive.' }
    else { $('readyT').textContent = 'Hold your phone sideways'; $('readyP').textContent = 'Turn it like a steering wheel to bank. Tip the top away from you to dive and gain speed, pull it back toward you to climb.' }
  }
  function launch() {
    audio.init();
    newRun();
    if (src === 'tilt') {
      tilt.recenter();
      // full screen and hold the current orientation so tilting the phone can't spin the screen (Android)
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen({ navigationUI: 'hide' }).then(() => {
        if (screen.orientation && screen.orientation.lock) screen.orientation.lock(screen.orientation.type).catch(() => {});
      }).catch(() => {});
    }
    if (src === 'cam') { cam.st.invert = tilt.st.invert; cam.recenter(); camView('play') }
    $('steer').classList.toggle('hide', !(src === 'tilt' || src === 'thumb' || src === 'cam'));
    tiltUI();
    G.phase = 'play';
    ['menu', 'over', 'ready', 'lobby', 'paused'].forEach(i => show(i, false)); show('hud', true);
    toast(src === 'keys' ? '← → to steer · ↑ climb · ↓ dive' : src === 'remote' ? 'Tilt your phone to steer' : src === 'cam' ? 'Tilt your knuckles like wings to turn · fingers up to climb · down to dive' : 'Follow the lanterns', 2.6);
    setTimeout(() => { if (G.phase === 'play' && G.runT < 9) toast('Fly through the glowing warm air to dry your wings', 3) }, 6000);
    if (window.gtag) gtag('event', 'mg_start', { src });
  }
  function pause(p) {
    if (p && G.phase === 'play') { G.phase = 'paused'; $('pauseM').innerHTML = misList('Missions'); show('paused', true); $('banner').classList.remove('on'); banQ.length = 0; banT = 0; audio.pause(true) }
    else if (!p && G.phase === 'paused') { G.phase = 'play'; show('paused', false); audio.pause(false); last = performance.now(); if (src === 'tilt') tilt.recenter(); if (src === 'cam') cam.recenter() }
  }

  // tilt on/off during play (phone alone): off means steer with a thumb
  const tiltUI = () => { const ph = src === 'tilt' || src === 'thumb'; $('tiltB').classList.toggle('hide', !ph); $('tiltB').classList.toggle('off', src !== 'tilt') };
  $('tiltB').addEventListener('pointerdown', e => e.stopPropagation());
  $('tiltB').onclick = async () => {
    if (src === 'tilt') { src = 'thumb'; localStorage.setItem('mg-tilt', '0'); toast('Tilt off: slide a thumb to steer', 1.8) }
    else if (src === 'thumb') {
      const ok = await tilt.start();
      if (ok) { src = 'tilt'; tilt.recenter(); localStorage.setItem('mg-tilt', '1'); toast('Tilt on: hold the phone how you like it, then tilt', 2) }
      else toast('This phone did not allow motion. Keep steering with a thumb.', 2.4);
    }
    tiltUI();
  };
  $('pickSolo').onclick = () => { src = 'keys'; audio.init(); toReady() };
  // ---------- camera steering (computers and phones, front camera)
  // where the camera picture sits: big on the launch screen, small in a corner while flying
  function camView(where) {
    const c = cam.preview;
    if (where === 'ready') { $('readyCam').prepend(c); c.classList.add('show') }
    else { document.body.appendChild(c); c.classList.toggle('show', where === 'play') }
  }
  if (isTouch) $('pickCam').classList.remove('primary'); // on a phone, tilting stays the main way to fly
  $('pickCam').onclick = async () => {
    src = 'cam'; audio.init(); toReady();
    const st = $('tiltStat');
    try { await cam.start(m => { st.textContent = m; st.className = '' }) }
    catch (e) {
      console.warn(e); cam.stop();
      if (G.phase !== 'ready') return; // left the launch screen while it loaded
      src = isTouch ? 'thumb' : 'keys'; camView('off');
      $('readyT').textContent = e && e.name === 'Timeout' ? 'Hand tracking did not load' : 'The camera is not available';
      $('readyP').textContent = (e && e.name === 'Timeout' ? 'Hand tracking took too long to load on this connection. Try again in a moment.' : e && e.name === 'NotAllowedError' ? 'Camera access was blocked. Allow it from the camera icon in the address bar (on a phone: the site settings), then pick camera again.' : 'No camera was found, or another app is using it.') + (isTouch ? ' You can steer with your thumb instead.' : ' You can fly with the arrow keys or the mouse instead.');
      $('readyTap').textContent = isTouch ? 'Tap to fly with your thumb' : 'Click to fly with keys'; show('readyCam', false); $('tiltStat').classList.add('hide');
    }
  };
  let camOkT = 0;
  function readyCam() {
    const st = $('tiltStat');
    if (!cam.st.on) return;
    if (cam.live()) {
      if (!camOkT) camOkT = performance.now();
      const i = cam.read();
      // the practice glider flies around its little sky as your hands move
      const box = $('camPlay'), w = box.clientWidth, h = box.clientHeight;
      $('readyGlider').style.transform = `translate(${i.bank * w * 0.36}px,${-i.pitch * h * 0.34}px) rotate(${i.bank * 40}deg) scale(${1 + i.pitch * 0.12})`;
      st.textContent = 'I can see your hand ✓ Turn your wrist and watch the glider.';
      st.className = 'ok';
    } else { camOkT = 0; $('readyGlider').style.transform = ''; st.textContent = 'Looking for your palm… hold one hand up in front of the camera.'; st.className = 'bad' }
    $('camPlay').classList.toggle('live', cam.live());
  }
  const readyGo = () => {
    if (src !== 'cam') { launch(); return }
    if (!cam.live()) { const st = $('tiltStat'); st.classList.remove('shake'); void st.offsetWidth; st.classList.add('shake'); return }
    launch();
  };
  $('pickPhone').onclick = async () => {
    audio.init();
    if (localStorage.getItem('mg-tilt') === '0') { src = 'thumb'; toReady(); return }
    const ok = await tilt.start();
    src = ok ? 'tilt' : 'thumb';
    toReady();
    if (!ok) $('readyP').textContent = 'Motion access was not allowed, so steer with your thumb: slide it sideways to bank, up to climb, down to dive. (On iPhone, close and reopen Safari to be asked again.)';
  };
  $('pickJoin').onclick = e => { if (e.target.closest('#joinRow')) return; $('joinRow').classList.remove('hide'); $('joinCode').focus() };
  const goJoin = () => { const c = $('joinCode').value.trim().toUpperCase(); if (c.length === 4) { location.hash = 'join-' + c; location.reload() } };
  $('joinGo').onclick = e => { e.stopPropagation(); goJoin() };
  $('joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') goJoin() });
  $('pickScreen').onclick = () => hostRoom();
  $('ready').addEventListener('pointerup', e => {
    if (e.target.id === 'useThumb') { src = 'thumb'; toReady(); return }
    if (G.phase === 'ready') readyGo();
  });
  $('againB').onclick = () => { if (src === 'keys' || src === 'remote') launch(); else toReady() };
  $('menuB').onclick = toMenu; $('pMenuB').onclick = toMenu;
  $('pauseB').onclick = () => pause(true); $('resumeB').onclick = () => pause(false);
  const musicUI = () => { $('muteB').style.opacity = audio.isMusic() ? 1 : 0.4; $('musChk').checked = audio.isMusic() };
  $('muteB').onclick = () => { audio.setMusic(!audio.isMusic()); musicUI(); toast(audio.isMusic() ? 'Music on' : 'Music off', 1) };
  $('musChk').onchange = e => { audio.setMusic(e.target.checked); musicUI() };
  musicUI();
  // sky picker
  function drawSkies() {
    $('skies').innerHTML = THEMES.map(t => {
      const open = skies.isOpen(t.id), p = skies.progress(t);
      const sw = `background:linear-gradient(180deg,${t.swatch[0]},${t.swatch[1]} 55%,${t.swatch[2]})`;
      return `<button class="sky${open ? '' : ' locked'}${t.id === TH.id ? ' sel' : ''}" data-id="${t.id}"><i style="${sw}">${open ? '' : '🔒'}</i><b>${t.name}</b>`
        + (open ? `<span>${t.blurb}</span>` : `<span>${t.goal.text}</span><em><u style="width:${Math.round(p * 100)}%"></u></em><small>${skies.best(t.goal.stat).toLocaleString()} / ${t.goal.n.toLocaleString()}</small>`) + '</button>';
    }).join('');
    $('skyIco').style.background = `linear-gradient(180deg,${TH.swatch[0]},${TH.swatch[1]} 55%,${TH.swatch[2]})`;
    $('skyName').textContent = TH.name;
  }
  // the sky and plane cards live in a sheet so the menu stays clean
  function openSheet(kind) {
    const sky = kind === 'sky';
    $('skies').classList.toggle('hide', !sky); $('planes').classList.toggle('hide', sky);
    $('sheetT').textContent = sky ? 'Choose your sky' : 'Choose your plane';
    $('sheetS').textContent = sky ? 'Each sky is a new place. Unlock them with challenges.' : 'Each plane flies differently. Unlock more with lanterns.';
    $('sheet').classList.remove('hide'); $('sheet').querySelector('.panel').scrollTop = 0;
  }
  const closeSheet = () => $('sheet').classList.add('hide');
  $('skyBtn').onclick = () => openSheet('sky');
  $('planeBtn').onclick = () => openSheet('plane');
  $('sheetX').onclick = closeSheet;
  $('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet() });
  const planeSvg = id => {
    const t = MODELS[id].tris; let ps = '';
    for (let i = 0; i < t.length; i += 3) ps += `<polygon points="${[t[i], t[i + 1], t[i + 2]].map(p => `${(p[0] * 30).toFixed(1)},${(p[2] * 30).toFixed(1)}`).join(' ')}"/>`;
    return `<svg viewBox="-60 -55 120 110">${ps}</svg>`;
  };
  function drawPlanes() {
    $('planes').innerHTML = PLANES.map(p => {
      const open = !p.unlock || skies.total >= p.unlock;
      return `<button class="sky plane${open ? '' : ' locked'}${p.id === PL.id ? ' sel' : ''}" data-id="${p.id}"><i class="pl-${p.id}">${planeSvg(p.id)}${open ? '' : '<s>🔒</s>'}</i><b>${p.name}</b>`
        + (open ? `<span>${p.blurb}</span>` : `<span>Collect ${p.unlock} lanterns in total</span><em><u style="width:${Math.min(100, Math.round(skies.total / p.unlock * 100))}%"></u></em><small>${Math.min(skies.total, p.unlock)} / ${p.unlock}</small>`) + '</button>';
    }).join('');
    $('planeIco').className = 'plane pl-' + PL.id; $('planeIco').innerHTML = planeSvg(PL.id);
    $('planeName').textContent = PL.name;
  }
  $('planes').addEventListener('click', e => {
    const b = e.target.closest('.plane'); if (!b) return;
    const p = PLANES.find(x => x.id === b.dataset.id);
    if (p.unlock && skies.total < p.unlock) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return }
    PL = p; skies.plane = p.id; glider.setModel(p.id); drawPlanes();
  });
  $('skies').addEventListener('click', e => {
    const b = e.target.closest('.sky'); if (!b) return;
    const t = THEMES.find(x => x.id === b.dataset.id);
    if (!skies.isOpen(t.id)) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return }
    skies.sel = t.id; applyTheme(t); drawSkies(); audio.init(); audio.music(t.music);
  });
  $('invChk').checked = tilt.st.invert; $('invChk').onchange = e => tilt.setInvert(e.target.checked);
  addEventListener('keydown', e => {
    if (e.code === 'Escape' && !$('sheet').classList.contains('hide')) { closeSheet(); return }
    if (e.code === 'Escape' || e.code === 'KeyP') { if (G.phase === 'play') pause(true); else if (G.phase === 'paused') pause(false) }
    if ((e.code === 'Space' || e.code === 'Enter') && G.phase === 'over') { $('againB').click() }
    if (e.code === 'KeyK' && G.phase === 'lobby') { src = 'keys'; launch() }
    if ((e.code === 'Space' || e.code === 'Enter') && G.phase === 'ready' && src === 'cam') { e.preventDefault(); readyGo() }
    if (e.code === 'KeyC' && G.phase === 'play' && src === 'cam') { cam.recenter(); toast('Level flight set to how your palm is now', 1.6) }
    if (e.code === 'KeyM') $('muteB').click();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true) });

  // live tilt check on the launch screen, so you can see the sensors are working before you fly
  let readyT0 = 0;
  function readyTilt() {
    const ph = $('readyPhone'), st = $('tiltStat');
    if (tilt.live()) {
      ph.style.animation = 'none';
      ph.style.transform = `rotate(${clamp(tilt.st.roll, -45, 45)}deg)`;
      st.textContent = `Tilt is working ✓ (${tilt.st.src === 'gyro' ? 'gyro' : 'accelerometer'}). Turn the phone and watch it move.`;
      st.className = 'ok';
    } else if (performance.now() - readyT0 > 1500) {
      ph.style.animation = ''; ph.style.transform = '';
      st.textContent = tilt.st.perm === 'denied' ? 'Motion access was not allowed. On iPhone, close Safari fully and open the game again to be asked, or steer with your thumb.' : 'No motion data from this browser. Apps like WhatsApp and Instagram block it: open the link in Chrome or Safari, or steer with your thumb.';
      st.className = 'bad';
    } else { st.textContent = 'Checking motion sensors…'; st.className = '' }
  }

  // ---------- big screen room
  async function hostRoom() {
    audio.init();
    show('menu', false); show('lobby', true); G.phase = 'lobby';
    const code = net.newCode();
    $('codeOut').textContent = code;
    $('joinUrl').textContent = location.host + location.pathname.replace(/index\.html$/, '') + '#join-' + code;
    $('lobbyStatus').textContent = 'Opening the room…';
    try { room = await net.host(code) } catch (e) { $('lobbyStatus').textContent = 'Could not open a room (' + (e.code || 'error') + '). Press K to fly with the keyboard.'; return }
    $('lobbyStatus').textContent = 'Waiting for a phone…';
    room.on('in', d => { remote.bank = clamp(+d.b || 0, -1, 1); remote.pitch = clamp(+d.p || 0, -1, 1); remote.t = performance.now() });
    room.on('go', () => {
      if (G.phase === 'lobby' || G.phase === 'over') { src = 'remote'; launch() }
      else if (G.phase === 'paused') pause(false);
    });
    room.on('pause', () => pause(G.phase === 'play'));
    room.onPeers(peers => {
      const n = peers.length;
      $('lobbyStatus').textContent = n ? 'Phone connected ✓ Tap Launch on the phone' : 'Waiting for a phone…';
      $('lobbyStatus').classList.toggle('ok', !!n);
      $('lobbyStart').disabled = !n;
    });
    $('lobbyStart').onclick = () => { src = 'remote'; launch() };
    setInterval(() => { if (room) room.emit('ph', { p: G.phase }) }, 1000);
  }

  // ---------- start
  setPathSeed(7); terrain.syncPath(); applyTheme(skies.theme(), false); city.reset(7); drawSkies(); drawPlanes();
  G.pos.set(pathX(0), pathY(0), 0); placeCamera(true);
  requestAnimationFrame(t => { last = t; loop(t) });
  setTimeout(() => { $('loading').classList.add('done'); show('menu', true) }, 150);
  if (!isTouch) setTimeout(preloadTracker, 800);
  if (hash === 'screen') hostRoom();
  window.__mg = { terrainH, G, city, renderer, launch, remote, pathX, pathY, setSrc: s => src = s, applyTheme, THEMES, skies, tilt, cam };
}

// ---------- phone as controller ----------
async function runController(code) {
  document.getElementById('loading').classList.add('done');
  const pad = $('pad'); pad.classList.remove('hide');
  const tilt = makeTilt(), touch = makeTouch($('wheel'));
  let room = null, tiltOk = false, phase = 'lobby';
  const status = (t, ok) => { $('padStatus').textContent = t; $('padStatus').classList.toggle('ok', !!ok) };
  status(`Joining room ${code}…`);
  try { room = await net.join(code) } catch (e) { status(`Could not join ${code}: ${e.code || 'error'}`); $('padGo').textContent = 'Try again'; $('padGo').onclick = () => location.reload(); return }
  status(`Connected to ${code} ✓`, true);
  room.presence({ name: 'phone' });
  room.on('buzz', d => { if (navigator.vibrate) try { navigator.vibrate(d.big ? 220 : [50, 30, 80]) } catch (e) {} });
  room.on('ph', d => {
    phase = d.p;
    $('padGo').textContent = phase === 'play' ? 'Pause' : phase === 'paused' ? 'Resume' : phase === 'over' ? 'Fly again' : 'Launch';
  });
  room.on('st', d => { $('padInfo').textContent = `${d.d.toLocaleString()} m · ${d.f} creases · paper ${d.w < 0.5 ? 'dry' : d.w < 0.85 ? 'wet' : 'soaked'}` });
  $('padGo').onclick = async () => {
    if (!tiltOk) { tiltOk = await tilt.start(); if (!tiltOk) status('No tilt access: drag on the circle to steer', true) }
    if (phase === 'play') room.emit('pause', {}); else { tilt.recenter(); room.emit('go', {}) }
  };
  $('padCal').onclick = async () => { if (!tiltOk) tiltOk = await tilt.start(); tilt.recenter() };
  const plane = $('wheelPlane');
  setInterval(() => {
    const t = touch.active() || !tilt.live() ? touch.read() : tilt.read();
    room.emit('in', { b: +t.bank.toFixed(3), p: +t.pitch.toFixed(3) });
    plane.style.transform = `translate(-50%,${-50 - t.pitch * 30}%) rotate(${t.bank * 40}deg)`;
  }, 33);
}
