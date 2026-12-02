import type { ShopBoosterDefinition, ShopBoosterId } from '../types/board';

export const DEFAULT_MAX_JOKER_SLOTS = 4;
export const MAX_JOKER_SLOTS_CAP = 5;
export const SLOT_UNLOCK_COST = 10;
export const RECIPE_UPGRADE_COST = 3;

export const SHOP_BOOSTERS: ShopBoosterDefinition[] = [
  {
    id: 'booster_web_broom',
    name: '除網掃帚',
    shortEffect: '明日開局清蛛網',
    description: '一次性戰術道具：明日開局自動清掃盤面所有蛛網格，釋放合成空間。',
    costGold: 4,
    emoji: '🧹',
  },
  {
    id: 'booster_tea_pack',
    name: '特級茶葉包',
    shortEffect: '明日開局送2茶',
    description: '一次性戰術道具：明日開局自動在空格擺放 2 份 Lv.1 靈茶嫩芽，加速初期合成。',
    costGold: 4,
    emoji: '🍃',
  },
];

export const SHOP_BOOSTERS_BY_ID: Record<ShopBoosterId, ShopBoosterDefinition> =
  Object.fromEntries(SHOP_BOOSTERS.map((b) => [b.id, b])) as Record<
    ShopBoosterId,
    ShopBoosterDefinition
  >;
