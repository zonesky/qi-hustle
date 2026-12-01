# PREFLIGHT_SETUP.md — 《煉氣打工仔：巷口靈茶舖》（qi-hustle）環境準備與開工手冊

本文件供**使用者**與 **AGY（Antigravity）** 在啟動 Phase 1 開發前進行環境健檢、套件安裝與 MCP 掛載。

---

## 1. 系統底層工具前置檢查（使用者執行）

在 `qi-hustle/` 根目錄執行以下指令確認底層環境就緒：

```bash
node -v && npm -v && git --version && python3 --version && ffmpeg -version
```

| 工具 | 最低要求 | 缺少時的補齊方式（Ubuntu / Debian 環境範例） |
| :--- | :--- | :--- |
| **Node.js / npm** | `v20+ LTS` | 透過 `nvm install --lts` 安裝 |
| **Git** | 最新版 | `sudo apt update && sudo apt install -y git` |
| **Python 3** | `3.10 ～ 3.12`（避開 3.13 防 `rembg` 相容問題） | `sudo apt install -y python3 python3-venv python3-pip` |
| **FFmpeg** | 最新版 | `sudo apt install -y ffmpeg` |

---

## 2. 推薦 AGY MCP 設定（`mcp_config.json` 參考）

為避免 PixiJS v8 語法寫錯與手動截圖驗收浪費 Token，建議在 AGY 設定檔掛載 **Context7**（官方文件檢索）與 **Playwright**（自動開啟 `390×844` 手機視口驗收）：

```json
{
  "mcpServers": {
    "context7": {
      "command": "npx",
      "args": ["-y", "@upstash/context7-mcp@latest"]
    },
    "playwright": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest"]
    }
  }
}
```

---

## 3. 給 AGY 的兩階段啟動指令（依序貼上）

### 階段 A：環境初始化指令（建置骨架與免費套件）
```text
請先讀取 MASTER_PLAN.md 與 AGENTS.md，執行 qi-hustle 專案的「環境初始化」：
1. 建立 Vite + React + TypeScript + Tailwind CSS 專案骨架（專案名 qi-hustle）。
2. 安裝執行期套件：pixi.js (v8)、zustand、framer-motion、howler、lucide-react。
3. 安裝開發期套件：@types/howler、tsx。
4. 建立 Python 虛擬環境 `.venv`，建立 tools/requirements.txt（pillow, numpy, rembg, pydub）並安裝至 `.venv`。
5. 確認根目錄存在 ART_GATE_STATUS.json（{"batchUnlocked": false}）並建立 MASTER_PLAN.md 2.3 節定義的空目錄結構。
完成後執行 `npm run build` 與 `.venv/bin/python -c "import PIL, numpy, rembg, pydub; print('ASSET_TOOLS_OK')"` 並回報結果。
```

### 階段 B：Phase 1 灰盒開發啟動指令（Swarm 平行實作）
```text
環境初始化已完成。請以 Swarm Orchestrator 身分，嚴格遵守 AGENTS.md 與 MASTER_PLAN.md（v1.8.1）啟動 qi-hustle Phase 1 MVP 開發：

【執行順序】
- Step 1（契約鎖定）：指派 **Agent A** 優先完成 `src/types/*` 全部強型別契約，以及 Phase 1 所需之 `src/data/*`（含不規則 ASCII 地圖、2 條產線、3 個黑暗料理、10 個鎮店之寶、5 人含性別人設與 Day 1～3 劇本 JSON、assetsManifest.ts 灰盒預設）。
- Step 2（Swarm 平行開發，待 Step 1 完成後啟動，嚴格遵守 File Ownership）：
  - **Agent B**：實作 `src/engine/*`（可序列化 prng、VOID 遮罩盤面、防死局、雙軌計分、動態訂單與 PRD）及 `tools/balance_sim.ts`，跑出 1000 局驗收報表確認死局率 0.0%。
  - **Agent C**：實作 `src/store/useGameStore.ts`（9 狀態 FSM + pendingQueue + IDLE 原子快照）與手機 9:16 灰盒介面（自適應木磚盤面、No-Hover 單擊檢視與 60fps 拖曳、Joker 左右排序與 180ms 跳分、FTUE、`?debug=1` 除錯抽屜）。
  - **Agent D**：實作 PixiJS v8 灰盒茶寮與 8 層紙娃娃容器、`src/audio/audioManager.ts` 與 `synthSfx.ts`（動態升調）、`tools/asset_pipeline.py` / `paperdoll_qa.py`，以及 `/art-sandbox` Gate 1 樣板間路由。
- Step 3（整合驗收）：執行 `npm run build` 與 `npx tsx tools/balance_sim.ts --runs=1000 --starter=all`，回報驗收結果與本機預覽路徑，等待人工於手機端進行手感與 `/art-sandbox` Gate 1 簽核。
```

---

## 4. 手機實機測試指令（Phase 1 完成後）

```bash
npm run dev -- --host
```
* **主玩法與除錯測試**：手機瀏覽器開啟 `http://<電腦區網IP>:5173/?debug=1`
* **Gate 1 美術風格簽核**：手機瀏覽器開啟 `http://<電腦區網IP>:5173/art-sandbox`