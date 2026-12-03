import { Suspense, lazy, useEffect, useState } from 'react';
import { useGameStore } from './store/useGameStore';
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

  return (
    <div className="qh-craft-desk flex h-[100dvh] w-full justify-center overflow-hidden p-1.5 lg:items-center lg:p-4">
      <div className="qh-corrugated-rim qh-cabinet-shadow flex h-full w-full max-w-[390px] flex-col rounded-2xl border-2 border-[#4A3525] p-1.5 lg:h-[min(768px,calc(100dvh-2rem))] lg:max-w-[1248px] lg:rounded-3xl lg:p-2 xl:h-[min(960px,calc(100dvh-2rem))] xl:max-w-[1520px] 2xl:h-[min(1200px,calc(100dvh-2.5rem))] 2xl:max-w-[1760px]">
        <main className="relative flex h-full w-full flex-col gap-1.5 overflow-hidden rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] p-1.5 text-[#4A3525] lg:grid lg:grid-cols-[minmax(380px,43%)_1fr] lg:gap-3 lg:rounded-2xl lg:p-3">
          {/* 左欄（桌機）：HUD ＋ 統一紙藝茶舖盒庭與櫃台掛單架一體框 */}
          <div className="flex shrink-0 flex-col gap-1.5 lg:min-h-0 lg:rounded-xl lg:border-2 lg:border-[#4A3525] lg:bg-[#F7EFE2] lg:p-2 lg:qh-sticker-shadow-sm">
            <TopHud />

            <div className="qh-sticker-shadow-sm flex flex-col overflow-hidden rounded-xl border-2 border-[#4A3525] bg-[#E8D5BE] lg:min-h-0 lg:flex-1">
              <div className="h-[clamp(56px,11dvh,92px)] shrink-0 overflow-hidden border-b-2 border-[#4A3525] bg-[#F7EFE2] lg:h-auto lg:aspect-[430/176]">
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

              <OrderCards />
            </div>
          </div>

          {/* 右欄（桌機）：法寶木托盤（＋回收槽）＋ 三層鑲嵌盤面 */}
          <div className="flex min-h-0 flex-1 flex-col gap-1.5 lg:gap-2">
            <JokerBar />
            <GameBoard />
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
