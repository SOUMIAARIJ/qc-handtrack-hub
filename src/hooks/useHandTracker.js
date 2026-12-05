import { useCallback, useEffect, useRef, useState } from "react";
import { loadMediaPipeHands } from "../lib/mediapipe.js";
import { computeCoverTransform, landmarkToCanvas } from "../lib/coords.js";

function mapCameraError(err) {
  if (typeof window !== "undefined" && !window.isSecureContext) return "insecure";
  return err?.name || "generic";
}

/**
 * Shared hand-tracking engine for all 3 games.
 * - Lazy self-hosted MediaPipe runtime (zero CDN, zero head script tags).
 * - Stores latest hands in a REF (never captured in stale closures).
 * - Backpressure-guarded 640x360 inference loop.
 * - Full teardown: stops MediaStream tracks, cancels timers, closes Hands WASM instance.
 */
export function useHandTracker({ canvasRef, maxHands = 2 } = {}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const handsInstanceRef = useRef(null);
  const pumpTimerRef = useRef(0);
  const inFlightRef = useRef(false);
  const transformRef = useRef(computeCoverTransform(1280, 720, 1280, 720));
  const maxHandsRef = useRef(maxHands);
  useEffect(() => {
    maxHandsRef.current = maxHands;
    handsInstanceRef.current?.setOptions?.({ maxNumHands: maxHands });
  }, [maxHands]);

  // Latest frame of hands in CANVAS pixel coordinates (mirrored to match video preview).
  const handsRef = useRef([]);
  const pointerHandsRef = useRef([]); // mouse/touch fallback cursors
  const frameCountRef = useRef(0);
  const [status, setStatus] = useState("idle"); // idle | loading | active | touch | error
  const [errorKey, setErrorKey] = useState(null);
  const [telemetry, setTelemetry] = useState({ fps: 0, latency: 0 });
  const lastInferenceStartRef = useRef(0);
  const sessionIdRef = useRef(0);

  const stopTracks = useCallback(() => {
    sessionIdRef.current += 1;
    window.clearTimeout(pumpTimerRef.current);
    inFlightRef.current = false;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    if (handsInstanceRef.current) {
      try {
        handsInstanceRef.current.onResults(() => {});
        const p = handsInstanceRef.current.close();
        p?.catch?.(() => {});
      } catch {
        // already closed
      }
      handsInstanceRef.current = null;
    }
    handsRef.current = [];
  }, []);

  const startCamera = useCallback(async () => {
    if (status === "loading") return;
    stopTracks();
    const mySession = sessionIdRef.current;
    setErrorKey(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorKey(window.isSecureContext ? "NotFoundError" : "insecure");
      setStatus("error");
      return;
    }

    setStatus("loading");
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
      });
    } catch (err) {
      setErrorKey(mapCameraError(err));
      setStatus("error");
      return;
    }

    streamRef.current = stream;
    const video = videoRef.current;
    if (!video) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    if (mySession !== sessionIdRef.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    video.srcObject = stream;
    try {
      await video.play();
    } catch {
      // muted + playsInline
    }

    try {
      const HandsCtor = await loadMediaPipeHands();
      if (mySession !== sessionIdRef.current || !streamRef.current) return;

      const hands = new HandsCtor({ locateFile: (f) => `/mediapipe/hands/${f}` });
      hands.setOptions({
        maxNumHands: maxHandsRef.current,
        modelComplexity: 0,
        selfieMode: false,
        minDetectionConfidence: 0.6,
        minTrackingConfidence: 0.55,
      });

      hands.onResults((results) => {
        inFlightRef.current = false;
        const latency = performance.now() - lastInferenceStartRef.current;
        frameCountRef.current += 1;

        const canvas = canvasRef?.current;
        const cw = canvas?.width || window.innerWidth;
        const ch = canvas?.height || window.innerHeight;
        const t = computeCoverTransform(
          video.videoWidth || 1280,
          video.videoHeight || 720,
          cw,
          ch,
        );
        transformRef.current = t;

        const rawHands = results.multiHandLandmarks || [];
        handsRef.current = rawHands.map((lm) => {
          const pts = lm.map((p) => landmarkToCanvas(p, t));
          const palmNorm = Math.max(
            0.015,
            Math.hypot(lm[0].x - lm[9].x, lm[0].y - lm[9].y),
          );
          const pinchRatio =
            Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / palmNorm;
          const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
          const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
          return {
            points: pts,
            index: pts[8],
            thumb: pts[4],
            pinchMid: { x: (pts[4].x + pts[8].x) / 2, y: (pts[4].y + pts[8].y) / 2 },
            pinchRatio,
            isPinching: pinchRatio < 0.36,
            centroid: { x: cx, y: cy },
            palmPx: palmNorm * Math.max(t.drawW, t.drawH),
          };
        });
        lastLatencyRef.current = latency;
      });

      handsInstanceRef.current = hands;
      setStatus("active");

      const sendCanvas = document.createElement("canvas");
      sendCanvas.width = 640;
      sendCanvas.height = 360;
      const sendCtx = sendCanvas.getContext("2d");

      const pump = async () => {
        if (mySession !== sessionIdRef.current || !handsInstanceRef.current) return;
        if (video.readyState >= 2 && !inFlightRef.current && sendCtx) {
          sendCtx.drawImage(video, 0, 0, 640, 360);
          inFlightRef.current = true;
          lastInferenceStartRef.current = performance.now();
          try {
            await hands.send({ image: sendCanvas });
          } catch {
            inFlightRef.current = false;
          }
        }
        if (mySession === sessionIdRef.current) pumpTimerRef.current = window.setTimeout(pump, 16);
      };
      pump();
    } catch {
      if (mySession === sessionIdRef.current) {
        setErrorKey("mediapipe");
        setStatus("error");
      }
    }
  }, [canvasRef, status, stopTracks]);

  const lastLatencyRef = useRef(0);

  const enableTouchMode = useCallback(() => {
    stopTracks();
    const mySession = sessionIdRef.current;
    setErrorKey(null);
    setStatus("touch");
  }, [stopTracks]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (status === "active") {
        setTelemetry({ fps: frameCountRef.current, latency: Math.round(lastLatencyRef.current) });
        frameCountRef.current = 0;
      } else {
        setTelemetry({ fps: 0, latency: 0 });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  useEffect(() => () => stopTracks(), [stopTracks]);

  const allCursors = useCallback(() => {
    return handsRef.current.length > 0 ? handsRef.current : pointerHandsRef.current;
  }, []);

  return {
    videoRef,
    status,
    errorKey,
    telemetry,
    handsRef,
    pointerHandsRef,
    transformRef,
    allCursors,
    startCamera,
    enableTouchMode,
    stopTracks,
  };
}
