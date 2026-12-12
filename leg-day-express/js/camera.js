// Webcam controls for computers: jog on the spot in front of the camera to run.
// MediaPipe Pose (vendored, runs on the device; no video leaves it). Head and shoulders are enough:
//  - steps: legs taking turns to rise, or (upper body only) arms pumping
//  - lanes: lean left or right (shoulder tilt + sideways shift), one lane per lean
//  - jump: shoulders pop up (hop);  duck: shoulders drop (duck or squat)
//  - arms: how high each arm is raised, so the runner can copy you
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => performance.now();
const base = new URL('../vendor/mediapipe/', import.meta.url).href;

const log = (...a) => console.info('[cam]', ...a);
const timeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(what + ' timed out')), ms))]);
// download a file with progress, so a slow connection shows numbers instead of a frozen message
async function fetchBytes(url, onBytes) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const total = +r.headers.get('content-length') || 0;
  if (!r.body || !r.body.getReader) return new Uint8Array(await r.arrayBuffer());
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(n, total) }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length } return out;
}
// The tracker is loaded once per page and shared (so the menu can warm it up before you press Play).
let trackerP = null;
export function loadTracker(onStatus = () => {}) {
  if (trackerP) { trackerP.onStatus = onStatus; return trackerP }
  const say = t => { try { trackerP.onStatus(t) } catch (e) {} };
  const run = async () => {
    const t0 = performance.now();
    say('Loading body tracking…');
    const { FilesetResolver, PoseLandmarker } = await timeout(import(base + 'vision_bundle.mjs'), 30000, 'tracking code');
    // fetch the big files ourselves with a progress readout; the browser keeps them cached for next time
    const got = { w: 0, m: 0 }, tot = { w: 15e6, m: 5.8e6 };
    const show = () => say(`Downloading body tracking… ${((got.w + got.m) / 1e6).toFixed(1)} of ${((tot.w + tot.m) / 1e6).toFixed(0)} MB`);
    const [, model] = await timeout(Promise.all([
      fetchBytes(base + 'wasm/vision_wasm_internal.wasm', (n, t) => { got.w = n; if (t) tot.w = t; show() }),
      fetchBytes(base + 'pose_landmarker_lite.task', (n, t) => { got.m = n; if (t) tot.m = t; show() }),
    ]), 180000, 'download');
    log('downloaded in', Math.round(performance.now() - t0), 'ms');
    say('Starting body tracking…');
    const fs = await timeout(FilesetResolver.forVisionTasks(base + 'wasm'), 45000, 'tracking engine');
    const opts = d => ({ baseOptions: { modelAssetBuffer: model, delegate: d }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    let lmk = null;
    if (!/[?&]cpu=1/.test(location.search) && localStorage.getItem('lde-cam-cpu') !== '1') {
      // some computers hang on the graphics-card path: give it a few seconds, then use the processor
      try { lmk = await timeout(PoseLandmarker.createFromOptions(fs, opts('GPU')), 12000, 'GPU tracker') }
      catch (e) { log('GPU path failed:', e && e.message); localStorage.setItem('lde-cam-cpu', '1') }
    }
    if (!lmk) { say('Starting body tracking (slower mode)…'); lmk = await timeout(PoseLandmarker.createFromOptions(fs, opts('CPU')), 45000, 'CPU tracker') }
    log('ready in', Math.round(performance.now() - t0), 'ms');
    return lmk;
  };
  trackerP = run().catch(e => { log('failed:', e && e.message); trackerP = null; throw e });
  trackerP.onStatus = onStatus;
  return trackerP;
}

export function createCamera(cb = {}) {
  const st = {
    on: false, seen: 0, lastSeen: 0, full: false, err: '',
    d: 0, floor: 0.05, amp: 0.2, armed: true, gaps: [], lastStep: 0, regular: 0, pending: 0, times: [], total: 0,
    cal: null, lane: 1, lastJump: 0, lastDuck: 0, shY: null, leanArmed: true, lean: 0, src: '', view: '', arms: null,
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

  // peak counter shared by the step signals (legs, or arms when only the upper body is in view)
  function peaks(v, t) {
    st.d += (v - st.d) * 0.6; v = st.d;
    st.floor = v < st.floor ? v : st.floor + (v - st.floor) * 0.01;
    st.amp = v > st.amp ? st.amp + (v - st.amp) * 0.5 : st.amp + (v - st.amp) * 0.025;
    const rng = Math.max(0.06, st.amp - st.floor);
    const g = st.gaps.slice().sort((x, y) => x - y), med = g.length >= 3 ? g[g.length >> 1] : 0;
    if (st.armed && v > st.floor + Math.max(0.05, 0.45 * rng) && t - st.lastStep > Math.max(200, 0.45 * med)) {
      if (t - st.lastStep < 1600) { st.gaps.push(t - st.lastStep); if (st.gaps.length > 5) st.gaps.shift() }
      st.armed = false; step(t);
    } else if (!st.armed && v < st.floor + 0.25 * rng) st.armed = true;
  }

  function analyse(p, t) {
    const L = i => p[i], vis = i => (p[i].visibility ?? 1) > 0.5 && p[i].y > 0.01 && p[i].y < (i <= 12 ? 1.0 : 0.97) && p[i].x > 0.01 && p[i].x < 0.99; // guessed points off the picture don't count (shoulders may touch the bottom edge)
    const ar = (video && video.videoWidth / video.videoHeight) || 4 / 3;
    // the shoulders are enough: sitting close to a laptop works too
    if (!vis(11) || !vis(12)) { st.full = false; st.arms = null; st.tilt = 0; return }
    const sh = { x: (L(11).x + L(12).x) / 2, y: (L(11).y + L(12).y) / 2 };
    const shW = Math.max(0.03, Math.hypot((L(11).x - L(12).x) * ar, L(11).y - L(12).y));
    const hips = vis(23) && vis(24), knees = vis(25) && vis(26), ankles = vis(27) && vis(28), wrists = vis(15) && vis(16);
    const torso = hips ? Math.max(0.05, Math.hypot((sh.x - (L(23).x + L(24).x) / 2) * ar, sh.y - (L(23).y + L(24).y) / 2)) : shW * 1.45;
    st.lastSeen = t; st.seen++; st.full = true; st.view = knees ? 'full' : hips ? 'half' : wrists ? 'upper' : 'head';
    if (!st.cal) calibrate();

    // ---- steps: legs when they're in view, else pumping arms (each hand coming up is a step)
    let v = null, src = '';
    if (knees || ankles) { v = 0; src = 'legs'; if (knees) v += Math.abs(L(25).y - L(26).y) / torso; if (ankles) v += Math.abs(L(27).y - L(28).y) / torso }
    else if (wrists) {
      // a hand held up high is a wave or a raised arm, not running
      const high = i => L(i).y < L(i - 4).y - 0.25 * shW;
      if (!high(15) && !high(16)) { src = 'arms'; v = Math.abs(L(15).y - L(16).y) / shW * 0.6 } else { src = 'arms'; v = st.floor }
    }
    else {
      // only head and shoulders: jogging bobs them up and down once per step
      src = 'bob'; st.bobY = st.bobY == null ? sh.y : st.bobY + (sh.y - st.bobY) * 0.08;
      v = Math.max(0, st.bobY - sh.y) / shW * 3;
    }
    if (src !== st.src) { st.src = src; st.floor = 0.05; st.amp = 0.2; st.d = v || 0; st.armed = true }
    if (v != null && t - st.lastJump > 500) peaks(v, t);
    if (t - st.lastStep > 2000) { st.regular = 0; st.pending = 0 }

    // ---- lean: tilt of the shoulders plus how far the head and shoulders moved sideways (mirror view)
    const tilt = (L(12).y - L(11).y) / shW;          // + when your right shoulder dips
    const off = ((1 - sh.x) - st.cal.x) * ar / shW;   // + when you move to your right
    st.lean += (off * 0.9 + tilt * 1.6 - st.lean) * 0.35; const lean = st.lean;
    if (lean > 0.65 && st.leanArmed) { st.leanArmed = false; emit('lane', 1) }
    else if (lean < -0.65 && st.leanArmed) { st.leanArmed = false; emit('lane', -1) }
    else if (Math.abs(lean) < 0.25) st.leanArmed = true;
    // where you stand slowly becomes the new centre, so a lean is always measured from where you are
    if (Math.abs(lean) < 0.25) st.cal.x += ((1 - sh.x) - st.cal.x) * 0.02;

    // ---- hop and duck, from the shoulders against a slowly following baseline
    if (st.shY == null) st.shY = sh.y;
    const up = (st.shY - sh.y) / torso, down = (sh.y - st.shY) / torso;
    if (up > 0.22 && t - st.lastJump > 650) { st.lastJump = t; emit('jump') }
    else if (down > 0.3 && t - st.lastDuck > 900) { st.lastDuck = t; emit('duck') }
    if (up < 0.1 && down < 0.12) st.shY += (sh.y - st.shY) * 0.04;

    // ---- arms: how high each upper arm is raised (0 down, PI/2 out to the side, PI straight up)
    const raise = (s, e) => vis(s) && vis(e) ? Math.atan2(Math.abs(L(e).x - L(s).x) * ar, L(e).y - L(s).y) : null;
    st.arms = { R: raise(12, 14), L: raise(11, 13) };
    // how far the shoulders tilt, so the runner can lean with you
    st.tilt = Math.atan2(L(12).y - L(11).y, Math.max(0.01, Math.abs(L(11).x - L(12).x) * ar));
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
    st.cal = { x: 1 - (lm[11].x + lm[12].x) / 2 }; st.shY = null; st.leanArmed = true;
  }

  return {
    st, preview,
    async start(onStatus = () => {}) {
      if (running) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera');
      onStatus('Asking for the camera…');
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
      video = document.createElement('video'); video.playsInline = true; video.muted = true; video.srcObject = stream; await video.play();
      if (!landmarker) landmarker = await loadTracker(onStatus);
      st.on = true; running = true; loop();
      return true;
    },
    stop() { running = false; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video = null },
    live() { return st.on && now() - st.lastSeen < 1000 },
    calibrate,
    arms: () => st.arms,
    tilt: () => (now() - st.lastSeen < 500 ? st.tilt || 0 : 0),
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
