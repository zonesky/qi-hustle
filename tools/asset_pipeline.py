#!/usr/bin/env python3
"""Qi Hustle ($0) Asset Post-Processing Pipeline.

Slices sprite sheets on #FF00FF chroma-key magenta (or legacy #00FF00 green),
removes background via rembg + chroma despill, applies warm xuan-paper LUT,
adds a 2px #4A3525 sticker outline, aligns all cells via Union Bounding Box,
and exports uniform WebP assets.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Literal, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUTLINE_RGB: Tuple[int, int, int] = (0x4A, 0x35, 0x25)
KeyColor = Literal["magenta", "green", "none"]
AlignMode = Literal["center", "bottom-center"]


def check_art_gate(gate_file: Path, allow_batch: bool) -> bool:
    if allow_batch:
        return True
    if not gate_file.exists():
        return False
    data = json.loads(gate_file.read_text(encoding="utf-8"))
    return bool(data.get("batchUnlocked", False))


def despill_chroma_magenta(rgba: np.ndarray, threshold: int = 45) -> np.ndarray:
    """Suppress #FF00FF magenta spill and clear magenta backdrop while preserving greens & whites."""
    arr = rgba.copy()
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    a = arr[:, :, 3]

    magenta_excess = np.minimum(r, b) - g
    mask = magenta_excess > threshold
    a[mask] = 0

    edge = (magenta_excess > 10) & (~mask)
    arr[edge, 0] = np.clip(g[edge] + 10, 0, 255).astype(np.uint8)
    arr[edge, 2] = np.clip(g[edge] + 10, 0, 255).astype(np.uint8)
    arr[:, :, 3] = a
    return arr


def despill_chroma_green(rgba: np.ndarray, threshold: int = 45) -> np.ndarray:
    """Suppress #00FF00 green spill and clean pure green backdrop pixels (legacy)."""
    arr = rgba.copy()
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    a = arr[:, :, 3]

    green_excess = g - np.maximum(r, b)
    mask = green_excess > threshold
    a[mask] = 0

    edge = (green_excess > 10) & (~mask)
    arr[edge, 1] = np.clip(np.maximum(r[edge], b[edge]), 0, 255).astype(np.uint8)
    arr[:, :, 3] = a
    return arr


def apply_warm_lut(img: Image.Image) -> Image.Image:
    """Apply subtle warm xuan-paper tint (+R, neutral G, -B)."""
    arr = np.array(img, dtype=np.float32)
    arr[:, :, 0] = np.clip(arr[:, :, 0] * 1.04 + 4.0, 0, 255)
    arr[:, :, 1] = np.clip(arr[:, :, 1] * 1.01 + 2.0, 0, 255)
    arr[:, :, 2] = np.clip(arr[:, :, 2] * 0.94, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), mode="RGBA")


def add_sticker_outline(img: Image.Image, radius_px: int = 2) -> Image.Image:
    """Dilate alpha channel and composite a #4A3525 hand-drawn outline."""
    alpha = img.split()[3]
    dilated = alpha.filter(ImageFilter.MaxFilter(radius_px * 2 + 1))
    outline_layer = Image.new("RGBA", img.size, (*OUTLINE_RGB, 0))
    outline_layer.putalpha(dilated)
    return Image.alpha_composite(outline_layer, img)


def extract_foreground_cell(
    cell: Image.Image,
    key_color: KeyColor,
    use_rembg: bool,
    add_outline: bool = True,
) -> Image.Image:
    rgba = cell.convert("RGBA")
    if key_color == "magenta":
        rgba = Image.fromarray(despill_chroma_magenta(np.array(rgba)), mode="RGBA")
    elif key_color == "green":
        rgba = Image.fromarray(despill_chroma_green(np.array(rgba)), mode="RGBA")

    if use_rembg:
        from rembg import remove  # Lazy import so --help / --self-test work fast

        rgba = remove(rgba)
        if key_color == "magenta":
            rgba = Image.fromarray(despill_chroma_magenta(np.array(rgba)), mode="RGBA")
        elif key_color == "green":
            rgba = Image.fromarray(despill_chroma_green(np.array(rgba)), mode="RGBA")

    warmed = apply_warm_lut(rgba)
    if not add_outline:
        return warmed
    return add_sticker_outline(warmed, radius_px=2)


