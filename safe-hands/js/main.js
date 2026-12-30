// Safe Hands: screens, story map, shootouts, friends and phones.
import { View, isTouch } from './view.js?v=2';
import { Athlete, loadModel, loadGloves, glovesReady, REST_Y } from './athlete.js?v=2';
import { Match } from './game.js?v=2';
import { createInput, tiltY } from './input.js?v=2';
import { audio } from './audio.js?v=2';
import { buzz } from './motion.js?v=2';
import { PLACES, PLACE_ORDER, WHO, LEVELS, TIPS, GLOVES } from './levels.js?v=2';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), cl = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const store = { get(k, d) { try { const v = localStorage.getItem('sh-' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } }, set(k, v) { try { localStorage.setItem('sh-' + k, JSON.stringify(v)) } catch (e) { } } };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e };
const stars = store.get('stars', {}); if (Q.get('all')) for (const l of LEVELS) stars[l.id] = 7;
const bits = v => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1), total = () => LEVELS.reduce((s, l) => s + bits(stars[l.id] || 0), 0), open = l => l.id === 1 || (stars[l.id - 1] & 1);
let glove = GLOVES.find(g => g.id === store.get('glove', 'tino')) || GLOVES[0]; if (glove.stars > total()) glove = GLOVES[0];
let ctl = isTouch ? 'touch' : 'mouse'; const AUTO = +Q.get('auto') || 0;

const view = new View($('gl')), world = view.world, G = window.__sh = { view, stars, state: 'load', folk: [], speed: 1, get ctl() { return ctl } };
const ctrl = createInput($('gl'), G); G.onDown = () => audio.unlock(); addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());

// ---------------------------------------------------------------- screens
const SCR = ['home', 'map', 'intro', 'over', 'pause', 'how', 'rack', 'join', 'camS', 'pad'];
function show(id) { for (const s of SCR) $(s).classList.toggle('on', s === id); $('hud').classList.toggle('on', G.state === 'play' && !id || id === 'pause'); document.body.classList.toggle('play', !id); G.scr = id }
const loading = (on, t) => { if (t) $('loadT').textContent = t; $('load').classList.toggle('off', !on) };
const starRow = v => '<span class="s">' + [1, 2, 4].map(b => `<i class="star${v & b ? ' y' : ''}"></i>`).join('') + '</span>';
const tap = (id, f) => { $(id).onclick = e => { audio.unlock(); audio.ui(); f(e) } };

// ---------------------------------------------------------------- people
const pool = {}, HT = { savio: .97, tomba: .98, lia: 1 };
async function person(name, job) { const k = job + ':' + name; if (!pool[k]) { const g = await loadModel(name); pool[k] = pool[k] || new Athlete(g, { scale: HT[name] || 1, gloves: job === 'keep' ? (name === 'lia' ? glove.id : 'tide') : null }) } return pool[k] }
async function stage(place, foe, me = 'lia') {
  const key = [place, foe, me].join(); if (G.key === key) return; loading(true, G.place === place ? 'Calling ' + WHO[foe] : PLACES[place].name); await new Promise(r => setTimeout(r, 30)); const duel = me !== 'lia' || G.wantDuel;
  const gl = glovesReady(glove.id); const wn = PLACES[place].watch.filter(n => n !== foe && n !== me).slice(0, 2), jobs = [world.load(place), person(foe, 'kick'), person(me, 'keep'), ...wn.map(n => person(n, 'watch'))]; if (duel) jobs.push(person(foe, 'keep'), person(me, 'kick')); const r = await Promise.all(jobs); await gl;
  if (G.on) for (const a of G.on) view.scene.remove(a.root); G.cast = { foeKick: r[1], meKeep: r[2] }; G.folk = r.slice(3, 3 + wn.length); if (duel) { G.cast.foeKeep = r[3 + wn.length]; G.cast.meKick = r[4 + wn.length] } G.on = r.slice(1); for (const a of G.on) { a.root.visible = false; a.mood = 'idle'; view.scene.add(a.root) }
  const hw = PLACES[place].gw / 2; G.folk.forEach((f, i) => { f.home = [i ? hw + 1.35 : -hw - 1.3, i ? .9 : .5]; f.place(...f.home, Math.PI + (i ? .35 : -.35)); f.set('idle'); f.bw = 0 }); view.keeperMine = me === 'lia'; G.key = key; G.place = place; G.foe = foe; G.me = me; view.setGloves(glove.id); roles(); for (const v of 'kf') { world.show(v); for (const a of G.on) a.root.visible = true; view.r.compile(view.scene, view.cam) } for (const a of G.on) a.root.visible = false; view.v = ''; view.placed = -1; loading(false);
}
function roles() { const c = G.cast, s = G.m && G.m.role === 'shoot' && G.state === 'play' && c.meKick; const st = s ? c.meKick : c.foeKick, kp = s ? c.foeKeep : c.meKeep; if (st !== G.striker || kp !== G.keeper) { if (G.striker) G.striker.root.visible = false; if (G.keeper) G.keeper.root.visible = false; view.placed = -1; if (st) { st.mood = 'idle'; st.bw = 0 } } G.striker = st; G.keeper = kp; view.keeper = kp }
const folk = (mood, d = 1.6) => G.folk.forEach((f, i) => { clearTimeout(f.tm); f.tm = setTimeout(() => { f.set(mood); f.tm = setTimeout(() => f.set('idle'), d * 1000) }, 120 + i * 160) });

