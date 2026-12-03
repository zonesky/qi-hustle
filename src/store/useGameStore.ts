import { create } from 'zustand';
import {
  DEFAULT_MAX_JOKER_SLOTS,
  LAYOUTS_BY_ID,
  STAGES_BY_DAY,
  getUnlockedFeaturesForDay,
} from '../data';
import {
  createPrng,
  generateOrdersForStage,
  initializeStageBoard,
} from '../engine';
import {
  DEFAULT_DISCOVERED_ITEMS,
  type GameStoreState,
  type InspectTarget,
  type SettlementSummary,
  computeBoardHint,
  extractBoardItemIds,
  getEffectiveSpawners,
  mergeDiscoveredItems,
} from './storeHelpers';
import { createLifecycleSlice } from './slices/lifecycleSlice';
import { createBoardSlice } from './slices/boardSlice';
import { createEconomySlice } from './slices/economySlice';
import { createDebugSlice } from './slices/debugSlice';

export type { GameStoreState, InspectTarget, SettlementSummary };
export { computeBoardHint };

const initStage = STAGES_BY_DAY[1];
const initLayout = LAYOUTS_BY_ID[initStage.layoutId];
const initPrng = createPrng('qi-hustle-day1');
const initBoardRes = initializeStageBoard({
  layout: initLayout,
  activeSpawners: initStage.activeSpawners,
  starterId: 'starter_boba_king',
  prng: initPrng,
});
const initOrdersRes = generateOrdersForStage({
  day: 1,
  activeSpawners: getEffectiveSpawners(1, 'starter_boba_king'),
  prng: initBoardRes.prng,
});

export const useGameStore = create<GameStoreState>((...args) => ({
  phase: 'TITLE_LOCKED',
  prngState: initOrdersRes.nextPrng,
  day: 1,
  starterId: 'starter_boba_king',
  board: initBoardRes.board,
  rows: initBoardRes.rows,
  cols: initBoardRes.cols,
  jokers: [],
  stepsLeft: initStage.maxSteps,
  stageScore: 0,
  targetScore: initStage.targetScore,
  shopGold: 0,
  orders: initOrdersRes.orders,
  recipeLevels: { tea: 1, alchemy: 1 },
  feverCharge: 0,
  flipTableUsed: false,
  prdByproductMisses: 0,
  prdShopRerollMisses: 0,
  unlockedUiFeatures: getUnlockedFeaturesForDay(1),
  discoveredItemIds: mergeDiscoveredItems(
    DEFAULT_DISCOVERED_ITEMS,
    extractBoardItemIds(initBoardRes.board)
  ),
  seenGuideDays: [],
  maxJokerSlots: DEFAULT_MAX_JOKER_SLOTS,
  pendingBoosters: [],
  overdraftStepsUsed: 0,

  pendingQueue: [],
  activeEpisode: null,
  dialogueLineIndex: 0,
  activeDayGuideDay: null,
  inspectedTarget: null,
  highlightedSpawnerId: null,
  softlockWarning: false,
  hintPair: null,
  draggingFrom: null,
  resolvingBreakdown: null,
  lastScoreBreakdown: null,
  activeJokerHighlightIndex: null,
  shopOfferings: [],
  shopRerollCount: 0,
  settlement: null,
  showStarterSelect: false,
  showRecipeBook: false,
  feverRemainingMs: 0,
  stepTickCount: 0,
  lastActionToast: null,
  audioUnlocked: false,
  hapticsEnabled: true,

  ...createLifecycleSlice(...args),
  ...createBoardSlice(...args),
  ...createEconomySlice(...args),
  ...createDebugSlice(...args),
}));
