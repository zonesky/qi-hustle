import {
  LAYOUT_STANDARD_WOOD,
  SPAWNERS_BY_ID,
  applyTuningPreset,
  getTuning,
  resetTuning,
  setTuning,
  type TuningConfig,
  type TuningPresetName,
} from '../../data';
import {
  MAX_CHAIN_DEPTH,
  createBoardFromLayout,
  createPrng,
  mergeOrSwapCells,
  splitCell,
} from '../../engine';
import { computeBoardHint, useGameStore } from '../../store/useGameStore';
import type { PrngState, StarterId } from '../../types/board';

export interface QiGameSelfTestCheck {
  name: string;
  passed: boolean;
  detail?: string;
}

export interface QiGameSelfTestResult {
  ok: boolean;
  checks: QiGameSelfTestCheck[];
}

export interface QiGameBridge {
  getState: () => {
    phase: string;
    day: number;
    starterId: StarterId;
    stepsLeft: number;
    stageScore: number;
    targetScore: number;
    shopGold: number;
    jokers: string[];
    maxJokerSlots: number;
    pendingBoosters: string[];
    ordersCount: number;
    playableCellCount: number;
    filledCellCount: number;
    prngState: PrngState;
    softlockWarning: boolean;
    pendingQueueLength: number;
    activeDayGuideDay: number | null;
    seenGuideDays: number[];
  };
  getStats: () => {
    fps: number;
    viewport: {
      width: number;
      height: number;
      scrollWidth: number;
      horizontalOverflow: boolean;
    };
    domNodes: number;
  };
  sendAction: (action: string, payload?: unknown) => { ok: boolean; detail?: string };
  runSelfTests: () => QiGameSelfTestResult;
  tuning: {
    get: () => TuningConfig;
    set: (patch: Partial<TuningConfig>) => TuningConfig;
    reset: () => TuningConfig;
    applyPreset: (name: TuningPresetName) => TuningConfig;
  };
}

declare global {
  interface Window {
    __qiGame?: QiGameBridge;
  }
}

