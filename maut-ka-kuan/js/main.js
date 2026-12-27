// Maut Ka Kuan: screens, the story map, the shows, split screen, and phones as handlebars.
import * as THREE from 'three';
import { Gfx, AIR, isTouch } from './gfx.js?v=1';
import { Arena } from './arena.js?v=1';
import { Fx } from './fx.js?v=1';
import { Show } from './show.js?v=1';
import { Ride, STUNTS, VAL, cl, damp } from './ride.js?v=1';
import { drawBalance, drawGauge, drawStrip } from './dials.js?v=1';
import { createInput } from './input.js?v=1';
import { audio } from './audio.js?v=1';
import { buzz } from './motion.js?v=1';
import { PLACES, PLACE_ORDER, LEVELS, ENDLESS, DUEL, FACES, BIKES, UPS, TIPS } from './levels.js?v=1';
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e };
const store = {
  get(k, d) { try { const v = localStorage.getItem('mk-' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } },
  set(k, v) { if (Q.get('auto') || Q.get('all')) return; try { localStorage.setItem('mk-' + k, JSON.stringify(v)) } catch (e) { } },
};
const stars = store.get('stars', {}); if (Q.get('all')) for (const l of LEVELS) stars[l.id] = 7;
const bits = v => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1), total = () => LEVELS.reduce((s, l) => s + bits(stars[l.id] || 0), 0), open = l => l.id === 1 || !!(stars[l.id - 1] & 1), MAXS = LEVELS.length * 3;
let purse = store.get('purse', 0), bike = BIKES.find(b => b.id === store.get('bike', 'dhoom')) || BIKES[0]; if (bike.stars > total()) bike = BIKES[0];
const ups = Object.assign({ engine: 0, tyres: 0, seat: 0 }, store.get('ups', {})), ease = store.get('ease', {}), stats = () => UPS.map((u, i) => bike.s[i] + ups[u.id]), rs = n => '₹' + Math.round(n).toLocaleString('en-IN');
let ctl = isTouch ? 'touch' : 'keys';   // touch | keys | phone | cam
const G = window.__mk = { state: 'load', scr: '', kind: 'demo', stars, speed: 1, pads: new Map(), mode: 'home', pw: 1, pwT: 1 }; if (isTouch) document.body.classList.add('touch');
const g = new Gfx($('gl'), Q.get('q') ? +Q.get('q') : isTouch ? 1 : 2); if (Q.has('fixres')) g.fixed = true;
const fx = new Fx(g); G.g = g; G.fx = fx; addEventListener('resize', () => { g.size(); drawMapSoon(); placeHud() });

// ---------------------------------------------------------------- screens
const SCR = ['home', 'map', 'intro', 'over', 'pause', 'shed', 'join', 'camS', 'pad'];
const show = id => { for (const s of SCR) $(s).classList.toggle('on', s === id); $('hud').classList.toggle('on', G.state === 'play' && (!id || id === 'pause')); G.scr = id };
const loading = (on, t) => { $('loadT').textContent = t || TIPS[Math.floor(Math.random() * TIPS.length)]; $('load').classList.toggle('off', !on) };
const tap = (id, f) => { $(id).onclick = e => { audio.unlock(); audio.ui(); f(e) } };
const starRow = v => '<span class="s">' + [1, 2, 4].map(b => `<i class="star${v & b ? ' y' : ''}"></i>`).join('') + '</span>', face = n => `url(img/p-${n}.webp)`;
addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());
let hintT;
const call = (t, s = '', c = '') => { const e = $('call'); e.innerHTML = t + (s ? `<small>${s}</small>` : ''); e.className = c; void e.offsetWidth; e.classList.add('go') };
const hint = (t, ms = 3000) => { const h = $('hint'); clearTimeout(hintT); if (!t) return h.classList.remove('on'); h.textContent = t; h.classList.add('on'); if (ms) hintT = setTimeout(() => h.classList.remove('on'), ms) };
const once = (k, t, ms = 4200) => { if (G.coach) return; const s = store.get('seen', {}); if (s[k + ctl]) return; s[k + ctl] = 1; store.set('seen', s); hint(t, ms) };
const pop = t => { const e = el('span', '', t), P = $('pops'); if (P.children.length > 2) P.firstChild.remove(); P.append(e); setTimeout(() => e.remove(), 1000) };

// ---------------------------------------------------------------- putting a show in the well
let busy = null;
async function stage(pl) { if (busy) await busy; if (G.place === pl && G.A) return; loading(true); await new Promise(r => setTimeout(r, 40)); busy = build(pl).finally(() => { busy = null }); await busy }
async function build(pl) {
  await Promise.all([document.fonts.load('40px "Yatra One"'), document.fonts.load('40px "Yatra One"', 'मौत'), document.fonts.load('700 20px Mukta')]).catch(() => { });
  if (G.show) { G.show.free(); G.show = G.ride = null } if (G.A) { G.A.free(); G.A = null } fx.clear(); await g.setPlace(PLACES[pl]); fx.setPlace(PLACES[pl]); G.A = await new Arena(g, PLACES[pl]).build(); g.capture(); G.pw = G.pwT = 1; G.place = pl; if (audio.playing) audio.play(pl);
}
const LOOKS = [['billu', BIKES[0].c], ['shabnam', BIKES[3].c], ['tony', BIKES[1].c], ['chacha', BIKES[2].c]];
async function fresh(l, players, { demo = 0 } = {}) {
  const tk = G.tk = {}, me = players || [{ name: 'Billu', look: 'billu', bike: bike.c, stats: stats(), skill: .9 }], ride = new Ride(l, me, on, { ease: l.id && !demo ? Math.min(3, ease[l.id] || 0) : 0 });
  ride.assist = ctl === 'cam' ? .9 : isTouch || ctl === 'phone' ? .65 : .4; const s = await Show.make(g, G.A, fx, ride); if (G.tk !== tk) { s.free(); return null }
  if (G.show) G.show.free(); fx.clear(); G.A.marks.clear(); G.ride = ride; G.L = l; G.show = s; G.pwT = 1; G.party = 0; G.coach = null; if (demo) { ride.state = 'go'; ride.cd = 0 } s.update(1 / 60); return ride;
}

