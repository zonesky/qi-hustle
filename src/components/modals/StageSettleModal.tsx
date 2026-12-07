import { useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { audioManager } from '../../audio/audioManager';
import { getAssetEntry, shouldRenderRealAsset } from '../../data/assetsManifest';
import { AssetIcon } from '../common/AssetIcon';

export function StageSettleModal() {
  const phase = useGameStore((s) => s.phase);
  const settlement = useGameStore((s) => s.settlement);
  const proceedToShop = useGameStore((s) => s.proceedToShop);
  const proceedToNextDay = useGameStore((s) => s.proceedToNextDay);
  const restartRun = useGameStore((s) => s.restartRun);
  const unlockedUiFeatures = useGameStore((s) => s.unlockedUiFeatures);
  const [bgError, setBgError] = useState(false);

  if (phase !== 'STAGE_SETTLE' || !settlement) return null;

  const hasWholesaleShop = unlockedUiFeatures.includes('wholesale_shop') || settlement.day >= 2;
  const closingMeta = getAssetEntry('diorama_closing_bg');
  const showClosingBg = shouldRenderRealAsset(closingMeta) && !bgError;
  const completionPct = Math.min(
    100,
    Math.round((settlement.stageScore / Math.max(1, settlement.targetScore)) * 100)
  );
  const shortfall = Math.max(0, settlement.targetScore - settlement.stageScore);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center overflow-hidden p-4">
      {showClosingBg && (
        <img
          src={closingMeta.path}
          alt="巷口靈茶舖打烊立體紙雕佈景"
          onError={() => setBgError(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      )}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${
          settlement.won ? 'bg-[#4A3525]/55' : 'bg-[#4A3525]/65'
        }`}
      />

      <article
        role="dialog"
        aria-modal="true"
        className="qh-receipt-slip qh-receipt-serrated relative z-10 flex w-full max-w-[430px] flex-col gap-4 rounded-t-2xl p-5 text-center shadow-[0_10px_0_#4A3525] lg:max-w-[560px] lg:gap-5 lg:p-7"
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -top-2.5 left-1/2 h-3.5 w-20 -translate-x-1/2 rounded-sm ${
            settlement.won
              ? 'qh-washi-tape -rotate-2'
              : 'border border-[#4A3525] bg-[#F7A072]/85 rotate-2'
          }`}
        />

        {/* 1. 頂部茶舖帳簿標題與紅印章 */}
        <header className="flex flex-col items-center gap-2 text-center">
          <div className="relative mb-1 inline-flex items-center justify-center">
            <div
              className={`qh-sticker-shadow flex h-14 w-14 items-center justify-center rounded-xl border-2 border-[#4A3525] text-3xl lg:h-16 lg:w-16 lg:text-4xl ${
                settlement.won ? 'bg-[#F4B942]' : 'bg-[#F7A072]'
              }`}
            >
              <AssetIcon
                assetKey={settlement.won ? 'ui_settle_bento' : 'ui_settle_bankrupt'}
                className="h-10 w-10 object-contain lg:h-12 lg:w-12"
              />
            </div>
            <span
              className={`animate-stamp-slam qh-sticker-shadow absolute -top-2 -right-16 rounded-lg border-2 border-[#4A3525] px-2.5 py-0.5 text-xs font-black tracking-wider text-[#FFF8EE] ${
                settlement.won ? 'bg-[#2F6B3D]' : 'bg-[#B83A2A]'
              }`}
            >
              {settlement.won ? '營業達標 ✓' : '業績未達 ✕'}
            </span>
          </div>

          <h2 className="text-[26px] leading-8 font-black text-[#4A3525] lg:text-3xl">
            {settlement.won
              ? `Day ${settlement.day} 打烊大吉！`
              : `Day ${settlement.day} 欠債討債啦！`}
          </h2>

          <div className="flex w-full max-w-[360px] flex-col items-center gap-1.5">
            <p className="font-mono text-sm font-bold tabular-nums text-[#8C5E35] lg:text-base">
              營業業績：{settlement.stageScore.toLocaleString()} /{' '}
              {settlement.targetScore.toLocaleString()} 靈石
            </p>
            <div className="h-3 w-full overflow-hidden rounded-full border-2 border-[#4A3525] bg-[#E8D5BE] p-0.5">
              <div
                className={`h-full rounded-full ${
                  settlement.won ? 'bg-[#2F6B3D]' : 'bg-[#E85D4A]'
                }`}
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>
        </header>

        {/* 2. 宣紙明細薪資條／缺口單 */}
        {settlement.won ? (
          <section className="flex flex-col gap-2 rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] p-3.5 text-sm font-bold text-[#4A3525] lg:p-4">
            <div className="flex items-center justify-between gap-3">
              <span>今日底薪</span>
              <span className="font-mono tabular-nums">+{settlement.baseSalary} 金</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span>剩餘步數獎金</span>
              <span className="font-mono tabular-nums">+{settlement.stepBonus} 金</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span>存款利息（每 5 金 +1）</span>
              <span className="font-mono tabular-nums">+{settlement.interestBonus} 金</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span>超額業績分紅（每超 25% +1，上限 +5）</span>
              <span className="font-mono tabular-nums">+{settlement.overTargetBonus} 金</span>
            </div>
            {(settlement.overdraftPenalty > 0 || settlement.overdraftInterest > 0) && (
              <>
                <div className="flex items-center justify-between gap-3 text-[#B83A2A]">
                  <span>透支違約金（{settlement.overdraftStepsUsed} 步）</span>
                  <span className="font-mono tabular-nums">-{settlement.overdraftPenalty} 金</span>
                </div>
                <div className="flex items-center justify-between gap-3 text-[#B83A2A]">
                  <span>透支帳款利息</span>
                  <span className="font-mono tabular-nums">-{settlement.overdraftInterest} 金</span>
                </div>
              </>
            )}

            <div className="my-0.5 border-b-2 border-dashed border-[#C89B6E]" aria-hidden="true" />

            <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-[#4A3525] bg-[#FFF3C4] px-3 py-2">
              <span className="text-base font-black text-[#4A3525] lg:text-lg">實領零用錢</span>
              <span className="inline-flex items-center gap-1 font-mono text-base font-bold tabular-nums text-[#E85D4A] lg:text-lg">
                <AssetIcon assetKey="ui_gold_coin" className="h-4 w-4 object-contain" />
                <span>
                  {settlement.totalGoldEarned >= 0 ? `+${settlement.totalGoldEarned}` : settlement.totalGoldEarned} 金
                </span>
              </span>
            </div>
          </section>
        ) : (
          <section className="flex flex-col gap-2.5 rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] p-3.5 text-sm font-bold text-[#4A3525] lg:p-4">
            <div className="flex items-center justify-between gap-3">
              <span>今日業績缺口</span>
              <span className="font-mono tabular-nums text-[#B83A2A]">
                -{shortfall.toLocaleString()} 靈石
              </span>
            </div>
            {(settlement.overdraftPenalty > 0 || settlement.overdraftInterest > 0) && (
              <>
                <div className="flex items-center justify-between gap-3 text-[#B83A2A]">
                  <span>透支違約金（{settlement.overdraftStepsUsed} 步）</span>
                  <span className="font-mono tabular-nums">-{settlement.overdraftPenalty} 金</span>
                </div>
                <div className="flex items-center justify-between gap-3 text-[#B83A2A]">
                  <span>透支帳款利息</span>
                  <span className="font-mono tabular-nums">-{settlement.overdraftInterest} 金</span>
                </div>
              </>
            )}
            <p className="rounded-lg border border-dashed border-[#C89B6E] bg-[#FFF8EE] px-3 py-2 text-xs font-bold text-[#8C5E35] lg:text-sm">
              包租婆靈龜正在門口敲算盤，重整旗鼓再接再厲！
            </p>
            <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] px-3 py-2">
              <span className="text-base font-black text-[#4A3525]">本局結算結果</span>
              <span className="rounded-lg border-2 border-[#4A3525] bg-[#B83A2A] px-2.5 py-0.5 text-xs font-black text-[#FFF8EE]">
                宣告倒店
              </span>
            </div>
          </section>
        )}

        {/* 3. 底部主行動鈕 */}
        <div>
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
              className="qh-sticker-shadow qh-sticker-press min-h-12 w-full cursor-pointer rounded-xl border-2 border-[#4A3525] bg-[#B83A2A] py-3 text-base font-black text-[#FFF8EE] hover:bg-[#E85D4A] lg:min-h-[52px] lg:text-lg"
            >
              {hasWholesaleShop ? '前往夜市法寶雜貨舖 →' : '開啟隔日營業 →'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                audioManager.playSfx('sfx_ui_click');
                restartRun();
              }}
              className="qh-sticker-shadow qh-sticker-press min-h-12 w-full cursor-pointer rounded-xl border-2 border-[#4A3525] bg-[#B83A2A] py-3 text-base font-black text-[#FFF8EE] hover:bg-[#E85D4A] lg:min-h-[52px] lg:text-lg"
            >
              重新開張再戰 Day 1 ↻
            </button>
          )}
        </div>
      </article>
    </div>
  );
}
