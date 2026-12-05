/**
 * Aspect-preserving "object-fit: cover" mapping between intrinsic video size and canvas size.
 * Used by ALL games so:
 *  - webcam video is mirrored ONCE and never stretched,
 *  - mirrored hand landmarks land exactly on the user's fingertips on screen,
 *  - screen-space boxes map back to exact raw-video pixel rectangles for Face Puzzle capture.
 */
export function computeCoverTransform(videoW, videoH, canvasW, canvasH) {
  const vw = videoW || 1280;
  const vh = videoH || 720;
  const cw = Math.max(1, canvasW);
  const ch = Math.max(1, canvasH);
  const scale = Math.max(cw / vw, ch / vh);
  const drawW = vw * scale;
  const drawH = vh * scale;
  const offsetX = (cw - drawW) / 2;
  const offsetY = (ch - drawH) / 2;
  return { vw, vh, cw, ch, scale, drawW, drawH, offsetX, offsetY };
}

/** Draws the webcam mirrored ONCE with cover fit. No CSS scale-x-[-1] anywhere. */
export function drawMirroredVideoCover(ctx, video, canvasW, canvasH, alpha = 0.45) {
  ctx.save();
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvasW, canvasH);
  if (video && video.readyState >= 2 && video.videoWidth > 0) {
    const t = computeCoverTransform(video.videoWidth, video.videoHeight, canvasW, canvasH);
    ctx.globalAlpha = alpha;
    ctx.translate(canvasW, 0);
    ctx.scale(-1, 1);
    // Under translate(cw,0)+scale(-1,1), destX = cw - offsetX - drawW puts the mirrored
    // video's screen span at exactly [offsetX, offsetX + drawW].
    ctx.drawImage(video, canvasW - t.offsetX - t.drawW, t.offsetY, t.drawW, t.drawH);
    ctx.restore();
    return t;
  }
  ctx.restore();
  return computeCoverTransform(1280, 720, canvasW, canvasH);
}

/** Normalized MediaPipe landmark (unmirrored x,y in [0..1]) -> mirrored canvas pixel coords. */
export function landmarkToCanvas(lm, t) {
  const mirroredX = 1 - lm.x;
  return {
    x: t.offsetX + mirroredX * t.drawW,
    y: t.offsetY + lm.y * t.drawH,
  };
}

/** Canvas pixel rect -> raw (unmirrored) video pixel rect, clamped inside video bounds. */
export function canvasRectToVideoRect(rect, t) {
  const mirroredSrcX = (rect.x - t.offsetX) / t.scale;
  const srcY = (rect.y - t.offsetY) / t.scale;
  const srcW = rect.w / t.scale;
  const srcH = rect.h / t.scale;
  const rawX = t.vw - (mirroredSrcX + srcW);

  const x = Math.max(0, Math.min(t.vw - 1, Math.round(rawX)));
  const y = Math.max(0, Math.min(t.vh - 1, Math.round(srcY)));
  const w = Math.max(1, Math.min(t.vw - x, Math.round(srcW)));
  const h = Math.max(1, Math.min(t.vh - y, Math.round(srcH)));
  return { x, y, w, h };
}
