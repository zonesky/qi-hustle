import { useEffect, useMemo, useRef, useState } from 'react';
import { computeBoardHint, useGameStore } from '../../store/useGameStore';
import {
  calculateMergeComboScore,
  canFulfillOrder,
  canMergeItems,
  findCorridorPath,
  findMergeGroupClusters,
  getComboMultiplier,
  getItemRecipeStats,
  getNextComboCount,
} from '../../engine';
import { audioManager } from '../../audio/audioManager';
import {
  DARK_RECIPES_BY_RESULT_ID,
  DAY_COACH_MISSIONS,
  ITEMS_BY_ID,
  JOKERS_BY_ID,
  LAYOUTS_BY_ID,
  OBSTACLE_GUIDE_BY_ID,
  SPAWNERS_BY_ID,
  STARTERS_BY_ID,
  TERRAIN_GUIDE_BY_ID,
  TOPPINGS_BY_ID,
  getAssetEntry,
  getStageForDay,
  getTuning,
  getUnlockedFeaturesForDay,
  shouldRenderRealAsset,
  subscribeTuning,
  type InspectableObstacle,
  type InspectableTerrain,
} from '../../data';
import type { BoardCell, BoardSkinId, GridCoord } from '../../types/board';
import type { CompactLevel } from '../../hooks/useViewportLayout';
import { BoardItemSvg, VoidDecorSvg } from './BoardItemSvg';
import { AssetIcon } from '../common/AssetIcon';
import { InfusedSparkSvg, LineIconSvg, SpiritStoneSvg } from '../common/QiIcons';

