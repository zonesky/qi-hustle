import { useEffect, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { STAGES_BY_DAY } from '../../data';
import { audioManager } from '../../audio/audioManager';

function formatCompactScore(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

export function TopHud() {
  const day = useGameStore((s) => s.day);
  const stageScore = useGameStore((s) => s.stageScore);
  const targetScore = useGameStore((s) => s.targetScore);
  const shopGold = useGameStore((s) => s.shopGold);
  const stepsLeft = useGameStore((s) => s.stepsLeft);
  const feverCharge = useGameStore((s) => s.feverCharge);
  const phase = useGameStore((s) => s.phase);
  const unlockedUiFeatures = useGameStore((s) => s.unlockedUiFeatures);
  const activateFever = useGameStore((s) => s.activateFever);
  const endFever = useGameStore((s) => s.endFever);
  const resolvingBreakdown = useGameStore((s) => s.resolvingBreakdown);
  const lastScoreBreakdown = useGameStore((s) => s.lastScoreBreakdown);
  const setShowRecipeBook = useGameStore((s) => s.setShowRecipeBook);
  const [showGoldInfo, setShowGoldInfo] = useState(false);

  const stage = STAGES_BY_DAY[day];
  const progressPct = Math.min(100, Math.round((stageScore / Math.max(1, targetScore)) * 100));
  const showFever = unlockedUiFeatures.includes('fever_shaker_bar') || day >= 3;
  const activeBreakdown = resolvingBreakdown ?? lastScoreBreakdown;
  const displayChips = activeBreakdown
    ? activeBreakdown.baseChips + activeBreakdown.addedChips
    : 0;
  const displayMult = activeBreakdown
    ? Number(
        (
          (activeBreakdown.baseMult + activeBreakdown.addedMult) *
          activeBreakdown.productMult
        ).toFixed(2)
      )
    : 1;

  useEffect(() => {
    if (phase !== 'FEVER_ACTIVE') return;
    const t = window.setTimeout(() => {
      endFever();
    }, 8000);
    return () => window.clearTimeout(t);
  }, [phase, endFever]);

  return (
    <header className="px-2 pt-2 pb-1 lg:col-start-1 lg:row-start-1 lg:px-0 lg:pt-0 lg:pb-1">
      <div className="flex items-center justify-between gap-2 lg:gap-2.5">
        <div className="min-w-0 flex-1">
          {/* 木質招牌標題列 */}
          <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#4A3525] bg-[#E8D5BE] px-2 py-1 qh-sticker-shadow-sm lg:gap-2 lg:px-2.5 lg:py-1.5">
            <span className="shrink-0 rounded-md border-2 border-[#4A3525] bg-[#F4B942] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-[#4A3525] lg:px-2 lg:text-xs">
              Day {day}/7
            </span>
            <p className="truncate text-xs font-black text-[#4A3525] lg:text-sm">
              {stage?.title ?? '巷口靈茶舖'}
            </p>
            <button
              type="button"
              onClick={() => {
                audioManager.playSfx('sfx_ui_click');
                setShowRecipeBook(true);
              }}
              className="qh-sticker-press ml-auto shrink-0 cursor-pointer rounded-lg border-2 border-[#4A3525] bg-[#FFF8EE] px-2 py-0.5 text-[11px] font-black text-[#4A3525] hover:bg-[#FFF3C4] lg:px-2.5 lg:py-1 lg:text-xs"
            >
              📖 圖鑑
            </button>
          </div>

          {/* 雙軌計分進度條：今日目標業績 */}
          <div className="mt-1.5 flex items-center gap-1.5 lg:mt-2">
            <div className="relative h-5 flex-1 overflow-hidden rounded-full border-2 border-[#4A3525] bg-[#F7EFE2] qh-sticker-shadow-sm lg:h-6">
              <div
                className="h-full bg-[#E85D4A] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-bold tabular-nums text-[#4A3525] lg:text-xs">
                今日目標業績 {formatCompactScore(stageScore)} / {formatCompactScore(targetScore)}
              </span>
            </div>
            {activeBreakdown && (
              <span className="animate-score-pop shrink-0 rounded-lg border-2 border-[#4A3525] bg-[#F4B942] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-[#4A3525] qh-sticker-shadow-sm lg:px-2 lg:text-xs">
                +{activeBreakdown.finalScore}
              </span>
            )}
          </div>
        </div>

        {/* 右側雙指標貼紙卡：零用錢 ＋ 剩餘步數 */}
        <div className="relative flex shrink-0 items-stretch gap-1.5 lg:gap-2">
          <button
            type="button"
            onClick={() => setShowGoldInfo((v) => !v)}
            title="點擊查看零用錢說明"
            className="qh-sticker-shadow-sm qh-sticker-press cursor-pointer rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] px-2 py-1 text-center hover:bg-[#FFF3C4] lg:px-2.5 lg:py-1.5"
          >
            <p className="text-[10px] font-bold text-[#8C5E35] lg:text-xs">零用錢 ⓘ</p>
            <p className="font-mono text-xs font-bold tabular-nums text-[#4A3525] lg:text-base">
              💰{shopGold}
            </p>
          </button>
          {showGoldInfo && (
            <div
              role="tooltip"
              onClick={() => setShowGoldInfo(false)}
              className="qh-sticker-shadow absolute top-full right-0 z-30 mt-1.5 w-60 rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] p-2.5 text-left text-[11px] font-bold leading-snug text-[#4A3525] lg:w-72 lg:text-xs"
            >
              過關發薪（底薪 + 剩餘步數獎金 + 利息）→ 批發市場買 Joker／升食譜
            </div>
          )}
          <div
            className={`qh-sticker-shadow-sm rounded-xl border-2 border-[#4A3525] px-2 py-1 text-center lg:px-2.5 lg:py-1.5 ${
              stepsLeft === 0
                ? 'bg-[#B83A2A] text-[#FFF8EE]'
                : stepsLeft <= 5
                  ? 'animate-pulse bg-[#F4B942] text-[#4A3525]'
                  : 'bg-[#FFF8EE] text-[#4A3525]'
            }`}
          >
            <p className="text-[10px] font-bold lg:text-xs">
              {stepsLeft === 0 ? '收割中' : '剩餘步數'}
            </p>
            <p className="font-mono text-xs font-bold leading-tight tabular-nums lg:text-base">
              {stepsLeft}
            </p>
            <p
              className={`font-mono text-[9px] font-bold leading-none tabular-nums lg:text-[11px] ${
                stepsLeft === 0 ? 'text-[#FFF8EE]' : 'text-[#8C5E35]'
              }`}
            >
              過關 +{stepsLeft}金
            </p>
          </div>
        </div>
      </div>

      {/* Balatro 靈石 × 倍率 = +業績 公式拆解條（固定高度常駐，避免交單時盤面縮放跳動） */}
      <div
        className={`qh-sticker-shadow-sm mt-1.5 flex h-7 items-center justify-center gap-1 overflow-hidden rounded-xl border-2 border-[#4A3525] px-2 text-[11px] font-black whitespace-nowrap lg:h-8 lg:text-xs ${
          activeBreakdown ? 'bg-[#FFF3C4] text-[#4A3525]' : 'bg-[#F7EFE2] text-[#8C5E35]'
        }`}
      >
        {activeBreakdown ? (
          <>
            <span className="rounded-md border border-[#4A3525] bg-[#A8D8EA] px-1.5 py-0.5 font-mono font-bold tabular-nums text-[#4A3525]">
              靈石 {displayChips}
            </span>
            <span>×</span>
            <span className="rounded-md border border-[#4A3525] bg-[#F7A072] px-1.5 py-0.5 font-mono font-bold tabular-nums text-[#4A3525]">
              倍率 {displayMult}
            </span>
            {activeBreakdown.rushMult && activeBreakdown.rushMult > 1 && (
              <span className="rounded-md border border-[#4A3525] bg-[#F4B942] px-1.5 py-0.5 font-mono font-bold tabular-nums text-[#4A3525]">
                ⚡×{activeBreakdown.rushMult}
              </span>
            )}
            <span>=</span>
            <span className="rounded-md border border-[#4A3525] bg-[#E85D4A] px-1.5 py-0.5 font-mono font-bold tabular-nums text-[#FFF8EE]">
              +{activeBreakdown.finalScore} 業績
            </span>
          </>
        ) : (
          <span className="font-mono font-bold tabular-nums">
            靈石 0 × 倍率 1 = 待機計分
          </span>
        )}
      </div>

      {/* Fever 雪克條 */}
      {showFever && (
        <div className="mt-1.5 flex items-center gap-2">
          <div className="relative h-3 flex-1 overflow-hidden rounded-full border-2 border-[#4A3525] bg-[#F7EFE2] lg:h-3.5">
            <div
              className={`h-full transition-all duration-200 ${
                phase === 'FEVER_ACTIVE' ? 'bg-[#E85D4A]' : 'bg-[#F4B942]'
              }`}
              style={{ width: `${phase === 'FEVER_ACTIVE' ? 100 : feverCharge}%` }}
            />
          </div>
          {phase === 'FEVER_ACTIVE' ? (
            <span className="qh-sticker-shadow-sm rounded-lg border-2 border-[#4A3525] bg-[#E85D4A] px-2 py-0.5 text-[11px] font-black text-[#FFF8EE] lg:px-2.5 lg:text-xs">
              瘋狂搖搖杯中！連點盤面！
            </span>
          ) : (
            <button
              type="button"
              disabled={feverCharge < 100 || phase !== 'IDLE'}
              onClick={() => {
                audioManager.playSfx('sfx_shaker_shake');
                activateFever();
              }}
              className="qh-sticker-press rounded-lg border-2 border-[#4A3525] bg-[#F4B942] px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-[#4A3525] disabled:opacity-45 lg:px-2.5 lg:text-xs"
            >
              {feverCharge >= 100 ? '🔥開搖！' : `雪克 ${feverCharge}%`}
            </button>
          )}
        </div>
      )}
    </header>
  );
}