// ---------------------------------------------------------------- what the match says back
const call = (t, s = '', c = '') => { const e = $('call'); e.innerHTML = t + (s ? `<small>${s}</small>` : ''); e.className = c; void e.offsetWidth; e.classList.add('go') };
const hint = (t, ms = 2600) => { const h = $('hint'); clearTimeout(hint.t); if (!t) return h.classList.remove('on'); h.textContent = t; h.classList.add('on'); hint.t = setTimeout(() => h.classList.remove('on'), ms) };
const demo = () => G.kind === 'demo', pads = (t, d) => { if (G.big) G.big.emit(t, d) }, vol = () => demo() ? .25 : 1;
const DIVE = () => ({ touch: 'Swipe to dive', mouse: 'Move the mouse to dive', tilt: 'Lean the phone to dive', phone: 'Lean the phone to dive', cam: 'Reach for the ball' })[ctl];
const SAID = { catch: ['Caught!', 'Safe!', 'Held!'], parry: ['Saved!', 'Denied!', 'Pushed away!'], tip: ['Fingertips!'], block: ['Blocked!'], post: ['Off the post!'], wide: ['Wide!'] };
function why(m) {   // one useful line after a goal
  const s = m.shot, d = m.dive, k = m.k, a = m.input; if (ctl === 'touch') { if (!m.swiped) return 'Swipe towards the ball to dive'; if (s.kind === 'chip' && Math.abs(m.swiped.x) > .8) return 'A chip. Wait before you dive'; if (Math.sign(m.swiped.x) !== Math.sign(s.x) && Math.abs(s.x) > .6) return m.swiped.tau < 0 ? 'Wrong way. Watch the hips in the run-up' : 'Wrong way'; if (m.swiped.tau > s.T * .55) return 'A little late. Go when the ball leaves the boot'; if (m.swiped.tau < -.35) return 'Too early. You were already down'; return Math.abs(k.y - s.y) > .5 ? (s.y > k.y ? 'It went high. Swipe up and across' : 'It stayed low. Swipe flatter') : 'So close. Swipe further' }
  if (s.kind === 'chip' && Math.abs(k.x) > .8) return 'A chip. Wait before you dive'; if (Math.sign(k.x) !== Math.sign(s.x) && Math.abs(k.x) > .5) return 'Wrong way. Watch the hips in the run-up'; return Math.abs(k.x - s.x) < .5 ? (s.y > k.y ? 'It went high' : 'It stayed low') : 'Go when the ball leaves the boot';
}
const on = {
  next(i, role) {
    roles(); $('hud').classList.remove('slow', 'rep'); if (demo()) return; const m = G.m; m.swiped = null; board(); document.body.classList.toggle('shoot', role === 'shoot'); G.st = null; const last = G.kind === 'story' && i === m.n - 1;
    if (role === 'shoot') { call('Your kick', '', ''); hint(isTouch ? 'Swipe from the ball to a corner. Faster is harder, a bent swipe curls' : 'Drag from the ball to a corner. Faster is harder, a bent drag curls', i < 3 ? 6000 : 2200) } else if (last) { call('Last kick'); audio.heart(); setTimeout(() => audio.heart(), 850); pads('say', { t: 'Last kick. Wait for it.' }) } else if (m.cfg.duel) call('In goal', m.cfg.duel.remote ? G.friend.name + ' is choosing a corner' : ''); else if (i === 0) { audio.whistle(1); hint(DIVE(), 2400) }
  },
  run(m) { if (demo()) return; if (m.cfg.duel && m.role === 'keep') $('call').classList.remove('go'); if (m.useFocus) hint('Focus: slow motion', 1300) },
  kick(m) { audio.kick(m.shot.kind === 'chip' ? .3 : (m.shot.T < .8 ? 1 : .7) * vol()); const b = m.b; view.spark(b.x, .06, b.z, 14, G.place === 'town' ? '#9fb6c8' : G.place === 'cup' ? '#6d9a4e' : '#b8794e', 1.6); if (!demo()) hint('') },
  focus() { audio.focus(); $('hud').classList.add('slow') },
  out(kind, m) {
    const b = m.b, x = cl(b.x / 3, -1, 1), v = vol(); if (kind === 'catch' || kind === 'parry' || kind === 'tip') { audio.glove(kind, x); view.kick = kind === 'catch' ? .6 : 1; if (m.role === 'keep') view.shake = kind === 'tip' ? .5 : 1; view.spark(b.x, b.y, b.z - .1, m.perfect ? 34 : 16, m.perfect ? '#ffc21f' : '#fff4d6', 3) } else if (kind === 'block') { audio.body(x); view.shake = 1 } else if (kind === 'post') { audio.post(); view.shake = .6; view.spark(b.x, b.y, 0, 16, '#fff', 3) } $('hud').classList.remove('slow'); if (demo()) return;
    const mine = m.role === 'keep', good = kind !== 'goal', real = good && kind !== 'post' && kind !== 'wide'; if (mine && real) { const p = kind === 'catch' ? 70 : kind === 'parry' ? 50 : 35; if (ctl === 'phone') pads('bz', { p, t: { catch: 'Caught!', parry: 'Saved!', tip: 'Fingertips!', block: 'Blocked!' }[kind] }); else buzz(p) } else if (mine) pads('say', { t: good ? 'It missed!' : 'Goal. Next one.', b: good ? 'Wide' : 'Goal' });
    if (mine) { if (good) { const w = SAID[kind]; call(m.perfect && kind !== 'catch' ? 'What a save!' : w[Math.floor(Math.random() * w.length)], m.willReb ? 'Rebound! Get back up' : m.row > 2 ? m.row + ' in a row' : '', 'good') } else { G.why = why(m); call('Goal', G.why, 'bad') } } else good ? call(kind === 'wide' ? 'Off target' : kind === 'post' ? 'The post!' : 'Saved', '', 'bad') : call('Goal!', '', 'good');
    const up = mine ? good : !good; if (up) { folk(real || !mine ? 'cheer' : 'clap', 2); audio.clap(PLACES[G.place].crowd ? 50 : 12, PLACES[G.place].crowd ? .6 : .4) } else folk('sad', 1.6); if (PLACES[G.place].crowd) { audio.crowd(up, .4 * PLACES[G.place].crowd + .1); if (up) world.hype = 1 }
  },
  score(m) { if (!demo()) board(true) },
  mission(q) { if (demo()) return; audio.star(2); board(); $('mis').classList.add('pop') },
  replay(v) { if (demo()) return; $('hud').classList.toggle('rep', v); $('skip').style.display = v ? 'block' : 'none' },
  bounce(b, v) { audio.bounce(cl(v / 5, .1, 1) * vol()); if (v > 1.5) view.spark(b.x, .05, b.z, 6, G.place === 'town' ? '#a9c0d2' : '#b8906a', 1.2) },
  // she hits the ground, and the two pats of the gloves before a kick
  land(x, d) { audio.body(cl(x / 3, -1, 1)); view.shake = .9; for (const o of [-.35, 0, .35]) view.spark(x + o, .06, -.15, 7, G.place === 'town' ? '#a9c0d2' : G.place === 'cup' ? '#7fa65c' : '#b8906a', 1.5) },
  clap(x) { if (!demo()) audio.pat(cl(x / 3, -1, 1)) },
  net(b) { audio.net() }, post() { audio.post() },
  rebound(m) { if (demo()) return; m.swiped = null; hint('Second kick!', 1000); audio.step(.3) },
  strikerAt() { const p = G.striker.P.hip; return { x: p.x, z: p.z } },
  ramp(m) { m.ai = ramp(m.saves + m.goals) },
  end(win, m) { if (demo()) { m.start(demoCfg()); return } finish(win) },
};
const TICK = '<svg viewBox="0 0 24 24"><path d="M5 13l5 5 9-12"/></svg>', CROSS = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
function board(fresh) {
  const m = G.m, pips = (a, n, cur, inv) => { let s = '<span class="pip">'; const N = Math.max(n, Math.ceil((a.length + (cur ? 1 : 0)) / 1)), from = Math.max(0, N - 5); for (let i = from; i < N; i++) { const v = a[i], g = v == null ? '' : (inv ? v : !v) ? 's' : 'g'; s += `<i class="${g}${v == null && i === a.length && cur ? ' cur' : ''}${fresh && i === a.length - 1 && cur ? ' n' : ''}">${v == null ? '' : g === 's' ? TICK : CROSS}</i>` } return s + '</span>' }; let h = '';
  if (G.kind === 'story') { const left = m.cfg.allow - m.goals; h = `<div class="ln"><span>${WHO[G.foe].split(' ').pop() === 'Agnes' ? 'Agnes' : WHO[G.foe].replace(/^Captain /, '').split(' ')[0]}</span>${pips(m.theirs, m.n, true, false)}</div><small>${left < 0 ? 'One too many' : left === 0 ? 'No more goals allowed' : `You can let in ${left} more`}</small>` }
  else if (G.kind === 'end') h = `<div class="num">${m.saves}</div><div class="ln" style="justify-content:center">${[0, 1, 2].map(i => `<img src="icon.svg" alt="" width="24" style="opacity:${i < m.lives ? 1 : .22}">`).join('')}</div>`;
  else h = `<div class="ln me"><span>You</span>${pips(m.ours, m.n, m.role === 'shoot', true)}</div><div class="ln"><span>${fname()}</span>${pips(m.theirs, m.n, m.role === 'keep', true)}</div>`; $('bd').innerHTML = h;
  const q = m.mission; $('mis').style.display = q ? '' : 'none'; if (q) { $('misT').textContent = q.done ? 'Done: ' + q.t : q.n > 1 ? `${q.t} (${Math.min(q.v, q.n)}/${q.n})` : q.t; $('mis').classList.toggle('done', !!q.done); if (!q.done) $('mis').classList.remove('pop'); $('mis').firstElementChild.className = 'star' + (q.done ? ' y' : '') } $('mis').classList.toggle('two', G.kind !== 'story');
  $('foc').style.display = m.cfg.duel ? 'none' : ''; $('focB').style.width = m.focus * 100 + '%'; $('foc').classList.toggle('full', m.focus >= 1); $('focT').textContent = m.focus >= 1 ? 'Slow motion next' : 'Focus';
}
const fname = () => G.friend ? G.friend.name : WHO[G.foe].split(' ')[0];

