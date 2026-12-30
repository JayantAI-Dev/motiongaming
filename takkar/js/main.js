// Takkar: screens, the story map, the races, split screen, the garage, and phones as handlebars.
import { Gfx, AIR, isTouch, base } from './gfx.js?v=2';
import { Line, cl } from './line.js?v=2';
import { Land } from './land.js?v=2';
import { World } from './world.js?v=2';
import { Fx } from './fx.js?v=2';
import { Race, BIKES, WEAPONS } from './race.js?v=2';
import { Show } from './show.js?v=2';
import { createInput } from './input.js?v=2';
import { audio } from './audio.js?v=2';
import { buzz } from './motion.js?v=2';
import { PLACES, LEVELS, LONG, longHaul, FACES } from './levels.js?v=2';
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search);
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e };
const store = {
  get(k, d) { try { const v = localStorage.getItem('tk-' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } },
  set(k, v) { if (Q.get('auto') || Q.get('all')) return; try { localStorage.setItem('tk-' + k, JSON.stringify(v)) } catch (e) { } },
};
const stars = store.get('stars', {}); if (Q.get('all')) for (const l of LEVELS) stars[l.id] = 7;
const bits = v => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1), total = () => LEVELS.reduce((s, l) => s + bits(stars[l.id] || 0), 0), open = l => l.id === 1 || !!(stars[l.id - 1] & 1), MAXS = LEVELS.length * 3, wins = () => LEVELS.filter(l => stars[l.id] & 1).length;
const UPS = [{ n: 'Engine', d: 'Faster, and quicker off the line' }, { n: 'Tyres', d: 'Turns sharper, slides less' }, { n: 'Guard', d: 'Punches and crashes hurt less' }], COST = [300, 700, 1400];
let purse = Q.get('all') ? 9000 : store.get('purse', 0); const own = store.get('own', [0]), ups = store.get('ups', {}), lost = store.get('lost', {}), upOf = b => ups[b] || (ups[b] = [0, 0, 0]), can = b => b.id === 3 ? !!(stars[12] & 1) : own.includes(b.id);
let bike = store.get('bike', 0); if (!can(BIKES[bike])) bike = 0; const rs = n => '₹' + Math.round(n).toLocaleString('en-IN'), nth = n => n + (['th', 'st', 'nd', 'rd'][n] || 'th'), wrap = f => (...a) => { audio.unlock(); audio.ui(); return f(...a) };
let ctl = isTouch ? 'touch' : 'keys';   // touch | keys | phone | cam
const G = window.__tk = { state: 'load', scr: '', kind: 'demo', stars, speed: 1, pads: new Map(), slow: 0, stop: 0 }; if (isTouch) document.body.classList.add('touch');
const g = new Gfx($('gl'), Q.get('q') ? +Q.get('q') : isTouch ? 1 : 2); if (Q.has('fixres')) g.fixed = true;
const fx = new Fx(g); G.g = g; G.fx = fx; addEventListener('resize', () => { g.size(); drawMapSoon(); placeHud(); orbit() });

// ---------------------------------------------------------------- screens
const SCR = ['home', 'map', 'intro', 'over', 'pause', 'shed', 'join', 'camS', 'pad'], TIPS = ['Traffic keeps left. What is on the right is coming at you', 'A kick does little harm, unless a lorry is on the other side', 'Hit someone as they swing and their weapon is yours', 'Close passes fill Josh, and Josh is turbo', 'Fallen riders run back to their bikes. Tap HIT to run faster', 'Cows will not move. Goats will, all at once', 'A stopped bike is an arrested bike', 'Full speed over a hump and you fly'];
const show = id => { for (const s of SCR) $(s).classList.toggle('on', s === id); $('hud').classList.toggle('on', G.state === 'play' && (!id || id === 'pause')); G.scr = id };
const loading = (on, t) => { $('loadT').textContent = t || TIPS[Math.floor(Math.random() * TIPS.length)]; $('load').classList.toggle('off', !on) };
const tap = (id, f) => { $(id).onclick = wrap(f) };
const starRow = v => '<span class="s">' + [1, 2, 4].map(b => `<i class="star${v & b ? ' y' : ''}"></i>`).join('') + '</span>', FP = { golu: 'gunda', toto: 'gunda', shera: 'gunda', chintu: 'gunda', bijli: 'chhori', pataka: 'chhori', laila: 'chhori' }, FC = { golu: '#d8a020', toto: '#2a62b0', shera: '#7a2a1a', chintu: '#3a9048', bijli: '#c9ae00', pataka: '#c4204a', laila: '#4a2070', rudra: '#b01818', zoya: '#c68a00', mamu: '#7a6a4a', damini: '#1a3a8a' };
const face = (e, n) => { e.style.backgroundImage = `url(img/p-${FP[n] || n}.webp)`; e.style.setProperty('--c', FC[n]) };
addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());
let hintT;
const call = (t, s = '', c = '') => { const e = $('call'); e.innerHTML = t + (s ? `<small>${s}</small>` : ''); e.className = c; void e.offsetWidth; e.classList.add('go') };
const hint = (t, ms = 3000) => { const h = $('hint'); clearTimeout(hintT); if (!t) return h.classList.remove('on'); h.textContent = t; h.classList.add('on'); if (ms) hintT = setTimeout(() => h.classList.remove('on'), ms) };
const once = (k, t, ms = 4200) => { if (G.coach) return; const s = store.get('seen', {}); if (s[k]) return; s[k] = 1; store.set('seen', s); hint(t, ms) };
const pop = t => { const e = el('span', '', t), P = $('pops'); if (P.children.length > 1) P.firstChild.remove(); P.append(e); setTimeout(() => e.remove(), 1000) };

