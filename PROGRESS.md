# PROGRESS.md — 《煉氣打工仔：巷口靈茶舖》跨 Session 進度看板（SSOT）

> **單一事實來源（Single Source of Truth）**：所有 Session 開工前必讀本檔，完成實質修改（改碼／改規格／產圖切圖）後必更新本檔。純靜態設計決策請參閱 `docs/PAPERCRAFT_MIGRATION_HANDOFF.md`。

---

## 0. 總目標與當前基線

- **當前里程碑**：`v1.9 Papercraft 立體紙雕轉向與 99% 還原實機貼圖工程`
- **主開發分支**：`feat/papercraft-art-direction`（最新基底 commit：`a8ca460`）
- **Art Gate 狀態**：`ART_GATE_STATUS.json` → `GATE_1_PAPERCRAFT_EXPLORE`（`batchUnlocked: false`、`approvedByHuman: false`）
- **核心參考檔**：
  - 美術／HUD 靜態決策：`docs/PAPERCRAFT_MIGRATION_HANDOFF.md`
  - 美術規格：`docs/03_ART_PAPERDOLL.md`（第 6 節）
  - HUD 空間規格：`docs/05_UI_HUD_DESIGN_SYSTEM.md`（第 7 節）
  - 生圖 Prompt 與 Verdict：`raw_assets/explore/papercraft/PROMPTS.md`

---

## 1. 進行中認領表（Active Claims）

> 多 Session 併行時，動工前請先在此登記，並只修改自己認領分區的檔案；同時改碼請搭配 `git worktree`。

| Session / 負責人 | 任務類型 | 分支 / Worktree | 鎖定檔案路徑 | 狀態 | 最後更新 |
|---|---|---|---|---|---|
| 排程 Timer (`task-215`) | 類型 A（A1：Wave 4 `K`/`L`） | `feat/papercraft-art-direction` | `raw_assets/explore/papercraft/` | `SCHEDULED (21:30)` | 2026-12-06 |
| Developer (`feat/merge-engine-catalysts-and-jokers`) | `[Feature]` Stage 1 核心融合引擎 | `feat/merge-engine-catalysts-and-jokers` | `src/types/board.ts`, `src/data/jokers.ts`, `src/engine/*`, `src/store/*`, `tools/balance_sim.ts` | `DONE` | 2026-12-06 |

---

## 2. 分類待辦清單（Backlog by Task Type）

### 類型 A｜概念定案與 Gate 3 簽核（專屬：`ART_GATE_STATUS.json`, `raw_assets/`）
- [ ] **A1 `[Asset]`**：檢視今晚 21:30 產出的 Wave 4 定案概念圖（`K` 手機版、`L` 桌機版）。
- [ ] **A2 `[Asset]`**：確認後更新 `ART_GATE_STATUS.json`（`batchUnlocked: true`、`approvedByHuman: true`）並將 `A-teashop-afternoon.jpg`（或選定版本）鎖為 `raw_assets/golden_style_ref.png`。

### 類型 B｜99% 真實紙雕貼圖包產出與切圖管線（專屬：`tools/asset_pipeline.py`, `raw_assets/`, `public/assets/`）
- [ ] **B1 `[Feature]`**：強化 `tools/asset_pipeline.py` 新增 `--no-outline` 參數（紙雕自身已帶 `#4A3525` 細切邊，正式紙雕貼圖不應再疊加 2px 粗貼紙外框）。
- [ ] **B2 `[Asset]`**：產出並切圖真實紙雕貼圖包（全走 $0 免費生圖＋`rembg`＋Despill）：
  1. 全域無縫暖宣紙桌面平鋪貼圖（`paper_desk_tile.webp`）
  2. UI 零件精靈表（木牌匾、紙膠囊、按鈕底板、`⋯` 折角鈕、5 格法寶木架、朱紅垃圾桶回收箱、空白訂單紙卡底板）
  3. 4 款盤面 Skin 貼圖包（`starter_boba_king` / `dark_alchemy` / `thunder_gambler` / `chill_mart` 之外框 9-slice、單格內凹卡紙、角落掛件）
  4. 道具與 Spawner `3×3` 精靈表（純平掃 `#FF00FF`，對齊 Wave 1 `D` 質感）
  5. 盒庭分層資產（無人物純淨茶舖底圖 ＋ 獨立前景家具切件：櫃檯、紅塑膠凳、丹爐 ＋ 含腳底底座的全身顧客紙雕立牌）

