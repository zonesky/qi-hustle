---
name: qi-pixijs-diorama
description: >-
  Build, debug, and optimize PixiJS v8 diorama scenes and layered rendering in qi-hustle. Use when editing src/components/diorama/*, managing PixiJS v8 async init/destroy lifecycles, Y-sorting customer standees against furniture, or locking dual-layout canvas aspect ratios.
---

# Qi Hustle PixiJS v8 Diorama Skill

Localized from `awesome-gamedev-agent-skills` (PixiJS v8 module) for `qi-hustle`.

## 1. PixiJS v8 Async Lifecycle & React Cleanup
- PixiJS v8 requires asynchronous initialization:
  ```ts
  const app = new Application();
  await app.init({
    resizeTo: containerEl, // or fixed logical resolution scaled by CSS aspect-ratio
    backgroundAlpha: 0,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
  });
  ```
- Guard against React StrictMode double-mount race conditions with an `isCancelled` flag before `containerEl.appendChild(app.canvas)` after `await app.init(...)`.
- On unmount, always clean up GPU textures and WebGL context:
  ```ts
  app.destroy(true, { children: true, texture: true });
  ```

## 2. Dual-Layout Aspect Ratio & Non-Blocking First Frame
- **Mobile (`< 1024px`)**: Top diorama strip inside 9:16 single column.
- **Desktop (`>= 1024px`)**: Aspect-locked diorama inside the left 42% theater column (`max-w-[1360px]`).
- Lock canvas aspect ratio via CSS container (`aspect-[...]` / `object-contain`) so resizing never stretches sprites.
- Never block first frame waiting for remote/heavy textures; render safe greybox/base layer immediately and swap when `Assets.load` resolves.

## 3. Diorama Layering & Y-Sorting (`sortableChildren`)
- Enable `stage.sortableChildren = true` on the diorama layer container.
- Assign `sprite.zIndex` from the ground-contact Y coordinate (feet base) so customer standees sort cleanly behind/in front of foreground furniture.
- **Known physical collision zones** (from `PROGRESS.md`): avoid placing customer standee anchors over the foreground red plastic stool (`52%–64% X`) or alchemy stove (`40%–53% X`) unless explicitly behind them in Y-order.
- Keep Pure Ambiance in the diorama (no floating speech bubbles blocking the scene).

## 4. Typography & Palette Lock (If Rendering Pixi Text)
- Font family must be `'Noto Sans TC'` (never `Zen Maru Gothic`, `Sono`, or system fallback without Noto Sans TC).
- Stroke / outline color must use `#4A3525` (never `#000000`).
