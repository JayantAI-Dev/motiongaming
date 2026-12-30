// The phone pad for a big screen (#join-CODE). Batting: the phone is the bat; it buzzes the moment the ball
// meets the bat. It measures its own swing timing against the ball's arrival so the buzz is instant.
// Bowling: drag the ring on a mini pitch, then swing your arm over (or hold and let go). Speed picks the ball.
import { join } from './net.js?v=12';
import { sweep, askMotion, createSensor, shotName, buzz, hitBuzz, motionNeedsTap } from './motion.js?v=12';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function startPad(code) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('on'));
  $('gl').style.display = 'none';
  $('pad').classList.add('on');
  let early = null, tilt = localStorage.getItem('bb-pad-tilt') !== '0';
  let net = null, view = 'join', ballId = 0, ball = null, buzzed = {}, owd = 0.05, rtts = [];
  let aim = 0, lofted = false, sensor = null, bowlAim = { x: 0.15, z: -5.5, type: 'fast' };
  const views = { join: 'pvJoin', wait: 'pvWait', bat: 'pvBat', run: 'pvRun', bowl: 'pvBowl', pick: 'pvPick', tug: 'pvTug' };
  let runT = 0; function setView(v) { if (v === 'run' && view !== 'run') runT = performance.now(); view = v; early = null; for (const k in views) $(views[k]).classList.toggle('on', k === v); if (v === 'wait') $('pdBLast').textContent = ''; tiltUI(); const mb = $('pdMotion'); if (mb) mb.style.display = (v === 'bat' || v === 'bowl') && !(sensor && sensor.moving) ? '' : 'none'; if (v === 'bowl') drawPitch() }
  function tiltUI() {
    $('pdTilt').textContent = tilt ? 'Swing' : 'Swipe';
    $('pdTilt').style.display = view === 'bat' || view === 'bowl' ? '' : 'none';
    $('pdMv').classList.toggle('lr', tilt); $('pdSwH').textContent = tilt ? 'SWING' : 'SWIPE';
    $('pdAim3').style.display = tilt ? 'none' : 'flex';
    $('pdSwingTxt').textContent = tilt ? 'Swing left, straight or right: the ball goes that way. Swing upwards to loft it.' : 'Pick Ground shot or Lofted. Swipe on this pad toward where you want to hit, as the ball reaches you.';
    $('pdBowl').textContent = tilt ? 'Swing your arm over, or hold this' : 'Hold. Let go at the speed you want';
  }
  $('pdTilt').onclick = () => { tilt = !tilt; localStorage.setItem('bb-pad-tilt', tilt ? '1' : '0'); tiltUI(); if (sensor) sensor.calibrate(); net && net.emit('tilt', { on: tilt }) };
  $('pdCode').value = code || '';
  setView('join');
  $('pdJoin').onclick = () => go($('pdCode').value.trim().toUpperCase());
  if (code && code.length === 4) go(code);

  async function go(c) {
    if (c.length !== 4) { $('pdErr').textContent = 'The code has 4 letters.'; return }
    // motion permission needs this tap on iPhone
    askMotion().then(() => { if (!sensor) sensor = createSensor({ onSwing, threshold: 260 }) });
    // opened from a link, the iPhone never got the tap it needs for motion: ask for one
    setTimeout(motionCheck, 2500);
    $('pdErr').textContent = 'Connecting…'; $('pdSt').textContent = 'Connecting to ' + c + '…';
    try { net = await join(c) } catch (e) { $('pdErr').textContent = 'Could not connect: ' + (e.code || e.message || e) + '. Check the code on the big screen.'; $('pdSt').textContent = 'Not connected'; return }
    history.replaceState(null, '', '#join-' + c);
    $('pdSt').textContent = 'Connected to ' + c + (net.via === 'relay' ? ' (relay)' : '');
    net.presence({ name: 'Phone' });
    net.emit('tilt', { on: tilt });
    net.on('mode', m => { if (m.v === 'pick') { $('pdPickT').textContent = m.t; const B = $('pdPick'); B.innerHTML = ''; m.o.forEach(([k, a, b]) => { const e = document.createElement('button'); e.className = 'opt'; e.innerHTML = '<b></b><span></span>'; e.firstChild.textContent = a; e.lastChild.textContent = b; e.onclick = () => net.emit('pick', { k }); B.appendChild(e) }); setView('pick'); return }
      if (m.v === 'tug') { setView('tug'); return } if (m.v === 'wait') { $('pdMsg').textContent = m.msg || 'Look at the big screen.'; setView('wait') } else { if (m.aim) bowlAim = Object.assign(bowlAim, m.aim); setView(m.v); if (sensor && m.v !== 'run') sensor.calibrate() } if (sensor) sensor.learn = m.v !== 'bat'; if (m.v === 'wait') $('pdPrac').textContent = ''; if (m.title) $('pdTitle').textContent = m.title });
    // a ball is on its way: when will it reach the bat (in this phone's clock)?
    net.on('ball', b => { ballId = b.id; ball = { id: b.id, at: performance.now() + (b.eta - owd) * 1000, sh: 0, hit: b.hit, win: b.win || 0.16, swung: false }; $('pdLast').textContent = '' });
    // the batter moved up or back: the ball arrives a little earlier or later
    net.on('shift', b => { if (ball && ball.id === b.id && !ball.swung) { ball.at += (b.d - ball.sh) * 1000; ball.sh = b.d } });
    net.on('buzz', b => { if (!buzzed[b.id]) { buzzed[b.id] = 1; hitBuzz(b.q, b.big) } flash() });
    net.on('res', r => { $('pdLast').textContent = r.text; $('pdBLast').textContent = r.text; if (/OUT|BOWLED|CAUGHT/.test(r.text) && view === 'bat') buzz(160) });
    net.on('pong', d => { rtts.push(performance.now() - d.t); if (rtts.length > 9) rtts.shift(); const s = [...rtts].sort((a, b) => a - b); owd = clamp(s[Math.floor(s.length / 2)] / 2000, 0, 0.3); net.emit('owd', { v: owd }) });
    const ping = () => net.emit('png', { t: performance.now() }); ping(); setInterval(ping, 2000);
    net.onLost = () => { $('pdSt').textContent = 'Connection lost. Reload to rejoin.' };
    setView('wait');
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
    if (sensor && sensor.moving) return;
    let b = $('pdMotion');
    if (!b) { b = document.createElement('button'); b.id = 'pdMotion'; b.className = 'btn'; b.style.cssText = 'position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:50;font-size:18px;padding:14px 22px;box-shadow:0 6px 24px rgba(0,0,0,.5)'; document.body.appendChild(b) }
    b.textContent = '📳 Tap to turn on swing'; b.style.display = view === 'bat' || view === 'bowl' ? '' : 'none';
    b.onclick = () => { askMotion().then(ok => { if (!sensor) sensor = createSensor({ onSwing, threshold: 260 }); b.textContent = ok ? 'Swing is on ✓' : 'Motion is blocked: Settings › Safari › Motion & Orientation'; setTimeout(() => { if (sensor && sensor.moving) b.style.display = 'none'; else motionCheck() }, 2000) }) };
  }
  function onSwing(power, tp, shot) {
    if (view === 'bat' && tilt) { show(shot, power); swing(power, tp, shot.aim, shot.loft) }
    else if (view === 'wait' && tilt) $('pdPrac').textContent = 'Practice swing: ' + shotName(shot.aim, shot.loft);
    else if (view === 'bowl' && tilt) bowl(clamp(0.12 + 0.88 * power, 0.12, 1));
    else if (view === 'run') { if (tilt && performance.now() - runT > 700) run(1) }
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
  // the speed meter: hold longer (or swing harder) for a faster ball; slow = spin, middle = swing, full = fast
  const setMeter = p => { $('pdMeterI').style.width = Math.round(clamp(p, 0, 1) * 100) + '%' };
  const pc = $('pdPitchC');
  // the mini pitch: seen from the bowler's end, batter at the top
  const Z0 = 0.8, Z1 = -10.5, XR = 1.3;
  function toPx(x, z, w, h) { return [(0.5 - x / (2 * XR)) * w, (Z0 - z) / (Z0 - Z1) * h] }
  function drawPitch() {
    const w = pc.clientWidth, h = pc.clientHeight; if (!w) return;
    const dpr = devicePixelRatio || 1; pc.width = w * dpr; pc.height = h * dpr; const g = pc.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const bands = [[-0.9, -2.4, '#d6ff3d', 'YORKER'], [-2.4, -4.6, '#6fe0ff', 'FULL'], [-4.6, -7.2, '#ffd23f', 'GOOD'], [-7.2, -10, '#ff5d7a', 'SHORT']];
    for (const [a, b, c, t] of bands) { const [, y0] = toPx(0, a, w, h), [, y1] = toPx(0, b, w, h); g.fillStyle = c + '55'; g.fillRect(w * 0.18, y0, w * 0.64, y1 - y0); g.fillStyle = '#fff'; g.font = "800 12px Hind"; g.fillText(t, 6, (y0 + y1) / 2 + 4) }
    // crate stumps
    const [sx, sy] = toPx(0, 1.0, w, h); g.fillStyle = '#c99a5b'; g.fillRect(sx - 0.31 / (2 * XR) * w, sy - 6, 0.62 / (2 * XR) * w, 12);
    const [bx, by] = toPx(bowlAim.x, bowlAim.z, w, h);
    g.strokeStyle = '#6fe0ff'; g.lineWidth = 5; g.beginPath(); g.arc(bx, by, 16, 0, 7); g.stroke(); g.fillStyle = '#6fe0ff'; g.beginPath(); g.arc(bx, by, 5, 0, 7); g.fill();
  }
  let lastSend = 0;
  function sendAim(force) { const n = performance.now(); if (net && (force || n - lastSend > 60)) { lastSend = n; net.emit('aim', bowlAim) } }
  // the ring moves with your finger (relative drag): a tap does not make it jump
  let pd = null;
  $('pdPitch').onpointerdown = e => { e.preventDefault(); $('pdPitch').setPointerCapture(e.pointerId); pd = { x: e.clientX, y: e.clientY, ax: bowlAim.x, az: bowlAim.z } };
  $('pdPitch').onpointermove = e => {
    if (!pd) return; const r = pc.getBoundingClientRect();
    bowlAim.x = clamp(pd.ax - (e.clientX - pd.x) / r.width * 2 * XR, -1.1, 1.1);
    bowlAim.z = clamp(pd.az - (e.clientY - pd.y) / r.height * (Z0 - Z1), -10, -0.6);
    drawPitch(); sendAim();
  };
  $('pdPitch').onpointerup = () => { pd = null; sendAim(true) };
  addEventListener('resize', drawPitch);
  const speedName = p => p >= 0.7 ? 'Fast' : p >= 0.42 ? 'Medium swing' : 'Spin';
  function bowl(power) { if (!net) return; setMeter(power); net.emit('bowl', Object.assign({ power }, bowlAim)); $('pdBLast').textContent = `Bowled! ${speedName(power)}, ${Math.round(70 + power * 75)} km/h`; buzz(30) }
  let holdT = 0, lastM = 0;
  const holdP = () => sweep(performance.now() - holdT);
  function meterLoop() {
    if (!holdT) return; const p = holdP(); setMeter(p);
    const n = performance.now(); if (net && n - lastM > 80) { lastM = n; net.emit('meter', { p }) }
    requestAnimationFrame(meterLoop);
  }
  $('pdBowl').onpointerdown = e => { e.preventDefault(); holdT = performance.now(); $('pdBowl').classList.add('hold'); meterLoop() };
  $('pdBowl').onpointerup = $('pdBowl').onpointercancel = () => { $('pdBowl').classList.remove('hold'); if (holdT) { const p = holdP(); holdT = 0; bowl(p) } };
}
