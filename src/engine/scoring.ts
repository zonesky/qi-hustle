import { ITEMS_BY_ID, JOKERS_BY_ID, RECIPE_CURVES, STARTERS_BY_ID } from '../data';
import type {
  BoardCell,
  CatalystTriggerEvent,
  CustomerOrder,
  ItemDefinition,
  JokerCondition,
  JokerTriggerStep,
  PrngState,
  ScoreBreakdown,
  StarterId,
} from '../types/board';
import { countEmptyPlayableCells } from './board';
import { nextFloat } from './prng';

export interface CalculateScoreParams {
  order: CustomerOrder;
  matchedCells: BoardCell[];
  board: BoardCell[][];
  jokers: string[];
  recipeLevels: Record<string, number>;
  starterId: StarterId;
  stepsLeft: number;
  isFeverActive: boolean;
  teaBrickActive?: boolean;
  coopResonanceMult?: number;
  prng: PrngState;
}

export interface CalculateScoreResult {
  breakdown: ScoreBreakdown;
  nextPrng: PrngState;
}

export function getItemRecipeStats(
  item: ItemDefinition,
  recipeLevels: Record<string, number>
): { score: number; mult: number } {
  const level = Math.max(1, recipeLevels[item.id] ?? recipeLevels[item.line] ?? 1);
  const bonusLevels = level - 1;
  const curve =
    item.line === 'tea'
      ? RECIPE_CURVES.tea
      : item.line === 'alchemy'
        ? RECIPE_CURVES.alchemy
        : null;
  const scorePct = curve ? curve.scorePctPerLevel : 0.4;
  const multStep = curve ? curve.multPerLevel : 0.5;
  return {
    score: Math.round(item.baseScore * (1 + scorePct * bonusLevels)),
    mult: Number((item.baseMult + multStep * bonusLevels).toFixed(2)),
  };
}

function evaluateJokerCondition(params: {
  condition: JokerCondition;
  orderItems: ItemDefinition[];
  emptyCells: number;
  stepsLeft: number;
  isFeverActive: boolean;
  prng: PrngState;
}): { triggered: boolean; multiplierCount: number; nextPrng: PrngState } {
  const { condition, orderItems, emptyCells, stepsLeft, isFeverActive, prng } = params;
  const maxLevel = orderItems.reduce((m, it) => Math.max(m, it.level), 0);

  switch (condition.kind) {
    case 'always':
      return { triggered: true, multiplierCount: 1, nextPrng: prng };
    case 'item_line': {
      const hasLine = orderItems.some((it) => it.line === condition.line);
      return { triggered: hasLine, multiplierCount: 1, nextPrng: prng };
    }
    case 'min_level':
      return {
        triggered: maxLevel >= condition.minLevel,
        multiplierCount: 1,
        nextPrng: prng,
      };
    case 'empty_cells_each':
      return {
        triggered: emptyCells > 0,
        multiplierCount: emptyCells,
        nextPrng: prng,
      };
    case 'dark_cuisine': {
      const hasDark = orderItems.some((it) => it.line === 'dark_cuisine');
      return { triggered: hasDark, multiplierCount: 1, nextPrng: prng };
    }
    case 'fever_active':
      return { triggered: isFeverActive, multiplierCount: 1, nextPrng: prng };
    case 'probability_min_level': {
      if (maxLevel < condition.minLevel) {
        return { triggered: false, multiplierCount: 1, nextPrng: prng };
      }
      const { value, nextPrng } = nextFloat(prng);
      return {
        triggered: value < condition.chance,
        multiplierCount: 1,
        nextPrng,
      };
    }
    case 'remaining_steps_each':
      return {
        triggered: stepsLeft > 0,
        multiplierCount: stepsLeft,
        nextPrng: prng,
      };
  }
}

/**
 * Balatro-style dual-track scoring:
 * (baseChips + ΣaddChips) × (baseMult + ΣaddMult) × ΠmulMult
 * Order: Item/Recipe Base -> Terrain/Starter -> Jokers (0 -> 4 left-to-right) -> Fever/Co-op.
 */
