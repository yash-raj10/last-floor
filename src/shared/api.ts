// One player's best run. level 11 means rescued by the chopper.
export type LeaderboardEntry = {
  name: string;
  level: number;
  time: number; // seconds it took to first reach that level
  points: number;
};

export const RESCUED_LEVEL = 11;

export const levelLabel = (level: number): string => (level >= RESCUED_LEVEL ? '🚁 Rescued' : `Level ${level}`);

export const clockText = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, '0')}`;


export type Equipped = {
  scarf: string;
  hat: string;
};

export type InitResponse = {
  type: 'init';
  username: string;
  day: string;
  best: LeaderboardEntry | null;
  rank: number;
  leaderboard: LeaderboardEntry[];
  gems: number;
  owned: string[];
  equipped: Equipped;
  streak: number;
};

export type ScoreRequest = {
  points: number;
  level: number;
  time: number;
  gems: number;
  practice: boolean;
};

export type ScoreResponse = {
  type: 'score';
  improved: boolean;
  best: LeaderboardEntry | null;
  rank: number;
  leaderboard: LeaderboardEntry[];
  gems: number;
  streak: number;
};

export type ShopRequest = {
  item: string;
  action: 'buy' | 'equip';
};

export type ShopResponse = {
  type: 'shop';
  ok: boolean;
  message: string;
  gems: number;
  owned: string[];
  equipped: Equipped;
};

export type ErrorResponse = {
  status: 'error';
  message: string;
};

export const hashSeed = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
