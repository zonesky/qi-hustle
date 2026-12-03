import { useRef, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { JOKERS_BY_ID, LAYOUTS_BY_ID, getStageForDay } from '../../data';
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
    ? 'h-8'
    : isLandscape
      ? 'h-11 lg:h-[3.75rem]'
      : 'h-10';

  return (
    <section className={`relative flex shrink-0 items-stretch ${isTight ? 'gap-1' : 'gap-1.5 lg:gap-2'}`}>
      {/* 左側：5 槽鎮店法寶木托盤（Day 1 未解鎖時顯示桌台牌匾） */}
      {jokersUnlocked ? (
        <div
          ref={barRef}
          onClick={() => {
            if (phase === 'RESOLVING_MERGE') skipScoreAnimation();
          }}
          className={`qh-board-surface qh-sticker-shadow-sm grid flex-1 grid-cols-5 rounded-xl border-2 border-[#4A3525] bg-[#C89B6E] ${
            isTight ? 'gap-1 p-0.5' : 'gap-1 p-1 lg:gap-2 lg:p-1.5'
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
                  className={`flex ${slotHeightClass} items-center justify-center rounded-lg border-2 border-dashed text-[10px] font-bold lg:text-xs ${
                    isLockedSlot
                      ? 'border-[#4A3525]/35 bg-[#E8D5BE]/70 text-[#8C5E35]'
                      : 'border-[#4A3525]/45 bg-[#F7EFE2]/65 text-[#8C5E35]'
                  }`}
                >
                  {isLockedSlot ? (
                    <span className="inline-flex items-center gap-0.5">
                      <AssetIcon assetKey="ui_lock" className="h-3.5 w-3.5 object-contain" />
                      <span>第5槽</span>
                    </span>
                  ) : (
                    '空位'
                  )}
                </div>
              );
            }

            return (
              <div
                key={`${jId}-${idx}`}
                onPointerDown={(e) => handlePointerDown(idx, e)}
                onPointerUp={(e) => handlePointerUp(idx, e)}
                className={`qh-sticker-shadow-sm relative flex ${slotHeightClass} cursor-grab flex-col items-center justify-center rounded-lg border-2 border-[#4A3525] px-1 text-center transition-transform lg:px-1.5 ${
                  isHighlighted
                    ? 'animate-score-pop bg-[#F4B942] ring-2 ring-[#E85D4A]'
                    : isDraggingThis
                      ? 'scale-105 bg-[#FFF8EE] opacity-80'
                      : 'bg-[#FFF3C4]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="qh-washi-tape pointer-events-none absolute -top-1.5 left-1/2 h-2 w-6 -translate-x-1/2 rounded-sm -rotate-2"
                />
                <span className="font-mono text-[10px] font-bold tabular-nums text-[#B83A2A] lg:text-xs">
                  {def.effectType === 'add_chips'
                    ? `+${def.value}`
                    : def.effectType === 'add_mult'
                      ? `+${def.value}倍`
                      : `×${def.value}`}
                </span>
                <span className="w-full truncate text-[10px] font-black text-[#4A3525] lg:text-xs">
                  {def.name}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div
          className={`qh-sticker-shadow-sm flex flex-1 items-center justify-between rounded-xl border-2 border-[#4A3525] bg-[#E8D5BE] ${
            isTight ? 'px-2 py-1' : 'px-2.5 py-1.5 lg:px-3'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <span className="rounded-md border border-[#4A3525] bg-[#C89B6E] px-1.5 py-0.5 text-[10px] font-black text-[#4A3525] lg:text-xs">
              🫖 {layout?.name ?? '巷口茶桌'}
            </span>
            <span className="text-[11px] font-bold text-[#8C5E35] lg:text-xs">
              法寶木架將於 Day 2 解鎖
            </span>
          </div>
          <span className="hidden rounded-full border border-dashed border-[#4A3525]/50 bg-[#F7EFE2] px-2 py-0.5 text-[11px] font-bold text-[#8C5E35] lg:inline">
            5 槽位待啟用
          </span>
        </div>
      )}

      {/* 右側：整合式虛線紅框「♻️ 回收」拖放槽 */}
      <div
        id="qh-recycle-zone"
        title="拖曳道具至此回收（+1金 · 0步）"
        className={`flex w-14 shrink-0 flex-col items-center justify-center rounded-xl border-2 border-dashed px-1 text-center transition lg:w-[76px] ${
          softlockWarning
            ? 'animate-hint-pulse border-[#4A3525] bg-[#E85D4A] text-[#FFF8EE]'
            : phase === 'DRAGGING'
              ? 'border-[#B83A2A] bg-[#FFF3C4] text-[#B83A2A] ring-2 ring-[#E85D4A]/60'
              : 'border-[#E85D4A] bg-[#F7EFE2] text-[#B83A2A]'
        } data-[drag-over=true]:scale-105 data-[drag-over=true]:border-[#4A3525] data-[drag-over=true]:bg-[#E85D4A] data-[drag-over=true]:text-[#FFF8EE] data-[drag-over=true]:ring-2 data-[drag-over=true]:ring-[#F4B942]`}
      >
        <span className="text-sm leading-none lg:text-base">
          <AssetIcon assetKey="ui_recycle_bin" className="h-4 w-4 object-contain lg:h-5 lg:w-5" />
        </span>
        <span className="text-[10px] font-black leading-tight lg:text-xs">回收</span>
        <span className="font-mono text-[9px] font-bold leading-none tabular-nums opacity-85 lg:text-xs">
          +1金
        </span>
      </div>

      {/* 點擊法寶顯示的浮動說明條（絕對定位不撐開盤面） */}
      {selectedTip && (
        <p className="qh-sticker-shadow-sm absolute top-full right-0 left-0 z-20 mt-1 rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] px-2.5 py-1.5 text-[11px] font-bold text-[#4A3525] lg:px-3 lg:text-xs">
          💡 {selectedTip}（左右拖曳可調整觸發順序）
        </p>
      )}
    </section>
  );
}
