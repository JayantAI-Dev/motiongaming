// The phone pad for a big screen (#join-CODE). Batting: the phone is the bat; it buzzes the moment the ball
// meets the bat. It measures its own swing timing against the ball's arrival so the buzz is instant.
// Bowling: put the ring on a mini pitch, then press Spin, Swing or Fast (hold it and swing your arm over to set the speed).
// The big screen decides who does what (seats.js): each phone shows only its own player's controls.
import { join } from './net.js?v=13';
import { askMotion, createSensor, shotName, buzz, hitBuzz, motionNeedsTap } from './motion.js?v=13';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function startPad(code) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('on'));
  $('gl').style.display = 'none';
  $('pad').classList.add('on');
  let early = null, tilt = localStorage.getItem('bb-pad-tilt') !== '0';
  let net = null, view = 'join', ballId = 0, ball = null, buzzed = {}, owd = 0.05, rtts = [];
  let aim = 0, lofted = false, sensor = null, bowlAim = { x: 0.15, z: -5.5, type: 'fast' }, me = {}, bowlOn = false, pinger = 0, heard = 0, room = '', busy = false, awake = null;
  // the same phone gets the same player back after a reload
  let pid = localStorage.getItem('bb-pid'); if (!pid) { pid = Math.random().toString(36).slice(2, 10); localStorage.setItem('bb-pid', pid) }
  // a phone held as a bat is not touched for minutes: keep it from going to sleep
  const wake = () => { if (document.hidden || awake || !navigator.wakeLock) return; navigator.wakeLock.request('screen').then(l => { awake = l; l.addEventListener('release', () => { awake = null }) }).catch(() => { }) };
  document.addEventListener('pointerup', wake); document.addEventListener('visibilitychange', () => { if (!document.hidden) { wake(); if (room && performance.now() - heard > 5000) lost() } });
  const views = { join: 'pvJoin', wait: 'pvWait', bat: 'pvBat', run: 'pvRun', bowl: 'pvBowl', pick: 'pvPick', tug: 'pvTug' };
  function setView(v) { view = v; early = null; for (const k in views) $(views[k]).classList.toggle('on', k === v); if (v === 'wait') $('pdBLast').textContent = ''; tiltUI(); const mb = $('pdMotion'); if (mb) mb.style.display = v !== 'join' && v !== 'run' && tilt && !(sensor && sensor.moving) ? '' : 'none'; if (v === 'bowl') drawPitch() }
  function tiltUI() {
    $('pdTilt').querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', !i === tilt));
    $('pdTilt').style.display = view === 'bat' || view === 'wait' ? '' : 'none';
    batUI();
    $('pdAim3').style.display = tilt ? 'none' : 'flex';
    $('pdSwingTxt').textContent = tilt ? 'Watch the big screen. Swing when the ring closes. Your feet move alone.' : 'Watch the big screen. Swipe here the way you want to hit when the ring closes. Your feet move alone.';
  }
  function batUI() { const s = me.st, h = tilt ? 'SWING' : 'SWIPE'; $('pdSwH').textContent = s === 'ball' ? h + ' IT' : s === 'done' ? 'WAIT' : 'GET READY'; $('pdSwing').classList.toggle('go', s === 'ball') }
  function bowlUI() { $('pdBalls').classList.toggle('off', !bowlOn); if (bowlOn) $('pdBLast').textContent = me.magic ? '✨ Magic ball: a wicket costs them 5 runs' : '1. Tap where it should land'; $('pdBowlT').textContent = bowlOn ? '2. Press a ball to bowl it' : 'Wait for the next ball' }
  const ROLE = { bat: 'BATTING', bowl: 'BOWLING' };
  function meUI() { $('pdTitle').textContent = (me.who || 'Box Baazi').toUpperCase(); $('pdRole').textContent = ROLE[me.role] || ''; $('pad').classList.toggle('t2', me.team === 1); $('pdSwap').style.display = me.swap ? '' : 'none'; $('pdOk').style.display = me.ok ? '' : 'none' }
  $('pdTilt').onclick = () => { tilt = !tilt; localStorage.setItem('bb-pad-tilt', tilt ? '1' : '0'); tiltUI(); if (sensor) sensor.calibrate(); if (tilt) motionCheck(); else if ($('pdMotion')) $('pdMotion').style.display = 'none' };
  $('pdSwap').onclick = () => net && net.emit('team', {});
  $('pdCode').value = code || '';
  setView('join');
  $('pdJoin').onclick = () => go($('pdCode').value.trim().toUpperCase());
  if (code && code.length === 4) go(code);

  // the link broke, or the phone was asleep: come back alone, as the same player
  function lost() { if (busy) return; clearInterval(pinger); $('pdSt').textContent = 'Connecting again…'; const n = net; net = null; try { n && n.leave() } catch (e) { } go(room, true) }
  async function go(c, again) {
    if (busy) return;
    if (c.length !== 4) { $('pdErr').textContent = 'The code has 4 letters.'; return }
    // motion permission needs this tap on iPhone
    busy = true; if (!again) askMotion().then(() => { if (!sensor) sensor = createSensor({ onSwing, threshold: 260 }) });
    // opened from a link, the iPhone never got the tap it needs for motion: ask for one
    setTimeout(motionCheck, 1200); wake();
    $('pdErr').textContent = 'Connecting…'; $('pdSt').textContent = 'Connecting to ' + c + '…';
    try { net = await join(c) } catch (e) { busy = false; if (again) { $('pdSt').textContent = 'No answer from the big screen. Trying again…'; setTimeout(() => go(c, true), 2500); return } $('pdErr').textContent = 'Could not connect: ' + (e.code || e.message || e) + '. Check the code on the big screen.'; $('pdSt').textContent = 'Not connected'; return }
    busy = false; room = c; heard = performance.now(); rtts = []; history.replaceState(null, '', '#join-' + c);
    $('pdSt').textContent = 'Connected to ' + c + (net.via === 'relay' ? ' (relay)' : '');
    setView('wait');
    net.on('mode', m => { me = m; meUI(); const was = bowlOn; bowlOn = m.v === 'bowl' && !!m.on; if (bowlOn && !was) buzz(20); if (m.v === 'pick') { $('pdPickT').textContent = m.t; const B = $('pdPick'); B.innerHTML = ''; m.o.forEach(([k, a, b]) => { const e = document.createElement('button'); e.className = 'opt'; e.innerHTML = '<b></b><span></span>'; e.firstChild.textContent = a; e.lastChild.textContent = b; e.onclick = () => net.emit('pick', { k }); B.appendChild(e) }); setView('pick'); return }
      if (m.v === 'tug') { setView('tug'); return } if (m.v === 'wait') { $('pdMsg').textContent = m.msg || 'Look at the big screen.'; if (view !== 'wait') setView('wait') } else { if (m.aim && !pd) bowlAim = Object.assign(bowlAim, m.aim); if (view !== m.v) setView(m.v); if (m.v === 'bat') batUI(); if (m.v === 'bowl') { bowlUI(); drawPitch() } } if (sensor) sensor.learn = m.v !== 'bat'; if (m.v === 'wait') $('pdPrac').textContent = '' });
    // a ball is on its way: when will it reach the bat (in this phone's clock)?
    net.on('ball', b => { ballId = b.id; ball = { id: b.id, at: performance.now() + (b.eta - owd) * 1000, sh: 0, hit: b.hit, win: b.win || 0.16, swung: false }; $('pdLast').textContent = '' });
    // the batter moved up or back: the ball arrives a little earlier or later
    net.on('shift', b => { if (ball && ball.id === b.id && !ball.swung) { ball.at += (b.d - ball.sh) * 1000; ball.sh = b.d } });
    net.on('buzz', b => { if (!buzzed[b.id]) { buzzed[b.id] = 1; hitBuzz(b.q, b.big) } flash() });
    net.on('res', r => { $('pdLast').textContent = $('pdBLast').textContent = $('pdPrac').textContent = r.text; if (/OUT|BOWLED|CAUGHT/.test(r.text) && view === 'bat') buzz(160) });
    net.on('pong', d => { heard = performance.now(); rtts.push(performance.now() - d.t); if (rtts.length > 9) rtts.shift(); const s = [...rtts].sort((a, b) => a - b); owd = clamp(s[Math.floor(s.length / 2)] / 2000, 0, 0.3); net.emit('owd', { v: owd }) });
    const ping = () => net.emit('png', { t: performance.now() }); ping(); clearInterval(pinger); pinger = setInterval(() => { if (performance.now() - heard > 9000) lost(); else ping() }, 2000);
    net.onLost = lost;
    net.presence({ name: 'Phone', pid });
  }
  $('pvTug').onpointerdown = e => { e.preventDefault(); net && net.emit('tap', {}); buzz(12) };
  $('pdOk').onclick = () => net && net.emit('ok', {});

  // moving the batter, and running
  $('pdMv').querySelectorAll('button').forEach(b => { const s = on => { b.classList.toggle('on', !!on); net && net.emit('mv', on ? { x: +b.dataset.x || 0, z: +b.dataset.z || 0 } : { x: 0, z: 0 }) }; b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); s(1) }; b.onpointerup = b.onpointercancel = () => s(0) });
  const run = a => { net && net.emit('run', { a }); buzz(25) }; $('pdRun').onpointerdown = e => { e.preventDefault(); run(1) }; $('pdBack').onpointerdown = e => { e.preventDefault(); run(0) };

  // ---------- batting ----------
  function flash() { const s = $('pdSwing'); s.classList.remove('hit'); void s.offsetWidth; s.classList.add('hit') }
  // Lifting the bat back is a quick movement too. A swing well before the ball is only remembered;
  // if a better timed one follows, that one counts. If none does, the early one goes through as a miss.
  function swing(power, tp, a, loft, last) {
    if (!net) return;
    const now = tp || performance.now();
    let dt = null;
    if (ball && !ball.swung) {
      dt = (now - ball.at) / 1000; if (!last && dt < -ball.win) { if (dt > -1) { const b = ball; if (!early || early.b !== b) setTimeout(() => { const e = early; if (e && e.b === b && !b.swung) swing(e.p, e.t, e.a, e.l, true) }, (b.win - dt) * 1000 + 30); early = { b, p: power, t: now, a, l: loft } } return }
      ball.swung = true;
      // ball on the bat: buzz right now, without waiting for the screen
      if (ball.hit && Math.abs(dt) <= ball.win) { buzzed[ball.id] = 1; hitBuzz(1 - Math.abs(dt) / ball.win, power > 0.8); flash() }
    }
    net.emit('sw', { id: ball ? ball.id : null, power, aim: a, loft, dt });
  }
  window.__pad = { get ball() { return ball }, swing, get view() { return view }, get owd() { return owd } };
  function motionCheck() {
    if (!tilt || (sensor && sensor.moving)) return;
    let b = $('pdMotion');
    if (!b) { b = document.createElement('button'); b.id = 'pdMotion'; b.className = 'btn'; b.style.cssText = 'position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:50;font-size:18px;padding:14px 22px;box-shadow:0 6px 24px rgba(0,0,0,.5)'; document.body.appendChild(b) }
    b.textContent = '📳 Tap to turn on swing'; b.style.display = view !== 'join' && view !== 'run' && tilt ? '' : 'none';
    b.onclick = () => { askMotion().then(ok => { if (!sensor) sensor = createSensor({ onSwing, threshold: 260 }); b.textContent = ok ? 'Swing is on ✓' : 'Motion is blocked: Settings › Safari › Motion & Orientation'; setTimeout(() => { if (sensor && sensor.moving) b.style.display = 'none'; else motionCheck() }, 2000) }) };
  }
  function onSwing(power, tp, shot) {
    if (view === 'bat' && tilt) { show(shot, power); swing(power, tp, shot.aim, shot.loft) }
    else if (view === 'wait' && tilt) $('pdPrac').textContent = 'Practice swing: ' + shotName(shot.aim, shot.loft);
    else if (view === 'bowl') { if (holdB) { const b = holdB; letGo(); bowl(b[0] + (b[1] - b[0]) * power) } }
    else if (view === 'tug') { net && net.emit('tap', { n: 3 }); buzz(12) }
  }
  // say what the phone felt, so the player learns which swing does what
  function show(shot, power) { const c = shot.aim < -.3 ? 0 : shot.aim > .3 ? 2 : 1; $('pdZone').querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', i === c)); $('pdLast').textContent = shotName(shot.aim, shot.loft) + (power > .75 ? ', hard' : '') }
  $('pdAim3').querySelectorAll('button').forEach(b => b.onclick = () => { lofted = b.dataset.s === 'l'; $('pdAim3').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)) });
  // tilt off: swipe on the pad toward where you want to hit
  let sw = null;
  const sws = $('pdSwing');
  sws.onpointerdown = e => { if (tilt) return; e.preventDefault(); sws.setPointerCapture(e.pointerId); sw = { x0: e.clientX, y0: e.clientY, t0: performance.now(), done: false } };
  const swMove = (e, fin) => {
    if (!sw || sw.done) return; const dx = e.clientX - sw.x0, dy = e.clientY - sw.y0, len = Math.hypot(dx, dy);
    if (len < (fin ? 18 : 46)) return; sw.done = true;
    const a = clamp(Math.atan2(dx, -dy) / (Math.PI / 2.4), -1.5, 1.5), sp = len / Math.max(16, performance.now() - sw.t0), pw = clamp(0.45 + sp * 0.35, 0.45, 1);
    swing(lofted ? Math.max(pw, 0.8) : pw, performance.now(), a, lofted ? 1 : 0.15);
  };
  sws.onpointermove = e => swMove(e, false);
  sws.onpointerup = e => { swMove(e, true); sw = null };

  // ---------- bowling ----------
  const pc = $('pdPitchC');
  // the mini pitch: seen from the bowler's end, batter at the top
  const Z0 = 0.8, Z1 = -10.5, XR = 1.3;
  function toPx(x, z, w, h) { return [(0.5 - x / (2 * XR)) * w, (Z0 - z) / (Z0 - Z1) * h] }
  function drawPitch() {
    const w = pc.clientWidth, h = pc.clientHeight; if (!w) return;
    const dpr = devicePixelRatio || 1; pc.width = w * dpr; pc.height = h * dpr; const g = pc.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const bands = [[-0.9, -2.4, '#d6ff3d', 'YORKER'], [-2.4, -4.6, '#6fe0ff', 'FULL'], [-4.6, -7.2, '#ffd23f', 'GOOD'], [-7.2, -10, '#ff5d7a', 'SHORT']];
    for (const [a, b, c] of bands) { const [, y0] = toPx(0, a, w, h), [, y1] = toPx(0, b, w, h); g.fillStyle = c + '55'; g.fillRect(0, y0, w, y1 - y0) }
    // outside these lines the umpire calls a wide
    for (const [a, b] of [[1.3, .95], [-.6, -1.3]]) { const [p] = toPx(a, 0, w, h), [q] = toPx(b, 0, w, h); g.fillStyle = 'rgba(20,12,50,.82)'; g.fillRect(p, 0, q - p, h) } g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 14px Hind'; g.fillText('BATTER', w * .43, h * .06); g.textAlign = 'left'; for (const [a, b, , t] of bands) { const [, y0] = toPx(0, a, w, h), [, y1] = toPx(0, b, w, h); g.fillText(t, w * .16, (y0 + y1) / 2 + 5) } g.fillStyle = '#ff8aa0'; for (const x of [w * .065, w * .87]) { g.save(); g.translate(x + 5, h * .56); g.rotate(-Math.PI / 2); g.fillText('WIDE', 0, 0); g.restore() }
    // crate stumps
    const [sx, sy] = toPx(0, 1.0, w, h); g.fillStyle = '#c99a5b'; g.fillRect(sx - 0.31 / (2 * XR) * w, sy - 6, 0.62 / (2 * XR) * w, 12);
    const [bx, by] = toPx(bowlAim.x, bowlAim.z, w, h);
    g.strokeStyle = '#6fe0ff'; g.lineWidth = 5; g.beginPath(); g.arc(bx, by, 22, 0, 7); g.stroke(); g.fillStyle = '#6fe0ff'; g.beginPath(); g.arc(bx, by, 5, 0, 7); g.fill();
  }
  let lastSend = 0;
  function sendAim(force) { const n = performance.now(); if (net && (force || n - lastSend > 60)) { lastSend = n; net.emit('aim', bowlAim) } }
  // a tap puts the ring there; a drag moves it from where it is, so the finger does not cover it
  let pd = null;
  $('pdPitch').onpointerdown = e => { e.preventDefault(); $('pdPitch').setPointerCapture(e.pointerId); pd = { t: performance.now(), x: e.clientX, y: e.clientY, ax: bowlAim.x, az: bowlAim.z } };
  $('pdPitch').onpointermove = e => {
    if (!pd) return; const r = pc.getBoundingClientRect();
    bowlAim.x = clamp(pd.ax - (e.clientX - pd.x) / r.width * 2 * XR, -1.1, 1.1);
    bowlAim.z = clamp(pd.az - (e.clientY - pd.y) / r.height * (Z0 - Z1), -10, -0.6);
    drawPitch(); sendAim();
  };
  $('pdPitch').onpointerup = e => {
    if (pd && Math.hypot(e.clientX - pd.x, e.clientY - pd.y) < 12 && performance.now() - pd.t < 350) { const r = pc.getBoundingClientRect(); bowlAim.x = clamp((.5 - (e.clientX - r.left) / r.width) * 2 * XR, -1.1, 1.1); bowlAim.z = clamp(Z0 - (e.clientY - r.top) / r.height * (Z0 - Z1), -10, -.6); drawPitch() }
    pd = null; sendAim(true);
  }; $('pdPitch').onpointercancel = () => { pd = null; sendAim(true) };
  addEventListener('resize', drawPitch);
  const speedName = p => p >= 0.7 ? 'Fast' : p >= 0.42 ? 'Medium swing' : 'Spin';
  function bowl(power) { if (!net || !bowlOn) return; bowlOn = false; bowlUI(); net.emit('bowl', Object.assign({ power }, bowlAim)); $('pdBLast').textContent = `Bowled! ${speedName(power)}, ${Math.round(70 + power * 75)} km/h`; buzz(30) }
  // press a ball to bowl it. Keep it pressed and swing your arm over instead: a faster arm is a faster ball of that kind.
  // Nothing is bowled unless a button is down, so walking about with the phone is safe
  let holdB = null, holdE = null;
  function letGo() { holdB = null; if (holdE) holdE.classList.remove('hold'); holdE = null }
  $('pdBalls').querySelectorAll('button').forEach(b => {
    b.onpointerdown = e => { e.preventDefault(); if (!bowlOn) return; letGo(); b.setPointerCapture(e.pointerId); holdB = b.dataset.p.split(',').map(Number); holdE = b; b.classList.add('hold') };
    b.onpointerup = () => { if (holdE !== b) return; const [l, h] = holdB; letGo(); bowl(l + (h - l) * (.35 + Math.random() * .3)) };
    b.onpointercancel = letGo;
  });
}