// ---------------------------------------------------------------- laying the road
let busy = null;
async function stage(pl) { if (busy) await busy; if (G.place === pl && G.world) return; loading(true); await new Promise(r => setTimeout(r, 40)); busy = build(pl).finally(() => { busy = null }); await busy }
async function build(pl) {
  await Promise.all([document.fonts.load('40px Bungee'), document.fonts.load('40px Modak', 'टक्कर'), document.fonts.load('700 20px Mukta')]).catch(() => { });
  drop(); if (G.world) { G.world.free(); G.land.free(); G.world = G.land = null } const P = PLACES[pl]; await g.setPlace(P); const line = G.line = new Line(await (await fetch(`${base}img/line-${P.land}.bin?v=2`)).arrayBuffer()); g.mistY = line.floor;
  G.land = await new Land(g, P, line).build(); G.world = await new World(g, P, line, G.land).build(); fx.setPlace(P); G.place = pl;
}
function drop() { if (G.show) { G.show.free(); G.show = G.race = null } fx.clear() }
// who rides: look, [jacket, trim, paint, second paint, helmet], scarf
const TEAM = [{ look: 'zoya', c: ['#ffffff', '#f0c020', '#9a1f1a', '#f0d9a0', '#f0e6d0'], scarf: '#e8b020', col: '#f7c21a' }, { look: 'gunda', c: ['#2a7ad0', '#f0f0f0', '#2a7ad0', '#f0f0f0', '#2a7ad0'], col: '#4aa0f0' }, { look: 'chhori', c: ['#2a9a5a', '#f0e8c0', '#2a9a5a', '#f0e8c0', '#2a9a5a'], col: '#3ac070' }, { look: 'rudra', c: ['#ffffff', '#e0682a', '#e0682a', '#1a1a1e', '#e0682a'], col: '#ff8038' }], PAINT = [['#9a1f1a', '#f0d9a0'], ['#e0a010', '#1c1c20'], ['#1f5a9a', '#f0f0ea'], ['#17181c', '#f2b01e']];
async function fresh(l, players, { demo = 0, ride = bike } = {}) {
  const tk = G.tk = {}, P = PLACES[l.place], W = players || [{ name: 'Zoya', bike: ride, up: upOf(ride), t: 0 }]; drop(); G.world.dropGates(); await G.world.gate(l.a + 4, 'TAKKAR  ·  ' + l.name, P.bg, demo ? 0 : undefined); await G.world.gate(l.b, 'FINISH', '#c4261a'); if (G.tk !== tk) return null;
  const ease = { keys: .15, touch: .35, phone: .35, cam: .75 }[ctl] + (l.id === 1 ? .15 : 0), race = new Race(G.line, l, W.map(p => ({ name: p.name, bike: p.bike, up: p.up, ease: p.pad ? .35 : ease, help: players ? 1 : ctl === 'phone' ? .6 : 0, col: TEAM[p.t].col })), P, { seed: demo ? 5 : Date.now() % 1e6, easy: players ? 1 : demo ? 0 : Math.min(2, Math.max(0, lost[l.id] || 0)) });
  const s = await new Show(g, G.line, G.land, G.world, fx, race, P).build(W.map(p => { const T = TEAM[p.t], c = [...T.c]; if (!players) [c[2], c[3]] = PAINT[p.bike]; return { look: T.look, c, scarf: T.scarf } })); if (G.tk !== tk) { s.free(); return null }
  G.race = race; G.show = s; G.L = l; G.slow = G.stop = 0; G.coach = null; G.met = {}; s.look = demo ? 'film' : store.get('look', 'chase'); s.free_ = !!demo; race.on = (n, d) => { s.ev(n, d); if (on[n] && G.state === 'play') on[n](d) }; race.H().forEach((r, i) => { r.pad = W[i].pad; r.col = TEAM[W[i].t].col }); if (demo || Q.get('auto')) race.H().forEach(r => { r.auto = +Q.get('auto') || .93; r.punch = 2.5 }); s.update(1 / 60); return race;
}

// ---------------------------------------------------------------- what the race tells us
const live = () => G.state === 'play' && !G.paused, solo = () => !G.multi, me = () => G.race.first, pads = (t, d, to) => { if (G.big) G.big.emit(t, d, to) };
const rb = (r, ms) => { if (!r || !r.human) return; if (r.pad) pads('bz', { v: ms }, r.pad.id); else if (ctl === 'touch' && solo()) buzz(ms) };
const KEY = { hit: { touch: 'HIT', keys: 'Space', phone: 'HIT', cam: 'one hand up' }, kick: { touch: 'KICK', keys: 'X', phone: 'KICK', cam: 'both hands up' }, turbo: { touch: 'TURBO', keys: 'Shift', phone: 'TURBO' } }, key = k => KEY[k][ctl], doit = k => ctl === 'cam' ? `put ${key(k)}` : `press ${key(k)}`;
const vcall = (r, t) => { const v = r.human && $('vs').children[r.human - 1]; if (!v) return; const e = v.querySelector('em'); e.textContent = t; clearTimeout(e.t); e.t = setTimeout(() => { e.textContent = '' }, 1300) };
const say = (r, t, s, c) => solo() ? call(t, s, c) : vcall(r, t), PICK = { chai: 'Hot chai: you feel better', tool: 'Spanner: bike mended', josh: 'Josh!' }, OUCH = { cow: ['You hit a cow', 'She did not notice'], camel: ['You hit a camel', 'It is judging you'], car: ['Crash!'], wall: ['Into the wall!'], beaten: ['Knocked off!'] };
const on = {
  beep: d => { audio.count(d.n); call(String(d.n), '', 'num') }, go: () => { audio.count(0); call('Go!', '', 'num'); pads('go', {}) },
  swing: d => { if (d.r.human || Math.abs(d.r.s - me().s) < 14) audio.swing(d.w) },
  hit: d => { const mine = d.r.human || d.o.human; if (!mine && Math.abs(d.r.s - me().s) > 25) return; audio.hit(d.k, d.w, d.dmg > 20); rb(d.r, 25); rb(d.o, 70); if (solo() && d.r.human) { G.stop = d.dmg > 20 ? .07 : .045; if (d.k === 'kick') G.kicked = 1 } if (solo() && d.o.human) { $('flash').style.transition = 'none'; $('flash').style.opacity = .8; requestAnimationFrame(() => { $('flash').style.transition = 'opacity .6s'; $('flash').style.opacity = 0 }) } },
  snatch: d => { audio.snatch(); rb(d.r, 60); say(d.r, `${WEAPONS[d.w].name} is yours!`, `Snatched from ${d.o.name}`) }, broke: d => { if (d.r.human) { audio.broke(); if (solo()) hint(`The ${WEAPONS[d.w].name.toLowerCase()} is finished`, 1600) } },
  ko: d => { if (!d.by.human) return; audio.star(1); rb(d.by, 90); if (solo()) { call(d.r.cop ? 'Sorry, madam!' : `${d.r.name} is off!`, `+${rs(d.m)}${d.why === 'car' ? ', and traffic says hello' : ''}`); G.slow = .55 } else vcall(d.by, `${d.r.name} is off!`) },
  crash: d => { if (Math.abs(d.r.s - me().s) < 80 || d.r.human) audio.crash(); if (!d.r.human) return; rb(d.r, 280); const o = OUCH[d.why] || OUCH.car; say(d.r, o[0], d.r.wreck ? 'The bike is finished' : o[1] || (ctl === 'cam' ? 'You run back to the bike' : `Tap ${key('hit')} to run faster`)); if (solo()) G.slow = .3 },
  near: d => { audio.close(); rb(d.r, 20); if (solo()) pop(`Close! +${rs(d.m)}`); else vcall(d.r, 'Close!') }, scrape: d => { if (d.r.human) { audio.scrape(); rb(d.r, 50) } }, rub: d => { if (d.a.human || d.b.human) audio.scrape() },
  land: d => { if (d.r.human) { audio.land(d.t); rb(d.r, 60) } }, jump: d => { if (d.r.human && solo()) pop(`${d.t.toFixed(1)} s in the air +${rs(d.m)}`) },
  pick: d => { if (!d.r.human) return; audio.pick(); rb(d.r, 35); say(d.r, WEAPONS[d.k] ? WEAPONS[d.k].name + '!' : PICK[d.k]) }, turbo: d => { if (d.r.human) { audio.turbo(); rb(d.r, 60) } }, up: d => { if (d.r.human && solo() && !G.coach) hint('Back on the road', 1200) },
  cop: d => { if (solo()) call(d.r.name === 'Constable' ? 'Police!' : 'Inspector Damini!', 'Do not stop near her'); rb(me(), 120) }, lost: d => { if (d.h.human) { audio.star(2); say(d.h, 'You lost the police!') } }, bust: d => { audio.no(); rb(d.r, 300); say(d.r, 'Arrested!') },
  honk: d => audio.honk(d.c.k), animal: d => { if (d.r.human) audio.moo(d.k) },
  fin: d => { if (!d.r.human) return; audio.roar(.6, 3); rb(d.r, 150); if (!G.race.won) say(d.r, nth(d.r.place) + '!', 'Finish') }, won: () => { audio.roar(.6, 3); if (solo()) { G.slow = 1.1; setTimeout(() => G.state === 'play' && call(G.L.mode === 'hunt' ? 'Got it!' : 'That is enough!'), 700) } }, end: () => finish(),
};

