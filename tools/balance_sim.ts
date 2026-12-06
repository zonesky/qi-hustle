import {
  ITEMS_BY_ID,
  JOKERS_BY_ID,
  LAYOUTS_BY_ID,
  MAX_JOKER_SLOTS_CAP,
  SPAWNERS_BY_ID,
  STARTERS,
  STARTERS_BY_ID,
  getRecipeUpgradeCost,
} from '../src/data';
import {
  applyAutoMerge,
  applyThunderStrike,
  calculateOrderScore,
  calculateStageSettleGold,
  canFulfillOrder,
  canMergeItems,
  cloneBoard,
  createPrng,
  detectSoftlock,
  findCorridorPath,
  findFulfillableOrderIds,
  findValidMerges,
  formatCompactNumber,
  fulfillOrder,
  generateOrdersForStage,
  getEmptyPlayableCells,
  getNeighbors,
  getOverdraftConfig,
  getPlayableCells,
  getStageConfigForDay,
  initializeStageBoard,
  mergeOrSwapCells,
  moveGoblin,
  recycleCell,
  rollShopJokers,
  spreadToxicMist,
  tapSpawner,
  triggerAhongFlipTable,
} from '../src/engine';
import type { BoardCell, CustomerOrder, PrngState, StarterId } from '../src/types/board';

function parseArgs(argv: string[]): {
  runs: number;
  starter: StarterId | 'all';
  maxDay: number;
} {
  let runs = 1000;
  let starter: StarterId | 'all' = 'all';
  let maxDay = 7;

  for (const arg of argv) {
    if (arg.startsWith('--runs=')) {
      const parsed = Number(arg.slice('--runs='.length));
      if (Number.isFinite(parsed) && parsed > 0) runs = Math.floor(parsed);
    } else if (arg.startsWith('--starter=')) {
      const val = arg.slice('--starter='.length);
      if (val === 'all' || val in STARTERS_BY_ID) {
        starter = val as StarterId | 'all';
      }
    } else if (arg.startsWith('--days=')) {
      const parsed = Number(arg.slice('--days='.length));
      if (Number.isFinite(parsed) && parsed >= 1) maxDay = Math.floor(parsed);
    }
  }

  return { runs, starter, maxDay };
}

function sortJokersOptimal(jokers: string[]): string[] {
  const orderWeight: Record<string, number> = {
    add_chips: 0,
    add_mult: 1,
    mul_mult: 2,
  };
  return [...jokers].sort((a, b) => {
    const ja = JOKERS_BY_ID[a];
    const jb = JOKERS_BY_ID[b];
    return (orderWeight[ja?.effectType ?? 'add_chips'] ?? 0) -
      (orderWeight[jb?.effectType ?? 'add_chips'] ?? 0);
  });
}

