import { useEffect } from 'react';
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

  const stage = STAGES_BY_DAY[day];
  const progressPct = Math.min(100, Math.round((stageScore / Math.max(1, targetScore)) * 100));
  const showFever = unlockedUiFeatures.includes('fever_shaker_bar') || day >= 3;

  useEffect(() => {
    if (phase !== 'FEVER_ACTIVE') return;
    const t = window.setTimeout(() => {
      endFever();
    }, 8000);
    return () => window.clearTimeout(t);
  }, [phase, endFever]);

  return (
    <header className="px-2.5 pt-2 pb-1.5 lg:col-start-1 lg:row-start-1 lg:px-0 lg:pt-0 lg:pb-1">
      <div className="flex items-center justify-between gap-2 lg:gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 lg:gap-2">
            <span className="rounded-md border border-[#4A3525] bg-[#F4B942] px-1.5 py-0.5 text-[11px] font-black text-[#4A3525] lg:px-2 lg:text-sm">
              Day {day}/7
            </span>
            <p className="truncate text-xs font-black text-[#4A3525] lg:text-base">
              {stage?.title ?? '巷口靈茶舖'}
            </p>
          </div>

          {/* 雙軌計分進度條：營業業績 */}
          <div className="mt-1 flex items-center gap-1.5 lg:mt-2">
            <div className="relative h-4 flex-1 overflow-hidden rounded-full border-2 border-[#4A3525] bg-[#F7EFE2] lg:h-7">
              <div
                className="h-full bg-[#E85D4A] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-[11px] font-black text-[#4A3525] lg:text-base">
                業績 {formatCompactScore(stageScore)} / {formatCompactScore(targetScore)}
              </span>
            </div>
            {resolvingBreakdown && (
              <span className="animate-score-pop rounded-md border border-[#4A3525] bg-[#F4B942] px-1.5 py-0.5 text-[11px] font-black text-[#4A3525] lg:px-2 lg:text-sm">
                +{resolvingBreakdown.finalScore}
              </span>
            )}
          </div>
        </div>

        {/* 右側雙指標：零用錢 ＋ 剩餘步數 */}
        <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
          <div className="rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] px-2 py-1 text-center lg:px-3 lg:py-1.5">
            <p className="text-[11px] font-bold text-[#8C5E35] lg:text-sm">零用錢</p>
            <p className="text-xs font-black text-[#4A3525] lg:text-lg">💰{shopGold}</p>
          </div>
          <div
            className={`rounded-xl border-2 border-[#4A3525] px-2.5 py-1 text-center lg:px-3.5 lg:py-1.5 ${
              stepsLeft === 0
                ? 'bg-[#E85D4A] text-[#FFF8EE]'
                : stepsLeft <= 3
                  ? 'bg-[#F4B942] text-[#4A3525]'
                  : 'bg-[#FFF8EE] text-[#4A3525]'
            }`}
          >
            <p className="text-[11px] font-bold lg:text-sm">
              {stepsLeft === 0 ? '收割中' : '步數'}
            </p>
            <p className="text-xs font-black lg:text-lg">{stepsLeft}</p>
          </div>
        </div>
      </div>

      {/* Fever 雪克條 */}
      {showFever && (
        <div className="mt-1 flex items-center gap-2 lg:mt-2">
          <div className="relative h-2.5 flex-1 overflow-hidden rounded-full border border-[#4A3525] bg-[#F7EFE2] lg:h-4">
            <div
              className={`h-full transition-all duration-200 ${
                phase === 'FEVER_ACTIVE' ? 'bg-[#E85D4A]' : 'bg-[#F4B942]'
              }`}
              style={{ width: `${phase === 'FEVER_ACTIVE' ? 100 : feverCharge}%` }}
            />
          </div>
          {phase === 'FEVER_ACTIVE' ? (
            <span className="rounded-md border border-[#4A3525] bg-[#E85D4A] px-2 py-0.5 text-[11px] font-black text-[#FFF8EE] lg:px-3 lg:py-1 lg:text-sm">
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
              className="rounded-md border border-[#4A3525] bg-[#F4B942] px-2 py-0.5 text-[11px] font-black text-[#4A3525] disabled:opacity-40 lg:px-3 lg:py-1 lg:text-sm"
            >
              {feverCharge >= 100 ? '🔥開搖！' : `雪克 ${feverCharge}%`}
            </button>
          )}
        </div>
      )}
    </header>
  );
}
