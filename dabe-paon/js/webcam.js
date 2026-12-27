// Camera play: sit or stand in front of a webcam and play with empty hands.
// MediaPipe Pose runs on this device (engine and body model shared with Leg Day Express); no video leaves it.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// one-euro filter: steady when you stand still, quick when you actually step
function oneEuro(minCut = 0.8, beta = 1.2, dCut = 1.0) {
  let x = null, dx = 0, lt = 0;
  const a = (cut, dt) => 1 / (1 + 1 / (2 * Math.PI * cut * dt));
  return {
    f(v, t) { if (x == null) { x = v; lt = t; return v } const dt = Math.max(1e-3, (t - lt) / 1000); lt = t; dx += ((v - x) / dt - dx) * a(dCut, dt); x += (v - x) * a(minCut + beta * Math.abs(dx), dt); return x },
    reset() { x = null; dx = 0 },
  };
}
const now = () => performance.now();
const base = new URL('../../leg-day-express/vendor/mediapipe/', import.meta.url).href;

let modelP = null, modelPct = 0;
function getModel() {
  if (modelP) return modelP;
  modelP = (async () => {
    const r = await fetch(base + 'pose_landmarker_lite.task'); if (!r.ok) throw new Error('body model ' + r.status);
    const total = +r.headers.get('content-length') || 0, enc = r.headers.get('content-encoding');
    if (!r.body || !r.body.getReader) return new Uint8Array(await r.arrayBuffer());
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; modelPct = total && !enc ? got / total : Math.min(0.99, got / 5.8e6) }
    const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length }
    modelPct = 1; return out;
  })();
  modelP.catch(() => { modelP = null });
  return modelP;
}
let preloaded = false;
export function preloadCamera() {
  if (preloaded) return; preloaded = true;
  for (const f of ['vision_bundle.mjs', 'wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm']) fetch(base + f).catch(() => { });
  getModel().catch(() => { });
}

// Walking with empty hands: lift one hand and it becomes a stick (move it from where it stopped to walk, drop it to stand still, reach far to run).
// The other hand up high = use. At a safe, hold both hands as if on a wheel and turn them.
function makeHands() {
  const fx = oneEuro(1.6, 1.6), fy = oneEuro(1.6, 1.6), fa = oneEuro(1.8, 2.4), s = { seen: 0, x: 0, z: 0, run: false, twist: 0, lean: 0, sw: 0, stick: 0, wheel: false, onAct: null }; let c = null, held = 0, was = null, mid = null, side = 0;
  s.feed = (p, t, ar) => {
    const vis = i => (p[i].visibility ?? 1) > .45; if (!vis(11) || !vis(12)) return; const dt = Math.min(.2, (t - s.seen) / 1000); s.seen = t; const sw = Math.max(.05, Math.hypot((p[11].x - p[12].x) * ar, p[11].y - p[12].y)); s.sw = s.sw ? s.sw + (sw - s.sw) * .06 : sw; const W = s.sw, sy = (p[11].y + p[12].y) / 2, sx = (p[11].x + p[12].x) / 2 * ar, up = i => vis(i) ? (sy - p[i].y) / W : -9; if (mid == null) mid = sx; mid += (sx - mid) * .004; s.lean = clamp(-(sx - mid) / W * 1.6 + (p[12].y - p[11].y) / W * 1.2, -1, 1);
    // both hands in front: the wheel
    const L = up(15), R = up(16), both = L > -1.25 && R > -1.25 && Math.abs(L - R) < 2.2; if (both && s.want) { const a = Math.atan2((p[16].y - p[15].y), Math.max(.05, (p[15].x - p[16].x) * ar)), v = fa.f(a, t); if (was != null) s.twist += clamp(v - was, -.35, .35) * 57.3; was = v; s.wheel = true } else { was = null; fa.reset(); s.wheel = false }
    // one hand is the stick; the first one lifted keeps the job until it drops
    if (side && up(side) < -1.35) side = 0; if (!side) { side = R > -1.05 ? 16 : L > -1.05 ? 15 : 0; c = null } const o = side === 16 ? 15 : 16; if (!side || s.want) { s.x = s.z = 0; s.stick = 0; s.run = false } else { const x = fx.f(-p[side].x * ar / W, t), y = fy.f(p[side].y / W, t); if (!c) c = [x, y]; let dx = x - c[0], dy = y - c[1]; const l = Math.hypot(dx, dy); s.run = l > 1.15; if (l > 1.4) { c[0] += dx * (1 - 1.4 / l); c[1] += dy * (1 - 1.4 / l) } const k = l < .22 ? 0 : clamp((l - .22) / .5, 0, 1) / l; s.x = dx * k; s.z = dy * k; s.stick = side }
    const hi = (side ? up(o) : Math.max(L, R)) > .35; if (hi && !held) { held = 1; s.onAct && s.onAct() } else if (!hi) held = 0;
  };
  return s;
}

