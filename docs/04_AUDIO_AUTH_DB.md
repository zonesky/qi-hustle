# 04_AUDIO_AUTH_DB.md — 音訊、登入演出與 Firebase Spark 資料庫規格書

* **適用對象**：Agent D（Audio）、Agent E（Cloud, Auth & Co-op）
* **對應專案**：《煉氣打工仔：巷口靈茶舖》（Qi Hustle / `qi-hustle`）
* **版本基準**：`v1.8.1`

---

## 1. 音訊風格聖經與事件清冊（`src/types/audio.ts`）

### 1.1 聽覺基調與動態升調爽感
* **風格**：台味街邊 Lo-fi × 國風五聲調（古箏／竹笛／編鐘）× 誇張卡通喜劇音效；嚴禁悲壯史詩管弦樂。
* **《小丑牌》式動態升調**：連續合併（Combo）與 Joker 連環觸發時，程式即時調高 `playbackRate`（`1.0 → 1.08 → 1.16 → ... → 1.6`）。
* **台味記憶點**：客人／好友進店固定播放「台式便利商店開門叮咚聲（國風編鐘版）」。

### 1.2 6 首無縫循環配樂（`BgmId`）
| Track ID | 播放場景 | BPM 與編曲方向 | 切換方式 |
| :--- | :--- | :--- | :--- |
| `bgm_title` | 開場主畫面 / 選起局 | 110 BPM，竹笛＋清脆木魚，開門期待感 | 直接淡入 |
| `bgm_shop_day` | 日常營業（Day 1～6） | 95 BPM，台味巷口 Lo-fi 搭輕古箏撥弦 | 1s 交叉淡變 |
| `bgm_fever_shaker` | 《瘋狂搖搖杯》Fever | 145 BPM，電子節拍混搭雪克冰塊沙沙聲 | 瞬間切入，結束淡回 |
| `bgm_boss_day7` | Day 7 Boss / 共鬥大團單 | 130 BPM，快板二胡＋鑼鼓，喜劇緊張感 | 1s 交叉淡變 |
| `bgm_night_endless` | 24H 無盡大夜班 | 102 BPM，深夜夜市 City-Pop 混搭合成器 | 1s 交叉淡變 |
| `bgm_gacha` | 門口扭蛋機 / 換裝間 | 115 BPM，俏皮街機復古電子旋律 | 疊加並壓低主場景 |

### 1.3 強型別音訊介面（`src/types/audio.ts`）
```typescript
export type BgmId =
  | 'bgm_title'
  | 'bgm_shop_day'
  | 'bgm_fever_shaker'
  | 'bgm_boss_day7'
  | 'bgm_night_endless'
  | 'bgm_gacha';

export type SfxId =
  // 1. 登入與盤面合併核心（支援動態升調）
  | 'sfx_shutter_open'    // 鐵捲門嘩啦拉起聲
  | 'sfx_ui_click'        // 溫潤木頭點擊聲
  | 'sfx_item_pickup'     // 輕微氣泡吸起聲
  | 'sfx_item_drop'       // 放回木盤悶敲聲
  | 'sfx_merge_pop'       // 合併成功「啵！」（動態升調）
  | 'sfx_joker_trigger'   // 鎮店之寶觸發（算盤珠／風鈴，動態升調）
  | 'sfx_dark_recipe'     // 黑暗料理誕生（冒泡＋滑稽怪聲）
  // 2. 障礙與台味互動
  | 'sfx_web_break'       // 蜘蛛網撕裂聲
  | 'sfx_ice_crack'       // 冰封格敲碎聲
  | 'sfx_thunder_zap'     // 雷擊焦土劈下聲
  | 'sfx_shaker_shake'    // 雪克杯冰塊搖晃聲
  | 'sfx_store_chime'     // 台式便利店「叮咚！」進店聲
  | 'sfx_sword_whoosh'    // 好友飛劍外送破空聲
  | 'sfx_coin_cascade'    // 靈石結算嘩啦入袋聲
  // 3. 角色顏藝、劇本與扭蛋
  | 'sfx_char_pop'        // 波波賣萌「啵啾」彈跳聲
  | 'sfx_char_gasp'       // 吃到八卦／假髮飛走驚嚇聲
  | 'sfx_char_petrify'    // 喝黑暗料理石化裂開聲
  | 'sfx_char_meow'       // 丹尼的靈貓軟萌叫聲
  | 'sfx_gacha_crank'     // 扭蛋機轉動機械聲
  | 'sfx_gacha_ssr';      // 抽中 SSR 歡呼鑼鼓聲
```

