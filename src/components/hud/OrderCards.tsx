import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { ITEMS_BY_ID, TOPPINGS_BY_ID } from '../../data';
import { getAssetEntry, shouldRenderRealAsset } from '../../data/assetsManifest';
import { audioManager } from '../../audio/audioManager';
import { canFulfillOrder, estimateOrderScore, getItemRecipeStats, type OrderScoreEstimate } from '../../engine';
import type { CustomerOrder, ItemLine } from '../../types/board';
import { BoardItemSvg } from '../board/BoardItemSvg';
import { CustomerAvatarSvg } from './CustomerAvatarSvg';
import { AssetIcon } from '../common/AssetIcon';
import { BountyTagSvg, SpiritStoneSvg } from '../common/QiIcons';
import type { CompactLevel } from '../../hooks/useViewportLayout';

function getSpawnerIdForLine(line: ItemLine | undefined): 'spawner_tea' | 'spawner_alchemy' | null {
  if (line === 'alchemy') return 'spawner_alchemy';
  if (line === 'dark_cuisine') return null;
  return 'spawner_tea';
}

function StampCheckSvg({ className = 'h-3 w-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <circle cx="8" cy="8" r="6.5" fill="#2F6B3D" stroke="#4A3525" strokeWidth="1.5" />
      <path
        d="M5 8.2L7.1 10.3L11.2 5.8"
        stroke="#FFF8EE"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface OrderReqChipProps {
  itemId: string;
  need: number;
  have: number;
  discovered: boolean;
  recipeLevels: Record<string, number>;
  compact?: boolean;
}

function OrderReqChip({
  itemId,
  need,
  have,
  discovered,
  recipeLevels,
  compact = false,
}: OrderReqChipProps) {
  const def = ITEMS_BY_ID[itemId];
  if (!def) return null;

  const isMysteryDark = def.line === 'dark_cuisine' && !discovered;
  const isFulfilled = have >= need;
  const stats = getItemRecipeStats(def, recipeLevels);
  const assetEntry = getAssetEntry(def.assetKey);
  const showRealAsset = !isMysteryDark && shouldRenderRealAsset(assetEntry);

  const lineTint =
    def.line === 'alchemy'
      ? 'bg-[#FCEBD9]'
      : def.line === 'dark_cuisine'
        ? 'bg-[#EFE3F7]'
        : 'bg-[#E8F4DC]';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border border-[#4A3525] ${
        isFulfilled ? 'bg-[#FFF3C4]' : lineTint
      } ${compact ? 'px-1 py-0.5' : 'px-1.5 py-0.5'}`}
    >
      <span
        className={`relative flex shrink-0 items-center justify-center rounded border border-[#4A3525] bg-[#FFF8EE] qh-type-tag ${
          compact ? 'h-6 w-6' : 'h-7 w-7 lg:h-8 lg:w-8'
        }`}
      >
        {isMysteryDark ? (
          <AssetIcon
            assetKey="ui_mystery_q"
            className={compact ? 'h-4 w-4 object-contain' : 'h-5 w-5 object-contain lg:h-6 lg:w-6'}
          />
        ) : showRealAsset ? (
          <img
            src={assetEntry.path}
            alt={def.shortLabel}
            className="h-full w-full rounded object-contain p-0.5"
          />
        ) : (
          <BoardItemSvg
            assetKey={def.assetKey}
            className={compact ? 'h-4 w-4' : 'h-5 w-5 lg:h-6 lg:w-6'}
          />
        )}
        {isFulfilled && (
          <StampCheckSvg className="absolute -top-1 -right-1 h-3.5 w-3.5 drop-shadow-[0_1px_0_#4A3525]" />
        )}
      </span>

      {!isMysteryDark && (
        <span
          className={`qh-tag qh-type-tag rounded border border-[#4A3525] bg-[#FFF8EE] text-[#4A3525] ${
            compact ? 'px-1.5' : 'px-1.5'
          }`}
        >
          Lv.{def.level}
        </span>
      )}

      <span className="qh-type-tag inline-flex items-center justify-center leading-none text-[#4A3525]">
        {isMysteryDark ? (compact ? '神秘料理' : '神秘暗黑料理') : def.shortLabel}
      </span>

      {!isMysteryDark && (
        <span className="qh-type-tag inline-flex items-center justify-center gap-0.5 leading-none font-bold text-[#2F6B3D] tabular-nums">
          <SpiritStoneSvg className="h-3.5 w-3.5 shrink-0" />
          <span>{stats.score}</span>
        </span>
      )}

      <span
        className={`qh-tag qh-type-tag rounded px-1.5 ${
          isFulfilled
            ? 'bg-[#2F6B3D] text-[#FFF8EE]'
            : 'border border-[#4A3525]/35 bg-[#FFF8EE] text-[#8C5E35]'
        }`}
      >
        {Math.min(have, need)}/{need}
      </span>
    </span>
  );
}

function formatRange(minVal: number, maxVal: number): string {
  return minVal !== maxVal ? `${minVal}~${maxVal}` : `${minVal}`;
}

function OrderBreakdownStrip({ est, ready }: { est: OrderScoreEstimate; ready: boolean }) {
  const chipParts: string[] = [`材料 ${est.itemsBaseChips}`];
  if (est.orderBonusChips > 0) chipParts.push(`懸賞 ${est.orderBonusChips}`);
  if (est.maxAddedChips > 0) {
    chipParts.push(`法寶 ${formatRange(est.minAddedChips, est.maxAddedChips)}`);
  }
  const chipsExpr = chipParts.length > 1 ? `(${chipParts.join(' + ')})` : chipParts[0];

  // Build left-to-right multiplier expression with explicit parentheses
  let multExpr = '1';
  let hasUnwrappedAdd = false;
  if (est.recipeBonusMult > 0) {
    multExpr = `1 + ${est.recipeBonusMult}`;
    hasUnwrappedAdd = true;
  }
  for (const step of est.multSteps) {
    const valStr = formatRange(step.minVal, step.maxVal);
    if (step.kind === 'add') {
      multExpr = `${multExpr} + ${valStr}`;
      hasUnwrappedAdd = true;
    } else {
      multExpr = hasUnwrappedAdd ? `(${multExpr}) × ${valStr}` : `${multExpr} × ${valStr}`;
      hasUnwrappedAdd = false;
    }
  }

  const multParts: string[] = [];
  if (est.recipeBonusMult > 0 || est.multSteps.length > 0) {
    const wrapped = hasUnwrappedAdd ? `(${multExpr})` : multExpr;
    multParts.push(`× ${wrapped}`);
  }
  if (est.terrainMult > 1) {
    multParts.push(`× ${est.starterMult > 1 ? '流派/聚靈' : '聚靈'} ${est.terrainMult}`);
  }
  if (est.rushMult > 1) multParts.push(`× 急單 ${est.rushMult}`);
  if (est.feverMult > 1) multParts.push(`× 狂熱 ${est.feverMult}`);

  const totalText = formatRange(est.minScore, est.maxScore);

  return (
    <div className="qh-type-tag mt-1 flex w-full flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-md border border-[#4A3525]/35 bg-[#FFF8EE]/90 px-2 py-0.5 leading-snug text-[#4A3525] tabular-nums">
      <span className="font-bold text-[#8C5E35]">算式:</span>
      <span>{chipsExpr}</span>
      {multParts.length > 0 && <span className="font-bold text-[#B83A2A]">{multParts.join(' ')}</span>}
      <span className="inline-flex items-center gap-0.5 font-black text-[#2F6B3D]">
        <span>= {ready ? '可領' : '預計'} +{totalText}</span>
        <SpiritStoneSvg className="h-3.5 w-3.5 shrink-0" />
      </span>
    </div>
  );
}

function formatEstimateText(est: OrderScoreEstimate, prefix = '預計 '): string {
  return est.hasRandomness && est.minScore !== est.maxScore
    ? `${prefix}+${est.minScore}~${est.maxScore}`
    : `${prefix}+${est.minScore}`;
}

export interface OrderCardsProps {
  isLandscape?: boolean;
  compactLevel?: CompactLevel;
}

export function OrderCards({ isLandscape = false, compactLevel = 0 }: OrderCardsProps) {
  const orders = useGameStore((s) => s.orders);
  const board = useGameStore((s) => s.board);
  const phase = useGameStore((s) => s.phase);
  const jokers = useGameStore((s) => s.jokers);
  const recipeLevels = useGameStore((s) => s.recipeLevels);
  const starterId = useGameStore((s) => s.starterId);
  const stepsLeft = useGameStore((s) => s.stepsLeft);
  const feverRemainingMs = useGameStore((s) => s.feverRemainingMs);
  const teaBrickCharges = useGameStore((s) => s.teaBrickCharges);
  const draggingFrom = useGameStore((s) => s.draggingFrom);
  const dragHoveredOrderId = useGameStore((s) => s.dragHoveredOrderId);
  const selectedOrderId = useGameStore((s) => s.selectedOrderId);
  const discoveredItemIds = useGameStore((s) => s.discoveredItemIds);
  const submitOrder = useGameStore((s) => s.submitOrder);
  const setHighlightedSpawnerId = useGameStore((s) => s.setHighlightedSpawnerId);
  const setSelectedOrderId = useGameStore((s) => s.setSelectedOrderId);
  const [stampFeedback, setStampFeedback] = useState<{ key: number; slotIndex: number | null } | null>(null);
  const stampTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (stampTimerRef.current !== null) {
        window.clearTimeout(stampTimerRef.current);
      }
    };
  }, []);

  const discoveredSet = new Set(discoveredItemIds);

  const counts: Record<string, number> = {};
  for (const row of board) {
    for (const cell of row) {
      if (cell.terrain !== 'VOID' && cell.itemId && !cell.isLocked) {
        counts[cell.itemId] = (counts[cell.itemId] ?? 0) + 1;
      }
    }
  }

  const handleSelectOrder = (orderId: string, primaryItemId: string | undefined) => {
    const next = selectedOrderId === orderId ? null : orderId;
    setSelectedOrderId(next);
    if (!next) {
      setHighlightedSpawnerId(null);
      return;
    }
    const def = primaryItemId ? ITEMS_BY_ID[primaryItemId] : undefined;
    setHighlightedSpawnerId(getSpawnerIdForLine(def?.line));
  };

  const handleServeOrder = (orderId: string, slotIndex: number | null = null) => {
    if (phase !== 'IDLE') return;
    audioManager.playSfx('sfx_coin_cascade');
    setSelectedOrderId(null);
    if (stampTimerRef.current !== null) {
      window.clearTimeout(stampTimerRef.current);
    }
    setStampFeedback({ key: Date.now(), slotIndex });
    stampTimerRef.current = window.setTimeout(() => {
      setStampFeedback(null);
      stampTimerRef.current = null;
    }, 320);
    submitOrder(orderId);
  };

  const isOrderReady = (reqs: { itemId: string; count: number }[]) =>
    reqs.every((req) => (counts[req.itemId] ?? 0) >= req.count);

  const draggedItemId =
    phase === 'DRAGGING' && draggingFrom
      ? board[draggingFrom.row]?.[draggingFrom.col]?.itemId ?? null
      : null;

  const hasPreferredToppingOnBoard = (order: CustomerOrder) => {
    if (!order.preferredTopping) return false;
    const reqIds = new Set(order.requirements.map((r) => r.itemId));
    for (const row of board) {
      for (const cell of row) {
        if (
          cell.terrain !== 'VOID' &&
          !cell.isLocked &&
          cell.obstacle === 'NONE' &&
          cell.itemId &&
          reqIds.has(cell.itemId) &&
          (cell.toppings ?? []).includes(order.preferredTopping)
        ) {
          return true;
        }
      }
    }
    return false;
  };

  const getOrderDropInfo = (order: CustomerOrder) => {
    const isDragHovered = phase === 'DRAGGING' && dragHoveredOrderId === order.id;
    const needsDraggedItem = Boolean(
      draggedItemId && order.requirements.some((r) => r.itemId === draggedItemId)
    );
    const check = canFulfillOrder(
      board,
      order,
      isDragHovered && needsDraggedItem ? draggingFrom : null
    );
    const estimate = estimateOrderScore({
      order,
      matchedCells: check.canFulfill ? check.matchedCells : [],
      board,
      jokers,
      recipeLevels,
      starterId,
      stepsLeft,
      isFeverActive: feverRemainingMs > 0,
      teaBrickActive: teaBrickCharges > 0,
    });
    return {
      isDragHovered,
      needsDraggedItem,
      ready: check.canFulfill,
      estimate,
    };
  };

  const mobilePrimaryOrder =
    orders.find((o) => o.id === selectedOrderId) ??
    orders.find((o) => isOrderReady(o.requirements)) ??
    orders.find((o) => (o.rushStepsLeft ?? 0) > 0) ??
    orders[0];
  const mobileSecondaryOrders = orders.filter((o) => o.id !== mobilePrimaryOrder?.id);

  const isTight = compactLevel >= 1;
  const isUltraCompactPortrait = !isLandscape && compactLevel >= 2;

  return (
    <section
      className={`flex flex-col ${
        isLandscape
          ? `shrink-0 ${isTight ? 'gap-1' : 'gap-1.5 lg:gap-2'}`
          : isTight
            ? 'gap-1'
            : 'gap-1.5'
      }`}
    >
      {/* 橫向雙欄端（isLandscape）：整齊雙層紙雕訂單卡 */}
      <div
        className={
          isLandscape
            ? `flex flex-1 flex-col justify-start overflow-y-auto pb-1 ${isTight ? 'gap-1.5 pt-0.5' : 'gap-2 pt-0.5'}`
            : 'hidden'
        }
      >
        {orders.map((order, idx) => {
          const { isDragHovered, needsDraggedItem, ready, estimate } = getOrderDropInfo(order);
          const isSelected = selectedOrderId === order.id;
          const isStamping = stampFeedback?.slotIndex === idx;
          const hasRush = (order.rushStepsLeft ?? 0) > 0;
          const primaryReq = order.requirements[0];

          const dragRingClass = isDragHovered
            ? needsDraggedItem && ready
              ? 'scale-[1.02] bg-[#FFF3C4] ring-3 ring-[#2F6B3D]'
              : 'bg-[#FDECEA] ring-2 ring-[#B83A2A]'
            : needsDraggedItem && ready
              ? 'animate-ready-bounce bg-[#FFFDF2] ring-2 ring-dashed ring-[#F4B942]'
              : ready
                ? 'animate-ready-bounce bg-[#FFFDF2] ring-2 ring-[#F4B942]'
                : '';

          return (
            <div key={order.id} className="relative">
              <article
                data-order-drop-id={order.id}
                onClick={() => handleSelectOrder(order.id, primaryReq?.itemId)}
                style={{
                  borderStyle: 'solid',
                  borderWidth: isTight ? '6px' : '8px',
                  borderImageSource: `url(${getAssetEntry('ui_order_card_bg').path})`,
                  borderImageSlice: '26 fill',
                  borderImageRepeat: 'stretch',
                }}
                className={`relative flex cursor-pointer flex-col bg-transparent drop-shadow-[0_3px_0_rgba(74,53,37,0.32)] transition ${
                  isTight ? 'px-1.5 py-0.5' : 'px-2 py-1 lg:px-2.5 lg:py-1'
                } ${dragRingClass} ${
                  isSelected && !isDragHovered ? 'ring-2 ring-[#E85D4A]' : ''
                }`}
              >

              {/* 出餐紅印蓋章動畫 */}
              {isStamping && stampFeedback && (
                <div
                  key={stampFeedback.key}
                  aria-hidden="true"
                  className="animate-stamp-slam pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
                >
                  <span className="rounded-lg border-3 border-[#B83A2A] bg-[#FFF8EE]/90 px-3 py-0.5 text-sm font-black tracking-widest text-[#B83A2A]">
                    已出餐!
                  </span>
                </div>
              )}

              <div className="flex w-full items-center justify-between gap-1.5 lg:gap-2">
                <div className="flex min-w-0 items-center gap-1.5 lg:gap-2">
                  <div
                    className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-[#4A3525] bg-[#F7EFE2] shadow-[0_2px_0_#4A3525] ${
                      isTight ? 'h-9 w-9' : 'h-11 w-11 lg:h-12 lg:w-12'
                    }`}
                  >
                    <CustomerAvatarSvg customerName={order.customerName} size={isTight ? 32 : 42} />
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className={`font-black leading-none text-[#4A3525] ${isTight ? 'text-xs' : 'text-sm'}`}>
                        {order.customerName}
                      </h3>
                      {hasRush && (
                        <span className="qh-tag qh-type-tag rounded-full border-2 border-[#4A3525] bg-[#B83A2A] text-[#FFF8EE]">
                          <AssetIcon assetKey="ui_fever_flame" className="h-4 w-4 shrink-0 object-contain" />
                          <span>急單 {order.rushStepsLeft}步</span>
                        </span>
                      )}
                      <span
                        className={`qh-tag qh-type-tag rounded-full border border-[#4A3525] tabular-nums ${
                          ready ? 'bg-[#FFF3C4] text-[#2F6B3D]' : 'bg-[#E6F4F9] text-[#4A3525]'
                        }`}
                      >
                        <SpiritStoneSvg className="h-3.5 w-3.5 shrink-0" />
                        <span>{formatEstimateText(estimate, ready ? '可領 ' : '預計 ')}</span>
                      </span>
                      {order.bonusChips > 0 && (
                        <span className="qh-tag qh-type-tag rounded-full border border-[#4A3525] bg-[#FCEBD9] text-[#8C5E35] tabular-nums">
                          <BountyTagSvg className="h-3.5 w-3.5 shrink-0" />
                          <span>懸賞 +{order.bonusChips}</span>
                        </span>
                      )}
                      {order.preferredTopping && TOPPINGS_BY_ID[order.preferredTopping] && (() => {
                        const wishDef = TOPPINGS_BY_ID[order.preferredTopping!];
                        const wishMatched = hasPreferredToppingOnBoard(order);
                        return (
                          <span
                            className={`qh-tag qh-type-tag rounded-full border border-[#4A3525] tabular-nums ${
                              wishMatched
                                ? 'bg-[#DDF5D5] text-[#2F6B3D] ring-1 ring-[#5C8D4A]'
                                : 'bg-[#FFF3C4] text-[#8C5E35]'
                            }`}
                          >
                            <span>
                              許願 {wishDef.emoji}
                              {wishDef.name} ×1.4 +1金
                            </span>
                          </span>
                        );
                      })()}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1 lg:mt-1 lg:gap-1.5">
                      {order.requirements.map((req) => (
                        <OrderReqChip
                          key={req.itemId}
                          itemId={req.itemId}
                          need={req.count}
                          have={counts[req.itemId] ?? 0}
                          discovered={discoveredSet.has(req.itemId)}
                          recipeLevels={recipeLevels}
                          compact={isTight}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {ready ? (
                  <button
                    type="button"
                    disabled={phase !== 'IDLE'}
                    aria-label="出餐"
                    title="點擊出餐"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleServeOrder(order.id, idx);
                    }}
                    className={`relative shrink-0 cursor-pointer bg-transparent p-0 transition-transform hover:scale-105 active:scale-95 disabled:opacity-50 ${
                      isTight ? 'h-9 w-9' : 'h-10 w-10 lg:h-12 lg:w-12'
                    }`}
                  >
                    <AssetIcon
                      assetKey="ui_stamp_deliver"
                      className="h-full w-full object-contain drop-shadow-[0_2px_2px_rgba(74,53,37,0.35)]"
                    />
                  </button>
                ) : (
                  <span
                    className={`qh-tag qh-type-tag shrink-0 rounded-lg border-2 border-dashed border-[#8C5E35]/55 bg-[#F7EFE2] text-[#8C5E35] ${
                      isTight ? 'px-2 py-0.5' : 'px-2.5 py-1'
                    }`}
                  >
                    備料中
                  </span>
                )}
              </div>

              {isSelected && <OrderBreakdownStrip est={estimate} ready={ready} />}
            </article>
            </div>
          );
        })}
      </div>

      {/* 直式端（!isLandscape）：上方 1 張主力鋸齒掛單 ＋ 下方 2 欄精簡紙條 */}
      <div className={isLandscape ? 'hidden' : 'flex flex-col gap-1.5 pb-0.5'}>
        {mobilePrimaryOrder && (() => {
          const { isDragHovered, needsDraggedItem, ready, estimate } =
            getOrderDropInfo(mobilePrimaryOrder);
          const hasRush = (mobilePrimaryOrder.rushStepsLeft ?? 0) > 0;
          const primaryReq = mobilePrimaryOrder.requirements[0];
          const isStamping = stampFeedback !== null;

          const mobileDragClass = isDragHovered
            ? needsDraggedItem && ready
              ? 'scale-[1.01] bg-[#FFF3C4] ring-3 ring-[#2F6B3D]'
              : 'bg-[#FDECEA] ring-2 ring-[#B83A2A]'
            : ready
              ? 'animate-ready-bounce bg-[#FFFDF2] ring-2 ring-[#F4B942]'
              : '';

          return (
            <article
              data-order-drop-id={mobilePrimaryOrder.id}
              onClick={() => handleSelectOrder(mobilePrimaryOrder.id, primaryReq?.itemId)}
              style={{
                borderStyle: 'solid',
                borderWidth: '8px',
                borderImageSource: `url(${getAssetEntry('ui_order_card_bg').path})`,
                borderImageSlice: '26 fill',
                borderImageRepeat: 'stretch',
              }}
              className={`relative flex cursor-pointer flex-col bg-transparent px-1.5 py-0.5 drop-shadow-[0_2px_0_rgba(74,53,37,0.3)] transition ${mobileDragClass} ${
                selectedOrderId === mobilePrimaryOrder.id && !isDragHovered ? 'ring-2 ring-[#E85D4A]' : ''
              }`}
            >
              {isStamping && stampFeedback && (
                <div
                  key={stampFeedback.key}
                  aria-hidden="true"
                  className="animate-stamp-slam pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
                >
                  <span className="rounded-md border-2 border-[#B83A2A] bg-[#FFF8EE]/90 px-2 py-0.5 text-xs font-black text-[#B83A2A]">
                    已出餐!
                  </span>
                </div>
              )}

              <div className="flex w-full items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md border-2 border-[#4A3525] bg-[#F7EFE2]">
                    <CustomerAvatarSvg customerName={mobilePrimaryOrder.customerName} size={28} />
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <div className="flex flex-wrap items-center gap-1">
                      <h3 className="truncate text-xs font-black text-[#4A3525]">
                        {mobilePrimaryOrder.customerName}
                      </h3>
                      {hasRush && (
                        <span className="qh-tag qh-type-tag shrink-0 rounded-full border border-[#4A3525] bg-[#B83A2A] px-1.5 text-[#FFF8EE]">
                          <AssetIcon assetKey="ui_fever_flame" className="h-4 w-4 shrink-0 object-contain" />
                          <span>急單</span>
                        </span>
                      )}
                      <span
                        className={`qh-tag qh-type-tag shrink-0 rounded-full border border-[#4A3525] px-1.5 tabular-nums ${
                          ready ? 'bg-[#FFF3C4] text-[#2F6B3D]' : 'bg-[#E6F4F9] text-[#4A3525]'
                        }`}
                      >
                        <SpiritStoneSvg className="h-3.5 w-3.5 shrink-0" />
                        <span>{formatEstimateText(estimate, ready ? '可領 ' : '預計 ')}</span>
                      </span>
                      {mobilePrimaryOrder.bonusChips > 0 && (
                        <span className="qh-tag qh-type-tag shrink-0 rounded-full border border-[#4A3525] bg-[#FCEBD9] px-1.5 text-[#8C5E35] tabular-nums">
                          <BountyTagSvg className="h-3.5 w-3.5 shrink-0" />
                          <span>懸賞+{mobilePrimaryOrder.bonusChips}</span>
                        </span>
                      )}
                      {mobilePrimaryOrder.preferredTopping && TOPPINGS_BY_ID[mobilePrimaryOrder.preferredTopping] && (() => {
                        const wishDef = TOPPINGS_BY_ID[mobilePrimaryOrder.preferredTopping!];
                        const wishMatched = hasPreferredToppingOnBoard(mobilePrimaryOrder);
                        return (
                          <span
                            className={`qh-tag qh-type-tag shrink-0 rounded-full border border-[#4A3525] px-1.5 tabular-nums ${
                              wishMatched
                                ? 'bg-[#DDF5D5] text-[#2F6B3D] ring-1 ring-[#5C8D4A]'
                                : 'bg-[#FFF3C4] text-[#8C5E35]'
                            }`}
                          >
                            <span>
                              許願 {wishDef.emoji}
                              {wishDef.name} ×1.4 +1金
                            </span>
                          </span>
                        );
                      })()}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1">
                      {mobilePrimaryOrder.requirements.map((req) => (
                        <OrderReqChip
                          key={req.itemId}
                          itemId={req.itemId}
                          need={req.count}
                          have={counts[req.itemId] ?? 0}
                          discovered={discoveredSet.has(req.itemId)}
                          recipeLevels={recipeLevels}
                          compact
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {ready ? (
                  <button
                    type="button"
                    disabled={phase !== 'IDLE'}
                    aria-label="出餐"
                    title="點擊出餐"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleServeOrder(mobilePrimaryOrder.id);
                    }}
                    className="relative h-9 w-9 shrink-0 cursor-pointer bg-transparent p-0 transition-transform active:scale-95 disabled:opacity-50"
                  >
                    <AssetIcon
                      assetKey="ui_stamp_deliver"
                      className="h-full w-full object-contain drop-shadow-[0_2px_2px_rgba(74,53,37,0.35)]"
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="shrink-0 rounded-lg border-2 border-dashed border-[#8C5E35]/55 bg-[#F7EFE2] px-2.5 py-1 text-xs font-black text-[#8C5E35]"
                  >
                    備料
                  </button>
                )}
              </div>

              {selectedOrderId === mobilePrimaryOrder.id && (
                <OrderBreakdownStrip est={estimate} ready={ready} />
              )}
            </article>
          );
        })()}

        {mobileSecondaryOrders.length > 0 && (
          isUltraCompactPortrait ? (
            <div className="flex items-center gap-1 overflow-x-auto">
              {mobileSecondaryOrders.map((order) => {
                const { isDragHovered, needsDraggedItem, ready, estimate } =
                  getOrderDropInfo(order);
                const primaryReq = order.requirements[0];
                const def = primaryReq ? ITEMS_BY_ID[primaryReq.itemId] : undefined;
                const isMysteryDark =
                  def?.line === 'dark_cuisine' && !discoveredSet.has(def.id);
                const have = primaryReq ? counts[primaryReq.itemId] ?? 0 : 0;
                const need = primaryReq?.count ?? 1;

                return (
                  <button
                    key={order.id}
                    type="button"
                    data-order-drop-id={order.id}
                    onClick={() => handleSelectOrder(order.id, primaryReq?.itemId)}
                    className={`qh-type-tag flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-1 rounded-md border border-[#4A3525] px-1.5 py-1 leading-none transition ${
                      isDragHovered
                        ? needsDraggedItem && ready
                          ? 'bg-[#FFF3C4] text-[#2F6B3D] ring-2 ring-[#2F6B3D]'
                          : 'bg-[#FDECEA] text-[#B83A2A] ring-2 ring-[#B83A2A]'
                        : ready
                          ? 'bg-[#FFF3C4] text-[#2F6B3D]'
                          : 'bg-[#FFFDF7] text-[#4A3525]'
                    }`}
                  >
                    <span className="truncate font-black">{order.customerName}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 leading-none tabular-nums">
                      {ready && estimate ? (
                        <>
                          <StampCheckSvg className="h-4 w-4 shrink-0" />
                          <span>{formatEstimateText(estimate, '')}</span>
                        </>
                      ) : isMysteryDark ? (
                        <>
                          <AssetIcon assetKey="ui_mystery_q" className="h-4 w-4 shrink-0 object-contain" />
                          <span>神秘</span>
                        </>
                      ) : (
                        `L${def?.level ?? '?'} ${Math.min(have, need)}/${need}`
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              {mobileSecondaryOrders.map((order) => {
                const { isDragHovered, needsDraggedItem, ready, estimate } =
                  getOrderDropInfo(order);
                const primaryReq = order.requirements[0];
                const def = primaryReq ? ITEMS_BY_ID[primaryReq.itemId] : undefined;
                const isMysteryDark =
                  def?.line === 'dark_cuisine' && !discoveredSet.has(def.id);
                const have = primaryReq ? counts[primaryReq.itemId] ?? 0 : 0;
                const need = primaryReq?.count ?? 1;
                const extraReqs = order.requirements.length - 1;

                return (
                  <button
                    key={order.id}
                    type="button"
                    data-order-drop-id={order.id}
                    onClick={() => handleSelectOrder(order.id, primaryReq?.itemId)}
                    className={`qh-sticker-shadow-sm flex min-w-0 cursor-pointer items-center gap-1.5 rounded-lg border-2 border-[#4A3525] px-1.5 py-1 text-left transition ${
                      isDragHovered
                        ? needsDraggedItem && ready
                          ? 'bg-[#FFF3C4] ring-2 ring-[#2F6B3D]'
                          : 'bg-[#FDECEA] ring-2 ring-[#B83A2A]'
                        : ready
                          ? 'bg-[#FFF3C4]'
                          : 'bg-[#FFFDF7]'
                    }`}
                  >
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded border border-[#4A3525] bg-[#F7EFE2]">
                      <CustomerAvatarSvg customerName={order.customerName} size={22} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="qh-type-tag truncate text-[#4A3525]">
                        {order.customerName}{' '}
                        <span className="text-[#E85D4A] tabular-nums">
                          {formatEstimateText(estimate, '')}
                        </span>
                      </p>
                      <p className="qh-type-tag mt-0.5 flex items-center gap-1 truncate text-[#8C5E35]">
                        {ready ? (
                          <span className="inline-flex items-center gap-1 leading-none text-[#2F6B3D]">
                            <StampCheckSvg className="h-4 w-4 shrink-0" />
                            <span>可出餐</span>
                          </span>
                        ) : isMysteryDark ? (
                          <span className="inline-flex items-center gap-1 leading-none text-[#7B4B94]">
                            <AssetIcon assetKey="ui_mystery_q" className="h-4 w-4 shrink-0 object-contain" />
                            <span>神秘料理</span>
                          </span>
                        ) : (
                          <>
                            {def && (
                              <BoardItemSvg
                                assetKey={def.assetKey}
                                className="h-4 w-4 shrink-0"
                              />
                            )}
                            <span className="truncate text-[#4A3525]">
                              Lv.{def?.level ?? '?'} {def?.shortLabel ?? ''}
                            </span>
                            <span className="shrink-0 tabular-nums">
                              {Math.min(have, need)}/{need}
                              {extraReqs > 0 ? `+${extraReqs}` : ''}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        )}
      </div>
    </section>
  );
}
