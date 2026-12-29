// What walking and driving share: hearts, shaking ground, thrown things, flares and their light, timers.
import * as THREE from 'three';
import { AIR } from './gfx.js?v=2';
import { audio } from './audio.js?v=2';
import { buzz } from './motion.js?v=2';
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x, hyp = Math.hypot, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }, rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? .3 : 1; // how much the picture may shake

// sparks, smoke and dust: soft round spots, one draw call
export class Puffs {
  constructor(scene, n = 260) {
    this.n = n; this.i = 0; this.d = []; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aP', this.a); g.setAttribute('aC', this.c);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uEye: AIR.uEye }, vertexShader: 'attribute vec4 aP, aC; varying vec2 q; varying vec4 c; void main(){ q = position.xy; c = aC; vec4 v = viewMatrix * vec4(aP.xyz, 1.); v.xy += position.xy * aP.w; gl_Position = projectionMatrix * v; }', fragmentShader: 'varying vec2 q; varying vec4 c; void main(){ float l = dot(q, q); if (l > 1.) discard; float a = (1. - l); a *= a; float k = abs(c.a); gl_FragColor = vec4(c.rgb * a * (c.a < 0. ? 1. : k), c.a < 0. ? 0. : a * k); }' })); this.m.frustumCulled = false; this.m.renderOrder = 9; scene.add(this.m); this.scene = scene; for (let i = 0; i < n; i++) this.d.push({ t: 0 });
  }
  // c: colour, a: how thick (negative: glowing), s: size, g: growth, up: rise, life
  add(x, y, z, o) { const d = this.d[this.i = (this.i + 1) % this.n]; Object.assign(d, { x, y, z, vx: 0, vy: 0, vz: 0, s: .2, g: .5, up: 0, a: .5, c: [.5, .45, .4], life: 1, drag: 1, gr: null }, o); d.t = d.life }
  dust(x, y, z, n = 5, k = 1, c = [.42, .33, .24]) { for (let i = 0; i < n; i++) this.add(x + (Math.random() - .5) * k, y + .1, z + (Math.random() - .5) * k, { vx: (Math.random() - .5) * 2.4 * k, vz: (Math.random() - .5) * 2.4 * k, vy: .5 + Math.random() * k, s: .25 * k, g: 1.1 * k, a: .36, c, gr: y, life: .8 + Math.random() * .7, drag: 2 }) }
  update(dt) { const A = this.a.array, C = this.c.array; for (let i = 0; i < this.n; i++) { const d = this.d[i], o = i * 4; if (d.t <= 0) { A[o + 3] = 0; continue } d.t -= dt; const k = Math.exp(-d.drag * dt); d.vx *= k; d.vz *= k; d.vy = d.vy * k + d.up * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.s += d.g * dt; const f = Math.max(0, d.t / d.life), e = Math.min(1, f * 2) * Math.min(1, (1 - f) * 8); A[o] = d.x; A[o + 1] = d.gr == null ? d.y : Math.max(d.y, d.gr + d.s * .85); A[o + 2] = d.z; A[o + 3] = d.s; C[o] = d.c[0]; C[o + 1] = d.c[1]; C[o + 2] = d.c[2]; C[o + 3] = d.a < 0 ? -1 : d.a * e; if (d.a < 0) { C[o] *= -d.a * e; C[o + 1] *= -d.a * e; C[o + 2] *= -d.a * e } } this.a.needsUpdate = this.c.needsUpdate = true }
  drop() { this.scene.remove(this.m); this.m.geometry.dispose() }
}

