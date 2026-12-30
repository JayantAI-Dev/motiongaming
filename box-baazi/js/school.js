// The camera school: short films of every move, then practice with a coach for as many balls as the player wants.
// The match itself is the usual one with L.practice set: easy balls, no overs, no wickets, no cards.
import { LESSONS } from './commentary.js?v=13';
import { shotName } from './motion.js?v=13';
const $ = id => document.getElementById(id), IDS = { bat: Object.keys(LESSONS).filter(k => LESSONS[k].of === 'bat'), bowl: Object.keys(LESSONS).filter(k => LESSONS[k].of === 'bowl') }, side = a => a < -.3 ? 'leg' : a > .3 ? 'off' : 'straight';

// What to try, in order. ok(x) says whether a ball (or a movement of the ring) counts. The last one never ends.
const DRILLS = {
  bat: [
    { k: 'straight', t: 'Swing straight down', n: 2, ok: h => h.hit && side(h.aim) === 'straight', no: h => `That went to the ${side(h.aim)} side. Keep your hands in the middle.` },
    { k: 'leg', t: 'Swing to the left', n: 2, ok: h => h.hit && side(h.aim) === 'leg', no: () => 'Sweep your hands further to the left.' },
    { k: 'off', t: 'Swing to the right', n: 2, ok: h => h.hit && side(h.aim) === 'off', no: () => 'Sweep your hands further to the right.' },
    { k: 'loft', t: 'Swing upwards, over the fielders', n: 2, ok: h => h.hit && h.loft > .6, no: () => 'Start lower and finish above your chest.' },
    { k: 'step', t: 'Step to one side, then hit', n: 1, ok: h => h.hit && Math.abs(h.x) > .2, no: () => 'Take a small step before the ball comes.' },
    { k: 'straight', t: 'Free practice. Hit it anywhere', n: 0 }],
  bowl: [
    { k: 'aim', t: 'Move the ring to', n: 2, spots: ['Yorker', 'Short'] },
    { k: 'lock', t: 'Close your fist to lock the ring', n: 1 },
    { k: 'bowl', t: 'Swing the other arm over', n: 2, ok: b => b.bowl },
    { k: 'speed', t: 'Bowl a fast one. Swing hard', n: 1, ok: b => b.bowl && b.p >= .7, no: () => 'Your arm needs to go over faster.' },
    { k: 'speed', t: 'Now a slow one, for spin', n: 1, ok: b => b.bowl && b.p < .42, no: () => 'Bring your arm over more gently.' },
    { k: 'aim', t: 'Free practice. Bowl what you like', n: 0 }],
};

