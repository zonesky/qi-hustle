import { useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { ITEMS, ITEMS_BY_ID } from '../../data';
import { audioManager } from '../../audio/audioManager';
import type { ItemLine } from '../../types/board';

function getLineVisuals(line: ItemLine | undefined): {
  icon: string;
  pillClass: string;
  spawnerId: 'spawner_tea' | 'spawner_alchemy' | null;
  spawnerLabel: string;
} {
  if (line === 'alchemy') {
    return {
      icon: '🔥',
      pillClass: 'border-[#8C5E35] bg-[#FCEBD9] text-[#6B3A18]',
      spawnerId: 'spawner_alchemy',
      spawnerLabel: '🔥丹爐',
    };
  }
  if (line === 'dark_cuisine') {
    return {
      icon: '💀',
      pillClass: 'border-[#7B4B94] bg-[#EFE3F7] text-[#4A255E]',
      spawnerId: null,
      spawnerLabel: '🫖+🔥',
    };
  }
  return {
    icon: '🫖',
    pillClass: 'border-[#2F6B3D] bg-[#E8F4DC] text-[#2F4F24]',
    spawnerId: 'spawner_tea',
    spawnerLabel: '🫖茶灶',
  };
}

function buildMergePathText(
  itemId: string,
  discoveredSet: Set<string>
): string {
  const def = ITEMS_BY_ID[itemId];
  if (!def) return '';
  if (def.line === 'dark_cuisine') {
    const label = discoveredSet.has(def.id)
      ? `${def.emoji}${def.shortLabel}`
      : '❓???';
    return `🫖茶灶 + 🔥丹爐 → ${label}`;
  }
  const chain = ITEMS.filter(
    (it) => it.line === def.line && it.level <= def.level
  ).sort((a, b) => a.level - b.level);
  const visuals = getLineVisuals(def.line);
  const steps = chain.map((it) =>
    discoveredSet.has(it.id) ? `${it.emoji}Lv.${it.level}` : `❓Lv.${it.level}(???)`
  );
  return `${visuals.spawnerLabel} → ${steps.join(' → ')}`;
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

  // Count unlocked items on board
  const counts: Record<string, number> = {};
  for (const row of board) {
    for (const cell of row) {
      if (cell.terrain !== 'VOID' && cell.itemId && !cell.isLocked) {
        counts[cell.itemId] = (counts[cell.itemId] ?? 0) + 1;
      }
    }
  }

  const handleToggleOrder = (orderId: string, primaryItemId: string | undefined) => {
    if (selectedOrderId === orderId) {
      setSelectedOrderId(null);
      setHighlightedSpawnerId(null);
      return;
    }
    setSelectedOrderId(orderId);
    const def = primaryItemId ? ITEMS_BY_ID[primaryItemId] : undefined;
    const visuals = getLineVisuals(def?.line);
    setHighlightedSpawnerId(visuals.spawnerId);
  };

  return (
    <section className="grid grid-cols-3 gap-1.5 px-2 py-1 lg:col-start-1 lg:row-start-3 lg:min-h-0 lg:grid-cols-1 lg:content-start lg:gap-2.5 lg:overflow-y-auto lg:px-0 lg:py-0">
      {orders.map((order) => {
        const ready = order.requirements.every(
          (req) => (counts[req.itemId] ?? 0) >= req.count
        );
        const isSelected = selectedOrderId === order.id;
        const hasRush = (order.rushStepsLeft ?? 0) > 0;
        const primaryReq = order.requirements[0];

        return (
          <div
            key={order.id}
            onClick={() => handleToggleOrder(order.id, primaryReq?.itemId)}
            className={`qh-sticker-shadow-sm flex cursor-pointer flex-col justify-between rounded-xl border-2 p-1.5 transition lg:p-2.5 ${
              isSelected
                ? 'border-[#E85D4A] bg-[#FFF3C4]'
                : ready
                  ? 'border-[#4A3525] bg-[#FFF3C4]'
                  : 'border-[#4A3525] bg-[#FFF8EE]'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="truncate text-[11px] font-black text-[#4A3525] lg:text-sm">
                {order.customerName}
              </span>
              <span className="shrink-0 font-mono text-[10px] font-bold tabular-nums text-[#E85D4A] lg:text-xs">
                +{order.bonusChips}
              </span>
            </div>

            {hasRush && (
              <div className="mt-0.5 flex items-center">
                <span className="rounded-md border border-[#4A3525] bg-[#F4B942] px-1 py-0.5 font-mono text-[9px] font-bold tabular-nums text-[#4A3525] lg:px-1.5 lg:text-xs">
                  ⚡急單 {order.rushStepsLeft}步內 ×{order.rushMult ?? 1.5}
                </span>
              </div>
            )}

            <div className="my-1 flex flex-wrap items-center gap-1 lg:my-1.5 lg:gap-1.5">
              {order.requirements.map((req) => {
                const def = ITEMS_BY_ID[req.itemId];
                const have = counts[req.itemId] ?? 0;
                const ok = have >= req.count;
                const visuals = getLineVisuals(def?.line);
                const pillLabel =
                  def?.line === 'dark_cuisine'
                    ? `${visuals.icon} 黑暗 ${def.shortLabel}`
                    : `${visuals.icon} Lv.${def?.level ?? '?'} ${def?.shortLabel ?? req.itemId}`;

                return (
                  <span
                    key={req.itemId}
                    className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[10px] font-bold lg:gap-1 lg:px-2 lg:py-0.5 lg:text-xs ${
                      ok
                        ? 'border-[#4A3525] bg-[#D8E8C8] text-[#4A3525]'
                        : visuals.pillClass
                    }`}
                  >
                    <span>{pillLabel}</span>
                    {req.count > 1 && <span className="font-mono tabular-nums">×{req.count}</span>}
                  </span>
                );
              })}
            </div>

            {isSelected && primaryReq && (
              <div className="mb-1 rounded-lg border border-dashed border-[#C89B6E] bg-[#F7EFE2] px-1.5 py-1 text-[9px] font-bold leading-tight text-[#4A3525] lg:mb-1.5 lg:px-2 lg:text-xs">
                {buildMergePathText(primaryReq.itemId, discoveredSet)}
              </div>
            )}

            <button
              type="button"
              disabled={!ready || phase !== 'IDLE'}
              onClick={(e) => {
                e.stopPropagation();
                audioManager.playSfx('sfx_coin_cascade');
                setSelectedOrderId(null);
                submitOrder(order.id);
              }}
              className={`qh-sticker-press w-full rounded-lg border-2 border-[#4A3525] py-1 text-[10px] font-black lg:py-1.5 lg:text-xs ${
                ready
                  ? 'cursor-pointer bg-[#B83A2A] text-[#FFF8EE] qh-sticker-shadow-sm hover:bg-[#E85D4A]'
                  : 'bg-[#E8D5BE] text-[#8C5E35] opacity-70'
              }`}
            >
              {ready ? '交單！(0步)' : '製作中'}
            </button>
          </div>
        );
      })}
    </section>
  );
}
