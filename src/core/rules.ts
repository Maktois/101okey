import { getEffectiveTile, isOkeyTile } from './tiles';
import { Meld, MeldType, OkeyDef, Tile, TileColor } from './types';

export interface GroupValidationResult {
  valid: boolean;
  type: MeldType | null;
  score: number;
  orderedTiles: Tile[];
  reason?: string;
}

/**
 * Validates whether a given list of tiles forms a valid Set (3-4 same number, different colors)
 * or Run (3-13 same color, consecutive numbers including 12-13-1 wrap).
 */
export function validateSerialGroup(tiles: Tile[], okeyDef: OkeyDef): GroupValidationResult {
  if (tiles.length < 3 || tiles.length > 13) {
    return { valid: false, type: null, score: 0, orderedTiles: tiles, reason: 'Per en az 3 taş olmalı' };
  }

  // Try Set first (3 or 4 tiles)
  if (tiles.length <= 4) {
    const setCheck = tryValidateSet(tiles, okeyDef);
    if (setCheck.valid) return setCheck;
  }

  // Try Run (3 to 13 tiles)
  const runCheck = tryValidateRun(tiles, okeyDef);
  if (runCheck.valid) return runCheck;

  return { valid: false, type: null, score: 0, orderedTiles: tiles, reason: 'Geçerli seri veya grup değil' };
}

function tryValidateSet(tiles: Tile[], okeyDef: OkeyDef): GroupValidationResult {
  if (tiles.length < 3 || tiles.length > 4) {
    return { valid: false, type: null, score: 0, orderedTiles: tiles };
  }

  const nonWilds: { tile: Tile; color: TileColor; number: number }[] = [];
  const wilds: Tile[] = [];

  for (const t of tiles) {
    const eff = getEffectiveTile(t, okeyDef);
    if (eff.isWild) {
      wilds.push(t);
    } else {
      nonWilds.push({ tile: t, color: eff.color, number: eff.number });
    }
  }

  if (nonWilds.length === 0) {
    // Only wilds? There are max 2 okeys in deck anyway, so length >= 3 guarantees >=1 non-wild
    return { valid: false, type: null, score: 0, orderedTiles: tiles };
  }

  const targetNum = nonWilds[0].number;
  const seenColors = new Set<TileColor>();

  for (const nw of nonWilds) {
    if (nw.number !== targetNum) {
      return { valid: false, type: null, score: 0, orderedTiles: tiles };
    }
    if (seenColors.has(nw.color)) {
      return { valid: false, type: null, score: 0, orderedTiles: tiles };
    }
    seenColors.add(nw.color);
  }

  const ordered = [...nonWilds.map((x) => x.tile), ...wilds];
  return {
    valid: true,
    type: 'set',
    score: targetNum * tiles.length,
    orderedTiles: ordered,
  };
}

function tryValidateRun(tiles: Tile[], okeyDef: OkeyDef): GroupValidationResult {
  if (tiles.length < 3 || tiles.length > 13) {
    return { valid: false, type: null, score: 0, orderedTiles: tiles };
  }

  const nonWilds: { tile: Tile; color: TileColor; number: number }[] = [];
  const wilds: Tile[] = [];

  for (const t of tiles) {
    const eff = getEffectiveTile(t, okeyDef);
    if (eff.isWild) {
      wilds.push(t);
    } else {
      nonWilds.push({ tile: t, color: eff.color, number: eff.number });
    }
  }

  if (nonWilds.length === 0) {
    return { valid: false, type: null, score: 0, orderedTiles: tiles };
  }

  const targetColor = nonWilds[0].color;
  for (const nw of nonWilds) {
    if (nw.color !== targetColor) {
      return { valid: false, type: null, score: 0, orderedTiles: tiles };
    }
  }

  // Check duplicate numbers among non-wilds
  const numMap = new Map<number, Tile>();
  for (const nw of nonWilds) {
    if (numMap.has(nw.number)) {
      return { valid: false, type: null, score: 0, orderedTiles: tiles };
    }
    numMap.set(nw.number, nw.tile);
  }

  // We test all possible starting positions 1..(14 - len + 1) where wrap at 14->1 is allowed only as the final element!
  // Valid sequence lengths: e.g. start=1..11 normally, or ending with 12-13-1 (so sequence values [start .. start+len-1] where 14 maps to 1).
  let bestScore = -1;
  let bestOrdered: Tile[] | null = null;

  for (let start = 1; start <= 12; start++) {
    const end = start + tiles.length - 1;
    if (end > 14) continue; // wrap can only go up to 14 (= 1)

    const seqNums: number[] = [];
    for (let v = start; v <= end; v++) {
      seqNums.push(v === 14 ? 1 : v);
    }

    // Check if every non-wild number is contained in seqNums
    let allContained = true;
    for (const num of numMap.keys()) {
      if (!seqNums.includes(num)) {
        allContained = false;
        break;
      }
    }
    if (!allContained) continue;

    // Assign non-wilds and wilds into seqNums slots
    const ordered: Tile[] = [];
    let wildIdx = 0;
    let score = 0;
    let ok = true;

    for (const n of seqNums) {
      const exactTile = numMap.get(n);
      if (exactTile) {
        ordered.push(exactTile);
        score += n;
      } else if (wildIdx < wilds.length) {
        ordered.push(wilds[wildIdx++]);
        score += n; // Wild takes the exact point value of the slot it represents!
      } else {
        ok = false;
        break;
      }
    }

    if (ok && wildIdx === wilds.length && score > bestScore) {
      bestScore = score;
      bestOrdered = ordered;
    }
  }

  if (bestOrdered) {
    return {
      valid: true,
      type: 'run',
      score: bestScore,
      orderedTiles: bestOrdered,
    };
  }

  return { valid: false, type: null, score: 0, orderedTiles: tiles };
}