### 類型 C｜前端 HUD 與雙端版面重構（專屬：`src/components/hud/*`, `src/App.tsx`, `src/data/assetsManifest.ts`）
- [ ] **C1 `[Feature]`**：重構 `src/components/hud/TopHud.tsx`：手機 2 列緊湊版＋右上 `⋯` 未來功能紙摺展開抽屜、桌機展開分頁，套用真實紙雕 UI 貼圖底板（保留 `Noto Sans TC >= 12px` 與 `tabular-nums`）。
- [ ] **C2 `[Feature]`**：重構 `src/components/hud/OrderCards.tsx` 與 `CustomerAvatarSvg.tsx`：接入 `H` 切出的 6 位顧客紙雕頭像（經 `assetsManifest.ts`），套用整齊紙雕訂單卡排版與手機 `~105px` 高度控制。
- [ ] **C3 `[Refactor]`**：調整 `src/App.tsx` 響應式配比：確保手機 `390×844` 主盤面吃滿 ≥ 55%（`~475px+`）且零橫向溢位；桌機 `1280×800` 維持左 42%／右 58% 雙欄。
- [ ] **C4 `[Polish]`**：更新 `src/components/hud/JokerBar.tsx` 套用木架與朱紅回收箱紙雕貼圖。

### 類型 D｜模組化主盤面 Skin 系統（專屬：`src/types/board.ts`, `src/data/starters.ts`, `src/components/board/GameBoard.tsx`）
- [ ] **D1 `[Feature]`**：於 `src/types/board.ts` 與 `src/data/starters.ts`（遵守 Agent A/C 分工）擴充 `boardSkinId` 欄位，映射 4 大開局流派與未來能力。
- [ ] **D2 `[Feature]`**：於 `src/components/board/GameBoard.tsx` 實作 9-slice 木盒外框＋真實凹格貼圖＋角落紙雕掛件＋`VOID` 挖空透出宣紙底，並將格內圖示接入真實透明 WebP。

### 類型 E｜盒庭來客演出與 PixiJS Y-Sorting（專屬：`src/components/diorama/*`）
- [ ] **E1 `[Feature]`**：於 `src/components/diorama/TeaShopDiorama.tsx` 與 `dioramaLayers.ts` 接入純淨背景＋前景家具切件。
- [ ] **E2 `[Feature]`**：讀取目前 `OrderCards` 活躍訂單，在盒庭巷弄對應空位動態擺放全身顧客紙雕立牌（Pure Ambiance，無文字氣泡），並依 Y 軸深度排序確保零椅子／丹爐穿模。

### 類型 F｜自動化驗收與 Git 流程（專屬：`src/data/assetsManifest.ts`, QA 指令）
- [ ] **F1 `[Asset]`**：更新 `src/data/assetsManifest.ts` 將簽核資產改為 `approved`。
- [ ] **F2 `[Feature]`**：執行全套 `AGENTS.md` DoD 驗收：`npm run qa:ui`、`npm run build`、`npx tsx tools/balance_sim.ts --runs=1000 --starter=all`、`npm run qa:playtest`。
- [ ] **F3 `[Refactor]`**：透過 PR/MR 合併 `feat/papercraft-art-direction` 回 `main`。

### 類型 G｜核心融合引擎 Stage 2 前端視覺回饋（Backlog）
- [ ] **G1 `[Feature]`**：盤面催化劑光環角標（Lv.3+／黑暗料理顯示可催化徽章與觸發脈衝動畫）。
- [ ] **G2 `[Feature]`**：盤面直接共振漂浮跳分 Popup（`mergeScoreDelta > 0` 與 `+1 步` 退還提示）。
- [ ] **G3 `[Feature]`**：檢視列新增「逆向拆解（`splitCellAt`）」按鈕（持有 `unlock_split` 法寶且選中 Lv.3+ 時啟用）。

---

## 2.5 岔題記單收件匣（Parked / Backlog Inbox）

> 依 `AGENTS.md` 防偏移鐵律，實作中途發現的舊債、非阻斷 Bug 或延伸打磨點子一律記於此表，禁止直接岔題修改。

| 編號 | 任務類型 | 發現來源 | 簡述與影響範圍 | 狀態 |
|---|---|---|---|---|
| _待新增_ | — | — | — | — |

---

## 3. 已完成紀錄（Completed）

