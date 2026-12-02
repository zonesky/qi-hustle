import { useGameStore } from '../../store/useGameStore';
import { audioManager } from '../../audio/audioManager';

export function StageSettleModal() {
  const phase = useGameStore((s) => s.phase);
  const settlement = useGameStore((s) => s.settlement);
  const proceedToShop = useGameStore((s) => s.proceedToShop);
  const proceedToNextDay = useGameStore((s) => s.proceedToNextDay);
  const restartRun = useGameStore((s) => s.restartRun);
  const unlockedUiFeatures = useGameStore((s) => s.unlockedUiFeatures);

  if (phase !== 'STAGE_SETTLE' || !settlement) return null;

  const hasWholesaleShop = unlockedUiFeatures.includes('wholesale_shop') || settlement.day >= 2;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#4A3525]/60 p-4">
      <div className="w-full max-w-[430px] rounded-2xl border-2 border-[#4A3525] bg-[#FFF8EE] p-5 text-center shadow-[0_6px_0_#4A3525] lg:max-w-xl lg:p-7">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#4A3525] bg-[#F4B942] text-3xl lg:h-16 lg:w-16 lg:text-4xl">
          {settlement.won ? '🍱' : '💸'}
        </div>

        <h2 className="mt-3 text-xl font-black text-[#4A3525] lg:text-2xl">
          {settlement.won
            ? `Day ${settlement.day} 打烊大吉！`
            : `Day ${settlement.day} 業績未達標`}
        </h2>
        <p className="mt-1 text-xs font-semibold text-[#8C5E35] lg:text-sm">
          營業業績：{settlement.stageScore.toLocaleString()} /{' '}
          {settlement.targetScore.toLocaleString()} 靈石
        </p>

        {settlement.won ? (
          <div className="mt-4 space-y-1.5 rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] p-3 text-xs font-bold text-[#4A3525] lg:space-y-2 lg:p-4 lg:text-sm">
            <div className="flex justify-between">
              <span>今日底薪</span>
              <span>+{settlement.baseSalary} 金</span>
            </div>
            <div className="flex justify-between">
              <span>剩餘步數獎金</span>
              <span>+{settlement.stepBonus} 金</span>
            </div>
            <div className="flex justify-between">
              <span>存款利息（每 5 金 +1）</span>
              <span>+{settlement.interestBonus} 金</span>
            </div>
            <div className="flex justify-between border-t border-[#C89B6E] pt-1.5 text-sm text-[#E85D4A] lg:pt-2 lg:text-base">
              <span>實領零用錢</span>
              <span>+{settlement.totalGoldEarned} 金</span>
            </div>
          </div>
        ) : (
          <p className="mt-3 rounded-xl border border-[#4A3525] bg-[#F5E6D3] p-3 text-xs text-[#8C5E35] lg:p-4 lg:text-sm">
            包租婆靈龜正在門口敲算盤，重整旗鼓再接再厲！
          </p>
        )}

        <div className="mt-4 lg:mt-6">
          {settlement.won ? (
            <button
              type="button"
              onClick={() => {
                audioManager.playSfx('sfx_coin_cascade');
                if (hasWholesaleShop) {
                  proceedToShop();
                } else {
                  proceedToNextDay();
                }
              }}
              className="w-full cursor-pointer rounded-xl border-2 border-[#4A3525] bg-[#E85D4A] py-3 text-sm font-black text-[#FFF8EE] shadow-[0_4px_0_#4A3525] active:translate-y-0.5 lg:py-3.5 lg:text-base"
            >
              {hasWholesaleShop ? '前往批發市場採購' : '開啟隔日營業'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                audioManager.playSfx('sfx_ui_click');
                restartRun();
              }}
              className="w-full cursor-pointer rounded-xl border-2 border-[#4A3525] bg-[#C89B6E] py-3 text-sm font-black text-[#FFF8EE] shadow-[0_4px_0_#4A3525] active:translate-y-0.5 lg:py-3.5 lg:text-base"
            >
              重新開張（選擇起局）
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
