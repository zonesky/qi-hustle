import { getGuidesForDay } from '../../data';
import { useGameStore } from '../../store/useGameStore';
import { AssetIcon } from '../common/AssetIcon';

const GUIDE_ASSET_KEYS: Record<string, string> = {
  obstacle_web: 'obstacle_web',
  system_corridor: 'guide_corridor',
  terrain_spirit_vein: 'terrain_spirit_vein',
  obstacle_rubble: 'obstacle_rubble',
  system_rush_order: 'ui_rush_bolt',
  system_joker: 'diorama_lantern',
  terrain_scorched: 'terrain_scorched',
  obstacle_ice: 'obstacle_ice',
  system_fever: 'ui_fever_flame',
  terrain_toxic_mist: 'terrain_toxic_mist',
  system_dark_cuisine: 'guide_dark_skull',
  layout_bagua: 'guide_bagua',
  layout_twin_islands: 'guide_twin_bridge',
  layout_final_tribulation: 'ui_rush_bolt',
};

export function DayGuideModal() {
  const phase = useGameStore((s) => s.phase);
  const activeDayGuideDay = useGameStore((s) => s.activeDayGuideDay);
  const dismissDayGuide = useGameStore((s) => s.dismissDayGuide);

  if (phase !== 'IDLE' || activeDayGuideDay === null) return null;

  const entries = getGuidesForDay(activeDayGuideDay);
  if (entries.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#4A3525]/60 p-3 backdrop-blur-[1px]"
      onClick={dismissDayGuide}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Day ${activeDayGuideDay} 新地形與新系統介紹`}
        className="qh-wood-plank flex max-h-[84dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-3xl border-3 border-[#4A3525] p-2.5 text-[#4A3525] shadow-[0_10px_0_#4A3525] lg:max-w-xl lg:p-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="qh-craft-paper flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border-2 border-[#4A3525]">
          {/* Header */}
          <div className="flex items-center justify-between border-b-2 border-[#4A3525] bg-[#E8D5BE] px-4 py-3">
            <div className="flex items-center gap-2">
              <AssetIcon assetKey="ui_clipboard" className="h-5 w-5 object-contain" />
              <h2 className="text-base font-black lg:text-lg">
                Day {activeDayGuideDay} 巷口布告欄
              </h2>
            </div>
            <span className="qh-tag qh-type-tag rounded-full border-2 border-[#4A3525] bg-[#F4B942] text-[#4A3525]">
              今日重點
            </span>
          </div>

          {/* Entries */}
          <div className="flex flex-col gap-2.5 overflow-y-auto p-3.5 lg:p-5">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="qh-sticker-shadow-sm flex items-start gap-3 rounded-2xl border-2 border-[#4A3525] bg-[#FFFDF7] p-3"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#4A3525] bg-[#FFF3C4] text-2xl">
                  <AssetIcon
                    assetKey={GUIDE_ASSET_KEYS[entry.id] ?? entry.id}
                    fallback={entry.icon}
                    className="h-8 w-8 object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black text-[#4A3525] lg:text-base">
                    {entry.title}
                  </h3>
                  {entry.visualFormula && (
                    <div className="mt-1 inline-block rounded-lg border border-[#4A3525] bg-[#FFF3C4] px-2 py-0.5 text-xs font-black text-[#4A3525]">
                      {entry.visualFormula}
                    </div>
                  )}
                  <p className="mt-0.5 text-xs font-bold leading-relaxed text-[#8C5E35] lg:text-sm">
                    {entry.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="border-t-2 border-[#4A3525] bg-[#E8D5BE] px-4 py-3">
            <button
              type="button"
              onClick={dismissDayGuide}
              className="qh-btn-3d qh-btn-gold w-full cursor-pointer rounded-2xl py-2.5 text-sm font-black lg:text-base"
            >
              知道了，開工！
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
