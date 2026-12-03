import {
  COSMETIC_ITEMS,
  DEFAULT_LOADOUTS,
  EPISODES_BY_ID,
  JOKERS_BY_ID,
  LAYOUTS_BY_ID,
  MAX_JOKER_SLOTS_CAP,
  RECIPE_UPGRADE_COST,
  SHOP_BOOSTERS_BY_ID,
  SHOP_RENOVATIONS,
  SLOT_UNLOCK_COST,
  STARTERS_BY_ID,
  getDifficultyTier,
  getRenovationCost,
  getStageForDay,
  getTuning,
  getUnlockedFeaturesForDay,
  hasGuidesForDay,
  pickGachaCosmetic,
} from '../../data';
import {
  calculateStageSettleGold,
  detectSoftlock,
  fulfillOrder,
  generateOrdersForStage,
  getOverdraftConfig,
  initializeStageBoard,
  nextFloat,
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
  saveMetaRetention,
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

function buildSettlementPatch(cur: GameStoreState, won: boolean): Partial<GameStoreState> {
  const overdraftCfg = getOverdraftConfig(cur.jokers);
  const settle = calculateStageSettleGold({
    currentGold: cur.shopGold,
    stepsLeft: cur.stepsLeft,
    overdraftStepsUsed: cur.overdraftStepsUsed,
    overdraftPenaltyPerStep: overdraftCfg.penaltyPerStep,
    overdraftInterestFlat: overdraftCfg.interestFlat,
  });
  const earned = won ? settle.totalEarned : 0;

  let nextUnlockedTier = cur.unlockedDifficultyTier;
  let nextGachaTickets = cur.gachaTickets;

  if (won && cur.day >= 7) {
    saveMetaUnlocked();
    if (cur.day === 7) {
      const tierCfg = getDifficultyTier(cur.selectedDifficultyTier);
      nextUnlockedTier = Math.min(8, Math.max(cur.unlockedDifficultyTier, cur.selectedDifficultyTier + 1));
      nextGachaTickets = cur.gachaTickets + tierCfg.ticketReward;
    } else {
      nextGachaTickets = cur.gachaTickets + 1;
    }
    saveMetaRetention({
      unlockedDifficultyTier: nextUnlockedTier,
      selectedDifficultyTier: cur.selectedDifficultyTier,
      gachaTickets: nextGachaTickets,
      ownedCosmeticIds: cur.ownedCosmeticIds,
      characterLoadouts: cur.characterLoadouts,
      shopRenovations: cur.shopRenovations,
    });
  }

  const curStage = getStageForDay(cur.day);
  const clearEp = won && curStage.clearEpisodeId ? EPISODES_BY_ID[curStage.clearEpisodeId] : null;

  return {
    phase: clearEp ? 'DIALOGUE_LOCK' : 'STAGE_SETTLE',
    activeEpisode: clearEp ?? null,
    dialogueLineIndex: 0,
    activeJokerHighlightIndex: null,
    resolvingBreakdown: null,
    shopGold: won ? settle.nextShopGold : cur.shopGold,
    unlockedDifficultyTier: nextUnlockedTier,
    gachaTickets: nextGachaTickets,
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
  };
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
  | 'pullGacha'
  | 'equipCosmetic'
  | 'upgradeRenovation'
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
        set(buildSettlementPatch(cur, won));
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
      set(buildSettlementPatch(state, true));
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
    const nextDay = state.day + 1;
    const stage = getStageForDay(nextDay);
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
    const tierCfg = getDifficultyTier(state.selectedDifficultyTier);

    set({
      day: nextDay,
      prngState: ord.nextPrng,
      board: built.board,
      rows: built.rows,
      cols: built.cols,
      stepsLeft: Math.max(1, stage.maxSteps + tierCfg.stepModifier),
      stageScore: 0,
      targetScore: Math.round(stage.targetScore * tierCfg.targetScoreMult),
      orders: ord.orders,
      stepTickCount: 0,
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

  pullGacha: () => {
    const state = get();
    if (state.gachaTickets < 1) return;

    const { value: roll, nextPrng } = nextFloat(state.prngState);
    const result = pickGachaCosmetic(roll, state.ownedCosmeticIds);
    const nextOwned = result.isDuplicate
      ? state.ownedCosmeticIds
      : [...state.ownedCosmeticIds, result.item.id];
    const nextGold = state.shopGold + result.refundCoins;
    const nextTickets = state.gachaTickets - 1;

    audioManager.duckBgm(true);
    audioManager.playSfx('sfx_gacha_crank');
    if (result.item.rarity === 'SSR') {
      window.setTimeout(() => {
        audioManager.playSfx('sfx_gacha_ssr');
      }, 250);
    }
    window.setTimeout(() => {
      audioManager.duckBgm(false);
    }, 1200);

    set({
      prngState: nextPrng,
      gachaTickets: nextTickets,
      ownedCosmeticIds: nextOwned,
      shopGold: nextGold,
      lastGachaPull: result,
    });

    saveMetaRetention({
      unlockedDifficultyTier: state.unlockedDifficultyTier,
      selectedDifficultyTier: state.selectedDifficultyTier,
      gachaTickets: nextTickets,
      ownedCosmeticIds: nextOwned,
      characterLoadouts: state.characterLoadouts,
      shopRenovations: state.shopRenovations,
    });

    if (state.phase === 'IDLE') {
      writeAtomicSnapshot(get());
    }
  },

  equipCosmetic: (charId, slot, cosmeticId) => {
    const state = get();
    if (cosmeticId !== null) {
      const def = COSMETIC_ITEMS.find((c) => c.id === cosmeticId);
      if (!def || def.slot !== slot) return;
      const isDefault = DEFAULT_LOADOUTS[charId]?.equipped[slot] === cosmeticId;
      if (!state.ownedCosmeticIds.includes(cosmeticId) && !isDefault) return;
      if (
        def.compatibility !== 'universal' &&
        !def.compatibility.exclusiveCharacterIds.includes(charId)
      ) {
        return;
      }
    }

    const prevLoadout = state.characterLoadouts[charId] ?? {
      characterId: charId,
      equipped: {},
    };
    const nextEquipped = { ...prevLoadout.equipped };
    if (cosmeticId === null) {
      delete nextEquipped[slot];
    } else {
      nextEquipped[slot] = cosmeticId;
    }

    const nextLoadouts = {
      ...state.characterLoadouts,
      [charId]: {
        characterId: charId,
        equipped: nextEquipped,
      },
    };

    audioManager.playSfx('sfx_ui_click');
    set({ characterLoadouts: nextLoadouts });
    saveMetaRetention({
      unlockedDifficultyTier: state.unlockedDifficultyTier,
      selectedDifficultyTier: state.selectedDifficultyTier,
      gachaTickets: state.gachaTickets,
      ownedCosmeticIds: state.ownedCosmeticIds,
      characterLoadouts: nextLoadouts,
      shopRenovations: state.shopRenovations,
    });
  },

  upgradeRenovation: (id) => {
    const state = get();
    const reno = SHOP_RENOVATIONS.find((r) => r.id === id);
    if (!reno) return;
    const currentLevel = state.shopRenovations[id] ?? 0;
    if (currentLevel >= reno.maxLevel) return;
    const cost = getRenovationCost(id, currentLevel);
    if (cost <= 0 || state.shopGold < cost) return;

    const nextRenovations = {
      ...state.shopRenovations,
      [id]: currentLevel + 1,
    };
    const nextGold = state.shopGold - cost;

    audioManager.playSfx('sfx_coin_cascade');
    set({
      shopGold: nextGold,
      shopRenovations: nextRenovations,
      lastActionToast: `${reno.iconEmoji} ${reno.name} 升至 Lv.${currentLevel + 1}！`,
    });

    saveMetaRetention({
      unlockedDifficultyTier: state.unlockedDifficultyTier,
      selectedDifficultyTier: state.selectedDifficultyTier,
      gachaTickets: state.gachaTickets,
      ownedCosmeticIds: state.ownedCosmeticIds,
      characterLoadouts: state.characterLoadouts,
      shopRenovations: nextRenovations,
    });

    if (state.phase === 'IDLE') {
      writeAtomicSnapshot(get());
    }
  },
});
