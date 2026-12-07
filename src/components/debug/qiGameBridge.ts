import {
  SPAWNERS_BY_ID,
  applyTuningPreset,
  getTuning,
  resetTuning,
  setTuning,
  type TuningConfig,
  type TuningPresetName,
} from '../../data';
import {
  calculateStageSettleGold,
  createPrng,
  mergeOrSwapCells,
  resolveSpawnerTapCombo,
  tapSpawner,
} from '../../engine';
import { computeBoardHint, useGameStore } from '../../store/useGameStore';
import type { BoardCell, PrngState, StarterId } from '../../types/board';
import type { DebugJumpCategory, DebugJumpTargetId } from '../../types/debug';
import { DEBUG_JUMP_TARGETS, isDebugJumpTargetId } from './debugJumpRegistry';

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
  getJumpTargets: () => Array<{
    id: DebugJumpTargetId;
    label: string;
    category: DebugJumpCategory;
  }>;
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
        case 'jumpSection': {
          const rawTarget =
            typeof payload === 'string'
              ? payload
              : payload && typeof payload === 'object' && 'target' in payload
                ? (payload as { target?: unknown }).target
                : undefined;
          if (typeof rawTarget !== 'string' || !isDebugJumpTargetId(rawTarget)) {
            return {
              ok: false,
              detail: `unknown jump target: ${String(rawTarget)}`,
            };
          }
          const ok = s.debugJumpSection(rawTarget);
          return {
            ok,
            detail: ok ? `jumped to ${rawTarget}` : `failed to jump to ${rawTarget}`,
          };
        }
        default:
          return { ok: false, detail: `unknown action: ${action}` };
      }
    },

    getJumpTargets: () =>
      DEBUG_JUMP_TARGETS.map(({ id, label, category }) => ({ id, label, category })),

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

      // Combo Chain self-tests
      const testBoard: BoardCell[][] = [
        [
          { row: 0, col: 0, terrain: 'NORMAL', obstacle: 'NONE', itemId: 'tea_1', isLocked: false },
          { row: 0, col: 1, terrain: 'NORMAL', obstacle: 'NONE', itemId: 'tea_1', isLocked: false },
        ],
        [
          { row: 1, col: 0, terrain: 'NORMAL', obstacle: 'NONE', itemId: null, isLocked: false },
          { row: 1, col: 1, terrain: 'NORMAL', obstacle: 'NONE', itemId: null, isLocked: false },
        ],
      ];
      const testPrng = createPrng('combo-selftest-seed');
      const mergeTest = mergeOrSwapCells({
        board: testBoard,
        fromRow: 0,
        fromCol: 0,
        toRow: 0,
        toCol: 1,
        prng: testPrng,
        starterId: 'starter_boba_king',
        comboCount: 1,
        jokers: [],
      });
      checks.push({
        name: 'combo_increment_and_score',
        passed:
          mergeTest.success &&
          mergeTest.nextComboCount === 2 &&
          mergeTest.mergeScoreDelta > 0,
        detail: `nextCombo=${mergeTest.nextComboCount}, delta=${mergeTest.mergeScoreDelta}`,
      });

      const resetTap = resolveSpawnerTapCombo({
        currentCombo: 4,
        jokers: [],
        prng: testPrng,
      });
      let preservedAtLeastOnce = false;
      let trialPrng = testPrng;
      for (let i = 0; i < 20; i++) {
        const resTap = resolveSpawnerTapCombo({
          currentCombo: 4,
          jokers: ['joker_abacus_turtle'],
          prng: trialPrng,
        });
        trialPrng = resTap.prng;
        if (resTap.preserved && resTap.nextComboCount === 4) {
          preservedAtLeastOnce = true;
          break;
        }
      }
      checks.push({
        name: 'combo_spawner_tap_reset_and_preserve',
        passed: resetTap.nextComboCount === 0 && !resetTap.preserved && preservedAtLeastOnce,
        detail: `reset=${resetTap.nextComboCount}, preservedTrial=${preservedAtLeastOnce}`,
      });

      const refundOk = mergeOrSwapCells({
        board: testBoard,
        fromRow: 0,
        fromCol: 0,
        toRow: 0,
        toCol: 1,
        prng: testPrng,
        starterId: 'starter_boba_king',
        comboCount: 4,
        jokers: ['joker_ahong_bento'],
        stepRefundsThisStage: 0,
      });
      const refundCapped = mergeOrSwapCells({
        board: testBoard,
        fromRow: 0,
        fromCol: 0,
        toRow: 0,
        toCol: 1,
        prng: testPrng,
        starterId: 'starter_boba_king',
        comboCount: 4,
        jokers: ['joker_ahong_bento'],
        stepRefundsThisStage: 5,
      });
      checks.push({
        name: 'combo_step_refund_cap',
        passed: refundOk.stepRefunded === 1 && refundCapped.stepRefunded === 0,
        detail: `refundOk=${refundOk.stepRefunded}, refundCapped=${refundCapped.stepRefunded}`,
      });

      const jumpIds = DEBUG_JUMP_TARGETS.map((t) => t.id);
      const uniqueJumpIds = new Set(jumpIds);
      const requiredJumpIds: DebugJumpTargetId[] = [
        'shop',
        'endless',
        'gacha',
        'stage_settle_win',
        'fever',
      ];
      const hasAllRequiredJumps = requiredJumpIds.every((id) => uniqueJumpIds.has(id));
      checks.push({
        name: 'debug_jump_registry_valid',
        passed: uniqueJumpIds.size === jumpIds.length && hasAllRequiredJumps,
        detail: `count=${jumpIds.length}, unique=${uniqueJumpIds.size}, hasRequired=${hasAllRequiredJumps}`,
      });

      const feverTapBoard: BoardCell[][] = [
        [
          {
            row: 0,
            col: 0,
            terrain: 'NORMAL',
            obstacle: 'NONE',
            itemId: 'spawner_tea',
            isLocked: false,
            spiritInfused: false,
          },
          {
            row: 0,
            col: 1,
            terrain: 'NORMAL',
            obstacle: 'NONE',
            itemId: null,
            isLocked: false,
            spiritInfused: false,
          },
          {
            row: 0,
            col: 2,
            terrain: 'NORMAL',
            obstacle: 'NONE',
            itemId: 'tea_1',
            isLocked: false,
            spiritInfused: false,
          },
        ],
      ];
      const freeSpawnRes = tapSpawner({
        board: feverTapBoard,
        row: 0,
        col: 0,
        stepsLeft: 0,
        prng: testPrng,
        prdByproductMisses: 0,
        starterId: 'starter_boba_king',
        freeSpawn: true,
      });
      const feverMergeRes = mergeOrSwapCells({
        board: testBoard,
        fromRow: 0,
        fromCol: 0,
        toRow: 0,
        toCol: 1,
        prng: testPrng,
        starterId: 'starter_boba_king',
        comboCount: 3,
        jokers: [],
        feverActive: true,
      });
      checks.push({
        name: 'fever_free_spawn_and_no_self_charge',
        passed:
          freeSpawnRes.success &&
          freeSpawnRes.stepsLeft === 0 &&
          freeSpawnRes.board[0][2].itemId === 'tea_1' &&
          feverMergeRes.feverDelta === 0,
        detail: `ok=${freeSpawnRes.success}, steps=${freeSpawnRes.stepsLeft}, item=${freeSpawnRes.board[0][2].itemId}, feverDelta=${feverMergeRes.feverDelta}`,
      });

      const bonus0 = calculateStageSettleGold({
        currentGold: 0,
        stepsLeft: 0,
        stageScore: 1000,
        targetScore: 1000,
      });
      const bonus1 = calculateStageSettleGold({
        currentGold: 0,
        stepsLeft: 0,
        stageScore: 1250,
        targetScore: 1000,
      });
      const bonusCap = calculateStageSettleGold({
        currentGold: 0,
        stepsLeft: 0,
        stageScore: 3000,
        targetScore: 1000,
      });
      checks.push({
        name: 'stage_settle_over_target_bonus',
        passed:
          bonus0.overTargetBonus === 0 &&
          bonus1.overTargetBonus === 1 &&
          bonusCap.overTargetBonus === 5,
        detail: `b0=${bonus0.overTargetBonus}, b1=${bonus1.overTargetBonus}, bCap=${bonusCap.overTargetBonus}`,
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
