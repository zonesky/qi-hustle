# 02_GAMEPLAY_ENGINE.md — 核心玩法、無頭引擎與手機互動規格書

* **適用對象**：Agent A（Data）、Agent B（Headless Engine）、Agent C（Store & Mobile UI）
* **對應專案**：《煉氣打工仔：巷口靈茶舖》（Qi Hustle / `qi-hustle`）
* **版本基準**：`v1.8.1`

---

## 1. 單局循環、起局流派、長線留存與多人共玩

### 1.1 四大起局流派（`src/data/starters.ts`）
每局開門營業前選擇 1 張營業執照，直接改寫整局底層規則：

| 起局 ID | 起局名稱 | 專屬起局效果（改寫玩法） | 適合流派 |
| :--- | :--- | :--- | :--- |
| `starter_boba_king` | **【巷口手搖霸主】** | 開局自帶雙茶飲靈灶；茶飲類合併時 `25%` 機率直接跳升兩階，但丹爐禁用。 | 高速雪克流 |
| `starter_dark_alchemy` | **【黑心煉丹地下室】** | 開局盤面固定生成 2 格「毒霧格」；所有跨產線「黑暗料理」售價 `×3`。 | 實驗爆發流 |
| `starter_thunder_gambler` | **【雷劫賭徒小吃攤】** | 每 5 步隨機降下雷劫，有機率把低階物直接劈成 Lv.4 焦黑神品（或劈成灰）。 | 高風險倍數流 |
| `starter_chill_mart` | **【佛系摸魚便利店】** | 盤面角落自帶軟爛小靈獸，每 4 步自動吸合兩個相同低階物並額外產靈石。 | 自動化連鎖流 |

### 1.2 台味高光互動與長線留存
* **《瘋狂搖搖杯》Fever**：集滿客人滿意度啟動 8 秒雪克高潮，快速連點／滑動把盤面低階茶葉震成高階特調。
* **《便利商店》街景突發**：2.5D 街景出現偷靈石小賊或對面連鎖丹藥行發傳單，直接點擊趕跑賺取額外業績與顏藝演出。
* **長線留存三支柱**：
  1. **8 階煉氣檢定難度**：通關見習打工仔後依序解鎖煉氣一層～築基店長，每階疊加搞笑負面詞綴（如包租婆抽成 10%）並提高成就點數產出。
  2. **局外茶舖翻修**：每局結算帶出的淨賺靈石用於局外翻修 2.5D 茶舖家具，逐步解鎖深度八卦劇情。
  3. **每日限定種子（Daily Seed）**：每日零點以 `YYYYMMDD` 生成全服一致的起局、地形與商店序列，於好友榜比拚高分。

### 1.3 深度多人共玩（Phase 3 接軌）
* **共鬥（宗門大團單）**：2～4 人各玩自己盤面，業績匯入共同 Boss 進度條；Boss 干擾某隊友時，其他隊友透過指定合成解圍。
* **合作（外送飛劍格 ＋ 連線雪克共振）**：拖入右側外送格，飛劍將道具跨盤送給隊友；兩名以上隊友 5 秒內接連開 Fever 觸發「靈氣共振」，全隊 Joker 倍率翻倍。
* **分享**：Base64 零後端 Seed 構築戰報卡；黑暗料理一鍵外送整好友（對方 2.5D 角色喝下石化，雙方各拿扭蛋券）。

---

## 2. 可變不規則盤面架構（`src/types/board.ts` & `gridEngine.ts`）

### 2.1 Bounding Box ＋ `VOID` 遮罩型別定義
```typescript
export type CellTerrain =
  | 'VOID'         // 虛空格：不可放置/拖曳，透明顯示底桌或純裝飾
  | 'NORMAL'       // 標準木格
  | 'SPIRIT_VEIN'  // 聚靈脈格（收益 ×1.5）
  | 'SCORCHED'     // 雷擊焦土格（需茶飲澆熄換 Fever）
  | 'TOXIC_MIST';  // 毒霧蔓延格（黑暗料理 ×3）

export type CellObstacle = 'NONE' | 'WEB' | 'ICE' | 'RUBBLE';

export interface BoardCell {
  row: number;
  col: number;
  terrain: CellTerrain;
  obstacle: CellObstacle;
  itemId: string | null;
  isLocked: boolean;
}

export interface BoardLayoutConfig {
  id: string;
  name: string;
  // 圖例：'_' = VOID, '.' = NORMAL, 'V' = SPIRIT_VEIN, 'W' = WEB, 'I' = ICE, 'R' = RUBBLE
  asciiMap: string[];
  voidDecorations?: Array<{ row: number; col: number; propAssetId: string }>;
}
```

