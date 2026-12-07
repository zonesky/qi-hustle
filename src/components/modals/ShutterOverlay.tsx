import { useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { audioManager, resolveStageBgm } from '../../audio/audioManager';
import { getAssetEntry, shouldRenderRealAsset } from '../../data/assetsManifest';
import { AssetIcon } from '../common/AssetIcon';

function PaperLantern({ className = '' }: { className?: string }) {
  return (
    <div className={`animate-lantern-sway flex flex-col items-center ${className}`}>
      <div className="h-3 w-0.5 bg-[#4A3525]" />
      <AssetIcon
        assetKey="diorama_lantern"
        className="h-14 w-10 object-contain drop-shadow-[0_3px_0_#4A3525] lg:h-16 lg:w-12"
        fallback={
          <svg width="36" height="48" viewBox="0 0 26 34" fill="none" aria-hidden="true">
            <line x1="13" y1="0" x2="13" y2="5" stroke="#4A3525" strokeWidth="2" />
            <ellipse cx="13" cy="17" rx="10" ry="11" fill="#E85D4A" stroke="#4A3525" strokeWidth="2" />
            <rect x="9" y="5" width="8" height="3" rx="1" fill="#F4B942" stroke="#4A3525" strokeWidth="1.5" />
            <rect x="9" y="26" width="8" height="3" rx="1" fill="#F4B942" stroke="#4A3525" strokeWidth="1.5" />
            <line x1="13" y1="29" x2="13" y2="34" stroke="#F4B942" strokeWidth="2" />
          </svg>
        }
      />
    </div>
  );
}

export function ShutterOverlay() {
  const phase = useGameStore((s) => s.phase);
  const day = useGameStore((s) => s.day);
  const unlockShutter = useGameStore((s) => s.unlockShutter);
  const [lifting, setLifting] = useState(false);
  const [bgError, setBgError] = useState(false);

  if (phase !== 'TITLE_LOCKED') return null;

  const streetMeta = getAssetEntry('diorama_street_bg');
  const showBackdrop = shouldRenderRealAsset(streetMeta) && !bgError;

  const handleOpen = () => {
    if (lifting) return;
    setLifting(true);
    audioManager.init();
    audioManager.unlock();
    audioManager.playSfx('sfx_shutter_open');
    window.setTimeout(() => {
      audioManager.playSfx('sfx_store_chime');
      audioManager.playBgm(resolveStageBgm(day), 600);
      unlockShutter();
    }, 950);
  };

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-[#8C5E35]">
      {/* 拉起鐵捲門時底層顯露的立體紙雕茶舖佈景 */}
      {showBackdrop && (
        <img
          src={streetMeta.path}
          alt="巷口靈茶舖立體紙雕店面"
          onError={() => setBgError(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      )}

      {/* 鐵捲門本體 */}
      <div
        className={`qh-shutter-slats relative z-10 flex h-full w-full flex-col justify-between ${
          lifting ? 'animate-shutter-lift pointer-events-none' : ''
        }`}
      >
        {/* 頂部木樑 ＋ 輕晃紙燈籠 ＋ 小招牌 */}
        <header className="relative flex w-full items-start justify-between border-b-4 border-[#4A3525] bg-gradient-to-b from-[#A37246] to-[#8C5E35] px-4 pt-2 pb-2 shadow-[0_4px_0_rgba(74,53,37,0.35)] lg:px-10">
          <div className="flex items-start gap-3 lg:gap-5">
            <PaperLantern />
            <div className="qh-sticker-shadow-sm relative mt-3 hidden -rotate-2 rounded-lg border-2 border-[#4A3525] bg-[#FFF3C4] px-3 py-1 sm:block">
              <span
                aria-hidden="true"
                className="qh-washi-tape-mint absolute -top-2 left-1/2 h-2.5 w-10 -translate-x-1/2 rotate-2 rounded-sm"
              />
              <span className="text-xs font-black text-[#4A3525]">每日 08:00 準時開張</span>
            </div>
          </div>

          <div className="qh-wood-plank relative mt-2 rounded-xl border-2 border-[#4A3525] px-4 py-1.5 lg:px-6">
            <span className="text-xs font-black tracking-wider text-[#4A3525] lg:text-sm">
              巷口第一靈氣手搖飲
            </span>
          </div>

          <div className="flex items-start gap-3 lg:gap-5">
            <div className="qh-sticker-shadow-sm relative mt-3 hidden rotate-2 items-center gap-1.5 rounded-full border-2 border-[#4A3525] bg-[#FFF3C4] px-3 py-1 sm:flex">
              <span className="h-2.5 w-2.5 rounded-full border border-[#4A3525] bg-[#E85D4A]" />
              <span className="text-xs font-black text-[#4A3525]">欠債打工中</span>
            </div>
            <PaperLantern />
          </div>
        </header>

        {/* 中央雕刻木頭店招匾額（無白色登入框） */}
        <div className="flex flex-1 items-center justify-center px-4">
          <div className="qh-wood-plank relative flex w-full max-w-[360px] flex-col items-center gap-3 rounded-2xl border-4 border-[#4A3525] px-6 py-7 text-center shadow-[0_10px_0_#4A3525,0_18px_28px_rgba(74,53,37,0.38)] lg:max-w-[520px] lg:gap-4 lg:px-10 lg:py-9">
            {/* 四角銅釘 */}
            <span aria-hidden="true" className="absolute top-2.5 left-2.5 h-3 w-3 rounded-full border-2 border-[#4A3525] bg-[#F4B942]" />
            <span aria-hidden="true" className="absolute top-2.5 right-2.5 h-3 w-3 rounded-full border-2 border-[#4A3525] bg-[#F4B942]" />
            <span aria-hidden="true" className="absolute bottom-2.5 left-2.5 h-3 w-3 rounded-full border-2 border-[#4A3525] bg-[#F4B942]" />
            <span aria-hidden="true" className="absolute bottom-2.5 right-2.5 h-3 w-3 rounded-full border-2 border-[#4A3525] bg-[#F4B942]" />

            {/* 招牌靈茶徽章 */}
            <div className="flex h-20 w-20 items-center justify-center rounded-full border-3 border-[#4A3525] bg-[#FFF3C4] shadow-[0_4px_0_#4A3525] lg:h-24 lg:w-24">
              <AssetIcon
                assetKey="diorama_title_cup"
                className="h-16 w-16 object-contain lg:h-20 lg:w-20"
              />
            </div>

            <span className="rounded-full border-2 border-[#4A3525] bg-[#FFF3C4] px-3 py-0.5 font-mono text-xs font-black tracking-widest text-[#4A3525] shadow-[0_2px_0_#4A3525] lg:text-sm">
              QI HUSTLE · 巷口靈茶舖
            </span>

            <h1 className="qh-game-num text-4xl leading-none font-black tracking-wider lg:text-5xl">
              煉氣打工仔
            </h1>

            <p className="max-w-[380px] rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE]/90 px-4 py-1.5 text-sm font-black text-[#4A3525] shadow-[0_2px_0_#4A3525] lg:text-base">
              師父跑路欠債，今天也要準時開門搖飲料！
            </p>
          </div>
        </div>

        {/* 底部互動式金色拉環 ＋ 朱紅開張捲門桿 */}
        <footer className="flex flex-col items-center border-t-4 border-[#4A3525] bg-gradient-to-b from-[#A37246] to-[#7A4F2A] px-4 pt-3 pb-4 shadow-[0_-4px_0_rgba(74,53,37,0.3)] lg:pt-4 lg:pb-5">
          <button
            type="button"
            onPointerDown={handleOpen}
            className="qh-btn-3d qh-btn-vermilion flex min-h-14 w-full max-w-[360px] cursor-pointer items-center justify-center gap-3 rounded-2xl px-6 py-3 text-lg font-black tracking-wider lg:max-w-[440px] lg:text-xl"
          >
            <span className="h-3.5 w-10 rounded-full border-2 border-[#4A3525] bg-[#F4B942] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]" />
            <span>拉起鐵捲門開張</span>
            <span className="h-3.5 w-10 rounded-full border-2 border-[#4A3525] bg-[#F4B942] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]" />
          </button>
        </footer>
      </div>
    </div>
  );
}
