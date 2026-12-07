import {
  ITEMS_BY_ID,
  JOKERS_BY_ID,
  LAYOUTS_BY_ID,
  SPAWNERS_BY_ID,
  STARTERS,
  STARTERS_BY_ID,
  getRecipeUpgradeCost,
} from '../src/data';
import {
  FEVER_CONFIG,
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
  findMergeGroupClusters,
  findValidMerges,
  formatCompactNumber,
  fulfillOrder,
  generateOrdersForStage,
  getComboMultiplier,
  getEmptyPlayableCells,
  getNeighbors,
  getOrderComboIncrement,
  getPlayableCells,
  getStageConfigForDay,
  initializeStageBoard,
  moveGoblin,
  recycleCell,
  resolveSpawnerTapCombo,
  rollShopJokers,
  spreadToxicMist,
  tapSpawner,
  tickBoardTerrainCooldowns,
  triggerAhongFlipTable,
  triggerMergeGroupCluster,
  mergeOrSwapCells,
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
  starterId: StarterId
) {
  const merges = findValidMerges(board);
  if (merges.length === 0) return null;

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
  starterId: StarterId,
  freeMovesLeft: number,
  stepsLeft: number
): { board: BoardCell[][]; prng: PrngState; usedFreeMove: boolean; stepCost: number } | null {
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
          freeMovesLeft,
          stepsLeft,
        });
        if (res.success && findValidMerges(res.board).length > 0) {
          return {
            board: res.board,
            prng: res.prng,
            usedFreeMove: Boolean(res.usedFreeMove),
            stepCost: res.stepCost ?? 0,
          };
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
        freeMovesLeft,
        stepsLeft,
      });
      if (res.success && findValidMerges(res.board).length > 0) {
        return {
          board: res.board,
          prng: res.prng,
          usedFreeMove: Boolean(res.usedFreeMove),
          stepCost: res.stepCost ?? 0,
        };
      }
    }
  }

  return null;
}

interface SimRunResult {
  clearedDays: number;
  softlocked: boolean;
  finalScore: number;
  mergeScoreTotal: number;
  totalScoreAllDays: number;
  maxComboSum: number;
  stagesPlayed: number;
  hasInvalidNumber: boolean;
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
  let mergeScoreTotal = 0;
  let totalScoreAllDays = 0;
  let maxComboSum = 0;
  let stagesPlayed = 0;
  let hasInvalidNumber = false;

