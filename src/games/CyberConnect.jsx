import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import GameShell, { CameraStartButtons } from "../components/GameShell.jsx";
import { useHandTracker } from "../hooks/useHandTracker.js";
import { drawMirroredVideoCover } from "../lib/coords.js";

const WIN_SCORE = 5;
const HIT_RADIUS = 42;

const lerp = (a, b, t) => a + (b - a) * t;

function makeDots(count) {
  const dots = [];
  for (let i = 0; i < count; i++) {
    let x = 0.5, y = 0.5, ok = false;
    for (let tries = 0; tries < 60 && !ok; tries++) {
      x = 0.16 + Math.random() * 0.68;
      y = 0.24 + Math.random() * 0.56;
      ok = dots.every((d) => Math.hypot(x - d.x, y - d.y) >= 0.2);
    }
    dots.push({ x, y });
  }
  return dots;
}

/** Proper segment intersection test (strict interior crossing). */
function selfIntersects(path) {
  const n = path.length;
  if (n < 4) return false;
  const a = path[n - 2];
  const b = path[n - 1];
  for (let i = 0; i < n - 3; i++) {
    const c = path[i];
    const d = path[i + 1];
    const denom = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
    if (Math.abs(denom) < 1e-6) continue;
    const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / denom;
    const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / denom;
    if (t > 0 && t < 1 && u > 0 && u < 1) return true;
  }
  return false;
}

function createPlayer(color) {
  return {
    currentIdx: 0,
    color,
    finished: false,
    pos: { x: 0, y: 0 },
    hasPos: false,
    target: null,
    path: [],
    isDrawing: false,
    flashUntil: 0,
  };
}

