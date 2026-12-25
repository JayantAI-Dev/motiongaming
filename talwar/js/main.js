// Talwar: screens, story map, duels, friends and phones.
import * as THREE from 'three';
import { View, isTouch, PLAY, SIDE } from './view.js?v=1';
import { loadModel } from './fighter.js?v=1';
import { Duel, ANSWER, autopilot } from './game.js?v=1';
import { createInput, readCut } from './input.js?v=1';
import { audio } from './audio.js?v=1';
import { buzz } from './motion.js?v=1';
import { PLACES, PLACE_ORDER, FIGHTERS, LEVELS, TIPS, SWORDS, RAGE } from './levels.js?v=1';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), cl = (v, a, b) => Math.max(a, Math.min(b, v)), pick1 = a => a[Math.floor(Math.random() * a.length)];
const store = { get(k, d) { try { const v = localStorage.getItem('tw-' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } }, set(k, v) { try { localStorage.setItem('tw-' + k, JSON.stringify(v)) } catch (e) { } } };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e };
const stars = store.get('stars', {}); if (Q.get('all')) for (const l of LEVELS) stars[l.id] = 7;
const bits = v => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1), total = () => LEVELS.reduce((s, l) => s + bits(stars[l.id] || 0), 0), open = l => l.id === 1 || !!(stars[l.id - 1] & 1);
let sword = SWORDS[store.get('sword', 0)] || SWORDS[0]; if (sword.stars > total()) sword = SWORDS[0];
let ctl = isTouch ? 'touch' : 'mouse', guide = store.get('guide', null);

const view = new View($('gl'), Q.has('q') ? +Q.get('q') : isTouch ? 1 : 2), world = view.world, G = window.__tw = { view, stars, state: 'load', slow: 1, slowT: 0, stop: 0, scr: null };
const live = () => G.state === 'play' && !G.paused && !G.scr, two = () => G.kind === 'local';
const act = {
  playing: live, two, cut(d, o) { if (live()) mine(0, d, o) }, shield(v) { if (live() || !v) G.D.S && shield(0, v) }, step(d) { if (live()) stepTo(0, d) },
  cut2(d) { if (live()) mine(1, d, {}) }, shield2(v) { if (live() || !v) shield(1, v) },
};
const ctrl = createInput($('gl'), act);
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => audio.unlock());

// ---------------------------------------------------------------- screens
const SCR = ['home', 'map', 'intro', 'over', 'pause', 'how', 'rack', 'join', 'camS', 'pad'];
function show(id) { for (const s of SCR) $(s).classList.toggle('on', s === id); $('hud').classList.toggle('on', G.state === 'play' && !id || id === 'pause'); G.scr = id }
const loading = (on, t) => { if (t) $('loadT').textContent = t; $('load').classList.toggle('off', !on) };
const starRow = v => '<span class="s">' + [1, 2, 4].map(b => `<i class="star${v & b ? ' y' : ''}"></i>`).join('') + '</span>';
const tap = (id, f) => { $(id).onclick = e => { audio.unlock(); audio.ui(); f(e) } };
const face = n => `url(img/p-${n}.webp?v=1)`, F = n => FIGHTERS[n].name;

// ---------------------------------------------------------------- who is on stage, and where
async function stage(place, who, hero = 'tara', sw = sword.id) {
  const key = hero + (hero === 'tara' ? sw : ''), key2 = who; if (G.place !== place || G.hk !== key || G.rk !== key2) loading(true, G.place === place ? 'Calling ' + F(who) : 'Riding to the ' + PLACES[place].name.replace(/^The /, '')); await new Promise(r => setTimeout(r, 30));
  const [a, b] = await Promise.all([G.hk === key ? G.hero : view.make(hero, hero === 'tara' ? { sword: sw } : {}), G.rk === key2 ? G.rival : view.make(who), world.load(place)]); G.hero = a; G.rival = b; G.hk = key; G.rk = key2; view.setPair(a, b); for (const f of [a, b]) { f.root.visible = true; for (const g of f.gear) g.visible = true; f.wind = { rampart: 1.6, lake: 1.1, court: .5, sheesh: 0 }[place]; f.heatW = f.heat = 0; f.onClang = p => { audio.clang(); view.spark(p, 8, '#ffd9a0', 1.4) } } G.place = place; world.rainOn = 0; view.S = null; view.r.compile(view.scene, view.cam); loading(false);
}
const poseFor = theta => { const D = G.D; D.theta = theta; D.S[0].f = G.hero; D.S[1].f = G.rival; G.hero.reset(0, 0, 0); G.rival.reset(0, 0, 0); D.turn(theta) };

