import type { DebugJumpCategory, DebugJumpTarget, DebugJumpTargetId } from '../../types/debug';

export const DEBUG_JUMP_CATEGORY_LABELS: Record<DebugJumpCategory, string> = {
  flow: '流程區段',
  gameplay: '玩法階段',
  feature: '功能頁與工具',
};

export const DEBUG_JUMP_CATEGORY_ORDER: readonly DebugJumpCategory[] = [
  'flow',
  'gameplay',
  'feature',
];

export const DEBUG_JUMP_TARGETS: readonly DebugJumpTarget[] = [
  {
    id: 'title',
    label: '標題鐵捲門',
    category: 'flow',
    description: '返回 TITLE_LOCKED 鐵捲門開場畫面',
  },
  {
    id: 'starter_select',
    label: '開局選流派',
    category: 'flow',
    description: '開啟四大流派開局選擇彈窗',
  },
  {
    id: 'stage_settle_win',
    label: '日結算通關',
    category: 'flow',
    description: '模擬過關結算單（含薪資與步數獎金）',
  },
  {
    id: 'stage_settle_lose',
    label: '日結算失敗',
    category: 'flow',
    description: '模擬未達標結算單',
  },
  {
    id: 'shop',
    label: '購買商店',
    category: 'flow',
    description: '進入批發商店並自動補至至少 500 金',
  },
  {
    id: 'day_1',
    label: 'Day 1 營業',
    category: 'gameplay',
    description: '跳至第 1 天標準營業盤面',
  },
  {
    id: 'day_7_boss',
    label: 'Day 7 Boss',
    category: 'gameplay',
    description: '跳至第 7 天 Boss 關卡盤面',
  },
  {
    id: 'endless',
    label: '無盡 Day 8',
    category: 'gameplay',
    description: '跳至第 8 天無盡模式並解鎖全功能',
  },
  {
    id: 'fever',
    label: 'Fever 爆氣',
    category: 'gameplay',
    description: '滿能量並立即啟動手搖飲爆氣模式',
  },
  {
    id: 'gacha',
    label: '扭蛋衣櫃',
    category: 'feature',
    description: '開啟扭蛋換裝彈窗並補至至少 10 張扭蛋券',
  },
  {
    id: 'recipe_book',
    label: '食譜圖鑑',
    category: 'feature',
    description: '開啟全品項合成路線圖鑑彈窗',
  },
  {
    id: 'day_guide',
    label: '新手引導',
    category: 'feature',
    description: '開啟巷口布告欄新系統說明彈窗',
  },
  {
    id: 'art_sandbox',
    label: '美術沙盒',
    category: 'feature',
    description: '切換至 /art-sandbox 紙雕資產測試頁',
  },
  {
    id: 'diorama_3d',
    label: '3D 微縮紙雕',
    category: 'feature',
    description: '切換至 Three.js 2.5D 立體紙雕盒庭與互動盤面（Day 1 可玩狀態）',
  },
];

const DEBUG_JUMP_ID_SET = new Set<string>(DEBUG_JUMP_TARGETS.map((t) => t.id));

export function isDebugJumpTargetId(value: string): value is DebugJumpTargetId {
  return DEBUG_JUMP_ID_SET.has(value);
}
