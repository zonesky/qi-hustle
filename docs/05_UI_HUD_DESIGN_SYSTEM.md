# 05 — UI/HUD Design System（介面、字級與對齊規範）

> 本文件為《煉氣打工仔：巷口靈茶舖》（Qi Hustle）UI/HUD 視覺系統與排版幾何的單一真實來源（Single Source of Truth）。所有 DOM 元件與 PixiJS 畫布文字必須嚴格遵守本規範，並受雙軌自動化 QA（`npm run qa:ui` 與 `npm run qa:playtest`）強制把關。

---

## 1. 單一字體與數字等寬原則（Single Font Family & Tabular Numerals）

* **唯一字體家族（DOM & PixiJS 共用）**：
  `"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, -apple-system, sans-serif`
* **禁止混用字體**：嚴禁引入日文字體或等寬測量字體（如 `Zen Maru Gothic`、`Sono` 等），避免中文缺字、基線偏移與字距跳動。
* **數字對齊**：所有計分、步數、靈石、金幣、倒數與倍率數字一律套用 `font-variant-numeric: tabular-nums`（`tabular-nums`），確保動態跳動時不產生水平位移。
* **單一真實來源**：常數定義於 `src/data/uiTokens.ts`（`UI_FONT_FAMILY`、`PIXI_TEXT_DEFAULTS` 等），CSS 語意類別定義於 `src/index.css`。

---

## 2. 六階語意字級系統（6-Tier Semantic Typography Scale）

> **硬性底線（12px Floor）**：全站任何可見文字的計算後字級（computed `fontSize`）不得低於 **`12px`**（`0.75rem`）。嚴禁使用 `text-[8px]`、`text-[9px]`、`text-[10px]`、`text-[11px]` 或任何小於 `12px` 的任意字級。

| 語意類別 | 手機版（`< 1024px`） | 桌機版（`>= 1024px`） | 字重（Weight） | 行高（Line Height） | 適用場景 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `.qh-type-display` | `1.5rem` (`24px`) | `1.875rem` (`30px`) | `900` | `1.15` | 開店標題、勝利／破產橫幅 |
| `.qh-type-title` | `1.0625rem` (`17px`) | `1.25rem` (`20px`) | `900` | `1.2` | 彈窗標題、區塊主標 |
| `.qh-type-body` | `0.875rem` (`14px`) | `0.9375rem` (`15px`) | `700` | `1.45` | 角色對話、規則說明、敘事描述 |
| `.qh-type-hud-lg` | `0.9375rem` (`15px`) | `1rem` (`16px`) | `900` | `1` (`tabular-nums`) | 主要 KPI 計數（業績、步數、金幣、Fever、主按鈕文字） |
| `.qh-type-hud-md` | `0.75rem` (`12px`) | `0.875rem` (`14px`) | `800` / `900` | `1` (`tabular-nums`) | 次要 HUD 標籤、訂單品名、Joker 槽位、盤面提示 |
| `.qh-type-tag` | `0.75rem` (`12px`) | `0.75rem` (`12px`) | `900` | `1` (`tabular-nums`) | 籌碼／倍率標籤、獎勵徽章、稀有度、等級標籤、數量徽章 |

---

## 3. 容器高度階梯（Container Height Ladder）

為確保觸控區一致性與視覺節奏，所有膠囊、標籤與主按鈕皆遵循三階容器高度：

1. **Tag 標籤（`.qh-tag`）**：
   * `min-height: 1.5rem`（`24px`，`min-h-6`）、`padding-inline: 0.5rem`（`8px`，`px-2`）、`gap: 0.25rem`（`4px`，`gap-1`）
   * 固定 `display: inline-flex; align-items: center; justify-content: center; line-height: 1;`
2. **HUD Pill 膠囊（`.qh-hud-pill`）**：
   * `min-height: 2rem`（`32px`，`min-h-8`）、`padding-inline: 0.625rem`（`10px`，`px-2.5`）、`gap: 0.375rem`（`6px`，`gap-1.5`）
   * 固定 `display: inline-flex; align-items: center; justify-content: center; line-height: 1;`
3. **主要互動按鈕（`.qh-btn-3d`）**：
   * `min-height: 2.5rem`（`40px`，`min-h-10`），桌機／主要行動目標 `min-h-11`（`>= 44px` 觸控友善尺寸）
   * `gap: 0.375rem`（`6px`，`gap-1.5`）、`display: inline-flex; align-items: center; justify-content: center; line-height: 1;`

---

## 4. 圖文比例、對齊幾何與色彩間距紅線

* **1.25× 圖示比例鎖定**：
  * `12px` 文字（`.qh-type-tag`）→ `16px` 圖示（`w-4 h-4`）
  * `14px` 文字（`.qh-type-hud-md`）→ `18px` 圖示（`w-[18px] h-[18px]`）
  * `15–16px` 文字（`.qh-type-hud-lg`）→ `20px` 圖示（`w-5 h-5`）
* **垂直置中幾何（Vertical-Center Alignment Grammar）**：
  * 所有單行「圖示 + 文字」或「文字 + 數字」容器必須使用 `inline-flex items-center justify-center leading-none`，圖示加上 `shrink-0`，數字加上 `tabular-nums`。
  * 目標視覺垂直中心偏差 `<= 1px`（自動化 QA 閘道容許上限 `<= 1.5px`）。
