import { useEffect, useMemo, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import {
  JOKERS_BY_ID,
  MAX_JOKER_SLOTS_CAP,
  SHOP_BOOSTERS_BY_ID,
  SLOT_UNLOCK_COST,
  getRecipeCumulativeBonus,
  getRecipeUpgradeCost,
} from '../../data';
import type { JokerDefinition, ShopBoosterId } from '../../types/board';
import { audioManager } from '../../audio/audioManager';
import { getAssetEntry, shouldRenderRealAsset } from '../../data/assetsManifest';
import { AssetIcon } from '../common/AssetIcon';

type ShopSelection =
  | { kind: 'joker'; jokerId: string }
  | { kind: 'recipe'; line: 'tea' | 'alchemy' }
  | { kind: 'booster'; boosterId: ShopBoosterId }
  | { kind: 'slot_unlock' }
  | { kind: 'equipped'; slotIndex: number }
  | null;

function formatJokerEffectBadge(def: JokerDefinition): string {
  if (def.effectType === 'add_chips') return `+${def.value}`;
  if (def.effectType === 'add_mult') return `+${def.value}倍`;
  return `×${def.value}`;
}

function getJokerEffectShort(def: JokerDefinition): string {
  if (def.overdraftLimit) return `透支${def.overdraftLimit}步 · ${formatJokerEffectBadge(def)}`;
  if (def.condition.kind === 'item_line') {
    return `${def.condition.line === 'tea' ? '靈茶' : '煉丹'} ${formatJokerEffectBadge(def)}`;
  }
  if (def.condition.kind === 'empty_cells_each') return `每空格 +${def.value}`;
  if (def.condition.kind === 'dark_cuisine') return `暗黑料理 ×${def.value}`;
  if (def.condition.kind === 'fever_active') return `狂熱 ×${def.value}`;
  if (def.condition.kind === 'min_level') return `Lv.${def.condition.minLevel}+ ${formatJokerEffectBadge(def)}`;
  if (def.condition.kind === 'probability_min_level') return `Lv.${def.condition.minLevel}+ 機率×${def.value}`;
  return `交單 ${formatJokerEffectBadge(def)}`;
}

function getEffectBadgeColor(def: JokerDefinition): string {
  if (def.effectType === 'add_chips') return 'bg-[#A8D8EA] text-[#4A3525]';
  if (def.effectType === 'add_mult') return 'bg-[#F7A072] text-[#4A3525]';
  return 'bg-[#F4B942] text-[#4A3525]';
}

function GoldCoinIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <AssetIcon
      assetKey="ui_gold_coin"
      className={`shrink-0 object-contain ${className}`}
      fallback={
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <circle cx="12" cy="12" r="9" fill="#F4B942" stroke="#4A3525" strokeWidth="2.2" />
          <rect x="9.5" y="9.5" width="5" height="5" fill="#FFF8EE" stroke="#4A3525" strokeWidth="1.5" />
        </svg>
      }
    />
  );
}

function getCategoryTagColor(): string {
  return 'border-[#4A3525]/60 bg-[#F5E8D5] text-[#6B4F35]';
}