export function calculateOrderScore(params: CalculateScoreParams): CalculateScoreResult {
  const {
    order,
    matchedCells,
    board,
    jokers,
    recipeLevels,
    starterId,
    stepsLeft,
    isFeverActive,
    teaBrickActive = false,
    coopResonanceMult = 1.0,
    prng,
  } = params;

  const orderItems: ItemDefinition[] = [];
  let itemsBaseChips = 0;
  let recipeBonusMult = 0;

  for (const req of order.requirements) {
    const def = ITEMS_BY_ID[req.itemId];
    if (!def) continue;
    const stats = getItemRecipeStats(def, recipeLevels);
    for (let i = 0; i < req.count; i++) {
      orderItems.push(def);
      itemsBaseChips += stats.score;
      recipeBonusMult += stats.mult - 1;
    }
  }
  const rawBaseChips = itemsBaseChips + order.bonusChips;
  const baseChips = teaBrickActive ? Math.round(rawBaseChips * 1.5) : rawBaseChips;
  const baseMult = Math.max(1, 1 + recipeBonusMult);

  // Terrain & Starter multipliers
  let terrainMult = 1.0;
  for (const cell of matchedCells) {
    if (cell.spiritInfused) {
      terrainMult *= 1.5;
    }
    if (cell.terrain === 'TOXIC_MIST' && cell.itemId) {
      const def = ITEMS_BY_ID[cell.itemId];
      if (def?.line === 'dark_cuisine') {
        terrainMult *= 3.0;
      }
    }
  }

  const starter = STARTERS_BY_ID[starterId];
  const hasDarkCuisine = orderItems.some((it) => it.line === 'dark_cuisine');
  if (hasDarkCuisine && starter.darkCuisineMult > 1) {
    terrainMult *= starter.darkCuisineMult;
  }

  // Left-to-right Joker pipeline (Slot 0 -> 4)
  const emptyCells = countEmptyPlayableCells(board);
  let addedChips = 0;
  let addedMult = 0;
  let jokerMulMult = 1.0;
  let currentMult = baseMult;
  let currentPrng = prng;
  const jokerSteps: JokerTriggerStep[] = [];

  for (let slotIndex = 0; slotIndex < jokers.length; slotIndex++) {
    const jokerId = jokers[slotIndex];
    const joker = JOKERS_BY_ID[jokerId];
    if (!joker) continue;

    const evalRes = evaluateJokerCondition({
      condition: joker.condition,
      orderItems,
      emptyCells,
      stepsLeft,
      isFeverActive,
      prng: currentPrng,
    });
    currentPrng = evalRes.nextPrng;

    let deltaValue = 0;
    if (evalRes.triggered) {
      if (joker.effectType === 'add_chips') {
        deltaValue = joker.value * evalRes.multiplierCount;
        addedChips += deltaValue;
      } else if (joker.effectType === 'add_mult') {
        deltaValue = joker.value * evalRes.multiplierCount;
        addedMult += deltaValue;
        currentMult += deltaValue;
      } else if (joker.effectType === 'mul_mult') {
        deltaValue = joker.value;
        jokerMulMult *= deltaValue;
        currentMult *= deltaValue;
      }
    }

    jokerSteps.push({
      slotIndex,
      jokerId: joker.id,
      jokerName: joker.name,
      triggered: evalRes.triggered,
      effectType: joker.effectType,
      deltaValue,
      chipsAfter: Math.round(baseChips + addedChips),
      multAfter: Number((currentMult * terrainMult).toFixed(2)),
    });
  }

  const feverMult = isFeverActive ? 2.0 : 1.0;
  const rushMult =
    order.rushMult && order.rushMult > 1 && (order.rushStepsLeft ?? 0) > 0
      ? order.rushMult
      : 1.0;
  const postMult = terrainMult * feverMult * rushMult * coopResonanceMult;
  const productMult = postMult * jokerMulMult;
  const finalMult = Number((currentMult * postMult).toFixed(2));
  const rawFinal = (baseChips + addedChips) * currentMult * postMult;
  const finalScore = Number.isFinite(rawFinal) ? Math.max(0, Math.round(rawFinal)) : 0;

  return {
    breakdown: {
      baseChips,
      addedChips,
      baseMult: Number(baseMult.toFixed(2)),
      addedMult: Number(addedMult.toFixed(2)),
      terrainMult: Number(terrainMult.toFixed(2)),
      feverMult,
      ...(rushMult > 1 ? { rushMult } : {}),
      productMult: Number(productMult.toFixed(2)),
      finalMult,
      finalScore,
      jokerSteps,
    },
    nextPrng: currentPrng,
  };
}

export interface EstimateMultStep {
  kind: 'add' | 'mul';
  minVal: number;
  maxVal: number;
}

