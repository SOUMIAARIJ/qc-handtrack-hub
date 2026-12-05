# Quantum Code Hand-Tracking Gaming Hub (v2.0 — Fixed & Rebuilt)

Cyberpunk gaming hub with three browser-side hand-tracking games:
1. **Cyber Connect** — 2-player connect-the-dots without crossing your own line (first to 5 levels).
2. **Neon Hand Hockey** — Solo vs CPU or 2-player air hockey with central goal mouths (first to 7).
3. **Your Face Puzzle** — Frame & capture a full-brightness snapshot, then solve a 3×3 sliding/swap puzzle by pinching tiles (single player or 2-player race).

## Stack
- Vite 7 + React 19 + Tailwind CSS v4 + i18next / react-i18next (persisted EN / Algerian-friendly AR)
- MediaPipe Hands `0.4.1675469240` self-hosted (`public/mediapipe/hands/`), lazy-loaded per game
- Zero CDN scripts, zero jQuery, zero Google Fonts `@import` (self-hosted Orbitron / Inter / Cairo)

## Quick start
```bash
npm install       # syncs MediaPipe runtime files into public/mediapipe/hands/
npm run dev       # http://localhost:5173
npm run build     # syncs MediaPipe + builds dist/
npm run preview
```

## Deploy to Netlify
Import the repo in Netlify (`netlify.toml` preconfigured: Node 20, `npm run build`, `dist/`, SPA redirect), or drag `dist/` / `qc-handtrack-hub-netlify.zip` into Netlify Drop. Camera access requires HTTPS (Netlify provides this automatically).

## Controls & fallbacks
- **Hands:** index fingertip controls Cyber Connect & Neon Hockey (right half = Cyan P1, left half = Pink P2). Face Puzzle uses pinch to grab/drop tiles, or two hands framing a box + pinching both for 550 ms to capture.
- **Mouse / Touch:** mouse hover moves the paddle/cursor; click-drag grabs puzzle pieces; hold **Shift** or right-click for a second mouse cursor when testing 2-player on one computer. Every game also offers a dedicated "Play with Mouse / Touch" mode if the camera is denied/unavailable.

## Architecture & major fixes
- `src/hooks/useHandTracker.js` + `src/lib/coords.js`: shared lazy MediaPipe lifecycle, generation-counter cancellation, backpressure-guarded 640×360 inference, full stream/WASM teardown, and exact `object-fit: cover` mirrored coordinate mapping (video is mirrored once, never stretched, and hand points match fingertips at any aspect ratio).
- All game loops read mutable **refs** (`phaseRef`, etc.) — eliminating the original stale-closure bug where clicking "Start Game" left Cyber Connect / Hockey / Face Puzzle permanently frozen in `"MENU"`.
- Hockey uses delta-time physics (px/sec) with sub-stepping, NaN-safe paddle collisions + paddle momentum, central goal mouths with solid walls, and side effects outside React state updaters.
- Face Puzzle captures directly from the **raw full-brightness video** (not a `brightness(0.4)` canvas), uses integer 3×3 tiles, guarantees an unsolved shuffle, adds pinch hysteresis + hand-loss recovery, recomputes layout on resize, and derives elapsed time from `performance.now()`.
- Single unified in-game top bar (no overlapping Abort/Back buttons); custom cursor only on fine-pointer devices; glitch clones marked `aria-hidden="true"`.

## Live URL (v2.1.0 — Unslop-treated)

- **Vercel production:** https://qc-handtrack-hub.vercel.app
- **UI/UX audit:** Treated with [`erkamyaman/unslop-anything`](https://github.com/erkamyaman/unslop-anything) v3.3.1 — **0 detector findings** (`.unslop-anything/chart.md` + `.unslop-anything/visits/`).
- **Vercel public access:** In Vercel → Project → Settings → Deployment Protection → set **Vercel Authentication** to **Disabled** so exhibition visitors don't hit a Vercel SSO screen.
