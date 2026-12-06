# v1.9 Papercraft 美術轉向與 HUD 融合 — 靜態設計決策參考

> **即時進度、認領表、分類待辦與踩坑紀錄已統一收編至根目錄 [`PROGRESS.md`](../PROGRESS.md)（Single Source of Truth）。**
> 本文件僅保留已拍板的靜態架構與設計共識，避免跨 Session 狀態重複或不同步。

---

## 1. 美術工藝與 99% 還原實機工法

- **單一統一工藝（Mobile ＋ Desktop 共用）**：
  - 全遊戲統一採用 `raw_assets/explore/papercraft/A-teashop-afternoon.jpg` 與 `E-mobile-hud-fusion.jpg` 的「微俯視立體紙雕木盒＋厚卡紙立牌」質感。
  - 霧面硬卡紙纖維、摺盒與十字插片結構、細可可棕切邊 `#4A3525`＋受光面微亮邊、暖宣紙底 `#EFE2CF`；**嚴禁純黑 `#000000`、貼紙白邊、毛氈／黏土感**。
- **99% 還原實機貼圖原則**：
  - 實機介面與盤面**不靠手寫 SVG 或純 CSS 漸層充數**，全面改用同源 AI 生成的真實紙雕貼圖（WebP 切件 ＋ CSS `border-image` / 9-slice 拼接 ＋ PixiJS 渲染）。
- **參考圖先行紀律（借鑑 `xikhar/papercraft` MIT）**：
  - 一律以 `A-teashop-afternoon.jpg` 為第一順位主風格輸入（角色搭 `figure-sheet.jpg`，**禁止混入舊水粉圖或平面 `paper-ui.jpg`**）。

---

## 2. HUD 無遺漏清單與盒庭／訂單分工

- **必保留現有 HUD 全元件**：
  - `TopHud`：Day 牌匾＋店名、裝扮／扭蛋鈕（含紅點）、圖鑑鈕、**`⋯` 未來功能紙摺擴展槽**、剩餘步數、零用錢、Fever 搖搖杯鈕、營業目標進度條。
  - `JokerBar`：5 格鎮店法寶木架（支援拖曳排序與鎖頭狀態）＋ **右側朱紅垃圾桶回收托盤**。
  - `GameBoard`：單擊檢視資訊列 ＋ 模組化能力 Skin 主盤面。
- **盒庭與訂單分工**：
  - **`TeaShopDiorama`（純來客演出，無氣泡）**：只顯示巷口茶舖與目前有訂單的客人紙雕立牌在巷弄內光顧（正式版採無人物底圖＋前景家具切件＋全身立牌走 PixiJS Y-Sorting）。
  - **`OrderCards`（獨立整齊紙雕訂單卡）**：保留整齊訂單卡列，完整呈現顧客紙雕頭像、需求品項晶片（圖示＋Lv＋品項名＋靈石）與朱紅交單按鈕。
- **雙端空間配比**：
  - **手機直式 `390×844`（主盤面 ≥ 55%）**：2 列緊湊 `TopHud`（~84px，右上 `⋯` 收折未來功能）→ 精簡寬景盒庭（~100px）→ 整齊橫排 `OrderCards`（~105px）→ `JokerBar`（~54px）→ 檢視條＋大主盤面（**~475px+**）。
  - **桌機橫式 `1280×800`（雙欄劇院）**：左欄 42%（`TopHud` 展開未來分頁＋寬景盒庭＋縱向整齊 `OrderCards`）；右欄 58%（`JokerBar`＋檢視條＋大主盤面）。

---

## 3. 模組化盤面能力 Skin 規格

- 每個開局流派（`StarterId`）或未來盤面能力對應一組 `BoardSkinId`（外框 9-slice 貼圖 ＋ 單格內凹卡紙貼圖 ＋ 四角落去背紙雕掛件），100% 相容不規則 `VOID` 挖空與 `6×6～8×8` 可變尺寸：
  - `starter_boba_king`：原木竹角框 ＋ 暖卡紙格 ＋ 紅燈籠與茶葉掛件
  - `starter_dark_alchemy`：玄石古銅框 ＋ 暗石紋格 ＋ 紫毒霧紙片雲與八卦角飾
  - `starter_thunder_gambler`：焦木夜市摺桌框 ＋ 焦糖格 ＋ 朱紅符咒角貼與金閃電紙雕
  - `starter_chill_mart`：奶白薄荷瓷磚框 ＋ 淺格 ＋ 角落趴睡軟爛靈貓紙雕

---

## 4. 開新 Session 快速接手提示詞

> 「請先讀 `PROGRESS.md` 與 `docs/PAPERCRAFT_MIGRATION_HANDOFF.md`，我們目前在 `feat/papercraft-art-direction` 分支，這次要認領並執行 **【填入類型 A / B / C / D / E / F】** 的項目。」
