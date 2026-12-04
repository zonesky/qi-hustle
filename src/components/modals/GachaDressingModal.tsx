import { useState } from 'react';
import {
  COSMETIC_ITEMS,
  DEFAULT_LOADOUTS,
  SHOP_RENOVATIONS,
  getRenovationCost,
} from '../../data';
import { audioManager } from '../../audio/audioManager';
import { useGameStore } from '../../store/useGameStore';
import type { CosmeticItem, CosmeticSlot, Rarity } from '../../types/cosmetics';

type RetentionTab = 'gacha' | 'dressing' | 'renovation';

const TABS: Array<{ id: RetentionTab; label: string; emoji: string }> = [
  { id: 'gacha', label: '扭蛋機', emoji: '🎁' },
  { id: 'dressing', label: '換裝間', emoji: '👗' },
  { id: 'renovation', label: '茶舖裝潢', emoji: '🏮' },
];

const CHARACTER_LIST: Array<{ id: string; name: string; role: string }> = [
  { id: 'bobo', name: '波波', role: '招牌小妹' },
  { id: 'ahong', name: '阿宏', role: '暴力雪克手' },
  { id: 'dandan', name: '旦旦', role: '千金外送員' },
  { id: 'mimi', name: '米米', role: '八卦靈媒' },
  { id: 'danny', name: '丹尼', role: '招財貓奴' },
];

const COSMETIC_SLOTS: Array<{ slot: CosmeticSlot; label: string }> = [
  { slot: 'mount', label: '座駕飛劍' },
  { slot: 'aura_back', label: '背後靈光' },
  { slot: 'outfit', label: '專屬服裝' },
  { slot: 'face_acc', label: '臉部飾品' },
  { slot: 'headgear', label: '頭飾帽兜' },
  { slot: 'held_prop', label: '手持道具' },
  { slot: 'pet_follower', label: '跟隨靈寵' },
];

const RARITY_BADGE_CLASS: Record<Rarity, string> = {
  N: 'bg-[#E8D5BE] text-[#4A3525]',
  R: 'bg-[#A8D8EA] text-[#4A3525]',
  SR: 'bg-[#F7A072] text-[#4A3525]',
  SSR: 'bg-[#F4B942] text-[#4A3525]',
};

function isItemCompatibleWithChar(item: CosmeticItem, charId: string): boolean {
  if (item.compatibility === 'universal') return true;
  return item.compatibility.exclusiveCharacterIds.includes(charId);
}

