export interface AssetManifestEntry {
  key: string;
  path: string;
  fallbackEmoji: string;
  fallbackColor: string;
  category: 'item' | 'spawner' | 'character' | 'expression' | 'diorama' | 'joker';
}

/**
 * 灰盒先行預設開關（受 ART_GATE_STATUS.json 管控）。
 * batchUnlocked === false 期間，主遊戲畫面一律使用純色圓角佔位 ＋ 文字／Emoji，
 * 所有圖片路徑皆須經由此 manifest 讀取以支援熱替換。
 */
export const USE_GREYBOX_PLACEHOLDERS = true;

export const ASSET_MANIFEST: Record<string, AssetManifestEntry> = {
  // 茶飲產線（Lv.1 ~ Lv.6）
  item_tea_1: { key: 'item_tea_1', path: '/assets/items/tea_1.webp', fallbackEmoji: '🍃', fallbackColor: '#D8E8C8', category: 'item' },
  item_tea_2: { key: 'item_tea_2', path: '/assets/items/tea_2.webp', fallbackEmoji: '🍵', fallbackColor: '#BFE0A8', category: 'item' },
  item_tea_3: { key: 'item_tea_3', path: '/assets/items/tea_3.webp', fallbackEmoji: '🧋', fallbackColor: '#F3D299', category: 'item' },
  item_tea_4: { key: 'item_tea_4', path: '/assets/items/tea_4.webp', fallbackEmoji: '🥤', fallbackColor: '#F4B942', category: 'item' },
  item_tea_5: { key: 'item_tea_5', path: '/assets/items/tea_5.webp', fallbackEmoji: '✨', fallbackColor: '#F7A072', category: 'item' },
  item_tea_6: { key: 'item_tea_6', path: '/assets/items/tea_6.webp', fallbackEmoji: '👑', fallbackColor: '#E85D4A', category: 'item' },

  // 煉丹產線（Lv.1 ~ Lv.6）
  item_alchemy_1: { key: 'item_alchemy_1', path: '/assets/items/alchemy_1.webp', fallbackEmoji: '🌿', fallbackColor: '#CFE8D5', category: 'item' },
  item_alchemy_2: { key: 'item_alchemy_2', path: '/assets/items/alchemy_2.webp', fallbackEmoji: '⚗️', fallbackColor: '#A8D8EA', category: 'item' },
  item_alchemy_3: { key: 'item_alchemy_3', path: '/assets/items/alchemy_3.webp', fallbackEmoji: '💊', fallbackColor: '#F6C28B', category: 'item' },
  item_alchemy_4: { key: 'item_alchemy_4', path: '/assets/items/alchemy_4.webp', fallbackEmoji: '🔮', fallbackColor: '#C3B1E1', category: 'item' },
  item_alchemy_5: { key: 'item_alchemy_5', path: '/assets/items/alchemy_5.webp', fallbackEmoji: '🌟', fallbackColor: '#F4B942', category: 'item' },
  item_alchemy_6: { key: 'item_alchemy_6', path: '/assets/items/alchemy_6.webp', fallbackEmoji: '🏆', fallbackColor: '#E85D4A', category: 'item' },

  // 黑暗料理（3 款）
  item_dark_scalp_tea: { key: 'item_dark_scalp_tea', path: '/assets/items/dark_scalp_tea.webp', fallbackEmoji: '🪒', fallbackColor: '#C7A4E0', category: 'item' },
  item_dark_stinky_elixir: { key: 'item_dark_stinky_elixir', path: '/assets/items/dark_stinky_elixir.webp', fallbackEmoji: '🧪', fallbackColor: '#9B5DE5', category: 'item' },
  item_dark_thunder_boba: { key: 'item_dark_thunder_boba', path: '/assets/items/dark_thunder_boba.webp', fallbackEmoji: '⚡', fallbackColor: '#B583E6', category: 'item' },

  // 工作台
  spawner_tea: { key: 'spawner_tea', path: '/assets/spawners/spawner_tea.webp', fallbackEmoji: '🫖', fallbackColor: '#C89B6E', category: 'spawner' },
  spawner_alchemy: { key: 'spawner_alchemy', path: '/assets/spawners/spawner_alchemy.webp', fallbackEmoji: '🔥', fallbackColor: '#B87A56', category: 'spawner' },

  // 五位角色獨立素體
  char_bobo_base: { key: 'char_bobo_base', path: '/assets/characters/bobo_base.webp', fallbackEmoji: '🍡', fallbackColor: '#FFE5EC', category: 'character' },
  char_ahong_base: { key: 'char_ahong_base', path: '/assets/characters/ahong_base.webp', fallbackEmoji: '🍱', fallbackColor: '#D8E8C8', category: 'character' },
  char_dandan_base: { key: 'char_dandan_base', path: '/assets/characters/dandan_base.webp', fallbackEmoji: '💎', fallbackColor: '#F4B942', category: 'character' },
  char_mimi_base: { key: 'char_mimi_base', path: '/assets/characters/mimi_base.webp', fallbackEmoji: '🍶', fallbackColor: '#FAD2E1', category: 'character' },
  char_danny_base: { key: 'char_danny_base', path: '/assets/characters/danny_base.webp', fallbackEmoji: '🐱', fallbackColor: '#BDE0FE', category: 'character' },

  // 表情貼圖（SVG）
  expr_deadpan: { key: 'expr_deadpan', path: '/assets/expressions/deadpan.svg', fallbackEmoji: '😐', fallbackColor: '#F7EFE2', category: 'expression' },
  expr_sparkle: { key: 'expr_sparkle', path: '/assets/expressions/sparkle.svg', fallbackEmoji: '🤩', fallbackColor: '#F7EFE2', category: 'expression' },
  expr_crying: { key: 'expr_crying', path: '/assets/expressions/crying.svg', fallbackEmoji: '😭', fallbackColor: '#F7EFE2', category: 'expression' },
  expr_rage_shake: { key: 'expr_rage_shake', path: '/assets/expressions/rage_shake.svg', fallbackEmoji: '😡', fallbackColor: '#F7EFE2', category: 'expression' },
  expr_blush_drunk: { key: 'expr_blush_drunk', path: '/assets/expressions/blush_drunk.svg', fallbackEmoji: '🥴', fallbackColor: '#F7EFE2', category: 'expression' },
  expr_petrified: { key: 'expr_petrified', path: '/assets/expressions/petrified.svg', fallbackEmoji: '🗿', fallbackColor: '#F7EFE2', category: 'expression' },

  // 2.5D 街景佔位
  diorama_street_bg: { key: 'diorama_street_bg', path: '/assets/diorama/street_bg.webp', fallbackEmoji: '🏮', fallbackColor: '#F5E6D3', category: 'diorama' },
  diorama_counter: { key: 'diorama_counter', path: '/assets/diorama/counter.webp', fallbackEmoji: '🪵', fallbackColor: '#C89B6E', category: 'diorama' },
};

export function getAssetEntry(key: string): AssetManifestEntry {
  return (
    ASSET_MANIFEST[key] ?? {
      key,
      path: '',
      fallbackEmoji: '📦',
      fallbackColor: '#F7EFE2',
      category: 'item',
    }
  );
}
