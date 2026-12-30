// Chai Rush: screens, road map, shifts, and phones as kettles.
import * as THREE from 'three';
import { View, isTouch } from './view.js?v=1';
import { Cust, loadModel, STAND } from './cust.js?v=1';
import { Shift, KADAK, TOP, GH, GZ } from './game.js?v=1';
import { createInput } from './input.js?v=1';
import { audio } from './audio.js?v=1';
import { buzz } from './motion.js?v=1';
import { PLACES, PLACE_ORDER, CAST, KINDS, LEVELS, TIPS, KETTLES } from './levels.js?v=1';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), cl = (v, a, b) => Math.max(a, Math.min(b, v));
const store = { get(k, d) { try { const v = localStorage.getItem('cr-' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } }, set(k, v) { try { localStorage.setItem('cr-' + k, JSON.stringify(v)) } catch (e) { } } };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e };
const stars = store.get('stars', {}); if (Q.get('all')) for (const l of LEVELS) stars[l.id] = 7;
const bits = v => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1), total = () => LEVELS.reduce((s, l) => s + bits(stars[l.id] || 0), 0), open = l => l.id === 1 || (stars[l.id - 1] & 1);
let kettle = KETTLES[store.get('kettle', 0)] || KETTLES[0]; if (kettle.stars > total()) kettle = KETTLES[0];
let ctl = store.get('ctl', isTouch ? 'touch' : 'mouse'); if (!(isTouch ? ['touch', 'tilt'] : ['mouse']).includes(ctl)) ctl = isTouch ? 'touch' : 'mouse';

const view = new View($('gl')), world = view.world, G = window.__cr = { view, stars, state: 'load', folk: [], S: null, audio };
const live = () => G.state === 'play' && !G.paused && G.scr == null && G.S && !G.S.auto && !G.S.closing;
const I = G.input = createInput($('gl'), {
  toX: (x, y) => view.toX(x, y), range: () => view.range(), on: live, touch: () => audio.unlock(), shake: p => shake(p),
  xs: () => { const S = G.S, n = S.glasses().filter(g => g.st === 'fill').map(g => g.x); return n.length ? n : S.slots.map(s => s.gx) },
});
addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());

// ---------------------------------------------------------------- screens
const SCR = ['home', 'map', 'intro', 'over', 'pause', 'how', 'rack', 'join', 'camS', 'pad'];
function show(id) { for (const s of SCR) $(s).classList.toggle('on', s === id); $('hud').classList.toggle('on', G.state === 'play' && !id); document.body.classList.toggle('play', !id); G.scr = id; audio.duck(!!id && id !== 'home') }
const loading = (on, t) => { if (t) $('loadT').textContent = t; $('load').classList.toggle('off', !on) };
const starRow = v => '<span class="s">' + [1, 2, 4].map(b => `<i class="star${v & b ? ' y' : ''}"></i>`).join('') + '</span>';
const tap = (id, f) => { $(id).onclick = e => { audio.unlock(); audio.ui(); f(e) } };
const PITCH = { maushi: 1.25, zoya: 1.6, meena: 1.35, rhea: 1.45, kabir: 1.5, salim: .95, pawar: .8, iyer: .9, bhola: .85, dev: 1, sethi: .9 }, pt = c => PITCH[c.name] || 1, pan = x => cl(x * .8, -1, 1);

// ---------------------------------------------------------------- people
const pool = {};
const person = n => pool[n] = pool[n] || loadModel(n).then(g => { const c = new Cust(n, g); view.scene.add(c.root); return c }).catch(e => { delete pool[n]; throw e });
async function stage(place, who) {
  const change = G.place !== place, names = PLACES[place].who, first = names.slice(0, 4); if (who && !first.includes(who)) first.push(who); if (change || (who && !G.folk.some(c => c.name === who))) loading(true, change ? 'Setting up at ' + PLACES[place].name : 'One moment'); else return;
  await new Promise(r => setTimeout(r, 30)); clearShift(); const [, tara, ...got] = await Promise.all([world.load(place), G.me || loadModel('tara'), ...first.map(person)]); if (!G.me) { G.me = tara; view.setArm(tara); view.setKettle(kettle.d) }
  for (const c of G.folk) if (!got.includes(c)) { c.root.visible = false; c.free = true } G.folk = got; G.pool = got.filter(c => names.includes(c.name)); G.place = place; const token = G.tok = {}; view.r.compile(view.scene, view.cam); loading(false); view.cut = true;
  (async () => { for (const n of names.slice(4)) { if (G.tok !== token) return; const c = await person(n); if (G.tok !== token) return; if (!G.folk.includes(c)) { G.folk.push(c); c.free = true; c.root.visible = false } if (!G.pool.includes(c)) G.pool.push(c) } })().catch(() => { });
}
function clearShift() { view.clear(); for (const c of G.folk) { c.root.visible = false; c.free = true; c.path = []; c.done = null; c.cup = null; c.slot = null; c.set('away') } G.S = null; for (const b of bubs) b.className = 'bub'; $('pops').textContent = '' }

