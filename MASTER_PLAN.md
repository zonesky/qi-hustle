# 《煉氣打工仔：巷口靈茶舖》（Qi Hustle）開發總計畫書

* **文件版本**：`v1.8.1`（最終定稿版）
* **中文名稱**：煉氣打工仔：巷口靈茶舖
* **英文名稱**：Qi Hustle
* **GitHub Repo / 部署前綴**：`qi-hustle`
* **專案定位**：2.5D 台味市井修仙盒庭 × 可變不規則盤面 Merge-2 × 《小丑牌》式起局構築與無盡模式 × 好友共鬥合作
* **預算約束**：**$0 額外支出架構（僅使用既有 AGY AI Pro）**
* **目標平台**：Web 優先（手機 9:16 單手操作體驗為主，桌機置中相容，支援 PWA）

---

## 1. 世界觀、敘事規範與角色定案

### 1.1 融合世界觀與防偏移紅線（`src/data/narrative/worldview_rules.json`）
* **核心調性**：「過度商業化的台味市井修仙界」×「吉伊卡娃式底層社畜求生」×「胸毛公寓式粗線條微廢顏藝」×「台灣早期《便利商店》街景互動與《瘋狂搖搖杯》雪克爽感」。
* **台味修仙詞彙轉換表（Lexicon）**：
  * 機車違停開單 → `飛劍違停貼紅單`
  * 珍珠奶茶 / 手搖飲 → `靈珠仙奶 / 渡劫快樂水`
  * 雞腿便當 → `靈米特大雞腿便當`
  * 房租 / 貸款 → `洞府月租 / 靈石學貸`
  * 考證照 / 升遷 → `煉氣三層打工檢定`
  * 飛升成仙 → `上界 24H 無薪發電實習`
* **文案生成紅線**：
  * 嚴禁文言文與中二殺戮台詞（如「本座滅你滿門」）。
  * 單句對話硬限制 **≤ 35 中文字**（防手機 9:16 氣泡破版）。
  * 劇情四拍結構：底層痛點起手 → 修仙荒誕反差 → 顏藝崩壞吐槽 → 溫馨／好笑收尾，結尾須埋入 1 個八卦彩蛋或 `LoreClue` 主線伏筆 ID。
  * 表情與氣泡嚴格使用強型別 Enum：`ExpressionId = 'deadpan' | 'sparkle' | 'crying' | 'rage_shake' | 'blush_drunk' | 'petrified'`；`BubbleIcon = 'none' | 'exclamation' | 'sweat' | 'heart' | 'money' | 'anger' | 'music'`。

### 1.2 核心班底（雙主角 × 三位親友團，全獨立素體）
| 角色 ID | 名稱與性別 | 代名詞 | 獨立素體特徵與視覺錨點 | 局內功能 / 專屬鎮店之寶（Joker） |
| :--- | :--- | :---: | :--- | :--- |
| `bobo` | **波波**（女） | 她 | **門面可愛主角**。矮圓 Q 彈麻糬少女感、閃亮大眼與微暈腮紅；遇險瞬間切換大滴淚珠崩壞顏藝。 | 外場賣萌拉高滿意度、延長奧客寬限時間 |
| `ahong` | **阿宏**（男） | 他 | **嗜愛便當主理**。微駝背社畜男生站姿、道袍混搭綠圍裙、腰掛特大雞腿便當盒；認命死魚眼。 | 後廚產出與《瘋狂搖搖杯》Fever 核心；過關便當開箱彩蛋 |
| `dandan` | **旦旦**（女） | 她 | **貴氣逼人金主**。高挑時髦的富婆名媛站姿、華麗皮草道袍、踩貼滿水鑽的違停飛劍；愛坐紅塑膠凳吃瓜。 | **`【旦旦的黑卡飛劍】`**：交 Lv.5+ 單有 30% 機率收益 ×2.5 |
| `mimi` | **米米**（女） | 她 | **嗜酒八卦酒仙**。微醺歪斜軟爛少女站姿、雙頰泛紅、抱著比頭還大的 58 度靈氣不鏽鋼保溫杯。 | **`【米米的無限酒壺】`**：每 4 步微醺化茶飲，合併跳階＋黑暗料理 ×2 |
| `danny` | **丹尼**（男） | 他 | **愛貓同志天菜**。寬肩精實胸肌輪廓的帥哥比例（粗線條反差版）、微開道袍領口、肩趴軟爛靈貓。 | **`【丹尼的招財貓團】`**：每 5 步自動吸合低階物＋串門補 40% Fever |