export default function CyberConnect({ onBack }) {
  const { t } = useTranslation();
  const canvasRef = useRef(null);
  const canvasSizeRef = useRef({ w: window.innerWidth, h: window.innerHeight, dpr: 1 });
  const tracker = useHandTracker({ canvasRef, maxHands: 2 });

  const [phase, setPhase] = useState("MENU");
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [level, setLevel] = useState(1);
  const [banner, setBanner] = useState(null); // { text, color }

  // CRITICAL FIX: game loop & callbacks read refs, never stale React state closures.
  const phaseRef = useRef("MENU");
  const levelRef = useRef(1);
  const scoresRef = useRef({ p1: 0, p2: 0 });
  const playersRef = useRef({ p1: createPlayer("#00fff2"), p2: createPlayer("#ff00de") });
  const dotsRef = useRef([]);
  const timeoutRef = useRef(null);

  const setPhaseBoth = useCallback((p) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  const clearRoundTimer = useCallback(() => {
    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  useEffect(() => clearRoundTimer, [clearRoundTimer]);

  const dotToPx = useCallback((playerKey, dot) => {
    const { w, h } = canvasSizeRef.current;
    const half = w / 2;
    return {
      x: playerKey === "p2" ? dot.x * half : half + dot.x * half,
      y: dot.y * h,
    };
  }, []);

  const startLevel = useCallback(
    (lvl) => {
      clearRoundTimer();
      levelRef.current = lvl;
      setLevel(lvl);
      playersRef.current = { p1: createPlayer("#00fff2"), p2: createPlayer("#ff00de") };
      dotsRef.current = makeDots(lvl + 2);
      setBanner(null);
      setPhaseBoth("PLAYING");
    },
    [clearRoundTimer, setPhaseBoth],
  );

  const startMatch = useCallback(() => {
    scoresRef.current = { p1: 0, p2: 0 };
    setScores({ p1: 0, p2: 0 });
    startLevel(1);
  }, [startLevel]);

  const finishRound = useCallback(
    (winner) => {
      if (phaseRef.current !== "PLAYING") return;
      const nextScores = {
        ...scoresRef.current,
        [winner]: scoresRef.current[winner] + 1,
      };
      scoresRef.current = nextScores;
      setScores(nextScores);

      const color = playersRef.current[winner].color;
      const label = winner === "p1" ? t("player1") : t("player2");

      if (nextScores[winner] >= WIN_SCORE) {
        setPhaseBoth("MATCH_END");
        setBanner({ text: `${label} ${t("cyberConnect.winMatch")}`, color });
      } else {
        setPhaseBoth("ROUND_END");
        setBanner({ text: `${label} ${t("cyberConnect.winLevel")} ${levelRef.current}!`, color });
        timeoutRef.current = window.setTimeout(() => {
          startLevel(levelRef.current + 1);
        }, 2400);
      }
    },
    [setPhaseBoth, startLevel, t],
  );

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now) => {
      rafId = requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      const video = tracker.videoRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const { w, h } = canvasSizeRef.current;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (tracker.status === "active") drawMirroredVideoCover(ctx, video, w, h, 0.38);
      else {
        ctx.fillStyle = "#030308";
        ctx.fillRect(0, 0, w, h);
      }

      // Update cursor smoothing (frame-rate independent lerp)
      const cursors = tracker.allCursors();
      const seen = { p1: false, p2: false };
      for (const c of cursors) {
        const key = c.index.x >= w / 2 ? "p1" : "p2";
        // Take first cursor found on each side
        if (seen[key]) continue;
        seen[key] = true;
        playersRef.current[key].target = { x: c.index.x, y: c.index.y };
      }

      const smooth = 1 - Math.exp(-dt * 22);
      for (const key of ["p1", "p2"]) {
        const p = playersRef.current[key];
        if (!p.target) {
          p.hasPos = false;
          continue;
        }
        if (!p.hasPos) {
          p.pos.x = p.target.x;
          p.pos.y = p.target.y;
          p.hasPos = true;
        } else {
          p.pos.x = lerp(p.pos.x, p.target.x, smooth);
          p.pos.y = lerp(p.pos.y, p.target.y, smooth);
        }

        if (phaseRef.current !== "PLAYING" || p.finished) continue;
        const dots = dotsRef.current;
        if (!dots.length) continue;
        const x = p.pos.x;
        const y = p.pos.y;

        if (p.currentIdx === 0) {
          const start = dotToPx(key, dots[0]);
          if (Math.hypot(x - start.x, y - start.y) < HIT_RADIUS) {
            p.currentIdx = 1;
            p.isDrawing = true;
            p.path = [{ x: start.x, y: start.y }];
          }
        } else if (p.isDrawing) {
          const last = p.path[p.path.length - 1];
          if (Math.hypot(x - last.x, y - last.y) > 6) {
            p.path.push({ x, y });
            if (p.path.length > 800) p.path.shift();
            if (selfIntersects(p.path)) {
              p.currentIdx = 0;
              p.isDrawing = false;
              p.path = [];
              p.flashUntil = now + 700;
              continue;
            }
          }
          const nextDot = dots[p.currentIdx];
          if (nextDot) {
            const target = dotToPx(key, nextDot);
            if (Math.hypot(x - target.x, y - target.y) < HIT_RADIUS) {
              p.path.push({ x: target.x, y: target.y });
              p.currentIdx += 1;
              if (p.currentIdx >= dots.length) {
                p.finished = true;
                p.isDrawing = false;
                finishRound(key);
              }
            }
          }
        }
      }

      // Center divider
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 14]);
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();
      ctx.restore();

      if (phaseRef.current === "PLAYING" || phaseRef.current === "ROUND_END") {
        for (const key of ["p1", "p2"]) {
          const p = playersRef.current[key];
          const flashing = now < p.flashUntil;

          if (p.path.length > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.lineJoin = "round";
            ctx.lineCap = "round";
            ctx.lineWidth = 9;
            ctx.strokeStyle = flashing ? "#ff0033" : p.color;
            ctx.shadowBlur = 18;
            ctx.shadowColor = ctx.strokeStyle;
            ctx.moveTo(p.path[0].x, p.path[0].y);
            for (let i = 1; i < p.path.length; i++) ctx.lineTo(p.path[i].x, p.path[i].y);
            if (p.isDrawing && p.hasPos) ctx.lineTo(p.pos.x, p.pos.y);
            ctx.stroke();
            ctx.restore();
          }

          dotsRef.current.forEach((d, idx) => {
            const pt = dotToPx(key, d);
            const done = idx < p.currentIdx;
            const current = idx === p.currentIdx;
            const isStart = idx === 0;
            const isFinish = idx === dotsRef.current.length - 1;
            let r = 16;
            let fill = "#3f3f46";

            ctx.save();
            if (done) {
              fill = p.color;
              ctx.shadowBlur = 12;
              ctx.shadowColor = p.color;
            } else if (current) {
              fill = isStart ? "#ff0033" : "#ffffff";
              r = 24 + Math.sin(now / 120) * 4;
              ctx.shadowBlur = 26;
              ctx.shadowColor = "#fff";
            }
            ctx.beginPath();
            ctx.fillStyle = fill;
            ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
            ctx.fill();
            if (!done && !current) {
              ctx.strokeStyle = isFinish ? "#00ff33" : "#ffffff";
              ctx.lineWidth = 2;
              ctx.stroke();
            }
            ctx.shadowBlur = 0;
            const label = isStart ? "START" : isFinish ? "END" : String(idx + 1);
            ctx.fillStyle = done || current ? "#000" : "#fff";
            ctx.font = `bold ${isStart || isFinish ? 11 : 15}px Orbitron, sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(label, pt.x, pt.y);
            ctx.restore();
          });
        }
      }

      // Crosshair cursors
      for (const key of ["p1", "p2"]) {
        const p = playersRef.current[key];
        if (!p.target || !p.hasPos) continue;
        ctx.save();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.shadowBlur = 12;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.pos.x, p.pos.y, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p.pos.x - 10, p.pos.y);
        ctx.lineTo(p.pos.x + 10, p.pos.y);
        ctx.moveTo(p.pos.x, p.pos.y - 10);
        ctx.lineTo(p.pos.x, p.pos.y + 10);
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(p.pos.x, p.pos.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [dotToPx, finishRound, tracker]);

  const scoreboard = (
    <div className="flex items-center gap-5 sm:gap-8 bg-[#0b0b0e] px-5 sm:px-7 py-2 rounded-full border border-white/15">
      <div className="text-center">
        <div className="text-xs text-white/70">{t("neonHockey.player2")}</div>
        <div className="text-2xl font-black text-neon-pink tabular-nums">{scores.p2}</div>
      </div>
      <div className="text-center px-2">
        <div className="text-xs text-white/60">{t("level")}</div>
        <div className="text-sm font-bold text-white">{level}</div>
      </div>
      <div className="text-center">
        <div className="text-xs text-white/70">{t("neonHockey.player1")}</div>
        <div className="text-2xl font-black text-neon-cyan tabular-nums">{scores.p1}</div>
      </div>
    </div>
  );

  return (
    <GameShell tracker={tracker} canvasRef={canvasRef} canvasSizeRef={canvasSizeRef} onBack={onBack} accent="#00fff2" headerCenter={phase !== "MENU" ? scoreboard : null}>
      <AnimatePresence>
        {phase === "MENU" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/90 p-6 text-center overflow-y-auto"
          >
            <h1 className="font-tech text-4xl sm:text-6xl md:text-7xl font-black mb-5 tracking-tighter text-gradient-cyan uppercase italic">
              {t("cyberConnect.name")}
            </h1>
            <div className="max-w-xl mb-8 space-y-3">
              <p className="text-gray-300 text-base sm:text-lg leading-relaxed">{t("cyberConnect.desc")}</p>
              <p className="text-red-400 font-semibold text-sm">{t("cyberConnect.warning")}</p>
              <p className="text-xs text-gray-400">{t("cyberConnect.targetScore")}</p>
            </div>
            {tracker.status === "active" ? (
              <button
                type="button"
                onClick={startMatch}
                className="bg-neon-cyan text-black px-12 py-4 rounded-full font-bold text-xl hover:brightness-110 active:scale-[0.98] transition-[filter,transform]"
              >
                {t("startGame")}
              </button>
            ) : (
              <CameraStartButtons tracker={tracker} accentClass="bg-neon-cyan" onTouchStart={startMatch} />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {(phase === "ROUND_END" || phase === "MATCH_END") && banner && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`absolute inset-0 z-40 flex flex-col items-center justify-center p-6 text-center ${
              phase === "MATCH_END" ? "bg-black/90" : "pointer-events-none bg-black/30"
            }`}
          >
            <p
              className="text-3xl sm:text-5xl md:text-6xl font-black uppercase drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]"
              style={{ color: banner.color }}
            >
              {banner.text}
            </p>
            <p className="mt-4 text-3xl font-black text-white tabular-nums">
              {scores.p2} — {scores.p1}
            </p>
            {phase === "MATCH_END" && (
              <div className="mt-10 flex flex-wrap justify-center gap-4">
                <button type="button" onClick={startMatch} className="bg-white text-black px-8 py-3.5 rounded-full font-bold text-lg hover:brightness-110 active:scale-[0.98] transition-[filter,transform]">
                  {t("rematch")}
                </button>
                <button type="button" onClick={() => setPhaseBoth("MENU")} className="bg-white/10 border border-white/20 text-white px-8 py-3.5 rounded-full font-bold text-lg hover:bg-white/20 transition-colors">
                  {t("backToGameMenu")}
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </GameShell>
  );
}
