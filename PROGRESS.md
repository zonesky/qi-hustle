# PROGRESS.md — 《煉氣打工仔：巷口靈茶舖》跨 Session 進度看板（SSOT）

> **單一事實來源（Single Source of Truth）**：所有 Session 開工前必讀本檔，完成實質修改（改碼／改規格／產圖切圖）後必更新本檔。純靜態設計決策請參閱 `docs/PAPERCRAFT_MIGRATION_HANDOFF.md`。

---

## 0. 總目標與當前基線

- **當前里程碑**：`v1.9 Papercraft 立體紙雕轉向與 99% 還原實機貼圖工程`
- **主開發分支**：`main`（已合併 PR #40 / #41，最新基底 commit：`cb885c5`）
- **Art Gate 狀態**：`ART_GATE_STATUS.json` → `GATE_3_GOLDEN_LOCK`（`batchUnlocked: true`、`approvedByHuman: true`，主錨點 `A-teashop-afternoon.jpg` → `raw_assets/golden_style_ref.png`）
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
| _目前無進行中認領_ | — | — | — | — | — |

---

## 2. 分類待辦清單（Backlog by Task Type）

### 類型 A｜概念定案與 Gate 3 簽核（專屬：`ART_GATE_STATUS.json`, `raw_assets/`）
- [x] **A1 `[Asset]`**：檢視今晚 21:30 產出的 Wave 4 定案概念圖（`K2` 重抽手機版、`L` 桌機版）— 已產出並完成自檢（`K2` 已修正檢視條外移與 `L` 同款純圖示工藝，待人工最終簽核）。
- [x] **A2 `[Asset]`**：確認後更新 `ART_GATE_STATUS.json`（`batchUnlocked: true`、`approvedByHuman: true`）並將 `A-teashop-afternoon.jpg` 鎖為 `raw_assets/golden_style_ref.png`。

### 類型 B｜99% 真實紙雕貼圖包產出與切圖管線（專屬：`tools/asset_pipeline.py`, `raw_assets/`, `public/assets/`）
- [x] **B1 `[Feature]`**：強化 `tools/asset_pipeline.py` 新增 `--no-outline` 參數（紙雕自身已帶 `#4A3525` 細切邊，正式紙雕貼圖不應再疊加 2px 粗貼紙外框）— 已通過 `--self-test`。
- [x] **B2 `[Asset]`**：產出並切圖真實紙雕貼圖包（全走 $0 免費生圖＋`rembg`＋Despill，鎖定 `golden_style_ref.png`＋`D-tea-icons-material.jpg`）：
  1. [x] 全域無縫暖宣紙桌面平鋪貼圖（`public/assets/papercraft/ui/paper_desk_tile.webp`）
  2. [x] UI 零件精靈表（`ui_day_plaque.webp` / `ui_btn_wardrobe.webp` / `ui_btn_recipe.webp` / `ui_btn_more.webp` / `ui_pill_steps.webp` / `ui_pill_coin.webp` / `ui_recycle_tray.webp` / `ui_order_card_bg.webp` / `ui_stamp_deliver.webp` / `ui_joker_shelf.webp`）
  3. [x] 4 款盤面 Skin 貼圖包（`public/assets/papercraft/skins/`：`skin_boba_king.webp` / `skin_dark_alchemy.webp` / `skin_thunder_gambler.webp` / `skin_chill_mart.webp`）
  4. [x] 道具與 Spawner `3×3` 精靈表（茶飲 Lv.1~6 ＋ 煉丹 Lv.1~6 ＋ 3 款黑暗料理 ＋ 金雪克杯 ＋ 丹爐，全數置於 `public/assets/papercraft/items/`）
  5. [x] 盒庭核心資產（無人物純淨茶舖底圖 `diorama/alley_bg_empty.webp` ＋ 6 位全身紙雕立牌 `standees/standee_*.webp` ＋ 6 位頭像 `npcs/cust_*.webp`；獨立前景凳子／丹爐切件可視 E1 需要另補）

