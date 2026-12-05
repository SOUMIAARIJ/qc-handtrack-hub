import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { Camera, RefreshCw, RotateCcw } from "lucide-react";
import GameShell, { CameraStartButtons } from "../components/GameShell.jsx";
import { useHandTracker } from "../hooks/useHandTracker.js";
import { drawMirroredVideoCover, canvasRectToVideoRect } from "../lib/coords.js";

const PINCH_GRAB = 0.34;
const PINCH_RELEASE = 0.44;
const HOLD_TO_CAPTURE_MS = 550;

const fmtTime = (sec) => {
  const m = Math.floor(sec / 60).toString().padStart(2, "0");
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
};

function shuffleSlots() {
  // Fisher–Yates, guaranteed NOT already solved (at least 5 misplaced tiles)
  for (let attempt = 0; attempt < 30; attempt++) {
    const perm = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    for (let i = perm.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [perm[i], perm[j]] = [perm[j], perm[i]];
    }
    const misplaced = perm.filter((v, idx) => v !== idx).length;
    if (misplaced >= 5) return perm;
  }
  return [4, 0, 7, 2, 8, 1, 5, 3, 6];
}

function defaultBoxForBounds(bounds) {
  const raw = Math.min(bounds.w * 0.64, bounds.h * 0.56, 450);
  const size = Math.max(180, Math.floor(raw / 3) * 3);
  const cx = bounds.x + bounds.w / 2;
  const cy = bounds.y + bounds.h * 0.52;
  return clampBox({ x: cx - size / 2, y: cy - size / 2, w: size, h: size }, bounds);
}

function clampBox(box, bounds) {
  const maxSize = Math.floor(Math.min(bounds.w - 24, bounds.h - 160) / 3) * 3;
  const size = Math.max(150, Math.min(maxSize, Math.floor(box.w / 3) * 3));
  const x = Math.max(bounds.x + 12, Math.min(bounds.x + bounds.w - size - 12, Math.round(box.x)));
  const y = Math.max(bounds.y + 120, Math.min(bounds.y + bounds.h - size - 20, Math.round(box.y)));
  return { x, y, w: size, h: size };
}

function makeBoard(id, color, bounds) {
  return {
    id,
    color,
    bounds,
    state: "CALIBRATING", // CALIBRATING | WAITING | PLAYING | SOLVED | LOSE
    box: defaultBoxForBounds(bounds),
    holdSince: 0,
    slots: [],
    pieces: [],
    heldPiece: -1,
    wasPinching: false,
    moves: 0,
    startTime: 0,
    elapsed: 0,
  };
}

