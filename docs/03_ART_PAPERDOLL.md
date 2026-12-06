# 03_ART_PAPERDOLL.md — 美術風格聖經、獨立素體紙娃娃與 $0 產圖規格書

* **適用對象**：Agent A（Types/Data）、Agent D（Diorama, Sandbox & Python Asset Tools）
* **對應專案**：《煉氣打工仔：巷口靈茶舖》（Qi Hustle / `qi-hustle`）
* **版本基準**：`v1.9.0-papercraft (Gate 1 Explore 定案中)`

---

## 1. 美術風格聖經（Art Style Bible / `art_tokens.json`）

### 1.1 專案鎖定色盤（Color Palette）
統一採「暖色手繪水彩 ＋ 台式巷口煙火氣」低飽和溫潤色系，**嚴禁使用純黑 `#000000`**：

| 用途分類 | 規格色碼（Hex） | 視覺應用場景 |
| :--- | :--- | :--- |
| **全局手繪描邊** | `#4A3525`（深焙咖啡） | 所有角色、道具、UI 框線統一用此色做 `2px~3px` 微抖粗描邊。 |
| **宣紙底色** | `#F7EFE2`（暖米白） | 對話氣泡、圖鑑底紙、戰報分享卡背景。 |
| **原木 / 竹框** | `#C89B6E` / `#8C5E35` | 獨立木磚盤面格、鎮店之寶木架、營業執照卡框。 |
| **台味霓虹點綴** | `#E85D4A`（符咒朱紅）<br>`#F4B942`（靈氣金黃） | 違停紅單、招財燈籠、Fever 爆發特效、小費數字。 |
| **障礙與異常色** | `#7CC6FE`（寒冰藍）<br>`#9B5DE5`（黑暗料理紫） | 冰封鎖定格、毒霧蔓延格、米米微醺特效。 |

### 1.2 三大資產透視與尺寸硬性約束

| 資產類型 | 透視角度 | 輸出規格 | 風格與辨識度紅線 |
| :--- | :--- | :--- | :--- |
| **2.5D 盒庭場景元件** | 嚴格 **45° 等角透視（Isometric 2:1）** | 底圖 `860×640px`；獨立家具依比例切件（WebP） | 統一**左上角 45° 柔暖光源**；地板、櫃檯、招牌、紅塑膠凳各自獨立去背，支援 PixiJS `sortableChildren` Y-Sorting 遮擋與分階段翻修。 |
| **2D 紙片人角色** | 正面微側 **2D Billboard** | 本體 `256×256px`（WebP）；表情貼圖 `128×128px`（SVG） | 承襲胸毛公寓軟萌比例與微抖粗線條。**角色本體留白臉部（或預設豆豆眼）**，崩壞顏藝改用獨立 SVG 表情圖層疊加。 |
| **盤面合併道具 Icon** | 微俯視 **3/4 視角** | 標準 `128×128px`（WebP），四周留 `10%` 安全邊距 | 實機縮至 **`48×48px`** 仍須一眼分出等級差異（Lv.1～Lv.6 靠剪影大小、裝飾物與光暈遞進，不可只靠內部細線）。 |

---

## 2. 全獨立素體 8 層紙娃娃架構（`src/types/cosmetics.ts`）

### 2.1 8 層 Z-Index 疊加規格（純外觀收集，零數值加成）
所有角色在 PixiJS 中皆由 `CharacterRigContainer` 組成（畫布 `256×256px`，腳底彈跳原點 Pivot 鎖定 `(128, 224)`），對整個容器做果凍彈跳變形（Squash & Stretch），確保穿戴部件 100% 同步不位移：

| Z-Index | 槽位 ID (`CosmeticSlot`) | 通用性 | 部位說明與扭蛋造型範例 | 建議格式（$0 策略） |
| :--- | :--- | :--- | :--- | :--- |
| **10** | `mount` | 全角色通用 | 腳下載具／飛劍（藍白拖飛劍、大蔥、鑲鑽飛劍、紅塑膠凳） | SVG / WebP |
| **20** | `aura_back` | 全角色通用 | 背後光環／背飾（功德金光圈、便當魂火焰、紅白塑膠袋披風） | SVG（支援旋轉） |
| **30** | `body_base` | **一人一專屬素體** | 角色獨立裸體素體（廢除公版人形，保留各自體型與站姿） | WebP（AI 去背） |
| **40** | `outfit` | **角色專屬（SSR）** | 啟用 `replacesBaseBody: true` 直接替換 Z-30 素體，零穿模 | WebP |
| **50** | `expression` | 全角色通用 | 臉部顏藝槽（直連劇本 `ExpressionId` Enum） | **純 SVG** |
| **60** | `face_acc` | 全角色通用 | 臉部飾品（防雷墨鏡、額頭「想下班」符咒、老花眼鏡） | **純 SVG** |
| **70** | `headgear` | 全角色通用 | 頭飾／髮型（高冷劍仙假髮、防雷斗笠、波波發芽頭套） | **純 SVG** / WebP |
| **80** | `held_prop` / `pet_follower` | 全角色通用 | 手持物（雞腿便當、58度保溫杯、雪克杯）與肩上／身旁跟寵（軟爛靈貓） | **純 SVG** |