### 類型 C｜前端 HUD 與雙端版面重構（專屬：`src/components/hud/*`, `src/App.tsx`, `src/data/assetsManifest.ts`）
- [x] **C1 `[Feature]`**：重構 `src/components/hud/TopHud.tsx`：接入真實紙雕衣櫃／圖鑑／方孔銅錢圖示＋新增右上 `⋯` 未來功能紙摺展開抽屜（保留 `Noto Sans TC >= 12px` 與 `tabular-nums`）。
- [x] **C2 `[Feature]`**：更新 `src/data/assetsManifest.ts` 將 `H` 顧客紙雕頭像與 B2 茶飲／煉丹／黑暗料理／工作台接入實機（`OrderCards` 與 `CustomerAvatarSvg` 自動熱替換）。
- [x] **C3 `[Refactor]`**：於 `src/index.css`（`.qh-wood-tabletop`）接入真實無縫暖宣紙桌面貼圖，維持 `App.tsx` 手機大盤面比例與零橫向溢位。
- [x] **C4 `[Polish]`**：更新 `src/components/hud/JokerBar.tsx` 接入朱紅紙雕回收托盤（`ui_recycle_tray`）。

### 類型 D｜模組化主盤面 Skin 系統（專屬：`src/types/board.ts`, `src/data/starters.ts`, `src/components/board/GameBoard.tsx`）
- [x] **D1 `[Feature]`**：於 `src/types/board.ts` 與 `src/data/starters.ts` 擴充 `BoardSkinId` 與 `boardSkinId` 欄位，映射 4 大開局流派（`skin_boba_king` / `skin_dark_alchemy` / `skin_thunder_gambler` / `skin_chill_mart`）。
- [x] **D2 `[Feature]`**：於 `src/components/board/GameBoard.tsx` 實作流派主題外框／鉚釘／凹格真實紙雕貼圖（`skin_*.webp`）＋ `VOID` 挖空透出宣紙底。

### 類型 E｜盒庭來客演出與 PixiJS Y-Sorting（專屬：`src/components/diorama/*`）
- [x] **E1 `[Feature]`**：於 `src/components/diorama/TeaShopDiorama.tsx` 接入無人物純淨茶舖底圖（`alley_bg_empty.webp`）。
- [x] **E2 `[Feature]`**：讀取目前 `OrderCards` 未完成活躍訂單，於盒庭巷弄空位動態擺放波波與最多 3 位全身顧客紙雕立牌（Pure Ambiance，無文字氣泡，依 Y 軸深度 `zIndex` 排序）。

### 類型 F｜自動化驗收與 Git 流程（專屬：`src/data/assetsManifest.ts`, QA 指令）
- [x] **F1 `[Asset]`**：更新 `src/data/assetsManifest.ts` 將全數簽核紙雕資產設為 `approved`。
- [x] **F2 `[Feature]`**：執行全套 `AGENTS.md` DoD 驗收（`qa:ui`、`build`、`balance_sim.ts`、Python 自測、`qa:playtest` 與 `playtest_contact_sheet.png` 目視檢查）全數通過。
- [x] **F3 `[Refactor]`**：透過 PR/MR 合併 `feat/papercraft-art-direction` 回 `main`（已透過 PR #40 與 PR #41 合併完成）。

---

## 2.5 岔題記單收件匣（Parked / Backlog Inbox）

> 依 `AGENTS.md` 防偏移鐵律，實作中途發現的舊債、非阻斷 Bug 或延伸打磨點子一律記於此表，禁止直接岔題修改。

| 編號 | 任務類型 | 發現來源 | 簡述與影響範圍 | 狀態 |
|---|---|---|---|---|
| `P1` | `[Asset]` | 2026-12-07 盤點 | 補齊 `src/data/assetsManifest.ts` 剩餘 28 張紙雕 Placeholder（`starter_*` ×4、`booster_*`/`shop_slot_unlock` ×3、`joker_loan_shark_abacus` ×1、`void_*` ×4、`guide_*` ×4、`bubble_*` ×6、`char_*_base` ×5、`outfit_bobo_nightmarket` ×1）。因 `image-generator` 配額耗盡（HTTP 429，預計 2026-12-09 02:18 +08:00 重置），待重置後以 4 張精靈表批次補齊。 | `OPEN` |
| `P2` | `[Feature]` | 2026-12-07 盤點 | 核心合成玩法深化（擴充超越 1+1 線性合成的變化性，如茶底＋配料調飲／多階配方樹／空間連鎖）。 | `DONE` |

