import { MatchSettings, MatchState, SavedMatchSummary } from '../types/billiards';

const CURRENT_MATCH_KEY = 'carom_billiards_current_match_v1';
const MATCH_HISTORY_KEY = 'carom_billiards_history_v1';
const SETTINGS_KEY = 'carom_billiards_settings_v1';

export const DEFAULT_SETTINGS: MatchSettings = {
  title: '3 Bant Karşılaşması',
  targetPoints: 40,
  hasInningLimit: false,
  maxInnings: 40,
  shotClockSeconds: 40,
  timeoutsAllowed: 2,
  timeoutSeconds: 40,
  equalizingInning: true,
  soundEnabled: true,
  voiceAnnouncements: false,
};

export function createInitialMatch(settings?: MatchSettings): MatchState {
  const finalSettings = settings || loadSavedSettings() || DEFAULT_SETTINGS;
  return {
    id: `match_${Date.now()}`,
    date: new Date().toISOString(),
    status: 'playing',
    settings: finalSettings,
    players: [
      {
        id: 'player_1',
        name: 'Oyuncu 1',
        ballColor: 'white',
        hasDots: true,
        score: 0,
        currentRun: 0,
        highRun: 0,
        timeoutsLeft: finalSettings.timeoutsAllowed,
        innings: [],
      },
      {
        id: 'player_2',
        name: 'Oyuncu 2',
        ballColor: 'yellow',
        hasDots: true,
        score: 0,
        currentRun: 0,
        highRun: 0,
        timeoutsLeft: finalSettings.timeoutsAllowed,
        innings: [],
      },
    ],
    activePlayerIndex: 0,
    currentInning: 1,
    starterPlayerIndex: 0,
    winnerIndex: null,
    isDraw: false,
    shootoutRounds: [],
    shootoutActivePlayerIndex: 0,
    inningsHistory: [],
  };
}

export function saveCurrentMatch(state: MatchState): void {
  try {
    localStorage.setItem(CURRENT_MATCH_KEY, JSON.stringify(state));
  } catch {
    // quota exceeded or private mode
  }
}

export function loadCurrentMatch(): MatchState | null {
  try {
    const raw = localStorage.getItem(CURRENT_MATCH_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as MatchState;
  } catch {
    return null;
  }
}

export function clearCurrentMatch(): void {
  try {
    localStorage.removeItem(CURRENT_MATCH_KEY);
  } catch {
    // ignore
  }
}

export function saveCompletedMatch(state: MatchState): void {
  try {
    const p1 = state.players[0];
    const p2 = state.players[1];
    const totalInnings = Math.max(state.currentInning, 1);
    const p1Innings = Math.max(p1.innings.length, 1);
    const p2Innings = Math.max(p2.innings.length, 1);

    const winnerName =
      state.winnerIndex !== null
        ? state.players[state.winnerIndex].name
        : state.isDraw
        ? 'Berabere'
        : 'Tamamlanmadı';

    const summary: SavedMatchSummary = {
      id: state.id,
      date: state.date,
      title: state.settings.title,
      player1Name: p1.name,
      player1Score: p1.score,
      player1Average: parseFloat((p1.score / p1Innings).toFixed(3)),
      player1HighRun: p1.highRun,
      player2Name: p2.name,
      player2Score: p2.score,
      player2Average: parseFloat((p2.score / p2Innings).toFixed(3)),
      player2HighRun: p2.highRun,
      innings: totalInnings,
      winner: winnerName,
      targetPoints: state.settings.targetPoints,
    };

    const history = loadMatchHistory();
    // Prepend new match, keep last 50
    const updated = [summary, ...history.filter((m) => m.id !== summary.id)].slice(0, 50);
    localStorage.setItem(MATCH_HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
}

export function loadMatchHistory(): SavedMatchSummary[] {
  try {
    const raw = localStorage.getItem(MATCH_HISTORY_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as SavedMatchSummary[];
  } catch {
    return [];
  }
}

export function deleteMatchFromHistory(id: string): SavedMatchSummary[] {
  try {
    const history = loadMatchHistory().filter((m) => m.id !== id);
    localStorage.setItem(MATCH_HISTORY_KEY, JSON.stringify(history));
    return history;
  } catch {
    return [];
  }
}

export function clearMatchHistory(): void {
  try {
    localStorage.removeItem(MATCH_HISTORY_KEY);
  } catch {
    // ignore
  }
}

export function saveSettings(settings: MatchSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadSavedSettings(): MatchSettings | null {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as MatchSettings;
  } catch {
    return null;
  }
}

export function getTopHighRuns(innings: number[] = [], fallbackHighRun = 0): [number, number] {
  if (!innings || innings.length === 0) {
    return [fallbackHighRun, 0];
  }
  const sorted = [...innings].sort((a, b) => b - a);
  return [Math.max(sorted[0] ?? 0, fallbackHighRun), sorted[1] ?? 0];
}
