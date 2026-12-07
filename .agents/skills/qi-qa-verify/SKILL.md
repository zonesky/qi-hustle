---
name: qi-qa-verify
description: >-
  Run the full Definition of Done verification suite for qi-hustle, including UI design system static audit, TypeScript build, headless balance simulation, Python asset pipeline self-tests, and headless Playwright dual-viewport playtesting. Use whenever completing a milestone, verifying code changes, or preparing a branch for review.
---

# Qi Hustle DoD Verification Runbook

## Environment & Sandbox Rules
- `node`, `npm`, and `npx` live outside the default sandbox; run them with `BypassSandbox: true`.
- `.venv/bin/python` asset checks using `rembg` read `~/.rembg/models`; run with `BypassSandbox: true` if `rembg` model lookup is triggered.

## Verification Steps (Run Relevant Gates)

1. **UI/HUD Static Design System Audit**
   ```bash
   npm run qa:ui
   ```
   - Must pass with zero `< 12px` micro-fonts (`text-[9px]`/`[10px]`/`[11px]`), zero `#000000`, and zero forbidden fonts (`Zen Maru Gothic`, `Sono`).

2. **TypeScript & Vite Production Build**
   ```bash
   npm run build
   ```
   - Must complete with zero TypeScript or bundler errors.

3. **Headless Balance & Softlock Simulation** (Required for engine/data/balance changes)
   ```bash
   npx tsx tools/balance_sim.ts --runs=1000 --starter=all
   ```
   - Softlock rate must be `0.0%`.
   - Day 1–3 clear rate must be `> 90%`.

4. **Python Asset Toolchain Self-Test** (Required for `tools/*_pipeline.py` or asset changes)
   ```bash
   .venv/bin/python -c "import PIL, numpy, rembg, pydub; print('ASSET_TOOLS_OK')"
   .venv/bin/python tools/asset_pipeline.py --self-test
   ```
   - Must print `ASSET_TOOLS_OK` and `ASSET_PIPELINE_SELF_TEST_OK`.

5. **Headless Browser Dual-Viewport Playtest** (Required for UI/FSM/PixiJS changes)
   ```bash
   npm run qa:playtest
   ```
   - Verifies `390×844`, `1280×800`, and `800×600` viewports with zero `console.error` / `pageerror`, `window.__qiGame.runSelfTests()` passing, reload atomic snapshot restoration, and runtime UI Design Audit (`scrollWidth <= innerWidth + 1`).
   - Inspect `qa_output/playtest_contact_sheet.png` via `read_file` to verify visual layout.
   - If visual issues are found, apply **at most 1 polish pass** per milestone and re-run `npm run qa:playtest`.

6. **Debug Jump Registry & Reachability** (Required when adding a new phase, mode, modal, or verifiable section)
   - Verify the new section is registered in `src/components/debug/debugJumpRegistry.ts` (`DEBUG_JUMP_TARGETS`) and handled by `debugJumpSection` in `src/store/slices/debugSlice.ts`.
   - Confirm `window.__qiGame.runSelfTests()` passes `debug_jump_registry_valid`, and that the section is reachable via `DebugDrawer`, `window.__qiGame.sendAction('jumpSection', '<id>')`, and `?debug=1&jump=<id>`.

## Automation vs Human Sign-Off Boundary
- Automated QA validates logic, console cleanliness, snapshot persistence, and layout bounds only.
- Touch feel, audio taste, and art aesthetics still require explicit human sign-off.
