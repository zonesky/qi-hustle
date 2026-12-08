import { Suspense, lazy, useEffect, useState } from 'react';
import { MAX_DAILY_STREET_EVENTS } from './store/storeHelpers';
import { MotionConfig } from 'framer-motion';
import { useGameStore } from './store/useGameStore';
import { useViewportLayout } from './hooks/useViewportLayout';
import { TeaShopDiorama } from './components/diorama/TeaShopDiorama';
import { ArtSandboxPage } from './components/sandbox/ArtSandboxPage';
import { TopHud } from './components/hud/TopHud';
import { JokerBar } from './components/hud/JokerBar';
import { OrderCards } from './components/hud/OrderCards';
import { GameBoard } from './components/board/GameBoard';
import { ShutterOverlay } from './components/modals/ShutterOverlay';
import { DialogueModal } from './components/modals/DialogueModal';
import { StarterSelectModal } from './components/modals/StarterSelectModal';
import { StageSettleModal } from './components/modals/StageSettleModal';
import { ShopModal } from './components/modals/ShopModal';
import { RecipeBookModal } from './components/modals/RecipeBookModal';
import { DayGuideModal } from './components/modals/DayGuideModal';
import { GachaDressingModal } from './components/modals/GachaDressingModal';
import { AssetIcon } from './components/common/AssetIcon';
import { audioManager, resolveStageBgm } from './audio/audioManager';
import type { ExpressionId } from './types/narrative';

const IS_DEBUG_ENABLED =
  import.meta.env.DEV ||
  (typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('debug') === '1');

const LazyDebugDrawer = IS_DEBUG_ENABLED
  ? lazy(() =>
      import('./components/debug/DebugDrawer').then((m) => ({
        default: m.DebugDrawer,
      }))
    )
  : null;

const LazyThreeDioramaBoard = lazy(
  () => import('./components/three/ThreeDioramaBoard')
);

