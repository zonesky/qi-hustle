import { useState } from 'react';
import { DAY_GUIDES, ITEMS, getAssetEntry, shouldRenderRealAsset } from '../../data';
import { useGameStore } from '../../store/useGameStore';
import type { ItemLine } from '../../types/board';
import { BoardItemSvg } from '../board/BoardItemSvg';
import { AssetIcon } from '../common/AssetIcon';
import { SpiritStoneSvg } from '../common/QiIcons';

type BookTab = 'tea' | 'alchemy' | 'dark_cuisine' | 'guides';

const TABS: Array<{ id: BookTab; label: string; iconKey: string }> = [
  { id: 'tea', label: '靈茶產線', iconKey: 'spawner_tea' },
  { id: 'alchemy', label: '煉丹產線', iconKey: 'spawner_alchemy' },
  { id: 'dark_cuisine', label: '黑暗料理', iconKey: 'guide_dark_skull' },
  { id: 'guides', label: '地形與機制', iconKey: 'ui_guide_map' },
];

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

function getUnlockHint(line: ItemLine, level: number): string {
  if (line === 'dark_cuisine') {
    return '跨產線拖拽靈茶與煉丹道具合成解鎖';
  }
  if (level <= 1) {
    return line === 'tea' ? '點擊「茶灶」產出' : '點擊「丹爐」產出';
  }
  return `合成兩枚 Lv.${level - 1} 品項解鎖`;
}