// ---------------------------------------------------------------- words on the screen
const call = (t, s = '') => { const c = $('call'); c.innerHTML = t + (s ? `<small>${s}</small>` : ''); c.classList.remove('go'); void c.offsetWidth; c.classList.add('go') };
const hint = (t, ms = 2600) => { const h = $('hint'); clearTimeout(hint.t); if (!t) return h.classList.remove('on'); h.textContent = t; h.classList.add('on'); hint.t = setTimeout(() => h.classList.remove('on'), ms) };
const v3 = new THREE.Vector3();
function pop(t, x, y, z, col) { const p = view.project(v3.set(x, y, z)), e = el('div', 'pop', t); e.style.left = cl(p.x, 60, innerWidth - 60) + 'px'; e.style.top = p.y + 'px'; e.style.color = col; $('pops').append(e); setTimeout(() => e.remove(), 850) }
const pads = (t, d) => { if (G.big && ctl === 'phone') G.big.emit(t, d) }, demo = () => G.kind === 'demo';
const feel = (ms, t, c) => { if (demo()) return; if (ctl === 'phone') pads('say', { t, b: ms, c }); else buzz(ms) };

// ---------------------------------------------------------------- what the stall tells us
const COL = ['#ff8a6a', '#fff3da', '#ffd23f'], gy = TOP + GH + .05; let gurg = 0;
const on = {
  order(s) { if (!demo()) audio.hello(pan(s.x), pt(s.cust)); audio.clink(pan(s.x), .4); if (demo()) return; const k = s.order.kind; if (!G.seen[k]) { G.seen[k] = 1; if (k === 'long' && G.level && G.level.id > 5) hint('Long pour: lift the kettle high'); } },
  judge(g, why, q) { if (q) audio.good(q, G.S.streak - 1, pan(g.x)); else audio.bad(pan(g.x)); if (q === 2) view.fx.drop(g.x, TOP + GH, g.z, 12, '#ffd23f', .35, .9, .55, 2.5); if (demo()) return; pop(why, g.x, gy, g.z, COL[q]); feel(q === 2 ? 45 : q ? 25 : 80, why, q ? 'ok' : 'bad'); if (g.st === 'mix' && !G.seen.sh) { G.seen.sh = 1; hint(SHAKE() + ' to mix the spices') } },
  mix(m) { audio.shake(); view.fx.drop(m.x, TOP + GH, m.z, 4, '#e0a04a', .2, .6, .4) }, mixed(m) { audio.mixed(pan(m.x)); view.fx.drop(m.x, TOP + GH, m.z, 14, '#ffb03a', .35, .9, .6, 2.5); if (!demo()) pop('Mixed', m.x, gy, m.z, '#ffd23f') },
  brew(v) { audio.brew(v) }, low() { if (!demo()) hint('Kettle is low. ' + SHAKE() + ' to brew more') }, dry() { if (!demo()) hint('Empty! ' + SHAKE() + ' to brew more') },
  plop(g, b) { view.rumble = view.rumble || 0; if (performance.now() - gurg > 55) { gurg = performance.now(); if (!demo()) audio.gurgle(g.lvl, pan(g.x), G.S.k.h) } if (Math.random() < .25) view.fx.drop(b.x, b.y + .01, b.z, 1, '#c97a3a', .12, .5, .3) },
  spill(x, z, q) { view.fx.puddle(x, z, q); if (Math.random() < .5) view.fx.drop(x, TOP + .01, z, 2, '#b8652a', .3, .5, .3); if (!demo() && performance.now() - (G.spT || 0) > 90) { G.spT = performance.now(); audio.splash(pan(x)) } },
  spoil(g) { audio.splash(pan(g.x)); audio.bad(pan(g.x)); view.fx.drop(g.x, TOP + GH, g.z, 16, '#b8652a', .45, .9, .5); view.fx.puddle(g.x, g.z + .05, .3); if (!demo()) { pop('Spilled', g.x, gy, g.z, COL[0]); feel(120, 'Spilled', 'bad') } },
  fresh(g) { audio.clink(pan(g.x), .6) },
  served(s, pay, one) { audio.slide(pan(s.x)); if (demo()) return; if (one) pop('One pour!', s.gx, gy + .09, GZ, '#ffd23f') },
  take(s, g) { view.give(g, s.cust); for (const q of s.order.g) if (q !== g) view.drop(q) },
  pay(s, n) { audio.pay(pan(s.x)); audio.aah(pan(s.x), pt(s.cust)); view.fx.coin(s.x, 0, cl(Math.round(n / 14), 1, 6)); if (!demo()) { const m = $('mon'); m.classList.remove('go'); void m.offsetWidth; m.classList.add('go') } },
  clear(o) { for (const g of o.g) view.drop(g) },
  angry(s, c) { audio.angry(pan(s.x)); if (demo()) return; view.shake = .8; pop('Too slow!', s.x, 1.5, STAND, COL[0]); feel(150, 'Too slow', 'bad'); const n = 3 - G.S.angry; if (n > 0) hint(n === 1 ? 'One more angry customer and the stall closes' : CAST[c.name].name + ' left without paying') },
  rush(v) { audio.hot(v || G.S.kadak > 0); if (!v || demo()) return; audio.rush(); if (G.place === 'station') { audio.horn(); view.rumble = 1; call('The train is in!', 'Everybody wants chai') } else call('Rush!', 'Here they come') },
  kadak(v) { if (demo()) return; audio.kadak(v); audio.hot(v || G.S.rush); $('hud').classList.toggle('gold', v); if (v) { call('Kadak!', 'The kettle stops itself. Double pay'); feel(90, 'Kadak!', 'ok') } },
  machine() { if (!demo()) audio.robot() }, bell(lost) { if (demo()) return; audio.gong(); $('hud').classList.remove('gold'); audio.hot(0); call(lost ? 'Stall closed' : 'Time!', lost ? 'Three people left angry' : '') }, gone() { },
  end(r) { if (demo()) return demoShift(); finish(r) },
};
view.fx.onCoin = () => audio.coin((Math.random() - .5) * .6);
const SHAKE = () => ctl === 'touch' ? 'Tap Shake' : ctl === 'mouse' ? 'Press S or click Shake' : ctl === 'cam' ? 'Shake your hand side to side' : 'Shake the phone';
function shake(p = 1) { if (!live()) return; const r = G.S.shake(p); if (r) buzz(15); else audio.shake() }