// first race, one lesson at a time: [what to do, when it is learnt]
const LESSONS = () => [
  [ctl === 'cam' ? 'Hold two fists out like a handlebar and turn them. The bike pulls by itself' : ctl === 'keys' ? 'Steer with the left and right arrows. The bike pulls by itself' : input.tilt && ctl === 'touch' ? 'Turn the phone like a handlebar. The bike pulls by itself' : 'Slide your left thumb to steer. The bike pulls by itself', (r, t) => t > 5],
  ['Traffic keeps left. What is on the right is coming at you', (r, t) => t > 4.5],
  [`Ride up beside a rider, then ${doit('hit')}`, r => r.hits > 0], [`Now ${doit('kick')} to shove them away. Into a car is best`, (r, t) => G.kicked || t > 14],
  [ctl === 'cam' ? 'Close passes and hits fill Josh. When it is full, turbo fires by itself' : `Hits and close passes fill Josh. Hold ${key('turbo')} on a straight`, (r, t) => r.turbo || t > 9],
];
function coach(dt) { const c = G.coach, r = me(); if (!c || G.race.state !== 'go') return; const L = c.l[c.i]; if (!L || r.fin) { hint(''); G.coach = null; return } if (!c.on) { c.on = 1; c.t = 0; hint(L[0], 0) } c.t += dt; if (L[1](r, c.t) && c.t > 1.2) { c.i++; c.on = 0; audio.star(0) } }

// ---------------------------------------------------------------- one frame
const LOOKS = ['chase', 'far', 'eyes'], LN = { chase: 'behind', far: 'far', eyes: 'rider' }, lookN = () => { $('bLook').textContent = 'Camera: ' + LN[store.get('look', 'chase')] };
function nextLook() { const s = G.show; if (!s || G.state !== 'play') return; s.look = LOOKS[(LOOKS.indexOf(s.look) + 1) % 3]; store.set('look', s.look); $('bLook').textContent = 'Camera: ' + LN[s.look] }
const input = createInput({ live: () => live() && !G.scr, look: nextLook, stick: $('stZ'), knob: $('stk'), hit: $('bH'), kick: $('bK'), brake: $('bR'), turbo: $('bT') }); G.input = input;
function control() {
  const R = G.race; for (const r of R.H()) {
    if (r.auto) continue; const I = r.in; let p = r.pad; if (!p) { input.read(I); if (I.hit) R.act(r, 'hit'); if (I.kick) R.act(r, 'kick'); if (!solo()) continue; if (ctl === 'phone') p = [...G.pads.values()][0] }
    if (p) { const ok = performance.now() - p.seen < 2500; if (r.pad || !I.steer) I.steer = ok ? p.s : 0; I.brake = Math.max(r.pad ? 0 : I.brake, ok && p.b ? 1 : 0); I.gas = I.brake ? 0 : 1; I.turbo = ok && p.t || !r.pad && I.turbo ? 1 : 0; for (const k of ['hit', 'kick']) if (p[k]) { p[k] = 0; R.act(r, k) } }
    // empty hands: one up hits, both up kick, and turbo fires by itself when Josh is full
    else if (ctl === 'cam' && G.camr && G.camr.live()) { if (!I.steer) I.steer = G.camr.hand.steer; if (G.camH) { R.act(r, 'hit'); G.camH = 0 } if (G.camK) { R.act(r, 'kick'); G.camK = 0 } if (r.josh > 95) G.camT = 1; if (r.josh < 2) G.camT = 0; I.turbo = G.camT ? 1 : 0 }
  }
}
let hudT = 0;
function step(dt, dr = true) {
  const R = G.race, S = G.show; if (!R || !S) return;
  if (!G.paused && !S.orbit) {
    let k = 1; if (G.stop > 0) { G.stop -= dt; k = .08 } else if (G.slow > 0) { G.slow -= dt; k = .35 } const d = dt * k; AIR.uT.value += d; if (G.state === 'play') control(); const n = Math.max(1, Math.min(4, Math.ceil(d * 70))); for (let i = 0; i < n; i++) R.step(d / n);
    if (G.kind === 'demo' && (R.state === 'end' || me().state === 'gone')) { redo(); return } S.update(d); G.dt = d; if (live()) { coach(dt); noise(dt) } else audio.quiet();
  } else { AIR.uT.value += dt; G.dt = S.orbit ? dt : 0; if (S.orbit) { S.update(dt) } audio.quiet() }
  if (dr) draw(); else for (let i = 0; i < g.n; i++) S.view(i, G.dt || 0); if (G.state === 'play') { hudT += dt; hud() }
}
const film = () => { const t = innerWidth < innerHeight; if (G.show) G.show.film = t ? G.state === 'home' ? [0, .13] : [0, -.17] : [.27, .06] };
function draw() { if (G.kind === 'demo') film(); for (let i = 0; i < g.n; i++) { G.show.view(i, G.dt || 0); if (g.n > 1) { fx.flush(); g.cam.updateProjectionMatrix() } g.render(i) } }
G.step = (n = 1, dt = 1 / 60, d = true) => { for (let i = 0; i < n; i++) step(dt, d && i === n - 1) };
let copV = 0, waveT = 0;
function noise(dt) {
  const R = G.race, r = me(), ride = r.state === 'ride', c = R.riders.filter(c => c.cop && !c.park && c.state === 'ride').reduce((m, c) => Math.min(m, Math.abs(c.s - r.s)), 1e9); copV = R.state === 'end' ? 0 : cl(1.15 - c / 110, 0, 1); audio.engine(ride ? r.v : 0, ride ? r.in.gas : 0, r.turbo, r.bike.kind === 'sport'); audio.siren(copV); audio.heat(copV > .3 || r.s > R.b - 700 ? 1 : 0);
  if (r.s > R.b - 160 && !r.cheer) { r.cheer = 1; audio.roar(.5, 4) } if (ride && Math.abs(r.d) > 5.4 && !r.air && (waveT -= dt * r.v) < 0) { waveT = 7; audio.land(.05) }
}
let redoing = 0; async function redo() { if (redoing) return; redoing = 1; try { await demo(G.L) } finally { redoing = 0 } }