* **套裝純視覺彩蛋（Set Visual Bonus）**：同一角色裝備 3 件同 `setId` 部件（如【夜市霸主套裝】），不加數值，解鎖專屬待機／進場視覺特效。重複抽到部位自動轉為「摸魚碎片」供保底兌換。

### 2.2 首波五人獨立體型與掛點特化

| 角色 ID | 性別 | 專屬素體剪影與站姿特徵 | 預設掛點特性（`AnchorTransform`） |
| :--- | :---: | :--- | :--- |
| `bobo` | 女 | 矮圓 Q 彈麻糬少女體型、短手短腳、重心低 | `headgear` `scale: 1.15`、座標偏低 |
| `ahong` | 男 | 微駝背社畜男生站姿、肩膀微垂、腰掛便當帶 | `headgear` 微前傾（`rotation: -3°`）；`held_prop` 偏胸前雙手端著 |
| `dandan` | 女 | 高挑時髦富婆名媛、微側身叉腰站姿 | `mount` 懸浮座標偏高；`aura_back` 預設 `scale: 1.2` |
| `mimi` | 女 | 微醺歪斜、手肘微彎的軟爛少女站姿 | `face_acc` 與 `headgear` 帶微歪斜角（`rotation: 6°`）強化醉意 |
| `danny` | 男 | 寬肩、精實胸肌輪廓的倒三角帥哥比例 | `pet_follower` 專屬錨點設在寬厚肩膀上，讓靈貓自然趴肩 |

### 2.3 紙娃娃型別契約（`src/types/cosmetics.ts`）
```typescript
export type CosmeticSlot =
  | 'mount'
  | 'aura_back'
  | 'outfit'
  | 'face_acc'
  | 'headgear'
  | 'held_prop'
  | 'pet_follower';

export type Rarity = 'N' | 'R' | 'SR' | 'SSR';

export interface AnchorTransform {
  x: number;
  y: number;
  scale?: number;    // 預設 1.0
  rotation?: number; // 單位：度
}

export interface CharacterRigConfig {
  characterId: string;
  baseBodyAsset: string;
  pivot: { x: number; y: number }; // 預設 { x: 128, y: 224 }
  anchors: Record<CosmeticSlot 'expression', AnchorTransform |>;
}

export interface CosmeticItem {
  id: string;
  name: string;
  slot: CosmeticSlot;
  rarity: Rarity;
  compatibility: 'universal' | { exclusiveCharacterIds: string[] };
  replacesBaseBody?: boolean; // 專用於角色專屬服裝零穿模替換
  assetType: 'svg' | 'webp';
  assetPath: string;
  setId?: string;
  flavorText: string;
}

export interface CharacterLoadout {
  characterId: string;
  equipped: Partial<Record<CosmeticSlot, string>>;
}
```

---

## 3. $0 美術生產 Workflow 與 Master Prompt 模板庫

### 3.1 防吞色與標準流程
* **嚴禁純白底與綠幕**：因 `bobo` 與靈茶杯帶有白色，且茶葉、煉丹草藥與阿宏圍裙皆含綠色，AI 生圖一律使用 **`#FF00FF` 純洋紅鍵值背景** 搭配 `rembg` 複合去背與 Union Bounding Box 對齊（統一使用 `src/data/art_tokens.json` 的 `buildAssetPrompt()` 鎖定畫風）。
* **精靈表批次省額度規則（Sprite Sheet Batching）**：批次補生多張資產時，**禁止 1 張呼叫 1 次生圖**，一律改用無格線、充足留白的 **Sprite Sheet 精靈表**（例如 6 張角色素體／法寶用 `2×3` 網格一次生完，9 張圖示用 `3×3` 網格一次生完），再交給 `tools/asset_pipeline.py` 自動切圖、去背與對齊，可將 6 次以上呼叫壓縮成 1～2 次，省下超過 **70%** 生圖額度：
  ```bash
  .venv/bin/python tools/asset_pipeline.py --input raw_assets/sheets/<sheet>.png \
    --rows 2 --cols 3 --key-color magenta --align bottom-center --size 256 --output-dir public/assets/characters
  ```