---

## 3. 已完成紀錄（Completed）

- **2026-12-09（`feat/three-25d-papercraft-diorama`：Three.js 2.5D 立體紙雕盒庭與互動盤面原型 `?mode=3d`）**：
  - 安裝 `three` 與 `@types/three`，於 `src/components/three/` 新增 `papercraftMeshFactory.ts`（`assetsManifest.ts` 貼圖快取與單鍵熱替換介面、程式化 `#FFF8EE` 奶油紙板裁切厚邊與背板陰影）、`ThreeSceneController.ts`（低 FOV 30° 微縮透視相機、雙端響應式俯角構圖、`PCFSoftShadowMap` 柔光與暖色霧效、2.5D 波波與顧客立牌呼吸／微晃動畫、不規則 `VOID` 挖空、流派盤面 Skin、`ICE`/`WEB`/`RUBBLE` 障礙與地形、Raycaster 點擊／拖曳／懸停高亮／彈跳動畫、完整 `dispose()` 釋放）及 `ThreeDioramaBoard.tsx`（狀態檢視列、3D 對齊投影之加料詞條／地形冷卻／`✨ 3合1`・`✨ 5合2` 懸浮按鈕、WebGL 降級退回）。
  - 於 `src/App.tsx` 透過 `React.lazy` 懶載入 `ThreeDioramaBoard` 避免膨脹預設 2D 主包；並於 `src/types/debug.ts`、`src/components/debug/debugJumpRegistry.ts`、`src/store/slices/debugSlice.ts`、`src/components/debug/DebugDrawer.tsx` 與 `src/components/debug/qiGameBridge.ts` 註冊 `diorama_3d` 跳轉目標、`?mode=3d` 初始化及 2D/3D 模式切換，通過 `qa:ui`、`build`、`qa:playtest` 與雙視口 Playwright 3D 實測。

- **2026-12-08（`feat/group-merge-interactive-selection`：兩段式 `3合1 / 5合2` 點選選格與確認模式）**：
  - 於 `src/engine/board.ts`、`src/store/*` 與 `src/components/board/GameBoard.tsx` 實作：點擊 `✨ 3合1` / `✨ 5合2` 後進入明確選取模式（壓暗無關格、已選格標示 `★1` 產出落點與 `✓2..5`、同群組未選格標示虛線框 `+選`），可自由點擊增減替換要消耗的格子，並在固定高度狀態列點擊「確認合成」或「取消」。

- **2026-12-08（`feat/group-merge-preview-and-dual-choice`：精準預覽群組消耗格＋5 格以上提供 `5合2` / `3合1` 雙選擇）**：
  - 於 `src/engine/board.ts` 抽共用 `selectMergeGroupConsumedCells`，讓 `findMergeGroupClusters`（`consumedCells3` / `consumedCells5`）與 `triggerMergeGroupCluster`（新增 `requestedMode?: '3_TO_1' | '5_TO_2'`）100% 同步。
  - 於 `src/store/*` 與 `src/components/board/GameBoard.tsx` 實作：僅高亮實際會被消耗的 3 格或 5 格；相鄰達 5 格以上時於代表格並排顯示 `✨ 5合2` 與 `✨ 3合1` 雙按鈕，懸停即時切換預覽該模式會消耗的格子。

- **2026-12-08（`fix/board-resize-on-drag`：修復拖曳材料時實戰小教練條卸載導致盤面跳動變大）**：
  - 於 `src/components/board/GameBoard.tsx` 將 `activeCoachMission` 顯示條件從 `phase === 'IDLE'` 放寬為所有盤面遊玩階段（`IDLE` / `DRAGGING` / `RESOLVING_MERGE` / `ENV_TICK` / `FEVER_ACTIVE`），消除拖曳與合併期間 `containerRef` 高度變化觸發的盤面縮放跳動，通過 `qa:ui`、`build` 與 `qa:playtest`。

