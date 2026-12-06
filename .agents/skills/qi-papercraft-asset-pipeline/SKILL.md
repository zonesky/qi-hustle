---
name: qi-papercraft-asset-pipeline
description: >-
  Execute the v1.9 Papercraft asset generation, sprite-sheet slicing, chroma-key/rembg matting, and assetsManifest hot-swap workflow for qi-hustle. Use before generating, slicing, or integrating any visual asset, sprite sheet, UI skin, or diorama layer.
---

# Qi Hustle Papercraft Asset Pipeline

## Pre-Flight Gate Check
1. Read `ART_GATE_STATUS.json` first.
2. If `"batchUnlocked": false`:
   - **NEVER** batch-generate final characters, board tile grids, scene slices, or gacha accessories.
   - Only `/art-sandbox` Gate 1 exploration samples are permitted.
   - Main game views must fall back to greybox placeholders via `src/data/assetsManifest.ts`.

## Style Lock & Anti-Drift Rules
- Always align with `src/data/art_tokens.json` (`2.0.0-papercraft`) and `docs/03_ART_PAPERDOLL.md` (Section 6).
- **Primary style reference**: Use `raw_assets/explore/papercraft/A-teashop-afternoon.jpg` (or `raw_assets/golden_style_ref.png` once locked).
- **Forbidden references**: NEVER attach `paper-ui.jpg` or old gouache `golden_style_ref_gouache_v1.8.1.png` when generating characters, UI, or board assets (causes flat vector or smooth thick-line drift).
- Global stroke palette: `#4A3525` (never `#000000`).

## Generation & Slicing Workflow
1. **Image Generation**:
   - `gemini-image` MCP is Free Tier `limit: 0`; use the built-in free `image-generator` subagent (mind ~3h cooldown; do not spam retries).
   - Batch assets via `2×3` or `3×3` Sprite Sheets on a pure `#FF00FF` magenta background (saves >70% generation quota vs single-item calls).
2. **Slicing & Matting (`tools/asset_pipeline.py`)**:
   - Uses `#FF00FF` magenta key + `rembg` composite matting + despill + Union Bounding Box alignment (protects green tea herbs and Ahong's green apron).
   - **Papercraft `--no-outline` flag**: Pass `--no-outline` for papercraft assets so the pipeline preserves natural paper-cut edges and rim highlights instead of adding a 2px sticker outline.
   - Run `.venv/bin/python` with `BypassSandbox: true` when `rembg` loads `~/.rembg/models`.
3. **Manifest Registration (`src/data/assetsManifest.ts`)**:
   - Register each asset individually with `status: 'placeholder' | 'approved'`.
   - Runtime UI only renders `approved` assets and must gracefully fall back to greybox on load error.