* **新角色 3 步驟上架 SOP**：`characters.json` 建檔 → 生出 `#FF00FF` 洋紅底素體跑 `asset_pipeline.py` → 填寫 7 組 `AnchorTransform` 並跑 `paperdoll_qa.py` 驗收，立即繼承全遊戲所有通用配件。

### 3.2 Master Prompt 模板（固定掛載 `raw_assets/golden_style_ref.png`）
* **全域風格前綴（`[Global Style Prefix]`）**：
  > `Warm hand-painted watercolor indie game art, cozy Taiwanese Xianxia street aesthetic, thick slightly wobbly dark brown ink outlines (#4A3525), soft pastel warm color palette, gentle top-left lighting, charming sticker-like aesthetic, no 3D render, no photorealism, no metallic RPG gloss.`
* **3×3 道具網格模板**：
  > `[Global Style Prefix]. A clean 3x3 grid sprite sheet of 9 game item icons on a solid flat #FF00FF chroma-key magenta background, clearly separated with generous margins, no grid lines, no text labels. Showing evolution from Lv.1 to Lv.9 of [產線描述]. Consistent 3/4 top-down icon view, bold readable silhouettes.`
* **2.5D 獨立家具模板**：
  > `[Global Style Prefix]. Single isometric 2.5D game prop in strict 45-degree dimetric projection, isolated on solid flat #FF00FF magenta background, cast shadow omitted. Subject: [單一家具描述]. Hand-painted cozy texture.`
* **2D 獨立角色素體模板（鎖定五人性別與剪影關鍵字）**：
  > `[Global Style Prefix]. Cute chubby comedic 2D paper cutout game character sprite, front-facing slight 3/4 view, isolated on solid flat #FF00FF magenta background, blank face or minimal dot eyes for expression overlay. Character: [替換下方角色關鍵字]. Thick wobbly dark brown outline, flat pastel shading.`
  * **`bobo`**：`cute chubby female mochi spirit girl, soft pastel rosy cheeks, small cute ribbon or sprout accent`
  * **`ahong`**：`tired Taiwanese male convenience store worker in loose Taoist robe and green apron, slightly slouched posture, chicken-leg bento box on waist`
  * **`dandan`**：`glamorous tall female Xianxia socialite lady, chic fur-trimmed Taoist robe, hand on hip confident pose, sparkling jewelry accents`
  * **`mimi`**：`tipsy relaxed female Xianxia wine-lover girl, slightly tilted slouchy pose, flushed pink cheeks, hugging an oversized stainless steel thermos`
  * **`danny`**：`handsome muscular male Xianxia heartthrob in slightly open Taoist robe showing subtle chest outline in cute chubby thick-outline comic style, gentle vibe, fluffy cats perched on shoulder`

---

## 4. Python 自動化後處理與 QA 腳本規格（`tools/`）

1. **`tools/asset_pipeline.py`**：讀取 `src/data/art_tokens.json` 規格 → 3×3 網格切圖 → `#FF00FF` 洋紅鍵值消除 ＋ `rembg` 免費去背 → 套用統一暖色 LUT → 膨脹 Alpha 繪製 `2px #4A3525` 貼紙外框 → Union Bounding Box 統一對齊 → 輸出 WebP（道具 `128×128px`）至 `public/assets/` 並於 `src/data/assetsManifest.ts` 將對應項目改為 `approved`。
2. **`tools/qa_contact_sheet.py`**：將處理完的道具縮小為 `48×48px` 貼上模擬木質盤面輸出 `qa_preview.png`，驗收手機端辨識度。
3. **`tools/paperdoll_qa.py`**：讀取 `CharacterRigConfig` 與配件，隨機混搭生成 20 組極端穿搭輸出 `qa_paperdoll_grid.png`，驗收錨點與防穿模。

---

## 5. 三道美術簽核閘道與 Gate 2 精準打槍表