// ---------------------------------------------------------------- what you see and hear in a duel
const v3 = new THREE.Vector3(), quiet = () => G.kind === 'demo', phone = () => G.big && G.nPad > 0 && (ctl === 'phone' || G.kind === 'pads');
const pads = (t, d, i) => { if (!G.big) return; if (i == null) G.big.emit(t, d); else if (G.pads[i]) G.big.emit(t, d, G.pads[i]) };
const call = (t, s = '') => { const c = $('call'); c.innerHTML = t + (s ? `<small>${s}</small>` : ''); c.classList.remove('go'); void c.offsetWidth; c.classList.add('go') };
const hint = (t, ms = 2600) => { const h = $('hint'); clearTimeout(hint.t); if (!t) return h.classList.remove('on'); h.textContent = t; h.classList.add('on'); if (ms) hint.t = setTimeout(() => h.classList.remove('on'), ms) };
function pop(t, p, col = '#fbf0d9', big = 1) { const q = view.project(p), e = el('div', 'pop', t); e.style.cssText = `left:${cl(q.x, 90, innerWidth - 90)}px;top:${cl(q.y, 110, innerHeight - 120)}px;color:${col};font-size:${(innerWidth < 700 ? 25 : 31) * big}px`; $('pops').append(e); setTimeout(() => e.remove(), 760) }
const side = i => { const f = G.D.S[i].f; return cl(view.project(v3.set(f.wx, 1.2, f.wz)).x / innerWidth * 2 - 1, -1, 1) * .7 };
const slow = (k, t) => { G.slow = k; G.slowT = t }, stop = t => { G.stop = Math.max(G.stop, t) };
const guiding = () => G.D.cfg && (guide != null ? guide : G.kind === 'story' ? G.level.id <= 5 : G.kind !== 'end');
function mine(i, d, o = {}) {
  const r = G.D.cut(i, d, { ang: o.ang || 0, power: o.p || 1, lag: o.lag || 0 }); G.lastIn = performance.now(); if (r && G.D.net && i === 0) { if (r === 'cut') G.D.net('c', { d, j: G.D.S[0].atk.storm ? 1 : 0, a: +(o.ang || 0).toFixed(2) }); else G.D.net('w', { d }) } return r;
}
const shield = (i, v) => { const D = G.D; if (!D.S) return; D.shield(i, v); if (D.net && i === 0) D.net('g', { v: v ? 1 : 0 }) }, stepTo = (i, d) => { G.D.step(i, d); if (G.D.net && i === 0) G.D.net('s', { d }) };
const cue = { A: null, B: null };
const on = {
  whoosh(i, p) { if (!quiet()) audio.whoosh(p, side(i)) }, swing(i) { if (!quiet()) audio.whoosh(.8, side(i)); if (G.D.cfg.vs) startCue(1 - i, G.D.S[i].atk) },
  windup(k) { if (quiet()) return; const b = G.rival; b.heatC = '#ff2a10'; b.heatW = k.heavy ? 1 : 0; startCue(0, k); if (k.heavy) audio.tell(1); pads('in', { eta: k.feint ? null : -k.t, d: k.dir }) },
  feint(k) { if (quiet()) return; startCue(0, k); audio.whoosh(.3); pads('in', { eta: -k.t, d: k.dir }) },
  tell(i, k) { const f = G.D.S[i].f; view.flash(view.tip(f, .96), k.heavy ? '#ff5a30' : '#fff4d0', k.heavy ? .30 : .20, .2); if (!quiet()) audio.tell(false) },
  freeze(k) { if (!k) { hint(''); return } const [x, y] = ANSWER[k.dir]; hint((phone() || ctl === 'cam' ? 'Swing ' : isTouch ? 'Swipe ' : 'Drag ') + (x < 0 ? 'left' : x > 0 ? 'right' : y > 0 ? 'up' : 'down') + ' to meet the blade', 0) },
  wrong() { audio.ui(); hint('The other way! Follow the arrow', 0) }, early(i) { if (i === 0 && !quiet()) pop('Too early', chest(0), '#fbf0d9', .9) },
  clash(i, perfect, k, why) {      // i = who met the blade
    const a = G.D.S[0].f, b = G.D.S[1].f, p = view.meet(a, b), me = i === 0; view.flash(p, perfect ? '#ffe7a0' : '#ffd0a0', perfect ? .75 : .42, perfect ? .22 : .14); view.spark(p, perfect ? 44 : 20, perfect ? '#ffd76a' : '#ffb060', perfect ? 4.2 : 3); view.shake = perfect ? 1.1 : .6; if (perfect) { view.ring(p, '#ffe2a0'); view.punch = 1 } endCue(why ? -1 : i);
    if (quiet()) return; const x = cl(view.project(p).x / innerWidth * 2 - 1, -1, 1); perfect ? audio.perfect(x) : audio.clash(why ? .45 : .7, x); if (perfect) { stop(.07); slow(.35, .26) } else stop(.035);
    if (why) { pop(why === 'same' ? 'Same cut twice' : 'Blocked', p, '#cfe0ff'); if (why === 'guard' && !G.told) { G.told = 1; hint('Cut from a side they are not covering', 2600) } if (why === 'same' && !G.told2) { G.told2 = 1; hint('Change direction with every cut', 2600) } } else pop(perfect ? 'Perfect' : 'Met', p, perfect ? '#ffd25a' : '#fbf0d9', perfect ? 1.25 : 1); if (phone()) pads('bz', { p: perfect ? 1 : .6 }, G.kind === 'pads' ? i : null); else if (me) buzz(perfect ? 90 : 45);
    $('gd').classList.remove('o');
  },
  shield(i, k) { const f = G.D.S[i].f, p = f.shield ? v3.copy(f.shield.position).clone() : chest(i); view.flash(p, '#cfe0ff', .4, .14); view.spark(p, 16, '#cfe0ff', 2.6); view.shake = .7; endCue(i); if (quiet()) return; audio.block(side(i)); stop(.04); if (phone()) pads('bz', { p: .4 }, G.kind === 'pads' ? i : null); else if (i === 0) buzz(35) },
  broken(i) { if (quiet()) return; pop('Shield down', chest(i), '#ff9a8a', 1.1); audio.clash(.9, side(i)) }, guard(i) { if (!quiet()) audio.block(side(i)) },
  miss(i) { endCue(i); if (quiet()) return; pop('Dodged', chest(i), '#a8e6ff', 1.1); slow(.4, .3); audio.whoosh(1, 0) },
  step(i, d) { if (!quiet()) audio.step(); const f = G.D.S[i].f; view.puff(f.wx, f.wz, .6) },
  open(i) { if (quiet()) return; if (i === 1 && !G.D.cfg.vs) { $('gd').classList.add('o'); if (!store.get('tip-cut', 0)) hint('Now cut! A new direction each time', 2200) } }, shut() { $('gd').classList.remove('o') }, guardMove() { if (!quiet()) audio.whoosh(.05, .2) },
  hit(i, k, dmg, n) {
    const f = G.D.S[i].f, o = G.D.S[1 - i].f, p = view.meet(o, f, true), c = i ? G.hero.trail : '#ff7a5a'; view.flash(p, i ? '#fff0c8' : '#ff8a6a', .34 + (k.spec ? .3 : 0), .13); view.spark(p, k.spec ? 40 : 14, c, 2.6 + (k.spec ? 1.6 : 0)); view.shake = i ? .45 + n * .12 : 1.2; endCue(i);
    if (quiet()) return; audio.hit(k.heavy || k.spec ? 1 : .5 + n * .1, side(i)); stop(i ? .045 + n * .008 : .06); if (i === 0) { $('red').style.opacity = .9; if (phone()) pads('bz', { p: 1, hurt: 1 }, G.kind === 'pads' ? 0 : null); else buzz(120) } else { if (phone()) pads('bz', { p: .5 }, G.kind === 'pads' ? 1 : null); else buzz(28); if (n > 1) { pop(n + (k.spec ? '!' : ' cuts'), p, '#ffd25a', .9 + n * .1); if (n === 2) store.set('tip-cut', 1) } }
  },
  ready(i) { if (quiet()) return; if (i === 0) { audio.ready(); hint(G.toldJ ? 'Toofan ready' : 'Josh is full. Your next cut is a Toofan!', G.toldJ ? 1400 : 3200); G.toldJ = 1 } G.D.S[i].f.heatC = '#ffb52e' },
  toofan(i) { if (quiet()) return; G.D.S[i].f.heatW = 0; call('Toofan!'); audio.storm(); view.strike(chest(1 - i)); world.lightning(1); slow(.45, .5); view.punch = 1.3; view.shake = 1.6 }, bolt(i) { view.strike(chest(i)); world.lightning(.7); if (!quiet()) audio.storm() },
  mission(m) { if (quiet()) return; audio.star(2); $('mis').classList.add('done'); hint('Mission done: ' + m.t, 2600) },
  rage() { hint(`${F(RAGE[0])}: “${RAGE[1]}”`, 3600); audio.thunder(.6); world.rainOn = 1; world.lightning(1.4); G.storm = 1.5; G.rival.heatC = '#6fa8ff'; G.rival.heatW = 1; setTimeout(() => { G.rival.heatW = 0 }, 1900) },
  finish(w, k) { finish(w, k) },
};
const chest = i => { const f = G.D.S[i].f; return new THREE.Vector3(f.wx, 1.3 * f.scale, f.wz) };
G.D = new Duel(on);
// the arrow that shows how to meet a cut
const startCue = (i, k) => { cue[i ? 'B' : 'A'] = { k, i, end: 0 } }, endCue = i => { for (const n of 'AB') { const c = cue[n]; if (c && (i < 0 || c.i === i)) c.end = 1 } };
function cues() {
  for (const n of 'AB') {
    const c = cue[n], e = $('cue' + n); if (!c || c.end || c.k.res || quiet() || !guiding() || (n === 'B' && G.D.net)) { e.style.opacity = 0; if (c && c.end) cue[n] = null; continue } const k = c.k, t = -k.t, [x, y] = ANSWER[k.dir], sd = view.mode === 'side', at = chest(sd ? c.i : 1); at.y += sd ? .75 : .05; const p = view.project(at), now = Math.abs(k.t + .02) < .13; const u = cl(1 - t / Math.max(.3, k.T), 0, 1), s = (innerHeight < 480 ? .75 : 1) * (.7 + u * .45) * (now ? 1.25 : 1), r = innerHeight * (sd ? 0 : .13);
    e.style.opacity = t < -.12 ? 0 : cl(u * 3, 0, 1); e.style.transform = `translate(${p.x + x * r}px,${p.y - y * r}px) rotate(${Math.atan2(-y, x) * 57.3}deg) scale(${s})`; e.querySelector('path').setAttribute('fill', k.heavy ? '#ff4a2a' : now ? '#ffc12e' : '#fff8e6');
  }
  const D = G.D, b = D.S && D.S[1], g = $('gd'); if (!b || D.cfg.vs || quiet() || D.state !== 'fight' || (b.atk && b.open <= 0)) { g.style.opacity = 0; return } const p = view.project(chest(1)), q = view.project(v3.set(b.f.wx, 0, b.f.wz)); g.style.opacity = b.open > 0 ? 1 : .8; g.style.transform = `translate(${p.x}px,${p.y}px) scale(${cl((q.y - p.y) / 235, .5, 2)})`; for (const o of g.children) o.classList.toggle('c', b.open <= 0 && (b.guard === o.dataset.g || b.g2 === o.dataset.g));
  if (b.open > 0) for (const o of g.children) o.style.opacity = o.dataset.g === ({ R: 'L', L: 'R' }[b.last] || b.last) && b.n ? .12 : 1; else for (const o of g.children) o.style.opacity = 1;
}
function hud() {
  const S = G.D.S; if (!S) return; for (const [i, a, b] of [[0, 'hA', 'hAg'], [1, 'hB', 'hBg']]) { const t = `scaleX(${(S[i].hp / S[i].max).toFixed(3)})`; if ($(a).style.transform !== t) $(a).style.transform = $(b).style.transform = t } $('shB').firstChild.style.transform = `scaleX(${S[0].shE.toFixed(2)})`; const j = S[0].josh; $('joshB').style.transform = `scaleX(${j.toFixed(3)})`; $('josh').classList.toggle('full', j >= 1); const jt = j >= 1 ? 'Toofan ready' : 'Josh'; if ($('joshT').textContent !== jt) $('joshT').textContent = jt; for (const a of S) if (a.f.heatC !== '#ff2a10') a.f.heatW = Math.max(a.josh >= 1 ? .55 : 0, a.f === G.rival && G.D.phase === 2 && a.f.heatW === 1 ? 1 : 0); if (S[1].f.heatC === '#ff2a10' && !S[1].atk) S[1].f.heatW = 0;
  const M = G.D.mission; let t = ''; if (M) t = M.done ? 'Mission done' : M.lost ? 'Mission missed: ' + M.t.toLowerCase() : M.k === 'time' ? `${M.t}: ${Math.max(0, Math.ceil(M.n - G.D.t))}` : M.k === 'nohit' ? `${M.t} (${G.D.stats.hits})` : M.k === 'noshield' ? M.t : `${M.t} (${Math.min(M.n, M.v || 0)}/${M.n})`; else if (G.kind === 'end') t = `Rivals beaten: ${G.run.n}   Best: ${store.get('best', 0)}`; else if (G.kind === 'local') t = 'W A S D and F'; if ($('mis').textContent !== t) $('mis').textContent = t;
}

