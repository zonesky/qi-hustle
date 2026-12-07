# src/components/AGENTS.md — 前端 UI、PixiJS 盒庭與紙娃娃規範

本目錄規則適用 `src/components/*`（Agent C 負責 `board/`、`hud/`、`modals/`、`debug/`；Agent D 負責 `diorama/`、`sandbox/`）。必讀規格書：`docs/05_UI_HUD_DESIGN_SYSTEM.md`、`docs/03_ART_PAPERDOLL.md`，相關技能請載入 `qi-pixijs-diorama` 與 `qi-game-feel-audio`。

## 強制技術與視覺紅線

1. **9 狀態 FSM 與 `pendingQueue`**
   - 處於 `DRAGGING` 或 `RESOLVING_MERGE` 時，所有外部事件一律排入 `pendingQueue`，嚴禁直接修改盤面。
   - 每次回到 `IDLE` 時寫入含 `prngState` 的 `localStorage` 原子快照。

2. **響應式雙版面（Responsive Dual-Layout）**
   - **手機（`< 1024px`）**：9:16 直式單欄（`TopHud → TeaShopDiorama → JokerBar → OrderCards → GameBoard`），鎖定 `100dvh`、`overscroll-behavior: none`、`touch-action: none`；`< 8px && < 150ms` 觸發單擊檢視，`>= 8px` 進入拖曳（門檻透過 `src/data/tuning.json` 熱調）。
   - **桌機（`>= 1024px` / `lg:`）**：劇院置中雙欄機台（`max-w-[1360px]`，左欄 42% `TopHud + 比例鎖定 TeaShopDiorama + 縱向 OrderCards`，右欄 58% `JokerBar + GameBoard`），彈窗遮罩覆蓋全螢幕、內卡響應式放大。

3. **UI/HUD 設計系統與 12px 字級底線**
   - 全站 DOM 與 PixiJS 單一字體鎖定 `Noto Sans TC`，所有數字強制 `tabular-nums`；嚴禁混用 `Zen Maru Gothic` / `Sono` 或純黑 `#000000`（全局描邊 `#4A3525`）。
   - 嚴格套用 6 階語意字級（`.qh-type-display` / `title` / `body` / `hud-lg` / `hud-md` / `tag`）與容器高度階梯（`.qh-tag` / `.qh-hud-pill` / `.qh-btn-3d`）。
   - **禁止任何 `< 12px` 微字級**（如 `text-[9px]`、`text-[10px]`、`text-[11px]`）。
   - 單行圖文元件必須採 `inline-flex items-center justify-center leading-none`（圖示 `1.25×` 比例 + `shrink-0`，垂直中心偏差 `<= 1.5px`）。
   - 雙視口（`390×844` 與 `1280×800`）最高 HUD 密度下必須零橫向溢位（`scrollWidth <= innerWidth + 1`）；主要觸控目標建議 `>= 44px`。

4. **PixiJS v8、非阻塞與減敏動態**
   - PixiJS 必須使用 v8 非同步 `await app.init(...)` 語法，以 CSS 容器鎖定畫布比例不變形，並在元件卸載時徹底銷毀釋放 WebGL Context；盒庭人物與前景家具須以 `sortableChildren` 實作 Y-Sorting。
   - **首幀非阻塞**：禁止在資源或雲端讀檔完成前卡死首幀，待載入資產須提供安全佔位或漸進式進度。
   - **減敏動態（`prefers-reduced-motion`）**：嚴禁 `> 3 Hz` 全螢幕閃爍；啟用減少動態時應收斂晃動與過場。
   - **單輪上限 1 次視覺打磨（Polish Pass）**：依 `Contact Sheet` 修補硬傷後重跑確認，避免無止盡微調。

5. **漸進式資產熱替換與除錯隔離**
   - 所有圖片路徑一律經由 `src/data/assetsManifest.ts` 讀取，採單筆 `status: 'placeholder' | 'approved'` 控管，僅渲染已簽核資產，載入失敗自動退回灰盒佔位。
   - 獨立素體紙娃娃：每位角色各自擁有 `baseBodyAsset`（禁共用公版人形）；`outfit` 採角色專屬並啟用 `replacesBaseBody: true`，其餘 6 槽透過 `AnchorTransform` 全角色通用。
   - `DebugDrawer` 與 `window.__qiGame` 僅在 `import.meta.env.DEV` 或 `?debug=1` 載入，正式版須可 Tree-Shaking 移除。
   - **Debug 快速跳轉雙軌同步**：新增任何 `GamePhase`、模式或獨立彈窗／功能頁時，必須同步於 `src/types/debug.ts`、`src/components/debug/debugJumpRegistry.ts`（`DEBUG_JUMP_TARGETS`）與 `src/store/slices/debugSlice.ts`（`debugJumpSection`）註冊跳轉目標，確保 `DebugDrawer` 分類按鈕、`window.__qiGame.sendAction('jumpSection', '<id>')` 與 `?debug=1&jump=<id>` 一致直達且自動補齊可測試狀態（以 `Math.max` 保留較高現有資源、點擊跳轉後收合抽屜）。
