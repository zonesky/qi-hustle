export type AssetApprovalStatus = 'placeholder' | 'approved';

export interface AssetManifestEntry {
  key: string;
  path: string;
  status: AssetApprovalStatus;
  fallbackEmoji: string;
  fallbackColor: string;
  category:
    | 'item'
    | 'spawner'
    | 'character'
    | 'expression'
    | 'diorama'
    | 'joker'
    | 'cosmetic'
    | 'obstacle'
    | 'terrain'
    | 'booster'
    | 'starter'
    | 'void_prop';
}

/**
 * 灰盒先行預設開關（受 ART_GATE_STATUS.json 管控）。
 * 支援單資產漸進式熱替換：僅當 entry.status === 'approved' 且 path 非空時渲染實圖，
 * 其餘或載入失敗時自動退回純色圓角佔位 ＋ Emoji（零破圖、零阻塞首幀）。
 */
export const USE_GREYBOX_PLACEHOLDERS = true;

export function shouldRenderRealAsset(entry: AssetManifestEntry): boolean {
  return entry.status === 'approved' && Boolean(entry.path);
}

export const ASSET_MANIFEST: Record<string, AssetManifestEntry> = {
  // 茶飲產線（Lv.1 ~ Lv.6）
  item_tea_1: { key: 'item_tea_1', path: '/assets/items/tea_1.webp', fallbackEmoji: '🍃', fallbackColor: '#D8E8C8', status: 'placeholder', category: 'item' },
  item_tea_2: { key: 'item_tea_2', path: '/assets/items/tea_2.webp', fallbackEmoji: '🍵', fallbackColor: '#BFE0A8', status: 'placeholder', category: 'item' },
  item_tea_3: { key: 'item_tea_3', path: '/assets/items/tea_3.webp', fallbackEmoji: '🧋', fallbackColor: '#F3D299', status: 'placeholder', category: 'item' },
  item_tea_4: { key: 'item_tea_4', path: '/assets/items/tea_4.webp', fallbackEmoji: '🥤', fallbackColor: '#F4B942', status: 'placeholder', category: 'item' },
  item_tea_5: { key: 'item_tea_5', path: '/assets/items/tea_5.webp', fallbackEmoji: '✨', fallbackColor: '#F7A072', status: 'placeholder', category: 'item' },
  item_tea_6: { key: 'item_tea_6', path: '/assets/items/tea_6.webp', fallbackEmoji: '👑', fallbackColor: '#E85D4A', status: 'placeholder', category: 'item' },

  // 煉丹產線（Lv.1 ~ Lv.6）
  item_alchemy_1: { key: 'item_alchemy_1', path: '/assets/items/alchemy_1.webp', fallbackEmoji: '🌿', fallbackColor: '#CFE8D5', status: 'placeholder', category: 'item' },
  item_alchemy_2: { key: 'item_alchemy_2', path: '/assets/items/alchemy_2.webp', fallbackEmoji: '⚗️', fallbackColor: '#A8D8EA', status: 'placeholder', category: 'item' },
  item_alchemy_3: { key: 'item_alchemy_3', path: '/assets/items/alchemy_3.webp', fallbackEmoji: '💊', fallbackColor: '#F6C28B', status: 'placeholder', category: 'item' },
  item_alchemy_4: { key: 'item_alchemy_4', path: '/assets/items/alchemy_4.webp', fallbackEmoji: '🔮', fallbackColor: '#C3B1E1', status: 'placeholder', category: 'item' },
  item_alchemy_5: { key: 'item_alchemy_5', path: '/assets/items/alchemy_5.webp', fallbackEmoji: '🌟', fallbackColor: '#F4B942', status: 'placeholder', category: 'item' },
  item_alchemy_6: { key: 'item_alchemy_6', path: '/assets/items/alchemy_6.webp', fallbackEmoji: '🏆', fallbackColor: '#E85D4A', status: 'placeholder', category: 'item' },

  // 黑暗料理（3 款）
  item_dark_scalp_tea: { key: 'item_dark_scalp_tea', path: '/assets/items/dark_scalp_tea.webp', fallbackEmoji: '🪒', fallbackColor: '#C7A4E0', status: 'placeholder', category: 'item' },
  item_dark_stinky_elixir: { key: 'item_dark_stinky_elixir', path: '/assets/items/dark_stinky_elixir.webp', fallbackEmoji: '🧪', fallbackColor: '#9B5DE5', status: 'placeholder', category: 'item' },
  item_dark_thunder_boba: { key: 'item_dark_thunder_boba', path: '/assets/items/dark_thunder_boba.webp', fallbackEmoji: '⚡', fallbackColor: '#B583E6', status: 'placeholder', category: 'item' },

  // 工作台
  spawner_tea: { key: 'spawner_tea', path: '/assets/spawners/spawner_tea.webp', fallbackEmoji: '🫖', fallbackColor: '#C89B6E', status: 'placeholder', category: 'spawner' },
  spawner_alchemy: { key: 'spawner_alchemy', path: '/assets/spawners/spawner_alchemy.webp', fallbackEmoji: '🔥', fallbackColor: '#B87A56', status: 'placeholder', category: 'spawner' },

  // 五位角色獨立素體
  char_bobo_base: { key: 'char_bobo_base', path: '/assets/characters/bobo_base.webp', fallbackEmoji: '🍡', fallbackColor: '#FFE5EC', status: 'placeholder', category: 'character' },
  char_ahong_base: { key: 'char_ahong_base', path: '/assets/characters/ahong_base.webp', fallbackEmoji: '🍱', fallbackColor: '#D8E8C8', status: 'placeholder', category: 'character' },
  char_dandan_base: { key: 'char_dandan_base', path: '/assets/characters/dandan_base.webp', fallbackEmoji: '💎', fallbackColor: '#F4B942', status: 'placeholder', category: 'character' },
  char_mimi_base: { key: 'char_mimi_base', path: '/assets/characters/mimi_base.webp', fallbackEmoji: '🍶', fallbackColor: '#FAD2E1', status: 'placeholder', category: 'character' },
  char_danny_base: { key: 'char_danny_base', path: '/assets/characters/danny_base.webp', fallbackEmoji: '🐱', fallbackColor: '#BDE0FE', status: 'placeholder', category: 'character' },

  // 表情貼圖（SVG）
  expr_deadpan: { key: 'expr_deadpan', path: '/assets/expressions/deadpan.svg', fallbackEmoji: '😐', fallbackColor: '#F7EFE2', status: 'placeholder', category: 'expression' },
  expr_sparkle: { key: 'expr_sparkle', path: '/assets/expressions/sparkle.svg', fallbackEmoji: '🤩', fallbackColor: '#F7EFE2', status: 'placeholder', category: 'expression' },
  expr_crying: { key: 'expr_crying', path: '/assets/expressions/crying.svg', fallbackEmoji: '😭', fallbackColor: '#F7EFE2', status: 'placeholder', category: 'expression' },
  expr_rage_shake: { key: 'expr_rage_shake', path: '/assets/expressions/rage_shake.svg', fallbackEmoji: '😡', fallbackColor: '#F7EFE2', status: 'placeholder', category: 'expression' },
  expr_blush_drunk: { key: 'expr_blush_drunk', path: '/assets/expressions/blush_drunk.svg', fallbackEmoji: '🥴', fallbackColor: '#F7EFE2', status: 'placeholder', category: 'expression' },
  expr_petrified: { key: 'expr_petrified', path: '/assets/expressions/petrified.svg', fallbackEmoji: '🗿', fallbackColor: '#F7EFE2', status: 'placeholder', category: 'expression' },

  // 2.5D 街景與紙藝盒庭佈景
  diorama_street_bg: { key: 'diorama_street_bg', path: '/assets/diorama/street_bg.webp', fallbackEmoji: '🏮', fallbackColor: '#F5E6D3', status: 'approved', category: 'diorama' },
  diorama_closing_bg: { key: 'diorama_closing_bg', path: '/assets/diorama/street_closing_bg.webp', fallbackEmoji: '🏮', fallbackColor: '#4A3525', status: 'approved', category: 'diorama' },
  diorama_night_market_bg: { key: 'diorama_night_market_bg', path: '/assets/diorama/night_market_bg.webp', fallbackEmoji: '🏮', fallbackColor: '#8C5E35', status: 'approved', category: 'diorama' },
  diorama_counter: { key: 'diorama_counter', path: '/assets/diorama/counter.webp', fallbackEmoji: '🪵', fallbackColor: '#C89B6E', status: 'placeholder', category: 'diorama' },

  // 鎮店法寶 Joker（12 張）
  joker_bobo_smile: { key: 'joker_bobo_smile', path: '/assets/jokers/joker_bobo_smile.webp', fallbackEmoji: '🍡', fallbackColor: '#FFF3C4', status: 'placeholder', category: 'joker' },
  joker_ahong_bento: { key: 'joker_ahong_bento', path: '/assets/jokers/joker_ahong_bento.webp', fallbackEmoji: '🍗', fallbackColor: '#FFF3C4', status: 'placeholder', category: 'joker' },
  joker_abacus_turtle: { key: 'joker_abacus_turtle', path: '/assets/jokers/joker_abacus_turtle.webp', fallbackEmoji: '🧮', fallbackColor: '#FFF3C4', status: 'placeholder', category: 'joker' },
  joker_red_plastic_stool: { key: 'joker_red_plastic_stool', path: '/assets/jokers/joker_red_plastic_stool.webp', fallbackEmoji: '🪑', fallbackColor: '#F7A072', status: 'placeholder', category: 'joker' },
  joker_neon_talisman: { key: 'joker_neon_talisman', path: '/assets/jokers/joker_neon_talisman.webp', fallbackEmoji: '🏮', fallbackColor: '#F7A072', status: 'placeholder', category: 'joker' },
  joker_danny_cats: { key: 'joker_danny_cats', path: '/assets/jokers/joker_danny_cats.webp', fallbackEmoji: '🐱', fallbackColor: '#F7A072', status: 'placeholder', category: 'joker' },
  joker_shaker_soul: { key: 'joker_shaker_soul', path: '/assets/jokers/joker_shaker_soul.webp', fallbackEmoji: '⚡', fallbackColor: '#F4B942', status: 'placeholder', category: 'joker' },
  joker_dandan_blackcard: { key: 'joker_dandan_blackcard', path: '/assets/jokers/joker_dandan_blackcard.webp', fallbackEmoji: '💳', fallbackColor: '#F4B942', status: 'placeholder', category: 'joker' },
  joker_mimi_thermos: { key: 'joker_mimi_thermos', path: '/assets/jokers/joker_mimi_thermos.webp', fallbackEmoji: '🍶', fallbackColor: '#F4B942', status: 'placeholder', category: 'joker' },
  joker_thunder_insurance: { key: 'joker_thunder_insurance', path: '/assets/jokers/joker_thunder_insurance.webp', fallbackEmoji: '📜', fallbackColor: '#F4B942', status: 'placeholder', category: 'joker' },
  joker_overdraft_tab: { key: 'joker_overdraft_tab', path: '/assets/jokers/joker_overdraft_tab.webp', fallbackEmoji: '📒', fallbackColor: '#F7A072', status: 'placeholder', category: 'joker' },
  joker_loan_shark_abacus: { key: 'joker_loan_shark_abacus', path: '/assets/jokers/joker_loan_shark_abacus.webp', fallbackEmoji: '💰', fallbackColor: '#F4B942', status: 'placeholder', category: 'joker' },

  // 紙娃娃扭蛋配件 & 專屬套裝（8 件）
  mount_blue_white_slipper: { key: 'mount_blue_white_slipper', path: '/assets/cosmetics/mount_slipper.svg', fallbackEmoji: '🩴', fallbackColor: '#A8D8EA', status: 'placeholder', category: 'cosmetic' },
  mount_diamond_sword: { key: 'mount_diamond_sword', path: '/assets/cosmetics/mount_diamond_sword.svg', fallbackEmoji: '💎', fallbackColor: '#A8D8EA', status: 'placeholder', category: 'cosmetic' },
  aura_merit_halo: { key: 'aura_merit_halo', path: '/assets/cosmetics/aura_merit.svg', fallbackEmoji: '✨', fallbackColor: '#FFF3C4', status: 'placeholder', category: 'cosmetic' },
  face_offwork_talisman: { key: 'face_offwork_talisman', path: '/assets/cosmetics/face_offwork.svg', fallbackEmoji: '🔖', fallbackColor: '#F4B942', status: 'placeholder', category: 'cosmetic' },
  headgear_sprout_hood: { key: 'headgear_sprout_hood', path: '/assets/cosmetics/headgear_sprout.svg', fallbackEmoji: '🌱', fallbackColor: '#D8E8C8', status: 'placeholder', category: 'cosmetic' },
  held_chicken_bento: { key: 'held_chicken_bento', path: '/assets/cosmetics/held_bento.svg', fallbackEmoji: '🍱', fallbackColor: '#F7A072', status: 'placeholder', category: 'cosmetic' },
  pet_lazy_cat: { key: 'pet_lazy_cat', path: '/assets/cosmetics/pet_cat.svg', fallbackEmoji: '🐱', fallbackColor: '#BDE0FE', status: 'placeholder', category: 'cosmetic' },
  outfit_bobo_nightmarket: { key: 'outfit_bobo_nightmarket', path: '/assets/cosmetics/outfit_bobo_nightmarket.webp', fallbackEmoji: '🎀', fallbackColor: '#FFE5EC', status: 'placeholder', category: 'cosmetic' },

  // 盤面障礙物覆蓋層（3 款）
  obstacle_web: { key: 'obstacle_web', path: '/assets/board/obstacle_web.webp', fallbackEmoji: '🕸️', fallbackColor: '#E8D5BE', status: 'placeholder', category: 'obstacle' },
  obstacle_ice: { key: 'obstacle_ice', path: '/assets/board/obstacle_ice.webp', fallbackEmoji: '❄️', fallbackColor: '#A8D8EA', status: 'placeholder', category: 'obstacle' },
  obstacle_rubble: { key: 'obstacle_rubble', path: '/assets/board/obstacle_rubble.webp', fallbackEmoji: '🪨', fallbackColor: '#C89B6E', status: 'placeholder', category: 'obstacle' },

  // 盤面特殊地形底紋（3 款）
  terrain_spirit_vein: { key: 'terrain_spirit_vein', path: '/assets/board/terrain_spirit_vein.webp', fallbackEmoji: '✨', fallbackColor: '#FFF3C4', status: 'placeholder', category: 'terrain' },
  terrain_scorched: { key: 'terrain_scorched', path: '/assets/board/terrain_scorched.webp', fallbackEmoji: '🔥', fallbackColor: '#F7A072', status: 'placeholder', category: 'terrain' },
  terrain_toxic_mist: { key: 'terrain_toxic_mist', path: '/assets/board/terrain_toxic_mist.webp', fallbackEmoji: '☠️', fallbackColor: '#EFE3F7', status: 'placeholder', category: 'terrain' },

  // 夜市戰術補給 & 擴充券（3 款）
  booster_web_broom: { key: 'booster_web_broom', path: '/assets/shop/booster_web_broom.webp', fallbackEmoji: '🧹', fallbackColor: '#FFF8EE', status: 'placeholder', category: 'booster' },
  booster_tea_pack: { key: 'booster_tea_pack', path: '/assets/shop/booster_tea_pack.webp', fallbackEmoji: '🍃', fallbackColor: '#D8E8C8', status: 'placeholder', category: 'booster' },
  shop_slot_unlock: { key: 'shop_slot_unlock', path: '/assets/shop/slot_unlock.webp', fallbackEmoji: '➕', fallbackColor: '#FFF3C4', status: 'placeholder', category: 'booster' },

  // 起局執照徽章（4 款）
  starter_boba_king: { key: 'starter_boba_king', path: '/assets/starters/starter_boba_king.webp', fallbackEmoji: '🧋', fallbackColor: '#F3D299', status: 'placeholder', category: 'starter' },
  starter_dark_alchemy: { key: 'starter_dark_alchemy', path: '/assets/starters/starter_dark_alchemy.webp', fallbackEmoji: '🧪', fallbackColor: '#C7A4E0', status: 'placeholder', category: 'starter' },
  starter_thunder_gambler: { key: 'starter_thunder_gambler', path: '/assets/starters/starter_thunder_gambler.webp', fallbackEmoji: '⚡', fallbackColor: '#F4B942', status: 'placeholder', category: 'starter' },
  starter_chill_mart: { key: 'starter_chill_mart', path: '/assets/starters/starter_chill_mart.webp', fallbackEmoji: '🐱', fallbackColor: '#BDE0FE', status: 'placeholder', category: 'starter' },

  // 盤面 VOID 缺角裝飾貼紙（4 款）
  void_crack_tl: { key: 'void_crack_tl', path: '/assets/board/void_plant.webp', fallbackEmoji: '🪴', fallbackColor: '#D8E8C8', status: 'placeholder', category: 'void_prop' },
  void_crack_tr: { key: 'void_crack_tr', path: '/assets/board/void_lantern.webp', fallbackEmoji: '🏮', fallbackColor: '#E85D4A', status: 'placeholder', category: 'void_prop' },
  void_stool_bl: { key: 'void_stool_bl', path: '/assets/board/void_stool.webp', fallbackEmoji: '🪑', fallbackColor: '#E85D4A', status: 'placeholder', category: 'void_prop' },
  void_abacus_br: { key: 'void_abacus_br', path: '/assets/board/void_abacus.webp', fallbackEmoji: '🧮', fallbackColor: '#C89B6E', status: 'placeholder', category: 'void_prop' },
};

export function getAssetEntry(key: string): AssetManifestEntry {
  return (
    ASSET_MANIFEST[key] ?? {
      key,
      path: '',
      status: 'placeholder',
      fallbackEmoji: '📦',
      fallbackColor: '#F7EFE2',
      category: 'item',
    }
  );
}