- **2026-12-08（`feat/group-merge-confirm-and-daily-coach`：分離 `2合1` 與 `3合1 / 5合2` 確認按鈕＋Day 1–4 漸進式解鎖與實戰小教練條）**：
  - 於 `src/types/board.ts`、`src/data/stages.ts` 與 `src/data/guides.ts` 新增 `group_merge_3_5`、`toppings_system`、`special_brew_skills` 功能旗標，調整 Day 1–4 漸進式解鎖順序與 `DAY_GUIDES`（含 `visualFormula` 步驟公式），並新增 `DAY_COACH_MISSIONS` 實戰任務。
  - 於 `src/engine/board.ts` 與 `src/engine/index.ts` 將 `mergeOrSwapCells` 改為精準 `2合1`（含 `allowToppings` 門檻），新增 `triggerMergeGroupCluster` 專責 `3合1` / `5合2` 群組大合成，並於 `findMergeGroupClusters` 計算 `anchor` 格位。
  - 於 `src/store/*`、`GameBoard.tsx`、`DayGuideModal.tsx`、`qiGameBridge.ts` 與 `tools/balance_sim.ts` 實作 `triggerGroupMerge`、`✨ 3合1` / `✨ 5合2` 浮動確認按鈕、非阻斷式 `Board Coach Banner`（持久化於 `qi_hustle_coach_v1`、可跳過）、特調技能解鎖門檻與自檢／平衡模擬。

- **2026-12-08（`P2` 核心合成玩法深化：`3合1/5合2`、加料詞條與許願、雙模式特調、地形冷卻與免費整理次數）**：
  - 於 `src/types/board.ts`、`src/data/toppings.ts`、`src/data/recipes.ts`、`src/data/guides.ts` 新增 `ItemTopping`（`boba`/`iced`/`thunder`/`herbal`）、`SpecialBrewSkillId`（`clear_obstacles`/`restore_steps`/`thunder_enchant`）、`terrainCooldown`、`freeMovesLeft` 與詞條計分欄位。
  - 於 `src/engine/board.ts`、`src/engine/scoring.ts`、`src/engine/orders.ts` 實作 `findMergeGroupClusters`（3合1 賦予詞條 `×1.35` / 5合2 雙產出 `×1.6`）、單件上限 2 詞條向上繼承與地形／融冰沾染、特殊地形 3 步冷卻與 `tickBoardTerrainCooldowns` 遞減、`consumeSpecialBrewSkill` 3 種盤面技能、Day >= 2 訂單 45% 許願詞條（`×1.4 +1金`）以及免費整理 3 次後改扣 1 步。
  - 於 `src/store/*`、`GameBoard.tsx`、`OrderCards.tsx`、`qiGameBridge.ts` 與 `tools/balance_sim.ts` 完成狀態持久化、詞條徽章／冷卻角標／3合5合高亮／`整理 {freeMovesLeft}/3`／`🍹 喝掉發動技能` 按鈕與雙擊發動，並通過 `qa:ui`（0 violations）、`build`、`balance_sim`（4000 runs `KPI CHECK PASSED!`）與 `qa:playtest`（15 項自檢與 5 組 UI Audit 全過）。

