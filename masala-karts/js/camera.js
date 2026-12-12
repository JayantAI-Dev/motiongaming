// Webcam steering: hold both hands up as if gripping a steering wheel and turn it.
// MediaPipe Hand Landmarker runs on this computer (engine shared with Leg Day Express, hand model shared with
// Monsoon Glide); no video leaves the computer.
//  - two hands: the tilt of the line between them is the wheel (right hand down = turn right)
//  - one hand: the tilt of your knuckles (index to little finger) steers, like Monsoon Glide
//  - hands closed in fists (gripping the wheel): the kart drives
//  - open a hand: drift (close it again to fire the mini turbo)
//  - tip your fists forward at the wrist (knuckles toward the screen): accelerate to full speed
//  - two players can share one camera: the left half of the picture is P1, the right half P2
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dz = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d);
const now = () => performance.now();
const base = new URL('../../leg-day-express/vendor/mediapipe/', import.meta.url).href;
const handModel = new URL('../../monsoon-glide/vendor/mediapipe/hand_landmarker.task', import.meta.url).href;

let preloaded = false, modelP = null, modelPct = 0;
function getModel() {
  if (modelP) return modelP;
  modelP = (async () => {
    const r = await fetch(handModel); if (!r.ok) throw new Error('hand model ' + r.status);
    const total = +r.headers.get('content-length') || 0, enc = r.headers.get('content-encoding');
    if (!r.body || !r.body.getReader) return new Uint8Array(await r.arrayBuffer());
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; modelPct = total && !enc ? got / total : Math.min(0.99, got / 7.8e6) }
    const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length }
    modelPct = 1; return out;
  })();
  modelP.catch(() => { modelP = null });
  return modelP;
}
export function preloadTracker() {
  if (preloaded) return; preloaded = true;
  for (const f of ['vision_bundle.mjs', 'wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm']) fetch(base + f).catch(() => {});
  getModel().catch(() => {});
}

// One-euro filter: smooth when the hands are still, quick when they move
function oneEuro(minCut = 1.4, beta = 3, dCut = 1.0) {
  let x = null, dx = 0, lt = 0;
  const a = (cut, dt) => 1 / (1 + 1 / (2 * Math.PI * cut * dt));
  return {
    f(v, t) {
      if (x == null) { x = v; lt = t; return v }
      const dt = Math.max(1e-3, (t - lt) / 1000); lt = t;
      const ad = a(dCut, dt); dx += ((v - x) / dt - dx) * ad;
      x += (v - x) * a(minCut + beta * Math.abs(dx), dt);
      return x;
    },
    reset() { x = null; dx = 0 },
  };
}
const curve = v => Math.sign(v) * (0.5 * Math.abs(v) + 0.5 * v * v);
const wrapHalf = g => { while (g > Math.PI / 2) g -= Math.PI; while (g < -Math.PI / 2) g += Math.PI; return g };