// ---------------------------------------------------------------- what the show tells us
const live = () => G.state === 'play' && G.kind === 'show' && !G.paused, H = f => (...a) => { if (live()) f(...a) }, solo = () => !G.multi, pads = (t, d, to) => { if (G.big) G.big.emit(t, d, to) };
const rb = (r, ms) => { if (!r.human) return; if (r.pad) pads('bz', { v: ms }, r.pad.id); else if (ctl === 'touch' && solo()) buzz(ms) }, C = r => G.show && G.show.cams[r.pi] || {}, shake = (r, v) => { const c = C(r); c.sh = Math.max(c.sh || 0, v) };
const KEY = { gas: { touch: 'GAS', keys: 'the up arrow', phone: 'GAS', cam: 'your fists up' }, stunt: { touch: 'STUNT', keys: 'Space', phone: 'STUNT', cam: 'both hands up' }, grab: { touch: 'press GRAB', keys: 'press Enter', phone: 'press GRAB', cam: 'raise one hand' } }, key = k => KEY[k][ctl];
const vcall = (r, t) => { if (solo()) return; const v = $('vs').children[r.pi]; if (!v) return; const e = v.querySelector('em'); e.textContent = t; clearTimeout(e.t); e.t = setTimeout(() => { e.textContent = '' }, 1100) };
const on = {
  count: H(n => { audio.count(n); call(String(n), '', 'num') }),
  go: H(() => { audio.count(0); audio.roar(.35, 1.8); call('Go!', '', 'num'); pads('go', {}) }),
  money: H((r, k, why) => { if (!r.human) return; if (solo()) { const c = $('cash'); c.className = ''; void c.offsetWidth; c.className = 'pay'; if (why === 'stunt' && k > 0) pop('+' + rs(k)) } }),
  note: H((r, n, k, o) => { if (!r.human) return; audio.note(n.v, o.per); rb(r, 45); if (solo()) pop(`${o.per ? 'Perfect ' : ''}+${rs(k)}`); else vcall(r, '+' + rs(k)); if (n.v > 1) { audio.roar(.25, 1.3); G.show.excite(1.4) } }),
  whiff: H(r => { if (r.human) audio.whiff() }), grab: H(() => { }), hang: H(() => { }), left: H(() => { }),
  stunt: H((r, k) => { if (!r.human) return; audio.stage(k); rb(r, 20 + k * 6); if (k > 1 && solo()) once('st' + k, k === 2 ? 'No hands! Steer against the ball to stay upright, and let go to get paid' : `${STUNTS[k].n}: ${STUNTS[k].d.toLowerCase()}. It pays more and wobbles more`, 3400) }),
  slow: H(r => { if (!r.human) return; audio.no(); if (solo()) hint('Too slow for a stunt. More gas first', 1500) }),
  bank: H((r, k, m, o) => { if (!r.human) return; audio.bank(k); rb(r, 60); G.show.shower(r.pi, 3 + k * 4); if (k > 1) { audio.coins(3 + k * 2); audio.roar(.14 + k * .07, 1.2 + k * .25); G.show.excite(1.5 + k * .3) } if (o.hit) { if (solo()) call('That is the one!', 'They asked, you did it'); vcall(r, 'They asked for that!') } else if (o.stale && solo()) hint('They have seen that one. Show them something else', 2200) }),
  wobble: H((r, why) => { if (!r.human) return; audio.gasp(); shake(r, .7); rb(r, 130); if (solo()) call(why === 'slow' ? 'Out of speed!' : why === 'dark' ? 'Eyes going dark!' : 'Whoa!', why === 'slow' ? 'Let go before the needle turns red' : why === 'dark' ? 'Ease off the gas' : 'Steer against the wobble') }),
  fall: H((r, why) => { if (r.human || solo()) { audio.fall(); audio.gasp() } if (!r.human) return solo() && call(`${r.name} is down!`); shake(r, 1); rb(r, 280); vcall(r, 'Fell!'); if (solo()) call('You fell!', why === 'gap' ? 'Ride around the missing board' : why === 'slow' ? 'Finish the stunt while you still have speed' : why === 'crash' ? 'Too close' : 'Straw saves the bones. Up again!') }),
  again: H(r => { if (r.human) { rb(r, 40); if (solo()) hint(ctl === 'cam' ? 'The gas is on' : `Hold ${key('gas')}`, 1500) } }),
  cable: H(r => { if (!r.human) return; audio.cable(); shake(r, .8); rb(r, 160); if (solo()) call('The cable!', 'Stay under the red line') }),
  slide: H(r => { if (!r.human) return; audio.slide(); rb(r, 50); if (solo()) once('slide', 'You are sliding: too slow to stick. More gas', 2600) }),
  faint: H(r => { if (!r.human) return; audio.gasp(); rb(r, 220); if (solo()) hint('Too fast for too long. Let go of the gas for a moment', 2800) }),
  window: H(c => { if (solo()) { audio.horn(); once('window', 'Chacha holds out a note. Match his speed and ride up beside the window', 4600) } }),
  bad: H(h => { if (solo()) once('bad' + h.k, h.k === 'gap' ? 'A board is missing: black on the strip above. Ride over it or under it' : h.k === 'oil' ? 'Wet, shiny boards ahead: no grip there' : 'Striped board: it is loose and will shake you', 4400) }),
  oil: H(r => { if (!r.human) return; audio.slide(); rb(r, 90); shake(r, .3) }), bump: H(r => { if (!r.human) return; audio.bump(.6); rb(r, 80); shake(r, .5) }),
  close: H((r, what, m) => { if (!r.human) return; audio.close(); rb(r, 30); if (solo()) pop(`Close! +${rs(m)}`); else vcall(r, 'Close!') }),
  knock: H((r, o) => { if (!r.human && !o.human) return; audio.bump(.8); const q = r.human ? r : o; shake(q, .6); rb(q, 120) }),
  ask: H(a => { audio.star(1); if (solo()) once('ask', `They are shouting for a stunt. Hold ${key('stunt')} until you reach it, then let go`, 4600) }), askOff: H(() => { }),
  cut: H(() => { audio.cut(); audio.gasp(); G.pwT = 0; if (solo()) call('Power cut!', 'Keep the gas on') }), light: H(() => { audio.light(); G.pwT = 1; G.show.excite(3) }),
  hands: H(r => { audio.star(2); audio.roar(.3, 2); rb(r, 60); if (solo()) call('Hand in hand!') }), apart: H(() => { audio.whoosh() }),
  lap: H(r => { if (r.human) { audio.star(0); if (solo() && G.L.win && G.L.win.c === 'laps') pop('Lap ' + r.n.laps) } }),
  josh: H((r, m) => { if (!r.human) return; audio.star(1); audio.roar(.15 + m * .07, 1.4); G.show.excite(1.6); if (solo()) pop('Crowd ×' + m) }),
  end: H(why => finish(why)),
};

