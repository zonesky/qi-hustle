---
name: qi-game-feel-audio
description: >-
  Implement game feel ("juice"), micro-animations, and Howler.js audio feedback in qi-hustle while respecting FSM timing, prefers-reduced-motion, and mobile audio unlock rules. Use when working on [Polish] tasks, merge/combo animations, src/audio/*, or haptic/visual feedback.
---

# Qi Hustle Game Feel & Audio Skill

Localized from `awesome-gamedev-agent-skills` (`game-feel` + `audio` modules) for `qi-hustle`.

## 1. Stage Lock & Polish Budget
- Check `ART_GATE_STATUS.json` and `PROGRESS.md` before starting `[Polish]` work: during Graybox/exploration, defer non-blocking juice to `PROGRESS.md` Parked inbox.
- Maximum **1 visual polish pass** per milestone after inspecting `qa_output/playtest_contact_sheet.png`.

## 2. Game Feel Principles (Merge & Order Delivery)
- **Squash & Stretch / Anticipation**: Keep merge pop durations crisp (`120ms–220ms`, ease-out/back-out) so rapid player dragging never feels sluggish.
- **FSM Safety**: Animations during `RESOLVING_MERGE` must never drop or corrupt incoming pointer events; all external events queue into `pendingQueue` until returning to `IDLE`.
- **Accessibility (`prefers-reduced-motion`)**:
  - **NEVER** trigger full-screen flashes faster than `3 Hz`.
  - When `prefers-reduced-motion: reduce` is active, disable screen shake and replace multi-step motion tweens with subtle opacity/scale fades.

## 3. Howler.js Audio Redlines (`src/audio/*`)
- **First Gesture Unlock**: Unlock Web Audio / Howler `AudioContext` strictly on the first `pointerdown` event (never auto-play on mount).
- **Tab Visibility Mute**: Listen to `document.addEventListener('visibilitychange', ...)` and mute/pause audio when `document.hidden` is true, restoring cleanly on return.
- **Combo & Joker Escalation**: Dynamically scale `playbackRate` (`1.0 → 1.6`) across consecutive merges and left-to-right Joker triggers to build tactile momentum without needing extra audio files.
- **Zero-Cost Assets**: Process/trim SFX locally via `tools/audio_pipeline.py` (`pydub` + `ffmpeg` in `.venv`).
