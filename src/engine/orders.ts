import { ITEMS, ITEMS_BY_ID, JOKERS, SPAWNERS_BY_ID } from '../data';
import type {
  BoardCell,
  CustomerOrder,
  GridCoord,
  ItemLine,
  JokerDefinition,
  OrderRequirement,
  OrderSlotType,
  PrngState,
  ScoreBreakdown,
  StarterId,
} from '../types/board';
import { cloneBoard, getPlayableCells } from './board';
import { nextFloat, pickOne, shuffleArray } from './prng';
import { calculateOrderScore } from './scoring';

const CUSTOMERS = [
  { id: 'cust_outer_disciple', name: '早八外門修士' },
  { id: 'cust_sword_immortal', name: '高冷脫髮劍仙' },
  { id: 'cust_landlady', name: '包租婆靈龜' },
  { id: 'cust_dandan', name: '金主旦旦' },
  { id: 'cust_mimi', name: '微醺米米' },
  { id: 'cust_danny', name: '愛貓丹尼' },
  { id: 'cust_delivery', name: '飛劍外送員' },
] as const;

export function getAllowedItemLines(
  activeSpawners: Array<'spawner_tea' | 'spawner_alchemy'>
): ItemLine[] {
  const lines: ItemLine[] = [];
  if (activeSpawners.includes('spawner_tea')) lines.push('tea');
  if (activeSpawners.includes('spawner_alchemy')) lines.push('alchemy');
  if (
    activeSpawners.includes('spawner_tea') &&
    activeSpawners.includes('spawner_alchemy')
  ) {
    lines.push('dark_cuisine');
  }
  return lines;
}

function getItemsByLineAndLevel(line: ItemLine, minLevel: number, maxLevel: number) {
  return ITEMS.filter(
    (it) => it.line === line && it.level >= minLevel && it.level <= maxLevel
  );
}

export function generateOrderForSlot(params: {
  slotType: OrderSlotType;
  day: number;
  activeSpawners: Array<'spawner_tea' | 'spawner_alchemy'>;
  prng: PrngState;
  orderIndex?: number;
}): { order: CustomerOrder; nextPrng: PrngState } {
  const { slotType, day, activeSpawners, prng, orderIndex = 0 } = params;
  const allowedLines = getAllowedItemLines(activeSpawners);
  const baseLines = allowedLines.filter((l) => l === 'tea' || l === 'alchemy');
  const safeBaseLines: ItemLine[] = baseLines.length > 0 ? baseLines : ['tea'];

  let currentPrng = prng;
  const { item: customer, nextPrng: p1 } = pickOne(currentPrng, CUSTOMERS);
  currentPrng = p1;

  const requirements: OrderRequirement[] = [];
  let bonusChips = 0;

  if (slotType === 'quick') {
    const { item: line, nextPrng: p2 } = pickOne(currentPrng, safeBaseLines);
    currentPrng = p2;
    const pool = getItemsByLineAndLevel(line, 2, 3);
    const { item: chosen, nextPrng: p3 } = pickOne(currentPrng, pool);
    currentPrng = p3;
    requirements.push({ itemId: chosen.id, count: 1 });
    bonusChips = 15 + day * 5;
  } else if (slotType === 'main') {
    const { item: line, nextPrng: p2 } = pickOne(currentPrng, safeBaseLines);
    currentPrng = p2;
    const targetLevel = day <= 2 ? 3 : day <= 5 ? 4 : 5;
    const pool = getItemsByLineAndLevel(line, targetLevel, targetLevel);
    const { item: chosen, nextPrng: p3 } = pickOne(currentPrng, pool);
    currentPrng = p3;
    requirements.push({ itemId: chosen.id, count: 1 });
    bonusChips = 30 + day * 10;
  } else {
    // bounty slot
    const canDark = allowedLines.includes('dark_cuisine');
    if (day >= 4 && canDark) {
      const darkPool = ITEMS.filter((it) => it.line === 'dark_cuisine');
      const { item: chosen, nextPrng: p2 } = pickOne(currentPrng, darkPool);
      currentPrng = p2;
      requirements.push({ itemId: chosen.id, count: 1 });
      bonusChips = 60 + day * 15;
    } else {
      const { item: lineA, nextPrng: p2 } = pickOne(currentPrng, safeBaseLines);
      currentPrng = p2;
      const { item: lineB, nextPrng: p3 } = pickOne(currentPrng, safeBaseLines);
      currentPrng = p3;
      const maxLv = day <= 2 ? 2 : 3;
      const poolA = getItemsByLineAndLevel(lineA, 2, maxLv);
      const poolB = getItemsByLineAndLevel(lineB, 2, maxLv);
      const { item: itemA, nextPrng: p4 } = pickOne(currentPrng, poolA);
      currentPrng = p4;
      const { item: itemB, nextPrng: p5 } = pickOne(currentPrng, poolB);
      currentPrng = p5;

      if (itemA.id === itemB.id) {
        requirements.push({ itemId: itemA.id, count: 2 });
      } else {
        requirements.push({ itemId: itemA.id, count: 1 });
        requirements.push({ itemId: itemB.id, count: 1 });
      }
      bonusChips = 45 + day * 10;
    }
  }

  let rushStepsLeft: number | undefined;
  let rushMult: number | undefined;
  if (day >= 2 && slotType === 'quick') {
    const { value, nextPrng: pRush } = nextFloat(currentPrng);
    currentPrng = pRush;
    if (value < 0.55) {
      rushStepsLeft = 5;
      rushMult = 1.5;
    }
  } else if (day >= 3 && slotType === 'main') {
    const { value, nextPrng: pRush } = nextFloat(currentPrng);
    currentPrng = pRush;
    if (value < 0.35) {
      rushStepsLeft = 6;
      rushMult = 1.5;
    }
  }

  return {
    order: {
      id: `order_d${day}_${slotType}_${currentPrng.calls}_${orderIndex}`,
      slotType,
      customerId: customer.id,
      customerName: customer.name,
      requirements,
      bonusChips,
      fulfilled: false,
      ...(rushStepsLeft !== undefined ? { rushStepsLeft, rushMult } : {}),
    },
    nextPrng: currentPrng,
  };
}

