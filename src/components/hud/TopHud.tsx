import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '../../store/useGameStore';
import { getStageForDay } from '../../data';
import { getAssetEntry } from '../../data/assetsManifest';
import {
  FEVER_CONFIG,
  canFulfillOrder,
  estimateOrderScore,
} from '../../engine';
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
  const tickFever = useGameStore((s) => s.tickFever);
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
  const feverFreeSpawnsLeft = useGameStore((s) => s.feverFreeSpawnsLeft);
  const setShowRecipeBook = useGameStore((s) => s.setShowRecipeBook);
  const setShowGachaDressing = useGameStore((s) => s.setShowGachaDressing);
  const gachaTickets = useGameStore((s) => s.gachaTickets);
  const hapticsEnabled = useGameStore((s) => s.hapticsEnabled);
  const setHapticsEnabled = useGameStore((s) => s.setHapticsEnabled);
  const [showGoldInfo, setShowGoldInfo] = useState(false);
  const [showMoreDrawer, setShowMoreDrawer] = useState(false);
  const [audioSettings, setAudioSettings] = useState(() => audioManager.getSettings());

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

  const isFeverActive = feverRemainingMs > 0;
  useEffect(() => {
    if (!isFeverActive) return;
    if (phase === 'STAGE_SETTLE' || phase === 'SHOP_PHASE' || phase === 'TITLE_LOCKED') {
      return;
    }
    const t = window.setInterval(() => {
      tickFever(100);
    }, 100);
    return () => window.clearInterval(t);
  }, [isFeverActive, phase, tickFever]);

  const isTight = compactLevel >= 1;
  const dayPlaquePath = getAssetEntry('ui_day_plaque').path;
  const pillStepsPath = getAssetEntry('ui_pill_steps').path;
  const pillCoinPath = getAssetEntry('ui_pill_coin').path;

  return (
    <header className={`relative flex flex-col ${isTight ? 'gap-1' : 'gap-1.5'}`}>
      {/* 1. 雕刻木牌匾（9-slice border-image 保護四角雕花不失真）＋ 3 顆方形紙雕按鈕 */}
      <div className={`flex items-center justify-between ${isTight ? 'gap-1' : 'gap-1.5 lg:gap-2'}`}>
        <div
          style={{
            borderStyle: 'solid',
            borderWidth: isTight ? '8px' : '10px',
            borderImageSource: `url(${dayPlaquePath})`,
            borderImageSlice: '24 fill',
            borderImageRepeat: 'stretch',
          }}
          className={`flex min-w-0 flex-1 items-center bg-transparent drop-shadow-[0_3px_0_rgba(74,53,37,0.32)] ${
            isTight ? 'gap-1 px-1 py-0' : 'gap-1.5 px-1.5 py-0 lg:gap-2'
          }`}
        >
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
        </div>

        <button
          type="button"
          onClick={() => {
            audioManager.playSfx('sfx_ui_click');
            setShowGachaDressing(true);
          }}
          aria-label="裝扮"
          title="開啟扭蛋換裝與裝潢"
          className="relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center bg-transparent p-0 transition-transform active:scale-95 lg:h-11 lg:w-11"
        >
          <AssetIcon
            assetKey="ui_btn_wardrobe"
            className="h-full w-full object-contain drop-shadow-[0_2px_2px_rgba(74,53,37,0.32)]"
          />
          {gachaTickets > 0 && (
            <span className="qh-type-tag pointer-events-none absolute -top-1 -right-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-[#4A3525] bg-[#E85D4A] px-1 leading-none text-[#FFF8EE] shadow-sm">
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
          aria-label="圖鑑"
          title="開啟圖鑑"
          className="relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center bg-transparent p-0 transition-transform active:scale-95 lg:h-11 lg:w-11"
        >
          <AssetIcon
            assetKey="ui_btn_recipe"
            className="h-full w-full object-contain drop-shadow-[0_2px_2px_rgba(74,53,37,0.32)]"
          />
        </button>

        <button
          type="button"
          onClick={() => {
            audioManager.playSfx('sfx_ui_click');
            setShowMoreDrawer((v) => !v);
          }}
          aria-label="更多功能"
          title="更多功能"
          className="relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center bg-transparent p-0 transition-transform active:scale-95 lg:h-11 lg:w-11"
        >
          <AssetIcon
            assetKey="ui_btn_more"
            className="h-full w-full object-contain drop-shadow-[0_2px_2px_rgba(74,53,37,0.32)]"
          />
        </button>
      </div>

      {/* 2. 紙雕膠囊列：等比定寸步數膠囊 ＋ 銅錢膠囊 ＋ 立體雪克狂熱條 */}
      <div className={`flex items-center ${isTight ? 'gap-1.5' : 'gap-2'}`}>
        {/* 步數膠囊（ui_pill_steps 鎖定比例不拉伸） */}
        <div
          style={{
            backgroundImage: `url(${pillStepsPath})`,
            backgroundSize: 'contain',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
          }}
          className={`flex h-9 w-[82px] shrink-0 items-center justify-end pr-3 pl-9 font-black tabular-nums drop-shadow-[0_2px_0_#4A3525] lg:h-10 lg:w-[96px] lg:pr-4 lg:pl-11 ${
            stepsLeft <= 5 ? 'animate-hint-pulse text-[#B83A2A]' : 'text-[#4A3525]'
          }`}
          title="點擊工作台消耗 1 步；剩餘步數過關可換零用錢"
        >
          <span className="qh-type-hud-lg leading-none">
            {stepsLeft < 0 ? `-${Math.abs(stepsLeft)}` : stepsLeft === 0 ? '收割' : stepsLeft}
          </span>
        </div>

        {/* 銅錢膠囊（ui_pill_coin 鎖定比例不拉伸） */}
        <button
          type="button"
          onClick={() => setShowGoldInfo((v) => !v)}
          title="點擊查看零用錢說明"
          style={{
            backgroundImage: `url(${pillCoinPath})`,
            backgroundSize: 'contain',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
          }}
          className="flex h-9 w-[82px] shrink-0 cursor-pointer items-center justify-end pr-3 pl-9 font-black text-[#4A3525] tabular-nums drop-shadow-[0_2px_0_#4A3525] transition-transform active:scale-95 lg:h-10 lg:w-[96px] lg:pr-4 lg:pl-11"
        >
          <span className="qh-type-hud-lg leading-none">{shopGold}</span>
        </button>

        {/* 立體紙雕雪克狂熱條 */}
        {showFever && (
          <button
            type="button"
            disabled={feverCharge < 100 || phase !== 'IDLE' || isFeverActive}
            onClick={() => {
              audioManager.playSfx('sfx_shaker_shake');
              activateFever();
            }}
            title={
              isFeverActive
                ? '狂熱倒數中（免步保連 ＋ 全業績 ×1.5）'
                : feverCharge >= 100
                  ? '點擊開啟搖搖杯狂熱！'
                  : `雪克能量 ${feverCharge}%`
            }
            className={`relative flex h-9 min-w-[84px] flex-1 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-[#4A3525] bg-[#6E4A2E] pr-2.5 pl-7 shadow-[inset_0_2px_4px_rgba(74,53,37,0.45),0_3px_0_#4A3525,0_5px_6px_rgba(74,53,37,0.2)] transition-transform active:scale-95 disabled:cursor-default lg:h-10 lg:pl-9 ${
              feverCharge >= 100 && phase === 'IDLE' && !isFeverActive ? 'animate-hint-pulse' : ''
            }`}
          >
            <div
              className={`absolute inset-y-0 left-0 transition-all duration-100 ${
                isFeverActive ? 'bg-[#E85D4A]' : 'bg-[#E9B949]'
              }`}
              style={{
                width: `${
                  isFeverActive
                    ? Math.min(100, (feverRemainingMs / FEVER_CONFIG.durationMs) * 100)
                    : Math.min(100, feverCharge)
                }%`,
              }}
            />
            <AssetIcon
              assetKey="spawner_tea"
              className="pointer-events-none absolute left-1 z-10 h-6 w-6 object-contain drop-shadow-[0_1px_1px_rgba(74,53,37,0.4)] lg:h-8 lg:w-8"
            />
            <span
              className={`qh-type-hud-md relative z-10 leading-none font-black tabular-nums ${
                isFeverActive
                  ? 'text-[#FFF8EE]'
                  : feverCharge >= 55
                    ? 'text-[#4A3525]'
                    : 'text-[#FFF8EE]'
              }`}
            >
              {isFeverActive
                ? feverFreeSpawnsLeft > 0
                  ? `狂熱 ${(feverRemainingMs / 1000).toFixed(1)}s · 免步 ${feverFreeSpawnsLeft}`
                  : `狂熱 ×1.5 · ${(feverRemainingMs / 1000).toFixed(1)}s`
                : feverCharge >= 100
                  ? '開搖!'
                  : `${feverCharge}%`}
            </span>
          </button>
        )}
      </div>

      {/* 3. 細長紙雕營業額進度條（含左側立體圓形滑鈕） */}
      <div className="flex flex-col gap-0.5 px-0.5">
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
        <div className="relative flex items-center pl-1.5">
          <span
            aria-hidden="true"
            className="absolute left-0 z-10 h-4 w-4 rounded-full border-2 border-[#4A3525] bg-[#E3C196] shadow-[0_2px_0_#4A3525]"
          />
          <div
            className={`w-full overflow-hidden rounded-full border-2 border-[#4A3525] bg-[#D8BFA0] p-0.5 shadow-[inset_0_2px_4px_rgba(74,53,37,0.42),0_2px_0_rgba(74,53,37,0.28)] ${
              isTight ? 'h-3' : 'h-3.5 lg:h-4'
            }`}
          >
            <div
              className="h-full rounded-full bg-[#B5653B] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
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

      {/* ⋯ 聲音與震動設定抽屜 */}
      {showMoreDrawer && (
        <div
          role="dialog"
          aria-label="聲音與設定"
          onClick={(e) => e.stopPropagation()}
          className="qh-sticker-shadow absolute top-full right-0 z-30 mt-1.5 w-64 rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] p-3 text-left text-xs font-bold leading-snug text-[#4A3525]"
        >
          <div className="mb-2.5 flex items-center justify-between border-b border-[#C89B6E]/50 pb-1.5">
            <span className="text-sm font-black text-[#4A3525]">聲音與手感設定</span>
            <button
              type="button"
              onClick={() => {
                audioManager.playSfx('sfx_ui_click');
                setShowMoreDrawer(false);
              }}
              className="cursor-pointer rounded-md border border-[#4A3525] bg-[#E8D5BE] px-2 py-0.5 text-xs font-black text-[#4A3525]"
            >
              關閉
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#4A3525]">總聲音開關</span>
              <button
                type="button"
                onClick={() => {
                  const next = audioManager.setSettings({ muted: !audioSettings.muted });
                  setAudioSettings(next);
                  if (!next.muted) audioManager.playSfx('sfx_ui_click');
                }}
                className={`min-h-8 cursor-pointer rounded-lg border-2 border-[#4A3525] px-2.5 text-xs font-black ${
                  audioSettings.muted
                    ? 'bg-[#E85D4A] text-[#FFF8EE]'
                    : 'bg-[#D8E8C8] text-[#4A3525]'
                }`}
              >
                {audioSettings.muted ? '已靜音' : '開啟中'}
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs font-bold text-[#4A3525]">
                <span>背景音樂</span>
                <span className="tabular-nums text-[#8C5E35]">
                  {Math.round(audioSettings.bgmVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audioSettings.bgmVolume * 100)}
                onChange={(e) => {
                  const val = Number(e.target.value) / 100;
                  setAudioSettings(audioManager.setSettings({ bgmVolume: val }));
                }}
                className="h-2 w-full cursor-pointer accent-[#8C5E35]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs font-bold text-[#4A3525]">
                <span>互動音效</span>
                <span className="tabular-nums text-[#8C5E35]">
                  {Math.round(audioSettings.sfxVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audioSettings.sfxVolume * 100)}
                onChange={(e) => {
                  const val = Number(e.target.value) / 100;
                  setAudioSettings(audioManager.setSettings({ sfxVolume: val }));
                }}
                onPointerUp={() => audioManager.playSfx('sfx_ui_click')}
                onKeyUp={() => audioManager.playSfx('sfx_ui_click')}
                className="h-2 w-full cursor-pointer accent-[#8C5E35]"
              />
            </label>

            <div className="flex items-center justify-between pt-0.5">
              <span className="text-xs font-bold text-[#4A3525]">觸覺震動回饋</span>
              <button
                type="button"
                onClick={() => {
                  const next = !hapticsEnabled;
                  setHapticsEnabled(next);
                  setAudioSettings(audioManager.getSettings());
                  audioManager.playSfx('sfx_ui_click');
                }}
                className={`min-h-8 cursor-pointer rounded-lg border-2 border-[#4A3525] px-2.5 text-xs font-black ${
                  hapticsEnabled
                    ? 'bg-[#D8E8C8] text-[#4A3525]'
                    : 'bg-[#E8D5BE] text-[#8C5E35]'
                }`}
              >
                {hapticsEnabled ? '開啟中' : '已關閉'}
              </button>
            </div>
          </div>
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
        className={`qh-type-hud-md flex items-center justify-between gap-1.5 overflow-hidden rounded-xl border-2 border-[#4A3525] bg-[#FFF9EE] font-black whitespace-nowrap shadow-[0_3px_0_#C8AD8D,0_5px_0_#4A3525] ${
          phase === 'RESOLVING_MERGE' ? 'cursor-pointer ring-2 ring-[#F4B942]' : ''
        } ${
          isTight ? 'min-h-8 px-1.5 py-0.5' : 'min-h-9 px-2.5 py-0.5 lg:min-h-10 lg:px-3'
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
          <span className="qh-type-hud-md inline-flex items-center justify-center font-black leading-none text-[#4A3525]">×</span>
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
          <span className="qh-type-hud-md inline-flex items-center justify-center truncate leading-none font-black text-[#6E4726]">
            {rightStatus}
          </span>
        )}
      </motion.div>
    </header>
  );
}
