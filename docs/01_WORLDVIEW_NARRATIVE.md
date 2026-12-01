# 01_WORLDVIEW_NARRATIVE.md — 世界觀、角色與結構化敘事規格書

* **適用對象**：Agent A（Architect & Data）、後續 AI 文案擴充工廠
* **對應專案**：《煉氣打工仔：巷口靈茶舖》（Qi Hustle / `qi-hustle`）
* **版本基準**：`v1.8.1`

---

## 1. 統一世界觀與防偏移護欄（`src/data/narrative/worldview_rules.json`）

### 1.1 世界觀核心設定
這不是傳統古裝仙俠，而是一個**「過度商業化的台味市井修仙界」**：
* **血汗服務業時代**：靈氣已被高度開發成民生能源。御劍飛行要考駕照、違停飛劍會被貼紅單、渡雷劫要買保險；修仙界最繁華的地方不是宗門大殿，而是山腳下霓虹符咒閃爍的**「外門夜市與街角靈茶舖」**。
* **底層生存哲學（吉伊卡娃味）**：高階修士在雲端揮霍靈石，主角群是最卑微的「外門小靈工」。他們不求長生不老，只求考過「煉氣三層打工檢定」、繳清師父跑路留下的洞府店租、下班能吃一顆特大雞腿便當。可愛日常背後藏著微暗黑真相（傳說中的飛升，其實是被抓去上界當 24 小時無薪發電實習生）。
* **雙層敘事載體**：表層靠交付靈氣手搖飲與奇葩法寶偷聽全宗門八卦；裡層隨局外翻修茶舖與推進章節，逐步拼湊師父跑路與飛升黑幕的真相。

### 1.2 台味修仙詞彙轉換表（Lexicon）
AI 生成文案時必須優先使用右側標準詞彙，維持世界觀一致：

| 現實台味概念 | 專案標準修仙詞彙 | 語境與反差用途 |
| :--- | :--- | :--- |
| 機車違停開單 | **飛劍違停貼紅單** | 街景日常、旦旦炫富梗 |
| 珍珠奶茶 / 手搖飲 | **靈珠仙奶 / 渡劫快樂水** | 核心商品、客製化甜度冰塊梗 |
| 雞腿便當 | **靈米特大雞腿便當** | 阿宏的核心執念與過關開箱彩蛋 |
| 房租 / 貸款 | **洞府月租 / 靈石學貸** | 底層社畜求生痛點 |
| 考證照 / 升遷 | **煉氣三層打工檢定** | 遊戲難度階級與階段性目標 |
| 飛升成仙 | **上界 24H 無薪發電實習** | 隱藏在可愛日常下的微暗黑主線 |

### 1.3 文案生成硬紅線（Hard Constraints）
* **禁止（DO NOT）**：
  1. 嚴禁使用文言文或生硬古裝語氣。
  2. 嚴禁出現「本座滅你滿門」等中二殺戮台詞。
  3. 嚴禁將角色寫成完美無缺的龍傲天。
  4. **單句對話嚴禁超過 35 個中文字**（避免手機 9:16 對話氣泡破版）。
* **必須（MUST）**：
  1. 每段劇情符合四拍結構：**底層痛點起手 → 修仙荒誕反差 → 顏藝崩壞吐槽 → 溫馨／好笑收尾**。
  2. 每段主線結尾須埋入 1 個八卦彩蛋或 `LoreClue` 主線伏筆 ID。
  3. 嚴格遵守角色性別與代名詞（波波、旦旦、米米為女性「她」；阿宏、丹尼為男性「他」）。

---

## 2. 敘事核心型別契約（`src/types/narrative.ts`）

