import {
  ITEMS,
  ITEMS_BY_ID,
  JOKERS_BY_ID,
  LAYOUTS,
  SPAWNERS_BY_ID,
  STAGES_BY_DAY,
  STARTERS_BY_ID,
  findDarkRecipe,
  getNextMergeItemId,
  getUnlockedFeaturesForDay,
} from '../data';
import type {
  BoardCell,
  BoardLayoutConfig,
  CatalystTriggerEvent,
  CellObstacle,
  CellTerrain,
  DarkRecipeDefinition,
  GridCoord,
  PrngState,
  ShopBoosterId,
  SplitCellResult,
  StageConfig,
  StarterId,
} from '../types/board';
import { nextFloat, pickOne } from './prng';
import { calculateMergeResonanceScore } from './scoring';

export const MAX_BOARD_DIM = 8;
export const MAX_CHAIN_DEPTH = 4;

export interface TapSpawnerResult {
  success: boolean;
  reason?: 'NO_STEPS' | 'BOARD_FULL' | 'INVALID_SPAWNER' | 'SPAWNER_DISABLED';
  board: BoardCell[][];
  stepsLeft: number;
  spawnedItemId: string | null;
  spawnedAt: { row: number; col: number } | null;
  isByproduct: boolean;
  prdByproductMisses: number;
  usedOverdraft?: boolean;
  prng: PrngState;
}

export interface MergeOrSwapResult {
  success: boolean;
  action: 'NONE' | 'MOVE' | 'MERGE' | 'DARK_MERGE' | 'SWAP';
  reason?: 'INVALID_CELL' | 'LOCKED_CELL' | 'EMPTY_SOURCE' | 'SAME_CELL' | 'PATH_BLOCKED';
  board: BoardCell[][];
  resultItemId: string | null;
  clearedObstacles: Array<{ row: number; col: number; obstacle: CellObstacle }>;
  quenchedScorched: boolean;
  feverDelta: number;
  skippedLevel: boolean;
  darkRecipe: DarkRecipeDefinition | null;
  path?: GridCoord[];
  spiritInfused?: boolean;
  catalystsTriggered: CatalystTriggerEvent[];
  chainDepth: number;
  mergeScoreDelta: number;
  spawnedByproducts: Array<{ row: number; col: number; itemId: string }>;
  stepRefunded: number;
  prng: PrngState;
}

export interface RecycleResult {
  success: boolean;
  reason?: 'INVALID_CELL' | 'EMPTY_CELL' | 'LOCKED_CELL' | 'CANNOT_RECYCLE_SPAWNER';
  board: BoardCell[][];
  recycledItemId: string | null;
  goldEarned: number;
}

export interface ThunderStrikeResult {
  triggered: boolean;
  target: { row: number; col: number } | null;
  outcome: 'UPGRADED' | 'SCORCHED' | 'NONE';
  board: BoardCell[][];
  prng: PrngState;
}

export interface AutoMergeResult {
  merged: boolean;
  from: { row: number; col: number } | null;
  to: { row: number; col: number } | null;
  resultItemId: string | null;
  bonusScore: number;
  board: BoardCell[][];
}

export interface ToxicMistSpreadResult {
  spread: boolean;
  target: GridCoord | null;
  board: BoardCell[][];
  prng: PrngState;
}

export interface GoblinMoveResult {
  moved: boolean;
  from: GridCoord | null;
  to: GridCoord | null;
  board: BoardCell[][];
  prng: PrngState;
}

function charToCellSpec(ch: string): {
  terrain: CellTerrain;
  obstacle: CellObstacle;
  isLocked: boolean;
} {
  switch (ch) {
    case '_':
      return { terrain: 'VOID', obstacle: 'NONE', isLocked: false };
    case 'V':
      return { terrain: 'SPIRIT_VEIN', obstacle: 'NONE', isLocked: false };
    case 'S':
      return { terrain: 'SCORCHED', obstacle: 'NONE', isLocked: false };
    case 'T':
      return { terrain: 'TOXIC_MIST', obstacle: 'NONE', isLocked: false };
    case 'W':
      return { terrain: 'NORMAL', obstacle: 'WEB', isLocked: true };
    case 'I':
      return { terrain: 'NORMAL', obstacle: 'ICE', isLocked: true };
    case 'R':
      return { terrain: 'NORMAL', obstacle: 'RUBBLE', isLocked: true };
    case '.':
    default:
      return { terrain: 'NORMAL', obstacle: 'NONE', isLocked: false };
  }
}

export function cloneBoard(board: BoardCell[][]): BoardCell[][] {
  return board.map((row) => row.map((cell) => ({ ...cell })));
}

/**
 * Parse an irregular ASCII layout into a 2D BoardCell matrix (up to 8x8).
 */
export function createBoardFromLayout(layout: BoardLayoutConfig): {
  board: BoardCell[][];
  rows: number;
  cols: number;
} {
  const rows = Math.min(layout.asciiMap.length, MAX_BOARD_DIM);
  const cols = Math.min(
    layout.asciiMap.reduce((max, line) => Math.max(max, line.length), 0),
    MAX_BOARD_DIM
  );

  const board: BoardCell[][] = [];
  for (let r = 0; r < rows; r++) {
    const line = layout.asciiMap[r] ?? '';
    const rowCells: BoardCell[] = [];
    for (let c = 0; c < cols; c++) {
      const ch = c < line.length ? line[c] : '_';
      const spec = charToCellSpec(ch);
      rowCells.push({
        row: r,
        col: c,
        terrain: spec.terrain,
        obstacle: spec.obstacle,
        itemId: null,
        isLocked: spec.isLocked,
      });
    }
    board.push(rowCells);
  }

  return { board, rows, cols };
}

export function isValidCoord(board: BoardCell[][], row: number, col: number): boolean {
  return row >= 0 && row < board.length && col >= 0 && col < (board[0]?.length ?? 0);
}

/**
 * Return all non-VOID cells on the board.
 */
export function getPlayableCells(board: BoardCell[][]): BoardCell[] {
  const result: BoardCell[] = [];
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      if (board[r][c].terrain !== 'VOID') {
        result.push(board[r][c]);
      }
    }
  }
  return result;
}

/**
 * Return all non-VOID, obstacle-free, empty cells on the board.
 */
