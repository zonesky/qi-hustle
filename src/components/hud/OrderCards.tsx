import { useGameStore } from '../../store/useGameStore';
import { ITEMS_BY_ID } from '../../data';
import { audioManager } from '../../audio/audioManager';

export function OrderCards() {
  const orders = useGameStore((s) => s.orders);
  const board = useGameStore((s) => s.board);
  const phase = useGameStore((s) => s.phase);
  const submitOrder = useGameStore((s) => s.submitOrder);

  // Count unlocked items on board
  const counts: Record<string, number> = {};
  for (const row of board) {
    for (const cell of row) {
      if (cell.terrain !== 'VOID' && cell.itemId && !cell.isLocked) {
        counts[cell.itemId] = (counts[cell.itemId] ?? 0) + 1;
      }
    }
  }

  return (
    <section className="grid grid-cols-3 gap-1.5 px-2.5 py-1 lg:col-start-1 lg:row-start-3 lg:min-h-0 lg:grid-cols-1 lg:content-start lg:gap-2.5 lg:overflow-y-auto lg:px-0 lg:py-0">
      {orders.map((order) => {
        const ready = order.requirements.every(
          (req) => (counts[req.itemId] ?? 0) >= req.count
        );

        return (
          <div
            key={order.id}
            className={`flex flex-col justify-between rounded-xl border-2 border-[#4A3525] p-1.5 transition lg:p-3 ${
              ready ? 'bg-[#FFF3C4] shadow-[0_2px_0_#4A3525]' : 'bg-[#FFF8EE]'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="truncate text-[11px] font-black text-[#4A3525] lg:text-base">
                {order.customerName}
              </span>
              <span className="shrink-0 text-[10px] font-bold text-[#E85D4A] lg:text-sm">
                +{order.bonusChips}
              </span>
            </div>

            <div className="my-1 flex flex-wrap items-center gap-1 lg:my-2 lg:gap-1.5">
              {order.requirements.map((req) => {
                const def = ITEMS_BY_ID[req.itemId];
                const have = counts[req.itemId] ?? 0;
                const ok = have >= req.count;
                return (
                  <span
                    key={req.itemId}
                    className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[10px] font-bold lg:gap-1 lg:px-2.5 lg:py-1 lg:text-sm ${
                      ok
                        ? 'border-[#4A3525] bg-[#D8E8C8] text-[#4A3525]'
                        : 'border-[#C89B6E] bg-[#F7EFE2] text-[#8C5E35]'
                    }`}
                  >
                    <span>{def?.emoji ?? '📦'}</span>
                    <span>{def?.shortLabel ?? req.itemId}</span>
                  </span>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!ready || phase !== 'IDLE'}
              onClick={() => {
                audioManager.playSfx('sfx_coin_cascade');
                submitOrder(order.id);
              }}
              className={`w-full rounded-lg border border-[#4A3525] py-1 text-[10px] font-black lg:py-2 lg:text-sm ${
                ready
                  ? 'cursor-pointer bg-[#E85D4A] text-[#FFF8EE]'
                  : 'bg-[#F5E6D3] text-[#8C5E35] opacity-60'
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