// ---------------------------------------------------------------- what you see while riding
const AIM = l => l.mode === 'hunt' ? `Knock ${FACES[(l.rivals.find(r => r.flee) || {}).id]} off before the finish` : l.mode === 'escape' ? 'Reach the finish, uncaught' : l.mode === 'boss' ? `Beat ${FACES[l.rivals.find(r => r.boss).id]}: finish first, or ${l.downs} knock-offs` : l.need === 1 ? 'Finish first' : `Finish in the top ${l.need}`;
function hudStart() {
  const R = G.race, L = G.L; document.body.classList.remove('done'); document.body.classList.toggle('multi', !!G.multi); $('pops').innerHTML = ''; $('call').className = ''; hint(''); $('cash').textContent = rs(0); G.gd = {}; $('vs').innerHTML = ''; ['m0', 'm1', 'm2'].forEach((k, i) => { const t = [AIM(L), L.mis && L.mis.t, L.mis2 && L.mis2.t][i], e = $(k); e.className = 'ms'; e.style.display = t ? '' : 'none'; e.textContent = t || '' });
  const S = $('strip'); S.innerHTML = ''; G.dots = R.riders.map(r => { const i = el('i', r.human ? 'me' : r.cop ? 'cop' : ''); i.style.setProperty('--c', r.human ? TEAM[0].col : r.cop ? '#2a5aff' : FC[r.id]); S.append(i); return [r, i] });
  if (G.multi) R.H().forEach(r => { const v = el('div', 'v', '<b></b><span></span><em></em><u class="hh"><i></i></u><u class="hh j"><i></i></u>'); v.querySelector('span').textContent = r.name; v.style.setProperty('--c', r.col); $('vs').append(v) }); placeHud(); tiltLabel();
}
function placeHud() { if (!G.multi) return; const k = innerWidth / g.CW; [...$('vs').children].forEach((v, i) => { const [x, y, w, h] = g.rect(i); v.style.left = x * k + 'px'; v.style.top = innerHeight - (y + h) * k + 'px'; v.style.width = w * k + 'px'; v.style.height = h * k + 'px' }) }
const set = (e, t) => { if (e.textContent !== t) e.textContent = t }, posH = r => { const p = nth(r.place || 1); return `${p.slice(0, -2)}<small>${p.slice(-2)}</small>` };
function hud() {
  if (hudT < .04) return; hudT = 0; const R = G.race, r = me(), L = G.L; if (G.multi) { R.H().forEach((r, i) => { const v = $('vs').children[i]; v.firstChild.innerHTML = r.state === 'gone' ? 'Out' : posH(r); const [a, b] = v.querySelectorAll('.hh i'); a.style.width = r.hp + '%'; b.style.width = r.josh + '%'; if (r.pad) sendHud(r) }); return }
  if (G.lp !== r.place) { const up = r.place < G.lp && R.state === 'go'; G.lp = r.place; $('pos').innerHTML = posH(r); if (up) { $('pos').className = ''; void $('pos').offsetWidth; $('pos').className = 'rise' } } set($('spN'), String(Math.round(r.v * 3.6))); set($('cash'), rs(r.money));
  $('joB').style.width = r.josh + '%'; const hot = r.josh > 45 && !r.turbo; $('spd').classList.toggle('hot', hot || !!r.turbo); $('bT').classList.toggle('hot', hot); for (const [k, v] of [['hZ', r.hp], ['hB', r.bk]]) { $(k).querySelector('i').style.width = v + '%'; $(k).classList.toggle('lo', v < 28) }
  const W = r.weapon; $('wpn').classList.toggle('on', !!W); if (W && G.lw !== W + r.uses) { G.lw = W + r.uses; $('wpN').textContent = WEAPONS[W].name; $('wpU').innerHTML = '<i></i>'.repeat(r.uses); $('bH').textContent = W === 'bat' ? 'Bat' : WEAPONS[W].name; $('bH').style.fontSize = W === 'chappal' ? '16px' : '' } else if (!W && G.lw) { G.lw = null; $('bH').textContent = 'Hit'; $('bH').style.fontSize = '' }
  for (const [q, i] of G.dots) { const vis = !q.cop || !q.park && q.state !== 'gone'; i.style.display = vis ? '' : 'none'; i.style.left = cl((q.s - R.a) / (R.b - R.a), 0, 1) * 100 + '%' }
  let f = null, m = 18; for (const q of R.riders) if (!q.human && !q.park && q.state !== 'gone' && !q.fin) { const d = Math.abs(q.s - r.s) - (q.flee || q.boss ? 40 : 0); if (d < m) { m = d; f = q } } $('foe').classList.toggle('on', !!f && R.state === 'go'); if (f) { set($('foN'), f.name + (f.boss && L.downs ? ` ${f.downs || 0}/${L.downs}` : '')); $('foH').style.width = f.hp + '%'; $('foe').style.setProperty('--c', f.cop ? '#2a5aff' : FC[f.id]); if (!G.met[f.id]) G.met[f.id] = R.t; set($('foS'), f.foe && R.t - G.met[f.id] < 3.2 ? f.foe.say : '') }
  $('cop').style.opacity = copV > .2 ? (Math.sin(R.t * 11) * .5 + .5) * copV : 0; $('bust').classList.toggle('on', r.bust > .03); $('buB').style.width = r.bust * 100 + '%'; if (r.bust > .2) once('bust', 'She is arresting you! Get back on the bike and go', 3000); if (r.weapon) once('wpn', `You have a weapon. ${ctl === 'cam' ? 'One hand up' : key('hit')} swings it, on whichever side they ride`, 4200);
  const H = R.herds.find(h => h.s > r.s && h.s < r.s + 210 && !h.told); if (H && R.state === 'go') { H.told = 1; audio.moo(H.k); hint({ cow: 'Cows on the road ahead', camel: 'Camels on the road ahead', goat: 'Goats on the road ahead' }[H.k], 2200) }
  const q = R.result(r); [L.mis, L.mis2].forEach((o, i) => { if (!o) return; const v = { kos: q.kos, near: q.near, jumps: q.jumps, snatch: q.snatched, escape: q.escaped + q.copKo, copko: q.copKo }[o.k], n = o.n || 1, dn = v != null && v >= n, bad = o.k === 'clean' && q.falls > 0 || o.k === 'bk' && q.bk < o.n, e = $('m' + (i + 1)); set(e, v != null && n > 1 && !dn ? `${o.t} (${v})` : o.t); e.classList.toggle('done', dn); e.classList.toggle('bad', bad); if (dn && !G.gd[i]) { G.gd[i] = 1; audio.star(2) } });
  if (isTouch) $('stkI').style.transform = `translateX(${(r.in.steer || 0) * 48}px)`; const pd = [...G.pads.values()][0]; if (ctl === 'phone' && pd) { r.pd = pd; sendHud(r) }
}
const sendHud = r => { const p = r.pad || r.pd, n = performance.now(); if (n - (p.ht || 0) < 220) return; p.ht = n; pads('hud', { p: r.state === 'gone' ? 'Out' : nth(r.place || 1), h: Math.round(r.hp), j: Math.round(r.josh), w: r.weapon ? WEAPONS[r.weapon].name : '' }, p.id) };
const tiltLabel = () => { $('tiltB').textContent = 'Tilt: ' + (input.tilt ? 'on' : 'off'); document.body.classList.toggle('tilt', input.tilt) };
$('tiltB').onclick = async () => { audio.ui(); const v = !input.tilt; if (!(await input.setTilt(v))) hint('Motion is blocked for this site'); else hint(v ? 'Turn the phone like a handlebar' : 'Slide your left thumb to steer'); store.set('tilt', input.tilt); tiltLabel() };