export function getEmptyPlayableCells(board: BoardCell[][]): BoardCell[] {
  const result: BoardCell[] = [];
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      const cell = board[r][c];
      if (cell.terrain !== 'VOID' && cell.obstacle === 'NONE' && cell.itemId === null) {
        result.push(cell);
      }
    }
  }
  return result;
}

/**
 * Count empty playable cells (strictly excludes VOID and obstacles).
 */
export function countEmptyPlayableCells(board: BoardCell[][]): number {
  return getEmptyPlayableCells(board).length;
}

/**
 * Orthogonal neighbors strictly excluding out-of-bounds and VOID cells.
 */
export function getNeighbors(board: BoardCell[][], row: number, col: number): BoardCell[] {
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const neighbors: BoardCell[] = [];
  for (const [dr, dc] of dirs) {
    const nr = row + dr;
    const nc = col + dc;
    if (isValidCoord(board, nr, nc) && board[nr][nc].terrain !== 'VOID') {
      neighbors.push(board[nr][nc]);
    }
  }
  return neighbors;
}

const CORRIDOR_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

/**
 * Find shortest 4-directional corridor path from `from` to `to`.
 * Adjacent 1-tile moves are allowed directly when `to` is valid, non-VOID, unlocked, and obstacle-free.
 * Longer paths require every intermediate cell to be empty, non-VOID, unlocked, and obstacle-free.
 */
export function findCorridorPath(
  board: BoardCell[][],
  from: GridCoord,
  to: GridCoord
): GridCoord[] | null {
  if (!isValidCoord(board, from.row, from.col) || !isValidCoord(board, to.row, to.col)) {
    return null;
  }
  if (from.row === to.row && from.col === to.col) {
    return null;
  }

  const fromCell = board[from.row][from.col];
  const toCell = board[to.row][to.col];

  if (
    fromCell.terrain === 'VOID' ||
    fromCell.isLocked ||
    fromCell.obstacle !== 'NONE' ||
    toCell.terrain === 'VOID' ||
    toCell.isLocked ||
    toCell.obstacle !== 'NONE'
  ) {
    return null;
  }

  const manhattan = Math.abs(from.row - to.row) + Math.abs(from.col - to.col);
  if (manhattan === 1) {
    return [
      { row: from.row, col: from.col },
      { row: to.row, col: to.col },
    ];
  }

  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  const visited: boolean[][] = Array.from({ length: rows }, () =>
    Array<boolean>(cols).fill(false)
  );
  const parent: Array<Array<GridCoord | null>> = Array.from({ length: rows }, () =>
    Array<GridCoord | null>(cols).fill(null)
  );

  const queue: GridCoord[] = [{ row: from.row, col: from.col }];
  visited[from.row][from.col] = true;

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    for (const [dr, dc] of CORRIDOR_DIRS) {
      const nr = curr.row + dr;
      const nc = curr.col + dc;
      if (!isValidCoord(board, nr, nc) || visited[nr][nc]) continue;

      if (nr === to.row && nc === to.col) {
        const path: GridCoord[] = [{ row: to.row, col: to.col }];
        let trace: GridCoord | null = curr;
        while (trace) {
          path.push({ row: trace.row, col: trace.col });
          trace = parent[trace.row][trace.col];
        }
        path.reverse();
        return path;
      }

      const nextCell = board[nr][nc];
      if (
        nextCell.terrain !== 'VOID' &&
        nextCell.obstacle === 'NONE' &&
        !nextCell.isLocked &&
        nextCell.itemId === null
      ) {
        visited[nr][nc] = true;
        parent[nr][nc] = curr;
        queue.push({ row: nr, col: nc });
      }
    }
  }

  return null;
}

/**
 * Return true if any cell along `path` (start, intermediate, or end) is SPIRIT_VEIN.
 */
export function doesPathTouchSpiritVein(board: BoardCell[][], path: GridCoord[]): boolean {
  return path.some((coord) => board[coord.row]?.[coord.col]?.terrain === 'SPIRIT_VEIN');
}

/**
 * Place active spawners and starter-specific terrain/items on a fresh board.
 */
export function initializeStageBoard(params: {
  layout: BoardLayoutConfig;
  activeSpawners: Array<'spawner_tea' | 'spawner_alchemy'>;
  starterId: StarterId;
  prng: PrngState;
  pendingBoosters?: ShopBoosterId[];
}): {
  board: BoardCell[][];
  rows: number;
  cols: number;
  prng: PrngState;
} {
  const { board, rows, cols } = createBoardFromLayout(params.layout);
  let currentPrng = params.prng;
  const starter = STARTERS_BY_ID[params.starterId];

  // Effective spawners respect both stage config and starter whitelist (e.g. boba king disables alchemy)
  const effectiveSpawners = params.activeSpawners.filter((s) =>
    starter.activeSpawners.includes(s)
  );

  // Place spawners on clean NORMAL/SPIRIT_VEIN cells, preferring top/center playable slots
  const emptyCells = getEmptyPlayableCells(board);
  for (let i = 0; i < effectiveSpawners.length && emptyCells.length > 0; i++) {
    const spawnerId = effectiveSpawners[i];
    // Pick deterministic well-spaced positions: first near top-left/center, second near top-right/center
    const targetIdx =
      i === 0
        ? Math.min(1, emptyCells.length - 1)
        : Math.max(0, Math.min(emptyCells.length - 1, Math.floor(emptyCells.length / 2)));
    const chosen = emptyCells.splice(targetIdx, 1)[0];
    board[chosen.row][chosen.col].itemId = spawnerId;
  }

  // Starter: dark alchemy spawns initial TOXIC_MIST cells
  if (starter.initialToxicMistCells > 0) {
    const candidates = getEmptyPlayableCells(board).filter((c) => c.terrain === 'NORMAL');
    let placed = 0;
    let pool = [...candidates];
    while (placed < starter.initialToxicMistCells && pool.length > 0) {
      const { item: picked, nextPrng } = pickOne(currentPrng, pool);
      currentPrng = nextPrng;
      board[picked.row][picked.col].terrain = 'TOXIC_MIST';
      pool = pool.filter((c) => !(c.row === picked.row && c.col === picked.col));
      placed++;
    }
  }

  return { board, rows, cols, prng: currentPrng };
}

