// Builds the whole underwater world and keeps it moving with the diver.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U, makeBackground, makeEnv } from './uw.js?v=4';
import { Reef, makeMaterials, makeProtos, pathX, pathY, floorH, zoneW, zoneAt, CHUNK } from './world.js?v=4';
import { School, makeWhale, makeManta, makeTurtle, makeJelly, makeJellyMat } from './creatures.js?v=4';
import { makeRays, makeSurface, makeSnow, makeBubbles, LensShader } from './fx.js?v=4';
import { rng, lerp, clamp } from './noise.js?v=4';

export function makeWorld(container, Q) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  let pr = Math.min(devicePixelRatio, Q === 2 ? 1.75 : Q === 1 ? 1.25 : 1);
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.08, 400);
  scene.add(makeBackground());
  scene.add(makeSurface());
  const env = makeEnv(renderer);

  const sun = new THREE.DirectionalLight(0xdff6ff, 2.2); sun.position.copy(U.uSunDir.value).multiplyScalar(50);
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0x7fd4e6, 0x0b2a2a, 1.1); scene.add(hemi);

  const mats = makeMaterials(env), protos = makeProtos(Q);
  const reef = new Reef(scene, mats, protos, Q);

  // sea life
  const life = { schools: [], reefFish: [], whales: [], mantas: [], turtles: [], jellies: [] };
  const R = rng(99);
  const schoolN = Q === 0 ? 140 : Q === 1 ? 240 : 360;
  life.schools.push(new School(scene, 'sardine', schoolN, env, 'school', 1));
  life.schools.push(new School(scene, 'snapper', Q === 0 ? 24 : 40, env, 'school', 2));
  const reefSp = ['bluetang', 'yellowtang', 'butterfly', 'clown', 'parrot', 'bluetang', 'yellowtang', 'butterfly'];
  const reefN = { bluetang: 9, yellowtang: 10, butterfly: 6, clown: 5, parrot: 3 };
  reefSp.forEach((s, i) => life.reefFish.push(new School(scene, s, Math.round(reefN[s] * (Q === 0 ? 0.7 : 1)), env, 'reef', 10 + i)));
  const whale = makeWhale(env); scene.add(whale); life.whales.push({ m: whale, active: false, t: 0 });
  const manta = makeManta(env); scene.add(manta); life.mantas.push({ m: manta, t: 0 });
  const turtle = makeTurtle(env); scene.add(turtle); life.turtles.push({ m: turtle, t: 0 });
  const jmats = [makeJellyMat(0x9fd8ff), makeJellyMat(0xff9fe0), makeJellyMat(0xb8a0ff)];
  for (let i = 0; i < (Q === 0 ? 8 : 14); i++) { const j = makeJelly(jmats[i % 3], i + 3); scene.add(j); life.jellies.push({ m: j, mat: jmats[i % 3], ph: R() * 6, p: new THREE.Vector3(), alive: false }) }

  const rays = makeRays(Q === 0 ? 22 : 40); scene.add(rays);
  const snow = makeSnow(Q === 0 ? 1200 : 2600); scene.add(snow);
  const bubbles = makeBubbles(); scene.add(bubbles);

  // post
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.6, 0.62);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const lens = new ShaderPass(LensShader); composer.addPass(lens);

  function resize() {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
    lens.uniforms.uAspect.value = innerWidth / innerHeight;
    snow.material.uniforms.uPR.value = pr * innerHeight / 900; bubbles.material.uniforms.uPR.value = pr * innerHeight / 900;
  }
  addEventListener('resize', resize); resize();

  // place recycled life ahead of the diver
  const tmp = new THREE.Vector3();
  function reefSpot(d, side, band = [6, 16]) {
    const z = -d, dx = side * (band[0] + R() * (band[1] - band[0])), x = pathX(z) + dx;
    return tmp.set(x, Math.max(floorH(x, z) + 1.2 + R() * 1.5, pathY(z) - 4), z).clone();
  }
  function lifeUpdate(dt, t, player) {
    const d = -player.pos.z;
    const night = zoneW(d, 'night'), drop = zoneW(d, 'dropoff'), kelp = zoneW(d, 'kelp');
    // reef fish: keep a few groups spread ahead
    life.reefFish.forEach((s, i) => {
      if (!s.placed || s.anchor.z > player.pos.z + 25) {
        const ahead = s.placed ? 90 + R() * 60 : 15 + i * 14;
        s.place(reefSpot(d + ahead, R() < 0.5 ? -1 : 1, [2.5, 12])); s.placed = true;
      }
      s.mesh.visible = true;
      s.update(dt, t, player);
    });
    // open water schools: drift near the route ahead
    life.schools.forEach((s, i) => {
      if (!s.placed || s.c.z > player.pos.z + 40) {
        const dd = d + (s.placed ? 110 + R() * 60 : 30 + i * 40);
        const z = -dd, x = pathX(z) + (R() - 0.5) * 16;
        s.place(new THREE.Vector3(x, pathY(z) + (R() - 0.3) * 4, z)); s.placed = true;
      }
      s.update(dt, t, player);
    });
    // whale: swims across the route in the drop-off, at a respectful distance
    const w = life.whales[0];
    if (!w.active && drop > 0.6 && t - (w.last || -99) > 25) {
      w.active = true; w.t = 0; w.dir = R() < 0.5 ? -1 : 1; w.z = player.pos.z - 70 - R() * 20;
      w.y = pathY(w.z) - 4 - R() * 6;
    }
    if (w.active) {
      w.t += dt;
      const x0 = pathX(w.z), x = x0 + w.dir * (60 - w.t * 3.2), z = w.z - Math.sin(w.t * 0.05) * 10;
      w.m.position.set(x + 18, w.y + Math.sin(w.t * 0.12) * 2, z);
      w.m.rotation.set(Math.cos(w.t * 0.12) * -0.08, w.dir < 0 ? Math.PI / 2 : -Math.PI / 2, Math.sin(w.t * 0.1) * 0.06);
      w.m.material.userData.shader && (w.m.material.userData.shader.uniforms.uSwim.value = w.t * 1.1);
      w.m.visible = true;
      if (w.t > 40 || w.m.position.z > player.pos.z + 40) { w.active = false; w.last = t }
    } else w.m.visible = false;
    w.m.visible = w.active;
    // manta: glides over the reef, banking slowly
    const m = life.mantas[0];
    if (!m.z || m.z > player.pos.z + 30) { m.z = player.pos.z - 60 - R() * 50; m.side = R() < 0.5 ? -1 : 1; m.t = 0 }
    m.t += dt;
    {
      const z = m.z + m.t * 1.6, x = pathX(z) + m.side * (7 + Math.sin(m.t * 0.2) * 5), y = pathY(z) + 1 + Math.sin(m.t * 0.3) * 1.5;
      m.m.position.set(x, y, z); m.m.rotation.set(-0.05, Math.cos(m.t * 0.2) * 0.35 * m.side, -Math.sin(m.t * 0.2) * 0.25 * m.side);
      const sh = m.m.userData.mat.userData.shader; if (sh) sh.uniforms.uFlap.value = m.t * 1.3;
    }
    // turtle: cruises beside the route
    const tu = life.turtles[0];
    if (!tu.z || tu.z > player.pos.z + 25) { tu.z = player.pos.z - 45 - R() * 40; tu.side = R() < 0.5 ? -1 : 1; tu.t = 0 }
    tu.t += dt;
    {
      const z = tu.z - tu.t * 0.6, x = pathX(z) + tu.side * 5, y = pathY(z) - 1.5 + Math.sin(tu.t * 0.4) * 0.8;
      tu.m.position.set(x, y, z); tu.m.rotation.set(Math.sin(tu.t * 0.4) * 0.08, Math.PI + tu.side * 0.4, 0);
      tu.m.userData.flip(tu.t * 1.4);
    }
    // jellies: drift in the water column (more at night)
    life.jellies.forEach((j, i) => {
      if (!j.alive || j.p.z > player.pos.z + 15) {
        const z = player.pos.z - 40 - R() * 90, x = pathX(z) + (R() - 0.5) * 18;
        j.p.set(x, pathY(z) + (R() - 0.5) * 5, z); j.alive = true;
      }
      j.ph += dt * 1.6;
      j.m.position.set(j.p.x + Math.sin(t * 0.2 + i) * 0.5, j.p.y + Math.sin(j.ph) * 0.15, j.p.z);
      j.m.rotation.set(Math.sin(t * 0.3 + i) * 0.15, 0, Math.cos(t * 0.25 + i) * 0.15);
    });
    jmats.forEach((m, i) => m.uniforms.uPulse.value = t * 1.6 + i);
  }

  // per-zone water: brighter in the garden, deep blue at the drop-off, dark with glow at night
  const cUp = new THREE.Color(), cMid = new THREE.Color(), cDeep = new THREE.Color();
  function zoneLook(d) {
    const night = zoneW(d, 'night'), drop = zoneW(d, 'dropoff'), kelp = zoneW(d, 'kelp');
    cUp.setRGB(0.10, 0.46, 0.58); cMid.setRGB(0.014, 0.16, 0.27); cDeep.setRGB(0.001, 0.018, 0.05);
    cUp.lerp(new THREE.Color(0.10, 0.42, 0.40), kelp * 0.7); cMid.lerp(new THREE.Color(0.02, 0.15, 0.17), kelp * 0.7);
    cUp.lerp(new THREE.Color(0.05, 0.32, 0.6), drop * 0.6); cMid.lerp(new THREE.Color(0.005, 0.09, 0.26), drop * 0.7); cDeep.lerp(new THREE.Color(0.0, 0.006, 0.03), drop);
    cUp.lerp(new THREE.Color(0.02, 0.05, 0.12), night); cMid.lerp(new THREE.Color(0.002, 0.012, 0.035), night); cDeep.lerp(new THREE.Color(0.0, 0.002, 0.008), night);
    U.uWaterUp.value.copy(cUp); U.uWaterMid.value.copy(cMid); U.uWaterDeep.value.copy(cDeep);
    U.uSunCol.value.setRGB(1, 0.97, 0.88).lerp(new THREE.Color(0.25, 0.35, 0.6), night);
    sun.intensity = lerp(2.2, 0.25, night); hemi.intensity = lerp(1.1, 0.15, night);
    U.uCaustic.value = lerp(1, 0.08, night) * (1 - kelp * 0.3);
    U.uGlow.value = 1 + night * 1.3;
    rays.material.uniforms.uStr.value = (1 - night * 0.92) * (1 + kelp * 0.4);
    snow.material.uniforms.uNightSpark.value = night;
    bloom.strength = 0.5 + night * 0.15;
    renderer.toneMappingExposure = 1.15 + night * 0.15;
  }

  const world = {
    renderer, scene, camera, composer, lens, bloom, reef, life, bubbles, U, env,
    get pr() { return pr },
    setPR(v) { pr = v; renderer.setPixelRatio(pr); composer.setPixelRatio(pr); resize() },
    update(dt, t, player) {
      U.uTime.value = t; lens.uniforms.uTime.value = t;
      reef.update(player.pos.z);
      zoneLook(-player.pos.z);
      rays.material.uniforms.uCam.value.copy(camera.position);
      lifeUpdate(dt, t, player);
      bubbles.userData.update(dt, t);
      sun.target.position.copy(player.pos); sun.position.copy(player.pos).addScaledVector(U.uSunDir.value, 50);
    },
    render() { composer.render() },
    // after a jump along the route (story dives start at different spots): re-place all life
    resetLife(t, whaleSoon) {
      life.reefFish.forEach(s => s.placed = false); life.schools.forEach(s => s.placed = false);
      life.jellies.forEach(j => j.alive = false);
      life.mantas[0].z = 0; life.turtles[0].z = 0;
      const w = life.whales[0]; w.active = false; w.m.visible = false; w.last = whaleSoon ? t - 22 : t;
    },
  };
  return world;
}
