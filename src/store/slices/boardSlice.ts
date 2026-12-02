import {
  ITEMS_BY_ID,
  SPAWNERS_BY_ID,
  getNextMergeItemId,
  getTuning,
} from '../../data';
import {
  cloneBoard,
  getOverdraftConfig,
  mergeOrSwapCells,
  recycleCell,
  tapSpawner,
  tickOrderRushTimers,
} from '../../engine';
import { audioManager } from '../../audio/audioManager';
import {
  type GameSliceCreator,
  type GameStoreState,
  applySoftlockCheck,
  mergeDiscoveredItems,
  writeAtomicSnapshot,
} from '../storeHelpers';

export type BoardSlice = Pick<
  GameStoreState,
  | 'startDragging'
  | 'endDragging'
  | 'tapCell'
  | 'clearInspection'
  | 'dropItem'
  | 'recycleItem'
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
    set({ draggingFrom: null, phase: 'IDLE' });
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
      const nextOrders = tickOrderRushTimers(state.orders);
      const sl = applySoftlockCheck(
        res.board,
        nextOrders,
        res.stepsLeft,
        state.flipTableUsed,
        maxOverdraftSteps
      );

      set({
        board: sl.board,
        orders: nextOrders,
        stepsLeft: res.stepsLeft,
        overdraftStepsUsed: res.usedOverdraft
          ? state.overdraftStepsUsed + 1
          : state.overdraftStepsUsed,
        prngState: res.prng,
        prdByproductMisses: res.prdByproductMisses,
        discoveredItemIds: mergeDiscoveredItems(state.discoveredItemIds, [
          res.spawnedItemId,
        ]),
        flipTableUsed: sl.flipTableUsed,
        softlockWarning: sl.softlockWarning,
        inspectedTarget: null,
        highlightedSpawnerId: null,
        hintPair: null,
        lastActionToast:
          sl.toast ??
          (res.usedOverdraft
            ? '⚠️ 透支步數！結算將扣除違約金與利息'
            : res.isByproduct && res.spawnedItemId
              ? `暴擊產出 ${ITEMS_BY_ID[res.spawnedItemId]?.name ?? res.spawnedItemId}！`
              : null),
      });

      writeAtomicSnapshot(get());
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
    });

    if (!res.success) {
      set({
        draggingFrom: null,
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
      feverCharge: Math.min(100, state.feverCharge + res.feverDelta),
      discoveredItemIds:
        res.action === 'MERGE' || res.action === 'DARK_MERGE'
          ? mergeDiscoveredItems(state.discoveredItemIds, [res.resultItemId])
          : state.discoveredItemIds,
      flipTableUsed: sl.flipTableUsed,
      softlockWarning: sl.softlockWarning,
      draggingFrom: null,
      highlightedSpawnerId: null,
      hintPair: null,
      lastActionToast: toast,
      phase: 'IDLE',
    });

    writeAtomicSnapshot(get());
    get().flushPendingQueue();
  },

  recycleItem: (row, col) => {
    const state = get();
    const res = recycleCell(state.board, row, col);
    if (!res.success) {
      set({
        draggingFrom: null,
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
      inspectedTarget: null,
      highlightedSpawnerId: null,
      lastActionToast: sl.toast ?? '回收換取 +1 零用錢',
      phase: 'IDLE',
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
    writeAtomicSnapshot(get());
    get().flushPendingQueue();
  },
});
