// Webcam controls for computers: jog on the spot in front of the camera to run.
// MediaPipe Pose (vendored, runs on the device; no video leaves it) finds hips, knees and shoulders:
//  - steps: the knees take turns rising (or ankles, if the knees are hidden)
//  - lanes: stand left, centre or right of where you started (a side-step moves one lane)
//  - jump: a hop lifts the hips;  duck: a squat drops the shoulders
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => performance.now();
const base = new URL('../vendor/mediapipe/', import.meta.url).href;

export function createCamera(cb = {}) {
  const st = {
    on: false, seen: 0, lastSeen: 0, full: false, err: '',
    d: 0, floor: 0.05, amp: 0.2, armed: true, gaps: [], lastStep: 0, regular: 0, pending: 0, times: [], total: 0,
    cal: null, lane: 1, lastJump: 0, lastDuck: 0, hipY: null, shY: null,
  };
  const emit = (k, v) => { try { cb[k] && cb[k](v) } catch (e) { console.error(e) } };
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, lm = null;
  const preview = document.createElement('canvas'); preview.width = 160; preview.height = 120; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  function step(t) {
    const dt = t - st.lastStep; st.lastStep = t;
    if (dt > 180 && dt < 1600) st.regular++; else st.regular = 1;
    st.times.push(t); if (st.times.length > 8) st.times.shift();
    if (st.regular < 3) { st.pending++; return }
    const n = st.pending + 1; st.pending = 0; st.total += n; emit('step', n);
  }

  function analyse(p, t) {
    const L = i => p[i], vis = i => (p[i].visibility ?? 1) > 0.5;
    const ar = (video && video.videoWidth / video.videoHeight) || 4 / 3;
    if (!vis(11) || !vis(12) || !vis(23) || !vis(24)) { st.full = false; return }
    const sh = { x: (L(11).x + L(12).x) / 2, y: (L(11).y + L(12).y) / 2 }, hp = { x: (L(23).x + L(24).x) / 2, y: (L(23).y + L(24).y) / 2 };
    const torso = Math.max(0.05, Math.hypot((sh.x - hp.x) * ar, sh.y - hp.y));
    const shW = Math.max(0.03, Math.abs(L(11).x - L(12).x) * ar);
    st.lastSeen = t; st.seen++;
    const knees = vis(25) && vis(26), ankles = vis(27) && vis(28);
    st.full = knees;
    if (!st.cal) calibrate();
    // ---- steps: each time a foot comes up (heel flick or knee lift), the two legs' heights differ.
    // Peaks of that difference, against your own running range, are steps.
    if ((knees || ankles) && t - st.lastJump > 500) {
      let v = 0;
      if (knees) v += Math.abs(L(25).y - L(26).y) / torso;
      if (ankles) v += Math.abs(L(27).y - L(28).y) / torso;
      st.d += (v - st.d) * 0.6; v = st.d;
      st.floor = v < st.floor ? v : st.floor + (v - st.floor) * 0.01;
      st.amp = v > st.amp ? st.amp + (v - st.amp) * 0.5 : st.amp + (v - st.amp) * 0.025;
      const rng = Math.max(0.06, st.amp - st.floor);
      const g = st.gaps.slice().sort((x, y) => x - y), med = g.length >= 3 ? g[g.length >> 1] : 0;
      if (st.armed && v > st.floor + Math.max(0.04, 0.45 * rng) && t - st.lastStep > Math.max(200, 0.45 * med)) {
        if (t - st.lastStep < 1600) { st.gaps.push(t - st.lastStep); if (st.gaps.length > 5) st.gaps.shift() }
        st.armed = false; step(t);
      } else if (!st.armed && v < st.floor + 0.25 * rng) st.armed = true;
    }
    if (t - st.lastStep > 2000) { st.regular = 0; st.pending = 0 }
    // ---- lanes: where you stand, mirrored like a mirror
    const off = ((1 - hp.x) - st.cal.x) * ar / shW;
    const want = off < -0.85 ? 0 : off > 0.85 ? 2 : (Math.abs(off) < 0.55 ? 1 : st.lane);
    if (want !== st.lane) { st.lane = want; emit('lane', want) }
    // ---- hop and squat, against a slowly following baseline
    if (st.hipY == null) { st.hipY = hp.y; st.shY = sh.y }
    const up = (st.hipY - hp.y) / torso, down = (sh.y - st.shY) / torso;
    if (up > 0.2 && t - st.lastJump > 650) { st.lastJump = t; emit('jump') }
    else if (down > 0.32 && t - st.lastDuck > 650) { st.lastDuck = t; emit('duck') }
    if (up < 0.1 && down < 0.15) { st.hipY += (hp.y - st.hipY) * 0.03; st.shY += (sh.y - st.shY) * 0.03 }
  }

  function draw() {
    const w = preview.width, h = preview.height;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    if (lm) {
      pg.strokeStyle = '#7cf0a8'; pg.lineWidth = 2.5; pg.lineCap = 'round';
      for (const [a, b] of [[11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [11, 13], [13, 15], [12, 14], [14, 16]]) {
        if ((lm[a].visibility ?? 1) < 0.5 || (lm[b].visibility ?? 1) < 0.5) continue;
        pg.beginPath(); pg.moveTo(lm[a].x * w, lm[a].y * h); pg.lineTo(lm[b].x * w, lm[b].y * h); pg.stroke();
      }
    }
    pg.restore();
  }

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (!landmarker || !video || video.readyState < 2 || video.currentTime === lastT) return;
    lastT = video.currentTime;
    const t = now();
    try {
      const r = landmarker.detectForVideo(video, t);
      lm = r.landmarks && r.landmarks[0] || null;
      if (lm) analyse(lm, t); else st.full = false;
    } catch (e) { st.err = String(e) }
    draw();
  }

  function calibrate() {
    if (!lm) { st.cal = null; return }
    const hx = (lm[23].x + lm[24].x) / 2;
    st.cal = { x: 1 - hx }; st.lane = 1; st.hipY = null;
  }

  return {
    st, preview,
    async start(onStatus = () => {}) {
      if (running) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera');
      onStatus('Asking for the camera…');
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
      video = document.createElement('video'); video.playsInline = true; video.muted = true; video.srcObject = stream; await video.play();
      onStatus('Loading body tracking…');
      const { FilesetResolver, PoseLandmarker } = await import(base + 'vision_bundle.mjs');
      const fs = await FilesetResolver.forVisionTasks(base + 'wasm');
      const opts = d => ({ baseOptions: { modelAssetPath: base + 'pose_landmarker_lite.task', delegate: d }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
      try { landmarker = await PoseLandmarker.createFromOptions(fs, opts('GPU')) } catch (e) { landmarker = await PoseLandmarker.createFromOptions(fs, opts('CPU')) }
      st.on = true; running = true; loop();
      return true;
    },
    stop() { running = false; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video = null },
    live() { return st.on && now() - st.lastSeen < 1000 },
    calibrate,
    lane: () => st.lane,
    // testing: feed landmarks with a timestamp
    feed(p, t) { lm = p; analyse(p, t) },
    cadence(t = now()) {
      const ts = st.times;
      if (st.regular < 3 || ts.length < 3 || t - st.lastStep > 1400) return 0;
      const n = Math.min(ts.length - 1, 6), span = ts[ts.length - 1] - ts[ts.length - 1 - n];
      const c = 60000 * n / Math.max(span, 1), due = span / n, late = t - st.lastStep;
      return late > due * 1.6 ? c * clamp(1 - (late - due * 1.6) / 600, 0, 1) : c;
    },
  };
}
