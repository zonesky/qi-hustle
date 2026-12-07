# AGENTS.md — 《煉氣打工仔：巷口靈茶舖》（Qi Hustle）核心規範與工作流

本檔為 `qi-hustle` 專案根目錄最高規則，定義跨模組共同鐵律與開發防偏移協議。各子目錄細則置於區域 `AGENTS.md`，可重複執行 SOP 置於 `.agents/skills/`。動工前必讀本檔、`PROGRESS.md` 與 `MASTER_PLAN.md`（v1.8.1）。

---

## 1. 任務類型與防偏移工作流（Game Dev Task & Anti-Drift Protocol）

### 1.1 七大單一任務類型（一單一類型）
- **`[Feature]`**：新增玩法／系統／UI。僅做規格內最小可行範圍，禁順手打磨或延伸。
- **`[Bug]`**：修復與現有規格不符的異常。採最小改動修復，禁順手重構或改玩法。
- **`[Balance]`**：調整數值／手感／難度。優先改 `src/data/` 設定檔與參數，不輕易重寫系統。
- **`[Polish]`**：特效／音效／動畫／演出。核心玩法與基礎功能穩定後才批次處理（每個里程碑最多 1 次視覺打磨）。
- **`[Refactor]`**：改善結構／效能／清技術債。外部玩法與測試行為須 100% 不變，禁混入新功能。
- **`[Asset]`**：素材／文案／關卡配置。與程式邏輯解耦，程式端先以灰盒跑通。
- **`[Spike]`**：技術或玩法驗證。限時實驗，產出預設可丟棄，驗證成功後另開 `[Feature]` 單。

### 1.2 智慧分診（Pre-flight Triage）
修改任何程式碼或資產前，必須先輸出精簡 3 行分診：
- **類型**：`[Feature] | [Bug] | [Balance] | [Polish] | [Refactor] | [Asset] | [Spike]`（僅選單一主類型）
- **觸及範圍**：目標模組與檔案路徑
- **Out of Scope**：1–2 項本次明確不處理的範圍

> **攔截規則**：單一任務且符合階段鎖定時直接執行；僅當請求**明顯混雜多種任務類型**，或**違反階段鎖定**（如 `ART_GATE_STATUS.json` 為 `batchUnlocked: false` 卻要求批次產圖／重度 Polish）時，才暫停並列出拆分清單，詢問是否僅執行主任務並將其餘項目記單至 `PROGRESS.md`。

### 1.3 防偏移鐵律
- **階段鎖定**：對齊 `ART_GATE_STATUS.json`；Gate 未解鎖前僅執行 `[Spike]`、`[Feature]`、阻斷性 `[Bug]` 與 `/art-sandbox` 最小樣板，非阻斷 `[Polish]` 與批次產正式圖一律延後。
- **岔題只記單**：實作中途發現舊債或無關 Bug，**禁止順手修改**；直接追加至 `PROGRESS.md`「岔題記單收件匣（Parked）」並繼續原任務。
- **三振重開（3-Strike Rule）**：同一問題來回修正 3 次仍未解決即停止嘗試；輸出 3 行摘要（現象、已排除原因、建議方向），提示使用者開新對話處理。

### 1.4 對話生命週期與交接（`PROGRESS.md` SSOT）
- **開場**：必讀 `AGENTS.md`、`PROGRESS.md` 與本次觸及子目錄之區域 `AGENTS.md`，不主動掃描無關檔案。
- **認領與隔離**：動工前於 `PROGRESS.md`「進行中認領表」登記任務類型、分支／Worktree 與鎖定路徑；多 Session 同時改碼須用 `git worktree` 隔離。
- **收尾**：完成實質修改（改碼／改規格／產圖切圖）後**必須更新 `PROGRESS.md`**（認領表、勾選狀態、Parked 收件匣或踩坑紀錄），純問答無須寫入。

---

## 2. 專案最高硬性紅線（Non-Negotiable Redlines）

- **$0 零額外預算**：嚴禁付費 API、付費生圖／音效或需綁卡雲端方案。前端限用 React 18+ / TypeScript / Vite / Tailwind CSS / Zustand / PixiJS v8 / Framer Motion / Howler.js；後處理腳本限 `tools/` 內本機 Python `.venv`（`pillow`, `numpy`, `rembg`, `pydub`, `ffmpeg`）；託管鎖定 Cloudflare Pages 與 Firebase Spark。
- **灰盒先行與 Art Gate**：執行任何美術任務前必讀 `ART_GATE_STATUS.json`；`batchUnlocked: false` 時嚴禁批量產出正式角色圖、盤面網格、場景切件或扭蛋配件，主遊戲一律經由 `src/data/assetsManifest.ts` 讀取並回退灰盒佔位。
- **世界觀與美術鎖定**：女性（`她`）=`bobo`（波波）、`dandan`（旦旦）、`mimi`（米米）；男性（`他`）=`ahong`（阿宏）、`danny`（丹尼）。對話每句 `<= 35` 中文字、禁文言文。全局描邊 `#4A3525`（嚴禁純黑 `#000000`）。

### Debug 快速跳轉規範（Debug Jump-to-Section Rule）
- 凡開發新玩法階段、模式、彈窗或需人工／自動化驗證之功能區段（如無盡模式、商店、扭蛋衣櫃、日結算、Fever 等），**必須同步於 `src/types/debug.ts`、`src/components/debug/debugJumpRegistry.ts` 與 `src/store/slices/debugSlice.ts`（`debugJumpSection`）註冊一鍵跳轉目標**，維持 `DebugDrawer` UI 按鈕、`window.__qiGame.sendAction('jumpSection', '<id>')` 與 `?debug=1&jump=<id>` 三軌同步。
- 跳轉實作須清除衝突中的臨時彈窗與覆蓋層，並自動補齊「立即可測」的預設資源／狀態（例如商店補金、扭蛋補券），且不得將玩家／測試中既有的較高資源往下覆蓋（一律採 `Math.max(...)`）。

