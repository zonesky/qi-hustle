# AGENTS.md — 《煉氣打工仔：巷口靈茶舖》（Qi Hustle）開發規範與 Swarm 紀律

本文件為 `qi-hustle` 專案中所有 AI Agent 與 Sub-Agent 的最高強制規範。動工前必須先讀取根目錄 `MASTER_PLAN.md`（v1.8.1）與 `PREFLIGHT_SETUP.md`，嚴格遵守以下紅線。

---

## 1. 最高開發鐵律（Hard Rules）

### 1.1 $0 零額外預算原則（Zero-Cost Stack）
* **嚴禁**引入任何付費 API、付費生圖／音效服務或需綁卡升級的雲端方案。
* 前端限用免費開源套件：React 18+ / TypeScript / Vite / Tailwind CSS / Zustand / PixiJS v8 / Framer Motion / Howler.js。
* 資產後處理腳本一律寫於 `tools/`，限用本機 Python `.venv` 開源套件（`pillow`, `numpy`, `rembg`, `pydub`, `ffmpeg`）。
* 雲端與託管鎖定 **Cloudflare Pages** 與 **Firebase Spark（免費版）**。

### 1.2 灰盒先行與美術簽核閘道（Greybox First & Art Gate）
* 執行任何美術相關任務前，**必須先讀取 `ART_GATE_STATUS.json`**。
* 當 `"batchUnlocked": false` 時：
  * **嚴禁**批量產出正式角色圖、盤面道具網格、場景切件或正式扭蛋配件。
  * 主遊戲畫面一律使用純色圓角佔位 ＋ 文字／Emoji，所有圖片路徑須經由 `src/data/assetsManifest.ts` 讀取以支援熱替換。
  * 僅允許在 `/art-sandbox` 路由實作 Gate 1 最小樣板（1 隻波波素體 ＋ 2 表情 SVG、茶飲 Lv.1/3/5 `48×48px` 縮圖、1 組基礎 UI、1 塊局部街景）。
* 唯有使用者明確核准並將 `ART_GATE_STATUS.json` 改為 `"batchUnlocked": true` 後，始得啟動批次資產產出。

### 1.3 檔案寫入鎖定邊界（File Ownership）
Swarm 平行開發時，**嚴禁跨區修改非自身負責路徑的檔案**。若需變更型別契約，必須先回報 Orchestrator 由 Agent A 統一修改。

| Sub-Agent | 專屬寫入路徑（Owned） | 唯讀參考（Read-Only） |
| :--- | :--- | :--- |
| **Agent A（Architect & Data）** | `src/types/*`, `src/data/*`（含 `tuning.json` / `tuning.ts`、`art_tokens.json` / `artTokens.ts`、`assetsManifest.ts`）, `ART_GATE_STATUS.json` | `MASTER_PLAN.md` |
| **Agent B（Headless Engine）** | `src/engine/*`, `tools/balance_sim.ts` | `src/types/*`, `src/data/*` |
| **Agent C（Store & Mobile UI）** | `src/store/*`（含 `slices/*`、`storeHelpers.ts`）, `src/components/board/*`, `src/components/hud/*`, `src/components/modals/*`, `src/components/debug/*`（含 `qiGameBridge.ts`）, `src/App.tsx` | `src/types/*`, `src/data/*`, `src/engine/*` |
| **Agent D（Diorama, Audio & Sandbox）** | `src/components/diorama/*`, `src/components/sandbox/*`, `src/audio/*`, `tools/*_pipeline.py`, `tools/*_qa.py`, `tools/playtest_qa.ts` | `src/types/*`, `src/data/*` |
| **Agent E（Cloud & Co-op）** | `src/services/*`, `firestore.rules` | `src/types/*`, `src/store/*` |

### 1.4 模組規格書按需讀取指引（省 Token 規則）
各 Sub-Agent 僅須讀取 `MASTER_PLAN.md` 與自身對應之 `docs/` 詳細規格書，無須載入不相關文件：
* **Agent A（Architect & Data）**：必讀 `docs/01_WORLDVIEW_NARRATIVE.md`、`docs/02_GAMEPLAY_ENGINE.md`、`docs/03_ART_PAPERDOLL.md`。
* **Agent B（Headless Engine）**：必讀 `docs/02_GAMEPLAY_ENGINE.md`。
* **Agent C（Store & Mobile UI）**：必讀 `docs/02_GAMEPLAY_ENGINE.md`、`docs/05_UI_HUD_DESIGN_SYSTEM.md`。
* **Agent D（Diorama, Audio & Sandbox）**：必讀 `docs/03_ART_PAPERDOLL.md`、`docs/04_AUDIO_AUTH_DB.md`（第 1～3 節）、`docs/05_UI_HUD_DESIGN_SYSTEM.md`。
* **Agent E（Cloud & Co-op）**：必讀 `docs/04_AUDIO_AUTH_DB.md`（第 4～5 節）。