### 1.3 一週關卡架構（Day 1 ～ Day 7 → 24H 無盡大夜班）
| 天數 | 主題與登場角色 | 業績目標 / 步數 | 盤面形狀與障礙機制 |
| :--- | :--- | :---: | :--- |
| **Day 1** | 師父跑路欠債（波波、阿宏、包租婆靈龜） | `300` / 25 步 | 缺角破茶桌（`5×6`）＋ 蜘蛛網格 |
| **Day 2** | 高冷劍仙假髮危機（旦旦登場） | `850` / 28 步 | 標準木桌 ＋ 破瓦礫 ＋ 聚靈脈格（×1.5） |
| **Day 3** | 雷劫梅雨季與違停飛劍（丹尼登場） | `2,200` / 30 步 | 雷擊焦土格（茶飲澆熄換 Fever）＋《瘋狂搖搖杯》 |
| **Day 4** | 煉丹房爆炸逃亡（米米登場） | `5,500` / 30 步 | 毒霧蔓延格（黑暗料理 ×3）＋ 好友整人外送 |
| **Day 5** | 寒冰停電夜與飛升黑幕玉簡（全員支援） | `15,000` / 32 步 | 中空八卦陣（`7×7`）＋ 冰封鎖定格（碰撞破冰） |
| **Day 6** | 大胃王妖獸團購襲擊（全員混戰） | `40,000` / 35 步 | 雙島木橋桌（`6×7`）＋ 移動搗蛋小妖 ＋ 飛劍支援 |
| **Day 7** | 月終大劫 × 煉氣三層檢定考（Boss 關） | `120,000` / 35 步 | 複合終極地形（焦土＋冰封＋雙靈脈）→ **解鎖無盡與共鬥** |

---

## 2. 系統架構與 $0 技術棧

### 2.1 全棧零成本選型
| 層級 | 技術選型 | 關鍵約束 |
| :--- | :--- | :--- |
| **前端框架** | React 18+ / TypeScript / Vite / Tailwind CSS / Framer Motion | 嚴格 TypeScript；UI 與無頭邏輯徹底解耦 |
| **2.5D 場景** | **PixiJS v8**（偽 2.5D 等角分層 ＋ `sortableChildren` Y-Sorting） | 放棄 3D 建模；角色採靜態分件 ＋ 程式果凍彈跳 |
| **狀態管理** | **Zustand** ＋ 純 TS 無頭引擎（`src/engine/`） | 引擎零 React/DOM 依賴，支援 Node 無頭千局測試 |
| **音訊引擎** | **Howler.js** ＋ Web Audio API 程式合成器（`synthSfx.ts`） | 首次點擊解鎖、`visibilitychange` 切頁靜音、音量閃避 |
| **雲端與連線** | **Firebase Spark 免費版**（Auth + Firestore + RTDB） | 單文件存檔＋Dirty Flag 節流；共鬥房用完即毀 |
| **託管部署** | **Cloudflare Pages**（PWA） | 免費不限流量；首屏靜態資源壓在 `3MB` 以內 |

### 2.2 手機 Web 硬性視口規範
* 採 9:16 直式為主（桌機置中 `max-w-[430px]`）；高度鎖定 `100dvh`、`overscroll-behavior: none`。
* 盤面容器鎖定 `touch-action: none`、`user-select: none`；拖曳使用原生 Pointer Events 搭配 `transform: translate3d()`。

