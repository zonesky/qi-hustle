import type { CharacterCard, LoreClue, StoryEpisode, WorldviewRules } from '../../types/narrative';
import worldviewRulesJson from './worldview_rules.json';
import charactersJson from './characters.json';
import loreCluesJson from './lore_clues.json';
import day01Json from './episodes/day_01.json';
import day02Json from './episodes/day_02.json';
import day03Json from './episodes/day_03.json';

export const WORLDVIEW_RULES = worldviewRulesJson as WorldviewRules;
export const CHARACTERS = charactersJson as CharacterCard[];
export const LORE_CLUES = loreCluesJson as LoreClue[];

export const EPISODES: StoryEpisode[] = [
  ...(day01Json as StoryEpisode[]),
  ...(day02Json as StoryEpisode[]),
  ...(day03Json as StoryEpisode[]),
];

export const CHARACTERS_BY_ID: Record<string, CharacterCard> = Object.fromEntries(
  CHARACTERS.map((c) => [c.id, c])
);

export const LORE_CLUES_BY_ID: Record<string, LoreClue> = Object.fromEntries(
  LORE_CLUES.map((c) => [c.id, c])
);

export const EPISODES_BY_ID: Record<string, StoryEpisode> = Object.fromEntries(
  EPISODES.map((e) => [e.id, e])
);
