import type { CellObstacle, CellTerrain } from '../types/board';

export type GuideCategory = 'terrain' | 'obstacle' | 'system' | 'layout';

export interface GuideEntry {
  id: string;
  day: number;
  category: GuideCategory;
  icon: string;
  title: string;
  description: string;
}

export const DAY_GUIDES: GuideEntry[] = [
  // Day 1
  {
    id: 'obstacle_web',
    day: 1,
    category: 'obstacle',
    icon: '🕸️',
    title: '蜘蛛網障礙',
    description: '在相鄰 4 格合成即可破除',
  },
  {
    id: 'system_corridor',
    day: 1,
    category: 'system',
    icon: '🧭',
    title: '空格通道路線與免費整理',
    description: '每輪有 3 次免費純移動／互換（點工作台重置），超過每移 1 次扣 1 步；直接疊放合成永遠 0 步',
  },
  {
    id: 'system_group_merge',
    day: 1,
    category: 'system',
    icon: '🫧',
    title: '3合1 / 5合2 群組合成',
    description: '相鄰同階連通達 3 格或 5 格時疊放自動吸附：3合1 賦予 1 詞條且 ×1.35、5合2 產 2 件並 ×1.6',
  },

  // Day 2
  {
    id: 'system_toppings',
    day: 2,
    category: 'system',
    icon: '🧊',
    title: '客製加料詞條與許願',
    description: '單件上限 2 詞條且向上合成繼承；符合顧客許願詞條可享 ×1.4 靈石＋1 金，不卡死普通交單',
  },
  {
    id: 'terrain_spirit_vein',
    day: 2,
    category: 'terrain',
    icon: '✨',
    title: '聚靈脈格',
    description: '在此格合成可充能 ×1.5 並沾染 🫧 珍珠，觸發後進入 3 步冷卻',
  },
  {
    id: 'obstacle_rubble',
    day: 2,
    category: 'obstacle',
    icon: '🪨',
    title: '破瓦礫障礙',
    description: '在相鄰 4 格合成即可破除',
  },
  {
    id: 'system_rush_order',
    day: 2,
    category: 'system',
    icon: '⚡',
    title: '限時急單',
    description: '倒數步數內交單業績 ×1.5',
  },
  {
    id: 'system_joker',
    day: 2,
    category: 'system',
    icon: '🏮',
    title: '鎮店法寶',
    description: '左至右依序觸發，可左右拖曳排序（+倍放左、×倍放右）',
  },

  // Day 3
  {
    id: 'terrain_scorched',
    day: 3,
    category: 'terrain',
    icon: '🔥',
    title: '雷劫焦土格',
    description: '拖曳茶飲到此格合成可澆熄並大幅充能雪克條',
  },
  {
    id: 'obstacle_ice',
    day: 3,
    category: 'obstacle',
    icon: '❄️',
    title: '寒冰障礙',
    description: '在相鄰 4 格合成即可融化破除',
  },
  {
    id: 'system_fever',
    day: 3,
    category: 'system',
    icon: '🥤',
    title: '瘋狂雪克狂熱',
    description: '集滿 100% 開搖，8 秒內最多 8 次點工作台免步保連，且全業績 ×1.5',
  },

  // Day 4
  {
    id: 'terrain_toxic_mist',
    day: 4,
    category: 'terrain',
    icon: '☠️',
    title: '毒霧蔓延格',
    description: '在此格交付黑暗料理業績 ×3',
  },
  {
    id: 'system_dark_cuisine',
    day: 4,
    category: 'system',
    icon: '🍹',
    title: '跨產線特調雙模式',
    description: '茶飲與煉丹跨產線合成特調：可交單賺靈石，亦可雙擊或點檢視按鈕喝掉發動盤面技能',
  },

  // Day 5
  {
    id: 'layout_bagua',
    day: 5,
    category: 'layout',
    icon: '☯️',
    title: '中空八卦陣',
    description: '中央鏤空阻斷直線通道，需繞行四邊整理空間',
  },

  // Day 6
  {
    id: 'layout_twin_islands',
    day: 6,
    category: 'layout',
    icon: '🌉',
    title: '雙島木橋桌',
    description: '左右雙島僅靠中央聚靈木橋相連，別讓道具堵死橋口',
  },

  // Day 7
  {
    id: 'layout_final_tribulation',
    day: 7,
    category: 'layout',
    icon: '⚡',
    title: '月終大劫檢定',
    description: '複合地形齊發，善用鎮店法寶排序與急單衝刺高分',
  },
];

export const GUIDES_BY_DAY: Record<number, GuideEntry[]> = DAY_GUIDES.reduce(
  (acc, entry) => {
    if (!acc[entry.day]) {
      acc[entry.day] = [];
    }
    acc[entry.day].push(entry);
    return acc;
  },
  {} as Record<number, GuideEntry[]>
);

export function getGuidesForDay(day: number): GuideEntry[] {
  return GUIDES_BY_DAY[day] ?? [];
}

export function hasGuidesForDay(day: number): boolean {
  return (GUIDES_BY_DAY[day]?.length ?? 0) > 0;
}

const byId = Object.fromEntries(DAY_GUIDES.map((g) => [g.id, g]));

export type InspectableTerrain = Extract<
  CellTerrain,
  'SPIRIT_VEIN' | 'SCORCHED' | 'TOXIC_MIST'
>;

export type InspectableObstacle = Extract<CellObstacle, 'WEB' | 'ICE' | 'RUBBLE'>;

export const TERRAIN_GUIDE_BY_ID: Record<InspectableTerrain, GuideEntry> = {
  SPIRIT_VEIN: byId.terrain_spirit_vein,
  SCORCHED: byId.terrain_scorched,
  TOXIC_MIST: byId.terrain_toxic_mist,
};

export const OBSTACLE_GUIDE_BY_ID: Record<InspectableObstacle, GuideEntry> = {
  WEB: byId.obstacle_web,
  ICE: byId.obstacle_ice,
  RUBBLE: byId.obstacle_rubble,
};