function chooseBestMerge(
  board: BoardCell[][],
  orders: CustomerOrder[],
  starterId: StarterId,
  day: number
) {
  const merges = findValidMerges(board);
  if (merges.length === 0) return null;

  const currentCatalysts = getPlayableCells(board).filter((c) => {
    if (!c.itemId || SPAWNERS_BY_ID[c.itemId]) return false;
    const def = ITEMS_BY_ID[c.itemId];
    return Boolean(def && (def.line === 'dark_cuisine' || def.level >= 3));
  }).length;

  const neededCounts = new Map<string, number>();
  for (const o of orders) {
    if (o.fulfilled) continue;
    for (const r of o.requirements) {
      neededCounts.set(r.itemId, (neededCounts.get(r.itemId) ?? 0) + r.count);
    }
  }

  const onBoardCounts = new Map<string, number>();
  for (const c of getPlayableCells(board)) {
    if (c.itemId && !SPAWNERS_BY_ID[c.itemId]) {
      onBoardCounts.set(c.itemId, (onBoardCounts.get(c.itemId) ?? 0) + 1);
    }
  }

  let best: (typeof merges)[0] | null = null;
  let bestScore = -Infinity;

  for (const m of merges) {
    const fromId = board[m.from.row][m.from.col].itemId!;
    const toId = board[m.to.row][m.to.col].itemId!;
    const resItem = ITEMS_BY_ID[m.resultItemId];

    // Avoid consuming items already needed by an active order unless we have surplus
    const fromNeeded = neededCounts.get(fromId) ?? 0;
    const toNeeded = neededCounts.get(toId) ?? 0;
    const fromHave = onBoardCounts.get(fromId) ?? 0;
    const toHave = onBoardCounts.get(toId) ?? 0;

    let score = (resItem?.level ?? 1) * 10;
    if (neededCounts.has(m.resultItemId)) score += 120;
    if (fromId === toId && fromNeeded > 0 && fromHave <= fromNeeded + 1) {
      score -= 200;
    } else if (fromId !== toId) {
      if (fromNeeded > 0 && fromHave <= fromNeeded) score -= 200;
      if (toNeeded > 0 && toHave <= toNeeded) score -= 200;
    }
    if (m.isDarkCuisine) {
      score += starterId === 'starter_dark_alchemy' ? 80 : neededCounts.has(m.resultItemId) ? 80 : -150;
    }

    // Preserve up to 2 Lv.3+ catalysts on Day 6+ unless upgrading for a needed order
    if (day >= 6 && currentCatalysts <= 2 && !neededCounts.has(m.resultItemId)) {
      const fromLv = ITEMS_BY_ID[fromId]?.level ?? 1;
      const toLv = ITEMS_BY_ID[toId]?.level ?? 1;
      if (fromLv >= 3 && toLv >= 3) {
        score -= 180;
      }
    }

    // Value catalyst-adjacent merges (orthogonal Lv.3+ or dark_cuisine around target cell)
    let catalystValue = 0;
    for (const nbr of getNeighbors(board, m.to.row, m.to.col)) {
      if (nbr.row === m.from.row && nbr.col === m.from.col) continue;
      if (!nbr.itemId || nbr.obstacle !== 'NONE' || nbr.isLocked) continue;
      if (SPAWNERS_BY_ID[nbr.itemId]) continue;
      const catDef = ITEMS_BY_ID[nbr.itemId];
      if (!catDef) continue;
      if (catDef.line === 'dark_cuisine' || catDef.level >= 3) {
        catalystValue += 45 + catDef.level * 15;
      }
    }
    score += catalystValue;

    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }

  return bestScore > -100 ? best : null;
}

function chooseBestSpawner(
  board: BoardCell[][],
  orders: CustomerOrder[],
  activeSpawners: Array<'spawner_tea' | 'spawner_alchemy'>
): { row: number; col: number } | null {
  const spawnerCells = getPlayableCells(board).filter(
    (c) =>
      c.itemId !== null &&
      SPAWNERS_BY_ID[c.itemId] &&
      activeSpawners.includes(c.itemId as 'spawner_tea' | 'spawner_alchemy')
  );
  if (spawnerCells.length === 0) return null;
  if (spawnerCells.length === 1) {
    return { row: spawnerCells[0].row, col: spawnerCells[0].col };
  }

  // Focus on completing the quickest/closest order first
  let teaScore = 0;
  let alchemyScore = 0;
  for (const o of orders) {
    const weight = o.slotType === 'quick' ? 3 : o.slotType === 'main' ? 2 : 1;
    for (const req of o.requirements) {
      const def = ITEMS_BY_ID[req.itemId];
      if (!def) continue;
      if (def.line === 'tea') teaScore += weight * (7 - def.level);
      else if (def.line === 'alchemy') alchemyScore += weight * (7 - def.level);
      else if (def.line === 'dark_cuisine') {
        teaScore += weight;
        alchemyScore += weight;
      }
    }
  }

  const preferAlchemy = alchemyScore > teaScore;
  const preferredId = preferAlchemy ? 'spawner_alchemy' : 'spawner_tea';
  const chosen = spawnerCells.find((c) => c.itemId === preferredId) ?? spawnerCells[0];
  return { row: chosen.row, col: chosen.col };
}

