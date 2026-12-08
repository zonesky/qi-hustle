import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DARK_RECIPES_BY_RESULT_ID,
  ITEMS_BY_ID,
  OBSTACLE_GUIDE_BY_ID,
  TERRAIN_GUIDE_BY_ID,
  TOPPINGS_BY_ID,
  getAssetEntry,
  getUnlockedFeaturesForDay,
  type InspectableObstacle,
  type InspectableTerrain,
} from '../../data';
import {
  findMergeGroupClusters,
  getItemRecipeStats,
} from '../../engine';
import { computeBoardHint, useGameStore } from '../../store/useGameStore';
import type { CompactLevel } from '../../hooks/useViewportLayout';
import type { GridCoord } from '../../types/board';
import { AssetIcon } from '../common/AssetIcon';
import { InfusedSparkSvg, LineIconSvg, SpiritStoneSvg } from '../common/QiIcons';
import { BoardItemSvg } from '../board/BoardItemSvg';
import { ThreeSceneController } from './ThreeSceneController';

export interface ThreeDioramaBoardProps {
  isLandscape: boolean;
  compactLevel: CompactLevel;
}

export function ThreeDioramaBoard({
  isLandscape,
  compactLevel,
}: ThreeDioramaBoardProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<ThreeSceneController | null>(null);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [projections, setProjections] = useState<Map<string, { x: number; y: number }>>(
    () => new Map()
  );
  const [groupSelection, setGroupSelection] = useState<{
    mode: '3_TO_1' | '5_TO_2';
    allClusterCoords: GridCoord[];
    selectedCoords: GridCoord[];
  } | null>(null);

  const board = useGameStore((s) => s.board);
  const rows = useGameStore((s) => s.rows);
  const cols = useGameStore((s) => s.cols);
  const day = useGameStore((s) => s.day);
  const phase = useGameStore((s) => s.phase);
  const starterId = useGameStore((s) => s.starterId);
  const orders = useGameStore((s) => s.orders);
  const recipeLevels = useGameStore((s) => s.recipeLevels);
  const discoveredItemIds = useGameStore((s) => s.discoveredItemIds);
  const inspectedTarget = useGameStore((s) => s.inspectedTarget);
  const hintPair = useGameStore((s) => s.hintPair);
  const feverRemainingMs = useGameStore((s) => s.feverRemainingMs);
  const feverFreeSpawnsLeft = useGameStore((s) => s.feverFreeSpawnsLeft);
  const freeMovesLeft = useGameStore((s) => s.freeMovesLeft);
  const lastActionToast = useGameStore((s) => s.lastActionToast);

  const tapCell = useGameStore((s) => s.tapCell);
  const startDragging = useGameStore((s) => s.startDragging);
  const endDragging = useGameStore((s) => s.endDragging);
  const dropItem = useGameStore((s) => s.dropItem);
  const triggerGroupMerge = useGameStore((s) => s.triggerGroupMerge);
  const clearInspection = useGameStore((s) => s.clearInspection);
  const drinkSpecialBrew = useGameStore((s) => s.drinkSpecialBrew);
  const recycleItem = useGameStore((s) => s.recycleItem);
  const setIs3dMode = useGameStore((s) => s.setIs3dMode);

  const isFeverActive = feverRemainingMs > 0;

  const unlockedFeatures = useMemo(() => getUnlockedFeaturesForDay(day), [day]);
  const canGroupMerge35 = unlockedFeatures.includes('group_merge_3_5');
  const canSpecialBrewSkill = unlockedFeatures.includes('special_brew_skills');
  const discoveredSet = useMemo(() => new Set(discoveredItemIds), [discoveredItemIds]);

  const mergeGroupClusters = useMemo(() => {
    if (!canGroupMerge35 || phase !== 'IDLE') return [];
    return findMergeGroupClusters(board);
  }, [board, canGroupMerge35, phase]);

  const activeHintPair = useMemo(() => {
    if (hintPair && hintPair.length >= 2) return hintPair;
    return computeBoardHint(board);
  }, [board, hintPair]);

  const groupSelectionRef = useRef(groupSelection);
  groupSelectionRef.current = groupSelection;

  // Clear groupSelection if board changes
  useEffect(() => {
    setGroupSelection(null);
  }, [board]);

  // Mount ThreeSceneController once and dispose cleanly on unmount
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let ctrl: ThreeSceneController | null = null;
    try {
      ctrl = new ThreeSceneController(host, {
        onTapCell: (row, col) => {
          const sel = groupSelectionRef.current;
          if (sel) {
            const inCluster = sel.allClusterCoords.some(
              (c) => c.row === row && c.col === col
            );
            if (!inCluster) {
              setGroupSelection(null);
              return;
            }
            const limit = sel.mode === '5_TO_2' ? 5 : 3;
            const existsIdx = sel.selectedCoords.findIndex(
              (c) => c.row === row && c.col === col
            );
            if (existsIdx >= 0) {
              if (sel.selectedCoords.length > 1) {
                setGroupSelection({
                  ...sel,
                  selectedCoords: sel.selectedCoords.filter((_, i) => i !== existsIdx),
                });
              }
            } else if (sel.selectedCoords.length < limit) {
              setGroupSelection({
                ...sel,
                selectedCoords: [...sel.selectedCoords, { row, col }],
              });
            }
            return;
          }
          tapCell(row, col);
        },
        onStartDrag: (row, col) => {
          setGroupSelection(null);
          startDragging(row, col);
        },
        onDrop: (fromRow, fromCol, toRow, toCol) => {
          dropItem(fromRow, fromCol, toRow, toCol);
        },
        onEndDrag: () => {
          endDragging();
        },
        onOverlayProjections: (projMap) => {
          setProjections(projMap);
        },
      });
      controllerRef.current = ctrl;
      setWebglError(null);
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : '無法初始化 WebGL 3D 畫布'
      );
    }

    return () => {
      ctrl?.dispose();
      controllerRef.current = null;
    };
  }, [tapCell, startDragging, dropItem, endDragging]);

  // Sync reactive store state into Three.js scene
  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;

    const clusterCoords: GridCoord[] = [];
    for (const cl of mergeGroupClusters) {
      for (const c of cl.cells) {
        clusterCoords.push(c);
      }
    }

    ctrl.syncState({
      board,
      rows,
      cols,
      starterId,
      orders,
      inspectedTarget: inspectedTarget
        ? { row: inspectedTarget.row, col: inspectedTarget.col }
        : null,
      hintPair: activeHintPair,
      groupSelectionCoords: groupSelection?.selectedCoords ?? [],
      groupClusterCoords: clusterCoords,
    });
  }, [
    board,
    rows,
    cols,
    starterId,
    orders,
    inspectedTarget,
    activeHintPair,
    groupSelection,
    mergeGroupClusters,
  ]);

  const inspectedCell = inspectedTarget
    ? board[inspectedTarget.row]?.[inspectedTarget.col] ?? null
    : null;
  const inspectedDef =
    inspectedTarget && inspectedTarget.itemId
      ? ITEMS_BY_ID[inspectedTarget.itemId]
      : null;
  const inspectedNextDef = inspectedDef?.nextLevelId
    ? ITEMS_BY_ID[inspectedDef.nextLevelId]
    : null;
  const inspectedStats = inspectedDef
    ? getItemRecipeStats(inspectedDef, recipeLevels)
    : null;
  const inspectedSpecialRecipe =
    inspectedTarget && inspectedTarget.itemId && canSpecialBrewSkill
      ? DARK_RECIPES_BY_RESULT_ID[inspectedTarget.itemId] ?? null
      : null;
  const inspectedEmptyGuide =
    inspectedTarget && !inspectedTarget.itemId
      ? inspectedTarget.obstacle && inspectedTarget.obstacle !== 'NONE'
        ? OBSTACLE_GUIDE_BY_ID[inspectedTarget.obstacle as InspectableObstacle] ?? null
        : inspectedTarget.terrain === 'SPIRIT_VEIN' ||
            inspectedTarget.terrain === 'SCORCHED' ||
            inspectedTarget.terrain === 'TOXIC_MIST'
          ? TERRAIN_GUIDE_BY_ID[inspectedTarget.terrain as InspectableTerrain] ?? null
          : null
      : null;

  // Collect projected badges & group-merge buttons
  const overlayBadges: Array<{
    key: string;
    x: number;
    y: number;
    toppings: string[];
    terrainCooldown: number;
  }> = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = board[r]?.[c];
      if (!cell || cell.terrain === 'VOID') continue;
      const pos = projections.get(`${r},${c}`);
      if (!pos) continue;
      const toppings = cell.toppings ?? [];
      const terrainCooldown = cell.terrain !== 'NORMAL' ? (cell.terrainCooldown ?? 0) : 0;
      if (toppings.length > 0 || terrainCooldown > 0) {
        overlayBadges.push({
          key: `${r},${c}`,
          x: pos.x,
          y: pos.y,
          toppings,
          terrainCooldown,
        });
      }
    }
  }

  return (
    <div
      className={`relative flex min-h-0 flex-1 flex-col items-center justify-start overflow-hidden ${
        compactLevel >= 1 ? 'gap-1' : 'gap-1.5 lg:gap-2'
      }`}
    >
      {/* 單一固定高度狀態提示 ＋ 檢視操作列 */}
      <div
        className={`flex h-8 w-full shrink-0 items-center justify-between gap-2 rounded-xl border-2 border-[#4A3525] px-2.5 shadow-[0_2px_0_#C8AD8D,0_4px_0_#4A3525] lg:h-9 lg:px-3 ${
          groupSelection || (lastActionToast && !inspectedTarget)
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
                {groupSelection.mode === '5_TO_2' ? 5 : 3}（點格改選）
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
                  className="qh-sticker-press inline-flex min-h-6 cursor-pointer items-center justify-center rounded-md border border-[#4A3525] bg-[#2F6B3D] px-2 py-0.5 text-xs font-black leading-none text-[#FFF8EE] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  確認合成
                </button>
                <button
                  type="button"
                  onClick={() => setGroupSelection(null)}
                  className="qh-sticker-press inline-flex min-h-6 cursor-pointer items-center justify-center rounded-md border border-[#4A3525] bg-[#FFF8EE] px-2 py-0.5 text-xs font-black leading-none text-[#6E4726]"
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
                <SpiritStoneSvg className="h-3.5 w-3.5 shrink-0" />
                <span className="text-[#2F6B3D] tabular-nums">
                  {inspectedStats.score} 靈石
                </span>
                {inspectedDef.line !== 'dark_cuisine' &&
                  (inspectedNextDef ? (
                    <span className="inline-flex items-center gap-1">
                      <span>→</span>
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
                          <AssetIcon
                            assetKey={getAssetEntry('ui_mystery_q').key}
                            className="h-3.5 w-3.5 shrink-0 object-contain"
                          />
                          <span>???</span>
                        </>
                      )}
                    </span>
                  ) : (
                    <span>· 已滿階</span>
                  ))}
                {inspectedCell?.spiritInfused && (
                  <span className="inline-flex items-center gap-0.5 text-[#B83A2A]">
                    <InfusedSparkSvg className="h-3.5 w-3.5 shrink-0" />
                    <span>×1.5</span>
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
          ) : (
            <p className="qh-type-hud-md truncate font-bold text-[#6E4726]">
              3D 微縮紙雕 · 點擊出料 / 拖曳合成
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
                  className="qh-sticker-press qh-type-tag inline-flex min-h-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#4A3525] bg-[#6C4675] px-2 py-0.5 leading-none text-[#FFF8EE]"
                >
                  🍹 喝掉發動技能
                </button>
              )}
              <button
                type="button"
                onClick={() => recycleItem(inspectedTarget.row, inspectedTarget.col)}
                className="qh-sticker-press qh-type-tag inline-flex min-h-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#4A3525] bg-[#E85D4A] px-2 py-0.5 leading-none text-[#FFF8EE]"
              >
                回收 +1金
              </button>
            </>
          ) : inspectedEmptyGuide && inspectedTarget ? (
            <button
              type="button"
              onClick={clearInspection}
              className="qh-sticker-press qh-type-tag inline-flex min-h-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#4A3525] bg-[#F5E6D3] px-2 py-0.5 leading-none text-[#4A3525]"
            >
              ✕
            </button>
          ) : (
            <>
              <span className="qh-type-tag inline-flex items-center gap-1 rounded-full border border-[#4A3525] bg-[#FFF8EE] px-2 py-0.5 font-black leading-none text-[#4A3525] tabular-nums">
                整理 {freeMovesLeft}/3
              </span>
              {isFeverActive && feverFreeSpawnsLeft > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#4A3525] bg-[#E85D4A] px-2 py-0.5 text-xs font-black leading-none text-[#FFF8EE] tabular-nums">
                  免步 {feverFreeSpawnsLeft}
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {/* 3D WebGL 畫布與對齊疊加層 */}
      <div
        className={`relative min-h-0 w-full flex-1 overflow-hidden rounded-2xl border-[3px] border-[#4A3525] bg-[#F5E6D3] shadow-[0_4px_0_#4A3525] ${
          isLandscape ? 'min-h-[340px]' : 'min-h-[300px]'
        }`}
      >
        {webglError ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center text-[#4A3525]">
            <p className="text-base font-black">WebGL 3D 畫布目前無法使用</p>
            <p className="text-xs font-bold text-[#8C5E35]">{webglError}</p>
            <button
              type="button"
              onClick={() => setIs3dMode(false)}
              className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-xl border-2 border-[#4A3525] bg-[#F4B942] px-4 py-1.5 text-sm font-black leading-none text-[#4A3525]"
            >
              切回 2D 經典模式
            </button>
          </div>
        ) : (
          <>
            <div ref={hostRef} className="h-full w-full" />

            {/* 輕量景深微縮暗角（graceful degradation） */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 56%, rgba(255,248,238,0) 58%, rgba(74,53,37,0.14) 100%)',
              }}
              aria-hidden="true"
            />

            {/* 對齊 3D 格位的 2D 輕量徽章（加料詞條、地形冷卻） */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {overlayBadges.map((b) => (
                <div
                  key={b.key}
                  style={{
                    left: `${b.x}px`,
                    top: `${b.y}px`,
                    transform: 'translate(-50%, -135%)',
                  }}
                  className="absolute flex items-center gap-1"
                >
                  {b.terrainCooldown > 0 && (
                    <span className="rounded-full border border-[#4A3525] bg-[#FFF8EE]/95 px-1.5 py-0.5 text-xs font-black leading-none text-[#4A3525] tabular-nums shadow-sm">
                      冷{b.terrainCooldown}
                    </span>
                  )}
                  {b.toppings.length > 0 && (
                    <span className="rounded-full border border-[#4A3525] bg-[#FFF3C4]/95 px-1.5 py-0.5 text-xs font-black leading-none text-[#4A3525] shadow-sm">
                      {b.toppings
                        .map((tId) => TOPPINGS_BY_ID[tId as keyof typeof TOPPINGS_BY_ID]?.emoji ?? '')
                        .join('')}
                    </span>
                  )}
                </div>
              ))}

              {/* ✨ 3合1 / ✨ 5合2 群組大合成按鈕 */}
              {!groupSelection &&
                mergeGroupClusters.map((cluster) => {
                  const anchor = cluster.anchor;
                  const pos = projections.get(`${anchor.row},${anchor.col}`);
                  if (!pos) return null;
                  const can5 = cluster.cells.length >= 5;
                  return (
                    <div
                      key={`cluster-${anchor.row}-${anchor.col}`}
                      style={{
                        left: `${pos.x}px`,
                        top: `${pos.y}px`,
                        transform: 'translate(-50%, -155%)',
                      }}
                      className="pointer-events-auto absolute flex items-center gap-1"
                    >
                      {can5 && (
                        <button
                          type="button"
                          onClick={() =>
                            setGroupSelection({
                              mode: '5_TO_2',
                              allClusterCoords: cluster.cells,
                              selectedCoords: cluster.consumedCells5,
                            })
                          }
                          className="inline-flex min-h-6 cursor-pointer items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#F4B942] px-2 py-0.5 text-xs font-black leading-none text-[#4A3525] shadow-md"
                        >
                          ✨ 5合2
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setGroupSelection({
                            mode: '3_TO_1',
                            allClusterCoords: cluster.cells,
                            selectedCoords: cluster.consumedCells3,
                          })
                        }
                        className="inline-flex min-h-6 cursor-pointer items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#FFF3C4] px-2 py-0.5 text-xs font-black leading-none text-[#4A3525] shadow-md"
                      >
                        ✨ 3合1
                      </button>
                    </div>
                  );
                })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default ThreeDioramaBoard;