### 2.3 專案目錄結構
```text
qi-hustle/
├── MASTER_PLAN.md               # 本開發總計畫書
├── AGENTS.md                    # Swarm 強制規範與檔案寫入鎖定邊界
├── PREFLIGHT_SETUP.md           # 環境、工具、MCP 與啟動手冊
├── ART_GATE_STATUS.json         # 美術批次量產鎖（預設 batchUnlocked: false）
├── tools/                       # 本機免費自動化腳本（Python / TS）
│   ├── requirements.txt         # pillow, numpy, rembg, pydub
│   ├── asset_pipeline.py        # 3×3 切圖 + #FF00FF 洋紅/rembg 複合去背 + Union BBox 對齊 + 暖色 LUT + 2px #4A3525 外框 + WebP
│   ├── qa_contact_sheet.py      # 48×48px 手機盤面縮圖辨識度驗收器
│   ├── paperdoll_qa.py          # 紙娃娃 20 組隨機混搭防穿模驗收器
│   ├── audio_pipeline.py        # LUFS 響度標準化 + 無縫 Loop + Audio Sprite 打包
│   ├── playtest_qa.ts           # Playwright 390×844 無頭試玩 + 原子快照還原驗收器
│   └── balance_sim.ts           # 無頭千局貪婪 Bot 數值與死局率驗收器
└── src/
    ├── types/                   # 強型別契約（board, narrative, cosmetics, audio, database）
    ├── data/                    # 資料驅動設定檔（items, recipes, starters, jokers, stages, gacha, tuning, art_tokens, assetsManifest, narrative/）
    ├── engine/                  # 純 TS 無頭核心（prng, gridEngine, jokerPipeline, orderGenerator, feverSystem）
    ├── audio/                   # audioManager.ts (Howler) + synthSfx.ts (Web Audio 動態升調)
    ├── services/                # firebase.ts, saveService.ts, coopSync.ts, shareService.ts
    ├── store/                   # useGameStore.ts + slices/ (lifecycle, board, economy, debug) 領域切片 + 原子快照
    └── components/              # diorama/ (PixiJS), board/, hud/, modals/, debug/ (?debug=1), sandbox/ (/art-sandbox)
```

---

## 3. 核心玩法與防重構引擎規格

### 3.1 單局循環、長線留存與多人共玩
* **單局結構**：選擇起局流派（巷口手搖霸主 / 黑心煉丹地下室 / 雷劫賭徒小吃攤 / 佛系摸魚便利店）→ Day 1～7 階段關卡（過關進批發市場構築 5 槽位 Joker 與升級食譜）→ 24H 無盡大夜班。
* **長線留存**：8 階煉氣檢定難度（每階疊加搞笑負面詞綴）、局外靈石翻修茶寮解鎖深度八卦、每日零點固定 `YYYYMMDD` 種子排行榜（Daily Seed）。
* **多人共玩**：2～4 人宗門大團單共鬥（RTDB）、右側「飛劍外送格」跨盤調貨、5 秒內連線雪克共振、Base64 零後端 Seed 戰報卡、黑暗料理整人外送。

### 3.2 步數成本與防死局（Anti-Softlock）
* **動作成本**：**點擊工作台產出 = `-1 步`**；合併、跨線黑暗料理、交付訂單、移動交換、拖入回收廚餘桶 = **`0 步`**。
* **防死局逃生閥**：
  1. 左下角常駐「回收廚餘桶」（銷毀未鎖定物換 `+1` 零用錢）。
  2. 每次回到 `IDLE` 執行 `detectSoftlock()`：若無空位且無合法合併／交單，高亮回收桶；若遭障礙完全鎖死，自動觸發每關限 1 次的「阿宏翻桌重排」（震碎 2 障礙並清 2 格）。
  3. `stepsLeft === 0` 時不強制判輸，允許收割完場上所有 `0 步` 合併與訂單後才結算。