function chooseRecycleTarget(
  board: BoardCell[][],
  orders: CustomerOrder[]
): { row: number; col: number } | null {
  const needed = new Set<string>();
  for (const o of orders) {
    for (const r of o.requirements) needed.add(r.itemId);
  }

  const candidates = getPlayableCells(board).filter(
    (c) =>
      c.obstacle === 'NONE' &&
      !c.isLocked &&
      c.itemId !== null &&
      !SPAWNERS_BY_ID[c.itemId]
  );
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const aNeeded = needed.has(a.itemId!) ? 1 : 0;
    const bNeeded = needed.has(b.itemId!) ? 1 : 0;
    if (aNeeded !== bNeeded) return aNeeded - bNeeded;
    const lvA = ITEMS_BY_ID[a.itemId!]?.level ?? 1;
    const lvB = ITEMS_BY_ID[b.itemId!]?.level ?? 1;
    return lvA - lvB;
  });

  return { row: candidates[0].row, col: candidates[0].col };
}

/**
 * If no corridor merge is currently reachable, try moving a blocking item to an empty cell
 * or doing a 1-tile adjacent swap so two mergeable items become connected.
 */
function tryUnblockCorridorMove(
  board: BoardCell[][],
  prng: PrngState,
  starterId: StarterId
): { board: BoardCell[][]; prng: PrngState } | null {
  const unlocked = getPlayableCells(board).filter(
    (c) => c.obstacle === 'NONE' && !c.isLocked && c.itemId !== null && !SPAWNERS_BY_ID[c.itemId]
  );

  // Check if any mergeable pair exists on the board that is currently blocked
  let hasBlockedPair = false;
  for (let i = 0; i < unlocked.length && !hasBlockedPair; i++) {
    for (let j = i + 1; j < unlocked.length; j++) {
      if (canMergeItems(unlocked[i].itemId!, unlocked[j].itemId!).canMerge) {
        hasBlockedPair = true;
        break;
      }
    }
  }
  if (!hasBlockedPair) return null;

  const empties = getEmptyPlayableCells(board);
  // 1. Try moving an item to an empty cell if it unlocks a valid merge
  for (const itemCell of unlocked) {
    for (const emptyCell of empties) {
      if (
        findCorridorPath(
          board,
          { row: itemCell.row, col: itemCell.col },
          { row: emptyCell.row, col: emptyCell.col }
        )
      ) {
        const res = mergeOrSwapCells({
          board,
          fromRow: itemCell.row,
          fromCol: itemCell.col,
          toRow: emptyCell.row,
          toCol: emptyCell.col,
          prng,
          starterId,
        });
        if (res.success && findValidMerges(res.board).length > 0) {
          return { board: res.board, prng: res.prng };
        }
      }
    }
  }

  // 2. Try an adjacent 1-tile swap if it unlocks a valid merge
  for (const itemCell of unlocked) {
    for (const nbr of getNeighbors(board, itemCell.row, itemCell.col)) {
      if (nbr.obstacle !== 'NONE' || nbr.isLocked || !nbr.itemId) continue;
      const res = mergeOrSwapCells({
        board,
        fromRow: itemCell.row,
        fromCol: itemCell.col,
        toRow: nbr.row,
        toCol: nbr.col,
        prng,
        starterId,
      });
      if (res.success && findValidMerges(res.board).length > 0) {
        return { board: res.board, prng: res.prng };
      }
    }
  }

  return null;
}

/**
 * Move one item of a mergeable pair to an empty cell adjacent to a Lv.3+ catalyst
 * so the subsequent merge triggers adjacency resonance (simulating real player positioning).
 */