```typescript
// 對應前端 SVG 表情貼圖槽位，AI 僅能從此 Enum 選取
export type ExpressionId =
  | 'deadpan'      // 預設豆豆眼 / 死魚眼
  | 'sparkle'      // 波波賣萌閃亮眼 / 丹尼放電
  | 'crying'       // 大滴淚珠委屈崩壞顏藝
  | 'rage_shake'   // 阿宏狂暴搖杯 / 崩潰顏藝
  | 'blush_drunk'  // 米米微醺紅臉 / 吃美食融化
  | 'petrified';   // 喝下黑暗料理石化

export type BubbleIcon = 'none' | 'exclamation' | 'sweat' | 'heart' | 'money' | 'anger' | 'music';

export interface CharacterCard {
  id: string;
  name: string;
  gender: 'female' | 'male' | 'other';
  pronoun: '她' | '他' | '牠';
  role: 'protagonist' | 'vip_friend' | 'npc_customer' | 'boss';
  appearanceTags: string[];     // 視覺與生圖錨點
  speechStyle: string;          // 說話語氣限制
  catchphrases: string[];       // 口頭禪庫
  triggerPoints: {
    happy: string;
    panic: string;
  };
  signatureJokerId?: string;    // 綁定的專屬鎮店之寶 ID
}

export interface DialogueLine {
  speakerId: string;
  expression: ExpressionId;
  bubble: BubbleIcon;
  text: string;                 // 硬限制 <= 35 中文字
  sfx?: 'sfx_char_pop' | 'sfx_thunder_zap' | 'sfx_shaker_shake' | 'sfx_coin_cascade' | 'sfx_char_gasp' | 'sfx_char_meow' | 'sfx_char_petrify';
  cameraFocus?: 'counter' | 'street' | 'board';
}

export interface StoryEpisode {
  id: string;
  category: 'stage_intro' | 'stage_clear' | 'renovation_gossip' | 'prank_event';
  triggerCondition: {
    day?: number;
    renovationId?: string;
    unlockedClueId?: string;
  };
  title: string;
  summary: string;              // 給 AI 讀取的前情提要（防吃書）
  lines: DialogueLine[];
  rewards?: {
    unlockClueId?: string;
    unlockRecipeId?: string;
    achievementPoints?: number;
  };
}

export interface LoreClue {
  id: string;
  title: string;
  fact: string;                 // 已確立的世界觀真相
  revealedInEpisodeId: string;
}
```

---

## 3. 核心五人角色人設基準庫（`src/data/narrative/characters.json`）

```json
[
  {
    "id": "bobo",
    "name": "波波",
    "gender": "female",
    "pronoun": "她",
    "role": "protagonist",
    "appearanceTags": ["矮圓Q彈麻糬少女感", "無害閃亮大眼與微暈腮紅", "頭頂小芽或可愛緞帶", "綠色便利店圍裙"],
    "speechStyle": "軟萌簡短的擬聲詞與可愛語助詞，遇到奧客或雷劫會瞬間委屈大哭",
    "catchphrases": ["嗚哇——！", "波波會努力的！"],
    "triggerPoints": {
      "happy": "客人稱讚可愛、看到亮晶晶的靈石或大筆小費",
      "panic": "盤面卡死、雷劫劈下來、被包租婆或奧客兇"
    }
  },
  {
    "id": "ahong",
    "name": "阿宏",
    "gender": "male",
    "pronoun": "他",
    "role": "protagonist",
    "appearanceTags": ["微駝背社畜男生站姿", "道袍混搭綠色便利店圍裙", "腰掛特大雞腿保溫便當盒", "認命死魚眼"],
    "speechStyle": "認命吐槽的台灣社畜口吻，常把雞腿便當、加蛋與準時下班掛在嘴邊",
    "catchphrases": ["我的雞腿便當要涼了！", "這點靈石連加滷蛋都不夠..."],
    "triggerPoints": {
      "happy": "準時下班吃到熱騰騰的排骨或特大雞腿便當",
      "panic": "便當被打翻、被催債或遇到尖峰狂搖雪克時刻"
    }
  },
  {
    "id": "dandan",
    "name": "旦旦",
    "gender": "female",
    "pronoun": "她",
    "role": "vip_friend",
    "appearanceTags": ["高挑時髦富婆名媛站姿", "華麗皮草滾邊道袍", "全身自帶柔焦金光", "貼滿水鑽的違停飛劍"],
    "speechStyle": "優雅豪氣又愛吃瓜的姊姊口吻，動不動就拿靈石解決問題",
    "catchphrases": ["不用找了，紅單拿靈石貼回去就好啦～", "欸你們知道隔壁長老的八卦嗎？"],
    "triggerPoints": {
      "happy": "喝到高階珍珠仙奶、坐在紅塑膠凳上聽全宗門狗血八卦",
      "panic": "飛劍水鑽掉了一顆、錯過最新一期外門八卦"
    },
    "signatureJokerId": "joker_dandan_blackcard"
  },
  {
    "id": "mimi",
    "name": "米米",
    "gender": "female",
    "pronoun": "她",
    "role": "vip_friend",
    "appearanceTags": ["微醺歪斜軟爛少女站姿", "雙頰泛紅眼神迷離", "抱著比頭還大的58度靈氣不鏽鋼保溫杯"],
    "speechStyle": "微醺隨性、語氣上揚，喝嗨了就愛亂混酒跟爆料內門黑幕",
    "catchphrases": ["這不是熱茶，是58度醉仙高粱啦！", "來來來，把這杯跟丹藥混在一起搖！"],
    "triggerPoints": {
      "happy": "喝到烈酒特調、成功把黑暗料理外送整到朋友",
      "panic": "保溫杯空了、宗門宣布限酒令"
    },
    "signatureJokerId": "joker_mimi_thermos"
  },
  {
    "id": "danny",
    "name": "丹尼",
    "gender": "male",
    "pronoun": "他",
    "role": "vip_friend",
    "appearanceTags": ["寬肩精實胸肌輪廓（粗線條反差版）", "微開道袍領口", "深邃放電雙眼", "肩上與腳邊黏著軟爛靈貓"],
    "speechStyle": "溫柔體貼帶點自然放電，但一提到貓咪就會瞬間融化成盲目貓奴",
    "catchphrases": ["主子今天想喝無糖靈氣貓草奶嗎？", "抱歉，牠踩在我胸口所以我不能動"],
    "triggerPoints": {
      "happy": "看到靈貓翻肚皮、收到貓草特調",
      "panic": "流浪靈貓淋到雷劫雨"
    },
    "signatureJokerId": "joker_danny_cats"
  }
]
```

