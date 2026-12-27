// Chhoo Mantar: screens, story map, duels, friends, phones and the camera.
import * as THREE from 'three';
import { View, isTouch } from './view.js?v=1';
import { loadModel } from './fighter.js?v=1';
import { Duel, autopilot } from './duel.js?v=1';
import { createInput, RUNE_KEYS } from './input.js?v=1';
import { read, ideal, path, SHAPE, resample } from './runes.js?v=1';
import { audio } from './audio.js?v=1';
import { buzz } from './motion.js?v=1';
import { boom, inkBurst, COL } from './fx.js?v=1';
import { EL, ELS, FIRST, SECOND, COUNTER, PLACES, PLACE_ORDER, MAGES, LEVELS, TIPS, WANDS, RAGE } from './levels.js?v=1';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), pick1 = a => a[Math.floor(Math.random() * a.length)];
const store = { get(k, d) { try { const v = localStorage.getItem('cm-' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } }, set(k, v) { try { localStorage.setItem('cm-' + k, JSON.stringify(v)) } catch (e) { } } };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e };
const stars = store.get('stars', {}); if (Q.get('all')) for (const l of LEVELS) stars[l.id] = 7;
const bits = v => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1), total = () => LEVELS.reduce((s, l) => s + bits(stars[l.id] || 0), 0), open = l => l.id === 1 || !!(stars[l.id - 1] & 1);
let wand = WANDS[store.get('wand', 0)] || WANDS[0]; if (wand.stars > total()) wand = WANDS[0];
let ctl = isTouch ? 'touch' : 'mouse', guide = store.get('guide', null);

const view = new View($('gl'), Q.has('q') ? +Q.get('q') : isTouch ? 1 : 2), world = view.world, G = window.__cm = { view, stars, state: 'load', slow: 1, slowT: 0, stop: 0, scr: null, ink: [null, null] };
const live = () => G.state === 'play' && !G.paused && !G.scr, two = () => G.kind === 'local';
const glyph = (e, c) => `<svg viewBox="0 0 100 100" class="gl" ${c ? `style="stroke:${c}"` : ''}><path d="${path(e, 34)}"/></svg>`;

const moving = e => glyph(e).replace(/(<path )(.*)(\/>)/, '$1opacity=".22" $2$3$1class="dr" pathLength="1" $2$3');

// ---------------------------------------------------------------- drawing: every way of playing ends up here. x and y in "hands" (see input.js)
const kx = i => view.mode === 'play' && i === 0 ? 1 / view.cam.aspect : 1;
const pen = {
  down(i, x, y) { if (!live()) return; G.ink[i] = [[x, y]]; if (G.D.lock) { G.ink[i].push([x, y]); return } if (G.D.S[i].stun > 0) { G.ink[i] = null; return } view.begin(i); view.ink(i, x * kx(i), y) },
  move(i, x, y) { const l = G.ink[i]; if (!l || !live()) return; const a = l[l.length - 1], d = Math.hypot(x - a[0], y - a[1]); if (d < .012) return; if (G.D.lock) { G.D.push(i, Math.min(.22, d * .30)); l[0] = l[l.length - 1] = [x, y]; return } l.push([x, y]); view.ink(i, x * kx(i), y); if (!quiet()) audio.ink(y) },
  up(i, cancel, given) {
    const l = G.ink[i]; G.ink[i] = null; if (!l || !live()) { return } const u = view.rune[i]; if (G.D.lock) return; if (cancel) { u.st = ''; u.r.hide(); return } const r = given || read(l); if (!r.el) { view.settle(i, ''); audio.fizz(); if (i === 0 || G.D.cfg.vs) say(i, G.D.freeze || G.D.sup ? 'Try again. Follow the glowing line' : 'That was no rune'); return }
    throwRune(i, r.el, r.q, l);
  },
};
const say = (i, t) => { if (view.mode === 'play') hint(t, 1500); else pop(t, view.chest(i), '#f3e9ff', .8) };
function throwRune(i, e, q, line) {
  const D = G.D, L = line && line.length > 2 ? ideal(e, line) : resample(SHAPE[e], 48).map(([x, y]) => [x * .4, y * .4]), k = kx(i), to = L.map(([x, y]) => [x * k, y]); if (!line) { view.begin(i); for (const p of to) view.ink(i, ...p) }
  if (!D.cfg.els.includes(e)) { view.settle(i, ''); audio.fizz(); say(i, 'Meher has not learned that one yet'); return '' } if (D.sup || D.freeze) view.settle(i, e, to); const r = D.cast(i, e, q); if (r === 'cast' || r === 'super') { view.settle(i, e, to); if (!quiet()) { audio.rune(q); if (q > .85 && line && r === 'cast') pop('Perfect', view.mode === 'play' && i === 0 ? view.at(0, 0, -.5) : view.chest(i), EL[e].hot, .8) } } else { view.settle(i, ''); if (r === 'stun') say(i, 'Dazed!') } return r;
}
const ward = i => { if (!live()) return; if (G.D.lock) return G.D.push(i, .16); G.D.ward(i) }, superOf = i => { if (live()) G.D.super(i) };
const act = { playing: live, two, ...pen, ward, super: superOf, key(i, e) { if (!live()) return; if (G.D.lock) return G.D.push(i, .20); if (G.ink[i]) return; throwRune(i, e, .7) } };
const ctrl = createInput($('gl'), { ...act, up: (i, c) => pen.up(i, c) });
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => audio.unlock());

// ---------------------------------------------------------------- screens
const SCR = ['home', 'map', 'intro', 'over', 'pause', 'how', 'rack', 'book', 'join', 'camS', 'pad'];
function show(id) { for (const s of SCR) $(s).classList.toggle('on', s === id); $('hud').classList.toggle('on', G.state === 'play' && !id || id === 'pause'); G.scr = id }
const loading = (on, t) => { if (t) $('loadT').textContent = t; $('load').classList.toggle('off', !on) };
const starRow = v => '<span class="s">' + [1, 2, 4].map(b => `<i class="star${v & b ? ' y' : ''}"></i>`).join('') + '</span>';
const tap = (id, f) => { $(id).onclick = e => { audio.unlock(); audio.ui(); f(e) } };
const face = n => `url(img/p-${n}.webp?v=1)`, F = n => MAGES[n].name;

// ---------------------------------------------------------------- who is on stage, and where
async function stage(place, who, hero = 'meher', w = wand.id) {
  const key = hero + (hero === 'meher' ? w : ''); if (G.place !== place || G.hk !== key || G.rk !== who) loading(true, G.place === place ? 'Calling ' + F(who) : 'On the way to ' + PLACES[place].name); await new Promise(r => setTimeout(r, 30));
  view.clear(); const [a, b] = await Promise.all([G.hk === key ? G.hero : view.make(hero, hero === 'meher' ? w : null), G.rk === who && who !== hero ? G.rival : view.make(who), world.load(place)]); G.hero = a; G.rival = b; G.hk = key; G.rk = who; view.setPair(a, b); for (const f of [a, b]) f.wind = { baoli: .5, yantra: .9, bargad: .4, mahal: 1.3 }[place]; G.place = place; view.S = null; loading(false);
}

