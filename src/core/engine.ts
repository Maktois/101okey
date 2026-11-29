import { AI_PERSONAS } from './personas';
import { arrangeRackSlotsSmart } from './rackHelpers';
import {
  calculateRemainingHandScore,
  canExtendMeld,
  findWorkableMeldForTile,
  validatePair,
  validateSerialGroup,
} from './rules';
import { buildRackSlotsFromHand, dealRoundTiles, isOkeyTile } from './tiles';
import {
  GameCommand,
  GameState,
  MatchConfig,
  Meld,
  PenaltyEvent,
  PlayerSeat,
  PlayerState,
  RoundSummary,
  Tile,
} from './types';

function nextSeat(seat: PlayerSeat): PlayerSeat {
  return ((seat + 1) % 4) as PlayerSeat;
}

function leftNeighborSeat(seat: PlayerSeat): PlayerSeat {
  return ((seat + 3) % 4) as PlayerSeat;
}

function makePlayer(seat: PlayerSeat, hand: Tile[], totalScore = 0): PlayerState {
  const isHuman = seat === 0;
  const persona = seat === 0 ? null : AI_PERSONAS[seat];
  return {
    seat,
    name: isHuman ? 'Sen' : persona!.name,
    isHuman,
    personaId: isHuman ? 'human' : persona!.id,
    rackSlots: isHuman ? buildRackSlotsFromHand(hand) : [],
    hand,
    discardPile: [],
    hasOpened: false,
    openedMode: 'none',
    openedScore: 0,
    teaLevel: isHuman ? 95 : 48 + Math.floor(Math.random() * 48),
    teaRefilling: false,
    totalScore,
    roundPenalties: 0,
  };
}

export function createInitialMatchState(config: MatchConfig): GameState {
  const deal = dealRoundTiles();
  const players: Record<PlayerSeat, PlayerState> = {
    0: makePlayer(0, deal.hands[0], 0),
    1: makePlayer(1, deal.hands[1], 0),
    2: makePlayer(2, deal.hands[2], 0),
    3: makePlayer(3, deal.hands[3], 0),
  };

  // Start on Seat 0's ACTION_PHASE because Seat 0 received 22 tiles!
  return {
    matchId: `match-${Date.now()}`,
    config,
    round: 1,
    dealerSeat: 0,
    currentTurn: 0,
    phase: 'ACTION_PHASE',
    indicatorTile: deal.indicatorTile,
    okeyDef: deal.okeyDef,
    centerDeck: deal.centerDeck,
    tableMelds: [],
    players,
    highestOpenedScore: 0,
    highestOpenedPairs: 0,
    sideTileDrawnId: null,
    openedThisTurn: false,
    extendedThisTurn: false,
    lastActionNote: 'Taşlar dağıtıldı. İlk taş atışını sen yapıyorsun.',
    penalties: [],
    roundHistory: [],
    turnNumber: 1,
  };
}

export function startNextRound(prev: GameState): GameState {
  const deal = dealRoundTiles();
  const nextStarter = nextSeat(prev.dealerSeat);

  // Assign 22 tiles to nextStarter, 21 to others
  const allHands = [deal.hands[0], deal.hands[1], deal.hands[2], deal.hands[3]];
  // deal.hands[0] has 22, others 21. Swap if nextStarter !== 0
  if (nextStarter !== 0) {
    const extra = allHands[0].pop()!;
    allHands[nextStarter].push(extra);
  }

  const players: Record<PlayerSeat, PlayerState> = {
    0: makePlayer(0, allHands[0], prev.players[0].totalScore),
    1: makePlayer(1, allHands[1], prev.players[1].totalScore),
    2: makePlayer(2, allHands[2], prev.players[2].totalScore),
    3: makePlayer(3, allHands[3], prev.players[3].totalScore),
  };

  return {
    ...prev,
    round: prev.round + 1,
    dealerSeat: nextStarter,
    currentTurn: nextStarter,
    phase: 'ACTION_PHASE',
    indicatorTile: deal.indicatorTile,
    okeyDef: deal.okeyDef,
    centerDeck: deal.centerDeck,
    tableMelds: [],
    players,
    highestOpenedScore: 0,
    highestOpenedPairs: 0,
    sideTileDrawnId: null,
    openedThisTurn: false,
    extendedThisTurn: false,
    lastActionNote: `${prev.round + 1}. el başladı. İlk sıra ${players[nextStarter].name} oyuncusunda.`,
    turnNumber: prev.turnNumber + 1,
  };
}

