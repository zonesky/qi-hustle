export type AssetApprovalStatus = 'placeholder' | 'approved';

export interface AssetManifestEntry {
  key: string;
  path: string;
  status: AssetApprovalStatus;
  fallbackEmoji: string;
  fallbackColor: string;
  category: 'item' | 'spawner' | 'character' | 'expression' | 'diorama' | 'joker';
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
