import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useGameStore } from '../../store/useGameStore';
import { JOKERS_BY_ID, LAYOUTS_BY_ID, getAssetEntry, getStageForDay, shouldRenderRealAsset } from '../../data';
import { audioManager } from '../../audio/audioManager';
import { AssetIcon } from '../common/AssetIcon';
import type { CompactLevel } from '../../hooks/useViewportLayout';

export interface JokerBarProps {
  isLandscape?: boolean;
  compactLevel?: CompactLevel;
}

export function JokerBar({ isLandscape = false, compactLevel = 0 }: JokerBarProps) {
  const jokers = useGameStore((s) => s.jokers);
  const maxJokerSlots = useGameStore((s) => s.maxJokerSlots);
  const unlockedUiFeatures = useGameStore((s) => s.unlockedUiFeatures);
  const day = useGameStore((s) => s.day);
  const activeIndex = useGameStore((s) => s.activeJokerHighlightIndex);
  const resolvingBreakdown = useGameStore((s) => s.resolvingBreakdown);
  const scoreAnimStage = useGameStore((s) => s.scoreAnimStage);
  const activeJokerStepIndex = useGameStore((s) => s.activeJokerStepIndex);
  const phase = useGameStore((s) => s.phase);
  const softlockWarning = useGameStore((s) => s.softlockWarning);
  const reorderJokers = useGameStore((s) => s.reorderJokers);
  const skipScoreAnimation = useGameStore((s) => s.skipScoreAnimation);

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [selectedTip, setSelectedTip] = useState<{
    id: string;
    name: string;
    effectLabel: string;
    description: string;
  } | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const startXRef = useRef(0);

  useEffect(() => {
    if (!selectedTip) return;
    const handleOutsidePointerDown = (ev: PointerEvent) => {
      const target = ev.target as Node | null;
      if (!target) return;
      if (tipRef.current?.contains(target) || barRef.current?.contains(target)) {
        return;
      }
      setSelectedTip(null);
    };
    window.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => window.removeEventListener('pointerdown', handleOutsidePointerDown);
  }, [selectedTip]);

  const jokersUnlocked =
    unlockedUiFeatures.includes('joker_bar_5slot') || day >= 2 || jokers.length > 0;
  const stage = getStageForDay(day);
  const layout = stage ? LAYOUTS_BY_ID[stage.layoutId] : undefined;

  const handlePointerDown = (idx: number, e: React.PointerEvent) => {
    if (phase === 'RESOLVING_MERGE') {
      skipScoreAnimation();
      return;
    }
    if (!jokers[idx]) return;
    startXRef.current = e.clientX;
    setDragIdx(idx);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerUp = (idx: number, e: React.PointerEvent) => {
    if (dragIdx === null) return;
    const dx = e.clientX - startXRef.current;
    if (Math.abs(dx) < 8) {
      const def = JOKERS_BY_ID[jokers[idx]];
      if (def) {
        audioManager.playSfx('sfx_ui_click');
        const effectLabel =
          def.effectType === 'add_chips'
            ? `+${def.value} 靈石`
            : def.effectType === 'add_mult'
              ? `+${def.value} 倍`
              : `×${def.value} 倍`;
        setSelectedTip((prev) =>
          prev?.id === def.id
            ? null
            : { id: def.id, name: def.name, effectLabel, description: def.description }
        );
      }
      setDragIdx(null);
      return;
    }

    if (barRef.current) {
      const rect = barRef.current.getBoundingClientRect();
      const slotWidth = rect.width / 5;
      const targetSlot = Math.max(
        0,
        Math.min(jokers.length - 1, Math.floor((e.clientX - rect.left) / slotWidth))
      );
      if (targetSlot !== dragIdx) {
        audioManager.playSfx('sfx_ui_click');
        reorderJokers(dragIdx, targetSlot);
      }
    }
    setDragIdx(null);
  };

  const isTight = compactLevel >= 1;
  const slotHeightClass = isTight
    ? 'h-10'
    : isLandscape
      ? 'h-14 lg:h-[4.5rem]'
      : 'h-12';

  return (
    <section className={`relative flex shrink-0 items-stretch ${isTight ? 'gap-1' : 'gap-1.5 lg:gap-2.5'}`}>
      {/* 左側：雕刻木質鎮店法寶展示架 */}
      {jokersUnlocked ? (
        <div
          ref={barRef}
          onClick={() => {
            if (phase === 'RESOLVING_MERGE') skipScoreAnimation();
          }}
          className={`qh-board-surface qh-wood-plank grid flex-1 grid-cols-5 rounded-xl border-2 border-[#4A3525] ${
            isTight ? 'gap-1 p-1' : 'gap-1.5 p-1.5 lg:gap-2 lg:p-2'
          }`}
        >
          {Array.from({ length: 5 }).map((_, idx) => {
            const jId = jokers[idx];
            const def = jId ? JOKERS_BY_ID[jId] : null;
            const isHighlighted = activeIndex === idx;
            const isDraggingThis = dragIdx === idx;

            if (!def) {
              const isLockedSlot = idx >= maxJokerSlots;
              return (
                <div
                  key={`empty-${idx}`}
                  title={isLockedSlot ? '於夜市法寶雜貨舖購買「擴充卡槽券」解鎖' : '可於夜市裝備法寶'}
                  className={`qh-carved-well qh-type-tag flex ${slotHeightClass} items-center justify-center rounded-lg border-2 ${
                    isLockedSlot
                      ? 'border-[#4A3525]/60 text-[#FFF3C4]/80'
                      : 'border-[#4A3525]/45 text-[#FFF3C4]/70'
                  }`}
                >
                  {isLockedSlot ? (
                    <span className="inline-flex items-center justify-center gap-1 leading-none">
                      <AssetIcon assetKey="ui_lock" className="h-4 w-4 shrink-0 object-contain" />
                      <span className="hidden sm:inline">第5槽</span>
                    </span>
                  ) : (
                    '空槽'
                  )}
                </div>
              );
            }

            const jokerArt = getAssetEntry(def.assetKey);
            const hasRealArt = shouldRenderRealAsset(jokerArt);
            const tiltClass = idx % 2 === 0 ? '-rotate-1' : 'rotate-1';
            const activeStep =
              scoreAnimStage === 'JOKER' && isHighlighted
                ? resolvingBreakdown?.jokerSteps[activeJokerStepIndex ?? -1] ?? null
                : null;
            const isTriggeredHighlight = Boolean(activeStep?.triggered);
            const isUntriggeredDim = Boolean(activeStep && !activeStep.triggered);

            let badgeLabel = '';
            let badgeColor = 'bg-[#A8D8EA] text-[#4A3525]';
            if (activeStep?.triggered) {
              if (activeStep.effectType === 'add_chips') {
                badgeLabel = `+${activeStep.deltaValue} 靈石`;
                badgeColor = 'bg-[#A8D8EA] text-[#4A3525]';
              } else if (activeStep.effectType === 'add_mult') {
                badgeLabel = `+${activeStep.deltaValue} 倍`;
                badgeColor = 'bg-[#F7A072] text-[#4A3525]';
              } else {
                badgeLabel = `×${activeStep.deltaValue} 倍`;
                badgeColor = 'bg-[#E85D4A] text-[#FFF8EE]';
              }
            }

            return (
              <div
                key={`${jId}-${idx}`}
                onPointerDown={(e) => handlePointerDown(idx, e)}
                onPointerUp={(e) => handlePointerUp(idx, e)}
                className={`qh-sticker-shadow-sm relative flex ${slotHeightClass} cursor-grab flex-col items-center justify-center rounded-lg border-2 border-[#4A3525] px-1 text-center transition-all lg:px-1.5 ${
                  isTriggeredHighlight
                    ? 'animate-score-pop z-20 scale-110 bg-[#F4B942] ring-2 ring-[#E85D4A]'
                    : isUntriggeredDim
                      ? 'z-10 scale-95 bg-[#E8D5BE] opacity-55 grayscale-[40%]'
                      : isHighlighted
                        ? 'animate-score-pop z-10 scale-105 bg-[#F4B942] ring-2 ring-[#E85D4A]'
                        : isDraggingThis
                          ? 'z-10 scale-105 bg-[#FFF8EE] opacity-85'
                          : `${tiltClass} bg-gradient-to-b from-[#FFFDF7] to-[#FFF3C4] hover:rotate-0`
                }`}
              >
                <AnimatePresence>
                  {isTriggeredHighlight && badgeLabel && (
                    <motion.div
                      key={`delta-${activeJokerStepIndex}-${badgeLabel}`}
                      initial={{ opacity: 0, y: 8, scale: 0.75 }}
                      animate={{ opacity: 1, y: -6, scale: 1 }}
                      exit={{ opacity: 0, y: -14, scale: 0.85 }}
                      transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                      className={`qh-tag qh-type-tag pointer-events-none absolute -top-5 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-[#4A3525] shadow-[0_2px_0_#4A3525] tabular-nums ${badgeColor}`}
                    >
                      {badgeLabel}
                    </motion.div>
                  )}
                  {isUntriggeredDim && (
                    <motion.div
                      key={`miss-${activeJokerStepIndex}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: -4 }}
                      exit={{ opacity: 0 }}
                      className="qh-tag qh-type-tag pointer-events-none absolute -top-5 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#4A3525] bg-[#F7EFE2] text-[#8C5E35]"
                    >
                      未觸發
                    </motion.div>
                  )}
                </AnimatePresence>
                <span
                  aria-hidden="true"
                  className="qh-washi-tape pointer-events-none absolute -top-1.5 left-1/2 h-2 w-6 -translate-x-1/2 -rotate-2 rounded-sm"
                />
                {hasRealArt && (
                  <img
                    src={jokerArt.path}
                    alt={def.name}
                    draggable={false}
                    className="pointer-events-none h-9 w-9 object-contain sm:h-10 sm:w-10 lg:h-14 lg:w-14"
                  />
                )}
                <span
                  className={`qh-type-tag rounded border border-[#4A3525]/70 bg-[#FFF8EE]/95 px-1 leading-none font-black tabular-nums text-[#B83A2A] ${
                    hasRealArt ? 'absolute right-0.5 bottom-0.5 py-0.5 shadow-[0_1px_0_#4A3525]' : 'py-0.5'
                  }`}
                >
                  {def.effectType === 'add_chips'
                    ? `+${def.value}`
                    : def.effectType === 'add_mult'
                      ? `+${def.value}倍`
                      : `×${def.value}`}
                </span>
                {!hasRealArt && (
                  <span className="qh-type-tag w-full truncate text-[#4A3525]">
                    {def.name}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div
          className={`qh-wood-plank flex flex-1 items-center justify-between rounded-xl border-2 border-[#4A3525] ${
            isTight ? 'px-2 py-1' : 'px-3 py-1.5'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="qh-tag qh-type-tag rounded-md border-2 border-[#4A3525] bg-[#FFF3C4] text-[#4A3525] shadow-[0_1px_0_#4A3525]">
              <AssetIcon assetKey="ui_recipe_tea_icon" className="h-4 w-4 shrink-0 object-contain" />
              <span>{layout?.name ?? '巷口茶桌'}</span>
            </span>
            <span className="qh-type-hud-md text-[#4A3525] drop-shadow-[0_1px_0_rgba(255,248,238,0.5)]">
              法寶展示架 Day 2 開張
            </span>
          </div>
          <span className="qh-tag qh-type-tag hidden rounded-full border border-[#4A3525] bg-[#FFF8EE]/80 text-[#8C5E35] lg:inline-flex">
            5 槽法寶架
          </span>
        </div>
      )}

      {/* 右側：實體木框朱紅回收托盤 */}
      <div
        id="qh-recycle-zone"
        title="拖曳道具至此回收（+1金 · 0步）"
        className={`qh-sticker-shadow-sm flex w-16 shrink-0 flex-col items-center justify-center rounded-xl border-2 border-[#4A3525] px-1.5 py-1 text-center transition lg:w-[90px] ${
          softlockWarning
            ? 'animate-hint-pulse bg-gradient-to-b from-[#F06D5A] to-[#B83A2A] text-[#FFF8EE]'
            : phase === 'DRAGGING'
              ? 'bg-gradient-to-b from-[#FFF3C4] to-[#F4B942] text-[#4A3525] ring-2 ring-[#E85D4A]'
              : 'bg-gradient-to-b from-[#F7EFE2] to-[#E8D5BE] text-[#B83A2A]'
        } data-[drag-over=true]:scale-105 data-[drag-over=true]:bg-gradient-to-b data-[drag-over=true]:from-[#F06D5A] data-[drag-over=true]:to-[#B83A2A] data-[drag-over=true]:text-[#FFF8EE] data-[drag-over=true]:ring-2 data-[drag-over=true]:ring-[#F4B942]`}
      >
        <AssetIcon assetKey="ui_recycle_tray" className="h-5 w-5 shrink-0 object-contain lg:h-6 lg:w-6" />
        <span className="qh-type-hud-md leading-tight">回收</span>
        <span className="qh-type-tag leading-tight tabular-nums opacity-95">
          +1金
        </span>
      </div>

      {/* 點擊法寶顯示的浮動說明氣泡卡（點擊任意處關閉） */}
      {selectedTip && (
        <div
          ref={tipRef}
          onClick={() => setSelectedTip(null)}
          className={`qh-sticker-shadow-sm absolute right-0 left-0 z-50 cursor-pointer rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] px-3 py-2 text-[#4A3525] shadow-[0_4px_0_#4A3525] ${
            isLandscape ? 'top-full mt-2' : 'bottom-full mb-2'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-black text-[#4A3525] lg:text-sm">
                {selectedTip.name}
              </span>
              <span className="qh-tag qh-type-tag rounded-full border border-[#4A3525] bg-[#FFF3C4] px-2 text-[#B83A2A] tabular-nums">
                {selectedTip.effectLabel}
              </span>
            </div>
            <button
              type="button"
              aria-label="關閉法寶說明"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedTip(null);
              }}
              className="qh-type-tag inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#4A3525]/50 bg-[#F7EFE2] leading-none font-black text-[#4A3525]"
            >
              ✕
            </button>
          </div>
          <p className="qh-type-hud-md mt-1 leading-snug text-[#4A3525]">
            {selectedTip.description}
          </p>
          <p className="qh-type-tag mt-0.5 leading-snug text-[#8C5E35]">
            左右拖曳可調整順序：+倍 放左側、×倍 放右側收益最高（點擊任意處關閉）
          </p>
        </div>
      )}
    </section>
  );
}
