/**
 * Types and interfaces for 3-Cushion Billiards Scoreboard
 */

export type BallColor = 'white' | 'yellow';

export interface InningRecord {
  inningNumber: number;
  playerIndex: 0 | 1;
  pointsScored: number;
  totalScoreAfter: number;
  timestamp: number;
}

export interface Player {
  id: string;
  name: string;
  ballColor: BallColor;
  hasDots: boolean; // Aramith Pro Cup dots
  score: number;
  currentRun: number;
  highRun: number;
  timeoutsLeft: number;
  innings: number[]; // Points scored in each inning: [2, 0, 4, 1, ...]
}

export interface MatchSettings {
  title: string;
  targetPoints: number; // e.g. 40, 30, 50
  hasInningLimit: boolean;
  maxInnings: number; // e.g. 40, 50
  shotClockSeconds: number; // 40, 30, 50 or 0 for off
  timeoutsAllowed: number; // 2, 3
  timeoutSeconds: number; // 40
  equalizingInning: boolean; // Son istekada eşitleme hakkı kuralı
  soundEnabled: boolean;
  voiceAnnouncements: boolean;
}

export type MatchStatus = 'warmup' | 'playing' | 'equalizing_turn' | 'shootout' | 'finished';

export interface ShootoutRound {
  roundNumber: number;
  playerScores: [number, number];
}

export interface MatchState {
  id: string;
  date: string;
  status: MatchStatus;
  settings: MatchSettings;
  players: [Player, Player];
  activePlayerIndex: 0 | 1;
  currentInning: number;
  starterPlayerIndex: 0 | 1;
  winnerIndex: 0 | 1 | null;
  isDraw: boolean;
  shootoutRounds: ShootoutRound[];
  shootoutActivePlayerIndex: 0 | 1;
  inningsHistory: InningRecord[];
}

export interface SavedMatchSummary {
  id: string;
  date: string;
  title: string;
  player1Name: string;
  player1Score: number;
  player1Average: number;
  player1HighRun: number;
  player2Name: string;
  player2Score: number;
  player2Average: number;
  player2HighRun: number;
  innings: number;
  winner: string;
  targetPoints: number;
}