function tryPositionMergeNearCatalyst(
  board: BoardCell[][],
  prng: PrngState,
  starterId: StarterId
): { board: BoardCell[][]; prng: PrngState } | null {
  const merges = findValidMerges(board);
  if (merges.length === 0) return null;

  // Check if any existing merge already touches a catalyst
  for (const m of merges) {
    for (const nbr of getNeighbors(board, m.to.row, m.to.col)) {
      if (nbr.row === m.from.row && nbr.col === m.from.col) continue;
      if (!nbr.itemId || nbr.obstacle !== 'NONE' || nbr.isLocked || SPAWNERS_BY_ID[nbr.itemId]) continue;
      const def = ITEMS_BY_ID[nbr.itemId];
      if (def && (def.line === 'dark_cuisine' || def.level >= 3)) {
        return null;
      }
    }
  }

  // Find empty cells adjacent to any Lv.3+ / dark_cuisine catalyst
  const catalystEmptyTargets: BoardCell[] = [];
  for (const cell of getPlayableCells(board)) {
    if (!cell.itemId || cell.obstacle !== 'NONE' || cell.isLocked || SPAWNERS_BY_ID[cell.itemId]) continue;
    const def = ITEMS_BY_ID[cell.itemId];
    if (!def || (def.line !== 'dark_cuisine' && def.level < 3)) continue;
    for (const nbr of getNeighbors(board, cell.row, cell.col)) {
      if (nbr.obstacle === 'NONE' && !nbr.isLocked && nbr.itemId === null) {
        catalystEmptyTargets.push(nbr);
      }
    }
  }
  if (catalystEmptyTargets.length === 0) return null;

  for (const m of merges) {
    for (const target of catalystEmptyTargets) {
      if (
        findCorridorPath(
          board,
          { row: m.to.row, col: m.to.col },
          { row: target.row, col: target.col }
        )
      ) {
        const moveRes = mergeOrSwapCells({
          board,
          fromRow: m.to.row,
          fromCol: m.to.col,
          toRow: target.row,
          toCol: target.col,
          prng,
          starterId,
        });
        if (moveRes.success) {
          return { board: moveRes.board, prng: moveRes.prng };
        }
      }
    }
  }
  return null;
}

interface SimRunResult {
  clearedDays: number;
  softlocked: boolean;
  finalScore: number;
  totalStageScore: number;
  totalResonanceScore: number;
}

