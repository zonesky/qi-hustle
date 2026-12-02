# 05 — 《煉氣打工仔：巷口靈茶舖》Google Stitch × `game-ui-design` 版面設計規格與 Prompt 手冊

本文件整合 `src/data/art_tokens.json`、`AGENTS.md` 紅線與 `game-ui-design` skill 準則，提供一套可直接貼進 **Google Stitch**（`stitch.withgoogle.com`）的雙視口 UI 設計 Prompt，以及後續將 Stitch 匯出成果回填至 React + Tailwind 元件的整合對照與驗收規範。

---

## 1. 設計定位與視覺層次（耀西手工世界紙藝盒庭 × 台味靈茶舖）

本專案採用 **「舞台重立體紙藝、操作區清爽剪紙貼紙」** 的平衡策略，兼顧沉浸手感與合併盤面的秒讀清晰度：

### 1.1 視覺分層策略
1. **2.5D 茶寮盒庭舞台（`TeaShopDiorama`）— 重立體紙藝疊層（Yoshi's Crafted World Papercraft Diorama）**
   - **景深三層疊加**：
     - **遠景（Backdrop）**：台灣巷弄老街剪紙背板（瓦片屋簷、巷口招牌、柔和紙纖維紋理）。
     - **中景（Midground）**：厚紙板立牌角色（波波 `bobo`、阿宏 `ahong`），具白色模切紙邊（die-cut border）與柔和層疊紙影。
     - **前景（Foreground）**：立體折紙／木紋茶攤櫃檯、懸吊紅燈籠剪紙掛飾、微幅壓低的前景遮片創造舞台盒感。
2. **HUD、鎮店之寶、訂單與盤面 — 清爽剪紙貼紙風（Die-Cut Paper Sticker UI）**
   - 保留溫潤宣紙與木招牌質感，但**不鋪設重度瓦楞紙雜訊**於盤面格子與文字底圖，確保拖曳合併時「物品等級、障礙、急單、靈石×倍率」能一眼秒讀。
   - 使用明確的硬邊紙片陰影（如 `0 3px 0 #4A3525` 或 `0 4px 0 #4A3525`）表現卡片疊放的厚度。

### 1.2 鎖定色票與描邊紅線（對齊 `src/data/art_tokens.json`）
* **嚴禁純黑 `#000000`**：所有邊框、文字、陰影一律使用深可可棕 **`#4A3525`**。
* **基底宣紙色**：
  * 主背景底紙：`#EFE2CF`（桌機外框底） / `#FFF8EE`（主卡片／機台紙面） / `#F7EFE2`（進度條底與次級紙面）
* **木質結構色**：
  * 淺木紋：`#C89B6E` / 盤面托盤底：`#E8D5BE`
  * 深木框與次級字：`#8C5E35`
* **高對比視覺焦點色**：
  * 朱紅印章／急單／警告：`#E85D4A`
  * 靈石金／Fever／高光：`#F4B942`（淡黃高亮 `#FFF3C4`）
* **系統輔助色（計分條與產線標籤）**：
  * 靈石藍：`#A8D8EA`、倍率橘：`#F7A072`
  * 茶灶綠系：`#5C8D4A` / `#E8F4DC`、丹爐橘系：`#C87A3E` / `#FCEBD9`、暗黑料理紫系：`#7B4B94` / `#EFE3F7`

---

## 2. `game-ui-design` 資訊層級與雙視口規格

### 2.1 必備元件與資訊節點清單（對齊現有元件契約）

