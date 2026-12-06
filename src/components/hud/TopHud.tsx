import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '../../store/useGameStore';
import { getStageForDay } from '../../data';
import { canFulfillOrder, estimateOrderScore } from '../../engine';
import { audioManager } from '../../audio/audioManager';
import { AssetIcon } from '../common/AssetIcon';
import type { CompactLevel } from '../../hooks/useViewportLayout';

function formatCompactScore(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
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
  const scoreAnimStage = useGameStore((s) => s.scoreAnimStage);
  const activeJokerStepIndex = useGameStore((s) => s.activeJokerStepIndex);
  const skipScoreAnimation = useGameStore((s) => s.skipScoreAnimation);
  const draggingFrom = useGameStore((s) => s.draggingFrom);
  const dragHoveredOrderId = useGameStore((s) => s.dragHoveredOrderId);
  const selectedOrderId = useGameStore((s) => s.selectedOrderId);
  const board = useGameStore((s) => s.board);
  const orders = useGameStore((s) => s.orders);
  const jokers = useGameStore((s) => s.jokers);
  const recipeLevels = useGameStore((s) => s.recipeLevels);
  const starterId = useGameStore((s) => s.starterId);
  const feverRemainingMs = useGameStore((s) => s.feverRemainingMs);
  const setShowRecipeBook = useGameStore((s) => s.setShowRecipeBook);
  const setShowGachaDressing = useGameStore((s) => s.setShowGachaDressing);
  const gachaTickets = useGameStore((s) => s.gachaTickets);
  const [showGoldInfo, setShowGoldInfo] = useState(false);
  const [showMoreDrawer, setShowMoreDrawer] = useState(false);

  const stage = getStageForDay(day);
  const isEndless = day > 7 || Boolean(stage.isEndless);
  const progressPct = Math.min(100, Math.round((stageScore / Math.max(1, targetScore)) * 100));
  const showFever = unlockedUiFeatures.includes('fever_shaker_bar') || day >= 3;

  let chipsDisplay = '0';
  let multDisplay = '1';
  let rightStatus = '交單計分';
  let showGoldResult = false;
  let rushMultValue: number | undefined;
  let animKey = 'idle';

  if (phase === 'RESOLVING_MERGE' && resolvingBreakdown) {
    rushMultValue = resolvingBreakdown.rushMult;
    if (scoreAnimStage === 'BASE') {
      chipsDisplay = String(resolvingBreakdown.baseChips);
      multDisplay = String(
        Number((resolvingBreakdown.baseMult * resolvingBreakdown.terrainMult).toFixed(2))
      );
      rightStatus = '基礎計分';
      animKey = `base-${chipsDisplay}-${multDisplay}`;
    } else if (scoreAnimStage === 'JOKER') {
      const step = resolvingBreakdown.jokerSteps[activeJokerStepIndex ?? 0];
      chipsDisplay = String(step?.chipsAfter ?? resolvingBreakdown.baseChips);
      multDisplay = String(step?.multAfter ?? resolvingBreakdown.baseMult);
      rightStatus = step ? (step.triggered ? step.jokerName : `${step.jokerName}·未觸發`) : '法寶加成';
      animKey = `joker-${activeJokerStepIndex}-${chipsDisplay}-${multDisplay}`;
    } else if (scoreAnimStage === 'POST_MULT') {
      chipsDisplay = String(resolvingBreakdown.baseChips + resolvingBreakdown.addedChips);
      multDisplay = String(
        resolvingBreakdown.finalMult ??
          Number(
            ((resolvingBreakdown.baseMult + resolvingBreakdown.addedMult) *
              resolvingBreakdown.productMult).toFixed(2)
          )
      );
      rightStatus = '急單／狂熱加成!';
      animKey = `post-${chipsDisplay}-${multDisplay}`;
    } else {
      chipsDisplay = String(resolvingBreakdown.baseChips + resolvingBreakdown.addedChips);
      multDisplay = String(
        resolvingBreakdown.finalMult ??
          Number(
            ((resolvingBreakdown.baseMult + resolvingBreakdown.addedMult) *
              resolvingBreakdown.productMult).toFixed(2)
          )
      );
      rightStatus = `+${resolvingBreakdown.finalScore}`;
      showGoldResult = true;
      animKey = `final-${resolvingBreakdown.finalScore}`;
    }
  } else if (phase === 'DRAGGING' && dragHoveredOrderId && draggingFrom) {
    const hoveredOrder = orders.find((o) => o.id === dragHoveredOrderId);
    if (hoveredOrder) {
      const check = canFulfillOrder(board, hoveredOrder, draggingFrom);
      if (check.canFulfill) {
        const est = estimateOrderScore({
          order: hoveredOrder,
          matchedCells: check.matchedCells,
          board,
          jokers,
          recipeLevels,
          starterId,
          stepsLeft,
          isFeverActive: feverRemainingMs > 0,
        });
        rushMultValue = est.rushMult > 1 ? est.rushMult : undefined;
        chipsDisplay =
          est.minChips !== est.maxChips ? `${est.minChips}~${est.maxChips}` : String(est.minChips);
        multDisplay =
          est.minMult !== est.maxMult ? `${est.minMult}~${est.maxMult}` : String(est.minMult);
        rightStatus =
          est.hasRandomness && est.minScore !== est.maxScore
            ? `預計 +${est.minScore}~${est.maxScore}`
            : `預計 +${est.minScore}`;
        showGoldResult = true;
        animKey = `preview-${hoveredOrder.id}-${rightStatus}`;
      }
    }
  } else if (selectedOrderId && phase === 'IDLE') {
    const selectedOrder = orders.find((o) => o.id === selectedOrderId);
    if (selectedOrder) {
      const check = canFulfillOrder(board, selectedOrder, null);
      const est = estimateOrderScore({
        order: selectedOrder,
        matchedCells: check.canFulfill ? check.matchedCells : [],
        board,
        jokers,
        recipeLevels,
        starterId,
        stepsLeft,
        isFeverActive: feverRemainingMs > 0,
      });
      rushMultValue = est.rushMult > 1 ? est.rushMult : undefined;
      chipsDisplay =
        est.minChips !== est.maxChips ? `${est.minChips}~${est.maxChips}` : String(est.minChips);
      multDisplay =
        est.minMult !== est.maxMult ? `${est.minMult}~${est.maxMult}` : String(est.minMult);
      rightStatus =
        est.hasRandomness && est.minScore !== est.maxScore
          ? `${check.canFulfill ? '可領' : '預計'} +${est.minScore}~${est.maxScore}`
          : `${check.canFulfill ? '可領' : '預計'} +${est.minScore}`;
      showGoldResult = true;
      animKey = `selected-${selectedOrder.id}-${rightStatus}`;
    }
  } else if (lastScoreBreakdown) {
    rushMultValue = lastScoreBreakdown.rushMult;
    chipsDisplay = String(lastScoreBreakdown.baseChips + lastScoreBreakdown.addedChips);
    multDisplay = String(
      lastScoreBreakdown.finalMult ??
        Number(
          ((lastScoreBreakdown.baseMult + lastScoreBreakdown.addedMult) *
            lastScoreBreakdown.productMult).toFixed(2)
        )
    );
    rightStatus = `+${lastScoreBreakdown.finalScore}`;
    showGoldResult = true;
    animKey = `last-${lastScoreBreakdown.finalScore}-${chipsDisplay}-${multDisplay}`;
  }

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
            className={`qh-tag qh-type-tag shrink-0 whitespace-nowrap rounded-md border-2 border-[#4A3525] shadow-[0_1px_0_#4A3525] ${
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
          className="qh-btn-3d qh-btn-wood qh-hud-pill qh-type-hud-md relative h-8 shrink-0 cursor-pointer gap-1.5 rounded-xl px-2.5 lg:h-9 lg:px-3"
        >
          <AssetIcon assetKey="ui_btn_wardrobe" className="h-4 w-4 shrink-0 object-contain" />
          <span>裝扮</span>
          {gachaTickets > 0 && (
            <span className="qh-type-tag inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-[#4A3525] bg-[#E85D4A] px-1 leading-none text-[#FFF8EE]">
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
          className="qh-btn-3d qh-btn-gold qh-hud-pill qh-type-hud-md relative h-8 shrink-0 cursor-pointer gap-1.5 rounded-xl px-2.5 lg:h-9 lg:px-3"
        >
          <AssetIcon assetKey="ui_btn_recipe" className="h-4 w-4 shrink-0 object-contain" />
          <span>圖鑑</span>
        </button>

        <button
          type="button"
          onClick={() => {
            audioManager.playSfx('sfx_ui_click');
            setShowMoreDrawer((v) => !v);
          }}
          aria-label="更多功能"
          title="更多功能"
          className="qh-btn-3d qh-hud-pill qh-type-hud-md relative h-8 shrink-0 cursor-pointer rounded-xl bg-[#FFF8EE] px-2 text-[#4A3525] lg:h-9"
        >
          <AssetIcon assetKey="ui_btn_more" className="h-4 w-4 shrink-0 object-contain" />
        </button>
      </div>

      {/* 2. 浮動實體遊戲徽章列：營業進度條 ＋ 步數圓章 ＋ 錢袋 ＋ 雪克瓶 */}
      <div className={`flex items-center ${isTight ? 'gap-1' : 'gap-1.5 lg:gap-2'}`}>
        {/* 營業額木槽進度條 */}
        <div className="qh-sticker-shadow-sm flex min-w-0 flex-1 flex-col justify-center gap-1 rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] px-2.5 py-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="inline-flex min-w-0 items-center gap-1 leading-none tabular-nums">
              <span className={`qh-game-num-dark truncate ${isTight ? 'text-xs' : 'qh-type-hud-lg'}`}>
                {formatCompactScore(stageScore)}
              </span>
              <span className="qh-type-hud-md shrink-0 font-bold text-[#6E4726]">
                / {formatCompactScore(targetScore)}
              </span>
            </span>
            <span className="qh-type-hud-md inline-flex shrink-0 items-center justify-center leading-none text-[#B83A2A]">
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
          className={`qh-sticker-shadow-sm qh-hud-pill qh-type-hud-lg h-8 shrink-0 gap-1.5 rounded-xl border-2 border-[#4A3525] px-2.5 lg:h-9 ${stepTone}`}
          title="點擊工作台消耗 1 步；剩餘步數過關可換零用錢"
        >
          <StepFootprintSvg className="h-4 w-4 shrink-0" />
          <span>
            {stepsLeft < 0 ? `-${Math.abs(stepsLeft)}` : stepsLeft === 0 ? '收割' : stepsLeft}
          </span>
        </div>

        {/* 實體錢袋徽章 */}
        <button
          type="button"
          onClick={() => setShowGoldInfo((v) => !v)}
          title="點擊查看零用錢說明"
          className="qh-btn-3d qh-btn-wood qh-hud-pill qh-type-hud-lg h-8 shrink-0 cursor-pointer gap-1.5 rounded-xl px-2.5 lg:h-9"
        >
          <AssetIcon assetKey="ui_pill_coin" className="h-4 w-4 shrink-0 object-contain" />
          <span className="text-[#4A3525]">{shopGold}</span>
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
            className={`qh-btn-3d qh-hud-pill qh-type-hud-md h-8 shrink-0 cursor-pointer gap-1 rounded-xl px-2.5 disabled:cursor-default disabled:opacity-80 lg:h-9 ${
              phase === 'FEVER_ACTIVE'
                ? 'qh-btn-vermilion animate-hint-pulse'
                : feverCharge >= 100
                  ? 'qh-btn-gold animate-hint-pulse'
                  : 'bg-[#E8D5BE] text-[#8C5E35]'
            }`}
          >
            <AssetIcon assetKey="ui_fever_flame" className="h-4 w-4 shrink-0 object-contain" />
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

      {/* ⋯ 未來功能擴充抽屜 */}
      {showMoreDrawer && (
        <div
          role="dialog"
          aria-label="更多功能"
          onClick={() => setShowMoreDrawer(false)}
          className="qh-sticker-shadow absolute top-full right-0 z-30 mt-1.5 w-56 rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] p-2.5 text-left text-xs font-bold leading-snug text-[#4A3525]"
        >
          <p className="mb-1 font-black text-[#4A3525]">巷口擴充功能</p>
          <p className="text-[#8C5E35]">成就系統・排行榜・聲音設定（敬請期待）</p>
        </div>
      )}

      {/* 3. Balatro 街機計分木槽（交單時逐階跳分 / 拖曳預覽，點擊可跳過） */}
      <motion.div
        key={animKey}
        initial={animKey !== 'idle' ? { scale: 0.97, y: 1 } : false}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 22 }}
        onClick={() => {
          if (phase === 'RESOLVING_MERGE') skipScoreAnimation();
        }}
        title={phase === 'RESOLVING_MERGE' ? '點擊跳過計分動畫' : undefined}
        className={`qh-carved-well qh-type-hud-md flex items-center justify-between gap-1.5 overflow-hidden rounded-xl border-2 border-[#4A3525] font-black whitespace-nowrap ${
          phase === 'RESOLVING_MERGE' ? 'cursor-pointer ring-2 ring-[#F4B942]' : ''
        } ${
          isTight ? 'min-h-8 px-1.5 py-0.5' : 'min-h-9 px-2 py-0.5 lg:min-h-10 lg:px-3'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <motion.span
            key={`chips-${chipsDisplay}`}
            initial={animKey !== 'idle' ? { scale: 1.14 } : false}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 20 }}
            className="qh-tag qh-type-tag rounded-md border border-[#4A3525] bg-[#A8D8EA] text-[#4A3525] shadow-[0_1px_0_#4A3525] tabular-nums"
          >
            靈石 {chipsDisplay}
          </motion.span>
          <span className="qh-game-num qh-type-hud-md inline-flex items-center justify-center leading-none">×</span>
          <motion.span
            key={`mult-${multDisplay}`}
            initial={animKey !== 'idle' ? { scale: 1.14 } : false}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 20 }}
            className="qh-tag qh-type-tag rounded-md border border-[#4A3525] bg-[#F7A072] text-[#4A3525] shadow-[0_1px_0_#4A3525] tabular-nums"
          >
            倍率 {multDisplay}
          </motion.span>
          {rushMultValue && rushMultValue > 1 && (
            <span className="qh-tag qh-type-tag rounded-md border border-[#4A3525] bg-[#F4B942] text-[#4A3525] shadow-[0_1px_0_#4A3525]">
              <AssetIcon assetKey="ui_rush_bolt" className="h-4 w-4 shrink-0 object-contain" />
              <span>×{rushMultValue}</span>
            </span>
          )}
        </div>

        {showGoldResult ? (
          <span className="qh-game-num-gold qh-type-hud-lg animate-score-pop inline-flex items-center justify-center leading-none tabular-nums">
            {rightStatus}
          </span>
        ) : (
          <span className="qh-type-hud-md inline-flex items-center justify-center truncate leading-none text-[#FFF3C4]">
            {rightStatus}
          </span>
        )}
      </motion.div>
    </header>
  );
}