// first show, one lesson at a time: [what to do, when it is learnt]
const LESSONS = () => [
  [ctl === 'cam' ? 'Hold two fists up like a handlebar. The gas opens by itself' : `Hold ${key('gas')}. Speed presses you into the wall`, r => r.v > 10.5],
  [ctl === 'keys' ? 'Press the right arrow to climb, up past the white line' : 'Steer right to climb, up past the white line', r => r.p.y > 5 && r.p.a > 1.5],
  ['Small turns: right goes up, left goes down. The red line is the top', (r, t) => t > 5 && r.p.y > 4.4],
  [`A hand holds out a note. Ride at its height and ${key('grab')} as you pass`, r => r.n.notes > 0],
  [`Now show off: hold ${key('stunt')}, then let go to get paid`, r => r.n.stunts > 0],
];
function coach(dt) { const c = G.coach, r = G.ride.me[0]; if (!c || G.ride.state !== 'go') return; const L = c.l[c.i]; if (!L) { hint(''); G.coach = null; return } if (!c.on) { c.on = 1; c.t = 0; hint(L[0], 0) } c.t += dt; if (L[1](r, c.t) && c.t > 1.2) { c.i++; c.on = 0; audio.star(0) } }

// ---------------------------------------------------------------- one frame
const input = createInput({ live: () => live() && !G.scr, stick: $('stZ'), knob: $('stk'), bG: $('bG'), bS: $('bS'), bN: $('bN') }); G.input = input;
function fromPad(I, p) { const ok = performance.now() - p.seen < 2500; I.steer = ok ? p.s : 0; I.gas = ok && p.g ? 1 : 0; I.stunt = ok && p.k ? 1 : 0; I.hold = ok && p.h ? 1 : 0; I.brake = 0; if (p.n) { I.grab = 1; p.n = 0 } }
function control(dt) {
  const R = G.ride; for (const r of R.me) {
    if (r.auto) { R.think(r, dt); continue } const I = r.in; if (r.pad) { fromPad(I, r.pad); continue } input.read(I); if (!solo()) continue;
    if (ctl === 'phone') { const p = [...G.pads.values()][0]; if (p) r.pad = p }
    // empty hands: the gas opens by itself and closes before your eyes go dark
    else if (ctl === 'cam' && G.camr && G.camr.live()) { const h = G.camr.hand; I.gas = I.gas || r.v < 16.6 ? 1 : 0; if (!I.steer) I.steer = h.steer; if (h.both) I.stunt = 1; if (h.turbo) I.hold = 1; if (G.camN) { I.grab = 1; G.camN = 0 } }
  }
}
let hudT = 0, plankT = 0;
function step(dt, dr = true) {
  const R = G.ride; if (!R || !G.show || !G.A) return;
  if (!G.paused) {
    AIR.uT.value += dt; if (G.kind === 'demo') R.think(R.me[0], dt); else control(dt); const n = Math.max(1, Math.min(3, Math.ceil(dt * 70))); for (let i = 0; i < n; i++) R.step(dt / n);
    if (Math.abs(G.pw - G.pwT) > .002) { G.pw = damp(G.pw, G.pwT, G.pwT ? 5 : 14, dt); const f = G.pwT && Math.random() < .3 ? .7 : 1; g.power(cl(G.pw * f, 0, 1)) } else if (G.pw !== G.pwT) { G.pw = G.pwT; g.power(G.pw) }
    G.A.update(AIR.uT.value, dt); G.show.update(dt); if (G.party > 0) party(dt); coach(dt); const m = R.me[0];
    if (live()) { audio.engine(m.down ? 2 : m.v, m.down ? 0 : m.in.gas && m.st < 2 ? 1 : 0, m.g > 3 ? 1 : 0); audio.heat(m.josh > .55 || R.time && R.time < 15 ? 1 : 0); if (m.p.a > 1.2 && !m.down && (plankT -= dt * m.v) < 0) { plankT = 1.5 + Math.random() * 1.2; audio.plank(cl(m.v / 18, 0, 1)) } } else audio.quiet();
  }
  if (dr) draw(dt); else for (let i = 0; i < g.n; i++) G.show.cam(i, dt, G.mode, still); if (G.state === 'play') { hudT += dt; hud() }
}
function draw(dt = 0) { for (let i = 0; i < g.n; i++) { if (!G.show.cam(i, G.paused ? 0 : dt, G.mode, still)) continue; fx.flush(); g.render(i) } }
G.step = (n = 1, dt = 1 / 60, d = true) => { for (let i = 0; i < n; i++) step(dt, d && i === n - 1) };
function party(dt) { G.party -= dt; G.pt = (G.pt || 0) - dt; if (G.pt < 0) { G.pt = .5 + Math.random() * .4; const a = Math.random() * 6.28; fx.confetti(Math.cos(a) * 5, 9, Math.sin(a) * 5, g.q > 0 ? 60 : 30, 4); G.show.shower(0, 10); if (Math.random() < .5) audio.firework() } }

