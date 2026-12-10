import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { LEVELS } from './levels.js';
import { buildCave } from './world.js';
import { rockTextures } from './textures.js';
import { makeFlame, tickFlames, pruneFlames, Dust, makeMoth, flap, makeDrop, FinalShader } from './fx.js';
import { initAudio, setMix, crackle, drip, sfx } from './audio.js';
import { host, newCode } from './net.js';
import { makeNoise3 } from './noise.js';
import { makeExtras } from './extras.js';
import { makeCritters } from './critters.js';
import { STORY, EPILOGUE, EPILOGUE_POSE, PICS } from './story.js';
import { makeMobileInput } from './mobile.js';
import { kabirFace, preloadKabir } from './kabir.js';
import { makeKabir } from './kabir3d.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const now = () => performance.now();
const gtag = (...a) => { try { window.gtag && window.gtag(...a) } catch (e) {} };

const EYE = 1.55, WALK = 1.65, BACK = 0.7, SIDE = 1.3;

export async function runScreen({ solo = false, tv = false, mobile = false } = {}) {
  const mob = mobile ? makeMobileInput() : null; preloadKabir();
  if (mobile) document.body.classList.add('mobile');
  const view = $('view');
  let quality = +(localStorage.getItem('lr_q') ?? (matchMedia('(pointer:coarse)').matches ? 0 : 1));
  const params = new URLSearchParams(location.search); if (params.has('q')) quality = +params.get('q');

  // ---------- renderer & post
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality ? 1.5 : 1) * (quality ? 1 : 0.8));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = quality ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  view.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000); scene.fog = new THREE.FogExp2(0x050403, 0.06);
  const camera = new THREE.PerspectiveCamera(64, 1, 0.02, 80); scene.add(camera);
  scene.add(new THREE.HemisphereLight(0x1a2030, 0x0a0806, 0.06));

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.45, 0.92); composer.addPass(bloom); bloom.enabled = quality > 0; // phones: no bloom pass
  composer.addPass(new OutputPass());
  const fin = new ShaderPass(FinalShader); composer.addPass(fin);

  const resize = () => {
    const w = view.clientWidth || innerWidth, h = view.clientHeight || innerHeight;
    renderer.setSize(w, h); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); fin.uniforms.uAspect.value = w / h;
    dust.mat.uniforms.uPx.value = renderer.getPixelRatio() * h / 720;
  };

  // ---------- materials
  $('loadTxt') && ($('loadTxt').textContent = 'Carving the cave…');
  await new Promise(r => setTimeout(r, 30));
  const tex = rockTextures(quality ? 1024 : 512, 7);
  const rock = new THREE.MeshStandardMaterial({ ...tex, vertexColors: true, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.6, 1.6) });
  const rockSmall = new THREE.MeshStandardMaterial({ ...tex, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.2, 1.2), color: 0xb5aa9c });
  const wax = new THREE.MeshPhysicalMaterial({ color: 0xeee2c8, roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color(0xffe6c0), emissive: 0xff7a2a, emissiveIntensity: 0.04 });
  const coal = new THREE.MeshStandardMaterial({ color: 0x1a0e08, roughness: 0.9, emissive: 0xff3a08, emissiveIntensity: 1.4 });
  const exit = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.6, 3.4), fog: false });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb58a3c, metalness: 1, roughness: 0.32 });
  const mats = { rock, rockSmall, wax, coal, exit };
  // the held candle sits centimetres from the flame: soften the light it gets so it reads like a real, exposed photo
  const near = (m, k) => { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    reflectedLight.directDiffuse *= ${k}; reflectedLight.directDiffuse /= (1.0 + reflectedLight.directDiffuse * 0.8);
    reflectedLight.directSpecular *= ${k}; reflectedLight.directSpecular /= (1.0 + reflectedLight.directSpecular * 0.5);`) }; m.customProgramCacheKey = () => 'near' + k; return m };
  const waxH = near(wax.clone(), '0.035'), brassH = near(brass.clone(), '0.05');

  // ---------- the candle you hold
  const hand = new THREE.Group(); camera.add(hand); hand.position.set(0.2, -0.33, -0.58);
  const dish = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.085, 0.012], [0.09, 0.022], [0.083, 0.02], [0.07, 0.008], [0.03, 0.01], [0.026, 0.02], [0, 0.02]].map(p => new THREE.Vector2(p[0], p[1])), 40), brassH);
  dish.castShadow = true; hand.add(dish);
  const ringH = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 10, 24), brassH); ringH.position.set(0.1, 0.012, 0); ringH.rotation.x = Math.PI / 2; hand.add(ringH);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 32, 1, true), brassH); cup.position.y = 0.032; hand.add(cup);
  const candle = new THREE.Group(); candle.position.y = 0.02; hand.add(candle);
  const waxBody = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.023, 1, 32, 1), waxH); candle.add(waxBody);
  const drips = []; for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(new THREE.CapsuleGeometry(0.0045, 0.02 + i * 0.008, 3, 8), waxH); const a = i * 1.7 + 0.4; d.position.set(Math.cos(a) * 0.022, 0, Math.sin(a) * 0.022); candle.add(d); drips.push(d) }
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.012, 6), new THREE.MeshBasicMaterial({ color: 0x1a120c })); candle.add(wick);
  const flame = makeFlame(1); candle.add(flame);
  const light = new THREE.PointLight(0xff9548, 6, 16, 1.6); candle.add(light);
  light.castShadow = true; { const ms = quality > 1 ? 1024 : quality > 0 ? 512 : 256; light.shadow.mapSize.set(ms, ms) } light.shadow.camera.near = 0.04; light.shadow.camera.far = 16; light.shadow.bias = -0.004; light.shadow.normalBias = 0.02;
  const setWax = frac => {
    const h = 0.03 + 0.12 * frac; waxBody.scale.y = h; waxBody.position.y = h / 2;
    drips.forEach((d, i) => { d.position.y = h * (0.55 - i * 0.12); d.visible = h > 0.05 });
    wick.position.y = h + 0.005; flame.position.y = h + 0.004; light.position.y = h + 0.05;
  };
  setWax(1);

  const dust = new Dust(quality ? 1600 : 600); scene.add(dust.points);

  // ---------- Kabir: always in the scene (his light must never leave it, or every material recompiles)
  const kab = makeKabir(); scene.add(kab.group);
  // a dim warm fill near the viewer for the short scenes (kept in the scene at zero the rest of the time)
  const fillL = new THREE.PointLight(0xffb070, 0, 9, 1.4); scene.add(fillL);
  const K = { s: 10, lat: 0, gone: false, sit: false, seen: false, yaw: 0 };
  const frK = {}, frC = {}, UP = new THREE.Vector3(0, 1, 0), tmpK = new THREE.Vector3();
  // the chalk arrow he leaves in the second cave
  const chalkTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.strokeStyle = x.fillStyle = 'rgba(238,232,220,.92)'; x.lineWidth = 7; x.lineCap = 'round'; x.lineJoin = 'round'; x.font = 'bold 42px "Comic Sans MS","Chalkboard SE",cursive'; x.fillText('THIS WAY', 16, 50); x.beginPath(); x.moveTo(22, 92); x.lineTo(200, 90); x.moveTo(176, 70); x.lineTo(204, 90); x.lineTo(176, 112); x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t })();
  const chalkMark = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.47), new THREE.MeshStandardMaterial({ map: chalkTex, emissiveMap: chalkTex, emissive: 0x8a7a66, emissiveIntensity: 0.35, transparent: true, opacity: 0, roughness: 1, depthWrite: false, depthTest: true, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide })); chalkMark.visible = false; scene.add(chalkMark);
  let cineMoths = [];
  const CHALK_S = 6.5;
  function placeChalk(op) {
    if (!cave) return; cave.frame(CHALK_S, frC); const wl = cave.wallAt(CHALK_S, 1);
    chalkMark.position.copy(frC.pos).addScaledVector(frC.right, wl - 0.22); chalkMark.position.y = frC.pos.y + 1.3;
    chalkMark.lookAt(tmpK.copy(chalkMark.position).sub(frC.right)); chalkMark.material.opacity = op; chalkMark.visible = op > 0;
  }
  function placeKabir(s, lat, face, dt) {
    cave.frame(s, frK); const p = kab.group.position; p.copy(frK.pos).addScaledVector(frK.right, lat); p.y = frK.pos.y + cave.floorAt(s, lat);
    const d = face ? tmpK.set(face.x - p.x, 0, face.z - p.z) : tmpK.copy(frK.tan);
    let want = Math.atan2(d.x, d.z), dy = want - K.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    K.yaw += dy * (dt > 0 ? 1 - Math.exp(-dt * 6) : 1); kab.group.rotation.set(0, K.yaw, 0);
  }
  function kabirReset() {
    if (!cave) return;
    const last = G.lv === LEVELS.length - 1; K.sit = last; K.gone = false; K.seen = last;
    if (last) { K.s = L.len - 2.2; K.lat = -cave.halfW(L.len - 2.2) * 0.42 } else { K.s = Math.min(G.s + 20, L.len + 2); K.lat = 0 }
    K.near = false;
    placeKabir(K.s, K.lat, null, 0);
  }
  // in the cave he stays far out ahead: a moving light to follow, never a close-up. He slips past sealed doors
  // (a gap only a kid fits through) instead of waiting there. In the last cave only his candle glow shows by the exit;
  // the reunion itself belongs to the ending scene.
  function kabirStep(dt) {
    if (G.phase === 'story' || !cave) return;
    let pose = 'idle', face = null;
    if (K.sit) { pose = G.phase === 'clear' || G.phase === 'win' ? 'cheer' : 'sit'; face = camera.position }
    else if (!K.gone) {
      const gap = K.s - G.s;
      let v = G.phase === 'clear' ? 3.6 : gap < 15 ? 3.6 : gap < 23 ? 1.6 : 0; if (G.phase === 'lobby') v = 0;
      K.s += v * dt; if (K.s > L.len + 4) K.gone = true;
      const led = cave.ledgeAt(K.s); K.lat = lerp(K.lat, led ? led.g.shift : 0, 1 - Math.exp(-dt * 2));
      pose = v > 2.5 ? 'run' : v > 0.4 ? 'walk' : 'idle'; face = v > 0.4 ? null : camera.position;
      if (!K.seen && G.phase === 'play' && gap < 26) { K.seen = true; if (G.lv === 0) toast('A match light, far ahead', "That's Kabir! Follow his light.", 3800) }
    }
    // body only from a distance (with a little hysteresis); up close you just see his light
    const d = kab.group.position.distanceTo(camera.position);
    K.near = K.near ? d < 11 : d < 9.5;
    const body = !K.gone && !K.sit && !K.near;
    kab.glow = 1; kab.show(body, !K.gone); kab.setPose(pose); placeKabir(K.s, K.lat, face, dt); kab.update(dt, T);
  }

  // ---------- short scenes: Kabir acts out each cave's opening, seen in the cave itself
  function cineStart(kind) {
    if (!kind || !cave) { G.cine = null; return }
    const c = { kind, t: 0, look: null };
    if (kind === 'run') Object.assign(c, { ks: 5.5, kl: 0, cs: 1.0, cl: 0.55, ch: 1.45 });
    else if (kind === 'chalk') Object.assign(c, { ks: CHALK_S, kl: cave.wallAt(CHALK_S, 1) - 0.45, cs: 3.3, cl: -0.4, ch: 1.5 });
    else if (kind === 'selfie') { const g = L.ledges[0] || { s0: 8, shift: 0 }; Object.assign(c, { ks: g.s0 + 2.5, kl: g.shift, cs: g.s0 - 1.6, cl: g.shift - 0.55, ch: 1.55 }) }
    else if (kind === 'shout') Object.assign(c, { ks: 8, kl: 0.2, cs: 4.4, cl: -0.85, ch: 1.35 });
    else if (kind === 'sit') { kabirReset(); Object.assign(c, { ks: K.s, kl: K.lat, cs: K.s - 3.1, cl: K.lat + 1.1, ch: 1.3 }) }
    else if (kind === 'cheer') Object.assign(c, { ks: L.len + 1.2, kl: 0, cs: L.len - 3.4, cl: 0.7, ch: 1.4 });
    c.k0 = c.ks; G.cine = c; K.yaw = 0;
    cineMoths.forEach(m => scene.remove(m)); cineMoths = [];
    if (kind === 'sit') for (let i = 0; i < 4; i++) { const m = makeMoth(); m.userData.ph = i * 1.7; m.userData.r = 0.25 + i * 0.07; scene.add(m); cineMoths.push(m) }
    placeChalk(0);
  }
  function cineEnd() { G.cine = null; fillL.intensity = 0; cineMoths.forEach(m => scene.remove(m)); cineMoths = []; placeChalk(G.lv === 1 ? 1 : 0); kabirReset() }
  function cineStep(dt) {
    const c = G.cine; c.t += dt; const t = c.t; let pose = 'idle', face = 'cam', v = 0;
    if (c.kind === 'run') { if (t < 3.4) pose = 'wave'; else { pose = 'run'; v = 3.4; face = null } }
    else if (c.kind === 'chalk') { if (t < 6) { pose = 'chalk'; face = 'wall'; placeChalk(clamp((t - 0.8) / 4.5, 0, 1)) } else { pose = 'run'; v = 3.2; face = null } }
    else if (c.kind === 'selfie') { if (t < 5.5) pose = 'selfie'; else { pose = 'walk'; v = 1.1; face = null } }
    else if (c.kind === 'shout') { if (t < 5) { pose = 'shout' } else { pose = 'run'; v = 3.4; face = null } }
    else if (c.kind === 'sit') pose = 'sit';
    else if (c.kind === 'cheer') pose = 'cheer';
    c.ks += v * dt; if (c.kind === 'selfie' || v > 0) { const led = cave.ledgeAt(c.ks); c.kl = lerp(c.kl, led ? led.g.shift : (c.kind === 'chalk' ? 0 : c.kl), 1 - Math.exp(-dt * 1.5)) }
    let ft = null; if (face === 'cam') ft = camera.position; else if (face === 'wall') { cave.frame(c.ks, frC); ft = tmpV.copy(frC.pos).addScaledVector(frC.right, c.kl + 2) }
    kab.glow = 1.5; kab.show(c.ks - c.k0 < 30 && c.ks < L.len + 4); kab.setPose(pose); placeKabir(c.ks, c.kl, ft, dt); kab.update(dt, T);
    // camera: slow push in, always watching him (or where he ran)
    c.cs += dt * 0.12; cave.frame(c.cs, frC);
    camera.position.copy(frC.pos).addScaledVector(frC.right, c.cl); camera.position.y = frC.pos.y + cave.floorAt(c.cs, c.cl) + c.ch + Math.sin(t * 0.7) * 0.02;
    const tgt = tmpK.copy(kab.group.position); tgt.y += c.kind === 'sit' ? 0.7 : 1.15;
    if (!c.look) c.look = tgt.clone(); else c.look.lerp(tgt, 1 - Math.exp(-dt * 2.5));
    camera.lookAt(c.look); fillL.position.copy(camera.position); fillL.position.y += 0.4; fillL.intensity = 0.55;
    cineMoths.forEach(m => { const a = t * 2.4 + m.userData.ph; m.position.set(kab.group.position.x, kab.group.position.y + 0.25 + Math.sin(t * 3 + m.userData.ph) * 0.08, kab.group.position.z).add(tmpV.set(Math.cos(a) * m.userData.r, 0, Math.sin(a) * m.userData.r).applyAxisAngle(UP, K.yaw)); tmpV.set(0.45, 0, 0.35).applyAxisAngle(UP, K.yaw); m.position.add(tmpV); flap(m, t); m.lookAt(kab.group.position) });
  }

  // ---------- looking around: mouse drag on the big screen
  let md = null, mdx = 0, mdy = 0;
  view.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; md = { x: e.clientX, y: e.clientY }; try { view.setPointerCapture(e.pointerId) } catch (er) {} });
  view.addEventListener('pointermove', e => { if (!md) return; mdx += e.clientX - md.x; mdy += e.clientY - md.y; md.x = e.clientX; md.y = e.clientY });
  ['pointerup', 'pointercancel'].forEach(t => view.addEventListener(t, () => { md = null }));
  resize(); addEventListener('resize', resize); setTimeout(picWarm, 1500);

  // ---------- state
  let save = { max: 0 }; try { save = JSON.parse(localStorage.getItem('lr_save')) || save } catch (e) {}
  let lvSel = Math.min(save.max, LEVELS.length - 1);
  const G = { phase: 'lobby', lv: lvSel, s: 0.5, lat: 0, vs: 0, vl: 0, f: 1, wax: 60, waxMax: 60, cp: -1, outT: 0, deaths: 0, t0: 0, still: 0, lean: 0, joltCd: 0, fade: 1, fall: 0, msgT: 0, warn: 0, gust: 0, bob: 0, clearT: 0, yaw: 0, pitch: 0, gyaw: 0, gpitch: 0 };
  let cave = null, L = null, moths = [], dropsA = [], mothZones = [], ex = null, cr = null;
  const noise = makeNoise3(3);

  function loadLevel(i) {
    if (cave) { scene.remove(cave.group); cave.group.traverse(o => { if (o.geometry) o.geometry.dispose() }) }
    pruneFlames(scene);
    L = LEVELS[i]; G.lv = i; cave = buildCave(L, mats, quality); scene.add(cave.group);
    moths.forEach(m => scene.remove(m)); moths = []; mothZones = L.moths.map(z => ({ ...z, done: false }));
    dropsA.forEach(d => scene.remove(d.m)); dropsA = L.drips.map(d => {
      const fr = cave.frame(d.s), cy = cave.ceilingAt(d.s, d.lat), fy = cave.floorAt(d.s, d.lat);
      const m = makeDrop(); scene.add(m);
      const base = fr.pos.clone().addScaledVector(fr.right, d.lat);
      return { ...d, m, base, cy, fy, hit: false, splash: false };
    });
    if (ex) ex.dispose(); if (cr) cr.dispose();
    cr = makeCritters({ scene, cave, L, G, sfx, msg, buzz, stumble: () => { G.vs = -0.6; G.stumble = 0.6 } });
    ex = makeExtras({ scene, cave, L, mats, sfx, msg, buzz, G, candle, flameY: () => flame.position.y,
      flare: () => { G.flare = 1 },
      onRelic: (i, n, tot) => { sfx.page(); const pg = (STORY[G.lv] || {}).pages || []; G.notes = G.notes || []; G.notes.push(pg[i] || ''); toast(`Kabir's note ${n} of ${tot}`, pg[i] || '', 5600, 'note', kabirFace(((STORY[G.lv] || {}).moods || [])[i])) }, kill: (t, sub) => { G.deaths++; G.lvDeaths++; sfx.out(); buzz(0, [200, 60, 200]); G.phase = 'out'; G.outT = 0; G.f = 0; G.noEmber = true; msg(t, sub) } });
    G.waxMax = L.wax; resetRun(-1);
  }

  function resetRun(cp) {
    G.cp = cp; G.s = cp < 0 ? 0.5 : L.checkpoints[cp] + 0.6; G.lat = 0; G.vs = G.vl = 0; G.f = 0.85; G.wax = G.waxMax; G.outT = 0; G.fall = 0; G.still = 0;
    if (cp < 0) cave.checkpoints.forEach(c => { c.lit = false; c.light.intensity = 0; c.flames.forEach(f => f.visible = false) });
    moths.forEach(m => scene.remove(m)); moths = []; mothZones.forEach(z => { if (z.s > G.s - 2) z.done = false });
    ex && ex.reset(G.s, cp < 0); cr && cr.reset(G.s, cp < 0);
    G.yaw = 0; G.pitch = 0; kabirReset(); placeChalk(G.lv === 1 ? 1 : 0);
  }

  // ---------- input: keyboard and phones
  const keys = new Set();
  addEventListener('keydown', e => { keys.add(e.code); if (e.code === 'Enter') act(); if (e.code === 'KeyQ') toggleQ(); if (e.code === 'KeyM') initAudio(); if (G.phase === 'lobby' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) pickLv(e.code === 'ArrowRight' ? 1 : -1) });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('pointerdown', () => initAudio());
  const pads = [{ pid: null, seen: 0, fwd: 0, lat: 0, jolt: 0, cup: 0, mot: false }, { pid: null, seen: 0, fwd: 0, lat: 0, jolt: 0, cup: 0, mot: false }];
  let room = null, code = '';
  if (!solo) {
    code = newCode(); $('codeOut').textContent = code;
    const url = location.origin + location.pathname; $('joinUrl').textContent = url.replace(/^https?:\/\//, '') + '  ·  or tap Phone controller';
    host(code).then(r => {
      room = r; $('pTxt').textContent = 'Room open · join from your phone';
      r.onPeers(list => {
        for (const { p } of list) {
          if (p.role !== 'pad' || !p.pid) continue;
          let pl = pads.find(x => x.pid === p.pid) || pads.find(x => !x.pid || now() - x.seen > 9000);
          if (!pl) continue; if (pl.pid !== p.pid) { pl.pid = p.pid; pl.jolt = 0 }
          pl.seen = now(); pl.fwd = +p.fwd || 0; pl.lat = +p.lat || 0; pl.jolt = Math.max(pl.jolt * 0.5, +p.jolt || 0); pl.cup = +p.cup || 0; pl.mot = !!p.mot;
        }
      });
      r.on('act', () => act()); r.on('lv', d => pickLv(d.d | 0)); r.on('hello', () => sendState());
    }).catch(e => { $('pTxt').textContent = 'Could not open a room (' + (e.code || 'error') + '). Use the keyboard link below.' });
  }
  const live = i => pads[i].pid && now() - pads[i].seen < 4000;
  function buzz(i, p) { if (room && pads[i].pid) room.emit('buzz', { pid: pads[i].pid, p }) }
  function sendState() {
    if (!room) return;
    room.emit('state', { k: 1, phase: G.phase, lv: G.lv, name: L.name, f: +G.f.toFixed(2), wax: +(G.wax / G.waxMax).toFixed(2), warn: G.warn > 0, pw: ex ? ex.pwList() : [], left: Math.max(0, Math.round(L.len - G.s)), rel: G.relics || 0, nrel: (L.relics || []).length, stars: G.lastStars || 0, pids: pads.map(p => p.pid), max: save.max, n: LEVELS.length });
  }
  setInterval(() => { sendState(); updLobby() }, 250);

  function input() {
    const kf = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const kl = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const kj = keys.has('KeyJ') ? 2.8 : 0;
    const p = live(0) ? pads[0] : null, h = live(1) ? pads[1] : null, m = mob ? mob.read() : null;
    const r = {
      fwd: clamp(kf + (p ? p.fwd : 0) + (m ? m.fwd : 0), -1, 1), lat: clamp(kl + (p ? p.lat : 0) + (m ? m.lat : 0), -1, 1),
      jolt: Math.max(kj, p ? p.jolt : 0, m ? m.jolt : 0), cup: Math.max(keys.has('Space') ? 1 : 0, h ? h.cup : 0, m ? m.cup : 0),
      look: { dx: (m ? m.look.dx : 0) + mdx * 0.0045, dy: (m ? m.look.dy : 0) + mdy * 0.0035 }, gyaw: m ? m.gyaw : 0, gpitch: m ? m.gpitch : 0,
    };
    mdx = mdy = 0; return r;
  }

  // ---------- UI
  function toast(title, sub, ms = 2400, cls = '', pic = '') {
    const box = $('toasts'); while (box.children.length > 1) box.firstChild.remove();
    const d = document.createElement('div'); d.className = 'toast ' + cls; d.innerHTML = `<b></b><span></span>`; d.firstChild.textContent = title; d.lastChild.textContent = sub || ''; if (pic) { d.insertAdjacentHTML('afterbegin', pic); d.classList.add('pic') }
    box.appendChild(d); requestAnimationFrame(() => d.classList.add('on'));
    setTimeout(() => { d.classList.remove('on'); setTimeout(() => d.remove(), 400) }, ms);
  }
  function msg(title, sub, ms = 0) {
    if (ms && (G.phase === 'play' || G.phase === 'intro' || G.phase === 'out')) { toast(title, sub, ms); return } $('msg').classList.toggle('lightbg', G.phase === 'clear' || G.phase === 'win'); $('msgT').textContent = title; $('msgS').textContent = sub || ''; $('msg').classList.remove('hide'); G.msgT = ms ? now() + ms : 0 }
  function hideMsg() { $('msg').classList.add('hide'); $('msg').classList.remove('page'); G.msgT = 0 }
  // one strip at the top for what matters right now; warnings in amber with an arrow for the way to step
  // left/right on screen flips when you are looking back down the tunnel
  const hdir = d => Math.cos(G.yaw + G.gyaw) < 0 ? -d : d;
  function hint(t, lvl = 'info', dir = 0) {
    const h = $('hint'), txt = t ? (dir < 0 ? '←  ' : '') + t + (dir > 0 ? '  →' : '') : '';
    if (h.textContent !== txt) h.textContent = txt;
    h.classList.toggle('on', !!t); h.classList.toggle('warn', lvl === 'warn'); h.classList.toggle('ok', lvl === 'ok');
    $('edgeL').classList.toggle('on', !!t && lvl === 'warn' && dir < 0); $('edgeR').classList.toggle('on', !!t && lvl === 'warn' && dir > 0);
  }
  function pickLv(d) { if (G.phase !== 'lobby') return; lvSel = clamp(lvSel + d, 0, Math.min(save.max, LEVELS.length - 1)); loadLevel(lvSel); updLobby(); sendState() }
  function updLobby() {
    const lb = $('lobby'); lb.classList.toggle('hide', G.phase !== 'lobby');
    if (G.phase !== 'lobby') return;
    const st = (save.stars || [])[lvSel] || 0; $('lvName').textContent = `${lvSel + 1}. ${LEVELS[lvSel].name}`; $('lvStars').textContent = st ? '★'.repeat(st) + '☆'.repeat(3 - st) : '';
    $('lvPrev').disabled = lvSel <= 0; $('lvNext').disabled = lvSel >= Math.min(save.max, LEVELS.length - 1);
    const a = live(0), b = live(1);
    $('pl1').classList.toggle('on', a); $('pl2').classList.toggle('on', b);
    $('pl1').querySelector('i').textContent = a ? 'Connected' : 'Waiting…'; $('pl2').querySelector('i').textContent = b ? 'Connected' : 'Optional';
    // big-screen mode: no starting until the candle phone (player 1) has joined
    const need = needPad(); $('startB').disabled = need; $('startB').textContent = need ? 'Join with your phone to start' : 'Start';
  }
  function needPad() { return !solo && !mobile && !live(0) }
  if (!solo && !mobile && $('keysL')) { $('keysL').innerHTML = 'No phone? <a href="#solo" id="toSolo">Play with the keyboard instead</a>'; $('toSolo').onclick = e => { e.preventDefault(); location.hash = '#solo'; location.reload() } }
  $('lvPrev').onclick = () => pickLv(-1); $('stB').onclick = e => { e.stopPropagation(); act() }; $('lvNext').onclick = () => pickLv(1); $('startB').onclick = () => { initAudio(); act() }; $('nextB').onclick = e => { e.stopPropagation(); act() };
  function toggleQ() { quality = quality ? 0 : 1; localStorage.setItem('lr_q', quality); location.reload() }
  $('qB') && ($('qB').onclick = toggleQ);

  function act() {
    initAudio();
    if (G.phase === 'lobby') { if (needPad()) { $('pl1').classList.remove('nudge'); void $('pl1').offsetWidth; $('pl1').classList.add('nudge'); return } tell(lvSel); return }
    if (G.phase === 'story') { if (now() - G.storyT < 450) return; const S = G.sub; if (S && S.i < S.lines.length - 1) { S.i++; subLine(); picFrame(S.i); G.storyT = now(); return } storyOut(); return }
    if (G.phase === 'clear') { if (G.clearT < 0.9) return; hideMsg(); $('nextB').classList.add('hide'); if (G.lv + 1 < LEVELS.length) tell(G.lv + 1); else { G.phase = 'story'; G.storyNext = null; showStory('Out into the light', EPILOGUE, `All ${LEVELS.length} caves crossed. The flame died ${G.deaths} time${G.deaths === 1 ? '' : 's'}.`, 'Play again', EPILOGUE_POSE) } return }
  }
  // leaving a story: the picture fades to black, then the cave fades in
  function storyOut() { if (!G.pic) { endStory(); return } if (G.leaving) return; G.leaving = 1; $('story').classList.add('fadeout'); setTimeout(() => { G.leaving = 0; if (G.phase === 'story') endStory() }, 650) }
  function endStory() {
    $('story').classList.add('hide'); $('story').classList.remove('fadeout'); cineEnd(); G.pic = null; $('stP').classList.remove('on');
    if (G.storyNext != null) startLevel(G.storyNext); else { G.phase = 'lobby'; lvSel = 0; loadLevel(0); updLobby() }
  }
  function subLine() {
    const S = G.sub, last = S.i >= S.lines.length - 1;
    $('stL').innerHTML = `<p>${(S.lines[S.i] || '').replace(/</g, '&lt;')}</p>`;
    [...$('stDots').children].forEach((d, k) => d.classList.toggle('on', k <= S.i));
    $('stF').textContent = last ? S.foot : ''; $('story').classList.toggle('end', last); S.t = now();
  }
  function showStory(title, lines, foot, btn, pose) {
    hideMsg(); $('stT').textContent = title;
    G.sub = { lines, i: 0, foot: foot || '', t: now() };
    $('stB').textContent = (btn || 'Begin') + (mobile ? '' : solo ? '  ·  Enter' : '  ·  or Start on your phone');
    $('how').classList.toggle('hide', !G.showHow); G.showHow = false;
    $('stDots').innerHTML = lines.map(() => '<i></i>').join('');
    subLine(); $('story').classList.remove('hide'); G.storyT = now();
    if (!picShow(pose)) cineStart(pose); else requestAnimationFrame(() => picFrame(0));
  }
  // Story pictures: the scene is the Gemini picture rising out of the dark, framed between the film bars,
  // with a slow camera drift that moves to a new framing on each subtitle line and a faint candle flicker.
  // Scenes without a picture use the in-cave 3D scene.
  function picShow(pose) {
    const P = PICS[pose], box = $('stP'); G.pic = null; box.classList.remove('on');
    if (!P) return false;
    G.pic = P; box.style.setProperty('--src', `url("${P.src}")`); const im = box.querySelector('.im');
    im.style.transition = 'none'; picFrame(0, true); void im.offsetWidth; im.style.transition = '';
    const go = () => { if (G.pic === P) box.classList.add('on') }; const pre = new Image(); pre.onload = go; pre.onerror = go; pre.src = P.src;
    return true;
  }
  function picFrame(i, now) {
    const P = G.pic; if (!P) return; const sh = P.shots[Math.min(i, P.shots.length - 1)], im = $('stP').querySelector('.im');
    im.style.transformOrigin = `${sh.x}% ${sh.y}%`; im.style.transform = `scale(${now ? sh.z * 0.97 : sh.z})`;
  }
  function picWarm() { Object.values(PICS).forEach(P => { const i = new Image(); i.src = P.src }) }
  $('story').addEventListener('click', e => { if (e.target.closest('#how') || e.target.closest('button')) return; act() });
  $('stSkip').addEventListener('click', e => { e.stopPropagation(); if (G.phase === 'story') storyOut() });
  function tell(i) {
    if (i !== G.lv || !cave) loadLevel(i);
    G.phase = 'story'; G.storyNext = i; updLobby();
    G.showHow = i === 0 || !save.seenHow; save.seenHow = 1; try { localStorage.setItem('lr_save', JSON.stringify(save)) } catch (e) {}
    $('howMove').textContent = mobile ? 'Left thumb: drag anywhere on the left side. Up walks the way you are looking. Let go to stop.' : (solo ? 'W or ↑ walks, S steps back, A and D step left and right.' : 'Hold your phone flat like a candle dish. Tilt it forward to walk, sideways to step.');
    $('howLook').textContent = mobile ? 'Right thumb: drag anywhere on the right side to look all around. Or switch on Gyro look and turn the phone.' : 'Drag with the mouse to look all around. Walking follows where you look.';
    if (mobile) $('howWind').textContent = 'Let go of the stick and hold Shield until the wind passes. The flame grows back while you stand still.';
    const st = STORY[i] || { intro: [] }; showStory(`Cave ${i + 1}  ·  ${LEVELS[i].name}`, st.intro, LEVELS[i].teach, 'Begin', st.pose);
  }
  function startLevel(i) {
    if (i !== G.lv || !cave) loadLevel(i); else resetRun(-1);
    G.phase = 'intro'; G.t0 = now(); G.deaths = i === 0 ? 0 : G.deaths; G.lvDeaths = 0; G.notes = []; G.fade = 1; mob && mob.recentre();
    toast(`${i + 1}. ${L.name}`, L.teach, 4200); updLobby();
    gtag('event', 'level_start', { level: i + 1 });
    setTimeout(() => { if (G.phase === 'intro') { G.phase = 'play'; G.t0 = now() } }, 2600);
  }

  // ---------- simulation
  const fr = {}, frA = {}, flameW = new THREE.Vector3(), tmpV = new THREE.Vector3(), wind = new THREE.Vector3();
  let lastT = now(), T = 0, sendBuzzT = 0;

  function gustAt(s, t) {
    let g = 0, warn = 0, side = 0;
    for (const d of L.drafts) {
      const inZ = s > d.s0 - 1.5 && s < d.s1 + 1.5; if (!inZ) continue;
      const ph = ((t + d.off) % d.period + d.period) % d.period;
      const a = ph < d.dur ? Math.sin(Math.PI * ph / d.dur) : 0;
      if (a * d.str > g) { g = a * d.str; side = d.side }
      if (ph > d.period - 1.3) warn = 1;
    }
    return { g, warn, side };
  }

  function step(dt) {
    T += dt;
    const inp = input();
    const playing = G.phase === 'play' || G.phase === 'out';
    // movement
    const mv = playing ? 1 : 0, outK = G.phase === 'out' ? 0.6 : 1;
    if (playing || G.phase === 'intro' || G.phase === 'lobby') { G.yaw += inp.look.dx; G.pitch = clamp(G.pitch - inp.look.dy, -1.1, 1.1) }
    G.gyaw = inp.gyaw; G.gpitch = inp.gpitch;
    // walking follows where you look: rotate the stick into the path's frame
    const yawT = G.yaw + G.gyaw, cy = Math.cos(yawT), sy = Math.sin(yawT);
    const vf = inp.fwd > 0 ? inp.fwd * WALK : inp.fwd * BACK, vr = inp.lat * SIDE;
    const tv = vf * cy - vr * sy, tl = vf * sy + vr * cy;
    G.vs = lerp(G.vs, tv * mv * outK, 1 - Math.exp(-dt * 4)); G.vl = lerp(G.vl, tl * mv * outK, 1 - Math.exp(-dt * 6));
    G.s = clamp(G.s + G.vs * dt, 0.2, Math.min(L.len + 1, ex.blockS())); if (G.s >= ex.blockS() - 0.01) G.vs = Math.min(G.vs, 0); const W = cave.halfW(G.s) * 0.55;
    G.lat = clamp(G.lat + G.vl * dt, -W, W);
    G.bob += Math.abs(G.vs) * dt * 5.2;

    // flame physics
    const gst = gustAt(G.s, T); G.gust = lerp(G.gust, gst.g, 1 - Math.exp(-dt * 6));
    const moving = Math.abs(G.vs) > 0.25 || Math.abs(G.vl) > 0.3;
    const calm = inp.jolt < 0.35 && Math.abs(inp.fwd) < 0.12 && Math.abs(inp.lat) < 0.15;
    G.still = calm ? G.still + dt : 0;
    G.joltCd -= dt;
    cr.update(dt, T, G.phase === 'play');
    const exJ = ex.update(dt, T, inp, G.phase === 'play'); inp.jolt = Math.max(inp.jolt, exJ);
    if (G.phase === 'play') {
      let df = ex.bright > 0 ? 0.06 : 0;
      if (G.still > 0.5) df += 0.3; else if (!moving && inp.jolt < 0.6) df += 0.12; else df += 0.05;
      if (inp.jolt > 0.9) df -= (inp.jolt - 0.9) * 0.4;
      if (inp.jolt > 2.8 && G.joltCd <= 0 && exJ < 1.5) { G.f -= 0.3; G.joltCd = 0.7; sfx.gutter(); buzz(0, [70]) }
      if (G.gust > 0.05) {
        const shield = (1 - 0.75 * clamp(inp.cup, 0, 1));
        // walking into a gust is what kills the flame: one full gust taken on the move puts out a full candle.
        // Standing still (or holding Shield) is how you survive it.
        const m = moving ? 4.4 : (G.still > 0.4 ? 0.2 : 0.8);
        df -= G.gust * 0.32 * m * shield * (mobile ? 0.9 : 1);
        if (moving && G.gust > 0.3 && G.f < 0.6 && G.joltCd <= 0) { sfx.gutter(); buzz(0, [40]); G.joltCd = 0.9 }
      }
      if (gst.warn && !G.warn) { sfx.warn(); buzz(0, [30, 40, 30]); buzz(1, [30, 40, 30]) }
      G.warn = gst.warn;
      // moths
      let mn = 0; for (const m of moths) if (m.userData.state === 'orbit' && m.position.distanceTo(flameW) < 0.4) mn++;
      if (mn) df = Math.min(df, 0.08) - 0.05 * mn;
      G.f = clamp(G.f + df * dt, 0, 1);
      G.wax -= dt * (0.45 + 0.3 * G.f);
      if (G.f <= 0.02) { goOut(G.gust > 0.15 ? 'The wind blew it out' : 'The flame went out', ex.flint > 0 ? 'Your flint will relight it…' : 'Walk to a glowing red ember nearby to relight it, or you go back to the last wall candle.'); }
      else if (G.wax <= 0) { G.wax = 0; goOut('Your candle burned down', 'Light the wall candles to get a fresh one.', true) }
      // checkpoints
      cave.checkpoints.forEach((c, i) => { if (!c.lit && G.s >= c.s - 0.3) { c.lit = true; G.cp = i; G.wax = G.waxMax; G.f = Math.max(G.f, 0.8); c.flames.forEach(f => f.visible = true); sfx.light(); msg('Wall candle lit', 'Fresh candle. Your progress is saved here.', 2200); buzz(0, [20, 30, 20]) } });
      // ledges
      const led = cave.ledgeAt(G.s);
      if (led && led.b > 0.6 && Math.abs(G.lat - led.g.shift) > led.g.w / 2 + 0.25) { G.phase = 'fall'; G.fall = 0; sfx.fall(); sfx.out(); buzz(0, [200, 60, 200]); G.deaths++; G.lvDeaths++ }
      if (G.s >= L.len) clearLevel();
    } else if (G.phase === 'out') {
      G.outT += dt;
      if (ex.flint > 0 && !G.noEmber && G.outT > 0.7) { ex.flint--; G.phase = 'play'; G.f = 0.55; sfx.light(); buzz(0, [20]); msg('Flint spark', 'Your flame is back.', 1500) }
      for (const e of cave.embers) if (Math.abs(e.s - G.s) < 2.6 && Math.abs(e.lat - G.lat) < 1.6 && !G.noEmber) { G.phase = 'play'; G.f = 0.45; sfx.light(); hideMsg(); buzz(0, [20]); msg('Relit from the embers', '', 1500) }
      if (G.outT > (G.noEmber ? 2.2 : 5)) respawn();
    } else if (G.phase === 'fall') {
      G.fall += dt; if (G.fall > 1.6) respawn();
    }
    if (G.phase === 'respawn') { G.fade = Math.min(1, G.fade + dt * 2); if (G.fade >= 1) { resetRun(G.cp); G.phase = 'play'; hideMsg() } }
    else G.fade = Math.max(G.phase === 'fall' ? Math.min(1, G.fall / 1.2) : 0, G.fade - dt * 1.2);
    if (G.phase === 'clear') G.clearT += dt;

    // hints
    if (G.phase === 'play' && cr.hint) hint(cr.hint, cr.safe ? 'ok' : 'warn', hdir(cr.dir));
    else if (G.phase === 'play' && ex.hint && ex.lvl === 'warn') hint(ex.hint, 'warn', 0);
    else if (G.phase === 'play' && (G.warn || G.gust > 0.2)) hint(G.still > 0.4 || inp.cup > 0.5 ? (mobile ? 'Wind · good, keep holding Shield' : 'Wind · good, keep holding still') : (mobile ? 'Wind coming · let go and hold Shield' : 'Wind coming · stop and hold still'), G.still > 0.4 || inp.cup > 0.5 ? 'ok' : 'warn', 0);
    else if (G.phase === 'play' && ex.hint) hint(ex.hint, 'info', hdir(ex.dir));
    else if (G.phase === 'play' && cave.ledgeAt(G.s + 1.5)) { const g = cave.ledgeAt(G.s + 1.5).g, d = g.shift - G.lat; hint('Narrow ledge · keep to the lit stone', Math.abs(d) > g.w * 0.3 ? 'warn' : 'info', Math.abs(d) > g.w * 0.3 ? Math.sign(d) : 0) }
    else if (G.phase === 'play') hint(G.f < 0.3 ? 'Flame is weak · hold still to let it grow' : (moths.some(m => m.userData.state === 'orbit') ? (live(1) ? 'Player 2: cup the flame to scare the moths' : mobile ? 'Moths! Tap Shield to scare them off' : 'Moths! Keep walking, gently') : ''));
    else hint('');
    if (G.msgT && now() > G.msgT) hideMsg();
    if (G.phase === 'play' && G.f < 0.25 && now() > sendBuzzT) { buzz(0, [15]); sendBuzzT = now() + 900 }
    return inp;
  }
  function goOut(t, s, noEmber) { G.phase = 'out'; G.outT = 0; G.f = 0; G.noEmber = !!noEmber; G.deaths++; G.lvDeaths++; sfx.out(); buzz(0, [180, 60, 180]); msg(t, s) }
  function respawn() { G.phase = 'respawn'; msg('Back to the last wall candle', '') }
  function clearLevel() {
    G.phase = 'clear'; G.clearT = 0; sfx.win();
    const secs = Math.round((now() - G.t0) / 1000);
    save.max = Math.max(save.max, Math.min(LEVELS.length - 1, G.lv + 1)); try { localStorage.setItem('lr_save', JSON.stringify(save)) } catch (e) {}
    gtag('event', 'level_clear', { level: G.lv + 1, secs, deaths: G.deaths });
    const nR = (L.relics || []).length, stars = 1 + (G.lvDeaths === 0 ? 1 : 0) + (G.relics >= nR ? 1 : 0);
    save.stars = save.stars || []; save.stars[G.lv] = Math.max(save.stars[G.lv] || 0, stars); try { localStorage.setItem('lr_save', JSON.stringify(save)) } catch (e) {}
    G.lastStars = stars;
    msg(`${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, `${(STORY[G.lv] || {}).outro || ''}\n\n${L.name} crossed in ${secs}s · Kabir's notes ${G.relics}/${nR} · ${G.lvDeaths ? 'flame died ' + G.lvDeaths + '×' : 'flame never died'}. ${mobile ? '' : (solo ? 'Press Enter' : 'Press Start') + (G.lv + 1 < LEVELS.length ? ' for the next cave.' : '.')}`);
    setTimeout(() => { if (G.phase === 'clear') { $('nextB').textContent = G.lv + 1 < LEVELS.length ? 'Next cave  ›' : 'Out into the light  ›'; $('nextB').classList.remove('hide') } }, 900);
  }

  // ---------- progress bar & pickup markers
  let progLv = -1;
  function progress() {
    const bar = $('prog');
    if (progLv !== G.lv) {
      progLv = G.lv; const tk = $('progMarks'); tk.innerHTML = '';
      const add = (s, cls, title, s1) => { const d = document.createElement('i'); d.className = cls; d.style.left = (s / L.len * 100) + '%'; if (s1) d.style.width = ((s1 - s) / L.len * 100) + '%'; d.title = title; tk.appendChild(d) };
      L.checkpoints.forEach(s => add(s, 'cp', 'Wall candle'));
      ex.marks().forEach(m => m.kind === 'door' ? add(m.s, 'dr', 'Sealed door') : add(m.s, 'ci', 'Cave-in', m.s1));
      cr.marks().forEach(m => add(m.s, m.kind === 'bat' ? 'bt' : 'rt', m.kind === 'bat' ? 'Bats' : 'Rats'));
    }
    $('progFill').style.width = clamp(G.s / L.len * 100, 0, 100) + '%';
    const left = Math.max(0, Math.round(L.len - G.s)); const t = left ? `${left} m to daylight` : 'Daylight';
    if ($('progT').textContent !== t) $('progT').textContent = t;
  }
  const markEls = [];
  function marks() {
    const list = G.phase === 'play' ? ex.targets() : [];
    const w = view.clientWidth, h = view.clientHeight, v = new THREE.Vector3();
    for (let i = 0; i < 5; i++) {
      let el = markEls[i]; if (!el) { el = document.createElement('div'); el.className = 'mark'; $('marks').appendChild(el); markEls[i] = el }
      const t = list[i]; if (!t) { el.style.display = 'none'; continue }
      v.copy(t.pos).project(camera); const behind = v.z > 1;
      let x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h; const pad = 60;
      const off = behind || x < pad || x > w - pad || y < pad || y > h - pad;
      x = clamp(x, pad, w - pad); y = clamp(y, pad + 40, h - pad - 60);
      el.style.display = 'block'; el.style.transform = `translate(${x}px,${y}px)`; el.style.setProperty('--c', t.col);
      const dl = hdir(t.lat - G.lat), dir = dl > 0.4 ? ' →' : dl < -0.4 ? '← ' : '';
      const txt = dir === '← ' ? '← ' + t.label : t.label + dir; if (el.textContent !== txt) el.textContent = txt; el.classList.toggle('edge', off);
    }
  }

  // ---------- visuals
  function render(dt, inp) {
    const s = G.s; cave.frame(s, fr); cave.frame(s + 1.2, frA);
    let y = fr.pos.y + EYE + Math.sin(G.bob) * 0.025;
    if (G.phase === 'fall') y -= G.fall * G.fall * 4;
    if (G.stumble > 0) { G.stumble -= dt; y -= Math.sin(G.stumble / 0.6 * Math.PI) * 0.18 }
    camera.position.copy(fr.pos).addScaledVector(fr.right, G.lat); camera.position.y = y;
    tmpV.copy(frA.pos).addScaledVector(frA.right, G.lat + G.vl * 0.15); const ledV = cave.ledgeAt(G.s + 1); G.look = lerp(G.look || 0, ledV ? ledV.b : 0, 1 - Math.exp(-dt * 2));
    tmpV.y = frA.pos.y + EYE - 0.12 - G.look * 0.45 + (G.phase === 'fall' ? -1.5 * G.fall : 0);
    if (ex.shake > 0) { camera.position.x += (Math.random() - .5) * ex.shake * 0.06; camera.position.y += (Math.random() - .5) * ex.shake * 0.05 }
    camera.lookAt(tmpV); camera.rotateOnWorldAxis(UP, -(G.yaw + G.gyaw)); camera.rotateX(clamp(G.pitch + G.gpitch, -1.25, 1.25)); camera.rotateZ(-G.vl * 0.025 + Math.sin(G.bob * 0.5) * 0.004);
    if (G.phase === 'story' && G.cine) cineStep(dt); else kabirStep(dt);
    // held candle sways with motion
    hand.position.set(0.2 + Math.sin(G.bob * 0.5) * 0.008 - G.vl * 0.02, -0.33 + Math.abs(Math.cos(G.bob * 0.5)) * 0.01, -0.58);
    const cine = G.phase === 'story' && G.cine; if (cine) hand.position.y = -60; // you are not in his scenes
    hand.rotation.z = G.vl * 0.08 + (inp.jolt > 0.6 ? (Math.random() - .5) * 0.06 * inp.jolt : 0);
    setWax(clamp(G.wax / G.waxMax, 0, 1));
    // flame
    const out = G.phase === 'out' || G.phase === 'fall' || G.phase === 'respawn';
    const fs = out ? 0 : G.f;
    camera.updateMatrixWorld(); flame.getWorldPosition(flameW);
    wind.set(0, 0, 0); if (G.gust > 0.01) { const gs = gustAt(G.s, T); wind.copy(fr.right).multiplyScalar(-gs.side * G.gust * 2.2) }
    const camR = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const leanT = clamp(wind.dot(camR) * 0.35 - G.vl * 0.25 + (inp.jolt > 0.5 ? (Math.random() - .5) * inp.jolt * 0.4 : 0) + (noise(T * 1.3, 0.5, 0) * 0.15), -0.9, 0.9);
    G.lean = lerp(G.lean, leanT, 1 - Math.exp(-dt * 8));
    const u = flame.material.uniforms; u.uSize.value = lerp(u.uSize.value, 0.25 + fs * 0.85 * (1 - G.gust * 0.3), 1 - Math.exp(-dt * 10)); u.uLean.value = G.lean; u.uOut.value = out ? 1 : 0;
    flame.userData.halo.material.opacity = out ? 0 : 0.12 + fs * 0.18;
    const flick = 0.82 + 0.18 * noise(T * 9, 1.7, 0) + 0.08 * noise(T * 23, 4.2, 0) - G.gust * 0.25 * Math.abs(noise(T * 15, 2, 0));
    light.intensity = out ? 0.05 : (0.8 + 4.4 * Math.pow(fs, 0.8)) * flick * (ex.bright > 0 ? 1.15 : 1) * (1 + (G.flare || 0) * 0.35); G.flare = Math.max(0, (G.flare || 0) - dt * 1.5);
    light.distance = 4 + 10 * fs; if (cine) light.intensity = 0;
    light.position.x = G.lean * 0.02;
    waxH.emissiveIntensity = out ? 0.0 : 0.04 + fs * 0.1;
    if (!out) crackle(0.02 + G.gust * 0.2);
    // wall candles & embers
    for (const c of cave.checkpoints) if (c.lit) c.light.intensity = 2.2 * (0.85 + 0.15 * noise(T * 8, c.s, 0));
    for (const e of cave.embers) e.light.intensity = 0.5 + 0.35 * noise(T * 2, e.s, 1);
    { const k = clamp(1 - (L.len + 6 - G.s) / 34, 0, 1); cave.exitGlow.visible = k > 0; cave.exitGlow.material.color.setRGB(0.75 * k * k, 0.85 * k * k, 1.05 * k * k) }
    cave.exitLight.intensity = 14 * clamp(1 - (L.len + 6 - G.s) / 30, 0, 1) ** 2 + (G.phase === "clear" ? Math.min(G.clearT, 2) * 12 : 0) + (cine && G.cine.kind === 'cheer' ? 26 : 0);
    // moths
    for (const z of mothZones) if (!z.done && G.phase === 'play' && G.s > z.s - 2 && G.s < z.s + 10) {
      z.done = true;
      for (let i = 0; i < z.n; i++) { const m = makeMoth(); m.traverse(o => { if (o.material && !o.material.userData.near) { o.material = near(o.material, '0.12'); o.material.userData.near = 1 } }); scene.add(m); cave.frame(z.s + 4 + Math.random() * 3, frA); m.position.copy(frA.pos).addScaledVector(frA.right, (Math.random() - .5) * 2); m.position.y += 1.5 + Math.random(); m.userData.state = 'come'; m.userData.life = 7 + Math.random() * 4; moths.push(m) }
    }
    for (const m of moths) {
      const d = m.userData; d.life -= dt * (Math.abs(G.vs) > 0.4 ? 3 : 1); flap(m, T);
      if ((inp.cup > 0.5 || ex.flies > 0 || d.life < 0 || G.phase !== 'play') && d.state !== 'flee') { d.state = 'flee'; d.fv = new THREE.Vector3((Math.random() - .5) * 2, 1, (Math.random() - .5) * 2).normalize() }
      if (d.state === 'flee') { m.position.addScaledVector(d.fv, dt * 2.5); d.life = Math.min(d.life, 0) - dt; if (d.life < -3) d.dead = true; m.lookAt(tmpV.copy(m.position).add(d.fv)); continue }
      d.ang += dt * (2.2 + Math.sin(T + d.ph) * 0.6); const target = tmpV.copy(flameW); target.x += Math.cos(d.ang) * d.rad; target.z += Math.sin(d.ang) * d.rad; target.y += 0.05 + d.hgt + Math.sin(T * 3 + d.ph) * 0.08;
      const prev = m.position.clone(); m.position.lerp(target, 1 - Math.exp(-dt * (d.state === 'come' ? 1.2 : 3)));
      if (d.state === 'come' && m.position.distanceTo(flameW) < 0.6) d.state = 'orbit';
      d.rad = Math.max(0.12, d.rad - dt * 0.01);
      const dir = m.position.clone().sub(prev); if (dir.lengthSq() > 1e-8) m.lookAt(m.position.clone().add(dir));
    }
    moths = moths.filter(m => { if (m.userData.dead) { scene.remove(m); return false } return true });
    // drips
    for (const d of dropsA) {
      const fallT = Math.sqrt(2 * (d.cy - d.fy) / 9.8), ph = ((T + d.off) % d.period + d.period) % d.period, fallStart = d.period - fallT;
      if (ph < fallStart) { const k = ph / fallStart; d.m.position.copy(d.base); d.m.position.y += d.cy - 0.015; d.m.scale.set(0.4 + k * 0.8, (0.4 + k * 0.8) * (1 + k * 0.8), 0.4 + k * 0.8); d.hit = false; d.splash = false; d.py = d.m.position.y }
      else {
        const tt = ph - fallStart, yy = d.cy - 0.5 * 9.8 * tt * tt; d.m.position.copy(d.base); d.m.position.y += Math.max(d.fy, yy); d.m.scale.set(0.9, 2.2, 0.9);
        const crossed = d.py > flameW.y - 0.02 && d.m.position.y <= flameW.y + 0.06; d.py = d.m.position.y;
        if (!d.hit && crossed && G.phase === 'play' && Math.hypot(d.m.position.x - flameW.x, d.m.position.z - flameW.z) < 0.12) { d.hit = true; G.f = Math.max(0.05, G.f - 0.4); sfx.hiss(); buzz(0, [90]); msg('Tsss!', 'A drip hit the flame. Watch the roof for glints.', 1800) }
        if (!d.splash && yy <= d.fy) { d.splash = true; if (Math.abs(d.s - G.s) < 8) drip(0.25 * (1 - Math.abs(d.s - G.s) / 8)) }
      }
    }
    ex.visual(dt, T, flameW); cr.visual(dt, T);
    marks(); progress();
    // dust, fog, sound, post
    dust.update(dt, camera.position, wind, flameW, out ? 0.05 : 0.3 + fs * 0.9, T);
    scene.fog.density = 0.055 + (1 - fs) * 0.05;
    setMix(G.gust, fs, out);
    tickFlames(T, camera);
    tmpV.copy(flameW).project(camera); fin.uniforms.uFlame.value.set(tmpV.x * 0.5 + 0.5, tmpV.y * 0.5 + 0.5);
    fin.uniforms.uT.value = T; fin.uniforms.uHeat.value = out ? 0 : fs; fin.uniforms.uFade.value = G.fade * (G.phase === 'clear' ? 0 : 1);
    fin.uniforms.uCold.value = G.phase === 'clear' ? Math.min(1, G.clearT) : 0;
    renderer.toneMappingExposure = 1.0 + (G.phase === 'clear' ? Math.min(G.clearT, 2) * 0.1 : 0);
    bloom.strength = 0.3 + fs * 0.15;
    // HUD
    $('fBar').style.width = (fs * 100).toFixed(1) + '%'; $('wBar').style.width = (clamp(G.wax / G.waxMax, 0, 1) * 100).toFixed(1) + '%';
    $('hud').classList.toggle('hide', !(G.phase === 'play' || G.phase === 'out' || G.phase === 'intro' || G.phase === 'fall' || G.phase === 'respawn'));
    if (mobile) $('mobCtl').classList.toggle('hide', $('hud').classList.contains('hide'));
    $('hLv').textContent = `${G.lv + 1}. ${L.name}`; $('hRel').textContent = `Kabir's notes ${G.relics || 0}/${(L.relics || []).length}`;
    { const pw = ex.pwList().join('   ·   '); if ($('pw').textContent !== pw) $('pw').textContent = pw }
    $('hRoom').textContent = solo ? 'Keyboard' : (live(0) ? 'Phone linked' : 'Room ' + code);
    composer.render(dt);
  }

  // ---------- keep phones smooth: on low quality the shadow updates every other frame, and the render
  // resolution drops step by step while frames are slow (and climbs back when there is headroom)
  const prMax = renderer.getPixelRatio(), prMin = Math.min(prMax, 0.5); let pf = { t: 0, n: 0, sum: 0, odd: 0 };
  if (!quality) renderer.shadowMap.autoUpdate = false;
  function perf(t) {
    if (!quality) { pf.odd ^= 1; if (pf.odd) renderer.shadowMap.needsUpdate = true }
    if (G.phase !== 'play') { pf.n = 0; pf.sum = 0; pf.t = t; return }
    if (pf.n++ > 0) pf.sum += t - pf.t; pf.t = t;
    if (pf.n < 90) return; const ms = pf.sum / (pf.n - 1); pf.n = 0; pf.sum = 0;
    const pr = renderer.getPixelRatio(); let np = pr;
    if (ms > 22 && pr > prMin + 0.01) np = Math.max(prMin, pr * 0.85); else if (ms < 14 && pr < prMax - 0.01) np = Math.min(prMax, pr * 1.1);
    if (np !== pr) { renderer.setPixelRatio(np); composer.setPixelRatio(np); resize() }
  }

  // ---------- main loop
  loadLevel(lvSel); updLobby();
  $('loading') && $('loading').classList.add('hide');
  G.fade = 1;
  window.__lr = { G, pads, act, keys, kab, K, get cave() { return cave }, clear: () => { G.s = L.len; clearLevel() } }; // for automated checks
  function frame() {
    const t = now(), dt = Math.min(window.__lrDt || 0.05, (t - lastT) / 1000); lastT = t;
    const inp = step(dt);
    // a story picture covers the stage: skip drawing the cave behind it (cooler, smoother phones)
    if (!(G.phase === 'story' && G.pic && !G.leaving && $('stP').classList.contains('on'))) render(dt, inp);
    perf(t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
