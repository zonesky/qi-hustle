export type CellTerrain =
  | 'VOID'         // 虛空格：不可放置/拖曳，透明顯示底桌或純裝飾
  | 'NORMAL'       // 標準木格
  | 'SPIRIT_VEIN'  // 聚靈脈格（收益 ×1.5）
  | 'SCORCHED'     // 雷擊焦土格（需茶飲澆熄換 Fever）
  | 'TOXIC_MIST';  // 毒霧蔓延格（黑暗料理 ×3）

export type CellObstacle = 'NONE' | 'WEB' | 'ICE' | 'RUBBLE';

export interface GridCoord {
  row: number;
  col: number;
}

export interface BoardCell {
  row: number;
  col: number;
  terrain: CellTerrain;
  obstacle: CellObstacle;
  itemId: string | null;
  isLocked: boolean;
  spiritInfused?: boolean;
}

export interface VoidDecoration {
  row: number;
  col: number;
  propAssetId: string;
}

export interface BoardLayoutConfig {
  id: string;
  name: string;
  // 圖例：'_' = VOID, '.' = NORMAL, 'V' = SPIRIT_VEIN, 'W' = WEB, 'I' = ICE, 'R' = RUBBLE, 'S' = SCORCHED, 'T' = TOXIC_MIST
  asciiMap: string[];
  voidDecorations?: VoidDecoration[];
}

export type GamePhase =
  | 'TITLE_LOCKED'     // 登入鐵捲門待機
  | 'DIALOGUE_LOCK'    // 劇情氣泡演出
  | 'IDLE'             // 唯一允許發起拖曳與點擊工作台
  | 'DRAGGING'         // 手指按住拖曳中（暫停所有外部事件）
  | 'RESOLVING_MERGE'  // 合併動畫與 Joker 逐格跳分中
  | 'ENV_TICK'         // 依序消費 pendingQueue（每筆 ~300ms）
  | 'FEVER_ACTIVE'     // 瘋狂搖搖杯 8 秒高潮
  | 'SHOP_PHASE'       // 批發市場選購
  | 'STAGE_SETTLE';    // 便當過關結算 / 失敗重開

export type QueuedEvent =
  | { type: 'THUNDER_STRIKE'; targetCell: number }
  | { type: 'GOBLIN_MOVE'; fromCell: number; toCell: number }
  | { type: 'FRIEND_DELIVERY'; itemId: string; fromNickname: string }
  | { type: 'STREET_THIEF_SPAWN' }
  | { type: 'TRIGGER_DIALOGUE'; episodeId: string };

export type UiFeatureFlag =
  | 'board_grid'
  | 'orders_3slot'
  | 'recycle_bin'
  | 'shop_diorama'
  | 'joker_bar_5slot'
  | 'starter_select'
  | 'wholesale_shop'
  | 'fever_shaker_bar'
  | 'street_events'
  | 'dark_recipe_book'
  | 'prank_delivery_btn'
  | 'coop_sword_slot'
  | 'endless_mode'
  | 'difficulty_tiers'
  | 'gacha_machine';

export interface PrngState {
  seed: string;
  state: number;
  calls: number;
}

export type ItemLine = 'tea' | 'alchemy' | 'dark_cuisine' | 'spawner';

export interface ItemDefinition {
  id: string;
  name: string;
  shortLabel: string;
  line: ItemLine;
  level: number;
  baseScore: number;
  baseMult: number;
  sellGold: number;
  emoji: string;
  colorHex: string;
  assetKey: string;
  nextLevelId: string | null;
  description: string;
}

export interface SpawnerDefinition {
  id: string;
  name: string;
  shortLabel?: string;
  line: 'tea' | 'alchemy';
  primaryItemId: string;
  byproductItemId: string;
  byproductBaseChance: number;
  emoji: string;
  colorHex: string;
  assetKey: string;
}

export interface DarkRecipeDefinition {
  id: string;
  name: string;
  ingredientA: string;
  ingredientB: string;
  resultItemId: string;
  bonusAchievementPoints: number;
  flavorText: string;
}

export type OrderSlotType = 'quick' | 'main' | 'bounty';

export interface OrderRequirement {
  itemId: string;
  count: number;
}

export interface CustomerOrder {
  id: string;
  slotType: OrderSlotType;
  customerId: string;
  customerName: string;
  requirements: OrderRequirement[];
  bonusChips: number;
  fulfilled: boolean;
  rushStepsLeft?: number;
  rushMult?: number;
}

export type StarterId =
  | 'starter_boba_king'
  | 'starter_dark_alchemy'
  | 'starter_thunder_gambler'
  | 'starter_chill_mart';

export interface StarterLicense {
  id: StarterId;
  name: string;
  subtitle: string;
  description: string;
  activeSpawners: Array<'spawner_tea' | 'spawner_alchemy'>;
  teaSkipLevelChance: number;
  darkCuisineMult: number;
  initialToxicMistCells: number;
  thunderIntervalSteps: number | null;
  autoMergeIntervalSteps: number | null;
  preferredLine: 'tea' | 'alchemy' | 'dark_cuisine' | 'any';
}

export type JokerRarity = 'common' | 'rare';
export type JokerEffectType = 'add_chips' | 'add_mult' | 'mul_mult';