// ---------------------------------------------------------------- matches
const demoCfg = () => ({ n: 5, ai: { ...LEVELS[4].ai, mix: { curl: 3, place: 3, power: 2 }, reb: 0 }, glove, loop: true, replay: false });
const mix = (a, b, t) => a + (b - a) * t, ramp = i => { const t = cl(i / 32, 0, 1), p = Object.keys(LEVELS).length && LEVELS[Math.min(11, Math.floor(1 + i / 3.2))].ai; return { ...p, T: mix(1.08, .70, t) - cl((i - 32) * .003, 0, .16), wide: mix(.5, .95, t), last: null, reb: mix(.1, .5, t) } };
function newMatch(cfg, auto) { const m = G.m = new Match(PLACES[G.place], on); m.auto = auto || 0; const sw = m.swipe.bind(m); m.swipe = (x, y) => { sw(x, y); if (m.dive) m.swiped = { x: m.dive.x, y: m.dive.y, tau: m.tau } }; m.start({ glove, ...cfg }); roles(); view.placed = -1; view.lastPlan = null; return m }
async function home() {
  G.state = 'home'; G.kind = 'demo'; G.level = null; G.friend = null; G.wantDuel = false; closeCam(); show('home'); const done = LEVELS.filter(l => stars[l.id] & 1).length, l = LEVELS[Math.min(done, 11)]; $('bStory').textContent = done ? 'Continue the story' : 'Play the story'; $('bEnd').textContent = store.get('best', 0) ? `Endless (best ${store.get('best', 0)})` : 'Endless'; await stage(l.place, l.who); if (G.state !== 'home') return; view.mode = 'home'; view.cut = true; newMatch(demoCfg(), .72); audio.ambience(l.place);
}
function openMap() {
  G.state = 'map'; G.kind = 'map'; show('map'); $('mapN').textContent = `${total()} / 36`; const s = $('mapS'); s.innerHTML = ''; let cur = null;
  for (const pid of PLACE_ORDER) {
    const P = PLACES[pid], ls = LEVELS.filter(l => l.place === pid), c = el('div', 'pc' + (open(ls[0]) ? '' : ' lock')); c.style.backgroundImage = `url(img/${pid}-s.webp)`; c.innerHTML = `<h2>${P.name}</h2><small>${P.sub}</small><svg class="arc" viewBox="0 0 600 120" preserveAspectRatio="none"><path d="M-10 60 Q 45 20 100 112 Q 200 -60 300 112 Q 400 -60 500 112 Q 555 20 610 60" fill="none" stroke="#f7f1e1" stroke-width="4" stroke-dasharray="1 11" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
    const n = el('div', 'nodes'); for (const l of ls) { const ok = open(l), now = ok && !(stars[l.id] & 1), b = el('button', 'nd' + (ok ? now ? ' now' : '' : ' lock'), `<i style="background-image:url(img/p-${l.who}.webp)"></i><span>${WHO[l.who]}</span>${starRow(stars[l.id] || 0)}`); b.disabled = !ok; b.setAttribute('aria-label', `Shootout ${l.id}, ${WHO[l.who]}`); b.onclick = () => { audio.ui(); intro(l) }; n.append(b); if (now) cur = c } c.append(n); s.append(c);
  }
  if (cur) requestAnimationFrame(() => { s.scrollLeft = Math.max(0, cur.offsetLeft - 24); s.scrollTop = Math.max(0, cur.offsetTop - s.offsetTop - 8) });
}
const CTL = () => isTouch ? [['touch', 'Swipe'], ['tilt', 'Tilt'], ['cam', 'Camera']] : [['mouse', 'Mouse'], ['phone', 'Phone'], ['cam', 'Camera']];
function ctlRow(box) { box.innerHTML = ''; for (const [k, t] of CTL()) { const b = el('button', ctl === k ? 'on' : '', k === 'phone' && G.big && G.nPad ? 'Phone connected' : t); b.onclick = () => { audio.ui(); pick(k, () => ctlRow(box)) }; box.append(b) } }
function closeCam() { if (G.cam) { G.cam.stop(); G.cam = null; if (ctl === 'cam') ctl = isTouch ? 'touch' : 'mouse' } $('camDock').style.display = 'none' }
async function pick(k, back) {
  const from = G.scr; if (k === 'tilt') { if (!(await ctrl.setTilt(true))) { hint('Motion is blocked. Allow it for this site and reload'); return } closeCam(); ctl = k } else { ctrl.setTilt(false); if (k === 'phone') { if (!(G.big && G.nPad)) return bigRoom(() => { closeCam(); ctl = 'phone'; show(from); back() }, () => show(from)); closeCam(); ctl = k } else if (k === 'cam') return camera(() => { ctl = 'cam'; show(from); back() }, () => { closeCam(); show(from) }); else { closeCam(); ctl = k } } back();
}
async function intro(l) {
  G.state = 'intro'; G.kind = 'story'; G.level = l; G.friend = null; await stage(l.place, l.who); if (G.state !== 'intro') return; newMatch(demoCfg()); G.m.phase = 'idle'; const sp = l.say[0], who = sp === l.who ? G.cast.foeKick : G.folk.find(f => f === pool['watch:' + sp]) || G.cast.foeKick; talkTo(who, l.id === 7 ? 'flex' : 'talk'); audio.ambience(l.place); show('intro');
  $('inT').textContent = `${l.id}. ${WHO[l.who]}`; $('inW').textContent = WHO[sp] + ':'; $('inS').textContent = l.say[1]; const v = stars[l.id] || 0; $('inG').innerHTML = [[1, `Survive ${l.n} kicks. Let in ${l.allow} at most`], [2, l.mission.t], [4, l.allow > 1 ? `Let in only ${l.allow - 1}` : 'Let in nothing at all']].map(([b, t]) => `<div class="goal"><i class="star${v & b ? ' y' : ''}"></i>${t}</div>`).join(''); ctlRow($('inC')); const nx = LEVELS[l.id]; if (nx && nx.place !== l.place) world.preload(nx.place);
}
function talkTo(a, mood = 'talk') { G.talk = a; a.place(0, -3.1, 0); a.set(mood); view.mode = 'talk'; view.cut = true; view.placed = -1 }
function untalk() { const a = G.talk; G.talk = null; view.lastPlan = null; if (!a) return; a.root.visible = false; if (a.home) { a.place(...a.home, Math.PI + (a.home[0] > 0 ? .35 : -.35)) } a.mood = 'idle'; a.bw = 0 }
function tips(list, then) { list = list.filter(k => k && TIPS[k] && !store.get('tip-' + k, 0)); if (!list.length || AUTO || Q.has('go')) return then(); const k = list.shift(), t = TIPS[k]; store.set('tip-' + k, 1); $('hwT').textContent = t[0]; $('hwS').innerHTML = t[1] + (t[2] ? '<br><br>' + t[2] : ''); show('how'); $('bHow').onclick = () => { audio.ui(); tips(list, then) } }
const how = () => ({ touch: 'swipe' })[ctl] || ctl;
function play(cfg) {
  untalk(); G.state = 'play'; G.cfg = cfg; G.paused = false; view.mode = 'match'; view.cut = view.cutH = true; show(null); $('skip').style.display = 'none'; $('tiltB').style.display = isTouch && ctl !== 'cam' ? 'block' : 'none'; tiltLabel(); ctrl.recentre(); const m = newMatch(cfg, AUTO); board(); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } return m;
}
const easeOf = id => Math.max(0, .5 - .042 * (id - 1));
function startLevel() { const l = G.level; tips([how(), l.tip === 'swipe' ? null : l.tip], () => play({ n: l.n, allow: l.allow, ai: l.ai, ease: easeOf(l.id), mission: { ...l.mission } })) }
async function endless() { const un = PLACE_ORDER.filter(p => open(LEVELS.find(l => l.place === p))), pl = Q.get('place') || un[Math.floor(Math.random() * un.length)], who = LEVELS.filter(l => l.place === pl)[Math.floor(Math.random() * 3)].who; G.level = null; G.friend = null; G.state = 'load'; await stage(pl, who); G.kind = 'end'; audio.ambience(pl); tips([how()], () => play({ n: 1e9, lives: 3, ai: ramp(0), ease: .2 })) }
function finish(win) {
  const m = G.m; G.state = 'over'; $('hud').classList.remove('rep', 'slow'); document.body.classList.remove('shoot'); audio.whistle(3); setTimeout(() => audio.win(win || G.kind === 'end'), 500); if (win) { folk('cheer', 6); audio.clap(60, .7, 2.6); if (PLACES[G.place].crowd) { audio.crowd(true, .6, 24); world.hype = 1.6 } if (G.level && G.level.id === 12 || G.kind === 'vs') world.confetti() } pads('say', { t: win ? 'You did it!' : 'Full time', b: win ? 'Won!' : '' });
  const f = [[m.saves, m.saves === 1 ? 'save' : 'saves'], [m.catches, m.catches === 1 ? 'clean catch' : 'clean catches'], [m.best, 'best run']]; $('ovF').innerHTML = f.map(([a, b]) => `<span><b>${a}</b>${b}</span>`).join(''); const row = $('ovSt'); row.style.display = 'none'; for (const b of ['bMap', 'bHome', 'bAgain']) $(b).style.display = 'none'; $('ovS').style.display = ''; const say = $('ovSay'); say.innerHTML = '';
  const next = (t, fn) => { $('bNext').textContent = t; $('bNext').onclick = () => { audio.ui(); fn() } };
  if (G.kind === 'story') {
    const l = G.level, b4 = total(), had = stars[l.id] || 0; let got = 0; if (win) got = 1 | (m.mission && m.mission.done ? 2 : 0) | (m.goals <= l.allow - 1 ? 4 : 0); stars[l.id] = had | got; if (!Q.get('all') && !AUTO) store.set('stars', stars); const nw = GLOVES.find(p => p.stars > b4 && p.stars <= total());
    $('ovT').textContent = win ? (l.id === 12 ? 'You won the Monsoon Cup!' : l.id === 1 ? 'You’re our keeper now' : `${l.team} are out`) : `${l.team} go through`; $('ovS').style.display = 'none'; row.style.display = win ? '' : 'none'; row.innerHTML = [1, 2, 4].map((b, i) => `<i class="star${got & b ? ' y' : ''}" style="animation-delay:${.3 + i * .22}s"></i>`).join(''); if (win) [1, 2, 4].forEach((b, i) => got & b && setTimeout(() => audio.star(i), 1200 + i * 220));
    say.innerHTML = (win ? `<span class="who">${WHO[l.win[0]]}:</span> ${l.win[1]}` : `<span class="who">Avô Tino:</span> ${G.why && G.why !== 'So close. Swipe further' ? G.why + '. Again.' : 'So close. Drink some water and go again.'}`) + (nw ? `<br><br><b>New gloves: ${nw.name}.</b> ${nw.note}` : ''); next(win ? (l.id < 12 ? 'Next' : 'To the map') : 'Try again', () => win ? (l.id < 12 ? intro(LEVELS[l.id]) : openMap()) : startLevel()); if (win) $('bAgain').style.display = ''; $('bAgain').onclick = () => { audio.ui(); startLevel() }; $('bMap').style.display = '';
  } else if (G.kind === 'end') { const b = store.get('best', 0), rec = m.saves > b; if (rec && !AUTO) store.set('best', m.saves); $('ovT').textContent = rec ? 'New best!' : 'Three got past you'; $('ovS').textContent = m.saves; say.textContent = rec ? 'Nobody in Mango Lane has saved more.' : `Your best is ${b}.`; next('Again', endless); $('bHome').style.display = '' }
  else { const a = m.ours.filter(v => v).length, b = m.theirs.filter(v => v).length; $('ovT').textContent = win ? `You beat ${fname()}` : `${fname()} wins`; $('ovS').textContent = `${a} : ${b}`; next('Rematch', G.kind === 'vs' ? again : () => duelCpu(G.foe)); $('bHome').style.display = '' }
  setTimeout(() => { if (G.state === 'over') show('over') }, win ? 1900 : 1300);
}
function leave() { G.paused = false; untalk(); if (G.vs) { try { G.vs.leave() } catch (e) { } G.vs = null } document.body.classList.remove('shoot'); G.kind === 'story' ? openMap() : home() }
const pause = v => { if (G.state !== 'play') return; if (G.kind !== 'vs') G.paused = v; show(v ? 'pause' : null) };

// your kick in a duel: from the ball to where the swipe ends. Speed is power, a bent path is curl
G.onShoot = d => {
  const p = d.p, a = p[0], b = p[p.length - 1], S = Math.min(innerWidth, innerHeight), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); $('aimP').setAttribute('d', ''); if (l < S * .12 || dy > -S * .05) { hint('Swipe up from the ball to a corner', 1600); return }
  const m = G.m, bl = view.project(m.b.x, m.b.y, m.b.z), q = view.toPlane(bl.x + dx, bl.y + dy, 0), near = Math.hypot(a[0] - bl.x, a[1] - bl.y) < S * .3, e = near ? view.toPlane(b[0], b[1], 0) : q; let bow = 0; for (const c of p) { const k = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / l; if (Math.abs(k) > Math.abs(bow)) bow = k } const sp = l / Math.max(50, b[2] - a[2]) / S * 1000, T = cl(1.18 - .115 * sp, .60, 1.25), er = cl((.86 - T) * 1.5, 0, .5), curl = Math.abs(bow) / l > .05 ? cl(bow / l * 7, -1.7, 1.7) : 0; m.shoot(e.x + rnd(-er, er), Math.max(.14, e.y + rnd(-er, er) * .7), T, curl); hint('')
};
addEventListener('pointermove', e => { const m = G.m; if (G.state === 'play' && m && m.role === 'shoot' && m.phase === 'aim' && e.buttons && !G.scr) { (G.path = G.path || []).push(e.clientX.toFixed(0) + ' ' + e.clientY.toFixed(0)); $('aimP').setAttribute('d', 'M' + G.path.join('L')) } }); addEventListener('pointerup', () => { G.path = null; $('aimP').setAttribute('d', '') });
G.onTap = () => { const m = G.m; if (m && m.stage === 'rep') m.endRep() }; tap('skip', () => G.onTap());

// ---------------------------------------------------------------- gloves
function rack() { show('rack'); G.state = 'rack'; $('rackN').textContent = `${total()} / 36`; const g = $('rackG'); g.innerHTML = ''; for (const p of GLOVES) { const ok = total() >= p.stars, b = el('button', 'pd' + (glove === p ? ' on' : '') + (ok ? '' : ' lock'), `<img src="img/g-${p.id}.webp" alt=""><b>${p.name}</b>${ok ? p.note : `Needs ${p.stars} stars`}`); b.disabled = !ok; b.onclick = () => { glove = p; store.set('glove', p.id); view.setGloves(p.id); if (pool['keep:lia']) pool['keep:lia'].wear(p.id); audio.glove('catch'); rack() }; g.append(b) } }

// ---------------------------------------------------------------- phone as the gloves (this is the big screen)
const LINK = (k, c) => location.origin + location.pathname + (Q.get('peer') ? '?peer=' + Q.get('peer') : '') + '#' + k + '-' + c;
async function qr(url) { try { if (!window.qrcode) await new Promise((a, b) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = a; s.onerror = b; document.head.append(s) }); const q = window.qrcode(0, 'M'); q.addData(url); q.make(); return `<div style="width:180px;height:180px;background:#fff;border-radius:10px;padding:4px;flex:none">${q.createSvgTag({ scalable: true, margin: 2 })}</div>` } catch (e) { return '' } }
const joinCard = (title, body, buttons) => { $('jnT').textContent = title; $('jnB').innerHTML = body; $('jnE').textContent = ''; const r = $('jnR'); r.innerHTML = ''; for (const [t, f, c] of buttons) { const b = el('button', 'btn ' + (c || ''), t); b.onclick = () => { audio.unlock(); audio.ui(); f(b) }; r.append(b) } show('join') };
const codeBox = (sq, text, c) => `<div class="row" style="flex-wrap:${isTouch ? 'wrap' : 'nowrap'};gap:20px;margin:14px 0">${sq}<p class="say" style="margin:0">${text}<br><b class="kode">${c}</b></p></div>`;
async function bigRoom(ok, back) {
  const { host, newCode } = await import('./net.js?v=2'); joinCard('Use your phone as the gloves', '<p class="say">Opening a room…</p>', [['Back', back, 'line']]); if (!G.big) { const c = G.code = Q.get('code') || newCode(); try { G.big = await host(c) } catch (e) { $('jnE').textContent = 'Could not open a room. Check the internet and try again.'; return } const n = G.big; n.onPeers(p => { G.nPad = p.length; if (!p.length && ctl === 'phone' && G.state === 'play') hint('The phone left. Open the link again to reconnect', 6000) }); n.on('ready', () => { G.nPad = Math.max(1, G.nPad || 0); audio.star(1); if (G.onPad) G.onPad() }); n.on('g', d => { G.pg = { x: cl(+d.x || 0, -1, 1), y: cl(+d.y || 0, -1, 1), t: performance.now() } }) }
  G.onPad = () => { G.onPad = null; ok() }; if (G.nPad) return G.onPad(); $('jnB').innerHTML = codeBox(await qr(LINK('join', G.code)), 'Point your phone’s camera at this square and open the link.<br><br>Or open Safe Hands on the phone, tap <b>Phone as gloves</b> and type', G.code); $('jnE').textContent = '';
}
function typeCode(title, text, go, back) { joinCard(title, `<p class="say">${text}</p><p style="margin-bottom:12px"><input class="code" id="codeI" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code"></p>`, [['Join', () => { const c = $('codeI').value.trim().toUpperCase(); if (c.length === 4) go(c); else $('jnE').textContent = 'The code has 4 letters.' }], ['Back', back, 'line']]); $('codeI').focus() }
async function bePad(c) { G.state = 'pad'; G.m = null; show('pad'); audio.ambience(null); const { startPad } = await import('./pad.js?v=2'); G.pad = await startPad(c, w => { typeCode('Phone as gloves', 'Type the code on the big screen.', bePad, home); $('jnE').textContent = w === 'no screen with that code' ? 'No screen with that code. Check the letters.' : 'Could not connect. Try again.' }) }

// ---------------------------------------------------------------- duels: you save one, you shoot one
const FACES = ['lia', 'savio', 'zelia', 'pinto', 'kiara', 'arjun', 'zara', 'tino']; let meWho = store.get('who', 'lia'), meName = store.get('name', '');
function duel() {
  G.state = 'join'; joinCard('Shootout duel', `<p class="say">Take turns. You save one, then you shoot one. Five kicks each.</p><p><input id="nmI" maxlength="10" placeholder="Your name" value="${meName.replace(/[^\p{L}\p{N} ]/gu, '')}" style="font:700 18px Figtree;padding:12px 14px;border:2px solid #17324d44;border-radius:8px;width:100%;user-select:text;-webkit-user-select:text"></p><div class="faces" id="whoI">${FACES.map(w => `<button data-w="${w}" class="${w === meWho ? 'on' : ''}" style="background-image:url(img/p-${w}.webp)" aria-label="${WHO[w]}"></button>`).join('')}</div>`, [['Against the computer', () => { keep(); const f = FACES.filter(w => w !== meWho && w !== 'lia'); duelCpu(f[Math.floor(Math.random() * f.length)]) }], ['Invite a friend', () => { keep(); vsHost() }, 'alt'], ['I have a code', () => { keep(); typeCode('Join a friend', 'Type the code your friend sees.', vsJoin, duel) }, 'line'], ['Back', home, 'line']]);
  const keep = () => { meName = $('nmI').value.trim().slice(0, 10) || 'Friend'; store.set('name', meName); store.set('who', meWho) }; $('whoI').onclick = e => { const w = e.target.dataset.w; if (!w) return; meName = $('nmI').value; meWho = w; duel() };
}
async function duelCpu(foe) { G.level = null; G.friend = null; G.wantDuel = true; G.state = 'load'; const un = PLACE_ORDER.filter(p => open(LEVELS.find(l => l.place === p))), pl = Q.get('place') || un[Math.floor(Math.random() * un.length)], k = cl(total() / 36, 0, 1); G.key = ''; await stage(pl, foe, meWho); G.kind = 'duel'; audio.ambience(pl); tips([how()], () => play({ n: 5, ai: { ...LEVELS[6].ai, T: mix(.98, .82, k), wide: mix(.65, .9, k), reb: 0, mix: { place: 5, power: 3, curl: 3, low: 2, chip: 1 } }, ease: .2, duel: { first: Math.random() < .5 ? 'keep' : 'shoot', skill: mix(.35, .6, k) } })) }
const clean = d => ({ name: String(d.name || 'Friend').replace(/[<>&"]/g, '').slice(0, 10), who: FACES.includes(d.who) ? d.who : 'savio' });
async function vsHost() {
  const { host, newCode } = await import('./net.js?v=2'), c = Q.get('code') || newCode(); joinCard('Waiting for your friend', '<p class="say">Opening a room…</p>', [['Back', leave, 'line']]); G.kind = 'vs'; let n; try { n = G.vs = await host('f' + c) } catch (e) { $('jnE').textContent = 'Could not open a room. Check the internet and try again.'; return }
  const u = LINK('vs', c); joinCard('Waiting for your friend', codeBox(isTouch ? '' : await qr(u), 'Send them the link, or tell them the code', c), [['Share link', async b => { try { if (navigator.share) await navigator.share({ title: 'Safe Hands', text: 'Penalty shootout? You against me.', url: u }); else { await navigator.clipboard.writeText(u); b.textContent = 'Link copied' } } catch (e) { } }], ['Back', leave, 'line']]);
  n.on('hi', d => { if (G.friend && G.state === 'play') return; G.friend = clean(d); G.vsHost = true; deal(Q.get('place') || PLACE_ORDER[Math.floor(Math.random() * 4)]) }); wireVs(n); n.onPeers(p => { if (!p.length && G.friend) gone() });
}
function deal(place) { const first = Math.random() < .5; G.vs.emit('go', { place, first: !first, name: meName, who: meWho }); vsStart(place, first) }
async function vsJoin(c) { const { join } = await import('./net.js?v=2'); if (!meName) meName = 'Friend'; G.kind = 'vs'; G.state = 'join'; joinCard('Joining', '<p class="say">Finding your friend…</p>', [['Back', leave, 'line']]); let n; try { n = G.vs = await join('f' + c) } catch (e) { $('jnE').textContent = e.code === 'no screen with that code' ? 'No room with that code. Check the letters.' : 'Could not connect. Try again.'; return } n.on('go', d => { G.friend = clean(d); G.vsHost = false; vsStart(PLACES[d.place] ? d.place : 'lane', !!d.first) }); n.onLost = gone; wireVs(n); n.emit('hi', { name: meName, who: meWho }) }
function wireVs(n) {   // each side judges its own saves, so nobody loses to a slow network
  const ok = () => G.kind === 'vs' && G.m && G.m.cfg.duel && G.m.cfg.duel.remote; G.early = null; let seen = performance.now(); n.on('hb', () => { seen = performance.now() }); clearInterval(G.hb); G.hb = setInterval(() => { if (G.vs !== n) return clearInterval(G.hb); n.emit('hb', {}); if (!G.friend) seen = performance.now(); else if (performance.now() - seen > 20000) gone() }, 2000);
  n.on('shot', d => { d.i = +d.i || 0; if (!ok()) { G.early = d; return } const m = G.m; if (m.i === d.i && m.role === 'keep' && m.phase === 'ready' && !m.shotIn) { m.remoteShot(d) } else m.cfg.duel.queue = d });
  n.on('k', d => { if (ok()) G.m.rk = { x: cl(+d.x || 0, -4, 4), y: cl(+d.y || 1, .1, 2.6) } }); n.on('res', d => { if (ok() && G.m.role === 'shoot' && G.m.i === d.i) G.m.rres = ['catch', 'parry', 'tip', 'block', 'post', 'wide', 'goal'].includes(d.k) ? d.k : 'goal' }); n.on('again', () => { if (G.vsHost) again() });
}
async function vsStart(place, first) { if (ctl === 'phone') ctl = 'mouse'; G.level = null; G.wantDuel = true; G.state = 'load'; G.key = ''; await stage(place, G.friend.who, meWho); if (!G.vs) return; G.kind = 'vs'; audio.ambience(place); const q = G.early; G.early = null; play({ n: 5, ai: LEVELS[6].ai, ease: .2, duel: { first: first ? 'keep' : 'shoot', remote: true, queue: q, send: (t, d) => G.vs && G.vs.emit(t, d) } }) }
function again() { if (!G.vs) return; if (G.vsHost) deal(PLACE_ORDER[Math.floor(Math.random() * 4)]); else { G.vs.emit('again', {}); $('bNext').textContent = 'Asking…' } }
function gone() { if (G.kind !== 'vs' || !G.friend) return; const n = G.friend.name; G.friend = null; if (G.vs) { try { G.vs.leave() } catch (e) { } G.vs = null } G.state = 'join'; if (G.m) G.m.phase = 'idle'; joinCard(n + ' left', '<p class="say">You can start another duel any time.</p>', [['Home', home]]) }

// ---------------------------------------------------------------- camera
async function camera(ok, back) {
  show('camS'); const { makeWebcam } = await import('./webcam.js?v=2'); const c = G.cam = G.cam || makeWebcam(), box = $('cmP'); box.innerHTML = ''; c.preview.style.cssText = 'width:100%;max-width:320px;border-radius:10px;display:block'; box.append(c.preview); const say = t => { $('cmS').textContent = t }; $('bCamGo').disabled = true; $('bCamX').onclick = () => { audio.ui(); back() }; $('bCamGo').onclick = () => { audio.ui(); $('camDock').innerHTML = ''; c.preview.style.cssText = ''; $('camDock').append(c.preview); $('camDock').style.display = 'block'; ok() };
  say('Stand where the camera sees you from the waist up.'); try { await c.start(say) } catch (e) { say(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site and try again.' : e.message === 'no camera' ? 'No camera found on this device.' : 'The camera did not start. Close other apps that use it and try again.'); return }
  say('Stand back so both hands stay in the picture when you stretch. The yellow dots are your gloves.'); $('bCamGo').disabled = false;
}

// ---------------------------------------------------------------- buttons
const tiltLabel = () => { $('tiltB').textContent = 'Tilt: ' + (ctrl.tilt ? 'on' : 'off') };
$('tiltB').onclick = async () => { audio.ui(); const v = !ctrl.tilt; if (!(await ctrl.setTilt(v))) hint('Motion is blocked. Allow it for this site and reload'); else hint(v ? 'Lean the phone to dive. Swiping works too' : 'Swipe to dive'); ctl = ctrl.tilt ? 'tilt' : 'touch'; tiltLabel() };
tap('bStory', openMap); tap('bVs', duel); tap('bEnd', endless); tap('bRack', rack); tap('bBig', () => isTouch ? typeCode('Phone as gloves', 'On a laptop or TV, open Safe Hands and tap <b>Phone as gloves</b>. Then type its code here.', bePad, home) : bigRoom(() => { ctl = 'phone'; openMap() }, home));
document.querySelectorAll('[data-home]').forEach(b => { b.onclick = () => { audio.ui(); home() } }); tap('bGo', startLevel); tap('bBack', () => { untalk(); openMap() }); tap('bMap', openMap); tap('bHome', leave); tap('bPause', () => pause(true)); tap('bRes', () => pause(false)); tap('bQuit', leave);
const snd = () => { $('sndW').style.display = audio.on ? '' : 'none'; $('bSnd2').textContent = 'Sound: ' + (audio.on ? 'on' : 'off') }; for (const b of ['bSnd', 'bSnd2']) tap(b, () => { audio.on = !audio.on; snd() }); snd();
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { if (G.scr === 'pause') pause(false); else if (!G.scr) pause(true) } if (e.code === 'Enter' && G.scr === 'how') $('bHow').click() });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play' && !AUTO && !G.scr) pause(true) });

// ---------------------------------------------------------------- loop
let last = 0, sentK = 0; function step(dt) {
  const m = G.m; if (!m) return; if (!G.paused && G.scr !== 'how') {
    if (!m.auto) { const I = m.input, now = performance.now(); if (ctl === 'cam' && G.cam) { const h = G.cam.hand; I.mode = 'direct'; I.two = G.cam.live(); if (I.two) { const s = (m.pl.gh - .08 - REST_Y) / .60, Y = v => REST_Y + (v > 0 ? v * s : v * 1.5); I.x = h.x; I.y = Y(h.h); I.L = [h.L[0], Y(h.L[1])]; I.R = [h.R[0], Y(h.R[1])] } else { I.x = 0; I.y = REST_Y } } else if (ctl === 'phone' && G.big) { I.mode = 'direct'; I.two = false; const p = G.pg; I.x = p ? p.x : 0; I.y = p ? tiltY(p.y, m.pl.gh) : REST_Y } else ctrl.update(I) }
    m.update(dt); if (m.phase === 'run') { const s = Math.floor((m.tau + 9) / .235); if (s !== G.st && m.tau < -.05) { G.st = s; if (Math.abs(m.tau) < m.plan.T) audio.step(.14 * vol()) } } if (G.vs && m.role === 'keep' && m.cfg.duel && performance.now() - sentK > 45) { sentK = performance.now(); G.vs.emit('k', { x: +m.k.x.toFixed(2), y: +m.k.y.toFixed(2) }) }
  }
  view.frame(G.paused ? 0 : dt, { m, striker: G.striker, keeper: G.keeper, folk: G.folk, talk: G.talk, side: 'k' });
}
G.step = (n = 1, dt = 1 / 60, draw = true) => { const r = view.r.render; for (let i = 0; i < n; i++) { if (i < n - 1 || !draw) view.r.render = () => { }; else view.r.render = r; step(dt) } view.r.render = r };
G.api = { intro, startLevel, play, openMap, home, finish, stage, endless, rack, duel, duelCpu, LEVELS, PLACES, GLOVES, store, pick, talkTo, person, setCtl: v => { ctl = v }, bePad, vsJoin, easeOf, ramp };
function loop(t) { requestAnimationFrame(loop); const ms = t - last; last = t; if (Q.has('stop') || G.scr === 'map' || G.scr === 'rack' || G.state === 'pad') return; view.pace(ms); step(Math.min(.05, ms / 1000) * G.speed) }

(async () => {
  const h = location.hash.match(/^#(join|vs)-([a-z]{4})$/i); if (h && h[1].toLowerCase() === 'join') { loading(false); bePad(h[2].toUpperCase()); requestAnimationFrame(loop); return }
  try { await loadGloves(); if (h) { loading(false); await vsJoin(h[2].toUpperCase()) } else if (Q.get('level')) { await intro(LEVELS[Q.get('level') - 1]); if (Q.has('go')) startLevel() } else await home() } catch (e) { console.error(e); loading(true, 'Something did not load. Check the internet and reload.'); return }
  requestAnimationFrame(loop); window.done = true;
})();