/**
 * Decrement active rush order step timers by 1; gracefully downgrade to normal order at 0.
 */
export function tickOrderRushTimers(orders: CustomerOrder[]): CustomerOrder[] {
  return orders.map((order) => {
    if (order.rushStepsLeft === undefined || order.rushStepsLeft <= 0) {
      return order;
    }
    const nextSteps = order.rushStepsLeft - 1;
    if (nextSteps <= 0) {
      const { rushStepsLeft: _rsl, rushMult: _rm, ...rest } = order;
      return rest;
    }
    return {
      ...order,
      rushStepsLeft: nextSteps,
    };
  });
}

/**
 * Generate the 3-slot order board for a stage.
 */
export function generateOrdersForStage(params: {
  day: number;
  activeSpawners: Array<'spawner_tea' | 'spawner_alchemy'>;
  prng: PrngState;
}): { orders: CustomerOrder[]; nextPrng: PrngState } {
  const slots: OrderSlotType[] = ['quick', 'main', 'bounty'];
  const orders: CustomerOrder[] = [];
  let currentPrng = params.prng;

  for (let i = 0; i < slots.length; i++) {
    const res = generateOrderForSlot({
      slotType: slots[i],
      day: params.day,
      activeSpawners: params.activeSpawners,
      prng: currentPrng,
      orderIndex: i,
    });
    orders.push(res.order);
    currentPrng = res.nextPrng;
  }

  return { orders, nextPrng: currentPrng };
}

/**
 * Compute the terrain/infusion multiplier of a single board cell for value-based auto-pick.
 */
export function getCellValueMultiplier(cell: BoardCell): number {
  let mult = 1.0;
  if (cell.spiritInfused) {
    mult *= 1.5;
  }
  if (
    cell.terrain === 'TOXIC_MIST' &&
    cell.itemId &&
    ITEMS_BY_ID[cell.itemId]?.line === 'dark_cuisine'
  ) {
    mult *= 3.0;
  }
  return mult;
}

/**
 * Check if an order can be fulfilled using unlocked items on playable cells.
 * When preferredCell is provided, that cell must be a valid non-spawner item needed by the order
 * and is consumed first; remaining requirements pick the highest-value cells deterministically.
 */
export function canFulfillOrder(
  board: BoardCell[][],
  order: CustomerOrder,
  preferredCell?: GridCoord | null
): {
  canFulfill: boolean;
  matchedCells: BoardCell[];
} {
  if (order.fulfilled) {
    return { canFulfill: false, matchedCells: [] };
  }

  const available = getPlayableCells(board).filter(
    (c) =>
      c.obstacle === 'NONE' &&
      !c.isLocked &&
      c.itemId !== null &&
      !SPAWNERS_BY_ID[c.itemId]
  );

  const usedCoords = new Set<string>();
  const matchedCells: BoardCell[] = [];
  const remainingByReq = order.requirements.map((req) => ({
    itemId: req.itemId,
    needed: req.count,
  }));

  if (preferredCell) {
    const pref = available.find(
      (c) => c.row === preferredCell.row && c.col === preferredCell.col
    );
    if (!pref || !pref.itemId) {
      return { canFulfill: false, matchedCells: [] };
    }
    const matchingReq = remainingByReq.find(
      (r) => r.itemId === pref.itemId && r.needed > 0
    );
    if (!matchingReq) {
      return { canFulfill: false, matchedCells: [] };
    }
    usedCoords.add(`${pref.row},${pref.col}`);
    matchedCells.push(pref);
    matchingReq.needed -= 1;
  }

  for (const req of remainingByReq) {
    if (req.needed <= 0) continue;
    const candidates = available
      .filter((cell) => {
        const key = `${cell.row},${cell.col}`;
        return !usedCoords.has(key) && cell.itemId === req.itemId;
      })
      .sort((a, b) => {
        const diff = getCellValueMultiplier(b) - getCellValueMultiplier(a);
        if (diff !== 0) return diff;
        if (a.row !== b.row) return a.row - b.row;
        return a.col - b.col;
      });

    if (candidates.length < req.needed) {
      return { canFulfill: false, matchedCells: [] };
    }

    for (let i = 0; i < req.needed; i++) {
      const cell = candidates[i];
      usedCoords.add(`${cell.row},${cell.col}`);
      matchedCells.push(cell);
    }
  }

  return { canFulfill: true, matchedCells };
}