export class Base {
  constructor(game) { this.game = game; this.gfx = game.gfx; this.W = game.W; this.hands = game.hands; this.I = game.I; this.ui = game.ui; this.cam = game.cam; this.shake = 0; this.timers = []; this.fires = []; this.flares = []; this.t = 0; this.ouch = 0; this.lives = 3; this.lost = 0; this.caught = 0; this.keen = 1; this.pace = 1; this.over = false; this.fear = 0; this.flash = 0; this.black = 0; this.puffs = new Puffs(this.gfx.scene) }
  later(s, f) { this.timers.push([s, f]) }
  quake(k) { this.shake = Math.min(1.5, Math.max(this.shake, k)); if (k > .3) buzz(Math.round(25 + 60 * k)); this.game.net('bz', { v: Math.round(20 + 70 * k) }) }
  tick(dt) { this.t += dt; AIR.uT.value += dt; for (const x of this.timers) x[0] -= dt; const due = this.timers.filter(x => x[0] <= 0); this.timers = this.timers.filter(x => x[0] > 0); due.forEach(x => x[1]()); this.ouch = Math.max(0, this.ouch - dt); this.shake = Math.max(0, this.shake - dt * 1.7 * (1 + this.shake)); this.flash = Math.max(0, this.flash - dt * 2.2); this.lightning(dt); this.puffs.update(dt) }
  // ---- flares: { x, y, z, t left }
  burn(dt, held) {
    for (const f of this.flares) { f.t -= dt; if (f.v) { f.v.y -= 9.8 * dt; f.x += f.v.x * dt; f.y += f.v.y * dt; f.z += f.v.z * dt; const h = this.W.h(f.x, f.z) + .08; if (f.y < h) { f.y = h; f.v = null; this.landed && this.landed(f) } } if (Math.random() < dt * 40) this.puffs.add(f.x, f.y + .1, f.z, { vx: (Math.random() - .5) * 1.4, vz: (Math.random() - .5) * 1.4, vy: 1 + Math.random() * 1.6, s: .035, g: 0, a: -6, c: [1, .35, .09], life: .5, up: -3 }); if (Math.random() < dt * 11) this.puffs.add(f.x, f.y + .2, f.z, { vy: 1.1, up: .5, s: .15, g: .55, a: .22, c: [.5, .2, .14], life: 2.4 }); if (f.m) { f.m.position.set(f.x, f.y, f.z); f.m.visible = f.t > 0 } } for (const f of this.flares) if (f.t <= 0 && f.m) { this.W.g && this.W.g.remove(f.m); f.m = null } this.flares = this.flares.filter(f => f.t > 0);
    // the two lamps go to the nearest flames
    const c = this.cam.position, all = [...this.flares.map(f => [f.x, f.y + .35, f.z, 34, '#ff4a26']), ...this.fires.filter(f => f.on).map(f => [f.x, f.y + 1.25, f.z, 26, '#ff9a48']), ...(held ? [[held.x, held.y, held.z, 24, '#ff5a30']] : [])].sort((a, b) => hyp(a[0] - c.x, a[2] - c.z) - hyp(b[0] - c.x, b[2] - c.z)); this.gfx.pl.forEach((l, i) => { const q = all[i]; if (!q) { l.intensity = 0; return } l.position.set(q[0], q[1], q[2]); l.color.set(q[4]); l.intensity = q[3] * (this.W.P.night ? 1.6 : 1) * (.82 + .18 * Math.sin(this.t * 23 + i) * Math.sin(this.t * 37)) });
    for (const f of this.fires) if (f.on) { if (Math.random() < dt * 34) this.puffs.add(f.x + (Math.random() - .5) * .35, f.y + .85, f.z + (Math.random() - .5) * .35, { vy: 1.5 + Math.random(), s: .17, g: -.12, a: -2.2, c: [1, .42, .1], life: .55 }); if (Math.random() < dt * 5) this.puffs.add(f.x, f.y + 1.5, f.z, { vy: 1.2, up: .3, s: .2, g: .6, a: .2, c: [.08, .07, .07], life: 2.6 }) }
  }
  fireAt(x, z, grow = 0) { for (const f of this.fires) if (f.on && hyp(f.x - x, f.z - z) < f.r + grow) return f; for (const f of this.flares) if (hyp(f.x - x, f.z - z) < 7.5 + grow) return f; const h = this.heldFire; if (h && hyp(h.x - x, h.z - z) < 7 + grow) return h; return null }
  lightning(dt) { const P = this.W.P; if (!P || !P.rain) return; this.lt = (this.lt ?? 8 + Math.random() * 10) - dt; if (this.lt < 0) { this.lt = 14 + Math.random() * 18; this.lf = .32; this.later(.7 + Math.random() * 1.3, () => audio.play('thunder', { v: .5 + Math.random() * .4, r: .8 + Math.random() * .3 })) } this.lf = Math.max(0, (this.lf || 0) - dt); const k = this.lf > 0 ? (this.lf > .24 || (this.lf < .16 && this.lf > .05) ? 1 : .15) : 0; this.gfx.hemi.intensity = P.hemi[2] * (1 + k * (P.night ? 5 : 1.4) * calm) }
  // the picture: fear drains the colour, a wound flashes
  mood(dt, near) { const u = this.gfx.outM.uniforms, f = near == null ? 0 : near; this.fear += (f - this.fear) * Math.min(1, dt * 2.5); u.fear.value = clamp(this.fear * .75 + this.flash * .9, 0, 1); u.flash.value = -this.black }
  fade(to, s, f) { this.fadeTo = to; this.fadeV = 1 / s; if (f) this.later(s, f) }
  fadeStep(dt) { if (this.fadeTo != null) { const d = this.fadeTo - this.black; this.black += clamp(d, -dt * this.fadeV, dt * this.fadeV); if (Math.abs(this.fadeTo - this.black) < .001) this.fadeTo = null } }
  drop() { this.puffs.drop(); this.gfx.pl.forEach(l => l.intensity = 0); this.gfx.spot.intensity = 0; this.gfx.outM.uniforms.fear.value = 0; this.gfx.outM.uniforms.flash.value = 0 }
}