// ---------------------------------------------------------------- home, map, intro
const setViews = n => { if (g.n !== n) g.views(n) };
async function demo(l) { const R = await fresh({ ...l, mode: 'race', cops: [], a: l.a, need: 3 }, null, { demo: 1 }); if (!R) return false; G.kind = 'demo'; G.paused = false; const r = R.first; for (let i = 0; i < 60 * 14 && r.state !== 'gone'; i++) R.step(1 / 60); R.first.bk = 100; const v = G.show.V[0]; Object.assign(v, { s: r.s, d: r.d, y: r.y }); for (let i = 0; i < 20; i++) { R.step(1 / 60); G.show.update(1 / 60) } G.show.t = 0; return true }
async function home() {
  G.multi = null; document.body.classList.remove('multi', 'done'); setViews(1); G.state = 'home'; const n = wins(), l = LEVELS[Q.get('home') ? +Q.get('home') - 1 : Math.min(n, 11)]; $('bStory').textContent = n ? 'Continue the story' : 'Start the story'; $('bLong').style.display = n > 2 ? '' : 'none'; show('home'); await stage(l.place); if (G.state !== 'home') return; audio.play(l.place); if (await demo(l)) loading(false);
}
let mapDirty; const drawMapSoon = () => { clearTimeout(mapDirty); mapDirty = setTimeout(() => { if (G.scr === 'map') openMap(true) }, 150) };
const ORDER = ['konkan', 'thar', 'ghats', 'ladakh'];
function openMap(keep) {
  G.state = 'map'; audio.quiet(); show('map'); $('mapN').innerHTML = `<i class="star y"></i> ${total()} / ${MAXS} &nbsp; ${rs(purse)}`; const w = $('mapW'), vert = innerWidth < innerHeight || innerWidth < 760, S = $('mapS'), bw = vert ? innerWidth : Math.max(780, innerWidth * .68), bh = vert ? 800 : innerHeight; w.innerHTML = ''; w.style.width = (vert ? bw : bw * 4) + 'px'; w.style.height = (vert ? bh * 4 : bh) + 'px'; let path = '', cur = null; const pts = [];
  ORDER.forEach((pid, i) => {
    const P = PLACES[pid], ls = LEVELS.slice(i * 3, i * 3 + 3), b = el('div', 'band' + (open(ls[0]) ? '' : ' lock')); b.style.cssText = `left:${vert ? 0 : i * bw}px;top:${vert ? i * bh : 0}px;width:${bw + 1}px;height:${bh + 1}px;background-image:url(img/m-${pid}.webp);--shade:linear-gradient(${vert ? '180deg' : '90deg'},#17181be0,#17181b22 24%,#17181b22 76%,#17181be0)`; b.innerHTML = `<h2 style="${vert && i ? 'right:20px;text-align:right' : `left:${vert ? 24 : 40}px`};${vert ? `top:${i ? 26 : 88}px` : 'bottom:30px'}">${P.name}<small>${P.sub}</small></h2>`; w.append(b);
    ls.forEach((l, k) => { const u = (k + .2) / 2.6, x = vert ? bw * (.5 + .24 * Math.sin((i * 3 + k) * 1.9 + .6)) : i * bw + bw * (u * .92 + .04), y = vert ? i * bh + 196 + k * 216 : bh * (.47 + .15 * Math.sin((i * 3 + k) * 1.75)); pts.push([x, y]); const ok = open(l), now = ok && !(stars[l.id] & 1), n = el('button', 'nd ' + (ok ? now ? 'now' : 'done' : 'lock'), `<u>${l.id}</u><span>${l.name}</span>${starRow(stars[l.id] || 0)}`); n.style.left = x + 'px'; n.style.top = y + 'px'; n.disabled = !ok; n.onclick = wrap(() => intro(l)); w.append(n); if (now || l.id === 12 && !cur) cur = [x, y] });
  });
  pts.forEach((p, i) => { if (!i) { path = `M${p}`; return } const q = pts[i - 1]; path += vert ? ` C${q[0]},${(q[1] + p[1]) / 2} ${p[0]},${(q[1] + p[1]) / 2} ${p}` : ` C${(q[0] + p[0]) / 2},${q[1]} ${(q[0] + p[0]) / 2},${p[1]} ${p}` });
  w.insertAdjacentHTML('beforeend', `<svg width="100%" height="100%"><path d="${path}" fill="none" stroke="#f6f3ea" stroke-width="30" stroke-linecap="round"/><path d="${path}" fill="none" stroke="#26282d" stroke-width="24" stroke-linecap="round"/><path d="${path}" fill="none" stroke="#f7c21a" stroke-width="3" stroke-dasharray="16 14"/></svg>`); if (!keep && cur) { S.scrollLeft = cur[0] - innerWidth / 2; S.scrollTop = cur[1] - innerHeight / 2 }
}
const CTL = () => isTouch ? [['touch', 'Fingers'], ['tilt', 'Tilt'], ['cam', 'Camera']] : [['keys', 'Keyboard'], ['phone', 'Phone'], ['cam', 'Camera']];
const HELP = () => ({ touch: input.tilt ? 'Turn the phone like a handlebar. Right thumb: hit, kick, brake, turbo.' : 'Left thumb steers. Right thumb: hit, kick, brake, turbo.', keys: 'Left and right steer, down brakes. Space hits, X kicks, Shift is turbo, C changes the camera.', phone: 'Your left thumb steers, your right thumb hits, kicks, brakes and fires turbo. Hold the phone upright or sideways. Tilt can be switched on there.', cam: 'Hold two fists like a handlebar and turn, or lean. One hand up hits. Both hands up is a kick.' }[ctl]);
function ctlRow() { const box = $('inC'); box.innerHTML = ''; for (const [k, t] of CTL()) { const b = el('button', (k === 'tilt' ? input.tilt && ctl === 'touch' : k === 'touch' ? ctl === 'touch' && !input.tilt : ctl === k) ? 'on' : '', t); b.onclick = wrap(() => pick(k)); box.append(b) } $('inH').textContent = 'The bike pulls by itself. ' + HELP() }
async function pick(k) {
  const back = () => { G.state = 'intro'; show('intro'); ctlRow() }; if (k === 'tilt') { if (!(await input.setTilt(true))) { $('inH').textContent = 'Motion is blocked for this site. Allow it in the browser settings, or steer with your thumb.'; return } ctl = 'touch' } else if (k === 'touch') { await input.setTilt(false); ctl = k } else if (k === 'phone') { if (!G.pads.size) return room(() => { ctl = 'phone'; stopCam(); back() }, back, true); ctl = k } else if (k === 'cam') return webcam(() => { ctl = 'cam'; back() }, back); else ctl = k;
  stopCam(); if (isTouch) store.set('tilt', input.tilt); tiltLabel(); ctlRow();
}
const GOALS = l => [[1, AIM(l)], [2, l.mis.t], [4, l.mis2.t]], goalsH = (l, v) => GOALS(l).map(([b, t]) => `<div class="goal"><i class="star${v & b ? ' y' : ''}"></i>${t}</div>`).join('');
async function intro(l) {
  G.multi = null; document.body.classList.remove('multi', 'done'); setViews(1); G.state = 'intro'; await stage(l.place); if (G.state !== 'intro') return; audio.play(l.place); if (!(await demo(l)) || G.state !== 'intro') return; G.L = l; show('intro'); loading(false); const haul = l.id > 99, best = store.get('haul', 0); $('inT').textContent = haul ? 'Long Haul' : l.name;
  $('inK').textContent = haul ? best ? `Best haul: ${best} road${best > 1 ? 's' : ''}` : 'Road after road, a little faster every time' : `Race ${l.id} · ${PLACES[l.place].name} · ${((l.b - l.a) / 1000).toFixed(1)} km`; const w = haul ? ['mamu', 'Finish in the top three and the next road opens. Finish lower, and you take the bus home.'] : l.say; face($('inP'), w[0]); $('inW').textContent = FACES[w[0]]; $('inS').textContent = w[1]; $('inG').innerHTML = haul ? '' : goalsH(l, stars[l.id] || 0); ctlRow();
}
async function start(l, players = null) {
  if (G.starting) return; G.starting = 1; try {
    if (players || G.place !== l.place) { if (G.place !== l.place) { G.state = 'load'; await stage(l.place) } } G.multi = players; setViews(players ? players.length : 1); g.low = players ? .4 : .5; const R = await fresh(l, players); if (!R) return; loading(false); audio.play(l.place); G.players = players; G.kind = 'race'; G.state = 'play'; G.paused = false; G.camH = G.camK = G.camT = 0; G.lp = 0; G.lw = 'x'; G.kicked = 0; copV = 0; input.clear(); hudT = 9; show(null); hudStart(); lookN(); pads('idle', { s: 'Get ready' }); if (l.id === 1 && solo() && !(stars[1] & 1)) G.coach = { i: 0, on: 0, t: 0, l: LESSONS() };
  } finally { G.starting = 0 }
}