### 3.3 雙軌計分公式與商店經濟
* **統一公式**：
  $$\text{最終業績} = \left(\text{基礎靈石} + \sum \text{加法靈石}\right) \times \left(\text{基礎倍率} + \sum \text{加法倍率}\right) \times \prod \text{乘法倍率}$$
* **結算順序**：品項與食譜基礎值 → 盤面地形加成（聚靈脈 `×1.5` / 毒霧黑暗料理 `×3.0`）→ **Joker 槽位 `0 → 4` 由左至右依序觸發（UI 必支援左右拖曳排序）** → Fever／共振倍率。
* **雙貨幣分離**：
  * **營業業績（Stage Score）**：每關歸零，僅用於突破當日業績門檻。
  * **手頭零用錢（Shop Gold）**：單局累計；來源為過關底薪 `+5` ＋ 剩餘步數獎金（每 3 步 `+1`）＋ 存款利息（每 5 金 `+1`，上限 `+5`）＋ 賣出 Joker（50%）。定價：Joker `4/6/8 金`、食譜升級 `3 金`、重骰首抽 `2 金`（遞增 `+1`）。

### 3.4 彈性不規則盤面（`src/types/board.ts`）
* **Bounding Box ＋ `VOID` 遮罩**：以 `asciiMap: string[]` 定義任意尺寸與形狀（`_` VOID、`.` NORMAL、`V` SPIRIT_VEIN、`W` WEB、`I` ICE），並支援 `voidDecorations` 在鏤空處擺放視覺彩蛋。
* **引擎防呆紅線**：`getNeighbors()` 剔除 `VOID`；隨機掉落、雷擊、死局偵測僅操作快取的 `playableCells`；Joker 空格加成嚴禁計入 `VOID`；跨關變形時保留物自動映射至最近合法空格。
* **手機自適應縮放**：單邊上限 **`8`（最大 `8×8`）**；透過 `ResizeObserver` 即時計算 `cellSize = min(floor(W/cols), floor(H/rows), 64px)`（6.1 吋手機單格不低於 `42px`）。廢除固定盤面大底圖，採獨立木磚 Tile 拼貼渲染。

### 3.5 全局 9 狀態 FSM、單線程佇列與原子快照
* **FSM 狀態**：`TITLE_LOCKED` | `DIALOGUE_LOCK` | `IDLE` | `DRAGGING` | `RESOLVING_MERGE` | `ENV_TICK` | `FEVER_ACTIVE` | `SHOP_PHASE` | `STAGE_SETTLE`。
* **拖曳保護鐵律**：處於 `DRAGGING` 或 `RESOLVING_MERGE` 時，所有環境與連線事件（雷擊、小妖移動、飛劍外送、小賊、劇情）一律壓入 `pendingQueue[]`，嚴禁直接修改盤面；待切回 `ENV_TICK` 才逐筆播完動畫（`~300ms`）後返回 `IDLE`。
* **防手機殺背景（原子快照）**：每次回到 `IDLE`，同步將 `board`、`jokers`、`stepsLeft`、`shopGold` 與 **`prngState`（PRNG 內部索引）** 寫入 `localStorage`，確保重整 100% 還原且防 S/L 洗牌。