// ---------------------------------------------------------------- the story
const demoAi = { hp: 9999, dmg: 0, w: .8, rest: .9, str: ['R L', 'U', 'L R', 'T', 'R L U'], gs: 1.6, two: 0, ctr: .3, fe: 0 };
async function home() {
  clearTimeout(G.ot); G.state = 'home'; G.kind = 'demo'; G.level = null; G.paused = false; show('home'); const done = LEVELS.filter(l => stars[l.id] & 1).length, l = LEVELS[Math.min(done, 11)]; $('bStory').textContent = done ? 'Continue the story' : 'Play the story'; const pl = Q.get('place') || l.place; await stage(pl, Q.get('who') || (l.id === 1 ? 'ustad' : l.who)); if (G.state !== 'home') return; view.mode = 'home'; view.cut = true; G.D.net = null; G.D.start(G.hero, G.rival, { me: { hp: 9999 }, foe: demoAi, dist: FIGHTERS[G.rk].arm.dist }); poseFor(innerHeight > innerWidth ? .60 : Math.PI / 2 - .22); audio.music(pl, 0);
}
function openMap() {
  clearTimeout(G.ot); G.state = 'map'; show('map'); $('mapN').textContent = `${total()} / 36`; const s = $('mapS'); s.innerHTML = ''; let cur = null;
  for (const pid of PLACE_ORDER) {
    const P = PLACES[pid], ls = LEVELS.filter(l => l.place === pid), c = el('div', 'pc' + (open(ls[0]) ? '' : ' lock'), `<div><h2>${P.name}</h2><small>${P.sub}</small></div>`); c.style.backgroundImage = `url(img/${pid}-s.webp?v=1)`;
    const n = el('div', 'nodes'); for (const l of ls) { const ok = open(l), now = ok && !(stars[l.id] & 1), b = el('button', 'nd' + (ok ? now ? ' now' : '' : ' lock'), `<span class="arch"><i style="background-image:${face(l.who)}"></i></span><span>${F(l.who)}</span>${starRow(stars[l.id] || 0)}`); b.disabled = !ok; b.setAttribute('aria-label', `Duel ${l.id}, ${F(l.who)}`); b.onclick = () => { audio.ui(); intro(l) }; n.append(b); if (now) cur = c } c.append(n); s.append(c);
  }
  if (cur) requestAnimationFrame(() => { s.scrollLeft = Math.max(0, cur.offsetLeft - 22); s.scrollTop = Math.max(0, cur.offsetTop - s.offsetTop - 8) });
}
const CTL = () => isTouch ? [['touch', 'Swipe'], ['tilt', 'Swipe + tilt'], ['cam', 'Camera']] : [['mouse', 'Mouse or keys'], ['phone', 'Phone as sword'], ['cam', 'Camera']];
function ctlRow(box) { box.innerHTML = ''; for (const [k, t] of CTL()) { const b = el('button', ctl === k ? 'on' : '', k === 'phone' && G.nPad ? 'Phone connected' : t); b.onclick = () => { audio.ui(); pickCtl(k, () => ctlRow(box)) }; box.append(b) } }
async function pickCtl(k, back) {
  if (k === 'tilt') { if (!(await ctrl.setTilt(true))) { $('inS').textContent = 'Motion is blocked for this site. Allow it in the browser settings, then try again.'; return } ctl = k } else { ctrl.setTilt(false); if (k === 'phone') { if (!G.nPad) return bigRoom(() => { ctl = 'phone'; show('intro'); back() }, () => show('intro')); ctl = k } else if (k === 'cam') return camera(() => { ctl = 'cam'; show('intro'); back() }, () => show('intro')); else ctl = k } if (k !== 'cam') camOff(); back();
}
const camOff = () => { if (G.cam) { G.cam.stop(); G.cam = null; $('camDock').style.display = 'none' } };
async function intro(l) {
  clearTimeout(G.ot); G.state = 'intro'; G.kind = 'story'; G.level = l; await stage(l.place, l.who); G.D.net = null; if (!G.D.S) G.D.start(G.hero, G.rival, { me: {}, foe: l.ai }); G.D.state = 'idle'; G.D.after = []; G.D.dist = FIGHTERS[l.who].arm.dist; for (const a of G.D.S) { a.atk = null; a.open = 0; a.back = 0; a.sh = false; a.guard = 'N' } poseFor(PLAY); hideHero(true); view.mode = 'talk'; view.who = G.rival; view.cut = true; audio.music(l.place, 0); show('intro'); G.rival.play(l.say[0] === l.who ? 'talk' : 'taunt', 8);
  $('inT').textContent = `Duel ${l.id}: ${F(l.who)}`; $('inP').style.backgroundImage = face(l.say[0]); $('inW').textContent = F(l.say[0]) + ':'; $('inS').textContent = l.say[1]; const v = stars[l.id] || 0; $('inG').innerHTML = [[1, 'Win the duel'], [2, l.mission.t], [4, 'Finish with more than half your health']].map(([b, t]) => `<div class="goal"><i class="star${v & b ? ' y' : ''}"></i>${t}</div>`).join(''); ctlRow($('inC')); const nx = LEVELS[l.id]; if (nx) { if (nx.place !== l.place) world.preload(nx.place); else loadModel(nx.who).catch(() => { }) }
}
const hideHero = v => { G.hero.root.visible = !v; for (const g of G.hero.gear) g.visible = !v };
function tip(k, then) { const t = TIPS[k]; if (!t || store.get('tip-' + k, 0) || Q.get('auto')) return then(); store.set('tip-' + k, 1); $('hwT').textContent = t[0]; let a = t[1], b = t[2]; if (ctl === 'phone') { a = a.replace(/swipe/g, 'swing'); b = b.replace('Tap the left or right side of the screen to step out of the way. Hold your finger down to raise your shield', 'Tap the left or right of the phone to step out of the way. Hold your thumb on it to raise your shield') } else if (ctl === 'cam') { a = a.replace(/swipe/g, 'swing your right hand'); b = b.replace('Tap the left or right side of the screen to step out of the way. Hold your finger down to raise your shield', 'Lean to a side to step out of the way. Raise your left hand for the shield') } else if (!isTouch) { a = a.replace(/swipe left/g, 'drag the mouse left, or press ←').replace(/Swipe/g, 'Drag'); b = b.replace('Tap the left or right side of the screen to step out of the way. Hold your finger down', 'Press A or D to step out of the way. Hold Space, or the mouse button,') } $('hwS').innerHTML = a + '<br><br>' + b; show('how'); $('bHow').onclick = () => { audio.ui(); then() } }
const perks = () => sword;
function fight(cfg) {
  clearTimeout(G.ot); G.state = 'play'; G.paused = false; G.slow = 1; G.slowT = G.stop = 0; G.told = G.told2 = G.storm = 0; cue.A = cue.B = null; hideHero(false); const sd = cfg.view === 'side'; view.mode = sd ? 'side' : 'play'; view.cut = true; G.autoP = +Q.get('auto') || 0; $('hint').classList.remove('on'); $('pops').innerHTML = ''; $('mis').classList.remove('done'); $('gd').classList.remove('o');
  const grace = ctl === 'phone' || G.kind === 'pads' ? .17 : ctl === 'cam' ? .16 : .06; G.D.net = cfg.net || null; G.D.start(G.hero, G.rival, { grace, dist: Math.max(FIGHTERS[G.hk.replace(/\d$/, '')].arm.dist, FIGHTERS[G.rk].arm.dist), ...cfg }); poseFor(sd ? SIDE() : PLAY); G.D.rest = cfg.vs ? 0 : 2.5; G.D.mission = cfg.mission ? { ...cfg.mission } : null;
  $('nA').textContent = cfg.names ? cfg.names[0] : 'Tara'; $('nB').textContent = cfg.names ? cfg.names[1] : F(G.rk); $('hA').style.transform = ''; show(null); $('tiltB').style.display = isTouch && ctl !== 'cam' ? 'block' : 'none'; tiltLabel(); $('shB').style.display = G.hero.off || G.hero.two ? 'none' : ''; hud(); audio.music(G.place, 1); audio.drum(.8);
  if (!cfg.quick) { G.hero.play('salute', 1.5); G.rival.play('salute', 1.5); G.D.S.forEach(a => { a.lock = 1.2 }) } call(cfg.title || 'Begin', cfg.sub || ''); pads('say', { t: 'Fight! Swing to cut, hold for shield' });
}
function startLevel() { const l = G.level; tip(l.tip, () => fight({ me: perks(), foe: l.ai, ease: Math.max(0, .5 - .045 * (l.id - 1)), teach: l.teach && !store.get('taught', 0) && !Q.get('auto'), mission: l.mission, title: F(l.who), sub: 'Duel ' + l.id })) }

