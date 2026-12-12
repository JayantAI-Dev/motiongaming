// Webcam swimming for computers: swim in front of the camera.
// MediaPipe Pose runs on this computer (engine and body model shared with Leg Day Express; no video leaves it).
//  - strokes: sweep your arms (breaststroke, or crawl one arm at a time); a faster sweep is a stronger stroke
//  - steer: lean left or right (shoulder tilt plus moving sideways)
//  - up and down: raise your shoulders/sit up to rise, lean in or duck to dive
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
    if (!/[?&]cpu=1/.test(location.search) && localStorage.getItem('cd-cam-cpu') !== '1') {
      // some computers hang on the graphics-card path: give it a few seconds, then use the processor
      try { lmk = await timeout(PoseLandmarker.createFromOptions(fs, opts('GPU')), 12000, 'GPU tracker') }
      catch (e) { log('GPU path failed:', e && e.message); localStorage.setItem('cd-cam-cpu', '1') }
    }
    if (!lmk) { say('Starting body tracking (slower mode)…'); lmk = await timeout(PoseLandmarker.createFromOptions(fs, opts('CPU')), 45000, 'CPU tracker') }
    log('ready in', Math.round(performance.now() - t0), 'ms');
    return lmk;
  };
  trackerP = run().catch(e => { log('failed:', e && e.message); trackerP = null; throw e });
  trackerP.onStatus = onStatus;
  return trackerP;
}


function oneEuro(minCut = 1.0, beta = 1.5, dCut = 1.0) {
  let x = null, dx = 0, lt = 0;
  const a = (cut, dt) => 1 / (1 + 1 / (2 * Math.PI * cut * dt));
  return {
    f(v, t) { if (x == null) { x = v; lt = t; return v } const dt = Math.max(1e-3, (t - lt) / 1000); lt = t; dx += ((v - x) / dt - dx) * a(dCut, dt); x += (v - x) * a(minCut + beta * Math.abs(dx), dt); return x },
    reset() { x = null; dx = 0 },
  };
}
const dzn = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d);