// ---------------------------------------------------------------- what you see while riding
function hudStart() {
  const R = G.ride, L = R.L; document.body.classList.remove('done'); document.body.classList.toggle('multi', !!G.multi); for (const n of [3, 4]) document.body.classList.toggle('n' + n, !!G.multi && R.me.length === n); G.gd = {}; $('pops').innerHTML = ''; $('call').className = ''; hint(''); $('cash').textContent = rs(0); $('ask').classList.remove('on');
  [L.win, L.mis].forEach((o, i) => { const e = $(i ? 'm2' : 'm1'); e.style.display = o ? '' : 'none'; e.className = 'ms' }); $('lives').innerHTML = L.hearts ? '<i></i>'.repeat(L.hearts) : ''; $('vs').innerHTML = '';
  if (G.multi) R.me.forEach(r => { const v = el('div', 'v', `<b>${rs(0)}</b><span></span><em></em><canvas class="w"></canvas><canvas class="g"></canvas>`); v.querySelector('span').textContent = r.name; v.style.setProperty('--c', r.bike[0]); $('vs').append(v) }); placeHud(); tiltLabel();
}
function placeHud() { if (!G.multi) return; const k = innerWidth / g.CW; [...$('vs').children].forEach((v, i) => { const [x, y, w, h] = g.rect(i); v.style.left = x * k + 'px'; v.style.top = innerHeight - (y + h) * k + 'px'; v.style.width = w * k + 'px'; v.style.height = h * k + 'px' }) }
const fmt = (o, v) => o.c === 'clean' ? v ? o.t : 'You fell once' : o.n === 1 ? o.t : `${o.t} (${o.c === 'money' || o.c === 'darkM' ? rs(v) : Math.floor(v)}${o.c === 'money' || o.c === 'darkM' ? '' : '/' + o.n})`;
function hud() {
  const R = G.ride, m = R.me[0]; if (hudT < .03) return; const dt = hudT; hudT = 0; const T = Math.ceil(R.time); if (R.L.time && G.lt !== T) { G.lt = T; $('clk').textContent = `${Math.floor(T / 60)}:${String(T % 60).padStart(2, '0')}`; $('clk').classList.toggle('low', T < 11); if (T < 6 && T > 0 && R.state === 'go') audio.count(1) } else if (!R.L.time) $('clk').textContent = `${Math.floor(R.level / 60)}:${String(Math.floor(R.level % 60)).padStart(2, '0')}`;
  if (G.multi) { R.me.forEach((r, i) => { const v = $('vs').children[i]; v.firstChild.textContent = rs(r.money) + (R.mult(r) > 1 ? '  ×' + R.mult(r) : ''); drawBalance(v.querySelector('.w'), r, R); drawGauge(v.querySelector('.g'), r, R); if (r.pad) sendHud(r) }); return }
  G.sm = G.sm == null || m.money < G.sm ? m.money : G.sm + (m.money - G.sm) * Math.min(1, dt * 9); $('cash').textContent = rs(Math.abs(G.sm - m.money) < 2 ? m.money : G.sm); const x = R.mult(m), j = m.josh * 4.999; $('joX').textContent = '×' + x; $('joB').style.width = (x >= 5 ? 100 : (j % 1) * 100) + '%'; $('josh').classList.toggle('hot', x > 2);
  if (R.L.hearts) [...$('lives').children].forEach((e, i) => e.classList.toggle('x', i >= R.L.hearts - m.falls)); drawGauge($('gauge'), m, R); drawBalance($('bal'), m, R); $('bal').classList.toggle('on', m.st > 0); drawStrip($('strip'), m, R); if (m.pad) sendHud(m);
  const A = R.ask; $('ask').classList.toggle('on', !!A); if (A) { $('askT').textContent = STUNTS[A.k].n; $('ask').style.setProperty('--w', A.t / A.T * 100 + '%') }
  if (R.L.win) [R.L.win, R.L.mis].forEach((o, i) => {
    const e = $(i ? 'm2' : 'm1'), v = R.val(m, o), dn = v >= o.n; let t = fmt(o, v); if (o.c === 'lead') { const tn = R.r.find(q => q.role === 'rival'); t = `${o.t} (he has ${rs(tn.money)})` } if (e.firstChild.textContent !== t) e.firstChild.textContent = t; e.querySelector('i').style.width = cl(v / o.n, 0, 1) * 100 + '%'; e.classList.toggle('done', dn && o.c !== 'clean'); e.classList.toggle('bad', o.c === 'clean' && !dn);
    if (dn && !G.gd[i] && o.c !== 'clean' && o.c !== 'lead') { G.gd[i] = 1; audio.star(2); if (R.state === 'go') setTimeout(() => live() && R.state === 'go' && call(i ? 'Extra star!' : 'Show saved!', i ? o.t : 'Now make money until the bell'), 900) }
  });
  if (isTouch) { $('stkI').style.transform = `translateX(${m.in.steer * 42}px)`; $('bS').classList.toggle('rdy', !m.st && m.v > R.vg * 1.06 && m.p.a > 1.45); $('bN').classList.toggle('hot', R.near(m)) }
}
const sendHud = r => { const n = performance.now(); if (n - (r.pad.ht || 0) < 260) return; r.pad.ht = n; pads('hud', { m: r.money, w: r.v < 10.2 && r.p.a > 1.2 || r.bo > .6 ? 1 : 0 }, r.pad.id) };
const tiltLabel = () => { $('tiltB').textContent = 'Tilt: ' + (input.tilt ? 'on' : 'off'); document.body.classList.toggle('tilt', input.tilt) };
$('tiltB').onclick = async () => { audio.ui(); const v = !input.tilt; if (!(await input.setTilt(v))) hint('Motion is blocked for this site'); else hint(v ? 'Turn the phone like a handlebar: right goes up' : 'Left thumb steers: right goes up'); store.set('tilt', input.tilt); tiltLabel() };