export function GachaDressingModal() {
  const showGachaDressing = useGameStore((s) => s.showGachaDressing);
  const setShowGachaDressing = useGameStore((s) => s.setShowGachaDressing);
  const gachaTickets = useGameStore((s) => s.gachaTickets);
  const shopGold = useGameStore((s) => s.shopGold);
  const ownedCosmeticIds = useGameStore((s) => s.ownedCosmeticIds);
  const characterLoadouts = useGameStore((s) => s.characterLoadouts);
  const shopRenovations = useGameStore((s) => s.shopRenovations);
  const lastGachaPull = useGameStore((s) => s.lastGachaPull);
  const pullGacha = useGameStore((s) => s.pullGacha);
  const equipCosmetic = useGameStore((s) => s.equipCosmetic);
  const upgradeRenovation = useGameStore((s) => s.upgradeRenovation);

  const [activeTab, setActiveTab] = useState<RetentionTab>('gacha');
  const [selectedCharId, setSelectedCharId] = useState<string>('bobo');

  if (!showGachaDressing) return null;

  const activeLoadout = characterLoadouts[selectedCharId]?.equipped ?? {};

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#4A3525]/60 p-3 lg:p-4">
      <article
        role="dialog"
        aria-modal="true"
        aria-label="巷口扭蛋與換裝裝潢"
        className="qh-wood-plank flex max-h-[88dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-3xl border-3 border-[#4A3525] p-2.5 shadow-[0_10px_0_#4A3525] lg:max-w-2xl lg:p-3.5"
      >
        <div className="qh-craft-paper flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border-2 border-[#4A3525]">
          {/* 頂部標題與關閉鈕 */}
          <header className="flex items-center justify-between gap-2 border-b-2 border-[#4A3525] bg-[#E8D5BE] px-4 py-3">
            <div className="min-w-0">
              <h2 className="truncate text-base font-black text-[#4A3525] lg:text-xl">
                巷口扭蛋・換裝・裝潢
              </h2>
              <p className="font-mono text-[11px] font-bold tabular-nums text-[#8C5E35] lg:text-xs">
                扭蛋券 {gachaTickets} 張 · 零用錢 {shopGold} 金
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                audioManager.playSfx('sfx_ui_click');
                setShowGachaDressing(false);
              }}
              className="qh-btn-3d qh-btn-wood min-h-[44px] min-w-[44px] shrink-0 cursor-pointer rounded-xl px-3 text-sm font-black"
            >
              關閉
            </button>
          </header>

          {/* 3 分頁切換列 */}
          <nav className="grid grid-cols-3 gap-1.5 border-b-2 border-[#4A3525] bg-[#D9BA95] p-2">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    audioManager.playSfx('sfx_ui_click');
                    setActiveTab(tab.id);
                  }}
                  className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-xl border-2 border-[#4A3525] px-2 text-xs font-black transition motion-reduce:transition-none lg:text-sm ${
                    active
                      ? 'qh-btn-3d qh-btn-gold'
                      : 'bg-[#FFF8EE] text-[#8C5E35] hover:bg-[#FFF3C4] hover:text-[#4A3525]'
                  }`}
                >
                  <span>{tab.emoji}</span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

        {/* 內容捲動區 */}
        <div className="flex-1 overflow-y-auto p-3 lg:p-4">
          {activeTab === 'gacha' && (
            <div className="flex flex-col gap-3">
              <div className="rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] p-3 text-center lg:p-4">
                <p className="text-sm font-black text-[#4A3525] lg:text-base">
                  巷口神祕扭蛋機
                </p>
                <p className="mt-1 text-xs text-[#8C5E35]">
                  通關 Day 7 或無盡關卡可獲得扭蛋券！重複飾品將自動折算 +25 零用錢。
                </p>

                <button
                  type="button"
                  disabled={gachaTickets < 1}
                  onClick={() => pullGacha()}
                  className="mt-3 inline-flex min-h-[48px] w-full max-w-xs cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#4A3525] bg-[#F4B942] px-4 py-2.5 text-sm font-black text-[#4A3525] shadow-[0_3px_0_#4A3525] transition active:translate-y-0.5 disabled:cursor-not-allowed disabled:bg-[#E8D5BE] disabled:text-[#8C5E35] disabled:shadow-none motion-reduce:transition-none lg:text-base"
                >
                  <span>🎰</span>
                  <span>
                    {gachaTickets >= 1
                      ? `轉動扭蛋機（剩餘 ${gachaTickets} 券）`
                      : '扭蛋券不足'}
                  </span>
                </button>
              </div>

              {lastGachaPull && (
                <div className="rounded-xl border-2 border-[#4A3525] bg-[#FFF3C4] p-3 shadow-[0_3px_0_#4A3525]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-[#8C5E35]">
                      ✨ 扭蛋開獎結果
                    </span>
                    <span
                      className={`rounded-md border border-[#4A3525] px-2 py-0.5 font-mono text-xs font-black ${RARITY_BADGE_CLASS[lastGachaPull.item.rarity]}`}
                    >
                      {lastGachaPull.item.rarity}
                    </span>
                  </div>
                  <p className="mt-1.5 text-base font-black text-[#4A3525] lg:text-lg">
                    {lastGachaPull.item.name}
                  </p>
                  <p className="mt-1 text-xs text-[#8C5E35]">
                    {lastGachaPull.item.flavorText}
                  </p>
                  {lastGachaPull.isDuplicate ? (
                    <p className="mt-2 inline-block rounded-lg border border-[#4A3525] bg-[#FFF8EE] px-2 py-1 text-xs font-black text-[#B83A2A]">
                      已擁有此飾品！自動轉換為 +{lastGachaPull.refundCoins} 零用錢
                    </p>
                  ) : (
                    <p className="mt-2 inline-block rounded-lg border border-[#4A3525] bg-[#FFF8EE] px-2 py-1 text-xs font-black text-[#2F6B3D]">
                      新收藏入手！快去「換裝間」替店員戴上吧
                    </p>
                  )}
                </div>
              )}

              <div className="rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] p-3">
                <div className="flex items-center justify-between text-xs font-black text-[#4A3525]">
                  <span>飾品圖鑑進度</span>
                  <span className="font-mono tabular-nums">
                    {ownedCosmeticIds.length} / {COSMETIC_ITEMS.length}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {COSMETIC_ITEMS.map((item) => {
                    const owned = ownedCosmeticIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border border-[#4A3525] px-2.5 py-1.5 text-xs ${
                          owned ? 'bg-[#FFF8EE] text-[#4A3525]' : 'bg-[#E8D5BE]/60 text-[#8C5E35]'
                        }`}
                      >
                        <span className="truncate font-bold">
                          {owned ? '✓ ' : ''}
                          {item.name}
                        </span>
                        <span
                          className={`shrink-0 rounded border border-[#4A3525] px-1.5 py-0.5 font-mono text-[10px] font-black ${RARITY_BADGE_CLASS[item.rarity]}`}
                        >
                          {item.rarity}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'dressing' && (
            <div className="flex flex-col gap-3">
              {/* 5 角色選擇列 */}
              <div className="grid grid-cols-5 gap-1.5">
                {CHARACTER_LIST.map((ch) => {
                  const selected = ch.id === selectedCharId;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        audioManager.playSfx('sfx_ui_click');
                        setSelectedCharId(ch.id);
                      }}
                      className={`flex min-h-[44px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-[#4A3525] px-1 py-1 text-center transition motion-reduce:transition-none ${
                        selected
                          ? 'bg-[#F4B942] text-[#4A3525] shadow-[0_2px_0_#4A3525]'
                          : 'bg-[#F7EFE2] text-[#8C5E35] hover:bg-[#FFF3C4]'
                      }`}
                    >
                      <span className="text-xs font-black">{ch.name}</span>
                      <span className="hidden text-[10px] font-bold sm:block">{ch.role}</span>
                    </button>
                  );
                })}
              </div>

              {/* 7 飾品槽位 + 1 顏藝槽位（對應 8 錨點） */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {COSMETIC_SLOTS.map(({ slot, label }) => {
                  const equippedId = activeLoadout[slot] ?? null;
                  const defaultId = DEFAULT_LOADOUTS[selectedCharId]?.equipped[slot];
                  const candidates = COSMETIC_ITEMS.filter(
                    (item) =>
                      item.slot === slot &&
                      isItemCompatibleWithChar(item, selectedCharId) &&
                      (ownedCosmeticIds.includes(item.id) || item.id === defaultId)
                  );

                  return (
                    <div
                      key={slot}
                      className="rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#4A3525]">{label}</span>
                        {equippedId && (
                          <button
                            type="button"
                            onClick={() => equipCosmetic(selectedCharId, slot, null)}
                            className="min-h-[28px] cursor-pointer rounded-md border border-[#4A3525] bg-[#FFF8EE] px-2 text-[11px] font-bold text-[#B83A2A] hover:bg-[#F7A072]/30"
                          >
                            卸下
                          </button>
                        )}
                      </div>

                      {candidates.length === 0 ? (
                        <p className="mt-1.5 text-[11px] text-[#8C5E35]">
                          尚未擁有此槽位可用飾品
                        </p>
                      ) : (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {candidates.map((item) => {
                            const isEquipped = equippedId === item.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() =>
                                  equipCosmetic(
                                    selectedCharId,
                                    slot,
                                    isEquipped ? null : item.id
                                  )
                                }
                                className={`min-h-[36px] cursor-pointer rounded-lg border-2 border-[#4A3525] px-2 py-1 text-xs font-bold transition motion-reduce:transition-none ${
                                  isEquipped
                                    ? 'bg-[#2F6B3D] text-[#FFF8EE]'
                                    : 'bg-[#FFF8EE] text-[#4A3525] hover:bg-[#FFF3C4]'
                                }`}
                              >
                                {isEquipped ? `✓ ${item.name}` : item.name}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                <div className="rounded-xl border-2 border-[#4A3525] bg-[#E8D5BE]/60 p-2.5">
                  <span className="text-xs font-black text-[#4A3525]">顏藝表情（第 8 錨點）</span>
                  <p className="mt-1 text-[11px] text-[#8C5E35]">
                    依劇情對話與 Fever 搖搖杯狀態自動切換演出。
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'renovation' && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SHOP_RENOVATIONS.map((reno) => {
                const level = shopRenovations[reno.id] ?? 0;
                const isMax = level >= reno.maxLevel;
                const cost = getRenovationCost(reno.id, level);
                const canAfford = !isMax && shopGold >= cost;

                return (
                  <div
                    key={reno.id}
                    className="flex flex-col justify-between gap-2 rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] p-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-black text-[#4A3525]">
                          {reno.iconEmoji} {reno.name}
                        </span>
                        <span className="shrink-0 rounded-md border border-[#4A3525] bg-[#FFF8EE] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-[#4A3525]">
                          Lv.{level}/{reno.maxLevel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-snug text-[#8C5E35]">
                        {reno.description}
                      </p>
                      <p className="mt-2 rounded-lg border border-[#4A3525]/50 bg-[#FFF8EE] px-2 py-1 text-[11px] font-bold text-[#4A3525]">
                        💬 「{reno.gossipLine}」
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isMax || !canAfford}
                      onClick={() => upgradeRenovation(reno.id)}
                      className="min-h-[44px] w-full cursor-pointer rounded-xl border-2 border-[#4A3525] bg-[#F4B942] px-3 py-2 text-xs font-black text-[#4A3525] shadow-[0_2px_0_#4A3525] transition active:translate-y-0.5 disabled:cursor-not-allowed disabled:bg-[#E8D5BE] disabled:text-[#8C5E35] disabled:shadow-none motion-reduce:transition-none"
                    >
                      {isMax ? '已達最高等級' : `升級裝潢（${cost} 金）`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        </div>
      </article>
    </div>
  );
}