export function createCamera(cb = {}) {
  const st = { on: false, lastSeen: 0, err: '', cal: null, bank: 0, pitch: 0, prev: null, hands: { L: { in: false, peak: 0, t0: 0, cool: 0 }, R: { in: false, peak: 0, t0: 0, cool: 0 } }, lastStroke: 0, strokes: 0, speed: 0 };
  const emit = (k, v) => { try { cb[k] && cb[k](v) } catch (e) { console.error(e) } };
  const fb = oneEuro(0.9, 1.2), fp = oneEuro(0.7, 1.0);
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, lm = null;
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 180; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  function analyse(p, t) {
    const L = i => p[i], vis = i => (p[i].visibility ?? 1) > 0.5 && p[i].x > 0.0 && p[i].x < 1.0 && p[i].y > 0.0 && p[i].y < 1.02;
    const ar = (video && video.videoWidth / video.videoHeight) || 4 / 3;
    if (!vis(11) || !vis(12)) return;
    st.lastSeen = t;
    const sh = { x: 1 - (L(11).x + L(12).x) / 2, y: (L(11).y + L(12).y) / 2 };
    const shW = Math.max(0.03, Math.hypot((L(11).x - L(12).x) * ar, L(11).y - L(12).y));
    if (!st.cal) st.cal = { x: sh.x, y: sh.y, w: shW };
    // ---- strokes: each wrist's speed on the picture, in shoulder widths per second; a peak above the bar is one stroke
    const cur = { t, R: vis(16) ? { x: L(16).x * ar, y: L(16).y } : null, L: vis(15) ? { x: L(15).x * ar, y: L(15).y } : null };
    let top = 0;
    if (st.prev) {
      const dt = Math.max(0.016, (t - st.prev.t) / 1000);
      for (const k of ['L', 'R']) {
        const h = st.hands[k];
        if (!cur[k] || !st.prev[k]) { h.in = false; continue }
        const v = Math.hypot(cur[k].x - st.prev[k].x, cur[k].y - st.prev[k].y) / shW / dt;
        top = Math.max(top, v);
        if (t < h.cool) continue;
        if (!h.in) { if (v > 3.6) { h.in = true; h.peak = v; h.t0 = t } }
        else {
          if (v > h.peak) h.peak = v;
          if (v < h.peak * 0.55 || t - h.t0 > 450) {
            h.in = false; h.cool = t + 380;
            // both arms together (breaststroke) count as one stronger stroke
            const other = st.hands[k === 'L' ? 'R' : 'L'];
            const both = t - st.lastStroke < 180;
            if (!both) { st.lastStroke = t; st.strokes++; emit('stroke', clamp((h.peak - 3.6) / 7, 0.15, 1)) }
            else if (other) emit('stroke2', clamp((h.peak - 3.6) / 7, 0.15, 1));
          }
        }
      }
    }
    st.prev = cur; st.speed += (top - st.speed) * 0.3;
    // ---- steering: lean (shoulder tilt + sideways shift), frozen a little while the arms are sweeping
    const tilt = (L(12).y - L(11).y) / shW;            // + when your right shoulder dips (picture not mirrored: 12 is your right)
    const off = (sh.x - st.cal.x) * ar / st.cal.w;      // + when you move to your right
    const sweeping = st.hands.L.in || st.hands.R.in;
    if (!sweeping) {
      st.bank = clamp(dzn(fb.f(off * 1.1 + tilt * 1.8, t), 0.12) * 1.4, -1, 1);
      // rise: shoulders higher than at the start (sit up tall); dive: shoulders lower (lean in / duck)
      const up = (st.cal.y - sh.y) / st.cal.w + (shW / st.cal.w - 1) * -0.8; // leaning in makes shoulders look bigger: that dives
      st.pitch = clamp(dzn(fp.f(up * 2.4, t), 0.14) * 1.3, -1, 1);
    }
    // the middle slowly follows you while you are not leaning, so you don't drift
    if (Math.abs(st.bank) < 0.1) st.cal.x += (sh.x - st.cal.x) * 0.01;
  }

  function draw() {
    const w = preview.width, h = preview.height;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, w, h); else { pg.fillStyle = '#0a1a22'; pg.fillRect(0, 0, w, h) }
    if (lm) {
      pg.strokeStyle = '#7fe6ff'; pg.lineWidth = 3; pg.lineCap = 'round';
      for (const [a, b] of [[11, 12], [11, 23], [12, 24], [11, 13], [13, 15], [12, 14], [14, 16]]) {
        if ((lm[a].visibility ?? 1) < 0.5 || (lm[b].visibility ?? 1) < 0.5) continue;
        pg.beginPath(); pg.moveTo(lm[a].x * w, lm[a].y * h); pg.lineTo(lm[b].x * w, lm[b].y * h); pg.stroke();
      }
      for (const k of [15, 16]) { if ((lm[k].visibility ?? 1) < 0.5) continue; const hk = st.hands[k === 16 ? 'R' : 'L']; pg.fillStyle = hk.in ? '#ffffff' : '#7fe6ff'; pg.beginPath(); pg.arc(lm[k].x * w, lm[k].y * h, hk.in ? 9 : 6, 0, 7); pg.fill() }
    }
    pg.restore();
  }

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (!landmarker || !video || video.readyState < 2 || video.currentTime === lastT) { if (!landmarker) draw(); return }
    lastT = video.currentTime;
    const t = now();
    try {
      const r = landmarker.detectForVideo(video, t);
      lm = r.landmarks && r.landmarks[0] || null;
      if (lm) analyse(lm, t);
    } catch (e) { st.err = String(e) }
    draw();
  }

  return {
    st, preview,
    async start(onStatus = () => {}) {
      if (running && landmarker) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera');
      onStatus('Asking for the camera…');
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 960 }, height: { ideal: 540 }, facingMode: 'user' }, audio: false });
      try { const tr = stream.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {}; if (cap.zoom && cap.zoom.min != null) await tr.applyConstraints({ advanced: [{ zoom: cap.zoom.min }] }) } catch (e) {}
      video = document.createElement('video'); video.playsInline = true; video.muted = true; video.srcObject = stream; await video.play();
      running = true; loop();
      if (!landmarker) landmarker = await loadTracker(onStatus);
      st.on = true;
      return true;
    },
    stop() { running = false; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video = null },
    live() { return st.on && now() - st.lastSeen < 800 },
    recenter() { st.cal = null; fb.reset(); fp.reset(); st.bank = st.pitch = 0 },
    read() { return this.live() ? { bank: st.bank, pitch: st.pitch } : { bank: 0, pitch: 0 } },
    // testing: feed landmarks with a timestamp
    feed(p, t, ar) { lm = p; if (ar) video = { videoWidth: ar * 480, videoHeight: 480 }; analyse(p, t) },
  };
}