function ShelfPriceStandee({
  actionLabel,
  cost,
  disabled,
  isOwned = false,
  statusText,
  onClick,
}: {
  actionLabel: '買' | '升';
  cost: number;
  disabled: boolean;
  isOwned?: boolean;
  statusText?: string;
  onClick: (e: React.MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="group/standee relative z-10 flex shrink-0 cursor-pointer flex-col items-center disabled:cursor-not-allowed"
    >
      <span
        className={`qh-sticker-shadow-sm flex min-w-[44px] flex-col items-center justify-center rounded-md border-2 border-[#4A3525] px-1.5 py-0.5 leading-tight transition-colors ${
          isOwned
            ? 'bg-[#2F6B3D] text-[#FFF8EE]'
            : !disabled
              ? 'bg-[#F4B942] text-[#4A3525] group-hover/standee:bg-[#FFF3C4]'
              : 'bg-[#E8D5BE] text-[#8C5E35] opacity-80'
        }`}
      >
        {statusText ? (
          <span className="qh-type-tag font-black whitespace-nowrap">{statusText}</span>
        ) : (
          <>
            <span className="qh-type-tag leading-none font-black">{actionLabel}</span>
            <span className="qh-type-tag mt-0.5 inline-flex items-center justify-center gap-0.5 leading-none font-black tabular-nums">
              <GoldCoinIcon className="h-3.5 w-3.5" />
              <span>{cost}</span>
            </span>
          </>
        )}
      </span>
      {/* Standee wooden stem & base flush on the shelf */}
      <span aria-hidden="true" className="h-1 w-2 border-x border-[#4A3525] bg-[#8C5E35]" />
      <span aria-hidden="true" className="h-1 w-7 rounded-t-sm border border-b-0 border-[#4A3525] bg-[#8C5E35]" />
    </button>
  );
}

function JokerStickerIcon({ def, className = 'h-12 w-12 lg:h-14 lg:w-14' }: { def: JokerDefinition; className?: string }) {
  const [imgError, setImgError] = useState(false);
  const asset = getAssetEntry(def.assetKey);
  if (shouldRenderRealAsset(asset) && !imgError) {
    return (
      <img
        src={asset.path}
        alt={def.name}
        draggable={false}
        onError={() => setImgError(true)}
        className={`pointer-events-none select-none object-contain object-bottom ${className}`}
      />
    );
  }
  if (def.overdraftLimit) {
    return (
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
        <rect x="6" y="5" width="20" height="22" rx="3" fill="#FFF3C4" stroke="#4A3525" strokeWidth="2.2" />
        <path d="M11 11h10M11 16h10M11 21h6" stroke="#B83A2A" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="23" cy="22" r="4" fill="#F4B942" stroke="#4A3525" strokeWidth="1.8" />
      </svg>
    );
  }
  if (def.effectType === 'add_chips') {
    return (
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
        <path d="M12 8h8l1 3H11l1-3Z" fill="#F4B942" stroke="#4A3525" strokeWidth="2" />
        <ellipse cx="16" cy="18" rx="8" ry="7" fill="#E85D4A" stroke="#4A3525" strokeWidth="2" />
        <path d="M8 16L4 13v4l4 2" fill="#E85D4A" stroke="#4A3525" strokeWidth="2" strokeLinejoin="round" />
        <path d="M24 14c3 0 4 2 4 4s-1 4-4 4" stroke="#4A3525" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (def.effectType === 'add_mult') {
    return (
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
        <circle cx="16" cy="17" r="9" fill="#F4B942" stroke="#4A3525" strokeWidth="2.2" />
        <path d="M10 15h12" stroke="#4A3525" strokeWidth="2" />
        <circle cx="16" cy="20" r="2" fill="#4A3525" />
        <path d="M16 5v3" stroke="#4A3525" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <path d="M7 10h18l-2 10a7 7 0 0 1-14 0L7 10Z" fill="#A8D8EA" stroke="#4A3525" strokeWidth="2" strokeLinejoin="round" />
      <path d="M12 25h8M16 20v5" stroke="#4A3525" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function ShopkeeperCatSvg() {
  return (
    <AssetIcon
      assetKey="npc_shopkeeper_cat"
      alt="靈貓掌櫃"
      className="h-[94px] w-[84px] object-contain lg:h-[104px] lg:w-[94px]"
      fallback={
        <svg width="84" height="94" viewBox="0 0 80 88" fill="none" aria-label="靈貓掌櫃紙板立牌" className="lg:h-[104px] lg:w-[94px]">
          <path
            d="M18 22 L14 8 L28 16 C35 13 45 13 52 16 L66 8 L62 22 C67 28 69 36 66 44 C70 52 68 68 62 76 L18 76 C12 68 10 52 14 44 C11 36 13 28 18 22 Z"
            fill="#FFF8EE"
            stroke="#FFF8EE"
            strokeWidth="6"
            strokeLinejoin="round"
          />
          <path d="M20 24 L17 11 L30 18 Z" fill="#F7EFE2" stroke="#4A3525" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M60 24 L63 11 L50 18 Z" fill="#F7EFE2" stroke="#4A3525" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M21 21 L19.5 14.5 L26 18 Z" fill="#F7A072" />
          <path d="M59 21 L60.5 14.5 L54 18 Z" fill="#F7A072" />
          <ellipse cx="40" cy="31" rx="21" ry="16" fill="#FFF8EE" stroke="#4A3525" strokeWidth="2.5" />
          <path d="M25 20 C31 15 39 15 44 18 C39 23 30 24 25 20 Z" fill="#F7A072" stroke="#4A3525" strokeWidth="1.8" />
          <circle cx="40" cy="21" r="4" fill="#F4B942" stroke="#4A3525" strokeWidth="1.8" />
          <circle cx="32" cy="32" r="2.3" fill="#4A3525" />
          <circle cx="48" cy="32" r="2.3" fill="#4A3525" />
          <ellipse cx="26" cy="36" rx="3" ry="1.8" fill="#F7A072" opacity="0.75" />
          <ellipse cx="54" cy="36" rx="3" ry="1.8" fill="#F7A072" opacity="0.75" />
          <path d="M36 36 Q40 39.5 44 36" stroke="#4A3525" strokeWidth="2" strokeLinecap="round" />
          <path d="M22 46 C22 43 58 43 58 46 L62 74 L18 74 Z" fill="#E85D4A" stroke="#4A3525" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="27" y="51" width="26" height="23" rx="3" fill="#FFF3C4" stroke="#4A3525" strokeWidth="2" />
          <circle cx="24" cy="57" r="5" fill="#FFF8EE" stroke="#4A3525" strokeWidth="2.2" />
          <circle cx="56" cy="57" r="5" fill="#FFF8EE" stroke="#4A3525" strokeWidth="2.2" />
          <rect x="14" y="74" width="52" height="7" rx="3.5" fill="#C89B6E" stroke="#4A3525" strokeWidth="2.2" />
        </svg>
      }
    />
  );
}

export function ShopModal() {
  const phase = useGameStore((s) => s.phase);
  const day = useGameStore((s) => s.day);
  const shopGold = useGameStore((s) => s.shopGold);
  const jokers = useGameStore((s) => s.jokers);
  const maxJokerSlots = useGameStore((s) => s.maxJokerSlots);
  const pendingBoosters = useGameStore((s) => s.pendingBoosters);
  const shopOfferings = useGameStore((s) => s.shopOfferings);
  const shopRerollCount = useGameStore((s) => s.shopRerollCount);
  const recipeLevels = useGameStore((s) => s.recipeLevels);
  const buyShopJoker = useGameStore((s) => s.buyShopJoker);
  const sellJoker = useGameStore((s) => s.sellJoker);
  const upgradeRecipe = useGameStore((s) => s.upgradeRecipe);
  const buyShopBooster = useGameStore((s) => s.buyShopBooster);
  const unlockFifthJokerSlot = useGameStore((s) => s.unlockFifthJokerSlot);
  const rerollShop = useGameStore((s) => s.rerollShop);
  const proceedToNextDay = useGameStore((s) => s.proceedToNextDay);

  const [bgError, setBgError] = useState(false);
  const [selected, setSelected] = useState<ShopSelection>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [shopSpeech, setShopSpeech] = useState<string>('');

  // Keep default selection valid whenever shop opens or offerings change
  useEffect(() => {
    if (phase !== 'SHOP_PHASE') return;
    setShopSpeech(`「Day ${day} 辛苦啦！法寶裝上去後每次交單都會自動加分，直接點卡片按鈕就能買喔！」`);
    if (shopOfferings.length > 0) {
      setSelected({ kind: 'joker', jokerId: shopOfferings[0] });
    } else {
      setSelected({ kind: 'recipe', line: 'tea' });
    }
  }, [phase, day]);

  useEffect(() => {
    if (selected?.kind === 'joker' && !shopOfferings.includes(selected.jokerId)) {
      if (shopOfferings.length > 0) {
        setSelected({ kind: 'joker', jokerId: shopOfferings[0] });
      } else {
        setSelected({ kind: 'recipe', line: 'tea' });
      }
    }
  }, [shopOfferings, selected]);

  const inspectorInfo = useMemo(() => {
    if (!selected) {
      return {
        title: '尚未選擇商品',
        subtitle: '點擊貨架上的法寶、食譜或已裝備槽位即可查看詳情。',
        ctaLabel: '請先點選項目',
        disabled: true,
        isSell: false,
      };
    }

    if (selected.kind === 'joker') {
      const def = JOKERS_BY_ID[selected.jokerId];
      if (!def) {
        return { title: '法寶', subtitle: '', ctaLabel: '不可購買', disabled: true, isSell: false };
      }
      const slotsFull = jokers.length >= maxJokerSlots;
      const lackGold = shopGold < def.costGold;
      const rarityLabel = def.rarity === 'rare' ? '★稀有' : '普通';
      return {
        title: `[${rarityLabel}] ${def.name}（${def.costGold} 金）`,
        subtitle: def.description,
        ctaLabel: slotsFull ? '裝備欄已滿' : lackGold ? '零用錢不足' : '購買裝備',
        disabled: slotsFull || lackGold,
        isSell: false,
      };
    }

    if (selected.kind === 'recipe') {
      const isTea = selected.line === 'tea';
      const lv = recipeLevels[selected.line] ?? 1;
      const cost = getRecipeUpgradeCost(selected.line, lv);
      const bonus = getRecipeCumulativeBonus(selected.line, lv);
      const lackGold = shopGold < cost;
      return {
        title: `${isTea ? '靈茶食譜' : '煉丹食譜'} Lv.${lv}（升級 ${cost} 金）`,
        subtitle: `目前累計：基礎 +${bonus.scorePct}%、倍率 +${bonus.multBonus}；升級後再 +${bonus.nextScorePctDelta}% 靈石、+${bonus.nextMultDelta} 倍率。`,
        ctaLabel: lackGold ? '零用錢不足' : `升級食譜 (${cost}金)`,
        disabled: lackGold,
        isSell: false,
      };
    }

    if (selected.kind === 'booster') {
      const def = SHOP_BOOSTERS_BY_ID[selected.boosterId];
      const owned = pendingBoosters.includes(selected.boosterId);
      const lackGold = shopGold < def.costGold;
      return {
        title: `${def.name}（${def.costGold} 金）`,
        subtitle: def.description,
        ctaLabel: owned ? '明日已備妥 ✓' : lackGold ? '零用錢不足' : '購買補給',
        disabled: owned || lackGold,
        isSell: false,
      };
    }

    if (selected.kind === 'slot_unlock') {
      const unlocked = maxJokerSlots >= MAX_JOKER_SLOTS_CAP;
      const lackGold = shopGold < SLOT_UNLOCK_COST;
      return {
        title: `擴充卡槽券（${SLOT_UNLOCK_COST} 金）`,
        subtitle: '立即解鎖第 5 個鎮店法寶裝備槽位，容納更多被動加成組合。',
        ctaLabel: unlocked ? '第 5 槽已解鎖' : lackGold ? '零用錢不足' : '解鎖第 5 槽',
        disabled: unlocked || lackGold,
        isSell: false,
      };
    }

    // equipped
    const jId = jokers[selected.slotIndex];
    const def = jId ? JOKERS_BY_ID[jId] : null;
    if (!def) {
      return { title: '空位', subtitle: '點擊貨架法寶即可購入裝備。', ctaLabel: '請先點選項目', disabled: true, isSell: false };
    }
    const refund = Math.floor(def.costGold * 0.5);
    return {
      title: `${def.name}（已裝備）`,
      subtitle: def.description,
      ctaLabel: `半價出售 +${refund}金`,
      disabled: false,
      isSell: true,
    };
  }, [selected, jokers, maxJokerSlots, shopGold, recipeLevels, pendingBoosters]);

  if (phase !== 'SHOP_PHASE') return null;

  const rerollCost = 2 + shopRerollCount;
  const nightMarketMeta = getAssetEntry('diorama_night_market_bg');
  const showNightMarketBg = shouldRenderRealAsset(nightMarketMeta) && !bgError;
  const nextDay = day + 1;
  const teaLv = recipeLevels.tea ?? 1;
  const alchemyLv = recipeLevels.alchemy ?? 1;
  const teaCost = getRecipeUpgradeCost('tea', teaLv);
  const alchemyCost = getRecipeUpgradeCost('alchemy', alchemyLv);
  const teaBonus = getRecipeCumulativeBonus('tea', teaLv);
  const alchemyBonus = getRecipeCumulativeBonus('alchemy', alchemyLv);
  const insuranceDef = SHOP_BOOSTERS_BY_ID.booster_step_insurance;
  const teaBrickDef = SHOP_BOOSTERS_BY_ID.booster_tea_brick;
  const insuranceOwned = pendingBoosters.includes('booster_step_insurance');
  const teaBrickOwned = pendingBoosters.includes('booster_tea_brick');

  const handleConfirmAction = () => {
    if (!selected || inspectorInfo.disabled) return;
    if (selected.kind === 'joker') {
      const def = JOKERS_BY_ID[selected.jokerId];
      audioManager.playSfx('sfx_joker_trigger');
      buyShopJoker(selected.jokerId);
      setShopSpeech(`「好眼光！『${def?.name ?? '法寶'}』就交給你保管啦！」`);
    } else if (selected.kind === 'recipe') {
      audioManager.playSfx('sfx_ui_click');
      upgradeRecipe(selected.line);
      setShopSpeech(`「食譜精進成功，明天客人一定大排長龍！」`);
    } else if (selected.kind === 'booster') {
      const def = SHOP_BOOSTERS_BY_ID[selected.boosterId];
      audioManager.playSfx('sfx_ui_click');
      buyShopBooster(selected.boosterId);
      setShopSpeech(`「${def.name}幫你打包好了，明天開門立刻生效！」`);
    } else if (selected.kind === 'slot_unlock') {
      audioManager.playSfx('sfx_joker_trigger');
      unlockFifthJokerSlot();
      setShopSpeech('「木架擴建完成！現在可以掛滿 5 件鎮店法寶囉！」');
      setSelected({ kind: 'booster', boosterId: 'booster_tea_brick' });
    } else if (selected.kind === 'equipped') {
      const jId = jokers[selected.slotIndex];
      const def = jId ? JOKERS_BY_ID[jId] : null;
      audioManager.playSfx('sfx_coin_cascade');
      sellJoker(selected.slotIndex);
      setShopSpeech(`「回收『${def?.name ?? '法寶'}』！零用錢拿好！」`);
      setSelected(shopOfferings[0] ? { kind: 'joker', jokerId: shopOfferings[0] } : null);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#4A3525]/65 p-2 lg:p-4">
      <main
        role="dialog"
        aria-modal="true"
        aria-labelledby="night-market-title"
        className="qh-wood-plank qh-cabinet-shadow relative flex h-full max-h-[100dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-2xl border-3 border-[#4A3525] p-2 lg:h-[min(768px,92dvh)] lg:max-w-[1248px] lg:rounded-3xl lg:p-3 xl:h-[min(940px,92dvh)] xl:max-w-[1480px] 2xl:h-[min(1120px,90dvh)] 2xl:max-w-[1680px]"
      >
        {/* 夜市攤位紅白條紋棚頂 */}
        <div
          aria-hidden="true"
          className="mb-1.5 h-3 w-full shrink-0 rounded-t-lg border-2 border-[#4A3525] bg-[repeating-linear-gradient(90deg,#E85D4A_0px,#E85D4A_18px,#FFF8EE_18px,#FFF8EE_36px)] shadow-[0_2px_0_#4A3525]"
        />

        <div className="qh-craft-paper flex min-h-0 flex-1 flex-col gap-2 overflow-hidden rounded-xl border-2 border-[#4A3525] p-2 lg:gap-3 lg:p-3">
          {/* 1. TOP HEADER BAR */}
          <header className="qh-sticker-shadow-sm flex shrink-0 flex-col gap-1.5 rounded-xl border-2 border-[#4A3525] bg-[#FFF8EE] px-2.5 py-1.5 lg:flex-row lg:items-center lg:justify-between lg:px-3 lg:py-2">
            <div className="flex items-center justify-between gap-2">
              <div className="qh-sticker-shadow-sm flex items-center gap-1.5 rounded-lg border-2 border-[#4A3525] bg-[#C89B6E] px-2 py-1 lg:-rotate-[0.4deg] lg:gap-2 lg:px-3">
                <span aria-hidden="true" className="hidden h-2 w-2 rounded-full border border-[#4A3525] bg-[#FFF8EE] lg:block" />
                <span className="qh-tag qh-type-tag rounded-full border border-[#4A3525] bg-[#F4B942] text-[#4A3525] lg:border-2">
                  Day {day} 結算
                </span>
                <h1 id="night-market-title" className="text-sm font-black text-[#4A3525] lg:text-xl">
                  夜市法寶雜貨舖
                </h1>
                <span aria-hidden="true" className="hidden h-2 w-2 rounded-full border border-[#4A3525] bg-[#FFF8EE] lg:block" />
              </div>

              {/* Mobile Gold Pill */}
              <div className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3525] bg-[#FFF3C4] px-2.5 py-1 text-xs font-black text-[#4A3525] lg:hidden">
                <GoldCoinIcon className="h-3.5 w-3.5" />
                <span>零用錢</span>
                <span className="font-mono font-bold tabular-nums">{shopGold}</span>
              </div>
            </div>

            {/* Action Controls (Reroll moved beside 鎮店法寶架 signboard) */}
            <div className="flex items-center justify-end gap-1.5 lg:gap-2">
              {/* Desktop Gold Pill */}
              <div className="qh-sticker-shadow-sm hidden items-center gap-1.5 rounded-full border-2 border-[#4A3525] bg-[#FFF3C4] px-3 py-1.5 text-xs font-black text-[#4A3525] lg:inline-flex">
                <GoldCoinIcon className="h-4 w-4" />
                <span>零用錢</span>
                <span className="font-mono text-base font-bold tabular-nums">{shopGold}</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  audioManager.playSfx('sfx_store_chime');
                  proceedToNextDay();
                }}
                className="qh-btn-3d qh-btn-vermilion inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-lg px-3 py-1.5 text-xs font-black lg:w-auto lg:px-4"
              >
                {nextDay > 7 ? `前往無盡 Day ${nextDay} →` : `前往 Day ${nextDay} →`}
              </button>
            </div>
          </header>

          {/* 2. TWO-COLUMN BODY */}
          <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-4 lg:overflow-hidden">
            {/* LEFT COLUMN: 2.5D Shopkeeper Vignette + Equipped Pegboard */}
            <section className="qh-sticker-shadow-sm flex flex-col gap-2 rounded-xl border-2 border-[#4A3525] bg-[#F7EFE2] p-2 lg:min-h-0">
              {/* 2.5D Papercraft Shopkeeper Vignette */}
              <div className="qh-sticker-shadow-sm relative h-24 shrink-0 overflow-hidden rounded-lg border-2 border-[#4A3525] bg-[#8C5E35] lg:h-auto lg:aspect-video">
                {showNightMarketBg && (
                  <img
                    src={nightMarketMeta.path}
                    alt="夜市法寶雜貨舖紙藝立體場景"
                    onError={() => setBgError(true)}
                    className="h-full w-full object-cover object-center"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#4A3525]/45 to-transparent"
                />

                {/* Speech Bubble */}
                <div className="absolute top-1.5 left-2 right-28 flex justify-start lg:top-2.5 lg:right-3 lg:left-3 lg:justify-center">
                  <div className="qh-sticker-shadow-sm relative max-w-full rounded-md border-2 border-[#4A3525] bg-[#FFF8EE] px-2 py-1 lg:-rotate-[0.5deg] lg:max-w-[92%] lg:px-3">
                    <span
                      aria-hidden="true"
                      className="qh-washi-tape pointer-events-none absolute -top-2 left-6 hidden h-2 w-8 -rotate-3 rounded-sm lg:block"
                    />
                    <p className="qh-type-tag font-bold leading-snug text-[#4A3525] lg:text-center">
                      {shopSpeech}
                    </p>
                  </div>
                </div>

                {/* Chibi Standee: 靈貓掌櫃 (1.3x enlarged & shifted left) */}
                <div className="absolute right-5 bottom-1.5 flex flex-col items-center drop-shadow-[0_3px_0_rgba(74,53,37,0.55)] lg:right-10 lg:bottom-3">
                  <ShopkeeperCatSvg />
                  <span className="qh-tag qh-type-tag -mt-2 rounded-full border-2 border-[#4A3525] bg-[#F4B942] text-[#4A3525]">
                    靈貓掌櫃
                  </span>
                </div>

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 flex h-3 items-center justify-center border-t-2 border-[#4A3525] bg-[#C89B6E] lg:h-4"
                >
                  <span className="h-1 w-24 rounded-full bg-[#8C5E35]/40" />
                </div>
              </div>

              {/* Equipped Joker Wooden Pegboard */}
              <div className="qh-sticker-shadow-sm flex flex-col gap-1.5 rounded-lg border-2 border-[#4A3525] bg-[#C89B6E] p-2 lg:min-h-0 lg:flex-1 lg:justify-between">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <h2 className="rounded-sm border border-[#4A3525] bg-[#FFF3C4] px-2 py-0.5 text-xs font-black text-[#4A3525] lg:text-sm">
                    目前裝備欄 ({jokers.length} / {maxJokerSlots})
                  </h2>
                  <span className="qh-type-tag font-bold text-[#4A3525]">
                    點擊可查看或半價出售
                  </span>
                </div>

                {/* Desktop Stacked Equipped Rows */}
                <div className="hidden flex-col gap-1.5 overflow-y-auto lg:flex">
                  {jokers.length === 0 ? (
                    <div className="rounded-lg border-2 border-dashed border-[#4A3525]/45 bg-[#F7EFE2]/80 px-3 py-4 text-center text-xs font-bold text-[#8C5E35]">
                      尚未裝備法寶，點選右側貨架即可購入！
                    </div>
                  ) : (
                    jokers.map((jId, idx) => {
                      const def = JOKERS_BY_ID[jId];
                      if (!def) return null;
                      const isSel = selected?.kind === 'equipped' && selected.slotIndex === idx;
                      return (
                        <button
                          key={`${jId}-${idx}`}
                          type="button"
                          onClick={() => {
                            audioManager.playSfx('sfx_ui_click');
                            setSelected({ kind: 'equipped', slotIndex: idx });
                          }}
                          className={`qh-sticker-shadow-sm qh-sticker-press flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border-2 border-[#4A3525] px-2.5 py-1.5 text-left transition-colors ${
                            isSel
                              ? 'bg-[#FFF4D6] ring-2 ring-[#D99B26]'
                              : 'bg-[#FFF8EE] hover:bg-[#FFF3C4]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`qh-type-tag flex h-7 min-w-[3.25rem] shrink-0 items-center justify-center whitespace-nowrap rounded-md border-2 border-[#4A3525] px-1.5 font-black tabular-nums ${getEffectBadgeColor(def)}`}
                            >
                              {formatJokerEffectBadge(def)}
                            </span>
                            <span className="truncate text-xs font-black text-[#4A3525]">
                              {def.name}
                            </span>
                          </div>
                          <span className="qh-tag qh-type-tag shrink-0 rounded-full border border-[#4A3525] bg-[#F7EFE2] font-bold text-[#8C5E35]">
                            賣+{Math.floor(def.costGold * 0.5)}金
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Mobile Compact 3-col Equipped Grid */}
                <div className="grid grid-cols-3 gap-1 lg:hidden">
                  {jokers.map((jId, idx) => {
                    const def = JOKERS_BY_ID[jId];
                    if (!def) return null;
                    const isSel = selected?.kind === 'equipped' && selected.slotIndex === idx;
                    return (
                      <button
                        key={`${jId}-${idx}`}
                        type="button"
                        onClick={() => {
                          audioManager.playSfx('sfx_ui_click');
                          setSelected({ kind: 'equipped', slotIndex: idx });
                        }}
                        className={`qh-sticker-press min-h-[44px] cursor-pointer rounded-md border-2 border-[#4A3525] p-1 text-center ${
                          isSel ? 'bg-[#FFF4D6] ring-2 ring-[#D99B26]' : 'bg-[#FFF8EE]'
                        }`}
                      >
                        <span className="qh-type-tag block font-bold tabular-nums text-[#B83A2A]">
                          {formatJokerEffectBadge(def)}
                        </span>
                        <span className="qh-type-tag block truncate text-[#4A3525]">
                          {def.name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Remaining Empty & Locked Slots */}
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  {Array.from({ length: Math.max(0, maxJokerSlots - jokers.length) }).map((_, idx) => {
                    const slotNum = jokers.length + idx + 1;
                    return (
                      <div
                        key={`open-${slotNum}`}
                        className="qh-type-tag flex items-center justify-center rounded-md border-2 border-dashed border-[#4A3525]/50 bg-[#F7EFE2] px-2 py-1.5 font-bold text-[#8C5E35]"
                      >
                        空位 #{slotNum}（可裝備）
                      </div>
                    );
                  })}
                  {maxJokerSlots < MAX_JOKER_SLOTS_CAP && (
                    <button
                      type="button"
                      onClick={() => {
                        audioManager.playSfx('sfx_ui_click');
                        setSelected({ kind: 'slot_unlock' });
                      }}
                      className="qh-type-tag flex cursor-pointer items-center justify-center gap-1 rounded-md border-2 border-dashed border-[#4A3525]/55 bg-[#E8D5BE] px-2 py-1.5 font-bold text-[#4A3525] hover:bg-[#FFF3C4]"
                    >
                      <AssetIcon assetKey="ui_lock" className="h-4 w-4 shrink-0 object-contain" />
                      <span>空位 #5（未解鎖）</span>
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* RIGHT COLUMN: Multi-Tier Papercraft Wooden Shop Shelves */}
            <section className="qh-sticker-shadow flex flex-col justify-between gap-2 rounded-xl border-2 border-[#4A3525] bg-[#E8D5BE] p-2 lg:min-h-0 lg:gap-2.5 lg:p-3">
              {/* 1. Top Shelf: 鎮店法寶架 */}
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-2">
                    <div className="qh-sticker-shadow-sm inline-flex items-center gap-1.5 rounded-md border-2 border-[#4A3525] bg-[#8C5E35] px-2.5 py-1 text-[#FFF8EE] lg:-rotate-[0.4deg]">
                      <span className="text-xs">✨</span>
                      <h2 className="text-xs font-black lg:text-sm">鎮店法寶架</h2>
                    </div>
                    <button
                      type="button"
                      disabled={shopGold < rerollCost}
                      onClick={() => {
                        audioManager.playSfx('sfx_ui_click');
                        rerollShop();
                        setShopSpeech('「剛拆封的新貨！快看看有沒有合適的！」');
                      }}
                      className="qh-btn-3d inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#A8D8EA] pr-1.5 pl-3 py-1 text-xs font-black text-[#4A3525] hover:bg-[#FFF3C4] disabled:cursor-not-allowed disabled:opacity-45 lg:min-h-[40px]"
                    >
                      <AssetIcon
                        assetKey="ui_shop_reroll"
                        className="h-4 w-4 shrink-0 object-contain"
                        fallback={
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M4 12a8 8 0 0 1 13.66-5.66L20 8.5" stroke="#4A3525" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M20 4v4.5h-4.5" stroke="#4A3525" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M20 12a8 8 0 0 1-13.66 5.66L4 15.5" stroke="#4A3525" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M4 20v-4.5h4.5" stroke="#4A3525" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        }
                      />
                      <span>刷新貨架</span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#4A3525] bg-[#FFF3C4] px-2 py-0.5 font-mono text-xs font-bold leading-none text-[#4A3525] tabular-nums">
                        <GoldCoinIcon className="h-3.5 w-3.5" />
                        <span>{rerollCost}</span>
                      </span>
                    </button>
                  </div>
                  <span className="qh-tag qh-type-tag hidden rounded-full border-2 border-[#4A3525] bg-[#FFF8EE] font-bold text-[#4A3525] xl:inline-flex">
                    點卡片選購 · 每次交單自動觸發
                  </span>
                </div>

                <div className="relative pt-1">
                  {shopOfferings.length === 0 ? (
                    <div className="relative z-10 rounded-lg border-2 border-dashed border-[#4A3525]/50 bg-[#F7EFE2] py-6 text-center text-xs font-bold text-[#8C5E35]">
                      本輪法寶已售罄，可點擊上方「刷新貨架」進新貨！
                    </div>
                  ) : (
                    <div className="relative z-10 grid grid-cols-3 gap-1.5 px-0.5 lg:gap-3 lg:px-1">
                      {shopOfferings.map((jId, idx) => {
                        const def = JOKERS_BY_ID[jId];
                        if (!def) return null;
                        const isSel = selected?.kind === 'joker' && selected.jokerId === jId;
                        const isHovered = hoveredKey === `joker-${jId}`;
                        const isRare = def.rarity === 'rare';
                        const tiltClass =
                          idx === 0
                            ? 'lg:-rotate-[0.4deg]'
                            : idx === 1
                              ? 'lg:rotate-[0.3deg]'
                              : 'lg:-rotate-[0.3deg]';

                        const slotsFull = jokers.length >= maxJokerSlots;
                        const lackGold = shopGold < def.costGold;
                        const canBuyNow = !slotsFull && !lackGold;
                        const buyJokerNow = () => {
                          if (!canBuyNow) return;
                          audioManager.playSfx('sfx_joker_trigger');
                          buyShopJoker(jId);
                          setShopSpeech(`「好眼光！『${def.name}』已裝備，交單時會自動生效！」`);
                        };

                        return (
                          <div
                            key={jId}
                            role="button"
                            tabIndex={0}
                            onMouseEnter={() => setHoveredKey(`joker-${jId}`)}
                            onMouseLeave={() => setHoveredKey((prev) => (prev === `joker-${jId}` ? null : prev))}
                            onClick={() => {
                              if (isSel && canBuyNow) {
                                buyJokerNow();
                                return;
                              }
                              audioManager.playSfx('sfx_ui_click');
                              setSelected({ kind: 'joker', jokerId: jId });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                if (isSel && canBuyNow) buyJokerNow();
                                else setSelected({ kind: 'joker', jokerId: jId });
                              }
                            }}
                            className={`group relative flex cursor-pointer flex-col items-center justify-between text-center ${tiltClass}`}
                          >
                            {/* Top Hanging Info Plaque */}
                            <div
                              className={`qh-sticker-shadow-sm relative flex w-full flex-col items-center gap-0.5 rounded-lg border-2 border-[#4A3525] p-1.5 transition-colors lg:p-2 ${
                                isSel
                                  ? 'bg-[#FFF4D6] ring-2 ring-[#D99B26]'
                                  : isRare
                                    ? 'bg-[#FDF1D2] shadow-[inset_0_0_0_2px_#E6B85C] hover:bg-[#FFF4D6]'
                                    : 'bg-[#FFF8EE] hover:bg-[#FFF4D6]'
                              }`}
                            >
                              <div className="flex w-full flex-wrap items-center justify-center gap-1">
                                <span
                                  className={`qh-tag qh-type-tag rounded-full border px-1.5 font-black ${
                                    isRare
                                      ? 'border-[#4A3525] bg-[#F4B942] text-[#4A3525]'
                                      : 'border-[#4A3525]/60 bg-[#EFE3D0] text-[#6B4F35]'
                                  }`}
                                >
                                  {isRare ? '★ 稀有' : '普通'}
                                </span>
                                <span
                                  className={`qh-tag qh-type-tag hidden rounded-full border lg:inline-flex ${getCategoryTagColor()}`}
                                >
                                  {def.categoryTag ?? '鎮店法寶'}
                                </span>
                              </div>
                              <h3 className="w-full truncate text-xs font-black text-[#4A3525] lg:text-sm">
                                {def.name}
                              </h3>
                              <p className="qh-type-tag font-bold text-[#8C5E35]">
                                {getJokerEffectShort(def)}
                              </p>
                            </div>

                            {/* Standee Price Tag (Left) + Grounded Object Sitting on Shelf (Right) */}
                            <div className="relative z-10 flex w-full items-end justify-center gap-1.5 pt-2 lg:gap-2.5 lg:pt-2.5">
                              <ShelfPriceStandee
                                actionLabel="買"
                                cost={def.costGold}
                                disabled={!canBuyNow}
                                statusText={slotsFull ? '欄滿' : undefined}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  buyJokerNow();
                                }}
                              />
                              <div className="relative flex flex-col items-center justify-end">
                                <div className="relative z-10 -mb-2 flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-1.5 lg:-mb-2.5">
                                  <JokerStickerIcon def={def} className="h-11 w-11 lg:h-16 lg:w-16 xl:h-[72px] xl:w-[72px]" />
                                </div>
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none relative z-0 h-2 w-12 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(74,53,37,0.38)_0%,rgba(74,53,37,0.12)_55%,transparent_75%)] transition-all duration-150 group-hover:scale-75 group-hover:opacity-50 lg:w-14"
                                />
                              </div>
                            </div>

                            {/* Close-proximity floating tooltip BELOW shelf plank (never covers icon) */}
                            {isHovered && (
                              <div className="pointer-events-none absolute top-full left-1/2 z-30 mt-2 hidden w-56 -translate-x-1/2 rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7] px-3 py-2 text-left text-xs font-medium leading-snug text-[#4A3525] shadow-[0_4px_0_#4A3525] lg:block lg:text-sm">
                                <p className="font-black text-[#4A3525]">{def.name}</p>
                                <p className="mt-0.5 text-[#6B4F35]">{def.description}</p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <div
                    aria-hidden="true"
                    className="qh-wood-plank relative z-0 -mt-1 h-4 rounded-md border-2 border-[#4A3525] lg:-mt-1.5 lg:h-4.5"
                  />
                </div>
              </div>

              {/* 2. Middle Shelf: 秘傳食譜與茶料補給 */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="qh-sticker-shadow-sm inline-flex items-center gap-1.5 rounded-md border-2 border-[#4A3525] bg-[#8C5E35] px-2.5 py-1 text-[#FFF8EE] lg:rotate-[0.3deg]">
                    <span className="text-xs">
                      <AssetIcon assetKey="ui_recipe_scroll" className="h-4 w-4 object-contain" />
                    </span>
                    <h2 className="text-xs font-black lg:text-sm">秘傳食譜與茶料補給</h2>
                  </div>
                  <span className="qh-tag qh-type-tag rounded-full border-2 border-[#4A3525] bg-[#FFF8EE] font-bold text-[#4A3525]">
                    永久升級 / 明日戰術補給
                  </span>
                </div>

                <div className="relative pt-1">
                  <div className="relative z-10 grid grid-cols-2 gap-1.5 px-0.5 lg:grid-cols-4 lg:gap-2.5 lg:px-1">
                    {/* Recipe: Tea */}
                    <div
                      role="button"
                      tabIndex={0}
                      onMouseEnter={() => setHoveredKey('recipe-tea')}
                      onMouseLeave={() => setHoveredKey((prev) => (prev === 'recipe-tea' ? null : prev))}
                      onClick={() => {
                        if (shopGold >= teaCost) {
                          audioManager.playSfx('sfx_ui_click');
                          upgradeRecipe('tea');
                          setShopSpeech(`「靈茶食譜升至 Lv.${teaLv + 1}！基礎靈石穩步提升！」`);
                        } else {
                          audioManager.playSfx('sfx_ui_click');
                        }
                        setSelected({ kind: 'recipe', line: 'tea' });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelected({ kind: 'recipe', line: 'tea' });
                        }
                      }}
                      className="group relative flex cursor-pointer flex-col items-center justify-between text-center"
                    >
                      <div
                        className={`qh-sticker-shadow-sm relative flex w-full flex-col items-center gap-0.5 rounded-lg border-2 border-[#4A3525] bg-[#D8E8C8] p-1.5 transition-colors lg:p-2 ${
                          selected?.kind === 'recipe' && selected.line === 'tea'
                            ? 'ring-2 ring-[#D99B26]'
                            : 'hover:bg-[#E2EED6]'
                        }`}
                      >
                        <span className="w-full truncate text-xs font-black text-[#4A3525]">
                          靈茶食譜 Lv.{teaLv}
                        </span>
                        <span className="qh-type-tag font-bold text-[#2F6B3D]">
                          累計 +{teaBonus.scorePct}% / +{teaBonus.multBonus}倍
                        </span>
                        <span className="qh-type-tag hidden font-bold text-[#4A3525]/80 lg:block">
                          下級 +{teaBonus.nextScorePctDelta}% / +{teaBonus.nextMultDelta}倍
                        </span>

                        {hoveredKey === 'recipe-tea' && (
                          <div className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 hidden w-56 -translate-x-1/2 rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7] px-3 py-2 text-left text-xs font-medium leading-snug text-[#4A3525] shadow-[0_4px_0_#4A3525] lg:block lg:text-sm">
                            <p className="font-black">靈茶食譜 Lv.{teaLv}</p>
                            <p className="mt-0.5 text-[#6B4F35]">
                              目前累計基礎 +{teaBonus.scorePct}%、倍率 +{teaBonus.multBonus}；升級後再 +{teaBonus.nextScorePctDelta}% 靈石、+{teaBonus.nextMultDelta} 倍率。
                            </p>
                          </div>
                        )}
                      </div>
                      <div className="relative z-10 flex w-full items-end justify-center gap-1.5 pt-2 lg:gap-2">
                        <ShelfPriceStandee
                          actionLabel="升"
                          cost={teaCost}
                          disabled={shopGold < teaCost}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (shopGold >= teaCost) {
                              audioManager.playSfx('sfx_ui_click');
                              upgradeRecipe('tea');
                              setShopSpeech(`「靈茶食譜升至 Lv.${teaLv + 1}！基礎靈石穩步提升！」`);
                            } else {
                              audioManager.playSfx('sfx_ui_click');
                            }
                            setSelected({ kind: 'recipe', line: 'tea' });
                          }}
                        />
                        <div className="relative flex flex-col items-center justify-end">
                          <div className="relative z-10 -mb-1.5 transition-transform duration-150 group-hover:-translate-y-1.5 lg:-mb-2">
                            <AssetIcon
                              assetKey="ui_recipe_tea_icon"
                              className="h-10 w-10 object-contain object-bottom lg:h-13 lg:w-13"
                            />
                          </div>
                          <span
                            aria-hidden="true"
                            className="pointer-events-none relative z-0 h-2 w-10 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(74,53,37,0.38)_0%,rgba(74,53,37,0.12)_55%,transparent_75%)] transition-all duration-150 group-hover:scale-75 group-hover:opacity-50 lg:w-12"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Recipe: Alchemy */}
                    <div
                      role="button"
                      tabIndex={0}
                      onMouseEnter={() => setHoveredKey('recipe-alchemy')}
                      onMouseLeave={() => setHoveredKey((prev) => (prev === 'recipe-alchemy' ? null : prev))}
                      onClick={() => {
                        if (shopGold >= alchemyCost) {
                          audioManager.playSfx('sfx_ui_click');
                          upgradeRecipe('alchemy');
                          setShopSpeech(`「煉丹食譜升至 Lv.${alchemyLv + 1}！倍率爆發更猛了！」`);
                        } else {
                          audioManager.playSfx('sfx_ui_click');
                        }
                        setSelected({ kind: 'recipe', line: 'alchemy' });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelected({ kind: 'recipe', line: 'alchemy' });
                        }
                      }}
                      className="group relative flex cursor-pointer flex-col items-center justify-between text-center"
                    >
                      <div
                        className={`qh-sticker-shadow-sm relative flex w-full flex-col items-center gap-0.5 rounded-lg border-2 border-[#4A3525] bg-[#CFE8D5] p-1.5 transition-colors lg:p-2 ${
                          selected?.kind === 'recipe' && selected.line === 'alchemy'
                            ? 'ring-2 ring-[#D99B26]'
                            : 'hover:bg-[#DCEFE1]'
                        }`}
                      >
                        <span className="w-full truncate text-xs font-black text-[#4A3525]">
                          煉丹食譜 Lv.{alchemyLv}
                        </span>
                        <span className="qh-type-tag font-bold text-[#2F6B3D]">
                          累計 +{alchemyBonus.scorePct}% / +{alchemyBonus.multBonus}倍
                        </span>
                        <span className="qh-type-tag hidden font-bold text-[#4A3525]/80 lg:block">
                          下級 +{alchemyBonus.nextScorePctDelta}% / +{alchemyBonus.nextMultDelta}倍
                        </span>

                        {hoveredKey === 'recipe-alchemy' && (
                          <div className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 hidden w-56 -translate-x-1/2 rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7] px-3 py-2 text-left text-xs font-medium leading-snug text-[#4A3525] shadow-[0_4px_0_#4A3525] lg:block lg:text-sm">
                            <p className="font-black">煉丹食譜 Lv.{alchemyLv}</p>
                            <p className="mt-0.5 text-[#6B4F35]">
                              目前累計基礎 +{alchemyBonus.scorePct}%、倍率 +{alchemyBonus.multBonus}；升級後再 +{alchemyBonus.nextScorePctDelta}% 靈石、+{alchemyBonus.nextMultDelta} 倍率。
                            </p>
                          </div>
                        )}
                      </div>
                      <div className="relative z-10 flex w-full items-end justify-center gap-1.5 pt-2 lg:gap-2">
                        <ShelfPriceStandee
                          actionLabel="升"
                          cost={alchemyCost}
                          disabled={shopGold < alchemyCost}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (shopGold >= alchemyCost) {
                              audioManager.playSfx('sfx_ui_click');
                              upgradeRecipe('alchemy');
                              setShopSpeech(`「煉丹食譜升至 Lv.${alchemyLv + 1}！倍率爆發更猛了！」`);
                            } else {
                              audioManager.playSfx('sfx_ui_click');
                            }
                            setSelected({ kind: 'recipe', line: 'alchemy' });
                          }}
                        />
                        <div className="relative flex flex-col items-center justify-end">
                          <div className="relative z-10 -mb-1.5 transition-transform duration-150 group-hover:-translate-y-1.5 lg:-mb-2">
                            <AssetIcon
                              assetKey="ui_recipe_alchemy_icon"
                              className="h-10 w-10 object-contain object-bottom lg:h-13 lg:w-13"
                            />
                          </div>
                          <span
                            aria-hidden="true"
                            className="pointer-events-none relative z-0 h-2 w-10 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(74,53,37,0.38)_0%,rgba(74,53,37,0.12)_55%,transparent_75%)] transition-all duration-150 group-hover:scale-75 group-hover:opacity-50 lg:w-12"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Booster 1: 步數保險 */}
                    <div
                      role="button"
                      tabIndex={0}
                      onMouseEnter={() => setHoveredKey('booster-insurance')}
                      onMouseLeave={() => setHoveredKey((prev) => (prev === 'booster-insurance' ? null : prev))}
                      onClick={() => {
                        if (!insuranceOwned && shopGold >= insuranceDef.costGold) {
                          audioManager.playSfx('sfx_ui_click');
                          buyShopBooster('booster_step_insurance');
                          setShopSpeech('「步數保險買好囉！明天步數歸零未達標時會自動補 +2 步！」');
                        } else {
                          audioManager.playSfx('sfx_ui_click');
                        }
                        setSelected({ kind: 'booster', boosterId: 'booster_step_insurance' });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelected({ kind: 'booster', boosterId: 'booster_step_insurance' });
                        }
                      }}
                      className="group relative flex cursor-pointer flex-col items-center justify-between text-center"
                    >
                      <div
                        className={`qh-sticker-shadow-sm relative flex w-full flex-col items-center gap-0.5 rounded-lg border-2 border-[#4A3525] bg-[#FFF8EE] p-1.5 transition-colors lg:p-2 ${
                          selected?.kind === 'booster' && selected.boosterId === 'booster_step_insurance'
                            ? 'bg-[#FFF4D6] ring-2 ring-[#D99B26]'
                            : 'hover:bg-[#FFF4D6]'
                        }`}
                      >
                        <span className="w-full truncate text-xs font-black text-[#4A3525]">
                          {insuranceDef.name}
                        </span>
                        <span className="qh-type-tag font-bold text-[#8C5E35]">
                          {insuranceOwned ? '明日已投保 ✓' : insuranceDef.shortEffect}
                        </span>
                        <span className="qh-type-tag hidden font-bold text-[#4A3525]/75 lg:block">
                          明日戰術保險
                        </span>

                        {hoveredKey === 'booster-insurance' && (
                          <div className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 hidden w-56 -translate-x-1/2 rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7] px-3 py-2 text-left text-xs font-medium leading-snug text-[#4A3525] shadow-[0_4px_0_#4A3525] lg:block lg:text-sm">
                            <p className="font-black">{insuranceDef.name}</p>
                            <p className="mt-0.5 text-[#6B4F35]">{insuranceDef.description}</p>
                          </div>
                        )}
                      </div>
                      <div className="relative z-10 flex w-full items-end justify-center gap-1.5 pt-2 lg:gap-2">
                        <ShelfPriceStandee
                          actionLabel="買"
                          cost={insuranceDef.costGold}
                          disabled={insuranceOwned || shopGold < insuranceDef.costGold}
                          isOwned={insuranceOwned}
                          statusText={insuranceOwned ? '已購' : undefined}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!insuranceOwned && shopGold >= insuranceDef.costGold) {
                              audioManager.playSfx('sfx_ui_click');
                              buyShopBooster('booster_step_insurance');
                              setShopSpeech('「步數保險買好囉！明天步數歸零未達標時會自動補 +2 步！」');
                            } else {
                              audioManager.playSfx('sfx_ui_click');
                            }
                            setSelected({ kind: 'booster', boosterId: 'booster_step_insurance' });
                          }}
                        />
                        <div className="relative flex flex-col items-center justify-end">
                          <div className="relative z-10 -mb-1.5 transition-transform duration-150 group-hover:-translate-y-1.5 lg:-mb-2">
                            <AssetIcon
                              assetKey="booster_step_insurance"
                              className="h-10 w-10 object-contain object-bottom lg:h-13 lg:w-13"
                            />
                          </div>
                          <span
                            aria-hidden="true"
                            className="pointer-events-none relative z-0 h-2 w-10 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(74,53,37,0.38)_0%,rgba(74,53,37,0.12)_55%,transparent_75%)] transition-all duration-150 group-hover:scale-75 group-hover:opacity-50 lg:w-12"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Slot 4: 擴充卡槽券 (before unlock) OR 濃縮茶磚 (after unlock) */}
                    {maxJokerSlots < MAX_JOKER_SLOTS_CAP ? (
                      <div
                        role="button"
                        tabIndex={0}
                        onMouseEnter={() => setHoveredKey('slot-unlock')}
                        onMouseLeave={() => setHoveredKey((prev) => (prev === 'slot-unlock' ? null : prev))}
                        onClick={() => {
                          if (shopGold >= SLOT_UNLOCK_COST) {
                            audioManager.playSfx('sfx_joker_trigger');
                            unlockFifthJokerSlot();
                            setShopSpeech('「木架擴建完成！現在可以掛滿 5 件鎮店法寶囉！」');
                            setSelected({ kind: 'booster', boosterId: 'booster_tea_brick' });
                          } else {
                            audioManager.playSfx('sfx_ui_click');
                            setSelected({ kind: 'slot_unlock' });
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelected({ kind: 'slot_unlock' });
                          }
                        }}
                        className="group relative flex cursor-pointer flex-col items-center justify-between text-center"
                      >
                        <div
                          className={`qh-sticker-shadow-sm relative flex w-full flex-col items-center gap-0.5 rounded-lg border-2 border-[#4A3525] bg-[#FDF1D2] p-1.5 transition-colors lg:p-2 ${
                            selected?.kind === 'slot_unlock' ? 'ring-2 ring-[#D99B26]' : 'hover:bg-[#FFF4D6]'
                          }`}
                        >
                          <span className="w-full truncate text-xs font-black text-[#4A3525]">
                            擴充卡槽券
                          </span>
                          <span className="qh-type-tag font-bold text-[#8C5E35]">
                            解鎖第 5 法寶槽
                          </span>
                          <span className="qh-type-tag hidden font-bold text-[#4A3525]/75 lg:block">
                            永久擴建木架
                          </span>

                          {hoveredKey === 'slot-unlock' && (
                            <div className="pointer-events-none absolute right-0 bottom-full z-30 mb-1.5 hidden w-56 rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7] px-3 py-2 text-left text-xs font-medium leading-snug text-[#4A3525] shadow-[0_4px_0_#4A3525] lg:block lg:text-sm">
                              <p className="font-black">擴充卡槽券</p>
                              <p className="mt-0.5 text-[#6B4F35]">
                                立即解鎖第 5 個鎮店法寶裝備槽位，容納更多被動加成組合。
                              </p>
                            </div>
                          )}
                        </div>
                        <div className="relative z-10 flex w-full items-end justify-center gap-1.5 pt-2 lg:gap-2">
                          <ShelfPriceStandee
                            actionLabel="買"
                            cost={SLOT_UNLOCK_COST}
                            disabled={shopGold < SLOT_UNLOCK_COST}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (shopGold >= SLOT_UNLOCK_COST) {
                                audioManager.playSfx('sfx_joker_trigger');
                                unlockFifthJokerSlot();
                                setShopSpeech('「木架擴建完成！現在可以掛滿 5 件鎮店法寶囉！」');
                                setSelected({ kind: 'booster', boosterId: 'booster_tea_brick' });
                              } else {
                                audioManager.playSfx('sfx_ui_click');
                                setSelected({ kind: 'slot_unlock' });
                              }
                            }}
                          />
                          <div className="relative flex flex-col items-center justify-end">
                            <div className="relative z-10 -mb-1.5 transition-transform duration-150 group-hover:-translate-y-1.5 lg:-mb-2">
                              <AssetIcon
                                assetKey="shop_slot_unlock"
                                className="h-10 w-10 object-contain object-bottom lg:h-13 lg:w-13"
                              />
                            </div>
                            <span
                              aria-hidden="true"
                              className="pointer-events-none relative z-0 h-2 w-10 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(74,53,37,0.38)_0%,rgba(74,53,37,0.12)_55%,transparent_75%)] transition-all duration-150 group-hover:scale-75 group-hover:opacity-50 lg:w-12"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        role="button"
                        tabIndex={0}
                        onMouseEnter={() => setHoveredKey('booster-tea-brick')}
                        onMouseLeave={() => setHoveredKey((prev) => (prev === 'booster-tea-brick' ? null : prev))}
                        onClick={() => {
                          if (!teaBrickOwned && shopGold >= teaBrickDef.costGold) {
                            audioManager.playSfx('sfx_ui_click');
                            buyShopBooster('booster_tea_brick');
                            setShopSpeech('「濃縮茶磚幫你打包好了，明天開門首 3 單靈石 ×1.5！」');
                          } else {
                            audioManager.playSfx('sfx_ui_click');
                          }
                          setSelected({ kind: 'booster', boosterId: 'booster_tea_brick' });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelected({ kind: 'booster', boosterId: 'booster_tea_brick' });
                          }
                        }}
                        className="group relative flex cursor-pointer flex-col items-center justify-between text-center"
                      >
                        <div
                          className={`qh-sticker-shadow-sm relative flex w-full flex-col items-center gap-0.5 rounded-lg border-2 border-[#4A3525] bg-[#FFF8EE] p-1.5 transition-colors lg:p-2 ${
                            selected?.kind === 'booster' && selected.boosterId === 'booster_tea_brick'
                              ? 'bg-[#FFF4D6] ring-2 ring-[#D99B26]'
                              : 'hover:bg-[#FFF4D6]'
                          }`}
                        >
                          <span className="w-full truncate text-xs font-black text-[#4A3525]">
                            {teaBrickDef.name}
                          </span>
                          <span className="qh-type-tag font-bold text-[#8C5E35]">
                            {teaBrickOwned ? '已備妥 ✓' : teaBrickDef.shortEffect}
                          </span>
                          <span className="qh-type-tag hidden font-bold text-[#4A3525]/75 lg:block">
                            明日戰術補給
                          </span>

                          {hoveredKey === 'booster-tea-brick' && (
                            <div className="pointer-events-none absolute right-0 bottom-full z-30 mb-1.5 hidden w-56 rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7] px-3 py-2 text-left text-xs font-medium leading-snug text-[#4A3525] shadow-[0_4px_0_#4A3525] lg:block lg:text-sm">
                              <p className="font-black">{teaBrickDef.name}</p>
                              <p className="mt-0.5 text-[#6B4F35]">{teaBrickDef.description}</p>
                            </div>
                          )}
                        </div>
                        <div className="relative z-10 flex w-full items-end justify-center gap-1.5 pt-2 lg:gap-2">
                          <ShelfPriceStandee
                            actionLabel="買"
                            cost={teaBrickDef.costGold}
                            disabled={teaBrickOwned || shopGold < teaBrickDef.costGold}
                            isOwned={teaBrickOwned}
                            statusText={teaBrickOwned ? '已購' : undefined}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!teaBrickOwned && shopGold >= teaBrickDef.costGold) {
                                audioManager.playSfx('sfx_ui_click');
                                buyShopBooster('booster_tea_brick');
                                setShopSpeech('「濃縮茶磚幫你打包好了，明天開門首 3 單靈石 ×1.5！」');
                              } else {
                                audioManager.playSfx('sfx_ui_click');
                              }
                              setSelected({ kind: 'booster', boosterId: 'booster_tea_brick' });
                            }}
                          />
                          <div className="relative flex flex-col items-center justify-end">
                            <div className="relative z-10 -mb-1.5 transition-transform duration-150 group-hover:-translate-y-1.5 lg:-mb-2">
                              <AssetIcon
                                assetKey="booster_tea_brick"
                                className="h-10 w-10 object-contain object-bottom lg:h-13 lg:w-13"
                              />
                            </div>
                            <span
                              aria-hidden="true"
                              className="pointer-events-none relative z-0 h-2 w-10 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(74,53,37,0.38)_0%,rgba(74,53,37,0.12)_55%,transparent_75%)] transition-all duration-150 group-hover:scale-75 group-hover:opacity-50 lg:w-12"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  <div
                    aria-hidden="true"
                    className="qh-wood-plank relative z-0 -mt-1 h-4 rounded-md border-2 border-[#4A3525] lg:-mt-1.5 lg:h-4.5"
                  />
                </div>
              </div>

              {/* 3. Bottom Inspector & Confirm Bar */}
              <footer className="qh-sticker-shadow-sm flex shrink-0 items-center justify-between gap-2 rounded-lg border-2 border-[#4A3525] bg-[#FFF8EE] px-2.5 py-2 lg:gap-3 lg:px-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[#4A3525] bg-[#FFF3C4] lg:flex">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle cx="11" cy="11" r="7" fill="#FFF8EE" stroke="#4A3525" strokeWidth="2.2" />
                      <path d="M16.5 16.5L21 21" stroke="#4A3525" strokeWidth="2.2" strokeLinecap="round" />
                    </svg>
                  </span>
                  <p className="min-w-0 text-xs font-medium leading-snug text-[#4A3525] lg:text-sm">
                    <strong className="font-black">{inspectorInfo.title}</strong>
                    {inspectorInfo.subtitle ? ` — ${inspectorInfo.subtitle}` : ''}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={inspectorInfo.disabled}
                  onClick={handleConfirmAction}
                  className={`qh-sticker-shadow-sm qh-sticker-press inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border-2 border-[#4A3525] px-3 py-1.5 text-xs font-black disabled:cursor-not-allowed disabled:opacity-45 lg:px-4 ${
                    inspectorInfo.isSell
                      ? 'bg-[#F4B942] text-[#4A3525] hover:bg-[#FFF3C4]'
                      : 'bg-[#B83A2A] text-[#FFF8EE] hover:bg-[#E85D4A]'
                  }`}
                >
                  <span>
                    <AssetIcon
                      assetKey={inspectorInfo.isSell ? 'ui_shop_sell_bag' : 'ui_shop_cart'}
                      className="h-4 w-4 object-contain"
                    />
                  </span>
                  <span>{inspectorInfo.ctaLabel}</span>
                </button>
              </footer>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
