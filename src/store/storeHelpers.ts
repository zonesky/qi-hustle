import type { StateCreator } from 'zustand';
import type {
  ActiveRunSnapshot,
  BoardCell,
  CellObstacle,
  CellTerrain,
  CustomerOrder,
  GamePhase,
  PrngState,
  QueuedEvent,
  ScoreBreakdown,
  ShopBoosterId,
  StarterId,
  UiFeatureFlag,
} from '../types/board';
import type { StoryEpisode } from '../types/narrative';
import type { CharacterLoadout, CosmeticItem, CosmeticSlot } from '../types/cosmetics';
import {
  DEFAULT_LOADOUTS,
  SPAWNERS_BY_ID,
  STARTERS_BY_ID,
  getStageForDay,
} from '../data';
import { detectSoftlock, findValidMerges, triggerAhongFlipTable } from '../engine';

export const STORAGE_KEY = 'qi_hustle_active_run_v1';
export const META_UNLOCKED_KEY = 'qi_hustle_meta_unlocked_v1';
export const META_RETENTION_KEY = 'qi_hustle_meta_retention_v1';
export const SCHEMA_VERSION = 1;
export const DEFAULT_DISCOVERED_ITEMS: string[] = ['tea_1', 'alchemy_1'];

export interface MetaRetentionState {
  unlockedDifficultyTier: number;
  selectedDifficultyTier: number;
  gachaTickets: number;
  ownedCosmeticIds: string[];
  characterLoadouts: Record<string, CharacterLoadout>;
  shopRenovations: Record<string, number>;
}

export function cloneDefaultLoadouts(): Record<string, CharacterLoadout> {
  const result: Record<string, CharacterLoadout> = {};
  for (const [charId, loadout] of Object.entries(DEFAULT_LOADOUTS)) {
    result[charId] = {
      characterId: loadout.characterId,
      equipped: { ...loadout.equipped },
    };
  }
  return result;
}

export function getDefaultMetaRetention(): MetaRetentionState {
  return {
    unlockedDifficultyTier: 1,
    selectedDifficultyTier: 1,
    gachaTickets: 3,
    ownedCosmeticIds: [],
    characterLoadouts: cloneDefaultLoadouts(),
    shopRenovations: {},
  };
}

export function loadMetaRetention(): MetaRetentionState {
  const fallback = getDefaultMetaRetention();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(META_RETENTION_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<MetaRetentionState>;
    const unlockedDifficultyTier =
      typeof parsed.unlockedDifficultyTier === 'number' && Number.isFinite(parsed.unlockedDifficultyTier)
        ? Math.min(8, Math.max(1, Math.floor(parsed.unlockedDifficultyTier)))
        : 1;
    const selectedRaw =
      typeof parsed.selectedDifficultyTier === 'number' && Number.isFinite(parsed.selectedDifficultyTier)
        ? Math.floor(parsed.selectedDifficultyTier)
        : 1;
    const selectedDifficultyTier = Math.min(unlockedDifficultyTier, Math.max(1, selectedRaw));
    const gachaTickets =
      typeof parsed.gachaTickets === 'number' && Number.isFinite(parsed.gachaTickets)
        ? Math.max(0, Math.floor(parsed.gachaTickets))
        : 3;
    const ownedCosmeticIds = Array.isArray(parsed.ownedCosmeticIds)
      ? parsed.ownedCosmeticIds.filter((id): id is string => typeof id === 'string')
      : [];
    const characterLoadouts = cloneDefaultLoadouts();
    if (parsed.characterLoadouts && typeof parsed.characterLoadouts === 'object') {
      for (const [charId, loadout] of Object.entries(parsed.characterLoadouts)) {
        if (loadout && typeof loadout === 'object' && loadout.equipped && typeof loadout.equipped === 'object') {
          characterLoadouts[charId] = {
            characterId: charId,
            equipped: { ...loadout.equipped },
          };
        }
      }
    }
    const shopRenovations: Record<string, number> = {};
    if (parsed.shopRenovations && typeof parsed.shopRenovations === 'object') {
      for (const [id, lv] of Object.entries(parsed.shopRenovations)) {
        if (typeof lv === 'number' && Number.isFinite(lv) && lv >= 0) {
          shopRenovations[id] = Math.floor(lv);
        }
      }
    }
    return {
      unlockedDifficultyTier,
      selectedDifficultyTier,
      gachaTickets,
      ownedCosmeticIds,
      characterLoadouts,
      shopRenovations,
    };
  } catch {
    return fallback;
  }
}

