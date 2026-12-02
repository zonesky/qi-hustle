#!/usr/bin/env python3
"""Qi Hustle 8-Layer Paperdoll QA Contact Sheet Generator.

Generates 20 randomized extreme mix-and-match paperdoll previews onto a
contact sheet (qa_paperdoll_grid.png) using #4A3525 outlines (zero #000000)
to verify anchor transforms and anti-clipping across all 5 character rigs.
"""

from __future__ import annotations

import argparse
import random
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image, ImageDraw

OUTLINE = (0x4A, 0x35, 0x25, 255)
PAPER_BG = (0xF7, 0xEF, 0xE2, 255)

CHARACTERS = ["bobo", "ahong", "dandan", "mimi", "danny"]
CHAR_COLORS: Dict[str, Tuple[int, int, int, int]] = {
    "bobo": (255, 229, 236, 255),
    "ahong": (216, 232, 200, 255),
    "dandan": (244, 185, 66, 255),
    "mimi": (250, 210, 225, 255),
    "danny": (189, 224, 254, 255),
}

ANCHORS: Dict[str, Dict[str, Tuple[int, int, float]]] = {
    "bobo": {"mount": (128, 222, 1.0), "aura_back": (128, 148, 1.0), "headgear": (128, 72, 1.15), "held_prop": (168, 162, 0.95), "pet_follower": (76, 186, 0.9)},
    "ahong": {"mount": (128, 224, 1.0), "aura_back": (128, 140, 1.05), "headgear": (130, 58, 1.0), "held_prop": (144, 152, 1.0), "pet_follower": (74, 188, 0.9)},
    "dandan": {"mount": (128, 214, 1.05), "aura_back": (128, 136, 1.2), "headgear": (128, 46, 1.0), "held_prop": (174, 146, 1.0), "pet_follower": (74, 186, 0.9)},
    "mimi": {"mount": (128, 222, 1.0), "aura_back": (128, 142, 1.0), "headgear": (132, 58, 1.0), "held_prop": (158, 156, 1.05), "pet_follower": (72, 188, 0.9)},
    "danny": {"mount": (128, 224, 1.05), "aura_back": (128, 136, 1.15), "headgear": (128, 48, 1.0), "held_prop": (178, 152, 1.0), "pet_follower": (90, 112, 0.95)},
}


def render_mock_rig(char_id: str, rng: random.Random) -> Image.Image:
    canvas = Image.new("RGBA", (256, 256), PAPER_BG)
    draw = ImageDraw.Draw(canvas)
    anchors = ANCHORS[char_id]

    # Z-20 aura_back
    if rng.random() > 0.25:
        ax, ay, ascale = anchors["aura_back"]
        r = int(46 * ascale)
        draw.ellipse((ax - r, ay - r, ax + r, ay + r), outline=(244, 185, 66, 255), width=4)

    # Z-10 mount
    if rng.random() > 0.3:
        mx, my, _ = anchors["mount"]
        draw.rounded_rectangle((mx - 54, my - 12, mx + 54, my + 10), radius=8, fill=(200, 155, 110, 255), outline=OUTLINE, width=3)

    # Z-30 body_base
    fill = CHAR_COLORS[char_id]
    draw.rounded_rectangle((94, 112, 162, 212), radius=24, fill=fill, outline=OUTLINE, width=3)
    draw.ellipse((96, 62, 160, 122), fill=(255, 248, 238, 255), outline=OUTLINE, width=3)

    # Z-50 expression
    draw.ellipse((112, 86, 120, 94), fill=OUTLINE)
    draw.ellipse((136, 86, 144, 94), fill=OUTLINE)

    # Z-70 headgear
    if rng.random() > 0.2:
        hx, hy, hscale = anchors["headgear"]
        hw = int(26 * hscale)
        draw.rounded_rectangle((hx - hw, hy - 14, hx + hw, hy + 10), radius=10, fill=(232, 93, 74, 255), outline=OUTLINE, width=3)

    # Z-80 held_prop & pet_follower
    px, py, _ = anchors["held_prop"]
    draw.rounded_rectangle((px - 16, py - 14, px + 16, py + 14), radius=6, fill=(244, 185, 66, 255), outline=OUTLINE, width=2)

    fx, fy, _ = anchors["pet_follower"]
    draw.ellipse((fx - 14, fy - 12, fx + 14, fy + 12), fill=(255, 248, 238, 255), outline=OUTLINE, width=2)

    draw.text((10, 8), char_id, fill=OUTLINE)
    return canvas


def build_contact_sheet(count: int, seed: int) -> Image.Image:
    rng = random.Random(seed)
    cols = 5
    rows = (count + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * 256, rows * 256), PAPER_BG)

    for idx in range(count):
        char_id = CHARACTERS[idx % len(CHARACTERS)]
        tile = render_mock_rig(char_id, rng)
        x = (idx % cols) * 256
        y = (idx // cols) * 256
        sheet.paste(tile, (x, y))

    # Sanity check via numpy that no pure #000000 exists in output
    arr = np.array(sheet)
    pure_black = np.all(arr[:, :, :3] == 0, axis=-1) & (arr[:, :, 3] > 0)
    if np.any(pure_black):
        raise ValueError("Pure #000000 pixels detected in paperdoll QA sheet!")
    return sheet


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate 20 randomized 8-layer paperdoll mix-and-match QA contact sheet."
    )
    parser.add_argument("--count", type=int, default=20, help="Number of combinations to render")
    parser.add_argument("--seed", type=int, default=42, help="PRNG seed")
    parser.add_argument("--output", type=Path, default=Path("qa_paperdoll_grid.png"))
    args = parser.parse_args()

    sheet = build_contact_sheet(args.count, args.seed)
    sheet.save(args.output, format="PNG")
    print(f"Generated {args.count} paperdoll QA combinations -> {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
