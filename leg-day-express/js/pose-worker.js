// Body tracking in a background thread, so the game keeps drawing smoothly while the camera is read.
// A classic worker on purpose: the tracking engine loads its helper script with importScripts.
let lmk = null;
onmessage = async e => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      const { FilesetResolver, PoseLandmarker } = await import(m.base + 'vision_bundle.mjs');
      const fs = await FilesetResolver.forVisionTasks(m.wasmBase);
      // the bytes were already downloaded by the page: never fetch the big file a second time
      fs.wasmBinaryPath = URL.createObjectURL(new Blob([m.wasm], { type: 'application/wasm' }));
      lmk = await PoseLandmarker.createFromOptions(fs, {
        baseOptions: { modelAssetBuffer: m.model, delegate: m.delegate },
        runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5,
      });
      postMessage({ type: 'ready' });
    } catch (err) { postMessage({ type: 'error', msg: String(err && err.message || err) }) }
  } else if (m.type === 'frame') {
    let lm = null, err = '';
    try { const r = lmk.detectForVideo(m.bmp, m.t); lm = r.landmarks && r.landmarks[0] || null }
    catch (x) { err = String(x && x.message || x) }
    try { m.bmp.close() } catch (x) {}
    postMessage({ type: 'pose', lm, t: m.t, err });
  }
};