### 3.6 動態訂單、PRD 保底、FTUE、手機微交互與除錯面板
* **三槽位動態訂單**：Slot 1 快單（Lv.2～3）、Slot 2 主力單（隨天數升至 Lv.5）、Slot 3 懸賞/黑暗料理單；強制過濾 `activeSpawners` 白名單。
* **PRD 保底**：工作台副產物基礎 15%，每未出 +15%（第 6 次必出）；商店連骰 2 次未出同流派 Joker，第 3 次必出。
* **漸進式 UI 揭露（FTUE）**：依 `unlockedUiFeatures` 隨 Day 1～7 逐步解鎖 Joker 架、Fever 條、圖鑑與飛劍格（解鎖過後第 2 輪直接全開）。
* **No-Hover 觸控與爽感回饋**：`移動 < 8px && 按壓 < 150ms` 觸發單擊檢視精簡資訊條；`>= 8px` 進入 `DRAGGING`。盤面閒置 5 秒高亮一組可合併物；合併/破冰/雪克觸發 `navigator.vibrate(15)`（可關閉）；交單逐格高亮 5 個 Joker（每格 `180ms` ＋ 動態升調音效，點擊可加速跳過）。
* **開發者除錯控制台（`?debug=1`）**：僅於 `import.meta.env.DEV` 或 `?debug=1` 動態載入（正式版 Tree-Shaking 移除），提供一鍵跳天數、生成道具/障礙/Joker、加步數/金幣/Fever、觸發劇情/死局與清存檔。

---

## 4. 紙娃娃換裝、音訊、登入與雲端資料庫規格

### 4.1 8 層獨立素體紙娃娃（純外觀零數值）
* **一人一專屬素體**：畫布 `256×256px`、彈跳原點 Pivot `(128, 224)`，禁止共用公版人形。
* **Z-Index 圖層**：`10 mount` → `20 aura_back` → `30 body_base` → `40 outfit`（角色專屬，`replacesBaseBody: true` 零穿模）→ `50 expression`（純 SVG 直連劇本 Enum）→ `60 face_acc` → `70 headgear` → `80 held_prop` / `pet_follower`。
* **通用混搭**：6 大配件槽透過 `AnchorTransform { x, y, scale, rotation }` 全角色通用。

### 4.2 音訊聖經與兩階段登入演出
* **音訊清冊**：6 首無縫 Loop BGM（`bgm_title`, `bgm_shop_day`, `bgm_fever_shaker`, `bgm_boss_day7`, `bgm_night_endless`, `bgm_gacha`）＋ 19 類 `SfxId`；連擊與 Joker 觸發動態調高 `playbackRate`（`1.0 → 1.6`）。
* **拉鐵捲門解鎖**：待機頁顯示半開鐵捲門與【點擊拉門開張】→ 點擊瞬間喚醒 `AudioContext`，播放鐵捲門聲 ＋ 國風便利店叮咚聲 ＋ 淡入 `bgm_title`，並利用 `1.2s` 動畫並行完成 Auth 與讀檔。

### 4.3 Firebase Spark `$0` 帳號與資料庫
* **無痛帳號**：進站自動 `signInAnonymously()`；Day 1 通關或開社交時引導 `linkWithRedirect` 綁定 Google 轉正；配發 6 碼短好友 ID（如 `BOBA-7414`）；跨裝置衝突彈出進度二選一。
* **Firestore 集合**：`users/{uid}`（單一 `PlayerSaveDocument`，含 `schemaVersion`）、`users/{uid}/inbox/{mailId}`、`friendCodes/{shortCode}`、`publicProfiles/{uid}`、`leaderboards/endless` & `daily_{YYYYMMDD}`。
* **省流與共鬥容錯**：平時僅寫 `localStorage`，僅在「過關結算、抽扭蛋、換裝、領信、手動同步」5 節點寫入 Firestore（Dirty Flag）。RTDB 共鬥房掛載 `onDisconnect()`，房主斷線逾 `15s` 自動移交，外送飛劍逾 `5s` 未 ACK 自動退回。

---

## 5. 美術簽核閘道與 $0 管線

