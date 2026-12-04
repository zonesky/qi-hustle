import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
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

function WardrobeBellSvg({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12 4L15 7H9L12 4Z"
        fill="#F4B942"
        stroke="#4A3525"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M6 10L9 7H15L18 10L16 19H8L6 10Z"
        fill="#E85D4A"
        stroke="#4A3525"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="13" r="2" fill="#FFF8EE" stroke="#4A3525" strokeWidth="1.5" />
    </svg>
  );
}

function StepFootprintSvg({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <ellipse cx="12" cy="14" rx="5.5" ry="6.5" fill="#FFF8EE" stroke="#4A3525" strokeWidth="2" />
      <circle cx="8" cy="6.5" r="1.6" fill="#FFF8EE" stroke="#4A3525" strokeWidth="1.4" />
      <circle cx="12" cy="5.5" r="1.7" fill="#FFF8EE" stroke="#4A3525" strokeWidth="1.4" />
      <circle cx="16" cy="6.8" r="1.5" fill="#FFF8EE" stroke="#4A3525" strokeWidth="1.4" />
    </svg>
  );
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

  const isTight = compactLevel >= 1;
  const stepTone =
    stepsLeft <= 0
      ? 'bg-gradient-to-b from-[#E85D4A] to-[#B83A2A] text-[#FFF8EE]'
      : stepsLeft <= 5
        ? 'animate-hint-pulse bg-gradient-to-b from-[#FFD369] to-[#F4B942] text-[#4A3525]'
        : 'bg-gradient-to-b from-[#438A53] to-[#2B6238] text-[#FFF8EE]';

  return (
    <header className={`relative flex flex-col ${isTight ? 'gap-1' : 'gap-1.5'}`}>
      {/* 1. 雕刻木牌匾（Day 銅牌 ＋ 店名）＋ 3D 裝扮鈕 ＋ 3D 圖鑑鈕 */}
      <div className={`flex items-center justify-between ${isTight ? 'gap-1' : 'gap-1.5 lg:gap-2'}`}>
        <div
          className={`qh-wood-plank flex min-w-0 flex-1 items-center rounded-xl border-2 border-[#4A3525] ${
            isTight ? 'gap-1 px-1.5 py-0.5' : 'gap-1.5 px-2 py-1 lg:gap-2 lg:px-2.5 lg:py-1.5'
          }`}
        >
          <span
            aria-hidden="true"
            className="hidden h-2 w-2 shrink-0 rounded-full border border-[#4A3525] bg-[#FFF3C4] lg:block"
          />
          <span
            className={`shrink-0 whitespace-nowrap rounded-md border-2 border-[#4A3525] px-1.5 py-0.5 font-mono text-[11px] font-black tabular-nums shadow-[0_1px_0_#4A3525] lg:px-2 lg:text-xs ${
              isEndless ? 'bg-[#B83A2A] text-[#FFF8EE]' : 'bg-[#FFF3C4] text-[#4A3525]'
            }`}
          >
            {isEndless ? `無盡 D${day}` : `D${day}/7`}
          </span>
          <h1
            className={`truncate font-black tracking-tight text-[#4A3525] drop-shadow-[0_1px_0_rgba(255,248,238,0.65)] ${
              isTight ? 'text-xs' : isLandscape ? 'text-sm lg:text-base' : 'text-xs'
            }`}
          >
            {stage?.title ?? '巷口靈茶舖'}
          </h1>
          <span
            aria-hidden="true"
            className="ml-auto hidden h-2 w-2 shrink-0 rounded-full border border-[#4A3525] bg-[#FFF3C4] lg:block"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            audioManager.playSfx('sfx_ui_click');
            setShowGachaDressing(true);
          }}
          aria-label="開啟扭蛋換裝與裝潢"
          className="qh-btn-3d qh-btn-wood relative inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2 py-1 text-xs font-black lg:px-2.5 lg:py-1.5"
        >
          <WardrobeBellSvg className="h-4 w-4 shrink-0" />
          <span>裝扮</span>
          {gachaTickets > 0 && (
            <span className="rounded-full border border-[#4A3525] bg-[#E85D4A] px-1 font-mono text-[10px] font-black tabular-nums leading-tight text-[#FFF8EE]">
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
          className="qh-btn-3d qh-btn-gold relative inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2 py-1 text-xs font-black lg:px-3 lg:py-1.5"
        >
          <AssetIcon assetKey="ui_recipe_book" className="h-4 w-4 object-contain" />
          <span>圖鑑</span>
        </button>
      </div>

      {/* 2. 浮動實體遊戲徽章列：營業進度條 ＋ 步數圓章 ＋ 錢袋 ＋ 雪克瓶 */}
      <div className={`flex items-center ${isTight ? 'gap-1' : 'gap-1.5 lg:gap-2'}`}>
        {/* 營業額木槽進度條 */}
        <div className="qh-sticker-shadow-sm flex min-w-0 flex-1 flex-col gap-0.5 rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] px-2 py-1">
          <div className="flex items-baseline justify-between gap-1">
            <span
              className={`qh-game-num-dark truncate font-mono font-black tabular-nums ${
                isTight ? 'text-xs' : 'text-sm lg:text-lg'
              }`}
            >
              {formatCompactScore(stageScore)}
              <span className="text-xs font-bold text-[#6E4726] lg:text-sm">
                {' '}
                / {formatCompactScore(targetScore)}
              </span>
            </span>
            <span className="shrink-0 font-mono text-xs font-black tabular-nums text-[#B83A2A] lg:text-sm">
              {progressPct}%
            </span>
          </div>
          <div
            className={`qh-carved-well w-full overflow-hidden rounded-full border-2 border-[#4A3525] p-0.5 ${
              isTight ? 'h-2.5' : 'h-3 lg:h-3.5'
            }`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#E85D4A] via-[#F4B942] to-[#FFD369] shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* 步數圓章 */}
        <div
          className={`qh-sticker-shadow-sm flex shrink-0 items-center gap-1 rounded-xl border-2 border-[#4A3525] px-2 py-1 ${stepTone}`}
          title="點擊工作台消耗 1 步；剩餘步數過關可換零用錢"
        >
          <StepFootprintSvg className="h-3.5 w-3.5 shrink-0" />
          <span className="font-mono text-sm font-black tabular-nums leading-none lg:text-base">
            {stepsLeft < 0 ? `-${Math.abs(stepsLeft)}` : stepsLeft === 0 ? '收割' : stepsLeft}
          </span>
        </div>

        {/* 實體錢袋徽章 */}
        <button
          type="button"
          onClick={() => setShowGoldInfo((v) => !v)}
          title="點擊查看零用錢說明"
          className="qh-btn-3d qh-btn-wood flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2 py-1"
        >
          <AssetIcon assetKey="ui_gold_coin" className="h-4 w-4 object-contain" />
          <span className="font-mono text-xs font-black tabular-nums text-[#4A3525] lg:text-sm">
            {shopGold}
          </span>
        </button>

        {/* 雪克杯狂熱鈕 */}
        {showFever && (
          <button
            type="button"
            disabled={feverCharge < 100 || phase !== 'IDLE'}
            onClick={() => {
              audioManager.playSfx('sfx_shaker_shake');
              activateFever();
            }}
            title={feverCharge >= 100 ? '點擊開啟搖搖杯狂熱！' : `雪克能量 ${feverCharge}%`}
            className={`qh-btn-3d flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2 py-1 font-mono text-xs font-black tabular-nums disabled:cursor-default disabled:opacity-80 ${
              phase === 'FEVER_ACTIVE'
                ? 'qh-btn-vermilion animate-hint-pulse'
                : feverCharge >= 100
                  ? 'qh-btn-gold animate-hint-pulse'
                  : 'bg-[#E8D5BE] text-[#8C5E35]'
            }`}
          >
            <AssetIcon assetKey="ui_fever_flame" className="h-3.5 w-3.5 object-contain" />
            <span>
              {phase === 'FEVER_ACTIVE'
                ? '狂熱!'
                : feverCharge >= 100
                  ? '開搖!'
                  : `${feverCharge}%`}
            </span>
          </button>
        )}
      </div>

      {/* 零用錢說明氣泡 */}
      {showGoldInfo && (
        <div
          role="tooltip"
          onClick={() => setShowGoldInfo(false)}
          className="qh-sticker-shadow absolute top-full right-0 z-30 mt-1.5 w-64 rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] p-2.5 text-left text-xs font-bold leading-snug text-[#4A3525]"
        >
          過關發薪（底薪 + 剩餘步數獎金 + 利息）→ 夜市雜貨舖買法寶／升食譜
        </div>
      )}

      {/* 3. Balatro 街機計分木槽（交單時彈跳亮起） */}
      <motion.div
        key={activeBreakdown ? `${activeBreakdown.finalScore}-${displayChips}-${displayMult}` : 'idle'}
        initial={activeBreakdown ? { scale: 0.96, y: 2 } : false}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 22 }}
        className={`qh-carved-well flex items-center justify-between gap-1.5 overflow-hidden rounded-xl border-2 border-[#4A3525] font-black whitespace-nowrap ${
          isTight ? 'h-7 px-1.5 text-[11px]' : 'h-8 px-2 text-xs lg:h-9 lg:px-3 lg:text-sm'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <span className="rounded-md border border-[#4A3525] bg-[#A8D8EA] px-2 py-0.5 font-mono font-black tabular-nums text-[#4A3525] shadow-[0_1px_0_#4A3525]">
            靈石 {displayChips}
          </span>
          <span className="qh-game-num font-mono text-xs font-black lg:text-sm">×</span>
          <span className="rounded-md border border-[#4A3525] bg-[#F7A072] px-2 py-0.5 font-mono font-black tabular-nums text-[#4A3525] shadow-[0_1px_0_#4A3525]">
            倍率 {displayMult}
          </span>
          {activeBreakdown?.rushMult && activeBreakdown.rushMult > 1 && (
            <span className="inline-flex items-center gap-0.5 rounded-md border border-[#4A3525] bg-[#F4B942] px-1.5 py-0.5 font-mono font-black tabular-nums text-[#4A3525] shadow-[0_1px_0_#4A3525]">
              <AssetIcon assetKey="ui_rush_bolt" className="h-3.5 w-3.5 object-contain" />
              <span>×{activeBreakdown.rushMult}</span>
            </span>
          )}
        </div>

        {activeBreakdown ? (
          <span className="qh-game-num-gold animate-score-pop font-mono text-sm font-black tabular-nums lg:text-base">
            +{activeBreakdown.finalScore}
          </span>
        ) : (
          <span className="font-mono text-xs font-black tabular-nums text-[#FFF3C4] lg:text-sm">
            交單計分
          </span>
        )}
      </motion.div>
    </header>
  );
}
