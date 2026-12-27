// Small things: the bat, the tennis ball, the stumps.
import * as THREE from 'three';
const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t };
let geo = null;
// bat: origin at the top of the handle, blade hangs down -y, face towards +z
function batGeo() {
  if (geo) return geo; const N = 26, M = 16, top = -.30, bot = -.86, w = .054, p = [], uv = [], ix = [];
  for (let i = 0; i <= N; i++) { const t = i / N, y = top + (bot - top) * t, sh = Math.min(1, t / .10), hw = (.017 + (w - .017) * Math.sin(sh * Math.PI / 2)) * (t > .94 ? Math.sqrt(1 - ((t - .94) / .068) ** 2) : 1), sp = .010 + .028 * Math.sin(Math.min(1, t * 1.25) * Math.PI * .62) * (t > .9 ? 1 - (t - .9) * 6 : 1); for (let j = 0; j <= M; j++) { const a = j / M * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = Math.sign(c) * Math.min(1, Math.abs(c) * 1.25) * hw, z = s > 0 ? Math.min(.010, s * .02) : -sp * Math.pow(-s, 1.6); p.push(x, y, z); uv.push(s >= -.01 ? .25 + x / w * .23 : .75 + x / w * .23, 1 - t) } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; ix.push(a, a + 1, b, b, a + 1, b + 1) }
  const e = p.length / 3; p.push(0, bot - .002, -.005); uv.push(.25, 0); for (let j = 0; j < M; j++) ix.push(N * (M + 1) + j, N * (M + 1) + j + 1, e);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const h = new THREE.LatheGeometry([[0, .008], [.0165, .006], [.0185, -.004], [.0150, -.02], [.0150, -.21], [.0165, -.27], [.018, -.33], [0, -.33]].reverse().map(q => new THREE.Vector2(...q)), 14); return geo = { g, h };
}
export function makeBat({ wood = '#e9cf9b', a = '#d6ff3d', b = '#1a1440', grip = '#ff3d8b', name = 'BAAZI' } = {}) {
  const G = batGeo(), t = tex(512, 512, (g, W, H) => { g.fillStyle = wood; g.fillRect(0, 0, W, H); for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(120,74,24,${.05 + Math.random() * .12})`; g.lineWidth = 1 + Math.random() * 2; const x = Math.random() * W; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, H * .3, x - 6, H * .7, x + 3, H); g.stroke() } for (const x of [0, W / 2]) { g.save(); g.beginPath(); g.rect(x, 0, W / 2, H); g.clip(); g.translate(x + W / 4, 0); g.fillStyle = b; g.fillRect(-W / 4, 86, W / 2, 128); g.fillStyle = a; g.fillRect(-W / 4, 78, W / 2, 10); g.fillRect(-W / 4, 212, W / 2, 10); g.save(); g.translate(0, 150); g.rotate(-Math.PI / 2); g.font = '46px Bungee'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = a; g.scale(.62, 1.5); g.fillText(name, 0, 4); g.restore(); g.fillStyle = 'rgba(90,40,20,.22)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc((Math.random() - .5) * 90, 300 + Math.random() * 120, 6 + Math.random() * 8, 0, 7); g.fill() } g.restore() } });
  const o = new THREE.Group(), gt = tex(32, 128, (g, W, H) => { g.fillStyle = grip; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 0; y < H; y += 10) g.fillRect(0, y, W, 3) });
  const m = new THREE.Mesh(G.g, new THREE.MeshStandardMaterial({ map: t, roughness: .46, side: THREE.DoubleSide })), h = new THREE.Mesh(G.h, new THREE.MeshStandardMaterial({ map: gt, roughness: .8 })); m.castShadow = h.castShadow = true; o.add(m, h); o.userData.blade = m; return o;
}
export function makeBall() {
  const t = tex(256, 128, (g, W, H) => { g.fillStyle = '#e4ff3a'; g.fillRect(0, 0, W, H); for (let i = 0; i < 1400; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.16)' : 'rgba(110,140,0,.16)'; g.fillRect(Math.random() * W, Math.random() * H, 2, 2) } g.strokeStyle = '#fbfff0'; g.lineWidth = 7; g.beginPath(); for (let x = 0; x <= W; x += 4) g.lineTo(x, H / 2 + Math.sin(x / W * Math.PI * 4) * 30); g.stroke() });
  const m = new THREE.Mesh(new THREE.SphereGeometry(.042, 20, 14), new THREE.MeshStandardMaterial({ map: t, roughness: .9, emissive: '#c8f020', emissiveIntensity: .55 })); m.castShadow = true;
  // the magic ball: gold with a soft violet halo
  const hc = document.createElement('canvas'); hc.width = hc.height = 64; const hg = hc.getContext('2d'), gr = hg.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,214,90,.95)'); gr.addColorStop(.35, 'rgba(255,120,240,.45)'); gr.addColorStop(1, 'rgba(120,60,255,0)'); hg.fillStyle = gr; hg.fillRect(0, 0, 64, 64);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(.34); halo.visible = false; m.add(halo); m.userData.magic = on => { halo.visible = on; m.material.color.set(on ? '#ffcf4a' : '#ffffff'); m.material.emissive.set(on ? '#ff9a1a' : '#c8f020'); m.material.emissiveIntensity = on ? 1.1 : .55 }; return m;
}
// plastic stumps on a rubber foot, the kind every turf owns
export function makeStumps(col = '#ffe14a') {
  const o = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: col, roughness: .42, emissive: col, emissiveIntensity: .12 }), bk = new THREE.MeshStandardMaterial({ color: '#15161c', roughness: .8 }), foot = new THREE.Mesh(new THREE.BoxGeometry(.36, .035, .15), bk); foot.position.y = .018; o.add(foot); o.parts = [];
  for (const x of [-.105, 0, .105]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.017, .019, .70, 12), m), c = new THREE.Mesh(new THREE.CylinderGeometry(.0195, .0195, .07, 12), bk); s.position.set(x, .385, 0); c.position.y = .20; s.add(c); o.add(s); o.parts.push(s) }
  for (const x of [-.055, .055]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.010, .010, .105, 8), new THREE.MeshStandardMaterial({ color: '#ff3d5a', emissive: '#ff2440', emissiveIntensity: .7, roughness: .5 })); b.rotation.z = Math.PI / 2; b.position.set(x, .745, 0); o.add(b); o.parts.push(b) }
  o.traverse(q => { if (q.isMesh) q.castShadow = true }); o.parts.forEach(q => { q.userData.p = q.position.clone(); q.userData.r = q.rotation.clone(); q.userData.v = new THREE.Vector3(); q.userData.w = new THREE.Vector3() });
  o.hit = (dx = 0, k = 1, y) => { if (o.phys) return o.phys.hit(dx, k, y); o.t = 0; o.parts.forEach((q, i) => { const b = i > 2; q.userData.v.set((q.position.x + dx) * 2 + (Math.random() - .5), b ? 2.6 + Math.random() : .8 + Math.random() * .6, (b ? 1.6 : 1.9) * k + Math.random()); q.userData.w.set(3 * k + Math.random() * 3, Math.random() * 2, (Math.random() - .5) * 5) }) };
  o.reset = () => { o.t = null; o.parts.forEach(q => { q.position.copy(q.userData.p); q.rotation.copy(q.userData.r) }); o.phys && o.phys.reset() };
  o.update = dt => { if (o.phys) return o.phys.update(dt); if (o.t == null || o.t > 1.6) return; o.t += dt; for (const q of o.parts) { const u = q.userData; u.v.y -= 9.8 * dt; q.position.addScaledVector(u.v, dt); q.rotation.x += u.w.x * dt; q.rotation.y += u.w.y * dt; q.rotation.z += u.w.z * dt; if (q.position.y < .03) { q.position.y = .03; u.v.y *= -.3; u.v.x *= .6; u.v.z *= .6; u.w.multiplyScalar(.5) } } };
  return o;
}
