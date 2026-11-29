import { validatePair, validateSerialGroup } from './rules';
import { getEffectiveTile, isOkeyTile } from './tiles';
import { MeldType, OkeyDef, Tile, TileColor } from './types';

export interface EvaluatedGroup {
  slotIndices: number[];
  tiles: Tile[];
  valid: boolean;
  type: MeldType | null;
  score: number;
}

export interface RackEvaluation {
  groups: EvaluatedGroup[];
  serialGroups: EvaluatedGroup[];
  pairGroups: EvaluatedGroup[];
  totalSerialScore: number;
  totalPairsCount: number;
}

/**
 * Scans the 2x14 rack slots (0..13 top row, 14..27 bottom row).
 * Contiguous tiles separated by empty slots (null) or row breaks form candidate groups!
 */
export function evaluateRackSlots(slots: (Tile | null)[], okeyDef: OkeyDef): RackEvaluation {
  const rawSegments: { slotIndices: number[]; tiles: Tile[] }[] = [];

  for (let row = 0; row < 2; row++) {
    let currentIndices: number[] = [];
    let currentTiles: Tile[] = [];

    for (let col = 0; col < 14; col++) {
      const idx = row * 14 + col;
      const t = slots[idx];
      if (t) {
        currentIndices.push(idx);
        currentTiles.push(t);
      } else if (currentTiles.length > 0) {
        rawSegments.push({ slotIndices: currentIndices, tiles: currentTiles });
        currentIndices = [];
        currentTiles = [];
      }
    }
    if (currentTiles.length > 0) {
      rawSegments.push({ slotIndices: currentIndices, tiles: currentTiles });
    }
  }

  const groups: EvaluatedGroup[] = [];
  const serialGroups: EvaluatedGroup[] = [];
  const pairGroups: EvaluatedGroup[] = [];
  let totalSerialScore = 0;
  let totalPairsCount = 0;

  for (const seg of rawSegments) {
    if (seg.tiles.length >= 3) {
      const res = validateSerialGroup(seg.tiles, okeyDef);
      const grp: EvaluatedGroup = {
        slotIndices: seg.slotIndices,
        tiles: seg.tiles,
        valid: res.valid,
        type: res.type,
        score: res.score,
      };
      groups.push(grp);
      if (res.valid) {
        serialGroups.push(grp);
        totalSerialScore += res.score;
      }
    } else if (seg.tiles.length === 2) {
      const res = validatePair(seg.tiles, okeyDef);
      const grp: EvaluatedGroup = {
        slotIndices: seg.slotIndices,
        tiles: seg.tiles,
        valid: res.valid,
        type: res.type,
        score: res.score,
      };
      groups.push(grp);
      if (res.valid) {
        pairGroups.push(grp);
        totalPairsCount += 1;
      }
    }
  }

  return {
    groups,
    serialGroups,
    pairGroups,
    totalSerialScore,
    totalPairsCount,
  };
}

/**
 * Finds high-scoring non-overlapping serial melds (sets + runs) from a hand of tiles.
 * Used both by the Smart Rack "Seri Diz" helper and the AI decision engine!
 */