// ---------------------------------------------------------------- hud
const ART = (k, sc) => { const K = KINDS[k], y = 32 - 28 * K.line, w = u => 3.2 - 0 + (1 - u) * 3; const t = (32 - y) / 28; return `<svg viewBox="0 0 26 34"><path d="M${6.2 - 3 * t} ${y}H${19.8 + 3 * t}L19.8 32H6.2z" fill="#c1702f"/>${k === 'long' ? `<rect x="${5 - 2 * t}" y="${y - 5}" width="${16 + 4 * t}" height="5.5" rx="2.5" fill="#f3dcb0"/>` : ''}<path d="M2.5 3h21L20 32H6z" fill="none" stroke="#2c1c10" stroke-width="2.2" stroke-linejoin="round"/>${K.mix ? '<path d="M13 14l1.7 4 4.3.3-3.3 2.8 1 4.2L13 23l-3.7 2.3 1-4.2L7 18.300l4.300-.3z" fill="#ffd23f"/>' : ''}${k === 'long' ? '<path d="M13 28V17m-4 4 4-4 4 4" stroke="#fff3da" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' : ''}</svg>` };
const bubs = []; for (let i = 0; i < 4; i++) { const b = el('div', 'bub'); $('bubs').append(b); bubs.push(b) } $('kadB').innerHTML = '<u></u>'.repeat(KADAK); const pips = [...$('kadB').children], hearts = [...$('hrt').children];
const txt = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t };
function hud() {
  const S = G.S, c = S.cfg; if (c.vs) { txt('mon', String(S.cups)); txt('prT', 'QuikCup ' + S.machine); $('prB').style.width = cl(50 + (S.cups - S.machine) * 5, 4, 100) + '%'; $('prog').classList.toggle('ok', S.cups > S.machine) } else if (c.endless) { txt('mon', '₹' + S.money); txt('prT', 'Best ₹' + store.get('best', 0)); $('prB').style.width = cl(S.money / Math.max(1, store.get('best', 0)), 0, 1) * 100 + '%' } else { txt('mon', '₹' + S.money); txt('prT', 'Goal ₹' + c.goal); $('prB').style.width = cl(S.money / c.goal, 0, 1) * 100 + '%'; $('prog').classList.toggle('ok', S.money >= c.goal) }
  const T = c.endless ? S.t : Math.ceil(S.left), m = `${Math.floor(T / 60)}:${String(Math.floor(T % 60)).padStart(2, '0')}`; txt('tim', m); const hot = !c.endless && S.left < 10.5; $('tim').classList.toggle('hot', hot); if (hot && G.tk !== T && T > 0 && !S.closing) { G.tk = T; audio.tick() } hearts.forEach((h, i) => h.classList.toggle('x', i >= 3 - S.angry));
  const q = c.mission; $('mis').style.display = q ? '' : 'none'; if (q) { const v = Math.min(q.n, S.S[q.k]), d = v >= q.n; txt('mis', d ? 'Done: ' + q.t : `${q.t} (${v}/${q.n})`); if (d && !G.mdone) { G.mdone = true; audio.star(2); call('Mission done', q.t) } $('mis').classList.toggle('done', d) }
  $('kad').classList.toggle('on', S.kadak > 0); txt('kadT', S.kadak > 0 ? 'Kadak! ' + Math.ceil(S.kadak) : S.mult > 1 ? `${S.streak} in a row, pay ×${S.mult}` : 'Kadak'); $('kadB').style.display = S.kadak > 0 ? 'none' : ''; pips.forEach((p, i) => p.classList.toggle('y', i < S.kN)); const h = 30 * S.chai; $('chL').setAttribute('y', 54 - h); $('chL').setAttribute('height', h); $('chai').classList.toggle('low', S.chai < .16); $('shk').classList.toggle('need', S.chai < .16 || S.glasses().some(g => g.st === 'mix'));
  const lim = $('mis').offsetTop + ($('mis').offsetHeight || 0), base = innerWidth < 760 ? lim + 6 : innerHeight < 460 ? 56 : 74;
  bubs.forEach((b, i) => { const s = S.slots[i], o = s && s.order; if (!o) { if (b.o) { b.o = null; b.className = 'bub' } return } if (b.o !== o) { b.o = o; b.sv = 0; b.innerHTML = `<div>${ART(o.kind).repeat(o.n)}</div><b><i></i></b>`; b.bar = b.lastChild.firstChild; b.className = 'bub on' } if (o.state === 'served' && !b.sv) { b.sv = 1; b.className = 'bub on ok'; b.innerHTML = `<div>₹${o.total}</div>` } const m = cl(o.t / o.pat, 0, 1); if (!b.sv) { b.bar.style.width = (1 - m) * 100 + '%'; b.bar.style.background = m > .72 ? '#d8371f' : m > .42 ? '#ef9a1c' : '#2f9e62'; b.classList.toggle('mad', m > .78) } const p = view.project(s.cust.headTop(v3)), w = b.offsetWidth, H = b.offsetHeight; b.style.transform = `translate(${cl(p.x - w / 2, 6, innerWidth - w - 6).toFixed(1)}px,${Math.max(base, p.y - H - 10).toFixed(1)}px)` });
}

