// Creatures to dodge: bat swarms that fly down the tunnel at head height, and rats that run along the floor.
// Both come in a lane; step sideways out of it.
import * as THREE from 'three';
import { dotTexture } from './textures.js';

let batGeo, wingGeo, ratParts;
function batMesh(mat) {
  if (!batGeo) {
    batGeo = new THREE.SphereGeometry(0.028, 8, 6); batGeo.scale(0.8, 0.7, 1.4);
    // a bat wing: a scalloped membrane from the shoulder out to three finger tips
    const s = new THREE.Shape(); s.moveTo(0, 0.01); s.lineTo(0.06, 0.04); s.lineTo(0.13, 0.03); s.quadraticCurveTo(0.1, 0.0, 0.12, -0.03); s.quadraticCurveTo(0.08, -0.02, 0.08, -0.05); s.quadraticCurveTo(0.05, -0.03, 0.03, -0.05); s.lineTo(0, -0.02); s.closePath();
    wingGeo = new THREE.ShapeGeometry(s); wingGeo.rotateX(-Math.PI / 2);
  }
  const g = new THREE.Group(); g.add(new THREE.Mesh(batGeo, mat));
  const L = new THREE.Mesh(wingGeo, mat), R = new THREE.Mesh(wingGeo, mat); R.scale.x = -1;
  for (const w of [L, R]) { w.castShadow = true; g.add(w) }
  g.userData = { L, R, ph: Math.random() * 6 };
  return g;
}
function ratMesh(fur, eyeMat) {
  if (!ratParts) {
    const body = new THREE.CapsuleGeometry(0.035, 0.09, 4, 10); body.rotateX(Math.PI / 2);
    const head = new THREE.ConeGeometry(0.03, 0.07, 10); head.rotateX(Math.PI / 2); head.translate(0, 0.005, 0.085);
    const tail = new THREE.CylinderGeometry(0.004, 0.007, 0.16, 5); tail.rotateX(Math.PI / 2 - 0.15); tail.translate(0, -0.01, -0.13);
    ratParts = { body, head, tail };
  }
  const g = new THREE.Group();
  for (const k of ['body', 'head', 'tail']) { const m = new THREE.Mesh(ratParts[k], fur); m.castShadow = true; g.add(m) }
  for (const sx of [-1, 1]) { const e = new THREE.Sprite(eyeMat); e.scale.setScalar(0.03); e.position.set(sx * 0.016, 0.022, 0.095); g.add(e) }
  g.userData = { ph: Math.random() * 6 };
  return g;
}

export function makeCritters(x) {
  const { scene, cave, L, G, sfx, msg, buzz } = x;
  const root = new THREE.Group(); scene.add(root);
  const batMat = new THREE.MeshStandardMaterial({ color: 0x1c1614, roughness: 0.85, side: THREE.DoubleSide });
  const fur = new THREE.MeshStandardMaterial({ color: 0x4a3e35, roughness: 1 });
  const eyeMat = new THREE.SpriteMaterial({ map: dotTexture(32), color: 0xd8ff7a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const fr = {};
  const evs = [
    ...(L.bats || []).map(b => ({ kind: 'bat', ...b, n: b.n || 18, speed: 5.5, range: 19, w: 0.7 })),
    ...(L.rats || []).map(r => ({ kind: 'rat', ...r, n: r.n || 4, speed: 3.2, range: 14, w: 0.5 })),
  ].map(e => ({ ...e, state: 'wait', z: 0, mobs: [] }));
  for (const e of evs) for (let i = 0; i < e.n; i++) {
    const m = e.kind === 'bat' ? batMesh(batMat) : ratMesh(fur, eyeMat); m.visible = false; root.add(m);
    e.mobs.push({ m, dl: (Math.random() - 0.5) * (e.kind === 'bat' ? 0.7 : 0.45), dy: e.kind === 'bat' ? (Math.random() - 0.5) * 0.5 : 0, ds: e.kind === 'bat' ? Math.random() * 3 : i * 0.7 + Math.random() * 0.3 });
  }
  const api = {
    hint: '',
    reset(fromS, fresh) { for (const e of evs) if (fresh || e.s > fromS - 1) { e.state = 'wait'; e.mobs.forEach(o => o.m.visible = false) } },
    update(dt, T, playing) {
      api.hint = ''; api.dir = 0;
      for (const e of evs) {
        if (e.state === 'wait' && playing && G.s > e.s - e.range && G.s < e.s) {
          e.state = 'go'; e.z = e.s; e.hit = false;
          if (e.kind === 'bat') sfx.screech(); else sfx.squeak();
          buzz(0, e.kind === 'bat' ? [40, 30, 40, 30, 40] : [25, 25, 25]);
        }
        if (e.state !== 'go') continue;
        e.z -= e.speed * dt;
        const meet = G.s + 0.4;
        if (e.z > meet) {
          const side = e.lat > 0.2 ? 'left' : e.lat < -0.2 ? 'right' : (G.lat >= 0 ? 'right' : 'left');
          if (e.z - meet < e.speed * 3) { const inLane = Math.abs(G.lat - e.lat) < e.w; api.hint = inLane ? `${e.kind === 'bat' ? 'Bats' : 'Rats'} coming · step ${side}` : `${e.kind === 'bat' ? 'Bats' : 'Rats'} coming · you're clear, stay there`; api.dir = inLane ? (side === 'left' ? -1 : 1) : 0; api.safe = !inLane }
          api.lane = e.lat;
        }
        if (!e.hit && e.z <= meet && e.z > meet - e.speed * dt * 1.5 - 0.3) {
          e.hit = true;
          if (playing && Math.abs(G.lat - e.lat) < e.w) {
            if (e.kind === 'bat') { G.f = Math.max(0.05, G.f - 0.35); sfx.gutter(); msg('Bats hit the flame', 'Next time, step the way the arrow shows.', 2200) }
            else { G.f = Math.max(0.05, G.f - 0.25); x.stumble(); msg('Rats ran over your feet', 'Next time, step the way the arrow shows.', 2200) }
            buzz(0, [120, 40, 120]);
          } else { sfx.whoosh() }
        }
        if (e.z < G.s - 12) { e.state = 'done'; e.mobs.forEach(o => o.m.visible = false) }
      }
    },
    visual(dt, T) {
      for (const e of evs) {
        if (e.state !== 'go') continue;
        for (const o of e.mobs) {
          const s = e.z + o.ds; cave.frame(s, fr);
          const lat = e.lat + o.dl + (e.kind === 'bat' ? Math.sin(T * 5 + o.ds * 9) * 0.12 : Math.sin(T * 9 + o.ds * 4) * 0.03);
          o.m.visible = true; o.m.position.copy(fr.pos).addScaledVector(fr.right, lat);
          if (e.kind === 'bat') {
            o.m.position.y += 1.45 + o.dy + Math.sin(T * 7 + o.ds * 5) * 0.08;
            const a = Math.sin(T * 34 + o.m.userData.ph) * 1.0; o.m.userData.L.rotation.z = a; o.m.userData.R.rotation.z = -a;
          } else {
            o.m.position.y += cave.floorAt(s, lat) + 0.035 + Math.abs(Math.sin(T * 22 + o.m.userData.ph)) * 0.012;
          }
          o.m.lookAt(o.m.position.clone().sub(fr.tan));
        }
      }
    },
    // for the progress bar
    marks() { return evs.map(e => ({ s: e.s, kind: e.kind })) },
    dispose() { scene.remove(root) },
  };
  return api;
}
