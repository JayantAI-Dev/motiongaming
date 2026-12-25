// Power Punch: screens, the road to the title, bouts, the mitt workout, phones as fists.
import { View, isTouch } from './view.js?v=1';
import { Fighter, loadModel, dropModel, loadGloves, clamp as cl } from './fighter.js?v=1';
import { Fight, botPlay, isStraight } from './fight.js?v=1';
import { Workout, WORK, kcal } from './workout.js?v=1';
import { createInput } from './input.js?v=1';
import { audio } from './audio.js?v=1';
import { buzz } from './motion.js?v=1';
import { PLACES, PLACE_ORDER, WHO, LEVELS, TIPS, CTL, GLOVES } from './levels.js?v=1';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const store = { get(k, d) { try { const v = localStorage.getItem('pp-' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } }, set(k, v) { try { localStorage.setItem('pp-' + k, JSON.stringify(v)) } catch (e) { } } };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e };
const stars = store.get('stars', {}); if (Q.get('all')) for (const l of LEVELS) stars[l.id] = 7;
const bits = v => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1), total = () => LEVELS.reduce((s, l) => s + bits(stars[l.id] || 0), 0), open = l => l.id === 1 || (stars[l.id - 1] & 1);
let glove = GLOVES.find(g => g.id === store.get('glove', 'rice')) || GLOVES[0]; if (glove.stars > total()) glove = GLOVES[0];
let ctl = isTouch ? 'touch' : 'mouse'; const AUTO = +Q.get('auto') || 0;

const view = new View($('gl')), world = view.world, G = window.__pp = { view, stars, state: 'load', speed: 1, get ctl() { return ctl } };
// whatever you play with, it ends up here
const act = { punch: (t, q, s) => G.f && G.f.punch(t, q, s), slip: (d, h) => G.f && G.f.slip(d, h), duck: h => G.f && G.f.duck(h), release: k => G.f && G.f.release(k), block: v => G.f && G.f.block(v) };
G.live = () => G.state === 'play' && !G.paused && !G.scr; G.act = act; const guarded = {}; for (const k in act) guarded[k] = (...a) => { if (G.live()) act[k](...a) }; const ctrl = createInput($('gl'), G); addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());

// ---------------------------------------------------------------- screens
const SCR = ['home', 'map', 'intro', 'rest', 'over', 'pause', 'how', 'rack', 'work', 'join', 'camS', 'pad'];
function show(id) { view.side = id === 'intro' || id === 'rest' ? -1 : id === 'over' ? 1 : 0; for (const s of SCR) $(s).classList.toggle('on', s === id); $('hud').classList.toggle('on', G.state === 'play' && (!id || id === 'pause')); G.scr = id }
const loading = (on, t) => { if (t) $('loadT').textContent = t; $('load').classList.toggle('off', !on) };
const starRow = v => '<span class="s">' + [1, 2, 4].map(b => `<i class="star${v & b ? ' y' : ''}"></i>`).join('') + '</span>';
const tap = (id, f) => { $(id).onclick = e => { audio.unlock(); audio.ui(); f(e) } };

// ---------------------------------------------------------------- people
const pool = {}, TALL = { guna: 1.62, selvi: 1.64, bala: 1.84, jo: 1.80, fathima: 1.60, kannan: 1.93, mani: 1.76, lucky: 1.72, rajan: 1.90, thoibi: 1.61, suman: 1.80, devika: 1.78, kayal: 1.60, anbu: 1.72, amma: 1.60 };
async function person(name, job = 'foe') {
  const k = job + ':' + name; if (!pool[k]) { const g = await loadModel(name); if (!pool[k]) { const w = WHO[name], f = new Fighter(g, { gloves: job === 'coach' || name === 'anbu' || name === 'amma' ? null : name === 'kayal' ? glove.c : w.gl, mitts: job === 'coach', stance: w.st || 1, arms: job === 'me' }); if (job !== 'me') { f.scale = TALL[name] / (f.eyeY + .11); f.root.scale.setScalar(f.scale) } f.root.visible = false; pool[k] = f } } return pool[k];
}
const cast = f => { for (const k in pool) if (pool[k].root.parent && !f.includes(pool[k])) view.scene.remove(pool[k].root); for (const p of f) { if (!p.root.parent) view.scene.add(p.root); p.root.visible = true } G.on = f };
// phones have little memory: only the people on stage, Kayal and the coach stay loaded
function tidy(keep) { const names = new Set(Object.keys(pool).map(k => k.split(':')[1])); for (const n of names) { if (keep.includes(n) || n === 'kayal' || n === 'anbu') continue; for (const k in pool) if (k.endsWith(':' + n)) { const f = pool[k]; if (f.root.parent) view.scene.remove(f.root); f.root.traverse(o => { if (o.geometry && o.isSkinnedMesh) { o.geometry.dispose(); o.skeleton.dispose() } }); delete pool[k] } dropModel(n) } G.on = (G.on || []).filter(f => f.root.parent) }
async function stage(place, ...need) {
  const quick = world.id === place && need.every(([n, j]) => pool[(j || 'foe') + ':' + n]); if (!quick) { loading(true, world.id === place ? 'Calling ' + WHO[need[0][0]].n : PLACES[place].name); await new Promise(r => setTimeout(r, 30)); tidy(need.map(n => n[0])) } const r = await Promise.all([world.load(place), ...need.map(([n, j]) => person(n, j))]); G.place = place; if (!quick) { cast(r.slice(1)); view.r.compile(view.scene, view.cam) } audio.ambience(place); return r.slice(1);
}
const pose = (f, x, z, yaw, kind, o) => { f.act = null; f.crouch = 0; f.tired = 0; f.dizzy = 0; f.mood = ''; f.place(x, z, yaw); f.setGuard('closed', 0); f.do(kind, { cut: .01, ...o }); return f };

