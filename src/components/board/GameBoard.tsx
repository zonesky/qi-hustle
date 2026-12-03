import { useEffect, useMemo, useRef, useState } from 'react';
import { computeBoardHint, useGameStore } from '../../store/useGameStore';
import {
  canMergeItems,
  findCorridorPath,
} from '../../engine';
import {
  ITEMS_BY_ID,
  LAYOUTS_BY_ID,
  OBSTACLE_GUIDE_BY_ID,
  SPAWNERS_BY_ID,
  TERRAIN_GUIDE_BY_ID,
  getAssetEntry,
  getStageForDay,
  getTuning,
  shouldRenderRealAsset,
  subscribeTuning,
  type InspectableObstacle,
  type InspectableTerrain,
} from '../../data';
import type { BoardCell, GridCoord } from '../../types/board';
import { BoardItemSvg, VoidDecorSvg } from './BoardItemSvg';

const OBSTACLE_BADGE: Record<string, string> = {
  WEB: '🕸️',
  ICE: '❄️',
  RUBBLE: '🪨',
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

export function GameBoard() {
  const board = useGameStore((s) => s.board);
  const rows = useGameStore((s) => s.rows);
  const cols = useGameStore((s) => s.cols);
  const day = useGameStore((s) => s.day);
  const stageScore = useGameStore((s) => s.stageScore);
  const orders = useGameStore((s) => s.orders);
  const phase = useGameStore((s) => s.phase);
  const inspectedTarget = useGameStore((s) => s.inspectedTarget);
  const highlightedSpawnerId = useGameStore((s) => s.highlightedSpawnerId);
  const discoveredItemIds = useGameStore((s) => s.discoveredItemIds);
  const softlockWarning = useGameStore((s) => s.softlockWarning);
  const hintPair = useGameStore((s) => s.hintPair);
  const lastActionToast = useGameStore((s) => s.lastActionToast);

  const startDragging = useGameStore((s) => s.startDragging);
  const tapCell = useGameStore((s) => s.tapCell);
  const clearInspection = useGameStore((s) => s.clearInspection);
  const dropItem = useGameStore((s) => s.dropItem);
  const recycleItem = useGameStore((s) => s.recycleItem);
  const feverTapCell = useGameStore((s) => s.feverTapCell);
  const setHintPair = useGameStore((s) => s.setHintPair);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [cellSize, setCellSize] = useState(48);
  const [gridGap, setGridGap] = useState(4);
  const [dragGhost, setDragGhost] = useState<DragGhost | null>(null);
  const [hoverCell, setHoverCell] = useState<GridCoord | null>(null);
  const [isOverRecycle, setIsOverRecycle] = useState(false);
  const [idleHintDelayMs, setIdleHintDelayMs] = useState(() => getTuning().idleHintDelayMs);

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

  // Adaptive ResizeObserver sizing: min(floor(W/cols), floor(H/rows), desktop?92:64)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const isDesktop = window.innerWidth >= 1024;
      const gap = isDesktop ? 6 : 4;
      const maxCap =
        window.innerWidth >= 1760
          ? 128
          : window.innerWidth >= 1440
            ? 108
            : isDesktop
              ? 88
              : 60;
      const wellPad = isDesktop ? 60 : 52;
      const w = Math.max(0, rect.width - wellPad - Math.max(0, cols - 1) * gap);
      const h = Math.max(0, rect.height - wellPad - Math.max(0, rows - 1) * gap);
      const computed = Math.min(
        Math.floor(w / Math.max(1, cols)),
        Math.floor(h / Math.max(1, rows)),
        maxCap
      );
      setCellSize(Math.max(24, computed));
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
  }, [rows, cols]);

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

  const handleCellPointerDown = (cell: BoardCell, e: React.PointerEvent) => {
    if (cell.terrain === 'VOID') return;

    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (phase === 'FEVER_ACTIVE') {
      e.preventDefault();
      feverTapCell(cell.row, cell.col);
      return;
    }

    if (phase !== 'IDLE') {
      clearInspection();
      return;
    }

    const isInspectableEmpty =
      !cell.itemId &&
      (cell.obstacle !== 'NONE' ||
        cell.terrain === 'SPIRIT_VEIN' ||
        cell.terrain === 'SCORCHED' ||
        cell.terrain === 'TOXIC_MIST');

    if (!cell.itemId && !isInspectableEmpty) {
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

    if (!start.isDragging && dist >= dragThresholdPx) {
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
        setHoverCell(null);
      } else if (gridRef.current) {
        const gRect = gridRef.current.getBoundingClientRect();
        const step = cellSize + gridGap;
        const targetCol = Math.floor((e.clientX - gRect.left) / step);
        const targetRow = Math.floor((e.clientY - gRect.top) / step);
        if (targetRow >= 0 && targetRow < rows && targetCol >= 0 && targetCol < cols) {
          setHoverCell({ row: targetRow, col: targetCol });
        } else {
          setHoverCell(null);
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
    const elapsed = performance.now() - start.time;
    const { dragThresholdPx, tapMaxDurationMs } = getTuning();

    if (!start.isDragging) {
      setDragGhost(null);
      setHoverCell(null);
      setIsOverRecycle(false);
      setRecycleDragOver(false);
      if (dist < dragThresholdPx && elapsed < tapMaxDurationMs) {
        tapCell(start.row, start.col);
      } else if (dist < dragThresholdPx) {
        tapCell(start.row, start.col);
      }
      return;
    }

    setDragGhost(null);
    setHoverCell(null);
    setIsOverRecycle(false);
    setRecycleDragOver(false);

    // Check drop on integrated Recycle Drop-Zone (#qh-recycle-zone) first
    if (isPointInRecycleZone(e.clientX, e.clientY)) {
      recycleItem(start.row, start.col);
      return;
    }

    // Hit-test target cell in grid
    if (gridRef.current) {
      const gRect = gridRef.current.getBoundingClientRect();
      const gap = window.innerWidth >= 1024 ? 6 : 4;
      const step = cellSize + gap;
      const targetCol = Math.floor((e.clientX - gRect.left) / step);
      const targetRow = Math.floor((e.clientY - gRect.top) / step);
      if (targetRow >= 0 && targetRow < rows && targetCol >= 0 && targetCol < cols) {
        dropItem(start.row, start.col, targetRow, targetCol);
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

  const reachableMergeKeys = useMemo(() => {
    const keys = new Set<string>();
    if (!dragGhost) return keys;
    const from: GridCoord = { row: dragGhost.fromRow, col: dragGhost.fromCol };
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
        if (
          canMergeItems(dragGhost.itemId, cell.itemId).canMerge &&
          findCorridorPath(board, from, { row: r, col: c }) !== null
        ) {
          keys.add(`${r},${c}`);
        }
      }
    }
    return keys;
  }, [board, dragGhost]);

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

  const { softlockWarning: _unusedSoftlock, ..._ } = { softlockWarning };
  void _unusedSoftlock;
  void _;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col items-center justify-between gap-1 overflow-hidden">
      {/* 狀態提示 / 單擊檢視資訊條 */}
      <div className="flex h-7 w-full shrink-0 items-center justify-between gap-2 lg:h-9">
        {inspectedDef && inspectedTarget ? (
          <div className="qh-sticker-shadow-sm flex w-full items-center justify-between rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] px-2.5 py-0.5 text-xs lg:px-3 lg:py-1 lg:text-sm">
            <div className="flex items-center gap-1.5 truncate">
              <span>{inspectedDef.emoji}</span>
              <span className="font-black text-[#4A3525]">
                {inspectedDef.name} (Lv.{inspectedDef.level})
              </span>
              <span className="text-[11px] font-bold text-[#8C5E35] lg:text-sm">
                {inspectedDef.line === 'tea'
                  ? '🫖靈茶線'
                  : inspectedDef.line === 'alchemy'
                    ? '🔥煉丹線'
                    : '💀黑暗線'}{' '}
                · 基礎 {inspectedDef.baseScore}
                {inspectedDef.line !== 'dark_cuisine' &&
                  (inspectedNextDef
                    ? ` → 下階: ${
                        discoveredSet.has(inspectedNextDef.id)
                          ? `${inspectedNextDef.emoji}${inspectedNextDef.shortLabel}`
                          : '❓???'
                      }`
                    : ' · 已滿階')}
                {inspectedCell?.spiritInfused ? ' · ✨ 已聚靈充能（交單 ×1.5）' : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => recycleItem(inspectedTarget.row, inspectedTarget.col)}
              className="qh-sticker-press shrink-0 cursor-pointer rounded-md border border-[#4A3525] bg-[#E85D4A] px-2 py-0.5 text-[11px] font-black text-[#FFF8EE] lg:px-3 lg:py-1 lg:text-sm"
            >
              回收 +1金
            </button>
          </div>
        ) : inspectedEmptyGuide && inspectedTarget ? (
          <div className="qh-sticker-shadow-sm flex w-full items-center justify-between rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] px-2.5 py-0.5 text-xs lg:px-3 lg:py-1 lg:text-sm">
            <div className="flex items-center gap-1.5 truncate">
              <span>{inspectedEmptyGuide.icon}</span>
              <span className="font-black text-[#4A3525]">
                {inspectedEmptyGuide.title}
              </span>
              <span className="truncate text-[11px] font-bold text-[#8C5E35] lg:text-sm">
                · {inspectedEmptyGuide.description}
              </span>
            </div>
            <button
              type="button"
              onClick={clearInspection}
              className="qh-sticker-press shrink-0 cursor-pointer rounded-md border border-[#4A3525] bg-[#F5E6D3] px-2 py-0.5 text-[11px] font-black text-[#4A3525] lg:px-2.5 lg:py-1 lg:text-xs"
            >
              ✕
            </button>
          </div>
        ) : lastActionToast ? (
          <div className="qh-sticker-shadow-sm w-full rounded-xl border-2 border-[#4A3525] bg-[#FFF3C4] px-2.5 py-0.5 text-center text-[11px] font-black text-[#4A3525] lg:px-3 lg:py-1 lg:text-sm">
            {lastActionToast}
          </div>
        ) : day1CoachStep ? (
          <div className="qh-sticker-shadow-sm flex w-full items-center justify-center rounded-xl border-2 border-[#4A3525] bg-[#F4B942] px-2.5 py-0.5 text-center text-[11px] font-black text-[#4A3525] lg:px-3 lg:py-1 lg:text-sm">
            <span className="truncate">
              {day1CoachStep === 'spawn'
                ? '👆 第1步：點擊「茶壺／丹爐」出料（-1步），湊上方目標業績！'
                : day1CoachStep === 'merge'
                  ? '👆 第2步：按住拖曳相同材料合成升級（不扣步）！'
                  : '👆 第3步：點上方「交單！」賺取今日目標業績！'}
            </span>
          </div>
        ) : (
          <div className="flex w-full items-center justify-between px-1 text-[11px] font-bold text-[#8C5E35] lg:text-xs">
            <span className="truncate">經由空格通道拖曳合成 · 相鄰可互換 · 聚靈脈×1.5</span>
            <span className="hidden shrink-0 rounded border border-[#4A3525]/30 bg-[#F7EFE2] px-1.5 py-0.5 text-[10px] font-black text-[#4A3525] lg:inline">
              {layout?.name ?? ''}
            </span>
          </div>
        )}
      </div>

      {/* 三層鑲嵌木質盤面工作台（四角金釘木框 → 瓦楞紙內圈 → 內陷木托盤） */}
      <div
        ref={containerRef}
        className="qh-board-surface flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden"
      >
        <div className="qh-board-well relative rounded-2xl border-2 border-[#4A3525] bg-[#C89B6E] p-2 lg:p-2.5">
          {/* 四角金色鉚釘 */}
          <span aria-hidden="true" className="absolute top-1.5 left-1.5 h-2 w-2 rounded-full border border-[#4A3525] bg-[#F4B942]" />
          <span aria-hidden="true" className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full border border-[#4A3525] bg-[#F4B942]" />
          <span aria-hidden="true" className="absolute bottom-1.5 left-1.5 h-2 w-2 rounded-full border border-[#4A3525] bg-[#F4B942]" />
          <span aria-hidden="true" className="absolute bottom-1.5 right-1.5 h-2 w-2 rounded-full border border-[#4A3525] bg-[#F4B942]" />

          <div className="qh-corrugated-rim rounded-xl border-2 border-[#4A3525] p-1">
            <div className="rounded-lg border-2 border-[#4A3525] bg-[#E8D5BE] p-1.5 lg:p-2">
              <div
                ref={gridRef}
                onDragStart={(e) => e.preventDefault()}
                className="relative grid select-none touch-none gap-1 lg:gap-1.5"
                style={{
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
                    className="flex items-center justify-center rounded-lg border-2 border-dashed border-[#4A3525]/35 bg-[#C89B6E]/35 select-none"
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
              const isReachableMergeTarget = reachableMergeKeys.has(
                `${cell.row},${cell.col}`
              );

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
                  onPointerDown={(e) => handleCellPointerDown(cell, e)}
                  onPointerMove={handleCellPointerMove}
                  onPointerUp={handleCellPointerUp}
                  onPointerCancel={handleCellPointerCancel}
                  onDragStart={(e) => e.preventDefault()}
                  style={{ width: cellSize, height: cellSize }}
                  className={`qh-tile-25d relative flex select-none touch-none items-center justify-center rounded-xl border-2 ${terrainBg} ${
                    isHinted || isHighlightedSpawner ? 'animate-hint-pulse' : ''
                  } ${isHighlightedSpawner ? 'ring-2 ring-[#E85D4A]' : ''} ${
                    isBlockedHover
                      ? 'border-[#E85D4A] ring-2 ring-[#E85D4A]'
                      : isReachableMergeTarget
                        ? 'ring-2 ring-[#F4B942]/80'
                        : ''
                  }`}
                >
                  {/* 地形角標 */}
                  {cell.terrain === 'SPIRIT_VEIN' && (
                    <span className="pointer-events-none absolute top-0.5 left-1 text-[9px] font-black text-[#8C5E35] lg:text-xs">
                      ×1.5
                    </span>
                  )}
                  {cell.terrain === 'TOXIC_MIST' && (
                    <span className="pointer-events-none absolute top-0.5 left-1 text-[9px] font-black text-[#5B2A86] lg:text-xs">
                      ×3
                    </span>
                  )}
                  {cell.terrain === 'SCORCHED' && (
                    <span className="pointer-events-none absolute top-0.5 left-1 text-[9px] lg:text-xs">🔥</span>
                  )}

                  {/* 道具渲染（圖片與文字分區堆疊，絕不重疊遮字） */}
                  {asset && !isBeingDragged && (
                    <div
                      className={`pointer-events-none relative flex h-[86%] w-[86%] flex-col items-center justify-between overflow-hidden rounded-lg border-2 py-0.5 ${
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
                      <span className={`w-full shrink-0 truncate px-0.5 text-center ${cellSize < 36 ? 'text-[8px]' : 'text-[9px]'} leading-none font-black text-[#4A3525] lg:text-xs`}>
                        {spawner
                          ? spawner.shortLabel ?? spawner.name.slice(0, 2)
                          : `${item?.shortLabel ?? ''} ${item ? `L${item.level}` : ''}`}
                      </span>
                    </div>
                  )}

                  {/* Day 1 點擊工作台提示角標 */}
                  {day1CoachStep === 'spawn' && spawner && !isBeingDragged && (
                    <span className="pointer-events-none absolute -top-2 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#4A3525] bg-[#F4B942] px-1.5 py-0.5 text-[9px] leading-none font-black text-[#4A3525] shadow-sm">
                      點我出料
                    </span>
                  )}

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
                      className="pointer-events-none absolute -top-1 -right-1 z-10 flex h-4 w-4 items-center justify-center rounded-full border border-[#4A3525] bg-[#F4B942] text-[9px] leading-none shadow-sm lg:h-5 lg:w-5 lg:text-xs"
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
          <span className="shrink-0 text-[10px] leading-none font-black text-[#4A3525] lg:text-xs">
            {ghostItem?.shortLabel}
          </span>
          {isOverRecycle && (
            <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-[#4A3525] bg-[#2F6B3D] px-1.5 py-0.5 text-[10px] font-black text-[#FFF8EE] shadow">
              ♻️ 放開回收 +1金
            </span>
          )}
          {!isOverRecycle && dragPreview?.blocked && (
            <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-[#4A3525] bg-[#E85D4A] px-1.5 py-0.5 text-[10px] font-black text-[#FFF8EE] shadow">
              🚫 通道受阻
            </span>
          )}
          {!isOverRecycle && dragPreview?.canDrop && dragPreview.isMerge && dragPreview.touchesVein && (
            <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-[#4A3525] bg-[#F4B942] px-1.5 py-0.5 text-[10px] font-black text-[#4A3525] shadow">
              ✨ 聚靈 ×1.5
            </span>
          )}
        </div>
      )}
    </div>
  );
}
