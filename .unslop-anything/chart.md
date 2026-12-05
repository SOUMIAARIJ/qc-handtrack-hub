# Chart

Stack: React 19 + Vite 7 + Tailwind CSS v4 + framer-motion + lucide-react
Platforms: web (desktop kiosk/laptop + mobile touch)
Visits: on

## Top tasks
1. Pick one of 3 hand-tracking games (Cyber Connect, Neon Hockey, Face Puzzle) and play with hands or mouse/touch.

## Users and context
Exhibition visitors at a webcam station (1–2 players) and desktop/touch visitors without a camera; EN/AR (RTL).

## Brand
- Color: Player-1 cyan `#00fff2`, Player-2 magenta `#ff00de` (lightened `#ff4d94` for text), hockey/puzzle yellow `#ffff00`, on `#050505` / `#0c0c10` opaque surfaces. Color encodes player identity.
- Type: Orbitron 700/900 (Latin display/HUD), Inter 400/600 (body), Cairo 600/700 (Arabic replaces Orbitron in RTL).
- Keep: Hero RGB-split glitch hover (aria-hidden clones), custom fine-pointer cyan ring cursor, static scanlines, cyan/yellow/magenta game identity accents, generated gradient puzzle image in camera-less mode, neon glow inside game canvas rendering.
- Style: none (Quantum Code Club exhibition brand, light Unslop treatment 2026-12-04)

## Accepted
- hover-scale on hero RGB-split glitch clones (not a card); status-dot on CustomCursor pointer dot; slop-gradient on generated fallback puzzle bitmap; glow-shadow on FacePuzzle canvas cursor.

## Off limits
- Game rules, scoring/XP formulas, gesture classification thresholds, MediaPipe pipeline, and bilingual question bank: functional behavior must not change during UI treatment.
