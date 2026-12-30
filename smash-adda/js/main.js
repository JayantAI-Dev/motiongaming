// Smash Adda: screens, story map, matches, friends and phones.
import * as THREE from 'three';
import { View, isTouch } from './view.js?v=3';
import { Person, loadModel, makeRacket } from './person.js?v=1';
import { Robot } from './robot.js?v=1';
import { Match } from './game.js?v=5';
import { createInput } from './input.js?v=3';
import { audio } from './audio.js?v=2';
import { buzz } from './motion.js?v=1';
import { PLACES, PLACE_ORDER, RIVALS, LEVELS, TIPS, PADDLES } from './levels.js?v=3';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), cl = (v, a, b) => Math.max(a, Math.min(b, v));
const store = { get(k, d) { try { const v = localStorage.getItem('sa-' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } }, set(k, v) { try { localStorage.setItem('sa-' + k, JSON.stringify(v)) } catch (e) { } } };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e };
const stars = store.get('stars', {}); if (Q.get('all')) for (const l of LEVELS) stars[l.id] = 7;
const bits = v => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1), total = () => LEVELS.reduce((s, l) => s + bits(stars[l.id] || 0), 0), open = l => l.id === 1 || (stars[l.id - 1] & 1);
let paddle = PADDLES[store.get('paddle', 0)] || PADDLES[0]; if (paddle.stars > total()) paddle = PADDLES[0];
let ctl = store.get('ctl', isTouch ? 'touch' : 'mouse'); if (ctl === 'phone' || ctl === 'cam' || ctl === 'tilt') ctl = isTouch ? 'touch' : 'mouse';

const view = new View($('gl')), world = view.world, input = {}, G = window.__sa = { view, stars, input, state: 'load', folk: [], speed: 1 };
const ctrl = createInput($('gl'), input); input.onTouch = () => audio.unlock();
addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());

// ---------------------------------------------------------------- screens
const SCR = ['home', 'map', 'intro', 'over', 'pause', 'how', 'rack', 'join', 'camS', 'pad'];
function show(id) { for (const s of SCR) $(s).classList.toggle('on', s === id); $('hud').classList.toggle('on', G.state === 'play' && !id || id === 'pause'); document.body.classList.toggle('play', !id); G.scr = id }
const loading = (on, t) => { if (t) $('loadT').textContent = t; $('load').classList.toggle('off', !on) };
const starRow = v => '<span class="s">' + [1, 2, 4].map(b => `<i class="star${v & b ? ' y' : ''}"></i>`).join('') + '</span>';
const tap = (id, f) => { $(id).onclick = e => { audio.unlock(); audio.ui(); f(e) } };

// ---------------------------------------------------------------- people
const RK = { bablu: ['#d8443a', '#1a1a1a'], ghosh: ['#7d1b16', '#15161a'], dida: ['#8f1d14', '#1f3f35'], riju: ['#ff2f7d', '#17181d'], montu: ['#1d62d6', '#15161a'], tina: ['#7b3ff2', '#15161a'], tamang: ['#c4161c', '#15161a'], pema: ['#0fa37a', '#15161a'], norbu: ['#c4161c', '#1b2a55'], anvi: ['#1d62d6', '#c4161c'], vihaan: ['#111318', '#d9a520'], astra: ['#19c8ff', '#111318'], mishti: ['#c4161c', '#15161a'] };
const SIZE = { bablu: 1, dida: 1 }; const pool = {};
async function rival(name) {
  const k = 'r:' + name; if (!pool[k]) { const rk = makeRacket({ front: RK[name][0], back: RK[name][1], glow: name === 'astra' ? .5 : 0 }); pool[k] = name === 'astra' ? new Robot({ racket: rk }) : new Person(await loadModel(name), { racket: rk, scale: SIZE[name] || 1 }) }
  const p = pool[k]; if (G.rival && G.rival !== p) { view.scene.remove(G.rival.root, G.rival.rk); if (G.rival.rail) view.scene.remove(G.rival.rail) } view.scene.add(p.root, p.rk); if (p.rail) view.scene.add(p.rail); p.x = 0; p.z = -2; p.vx = 0; p.stroke = null; p.mood = 'ready'; p.moodT = 0; if (p.feet) for (const s of 'LR') { p.feet[s].wx = null; p.feet[s].t = 1 } return G.rival = p;
}
const SPOT = { club: [[2.15, -1.75, -.75], [-2.35, -2.3, .7], [2.75, -.9, -1.0]], roof: [[2.3, -1.7, -.8], [-2.3, -2.1, .75], [-2.75, -1.0, 1.0]], hill: [[2.3, -1.8, -.8], [-2.35, -2.1, .75], [2.8, -.9, -1.0]], arena: [[2.6, -2.3, -.8], [-2.6, -2.3, .8], [3.0, -1.3, -1.0]] };
async function crowd(place, but) {
  for (const f of G.folk) view.scene.remove(f.root); G.folk = []; const names = PLACES[place].watch.filter(n => !but.includes(n)).slice(0, isTouch ? 2 : 3);
  const got = await Promise.all(names.map(async n => { const k = 'w:' + n; return pool[k] = pool[k] || new Person(await loadModel(n), { mode: 'watch', scale: SIZE[n] || 1 }) }));
  got.forEach((p, i) => { const s = SPOT[place][i]; p.x = s[0]; p.z = s[1]; p.root.rotation.y = s[2]; p.mood = 'ready'; p.moodT = 0; if (p.feet) for (const q of 'LR') { p.feet[q].wx = null; p.feet[q].t = 1 } view.scene.add(p.root); G.folk.push(p) });
}
async function stage(place, who) {
  if (G.place === place && G.who === who) return; loading(true, G.place === place ? 'Calling ' + RIVALS[who].name : 'Setting up at ' + PLACES[place].name); await new Promise(r => setTimeout(r, 30));
  await Promise.all([world.load(place), rival(who), crowd(place, [who, 'mishti'])]); G.place = place; G.who = who; view.r.compile(view.scene, view.cam); loading(false);
}

