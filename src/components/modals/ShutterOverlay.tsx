import { useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { audioManager } from '../../audio/audioManager';
import { getAssetEntry, shouldRenderRealAsset } from '../../data/assetsManifest';
import { AssetIcon } from '../common/AssetIcon';

function PaperLanternSvg() {
  return (
    <AssetIcon
      assetKey="diorama_lantern"
      className="h-12 w-9 object-contain"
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
  );
}

export function ShutterOverlay() {
  const phase = useGameStore((s) => s.phase);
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
      audioManager.playBgm('bgm_shop_day', 600);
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
        {/* 頂部垂掛紙燈籠與和紙膠帶貼紙 */}
        <header className="flex w-full items-start justify-between px-4 pt-3 lg:px-10 lg:pt-4">
          <div className="flex items-start gap-3 lg:gap-5">
            <PaperLanternSvg />
            <div className="qh-sticker-shadow-sm relative mt-2 hidden -rotate-3 rounded-lg border-2 border-[#4A3525] bg-[#FFF3C4] px-3 py-1 sm:block">
              <span
                aria-hidden="true"
                className="qh-washi-tape-mint absolute -top-2 left-1/2 h-2.5 w-10 -translate-x-1/2 rotate-2 rounded-sm"
              />
              <span className="text-xs font-black text-[#4A3525]">每日 08:00 準時開張</span>
            </div>
          </div>

          <div className="qh-sticker-shadow-sm relative mt-1 rotate-1 rounded-lg border-2 border-[#4A3525] bg-[#C89B6E] px-3.5 py-1 lg:px-5 lg:py-1.5">
            <span
              aria-hidden="true"
              className="qh-washi-tape absolute -top-2 left-3 h-2.5 w-7 -rotate-6 rounded-sm"
            />
            <span
              aria-hidden="true"
              className="qh-washi-tape absolute -top-2 right-3 h-2.5 w-7 rotate-6 rounded-sm"
            />
            <span className="text-xs font-black text-[#4A3525] lg:text-sm">
              巷口第一靈氣手搖飲
            </span>
          </div>

          <div className="flex items-start gap-3 lg:gap-5">
            <div className="qh-sticker-shadow-sm relative mt-2 hidden rotate-3 items-center gap-1.5 rounded-full border-2 border-[#4A3525] bg-[#FFF8EE] px-3 py-1 sm:flex">
              <span
                aria-hidden="true"
                className="qh-washi-tape absolute -top-2 left-1/2 h-2.5 w-9 -translate-x-1/2 -rotate-2 rounded-sm"
              />
              <span className="h-2.5 w-2.5 rounded-full border border-[#4A3525] bg-[#E85D4A]" />
              <span className="text-xs font-black text-[#4A3525]">欠債打工中</span>
            </div>
            <PaperLanternSvg />
          </div>
        </header>

        {/* 中央木牌招牌卡 */}
        <div className="flex flex-1 items-center justify-center px-4">
          <article className="relative flex w-full max-w-[374px] flex-col items-center gap-3 rounded-2xl border-2 border-[#4A3525] bg-[#FFF8EE] p-6 text-center shadow-[0_6px_0_#4A3525] lg:max-w-[560px] lg:gap-4 lg:p-8">
            <span
              aria-hidden="true"
              className="qh-washi-tape pointer-events-none absolute -top-2.5 left-8 h-3.5 w-12 -rotate-6 rounded-sm"
            />
            <span
              aria-hidden="true"
              className="qh-washi-tape-mint pointer-events-none absolute -top-2.5 right-8 h-3.5 w-12 rotate-6 rounded-sm"
            />

            {/* 刀模珍珠靈茶徽章 SVG */}
            <AssetIcon
              assetKey="diorama_title_cup"
              className="h-[66px] w-[72px] object-contain"
              fallback={
                <svg width="72" height="66" viewBox="0 0 78 72" fill="none" aria-hidden="true">
                  <path
                    d="M18 22H54L50 62H22L18 22Z"
                    fill="#FFF8EE"
                    stroke="#FFF8EE"
                    strokeWidth="8"
                    strokeLinejoin="round"
                  />
                  <circle cx="54" cy="24" r="14" fill="#FFF8EE" stroke="#FFF8EE" strokeWidth="6" />
                  <path
                    d="M20 22H52L48 60H24L20 22Z"
                    fill="#F7A072"
                    stroke="#4A3525"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <path d="M16 22H56" stroke="#4A3525" strokeWidth="3" strokeLinecap="round" />
                  <path d="M36 22L42 8" stroke="#E85D4A" strokeWidth="3.5" strokeLinecap="round" />
                  <circle cx="30" cy="51" r="3" fill="#4A3525" />
                  <circle cx="38" cy="53" r="3" fill="#4A3525" />
                  <circle cx="42" cy="46" r="3" fill="#4A3525" />
                  <circle cx="54" cy="24" r="11" fill="#F4B942" stroke="#4A3525" strokeWidth="2.2" />
                  <path
                    d="M49 27C49 21 55 18 59 19C59 24 55 28 49 27Z"
                    fill="#8CD790"
                    stroke="#4A3525"
                    strokeWidth="1.8"
                  />
                </svg>
              }
            />

            <p className="text-xs font-bold tracking-widest text-[#8C5E35] lg:text-sm">
              QI HUSTLE · 巷口靈茶舖
            </p>
            <h1 className="text-[28px] leading-8 font-black tracking-wide text-[#4A3525] lg:text-4xl lg:leading-10">
              煉氣打工仔
            </h1>
            <p className="max-w-[400px] text-sm font-bold text-[#8C5E35] lg:text-base">
              師父跑路欠債，今天也要準時開門搖飲料！
            </p>

            <button
              type="button"
              onPointerDown={handleOpen}
              className="qh-sticker-shadow qh-sticker-press mt-2 min-h-14 w-full cursor-pointer rounded-xl border-2 border-[#4A3525] bg-[#E85D4A] px-4 py-3 text-base font-black text-[#FFF8EE] hover:bg-[#B83A2A] lg:text-lg"
            >
              🏮 點擊拉門開張
            </button>
          </article>
        </div>

        {/* 底部捲門把手 */}
        <div className="flex h-7 items-center justify-center border-t-2 border-[#4A3525] bg-[#8C5E35] lg:h-8">
          <div className="h-2 w-24 rounded-full border border-[#4A3525] bg-[#F4B942] lg:w-32" />
        </div>
      </div>
    </div>
  );
}