### 2.2 標準不規則 ASCII 地圖範例（`src/data/stages.ts`）
```typescript
// Day 1：缺角破茶桌（5×6）
export const LAYOUT_BROKEN_TABLE: BoardLayoutConfig = {
  id: 'layout_broken_table',
  name: '缺角破茶桌',
  asciiMap: [
    '_...._',
    'W....W',
    '......',
    'W....W',
    '_...._',
  ],
};

// Day 5：中空八卦陣（7×7，中央鏤空放八卦爐裝飾）
export const LAYOUT_BAGUA_RING: BoardLayoutConfig = {
  id: 'layout_bagua_ring',
  name: '中空八卦陣',
  asciiMap: [
    '_.I.I._',
    '.......',
    'I_..._I',
    'V_..._V',
    'I_..._I',
    '.......',
    '_.V.V._',
  ],
};

// Day 6：雙島木橋桌（6×7）
export const LAYOUT_TWIN_ISLAND: BoardLayoutConfig = {
  id: 'layout_twin_island',
  name: '雙島木橋桌',
  asciiMap: [
    '..._...',
    '..._...',
    '...V...',
    '..._...',
    '..._...',
    '..._...',
  ],
};
```

### 2.3 引擎防呆紅線與手機自適應縮放
1. **相鄰過濾**：`getNeighbors(r, c)` 必須剔除越界與 `terrain === 'VOID'`。
2. **合法格快取**：初始化時快取 `playableCells`（所有非 `VOID` 格）；隨機掉落、雷擊、死局偵測嚴禁使用 `rows * cols`。
3. **Joker 防漏洞**：空格加成只算 `terrain !== 'VOID' && itemId === null && obstacle === 'NONE'`。
4. **跨關安全映射**：切換地形時，保留物自動映射至最近合法空格，絕不掉進 `VOID`。
5. **手機自適應演算法**：關卡單邊上限 **`8`（最大 `8×8`）**；透過 `ResizeObserver` 取得盤面安全區 `(W, H)` 即時計算：
   $$\text{cellSize} = \min\left(\left\lfloor\frac{W}{\text{cols}}\right\rfloor,\ \left\lfloor\frac{H}{\text{rows}}\right\rfloor,\ 64\text{px}\right)$$
   廢除固定盤面大底圖，每個非 `VOID` 格各自渲染獨立木磚 Tile 並自動補齊外緣深咖陰影。

---

## 3. 步數成本與防死局機制（`src/engine/gridEngine.ts`）

| 玩家操作 | 步數消耗 | 規則說明 |
| :--- | :---: | :--- |
| **點擊工作台產出素材** | **`-1 步`** | 唯一耗步操作（盤面滿格禁止點擊且不扣步）。 |
| **二合一合併 / 黑暗料理** | **`0 步`** | 免費操作，鼓勵連鎖合成爽感。 |
| **交付客人訂單 / 移動交換** | **`0 步`** | 免費操作，交單即清空間並結算業績。 |
| **拖入「回收廚餘桶」銷毀** | **`0 步`** | 銷毀任意未鎖定物換取 `+1 零用錢`，防卡格。 |

* **防死局偵測（`detectSoftlock()`）**：每次回 `IDLE` 檢查 `空位 == 0 && 合法合併 == 0 && 可交訂單 == 0` → 高亮回收桶；若遭障礙完全鎖死無法回收，自動觸發每關限 1 次的「阿宏翻桌重排」（震碎 2 個最外圍障礙並清 2 格）。
* **0 步寬限結算**：`stepsLeft === 0` 不立刻判輸，允許收割完所有 `0 步` 合併與訂單後才進行過關／失敗判定。

---

## 4. 《小丑牌》雙軌計分公式與商店經濟（`src/engine/jokerPipeline.ts`）

$$\text{最終業績} = \left(\text{基礎靈石} + \sum \text{加法靈石}\right) \times \left(\text{基礎倍率} + \sum \text{加法倍率}\right) \times \prod \text{乘法倍率}$$

* **嚴格結算順序**：
  1. 品項等級與「秘傳食譜等級」基礎值（預設倍率 `1.0`）。
  2. 盤面地形加成（聚靈脈 `×1.5`、毒霧黑暗料理 `×3.0`）。
  3. **鎮店之寶（Joker）Slot `0 → 4` 由左至右依序觸發**（UI 必須允許玩家拖曳交換左右順序）。
  4. Fever ／ 好友連線共振倍率。