/**
 * Tap a spawner on the board. Costs -1 step.
 * Uses PRD for byproduct chance (base 15%, +15% per miss, guaranteed on 6th).
 */
export function tapSpawner(params: {
  board: BoardCell[][];
  row: number;
  col: number;
  stepsLeft: number;
  prng: PrngState;
  prdByproductMisses: number;
  starterId: StarterId;
  maxOverdraftSteps?: number;
}): TapSpawnerResult {
  const {
    board,
    row,
    col,
    stepsLeft,
    prng,
    prdByproductMisses,
    starterId,
    maxOverdraftSteps = 0,
  } = params;

  if (!isValidCoord(board, row, col)) {
    return {
      success: false,
      reason: 'INVALID_SPAWNER',
      board,
      stepsLeft,
      spawnedItemId: null,
      spawnedAt: null,
      isByproduct: false,
      prdByproductMisses,
      prng,
    };
  }

  const cell = board[row][col];
  const spawnerId = cell.itemId;
  const spawner = spawnerId ? SPAWNERS_BY_ID[spawnerId] : undefined;
  if (!spawner || cell.terrain === 'VOID') {
    return {
      success: false,
      reason: 'INVALID_SPAWNER',
      board,
      stepsLeft,
      spawnedItemId: null,
      spawnedAt: null,
      isByproduct: false,
      prdByproductMisses,
      prng,
    };
  }

  const starter = STARTERS_BY_ID[starterId];
  if (!starter.activeSpawners.includes(spawner.id as 'spawner_tea' | 'spawner_alchemy')) {
    return {
      success: false,
      reason: 'SPAWNER_DISABLED',
      board,
      stepsLeft,
      spawnedItemId: null,
      spawnedAt: null,
      isByproduct: false,
      prdByproductMisses,
      prng,
    };
  }

  if (stepsLeft <= -maxOverdraftSteps) {
    return {
      success: false,
      reason: 'NO_STEPS',
      board,
      stepsLeft,
      spawnedItemId: null,
      spawnedAt: null,
      isByproduct: false,
      prdByproductMisses,
      prng,
    };
  }

  const emptyCells = getEmptyPlayableCells(board);
  if (emptyCells.length === 0) {
    return {
      success: false,
      reason: 'BOARD_FULL',
      board,
      stepsLeft,
      spawnedItemId: null,
      spawnedAt: null,
      isByproduct: false,
      prdByproductMisses,
      prng,
    };
  }

  // Prefer empty playable cells adjacent to the spawner if available, else any empty playable cell
  const adjacentEmpty = getNeighbors(board, row, col).filter(
    (n) => n.obstacle === 'NONE' && n.itemId === null
  );
  const candidatePool = adjacentEmpty.length > 0 ? adjacentEmpty : emptyCells;

  const { item: targetCell, nextPrng: prngAfterPick } = pickOne(prng, candidatePool);

  // PRD byproduct roll: base 0.15 + 0.15 * misses (6th attempt -> 0.15 + 0.75 = 0.90, 7th >= 1.0;
  // spec says "第 6 次必出" => at misses >= 5, force guaranteed!)
  const chance = prdByproductMisses >= 5 ? 1.0 : spawner.byproductBaseChance + prdByproductMisses * 0.15;
  const { value: roll, nextPrng: prngAfterRoll } = nextFloat(prngAfterPick);
  const isByproduct = roll < chance;
  const spawnedItemId = isByproduct ? spawner.byproductItemId : spawner.primaryItemId;
  const nextMisses = isByproduct ? 0 : prdByproductMisses + 1;

  const nextBoard = cloneBoard(board);
  nextBoard[targetCell.row][targetCell.col].itemId = spawnedItemId;

  const usedOverdraft = stepsLeft <= 0;

  return {
    success: true,
    board: nextBoard,
    stepsLeft: stepsLeft - 1,
    spawnedItemId,
    spawnedAt: { row: targetCell.row, col: targetCell.col },
    isByproduct,
    prdByproductMisses: nextMisses,
    usedOverdraft,
    prng: prngAfterRoll,
  };
}

/**
 * Check if two item IDs can merge (standard same-item merge or cross-line dark cuisine).
 */
export function canMergeItems(
  itemAId: string,
  itemBId: string
): {
  canMerge: boolean;
  resultItemId: string | null;
  isDarkCuisine: boolean;
  darkRecipe: DarkRecipeDefinition | null;
} {
  if (SPAWNERS_BY_ID[itemAId] || SPAWNERS_BY_ID[itemBId]) {
    return { canMerge: false, resultItemId: null, isDarkCuisine: false, darkRecipe: null };
  }

  if (itemAId === itemBId) {
    const nextId = getNextMergeItemId(itemAId);
    if (nextId) {
      return { canMerge: true, resultItemId: nextId, isDarkCuisine: false, darkRecipe: null };
    }
    return { canMerge: false, resultItemId: null, isDarkCuisine: false, darkRecipe: null };
  }

  const dark = findDarkRecipe(itemAId, itemBId);
  if (dark) {
    return {
      canMerge: true,
      resultItemId: dark.resultItemId,
      isDarkCuisine: true,
      darkRecipe: dark,
    };
  }

  return { canMerge: false, resultItemId: null, isDarkCuisine: false, darkRecipe: null };
}

function makeNoOpMergeResult(
  board: BoardCell[][],
  prng: PrngState,
  reason: NonNullable<MergeOrSwapResult['reason']>
): MergeOrSwapResult {
  return {
    success: false,
    action: 'NONE',
    reason,
    board,
    resultItemId: null,
    clearedObstacles: [],
    quenchedScorched: false,
    feverDelta: 0,
    skippedLevel: false,
    darkRecipe: null,
    catalystsTriggered: [],
    chainDepth: 0,
    mergeScoreDelta: 0,
    spawnedByproducts: [],
    stepRefunded: 0,
    prng,
  };
}

/**
 * Move, merge, dark-merge, or swap two cells. Costs 0 steps.
 */
