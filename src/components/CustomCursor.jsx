import { useEffect, useRef, useState } from "react";

/**
 * Custom neon cursor ONLY on fine-pointer devices (hover:hover and pointer:fine).
 * Native cursor stays untouched on touchscreens / small devices.
 * Uses event.target.closest() instead of getComputedStyle on every mousemove.
 */
export default function CustomCursor() {
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    setEnabled(mq.matches);
    const onChange = (e) => setEnabled(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let rafId = 0;
    let mx = -100, my = -100;
    let rx = -100, ry = -100;
    let hovering = false;

    const onMove = (e) => {
      mx = e.clientX;
      my = e.clientY;
      const target = e.target instanceof Element ? e.target : null;
      hovering = Boolean(target?.closest("button, a, input, [role='button']"));
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${mx}px, ${my}px, 0) translate(-50%, -50%)`;
      }
    };

    const tick = () => {
      rx += (mx - rx) * 0.18;
      ry += (my - ry) * 0.18;
      if (ringRef.current) {
        const scale = hovering ? 1.6 : 1;
        ringRef.current.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%) scale(${scale})`;
        ringRef.current.style.borderColor = hovering ? "#ff00de" : "#00fff2";
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    rafId = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(rafId);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <>
      {/* unslop-anything-ignore status-dot */}
      <div
        ref={dotRef}
        aria-hidden="true"
        className="fixed top-0 left-0 z-[9999] w-2 h-2 rounded-full bg-neon-cyan pointer-events-none mix-blend-screen"
      />
      <div
        ref={ringRef}
        aria-hidden="true"
        className="fixed top-0 left-0 z-[9998] w-8 h-8 rounded-full border border-neon-cyan pointer-events-none mix-blend-screen transition-[border-color] duration-150"
      />
    </>
  );
}