// ---------------------------------------------------------------- shifts
const lay = () => view.port ? { xs: [-.5, 0, .5], gx: [-.31, 0, .31], gd: .098, far: 1.7 } : { xs: [-.87, -.29, .29, .87], gx: [-.645, -.215, .215, .645], gd: .105, far: 2.6 };
function newShift(cfg, auto) { clearShift(); const S = G.S = new Shift({ cfg, ...lay(), pool: G.pool, kettle, on, auto, skill: typeof auto === 'number' ? auto : .85 }); S.stream = view.stream; view.half = S.gx[S.gx.length - 1] + S.gd + .06; if (!auto) { I.stop(); S.input = I } return S }
const demoShift = () => { newShift({ time: 3600, goal: 1e9, mix: { cut: 3, full: 2, long: 2 }, max: 3, gap: 2.8, pat: 40, tol: .12, rush: [] }, .97) };
async function home() { G.state = 'home'; G.kind = 'demo'; G.level = null; show('home'); const n = LEVELS.filter(l => stars[l.id] & 1).length, l = LEVELS[Math.min(n, 11)]; $('bStory').textContent = n ? 'Continue the story' : 'Open the stall'; const p = Q.get('place') || l.place; await stage(p); if (G.state !== 'home') return; view.mode = 'home'; view.showArm(true); demoShift(); audio.music(p); audio.hot(0) }
function openMap() {
  G.state = 'map'; show('map'); $('mapN').textContent = `${total()} / 36`; const s = $('mapS'); s.innerHTML = ''; let cur = null;
  for (const pid of PLACE_ORDER) { const P = PLACES[pid], ls = LEVELS.filter(l => l.place === pid), c = el('div', 'pc' + (open(ls[0]) ? '' : ' lock'), `<h2>${P.name}</h2><small>${P.sub}</small>`); c.style.backgroundImage = `url(img/${pid}-s.webp)`; const n = el('div', 'nodes'); for (const l of ls) { const ok = open(l), now = ok && !(stars[l.id] & 1), b = el('button', 'nd' + (ok ? now ? ' now' : '' : ' lock'), `<i style="background-image:url(img/p-${l.say[0]}.webp)"></i><span>${l.id}. ${CAST[l.say[0]].name.replace('Shanta ', '').replace('Constable ', '')}</span>${starRow(stars[l.id] || 0)}`); b.disabled = !ok; b.setAttribute('aria-label', `Shift ${l.id}`); b.onclick = () => { audio.ui(); intro(l) }; n.append(b); if (now) cur = c } c.append(n); s.append(c) }
  if (cur) requestAnimationFrame(() => { s.scrollLeft = Math.max(0, cur.offsetLeft - 24); s.scrollTop = Math.max(0, cur.offsetTop - s.offsetTop - 8) });
}
const CTL = () => isTouch ? [['touch', 'Finger'], ['tilt', 'Tilt'], ['cam', 'Camera']] : [['mouse', 'Mouse or keys'], ['phone', 'Phone as kettle'], ['cam', 'Camera']];
function ctlRow(box) { box.innerHTML = ''; for (const [k, t] of CTL()) { const b = el('button', ctl === k ? 'on' : '', k === 'phone' && G.big && G.nPad ? 'Phone connected' : t); b.onclick = () => { audio.ui(); pick(k, () => ctlRow(box)) }; box.append(b) } }
async function pick(k, back) {
  if (k === 'phone') { if (!(G.big && G.nPad)) return bigRoom(() => { setCtl('phone'); show('intro'); back() }, () => show('intro')) } else if (k === 'cam') return camera(() => { setCtl('cam'); show('intro'); back() }, () => show('intro')); else if (k === 'tilt') { if (!(await I.setTilt(true))) { alertCard('Motion is blocked for this site. Allow “Motion & Orientation” in the browser settings, or play with your finger.'); return } }
  setCtl(k); back();
}
const alertCard = t => { const p = $('inS'); p.textContent = t };
function setCtl(k) { ctl = k; if (k !== 'tilt') I.setTilt(false); if (k !== 'cam' && G.cam) { G.cam.stop(); G.cam = null } I.mode = k === 'phone' || k === 'cam' ? 'ext' : 'direct'; store.set('ctl', k); I.stop() }
async function intro(l) {
  G.state = 'intro'; G.kind = 'story'; G.level = l; audio.hot(0); await stage(l.place, l.say[0]); clearShift(); view.mode = 'talk'; view.showArm(false); audio.music(l.place); const c = G.talk = G.folk.find(p => p.name === l.say[0]); c.put(0, STAND); c.yaw = 0; c.idle = 1; c.mad = l.say[0] === 'sethi' && l.id === 3 ? .5 : 0; c.set('order'); c.root.visible = true; view.cut = true; show('intro'); audio.hello(0, pt(c));
  $('inT').textContent = `Shift ${l.id}: ${PLACES[l.place].name}`; $('inW').textContent = CAST[l.say[0]].name + ':'; $('inS').textContent = l.say[1]; const v = stars[l.id] || 0; $('inG').innerHTML = [[1, l.vs ? `Serve more glasses than QuikCup in ${l.time} seconds` : `Earn ₹${l.goal} in ${l.time} seconds`], [2, l.mission.t], [4, 'Nobody leaves angry']].map(([b, t]) => `<div class="goal"><i class="star${v & b ? ' y' : ''}"></i>${t}</div>`).join(''); ctlRow($('inC')); const nx = LEVELS[l.id]; if (nx && nx.place !== l.place) world.preload(nx.place);
}
const POUR = { touch: 'Hold your finger under a glass to pour. Lift it off to stop.', mouse: 'Point at a glass and hold the mouse button. Or use ← → and hold Space.', tilt: 'Lean the phone left or right to move. Tip it away from you to pour, level it to stop.', phone: 'Point the phone at a glass and tip its top edge down to pour. Lift it to stop.', cam: 'Move your hand left or right. Lift it above your shoulder to pour, lower it to stop.' };
const HIGH = { touch: 'While you hold, slide your finger up to lift the kettle.', mouse: 'While you pour, move the mouse up to lift the kettle. On keys, hold ↑.', tilt: 'Tip the phone further forward to lift the kettle high.', phone: 'Tip the phone further down to lift the kettle high.', cam: 'Lift your hand higher, above your head.' };
function tip(k, then) { const t = TIPS[k], id = 'tip-' + k + (k === 'pour' || k === 'long' ? ctl : ''); if (Q.get('auto') || Q.get('go') != null) return then(); if (k !== 'pour' && !store.get('tip-pour' + ctl, 0)) return tip('pour', () => tip(k, then)); if (!t || store.get(id, 0)) return then(); store.set(id, 1); const f = s => s.replace('{pour}', POUR[ctl]).replace('{high}', HIGH[ctl]).replace('{shake}', SHAKE()); $('hwT').textContent = t[0]; $('hwS').innerHTML = f(t[1]) + '<br><br>' + f(t[2]); show('how'); $('bHow').onclick = () => { audio.ui(); then() } }
function play(cfg) {
  G.state = 'play'; G.cfg = cfg; G.seen = {}; G.mdone = false; G.tk = null; G.talk = null; G.paused = false; view.mode = 'play'; view.cut = true; view.showArm(true); I.recentre(); $('hud').classList.remove('gold'); show(null); $('tiltB').style.display = isTouch && (ctl === 'touch' || ctl === 'tilt') ? '' : 'none'; tiltLabel(); $('shk').style.display = ctl === 'cam' || ctl === 'phone' ? 'none' : ''; $('camDock').style.display = ctl === 'cam' ? 'block' : 'none'; if (G.cam) $('camDock').append(G.cam.preview); newShift(cfg, Q.get('auto') ? +Q.get('auto') || .9 : 0); audio.gong(); pads('say', { t: 'Tip to pour' }); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { }
}
async function start() { if (ctl === 'tilt' && !I.tilt() && !(await I.setTilt(true))) setCtl('touch'); const l = G.level; tip(l.tip || 'pour', () => play(l)) }
async function endless() { G.kind = 'endless'; G.level = null; const un = PLACE_ORDER.filter(p => open(LEVELS.find(l => l.place === p))), p = Q.get('place') || un[Math.random() * un.length | 0]; if (ctl === 'tilt' && !I.tilt() && !(await I.setTilt(true))) setCtl('touch'); await stage(p); G.kind = 'endless'; clearShift(); audio.music(p); tip('pour', () => play({ endless: 1, time: 0, wind: p === 'ghat' ? .6 : 0, mix: { cut: 1 }, max: 1, gap: 4, pat: 20, tol: .1, rush: [] })) }
function finish(r) {
  G.state = 'over'; G.last = r; I.stop(); audio.end(r.win && !(G.kind === 'endless')); const l = G.level; pads('say', { t: r.win ? 'Well poured!' : 'Shift over' });
  $('ovS').textContent = l && l.vs ? `${r.cups} : ${r.machine}` : '₹' + r.money; $('ovF').innerHTML = `<span><b>${r.cups}</b>glasses</span><span><b>${r.S.perfect}</b>perfect</span><span><b>${r.best}</b>best streak</span>`; const row = $('ovSt'), say = $('ovSay'); row.style.display = 'none'; say.textContent = '';
  if (G.kind === 'story') {
    const b4 = total(), got = r.stars; stars[l.id] = (stars[l.id] || 0) | got; if (!Q.get('all') && !Q.get('auto')) store.set('stars', stars); const nw = KETTLES.find(k => k.stars > b4 && k.stars <= total()), win = r.win; $('ovT').textContent = win ? l.id === 12 ? 'The Golden Kettle is yours!' : 'Shift done' : r.lost ? 'Three people left angry' : l.vs ? 'The machine wins' : 'Not enough money'; if (!win && !l.vs) $('ovS').textContent = `₹${r.money} / ${l.goal}`;
    row.style.display = win ? '' : 'none'; row.innerHTML = [1, 2, 4].map((b, i) => `<i class="star${got & b ? ' y' : ''}" style="animation-delay:${.3 + i * .22}s"></i>`).join(''); if (win) { world.hype = 1;[1, 2, 4].forEach((b, i) => got & b && setTimeout(() => audio.star(i), 1200 + i * 220)) }
    say.innerHTML = (win ? `<span class="who">${CAST[l.win[0]].name}:</span> ${l.win[1]}` : `<span class="who">Shanta Maushi:</span> ${why(r)}`) + (nw ? `<br><br><b>New kettle: ${nw.name}.</b> ${nw.note}` : ''); $('bNext').textContent = win ? l.id < 12 ? 'Next shift' : 'Back to the map' : 'Try again'; $('bNext').onclick = () => { audio.ui(); win ? l.id < 12 ? intro(LEVELS[l.id]) : openMap() : start() }; $('bAgain').style.display = win ? '' : 'none'; $('bAgain').onclick = () => { audio.ui(); start() }; $('bMap').textContent = 'Map'; $('bMap').onclick = () => { audio.ui(); openMap() };
  } else { const b = store.get('best', 0); if (r.money > b && !Q.get('auto')) store.set('best', r.money); $('ovT').textContent = r.money > b ? 'Your best day yet' : 'Stall closed'; say.textContent = b ? `Best so far: ₹${Math.max(b, r.money)}` : ''; $('bNext').textContent = 'Again'; $('bNext').onclick = () => { audio.ui(); endless() }; $('bAgain').style.display = 'none'; $('bMap').textContent = 'Home'; $('bMap').onclick = () => { audio.ui(); home() } }
  party(r); setTimeout(() => { if (G.state === 'over') show('over') }, 1500); show(null);
}
// after a good shift people come back to the counter to cheer
function party(r) { if (!r.win || G.kind === 'endless') return; view.clear(); const xs = view.port ? [-.32, .32] : [-.7, 0, .7]; G.pool.slice(0, xs.length).forEach((c, i) => { c.put(xs[i] * 1.5, -1.6 - i * .15); c.cup = null; c.mad = 0; c.set('walk'); c.go([[xs[i], STAND - .1]], 2, () => c.set('cheer')) }) }
const why = r => r.S.spill > 3 ? 'Half the chai is on the counter, beta. Stop when the ring turns green.' : r.lost ? 'Look at the bars above their heads. Red ones first, always.' : r.S.perfect < 4 ? 'Slow down a little. A perfect glass pays more than two quick ones.' : 'So close. Keep a streak going, they pay more when you do.';
const pause = v => { if (G.state !== 'play') return; G.paused = v; I.stop(); show(v ? 'pause' : null) };
const quit = () => { G.paused = false; $('hud').classList.remove('gold'); audio.hot(0); if (G.kind === 'story') { clearShift(); openMap() } else home() };