// ---------------------------------------------------------------- after the race
const FAIL = (l, q) => q.busted ? ['damini', 'Racing, no papers, and a very bad excuse. ₹150 fine. Now go home before I remember your name.'] : q.wreck ? ['mamu', 'Beta, that is not a bike any more, that is spare parts. Chai first. Then we mend it.'] : l.mode === 'hunt' ? ['mamu', `${FACES[l.rivals.find(r => r.flee).id]} got away. Stay beside them and keep hitting. Kicks do little, weapons do a lot.`] : l.mode === 'boss' ? [l.rivals.find(r => r.boss).id, l.id === 12 ? 'Same road, same finish. Tell your uncle I said hello.' : 'Nice try, choti. Come back when it hurts less.'] : ['mamu', `${nth(q.place)}. Close passes give Josh, and Josh is turbo. Again, beta?`];
function finish() {
  const R = G.race, l = R.L, r = me(); G.coach = null; hint(''); document.body.classList.add('done'); audio.quiet(); $('cop').style.opacity = 0; const wait = f => setTimeout(() => { if (G.state === 'play' && G.race === R) f() }, 900); if (G.multi) R.H().forEach(q => q.pad && pads('idle', { t: q.state === 'gone' ? 'Out' : nth(q.place) + ' place', s: 'Race over', again: 1 }, q.pad.id)); else pads('idle', { t: 'Race over', s: 'Look at the big screen' });
  if (G.multi) { audio.win(true); G.panel = overMulti; wait(overMulti); return }
  const q = R.result(r), haul = l.id > 99, n0 = total(), got = q.stars; audio.win(q.win); purse += q.money; store.set('purse', purse); let rec = false; if (haul) { const n = l.id - 100 + (q.win ? 1 : 0); rec = n > store.get('haul', 0); if (rec) store.set('haul', n) } else { stars[l.id] = (stars[l.id] || 0) | got; store.set('stars', stars); lost[l.id] = q.win ? 0 : (lost[l.id] || 0) + 1; store.set('lost', lost) }
  const nw = BIKES.find(b => b.need > n0 && b.need <= total()), panel = G.panel = () => {
    G.state = 'over'; show('over'); $('ovT').textContent = q.win ? haul ? `Road ${l.id - 99} done` : l.id === 12 ? 'Toofan comes home' : l.mode === 'race' ? `${nth(q.place)} place` : l.mode === 'escape' ? 'You got away' : 'You did it' : q.busted ? 'Arrested' : q.wreck ? 'The bike gave up' : l.mode === 'hunt' ? 'They got away' : `${nth(q.place)} place`; $('ovSt').innerHTML = haul ? '' : [1, 2, 4].map((b, i) => `<i class="star${got & b ? ' y' : ''}" style="animation-delay:${i * .16}s"></i>`).join('');
    const w = q.win ? haul ? ['mamu', rec ? 'Further than ever. The next road is waiting.' : 'Good. The next road is waiting.'] : l.win : FAIL(l, q); $('ovK').style.display = ''; face($('ovP'), w[0]); $('ovSay').innerHTML = `<b class="who">${FACES[w[0]]}</b><br>`; $('ovSay').append(w[1]); $('ovL').innerHTML = haul ? '' : goalsH(l, got); const T = q.time; $('ovF').innerHTML = `<span><b>${rs(q.money)}</b>earned</span><span><b>${Math.floor(T / 60)}:${String(Math.floor(T % 60)).padStart(2, '0')}</b>time</span><span><b>${q.kos}</b>knocked off</span><span><b>${q.near}</b>close passes</span>`;
    $('ovN').textContent = l.id === 12 && q.win ? 'Toofan is waiting in the garage.' : nw ? `${nw.name} is for sale in the garage: ${rs(nw.cost)}.` : !haul && !q.win && lost[l.id] < 3 ? 'The gang will go a little easier next time.' : UPS.some((u, i) => upOf(bike)[i] < 3 && COST[upOf(bike)[i]] <= purse) ? `You have ${rs(purse)}. The garage can make the bike better.` : ''; const nx = LEVELS[l.id];
    $('bNext').textContent = !q.win ? haul ? 'New haul' : 'Try again' : haul ? 'Next road' : nx ? 'Next race' : 'Long Haul'; $('bNext').onclick = wrap(() => !q.win ? start(haul ? longHaul(0) : l) : haul ? start(longHaul(l.id - 99)) : intro(nx || longHaul(0))); $('bAgain').textContent = q.win && !haul ? 'Again' : 'Garage'; $('bAgain').onclick = wrap(() => q.win && !haul ? start(l) : shed()); $('bMap').textContent = haul ? 'Home' : 'Map'; [0, 1, 2].slice(0, bits(got)).forEach(i => setTimeout(() => audio.star(i), i * 160));
  }; wait(panel);
}
function overMulti() {
  const R = G.race, o = R.H().sort((a, b) => (a.state === 'gone') - (b.state === 'gone') || a.place - b.place); G.state = 'over'; show('over'); $('ovT').textContent = `${o[0].name} wins`; $('ovSt').innerHTML = ''; $('ovK').style.display = 'none'; $('ovL').innerHTML = ''; o.forEach((r, i) => { const e = el('div', 'pl', `<b>${i + 1}</b><span></span><em>${r.state === 'gone' ? 'Out' : nth(r.place)} · ${r.kos} knocked off</em>`); e.style.setProperty('--c', r.col); e.querySelector('span').textContent = r.name; $('ovL').append(e) });
  $('ovF').innerHTML = ''; $('ovN').textContent = ''; $('bNext').textContent = 'Again'; $('bNext').onclick = wrap(() => start(G.L, G.players)); $('bAgain').textContent = 'Change road'; $('bAgain').onclick = wrap(crew); $('bMap').textContent = 'Home';
}
function pause(p) { if (G.state !== 'play' || p === !!G.paused || G.race.state === 'end') return; G.paused = p; input.clear(); show(p ? 'pause' : null); if (p) audio.quiet(); pads(p ? 'idle' : 'go', { s: 'Paused' }) }
function leave() { G.paused = false; audio.quiet(); pads('idle', { s: 'Start the race on the big screen' }); G.L.id < 99 && !G.multi ? openMap() : home() }

