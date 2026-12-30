// Don Bhinbhin, the mosquito king: a big mosquito in shades, a black hat and a gold chain.
// Built side-on (head toward +x). His belly glows when he dives low: that is when he can be hit.
import * as THREE from 'three';
import { canvasTex, softDot } from './scene.js?v=3';
import { addRim } from './fruit.js?v=3';

export function makeDon() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const stripe = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#26283a'; g.fillRect(0, 0, w, h); for (let i = 1; i < 9; i++) { g.fillStyle = '#d8dcf0'; g.fillRect(0, i / 9 * h, w, h / 40) } });
  const dark = new THREE.MeshPhysicalMaterial({ color: '#2a2c36', roughness: 0.35, clearcoat: 0.8, emissive: '#3a2a4a', emissiveIntensity: 0.35 });
  const abdG = new THREE.SphereGeometry(1, 32, 20); abdG.rotateZ(Math.PI / 2);
  const abd = new THREE.Mesh(abdG, new THREE.MeshPhysicalMaterial({ map: stripe, roughness: 0.35, clearcoat: 0.8, emissive: '#2a2a3a', emissiveIntensity: 0.3 }));
  addRim(dark, '#ff7aa0', 0.6); addRim(abd.material, '#ff7aa0', 0.5);
  abd.scale.set(1.25, 0.42, 0.42); abd.position.set(-1.25, 0.12, 0); abd.rotation.z = -0.12; body.add(abd);
  const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.5, 28, 20), dark); thorax.scale.set(1, 0.95, 0.85); body.add(thorax);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 18), dark); head.position.set(0.66, 0.12, 0); body.add(head);
  // eyes behind the shades, the shades, the hat
  const eyeM = new THREE.MeshPhysicalMaterial({ color: '#b01a1a', roughness: 0.15, clearcoat: 1, emissive: '#6a0808', emissiveIntensity: 0.8 });
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), eyeM); eye.position.set(0.82, 0.18, 0.2); body.add(eye);
  const eye2 = eye.clone(); eye2.position.z = -0.2; body.add(eye2);
  const shadeM = new THREE.MeshPhysicalMaterial({ color: '#05050a', roughness: 0.05, clearcoat: 1, metalness: 0.6 });
  const shades = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.66), shadeM); shades.position.set(0.98, 0.2, 0); body.add(shades);
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(2) })); glint.position.set(1.035, 0.22, 0.24); glint.rotation.y = Math.PI / 2; body.add(glint);
  const hatM = new THREE.MeshStandardMaterial({ color: '#0e0e12', roughness: 0.6 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24), hatM); brim.position.set(0.6, 0.44, 0); brim.rotation.z = -0.18; body.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.28, 24), hatM); crown.position.set(0.58, 0.6, 0); crown.rotation.z = -0.18; body.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.06, 24), new THREE.MeshStandardMaterial({ color: '#c0182a', roughness: 0.5 })); band.position.copy(crown.position); band.position.y -= 0.08; band.rotation.z = -0.18; body.add(band);
  // gold chain
  const gold = new THREE.MeshPhysicalMaterial({ color: '#ffc23a', metalness: 1, roughness: 0.22, emissive: '#6a4a00', emissiveIntensity: 0.4 });
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 32), gold); chain.position.set(0.38, -0.08, 0); chain.rotation.set(0, Math.PI / 2, 0.5); body.add(chain);
  const medal = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 20), gold); medal.rotation.x = Math.PI / 2; medal.position.set(0.5, -0.44, 0.28); body.add(medal);
  // the long nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.04, 1.1, 6), dark); nose.rotation.z = -Math.PI / 2 - 0.5; nose.position.set(1.2, -0.25, 0); body.add(nose);
  // legs
  const legM = new THREE.MeshStandardMaterial({ color: '#30323c', roughness: 0.5, emissive: '#2a2a3a', emissiveIntensity: 0.4 });
  const legs = [];
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1, k = (i / 2) | 0, g = new THREE.Group(); g.position.set(0.25 - k * 0.25, -0.3, side * 0.2);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.9, 5), legM); a.position.y = -0.4; g.add(a);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.012, 1.0, 5), legM); b.position.y = -0.85; b.rotation.z = (k - 1) * 0.6; b.geometry.translate(0, -0.45, 0); b.position.y = -0.85; g.add(b);
    g.rotation.set(side * 0.35, 0, (k - 1) * 0.55); body.add(g); legs.push(g);
  }
  // wings
  const wm = new THREE.MeshPhysicalMaterial({ color: '#dfe8ff', roughness: 0.1, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, iridescence: 1, emissive: '#8aa0ff', emissiveIntensity: 0.15 });
  const wings = [];
  for (const sd of [-1, 1]) { const wg = new THREE.CircleGeometry(1, 24); wg.scale(0.9, 0.24, 1); wg.translate(-0.85, 0, 0); wg.rotateX(-Math.PI / 2); const w = new THREE.Mesh(wg, wm); w.position.set(-0.05, 0.42, sd * 0.1); w.userData.sd = sd; body.add(w); wings.push(w) }
  // the weak spot: a glowing ring on his belly when he dives
  const spot = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: new THREE.Color('#ffd23a').multiplyScalar(1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  spot.position.set(-1.2, -0.25, 0.6); spot.scale.setScalar(0.9); spot.visible = false; body.add(spot);
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: new THREE.Color('#ff3a5a'), transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
  aura.scale.setScalar(3.6); aura.renderOrder = -1; root.add(aura);
  body.rotation.y = 0.35;
  let t = 0, face = 1;
  return {
    root, spot,
    // vx: his speed (to face the way he flies), weak: show the weak spot
    update(dt, vx, weak, hurt) {
      t += dt;
      wings.forEach(w => { w.rotation.x = w.userData.sd * (0.3 + Math.sin(t * 46) * 0.7) });
      legs.forEach((l, i) => { l.rotation.x = (i % 2 ? 1 : -1) * 0.35 + Math.sin(t * 3 + i) * 0.08 });
      if (Math.abs(vx) > 0.3) face = vx > 0 ? 1 : -1;
      body.scale.x += (face - body.scale.x) * Math.min(1, dt * 6);
      body.position.y = Math.sin(t * 5) * 0.08; body.rotation.z = hurt > 0 ? Math.sin(t * 40) * 0.4 : Math.sin(t * 2) * 0.06;
      spot.visible = weak; if (weak) { spot.material.opacity = 0.6 + 0.4 * Math.sin(t * 14); spot.scale.setScalar(0.9 + 0.15 * Math.sin(t * 14)) }
      aura.material.color.set(weak ? '#ffd23a' : '#ff3a5a');
    },
  };
}