// ---------------------------------------------------------------- kettles
const ketSvg = d => `<svg viewBox="0 0 120 100"><path d="M36 38C36 4 88 4 88 38" fill="none" stroke="#2a2320" stroke-width="7" stroke-linecap="round"/><path d="M30 66 8 36l8-5 24 22z" fill="${d.body}"/><path d="M36 40h52l12 46a7 7 0 0 1-7 9H31a7 7 0 0 1-7-9z" fill="${d.body}"/><path d="M29 68h66l2 8H27z" fill="${d.band}"/><path d="M40 40a22 9 0 0 1 44 0z" fill="${d.band}"/><circle cx="62" cy="28" r="5" fill="${d.knob}"/><path d="M41 48l-6 34" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"/></svg>`;
function rack() { show('rack'); const g = $('rackG'); g.innerHTML = ''; for (const p of KETTLES) { const ok = total() >= p.stars, b = el('button', 'kt' + (kettle === p ? ' on' : '') + (ok ? '' : ' lock'), ketSvg(p.d) + `<b>${p.name}</b>${ok ? p.note : `Needs ${p.stars} stars`}`); b.disabled = !ok; b.onclick = () => { kettle = p; store.set('kettle', p.id); view.setKettle(p.d); audio.clink(0); rack() }; g.append(b) } }

