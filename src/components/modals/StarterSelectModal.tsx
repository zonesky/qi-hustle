import { useGameStore } from '../../store/useGameStore';
import { DIFFICULTY_TIERS, STARTERS, getDifficultyTier } from '../../data';
import { audioManager } from '../../audio/audioManager';

export function StarterSelectModal() {
  const showStarterSelect = useGameStore((s) => s.showStarterSelect);
  const selectStarterAndStart = useGameStore((s) => s.selectStarterAndStart);
  const unlockedDifficultyTier = useGameStore((s) => s.unlockedDifficultyTier);
  const selectedDifficultyTier = useGameStore((s) => s.selectedDifficultyTier);
  const selectDifficultyTier = useGameStore((s) => s.selectDifficultyTier);

  if (!showStarterSelect) return null;

  const activeTier = getDifficultyTier(selectedDifficultyTier);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#4A3525]/65 p-3 lg:p-4">
      <div className="qh-wood-plank max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-2xl border-3 border-[#4A3525] p-3 shadow-[0_10px_0_#4A3525] lg:max-w-2xl lg:p-5">
        <div className="qh-craft-paper rounded-xl border-2 border-[#4A3525] p-3.5 lg:p-5">
          <h2 className="qh-game-num-dark text-center text-lg font-black lg:text-2xl">
            選擇今日營業執照（起局流派）
          </h2>
          <p className="mt-1 text-center text-xs font-bold text-[#8C5E35] lg:text-sm">
            不同執照將改寫整局工作台與得分規則
          </p>

          {/* 8-Tier 營業難度選擇器 */}
          <section className="qh-carved-well mt-3 rounded-xl border-2 border-[#4A3525] p-2.5 lg:mt-4 lg:p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#FFF8EE] lg:text-sm">
                營業難度階級（Tier {activeTier.tier}/8 · {activeTier.title}）
              </span>
              <span className="shrink-0 rounded-md border border-[#4A3525] bg-[#FFF3C4] px-1.5 py-0.5 font-mono text-[11px] font-black tabular-nums text-[#4A3525]">
                目標 ×{activeTier.targetScoreMult} · 步數{' '}
                {activeTier.stepModifier === 0 ? '±0' : activeTier.stepModifier}
              </span>
            </div>

            <div className="mt-2 grid grid-cols-4 gap-1.5 lg:grid-cols-8">
              {DIFFICULTY_TIERS.map((tierCfg) => {
                const unlocked = tierCfg.tier <= unlockedDifficultyTier;
                const selected = tierCfg.tier === selectedDifficultyTier;
                return (
                  <button
                    key={tierCfg.tier}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      if (!unlocked) return;
                      audioManager.playSfx('sfx_ui_click');
                      selectDifficultyTier(tierCfg.tier);
                    }}
                    className={`flex min-h-[44px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-[#4A3525] px-1 py-1 text-center transition motion-reduce:transition-none ${
                      selected
                        ? 'qh-btn-3d qh-btn-gold'
                        : unlocked
                          ? 'bg-[#FFF8EE] text-[#4A3525] shadow-[0_2px_0_#4A3525] hover:bg-[#FFF3C4]'
                          : 'cursor-not-allowed bg-[#E8D5BE]/70 text-[#8C5E35]/70 opacity-70'
                    }`}
                  >
                    <span className="font-mono text-xs font-black tabular-nums">
                      {unlocked ? `T${tierCfg.tier}` : `鎖${tierCfg.tier}`}
                    </span>
                    <span className="font-mono text-[10px] font-bold tabular-nums leading-tight">
                      ×{tierCfg.targetScoreMult}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="mt-1.5 text-[11px] font-bold leading-snug text-[#FFF3C4] lg:text-xs">
              {activeTier.description}（通關 Day 7 解鎖下一階並獲得 +{activeTier.ticketReward} 扭蛋券）
            </p>
          </section>

          <div className="mt-3 grid grid-cols-1 gap-2.5 lg:mt-4 lg:grid-cols-2 lg:gap-3">
            {STARTERS.map((starter, idx) => (
              <button
                key={starter.id}
                type="button"
                onClick={() => {
                  audioManager.playSfx('sfx_ui_click');
                  selectStarterAndStart(starter.id);
                }}
                className={`qh-btn-3d qh-btn-wood relative w-full cursor-pointer rounded-xl p-3 text-left lg:p-4 ${
                  idx % 2 === 0 ? '-rotate-[0.6deg]' : 'rotate-[0.6deg]'
                } hover:rotate-0`}
              >
                <span
                  aria-hidden="true"
                  className="qh-washi-tape pointer-events-none absolute -top-1.5 right-4 h-2 w-7 rounded-sm"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-black text-[#4A3525] lg:text-base">
                    {starter.name}
                  </span>
                  <span className="shrink-0 rounded-md border-2 border-[#4A3525] bg-[#F4B942] px-1.5 py-0.5 text-[11px] font-black text-[#4A3525] lg:px-2 lg:text-xs">
                    {starter.subtitle}
                  </span>
                </div>
                <p className="mt-1 text-xs font-bold leading-snug text-[#8C5E35] lg:mt-2 lg:text-sm">
                  {starter.description}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