- **2026-12-07（`feat/fever-free-spawn-and-balance`：重構 Fever 免步保連機制、收斂靈石連擊曲線與新增超額業績分紅）**：
  - 於 `src/engine/scoring.ts`、`src/engine/board.ts`、`src/engine/index.ts` 與 `src/types/board.ts` 匯出 `FEVER_CONFIG = { durationMs: 8000, maxFreeSpawns: 8, scoreMult: 1.5 }`，調整 `COMBO_SCORING_CONFIG` 為分段遞減連擊倍率（1–5 連 `+0.35`、6 連起 `+0.15`、封頂 `6.0x`）、`mergeBaseScoreFactor = 0.12`、`orderComboScale = 0.25`、`feverMergeMult = 1.5` 與交單 `feverMult = 1.5`；`tapSpawner` 支援 `freeSpawn?: boolean`（免檢透支且不扣步），`mergeOrSwapCells` 於 Fever 期間 `feverDelta = 0`；`calculateStageSettleGold` 新增 `overTargetBonus`（每超額 25% +1 金、上限 +5 金）。
  - 於 `src/store/*` 正交化 Fever 狀態（維持 `phase: 'IDLE'` 不鎖盤面、新增 `feverFreeSpawnsLeft` 與 `tickFever`、移除 `feverTapCell` 直接升級道具行為、前 8 次點工作台免步保連並播 `sfx_shaker_shake`、Fever 期間交單不充能、`checkImmediateSettlement` 於仍有免步與空格時不提前判負、Debug `fever` 跳轉同步）。
  - 同步更新 `GameBoard.tsx`、`TopHud.tsx`、`App.tsx`、`StageSettleModal.tsx`（顯示超額業績分紅明細）、`guides.ts`、`qiGameBridge.ts`（新增 Fever 免步無自充能與超額分紅上限自檢）與 `tools/balance_sim.ts`（4000 局模擬：Softlock `0.0%`、Day 1–3 `100.0%`、Day 5 `100.0%`、Day 7 `28.5%`、`comboMergeScoreShare: 10.3%`、`KPI CHECK PASSED!`）。

- **2026-12-07（`feat/debug-section-jump-rule`：訂立 Debug 快速跳轉開發規範並補齊全區段一鍵跳轉）**：
  - 新增 `src/types/debug.ts` 與宣告式註冊表 `src/components/debug/debugJumpRegistry.ts`，涵蓋流程（`title`、`starter_select`、`stage_settle_win`、`stage_settle_lose`、`shop`）、玩法（`day_1`、`day_7_boss`、`endless`、`fever`）與功能頁（`gacha`、`recipe_book`、`day_guide`、`art_sandbox`）共 13 個跳轉目標。
  - 於 `src/store/slices/debugSlice.ts` 實作 `debugJumpSection`：自動清除衝突彈窗／覆蓋層，補齊「立即可測」預設資源（如商店補 500 金、扭蛋補 10 券）且以 `Math.max` 保留既有較高資源。
  - 升級 `src/components/debug/DebugDrawer.tsx`（分類快速跳轉按鈕、點擊後自動收合、支援 `?debug=1&jump=<id>` 開頁直達）與 `src/components/debug/qiGameBridge.ts`（`getJumpTargets`、`sendAction('jumpSection', '<id>')` 及 `debug_jump_registry_valid` 自檢）。
  - 將「Debug 快速跳轉規範」寫入 `AGENTS.md`（Section 2 與 Section 4 DoD）、`src/components/AGENTS.md` 與 `.agents/skills/qi-qa-verify/SKILL.md`，並通過 `qa:ui`、`build` 與 `qa:playtest`。

- **2026-12-07（`polish/clean-sfx-and-cozy-bgm`：消除 SFX 削波破音並重編 16 小節耐聽主 BGM）**：
  - 於 `tools/audio_pipeline.py` 移除 `tanh` 非線性削波改為純線性峰值保護（`peak_limit=0.84`），調整目標響度為 SFX `-14 dBFS` / BGM `-17 dBFS`，並移除 `ui_click`、`item_pickup`、`item_drop`、`merge_pop`、`ice_crack`、`web_break` 與 Karplus 撥弦的刺耳高頻白噪音。
  - 將 `bgm_shop_day` 重編為 **16 小節（86 BPM、約 44.6 秒無縫循環）** A–A'–B–C 四段式編曲，加入溫潤 Rhodes 電鋼琴和弦、留白竹笛與稀疏古箏點綴；全部 52 筆音檔重新匯出（`2.4M`），通過 `--self-test`。

