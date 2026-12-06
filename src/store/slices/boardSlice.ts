import {
  ITEMS_BY_ID,
  SPAWNERS_BY_ID,
  STARTERS_BY_ID,
  getNextMergeItemId,
  getStageForDay,
  getTuning,
} from '../../data';
import {
  applyAutoMerge,
  applyThunderStrike,
  cloneBoard,
  getOverdraftConfig,
  mergeOrSwapCells,
  moveGoblin,
  recycleCell,
  splitCell,
  spreadToxicMist,
  tapSpawner,
  tickOrderRushTimers,
} from '../../engine';
import type { BoardCell, PrngState, StarterId } from '../../types/board';
import { audioManager } from '../../audio/audioManager';
import {
  type GameSliceCreator,
  type GameStoreState,
  applySoftlockCheck,
  checkImmediateSettlement,
  extractBoardItemIds,
  mergeDiscoveredItems,
  writeAtomicSnapshot,
} from '../storeHelpers';

interface StepTickResult {
  board: BoardCell[][];
  prng: PrngState;
  bonusScore: number;
  discoveredIds: Array<string | null | undefined>;
  toast: string | null;
}

function runStepTickMechanics(
  board: BoardCell[][],
  prng: PrngState,
  nextTick: number,
  day: number,
  starterId: StarterId
): StepTickResult {
  let currentBoard = board;
  let currentPrng = prng;
  let bonusScore = 0;
  const discoveredIds: Array<string | null | undefined> = [];
  const toasts: string[] = [];

  const starter = STARTERS_BY_ID[starterId];
  if (starter.autoMergeIntervalSteps && nextTick % starter.autoMergeIntervalSteps === 0) {
    const autoRes = applyAutoMerge(currentBoard, 3);
    if (autoRes.merged) {
      currentBoard = autoRes.board;
      bonusScore += autoRes.bonusScore;
      discoveredIds.push(autoRes.resultItemId);
      audioManager.playSfx('sfx_merge_pop', { comboStep: 1 });
      toasts.push(`🐾 小靈獸自動吸合！+${autoRes.bonusScore} 靈石`);
    }
  }

  if (starter.thunderIntervalSteps && nextTick % starter.thunderIntervalSteps === 0) {
    const strike = applyThunderStrike(currentBoard, currentPrng);
    currentPrng = strike.prng;
    if (strike.triggered) {
      currentBoard = strike.board;
      audioManager.playSfx('sfx_thunder_zap');
      discoveredIds.push(...extractBoardItemIds(strike.board));
      toasts.push(
        strike.outcome === 'UPGRADED'
          ? '⚡ 雷劫劈升！道具進階 Lv.4！'
          : '⚡ 雷劫降臨！格子被劈焦了'
      );
    }
  }

  const stage = getStageForDay(day);
  if (stage.mechanics.hasThunderStrikes && nextTick % 6 === 0) {
    const strike = applyThunderStrike(currentBoard, currentPrng);
    currentPrng = strike.prng;
    if (strike.triggered) {
      currentBoard = strike.board;
      audioManager.playSfx('sfx_thunder_zap');
      discoveredIds.push(...extractBoardItemIds(strike.board));
      toasts.push(
        strike.outcome === 'UPGRADED'
          ? '⚡ 天劫劈升！道具進階 Lv.4！'
          : '⚡ 天劫降臨！格子被劈焦了'
      );
    }
  }

  if (stage.mechanics.hasToxicMist && nextTick % 5 === 0) {
    const mist = spreadToxicMist(currentBoard, currentPrng);
    currentPrng = mist.prng;
    if (mist.spread) {
      currentBoard = mist.board;
      toasts.push('☣️ 毒霧蔓延了！拖曳道具經過可淨化');
    }
  }

  if (stage.mechanics.hasMovingGoblin && nextTick % 4 === 0) {
    const goblin = moveGoblin(currentBoard, currentPrng);
    currentPrng = goblin.prng;
    if (goblin.moved) {
      currentBoard = goblin.board;
      toasts.push('👹 奧客小妖精換位置搗亂了！');
    }
  }

  return {
    board: currentBoard,
    prng: currentPrng,
    bonusScore,
    discoveredIds,
    toast: toasts[0] ?? null,
  };
}

export type BoardSlice = Pick<
  GameStoreState,
  | 'startDragging'
  | 'endDragging'
  | 'tapCell'
  | 'clearInspection'
  | 'dropItem'
  | 'recycleItem'
  | 'splitCellAt'
  | 'activateFever'
  | 'feverTapCell'
  | 'endFever'
>;

