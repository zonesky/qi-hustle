import { useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { audioManager } from '../../audio/audioManager';

export function ShutterOverlay() {
  const phase = useGameStore((s) => s.phase);
  const unlockShutter = useGameStore((s) => s.unlockShutter);
  const [lifting, setLifting] = useState(false);

  if (phase !== 'TITLE_LOCKED') return null;

  const handleOpen = () => {
    if (lifting) return;
    setLifting(true);
    audioManager.init();
    audioManager.unlock();
    audioManager.playSfx('sfx_shutter_open');
    window.setTimeout(() => {
      audioManager.playSfx('sfx_store_chime');
      audioManager.playBgm('bgm_shop_day', 600);
      unlockShutter();
    }, 950);
  };

  return (
    <div
      className={`fixed inset-0 z-40 flex flex-col justify-between bg-[#D9C7B2] ${
        lifting ? 'animate-shutter-lift pointer-events-none' : ''
      }`}
    >
      {/* 鐵捲門橫條紋 */}
      <div className="flex flex-1 flex-col justify-evenly px-3 py-4 opacity-50 lg:px-8">
        {Array.from({ length: 10 }).map((_, i) => (
          <div
            key={i}
            className="h-3 w-full rounded-sm border-b-2 border-[#4A3525] bg-[#C4AF97] lg:h-4"
          />
        ))}
      </div>

      {/* 招牌與開門按鈕 */}
      <div className="mx-auto mb-12 w-[calc(100%-2.5rem)] max-w-[390px] rounded-2xl border-2 border-[#4A3525] bg-[#FFF8EE] p-5 text-center shadow-[0_6px_0_#4A3525] lg:max-w-xl lg:p-8">
        <p className="text-xs font-bold tracking-widest text-[#8C5E35] lg:text-sm">
          QI HUSTLE · 巷口靈茶舖
        </p>
        <h1 className="mt-1 text-2xl font-black text-[#4A3525] lg:text-4xl">
          煉氣打工仔
        </h1>
        <p className="mt-1.5 text-xs text-[#8C5E35] lg:mt-2 lg:text-base">
          師父跑路欠債，今天也要準時開門搖飲料！
        </p>

        <button
          type="button"
          onPointerDown={handleOpen}
          className="mt-4 w-full cursor-pointer rounded-xl border-2 border-[#4A3525] bg-[#E85D4A] py-3 text-base font-black text-[#FFF8EE] shadow-[0_4px_0_#4A3525] active:translate-y-0.5 active:shadow-[0_2px_0_#4A3525] lg:mt-6 lg:py-4 lg:text-lg"
        >
          點擊拉門開張
        </button>
      </div>

      {/* 底部把手 */}
      <div className="flex h-6 items-center justify-center border-t-2 border-[#4A3525] bg-[#8C5E35] lg:h-8">
        <div className="h-1.5 w-20 rounded-full bg-[#F4B942] lg:h-2 lg:w-32" />
      </div>
    </div>
  );
}