- **2026-12-07（`polish/papercraft-warm-audio-synth`：升級 `$0` 音色為台味手作紙雕立體聲暖音）**：
  - 於 `tools/audio_pipeline.py` 新增立體聲暖木早期反射（`add_warm_room_stereo`）、Karplus-Strong 撥弦合成（`synth_karplus_plucked`）與紙卡翻摺摩擦質感（`synth_paper_rustle`）。
  - 通過 `--self-test`（`AUDIO_PIPELINE_SELF_TEST_OK`）並重新匯出全部 52 筆 `.webm`/`.mp3`（共 `1,483.5 KB`，`1.6M`）。

- **2026-12-07（`feat/audio-system-wiring-and-settings`：音效系統全曲/全 SFX 接線、預載、競態修復與聲音設定面板）**：
  - 於 `src/audio/audioManager.ts` 新增 `bgmStopTimers` 修正快速切曲誤停 Bug，於 `unlock()` 預載全部 20 筆 SFX 消除首次退回合成音突變，並匯出 `resolveStageBgm`。
  - 於 `src/App.tsx`、`src/components/modals/ShutterOverlay.tsx` 與 `src/store/slices/boardSlice.ts` 接入全 6 首 BGM（`bgm_title`、`bgm_shop_day`、`bgm_boss_day7`、`bgm_night_endless`、`bgm_fever_shaker`、`bgm_gacha`）與結算 `duckBgm`。
  - 於 `src/store/slices/boardSlice.ts` 與 `src/components/modals/DialogueModal.tsx` 補齊 `sfx_ice_crack`、`sfx_web_break`、`sfx_shaker_shake` 與 4 種角色表情語氣音。
  - 於 `src/components/hud/TopHud.tsx` 右上 `⋯` 抽屜實作靜音、BGM／SFX 音量滑桿與同步 `useGameStore` 的觸覺震動開關。

- **2026-12-07（`fix/diorama-board-framing`：清理盒庭殘留灰盒疊層與盤面／道具雙層外框）**：
  - 於 `src/components/diorama/TeaShopDiorama.tsx` 將 PixiJS 灰盒假櫃台、`CharacterRigContainer` 雪人佔位、頂部 SVG 燈籠牌匾與底部名牌木條限定僅在 `!useRealBg` 回退模式顯示，並微調波波與來客立牌於 `alley_bg_empty.webp` 的站位比例。
  - 於 `src/components/board/GameBoard.tsx` 與 `src/data/assetsManifest.ts` 將 4 款 `512×512` 實圖紙雕托盤（`skin_*.webp`）作為主盤面整體外框底，並裁切 `160×160` 對應內層紋理（`skin_*_cell.webp`）作為內格凹槽貼圖，搭配無框浮貼實圖道具與無框拖曳浮層；並依實測托盤斜壁寬度以 `TRAY_BEZEL_RATIO = 0.122` 比例定錨，確保所有網格精準落於托盤內凹平面內。
  - 於 `src/components/hud/TopHud.tsx`、`src/components/hud/JokerBar.tsx`、`src/components/hud/OrderCards.tsx`、`src/App.tsx` 與 `src/components/board/GameBoard.tsx` 完成 9-slice `border-image`（`ui_day_plaque` / `ui_order_card_bg`）、等比定寸膠囊（`ui_pill_steps` / `ui_pill_coin`）、站立式紙牌法寶架、盒庭立體木框、修復 `交單計分` 對比度，並接入全新產出之 3D 紙雕障礙物（`obstacle_ice` / `web` / `rubble`）、地形（`terrain_spirit_vein` / `scorched` / `toxic_mist`）與四角掛件（`board_ornament_lantern` / `leaf`），同時修補 `skin_boba_king.webp` 底圖殘留燈籠。
  - 進一步於 `src/index.css` 新增紙雕立牌輪廓陰影（`.qh-papercraft-standee` / `-lg` / `-active`），移除 `JokerBar` 實圖法寶白背框改以無框刀模公仔站立於木架、合併 `GameBoard` 單一固定高度狀態＋連擊條、對齊雙欄底線（`App.tsx` / `OrderCards.tsx`）、修復 `TopHud` `×` 符號陰影錯位，並將主盤面升級為高解析三層向量紙雕木框與內凹刀模卡槽（含盤面道具／障礙物／拖曳幽靈立牌邊緣與接觸陰影）。
  - 裁切 `alley_bg_empty.webp` 右側失焦前景牆並抽取同像素鎖定之 `alley_counter_fg.webp`（`diorama_counter_fg`），讓波波立牌站進櫃檯內側並由前景櫃檯自然遮擋下半身；同步 `src/engine/orders.ts` 5 位紙雕顧客與不重複抽選，使盒庭 3 位來客立牌與下方 3 張訂單 1:1 對應；收緊桌面盒庭高度（`aspect-[430/168]`）與訂單卡片間距避免溢位；柔化 `SPIRIT_VEIN`（×1.5）等特殊地形底圖對比；並為 `JokerBar` 補上滑鼠懸停即顯說明與即時拖曳跟手／目標槽位高亮。
  - 修補 `alley_bg_empty.webp` 右上方景深散景模糊並局部銳化右側石板巷弄；將桌面版盒庭改為 `flex-1 max-h-[280px]` 放大顯示比例、訂單區改為 `shrink-0` 防止擠壓；並調整波波（`left: 39%, bottom: 29%, h-[65%]`）貼齊櫃檯內側、3 位來客立牌依遠近透視（`h-[66%]`～`74%`）沿石板路斜向排隊點餐。
  - 修正盒庭 3 位來客立牌等距斜率（`bottom: 4% / 11% / 18%`、`h-[62%] / 59% / 56%`）使雙腳確實踏於綠色石板地不懸空；將 `JokerBar` 觸發計分與未觸發跳字改為向木架下方彈出（`top-[calc(100%+6px)]`）並為桌面右欄增加 `lg:pt-2.5` 避免頂部裁切；並製作 `public/favicon.png` 與 `public/apple-touch-icon.png` 接入 `index.html`。
