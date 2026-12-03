import { useEffect, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { getStageForDay } from '../../data';
import { audioManager } from '../../audio/audioManager';
import { AssetIcon } from '../common/AssetIcon';
import type { CompactLevel } from '../../hooks/useViewportLayout';

function formatCompactScore(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

export interface TopHudProps {
  isLandscape?: boolean;
  compactLevel?: CompactLevel;
}

export function TopHud({ isLandscape = false, compactLevel = 0 }: TopHudProps) {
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
  const setShowGachaDressing = useGameStore((s) => s.setShowGachaDressing);
  const gachaTickets = useGameStore((s) => s.gachaTickets);
  const [showGoldInfo, setShowGoldInfo] = useState(false);

  const stage = getStageForDay(day);
  const isEndless = day > 7 || Boolean(stage.isEndless);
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

  const showDesktopCapsuleRow = isLandscape && compactLevel === 0;
  const isTight = compactLevel >= 1;

  return (
    <header className={`relative flex flex-col ${isTight ? 'gap-1' : 'gap-1.5'}`}>
      {/* 1. 雕刻木牌匾（附圓釘）＋ 扭蛋裝扮鈕 ＋ 和紙膠帶圖鑑貼紙鈕 */}
      <div className={`flex items-center justify-between ${isTight ? 'gap-1' : 'gap-1.5 lg:gap-2'}`}>
        <div
          className={`qh-sticker-shadow-sm flex min-w-0 flex-1 items-center rounded-xl border-2 border-[#4A3525] bg-[#C89B6E] ${
            isTight ? 'gap-1 px-1.5 py-0.5' : 'gap-1.5 px-2 py-1 lg:gap-2 lg:px-2.5 lg:py-1.5'
          }`}
        >
          <span
            aria-hidden="true"
            className="hidden h-2 w-2 shrink-0 rounded-full border border-[#4A3525] bg-[#FFF8EE] lg:block"
          />
          <span
            className={`shrink-0 whitespace-nowrap rounded-md border-2 border-[#4A3525] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums lg:px-2 lg:text-xs ${
              isEndless ? 'bg-[#B83A2A] text-[#FFF8EE]' : 'bg-[#F4B942] text-[#4A3525]'
            }`}
          >
            {isEndless ? `無盡 Day ${day}` : `Day ${day}/7`}
          </span>
          <h1
            className={`truncate font-black tracking-tight text-[#4A3525] ${
              isTight ? 'text-xs' : isLandscape ? 'text-sm lg:text-lg' : 'text-xs'
            }`}
          >
            {stage?.title ?? '巷口靈茶舖'}
          </h1>
          <span
            aria-hidden="true"
            className="ml-auto hidden h-2 w-2 shrink-0 rounded-full border border-[#4A3525] bg-[#FFF8EE] lg:block"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            audioManager.playSfx('sfx_ui_click');
            setShowGachaDressing(true);
          }}
          aria-label="開啟扭蛋換裝與裝潢"
          className="qh-sticker-shadow-sm qh-sticker-press relative inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] px-2 py-1 text-xs font-black text-[#4A3525] hover:bg-[#F4B942] lg:px-2.5 lg:py-1.5"
        >
          <span aria-hidden="true">🎁</span>
          <span>裝扮</span>
          {gachaTickets > 0 && (
            <span className="rounded-full border border-[#4A3525] bg-[#F4B942] px-1 font-mono text-[10px] font-black tabular-nums leading-tight text-[#4A3525]">
              {gachaTickets}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            audioManager.playSfx('sfx_ui_click');
            setShowRecipeBook(true);
          }}
          className="qh-sticker-shadow-sm qh-sticker-press relative inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border-2 border-[#4A3525] bg-[#FFF3C4] px-2 py-1 text-xs font-black text-[#4A3525] hover:bg-[#F4B942] lg:px-3 lg:py-1.5"
        >
          <span
            aria-hidden="true"
            className="qh-washi-tape-mint pointer-events-none absolute -top-2 left-1/2 hidden h-2 w-7 -translate-x-1/2 -rotate-3 rounded-sm lg:block"
          />
          <AssetIcon assetKey="ui_recipe_book" className="h-4 w-4 object-contain" />
          <span>圖鑑</span>
        </button>
      </div>

      {/* 2. 整合式單卡：目標進度條 ＋ 零用錢／步數／雪克膠囊 ＋ Balatro 公式凹槽 */}
      <div
        className={`qh-sticker-shadow-sm relative flex flex-col rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] ${
          isTight ? 'gap-1 p-1' : 'gap-1.5 p-1.5 lg:p-2'
        }`}
      >
        {/* 業績數字與三顆同行膠囊（手機或緊湊模式同排精簡、標準橫向進度條與膠囊分列） */}
        <div className="flex items-center justify-between gap-1">
          <div className="flex min-w-0 items-center gap-1">
            <span
              className={`shrink-0 rounded-md border border-[#4A3525] bg-[#E85D4A] px-1.5 py-0.5 font-black text-[#FFF8EE] ${
                isTight ? 'text-[10px]' : 'text-[10px] lg:text-xs'
              }`}
            >
              🎯 目標
            </span>
            <span
              className={`truncate font-mono font-black tabular-nums text-[#4A3525] ${
                isTight ? 'text-xs' : 'text-sm lg:text-base'
              }`}
            >
              {formatCompactScore(stageScore)}
              <span className="text-[11px] font-bold text-[#8C5E35]"> / {formatCompactScore(targetScore)}</span>
            </span>
            <span className="hidden rounded-full border border-[#4A3525]/40 bg-[#FFF3C4] px-1.5 py-0.5 font-mono text-[10px] font-black tabular-nums text-[#8C5E35] sm:inline">
              {progressPct}%
            </span>
          </div>

          <div className={`flex shrink-0 items-center gap-1 ${showDesktopCapsuleRow ? 'hidden' : ''}`}>
            <button
              type="button"
              onClick={() => setShowGoldInfo((v) => !v)}
              className="cursor-pointer rounded-md border-2 border-[#4A3525] bg-[#FFF3C4] px-1.5 py-0.5 font-mono text-[11px] font-black tabular-nums text-[#4A3525]"
            >
              {shopGold}金
            </button>
            <span
              className={`rounded-md border-2 border-[#4A3525] px-2 py-0.5 font-mono text-xs font-black tabular-nums shadow-sm ${
                stepsLeft <= 0
                  ? 'bg-[#B83A2A] text-[#FFF8EE]'
                  : stepsLeft <= 5
                    ? 'animate-pulse bg-[#F4B942] text-[#4A3525]'
                    : 'bg-[#2F6B3D] text-[#FFF8EE]'
              }`}
            >
              {stepsLeft < 0 ? `透支${Math.abs(stepsLeft)}` : stepsLeft === 0 ? '收割中' : `👣${stepsLeft}步`}
            </span>
            {showFever && (
              <button
                type="button"
                disabled={feverCharge < 100 || phase !== 'IDLE'}
                onClick={() => {
                  audioManager.playSfx('sfx_shaker_shake');
                  activateFever();
                }}
                className={`rounded-md border border-[#4A3525] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                  phase === 'FEVER_ACTIVE'
                    ? 'bg-[#E85D4A] text-[#FFF8EE]'
                    : 'bg-[#F4B942] text-[#4A3525] disabled:opacity-75'
                }`}
              >
                {phase === 'FEVER_ACTIVE' ? (
                  <span className="inline-flex items-center gap-0.5">
                    <AssetIcon assetKey="ui_fever_flame" className="h-3.5 w-3.5 object-contain" />
                    <span>搖!</span>
                  </span>
                ) : feverCharge >= 100 ? (
                  <span className="inline-flex items-center gap-0.5">
                    <AssetIcon assetKey="ui_fever_flame" className="h-3.5 w-3.5 object-contain" />
                    <span>開搖</span>
                  </span>
                ) : (
                  `雪${feverCharge}%`
                )}
              </button>
            )}
          </div>

          {activeBreakdown && (
            <span className="animate-score-pop hidden shrink-0 rounded-full border-2 border-[#4A3525] bg-[#F4B942] px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-[#4A3525] lg:inline-flex">
              +{activeBreakdown.finalScore}
            </span>
          )}
        </div>

        {/* 業績進度條 */}
        <div
          className={`w-full overflow-hidden rounded-full border-2 border-[#4A3525] bg-[#E8D5BE] p-0.5 ${
            isTight ? 'h-2.5' : 'h-3.5 lg:h-4'
          }`}
        >
          <div
            className="h-full rounded-full border-r border-[#4A3525] bg-[#E85D4A] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* 桌機同行三顆均勻貼紙膠囊：零用錢 / 步數 / 雪克 */}
        <div className={showDesktopCapsuleRow ? 'flex items-center justify-between gap-1.5' : 'hidden'}>
          <button
            type="button"
            onClick={() => setShowGoldInfo((v) => !v)}
            title="點擊查看零用錢說明"
            className="qh-sticker-shadow-sm qh-sticker-press inline-flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#4A3525] bg-[#FFF3C4] px-2 py-0.5 text-xs font-bold text-[#4A3525] hover:bg-[#F4B942]"
          >
            <AssetIcon
              assetKey="ui_gold_coin"
              className="h-3.5 w-3.5 object-contain"
              fallback={
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" fill="#F4B942" stroke="#4A3525" strokeWidth="2.2" />
                  <rect x="9.5" y="9.5" width="5" height="5" fill="#FFF8EE" stroke="#4A3525" strokeWidth="1.5" />
                </svg>
              }
            />
            <span>零用錢</span>
            <span className="font-mono font-bold tabular-nums">{shopGold}</span>
          </button>

          <div
            className={`qh-sticker-shadow-sm inline-flex items-center gap-1 rounded-lg border-2 border-[#4A3525] px-2.5 py-0.5 text-xs font-black ${
              stepsLeft <= 0
                ? 'bg-[#B83A2A] text-[#FFF8EE]'
                : stepsLeft <= 5
                  ? 'animate-pulse bg-[#F4B942] text-[#4A3525]'
                  : 'bg-[#2F6B3D] text-[#FFF8EE]'
            }`}
          >
            <span>{stepsLeft < 0 ? '透支中' : stepsLeft === 0 ? '收割中' : '👣 剩餘步數'}</span>
            <span className="font-mono text-sm font-black tabular-nums">{Math.abs(stepsLeft)}</span>
            <span
              className={`font-mono text-[11px] font-bold tabular-nums ${
                stepsLeft <= 0 ? 'text-[#FFF3C4]' : stepsLeft <= 5 ? 'text-[#B83A2A]' : 'text-[#FFF3C4]'
              }`}
            >
              (+{Math.max(0, stepsLeft)}金)
            </span>
          </div>

          {showFever ? (
            <button
              type="button"
              disabled={feverCharge < 100 || phase !== 'IDLE'}
              onClick={() => {
                audioManager.playSfx('sfx_shaker_shake');
                activateFever();
              }}
              className={`qh-sticker-shadow-sm qh-sticker-press inline-flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#4A3525] px-2 py-0.5 text-xs font-bold disabled:cursor-default disabled:opacity-85 ${
                phase === 'FEVER_ACTIVE'
                  ? 'bg-[#E85D4A] text-[#FFF8EE]'
                  : 'bg-[#F4B942] text-[#4A3525]'
              }`}
            >
              <span>
                {phase === 'FEVER_ACTIVE' ? (
                  <span className="inline-flex items-center gap-0.5">
                    <AssetIcon assetKey="ui_fever_flame" className="h-3.5 w-3.5 object-contain" />
                    <span>搖搖杯中</span>
                  </span>
                ) : feverCharge >= 100 ? (
                  <span className="inline-flex items-center gap-0.5">
                    <AssetIcon assetKey="ui_fever_flame" className="h-3.5 w-3.5 object-contain" />
                    <span>開搖！</span>
                  </span>
                ) : (
                  '雪克'
                )}
              </span>
              {phase !== 'FEVER_ACTIVE' && (
                <span className="font-mono font-bold tabular-nums">{feverCharge}%</span>
              )}
            </button>
          ) : (
            <div className="inline-flex items-center gap-1 rounded-lg border-2 border-[#4A3525] bg-[#E8D5BE] px-2 py-0.5 text-xs font-bold text-[#8C5E35]">
              <span>雪克</span>
              <span className="font-mono tabular-nums">Day 3</span>
            </div>
          )}
        </div>

        {/* 零用錢說明浮動提示 */}
        {showGoldInfo && (
          <div
            role="tooltip"
            onClick={() => setShowGoldInfo(false)}
            className="qh-sticker-shadow absolute top-full right-0 z-30 mt-1.5 w-64 rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] p-2.5 text-left text-xs font-bold leading-snug text-[#4A3525]"
          >
            過關發薪（底薪 + 剩餘步數獎金 + 利息）→ 夜市雜貨舖買法寶／升食譜
          </div>
        )}

        {/* Balatro 公式凹槽（固定高度常駐，交單不跳動） */}
        <div
          className={`flex items-center justify-between gap-1 overflow-hidden rounded-lg border-2 border-[#4A3525] bg-[#E8D5BE] font-black whitespace-nowrap ${
            isTight ? 'h-6 px-1 text-[10px]' : 'h-7 px-1.5 text-[11px] lg:h-8 lg:px-2 lg:text-xs'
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
                <span className="inline-flex items-center gap-0.5 rounded-md border border-[#4A3525] bg-[#F4B942] px-1 py-0.5 font-mono font-bold tabular-nums text-[#4A3525]">
                  <AssetIcon assetKey="ui_rush_bolt" className="h-3.5 w-3.5 object-contain" />
                  <span>×{activeBreakdown.rushMult}</span>
                </span>
              )}
              <span>=</span>
              <span className="rounded-md border border-[#4A3525] bg-[#F4B942] px-1.5 py-0.5 font-mono font-bold tabular-nums text-[#4A3525]">
                +{activeBreakdown.finalScore}
              </span>
            </>
          ) : (
            <span className="mx-auto font-mono font-bold tabular-nums text-[#8C5E35]">
              靈石 0 × 倍率 1 = 待機計分
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
