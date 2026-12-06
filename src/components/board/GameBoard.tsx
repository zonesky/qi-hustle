import { useEffect, useMemo, useRef, useState } from 'react';
import { computeBoardHint, useGameStore } from '../../store/useGameStore';
import {
  calculateMergeComboScore,
  canFulfillOrder,
  canMergeItems,
  findCorridorPath,
  getComboMultiplier,
  getItemRecipeStats,
  getNextComboCount,
} from '../../engine';
import { audioManager } from '../../audio/audioManager';
import {
  ITEMS_BY_ID,
  JOKERS_BY_ID,
  LAYOUTS_BY_ID,
  OBSTACLE_GUIDE_BY_ID,
  SPAWNERS_BY_ID,
  STARTERS_BY_ID,
  TERRAIN_GUIDE_BY_ID,
  getAssetEntry,
  getStageForDay,
  getTuning,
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

const OBSTACLE_BADGE: Record<string, string> = {
  WEB: '🕸️',
  ICE: '❄️',
  RUBBLE: '🪨',
};

const BOARD_SKIN_THEMES: Record<
  BoardSkinId,
  { outerClass: string; wellClass: string; gridTintClass: string; rivetClass: string }
> = {
  skin_boba_king: {
    outerClass: 'qh-board-well',
    wellClass: 'bg-[#D9BA95]',
    gridTintClass: 'bg-[#C8A177]/45',
    rivetClass: 'bg-[#F4B942]',
  },
  skin_dark_alchemy: {
    outerClass: 'bg-gradient-to-b from-[#555A60] to-[#3B3F45] shadow-[inset_0_2px_4px_rgba(255,248,238,0.18),0_4px_0_#4A3525]',
    wellClass: 'bg-[#464A50]',
    gridTintClass: 'bg-[#35383D]/55',
    rivetClass: 'bg-[#C7A4E0]',
  },
  skin_thunder_gambler: {
    outerClass: 'bg-gradient-to-b from-[#8C5E35] to-[#5E3C20] shadow-[inset_0_2px_4px_rgba(255,248,238,0.2),0_4px_0_#4A3525]',
    wellClass: 'bg-[#734A28]',
    gridTintClass: 'bg-[#5A391E]/55',
    rivetClass: 'bg-[#E85D4A]',
  },
  skin_chill_mart: {
    outerClass: 'bg-gradient-to-b from-[#C7D7BC] to-[#9EB492] shadow-[inset_0_2px_4px_rgba(255,248,238,0.35),0_4px_0_#4A3525]',
    wellClass: 'bg-[#D8E4CE]',
    gridTintClass: 'bg-[#B9CBAE]/50',
    rivetClass: 'bg-[#F4B942]',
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
  const boardSkinAsset = getAssetEntry(boardSkinId);
  const hasSkinTile = shouldRenderRealAsset(boardSkinAsset);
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
  const lastMergeFx = useGameStore((s) => s.lastMergeFx);

  const startDragging = useGameStore((s) => s.startDragging);
  const endDragging = useGameStore((s) => s.endDragging);
  const tapCell = useGameStore((s) => s.tapCell);
  const clearInspection = useGameStore((s) => s.clearInspection);
  const dropItem = useGameStore((s) => s.dropItem);
  const recycleItem = useGameStore((s) => s.recycleItem);
  const submitOrder = useGameStore((s) => s.submitOrder);
  const skipScoreAnimation = useGameStore((s) => s.skipScoreAnimation);
  const setDragHoveredOrderId = useGameStore((s) => s.setDragHoveredOrderId);
  const setActionToast = useGameStore((s) => s.setActionToast);
  const feverTapCell = useGameStore((s) => s.feverTapCell);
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
  useEffect(() => {
    if (phase !== 'FEVER_ACTIVE') return;
    setBoardShake(true);
    const t = window.setTimeout(() => setBoardShake(false), 240);
    return () => window.clearTimeout(t);
  }, [phase]);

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
      const gap = compactLevel === 2 ? 3 : isTight ? 4 : isDesktop ? 6 : 4;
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
      const wellPad = isTight ? 30 : isDesktop ? 60 : 50;
      const w = Math.max(0, rect.width - wellPad - Math.max(0, cols - 1) * gap);
      const h = Math.max(0, rect.height - wellPad - Math.max(0, rows - 1) * gap);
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

    if (phase === 'FEVER_ACTIVE') {
      e.preventDefault();
      feverTapCell(cell.row, cell.col);
      return;
    }

    if (phase === 'RESOLVING_MERGE') {
      e.preventDefault();
      skipScoreAnimation();
      return;
    }

    if (phase !== 'IDLE') {
      clearInspection();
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

  return (
    <div className="relative flex min-h-0 flex-1 flex-col items-center justify-between gap-1 overflow-hidden">
      {/* 狀態提示 / 單擊檢視資訊條 */}
      <div className="flex h-7 w-full shrink-0 items-center justify-between gap-2 lg:h-9">
        {inspectedDef && inspectedStats && inspectedTarget ? (
          <div className="qh-sticker-shadow-sm qh-type-hud-md flex w-full items-center justify-between gap-2 rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] px-2.5 py-1 lg:px-3">
            <div className="flex min-w-0 items-center gap-1.5 truncate">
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
              </span>
            </div>
            <button
              type="button"
              onClick={() => recycleItem(inspectedTarget.row, inspectedTarget.col)}
              className="qh-sticker-press qh-type-tag inline-flex min-h-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#4A3525] bg-[#E85D4A] px-2 py-0.5 leading-none text-[#FFF8EE] lg:px-3 lg:py-1"
            >
              回收 +1金
            </button>
          </div>
        ) : inspectedEmptyGuide && inspectedTarget ? (
          <div className="qh-sticker-shadow-sm qh-type-hud-md flex w-full items-center justify-between gap-2 rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] px-2.5 py-1 lg:px-3">
            <div className="flex min-w-0 items-center gap-1.5 truncate">
              <span className="shrink-0">{inspectedEmptyGuide.icon}</span>
              <span className="font-black text-[#4A3525]">
                {inspectedEmptyGuide.title}
              </span>
              <span className="truncate font-bold text-[#8C5E35]">
                · {inspectedEmptyGuide.description}
              </span>
            </div>
            <button
              type="button"
              onClick={clearInspection}
              className="qh-sticker-press qh-type-tag inline-flex min-h-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#4A3525] bg-[#F5E6D3] px-2 py-0.5 leading-none text-[#4A3525] lg:px-2.5 lg:py-1"
            >
              ✕
            </button>
          </div>
        ) : lastActionToast ? (
          <div className="qh-sticker-shadow-sm qh-type-hud-md w-full rounded-xl border-2 border-[#4A3525] bg-[#FFF3C4] px-2.5 py-1 text-center text-[#4A3525] lg:px-3">
            {lastActionToast}
          </div>
        ) : day1CoachStep ? (
          <div className="flex w-full items-center justify-center">
            <span className="qh-wood-plank qh-type-hud-md inline-flex max-w-full items-center gap-1.5 rounded-full border-2 border-[#4A3525] px-3.5 py-1 text-[#4A3525] lg:px-4 lg:py-1.5">
              <span className="h-2 w-2 shrink-0 rounded-full border border-[#4A3525] bg-[#F4B942]" />
              <span className="truncate">
                {day1CoachStep === 'spawn'
                  ? '第1步：點茶壺／丹爐出料（-1步）'
                  : day1CoachStep === 'merge'
                    ? '第2步：拖曳相同材料合成升級（0步）'
                    : '第3步：點上方「出餐!」賺取今日業績'}
              </span>
            </span>
          </div>
        ) : (
          <div className="qh-type-hud-md flex w-full items-center justify-between px-1 font-bold text-[#4A3525]/85">
            <span className="truncate drop-shadow-[0_1px_0_rgba(255,248,238,0.45)]">
              經空格通道合成 · 相鄰互換 · 聚靈脈×1.5
            </span>
            <span className="qh-tag qh-type-tag hidden shrink-0 rounded-md border border-[#4A3525] bg-[#FFF3C4]/90 text-[#4A3525] lg:inline-flex">
              {layout?.name ?? ''}
            </span>
          </div>
        )}
      </div>

      {/* 連擊狀態條（緊湊嵌於盤面上緣，不佔額外捲動空間） */}
      <div className="flex w-full shrink-0 items-center justify-center py-0.5">
        {comboCount >= 1 ? (
          <div
            key={comboCount}
            className="animate-tile-squash inline-flex items-center gap-1.5 rounded-full border-2 border-[#4A3525] bg-[#FFF3C4] px-3 py-0.5 text-xs font-black text-[#4A3525] shadow-sm tabular-nums"
          >
            <span>🔥 {comboCount} 連擊</span>
            <span className="rounded-full bg-[#E85D4A] px-1.5 py-0.5 text-xs font-black leading-none text-[#FFF8EE]">
              ×{currentComboMult.toFixed(1)}
            </span>
          </div>
        ) : (
          <div className="text-center text-xs font-bold text-[#4A3525]/85">
            連續合成疊倍率 · 點工作台會斷連
          </div>
        )}
      </div>

      {/* 深雕木質盤面托盤（四角銅釘木框 → 內陷木井） */}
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
          className={`${boardSkinTheme.outerClass} relative rounded-2xl border-2 border-[#4A3525] ${
            compactLevel >= 1 ? 'p-1.5' : 'p-2.5 lg:p-3'
          } ${boardShake ? 'animate-micro-shake' : ''}`}
        >
          {/* 四角金色／主題鉚釘 */}
          <span aria-hidden="true" className={`absolute top-1.5 left-1.5 h-2 w-2 rounded-full border border-[#4A3525] ${boardSkinTheme.rivetClass}`} />
          <span aria-hidden="true" className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full border border-[#4A3525] ${boardSkinTheme.rivetClass}`} />
          <span aria-hidden="true" className={`absolute bottom-1.5 left-1.5 h-2 w-2 rounded-full border border-[#4A3525] ${boardSkinTheme.rivetClass}`} />
          <span aria-hidden="true" className={`absolute bottom-1.5 right-1.5 h-2 w-2 rounded-full border border-[#4A3525] ${boardSkinTheme.rivetClass}`} />

          <div
            className={`rounded-xl border-2 border-[#4A3525] ${boardSkinTheme.wellClass} shadow-[inset_0_3px_6px_rgba(74,53,37,0.28)] ${
              compactLevel >= 1 ? 'p-1' : 'p-1.5 lg:p-2'
            }`}
          >
            <div
              className={`rounded-lg ${boardSkinTheme.gridTintClass} ${
                compactLevel >= 1 ? 'p-0.5' : 'p-1'
              }`}
            >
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

              const terrainBg =
                cell.terrain === 'SPIRIT_VEIN'
                  ? 'bg-[#F4B942]/35 border-[#D9822B]'
                  : cell.terrain === 'SCORCHED'
                    ? 'bg-[#8C5E35]/50 border-[#4A3525]'
                    : cell.terrain === 'TOXIC_MIST'
                      ? 'bg-[#C7A4E0]/45 border-[#6C4675]'
                      : 'bg-[#F5E6D3] border-[#4A3525]';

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
                  onDragStart={(e) => e.preventDefault()}
                  style={{
                    width: cellSize,
                    height: cellSize,
                    ...(cell.terrain === 'NORMAL' && hasSkinTile
                      ? {
                          backgroundImage: `url(${boardSkinAsset.path})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }
                      : {}),
                  }}
                  className={`qh-tile-25d relative flex select-none touch-none items-center justify-center rounded-xl border-2 ${terrainBg} ${
                    isHinted || isHighlightedSpawner ? 'animate-hint-pulse' : ''
                  } ${isHighlightedSpawner ? 'ring-2 ring-[#E85D4A]' : ''} ${
                    isBlockedHover
                      ? 'border-[#E85D4A] ring-2 ring-[#E85D4A]'
                      : isTapSelectedSource
                        ? 'ring-2 ring-[#E85D4A] scale-[1.03]'
                        : isReachableMergeTarget
                          ? 'ring-2 ring-[#F4B942]'
                          : isTapMoveTarget
                            ? 'ring-2 ring-[#2F6B3D]/55'
                            : ''
                  }`}
                >
                  {/* 地形角標 */}
                  {cell.terrain === 'SPIRIT_VEIN' && (
                    <span className="qh-type-tag pointer-events-none absolute top-0.5 left-1 text-[#8C5E35]">
                      ×1.5
                    </span>
                  )}
                  {cell.terrain === 'TOXIC_MIST' && (
                    <span className="qh-type-tag pointer-events-none absolute top-0.5 left-1 text-[#5B2A86]">
                      ×3
                    </span>
                  )}
                  {cell.terrain === 'SCORCHED' && (
                    <span className="qh-type-tag pointer-events-none absolute top-0.5 left-1">🔥</span>
                  )}

                  {/* 道具渲染（圖片與文字分區堆疊，絕不重疊遮字） */}
                  {asset && !isBeingDragged && (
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
                        approved={shouldRenderRealAsset(asset)}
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
                  )}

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

                  {/* 工作台斷連 / 保連警示角標（2連擊以上顯示） */}
                  {spawner && comboCount >= 2 && day1CoachStep !== 'spawn' && !isBeingDragged && (
                    <span
                      className={`pointer-events-none absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#4A3525] px-1.5 py-0.5 text-xs font-black leading-none shadow-sm tabular-nums ${
                        preserveChancePct > 0
                          ? 'bg-[#E8F4DC] text-[#2F6B3D]'
                          : 'bg-[#E85D4A] text-[#FFF8EE]'
                      }`}
                    >
                      {preserveChancePct > 0 ? `保連${preserveChancePct}%` : '斷連'}
                    </span>
                  )}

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

                  {/* 障礙物遮罩 */}
                  {cell.obstacle !== 'NONE' && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-[#4A3525]/35 text-lg lg:text-2xl">
                      {OBSTACLE_BADGE[cell.obstacle] ?? '🔒'}
                    </div>
                  )}

                  {/* 聚靈充能角標 */}
                  {cell.spiritInfused && cell.itemId && !isBeingDragged && (
                    <span
                      title="已聚靈充能（交單 ×1.5）"
                      className="qh-type-tag pointer-events-none absolute -top-1 -right-1 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-[#4A3525] bg-[#F4B942] shadow-sm"
                    >
                      ✨
                    </span>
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
                <span>🔥 {activeMergeFx.comboCount}連 ×{activeMergeFx.comboMult.toFixed(1)}</span>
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
      {dragGhost && ghostAsset && (
        <div
          className={`pointer-events-none fixed top-0 left-0 z-50 flex flex-col items-center justify-between rounded-xl border-2 py-0.5 shadow-lg ${
            isOverRecycle ? 'border-[#E85D4A] ring-2 ring-[#F4B942]' : 'border-[#4A3525]'
          }`}
          style={{
            width: cellSize * 0.92,
            height: cellSize * 0.92,
            backgroundColor: ghostAsset.fallbackColor,
            transform: `translate3d(${dragGhost.x - cellSize * 0.46}px, ${
              dragGhost.y - cellSize * 0.46
            }px, 0) scale(1.12)`,
          }}
        >
          <TileAssetVisual
            assetKey={ghostAsset.key}
            path={ghostAsset.path}
            alt={ghostItem?.name ?? ghostAsset.key}
            approved={shouldRenderRealAsset(ghostAsset)}
            className="min-h-0 w-[68%] flex-1"
          />
          <span className="qh-type-tag shrink-0 text-[#4A3525]">
            {ghostItem?.shortLabel}
          </span>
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
      )}
    </div>
  );
}