- **2026-12-06（Option A：連擊不間斷系統實作與調參）**：
  - 於 `src/types/board.ts` 與 `src/data/jokers.ts` 新增 `JokerComboRule` 聯集與 10 張白話規則法寶（零抽象術語），擴充 `MergeOrSwapResult` 與 `ActiveRunSnapshot`。
  - 於 `src/engine/scoring.ts`、`src/engine/board.ts`、`src/engine/orders.ts` 實作無頭 `COMBO_SCORING_CONFIG`、合成直接計分、工作台斷連／保連、退步上限與交單連擊加成。
  - 於 `src/store/*` 與 `src/components/debug/qiGameBridge.ts` 整合連擊狀態、音階遞升音效與 3 項連擊自動化自檢。
  - 於 `src/components/board/GameBoard.tsx` 新增盤面上緣連擊狀態條、拖曳懸停目標預覽（`+score ×mult`）、單格合成漂浮氣泡與工作台 2 連擊以上「斷連／保連%」角標。
  - 更新 `tools/balance_sim.ts` 連擊策略模擬並完成 `COMBO_SCORING_CONFIG` 調參與全套 DoD 驗證。
- **2026-12-06（規則與技能重構）**：
  - 將根目錄 `AGENTS.md` 精簡為核心紅線＋`Game Dev Task & Anti-Drift Protocol`（7 大單一任務類型、智慧 3 行 Triage、階段鎖定、岔題只記單、三振重開）。
  - 依目錄邊界下放建立 `src/engine/AGENTS.md`、`src/components/AGENTS.md`、`tools/AGENTS.md`。
  - 於 `.agents/skills/` 建置 5 個按需載入技能：`qi-qa-verify`、`qi-papercraft-asset-pipeline`、`qi-pixijs-diorama`、`qi-game-feel-audio`、`qi-roguelike-balance`（後三者由 `awesome-gamedev-agent-skills` 精選裁剪並本地化）。
  - 升級 `PROGRESS.md` 單一 SSOT，補齊任務類型標籤與 `2.5 岔題記單收件匣（Parked）`。