// ---------------------------------------------------------------- little messages
const call = (t, s = '', c = '', d = 1.1) => { const e = $('call'); e.innerHTML = t + (s ? `<small>${s}</small>` : ''); e.className = c; e.style.setProperty('--d', d + 's'); void e.offsetWidth; e.classList.add('go') };
const hint = (t, ms = 2400) => { const h = $('hint'); clearTimeout(hint.t); if (!t) return h.classList.remove('on'); h.innerHTML = t; h.classList.add('on'); hint.t = setTimeout(() => h.classList.remove('on'), ms) };
const pads = (t, d) => { if (G.big) G.big.emit(t, d) }, feel = (p, t, h) => { if (ctl === 'phone') pads('bz', { p, t, h }); else buzz(p) };
const ouch = (a, x) => { const o = $('ouch'); o.style.setProperty('--x', x); o.animate([{ opacity: a }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }) };
const comboN = n => { const e = $('combo'); if (n < 2) return e.classList.remove('on'); e.innerHTML = `${n}<small>in a row</small>`; e.classList.add('on'); e.classList.remove('b'); void e.offsetWidth; e.classList.add('b') };
const v = view.cam.position.clone(), w3 = v.clone();
// where glove meets face, a little towards you
function contact(q, type) { G.foe.head(v); w3.copy(view.cam.position).sub(v).normalize(); v.addScaledVector(w3, .13); if (type === 'hook') v.x -= q * .12; else if (type === 'upper') v.y -= .12; else v.y -= .02; return v }