// ---------------------------------------------------------------- home, map, intro
const setViews = n => { if (g.n !== n) g.views(n) };
async function demo(l) { if (!(await fresh({ ...l, time: 0, ask: 0, dark: 0, max: 3 }, null, { demo: 1 }))) return false; G.kind = 'demo'; G.mode = 'home'; G.paused = false; for (let i = 0; i < 420; i++) { G.ride.think(G.ride.me[0], 1 / 60); G.ride.step(1 / 60) } for (let i = 0; i < 30; i++) step(1 / 40, false); return true }
async function home() {
  G.multi = null; document.body.classList.remove('multi', 'done'); setViews(1); G.state = 'home'; const done = LEVELS.filter(l => stars[l.id] & 1).length, l = LEVELS[Q.get('home') ? +Q.get('home') - 1 : Math.min(done, 11)]; $('bStory').textContent = done ? 'Continue the story' : 'Start the story'; $('bNight').style.display = done > 2 ? '' : 'none'; show('home'); await stage(l.place); if (G.state !== 'home') return; audio.play(l.place); audio.playing = 1; if (await demo(l)) loading(false);
}
let mapDirty; const drawMapSoon = () => { clearTimeout(mapDirty); mapDirty = setTimeout(() => { if (G.scr === 'map') openMap(true) }, 150) };
function openMap(keep) {
  G.state = 'map'; audio.quiet(); show('map'); $('mapN').innerHTML = `<i class="star y"></i> ${total()} / ${MAXS}`; const w = $('mapW'), vert = innerWidth < innerHeight || innerWidth < 760, S = $('mapS'), bw = vert ? innerWidth : Math.max(780, innerWidth * .68), bh = vert ? 800 : innerHeight; w.innerHTML = ''; w.style.width = (vert ? bw : bw * 4) + 'px'; w.style.height = (vert ? bh * 4 : bh) + 'px'; let path = '', cur = null; const pts = [];
  PLACE_ORDER.forEach((pid, i) => {
    const P = PLACES[pid], ls = LEVELS.filter(l => l.place === pid), b = el('div', 'band' + (open(ls[0]) ? '' : ' lock')); b.style.cssText = `left:${vert ? 0 : i * bw}px;top:${vert ? i * bh : 0}px;width:${bw + 1}px;height:${bh + 1}px;background-image:url(img/m-${pid}.webp);--shade:linear-gradient(${vert ? '180deg' : '90deg'},#1c0c09e0,#1c0c0933 24%,#1c0c0933 76%,#1c0c09e0)`; b.innerHTML = `<h2 style="${vert && i ? 'right:20px;text-align:right' : `left:${vert ? 24 : 40}px`};${vert ? `top:${i ? 26 : 88}px` : 'bottom:30px'}">${P.name}<small>${P.sub}</small></h2>`; w.append(b);
    ls.forEach((l, k) => { const u = (k + .2) / 2.6, x = vert ? bw * (.5 + .24 * Math.sin((i * 3 + k) * 1.9 + .6)) : i * bw + bw * (u * .92 + .04), y = vert ? i * bh + 196 + k * 216 : bh * (.47 + .15 * Math.sin((i * 3 + k) * 1.75)); pts.push([x, y]); const ok = open(l), now = ok && !(stars[l.id] & 1), n = el('button', 'nd ' + (ok ? now ? 'now' : 'done' : 'lock'), `<u>${l.id}</u><span>${l.name}</span>${starRow(stars[l.id] || 0)}`); n.style.left = x + 'px'; n.style.top = y + 'px'; n.disabled = !ok; n.onclick = () => { audio.unlock(); audio.ui(); intro(l) }; w.append(n); if (now || l.id === 12 && !cur) cur = [x, y] });
  });
  pts.forEach((p, i) => { if (!i) { path = `M${p}`; return } const q = pts[i - 1]; path += vert ? ` C${q[0]},${(q[1] + p[1]) / 2} ${p[0]},${(q[1] + p[1]) / 2} ${p}` : ` C${(q[0] + p[0]) / 2},${q[1]} ${(q[0] + p[0]) / 2},${p[1]} ${p}` });
  w.insertAdjacentHTML('beforeend', `<svg width="100%" height="100%"><path d="${path}" fill="none" stroke="#1c0c09aa" stroke-width="14" stroke-linecap="round"/><path d="${path}" fill="none" stroke="#f2b01e" stroke-width="5" stroke-dasharray="14 12" stroke-linecap="round"/></svg>`); if (!keep && cur) { S.scrollLeft = cur[0] - innerWidth / 2; S.scrollTop = cur[1] - innerHeight / 2 }
}
const CTL = () => isTouch ? [['touch', 'Fingers'], ['tilt', 'Tilt'], ['cam', 'Camera']] : [['keys', 'Keyboard'], ['phone', 'Phone'], ['cam', 'Camera']];
const HELP = () => ({ touch: input.tilt ? 'Turn the phone like a handlebar: right goes up the wall. Right thumb: gas, stunt, grab.' : 'Left thumb steers: right goes up the wall. Right thumb: gas, stunt, grab.', keys: 'Up is gas. Right goes up the wall, left goes down. Hold Space for a stunt, Enter grabs a note.', phone: 'Turn the phone like a handlebar. Gas and grab under your right thumb, stunt under your left.', cam: 'Hold two fists like a handlebar and turn, or lean. One hand up grabs. Both hands up is the stunt.' }[ctl]);
function ctlRow() { const box = $('inC'); box.innerHTML = ''; for (const [k, t] of CTL()) { const b = el('button', (k === 'tilt' ? input.tilt && ctl === 'touch' : k === 'touch' ? ctl === 'touch' && !input.tilt : ctl === k) ? 'on' : '', t); b.onclick = () => { audio.ui(); pick(k) }; box.append(b) } $('inH').textContent = HELP() }
async function pick(k) {
  const back = () => { G.state = 'intro'; show('intro'); ctlRow() }; if (k === 'tilt') { if (!(await input.setTilt(true))) { $('inH').textContent = 'Motion is blocked for this site. Allow it in the browser settings, or steer with your thumb.'; return } ctl = 'touch' } else if (k === 'touch') { await input.setTilt(false); ctl = k } else if (k === 'phone') { if (!G.pads.size) return room(() => { ctl = 'phone'; stopCam(); back() }, back, true); ctl = k } else if (k === 'cam') return webcam(() => { ctl = 'cam'; back() }, back); else ctl = k;
  stopCam(); if (isTouch) store.set('tilt', input.tilt); tiltLabel(); ctlRow();
}
async function intro(l) {
  G.multi = null; setViews(1); G.state = 'intro'; await stage(l.place); if (G.state !== 'intro') return; audio.play(l.place); audio.playing = 1; if (!(await demo(l))) return; G.L = l; show('intro'); loading(false); $('inT').textContent = l.name; const v = stars[l.id] || 0, best = store.get('night', 0);
  $('inK').textContent = l.endless ? best ? `Best night: ${rs(best)}` : 'Three falls and the night is over' : `Show ${l.id} · ${l.time} seconds · stunts up to ${STUNTS[l.max].n}`; $('inP').style.backgroundImage = face(l.who || 'chacha'); $('inW').textContent = FACES[l.who || 'chacha']; $('inS').textContent = l.say || 'No bell tonight. Ride until you drop, and bring me the money.';
  $('inG').innerHTML = l.endless ? '' : [[1, l.win.t], [2, l.mis.t], [4, `Earn ${rs(l.gold)}`]].map(([b, t]) => `<div class="goal"><i class="star${v & b ? ' y' : ''}"></i>${t}</div>`).join(''); ctlRow();
}
async function start(l, players = null) {
  G.multi = players && players.length > 1 ? players : null; const r = await fresh(l, players); if (!r) return; G.players = players; setViews(players ? players.length : 1); if (Q.get('auto')) r.me.forEach(m => { m.auto = 1; m.skill = +Q.get('auto') || .9 });
  G.kind = 'show'; G.state = 'play'; G.mode = 'race'; G.paused = false; G.camN = 0; G.sm = null; G.lt = null; input.clear(); hudT = 9; show(null); hudStart(); pads('idle', { s: 'Get ready' }); if (l.id === 1 && solo() && !(stars[1] & 1)) G.coach = { i: 0, on: 0, t: 0, l: LESSONS() };
}

