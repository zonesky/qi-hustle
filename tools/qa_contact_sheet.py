"""Generate QA contact sheets and 48x48 mobile icon readability previews."""

from __future__ import annotations

import argparse
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

BG_PAPER = "#F7EFE2"
BG_WOOD = "#C89B6E"
STROKE_INK = "#4A3525"
HEADER_TEXT = "#FFF8EE"


def load_font(size: int = 14) -> ImageFont.ImageFont:
    try:
        return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", size)
    except OSError:
        return ImageFont.load_default()


def render_grid_sheet(input_dir: Path, output_path: Path, cols: int, thumb_width: int) -> None:
    files = sorted(p for p in input_dir.iterdir() if p.is_file() and p.suffix.lower() == ".png")
    if not files:
        raise SystemExit(f"No PNG files found in {input_dir}")

    padding = 16
    header_h = 28
    border = 2
    font = load_font(13)

    thumbs: list[tuple[str, Image.Image]] = []
    max_thumb_h = 0
    for file_path in files:
        with Image.open(file_path) as img:
            rgb = img.convert("RGB")
            ratio = thumb_width / max(1, rgb.width)
            new_h = max(1, int(round(rgb.height * ratio)))
            resized = rgb.resize((thumb_width, new_h), Image.Resampling.LANCZOS)
            thumbs.append((file_path.stem, resized))
            max_thumb_h = max(max_thumb_h, new_h)

    rows = math.ceil(len(thumbs) / max(1, cols))
    cell_w = thumb_width + border * 2
    cell_h = header_h + max_thumb_h + border * 2
    sheet_w = padding * (cols + 1) + cell_w * cols
    sheet_h = padding * (rows + 1) + cell_h * rows

    canvas = Image.new("RGB", (sheet_w, sheet_h), BG_PAPER)
    draw = ImageDraw.Draw(canvas)

    for idx, (label, thumb) in enumerate(thumbs):
        r = idx // cols
        c = idx % cols
        x = padding + c * (cell_w + padding)
        y = padding + r * (cell_h + padding)

        draw.rectangle([x, y, x + cell_w - 1, y + cell_h - 1], fill=BG_PAPER, outline=STROKE_INK, width=border)
        draw.rectangle([x, y, x + cell_w - 1, y + header_h], fill=STROKE_INK)
        draw.text((x + 8, y + 6), label[:32], fill=HEADER_TEXT, font=font)
        canvas.paste(thumb, (x + border, y + header_h))

    output_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(output_path, format="PNG")
    print(f"CONTACT_SHEET_OK:{output_path}")


def render_icon48_sheet(input_dir: Path, output_path: Path, cols: int) -> None:
    files = sorted(
        p for p in input_dir.iterdir()
        if p.is_file() and p.suffix.lower() in {".png", ".webp"}
    )
    if not files:
        raise SystemExit(f"No PNG/WebP icon files found in {input_dir}")

    padding = 12
    tile_w = 124
    tile_h = 84
    font = load_font(11)
    rows = math.ceil(len(files) / max(1, cols))
    sheet_w = padding * (cols + 1) + tile_w * cols
    sheet_h = padding * (rows + 1) + tile_h * rows

    canvas = Image.new("RGB", (sheet_w, sheet_h), BG_PAPER)
    draw = ImageDraw.Draw(canvas)

    for idx, file_path in enumerate(files):
        r = idx // cols
        c = idx % cols
        x = padding + c * (tile_w + padding)
        y = padding + r * (tile_h + padding)

        draw.rectangle([x, y, x + tile_w - 1, y + tile_h - 1], fill=BG_PAPER, outline=STROKE_INK, width=2)
        draw.text((x + 6, y + 4), file_path.stem[:18], fill=STROKE_INK, font=font)

        # Left swatch: #F7EFE2, Right swatch: #C89B6E
        draw.rectangle([x + 6, y + 24, x + 58, y + 76], fill=BG_PAPER, outline=STROKE_INK, width=1)
        draw.rectangle([x + 64, y + 24, x + 116, y + 76], fill=BG_WOOD, outline=STROKE_INK, width=1)

        with Image.open(file_path) as raw:
            icon = raw.convert("RGBA").resize((48, 48), Image.Resampling.LANCZOS)
            canvas.paste(icon, (x + 8, y + 26), icon)
            canvas.paste(icon, (x + 66, y + 26), icon)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(output_path, format="PNG")
    print(f"ICON48_SHEET_OK:{output_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate QA contact sheets for qi-hustle.")
    parser.add_argument("--mode", choices=["grid", "icon48"], default="grid")
    parser.add_argument("--input-dir", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--cols", type=int, default=4)
    parser.add_argument("--thumb-width", type=int, default=270)
    args = parser.parse_args()

    if args.mode == "icon48":
        render_icon48_sheet(args.input_dir, args.output, args.cols)
    else:
        render_grid_sheet(args.input_dir, args.output, args.cols, args.thumb_width)


if __name__ == "__main__":
    main()