* **鎖定色盤**：全局手繪描邊 **`#4A3525`**（嚴禁純黑 `#000000`）；宣紙 `#F7EFE2`、原木 `#C89B6E` / `#8C5E35`、朱紅 `#E85D4A`、靈金 `#F4B942`。AI 生圖一律鎖定 `src/data/art_tokens.json` 並採用 **`#FF00FF` 純洋紅鍵值 ＋ `rembg` 複合去背 ＋ Union Bounding Box 對齊**（避免吃掉茶葉與阿宏綠圍裙）。
* **灰盒先行 ＋ 三道簽核鎖（`ART_GATE_STATUS.json`）**：`src/data/assetsManifest.ts` 支援 `status: 'placeholder' | 'approved'` 單資產漸進熱替換：
  1. **Gate 1（`/art-sandbox`）**：僅產 1 隻波波素體 ＋ 2 表情 SVG、茶飲 Lv.1/3/5 `48×48px` 縮圖、1 組基礎 UI、1 塊局部街景。
  2. **Gate 2**：依 5 維度（描邊、色溫、48px 辨識度、顏藝、材質）微調收斂。
  3. **Gate 3（Golden Lock）**：寫死 `art_tokens.json`、存 `raw_assets/golden_style_ref.png`，將 `batchUnlocked` 改為 `true` 後始得批量產出。

---

## 6. AGY Swarm 分工與 Phase 1 驗收標準

| Sub-Agent | 專屬寫入邊界（Owned Paths） | 唯讀參考 | Phase 1 核心任務 |
| :--- | :--- | :--- | :--- |
| **Agent A（Architect & Data）** | `src/types/*`, `src/data/*`, `ART_GATE_STATUS.json` | `MASTER_PLAN.md` | 全部 TS 介面、Day 1～3 關卡（含不規則 ASCII 地圖）、2 產線、3 黑暗料理、10 Joker、5 人人設（含性別）與 Day 1～3 劇本 |
| **Agent B（Headless Engine）** | `src/engine/*`, `tools/balance_sim.ts` | `src/types/*`, `src/data/*` | `prng`（可序列化）、`gridEngine`（VOID/死局/回收）、`jokerPipeline`、`orderGenerator`、千局模擬驗收 |
| **Agent C（Store & Mobile UI）** | `src/store/*`, `src/components/board/*`, `src/components/hud/*`, `src/components/modals/*`, `src/components/debug/*`, `src/App.tsx` | `src/types/*`, `src/data/*`, `src/engine/*` | 9 狀態 FSM、`pendingQueue`、原子快照、自適應木磚盤面、No-Hover 檢視與 60fps 拖曳、Joker 排序與 180ms 跳分、FTUE、`?debug=1` |
| **Agent D（Diorama, Audio & Sandbox）** | `src/components/diorama/*`, `src/components/sandbox/*`, `src/audio/*`, `tools/*_pipeline.py`, `tools/*_qa.py` | `src/types/*`, `src/data/*` | PixiJS v8 灰盒茶寮與 8 層紙娃娃容器、`audioManager` ＋ `synthSfx` 動態升調、`/art-sandbox` Gate 1 樣板間、Python 管線腳本 |
| **Agent E（Cloud & Co-op）** | `src/services/*`, `firestore.rules` | `src/types/*`, `src/store/*` | Phase 1 提供 LocalStorage Mock；Phase 3 接上 Firebase Spark 與 RTDB 共鬥 |

### Phase 1 驗收 KPI
1. `npm run build` 零錯誤；手機 9:16 視口鎖定 `100dvh` 無下拉重整與破版。
2. `npx tsx tools/balance_sim.ts --runs=1000 --starter=all`：**死局率 `0.0%`**、Day 1～3 通關率 `> 90%`。
3. `?debug=1` 可秒切不規則地形、生成道具與測試 5 個 Joker 左右拖曳改寫分數。
4. 瀏覽器中途重整後，盤面、步數與 `prngState` 100% 原地還原。
5. `/art-sandbox` 可正常預覽 Gate 1 美術樣板，等待人工簽核。
6. `npm run qa:playtest` 零 Console/Page Error 通過，並產出 `qa_output/playtest_contact_sheet.png` 供視覺驗收。