export default function FacePuzzle({ onBack }) {
  const { t } = useTranslation();
  const canvasRef = useRef(null);
  const canvasSizeRef = useRef({ w: window.innerWidth, h: window.innerHeight, dpr: 1 });
  const [phase, setPhase] = useState("MENU");
  const [mode, setMode] = useState("single");
  // 4-hand tracking is 2x heavier in WASM; only enable it for multiplayer.
  const tracker = useHandTracker({ canvasRef, maxHands: mode === "multi" ? 4 : 2 });
  const [hud, setHud] = useState({ time1: 0, time2: 0, moves1: 0, moves2: 0 });
  const [winnerBoard, setWinnerBoard] = useState(null);

  const phaseRef = useRef("MENU");
  const modeRef = useRef("single");
  const boardsRef = useRef([]);
  const hudTickRef = useRef(0);

  const setPhaseBoth = useCallback((p) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  const getBounds = useCallback((selectedMode) => {
    const { w, h } = canvasSizeRef.current;
    if (selectedMode === "single") return [{ x: 0, y: 0, w, h }];
    return [
      { x: 0, y: 0, w: w / 2, h },
      { x: w / 2, y: 0, w: w / 2, h },
    ];
  }, []);

  /** Builds 3x3 integer-sized tiles from the RAW full-brightness video (no HUD, no brightness(0.4)). */
  const captureBoard = useCallback(
    (board) => {
      const video = tracker.videoRef.current;
      const box = clampBox(board.box, board.bounds);
      board.box = box;
      const tileW = box.w / 3;
      const tileH = box.h / 3;

      let sourceCanvas = null;
      if (video && video.readyState >= 2 && video.videoWidth > 0) {
        const srcRect = canvasRectToVideoRect(box, tracker.transformRef.current);
        sourceCanvas = document.createElement("canvas");
        // Exact integer tile sizes in source space to avoid fractional seams
        const sw = Math.floor(srcRect.w / 3) * 3;
        const sh = Math.floor(srcRect.h / 3) * 3;
        sourceCanvas.width = sw;
        sourceCanvas.height = sh;
        const sctx = sourceCanvas.getContext("2d");
        // Mirror the crop so the puzzle matches the selfie view the visitor framed
        sctx.translate(sw, 0);
        sctx.scale(-1, 1);
        sctx.drawImage(video, srcRect.x, srcRect.y, sw, sh, 0, 0, sw, sh);
      } else {
        // Pointer/touch mode without camera: generate a vibrant Quantum Code gradient puzzle
        sourceCanvas = document.createElement("canvas");
        sourceCanvas.width = 360;
        sourceCanvas.height = 360;
        const sctx = sourceCanvas.getContext("2d");
        // unslop-anything-ignore slop-gradient
        const g = sctx.createLinearGradient(0, 0, 360, 360);
        g.addColorStop(0, "#00fff2");
        g.addColorStop(0.5, "#2e1065");
        g.addColorStop(1, "#ff00de");
        sctx.fillStyle = g;
        sctx.fillRect(0, 0, 360, 360);
        sctx.strokeStyle = "rgba(255,255,255,0.6)";
        sctx.lineWidth = 6;
        for (let i = 0; i < 6; i++) {
          sctx.beginPath();
          sctx.arc(180, 180, 30 + i * 26, i * 0.8, i * 0.8 + Math.PI * 1.2);
          sctx.stroke();
        }
        sctx.fillStyle = "#fff";
        sctx.font = "bold 30px Orbitron, sans-serif";
        sctx.textAlign = "center";
        sctx.fillText("QC", 180, 190);
      }

      board.slots = [];
      board.pieces = [];
      const srcTileW = Math.floor(sourceCanvas.width / 3);
      const srcTileH = Math.floor(sourceCanvas.height / 3);

      for (let id = 0; id < 9; id++) {
        const row = Math.floor(id / 3);
        const col = id % 3;
        board.slots.push({
          x: box.x + col * tileW,
          y: box.y + row * tileH,
          w: tileW,
          h: tileH,
        });
        const img = document.createElement("canvas");
        img.width = srcTileW;
        img.height = srcTileH;
        img.getContext("2d").drawImage(
          sourceCanvas,
          col * srcTileW, row * srcTileH, srcTileW, srcTileH,
          0, 0, srcTileW, srcTileH,
        );
        const slot = board.slots[id];
        board.pieces.push({ id, currentSlot: id, image: img, drawX: slot.x, drawY: slot.y });
      }

      const perm = shuffleSlots();
      board.pieces.forEach((p, idx) => {
        p.currentSlot = perm[idx];
        p.drawX = board.slots[p.currentSlot].x;
        p.drawY = board.slots[p.currentSlot].y;
      });
      board.heldPiece = -1;
      board.wasPinching = false;
      board.moves = 0;
      board.elapsed = 0;
      board.startTime = 0;

      if (modeRef.current === "multi") {
        board.state = "WAITING";
        const other = boardsRef.current.find((b) => b.id !== board.id);
        if (!other || (other.state !== "CALIBRATING" && other.state !== "WAITING")) {
          // start both once ready
        }
        const allReady = boardsRef.current.every((b) => b.state === "WAITING");
        if (allReady) {
          const now = performance.now();
          boardsRef.current.forEach((b) => { b.state = "PLAYING"; b.startTime = now; });
        }
      } else {
        board.state = "PLAYING";
        board.startTime = performance.now();
      }
    },
    [tracker],
  );

  const checkSolved = useCallback(
    (board) => {
      if (board.state !== "PLAYING") return;
      if (!board.pieces.every((p) => p.id === p.currentSlot)) return;
      board.elapsed = (performance.now() - board.startTime) / 1000;
      board.state = "SOLVED";
      if (modeRef.current === "multi") {
        boardsRef.current.forEach((b) => {
          if (b.id !== board.id && b.state === "PLAYING") {
            b.elapsed = (performance.now() - b.startTime) / 1000;
            b.state = "LOSE";
          }
        });
      }
      setWinnerBoard({
        id: board.id,
        elapsed: board.elapsed,
        moves: board.moves,
        color: board.color,
      });
      setPhaseBoth("WIN");
    },
    [setPhaseBoth],
  );

  const startSession = useCallback(
    (selectedMode) => {
      modeRef.current = selectedMode;
      setMode(selectedMode);
      const bounds = getBounds(selectedMode);
      boardsRef.current =
        selectedMode === "single"
          ? [makeBoard(1, "#00fff2", bounds[0])]
          : [makeBoard(1, "#00fff2", bounds[0]), makeBoard(2, "#ff00de", bounds[1])];
      setWinnerBoard(null);
      setPhaseBoth("PLAYING");
    },
    [getBounds, setPhaseBoth],
  );

  // Re-layout boards cleanly on window resize
  useEffect(() => {
    const onResize = () => {
      if (phaseRef.current === "MENU") return;
      const bounds = getBounds(modeRef.current);
      boardsRef.current.forEach((b, idx) => {
        const old = b.bounds;
        b.bounds = bounds[idx];
        const sx = b.bounds.w / old.w;
        const sy = b.bounds.h / old.h;
        const nextBox = {
          x: b.bounds.x + (b.box.x - old.x) * sx,
          y: (b.box.y - old.y) * sy,
          w: b.box.w * Math.min(sx, sy),
        };
        b.box = clampBox(nextBox, b.bounds);
        if (b.slots.length === 9) {
          const tw = b.box.w / 3;
          const th = b.box.h / 3;
          b.slots = b.slots.map((_, id) => ({
            x: b.box.x + (id % 3) * tw,
            y: b.box.y + Math.floor(id / 3) * th,
            w: tw,
            h: th,
          }));
          b.pieces.forEach((p) => {
            if (b.heldPiece !== b.pieces.indexOf(p)) {
              p.drawX = b.slots[p.currentSlot].x;
              p.drawY = b.slots[p.currentSlot].y;
            }
          });
        }
      });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [getBounds]);

  useEffect(() => {
    let rafId = 0;

    const loop = (now) => {
      rafId = requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      const video = tracker.videoRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const { w, h } = canvasSizeRef.current;

      // Draw full-brightness-ish mirrored video (0.75 during calibration so framing is clear!)
      if (tracker.status === "active") drawMirroredVideoCover(ctx, video, w, h, 0.7);
      else {
        ctx.fillStyle = "#05050c";
        ctx.fillRect(0, 0, w, h);
      }

      if (phaseRef.current === "MENU") return;

      if (modeRef.current === "multi") {
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,0.3)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w / 2, 0);
        ctx.lineTo(w / 2, h);
        ctx.stroke();
        ctx.restore();
      }

      const cursors = tracker.allCursors();

      for (const board of boardsRef.current) {
        const bHands = cursors.filter(
          (c) => c.centroid.x >= board.bounds.x && c.centroid.x <= board.bounds.x + board.bounds.w,
        );

        if (board.state === "CALIBRATING") {
          // Two hands frame a box around the face; pinching BOTH for 550ms captures.
          if (bHands.length >= 2 && !bHands[0].isPointer) {
            const [h1, h2] = bHands;
            const xs = [h1.thumb.x, h1.index.x, h2.thumb.x, h2.index.x];
            const ys = [h1.thumb.y, h1.index.y, h2.thumb.y, h2.index.y];
            const rawW = Math.max(...xs) - Math.min(...xs);
            const rawH = Math.max(...ys) - Math.min(...ys);
            const size = Math.max(rawW, rawH);
            const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
            const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
            board.box = clampBox({ x: cx - size / 2, y: cy - size / 2, w: size }, board.bounds);

            if (h1.isPinching && h2.isPinching) {
              if (!board.holdSince) board.holdSince = now;
              if (now - board.holdSince >= HOLD_TO_CAPTURE_MS) {
                board.holdSince = 0;
                captureBoard(board);
                continue;
              }
            } else {
              board.holdSince = 0;
            }
          } else {
            board.holdSince = 0;
          }

          // Draw calibration frame at FULL brightness inside (preview of what gets captured)
          const box = board.box;
          ctx.save();
          ctx.strokeStyle = board.color;
          ctx.lineWidth = 3;
          ctx.setLineDash([12, 8]);
          ctx.shadowBlur = 14;
          ctx.shadowColor = board.color;
          ctx.strokeRect(box.x, box.y, box.w, box.h);
          ctx.setLineDash([]);
          // 3x3 ghost grid
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let i = 1; i < 3; i++) {
            ctx.moveTo(box.x + (box.w / 3) * i, box.y);
            ctx.lineTo(box.x + (box.w / 3) * i, box.y + box.h);
            ctx.moveTo(box.x, box.y + (box.h / 3) * i);
            ctx.lineTo(box.x + box.w, box.y + (box.h / 3) * i);
          }
          ctx.stroke();
          ctx.globalAlpha = 1;

          // Corner brackets
          const cl = 26;
          ctx.lineWidth = 5;
          ctx.beginPath();
          for (const [cx, cy, sx, sy] of [
            [box.x, box.y, 1, 1],
            [box.x + box.w, box.y, -1, 1],
            [box.x, box.y + box.h, 1, -1],
            [box.x + box.w, box.y + box.h, -1, -1],
          ]) {
            ctx.moveTo(cx + sx * cl, cy);
            ctx.lineTo(cx, cy);
            ctx.lineTo(cx, cy + sy * cl);
          }
          ctx.stroke();

          if (board.holdSince) {
            const prog = Math.min(1, (now - board.holdSince) / HOLD_TO_CAPTURE_MS);
            ctx.fillStyle = "rgba(0,0,0,0.6)";
            ctx.fillRect(box.x, box.y - 12, box.w, 8);
            ctx.fillStyle = board.color;
            ctx.fillRect(box.x, box.y - 12, box.w * prog, 8);
          }

          ctx.shadowBlur = 0;
          ctx.fillStyle = board.color;
          ctx.font = "bold 18px Orbitron, Cairo, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(
            `${t("facePuzzle.createBox")}${modeRef.current === "multi" ? ` · P${board.id}` : ""}`,
            board.bounds.x + board.bounds.w / 2,
            Math.max(96, box.y - 22),
          );
          ctx.restore();
          continue;
        }

        if (board.state === "PLAYING") {
          board.elapsed = (performance.now() - board.startTime) / 1000;

          const hand = bHands[0];
          if (!hand) {
            // FIX: hand loss while holding -> release & snap back cleanly (never stuck pinching)
            if (board.heldPiece !== -1) {
              const p = board.pieces[board.heldPiece];
              p.drawX = board.slots[p.currentSlot].x;
              p.drawY = board.slots[p.currentSlot].y;
              board.heldPiece = -1;
            }
            board.wasPinching = false;
          } else {
            // Hysteresis prevents flicker at the pinch boundary
            const pinching = board.wasPinching
              ? hand.pinchRatio < PINCH_RELEASE
              : hand.pinchRatio < PINCH_GRAB;
            const mid = hand.pinchMid;
            const tileW = board.slots[0].w;
            const tileH = board.slots[0].h;

            if (pinching && !board.wasPinching) {
              board.wasPinching = true;
              for (let i = board.pieces.length - 1; i >= 0; i--) {
                const p = board.pieces[i];
                if (mid.x >= p.drawX && mid.x <= p.drawX + tileW && mid.y >= p.drawY && mid.y <= p.drawY + tileH) {
                  board.heldPiece = i;
                  break;
                }
              }
            } else if (pinching && board.wasPinching) {
              if (board.heldPiece !== -1) {
                const p = board.pieces[board.heldPiece];
                p.drawX = mid.x - tileW / 2;
                p.drawY = mid.y - tileH / 2;
              }
            } else if (!pinching && board.wasPinching) {
              board.wasPinching = false;
              if (board.heldPiece !== -1) {
                const held = board.pieces[board.heldPiece];
                let bestSlot = -1;
                let bestDist = Infinity;
                board.slots.forEach((s, idx) => {
                  const d = Math.hypot(mid.x - (s.x + s.w / 2), mid.y - (s.y + s.h / 2));
                  if (d < bestDist) { bestDist = d; bestSlot = idx; }
                });
                if (bestSlot !== -1 && bestSlot !== held.currentSlot && bestDist < tileW * 1.1) {
                  const occupant = board.pieces.find((p) => p.currentSlot === bestSlot);
                  if (occupant) {
                    occupant.currentSlot = held.currentSlot;
                    occupant.drawX = board.slots[occupant.currentSlot].x;
                    occupant.drawY = board.slots[occupant.currentSlot].y;
                  }
                  held.currentSlot = bestSlot;
                  board.moves += 1;
                }
                held.drawX = board.slots[held.currentSlot].x;
                held.drawY = board.slots[held.currentSlot].y;
                board.heldPiece = -1;
                checkSolved(board);
              }
            }
          }
        }

        // Render puzzle grid & pieces (even while WAITING / SOLVED)
        if (board.slots.length === 9) {
          ctx.save();
          // Darkened backdrop behind board so pieces pop
          const box = board.box;
          ctx.fillStyle = "rgba(0,0,0,0.72)";
          ctx.fillRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12);

          for (const s of board.slots) {
            ctx.strokeStyle = "rgba(255,255,255,0.16)";
            ctx.lineWidth = 1;
            ctx.strokeRect(s.x, s.y, s.w, s.h);
          }

          board.pieces.forEach((p, idx) => {
            if (idx === board.heldPiece) return;
            ctx.drawImage(p.image, p.drawX, p.drawY, board.slots[0].w, board.slots[0].h);
            ctx.strokeStyle = "rgba(0,0,0,0.65)";
            ctx.lineWidth = 1.5;
            ctx.strokeRect(p.drawX, p.drawY, board.slots[0].w, board.slots[0].h);
          });

          if (board.heldPiece !== -1) {
            const p = board.pieces[board.heldPiece];
            ctx.save();
            ctx.globalAlpha = 0.88;
            ctx.shadowBlur = 20;
            ctx.shadowColor = board.color;
            ctx.drawImage(p.image, p.drawX, p.drawY, board.slots[0].w, board.slots[0].h);
            ctx.globalAlpha = 1;
            ctx.strokeStyle = board.color;
            ctx.lineWidth = 3;
            ctx.strokeRect(p.drawX, p.drawY, board.slots[0].w, board.slots[0].h);
            ctx.restore();
          }

          if (board.state === "WAITING") {
            ctx.fillStyle = board.color;
            ctx.font = "bold 18px Orbitron, Cairo, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(t("facePuzzle.waiting"), box.x + box.w / 2, box.y - 16);
          }
          ctx.restore();
        }
      }

      // Draw hand cursors (pinch ring)
      for (const c of cursors) {
        ctx.save();
        ctx.strokeStyle = c.isPinching ? "#ffffff" : "#00fff2";
        ctx.lineWidth = c.isPinching ? 4 : 2;
        ctx.shadowBlur = 12;
        // unslop-anything-ignore glow-shadow
ctx.shadowColor = "#00fff2";
        ctx.beginPath();
        ctx.arc(c.pinchMid.x, c.pinchMid.y, c.isPinching ? 12 : 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Throttled HUD state sync (4x/sec)
      if (now - hudTickRef.current > 250) {
        hudTickRef.current = now;
        const b1 = boardsRef.current[0];
        const b2 = boardsRef.current[1];
        setHud({
          time1: b1?.elapsed || 0,
          moves1: b1?.moves || 0,
          time2: b2?.elapsed || 0,
          moves2: b2?.moves || 0,
        });
      }
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [captureBoard, checkSolved, t, tracker]);

  const recaptureAll = () => {
    boardsRef.current.forEach((b) => {
      b.state = "CALIBRATING";
      b.box = defaultBoxForBounds(b.bounds);
      b.pieces = [];
      b.slots = [];
    });
  };

  const headerHud = phase === "PLAYING" ? (
    <div className="flex items-center gap-4 bg-[#0b0b0e] px-5 py-2 rounded-full border border-white/15 text-sm font-bold" dir="ltr">
      <span className="text-neon-cyan tabular-nums">
        {fmtTime(hud.time1)} · {hud.moves1} {t("moves")}
      </span>
      {mode === "multi" && (
        <span className="text-neon-pink tabular-nums border-s border-white/15 ps-4">
          {fmtTime(hud.time2)} · {hud.moves2} {t("moves")}
        </span>
      )}
    </div>
  ) : null;

  const anyCalibrating = boardsRef.current.some((b) => b.state === "CALIBRATING");

  return (
    <GameShell tracker={tracker} canvasRef={canvasRef} canvasSizeRef={canvasSizeRef} onBack={onBack} accent="#ffff00" headerCenter={headerHud} twoPointerHint>
      {phase === "PLAYING" && anyCalibrating && (
        <div className="absolute bottom-6 inset-x-0 z-40 flex flex-wrap items-center justify-center gap-3 px-4 pointer-events-none">
          {boardsRef.current
            .filter((b) => b.state === "CALIBRATING")
            .map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => captureBoard(b)}
                className="pointer-events-auto flex items-center gap-2 px-6 py-3 rounded-full font-bold text-black shadow-xl hover:brightness-110 active:scale-[0.98] transition-[filter,transform]"
                style={{ backgroundColor: b.color }}
              >
                <Camera className="w-5 h-5" />
                {t("facePuzzle.captureBox")}{mode === "multi" ? ` P${b.id}` : ""}
              </button>
            ))}
        </div>
      )}

      {phase === "PLAYING" && !anyCalibrating && (
        <div className="absolute bottom-5 inset-x-0 z-30 flex justify-center pointer-events-none">
          <button
            type="button"
            onClick={recaptureAll}
            className="pointer-events-auto flex items-center gap-2 bg-[#0b0b0e] hover:bg-white/15 border border-white/15 px-4 py-2 rounded-full text-xs font-bold transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> {t("facePuzzle.recapture")}
          </button>
        </div>
      )}

      <AnimatePresence>
        {phase === "MENU" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/90 p-6 text-center overflow-y-auto"
          >
            <h1 className="font-tech text-4xl sm:text-6xl md:text-7xl font-black mb-4 tracking-tighter uppercase">
              <span className="text-neon-cyan">{t("facePuzzle.name")}</span>
            </h1>
            <p className="text-gray-300 max-w-lg mb-8">{t("facePuzzle.instruction")}</p>

            <div className="flex flex-col sm:flex-row gap-5 mb-8">
              {["single", "multi"].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    if (tracker.status === "idle" || tracker.status === "error") {
                      tracker.startCamera();
                    }
                    startSession(m);
                  }}
                  className={`group border-2 p-7 rounded-3xl w-72 transition-[border-color,background-color] ${
                    m === "single"
                      ? "border-neon-cyan/40 hover:border-neon-cyan bg-neon-cyan/5"
                      : "border-neon-pink/40 hover:border-neon-pink bg-neon-pink/5"
                  }`}
                >
                  <h3 className={`font-bold text-xl mb-2 uppercase ${m === "single" ? "text-neon-cyan" : "text-neon-pink"}`}>
                    {m === "single" ? t("singlePlayer") : t("multiPlayer")}
                  </h3>
                  <p className="text-sm text-gray-400 group-hover:text-gray-200">{t("facePuzzle.desc")}</p>
                </button>
              ))}
            </div>

            {tracker.status !== "active" && tracker.status !== "touch" && (
              <CameraStartButtons tracker={tracker} accentClass="bg-neon-cyan" onTouchStart={() => startSession("single")} />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === "WIN" && winnerBoard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/95 p-6 text-center"
          >
            <h2 className="text-4xl sm:text-6xl font-black mb-6 uppercase italic" style={{ color: winnerBoard.color }}>
              {mode === "multi" ? `${t("player1").replace("1", String(winnerBoard.id))} ${t("wins")}!` : t("facePuzzle.solved")}
            </h2>
            <div className="bg-white/5 px-8 py-5 border border-white/10 rounded-3xl mb-8 flex gap-8">
              <div>
                <div className="text-xs text-gray-300">{t("facePuzzle.time")}</div>
                <div className="text-3xl font-bold text-neon-cyan tabular-nums">{fmtTime(winnerBoard.elapsed)}</div>
              </div>
              <div>
                <div className="text-xs text-gray-300">{t("moves")}</div>
                <div className="text-3xl font-bold text-neon-pink tabular-nums">{winnerBoard.moves}</div>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => startSession(mode)}
                className="bg-white text-black px-7 py-3.5 rounded-full font-bold hover:brightness-110 active:scale-[0.98] transition-[filter,transform] flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" /> {t("rematch")}
              </button>
              <button
                type="button"
                onClick={() => setPhaseBoth("MENU")}
                className="bg-white/10 border border-white/20 text-white px-7 py-3.5 rounded-full font-bold hover:bg-white/20 transition-colors"
              >
                {t("backToGameMenu")}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </GameShell>
  );
}