// ---------------------------------------------------------------- what you see and hear in a duel
const quiet = () => G.kind === 'demo', phone = () => G.big && G.nPad > 0 && (ctl === 'phone' || G.kind === 'pads');
const pads = (t, d, i) => { if (!G.big) return; if (i == null) G.big.emit(t, d); else if (G.pads[i]) G.big.emit(t, d, G.pads[i]) };
const feel = (i, p, hurt) => { if (quiet()) return; if (G.kind === 'pads') pads('bz', { p, hurt }, i); else if (i === 0 && phone()) pads('bz', { p, hurt }); else if (i === 0) buzz(p > .8 ? 120 : p > .45 ? 55 : 25) };
const call = (t, s = '') => { const c = $('call'); c.innerHTML = t + (s ? `<small>${s}</small>` : ''); c.classList.remove('go'); void c.offsetWidth; c.classList.add('go') };
const hint = (t, ms = 2600) => { const h = $('hint'); clearTimeout(hint.t); if (!t) return h.classList.remove('on'); if (h.innerHTML !== t) h.innerHTML = t; h.classList.add('on'); if (ms) hint.t = setTimeout(() => h.classList.remove('on'), ms) };
function pop(t, p, col = '#f6ecff', big = 1) { const q = view.project(p), e = el('div', 'pop', t); e.style.cssText = `left:${cl(q.x, 90, innerWidth - 90)}px;top:${cl(q.y, 120, innerHeight - 130)}px;color:${col};font-size:${(innerWidth < 700 ? 25 : 32) * big}px`; $('pops').append(e); setTimeout(() => e.remove(), 800) }
const panOf = p => cl(view.project(p).x / innerWidth * 2 - 1, -1, 1) * .7, slow = (k, t) => { G.slow = k; G.slowT = t }, stop = t => { G.stop = Math.max(G.stop, t) };
const guiding = () => guide != null ? guide : G.kind === 'story' ? G.level.id <= 4 : G.kind !== 'end';
const verb = () => phone() || ctl === 'cam' ? 'Draw it in the air' : ctl === 'wave' ? 'Hold and wave the phone' : 'Draw it';
const on = {
  launch(s) { view.launch(s); if (!quiet()) audio.spell(s.el, s.by ? .1 : 0) }, gone(s, why) { view.gone(s, why) },
  dry(i) { if (quiet()) return; say(i, 'Out of breath. Wait for the blue bar'); audio.fizz() }, fizz() { say(0, 'Nothing there to burst with that') },
  turn(w, l) { const p = view.turn(w, l); if (quiet()) return; const n = w.rally; audio.turn(n, panOf(p)); stop(.05); if (w.by === 0) { slow(.45, .18); pop(n > 1 ? `Turned back ×${n}` : 'Turned back', p, EL[w.el].hot, 1 + Math.min(.5, n * .08)); feel(0, .6) } else { pop(n > 1 ? `×${n}` : 'Answered', p, '#ffb0a0', .95); if (!store.get('sr', 0)) { store.set('sr', 1); hint('It is coming back! Answer it again', 2400) } if (G.kind === 'pads') feel(1, .6) } },
  clash(a, b, s) { const p = view.clash(a, b, s); if (quiet()) return; audio.clash(.7, panOf(p)); pop(s ? 'Not the right rune' : 'Even', p, '#d8d0ea', .8) },
  lock(L) { view.lx = .5; view.lock = {}; if (quiet()) return; const t = phone() ? 'Shake the phone!' : ctl === 'cam' ? 'Wave your right hand!' : two() ? 'Hammer your keys!' : isTouch ? 'Scribble, fast!' : 'Scribble with the mouse, or hammer the keys!'; call('Takkar!'); hint(t, 0); audio.clash(1); pads('lk', { v: 1 }) },
  unlock(w, L) { const p = view.lock && view.lock.p || view.chest(1); view.lock = null; hint(''); boom(view.P, L.el, p, 1.4, null, view.q); view.punch = 1.2; view.white = .5; if (quiet()) return; pads('lk', { v: 0 }); call(w ? 'Pushed back' : 'Takkar won!'); audio.turn(w ? 0 : 5); stop(.08) },
  ward(i) { view.ward(i); if (!quiet()) audio.ward(i ? .2 : 0) },
  block(i, s, perfect) { view.block(i, s.el, perfect); if (quiet()) return; audio.block(perfect, i ? .2 : 0); if (perfect) { pop('Perfect ward', view.chest(i), '#ffd98a', 1); slow(.5, .15) } feel(i, perfect ? .7 : .4) },
  hit(i, d, e, o) { view.hit(i, e, cl(d / 26), o.soft); if (quiet()) return; audio.spell(e, 0, 1); if (i === 0) audio.hurt(); feel(i, o.soft ? .3 : 1, 1); if (!o.soft) { stop(i ? .04 + d * .0016 : .06); if (i === 1 && d > 20) pop(d > 34 ? 'Crushing!' : 'Strong!', view.chest(1), '#ffe08a', 1.1) } },
  shell(i, was, s) { if (was) { view.crack(i, was); if (!quiet()) { audio.crack(); call('Kavach broken'); slow(.35, .4); stop(.07) } if (i || view.mode !== 'play') view.pair[i].play('open', 2.2) } else { view.shell.h = 1; if (!quiet()) { audio.block(false, .1); const a = G.D.S[i].armor; hint(`${EL[a].en} shell. ${EL[COUNTER[a]].en} breaks it`, 2400) } } },
  armor(e) { view.shell.set(e); if (quiet()) return; audio.ward(.2); if (guiding() || G.level && G.level.id < 7) hint(`A Kavach of ${EL[e].en.toLowerCase()}. ${EL[COUNTER[e]].en} breaks it`, 2800) },
  wake(i) { }, wrong(e, got) { audio.fizz(); hint(G.D.sup ? 'Not that one. Follow the glowing rune' : `That was ${EL[got].en.toLowerCase()}. ${EL[COUNTER[e]].en} beats ${EL[e].en.toLowerCase()}`, G.D.sup ? 1600 : 0) },
  freeze(s) { if (!s) { hint(''); view.dimW = 1; return } view.dimW = .55; const c = COUNTER[s.el]; hint(`${EL[s.el].en} is coming! <b style="color:${EL[c].col}">${EL[c].en}</b> beats it. ${verb()}: ${EL[c].how}`, 0) },
  draw() { }, feint(d) { if (!quiet()) audio.whoosh(.3, .1) }, answer(e) { }, interrupt() { if (quiet()) return; pop('Interrupted!', view.chest(1), '#ffe08a', 1); audio.fizz() },
  ready(i) { if (quiet()) return; if (i === 0 || G.D.cfg.vs) { audio.ready(); if (i === 0) hint(G.toldJ ? 'Chhoo Mantar is ready' : phone() ? 'The gold ring is full. Tap Chhoo Mantar on your phone!' : ctl === 'cam' ? 'The gold ring is full. Raise both hands!' : isTouch ? 'The gold ring is full. Tap Chhoo Mantar!' : 'The gold ring is full. Press Enter for Chhoo Mantar!', 3200); G.toldJ = 1; pads('jd', { v: 1 }, G.kind === 'pads' ? i : null) } },
  super(i, s) { audio.slow(); call('Chhoo Mantar!', s ? 'Draw every rune you see' : ''); view.white = .8; if (s) view.dimW = .28; view.punch = 1.4; if (i || view.mode !== 'play') view.pair[i].play('super', 1.2); pads('jd', { v: 0 }, G.kind === 'pads' ? i : null); feel(i, 1) },
  superHit(e, s, q) { const a = view.at(0, 0, -.35), b = G.D.swarm ? new THREE.Vector3((Math.random() - .5) * 3, 1.5, -4) : view.chest(1); view.shoot(e, a, b); boom(view.P, e, b, .8, null, view.q); view.flash(b, COL[e].c, 3.5, 6); view.shake = .6; view.punch = .7; audio.spell(e, 0, 1); audio.rune(.6 + s.k * .1); if (s.k < s.seq.length) setTimeout(() => { }, 0) },
  superEnd(all, s) { view.dimW = 1; view.guideEl = ''; hint(''); if (all) { call('Chhoo Mantar!'); view.white = 1; audio.storm(); view.shake = 1.6; for (const e of s.seq) boom(view.P, e, view.chest(1), 1, null, view.q); if (!G.D.swarm && G.D.live) G.rival.play('open', 2) } else hint('Too slow this time', 1800) },
  mission(m) { if (quiet()) return; audio.star(2); $('mis').classList.add('done'); hint('Mission done: ' + m.t, 2600) },
  rage() { hint(`${F(RAGE[0])}: “${RAGE[1]}”`, 3600); view.dimW = .5; setTimeout(() => { view.dimW = 1 }, 2200); audio.thunder(.6); view.shake = 1.5; G.rival.play('super', 2.2); view.P.burst(view.chest(1), 60, 3, { c: new THREE.Color('#0a0612'), kind: 6, a: .9, s0: .3, s1: .7, t: 1.6 }) },
  wave(k, n) { call(k === 0 ? 'Here they come' : `Wave ${k + 1} of ${n}`); audio.drum(.7) }, hatch(m) { if (!quiet()) audio.bubble(m.lane * .5) },
  zap(e, m) { view.shoot(e, view.at(0, .2, -.35), view.impPos(m)); view.flash(view.impPos(m), COL[e].c, 4, 6); audio.spell(e, m.lane * .5) }, pop(m, e) { const p = view.impPos(m); inkBurst(view.P, p, 1); if (e) { boom(view.P, e, p, .6, null, view.q); audio.popInk(m.lane * .5); feel(0, .4) } },
  splat(m) { inkBurst(view.P, view.chest(0), .7); audio.splat() }, finish(w) { finish(w) },
};
// a wave of ink that chains two blots
G.D = new Duel(on);

