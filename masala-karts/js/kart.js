// Karts and their drivers, built from primitives with glossy paint.
import * as THREE from 'three';
import { canvasTex, glowTex } from './util.js?v=6';

// Eight original racers. Stats: spd (top speed), acc (acceleration), han (handling); 0..1 nudges.
export const RACERS = [
  { id: 'tara', name: 'Tara', paint: '#16c2b0', suit: '#0f3b4a', helmet: '#e9fffb', stripe: '#16c2b0', spd: 0.5, acc: 0.6, han: 0.7 },
  { id: 'arjun', name: 'Arjun', paint: '#e2333d', suit: '#2a2a33', helmet: '#ffffff', stripe: '#e2333d', spd: 0.75, acc: 0.45, han: 0.45 },
  { id: 'zoya', name: 'Zoya', paint: '#8a4dff', suit: '#f1eaff', helmet: '#8a4dff', stripe: '#ffd34d', spd: 0.55, acc: 0.7, han: 0.6 },
  { id: 'bunty', name: 'Bunty', paint: '#ffc928', suit: '#1f5fd1', helmet: '#1f5fd1', stripe: '#ffc928', spd: 0.85, acc: 0.35, han: 0.35 },
  { id: 'meera', name: 'Meera', paint: '#ff5fa8', suit: '#ffffff', helmet: '#ff5fa8', stripe: '#ffffff', spd: 0.45, acc: 0.8, han: 0.65 },
  { id: 'vikram', name: 'Vikram', paint: '#22252d', suit: '#d4a83a', helmet: '#d4a83a', stripe: '#22252d', spd: 0.8, acc: 0.4, han: 0.5 },
  { id: 'ishaan', name: 'Ishaan', paint: '#38c94a', suit: '#173a1d', helmet: '#f3f3f3', stripe: '#38c94a', spd: 0.6, acc: 0.55, han: 0.6 },
  { id: 'noor', name: 'Noor', paint: '#f4f7fb', suit: '#2b6fd6', helmet: '#2b6fd6', stripe: '#f4f7fb', spd: 0.5, acc: 0.5, han: 0.85 },
];

let shared = null;
function sharedParts() {
  if (shared) return shared;
  const tread = canvasTex(256, 32, (g, w, h) => { g.fillStyle = '#1b1b1d'; g.fillRect(0, 0, w, h); g.fillStyle = '#0e0e10'; for (let x = 0; x < w; x += 16) { g.fillRect(x, 0, 7, h * 0.45); g.fillRect(x + 8, h * 0.55, 7, h * 0.45) } }, { repeat: true });
  const blob = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h) });
  shared = {
    tire: new THREE.MeshStandardMaterial({ map: tread, roughness: 0.92 }),
    tireSide: new THREE.MeshStandardMaterial({ color: '#18181a', roughness: 0.85 }),
    rim: new THREE.MeshStandardMaterial({ color: '#d9dde3', metalness: 1, roughness: 0.25 }),
    metal: new THREE.MeshStandardMaterial({ color: '#4a4f58', metalness: 0.9, roughness: 0.35 }),
    dark: new THREE.MeshStandardMaterial({ color: '#16181d', metalness: 0.3, roughness: 0.5 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 1, roughness: 0.12 }),
    visor: new THREE.MeshPhysicalMaterial({ color: '#0a0f1a', metalness: 0.6, roughness: 0.05, clearcoat: 1, iridescence: 0.6 }),
    skin: new THREE.MeshStandardMaterial({ color: '#b97f56', roughness: 0.6 }),
    glove: new THREE.MeshStandardMaterial({ color: '#202228', roughness: 0.7 }),
    blob: new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
    glow: glowTex(),
  };
  return shared;
}

