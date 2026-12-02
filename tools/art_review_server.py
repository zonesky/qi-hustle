#!/usr/bin/env python3
"""Zero-dependency local Art Review Gallery for Qi Hustle ($0).

Serves an interactive browser gallery scanning qa_output/, public/assets/, and raw_assets/
with background toggles (checkerboard, #F7EFE2 paper, #C89B6E wood, #4A3525 ink),
size toggles (48px mobile board, 128px, 256px, natural), and click-to-zoom lightbox.
"""

from __future__ import annotations

import argparse
import functools
import http.server
import json
import mimetypes
import socketserver
from pathlib import Path
from urllib.parse import unquote

try:
    from PIL import Image
except ImportError:
    Image = None

ROOT_DIR = Path(__file__).resolve().parent.parent
SCAN_DIRS = ("qa_output", "public/assets", "raw_assets")
IMAGE_EXTS = {".png", ".webp", ".jpg", ".jpeg", ".svg"}

HTML_PAGE = """<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Qi Hustle · 美術快速審查畫廊</title>
  <style>
    :root {
      --ink: #4A3525;
      --paper: #F7EFE2;
      --wood: #C89B6E;
      --gold: #F4B942;
      --red: #E85D4A;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      background: var(--paper);
      color: var(--ink);
    }
    header {
      position: sticky;
      top: 0;
      z-index: 20;
      background: #FFF8EE;
      border-bottom: 2px solid var(--ink);
      padding: 12px 18px;
      display: flex;
      flex-wrap: wrap;
      gap: 10px 16px;
      align-items: center;
      justify-content: space-between;
    }
    h1 { margin: 0; font-size: 16px; font-weight: 900; }
    .controls { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .group { display: flex; gap: 4px; align-items: center; background: var(--paper); padding: 4px; border-radius: 10px; border: 1.5px solid var(--ink); }
    .group-label { font-size: 11px; font-weight: 800; padding: 0 6px; opacity: 0.8; }
    button {
      cursor: pointer;
      border: 1.5px solid var(--ink);
      background: #FFF8EE;
      color: var(--ink);
      border-radius: 7px;
      padding: 4px 10px;
      font-size: 12px;
      font-weight: 700;
    }
    button.active { background: var(--gold); }
    button.refresh { background: var(--red); color: #FFF8EE; }
    main { padding: 18px; max-width: 1400px; margin: 0 auto; }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 14px;
    }
    .card {
      background: #FFF8EE;
      border: 2px solid var(--ink);
      border-radius: 14px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      box-shadow: 0 3px 0 var(--ink);
    }
    .card-head {
      background: var(--ink);
      color: #FFF8EE;
      padding: 6px 10px;
      font-size: 11px;
      font-weight: 800;
      display: flex;
      justify-content: space-between;
      gap: 6px;
    }
    .card-head span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .stage {
      height: 200px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 10px;
      cursor: zoom-in;
      overflow: hidden;
    }
    .bg-checker {
      background-color: #eee;
      background-image:
        linear-gradient(45deg, #ccc 25%, transparent 25%),
        linear-gradient(-45deg, #ccc 25%, transparent 25%),
        linear-gradient(45deg, transparent 75%, #ccc 75%),
        linear-gradient(-45deg, transparent 75%, #ccc 75%);
      background-size: 16px 16px;
      background-position: 0 0, 0 8px, 8px -8px, -8px 0;
    }
    .bg-paper { background: #F7EFE2; }
    .bg-wood { background: #C89B6E; }
    .bg-ink { background: #4A3525; }
    .stage img { object-fit: contain; image-rendering: auto; }
    .size-48 img { width: 48px; height: 48px; }
    .size-128 img { width: 128px; height: 128px; }
    .size-256 img { max-width: 100%; max-height: 180px; }
    .size-natural img { max-width: 100%; max-height: 180px; }
    .meta {
      padding: 8px 10px;
      font-size: 11px;
      border-top: 1.5px solid #C89B6E;
      display: flex;
      justify-content: space-between;
      gap: 6px;
    }
    .meta code { font-size: 10px; opacity: 0.85; word-break: break-all; }
    #lightbox {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 100;
      background: rgba(74, 53, 37, 0.88);
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    #lightbox.open { display: flex; }
    #lightbox-box {
      background: #FFF8EE;
      border: 3px solid var(--ink);
      border-radius: 16px;
      max-width: 92vw;
      max-height: 92vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    #lightbox-img-wrap {
      padding: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: auto;
      max-height: 78vh;
    }
    #lightbox-img-wrap img { max-width: 85vw; max-height: 72vh; object-fit: contain; }
    #lightbox-caption {
      padding: 10px 16px;
      border-top: 2px solid var(--ink);
      font-size: 12px;
      font-weight: 700;
      display: flex;
      justify-content: space-between;
      gap: 16px;
    }
  </style>
</head>
<body>
  <header>
    <h1>🍵 Qi Hustle · 美術快速審查畫廊</h1>
    <div class="controls">
      <div class="group" id="dir-filters">
        <span class="group-label">目錄</span>
        <button data-dir="all" class="active">全部</button>
        <button data-dir="qa_output">qa_output</button>
        <button data-dir="public/assets">public/assets</button>
        <button data-dir="raw_assets">raw_assets</button>
      </div>
      <div class="group" id="bg-filters">
        <span class="group-label">底色</span>
        <button data-bg="bg-checker" class="active">透明棋盤格</button>
        <button data-bg="bg-paper">宣紙 #F7EFE2</button>
        <button data-bg="bg-wood">原木 #C89B6E</button>
        <button data-bg="bg-ink">深墨 #4A3525</button>
      </div>
      <div class="group" id="size-filters">
        <span class="group-label">尺寸</span>
        <button data-size="size-48">48px 手機</button>
        <button data-size="size-128">128px</button>
        <button data-size="size-256" class="active">256px</button>
      </div>
      <button class="refresh" id="btn-refresh">↻ 重新整理清單</button>
    </div>
  </header>
  <main>
    <div id="summary" style="margin-bottom: 12px; font-size: 12px; font-weight: 700;"></div>
    <div class="grid" id="grid"></div>
  </main>
  <div id="lightbox">
    <div id="lightbox-box">
      <div id="lightbox-img-wrap" class="bg-checker"><img id="lightbox-img" src="" alt="" /></div>
      <div id="lightbox-caption">
        <span id="lightbox-path"></span>
        <span id="lightbox-info"></span>
      </div>
    </div>
  </div>
  <script>
    let items = [];
    let currentDir = 'all';
    let currentBg = 'bg-checker';
    let currentSize = 'size-256';

    async function loadImages() {
      const res = await fetch('/api/images');
      items = await res.json();
      render();
    }

    function render() {
      const filtered = currentDir === 'all' ? items : items.filter(i => i.group === currentDir);
      document.getElementById('summary').textContent = `顯示 ${filtered.length} / ${items.length} 張圖片（點擊圖片可放大檢視）`;
      const grid = document.getElementById('grid');
      grid.innerHTML = '';
      for (const item of filtered) {
        const card = document.createElement('div');
        card.className = 'card';
        const dims = item.width && item.height ? `${item.width}×${item.height}` : 'SVG';
        card.innerHTML = `
          <div class="card-head">
            <span title="${item.relPath}">${item.name}</span>
            <span>${dims}</span>
          </div>
          <div class="stage ${currentBg} ${currentSize}">
            <img src="/files/${encodeURI(item.relPath)}?t=${item.mtime}" alt="${item.name}" loading="lazy" />
          </div>
          <div class="meta">
            <code>${item.relPath}</code>
            <span>${item.sizeKb} KB</span>
          </div>
        `;
        card.querySelector('.stage').addEventListener('click', () => openLightbox(item, dims));
        grid.appendChild(card);
      }
    }

    function openLightbox(item, dims) {
      const wrap = document.getElementById('lightbox-img-wrap');
      wrap.className = currentBg;
      document.getElementById('lightbox-img').src = `/files/${encodeURI(item.relPath)}?t=${item.mtime}`;
      document.getElementById('lightbox-path').textContent = item.relPath;
      document.getElementById('lightbox-info').textContent = `${dims} · ${item.sizeKb} KB（點擊背景關閉）`;
      document.getElementById('lightbox').classList.add('open');
    }

    document.getElementById('lightbox').addEventListener('click', (e) => {
      if (e.target.id === 'lightbox' || e.target.id === 'lightbox-caption') {
        document.getElementById('lightbox').classList.remove('open');
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') document.getElementById('lightbox').classList.remove('open');
    });

    function bindGroup(id, setter) {
      const el = document.getElementById(id);
      el.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        el.querySelectorAll('button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        setter(btn);
        render();
      });
    }

    bindGroup('dir-filters', (b) => { currentDir = b.dataset.dir; });
    bindGroup('bg-filters', (b) => { currentBg = b.dataset.bg; });
    bindGroup('size-filters', (b) => { currentSize = b.dataset.size; });
    document.getElementById('btn-refresh').addEventListener('click', loadImages);

    loadImages();
  </script>
</body>
</html>
"""


