import { useGameStore } from '../../store/useGameStore';
import { STARTERS } from '../../data';
import { audioManager } from '../../audio/audioManager';

export function StarterSelectModal() {
  const showStarterSelect = useGameStore((s) => s.showStarterSelect);
  const selectStarterAndStart = useGameStore((s) => s.selectStarterAndStart);

  if (!showStarterSelect) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#4A3525]/60 p-4">
      <div className="w-full max-w-[430px] rounded-2xl border-2 border-[#4A3525] bg-[#FFF8EE] p-4 shadow-[0_6px_0_#4A3525] lg:max-w-2xl lg:p-6">
        <h2 className="text-center text-lg font-black text-[#4A3525] lg:text-2xl">
          選擇今日營業執照（起局流派）
        </h2>
        <p className="mt-1 text-center text-xs text-[#8C5E35] lg:text-sm">
          不同執照將改寫整局工作台與得分規則
        </p>

        <div className="mt-3 grid grid-cols-1 gap-2.5 lg:mt-4 lg:grid-cols-2 lg:gap-3">
          {STARTERS.map((starter) => (
            <button
              key={starter.id}
              type="button"
              onClick={() => {
                audioManager.playSfx('sfx_ui_click');
                selectStarterAndStart(starter.id);
              }}
              className="w-full cursor-pointer rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] p-3 text-left transition active:translate-y-0.5 lg:p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-black text-[#4A3525] lg:text-base">
                  {starter.name}
                </span>
                <span className="shrink-0 rounded-md border border-[#4A3525] bg-[#F4B942] px-1.5 py-0.5 text-[11px] font-bold text-[#4A3525] lg:px-2 lg:text-xs">
                  {starter.subtitle}
                </span>
              </div>
              <p className="mt-1 text-xs leading-snug text-[#8C5E35] lg:mt-2 lg:text-sm">
                {starter.description}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