---

## 4. 一週完整關卡劇本（Day 1 ～ Day 7）

### Day 1｜破店開張：師父跑路，只留下一隻會算帳的烏龜
* **目標**：`300 靈石`（25 步）｜**地形**：缺角破茶桌（`5×6`）＋ 陳年蜘蛛網
* **劇情大綱**：師父留下一張泛黃符紙御劍捲款潛逃，把 80 萬靈石貸款與破木棚丟給波波與阿宏。背著大算盤殼的**包租婆靈龜**上門催收 300 靈石訂金。**波波**靠無敵賣萌拖延時間，**阿宏**為了保住每天的靈米便當預算咬牙開張。
* **過關吃瓜彩蛋（`clue_master_fried_chicken`）**：包租婆喝完靈茶後透露：「你師父昨天根本沒飛升，我親眼看到他在對面夜市買鹽酥雞被城管追！」

### Day 2｜午夜秘密客：鑲鑽飛劍與高冷劍仙的假髮危機
* **目標**：`850 靈石`（28 步）｜**地形**：標準木桌 ＋ 破瓦礫 ＋ 聚靈脈格（×1.5）
* **劇情大綱**：**旦旦**踩著貼滿水鑽的違停飛劍霸氣登場，一邊豪氣點高階靈茶一邊大爆八卦：外門偶像**高冷劍仙**的長髮剛被怪風吹飛掛在招牌上，露出一顆反光地中海，正崩潰重金求購「極品生髮靈丹」配「珍珠仙奶」封口。
* **解鎖隱藏配方**：`生鏽菜刀` ＋ `枯黃靈草` ＝ **【黑暗料理：頭皮發麻刮痧茶】**（成就點數 +50）。

#### 標準劇本 JSON 範例（`src/data/narrative/episodes/day_02.json`）
```json
{
  "id": "ep_day_02_intro",
  "category": "stage_intro",
  "triggerCondition": { "day": 2 },
  "title": "午夜秘密客：鑲鑽飛劍與假髮危機",
  "summary": "旦旦踩著違停鑲鑽飛劍登場爆料高冷劍仙禿頭，順手點高階靈茶當金主。",
  "lines": [
    {
      "speakerId": "dandan",
      "expression": "sparkle",
      "bubble": "money",
      "text": "紅單？拿兩張靈石貼回去就好啦～先來杯最高級的珍珠仙奶！",
      "sfx": "sfx_coin_cascade",
      "cameraFocus": "street"
    },
    {
      "speakerId": "bobo",
      "expression": "sparkle",
      "bubble": "heart",
      "text": "嗚哇！（閃亮亮大眼緊盯旦旦的黑卡）",
      "sfx": "sfx_char_pop",
      "cameraFocus": "counter"
    },
    {
      "speakerId": "dandan",
      "expression": "blush_drunk",
      "bubble": "exclamation",
      "text": "偷偷跟你們說，隔壁那個高冷劍仙剛剛假髮被雷風吹飛了喔。",
      "sfx": "sfx_char_gasp"
    },
    {
      "speakerId": "ahong",
      "expression": "deadpan",
      "bubble": "sweat",
      "text": "只要他肯付雙倍生髮丹的錢，今晚我便當就能加兩顆滷蛋了。",
      "cameraFocus": "board"
    }
  ],
  "rewards": {
    "unlockClueId": "clue_bald_immortal",
    "unlockRecipeId": "recipe_scalp_tea",
    "achievementPoints": 50
  }
}
```