export interface FulfillOrderResult {
  success: boolean;
  board: BoardCell[][];
  orders: CustomerOrder[];
  breakdown: ScoreBreakdown | null;
  prng: PrngState;
}

/**
 * Fulfill a customer order (0 steps), score via Joker pipeline, and refresh the slot.
 */
export function fulfillOrder(params: {
  board: BoardCell[][];
  orders: CustomerOrder[];
  orderId: string;
  day: number;
  activeSpawners: Array<'spawner_tea' | 'spawner_alchemy'>;
  jokers: string[];
  recipeLevels: Record<string, number>;
  starterId: StarterId;
  stepsLeft: number;
  isFeverActive: boolean;
  coopResonanceMult?: number;
  preferredCell?: GridCoord | null;
  prng: PrngState;
}): FulfillOrderResult {
  const targetOrder = params.orders.find((o) => o.id === params.orderId);
  if (!targetOrder) {
    return {
      success: false,
      board: params.board,
      orders: params.orders,
      breakdown: null,
      prng: params.prng,
    };
  }

  const check = canFulfillOrder(params.board, targetOrder, params.preferredCell);
  if (!check.canFulfill) {
    return {
      success: false,
      board: params.board,
      orders: params.orders,
      breakdown: null,
      prng: params.prng,
    };
  }

  const scoreRes = calculateOrderScore({
    order: targetOrder,
    matchedCells: check.matchedCells,
    board: params.board,
    jokers: params.jokers,
    recipeLevels: params.recipeLevels,
    starterId: params.starterId,
    stepsLeft: params.stepsLeft,
    isFeverActive: params.isFeverActive,
    coopResonanceMult: params.coopResonanceMult,
    prng: params.prng,
  });

  const nextBoard = cloneBoard(params.board);
  for (const cell of check.matchedCells) {
    nextBoard[cell.row][cell.col].itemId = null;
    nextBoard[cell.row][cell.col].spiritInfused = false;
  }

  const replacement = generateOrderForSlot({
    slotType: targetOrder.slotType,
    day: params.day,
    activeSpawners: params.activeSpawners,
    prng: scoreRes.nextPrng,
  });

  const nextOrders = params.orders.map((o) =>
    o.id === params.orderId ? replacement.order : o
  );

  return {
    success: true,
    board: nextBoard,
    orders: nextOrders,
    breakdown: scoreRes.breakdown,
    prng: replacement.nextPrng,
  };
}

/**
 * Roll shop Jokers with PRD guarantee:
 * If 2 consecutive rolls had no Joker matching preferredLine, the 3rd roll guarantees at least 1.
 */
export function rollShopJokers(params: {
  prng: PrngState;
  preferredLine: 'tea' | 'alchemy' | 'dark_cuisine' | 'any';
  ownedJokers: string[];
  prdShopRerollMisses: number;
  count?: number;
}): {
  offers: JokerDefinition[];
  prdShopRerollMisses: number;
  prng: PrngState;
} {
  const count = params.count ?? 3;
  const available = JOKERS.filter((j) => !params.ownedJokers.includes(j.id));
  const pool = available.length >= count ? available : [...JOKERS];

  const { items: shuffled, nextPrng } = shuffleArray(params.prng, pool);
  let offers = shuffled.slice(0, count);

  const isPreferred = (j: JokerDefinition) =>
    params.preferredLine === 'any' || j.preferredLine === params.preferredLine;

  let hasPreferred = offers.some(isPreferred);

  if (!hasPreferred && params.prdShopRerollMisses >= 2) {
    const preferredPool = pool.filter(isPreferred);
    if (preferredPool.length > 0) {
      offers = [preferredPool[0], ...offers.slice(1)];
      hasPreferred = true;
    }
  }

  return {
    offers,
    prdShopRerollMisses: hasPreferred ? 0 : params.prdShopRerollMisses + 1,
    prng: nextPrng,
  };
}

export function getItemNameForDisplay(itemId: string): string {
  return ITEMS_BY_ID[itemId]?.name ?? itemId;
}