export function App() {
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const { isLandscape, compactLevel } = useViewportLayout();
  const [dioramaOverride, setDioramaOverride] = useState<boolean | null>(null);

  useEffect(() => {
    setDioramaOverride(null);
  }, [compactLevel]);

  const isDioramaCollapsed =
    compactLevel === 2 ? (dioramaOverride === null ? true : !dioramaOverride) : false;

  const phase = useGameStore((s) => s.phase);
  const is3dMode = useGameStore((s) => s.is3dMode);
  const feverRemainingMs = useGameStore((s) => s.feverRemainingMs);
  const isFeverActive = feverRemainingMs > 0;
  const day = useGameStore((s) => s.day);
  const showGachaDressing = useGameStore((s) => s.showGachaDressing);
  const activeEpisode = useGameStore((s) => s.activeEpisode);
  const dialogueLineIndex = useGameStore((s) => s.dialogueLineIndex);
  const hydrateFromStorage = useGameStore((s) => s.hydrateFromStorage);
  const characterLoadouts = useGameStore((s) => s.characterLoadouts);
  const shopRenovations = useGameStore((s) => s.shopRenovations);
  const streetEventsTriggeredToday = useGameStore((s) => s.streetEventsTriggeredToday);
  const triggerStreetEventReward = useGameStore((s) => s.triggerStreetEventReward);
  const [audioReady, setAudioReady] = useState(() => audioManager.isUnlocked());

  useEffect(() => {
    hydrateFromStorage();
    const handlePop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, [hydrateFromStorage]);

  // First pointerdown unlocks AudioContext globally
  useEffect(() => {
    const unlockOnFirstPointer = () => {
      audioManager.init();
      void audioManager.unlock().then(() => setAudioReady(true));
    };
    window.addEventListener('pointerdown', unlockOnFirstPointer, { once: true });
    return () => window.removeEventListener('pointerdown', unlockOnFirstPointer);
  }, []);

  // Reactive BGM routing across title, stage, boss, endless, fever, and gacha
  useEffect(() => {
    if (!audioReady && !audioManager.isUnlocked()) return;
    if (showGachaDressing) {
      audioManager.playBgm('bgm_gacha', 400);
    } else if (isFeverActive) {
      audioManager.playBgm('bgm_fever_shaker', 300);
    } else if (phase === 'TITLE_LOCKED') {
      audioManager.playBgm('bgm_title', 600);
    } else {
      audioManager.playBgm(resolveStageBgm(day), 600);
    }
  }, [audioReady, phase, isFeverActive, day, showGachaDressing]);

  // Duck BGM during stage settlement
  useEffect(() => {
    audioManager.duckBgm(phase === 'STAGE_SETTLE');
  }, [phase]);

  if (pathname === '/art-sandbox') {
    return <ArtSandboxPage />;
  }

  const activeLine =
    phase === 'DIALOGUE_LOCK' && activeEpisode
      ? activeEpisode.lines[dialogueLineIndex]
      : null;

  const dioramaExpression: ExpressionId =
    isFeverActive
      ? 'rage_shake'
      : activeLine?.expression ?? 'deadpan';

  const mainClasses = isLandscape
    ? `relative mx-auto grid h-full w-full max-w-[1440px] grid-cols-[minmax(280px,38%)_1fr] lg:grid-cols-[minmax(360px,42%)_1fr] overflow-hidden text-[#4A3525] ${
        compactLevel >= 1 ? 'gap-2 p-2' : 'gap-3 p-2.5 lg:gap-4 lg:p-4'
      }`
    : `relative mx-auto flex h-full w-full max-w-[540px] flex-col overflow-hidden text-[#4A3525] ${
        compactLevel >= 1 ? 'gap-1 p-1' : 'gap-1.5 p-1.5'
      }`;

  const isFullDesktop = isLandscape && compactLevel === 0;
  const dioramaBoxClass = isLandscape
    ? compactLevel >= 1
      ? 'h-[clamp(68px,17dvh,104px)] shrink-0 overflow-hidden'
      : 'h-full w-full overflow-hidden'
    : compactLevel === 1
      ? 'h-[clamp(44px,8dvh,64px)] shrink-0 overflow-hidden'
      : 'h-[clamp(56px,11dvh,92px)] shrink-0 overflow-hidden';

  return (
    <MotionConfig reducedMotion="user">
      <div className="qh-wood-tabletop flex h-[100dvh] w-full justify-center overflow-hidden">
      <main className={mainClasses}>
        {/* 左欄（橫向雙欄）或頂區（手機直式）：浮動木雕 HUD ＋ 茶舖窗景 ＋ 掛單繩 */}
        <div
          className={
            isLandscape
              ? `flex min-h-0 flex-col ${compactLevel >= 1 ? 'gap-1.5' : 'gap-2 lg:gap-2.5'}`
              : `flex shrink-0 flex-col ${compactLevel >= 1 ? 'gap-1' : 'gap-1.5'}`
          }
        >
          <TopHud isLandscape={isLandscape} compactLevel={compactLevel} />

          {/* 街角靈茶舖立體木框盒庭窗景（3D 模式下整合進 ThreeDioramaBoard） */}
          {!is3dMode && (
            <div
              className={`flex flex-col overflow-hidden rounded-xl border-[5px] border-[#9E6B40] bg-[#F7EFE2] ring-2 ring-[#4A3525] shadow-[inset_0_4px_10px_rgba(74,53,37,0.45),0_4px_0_#4A3525,0_7px_12px_rgba(74,53,37,0.22)] ${
                isFullDesktop ? 'min-h-0 flex-1 max-h-[280px]' : 'shrink-0'
              }`}
            >
              {compactLevel === 2 && (
                <div className="flex items-center justify-between border-b border-[#4A3525]/30 bg-[#FFF3C4] px-2 py-1">
                  <span className="qh-type-tag inline-flex items-center gap-1 truncate text-[#4A3525]">
                    <AssetIcon assetKey="ui_recipe_tea_icon" className="h-4 w-4 shrink-0 object-contain" />
                    <span>巷口靈茶舖</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setDioramaOverride((prev) => (prev === null ? true : !prev))}
                    className="qh-btn-3d qh-btn-wood qh-type-tag inline-flex min-h-7 cursor-pointer items-center justify-center rounded-md px-2 py-1"
                  >
                    {isDioramaCollapsed ? '展開店面' : '收起店面'}
                  </button>
                </div>
              )}

              {!isDioramaCollapsed && (
                <div className={dioramaBoxClass}>
                  <TeaShopDiorama
                    activeCharacterId={activeLine?.speakerId ?? 'bobo'}
                    partnerCharacterId="ahong"
                    expression={dioramaExpression}
                    shutterOpen={phase !== 'TITLE_LOCKED'}
                    className="h-full w-full"
                    {...({
                      characterLoadouts,
                      shopRenovations,
                      streetEventsDisabled: streetEventsTriggeredToday >= MAX_DAILY_STREET_EVENTS,
                      onStreetEventTap: triggerStreetEventReward,
                    } as Record<string, unknown>)}
                  />
                </div>
              )}
            </div>
          )}

          {/* 掛在麻繩上的鋸齒紙條訂單 */}
          <OrderCards isLandscape={isLandscape} compactLevel={compactLevel} />
        </div>

        {/* 右欄（橫向雙欄）或主盤面區（手機直式）：鎮店法寶木架（＋回收木盤）＋ 內嵌木雕盤面 */}
        <div
          className={`flex min-h-0 flex-1 flex-col ${
            compactLevel >= 1 ? 'gap-1' : 'gap-1.5 lg:gap-2.5'
          } ${isFullDesktop ? 'lg:pt-2.5' : ''}`}
        >
          <JokerBar isLandscape={isLandscape} compactLevel={compactLevel} />
          {is3dMode ? (
            <Suspense
              fallback={
                <div className="flex min-h-0 flex-1 items-center justify-center rounded-2xl border-2 border-[#4A3525] bg-[#F5E6D3] text-sm font-black text-[#4A3525]">
                  載入 3D 微縮紙雕中…
                </div>
              }
            >
              <LazyThreeDioramaBoard isLandscape={isLandscape} compactLevel={compactLevel} />
            </Suspense>
          ) : (
            <GameBoard isLandscape={isLandscape} compactLevel={compactLevel} />
          )}
        </div>

        {/* 兩階段鐵捲門與遊戲工藝彈窗層 */}
        <ShutterOverlay />
        <DialogueModal />
        <StarterSelectModal />
        <StageSettleModal />
        <ShopModal />
        <RecipeBookModal />
        <DayGuideModal />
        <GachaDressingModal />

        {/* 除錯抽屜（僅 DEV 或 ?debug=1 載入） */}
        {LazyDebugDrawer && (
          <Suspense fallback={null}>
            <LazyDebugDrawer />
          </Suspense>
        )}
      </main>
    </div>
    </MotionConfig>
  );
}

export default App;