export function makeCamera() {
  // st: the camera itself; d[0], d[1]: one driver each (two people can share one webcam, one on each side)
  const st = { on: false, lastSeen: 0, hands: 0, players: 1, delegate: '' };
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, lms = [], groups = [];
  const preview = document.createElement('canvas'); preview.width = 320; preview.height = 240; preview.className = 'camPrev';
  const pg = preview.getContext('2d');
  const ar = () => (video && video.videoWidth / video.videoHeight) || 4 / 3;
  // mirrored screen coordinates: what the player sees, like a mirror
  const M = q => ({ x: 1 - q.x, y: q.y });
  const isFist = p => {
    const palm = Math.hypot(p[9].x - p[0].x, p[9].y - p[0].y) || 1e-3;
    let d = 0; for (const i of [8, 12, 16, 20]) d += Math.hypot(p[i].x - p[0].x, p[i].y - p[0].y);
    return d / 4 / palm;
  };
  // wrist tip: how far the palm (wrist -> middle knuckle, in 3D) leans toward the camera, in radians
  const tipOf = w => { const vy = w[9].y - w[0].y, vz = w[9].z - w[0].z; return Math.atan2(-vz, -vy) };

  function makeDriver() {
    const fS = oneEuro(), fTip = oneEuro(1.0, 1.5);
    const d = { steer: 0, raw: 0, hands: 0, fist: false, open: false, openAmt: 0, tip: 0, accel: 0, tipBase: null, cal: null, mode: '', held: null, lastSeen: 0 };
    let openSince = 0, closeSince = 0, tipN = 0, tipSum = 0;
    d.analyse = (hands, t, world) => {
      d.hands = hands.length; d.lastSeen = t;
      let g, mode;
      if (hands.length >= 2) {
        // the two hands as the ends of a wheel's rim
        let a = M(hands[0][9]), b = M(hands[1][9]);
        if (a.x > b.x) [a, b] = [b, a];
        g = Math.atan2(b.y - a.y, (b.x - a.x) * ar()); // right hand lower than left = positive = turn right
        mode = 'wheel';
      } else {
        const p = hands[0], a = M(p[5]), b = M(p[17]);
        g = wrapHalf(Math.atan2(b.y - a.y, (b.x - a.x) * ar()));
        // knuckle line runs index->little; for the left hand that points left, so fold it into half a turn
        mode = 'palm';
      }
      if (!d.cal || d.cal.mode !== mode) { d.cal = { mode, g: mode === 'wheel' ? 0 : g }; fS.reset() }
      const span = mode === 'wheel' ? 0.62 : 0.5; // ~35 degrees of wheel turn = full lock
      const dg = wrapHalf(g - d.cal.g);
      d.raw = fS.f(dg / span, t);
      // one hand: "level" drifts toward how you hold it when nearly level, so a tired wrist doesn't keep turning
      if (mode === 'palm' && Math.abs(d.raw) < 0.12) d.cal.g = wrapHalf(d.cal.g + dg * 0.01);
      d.steer = clamp(curve(clamp(dz(d.raw, 0.07), -1, 1)), -1, 1);
      // open either hand = drift; both closed = just drive. Hysteresis plus a short hold so a flicker doesn't hop the kart
      const f = Math.max(...hands.map(isFist));
      d.openAmt = f;
      const wantOpen = d.open ? f > 1.2 : f > 1.45;
      if (wantOpen !== d.open) {
        if (wantOpen) { closeSince = 0; openSince = openSince || t; if (t - openSince > 90) d.open = true }
        else { openSince = 0; closeSince = closeSince || t; if (t - closeSince > 90) d.open = false }
      } else { openSince = closeSince = 0 }
      d.fist = !d.open;
      // accelerate: tip the fists at the wrist, from how you held them when the race started
      if (world && world.length) {
        const tp = fTip.f(world.reduce((a, w) => a + tipOf(w), 0) / world.length, t);
        d.tip = tp;
        if (d.tipBase == null) {
          // average the first moments of tracking as "upright"
          tipSum += tp; tipN++; if (tipN >= 12) { d.tipBase = tipSum / tipN; tipSum = 0; tipN = 0 }
          d.accel = 0;
        } else {
          // forward is what we ask for, but a tip either way counts, so a camera that sees depth the other way round still works
          const dd = Math.abs(tp - d.tipBase);
          d.accel = clamp((dd - 0.22) / 0.3, 0, 1); // ~13 degrees does nothing, ~30 degrees = full
        }
      } else d.accel = 0;
      d.mode = mode;
      d.held = { steer: d.steer, t };
    };
    d.reset = () => { d.cal = null; fS.reset(); d.tipBase = null; tipN = 0; tipSum = 0; fTip.reset() };
    d.read = () => {
      const h = d.held, age = h ? now() - h.t : 1e9;
      // no hands seen: let go of the gas and coast
      if (!st.on || age > 900) return { steer: 0, drift: 0, gas: 0, accel: 0 };
      const k = age < 250 ? 1 : Math.max(0, 1 - (age - 250) / 650);
      const fresh = age < 400;
      return { steer: h.steer * k, drift: d.open && fresh ? 1 : 0, gas: fresh ? 1 : 0, accel: fresh ? d.accel : 0 };
    };
    return d;
  }
  const D = [makeDriver(), makeDriver()];

  // share the hands out: one driver gets up to two hands; two drivers split the picture down the middle
  function route(hands, t, world) {
    st.hands = hands.length; st.lastSeen = t;
    const idx = hands.map((_, i) => i);
    if (st.players === 1) groups = [idx.slice(0, 2)];
    else {
      const xs = hands.map(p => M(p[0]).x);
      idx.sort((a, b) => xs[a] - xs[b]);
      groups = hands.length >= 4 ? [idx.slice(0, 2), idx.slice(2, 4)] : [idx.filter(i => xs[i] < 0.5).slice(-2), idx.filter(i => xs[i] >= 0.5).slice(0, 2)];
    }
    groups.forEach((g, n) => { if (g.length) D[n].analyse(g.map(i => hands[i]), t, world && g.map(i => world[i]).filter(Boolean)) });
  }

  function drawWheel(hs, col) {
    const w = preview.width, h = preview.height;
    let a = M(hs[0][9]), b = M(hs[1][9]); if (a.x > b.x) [a, b] = [b, a];
    const cx = (a.x + b.x) / 2 * w, cy = (a.y + b.y) / 2 * h, r = Math.hypot((b.x - a.x) * w, (b.y - a.y) * h) / 2;
    pg.strokeStyle = col; pg.lineWidth = 5; pg.beginPath(); pg.arc(cx, cy, r, 0, 7); pg.stroke();
    pg.beginPath(); pg.moveTo(a.x * w, a.y * h); pg.lineTo(b.x * w, b.y * h); pg.stroke();
  }
  function draw() {
    const w = preview.width, h = preview.height, two = st.players === 2;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    pg.restore();
    pg.fillStyle = 'rgba(8,16,30,.25)'; pg.fillRect(0, 0, w, h);
    if (two) { pg.strokeStyle = 'rgba(255,255,255,.5)'; pg.setLineDash([8, 8]); pg.lineWidth = 2; pg.beginPath(); pg.moveTo(w / 2, 0); pg.lineTo(w / 2, h); pg.stroke(); pg.setLineDash([]) }
    groups.forEach((g, n) => {
      const d = D[n], hs = g.map(i => lms[i]).filter(Boolean);
      for (const p of hs) {
        pg.strokeStyle = d.open ? '#ff6ad5' : '#3fe0c5'; pg.lineWidth = 3; pg.lineCap = 'round';
        for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]]) {
          const A = M(p[a]), B = M(p[b]); pg.beginPath(); pg.moveTo(A.x * w, A.y * h); pg.lineTo(B.x * w, B.y * h); pg.stroke();
        }
      }
      if (hs.length >= 2) drawWheel(hs, 'rgba(255,255,255,.85)');
    });
    // throttle bar and what each driver's hands are doing (P2 on the right)
    for (let n = 0; n < st.players; n++) {
      const d = D[n], seen = st.on && now() - d.lastSeen < 500 && d.hands > 0, right = n === 1;
      if (!seen && !two) continue;
      const bx = right ? w - 22 : 8;
      pg.fillStyle = 'rgba(0,0,0,.45)'; pg.fillRect(bx, 40, 14, h - 80);
      const g = seen ? d.accel : 0; pg.fillStyle = g > 0.05 ? '#ffe36a' : '#3fe0c5'; const bh = seen ? (h - 84) * (0.55 + 0.45 * g) : 0; pg.fillRect(bx + 2, h - 42 - bh, 10, bh);
      pg.font = `bold ${two ? 17 : 22}px system-ui,sans-serif`; pg.fillStyle = '#fff'; pg.textAlign = right ? 'right' : 'left';
      const label = !seen ? 'hands?' : d.open ? 'DRIFT' : g > 0.5 ? 'FULL SPEED' : 'DRIVE';
      pg.fillText((two ? 'P' + (n + 1) + ' ' : '') + label, right ? w - 30 : 30, h - 14);
    }
  }

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (!landmarker) { draw(); return }
    if (!video || video.readyState < 2 || video.currentTime === lastT) return;
    lastT = video.currentTime;
    const t = now();
    try {
      const r = landmarker.detectForVideo(video, t);
      lms = r.landmarks || [];
      if (lms.length) route(lms, t, r.worldLandmarks); else { st.hands = 0; groups = [] }
    } catch (e) { st.err = String(e) }
    draw();
  }

  return {
    st, preview,
    async start(onStatus = () => {}) {
      if (running) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera');
      onStatus('Asking for the camera…');
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
      video = document.createElement('video'); video.playsInline = true; video.muted = true; video.srcObject = stream; await video.play();
      running = true; loop();
      let stage = 'Loading hand tracking (1/3)';
      const t0 = now(), tick = setInterval(() => onStatus(stage.startsWith('Downloading') ? `${stage}… ${Math.round(modelPct * 100)}%` : `${stage}… ${Math.round((now() - t0) / 1000)} s`), 500);
      onStatus(stage + '…');
      const wait = (p, ms, why) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error(why), { name: 'Timeout' })), ms))]);
      try {
        const load = (async () => {
          const { FilesetResolver, HandLandmarker } = await import(base + 'vision_bundle.mjs');
          const fs = await FilesetResolver.forVisionTasks(base + 'wasm');
          stage = 'Downloading the hand model (2/3)';
          const model = await getModel();
          const opts = d => ({ baseOptions: { modelAssetBuffer: model, delegate: d }, runningMode: 'VIDEO', numHands: st.players * 2, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
          stage = 'Starting hand tracking (3/3)';
          const cpu = async () => { stage = 'Starting hand tracking (3/3, slower mode, can take ~30 s the first time)'; st.delegate = 'CPU'; const l = await HandLandmarker.createFromOptions(fs, opts('CPU')); try { localStorage.setItem('mk-camdel', 'CPU') } catch (e) {} return l };
          if (localStorage.getItem('mk-camdel') === 'CPU' || localStorage.getItem('mg-camdel') === 'CPU') return await cpu();
          try { const l = await wait(HandLandmarker.createFromOptions(fs, opts('GPU')), 8000, 'gpu'); st.delegate = 'GPU'; try { localStorage.setItem('mk-camdel', 'GPU') } catch (e) {} return l }
          catch (e) { console.warn('camera: GPU tracker failed, using CPU', e); return await cpu() }
        })();
        landmarker = await wait(load, 150000, 'slow');
      } finally { clearInterval(tick) }
      if (!running) return false;
      st.on = true;
      return true;
    },
    stop() { running = false; landmarker = null; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video = null; lms = []; groups = [] },
    d: D,
    // one or two drivers sharing this camera
    setPlayers(n) { n = n === 2 ? 2 : 1; if (n === st.players) return; st.players = n; groups = []; D.forEach(d => d.reset()); if (landmarker) Promise.resolve().then(() => landmarker && landmarker.setOptions({ numHands: n * 2 })).catch(e => console.warn(e)) },
    live(i = 0) { const d = D[i]; return st.on && now() - d.lastSeen < 800 && d.hands > 0 },
    recenter() { D.forEach(d => d.reset()) },
    read(i = 0) { return D[i].read() },
    // testing: feed hands (arrays of 21 {x,y}) and optional 3D world landmarks with a timestamp
    feed(hands, t = now(), world) { lms = hands; route(hands, t, world) },
  };
}