// ---------------------------------------------------------------- phone as the kettle (this is the big screen)
const LINK = c => location.origin + location.pathname + (Q.get('peer') ? '?peer=' + Q.get('peer') : '') + '#join-' + c;
async function qr(url) { try { if (!window.qrcode) await new Promise((a, b) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = a; s.onerror = b; document.head.append(s) }); const q = window.qrcode(0, 'M'); q.addData(url); q.make(); return `<div style="width:190px;height:190px;background:#fff;border-radius:12px;padding:4px;flex:none">${q.createSvgTag({ scalable: true, margin: 2 })}</div>` } catch (e) { return '' } }
const joinCard = (title, body, buttons) => { $('jnT').textContent = title; $('jnB').innerHTML = body; $('jnE').textContent = ''; const r = $('jnR'); r.innerHTML = ''; for (const [t, f, c] of buttons) { const b = el('button', 'btn ' + (c || ''), t); b.onclick = () => { audio.unlock(); audio.ui(); f(b) }; r.append(b) } show('join') };
async function bigRoom(ok, back) {
  const { host, newCode } = await import('./net.js?v=1'); joinCard('Use your phone as the kettle', '<p class="say">Opening a room…</p>', [['Back', () => { G.onPad = null; back() }, 'line']]); if (!G.big) { const c = G.code = Q.get('code') || newCode(); try { G.big = await host(c) } catch (e) { $('jnE').textContent = 'Could not open a room. Check the internet and try again.'; return } wireBig() }
  if (G.scr !== 'join') return; G.onPad = () => { G.onPad = null; ok() }; if (G.nPad) return G.onPad(); const u = LINK(G.code); $('jnB').innerHTML = `<div class="row" style="flex-wrap:nowrap;gap:20px;margin:14px 0">${await qr(u)}<p class="say" style="margin:0">Point your phone’s camera at this square and open the link.<br><br>Or open Chai Rush on the phone, tap <b>Phone as kettle</b> and type<br><b style="font:400 44px/1.2 Yatra">${G.code}</b></p></div>`;
}
function wireBig() {
  const n = G.big; n.onPeers(p => { G.nPad = p.length; if (!p.length && ctl === 'phone' && G.state === 'play') { I.pour = false; hint('The phone left. Open the link again to reconnect', 6000) } }); n.on('ready', () => { G.nPad = Math.max(1, G.nPad || 0); audio.star(1); if (G.onPad) G.onPad() });
  n.on('k', d => { if (ctl !== 'phone' || !live()) return; I.x = cl(+d.x || 0, -1.15, 1.15) * view.range(); I.pour = !!d.p; I.h = cl(+d.h || 0, 0, 1); I.snap = .10 }); n.on('sh', d => { if (ctl === 'phone') shake(cl(+d.p || 1, .5, 1.5)) });
}
function typeCode(title, text, go, back) { joinCard(title, `<p class="say">${text}</p><p style="margin-bottom:12px"><input class="code" id="codeI" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code"></p>`, [['Join', () => { const c = $('codeI').value.trim().toUpperCase(); if (c.length === 4) go(c); else $('jnE').textContent = 'The code has 4 letters.' }], ['Back', back, 'line']]); $('codeI').focus() }
async function bePad(c) { G.state = 'pad'; clearShift(); audio.music(''); loading(false); show('pad'); const { startPad } = await import('./pad.js?v=1'); G.pad = await startPad(c, why => { typeCode('Phone as kettle', 'Type the code on the big screen.', bePad, home); $('jnE').textContent = why === 'no screen with that code' ? 'No screen with that code. Check the letters.' : 'Could not connect. Try again.' }) }
function bigHome() { if (isTouch) return typeCode('Phone as kettle', 'Open Chai Rush on a laptop or TV, choose <b>Phone as kettle</b> there, then type its code here.', bePad, home); bigRoom(() => { setCtl('phone'); openMap() }, home) }

