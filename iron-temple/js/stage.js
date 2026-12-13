// Renderer, post-processing, the gym, the player's athlete, the gear they hold and the camera.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildGym, ROOM } from './gym.js?v=1';
import { createAthlete, KITS, SKINS } from './athlete.js?v=1';
import * as E from './equip.js?v=1';
import { EX, poseFor } from './exercises.js?v=1';
import { setAniso } from './tex.js?v=1';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createStage(el, o = {}) {
  const Q = o.Q;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.keep });
  const pr = Math.min(devicePixelRatio, [1, 1.5, 2][Q]);
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0d0e10');
  scene.fog = new THREE.Fog('#16171b', 18, 46);
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 120);

  const gym = buildGym(scene, Q, o.loads || {});
  const S = gym.stations;

  // reflections of the gym itself on chrome, plates and the floor
  const pmrem = new THREE.PMREMGenerator(renderer);
  if (gym.mirror) gym.mirror.visible = false;
  const envRT = pmrem.fromScene(scene, 0.03, 0.1, 60);
  if (gym.mirror) gym.mirror.visible = true;
  scene.environment = envRT.texture; scene.environmentIntensity = 0.55;

  // ---------- the player
  let athlete = null;
  function makePlayer(meta) {
    if (athlete) { scene.remove(athlete.root) }
    athlete = createAthlete({ female: meta.hero === 'f', skin: SKINS[meta.skin ?? 1], kit: KITS.find(k => k.id === meta.kit) || KITS[0], hair: meta.hero === 'f' ? '#1b120c' : '#15100c' });
    scene.add(athlete.root);
    api.athlete = athlete;
    return athlete;
  }

  // ---------- post: bloom on the neon and LED strips, gentle grade + vignette
  const rt = new THREE.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, { type: THREE.HalfFloatType, samples: [0, 4, 4][Q] });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.6, 0.92);
  if (Q > 0) composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uV: { value: 0.42 }, uFade: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uV, uFade; varying vec2 vUv;
