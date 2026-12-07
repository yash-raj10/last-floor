import type { InitResponse, ScoreRequest, ScoreResponse, ShopRequest, ShopResponse } from '../../shared/api';
import { DEFAULT_EQUIPPED, FREE_ITEMS } from '../../shared/cosmetics';

export const offlineInit = (): InitResponse => ({
  type: 'init',
  username: 'you',
  day: new Date().toISOString().slice(0, 10),
  best: null,
  rank: 0,
  leaderboard: [],
  gems: 0,
  owned: [...FREE_ITEMS],
  equipped: { ...DEFAULT_EQUIPPED },
  streak: 0,
});

export const fetchInit = async (): Promise<InitResponse> => {
  try {
    const res = await fetch('/api/init');
    if (!res.ok) throw new Error(String(res.status));
    return await res.json();
  } catch {
    return offlineInit();
  }
};

const post = async <T>(path: string, body: unknown): Promise<T | null> => {
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
};

export const submitScore = (req: ScoreRequest): Promise<ScoreResponse | null> => post<ScoreResponse>('/api/score', req);
export const shop = (req: ShopRequest): Promise<ShopResponse | null> => post<ShopResponse>('/api/shop', req);