export function mergeOrSwapCells(params: {
  board: BoardCell[][];
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  prng: PrngState;
  starterId: StarterId;
  jokers?: readonly string[];
  stepRefundsThisStage?: number;
  feverActive?: boolean;
}): MergeOrSwapResult {
  const {
    board,
    fromRow,
    fromCol,
    toRow,
    toCol,
    prng,
    starterId,
    jokers = [],
    stepRefundsThisStage = 0,
    feverActive = false,
  } = params;

  if (!isValidCoord(board, fromRow, fromCol) || !isValidCoord(board, toRow, toCol)) {
    return makeNoOpMergeResult(board, prng, 'INVALID_CELL');
  }

  if (fromRow === toRow && fromCol === toCol) {
    return makeNoOpMergeResult(board, prng, 'SAME_CELL');
  }

  const fromCell = board[fromRow][fromCol];
  const toCell = board[toRow][toCol];

  if (fromCell.terrain === 'VOID' || toCell.terrain === 'VOID') {
    return makeNoOpMergeResult(board, prng, 'INVALID_CELL');
  }

  if (
    fromCell.isLocked ||
    fromCell.obstacle !== 'NONE' ||
    toCell.isLocked ||
    toCell.obstacle !== 'NONE'
  ) {
    return makeNoOpMergeResult(board, prng, 'LOCKED_CELL');
  }

  if (!fromCell.itemId) {
    return makeNoOpMergeResult(board, prng, 'EMPTY_SOURCE');
  }

  const path = findCorridorPath(
    board,
    { row: fromRow, col: fromCol },
    { row: toRow, col: toCol }
  );
  if (!path) {
    return makeNoOpMergeResult(board, prng, 'PATH_BLOCKED');
  }

  const nextBoard = cloneBoard(board);

  // Move to empty cell (carries existing spiritInfused, never grants new infusion)
  if (!toCell.itemId) {
    const carriedInfused = Boolean(fromCell.spiritInfused);
    nextBoard[toRow][toCol].itemId = fromCell.itemId;
    nextBoard[toRow][toCol].spiritInfused = carriedInfused;
    nextBoard[fromRow][fromCol].itemId = null;
    nextBoard[fromRow][fromCol].spiritInfused = false;
    return {
      success: true,
      action: 'MOVE',
      board: nextBoard,
      resultItemId: fromCell.itemId,
      clearedObstacles: [],
      quenchedScorched: false,
      feverDelta: 0,
      skippedLevel: false,
      darkRecipe: null,
      path,
      spiritInfused: carriedInfused,
      catalystsTriggered: [],
      chainDepth: 0,
      mergeScoreDelta: 0,
      spawnedByproducts: [],
      stepRefunded: 0,
      prng,
    };
  }

  // Check merge
  const mergeCheck = canMergeItems(fromCell.itemId, toCell.itemId);
  if (mergeCheck.canMerge && mergeCheck.resultItemId) {
    let finalResultId = mergeCheck.resultItemId;
    let currentPrng = prng;
    let skippedLevel = false;

    // Starter: Boba King has teaSkipLevelChance to jump +1 extra level on tea merge
    if (!mergeCheck.isDarkCuisine) {
      const starter = STARTERS_BY_ID[starterId];
      const resultItem = ITEMS_BY_ID[finalResultId];
      if (
        starter.teaSkipLevelChance > 0 &&
        resultItem?.line === 'tea' &&
        resultItem.nextLevelId
      ) {
        const { value: roll, nextPrng } = nextFloat(currentPrng);
        currentPrng = nextPrng;
        if (roll < starter.teaSkipLevelChance) {
          finalResultId = resultItem.nextLevelId;
          skippedLevel = true;
        }
      }

      // Joker: merge_skip_level (e.g. Neon Talisman)
      if (!skippedLevel) {
        for (const jokerId of jokers) {
          const rule = JOKERS_BY_ID[jokerId]?.boardRule;
          if (!rule || rule.kind !== 'merge_skip_level') continue;
          const curItem = ITEMS_BY_ID[finalResultId];
          const nextItem = curItem?.nextLevelId ? ITEMS_BY_ID[curItem.nextLevelId] : undefined;
          if (
            curItem &&
            nextItem &&
            (rule.line === 'any' || curItem.line === rule.line) &&
            nextItem.level <= rule.maxResultLevel
          ) {
            const { value: roll, nextPrng } = nextFloat(currentPrng);
            currentPrng = nextPrng;
            if (roll < rule.chance) {
              finalResultId = nextItem.id;
              skippedLevel = true;
              break;
            }
          }
        }
      }
    }

    let infused = Boolean(
      fromCell.spiritInfused ||
        toCell.spiritInfused ||
        toCell.terrain === 'SPIRIT_VEIN'
    );

    nextBoard[toRow][toCol].itemId = finalResultId;
    nextBoard[toRow][toCol].spiritInfused = infused;
    nextBoard[fromRow][fromCol].itemId = null;
    nextBoard[fromRow][fromCol].spiritInfused = false;

    // Clear orthogonal obstacles around merge target (excluding VOID)
    const clearedObstacles: Array<{ row: number; col: number; obstacle: CellObstacle }> = [];
    for (const neighbor of getNeighbors(nextBoard, toRow, toCol)) {
      if (neighbor.obstacle !== 'NONE') {
        clearedObstacles.push({
          row: neighbor.row,
          col: neighbor.col,
          obstacle: neighbor.obstacle,
        });
        nextBoard[neighbor.row][neighbor.col].obstacle = 'NONE';
        nextBoard[neighbor.row][neighbor.col].isLocked = false;
      }
    }

    // Quench SCORCHED terrain if tea item is merged onto it
    let quenchedScorched = false;
    let feverDelta = mergeCheck.isDarkCuisine ? 15 : 10;
    const finalItem = ITEMS_BY_ID[finalResultId];
    if (nextBoard[toRow][toCol].terrain === 'SCORCHED' && finalItem?.line === 'tea') {
      nextBoard[toRow][toCol].terrain = 'NORMAL';
      quenchedScorched = true;
      feverDelta += 15;
    }

    // Joker: merge_infuse_aura (e.g. Abacus Turtle)
    for (const jokerId of jokers) {
      const rule = JOKERS_BY_ID[jokerId]?.boardRule;
      if (!rule || rule.kind !== 'merge_infuse_aura') continue;
      if (countEmptyPlayableCells(nextBoard) >= rule.minEmptyCells) {
        infused = true;
        nextBoard[toRow][toCol].spiritInfused = true;
        break;
      }
    }

    // Detect orthogonal Lv.3+ / dark_cuisine catalysts around the merge target BEFORE
    // `merge_chain_absorb` consumes adjacent same-level items and upgrades the target.
    let pulseCount = 1;
    for (const jokerId of jokers) {
      const rule = JOKERS_BY_ID[jokerId]?.boardRule;
      if (rule?.kind === 'catalyst_double_trigger') {
        pulseCount += rule.extraTriggers;
      }
    }

    const catalystsTriggered: CatalystTriggerEvent[] = [];
    const spawnedByproducts: Array<{ row: number; col: number; itemId: string }> = [];

    for (const neighbor of getNeighbors(nextBoard, toRow, toCol)) {
      if (!neighbor.itemId || neighbor.obstacle !== 'NONE' || neighbor.isLocked) continue;
      if (SPAWNERS_BY_ID[neighbor.itemId]) continue;
      const catDef = ITEMS_BY_ID[neighbor.itemId];
      if (!catDef) continue;
      const isCatalyst = catDef.line === 'dark_cuisine' || catDef.level >= 3;
      if (!isCatalyst) continue;

      let effect: CatalystTriggerEvent['effect'] | null = null;
      if (catDef.line === 'dark_cuisine') {
        effect = 'chaos';
      } else if (catDef.line === 'tea') {
        effect = 'infuse';
      } else if (catDef.line === 'alchemy') {
        effect = 'byproduct';
      }
      if (!effect) continue;

      if (effect === 'infuse' || effect === 'chaos') {
        infused = true;
        nextBoard[toRow][toCol].spiritInfused = true;
      }

      for (let p = 0; p < pulseCount; p++) {
        catalystsTriggered.push({
          row: neighbor.row,
          col: neighbor.col,
          itemId: catDef.id,
          line: catDef.line,
          level: catDef.level,
          effect,
        });

        if (effect === 'byproduct') {
          const adjEmpty = getNeighbors(nextBoard, toRow, toCol).filter(
            (n) => n.obstacle === 'NONE' && !n.isLocked && n.itemId === null
          );
          if (adjEmpty.length > 0) {
            const { value: roll, nextPrng } = nextFloat(currentPrng);
            currentPrng = nextPrng;
            if (roll < 0.25) {
              const { item: picked, nextPrng: prng2 } = pickOne(currentPrng, adjEmpty);
              currentPrng = prng2;
              nextBoard[picked.row][picked.col].itemId = 'alchemy_1';
              spawnedByproducts.push({
                row: picked.row,
                col: picked.col,
                itemId: 'alchemy_1',
              });
            }
          }
        }
      }
    }

    // Joker: merge_spawn_byproduct (e.g. Bobo Smile / Danny Cats)
    for (const jokerId of jokers) {
      const rule = JOKERS_BY_ID[jokerId]?.boardRule;
      if (!rule || rule.kind !== 'merge_spawn_byproduct') continue;
      const mergedLine = ITEMS_BY_ID[finalResultId]?.line;
      if (rule.line !== 'any' && mergedLine !== rule.line) continue;

      const adjEmpty = getNeighbors(nextBoard, toRow, toCol).filter(
        (n) => n.obstacle === 'NONE' && !n.isLocked && n.itemId === null
      );
      if (adjEmpty.length === 0) continue;

      const { value: roll, nextPrng } = nextFloat(currentPrng);
      currentPrng = nextPrng;
      if (roll < rule.chance) {
        const { item: picked, nextPrng: prng2 } = pickOne(currentPrng, adjEmpty);
        currentPrng = prng2;
        nextBoard[picked.row][picked.col].itemId = rule.spawnItemId;
        spawnedByproducts.push({
          row: picked.row,
          col: picked.col,
          itemId: rule.spawnItemId,
        });
      }
    }

    // Joker: merge_chain_absorb (e.g. Shaker Soul, capped at MAX_CHAIN_DEPTH = 4)
    let chainDepth = 0;
    for (const jokerId of jokers) {
      const rule = JOKERS_BY_ID[jokerId]?.boardRule;
      if (!rule || rule.kind !== 'merge_chain_absorb') continue;
      const hardCap = Math.min(rule.maxChainDepth, MAX_CHAIN_DEPTH);
      while (chainDepth < hardCap) {
        const curId = nextBoard[toRow][toCol].itemId;
        const curDef = curId ? ITEMS_BY_ID[curId] : undefined;
        if (!curDef || curDef.level > rule.maxSourceLevel || !curDef.nextLevelId) {
          break;
        }
        const matchNeighbor = getNeighbors(nextBoard, toRow, toCol).find(
          (n) => n.itemId === curId && n.obstacle === 'NONE' && !n.isLocked
        );
        if (!matchNeighbor) break;

        if (matchNeighbor.spiritInfused) {
          infused = true;
          nextBoard[toRow][toCol].spiritInfused = true;
        }
        nextBoard[matchNeighbor.row][matchNeighbor.col].itemId = null;
        nextBoard[matchNeighbor.row][matchNeighbor.col].spiritInfused = false;
        finalResultId = curDef.nextLevelId;
        nextBoard[toRow][toCol].itemId = finalResultId;
        chainDepth++;
        feverDelta += 5;
      }
      break;
    }

    // Joker: catalyst_step_refund (e.g. Ahong Bento)
    let stepRefunded = 0;
    for (const jokerId of jokers) {
      const rule = JOKERS_BY_ID[jokerId]?.boardRule;
      if (!rule || rule.kind !== 'catalyst_step_refund') continue;
      if (stepRefundsThisStage >= rule.maxRefundPerStage) continue;
      if (catalystsTriggered.length >= rule.minCatalysts || chainDepth >= 1) {
        const { value: roll, nextPrng } = nextFloat(currentPrng);
        currentPrng = nextPrng;
        if (roll < rule.chance) {
          stepRefunded = 1;
          break;
        }
      }
    }

    const mergeScoreDelta = calculateMergeResonanceScore({
      resultItemId: finalResultId,
      catalystsTriggered,
      chainDepth,
      jokers,
      feverActive,
      spiritInfused: infused,
    });

    return {
      success: true,
      action: mergeCheck.isDarkCuisine ? 'DARK_MERGE' : 'MERGE',
      board: nextBoard,
      resultItemId: finalResultId,
      clearedObstacles,
      quenchedScorched,
      feverDelta,
      skippedLevel,
      darkRecipe: mergeCheck.darkRecipe,
      path,
      spiritInfused: infused,
      catalystsTriggered,
      chainDepth,
      mergeScoreDelta,
      spawnedByproducts,
      stepRefunded,
      prng: currentPrng,
    };
  }

  // Otherwise swap — ONLY allowed when 4-directionally adjacent
  const isAdjacent = Math.abs(fromRow - toRow) + Math.abs(fromCol - toCol) === 1;
  if (!isAdjacent) {
    return makeNoOpMergeResult(board, prng, 'PATH_BLOCKED');
  }

  nextBoard[toRow][toCol].itemId = fromCell.itemId;
  nextBoard[toRow][toCol].spiritInfused = Boolean(fromCell.spiritInfused);
  nextBoard[fromRow][fromCol].itemId = toCell.itemId;
  nextBoard[fromRow][fromCol].spiritInfused = Boolean(toCell.spiritInfused);

  return {
    success: true,
    action: 'SWAP',
    board: nextBoard,
    resultItemId: toCell.itemId,
    clearedObstacles: [],
    quenchedScorched: false,
    feverDelta: 0,
    skippedLevel: false,
    darkRecipe: null,
    path,
    catalystsTriggered: [],
    chainDepth: 0,
    mergeScoreDelta: 0,
    spawnedByproducts: [],
    stepRefunded: 0,
    prng,
  };
}