---

## 2. $0 雙軌音訊 Workflow 與手機端硬性規範

* **雙軌生產**：
  * **軌 A（`src/audio/synthSfx.ts`）**：AGY 用 Web Audio API 程式合成點擊、合併啵聲、算盤升調、雷電白噪音（0 KB、零版權風險）。
  * **軌 B（`tools/audio_pipeline.py`）**：收集 CC0 免費商用庫（Pixabay / Freesound CC0 / Kenney；**嚴禁將 Suno/Udio 免費版直接用於商用發布**），透過 `pydub + ffmpeg` 執行：BGM 統一 `-16 LUFS` / SFX 統一 `-10 LUFS` → 尾端 `1.5s` 交叉淡變無縫 Loop → 短 SFX 打包單一 Audio Sprite → 輸出 `.webm (Opus)` ＋ `.mp3`（iOS 保底）至 `public/audio/`（總體積 `< 2.5 MB`）並自動產出 `src/data/audioManifest.ts`。
* **手機 Web 端 4 條鐵律（`src/audio/audioManager.ts` / Howler.js）**：
  1. 綁定一次性 `pointerdown` 解鎖 `AudioContext`。
  2. 監聽 `document.addEventListener('visibilitychange', ...)`，切頁或鎖屏**瞬間強制靜音暫停**。
  3. 抽獎／大結算時 BGM 自動在 `200ms` 內閃避（Ducking）至 `35%`。
  4. BGM / SFX 雙獨立滑桿與靜音開關即時存入 `localStorage`。

---

## 3. 兩階段「拉鐵捲門」登入演出時序

| 階段 | 2.5D 街角畫面演出 | 音樂與音效行為 | 背景技術動作 |
| :--- | :--- | :--- | :--- |
| **Stage 1：待命招牌** | 鐵捲門半開、霓虹燈箱微閃、波波門縫揮手、阿宏抱便當打哈欠；中央浮現木牌**【點擊拉門開張】**。 | 靜音待機（符合瀏覽器規範）。 | 預載首屏 WebP 與 SVG Sprite Sheet。 |
| **Stage 2：開門解鎖** | 點擊螢幕 → 鐵捲門 `0.8s` 捲起 → 店內暖光全亮、鏡頭推入主畫面。 | 喚醒 `AudioContext` → `sfx_shutter_open` 接 `sfx_store_chime` → `bgm_title` 4 小節竹笛前奏切入 Loop。 | 平行執行 Firebase Auth 靜默驗證與讀取 `users/{uid}`（用 `1.2s` 動畫藏掉讀檔等待）。 |
| **Stage 3：進入營業** | 選擇「繼續營業」或「開啟新起局」。 | `bgm_title` 與 `bgm_shop_day` `1.0s` 交叉淡變。 | 偵測未完成 `activeRun` 快照時彈出續玩確認。 |

---

## 4. 無痛帳號與 Firebase Spark `$0` 資料庫架構

### 4.1 帳號生命週期
1. **0 秒匿名開玩**：首次進站背景自動 `signInAnonymously()` ＋ 本機 `localStorage` 同步。
2. **一鍵 Google 轉正**：Day 1 通關或開社交／扭蛋時引導 `linkWithRedirect`（防手機彈窗攔截）綁定 Google，100% 繼承匿名進度。
3. **跨裝置衝突解決**：比對 `updatedAt` 與 `highestClearDay`，衝突時彈出「靈氣時空重疊」視窗讓玩家二選一。
4. **短碼好友 ID**：註冊配發 6 碼易讀代號（如 `BOBA-7414`），透過 `friendCodes/{shortCode}` O(1) 反查 `uid`。