- **2026-12-07（D1–D2 盤面 Skin ＋ E1–E2 盒庭來客立牌 ＋ F2 全套 DoD 驗收通過）**：
  - 於 `src/types/board.ts`、`src/data/starters.ts`、`src/components/board/GameBoard.tsx` 完成 4 大開局流派模組化盤面 Skin 切換與 `VOID` 透出宣紙底實作。
  - 於 `src/components/diorama/TeaShopDiorama.tsx` 接入 `alley_bg_empty.webp` 與波波／活躍訂單顧客全身立牌（Pure Ambiance，無氣泡，Y 軸深度 `zIndex` 排序）。
  - 全套 DoD 5 關卡通過：`qa:ui` 0 違規、`build` 零錯誤、`balance_sim`（4000 局）死局率 `0.0%` / Day 1–3 通關率 `99.8%`、`ASSET_TOOLS_OK` + `ASSET_PIPELINE_SELF_TEST_OK`、`qa:playtest`（`390×844` / `1280×800` / `800×600`）零錯誤且 `uiAudit` 全過。
- **2026-12-06（B2 第二／三批全套貼圖 ＋ C1–C4 前端紙雕熱替換）**：
  - 產出並切圖 **B2 第二／三批共 26 張 WebP**（`alchemy_1..6`、`dark_scalp_tea`、`dark_stinky_elixir`、`ui_joker_shelf`、4 款盤面 Skin `skin_*`、無人物純淨盒庭底圖 `alley_bg_empty.webp`、6 位全身立牌 `standee_*.webp`、6 位頭像 `npcs/cust_*.webp`），經 `b2_batch2_3_qa.png` 雙色底檢視全數乾淨無洋紅／白邊。
  - 更新 `src/data/assetsManifest.ts`、`src/index.css`、`src/components/hud/TopHud.tsx`（含 `⋯` 擴充抽屜）、`src/components/hud/JokerBar.tsx` 完成 **C1–C4** 實機接入，並通過 `npm run qa:ui`（`violationCount: 0`）與 `npm run build`。
- **2026-12-06（B1 `--no-outline` 與 B2 第一批正式紙雕貼圖）**：
  - 確認 `H-customer-portraits-sheet.jpg` 角色頭身比例定案（波波 Q 版＋顧客 2.5 頭身對比）。
  - 於 `tools/asset_pipeline.py` 新增 `--no-outline` 參數與自測斷言，通過 `--self-test`（`ASSET_PIPELINE_SELF_TEST_OK`）。
  - 鎖定 `golden_style_ref.png`（`A`）＋ `D-tea-icons-material.jpg`（`D`）產出並切圖 **B2 第一批共 19 張透明/無縫 WebP**：`paper_desk_tile.webp`、9 張茶飲與工作台（`tea_1..6` / `spawner_tea` / `spawner_alchemy` / `dark_thunder_boba`）、9 張 UI 零件（木牌匾、衣櫃／圖鑑／`⋯` 按鈕、步數／方孔銅錢膠囊、朱紅回收盤、訂單底卡、朱紅交單章），經 QA 雙色底圖檢視無洋紅殘留與白貼紙邊。
- **2026-12-06（Gate 3 鎖定與 Wave 4 定案：`A2`）**：
  - 人工簽核以 `A-teashop-afternoon.jpg` 鎖定為 `raw_assets/golden_style_ref.png`，更新 `ART_GATE_STATUS.json` 為 `GATE_3_GOLDEN_LOCK`（`batchUnlocked: true`、`approvedByHuman: true`）。
  - 更新 `src/data/art_tokens.json` 鎖定 `styleInputRefs`（`golden_style_ref.png`＋`D-tea-icons-material.jpg`）、新增 `forbiddenStyleRefs`（禁掛 `L`/`K2`/`paper-ui.jpg`/舊版水粉圖）並強化禁止高飽和螢光色之 `negativePrompt`。
  - 完成 Wave 4 定案概念圖 `K2`（手機 9:16）與 `L`（桌機 16:9）作為版面結構參考。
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
