// Webcam tracking for computers and phones: MediaPipe Pose runs in this browser (engine and body model
// shared with Leg Day Express; no video leaves the device). It turns your real reps into the athlete's reps.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => performance.now();
const base = new URL('../../leg-day-express/vendor/mediapipe/', import.meta.url).href;
const log = (...a) => console.info('[cam]', ...a);
const timeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(what + ' timed out')), ms))]);
// Download a file with progress. Gives up on a server that goes quiet (no bytes for a while) so the
// next copy can be tried. Sizes are known up front: servers may send a compressed length, which is
// smaller than what arrives, so their content-length is not used for the readout.
async function fetchBytes(url, onBytes, stallMs = 9000) {
  const ac = new AbortController(); let quiet = null;
  const arm = () => { clearTimeout(quiet); quiet = setTimeout(() => ac.abort(), stallMs) };
  arm();
  try {
    const r = await fetch(url, { signal: ac.signal, cache: 'force-cache' }); if (!r.ok) throw new Error(url + ' ' + r.status);
    if (!r.body || !r.body.getReader) { const b = new Uint8Array(await r.arrayBuffer()); onBytes(b.length); return b }
    const rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; arm(); parts.push(value); n += value.length; onBytes(n) }
    const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length } return out;
  } catch (e) { throw new Error((ac.signal.aborted ? 'stalled: ' : '') + url + ' ' + (e && e.message || e)) }
  finally { clearTimeout(quiet) }
}
// try each copy in turn (this site first, then official mirrors of the very same files)
async function fetchAny(urls, onBytes, say) {
  let last;
  for (let i = 0; i < urls.length; i++) {
    try { return { bytes: await fetchBytes(urls[i], onBytes), url: urls[i] } }
    catch (e) { last = e; log('download failed, trying the next copy:', e.message); onBytes(0); if (i + 1 < urls.length) say('Slow download. Trying another server…') }
  }
  throw last;
}
const WASM_MIRROR = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm/';
const MODEL_MIRROR = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
// The tracker is loaded once per page and shared (so the menu can warm it up before you press Play).
let trackerP = null;
export function loadTracker(onStatus = () => {}) {
  if (trackerP) { trackerP.onStatus = onStatus; return trackerP }
  const say = t => { try { trackerP.onStatus(t) } catch (e) {} };
  const run = async () => {
    const t0 = performance.now();
    say('Loading body tracking…');
    const { FilesetResolver, PoseLandmarker } = await timeout(import(base + 'vision_bundle.mjs'), 30000, 'tracking code');
    const got = { w: 0, m: 0 }, TOT = 14.94e6 + 5.78e6;
    const show = () => say(`Downloading body tracking… ${Math.round(Math.min(1, (got.w + got.m) / TOT) * 100)}%`);
    const [wasm, model] = await timeout(Promise.all([
      fetchAny([base + 'wasm/vision_wasm_internal.wasm', WASM_MIRROR + 'vision_wasm_internal.wasm', base + 'wasm/vision_wasm_internal.wasm?r=2'], n => { got.w = n; show() }, say),
      fetchAny([base + 'pose_landmarker_lite.task', MODEL_MIRROR, base + 'pose_landmarker_lite.task?r=2'], n => { got.m = n; show() }, say),
    ]), 240000, 'download');
    log('downloaded in', Math.round(performance.now() - t0), 'ms from', wasm.url, model.url);
    say('Starting body tracking…');
    // the engine loads its files from the same place the download worked from (now in the browser cache)
    const wasmBase = wasm.url.startsWith(WASM_MIRROR) ? WASM_MIRROR.slice(0, -1) : base + 'wasm';
    const fs = await timeout(FilesetResolver.forVisionTasks(wasmBase), 45000, 'tracking engine');
    // hand the engine the bytes we already have, so it never downloads the big file a second time
    try { fs.wasmBinaryPath = URL.createObjectURL(new Blob([wasm.bytes], { type: 'application/wasm' })) } catch (e) {}
    const opts = d => ({ baseOptions: { modelAssetBuffer: model.bytes, delegate: d }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    let lmk = null;
    if (!/[?&]cpu=1/.test(location.search) && localStorage.getItem('it-cam-cpu') !== '1') {
      // some computers hang on the graphics-card path: give it a few seconds, then use the processor
      try { lmk = await timeout(PoseLandmarker.createFromOptions(fs, opts('GPU')), 12000, 'GPU tracker') }
      catch (e) { log('GPU path failed:', e && e.message); localStorage.setItem('it-cam-cpu', '1') }
    }
    if (!lmk) { say('Starting body tracking (slower mode)…'); lmk = await timeout(PoseLandmarker.createFromOptions(fs, opts('CPU')), 45000, 'CPU tracker') }
    log('ready in', Math.round(performance.now() - t0), 'ms');
    return lmk;
  };
  trackerP = run().catch(e => { log('failed:', e && e.message); trackerP = null; throw e });
  trackerP.onStatus = onStatus;
  return trackerP;
}

// ---------- reading a rep from your body
// Each exercise asks for one signal (track): an elbow angle, how high the hands are, how far apart,
// or how high the body is. Its range adapts to you (a few reps teach it how far you move).
const DEF = {
  curl: [25, 125], curlish: [20, 100], pushdown: [70, 160], press: [0.05, 1.05], pull: [1.0, 0.1],
  raise: [0.05, 0.85], fly: [0.2, 0.85], ohext: [-0.6, 0.8], body: [-0.5, 0.0], run: [0, 1],
};
export function createCamera(cb = {}) {
  const st = { on: false, lastSeen: 0, track: 'curl', raw: 0, p: 0, lo: 0, hi: 1, seen: 0, legs: false, steps: 0, view: '', msg: '', err: '' };
  const emit = (k, v) => { try { cb[k] && cb[k](v) } catch (e) { console.error(e) } };
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, lm = null;
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 180; preview.className = 'camPrev';
  const pg = preview.getContext('2d');
  const sp = { d: 0, floor: 0.05, amp: 0.2, armed: true, last: 0, src: '' };

  function setTrack(tr) {
    st.track = tr; const d = DEF[tr] || [0, 1]; st.lo = d[0]; st.hi = d[1]; st.p = 0; st.n = 0; st.min = Infinity; st.max = -Infinity; st.body0 = null;
  }
  setTrack('curl');
  const ang = (a, b, c) => { const v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y; return Math.acos(clamp((v1x * v2x + v1y * v2y) / (Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y) + 1e-6), -1, 1)) * 180 / Math.PI };

  function analyse(p, t) {
    const ar = (video && video.videoWidth / video.videoHeight) || 4 / 3;
    const P = i => ({ x: p[i].x * ar, y: p[i].y, v: p[i].visibility ?? 1 });
    const vis = i => (p[i].visibility ?? 1) > 0.5 && p[i].y > 0.0 && p[i].y < 1.0 && p[i].x > 0.0 && p[i].x < 1.0;
    if (!vis(11) || !vis(12)) { st.view = 'none'; return }
    st.lastSeen = t; st.seen++;
    const s = { L: P(11), R: P(12) }, e = { L: P(13), R: P(14) }, w = { L: P(15), R: P(16) };
    const shW = Math.max(0.03, Math.hypot(s.L.x - s.R.x, s.L.y - s.R.y)), shY = (s.L.y + s.R.y) / 2;
    const arms = ['L', 'R'].filter(k => vis(k === 'L' ? 13 : 14) && vis(k === 'L' ? 15 : 16));
    const hips = vis(23) && vis(24), knees = vis(25) && vis(26), ankles = vis(27) && vis(28);
    st.view = knees ? 'full' : hips ? 'half' : 'upper';
    let r = null;
    const avg = f => arms.length ? arms.reduce((a, k) => a + f(k), 0) / arms.length : null;
    switch (st.track) {
      case 'curl': case 'curlish': r = avg(k => 180 - ang(s[k], e[k], w[k])); break;           // elbow bend, degrees
      case 'pushdown': r = avg(k => ang(s[k], e[k], w[k])); break;                                // elbow straightness
      case 'press': r = avg(k => (shY - w[k].y) / shW / 1.25); break;                            // hands above shoulders
      case 'pull': r = avg(k => (shY - w[k].y) / shW / 1.25); break;                             // (lower is the lift)
      case 'raise': { const hy = hips ? (p[23].y + p[24].y) / 2 : shY + shW * 1.5; r = avg(k => (hy - w[k].y) / Math.max(0.05, hy - shY)); break }
      case 'fly': r = arms.length === 2 ? 1 - Math.abs(w.L.x - w.R.x) / (shW * 3.2) : null; break; // hands coming together
      case 'ohext': r = avg(k => (e[k].y - w[k].y) / shW); break;                                // hands above the elbows
      case 'body': { r = -(hips ? (p[23].y + p[24].y) / 2 + shY * 0.5 : shY) / shW; break }      // how high you stand
    }
    if (r != null && st.track !== 'run') {
      st.raw = r; st.n++;
      st.min = Math.min(st.min, r); st.max = Math.max(st.max, r);
      let lo = st.lo, hi = st.hi;
      if (st.track === 'body') {
        // standing height is learnt from you: the top of your range is "standing"
        if (st.body0 == null) st.body0 = r; st.body0 = Math.max(st.body0 - 0.0005, r > st.body0 ? r : st.body0);
        hi = st.body0; lo = st.body0 - Math.max(0.45, (st.body0 - st.min) * 0.85);
      } else if (st.n > 40) {
        // after a few reps, stretch the range to what you actually do (never narrower than 60% of normal)
        const span = Math.abs(st.hi - st.lo), dir = Math.sign(st.hi - st.lo);
        if (dir > 0) { lo = Math.min(st.lo, st.min + span * 0.08); hi = Math.max(Math.min(st.hi, st.max - span * 0.08), lo + span * 0.6) }
        else { lo = Math.max(st.lo, st.max - span * 0.08); hi = Math.min(Math.max(st.hi, st.min + span * 0.08), lo - span * 0.6) }
      }
      const tgt = clamp((r - lo) / (hi - lo || 1), 0, 1);
      st.p += (tgt - st.p) * 0.55;
    }
    // steps for the treadmill: legs taking turns (knees/ankles), or arms pumping if your legs are out of view
    let v = null, src = '';
    if (knees || ankles) { v = 0; src = 'legs'; const tor = hips ? Math.abs(shY - (p[23].y + p[24].y) / 2) : shW * 1.45; if (knees) v += Math.abs(p[25].y - p[26].y) / tor; if (ankles) v += Math.abs(p[27].y - p[28].y) / tor }
    else if (arms.length === 2) { v = Math.abs(w.L.y - w.R.y) / shW * 0.5; src = 'arms' }
    st.legs = src === 'legs';
    if (src !== sp.src) { sp.src = src; sp.floor = 0.05; sp.amp = 0.2; sp.d = v || 0; sp.armed = true }
    if (v != null) {
      sp.d += (v - sp.d) * 0.6; v = sp.d;
      sp.floor = v < sp.floor ? v : sp.floor + (v - sp.floor) * 0.01;
      sp.amp = v > sp.amp ? sp.amp + (v - sp.amp) * 0.5 : sp.amp + (v - sp.amp) * 0.025;
      const rng = Math.max(0.12, sp.amp - sp.floor);
      if (sp.armed && v > sp.floor + Math.max(0.09, 0.45 * rng) && t - sp.last > 170) { sp.armed = false; sp.last = t; st.steps++; emit('step', 1) }
      else if (!sp.armed && v < sp.floor + 0.25 * rng) sp.armed = true;
    }
  }

  function draw() {
    const W = preview.width, H = preview.height;
    pg.save(); pg.translate(W, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, W, H); else { pg.fillStyle = '#111316'; pg.fillRect(0, 0, W, H) }
    if (lm) {
      pg.strokeStyle = '#ff7a5a'; pg.lineWidth = 3; pg.lineCap = 'round';
      for (const [a, b] of [[11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [11, 13], [13, 15], [12, 14], [14, 16]]) {
        if ((lm[a].visibility ?? 1) < 0.5 || (lm[b].visibility ?? 1) < 0.5) continue;
        pg.beginPath(); pg.moveTo(lm[a].x * W, lm[a].y * H); pg.lineTo(lm[b].x * W, lm[b].y * H); pg.stroke();
      }
      pg.fillStyle = '#fff'; for (const k of [15, 16]) { if ((lm[k].visibility ?? 1) < 0.5) continue; pg.beginPath(); pg.arc(lm[k].x * W, lm[k].y * H, 6, 0, 7); pg.fill() }
    }
    pg.restore();
    // the rep gauge on the preview
    pg.fillStyle = 'rgba(0,0,0,.45)'; pg.fillRect(W - 14, 8, 8, H - 16);
    pg.fillStyle = '#ff7a5a'; const h = (H - 16) * st.p; pg.fillRect(W - 14, H - 8 - h, 8, h);
  }
  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (!landmarker || !video || video.readyState < 2 || video.currentTime === lastT) { if (!landmarker) draw(); return }
    lastT = video.currentTime;
    const t = now();
    try { const r = landmarker.detectForVideo(video, t); lm = r.landmarks && r.landmarks[0] || null; if (lm) analyse(lm, t) } catch (e) { st.err = String(e) }
    draw();
  }
  return {
    st, preview, setTrack,
    async start(onStatus = () => {}) {
      if (running && landmarker) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera');
      onStatus('Asking for the camera…');
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
      try { const tr = stream.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {}; if (cap.zoom && cap.zoom.min != null) await tr.applyConstraints({ advanced: [{ zoom: cap.zoom.min }] }) } catch (e) {}
      video = document.createElement('video'); video.playsInline = true; video.muted = true; video.srcObject = stream; await video.play();
      running = true; loop();
      if (!landmarker) landmarker = await loadTracker(onStatus);
      st.on = true;
      return true;
    },
    stop() { running = false; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video = null },
    live() { return st.on && now() - st.lastSeen < 900 },
    feed(p, t, ar) { lm = p; if (ar) video = { videoWidth: ar * 480, videoHeight: 480, readyState: 0 }; analyse(p, t) },
  };
}
