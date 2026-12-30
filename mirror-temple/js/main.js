// Mirror Temple: screens, story map, endless, big screen with a phone, and playing with your hands.
import { View, isTouch, ease } from './view.js?v=1';
import { Chamber } from './game.js?v=1';
import { Moru } from './pieces.js?v=1';
import { createInput } from './input.js?v=1';
import { audio } from './audio.js?v=1';
import { buzz } from './motion.js?v=1';
import { make } from './maker.js?v=1';
import { search, solved } from './optics.js?v=1';
import { PLACES, PLACE_ORDER, LEVELS, GOALS, limit, ENDING } from './levels.js?v=1';
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), cl = (v, a, b) => Math.max(a, Math.min(b, v)), now = () => performance.now(), rad = Math.PI / 180;
const store = { get(k, d) { try { const v = localStorage.getItem('mt-' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } }, set(k, v) { try { localStorage.setItem('mt-' + k, JSON.stringify(v)) } catch (e) { } } };
const stars = store.get('stars', {}); if (Q.get('all')) for (const l of LEVELS) stars[l.id] = stars[l.id] || 7; const bits = v => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1), open = l => l.id === 1 || stars[l.id - 1] & 1, total = () => LEVELS.reduce((s, l) => s + bits(stars[l.id] || 0), 0);
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e }, starRow = v => '<span class="s">' + [1, 2, 4].map(b => `<i class="star${v & b ? ' y' : ''}"></i>`).join('') + '</span>';
const q = Q.get('q') != null ? +Q.get('q') : isTouch && (navigator.hardwareConcurrency || 8) < 5 ? 0 : 1, view = new View($('gl'), q), G = window.__mt = { view, state: 'load', scr: 'load', paused: false };
const NAME = { mirror: 'Mirror', split: 'Glass mirror', prism: 'Prism' };

// ---------------------------------------------------------------- what the chamber says back
const room = G.room = new Chamber(view, {
  select(o) { audio.pick(); moru.look(o.p); pads('sel', { t: o.p.t, a: o.ang, name: NAME[o.p.t] }); if (G.quiet) hush() },
  notch(o, k) { audio.notch(((k % 8) + 8) % 8); if (ctl !== 'pad') buzz(8) }, thunk(o) { audio.thunk(); if (ctl !== 'pad') buzz(16); view.shake = .12; if (G.big && room.sel === o) pads('sel', { t: o.p.t, a: o.ang, name: NAME[o.p.t] }) },
  turned() { hud(); if (G.deep) { G.oil--; oil(); } }, ray() { audio.ray(); if (ctl === 'pad' || ctl === 'cam') room.step(0) },
  lotus(o, n) { if (G.state !== 'play') return; audio.lotus(n); view.spark(o.p.x, .8, o.p.z, 14, '#ffe2a6', 1.1); buzz(30); pads('say', { t: 'A lotus opened.', b: 40 }) }, dim() { audio.dim() },
  gate(o, on) { audio.gate(); view.shake = .5; on && audio.gem() },
  cobra(o) { audio.cobra(); view.shake = .7; buzz(90); say('Moru', 'Careful! She is awake. Take the light off her.', 3800); pads('say', { t: 'You woke a cobra! Take the light off her.', b: 120 }); hud() },
  coin(o) { audio.coin(); view.spark(o.p.x, .9, o.p.z, 26, '#ffc04a', 2); buzz(50); hud(true) }, solved() { win() },
});
const moru = G.moru = new Moru(); moru.root.visible = false; view.scene.add(moru.root); G.onDown = () => audio.unlock(); addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());
const input = createInput($('gl'), G); let ctl = isTouch ? 'touch' : 'mouse';