### Day 3｜梅雨雷劫季：違停飛劍與瘋狂雪克時刻
* **目標**：`2,200 靈石`（30 步）｜**地形**：雷擊焦土格（茶飲澆熄換 Fever）＋ 解鎖《瘋狂搖搖杯》Fever
* **劇情大綱**：雷劫梅雨季降臨，**丹尼**抱著淋濕的流浪靈貓衝進店裡躲雨，天菜氣場瞬間吸引整條街修士擠爆茶舖喊著要「渡劫快樂水去冰無糖」。**阿宏**與**波波**被迫進入瘋狂雪克暴走模式。
* **街景突發**：對面「內門連鎖丹藥行」派小弟在門口發傳單搶客，點擊趕跑可撿靈石袋。

### Day 4｜煉丹房大爆炸：微醺酒仙與黑眼圈學徒
* **目標**：`5,500 靈石`（30 步）｜**地形**：毒霧蔓延格（黑暗料理 ×3）＋ 解鎖好友整人外送
* **劇情大綱**：**米米**喝醉闖進後廚，硬把 58 度靈酒倒進煉丹爐，跟黑眼圈煉丹師一起把茶舖炸出紫霧，意外把「百年駐顏丹」煉成臭豆腐味。米米大笑著慫恿大家合出黑暗料理，踩飛劍外送請好友試喝換扭蛋券。

### Day 5｜寒冰停電夜：靈力公司催繳帳單與飛升黑幕
* **目標**：`15,000 靈石`（32 步）｜**地形**：中空八卦陣（`7×7`）＋ 冰封鎖定格（碰撞破冰）
* **劇情大綱**：師父欠繳靈力費導致聚靈陣被斷電，整間店降到零下 10 度。**波波**凍成發抖麻糬，**阿宏**的排骨便當也結冰了！旦旦、米米、丹尼冒雪送暖，靠熱靈茶與丹藥破冰復電。
* **主線高潮（`clue_ascension_battery`）**：修好聚靈陣時挖出師父藏在地板的玉簡，錄著內門長老對話：「……這批外門打工仔煉氣三層考過後，就全部打包送上界當發電電池……」

### Day 6｜妖獸團購襲擊：外門夜市大混戰
* **目標**：`40,000 靈石`（35 步）｜**地形**：雙島木橋桌（`6×7`）＋ 移動搗蛋小妖 ＋ 解鎖飛劍外送格
* **劇情大綱**：大胃王妖獸團看網紅推薦組團打卡，門口紅塑膠凳被坐垮三張。**丹尼**出動貓咪大軍安撫妖獸、**旦旦**現場發號碼牌維持秩序，**波波**與**阿宏**大喊呼叫街坊好友用飛劍支援珍珠。

### Day 7｜月終大劫：煉氣三層檢定考 × 繳租終極戰
* **目標**：`120,000 靈石`（35 步）｜**地形**：複合終極地形（焦土 ＋ 冰封 ＋ 雙靈脈）
* **劇情大綱**：左有**包租婆靈龜**準備貼封條、右有**內門監考長老**突襲衛生檢查、天上有月終雷劫雲。**波波**賣萌干擾、**阿宏**燃燒便當魂狂搖特調，加上**旦旦、米米、丹尼**全員應援，衝破 12 萬靈石！監考長老喝到特調當場感動頒發免死金牌，夜幕降臨——**【24 小時無盡大夜班】**與**【宗門大團單共鬥】**正式開張。

---

## 5. AI 文案工廠擴充指令模板（未來擴充 Day 8+ / 節慶活動用）

```markdown
【任務】：請根據《煉氣打工仔：巷口靈茶舖》（qi-hustle）規範，生成一段新的遊戲劇本 JSON。
【引用規則】：嚴格遵守 `01_WORLDVIEW_NARRATIVE.md` 的台味修仙詞彙與紅線（單句 <= 35 字、嚴禁文言文、嚴守角色性別代名詞）。
【登場角色】：引用 `characters.json` 中的 [填入角色 ID，例如：bobo, ahong, mimi]。
【已發生伏筆】：引用 `lore_clues.json` 中的 [填入最近 3 條已解鎖線索]。
【本次主題與機制】：[例如：中秋節烤肉烤焦觸發「雷擊焦土」障礙，米米喝醉把月餅丟進丹爐]。
【輸出格式】：嚴格輸出符合 `StoryEpisode` TypeScript Interface 的純 JSON，並確保 `expression`、`bubble` 與 `sfx` 僅使用定義好的 Enum 值。
```