// g: what main.js lends us
export function makeSchool(g) {
  const { audio, show } = g; let of = 'bat', at = 0, away = false, back = null, was = null, P = null, lineT = 0, hintT = 0; const film = (v, k) => { const s = `vid/${k}.mp4`; if (v.getAttribute('src') !== s) { v.setAttribute('src', s); v.load() } const p = v.play(); if (p) p.catch(() => { }) };

  // ---------------- the films
  function lesson(i, talk = true) {
    const l = IDS[of]; at = Math.max(0, Math.min(l.length - 1, i)); const k = l[at], L = LESSONS[k]; film($('sV'), k); $('sL').textContent = `${of === 'bat' ? 'Batting' : 'Bowling'}, move ${at + 1} of ${l.length}`; $('sT').textContent = L.t; $('sS').innerHTML = L.s.map(x => `<li>${x}</li>`).join(''); $('sD').innerHTML = l.map((_, j) => `<button aria-label="Move ${j + 1}" class="${j === at ? 'on' : ''}"></button>`).join(''); $('sD').querySelectorAll('button').forEach((b, j) => b.onclick = () => { audio.click(); lesson(j) });
    document.querySelectorAll('#sG2 button').forEach(b => b.classList.toggle('on', b.dataset.g === of)); $('sB').disabled = !at; $('sN').style.display = at < l.length - 1 ? '' : 'none'; $('sG').textContent = of === 'bat' ? 'Practise batting' : 'Practise bowling'; $('sG').classList.toggle('g', at < l.length - 1); if (talk && !away) audio.teach(k);
  }
  function open(group = 'bat', from = null, i = 0) { audio.init(); audio.loadTeach(); if (from !== null) back = from; of = group; show('sch'); lesson(i) }
  function close() { $('sV').pause(); audio.quiet(); const b = back; back = null; b ? b() : g.home() }
  // a phone held the wrong way: the film and the voice wait for it
  function turned(v) { away = v; if (v) { $('sV').pause(); audio.quiet() } else { $('sV').currentTime = 0; lesson(at) } }
  $('sX').onclick = () => { audio.click(); close() }; $('sB').onclick = () => { audio.click(); lesson(at - 1) }; $('sN').onclick = () => { audio.click(); lesson(at + 1) }; $('sR').onclick = $('sV').onclick = () => { $('sV').currentTime = 0; lesson(at) }; document.querySelectorAll('#sG2 button').forEach(b => b.onclick = () => { audio.click(); of = b.dataset.g; lesson(0) }); $('sG').onclick = () => { audio.click(); $('sV').pause(); practise(of, 0, IDS[of][at]) };

  // ---------------- practice
  const slow = () => !P || P.pace === 0;
  function practise(group, pace = 0, k = '') {
    of = group; if (was === null) was = g.ctl(); P = { of, i: 0, n: 0, pace, balls: 0, hits: 0 }; document.body.classList.add('prac');
    g.play({ place: g.place(), opp: 'nets', kind: group, balls: 1e6, target: 0, wkts: 1e6, pace: pace ? .7 : 0, m: { k: 'none' }, noArg: true, quick: true, practice: true, title: 'Camera school' }); say(''); drill(Math.max(0, DRILLS[of].findIndex(d => d.k === k)));
  }
  const D = () => DRILLS[P.of][P.i];
  function drill(i) { P.i = Math.min(i, DRILLS[P.of].length - 1); P.n = 0; film($('coV'), D().k); if (D().n) audio.teach(D().k); ui() }
  function ui() { const d = D(); $('coL').textContent = d.n ? `Move ${P.i + 1} of ${DRILLS[P.of].length - 1}` : 'No limit'; $('coT').textContent = d.spots ? `${d.t}: ${d.spots[P.n] || d.spots.at(-1)}` : d.t; $('coC').innerHTML = d.n ? Array.from({ length: d.n }, (_, i) => `<i class="${i < P.n ? 'on' : ''}">${i < P.n ? '✓' : ''}</i>`).join('') : `<span>${P.balls} ball${P.balls === 1 ? '' : 's'}${P.of === 'bat' ? `, ${P.hits} hit` : ''}</span>`; $('coN').style.display = d.n ? '' : 'none'; $('coP').style.display = P.of === 'bat' ? '' : 'none'; $('coP').textContent = slow() ? 'Make it faster' : 'Make it slower'; $('coW').textContent = P.of === 'bat' ? 'Try bowling' : 'Try batting' }
  function say(t, good, hold = 3.6) { lineT = t ? hold : 0; const e = $('coF'); e.textContent = t; e.className = good === true ? 'ok' : good === false ? 'no' : '' }
  function point(good) {     // one more done
    P.n++; audio.bonus(); if (P.n < D().n) return ui(); g.call('GOT IT!', DRILLS[P.of][P.i + 1].n ? 'Next move' : 'Now play as long as you like'); const p = P; ui(); p.wait = 1.6;
  }
  function judge(x) { const d = D(); if (P.wait || !d.n || !d.ok) return true; if (d.ok(x)) { point(); return true } return false }
  // which way the bat was early or late
  const when = dt => Math.abs(dt || 0) < .07 ? '' : dt < 0 ? ' A little early.' : ' A little late.';
  function ev(t, d) {
    if (!P) return; const M = g.M();
    if (t === 'release') { P.air = P.lost = false; P.dt = null; P.hit = null } else if (t === 'hit' && d.bat) { P.hit = { hit: !d.edge, aim: d.aim, loft: d.loft, x: M.batX, pct: d.pct } }
    else if (t === 'ball') {
      P.big = null; P.balls++; if (P.of === 'bat') {
        const h = P.hit; if (h) { P.hits++; const ok = judge(h), s = `${shotName(h.aim, h.loft)}. ${h.pct}% timing.`; if (!h.hit) say('Off the edge.' + (when(P.dt) || ' Watch the ring.'), false); else say(ok ? s + (h.pct < 80 ? when(P.dt) : '') : s + ' ' + D().no(h), ok) }
        else if (P.dt != null && Math.abs(P.dt) > .02) { P.big = P.dt < 0 ? ['TOO EARLY', 'Wait for the green ring'] : ['TOO LATE', 'Start as the ring closes']; say(P.dt < -.9 ? 'You moved your hands too soon. Keep them still until the ring is green.' : P.dt < 0 ? `${(-P.dt).toFixed(1)} seconds too early. Wait until the ring is green.` : `${P.dt.toFixed(1)} seconds too late. Start as the ring closes.`, false) } else { P.big = P.lost ? ['HANDS?', 'Step back so I can see them'] : P.air ? ['TOO EARLY', 'Wait for the ball'] : ['SWING!', 'When the ring is green']; say(P.lost ? 'I lost your hands. Step back a little, and keep them in the picture.' : P.air ? 'You swung before the ball came. Wait for the ring.' : 'No swing seen. Make one quick swing when the ring is green.', false) }
      } else if (d.out) say('Wicket! ' + (P.said || ''), true); ui();
    } else if (t === 'aim') { P.said = '' }
  }
  // a swing reached the game: dt = seconds from perfect, null when the ball was not in the air yet
  function swung(dt, o) { if (!P) return; if (dt == null) { P.air = true; if (!lineT) say(`${shotName(o.aim, o.loft)}. Good swing, now wait for the ball.`, undefined, 2) } else P.dt = dt }
  function bowled(p, locked) { if (!P) return; const M = g.M(), x = { bowl: true, p }, ok = judge(x), s = `${p >= .7 ? 'Fast arm, fast ball' : p >= .42 ? 'Medium arm, swing ball' : 'Slow arm, spin'}. ${M.lenName(M.aim.z)[0].toUpperCase() + M.lenName(M.aim.z).slice(1)}.`; P.said = s; say(ok ? s + (locked || !D().n ? '' : ' Close your fist first and the ring stays still.') : s + ' ' + D().no(x), ok, 4.5) }
  function tick(dt, cam) {
    if (!P) return; const M = g.M(), on = cam && cam.st.on; if (P.wait && (P.wait -= dt) <= 0) { P.wait = 0; drill(P.i + 1) } if (lineT > 0) lineT -= dt; hintT -= dt; const free = lineT <= 0;
    if (P.of === 'bat') {
      const see = on && cam.handsAt; if (M.state === 'flight' && !M.swung && !see) P.lost = true; if (M.state === 'wait') { if (!see) { M.wait = Math.max(M.wait, .9); if (free && hintT <= 0) { hintT = .5; say(on ? 'Step back and show both hands. The next ball waits for you.' : 'Starting the camera. The first ball waits for you.', undefined, .4) } } else if (free && hintT <= 0) { hintT = .5; say('Hands seen ✓ Get ready.', undefined, .4) } }
    } else if (M.state === 'aim') {
      const a = on && cam.arms, d = D(); if (!P.wait && d.spots && M.bandAt() === d.spots[P.n] && a && a.point && cam.point) { P.keep = (P.keep || 0) + dt; if (P.keep > .35) { P.keep = 0; point() } } else P.keep = 0; if (!P.wait && d.k === 'lock' && a && a.lock) { say('Locked. The ring stays, even when your hand moves.', true); point() }
      if (lineT <= 0 && hintT <= 0) { hintT = .4; say(!on ? 'Starting the camera.' : a.lock ? 'Locked ✓ Swing the other arm over your head.' : cam.point ? 'Hand seen ✓ Close your fist to lock the ring.' : 'Hold up one open hand, and keep the other one down.', undefined, .35) }
    }
  }
  function leave() { if (!P) return false; const o = P.of; P = null; document.body.classList.remove('prac'); $('coV').pause(); audio.quiet(); const w = was; was = null; g.setCtl(w); open(o, null, 0); return true }
  function noCam() { if (!P) return; leave(); audio.quiet(); g.toast('Practice needs the camera. Allow it in the browser, then press Practise again.', 5000) }
  $('coN').onclick = () => { audio.click(); P.wait = 0; drill(P.i + 1) }; $('coP').onclick = () => { audio.click(); P.pace = P.pace ? 0 : 1; g.M().L.pace = P.pace ? .7 : 0; ui() }; $('coW').onclick = () => { audio.click(); practise(P.of === 'bat' ? 'bowl' : 'bat', P.pace) }; $('coX').onclick = () => { audio.click(); g.quit() }; $('coV').onclick = () => { film($('coV'), D().k); audio.teach(D().k) };
  $('coach').addEventListener('click', e => { if (!e.target.closest('button,video')) $('coach').classList.toggle('open') });
  return { open, close, turned, practise, ev, swung, bowled, tick, leave, noCam, get on() { return !!P }, get P() { return P }, get big() { return P && P.big } };
}
