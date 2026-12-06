---
name: qi-roguelike-balance
description: >-
  Tune qi-hustle roguelike economy, Joker synergies, spawn weights, and irregular board difficulty curves using data-driven configs and headless simulation. Use for [Balance] tasks, editing src/data/tuning.json or starters/jokers data, or running tools/balance_sim.ts.
---

# Qi Hustle Roguelike Balance Skill

Localized from `awesome-gamedev-agent-skills` (`roguelike` module) for `qi-hustle`.

## 1. Data-First Tuning Rule (`[Balance]`)
- Always tune via `src/data/tuning.json`, `src/data/starters.ts`, and Joker/Order data tables first. Do **not** rewrite `src/engine/*` mechanics during a `[Balance]` task unless a genuine `[Bug]` is proven.
- If a structural engine issue is discovered mid-tuning, log it in `PROGRESS.md` under Parked inbox instead of mixing `[Refactor]`/`[Feature]` into `[Balance]`.

## 2. Core Scoring & Economy Invariants
- **Scoring Formula**:
  `(基礎靈石 + Σ加法靈石) × (基礎倍率 + Σ加法倍率) × Π乘法倍率`
- **Joker Evaluation**: Left-to-right order (`JokerBar` supports drag-reordering), so positional Jokers (e.g., neighbors, multipliers) must preserve deterministic order.
- **Dual Economy Separation**: Keep single-run **營業業績** (order/day target quota) strictly separate from persistent/shop **手頭零用錢**.
- **Deterministic PRNG**: All spawn weights and random draws must route through `src/engine/prng.ts` (`Math.random()` is strictly forbidden).
- **Irregular `VOID` Boards**: Empty-cell bonuses, spawn availability, and `detectSoftlock()` must exclude `terrain === 'VOID'`.

## 3. Iterative Simulation Loop
Run after every parameter adjustment (`BypassSandbox: true`):
```bash
npx tsx tools/balance_sim.ts --runs=1000 --starter=all
```
- **Hard Acceptance Targets**:
  - Softlock rate: **`0.0%`** (non-negotiable).
  - Day 1–3 clear rate: **`> 90%`** across all starters.
- Inspect per-starter variance so no starter relies on lucky RNG spikes or hits dead turns at `stepsLeft === 0` (harvest grace must remain intact).