def scan_images() -> list[dict]:
    results: list[dict] = []
    for group in SCAN_DIRS:
        base = ROOT_DIR / group
        if not base.exists():
            continue
        for file_path in sorted(base.rglob("*")):
            if not file_path.is_file() or file_path.suffix.lower() not in IMAGE_EXTS:
                continue
            rel_path = file_path.relative_to(ROOT_DIR).as_posix()
            stat = file_path.stat()
            width = None
            height = None
            if Image is not None and file_path.suffix.lower() != ".svg":
                try:
                    with Image.open(file_path) as img:
                        width, height = img.size
                except OSError:
                    pass
            results.append(
                {
                    "group": group,
                    "name": file_path.name,
                    "relPath": rel_path,
                    "width": width,
                    "height": height,
                    "sizeKb": round(stat.st_size / 1024, 1),
                    "mtime": int(stat.st_mtime),
                }
            )
    return results


class GalleryHandler(http.server.BaseHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        return

    def do_GET(self) -> None:
        if self.path == "/" or self.path.startswith("/?"):
            body = HTML_PAGE.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if self.path == "/api/images":
            body = json.dumps(scan_images(), ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if self.path.startswith("/files/"):
            raw_rel = unquote(self.path[len("/files/"):].split("?", 1)[0])
            target = (ROOT_DIR / raw_rel).resolve()
            if not target.is_file() or ROOT_DIR not in target.parents:
                self.send_error(404)
                return
            if not any(raw_rel.startswith(g + "/") for g in SCAN_DIRS):
                self.send_error(403)
                return
            ctype, _ = mimetypes.guess_type(str(target))
            data = target.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", ctype or "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        self.send_error(404)


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True


def main() -> None:
    parser = argparse.ArgumentParser(description="Start Qi Hustle Art Review Gallery server.")
    parser.add_argument("--port", type=int, default=4180)
    args = parser.parse_args()

    with ReusableTCPServer(("127.0.0.1", args.port), functools.partial(GalleryHandler)) as httpd:
        print(f"ART_REVIEW_GALLERY_READY: http://127.0.0.1:{args.port}", flush=True)
        httpd.serve_forever()


if __name__ == "__main__":
    main()