// ---------------------------------------------------------------- the rune strip: what beats what, and what is coming
function strip(els) {
  const tri = (l, on) => `<div class="tri">${l.map((e, k) => `<b data-e="${e}" style="--c:${EL[e].col}">${glyph(e)}<small>${EL[e].en}</small></b><i>${k < 2 ? '<svg viewBox="0 0 20 20"><path d="M3 10H16M11 5L16 10L11 15"/></svg>' : '<svg viewBox="0 0 20 20"><path d="M16 6V9A5 5 0 0 1 11 14H4M8 10L4 14L8 18"/></svg>'}</i>`).join('')}</div>`;
  $('strip').innerHTML = tri(['water', 'fire', 'ice']) + (els.length > 3 ? tri(['stone', 'bolt', 'vine']) : ''); $('strip').dataset.n = els.length;
}
function threat() { const D = G.D; if (D.freeze) return D.freeze.el; if (D.swarm) { const m = D.imps.filter(m => !m.hit).sort((a, b) => b.p - a.p)[0]; return m ? m.el : '' } const s = D.coming(0); if (s) return s.el; if (D.draw && !D.draw.hide) return D.draw.el; if (D.S[1].armor) return D.S[1].armor; return '' }
function hud() {
  const D = G.D, S = D.S; if (!S) return; const bar = (id, v) => { const t = `scaleX(${cl(v).toFixed(3)})`; if ($(id).style.transform !== t) $(id).style.transform = t }; bar('hA', S[0].hp / S[0].max); bar('hAg', S[0].hp / S[0].max); if (D.swarm) { const W = D.cfg.waves, all = W.reduce((s, w) => s + w[0], 0); bar('hB', 1 - D.stats.pop / all); bar('hBg', 1 - D.stats.pop / all) } else { bar('hB', S[1].hp / S[1].max); bar('hBg', S[1].hp / S[1].max) }
  bar('dumB', S[0].dum); bar('jadB', S[0].jadu); $('dum').classList.toggle('low', S[0].dum < .19); const full = S[0].jadu >= 1 && !D.lock && !D.sup && !D.freeze; $('jad').classList.toggle('full', full); $('bJad').style.display = full && ctl !== 'cam' ? '' : 'none'; if (D.cfg.vs && G.kind !== 'net') { bar('dumC', S[1].dum); bar('jadC', S[1].jadu); $('jad2').classList.toggle('full', S[1].jadu >= 1) }
  const M = D.mission; let t = ''; if (M) t = M.done ? 'Mission done' : M.lost ? 'Mission missed: ' + M.t.toLowerCase() : M.k === 'nohit' ? `${M.t} (${D.stats.hits})` : M.k === 'noward' ? M.t : `${M.t} (${Math.min(M.n, M.v || 0)}/${M.n})`; else if (G.kind === 'end') t = `Beaten: ${G.run.n}   Best: ${store.get('best', 0)}`; if ($('mis').textContent !== t) $('mis').textContent = t;
  const th = D.lock || D.sup ? '' : threat(), g = guiding() && !D.cfg.vs || D.freeze, ans = th ? COUNTER[th] : ''; for (const b of $('strip').querySelectorAll('b')) { b.classList.toggle('th', b.dataset.e === th && (g || G.kind !== 'story' || D.cfg.els.length > 3) && !(D.draw && D.draw.lie)); b.classList.toggle('an', g && b.dataset.e === ans) }
  if (D.sup) { view.guideEl = D.sup.seq[D.sup.k] || ''; view.gs = .55; view.gx = 0; view.gy = 0; view.guideK = 1.1 } else { view.guideEl = view.mode === 'play' && g && ans && !G.ink[0] ? ans : view.mode === 'play' && D.freeze ? ans : ''; view.gs = D.freeze ? .42 : .26; view.gx = 0; view.gy = D.freeze ? -.16 : -.56; view.guideK = D.freeze ? 1.1 : .55 }
  const sq = $('seq'); if (D.sup) { const k = D.sup.k + '/' + D.sup.seq.join(); if (sq.dataset.k !== k) { sq.dataset.k = k; sq.innerHTML = D.sup.seq.map((e, i) => `<b class="${i < D.sup.k ? 'ok' : i === D.sup.k ? 'now' : ''}" style="--c:${EL[e].col}">${glyph(e)}</b>`).join('') + '<i><u></u></i>' } sq.classList.add('on'); sq.querySelector('u').style.transform = `scaleX(${cl(D.sup.t / D.sup.T).toFixed(3)})` } else sq.classList.remove('on');
}