export function RecipeBookModal() {
  const showRecipeBook = useGameStore((s) => s.showRecipeBook);
  const setShowRecipeBook = useGameStore((s) => s.setShowRecipeBook);
  const discoveredItemIds = useGameStore((s) => s.discoveredItemIds);
  const day = useGameStore((s) => s.day);
  const [activeTab, setActiveTab] = useState<BookTab>('tea');
  const [failedAssets, setFailedAssets] = useState<Record<string, boolean>>({});

  if (!showRecipeBook) return null;

  const discoveredSet = new Set(discoveredItemIds);
  const totalCount = ITEMS.length;
  const discoveredCount = ITEMS.filter((it) => discoveredSet.has(it.id)).length;
  const tabItems = ITEMS.filter((it) => it.line === activeTab).sort(
    (a, b) => a.level - b.level
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#4A3525]/60 p-3 backdrop-blur-[1px]"
      onClick={() => setShowRecipeBook(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="配方圖鑑"
        className="qh-wood-plank flex max-h-[86dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-3xl border-3 border-[#4A3525] p-2.5 text-[#4A3525] shadow-[0_10px_0_#4A3525] lg:max-w-3xl lg:p-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="qh-craft-paper flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border-2 border-[#4A3525]">
          {/* Header */}
          <div className="flex items-center justify-between border-b-2 border-[#4A3525] bg-[#E8D5BE] px-4 py-3">
            <div className="flex items-center gap-2">
              <AssetIcon assetKey="ui_recipe_book" className="h-5 w-5 object-contain" />
              <h2 className="text-base font-black lg:text-lg">巷口配方圖鑑</h2>
              <span className="qh-tag qh-type-tag rounded-full border border-[#4A3525] bg-[#FFF8EE] text-[#8C5E35]">
                已解鎖 {discoveredCount} / {totalCount}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowRecipeBook(false)}
              className="qh-btn-3d qh-btn-wood cursor-pointer rounded-lg px-2.5 py-1 text-xs font-black lg:text-sm"
            >
              ✕ 關閉
            </button>
          </div>

          {/* Tabs */}
          <div className="grid grid-cols-2 gap-1.5 border-b-2 border-[#4A3525] bg-[#F7EFE2] p-2 sm:grid-cols-4 lg:gap-2 lg:px-4">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex cursor-pointer items-center justify-center gap-1 rounded-xl border-2 border-[#4A3525] py-1.5 text-xs font-black transition lg:py-2 lg:text-sm ${
                    active
                      ? 'qh-btn-3d qh-btn-gold'
                      : 'bg-[#FFF8EE] text-[#8C5E35] hover:bg-[#FFF3C4]'
                  }`}
                >
                  <AssetIcon assetKey={tab.iconKey} className="h-4 w-4 object-contain" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

        {/* Content Grid */}
        {activeTab === 'guides' ? (
          <div className="grid grid-cols-1 gap-2 overflow-y-auto p-3 sm:grid-cols-2 lg:gap-3 lg:p-4">
            {DAY_GUIDES.map((guide) => {
              const unlocked = guide.day <= day;
              return (
                <div
                  key={guide.id}
                  className={`flex items-start gap-3 rounded-2xl border-2 border-[#4A3525] p-3 ${
                    unlocked ? 'bg-[#FFF8EE]' : 'bg-[#F5E6D3]/75 opacity-85'
                  }`}
                >
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-[#4A3525] text-2xl ${
                      unlocked ? 'bg-[#F5E6D3]' : 'bg-[#E5D6C3]'
                    }`}
                  >
                    {unlocked ? (
                      <AssetIcon
                        assetKey={GUIDE_ASSET_KEYS[guide.id] ?? guide.id}
                        fallback={guide.icon}
                        className="h-8 w-8 object-contain"
                      />
                    ) : (
                      <AssetIcon assetKey="ui_lock" className="h-6 w-6 object-contain" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="qh-tag qh-type-tag rounded-md border border-[#4A3525] bg-[#F4B942] text-[#4A3525]">
                        Day {guide.day}
                      </span>
                      <h3 className="truncate text-sm font-black text-[#4A3525]">
                        {unlocked ? guide.title : `Day ${guide.day} 解鎖`}
                      </h3>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#8C5E35]">
                      {unlocked ? guide.description : `推進至第 ${guide.day} 天即可解鎖此機制說明`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 overflow-y-auto p-3 sm:grid-cols-2 lg:gap-3 lg:p-4">
            {tabItems.map((item) => {
              const discovered = discoveredSet.has(item.id);
              const asset = getAssetEntry(item.assetKey);
              const showReal = discovered && shouldRenderRealAsset(asset) && !failedAssets[asset.key];
              return (
                <div
                  key={item.id}
                  className={`flex items-start gap-3 rounded-2xl border-2 border-[#4A3525] p-3 ${
                    discovered ? 'bg-[#FFF8EE]' : 'bg-[#F5E6D3]/75 opacity-90'
                  }`}
                >
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#4A3525] text-2xl"
                    style={{
                      backgroundColor: discovered ? item.colorHex : '#E5D6C3',
                    }}
                  >
                    {!discovered ? (
                      <AssetIcon assetKey="ui_mystery_q" className="h-6 w-6 object-contain" />
                    ) : showReal ? (
                      <img
                        src={asset.path}
                        alt={item.name}
                        onError={() =>
                          setFailedAssets((prev) => ({ ...prev, [asset.key]: true }))
                        }
                        className="h-10 w-10 object-contain"
                      />
                    ) : (
                      <BoardItemSvg assetKey={item.assetKey} className="h-9 w-9" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="qh-tag qh-type-tag rounded-md border border-[#4A3525] bg-[#F4B942] text-[#4A3525]">
                        Lv.{item.level}
                      </span>
                      <h3 className="truncate text-sm font-black text-[#4A3525]">
                        {discovered ? item.name : '???'}
                      </h3>
                    </div>

                    {discovered ? (
                      <>
                        <div className="qh-type-tag mt-1 flex flex-wrap items-center gap-2 font-bold text-[#2F6B3D] tabular-nums">
                          <span className="inline-flex items-center gap-1 leading-none">
                            <SpiritStoneSvg className="h-3.5 w-3.5 shrink-0" />
                            <span>基礎靈石 {item.baseScore}</span>
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#4A3525]/90">
                          {item.description}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1.5 text-xs font-bold text-[#8C5E35]">
                        尚未發現 · {getUnlockHint(item.line, item.level)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
