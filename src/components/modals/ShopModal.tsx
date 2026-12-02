import { useGameStore } from '../../store/useGameStore';
import { JOKERS_BY_ID } from '../../data';
import { audioManager } from '../../audio/audioManager';

export function ShopModal() {
  const phase = useGameStore((s) => s.phase);
  const day = useGameStore((s) => s.day);
  const shopGold = useGameStore((s) => s.shopGold);
  const jokers = useGameStore((s) => s.jokers);
  const shopOfferings = useGameStore((s) => s.shopOfferings);
  const shopRerollCount = useGameStore((s) => s.shopRerollCount);
  const recipeLevels = useGameStore((s) => s.recipeLevels);
  const buyShopJoker = useGameStore((s) => s.buyShopJoker);
  const sellJoker = useGameStore((s) => s.sellJoker);
  const upgradeRecipe = useGameStore((s) => s.upgradeRecipe);
  const rerollShop = useGameStore((s) => s.rerollShop);
  const proceedToNextDay = useGameStore((s) => s.proceedToNextDay);

  if (phase !== 'SHOP_PHASE') return null;

  const rerollCost = 2 + shopRerollCount;

  return (
    <div className="fixed inset-0 z-40 mx-auto flex max-w-[430px] flex-col justify-between bg-[#F5E6D3] p-4">
      <div className="flex items-center justify-between rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] px-3 py-2">
        <div>
          <p className="text-xs font-bold text-[#8C5E35]">Day {day} 過關</p>
          <h2 className="text-base font-black text-[#4A3525]">修仙批發市場</h2>
        </div>
        <div className="rounded-lg border-2 border-[#4A3525] bg-[#F4B942] px-3 py-1 text-sm font-black text-[#4A3525]">
          💰 {shopGold} 金
        </div>
      </div>

      {/* 鎮店之寶選購 */}
      <div className="mt-3 flex-1 overflow-y-auto space-y-3">
        <div className="rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-[#4A3525]">
              鎮店之寶貨架（{jokers.length}/5 槽）
            </span>
            <button
              type="button"
              disabled={shopGold < rerollCost}
              onClick={() => {
                audioManager.playSfx('sfx_ui_click');
                rerollShop();
              }}
              className="rounded-lg border border-[#4A3525] bg-[#F7EFE2] px-2.5 py-1 text-xs font-bold text-[#4A3525] disabled:opacity-40"
            >
              重骰（{rerollCost} 金）
            </button>
          </div>

          <div className="mt-2 space-y-2">
            {shopOfferings.length === 0 ? (
              <p className="py-3 text-center text-xs text-[#8C5E35]">本輪貨架已售罄</p>
            ) : (
              shopOfferings.map((jId) => {
                const def = JOKERS_BY_ID[jId];
                if (!def) return null;
                const canBuy = jokers.length < 5 && shopGold >= def.costGold;
                return (
                  <div
                    key={jId}
                    className="flex items-center justify-between rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] p-2.5"
                  >
                    <div className="pr-2">
                      <p className="text-xs font-black text-[#4A3525]">{def.name}</p>
                      <p className="text-[11px] text-[#8C5E35]">{def.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => {
                        audioManager.playSfx('sfx_joker_trigger');
                        buyShopJoker(jId);
                      }}
                      className="shrink-0 rounded-lg border-2 border-[#4A3525] bg-[#F4B942] px-2.5 py-1.5 text-xs font-black text-[#4A3525] disabled:opacity-40"
                    >
                      {def.costGold} 金
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* 秘傳食譜升級 */}
        <div className="rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] p-3">
          <p className="text-xs font-black text-[#4A3525]">秘傳食譜升級（每次 3 金）</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={shopGold < 3}
              onClick={() => {
                audioManager.playSfx('sfx_ui_click');
                upgradeRecipe('tea');
              }}
              className="rounded-xl border-2 border-[#4A3525] bg-[#D8E8C8] p-2 text-left disabled:opacity-40"
            >
              <p className="text-xs font-black text-[#4A3525]">
                🧋 靈茶食譜 Lv.{recipeLevels.tea ?? 1}
              </p>
              <p className="text-[10px] text-[#4A3525]">基礎 +40% / 倍率 +0.5</p>
            </button>
            <button
              type="button"
              disabled={shopGold < 3}
              onClick={() => {
                audioManager.playSfx('sfx_ui_click');
                upgradeRecipe('alchemy');
              }}
              className="rounded-xl border-2 border-[#4A3525] bg-[#CFE8D5] p-2 text-left disabled:opacity-40"
            >
              <p className="text-xs font-black text-[#4A3525]">
                💊 煉丹食譜 Lv.{recipeLevels.alchemy ?? 1}
              </p>
              <p className="text-[10px] text-[#4A3525]">基礎 +40% / 倍率 +0.5</p>
            </button>
          </div>
        </div>

        {/* 已裝備 Joker（可半價賣出） */}
        {jokers.length > 0 && (
          <div className="rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] p-3">
            <p className="text-xs font-black text-[#4A3525]">已持有鎮店之寶（點擊半價賣出）</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {jokers.map((jId, idx) => {
                const def = JOKERS_BY_ID[jId];
                if (!def) return null;
                return (
                  <button
                    key={`${jId}-${idx}`}
                    type="button"
                    onClick={() => {
                      audioManager.playSfx('sfx_coin_cascade');
                      sellJoker(idx);
                    }}
                    className="rounded-lg border border-[#4A3525] bg-[#F5E6D3] px-2 py-1 text-[11px] font-bold text-[#4A3525]"
                  >
                    {def.name} (+{Math.floor(def.costGold * 0.5)}金)
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          audioManager.playSfx('sfx_store_chime');
          proceedToNextDay();
        }}
        className="mt-3 w-full cursor-pointer rounded-xl border-2 border-[#4A3525] bg-[#E85D4A] py-3 text-sm font-black text-[#FFF8EE] shadow-[0_4px_0_#4A3525] active:translate-y-0.5"
      >
        開門做生意（前往 Day {Math.min(7, day + 1)}）
      </button>
    </div>
  );
}