// ---------------------------------------------------------------- screens
const SCR = ['home', 'map', 'over', 'pause', 'join', 'camS', 'fin', 'pad'];
function show(id) { for (const s of SCR) $(s).classList.toggle('on', s === id); $('hud').classList.toggle('on', G.state === 'play' && !id); G.scr = id }
const loading = (on, t) => { if (t) $('loadT').textContent = t; $('load').classList.toggle('off', !on) }, tap = (id, f) => { $(id).onclick = e => { audio.unlock(); audio.ui(); f(e) } };
const MORU = '<img src="img/moru.webp" alt="">', BOOK = '<svg viewBox="0 0 24 24"><path d="M4 5c3-1.500 6-1 8 1 2-2 5-2.500 8-1v13c-3-1.500-6-1-8 1-2-2-5-2.500-8-1zM12 6v13"/></svg>';
function say(who, t, ms = 0) { clearTimeout(say.t); $('sayW').textContent = who; $('sayT').textContent = t; $('sayI').innerHTML = who === 'Moru' ? MORU : BOOK; $('say').classList.add('on'); G.quiet = false; if (who === 'Moru') audio.moru(); if (ms) say.t = setTimeout(hush, ms); else { say.t0 = now(); say.t = setTimeout(hush, 14000) } setTimeout(() => { G.quiet = true }, 2500) }
const hush = () => { G.quiet = false; clearTimeout(say.t); $('say').classList.remove('on') }; $('say').onclick = hush;
function hud(pop) {
  const l = G.lv; $('hud').classList.toggle('deep', !!G.deep); if (G.deep) { $('hT').textContent = 'Chamber ' + G.deep.n; $('mis').style.display = 'none'; $('trnT').textContent = 'Best ' + store.get('deep', 0); return } $('mis').style.display = '';
  $('hT').textContent = l.name; const g = goalMet(), m = $('mis'); $('misT').textContent = GOALS[l.goal]; m.style.display = l.goal === 'none' ? 'none' : ''; m.classList.toggle('fail', g === false); m.firstElementChild.classList.toggle('y', g === true || g !== false && l.goal !== 'coin'); if (pop) { m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop') } const L = limit(l); $('trnT').textContent = `Turns ${room.turns} of ${L}`; $('trn').firstElementChild.classList.toggle('y', room.turns <= L); $('trn').style.opacity = room.turns <= L ? 1 : .6;
}
const goalMet = () => ({ none: true, coin: room.coin || null, calm: room.woken ? false : null, hint: room.hints ? false : null })[G.lv.goal];
const call = t => { const e = $('call'); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go') };
function twistLabel() { $('bTwist').lastElementChild.textContent = 'Twist: ' + (input.twist ? 'on' : 'off'); $('bTwist').classList.toggle('on', input.twist); $('bTwist').style.display = isTouch && ctl === 'touch' ? '' : 'none' }

// ---------------------------------------------------------------- entering and leaving a chamber
async function enter(ps, place, first) {
  const fresh = view.place !== place; view.fadeTo = 0; await wait(fade.v > .1 ? 260 : 0); if (fresh) loading(true, PLACES[place].name); await wait(40); audio.place(place); try { await view.load(place, PLACES[place]) } catch (e) { console.error(e); $('loadT').textContent = 'Could not load. Check your connection and reload.'; throw e } room.open(ps, PLACES[place]); moru.root.visible = true; moru.calm(); moru.fan = 0; moru.look(null); view.outM.uniforms.vig.value = .42;
  if (fresh) { view.fit(); for (const o of room.o) o.lift = 1; view.r.compile(view.scene, view.cam) } input.drop(); G.state = 'play'; G.paused = false; show(null); hud(); twistLabel(); loading(false); view.alt = { pitch: (view.port ? -21 : -27) * rad, yaw: 0, tan: view.port ? .52 : .34 }; view.shot = { k: first ? 1 : .5, to: 0, sp: 1.5 }; view.fadeTo = 1; hush();
}
const wait = ms => new Promise(r => setTimeout(r, ms)), fade = { v: 0 };
async function play(id) {
  const l = G.lv = LEVELS[id - 1]; G.deep = null; await enter(l.ps, l.place, true); const tok = G.tok = {}; await wait(900); if (G.tok !== tok) return; say(l.who, l.say); pads('say', { t: l.say });
  if (id === 1 || (id < 4 && !store.get('told', 0))) { await wait(2600); if (G.tok !== tok || G.state !== 'play') return; if (!store.get('told', 0)) { store.set('told', 1) } const how = ctl === 'touch' ? input.twist ? 'Hold it with your thumb and turn your phone. Or just tap it to turn one notch.' : 'Tap it to turn one notch, or hold it and drag around it.' : ctl === 'pad' ? 'Hold your phone screen and turn the phone like a dial.' : ctl === 'cam' ? 'Raise one hand to point at the mirror. Raise both to hold it like a wheel, then tip the wheel.' : 'Click the mirror to turn it one notch, or drag around it. The arrow keys work too.'; $('sayT').textContent = (id === 1 ? 'That mirror faces the wrong way. ' : '') + how; clearTimeout(say.t); say.t = setTimeout(hush, 16000) } else if (id === 1) $('sayT').textContent = l.say;
}
function spec(n) { const p = Math.floor((n - 1) / 3) % 4, h = Math.min(6, 2 + Math.floor(n / 2.6)), s = { len: Math.min(6, h), block: n > 1 ? 1 : 0, decoy: n > 4 ? 1 : 0, budget: 3500 }; if (n > 2 && n % 2 && p !== 2) s.split = 1; if (p === 1 || n > 9 && n % 3 === 0) s.portal = 1; if (p === 1 && n > 4 || n > 10) s.cobra = 1; if (p === 2) { s.prism = 1; s.len = Math.max(2, Math.min(5, h - 1)) } if (p === 3) s.gate = 1; if (p === 3 && n > 14) s.prism = 1; return [s, PLACE_ORDER[p]] }
async function deep(n) {
  if (n === 1) G.oil = 12; const [s, place] = spec(n); let m = null; for (let k = 0; k < 6 && !m; k++) m = make(s, (Math.random() * 1e9) | 0, 160, 220); if (!m) m = make({ len: 3, block: 1 }, (Math.random() * 1e9) | 0, 200, 300); const ps = m.ps.filter(p => p.t !== 'shard').map(p => { const c = { ...p }; if (m.best.has(p)) c.s = m.best.get(p); delete c.o; return c }); G.lv = { id: 0, goal: 'none', par: m.par, name: '', ps }; G.deep = { n, par: m.par }; await enter(ps, place, false); oil(); const tok = G.tok = {}; if (n === 1) { await wait(1000); if (G.tok === tok) say('Moru', 'My lamp burns one drop of oil for every mirror you turn. Opening a door fills it up again. How deep can you go?') }
}
const oil = () => { $('oilB').style.width = cl(G.oil / 20, 0, 1) * 100 + '%'; $('oilT').textContent = Math.max(0, G.oil) + ' drops of oil'; $('oilB').style.background = G.oil < 4 ? '#ff7d5a' : '' };
function win() {
  G.state = 'win'; G.tok = null; hush(); const T = room.o.filter(o => o.p.t === 'target'); audio.solve(); buzz(120); pads('say', { t: 'The door is open! Tap your phone for the next one.', b: 200 }); T.forEach((o, i) => { view.stream(o.p.x, o.p.z, o.p.c === 7 ? '#ffd394' : ['', '#ff5a4a', '#4dff80', '', '#5a8cff'][o.p.c], 9); view.spark(o.p.x, .8, o.p.z, 8, '#fff0c8', 1.4) }); view.waking = .0001; moru.cheer(); view.shot.to = view.port ? .42 : .5; view.shot.sp = .9; $('hud').classList.remove('on'); const tok = G.tok = {}, still = () => G.tok === tok; setTimeout(() => { if (still()) { view.petals(PLACES[view.place].petals); view.shake = .5 } }, 2300);
  setTimeout(() => { if (still()) { $('hud').classList.add('on'); for (const k of ['ttl', 'tools', 'bPause', 'oil']) $(k).style.visibility = 'hidden'; call(G.lv.id === 24 ? 'Awake at last' : 'The door opens') } }, 1500);
  setTimeout(() => { if (!still()) return; for (const k of ['ttl', 'tools', 'bPause', 'oil']) $(k).style.visibility = ''; $('hud').classList.remove('on'); G.deep ? deepOver() : over() }, 4600);
}
function over() {
  const l = G.lv, g = goalMet() !== false && !(l.goal === 'coin' && !room.coin), t = room.turns <= limit(l), v = 1 | (g ? 2 : 0) | (t ? 4 : 0); const was = stars[l.id] || 0; stars[l.id] = was | v; store.set('stars', stars); $('ovT').textContent = bits(v) === 3 ? 'Perfect light' : 'The door is open'; $('ovS').textContent = l.name; const R = [['Opened the door', 1], [l.goal === 'none' ? 'Woke the temple' : GOALS[l.goal], g], [`${room.turns} turn${room.turns === 1 ? '' : 's'}, ${limit(l)} or fewer`, t]]; $('ovG').innerHTML = R.map(([a, k], i) => `<div class="${k ? '' : 'no'}"><i class="star${k ? ' y' : ''}" style="animation-delay:${.25 + i * .3}s"></i>${a}</div>`).join(''); let s = 0; R.forEach(([, k], i) => k && setTimeout(() => audio.star(s++), 330 + i * 300));
  const nx = LEVELS[l.id]; $('bNext').textContent = nx ? 'Next door' : 'See the ending'; $('bNext').onclick = () => { audio.ui(); nx ? play(nx.id) : (show('fin'), $('finT').textContent = ENDING) }; $('bAgain').style.display = $('bMap').style.display = ''; $('bAgain').textContent = 'Again'; $('bAgain').onclick = () => { audio.ui(); play(l.id) }; show('over'); if (Q.get('auto')) setTimeout(() => $('bNext').click(), 700);
}
function deepOver(lost) {
  const n = G.deep.n - (lost ? 1 : 0), best = store.get('deep', 0); if (n > best) store.set('deep', n); if (lost) { $('ovT').textContent = 'The lamp went out'; $('ovS').textContent = n ? `You opened ${n} door${n === 1 ? '' : 's'}.` + (n > best ? ' Your best yet!' : ` Your best is ${best}.`) : 'Try to use fewer turns.'; $('ovG').innerHTML = ''; $('bNext').textContent = 'Try again'; $('bNext').onclick = () => { audio.ui(); deep(1) }; $('bAgain').style.display = 'none'; show('over'); return } const add = G.deep.par + 3; G.oil = Math.min(20, G.oil + add); deep(G.deep.n + 1);
}
G.hint = () => { if (G.deep && G.oil < 2) return; const o = room.hint(); if (!o) return; audio.moru(1); say('Moru', o.p.t === 'prism' ? 'This prism belongs like this.' : 'This one belongs just like that.', 2600); hud() };
G.restart = () => { if (G.state !== 'play') return; if (G.deep) { const d = G.lv.ps; room.open(d, PLACES[view.place]); hud() } else { room.open(G.lv.ps, PLACES[view.place]); hud() } hush() };
function home() { G.state = 'home'; G.tok = null; G.deep = null; hush(); show('home'); $('sndW').style.display = audio.on ? '' : 'none'; $('bStory').textContent = total() ? 'Continue' : 'Play' }
async function backdrop() {   // behind the menu: a chamber that is already awake
  const last = [...LEVELS].reverse().find(l => stars[l.id] & 1), place = last ? last.place : 'court', l = LEVELS.find(l => l.place === place && l.ps.filter(p => p.t === 'target').length > 1) || LEVELS[3]; view.fadeTo = 0; if (view.place !== place) loading(true, 'Mirror Temple'); await view.load(place, PLACES[place]); audio.place(place); room.open(l.ps.map(p => p.s != null ? { ...p, a: p.s } : p).filter(p => p.t !== 'shard'), PLACES[place]); for (const o of room.o) { o.lift = 1; o.k = 1 } room.phase = 'show'; view.bmM.uniforms.uReveal.value = 99; moru.root.visible = true; moru.fanTo = 1; view.waking = 30; view.wakeR = 40; view.open = 1; view.env(1); view.alt = { pitch: (view.port ? -31 : -31) * rad, yaw: 0, tan: view.port ? .50 : .46 }; view.shot = { k: 1, to: 1, sp: 1 }; view.fadeTo = 1; loading(false);
}
async function goHome() { stopRemote(); home(); await backdrop() }
function map() {
  $('mapN').textContent = `${total()} of ${LEVELS.length * 3}`; const box = $('mapS'); box.innerHTML = ''; let cur = null; PLACE_ORDER.forEach((p, k) => {
    const P = PLACES[p], L = LEVELS.filter(l => l.place === p), c = el('div', 'pc' + (open(L[0]) ? '' : ' lock'), `<div><h2>${P.name}</h2><small>${P.line}</small></div>`); c.style.backgroundImage = `url(img/${p}-card.webp?v=1)`; const XY = [[12, 80], [27, 34], [44, 74], [60, 28], [75, 72], [90, 30]], n = el('div', 'nodes', `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke" d="M${XY.map(a => a.join(' ')).join(' L')}"/></svg>`);
    L.forEach((l, i) => { const o = open(l), b = el('button', 'nd' + (o ? (stars[l.id] & 1 ? '' : ' now') : ' lock'), `<b>${l.id}</b>${starRow(stars[l.id] || 0)}`); b.style.left = XY[i][0] + '%'; b.style.top = XY[i][1] + '%'; b.setAttribute('aria-label', `${l.id}. ${l.name}`); b.disabled = !o; b.onclick = () => { audio.unlock(); audio.ui(); play(l.id) }; if (o && !(stars[l.id] & 1)) cur = c; n.append(b) }); c.append(n); box.append(c) }); G.state = 'map'; show('map'); if (cur) cur.scrollIntoView({ block: 'center', inline: 'center' });
}

// ---------------------------------------------------------------- big screen and phone, hands
let link = null; const pads = (t, d) => { if (G.big) G.big.emit(t, d) };
async function qr(url) { try { if (!window.qrcode) await new Promise((a, b) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = a; s.onerror = b; document.head.append(s) }); const q = window.qrcode(0, 'M'); q.addData(url); q.make(); return `<div style="width:176px;height:176px;background:#fff;border-radius:12px;padding:4px;flex:none">${q.createSvgTag({ scalable: true, margin: 2 })}</div>` } catch (e) { return '' } }
async function hostRoom() {
  const N = await import('./net.js?v=1'), code = N.newCode(), url = location.href.split('#')[0] + '#join-' + code; $('jnT').textContent = 'Your phone is the mirror'; $('jnE').textContent = ''; $('jnGo').textContent = 'Waiting for your phone'; $('jnGo').disabled = true; $('jnGo').style.opacity = .5; $('jnB').innerHTML = `<p class="say">Scan this with your phone, or open this page on it and enter the code.</p><div class="row" style="gap:20px;margin-bottom:12px">${await qr(url)}<div class="kode">${code}</div></div><button class="btn line" id="jnCode" style="margin-bottom:8px">I have a code</button>`; $('jnCode').onclick = codeEntry; show('join');
  try { link = await N.host(code) } catch (e) { $('jnE').textContent = 'Could not open a room (' + (e.code || 'network') + '). Check the internet and try again.'; return }
  link.on('ready', () => { G.big = link; ctl = 'pad'; $('jnGo').textContent = 'Play'; $('jnGo').disabled = false; $('jnGo').style.opacity = 1; audio.star(1); if (G.scr === 'join') { $('jnE').textContent = ''; $('jnT').textContent = 'Phone connected' } pads('say', { t: 'Connected. Press Play on the big screen.' }); if (G.state === 'play' && room.sel) pads('sel', { t: room.sel.p.t, a: room.sel.ang, name: NAME[room.sel.p.t] }) }); link.on('gr', () => { if (!room.sel) room.step(0); room.grab(room.sel) }); link.on('tn', d => room.turn(+d.v || 0)); link.on('rl', () => room.release()); link.on('nd', d => { if (G.scr === 'over') $('bNext').click(); else room.nudge(d.d < 0 ? -1 : 1) }); link.on('nx', d => room.step(d.d < 0 ? -1 : 1)); $('jnGo').onclick = () => { audio.ui(); map() }; G.linkCode = code;
}
function codeEntry() { $('jnT').textContent = 'Join a big screen'; $('jnB').innerHTML = '<p class="say">Type the four letters from the big screen.</p><input class="code" id="jnI" maxlength="4" autocomplete="off" autocapitalize="characters" aria-label="Code"><p style="height:12px"></p>'; $('jnGo').disabled = false; $('jnGo').style.opacity = 1; $('jnGo').textContent = 'Join'; $('jnGo').onclick = () => { const c = $('jnI').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) { location.hash = 'join-' + c; location.reload() } else $('jnE').textContent = 'The code is four letters.' }; $('jnI').focus() }
function stopRemote() { if (link) { link.leave(); link = null } G.big = null; if (cam) { cam.stop(); cam = null; $('camDock').style.display = 'none'; $('ptr').style.display = 'none' } ctl = isTouch ? 'touch' : 'mouse' }
let cam = null; async function startCam() { const b = $('camGo'); b.disabled = true; $('camE').textContent = ''; try { const { makeWebcam } = await import('./webcam.js?v=1'); const c = makeWebcam(); await c.start(t => { $('camE').textContent = t }); cam = c; G.cam = c; ctl = 'cam'; $('camDock').replaceChildren(c.preview); $('camDock').style.display = 'block'; $('camE').textContent = ''; map() } catch (e) { $('camE').textContent = e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site and try again.' : 'The camera could not start (' + (e.message || e) + ').' } b.disabled = false }
function hands() { if (!cam) return; const h = cam.hand, live = G.state === 'play' && !G.paused && !G.scr && cam.live(), p = $('ptr'); const pt = live && h.mode === 'point'; p.style.display = pt ? 'block' : 'none'; if (pt) { const a = view.toScreen(-3.6, 0, -3.6), b = view.toScreen(3.6, 0, 3.6), x = view.w / 2 + (h.x - .5) * (b[0] - view.w / 2) * 2.1, y = a[1] + (b[1] - a[1]) * h.y; p.style.left = x + 'px'; p.style.top = y + 'px'; if (room.held) room.release(); const o = room.near(x, y, 1.1); if (o && o !== room.sel) { if (hands.o !== o) { hands.o = o; hands.t = now() } else if (now() - hands.t > 220) room.select(o) } } else if (live && h.mode === 'wheel') { if (!room.held) { if (!room.sel) room.step(0); room.grab(room.sel); h.a0 += h.turn; h.turn = 0 } room.turn(h.turn * 1.5) } else if (room.held && h.mode !== 'wait') room.release() }

// ---------------------------------------------------------------- buttons
// phones: ask for motion inside the first tap, so holding a mirror and turning the phone just works
const arm = async () => { if (isTouch && !input.twist && store.get('twist', true)) { await input.setTwist(true); twistLabel() } };
tap('bStory', async () => { const a = arm(); if (!total()) await a; const l = LEVELS.find(l => !(stars[l.id] & 1)); total() ? map() : play(l.id) }); tap('bDeep', async () => { await arm(); deep(1) }); tap('bBig', hostRoom); tap('bCam', () => { show('camS') }); tap('camGo', startCam);
for (const b of document.querySelectorAll('[data-home]')) b.onclick = () => { audio.ui(); if (b.closest('#map') && ctl !== 'touch' && ctl !== 'mouse') stopRemote(); goHome() };
const snd = () => { audio.on = !audio.on; $('sndW').style.display = audio.on ? '' : 'none'; $('bSnd2').textContent = 'Sound: ' + (audio.on ? 'on' : 'off') }; tap('bSnd', snd); tap('bSnd2', snd);
const pause = v => { if (G.state !== 'play') return; G.paused = v; $('bSnd2').textContent = 'Sound: ' + (audio.on ? 'on' : 'off'); if (v) { room.release(); input.drop() } show(v ? 'pause' : null) }; tap('bPause', () => pause(true)); tap('bRes', () => pause(false)); tap('bQuit', () => { G.paused = false; G.tok = null; G.deep ? goHome() : map() }); tap('bMap', () => { G.deep ? goHome() : map() }); tap('finB', goHome); tap('bHint', G.hint); tap('bRe', G.restart);
tap('bTwist', async () => { const v = !input.twist; if (!(await input.setTwist(v))) return say('Moru', 'Your phone did not allow motion. Drag round the mirror instead.', 4000); store.set('twist', v); twistLabel(); if (v) say('Moru', 'Hold a mirror with your thumb and turn your phone. The mirror turns with it.', 5000) });
addEventListener('keydown', e => { if (e.code === 'Escape' && G.state === 'play') pause(!G.paused) }); document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play' && !G.big) pause(true) });
if (isTouch) addEventListener('deviceorientation', e => { if (e.gamma == null) return; const L = innerWidth > innerHeight; view.look.x = cl((L ? e.beta : e.gamma) / 32, -1, 1) });

// ---------------------------------------------------------------- the loop
let lt = 0; function step(dt) {
  if (!G.paused) { if (view.place) { input.update(); hands(); if (Q.get('auto') && G.state === 'play' && room.phase === 'play' && room.rest && !room.angry) { G.at = (G.at || 0) + dt; if (G.at > .4) { G.at = 0; room.hint() } } room.update(dt); moru.update(dt, view.t) } view.update(dt); if (G.deep && G.state === 'play' && G.oil <= 0 && room.phase === 'play' && room.rest && !room.solvedT) { G.dry = (G.dry || 0) + dt; if (G.dry > .8) { G.dry = 0; G.state = 'lost'; room.phase = 'idle'; room.sel = null; audio.lose(); $('hud').classList.remove('on'); deepOver(true) } } else G.dry = 0 }
  fade.v += ((view.fadeTo || 0) - fade.v) * (1 - Math.exp(-dt * 7)); view.outM.uniforms.fade.value = fade.v; audio.tick(G.state === 'play');
}
G.step = (n = 1, dt = 1 / 60, draw = true) => { for (let i = 0; i < n; i++) step(dt); if (draw) view.render() }; G.play = play; G.deepPlay = deep; G.map = map; G.goHome = goHome; G.LEVELS = LEVELS; G.input = input;
const STOP = Q.has('stop'); function loop(t) { requestAnimationFrame(loop); const ms = lt ? t - lt : 16; lt = t; if (document.hidden) return; step(Math.min(.05, ms / 1000)); if (view.place && $('load').classList.contains('off')) { view.render(); view.pace(ms) } }
(async () => {
  const j = /^#join-([A-Za-z]{4})$/.exec(location.hash); if (j) { loading(false); G.state = 'pad'; show('pad'); const { startPad } = await import('./pad.js?v=1'); G.pad = await startPad(j[1].toUpperCase(), why => { history.replaceState(null, '', location.pathname + location.search); G.state = 'home'; codeEntry(); show('join'); $('jnE').textContent = 'Could not join: ' + why + '.' }); return }
  if (!STOP) requestAnimationFrame(loop); try { if (Q.get('level')) await play(+Q.get('level')); else if (Q.get('deep')) await deep(+Q.get('deep')); else { home(); await backdrop() } G.ready = true } catch (e) { console.error(e); G.err = String(e) }
})();