void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, c * vec3(0.94, 0.98, 1.06), smoothstep(0.45, 0.0, l) * 0.6);
  c = mix(c, c * vec3(1.05, 1.0, 0.94), smoothstep(0.4, 1.0, l) * 0.45);
  c = mix(vec3(l), c, 1.06);
  vec2 d = vUv - 0.5; c *= 1.0 - dot(d, d) * uV * 1.7;
  c *= 1.0 - uFade;
  gl_FragColor = vec4(c, 1.0); }`,
  });
  composer.addPass(grade);
  function resize() {
    renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 66 : 50; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  // ---------- placing the athlete
  const tmpV = new THREE.Vector3();
  function placeAt(ex, root = athlete.root) {
    const st = S[ex.st], [px, pz, pry] = ex.place;
    const c = Math.cos(st.ry), s = Math.sin(st.ry);
    root.position.set(st.pos.x + px * c + pz * s, ex.st === 'tread' ? 0.215 : 0, st.pos.z - px * s + pz * c);
    root.rotation.set(0, st.ry + pry, 0);
    root.updateMatrixWorld(true);
  }

  // ---------- gear the athlete holds (built per exercise)
  const gearG = new THREE.Group(); scene.add(gearG);
  const gear = { ex: null, kg: 0, parts: {} };
  const homes = new Map();
  for (const id of ['bench', 'rack', 'dead']) homes.set(id, { p: S[id].bar.position.clone() });
  const wL = new THREE.Vector3(), wR = new THREE.Vector3(), mid = new THREE.Vector3(), pw = new THREE.Vector3();
  function setGear(ex, kg) {
    clearGear();
    gear.ex = ex; gear.kg = kg;
    const g = ex.gear, P = gear.parts;
    if (g === 'bar') { S[ex.st].bar.userData.setLoad(kg) }
    if (g === 'db' || g === 'db1') athlete.setDumbbell(() => E.dumbbell(kg));
    if (g === 'ez') { P.obj = E.ezBar(kg); gearG.add(P.obj) }
    if (g === 'cableFly') { P.h = [E.dHandle(), E.dHandle()]; P.c = [E.cableLine(), E.cableLine()]; gearG.add(...P.h, ...P.c) }
    if (g === 'ropeHi' || g === 'ropeMid') { P.obj = E.rope(); P.c = [E.cableLine()]; gearG.add(P.obj, ...P.c) }
    if (g === 'barLo') { P.obj = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 12), E.M.chrome); b.rotation.z = Math.PI / 2; P.obj.add(b); P.c = [E.cableLine()]; gearG.add(P.obj, ...P.c) }
  }
  function clearGear() {
    gearG.clear();
    if (gear.ex && gear.ex.gear === 'bar') { const b = S[gear.ex.st].bar, h = homes.get(gear.ex.st); b.position.copy(h.p); b.rotation.set(0, 0, 0) }
    for (const id of ['lat', 'row']) { const m = S[id].m; m.stack.top.position.y = 0 }
    for (const st of S.cable.cc.stacks) st.top.position.y = 0;
    if (athlete) athlete.setDumbbell(null);
    gear.ex = null; gear.parts = {};
    restGear();
  }
  function restGear() {
    // lat bar and row handle hang from their cables when nobody is using them
    for (const id of ['lat', 'row']) {
      const m = S[id].m, obj = id === 'lat' ? m.bar : m.handle;
      if (gear.ex && gear.ex.st === id) continue;
      if (id === 'lat') obj.position.set(0, 1.85, -0.12); else obj.position.set(0, 0.42, -0.62);
      obj.rotation.set(0, 0, 0);
      m.cable.userData.set(m.pulley, obj.position);
    }
  }
  restGear();
  const q0 = new THREE.Quaternion();
  function updateGear(p) {
    const ex = gear.ex; if (!ex) return;
    athlete.handW('L', wL); athlete.handW('R', wR); mid.copy(wL).add(wR).multiplyScalar(0.5);
    const st = S[ex.st], P = gear.parts;
    if (ex.gear === 'bar') {
      const b = st.bar; b.position.copy(st.obj.worldToLocal(pw.copy(mid)));
      if (ex.st === 'dead') b.position.y = Math.max(0.225, b.position.y);
      b.rotation.set(0, 0, 0);
    }
    if (ex.gear === 'ez' || ex.gear === 'barLo') { P.obj.position.copy(mid); P.obj.quaternion.copy(athlete.root.quaternion); P.obj.position.y -= 0.005 }
    if (ex.gear === 'lat' || ex.gear === 'row') {
      const m = st.m, obj = ex.gear === 'lat' ? m.bar : m.handle;
      obj.position.copy(st.obj.worldToLocal(pw.copy(mid))); if (ex.gear === 'row') obj.position.y -= 0.02; else obj.position.y += 0.03;
      m.cable.userData.set(m.pulley, obj.position);
      m.stack.top.position.y = clamp(p, 0, 1) * (ex.gear === 'lat' ? 0.42 : 0.38);
    }
    if (ex.gear === 'cableFly') {
      const cc = st.cc;
      [wL, wR].forEach((w, i) => {
        P.h[i].position.copy(w); P.h[i].quaternion.copy(athlete.root.quaternion);
        const pul = st.obj.localToWorld(pw.copy(cc.pulleyHi[i]));
        P.c[i].userData.set(pul, w);
        cc.stacks[i].top.position.y = clamp(p, 0, 1) * 0.3;
      });
    }
    if (ex.gear === 'ropeHi' || ex.gear === 'ropeMid' || ex.gear === 'barLo') {
      const cc = st.cc, pul = st.obj.localToWorld(pw.copy(ex.gear === 'barLo' ? cc.pulleyMidLo : cc.pulleyMid));
      if (ex.gear !== 'barLo') { P.obj.position.copy(mid); P.obj.position.y += ex.gear === 'ropeMid' ? 0.28 : 0; P.obj.quaternion.copy(athlete.root.quaternion); if (ex.gear === 'ropeHi') P.obj.rotateX(Math.PI / 2) }
      P.c[0].userData.set(pul, ex.gear === 'ropeHi' ? mid : P.obj.position);
      for (const s of cc.stacks) s.top.position.y = 0;
      cc.stacks[1].top.position.y = clamp(ex.gear === 'ropeMid' ? p : p, 0, 1) * 0.3;
    }
  }
  function pose(ex, p, o) {
    if (ex.f === 'run') { athlete.walk({ dt: o.dt, speed: o.speed || 0 }); return }
    athlete.setPose(poseFor(ex, p, { fem: athlete.fem, shake: o.shake || 0, t: o.t || 0 }));
    athlete.root.updateMatrixWorld(true);
    updateGear(p);
  }

  // ---------- camera: views given in the athlete's space; smooth moves and cuts; drag to look around
  const cam = { pos: new THREE.Vector3(0, 2, 6), look: new THREE.Vector3(), tp: new THREE.Vector3(), tl: new THREE.Vector3(), yaw: 0, pitch: 0, mode: 'view', view: null, k: 4 };
  function camView(view, cut = false, root = athlete.root) {
    cam.view = view; cam.mode = 'view'; cam.root = root;
    root.updateMatrixWorld(true);
    cam.tp.fromArray(view[0]).applyMatrix4(root.matrixWorld); cam.tl.fromArray(view[1]).applyMatrix4(root.matrixWorld);
    pullBack();
    if (cut) { cam.pos.copy(cam.tp); cam.look.copy(cam.tl); cam.yaw = cam.pitch = 0 }
  }
  // follow from behind; track = keep swinging round behind the athlete (auto walking), otherwise the
  // camera keeps its own direction and only turns when you drag
  function camFollow(track = false) {
    cam.mode = 'follow'; cam.track = track; cam.yaw = 0;
    fw.set(0, 0, -1).applyQuaternion(athlete.root.quaternion); cam.fyaw = Math.atan2(fw.x, fw.z) + Math.PI;
  }
  const fw = new THREE.Vector3(), off = new THREE.Vector3();
  // tall (portrait) screens: step the camera back so the whole lift fits
  const far = () => camera.aspect < 0.8 ? 1.75 : camera.aspect < 1.2 ? 1.3 : 1;
  function pullBack() { const k = far(); if (k !== 1) cam.tp.sub(cam.tl).multiplyScalar(k).add(cam.tl) }
  function camUpdate(dt) {
    if (cam.mode === 'follow') {
      const r = athlete.root;
      if (cam.track) { fw.set(0, 0, -1).applyQuaternion(r.quaternion); const want = Math.atan2(fw.x, fw.z) + Math.PI; let d = want - cam.fyaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.fyaw += d * Math.min(1, dt * 1.6) }
      const ang = cam.fyaw + cam.yaw;
      cam.tp.set(r.position.x + Math.sin(ang) * 3.4, 2.25 + cam.pitch * 1.5, r.position.z + Math.cos(ang) * 3.4);
      cam.tl.set(r.position.x - Math.sin(ang) * 1.2, 1.15, r.position.z - Math.cos(ang) * 1.2);
    } else if (cam.mode === 'view' && cam.view) {
      cam.root.updateMatrixWorld(true);
      cam.tp.fromArray(cam.view[0]).applyMatrix4(cam.root.matrixWorld); cam.tl.fromArray(cam.view[1]).applyMatrix4(cam.root.matrixWorld);
      if (cam.yaw || cam.pitch) {
        off.subVectors(cam.tp, cam.tl); const r = Math.hypot(off.x, off.z), a = Math.atan2(off.x, off.z) + cam.yaw;
        cam.tp.set(cam.tl.x + Math.sin(a) * r, cam.tp.y + cam.pitch * 1.6, cam.tl.z + Math.cos(a) * r);
      }
      pullBack();
    }
    const k = 1 - Math.exp(-dt * cam.k);
    cam.pos.lerp(cam.tp, k); cam.look.lerp(cam.tl, k);
    cam.pos.x = clamp(cam.pos.x, ROOM.x0 + 0.3, ROOM.x1 - 0.3); cam.pos.z = clamp(cam.pos.z, ROOM.z0 + 0.3, ROOM.z1 - 0.3); cam.pos.y = clamp(cam.pos.y, 0.3, ROOM.h - 0.4);
    camera.position.copy(cam.pos); camera.lookAt(cam.look);
  }

  let fadeT = 0, fadeDir = 0;
  function fade(v) { grade.uniforms.uFade.value = clamp(v, 0, 1) }
  function render() { composer.render() }

  const api = { renderer, scene, camera, composer, gym, S, Q, makePlayer, placeAt, setGear, clearGear, pose, updateGear, camView, camFollow, camUpdate, cam, render, fade, gearG, EX, athlete: null };
  return api;
}
