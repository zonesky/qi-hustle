import { EPISODES_BY_ID, getUnlockedFeaturesForDay, hasGuidesForDay } from '../../data';
import { cloneBoard, getPlayableCells } from '../../engine';
import {
  META_UNLOCKED_KEY,
  STORAGE_KEY,
  type GameSliceCreator,
  type GameStoreState,
  writeAtomicSnapshot,
} from '../storeHelpers';

export type DebugSlice = Pick<
  GameStoreState,
  | 'debugJumpDay'
  | 'debugSpawnItem'
  | 'debugSetObstacle'
  | 'debugAddJoker'
  | 'debugAddResources'
  | 'debugTriggerDialogue'
  | 'debugTriggerSoftlock'
  | 'debugClearSave'
>;

export const createDebugSlice: GameSliceCreator<DebugSlice> = (set, get) => ({
  debugJumpDay: (day) => {
    const targetDay = Math.max(1, Math.floor(day));
    get().startNewRun(get().starterId, targetDay);
    set({
      phase: 'IDLE',
      activeEpisode: null,
      activeDayGuideDay: hasGuidesForDay(targetDay) ? targetDay : null,
      unlockedUiFeatures: getUnlockedFeaturesForDay(Math.max(7, targetDay)),
    });
    writeAtomicSnapshot(get());
  },

  debugSpawnItem: (itemId) => {
    const state = get();
    const empty = getPlayableCells(state.board).find(
      (c) => c.itemId === null && c.obstacle === 'NONE'
    );
    if (!empty) return;
    const nextBoard = cloneBoard(state.board);
    nextBoard[empty.row][empty.col].itemId = itemId;
    set({ board: nextBoard, lastActionToast: `Debug 生成 ${itemId}` });
    writeAtomicSnapshot(get());
  },

  debugSetObstacle: (row, col, obstacle) => {
    const state = get();
    const cell = state.board[row]?.[col];
    if (!cell || cell.terrain === 'VOID') return;
    const nextBoard = cloneBoard(state.board);
    nextBoard[row][col].obstacle = obstacle;
    nextBoard[row][col].isLocked = obstacle !== 'NONE';
    set({ board: nextBoard });
    writeAtomicSnapshot(get());
  },

  debugAddJoker: (jokerId) => {
    const state = get();
    if (state.jokers.length >= 5) return;
    const nextJokers = [...state.jokers, jokerId];
    set({
      jokers: nextJokers,
      maxJokerSlots: Math.max(state.maxJokerSlots, nextJokers.length),
    });
    writeAtomicSnapshot(get());
  },

  debugAddResources: (stepsDelta, goldDelta, feverDelta) => {
    const state = get();
    set({
      stepsLeft: Math.max(0, state.stepsLeft + stepsDelta),
      shopGold: Math.max(0, state.shopGold + goldDelta),
      feverCharge: Math.min(100, Math.max(0, state.feverCharge + feverDelta)),
    });
    writeAtomicSnapshot(get());
  },

  debugTriggerDialogue: (episodeId) => {
    const ep = EPISODES_BY_ID[episodeId];
    if (!ep) return;
    set({ phase: 'DIALOGUE_LOCK', activeEpisode: ep, dialogueLineIndex: 0 });
  },

  debugTriggerSoftlock: () => {
    const state = get();
    const nextBoard = state.board.map((r) =>
      r.map((c) =>
        c.terrain === 'VOID' || c.itemId
          ? { ...c }
          : { ...c, itemId: 'tea_1' }
      )
    );
    set({ board: nextBoard, softlockWarning: true, lastActionToast: 'Debug 模擬滿格死局' });
    writeAtomicSnapshot(get());
  },

  debugClearSave: () => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(META_UNLOCKED_KEY);
    }
    get().startNewRun('starter_boba_king', 1);
    set({ phase: 'TITLE_LOCKED' });
  },
});