function simulateRun(seed: string, starterId: StarterId, maxDay: number): SimRunResult {
  let prng: PrngState = createPrng(seed);
  const starter = STARTERS_BY_ID[starterId];

  let jokers: string[] = [];
  let shopGold = 4;
  const recipeLevels: Record<string, number> = {};
  let prdByproductMisses = 0;
  let prdShopRerollMisses = 0;
  let clearedDays = 0;
  let lastScore = 0;
  let totalStageScore = 0;
  let totalResonanceScore = 0;

  for (let day = 1; day <= maxDay; day++) {
    const stage = getStageConfigForDay(day);
    const layout = LAYOUTS_BY_ID[stage.layoutId];
    const effectiveSpawners = stage.activeSpawners.filter((s) =>
      starter.activeSpawners.includes(s)
    );

    const init = initializeStageBoard({
      layout,
      activeSpawners: effectiveSpawners,
      starterId,
      prng,
    });
    let board = init.board;
    prng = init.prng;

    const orderInit = generateOrdersForStage({
      day,
      activeSpawners: effectiveSpawners,
      prng,
    });
    let orders = orderInit.orders;
    prng = orderInit.nextPrng;

    let stepsLeft = stage.maxSteps;
    let stageScore = 0;
    let resonanceScore = 0;
    let stepRefundsThisStage = 0;
    let feverCharge = 0;
    let flipTableUsed = false;
    let stepsTaken = 0;
    let safetyIter = 0;
    let rearrangesSinceStep = 0;

    while (safetyIter < 500) {
      safetyIter++;
      const isFeverActive = feverCharge >= 100;

      // 1. Fulfill highest-scoring ready order (unless we should keep at least 1-2 Lv.3+ catalysts on board as engine)
      const fulfillableIds = findFulfillableOrderIds(board, orders);
      if (fulfillableIds.length > 0) {
        const minCatalystsToKeep = day >= 6 ? 2 : 0;
        const currentCatalysts = getPlayableCells(board).filter((c) => {
          if (!c.itemId || SPAWNERS_BY_ID[c.itemId]) return false;
          const def = ITEMS_BY_ID[c.itemId];
          return Boolean(def && (def.line === 'dark_cuisine' || def.level >= 3));
        }).length;

        let bestOrderId: string | null = null;
        let bestOrderScore = -1;
        for (const oid of fulfillableIds) {
          const order = orders.find((o) => o.id === oid)!;
          const check = canFulfillOrder(board, order);
          const preview = calculateOrderScore({
            order,
            matchedCells: check.matchedCells,
            board,
            jokers,
            recipeLevels,
            starterId,
            stepsLeft,
            isFeverActive,
            prng,
          });
          const consumedCatalysts = check.matchedCells.filter((c) => {
            if (!c.itemId) return false;
            const def = ITEMS_BY_ID[c.itemId];
            return Boolean(def && (def.line === 'dark_cuisine' || def.level >= 3));
          }).length;
          const clearsStage = stageScore + preview.breakdown.finalScore >= stage.targetScore;
          const keepsEngine =
            currentCatalysts - consumedCatalysts >= minCatalystsToKeep ||
            stepsLeft <= 1 ||
            getEmptyPlayableCells(board).length <= 3;

          if ((clearsStage || keepsEngine) && preview.breakdown.finalScore > bestOrderScore) {
            bestOrderScore = preview.breakdown.finalScore;
            bestOrderId = oid;
          }
        }

        if (bestOrderId) {
          const res = fulfillOrder({
            board,
            orders,
            orderId: bestOrderId,
            day,
            activeSpawners: effectiveSpawners,
            jokers,
            recipeLevels,
            starterId,
            stepsLeft,
            isFeverActive,
            prng,
          });
          if (res.success && res.breakdown) {
            board = res.board;
            orders = res.orders;
            prng = res.prng;
            stageScore += res.breakdown.finalScore;
            if (isFeverActive) feverCharge = 0;
            continue;
          }
        }
      }

      // 2. Merge best pair (0 steps) — on Day 6+, position a merge next to a catalyst if possible
      if (day >= 6 && rearrangesSinceStep < 2) {
        const positioned = tryPositionMergeNearCatalyst(board, prng, starterId);
        if (positioned) {
          board = positioned.board;
          prng = positioned.prng;
          rearrangesSinceStep++;
          continue;
        }
      }
      const bestMerge = chooseBestMerge(board, orders, starterId, day);
      if (bestMerge) {
        const res = mergeOrSwapCells({
          board,
          fromRow: bestMerge.from.row,
          fromCol: bestMerge.from.col,
          toRow: bestMerge.to.row,
          toCol: bestMerge.to.col,
          prng,
          starterId,
          jokers,
          stepRefundsThisStage,
          feverActive: isFeverActive,
        });
        if (res.success) {
          board = res.board;
          prng = res.prng;
          stageScore += res.mergeScoreDelta;
          resonanceScore += res.mergeScoreDelta;
          stepsLeft += res.stepRefunded;
          stepRefundsThisStage += res.stepRefunded;
          feverCharge = Math.min(100, feverCharge + res.feverDelta);
          continue;
        }
      }

      // 2b. If no corridor merge is reachable, try moving a blocker or adjacent swap
      if (rearrangesSinceStep < 2) {
        const unblocked = tryUnblockCorridorMove(board, prng, starterId);
        if (unblocked) {
          board = unblocked.board;
          prng = unblocked.prng;
          rearrangesSinceStep++;
          continue;
        }
      }

      // 3. Check softlock / 0-step settlement
      const { maxOverdraftSteps } = getOverdraftConfig(jokers);
      const effectiveMaxOverdraft =
        day >= 6 && stageScore < stage.targetScore ? maxOverdraftSteps : 0;
      const softlock = detectSoftlock({
        board,
        orders,
        stepsLeft,
        flipTableUsed,
        maxOverdraftSteps: effectiveMaxOverdraft,
      });

      if (softlock.status === 'RECYCLE_RECOMMENDED') {
        const target = chooseRecycleTarget(board, orders);
        if (target) {
          const rec = recycleCell(board, target.row, target.col);
          if (rec.success) {
            board = rec.board;
            shopGold += rec.goldEarned;
            continue;
          }
        }
      } else if (softlock.status === 'FLIP_TABLE_TRIGGERED') {
        const flipped = triggerAhongFlipTable(board);
        board = flipped.board;
        flipTableUsed = true;
        continue;
      } else if (softlock.status === 'HARD_LOCKED') {
        return {
          clearedDays,
          softlocked: true,
          finalScore: stageScore,
          totalStageScore: totalStageScore + stageScore,
          totalResonanceScore: totalResonanceScore + resonanceScore,
        };
      }

      if (softlock.shouldSettleStage || stepsLeft <= -effectiveMaxOverdraft) {
        break;
      }

      // 4. Tap best spawner (-1 step)
      const spawnerCoord = chooseBestSpawner(board, orders, effectiveSpawners);
      if (!spawnerCoord) break;

      const tapRes = tapSpawner({
        board,
        row: spawnerCoord.row,
        col: spawnerCoord.col,
        stepsLeft,
        prng,
        prdByproductMisses,
        starterId,
        maxOverdraftSteps: effectiveMaxOverdraft,
      });

      if (!tapRes.success) {
        // If board is full, recycle lowest item
        if (tapRes.reason === 'BOARD_FULL') {
          const target = chooseRecycleTarget(board, orders);
          if (target) {
            const rec = recycleCell(board, target.row, target.col);
            if (rec.success) {
              board = rec.board;
              shopGold += rec.goldEarned;
              continue;
            }
          }
        }
        break;
      }

      board = tapRes.board;
      stepsLeft = tapRes.stepsLeft;
      prdByproductMisses = tapRes.prdByproductMisses;
      prng = tapRes.prng;
      stepsTaken++;
      rearrangesSinceStep = 0;

      // Periodic starter / stage mechanics
      if (
        (starter.thunderIntervalSteps && stepsTaken % starter.thunderIntervalSteps === 0) ||
        (stage.mechanics.hasThunderStrikes && stepsTaken % 6 === 0)
      ) {
        const thunder = applyThunderStrike(board, prng);
        board = thunder.board;
        prng = thunder.prng;
      }

      if (stage.mechanics.hasToxicMist && stepsTaken % 5 === 0) {
        const mist = spreadToxicMist(board, prng);
        board = mist.board;
        prng = mist.prng;
      }

      if (stage.mechanics.hasMovingGoblin && stepsTaken % 4 === 0) {
        const goblin = moveGoblin(board, prng);
        board = goblin.board;
        prng = goblin.prng;
      }

      if (starter.autoMergeIntervalSteps && stepsTaken % starter.autoMergeIntervalSteps === 0) {
        const autoRes = applyAutoMerge(board);
        board = autoRes.board;
        stageScore += autoRes.bonusScore;
      }

      if (jokers.includes('joker_danny_cats') && stepsTaken % 5 === 0) {
        const dannyRes = applyAutoMerge(board, 2);
        board = dannyRes.board;
        stageScore += dannyRes.bonusScore;
      }
    }

    lastScore = stageScore;
    totalStageScore += stageScore;
    totalResonanceScore += resonanceScore;
    if (stageScore < stage.targetScore) {
      break;
    }

    clearedDays = day;

    // Shop phase between days
    if (day < maxDay) {
      const goldRes = calculateStageSettleGold({
        currentGold: shopGold,
        stepsLeft,
      });
      shopGold = goldRes.nextShopGold;

      const shopRoll = rollShopJokers({
        prng,
        preferredLine: starter.preferredLine,
        ownedJokers: jokers,
        prdShopRerollMisses,
        day,
      });
      prng = shopRoll.prng;
      prdShopRerollMisses = shopRoll.prdShopRerollMisses;

      // Buy affordable Jokers into slots (prefer filling slots efficiently)
      const sortedOffers = [...shopRoll.offers].sort((a, b) => a.costGold - b.costGold);
      for (const offer of sortedOffers) {
        if (jokers.length >= MAX_JOKER_SLOTS_CAP) break;
        if (!jokers.includes(offer.id) && shopGold >= offer.costGold) {
          jokers.push(offer.id);
          shopGold -= offer.costGold;
        }
      }
      jokers = sortJokersOptimal(jokers);

      // Upgrade recipe lines if gold remains
      const upgradeLines: Array<'tea' | 'alchemy'> =
        starterId === 'starter_boba_king' ? ['tea'] : ['tea', 'alchemy'];
      for (const line of upgradeLines) {
        const currentLv = recipeLevels[line] ?? 1;
        const cost = getRecipeUpgradeCost(line, currentLv);
        if (shopGold >= cost && currentLv < 6) {
          const prefix = line === 'tea' ? 'tea_' : 'alchemy_';
          for (let lv = 1; lv <= 6; lv++) {
            const id = `${prefix}${lv}`;
            recipeLevels[id] = (recipeLevels[id] ?? 1) + 1;
          }
          recipeLevels[line] = currentLv + 1;
          shopGold -= cost;
        }
      }
    }
  }

  return {
    clearedDays,
    softlocked: false,
    finalScore: lastScore,
    totalStageScore,
    totalResonanceScore,
  };
}