// ---------------------------------------------------------------- the story
const demoAi = { hp: 9999, dmg: 3, w: .9, T: 1.7, rest: .8, str: ['fire', 'ice', 'water', 'stone', 'bolt', 'vine'], ans: .75, ward: .2, lock: .1, push: .9, arm: 0, hide: 0, lie: 0 };
async function home() {
  clearTimeout(G.ot); G.state = 'home'; G.kind = 'demo'; G.level = null; G.paused = false; show('home'); const done = LEVELS.filter(l => stars[l.id] & 1).length, l = LEVELS[Math.min(done, 11)]; $('bStory').textContent = done ? 'Continue the story' : 'Play the story'; const pl = Q.get('place') || l.place; await stage(pl, Q.get('who') || (l.who && l.id > 1 ? l.who : 'jugnu')); if (G.state !== 'home') return; view.place('home'); G.D.net = null; G.D.start({ me: { hp: 9999 }, foe: demoAi, els: ELS }); audio.music(pl, 0);
}
function openMap() {
  clearTimeout(G.ot); G.state = 'map'; show('map'); $('mapN').textContent = `${total()} / 36`; const s = $('mapS'); s.innerHTML = ''; let cur = null;
  for (const pid of PLACE_ORDER) {
    const P = PLACES[pid], ls = LEVELS.filter(l => l.place === pid), c = el('div', 'pc' + (open(ls[0]) ? '' : ' lock'), `<div><h2>${P.name}</h2><small>${P.sub}</small></div>`); c.style.backgroundImage = `url(img/${pid}-s.webp?v=1)`;
    const n = el('div', 'nodes', '<svg class="path" viewBox="0 0 300 80" preserveAspectRatio="none"><path d="M0 60C30 60 30 24 50 24S100 58 150 58S230 24 250 24S285 60 300 60"/></svg>'); for (const l of ls) { const ok = open(l), now = ok && !(stars[l.id] & 1), nm = l.who ? F(l.who) : 'Siyahi', b = el('button', 'nd' + (ok ? now ? ' now' : '' : ' lock'), `<span class="disc"><i style="background-image:${face(l.who || 'ink')}"></i></span><span>${nm}</span>${starRow(stars[l.id] || 0)}`); b.disabled = !ok; b.setAttribute('aria-label', `Night ${l.id}, ${nm}`); b.onclick = () => { audio.ui(); intro(l) }; n.append(b); if (now) cur = c } c.append(n); s.append(c);
  }
  if (cur) requestAnimationFrame(() => { s.scrollLeft = Math.max(0, cur.offsetLeft - 22); s.scrollTop = Math.max(0, cur.offsetTop - s.offsetTop - 8) });
}
const CTL = () => isTouch ? [['touch', 'Draw with a finger'], ['wave', 'Wave the phone'], ['cam', 'Camera']] : [['mouse', 'Mouse or keys'], ['phone', 'Phone as wand'], ['cam', 'Camera']];
function ctlRow(box) { box.innerHTML = ''; for (const [k, t] of CTL()) { const b = el('button', ctl === k ? 'on' : '', k === 'phone' && G.nPad ? 'Phone connected' : t); b.onclick = () => { audio.ui(); pickCtl(k, () => ctlRow(box)) }; box.append(b) } }
async function pickCtl(k, back) {
  if (k === 'wave') { if (!(await ctrl.setWave(true))) { $('inS').textContent = 'Motion is blocked for this site. Allow it in the browser settings, then try again.'; return } ctl = k } else { ctrl.setWave(false); if (k === 'phone') { if (!G.nPad) return bigRoom(() => { ctl = 'phone'; show('intro'); back() }, () => show('intro')); ctl = k } else if (k === 'cam') return camera(() => { ctl = 'cam'; show('intro'); back() }, () => show('intro')); else ctl = k } if (k !== 'cam') camOff(); back();
}
const camOff = () => { if (G.cam) { G.cam.stop(); G.cam = null; $('camDock').style.display = 'none' } };
async function intro(l) {
  clearTimeout(G.ot); G.state = 'intro'; G.kind = 'story'; G.level = l; await stage(l.place, l.who || 'jugnu'); G.D.net = null; G.D.state = 'idle'; G.D.after = []; const talk = l.say[0] === 'jugnu' && l.who && l.id > 1 ? l.who : l.who || 'jugnu'; view.place('talk', G.rival); audio.music(l.place, 0); show('intro'); G.rival.play('talk', 8);
  $('inT').textContent = `Night ${l.id}: ${l.who ? F(l.who) : 'the Siyahi'}`; $('inP').style.backgroundImage = face(l.say[0]); $('inW').textContent = F(l.say[0]) + ':'; $('inS').textContent = l.say[1]; const v = stars[l.id] || 0; $('inG').innerHTML = [[1, l.who ? 'Win the duel' : 'Clear every wave'], [2, l.mission.t], [4, 'Finish with more than half your health']].map(([b, t]) => `<div class="goal"><i class="star${v & b ? ' y' : ''}"></i>${t}</div>`).join(''); ctlRow($('inC')); const nx = LEVELS[l.id]; if (nx) { if (nx.place !== l.place) world.preload(nx.place); else if (nx.who) loadModel(nx.who).catch(() => { }) }
}
function tip(k, then) {
  const t = TIPS[k]; if (!t || store.get('tip-' + k, 0) || Q.get('auto')) return then(); store.set('tip-' + k, 1); $('hwT').textContent = t[0]; $('hwS').innerHTML = `<b>${t[1]}</b><br>${k === 'super' || k !== 'three' ? t[2] : t[2]}`; $('hwG').innerHTML = (t[3] || []).map(e => `<div style="--c:${EL[e].col}">${moving(e)}<b>${EL[e].name}</b><span>${EL[e].en}: ${EL[e].how}</span><small>beats ${EL[EL[e].beats].en.toLowerCase()}</small></div>`).join('');
  $('hwH').innerHTML = k !== 'three' ? '' : phone() ? 'Hold your thumb on the phone, draw in the air, let go to cast. A quick tap raises your ward.' : ctl === 'cam' ? 'Raise your left hand to light the wand, draw with your right, lower the left to cast. Palms together is your ward.' : ctl === 'wave' ? 'Hold your thumb on the glass and move the phone like a wand. Let go to cast. A quick tap raises your ward.' : isTouch ? 'Draw anywhere on the screen. A quick tap raises your ward, a shield for one moment.' : 'Draw with the mouse button held, or press 1 to 6. A click, or Space, raises your ward, a shield for one moment.'; show('how'); $('bHow').onclick = () => { audio.ui(); then() };
}
const perks = () => ({ dumP: wand.dum || 0, jaduP: wand.jadu || 0, dmg: wand.dmg || 0 });
function fight(cfg) {
  clearTimeout(G.ot); G.state = 'play'; G.paused = false; G.slow = 1; G.slowT = G.stop = 0; view.clear(); view.lock = null; G.ink = [null, null]; const sd = cfg.view === 'side'; view.place(sd ? 'side' : 'play'); G.autoP = +Q.get('auto') || 0; hint(''); $('pops').innerHTML = ''; $('mis').classList.remove('done'); $('seq').dataset.k = '';
  if (cfg.waves) G.rival.root.visible = G.rival.w.visible = false; G.D.net = cfg.net || null; G.D.start({ favour: PLACES[G.place].favour, supT: ctl === 'cam' ? 14 : ctl === 'phone' || ctl === 'wave' ? 11 : 9, auto: G.autoP, ...cfg }); G.D.rest = cfg.vs ? 0 : 1.7; strip(cfg.els); $('hud').classList.toggle('two', sd);
  $('nA').textContent = cfg.names ? cfg.names[0] : 'Meher'; $('nB').textContent = cfg.names ? cfg.names[1] : cfg.waves ? 'Siyahi' : F(G.rk); show(null); $('waveB').style.display = isTouch && ctl !== 'cam' ? 'block' : 'none'; waveLabel(); hud(); audio.music(G.place, 1); audio.drum(.7); if (!cfg.waves) G.rival.play('salute', 1.5); if (sd) G.hero.play('salute', 1.5); call(cfg.title || 'Begin', cfg.sub || ''); pads('say', { t: 'Hold your thumb down, draw in the air, let go to cast. Quick tap: ward.' }); pads('jd', { v: 0 }); pads('lk', { v: 0 });
}
function startLevel() { const l = G.level; tip(l.tip, () => fight({ me: perks(), foe: l.who ? l.ai : null, waves: l.waves, els: l.els, teach: l.teach && !store.get('taught' + l.teach, 0) && !Q.get('auto') ? l.teach : 0, mission: l.mission, title: l.who ? F(l.who) : 'Siyahi', sub: 'Night ' + l.id })) }