/**
 * Pure reverse-split action unlocked by `unlock_split` Joker (e.g. Mimi's Thermos).
 * Splits a Lv.3+ linear item into two `level - 1` items using an adjacent empty playable cell.
 */
export function splitCell(params: {
  board: BoardCell[][];
  row: number;
  col: number;
  jokers: readonly string[];
  splitsUsedThisStage: number;
}): SplitCellResult {
  const { board, row, col, jokers, splitsUsedThisStage } = params;

  let maxSplits = 0;
  let hasUnlock = false;
  for (const jokerId of jokers) {
    const rule = JOKERS_BY_ID[jokerId]?.boardRule;
    if (rule?.kind === 'unlock_split') {
      hasUnlock = true;
      maxSplits = Math.max(maxSplits, rule.maxSplitsPerStage);
    }
  }

  if (!hasUnlock) {
    return {
      success: false,
      reason: 'NO_UNLOCK_JOKER',
      board,
      splitIntoItemId: null,
      spawnedAt: null,
      splitsUsedThisStage,
    };
  }

  if (splitsUsedThisStage >= maxSplits) {
    return {
      success: false,
      reason: 'SPLIT_LIMIT_REACHED',
      board,
      splitIntoItemId: null,
      spawnedAt: null,
      splitsUsedThisStage,
    };
  }

  if (!isValidCoord(board, row, col) || board[row][col].terrain === 'VOID') {
    return {
      success: false,
      reason: 'INVALID_CELL',
      board,
      splitIntoItemId: null,
      spawnedAt: null,
      splitsUsedThisStage,
    };
  }

  const cell = board[row][col];
  if (cell.isLocked || cell.obstacle !== 'NONE' || !cell.itemId || SPAWNERS_BY_ID[cell.itemId]) {
    return {
      success: false,
      reason: 'CANNOT_SPLIT',
      board,
      splitIntoItemId: null,
      spawnedAt: null,
      splitsUsedThisStage,
    };
  }

  const item = ITEMS_BY_ID[cell.itemId];
  if (!item || item.level < 3) {
    return {
      success: false,
      reason: 'CANNOT_SPLIT',
      board,
      splitIntoItemId: null,
      spawnedAt: null,
      splitsUsedThisStage,
    };
  }

  const prevItem = ITEMS.find(
    (it) => it.line === item.line && it.level === item.level - 1 && it.nextLevelId === item.id
  );
  if (!prevItem) {
    return {
      success: false,
      reason: 'CANNOT_SPLIT',
      board,
      splitIntoItemId: null,
      spawnedAt: null,
      splitsUsedThisStage,
    };
  }

  const adjEmpty = getNeighbors(board, row, col).filter(
    (n) => n.obstacle === 'NONE' && !n.isLocked && n.itemId === null
  );
  if (adjEmpty.length === 0) {
    return {
      success: false,
      reason: 'NO_ADJACENT_EMPTY',
      board,
      splitIntoItemId: null,
      spawnedAt: null,
      splitsUsedThisStage,
    };
  }

  const dest = adjEmpty[0];
  const nextBoard = cloneBoard(board);
  nextBoard[row][col].itemId = prevItem.id;
  nextBoard[dest.row][dest.col].itemId = prevItem.id;
  nextBoard[dest.row][dest.col].spiritInfused = false;

  return {
    success: true,
    board: nextBoard,
    splitIntoItemId: prevItem.id,
    spawnedAt: { row: dest.row, col: dest.col },
    splitsUsedThisStage: splitsUsedThisStage + 1,
  };
}