export interface OrderScoreEstimate {
  minScore: number;
  maxScore: number;
  hasRandomness: boolean;
  itemsBaseChips: number;
  orderBonusChips: number;
  recipeBonusMult: number;
  minAddedChips: number;
  maxAddedChips: number;
  minAddedMult: number;
  maxAddedMult: number;
  minJokerMulMult: number;
  maxJokerMulMult: number;
  multSteps: EstimateMultStep[];
  starterMult: number;
  minChips: number;
  maxChips: number;
  minMult: number;
  maxMult: number;
  rushMult: number;
  terrainMult: number;
  feverMult: number;
}

/**
 * Pure deterministic score estimator (does not consume PRNG).
 * Probability-based Jokers produce a min..max range while preserving exact rounding.
 */
export function estimateOrderScore(
  params: Omit<CalculateScoreParams, 'prng'>
): OrderScoreEstimate {
  const {
    order,
    matchedCells,
    board,
    jokers,
    recipeLevels,
    starterId,
    stepsLeft,
    isFeverActive,
    teaBrickActive = false,
    coopResonanceMult = 1.0,
  } = params;

  const orderItems: ItemDefinition[] = [];
  let itemsBaseChips = 0;
  let recipeBonusMult = 0;

  for (const req of order.requirements) {
    const def = ITEMS_BY_ID[req.itemId];
    if (!def) continue;
    const stats = getItemRecipeStats(def, recipeLevels);
    for (let i = 0; i < req.count; i++) {
      orderItems.push(def);
      itemsBaseChips += stats.score;
      recipeBonusMult += stats.mult - 1;
    }
  }
  const rawBaseChips = itemsBaseChips + order.bonusChips;
  const baseChips = teaBrickActive ? Math.round(rawBaseChips * 1.5) : rawBaseChips;
  const baseMult = Math.max(1, 1 + recipeBonusMult);

  let cellTerrainMult = 1.0;
  for (const cell of matchedCells) {
    if (cell.spiritInfused) {
      cellTerrainMult *= 1.5;
    }
    if (cell.terrain === 'TOXIC_MIST' && cell.itemId) {
      const def = ITEMS_BY_ID[cell.itemId];
      if (def?.line === 'dark_cuisine') {
        cellTerrainMult *= 3.0;
      }
    }
  }

  const starter = STARTERS_BY_ID[starterId];
  const hasDarkCuisine = orderItems.some((it) => it.line === 'dark_cuisine');
  const starterMult = hasDarkCuisine && starter.darkCuisineMult > 1 ? starter.darkCuisineMult : 1.0;
  const terrainMult = cellTerrainMult * starterMult;

  const emptyCells = countEmptyPlayableCells(board);
  const maxLevel = orderItems.reduce((m, it) => Math.max(m, it.level), 0);

  let minAddedChips = 0;
  let minAddedMult = 0;
  let minJokerMulMult = 1.0;
  let minCurrentMult = baseMult;

  let maxAddedChips = 0;
  let maxAddedMult = 0;
  let maxJokerMulMult = 1.0;
  let maxCurrentMult = baseMult;

  const multSteps: EstimateMultStep[] = [];
  let hasRandomness = false;
  const dummyPrng: PrngState = { seed: 'estimate', state: 0, calls: 0 };

  for (const jokerId of jokers) {
    const joker = JOKERS_BY_ID[jokerId];
    if (!joker) continue;

    if (joker.condition.kind === 'probability_min_level') {
      if (maxLevel >= joker.condition.minLevel) {
        hasRandomness = true;
        if (joker.effectType === 'add_chips') {
          maxAddedChips += joker.value;
        } else if (joker.effectType === 'add_mult') {
          maxAddedMult += joker.value;
          maxCurrentMult += joker.value;
          multSteps.push({ kind: 'add', minVal: 0, maxVal: joker.value });
        } else if (joker.effectType === 'mul_mult') {
          maxJokerMulMult *= joker.value;
          maxCurrentMult *= joker.value;
          multSteps.push({ kind: 'mul', minVal: 1, maxVal: joker.value });
        }
      }
      continue;
    }

    const evalRes = evaluateJokerCondition({
      condition: joker.condition,
      orderItems,
      emptyCells,
      stepsLeft,
      isFeverActive,
      prng: dummyPrng,
    });

    if (evalRes.triggered) {
      if (joker.effectType === 'add_chips') {
        const d = joker.value * evalRes.multiplierCount;
        minAddedChips += d;
        maxAddedChips += d;
      } else if (joker.effectType === 'add_mult') {
        const d = Number((joker.value * evalRes.multiplierCount).toFixed(2));
        minAddedMult += d;
        maxAddedMult += d;
        minCurrentMult += d;
        maxCurrentMult += d;
        multSteps.push({ kind: 'add', minVal: d, maxVal: d });
      } else if (joker.effectType === 'mul_mult') {
        minJokerMulMult *= joker.value;
        maxJokerMulMult *= joker.value;
        minCurrentMult *= joker.value;
        maxCurrentMult *= joker.value;
        multSteps.push({ kind: 'mul', minVal: joker.value, maxVal: joker.value });
      }
    }
  }

  const feverMult = isFeverActive ? 2.0 : 1.0;
  const rushMult =
    order.rushMult && order.rushMult > 1 && (order.rushStepsLeft ?? 0) > 0
      ? order.rushMult
      : 1.0;

  const postMult = terrainMult * feverMult * rushMult * coopResonanceMult;

  const minChips = Math.round(baseChips + minAddedChips);
  const maxChips = Math.round(baseChips + maxAddedChips);
  const minMult = Number((minCurrentMult * postMult).toFixed(2));
  const maxMult = Number((maxCurrentMult * postMult).toFixed(2));

  const rawMin = (baseChips + minAddedChips) * minCurrentMult * postMult;
  const rawMax = (baseChips + maxAddedChips) * maxCurrentMult * postMult;

  const minScore = Number.isFinite(rawMin) ? Math.max(0, Math.round(rawMin)) : 0;
  const maxScore = Number.isFinite(rawMax) ? Math.max(0, Math.round(rawMax)) : 0;

  return {
    minScore,
    maxScore,
    hasRandomness,
    itemsBaseChips,
    orderBonusChips: order.bonusChips,
    recipeBonusMult: Number(recipeBonusMult.toFixed(2)),
    minAddedChips,
    maxAddedChips,
    minAddedMult: Number(minAddedMult.toFixed(2)),
    maxAddedMult: Number(maxAddedMult.toFixed(2)),
    minJokerMulMult: Number(minJokerMulMult.toFixed(2)),
    maxJokerMulMult: Number(maxJokerMulMult.toFixed(2)),
    multSteps,
    starterMult: Number(starterMult.toFixed(2)),
    minChips,
    maxChips,
    minMult,
    maxMult,
    rushMult,
    terrainMult: Number(terrainMult.toFixed(2)),
    feverMult,
  };
}