export const createBoardSlice: GameSliceCreator<BoardSlice> = (set, get) => ({
  startDragging: (row, col) => {
    const state = get();
    if (state.phase !== 'IDLE') return;
    set({
      phase: 'DRAGGING',
      draggingFrom: { row, col },
      inspectedTarget: null,
      highlightedSpawnerId: null,
      hintPair: null,
    });
  },

  endDragging: () => {
    const state = get();
    if (state.phase !== 'DRAGGING') return;
    set({ draggingFrom: null, dragHoveredOrderId: null, phase: 'IDLE' });
    writeAtomicSnapshot(get());
    get().flushPendingQueue();
  },

  tapCell: (row, col) => {
    const state = get();
    if (state.phase !== 'IDLE') return;
    const cell = state.board[row]?.[col];
    if (!cell || cell.terrain === 'VOID') {
      set({ inspectedTarget: null });
      return;
    }

    if (!cell.itemId) {
      const hasSpecialTerrain =
        cell.terrain === 'SPIRIT_VEIN' ||
        cell.terrain === 'SCORCHED' ||
        cell.terrain === 'TOXIC_MIST';
      const hasObstacle = cell.obstacle !== 'NONE';
      if (hasSpecialTerrain || hasObstacle) {
        audioManager.playSfx('sfx_ui_click');
        set({
          inspectedTarget: {
            row,
            col,
            itemId: null,
            terrain: cell.terrain,
            obstacle: cell.obstacle,
          },
          hintPair: null,
        });
      } else {
        set({ inspectedTarget: null });
      }
      return;
    }

    const spawner = SPAWNERS_BY_ID[cell.itemId];
    if (spawner) {
      const { maxOverdraftSteps } = getOverdraftConfig(state.jokers);
      const res = tapSpawner({
        board: state.board,
        row,
        col,
        stepsLeft: state.stepsLeft,
        prng: state.prngState,
        prdByproductMisses: state.prdByproductMisses,
        starterId: state.starterId,
        maxOverdraftSteps,
      });

      if (!res.success) {
        const msg =
          res.reason === 'NO_STEPS'
            ? '步數已歸零！請收割場上合併或交付訂單'
            : res.reason === 'BOARD_FULL'
              ? '盤面已滿！無法產出（不扣步）'
              : '無法點擊此工作台';
        set({
          lastActionToast: msg,
          softlockWarning: res.reason === 'BOARD_FULL' ? true : state.softlockWarning,
        });
        return;
      }

      audioManager.playSfx('sfx_item_pickup');
      const nextTick = state.stepTickCount + 1;
      const tickRes = runStepTickMechanics(
        res.board,
        res.prng,
        nextTick,
        state.day,
        state.starterId
      );
      const nextOrders = tickOrderRushTimers(state.orders);
      let nextStepsLeft = res.stepsLeft;
      let nextInsuranceSteps = state.activeInsuranceSteps;
      let insuranceToast: string | null = null;
      const nextStageScore = state.stageScore + tickRes.bonusScore;

      if (
        nextStepsLeft === 0 &&
        nextStageScore < state.targetScore &&
        nextInsuranceSteps > 0
      ) {
        nextStepsLeft = nextInsuranceSteps;
        nextInsuranceSteps = 0;
        insuranceToast = `🛡️ 步數保險觸發！緊急補發 +${nextStepsLeft} 步數！`;
        audioManager.playSfx('sfx_joker_trigger');
      }

      const sl = applySoftlockCheck(
        tickRes.board,
        nextOrders,
        nextStepsLeft,
        state.flipTableUsed,
        maxOverdraftSteps
      );

      set({
        board: sl.board,
        orders: nextOrders,
        stepsLeft: nextStepsLeft,
        activeInsuranceSteps: nextInsuranceSteps,
        stepTickCount: nextTick,
        stageScore: nextStageScore,
        overdraftStepsUsed: res.usedOverdraft
          ? state.overdraftStepsUsed + 1
          : state.overdraftStepsUsed,
        prngState: tickRes.prng,
        prdByproductMisses: res.prdByproductMisses,
        discoveredItemIds: mergeDiscoveredItems(state.discoveredItemIds, [
          res.spawnedItemId,
          ...tickRes.discoveredIds,
        ]),
        flipTableUsed: sl.flipTableUsed,
        softlockWarning: sl.softlockWarning,
        inspectedTarget: null,
        highlightedSpawnerId: null,
        hintPair: null,
        lastActionToast:
          insuranceToast ??
          sl.toast ??
          tickRes.toast ??
          (res.usedOverdraft
            ? '⚠️ 透支步數！結算將扣除違約金與利息'
            : res.isByproduct && res.spawnedItemId
              ? `暴擊產出 ${ITEMS_BY_ID[res.spawnedItemId]?.name ?? res.spawnedItemId}！`
              : null),
      });

      writeAtomicSnapshot(get());
      const settlePatch = checkImmediateSettlement(get());
      if (settlePatch) {
        set(settlePatch);
        writeAtomicSnapshot(get());
      }
      return;
    }

    audioManager.playSfx('sfx_ui_click');
    set({
      inspectedTarget: { row, col, itemId: cell.itemId },
      hintPair: null,
    });
  },

  clearInspection: () => set({ inspectedTarget: null }),

  dropItem: (fromRow, fromCol, toRow, toCol) => {
    const state = get();
    if (state.phase !== 'DRAGGING' && state.phase !== 'IDLE') return;

    const res = mergeOrSwapCells({
      board: state.board,
      fromRow,
      fromCol,
      toRow,
      toCol,
      prng: state.prngState,
      starterId: state.starterId,
      jokers: state.jokers,
      stepRefundsThisStage: state.stepRefundsThisStage,
      feverActive: state.feverRemainingMs > 0 || state.feverCharge >= 100,
    });

    if (!res.success) {
      set({
        draggingFrom: null,
        dragHoveredOrderId: null,
        phase: 'IDLE',
        lastActionToast:
          res.reason === 'PATH_BLOCKED'
            ? '通道受阻！請經由空格移動或先移開阻擋道具'
            : state.lastActionToast,
      });
      writeAtomicSnapshot(get());
      get().flushPendingQueue();
      return;
    }

    if (res.action === 'MERGE' || res.action === 'DARK_MERGE') {
      audioManager.playSfx(
        res.action === 'DARK_MERGE' ? 'sfx_dark_recipe' : 'sfx_merge_pop',
        { comboStep: 1 }
      );
      if (state.hapticsEnabled) {
        audioManager.triggerHaptic(getTuning().hapticPulseMs);
      }
    } else {
      audioManager.playSfx('sfx_item_drop');
    }

    const { maxOverdraftSteps } = getOverdraftConfig(state.jokers);
    const sl = applySoftlockCheck(
      res.board,
      state.orders,
      state.stepsLeft,
      state.flipTableUsed,
      maxOverdraftSteps
    );

    const toast =
      sl.toast ??
      (res.darkRecipe
        ? `黑暗料理誕生：${res.darkRecipe.name}！`
        : res.stepRefunded > 0
          ? `🍱 便當回氣！退還 +${res.stepRefunded} 步`
          : res.chainDepth > 0
            ? `⚡ ${res.chainDepth} 連吸合共振！+${res.mergeScoreDelta} 靈石`
            : res.mergeScoreDelta > 0
              ? `✨ 催化共振！+${res.mergeScoreDelta} 靈石`
              : res.spiritInfused && (res.action === 'MERGE' || res.action === 'DARK_MERGE')
                ? '✨ 聚靈充能！成品獲得 ×1.5 靈氣'
                : res.skippedLevel
                  ? '手搖霸主發威！跳升兩階！'
                  : res.clearedObstacles.length > 0
                    ? '碰撞破除障礙！'
                    : null);

    set({
      board: sl.board,
      prngState: res.prng,
      stageScore: state.stageScore + res.mergeScoreDelta,
      stepsLeft: state.stepsLeft + res.stepRefunded,
      stepRefundsThisStage: state.stepRefundsThisStage + res.stepRefunded,
      feverCharge: Math.min(100, state.feverCharge + res.feverDelta),
      discoveredItemIds:
        res.action === 'MERGE' || res.action === 'DARK_MERGE'
          ? mergeDiscoveredItems(state.discoveredItemIds, [
              res.resultItemId,
              ...res.spawnedByproducts.map((b) => b.itemId),
            ])
          : state.discoveredItemIds,
      flipTableUsed: sl.flipTableUsed,
      softlockWarning: sl.softlockWarning,
      draggingFrom: null,
      dragHoveredOrderId: null,
      highlightedSpawnerId: null,
      hintPair: null,
      lastActionToast: toast,
      phase: 'IDLE',
    });

    const settlePatch = checkImmediateSettlement(get());
    if (settlePatch) {
      set(settlePatch);
      writeAtomicSnapshot(get());
      return;
    }

    writeAtomicSnapshot(get());
    get().flushPendingQueue();
  },

  recycleItem: (row, col) => {
    const state = get();
    const res = recycleCell(state.board, row, col);
    if (!res.success) {
      set({
        draggingFrom: null,
        dragHoveredOrderId: null,
        phase: 'IDLE',
        lastActionToast:
          res.reason === 'CANNOT_RECYCLE_SPAWNER' ? '工作台不可回收！' : null,
      });
      return;
    }

    audioManager.playSfx('sfx_coin_cascade');
    const { maxOverdraftSteps } = getOverdraftConfig(state.jokers);
    const sl = applySoftlockCheck(
      res.board,
      state.orders,
      state.stepsLeft,
      state.flipTableUsed,
      maxOverdraftSteps
    );

    set({
      board: sl.board,
      shopGold: state.shopGold + res.goldEarned,
      flipTableUsed: sl.flipTableUsed,
      softlockWarning: sl.softlockWarning,
      draggingFrom: null,
      dragHoveredOrderId: null,
      inspectedTarget: null,
      highlightedSpawnerId: null,
      lastActionToast: sl.toast ?? '回收換取 +1 零用錢',
      phase: 'IDLE',
    });

    const settlePatch = checkImmediateSettlement(get());
    if (settlePatch) {
      set(settlePatch);
      writeAtomicSnapshot(get());
      return;
    }

    writeAtomicSnapshot(get());
    get().flushPendingQueue();
  },

  splitCellAt: (row, col) => {
    const state = get();
    if (state.phase !== 'IDLE') return;
    const res = splitCell({
      board: state.board,
      row,
      col,
      jokers: state.jokers,
      splitsUsedThisStage: state.splitsUsedThisStage,
    });
    if (!res.success) {
      const msg =
        res.reason === 'NO_UNLOCK_JOKER'
          ? '需持有「米米的無限酒壺」才可逆向拆解'
          : res.reason === 'SPLIT_LIMIT_REACHED'
            ? '本關逆向拆解次數已達上限'
            : res.reason === 'NO_ADJACENT_EMPTY'
              ? '鄰格無空位，無法拆解'
              : '無法拆解此道具（需 Lv.3+ 一般品項）';
      set({ lastActionToast: msg });
      return;
    }

    audioManager.playSfx('sfx_item_pickup');
    const { maxOverdraftSteps } = getOverdraftConfig(state.jokers);
    const sl = applySoftlockCheck(
      res.board,
      state.orders,
      state.stepsLeft,
      state.flipTableUsed,
      maxOverdraftSteps
    );

    set({
      board: sl.board,
      splitsUsedThisStage: res.splitsUsedThisStage,
      inspectedTarget: null,
      hintPair: null,
      flipTableUsed: sl.flipTableUsed,
      softlockWarning: sl.softlockWarning,
      lastActionToast:
        sl.toast ??
        `⚗️ 逆向拆解成兩個 ${ITEMS_BY_ID[res.splitIntoItemId ?? '']?.name ?? '低階品項'}`,
    });

    writeAtomicSnapshot(get());
    get().flushPendingQueue();
  },

  activateFever: () => {
    const state = get();
    if (state.phase !== 'IDLE' || state.feverCharge < 100) return;
    audioManager.playBgm('bgm_fever_shaker', 300);
    set({
      phase: 'FEVER_ACTIVE',
      feverCharge: 0,
      feverRemainingMs: 8000,
    });
  },

  feverTapCell: (row, col) => {
    const state = get();
    if (state.phase !== 'FEVER_ACTIVE') return;
    const cell = state.board[row]?.[col];
    if (!cell || cell.terrain === 'VOID' || !cell.itemId || cell.isLocked) return;
    const nextId = getNextMergeItemId(cell.itemId);
    if (!nextId) return;
    const nextBoard = cloneBoard(state.board);
    nextBoard[row][col].itemId = nextId;
    audioManager.playSfx('sfx_merge_pop', { comboStep: 2 });
    if (state.hapticsEnabled) {
      audioManager.triggerHaptic(getTuning().hapticPulseMs);
    }
    set({
      board: nextBoard,
      stageScore: state.stageScore + 25,
      discoveredItemIds: mergeDiscoveredItems(state.discoveredItemIds, [nextId]),
    });
  },

  endFever: () => {
    const state = get();
    if (state.phase !== 'FEVER_ACTIVE') return;
    audioManager.playBgm('bgm_shop_day', 400);
    set({ phase: 'IDLE', feverRemainingMs: 0 });
    const settlePatch = checkImmediateSettlement(get());
    if (settlePatch) {
      set(settlePatch);
      writeAtomicSnapshot(get());
      return;
    }
    writeAtomicSnapshot(get());
    get().flushPendingQueue();
  },
});
