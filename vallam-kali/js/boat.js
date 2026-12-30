// A chundan vallam: the long black hull, the tall brass-plated stern, silk parasols, and a full crew.
import * as THREE from 'three';
import { mat } from './gfx.js?v=2';
import { Build, TRS, canvasTex, noise, rng } from './geo.js?v=2';
import { makeCrowd } from './crowd.js?v=2';
import { SPC } from './water.js?v=2';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
export const BOW = -17, STERN = 18.6;
// hull lines along the boat (z: bow negative, stern positive)
export const sheer = z => .56 + .75 * Math.max(0, (-z - 9) / 8) ** 2 + 4.7 * Math.max(0, (z - 8.6) / 10) ** 2.1;
const keel = z => -.36 + .95 * Math.max(0, (-z - 9.5) / 7.5) ** 2 + 4.35 * Math.max(0, (z - 8.2) / 10.4) ** 2.05;
const half = z => { const f = 1 - ss(4, 17, -z) * .90, b = 1 - ss(3, 15, z) * .80; return .74 * f * b + .02 + .10 * ss(16.6, 18.4, z) };
export const deckY = z => Math.max(.02, z > 9 ? sheer(z) - .16 : 0);
let T = null;
function textures() {
  if (T) return T; const R = rng(11);
  const wood = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.globalAlpha = .05 + R() * .10; g.fillStyle = R() < .6 ? '#000' : '#fff'; g.fillRect(R() * w - 90, R() * h, 60 + R() * 380, .6 + R() * 1.4) } g.globalAlpha = .5; g.fillStyle = '#000'; for (let y = 0; y < 4; y++) { g.fillRect(0, y * 32, w, 1.6); for (let x = 0; x < 3; x++) g.fillRect((x * 370 + y * 160) % w, y * 32, 1.6, 32); for (let x = 0; x < 34; x++) { g.beginPath(); g.arc(x * 30 + 8, y * 32 + 6, 1.4, 0, 7); g.fill() } } g.globalAlpha = 1; });
  const brass = canvasTex(512, 256, (g, w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#ffe39a'); k.addColorStop(.5, '#f0c566'); k.addColorStop(1, '#d6a448'); g.fillStyle = k; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a4a10'; g.fillStyle = '#fff0b8'; for (let i = 0; i < 8; i++) { const x = i * 64 + 32; for (const [y, r] of [[70, 26], [186, 26]]) { for (let p = 0; p < 8; p++) { const a = p / 8 * 6.283; g.globalAlpha = .75; g.beginPath(); g.ellipse(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, r * .42, r * .19, a, 0, 7); g.lineWidth = 2; g.stroke(); g.globalAlpha = .35; g.fill() } g.globalAlpha = .9; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.stroke() } g.globalAlpha = .7; for (const y of [8, 128, 248]) { g.beginPath(); g.arc(x - 16, y, 5, 0, 7); g.arc(x + 16, y, 5, 0, 7); g.fill(); g.stroke() } } g.globalAlpha = .6; g.lineWidth = 3; for (const y of [20, 116, 140, 236]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() } g.globalAlpha = 1; noise(g, w, h, 2500, .10, 2, ['#4a2a05', '#fff'], R) });
  return T = { wood, brass };
}
export function parasol(b, m, a, c2 = '#f2c14a', r = 1.0) {   // muthukuda: silk parasol with a gold fringe
  const N = 16, rows = [], rim = [], fr = [], k = v => new THREE.Vector3(...v).applyMatrix4(m).toArray(); for (let j = 0; j <= 4; j++) { const t = j / 4, q = []; for (let i = 0; i <= N; i++) { const an = i / N * 6.2832, rr = r * Math.sin(t * 1.35) / Math.sin(1.35) * (1 - .03 * (i % 2)); q.push(k([Math.cos(an) * rr, .46 * Math.cos(t * 1.42) , Math.sin(an) * rr])) } rows.push(q) } rim.push(rows[4]); rim.push(rows[4].map((v, i) => { const an = i / N * 6.2832; return k([Math.cos(an) * r * 1.0, -.10 - .05 * (i % 2), Math.sin(an) * r * 1.0]) }));
  b.sheet(rows.slice(0, 4), a); b.sheet([rows[3], rows[4]], c2); b.sheet(rim, a); b.add(new THREE.SphereGeometry(.07, 8, 6), m.clone().multiply(TRS(0, .5, 0, 0, 0, 0, 1, 2, 1)), c2); b.cyl(.018, .018, 1.9, 5, m.clone().multiply(TRS(0, -.5, 0)), '#caa04a');
}
const TONES = [1.15, 1.35, 1.5, 1.7, 1.9, 1.25], HB = ['#fff', '#fff'];
export class Boat {
  // o: { hull, trim, team, sash, silk, detail } colours; detail 0 near, 1 light
  constructor(o) { this.o = o; this.g = new THREE.Group(); this.phase = 0; this.sync = 1; this.b = new THREE.Group(); this.g.add(this.b); this.parts = []; this.hull() }
  hull() {
    const o = this.o, X = textures(), B = this.b, NZ = 76, NA = 9, zs = Array.from({ length: NZ + 1 }, (_, i) => { const t = i / NZ; return lerp(BOW, STERN, t) });
    const out = new Build(), inn = new Build(), br = new Build(), cloth = new Build(), sec = (z, k, inset = 0) => { const w = Math.max(.01, half(z) - inset), t = sheer(z), b = keel(z) + inset, a = k * Math.PI / 2; return [Math.sin(a) ** .72 * w, lerp(b, t, 1 - Math.cos(a) ** 1.25), z] };
    for (const s of [1, -1]) {
      const rows = zs.map(z => Array.from({ length: NA + 1 }, (_, k) => { const p = sec(z, k / NA); return [p[0] * s, p[1], p[2]] })); if (s > 0) rows.forEach(r => r.reverse()); const st = out.p.length / 3; out.sheet(rows, '#fff'); for (let i = st; i < out.p.length / 3; i++) { out.u[i * 2] = out.p[i * 3 + 2] / 7.5; const z = out.p[i * 3 + 2]; out.u[i * 2 + 1] = (out.p[i * 3 + 1] - keel(z)) / 1.0; const wet = ss(.34, .05, out.p[i * 3 + 1]); for (let c = 0; c < 3; c++) out.c[i * 3 + c] *= 1 - .45 * wet }
      const ir = zs.filter(z => z > -13 && z < 9.6).map(z => Array.from({ length: 6 }, (_, k) => { const p = sec(z, .25 + .75 * k / 5, .05); return [p[0] * s, Math.max(p[1], -.02), p[2]] })); if (s < 0) ir.forEach(r => r.reverse()); inn.sheet(ir, '#b98a5c', {});
      // brass strip under the gunwale, and the plated stern
      const bs = zs.map(z => [0, 1].map(k => [(half(z) + .012) * s * (1 - .02 * k), sheer(z) - .035 - .075 * k, z])); if (s < 0) bs.forEach(r => r.reverse()); br.sheet(bs, '#fff4dc'); for (let i = 0; i < zs.length * 2; i++) { const j = br.u.length / 2 - 1 - i; br.u[j * 2] = br.p[j * 3 + 2] / 2.2; br.u[j * 2 + 1] = (br.p[j * 3 + 1] - sheer(br.p[j * 3 + 2])) * 6.6 + .5 }
      const pz = zs.filter(z => z >= 11.4), pl = pz.map(z => Array.from({ length: 4 }, (_, k) => { const p = sec(z, .60 + .32 * k / 3); return [(p[0] + .014) * s, p[1], z] })); if (s > 0) pl.forEach(r => r.reverse()); const s0 = br.p.length / 3; br.sheet(pl, '#fff4dc'); for (let i = s0; i < br.p.length / 3; i++) { const q = i - s0, row = Math.floor(q / 4), k = q % 4; br.u[i * 2] = row * .24; br.u[i * 2 + 1] = k / 3 * .5 }
      br.tube(zs.filter((_, i) => i % 5 === 0 || i === NZ).map(z => [half(z) * s, sheer(z) + .012, z]), .028, 5, o.trim);
      const pts = []; for (let i = 0; i <= 18; i++) { const z = lerp(11, STERN - .1, i / 18); pts.push([(half(z) + .03) * s, sheer(z) + .02 - .10 * Math.abs(Math.sin(i * 1.05)), z]) } for (let i = 0; i < 90; i++) { const t = i / 89 * 18, a = Math.floor(t), f = t - a, p = pts[a], q = pts[Math.min(18, a + 1)]; cloth.add(new THREE.IcosahedronGeometry(.042, o.detail ? 0 : 1), TRS(lerp(p[0], q[0], f), lerp(p[1], q[1], f), lerp(p[2], q[2], f), i, i * 2), i % 9 < 6 ? '#ff9a1a' : '#fff3d6') }
    }
    // decks fore and aft, floor, benches
    inn.sheet(zs.filter(z => z > -13.2 && z < 9.8).map(z => { const w = half(z) - .1; return [[-w, -.02, z], [w, -.02, z]].reverse() }), '#6b4a2e'); const deck = (a, b, d, c) => inn.sheet(zs.filter(z => z >= a && z <= b).map(z => { const w = half(z) - .01; return [[w, sheer(z) - d, z], [0, sheer(z) - d + .03, z], [-w, sheer(z) - d, z]] }), c); deck(BOW, -12.6, .05, '#7a5230'); deck(9.3, STERN, .10, '#7a5230');
    for (let z = -12.1; z < 9; z += SPC) inn.box(half(z) * 2 - .06, .05, .24, TRS(0, .40, z), '#a87a4c');
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) br.add(new THREE.SphereGeometry(.05, 8, 6), TRS(s * half(12 + i * .75) * .9, sheer(12 + i * .75) + .06, 12 + i * .75), '#fff4dc');
    // the crest at the top of the stern, and the bow cap
    const y = sheer(STERN), z = STERN; for (const [dy, r, h] of [[.03, .13, .13], [.15, .095, .10], [.25, .065, .09], [.34, .035, .09]]) br.add(new THREE.SphereGeometry(r, 12, 8), TRS(0, y + dy, z - .05, 0, 0, 0, 1, h / r * .9, 1), '#fff4dc'); br.add(new THREE.SphereGeometry(.17, 14, 8), TRS(0, y - .16, z + .04, 0, 0, 0, .9, 1.1, .35), '#fff4dc'); br.cyl(.012, .085, 1.0, 8, TRS(0, sheer(BOW) - .10, BOW - .36, -Math.PI / 2 - .12), '#fff4dc'); for (const s of [-1, 1]) br.add(new THREE.SphereGeometry(.055, 8, 6), TRS(s * .10, sheer(BOW + .8) - .16, BOW + .8), '#fff3c0');
    // parasols and their poles amidships, singers' rail
    parasol(cloth, TRS(-.25, 2.75, -2.3, .05), o.silk[0]); parasol(cloth, TRS(.25, 3.15, -.3, -.04, 0, .03), o.silk[1]); if (!o.detail) parasol(cloth, TRS(0, sheer(16.2) + 2.0, 15.9, .1), o.silk[0], '#f2c14a', .8);
    const M = (p) => mat(new THREE.MeshStandardMaterial({ vertexColors: true, ...p })); this.add(out, M({ map: X.wood, color: o.hull, roughness: .30, envMapIntensity: 1.25 })); this.add(inn, M({ map: X.wood, roughness: .62 })); this.add(br, M({ map: X.brass, metalness: .85, roughness: .3, envMapIntensity: 1.5 })); this.add(cloth, M({ roughness: .75, side: THREE.DoubleSide }));
    // a flag that really waves
    const fg = new THREE.PlaneGeometry(1.1, .5, 12, 4).translate(.55, 0, 0), fm = mat(new THREE.MeshStandardMaterial({ color: o.team, roughness: .8, side: THREE.DoubleSide }), s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', 'vec3 transformed = position; float fw = position.x * .32; transformed.z += sin(position.x * 5. - uT * 9.) * fw * .5; transformed.y += sin(position.x * 3. - uT * 7.) * fw * .22 - position.x * .06;') }, 'flag'); const f = new THREE.Mesh(fg, fm); f.rotation.y = -Math.PI / 2 + .25; f.position.set(0, y + 1.05, z - .05); f.castShadow = true; B.add(f); this.parts.push(f); const pm = new THREE.Mesh(new THREE.CylinderGeometry(.016, .02, 1.3, 6).translate(0, y + .65, z - .05), this.parts[2].material); B.add(pm); this.parts.push(pm);
  }
  add(b, m) { const o = new THREE.Mesh(b.geo(), m); o.castShadow = !this.o.detail; o.receiveShadow = true; this.b.add(o); this.parts.push(o); return o }
  async crew(hero) {
    const o = this.o, R = rng(o.seed || 5), L = [], Rr = [], st = [], pick = a => a[Math.floor(R() * a.length)], who = () => ({ tone: pick(TONES), c1: o.team, c2: R() < .8 ? '#f6f1e2' : o.sash, phase: (R() - .5) * 2 });
    for (let i = 0, z = -12.1 + SPC * .5; i < 25; i++, z += SPC) { if (i === 12 || i === 13 || i === 14) continue; const s = .93 + R() * .12, w = half(z), off = cl(w - .36, .07, .36); for (const k of w < .47 ? [i % 2 * 2 - 1] : [-1, 1])   /* one behind the other where the boat is narrow */ (k < 0 ? L : Rr).push({ m: TRS(k * off, -.02, z + .02, 0, Math.PI + k * -.04, 0, s), clip: 'row', ...who() }) }
    st.push({ m: TRS(0, .02, -2.0, 0, Math.PI), clip: 'pole', ...who(), phase: 0 }, { m: TRS(0, .02, -.6, 0, Math.PI), clip: 'pole', ...who(), phase: 0 }); st.push({ m: TRS(.30, .02, -1.3, 0, Math.PI + .2), clip: 'clap', ...who(), phase: .3 }, { m: TRS(-.30, .02, -1.3, 0, Math.PI - .2), clip: 'clap', ...who(), phase: .1 });
    const hz = [10.1, 11.3, 12.5]; hz.forEach((z, i) => st.push({ m: TRS(0, deckY(z), z, 0, Math.PI), clip: 'helm', ...who(), phase: .3 * (i - 1) })); if (!hero) st.push({ m: TRS(0, deckY(13.7), 13.7, 0, Math.PI), clip: 'helm', ...who(), phase: .2 });
    const lod = o.detail ? 1 : 0, sh = !o.detail; if (lod) for (const s of st) if (s.clip === 'pole') s.clip = 'clap';
    // odd helmsmen row on the other side: they go with the mirrored set
    const sl = st.filter((s, i) => !(s.clip === 'helm' && i % 2)), sr = st.filter((s, i) => s.clip === 'helm' && i % 2); this.cr = await Promise.all([makeCrowd('man', lod, [...L.filter(() => 0), ...Rr.map(x => x), ...sr], { flip: true, shadow: sh }), makeCrowd('man', lod, [...L, ...sl], { shadow: sh })]); for (const c of this.cr) this.b.add(c);
    if (hero) { hero.root.position.set(0, deckY(13.6) - .02, 13.6); hero.root.rotation.y = Math.PI; this.b.add(hero.root); this.hero = hero } return this;
  }
  pose(ph, sync) { if (this.cr) for (const c of this.cr) { c.userData.u.phase.value = ph; c.userData.u.spread.value = .012 + (1 - sync) * .16 } }
  free() { for (const p of this.parts) { p.geometry.dispose(); p.material.dispose() } if (this.cr) this.cr.forEach(c => c.userData.free()); this.g.removeFromParent() }
}
export function heroOar() { const b = new Build(); b.cyl(.017, .022, 3.7, 7, TRS(0, -.75, 0), '#a8703a'); const pr = [[0, .03], [.12, .07], [.35, .10], [.65, .095], [.9, .05], [1, .02]], y0 = -3.0; for (const s of [1, -1]) { const r = pr.map(([t, w]) => { const y = y0 + t * .8; const a = [[-w, y, 0], [0, y, .018 * s], [w, y, 0]]; return s > 0 ? a : a.reverse() }); b.sheet(r, '#c23b22') } const m = new THREE.Mesh(b.geo(), mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }))); m.castShadow = true; return m }
