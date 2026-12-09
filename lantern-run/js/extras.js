// Power-ups, hidden relics, brazier doors and cave-ins: the challenges between the hazards.
import * as THREE from 'three';
import { dotTexture } from './textures.js';
import { makeFlame } from './fx.js';

export const PW = {
  glass: { name: 'Glass chimney', tip: 'Wind cannot touch your flame', secs: 18, col: 0x8fd0ff },
  wax: { name: 'Beeswax', tip: 'Fresh candle, brighter light', secs: 20, col: 0xffcc55 },
  flint: { name: 'Flint', tip: 'Relights your flame once if it dies', secs: 0, col: 0xff8a3a },
  fireflies: { name: 'Fireflies', tip: 'Moths keep away, the way ahead glows', secs: 25, col: 0xb8ff6a },
};

function pageTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 166; const g = c.getContext('2d');
  g.fillStyle = '#e9dcbc'; g.fillRect(0, 0, 128, 166); g.fillStyle = 'rgba(120,90,50,.25)'; g.fillRect(0, 0, 128, 6);
  g.strokeStyle = 'rgba(40,40,90,.65)'; g.lineWidth = 1.4;
  for (let y = 22; y < 156; y += 11) { g.beginPath(); let x = 10; g.moveTo(x, y); while (x < 116) { x += 4 + Math.random() * 6; g.lineTo(x, y + (Math.random() - .5) * 2.5) } g.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let _dot; const dot = () => _dot || (_dot = dotTexture(64));
const halo = (col, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), color: col, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); s.scale.setScalar(size); return s };
const glassMat = () => new THREE.MeshPhysicalMaterial({ color: 0xe6f6ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.28, side: THREE.DoubleSide, emissive: 0x2a5a80, emissiveIntensity: 0.25, depthWrite: false });

function pickupMesh(type, mats) {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0xb58a3c, metalness: 1, roughness: 0.35 });
  if (type === 'glass') {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.17, 28, 1, true), glassMat()); g.add(c);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.006, 8, 28), brass); r.rotation.x = Math.PI / 2; r.position.y = -0.085; g.add(r);
  } else if (type === 'wax') {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.065, 0.08), new THREE.MeshStandardMaterial({ color: 0xe8a22a, roughness: 0.45, emissive: 0x7a4200, emissiveIntensity: 0.5 })); g.add(b);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 16), mats.wax); c.position.set(0.02, 0.08, 0); g.add(c);
  } else if (type === 'flint') {
    const st = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: 0.4, metalness: 0.3 })); st.scale.set(1.3, 0.8, 1); g.add(st);
    const st2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.03), brass); st2.position.set(0, 0.05, 0.02); st2.rotation.z = 0.4; g.add(st2);
    for (let i = 0; i < 5; i++) { const s = halo(0xffa040, 0.03); s.userData.spark = i; g.add(s) }
  } else {
    const j = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.13, 24, 1, true), glassMat()); g.add(j);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.015, 24), brass); lid.position.y = 0.072; g.add(lid);
    for (let i = 0; i < 7; i++) { const s = halo(0xc8ff70, 0.035); s.userData.fly = i; g.add(s) }
  }
  g.add(halo(PW[type].col, 0.5));
  return g;
}