export function findBestSerialPartition(
  hand: Tile[],
  okeyDef: OkeyDef
): { melds: { type: 'set' | 'run'; tiles: Tile[]; score: number }[]; leftovers: Tile[]; totalScore: number } {
  const candidates: { type: 'set' | 'run'; tiles: Tile[]; score: number; ids: Set<string> }[] = [];
  const okeys = hand.filter((t) => isOkeyTile(t, okeyDef));
  const normals = hand.filter((t) => !isOkeyTile(t, okeyDef));

  // 1. Candidate Runs per color
  const byColor = new Map<TileColor, Tile[]>();
  for (const t of normals) {
    const eff = getEffectiveTile(t, okeyDef);
    const list = byColor.get(eff.color) || [];
    list.push(t);
    byColor.set(eff.color, list);
  }

  for (const [, colorTiles] of byColor.entries()) {
    // Group unique numbers (prefer keeping one copy of each number for a run)
    const byNum = new Map<number, Tile[]>();
    for (const t of colorTiles) {
      const n = getEffectiveTile(t, okeyDef).number;
      const arr = byNum.get(n) || [];
      arr.push(t);
      byNum.set(n, arr);
    }

    // Enumerate contiguous runs of length 3..13 (including 12-13-1) without wilds
    for (let start = 1; start <= 12; start++) {
      const runTiles: Tile[] = [];
      for (let len = 1; len <= 13; len++) {
        const end = start + len - 1;
        if (end > 14) break;
        const val = end === 14 ? 1 : end;
        const bucket = byNum.get(val);
        if (!bucket || bucket.length === 0) break;
        runTiles.push(bucket[0]);
        if (runTiles.length >= 3) {
          const check = validateSerialGroup(runTiles, okeyDef);
          if (check.valid && check.type === 'run') {
            candidates.push({
              type: 'run',
              tiles: [...check.orderedTiles],
              score: check.score,
              ids: new Set(runTiles.map((x) => x.id)),
            });
          }
        }
      }
    }

    // Also enumerate runs using 1 Okey to bridge a single gap or extend
    if (okeys.length > 0) {
      const okey = okeys[0];
      for (let start = 1; start <= 12; start++) {
        for (let len = 3; len <= 7; len++) {
          const end = start + len - 1;
          if (end > 14) break;
          const seq: number[] = [];
          for (let v = start; v <= end; v++) seq.push(v === 14 ? 1 : v);
          const picked: Tile[] = [];
          let gaps = 0;
          for (const n of seq) {
            const bucket = byNum.get(n);
            if (bucket && bucket.length > 0) {
              picked.push(bucket[0]);
            } else {
              gaps++;
              picked.push(okey);
            }
          }
          if (gaps === 1 && picked.length >= 3) {
            const check = validateSerialGroup(picked, okeyDef);
            if (check.valid && check.type === 'run') {
              candidates.push({
                type: 'run',
                tiles: [...check.orderedTiles],
                score: check.score,
                ids: new Set(picked.map((x) => x.id)),
              });
            }
          }
        }
      }
    }
  }

  // 2. Candidate Sets per number
  const byNumber = new Map<number, Tile[]>();
  for (const t of normals) {
    const n = getEffectiveTile(t, okeyDef).number;
    const arr = byNumber.get(n) || [];
    arr.push(t);
    byNumber.set(n, arr);
  }

  for (const [, numTiles] of byNumber.entries()) {
    const uniqueByColor = new Map<TileColor, Tile>();
    for (const t of numTiles) {
      const c = getEffectiveTile(t, okeyDef).color;
      if (!uniqueByColor.has(c)) uniqueByColor.set(c, t);
    }
    const distinct = Array.from(uniqueByColor.values());
    if (distinct.length >= 3) {
      // 3-combinations and 4-combination
      if (distinct.length === 4) {
        const check4 = validateSerialGroup(distinct, okeyDef);
        if (check4.valid && check4.type === 'set') {
          candidates.push({
            type: 'set',
            tiles: [...check4.orderedTiles],
            score: check4.score,
            ids: new Set(distinct.map((x) => x.id)),
          });
        }
        // Also all 4 subsets of 3
        for (let skip = 0; skip < 4; skip++) {
          const sub = distinct.filter((_, i) => i !== skip);
          const check3 = validateSerialGroup(sub, okeyDef);
          if (check3.valid && check3.type === 'set') {
            candidates.push({
              type: 'set',
              tiles: [...check3.orderedTiles],
              score: check3.score,
              ids: new Set(sub.map((x) => x.id)),
            });
          }
        }
      } else {
        const check3 = validateSerialGroup(distinct, okeyDef);
        if (check3.valid && check3.type === 'set') {
          candidates.push({
            type: 'set',
            tiles: [...check3.orderedTiles],
            score: check3.score,
            ids: new Set(distinct.map((x) => x.id)),
          });
        }
      }
    } else if (distinct.length === 2 && okeys.length > 0) {
      const withOkey = [...distinct, okeys[0]];
      const check = validateSerialGroup(withOkey, okeyDef);
      if (check.valid && check.type === 'set') {
        candidates.push({
          type: 'set',
          tiles: [...check.orderedTiles],
          score: check.score,
          ids: new Set(withOkey.map((x) => x.id)),
        });
      }
    }
  }

  // Deduplicate identical id sets and sort by score descending
  const uniqueCandidates: typeof candidates = [];
  const seenKeys = new Set<string>();
  for (const c of candidates) {
    const key = Array.from(c.ids).sort().join('|');
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      uniqueCandidates.push(c);
    }
  }
  uniqueCandidates.sort((a, b) => b.score - a.score);

  // Backtracking search (bounded to top 28 candidates for instant <2ms execution)
  const pool = uniqueCandidates.slice(0, 28);
  let bestScore = 0;
  let bestChoice: typeof candidates = [];

  function backtrack(idx: number, usedIds: Set<string>, chosen: typeof candidates, score: number) {
    if (score > bestScore) {
      bestScore = score;
      bestChoice = [...chosen];
    }
    if (idx >= pool.length) return;

    // Upper bound pruning
    let remainingPossible = 0;
    for (let i = idx; i < pool.length && i < idx + 6; i++) {
      remainingPossible += pool[i].score;
    }
    if (score + remainingPossible <= bestScore) return;

    for (let i = idx; i < pool.length; i++) {
      const cand = pool[i];
      let conflict = false;
      for (const id of cand.ids) {
        if (usedIds.has(id)) {
          conflict = true;
          break;
        }
      }
      if (conflict) continue;

      for (const id of cand.ids) usedIds.add(id);
      chosen.push(cand);
      backtrack(i + 1, usedIds, chosen, score + cand.score);
      chosen.pop();
      for (const id of cand.ids) usedIds.delete(id);
    }
  }

  backtrack(0, new Set(), [], 0);

  const usedFinal = new Set<string>();
  for (const m of bestChoice) {
    for (const id of m.ids) usedFinal.add(id);
  }
  const leftovers = hand.filter((t) => !usedFinal.has(t.id));

  // Sort leftovers neatly by color and number
  const colorOrder: Record<TileColor, number> = { red: 0, black: 1, blue: 2, yellow: 3 };
  leftovers.sort((a, b) => {
    const wa = isOkeyTile(a, okeyDef) ? 1 : 0;
    const wb = isOkeyTile(b, okeyDef) ? 1 : 0;
    if (wa !== wb) return wb - wa;
    const ea = getEffectiveTile(a, okeyDef);
    const eb = getEffectiveTile(b, okeyDef);
    if (ea.color !== eb.color) return colorOrder[ea.color] - colorOrder[eb.color];
    return ea.number - eb.number;
  });

  return {
    melds: bestChoice.map((c) => ({ type: c.type, tiles: c.tiles, score: c.score })),
    leftovers,
    totalScore: bestScore,
  };
}