function ObstaclePaperEmblem({ obstacle }: { obstacle: string }) {
  if (obstacle === 'ICE') {
    return (
      <svg viewBox="0 0 36 36" className="h-[58%] w-[58%] drop-shadow-[0_2px_1px_rgba(74,53,37,0.35)]" aria-hidden="true">
        <polygon points="18,3 31,10.5 31,25.5 18,33 5,25.5 5,10.5" fill="#D4ECF4" stroke="#4A3525" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M18 7V29M8.5 12.5L27.5 23.5M27.5 12.5L8.5 23.5" stroke="#4A3525" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="18" cy="18" r="3" fill="#FFF8EE" stroke="#4A3525" strokeWidth="1.6" />
      </svg>
    );
  }
  if (obstacle === 'WEB') {
    return (
      <svg viewBox="0 0 36 36" className="h-[64%] w-[64%] drop-shadow-[0_2px_1px_rgba(74,53,37,0.35)]" aria-hidden="true">
        <circle cx="18" cy="18" r="13" fill="#F2E6D5" fillOpacity="0.82" stroke="#4A3525" strokeWidth="2" strokeDasharray="3 2" />
        <path d="M18 5V31M5 18H31M8.8 8.8L27.2 27.2M27.2 8.8L8.8 27.2" stroke="#4A3525" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="18" cy="18" r="5.5" fill="none" stroke="#4A3525" strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" className="h-[60%] w-[60%] drop-shadow-[0_2px_1px_rgba(74,53,37,0.35)]" aria-hidden="true">
      <polygon points="7,26 11,11 21,8 29,16 26,28 12,30" fill="#B89B7C" stroke="#4A3525" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M11 11L18 19L29 16M18 19L15 29" stroke="#4A3525" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function ScorchedPaperEmblem() {
  return (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
      <path
        d="M10 2C12.5 5.5 15 7.5 15 11.5C15 14.8 12.8 17.5 10 17.5C7.2 17.5 5 14.8 5 11.5C5 9 6.5 7.2 7.6 5.8C8 7.5 8.9 8.2 9.5 8.5C9.2 6.2 9.4 4.2 10 2Z"
        fill="#D97A4A"
        stroke="#4A3525"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const BOARD_SKIN_THEMES: Record<
  BoardSkinId,
  {
    outerBg: string;
    lipColor: string;
    matBgClass: string;
    cornerAccentColor: string;
    cellClass: string;
  }
> = {
  skin_boba_king: {
    outerBg: '#B88454',
    lipColor: '#7D522D',
    matBgClass: 'bg-[#CFA579]',
    cornerAccentColor: '#E0B86A',
    cellClass: 'bg-[#BE9363]/85',
  },
  skin_dark_alchemy: {
    outerBg: '#4A5357',
    lipColor: '#2E3438',
    matBgClass: 'bg-[#5A6468]',
    cornerAccentColor: '#5B3E2A',
    cellClass: 'bg-[#383C42]/90',
  },
  skin_thunder_gambler: {
    outerBg: '#6B442A',
    lipColor: '#422818',
    matBgClass: 'bg-[#7E5438]',
    cornerAccentColor: '#C84B31',
    cellClass: 'bg-[#5E3B1E]/90',
  },
  skin_chill_mart: {
    outerBg: '#9DB094',
    lipColor: '#6E8265',
    matBgClass: 'bg-[#B7C7AE]',
    cornerAccentColor: '#F5EEDB',
    cellClass: 'bg-[#A8BA9D]/90',
  },
};

interface DragGhost {
  fromRow: number;
  fromCol: number;
  itemId: string;
  x: number;
  y: number;
}

function TileAssetVisual({
  assetKey,
  path,
  alt,
  approved,
  className,
}: {
  assetKey: string;
  path: string;
  alt: string;
  approved: boolean;
  className: string;
}) {
  const [imgError, setImgError] = useState(false);

  if (approved && !imgError) {
    return (
      <img
        src={path}
        alt={alt}
        draggable={false}
        onError={() => setImgError(true)}
        className={`pointer-events-none select-none object-contain ${className}`}
      />
    );
  }

  return <BoardItemSvg assetKey={assetKey} className={`pointer-events-none ${className}`} />;
}

function isPointInRecycleZone(clientX: number, clientY: number): boolean {
  const recycleEl = document.getElementById('qh-recycle-zone');
  if (!recycleEl) return false;
  const rRect = recycleEl.getBoundingClientRect();
  const pad = 12;
  return (
    clientX >= rRect.left - pad &&
    clientX <= rRect.right + pad &&
    clientY >= rRect.top - pad &&
    clientY <= rRect.bottom + pad
  );
}

function setRecycleDragOver(active: boolean): void {
  const recycleEl = document.getElementById('qh-recycle-zone');
  if (!recycleEl) return;
  if (active) {
    recycleEl.dataset.dragOver = 'true';
  } else {
    delete recycleEl.dataset.dragOver;
  }
}

function findOrderDropTarget(clientX: number, clientY: number): string | null {
  const els = document.querySelectorAll<HTMLElement>('[data-order-drop-id]');
  const pad = 8;
  for (const el of els) {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    if (
      clientX >= rect.left - pad &&
      clientX <= rect.right + pad &&
      clientY >= rect.top - pad &&
      clientY <= rect.bottom + pad
    ) {
      return el.dataset.orderDropId ?? null;
    }
  }
  return null;
}

function resolveGridCellFromPoint(
  clientX: number,
  clientY: number,
  gRect: DOMRect,
  cellSize: number,
  gridGap: number,
  rows: number,
  cols: number
): GridCoord | null {
  const relX = clientX - gRect.left;
  const relY = clientY - gRect.top;
  const edgeTol = cellSize * 0.35;
  if (
    relX < -edgeTol ||
    relX > gRect.width + edgeTol ||
    relY < -edgeTol ||
    relY > gRect.height + edgeTol
  ) {
    return null;
  }
  const step = cellSize + gridGap;
  const clampedX = Math.max(0, Math.min(gRect.width - 1, relX));
  const clampedY = Math.max(0, Math.min(gRect.height - 1, relY));
  const col = Math.max(0, Math.min(cols - 1, Math.round((clampedX - cellSize / 2) / step)));
  const row = Math.max(0, Math.min(rows - 1, Math.round((clampedY - cellSize / 2) / step)));
  return { row, col };
}

export interface GameBoardProps {
  isLandscape?: boolean;
  compactLevel?: CompactLevel;
}

export function GameBoard({ isLandscape = false, compactLevel = 0 }: GameBoardProps) {
  const board = useGameStore((s) => s.board);
  const rows = useGameStore((s) => s.rows);
  const cols = useGameStore((s) => s.cols);
  const day = useGameStore((s) => s.day);
  const starterId = useGameStore((s) => s.starterId);
  const stageScore = useGameStore((s) => s.stageScore);

  const boardSkinId: BoardSkinId = STARTERS_BY_ID[starterId]?.boardSkinId ?? 'skin_boba_king';
  const boardSkinTheme = BOARD_SKIN_THEMES[boardSkinId];
  const boardSkinCellAsset = getAssetEntry(`${boardSkinId}_cell`);
  const lanternOrnament = getAssetEntry('board_ornament_lantern');
  const leafOrnament = getAssetEntry('board_ornament_leaf');
  const hasRealCellTex = shouldRenderRealAsset(boardSkinCellAsset);
  const orders = useGameStore((s) => s.orders);
  const phase = useGameStore((s) => s.phase);
  const inspectedTarget = useGameStore((s) => s.inspectedTarget);
  const recipeLevels = useGameStore((s) => s.recipeLevels);
  const highlightedSpawnerId = useGameStore((s) => s.highlightedSpawnerId);
  const discoveredItemIds = useGameStore((s) => s.discoveredItemIds);
  const hintPair = useGameStore((s) => s.hintPair);
  const lastActionToast = useGameStore((s) => s.lastActionToast);
  const lastScoreBreakdown = useGameStore((s) => s.lastScoreBreakdown);
  const comboCount = useGameStore((s) => s.comboCount);
  const jokers = useGameStore((s) => s.jokers);
  const feverRemainingMs = useGameStore((s) => s.feverRemainingMs);
  const feverFreeSpawnsLeft = useGameStore((s) => s.feverFreeSpawnsLeft);
  const freeMovesLeft = useGameStore((s) => s.freeMovesLeft);
  const lastMergeFx = useGameStore((s) => s.lastMergeFx);
  const coachCompletedDays = useGameStore((s) => s.coachCompletedDays);
  const coachCurrentStep = useGameStore((s) => s.coachCurrentStep);
  const coachDismissedForRun = useGameStore((s) => s.coachDismissedForRun);

  const startDragging = useGameStore((s) => s.startDragging);
  const endDragging = useGameStore((s) => s.endDragging);
  const tapCell = useGameStore((s) => s.tapCell);
  const clearInspection = useGameStore((s) => s.clearInspection);
  const dropItem = useGameStore((s) => s.dropItem);
  const triggerGroupMerge = useGameStore((s) => s.triggerGroupMerge);
  const recycleItem = useGameStore((s) => s.recycleItem);
  const drinkSpecialBrew = useGameStore((s) => s.drinkSpecialBrew);
  const dismissCoach = useGameStore((s) => s.dismissCoach);
  const submitOrder = useGameStore((s) => s.submitOrder);
  const skipScoreAnimation = useGameStore((s) => s.skipScoreAnimation);
  const setDragHoveredOrderId = useGameStore((s) => s.setDragHoveredOrderId);
  const setActionToast = useGameStore((s) => s.setActionToast);
  const setHintPair = useGameStore((s) => s.setHintPair);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const prevBoardItemsRef = useRef<Record<string, string | null>>({});
  const juiceTimersRef = useRef<Map<string, number>>(new Map());
  const [cellSize, setCellSize] = useState(48);
  const [gridGap, setGridGap] = useState(4);
  const [dragGhost, setDragGhost] = useState<DragGhost | null>(null);
  const [hoverCell, setHoverCell] = useState<GridCoord | null>(null);
  const [isOverRecycle, setIsOverRecycle] = useState(false);
  const [juicedCells, setJuicedCells] = useState<Set<string>>(() => new Set());
  const [floatingScore, setFloatingScore] = useState<{
    id: number;
    score: number;
    mult: number;
  } | null>(null);
  const [activeMergeFx, setActiveMergeFx] = useState<typeof lastMergeFx>(null);
  const [boardShake, setBoardShake] = useState(false);
  const [idleHintDelayMs, setIdleHintDelayMs] = useState(() => getTuning().idleHintDelayMs);
  const [groupSelection, setGroupSelection] = useState<{
    mode: '3_TO_1' | '5_TO_2';
    itemId: string;
    candidateKeys: string[];
    selectedCoords: GridCoord[];
  } | null>(null);

  // Clean up all per-cell juice timers on unmount
  useEffect(() => {
    const timers = juiceTimersRef.current;
    return () => {
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  // Detect newly spawned or merged tiles for squash-and-stretch + sparkle burst
  useEffect(() => {
    const prev = prevBoardItemsRef.current;
    const nextMap: Record<string, string | null> = {};
    const changedKeys: string[] = [];

    for (const row of board) {
      for (const cell of row) {
        const key = `${cell.row},${cell.col}`;
        nextMap[key] = cell.itemId ?? null;
        if (cell.itemId && prev[key] !== undefined && prev[key] !== cell.itemId) {
          changedKeys.push(key);
        }
      }
    }
    prevBoardItemsRef.current = nextMap;

    if (changedKeys.length > 0) {
      setJuicedCells((cur) => {
        const next = new Set(cur);
        for (const k of changedKeys) next.add(k);
        return next;
      });
      const timers = juiceTimersRef.current;
      for (const k of changedKeys) {
        const existing = timers.get(k);
        if (existing !== undefined) {
          window.clearTimeout(existing);
        }
        const timerId = window.setTimeout(() => {
          timers.delete(k);
          setJuicedCells((cur) => {
            if (!cur.has(k)) return cur;
            const next = new Set(cur);
            next.delete(k);
            return next;
          });
        }, 440);
        timers.set(k, timerId);
      }
    }
  }, [board]);

  // Floating score popup & micro-shake on order submit / big score
  useEffect(() => {
    if (!lastScoreBreakdown || lastScoreBreakdown.finalScore <= 0) return;
    const totalMult = Number(
      (
        (lastScoreBreakdown.baseMult + lastScoreBreakdown.addedMult) *
        lastScoreBreakdown.productMult
      ).toFixed(2)
    );
    const id = Date.now();
    setFloatingScore({ id, score: lastScoreBreakdown.finalScore, mult: totalMult });
    if (lastScoreBreakdown.finalScore >= 120) {
      setBoardShake(true);
    }
    const tPop = window.setTimeout(() => setFloatingScore((cur) => (cur?.id === id ? null : cur)), 920);
    const tShake = window.setTimeout(() => setBoardShake(false), 240);
    return () => {
      window.clearTimeout(tPop);
      window.clearTimeout(tShake);
    };
  }, [lastScoreBreakdown]);

  // Micro-shake on Fever activation
  const isFeverActive = feverRemainingMs > 0;
  useEffect(() => {
    if (!isFeverActive) return;
    setBoardShake(true);
    const t = window.setTimeout(() => setBoardShake(false), 240);
    return () => window.clearTimeout(t);
  }, [isFeverActive]);

  useEffect(() => {
    return subscribeTuning((next) => {
      setIdleHintDelayMs(next.idleHintDelayMs);
    });
  }, []);

  const pointerStartRef = useRef<{
    row: number;
    col: number;
    itemId: string | null;
    x: number;
    y: number;
    time: number;
    isDragging: boolean;
  } | null>(null);

  // Adaptive ResizeObserver sizing: maximize board cells while preserving frame
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const isDesktop = window.innerWidth >= 1024;
      const isTight = compactLevel >= 1;
      const gap = compactLevel === 2 ? 3 : isTight ? 4 : isDesktop ? 7 : 5;
      const maxCap =
        window.innerWidth >= 1760
          ? 128
          : window.innerWidth >= 1440
            ? 108
            : isLandscape && isDesktop
              ? 88
              : isLandscape
                ? 76
                : 64;
      const availW = Math.max(0, rect.width - (isTight ? 38 : isDesktop ? 56 : 44));
      const availH = Math.max(0, rect.height - (isTight ? 38 : isDesktop ? 56 : 44));
      const w = Math.max(0, availW - Math.max(0, cols - 1) * gap);
      const h = Math.max(0, availH - Math.max(0, rows - 1) * gap);
      const computed = Math.min(
        Math.floor(w / Math.max(1, cols)),
        Math.floor(h / Math.max(1, rows)),
        maxCap
      );
      setCellSize(Math.max(28, computed));
      setGridGap(gap);
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [rows, cols, isLandscape, compactLevel]);

  // 5-second idle merge hint
  useEffect(() => {
    if (phase !== 'IDLE') {
      setHintPair(null);
      return;
    }
    const timer = window.setTimeout(() => {
      const pair = computeBoardHint(board);
      if (pair) setHintPair(pair);
    }, idleHintDelayMs);
    return () => window.clearTimeout(timer);
  }, [board, phase, setHintPair, idleHintDelayMs]);

  const stage = getStageForDay(day);
  const layout = stage ? LAYOUTS_BY_ID[stage.layoutId] : undefined;

  const inspectedMovableSource = useMemo(() => {
    if (phase !== 'IDLE' || !inspectedTarget?.itemId) return null;
    const cell = board[inspectedTarget.row]?.[inspectedTarget.col];
    if (!cell || cell.terrain === 'VOID' || cell.isLocked || cell.obstacle !== 'NONE') {
      return null;
    }
    if (!cell.itemId || SPAWNERS_BY_ID[cell.itemId]) return null;
    return { row: cell.row, col: cell.col, itemId: cell.itemId };
  }, [board, inspectedTarget, phase]);

  const tapReachableTargets = useMemo(() => {
    const mergeKeys = new Set<string>();
    const moveKeys = new Set<string>();
    if (!inspectedMovableSource) return { mergeKeys, moveKeys };
    const from: GridCoord = {
      row: inspectedMovableSource.row,
      col: inspectedMovableSource.col,
    };

    for (let r = 0; r < board.length; r++) {
      for (let c = 0; c < (board[r]?.length ?? 0); c++) {
        if (r === from.row && c === from.col) continue;
        const cell = board[r][c];
        if (cell.terrain === 'VOID' || cell.obstacle !== 'NONE' || cell.isLocked) {
          continue;
        }
        const key = `${r},${c}`;
        if (!cell.itemId) {
          if (findCorridorPath(board, from, { row: r, col: c }) !== null) {
            moveKeys.add(key);
          }
          continue;
        }
        if (SPAWNERS_BY_ID[cell.itemId]) continue;

        if (
          canMergeItems(inspectedMovableSource.itemId, cell.itemId).canMerge &&
          findCorridorPath(board, from, { row: r, col: c }) !== null
        ) {
          mergeKeys.add(key);
          continue;
        }

        const isAdjacent = Math.abs(from.row - r) + Math.abs(from.col - c) === 1;
        if (isAdjacent) {
          moveKeys.add(key);
        }
      }
    }
    return { mergeKeys, moveKeys };
  }, [board, inspectedMovableSource]);

  const handleCellPointerDown = (cell: BoardCell, e: React.PointerEvent) => {
    if (cell.terrain === 'VOID') return;

    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (phase === 'RESOLVING_MERGE') {
      e.preventDefault();
      skipScoreAnimation();
      return;
    }

    if (phase !== 'IDLE') {
      clearInspection();
      return;
    }

    if (groupSelection) {
      e.preventDefault();
      const tapKey = `${cell.row},${cell.col}`;
      if (!groupSelection.candidateKeys.includes(tapKey)) {
        setGroupSelection(null);
        return;
      }
      const targetCount = groupSelection.mode === '5_TO_2' ? 5 : 3;
      const existingIdx = groupSelection.selectedCoords.findIndex(
        (c) => c.row === cell.row && c.col === cell.col
      );
      if (existingIdx >= 0) {
        setGroupSelection({
          ...groupSelection,
          selectedCoords: groupSelection.selectedCoords.filter((_, i) => i !== existingIdx),
        });
      } else if (groupSelection.selectedCoords.length < targetCount) {
        setGroupSelection({
          ...groupSelection,
          selectedCoords: [...groupSelection.selectedCoords, { row: cell.row, col: cell.col }],
        });
      }
      return;
    }

    const tapKey = `${cell.row},${cell.col}`;
    const isTapMoveTarget =
      Boolean(inspectedMovableSource) &&
      (tapReachableTargets.mergeKeys.has(tapKey) || tapReachableTargets.moveKeys.has(tapKey));

    const isInspectableEmpty =
      !cell.itemId &&
      (cell.obstacle !== 'NONE' ||
        cell.terrain === 'SPIRIT_VEIN' ||
        cell.terrain === 'SCORCHED' ||
        cell.terrain === 'TOXIC_MIST');

    if (!cell.itemId && !isInspectableEmpty && !isTapMoveTarget) {
      clearInspection();
      return;
    }

    const isSpawner = Boolean(cell.itemId && SPAWNERS_BY_ID[cell.itemId]);
    if (cell.itemId && cell.isLocked && !isSpawner) {
      return;
    }

    // Prevent native browser image/text drag from showing a "🚫" cursor
    e.preventDefault();

    pointerStartRef.current = {
      row: cell.row,
      col: cell.col,
      itemId: cell.itemId,
      x: e.clientX,
      y: e.clientY,
      time: performance.now(),
      isDragging: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleCellPointerMove = (e: React.PointerEvent) => {
    const start = pointerStartRef.current;
    if (!start) return;
    if (!start.itemId || SPAWNERS_BY_ID[start.itemId]) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const dist = Math.hypot(dx, dy);
    const { dragThresholdPx } = getTuning();
    const effectiveDragThreshold = Math.min(
      dragThresholdPx,
      Math.max(4, Math.floor(cellSize * 0.16))
    );

    if (!start.isDragging && dist >= effectiveDragThreshold) {
      start.isDragging = true;
      startDragging(start.row, start.col);
    }

    if (start.isDragging) {
      setDragGhost({
        fromRow: start.row,
        fromCol: start.col,
        itemId: start.itemId,
        x: e.clientX,
        y: e.clientY,
      });

      const overRecycle = isPointInRecycleZone(e.clientX, e.clientY);
      setIsOverRecycle(overRecycle);
      setRecycleDragOver(overRecycle);

      if (overRecycle) {
        setDragHoveredOrderId(null);
        setHoverCell(null);
      } else {
        const hoveredOrderId = findOrderDropTarget(e.clientX, e.clientY);
        setDragHoveredOrderId(hoveredOrderId);
        if (hoveredOrderId) {
          setHoverCell(null);
        } else if (gridRef.current) {
          const gRect = gridRef.current.getBoundingClientRect();
          setHoverCell(
            resolveGridCellFromPoint(
              e.clientX,
              e.clientY,
              gRect,
              cellSize,
              gridGap,
              rows,
              cols
            )
          );
        }
      }
    }
  };

  const handleCellPointerCancel = () => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    setDragGhost(null);
    setHoverCell(null);
    setIsOverRecycle(false);
    setRecycleDragOver(false);
    setDragHoveredOrderId(null);
    if (start?.isDragging) {
      dropItem(start.row, start.col, start.row, start.col);
    }
  };

  const handleCellPointerUp = (e: React.PointerEvent) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const dist = Math.hypot(dx, dy);
    const { dragThresholdPx } = getTuning();
    const effectiveDragThreshold = Math.min(
      dragThresholdPx,
      Math.max(4, Math.floor(cellSize * 0.16))
    );

    if (!start.isDragging) {
      setDragGhost(null);
      setHoverCell(null);
      setIsOverRecycle(false);
      setRecycleDragOver(false);
      if (dist < effectiveDragThreshold) {
        const tapKey = `${start.row},${start.col}`;
        const isDifferentCell =
          inspectedMovableSource &&
          (inspectedMovableSource.row !== start.row || inspectedMovableSource.col !== start.col);
        const tappedIsSpawner = Boolean(start.itemId && SPAWNERS_BY_ID[start.itemId]);

        if (
          isDifferentCell &&
          !tappedIsSpawner &&
          (tapReachableTargets.mergeKeys.has(tapKey) || tapReachableTargets.moveKeys.has(tapKey))
        ) {
          dropItem(inspectedMovableSource.row, inspectedMovableSource.col, start.row, start.col);
          clearInspection();
          return;
        }
        tapCell(start.row, start.col);
      }
      return;
    }

    setDragGhost(null);
    setHoverCell(null);
    setIsOverRecycle(false);
    setRecycleDragOver(false);
    setDragHoveredOrderId(null);

    // Check drop on integrated Recycle Drop-Zone (#qh-recycle-zone) first
    if (isPointInRecycleZone(e.clientX, e.clientY)) {
      recycleItem(start.row, start.col);
      return;
    }

    // Check drop on Order Cards ([data-order-drop-id])
    const targetOrderId = findOrderDropTarget(e.clientX, e.clientY);
    if (targetOrderId) {
      const targetOrder = orders.find((o) => o.id === targetOrderId);
      if (!targetOrder || !start.itemId || !targetOrder.requirements.some((r) => r.itemId === start.itemId)) {
        endDragging();
        setActionToast('這張訂單不需要這項餐點！');
        return;
      }
      const check = canFulfillOrder(board, targetOrder, { row: start.row, col: start.col });
      if (check.canFulfill) {
        audioManager.playSfx('sfx_coin_cascade');
        submitOrder(targetOrder.id, { row: start.row, col: start.col });
        return;
      }
      const boardCounts: Record<string, number> = {};
      for (const row of board) {
        for (const cell of row) {
          if (cell.terrain !== 'VOID' && cell.obstacle === 'NONE' && !cell.isLocked && cell.itemId) {
            boardCounts[cell.itemId] = (boardCounts[cell.itemId] ?? 0) + 1;
          }
        }
      }
      const missingParts = targetOrder.requirements
        .map((req) => {
          const lack = req.count - (boardCounts[req.itemId] ?? 0);
          if (lack <= 0) return null;
          const label = ITEMS_BY_ID[req.itemId]?.shortLabel ?? req.itemId;
          return `${label}×${lack}`;
        })
        .filter((x): x is string => x !== null);
      endDragging();
      setActionToast(
        missingParts.length > 0
          ? `還缺 ${missingParts.join('、')} 才能交單！`
          : '訂單需求尚未湊齊！'
      );
      return;
    }

    // Hit-test target cell in grid using exact gridGap + nearest-cell snap tolerance
    if (gridRef.current) {
      const gRect = gridRef.current.getBoundingClientRect();
      const target = resolveGridCellFromPoint(
        e.clientX,
        e.clientY,
        gRect,
        cellSize,
        gridGap,
        rows,
        cols
      );
      if (target) {
        dropItem(start.row, start.col, target.row, target.col);
        return;
      }
    }

    dropItem(start.row, start.col, start.row, start.col);
  };

  const dayFeatures = useMemo(() => getUnlockedFeaturesForDay(day), [day]);
  const canGroupMerge = dayFeatures.includes('group_merge_3_5');
  const canSpecialBrewSkill = dayFeatures.includes('special_brew_skills');

  const inspectedSpecialRecipe =
    inspectedTarget && inspectedTarget.itemId && canSpecialBrewSkill
      ? DARK_RECIPES_BY_RESULT_ID[inspectedTarget.itemId] ?? null
      : null;

  useEffect(() => {
    setGroupSelection(null);
  }, [board, phase, canGroupMerge]);

  const mergeGroupMap = useMemo(() => {
    const map = new Map<
      string,
      {
        isFive: boolean;
        isAnchor: boolean;
        canChooseFive: boolean;
        willConsume: boolean;
        itemId: string;
        candidateKeys: string[];
        consumedCells3: GridCoord[];
        consumedCells5: GridCoord[];
      }
    >();
    if (!canGroupMerge) return map;
    const clusters = findMergeGroupClusters(board);
    for (const cluster of clusters) {
      const anchorKey = `${cluster.anchor.row},${cluster.anchor.col}`;
      const isFive = cluster.groupKind === '5_TO_2' && cluster.size >= 5;
      const consumedList = isFive ? cluster.consumedCells5 : cluster.consumedCells3;
      const consumedSet = new Set(consumedList.map((c) => `${c.row},${c.col}`));
      const candidateKeys = cluster.cells.map((c) => `${c.row},${c.col}`);
      for (const coord of cluster.cells) {
        const key = `${coord.row},${coord.col}`;
        const isAnchor = key === anchorKey;
        const willConsume = consumedSet.has(key);
        if (!willConsume && !isAnchor) continue;
        map.set(key, {
          isFive,
          isAnchor,
          canChooseFive: cluster.size >= 5,
          willConsume,
          itemId: cluster.itemId,
          candidateKeys,
          consumedCells3: cluster.consumedCells3,
          consumedCells5: cluster.consumedCells5,
        });
      }
    }
    return map;
  }, [board, canGroupMerge]);

  const inspectedCell = inspectedTarget
    ? board[inspectedTarget.row]?.[inspectedTarget.col] ?? null
    : null;
  const inspectedDef =
    inspectedTarget && inspectedTarget.itemId ? ITEMS_BY_ID[inspectedTarget.itemId] : null;
  const inspectedObstacleGuide =
    inspectedTarget && !inspectedTarget.itemId && inspectedTarget.obstacle && inspectedTarget.obstacle !== 'NONE'
      ? OBSTACLE_GUIDE_BY_ID[inspectedTarget.obstacle as InspectableObstacle] ?? null
      : null;
  const inspectedTerrainGuide =
    inspectedTarget &&
    !inspectedTarget.itemId &&
    (inspectedTarget.terrain === 'SPIRIT_VEIN' ||
      inspectedTarget.terrain === 'SCORCHED' ||
      inspectedTarget.terrain === 'TOXIC_MIST')
      ? TERRAIN_GUIDE_BY_ID[inspectedTarget.terrain as InspectableTerrain] ?? null
      : null;
  const inspectedEmptyGuide = inspectedObstacleGuide ?? inspectedTerrainGuide;
  const inspectedNextDef =
    inspectedDef?.nextLevelId ? ITEMS_BY_ID[inspectedDef.nextLevelId] : null;
  const inspectedStats = inspectedDef ? getItemRecipeStats(inspectedDef, recipeLevels) : null;
  const discoveredSet = new Set(discoveredItemIds);
  const ghostItem = dragGhost ? ITEMS_BY_ID[dragGhost.itemId] : null;
  const ghostAsset = ghostItem ? getAssetEntry(ghostItem.assetKey) : null;

  const dragPreview = useMemo(() => {
    if (!dragGhost || !hoverCell) return null;
    if (hoverCell.row === dragGhost.fromRow && hoverCell.col === dragGhost.fromCol) {
      return null;
    }
    const fromCell = board[dragGhost.fromRow]?.[dragGhost.fromCol];
    const targetCell = board[hoverCell.row]?.[hoverCell.col];
    if (!fromCell || !targetCell || targetCell.terrain === 'VOID') {
      return null;
    }

    const path = findCorridorPath(
      board,
      { row: dragGhost.fromRow, col: dragGhost.fromCol },
      hoverCell
    );
    if (!path) {
      return { canDrop: false, blocked: true, isMerge: false, touchesVein: false, path: null };
    }

    if (!targetCell.itemId) {
      return { canDrop: true, blocked: false, isMerge: false, touchesVein: false, path };
    }

    const mergeCheck = canMergeItems(dragGhost.itemId, targetCell.itemId);
    if (mergeCheck.canMerge) {
      const touchesVein =
        Boolean(fromCell.spiritInfused) ||
        Boolean(targetCell.spiritInfused) ||
        targetCell.terrain === 'SPIRIT_VEIN';
      return { canDrop: true, blocked: false, isMerge: true, touchesVein, path };
    }

    const isAdjacent =
      Math.abs(dragGhost.fromRow - hoverCell.row) +
        Math.abs(dragGhost.fromCol - hoverCell.col) ===
      1;
    if (isAdjacent && !targetCell.isLocked && targetCell.obstacle === 'NONE') {
      return { canDrop: true, blocked: false, isMerge: false, touchesVein: false, path };
    }

    return { canDrop: false, blocked: true, isMerge: false, touchesVein: false, path: null };
  }, [board, dragGhost, hoverCell]);

  useEffect(() => {
    if (!lastMergeFx) return;
    setActiveMergeFx(lastMergeFx);
    const timer = window.setTimeout(() => {
      setActiveMergeFx((cur) => (cur?.id === lastMergeFx.id ? null : cur));
    }, 950);
    return () => window.clearTimeout(timer);
  }, [lastMergeFx]);

  const currentComboMult = useMemo(
    () => getComboMultiplier(comboCount, jokers),
    [comboCount, jokers]
  );

  const preserveChancePct = useMemo(() => {
    let missProb = 1.0;
    let hasRule = false;
    for (const jId of jokers) {
      const rule = JOKERS_BY_ID[jId]?.comboRule;
      if (rule?.kind === 'combo_preserve_on_tap') {
        hasRule = true;
        missProb *= 1 - Math.max(0, Math.min(1, rule.chance));
      }
    }
    return hasRule ? Math.round((1 - missProb) * 100) : 0;
  }, [jokers]);

  const reachableMergeData = useMemo(() => {
    const keys = new Set<string>();
    const previews = new Map<string, { score: number; comboMult: number }>();
    if (!dragGhost) return { keys, previews };
    const from: GridCoord = { row: dragGhost.fromRow, col: dragGhost.fromCol };
    const fromCell = board[from.row]?.[from.col];
    const nextCombo = getNextComboCount(comboCount, jokers);
    const feverActive = feverRemainingMs > 0;
    for (let r = 0; r < board.length; r++) {
      for (let c = 0; c < (board[r]?.length ?? 0); c++) {
        if (r === from.row && c === from.col) continue;
        const cell = board[r][c];
        if (
          cell.terrain === 'VOID' ||
          cell.obstacle !== 'NONE' ||
          cell.isLocked ||
          !cell.itemId
        ) {
          continue;
        }
        const mergeCheck = canMergeItems(dragGhost.itemId, cell.itemId);
        if (
          mergeCheck.canMerge &&
          mergeCheck.resultItemId &&
          findCorridorPath(board, from, { row: r, col: c }) !== null
        ) {
          const key = `${r},${c}`;
          keys.add(key);
          const infused = Boolean(
            fromCell?.spiritInfused || cell.spiritInfused || cell.terrain === 'SPIRIT_VEIN'
          );
          previews.set(
            key,
            calculateMergeComboScore({
              resultItemId: mergeCheck.resultItemId,
              comboCount: nextCombo,
              spiritInfused: infused,
              feverActive,
              jokers,
            })
          );
        }
      }
    }
    return { keys, previews };
  }, [board, dragGhost, comboCount, jokers, feverRemainingMs]);
  const reachableMergeKeys = reachableMergeData.keys;
  const reachableMergePreviews = reachableMergeData.previews;

  const day1CoachStep = useMemo(() => {
    if (day !== 1 || stageScore > 0 || phase !== 'IDLE') return null;
    const itemCounts = new Map<string, number>();
    for (const row of board) {
      for (const cell of row) {
        if (cell.itemId && !SPAWNERS_BY_ID[cell.itemId] && !cell.isLocked) {
          itemCounts.set(cell.itemId, (itemCounts.get(cell.itemId) ?? 0) + 1);
        }
      }
    }
    const anyOrderReady = orders.some((order) => {
      const counts = new Map(itemCounts);
      return order.requirements.every((req) => {
        const have = counts.get(req.itemId) ?? 0;
        if (have < req.count) return false;
        counts.set(req.itemId, have - req.count);
        return true;
      });
    });
    if (anyOrderReady) return 'deliver' as const;
    if (computeBoardHint(board)) return 'merge' as const;
    return 'spawn' as const;
  }, [day, stageScore, phase, board, orders]);

  const activeCoachMission = useMemo(() => {
    const isBoardPlayPhase =
      phase === 'IDLE' ||
      phase === 'DRAGGING' ||
      phase === 'RESOLVING_MERGE' ||
      phase === 'ENV_TICK' ||
      phase === 'FEVER_ACTIVE';
    if (!isBoardPlayPhase || coachDismissedForRun || coachCompletedDays.includes(day)) {
      return null;
    }
    const mission = DAY_COACH_MISSIONS[day];
    if (!mission || coachCurrentStep >= mission.steps.length) return null;
    const step = mission.steps[coachCurrentStep];
    if (!step) return null;
    return {
      day,
      stepNumber: coachCurrentStep + 1,
      totalSteps: mission.steps.length,
      prompt: step.prompt,
    };
  }, [phase, coachDismissedForRun, coachCompletedDays, day, coachCurrentStep]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col items-center justify-start gap-1.5 overflow-hidden lg:gap-2">
      {/* 單一固定高度狀態提示 ＋ 連擊整合條（或群組選格確認列） */}
      <div
        className={`flex h-8 w-full shrink-0 items-center justify-between gap-2 rounded-xl border-2 border-[#4A3525] px-2.5 shadow-[0_2px_0_#C8AD8D,0_4px_0_#4A3525] lg:h-9 lg:px-3 ${
          groupSelection
            ? 'bg-[#FFF3C4]'
            : lastActionToast && !inspectedTarget
              ? 'bg-[#FFF3C4]'
              : 'bg-[#FFF9EE]'
        }`}
      >
        <div className="min-w-0 flex-1">
          {groupSelection ? (
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-xs font-black text-[#4A3525] tabular-nums lg:text-sm">
                {groupSelection.mode === '5_TO_2' ? '✨ 5合2' : '✨ 3合1'}{' '}
                {groupSelection.selectedCoords.length}/
                {groupSelection.mode === '5_TO_2' ? 5 : 3}（★產出，點格改選）
              </span>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={
                    groupSelection.selectedCoords.length !==
                    (groupSelection.mode === '5_TO_2' ? 5 : 3)
                  }
                  onClick={() => {
                    const first = groupSelection.selectedCoords[0];
                    if (!first) return;
                    triggerGroupMerge(
                      first.row,
                      first.col,
                      groupSelection.mode,
                      groupSelection.selectedCoords
                    );
                    setGroupSelection(null);
                  }}
                  className="qh-sticker-press cursor-pointer rounded-md border border-[#4A3525] bg-[#2F6B3D] px-2 py-0.5 text-xs font-black leading-none text-[#FFF8EE] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  確認合成
                </button>
                <button
                  type="button"
                  onClick={() => setGroupSelection(null)}
                  className="qh-sticker-press cursor-pointer rounded-md border border-[#4A3525] bg-[#FFF8EE] px-2 py-0.5 text-xs font-black leading-none text-[#6E4726]"
                >
                  取消
                </button>
              </div>
            </div>
          ) : inspectedDef && inspectedStats && inspectedTarget ? (
            <div className="qh-type-hud-md flex min-w-0 items-center gap-1.5 truncate">
              <BoardItemSvg assetKey={inspectedDef.assetKey} className="h-5 w-5 shrink-0" />
              <span className="font-black text-[#4A3525]">
                {inspectedDef.name} (Lv.{inspectedDef.level})
              </span>
              <span className="inline-flex min-w-0 items-center gap-1 truncate font-bold text-[#8C5E35]">
                <LineIconSvg line={inspectedDef.line} className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {inspectedDef.line === 'tea'
                    ? '靈茶線'
                    : inspectedDef.line === 'alchemy'
                      ? '煉丹線'
                      : '黑暗線'}
                </span>
                <span>·</span>
                <SpiritStoneSvg className="h-3.5 w-3.5 shrink-0" />
                <span className="text-[#2F6B3D] tabular-nums">
                  {inspectedStats.score} 靈石
                </span>
                {inspectedDef.line !== 'dark_cuisine' &&
                  (inspectedNextDef ? (
                    <span className="inline-flex items-center gap-1">
                      <span>→ 下階:</span>
                      {discoveredSet.has(inspectedNextDef.id) ? (
                        <>
                          <BoardItemSvg
                            assetKey={inspectedNextDef.assetKey}
                            className="h-4 w-4 shrink-0"
                          />
                          <span>{inspectedNextDef.shortLabel}</span>
                        </>
                      ) : (
                        <>
                          <AssetIcon assetKey="ui_mystery_q" className="h-3.5 w-3.5 shrink-0 object-contain" />
                          <span>???</span>
                        </>
                      )}
                    </span>
                  ) : (
                    <span>· 已滿階</span>
                  ))}
                {inspectedCell?.spiritInfused && (
                  <span className="inline-flex items-center gap-0.5 text-[#B83A2A]">
                    <span>·</span>
                    <InfusedSparkSvg className="h-3.5 w-3.5 shrink-0" />
                    <span>聚靈充能（交單 ×1.5）</span>
                  </span>
                )}
                {inspectedCell?.toppings && inspectedCell.toppings.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-[#6E4726]">
                    <span>·</span>
                    {inspectedCell.toppings.map((tId) => (
                      <span key={tId}>
                        {TOPPINGS_BY_ID[tId]?.emoji}
                        {TOPPINGS_BY_ID[tId]?.name}
                      </span>
                    ))}
                  </span>
                )}
                {inspectedSpecialRecipe && (
                  <span className="inline-flex items-center gap-1 text-[#5B2A86]">
                    <span>· 技能：{inspectedSpecialRecipe.skillDescription}</span>
                  </span>
                )}
              </span>
            </div>
          ) : inspectedEmptyGuide && inspectedTarget ? (
            <div className="qh-type-hud-md flex min-w-0 items-center gap-1.5 truncate">
              <span className="shrink-0">{inspectedEmptyGuide.icon}</span>
              <span className="font-black text-[#4A3525]">
                {inspectedEmptyGuide.title}
              </span>
              <span className="truncate font-bold text-[#8C5E35]">
                · {inspectedEmptyGuide.description}
              </span>
            </div>
          ) : lastActionToast ? (
            <p className="qh-type-hud-md truncate font-black text-[#4A3525]">
              {lastActionToast}
            </p>
          ) : day1CoachStep ? (
            <div className="qh-type-hud-md flex min-w-0 items-center gap-1.5 text-[#4A3525]">
              <span className="h-2 w-2 shrink-0 rounded-full border border-[#4A3525] bg-[#F4B942]" />
              <span className="truncate font-black">
                {day1CoachStep === 'spawn'
                  ? '第1步：點茶壺／丹爐出料（-1步）'
                  : day1CoachStep === 'merge'
                    ? '第2步：拖曳相同材料合成升級（0步）'
                    : '第3步：點上方「出餐!」賺取今日業績'}
              </span>
            </div>
          ) : (
            <p className="qh-type-hud-md truncate font-bold text-[#6E4726]">
              經空格通道合成 · 相鄰互換 · 聚靈脈×1.5
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {inspectedDef && inspectedStats && inspectedTarget ? (
            <>
              {inspectedSpecialRecipe && (
                <button
                  type="button"
                  onClick={() => drinkSpecialBrew(inspectedTarget.row, inspectedTarget.col)}
                  title={inspectedSpecialRecipe.skillDescription}
                  className="qh-sticker-press qh-type-tag inline-flex min-h-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#4A3525] bg-[#6C4675] px-2 py-0.5 leading-none text-[#FFF8EE] lg:px-3 lg:py-1"
                >
                  🍹 喝掉發動技能
                </button>
              )}
              <button
                type="button"
                onClick={() => recycleItem(inspectedTarget.row, inspectedTarget.col)}
                className="qh-sticker-press qh-type-tag inline-flex min-h-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#4A3525] bg-[#E85D4A] px-2 py-0.5 leading-none text-[#FFF8EE] lg:px-3 lg:py-1"
              >
                回收 +1金
              </button>
            </>
          ) : inspectedEmptyGuide && inspectedTarget ? (
            <button
              type="button"
              onClick={clearInspection}
              className="qh-sticker-press qh-type-tag inline-flex min-h-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#4A3525] bg-[#F5E6D3] px-2 py-0.5 leading-none text-[#4A3525] lg:px-2.5 lg:py-1"
            >
              ✕
            </button>
          ) : (
            <>
              <span className="qh-type-tag inline-flex items-center gap-1 rounded-full border border-[#4A3525] bg-[#FFF8EE] px-2 py-0.5 font-black leading-none text-[#4A3525] tabular-nums">
                整理 {freeMovesLeft}/3
              </span>
              {isFeverActive && feverFreeSpawnsLeft > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#4A3525] bg-[#E85D4A] px-2 py-0.5 text-xs font-black leading-none text-[#FFF8EE] tabular-nums">
                  免步剩 {feverFreeSpawnsLeft} 次
                </span>
              ) : comboCount >= 1 ? (
                <div
                  key={comboCount}
                  className="animate-tile-squash inline-flex items-center gap-1 rounded-full border border-[#4A3525] bg-[#FFF3C4] px-2 py-0.5 text-xs font-black text-[#4A3525] tabular-nums"
                >
                  <span className="inline-flex items-center gap-1 leading-none">
                    <ScorchedPaperEmblem />
                    <span>{comboCount}連</span>
                  </span>
                  <span className="rounded-full bg-[#E85D4A] px-1.5 py-0.5 text-xs font-black leading-none text-[#FFF8EE]">
                    ×{currentComboMult.toFixed(1)}
                  </span>
                </div>
              ) : layout?.name ? (
                <span className="qh-tag qh-type-tag hidden rounded-md border border-[#4A3525] bg-[#FFF3C4]/90 text-[#4A3525] sm:inline-flex">
                  {layout.name}
                </span>
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* 非阻斷式波波實戰小教練條 */}
      {activeCoachMission && (
        <div className="flex w-full shrink-0 items-center justify-between gap-2 rounded-xl border-2 border-[#4A3525] bg-[#FFF3C4] px-2.5 py-1 text-xs font-black text-[#4A3525] shadow-[0_2px_0_#4A3525] lg:px-3">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="shrink-0 rounded-md border border-[#4A3525] bg-[#F4B942] px-1.5 py-0.5 leading-none tabular-nums">
              Day {activeCoachMission.day} 教學 ({activeCoachMission.stepNumber}/{activeCoachMission.totalSteps})
            </span>
            <span className="truncate font-bold">{activeCoachMission.prompt}</span>
          </div>
          <button
            type="button"
            onClick={dismissCoach}
            className="qh-sticker-press shrink-0 cursor-pointer rounded-md border border-[#4A3525] bg-[#FFF8EE] px-2 py-0.5 text-xs font-black leading-none text-[#6E4726]"
          >
            跳過
          </button>
        </div>
      )}

      {/* 高解析三層立體紙雕木盤面（外木框 → 斜角鑲邊 → 刀模凹槽內襯） */}
      <div
        ref={containerRef}
        className="qh-board-surface relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden"
      >
        {floatingScore && (
          <div
            key={floatingScore.id}
            aria-hidden="true"
            className="animate-float-score pointer-events-none absolute top-4 left-1/2 z-40 flex items-center gap-1.5 whitespace-nowrap"
          >
            <span className="qh-game-num-gold font-mono text-2xl font-black tabular-nums lg:text-3xl">
              +{floatingScore.score}
            </span>
            <span className="qh-game-num rounded-full border-2 border-[#4A3525] bg-[#E85D4A] px-2 py-0.5 font-mono text-xs font-black tabular-nums">
              ×{floatingScore.mult}
            </span>
          </div>
        )}

        <div
          style={{
            backgroundColor: boardSkinTheme.outerBg,
            boxShadow: `inset 0 2px 0 rgba(255,248,238,0.5), 0 5px 0 ${boardSkinTheme.lipColor}, 0 7px 0 #4A3525, 0 12px 18px rgba(74,53,37,0.32)`,
          }}
          className={`relative rounded-xl border-2 border-[#4A3525] p-[10px] lg:p-[13px] ${
            boardShake ? 'animate-micro-shake' : ''
          }`}
        >
          {/* 四角高解析向量斜角木框鑲片 */}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
          >
            <polygon points="2,2 14,2 2,14" fill={boardSkinTheme.cornerAccentColor} stroke="#4A3525" strokeWidth="0.9" />
            <polygon points="98,2 86,2 98,14" fill={boardSkinTheme.cornerAccentColor} stroke="#4A3525" strokeWidth="0.9" />
            <polygon points="2,98 14,98 2,86" fill={boardSkinTheme.cornerAccentColor} stroke="#4A3525" strokeWidth="0.9" />
            <polygon points="98,98 86,98 98,86" fill={boardSkinTheme.cornerAccentColor} stroke="#4A3525" strokeWidth="0.9" />
          </svg>

          {/* 四角立體紙雕掛件（紅燈籠 ＋ 茶葉，疊於木框最上層） */}
          {shouldRenderRealAsset(lanternOrnament) && (
            <>
              <img
                src={lanternOrnament.path}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="qh-papercraft-standee-lg pointer-events-none absolute -top-2 -left-2 z-20 h-9 w-9 object-contain lg:h-12 lg:w-12"
              />
              <img
                src={lanternOrnament.path}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="qh-papercraft-standee-lg pointer-events-none absolute -top-2 -right-2 z-20 h-9 w-9 object-contain lg:h-12 lg:w-12"
              />
            </>
          )}
          {shouldRenderRealAsset(leafOrnament) && (
            <>
              <img
                src={leafOrnament.path}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="qh-papercraft-standee-lg pointer-events-none absolute -bottom-1.5 -left-1.5 z-20 h-8 w-8 object-contain lg:h-10 lg:w-10"
              />
              <img
                src={leafOrnament.path}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="qh-papercraft-standee-lg pointer-events-none absolute -right-1.5 -bottom-1.5 z-20 h-8 w-8 -scale-x-100 object-contain lg:h-10 lg:w-10"
              />
            </>
          )}

          {/* 內嵌刀模卡紙盤面底板 */}
          <div
            className={`relative rounded-lg border-2 border-[#4A3525] p-1.5 shadow-[inset_0_4px_8px_rgba(74,53,37,0.36)] lg:p-2 ${boardSkinTheme.matBgClass}`}
          >
            <div>
              <div
                ref={gridRef}
              data-cell-size={cellSize}
              onDragStart={(e) => e.preventDefault()}
              className="relative grid select-none touch-none"
              style={{
                gap: `${gridGap}px`,
                gridTemplateColumns: `repeat(${cols}, ${cellSize}px)`,
                gridTemplateRows: `repeat(${rows}, ${cellSize}px)`,
              }}
            >
              {board.map((rowArr) =>
                rowArr.map((cell) => {
                  if (cell.terrain === 'VOID') {
                    const decor = layout?.voidDecorations?.find(
                      (d) => d.row === cell.row && d.col === cell.col
                    );
                    return (
                      <div
                        key={`${cell.row}-${cell.col}`}
                        style={{ width: cellSize, height: cellSize }}
                        className="flex items-center justify-center rounded-lg border-2 border-dashed border-[#4A3525]/25 bg-transparent select-none"
                      >
                        {decor ? <VoidDecorSvg propAssetId={decor.propAssetId} /> : null}
                      </div>
                    );
                  }

                  const spawner = cell.itemId ? SPAWNERS_BY_ID[cell.itemId] : null;
                  const item = cell.itemId ? ITEMS_BY_ID[cell.itemId] : null;
                  const assetKey = spawner?.assetKey ?? item?.assetKey;
                  const asset = assetKey ? getAssetEntry(assetKey) : null;

                  const isBeingDragged =
                    dragGhost?.fromRow === cell.row && dragGhost?.fromCol === cell.col;
                  const isHinted = hintPair?.some(
                    (h) => h.row === cell.row && h.col === cell.col
                  );
                  const isHighlightedSpawner =
                    Boolean(spawner) &&
                    (highlightedSpawnerId === spawner?.id || day1CoachStep === 'spawn');
                  const isHoveredTarget =
                    hoverCell?.row === cell.row && hoverCell?.col === cell.col;
                  const isBlockedHover = Boolean(isHoveredTarget && dragPreview?.blocked);
                  const cellKey = `${cell.row},${cell.col}`;
                  const isReachableMergeTarget =
                    reachableMergeKeys.has(cellKey) || tapReachableTargets.mergeKeys.has(cellKey);
                  const isTapMoveTarget = tapReachableTargets.moveKeys.has(cellKey);
                  const isTapSelectedSource =
                    inspectedMovableSource?.row === cell.row &&
                    inspectedMovableSource?.col === cell.col;
                  const terrainCooldown =
                    cell.terrain !== 'NORMAL' ? (cell.terrainCooldown ?? 0) : 0;
                  const mergeGroupInfo = mergeGroupMap.get(cellKey);
                  const isInGroupSelection = Boolean(groupSelection);
                  const selectionIndex = groupSelection
                    ? groupSelection.selectedCoords.findIndex(
                        (c) => c.row === cell.row && c.col === cell.col
                      )
                    : -1;
                  const isSelectionCandidate = groupSelection
                    ? groupSelection.candidateKeys.includes(cellKey)
                    : false;
                  const isSpecialBrewCell = Boolean(
                    cell.itemId && DARK_RECIPES_BY_RESULT_ID[cell.itemId]
                  );

                  const useNormalCellTex = cell.terrain === 'NORMAL' && hasRealCellTex;
                  const terrainAssetKey =
                    cell.terrain === 'SPIRIT_VEIN'
                      ? 'terrain_spirit_vein'
                      : cell.terrain === 'SCORCHED'
                        ? 'terrain_scorched'
                        : cell.terrain === 'TOXIC_MIST'
                          ? 'terrain_toxic_mist'
                          : null;
                  const terrainAsset = terrainAssetKey ? getAssetEntry(terrainAssetKey) : null;
                  const useRealTerrainTex = Boolean(terrainAsset && shouldRenderRealAsset(terrainAsset));
                  const recessedPocketShadow =
                    'border-[1.5px] border-[#4A3525]/70 shadow-[inset_0_5px_7px_rgba(74,53,37,0.46),inset_3px_0_5px_rgba(74,53,37,0.28),inset_0_-2px_0_rgba(255,248,238,0.42),inset_-1.5px_0_0_rgba(255,248,238,0.24)]';
                  const terrainCellClass = useRealTerrainTex
                    ? `rounded-lg ${recessedPocketShadow}`
                    : cell.terrain === 'SPIRIT_VEIN'
                      ? `rounded-lg bg-[#E6BE6A]/85 ${recessedPocketShadow} ring-1 ring-inset ring-[#B87A32]/70`
                      : cell.terrain === 'SCORCHED'
                        ? `rounded-lg bg-[#7A5438]/75 ${recessedPocketShadow}`
                        : cell.terrain === 'TOXIC_MIST'
                          ? `rounded-lg bg-[#C7A4E0]/65 ${recessedPocketShadow} ring-1 ring-inset ring-[#6C4675]/60`
                          : useNormalCellTex
                            ? `rounded-lg ${recessedPocketShadow}`
                            : `rounded-lg ${recessedPocketShadow} ${boardSkinTheme.cellClass}`;

                  return (
                    <div
                      key={`${cell.row}-${cell.col}`}
                      data-row={cell.row}
                      data-col={cell.col}
                      data-item-id={cell.itemId ?? ''}
                      data-terrain={cell.terrain}
                      data-obstacle={cell.obstacle}
                      data-selected={isTapSelectedSource ? 'true' : undefined}
                      onPointerDown={(e) => handleCellPointerDown(cell, e)}
                      onPointerMove={handleCellPointerMove}
                      onPointerUp={handleCellPointerUp}
                      onPointerCancel={handleCellPointerCancel}
                      onDoubleClick={() => {
                        if (isSpecialBrewCell && canSpecialBrewSkill) {
                          drinkSpecialBrew(cell.row, cell.col);
                        }
                      }}
                      onDragStart={(e) => e.preventDefault()}
                      style={{
                        width: cellSize,
                        height: cellSize,
                        ...(useRealTerrainTex && terrainAsset
                          ? {
                              backgroundImage:
                                cell.terrain === 'SPIRIT_VEIN'
                                  ? `linear-gradient(180deg, rgba(255,245,216,0.62) 0%, rgba(246,222,164,0.52) 100%), url(${terrainAsset.path})`
                                  : cell.terrain === 'SCORCHED'
                                    ? `linear-gradient(180deg, rgba(136,96,64,0.34) 0%, rgba(110,74,46,0.28) 100%), url(${terrainAsset.path})`
                                    : `linear-gradient(180deg, rgba(235,220,248,0.48) 0%, rgba(212,188,234,0.40) 100%), url(${terrainAsset.path})`,
                              backgroundSize: '124%',
                              backgroundPosition: 'center',
                            }
                          : useNormalCellTex
                            ? {
                                backgroundImage: `linear-gradient(180deg, rgba(168,122,78,0.42) 0%, rgba(188,144,98,0.26) 100%), url(${boardSkinCellAsset.path})`,
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                              }
                            : {}),
                      }}
                      className={`relative flex select-none touch-none items-center justify-center ${terrainCellClass} ${
                        terrainCooldown > 0 ? 'grayscale opacity-75' : ''
                      } ${
                        isInGroupSelection && !isSelectionCandidate ? 'opacity-40' : ''
                      } ${
                        isHinted || isHighlightedSpawner ? 'animate-hint-pulse' : ''
                      } ${isHighlightedSpawner ? 'ring-2 ring-[#E85D4A]' : ''} ${
                        isInGroupSelection
                          ? selectionIndex >= 0
                            ? groupSelection?.mode === '5_TO_2'
                              ? 'ring-3 ring-[#E85D4A] bg-[#FFF3C4]/45'
                              : 'ring-3 ring-[#2F6B3D] bg-[#E8F5E9]/45'
                            : isSelectionCandidate
                              ? 'outline-2 outline-dashed outline-[#4A3525] bg-[#FFF8EE]/35 cursor-pointer'
                              : ''
                          : isBlockedHover
                          ? 'ring-2 ring-[#E85D4A]'
                          : isTapSelectedSource
                            ? 'ring-2 ring-[#E85D4A] scale-[1.03]'
                            : isReachableMergeTarget
                              ? 'ring-2 ring-[#F4B942]'
                              : isTapMoveTarget
                                ? 'ring-2 ring-[#2F6B3D]/55'
                                : mergeGroupInfo?.willConsume
                                  ? mergeGroupInfo.isFive
                                    ? 'ring-2 ring-[#E85D4A]/85 shadow-[0_0_8px_rgba(232,93,74,0.48)]'
                                    : 'ring-2 ring-[#5C8D4A]/85 shadow-[0_0_7px_rgba(92,141,74,0.45)]'
                                  : ''
                      }`}
                    >
                  {/* 地形角標（紙雕色塊標籤） */}
                  {cell.terrain === 'SPIRIT_VEIN' && (
                    <span className="qh-type-tag pointer-events-none absolute top-0.5 left-0.5 rounded border border-[#4A3525]/75 bg-[#FFF3C4]/90 px-1 py-0 leading-none text-[#8C5E35]">
                      ×1.5
                    </span>
                  )}
                  {cell.terrain === 'TOXIC_MIST' && (
                    <span className="qh-type-tag pointer-events-none absolute top-0.5 left-0.5 rounded border border-[#4A3525]/75 bg-[#EFE3F7]/90 px-1 py-0 leading-none text-[#5B2A86]">
                      ×3
                    </span>
                  )}
                  {cell.terrain === 'SCORCHED' && (
                    <span className="pointer-events-none absolute top-0.5 left-0.5 inline-flex items-center justify-center rounded border border-[#4A3525]/75 bg-[#FFF3C4]/85 p-0.5">
                      <ScorchedPaperEmblem />
                    </span>
                  )}
                  {terrainCooldown > 0 && (
                    <span
                      title={`地形冷卻剩 ${terrainCooldown} 步`}
                      className="qh-type-tag pointer-events-none absolute bottom-0.5 left-0.5 z-10 rounded border border-[#4A3525] bg-[#E5DDD2]/95 px-1 py-0 font-black leading-none text-[#4A3525] tabular-nums"
                    >
                      冷{terrainCooldown}
                    </span>
                  )}

                  {/* 道具渲染（實圖無框浮貼於木格，灰盒回退卡片） */}
                  {asset && !isBeingDragged && (() => {
                    const hasRealItemArt = shouldRenderRealAsset(asset);
                    if (hasRealItemArt) {
                      return (
                        <div
                          className={`pointer-events-none relative flex h-full w-full items-center justify-center ${
                            juicedCells.has(cellKey) ? 'animate-tile-squash' : ''
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-[10%] left-1/2 h-[16%] w-[58%] -translate-x-1/2 rounded-full bg-[#4A3525]/22 blur-[1.5px]"
                          />
                          <TileAssetVisual
                            assetKey={asset.key}
                            path={asset.path}
                            alt={spawner?.name ?? item?.name ?? asset.key}
                            approved
                            className="qh-papercraft-standee h-[84%] w-[84%] -translate-y-[2px]"
                          />
                          {item && !spawner && (
                            <span className="pointer-events-none absolute right-0.5 bottom-0.5 rounded border border-[#4A3525] bg-[#FFF8EE]/90 px-1 py-0 text-xs font-black leading-none text-[#4A3525] tabular-nums">
                              L{item.level}
                            </span>
                          )}
                          {spawner && (
                            <span
                              className={`qh-type-tag pointer-events-none absolute bottom-0.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border px-1.5 py-0 leading-none ${
                                spawner.line === 'tea'
                                  ? 'border-[#5C8D4A] bg-[#E8F4DC]/95 text-[#2F6B3D]'
                                  : 'border-[#C87A3E] bg-[#FCEBD9]/95 text-[#8C5E35]'
                              }`}
                            >
                              {spawner.shortLabel ?? spawner.name.slice(0, 2)}
                            </span>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div
                        className={`pointer-events-none relative flex h-[88%] w-[88%] flex-col items-center justify-between overflow-hidden rounded-lg border-2 py-0.5 shadow-[inset_0_2px_0_rgba(255,255,255,0.65)] ${
                          juicedCells.has(cellKey) ? 'animate-tile-squash' : ''
                        } ${
                          spawner
                            ? spawner.line === 'tea'
                              ? 'border-[#5C8D4A] bg-[#E8F4DC]'
                              : 'border-[#C87A3E] bg-[#FCEBD9]'
                            : 'border-[#4A3525]'
                        }`}
                        style={
                          spawner ? undefined : { backgroundColor: asset.fallbackColor }
                        }
                      >
                        <TileAssetVisual
                          assetKey={asset.key}
                          path={asset.path}
                          alt={spawner?.name ?? item?.name ?? asset.key}
                          approved={false}
                          className="min-h-0 w-[68%] flex-1"
                        />
                        <span
                          className="qh-type-tag w-full shrink-0 truncate px-0.5 text-center text-[#4A3525]"
                        >
                          {cellSize < 44
                            ? spawner
                              ? (spawner.shortLabel ?? spawner.name).slice(0, 2)
                              : item
                                ? `L${item.level}`
                                : ''
                            : spawner
                              ? spawner.shortLabel ?? spawner.name.slice(0, 2)
                              : `${item?.shortLabel ?? ''} ${item ? `L${item.level}` : ''}`}
                        </span>
                      </div>
                    );
                  })()}

                  {/* 合成 / 出料星芒粒子爆發 */}
                  {juicedCells.has(cellKey) && !isBeingDragged && (
                    <svg
                      viewBox="0 0 48 48"
                      aria-hidden="true"
                      className="animate-sparkle-burst pointer-events-none absolute top-1/2 left-1/2 z-30 h-[125%] w-[125%]"
                    >
                      <circle cx="8" cy="10" r="2.8" fill="#F4B942" stroke="#4A3525" strokeWidth="1.2" />
                      <circle cx="40" cy="10" r="2.5" fill="#E85D4A" stroke="#4A3525" strokeWidth="1.2" />
                      <circle cx="6" cy="26" r="2.2" fill="#FFF8EE" stroke="#4A3525" strokeWidth="1.2" />
                      <circle cx="42" cy="28" r="2.6" fill="#F4B942" stroke="#4A3525" strokeWidth="1.2" />
                      <circle cx="14" cy="40" r="2.4" fill="#A8D8EA" stroke="#4A3525" strokeWidth="1.2" />
                      <circle cx="34" cy="40" r="2.5" fill="#FFF3C4" stroke="#4A3525" strokeWidth="1.2" />
                    </svg>
                  )}

                  {/* Day 1 點擊工作台提示角標 */}
                  {day1CoachStep === 'spawn' && spawner && !isBeingDragged && (
                    <span className="qh-type-tag pointer-events-none absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#4A3525] bg-[#F4B942] px-2 py-0.5 text-[#4A3525] shadow-sm">
                      點我出料
                    </span>
                  )}

                  {/* 工作台狂熱免步 / 斷連 / 保連警示角標 */}
                  {spawner &&
                    day1CoachStep !== 'spawn' &&
                    !isBeingDragged &&
                    (isFeverActive && feverFreeSpawnsLeft > 0 ? (
                      <span className="pointer-events-none absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#4A3525] bg-[#E85D4A] px-1.5 py-0.5 text-xs font-black leading-none text-[#FFF8EE] shadow-sm tabular-nums">
                        免步剩 {feverFreeSpawnsLeft} 次
                      </span>
                    ) : comboCount >= 2 ? (
                      <span
                        className={`pointer-events-none absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#4A3525] px-1.5 py-0.5 text-xs font-black leading-none shadow-sm tabular-nums ${
                          preserveChancePct > 0
                            ? 'bg-[#E8F4DC] text-[#2F6B3D]'
                            : 'bg-[#E85D4A] text-[#FFF8EE]'
                        }`}
                      >
                        {preserveChancePct > 0 ? `保連${preserveChancePct}%` : '斷連'}
                      </span>
                    ) : null)}

                  {/* 拖曳懸停可合成預覽角標 */}
                  {(() => {
                    const preview = reachableMergePreviews.get(cellKey);
                    if (!preview || isBeingDragged) return null;
                    return (
                      <span className="pointer-events-none absolute -top-3 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#4A3525] bg-[#FFF3C4] px-1.5 py-0.5 text-xs font-black leading-none text-[#4A3525] shadow-sm tabular-nums">
                        +{preview.score} ×{preview.comboMult.toFixed(1)}
                      </span>
                    );
                  })()}

                  {/* 障礙物 3D 紙雕覆蓋層 */}
                  {cell.obstacle !== 'NONE' && (() => {
                    const obsKey =
                      cell.obstacle === 'ICE'
                        ? 'obstacle_ice'
                        : cell.obstacle === 'WEB'
                          ? 'obstacle_web'
                          : 'obstacle_rubble';
                    const obsAsset = getAssetEntry(obsKey);
                    return (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-[#4A3525]/20">
                        {shouldRenderRealAsset(obsAsset) ? (
                          <img
                            src={obsAsset.path}
                            alt={cell.obstacle}
                            draggable={false}
                            className="qh-papercraft-standee h-[82%] w-[82%] object-contain"
                          />
                        ) : (
                          <ObstaclePaperEmblem obstacle={cell.obstacle} />
                        )}
                      </div>
                    );
                  })()}

                  {/* 聚靈充能角標 */}
                  {cell.spiritInfused && cell.itemId && !isBeingDragged && (
                    <span
                      title="已聚靈充能（交單 ×1.5）"
                      className="qh-type-tag pointer-events-none absolute -top-1 -right-1 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-[#4A3525] bg-[#F4B942] shadow-sm"
                    >
                      ✨
                    </span>
                  )}

                  {/* 詞條迷你徽章（最多 2 個，左上角） */}
                  {cell.toppings && cell.toppings.length > 0 && cell.itemId && !isBeingDragged && (
                    <div className="pointer-events-none absolute -top-1 -left-1 z-10 flex items-center gap-0.5">
                      {cell.toppings.slice(0, 2).map((tId) => (
                        <span
                          key={tId}
                          title={TOPPINGS_BY_ID[tId]?.description}
                          className="qh-type-tag flex h-5 min-w-5 items-center justify-center rounded-full border border-[#4A3525] bg-[#FFF8EE] px-0.5 leading-none shadow-sm"
                        >
                          {TOPPINGS_BY_ID[tId]?.emoji}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* 選取模式徽章（★1/★2 產出格、✓ 消耗格、+選 候選格） */}
                  {isInGroupSelection && selectionIndex >= 0 && (
                    <span
                      className={`pointer-events-none absolute -top-1.5 -right-1.5 z-30 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[#4A3525] px-1 text-xs font-black leading-none shadow-sm ${
                        selectionIndex === 0 || (groupSelection?.mode === '5_TO_2' && selectionIndex === 1)
                          ? 'bg-[#F4B942] text-[#4A3525]'
                          : groupSelection?.mode === '5_TO_2'
                            ? 'bg-[#E85D4A] text-[#FFF8EE]'
                            : 'bg-[#2F6B3D] text-[#FFF8EE]'
                      }`}
                    >
                      {selectionIndex === 0
                        ? '★1'
                        : groupSelection?.mode === '5_TO_2' && selectionIndex === 1
                          ? '★2'
                          : `✓${selectionIndex + 1}`}
                    </span>
                  )}
                  {isInGroupSelection && selectionIndex < 0 && isSelectionCandidate && (
                    <span className="pointer-events-none absolute -top-1.5 -right-1.5 z-30 flex h-5 items-center justify-center rounded-full border border-[#4A3525] bg-[#FFF8EE] px-1 text-xs font-black leading-none text-[#4A3525] shadow-sm">
                      +選
                    </span>
                  )}

                  {/* 3合1 / 5合2 群組選取按鈕（浮於 anchor 格上方；5 格以上同時提供 5合2 與 3合1 選擇） */}
                  {!groupSelection &&
                    mergeGroupInfo?.isAnchor &&
                    cell.itemId &&
                    !isBeingDragged &&
                    phase === 'IDLE' && (
                      <div
                        className={`absolute left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 ${
                          cell.row === 0 ? 'top-0.5' : '-top-3'
                        }`}
                      >
                        {mergeGroupInfo.canChooseFive && (
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              setGroupSelection({
                                mode: '5_TO_2',
                                itemId: mergeGroupInfo.itemId,
                                candidateKeys: mergeGroupInfo.candidateKeys,
                                selectedCoords: mergeGroupInfo.consumedCells5,
                              });
                            }}
                            className="qh-sticker-press cursor-pointer whitespace-nowrap rounded-full border-2 border-[#4A3525] bg-[#E85D4A] px-2 py-0.5 text-xs font-black leading-none text-[#FFF8EE] shadow-[0_2px_0_#4A3525] hover:bg-[#D94D3B]"
                          >
                            ✨ 5合2
                          </button>
                        )}
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            setGroupSelection({
                              mode: '3_TO_1',
                              itemId: mergeGroupInfo.itemId,
                              candidateKeys: mergeGroupInfo.candidateKeys,
                              selectedCoords: mergeGroupInfo.consumedCells3,
                            });
                          }}
                          className="qh-sticker-press cursor-pointer whitespace-nowrap rounded-full border-2 border-[#4A3525] bg-[#2F6B3D] px-2 py-0.5 text-xs font-black leading-none text-[#FFF8EE] shadow-[0_2px_0_#4A3525] hover:bg-[#255731]"
                        >
                          ✨ 3合1
                        </button>
                      </div>
                    )}

                  {/* 通道受阻徽章 */}
                  {isBlockedHover && (
                    <span className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-[#E85D4A]/25 text-lg lg:text-2xl">
                      🚫
                    </span>
                  )}
                </div>
              );
            })
          )}

          {/* SVG 空格通道預覽路線圖 */}
          {dragPreview?.canDrop && dragPreview.path && dragPreview.path.length >= 2 && (
            <svg
              className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
              aria-hidden="true"
            >
              {(() => {
                const step = cellSize + gridGap;
                const pts = dragPreview.path.map((p) => ({
                  x: p.col * step + cellSize / 2,
                  y: p.row * step + cellSize / 2,
                }));
                const pointsAttr = pts.map((p) => `${p.x},${p.y}`).join(' ');
                const strokeColor =
                  dragPreview.isMerge && dragPreview.touchesVein ? '#E85D4A' : '#F4B942';
                const glowColor =
                  dragPreview.isMerge && dragPreview.touchesVein ? '#F4B942' : '#FFF3C4';
                const endPt = pts[pts.length - 1];
                return (
                  <g>
                    <polyline
                      points={pointsAttr}
                      fill="none"
                      stroke={glowColor}
                      strokeWidth={10}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={0.7}
                    />
                    <polyline
                      points={pointsAttr}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {pts.slice(1, -1).map((pt, idx) => (
                      <circle
                        key={idx}
                        cx={pt.x}
                        cy={pt.y}
                        r={4}
                        fill="#FFF8EE"
                        stroke={strokeColor}
                        strokeWidth={2}
                      />
                    ))}
                    <circle
                      cx={endPt.x}
                      cy={endPt.y}
                      r={Math.max(10, cellSize * 0.28)}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={3}
                    />
                  </g>
                );
              })()}
            </svg>
          )}

          {/* 單格合成即時漂浮得分與連擊氣泡 */}
          {activeMergeFx && (
            <div
              key={activeMergeFx.id}
              aria-hidden="true"
              style={{
                left: `${activeMergeFx.col * (cellSize + gridGap) + cellSize / 2}px`,
                top: `${activeMergeFx.row * (cellSize + gridGap)}px`,
              }}
              className="animate-float-score pointer-events-none absolute z-40 flex flex-col items-center gap-0.5 whitespace-nowrap"
            >
              <span className="qh-game-num-gold rounded-full border-2 border-[#4A3525] bg-[#FFF8EE] px-2 py-0.5 font-mono text-sm font-black shadow-md tabular-nums">
                +{activeMergeFx.score}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#4A3525] bg-[#E85D4A] px-2 py-0.5 text-xs font-black leading-none text-[#FFF8EE] shadow-sm tabular-nums">
                <span>連擊 {activeMergeFx.comboCount}連 ×{activeMergeFx.comboMult.toFixed(1)}</span>
                {activeMergeFx.badgeText ? (
                  <span className="rounded bg-[#FFF3C4] px-1 text-[#4A3525]">
                    {activeMergeFx.badgeText}
                  </span>
                ) : null}
              </span>
            </div>
          )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 60fps 拖曳浮層 */}
      {dragGhost && ghostAsset && (() => {
        const hasRealGhostArt = shouldRenderRealAsset(ghostAsset);
        return (
          <div
            className={`pointer-events-none fixed top-0 left-0 z-50 flex flex-col items-center justify-center ${
              hasRealGhostArt
                ? `bg-transparent border-0 drop-shadow-[0_8px_6px_rgba(74,53,37,0.45)] ${
                    isOverRecycle ? 'rounded-xl ring-2 ring-[#E85D4A]' : ''
                  }`
                : `justify-between rounded-xl border-2 py-0.5 shadow-lg ${
                    isOverRecycle ? 'border-[#E85D4A] ring-2 ring-[#F4B942]' : 'border-[#4A3525]'
                  }`
            }`}
            style={{
              width: cellSize * 0.92,
              height: cellSize * 0.92,
              ...(hasRealGhostArt ? {} : { backgroundColor: ghostAsset.fallbackColor }),
              transform: `translate3d(${dragGhost.x - cellSize * 0.46}px, ${
                dragGhost.y - cellSize * 0.46
              }px, 0) scale(1.12)`,
            }}
          >
            <TileAssetVisual
              assetKey={ghostAsset.key}
              path={ghostAsset.path}
              alt={ghostItem?.name ?? ghostAsset.key}
              approved={hasRealGhostArt}
              className={hasRealGhostArt ? 'qh-papercraft-standee-lg h-[92%] w-[92%]' : 'min-h-0 w-[68%] flex-1'}
            />
            {!hasRealGhostArt && (
              <span className="qh-type-tag shrink-0 text-[#4A3525]">
                {ghostItem?.shortLabel}
              </span>
            )}
            {isOverRecycle && (
              <span className="qh-type-tag absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-[#4A3525] bg-[#2F6B3D] px-2 py-0.5 text-[#FFF8EE] shadow">
                ♻️ 放開回收 +1金
              </span>
            )}
            {!isOverRecycle && dragPreview?.blocked && (
              <span className="qh-type-tag absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-[#4A3525] bg-[#E85D4A] px-2 py-0.5 text-[#FFF8EE] shadow">
                🚫 通道受阻
              </span>
            )}
            {!isOverRecycle && dragPreview?.canDrop && dragPreview.isMerge && dragPreview.touchesVein && (
              <span className="qh-type-tag absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-[#4A3525] bg-[#F4B942] px-2 py-0.5 text-[#4A3525] shadow">
                ✨ 聚靈 ×1.5
              </span>
            )}
          </div>
        );
      })()}
    </div>
  );
}