// ---------------------------------------------------------------- talk back from the match
const NAMES = { smash: 'Smash!', top: 'Topspin', chop: 'Chop', side: 'Sidespin', drop: 'Drop shot', serve: '', block: '' };
let callT = 0; const call = (t, s = '') => { const c = $('call'); c.innerHTML = t + (s ? `<small>${s}</small>` : ''); c.classList.remove('go'); void c.offsetWidth; c.classList.add('go') };
const hint = (t, ms = 2600) => { const h = $('hint'); if (!t) return h.classList.remove('on'); h.textContent = t; h.classList.add('on'); clearTimeout(hint.t); hint.t = setTimeout(() => h.classList.remove('on'), ms) };
const v3 = new THREE.Vector3();
function pop(t, b, col) { const h = $('hit'), p = view.project(v3.set(b.x, b.y + .16, b.z)); h.textContent = t; h.style.left = cl(p.x, 90, innerWidth - 90) + 'px'; h.style.top = p.y + 'px'; h.style.color = col; h.classList.remove('go'); void h.offsetWidth; h.classList.add('go') }
const demo = () => G.kind === 'demo', phone = () => ctl === 'phone' && G.big, pads = (t, d) => { if (G.big) G.big.emit(t, d) };
const folk = (m, d) => G.folk.forEach((f, i) => setTimeout(() => f.setMood(m, d), i * 140));
const UP = () => ctl === 'touch' ? 'Swipe' : ctl === 'phone' ? 'Swing' : ctl === 'cam' ? 'Swing your hand' : 'Flick';
const speed = () => { const t = `Speed +${Math.round(G.m.heat * 100)}%`, e = $('spd'); if (e.textContent === t) return; e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); e.style.bottom = ctl === 'cam' ? 'calc(158px + var(--sb))' : '' };
const swiping = () => ctl === 'touch';
input.onSwipe = (dx, dy, p) => { const m = G.m; if (!m || G.state !== 'play' || G.paused || G.scr === 'how' || m.auto || input.mode !== 'swing') return; if (m.swipe(dx, dy, p) === 'early') { audio.whoosh(.4); pop('Too early', m.b, '#f6ead0') } };
const on = {
  serve(me) {
    $('nA').classList.toggle('sv', me); $('nB').classList.toggle('sv', !me); pads('serve', { me }); if (demo()) return; const m = G.m; const pt = m.to - 1; if (m.me >= pt && m.me > m.them) call('Match point'); else if (m.me >= pt && m.me === m.them) call('Deuce', 'Win by two');
    speed();
    if (me && (m.me + m.them < 3 || G.idle)) hint(ctl === 'phone' ? 'Your serve. Swing the phone' : ctl === 'cam' ? 'Your serve. Swing your hand up' : swiping() ? 'Your serve. Swipe up, or tap' : isTouch ? 'Your serve. Flick up on the screen' : 'Your serve. Flick the mouse up, or click');
  },
  toss() { hint('', 0) },
  incoming(eta, p) { pads('in', { eta: p ? eta : null, x: p ? +p.x.toFixed(2) : 0, r: +G.m.leanReach().toFixed(2) }) },
  hit(who, o, b) {
    const pan = cl(b.x * .8, -1, 1), v = demo() ? .3 : 1; if (!demo() || G.scr === null) audio.hit(o.p * v, pan, o.bij ? 'smash' : o.kind); view.spark(b.x, b.y, b.z, o.bij ? 40 : o.kind === 'smash' ? 18 : o.perfect ? 10 : 3, o.bij ? 'bij' : m2col(o)); if (o.kind === 'smash') { view.shake = o.bij ? 1.6 : .8; world.hype = 1 }
    if (demo()) return; speed(); if (who > 0) { if (ctl !== 'phone') buzz(o.kind === 'smash' ? 60 : o.p > .5 ? 40 : 25); else if (o.kind !== 'serve') pads('bz', {}); if (o.bij) { audio.zap(); call('Bijli!'); view.zap(b, { x: b.x + b.vx * .16, y: b.y + b.vy * .16, z: b.z + b.vz * .16 }) } else if (o.tim) pop(o.tim, b, '#f6ead0'); else if (o.perfect) pop(o.kind === 'smash' ? 'Perfect smash' : 'Perfect', b, '#ffd84a'); else if (o.kind === 'smash') pop('Smash', b, '#ffd84a'); G.lastFail = o.fail; G.lastTim = o.tim; G.lastBack = false; hud() } else { G.lastBack = (o.back || 0) > .4; if (o.kind === 'smash') { audio.whoosh(1); if (!G.warn) { G.warn = 1; hint('Smash coming! Just get the paddle there') } } }
  },
  miss(msg) { audio.whoosh(.4); G.miss = msg },
  bounce(b, side) { audio.table(cl(Math.abs(b.vy) / 4, .15, 1) * (demo() ? .4 : 1), cl(b.x, -1, 1)); if (!swiping() || demo()) world.bounce(b.x, b.z, m2hex(G.m.spinCol)); if (G.m.high && side > 0 && !demo() && !G.sawHigh) { G.sawHigh = 1; hint('High ball. ' + UP() + ' hard!', 1300) } },
  net(b, cord) { audio.net(); world.netHit(b.x) }, floor(b) { audio.floor() },
  point(win, why, m) {
    if (demo()) { if (m.done) m.start(demoCfg()); return } audio.point(win); const big = m.rally >= 8 || (m.kindMe && m.kindMe.kind === 'smash' && win); if (win) { folk('clap', big ? 1.8 : 1.1); audio.clap(G.place === 'arena' ? 50 : 14, big ? .7 : .45); if (G.place === 'arena') audio.crowd(true, big ? .5 : .3); world.hype = 1 } else if (G.place === 'arena') audio.crowd(false, .2);
    let s = ''; if (!win) { if (G.lastFail && G.lastTim) s = G.lastTim === 'Early' ? 'Too early. Wait for the ball to reach your paddle' : 'Too late. Swipe a little sooner'; else if (G.lastFail === 'long') s = 'Too hard on a low ball. Go softer, or wait for a high one'; else if (G.lastFail === 'net') s = 'Backspin. ' + UP() + ' UP to lift it'; else if (G.miss) s = swiping() && G.miss === 'Swing!' ? 'Swipe when the ball reaches your paddle' : G.miss; } else if (m.rally >= 10) s = m.rally + ' hits in that rally';
    if (!m.done) call(win ? (why === 'Net' || why === 'Out' ? 'Your point' : why === 'Winner!' ? 'Winner!' : 'Your point') : why === 'Net' ? 'Net' : why === 'Out' ? 'Out' : 'Their point', s); G.miss = ''; G.lastFail = ''; hud(true); pads('say', { t: `You ${m.me}, ${rName()} ${m.them}` });
  },
  mission(m) { if (demo()) return; audio.star(2); call('Mission done', m.t); hud() },
  josh(v, used) { if (demo()) return; if (v >= 1 && !G.joshFull) { G.joshFull = true; audio.ready(); if (!G.sawJosh) { G.sawJosh = 1; hint('Josh is full. Your next hard ' + (ctl === 'phone' || ctl === 'cam' ? 'swing' : swiping() ? 'swipe' : 'flick') + ' is a Bijli smash!', 3600) } } if (v < 1) G.joshFull = false; hud() },
  end(win) { finish(win) },
};
const m2col = o => o.kind === 'smash' ? 'smash' : (o.back || 0) > .35 ? 'back' : Math.abs(o.side || 0) > .4 ? 'side' : (o.top || 0) > .35 ? 'top' : 'none', m2hex = c => ({ top: '#ff8a2a', back: '#3fa9ff', side: '#b56bff', smash: '#ffd84a', bij: '#aef1ff' })[c] || '#ffffff';
const rName = () => G.kind === 'vs' ? G.friend.name : RIVALS[G.who].name;
function hud(flip) {
  const m = G.m; for (const [id, v] of [['fA', m.me], ['fB', m.them]]) if ($(id).textContent !== String(v)) { $(id).textContent = v; if (flip) { $(id).classList.remove('go'); void $(id).offsetWidth; $(id).classList.add('go') } }
  $('nBt').textContent = rName().replace('Coach ', '').split(' ')[0]; const q = m.mission; $('mis').style.display = q ? '' : 'none'; if (q) { const v = Math.min(q.n, Math.max(0, m.missionVal)); $('misT').textContent = q.done ? 'Done: ' + q.t : `${q.t} (${v}/${q.n})`; $('misB').style.width = v / q.n * 100 + '%'; $('mis').classList.toggle('done', !!q.done) }
  $('joshB').style.width = m.josh * 100 + '%'; $('josh').classList.toggle('full', m.josh >= 1); $('joshT').textContent = m.josh >= 1 ? 'Bijli ready' : 'Josh';
}