### 4.2 Firestore 與 RTDB 集合結構
```text
firestore/
├── users/{uid}                         # 單文件核心存檔（登入僅耗 1 Read）
├── users/{uid}/inbox/{mailId}          # 非同步收件匣（黑暗料理整人、地攤互助）
├── friendCodes/{shortCode}             # 短碼反查 uid
├── publicProfiles/{uid}                # 公開名片（好友串門／排行榜用）
└── leaderboards/
    ├── endless/entries/{uid}           # 無盡大夜班總榜
    └── daily_{YYYYMMDD}/entries/{uid}  # 每日限定 Seed 榜

rtdb/ (用完即毀)
└── coopRooms/{roomCode}/
    ├── meta: { hostUid, status, bossTargetScore, currentScore, createdAt }
    ├── players/{uid}: { nickname, contribution, lastFeverAt, loadoutSnapshot, online }
    └── deliveryQueue/{msgId}: { fromUid, toUid, itemId, level, acked, timestamp }
```

### 4.3 核心資料庫型別契約（`src/types/database.ts`）
```typescript
import { CharacterLoadout } from './cosmetics';

export interface PlayerSaveDocument {
  schemaVersion: number; // 目前為 1，支援未來自動 Migration
  uid: string;
  authProvider: 'anonymous' | 'google';
  profile: {
    nickname: string;
    friendCode: string;
    customGreeting: string; // <= 25 字
    createdAt: number;
    updatedAt: number;
  };
  currencies: {
    spiritStones: number;
    achievementPoints: number;
    gachaTickets: number;
    moYuFragments: number;
  };
  progression: {
    highestClearDay: number;
    unlockedDifficultyTier: number; // 1 ~ 8
    shopRenovations: Record<string, number>;
    unlockedClueIds: string[];
    unlockedRecipeIds: string[];
    unlockedStarterIds: string[];
  };
  cosmetics: {
    ownedItemIds: string[];
    loadouts: Record<string, CharacterLoadout>;
  };
  stats: {
    totalRuns: number;
    totalMerges: number;
    highestEndlessScore: number;
    pranksSent: number;
    pranksReceived: number;
  };
  activeRun: Record<string, unknown> | null; // 單局原子快照（含 prngState）
}

export interface InboxMessage {
  id: string;
  type: 'dark_cuisine_prank' | 'stall_gift' | 'system_reward';
  fromUid: string;
  fromNickname: string;
  fromLoadout: CharacterLoadout;
  payload: {
    itemId?: string;
    rewardTickets?: number;
    note?: string;
  };
  claimed: boolean;
  createdAt: number;
}
```

---

## 5. 省流節流、安全規則與共鬥斷線容錯

1. **Dirty Flag 省流寫入**：合併與拖曳僅寫記憶體與 `localStorage`；**僅在「過關結算、抽扭蛋、變更穿搭、領取收件匣、手動同步」5 節點觸發 1 次 Firestore 寫入**。設定頁另附「匯出／匯入 JSON Base64 存檔碼」本機防呆。
2. **Firestore Security Rules 紅線**：
   * `users/{uid}`：僅 `request.auth.uid == uid` 可讀寫。
   * `publicProfiles/{uid}`：所有人可讀，僅本人可寫。
   * `users/{uid}/inbox/{mailId}`：已登入玩家可 `create`，僅收件人本人可 `read / update(claimed) / delete`。
   * `leaderboards/*`：驗證 `score` 為合法數字且 `uid == request.auth.uid`。
3. **RTDB 共鬥斷線容錯**：房間掛載 `onDisconnect()` 自動標記離線；房主斷線逾 `15s` 自動移交權限；`deliveryQueue` 外送飛劍若目標離線或 `5s` 內未 `acked`，自動退回寄件人盤面（或轉等值靈石），對局結束立即清除房間節點。