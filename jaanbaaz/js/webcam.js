// Camera play: sit or stand in front of a webcam and hold a rifle that is not there.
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

// the first hand you raise is the rifle: the aim follows it, and it fires by itself while it rests on a gunman. Raise the other hand and you walk.
// Lower both and you duck behind cover, which also reloads. Shake the rifle hand to throw a flashbang. Hold still on a door or a rope and it is used.
function makeAim() {
  const px = oneEuro(1.0, 2.4), py = oneEuro(1.0, 2.4), s = { seen: 0, x: 0, y: 0, lit: false, walk: 0, shake: 0, main: 0, sw: 0 }; let down = 0, hist = [];
  s.feed = (p, t, ar) => {
    const vis = i => (p[i].visibility ?? 1) > .45; if (!vis(11) || !vis(12)) return; s.seen = t; const w0 = Math.max(.05, Math.hypot((p[11].x - p[12].x) * ar, p[11].y - p[12].y)); s.sw = s.sw ? s.sw + (w0 - s.sw) * .06 : w0; const W = s.sw, sy = (p[11].y + p[12].y) / 2, sx = (p[11].x + p[12].x) / 2 * ar;
    // how high a hand is, in shoulder widths: 0 = shoulder, minus = below
    const h = i => vis(i) ? (sy - p[i].y) / W : -9, L = h(15), R = h(16), up = v => v > (s.lit ? -1.15 : -.85);
    if (!up(L) && !up(R)) { down = down || t; if (t - down > 220) { s.lit = false; s.main = 0; s.walk = 0; hist = [] } } else { down = 0; if (!s.main || !up(s.main === 15 ? L : R)) { s.main = R >= L ? 16 : 15; px.reset(); py.reset(); hist = [] } s.lit = true }
    if (s.main) { const m = p[s.main], x = -(m.x * ar - sx) / W + (s.main === 16 ? -.55 : .55), y = (sy - m.y) / W + .25; s.x = clamp(px.f(x, t) * 1.15, -1.3, 1.3); s.y = clamp(py.f(y, t) * 1.0, -1, 1);
      const o = s.main === 16 ? L : R; s.walk = up(o) ? clamp((o + 1.15) / .7, .35, 1) : 0;
      // shaking: a long way travelled, but nowhere reached
      hist.push([t, m.x * ar / W, m.y / W]); while (hist.length && t - hist[0][0] > 500) hist.shift(); let d = 0; for (let i = 1; i < hist.length; i++) d += Math.hypot(hist[i][1] - hist[i - 1][1], hist[i][2] - hist[i - 1][2]); const n = hist.length > 3 ? Math.hypot(hist[hist.length - 1][1] - hist[0][1], hist[hist.length - 1][2] - hist[0][2]) : 0; const v = clamp((d - n * 1.2 - .75) / .9, 0, 1); s.shake += (v - s.shake) * (v > s.shake ? .5 : .12) } else { s.shake = 0 }
  };
  return s;
}

export function makeWebcam() {
  const st = { on: false, err: '', people: 0, delegate: '' };
  const hand = makeAim();
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, poses = [];
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 180; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  function draw() {
    const w = preview.width, h = preview.height;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    poses.forEach((lm, k) => {
      pg.strokeStyle = k === 0 ? '#ff9a3a' : '#777'; pg.lineWidth = 2.5; pg.lineCap = 'round';
      for (const [a, b] of [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16]]) {
        if ((lm[a].visibility ?? 1) < 0.45 || (lm[b].visibility ?? 1) < 0.45) continue;
        pg.beginPath(); pg.moveTo(lm[a].x * w, lm[a].y * h); pg.lineTo(lm[b].x * w, lm[b].y * h); pg.stroke();
      }
      if (k === 0) for (const q of [15, 16]) { if ((lm[q].visibility ?? 1) < .45) continue; const x = lm[q].x * w, y = lm[q].y * h, T = q === hand.main && hand.lit; if (T) { const r = pg.createRadialGradient(x, y, 2, x, y, 34 + hand.shake * 20); r.addColorStop(0, '#ff8a2a'); r.addColorStop(1, '#ff8a2a00'); pg.fillStyle = r; pg.beginPath(); pg.arc(x, y, 54, 0, 7); pg.fill() } pg.fillStyle = T ? '#fff' : hand.walk && hand.main && q !== hand.main ? '#8fd08a' : '#8a8478'; pg.beginPath(); pg.arc(x, y, 8, 0, 7); pg.fill() }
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
          const cpu = async () => { stage = 'Starting body tracking (3/3, slower mode, can take ~30 s the first time)'; st.delegate = 'CPU'; const l = await PoseLandmarker.createFromOptions(fs, opts('CPU')); try { localStorage.setItem('jb-camdel', 'CPU') } catch (e) { } return l };
          if (localStorage.getItem('jb-camdel') === 'CPU') return await cpu();
          try { const l = await wait(PoseLandmarker.createFromOptions(fs, opts('GPU')), 8000, 'gpu'); st.delegate = 'GPU'; try { localStorage.setItem('jb-camdel', 'GPU') } catch (e) { } return l }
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