// ---------------------------------------------------------------- the end of a show
function finish(why) {
  const R = G.ride, l = R.L, r = R.me[0]; G.mode = 'finish'; G.coach = null; G.pwT = 1; hint(''); document.body.classList.add('done'); audio.quiet(); const wait = f => setTimeout(f, Q.has('stop') ? 1e8 : 2600);
  if (G.multi) { audio.win(true); audio.roar(.7, 3); G.party = 12; call('The bell!'); pads('idle', { t: 'Show over', s: 'Look at the big screen' }); G.panel = overMulti; wait(() => G.state === 'play' && overMulti()); return }
  const win = l.endless ? why !== 'quit' && r.money > store.get('night', 0) : R.val(r, l.win) >= l.win.n, got = l.endless ? 0 : win ? 1 | (R.val(r, l.mis) >= l.mis.n ? 2 : 0) | (r.money >= l.gold ? 4 : 0) : 0;
  audio.win(win); audio.roar(win ? .8 : .3, win ? 3.4 : 1.6); if (win) { G.party = 12; G.show.excite(12); G.show.shower(0, 26) } call(l.endless ? 'What a night!' : win ? 'What a show!' : 'The bell!'); pads('idle', { t: win ? 'What a show!' : 'Next time!', s: 'Look at the big screen' });
  const b4 = total(); if (l.endless) { if (win) store.set('night', r.money) } else { stars[l.id] = (stars[l.id] || 0) | got; store.set('stars', stars); ease[l.id] = win ? 0 : (ease[l.id] || 0) + 1; store.set('ease', ease) } const nw = BIKES.find(b => b.stars > b4 && b.stars <= total()), keep = Math.round(r.money / 3); purse += keep; store.set('purse', purse);
  const panel = G.panel = () => {
    if (G.state !== 'play') return; G.state = 'over'; show('over'); $('ovT').textContent = l.endless ? win ? 'Your best night' : 'Lights out' : win ? l.id === 12 ? 'The well is saved' : 'The crowd goes wild' : 'They want more'; $('ovSt').innerHTML = l.endless ? '' : [1, 2, 4].map((b, i) => `<i class="star${got & b ? ' y' : ''}" style="animation-delay:${i * .16}s"></i>`).join(''); $('ovK').style.display = ''; $('ovP').style.backgroundImage = face(l.who || 'chacha'); $('ovSay').textContent = l.endless ? `${Math.floor(R.level / 60)} min ${Math.floor(R.level % 60)} s on the wall. ${win ? 'Nobody went home!' : `The best night is still ${rs(store.get('night', 0))}.`}` : win ? l.won : l.lost;
    $('ovL').innerHTML = l.endless ? '' : [[1, l.win], [2, l.mis], [4, { t: `Earn ${rs(l.gold)}` }]].map(([b, o]) => `<div class="goal"><i class="star${got & b ? ' y' : ''}"></i>${o.t}</div>`).join(''); $('ovF').innerHTML = `<span><b>${rs(r.money)}</b>earned</span><span><b>${r.n.notes}</b>notes</span><span><b>${r.n.peak ? STUNTS[r.n.peak].n : 'None'}</b>best stunt</span>`; $('ovN').textContent = (nw ? `New bike in the garage: ${nw.name}. ` : '') + `Your third, ${rs(keep)}, goes to the garage.`;
    const nx = LEVELS[l.id]; $('bNext').textContent = l.endless || !win ? 'Try again' : l.id === 12 ? 'All-Night Show' : 'Next show'; $('bNext').onclick = () => { audio.ui(); l.endless || !win ? start(l) : l.id === 12 ? intro(ENDLESS) : intro(nx) }; $('bAgain').style.display = win && !l.endless ? '' : 'none'; $('bAgain').onclick = () => { audio.ui(); start(l) }; $('bMap').textContent = l.endless ? 'Home' : 'Map'; got && [0, 1, 2].slice(0, bits(got)).forEach(i => setTimeout(() => audio.star(i), i * 160));
  }; wait(panel);
}
function overMulti() {
  const R = G.ride, o = [...R.me].sort((a, b) => b.money - a.money); G.state = 'over'; show('over'); $('ovT').textContent = `${o[0].name} owns the wall`; $('ovSt').innerHTML = ''; $('ovK').style.display = 'none'; $('ovL').innerHTML = ''; o.forEach((r, i) => { const e = el('div', 'pl', `<b>${i + 1}</b><span></span><em>${rs(r.money)}</em>`); e.style.setProperty('--c', r.bike[0]); e.querySelector('span').textContent = r.name; $('ovL').append(e) });
  $('ovF').innerHTML = ''; $('ovN').textContent = ''; $('bNext').textContent = 'Again'; $('bNext').onclick = () => { audio.ui(); start(R.L, G.players) }; $('bAgain').style.display = 'none'; $('bMap').textContent = 'Home';
}
function pause(p) { if (G.state !== 'play' || G.kind !== 'show' || p === !!G.paused || G.ride.state === 'over') return; G.paused = p; input.clear(); show(p ? 'pause' : null); if (p) audio.quiet(); pads(p ? 'idle' : 'go', { s: 'Paused' }) }
function leave() { G.paused = false; audio.quiet(); pads('idle', { s: 'Start the show on the big screen' }); G.L.id && !G.multi ? openMap() : home() }

