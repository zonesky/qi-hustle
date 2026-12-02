import { useRef, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { JOKERS_BY_ID } from '../../data';
import { audioManager } from '../../audio/audioManager';

export function JokerBar() {
  const jokers = useGameStore((s) => s.jokers);
  const unlockedUiFeatures = useGameStore((s) => s.unlockedUiFeatures);
  const day = useGameStore((s) => s.day);
  const activeIndex = useGameStore((s) => s.activeJokerHighlightIndex);
  const phase = useGameStore((s) => s.phase);
  const reorderJokers = useGameStore((s) => s.reorderJokers);
  const skipScoreAnimation = useGameStore((s) => s.skipScoreAnimation);

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [selectedTip, setSelectedTip] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const startXRef = useRef(0);

  const visible = unlockedUiFeatures.includes('joker_bar_5slot') || day >= 2 || jokers.length > 0;
  if (!visible) return null;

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

  return (
    <section className="relative px-2 py-1 lg:col-start-2 lg:row-start-1 lg:px-0 lg:py-0">
      <div
        ref={barRef}
        onClick={() => {
          if (phase === 'RESOLVING_MERGE') skipScoreAnimation();
        }}
        className="qh-board-surface qh-sticker-shadow-sm grid grid-cols-5 gap-1.5 rounded-2xl border-2 border-[#4A3525] bg-[#E8D5BE] p-1.5 lg:gap-2.5 lg:p-2"
      >
        {Array.from({ length: 5 }).map((_, idx) => {
          const jId = jokers[idx];
          const def = jId ? JOKERS_BY_ID[jId] : null;
          const isHighlighted = activeIndex === idx;
          const isDraggingThis = dragIdx === idx;

          if (!def) {
            return (
              <div
                key={`empty-${idx}`}
                className="flex h-11 items-center justify-center rounded-xl border-2 border-dashed border-[#8C5E35]/55 bg-[#F7EFE2]/55 text-[10px] font-bold text-[#8C5E35] lg:h-[68px] lg:text-xs"
              >
                空位
              </div>
            );
          }

          return (
            <div
              key={`${jId}-${idx}`}
              onPointerDown={(e) => handlePointerDown(idx, e)}
              onPointerUp={(e) => handlePointerUp(idx, e)}
              className={`qh-sticker-shadow-sm relative flex h-11 cursor-grab flex-col items-center justify-center rounded-xl border-2 border-[#4A3525] px-1 text-center transition-transform lg:h-[68px] lg:px-2 ${
                isHighlighted
                  ? 'animate-score-pop bg-[#F4B942] ring-2 ring-[#E85D4A]'
                  : isDraggingThis
                    ? 'scale-105 bg-[#FFF8EE] opacity-80'
                    : 'bg-[#FFF8EE]'
              }`}
            >
              <span
                aria-hidden="true"
                className="qh-washi-tape pointer-events-none absolute -top-1.5 left-1/2 h-2 w-7 -translate-x-1/2 rounded-sm -rotate-2"
              />
              <span className="w-full truncate text-[10px] font-black text-[#4A3525] lg:text-sm">
                {def.name}
              </span>
              <span className="font-mono text-[10px] font-bold tabular-nums text-[#E85D4A] lg:text-xs">
                {def.effectType === 'add_chips'
                  ? `+${def.value}`
                  : def.effectType === 'add_mult'
                    ? `+${def.value}倍`
                    : `×${def.value}`}
              </span>
            </div>
          );
        })}
      </div>
      {selectedTip && (
        <p className="qh-sticker-shadow-sm absolute top-full right-2 left-2 z-20 mt-1 rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] px-2.5 py-1 text-[11px] font-bold text-[#4A3525] lg:right-0 lg:left-0 lg:px-3 lg:py-1.5 lg:text-xs">
          💡 {selectedTip}（左右拖曳可調整觸發順序）
        </p>
      )}
    </section>
  );
}