export function makeExtras(x) {
  const { scene, cave, L, mats, sfx, msg, buzz, G } = x;
  const root = new THREE.Group(); scene.add(root);
  const fr = {};
  const at = (s, lat, h) => { cave.frame(s, fr); const p = fr.pos.clone().addScaledVector(fr.right, lat); p.y += cave.floorAt(s, lat) + h; return p };
  const reach = (s, lat) => Math.sign(lat) * Math.min(Math.abs(lat), cave.halfW(s) * 0.55);

  // pickups
  const pickups = (L.pickups || []).map(p => { const lat = reach(p.s, p.lat), m = pickupMesh(p.type, mats); m.position.copy(at(p.s, lat, 0.55)); root.add(m); return { ...p, lat, m, taken: false, y0: m.position.y } });
  // relics
  const relicGeo = new THREE.PlaneGeometry(0.1, 0.13, 6, 1); { const a = relicGeo.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 22) * 0.008) } relicGeo.computeVertexNormals();
  const relicMat = new THREE.MeshStandardMaterial({ map: pageTex(), color: 0xffffff, emissive: 0xb89a6a, emissiveIntensity: 0.55, roughness: 0.9, side: THREE.DoubleSide });
  const relics = (L.relics || []).map(r => { const lat = reach(r.s, r.lat), g = new THREE.Group(); const m = new THREE.Mesh(relicGeo, relicMat); m.rotation.x = -0.3; g.add(m); g.add(halo(0xc9a8ff, 0.4)); g.position.copy(at(r.s, lat, 0.3)); root.add(g); return { ...r, lat, g, y0: g.position.y } });
  G.relics = G.relics || 0;

  // brazier door
  let door = null;
  if (L.door) {
    const D = L.door; cave.frame(D.s, fr);
    const W = cave.halfW(D.s) * 2 + 1.4, H = 5;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.45, 12, 10, 1), mats.rockSmall);
    { const a = slab.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const z = a.getZ(i); if (z > 0.2 || z < -0.2) a.setZ(i, z + (Math.sin(a.getX(i) * 7) * Math.cos(a.getY(i) * 5)) * 0.04) } slab.geometry.computeVertexNormals() }
    slab.castShadow = slab.receiveShadow = true;
    const dg = new THREE.Group(); dg.position.copy(fr.pos); dg.position.y += H / 2 - 0.1; dg.rotation.y = Math.atan2(fr.tan.x, fr.tan.z); dg.add(slab); root.add(dg);
    // glowing rune ring on the door that fills as braziers are lit
    const rune = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.38, 48, 1, 0, Math.PI * 2), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.15, toneMapped: false })); rune.position.set(0, 1.55 - H / 2 + 0.1, 0.24); slab.add(rune);
    const runeR = rune.clone(); runeR.rotation.y = Math.PI; runeR.position.z = -0.24; slab.add(runeR);
    const iron = new THREE.MeshStandardMaterial({ color: 0x2a2420, metalness: 0.8, roughness: 0.55 });
    const braziers = D.braziers.map(b => {
      const lat = Math.sign(b.lat) * (cave.halfW(b.s) * 0.55 + 0.3), g = new THREE.Group(); g.position.copy(at(b.s, lat, 0));
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.9, 10), mats.rockSmall); ped.position.y = 0.45; ped.castShadow = ped.receiveShadow = true; g.add(ped);
      const bowl = new THREE.Mesh(new THREE.LatheGeometry([[0.02, 0], [0.2, 0.06], [0.24, 0.16], [0.22, 0.16], [0.17, 0.08], [0.02, 0.04]].map(p => new THREE.Vector2(p[0], p[1])), 20), iron); bowl.position.y = 0.88; bowl.castShadow = true; g.add(bowl);
      const coal = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16), new THREE.MeshStandardMaterial({ color: 0x1a120c, emissive: 0xff3a08, emissiveIntensity: 0 })); coal.rotation.x = -Math.PI / 2; coal.position.y = 1.0; g.add(coal);
      const fl = makeFlame(2.6); fl.position.y = 1.0; fl.visible = false; g.add(fl);
      const light = new THREE.PointLight(0xff8a3a, 0, 7, 1.7); light.position.y = 1.5; g.add(light);
      root.add(g);
      return { s: b.s, lat, g, fl, light, coal, prog: 0, lit: false };
    });
    door = { s: D.s, dg, slab, rune, runeR, braziers, open: 0, H };
  }

  // cave-in
  const ci = L.cavein ? { ...L.cavein, active: false, done: false, front: 0, t: 0, rocks: [] } : null;
  const rockPool = [];
  if (ci) for (let i = 0; i < 80; i++) { const m = new THREE.Mesh(cave.pebble, mats.rockSmall); m.visible = false; m.castShadow = true; root.add(m); rockPool.push({ m, v: 0, on: false, fy: 0 }) }
  let poolI = 0;

  // fireflies that travel with you
  const flyGeo = new THREE.BufferGeometry(), flyN = 24, flyP = new Float32Array(flyN * 3); flyGeo.setAttribute('position', new THREE.BufferAttribute(flyP, 3));
  const flies = new THREE.Points(flyGeo, new THREE.PointsMaterial({ map: dot(), color: 0xc8ff70, size: 0.06, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  flies.frustumCulled = false; flies.visible = false; root.add(flies);
  const flyLight = new THREE.PointLight(0xa8ff60, 0, 7, 1.6); root.add(flyLight);

  // the chimney you can wear
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.11, 24, 1, true), glassMat()); chimney.visible = false; x.candle.add(chimney);

  const api = {
    flint: 0, glass: 0, bright: 0, flies: 0, shake: 0, hint: '',
    pwList() { const a = []; if (api.glass > 0) a.push(`${PW.glass.name} ${Math.ceil(api.glass)}s`); if (api.bright > 0) a.push(`${PW.wax.name} ${Math.ceil(api.bright)}s`); if (api.flies > 0) a.push(`${PW.fireflies.name} ${Math.ceil(api.flies)}s`); if (api.flint > 0) a.push(`${PW.flint.name} ×${api.flint}`); return a },
    targets() {
      const out = [];
      for (const p of pickups) if (!p.taken && !p.pull && p.s - G.s > 2 && p.s - G.s < 16) out.push({ pos: p.m.position, label: PW[p.type].name, col: '#' + PW[p.type].col.toString(16).padStart(6, '0'), lat: p.lat });
      for (const r of relics) if (!r.taken && !r.pull && r.s - G.s > 2 && r.s - G.s < 14) out.push({ pos: r.g.position, label: "Kabir's note", col: '#b49cff', lat: r.lat });
      return out;
    },
    marks() { return [...(door ? [{ s: door.s, kind: 'door' }] : []), ...(ci ? [{ s: ci.s0, s1: ci.s1, kind: 'cavein' }] : [])] },
    blockS() { return door && door.open < 0.6 ? door.s - 0.75 : Infinity },
    reset(fromS, fresh) {
      api.glass = api.bright = api.flies = 0; api.shake = 0; if (fresh) { api.flint = 1; G.relics = 0; relics.forEach(r => { r.taken = false; r.pull = 0; r.g.visible = true; r.g.scale.setScalar(1); r.g.position.copy(at(r.s, r.lat, 0.3)) }) }
      pickups.forEach(p => { if (fresh || (p.s > fromS && p.taken)) { p.taken = false; p.pull = 0; p.m.visible = true; p.m.scale.setScalar(1); p.m.position.copy(at(p.s, p.lat, 0.55)) } });
      if (door && fresh) { door.open = 0; door.braziers.forEach(b => { b.lit = false; b.prog = 0; b.fl.visible = false; b.light.intensity = 0; b.coal.material.emissiveIntensity = 0 }) }
      if (ci) { if (fresh || !ci.done) { ci.active = false; ci.done = fresh ? false : ci.done; ci.t = 0 } rockPool.forEach(r => { r.on = false; r.m.visible = false }) }
    },
    // returns extra jolt from a shaking roof
    update(dt, T, inp, playing) {
      api.hint = ''; api.dir = 0; api.lvl = 'info';
      api.glass = Math.max(0, api.glass - dt); api.bright = Math.max(0, api.bright - dt); api.flies = Math.max(0, api.flies - dt);
      if (!playing) return 0;
      // pick things up
      for (const p of pickups) {
        if (p.taken) continue;
        // anything you pass within a couple of metres floats to your candle
        if (!p.pull && p.s - G.s > -0.5 && p.s - G.s < 3 && Math.abs(p.lat - G.lat) < 2.2) { p.pull = 0.001; sfx.whoosh && sfx.whoosh() }
        if (!p.pull || p.pull < 1) continue;
        p.taken = true; p.m.visible = false; sfx.pickup(); buzz(0, [20, 30, 40]); x.flare && x.flare();
        if (p.type === 'glass') api.glass = PW.glass.secs; else if (p.type === 'wax') { api.bright = PW.wax.secs; G.wax = G.waxMax; G.f = 1 } else if (p.type === 'flint') api.flint = Math.min(2, api.flint + 1); else api.flies = PW.fireflies.secs;
        msg(PW[p.type].name, PW[p.type].tip, 2200);
      }
      relics.forEach((r, i) => {
        if (r.taken) return;
        if (!r.pull && r.s - G.s > -0.5 && r.s - G.s < 2.5 && Math.abs(r.lat - G.lat) < 1.7) r.pull = 0.001;
        if (!r.pull || r.pull < 1) return;
        r.taken = true; r.g.visible = false; G.relics++; sfx.relic(); buzz(0, [15, 20, 15]); x.onRelic ? x.onRelic(i, G.relics, relics.length) : msg('Relic found', `${G.relics} of ${relics.length}`, 1800);
      });
      // braziers & door
      let extra = 0;
      if (door) {
        const lit = door.braziers.filter(b => b.lit).length;
        for (const b of door.braziers) {
          if (b.lit) continue;
          const near = Math.abs(b.s - G.s) < 1.1 && Math.abs(b.lat - G.lat) < 0.95;
          if (near) {
            const ok = G.f > 0.25 && inp.jolt < 0.6 && Math.abs(inp.fwd) < 0.25;
            b.prog = Math.min(1, b.prog + (ok ? dt / 1.4 : -dt * 0.5)); b.prog = Math.max(0, b.prog);
            api.hint = G.f <= 0.25 ? 'Flame too weak · hold still a moment first' : `Hold still to light the brazier · ${Math.round(b.prog * 100)}%`;
            b.coal.material.emissiveIntensity = b.prog * 0.8;
            if (b.prog >= 1) { b.lit = true; b.fl.visible = true; sfx.light(); buzz(0, [30, 30, 60]); const n = lit + 1; msg(n === door.braziers.length ? 'The door is opening' : 'Brazier lit', n === door.braziers.length ? 'Stone grinds against stone…' : `${n} of ${door.braziers.length}`, 2000); if (n === door.braziers.length) sfx.door() }
          } else if (b.prog > 0 && b.prog < 1) b.prog = Math.max(0, b.prog - dt * 0.3);
        }
        if (!api.hint && door.open < 0.6 && G.s > door.s - 9) {
          const nb = door.braziers.filter(b => !b.lit).sort((a, b) => Math.abs(a.s - G.s) - Math.abs(b.s - G.s))[0];
          api.hint = nb ? `Sealed door · walk up to each fire bowl and hold still (${lit}/${door.braziers.length} lit)` : 'The door is opening…';
          if (nb) api.dir = nb.lat > G.lat + 0.3 ? 1 : nb.lat < G.lat - 0.3 ? -1 : 0;
        }
        if (lit === door.braziers.length) door.open = Math.min(1, door.open + dt / 3);
      }
      // cave-in
      if (ci && !ci.done) {
        if (!ci.active && G.s > ci.s0) { ci.active = true; ci.front = ci.s0 - 6; ci.t = 0; sfx.rumble(1); msg('The roof is giving way!', 'Keep moving, but keep the flame steady.', 2400); buzz(0, [300, 80, 300]); buzz(1, [300, 80, 300]) }
        if (ci.active) {
          ci.t += dt; ci.front += ci.speed * 0.8 * dt * Math.min(1, 0.4 + ci.t * 0.25);
          const gap = G.s - ci.front; api.shake = Math.max(0, Math.min(1, 1 - gap / 7));
          extra = api.shake > 0.45 ? 0.6 + api.shake * 0.7 : 0.3;
          api.hint = gap < 3 ? 'Keep walking! The roof is right behind you' : 'Cave-in! Keep walking forward'; api.lvl = 'warn';
          if (Math.random() < dt * 18) dropRock(ci.front + Math.random() * 2.5 - 0.5);
          if (Math.random() < dt * 3) dropRock(G.s + 1 + Math.random() * 4, true);
          if (G.s >= ci.s1) { ci.active = false; ci.done = true; api.shake = 0; sfx.rumble(0); msg('Out of the collapse', 'The tunnel behind you is gone.', 2000) }
          else if (gap < 0.4) { ci.active = false; sfx.rumble(0); api.shake = 0; x.kill('The roof came down', 'Back to the last wall candle.') }
        }
      } else api.shake = Math.max(0, api.shake - dt);
      return extra;
    },
    visual(dt, T, flameW) {
      for (const it of [...pickups, ...relics]) if (!it.taken && it.pull) { it.pull = Math.min(1, it.pull + dt * 2.2); const o = it.m || it.g; o.position.lerp(flameW, it.pull * it.pull * 0.6 + 0.05); o.scale.setScalar(Math.max(0.3, 1 - it.pull * 0.6)) }
      for (const p of pickups) if (!p.taken && !p.pull) { p.m.position.y = p.y0 + Math.sin(T * 2 + p.s) * 0.04; p.m.rotation.y += dt * 0.8; p.m.children.forEach(c => { if (c.userData.spark != null) { c.position.set(Math.sin(T * 13 + c.userData.spark * 2) * 0.06, 0.05 + Math.abs(Math.sin(T * 9 + c.userData.spark)) * 0.06, Math.cos(T * 11 + c.userData.spark) * 0.06); c.material.opacity = Math.random() } if (c.userData.fly != null) { const k = c.userData.fly; c.position.set(Math.sin(T * 2 + k) * 0.03, Math.sin(T * 3 + k * 2) * 0.05, Math.cos(T * 2.5 + k) * 0.03); c.material.opacity = 0.5 + 0.5 * Math.sin(T * 6 + k) } }) }
      for (const r of relics) if (!r.taken && !r.pull) { r.g.rotation.y += dt * 1.2; r.g.position.y = r.y0 + Math.sin(T * 1.6 + r.s) * 0.03 }
      if (door) {
        const lit = door.braziers.filter(b => b.lit).length;
        door.rune.material.opacity = door.runeR.material.opacity = 0.12 + 0.88 * (lit / door.braziers.length);
        door.dg.children[0].position.y = door.open * (door.H - 0.4) + (door.open > 0 && door.open < 1 ? (Math.random() - 0.5) * 0.02 : 0);
        for (const b of door.braziers) if (b.lit) { b.light.intensity = 1.8 * (0.85 + 0.15 * Math.sin(T * 11 + b.s) * Math.sin(T * 7.3)); b.coal.material.emissiveIntensity = 1.2 }
      }
      for (const r of rockPool) if (r.on) { r.v += 9.8 * dt; r.m.position.y = Math.max(r.fy, r.m.position.y - r.v * dt); r.m.rotation.x += dt * 3; if (r.m.position.y <= r.fy) { r.on = false; if (r.small) r.m.visible = false } }
      chimney.visible = api.glass > 0 && (api.glass > 3 || Math.sin(T * 14) > 0); chimney.position.y = x.flameY() + 0.03;
      flies.visible = api.flies > 0; flyLight.intensity = api.flies > 0 ? 1.2 * Math.min(1, api.flies / 2) : 0;
      if (flies.visible) {
        cave.frame(G.s + 1.6, fr); const c = fr.pos.clone().addScaledVector(fr.right, G.lat); c.y += 1.6; flyLight.position.copy(c);
        for (let i = 0; i < flyN; i++) { const a = T * (0.6 + (i % 5) * 0.13) + i * 2.4; flyP.set([c.x + Math.sin(a) * (0.6 + (i % 3) * 0.3), c.y + Math.sin(a * 1.7 + i) * 0.4, c.z + Math.cos(a * 0.9) * (0.6 + (i % 4) * 0.25)], i * 3) }
        flyGeo.attributes.position.needsUpdate = true; flies.material.opacity = 0.7 + 0.3 * Math.sin(T * 8);
      }
    },
    dispose() { scene.remove(root); chimney.parent && chimney.parent.remove(chimney) },
  };
  function dropRock(s, small) {
    const r = rockPool[poolI++ % rockPool.length], lat = (Math.random() * 2 - 1) * cave.halfW(s) * 0.6;
    const p = at(s, lat, 0); r.fy = p.y + 0.05; r.m.position.copy(p); r.m.position.y = p.y + cave.ceilingAt(s, lat) - 0.2;
    const sc = small ? 0.04 + Math.random() * 0.06 : 0.15 + Math.random() * 0.35; r.m.scale.setScalar(sc); r.small = small;
    r.v = 0; r.on = true; r.m.visible = true;
  }
  return api;
}