/**
 * Finds all pairs in hand (including pairing leftovers with Okey if desired).
 */
export function findBestPairs(
  hand: Tile[],
  okeyDef: OkeyDef
): { pairs: Tile[][]; leftovers: Tile[] } {
  const okeys = hand.filter((t) => isOkeyTile(t, okeyDef));
  const normals = hand.filter((t) => !isOkeyTile(t, okeyDef));

  const map = new Map<string, Tile[]>();
  for (const t of normals) {
    const eff = getEffectiveTile(t, okeyDef);
    const key = `${eff.color}-${eff.number}`;
    const arr = map.get(key) || [];
    arr.push(t);
    map.set(key, arr);
  }

  const pairs: Tile[][] = [];
  const singles: Tile[] = [];

  for (const [, bucket] of map.entries()) {
    if (bucket.length >= 2) {
      pairs.push([bucket[0], bucket[1]]);
      for (let i = 2; i < bucket.length; i++) singles.push(bucket[i]);
    } else {
      singles.push(bucket[0]);
    }
  }

  // Sort singles descending so highest value single pairs with Okey if needed
  singles.sort((a, b) => getEffectiveTile(b, okeyDef).number - getEffectiveTile(a, okeyDef).number);

  const remainingSingles: Tile[] = [];
  let okeyIdx = 0;
  for (const s of singles) {
    if (okeyIdx < okeys.length) {
      pairs.push([s, okeys[okeyIdx++]]);
    } else {
      remainingSingles.push(s);
    }
  }
  while (okeyIdx + 1 < okeys.length) {
    pairs.push([okeys[okeyIdx], okeys[okeyIdx + 1]]);
    okeyIdx += 2;
  }
  if (okeyIdx < okeys.length) {
    remainingSingles.unshift(okeys[okeyIdx]);
  }

  return { pairs, leftovers: remainingSingles };
}

