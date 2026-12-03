import { Suspense, lazy, useEffect, useState } from 'react';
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
import { audioManager } from './audio/audioManager';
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
  const activeEpisode = useGameStore((s) => s.activeEpisode);
  const dialogueLineIndex = useGameStore((s) => s.dialogueLineIndex);
  const hydrateFromStorage = useGameStore((s) => s.hydrateFromStorage);
  const characterLoadouts = useGameStore((s) => s.characterLoadouts);
  const shopRenovations = useGameStore((s) => s.shopRenovations);
  const triggerStreetEventReward = useGameStore((s) => s.triggerStreetEventReward);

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
      audioManager.unlock();
    };
    window.addEventListener('pointerdown', unlockOnFirstPointer, { once: true });
    return () => window.removeEventListener('pointerdown', unlockOnFirstPointer);
  }, []);

  if (pathname === '/art-sandbox') {
    return <ArtSandboxPage />;
  }

  const activeLine =
    phase === 'DIALOGUE_LOCK' && activeEpisode
      ? activeEpisode.lines[dialogueLineIndex]
      : null;

  const dioramaExpression: ExpressionId =
    phase === 'FEVER_ACTIVE'
      ? 'rage_shake'
      : activeLine?.expression ?? 'deadpan';

  const outerDeskPadding =
    compactLevel >= 1
      ? isLandscape
        ? 'items-center p-1'
        : 'p-1'
      : isLandscape
        ? 'items-center p-2 lg:p-4'
        : 'p-1.5';

  const frameClasses = isLandscape
    ? `qh-corrugated-rim qh-cabinet-shadow flex h-full w-full max-w-[1248px] flex-col rounded-2xl border-2 border-[#4A3525] ${
        compactLevel >= 1 ? 'p-1' : 'p-1.5 lg:rounded-3xl lg:p-2'
      } lg:h-[min(768px,calc(100dvh-2rem))] xl:h-[min(960px,calc(100dvh-2rem))] xl:max-w-[1520px] 2xl:h-[min(1200px,calc(100dvh-2.5rem))] 2xl:max-w-[1760px]`
    : `qh-corrugated-rim qh-cabinet-shadow flex h-full w-full max-w-[540px] flex-col rounded-2xl border-2 border-[#4A3525] ${
        compactLevel >= 1 ? 'p-1' : 'p-1.5'
      }`;

  const mainClasses = isLandscape
    ? `relative grid h-full w-full grid-cols-[minmax(250px,36%)_1fr] lg:grid-cols-[minmax(360px,42%)_1fr] overflow-hidden rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] text-[#4A3525] ${
        compactLevel >= 1 ? 'gap-1.5 p-1.5' : 'gap-2.5 rounded-2xl p-2.5 lg:gap-3 lg:p-3'
      }`
    : `relative flex h-full w-full flex-col overflow-hidden rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] text-[#4A3525] ${
        compactLevel >= 1 ? 'gap-1 p-1' : 'gap-1.5 p-1.5'
      }`;

  const dioramaBoxClass = isLandscape
    ? compactLevel >= 1
      ? 'h-[clamp(68px,17dvh,104px)] shrink-0 overflow-hidden border-b-2 border-[#4A3525] bg-[#F7EFE2]'
      : 'aspect-[430/176] shrink-0 overflow-hidden border-b-2 border-[#4A3525] bg-[#F7EFE2]'
    : compactLevel === 1
      ? 'h-[clamp(44px,8dvh,64px)] shrink-0 overflow-hidden border-b-2 border-[#4A3525] bg-[#F7EFE2]'
      : 'h-[clamp(56px,11dvh,92px)] shrink-0 overflow-hidden border-b-2 border-[#4A3525] bg-[#F7EFE2]';

  return (
    <div className={`qh-craft-desk flex h-[100dvh] w-full justify-center overflow-hidden ${outerDeskPadding}`}>
      <div className={frameClasses}>
        <main className={mainClasses}>
          {/* 左欄（橫向雙欄）：HUD ＋ 統一紙藝茶舖盒庭與櫃台掛單架一體框 */}
          <div
            className={
              isLandscape
                ? `flex min-h-0 flex-col rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] qh-sticker-shadow-sm ${
                    compactLevel >= 1 ? 'gap-1 p-1.5' : 'gap-1.5 p-2'
                  }`
                : `flex shrink-0 flex-col ${compactLevel >= 1 ? 'gap-1' : 'gap-1.5'}`
            }
          >
            <TopHud isLandscape={isLandscape} compactLevel={compactLevel} />

            <div
              className={`qh-sticker-shadow-sm flex flex-col overflow-hidden rounded-xl border-2 border-[#4A3525] bg-[#E8D5BE] ${
                isLandscape ? 'min-h-0 flex-1' : ''
              }`}
            >
              {compactLevel === 2 && (
                <div className="flex items-center justify-between border-b border-[#4A3525]/35 bg-[#F7EFE2] px-2 py-0.5">
                  <span className="truncate text-[10px] font-black text-[#8C5E35]">
                    巷口靈茶舖盒庭
                  </span>
                  <button
                    type="button"
                    onClick={() => setDioramaOverride((prev) => (prev === null ? true : !prev))}
                    className="cursor-pointer rounded-md border border-[#4A3525] bg-[#FFF3C4] px-1.5 py-0.5 text-[10px] font-black text-[#4A3525] hover:bg-[#F4B942]"
                  >
                    {isDioramaCollapsed ? '🍵 展開茶舖' : '🍵 收起茶舖'}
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
                      onStreetEventTap: triggerStreetEventReward,
                    } as Record<string, unknown>)}
                  />
                </div>
              )}

              <OrderCards isLandscape={isLandscape} compactLevel={compactLevel} />
            </div>
          </div>

          {/* 右欄（橫向雙欄）：法寶木托盤（＋回收槽）＋ 三層鑲嵌盤面 */}
          <div className={`flex min-h-0 flex-1 flex-col ${compactLevel >= 1 ? 'gap-1' : 'gap-1.5 lg:gap-2'}`}>
            <JokerBar isLandscape={isLandscape} compactLevel={compactLevel} />
            <GameBoard isLandscape={isLandscape} compactLevel={compactLevel} />
          </div>

          {/* 兩階段鐵捲門與彈窗層 */}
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
    </div>
  );
}

export default App;
