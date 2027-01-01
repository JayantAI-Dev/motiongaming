// F3: numbers on the screen. F4: the four fixed camera spots, then back to where you were. Loaded only when one of the keys is pressed.
import * as THREE from 'three';
import { U, VER } from './gfx.js?v=3';
import { Roam, EYE } from './roam.js?v=3';
import { Lines } from './lines.js?v=3';
import { SPOTS, CAST, LOOK, TIME } from './config/spots.js?v=3';
const D2 = Math.PI / 180;
export function debug(G) {
  const g = G.g, r = g.r, info = r.info, K = () => G.vl.K, box = document.createElement('pre'), D = { on: false, spot: -1, ms: 16, worst: 0 }; let n = 0, tw = 0, cpu = 0, last = null, keep = null, bench = null;
  box.id = 'dbg'; box.style.cssText = 'position:fixed;z-index:99;left:10px;top:50%;transform:translateY(-50%);margin:0;padding:10px 14px;background:#0b0e12d8;color:#e8e3d6;font:13px/1.5 ui-monospace,Menlo,monospace;pointer-events:none;display:none;white-space:pre'; document.body.append(box);
  // what moves at this moment: by the rules, and the bodies of Rapier that are awake
  const bodies = () => { const h = D.spot >= 0 ? bench : G.h; if (!h || G.state !== 'play' && D.spot < 0) return { men: 0, veh: 0, bul: 0, all: 0 }; const men = h.men.filter(m => m.st !== 'down').length, veh = (h.vehs || []).filter(v => v.v > 0 && !v.done).length, bul = h.bul.filter(b => !b.end).length; const W = K().W, w = W ? W.count().awake : 0; return { men, veh, bul, w, ms: W ? W.ms : 0, all: men + veh + bul + 1 + w } };
  D.read = () => { const b = bodies(); return { calls: last?.calls || 0, tris: last?.triangles || 0, tex: info.memory.textures, geo: info.memory.geometries, prog: info.programs?.length || 0, bodies: b.all, b, size: [g.W, g.H], q: g.Z.name, scale: g.scale } };
  const watch = () => { const w = D.on || D.spot >= 0; info.autoReset = !w; if (!w) info.reset() };
  D.toggle = () => { D.on = !D.on; box.style.display = D.on ? 'block' : 'none'; watch(); n = 0; tw = 0 };
  // called round every frame of the game
  D.before = () => { if (!info.autoReset) info.reset(); cpu = performance.now() };
  D.show = () => { if (D.lines) { D.lines.free(); D.lines = null } else D.lines = new Lines(g.scene) };
  D.after = ms => {
    if (D.lines) { const h = D.spot >= 0 ? bench : G.h; D.lines.o.visible = !!h; if (h) D.lines.frame(h, K().W) }
    if (info.autoReset) return; last = { ...info.render }; const c = performance.now() - cpu; D.cpu = (D.cpu || c) * .9 + c * .1; if (ms < 1000) { D.ms += (ms - D.ms) * .08; D.worst = Math.max(D.worst * .985, ms) } if (!D.on || (tw += ms) < 250) return; tw = 0; const d = D.read();
    box.textContent = `FPS        ${(1000 / D.ms).toFixed(0)}\nframe      ${D.ms.toFixed(1)} ms   worst ${D.worst.toFixed(0)}\nscript     ${D.cpu.toFixed(1)} ms\ndraw calls ${d.calls}\ntriangles  ${(d.tris / 1e6).toFixed(2)} M\ntextures   ${d.tex}\ngeometries ${d.geo}\nbodies     ${d.bodies}   (you, ${d.b.men} men, ${d.b.veh} wheels, ${d.b.bul} bullets, ${d.b.w || 0} falling, ${(d.b.ms || 0).toFixed(1)} ms)\npicture    ${g.W} x ${g.H}   ${g.Z.name}\nspot       ${D.spot < 0 ? 'none, F4 goes on' : SPOTS[D.spot].name + ', F4 goes on'}`
  };
  function place(s) { const h = bench, V = K().L.V, y = V.h(...s.at); h.p = { x: s.at[0], z: s.at[1], y }; h.stance = s.stance || 0; h.eh = EYE[h.stance]; h.eye = [h.p.x, y + h.eh, h.p.z]; h.ay = s.yaw * D2; h.ap = (s.pitch || 0) * D2; h.scope = s.scope || 0; h.sway = [0, 0]; h.v = 0; if (s.look) { const m = h.men.find(m => m.k === s.look), a = h.lookAt([m.x, m.y + 1.2, m.z]); h.ay = a[0]; h.ap = a[1] } g.zoom = s.zoom || 6 }
  // -1 leaves. The mission goes on where it stood
  D.go = async i => {
    const k = K(), was = D.spot; if (D.busy) return; if (!k.L) return; D.busy = 1; if (was < 0) G.bench = () => { }; /* the mission waits while a spot is made ready */ try {
      const V = k.L.V; if (i >= 0 && was < 0) { keep = { h: k.h, S: k.S.h, look: k.lk, zoom: g.zoom, lamps: V.lamps.map(l => l.on), uT: U.uT.value, t: k.S.t, st: G.state, hud: document.getElementById('hud').className }; const M = { id: 0, free: 1, start: [...SPOTS[0].at, 0], res: 30, wind: 1, camps: { bench: [...CAST.men, ...CAST.down] }, steps: [{ text: '', goals: [] }], ammo: [], veh: [{ k: 'jeep', crew: [], v: 6, ...CAST.jeep }] }; await k.cast(M); bench = new Roam(M, V, { seed: 3 }); bench.vehs.forEach(v => { v.v = 0 }); bench.men.slice(CAST.men.length).forEach(m => bench.drop(m, [.5, 0, .8])); bench.ev = []; k.begin(bench); await k.look(LOOK); document.getElementById('hud').classList.remove('on') }
      if (i >= 0) { place(SPOTS[i]); U.uT.value = k.S.t = TIME; k.pick = 0; k.th = 9; k.bob = 0; D.spot = i; G.bench = dt => { g.outM.uniforms.breath.value = 0; k.S.shake = k.S.muz = 0; document.getElementById('ov').getContext('2d').clearRect(0, 0, 1e4, 1e4); k.frame(dt, dt) }; for (let j = 0; j < 40; j++) k.frame.call(k, 1 / 30, 1 / 30) } else if (was >= 0) { D.spot = -1; G.bench = () => { }; V.lamps.forEach((l, j) => l.on = keep.lamps[j]); await k.look(keep.look); if (keep.h && keep.st === 'play') { await k.cast(keep.h.M); k.begin(keep.h); k.S.h = keep.h; V.lamps.forEach(l => { if (!l.on) k.L.lampSet(l.id, 0) }) } else { k.clear(); k.h = k.S.h = null } g.zoom = keep.zoom; U.uT.value = keep.uT; k.S.t = keep.t; document.getElementById('hud').className = keep.hud }
      g.dirty = true; g.wideAt = null; watch(); if (D.spot < 0) G.bench = null
    } finally { D.busy = 0 }
  };
  D.next = () => D.go(D.spot + 1 >= SPOTS.length ? -1 : D.spot + 1);
  // the true cost of one whole frame: the picture is read back, so the graphics card has really finished
  D.time = (n = 16) => { const gl = r.getContext(), p = new Uint8Array(4), F = () => { D.before(); G.bench(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); D.after(16) }; F(); F(); const a = []; for (let i = 0; i < n; i++) { const t = performance.now(); F(); a.push(performance.now() - t) } a.sort((x, y) => x - y); return +a[n >> 1].toFixed(1) };
  // what each part costs here: frames with and without that part take turns, so a machine that gets warm does not spoil the answer. Middle of the differences, in ms. The parts overlap, so they do not add up
  D.costs = (n = 16) => {
    const L = K().L, S = K().S, gl = r.getContext(), px = new Uint8Array(4), o = {}, all = [], F = () => { const t = performance.now(); D.before(); G.bench(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); D.after(16); return performance.now() - t }, mid = a => a.sort((x, y) => x - y)[a.length >> 1], meshes = q => { const l = []; q.traverse(m => { if (m.isMesh) l.push(m) }); return l };
    // two frames each way: the first settles (the mirror is drawn every other frame), both count
    const part = (k, off, on) => { const d = []; for (let i = 0; i < n; i++) { on(); const a = F() + F(); off(); const b = F() + F(); all.push(a / 2); d.push((a - b) / 2) } on(); o[k] = +mid(d).toFixed(1) };
    const hide = (k, l) => { const v = l.map(m => m.layers.mask); part(k, () => l.forEach(m => m.layers.mask = 0), () => l.forEach((m, i) => m.layers.mask = v[i])) }, swap = (k, ob, f, w) => { const own = Object.hasOwn(ob, f), v = ob[f]; part(k, () => ob[f] = w, () => { if (own) ob[f] = v; else delete ob[f] }) };
    F(); F(); part('nothing', () => { }, () => { }); hide('grass', meshes(L.g0).concat(meshes(L.g1))); hide('trees', Object.values(L.kinds).flatMap(q => q.lod.flat())); hide('people', [...S.on.values()].flatMap(p => meshes(p.root))); hide('hands', meshes(S.hands.g)); swap('mirror', L, 'mirror', () => null); swap('shadows', r.shadowMap, 'render', () => { });
    const pass = g.pass; for (const [k, m] of [['fog', g.fogM], ['ao', g.aoM], ['bloom', g.brightM]]) swap(k, g, 'pass', function (a, ...b) { if (a !== m) return pass.call(this, a, ...b) }); const c = performance.now(); for (let i = 0; i < 8; i++) G.bench(1 / 60); o.script = +((performance.now() - c) / 8).toFixed(1); F(); o.frame = +mid(all).toFixed(1); return o
  };
  D.SPOTS = SPOTS; D.THREE = THREE; D.VER = VER; return D
}
