# tools/AGENTS.md — 資產管線、數值模擬與自動化 QA 規範

本目錄規則適用 `tools/*`（`balance_sim.ts` 由 Agent B 維護；其餘 `*_pipeline.py`、`*_qa.py`、`playtest_qa.ts`、`ui_audit.ts` 由 Agent D 維護）。相關 SOP 請載入 `qi-papercraft-asset-pipeline` 與 `qi-qa-verify` skills。

## 強制規範與環境備忘

1. **$0 本機開源工具鏈**
   - Python 後處理腳本限用本機 `.venv` 開源套件（`pillow`, `numpy`, `rembg`, `pydub`, `ffmpeg`）。
   - 執行 `rembg` 需讀取 `~/.rembg/models`，而 `node` / `npm` / `npx` 位於預設沙盒外，執行這類指令時須使用 `BypassSandbox: true`。

2. **Art Gate 與紙雕產圖紅線**
   - 執行任何批次生圖／切圖前**必須先讀取 `ART_GATE_STATUS.json`**；`batchUnlocked: false` 時嚴禁批次產出正式圖（僅限 `/art-sandbox` Gate 1 最小樣板）。
   - AI 生圖鎖死 `src/data/art_tokens.json`（`2.0.0-papercraft`），採 **`#FF00FF` 純洋紅鍵值 ＋ `rembg` 複合去背 ＋ Union Bounding Box 對齊**（保護茶飲草藥與阿宏綠圍裙）。
   - 批次補圖優先使用 `2×3` / `3×3` Sprite Sheet 精靈表搭配 `tools/asset_pipeline.py` 自動切圖去背，禁止逐張單獨呼叫生圖。
   - Papercraft 正式貼圖切圖須傳入 `--no-outline`（保留紙雕自身細切邊與受光亮邊，避免疊加 2px 粗貼紙外框）。
   - `gemini-image` MCP 目前為 Free Tier `limit: 0`；生圖請改用內建免費 `image-generator` subagent（留意約 3 小時冷卻窗，勿無效連刷）。

3. **自動化 QA 與人工驗收分離**
   - `npm run qa:playtest` 與 `tools/balance_sim.ts` 僅驗證程式邏輯、零 Console/Page Error、快照還原與雙視口版面無破版。
   - **真實觸控手感、音效聽感與美術美感仍須人工把關**，產出 `qa_output/playtest_contact_sheet.png` 後必須實際檢視。
