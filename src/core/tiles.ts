import { OkeyDef, Tile, TileColor } from './types';

export const TILE_COLORS: TileColor[] = ['red', 'black', 'blue', 'yellow'];

export const COLOR_LABELS_TR: Record<TileColor, string> = {
  red: 'Kırmızı',
  black: 'Siyah',
  blue: 'Mavi',
  yellow: 'Sarı',
};

export function createFullDeck(): Tile[] {
  const deck: Tile[] = [];
  for (const copy of [1, 2] as const) {
    for (const color of TILE_COLORS) {
      for (let num = 1; num <= 13; num++) {
        deck.push({
          id: `${color}-${num}-${copy}`,
          number: num,
          color,
          isFakeJoker: false,
          copy,
        });
      }
    }
  }
  // 2 Sahte Okey
  deck.push({
    id: 'fake-joker-1',
    number: 0,
    color: 'black',
    isFakeJoker: true,
    copy: 1,
  });
  deck.push({
    id: 'fake-joker-2',
    number: 0,
    color: 'black',
    isFakeJoker: true,
    copy: 2,
  });
  return deck;
}

export function shuffleDeck(deck: Tile[]): Tile[] {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function determineOkeyFromIndicator(indicator: Tile): OkeyDef {
  return {
    color: indicator.color,
    number: indicator.number === 13 ? 1 : indicator.number + 1,
  };
}

export function isOkeyTile(tile: Tile, okeyDef: OkeyDef): boolean {
  if (tile.isFakeJoker) return false;
  return tile.color === okeyDef.color && tile.number === okeyDef.number;
}

export function getEffectiveTile(tile: Tile, okeyDef: OkeyDef): { color: TileColor; number: number; isWild: boolean } {
  if (tile.isFakeJoker) {
    return {
      color: okeyDef.color,
      number: okeyDef.number,
      isWild: false,
    };
  }
  if (isOkeyTile(tile, okeyDef)) {
    return {
      color: okeyDef.color,
      number: okeyDef.number,
      isWild: true,
    };
  }
  return {
    color: tile.color,
    number: tile.number,
    isWild: false,
  };
}

export function dealRoundTiles(): {
  indicatorTile: Tile;
  okeyDef: OkeyDef;
  hands: [Tile[], Tile[], Tile[], Tile[]];
  centerDeck: Tile[];
} {
  const shuffled = shuffleDeck(createFullDeck());
  // Indicator cannot be a fake joker
  const indIdx = shuffled.findIndex((t) => !t.isFakeJoker);
  const [indicatorTile] = shuffled.splice(indIdx, 1);
  const okeyDef = determineOkeyFromIndicator(indicatorTile);

  // Seat 0 gets 22 tiles, Seats 1, 2, 3 get 21 tiles (total 85 dealt, 20 remaining in center + 1 indicator = 106)
  const hand0 = shuffled.splice(0, 22);
  const hand1 = shuffled.splice(0, 21);
  const hand2 = shuffled.splice(0, 21);
  const hand3 = shuffled.splice(0, 21);

  return {
    indicatorTile,
    okeyDef,
    hands: [hand0, hand1, hand2, hand3],
    centerDeck: shuffled,
  };
}

export function buildRackSlotsFromHand(hand: Tile[]): (Tile | null)[] {
  const slots: (Tile | null)[] = Array(28).fill(null);
  hand.forEach((tile, idx) => {
    if (idx < 28) slots[idx] = tile;
  });
  return slots;
}