受根目錄 `ART_GATE_STATUS.json` 管控，未核准前 `"batchUnlocked": false`：
* **Gate 1（`/art-sandbox`）**：僅產 1 隻波波素體 ＋ 2 表情 SVG（`deadpan`/`crying`）、茶飲 Lv.1/3/5 `48×48px` 縮圖、1 組基礎 UI、1 塊局部街景。
* **Gate 2（5 維度精準微調表）**：

| 審核維度 | 精準調整指令範例 |
| :--- | :--- |
| **1. 描邊與線條** | `描邊改為 3px，SVG 加微抖濾鏡 (feTurbulence)，色碼鎖死 #4A3525` |
| **2. 色溫與飽和** | `整體降飽和 15%，背景宣紙偏暖黃 (#F7EFE2 → #F5E8D0)` |
| **3. 48px 辨識度** | `Lv.1~Lv.5 改用不同杯型剪影與裝飾，減少內部細線` |
| **4. 顏藝誇張度** | `crying 淚珠放大 2 倍、嘴巴改波浪狀，加額頭陰影線` |
| **5. 材質統一感** | `木質盤面疊加 5% 水彩紙紋理，移除 CSS 硬陰影改深咖柔邊` |

---

## 6. v1.9 Papercraft 立體紙雕轉向定案（2026-12-06 共識）

* **單一統一工藝（Mobile ＋ Desktop 共用）**：全遊戲統一採用 `raw_assets/explore/papercraft/A-teashop-afternoon.jpg` 與 `E-mobile-hud-fusion.jpg` 所確立的「微俯視立體紙雕木盒＋厚卡紙立牌」工藝：
  * 霧面硬卡紙纖維（Cardstock Fibre），立體感僅來自摺盒（Folded Box）與十字插片（Slotted Crossed Cards），嚴禁毛氈、黏土、塑膠圓潤玩具感或平滑貼紙白邊。
  * 邊緣採 **細可可棕切邊 `#4A3525` ＋ 受光面（左上角）微亮邊**，嚴禁純黑 `#000000`。
  * 全域底桌維持暖宣紙 `#EFE2CF`，陰影採暖咖啡柔邊。
* **參考圖先行工作流（借鑑 `xikhar/papercraft` MIT）**：
  * 先探索、後收斂，再進動畫與量產；每張附圖僅擔任單一角色（風格／設計／調色盤）。
  * 所有新產圖片一律將 `raw_assets/explore/papercraft/A-teashop-afternoon.jpg` 列為**第一順位主風格輸入**；產出角色拆件或頭像時搭配 `figure-sheet.jpg`，**嚴禁混入舊水粉圖或平面 `paper-ui.jpg`**。
  * 所有 Prompt 與審核 Verdict 統一記錄於 `raw_assets/explore/papercraft/PROMPTS.md`。
* **模組化盤面能力 Skin（對應 Wave 2 Frame G）**：
  * 每個 `StarterId`／未來盤面能力對應一組 `BoardSkinId`（由「外框材質＋單格卡紙紋理＋四角落獨立紙雕掛件」組成），100% 相容不規則 `VOID` 挖空與 `6×6～8×8` 可變尺寸：
    * `starter_boba_king`：原木竹角框 ＋ 暖卡紙格 ＋ 紅燈籠與茶葉掛件
    * `starter_dark_alchemy`：玄石古銅框 ＋ 暗石紋格 ＋ 紫毒霧紙片雲與八卦角飾
    * `starter_thunder_gambler`：焦木夜市摺桌框 ＋ 焦糖格 ＋ 朱紅符咒角貼與金閃電紙雕
    * `starter_chill_mart`：奶白薄荷瓷磚框 ＋ 淺格 ＋ 角落趴睡軟爛靈貓紙雕
* **顧客紙雕立牌精靈表（對應 Wave 2 Frame H）**：
  * 採用 `2×3` 純平掃 `#FF00FF` 底卡紙半身立牌，搭配 `rembg`＋Despill 切圖，於**兩個位置共用**：
    1. **盒庭巷弄光顧演出**：目前有訂單的客人立牌會站立於 `TeaShopDiorama` 巷弄前景（純視覺演出，**不疊文字氣泡**）。
    2. **整齊紙雕訂單卡**：`OrderCards` 獨立訂單卡左側頭像，搭配完整品項晶片、Lv、靈石數值與交單按鈕。

* **Gate 3（Golden Lock）**：寫死 `art_tokens.json`、存 `raw_assets/golden_style_ref.png`，將 `batchUnlocked` 改為 `true` 後放行 Swarm 量產。