### Swarm 檔案寫入邊界與規格書按需讀取
嚴禁跨區修改非自身負責路徑；型別契約變更須回報 Orchestrator 由 Agent A 統一修改。

| Sub-Agent | 專屬寫入路徑（Owned） | 唯讀參考（Read-Only） | 必讀規格書（`docs/`） |
| :--- | :--- | :--- | :--- |
| **Agent A（Architect & Data）** | `src/types/*`, `src/data/*`, `ART_GATE_STATUS.json` | `MASTER_PLAN.md` | `01_WORLDVIEW_NARRATIVE.md`, `02_GAMEPLAY_ENGINE.md`, `03_ART_PAPERDOLL.md` |
| **Agent B（Headless Engine）** | `src/engine/*`, `tools/balance_sim.ts` | `src/types/*`, `src/data/*` | `02_GAMEPLAY_ENGINE.md` |
| **Agent C（Store & Mobile UI）** | `src/store/*`, `src/components/board/*`, `src/components/hud/*`, `src/components/modals/*`, `src/components/debug/*`, `src/App.tsx` | `src/types/*`, `src/data/*`, `src/engine/*` | `02_GAMEPLAY_ENGINE.md`, `05_UI_HUD_DESIGN_SYSTEM.md` |
| **Agent D（Diorama, Audio & Sandbox）** | `src/components/diorama/*`, `src/components/sandbox/*`, `src/audio/*`, `tools/*_pipeline.py`, `tools/*_qa.py`, `tools/playtest_qa.ts` | `src/types/*`, `src/data/*` | `03_ART_PAPERDOLL.md`, `04_AUDIO_AUTH_DB.md`（1–3 節）, `05_UI_HUD_DESIGN_SYSTEM.md` |
| **Agent E（Cloud & Co-op）** | `src/services/*`, `firestore.rules` | `src/types/*`, `src/store/*` | `04_AUDIO_AUTH_DB.md`（4–5 節） |

---

## 3. 區域子規則與專案技能索引（Progressive Disclosure）

### 區域子規則（修改該目錄前必讀）
| 目錄規則檔 | 涵蓋範圍 |
| :--- | :--- |
| [`src/engine/AGENTS.md`](src/engine/AGENTS.md) | 無頭引擎隔離、`prng.ts`、不規則 `VOID` 盤面、步數與防死局、計分與雙經濟 |
| [`src/components/AGENTS.md`](src/components/AGENTS.md) | 9 狀態 FSM、`pendingQueue`、響應式雙版面、`12px` 字級底線、PixiJS v8、紙娃娃與 `assetsManifest.ts` |
| [`tools/AGENTS.md`](tools/AGENTS.md) | Python `.venv`、精靈表切圖去背、`--no-outline`、沙盒權限、自動化 vs 人工驗收邊界 |

### 專案技能（`.agents/skills/`，按需載入）
| Skill 名稱 | 適用場景 |
| :--- | :--- |
| `qi-qa-verify` | 里程碑驗收、執行 5 項 DoD 指令、檢視 `Contact Sheet` 與環境沙盒處理 |
| `qi-papercraft-asset-pipeline` | 立體紙雕生圖防偏移、2×3/3×3 精靈表、`asset_pipeline.py` 去背切圖與 `assetsManifest.ts` 熱替換 |
| `qi-pixijs-diorama` | PixiJS v8 `await app.init`、盒庭 `sortableChildren` Y-Sorting 防穿模、紋理清理與比例鎖定 |
| `qi-game-feel-audio` | 合併連擊演出、Howler.js `playbackRate` 爬升、切頁靜音與 `prefers-reduced-motion` |
| `qi-roguelike-balance` | `[Balance]` 調參（`tuning.json`/`starters.ts`）、計分公式、Joker 順序與 `balance_sim.ts` 迭代 |

---

## 4. 驗收標準（Definition of Done）

完成開發里程碑後，依變更範圍執行對應驗證並回報結果（詳細 SOP 與沙盒注意事項見 `qi-qa-verify` skill）：
1. `npm run qa:ui` — UI/HUD 設計系統靜態掃描通過（零 `< 12px` 字級、零 `#000000`、零禁用字體）。
2. `npm run build` — 零 TypeScript 與打包錯誤。
3. `npx tsx tools/balance_sim.ts --runs=1000 --starter=all` — 死局率 `0.0%`，Day 1～3 通關率 `> 90%`。
4. `.venv/bin/python -c "import PIL, numpy, rembg, pydub; print('ASSET_TOOLS_OK')"` 與 `.venv/bin/python tools/asset_pipeline.py --self-test` — 皆輸出 OK。
5. `npm run qa:playtest` — `390×844` / `1280×800` / `800×600` 全過（零 error、`runSelfTests()` 全過、快照還原通過、Runtime UI Audit 全過），並檢視 `qa_output/playtest_contact_sheet.png`。
6. **Debug 快速跳轉同步** — 新增任何玩法階段、模式、彈窗或可驗證區段時，須確認已註冊至 `DEBUG_JUMP_TARGETS`、實作 `debugJumpSection` 預設補齊狀態，且可透過 `DebugDrawer`、`window.__qiGame.sendAction('jumpSection', '<id>')` 與 `?debug=1&jump=<id>` 直接抵達驗證。
