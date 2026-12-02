import {
  EPISODES_BY_ID,
  JOKERS_BY_ID,
  LAYOUTS_BY_ID,
  MAX_JOKER_SLOTS_CAP,
  RECIPE_UPGRADE_COST,
  SHOP_BOOSTERS_BY_ID,
  SLOT_UNLOCK_COST,
  STAGES_BY_DAY,
  STARTERS_BY_ID,
  getTuning,
  getUnlockedFeaturesForDay,
  hasGuidesForDay,
} from '../../data';
import {
  calculateStageSettleGold,
  detectSoftlock,
  fulfillOrder,
  generateOrdersForStage,
  getOverdraftConfig,
  initializeStageBoard,
  reorderJokers as engineReorderJokers,
  rollShopJokers,
} from '../../engine';
import { audioManager } from '../../audio/audioManager';
import {
  type GameSliceCreator,
  type GameStoreState,
  clearScoreAnimTimers,
  extractBoardItemIds,
  getEffectiveSpawners,
  loadMetaUnlocked,
  mergeDiscoveredItems,
  pushScoreAnimTimer,
  saveMetaUnlocked,
  writeAtomicSnapshot,
} from '../storeHelpers';

let lastScoreBreakdownTimer: number | null = null;
function scheduleClearLastScoreBreakdown(clearFn: () => void): void {
  if (lastScoreBreakdownTimer !== null) {
    window.clearTimeout(lastScoreBreakdownTimer);
  }
  lastScoreBreakdownTimer = window.setTimeout(() => {
    lastScoreBreakdownTimer = null;
    clearFn();
  }, 2200);
}

export type EconomySlice = Pick<
  GameStoreState,
  | 'submitOrder'
  | 'skipScoreAnimation'
  | 'reorderJokers'
  | 'proceedToShop'
  | 'buyShopJoker'
  | 'sellJoker'
  | 'upgradeRecipe'
  | 'buyShopBooster'
  | 'unlockFifthJokerSlot'
  | 'rerollShop'
  | 'proceedToNextDay'
>;

