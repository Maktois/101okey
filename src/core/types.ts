export type TileColor = 'red' | 'black' | 'blue' | 'yellow';

export interface Tile {
  id: string;
  number: number; // 1-13, or 0 for fake joker
  color: TileColor; // fake joker uses 'black' as placeholder until resolved
  isFakeJoker: boolean;
  copy: 1 | 2;
}

export interface OkeyDef {
  number: number; // 1-13
  color: TileColor;
}

export type MeldType = 'set' | 'run' | 'pair';

export interface Meld {
  id: string;
  ownerSeat: PlayerSeat;
  type: MeldType;
  tiles: Tile[]; // ordered logically for runs/sets/pairs
  score: number;
}

export type PlayerSeat = 0 | 1 | 2 | 3; // 0: Oyuncu (South), 1: Sağ (East), 2: Karşı (North), 3: Sol (West)

export type GameMode = 'tekli' | 'esli';
export type MultiplierMode = 'katlamali' | 'katlamasiz';
export type Difficulty = 'cirak' | 'kalfa' | 'usta';
export type VenueId = 'cinaralti' | 'hanici' | 'sahil' | 'kislik';
export type RackThemeId = 'ceviz' | 'abanoz' | 'mesin' | 'sedef';
export type CameraPreset = 'masa' | 'istaka' | 'kusbakisi' | 'kahvehane';
export type DrinkType = 'tea' | 'turkish_coffee' | 'oralet' | 'nescafe';

export interface MatchConfig {
  venueId: VenueId;
  rackThemeId: RackThemeId;
  gameMode: GameMode;
  multiplierMode: MultiplierMode;
  difficulty: Difficulty;
  totalRounds: 3 | 5 | 7 | 11;
  smartAssist: boolean;
}

export interface PersonaProfile {
  seat: PlayerSeat;
  id: string;
  name: string;
  title: string;
  styleNote: string;
  avatarColor: string;
  paceMs: number;
  riskTolerance: number; // 0..1
  pairPreference: number; // 0..1
  minOpenBuffer: number; // points above minimum threshold
}

export interface PlayerState {
  seat: PlayerSeat;
  name: string;
  isHuman: boolean;
  personaId: string;
  rackSlots: (Tile | null)[]; // 28 slots (2 rows x 14 columns) for human; or ordered tiles
  hand: Tile[]; // authoritative list of tiles held by player
  discardPile: Tile[]; // tiles discarded to the right of this player
  hasOpened: boolean;
  openedMode: 'none' | 'serial' | 'pairs';
  openedScore: number;
  teaLevel: number; // 0..100
  teaRefilling: boolean;
  totalScore: number; // lower is better in 101 Okey
  roundPenalties: number;
}

export type TurnPhase = 'DRAW_PHASE' | 'ACTION_PHASE' | 'ROUND_OVER' | 'MATCH_OVER';

export interface PenaltyEvent {
  id: string;
  round: number;
  seat: PlayerSeat;
  playerName: string;
  reason: string;
  points: number;
  timestamp: number;
}

export interface RoundSummary {
  round: number;
  winnerSeat: PlayerSeat | null;
  finishType: 'normal' | 'okey' | 'elden' | 'elden_okey' | 'deck_empty';
  playerDeltas: Record<PlayerSeat, number>;
  playerTotals: Record<PlayerSeat, number>;
  penalties: PenaltyEvent[];
}

export interface ChatBubble {
  seat: PlayerSeat;
  text: string;
  timestamp: number;
}

// Command Pattern for offline-first + future online socket/packet parity
export type GameCommand =
  | { type: 'DRAW_FROM_CENTER'; seat: PlayerSeat }
  | { type: 'DRAW_FROM_SIDE'; seat: PlayerSeat }
  | { type: 'OPEN_HAND'; seat: PlayerSeat; groups: Tile[][]; mode: 'serial' | 'pairs' }
  | { type: 'LAY_MELD'; seat: PlayerSeat; tiles: Tile[] }
  | { type: 'EXTEND_MELD'; seat: PlayerSeat; meldId: string; tileId: string }
  | { type: 'DISCARD_TILE'; seat: PlayerSeat; tileId: string }
  | { type: 'RETURN_SIDE_TILE'; seat: PlayerSeat }
  | { type: 'MOVE_RACK_TILE'; seat: PlayerSeat; fromSlot: number; toSlot: number }
  | { type: 'SORT_RACK'; seat: PlayerSeat; mode: 'runs' | 'pairs' }
  | { type: 'PEEK_PENALTY'; seat: PlayerSeat; points: number }
  | { type: 'ZABITA_PENALTY'; points: number };

export interface GameState {
  matchId: string;
  config: MatchConfig;
  round: number;
  dealerSeat: PlayerSeat;
  currentTurn: PlayerSeat;
  phase: TurnPhase;
  indicatorTile: Tile;
  okeyDef: OkeyDef;
  centerDeck: Tile[];
  tableMelds: Meld[];
  players: Record<PlayerSeat, PlayerState>;
  highestOpenedScore: number;
  highestOpenedPairs: number;
  sideTileDrawnId: string | null; // if drawn from left neighbor this turn, must use to open/extend or return with penalty
  openedThisTurn: boolean;
  extendedThisTurn: boolean;
  lastActionNote: string;
  penalties: PenaltyEvent[];
  roundHistory: RoundSummary[];
  turnNumber: number;
}

export interface VenueMeta {
  id: VenueId;
  name: string;
  subtitle: string;
  unlockCost: number;
  lightingMood: string;
  tableSurface: string;
  signatureProp: string;
  ambientHint: string;
  accentHex: string;
}

export interface PlayerStats {
  matchesPlayed: number;
  matchesWon: number;
  roundsWon: number;
  okeyFinishes: number;
  eldenFinishes: number;
  teaDrunk: number;
  kahvePoints: number;
  unlockedVenues: VenueId[];
  unlockedRackThemes: RackThemeId[];
}