/**
 * Arranges a 2x14 rack (28 slots) neatly with 1-slot gaps between melds/pairs.
 */
export function arrangeRackSlotsSmart(
  hand: Tile[],
  okeyDef: OkeyDef,
  mode: 'runs' | 'pairs'
): (Tile | null)[] {
  const slots: (Tile | null)[] = Array(28).fill(null);

  if (mode === 'runs') {
    const { melds, leftovers } = findBestSerialPartition(hand, okeyDef);
    let row = 0;
    let col = 0;

    for (const meld of melds) {
      if (col + meld.tiles.length > 14) {
        row++;
        col = 0;
      }
      if (row >= 2) break;
      for (const t of meld.tiles) {
        slots[row * 14 + col] = t;
        col++;
      }
      col++; // leave 1 gap
    }

    // Place leftovers starting from row 1 if possible, or wherever free
    let placedIds = new Set(slots.filter(Boolean).map((t) => (t as Tile).id));
    const toPlace = leftovers.filter((t) => !placedIds.has(t.id));

    let lRow = row === 0 ? 1 : row;
    let lCol = lRow === row ? col : 0;

    for (const t of toPlace) {
      while (lRow < 2 && (lCol >= 14 || slots[lRow * 14 + lCol] !== null)) {
        lCol++;
        if (lCol >= 14) {
          lRow++;
          lCol = 0;
        }
      }
      if (lRow < 2) {
        slots[lRow * 14 + lCol] = t;
        lCol++;
        placedIds.add(t.id);
      } else {
        // fallback to any empty slot
        const emptyIdx = slots.findIndex((s) => s === null);
        if (emptyIdx !== -1) {
          slots[emptyIdx] = t;
          placedIds.add(t.id);
        }
      }
    }
    return slots;
  } else {
    const { pairs, leftovers } = findBestPairs(hand, okeyDef);
    let row = 0;
    let col = 0;
    for (const pair of pairs) {
      if (col + 2 > 14) {
        row++;
        col = 0;
      }
      if (row >= 2) break;
      slots[row * 14 + col] = pair[0];
      slots[row * 14 + col + 1] = pair[1];
      col += 3; // 2 tiles + 1 gap
    }

    const placedIds = new Set(slots.filter(Boolean).map((t) => (t as Tile).id));
    const toPlace = leftovers.filter((t) => !placedIds.has(t.id));

    let lRow = row === 0 ? 1 : row;
    let lCol = lRow === row ? col : 0;
    for (const t of toPlace) {
      while (lRow < 2 && (lCol >= 14 || slots[lRow * 14 + lCol] !== null)) {
        lCol++;
        if (lCol >= 14) {
          lRow++;
          lCol = 0;
        }
      }
      if (lRow < 2) {
        slots[lRow * 14 + lCol] = t;
        lCol++;
      } else {
        const emptyIdx = slots.findIndex((s) => s === null);
        if (emptyIdx !== -1) slots[emptyIdx] = t;
      }
    }
    return slots;
  }
}
