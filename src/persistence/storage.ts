import { GameState, PlayerStats, RackThemeId, VenueId } from '../core/types';

const STATS_KEY = 'cinaralti_101_stats_v1';
const ACTIVE_MATCH_KEY = 'cinaralti_101_active_match_v1';

const DEFAULT_STATS: PlayerStats = {
  matchesPlayed: 0,
  matchesWon: 0,
  roundsWon: 0,
  okeyFinishes: 0,
  eldenFinishes: 0,
  teaDrunk: 0,
  kahvePoints: 200, // Başlangıç ikramı
  unlockedVenues: ['cinaralti', 'hanici', 'sahil', 'kislik'], // Tüm mekânlar deneyimlenebilir, başarıyla yıldızlanır
  unlockedRackThemes: ['ceviz', 'abanoz', 'mesin', 'sedef'],
};

export function loadPlayerStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      ...DEFAULT_STATS,
      ...parsed,
      unlockedVenues: parsed.unlockedVenues?.length ? (parsed.unlockedVenues as VenueId[]) : DEFAULT_STATS.unlockedVenues,
      unlockedRackThemes: parsed.unlockedRackThemes?.length
        ? (parsed.unlockedRackThemes as RackThemeId[])
        : DEFAULT_STATS.unlockedRackThemes,
    };
  } catch {
    return DEFAULT_STATS;
  }
}

export function savePlayerStats(stats: PlayerStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore quota errors
  }
}

export function saveActiveMatch(state: GameState | null): void {
  try {
    if (!state || state.phase === 'MATCH_OVER') {
      localStorage.removeItem(ACTIVE_MATCH_KEY);
      return;
    }
    localStorage.setItem(ACTIVE_MATCH_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function loadActiveMatch(): GameState | null {
  try {
    const raw = localStorage.getItem(ACTIVE_MATCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || !parsed.players || !parsed.okeyDef) return null;
    return parsed;
  } catch {
    return null;
  }
}