/**
 * Recycle an unlocked non-spawner item for +1 shopGold (0 steps).
 */
export function recycleCell(board: BoardCell[][], row: number, col: number): RecycleResult {
  if (!isValidCoord(board, row, col) || board[row][col].terrain === 'VOID') {
    return {
      success: false,
      reason: 'INVALID_CELL',
      board,
      recycledItemId: null,
      goldEarned: 0,
    };
  }

  const cell = board[row][col];
  if (!cell.itemId) {
    return {
      success: false,
      reason: 'EMPTY_CELL',
      board,
      recycledItemId: null,
      goldEarned: 0,
    };
  }

  if (cell.isLocked || cell.obstacle !== 'NONE') {
    return {
      success: false,
      reason: 'LOCKED_CELL',
      board,
      recycledItemId: null,
      goldEarned: 0,
    };
  }

  if (SPAWNERS_BY_ID[cell.itemId]) {
    return {
      success: false,
      reason: 'CANNOT_RECYCLE_SPAWNER',
      board,
      recycledItemId: null,
      goldEarned: 0,
    };
  }

  const nextBoard = cloneBoard(board);
  const recycledItemId = nextBoard[row][col].itemId;
  nextBoard[row][col].itemId = null;
  nextBoard[row][col].spiritInfused = false;

  return {
    success: true,
    board: nextBoard,
    recycledItemId,
    goldEarned: 1,
  };
}