| 區塊 | 對應元件 | 必須保留的視覺與互動資訊 |
| :--- | :--- | :--- |
| **頂部狀態 HUD** | `src/components/hud/TopHud.tsx` | • `Day X/7` 徽章 ＋ 關卡標題（如 `巷口靈茶舖`）＋ `📖 圖鑑` 按鈕<br>• **今日目標業績進度條**（顯示 `當前 / 目標`，右側附 `+得分` 彈跳徽章）<br>• **右側雙指標**：`零用錢 ⓘ`（點擊展開說明 tooltip）＋ `剩餘步數`（含 `過關 +N金`，`<=5` 步高亮警示，`0` 步顯示 `收割中`）<br>• **Balatro 靈石 × 倍率公式拆解條**：`靈石 N × 倍率 M (+ ⚡急單×R) = +X 業績`<br>• **Fever 雪克條**（Day 3+ 或解鎖後顯示）：充能進度條 ＋ `雪克 XX%` / `🔥開搖！` 按鈕 |
| **2.5D 茶寮盒庭** | `src/components/diorama/TeaShopDiorama.tsx` | • 手機版：`h-[145px]` 圓角木框舞台<br>• 桌機版：左欄第 2 列 `aspect-[430/176]` 比例鎖定舞台<br>• 含波波／阿宏紙藝立牌、茶攤櫃檯、鐵捲門開關狀態 |
| **鎮店之寶 5 槽位** | `src/components/hud/JokerBar.tsx` | • 5 格橫向槽位（`grid-cols-5`），支援左右拖曳重排順序<br>• 已裝備顯示名稱與 `+Chips` / `+Mult倍` / `×Mult` 標籤；空位顯示虛線紙槽 `空位`<br>• 點擊單槽展開下方說明提示條 |
| **三槽客人訂單** | `src/components/hud/OrderCards.tsx` | • 手機版：3 欄橫排（`grid-cols-3`）<br>• 桌機版：左欄下方縱向堆疊（`grid-cols-1`，可捲動）<br>• 每張卡片含：客人名稱、獎勵 `+靈石`、需求道具與進度（`0/1` 或已備齊高亮）、産線來源膠囊（`🫖茶灶` / `🔥丹爐`）、急單倒數徽章、`交單！` 按鈕 |
| **不規則木磚盤面** | `src/components/board/GameBoard.tsx` | • 由 `ResizeObserver` 動態計算格寬的自適應 `VOID` 遮罩盤面（上限 `8×8`，不可寫死 `6×7`）<br>• 格內含：可拖曳茶飲／草藥／工作台（`🫖茶灶`、`🔥丹爐`）、障礙遮罩（`🕸️` 蜘蛛網、`❄️` 冰封、`🪨` 碎石）、`VOID` 裝飾貼紙（`🪴` `🏮` `🪑` `🧮`）、靈脈高亮與路徑預覽<br>• 底部／角落含回收區（拖入回收換金）與單擊檢視浮動條 |

### 2.2 `game-ui-design` 硬性驗證紅線
1. **雙視口零橫向溢位**：手機 `390×844` 與桌機 `1280×800` 下皆須滿足 `scrollWidth <= innerWidth + 1`，手機鎖定 `100dvh` 單螢幕免捲動。
2. **觸控目標尺寸**：主要按鈕（`📖 圖鑑`、`🔥開搖！`、`交單！`、訂單卡、Joker 槽、盤面格）觸控熱區建議 **`>= 44×44px`**（盤面格受空間限制時下限 `38px`，並留 `4px–6px` 間距防誤觸）。
3. **禁止純靠顏色傳達狀態**：急單、步數歸零、可交單就緒、鎖定障礙必須同時搭配**圖示／文字標籤／外框樣式變化**（例如實線＋陰影 vs. 虛線、徽章文字）。
4. **字級與對比**：重要數值（目標業績、剩餘步數、靈石×倍率）須具備粗體對比與邊框／淺底襯托；不允許小於 `10px` 的關鍵可讀資訊。
5. **動效與 `prefers-reduced-motion`**：UI 互動回饋（彈跳、高亮、開關提示）控制在 `150ms–300ms`；嚴禁高於 `3 Hz` 之全螢幕閃爍；支援減少動態偏好。
6. **Z-index 層級紀律**：盤面底層 (`0–10`) → 拖曳幽靈與提示條 (`20–30`) → 鐵捲門與劇情／商店彈窗 (`40–50`) → 除錯抽屜 (`60+`)，避免任意 `z-[9999]`。

---

## 3. Google Stitch 專用 Prompt 組（可直接複製貼上）