function finish(w) {
  G.state = 'done'; const D = G.D, win = w === 0; G.ink = [null, null]; view.guideEl = ''; view.dimW = 1; hint(''); view.shell.set(''); pads('lk', { v: 0 }); pads('jd', { v: 0 }); if (G.level && G.level.teach && win) store.set('taught' + G.level.teach, 1); $('hud').classList.remove('on'); ctrl.clear(); slow(.2, 1); view.shake = 1.4; view.white = .6; audio.drum(1); const cont = G.kind === 'end' && win; for (const f of view.pair) f.tipT = null;
  if (view.mode === 'play') { if (win && !D.swarm) G.rival.play('lose', 99) ; else if (!win) view.red = 1.5 } else { view.pair[1 - w].play('lose', 99); view.pair[w].play('win', 99) } setTimeout(() => audio.win(win || !!D.cfg.vs), 900);
  G.ot = setTimeout(() => { if (cont) return nextRun(); view.rune.forEach(u => { u.st = ''; u.r.hide() }); view.place('win', win || view.mode === 'play' && D.swarm && win ? G.hero : D.swarm ? G.hero : G.rival); view.who.play(win || !D.swarm ? 'win' : 'lose', 99); view.who.expr[1] = 1; result(win) }, cont ? 2600 : 2700);
}
const words = (n, h) => { $('ovK').style.display = ''; $('ovP').style.backgroundImage = face(n); $('ovSay').innerHTML = `<span class="who">${F(n)}:</span> ${h}` };
function result(win) {
  const D = G.D, S = D.stats, l = G.level; G.state = 'over'; const nt = S.cast ? Math.round(S.sum / S.cast * 100) : 0; $('ovF').innerHTML = D.swarm ? `<span><b>${S.pop}</b>blots burst</span><span><b>${nt}%</b>neatness</span><span><b>${S.hits}</b>touched you</span>` : `<span><b>${S.counter}</b>turned back</span><span><b>${S.rally}</b>longest rally</span><span><b>${nt}%</b>neatness</span>`; $('ovF').style.display = ''; $('ovSt').innerHTML = ''; $('ovK').style.display = 'none'; const nxt = (t, f) => { $('bNext').textContent = t; $('bNext').onclick = () => { audio.ui(); f() } }; $('bAgain').style.display = 'none'; $('bMap').textContent = 'Home';
  if (l && G.kind === 'story') {
    $('bMap').textContent = 'Map'; if (win) { const got = 1 | (D.mission && D.mission.done ? 2 : 0) | (D.S[0].hp > D.S[0].max / 2 ? 4 : 0), was = stars[l.id] || 0, t0 = total(); stars[l.id] = was | got; store.set('stars', stars); $('ovT').textContent = l.who ? F(l.who) + ' bows to you' : 'The Siyahi are gone'; $('ovSt').innerHTML = [1, 2, 4].map((b, i) => `<i class="star${got & b ? ' y' : ''}" style="animation-delay:${i * .22}s"></i>`).join(''); [1, 2, 4].forEach((b, i) => got & b && setTimeout(() => audio.star(i), 200 + i * 220)); let m = l.win[1]; const nw = WANDS.find(w => w.stars > t0 && w.stars <= total()); words(l.win[0], m + (nw ? `<br><b>New wand: ${nw.name}.</b> Find it under Wands.` : '')); const nx = LEVELS[l.id]; if (nx) nxt('Next night', () => intro(nx)); else nxt('Till sunrise', endless); $('bAgain').style.display = '' }
    else { $('ovT').textContent = l.who ? F(l.who) + ' wins this one' : 'The ink got through'; words('jugnu', advice(S, D)); nxt('Try again', retry) }
  } else if (G.kind === 'end') { const n = G.run.n, best = store.get('best', 0), rec = n > best; if (rec) store.set('best', n); $('ovT').textContent = n === 1 ? '1 rival beaten' : n + ' rivals beaten'; words('jugnu', rec ? 'Your longest night yet. Now eat something.' : `Your best is ${best}. The night comes round again tomorrow.`); nxt('Go again', endless) }
  else if (G.kind === 'net') { $('ovT').textContent = win ? 'You beat ' + G.friend.name : G.friend.name + ' wins'; nxt('Rematch', again) } else { $('ovT').textContent = (win ? 'Player 1' : 'Player 2') + ' wins'; nxt('Rematch', rematch); $('ovF').style.display = 'none' }
  show('over');
}
const retry = async () => { const l = G.level; await stage(l.place, l.who || 'jugnu'); startLevel() };
const advice = (S, D) => D.swarm ? 'Deal with the nearest blot first. The rune on its belly tells you what it is, and the strip at the top tells you what beats it.' : !S.cast ? 'You did not draw a single rune, child. Hold down, draw the shape in one go, and let go.' : S.counter < 3 ? 'You are throwing spells past each other. Wait for theirs, read the shape, and draw the one that beats it.' : S.sum / Math.max(1, S.cast) < .5 ? 'Bigger and slower, child. A neat rune hits nearly twice as hard.' : S.pward + S.wards < 2 ? 'When you cannot answer in time, tap for your ward. It costs you very little.' : 'So close. Breathe out. Go again.';

// ---------------------------------------------------------------- till sunrise: one rival after another
async function endless() { G.kind = 'end'; G.level = null; G.run = { n: 0, hp: 100, ord: [] }; await nextRun(true) }
async function nextRun(first) {
  const R = G.run; if (!first) { R.n++; R.hp = Math.min(100, G.D.S[0].hp + 35); audio.star(1) } if (!R.ord.length) R.ord = LEVELS.filter(l => l.who).map(l => l.who).sort(() => Math.random() - .5); const who = R.n < 2 ? ['bittu', 'barfi'][R.n] : R.ord.pop(), n = R.n, pl = Q.get('place') || PLACE_ORDER[Math.floor(n / 2) % 4], base = LEVELS.find(l => l.who === who).ai, hard = Math.min(1, n / 11);
  await stage(pl, who); G.kind = 'end'; const str = n < 1 ? base.str : [...base.str, 'fire', 'water ice', 'bolt', 'stone', 'vine']; fight({ me: perks(), hp0: R.hp, els: n < 1 ? FIRST : ELS, foe: { ...base, str, phase: 0, hp: 85 + n * 14, dmg: 6 + hard * 6, w: 1.6 - hard * .7, T: 2.4 - hard * .9, rest: 1.3 - hard * .4, ans: .2 + hard * .35 }, title: F(who), sub: 'Rival ' + (n + 1) });
}