// ---------------------------------------------------------------- garage
let look = 0;
function orbit() { const S = G.show; if (!S || !S.orbit) return; const tall = innerWidth < innerHeight || innerWidth < 700; S.orbit.sx = tall ? 0 : 1.1; S.orbit.sy = tall ? -.75 : 0; S.orbit.r = tall ? 3.9 : 4.2 }
async function shed() { G.multi = null; document.body.classList.remove('multi', 'done'); setViews(1); G.state = 'shed'; show('shed'); look = bike; await stage(G.place || 'konkan'); await park(); loading(false) }
async function park() { const a = (G.show && G.show.orbit || { a: 2.2 }).a; shedDraw(); const R = await fresh({ ...LEVELS[0], place: G.place, rivals: [], traffic: 0, herds: [], picks: [], cops: [], a: 330, b: 4200, mode: 'race' }, null, { ride: look }); if (!R || G.state !== 'shed') return; G.kind = 'shed'; R.first.d = R.first.bd = -4.2; G.show.orbit = { a, r: 4, sx: 0, sy: 0 }; orbit(); shedDraw() }
function shedDraw() {
  const B = BIKES[look], U = upOf(look), has = can(B); $('shN').textContent = rs(purse); const a = $('shU'), b = $('shS'); a.innerHTML = b.innerHTML = ''; const bar = v => `<em>${[0, 1, 2].map(i => `<i class="${i < v ? 'y' : ''}"></i>`).join('')}</em>`;
  if (has) UPS.forEach((u, i) => { const v = U[i], max = v >= 3, e = el('button', 'up' + (!max && purse >= COST[v] ? ' can' : ''), `<b>${u.n}</b>${bar(v)}<span>${u.d}</span><strong>${max ? 'Full' : rs(COST[v])}</strong>`); e.disabled = max || purse < COST[v]; e.onclick = wrap(() => { purse -= COST[v]; U[i]++; store.set('purse', purse); store.set('ups', ups); audio.star(2); shedDraw() }); a.append(e) });
  else { const ok = total() >= B.need && B.id !== 3, e = el('button', 'up' + (ok && purse >= B.cost ? ' can' : ''), `<b>${B.name}</b><em></em><span>${B.id === 3 ? 'Win the last race to bring her home' : ok ? B.line : `For sale once you have ${B.need} stars`}</span><strong>${B.id === 3 ? 'Race 12' : rs(B.cost)}</strong>`); e.disabled = !ok || purse < B.cost; e.onclick = wrap(() => { purse -= B.cost; own.push(B.id); bike = B.id; store.set('purse', purse); store.set('own', own); store.set('bike', bike); audio.star(2); shedDraw() }); a.append(e) }
  for (const s of BIKES) { const h = can(s), e = el('button', 'sk' + (s.id === look ? ' on' : '') + (h ? '' : ' lock'), `<b>${s.name}</b>${s.line}<br>${Math.round(s.max * 3.6)} km/h<strong>${s.id === bike ? 'Riding' : h ? 'Yours' : s.id === 3 ? 'Locked' : total() >= s.need ? rs(s.cost) : s.need + ' stars'}</strong>`); e.style.setProperty('--c', PAINT[s.id][0]); e.onclick = wrap(() => { if (look === s.id) return; look = s.id; if (h) { bike = s.id; store.set('bike', bike) } park() }); b.append(e) }
}