function bodyShape() {
  // top-down outline of the kart tub, nose at +z
  const s = new THREE.Shape();
  s.moveTo(-0.55, -1.05); s.lineTo(0.55, -1.05);
  s.quadraticCurveTo(0.7, -1.0, 0.7, -0.8); s.lineTo(0.68, 0.35);
  s.quadraticCurveTo(0.6, 0.75, 0.32, 1.12); s.quadraticCurveTo(0, 1.28, -0.32, 1.12);
  s.quadraticCurveTo(-0.6, 0.75, -0.68, 0.35); s.lineTo(-0.7, -0.8); s.quadraticCurveTo(-0.7, -1.0, -0.55, -1.05);
  return s;
}

export function makeKart(R, num = 1) {
  const P = sharedParts();
  const root = new THREE.Group();        // position + yaw
  const body = new THREE.Group();        // roll/pitch/bounce
  root.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color: R.paint, metalness: 0.35, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  const paint2 = new THREE.MeshPhysicalMaterial({ color: R.stripe, metalness: 0.2, roughness: 0.4, clearcoat: 0.8 });

  // floor pan
  const floor = new THREE.ExtrudeGeometry(bodyShape(), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 10 });
  floor.rotateX(Math.PI / 2); floor.translate(0, 0.32, 0);
  const fm = new THREE.Mesh(floor, P.dark); body.add(fm);
  // painted tub: same outline, inset and taller, open cockpit cut by a seat block
  const tubS = bodyShape();
  const hole = new THREE.Path(); hole.moveTo(-0.38, -0.85); hole.lineTo(0.38, -0.85); hole.lineTo(0.34, 0.15); hole.quadraticCurveTo(0, 0.3, -0.34, 0.15); hole.lineTo(-0.38, -0.85);
  tubS.holes.push(hole);
  const tub = new THREE.ExtrudeGeometry(tubS, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 4, curveSegments: 12 });
  tub.rotateX(Math.PI / 2); tub.translate(0, 0.56, 0); tub.scale(0.92, 1, 0.92);
  body.add(new THREE.Mesh(tub, paint));
  // nose cone with number
  const nose = new THREE.SphereGeometry(0.42, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2); nose.scale(1.05, 0.55, 1.35); nose.rotateX(Math.PI / 2); nose.rotateX(-Math.PI / 2);
  const nm = new THREE.Mesh(nose, paint); nm.position.set(0, 0.5, 0.55); body.add(nm);
  const numTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = '900 78px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num), 64, 70) });
  const plate = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), new THREE.MeshStandardMaterial({ map: numTex, roughness: 0.5 }));
  plate.position.set(0, 0.66, 0.86); plate.rotation.x = -1.05; body.add(plate);
  // side pods with stripe
  // shaped side fairings (side profile extruded sideways) with the racer's number on a panel
  const podShape = new THREE.Shape();
  podShape.moveTo(-0.62, 0); podShape.lineTo(0.5, 0); podShape.quadraticCurveTo(0.68, 0.02, 0.66, 0.12);
  podShape.quadraticCurveTo(0.5, 0.3, 0.05, 0.32); podShape.lineTo(-0.5, 0.3); podShape.quadraticCurveTo(-0.66, 0.28, -0.62, 0);
  const podGeo = new THREE.ExtrudeGeometry(podShape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 10 });
  podGeo.rotateY(Math.PI / 2); podGeo.translate(-0.1, 0.27, 0);
  const sideTex = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = R.paint; g.fillRect(0, 0, w, h);
    g.fillStyle = R.stripe; g.beginPath(); g.moveTo(0, h * 0.62); g.lineTo(w, h * 0.42); g.lineTo(w, h * 0.58); g.lineTo(0, h * 0.78); g.fill();
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.roundRect(w * 0.36, h * 0.12, w * 0.28, h * 0.5, 12); g.fill();
    g.fillStyle = '#111'; g.font = '900 56px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num), w * 0.5, h * 0.39);
  });
  const sideMat = new THREE.MeshPhysicalMaterial({ map: sideTex, metalness: 0.3, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });
  { // map the side faces of the fairing to the decal
    const pos = podGeo.attributes.position, uv = podGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 - pos.getZ(i) / 1.4, (pos.getY(i) - 0.22) / 0.42);
  }
  // the left one is a mirror image, so flip its decal back to read the right way
  const podGeoL = podGeo.clone(); { const uv = podGeoL.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)) }
  for (const sx of [-1, 1]) {
    const pod = new THREE.Mesh(sx < 0 ? podGeoL : podGeo, [sideMat, paint2]);
    if (sx < 0) pod.scale.x = -1;
    pod.position.set(sx * 0.74, 0, -0.22); body.add(pod);
  }
  // low front wing with end plates
  const fw = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.28), paint2); fw.position.set(0, 0.2, 1.12); fw.rotation.x = -0.08; body.add(fw);
  for (const sx of [-1, 1]) { const ep = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.32), paint); ep.position.set(sx * 0.75, 0.24, 1.12); body.add(ep) }
  // roll hoop behind the seat
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 20, Math.PI), P.chrome); hoop.position.set(0, 0.92, -0.9); body.add(hoop);
  // tail lights and headlights (they glow, and light up the night race)
  const tailMat = new THREE.MeshStandardMaterial({ color: '#400', emissive: '#ff2b3a', emissiveIntensity: 1.6 });
  for (const sx of [-0.42, 0.42]) { const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.03), tailMat); tl.position.set(sx, 0.62, -1.39); body.add(tl) }
  const headMat = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff6e0', emissiveIntensity: 1.2 });
  const heads = [];
  for (const sx of [-0.3, 0.3]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), headMat); hl.position.set(sx, 0.52, 1.02); body.add(hl);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.glow, color: '#fff3d6', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    gl.position.set(sx, 0.52, 1.1); gl.scale.setScalar(0.9); body.add(gl); heads.push(gl);
  }
  // front bumper bar
  const bump = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 8, 24, Math.PI), P.chrome);
  bump.rotation.x = Math.PI / 2; bump.position.set(0, 0.3, 0.95); bump.scale.set(1.15, 0.6, 1); body.add(bump);
  // seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.16), P.dark); seat.position.set(0, 0.78, -0.78); seat.rotation.x = -0.25; body.add(seat);
  // engine + exhausts
  const eng = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.38, 0.4), P.metal); eng.position.set(0, 0.6, -1.18); body.add(eng);
  const fins = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.05, 0.36), P.chrome); fins.position.set(0, 0.82, -1.18); body.add(fins);
  const exhausts = [];
  for (const sx of [-0.22, 0.22]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.45, 12, 1, true), P.chrome);
    ex.rotation.x = Math.PI / 2 + 0.35; ex.position.set(sx, 0.62, -1.48); body.add(ex);
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.glow, color: '#59f5ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    fl.position.set(sx, 0.55, -1.75); fl.scale.setScalar(0.6); body.add(fl); exhausts.push(fl);
  }
  // rear wing on struts
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.05, 0.36), paint); wing.position.set(0, 1.18, -1.3); wing.rotation.x = 0.12; body.add(wing);
  for (const sx of [-0.5, 0.5]) {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.42), paint2); ep.position.set(sx * 1.35, 1.12, -1.3); body.add(ep);
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.08), P.metal); st.position.set(sx * 0.6, 0.9, -1.28); body.add(st);
  }
  // steering column + wheel
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 6), P.metal); col.position.set(0, 0.72, 0.2); col.rotation.x = -0.9; body.add(col);
  const sw = new THREE.Group(); sw.position.set(0, 0.88, 0.05); sw.rotation.x = -0.6; body.add(sw);
  sw.add(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 20), P.dark));
  const swb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.02), P.dark); sw.add(swb);

  // driver
  const drv = new THREE.Group(); drv.position.set(0, 0.7, -0.6); body.add(drv);
  const suit = new THREE.MeshStandardMaterial({ color: R.suit, roughness: 0.65 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.32, 6, 14), suit); torso.position.set(0, 0.38, 0.02); torso.rotation.x = -0.2; torso.scale.set(1.1, 1, 0.85); drv.add(torso);
  const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.55, 4, 10), suit);
  for (const sx of [-0.13, 0.13]) { const l = legs.clone(); l.rotation.x = Math.PI / 2 - 0.15; l.position.set(sx, 0.08, 0.42); drv.add(l) }
  const arms = [];
  for (const sx of [-1, 1]) {
    const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.3, 4, 8), suit);
    up.position.set(sx * 0.27, 0.45, 0.22); up.rotation.set(-1.0, 0, sx * 0.35); drv.add(up);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), P.glove); hand.position.set(sx * 0.15, 0.27, 0.52); drv.add(hand);
    arms.push(up, hand);
  }
  const head = new THREE.Group(); head.position.set(0, 0.84, 0.02); drv.add(head);
  const helmet = new THREE.MeshPhysicalMaterial({ color: R.helmet, metalness: 0.2, roughness: 0.25, clearcoat: 1 });
  const hg = new THREE.SphereGeometry(0.24, 28, 20); hg.scale(1, 1.05, 1.08);
  head.add(new THREE.Mesh(hg, helmet));
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.035, 8, 32, Math.PI), new THREE.MeshPhysicalMaterial({ color: R.stripe, roughness: 0.3, clearcoat: 1 }));
  stripe.rotation.set(0, Math.PI / 2, 0); stripe.scale.set(1.08, 1.05, 1); head.add(stripe);
  const vis = new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 12, -0.95, 1.9, 1.15, 0.7), P.visor); vis.rotation.y = 0; vis.scale.set(1.02, 1.07, 1.1); head.add(vis);
  // flowing scarf for character
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.42), new THREE.MeshStandardMaterial({ color: R.stripe, roughness: 0.8, side: THREE.DoubleSide }));
  scarf.position.set(0.12, 0.62, -0.32); scarf.rotation.x = 0.4; drv.add(scarf);

  // wheels
  const wheels = [], steerers = [];
  const mkWheel = (r, w) => {
    const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin);
    // a rounded tyre: lathe a soft square profile around the axle
    const prof = []; const ri = r * 0.6;
    for (let k = 0; k <= 12; k++) { const a = -Math.PI / 2 + k / 12 * Math.PI; prof.push(new THREE.Vector2(r - 0.06 + Math.cos(a) * 0.06 * 1.0, Math.sin(a) * w / 2 * 0.98)) }
    prof.unshift(new THREE.Vector2(ri, -w / 2 * 0.9)); prof.push(new THREE.Vector2(ri, w / 2 * 0.9));
    const tg = new THREE.LatheGeometry(prof, 30);
    { const uv = tg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i)) }
    const tire = new THREE.Mesh(tg, P.tire); tire.rotation.z = Math.PI / 2; spin.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w * 1.02, 16), P.rim); rim.rotation.z = Math.PI / 2; spin.add(rim);
    const hub = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, r * 1.0, 0.06), P.metal); spin.add(hub);
    const hub2 = hub.clone(); hub2.rotation.x = Math.PI / 2; spin.add(hub2);
    return { g, spin };
  };
  const WP = [[-0.78, 0.25, 0.72, 0.25, 0.26, true], [0.78, 0.25, 0.72, 0.25, 0.26, true], [-0.8, 0.3, -0.95, 0.3, 0.36, false], [0.8, 0.3, -0.95, 0.3, 0.36, false]];
  for (const [x, y, z, r, w, front] of WP) {
    const wh = mkWheel(r, w); wh.g.position.set(x, y, z); root.add(wh.g); wheels.push(wh.spin); if (front) steerers.push(wh.g);
  }
  // axles
  for (const z of [0.72, -0.95]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), P.metal); a.rotation.z = Math.PI / 2; a.position.set(0, 0.28, z); body.add(a) }

  body.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } });
  root.traverse(o => { if (o.isMesh) o.castShadow = true });

  const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.2).rotateX(-Math.PI / 2), P.blob); blob.position.y = 0.03; blob.renderOrder = 1;

  // wings: folded away, they spring out when the kart flies off a ramp
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, -0.5); wingShape.lineTo(1.55, 0.05); wingShape.lineTo(1.75, 0.08); wingShape.lineTo(1.78, 0.32); wingShape.lineTo(0, 0.55); wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }).rotateX(-Math.PI / 2);
  const tipGeo = new THREE.BoxGeometry(0.06, 0.32, 0.42);
  const wingMat = new THREE.MeshPhysicalMaterial({ color: R.paint, metalness: 0.2, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4, side: THREE.DoubleSide });
  const stripeMat = new THREE.MeshStandardMaterial({ color: R.stripe === R.paint ? '#ffffff' : R.stripe, roughness: 0.4, side: THREE.DoubleSide });
  const wings = [-1, 1].map(side => {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.5, 0.52, -0.25);
    const inner = new THREE.Group(); inner.scale.x = side; pivot.add(inner);
    const w = new THREE.Mesh(wingGeo, wingMat); w.castShadow = true; inner.add(w);
    const tip = new THREE.Mesh(tipGeo, stripeMat); tip.position.set(1.76, 0.12, 0.2); inner.add(tip);
    pivot.visible = false; body.add(pivot); return { pivot, side };
  });
  let wingOpen = 0;

  // shield bubble
  const shield = new THREE.Mesh(new THREE.SphereGeometry(1.7, 32, 20), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform float uT; varying vec3 vN; varying vec3 vV; void main(){ float f=pow(1.-abs(dot(vN,vV)),2.5); float r=0.5+0.5*sin(uT*4.+vN.y*12.); gl_FragColor=vec4(mix(vec3(.3,.95,.9),vec3(.9,.5,1.),r)*f*1.2,f); }',
  }));
  shield.position.y = 0.7; shield.visible = false; root.add(shield);

  return {
    root, body, wheels, steerers, exhausts, heads, drv, head, arms, blob, shield, sw, paint,
    // anim: speed m/s, steer -1..1, dt
    // wings: 0 folded and hidden .. 1 spread; a gentle flap while gliding
    wings(want, dt, t) {
      wingOpen += (want - wingOpen) * (1 - Math.exp(-dt * (want > wingOpen ? 9 : 6)));
      for (const { pivot, side } of wings) {
        pivot.visible = wingOpen > 0.03;
        if (!pivot.visible) continue;
        pivot.rotation.z = side * ((1 - wingOpen) * 1.45 + Math.sin(t * 7) * 0.06 * wingOpen);
        pivot.scale.setScalar(0.35 + 0.65 * wingOpen);
      }
      return wingOpen;
    },
    animate(speed, steer, dt, t, boost) {
      for (const w of wheels) w.rotation.x += speed * dt / 0.28;
      for (const s of steerers) s.rotation.y = -steer * 0.45;
      sw.rotation.z = steer * 0.8;
      head.rotation.y = -steer * 0.3; head.rotation.z = steer * 0.12;
      drv.rotation.z = steer * 0.1;
      const on = boost > 0;
      exhausts.forEach((e, k) => { e.material.opacity = on ? 0.9 : 0.12 + Math.min(speed / 30, 1) * 0.1; e.scale.setScalar(on ? 0.9 + Math.sin(t * 50 + k) * 0.25 : 0.4); e.material.color.set(boost > 1.5 ? '#ff6ad5' : '#59f5ff') });
      if (shield.visible) shield.material.uniforms.uT.value = t;
      if (this.night !== undefined) heads.forEach(h => h.material.opacity = this.night ? 0.85 : 0);
    },
  };
}
