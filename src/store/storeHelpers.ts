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
import { SPAWNERS_BY_ID, STARTERS_BY_ID, getStageForDay } from '../data';
import { detectSoftlock, findValidMerges, triggerAhongFlipTable } from '../engine';

export const STORAGE_KEY = 'qi_hustle_active_run_v1';
export const META_UNLOCKED_KEY = 'qi_hustle_meta_unlocked_v1';
export const SCHEMA_VERSION = 1;
export const DEFAULT_DISCOVERED_ITEMS: string[] = ['tea_1', 'alchemy_1'];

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

  // Runtime & UI Transient State
  pendingQueue: QueuedEvent[];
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
  dismissDayGuide: () => void;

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