// ---------------------------------------------------------------- phones as handlebars, up to four on one screen
const LINK = c => location.origin + location.pathname + (Q.get('peer') ? '?peer=' + Q.get('peer') : '') + '#join-' + c, esc = s => String(s || '').replace(/[<>&"]/g, '').slice(0, 10);
async function qr(url) { try { if (!window.qrcode) await new Promise((a, b) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = a; s.onerror = b; document.head.append(s) }); const q = window.qrcode(0, 'M'); q.addData(url); q.make(); return `<div class="qr">${q.createSvgTag({ scalable: true, margin: 2 })}</div>` } catch (e) { return '' } }
const card = (t, b, btns) => { $('jnT').textContent = t; $('jnB').innerHTML = b; $('jnE').textContent = ''; const r = $('jnR'); r.innerHTML = ''; for (const [x, f, c] of btns) { const q = el('button', 'btn ' + (c || ''), x); q.onclick = wrap(() => f(q)); r.append(q) } show('join') };
async function room(ok, back, one) {
  const { host, newCode } = await import('./net.js?v=2'), T = one ? 'Use your phone' : 'Race with friends'; G.state = 'join'; card(T, '<p class="say">Opening a room…</p>', [['Back', back, 'line']]); if (!G.big) { G.code = Q.get('code') || newCode(); try { G.big = await host(G.code) } catch (e) { $('jnE').textContent = 'Could not open a room. Check the internet and try again.'; return } wire() } if (G.state !== 'join') return;
  const P = G.fp = G.fp || 'konkan', kbT = () => G.kb ? 'Keyboard rider: on' : 'Add a keyboard rider'; card(T, `<div class="jq">${await qr(LINK(G.code))}<p class="say">Point a phone’s camera at this square and open the link${one ? '' : '. Up to 4 riders on one screen'}.<br>Or open Takkar on the phone, tap <b>Race with friends</b> and type<b class="code4">${G.code}</b></p></div><div class="crewL" id="crewL"></div>${one ? '' : `<div class="seg" id="plS">${LONG.map(p => `<button data-p="${p}" class="${p === P ? 'on' : ''}">${PLACES[p].name}</button>`).join('')}</div>`}`, [[one ? 'Ride' : 'Start the race', () => { if (G.pads.size + (G.kb && !one ? 1 : 0) >= (one ? 1 : 2)) ok(); else $('jnE').textContent = one ? 'No phone has joined yet.' : 'Two riders are needed: phones, or one phone and the keyboard.' }], ...(one ? [] : [[kbT(), b => { G.kb = !G.kb; b.textContent = kbT(); G.onPads() }, 'line']]), ['Back', back, 'line']]);
  document.querySelectorAll('#plS button').forEach(b => { b.onclick = wrap(() => { G.fp = b.dataset.p; document.querySelectorAll('#plS button').forEach(x => x.classList.toggle('on', x === b)) }) }); G.onPads = () => { const c = $('crewL'); if (c) c.innerHTML = [...G.pads.values()].map(p => `<span style="--c:${p.c}">${p.name}</span>`).join('') + (G.kb && !one ? '<span style="--c:#8a7a6a">Keyboard</span>' : '') || 'Waiting for the first phone…' }; G.onPads();
}
function wire() {
  const n = G.big; n.on('ready', (d, id) => {
    if (!G.pads.has(id)) { if (G.pads.size >= 4) return n.emit('idle', { t: 'The road is full', s: 'Four riders are already in' }, id); const used = [...G.pads.values()].map(p => p.k0), k0 = [0, 1, 2, 3].find(k => !used.includes(k)), pr = n.peers().find(p => p.id === id); G.pads.set(id, { id, k0, c: TEAM[k0].col, name: esc(pr && pr.p.name) || 'Rider ' + (k0 + 1), s: 0, b: 0, t: 0, seen: 0 }); audio.star(1) }
    const p = G.pads.get(id); p.seen = performance.now(); n.emit('you', { c: p.c, n: p.name }, id); if (G.state === 'play') n.emit('go', {}, id); else n.emit('idle', { s: 'The bike pulls by itself. Slide your left thumb to steer, hit and kick with your right. Now start the race on the big screen.' }, id); G.onPads && G.onPads(); if (G.scr === 'intro') ctlRow();
  });
  n.on('i', (d, id) => { const p = G.pads.get(id); if (!p) return; p.seen = performance.now(); p.s = cl(+d.s || 0, -1, 1); p.b = d.b ? 1 : 0; p.t = d.t ? 1 : 0 }); n.on('act', (d, id) => { const p = G.pads.get(id); if (p && live() && (d.k === 'hit' || d.k === 'kick')) p[d.k] = 1 });
  n.on('next', () => { if (G.multi && G.state === 'over') start(G.L, G.players) });
  n.onPeers(ps => { let gone = false; for (const id of [...G.pads.keys()]) if (!ps.some(p => p.id === id)) { G.pads.delete(id); gone = true } if (gone) { G.onPads && G.onPads(); if (G.state === 'play') hint('A phone left. Open the link again to come back', 5000) } });
}
const party = pl => ({ ...LEVELS.find(l => l.place === pl), id: 50, name: 'Friends', mode: 'race', a: 200, b: 3700, need: 9, pace: 43, rivals: ['golu', 'pataka'], traffic: .55, cops: [], mis: null, mis2: null });
async function crew() {
  if (isTouch) return join(); await room(async () => { const P = [...G.pads.values()].slice(0, G.kb ? 3 : 4).map(p => ({ name: p.name, t: p.k0, bike: 1, up: [1, 1, 1], pad: p })); if (G.kb) P.push({ name: 'Keyboard', t: [0, 1, 2, 3].find(k => !P.some(p => p.t === k)), bike: 1, up: [1, 1, 1] }); const pl = G.fp || 'konkan'; stopCam(); ctl = 'keys'; start(party(pl), P) }, home);
}
function join(msg) {
  G.state = 'join'; card('Race with friends', `<p class="say">Open Takkar on a laptop or TV and tap <b>Race with friends</b>. Your phone becomes the controller. Type the code it shows.</p><p style="margin-bottom:10px"><input class="nm" id="nmI" maxlength="10" placeholder="Your name" value="${esc(store.get('name', ''))}"></p><p style="margin-bottom:12px"><input class="code" id="codeI" maxlength="4" placeholder="CODE" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code"></p>`, [['Join', () => { const c = $('codeI').value.trim().toUpperCase(); store.set('name', esc($('nmI').value)); if (c.length === 4) bePad(c); else $('jnE').textContent = 'The code has 4 letters.' }], ['Back', () => G.world ? home() : location.replace(location.pathname + location.search), 'line']]); if (msg) $('jnE').textContent = msg;
}
async function bePad(c) { G.state = 'pad'; show('pad'); audio.quiet(); audio.stopMusic(); const { startPad } = await import('./pad.js?v=2'); G.pad = await startPad(c, store.get('name', ''), w => { show(null); join(w === 'no screen with that code' ? 'No room with that code. Check the letters.' : 'Could not connect. Try again.') }) }

// ---------------------------------------------------------------- camera
function stopCam() { if (G.camr) { G.camr.stop(); G.camr = null } $('camDock').style.display = 'none' }
async function webcam(ok, back) {
  show('camS'); const { makeWebcam } = await import('./webcam.js?v=2'), c = G.camr = G.camr || makeWebcam(), box = $('cmP'), s = t => { $('cmS').textContent = t }, B = $('bCamGo'); box.innerHTML = ''; c.preview.style.cssText = 'width:100%;max-width:320px;border-radius:6px;display:block'; box.append(c.preview); B.disabled = true; $('bCamX').onclick = () => { stopCam(); ctl = isTouch ? 'touch' : 'keys'; back() };
  B.onclick = wrap(() => { $('camDock').innerHTML = ''; c.preview.style.cssText = ''; $('camDock').append(c.preview); $('camDock').style.display = 'block'; ok() }); c.hand.onGrab = () => { if (live()) G.camH = 1; else audio.whoosh() }; c.hand.onKick = () => { if (live()) G.camK = 1; else audio.whoosh() };
  try { await c.start(s) } catch (e) { s(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site and try again.' : e.message === 'no camera' ? 'No camera found on this device.' : 'The camera did not start. Close other apps that use it and try again.'); return } s('Hold two fists in front of you like a handlebar and turn it, or just lean. The bike pulls by itself. One hand up is a hit, on whichever side they ride. Both hands up is a kick. Turbo fires when Josh is full.'); B.disabled = false;
}

// ---------------------------------------------------------------- buttons and the loop
tap('bStory', () => openMap()); tap('bCrew', () => crew()); tap('bLong', () => intro(longHaul(0))); tap('bShed', () => shed()); document.querySelectorAll('[data-home]').forEach(b => { b.onclick = wrap(() => home()) }); tap('bGo', () => start(G.L)); tap('bBack', () => G.L.id > 99 ? home() : openMap()); tap('bMap', () => G.multi || G.L.id > 99 ? home() : openMap()); tap('bPause', () => pause(true)); tap('bRes', () => pause(false)); tap('bQuit', leave); tap('bLook', nextLook);
const snd = () => { $('sndW').style.display = audio.on ? '' : 'none'; $('musX').style.display = audio.music ? 'none' : ''; $('bSnd2').textContent = 'Sound: ' + (audio.on ? 'on' : 'off'); $('bMus2').textContent = 'Music: ' + (audio.music ? 'on' : 'off') }; for (const b of ['bSnd', 'bSnd2']) tap(b, () => { audio.on = !audio.on; snd() }); for (const b of ['bMus', 'bMus2']) tap(b, () => { audio.music = !audio.music; snd() }); snd();
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') { if (e.code === 'Enter' && G.scr === 'join') $('jnR').firstChild.click(); return } if (e.code === 'Escape' || e.code === 'KeyP') pause(G.scr !== 'pause'); else if (e.code === 'Enter' && !e.repeat && !e.target.closest('button')) { if (G.scr === 'intro') $('bGo').click(); else if (G.scr === 'over') $('bNext').click(); else if (G.scr === 'pause') pause(false) } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.quiet(); if (G.state === 'play' && !Q.get('auto')) pause(true) } });
G.api = { intro, start, openMap, home, stage, shed, room, crew, bePad, join, webcam, LEVELS, PLACES, longHaul, party, fresh, pause, finish, set ctl(v) { ctl = v }, get ctl() { return ctl }, draw };
let last = 0; function loop(t) { requestAnimationFrame(loop); const ms = t - last; last = t; if (Q.has('stop') || ['map', 'pad', 'load'].includes(G.state) || !G.world || busy || G.starting) return; g.pace(ms); step(Math.min(.05, ms / 1000) * G.speed) }
(async () => {
  const h = location.hash.match(/^#join-([a-z]{4})$/i); if (h) { loading(false); bePad(h[1].toUpperCase()); return } if (store.get('tilt', false) && isTouch && !(window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission)) await input.setTilt(true); tiltLabel(); requestAnimationFrame(loop);
  try { if (Q.get('level')) { const l = +Q.get('level') ? LEVELS[+Q.get('level') - 1] : longHaul(0); if (Q.has('go')) await start(l); else await intro(l) } else await home() } catch (e) { console.error(e); loading(true, 'Something did not load. Check the internet and reload.'); return } window.ready = true;
})();
