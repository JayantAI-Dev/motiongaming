// Webcam controls: stand (or sit) in front of the camera and ride with your body.
// MediaPipe Pose, shared with Leg Day Express (files load from its folder; nothing leaves the device).
//  - lean left/right (tilt your shoulders, shift your weight) = carve; the further you lean, the harder
//  - crouch down, or lean in towards the screen when sitting = tuck (go faster)
//  - hop, or throw both hands up = jump; lean while in the air = spin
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
    if (!/[?&]cpu=1/.test(location.search) && localStorage.getItem('hs-cam-cpu') !== '1') {
      // some computers hang on the graphics-card path: give it a few seconds, then use the processor
      try { lmk = await timeout(PoseLandmarker.createFromOptions(fs, opts('GPU')), 12000, 'GPU tracker') }
      catch (e) { log('GPU path failed:', e && e.message); localStorage.setItem('hs-cam-cpu', '1') }
    }
    if (!lmk) { say('Starting body tracking (slower mode)…'); lmk = await timeout(PoseLandmarker.createFromOptions(fs, opts('CPU')), 45000, 'CPU tracker') }
    log('ready in', Math.round(performance.now() - t0), 'ms');
    return lmk;
  };
  trackerP = run().catch(e => { log('failed:', e && e.message); trackerP = null; throw e });
  trackerP.onStatus = onStatus;
  return trackerP;
}