  for (let day = 1; day <= maxDay; day++) {
    stagesPlayed++;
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
    let stageMergeScore = 0;
    let comboCount = 0;
    let stepRefundsThisStage = 0;
    let maxComboThisStage = 0;
    let feverCharge = 0;
    let feverFreeSpawnsLeft = 0;
    let feverActionsLeft = 0;
    let flipTableUsed = false;
    let stepsTaken = 0;
    let safetyIter = 0;
    let rearrangesSinceStep = 0;
    let freeMovesLeft = 3;

    while (safetyIter < 500) {
      safetyIter++;
      if (feverActionsLeft <= 0 && feverCharge >= 100) {
        feverCharge = 0;
        feverFreeSpawnsLeft = FEVER_CONFIG.maxFreeSpawns;
        feverActionsLeft = 14;
      }
      const isFeverActive = feverActionsLeft > 0;
      const emptyCount = getEmptyPlayableCells(board).length;
      const currentComboMult = getComboMultiplier(comboCount, jokers);

      // Combo Chain bot strategy:
      // While comboCount === 0 and board still has plenty of room (> 3 empty cells) and steps > 2,
      // stock up materials by tapping spawner first before starting the merge chain!
      const readyMergesCount = comboCount === 0 ? findValidMerges(board).length : 0;
      const shouldStockBeforeChain =
        comboCount === 0 &&
        (stepsLeft > 2 || feverFreeSpawnsLeft > 0) &&
        (stage.targetScore >= 30000
          ? emptyCount > 3
          : readyMergesCount < 3 && emptyCount > 2);

      if (!shouldStockBeforeChain) {
        // 1. Fulfill highest-scoring ready order (does NOT break combo, adds +1+bonus combo)
        const fulfillableIds = findFulfillableOrderIds(board, orders);
        if (fulfillableIds.length > 0) {
          let bestOrderId = fulfillableIds[0];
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
              comboMult: currentComboMult,
              prng,
            });
            if (preview.breakdown.finalScore > bestOrderScore) {
              bestOrderScore = preview.breakdown.finalScore;
              bestOrderId = oid;
            }
          }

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
            comboMult: currentComboMult,
            prng,
          });
          if (res.success && res.breakdown) {
            board = res.board;
            orders = res.orders;
            prng = res.prng;
            stageScore += res.breakdown.finalScore;
            stepsLeft += res.breakdown.toppingBonusSteps ?? 0;
            shopGold += res.breakdown.toppingBonusGold ?? 0;
            comboCount += getOrderComboIncrement(jokers);
            if (comboCount > maxComboThisStage) maxComboThisStage = comboCount;
            if (isFeverActive) {
              feverActionsLeft = Math.max(0, feverActionsLeft - 1);
            } else {
              feverCharge = Math.min(100, feverCharge + 20 + (res.breakdown.toppingBonusFever ?? 0));
            }
            continue;
          }
        }

        // 1.5. On Day >= 2, trigger 3/5-group merge button if a cluster is formed
        if (day >= 2) {
          const clusters = findMergeGroupClusters(board);
          if (clusters.length > 0) {
            const targetCluster = clusters[0];
            const gRes = triggerMergeGroupCluster({
              board,
              anchorRow: targetCluster.anchor.row,
              anchorCol: targetCluster.anchor.col,
              prng,
              comboCount,
              jokers,
              feverActive: isFeverActive,
              allowToppings: true,
              stepRefundsThisStage,
            });
            if (gRes.success) {
              board = gRes.board;
              prng = gRes.prng;
              comboCount = gRes.nextComboCount;
              if (comboCount > maxComboThisStage) maxComboThisStage = comboCount;
              stageScore += gRes.mergeScoreDelta;
              stageMergeScore += gRes.mergeScoreDelta;
              stepsLeft += gRes.stepRefunded;
              stepRefundsThisStage += gRes.stepRefunded;
              if (isFeverActive) {
                feverActionsLeft = Math.max(0, feverActionsLeft - 1);
              } else {
                feverCharge = Math.min(100, feverCharge + gRes.feverDelta);
              }
              continue;
            }
          }
        }

        // 2. Merge best pair (0 steps, builds combo & scores directly)
        const bestMerge = chooseBestMerge(board, orders, starterId);
        if (bestMerge) {
          const res = mergeOrSwapCells({
            board,
            fromRow: bestMerge.from.row,
            fromCol: bestMerge.from.col,
            toRow: bestMerge.to.row,
            toCol: bestMerge.to.col,
            prng,
            starterId,
            comboCount,
            jokers,
            stepRefundsThisStage,
            feverActive: isFeverActive,
            freeMovesLeft,
            stepsLeft,
            allowToppings: day >= 2,
          });
          if (res.success) {
            board = res.board;
            prng = res.prng;
            comboCount = res.nextComboCount;
            if (comboCount > maxComboThisStage) maxComboThisStage = comboCount;
            stageScore += res.mergeScoreDelta;
            stageMergeScore += res.mergeScoreDelta;
            stepsLeft += res.stepRefunded;
            stepRefundsThisStage += res.stepRefunded;
            if (isFeverActive) {
              feverActionsLeft = Math.max(0, feverActionsLeft - 1);
            } else {
              feverCharge = Math.min(100, feverCharge + res.feverDelta);
            }
            continue;
          }
        }

        // 2b. If no corridor merge is reachable, try moving a blocker or adjacent swap
        if (rearrangesSinceStep < 2 && (freeMovesLeft > 0 || stepsLeft > 1)) {
          const unblocked = tryUnblockCorridorMove(
            board,
            prng,
            starterId,
            freeMovesLeft,
            stepsLeft
          );
          if (unblocked) {
            board = unblocked.board;
            prng = unblocked.prng;
            if (unblocked.usedFreeMove) {
              freeMovesLeft = Math.max(0, freeMovesLeft - 1);
            } else if (unblocked.stepCost > 0) {
              stepsLeft = Math.max(0, stepsLeft - unblocked.stepCost);
            }
            rearrangesSinceStep++;
            continue;
          }
        }
      }

      // 3. Check softlock / 0-step settlement
      const softlock = detectSoftlock({
        board,
        orders,
        stepsLeft,
        flipTableUsed,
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
        if (!Number.isFinite(stageScore) || !Number.isFinite(stageMergeScore)) {
          hasInvalidNumber = true;
        }
        return {
          clearedDays,
          softlocked: true,
          finalScore: stageScore,
          mergeScoreTotal,
          totalScoreAllDays,
          maxComboSum,
          stagesPlayed,
          hasInvalidNumber,
        };
      }

      if (
        (softlock.shouldSettleStage || stepsLeft <= 0) &&
        !(isFeverActive && feverFreeSpawnsLeft > 0 && emptyCount > 0)
      ) {
        break;
      }

      // 4. Tap best spawner (-1 step, or free during Fever)
      const spawnerCoord = chooseBestSpawner(board, orders, effectiveSpawners);
      if (!spawnerCoord) break;

      const useFreeFeverSpawn = isFeverActive && feverFreeSpawnsLeft > 0;
      const tapRes = tapSpawner({
        board,
        row: spawnerCoord.row,
        col: spawnerCoord.col,
        stepsLeft,
        prng,
        prdByproductMisses,
        starterId,
        freeSpawn: useFreeFeverSpawn,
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

      board = tickBoardTerrainCooldowns(tapRes.board);
      stepsLeft = tapRes.stepsLeft;
      freeMovesLeft = 3;
      prdByproductMisses = tapRes.prdByproductMisses;
      if (useFreeFeverSpawn) {
        feverFreeSpawnsLeft--;
        feverActionsLeft = Math.max(0, feverActionsLeft - 1);
        prng = tapRes.prng;
      } else {
        const comboTapRes = resolveSpawnerTapCombo({
          currentCombo: comboCount,
          jokers,
          prng: tapRes.prng,
        });
        comboCount = comboTapRes.nextComboCount;
        prng = comboTapRes.prng;
      }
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

    if (!Number.isFinite(stageScore) || !Number.isFinite(stageMergeScore)) {
      hasInvalidNumber = true;
    }
    mergeScoreTotal += stageMergeScore;
    totalScoreAllDays += stageScore;
    maxComboSum += maxComboThisStage;
    lastScore = stageScore;
    if (stageScore < stage.targetScore) {
      break;
    }

    clearedDays = day;

    // Shop phase between days
    if (day < maxDay) {
      const goldRes = calculateStageSettleGold({
        currentGold: shopGold,
        stepsLeft,
        stageScore,
        targetScore: stage.targetScore,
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

      // Buy affordable Jokers into 5 slots (prefer filling slots efficiently)
      const sortedOffers = [...shopRoll.offers].sort((a, b) => a.costGold - b.costGold);
      for (const offer of sortedOffers) {
        if (jokers.length >= 5) break;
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
    mergeScoreTotal,
    totalScoreAllDays,
    maxComboSum,
    stagesPlayed,
    hasInvalidNumber,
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
  let totalMergeScore = 0;
  let totalAllScore = 0;
  let totalMaxComboSum = 0;
  let totalStagesPlayed = 0;
  let invalidNumbers = 0;

  console.log(`=== Qi Hustle Headless Balance Sim ===`);
  console.log(`Runs per starter: ${runs} | Max Day: ${maxDay} | Starters: ${starterList.join(', ')}\n`);

  for (const sId of starterList) {
    let softlocks = 0;
    let d3Clears = 0;
    let d5Clears = 0;
    let d7Clears = 0;
    let maxScore = 0;
    let sMergeScore = 0;
    let sAllScore = 0;
    let sMaxComboSum = 0;
    let sStages = 0;

    for (let i = 0; i < runs; i++) {
      const res = simulateRun(`sim_${sId}_${i}`, sId, maxDay);
      if (res.softlocked) softlocks++;
      if (res.clearedDays >= Math.min(3, maxDay)) d3Clears++;
      if (res.clearedDays >= Math.min(5, maxDay)) d5Clears++;
      if (res.clearedDays >= Math.min(7, maxDay)) d7Clears++;
      if (res.finalScore > maxScore) maxScore = res.finalScore;
      if (res.hasInvalidNumber) invalidNumbers++;
      sMergeScore += res.mergeScoreTotal;
      sAllScore += res.totalScoreAllDays;
      sMaxComboSum += res.maxComboSum;
      sStages += res.stagesPlayed;
    }

    totalRuns += runs;
    totalSoftlocks += softlocks;
    totalDay1to3Clears += d3Clears;
    totalDay5Clears += d5Clears;
    totalDay7Clears += d7Clears;
    totalMergeScore += sMergeScore;
    totalAllScore += sAllScore;
    totalMaxComboSum += sMaxComboSum;
    totalStagesPlayed += sStages;

    const mergeShare = sAllScore > 0 ? (sMergeScore / sAllScore) * 100 : 0;
    const avgMaxCombo = sStages > 0 ? sMaxComboSum / sStages : 0;

    console.log(
      `[${sId}] Softlock: ${((softlocks / runs) * 100).toFixed(1)}% | ` +
        `Day1-3 Clear: ${((d3Clears / runs) * 100).toFixed(1)}% | ` +
        `Day5 Clear: ${((d5Clears / runs) * 100).toFixed(1)}% | ` +
        `Day7 Clear: ${((d7Clears / runs) * 100).toFixed(1)}% | ` +
        `MergeShare: ${mergeShare.toFixed(1)}% | AvgMaxCombo: ${avgMaxCombo.toFixed(1)} | ` +
        `Peak Score: ${formatCompactNumber(maxScore)}`
    );
  }

  const softlockRate = (totalSoftlocks / totalRuns) * 100;
  const d3Rate = (totalDay1to3Clears / totalRuns) * 100;
  const d5Rate = (totalDay5Clears / totalRuns) * 100;
  const d7Rate = (totalDay7Clears / totalRuns) * 100;
  const comboMergeScoreShare = totalAllScore > 0 ? (totalMergeScore / totalAllScore) * 100 : 0;
  const avgMaxCombo = totalStagesPlayed > 0 ? totalMaxComboSum / totalStagesPlayed : 0;

  console.log('\n--- Aggregate KPIs ---');
  console.log(`Total Runs: ${totalRuns}`);
  console.log(`Softlock Rate: ${softlockRate.toFixed(1)}% (Target: 0.0%)`);
  console.log(`Day 1-3 Clear Rate: ${d3Rate.toFixed(1)}% (Target: > 90%)`);
  console.log(`Day 5 Clear Rate: ${d5Rate.toFixed(1)}% (Target: 50% - 65%)`);
  console.log(`Day 7 Clear Rate: ${d7Rate.toFixed(1)}% (Target: 25% - 40%)`);
  console.log(`comboMergeScoreShare: ${comboMergeScoreShare.toFixed(1)}%`);
  console.log(`avgMaxCombo: ${avgMaxCombo.toFixed(2)}`);
  console.log(`Invalid Numbers (NaN/Infinity): ${invalidNumbers}`);

  if (softlockRate > 0 || d3Rate <= 90 || invalidNumbers > 0) {
    console.error('\nKPI CHECK FAILED!');
    process.exit(1);
  }
  console.log('\nKPI CHECK PASSED!');
}

main();