### 1.5 跨 Session 進度看板與併行同步紀律（`PROGRESS.md` SSOT）
* **開工前必讀**：每次新 Session 開始任何開發、改規格或產圖任務前，**必須先讀取根目錄 `PROGRESS.md`**，確認當前目標、進行中認領表與已知踩坑紀錄。
* **輕量認領與分區寫入**：動工前於 `PROGRESS.md`「進行中認領表」登記負責任務類型、分支／Worktree 與鎖定路徑，並嚴格遵守 1.3 檔案寫入邊界；多 Session 同時改碼時應搭配 `git worktree` 隔離目錄。
* **實質修改後必更新**：凡完成實質變更（改碼、改規格、產圖／切圖），**必須更新 `PROGRESS.md`** 之勾選狀態、認領表與踩坑紀錄（純問答／查詢無須強制寫入，避免無意義 diff）。

---

## 2. 系統與防重構硬性紅線

* **無頭引擎隔離（`src/engine/`）**：嚴禁 import React、DOM 或 `window`，必須可直接以 `npx tsx` 執行；**嚴禁使用 `Math.random()`**，一律使用可序列化狀態的 `src/engine/prng.ts`。
* **可變不規則盤面**：嚴禁寫死 `6×7` 或固定矩形。一律採 `Bounding Box + VOID Mask` 與 `asciiMap: string[]`（上限 `8×8`）；相鄰掃描、雷擊、掉落、死局偵測與 Joker 空格加成**必須剔除 `terrain === 'VOID'`**。
* **步數與防死局**：點擊工作台 `-1 步`；合併、黑暗料理、交單、交換、回收 `0 步`。`stepsLeft === 0` 須保留收割寬限；每次回 `IDLE` 執行 `detectSoftlock()`。
* **計分與經濟**：嚴格遵守 `(基礎靈石 + Σ加法靈石) × (基礎倍率 + Σ加法倍率) × Π乘法倍率`，Joker 由左至右觸發且支援左右拖曳排序；分離「營業業績」與「手頭零用錢」。
* **9 狀態 FSM 與 `pendingQueue`**：處於 `DRAGGING` 或 `RESOLVING_MERGE` 時，所有外部事件一律排隊，嚴禁直接修改盤面；每次回 `IDLE` 寫入含 `prngState` 的 `localStorage` 原子快照。
* **響應式雙版面與 PixiJS v8（Responsive Dual-Layout）**：
  * **手機（`< 1024px`）**：保留 9:16 直式單欄（`TopHud → TeaShopDiorama → JokerBar → OrderCards → GameBoard`），鎖定 `100dvh`、`overscroll-behavior: none`、`touch-action: none`；`< 8px && < 150ms` 觸發單擊檢視，`>= 8px` 進入拖曳（可透過 `src/data/tuning.json` 熱調）。
  * **桌機（`>= 1024px` / `lg:`）**：採劇院置中雙欄機台（`max-w-[1360px]`，左欄 42% 放 `TopHud + 比例鎖定 TeaShopDiorama + 縱向 OrderCards`，右欄 58% 放 `JokerBar + GameBoard`），彈窗遮罩覆蓋全螢幕、內卡響應式放大。
  * PixiJS 必須使用 v8 非同步 `await app.init(...)` 語法，並以 CSS 容器維持畫布比例不變形。
* **除錯抽屜與自動化橋接**：`DebugDrawer` 與 `window.__qiGame` 僅在 `import.meta.env.DEV` 或 `?debug=1` 載入，正式版須可 Tree-Shaking 移除。

### 2.1 自動化品質閘道與視覺審查紅線（借鑑 OpenGame Review Rubric）
* **UI/HUD 設計系統與 12px 字級底線（詳見 `docs/05_UI_HUD_DESIGN_SYSTEM.md`）**：
  * 全站 DOM 與 PixiJS 單一字體鎖定 `Noto Sans TC`，所有數字強制 `tabular-nums`，嚴禁混用 `Zen Maru Gothic` / `Sono` 或 `#000000`。
  * 嚴格套用 6 階語意字級（`.qh-type-display` / `title` / `body` / `hud-lg` / `hud-md` / `tag`）與容器高度階梯（`.qh-tag` / `.qh-hud-pill` / `.qh-btn-3d`），**禁止任何 `< 12px`（如 `text-[9px]`、`text-[10px]`、`text-[11px]`）微字級**。
  * 單行圖文元件必須採 `inline-flex items-center justify-center leading-none`（圖示 `1.25×` 比例 + `shrink-0`），垂直中心偏差 `<= 1.5px`。