export type JokerBoardRule =
  | {
      kind: 'merge_spawn_byproduct';
      line: ItemLine | 'any';
      chance: number;
      spawnItemId: string;
    }
  | {
      kind: 'catalyst_double_trigger';
      extraTriggers: number;
    }
  | {
      kind: 'merge_chain_absorb';
      maxSourceLevel: number;
      maxChainDepth: number;
    }
  | {
      kind: 'catalyst_step_refund';
      minCatalysts: number;
      chance: number;
      maxRefundPerStage: number;
    }
  | {
      kind: 'merge_skip_level';
      line: ItemLine | 'any';
      chance: number;
      maxResultLevel: number;
    }
  | {
      kind: 'merge_infuse_aura';
      minEmptyCells: number;
    }
  | {
      kind: 'catalyst_score_boost';
      addChips?: number;
      multFactor?: number;
    }
  | {
      kind: 'unlock_split';
      maxSplitsPerStage: number;
    };

export interface CatalystTriggerEvent {
  row: number;
  col: number;
  itemId: string;
  line: ItemLine;
  level: number;
  effect: 'infuse' | 'byproduct' | 'chaos';
}

export interface SplitCellResult {
  success: boolean;
  reason?:
    | 'NO_UNLOCK_JOKER'
    | 'SPLIT_LIMIT_REACHED'
    | 'INVALID_CELL'
    | 'CANNOT_SPLIT'
    | 'NO_ADJACENT_EMPTY';
  board: BoardCell[][];
  splitIntoItemId: string | null;
  spawnedAt: GridCoord | null;
  splitsUsedThisStage: number;
}

export type JokerCondition =
  | { kind: 'always' }
  | { kind: 'item_line'; line: ItemLine }
  | { kind: 'min_level'; minLevel: number }
  | { kind: 'empty_cells_each' }
  | { kind: 'dark_cuisine' }
  | { kind: 'fever_active' }
  | { kind: 'probability_min_level'; minLevel: number; chance: number }
  | { kind: 'remaining_steps_each' };

export type ShopBoosterId = 'booster_step_insurance' | 'booster_tea_brick';

export interface ShopBoosterDefinition {
  id: ShopBoosterId;
  name: string;
  shortEffect: string;
  description: string;
  costGold: number;
  emoji: string;
}

export interface JokerDefinition {
  id: string;
  name: string;
  rarity: JokerRarity;
  costGold: number;
  effectType: JokerEffectType;
  value: number;
  condition: JokerCondition;
  preferredLine: 'tea' | 'alchemy' | 'dark_cuisine' | 'any';
  characterId?: string;
  categoryTag?: string;
  overdraftLimit?: number;
  overdraftPenaltyPerStep?: number;
  overdraftInterestFlat?: number;
  boardRule?: JokerBoardRule;
  description: string;
  assetKey: string;
}

export interface JokerTriggerStep {
  slotIndex: number;
  jokerId: string;
  jokerName: string;
  triggered: boolean;
  effectType: JokerEffectType;
  deltaValue: number;
  chipsAfter: number;
  multAfter: number;
}

export interface ScoreBreakdown {
  baseChips: number;
  addedChips: number;
  baseMult: number;
  addedMult: number;
  terrainMult: number;
  feverMult: number;
  rushMult?: number;
  productMult: number;
  finalMult?: number;
  finalScore: number;
  jokerSteps: JokerTriggerStep[];
}

export interface StageConfig {
  day: number;
  title: string;
  targetScore: number;
  maxSteps: number;
  layoutId: string;
  activeSpawners: Array<'spawner_tea' | 'spawner_alchemy'>;
  unlockedFeatures: UiFeatureFlag[];
  introEpisodeId?: string;
  clearEpisodeId?: string;
  isEndless?: boolean;
  mechanics: {
    hasThunderStrikes?: boolean;
    hasToxicMist?: boolean;
    hasMovingGoblin?: boolean;
    hasFeverMode?: boolean;
  };
}

export interface EndlessScalingConfig {
  baseDay: number;
  baseTargetScore: number;
  scoreGrowthPerDay: number;
  maxTargetScoreCap: number;
  baseMaxSteps: number;
  stepBonusIntervalDays: number;
  maxStepsCap: number;
  layoutRotationIds: string[];
}

export interface ActiveRunSnapshot {
  schemaVersion: number;
  prngState: PrngState;
  day: number;
  starterId: StarterId;
  board: BoardCell[][];
  rows: number;
  cols: number;
  jokers: string[];
  stepsLeft: number;
  stageScore: number;
  targetScore: number;
  shopGold: number;
  orders: CustomerOrder[];
  recipeLevels: Record<string, number>;
  feverCharge: number;
  flipTableUsed: boolean;
  prdByproductMisses: number;
  prdShopRerollMisses: number;
  unlockedUiFeatures: UiFeatureFlag[];
  discoveredItemIds?: string[];
  seenGuideDays?: number[];
  maxJokerSlots?: number;
  pendingBoosters?: ShopBoosterId[];
  activeInsuranceSteps?: number;
  teaBrickCharges?: number;
  streetEventsTriggeredToday?: number;
  overdraftStepsUsed?: number;
  stepRefundsThisStage?: number;
  splitsUsedThisStage?: number;
  phase: GamePhase;
  updatedAt: number;
}