/**
 * Gravity drop within columns, strictly skipping VOID and locked/obstacle cells.
 */
export function applyGravityDrop(board: BoardCell[][]): BoardCell[][] {
  const nextBoard = cloneBoard(board);
  const rows = nextBoard.length;
  const cols = nextBoard[0]?.length ?? 0;

  for (let c = 0; c < cols; c++) {
    // Scan bottom-up; items can fall into lower empty playable cells in the same contiguous non-VOID/non-locked segment
    let writeRow = rows - 1;
    while (writeRow >= 0) {
      const target = nextBoard[writeRow][c];
      if (target.terrain === 'VOID' || target.obstacle !== 'NONE' || target.isLocked) {
        writeRow--;
        continue;
      }
      if (target.itemId !== null) {
        writeRow--;
        continue;
      }

      // Find nearest movable item above in the same column without crossing VOID/obstacles
      let readRow = writeRow - 1;
      let foundRow = -1;
      while (readRow >= 0) {
        const src = nextBoard[readRow][c];
        if (src.terrain === 'VOID' || src.obstacle !== 'NONE' || src.isLocked) {
          break;
        }
        if (src.itemId !== null && !SPAWNERS_BY_ID[src.itemId]) {
          foundRow = readRow;
          break;
        }
        readRow--;
      }

      if (foundRow !== -1) {
        nextBoard[writeRow][c].itemId = nextBoard[foundRow][c].itemId;
        nextBoard[writeRow][c].spiritInfused = Boolean(nextBoard[foundRow][c].spiritInfused);
        nextBoard[foundRow][c].itemId = null;
        nextBoard[foundRow][c].spiritInfused = false;
        writeRow--;
      } else {
        writeRow--;
      }
    }
  }

  return nextBoard;
}

/**
 * Remap retained items from a previous stage board to a new layout, never landing on VOID.
 */
export function remapItemsToNewLayout(params: {
  oldBoard: BoardCell[][];
  newLayout: BoardLayoutConfig;
  activeSpawners: Array<'spawner_tea' | 'spawner_alchemy'>;
  starterId: StarterId;
  prng: PrngState;
}): {
  board: BoardCell[][];
  rows: number;
  cols: number;
  prng: PrngState;
} {
  const init = initializeStageBoard({
    layout: params.newLayout,
    activeSpawners: params.activeSpawners,
    starterId: params.starterId,
    prng: params.prng,
  });

  // Collect non-spawner items from oldBoard
  const retainedItems: Array<{
    itemId: string;
    spiritInfused: boolean;
    oldRow: number;
    oldCol: number;
  }> = [];
  for (let r = 0; r < params.oldBoard.length; r++) {
    for (let c = 0; c < params.oldBoard[r].length; c++) {
      const cell = params.oldBoard[r][c];
      if (cell.terrain !== 'VOID' && cell.itemId && !SPAWNERS_BY_ID[cell.itemId]) {
        retainedItems.push({
          itemId: cell.itemId,
          spiritInfused: Boolean(cell.spiritInfused),
          oldRow: r,
          oldCol: c,
        });
      }
    }
  }

  const nextBoard = cloneBoard(init.board);
  for (const item of retainedItems) {
    const empty = getEmptyPlayableCells(nextBoard);
    if (empty.length === 0) break;
    // Map to nearest valid empty playable cell by Manhattan distance
    empty.sort(
      (a, b) =>
        Math.abs(a.row - item.oldRow) +
        Math.abs(a.col - item.oldCol) -
        (Math.abs(b.row - item.oldRow) + Math.abs(b.col - item.oldCol))
    );
    const dest = empty[0];
    nextBoard[dest.row][dest.col].itemId = item.itemId;
    nextBoard[dest.row][dest.col].spiritInfused = item.spiritInfused;
  }

  return {
    board: nextBoard,
    rows: init.rows,
    cols: init.cols,
    prng: init.prng,
  };
}

/**
 * Thunder strike mechanic (strictly operates on playableCells, never VOID).
 */
export function applyThunderStrike(board: BoardCell[][], prng: PrngState): ThunderStrikeResult {
  const candidates = getPlayableCells(board).filter(
    (c) => c.obstacle === 'NONE' && (!c.itemId || !SPAWNERS_BY_ID[c.itemId])
  );
  if (candidates.length === 0) {
    return { triggered: false, target: null, outcome: 'NONE', board, prng };
  }

  const { item: target, nextPrng: prng1 } = pickOne(prng, candidates);
  const { value: roll, nextPrng: prng2 } = nextFloat(prng1);
  const nextBoard = cloneBoard(board);

  if (target.itemId) {
    const item = ITEMS_BY_ID[target.itemId];
    if (item && item.level <= 3 && roll < 0.55) {
      const upgradedId = item.line === 'alchemy' ? 'alchemy_4' : 'tea_4';
      nextBoard[target.row][target.col].itemId = upgradedId;
      return {
        triggered: true,
        target: { row: target.row, col: target.col },
        outcome: 'UPGRADED',
        board: nextBoard,
        prng: prng2,
      };
    }
  }

  nextBoard[target.row][target.col].terrain = 'SCORCHED';
  return {
    triggered: true,
    target: { row: target.row, col: target.col },
    outcome: 'SCORCHED',
    board: nextBoard,
    prng: prng2,
  };
}

/**
 * Auto-merge two identical low-level items (for Chill Mart / Danny's Cats).
 */