- **2026-12-06（Stage 1 核心玩法融合引擎：`feat/merge-engine-catalysts-and-jokers`）**：
  - 於 `src/types/board.ts` 新增 `JokerBoardRule`、`CatalystTriggerEvent`、`SplitCellResult`，並擴充 `MergeOrSwapResult` 與 `ActiveRunSnapshot`（向後相容）。
  - 重構 `src/data/jokers.ts` 10/12 張法寶（83%）掛載規則改寫型 `boardRule`（副產物生成、雙重催化、自動連鎖吸合、催化退步、跳階、空位靈氣、共振加分、逆向拆解），保留全部既有 `id` 與 `assetKey`。
  - 於 `src/engine/board.ts`、`src/engine/scoring.ts`、`src/engine/index.ts` 實作無頭鄰格催化、上限 `MAX_CHAIN_DEPTH = 4` 連鎖吸合、`calculateMergeResonanceScore`（孤立純合成嚴格 0 分）與 `splitCell`。
  - 串接 `src/store/slices/boardSlice.ts`（`mergeScoreDelta`、`stepRefunded`、`splitCellAt`）與 `qiGameBridge.ts` 自動化自測斷言，並於 `tools/balance_sim.ts` 納入催化留場策略與共振佔比統計。

- **2026-12-06（規則與技能重構）**：
  - 將根目錄 `AGENTS.md` 精簡為核心紅線＋`Game Dev Task & Anti-Drift Protocol`（7 大單一任務類型、智慧 3 行 Triage、階段鎖定、岔題只記單、三振重開）。
  - 依目錄邊界下放建立 `src/engine/AGENTS.md`、`src/components/AGENTS.md`、`tools/AGENTS.md`。
  - 於 `.agents/skills/` 建置 5 個按需載入技能：`qi-qa-verify`、`qi-papercraft-asset-pipeline`、`qi-pixijs-diorama`、`qi-game-feel-audio`、`qi-roguelike-balance`（後三者由 `awesome-gamedev-agent-skills` 精選裁剪並本地化）。
  - 升級 `PROGRESS.md` 單一 SSOT，補齊任務類型標籤與 `2.5 岔題記單收件匣（Parked）`。
- **2026-12-06（`a8ca460`）**：
  - 評估 `xikhar/papercraft`（MIT）並定案全面轉向立體紙雕畫風；重開 Art Gate（`GATE_1_PAPERCRAFT_EXPLORE`），封存舊版水粉 `golden_style_ref_gouache_v1.8.1.png`。
  - 更新 `src/data/art_tokens.json`（`2.0.0-papercraft`）、`docs/03_ART_PAPERDOLL.md`（第 6 節）、`docs/05_UI_HUD_DESIGN_SYSTEM.md`（第 7 節）。
  - 完成 Wave 1～3 探索圖（`A` 主場景、`D` 茶飲與 48px 驗證、`G` 4 流派 Skin、`H` 6 位顧客立牌、`I`/`J` 統一手機與桌機 HUD 參考）。
  - 完成 `H` 顧客立牌與 `D` 茶飲 Lv.1/3/5 `rembg` 去背切圖，並將 `/art-sandbox`（`src/components/sandbox/ArtSandboxPage.tsx`）全面升級為 v1.9 Papercraft 4 區樣板間（通過 `qa:ui` 與 `build`）。

---

## 4. 已知踩坑與環境備忘（Known Pitfalls）

1. **生圖引擎與額度**：`gemini-image` MCP 目前為 Free Tier `limit: 0`；請改用內建免費 `image-generator` subagent（約有 3 小時冷卻窗，勿無效連刷）。
2. **風格偏移禁忌**：產出角色／UI／盤面時，**絕對禁止**附掛 `paper-ui.jpg` 或舊版水粉 `golden_style_ref_gouache_v1.8.1.png`，否則會退化成平面向量或平滑粗線條；必須以 `A-teashop-afternoon.jpg` 為第一順位主風格輸入。
3. **沙盒權限**：本機環境中 `rembg` 需讀取 `~/.rembg/models`、`node`/`npm` 與 `git commit` 需使用 `BypassSandbox: true`。
4. **切圖外框**：`tools/asset_pipeline.py` 目前預設會加 `2px #4A3525` 貼紙外框，正式產出紙雕貼圖前須先完成 **B1（`--no-outline`）**，保留紙雕原本的細切邊與受光亮邊。
5. **物理座標**：盒庭疊放顧客立牌時須避開前景紅塑膠凳（`52%–64% X`）與丹爐（`40%–53% X`），正式版應由 PixiJS `sortableChildren` Y-Sorting 控制遮擋。