/**
 * Reorder Jokers left-to-right (drag-and-drop support).
 */
export function reorderJokers(
  jokers: readonly string[],
  fromIndex: number,
  toIndex: number
): string[] {
  if (
    fromIndex < 0 ||
    fromIndex >= jokers.length ||
    toIndex < 0 ||
    toIndex >= jokers.length ||
    fromIndex === toIndex
  ) {
    return [...jokers];
  }
  const copy = [...jokers];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

/**
 * Aggregate overdraft allowance and penalty/interest rules across equipped Jokers.
 */
export function getOverdraftConfig(jokers: readonly string[]): {
  maxOverdraftSteps: number;
  penaltyPerStep: number;
  interestFlat: number;
} {
  let maxOverdraftSteps = 0;
  let penaltyPerStep = 0;
  let interestFlat = 0;
  for (const jokerId of jokers) {
    const def = JOKERS_BY_ID[jokerId];
    if (!def) continue;
    maxOverdraftSteps += def.overdraftLimit ?? 0;
    penaltyPerStep += def.overdraftPenaltyPerStep ?? 0;
    interestFlat += def.overdraftInterestFlat ?? 0;
  }
  return { maxOverdraftSteps, penaltyPerStep, interestFlat };
}

/**
 * Compute end-of-stage shopGold payout (strictly separated from stageScore).
 */
export function calculateStageSettleGold(params: {
  currentGold: number;
  stepsLeft: number;
  basePay?: number;
  overdraftStepsUsed?: number;
  overdraftPenaltyPerStep?: number;
  overdraftInterestFlat?: number;
}): {
  basePay: number;
  stepsBonus: number;
  interest: number;
  overdraftPenalty: number;
  overdraftInterest: number;
  totalEarned: number;
  nextShopGold: number;
} {
  const basePay = params.basePay ?? 5;
  const stepsBonus = Math.max(0, Math.floor(params.stepsLeft / 3));
  const interest = Math.min(5, Math.max(0, Math.floor(params.currentGold / 5)));
  const used = Math.max(0, params.overdraftStepsUsed ?? 0);
  const overdraftPenalty = used > 0 ? used * (params.overdraftPenaltyPerStep ?? 0) : 0;
  const overdraftInterest = used > 0 ? (params.overdraftInterestFlat ?? 0) : 0;
  const totalEarned = basePay + stepsBonus + interest - overdraftPenalty - overdraftInterest;
  return {
    basePay,
    stepsBonus,
    interest,
    overdraftPenalty,
    overdraftInterest,
    totalEarned,
    nextShopGold: Math.max(0, params.currentGold + totalEarned),
  };
}

export interface CalculateMergeResonanceParams {
  resultItemId: string;
  catalystsTriggered: readonly CatalystTriggerEvent[];
  chainDepth: number;
  jokers?: readonly string[];
  feverActive?: boolean;
  spiritInfused?: boolean;
}

export const RESONANCE_SCORING_CONFIG = {
  fallbackItemBase: 40,
  itemBaseWeight: 1.2,
  catalystBaseChips: 18,
  catalystLevelScale: 3.6,
  catalystBaseLevel: 3,
  chainBaseChips: 120,
  perCatalystMult: 0.45,
  perChainMult: 1.0,
  chainExpBase: 1.55,
  spiritInfusedMult: 1.5,
  feverActiveMult: 2.0,
  // Smooth per-Joker resonance amplification (scales naturally with Joker build without step cliffs)
  mulMultJokerFactor: 2.2,
  addMultJokerFactor: 1.55,
  addChipsJokerFactor: 1.25,
} as const;

/**
 * Direct board resonance score awarded on merges that trigger Lv.3+/dark catalysts or chain reactions.
 * Isolated plain merges (0 catalysts and 0 chainDepth) strictly return 0.
 */
export function calculateMergeResonanceScore(params: CalculateMergeResonanceParams): number {
  const {
    resultItemId,
    catalystsTriggered,
    chainDepth,
    jokers = [],
    feverActive = false,
    spiritInfused = false,
  } = params;

  if (catalystsTriggered.length === 0 && chainDepth === 0) {
    return 0;
  }

  const cfg = RESONANCE_SCORING_CONFIG;
  const item = ITEMS_BY_ID[resultItemId];
  const itemBase = item ? item.baseScore : cfg.fallbackItemBase;

  let catalystLevelSum = 0;
  for (const cat of catalystsTriggered) {
    catalystLevelSum +=
      Math.pow(cfg.catalystLevelScale, Math.max(0, cat.level - cfg.catalystBaseLevel)) *
      cfg.catalystBaseChips;
  }

  let jokerAddChips = 0;
  let jokerMult = 1.0;
  for (const jokerId of jokers) {
    const def = JOKERS_BY_ID[jokerId];
    if (!def) continue;
    if (def.boardRule?.kind === 'catalyst_score_boost') {
      jokerAddChips += def.boardRule.addChips ?? 0;
      jokerMult *= def.boardRule.multFactor ?? 1.0;
    } else if (def.effectType === 'mul_mult') {
      jokerMult *= cfg.mulMultJokerFactor;
    } else if (def.effectType === 'add_mult') {
      jokerMult *= cfg.addMultJokerFactor;
    } else {
      jokerMult *= cfg.addChipsJokerFactor;
    }
  }

  const baseChips =
    itemBase * cfg.itemBaseWeight +
    catalystLevelSum +
    chainDepth * cfg.chainBaseChips +
    jokerAddChips;
  const resonanceMult =
    (1 + catalystsTriggered.length * cfg.perCatalystMult + chainDepth * cfg.perChainMult) *
    (chainDepth > 0 ? Math.pow(cfg.chainExpBase, chainDepth) : 1);
  const infuseMult = spiritInfused ? cfg.spiritInfusedMult : 1.0;
  const feverMult = feverActive ? cfg.feverActiveMult : 1.0;

  const raw = baseChips * resonanceMult * infuseMult * feverMult * jokerMult;
  return Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : 0;
}

/**
 * Format large scores safely for Endless mode (K / M / B / T).
 */
export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value) || Number.isNaN(value)) return '0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1)}K`;
  return `${Math.round(value)}`;
}
