import type { DarkRecipeDefinition } from '../types/board';

export const DARK_RECIPES: DarkRecipeDefinition[] = [
  {
    id: 'recipe_scalp_tea',
    name: '頭皮發麻刮痧茶',
    ingredientA: 'tea_1',
    ingredientB: 'alchemy_1',
    resultItemId: 'dark_scalp_tea',
    bonusAchievementPoints: 50,
    flavorText: '靈芽葉與枯黃靈草強行煮一鍋，連假髮都會被震飛。',
  },
  {
    id: 'recipe_stinky_elixir',
    name: '臭豆腐靈露',
    ingredientA: 'tea_2',
    ingredientB: 'alchemy_2',
    resultItemId: 'dark_stinky_elixir',
    bonusAchievementPoints: 60,
    flavorText: '青茶配薄荷露在丹爐裡悶熟，外送整好友首選。',
  },
  {
    id: 'recipe_thunder_boba',
    name: '焦香雷劈珍珠',
    ingredientA: 'tea_3',
    ingredientB: 'alchemy_3',
    resultItemId: 'dark_thunder_boba',
    bonusAchievementPoints: 80,
    flavorText: '靈珠奶與小還丹意外產生電弧，酥麻又提神。',
  },
];

export const DARK_RECIPES_BY_ID: Record<string, DarkRecipeDefinition> = Object.fromEntries(
  DARK_RECIPES.map((r) => [r.id, r])
);

export function findDarkRecipe(itemA: string, itemB: string): DarkRecipeDefinition | null {
  return (
    DARK_RECIPES.find(
      (r) =>
        (r.ingredientA === itemA && r.ingredientB === itemB) ||
        (r.ingredientA === itemB && r.ingredientB === itemA)
    ) ?? null
  );
}