// ---------------------------------------------------------------- matches
const demoCfg = () => ({ to: 11, ai: { ...LEVELS[7].ai, err: .05, time: .62 }, ease: .3 });
const setMode = auto => { input.mode = (ctl === 'phone' || ctl === 'touch') && !auto ? 'swing' : 'direct'; input.assist = ctl === 'touch' && !auto };
function newMatch(cfg) { const m = G.m = new Match({ rival: G.rival, world, on, pad: null }); m.input = input; m.auto = !!cfg.auto; if (cfg.auto) m.autoSkill = cfg.skill; setMode(cfg.auto); input.vx = input.vy = 0; input.ext = ctl === 'cam' && !cfg.auto; m.start({ ...cfg, paddle }); return m }
async function home() {
  G.state = 'home'; G.kind = 'demo'; G.level = null; show('home'); const done = LEVELS.filter(l => stars[l.id] & 1).length, l = LEVELS[Math.min(done, 11)]; $('bStory').textContent = done ? 'Continue the story' : 'Play the story'; await stage(l.place, l.who === 'bablu' ? 'pema' : l.who); if (G.state !== 'home') return; view.mode = 'home'; newMatch({ ...demoCfg(), auto: true, skill: .97 }); audio.ambience(PLACES[l.place].amb);
}
function openMap() {
  G.state = 'map'; show('map'); $('mapN').textContent = `${total()} / 36`; const s = $('mapS'); s.innerHTML = ''; let cur = null;
  for (const pid of PLACE_ORDER) {
    const P = PLACES[pid], ls = LEVELS.filter(l => l.place === pid), c = el('div', 'pc' + (open(ls[0]) ? '' : ' lock')); c.style.backgroundImage = `url(img/${pid}-s.webp)`; c.innerHTML = `<h2>${P.name}</h2><small>${P.sub}</small><svg class="arc" viewBox="0 0 600 120" preserveAspectRatio="none"><path d="M-10 14 Q 45 40 100 112 Q 200 -92 300 112 Q 400 -92 500 112 Q 555 40 610 14" fill="none" stroke="#f6ead0" stroke-width="3.5" stroke-dasharray="2 11" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
    const n = el('div', 'nodes'); for (const l of ls) { const ok = open(l), now = ok && !(stars[l.id] & 1), b = el('button', 'nd' + (ok ? now ? ' now' : '' : ' lock'), `<i style="background-image:url(img/p-${l.who}.webp)"></i><span>${RIVALS[l.who].name}</span>${starRow(stars[l.id] || 0)}`); b.disabled = !ok; b.setAttribute('aria-label', `Match ${l.id}, ${RIVALS[l.who].name}`); b.onclick = () => { audio.ui(); intro(l) }; n.append(b); if (now) cur = c } c.append(n); s.append(c);
  }
  if (cur) requestAnimationFrame(() => { s.scrollLeft = Math.max(0, cur.offsetLeft - 24); s.scrollTop = Math.max(0, cur.offsetTop - s.offsetTop - 8) });
}
const CTL = () => isTouch ? [['touch', 'Swipe'], ['tilt', 'Tilt'], ['cam', 'Camera']] : [['mouse', 'Mouse'], ['phone', 'Phone paddle'], ['cam', 'Camera']];
function ctlRow(box) { box.innerHTML = ''; for (const [k, t] of CTL()) { const b = el('button', ctl === k ? 'on' : '', k === 'phone' && G.big && G.nPad ? 'Phone connected' : t); b.onclick = () => { audio.ui(); pick(k, () => ctlRow(box)) }; box.append(b) } }
async function pick(k, back) {
  if (k === 'tilt') { const ok = await ctrl.setTilt(true); if (!ok) { hint('Motion is blocked for this site'); return } ctl = k } else { ctrl.setTilt(false); if (k === 'phone') { if (!(G.big && G.nPad)) return bigRoom(() => { ctl = 'phone'; show('intro'); back() }, () => show('intro')); ctl = k } else if (k === 'cam') return camera(() => { ctl = 'cam'; show('intro'); back() }, () => show('intro')); else ctl = k } if (k !== 'cam' && G.cam) { G.cam.stop(); G.cam = null; $('camDock').style.display = 'none' } store.set('ctl', ctl); back();
}
async function intro(l) {
  G.state = 'intro'; G.kind = 'story'; G.level = l; await stage(l.place, l.who); if (!G.m) newMatch(demoCfg()); G.m.rival = G.rival; G.m.auto = false; G.m.state = 'idle'; G.m.ballOn = false; G.rival.x = 0; view.mode = 'talk'; view.cut = true; audio.ambience(PLACES[l.place].amb); show('intro'); const R = RIVALS[l.who]; G.rival.setMood(l.say[0] === l.who ? 'talk' : 'taunt', 7);
  $('inT').textContent = `Match ${l.id}: ${R.name}`; $('inW').textContent = RIVALS[l.say[0]].name + ':'; $('inS').textContent = l.say[1]; const v = stars[l.id] || 0; $('inG').innerHTML = [[1, `Win. First to ${l.to}`], [2, l.mission.t], [4, 'Win by 3 points or more']].map(([b, t]) => `<div class="goal"><i class="star${v & b ? ' y' : ''}"></i>${t}</div>`).join(''); $('inG').style.display = $('inC').style.display = ''; ctlRow($('inC')); $('bGo').textContent = 'Start match'; const nx = LEVELS[l.id]; if (nx && nx.place !== l.place) world.preload(nx.place);
}
function tip(k, then) { if (ctl === 'touch' && !store.get('tip-swipe2', 0)) k = 'swipe2'; if (ctl === 'phone' && !store.get('tip-lean', 0)) { store.set('tip-lean', 1); store.set('tip-aim', 0); k = 'aim' }; const t = TIPS[k]; if (!t || store.get('tip-' + k, 0) || Q.get('auto')) return then(); store.set('tip-' + k, 1); $('hwT').textContent = t[0]; let a = t[1], b = t[2]; if (k === 'aim' && ctl === 'phone') { a = 'Point the top of the phone left or right to move Mishti. Swing it when the ball reaches her.'; b = 'She only moves and hits when you do. Swing up for topspin, across for sidespin, down for a chop.' } if (k === 'aim' && ctl === 'cam') { a = 'Move your hand and the paddle follows.'; b = 'Swing through the ball to hit harder and to aim.' } $('hwS').innerHTML = a + '<br><br>' + b; show('how'); $('bHow').onclick = () => { audio.ui(); then() } }
function play(cfg) {
  G.state = 'play'; G.cfg = cfg; G.warn = G.sawHigh = 0; G.joshFull = false; view.mode = 'play'; view.cut = true; show(null); $('tiltB').style.display = isTouch && ctl !== 'cam' && ctl !== 'phone' ? 'block' : 'none'; tiltLabel(); input.x = .3; input.y = 1.02; const m = newMatch(cfg); hud(); G.paused = false; return m;
}
function startLevel() { const l = G.level; if (l.mission) l.mission.done = false; tip(l.tip, () => play({ to: l.to, ai: l.ai, ease: Math.max(0, .32 - .035 * (l.id - 1)), mission: { ...l.mission }, auto: !!Q.get('auto'), skill: +Q.get('auto') || .9, first: true })) }
async function quick() { const un = LEVELS.filter(l => open(l)), l = un[Math.floor(Math.random() * un.length)], base2 = LEVELS[Math.min(11, Math.max(l.id - 1, Math.floor(total() / 4)))]; G.level = null; G.kind = 'quick'; G.q = base2; await stage(l.place, l.who); G.kind = 'quick'; audio.ambience(PLACES[l.place].amb); tip('aim', () => play({ to: 7, ai: base2.ai, ease: Math.max(0, .3 - .03 * base2.id), auto: !!Q.get('auto') })) }
function finish(win) {
  const m = G.m, S = m.stats; G.state = 'over'; audio.win(win); if (win) { audio.clap(60, .7, 2.6); folk('clap', 4) } $('ovS').textContent = `${m.me} : ${m.them}`; pads('say', { t: win ? 'You won!' : 'Match over' });
  $('ovF').innerHTML = `<span><b>${S.best}</b>longest rally</span><span><b>${S.perfect}</b>perfect hits</span><span><b>${S.smash}</b>smash points</span>`; $('ovSt').style.display = 'none'; $('bMap').style.display = 'none'; const say = $('ovSay'); say.textContent = '';
  if (G.kind === 'story') {
    const l = G.level, b4 = total(), had = stars[l.id] || 0; let got = 0; if (win) got = 1 | (m.mission.done ? 2 : 0) | (m.me - m.them >= 3 ? 4 : 0); stars[l.id] = had | got; if (!Q.get('all') && !Q.get('auto')) store.set('stars', stars); const nw = PADDLES.find(p => p.stars > b4 && p.stars <= total());
    $('ovT').textContent = win ? (l.id === 12 ? 'City Cup champion!' : 'You beat ' + RIVALS[l.who].name) : RIVALS[l.who].name + ' wins'; const row = $('ovSt'); row.style.display = win ? '' : 'none'; row.innerHTML = [1, 2, 4].map((b, i) => `<i class="star${got & b ? ' y' : ''}" style="animation-delay:${.3 + i * .22}s"></i>`).join(''); if (win) [1, 2, 4].forEach((b, i) => got & b && setTimeout(() => audio.star(i), 300 + i * 220));
    const line = win ? `<span class="who">${RIVALS[l.win[0]].name}:</span> ${l.win[1]}` : `<span class="who">Dida:</span> ${loseLine(S)}`; say.innerHTML = line + (nw ? `<br><br><b>New paddle: ${nw.name}.</b> ${nw.note}` : ''); $('bNext').textContent = win ? (l.id < 12 ? 'Next match' : 'Back to the map') : 'Try again'; $('bNext').onclick = () => { audio.ui(); win ? (l.id < 12 ? intro(LEVELS[l.id]) : openMap()) : startLevel() }; $('bAgain').style.display = win ? '' : 'none'; $('bAgain').onclick = () => { audio.ui(); startLevel() }; $('bMap').style.display = '';
  } else if (G.kind === 'vs') { $('ovT').textContent = win ? 'You beat ' + rName() : rName() + ' wins'; $('bNext').textContent = 'Rematch'; $('bNext').onclick = () => { audio.ui(); again() }; $('bAgain').style.display = 'none' }
  else { $('ovT').textContent = win ? 'You beat ' + rName() : rName() + ' wins'; $('bNext').textContent = 'Another match'; $('bNext').onclick = () => { audio.ui(); quick() }; $('bAgain').style.display = 'none' }
  $('bQuit2') || (() => { const b = el('button', 'btn line', 'Home'); b.id = 'bQuit2'; b.onclick = () => { audio.ui(); leave() }; $('bMap').after(b) })(); $('bQuit2').style.display = G.kind === 'story' ? 'none' : ''; setTimeout(() => { if (G.state === 'over') show('over') }, 900);
}
const loseLine = S => S.perfect < 3 ? swiping() ? 'Swipe just as the ball reaches your paddle, when it shines brightest.' : 'Watch the ring close on the ball. Put your paddle in the middle of it.' : S.smash < 1 ? 'You waited too long. When the ball glows yellow, smash it.' : 'So close. Drink some water and go again.';
function leave() { G.paused = false; if (G.vs) { try { G.vs.leave() } catch (e) { } G.vs = null } ctl === 'cam' || ($('camDock').style.display = 'none'); G.kind === 'story' ? openMap() : home() }
const pause = v => { if (G.state !== 'play') return; if (G.kind !== 'vs') G.paused = v; show(v ? 'pause' : null) };

// ---------------------------------------------------------------- paddles
const padSvg = d => `<svg viewBox="0 0 86 118"><rect x="35" y="72" width="16" height="42" rx="6" fill="${d.grip}"/><rect x="35" y="96" width="16" height="5" fill="${d.stripe || '#f3e3bd'}"/><path d="M31 74h24l-3 8H34z" fill="${d.wood}"/><circle cx="43" cy="42" r="38" fill="${d.wood}"/><path d="M43 6a36 36 0 0 1 24 63H19A36 36 0 0 1 43 6z" fill="${d.front}"/><path d="M20 30a27 27 0 0 1 17-15" stroke="#fff" stroke-opacity=".4" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;
function rack() { show('rack'); const g = $('rackG'); g.innerHTML = ''; for (const p of PADDLES) { const ok = total() >= p.stars, b = el('button', 'pd' + (paddle === p ? ' on' : '') + (ok ? '' : ' lock'), padSvg(p.d) + `<b>${p.name}</b>${ok ? p.note : `Needs ${p.stars} stars`}`); b.disabled = !ok; b.onclick = () => { paddle = p; store.set('paddle', p.id); view.setRacket(p.d); audio.hit(.4); rack() }; g.append(b) } }

// ---------------------------------------------------------------- phone as the paddle (this is the big screen)
const LINK = (k, c) => location.origin + location.pathname + (Q.get('peer') ? '?peer=' + Q.get('peer') : '') + '#' + k + '-' + c;
async function qr(url) { try { if (!window.qrcode) await new Promise((a, b) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = a; s.onerror = b; document.head.append(s) }); const q = window.qrcode(0, 'M'); q.addData(url); q.make(); return `<div style="width:190px;height:190px;background:#fff;border-radius:12px;padding:4px;flex:none">${q.createSvgTag({ scalable: true, margin: 2 })}</div>` } catch (e) { return '' } }
const joinCard = (title, body, buttons) => { $('jnT').textContent = title; $('jnB').innerHTML = body; $('jnE').textContent = ''; const r = $('jnR'); r.innerHTML = ''; for (const [t, f, c] of buttons) { const b = el('button', 'btn ' + (c || ''), t); b.onclick = () => { audio.unlock(); audio.ui(); f(b) }; r.append(b) } show('join') };
async function bigRoom(ok, back) {
  const { host, newCode } = await import('./net.js?v=1'); joinCard('Use your phone as the paddle', '<p class="say">Opening a room…</p>', [['Back', back, 'line']]); if (!G.big) { const c = G.code = Q.get('code') || newCode(); try { G.big = await host(c) } catch (e) { $('jnE').textContent = 'Could not open a room. Check the internet and try again.'; return } wireBig() }
  G.onPad = () => { G.onPad = null; ok() }; if (G.nPad) return G.onPad(); const u = LINK('join', G.code); $('jnB').innerHTML = `<div class="row" style="flex-wrap:nowrap;gap:20px;margin:14px 0">${await qr(u)}<p class="say" style="margin:0">Point your phone’s camera at this square and open the link.<br><br>Or open Smash Adda on the phone, tap <b>Phone as paddle</b> and type<br><b style="font:400 44px/1.2 Erica">${G.code}</b></p></div>`; $('jnE').textContent = '';
}
function wireBig() {
  const n = G.big; n.on('pi', (d, id) => n.emit('po', d, id)); n.onPeers(p => { G.nPad = p.length; if (!p.length) input.lean = null; if (!p.length && ctl === 'phone' && G.state === 'play') { hint('The phone left. Open the link again to reconnect', 6000) } });
  n.on('ready', () => { G.nPad = Math.max(1, G.nPad || 0); audio.star(1); if (G.onPad) G.onPad(); else if (G.state === 'play' && G.m) n.emit('serve', { me: G.m.state === 'serve' }) });
  n.on('x', d => { input.lean = cl(+d.x || 0, -1.1, 1.1) });
  n.on('sw', d => { audio.whoosh(d.p); const m = G.m; if (!m || G.state !== 'play' || ctl !== 'phone') return; if (m.state === 'serve') m.sw = d; else if (d.ok && m.plan) m.sw = d });
}
function typeCode(title, text, go, back) { joinCard(title, `<p class="say">${text}</p><p style="margin-bottom:12px"><input class="code" id="codeI" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code"></p>`, [['Join', () => { const c = $('codeI').value.trim().toUpperCase(); if (c.length === 4) go(c); else $('jnE').textContent = 'The code has 4 letters.' }], ['Back', back, 'line']]); $('codeI').focus() }
async function bePad(c) { G.state = 'pad'; G.m = null; show('pad'); const { startPad } = await import('./pad.js?v=2'); G.pad = await startPad(c, why => { typeCode('Phone as paddle', 'Type the code on the big screen.', bePad, home); $('jnE').textContent = why === 'no screen with that code' ? 'No screen with that code. Check the letters.' : 'Could not connect. Try again.' }) }

// ---------------------------------------------------------------- a friend, each on their own device
const WHO = ['mishti', 'riju', 'tina', 'pema', 'anvi', 'vihaan', 'bablu', 'dida']; let meWho = store.get('who', isTouch ? 'riju' : 'pema'), meName = store.get('name', '');
function friend() {
  G.state = 'join'; joinCard('Play a friend', `<p class="say" style="margin-bottom:10px">Each of you plays on your own phone or laptop.</p><p><input id="nmI" maxlength="10" placeholder="Your name" value="${meName.replace(/[^\w ]/g, '')}" style="font:700 19px Brico;padding:12px 14px;border:0;border-radius:10px;width:100%;user-select:text;-webkit-user-select:text"></p><div class="seg" id="whoI">${WHO.map(w => `<button data-w="${w}" class="${w === meWho ? 'on' : ''}" style="flex:0 0 58px;height:58px;padding:0;border-radius:50%;background:#1b3a34 url(img/p-${w}.webp) center 12%/cover;${w === meWho ? 'box-shadow:0 0 0 4px var(--red)' : ''}" aria-label="${RIVALS[w] ? RIVALS[w].name : 'Mishti'}"></button>`).join('')}</div>`, [['Make a room', () => { keep(); vsHost() }], ['I have a code', () => { keep(); typeCode('Join a friend', 'Type the code your friend sees.', vsJoin, friend) }, 'alt'], ['Back', home, 'line']]);
  const keep = () => { meName = $('nmI').value.trim().slice(0, 10) || 'Friend'; store.set('name', meName); store.set('who', meWho) }; $('whoI').onclick = e => { const w = e.target.dataset.w; if (!w) return; meName = $('nmI').value; meWho = w; friend() };
}
async function vsHost() {
  const { host, newCode } = await import('./net.js?v=1'), c = Q.get('code') || newCode(); joinCard('Waiting for your friend', '<p class="say">Opening a room…</p>', [['Back', leave, 'line']]); let n; try { n = G.vs = await host('f' + c) } catch (e) { $('jnE').textContent = 'Could not open a room. Check the internet and try again.'; return }
  const u = LINK('vs', c); joinCard('Waiting for your friend', `<div class="row" style="flex-wrap:nowrap;gap:20px;margin:14px 0">${await qr(u)}<p class="say" style="margin:0">Send them the link, or tell them the code<br><b style="font:400 44px/1.2 Erica">${c}</b></p></div>`, [['Share link', async b => { try { if (navigator.share) await navigator.share({ title: 'Smash Adda', text: 'Table tennis? Join my match.', url: u }); else { await navigator.clipboard.writeText(u); b.textContent = 'Link copied' } } catch (e) { } }], ['Back', leave, 'line']]);
  n.on('hi', d => { if (G.friend && G.state === 'play') return; const first = Math.random() < .5; G.friend = clean(d); G.vsHost = true; const place = Q.get('place') || PLACE_ORDER[Math.floor(Math.random() * 4)]; n.emit('go', { place, first: !first, name: meName, who: meWho }); vsStart(place, first) }); wireVs(n); n.onPeers(p => { if (!p.length && G.friend) gone() });
}
const clean = d => ({ name: String(d.name || 'Friend').replace(/[<>&"]/g, '').slice(0, 10), who: WHO.includes(d.who) ? d.who : 'pema' });
async function vsJoin(c) { const { join } = await import('./net.js?v=1'); if (!meName) meName = 'Friend'; joinCard('Joining', '<p class="say">Finding your friend…</p>', [['Back', leave, 'line']]); let n; try { n = G.vs = await join('f' + c) } catch (e) { $('jnE').textContent = e.code === 'no screen with that code' ? 'No room with that code. Check the letters.' : 'Could not connect. Try again.'; return } n.on('go', d => { G.friend = clean(d); G.vsHost = false; vsStart(PLACES[d.place] ? d.place : 'club', !!d.first) }); n.onLost = gone; wireVs(n); n.emit('hi', { name: meName, who: meWho }) }
function wireVs(n) { n.on('h', d => G.m && G.m.remote && G.m.remoteHit(d)); n.on('pt', d => G.m && G.m.remote && G.m.remotePoint(d)); n.on('again', () => { if (G.vsHost) again() }) }
async function vsStart(place, first) { if (ctl === 'phone') ctl = 'mouse'; G.level = null; await stage(place, G.friend.who); G.kind = 'vs'; audio.ambience(PLACES[place].amb); play({ to: 11, ai: { ...LEVELS[7].ai, time: .70 }, ease: .16, first, remote: { sendHit: d => G.vs && G.vs.emit('h', d), sendPoint: d => G.vs && G.vs.emit('pt', d) }, auto: !!Q.get('auto'), skill: +Q.get('auto') || .9 }); call('Play!', first ? 'You serve first' : G.friend.name + ' serves first') }
function again() { if (!G.vs) return; if (G.vsHost) { const first = Math.random() < .5; G.vs.emit('go', { place: G.place, first: !first, name: meName, who: meWho }); vsStart(G.place, first) } else { G.vs.emit('again', {}); $('bNext').textContent = 'Asking…' } }
function gone() { if (G.kind !== 'vs' || !G.friend) return; const n = G.friend.name; G.friend = null; if (G.vs) { try { G.vs.leave() } catch (e) { } G.vs = null } joinCard(n + ' left the match', '<p class="say">You can start another room any time.</p>', [['Home', home]]); G.state = 'join'; G.m.state = 'idle'; G.m.ballOn = false }

// ---------------------------------------------------------------- camera
async function camera(ok, back) {
  show('camS'); const { makeWebcam } = await import('./webcam.js?v=1'); const c = G.cam = G.cam || makeWebcam(), box = $('cmP'); box.innerHTML = ''; c.preview.style.cssText = 'width:100%;max-width:320px;border-radius:12px;display:block'; box.append(c.preview); const say = t => { $('cmS').textContent = t }; $('bCamGo').disabled = true; $('bCamGo').style.opacity = .5;
  $('bCamX').onclick = () => { c.stop(); G.cam = null; back() }; $('bCamGo').onclick = () => { audio.ui(); $('camDock').innerHTML = ''; c.preview.style.cssText = ''; $('camDock').append(c.preview); $('camDock').style.display = 'block'; ok() };
  try { await c.start(say) } catch (e) { say(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site and try again.' : e.message === 'no camera' ? 'No camera found on this device.' : 'The camera did not start. Close other apps that use it and try again.'); return }
  say('Stand so your shoulders and hands are in the picture. The yellow dot is your paddle. Swing it a few times.'); $('bCamGo').disabled = false; $('bCamGo').style.opacity = 1;
}

// ---------------------------------------------------------------- buttons
const tiltLabel = () => { $('tiltB').textContent = 'Tilt: ' + (ctrl.tilt ? 'on' : 'off') };
$('tiltB').onclick = async () => { audio.ui(); const v = !ctrl.tilt; if (!(await ctrl.setTilt(v))) hint('Motion is blocked for this site'); else hint(v ? 'Lean the phone to move, flick to hit' : 'Mishti moves by herself. Swipe to hit'); ctl = ctrl.tilt ? 'tilt' : 'touch'; if (G.m) { setMode(G.m.auto); input.x = .3 } tiltLabel() };
tap('bStory', openMap); tap('bVs', friend); tap('bQuick', quick); tap('bRack', rack); tap('bBig', () => isTouch ? typeCode('Phone as paddle', 'On a laptop or TV, open Smash Adda and tap <b>Phone as paddle</b>. Then type its code here.', bePad, home) : bigRoom(() => { ctl = 'phone'; openMap() }, home));
document.querySelectorAll('[data-home]').forEach(b => { b.onclick = () => { audio.ui(); home() } }); tap('bGo', startLevel); tap('bBack', openMap); tap('bMap', openMap); tap('bPause', () => pause(true)); tap('bRes', () => pause(false)); tap('bQuit', leave);
const snd = () => { $('sndW').style.display = audio.on ? '' : 'none'; $('bSnd2').textContent = 'Sound: ' + (audio.on ? 'on' : 'off') }; for (const b of ['bSnd', 'bSnd2']) tap(b, () => { audio.on = !audio.on; snd() }); snd();
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { if (G.scr === 'pause') pause(false); else pause(true) } if (e.code === 'Enter' && G.scr === 'how') $('bHow').click() });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play' && !Q.get('auto')) pause(true) });

// ---------------------------------------------------------------- loop
let last = 0; function step(dt) {
  const m = G.m; if (!m) return; if (!G.paused && G.scr !== 'how') { if (G.cam && ctl === 'cam') { const h = G.cam.hand; if (G.cam.live()) { input.x = h.x; input.y = h.y; input.vx = h.vx; input.vy = h.vy; input.armed = true; input.down = true } } else if (!m.auto) ctrl.update(dt); m.update(dt) }
  view.frame(G.paused ? 0 : dt, { m, rival: G.rival, folk: G.folk });
}
G.step = (n = 1, dt = 1 / 60, draw = true) => { const r = view.r.render; for (let i = 0; i < n; i++) { if (i < n - 1 || !draw) view.r.render = () => { }; else view.r.render = r; step(dt) } view.r.render = r };
G.api = { intro, startLevel, play, openMap, home, finish, stage, quick, rack, LEVELS, store, pick, setCtl: v => { ctl = v }, bePad, vsJoin };
function loop(t) { requestAnimationFrame(loop); const ms = t - last; last = t; if (Q.has('stop') || G.scr === 'map' && 0) return; if (G.scr === 'map' || G.scr === 'rack' || G.state === 'pad') return; view.pace(ms); step(Math.min(.05, ms / 1000) * G.speed) }

(async () => {
  view.setRacket(paddle.d); const h = location.hash.match(/^#(join|vs)-([a-z]{4})$/i); if (h && h[1].toLowerCase() === 'join') { loading(false); G.state = 'pad'; bePad(h[2].toUpperCase()); requestAnimationFrame(loop); return }
  try { const g = await loadModel('mishti'); view.setArm(g) } catch (e) { console.error(e) }
  try { if (h) { loading(false); await vsJoin(h[2].toUpperCase()) } else if (Q.get('level')) { await intro(LEVELS[Q.get('level') - 1]); if (Q.has('go')) startLevel() } else await home() } catch (e) { console.error(e); loading(true, 'Something did not load. Check the internet and reload.'); return }
  requestAnimationFrame(loop); window.done = true;
})();
