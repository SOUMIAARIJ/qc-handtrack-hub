import { useCallback, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Globe, AlertTriangle, RefreshCw, MousePointer2, Camera, Loader2 } from "lucide-react";
import i18n, { persistLanguage } from "../i18n.js";

/**
 * Shared full-screen game shell:
 * - DPR-aware canvas (game logic uses CSS pixel width/height via canvasSizeRef).
 * - Hidden <video> element wired to useHandTracker.
 * - Single unified top bar (Back to Hub + Language) — no duplicate overlapping Abort buttons.
 * - Camera error banner with Retry + Mouse/Touch fallback.
 * - Mouse hover / touch drag feeds pointerHandsRef in the same format as tracked hands.
 */
export default function GameShell({
  tracker,
  canvasRef,
  canvasSizeRef,
  onBack,
  accent = "#00fff2",
  children,
  headerCenter = null,
  twoPointerHint = false,
}) {
  const { t } = useTranslation();
  const { videoRef, status, errorKey, telemetry, pointerHandsRef, startCamera, enableTouchMode } = tracker;
  const pointersMapRef = useRef(new Map());

  const resize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext("2d");
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    canvasSizeRef.current = { w, h, dpr };
  }, [canvasRef, canvasSizeRef]);

  useEffect(() => {
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [resize]);

  const syncPointers = useCallback(() => {
    const list = Array.from(pointersMapRef.current.values());
    // Primary pointer first, secondary (touch 2 or Shift-hover) second
    list.sort((a, b) => a.order - b.order);
    pointerHandsRef.current = list.map((p) => ({
      index: { x: p.x, y: p.y },
      thumb: { x: p.x, y: p.y },
      pinchMid: { x: p.x, y: p.y },
      isPinching: p.down,
      pinchRatio: p.down ? 0.2 : 1,
      centroid: { x: p.x, y: p.y },
      palmPx: 120,
      isPointer: true,
    }));
  }, [pointerHandsRef]);

  const toLocal = (e) => ({ x: e.clientX, y: e.clientY });

  const handlePointerDown = (e) => {
    if (e.target !== canvasRef.current) return;
    const { x, y } = toLocal(e);
    if (e.pointerType === "mouse") {
      const isSecondary = e.shiftKey || e.button === 2;
      const key = isSecondary ? "mouse-2" : "mouse";
      const prev = pointersMapRef.current.get(key) || {};
      pointersMapRef.current.set(key, { ...prev, x, y, down: true, order: isSecondary ? 1 : 0 });
    } else {
      pointersMapRef.current.set(e.pointerId, { x, y, down: true, order: pointersMapRef.current.size });
    }
    syncPointers();
  };

  const handlePointerMove = (e) => {
    const { x, y } = toLocal(e);
    if (e.pointerType === "mouse") {
      const prev = pointersMapRef.current.get("mouse") || { down: false, order: 0 };
      pointersMapRef.current.set("mouse", { ...prev, x, y });
      if (e.shiftKey) {
        const p2 = pointersMapRef.current.get("mouse-2") || { down: false, order: 1, x: x - 80, y };
        pointersMapRef.current.set("mouse-2", { ...p2, x: p2.x, y });
      } else if (!e.buttons) {
        pointersMapRef.current.delete("mouse-2");
      }
      syncPointers(); // allCursors() already prioritizes real tracked hands over mouse
    } else if (pointersMapRef.current.has(e.pointerId)) {
      const prev = pointersMapRef.current.get(e.pointerId);
      pointersMapRef.current.set(e.pointerId, { ...prev, x, y });
      syncPointers();
    }
  };

  const handlePointerUp = (e) => {
    if (e.pointerType === "mouse") {
      if (e.button === 2) pointersMapRef.current.delete("mouse-2");
      else {
        const prev = pointersMapRef.current.get("mouse");
        if (prev) pointersMapRef.current.set("mouse", { ...prev, down: false });
      }
    } else {
      pointersMapRef.current.delete(e.pointerId);
    }
    syncPointers();
  };

  const toggleLang = () => {
    const next = i18n.language === "en" ? "ar" : "en";
    persistLanguage(next);
    i18n.changeLanguage(next);
  };

  const showCamUi = status !== "touch";
  const errorText =
    errorKey === "NotAllowedError" || errorKey === "PermissionDeniedError"
      ? t("cameraError")
      : t("cameraError");

  return (
    <div
      className="fixed inset-0 w-full h-[100dvh] bg-black overflow-hidden text-white select-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={(e) => twoPointerHint && e.preventDefault()}
    >
      <video ref={videoRef} autoPlay playsInline muted className="hidden" aria-hidden="true" />
      <canvas ref={canvasRef} className="absolute inset-0 touch-none" />

      {/* Unified top bar — exactly ONE back control, never overlapping */}
      <div className="absolute top-0 inset-x-0 z-40 p-4 sm:p-5 flex items-start justify-between gap-3 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 bg-[#0b0b0e] hover:bg-white/15 border border-white/15 px-4 py-2.5 rounded-full text-sm font-bold transition-colors"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" style={{ color: accent }} />
            <span>{t("backToMenu")}</span>
          </button>
          <button
            type="button"
            onClick={toggleLang}
            aria-label="Switch language"
            className="flex items-center gap-1.5 bg-[#0b0b0e] hover:bg-white/15 border border-white/15 px-3 py-2.5 rounded-full text-xs font-bold transition-colors"
          >
            <Globe className="w-4 h-4" />
            {i18n.language === "en" ? "ع" : "EN"}
          </button>
        </div>

        <div className="pointer-events-none">{headerCenter}</div>

        <div className="hidden sm:flex flex-col items-end gap-1 text-[10px] font-mono text-white/60 bg-[#0b0b0e] border border-white/10 rounded-xl px-3 py-2" dir="ltr">
          <span style={{ color: status === "active" ? accent : "#aaa" }}>
            {status === "active" ? "● VISION ACTIVE" : status === "touch" ? "● POINTER MODE" : "○ VISION IDLE"}
          </span>
          {status === "active" && <span>{telemetry.fps} FPS · {telemetry.latency}ms</span>}
        </div>
      </div>

      {showCamUi && status === "error" && (
        <div role="alert" className="absolute top-20 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,540px)] bg-[#1c0a0e] border border-red-500/40 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-3 text-center sm:text-start">
          <AlertTriangle className="w-6 h-6 text-red-400 shrink-0" />
          <p className="text-sm text-red-100 flex-1">{errorText}</p>
          <div className="flex gap-2 shrink-0">
            <button type="button" onClick={startCamera} className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" /> {t("retryCamera")}
            </button>
            <button type="button" onClick={enableTouchMode} className="px-3 py-2 rounded-xl bg-white text-black text-xs font-bold flex items-center gap-1.5">
              <MousePointer2 className="w-3.5 h-3.5" /> {t("useTouch")}
            </button>
          </div>
        </div>
      )}

      {status === "loading" && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 bg-[#0b0b0e] border border-white/15 px-4 py-2.5 rounded-full text-xs font-bold text-white/80">
          <Loader2 className="w-4 h-4 animate-spin" style={{ color: accent }} aria-hidden="true" />
          {t("loadingCamera")}
        </div>
      )}

      {children}
    </div>
  );
}