// ---------------------------------------------------------------- the bout
const HOWTO = { closed: 'Gloves shut in front. <b>Hook</b> around them', wide: 'Gloves wide. Go <b>straight</b> through the middle', low: 'Gloves low. Hit the <b>head</b>, not the body' };
const on = {
  throw(t, q) { audio.whiff(.10, -q * .4) }, move(k) { audio.whiff(.05) }, open(d) { if (G.level && G.level.id <= 2 && G.f.S.counter < 3) hint('<b>Now!</b> Hit back', 700) }, taunt() { }, combo0() { comboN(0) },
  wind(c) { if (c.big && !c.fake) audio.tick(false); const n = G.level && G.level.id; if (n && n <= 4 && !c.fake && (G.hurts || 0) + (G.warned = (G.warned || 0) + 1) < 60 && n + (G.f.S.slip + G.f.S.duck + G.f.S.parry) * .5 < 5) hint(c.type === 'hook' ? '<b>Duck!</b>' : c.type === 'upper' ? '<b>Slip!</b>' : c.big ? '<b>Slip!</b>' : 'Slip or block', 650) },
  evade(k, c) { if (k === 'duck') view.push(0, -.3, 0); audio.whiff(.2, c.q * .5); G.f.slowT = .16; G.f.slow = .45 },
  parry(c) { audio.parry(); view.shake = .5; G.f.stop = .05; view.star(at(c), .30, '#bfeaf0', .14); view.spark(at(c), 12, '#dff6ff', 2.2); call('Parried', '', 'good', .7); feel(35, 'Parried') },
  blocked(c, big) { audio.guard(); view.shake = big ? 1.4 : .5; view.spark(at(c), 6, '#fff0d0', 1.4); feel(big ? 80 : 25, 'Blocked'); if (big) { call('', 'That one broke through your block', 'bad', 1); ouch(.35, '50%') } },
  hurt(c, d, why) { G.hurts++; G.why[why ? 'duck' : c.big ? 'power' : c.type] = (G.why[why ? 'duck' : c.big ? 'power' : c.type] || 0) + 1; audio.ouch(c.big, c.q * .3); view.shake = c.big ? 2.4 : 1.4; view.push(c.q * -.6, c.type === 'upper' ? 1.4 : .2, c.big ? 1.2 : .7); ouch(c.big ? 1 : .7, (c.type === 'hook' ? (c.q > 0 ? 95 : 5) : 50) + '%'); G.f.stop = c.big ? .09 : .05; feel(c.big ? [70, 40, 90] : 70, 'Ouch', 1); comboN(0); if (why) hint('Never duck an uppercut. <b>Slip</b> it', 1600) },
  full() { audio.charged(); if (G.level && G.level.id < 5 || !store.get('tip-pow', 0)) { store.set('tip-pow', 1); hint('Power is full. Your next <b>cross, hook or uppercut</b> is a Power Punch', 2600) } pads('say', { t: 'Power is full. Throw your biggest punch.' }) },
  mission(m) { audio.star(2); mission(); $('mis').classList.add('pop') }, progress() { mission() }, down(n) { hint(''); audio.fall(); $('getup').style.display = 'block'; $('guT').textContent = 'Punch to get up'; $('guB').style.transform = 'scaleX(0)'; view.shake = 3; world.hype = 1; call('Down!', '', 'bad', 1.2); feel([120, 60, 160], 'Get up!', 1); audio.crowd(false, .3) },
  rise(u) { $('guB').style.transform = `scaleX(${u})`; audio.tick(u > .7) }, up() { $('getup').style.display = 'none'; call('Up!', '', 'good'); audio.clap(40, .6); audio.crowd(true, .3) },
  air() { audio.whiff(.16) },
  stopped(t, g, n) { audio.guard(); view.star(contact(G.f.pun ? G.f.pun.q : 1, t), .16, '#ffffff', .08); view.shake = .15; feel(12); if (n >= 2 && G.kind === 'story' && G.level.id < 9 || n >= 4) hint(g === 'low' && t === 'upper' ? 'Gloves low. Go <b>over</b> them: straight or hook' : HOWTO[g], 1500) },
  land(p, o) {
    const x = -p.q * .3, c = contact(p.q, p.type); audio.punch(p.type, o.pw ? 1.5 : o.big, x); view.star(c, o.pw ? .95 : .30 + o.big * .22, o.pw ? '#ffc04d' : '#fff3da', o.pw ? .26 : .13); view.spark(c, o.pw ? 60 : Math.round(9 + o.big * 12), o.pw ? '#ffc870' : '#e9f6ff', o.pw ? 4 : 2.3, .4, .8); view.shake = o.pw ? 2.6 : .35 + o.big * .5; view.push(p.q * (p.type === 'hook' ? .5 : .12), p.type === 'upper' ? -.6 : 0, -.4); G.f.stop = o.pw ? .13 : .025 + o.big * .035; comboN(o.combo); feel(o.pw ? [40, 20, 120] : 20 + o.big * 22, o.pw ? 'POWER' : '');
    if (o.pw) { audio.boom(); call('Power Punch!', '', 'good', 1.2); G.f.slow = .22; G.f.slowT = .75; G.zoomT = .8; world.hype = 1; audio.crowd(true, .35); audio.clap(40, .5); if (Math.abs(p.q)) world.bump(.5) } else if (o.tag === 'stop' && o.dm > 4) call('Beat them to it', '', 'good', .7); else if (o.tag === 'taunt') call('Caught dancing', '', 'good', .8); if (o.combo === 5 || o.combo === 9) { audio.crowd(true, .2, 8); world.hype = .6 }
  },
  floored(stay, pw) { audio.boom(); setTimeout(() => { audio.fall(); view.shake = 1.6; world.bump(1) }, 1500); G.zoomT = 1.3; world.hype = 1.6; audio.crowd(true, .5, 20); audio.clap(70, .7, 2.4); call(stay ? 'Knockout!' : 'Knockdown!', '', 'good', 1.8); comboN(0); hint('') },
  count(n, me) { call(n, '', me ? 'bad' : '', .75); audio.tick(n > 7); if (me) audio.heart() }, again() { call('Back up', 'Careful now', '', 1.2) },
  bell(n) { audio.gong(1); call('Box!', '', '', .8); audio.drums(G.bpm, G.lv) }, round(n) { call('Round ' + n, n === G.f.cfg.rounds ? 'Last one' : '', '', 1.3) }, rest(n) { audio.gong(2); audio.drums(0); setTimeout(() => G.f && G.f.state === 'break' && breakCard(n), 900) },
  end(win, how) { finish(win, how) },
};
const at = c => { const f = G.foe; f.gl[c.q > 0 ? 'L' : 'R'].getWorldPosition(v); return v };
function mission() { const m = G.f && G.f.mis; $('mis').style.display = m ? '' : 'none'; if (!m) return; $('misT').textContent = m.done ? 'Done: ' + m.t : m.n > 1 ? `${m.t} (${m.v}/${m.n})` : m.t; $('mis').classList.toggle('done', !!m.done); $('mis').firstElementChild.className = 'star' + (m.done ? ' y' : ''); if (!m.done) $('mis').classList.remove('pop') }
// the bars, only touched when they change
const H = {}, bar = (id, u) => { u = Math.round(cl(u, 0, 1) * 200) / 200; if (H[id] !== u) { H[id] = u; $(id).style.transform = `scaleX(${u})` } }, put = (id, t) => { if (H[id] !== t) { H[id] = t; $(id).textContent = t } }, cls = (id, c, on) => { const k = id + c; if (H[k] !== on) { H[k] = on; $(id).classList.toggle(c, on) } };
function hud() {
  const F = G.f; if (!F) return; if (G.kind === 'work') { const s = Math.max(0, Math.ceil(F.state === 'ready' ? WORK : F.clock)); put('wkT', Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')); put('wkS', F.state === 'rest' ? 'Breathe' : `Round ${F.round} of ${F.rounds}, ${F.S.hit} hits`); return }
  const P = F.pl; bar('foB', F.hp / F.max); bar('foG', F.hp / F.max); bar('hpB', P.hp / 100); bar('hpG', P.hp / 100); bar('stB', P.stam / 100); bar('pwB', P.full ? 1 : P.power / 100); cls('hpW', 'lo', P.hp < 30); cls('stW', 'out', P.stam < 14); cls('pw', 'full', P.full); put('pwT', P.full ? 'Power Punch!' : 'Power'); const s = Math.max(0, Math.ceil(F.clock)); put('clk', `R${F.round}  ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); const low = P.hp < 30 && F.live ? .8 : 0; if (H.low !== low) $('low').style.opacity = H.low = low; const dk = P.fall * .45; if (Math.abs((H.dk || 0) - dk) > .01) $('dark').style.opacity = H.dk = dk; const lv = .35 + .5 * Math.max(1 - F.hp / F.max, 1 - P.hp / 100); if (Math.abs(lv - (audio.lv || 0)) > .06 && audio.dr) audio.lv = lv;
}

const easeOf = l => Math.min(.75, Math.max(0, .62 - .052 * (l.id - 1)) + .12 * (store.get('lost', {})[l.id] || 0));
const kitOf = l => { const w = WHO[l.who]; return { ai: l.ai, st: w.st, bo: w.bo } };
async function begin(l) {
  G.state = 'load'; const [foe, me] = await stage(l.place, [l.who, 'foe'], ['kayal', 'me']); cast([foe, me]); foe.place(0, 0, 0); me.act = null; G.foe = foe; G.me = me; G.actor = null; G.level = l; G.kind = 'story'; G.why = {}; G.hurts = 0; G.warned = 0; G.bpm = { ice: 96, dock: 104, talkies: 112, arena: 120 }[l.place]; G.lv = .35;
  G.f = new Fight(foe, me, on, { ...kitOf(l), place: l.place, rounds: l.id <= 2 ? 2 : 3, secs: l.id <= 2 ? 50 : 60, mission: l.mission, ease: easeOf(l) }); if (l.mission.k === 'clean') G.f.mis.v = 0; hudFor('fight'); $('foN').textContent = WHO[l.who].n; G.state = 'play'; show(null); view.mode = 'fight'; view.cut = true; world.dimT = 1; loading(false); mission(); call('Round 1', '', '', 1.4); awake(); person('anbu', 'talk'); if (l.win[0] === 'amma') person('amma', 'talk'); person('kayal', 'actor');
}
function hudFor(k) { for (const i of ['foe', 'me']) $(i).style.display = k === 'fight' ? '' : 'none'; $('wk').style.display = k === 'work' ? 'block' : 'none'; $('cueW').style.display = k === 'work' ? 'flex' : 'none'; $('getup').style.display = 'none'; if (k === 'work') $('mis').style.display = 'none'; $('cueW').innerHTML = ''; comboN(0); hint(''); G.paused = false; $('tiltB').style.display = isTouch && ctl !== 'cam' ? 'block' : 'none'; tiltLabel(); ctrl.recentre(); ctrl.clear(); $('low').style.opacity = H.low = 0; $('dark').style.opacity = H.dk = 0 }
const awake = () => { try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } };

// between rounds Master Anbu looks at what went wrong and says one useful thing
const ADVICE = { hook: 'Those hooks swing wide. Get under them. Down, then up with your own.', upper: 'You’re standing still for the uppercut. Step off the line, left or right.', duck: 'Don’t duck when the glove is low! Slip to the side.', power: 'Orange glove, no block. Move. Let the big one hit air.', jab: 'The jab is a nuisance, nothing more. Raise your guard at the last moment and it bounces off.', cross: 'Watch the back hand. When it drops, slip, then answer.', smash: 'When that hand goes over the head, get out of the way.' };
async function breakCard(n) {
  const F = G.f; const a = await person('anbu', 'talk'); if (G.f !== F || F.state !== 'break') return; cast([a]); pose(a, 0, 0, 0, 'talk'); G.actor = a; view.mode = 'talk'; view.cut = true; const w = Object.entries(G.why).sort((x, y) => y[1] - x[1])[0], acc = F.S.thrown ? F.S.landed / F.S.thrown : 0; $('rsT').textContent = `End of round ${n}`;
  $('rsS').textContent = w && w[1] > 1 ? ADVICE[w[0]] || ADVICE.cross : F.S.stopped > F.S.landed ? 'You’re punching gloves, not faces. Look where the guard is, then go where it isn’t.' : acc < .45 ? 'Too many punches into the air. Make them miss first.' : F.S.power === 0 ? 'Keep building that power. When it’s full, don’t waste it on a jab.' : 'Beautiful. Same again, and keep your hands up.';
  $('rsF').innerHTML = `<span><b>${F.S.landed}</b>landed</span><span><b>${F.S.slip + F.S.duck + F.S.parry}</b>dodged</span><span><b>${Math.round(F.pl.hp)}%</b>health</span>`; G.why = {}; show('rest'); audio.clap(20, .3); clearTimeout(G.rt); if (ctl === 'phone' || ctl === 'cam') { pads('say', { t: 'Shake your arms out. Next round soon.' }); let s = 12; const go = () => { if (G.scr !== 'rest') return; $('bRest').textContent = `Next round (${s})`; if (s-- <= 0) resume(); else G.rt = setTimeout(go, 1000) }; go() } else $('bRest').textContent = 'Next round';
}
function resume() { const F = G.f; if (!F || F.state !== 'break') return; cast([G.foe, G.me]); G.foe.place(0, 0, 0); G.foe.free(0); G.actor = null; view.mode = 'fight'; view.cut = true; show(null); ctrl.recentre(); ctrl.clear(); F.nextRound() }

async function finish(win, how) {
  const F = G.f, l = G.level; audio.gong(3); audio.drums(0); comboN(0); hint(''); $('getup').style.display = 'none'; pads('say', { t: win ? 'You won!' : 'Good fight. Go again.' }); if (win) { world.hype = 1.6; audio.crowd(true, .6, 24); audio.clap(80, .8, 3) } else audio.crowd(false, .3); if (how === 'points') { if (!win) G.foe.do('win', { v: 1 }); call('Time!', 'It goes to the judges', '', 1.6) } else if (!win) G.foe.do('win', { v: 2 });
  if (l.mission.k === 'clean' && win && F.downs === 0) { F.mis.v = 1; F.mis.done = true } const b4 = total(), had = stars[l.id] || 0, got = win ? 1 | (F.mis && F.mis.done ? 2 : 0) | (F.pl.hp >= 50 && !F.downs ? 4 : 0) : 0; stars[l.id] = had | got; const lost = store.get('lost', {}); lost[l.id] = win ? 0 : (lost[l.id] || 0) + 1; if (!Q.get('all') && !AUTO) { store.set('stars', stars); store.set('lost', lost); log(F.t, F.S.thrown, F.S.landed) } const nw = GLOVES.find(p => p.stars > b4 && p.stars <= total());
  await new Promise(r => { G.after = { t: win ? 2.4 : 2.0, r } }); if (G.f !== F) return; const helper = l.win[0] === 'amma' ? 'amma' : l.win[0] === 'anbu' ? 'anbu' : null;
  if (win) { const k = await person('kayal', 'actor'), h = helper && await person(helper, 'talk'); if (G.f !== F) return; cast(h ? [k, h] : [k]); pose(k, h ? -.24 : 0, -.5, 0, 'win', { v: l.id % 3 ? 2 : 1 }); if (h) pose(h, .44, -.70, -.25, l.id === 12 ? 'win' : 'talk', { v: 1 }); G.actor = k; view.mode = 'win'; view.cut = true; audio.win(true); if (l.id % 3 === 0 || l.id >= 10) world.confetti(); G.f = null } else { const a = await person('anbu', 'talk'); if (G.f !== F) return; cast([a]); pose(a, 0, 0, 0, 'talk'); G.actor = a; view.mode = 'talk'; view.cut = true; audio.win(false); G.f = null } $('dark').style.opacity = H.dk = 0;
  G.state = 'over'; $('ovT').textContent = win ? (l.id === 12 ? 'Champion of India!' : how === 'ko' ? `${WHO[l.who].n} is out!` : `You beat ${WHO[l.who].n}`) : `${WHO[l.who].n} wins this one`; const row = $('ovSt'); row.style.display = win ? '' : 'none'; row.innerHTML = [1, 2, 4].map((b, i) => `<i class="star${got & b ? ' y' : ''}" style="animation-delay:${.3 + i * .22}s"></i>`).join(''); if (win) [1, 2, 4].forEach((b, i) => got & b && setTimeout(() => audio.star(i), 500 + i * 220));
  const y = Object.entries(G.why).sort((a, b) => b[1] - a[1])[0]; $('ovSay').innerHTML = (win ? `<span class="who">${WHO[l.win[0]].n}:</span> ${l.win[1]}` : `<span class="who">Master Anbu:</span> ${y ? ADVICE[y[0]] : 'Hands up, eyes open.'} Drink some water and go again.`) + (nw ? `<br><br><b>New gloves: ${nw.name}.</b> ${nw.note}` : ''); $('ovF').innerHTML = `<span><b>${F.S.landed}</b>landed</span><span><b>${F.S.best}</b>best run</span><span><b>${F.S.slip + F.S.duck + F.S.parry}</b>dodged</span>`;
  $('bNext').textContent = win ? (l.id < 12 ? 'Next' : 'To the map') : 'Fight again'; $('bNext').onclick = () => { audio.ui(); win ? (l.id < 12 ? intro(LEVELS[l.id]) : openMap()) : startLevel() }; $('bAgain').style.display = win ? '' : 'none'; $('bAgain').onclick = () => { audio.ui(); startLevel() }; $('bMap').style.display = ''; $('bHome').style.display = 'none'; show('over');
}

// ---------------------------------------------------------------- home and the road
async function home() {
  G.state = 'home'; G.kind = 'home'; G.f = null; audio.drums(0); closeCam(); show('home'); const done = LEVELS.filter(l => stars[l.id] & 1).length, l = LEVELS[Math.min(done, 11)]; $('bStory').textContent = done ? 'Next fight' : 'Fight'; const pl = Q.get('place') || l.place; const [k] = await stage(pl, ['kayal', 'actor']); if (G.state !== 'home') return; cast([k]); k.act = null; k.place(0, -.45, 0); k.setGuard('low', 0); k.bounce = .9; k.fidget = true; G.actor = k; G.foe = null; G.sb = { t: .6, q: [] }; view.mode = 'home'; view.cut = true; world.dimT = 1; loading(false);
}
// Kayal warms up on the home screen: combinations, slips, a shake of the arms
function shadow(k, dt) { const S = G.sb; if (!S) return; S.t -= dt; if (S.t > 0) return; if (!S.q.length) { S.q = [...pick(['jc', 'jjc', 'jch', '<h', 'jcu', '>c', 'v', 'jchc'])]; S.t = rnd(.7, 1.5); return } const c = S.q.shift(); if (c === '<' || c === '>') { k.do('slip', { q: c === '<' ? 1 : -1, d: .42 }); S.t = .34 } else if (c === 'v') { k.do('duck', { d: .5 }); S.t = .5 } else { const t = { j: 'jab', c: 'cross', h: 'hook', u: 'upper' }[c]; k.do('punch', { type: t, q: c === 'j' || c === 'h' ? 1 : -1, w: c === 'j' ? .07 : .11, s: .09, f: .05, r: .24, cut: .05 }); S.t = c === 'j' ? .28 : .34 } }
function openMap() {
  G.state = 'map'; G.f = null; audio.drums(0); show('map'); $('mapN').textContent = `${total()} / 36`; const s = $('mapS'), tall = innerWidth <= 700; s.innerHTML = ''; let cur = null; const pts = tall ? [[24, 34], [72, 56], [27, 80]] : [[17, 66], [50, 46], [82, 68]], road = tall ? 'M95 -2 C 95 22, 40 18, 24 34 S 72 38, 72 56 S 27 62, 27 80 S 95 84, 95 102' : 'M-1 52 C 6 52, 8 66, 17 66 S 38 46, 50 46 S 70 68, 82 68 S 96 52, 101 52';
  for (const pid of PLACE_ORDER) {
    const P = PLACES[pid], ls = LEVELS.filter(l => l.place === pid), c = el('div', 'pc' + (open(ls[0]) ? '' : ' lock')); c.style.backgroundImage = `url(img/${pid}-s.webp)`; c.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none"><path d="${road}" stroke="#04161a" stroke-opacity=".45" stroke-width="13" vector-effect="non-scaling-stroke"/><path d="${road}" stroke="#f5ead4" stroke-width="8" vector-effect="non-scaling-stroke"/><path d="${road}" stroke="#c9241b" stroke-width="8" stroke-dasharray="15 15" vector-effect="non-scaling-stroke"/></svg><h2>${P.name}</h2><small>${P.sub}</small>`;
    ls.forEach((l, i) => { const ok = open(l), now = ok && !(stars[l.id] & 1), b = el('button', 'nd' + (ok ? now ? ' now' : '' : ' lock'), `<i style="background-image:url(img/p-${l.who}.webp)"></i><span>${WHO[l.who].n}</span>${starRow(stars[l.id] || 0)}`); b.style.left = pts[i][0] + '%'; b.style.top = pts[i][1] + '%'; b.disabled = !ok; b.setAttribute('aria-label', `Fight ${l.id}, ${WHO[l.who].n}`); b.onclick = () => { audio.ui(); intro(l) }; c.append(b); if (now) cur = c }); s.append(c);
  }
  if (cur) requestAnimationFrame(() => { s.scrollLeft = Math.max(0, cur.offsetLeft - 40); s.scrollTop = Math.max(0, cur.offsetTop - s.offsetTop - 8) });
}
async function intro(l) {
  G.state = 'intro'; G.level = l; G.f = null; G.kind = 'story'; const sp = l.say[0], job = sp === l.who ? 'foe' : 'talk'; const [a] = await stage(l.place, [sp, job], [l.who, 'foe'], ['kayal', 'me']); if (G.state !== 'intro') return; cast([a]); pose(a, 0, 0, 0, 'talk'); G.actor = a; G.foe = null; view.mode = 'talk'; view.cut = true; loading(false); const w = WHO[l.who]; $('inT').textContent = `${l.id}. ${w.n}`; $('inA').textContent = w.tag || ''; $('inW').textContent = WHO[sp].n + ':'; $('inS').textContent = l.say[1]; const st = stars[l.id] || 0; $('inG').innerHTML = [[1, 'Win the fight'], [2, l.mission.t], [4, 'Finish with half your health or more']].map(([b, t]) => `<div class="goal"><i class="star${st & b ? ' y' : ''}"></i>${t}</div>`).join(''); ctlRow($('inC')); show('intro'); const nx = LEVELS[l.id]; if (nx && nx.place !== l.place) world.preload(nx.place);
}
const MODES = () => isTouch ? [['touch', 'Touch'], ['tilt', 'Tilt'], ['cam', 'Camera']] : [['mouse', 'Keys'], ['phone', 'Phone'], ['cam', 'Camera']];
function ctlRow(box) { box.innerHTML = ''; for (const [k, t] of MODES()) { const b = el('button', ctl === k ? 'on' : '', k === 'phone' && G.nPad ? (G.nPad > 1 ? 'Both fists' : 'Phone ready') : t); b.onclick = () => { audio.ui(); choose(k, () => ctlRow(box)) }; box.append(b) } }
function closeCam() { if (G.cam) { G.cam.stop(); G.cam = null; if (ctl === 'cam') ctl = isTouch ? 'touch' : 'mouse' } $('camDock').style.display = 'none' }
async function choose(k, back) {
  const from = G.scr; if (k === 'tilt') { if (!(await ctrl.setTilt(true))) { alertHint('Motion is blocked. Allow it for this site and reload'); return } closeCam(); ctl = k } else { ctrl.setTilt(false); if (k === 'phone') { if (!G.nPad) return bigRoom(() => { closeCam(); ctl = 'phone'; show(from); back() }, () => show(from)); closeCam(); ctl = k } else if (k === 'cam') return camera(() => { ctl = 'cam'; show(from); back() }, () => { closeCam(); show(from); back() }); else { closeCam(); ctl = k } } back();
}
const alertHint = t => { const e = document.querySelector('.scr.on .card') || document.body; let p = e.querySelector('.err'); if (!p) { p = el('p', 'err'); e.append(p) } p.textContent = t };
function card(t, then) { $('hwT').textContent = t[0]; $('hwS').innerHTML = t[1]; show('how'); $('bHow').onclick = () => { audio.ui(); then() } }
function tips(list, then) { list = list.filter(k => k && (TIPS[k] || CTL[k]) && !store.get('tip-' + k, 0)); if (!list.length || AUTO || Q.has('go')) return then(); const k = list.shift(); store.set('tip-' + k, 1); card(CTL[k] || TIPS[k], () => tips(list, then)) }
const startLevel = () => { const l = G.level; tips([ctl, l.tip], () => begin(l)) };

// ---------------------------------------------------------------- the workout
const day = (d = 0) => { const t = new Date(Date.now() - d * 864e5); return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate() };
function log(secs, thrown, hit) { const L = store.get('log', {}), k = day(), o = L[k] = L[k] || { s: 0, p: 0, h: 0, r: 0 }; o.s += Math.round(secs); o.p += thrown; o.h += hit; if (ctl === 'phone' || ctl === 'cam') o.r += Math.round(secs); store.set('log', L) }
const streak = () => { const L = store.get('log', {}); let n = 0, i = L[day()] && L[day()].s > 30 ? 0 : 1; while (L[day(i)] && L[day(i)].s > 30) { n++; i++ } return n };
async function workHome() {
  G.state = 'work'; G.f = null; G.kind = 'home'; show('work'); const L = store.get('log', {}), t = L[day()] || { s: 0, p: 0, r: 0 }, n = streak(); $('wrS').textContent = t.s > 30 ? `${Math.max(1, Math.round(t.s / 60))} ${t.s < 90 ? 'minute' : 'minutes'} and ${t.p} punches so far today.` : 'Master Anbu holds the pads and calls the punches. Hit what he shows you.'; let h = ''; for (let i = 6; i >= 0; i--) { const o = L[day(i)], d = new Date(Date.now() - i * 864e5); h += `<span><i style="--h:${o ? cl(o.s / 600 * 100, 8, 100) : 0}%"></i>${'SMTWTFS'[d.getDay()]}</span>` } $('wrD').innerHTML = h; $('wrF').innerHTML = n ? `<span><b>${n}</b>${n > 1 ? 'days in a row' : 'day'}</span>` + (t.r > 60 ? `<span><b>${kcal(t.r)}</b>calories today, roughly</span>` : '') : ''; ctlRow($('wrC'));
  const [c] = await stage(Q.get('place') || 'ice', ['anbu', 'coach'], ['kayal', 'me']); if (G.state !== 'work') return; cast([c]); c.act = null; c.place(innerWidth > innerHeight ? .35 : 0, 0, 0); c.do('mitt'); G.actor = c; view.mode = 'coach'; view.cut = true; loading(false);
}
const VO = { j: 'jab', c: 'cross', h: 'hook', H: 'right hook', u: 'uppercut', U: 'left uppercut', s: 'slip', d: 'duck' };
const won = {
  throw(t, q) { audio.whiff(.08, -q * .4) }, move() { audio.whiff(.06) }, count(n) { call(n, '', '', .8); audio.tick(n === 1) }, bell(n) { audio.gong(1); call(n > 1 ? 'Round ' + n : 'Go!', '', '', .9); audio.drums(104 + n * 4, .5) },
  call(c) { cue(c); audio.say(c.L.map(n => VO[n.ch]).join(', ')) }, cue(c) { cue(c) }, done(n) { audio.star(Math.min(2, Math.floor(n / 10))); if (n >= 10 && n % 10 < 3) call(pick(['Beautiful', 'Sharp!', 'Like that!']), '', 'good', .8) }, level(l) { call('Faster', '', 'good', .9) }, miss(n) { cue(null, n); comboN(0); audio.tick(false) },
  pad(a, ok, q) { audio.mitt(ok); const g = G.actor.gl[a.q > 0 ? 'R' : 'L'], c = g.getWorldPosition(v); c.add(w3.set(0, .15, .04).applyQuaternion(g.quaternion)); view.star(c, .22 + ok * .20, '#fff0cf', .11); view.spark(c, 12, '#ffe2a8', 2); view.shake = .5; feel(25); G.actor.jolt(.25); if (G.f.state !== 'burn') comboN(G.f.S.streak + 1); else comboN(G.f.freeN) },
  air(n) { audio.whiff(.12); if (n && n.q !== 0 && ctl !== 'phone') hint(`He wants a <b>${n.n.toLowerCase()}</b>`, 900) }, burn() { cue(null); comboN(0); call('Everything!', 'Punch as fast as you can', 'good', 1.6); audio.say('Everything you have, go go go'); audio.drums(144, .8) },
  rest(n, t) { audio.gong(2); audio.drums(0); cue(null); comboN(0); call('Breathe', t, '', 5) }, end() { workDone() },
};
function cue(c, bad) { const w = $('cueW'); w.innerHTML = c ? c.L.map((n, i) => `<span class="${n.ok ? 'ok' : i === c.i ? 'on' : ''}">${n.n}</span>`).join('') : ''; if (!isTouch && ctl === 'mouse' && c && c.L[c.i] && G.f.S.good < 12) hint('Key: <b>' + { j: 'A', c: 'D', h: 'Q', H: 'E', U: 'Z', u: 'C', s: '← or →', d: '↓' }[c.L[c.i].ch] + '</b>', 1500) }
async function workout(min) {
  const [c, me] = await stage(Q.get('place') || 'ice', ['anbu', 'coach'], ['kayal', 'me']); cast([c, me]); c.act = null; c.place(0, 0, 0); me.act = null; G.actor = c; G.foe = c; G.me = me; G.kind = 'work'; G.level = null; G.f = new Workout(c, me, won, min); G.f.loose = ctl === 'phone' || ctl === 'cam'; hudFor('work'); G.state = 'play'; view.mode = 'fight'; view.cut = true; show(null); awake(); loading(false);
}
function workDone() {
  const F = G.f; audio.gong(3); audio.drums(0); audio.say('Good work'); log(F.S.secs, F.S.thrown, F.S.hit); setTimeout(() => { if (G.f !== F) return; G.f = null; G.state = 'over'; G.foe = null; pose(G.actor, 0, 0, 0, 'mitt'); cast([G.actor]); view.mode = 'coach'; view.cut = true; audio.win(true); const n = streak(), real = ctl === 'phone' || ctl === 'cam'; $('ovT').textContent = 'Workout done'; $('ovSt').style.display = 'none'; $('ovSay').innerHTML = `<span class="who">Master Anbu:</span> ${F.S.best > 30 ? 'Thirty clean in a row. My pads need new stitching.' : F.S.good / Math.max(1, F.S.called) > .75 ? 'You listened to every call. That’s rarer than a good hook.' : 'You kept going. Tomorrow the same calls will feel slower.'}${n > 1 ? `<br><b>${n} days in a row.</b>` : ''}`; $('ovF').innerHTML = `<span><b>${F.S.hit}</b>punches</span><span><b>${F.S.best}</b>best streak</span>` + (real ? `<span><b>${kcal(F.S.secs)}</b>calories, roughly</span>` : `<span><b>${Math.round(F.S.secs / 60)}</b>minutes</span>`); $('bNext').textContent = 'Again'; $('bNext').onclick = () => { audio.ui(); workHome() }; $('bAgain').style.display = $('bMap').style.display = 'none'; $('bHome').style.display = ''; show('over') }, 1400);
}

// ---------------------------------------------------------------- gloves
function rack() { show('rack'); G.state = 'rack'; $('rackN').textContent = `${total()} / 36`; const g = $('rackG'); g.innerHTML = ''; for (const p of GLOVES) { const ok = total() >= p.stars, b = el('button', 'pd' + (glove === p ? ' on' : '') + (ok ? '' : ' lock'), `<img src="img/g-${p.id}.webp" alt=""><b>${p.name}</b>${ok ? p.note : `Needs ${p.stars} stars`}`); b.disabled = !ok; b.onclick = () => { glove = p; store.set('glove', p.id); for (const k of ['me:kayal', 'actor:kayal']) if (pool[k]) pool[k].wear(p.c); audio.mitt(1); rack() }; g.append(b) } }

// ---------------------------------------------------------------- phone as a fist (this side is the big screen)
const LINK = c => location.origin + location.pathname + (Q.get('peer') ? '?peer=' + Q.get('peer') : '') + '#join-' + c;
async function qr(url) { try { if (!window.qrcode) await new Promise((a, b) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = a; s.onerror = b; document.head.append(s) }); const q = window.qrcode(0, 'M'); q.addData(url); q.make(); return `<div style="width:180px;height:180px;background:#fff;border-radius:4px;padding:4px;flex:none">${q.createSvgTag({ scalable: true, margin: 2 })}</div>` } catch (e) { return '' } }
const joinCard = (title, body, buttons) => { $('jnT').textContent = title; $('jnB').innerHTML = body; $('jnE').textContent = ''; const r = $('jnR'); r.innerHTML = ''; for (const [t, f, c] of buttons) { const b = el('button', 'btn ' + (c || ''), t); b.onclick = () => { audio.unlock(); audio.ui(); f(b) }; r.append(b) } show('join') };
async function bigRoom(ok, back) {
  const { host, newCode } = await import('./net.js?v=1'); joinCard('Your phone is your fist', '<p class="say">Opening a room…</p>', [['Back', back, 'line']]);
  if (!G.big) {
    const c = G.code = Q.get('code') || newCode(); try { G.big = await host(c) } catch (e) { $('jnE').textContent = 'Could not open a room. Check the internet and try again.'; return } const n = G.big, ids = []; const deal = () => ids.forEach((id, i) => n.emit('hand', { h: ids.length > 1 ? (i ? -1 : 1) : 0 }, id));
    n.onPeers(p => { for (let i = ids.length - 1; i >= 0; i--) if (!p.some(x => x.id === ids[i])) { ids.splice(i, 1); deal() } const had = G.nPad; G.nPad = ids.length; if (had && !ids.length && ctl === 'phone' && G.state === 'play') { hint('The phone left. Open the link again, or use the keys', 6000) } }); n.on('ready', (d, id) => { if (!ids.includes(id) && ids.length < 2) ids.push(id); G.nPad = ids.length; deal(); audio.star(1); if (G.onPad) G.onPad() });
    const T = ['jab', 'cross', 'hook', 'upper'], N = f => d => { if (ctl === 'phone' && G.live()) f(d) }; n.on('p', N(d => { if (T.includes(d.k)) act.punch(d.k, d.q < 0 ? -1 : 1, cl(+d.s || .5, 0, 1)) })); n.on('s', N(d => act.slip(d.d < 0 ? -1 : 1, true))); n.on('d', N(() => act.duck(true))); n.on('r', N(d => act.release(d.k === 'duck' ? 'duck' : 'slip'))); n.on('b', N(d => act.block(!!d.v)));
  }
  G.onPad = () => { G.onPad = null; ok() }; if (G.nPad) return G.onPad(); const u = LINK(G.code); $('jnB').innerHTML = `<div class="row" style="flex-wrap:${innerWidth < 700 ? 'wrap' : 'nowrap'};gap:20px;margin:14px 0">${await qr(u)}<p class="say" style="margin:0">Point your phone’s camera at this square and open the link. A second phone can be your other fist.<br><br>Or open Power Punch on the phone, tap <b>Phone as my fist</b> and type<br><b class="kode">${G.code}</b></p></div>`;
}
function typeCode(err) { joinCard('Phone as my fist', `<p class="say">On a laptop or TV, open Power Punch and tap <b>Phone as my fist</b>. Then type its code here.</p><p style="margin-bottom:12px"><input class="code" id="codeI" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code"></p>`, [['Join', () => { const c = $('codeI').value.trim().toUpperCase(); if (c.length === 4) bePad(c); else $('jnE').textContent = 'The code has 4 letters.' }], ['Back', home, 'line']]); $('jnE').textContent = err || ''; $('codeI').focus() }
async function bePad(c) { G.state = 'pad'; G.f = null; show('pad'); audio.ambience(null); const { startPad } = await import('./pad.js?v=1'); G.pad = await startPad(c, w => typeCode(w === 'no screen with that code' ? 'No screen with that code. Check the letters.' : 'Could not connect. Try again.')) }

// ---------------------------------------------------------------- camera
async function camera(ok, back) {
  show('camS'); const { makeWebcam } = await import('./webcam.js?v=1'); const box = $('cmP'), say = t => { $('cmS').textContent = t }; let n = 0; const seen = (k, f) => (...a) => { if (G.scr === 'camS') { if (k) say(`${k(a)} ${n++ ? '' : 'That works. '}Try another, then press Ready.`) } else f(...a) };
  const c = G.cam = G.cam || makeWebcam({ punch: seen(a => ({ jab: 'Jab!', cross: 'Cross!', hook: 'Hook!', upper: 'Uppercut!' })[a[0]], guarded.punch), slip: seen(a => a[0] < 0 ? 'Slip left!' : 'Slip right!', guarded.slip), duck: seen(() => 'Duck!', guarded.duck), release: seen(null, guarded.release), block: seen(null, guarded.block) }); box.innerHTML = ''; c.preview.style.cssText = 'width:100%;max-width:320px;border-radius:4px;display:block'; box.append(c.preview); $('bCamGo').disabled = true; $('bCamX').onclick = () => { audio.ui(); back() }; $('bCamGo').onclick = () => { audio.ui(); $('camDock').innerHTML = ''; c.preview.style.cssText = ''; $('camDock').append(c.preview); $('camDock').style.display = 'block'; c.hand.recentre(); ok() };
  say('Stand where the camera sees you from the hips up.'); try { await c.start(say) } catch (e) { say(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site and try again.' : e.message === 'no camera' ? 'No camera found on this device.' : 'The camera did not start. Close other apps that use it and try again.'); return } say('Fists by your chin, a step back from the camera. Throw a jab to test it.'); $('bCamGo').disabled = false;
}

// ---------------------------------------------------------------- buttons
function leave() { G.paused = false; const k = G.kind; G.f = null; audio.drums(0); k === 'story' ? openMap() : home() }
const pause = x => { if (G.state !== 'play') return; G.paused = x; ctrl.clear(); show(x ? 'pause' : G.f && G.f.state === 'break' && view.mode === 'talk' ? 'rest' : null); if (x) audio.drums(0); else if (G.f && G.f.live) audio.drums(G.kind === 'work' ? 108 : G.bpm, .5) };
const tiltLabel = () => { $('tiltB').textContent = 'Tilt: ' + (ctrl.tilt ? 'on' : 'off') };
$('tiltB').onclick = async () => { audio.ui(); const x = !ctrl.tilt; if (!(await ctrl.setTilt(x))) hint('Motion is blocked. Allow it for this site and reload'); else hint(x ? 'Lean the phone to slip, dip the top to duck' : 'Swipe out to slip, swipe down to duck'); ctl = ctrl.tilt ? 'tilt' : 'touch'; tiltLabel() };
tap('bStory', openMap); tap('bWork', workHome); tap('bRack', rack); tap('bBig', () => isTouch ? typeCode() : bigRoom(() => { ctl = 'phone'; openMap() }, home)); document.querySelectorAll('[data-home]').forEach(b => { b.onclick = () => { audio.ui(); home() } }); document.querySelectorAll('[data-min]').forEach(b => { b.onclick = () => { audio.unlock(); audio.ui(); tips([ctl], () => workout(+b.dataset.min)) } });
tap('bGo', startLevel); tap('bBack', openMap); tap('bRest', () => resume()); tap('bMap', openMap); tap('bHome', home); tap('bPause', () => pause(true)); tap('bRes', () => pause(false)); tap('bQuit', leave); tap('bHelp', () => card(CTL[ctl], () => show('pause')));
const snd = () => { $('sndW').style.display = audio.on ? '' : 'none'; $('bSnd2').textContent = 'Sound: ' + (audio.on ? 'on' : 'off') }; for (const b of ['bSnd', 'bSnd2']) tap(b, () => { audio.on = !audio.on; snd() }); snd();
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { if (G.scr === 'pause') pause(false); else if (!G.scr) pause(true) } if (e.code === 'Enter' && document.activeElement.tagName !== 'BUTTON') { const b = { how: 'bHow', rest: 'bRest', intro: 'bGo', over: 'bNext' }[G.scr]; if (b) $(b).click() } });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play' && !AUTO && !G.scr) pause(true) });

// ---------------------------------------------------------------- loop
let zoom = 0; function step(real) {
  const F = G.f; if (G.paused) return view.frame(0, { foe: G.foe, me: G.me, pl: F && F.pl, real: .0001 }); let dt = real; if (F && view.mode === 'fight') {
    if (AUTO && F.punch && G.kind === 'story') botPlay(F, AUTO, real); dt = F.update(real); const f = G.foe; if (f) { f.look.copy(view.cam.position); if (G.kind === 'story') { f.aim = f.aim || v.clone(); f.aim.set(0, 1.42, .98); const c = F.cur; if (F.plan.k === 'attack' && c && !c.fake && !c.wh && F.plan.t > c.w) { c.wh = 1; audio.whiff(.09, c.q * .3) } } f.update(dt) } G.zoomT = Math.max(0, (G.zoomT || 0) - real); zoom += ((G.zoomT > 0 ? 1 : 0) - zoom) * (1 - Math.exp(-real * 8)); world.dimT = G.zoomT > 0 ? .5 : 1; hud(); view.frame(dt, { foe: f, me: G.me, pl: F.pl, real, zoom, drop: G.kind === 'story' && (F.state === 'count' || F.state === 'over' && F.hp <= 0) });
  } else { if (view.mode === 'home' && G.actor) shadow(G.actor, dt); for (const p of G.on || []) if (p.root.visible && !p.fp) { p.look.copy(view.cam.position); if (view.mode === 'win') p.look.y -= .05; p.aim = null; p.update(dt) } view.frame(dt, { foe: view.mode === 'coach' ? null : G.actor, me: null, pl: null, real }) }
  if (G.after) { G.after.t -= real; if (G.after.t <= 0) { const r = G.after.r; G.after = null; r() } }
}
G.step = (n = 1, dt = 1 / 60, draw = true) => { const r = view.r.render; for (let i = 0; i < n; i++) { view.r.render = i < n - 1 || !draw ? () => { } : r; step(dt) } view.r.render = r };
G.api = { intro, startLevel, begin, openMap, home, stage, rack, workHome, workout, resume, person, cast, pose, bePad, choose, finish, easeOf, kitOf, Fight, botPlay, LEVELS, PLACES, WHO, GLOVES, store, setCtl: x => { ctl = x }, audio };
let last = 0; function loop(t) { requestAnimationFrame(loop); const ms = t - last; last = t; if (Q.has('stop') || ['map', 'rack', 'join', 'pad'].includes(G.scr) || !world.P) return; view.pace(ms); step(Math.min(.05, ms / 1000) * G.speed) }

(async () => {
  const h = location.hash.match(/^#join-([a-z]{4})$/i); if (h) { loading(false); bePad(h[1].toUpperCase()); window.done = true; return }
  try { await loadGloves(); if (Q.get('level')) { await intro(LEVELS[Q.get('level') - 1]); if (Q.has('go')) await startLevel() } else if (Q.get('work')) await workout(+Q.get('work')); else await home() } catch (e) { console.error(e); loading(true, 'Something did not load. Check the internet and reload.'); window.done = true; return }
  requestAnimationFrame(loop); window.done = true;
})();
