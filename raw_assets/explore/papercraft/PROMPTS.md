# Papercraft Explore Wave 1 — Prompt Log

Gate: `GATE_1_PAPERCRAFT_EXPLORE`（`batchUnlocked: false`）。依 xikhar/papercraft `image-gen.md`：一份風格描述逐字重用，每張只換主題句；每次都附風格輸入圖（只取工藝）。

## 共用區塊

**STYLE_INPUT**（附圖角色說明）
> The attached images are style references from one handmade paper world. Make a new image in exactly their visual language. Copy only the craft: thin flat die-cut cards, upright round things as two crossed cards, volumes as folded boxes, the flat printed illustration with its thin dark cut line, the matte fibre ground, the long lens and its one sharp band. Do not copy their scenes, layouts, palettes or subjects, and leave out the small figure in the straw hat.

**STYLE**（= `art_tokens.json` `stylePrefix`）
> Macro photograph of a handmade pop-up papercraft world, matte rigid cardstock, every piece a thin flat die-cut card as thick as a playing card printed with a flat layered illustration, volume only from slotted crossed cards or folded boxes, chunky readable outlines with big countable motifs, thin dark cocoa brown (#4A3525) cut line on every silhouette with a pale highlight on the lit side only, warm xuan-paper cream (#F7EFE2) and light wood (#C89B6E) palette with dark wood (#8C5E35) and vermilion (#E85D4A) and spirit gold (#F4B942) accents, warm top-left lantern light with soft warm-brown shadows, cozy Taiwanese alley tea shop with a playful xianxia twist.

**AVOID**
> sculpted, moulded, clay, foam, felt, rounded toy, thick blocks, glossy CG render, flat vector art, an even white sticker rim around every piece, glow, pure black, sky, horizon, table, room around the model, page edge, border, any text, letters or logos.

## Frames

| ID | 目的 | 風格輸入 | 內容輸入 | 比例 |
|---|---|---|---|---|
| A | 茶舖場景・午後（主方向） | bakery-interior, spring-gardens | — | 4:3 |
| B | 茶舖場景・夜市燈籠（光線／配色對照） | bakery-interior, snow-hamlet-night | — | 4:3 |
| C | 波波拆件設定圖（紙娃娃部件） | figure-sheet, bakery-interior | archive/golden_style_ref_gouache_v1.8.1.png（只取角色設計） | 16:9 |
| D | 茶飲 Lv.1/3/5 卡片＋材質特寫（48px 辨識度） | material-close, figure-sheet | — | 16:9 |

**A subject**：a small Taiwanese alley bubble-tea stall, late afternoon: a wooden tea counter built as a folded box with a gold cocktail shaker and two jars of tapioca pearls, a red paper lantern of two crossed cards, a stack of small red plastic stools, a little bronze alchemy cauldron puffing a paper swirl of spirit steam, potted tea herbs, a blank hanging shop sign card; one tiny chibi mochi girl paper puppet (cream bob hair, green two-leaf sprout with red bow, peach apron) behind the counter on a stand tab; grey-green alley paving printed on the ground card.

**B subject**：the same stall at night-market time: several glowing red paper lanterns, string lights as small paper cut-outs, a warm amber pool of light around the counter against deep indigo-plum shadows printed on the ground card, the chibi mochi girl puppet shaking the gold shaker.

**C subject**：character design sheet of 波波 Bobo as separate die-cut paper parts (keep her exact design from the content image: cream bob hair with two side buns, green two-leaf sprout with red bow, blank face with dot eyes and pink cheeks, peach long-sleeve top, cream apron with a bubble-tea badge, cream socks and shoes, short chubby mochi proportions). Top row head front/side/back; middle row torso with apron front/side/back; bottom row one arm, one leg, the bubble-tea cup prop. Flat frontal scan on flat #FF00FF magenta, wide gaps, no cast shadow, no text.

**D subject**：left two thirds: three die-cut paper card game items in one row on flat #FF00FF magenta with wide gaps, bubble tea Lv.1 (plain small paper cup), Lv.3 (taller cup with tapioca pearls and a lid), Lv.5 (ornate gold-rimmed spirit tea cup with a jade leaf and a small paper swirl of qi), sizes and silhouettes clearly stepping up; right third: one extreme macro close-up of the Lv.5 card's edge showing card thickness, the dark cut line, the lit-side pale highlight and matte paper fibre.

## Verdict Log

| ID | 引擎 | 判定 | 取用／問題 |
|---|---|---|---|
| A | `image-generator` | **PASS (主場景 Golden Ref 候選)** | 紙雕工藝完整命中（摺盒櫃檯、十字插片燈籠與珍珠罐、紙片丹爐與靈氣、波波立牌含底座、印刷巷弄地板、微距景深與可可棕切邊＋受光淺邊）；零文字、零純黑、零塑膠／毛氈感。 |
| B | `image-generator` | **PARTIAL (僅供夜市暖燈氛圍參考)** | 燈籠發光與串燈有紙雕氛圍，但四角出現純黑背景（違規）、波波髮型跑樣（變棕長髮無嫩芽）、混入蒸籠包子等非靈茶舖道具。不適合作主場景 Golden Ref。 |
| C | `image-generator` | **PARTIAL (角色結構過關，缺紙雕卡紙紋理)** | 波波造型、3×3 拆件佈局與 `#FF00FF` 底色乾淨，但受舊 `golden_style_ref_gouache_v1.8.1.png` 影響偏回平滑水粉粗描邊；下一輪應以 A＋`figure-sheet.jpg` 為主風格輸入補上卡紙纖維與薄切邊。 |
| D | `image-generator` | **PASS (材質與 48px 驗證過關；不可直接切圖)** | 右側微距切邊與紙纖維極佳；`D-48px-test.png` 驗證 Lv.1/3/5 在 48×48px 辨識度明確。左半部因帶散景背景與立體斜拍，正式產 3×3 精靈表須與材質特寫拆開並鎖定純平掃 `#FF00FF`。 |


---

# Papercraft Explore Wave 2 — HUD 融合、顧客紙雕頭像與盤面 Skin

Main Style Input：`raw_assets/explore/papercraft/A-teashop-afternoon.jpg`（列為第一位風格輸入），搭配 `paper-ui.jpg`（E/F/G）或 `figure-sheet.jpg`（H）。
共用規則：所有 UI 標籤與數字位置保留空白紙卡槽／橫線（嚴禁亂碼文字、字母或 Logo）；零純黑 `#000000`；可可棕 `#4A3525` 細切邊＋受光面淺亮邊；霧面硬卡紙纖維。

## Wave 2 Frames

| ID | 目的 | 主風格輸入 + 輔助風格輸入 | 比例 |
|---|---|---|---|
| E | 手機 9:16 主畫面融合（TopHud + Diorama + 紙雕人像訂單 + 主盤面） | `A-teashop-afternoon.jpg` + `paper-ui.jpg` | 9:16 |
| F | 桌機 16:10 雙欄劇院版面融合（左 42% / 右 58%） | `A-teashop-afternoon.jpg` + `paper-ui.jpg` | 16:10 |
| G | 4 種盤面能力對應 Skin（2×2 展示） | `A-teashop-afternoon.jpg` + `paper-ui.jpg` | 16:9 |
| H | 顧客紙雕頭像 2×3 精靈表（`#FF00FF` 平掃，修復 C 的水粉偏移） | `A-teashop-afternoon.jpg` + `figure-sheet.jpg` | 16:9 |

**E subject**：a vertical 9:16 mobile game screen mockup built entirely in handmade pop-up papercraft and die-cut paper UI on a warm parchment desk surface (#EFE2CF) filling every edge. Top: compact die-cut paper HUD bar (blank paper progress pill, step counter card, coin tag with no text) directly above the miniature pop-up papercraft Taiwanese alley tea shop diorama (from the first image: Bobo paper puppet behind the wooden counter, red crossed-card lantern, small bronze alchemy cauldron). Middle-upper: a slim wooden paper shelf holding 3 small die-cut talisman joker cards, directly above 2 horizontal papercraft customer order cards — each order card has a layered die-cut papercraft character portrait on the left (Card 1: tipsy young cultivator girl with twin buns hugging a steel thermos; Card 2: cool male sword immortal with a flying sword hilt behind his shoulder) paired with 2 small die-cut bubble-tea and elixir requirement icons on the right and a blank stamp slot. Lower half: the 6x6 main merge board seamlessly integrated as a recessed warm cedar-wood and kraft-cardboard papercraft tray (#C89B6E / #E8D5BE) with crisp recessed grid cells and bamboo corner accents holding die-cut papercraft bubble-tea cups (Lv.1-Lv.5), a gold shaker spawner card, and a bronze cauldron spawner card. Zero text, zero letters, zero pure black.

**F subject**：a 16:10 desktop theater dual-column cabinet game screen built entirely in handmade pop-up papercraft and die-cut paper UI on a warm parchment desk surface (#EFE2CF) filling every edge. Left column (42% width): top compact die-cut paper HUD pills (blank slots, no text) above a framed pop-up papercraft Taiwanese alley tea-shop diorama (from the first image), above 2 stacked horizontal papercraft customer order cards (each with a layered die-cut papercraft character portrait on the left — tipsy girl with thermos, cool sword immortal — and 2 die-cut tea/pill requirement icons on the right). Right column (58% width): a wooden papercraft shelf holding 4 die-cut talisman joker cards at the top, above a large recessed 6x6 warm cedar-wood and kraft-cardboard papercraft merge board filled with die-cut bubble-tea cups, elixir pills, a gold shaker spawner card, and a bronze cauldron spawner card. Zero text, zero letters, zero pure black.

**G subject**：a clean 2x2 grid showcasing 4 distinct papercraft skins for a 6x6 recessed merge board tray on a warm parchment desk (#EFE2CF), viewed from slightly above with consistent studio lighting, each holding a few small die-cut bubble-tea and cauldron cards inside crisp cells, zero text: Top-left (Tea Shop Classic): warm cedar wood and bamboo-corner papercraft tray with a tiny red paper lantern and tea-leaf trim. Top-right (Dark Alchemy Basement): weathered dark slate-stone and antique bronze cardstock tray with layered purple paper-cut toxic mist clouds on 2 cells and subtle bagua border inlays. Bottom-left (Thunder Gambler Stall): scorched night-market folding-table cardstock tray with vermilion paper-talisman corner tabs and spirit-gold zigzag paper lightning ornaments. Bottom-right (Chill Mart Convenience): cozy cream-and-mint tiled cardstock tray with a tiny lounging die-cut spirit cat puppet perched on the bottom-right corner.

**H subject**：character portrait sheet of 6 separate flat frontal die-cut papercraft character bust portraits arranged in a clean 2x3 grid on a flat uniform #FF00FF solid magenta chroma-key background with wide gaps, no cast shadow, no text. Strictly match the cardstock fibre texture, flat layered cut-paper construction, and thin dark cocoa brown (#4A3525) cut line with a pale highlight on the lit side only from the attached style references (do NOT make smooth gouache stickers). Top row: (1) cute chubby mochi girl with cream bob hair, side buns, green two-leaf sprout with red bow and peach apron; (2) tipsy cute cultivator girl with twin buns, flushed pink cheeks, hugging a small steel thermos; (3) cool handsome male sword immortal with topknot and a flying sword hilt behind his shoulder. Bottom row: (4) stern Taiwanese landlady auntie with hair curlers and jade earrings; (5) glamorous tall socialite lady in fur-trimmed robe; (6) handsome smiling male cultivator with a tiny cat perched on his shoulder.

## Wave 2 Verdict Log

| ID | 引擎 | 判定 | 取用／問題 |
|---|---|---|---|
| E | `image-generator` | **PASS（手機 9:16 融合方向確定）** | TopHud＋Diorama＋紙雕頭像訂單＋內嵌木質 6×6 主盤面一體化極佳；僅 3 張小 Joker 卡偶見極小 `JOKER` 字樣與右側牆面微字，實作時由程式渲染空白卡面與真實 UI 數字即可。 |
| F | `image-generator` | **PASS（桌機雙欄劇院融合方向確定）** | 左欄（HUD＋盒庭框＋紙雕頭像訂單）與右欄（木架 4 張幾何符咒卡＋6×6 內嵌木盤面）比例與紙雕材質高度一致，零文字、零純黑；可作為桌機版排版與材質目標。 |
| G | `image-generator` | **PASS（4 款盤面 Skin 方向全過）** | 對應 `starters.ts` 四流派（巷口手搖木框＋紅燈籠、黑心煉丹玄石＋紫毒霧紙片、雷劫賭徒焦木＋朱紅符角＋金閃電、佛系便利店薄荷瓷磚＋角落靈貓），四款格線對比與辨識度皆佳。 |
| H | `image-generator` | **PASS（修正 C 的水粉偏移，卡紙質感命中）** | 改用 `A`＋`figure-sheet.jpg` 後成功擺脫水粉粗邊，6 位角色（波波、米米、劍仙、包租婆、旦旦、丹尼）皆具真實卡紙纖維與薄可可棕切邊；僅 `#FF00FF` 底略帶柔陰影，進 `asset_pipeline.py` 時搭配 `rembg` 可清乾淨。 |


---

# Papercraft Explore Wave 3 — 統一立體紙雕 HUD 定案探索（手機＋桌機同源）

Main Style Inputs（依序附圖，**嚴禁附 `paper-ui.jpg` 或舊版水粉圖**）：
1. `raw_assets/explore/papercraft/A-teashop-afternoon.jpg`（主盒庭與卡紙工藝）
2. `raw_assets/explore/papercraft/E-mobile-hud-fusion.jpg`（統一立體紙雕 HUD 與內嵌木盤工藝）
3. `raw_assets/explore/papercraft/H-customer-portraits-sheet.jpg`（顧客紙雕立牌工藝）

共用規則：手機與桌機 100% 共用同一套「立體紙雕木盒＋厚卡紙立牌」質感；零文字／數字／亂碼（文字區留空白紙卡槽或橫線）；零純黑 `#000000`；可可棕 `#4A3525` 細切邊＋受光面淺亮邊；不得遺漏任何現有 HUD 控制項（Day 牌匾、裝扮鈕含紅點、圖鑑鈕、`⋯` 未來擴展槽、步數、零用錢、Fever 搖搖杯、進度條、盒庭、無框紙雕顧客立牌＋需求氣泡、5 格法寶木架＋右側朱紅垃圾桶回收盤、單擊檢視列、模組化 6×6 內嵌木盤）。

## Wave 3 Frames

| ID | 目的 | 風格輸入（依序） | 比例 |
|---|---|---|---|
| I | 手機 9:16 完整 HUD 統一立體紙雕定案圖 | `A-teashop-afternoon.jpg`, `E-mobile-hud-fusion.jpg`, `H-customer-portraits-sheet.jpg` | 9:16 |
| J | 桌機 16:9 雙欄劇院完整 HUD 統一立體紙雕定案圖 | `A-teashop-afternoon.jpg`, `E-mobile-hud-fusion.jpg`, `H-customer-portraits-sheet.jpg` | 16:9 |

**I subject**：a vertical 9:16 mobile game screen mockup built ENTIRELY in one unified tactile pop-up papercraft and recessed wooden tray craft (matching the exact craft of the attached references) on a warm parchment desk surface (#EFE2CF) filling every edge, zero text, zero pure black. Top section (TopHud, 3 compact rows): Row 1 has a carved wooden Day/shop plaque on the left, and on the right three chunky die-cut paper buttons: a Wardrobe/Gacha hanger-dress button with a tiny vermilion dot, a Recipe Book button with an open-book icon, and a folded-paper three-dots expansion button for future features; Row 2 has three die-cut paper pills side by side: a footsteps counter pill, a spirit-gold coin pill, and a golden Fever shaker-cup gauge button; Row 3 has a slim die-cut spirit-stone progress bar. Directly below TopHud: the framed miniature pop-up papercraft alley tea shop diorama (from the first image: Bobo paper puppet behind the wooden counter, red crossed-card lantern, steaming bronze alchemy cauldron, red stools). Middle section (Frameless Order Standees): NO rectangular order card boxes — 3 die-cut papercraft customer standees (Mimi hugging a thermos, cool Sword Immortal with sword hilt, glamorous Dandan in fur-trimmed robe) standing directly in a row on paper stand tabs, each with a die-cut paper speech bubble above/beside them showing 1 to 2 tiny bubble-tea or elixir icons, a blank stone slot, and a small vermilion ready-stamp. Middle-lower bar (JokerBar): on the left, a 5-slot wooden talisman shelf holding 3 geometric paper talisman cards (no text), 1 empty slot, and 1 slot with a small padlock icon; on the right side of the same shelf, a distinct vermilion wooden recycle/trash tray with a die-cut trash-can icon. Bottom half: a thin paper inspect-info strip right above a recessed 6x6 modular cedar-wood and bamboo-corner papercraft merge board tray with tiny red lantern and tea-leaf corner ornaments, holding die-cut papercraft bubble-tea cups, elixirs, a gold shaker spawner, and a bronze cauldron spawner.

**J subject**：a 16:9 desktop dual-column theater cabinet game screen mockup built ENTIRELY in the exact same tactile pop-up papercraft and recessed wooden tray craft as the mobile screen (do NOT flatten into 2D vector UI), resting on a warm parchment desk surface (#EFE2CF) filling every edge, zero text, zero pure black. Left column (42% width): TopHud at the top with carved wooden Day plaque, die-cut Wardrobe/Gacha button with red dot, Recipe Book button, expanded future-feature paper tab, footsteps pill, gold coin pill, golden Fever shaker-cup gauge button, and spirit-stone progress bar; below TopHud is the framed pop-up papercraft alley tea-shop diorama (Bobo behind the counter, crossed-card red lantern, steaming cauldron); below the diorama are 3 frameless die-cut papercraft customer standees (Mimi with thermos, Sword Immortal, Dandan) standing on paper stand tabs with die-cut paper speech bubbles showing 1 to 2 tea/elixir icons and a vermilion ready-stamp. Right column (58% width): at the top, a 5-slot wooden talisman shelf (3 geometric paper talisman cards with no text, 1 empty slot, 1 padlocked slot) paired on its right end with a vermilion wooden recycle/trash tray with a die-cut trash-can icon; below it, a thin paper inspect-info strip directly above a large recessed 6x6 modular cedar-wood and bamboo-corner papercraft merge board tray with tiny red lantern and tea-leaf corner ornaments, filled with die-cut bubble-tea cups, elixirs, a gold shaker spawner, and a bronze cauldron spawner.

## Wave 3 Verdict Log

| ID | 引擎 | 判定 | 取用／問題 |
|---|---|---|---|
| I | `image-generator` | **PASS（手機 9:16 統一紙雕 HUD 定案圖）** | 100% 統一為 Frame A＋E 質感；完整收錄 Day 牌匾、裝扮含紅點、圖鑑、`⋯` 未來擴展槽、步數、零用錢、Fever 搖搖杯、進度條、盒庭、3 位無框紙雕立牌＋需求氣泡、5 格法寶架＋朱紅回收盤、檢視列與模組化木盤。僅 AI 佔位字樣與 6×2 示意格數由實機 DOM/SVG 精準接手即可（重試遇 429 額度上限）。 |
| J | `image-generator` | **PASS（桌機雙欄統一紙雕 HUD 定案圖）** | 成功修正 Wave 2 F 的平面化與缺件問題，與手機版 I 共用同一套卡紙／原木工藝與完整 HUD；右欄 5 格法寶架＋朱紅回收盤、檢視條與模組化 6×5 示意盤面比例協調。僅 AI 佔位英文字樣與第 3 位客人替換成丹尼（重試遇 503 忙線），不影響定案。 |


---

# Papercraft Explore Wave 4（待生圖額度恢復後執行 — 盒庭純來客演出＋整齊紙雕訂單卡＋手機大盤面）

Main Style Inputs（依序附圖，**嚴禁附 `paper-ui.jpg` 或舊版水粉圖**）：
1. `raw_assets/explore/papercraft/A-teashop-afternoon.jpg`（主盒庭與卡紙工藝）
2. `raw_assets/explore/papercraft/I-mobile-hud-unified-v3.jpg`（統一紙雕 HUD 與木盤工藝）
3. `raw_assets/explore/papercraft/H-customer-portraits-sheet.jpg`（顧客紙雕立牌工藝）

共用修正目標：
- **盒庭純來客演出（無氣泡）**：茶舖盒庭右側巷弄內站立對應有訂單的 3 位紙雕顧客立牌，表示來店光顧，**不放文字氣泡**，維持場景清爽。
- **保留整齊紙雕訂單卡**：盒庭下方恢復整齊的紙雕訂單卡列（左側紙雕顧客頭像＋右側品項晶片格子與朱紅交單章），確保資訊整齊可讀。
- **手機主盤面 ≥ 55% 高度**：TopHud 壓縮為 2 緊湊列（~10%）＋ 精簡寬景盒庭（~12%）＋ 整齊橫排訂單卡（~13%）＋ 5 格法寶架與朱紅回收盤（~7%）＋ 大型 6×6 內嵌木盤（≥ 55%）。
- **桌機雙欄**：左欄 42%（TopHud＋寬景盒庭含來客立牌＋縱向整齊紙雕訂單卡）、右欄 58%（5 格法寶架＋朱紅回收盤＋檢視條＋6×6 大盤面）。
- **嚴禁任何英文字／亂碼**，所有標籤改為純空白紙槽或幾何圖示；維持零純黑 `#000000`。

## Wave 4 Frames

| ID | 目的 | 風格輸入（依序） | 比例 | 預計檔名 |
|---|---|---|---|---|
| K | 手機 9:16（2 列 TopHud＋來客演出盒庭＋整齊訂單卡＋≥55% 大盤面） | `A`, `I`, `H` | 9:16 | `K-mobile-diorama-orders-v4.jpg` |
| K2 | 手機 9:16 v4b（對齊 `L` 純圖示工藝＋檢視條外移＋壓縮上方 HUD） | `L`, `A`, `H` | 9:16 | `K2-mobile-diorama-orders-v4b.jpg` |
| L | 桌機 16:9（左欄 TopHud＋來客演出盒庭＋縱向整齊訂單卡／右欄 6×6 大盤面） | `A`, `I`, `H` | 16:9 | `L-desktop-diorama-orders-v4.jpg` |

**K subject**：a vertical 9:16 mobile game screen mockup in the exact unified handmade pop-up papercraft and recessed wooden tray craft on a warm parchment desk (#EFE2CF), ZERO text, ZERO letters, ZERO numbers, ZERO pure black. Top 10% (compact 2-row TopHud): Row 1 has a blank wooden Day plaque on the left and three die-cut icon buttons on the right (Wardrobe hanger with tiny red dot, Open Recipe Book, folded-paper three-dots button); Row 2 has three compact pills side by side (footsteps icon, gold coin icon, golden Fever shaker-cup gauge) plus a thin progress bar along the bottom edge. Upper 12% (Compact Wide Alley Diorama with Visiting Patrons, NO speech bubbles): ONE wide framed pop-up papercraft Taiwanese alley tea shop where Bobo stands behind the wooden counter on the left, and 3 small die-cut papercraft customer standees (Mimi, Sword Immortal, Dandan) stand visiting in the right-hand alley street cleanly with NO speech bubbles or UI clutter. Middle-upper 13% (Tidy Horizontal Row of Structured Papercraft Order Cards): 3 neat side-by-side rectangular die-cut papercraft order cards directly below the diorama, each showing a small die-cut customer portrait on the left, 2 neat paper item-requirement slots + blank reward lines in the middle, and a small vermilion stamp button. Middle 7% (slim JokerBar): 5-slot wooden talisman shelf (3 geometric symbol cards with no text, 1 empty slot, 1 padlocked slot) on the left + a vermilion wooden recycle tray with a die-cut trash-can icon on the right. Bottom 56% (HUGE Primary Merge Board): a thin blank paper inspect strip directly above a large, tall, clearly visible 6x6 (all 36 recessed cells visible!) modular cedar-wood and bamboo-corner papercraft merge board with tiny red lantern and tea-leaf corner ornaments, filled with die-cut bubble-tea cups, elixirs, a gold shaker spawner, and a bronze cauldron spawner.

**L subject**：a 16:9 desktop dual-column theater cabinet game screen mockup in the exact unified handmade pop-up papercraft and recessed wooden tray craft on a warm parchment desk (#EFE2CF), ZERO text, ZERO letters, ZERO numbers, ZERO pure black. Left column (42% width): at the top, a compact papercraft TopHud with blank wooden Day plaque, Wardrobe hanger button with red dot, Open Recipe Book button, folded-paper future-feature tab, footsteps pill, gold coin pill, golden Fever shaker gauge, and spirit-stone progress bar; in the middle, a framed pop-up papercraft Taiwanese alley tea-shop diorama where Bobo stands behind the counter and 3 die-cut papercraft customer standees (Mimi, Sword Immortal, Dandan) stand visiting in the alley street with NO speech bubbles; at the bottom of the left column, 2-3 stacked neat horizontal papercraft order cards, each with a die-cut customer portrait on the left, clean item-requirement icon slots + blank lines in the middle, and a vermilion stamp button on the right. Right column (58% width): at the top, a 5-slot wooden talisman shelf (3 geometric symbol cards with no text, 1 empty slot, 1 padlocked slot) + vermilion wooden recycle tray with die-cut trash-can icon; below it, a thin blank paper inspect strip directly above a large 6x6 (all 36 recessed cells visible!) modular cedar-wood and bamboo-corner papercraft merge board with tiny red lantern and tea-leaf corner ornaments, filled with die-cut bubble-tea cups, elixirs, a gold shaker spawner, and a bronze cauldron spawner.

## Wave 4 Verdict Log

| ID | 引擎 | 判定 | 取用／問題 |
|---|---|---|---|
| K | `image-generator` | **REJECTED** | 檢視條壓進木盤第一列導致盤面僅剩 `6×4`、出現西方 `JOKER` 撲克牌字樣與 `$` 符號，盤面佔比遠低於 55%。 |
| K2 | `image-generator` | **PASS (工藝與元件結構定案；版面佔比由 C3/D2 CSS 鎖定)** | 改以 `L` 為第一風格參考重抽：100% 對齊 `L` 純圖示木框紙雕工藝（方孔銅錢、幾何法寶卡＋空槽＋鎖槽、零 `JOKER`／零 `$`／零亂碼）；檢視條完全移出木盤外且無遮擋；盤面完整呈現 `6×5`（30 格）。AI 原生 9:16 仍將盒庭畫得較高使盤面佔約 40%（第 2 次微調遇 `503` 容量上限），實機於 **C3 / D2** 以 Flex/CSS Grid 強制鎖定上方 ≤42%、主盤面 `6×6` ≥55%。 |
| L | `image-generator` | **PASS (桌機雙欄定案參考)** | 零任何英文字／亂碼；左欄 TopHud（含方孔銅錢）＋無氣泡來客盒庭＋2 張縱向整齊紙雕訂單卡；右欄 5 格法寶木架（3 幾何圖示＋1 空槽＋1 鎖槽）＋朱紅回收盤＋獨立檢視條＋竹節紅燈籠木盤；盤面呈 `6×5` 與店員造型偏差於實機由程式與 B2 正式立牌控制。 |