* **雙貨幣分離**：
  * **營業業績（Stage Score）**：每關歸零，僅用於突破當天業績門檻。
  * **手頭零用錢（Shop Gold）**：單局累計；來源為過關底薪 `+5` ＋ 剩餘步數獎金（每剩 3 步 `+1`）＋ 存款利息（每存 5 金 `+1`，單日上限 `+5`）＋ 賣出 Joker（原價 50%）。
* **批發市場標準定價**：普通 Joker `4 金` / 稀有 `6 金` / 史詩 `8 金`；秘傳食譜升級 `3 金`（基礎靈石 `+40%`、基礎倍率 `+0.5`）；重骰首抽 `2 金`（當次商店每重骰一次 `+1 金`）。

---

## 5. 全局 9 狀態 FSM、事件佇列與原子快照（`src/store/useGameStore.ts`）

```typescript
export type GamePhase =
  | 'TITLE_LOCKED'     // 登入鐵捲門待機
  | 'DIALOGUE_LOCK'    // 劇情氣泡演出
  | 'IDLE'             // 唯一允許發起拖曳與點擊工作台
  | 'DRAGGING'         // 手指按住拖曳中（暫停所有外部事件）
  | 'RESOLVING_MERGE'  // 合併動畫與 Joker 逐格跳分中
  | 'ENV_TICK'         // 依序消費 pendingQueue（每筆 ~300ms）
  | 'FEVER_ACTIVE'     // 瘋狂搖搖杯 8 秒高潮
  | 'SHOP_PHASE'       // 批發市場選購
  | 'STAGE_SETTLE';    // 便當過關結算 / 失敗重開

export type QueuedEvent =
  | { type: 'THUNDER_STRIKE'; targetCell: number }
  | { type: 'GOBLIN_MOVE'; fromCell: number; toCell: number }
  | { type: 'FRIEND_DELIVERY'; itemId: string; fromNickname: string }
  | { type: 'STREET_THIEF_SPAWN' }
  | { type: 'TRIGGER_DIALOGUE'; episodeId: string };
```

* **拖曳保護鐵律**：`DRAGGING` 或 `RESOLVING_MERGE` 期間，所有 `QueuedEvent` 一律只進 `pendingQueue[]`，嚴禁中途改盤面。
* **防手機殺背景（原子快照）**：每次回 `IDLE`，將 `board`、`jokers`、`stepsLeft`、`shopGold` 與 **`prngState`（PRNG 內部序列索引）** 同步寫入 `localStorage`，確保瀏覽器重整 100% 原地還原且防 S/L 洗牌。

---

## 6. 動態訂單生成器與 PRD 保底（`src/engine/orderGenerator.ts`）

* **三槽位訂單**：Slot 1 快單（Lv.2～3）、Slot 2 主力單（Day 1～2 Lv.3；Day 3～5 Lv.4；Day 6～7 Lv.5）、Slot 3 懸賞單（Day 1～3 雙品項；Day 4 起含黑暗料理）。
* **白名單過濾**：強制讀取 `activeSpawners`，絕不生成禁用產線的死單。
* **偽隨機保底（PRD）**：工作台副產物基礎掉落 15%，每次未出 `+15%`（第 6 次必出）；商店連骰 2 次未出同流派 Joker，第 3 次強制至少出 1 張。

---

## 7. 手機 FTUE、微交互爽感與除錯控制台

### 7.1 漸進式 UI 揭露（`unlockedUiFeatures`）
| 階段 | 新增解鎖功能旗標 |
| :--- | :--- |
| **Day 1** | `['board_grid', 'orders_3slot', 'recycle_bin', 'shop_diorama']` |
| **Day 2** | `+ ['joker_bar_5slot', 'starter_select', 'wholesale_shop']` |
| **Day 3** | `+ ['fever_shaker_bar', 'street_events']` |
| **Day 4** | `+ ['dark_recipe_book', 'prank_delivery_btn']` |
| **Day 6** | `+ ['coop_sword_slot']` |
| **Day 7 通關** | `+ ['endless_mode', 'difficulty_tiers', 'gacha_machine']` |

### 7.2 No-Hover 觸控與 Game Juice
* **觸控分流**：`移動距離 < 8px && 按壓 < 150ms` → 單擊檢視（盤面邊緣彈出精簡資訊條含快速回收鍵）；`>= 8px` → 進入 `DRAGGING`。
* **閒置與震動**：盤面閒置 5 秒高亮一組可合併物；合併／破冰／雪克觸發 `navigator.vibrate(15)`（設定可關）。
* **逐格跳分動畫**：交單時由左至右依序高亮 5 個 Joker（每張間隔 `180ms` ＋ 動態升調音效），點擊螢幕可一鍵加速跳過。

