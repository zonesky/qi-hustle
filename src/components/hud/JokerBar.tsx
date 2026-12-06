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

function buildJokerTip(def: {
  id: string;
  name: string;
  effectType: 'add_chips' | 'add_mult' | 'mul_mult';
  value: number;
  description: string;
}) {
  const effectLabel =
    def.effectType === 'add_chips'
      ? `+${def.value} 靈石`
      : def.effectType === 'add_mult'
        ? `+${def.value} 倍`
        : `×${def.value} 倍`;
  return { id: def.id, name: def.name, effectLabel, description: def.description };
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

  const [dragState, setDragState] = useState<{
    idx: number;
    startX: number;
    dx: number;
    isActive: boolean;
    targetSlot: number;
  } | null>(null);
  const [selectedTip, setSelectedTip] = useState<{
    id: string;
    name: string;
    effectLabel: string;
    description: string;
  } | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);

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

  const computeTargetSlot = (clientX: number): number => {
    if (!barRef.current) return 0;
    const rect = barRef.current.getBoundingClientRect();
    const slotWidth = Math.max(1, rect.width / 5);
    return Math.max(
      0,
      Math.min(Math.max(0, jokers.length - 1), Math.floor((clientX - rect.left) / slotWidth))
    );
  };

  const handlePointerDown = (idx: number, e: React.PointerEvent) => {
    if (phase === 'RESOLVING_MERGE') {
      skipScoreAnimation();
      return;
    }
    if (!jokers[idx]) return;
    setDragState({
      idx,
      startX: e.clientX,
      dx: 0,
      isActive: false,
      targetSlot: idx,
    });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const isActive = dragState.isActive || Math.abs(dx) >= 6;
    const targetSlot = isActive ? computeTargetSlot(e.clientX) : dragState.idx;
    if (isActive && selectedTip) {
      setSelectedTip(null);
    }
    setDragState((prev) => (prev ? { ...prev, dx, isActive, targetSlot } : null));
  };

  const handlePointerUp = (idx: number, e: React.PointerEvent) => {
    if (!dragState) return;
    if (dragState.isActive) {
      if (dragState.targetSlot !== dragState.idx) {
        audioManager.playSfx('sfx_ui_click');
        reorderJokers(dragState.idx, dragState.targetSlot);
      }
      setDragState(null);
      return;
    }

    if (e.pointerType !== 'mouse') {
      const def = JOKERS_BY_ID[jokers[idx]];
      if (def) {
        audioManager.playSfx('sfx_ui_click');
        const nextTip = buildJokerTip(def);
        setSelectedTip((prev) => (prev?.id === def.id ? null : nextTip));
      }
    }
    setDragState(null);
  };

  const handlePointerCancel = () => {
    setDragState(null);
  };

  const isTight = compactLevel >= 1;
  const slotHeightClass = isTight
    ? 'h-11'
    : isLandscape
      ? 'h-14 lg:h-[4.5rem]'
      : 'h-12';
  const emptySlotHeightClass = isTight
    ? 'h-9'
    : isLandscape
      ? 'h-11 lg:h-14'
      : 'h-10';

  return (
    <section className={`relative flex shrink-0 items-stretch ${isTight ? 'gap-1' : 'gap-1.5 lg:gap-2.5'}`}>
      {/* 左側：立體木層板 ＋ 5 張無框刀模站立式法寶公仔 */}
      {jokersUnlocked ? (
        <div
          ref={barRef}
          onClick={() => {
            if (phase === 'RESOLVING_MERGE') skipScoreAnimation();
          }}
          className="relative flex flex-1 flex-col justify-end"
        >
          <div className={`relative z-10 grid grid-cols-5 items-end ${isTight ? 'gap-1 px-1.5' : 'gap-1.5 px-2 lg:gap-2.5 lg:px-3'}`}>
            {Array.from({ length: 5 }).map((_, idx) => {
              const jId = jokers[idx];
              const def = jId ? JOKERS_BY_ID[jId] : null;
              const isHighlighted = activeIndex === idx;
              const isDraggingThis = Boolean(dragState?.isActive && dragState.idx === idx);
              const isSwapTarget = Boolean(
                dragState?.isActive && dragState.targetSlot === idx && dragState.idx !== idx
              );

              if (!def) {
                const isLockedSlot = idx >= maxJokerSlots;
                return (
                  <div
                    key={`empty-${idx}`}
                    title={isLockedSlot ? '於夜市法寶雜貨舖購買「擴充卡槽券」解鎖' : '可於夜市裝備法寶'}
                    className={`qh-type-tag flex ${emptySlotHeightClass} items-center justify-center rounded-lg border-2 border-dashed ${
                      isLockedSlot
                        ? 'border-[#8C5E35]/55 bg-[#D9BC96]/45 text-[#6E4726]'
                        : 'border-[#8C5E35]/40 bg-[#E8D5BE]/35 text-[#8C5E35]/80'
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
            const tiltClass = idx % 2 === 0 ? '-rotate-2' : 'rotate-2';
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
                  onPointerMove={handlePointerMove}
                  onPointerUp={(e) => handlePointerUp(idx, e)}
                  onPointerCancel={handlePointerCancel}
                  onMouseEnter={() => {
                    if (!dragState?.isActive) {
                      setSelectedTip(buildJokerTip(def));
                    }
                  }}
                  onMouseLeave={() => {
                    setSelectedTip((prev) => (prev?.id === def.id ? null : prev));
                  }}
                  style={
                    isDraggingThis && dragState
                      ? { transform: `translate3d(${dragState.dx}px, -8px, 0) scale(1.14)` }
                      : undefined
                  }
                  className={`relative flex ${slotHeightClass} select-none touch-none flex-col items-center text-center ${
                    isDraggingThis ? 'cursor-grabbing transition-none' : 'cursor-grab transition-all'
                  } ${
                    isSwapTarget ? 'rounded-lg bg-[#FFF3C4]/55 ring-2 ring-[#F4B942]' : ''
                  } ${
                    hasRealArt
                      ? `justify-end bg-transparent border-0 pb-0.5 shadow-none ${
                          isDraggingThis
                            ? 'z-40'
                            : isTriggeredHighlight
                              ? 'animate-score-pop z-20 scale-110'
                              : isUntriggeredDim
                                ? 'z-10 scale-95 opacity-55 grayscale-[40%]'
                                : isHighlighted
                                  ? 'animate-score-pop z-10 scale-105'
                                  : `${tiltClass} hover:rotate-0`
                        }`
                      : `justify-center rounded-lg border-2 border-[#4A3525] px-1 lg:px-1.5 ${
                          isDraggingThis
                            ? 'z-40 bg-[#FFF8EE] shadow-[0_6px_0_#4A3525]'
                            : isTriggeredHighlight
                              ? 'animate-score-pop z-20 scale-110 bg-[#F4B942] ring-2 ring-[#E85D4A] shadow-[0_3px_0_#4A3525]'
                              : isUntriggeredDim
                                ? 'z-10 scale-95 bg-[#E8D5BE] opacity-55 grayscale-[40%]'
                                : isHighlighted
                                  ? 'animate-score-pop z-10 scale-105 bg-[#F4B942] ring-2 ring-[#E85D4A] shadow-[0_3px_0_#4A3525]'
                                  : `${tiltClass} bg-[#FFF8EE] shadow-[0_3px_0_#C8AD8D,0_5px_0_#4A3525] hover:rotate-0`
                        }`
                  }`}
                >
                <AnimatePresence>
                  {isTriggeredHighlight && badgeLabel && (
                    <motion.div
                      key={`delta-${activeJokerStepIndex}-${badgeLabel}`}
                      initial={{ opacity: 0, y: -4, scale: 0.78 }}
                      animate={{ opacity: 1, y: 2, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.88 }}
                      transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                      className={`qh-tag qh-type-tag pointer-events-none absolute top-[calc(100%+6px)] left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-[#4A3525] shadow-[0_2px_0_#4A3525] tabular-nums ${badgeColor}`}
                    >
                      {badgeLabel}
                    </motion.div>
                  )}
                  {isUntriggeredDim && (
                    <motion.div
                      key={`miss-${activeJokerStepIndex}`}
                      initial={{ opacity: 0, y: -4, scale: 0.85 }}
                      animate={{ opacity: 1, y: 2, scale: 1 }}
                      exit={{ opacity: 0, y: 6 }}
                      className="qh-tag qh-type-tag pointer-events-none absolute top-[calc(100%+6px)] left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#4A3525] bg-[#F7EFE2] text-[#8C5E35]"
                    >
                      未觸發
                    </motion.div>
                  )}
                </AnimatePresence>
                {hasRealArt && (
                  <img
                    src={jokerArt.path}
                    alt={def.name}
                    draggable={false}
                    className={`pointer-events-none h-11 w-11 object-contain sm:h-12 sm:w-12 lg:h-[4.25rem] lg:w-[4.25rem] ${
                      isTriggeredHighlight || isHighlighted || isDraggingThis
                        ? 'qh-papercraft-standee-active'
                        : 'qh-papercraft-standee-lg'
                    }`}
                  />
                )}
                <span
                  className={`qh-type-tag rounded border border-[#4A3525] bg-[#FFF8EE] px-1 leading-none font-black tabular-nums text-[#B83A2A] ${
                    hasRealArt ? 'absolute right-0.5 bottom-0.5 py-0.5 shadow-[0_1.5px_0_#4A3525]' : 'py-0.5'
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
          {/* 底部薄木層板與木托腳（搭配 ui_joker_shelf 資產） */}
          <div className="relative -mt-1 flex flex-col">
            <img
              src={getAssetEntry('ui_joker_shelf').path}
              alt=""
              aria-hidden="true"
              className="pointer-events-none hidden"
            />
            <div className="h-2.5 w-full rounded-sm border-2 border-[#4A3525] bg-[#C89B6E] shadow-[inset_0_1.5px_0_rgba(255,248,238,0.45),0_2px_0_#4A3525] lg:h-3" />
            <div className="flex justify-between px-4 lg:px-6">
              <span className="h-2 w-2.5 rounded-b-sm border-x-2 border-b-2 border-[#4A3525] bg-[#8C5E35]" />
              <span className="h-2 w-2.5 rounded-b-sm border-x-2 border-b-2 border-[#4A3525] bg-[#8C5E35]" />
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`flex flex-1 items-center justify-between rounded-xl border-2 border-[#4A3525] bg-[#D9B68C] shadow-[0_3px_0_rgba(74,53,37,0.35)] ${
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
        className={`relative flex w-12 shrink-0 items-center justify-center bg-transparent p-0 transition-transform sm:w-14 lg:w-[84px] ${
          softlockWarning
            ? 'animate-hint-pulse'
            : phase === 'DRAGGING'
              ? 'scale-105'
              : ''
        } data-[drag-over=true]:scale-110 data-[drag-over=true]:drop-shadow-[0_0_8px_#F4B942]`}
      >
        <AssetIcon
          assetKey="ui_recycle_tray"
          className="h-full w-full object-contain drop-shadow-[0_3px_2px_rgba(74,53,37,0.38)]"
        />
        <span className="pointer-events-none absolute right-0.5 bottom-0.5 rounded border border-[#4A3525] bg-[#FFF3C4]/95 px-1 py-0 text-xs font-black leading-none text-[#B83A2A] tabular-nums shadow-sm">
          +1金
        </span>
      </div>

      {/* 滑鼠懸停或點擊法寶顯示的浮動說明氣泡卡 */}
      {selectedTip && !dragState?.isActive && (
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
