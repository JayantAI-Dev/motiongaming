// The workbench: the gun turns in the light, one changes its pieces and sees at once what that gives and what it takes.
import * as THREE from 'three';
import { WEAPONS, FIRST } from './config/weapons.js?v=2';
import { ATTACH, SLOTS } from './config/attachments.js?v=2';
import { FINDS } from './config/finds.js?v=2';
import { arm, bars, options, worn, locked } from './arms.js?v=2';
import { buildGun } from './guns.js?v=2';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), copy = o => JSON.parse(JSON.stringify(o));
// x: { $, G, g, save, keep, only, click, sfx, all (everything open), missions, hands () }
export function bench(x) {
  const { $, G, g, save } = x, st = { id: null, slot: 'optic', try: null, was: null, back: null, yaw: .5, pit: .16, turn: 1, z: 0 }; let sc = null, cam, piv, gun = null, key = '';
  const own = () => { const L = save.load = save.load || { long: FIRST.long, side: FIRST.side, att: {} }; L.att = L.att || {}; save.sets = save.sets || [null, null, null]; return L };
  const lock = p => x.all ? null : locked(p, save.trek || {}, save.found || []), why = n => n.trek ? `After mission ${n.trek}, ${x.missions[n.trek - 1].name}` : n.stars ? `${n.stars} more star${n.stars > 1 ? 's' : ''}` : `In a case ${FINDS.find(f => f.id === n.find).where}`;
  // only what is unlocked goes into a mission
  const clean = id => { const a = { ...(own().att[id] || {}) }; for (const s in a) if (!ATTACH[a[s]] || lock(ATTACH[a[s]])) delete a[s]; return a };
  const load = () => { const L = own(); return [['long', 1], ['side', 2]].map(([k, s]) => { const id = WEAPONS[L[k]]?.slot === s && !lock(WEAPONS[L[k]]) ? L[k] : FIRST[k]; return { id, att: clean(id) } }) };
  const A = (t = st.try) => arm(st.id, t ? { ...clean(st.id), [st.slot]: t } : clean(st.id));
  function stage() {
    sc = new THREE.Scene(); const c = document.createElement('canvas'); c.width = 512; c.height = 256; const q = c.getContext('2d'), r = q.createRadialGradient(256, 118, 10, 256, 128, 300); r.addColorStop(0, '#5b5348'); r.addColorStop(.45, '#2b2a29'); r.addColorStop(1, '#0d1116'); q.fillStyle = r; q.fillRect(0, 0, 512, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; sc.background = t;
    const sun = new THREE.DirectionalLight('#ffe2bd', 8), rim = new THREE.DirectionalLight('#a9c8e8', 6); sun.position.set(-1, 1.6, 1.2); rim.position.set(1.2, .8, -1.4); sc.add(sun, rim, new THREE.HemisphereLight('#c9d6e2', '#6b5640', 3.4)); cam = new THREE.PerspectiveCamera(26, 1, .05, 10); piv = new THREE.Group(); sc.add(piv)
  }
  function put() { const a = A(); if (a.key === key) return; key = a.key; if (gun) { piv.remove(gun); gun.traverse(o => o.geometry?.dispose()) } gun = buildGun(a, x.hands().M); piv.add(gun); const u = gun.userData; for (const [n, s] of [['leg0', -1], ['leg1', 1]]) if (u[n]) u[n].rotation.set(.12, 0, s * .28); const b = new THREE.Box3().setFromObject(gun), m = b.getCenter(new THREE.Vector3()); gun.position.set(-m.x, -m.y, -m.z); st.len = b.max.z - b.min.z }
  function draw(dt) {
    if (!sc) return; put(); if (st.turn && !st.grab) st.yaw += dt * .22; const W = innerWidth, H = innerHeight, wide = W > H, r = g.r; sc.environment = g.scene.environment; sc.environmentIntensity = 2; const L = wide ? $('bnL').getBoundingClientRect().right : 0, R = wide ? $('bnR').getBoundingClientRect().left : W, T = $('bnH').getBoundingClientRect().bottom, B = wide ? H - 60 : $('bnL').getBoundingClientRect().top, w = Math.max(80, R - L), h = Math.max(80, B - T); cam.aspect = W / H; const half = Math.tan(cam.fov * Math.PI / 360); st.z += ((st.len || 1) - st.z) * Math.min(1, dt * 6 + (st.z ? 0 : 1)); const d = Math.max(st.z * .53 / (half * w / H), .24 / (half * h / H)) + st.z * .10; cam.setViewOffset(W, H, W / 2 - (L + R) / 2, H / 2 - (T + B) / 2, W, H); cam.position.set(Math.cos(st.yaw) * Math.cos(st.pit) * d, Math.sin(st.pit) * d, Math.sin(st.yaw) * Math.cos(st.pit) * d); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
    const o = [r.autoClear, r.outputColorSpace, r.toneMapping]; r.autoClear = true; r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.setRenderTarget(null); r.render(sc, cam); [r.autoClear, r.outputColorSpace, r.toneMapping] = o
  }
  // the words and the numbers
  function show() {
    const L = own(), W = WEAPONS[st.id], on = worn(st.id, clean(st.id)); $('bnT').textContent = W.name; $('bnK').textContent = `${W.kind}. ${W.text}`;
    $('bnG').innerHTML = Object.entries(WEAPONS).map(([id, w]) => { const n = lock(w); return `<button data-g="${id}" class="${id === st.id ? 'on' : ''}${n ? ' lk' : ''}"><b>${w.name}</b><small>${n ? why(n) : L[w.slot === 1 ? 'long' : 'side'] === id ? 'You carry this' : w.kind}</small></button>` }).join(''); $('bnG').querySelectorAll('button').forEach(b => b.onclick = () => pick(b.dataset.g));
    const S = SLOTS.filter(([s]) => options(st.id, s).length > 1 || (s !== 'optic' && s !== 'ammo' && s !== 'skin' && options(st.id, s).length)); if (!S.some(s => s[0] === st.slot)) st.slot = S[0][0]; $('bnS').innerHTML = S.map(([s, t]) => `<button data-s="${s}" class="${s === st.slot ? 'on' : ''}">${t}</button>`).join(''); $('bnS').querySelectorAll('button').forEach(b => b.onclick = () => { st.slot = b.dataset.s; st.try = st.was = null; x.sfx('ui', { v: .4, dry: 1 }); show(); $('bnO').scrollTop = 0 });
    const none = !['optic', 'ammo', 'skin'].includes(st.slot), O = [...(none ? [''] : []), ...options(st.id, st.slot)]; $('bnO').innerHTML = O.map(a => { const p = ATTACH[a], n = p && lock(p), sel = (on[st.slot] || '') === a; return `<button data-a="${a}" class="${sel ? 'on' : ''}${n ? ' lk' : ''}"><b>${p ? p.name : 'As it was made'}</b>${n ? `<small>${why(n)}</small>` : p && p.good ? `<small><i class="up">${p.good}</i><i class="dn">${p.bad}</i></small>` : ''}</button>` }).join('');
    $('bnO').querySelectorAll('button').forEach(b => { const a = b.dataset.a; b.onpointerenter = e => { if (e.pointerType === 'mouse' && !b.classList.contains('on')) { st.try = a || 'none'; st.was = null; stats() } }; b.onpointerleave = () => { if (st.try) { st.try = null; stats() } }; b.onclick = () => { if (b.classList.contains('lk') || b.classList.contains('on')) return x.sfx('bolt', { v: .3, dry: 1, r: 1.5 }); st.was = arm(st.id, clean(st.id)); st.try = null; own().att[st.id] = { ...clean(st.id), [st.slot]: a || null }; x.keep(); x.sfx('magin', { v: .7, dry: 1, r: 1.15 }); show() } });
    const same = i => save.sets[i] && JSON.stringify(save.sets[i]) === JSON.stringify(own()); $('bnF').innerHTML = [0, 1, 2].map(i => `<button data-i="${i}" class="${same(i) ? 'on' : ''}">${save.sets[i] ? `Set ${i + 1}` : `Save as set ${i + 1}`}</button>`).join('') + (st.set != null && save.sets[st.set] && !same(st.set) ? `<button data-w="1">Update set ${st.set + 1}</button>` : '');
    $('bnF').querySelectorAll('button').forEach(b => b.onclick = () => { x.sfx('ui', { v: .5, dry: 1 }); if (b.dataset.w) save.sets[st.set] = copy(own()); else { const i = st.set = +b.dataset.i; if (save.sets[i]) { save.load = copy(save.sets[i]); st.id = load()[0].id } else save.sets[i] = copy(own()) } st.was = null; x.keep(); show() }); $('bnS').querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); $('bnG').querySelector('.on')?.scrollIntoView({ block: 'nearest' }); stats()
  }
  function stats() {
    const now = A(null), to = st.try ? A(st.try) : now, from = st.try ? now : st.was && st.was.id === st.id ? st.was : now, a = bars(from), b = bars(to), num = { Rounds: q => q.mag, Reach: q => Math.round(q.v0) + ' m/s', 'Speed to aim': q => (2.3 / q.ads).toFixed(2) + ' s', Quiet: q => Math.round(q.loud) + ' m' };
    $('bnB').innerHTML = Object.keys(b).map(k => { const u = Math.min(a[k], b[k]) * 100, d = (b[k] - a[k]) * 100; return `<li><span>${k}</span><em><i style="width:${u.toFixed(1)}%"></i>${Math.abs(d) > .4 ? `<i class="${d > 0 ? 'up' : 'dn'}" style="width:${Math.abs(d).toFixed(1)}%"></i>` : ''}</em><b class="${d > .4 ? 'up' : d < -.4 ? 'dn' : ''}">${num[k] ? num[k](to) : Math.round(b[k] * 100)}</b></li>` }).join('')
  }
  function pick(id) { const w = WEAPONS[id]; if (lock(w)) return x.sfx('bolt', { v: .3, dry: 1, r: 1.5 }); st.id = id; st.try = st.was = null; own()[w.slot === 1 ? 'long' : 'side'] = id; x.keep(); x.sfx('bolt', { v: .6, dry: 1, r: w.slot === 2 ? 1.4 : 1 }); show() }
  function open(back) { st.back = back; if (!sc) stage(); st.id = load()[0].id; st.try = st.was = null; key = ''; G.state = 'bench'; x.only('bench'); show() }
  { const z = $('bench'); z.addEventListener('pointerdown', e => { if (e.target.closest('button,#bnL,#bnR')) return; st.grab = [e.pointerId, e.clientX, e.clientY]; z.setPointerCapture(e.pointerId) }); z.addEventListener('pointermove', e => { const q = st.grab; if (!q || q[0] !== e.pointerId) return; st.yaw += (e.clientX - q[1]) * .009; st.pit = cl(st.pit + (e.clientY - q[2]) * .006, -.9, 1.2); q[1] = e.clientX; q[2] = e.clientY; st.turn = 0 }); for (const n of ['pointerup', 'pointercancel']) z.addEventListener(n, () => { st.grab = null }) }
  x.click('bBnX', () => { const b = st.back; g.dirty = true; b && b() });
  return { open, draw, load, st, show }
}
