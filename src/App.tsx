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
    <main className="relative mx-auto flex h-[100dvh] w-full max-w-[430px] flex-col overflow-hidden border-x-2 border-[#4A3525] bg-[#FFF8EE] text-[#4A3525]">
      {/* 頂部雙軌計分 HUD */}
      <TopHud />

      {/* 2.5D PixiJS 茶寮盒庭舞台 */}
      <div className="mx-2.5 h-[145px] shrink-0 overflow-hidden rounded-2xl border-2 border-[#4A3525] bg-[#F5E6D3]">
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

      {/* 除錯抽屜（僅 DEV 或 ?debug=1 載入） */}
      {LazyDebugDrawer && (
        <Suspense fallback={null}>
          <LazyDebugDrawer />
        </Suspense>
      )}
    </main>
  );
}

export default App;
