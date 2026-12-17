// The phone pad for a big screen (#join-CODE). Batting: the phone is the bat; it buzzes the moment the ball
// meets the bat. It measures its own swing timing against the ball's arrival so the buzz is instant.
// Bowling: drag the ring on a mini pitch, pick a ball, swing your arm over (or hold and let go).
import { join } from './net.js?v=1';
import { askMotion, createSensor, buzz, hitBuzz } from './motion.js?v=1';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TYPES = [['fast', 'Fast'], ['swing', 'Swing'], ['off', 'Off-spin'], ['leg', 'Leg-spin'], ['slow', 'Slower']];

export function startPad(code) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('on'));
  $('gl').style.display = 'none';
  $('pad').classList.add('on');
  let tilt = localStorage.getItem('gc-pad-tilt') !== '0';
  let net = null, view = 'join', ballId = 0, ball = null, buzzed = {}, owd = 0.05, rtts = [];
  let aim = 0, aim3 = 0, sensor = null, bowlAim = { x: 0.15, z: -5.5, type: 'fast' };
  const views = { join: 'pvJoin', wait: 'pvWait', bat: 'pvBat', bowl: 'pvBowl' };
  function setView(v) { view = v; for (const k in views) $(views[k]).classList.toggle('on', k === v); tiltUI(); if (v === 'bowl') drawPitch() }
  function tiltUI() {
    $('pdTilt').textContent = 'Tilt aim: ' + (tilt ? 'ON' : 'OFF');
    $('pdTilt').style.display = view === 'bat' || view === 'bowl' ? '' : 'none';
    $('pdDial').style.display = tilt ? '' : 'none';
    $('pdAim3').style.display = $('pdBig2').style.display = tilt ? 'none' : 'flex';
    $('pdSwingTxt').textContent = tilt ? 'Hold the phone like the bat handle. Swing when the ball reaches you. Lean left or right as you swing to aim.' : 'Pick a side, then tap Swing or Big hit when the ball reaches you.';
    $('pdBowl').textContent = tilt ? 'Swing your arm over to bowl' : 'Hold, then let go to bowl';
  }
  $('pdTilt').onclick = () => { tilt = !tilt; localStorage.setItem('gc-pad-tilt', tilt ? '1' : '0'); tiltUI(); if (sensor) sensor.calibrate(); net && net.emit('tilt', { on: tilt }) };
  $('pdCode').value = code || '';
  setView('join');
  $('pdJoin').onclick = () => go($('pdCode').value.trim().toUpperCase());
  if (code && code.length === 4) go(code);

  async function go(c) {
    if (c.length !== 4) { $('pdErr').textContent = 'The code has 4 letters.'; return }
    // motion permission needs this tap on iPhone
    askMotion().then(() => { if (!sensor) sensor = createSensor({ onSwing, onLean: x => { aim = x; $('pdDialK').style.left = (50 + x * 42) + '%' } }) });
    $('pdErr').textContent = 'Connecting…'; $('pdSt').textContent = 'Connecting to ' + c + '…';
    try { net = await join(c) } catch (e) { $('pdErr').textContent = 'Could not connect: ' + (e.code || e.message || e) + '. Check the code on the big screen.'; $('pdSt').textContent = 'Not connected'; return }
    history.replaceState(null, '', '#join-' + c);
    $('pdSt').textContent = 'Connected to ' + c + (net.via === 'relay' ? ' (relay)' : '');
    net.presence({ name: 'Golu' });
    net.emit('tilt', { on: tilt });
    net.on('mode', m => { if (m.v === 'wait') { $('pdMsg').textContent = m.msg || 'Look at the big screen.'; setView('wait') } else { if (m.aim) bowlAim = Object.assign(bowlAim, m.aim); setView(m.v); if (sensor) sensor.calibrate() } if (m.title) $('pdTitle').textContent = m.title });
    // a ball is on its way: when will it reach the bat (in this phone's clock)?
    net.on('ball', b => { ballId = b.id; ball = { id: b.id, at: performance.now() + (b.eta - owd) * 1000, hit: b.hit, win: b.win || 0.16, swung: false }; $('pdLast').textContent = '' });
    net.on('buzz', b => { if (!buzzed[b.id]) { buzzed[b.id] = 1; hitBuzz(b.q, b.big) } flash() });
    net.on('res', r => { $('pdLast').textContent = r.text; $('pdBLast').textContent = r.text; if (/OUT|BOWLED|CAUGHT/.test(r.text) && view === 'bat') buzz(160) });
    net.on('pong', d => { rtts.push(performance.now() - d.t); if (rtts.length > 9) rtts.shift(); const s = [...rtts].sort((a, b) => a - b); owd = clamp(s[Math.floor(s.length / 2)] / 2000, 0, 0.3); net.emit('owd', { v: owd }) });
    const ping = () => net.emit('png', { t: performance.now() }); ping(); setInterval(ping, 2000);
    net.onLost = () => { $('pdSt').textContent = 'Connection lost. Reload to rejoin.' };
    setView('wait');
  }
  $('pdOk').onclick = () => net && net.emit('ok', {});

  // ---------- batting ----------
  function flash() { const s = $('pdSwing'); s.classList.remove('hit'); void s.offsetWidth; s.classList.add('hit') }
  function swing(power, tp, a, loft) {
    if (!net) return;
    const now = tp || performance.now();
    let dt = null;
    if (ball && !ball.swung) {
      ball.swung = true; dt = (now - ball.at) / 1000;
      // ball on the bat: buzz right now, without waiting for the screen
      if (ball.hit && Math.abs(dt) <= ball.win) { buzzed[ball.id] = 1; hitBuzz(1 - Math.abs(dt) / ball.win, power > 0.8); flash() }
    }
    net.emit('sw', { id: ball ? ball.id : null, power, aim: a, loft, dt });
  }
  window.__pad = { get ball() { return ball }, swing, get view() { return view }, get owd() { return owd } };
  function onSwing(power, tp) {
    if (view === 'bat' && tilt) swing(power, tp, aim, power);
    else if (view === 'bowl' && tilt) bowl(0.35 + 0.65 * power);
    else if (view === 'wait') { }
  }
  $('pdAim3').querySelectorAll('button').forEach(b => b.onclick = () => { aim3 = +b.dataset.a; $('pdAim3').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)) });
  $('pdTap').onpointerdown = e => { e.preventDefault(); swing(0.55, performance.now(), aim3, 0.2) };
  $('pdTapBig').onpointerdown = e => { e.preventDefault(); swing(1, performance.now(), aim3, 1) };
  $('pdSwing').onpointerdown = e => { if (!tilt) { e.preventDefault(); swing(0.6, performance.now(), aim3, 0.3) } };

  // ---------- bowling ----------
  $('pdTypes').innerHTML = TYPES.map(([k, n]) => `<button class="chip" data-t="${k}">${n}</button>`).join('');
  $('pdTypes').querySelectorAll('button').forEach(b => b.onclick = () => { bowlAim.type = b.dataset.t; sendAim(true); drawPitch() });
  const pc = $('pdPitchC');
  // the mini pitch: seen from the bowler's end, batter at the top
  const Z0 = 0.8, Z1 = -10.5, XR = 1.3;
  function toPx(x, z, w, h) { return [(0.5 - x / (2 * XR)) * w, (Z0 - z) / (Z0 - Z1) * h] }
  function drawPitch() {
    const w = pc.clientWidth, h = pc.clientHeight; if (!w) return;
    const dpr = devicePixelRatio || 1; pc.width = w * dpr; pc.height = h * dpr; const g = pc.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const bands = [[-0.9, -2.4, '#16b3a1', 'YORKER'], [-2.4, -4.6, '#7ff0e0', 'FULL'], [-4.6, -7.2, '#ffd23f', 'GOOD'], [-7.2, -10, '#ff5d7a', 'SHORT']];
    for (const [a, b, c, t] of bands) { const [, y0] = toPx(0, a, w, h), [, y1] = toPx(0, b, w, h); g.fillStyle = c + '55'; g.fillRect(w * 0.18, y0, w * 0.64, y1 - y0); g.fillStyle = '#fff'; g.font = "800 12px 'Baloo 2'"; g.fillText(t, 6, (y0 + y1) / 2 + 4) }
    // crate stumps
    const [sx, sy] = toPx(0, 1.0, w, h); g.fillStyle = '#c99a5b'; g.fillRect(sx - 0.31 / (2 * XR) * w, sy - 6, 0.62 / (2 * XR) * w, 12);
    const [bx, by] = toPx(bowlAim.x, bowlAim.z, w, h);
    g.strokeStyle = '#7ff0e0'; g.lineWidth = 5; g.beginPath(); g.arc(bx, by, 16, 0, 7); g.stroke(); g.fillStyle = '#7ff0e0'; g.beginPath(); g.arc(bx, by, 5, 0, 7); g.fill();
    $('pdTypes').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === bowlAim.type));
  }
  let lastSend = 0;
  function sendAim(force) { const n = performance.now(); if (net && (force || n - lastSend > 60)) { lastSend = n; net.emit('aim', bowlAim) } }
  const drag = e => { const r = pc.getBoundingClientRect(); const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height; bowlAim.x = clamp((0.5 - u) * 2 * XR, -1.1, 1.1); bowlAim.z = clamp(Z0 - v * (Z0 - Z1), -10, -0.6); drawPitch(); sendAim() };
  $('pdPitch').onpointerdown = e => { e.preventDefault(); $('pdPitch').setPointerCapture(e.pointerId); drag(e) };
  $('pdPitch').onpointermove = e => { if (e.buttons) drag(e) };
  $('pdPitch').onpointerup = () => sendAim(true);
  addEventListener('resize', drawPitch);
  function bowl(power) { if (!net) return; net.emit('bowl', Object.assign({ power }, bowlAim)); $('pdBLast').textContent = 'Bowled!'; buzz(30) }
  let holdT = 0;
  $('pdBowl').onpointerdown = e => { e.preventDefault(); if (tilt) return; holdT = performance.now(); $('pdBowl').classList.add('hold') };
  $('pdBowl').onpointerup = () => { $('pdBowl').classList.remove('hold'); if (!tilt && holdT) { bowl(clamp((performance.now() - holdT) / 700, 0.2, 1)); holdT = 0 } };
}