* **4px 間距網格**：所有 padding 與 gap 優先對齊 `4 / 8 / 12 / 16px` 網格。
* **全局可可棕描邊**：主描邊與文字主色鎖定 `#4A3525`，**嚴禁使用純黑 `#000000` 或 `#000`**。

---

## 5. PixiJS 畫布文字一致性（PixiJS Canvas Consistency）

* **HiDPI 與像素對齊**：Renderer 啟用 `resolution >= 3`（`Math.max(window.devicePixelRatio || 1, 3)`）與 `roundPixels: true`，避免高解析螢幕下向量描邊與文字模糊。
* **字體同步**：所有 `TextStyle` 一律引用 `src/data/uiTokens.ts` 匯出的 `UI_FONT_FAMILY` / `PIXI_TEXT_DEFAULTS`。
* **最小可讀字級**：畫布內文字邏輯字級換算實際渲染高度必須等價於 **`>= 12px`**。

---

## 6. 雙軌自動化品質閘道（Dual-Track Automated QA）

1. **靜態掃描（`npm run qa:ui` → `tools/ui_audit.ts`）**：
   * 掃描 `src/**/*.{ts,tsx,css}` 與 `index.html`。
   * 攔截任何小於 `12px` 的任意 Tailwind 字級（如 `text-[10px]`、`text-[11px]`、`text-[0.625rem]`）。
   * 攔截 `.tsx` / `.css` 中的 `#000000` / `#000` 色碼（不含註解說明）。
   * 攔截禁用字體（`Zen Maru`、`Sono`）。
2. **執行期 DOM 稽核（`npm run qa:playtest` → `tools/playtest_qa.ts`）**：
   * 於手機（`390×844`）與桌機（`1280×800`）之待機與彈窗狀態執行 `runUiDesignAudit(page, label)`：
     * 所有可見葉節點文字 `fontSize >= 12px`（容許浮點誤差 `11.9px`）。
     * 所有可見文字 `fontFamily` 必須包含 `Noto Sans TC`。
     * 所有單行橫向排列的 `.qh-hud-pill`、`.qh-tag` 與含圖示按鈕，其圖示與文字垂直中心偏差 `<= 1.5px`。


---

## 7. v1.9 紙雕 HUD 融合與空間配比定案（Diorama Patron演出 ＋ Tidy OrderCards ＋ Mobile Board Priority）

* **現有 HUD 全元件無遺漏清單 ＋ 未來擴展槽**：
  * **`TopHud`**：雕刻木 Day 牌匾＋店名、裝扮／扭蛋鈕（含 `gachaTickets > 0` 紅點）、圖鑑鈕、**`⋯` 未來功能紙摺擴展槽**（手機收折進展開抽屜；桌機寬螢幕可展開顯示分頁／入口）、剩餘步數、零用錢、Fever 搖搖杯能量鈕、營業目標進度條。
  * **`TeaShopDiorama`（純來客演出）**：街角靈茶舖 2.5D 立體紙雕盒庭 ＋ **有訂單之客人紙雕立牌在巷弄內光顧**（純視覺演出，**不放文字氣泡**）。
  * **`OrderCards`（整齊紙雕訂單卡）**：維持獨立整齊的紙雕訂單卡列，完整呈現顧客紙雕頭像、需求品項晶片（圖示＋Lv＋品項名＋靈石數值）與朱紅交單按鈕，確保資訊清晰易讀。
  * **`JokerBar`**：左側 5 格鎮店法寶木架（含拖曳排序與鎖頭狀態）＋ **右側實體朱紅垃圾桶回收托盤**（維持最短拖曳路徑）。
  * **`GameBoard`**：單擊檢視資訊列 ＋ 模組化能力 Skin 內嵌木盤（支援不規則 `VOID` 挖空與 `6×6～8×8`）。
* **手機直式 `390×844` 主盤面絕對優先配比（盤面 ≥ 55%）**：
  * `TopHud`：精簡為 2 緊湊列（約 `84px`，右上 `⋯` 收折未來功能）
  * `TeaShopDiorama`（精簡寬景盒庭＋巷弄光顧客人立牌，無氣泡）：約 `100px`
  * `OrderCards`（整齊橫排紙雕訂單卡，完整資訊）：約 `105px`
  * `JokerBar`（5 格法寶架＋右側朱紅回收盤）：約 `54px`
  * `GameBoard`（檢視條＋主盤面）：吃滿剩餘 **`~475px+`（≥ 55% 螢幕高度）**，確保 6×6～8×8 拖曳手感。
* **桌機橫式 `1280×800` 雙欄劇院機台**：
  * **左欄（42%）**：`TopHud`（利用寬螢幕展開未來功能入口）＋ 寬景互動盒庭（含巷弄光顧客人立牌）＋ 縱向整齊紙雕訂單卡。
  * **右欄（58%）**：`JokerBar`（5 格法寶架＋右側朱紅回收盤）＋ 單擊檢視條 ＋ 大主盤面。