export function installQiGameBridge(): () => void {
  if (typeof window === 'undefined') return () => {};

  let rafId = 0;
  let frameCount = 0;
  let lastSample = performance.now();
  let currentFps = 60;

  const sampleFps = (now: number) => {
    frameCount += 1;
    const elapsed = now - lastSample;
    if (elapsed >= 500) {
      currentFps = Math.round((frameCount * 1000) / elapsed);
      frameCount = 0;
      lastSample = now;
    }
    rafId = window.requestAnimationFrame(sampleFps);
  };
  rafId = window.requestAnimationFrame(sampleFps);

  const bridge: QiGameBridge = {
    getState: () => {
      const s = useGameStore.getState();
      let playableCellCount = 0;
      let filledCellCount = 0;
      for (const row of s.board) {
        for (const cell of row) {
          if (cell.terrain !== 'VOID') {
            playableCellCount += 1;
            if (cell.itemId) filledCellCount += 1;
          }
        }
      }
      return {
        phase: s.phase,
        day: s.day,
        starterId: s.starterId,
        stepsLeft: s.stepsLeft,
        stageScore: s.stageScore,
        targetScore: s.targetScore,
        shopGold: s.shopGold,
        jokers: [...s.jokers],
        maxJokerSlots: s.maxJokerSlots,
        pendingBoosters: [...s.pendingBoosters],
        ordersCount: s.orders.length,
        playableCellCount,
        filledCellCount,
        prngState: { ...s.prngState },
        softlockWarning: s.softlockWarning,
        pendingQueueLength: s.pendingQueue.length,
        activeDayGuideDay: s.activeDayGuideDay,
        seenGuideDays: [...s.seenGuideDays],
      };
    },

    getStats: () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const scrollWidth = document.documentElement.scrollWidth;
      return {
        fps: currentFps,
        viewport: {
          width,
          height,
          scrollWidth,
          horizontalOverflow: scrollWidth > width + 1,
        },
        domNodes: document.querySelectorAll('*').length,
      };
    },

    sendAction: (action: string, payload?: unknown) => {
      const s = useGameStore.getState();
      switch (action) {
        case 'unlockShutter': {
          s.unlockShutter();
          return { ok: true };
        }
        case 'selectStarter': {
          const starterId = (typeof payload === 'string' ? payload : 'tea_boss') as StarterId;
          s.selectStarterAndStart(starterId);
          return { ok: true };
        }
        case 'skipDialogue': {
          s.skipDialogue();
          return { ok: true };
        }
        case 'tapFirstSpawner': {
          for (const row of s.board) {
            for (const cell of row) {
              if (cell.terrain !== 'VOID' && cell.itemId && SPAWNERS_BY_ID[cell.itemId]) {
                s.tapCell(cell.row, cell.col);
                return { ok: true, detail: `tapped ${cell.itemId} at (${cell.row},${cell.col})` };
              }
            }
          }
          return { ok: false, detail: 'no spawner found on board' };
        }
        case 'autoMergeOnce': {
          const pair = computeBoardHint(s.board);
          if (!pair || pair.length < 2) {
            return { ok: false, detail: 'no valid merge pair on board' };
          }
          s.dropItem(pair[0].row, pair[0].col, pair[1].row, pair[1].col);
          return {
            ok: true,
            detail: `merged (${pair[0].row},${pair[0].col}) -> (${pair[1].row},${pair[1].col})`,
          };
        }
        case 'jumpDay': {
          const day = typeof payload === 'number' ? payload : 1;
          s.debugJumpDay(day);
          return { ok: true };
        }
        case 'spawnItem': {
          const itemId = typeof payload === 'string' ? payload : 'tea_1';
          s.debugSpawnItem(itemId);
          return { ok: true };
        }
        case 'addJoker': {
          const jokerId = typeof payload === 'string' ? payload : 'joker_dandan_blackcard';
          s.debugAddJoker(jokerId);
          return { ok: true };
        }
        case 'addResources': {
          const p = (payload && typeof payload === 'object' ? payload : {}) as {
            steps?: number;
            gold?: number;
            fever?: number;
          };
          s.debugAddResources(p.steps ?? 0, p.gold ?? 0, p.fever ?? 0);
          return { ok: true };
        }
        case 'reorderJokers': {
          const p = (payload && typeof payload === 'object' ? payload : {}) as {
            from?: number;
            to?: number;
          };
          s.reorderJokers(p.from ?? 0, p.to ?? 1);
          return { ok: true };
        }
        case 'triggerSoftlock': {
          s.debugTriggerSoftlock();
          return { ok: true };
        }
        case 'openShop': {
          s.proceedToShop();
          return { ok: true };
        }
        case 'clearSave': {
          s.debugClearSave();
          return { ok: true };
        }
        case 'dismissDayGuide': {
          s.dismissDayGuide();
          return { ok: true };
        }
        default:
          return { ok: false, detail: `unknown action: ${action}` };
      }
    },

    runSelfTests: () => {
      const s = useGameStore.getState();
      const checks: QiGameSelfTestCheck[] = [];

      const scrollWidth = document.documentElement.scrollWidth;
      const innerWidth = window.innerWidth;
      checks.push({
        name: 'viewport_no_horizontal_overflow',
        passed: scrollWidth <= innerWidth + 1,
        detail: `scrollWidth=${scrollWidth}, innerWidth=${innerWidth}`,
      });

      let voidItems = 0;
      let playableCount = 0;
      for (const row of s.board) {
        for (const cell of row) {
          if (cell.terrain === 'VOID') {
            if (cell.itemId !== null) voidItems += 1;
          } else {
            playableCount += 1;
          }
        }
      }

      checks.push({
        name: 'no_void_items',
        passed: voidItems === 0,
        detail: `voidItems=${voidItems}`,
      });

      checks.push({
        name: 'playable_cells_positive',
        passed: playableCount > 0,
        detail: `playableCount=${playableCount}`,
      });

      let snapshotOk = true;
      let snapshotDetail = 'skipped (phase != IDLE)';
      if (s.phase === 'IDLE') {
        try {
          const raw = window.localStorage.getItem('qi_hustle_active_run_v1');
          const parsed = raw ? (JSON.parse(raw) as { prngState?: unknown }) : null;
          snapshotOk = Boolean(parsed && parsed.prngState);
          snapshotDetail = snapshotOk ? 'prngState present' : 'missing prngState in snapshot';
        } catch (err) {
          snapshotOk = false;
          snapshotDetail = String(err);
        }
      }
      checks.push({
        name: 'prng_snapshot_persisted',
        passed: snapshotOk,
        detail: snapshotDetail,
      });

      const t = getTuning();
      const tuningValid = Object.values(t).every((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);
      checks.push({
        name: 'tuning_valid',
        passed: tuningValid,
        detail: JSON.stringify(t),
      });

      // Stage 1 Engine Assertions: Catalyst resonance, Chain depth cap, SplitCell guardrail
      const catBoard = createBoardFromLayout(LAYOUT_STANDARD_WOOD).board;
      catBoard[2][2].itemId = 'tea_1';
      catBoard[2][3].itemId = 'tea_1';
      catBoard[2][4].itemId = 'tea_3'; // orthogonal Lv.3 catalyst next to (2,3)
      const catRes = mergeOrSwapCells({
        board: catBoard,
        fromRow: 2,
        fromCol: 2,
        toRow: 2,
        toCol: 3,
        prng: createPrng('selftest-cat'),
        starterId: 'starter_boba_king',
      });
      checks.push({
        name: 'catalyst_merge_resonance',
        passed:
          catRes.success &&
          catRes.catalystsTriggered.length >= 1 &&
          catRes.mergeScoreDelta > 0 &&
          Boolean(catRes.spiritInfused),
        detail: `catalysts=${catRes.catalystsTriggered.length}, scoreDelta=${catRes.mergeScoreDelta}`,
      });

      const chainBoard = createBoardFromLayout(LAYOUT_STANDARD_WOOD).board;
      chainBoard[2][1].itemId = 'tea_1';
      chainBoard[2][2].itemId = 'tea_1';
      chainBoard[2][3].itemId = 'tea_2';
      chainBoard[1][2].itemId = 'tea_3';
      chainBoard[3][2].itemId = 'tea_4';
      chainBoard[2][0].itemId = 'tea_5';
      const chainRes = mergeOrSwapCells({
        board: chainBoard,
        fromRow: 2,
        fromCol: 1,
        toRow: 2,
        toCol: 2,
        prng: createPrng('selftest-chain'),
        starterId: 'starter_chill_mart',
        jokers: ['joker_shaker_soul'],
      });
      checks.push({
        name: 'chain_absorb_depth_cap',
        passed: chainRes.success && chainRes.chainDepth >= 1 && chainRes.chainDepth <= MAX_CHAIN_DEPTH,
        detail: `chainDepth=${chainRes.chainDepth}, max=${MAX_CHAIN_DEPTH}`,
      });

      const splitBoard = createBoardFromLayout(LAYOUT_STANDARD_WOOD).board;
      splitBoard[2][2].itemId = 'tea_3';
      const splitNoJoker = splitCell({
        board: splitBoard,
        row: 2,
        col: 2,
        jokers: [],
        splitsUsedThisStage: 0,
      });
      const splitOk = splitCell({
        board: splitBoard,
        row: 2,
        col: 2,
        jokers: ['joker_mimi_thermos'],
        splitsUsedThisStage: 0,
      });
      const splitLimit = splitCell({
        board: splitBoard,
        row: 2,
        col: 2,
        jokers: ['joker_mimi_thermos'],
        splitsUsedThisStage: 3,
      });
      checks.push({
        name: 'split_cell_guardrail',
        passed:
          !splitNoJoker.success &&
          splitNoJoker.reason === 'NO_UNLOCK_JOKER' &&
          splitOk.success &&
          splitOk.splitIntoItemId === 'tea_2' &&
          !splitLimit.success &&
          splitLimit.reason === 'SPLIT_LIMIT_REACHED',
        detail: `noJoker=${splitNoJoker.reason}, ok=${splitOk.splitIntoItemId}, limit=${splitLimit.reason}`,
      });

      return {
        ok: checks.every((c) => c.passed),
        checks,
      };
    },

    tuning: {
      get: getTuning,
      set: setTuning,
      reset: resetTuning,
      applyPreset: applyTuningPreset,
    },
  };

  window.__qiGame = bridge;

  return () => {
    window.cancelAnimationFrame(rafId);
    if (window.__qiGame === bridge) {
      delete window.__qiGame;
    }
  };
}
