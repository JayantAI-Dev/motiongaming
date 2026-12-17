// Fireflies: free ones drifting in clouds, each player's swarm following their wand, and short-lived
// sparks for bursts. One big point cloud, drawn additive so bloom turns it into soft light.
import * as THREE from 'three';
import { softDot, Q } from './scene.js?v=1';

export const PCOL = [0xc8ff6a, 0x6fe8ff, 0xff8fd4, 0xffe27a]; // player 1..4 firefly colours
const FREE = new THREE.Color(0xe2ff8a), BLUE = new THREE.Color(0x58b4ff);
const DEAD = -2, CLOUD = -1, DYING = 9, SPARK = 8;

export function makeSwarm(scene) {
  const MAX = [1400, 2200, 2600][Q];
  const pos = new Float32Array(MAX * 3), vel = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), al = new Float32Array(MAX), sz = new Float32Array(MAX), ph = new Float32Array(MAX);
  const owner = new Int8Array(MAX).fill(DEAD), cloud = new Int16Array(MAX), life = new Float32Array(MAX), k = new Float32Array(MAX), blue = new Uint8Array(MAX);
  const off = new Float32Array(MAX * 3), w = new Float32Array(MAX * 3);
  for (let i = 0; i < MAX; i++) { ph[i] = Math.random() * 6.28; for (let j = 0; j < 3; j++) { off[i * 3 + j] = Math.random() * 2 - 1; w[i * 3 + j] = 0.6 + Math.random() * 1.6 } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aA', new THREE.BufferAttribute(al, 1)); g.setAttribute('aS', new THREE.BufferAttribute(sz, 1)); g.setAttribute('aP', new THREE.BufferAttribute(ph, 1));
  const U = { map: { value: softDot() }, uTime: { value: 0 }, uPx: { value: 600 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: `attribute float aA, aS, aP; uniform float uTime, uPx; varying vec4 vC;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  // fireflies pulse slowly, and now and then one flashes bright
  float pulse = 0.55 + 0.45 * sin(uTime * (2.0 + fract(aP) * 2.5) + aP * 9.0);
  float flash = pow(max(sin(uTime * 0.9 + aP * 13.0), 0.0), 24.0) * 1.6;
  float b = aA * (pulse + flash);
  gl_PointSize = aS * uPx / max(-mv.z, 0.4) * (0.8 + 0.3 * b);
  vC = vec4(color * (0.6 + b), b);
}`,
    fragmentShader: `uniform sampler2D map; varying vec4 vC; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(vC.rgb * a * vC.a, a * vC.a); }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts);

  const players = [];
  const clouds = [];
  let head = 0;
  const alloc = () => {
    for (let n = 0; n < MAX; n++) { const i = (head + n) % MAX; if (owner[i] === DEAD) { head = (i + 1) % MAX; return i } }
    // full: reuse the oldest spark
    for (let n = 0; n < MAX; n++) { const i = (head + n) % MAX; if (owner[i] === SPARK || owner[i] === DYING) { head = (i + 1) % MAX; return i } }
    return -1;
  };
  const setCol = (i, c) => { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b };

  const api = {
    mesh: pts, U, players, clouds,
    onCatch: null,
    addPlayer(idx) {
      const c = new THREE.Color(PCOL[idx % 4]);
      const light = new THREE.PointLight(c, 0, 13, 1.5); scene.add(light);
      const p = { idx, color: c, target: new THREE.Vector3(), prev: new THREE.Vector3(), center: new THREE.Vector3(), count: 0, light, vel: new THREE.Vector3(), first: true };
      players[idx] = p; return p;
    },
    removePlayer(idx) { const p = players[idx]; if (!p) return; scene.remove(p.light); for (let i = 0; i < MAX; i++) if (owner[i] === idx) { owner[i] = DYING; life[i] = 1.2 } players[idx] = undefined },
    // put a cloud of free fireflies at a world position
    addCloud(c, n, isBlue = false) {
      const id = clouds.length; clouds.push({ c: c.clone(), n, blue: isBlue, left: n });
      for (let k2 = 0; k2 < n; k2++) {
        const i = alloc(); if (i < 0) break;
        owner[i] = CLOUD; cloud[i] = id; blue[i] = isBlue ? 1 : 0;
        pos[i * 3] = c.x + (Math.random() - 0.5) * 2.2; pos[i * 3 + 1] = c.y + (Math.random() - 0.5) * 1.6; pos[i * 3 + 2] = c.z + (Math.random() - 0.5) * 2.2;
        vel.fill(0, i * 3, i * 3 + 3); setCol(i, isBlue ? BLUE : FREE); sz[i] = isBlue ? 0.24 : 0.15 + Math.random() * 0.05; al[i] = 0; k[i] = 2 + Math.random() * 4;
      }
      return id;
    },
    // give a player n fireflies at once (start of a level)
    seed(idx, n) {
      const p = players[idx]; if (!p) return;
      for (let m = 0; m < n; m++) {
        const i = alloc(); if (i < 0) return; owner[i] = idx; blue[i] = 0; setCol(i, p.color); sz[i] = 0.15 + Math.random() * 0.06; al[i] = 0; k[i] = 2.5 + Math.random() * 5;
        pos[i * 3] = p.target.x + (Math.random() - 0.5); pos[i * 3 + 1] = p.target.y + (Math.random() - 0.5); pos[i * 3 + 2] = p.target.z + (Math.random() - 0.5); vel.fill(0, i * 3, i * 3 + 3);
      }
    },
    // a moth ate one of this player's fireflies: returns the position it was at
    eat(idx, near) {
      let best = -1, bd = 1e9;
      for (let i = 0; i < MAX; i++) if (owner[i] === idx) { const d = (pos[i * 3] - near.x) ** 2 + (pos[i * 3 + 1] - near.y) ** 2 + (pos[i * 3 + 2] - near.z) ** 2; if (d < bd) { bd = d; best = i } }
      if (best < 0) return null;
      owner[best] = DYING; life[best] = 0.5; return new THREE.Vector3(pos[best * 3], pos[best * 3 + 1], pos[best * 3 + 2]);
    },
    // a flash: a share of the swarm flies away and fades
    release(idx, frac) {
      const p = players[idx]; if (!p) return 0; let n = Math.round(p.count * frac), out = 0;
      for (let i = 0; i < MAX && n > 0; i++) if (owner[i] === idx && Math.random() < 0.6) {
        owner[i] = DYING; life[i] = 1.6; n--; out++;
        const dx = pos[i * 3] - p.center.x, dy = pos[i * 3 + 1] - p.center.y, dz = pos[i * 3 + 2] - p.center.z, l = Math.hypot(dx, dy, dz) || 1;
        vel[i * 3] = dx / l * 6; vel[i * 3 + 1] = dy / l * 6 + 2; vel[i * 3 + 2] = dz / l * 6;
      }
      return out;
    },
    // short-lived sparks: bursts on waking, catching, flashing
    sparks(at, n, color, speed = 3, size = 0.12, lifeS = 1.2, up = 0.6) {
      const c = color.isColor ? color : new THREE.Color(color);
      for (let m = 0; m < n; m++) {
        const i = alloc(); if (i < 0) return; owner[i] = SPARK; life[i] = lifeS * (0.6 + Math.random() * 0.7); setCol(i, c); sz[i] = size * (0.6 + Math.random() * 0.8); al[i] = 1;
        const a = Math.random() * 6.28, b = Math.acos(Math.random() * 2 - 1), v = speed * (0.4 + Math.random() * 0.8);
        pos[i * 3] = at.x; pos[i * 3 + 1] = at.y; pos[i * 3 + 2] = at.z;
        vel[i * 3] = Math.sin(b) * Math.cos(a) * v; vel[i * 3 + 1] = Math.cos(b) * v + up * speed; vel[i * 3 + 2] = Math.sin(b) * Math.sin(a) * v;
      }
    },
    // fireflies stream from a player's swarm into a point (waking a sleeper) and come back
    stream(idx, to, frac = 0.5) {
      for (let i = 0; i < MAX; i++) if (owner[i] === idx && Math.random() < frac) { const d = 0.6 + Math.random() * 0.8; vel[i * 3] += (to.x - pos[i * 3]) * d; vel[i * 3 + 1] += (to.y - pos[i * 3 + 1]) * d; vel[i * 3 + 2] += (to.z - pos[i * 3 + 2]) * d }
    },
    clear() { owner.fill(DEAD); al.fill(0); clouds.length = 0; players.forEach(p => p && (p.count = 0)) },
    countOf(idx) { let n = 0; for (let i = 0; i < MAX; i++) if (owner[i] === idx) n++; return n },
    update(dt, t, catchR = 2.1) {
      U.uTime.value = t;
      const counts = [0, 0, 0, 0, 0], cx = [0, 0, 0, 0, 0], cy = [0, 0, 0, 0, 0], cz = [0, 0, 0, 0, 0];
      for (const p of players) if (p) {
        if (p.first) { p.prev.copy(p.target); p.center.copy(p.target); p.first = false }
        p.vel.subVectors(p.target, p.prev).divideScalar(Math.max(dt, 1e-3)); p.prev.copy(p.target);
      }
      const damp = Math.exp(-dt * 3.4);
      for (let i = 0; i < MAX; i++) {
        const o = owner[i]; if (o === DEAD) continue;
        const i3 = i * 3;
        if (o >= 0 && o < 5) {
          const p = players[o]; if (!p) { owner[i] = DYING; life[i] = 1; continue }
          // each firefly circles its own spot in a loose cloud around the wand; bigger swarms spread wider
          const R = 0.35 + Math.sqrt(p.count) * 0.085;
          const tx = p.target.x + Math.sin(t * w[i3] + ph[i] * 3) * off[i3] * R;
          const ty = p.target.y + Math.sin(t * w[i3 + 1] + ph[i] * 5) * off[i3 + 1] * R * 0.75;
          const tz = p.target.z + Math.cos(t * w[i3 + 2] + ph[i] * 7) * off[i3 + 2] * R;
          const kk = k[i];
          vel[i3] = (vel[i3] + (tx - pos[i3]) * kk * dt * 3) * damp; vel[i3 + 1] = (vel[i3 + 1] + (ty - pos[i3 + 1]) * kk * dt * 3) * damp; vel[i3 + 2] = (vel[i3 + 2] + (tz - pos[i3 + 2]) * kk * dt * 3) * damp;
          al[i] = Math.min(1, al[i] + dt * 2);
          counts[o]++; cx[o] += pos[i3]; cy[o] += pos[i3 + 1]; cz[o] += pos[i3 + 2];
        } else if (o === CLOUD) {
          const c = clouds[cloud[i]];
          const tx = c.c.x + Math.sin(t * w[i3] * 0.4 + ph[i] * 3) * off[i3] * 1.4, ty = c.c.y + Math.sin(t * w[i3 + 1] * 0.5 + ph[i] * 5) * off[i3 + 1] * 0.9, tz = c.c.z + Math.cos(t * w[i3 + 2] * 0.4 + ph[i] * 7) * off[i3 + 2] * 1.4;
          vel[i3] = (vel[i3] + (tx - pos[i3]) * dt * 2) * damp; vel[i3 + 1] = (vel[i3 + 1] + (ty - pos[i3 + 1]) * dt * 2) * damp; vel[i3 + 2] = (vel[i3 + 2] + (tz - pos[i3 + 2]) * dt * 2) * damp;
          al[i] = Math.min(1, al[i] + dt * 0.8);
          // caught by whichever swarm sweeps through
          for (const p of players) if (p) {
            const R = catchR + Math.sqrt(p.count) * 0.06;
            const dx = pos[i3] - p.target.x, dy = pos[i3 + 1] - p.target.y, dz = pos[i3 + 2] - p.target.z;
            if (dx * dx + dy * dy + dz * dz < R * R) {
              owner[i] = p.idx; c.left--; k[i] = 2.5 + Math.random() * 5; sz[i] = blue[i] ? 0.2 : sz[i];
              if (!blue[i]) setCol(i, p.color);
              if (api.onCatch) api.onCatch(p.idx, !!blue[i], new THREE.Vector3(pos[i3], pos[i3 + 1], pos[i3 + 2]));
              break;
            }
          }
        } else if (o === DYING || o === SPARK) {
          life[i] -= dt; if (life[i] <= 0) { owner[i] = DEAD; al[i] = 0; continue }
          const dd = Math.exp(-dt * (o === SPARK ? 1.6 : 1.2));
          vel[i3] *= dd; vel[i3 + 1] = vel[i3 + 1] * dd + (o === SPARK ? -0.6 : 0.4) * dt; vel[i3 + 2] *= dd;
          al[i] = Math.min(al[i], life[i] * (o === SPARK ? 1.4 : 2));
        }
        pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
      }
      for (const p of players) if (p) {
        const n = counts[p.idx]; p.count = n;
        if (n) p.center.set(cx[p.idx] / n, cy[p.idx] / n, cz[p.idx] / n); else p.center.copy(p.target);
        p.light.position.copy(p.center); p.light.intensity = Math.min(6, 0.4 + n * 0.045) * (0.9 + 0.1 * Math.sin(t * 3 + p.idx));
      }
      for (let i = 0; i < MAX; i++) if (owner[i] === DEAD) al[i] = 0;
      g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.aS.needsUpdate = true;
    },
  };
  return api;
}