// ---------------------------------------------------------------- garage
async function shed() { G.state = 'shed'; show('shed'); await stage(G.place || 'mela'); if (G.state !== 'shed') return; if (!(await demo({ ...LEVELS[0], place: G.place, cast: [], notes: 0, max: 1 }))) return; loading(false); shedDraw() }
function shedDraw() {
  $('shN').textContent = rs(purse); const b0 = G.show && G.show.m[0]; if (b0 && b0.paint) b0.paint(bike.c); const S = stats(), bar = (v, e) => `<em>${[0, 1, 2, 3, 4, 5].map(i => `<i class="${i < v ? i >= v - e ? 'x' : 'y' : ''}"></i>`).join('')}</em>`, a = $('shU'); a.innerHTML = '';
  UPS.forEach((u, i) => { const v = ups[u.id], max = v >= 3, e = el('button', 'up' + (!max && purse >= u.cost[v] ? ' can' : ''), `<b>${u.name}</b>${bar(S[i], v)}<span>${u.d}</span><strong>${max ? 'Full' : rs(u.cost[v])}</strong>`); e.disabled = max || purse < u.cost[v]; e.onclick = () => { purse -= u.cost[v]; ups[u.id]++; store.set('purse', purse); store.set('ups', ups); audio.star(2); shedDraw() }; a.append(e) });
  const b = $('shS'); b.innerHTML = ''; for (const s of BIKES) { const ok = total() >= s.stars, e = el('button', 'sk' + (s === bike ? ' on' : '') + (ok ? '' : ' lock'), `<i style="background:linear-gradient(115deg,${s.c[0]} 0 52%,${s.c[1]} 52% 66%,${s.c[2]} 66%)"></i><b>${s.name}</b><span>${ok ? ['Engine', 'Tyres', 'Seat'].map((n, i) => n + ' ' + s.s[i]).join(', ') : s.stars + ' stars'}</span>`); e.disabled = !ok; e.onclick = () => { bike = s; store.set('bike', s.id); audio.bank(2); shedDraw() }; b.append(e) }
}