export function applyAutoMerge(board: BoardCell[][], maxLevel = 3): AutoMergeResult {
  const byItemId = new Map<string, BoardCell[]>();
  for (const cell of getPlayableCells(board)) {
    if (!cell.itemId || cell.isLocked || cell.obstacle !== 'NONE') continue;
    if (SPAWNERS_BY_ID[cell.itemId]) continue;
    const def = ITEMS_BY_ID[cell.itemId];
    if (!def || def.level > maxLevel || !def.nextLevelId) continue;

    const list = byItemId.get(cell.itemId) ?? [];
    list.push(cell);
    byItemId.set(cell.itemId, list);
  }

  for (const [, cells] of byItemId) {
    if (cells.length >= 2) {
      const [first, second] = cells;
      const nextId = getNextMergeItemId(first.itemId!);
      if (!nextId) continue;

      const nextBoard = cloneBoard(board);
      const infused = Boolean(
        first.spiritInfused ||
          second.spiritInfused ||
          second.terrain === 'SPIRIT_VEIN'
      );
      nextBoard[first.row][first.col].itemId = null;
      nextBoard[first.row][first.col].spiritInfused = false;
      nextBoard[second.row][second.col].itemId = nextId;
      nextBoard[second.row][second.col].spiritInfused = infused;
      const upgradedDef = ITEMS_BY_ID[nextId];

      return {
        merged: true,
        from: { row: first.row, col: first.col },
        to: { row: second.row, col: second.col },
        resultItemId: nextId,
        bonusScore: upgradedDef ? Math.round(upgradedDef.baseScore * 0.5) : 20,
        board: nextBoard,
      };
    }
  }

  return {
    merged: false,
    from: null,
    to: null,
    resultItemId: null,
    bonusScore: 0,
    board,
  };
}

/**
 * Spread toxic mist from an existing TOXIC_MIST cell to an adjacent non-VOID playable cell.
 * Safe no-op if no eligible adjacent cell exists.
 */
export function spreadToxicMist(board: BoardCell[][], prng: PrngState): ToxicMistSpreadResult {
  const mistCells = getPlayableCells(board).filter((c) => c.terrain === 'TOXIC_MIST');
  if (mistCells.length === 0) {
    return { spread: false, target: null, board, prng };
  }

  const candidateMap = new Map<string, BoardCell>();
  for (const mistCell of mistCells) {
    for (const neighbor of getNeighbors(board, mistCell.row, mistCell.col)) {
      if (
        neighbor.terrain !== 'VOID' &&
        neighbor.terrain !== 'TOXIC_MIST' &&
        neighbor.terrain !== 'SPIRIT_VEIN' &&
        neighbor.obstacle === 'NONE' &&
        (!neighbor.itemId || !SPAWNERS_BY_ID[neighbor.itemId])
      ) {
        candidateMap.set(`${neighbor.row},${neighbor.col}`, neighbor);
      }
    }
  }

  const candidates = Array.from(candidateMap.values());
  if (candidates.length === 0) {
    return { spread: false, target: null, board, prng };
  }

  const { item: target, nextPrng } = pickOne(prng, candidates);
  const nextBoard = cloneBoard(board);
  nextBoard[target.row][target.col].terrain = 'TOXIC_MIST';

  return {
    spread: true,
    target: { row: target.row, col: target.col },
    board: nextBoard,
    prng: nextPrng,
  };
}

/**
 * Move an existing goblin (RUBBLE) obstacle to an adjacent empty non-VOID cell.
 * Safe no-op if no goblin obstacle exists or all are blocked.
 */
export function moveGoblin(board: BoardCell[][], prng: PrngState): GoblinMoveResult {
  const goblinCells = getPlayableCells(board).filter((c) => c.obstacle === 'RUBBLE');
  if (goblinCells.length === 0) {
    return { moved: false, from: null, to: null, board, prng };
  }

  const validMoves: Array<{ from: GridCoord; to: GridCoord }> = [];
  for (const fromCell of goblinCells) {
    for (const neighbor of getNeighbors(board, fromCell.row, fromCell.col)) {
      if (
        neighbor.terrain !== 'VOID' &&
        neighbor.obstacle === 'NONE' &&
        !neighbor.isLocked &&
        neighbor.itemId === null
      ) {
        validMoves.push({
          from: { row: fromCell.row, col: fromCell.col },
          to: { row: neighbor.row, col: neighbor.col },
        });
      }
    }
  }

  if (validMoves.length === 0) {
    return { moved: false, from: null, to: null, board, prng };
  }

  const { item: chosen, nextPrng } = pickOne(prng, validMoves);
  const nextBoard = cloneBoard(board);
  nextBoard[chosen.from.row][chosen.from.col].obstacle = 'NONE';
  nextBoard[chosen.from.row][chosen.from.col].isLocked = false;
  nextBoard[chosen.to.row][chosen.to.col].obstacle = 'RUBBLE';
  nextBoard[chosen.to.row][chosen.to.col].isLocked = true;

  return {
    moved: true,
    from: chosen.from,
    to: chosen.to,
    board: nextBoard,
    prng: nextPrng,
  };
}

/**
 * Generate a scaled StageConfig for Endless Mode (day > 7: 24H 無盡大夜班).
 */
export function generateEndlessStage(day: number): StageConfig {
  const safeDay = Math.max(8, Math.floor(day));
  const endlessIndex = safeDay - 7;
  const baseTarget = STAGES_BY_DAY[7]?.targetScore ?? 120000;
  const scaledTarget = Math.min(
    Number.MAX_SAFE_INTEGER,
    Math.round(baseTarget * Math.pow(1.45, endlessIndex))
  );
  const maxSteps = 35 + Math.min(10, Math.floor(endlessIndex / 2));

  // Cycle through the richer Day 3-7 layouts for endless variety
  const endlessLayouts = LAYOUTS.length > 2 ? LAYOUTS.slice(2) : LAYOUTS;
  const layout = endlessLayouts[(endlessIndex - 1) % endlessLayouts.length];

  return {
    day: safeDay,
    title: `24H 無盡大夜班：第 ${safeDay} 夜`,
    targetScore: scaledTarget,
    maxSteps,
    layoutId: layout.id,
    activeSpawners: ['spawner_tea', 'spawner_alchemy'],
    unlockedFeatures: getUnlockedFeaturesForDay(safeDay),
    mechanics: {
      hasThunderStrikes: true,
      hasToxicMist: true,
      hasMovingGoblin: true,
      hasFeverMode: true,
    },
  };
}

/**
 * Resolve StageConfig for any day (1-7 story stages, 8+ Endless Mode).
 */
export function getStageConfigForDay(day: number): StageConfig {
  const safeDay = Math.max(1, Math.floor(day));
  if (safeDay <= 7) {
    return STAGES_BY_DAY[safeDay] ?? STAGES_BY_DAY[1];
  }
  return generateEndlessStage(safeDay);
}