export function createCamera() {
  const st = { on: false, lastSeen: 0, cal: null, lean: 0, steer: 0, tuck: 0, jumpArmed: true, handsArmed: true, jumps: 0, shY: null, shW0: null, err: '', seen: false };
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, lm = null;
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 180; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  function analyse(p, t) {
    const L = i => p[i], vis = i => (p[i].visibility ?? 1) > 0.5 && p[i].x > 0.01 && p[i].x < 0.99 && p[i].y > 0.01 && p[i].y < 1.0;
    const ar = (video && video.videoWidth / video.videoHeight) || 16 / 9;
    if (!vis(11) || !vis(12)) { st.seen = false; return }
    st.seen = true; st.lastSeen = t;
    const sh = { x: (L(11).x + L(12).x) / 2, y: (L(11).y + L(12).y) / 2 };
    const shW = Math.max(0.03, Math.hypot((L(11).x - L(12).x) * ar, L(11).y - L(12).y));
    const hips = vis(23) && vis(24);
    const torso = hips ? Math.max(0.05, Math.hypot((sh.x - (L(23).x + L(24).x) / 2) * ar, sh.y - (L(23).y + L(24).y) / 2)) : shW * 1.45;
    if (!st.cal) calibrate();
    // lean: shoulder tilt plus how far you moved sideways (mirror view, + = your right)
    const tilt = (L(12).y - L(11).y) / shW;
    const off = ((1 - sh.x) - st.cal.x) * ar / shW;
    const raw = off * 0.8 + tilt * 1.7;
    st.lean += (raw - st.lean) * 0.45;
    const l = st.lean, dz = 0.07;
    st.steer = clamp(Math.sign(l) * Math.max(0, Math.abs(l) - dz) / 0.5, -1, 1);
    if (Math.abs(l) < 0.12) st.cal.x += ((1 - sh.x) - st.cal.x) * 0.004; // where you stand slowly becomes the centre
    // tuck: shoulders drop (crouch) or get bigger (lean in towards the screen)
    if (st.shY == null) { st.shY = sh.y; st.shW0 = shW }
    const down = (sh.y - st.shY) / torso, grow = shW / st.shW0 - 1, up = (st.shY - sh.y) / torso;
    const tk = Math.max(clamp((down - 0.07) / 0.18, 0, 1), clamp((grow - 0.08) / 0.14, 0, 1));
    st.tuck += (tk - st.tuck) * 0.35;
    // jump: a hop, or both hands thrown up above the head
    if (up > 0.17 && st.jumpArmed) { st.jumpArmed = false; st.jumps++ } else if (up < 0.07) st.jumpArmed = true;
    const handsUp = vis(15) && vis(16) && L(15).y < sh.y - shW * 0.55 && L(16).y < sh.y - shW * 0.55;
    if (handsUp && st.handsArmed) { st.handsArmed = false; st.jumps++ } else if (!handsUp) st.handsArmed = true;
    // the standing baseline follows you slowly while you are neutral
    if (Math.abs(down) < 0.06 && Math.abs(grow) < 0.06) { st.shY += (sh.y - st.shY) * 0.03; st.shW0 += (shW - st.shW0) * 0.03 }
  }

  function draw() {
    const w = preview.width, h = preview.height, vw = (video && video.videoWidth) || 640, vh = (video && video.videoHeight) || 480;
    const sh = Math.min(vh, vw * h / w), sy = (vh - sh) / 2, sw2 = sh * w / h, sx = (vw - sw2) / 2;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, sx, sy, sw2, sh, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    if (lm) {
      const X = x => (x * vw - sx) / sw2 * w, Y = y => (y * vh - sy) / sh * h;
      pg.strokeStyle = '#6fe3d4'; pg.lineWidth = 3; pg.lineCap = 'round';
      for (const [a, b] of [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [24, 26]]) {
        if ((lm[a].visibility ?? 1) < 0.5 || (lm[b].visibility ?? 1) < 0.5) continue;
        pg.beginPath(); pg.moveTo(X(lm[a].x), Y(lm[a].y)); pg.lineTo(X(lm[b].x), Y(lm[b].y)); pg.stroke();
      }
    }
    pg.restore();
    // lean meter along the bottom
    pg.fillStyle = 'rgba(0,0,0,.5)'; pg.fillRect(20, h - 16, w - 40, 6);
    pg.fillStyle = '#6fe3d4'; pg.fillRect(w / 2 + Math.min(0, st.steer) * (w / 2 - 20), h - 16, Math.abs(st.steer) * (w / 2 - 20), 6);
    pg.fillStyle = '#fff'; pg.fillRect(w / 2 - 1, h - 19, 2, 12);
    if (st.tuck > 0.3) { pg.font = '700 13px system-ui'; pg.fillStyle = '#9ff2e6'; pg.fillText('TUCK', 8, 18) }
  }

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (!landmarker || !video || video.readyState < 2 || video.currentTime === lastT) return;
    lastT = video.currentTime;
    const t = now();
    try { const r = landmarker.detectForVideo(video, t); lm = r.landmarks && r.landmarks[0] || null; if (lm) analyse(lm, t); else st.seen = false } catch (e) { st.err = String(e) }
    draw();
  }
  function calibrate() { if (!lm) { st.cal = null; return } st.cal = { x: 1 - (lm[11].x + lm[12].x) / 2 }; st.shY = null; st.lean = 0 }

  return {
    st, preview, calibrate,
    async start(onStatus = () => {}) {
      if (running) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera');
      onStatus('Asking for the camera…');
      const touch = matchMedia('(pointer:coarse)').matches;
      stream = await navigator.mediaDevices.getUserMedia({ video: touch ? { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' } : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
      try { const tr = stream.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {}; if (cap.zoom && cap.zoom.min != null) await tr.applyConstraints({ advanced: [{ zoom: cap.zoom.min }] }) } catch (e) {}
      video = document.createElement('video'); video.playsInline = true; video.muted = true; video.srcObject = stream; await video.play();
      if (!landmarker) landmarker = await loadTracker(onStatus);
      st.on = true; running = true; loop();
      return true;
    },
    stop() { running = false; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video = null },
    live() { return st.on && now() - st.lastSeen < 800 },
    // {steer, tuck, jump} where jump counts up each time you jump
    read() { const ok = this.live(); return { steer: ok ? st.steer : 0, tuck: ok ? st.tuck : 0, jumps: st.jumps } },
    feed(p, t) { lm = p; analyse(p, t) },
  };
}