* **雙視口零橫向溢位（`390×844` 與 `1280×800`）**：於手機直式與桌機寬螢幕視口及最高 HUD 密度下，`scrollWidth <= innerWidth + 1`；主要可點擊觸控目標尺寸建議 `≥ 44px`。
* **首幀非阻塞渲染**：禁止在資源或雲端讀檔完成前卡死首幀；待載入資產須提供安全佔位或漸進式進度顯示。
* **減敏動態尊重（`prefers-reduced-motion`）**：嚴禁高於 `3 Hz` 之全螢幕閃爍；支援減少動態偏好時應收斂強烈晃動與過場動畫。
* **單輪上限 1 次視覺打磨（Polish Pass）**：自動化試玩產生 `Contact Sheet` 發現硬傷後修補並重跑確認，每個里程碑最多執行 1 次視覺微調，避免無止盡調整偏離規格。
* **自動化與人工驗收分離**：`npm run qa:playtest` 與 `balance_sim.ts` 僅驗證程式邏輯、零 Console/Page Error 與版面無破版；**真實觸控手感、音效聽感與美術美感仍須人工把關**。

---

## 3. 世界觀、角色、美術與音訊紅線

* **角色性別與代名詞鎖定**：女性（`她`）=`bobo`（波波）、`dandan`（旦旦）、`mimi`（米米）；男性（`他`）=`ahong`（阿宏）、`danny`（丹尼）。
* **獨立素體紙娃娃**：每位角色皆為獨立 `baseBodyAsset`（禁止共用公版人形）；`outfit` 採角色專屬並啟用 `replacesBaseBody: true`；其餘 6 槽透過 `AnchorTransform` 全角色通用。
* **美術與敘事紅線**：全局描邊 `#4A3525`（嚴禁純黑 `#000000`）；AI 生圖一律鎖死 `src/data/art_tokens.json` 並採 **`#FF00FF` 純洋紅鍵值 ＋ `rembg` 複合去背 ＋ Union Bounding Box 對齊**（保護茶飲草藥與阿宏綠圍裙）；**批次補圖優先使用 `2×3` / `3×3` Sprite Sheet 精靈表搭配 `tools/asset_pipeline.py` 自動切圖去背，禁止逐張單獨呼叫生圖（可省下超過 70% 生圖額度）**；對話每句 **≤ 35 中文字**、嚴禁文言文。
* **單資產漸進熱替換**：`src/data/assetsManifest.ts` 採單筆 `status: 'placeholder' | 'approved'` 控管，僅渲染已簽核資產且載入失敗自動退回灰盒佔位。
* **音訊紅線**：首次 `pointerdown` 解鎖 `AudioContext`；監聽 `visibilitychange` 切頁靜音；連擊與 Joker 觸發動態調高 `playbackRate`（`1.0 → 1.6`）。

---

## 4. 驗收標準（Definition of Done）

完成任何開發里程碑後，必須執行對應指令並回報結果：
1. `npm run qa:ui` — UI/HUD 設計系統靜態掃描通過（零 `< 12px` 字級、零 `#000000`、零禁用字體）。
2. `npm run build` — 零 TypeScript 與打包錯誤。
3. `npx tsx tools/balance_sim.ts --runs=1000 --starter=all` — 死局率必須為 `0.0%`，Day 1～3 通關率 `> 90%`。
4. `.venv/bin/python -c "import PIL, numpy, rembg, pydub; print('ASSET_TOOLS_OK')"` 與 `.venv/bin/python tools/asset_pipeline.py --self-test` — 印出 `ASSET_TOOLS_OK` 與 `ASSET_PIPELINE_SELF_TEST_OK`。
5. `npm run qa:playtest` — 無頭瀏覽器 `390×844`、`1280×800`、`800×600` 試玩全數通過（零 `console.error` / `pageerror`、`window.__qiGame.runSelfTests()` 全過、重整原子快照還原驗證通過、執行期 UI Design Audit 全過），並產出且檢視 `qa_output/playtest_contact_sheet.png`。