/**
 * Validates whether a 2-tile group is a valid Pair (Çift).
 */
export function validatePair(tiles: Tile[], okeyDef: OkeyDef): GroupValidationResult {
  if (tiles.length !== 2) {
    return { valid: false, type: null, score: 0, orderedTiles: tiles, reason: 'Çift 2 taş olmalı' };
  }

  const eff0 = getEffectiveTile(tiles[0], okeyDef);
  const eff1 = getEffectiveTile(tiles[1], okeyDef);

  if (eff0.isWild || eff1.isWild) {
    const baseNum = eff0.isWild ? (eff1.isWild ? okeyDef.number : eff1.number) : eff0.number;
    return { valid: true, type: 'pair', score: baseNum * 2, orderedTiles: tiles };
  }

  if (eff0.color === eff1.color && eff0.number === eff1.number) {
    return { valid: true, type: 'pair', score: eff0.number * 2, orderedTiles: tiles };
  }

  return { valid: false, type: null, score: 0, orderedTiles: tiles, reason: 'Taşlar aynı renk ve sayı değil' };
}

/**
 * Checks if a single tile can legally extend an already-opened table meld (İşleme).
 * Returns the updated ordered tiles and score if valid, otherwise null.
 */
export function canExtendMeld(
  meld: Meld,
  tile: Tile,
  okeyDef: OkeyDef
): { valid: boolean; newTiles: Tile[]; newScore: number } {
  if (meld.type === 'pair') {
    return { valid: false, newTiles: meld.tiles, newScore: meld.score };
  }

  // Try appending to front or back (for runs) or adding to set
  const candidate = [...meld.tiles, tile];
  if (meld.type === 'set') {
    const res = tryValidateSet(candidate, okeyDef);
    if (res.valid) {
      return { valid: true, newTiles: res.orderedTiles, newScore: res.score };
    }
  } else if (meld.type === 'run') {
    const res = tryValidateRun(candidate, okeyDef);
    if (res.valid) {
      return { valid: true, newTiles: res.orderedTiles, newScore: res.score };
    }
  }

  return { valid: false, newTiles: meld.tiles, newScore: meld.score };
}

/**
 * Checks if discarding `tile` triggers İşlek Taş Cezası (+101) against any table meld.
 * Note: Discarding Okey is handled separately as Okey Atma Cezası (+101).
 */
export function findWorkableMeldForTile(tile: Tile, tableMelds: Meld[], okeyDef: OkeyDef): Meld | null {
  if (isOkeyTile(tile, okeyDef)) return null;
  for (const meld of tableMelds) {
    if (meld.type === 'pair') continue;
    const ext = canExtendMeld(meld, tile, okeyDef);
    if (ext.valid) {
      return meld;
    }
  }
  return null;
}

/**
 * Computes raw hand penalty value at round end for a player who opened.
 */
export function calculateRemainingHandScore(hand: Tile[], okeyDef: OkeyDef, multiplier: 1 | 2): number {
  let sum = 0;
  for (const t of hand) {
    if (isOkeyTile(t, okeyDef)) {
      sum += 101;
    } else {
      const eff = getEffectiveTile(t, okeyDef);
      sum += eff.number;
    }
  }
  return sum * multiplier;
}