// ---------------------------------------------------------------- camera
async function camera(ok, back) {
  const { makeWebcam } = await import('./webcam.js?v=1'); show('camS'); $('cmS').textContent = 'Stand where the camera sees you from the waist up. Lift your hand above your shoulder to pour, shake it side to side to mix. Video stays on this device.'; const w = G.cam = G.cam || makeWebcam(); $('cmP').innerHTML = ''; $('cmP').append(w.preview, el('div', '', '')); const msg = $('cmP').lastChild, go = $('bCamGo'); go.disabled = !w.st.on; const stop = () => { w.stop(); G.cam = null }; $('bCamX').onclick = () => { audio.ui(); stop(); back() }; $('bCamGo').onclick = () => { audio.ui(); ok() };
  try { await w.start(t => { msg.textContent = t }); msg.textContent = 'Lift one hand. If the yellow dot follows it, you are ready.'; go.disabled = false } catch (e) { msg.textContent = e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site and try again.' : 'The camera did not start on this device.'; stop() }
}
const cs = { x: 0, dir: 0, t: 0 };
function camFeed() { const w = G.cam; if (!w || !w.live()) { I.pour = false; return } const h = w.hand, p = h.L[1] > h.R[1] ? h.L : h.R, t = performance.now(); if (live()) { I.x = p[0] * view.range() * 1.15; I.pour = p[1] > (I.pour ? .16 : .24); I.h = cl((p[1] - .36) / .30, 0, 1); I.snap = .10; const d = p[0] - cs.x; if (Math.abs(d) > .11) { const s = Math.sign(d); if (cs.dir && s !== cs.dir && t - cs.t < 420) shake(1); cs.dir = s; cs.t = t; cs.x = p[0] } else if (t - cs.t > 500) { cs.x = p[0]; cs.dir = 0 } } }

// ---------------------------------------------------------------- buttons
const sndLabel = () => { $('sndW').style.display = audio.on ? '' : 'none'; $('bSnd2').textContent = 'Sound: ' + (audio.on ? 'on' : 'off') }, tiltLabel = () => { $('tiltB').textContent = 'Tilt: ' + (I.tilt() ? 'on' : 'off') };
tap('bStory', () => { const n = LEVELS.filter(l => stars[l.id] & 1).length; n ? openMap() : intro(LEVELS[0]) }); tap('bEnd', endless); tap('bBig', bigHome); tap('bRack', rack); tap('bGo', start); tap('bBack', openMap); tap('bPause', () => pause(true)); tap('bRes', () => pause(false)); tap('bQuit', quit); for (const b of ['bSnd', 'bSnd2']) tap(b, () => { audio.on = !audio.on; sndLabel() }); document.querySelectorAll('[data-home]').forEach(b => b.onclick = () => { audio.ui(); home() });
$('tiltB').onclick = async () => { audio.ui(); const v = !I.tilt(); if (await I.setTilt(v)) { ctl = v ? 'tilt' : 'touch'; store.set('ctl', ctl); I.stop(); hint(v ? 'Lean to move, tip away from you to pour' : 'Hold under a glass to pour') } else hint('Motion is blocked for this site'); tiltLabel() };
$('shk').addEventListener('pointerdown', e => { e.preventDefault(); audio.unlock(); shake(1) });
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { if (G.state === 'play') pause(!G.paused) } }); document.addEventListener('visibilitychange', () => { audio.sleep(document.hidden); if (document.hidden && G.state === 'play' && !G.paused && G.scr == null) pause(true) }); addEventListener('contextmenu', e => e.preventDefault()); sndLabel();

