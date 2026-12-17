// Gloom moths: dusky moths with a faint violet glow that drift in from the dark and eat fireflies.
// A flick of the wand near them scatters them; a flash clears them all.
import * as THREE from 'three';
import { softDot } from './scene.js?v=1';

function wingGeo() {
  // a moth forewing + hindwing outline, as a flat fan
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.bezierCurveTo(0.25, 0.32, 0.75, 0.42, 0.95, 0.3); s.bezierCurveTo(1.0, 0.18, 0.7, 0.02, 0.55, -0.04);
  s.bezierCurveTo(0.7, -0.2, 0.62, -0.46, 0.38, -0.5); s.bezierCurveTo(0.2, -0.45, 0.08, -0.25, 0, 0);
  const g = new THREE.ShapeGeometry(s, 10); g.rotateX(-Math.PI / 2); return g;
}
export function makeMoths(scene) {
  const U = { uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide, transparent: true,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vP;
void main(){ float r = length(vP - vec2(0.5, 0.05));
  vec3 c = vec3(0.07, 0.05, 0.11) + vec3(0.12, 0.06, 0.2) * smoothstep(0.6, 0.0, length(vP));
  // eye spots and a violet edge glow
  float eye = smoothstep(0.11, 0.05, length(vP - vec2(0.55, 0.15))) + smoothstep(0.08, 0.03, length(vP - vec2(0.38, -0.28))) * 0.7;
  c += vec3(0.55, 0.3, 0.95) * eye * (0.8 + 0.4 * sin(uTime * 4.0));
  gl_FragColor = vec4(c, 0.92); }`,
  });
  const wg = wingGeo(), bodyG = new THREE.CapsuleGeometry(0.06, 0.32, 4, 8).rotateX(Math.PI / 2), bodyM = new THREE.MeshBasicMaterial({ color: 0x120e1a });
  const glowM = new THREE.SpriteMaterial({ map: softDot(), color: 0x7a4cff, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
  const list = [];
  const api = {
    list, U, onEat: null,
    spawn(camera, targetIdx) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyG, bodyM); g.add(body);
      const L = new THREE.Group(), R = new THREE.Group();
      const wl = new THREE.Mesh(wg, mat); wl.scale.set(-1, 1, 1); L.add(wl); const wr = new THREE.Mesh(wg, mat); R.add(wr);
      g.add(L, R);
      const gl = new THREE.Sprite(glowM); gl.scale.setScalar(1.6); g.add(gl);
      g.scale.setScalar(0.85 + Math.random() * 0.4);
      // start just off to one side of the view, a little way ahead
      const side = Math.random() < 0.5 ? -1 : 1, dir = new THREE.Vector3(side * (0.75 + Math.random() * 0.35), 0.1 + Math.random() * 0.6, -1).unproject(camera).sub(camera.position).normalize();
      g.position.copy(camera.position).addScaledVector(dir, 9 + Math.random() * 4);
      scene.add(g);
      const m = { g, L, R, target: targetIdx, state: 'come', t: 0, eatT: 0, vel: new THREE.Vector3(), ph: Math.random() * 6.28, fade: 1 };
      list.push(m); return m;
    },
    // scatter every moth near a point; returns how many
    scatter(p, r = 2.8) {
      let n = 0;
      for (const m of list) if (m.state !== 'flee' && m.g.position.distanceTo(p) < r) {
        m.state = 'flee'; m.t = 0; n++;
        m.vel.subVectors(m.g.position, p).normalize().multiplyScalar(9).add(new THREE.Vector3(0, 4, 0));
      }
      return n;
    },
    clearAll() { let n = 0; for (const m of list) if (m.state !== 'flee') { m.state = 'flee'; m.t = 0; n++; m.vel.set((Math.random() - 0.5) * 8, 6, (Math.random() - 0.5) * 8) } return n },
    alive() { return list.filter(m => m.state !== 'flee').length },
    update(dt, t, players, camera, camVel) {
      U.uTime.value = t;
      for (let i = list.length - 1; i >= 0; i--) {
        const m = list[i]; m.t += dt;
        const flap = Math.sin(t * 22 + m.ph) * 0.9; m.L.rotation.z = -0.2 + flap; m.R.rotation.z = 0.2 - flap;
        const p = players[m.target] || players.find(Boolean);
        if (m.state === 'flee') {
          m.g.position.addScaledVector(m.vel, dt); m.vel.multiplyScalar(Math.exp(-dt * 0.5));
          m.fade -= dt * 0.8; m.g.scale.multiplyScalar(Math.exp(-dt * 0.6));
          if (m.fade <= 0) { scene.remove(m.g); list.splice(i, 1) }
          continue;
        }
        if (!p) continue;
        // flutter in on a wavy path toward the swarm, then hover over it and feed
        const to = p.center.clone().add(new THREE.Vector3(Math.sin(t * 2.3 + m.ph) * 0.5, 0.25 + Math.sin(t * 3.1 + m.ph) * 0.3, Math.cos(t * 1.9 + m.ph) * 0.5));
        const d = to.clone().sub(m.g.position), dist = d.length();
        const speed = m.state === 'come' ? 2.4 + Math.min(2, dist * 0.25) : 3.5;
        m.vel.lerp(d.normalize().multiplyScalar(speed).add(new THREE.Vector3(Math.sin(t * 5 + m.ph) * 1.2, Math.cos(t * 4 + m.ph) * 0.8, 0)), Math.min(1, dt * 3));
        m.g.position.addScaledVector(m.vel, dt); if (camVel) m.g.position.addScaledVector(camVel, dt);
        m.g.lookAt(m.g.position.clone().add(m.vel.clone().setY(0)).add(new THREE.Vector3(0, 0.001, 0)));
        m.state = dist < 0.9 ? 'eat' : 'come';
        if (m.state === 'eat' && p.count > 0) { m.eatT += dt; if (m.eatT > 0.55) { m.eatT = 0; api.onEat && api.onEat(p.idx, m.g.position) } }
      }
    },
    clear() { for (const m of list) scene.remove(m.g); list.length = 0 },
  };
  return api;
}