export function makeWebcam() {
  const st = { on: false, err: '', people: 0, delegate: '' };
  const hand = makeHands();
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, poses = [];
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 180; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  function draw() {
    const w = preview.width, h = preview.height;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    poses.forEach((lm, k) => {
      pg.strokeStyle = '#b4d0ff'; pg.lineWidth = 3; pg.lineCap = 'round';
      for (const [a, b] of [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16]]) {
        if ((lm[a].visibility ?? 1) < 0.45 || (lm[b].visibility ?? 1) < 0.45) continue;
        pg.beginPath(); pg.moveTo(lm[a].x * w, lm[a].y * h); pg.lineTo(lm[b].x * w, lm[b].y * h); pg.stroke();
      }
      if (k === 0) for (const q of [15, 16]) if ((lm[q].visibility ?? 1) > .45) { pg.fillStyle = hand.wheel ? '#dda842' : hand.stick === q ? '#ff5747' : '#fff'; pg.beginPath(); pg.arc(lm[q].x * w, lm[q].y * h, hand.stick === q || hand.wheel ? 12 : 8, 0, 7); pg.fill() }
    });
    pg.restore();
  }

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (!landmarker) { draw(); return }
    if (!video || video.readyState < 2 || video.currentTime === lastT) return;
    lastT = video.currentTime;
    const t = now(), ar = video.videoWidth / video.videoHeight || 4 / 3;
    try {
      const r = landmarker.detectForVideo(video, t);
      const list = (r.landmarks || []).map((p, i) => ({ p, w: r.worldLandmarks && r.worldLandmarks[i], cx: 1 - (p[11].x + p[12].x) / 2 }));
      // right of the picture (as you see yourselves) = Player 1
      list.sort((a, b) => b.cx - a.cx);
      poses = list.map(o => o.p); st.people = list.length;
      if (list[0]) hand.feed(list[0].p, t, ar);
    } catch (e) { st.err = String(e) }
    draw();
  }

  return {
    st, preview, hand,
    async start(onStatus = () => { }) {
      if (running) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera');
      onStatus('Asking for the camera…');
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
      video = document.createElement('video'); video.playsInline = true; video.muted = true; video.srcObject = stream; await video.play();
      running = true; loop();
      let stage = 'Loading body tracking (1/3)';
      const t0 = now(), tick = setInterval(() => onStatus(stage.startsWith('Downloading') ? `${stage}… ${Math.round(modelPct * 100)}%` : `${stage}… ${Math.round((now() - t0) / 1000)} s`), 500);
      onStatus(stage + '…');
      const wait = (p, ms, why) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error(why), { name: 'Timeout' })), ms))]);
      try {
        const load = (async () => {
          const { FilesetResolver, PoseLandmarker } = await import(base + 'vision_bundle.mjs');
          const fs = await FilesetResolver.forVisionTasks(base + 'wasm');
          stage = 'Downloading the body model (2/3)';
          const model = await getModel();
          const opts = d => ({ baseOptions: { modelAssetBuffer: model, delegate: d }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
          stage = 'Starting body tracking (3/3)';
          // the graphics-card tracker is fastest but doesn't start on every computer: 8 s, then the processor; remember what worked
          const cpu = async () => { stage = 'Starting body tracking (3/3, slower mode, can take ~30 s the first time)'; st.delegate = 'CPU'; const l = await PoseLandmarker.createFromOptions(fs, opts('CPU')); try { localStorage.setItem('dp-camdel', 'CPU') } catch (e) { } return l };
          if (localStorage.getItem('dp-camdel') === 'CPU') return await cpu();
          try { const l = await wait(PoseLandmarker.createFromOptions(fs, opts('GPU')), 8000, 'gpu'); st.delegate = 'GPU'; try { localStorage.setItem('dp-camdel', 'GPU') } catch (e) { } return l }
          catch (e) { console.warn('camera: GPU tracker failed, using CPU', e); return await cpu() }
        })();
        landmarker = await wait(load, 150000, 'slow');
      } finally { clearInterval(tick) }
      if (!running) return false;
      st.on = true; return true;
    },
    stop() { running = false; landmarker = null; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video = null; poses = [] },
    // is this player in view right now?
    live() { return st.on && now() - hand.seen < 600 },
    // testing: feed landmarks
    feed(p, t = now(), ar = 4 / 3) { st.on = true; hand.feed(p, t, ar) },
  };
}