// ---------------------------------------------------------------- the clock
let stroll = 2; const cupAt = new THREE.Vector3();
function step(dt) {
  if (G.state === 'pad') return; const S = G.S, halt = G.paused || G.scr === 'how' || G.scr === 'intro' && !S; if (ctl === 'cam') camFeed(); I.update(dt);
  if (S && !G.paused && G.scr !== 'how' && G.state !== 'over') { const n = Math.max(1, Math.ceil(dt / .0168)); for (let i = 0; i < n && G.S === S; i++) S.update(dt / n, view.stream) } else if (S && G.state === 'over') { S.input = { x: S.k.x, pour: false, h: 0 }; view.stream.update(dt, v3, v3, 0, 0, b => { if (b.y < TOP) b.dead = 1 }) }
  if (G.paused) dt = 0; const C = G.S;
  for (const c of G.folk) { const s = c.slot, o = s && s.order; if ((c.state === 'take' || c.state === 'drink') && o && o.cust === c) { const m = view.gl.get(o.g[0]); c.cupAt = m && !m.held ? m.g.position : c.cup ? c.cup.position : null } else c.cupAt = null }
  // somebody who isn't buying walks past
  stroll -= dt; if (stroll < 0 && C && G.pool) { stroll = 2.5 + Math.random() * 4; const f = G.pool.filter(c => c.free); if (f.length > 2) { const c = f[Math.random() * f.length | 0], s = Math.random() < .5 ? -1 : 1, z = -1.9 - Math.random() * 1.0, d = 3.2 - z * .6; c.put(s * d, z); c.yaw = -s * Math.PI / 2; c.mad = 0; c.cup = null; c.slot = null; c.set('walk'); c.go([[-s * d, z + (Math.random() - .5) * .4]], 1.1 + Math.random() * .5, () => { c.free = true; c.root.visible = false; c.set('away') }) } }
  view.frame(dt, S, { folk: G.folk, talk: G.talk }); if (S && G.state === 'play') hud();
}
Object.defineProperty(G, 'ctl', { get: () => ctl }); let last = 0; const stopM = Q.get('stop') != null; function loop(t) { requestAnimationFrame(loop); const ms = t - last; last = t; if (ms > 0) { view.pace(ms); step(Math.min(.05, ms / 1000)) } } G.step = (n = 1, dt = 1 / 60) => { const r = view.r.render; for (let i = 0; i < n; i++) { if (i < n - 1) view.r.render = () => { }; step(dt); view.r.render = r } };
Object.assign(G, { intro, play, start, home, openMap, endless, pause, finish, LEVELS, setCtl, shake, stage, rack, show, camFeed });
(async () => {
  const j = /^#join-([A-Za-z]{4})/.exec(location.hash); if (j) return bePad(j[1].toUpperCase()); if (!stopM) requestAnimationFrame(loop);
  try { const n = +Q.get('level'); if (n) { G.level = LEVELS[n - 1]; await intro(G.level); if (Q.get('go') != null) await start() } else if (Q.get('endless') != null) await endless(); else await home(); G.ready = true } catch (e) { console.error(e); $('loadT').textContent = 'Could not load the stall. Check the internet and reload.'; loading(true) }
})();