// ---------------------------------------------------------------- a friend: two phones here, one keyboard, or a device each
const WHO = ['meher', 'bittu', 'barfi', 'jugnu', 'nath', 'rani', 'patthar', 'vanya', 'chhal', 'sannata', 'maun']; let meWho = store.get('who', 'meher'), otherWho = 'bittu', meName = store.get('name', '');
const LINK = (k, c) => location.origin + location.pathname + (Q.get('peer') ? '?peer=' + Q.get('peer') : '') + '#' + k + '-' + c;
async function qr(url) { try { if (!window.qrcode) await new Promise((a, b) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = a; s.onerror = b; document.head.append(s) }); const q = window.qrcode(0, 'M'); q.addData(url); q.make(); return `<div class="qr">${q.createSvgTag({ scalable: true, margin: 2 })}</div>` } catch (e) { return '' } }
const joinCard = (title, body, buttons) => { $('jnT').textContent = title; $('jnB').innerHTML = body; $('jnE').textContent = ''; const r = $('jnR'); r.innerHTML = ''; for (const [t, f, c] of buttons) { const b = el('button', 'btn ' + (c || ''), t); b.onclick = () => { audio.unlock(); audio.ui(); f(b) }; r.append(b) } show('join') };
const VS = { me: { hp: 100 }, vs: true, els: ELS };
const faces = (id, sel) => `<div class="pick" id="${id}">${WHO.map(w => `<button data-w="${w}" class="${w === sel ? 'on' : ''}" aria-label="${F(w)}"><span class="disc" style="pointer-events:none"><i style="background-image:${face(w)}"></i></span></button>`).join('')}</div>`;
const wirePick = (id, f) => { $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; audio.ui(); f(b.dataset.w); for (const o of $(id).children) o.classList.toggle('on', o === b) } };
function friend() {
  G.state = 'join'; const code = () => { keep(); typeCode('Join a friend', 'Type the code your friend sees.', netJoin, friend) }, btn = isTouch ? [['Make a room', () => { keep(); netHost() }], ['I have a code', code, 'line'], ['Back', home, 'line']] : [['A device each', () => { keep(); netHost() }], ['I have a code', code, 'line'], ['Two phones, this screen', () => { keep(); here('pads') }], ['One keyboard', () => { keep(); here('local') }, 'line'], ['Back', home, 'line']];
  joinCard('Duel a friend', `<p class="say" style="margin-bottom:10px">Choose your magician. Play on a device each${isTouch ? '' : ', or side by side on this screen'}.</p><input class="nm" id="nmI" maxlength="10" placeholder="Your name" aria-label="Your name" value="${meName.replace(/[^\w ]/g, '')}">${faces('whoI', meWho)}`, btn); wirePick('whoI', w => { meWho = w }); const keep = () => { meName = $('nmI').value.trim().slice(0, 10) || 'Friend'; store.set('name', meName); store.set('who', meWho) };
}
function here(kind) { joinCard('And the other magician?', faces('whoJ', otherWho), [['Next', () => kind === 'pads' ? bigRoom(rematch, friend, 2) : (G.kind = 'local', rematch())], ['Back', friend, 'line']]); wirePick('whoJ', w => { otherWho = w }); G.kind = kind }
async function rematch() { const k = G.kind === 'local' ? 'local' : 'pads', pl = Q.get('place') || pick1(PLACE_ORDER); await stage(pl, otherWho, meWho); G.kind = k; fight({ ...VS, view: 'side', names: k === 'pads' ? ['Phone 1', 'Phone 2'] : ['Player 1', 'Player 2'], title: 'Duel!', sub: k === 'local' ? 'Left: Q W E A S D runes, F ward, R magic.  Right: U I O J K L runes, Enter ward, P magic' : '' }) }
async function netHost() {
  const { host, newCode } = await import('./net.js?v=1'), c = Q.get('code') || newCode(); joinCard('Waiting for your friend', '<p class="say">Opening a room…</p>', [['Back', leave, 'line']]); let n; try { n = G.vs = await host('f' + c) } catch (e) { $('jnE').textContent = 'Could not open a room. Check the internet and try again.'; return }
  const u = LINK('vs', c); joinCard('Waiting for your friend', `<div class="qrw">${await qr(u)}<p class="say" style="margin:0">Send them the link, or tell them the code<br><b class="cd">${c}</b></p></div>`, [['Share link', async b => { try { if (navigator.share) await navigator.share({ title: 'Chhoo Mantar', text: 'I challenge you to a wand duel.', url: u }); else { await navigator.clipboard.writeText(u); b.textContent = 'Link copied' } } catch (e) { } }], ['Back', leave, 'line']]);
  n.on('hi', d => { if (G.friend && G.state === 'play') return; G.friend = clean(d); G.vsHost = true; const place = Q.get('place') || pick1(PLACE_ORDER); n.emit('go', { place, name: meName, who: meWho }); netStart(place) }); wireNet(n); n.onPeers(p => { if (!p.length && G.friend) gone() });
}
const clean = d => ({ name: String(d.name || 'Friend').replace(/[<>&"]/g, '').slice(0, 10), who: WHO.includes(d.who) ? d.who : 'bittu' });
async function netJoin(c) { const { join } = await import('./net.js?v=1'); if (!meName) meName = 'Friend'; joinCard('Joining', '<p class="say">Finding your friend…</p>', [['Back', leave, 'line']]); let n; try { n = G.vs = await join('f' + c) } catch (e) { $('jnE').textContent = e.code === 'no screen with that code' ? 'No room with that code. Check the letters.' : 'Could not connect. Try again.'; return } n.on('go', d => { G.friend = clean(d); G.vsHost = false; netStart(PLACES[d.place] ? d.place : 'baoli') }); n.onLost = gone; wireNet(n); n.emit('hi', { name: meName, who: meWho }) }
function wireNet(n) {
  const D = G.D, ok = () => G.kind === 'net' && D.S && D.state === 'fight', num = (v, a, b) => cl(+v || 0, a, b);
  // each side works out the spells for itself; whoever is hit says so
  n.on('c', d => { if (!ok() || !ELS.includes(d.el)) return; const lag = num(G.lat || .04, 0, .25), T = num(d.T, .5, 3); D.throwSpell(1, d.el, num(d.pw, 1, 50), T, num(d.q, 0, 1), num(d.ra, 0, 40), { p: Math.min(.3, lag / T) }); view.foeRune(1, '') });
  n.on('w', () => { if (ok()) { D.S[1].ward = .85; on.ward(1) } }); n.on('h', d => { if (ok()) D.verdict(num(d.hp, 0, 100), String(d.r)) }); n.on('su', () => { if (ok()) on.super(1, null) }); n.on('again', () => { if (G.vsHost) again() });
  n.on('pi', d => n.emit('po', d)); n.on('po', d => { const v = (performance.now() - d.t) / 2000; G.lat = G.lat == null ? v : G.lat * .7 + v * .3 }); clearInterval(G.pg); G.pg = setInterval(() => n.emit('pi', { t: performance.now() }), 1500);
}
async function netStart(place) { if (ctl === 'phone') ctl = 'mouse'; G.level = null; await stage(place, G.friend.who, meWho); G.kind = 'net'; fight({ ...VS, net: (t, d) => G.vs && G.vs.emit(t, d), names: [meName, G.friend.name], title: 'Duel!', sub: G.friend.name + ' is ready' }) }
function again() { if (!G.vs) return; if (G.vsHost) { const place = pick1(PLACE_ORDER); G.vs.emit('go', { place, name: meName, who: meWho }); netStart(place) } else { G.vs.emit('again', {}); $('bNext').textContent = 'Asking…' } }
const netOff = () => { clearInterval(G.pg); if (G.vs) { try { G.vs.leave() } catch (e) { } G.vs = null } G.friend = null; G.D.net = null };
function gone() { if (!G.friend) return; const n = G.friend.name; clearTimeout(G.ot); netOff(); G.D.state = 'idle'; G.state = 'join'; joinCard(n + ' left the duel', '<p class="say">You can open another room any time.</p>', [['Home', home]]) }
function leave() { G.paused = false; const story = G.kind === 'story'; netOff(); G.D.state = 'idle'; view.clear(); story ? openMap() : home() }
const pause = v => { if (G.state !== 'play') return; if (G.kind !== 'net') G.paused = v; guideLabel(); show(v ? 'pause' : null) };

// ---------------------------------------------------------------- wands and the rune book
const wandSvg = w => `<svg viewBox="0 0 220 110"><defs><radialGradient id="wg${w.id}"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="${w.gem}"/><stop offset="1" stop-color="${w.gem}" stop-opacity="0"/></radialGradient></defs><path d="M22 90C70 74 118 52 176 26" stroke="${w.wood}" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M22 90C40 84 56 78 74 70" stroke="${w.wood}" stroke-width="15" stroke-linecap="round" fill="none"/><path d="M24 86C70 70 118 48 174 24" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none"/><path d="M76 60L82 76M84 57L90 72" stroke="#e0aa48" stroke-width="4" stroke-linecap="round"/><circle cx="184" cy="22" r="32" fill="url(#wg${w.id})"/><path d="M184 11L193 22L184 33L175 22Z" fill="#fff"/></svg>`;
function rack() { G.state = 'rack'; show('rack'); const g = $('rackG'); g.innerHTML = ''; for (const p of WANDS) { const ok = total() >= p.stars, b = el('button', 'pd' + (wand === p ? ' on' : '') + (ok ? '' : ' lock'), wandSvg(p) + `<b>${p.name}</b>${ok ? p.note : `Needs ${p.stars} stars`}`); b.disabled = !ok; b.onclick = () => { wand = p; store.set('wand', p.id); audio.rune(.9); rack() }; g.append(b) } }
function book() { G.state = 'rack'; show('book'); $('bookG').innerHTML = ELS.map(e => `<div style="--c:${EL[e].col}">${moving(e)}<h3>${EL[e].name}</h3><p>${EL[e].en}. Draw ${EL[e].shape}: ${EL[e].how}.</p><small>Beats ${EL[EL[e].beats].en.toLowerCase()}. Loses to ${EL[COUNTER[e]].en.toLowerCase()}.</small></div>`).join('') }

// ---------------------------------------------------------------- phones as wands (this is the big screen)
async function bigRoom(ok, back, need = 1) {
  const { host, newCode } = await import('./net.js?v=1'); joinCard(need > 1 ? 'Two phones, two wands' : 'Use your phone as the wand', '<p class="say">Opening a room…</p>', [['Back', back, 'line']]); if (!G.big) { const c = G.code = Q.get('code') || newCode(); try { G.big = await host(c) } catch (e) { G.big = null; $('jnE').textContent = 'Could not open a room. Check the internet and try again.'; return } wireBig() }
  G.onPad = () => { if (G.nPad < need) { $('jnE').textContent = `${G.nPad} of ${need} phones ready`; return } G.onPad = null; ok() }; if (G.nPad >= need) return G.onPad(); const u = LINK('join', G.code); $('jnB').innerHTML = `<div class="qrw">${await qr(u)}<p class="say" style="margin:0">Point ${need > 1 ? 'each phone’s' : 'your phone’s'} camera at this square and open the link.<br><br>Or open Chhoo Mantar on the phone, tap <b>Use as wand</b> and type<br><b class="cd">${G.code}</b></p></div>`; $('jnE').textContent = '';
}
function wireBig() {
  const n = G.big; G.pads = []; G.nPad = 0; const who = id => G.kind === 'pads' ? G.pads.indexOf(id) : 0, ok = i => live() && i >= 0 && i < 2 && (ctl === 'phone' || G.kind === 'pads'), num = v => cl(+v || 0, -3, 3), K = () => view.mode === 'play' ? .62 : 1; n.on('pi', (d, id) => n.emit('po', d, id));
  n.onPeers(p => { const ids = p.map(x => x.id); G.pads = G.pads.filter(i => ids.includes(i)); G.nPad = G.pads.length; if (!G.nPad && ctl === 'phone' && G.state === 'play') hint('The phone left. Open the link again to reconnect', 6000) });
  n.on('ready', (d, id) => { if (!G.pads.includes(id)) G.pads.push(id); G.nPad = G.pads.length; audio.star(1); if (G.onPad) G.onPad() });
  n.on('d', (d, id) => { const i = who(id); if (ok(i)) pen.down(i, 0, 0) }); n.on('m', (d, id) => { const i = who(id); if (ok(i)) pen.move(i, num(d.x) * K(), num(d.y) * K()) });
  n.on('u', (d, id) => { const i = who(id); if (!ok(i)) return; if (d.tap) { pen.up(i, true); ward(i) } else pen.up(i, false, { el: ELS.includes(d.el) ? d.el : '', q: cl(+d.q || 0) }) }); n.on('su', (d, id) => { const i = who(id); if (ok(i)) superOf(i) }); n.on('ps', (d, id) => { const i = who(id); if (ok(i)) G.D.push(i, cl(+d.v || 0, 0, 1.5) * .16) });
}
function typeCode(title, text, go, back) { joinCard(title, `<p class="say">${text}</p><p style="margin-bottom:12px"><input class="code" id="codeI" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code"></p>`, [['Join', () => { const c = $('codeI').value.trim().toUpperCase(); if (c.length === 4) go(c); else $('jnE').textContent = 'The code has 4 letters.' }], ['Back', back, 'line']]); $('codeI').focus() }
async function bePad(c) { G.state = 'pad'; show('pad'); const { startPad } = await import('./pad.js?v=1'); G.pad = await startPad(c, why => { typeCode('Phone as wand', 'Type the code on the big screen.', bePad, home); $('jnE').textContent = why === 'no screen with that code' ? 'No screen with that code. Check the letters.' : 'Could not connect. Try again.' }) }

// ---------------------------------------------------------------- camera
async function camera(ok, back) {
  show('camS'); const { makeWebcam } = await import('./webcam.js?v=1'); const c = G.cam = G.cam || makeWebcam(), box = $('cmP'), H = c.hand; box.innerHTML = ''; c.preview.style.cssText = 'width:100%;max-width:320px;display:block'; box.append(c.preview); const msg = t => { $('cmS').textContent = t }; msg('Stand where the camera sees you from the waist up.'); $('bCamGo').disabled = true; $('bCamGo').style.opacity = .5; let test = null; const K = .62;
  H.onDown = (x, y) => { if (G.scr === 'camS') { test = [[x, y]]; return } pen.down(0, x * K, y * K) }; H.onMove = (x, y) => { if (test) { test.push([x, y]); return } pen.move(0, x * K, y * K) }; H.onUp = () => { if (test) { const r = read(test); test = null; if (G.scr === 'camS') { msg(r.el ? `${EL[r.el].en}! That works.` : 'I could not read that. Draw bigger, then lower your left hand.'); if (r.el) audio.rune(r.q) } return } pen.up(0) }; H.onWard = () => ward(0); H.onSuper = () => superOf(0);
  $('bCamX').onclick = () => { camOff(); back() }; $('bCamGo').onclick = () => { audio.ui(); $('camDock').innerHTML = ''; c.preview.style.cssText = ''; $('camDock').append(c.preview); $('camDock').style.display = 'block'; ok() };
  try { await c.start(msg) } catch (e) { msg(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site and try again.' : e.message === 'no camera' ? 'No camera found on this device.' : 'The camera did not start. Close other apps that use it and try again.'); return }
  msg('Raise your left hand to light the wand. Draw with your right hand. Lower the left to cast. Palms together is your ward, both hands high is Chhoo Mantar. Try one now.'); $('bCamGo').disabled = false; $('bCamGo').style.opacity = 1;
}

// ---------------------------------------------------------------- buttons
const waveLabel = () => { $('waveB').textContent = 'Wave the phone: ' + (ctrl.wave ? 'on' : 'off') }, guideLabel = () => { $('bGuide').textContent = 'Rune hints: ' + (guiding() ? 'on' : 'off') };
$('waveB').onclick = async () => { audio.ui(); const v = !ctrl.wave; if (!(await ctrl.setWave(v))) hint('Motion is blocked for this site'); else hint(v ? 'Hold your thumb down and move the phone like a wand' : 'Draw with a finger'); ctl = ctrl.wave ? 'wave' : 'touch'; waveLabel() };
if (isTouch) $('bBig').textContent = 'Use as wand for a big screen'; else $('bJad').innerHTML += '<small>Enter</small>';
tap('bStory', openMap); tap('bVs', friend); tap('bEnd', endless); tap('bRack', rack); tap('bBook', book); tap('bBig', () => isTouch ? typeCode('Phone as wand', 'On a laptop or TV, open Chhoo Mantar and choose <b>Play here, phone as wand</b>. Then type its code here.', bePad, home) : bigRoom(() => { ctl = 'phone'; openMap() }, home));
document.querySelectorAll('[data-home]').forEach(b => { b.onclick = () => { audio.ui(); home() } }); tap('bGo', startLevel); tap('bBack', openMap); tap('bAgain', retry); tap('bMap', leave); tap('bPause', () => pause(true)); tap('bRes', () => pause(false)); tap('bQuit', leave); $('bJad').onclick = () => superOf(0); tap('bGuide', () => { guide = !guiding(); store.set('guide', guide); guideLabel() });
const snd = () => { $('sndW').style.display = audio.on ? '' : 'none'; $('bSnd2').textContent = 'Sound: ' + (audio.on ? 'on' : 'off') }; for (const b of ['bSnd', 'bSnd2']) tap(b, () => { audio.on = !audio.on; snd() }); snd();
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP' && !two()) { if (G.scr === 'pause') pause(false); else if (!G.scr) pause(true) } if (e.code === 'Enter' && G.scr === 'how') { e.preventDefault(); $('bHow').click() } });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play' && !Q.get('auto')) pause(true) });

// ---------------------------------------------------------------- loop
let last = 0; function step(rdt) {
  const D = G.D; if (!D) return; let dt = rdt; if (G.paused || G.scr === 'how') dt = 0; else { if (G.slowT > 0) { G.slowT -= rdt; if (G.slowT <= 0) G.slow = 1 } if (G.stop > 0) { G.stop -= rdt; dt = 0 } else dt = rdt * G.slow }
  if (dt > 0 && D.S) { if (G.kind === 'demo') { autopilot(D, 0, .8, dt); for (const a of D.S) { a.hp = 9999; if (a.jadu > .9) a.jadu = 0 } } else if (G.autoP) { const c = D.cast; if (!G.ink[0]) autopilot(D, 0, G.autoP, dt); if (D.cfg.vs && !D.net) autopilot(D, 1, G.autoP, dt) } const n = Math.ceil(dt / .02); for (let i = 0; i < n; i++) D.update(dt / n) }
  if (D.S && D.lock && live()) { audio.grind(D.lock.x * .5 + .5); if (Math.random() < .2) feel(0, .3); if (G.cam && ctl === 'cam') D.push(0, cl(G.cam.hand.fast * .012, 0, .12)) }
  // the rival's rune, drawn stroke by stroke by their own hand
  if (D.S && !D.cfg?.vs && !D.cfg?.waves && (G.state === 'play' || G.state === 'home')) { const d = D.draw; if (d) view.foeRune(1, d.el, d.t / d.w, d.lie || '', d.hide); else if (!D.lock) view.foeRune(1, '') }
  const vd = D.sup || D.freeze ? dt * .22 : dt; view.frame(vd, D.S ? D : null, G.paused ? 0 : D.sup || D.freeze ? rdt : rdt); if (G.state === 'play') hud(); else view.guideEl = '';
}
G.step = (n = 1, dt = 1 / 60, draw = true) => { const r = view.r.render; for (let i = 0; i < n; i++) { view.r.render = i < n - 1 || !draw ? () => { } : r; step(dt) } view.r.render = r };
G.api = { intro, startLevel, fight, openMap, home, stage, endless, rack, book, LEVELS, store, pen, throwRune, pickCtl, setCtl: v => { ctl = v }, bePad, netJoin, here, rematch, result, ward, superOf, setGuide: v => { guide = v } };
function loop(t) { requestAnimationFrame(loop); const ms = t - last; last = t; if (Q.has('stop') || ['map', 'rack', 'book'].includes(G.scr) || G.state === 'pad') return; view.pace(ms); step(Math.min(.05, ms / 1000)) }

(async () => {
  const h = location.hash.match(/^#(join|vs)-([a-z]{4})$/i); if (h && h[1].toLowerCase() === 'join') { loading(false); bePad(h[2].toUpperCase()); requestAnimationFrame(loop); window.done = true; return }
  try { if (h) { loading(false); await netJoin(h[2].toUpperCase()) } else if (Q.get('level')) { await intro(LEVELS[Q.get('level') - 1]); if (Q.has('go')) startLevel() } else await home() } catch (e) { console.error(e); loading(true, 'Something did not load. Check the internet and reload.'); return }
  requestAnimationFrame(loop); window.done = true;
})();
