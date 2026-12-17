// Webcam controls: jog on the spot in front of the camera to run.
// MediaPipe Pose (vendored, runs on the device in a background thread; no video leaves it).
//  - steps: knees taking turns to rise, or (waist up, closer to the camera) the whole body bouncing
//  - lanes: lean left or right (shoulder tilt + sideways shift), one lane per lean
//  - jump: shoulders pop up (hop);  duck: shoulders drop (duck or squat)
//  - arms: how high each arm is raised, so the runner can copy you
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => performance.now();
const base = new URL('../vendor/mediapipe/', import.meta.url).href;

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
// size of the picture handed to the tracker
const small = v => { const vw = v.videoWidth || 640, vh = v.videoHeight || 480, k = Math.min(1, 480 / Math.max(vw, vh)); return [Math.round(vw * k), Math.round(vh * k)] };
// Start the tracker in a background thread. Resolves to { kind, detect(video, t) -> landmarks or null }.
function startWorker(wasmBase, wasm, model, delegate, ms) {
  return new Promise((res, rej) => {
    let w; try { w = new Worker(new URL('./pose-worker.js?v=46', import.meta.url)) } catch (e) { return rej(e) }
    const fail = msg => { clearTimeout(kill); w.terminate(); rej(new Error(msg)) };
    const kill = setTimeout(() => fail(delegate + ' tracker timed out'), ms);
    w.onerror = e => { e.preventDefault && e.preventDefault(); fail('worker: ' + (e.message || 'error')) };
    w.onmessage = e => {
      if (e.data.type === 'error') return fail(e.data.msg);
      if (e.data.type !== 'ready') return;
      clearTimeout(kill);
      let wait = null, waitT = null, waitFor = -1;
      const done = m => { clearTimeout(waitT); const f = wait; wait = null; f && f(m) };
      // an answer that comes after we stopped waiting for it is dropped, so poses never get mixed up
      w.onmessage = e2 => { if (e2.data.type === 'pose' && e2.data.t === waitFor) done(e2.data) };
      w.onerror = () => done({ err: 'worker stopped' });
      res({
        kind: 'worker-' + delegate,
        async detect(video, t) {
          const [rw, rh] = small(video);
          const bmp = await createImageBitmap(video, { resizeWidth: rw, resizeHeight: rh, resizeQuality: 'low' });
          const m = await new Promise(r => { wait = r; waitFor = t; waitT = setTimeout(() => done({ err: 'no answer' }), 8000); w.postMessage({ type: 'frame', bmp, t }, [bmp]) });
          if (m.err) throw new Error(m.err);
          return m.lm;
        },
      });
    };
    w.postMessage({ type: 'init', base, wasmBase, wasm, model, delegate });
  });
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
    const cpuOnly = /[?&]cpu=1/.test(location.search) || localStorage.getItem('lde-cam-cpu') === '1';
    // 1) in a background thread, so tracking never makes the game stutter
    if (!/[?&]main=1/.test(location.search)) {
      for (const d of cpuOnly ? ['CPU'] : ['GPU', 'CPU']) {
        try {
          if (d === 'CPU') say('Starting body tracking (slower mode)…');
          const tr = await startWorker(wasmBase, wasm.bytes, model.bytes, d, d === 'GPU' ? 12000 : 45000);
          if (d === 'CPU' && !cpuOnly) localStorage.setItem('lde-cam-cpu', '1');
          log('ready in', Math.round(performance.now() - t0), 'ms,', tr.kind); return tr;
        } catch (e) { log('background', d, 'tracker failed:', e && e.message) }
      }
    }
    // 2) older browsers: on the page itself
    const fs = await timeout(FilesetResolver.forVisionTasks(wasmBase), 45000, 'tracking engine');
    // hand the engine the bytes we already have, so it never downloads the big file a second time
    try { fs.wasmBinaryPath = URL.createObjectURL(new Blob([wasm.bytes], { type: 'application/wasm' })) } catch (e) {}
    const opts = d => ({ baseOptions: { modelAssetBuffer: model.bytes, delegate: d }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    let lmk = null, kind = 'page-GPU';
    if (!cpuOnly) {
      // some computers hang on the graphics-card path: give it a few seconds, then use the processor
      try { lmk = await timeout(PoseLandmarker.createFromOptions(fs, opts('GPU')), 12000, 'GPU tracker') }
      catch (e) { log('GPU path failed:', e && e.message); localStorage.setItem('lde-cam-cpu', '1') }
    }
    if (!lmk) { kind = 'page-CPU'; say('Starting body tracking (slower mode)…'); lmk = await timeout(PoseLandmarker.createFromOptions(fs, opts('CPU')), 45000, 'CPU tracker') }
    log('ready in', Math.round(performance.now() - t0), 'ms,', kind);
    // the tracker only needs a small picture (it works at 256 px): shrink the camera frame first
    const cv = document.createElement('canvas'), cx = cv.getContext('2d');
    return {
      kind,
      async detect(video, t) {
        const [w, h] = small(video); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
        cx.drawImage(video, 0, 0, w, h);
        const r = lmk.detectForVideo(cv, t); return r.landmarks && r.landmarks[0] || null;
      },
    };
  };
  trackerP = run().catch(e => { log('failed:', e && e.message); trackerP = null; throw e });
  trackerP.onStatus = onStatus;
  return trackerP;
}

export function createCamera(cb = {}) {
  const st = {
    on: false, seen: 0, lastSeen: 0, full: false, err: '',
    d: 0, floor: 0.05, amp: 0.2, armed: true, gaps: [], lastStep: 0, regular: 0, pending: 0, times: [], total: 0,
    hist: [], fps: 0, detT: 0, kneeT: -1e9, hipT: -1e9, hipLastY: 0, hB: null, sB: null, hY: null, body: false, hips: false,
    cal: null, lane: 1, lastJump: 0, lastDuck: 0, shY: null, leanArmed: true, lean: 0, src: '', view: '', arms: null,
  };
  const emit = (k, v) => { try { cb[k] && cb[k](v) } catch (e) { console.error(e) } };
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, lm = null;
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 320; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  function step(t) {
    const dt = t - st.lastStep; st.lastStep = t;
    if (dt > 180 && dt < 1600) st.regular++; else st.regular = 1;
    st.times.push(t); if (st.times.length > 8) st.times.shift();
    if (st.regular < 2) { st.pending++; return } // two steps in a row and you're off
    const n = st.pending + 1; st.pending = 0; st.total += n; emit('step', n);
  }

  // peak counter for the step signal (legs taking turns to rise)
  function peaks(v, t, minR = 0.14, minT = 0.1) {
    st.d += (v - st.d) * 0.7; v = st.d;
    st.floor = v < st.floor ? v : st.floor + (v - st.floor) * 0.01;
    st.amp = v > st.amp ? st.amp + (v - st.amp) * 0.5 : st.amp + (v - st.amp) * 0.025;
    const rng = Math.max(minR, st.amp - st.floor); // a real knee lift, not tracking jitter
    const g = st.gaps.slice().sort((x, y) => x - y), med = g.length >= 3 ? g[g.length >> 1] : 0;
    if (st.armed && v > st.floor + Math.max(minT, 0.45 * rng) && t - st.lastStep > Math.max(200, 0.45 * med)) {
      if (t - st.lastStep < 1600) { st.gaps.push(t - st.lastStep); if (st.gaps.length > 5) st.gaps.shift() }
      st.armed = false; step(t);
    } else if (!st.armed && v < st.floor + 0.25 * rng) st.armed = true;
  }

  function analyse(p, t) {
    const L = i => p[i], vis = i => (p[i].visibility ?? 1) > 0.5 && p[i].y > 0.01 && p[i].y < (i <= 12 ? 1.0 : 0.97) && p[i].x > 0.01 && p[i].x < 0.99; // guessed points off the picture don't count (shoulders may touch the bottom edge)
    const ar = (video && video.videoWidth / video.videoHeight) || 4 / 3;
    // the shoulders are enough: sitting close to a laptop works too
    if (!vis(11) || !vis(12)) { st.full = false; st.body = false; st.arms = null; st.tilt = 0; return }
    const sh = { x: (L(11).x + L(12).x) / 2, y: (L(11).y + L(12).y) / 2 };
    const shW = Math.max(0.03, Math.hypot((L(11).x - L(12).x) * ar, L(11).y - L(12).y));
    const hips = vis(23) && vis(24), knees = vis(25) && vis(26), ankles = vis(27) && vis(28), wrists = vis(15) && vis(16);
    const torso = hips ? Math.max(0.05, Math.hypot((sh.x - (L(23).x + L(24).x) / 2) * ar, sh.y - (L(23).y + L(24).y) / 2)) : shW * 1.45;
    st.lastSeen = t; st.seen++; st.full = true; st.view = knees ? 'full' : hips ? 'half' : wrists ? 'upper' : 'head';
    if (!st.cal) calibrate();

    // ---- steps: only your legs count. Arms, hands and the head moving never make the runner run.
    // Best: the knees in the picture (each knee lift is a step). Closer up, waist up is enough: then a
    // step is the whole body bouncing, hips and shoulders rising together. Waving arms can't do that.
    let v = null, src = st.src, minR = 0.14, minT = 0.1;
    const legsNow = knees || ankles;
    if (legsNow) st.kneeT = t;
    st.legs = legsNow || t - st.kneeT < 700;  // knees blinking out at the edge for a moment don't count
    if (hips) { st.hipT = t; st.hipLastY = (L(23).y + L(24).y) / 2 }
    // hips that just dropped out of the bottom of the picture: you squatted (waist-up framing)
    const hipsDropped = !hips && t - st.hipT < 700 && st.hipLastY > 0.75;
    st.hips = hips; st.body = st.legs || hips || hipsDropped;
    if (legsNow) { v = 0; src = 'legs'; if (knees) v += Math.abs(L(25).y - L(26).y) / torso; if (ankles) v += Math.abs(L(27).y - L(28).y) / torso }
    else if (hips && !st.legs) {
      src = 'bounce'; minR = 0.045; minT = 0.015;
      const hy = (L(23).y + L(24).y) / 2;
      if (st.hB == null || st.src !== 'bounce') { st.hB = hy; st.sB = sh.y }
      st.hB += (hy - st.hB) * 0.06; st.sB += (sh.y - st.sB) * 0.06;
      const dh = (st.hB - hy) / torso, ds = (st.sB - sh.y) / torso; // + while rising
      // together, the same way and by about the same amount: a bounce. Leaning or bending moves the
      // shoulders alone, and waving arms moves neither.
      v = dh * ds > 0 && Math.abs(dh) < Math.abs(ds) * 2.2 && Math.abs(ds) < Math.abs(dh) * 2.2 ? (dh + ds) / 2 : 0;
    }
    else if (!st.legs) src = '';
    if (!src) { st.regular = 0; st.pending = 0; st.lastStep = 0 }
    if (src !== st.src) { st.src = src; st.floor = 0.02; st.amp = minR; st.d = v || 0; st.armed = true }
    if (v != null && t - st.lastJump > 500) peaks(v, t, minR, minT);
    if (t - st.lastStep > 2000) { st.regular = 0; st.pending = 0 }

    // ---- lean: tilt of the shoulders plus how far the head and shoulders moved sideways (mirror view)
    const tilt = (L(12).y - L(11).y) / shW;          // + when your right shoulder dips
    const off = ((1 - sh.x) - st.cal.x) * ar / shW;   // + when you move to your right
    st.lean += (off * 0.9 + tilt * 1.6 - st.lean) * 0.45; const lean = st.lean;
    if (lean > 0.55 && st.leanArmed) { st.leanArmed = false; emit('lane', 1) }
    else if (lean < -0.55 && st.leanArmed) { st.leanArmed = false; emit('lane', -1) }
    else if (Math.abs(lean) < 0.25) st.leanArmed = true;
    // where you stand slowly becomes the new centre, so a lean is always measured from where you are
    if (Math.abs(lean) < 0.25) st.cal.x += ((1 - sh.x) - st.cal.x) * 0.02;

    // ---- hop and duck, measured against the last moment and a half (never a fixed baseline, which goes
    // stale when you stand taller or step back, and then every jog step looked like a hop).
    // A hop is a quick rise of the whole body with BOTH feet (or both knees) leaving the ground; jogging
    // lifts one foot at a time, so it never counts as a hop.
    const hy = hips ? (L(23).y + L(24).y) / 2 : null;
    const H = st.hist;
    H.push({ t, s: sh.y, h: hy, a: ankles ? [L(27).y, L(28).y] : null, k: knees ? [L(25).y, L(26).y] : null });
    while (H.length && t - H[0].t > 1500) H.shift();
    let lowS = sh.y, lowH = hy, topS = sh.y, topH = hy;
    for (const f of H) {
      if (f.s < topS) topS = f.s;
      if (f.h != null && hy != null && f.h < topH) topH = f.h;
      if (t - f.t > 450) continue;
      if (f.s > lowS) lowS = f.s;
      if (f.h != null && hy != null && f.h > lowH) lowH = f.h;
    }
    const lift = (key, i, now) => { let g = -1; for (const f of H) if (f[key]) g = Math.max(g, f[key][i]); return g < 0 ? 0 : (g - now) / torso };
    // and above where you usually stand (standing back up out of a squat is a rise too, but not a hop)
    const ss = H.map(f => f.s).sort((x, y) => x - y), aboveUsual = (ss[ss.length >> 1] - sh.y) / torso;
    const rise = (lowS - sh.y) / torso, hRise = hy != null ? (lowH - hy) / torso : 0;
    const bothUp = ankles ? Math.min(lift('a', 0, L(27).y), lift('a', 1, L(28).y)) > 0.08
      : knees ? Math.min(lift('k', 0, L(25).y), lift('k', 1, L(26).y)) > 0.12
      : hRise > 0.15;
    const drop = (sh.y - topS) / torso, hDrop = hy != null ? (hy - topH) / torso : 0;
    // the hips must drop too: leaning in towards the laptop must not count as a duck (nor the landing after a hop)
    const duckOk = hips ? hDrop > 0.15 : st.legs || hipsDropped;
    if (st.body && rise > 0.2 && aboveUsual > 0.1 && bothUp && t - st.lastJump > 600) { st.lastJump = t; emit('jump') }
    else if (st.body && drop > 0.28 && duckOk && t - st.lastDuck > 850 && t - st.lastJump > 2000) { st.lastDuck = t; emit('duck') }

    // ---- arms: how high each upper arm is raised (0 down, PI/2 out to the side, PI straight up)
    const raise = (s, e) => vis(s) && vis(e) ? Math.atan2(Math.abs(L(e).x - L(s).x) * ar, L(e).y - L(s).y) : null;
    st.arms = { R: raise(12, 14), L: raise(11, 13) };
    // how far the shoulders tilt, so the runner can lean with you
    st.tilt = Math.atan2(L(12).y - L(11).y, Math.max(0.01, Math.abs(L(11).x - L(12).x) * ar));
  }

  // A tall (portrait) view: the middle of the webcam picture, so you can see whether head to feet fit.
  function draw() {
    const w = preview.width, h = preview.height;
    const vw = (video && video.videoWidth) || 640, vh = (video && video.videoHeight) || 480;
    const sw = Math.min(vw, vh * w / h), sx = (vw - sw) / 2; // crop of the picture shown
    const X = x => (x * vw - sx) / sw * w, Y = y => y * h;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, sx, 0, sw, vh, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    const ok = st.body && now() - st.lastSeen < 1000;
    // dashed outline of a whole body, head to feet: where to stand
    pg.setLineDash([7, 6]); pg.lineWidth = 2; pg.strokeStyle = ok ? 'rgba(124,240,168,.55)' : 'rgba(255,255,255,.55)';
    const cx = w / 2; pg.beginPath(); pg.arc(cx, h * 0.12, h * 0.055, 0, Math.PI * 2); pg.stroke();
    pg.beginPath(); pg.moveTo(cx - w * 0.17, h * 0.21); pg.lineTo(cx + w * 0.17, h * 0.21); pg.lineTo(cx + w * 0.13, h * 0.53); pg.lineTo(cx + w * 0.11, h * 0.93); pg.lineTo(cx - w * 0.11, h * 0.93); pg.lineTo(cx - w * 0.13, h * 0.53); pg.closePath(); pg.stroke();
    pg.setLineDash([]);
    if (lm) {
      pg.strokeStyle = '#7cf0a8'; pg.lineWidth = 3; pg.lineCap = 'round';
      for (const [a, b] of [[11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [11, 13], [13, 15], [12, 14], [14, 16]]) {
        if ((lm[a].visibility ?? 1) < 0.5 || (lm[b].visibility ?? 1) < 0.5) continue;
        pg.beginPath(); pg.moveTo(X(lm[a].x), Y(lm[a].y)); pg.lineTo(X(lm[b].x), Y(lm[b].y)); pg.stroke();
      }
    }
    pg.restore();
    // what it can see, bottom of the box
    const seen = now() - st.lastSeen < 1000, v = st.view;
    const chips = [['Shoulders', seen], ['Hips', seen && st.body], ['Knees', seen && !!st.legs]];
    pg.font = '700 13px system-ui, sans-serif'; pg.textBaseline = 'middle';
    let x = 8; for (const [t, on] of chips) { const tw = pg.measureText(t).width + 26; pg.fillStyle = on ? 'rgba(20,90,60,.85)' : 'rgba(0,0,0,.6)'; pg.beginPath(); pg.roundRect ? pg.roundRect(x, h - 30, tw, 22, 11) : pg.rect(x, h - 30, tw, 22); pg.fill(); pg.fillStyle = on ? '#9ff7c2' : '#ddd'; pg.fillText((on ? '✓ ' : '· ') + t, x + 8, h - 19); x += tw + 5 }
  }

  // The tracker reads the newest camera frame while the game keeps drawing; one frame at a time,
  // so it never falls behind (a slow computer reads fewer frames, it doesn't lag).
  let busy = false;
  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (!video || video.readyState < 2) return;
    draw();
    if (!landmarker || busy || video.currentTime === lastT) return;
    lastT = video.currentTime; busy = true;
    const t = now();
    landmarker.detect(video, t)
      .then(p => { if (!running) return; st.nDet = (st.nDet || 0) + 1; st.err = ''; lm = p; if (p) analyse(p, t); else st.full = false; st.fps += (1000 / Math.max(1, t - st.detT) - st.fps) * 0.1; st.detT = t })
      .catch(e => { st.err = String(e) })
      .finally(() => { busy = false });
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
      // computers: ask for the camera's full widescreen picture (a 4:3 request crops the sides of a 16:9 sensor)
      const touch = matchMedia('(pointer:coarse)').matches;
      stream = await navigator.mediaDevices.getUserMedia({ video: touch ? { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' } : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
      // and zoomed all the way out, where the browser lets a page set the camera's zoom
      try { const tr = stream.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {}; if (cap.zoom && cap.zoom.min != null) await tr.applyConstraints({ advanced: [{ zoom: cap.zoom.min }] }) } catch (e) {}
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
      if (st.regular < 2 || ts.length < 2 || t - st.lastStep > 1200) return 0;
      // the last few steps only, so speeding up or slowing down shows at once
      const n = Math.min(ts.length - 1, 4), span = ts[ts.length - 1] - ts[ts.length - 1 - n];
      const c = 60000 * n / Math.max(span, 1), due = span / n, late = t - st.lastStep;
      // stop stepping and the runner stops: fade as soon as a step is overdue
      return late > due * 1.35 ? c * clamp(1 - (late - due * 1.35) / 450, 0, 1) : c;
    },
  };
}