export const createEconomySlice: GameSliceCreator<EconomySlice> = (set, get) => ({
  submitOrder: (orderId) => {
    const state = get();
    if (state.phase !== 'IDLE') return;

    const res = fulfillOrder({
      board: state.board,
      orders: state.orders,
      orderId,
      day: state.day,
      activeSpawners: getEffectiveSpawners(state.day, state.starterId),
      jokers: state.jokers,
      recipeLevels: state.recipeLevels,
      starterId: state.starterId,
      stepsLeft: state.stepsLeft,
      isFeverActive: state.feverRemainingMs > 0,
      prng: state.prngState,
    });

    if (!res.success || !res.breakdown) return;

    const breakdown = res.breakdown;
    const nextStageScore = state.stageScore + breakdown.finalScore;

    set({
      board: res.board,
      orders: res.orders,
      prngState: res.prng,
      stageScore: nextStageScore,
      feverCharge: Math.min(100, state.feverCharge + 20),
      resolvingBreakdown: breakdown,
      lastScoreBreakdown: breakdown,
      highlightedSpawnerId: null,
      activeJokerHighlightIndex: breakdown.jokerSteps.length > 0 ? 0 : null,
      phase: breakdown.jokerSteps.length > 0 ? 'RESOLVING_MERGE' : 'IDLE',
    });

    scheduleClearLastScoreBreakdown(() => {
      set({ lastScoreBreakdown: null });
    });

    const finishResolution = () => {
      clearScoreAnimTimers();
      const cur = get();
      const won = cur.stageScore >= cur.targetScore;
      const overdraftCfg = getOverdraftConfig(cur.jokers);
      const report = detectSoftlock({
        board: cur.board,
        orders: cur.orders,
        stepsLeft: cur.stepsLeft,
        flipTableUsed: cur.flipTableUsed,
        maxOverdraftSteps: overdraftCfg.maxOverdraftSteps,
      });

      if (won || report.shouldSettleStage) {
        const settle = calculateStageSettleGold({
          currentGold: cur.shopGold,
          stepsLeft: cur.stepsLeft,
          overdraftStepsUsed: cur.overdraftStepsUsed,
          overdraftPenaltyPerStep: overdraftCfg.penaltyPerStep,
          overdraftInterestFlat: overdraftCfg.interestFlat,
        });
        const earned = won ? settle.totalEarned : 0;

        if (won && cur.day >= 7) {
          saveMetaUnlocked();
        }

        set({
          phase: 'STAGE_SETTLE',
          activeJokerHighlightIndex: null,
          resolvingBreakdown: null,
          shopGold: won ? settle.nextShopGold : cur.shopGold,
          settlement: {
            won,
            day: cur.day,
            stageScore: cur.stageScore,
            targetScore: cur.targetScore,
            baseSalary: won ? settle.basePay : 0,
            stepBonus: won ? settle.stepsBonus : 0,
            interestBonus: won ? settle.interest : 0,
            overdraftStepsUsed: cur.overdraftStepsUsed,
            overdraftPenalty: settle.overdraftPenalty,
            overdraftInterest: settle.overdraftInterest,
            totalGoldEarned: earned,
          },
        });
        return;
      }

      set({
        phase: 'IDLE',
        activeJokerHighlightIndex: null,
        resolvingBreakdown: null,
        softlockWarning: report.highlightRecycleBin,
      });
      writeAtomicSnapshot(get());
      get().flushPendingQueue();
    };

    if (breakdown.jokerSteps.length === 0) {
      finishResolution();
      return;
    }

    const { jokerHighlightStepMs, jokerSettleDelayMs } = getTuning();
    clearScoreAnimTimers();
    breakdown.jokerSteps.forEach((_, idx) => {
      const t = window.setTimeout(() => {
        audioManager.playSfx('sfx_joker_trigger', { comboStep: idx + 1 });
        set({ activeJokerHighlightIndex: idx });
      }, idx * jokerHighlightStepMs);
      pushScoreAnimTimer(t);
    });
    const endTimer = window.setTimeout(
      finishResolution,
      breakdown.jokerSteps.length * jokerHighlightStepMs + jokerSettleDelayMs
    );
    pushScoreAnimTimer(endTimer);
  },

  skipScoreAnimation: () => {
    const state = get();
    if (state.phase !== 'RESOLVING_MERGE') return;
    clearScoreAnimTimers();
    const won = state.stageScore >= state.targetScore;
    if (won) {
      const overdraftCfg = getOverdraftConfig(state.jokers);
      const settle = calculateStageSettleGold({
        currentGold: state.shopGold,
        stepsLeft: state.stepsLeft,
        overdraftStepsUsed: state.overdraftStepsUsed,
        overdraftPenaltyPerStep: overdraftCfg.penaltyPerStep,
        overdraftInterestFlat: overdraftCfg.interestFlat,
      });
      set({
        phase: 'STAGE_SETTLE',
        activeJokerHighlightIndex: null,
        resolvingBreakdown: null,
        shopGold: settle.nextShopGold,
        settlement: {
          won: true,
          day: state.day,
          stageScore: state.stageScore,
          targetScore: state.targetScore,
          baseSalary: settle.basePay,
          stepBonus: settle.stepsBonus,
          interestBonus: settle.interest,
          overdraftStepsUsed: state.overdraftStepsUsed,
          overdraftPenalty: settle.overdraftPenalty,
          overdraftInterest: settle.overdraftInterest,
          totalGoldEarned: settle.totalEarned,
        },
      });
      return;
    }
    set({ phase: 'IDLE', activeJokerHighlightIndex: null, resolvingBreakdown: null });
    writeAtomicSnapshot(get());
    get().flushPendingQueue();
  },

  reorderJokers: (fromIndex, toIndex) => {
    const state = get();
    const next = engineReorderJokers(state.jokers, fromIndex, toIndex);
    set({ jokers: next });
    if (state.phase === 'IDLE') {
      writeAtomicSnapshot(get());
    }
  },

  proceedToShop: () => {
    const state = get();
    const starter = STARTERS_BY_ID[state.starterId];
    const rolled = rollShopJokers({
      prng: state.prngState,
      preferredLine: starter.preferredLine,
      ownedJokers: state.jokers,
      prdShopRerollMisses: state.prdShopRerollMisses,
    });
    set({
      phase: 'SHOP_PHASE',
      settlement: null,
      lastScoreBreakdown: null,
      shopOfferings: rolled.offers.map((o) => o.id),
      shopRerollCount: 0,
      prdShopRerollMisses: rolled.prdShopRerollMisses,
      prngState: rolled.prng,
    });
  },

  buyShopJoker: (jokerId) => {
    const state = get();
    const def = JOKERS_BY_ID[jokerId];
    if (!def || state.jokers.length >= state.maxJokerSlots || state.shopGold < def.costGold) return;
    set({
      jokers: [...state.jokers, jokerId],
      shopGold: state.shopGold - def.costGold,
      shopOfferings: state.shopOfferings.filter((id) => id !== jokerId),
    });
  },

  sellJoker: (slotIndex) => {
    const state = get();
    const jId = state.jokers[slotIndex];
    const def = JOKERS_BY_ID[jId];
    if (!def) return;
    const refund = Math.floor(def.costGold * 0.5);
    const next = [...state.jokers];
    next.splice(slotIndex, 1);
    set({ jokers: next, shopGold: state.shopGold + refund });
  },

  upgradeRecipe: (line) => {
    const state = get();
    if (state.shopGold < RECIPE_UPGRADE_COST) return;
    const nextLevels = { ...state.recipeLevels };
    const prefix = line === 'tea' ? 'tea_' : 'alchemy_';
    for (let lv = 1; lv <= 6; lv++) {
      const id = `${prefix}${lv}`;
      nextLevels[id] = (nextLevels[id] ?? 1) + 1;
    }
    nextLevels[line] = (nextLevels[line] ?? 1) + 1;
    set({
      shopGold: state.shopGold - RECIPE_UPGRADE_COST,
      recipeLevels: nextLevels,
    });
  },

  buyShopBooster: (boosterId) => {
    const state = get();
    const def = SHOP_BOOSTERS_BY_ID[boosterId];
    if (!def || state.pendingBoosters.includes(boosterId) || state.shopGold < def.costGold) return;
    set({
      shopGold: state.shopGold - def.costGold,
      pendingBoosters: [...state.pendingBoosters, boosterId],
    });
  },

  unlockFifthJokerSlot: () => {
    const state = get();
    if (state.maxJokerSlots >= MAX_JOKER_SLOTS_CAP || state.shopGold < SLOT_UNLOCK_COST) return;
    set({
      shopGold: state.shopGold - SLOT_UNLOCK_COST,
      maxJokerSlots: MAX_JOKER_SLOTS_CAP,
    });
  },

  rerollShop: () => {
    const state = get();
    const cost = 2 + state.shopRerollCount;
    if (state.shopGold < cost) return;
    const starter = STARTERS_BY_ID[state.starterId];
    const rolled = rollShopJokers({
      prng: state.prngState,
      preferredLine: starter.preferredLine,
      ownedJokers: state.jokers,
      prdShopRerollMisses: state.prdShopRerollMisses,
    });
    set({
      shopGold: state.shopGold - cost,
      shopOfferings: rolled.offers.map((o) => o.id),
      shopRerollCount: state.shopRerollCount + 1,
      prdShopRerollMisses: rolled.prdShopRerollMisses,
      prngState: rolled.prng,
    });
  },

  proceedToNextDay: () => {
    const state = get();
    const nextDay = Math.min(7, state.day + 1);
    const stage = STAGES_BY_DAY[nextDay] ?? STAGES_BY_DAY[7];
    const layout = LAYOUTS_BY_ID[stage.layoutId];
    const built = initializeStageBoard({
      layout,
      activeSpawners: stage.activeSpawners,
      starterId: state.starterId,
      prng: state.prngState,
      pendingBoosters: state.pendingBoosters,
    });
    const boosterToast =
      state.pendingBoosters.length > 0
        ? state.pendingBoosters
            .map((id) => `${SHOP_BOOSTERS_BY_ID[id]?.emoji ?? '✨'} ${SHOP_BOOSTERS_BY_ID[id]?.name ?? id}生效！`)
            .join(' ')
        : null;
    const ord = generateOrdersForStage({
      day: nextDay,
      activeSpawners: getEffectiveSpawners(nextDay, state.starterId),
      prng: built.prng,
    });
    const metaUnlocked = loadMetaUnlocked();
    const features = metaUnlocked
      ? getUnlockedFeaturesForDay(7)
      : getUnlockedFeaturesForDay(nextDay);
    const introEp = stage.introEpisodeId ? EPISODES_BY_ID[stage.introEpisodeId] : null;

    set({
      day: nextDay,
      prngState: ord.nextPrng,
      board: built.board,
      rows: built.rows,
      cols: built.cols,
      stepsLeft: stage.maxSteps,
      stageScore: 0,
      targetScore: stage.targetScore,
      orders: ord.orders,
      flipTableUsed: false,
      pendingBoosters: [],
      overdraftStepsUsed: 0,
      lastActionToast: boosterToast,
      unlockedUiFeatures: features,
      discoveredItemIds: mergeDiscoveredItems(
        state.discoveredItemIds,
        extractBoardItemIds(built.board)
      ),
      lastScoreBreakdown: null,
      highlightedSpawnerId: null,
      activeEpisode: introEp ?? null,
      dialogueLineIndex: 0,
      activeDayGuideDay:
        !introEp && hasGuidesForDay(nextDay) && !state.seenGuideDays.includes(nextDay)
          ? nextDay
          : null,
      phase: introEp ? 'DIALOGUE_LOCK' : 'IDLE',
    });

    if (!introEp) {
      writeAtomicSnapshot(get());
    }
  },
});