function main() {
  const { runs, starter, maxDay } = parseArgs(process.argv.slice(2));
  const starterList: StarterId[] =
    starter === 'all' ? STARTERS.map((s) => s.id) : [starter];

  let totalRuns = 0;
  let totalSoftlocks = 0;
  let totalDay1to3Clears = 0;
  let totalDay5Clears = 0;
  let totalDay7Clears = 0;
  let grandTotalStageScore = 0;
  let grandTotalResonanceScore = 0;
  let hasNonFinite = false;

  console.log(`=== Qi Hustle Headless Balance Sim ===`);
  console.log(`Runs per starter: ${runs} | Max Day: ${maxDay} | Starters: ${starterList.join(', ')}\n`);

  for (const sId of starterList) {
    let softlocks = 0;
    let d3Clears = 0;
    let d5Clears = 0;
    let d7Clears = 0;
    let maxScore = 0;
    let starterStageScore = 0;
    let starterResonanceScore = 0;

    for (let i = 0; i < runs; i++) {
      const res = simulateRun(`sim_${sId}_${i}`, sId, maxDay);
      if (!Number.isFinite(res.finalScore) || !Number.isFinite(res.totalStageScore) || !Number.isFinite(res.totalResonanceScore)) {
        hasNonFinite = true;
      }
      if (res.softlocked) softlocks++;
      if (res.clearedDays >= Math.min(3, maxDay)) d3Clears++;
      if (res.clearedDays >= Math.min(5, maxDay)) d5Clears++;
      if (res.clearedDays >= Math.min(7, maxDay)) d7Clears++;
      if (res.finalScore > maxScore) maxScore = res.finalScore;
      starterStageScore += res.totalStageScore;
      starterResonanceScore += res.totalResonanceScore;
    }

    totalRuns += runs;
    totalSoftlocks += softlocks;
    totalDay1to3Clears += d3Clears;
    totalDay5Clears += d5Clears;
    totalDay7Clears += d7Clears;
    grandTotalStageScore += starterStageScore;
    grandTotalResonanceScore += starterResonanceScore;

    const resShare =
      starterStageScore > 0 ? (starterResonanceScore / starterStageScore) * 100 : 0;

    console.log(
      `[${sId}] Softlock: ${((softlocks / runs) * 100).toFixed(1)}% | ` +
        `Day1-3 Clear: ${((d3Clears / runs) * 100).toFixed(1)}% | ` +
        `Day5 Clear: ${((d5Clears / runs) * 100).toFixed(1)}% | ` +
        `Day7 Clear: ${((d7Clears / runs) * 100).toFixed(1)}% | ` +
        `Resonance Share: ${resShare.toFixed(1)}% | ` +
        `Peak Score: ${formatCompactNumber(maxScore)}`
    );
  }

  const softlockRate = (totalSoftlocks / totalRuns) * 100;
  const d3Rate = (totalDay1to3Clears / totalRuns) * 100;
  const d5Rate = (totalDay5Clears / totalRuns) * 100;
  const d7Rate = (totalDay7Clears / totalRuns) * 100;
  const mergeResonanceShare =
    grandTotalStageScore > 0 ? (grandTotalResonanceScore / grandTotalStageScore) * 100 : 0;

  console.log('\n--- Aggregate KPIs ---');
  console.log(`Total Runs: ${totalRuns}`);
  console.log(`Softlock Rate: ${softlockRate.toFixed(1)}% (Target: 0.0%)`);
  console.log(`Day 1-3 Clear Rate: ${d3Rate.toFixed(1)}% (Target: > 90%)`);
  console.log(`Day 5 Clear Rate: ${d5Rate.toFixed(1)}% (Target: 50% - 65%)`);
  console.log(`Day 7 Clear Rate: ${d7Rate.toFixed(1)}% (Target: 25% - 40%)`);
  console.log(`mergeResonanceShare: ${mergeResonanceShare.toFixed(1)}%`);

  if (hasNonFinite || softlockRate > 0 || d3Rate <= 90) {
    console.error('\nKPI CHECK FAILED!');
    process.exit(1);
  }
  console.log('\nKPI CHECK PASSED!');
}

main();