### 操作步驟
1. 前往 [Google Stitch (`stitch.withgoogle.com`)](https://stitch.withgoogle.com/)。
2. **手機版**：裝置切換為 **Mobile**，貼上 **Prompt A** 生成並挑選最滿意的版本。
3. **桌機版**：裝置切換為 **Web / Desktop**，貼上 **Prompt B** 生成，確保與手機版共享同一套色票與紙藝風格。
4. 生成後點擊右上角 **Export / Code (HTML + Tailwind)** 與 **Download Screenshot**，將成果交回本對話，由代理程式直接回填至 React 元件。

---

### Prompt A：手機直式主畫面（Mobile Portrait `390×844`）

```text
Design a mobile portrait (390x844, 9:16 single-screen, no vertical page scroll) casual merge-roguelite game UI for "Qi Hustle" (煉氣打工仔：巷口靈茶舖), a cozy Taiwanese street-market fantasy tea shop game.

VISUAL STYLE & ART DIRECTION:
- Blend "Yoshi's Crafted World" layered papercraft diorama aesthetics in the upper stage with clean, crisp die-cut paper-sticker UI cards below for instant merge-board readability.
- STRICT COLOR PALETTE (NEVER use pure black #000000 anywhere):
  - All outlines, text, and hard-edge paper drop shadows: dark cocoa brown #4A3525 (2px borders, 0 3px 0 #4A3525 sticker shadows).
  - Backgrounds & paper cards: warm xuan-paper cream #FFF8EE and #F7EFE2, outer canvas #EFE2CF.
  - Wood & board tray: light wood #C89B6E, tray surface #E8D5BE, dark wood accents #8C5E35.
  - Accents: vermilion stamp red #E85D4A, spirit gold #F4B942, highlight cream #FFF3C4.
  - Score formula pills: chips ice-blue #A8D8EA, multiplier warm-orange #F7A072.

LAYOUT HIERARCHY (top to bottom inside 390x844):
1. TOP HUD (compact, high-contrast):
   - Row 1: Gold badge "Day 2/7", title "巷口靈茶舖", right button "📖 圖鑑" (44px tap target).
   - Row 2: Wide pill progress bar (#F7EFE2 track, #E85D4A fill) reading "今日目標業績 680 / 1,200" with a popped gold "+140" badge.
   - Right cluster: two chunky sticker tiles — "零用錢 💰120" and "剩餘步數 14 (過關 +14金)".
   - Row 3: Balatro-style score formula strip (#FFF3C4): [靈石 35] × [倍率 4.0] = [+140 業績].
   - Row 4: Slim Fever Shaker bar (#F4B942 fill) with "雪克 80%" button.

2. 2.5D PAPERCRAFT DIORAMA STAGE (height ~145px, rounded wooden frame):
   - Multi-layered Yoshi's Crafted World style paper theater with tangible depth and soft layered shadows between planes:
     - Background layer: cut-paper Taiwanese night-market alley eaves and warm lantern backdrop.
     - Midground layer: two cute chibi cardboard standee characters with white die-cut paper edges — Bobo (girl in cozy apron holding tea) and Ahong (boy in green apron) behind a wooden tea stall.
     - Foreground layer: cutout wooden counter lip and hanging paper lanterns framing the scene.

3. JOKER BAR (5-slot wooden shelf, 5 equal columns):
   - 5 tactile sticker slots inside #E8D5BE tray: 3 filled Joker cards (e.g. "珍珠雙倍 +2倍", "老茶壺 +30", "招財貓 ×1.5") and 2 dashed empty paper slots ("空位").

4. ORDER CARDS (3-column horizontal row):
   - 3 compact customer order cards:
     - Card 1 (Ready state, #FFF3C4 glow): "巷口阿伯 +80", item icon + "1/1", green/gold "交單！" CTA button.
     - Card 2 (Rush order, #E85D4A badge): "趕時間學生 +110 ⚡急單3步", tea icon "0/1", green pill "🫖茶灶".
     - Card 3: "夜班道士 +95", alchemy icon "0/1", orange pill "🔥丹爐".

5. IRREGULAR MERGE BOARD (occupies remaining bottom space, centered):
   - Clean, uncluttered #E8D5BE rounded wooden tray holding an irregular 6x6 grid with 4 corner VOID cutouts (showing cute papercraft props like 🪴 potted plant and 🏮 lantern instead of empty cells).
   - Crisp square tiles (#FFF8EE / #F7EFE2 with #4A3525 border): tea cups Lv.1-Lv.4, glowing 🫖茶灶 and 🔥丹爐 spawners, 1-2 obstacle overlays (🕸️ web, ❄️ ice), and a small bottom-right recycle bin badge.
   - Keep tile interiors clean (no noisy cardboard texture inside grid cells) so items read clearly at a glance.

UX & ACCESSIBILITY:
- Traditional Chinese labels, rounded playful typography, >=44px touch targets on buttons, clear visual distinction beyond color alone (icons + badges).
```

---

### Prompt B：桌機雙欄劇院機台（Desktop Dual-Column Arcade `1280×800`）

```text
Design a desktop widescreen (1280x800) dual-column arcade cabinet UI for "Qi Hustle" (煉氣打工仔：巷口靈茶舖), matching the exact visual system of the mobile version: "Yoshi's Crafted World" layered papercraft diorama stage paired with clean die-cut paper-sticker HUD and merge board.

OUTER FRAME & PROPORTIONS:
- Centered arcade container (max-width 1360px, rounded-3xl, 2px #4A3525 border, 0 8px 0 #4A3525 shadow, #FFF8EE surface) floating over a warm #EFE2CF paper desk background.
- 2-column CSS grid layout: Left column 42% width (min 380px), Right column 58% width, 16px gap, zero page scrolling (fits cleanly in 1280x800).

STRICT COLOR PALETTE (NEVER use pure black #000000):
- Outlines, text, sticker shadows: #4A3525.
- Surfaces: #FFF8EE, #F7EFE2, tray #E8D5BE, wood #C89B6E / #8C5E35.
- Highlights: vermilion #E85D4A, spirit gold #F4B942, cream #FFF3C4, chips #A8D8EA, mult #F7A072.

LEFT COLUMN (42% — Narrative, Status & Orders):
1. Top HUD:
   - "Day 2/7 巷口靈茶舖" + "📖 圖鑑" button.
   - Large target progress bar "今日目標業績 680 / 1,200" + "+140" pill.
   - Two sticker counters: "零用錢 💰120" and "剩餘步數 14 (過關 +14金)".
   - Balatro formula strip: [靈石 35] × [倍率 4.0] = [+140 業績].
   - Fever Shaker bar: "雪克 80%".
2. 2.5D Papercraft Tea-Shop Diorama (aspect-ratio 430:176, rounded-2xl #4A3525 border):
   - Deep Yoshi's Crafted World layered cardboard theater: Taiwanese alley backdrop, chibi standees Bobo & Ahong with white die-cut paper edges and soft drop shadows, wooden tea counter foreground, hanging paper lanterns.
3. Vertical Order Cards Stack (3 cards stacked vertically in remaining left height):
   - Roomy horizontal order cards showing customer name, "+靈石" reward, item icon + merge-path hint (e.g. "🫖茶灶 → 🍃Lv.1 → 🍵Lv.2"), rush badge if active, and prominent "交單！" button when ready.

RIGHT COLUMN (58% — Active Gameplay):
1. Joker Bar (top of right column, 5 equal slots, 72px height):
   - 5 tactile die-cut Joker slots in #E8D5BE shelf with drag-handle affordance, effect values (+2倍, +30, ×1.5), and dashed "空位" slots.
2. Irregular Merge Board (fills remaining right column height, centered):
   - Large, crisp #E8D5BE wooden board tray containing a 6x6 irregular grid with corner VOID cutouts decorated with papercraft props (🪴, 🏮, 🪑, 🧮).
   - Clean, high-clarity item tiles (64px–84px) with tea drinks, herbs, glowing spawners (🫖茶灶, 🔥丹爐), obstacle badges (🕸️, ❄️), and a clear recycle drop-zone corner.
   - Zero noisy texture inside cells so drag-and-drop affordance is immediate.
```

---

### 微調追問短句（在 Stitch 對話框微調用）
* **降低盤面雜訊**：「Keep the papercraft cardboard layering rich inside the 2.5D tea-shop diorama, but make the merge board tiles and order cards flatter, cleaner die-cut paper stickers with zero noisy texture inside cells.」
* **強化立體紙藝景深**：「Enhance the Yoshi's Crafted World papercraft diorama depth: give the characters and tea counter crisp white die-cut paper borders and soft multi-plane drop shadows between foreground, midground, and background.」
* **鎖定描邊色票**：「Ensure all outlines, borders, and drop shadows strictly use warm dark cocoa #4A3525 and NEVER pure black #000000.」

---

## 4. Stitch 匯出回填 React + Tailwind 整合對照表與驗收門檻

當你在 Stitch 選定畫面並匯出 HTML / Tailwind 與截圖後，後續回填程式碼時須遵守以下邊界：

| Stitch 視覺區塊 | 對應專案檔案 | 不可破壞的程式契約 |
| :--- | :--- | :--- |
| 外框與雙視口 Grid | `src/App.tsx`, `src/index.css` | 保留 `100dvh`、`max-w-[430px]`（手機）與 `lg:max-w-[1360px]`（桌機 42%/58%），保留 `/art-sandbox` 與所有彈窗掛載點。 |
| 頂部雙軌計分 HUD | `src/components/hud/TopHud.tsx` | 保留 `useGameStore` 綁定、`formatCompactScore`、`showGoldInfo` tooltip、`activateFever`、`setShowRecipeBook`。 |
| 2.5D 茶寮盒庭舞台 | `src/components/diorama/TeaShopDiorama.tsx` | **維持 PixiJS v8 `await app.init(...)` 渲染**，紙藝疊層透過場景圖層與容器邊框呈現，不改為純靜態 HTML。 |
| 鎮店之寶 5 槽 | `src/components/hud/JokerBar.tsx` | 保留 `onPointerDown` / `onPointerUp` 左右拖曳重排（`< 8px` 單擊看說明、`>= 8px` 換位）與 `RESOLVING_MERGE` 點擊加速。 |
| 三槽客人訂單 | `src/components/hud/OrderCards.tsx` | 保留 `selectedOrderId` 展開合成路徑與 `setHighlightedSpawnerId` 聯動工作台高亮。 |
| 自適應不規則盤面 | `src/components/board/GameBoard.tsx` | 保留 `ResizeObserver` 動態格寬計算、`VOID` 剔除、`findCorridorPath` 路徑預覽、回收區與 `prefers-reduced-motion` 規範。 |

### 回填完成後的標準驗收指令
1. `npm run build` — 零 TypeScript 與 Vite 打包錯誤。
2. `npm run qa:playtest` — 無頭瀏覽器驗證手機 `390×844` 與桌機 `1280×800` 零 `console.error` / `pageerror`、零橫向溢位，並檢視 `qa_output/playtest_contact_sheet.png`。
