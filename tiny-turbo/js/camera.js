// Webcam remote: hold one hand up in front of the laptop camera like the stick of an RC remote.
// MediaPipe Pose, shared with Leg Day Express (files load from its folder; nothing leaves the device).
//  - the raised hand (whichever is higher) steers: move it left or right of your chest
//  - lift it high above your head for a boost; drop it out of sight and the car coasts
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
    if (!/[?&]cpu=1/.test(location.search) && localStorage.getItem('tt-cam-cpu') !== '1') {
      // some computers hang on the graphics-card path: give it a few seconds, then use the processor
      try { lmk = await timeout(PoseLandmarker.createFromOptions(fs, opts('GPU')), 12000, 'GPU tracker') }
      catch (e) { log('GPU path failed:', e && e.message); localStorage.setItem('tt-cam-cpu', '1') }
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
  const st = { on: false, lastSeen: 0, steer: 0, high: false, seen: false, hand: -1, err: '' };
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, lm = null;
  const preview = document.createElement('canvas'); preview.width = 200; preview.height = 150; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  function analyse(p, t) {
    const L = i => p[i], vis = i => (p[i].visibility ?? 1) > 0.45 && p[i].x > -0.05 && p[i].x < 1.05 && p[i].y > -0.05 && p[i].y < 1.05;
    const ar = (video && video.videoWidth / video.videoHeight) || 16 / 9;
    if (!vis(11) || !vis(12)) { st.seen = false; return }
    const sh = { x: (L(11).x + L(12).x) / 2, y: (L(11).y + L(12).y) / 2 };
    const shW = Math.max(0.04, Math.hypot((L(11).x - L(12).x) * ar, L(11).y - L(12).y));
    const tip = (w, f) => vis(f) ? L(f) : vis(w) ? L(w) : null;
    const hl = tip(15, 19), hr = tip(16, 20);
    // only a hand held up counts (above the bottom of the chest)
    const up = h => h && (sh.y - h.y) / shW > -0.9;
    let h = st.hand;
    const a = up(hl) ? hl : null, b = up(hr) ? hr : null;
    if (a && b) { if (h < 0 || (h === 0 ? b.y < a.y - 0.1 : a.y < b.y - 0.1)) h = a.y < b.y ? 0 : 1 }
    else h = a ? 0 : b ? 1 : -1;
    st.hand = h; const hp = h === 0 ? a : h === 1 ? b : null;
    if (!hp) { st.seen = false; return }
    st.seen = true; st.lastSeen = t;
    // mirror view: hand to your right steers right
    const dx = ((1 - hp.x) - (1 - sh.x)) * ar / shW, dy = (sh.y - hp.y) / shW;
    // centre the steering on the side the hand is on (a right hand rests a little to the right)
    const rest = h === 1 ? 0.45 : -0.45;
    st.steer = clamp((dx - rest) / 0.85, -1, 1);
    st.high = dy > 1.55;
  }

  function draw() {
    const w = preview.width, h = preview.height, vw = (video && video.videoWidth) || 640, vh = (video && video.videoHeight) || 480;
    const sh = Math.min(vh, vw * h / w), sy = (vh - sh) / 2, sw2 = sh * w / h, sx = (vw - sw2) / 2;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, sx, sy, sw2, sh, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    if (lm) {
      const X = x => (x * vw - sx) / sw2 * w, Y = y => (y * vh - sy) / sh * h;
      pg.strokeStyle = 'rgba(127,240,220,.8)'; pg.lineWidth = 2.5; pg.lineCap = 'round';
      for (const [a, b] of [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24]]) {
        if ((lm[a].visibility ?? 1) < 0.45 || (lm[b].visibility ?? 1) < 0.45) continue;
        pg.beginPath(); pg.moveTo(X(lm[a].x), Y(lm[a].y)); pg.lineTo(X(lm[b].x), Y(lm[b].y)); pg.stroke();
      }
      if (st.seen) { const i = st.hand === 0 ? 15 : 16, q = lm[i]; pg.fillStyle = st.high ? '#ffe27a' : '#7ff0dc'; pg.shadowColor = pg.fillStyle; pg.shadowBlur = 12; pg.beginPath(); pg.arc(X(q.x), Y(q.y), 8, 0, 7); pg.fill(); pg.shadowBlur = 0 }
    }
    pg.restore();
    pg.fillStyle = 'rgba(0,0,0,.45)'; pg.fillRect(0, h - 24, w, 24); pg.fillStyle = '#e8fff8'; pg.font = '600 12px system-ui'; pg.textAlign = 'center';
    pg.fillText(!st.seen ? 'Hold up one hand' : st.high ? 'Boost!' : st.steer < -0.25 ? '◀ left' : st.steer > 0.25 ? 'right ▶' : 'straight', w / 2, h - 8);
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

  return {
    st, preview,
    async start(onStatus = () => {}) {
      if (running) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera');
      onStatus('Asking for the camera…');
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
      try { const tr = stream.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {}; if (cap.zoom && cap.zoom.min != null) await tr.applyConstraints({ advanced: [{ zoom: cap.zoom.min }] }) } catch (e) {}
      video = document.createElement('video'); video.playsInline = true; video.muted = true; video.srcObject = stream; await video.play();
      if (!landmarker) landmarker = await loadTracker(onStatus);
      st.on = true; running = true; loop();
      return true;
    },
    stop() { running = false; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video = null },
    live() { return st.on && now() - st.lastSeen < 600 },
    read() { return this.live() ? { steer: st.steer, boost: st.high } : null },
    feed(p, t) { lm = p; analyse(p, t) },
  };
}
