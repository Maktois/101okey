import { getOpeningRequirements } from './engine';
import { AI_PERSONAS } from './personas';
import { findBestPairs, findBestSerialPartition } from './rackHelpers';
import { canExtendMeld, findWorkableMeldForTile } from './rules';
import { getEffectiveTile, isOkeyTile } from './tiles';
import { GameCommand, GameState, PlayerSeat, Tile } from './types';

function leftNeighbor(seat: PlayerSeat): PlayerSeat {
  return ((seat + 3) % 4) as PlayerSeat;
}

export function decideAIDraw(state: GameState, seat: Exclude<PlayerSeat, 0>): GameCommand {
  const player = state.players[seat];
  const leftSeat = leftNeighbor(seat);
  const leftPile = state.players[leftSeat].discardPile;
  const sideTile = leftPile.length > 0 ? leftPile[leftPile.length - 1] : null;
  const diff = state.config.difficulty;

  if (sideTile && diff !== 'cirak') {
    const req = getOpeningRequirements(state);
    const hypotheticalHand = [...player.hand, sideTile];

    if (!player.hasOpened) {
      const serial = findBestSerialPartition(hypotheticalHand, state.okeyDef);
      const sideUsedInSerial = serial.melds.some((m) => m.tiles.some((t) => t.id === sideTile.id));
      const totalWithBuffer = serial.totalScore;
      // Ensure at least 1 tile stays for discarding
      const leavesDiscard = serial.leftovers.length >= 1 || serial.melds.some((m) => m.tiles.length >= 4);

      if (sideUsedInSerial && totalWithBuffer >= req.minScore && leavesDiscard) {
        return { type: 'DRAW_FROM_SIDE', seat };
      }

      const pairsRes = findBestPairs(hypotheticalHand, state.okeyDef);
      const sideUsedInPair = pairsRes.pairs.some((pair) => pair.some((t) => t.id === sideTile.id));
      if (
        sideUsedInPair &&
        pairsRes.pairs.length >= req.minPairs &&
        (pairsRes.leftovers.length >= 1 || pairsRes.pairs.length > req.minPairs)
      ) {
        return { type: 'DRAW_FROM_SIDE', seat };
      }
    } else {
      // Already opened: take side tile if it extends an existing meld AND leaves >=1 tile to discard
      if (player.hand.length >= 1) {
        const extendsTable = state.tableMelds.some((m) => canExtendMeld(m, sideTile, state.okeyDef).valid);
        if (extendsTable) {
          return { type: 'DRAW_FROM_SIDE', seat };
        }
        const serial = findBestSerialPartition(hypotheticalHand, state.okeyDef);
        const sideUsed = serial.melds.some((m) => m.tiles.some((t) => t.id === sideTile.id));
        if (sideUsed && serial.leftovers.length >= 1) {
          return { type: 'DRAW_FROM_SIDE', seat };
        }
      }
    }
  }

  return { type: 'DRAW_FROM_CENTER', seat };
}

/**
 * Returns the next single command the AI wants to perform during ACTION_PHASE.
 * Since an AI can open, lay extra melds, extend melds, and then discard in sequence,
 * the game loop calls this step-by-step with short realistic delays!
 */
export function decideAIAction(state: GameState, seat: Exclude<PlayerSeat, 0>): GameCommand {
  const player = state.players[seat];
  const persona = AI_PERSONAS[seat];
  const req = getOpeningRequirements(state);
  const diff = state.config.difficulty;

  // 1. If not opened yet, check opening possibilities
  if (!player.hasOpened) {
    const serial = findBestSerialPartition(player.hand, state.okeyDef);
    const pairsRes = findBestPairs(player.hand, state.okeyDef);

    const sideId = state.sideTileDrawnId;
    const minBuffer = diff === 'usta' ? persona.minOpenBuffer : 0;

    // Evaluate Pairs opening (Furkan loves pairs!)
    const canPairs =
      pairsRes.pairs.length >= req.minPairs &&
      (!sideId || pairsRes.pairs.some((pr) => pr.some((t) => t.id === sideId)));

    // Evaluate Serial opening
    const canSerial =
      serial.totalScore >= req.minScore + (sideId ? 0 : minBuffer) &&
      (!sideId || serial.melds.some((m) => m.tiles.some((t) => t.id === sideId)));

    const preferPairs =
      canPairs &&
      (!canSerial || (persona.pairPreference >= 0.55 && pairsRes.pairs.length >= req.minPairs));

    if (preferPairs) {
      let chosenPairs = [...pairsRes.pairs];
      // Ensure at least 1 tile remains to discard
      if (pairsRes.leftovers.length === 0 && chosenPairs.length > req.minPairs) {
        chosenPairs = chosenPairs.slice(0, chosenPairs.length - 1);
      }
      if (player.hand.length - chosenPairs.length * 2 >= 1) {
        return {
          type: 'OPEN_HAND',
          seat,
          groups: chosenPairs,
          mode: 'pairs',
        };
      }
    }

    if (canSerial) {
      let chosenMelds = serial.melds.map((m) => [...m.tiles]);
      const usedCount = chosenMelds.reduce((acc, m) => acc + m.length, 0);
      if (player.hand.length - usedCount === 0) {
        // Need 1 tile to discard! Trim a 4+ tile run/set down by 1 if score still >= minScore
        for (let i = 0; i < chosenMelds.length; i++) {
          if (chosenMelds[i].length >= 4) {
            chosenMelds[i] = chosenMelds[i].slice(0, chosenMelds[i].length - 1);
            break;
          }
        }
      }
      if (player.hand.length - chosenMelds.reduce((a, m) => a + m.length, 0) >= 1) {
        return {
          type: 'OPEN_HAND',
          seat,
          groups: chosenMelds,
          mode: 'serial',
        };
      }
    }

    // If AI accidentally holds a side tile and cannot open, return it
    if (sideId) {
      return { type: 'RETURN_SIDE_TILE', seat };
    }
  } else {
    // Already opened: try laying new melds or extending table melds (keep >= 1 tile to discard!)
    if (player.hand.length >= 2) {
      const serial = findBestSerialPartition(player.hand, state.okeyDef);
      if (serial.melds.length > 0) {
        const firstMeld = serial.melds[0];
        if (player.hand.length - firstMeld.tiles.length >= 1) {
          return { type: 'LAY_MELD', seat, tiles: firstMeld.tiles };
        }
      }

      // Check extending existing table melds (prioritize extending with sideTileDrawnId if any!)
      const orderedHand = [...player.hand].sort((a, b) => {
        if (a.id === state.sideTileDrawnId) return -1;
        if (b.id === state.sideTileDrawnId) return 1;
        return 0;
      });

      for (const tile of orderedHand) {
        // Keep Okey until final discard if possible unless Usta wants to finish
        if (isOkeyTile(tile, state.okeyDef) && player.hand.length > 2) continue;
        for (const meld of state.tableMelds) {
          if (canExtendMeld(meld, tile, state.okeyDef).valid) {
            return { type: 'EXTEND_MELD', seat, meldId: meld.id, tileId: tile.id };
          }
        }
      }
    }

    if (state.sideTileDrawnId) {
      return { type: 'RETURN_SIDE_TILE', seat };
    }
  }

  // Otherwise choose the smartest tile to discard
  const discardTile = chooseBestDiscard(state, seat);
  return { type: 'DISCARD_TILE', seat, tileId: discardTile.id };
}