function finish(w, k) {
  G.state = 'done'; const D = G.D, win = w === 0, L = D.S[1 - w].f, W = D.S[w].f; cue.A = cue.B = null; $('gd').style.opacity = $('cueA').style.opacity = $('cueB').style.opacity = 0; hint(''); show(null); $('hud').classList.remove('on'); ctrl.clear();
  slow(.15, 1.15); view.shake = 1.4; if (D.theta < .9) D.turn(SIDE()); view.mode = 'side'; view.cut = true; view.punch = 1.6; L.act = null; L.cut = null; L.play('recoil', 1.0, k.dir === 'L' ? -1 : 1); const s = w ? 1 : -1; L.hold(0); L.drop(s * -1.5, 3.2, .7); audio.drum(1); audio.clash(1); const cont = G.kind === 'end' && win;
  D.later(.42, () => { L.play('lose', 99); view.puff(L.wx, L.wz, .8) }); D.later(1.15, () => { W.play('win', cont ? 1.6 : 99); D.show = w }); setTimeout(() => audio.win(win || !!D.cfg.vs), 1300);
  G.ot = setTimeout(() => { if (cont) return nextRun(); view.mode = 'win'; view.who = W; result(win) }, cont ? 3300 : 3500);
}
function result(win) {
  const D = G.D, S = D.stats, l = G.level; G.state = 'over'; $('ovF').innerHTML = `<span><b>${S.perfect}</b>perfect</span><span><b>${S.parry}</b>blades met</span><span><b>${S.combo}</b>best run of cuts</span>`; const row = $('ovSt'), K = $('ovK'); row.style.display = K.style.display = 'none'; $('bMap').style.display = 'none'; $('bAgain').style.display = 'none'; $('ovF').style.display = ''; const nxt = (t, f) => { $('bNext').textContent = t; $('bNext').onclick = () => { audio.ui(); f() } }; pads('say', { t: win ? 'You won' : 'Duel over' });
  const words = (who, html) => { K.style.display = ''; $('ovP').style.backgroundImage = face(who); $('ovSay').innerHTML = html };
  if (G.kind === 'story') {
    const b4 = total(), had = stars[l.id] || 0, M = D.mission; let got = 0; if (win) got = 1 | (M && M.done ? 2 : 0) | (D.me.hp > D.me.max * .5 ? 4 : 0); stars[l.id] = had | got; if (!Q.get('all') && !Q.get('auto')) { store.set('stars', stars); store.set('taught', 1) } const nw = SWORDS.find(p => p.stars > b4 && p.stars <= total());
    $('ovT').textContent = win ? (l.id === 12 ? 'Keeper of the Talwar' : 'You beat ' + F(l.who)) : F(l.who) + ' wins'; row.style.display = win ? '' : 'none'; row.innerHTML = [1, 2, 4].map((b, i) => `<i class="star${got & b ? ' y' : ''}" style="animation-delay:${.2 + i * .22}s"></i>`).join(''); if (win) [1, 2, 4].forEach((b, i) => got & b && setTimeout(() => audio.star(i), 200 + i * 220));
    const sp = win ? l.win : ['ustad', advice(S)]; words(sp[0], `<span class="who">${F(sp[0])}:</span> ${sp[1]}` + (nw ? `<br><b>New sword: ${nw.name}.</b> ${nw.note}` : '')); nxt(win ? (l.id < 12 ? 'Next duel' : 'Back to the map') : 'Try again', () => win ? (l.id < 12 ? intro(LEVELS[l.id]) : openMap()) : retry()); $('bAgain').style.display = win ? '' : 'none'; $('bAgain').onclick = () => { audio.ui(); retry() }; $('bMap').style.display = ''; $('bMap').textContent = 'Map';
  } else {
    $('bMap').style.display = ''; $('bMap').textContent = 'Home'; if (G.kind === 'end') { const n = G.run.n, best = store.get('best', 0), rec = n > best; if (rec) store.set('best', n); $('ovT').textContent = n === 1 ? '1 rival beaten' : n + ' rivals beaten'; words('ustad', rec ? '<span class="who">Ustad Harnam:</span> Your longest run yet. Drink some water.' : `<span class="who">Ustad Harnam:</span> Your best is ${best}. The akhara opens again whenever you are ready.`); nxt('Go again', endless) }
    else if (G.kind === 'net') { $('ovT').textContent = win ? 'You beat ' + G.friend.name : G.friend.name + ' wins'; nxt('Rematch', again) } else { $('ovT').textContent = (win ? 'Player 1' : 'Player 2') + ' wins'; nxt('Rematch', rematch); $('ovF').style.display = 'none' }
  } show('over');
}
const retry = async () => { const l = G.level; await stage(l.place, l.who); startLevel() };
const advice = S => S.parry < 3 ? 'Do not chase him. Wait for the cut, then swipe towards the blade as it flashes.' : S.combo < 2 ? 'You met the blade and then admired it. When he stumbles, cut! And change direction every time.' : S.hits > 7 ? 'If you cannot read a cut, raise your shield. If it glows red, step aside.' : 'So close. Breathe out. Go again.';