### 7.3 開發者除錯控制台（`src/components/debug/DebugDrawer.tsx`）
僅於 `import.meta.env.DEV` 或 `?debug=1` 動態載入（正式版 Tree-Shaking 移除）。必備按鈕：跳轉任意天數（Day 1～7 / 無盡）、指定生成道具／障礙／Joker、加 100 步／1000 金／滿 Fever、強制觸發劇情或死局測試、清空本機存檔。

---

## 8. 無頭數值模擬器驗收標準（`tools/balance_sim.ts`）

* **指令**：`npx tsx tools/balance_sim.ts --runs=1000 --starter=all`
* **內建貪婪 Bot**：`優先交單 → 合併最高階 → 點最優工作台 → 進店買高期望 Joker → 自動將 +Mult 排在 ×Mult 左側`。
* **Phase 1 必過 KPI**：
  * 死局率（Softlock Rate）：**`0.0%`**
  * Day 1 ～ Day 3 通關率：**`> 90%`**
  * Day 5 通關率：**`50% ～ 65%`**
  * Day 7 通關率：**`25% ～ 40%`**
  * 數值安全：無盡模式支援大數縮寫格式化（`K / M / B / T`），無 `NaN` 或溢出。

---

## 9. Stage 1 核心融合引擎：鄰格催化、規則改寫法寶與盤面直接共振計分

1. **活體盤面鄰格催化劑（Adjacency Catalysts）**
   * Lv.1～2 為基礎素材；盤面上所有 **Lv.3+ 品項**與**黑暗料理（`dark_cuisine`）**在相鄰（正交 4 鄰格，排除 `VOID` 與鎖定障礙）發生 `MERGE` / `DARK_MERGE` 時，皆會作為催化劑觸發：
     * **靈茶 Lv.3+（`infuse`）**：為合成成品附加 `spiritInfused = true`（`×1.5` 靈氣）。
     * **煉丹 Lv.3+（`byproduct`）**：每次催化脈衝有 `25%` 確定性機率（`prng.ts`）於鄰近空位產出 `alchemy_1` 副產物。
     * **黑暗料理（`chaos`）**：同時賦予 `spiritInfused = true` 並計入混沌催化脈衝。
2. **規則改寫型法寶（Rule-Bending Jokers，`src/data/jokers.ts`）**
   * 12 張法寶中 10 張（83%）掛載 `boardRule`（`JokerBoardRule`），於合成結算管線中依序生效：
     * `merge_spawn_byproduct`（波波立牌／丹尼招財貓）：指定產線合成後機率於鄰格生成 Lv.1 副產物。
     * `catalyst_double_trigger`（紅塑膠凳）：每個鄰格催化劑額外共振 1 次脈衝。
     * `merge_chain_absorb`（瘋狂雪克之魂）：合成後自動吸合鄰格同階品項（上限 `MAX_CHAIN_DEPTH = 4`）。
     * `catalyst_step_refund`（阿宏便當）：雙催化或連鎖吸合時 `35%` 退還 1 步（每關上限 5 步）。
     * `merge_skip_level`（霓虹招財符）：合成 `18%` 跳升一階（上限 Lv.5）。
     * `merge_infuse_aura`（龜殼算盤）：空木格 `>= 6` 時合成自動附靈氣。
     * `catalyst_score_boost`（黑卡飛劍／渡劫保單）：直接強化盤面共振靈石與倍率。
     * `unlock_split`（米米酒壺）：解鎖 `splitCell` 逆向拆解（每關最多 3 次）。
3. **盤面直接共振計分（`calculateMergeResonanceScore`）**
   * 孤立純合成（`catalystsTriggered.length === 0 && chainDepth === 0`）嚴格回傳 `0` 分，杜絕無限刷分。
   * 觸發催化劑或連鎖吸合時，依 `RESONANCE_SCORING_CONFIG`（`src/engine/scoring.ts`）之具名常數平滑結算：結合合成品項基礎分（`itemBaseWeight`）、催化劑階數指數成長（`catalystBaseChips × catalystLevelScale^(level - 3)`）、連鎖深度加成（`chainBaseChips` 與 `chainExpBase^chainDepth`）、靈氣／狂熱倍率，以及所持法寶類型之平滑共振放大倍率（`mulMultJokerFactor` / `addMultJokerFactor` / `addChipsJokerFactor` 與 `catalyst_score_boost`），即時寫入 `stageScore`；顧客訂單維持高倍率懸賞與清盤面核心地位。
4. **逆向拆解（`splitCell`）**
   * 需持有 `unlock_split` 法寶且 `splitsUsedThisStage < maxSplitsPerStage`，將盤面 Lv.3+ 線性品項拆為兩個 `level - 1` 品項（佔用 1 個鄰近合法空位）。