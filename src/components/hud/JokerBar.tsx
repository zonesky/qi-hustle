import { useRef, useState } from 'react';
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
  const phase = useGameStore((s) => s.phase);
  const softlockWarning = useGameStore((s) => s.softlockWarning);
  const reorderJokers = useGameStore((s) => s.reorderJokers);
  const skipScoreAnimation = useGameStore((s) => s.skipScoreAnimation);

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [selectedTip, setSelectedTip] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const startXRef = useRef(0);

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
        setSelectedTip((prev) => (prev === def.description ? null : def.description));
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
    ? 'h-9'
    : isLandscape
      ? 'h-12 lg:h-[4rem]'
      : 'h-11';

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
                  className={`qh-carved-well flex ${slotHeightClass} items-center justify-center rounded-lg border-2 text-[10px] font-bold lg:text-xs ${
                    isLockedSlot
                      ? 'border-[#4A3525]/60 text-[#FFF3C4]/80'
                      : 'border-[#4A3525]/45 text-[#FFF3C4]/70'
                  }`}
                >
                  {isLockedSlot ? (
                    <span className="inline-flex items-center gap-0.5">
                      <AssetIcon assetKey="ui_lock" className="h-3.5 w-3.5 object-contain" />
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

            return (
              <div
                key={`${jId}-${idx}`}
                onPointerDown={(e) => handlePointerDown(idx, e)}
                onPointerUp={(e) => handlePointerUp(idx, e)}
                className={`qh-sticker-shadow-sm relative flex ${slotHeightClass} cursor-grab flex-col items-center justify-center rounded-lg border-2 border-[#4A3525] px-1 text-center transition-transform lg:px-1.5 ${
                  isHighlighted
                    ? 'animate-score-pop z-10 scale-105 bg-[#F4B942] ring-2 ring-[#E85D4A]'
                    : isDraggingThis
                      ? 'z-10 scale-105 bg-[#FFF8EE] opacity-85'
                      : `${tiltClass} bg-gradient-to-b from-[#FFFDF7] to-[#FFF3C4] hover:rotate-0`
                }`}
              >
                <span
                  aria-hidden="true"
                  className="qh-washi-tape pointer-events-none absolute -top-1.5 left-1/2 h-2 w-6 -translate-x-1/2 -rotate-2 rounded-sm"
                />
                {hasRealArt && (
                  <img
                    src={jokerArt.path}
                    alt={def.name}
                    draggable={false}
                    className="pointer-events-none h-5 w-5 object-contain lg:h-6 lg:w-6"
                  />
                )}
                <span className="rounded border border-[#4A3525]/40 bg-[#FFF8EE] px-1 font-mono text-[10px] font-black leading-tight tabular-nums text-[#B83A2A] lg:text-[11px]">
                  {def.effectType === 'add_chips'
                    ? `+${def.value}`
                    : def.effectType === 'add_mult'
                      ? `+${def.value}倍`
                      : `×${def.value}`}
                </span>
                {!hasRealArt && (
                  <span className="w-full truncate text-[10px] font-black text-[#4A3525] lg:text-xs">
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
            <span className="inline-flex items-center gap-1 rounded-md border-2 border-[#4A3525] bg-[#FFF3C4] px-2 py-0.5 text-[10px] font-black text-[#4A3525] shadow-[0_1px_0_#4A3525] lg:text-xs">
              <AssetIcon assetKey="ui_recipe_tea_icon" className="h-3.5 w-3.5 object-contain" />
              <span>{layout?.name ?? '巷口茶桌'}</span>
            </span>
            <span className="text-[11px] font-black text-[#4A3525] drop-shadow-[0_1px_0_rgba(255,248,238,0.5)] lg:text-xs">
              法寶展示架 Day 2 開張
            </span>
          </div>
          <span className="hidden rounded-full border border-[#4A3525] bg-[#FFF8EE]/80 px-2 py-0.5 text-[11px] font-bold text-[#8C5E35] lg:inline">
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
        <AssetIcon assetKey="ui_recycle_bin" className="h-5 w-5 object-contain lg:h-6 lg:w-6" />
        <span className="text-xs font-black leading-tight lg:text-sm">回收</span>
        <span className="font-mono text-[11px] font-black leading-tight tabular-nums opacity-95 lg:text-xs">
          +1金
        </span>
      </div>

      {/* 點擊法寶顯示的浮動木牌說明條 */}
      {selectedTip && (
        <p className="qh-sticker-shadow-sm absolute top-full right-0 left-0 z-20 mt-1 rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] px-2.5 py-1.5 text-[11px] font-bold text-[#4A3525] lg:px-3 lg:text-xs">
          {selectedTip}（左右拖曳可調整觸發順序）
        </p>
      )}
    </section>
  );
}
