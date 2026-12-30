// The face finder or body tracker, in a background thread so the game keeps drawing.
// A classic worker on purpose: the engine loads its helper with importScripts.
let kind, det = null;
onmessage = async e => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      kind = m.kind; const { FilesetResolver, PoseLandmarker, FaceDetector } = await import(m.base + 'vision_bundle.mjs'), fs = await FilesetResolver.forVisionTasks(m.base + 'wasm'); fs.wasmBinaryPath = URL.createObjectURL(new Blob([m.wasm], { type: 'application/wasm' })); const baseOptions = { modelAssetBuffer: m.model, delegate: m.delegate };
      det = kind === 'floor' ? await FaceDetector.createFromOptions(fs, { baseOptions, runningMode: 'VIDEO', minDetectionConfidence: .45 }) : await PoseLandmarker.createFromOptions(fs, { baseOptions, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5, minTrackingConfidence: .5 }); postMessage({ type: 'ready' });
    } catch (x) { postMessage({ type: 'error', msg: String(x && x.message || x) }) }
  } else {
    const o = { type: 'seen', id: m.id }; try { const r = det.detectForVideo(m.bmp, m.t), W = m.bmp.width, H = m.bmp.height; if (kind === 'floor') o.faces = r.detections.map(d => ({ x: d.boundingBox.originX / W, y: d.boundingBox.originY / H, w: d.boundingBox.width / W, h: d.boundingBox.height / H, k: d.keypoints.map(k => ({ x: k.x, y: k.y })), s: d.categories[0].score })).sort((a, b) => b.w - a.w); else o.lm = r.landmarks && r.landmarks[0] || null } catch (x) { o.err = String(x && x.message || x) } try { m.bmp.close() } catch (x) { } postMessage(o);
  }
};
