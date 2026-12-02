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
    <div className="qh-craft-desk flex h-[100dvh] w-full justify-center overflow-hidden lg:items-center lg:px-4 lg:py-4">
      <div className="flex h-full w-full max-w-[430px] flex-col lg:h-[min(768px,calc(100dvh-2rem))] lg:max-w-[1248px] lg:rounded-3xl lg:border-2 lg:border-[#4A3525] lg:p-2 lg:qh-corrugated-rim lg:qh-cabinet-shadow">
        <main className="relative flex h-full w-full flex-col overflow-hidden border-x-2 border-[#4A3525] bg-[#FFF8EE] text-[#4A3525] lg:grid lg:grid-cols-[minmax(380px,43%)_1fr] lg:grid-rows-[auto_auto_minmax(0,1fr)] lg:gap-x-4 lg:gap-y-2 lg:rounded-2xl lg:border-2 lg:p-4">
          {/* 頂部雙軌計分 HUD */}
          <TopHud />

          {/* 2.5D PixiJS 茶寮盒庭舞台 */}
          <div className="qh-sticker-shadow-sm mx-2 h-[112px] shrink-0 overflow-hidden rounded-2xl border-2 border-[#4A3525] bg-[#F7EFE2] lg:col-start-1 lg:row-start-2 lg:mx-0 lg:h-auto lg:aspect-[430/176]">
            <TeaShopDiorama
              activeCharacterId={activeLine?.speakerId ?? 'bobo'}
              partnerCharacterId="ahong"
              expression={dioramaExpression}
              shutterOpen={phase !== 'TITLE_LOCKED'}
              className="h-full w-full"
            />
          </div>

          {/* 鎮店之寶 5 槽位（支援左右拖曳排序） */}
          <JokerBar />

          {/* 三槽位客人訂單 */}
          <OrderCards />

          {/* 自適應不規則木磚盤面 */}
          <GameBoard />

          {/* 兩階段鐵捲門與彈窗層 */}
          <ShutterOverlay />
          <DialogueModal />
          <StarterSelectModal />
          <StageSettleModal />
          <ShopModal />
          <RecipeBookModal />
          <DayGuideModal />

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