export function CameraStartButtons({ tracker, accentClass = "bg-neon-cyan", onTouchStart }) {
  const { t } = useTranslation();
  const { status, startCamera, enableTouchMode } = tracker;

  if (status === "active") return null;
  if (status === "touch") {
    return onTouchStart ? (
      <button
        type="button"
        onClick={onTouchStart}
        className={`${accentClass} text-black px-10 py-4 rounded-full font-bold text-lg hover:brightness-110 active:scale-[0.98] transition-[filter,transform]`}
      >
        {t("startGame")}
      </button>
    ) : null;
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={startCamera}
        disabled={status === "loading"}
        className="bg-white text-black px-10 py-4 rounded-full font-bold text-lg hover:bg-gray-200 active:scale-[0.98] transition-[background-color,transform] disabled:opacity-50 flex items-center gap-2"
      >
        <Camera className="w-5 h-5" />
        {status === "loading" ? t("loadingCamera") : status === "error" ? t("retryCamera") : t("turnOnCamera")}
      </button>
      <button
        type="button"
        onClick={() => {
          enableTouchMode();
          onTouchStart?.();
        }}
        className="px-3 py-2 min-h-[36px] text-xs font-semibold text-white/75 hover:text-white transition-colors flex items-center gap-1.5"
      >
        <MousePointer2 className="w-3.5 h-3.5" /> {t("useTouch")}
      </button>
    </div>
  );
}