export function saveMetaRetention(meta: MetaRetentionState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(META_RETENTION_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeDiscoveredItems(
  existing: readonly string[],
  candidates: ReadonlyArray<string | null | undefined>
): string[] {
  const set = new Set(existing);
  let changed = false;
  for (const id of candidates) {
    if (id && !SPAWNERS_BY_ID[id] && !set.has(id)) {
      set.add(id);
      changed = true;
    }
  }
  return changed ? Array.from(set) : (existing as string[]);
}

export function extractBoardItemIds(board: BoardCell[][]): string[] {
  const ids: string[] = [];
  for (const row of board) {
    for (const cell of row) {
      if (cell.terrain !== 'VOID' && cell.itemId && !SPAWNERS_BY_ID[cell.itemId]) {
        ids.push(cell.itemId);
      }
    }
  }
  return ids;
}

export interface InspectTarget {
  row: number;
  col: number;
  itemId: string | null;
  terrain?: CellTerrain;
  obstacle?: CellObstacle;
}

export interface SettlementSummary {
  won: boolean;
  day: number;
  stageScore: number;
  targetScore: number;
  baseSalary: number;
  stepBonus: number;
  interestBonus: number;
  overdraftStepsUsed: number;
  overdraftPenalty: number;
  overdraftInterest: number;
  totalGoldEarned: number;
}

export interface GameStoreState {
  // Core Snapshot Fields
  phase: GamePhase;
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
  discoveredItemIds: string[];
  seenGuideDays: number[];
  maxJokerSlots: number;
  pendingBoosters: ShopBoosterId[];
  overdraftStepsUsed: number;

  // Phase 2 Long-Term Retention Meta State
  unlockedDifficultyTier: number;
  selectedDifficultyTier: number;
  gachaTickets: number;
  ownedCosmeticIds: string[];
  characterLoadouts: Record<string, CharacterLoadout>;
  shopRenovations: Record<string, number>;

  // Runtime & UI Transient State
  pendingQueue: QueuedEvent[];
  pendingStreetRewards: Array<'thief' | 'flyer'>;
  activeEpisode: StoryEpisode | null;
  dialogueLineIndex: number;
  activeDayGuideDay: number | null;
  inspectedTarget: InspectTarget | null;
  highlightedSpawnerId: 'spawner_tea' | 'spawner_alchemy' | null;
  softlockWarning: boolean;
  hintPair: Array<{ row: number; col: number }> | null;
  draggingFrom: { row: number; col: number } | null;
  resolvingBreakdown: ScoreBreakdown | null;
  lastScoreBreakdown: ScoreBreakdown | null;
  activeJokerHighlightIndex: number | null;
  shopOfferings: string[];
  shopRerollCount: number;
  settlement: SettlementSummary | null;
  showStarterSelect: boolean;
  showRecipeBook: boolean;
  showGachaDressing: boolean;
  lastGachaPull: { item: CosmeticItem; isDuplicate: boolean; refundCoins: number } | null;
  feverRemainingMs: number;
  stepTickCount: number;
  lastActionToast: string | null;
  audioUnlocked: boolean;
  hapticsEnabled: boolean;

  // Lifecycle & FSM Actions
  hydrateFromStorage: () => void;
  unlockShutter: () => void;
  startNewRun: (starterId: StarterId, startDay?: number) => void;
  selectStarterAndStart: (starterId: StarterId) => void;
  advanceDialogue: () => void;
  skipDialogue: () => void;

  // Board Interaction Actions
  startDragging: (row: number, col: number) => void;
  endDragging: () => void;
  tapCell: (row: number, col: number) => void;
  clearInspection: () => void;
  dropItem: (fromRow: number, fromCol: number, toRow: number, toCol: number) => void;
  recycleItem: (row: number, col: number) => void;

  // Order & Joker Actions
  submitOrder: (orderId: string) => void;
  skipScoreAnimation: () => void;
  reorderJokers: (fromIndex: number, toIndex: number) => void;

  // Fever Actions
  activateFever: () => void;
  feverTapCell: (row: number, col: number) => void;
  endFever: () => void;

  // Shop & Settlement Actions
  proceedToShop: () => void;
  buyShopJoker: (jokerId: string) => void;
  sellJoker: (slotIndex: number) => void;
  upgradeRecipe: (line: 'tea' | 'alchemy') => void;
  buyShopBooster: (boosterId: ShopBoosterId) => void;
  unlockFifthJokerSlot: () => void;
  rerollShop: () => void;
  proceedToNextDay: () => void;
  restartRun: () => void;

  // Queue & Event Handling
  enqueueEvent: (event: QueuedEvent) => void;
  flushPendingQueue: () => void;
  setHintPair: (pair: Array<{ row: number; col: number }> | null) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setHighlightedSpawnerId: (id: 'spawner_tea' | 'spawner_alchemy' | null) => void;
  setShowRecipeBook: (open: boolean) => void;
  setShowGachaDressing: (open: boolean) => void;
  dismissDayGuide: () => void;

  // Phase 2 Retention Actions
  selectDifficultyTier: (tier: number) => void;
  pullGacha: () => void;
  equipCosmetic: (charId: string, slot: CosmeticSlot, cosmeticId: string | null) => void;
  upgradeRenovation: (id: string) => void;
  triggerStreetEventReward: (type: 'thief' | 'flyer') => void;

  // Debug Actions (used by DebugDrawer)
  debugJumpDay: (day: number) => void;
  debugSpawnItem: (itemId: string) => void;
  debugSetObstacle: (row: number, col: number, obstacle: CellObstacle) => void;
  debugAddJoker: (jokerId: string) => void;
  debugAddResources: (stepsDelta: number, goldDelta: number, feverDelta: number) => void;
  debugTriggerDialogue: (episodeId: string) => void;
  debugTriggerSoftlock: () => void;
  debugClearSave: () => void;
}

export type GameSliceCreator<T> = StateCreator<GameStoreState, [], [], T>;

export function writeAtomicSnapshot(state: GameStoreState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const snapshot: ActiveRunSnapshot = {
      schemaVersion: SCHEMA_VERSION,
      prngState: state.prngState,
      day: state.day,
      starterId: state.starterId,
      board: state.board,
      rows: state.rows,
      cols: state.cols,
      jokers: state.jokers,
      stepsLeft: state.stepsLeft,
      stageScore: state.stageScore,
      targetScore: state.targetScore,
      shopGold: state.shopGold,
      orders: state.orders,
      recipeLevels: state.recipeLevels,
      feverCharge: state.feverCharge,
      flipTableUsed: state.flipTableUsed,
      prdByproductMisses: state.prdByproductMisses,
      prdShopRerollMisses: state.prdShopRerollMisses,
      unlockedUiFeatures: state.unlockedUiFeatures,
      discoveredItemIds: state.discoveredItemIds,
      seenGuideDays: state.seenGuideDays,
      maxJokerSlots: state.maxJokerSlots,
      pendingBoosters: state.pendingBoosters,
      overdraftStepsUsed: state.overdraftStepsUsed,
      phase: 'IDLE',
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors in greybox mode
  }
}

export function loadMetaUnlocked(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  return window.localStorage.getItem(META_UNLOCKED_KEY) === '1';
}

export function saveMetaUnlocked(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  window.localStorage.setItem(META_UNLOCKED_KEY, '1');
}

export function getEffectiveSpawners(
  day: number,
  starterId: StarterId
): Array<'spawner_tea' | 'spawner_alchemy'> {
  const stage = getStageForDay(day);
  const starter = STARTERS_BY_ID[starterId];
  return stage.activeSpawners.filter((s) => starter.activeSpawners.includes(s));
}

export function applySoftlockCheck(
  board: BoardCell[][],
  orders: CustomerOrder[],
  stepsLeft: number,
  flipTableUsed: boolean,
  maxOverdraftSteps = 0
): {
  board: BoardCell[][];
  flipTableUsed: boolean;
  softlockWarning: boolean;
  shouldSettleStage: boolean;
  toast: string | null;
} {
  const report = detectSoftlock({
    board,
    orders,
    stepsLeft,
    flipTableUsed,
    maxOverdraftSteps,
  });
  if (report.shouldFlipTable && !flipTableUsed) {
    const rescue = triggerAhongFlipTable(board);
    return {
      board: rescue.board,
      flipTableUsed: true,
      softlockWarning: false,
      shouldSettleStage: report.shouldSettleStage,
      toast: `阿宏翻桌重排！震碎 ${rescue.shatteredCount} 障礙、清出 ${rescue.clearedItemCount} 格`,
    };
  }
  return {
    board,
    flipTableUsed,
    softlockWarning: report.highlightRecycleBin,
    shouldSettleStage: report.shouldSettleStage,
    toast: null,
  };
}

const scoreAnimTimers: number[] = [];

export function pushScoreAnimTimer(id: number): void {
  scoreAnimTimers.push(id);
}

export function clearScoreAnimTimers(): void {
  while (scoreAnimTimers.length > 0) {
    const id = scoreAnimTimers.pop();
    if (id !== undefined) {
      window.clearTimeout(id);
    }
  }
}

export function computeBoardHint(
  board: BoardCell[][]
): Array<{ row: number; col: number }> | null {
  const pairs = findValidMerges(board);
  if (pairs.length === 0) return null;
  return [pairs[0].from, pairs[0].to];
}