// ---------------------------------------------------------------- akhara: one rival after another
async function endless() { G.kind = 'end'; G.level = null; G.run = { n: 0, hp: 100, ord: [] }; await nextRun(true) }
async function nextRun(first) {
  const R = G.run; if (!first) { R.n++; R.hp = Math.min(100, G.D.me.hp + 35); audio.star(1) } if (!R.ord.length) R.ord = LEVELS.map(l => l.who).sort((a, b) => Math.random() - .5); const who = R.n < 2 ? ['bhola', 'gajraj'][R.n] : R.ord.pop(), n = R.n, pl = Q.get('place') || PLACE_ORDER[Math.floor(n / 3) % 4], base = LEVELS.find(l => l.who === who).ai, hard = Math.min(1, n / 12);
  await stage(pl, who); G.kind = 'end'; fight({ me: perks(), hp0: R.hp, foe: { ...base, phase: 0, hp: 95 + n * 14, dmg: 5 + hard * 7, w: 1.05 - hard * .45, rest: 1.4 - hard * .45 }, ease: Math.max(0, .4 - n * .04), title: F(who), sub: 'Rival ' + (n + 1) });
}

// ---------------------------------------------------------------- a friend: two phones here, one keyboard, or a device each
const WHO = ['tara', 'bhola', 'ustad', 'noor', 'mirza', 'chhaya', 'devika', 'bir', 'bheema', 'kesari', 'shamsher', 'rudra']; let meWho = store.get('who', 'tara'), otherWho = 'bir', meName = store.get('name', '');
const LINK = (k, c) => location.origin + location.pathname + (Q.get('peer') ? '?peer=' + Q.get('peer') : '') + '#' + k + '-' + c;
async function qr(url) { try { if (!window.qrcode) await new Promise((a, b) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = a; s.onerror = b; document.head.append(s) }); const q = window.qrcode(0, 'M'); q.addData(url); q.make(); return `<div style="width:186px;height:186px;background:#fff;padding:4px;flex:none">${q.createSvgTag({ scalable: true, margin: 2 })}</div>` } catch (e) { return '' } }
const joinCard = (title, body, buttons) => { $('jnT').textContent = title; $('jnB').innerHTML = body; $('jnE').textContent = ''; const r = $('jnR'); r.innerHTML = ''; for (const [t, f, c] of buttons) { const b = el('button', 'btn ' + (c || ''), t); b.onclick = () => { audio.unlock(); audio.ui(); f(b) }; r.append(b) } show('join') };
const VS = { foe: { hp: 100, dmg: 10, w: .5, rest: 9, str: ['R'], gs: 9, two: 0, ctr: 0, fe: 0 }, me: { hp: 100 }, vs: true };
const faces = (id, sel) => `<div class="pick" id="${id}">${WHO.map(w => `<button data-w="${w}" class="${w === sel ? 'on' : ''}" aria-label="${F(w)}"><span class="arch" style="pointer-events:none"><i style="background-image:${face(w)}"></i></span></button>`).join('')}</div>`;
const wirePick = (id, f) => { $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; audio.ui(); f(b.dataset.w); for (const o of $(id).children) o.classList.toggle('on', o === b) } };
function friend() {
  G.state = 'join'; const btn = isTouch ? [['Make a room', () => { keep(); netHost() }], ['I have a code', () => { keep(); typeCode('Join a friend', 'Type the code your friend sees.', netJoin, friend) }, 'alt'], ['Back', home, 'line']] : [['A device each', () => { keep(); netHost() }], ['I have a code', () => { keep(); typeCode('Join a friend', 'Type the code your friend sees.', netJoin, friend) }, 'line'], ['Two phones, this screen', () => { keep(); here('pads') }, 'alt'], ['One keyboard', () => { keep(); here('local') }, 'line'], ['Back', home, 'line']];
  joinCard('Duel a friend', `<p class="say" style="margin-bottom:10px">Choose your fighter. Play on a device each${isTouch ? '' : ', or side by side on this screen'}.</p><input class="nm" id="nmI" maxlength="10" placeholder="Your name" aria-label="Your name" value="${meName.replace(/[^\w ]/g, '')}">${faces('whoI', meWho)}`, btn); wirePick('whoI', w => { meWho = w }); const keep = () => { meName = $('nmI').value.trim().slice(0, 10) || 'Friend'; store.set('name', meName); store.set('who', meWho) };
}
function here(kind) { joinCard('And the other fighter?', faces('whoJ', otherWho), [['Next', () => kind === 'pads' ? bigRoom(rematch, friend, 2) : (G.kind = 'local', rematch())], ['Back', friend, 'line']]); wirePick('whoJ', w => { otherWho = w }); G.kind = kind }
async function rematch() { const k = G.kind === 'local' ? 'local' : 'pads', pl = Q.get('place') || pick1(PLACE_ORDER); await stage(pl, otherWho, meWho); G.kind = k; fight({ ...VS, view: 'side', names: k === 'pads' ? ['Phone 1', 'Phone 2'] : ['Player 1', 'Player 2'], title: 'Fight!', sub: k === 'local' ? 'Left: W A S D, F shield. Right: arrows, Enter shield' : '' }) }
async function netHost() {
  const { host, newCode } = await import('./net.js?v=1'), c = Q.get('code') || newCode(); joinCard('Waiting for your friend', '<p class="say">Opening a room…</p>', [['Back', leave, 'line']]); let n; try { n = G.vs = await host('f' + c) } catch (e) { $('jnE').textContent = 'Could not open a room. Check the internet and try again.'; return }
  const u = LINK('vs', c); joinCard('Waiting for your friend', `<div class="row" style="flex-wrap:nowrap;gap:20px;margin:14px 0">${await qr(u)}<p class="say" style="margin:0">Send them the link, or tell them the code<br><b style="font:400 46px/1.3 Rozha">${c}</b></p></div>`, [['Share link', async b => { try { if (navigator.share) await navigator.share({ title: 'Talwar', text: 'Draw your sword. Join my duel.', url: u }); else { await navigator.clipboard.writeText(u); b.textContent = 'Link copied' } } catch (e) { } }], ['Back', leave, 'line']]);
  n.on('hi', d => { if (G.friend && G.state === 'play') return; G.friend = clean(d); G.vsHost = true; const place = Q.get('place') || pick1(PLACE_ORDER); n.emit('go', { place, name: meName, who: meWho }); netStart(place) }); wireNet(n); n.onPeers(p => { if (!p.length && G.friend) gone() });
}
const clean = d => ({ name: String(d.name || 'Friend').replace(/[<>&"]/g, '').slice(0, 10), who: WHO.includes(d.who) ? d.who : 'bir' });
async function netJoin(c) { const { join } = await import('./net.js?v=1'); if (!meName) meName = 'Friend'; joinCard('Joining', '<p class="say">Finding your friend…</p>', [['Back', leave, 'line']]); let n; try { n = G.vs = await join('f' + c) } catch (e) { $('jnE').textContent = e.code === 'no screen with that code' ? 'No room with that code. Check the letters.' : 'Could not connect. Try again.'; return } n.on('go', d => { G.friend = clean(d); G.vsHost = false; netStart(PLACES[d.place] ? d.place : 'court') }); n.onLost = gone; wireNet(n); n.emit('hi', { name: meName, who: meWho }) }
function wireNet(n) {
  const D = G.D, ok = () => G.kind === 'net' && D.S, dir = d => 'RLUD'.includes(d.d) && String(d.d).length === 1; n.on('c', d => { if (!ok() || !dir(d) || D.state !== 'fight') return; const a = D.S[1]; if (a.atk) return; const lag = cl(G.lat || .04, 0, .2); a.atk = { dir: d.d, t: -.52 + lag, T: .52, ang: cl(+d.a || 0, -.6, .6), storm: !!d.j }; a.f.swing(d.d, .52 - lag, { wind: .5 - lag, ang: a.atk.ang }); on.swing(1, a.atk) });
  n.on('w', d => { if (ok() && dir(d) && D.state === 'fight') { D.S[1].f.swing(d.d, .08, { reach: .3 }); audio.whoosh(.4, .4) } }); n.on('g', d => ok() && D.shield(1, !!d.v)); n.on('s', d => ok() && D.step(1, d.d < 0 ? -1 : 1)); n.on('r', d => { if (ok() && D.state === 'fight') D.verdict(String(d.o), cl(+d.h || 0, 0, 100), cl(+d.e || 0, 0, 1)) }); n.on('again', () => { if (G.vsHost) again() });
  n.on('pi', d => n.emit('po', d)); n.on('po', d => { const v = (performance.now() - d.t) / 2000; G.lat = G.lat == null ? v : G.lat * .7 + v * .3 }); G.pg = setInterval(() => n.emit('pi', { t: performance.now() }), 1500);
}
async function netStart(place) { if (ctl === 'phone') ctl = 'mouse'; G.level = null; await stage(place, G.friend.who, meWho); G.kind = 'net'; fight({ ...VS, net: (t, d) => G.vs && G.vs.emit(t, d), names: [meName, G.friend.name], title: 'Fight!', sub: G.friend.name + ' is ready' }) }
function again() { if (!G.vs) return; if (G.vsHost) { const place = pick1(PLACE_ORDER); G.vs.emit('go', { place, name: meName, who: meWho }); netStart(place) } else { G.vs.emit('again', {}); $('bNext').textContent = 'Asking…' } }
const netOff = () => { clearInterval(G.pg); if (G.vs) { try { G.vs.leave() } catch (e) { } G.vs = null } G.friend = null; G.D.net = null };
function gone() { if (!G.friend) return; const n = G.friend.name; clearTimeout(G.ot); netOff(); G.D.state = 'idle'; G.state = 'join'; joinCard(n + ' left the duel', '<p class="say">You can open another room any time.</p>', [['Home', home]]) }
function leave() { G.paused = false; const story = G.kind === 'story'; netOff(); if (G.D.S) G.D.state = 'idle'; story ? openMap() : home() }
const pause = v => { if (G.state !== 'play') return; if (G.kind !== 'net') G.paused = v; guideLabel(); show(v ? 'pause' : null) };

// ---------------------------------------------------------------- swords
const swordSvg = d => `<svg viewBox="0 0 220 120"><path d="M44 92C96 84 158 62 204 14C178 74 108 104 48 104Z" fill="${d.steel || '#e8ebf2'}"/><path d="M52 95C104 86 160 64 198 24" stroke="#fff" stroke-opacity=".6" stroke-width="2" fill="none"/><path d="M44 80L52 116" stroke="${d.gold || '#e0a83e'}" stroke-width="8" stroke-linecap="round"/><path d="M46 98L20 103" stroke="${d.gold || '#e0a83e'}" stroke-width="9" stroke-linecap="round"/><ellipse cx="15" cy="104" rx="5" ry="13" transform="rotate(-10 15 104)" fill="${d.gold || '#e0a83e'}"/><path d="M12 112C8 118 14 120 9 128" stroke="${d.tassel || '#8c1330'}" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;
function rack() { G.state = 'rack'; show('rack'); const g = $('rackG'); g.innerHTML = ''; for (const p of SWORDS) { const ok = total() >= p.stars, b = el('button', 'pd' + (sword === p ? ' on' : '') + (ok ? '' : ' lock'), swordSvg(p.d) + `<b>${p.name}</b>${ok ? p.note : `Needs ${p.stars} stars`}`); b.disabled = !ok; b.onclick = () => { sword = p; store.set('sword', p.id); audio.clash(.4); rack() }; g.append(b) } }

// ---------------------------------------------------------------- phones as swords (this is the big screen)
async function bigRoom(ok, back, need = 1) {
  const { host, newCode } = await import('./net.js?v=1'); const T = need > 1 ? 'Two phones, two swords' : 'Use your phone as the sword'; joinCard(T, '<p class="say">Opening a room…</p>', [['Back', back, 'line']]); if (!G.big) { const c = G.code = Q.get('code') || newCode(); try { G.big = await host(c) } catch (e) { G.big = null; $('jnE').textContent = 'Could not open a room. Check the internet and try again.'; return } wireBig() }
  G.onPad = () => { if (G.nPad < need) { $('jnE').textContent = `${G.nPad} of ${need} phones ready`; return } G.onPad = null; ok() }; if (G.nPad >= need) return G.onPad(); const u = LINK('join', G.code); $('jnB').innerHTML = `<div class="row" style="flex-wrap:nowrap;gap:20px;margin:14px 0">${await qr(u)}<p class="say" style="margin:0">Point ${need > 1 ? 'each phone’s' : 'your phone’s'} camera at this square and open the link.<br><br>Or open Talwar on the phone, tap <b>Use as sword</b> and type<br><b style="font:400 46px/1.3 Rozha">${G.code}</b></p></div>`; $('jnE').textContent = '';
}
function wireBig() {
  const n = G.big; G.pads = []; G.nPad = 0; const who = id => G.kind === 'pads' ? G.pads.indexOf(id) : 0, ok = i => live() && i >= 0 && i < 2 && (ctl === 'phone' || G.kind === 'pads'); n.on('pi', (d, id) => n.emit('po', d, id));
  n.onPeers(p => { const ids = p.map(x => x.id); G.pads = G.pads.filter(i => ids.includes(i)); G.nPad = G.pads.length; if (!G.nPad && ctl === 'phone' && G.state === 'play') { hint('The phone left. Open the link again to reconnect', 6000); G.hero.aim = null } });
  n.on('ready', (d, id) => { if (!G.pads.includes(id)) G.pads.push(id); G.nPad = G.pads.length; audio.star(1); if (G.onPad) G.onPad() });
  n.on('a', (d, id) => { const i = who(id); if (!G.D.S || i < 0 || !(ctl === 'phone' || G.kind === 'pads')) return; const c = v => cl(+v || 0, -1, 1); G.D.S[i].f.aim = { x: c(d.x), y: c(d.y), z: Math.max(.05, c(d.z)) } });
  n.on('sw', (d, id) => { const i = who(id); if (!ok(i) || !'RLUD'.includes(d.d)) return; const k = G.D.S[1 - i].atk, lag = d.dt != null && k && !k.res ? cl(k.t - d.dt, 0, .3) : 0; mine(i, d.d, { ang: cl(+d.a || 0, -.6, .6), lag }) }); n.on('sh', (d, id) => { const i = who(id); if (ok(i) || !d.v) G.D.S && i >= 0 && shield(i, !!d.v) }); n.on('st', (d, id) => { const i = who(id); if (ok(i)) stepTo(i, d.d < 0 ? -1 : 1) });
}
function typeCode(title, text, go, back) { joinCard(title, `<p class="say">${text}</p><p style="margin-bottom:12px"><input class="code" id="codeI" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code"></p>`, [['Join', () => { const c = $('codeI').value.trim().toUpperCase(); if (c.length === 4) go(c); else $('jnE').textContent = 'The code has 4 letters.' }], ['Back', back, 'line']]); $('codeI').focus() }
async function bePad(c) { G.state = 'pad'; show('pad'); const { startPad } = await import('./pad.js?v=1'); G.pad = await startPad(c, why => { typeCode('Phone as sword', 'Type the code on the big screen.', bePad, home); $('jnE').textContent = why === 'no screen with that code' ? 'No screen with that code. Check the letters.' : 'Could not connect. Try again.' }) }

// ---------------------------------------------------------------- camera
async function camera(ok, back) {
  show('camS'); const { makeWebcam } = await import('./webcam.js?v=1'); const c = G.cam = G.cam || makeWebcam(), box = $('cmP'); box.innerHTML = ''; c.preview.style.cssText = 'width:100%;max-width:320px;display:block'; box.append(c.preview); const say = t => { $('cmS').textContent = t }; say('Stand where the camera sees you from the waist up. Your right hand is the sword.'); $('bCamGo').disabled = true; $('bCamGo').style.opacity = .5;
  c.hand.onCut = (x, y, p) => { const r = readCut(x, y); if (live()) mine(0, r.dir, { ang: r.ang, lag: .10 }); else if (G.scr === 'camS') audio.whoosh(p) }; c.hand.onShield = v => { if (live() || !v) G.D.S && shield(0, v) }; c.hand.onStep = d => { if (live()) stepTo(0, d) };
  $('bCamX').onclick = () => { camOff(); back() }; $('bCamGo').onclick = () => { audio.ui(); $('camDock').innerHTML = ''; c.preview.style.cssText = ''; $('camDock').append(c.preview); $('camDock').style.display = 'block'; ok() };
  try { await c.start(say) } catch (e) { say(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site and try again.' : e.message === 'no camera' ? 'No camera found on this device.' : 'The camera did not start. Close other apps that use it and try again.'); return }
  say('Swing your right hand to cut. Raise your left hand for the shield. Lean to a side to step.'); $('bCamGo').disabled = false; $('bCamGo').style.opacity = 1;
}

// ---------------------------------------------------------------- buttons
const tiltLabel = () => { $('tiltB').textContent = 'Tilt: ' + (ctrl.tilt ? 'on' : 'off') }, guideLabel = () => { $('bGuide').textContent = 'Arrows: ' + (guiding() ? 'on' : 'off') };
$('tiltB').onclick = async () => { audio.ui(); const v = !ctrl.tilt; if (!(await ctrl.setTilt(v))) hint('Motion is blocked for this site'); else hint(v ? 'Lean the phone to step aside' : 'Tap left or right to step aside'); ctl = ctrl.tilt ? 'tilt' : 'touch'; tiltLabel() };
if (isTouch) $('bBig').textContent = 'Use as sword for a big screen';
tap('bStory', openMap); tap('bVs', friend); tap('bEnd', () => tip('meet', endless)); tap('bRack', rack); tap('bBig', () => isTouch ? typeCode('Phone as sword', 'On a laptop or TV, open Talwar and tap <b>Play here, phone as sword</b>. Then type its code here.', bePad, home) : bigRoom(() => { ctl = 'phone'; openMap() }, home));
document.querySelectorAll('[data-home]').forEach(b => { b.onclick = () => { audio.ui(); home() } }); tap('bGo', startLevel); tap('bBack', openMap); tap('bMap', leave); tap('bPause', () => pause(true)); tap('bRes', () => pause(false)); tap('bQuit', leave); tap('bGuide', () => { guide = !guiding(); store.set('guide', guide); guideLabel() });
const snd = () => { $('sndW').style.display = audio.on ? '' : 'none'; $('bSnd2').textContent = 'Sound: ' + (audio.on ? 'on' : 'off') }; for (const b of ['bSnd', 'bSnd2']) tap(b, () => { audio.on = !audio.on; snd() }); snd();
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { if (G.scr === 'pause') pause(false); else if (!G.scr) pause(true) } if (e.code === 'Enter' && G.scr === 'how') $('bHow').click() });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play' && !Q.get('auto')) pause(true) });

// ---------------------------------------------------------------- loop
let last = 0, redV = 0; function step(rdt) {
  const D = G.D; if (!D.S) return; let dt = rdt; if (G.paused || G.scr === 'how') dt = 0; else { if (G.slowT > 0) { G.slowT -= rdt; if (G.slowT <= 0) G.slow = 1 } if (G.stop > 0) { G.stop -= rdt; dt = 0 } else dt = rdt * G.slow }
  if (dt > 0) { if (G.kind === 'demo') { autopilot(D, 0, .85, dt); for (const a of D.S) { a.hp = 9999; if (a.josh > .9) a.josh = 0 } } else if (G.autoP) { autopilot(D, 0, G.autoP, dt); if (D.cfg.vs && !D.net) autopilot(D, 1, G.autoP, dt) } if (G.cam && ctl === 'cam') D.S[0].f.aim = G.cam.live() ? G.cam.hand.aim : null; else if (ctl !== 'phone' && G.kind !== 'pads') D.S[0].f.aim = null; const n = Math.ceil(dt / .021); for (let i = 0; i < n; i++) D.update(dt / n) } else if (!G.paused && G.stop > 0) { }
  if (G.storm > 0 && !G.paused) { G.storm -= rdt; if (G.storm <= 0) { G.storm = 4 + Math.random() * 6; world.lightning(.6 + Math.random() * .7); setTimeout(() => audio.thunder(.3), 350) } }
  view.frame(dt, D, G.paused ? 0 : rdt); if (G.state === 'play') { cues(); hud(); const r = $('red'), v = +r.style.opacity || 0; if (v > .01) r.style.opacity = v * Math.exp(-rdt * 4); else if (v) r.style.opacity = 0 }
}
G.step = (n = 1, dt = 1 / 60, draw = true) => { const r = view.r.render; for (let i = 0; i < n; i++) { view.r.render = i < n - 1 || !draw ? () => { } : r; step(dt) } view.r.render = r };
G.api = { intro, startLevel, fight, openMap, home, stage, endless, rack, LEVELS, store, pickCtl, setCtl: v => { ctl = v }, bePad, netJoin, here, rematch, result, mine, shield, stepTo, setGuide: v => { guide = v } };
function loop(t) { requestAnimationFrame(loop); const ms = t - last; last = t; if (Q.has('stop') || G.scr === 'map' || G.scr === 'rack' || G.state === 'pad') return; view.pace(ms); step(Math.min(.05, ms / 1000)) }

(async () => {
  const h = location.hash.match(/^#(join|vs)-([a-z]{4})$/i); if (h && h[1].toLowerCase() === 'join') { loading(false); bePad(h[2].toUpperCase()); requestAnimationFrame(loop); return }
  try { if (h) { loading(false); await netJoin(h[2].toUpperCase()) } else if (Q.get('level')) { await intro(LEVELS[Q.get('level') - 1]); if (Q.has('go')) startLevel() } else await home() } catch (e) { console.error(e); loading(true, 'Something did not load. Check the internet and reload.'); return }
  requestAnimationFrame(loop); window.done = true;
})();
