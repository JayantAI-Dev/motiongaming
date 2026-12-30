// Camera play: stand in front of a webcam and climb with empty hands.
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

// Climbing with empty hands. Fists up in front of the chest = he runs, hands down = he stands. Lean = steer. Both hands thrown up = jump. Duck = roll.
// On a wall every reach upwards pulls him a little higher. On a rope: lean to swing, drop the hands to let go.
function makeRider() {
  const px = oneEuro(1.4, 1.8), py = oneEuro(1.8, 2.2), s = { seen: 0, steer: 0, run: 0, up: 0, sw: 0, mid: null, sy: null, pull: 0, both: false, duck: false, mode: 'run', onJump: null, onRoll: null, steps: 0 }; let two = 0, side = 0, down = 0, last = 0, rolled = 0;
  s.feed = (p, t, ar) => {
    const vis = i => (p[i].visibility ?? 1) > .45; if (!vis(11) || !vis(12)) return; const dt = Math.min(.1, (t - (last || t)) / 1000); last = t; const L = vis(15), R = vis(16); s.seen = t; const w = Math.max(.05, Math.hypot((p[11].x - p[12].x) * ar, p[11].y - p[12].y)); s.sw = s.sw ? s.sw + (w - s.sw) * .06 : w; const W = s.sw, sy = (p[11].y + p[12].y) / 2, h = i => (sy - p[i].y) / W, uL = L && h(15) > .6, uR = R && h(16) > .6, cL = L && h(15) > -.75, cR = R && h(16) > -.75; s.up = (uL ? 1 : 0) + (uR ? 1 : 0);
    s.pull = Math.max(0, s.pull - dt);
    if (s.mode === 'rope') { if (!cL && !cR) { down = down || t; if (t - down > 120) { s.onJump && s.onJump(); s.mode = 'run'; down = 0 } } else down = 0 }
    else if (s.mode === 'climb') { if (uL && !uR && side !== 1 || uR && !uL && side !== 2) { side = uL ? 1 : 2; s.pull = .75; s.steps++ } if (uL && uR && side !== 3) { side = 3; s.pull = .5 } }
    else if (uL && uR) { two = two || t; if (t - two > 40 && !s.both) { s.both = true; s.onJump && s.onJump() } } else { two = 0; if (!uL && !uR) s.both = false }
    s.run = cL || cR || s.up ? 1 : 0;
    const y = py.f(sy / 1, t); if (s.sy == null) s.sy = y; if (y < s.sy) s.sy += (y - s.sy) * .05; else s.sy += (y - s.sy) * .004; const dk = (y - s.sy) / W > .42; if (dk && !s.duck && t - rolled > 700 && s.mode === 'run') { rolled = t; s.onRoll && s.onRoll() } s.duck = dk;
    const sx = (p[11].x + p[12].x) / 2 * ar, hv = vis(23) && vis(24), hx = hv ? (p[23].x + p[24].x) / 2 * ar : null; if (s.mid == null) s.mid = sx; s.mid += (sx - s.mid) * .004; const roll = (p[12].y - p[11].y) / W, v = px.f(-(sx - (hv ? hx : s.mid)) / W * 1.5 + roll * 1.1, t), a = Math.abs(v); s.steer = a < .14 ? 0 : clamp((a - .14) * 1.7, 0, 1) * Math.sign(v);
  };
  return s;
}

export function makeWebcam() {
  const st = { on: false, err: '', people: 0, delegate: '' };
  const hand = makeRider();
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, poses = [];
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 180; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  function draw() {
    const w = preview.width, h = preview.height;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    poses.forEach((lm, k) => {
      pg.strokeStyle = k === 0 ? '#5fd6c8' : '#b9a7ff'; pg.lineWidth = 3; pg.lineCap = 'round';
      for (const [a, b] of [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16]]) {
        if ((lm[a].visibility ?? 1) < 0.45 || (lm[b].visibility ?? 1) < 0.45) continue;
        pg.beginPath(); pg.moveTo(lm[a].x * w, lm[a].y * h); pg.lineTo(lm[b].x * w, lm[b].y * h); pg.stroke();
      }
      if (k === 0) { const p = [15, 16].filter(q => (lm[q].visibility ?? 1) > .45).map(q => [lm[q].x * w, lm[q].y * h]); for (const c of p) { pg.fillStyle = hand.run ? '#ffe14a' : '#fff'; pg.beginPath(); pg.arc(c[0], c[1], hand.up ? 13 : 9, 0, 7); pg.fill() } }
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
          const cpu = async () => { stage = 'Starting body tracking (3/3, slower mode, can take ~30 s the first time)'; st.delegate = 'CPU'; const l = await PoseLandmarker.createFromOptions(fs, opts('CPU')); try { localStorage.setItem('pt-camdel', 'CPU') } catch (e) { } return l };
          if (localStorage.getItem('pt-camdel') === 'CPU') return await cpu();
          try { const l = await wait(PoseLandmarker.createFromOptions(fs, opts('GPU')), 8000, 'gpu'); st.delegate = 'GPU'; try { localStorage.setItem('pt-camdel', 'GPU') } catch (e) { } return l }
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
