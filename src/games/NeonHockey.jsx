import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import GameShell, { CameraStartButtons } from "../components/GameShell.jsx";
import { useHandTracker } from "../hooks/useHandTracker.js";
import { drawMirroredVideoCover } from "../lib/coords.js";

const WIN_GOALS = 7;
const GOAL_SPAN_RATIO = 0.36; // central goal mouth; rest of edge is a solid wall

function makePaddle(color) {
  return { x: 0, y: 0, prevX: 0, prevY: 0, vx: 0, vy: 0, target: null, hasPos: false, color };
}

export default function NeonHockey({ onBack }) {
  const { t } = useTranslation();
  const canvasRef = useRef(null);
  const canvasSizeRef = useRef({ w: window.innerWidth, h: window.innerHeight, dpr: 1 });
  const tracker = useHandTracker({ canvasRef, maxHands: 2 });

  const [phase, setPhase] = useState("MENU");
  const [mode, setMode] = useState("solo"); // solo | duo
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [countdown, setCountdown] = useState(3);
  const [winner, setWinner] = useState(null);
  const [goalFlash, setGoalFlash] = useState(null);

  const phaseRef = useRef("MENU");
  const modeRef = useRef("solo");
  const scoresRef = useRef({ p1: 0, p2: 0 });
  const ballRef = useRef({ x: 0, y: 0, vx: 0, vy: 0, color: "#ffff00" });
  const paddlesRef = useRef({ p1: makePaddle("#00fff2"), p2: makePaddle("#ff0055") });
  const particlesRef = useRef([]);
  const timersRef = useRef(new Set());

  const setPhaseBoth = useCallback((p) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  const schedule = useCallback((fn, ms) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current.clear();
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const radii = useCallback(() => {
    const { w, h } = canvasSizeRef.current;
    const m = Math.min(w, h);
    return {
      ballR: Math.max(12, Math.min(22, m * 0.028)),
      paddleR: Math.max(30, Math.min(58, m * 0.075)),
    };
  }, []);

  const serveBall = useCallback((towardRight = Math.random() > 0.5) => {
    const { w, h } = canvasSizeRef.current;
    const speed = Math.max(w, h) * 0.62; // px per second (delta-time based)
    const angle = (Math.random() * Math.PI) / 5 - Math.PI / 10;
    const dir = towardRight ? 1 : -1;
    ballRef.current = {
      x: w / 2,
      y: h / 2,
      vx: Math.cos(angle) * speed * dir,
      vy: Math.sin(angle) * speed,
      color: "#ffff00",
    };
  }, []);

  const spawnBurst = useCallback((x, y, color, count = 18) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 120 + Math.random() * 380;
      particlesRef.current.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 1,
        color,
      });
    }
    if (particlesRef.current.length > 250) particlesRef.current.splice(0, particlesRef.current.length - 250);
  }, []);

  const handleGoal = useCallback(
    (scorer) => {
      if (phaseRef.current !== "PLAYING") return;
      const next = { ...scoresRef.current, [scorer]: scoresRef.current[scorer] + 1 };
      scoresRef.current = next;
      setScores(next); // side effects are OUTSIDE React state updaters
      spawnBurst(ballRef.current.x, ballRef.current.y, "#ffffff", 32);

      if (next[scorer] >= WIN_GOALS) {
        setWinner(scorer);
        setPhaseBoth("OVER");
      } else {
        setGoalFlash(scorer);
        setPhaseBoth("SCORED");
        schedule(() => {
          setGoalFlash(null);
          serveBall(scorer === "p1"); // serve toward the player who just conceded
          setPhaseBoth("PLAYING");
        }, 1100);
      }
    },
    [schedule, serveBall, setPhaseBoth, spawnBurst],
  );

  const startCountdown = useCallback(() => {
    clearTimers();
    setPhaseBoth("COUNTDOWN");
    setCountdown(3);
    schedule(() => setCountdown(2), 800);
    schedule(() => setCountdown(1), 1600);
    schedule(() => setCountdown(0), 2400);
    schedule(() => {
      serveBall();
      setPhaseBoth("PLAYING");
    }, 3000);
  }, [clearTimers, schedule, serveBall, setPhaseBoth]);

  const startMatch = useCallback(
    (selectedMode) => {
      const m = selectedMode || modeRef.current;
      modeRef.current = m;
      setMode(m);
      scoresRef.current = { p1: 0, p2: 0 };
      setScores({ p1: 0, p2: 0 });
      setWinner(null);
      particlesRef.current = [];
      paddlesRef.current = { p1: makePaddle("#00fff2"), p2: makePaddle("#ff0055") };
      startCountdown();
    },
    [startCountdown],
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
      const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (tracker.status === "active") drawMirroredVideoCover(ctx, video, w, h, 0.42);
      else {
        ctx.fillStyle = "#04040a";
        ctx.fillRect(0, 0, w, h);
      }

      const { ballR, paddleR } = radii();
      const goalHalf = (h * GOAL_SPAN_RATIO) / 2;
      const goalTop = h / 2 - goalHalf;
      const goalBottom = h / 2 + goalHalf;

      // 1. Update paddles from cursors (mirrored coords: p1 right, p2 left)
      const cursors = tracker.allCursors();
      const seen = { p1: false, p2: false };
      for (const c of cursors) {
        const key = c.index.x >= w / 2 ? "p1" : "p2";
        if (seen[key]) continue;
        seen[key] = true;
        paddlesRef.current[key].target = { x: c.index.x, y: c.index.y };
      }

      // CPU AI for solo mode (tracks puck on left half with capped speed)
      if (modeRef.current === "solo" && phaseRef.current !== "MENU") {
        const b = ballRef.current;
        const aiX = w * 0.18 + (b.x < w / 2 ? (b.x - w * 0.18) * 0.35 : 0);
        const aiY = b.vx < 0 ? b.y : h / 2 + (b.y - h / 2) * 0.25;
        paddlesRef.current.p2.target = {
          x: Math.max(paddleR + 8, Math.min(w / 2 - paddleR - 6, aiX)),
          y: Math.max(paddleR + 8, Math.min(h - paddleR - 8, aiY)),
        };
      }

      const smooth = 1 - Math.exp(-dt * 24);
      for (const key of ["p1", "p2"]) {
        const p = paddlesRef.current[key];
        if (!p.target) { p.hasPos = false; continue; }
        const isAi = key === "p2" && modeRef.current === "solo";
        p.prevX = p.x;
        p.prevY = p.y;
        if (!p.hasPos) {
          p.x = p.target.x;
          p.y = p.target.y;
          p.hasPos = true;
        } else if (isAi) {
          const maxStep = Math.max(w, h) * 0.85 * dt;
          const dx = p.target.x - p.x;
          const dy = p.target.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d <= maxStep || d < 1e-4) { p.x = p.target.x; p.y = p.target.y; }
          else { p.x += (dx / d) * maxStep; p.y += (dy / d) * maxStep; }
        } else {
          p.x += (p.target.x - p.x) * smooth;
          p.y += (p.target.y - p.y) * smooth;
        }
        // Keep each paddle on its own half & inside vertical bounds
        p.x = key === "p1"
          ? Math.max(w / 2 + paddleR * 0.5, Math.min(w - paddleR * 0.3, p.x))
          : Math.max(paddleR * 0.3, Math.min(w / 2 - paddleR * 0.5, p.x));
        p.y = Math.max(paddleR * 0.5, Math.min(h - paddleR * 0.5, p.y));
        p.vx = (p.x - p.prevX) / dt;
        p.vy = (p.y - p.prevY) / dt;
      }

      // 2. Delta-time puck physics with sub-stepping (no tunneling at low FPS)
      if (phaseRef.current === "PLAYING") {
        const b = ballRef.current;
        const maxSpeed = Math.max(w, h) * 1.85;
        const steps = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / (ballR * 0.6)));
        const subDt = dt / steps;

        for (let s = 0; s < steps && phaseRef.current === "PLAYING"; s++) {
          b.x += b.vx * subDt;
          b.y += b.vy * subDt;

          if (b.y - ballR < 0) { b.y = ballR; b.vy = Math.abs(b.vy); }
          else if (b.y + ballR > h) { b.y = h - ballR; b.vy = -Math.abs(b.vy); }

          // Goal vs side-wall check (single mirror: left goal = p2's goal, right goal = p1's goal)
          if (b.x < 0) {
            if (b.y > goalTop && b.y < goalBottom) { handleGoal("p1"); break; }
            b.x = ballR; b.vx = Math.abs(b.vx);
          } else if (b.x > w) {
            if (b.y > goalTop && b.y < goalBottom) { handleGoal("p2"); break; }
            b.x = w - ballR; b.vx = -Math.abs(b.vx);
          }
          if (b.x - ballR < 0 && (b.y <= goalTop || b.y >= goalBottom)) {
            b.x = ballR; b.vx = Math.abs(b.vx);
          } else if (b.x + ballR > w && (b.y <= goalTop || b.y >= goalBottom)) {
            b.x = w - ballR; b.vx = -Math.abs(b.vx);
          }

          // Paddle collisions
          for (const key of ["p1", "p2"]) {
            const p = paddlesRef.current[key];
            if (!p.hasPos) continue;
            const dx = b.x - p.x;
            const dy = b.y - p.y;
            const dist = Math.hypot(dx, dy);
            const minDist = ballR + paddleR;
            if (dist < minDist) {
              // FIX: guard zero-distance so nx/ny never become NaN
              const speedB = Math.hypot(b.vx, b.vy) || 1;
              const nx = dist > 0.001 ? dx / dist : -b.vx / speedB;
              const ny = dist > 0.001 ? dy / dist : -b.vy / speedB;
              const nextSpeed = Math.min(maxSpeed, Math.max(speedB * 1.05, Math.max(w, h) * 0.55));
              b.vx = nx * nextSpeed + p.vx * 0.22;
              b.vy = ny * nextSpeed + p.vy * 0.22;
              const finalSpeed = Math.hypot(b.vx, b.vy) || 1;
              const clamped = Math.min(maxSpeed, Math.max(finalSpeed, Math.max(w, h) * 0.5));
              b.vx = (b.vx / finalSpeed) * clamped;
              b.vy = (b.vy / finalSpeed) * clamped;
              b.x = p.x + nx * (minDist + 1);
              b.y = p.y + ny * (minDist + 1);
              b.color = p.color;
              spawnBurst((b.x + p.x) / 2, (b.y + p.y) / 2, p.color, 8);
            }
          }
        }
      }

      // 3. Particles (dt-based)
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const pt = particlesRef.current[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt * 2.2;
        if (pt.life <= 0) particlesRef.current.splice(i, 1);
      }

      // 4. Render arena
      if (phaseRef.current !== "MENU") {
        ctx.save();
        // Center line + circle
        ctx.strokeStyle = "rgba(255,255,255,0.2)";
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 12]);
        ctx.beginPath();
        ctx.moveTo(w / 2, 0);
        ctx.lineTo(w / 2, h);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.12, 0, Math.PI * 2);
        ctx.stroke();

        // Goals & walls: left = pink (p2), right = cyan (p1)
        const sides = [
          { x: 0, color: "#ff0055", dir: 1 },
          { x: w, color: "#00fff2", dir: -1 },
        ];
        for (const side of sides) {
          ctx.lineWidth = 6;
          ctx.strokeStyle = "rgba(255,255,255,0.55)";
          ctx.shadowBlur = 0;
          ctx.beginPath();
          ctx.moveTo(side.x, 0); ctx.lineTo(side.x, goalTop);
          ctx.moveTo(side.x, goalBottom); ctx.lineTo(side.x, h);
          ctx.stroke();

          ctx.strokeStyle = side.color;
          ctx.shadowBlur = 26;
          ctx.shadowColor = side.color;
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(side.x, goalTop);
          ctx.lineTo(side.x, goalBottom);
          ctx.stroke();
          // Goal box
          ctx.lineWidth = 2;
          ctx.strokeRect(side.dir === 1 ? 0 : w - 26, goalTop, 26, goalBottom - goalTop);
        }
        ctx.restore();

        // Puck
        if (phaseRef.current !== "OVER") {
          const b = ballRef.current;
          if (b.x !== 0 || b.y !== 0) {
            ctx.save();
            ctx.shadowBlur = 24;
            ctx.shadowColor = b.color;
            ctx.fillStyle = b.color;
            ctx.beginPath();
            ctx.arc(b.x, b.y, ballR, 0, Math.PI * 2);
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = "#000";
            ctx.stroke();
            ctx.restore();
          }
        }

        // Paddles
        for (const key of ["p1", "p2"]) {
          const p = paddlesRef.current[key];
          if (!p.hasPos) continue;
          ctx.save();
          ctx.shadowBlur = 28;
          ctx.shadowColor = p.color;
          ctx.fillStyle = "rgba(255,255,255,0.16)";
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, paddleR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(p.x, p.y, paddleR * 0.4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Particles
        for (const pt of particlesRef.current) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, pt.life);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [handleGoal, radii, spawnBurst, tracker]);

  const headerScore = phase !== "MENU" ? (
    <div className="flex items-center gap-6 bg-[#0b0b0e] px-6 py-1.5 rounded-full border border-white/15">
      <span className="text-3xl font-black text-neon-pink tabular-nums">{scores.p2}</span>
      <span className="text-xs text-white/60">vs</span>
      <span className="text-3xl font-black text-neon-cyan tabular-nums">{scores.p1}</span>
    </div>
  ) : null;

  return (
    <GameShell tracker={tracker} canvasRef={canvasRef} canvasSizeRef={canvasSizeRef} onBack={onBack} accent="#ffff00" headerCenter={headerScore}>
      <AnimatePresence>
        {phase === "MENU" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/90 p-6 text-center overflow-y-auto"
          >
            <h1 className="font-tech text-4xl sm:text-6xl md:text-7xl font-black mb-5 tracking-tighter text-gradient-cyan uppercase">
              {t("neonHockey.name")}
            </h1>
            <p className="text-gray-300 max-w-lg mb-2">{t("neonHockey.desc")}</p>
            <p className="text-xs text-white/50 mb-6">{t("neonHockey.targetScore")}</p>

            <div className="flex flex-col sm:flex-row gap-4 mb-8">
              <button
                type="button"
                onClick={() => { modeRef.current = "solo"; setMode("solo"); }}
                aria-pressed={mode === "solo"}
                className={`w-64 p-5 rounded-2xl border-2 transition-[border-color,background-color] text-start ${
                  mode === "solo" ? "border-neon-cyan bg-neon-cyan/10" : "border-white/15 bg-white/5"
                }`}
              >
                <h3 className="text-neon-cyan font-bold uppercase mb-1">{t("singlePlayerVsAi")}</h3>
                <p className="text-xs text-gray-400">{t("neonHockey.soloDesc")}</p>
              </button>
              <button
                type="button"
                onClick={() => { modeRef.current = "duo"; setMode("duo"); }}
                aria-pressed={mode === "duo"}
                className={`w-64 p-5 rounded-2xl border-2 transition-[border-color,background-color] text-start ${
                  mode === "duo" ? "border-neon-pink bg-neon-pink/10" : "border-white/15 bg-white/5"
                }`}
              >
                <h3 className="text-neon-pink font-bold uppercase mb-1">{t("multiPlayer")}</h3>
                <p className="text-xs text-gray-400">{t("neonHockey.player2")} • {t("neonHockey.player1")}</p>
              </button>
            </div>

            {tracker.status === "active" ? (
              <button
                type="button"
                onClick={() => startMatch(mode)}
                className="bg-neon-yellow text-black px-12 py-4 rounded-full font-bold text-xl hover:brightness-110 active:scale-[0.98] transition-[filter,transform]"
              >
                {t("startGame")}
              </button>
            ) : (
              <CameraStartButtons tracker={tracker} accentClass="bg-neon-yellow" onTouchStart={() => startMatch(mode)} />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === "COUNTDOWN" && (
          <motion.div
            key={countdown}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.6, opacity: 0 }}
            className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none"
          >
            <span className="text-[7rem] sm:text-[10rem] font-black text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)]">
              {countdown === 0 ? "GO!" : countdown}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === "SCORED" && goalFlash && (
          <motion.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none"
          >
            <span
              className="text-5xl sm:text-7xl font-black uppercase drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)]"
              style={{ color: goalFlash === "p1" ? "#00fff2" : "#ff0055" }}
            >
              {t("neonHockey.goal")}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === "OVER" && winner && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/95 p-6 text-center"
          >
            <h2 className="text-4xl sm:text-6xl font-black mb-3 uppercase italic" style={{ color: winner === "p1" ? "#00fff2" : "#ff0055" }}>
              {winner === "p1" ? t("neonHockey.player1") : mode === "solo" ? t("neonHockey.aiPlayer") : t("neonHockey.player2")} {t("wins")}!
            </h2>
            <p className="text-4xl font-bold mb-10 text-gray-300 tabular-nums">{scores.p2} — {scores.p1}</p>
            <div className="flex flex-wrap justify-center gap-4">
              <button type="button" onClick={() => startMatch(mode)} className="bg-white text-black px-8 py-3.5 rounded-full font-bold text-lg hover:brightness-110 active:scale-[0.98] transition-[filter,transform]">
                {t("rematch")}
              </button>
              <button type="button" onClick={() => setPhaseBoth("MENU")} className="bg-white/10 border border-white/20 text-white px-8 py-3.5 rounded-full font-bold text-lg hover:bg-white/20 transition-colors">
                {t("backToGameMenu")}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </GameShell>
  );
}