def align_and_pack_cells(
    processed_cells: list[Image.Image],
    size: int,
    align: AlignMode = "center",
    union_bbox: bool = True,
) -> list[Image.Image]:
    if not processed_cells:
        return []

    shared_box: Tuple[int, int, int, int] | None = None
    if union_bbox:
        boxes = [img.getbbox() for img in processed_cells]
        valid = [b for b in boxes if b is not None]
        if valid:
            shared_box = (
                min(b[0] for b in valid),
                min(b[1] for b in valid),
                max(b[2] for b in valid),
                max(b[3] for b in valid),
            )

    inner = max(16, int(size * 0.8))
    packed: list[Image.Image] = []
    for img in processed_cells:
        box = shared_box if shared_box is not None else img.getbbox()
        cropped = img.crop(box) if box is not None else img.copy()
        cropped.thumbnail((inner, inner), Image.Resampling.LANCZOS)

        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        x = (size - cropped.width) // 2
        if align == "bottom-center":
            margin_bottom = max(2, (size - inner) // 2)
            y = max(0, size - margin_bottom - cropped.height)
        else:
            y = (size - cropped.height) // 2
        canvas.paste(cropped, (x, y), cropped)
        packed.append(canvas)

    return packed


def slice_grid(image: Image.Image, rows: int, cols: int) -> list[Image.Image]:
    w, h = image.size
    cw, ch = w // cols, h // rows
    cells: list[Image.Image] = []
    for r in range(rows):
        for c in range(cols):
            box = (c * cw, r * ch, (c + 1) * cw, (r + 1) * ch)
            cells.append(image.crop(box))
    return cells


def run_self_test() -> int:
    """Verify #FF00FF magenta keying preserves green tea & white mochi with Union BBox alignment."""
    sheet = Image.new("RGBA", (256, 128), (255, 0, 255, 255))
    draw = ImageDraw.Draw(sheet)
    # Cell 1: Green tea leaf (#3E9B4F)
    draw.ellipse([28, 28, 100, 100], fill=(0x3E, 0x9B, 0x4F, 255))
    # Cell 2: White mochi Bobo (#FFF8EE)
    draw.ellipse([152, 24, 232, 104], fill=(0xFF, 0xF8, 0xEE, 255))

    cells = slice_grid(sheet, rows=1, cols=2)
    processed = [extract_foreground_cell(c, key_color="magenta", use_rembg=False) for c in cells]
    packed = align_and_pack_cells(processed, size=128, align="center", union_bbox=True)

    assert len(packed) == 2
    for img in packed:
        assert img.size == (128, 128)
        assert img.getpixel((0, 0))[3] == 0, "Corner must be transparent"

    green_center = packed[0].getpixel((64, 64))
    assert green_center[3] == 255, "Green leaf center must stay opaque"
    assert green_center[1] > green_center[0], "Green leaf must preserve green channel"

    white_center = packed[1].getpixel((64, 64))
    assert white_center[3] == 255, "White mochi center must stay opaque"
    assert white_center[0] > 220 and white_center[1] > 220, "White mochi must remain bright"

    outlined_bbox = processed[0].getbbox()
    no_outline_cell = extract_foreground_cell(
        cells[0], key_color="magenta", use_rembg=False, add_outline=False
    )
    no_outline_bbox = no_outline_cell.getbbox()
    assert outlined_bbox is not None and no_outline_bbox is not None
    assert (no_outline_bbox[2] - no_outline_bbox[0]) < (outlined_bbox[2] - outlined_bbox[0]), (
        "--no-outline must produce a smaller bounding box than outlined"
    )
    assert (no_outline_bbox[3] - no_outline_bbox[1]) < (outlined_bbox[3] - outlined_bbox[1]), (
        "--no-outline must produce a smaller height than outlined"
    )
    assert no_outline_cell.getpixel((0, 0))[3] == 0, "Corner must remain transparent without outline"

    print("ASSET_PIPELINE_SELF_TEST_OK")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Qi Hustle chroma-key (#FF00FF) asset pipeline -> aligned WebP with #4A3525 outline."
    )
    parser.add_argument("--input", type=Path, help="Input sprite sheet image")
    parser.add_argument("--output-dir", type=Path, default=Path("public/assets/items"))
    parser.add_argument("--prefix", type=str, default="item")
    parser.add_argument("--rows", type=int, default=3)
    parser.add_argument("--cols", type=int, default=3)
    parser.add_argument("--size", type=int, default=128)
    parser.add_argument("--key-color", choices=["magenta", "green", "none"], default="magenta")
    parser.add_argument("--align", choices=["center", "bottom-center"], default="center")
    parser.add_argument("--no-union-bbox", action="store_true", help="Crop each cell independently")
    parser.add_argument("--no-rembg", action="store_true", help="Use chroma-key only without rembg")
    parser.add_argument(
        "--no-outline",
        action="store_true",
        help="Skip adding 2px #4A3525 sticker outline (for papercraft assets)",
    )
    parser.add_argument("--gate-file", type=Path, default=Path("ART_GATE_STATUS.json"))
    parser.add_argument("--force", action="store_true", help="Bypass ART_GATE_STATUS batchUnlocked check")
    parser.add_argument("--self-test", action="store_true", help="Run synthetic magenta/green/white self-test")
    args = parser.parse_args()

    if args.self_test:
        return run_self_test()

    if not args.input:
        parser.print_help()
        return 0

    if not check_art_gate(args.gate_file, args.force):
        raise SystemExit(
            f"Blocked by {args.gate_file}: batchUnlocked is false. Pass --force only for Gate 1 sandbox tests."
        )

    src = Image.open(args.input).convert("RGBA")
    raw_cells = slice_grid(src, args.rows, args.cols)
    processed = [
        extract_foreground_cell(
            c,
            key_color=args.key_color,
            use_rembg=not args.no_rembg,
            add_outline=not args.no_outline,
        )
        for c in raw_cells
    ]
    packed = align_and_pack_cells(
        processed,
        size=args.size,
        align=args.align,
        union_bbox=not args.no_union_bbox,
    )

    args.output_dir.mkdir(parents=True, exist_ok=True)
    for idx, out_img in enumerate(packed, start=1):
        out_path = args.output_dir / f"{args.prefix}_{idx}.webp"
        out_img.save(out_path, format="WEBP", quality=90)
        print(f"Saved {out_path}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