export function getOpeningRequirements(state: GameState): { minScore: number; minPairs: number } {
  if (state.config.multiplierMode === 'katlamasiz') {
    return { minScore: 101, minPairs: 5 };
  }
  return {
    minScore: Math.max(101, state.highestOpenedScore + 1),
    minPairs: Math.max(5, state.highestOpenedPairs + 1),
  };
}

function addPenalty(
  state: GameState,
  seat: PlayerSeat,
  reason: string,
  points: number
): { penalties: PenaltyEvent[]; players: Record<PlayerSeat, PlayerState> } {
  const p = state.players[seat];
  const evt: PenaltyEvent = {
    id: `pen-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    round: state.round,
    seat,
    playerName: p.name,
    reason,
    points,
    timestamp: Date.now(),
  };
  const updatedPlayer: PlayerState = {
    ...p,
    roundPenalties: p.roundPenalties + points,
    totalScore: p.totalScore + points,
  };
  return {
    penalties: [...state.penalties, evt],
    players: { ...state.players, [seat]: updatedPlayer },
  };
}

function removeTilesFromRack(slots: (Tile | null)[], tileIds: Set<string>): (Tile | null)[] {
  return slots.map((s) => (s && tileIds.has(s.id) ? null : s));
}

function placeTileInRack(slots: (Tile | null)[], tile: Tile): (Tile | null)[] {
  const next = [...slots];
  const emptyIdx = next.findIndex((s) => s === null);
  if (emptyIdx !== -1) {
    next[emptyIdx] = tile;
  }
  return next;
}

function finalizeRound(
  state: GameState,
  winnerSeat: PlayerSeat | null,
  finishType: RoundSummary['finishType']
): GameState {
  const playerDeltas: Record<PlayerSeat, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  const playerTotals: Record<PlayerSeat, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  const updatedPlayers: Record<PlayerSeat, PlayerState> = { ...state.players };

  const isDoubleFinish = finishType === 'okey' || finishType === 'elden' || finishType === 'elden_okey';

  for (const s of [0, 1, 2, 3] as PlayerSeat[]) {
    const p = state.players[s];
    let delta = 0;

    if (finishType === 'deck_empty') {
      // Deck ran out: unopened get +202, opened get remaining tile sum
      if (!p.hasOpened) {
        delta = 202;
      } else {
        const mult: 1 | 2 = p.openedMode === 'pairs' ? 2 : 1;
        delta = calculateRemainingHandScore(p.hand, state.okeyDef, mult);
      }
    } else if (s === winnerSeat) {
      if (finishType === 'elden_okey') delta = -404;
      else if (finishType === 'okey' || finishType === 'elden') delta = -202;
      else delta = -101;
    } else {
      if (!p.hasOpened) {
        delta = isDoubleFinish ? 404 : 202;
      } else {
        const mult: 1 | 2 = p.openedMode === 'pairs' || isDoubleFinish ? 2 : 1;
        delta = calculateRemainingHandScore(p.hand, state.okeyDef, mult);
      }
    }

    playerDeltas[s] = delta;
    const newTotal = p.totalScore + delta;
    playerTotals[s] = newTotal;
    updatedPlayers[s] = {
      ...p,
      totalScore: newTotal,
    };
  }

  const summary: RoundSummary = {
    round: state.round,
    winnerSeat,
    finishType,
    playerDeltas,
    playerTotals,
    penalties: state.penalties.filter((e) => e.round === state.round),
  };

  const isMatchOver = state.round >= state.config.totalRounds;
  return {
    ...state,
    players: updatedPlayers,
    phase: isMatchOver ? 'MATCH_OVER' : 'ROUND_OVER',
    roundHistory: [...state.roundHistory, summary],
  };
}

export interface CommandResult {
  state: GameState;
  ok: boolean;
  error?: string;
  eventTag?: string;
}

export function dispatchCommand(state: GameState, cmd: GameCommand): CommandResult {
  if (cmd.type === 'PEEK_PENALTY') {
    const pen = addPenalty(state, cmd.seat, 'Taşlara bakarken yakalanma cezası', cmd.points);
    return {
      state: {
        ...state,
        penalties: pen.penalties,
        players: pen.players,
        lastActionNote: `Taşlara bakarken yakalandın! (+${cmd.points} Ceza Puanı)`,
      },
      ok: true,
      eventTag: 'PENALTY_PEEK',
    };
  }

  if (cmd.type === 'ZABITA_PENALTY') {
    let working = state;
    ([0, 1, 2, 3] as PlayerSeat[]).forEach((s) => {
      const pen = addPenalty(working, s, 'Zabıta denetim cezası', cmd.points);
      working = { ...working, penalties: pen.penalties, players: pen.players };
    });
    return {
      state: {
        ...working,
        lastActionNote: `Zabıta denetim cezası kesti! Masadaki herkese +${cmd.points} ceza puanı.`,
      },
      ok: true,
      eventTag: 'PENALTY_ZABITA',
    };
  }

  // Rack reorganization is always allowed for human regardless of turn
  if (cmd.type === 'MOVE_RACK_TILE') {
    const p = state.players[cmd.seat];
    if (!p.isHuman) return { state, ok: false, error: 'Sadece oyuncu ıstakasını düzenleyebilir' };
    if (cmd.fromSlot === cmd.toSlot) return { state, ok: true };
    if (cmd.fromSlot < 0 || cmd.fromSlot >= 28 || cmd.toSlot < 0 || cmd.toSlot >= 28) {
      return { state, ok: false, error: 'Geçersiz ıstaka yuvası' };
    }
    const slots = [...p.rackSlots];
    const movingTile = slots[cmd.fromSlot];
    if (!movingTile) return { state, ok: false, error: 'Boş yuva taşınamaz' };

    if (slots[cmd.toSlot] === null) {
      slots[cmd.toSlot] = movingTile;
      slots[cmd.fromSlot] = null;
    } else {
      // Physical push/nudge: try shifting neighbors right (or left) in the target row!
      const row = Math.floor(cmd.toSlot / 14);
      const rowStart = row * 14;
      const rowEnd = rowStart + 13;

      // Remove from old slot first so we have breathing room
      slots[cmd.fromSlot] = null;

      // Look for nearest empty slot to the right in the same row
      let emptyRight = -1;
      for (let i = cmd.toSlot + 1; i <= rowEnd; i++) {
        if (slots[i] === null) {
          emptyRight = i;
          break;
        }
      }

      if (emptyRight !== -1) {
        for (let i = emptyRight; i > cmd.toSlot; i--) {
          slots[i] = slots[i - 1];
        }
        slots[cmd.toSlot] = movingTile;
      } else {
        // Look left in same row
        let emptyLeft = -1;
        for (let i = cmd.toSlot - 1; i >= rowStart; i--) {
          if (slots[i] === null) {
            emptyLeft = i;
            break;
          }
        }
        if (emptyLeft !== -1) {
          for (let i = emptyLeft; i < cmd.toSlot; i++) {
            slots[i] = slots[i + 1];
          }
          slots[cmd.toSlot] = movingTile;
        } else {
          // Swap if row completely full
          slots[cmd.fromSlot] = slots[cmd.toSlot];
          slots[cmd.toSlot] = movingTile;
        }
      }
    }

    return {
      state: {
        ...state,
        players: {
          ...state.players,
          [cmd.seat]: { ...p, rackSlots: slots },
        },
      },
      ok: true,
      eventTag: 'RACK_MOVE',
    };
  }

  if (cmd.type === 'SORT_RACK') {
    const p = state.players[cmd.seat];
    const sortedSlots = arrangeRackSlotsSmart(p.hand, state.okeyDef, cmd.mode);
    return {
      state: {
        ...state,
        players: {
          ...state.players,
          [cmd.seat]: { ...p, rackSlots: sortedSlots },
        },
      },
      ok: true,
      eventTag: 'RACK_SORT',
    };
  }

  if (state.phase === 'ROUND_OVER' || state.phase === 'MATCH_OVER') {
    return { state, ok: false, error: 'El sona erdi' };
  }

  if (cmd.seat !== state.currentTurn) {
    return { state, ok: false, error: 'Sıra bu oyuncuda değil' };
  }

  const player = state.players[cmd.seat];

  switch (cmd.type) {
    case 'DRAW_FROM_CENTER': {
      if (state.phase !== 'DRAW_PHASE') {
        return { state, ok: false, error: 'Şu an taş çekme aşamasında değilsin' };
      }
      if (state.centerDeck.length === 0) {
        const finished = finalizeRound(state, null, 'deck_empty');
        return {
          state: { ...finished, lastActionNote: 'Ortadaki deste bitti, el tamamlandı.' },
          ok: true,
          eventTag: 'DECK_EMPTY',
        };
      }
      const nextDeck = [...state.centerDeck];
      const drawn = nextDeck.pop()!;
      const nextHand = [...player.hand, drawn];
      const nextRack = player.isHuman ? placeTileInRack(player.rackSlots, drawn) : player.rackSlots;

      return {
        state: {
          ...state,
          centerDeck: nextDeck,
          phase: 'ACTION_PHASE',
          sideTileDrawnId: null,
          openedThisTurn: false,
          extendedThisTurn: false,
          players: {
            ...state.players,
            [cmd.seat]: { ...player, hand: nextHand, rackSlots: nextRack },
          },
          lastActionNote: `${player.name} ortadan taş çekti.`,
        },
        ok: true,
        eventTag: 'DRAW_CENTER',
      };
    }

    case 'DRAW_FROM_SIDE': {
      if (state.phase !== 'DRAW_PHASE') {
        return { state, ok: false, error: 'Şu an taş çekme aşamasında değilsin' };
      }
      const leftSeat = leftNeighborSeat(cmd.seat);
      const leftPlayer = state.players[leftSeat];
      if (leftPlayer.discardPile.length === 0) {
        return { state, ok: false, error: 'Sol komşunun attığı taş yok' };
      }

      const nextLeftDiscard = [...leftPlayer.discardPile];
      const taken = nextLeftDiscard.pop()!;
      const nextHand = [...player.hand, taken];
      const nextRack = player.isHuman ? placeTileInRack(player.rackSlots, taken) : player.rackSlots;

      return {
        state: {
          ...state,
          phase: 'ACTION_PHASE',
          sideTileDrawnId: taken.id,
          openedThisTurn: false,
          extendedThisTurn: false,
          players: {
            ...state.players,
            [leftSeat]: { ...leftPlayer, discardPile: nextLeftDiscard },
            [cmd.seat]: { ...player, hand: nextHand, rackSlots: nextRack },
          },
          lastActionNote: `${player.name} yandan ${taken.isFakeJoker ? 'Sahte Okey' : taken.number} aldı (açma/işleme şartlı).`,
        },
        ok: true,
        eventTag: 'DRAW_SIDE',
      };
    }

    case 'RETURN_SIDE_TILE': {
      if (state.phase !== 'ACTION_PHASE' || !state.sideTileDrawnId) {
        return { state, ok: false, error: 'İade edilecek yan taş yok' };
      }
      const sideTile = player.hand.find((t) => t.id === state.sideTileDrawnId);
      if (!sideTile) return { state, ok: false, error: 'Yan taş elde bulunamadı' };

      const leftSeat = leftNeighborSeat(cmd.seat);
      const leftPlayer = state.players[leftSeat];
      const nextHand = player.hand.filter((t) => t.id !== sideTile.id);
      const nextRack = player.isHuman ? removeTilesFromRack(player.rackSlots, new Set([sideTile.id])) : player.rackSlots;

      // Return tile to left neighbor's discard pile & give +101 penalty, move back to DRAW_PHASE so player draws from center
      const baseWithReturn: GameState = {
        ...state,
        phase: 'DRAW_PHASE',
        sideTileDrawnId: null,
        players: {
          ...state.players,
          [leftSeat]: { ...leftPlayer, discardPile: [...leftPlayer.discardPile, sideTile] },
          [cmd.seat]: { ...player, hand: nextHand, rackSlots: nextRack },
        },
      };
      const pen = addPenalty(baseWithReturn, cmd.seat, 'Yandan alınan taşı kullanamama', 101);
      return {
        state: {
          ...baseWithReturn,
          penalties: pen.penalties,
          players: pen.players,
          lastActionNote: `${player.name} yandan aldığı taşı iade etti (+101 ceza).`,
        },
        ok: true,
        eventTag: 'PENALTY_SIDE_RETURN',
      };
    }

    case 'OPEN_HAND': {
      if (state.phase !== 'ACTION_PHASE') {
        return { state, ok: false, error: 'Önce taş çekmelisin' };
      }
      if (player.hasOpened) {
        return { state, ok: false, error: 'Zaten elini açtın; ek per veya işleme yapabilirsin' };
      }

      const req = getOpeningRequirements(state);
      const usedIds = new Set<string>();
      const newMelds: Meld[] = [];
      let totalScore = 0;

      if (cmd.mode === 'serial') {
        for (const group of cmd.groups) {
          const res = validateSerialGroup(group, state.okeyDef);
          if (!res.valid || !res.type) {
            return { state, ok: false, error: res.reason || 'Geçersiz per bulundu' };
          }
          for (const t of res.orderedTiles) {
            if (usedIds.has(t.id)) return { state, ok: false, error: 'Aynı taş birden fazla perde kullanılamaz' };
            usedIds.add(t.id);
          }
          totalScore += res.score;
          newMelds.push({
            id: `meld-${state.round}-${state.tableMelds.length + newMelds.length}-${Date.now()}`,
            ownerSeat: cmd.seat,
            type: res.type,
            tiles: res.orderedTiles,
            score: res.score,
          });
        }
        if (totalScore < req.minScore) {
          return {
            state,
            ok: false,
            error: `El açmak için en az ${req.minScore} puan gerekli (Şu an: ${totalScore})`,
          };
        }
      } else {
        // pairs mode
        if (cmd.groups.length < req.minPairs) {
          return {
            state,
            ok: false,
            error: `Çifte açmak için en az ${req.minPairs} çift gerekli (Şu an: ${cmd.groups.length})`,
          };
        }
        for (const group of cmd.groups) {
          const res = validatePair(group, state.okeyDef);
          if (!res.valid) {
            return { state, ok: false, error: res.reason || 'Geçersiz çift bulundu' };
          }
          for (const t of res.orderedTiles) {
            if (usedIds.has(t.id)) return { state, ok: false, error: 'Aynı taş iki çiftte kullanılamaz' };
            usedIds.add(t.id);
          }
          totalScore += res.score;
          newMelds.push({
            id: `meld-${state.round}-${state.tableMelds.length + newMelds.length}-${Date.now()}`,
            ownerSeat: cmd.seat,
            type: 'pair',
            tiles: res.orderedTiles,
            score: res.score,
          });
        }
      }

      // If sideTile was drawn this turn, verify it was used in these melds!
      if (state.sideTileDrawnId && !usedIds.has(state.sideTileDrawnId)) {
        return {
          state,
          ok: false,
          error: 'Yandan aldığın taşı el açtığın perlerin içinde kullanmalısın',
        };
      }

      // Check player actually owns all these tiles
      const handIds = new Set(player.hand.map((t) => t.id));
      for (const id of usedIds) {
        if (!handIds.has(id)) {
          return { state, ok: false, error: 'Elde olmayan taşla açma yapılamaz' };
        }
      }

      const nextHand = player.hand.filter((t) => !usedIds.has(t.id));
      const nextRack = player.isHuman ? removeTilesFromRack(player.rackSlots, usedIds) : player.rackSlots;

      return {
        state: {
          ...state,
          tableMelds: [...state.tableMelds, ...newMelds],
          highestOpenedScore:
            cmd.mode === 'serial' ? Math.max(state.highestOpenedScore, totalScore) : state.highestOpenedScore,
          highestOpenedPairs:
            cmd.mode === 'pairs' ? Math.max(state.highestOpenedPairs, cmd.groups.length) : state.highestOpenedPairs,
          sideTileDrawnId: null,
          openedThisTurn: true,
          players: {
            ...state.players,
            [cmd.seat]: {
              ...player,
              hand: nextHand,
              rackSlots: nextRack,
              hasOpened: true,
              openedMode: cmd.mode,
              openedScore: totalScore,
            },
          },
          lastActionNote:
            cmd.mode === 'serial'
              ? `${player.name} ${totalScore} puan ile el açtı!`
              : `${player.name} ${cmd.groups.length} çift ile çifte açtı!`,
        },
        ok: true,
        eventTag: cmd.mode === 'serial' ? 'OPEN_SERIAL' : 'OPEN_PAIRS',
      };
    }

    case 'LAY_MELD': {
      if (state.phase !== 'ACTION_PHASE') {
        return { state, ok: false, error: 'Önce taş çekmelisin' };
      }
      if (!player.hasOpened) {
        return { state, ok: false, error: 'Ek per atmadan önce elini açmalısın' };
      }

      let res;
      if (player.openedMode === 'pairs' && cmd.tiles.length === 2) {
        res = validatePair(cmd.tiles, state.okeyDef);
      } else {
        res = validateSerialGroup(cmd.tiles, state.okeyDef);
      }

      if (!res.valid || !res.type) {
        return { state, ok: false, error: res.reason || 'Geçerli bir per değil' };
      }

      const usedIds = new Set(res.orderedTiles.map((t) => t.id));
      const nextHand = player.hand.filter((t) => !usedIds.has(t.id));
      const nextRack = player.isHuman ? removeTilesFromRack(player.rackSlots, usedIds) : player.rackSlots;

      const newMeld: Meld = {
        id: `meld-${state.round}-${state.tableMelds.length}-${Date.now()}`,
        ownerSeat: cmd.seat,
        type: res.type,
        tiles: res.orderedTiles,
        score: res.score,
      };

      const usedSide = state.sideTileDrawnId && usedIds.has(state.sideTileDrawnId);

      return {
        state: {
          ...state,
          tableMelds: [...state.tableMelds, newMeld],
          sideTileDrawnId: usedSide ? null : state.sideTileDrawnId,
          extendedThisTurn: true,
          players: {
            ...state.players,
            [cmd.seat]: { ...player, hand: nextHand, rackSlots: nextRack },
          },
          lastActionNote: `${player.name} masaya yeni per indirdi.`,
        },
        ok: true,
        eventTag: 'LAY_MELD',
      };
    }

    case 'EXTEND_MELD': {
      if (state.phase !== 'ACTION_PHASE') {
        return { state, ok: false, error: 'Önce taş çekmelisin' };
      }
      if (!player.hasOpened) {
        return { state, ok: false, error: 'Masaya taş işlemek için önce kendi elini açmalısın' };
      }

      const tile = player.hand.find((t) => t.id === cmd.tileId);
      if (!tile) return { state, ok: false, error: 'Taş elinde değil' };

      const meldIdx = state.tableMelds.findIndex((m) => m.id === cmd.meldId);
      if (meldIdx === -1) return { state, ok: false, error: 'Per bulunamadı' };

      const meld = state.tableMelds[meldIdx];
      const ext = canExtendMeld(meld, tile, state.okeyDef);
      if (!ext.valid) {
        return { state, ok: false, error: 'Bu taş seçilen pere işlenemiyor' };
      }

      // Cannot leave 0 tiles without discarding unless finishing? Actually in 101 Okey, you must discard 1 tile to finish, OR if you extend with your last tile?
      // Rule check: If player has 1 tile left and extends it, they have 0 tiles and finish without a discard (or must have >= 1 tile to discard). Allowing finish when 1 tile left only if not finishing by discard, wait: in 101 Okey you finish by discarding your last tile (so keep at least 1 tile to discard, UNLESS it's literally the final tile). Let's require >= 2 tiles in hand to extend so you always finish by discarding your final tile!
      if (player.hand.length <= 1) {
        return { state, ok: false, error: 'Elindeki son taşı yere atarak bitmelisin' };
      }

      const nextMelds = [...state.tableMelds];
      nextMelds[meldIdx] = {
        ...meld,
        tiles: ext.newTiles,
        score: ext.newScore,
      };

      const nextHand = player.hand.filter((t) => t.id !== tile.id);
      const nextRack = player.isHuman ? removeTilesFromRack(player.rackSlots, new Set([tile.id])) : player.rackSlots;
      const usedSide = state.sideTileDrawnId === tile.id;

      return {
        state: {
          ...state,
          tableMelds: nextMelds,
          sideTileDrawnId: usedSide ? null : state.sideTileDrawnId,
          extendedThisTurn: true,
          players: {
            ...state.players,
            [cmd.seat]: { ...player, hand: nextHand, rackSlots: nextRack },
          },
          lastActionNote: `${player.name} masadaki pere taş işledi.`,
        },
        ok: true,
        eventTag: 'EXTEND_MELD',
      };
    }

    case 'DISCARD_TILE': {
      if (state.phase !== 'ACTION_PHASE') {
        return { state, ok: false, error: 'Önce taş çekmelisin' };
      }
      if (state.sideTileDrawnId) {
        return {
          state,
          ok: false,
          error: 'Yandan aldığın taşı önce per içinde kullanmalı ya da iade etmelisin',
        };
      }

      const tile = player.hand.find((t) => t.id === cmd.tileId);
      if (!tile) return { state, ok: false, error: 'Atılacak taş elinde değil' };

      const nextHand = player.hand.filter((t) => t.id !== tile.id);
      const nextRack = player.isHuman ? removeTilesFromRack(player.rackSlots, new Set([tile.id])) : player.rackSlots;

      // Did player finish the round (0 tiles left)?
      if (nextHand.length === 0) {
        if (!player.hasOpened) {
          return { state, ok: false, error: 'Elini açmadan bitiremezsin' };
        }
        const discardedOkey = isOkeyTile(tile, state.okeyDef);
        const elden = state.openedThisTurn;
        const finishType: RoundSummary['finishType'] =
          elden && discardedOkey
            ? 'elden_okey'
            : discardedOkey
              ? 'okey'
              : elden
                ? 'elden'
                : 'normal';

        const preFinishState: GameState = {
          ...state,
          players: {
            ...state.players,
            [cmd.seat]: {
              ...player,
              hand: nextHand,
              rackSlots: nextRack,
              discardPile: [...player.discardPile, tile],
            },
          },
          lastActionNote:
            finishType === 'elden_okey'
              ? `${player.name} elden okeyle bitirdi! (-404)`
              : finishType === 'okey'
                ? `${player.name} okeyle bitirdi! (-202)`
                : finishType === 'elden'
                  ? `${player.name} elden bitirdi! (-202)`
                  : `${player.name} elini bitirdi! (-101)`,
        };

        return {
          state: finalizeRound(preFinishState, cmd.seat, finishType),
          ok: true,
          eventTag: discardedOkey ? 'FINISH_OKEY' : 'FINISH_NORMAL',
        };
      }

      // Normal discard: check penalties!
      let workingState: GameState = {
        ...state,
        players: {
          ...state.players,
          [cmd.seat]: {
            ...player,
            hand: nextHand,
            rackSlots: nextRack,
            discardPile: [...player.discardPile, tile],
          },
        },
      };

      let penaltyNote = '';
      let eventTag = 'DISCARD';

      if (isOkeyTile(tile, state.okeyDef)) {
        const pen = addPenalty(workingState, cmd.seat, 'Okeyi dışarı atma cezası', 101);
        workingState = { ...workingState, penalties: pen.penalties, players: pen.players };
        penaltyNote = ' (Okey attı +101 ceza!)';
        eventTag = 'PENALTY_OKEY';
      } else if (state.tableMelds.length > 0) {
        const workable = findWorkableMeldForTile(tile, state.tableMelds, state.okeyDef);
        if (workable) {
          const pen = addPenalty(workingState, cmd.seat, 'İşlek taş atma cezası', 101);
          workingState = { ...workingState, penalties: pen.penalties, players: pen.players };
          penaltyNote = ' (İşlek taş +101 ceza!)';
          eventTag = 'PENALTY_WORKABLE';
        }
      }

      const nextTurnSeat = nextSeat(cmd.seat);

      // If center deck is empty and no one wants side tile, still allow DRAW_PHASE (or end round if deck empty & player draws from center)
      return {
        state: {
          ...workingState,
          currentTurn: nextTurnSeat,
          phase: 'DRAW_PHASE',
          sideTileDrawnId: null,
          openedThisTurn: false,
          extendedThisTurn: false,
          turnNumber: state.turnNumber + 1,
          lastActionNote: `${player.name} taş attı${penaltyNote}. Sıra ${workingState.players[nextTurnSeat].name}.`,
        },
        ok: true,
        eventTag,
      };
    }
  }
}