// ---------------------------------------------------------------- phones as handlebars, up to four on one screen
const LINK = c => location.origin + location.pathname + (Q.get('peer') ? '?peer=' + Q.get('peer') : '') + '#join-' + c, esc = s => String(s || '').replace(/[<>&"]/g, '').slice(0, 10);
async function qr(url) { try { if (!window.qrcode) await new Promise((a, b) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = a; s.onerror = b; document.head.append(s) }); const q = window.qrcode(0, 'M'); q.addData(url); q.make(); return `<div class="qr">${q.createSvgTag({ scalable: true, margin: 2 })}</div>` } catch (e) { return '' } }
const card = (t, b, btns) => { $('jnT').textContent = t; $('jnB').innerHTML = b; $('jnE').textContent = ''; const r = $('jnR'); r.innerHTML = ''; for (const [x, f, c] of btns) { const q = el('button', 'btn ' + (c || ''), x); q.onclick = () => { audio.unlock(); audio.ui(); f(q) }; r.append(q) } show('join') };
async function room(ok, back, one) {
  const { host, newCode } = await import('./net.js?v=1'), T = one ? 'Use your phone' : 'Ride with friends'; G.state = 'join'; card(T, '<p class="say">Opening a room…</p>', [['Back', back, 'line']]); if (!G.big) { G.code = Q.get('code') || newCode(); try { G.big = await host(G.code) } catch (e) { $('jnE').textContent = 'Could not open a room. Check the internet and try again.'; return } wire() } if (G.state !== 'join') return;
  const P = G.fp = G.fp || 'mela', kbT = () => G.kb ? 'Keyboard rider: on' : 'Add a keyboard rider'; card(T, `<div class="jq">${await qr(LINK(G.code))}<p class="say">Point a phone’s camera at this square and open the link${one ? '' : '. Up to 4 riders, one wall'}.<br>Or open Maut Ka Kuan on the phone, tap <b>Ride with friends</b> and type<b class="code4">${G.code}</b></p></div><div class="crewL" id="crewL"></div>${one ? '' : `<div class="seg" id="plS">${PLACE_ORDER.map(p => `<button data-p="${p}" class="${p === P ? 'on' : ''}">${PLACES[p].name}</button>`).join('')}</div>`}`, [[one ? 'Ride' : 'Start the show', () => { if (G.pads.size + (G.kb && !one ? 1 : 0) >= (one ? 1 : 2)) ok(); else $('jnE').textContent = one ? 'No phone has joined yet.' : 'Two riders are needed: phones, or one phone and the keyboard.' }], ...(one ? [] : [[kbT(), b => { G.kb = !G.kb; b.textContent = kbT(); G.onPads() }, 'line']]), ['Back', back, 'line']]);
  document.querySelectorAll('#plS button').forEach(b => { b.onclick = () => { audio.ui(); G.fp = b.dataset.p; document.querySelectorAll('#plS button').forEach(x => x.classList.toggle('on', x === b)) } }); G.onPads = () => { const c = $('crewL'); if (c) c.innerHTML = [...G.pads.values()].map(p => `<span style="--c:${p.c}">${p.name}</span>`).join('') + (G.kb && !one ? '<span style="--c:#8a7a6a">Keyboard</span>' : '') || 'Waiting for the first phone…' }; G.onPads();
}
function wire() {
  const n = G.big; n.on('ready', (d, id) => {
    if (!G.pads.has(id)) { if (G.pads.size >= 4) return n.emit('idle', { t: 'The wall is full', s: 'Four riders are already in' }, id); const used = [...G.pads.values()].map(p => p.k0), k0 = [0, 1, 2, 3].find(k => !used.includes(k)), pr = n.peers().find(p => p.id === id); G.pads.set(id, { id, k0, c: LOOKS[k0][1][0], name: esc(pr && pr.p.name) || 'Rider ' + (k0 + 1), s: 0, g: 0, k: 0, h: 0, n: 0, seen: 0 }); audio.star(1) }
    const p = G.pads.get(id); p.seen = performance.now(); n.emit('you', { c: p.c, n: p.name }, id); if (G.state === 'play') n.emit('go', {}, id); else n.emit('idle', { s: 'Start the show on the big screen' }, id); G.onPads && G.onPads(); if (G.scr === 'intro') ctlRow();
  });
  n.on('i', (d, id) => { const p = G.pads.get(id); if (!p) return; p.seen = performance.now(); p.s = cl(+d.s || 0, -1, 1); p.g = d.g ? 1 : 0; p.k = d.k ? 1 : 0; p.h = d.h ? 1 : 0 }); n.on('grab', (d, id) => { const p = G.pads.get(id); if (p) p.n = 1 });
  n.onPeers(ps => { let gone = false; for (const id of [...G.pads.keys()]) if (!ps.some(p => p.id === id)) { G.pads.delete(id); gone = true } if (gone) { G.onPads && G.onPads(); if (G.state === 'play') hint('A phone left. Open the link again to come back', 5000) } });
}
async function crew() {
  if (isTouch) return join(); await room(async () => { const P = [...G.pads.values()].slice(0, G.kb ? 3 : 4).map(p => ({ name: p.name, look: LOOKS[p.k0][0], bike: LOOKS[p.k0][1], stats: [2, 2, 2], pad: p })); if (G.kb) { const k = [0, 1, 2, 3].find(k => !P.some(p => p.look === LOOKS[k][0])); P.push({ name: 'Keyboard', look: LOOKS[k][0], bike: LOOKS[k][1], stats: [2, 2, 2] }) } const pl = G.fp || 'mela'; G.state = 'quick'; stopCam(); await stage(pl); loading(false); audio.play(pl); ctl = G.pads.size ? 'phone' : 'keys'; start({ ...DUEL, place: pl }, P) }, home);
}
function join(msg) {
  G.state = 'join'; card('Ride with friends', `<p class="say">Open Maut Ka Kuan on a laptop or TV and tap <b>Ride with friends</b>. Your phone becomes the handlebar. Type the code it shows.</p><p style="margin-bottom:10px"><input class="nm" id="nmI" maxlength="10" placeholder="Your name" value="${esc(store.get('name', ''))}"></p><p style="margin-bottom:12px"><input class="code" id="codeI" maxlength="4" placeholder="CODE" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code"></p>`, [['Join', () => { const c = $('codeI').value.trim().toUpperCase(); store.set('name', esc($('nmI').value)); if (c.length === 4) bePad(c); else $('jnE').textContent = 'The code has 4 letters.' }], ['Back', () => G.A ? home() : location.replace(location.pathname + location.search), 'line']]); if (msg) $('jnE').textContent = msg;
}
async function bePad(c) { G.state = 'pad'; show('pad'); audio.quiet(); audio.stopMusic(); const { startPad } = await import('./pad.js?v=1'); G.pad = await startPad(c, store.get('name', ''), w => { show(null); join(w === 'no screen with that code' ? 'No room with that code. Check the letters.' : 'Could not connect. Try again.') }) }

// ---------------------------------------------------------------- camera
function stopCam() { if (G.camr) { G.camr.stop(); G.camr = null } $('camDock').style.display = 'none' }
async function webcam(ok, back) {
  show('camS'); const { makeWebcam } = await import('./webcam.js?v=1'), c = G.camr = G.camr || makeWebcam(), box = $('cmP'), s = t => { $('cmS').textContent = t }, B = $('bCamGo'); box.innerHTML = ''; c.preview.style.cssText = 'width:100%;max-width:320px;border-radius:6px;display:block'; box.append(c.preview); B.disabled = true; $('bCamX').onclick = () => { stopCam(); ctl = isTouch ? 'touch' : 'keys'; back() };
  B.onclick = () => { audio.ui(); $('camDock').innerHTML = ''; c.preview.style.cssText = ''; $('camDock').append(c.preview); $('camDock').style.display = 'block'; ok() }; c.hand.onGrab = () => { if (live()) G.camN = 1; else audio.whoosh() };
  try { await c.start(s) } catch (e) { s(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site and try again.' : e.message === 'no camera' ? 'No camera found on this device.' : 'The camera did not start. Close other apps that use it and try again.'); return } s('Hold two fists in front of you like a handlebar and turn it, or just lean. The gas opens by itself. One hand up grabs a note. Both hands up is the stunt: bring them down to finish it.'); B.disabled = false;
}

// ---------------------------------------------------------------- buttons and the loop
tap('bStory', () => openMap()); tap('bCrew', crew); tap('bNight', () => intro(ENDLESS)); tap('bShed', shed); document.querySelectorAll('[data-home]').forEach(b => { b.onclick = () => { audio.ui(); home() } }); tap('bGo', () => start(G.L)); tap('bBack', () => G.L.endless ? home() : openMap()); tap('bMap', () => { G.party = 0; G.multi || G.L.endless ? home() : openMap() }); tap('bPause', () => pause(true)); tap('bRes', () => pause(false)); tap('bQuit', leave);
const snd = () => { $('sndW').style.display = audio.on ? '' : 'none'; $('musX').style.display = audio.music ? 'none' : ''; $('bSnd2').textContent = 'Sound: ' + (audio.on ? 'on' : 'off'); $('bMus2').textContent = 'Music: ' + (audio.music ? 'on' : 'off') }; for (const b of ['bSnd', 'bSnd2']) tap(b, () => { audio.on = !audio.on; snd() }); for (const b of ['bMus', 'bMus2']) tap(b, () => { audio.music = !audio.music; snd() }); snd();
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') { if (e.code === 'Enter' && G.scr === 'join') $('jnR').firstChild.click(); return } if (e.code === 'Escape' || e.code === 'KeyP') pause(G.scr !== 'pause'); else if (e.code === 'Enter' && !e.repeat && !e.target.closest('button')) { if (G.scr === 'intro') $('bGo').click(); else if (G.scr === 'over') $('bNext').click(); else if (G.scr === 'pause') pause(false) } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.quiet(); if (G.state === 'play' && !Q.get('auto')) pause(true) } });
G.api = { intro, start, openMap, home, stage, shed, room, crew, bePad, join, webcam, LEVELS, ENDLESS, DUEL, PLACES, LOOKS, fresh, pause, finish, set ctl(v) { ctl = v }, get ctl() { return ctl }, draw };
let last = 0; function loop(t) { requestAnimationFrame(loop); const ms = t - last; last = t; if (Q.has('stop') || ['map', 'pad'].includes(G.state) || !G.A || busy) return; g.pace(ms); step(Math.min(.05, ms / 1000) * G.speed) }
(async () => {
  const h = location.hash.match(/^#join-([a-z]{4})$/i); if (h) { loading(false); bePad(h[1].toUpperCase()); return } if (store.get('tilt', false) && isTouch && !(window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission)) await input.setTilt(true); tiltLabel(); requestAnimationFrame(loop);
  try { if (Q.get('level')) { const l = +Q.get('level') ? LEVELS[+Q.get('level') - 1] : ENDLESS; if (Q.has('go')) { G.state = 'intro'; await stage(l.place); await start(l); loading(false) } else await intro(l) } else await home() } catch (e) { console.error(e); loading(true, 'Something did not load. Check the internet and reload.'); return } window.ready = true;
})();
