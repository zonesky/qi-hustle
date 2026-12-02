import { useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { ITEMS, ITEMS_BY_ID } from '../../data';
import { audioManager } from '../../audio/audioManager';
import type { ItemLine } from '../../types/board';
import { CustomerAvatarSvg } from './CustomerAvatarSvg';

function getLineVisuals(line: ItemLine | undefined): {
  icon: string;
  spawnerId: 'spawner_tea' | 'spawner_alchemy' | null;
  spawnerLabel: string;
} {
  if (line === 'alchemy') {
    return {
      icon: '🔥',
      spawnerId: 'spawner_alchemy',
      spawnerLabel: '丹爐',
    };
  }
  if (line === 'dark_cuisine') {
    return {
      icon: '💀',
      spawnerId: null,
      spawnerLabel: '茶灶+丹爐',
    };
  }
  return {
    icon: '🫖',
    spawnerId: 'spawner_tea',
    spawnerLabel: '茶灶',
  };
}

function buildCompactReqText(
  reqs: { itemId: string; count: number }[],
  discoveredSet: Set<string>
): string {
  const first = reqs[0];
  if (!first) return '';
  const def = ITEMS_BY_ID[first.itemId];
  if (!def) return first.itemId;
  const visuals = getLineVisuals(def.line);
  if (def.line === 'dark_cuisine') {
    return `${visuals.spawnerLabel} → ${discoveredSet.has(def.id) ? def.shortLabel : '???'}${first.count > 1 ? ` ×${first.count}` : ''}`;
  }
  const chain = ITEMS.filter((it) => it.line === def.line && it.level <= def.level)
    .sort((a, b) => a.level - b.level)
    .map((it) => `${it.shortLabel} Lv.${it.level}`);
  const suffix = first.count > 1 ? ` ×${first.count}` : '';
  const extra = reqs.length > 1 ? ` +${reqs.length - 1}項` : '';
  return `${visuals.spawnerLabel} → ${chain.join(' → ')}${suffix}${extra}`;
}

export function OrderCards() {
  const orders = useGameStore((s) => s.orders);
  const board = useGameStore((s) => s.board);
  const phase = useGameStore((s) => s.phase);
  const discoveredItemIds = useGameStore((s) => s.discoveredItemIds);
  const submitOrder = useGameStore((s) => s.submitOrder);
  const setHighlightedSpawnerId = useGameStore((s) => s.setHighlightedSpawnerId);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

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
    setHighlightedSpawnerId(getLineVisuals(def?.line).spawnerId);
  };

  // 手機版：選定主力顯示卡（優先已選中 > 可交單 > 急單 > 第一張）
  const isOrderReady = (reqs: { itemId: string; count: number }[]) =>
    reqs.every((req) => (counts[req.itemId] ?? 0) >= req.count);

  const mobilePrimaryOrder =
    orders.find((o) => o.id === selectedOrderId) ??
    orders.find((o) => isOrderReady(o.requirements)) ??
    orders.find((o) => (o.rushStepsLeft ?? 0) > 0) ??
    orders[0];
  const mobileSecondaryOrders = orders.filter((o) => o.id !== mobilePrimaryOrder?.id);

  return (
    <section className="flex flex-col gap-1.5 bg-[#E8D5BE] p-1.5 lg:min-h-0 lg:flex-1 lg:justify-between lg:p-2">
      {/* 桌機端：麻繩掛單架標題列 */}
      <div className="hidden items-center justify-between px-1 lg:flex">
        <span className="inline-flex items-center gap-1 rounded border border-[#4A3525] bg-[#C89B6E] px-2 py-0.5 text-xs font-black text-[#4A3525]">
          <span>🧾</span>
          <span>櫃台掛單架</span>
        </span>
        <div className="mx-2 flex-1 border-b-2 border-dashed border-[#4A3525]/45" />
        <span className="font-mono text-xs font-bold tabular-nums text-[#4A3525]">
          {orders.length} 張待出餐
        </span>
      </div>

      {/* 桌機端（>=1024px）：3 張橫向掛單卡 */}
      <div className="hidden flex-1 flex-col justify-between gap-1.5 overflow-y-auto lg:flex">
        {orders.map((order, idx) => {
          const ready = isOrderReady(order.requirements);
          const isSelected = selectedOrderId === order.id;
          const hasRush = (order.rushStepsLeft ?? 0) > 0;
          const primaryReq = order.requirements[0];
          const pathText = buildCompactReqText(order.requirements, discoveredSet);

          return (
            <article
              key={order.id}
              onClick={() => handleSelectOrder(order.id, primaryReq?.itemId)}
              className={`qh-sticker-shadow-sm relative flex cursor-pointer items-center justify-between gap-2 rounded-xl border-2 p-2 transition ${
                isSelected
                  ? 'border-[#E85D4A] bg-[#FFF3C4]'
                  : ready
                    ? 'border-[#4A3525] bg-[#FFF3C4]'
                    : 'border-[#4A3525] bg-[#FFF8EE]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute -top-1.5 left-6 h-2 w-7 rounded-sm ${
                  idx % 2 === 0 ? 'qh-washi-tape -rotate-3' : 'qh-washi-tape-mint rotate-2'
                }`}
              />
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-[#4A3525] bg-[#F7EFE2]">
                  <CustomerAvatarSvg customerName={order.customerName} size={38} />
                </div>
                <div className="flex min-w-0 flex-col">
                  <div className="flex flex-wrap items-center gap-1">
                    <h3 className="text-sm font-black text-[#4A3525]">{order.customerName}</h3>
                    {hasRush && (
                      <span className="inline-flex items-center gap-0.5 rounded-full border-2 border-[#4A3525] bg-[#B83A2A] px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[#FFF8EE]">
                        🔥急單 {order.rushStepsLeft}步
                      </span>
                    )}
                    <span className="inline-flex items-center rounded-full border border-[#4A3525] bg-[#A8D8EA] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-[#4A3525]">
                      +{order.bonusChips} 靈石
                    </span>
                  </div>
                  <p className="truncate text-xs font-bold text-[#8C5E35]">{pathText}</p>
                </div>
              </div>

              {ready ? (
                <button
                  type="button"
                  disabled={phase !== 'IDLE'}
                  onClick={(e) => {
                    e.stopPropagation();
                    audioManager.playSfx('sfx_coin_cascade');
                    setSelectedOrderId(null);
                    submitOrder(order.id);
                  }}
                  className="qh-sticker-shadow-sm qh-sticker-press shrink-0 cursor-pointer rounded-lg border-2 border-[#4A3525] bg-[#B83A2A] px-3 py-1.5 text-xs font-black text-[#FFF8EE] hover:bg-[#E85D4A] disabled:opacity-50"
                >
                  交單！
                </button>
              ) : (
                <span className="shrink-0 rounded-lg border-2 border-[#4A3525] bg-[#E8D5BE] px-2.5 py-1 text-xs font-bold text-[#8C5E35]">
                  備料中
                </span>
              )}
            </article>
          );
        })}
      </div>

      {/* 手機端（<1024px）：1:1 Stitch（上方 1 張主力掛單 ＋ 下方 2 欄精簡卡） */}
      <div className="flex flex-col gap-1 lg:hidden">
        {mobilePrimaryOrder && (() => {
          const ready = isOrderReady(mobilePrimaryOrder.requirements);
          const hasRush = (mobilePrimaryOrder.rushStepsLeft ?? 0) > 0;
          const primaryReq = mobilePrimaryOrder.requirements[0];
          const pathText = buildCompactReqText(mobilePrimaryOrder.requirements, discoveredSet);

          return (
            <article
              onClick={() => handleSelectOrder(mobilePrimaryOrder.id, primaryReq?.itemId)}
              className={`qh-sticker-shadow-sm flex cursor-pointer items-center justify-between gap-1.5 rounded-lg border-2 border-[#4A3525] px-2 py-1 ${
                ready ? 'bg-[#FFF3C4]' : 'bg-[#FFF8EE]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md border-2 border-[#4A3525] bg-[#F7EFE2]">
                  <CustomerAvatarSvg customerName={mobilePrimaryOrder.customerName} size={26} />
                </div>
                <div className="flex min-w-0 flex-col">
                  <div className="flex items-center gap-1">
                    <h3 className="truncate text-xs font-black text-[#4A3525]">
                      {mobilePrimaryOrder.customerName}
                    </h3>
                    {hasRush && (
                      <span className="shrink-0 rounded-full border border-[#4A3525] bg-[#B83A2A] px-1.5 py-0.5 text-[10px] font-black text-[#FFF8EE]">
                        急單
                      </span>
                    )}
                    <span className="shrink-0 rounded-full border border-[#4A3525] bg-[#A8D8EA] px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[#4A3525]">
                      +{mobilePrimaryOrder.bonusChips}
                    </span>
                  </div>
                  <p className="truncate text-[11px] font-bold text-[#8C5E35]">{pathText}</p>
                </div>
              </div>

              <button
                type="button"
                disabled={!ready || phase !== 'IDLE'}
                onClick={(e) => {
                  e.stopPropagation();
                  audioManager.playSfx('sfx_coin_cascade');
                  setSelectedOrderId(null);
                  submitOrder(mobilePrimaryOrder.id);
                }}
                className={`qh-sticker-press shrink-0 rounded-lg border-2 border-[#4A3525] px-2.5 py-1 text-xs font-black ${
                  ready
                    ? 'qh-sticker-shadow-sm cursor-pointer bg-[#B83A2A] text-[#FFF8EE]'
                    : 'bg-[#E8D5BE] text-[#8C5E35] opacity-75'
                }`}
              >
                {ready ? '交單！' : '備料'}
              </button>
            </article>
          );
        })()}

        {mobileSecondaryOrders.length > 0 && (
          <div className="grid grid-cols-2 gap-1">
            {mobileSecondaryOrders.map((order) => {
              const ready = isOrderReady(order.requirements);
              const primaryReq = order.requirements[0];
              const def = primaryReq ? ITEMS_BY_ID[primaryReq.itemId] : undefined;

              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => handleSelectOrder(order.id, primaryReq?.itemId)}
                  className={`flex min-w-0 cursor-pointer items-center gap-1.5 rounded-lg border-2 border-[#4A3525] px-1.5 py-1 text-left ${
                    ready ? 'bg-[#FFF3C4]' : 'bg-[#FFF8EE]'
                  }`}
                >
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded border border-[#4A3525] bg-[#F7EFE2]">
                    <CustomerAvatarSvg customerName={order.customerName} size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-black text-[#4A3525]">
                      {order.customerName}{' '}
                      <span className="font-mono text-[#E85D4A] tabular-nums">
                        +{order.bonusChips}
                      </span>
                    </p>
                    <p className="truncate text-[10px] font-bold text-[#8C5E35]">
                      {ready ? '✅ 可交單' : `Lv.${def?.level ?? '?'} ${def?.shortLabel ?? ''}`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