function chooseBestDiscard(state: GameState, seat: Exclude<PlayerSeat, 0>): Tile {
  const player = state.players[seat];
  const diff = state.config.difficulty;
  const hand = player.hand;

  // If 1 tile left, must discard it to win!
  if (hand.length === 1) return hand[0];

  // Build utility score for keeping each tile (lower keepScore = better to discard)
  const serial = findBestSerialPartition(hand, state.okeyDef);
  const inBestMeld = new Set<string>();
  for (const m of serial.melds) {
    for (const t of m.tiles) inBestMeld.add(t.id);
  }

  // Track visible tiles on table + discards for Usta counting
  const visibleCounts = new Map<string, number>();
  if (diff === 'usta') {
    for (const m of state.tableMelds) {
      for (const t of m.tiles) {
        const eff = getEffectiveTile(t, state.okeyDef);
        const k = `${eff.color}-${eff.number}`;
        visibleCounts.set(k, (visibleCounts.get(k) || 0) + 1);
      }
    }
    for (const s of [0, 1, 2, 3] as PlayerSeat[]) {
      for (const t of state.players[s].discardPile) {
        const eff = getEffectiveTile(t, state.okeyDef);
        const k = `${eff.color}-${eff.number}`;
        visibleCounts.set(k, (visibleCounts.get(k) || 0) + 1);
      }
    }
  }

  let bestDiscard = hand[0];
  let lowestKeepScore = Infinity;

  for (const tile of hand) {
    let keepScore = 0;

    // Never discard real Okey unless forced
    if (isOkeyTile(tile, state.okeyDef)) {
      keepScore += 10000;
    }

    // Check İşlek Taş penalty
    const isWorkable = state.tableMelds.length > 0 && findWorkableMeldForTile(tile, state.tableMelds, state.okeyDef) !== null;
    if (isWorkable) {
      // Cirak occasionally forgets; Kalfa/Usta strongly avoid!
      keepScore += diff === 'cirak' ? 40 : 5000;
    }

    // If inside an active optimal meld, strong keep
    if (inBestMeld.has(tile.id)) {
      keepScore += 400;
    }

    const eff = getEffectiveTile(tile, state.okeyDef);

    // Check adjacency / pair potential in hand
    let neighbors = 0;
    let sameNumbers = 0;
    let duplicates = 0;
    for (const other of hand) {
      if (other.id === tile.id) continue;
      const oEff = getEffectiveTile(other, state.okeyDef);
      if (oEff.color === eff.color) {
        const delta = Math.abs(oEff.number - eff.number);
        if (delta === 1 || (eff.number === 1 && oEff.number === 13) || (eff.number === 13 && oEff.number === 1)) {
          neighbors += 2;
        } else if (delta === 2) {
          neighbors += 1;
        } else if (delta === 0) {
          duplicates += 1;
        }
      } else if (oEff.number === eff.number) {
        sameNumbers += 1;
      }
    }

    keepScore += neighbors * 35 + sameNumbers * 30 + duplicates * 18;

    // Shedding high deadwood when not connected (especially if already opened or cautious)
    if (neighbors === 0 && sameNumbers === 0) {
      keepScore -= eff.number * (player.hasOpened ? 4 : 1.5);
    }

    // Usta: if both copies of adjacent needed tiles are already dead on table/discards, this tile is safer to discard
    if (diff === 'usta') {
      const deadPrev = visibleCounts.get(`${eff.color}-${eff.number - 1}`) || 0;
      const deadNext = visibleCounts.get(`${eff.color}-${eff.number + 1}`) || 0;
      keepScore -= (deadPrev + deadNext) * 8;
    }

    // Small noise for variety on Cirak
    if (diff === 'cirak') {
      keepScore += Math.random() * 25;
    }

    if (keepScore < lowestKeepScore) {
      lowestKeepScore = keepScore;
      bestDiscard = tile;
    }
  }

  return bestDiscard;
}
