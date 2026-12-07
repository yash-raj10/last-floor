import { Hono } from 'hono';
import { redis, reddit } from '@devvit/web/server';
import type {
  Equipped,
  ErrorResponse,
  InitResponse,
  LeaderboardEntry,
  ScoreRequest,
  ScoreResponse,
  ShopRequest,
  ShopResponse,
} from '../../shared/api';
import { RESCUED_LEVEL } from '../../shared/api';
import { DEFAULT_EQUIPPED, FREE_ITEMS, cosmetic } from '../../shared/cosmetics';

export const api = new Hono();

const TOP_N = 100;
const MAX_GEMS_PER_RUN = 400;
const BOARD = 'lastfloor:board:alltime';
const RUNS = 'lastfloor:board:runs';

const today = (): string => new Date().toISOString().slice(0, 10);
const yesterday = (): string => new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
const userKey = (name: string): string => `lastfloor:user:${name}`;

// Higher level ranks first, then faster time: both packed into one sortable number.
const MAX_TENTHS = 99_999;
const rankScore = (level: number, time: number): number =>
  level * 100_000 + (MAX_TENTHS - Math.min(MAX_TENTHS, Math.round(time * 10)));

type Profile = { gems: number; owned: string[]; equipped: Equipped; streak: number; lastPlayed: string };

const parseList = (raw: string | undefined): string[] => {
  try {
    const v: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

const parseEquipped = (raw: string | undefined): Equipped => {
  try {
    const v: unknown = JSON.parse(raw ?? '{}');
    if (v && typeof v === 'object' && 'scarf' in v && 'hat' in v && typeof v.scarf === 'string' && typeof v.hat === 'string') {
      return { scarf: v.scarf, hat: v.hat };
    }
  } catch {
    // fall through to defaults
  }
  return { ...DEFAULT_EQUIPPED };
};

const parseRun = (name: string, raw: string | null | undefined): LeaderboardEntry | null => {
  try {
    const v: unknown = JSON.parse(raw ?? 'null');
    if (v && typeof v === 'object' && 'level' in v && 'time' in v && 'points' in v) {
      return { name, level: Number(v.level) || 0, time: Number(v.time) || 0, points: Number(v.points) || 0 };
    }
  } catch {
    // ignore bad rows
  }
  return null;
};

const loadProfile = async (name: string): Promise<Profile> => {
  const h = await redis.hGetAll(userKey(name));
  return {
    gems: Number(h.gems ?? 0) || 0,
    owned: Array.from(new Set([...FREE_ITEMS, ...parseList(h.owned)])),
    equipped: parseEquipped(h.equipped),
    streak: Number(h.streak ?? 0) || 0,
    lastPlayed: h.lastPlayed ?? '',
  };
};

const liveStreak = (p: Profile): number => (p.lastPlayed === today() || p.lastPlayed === yesterday() ? p.streak : 0);

const topRuns = async (): Promise<LeaderboardEntry[]> => {
  const rows = await redis.zRange(BOARD, 0, TOP_N - 1, { by: 'rank', reverse: true });
  if (rows.length === 0) return [];
  const details = await redis.hMGet(RUNS, rows.map((r) => r.member));
  return rows.map((r, i) => parseRun(r.member, details[i])).filter((e): e is LeaderboardEntry => e !== null);
};

const myStanding = async (name: string): Promise<{ best: LeaderboardEntry | null; rank: number }> => {
  const [raw, fromBottom, count] = await Promise.all([redis.hGet(RUNS, name), redis.zRank(BOARD, name), redis.zCard(BOARD)]);
  return { best: parseRun(name, raw), rank: fromBottom === undefined ? 0 : count - fromBottom };
};

const currentUser = async (): Promise<string> => (await reddit.getCurrentUsername()) ?? 'anonymous';

api.get('/init', async (c) => {
  try {
    const username = await currentUser();
    const [standing, leaderboard, profile] = await Promise.all([myStanding(username), topRuns(), loadProfile(username)]);
    return c.json<InitResponse>({
      type: 'init',
      username,
      day: today(),
      best: standing.best,
      rank: standing.rank,
      leaderboard,
      gems: profile.gems,
      owned: profile.owned,
      equipped: profile.equipped,
      streak: liveStreak(profile),
    });
  } catch (error) {
    console.error('init failed', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'init failed' }, 400);
  }
});

api.post('/score', async (c) => {
  try {
    const body = await c.req.json<ScoreRequest>();
    const level = Math.floor(Number(body.level));
    const time = Number(body.time);
    const points = Math.floor(Number(body.points));
    const gems = Math.max(0, Math.min(MAX_GEMS_PER_RUN, Math.floor(Number(body.gems) || 0)));
    if (!(level >= 1 && level <= RESCUED_LEVEL) || !(time >= 0 && time < 10_000) || !(points >= 0 && points < 5_000_000)) {
      return c.json<ErrorResponse>({ status: 'error', message: 'bad run' }, 400);
    }
    const username = await currentUser();
    const profile = await loadProfile(username);
    let improved = false;
    let streak = liveStreak(profile);
    let total = profile.gems;

    if (!body.practice) {
      // keep only the player's best run: higher level, or same level reached faster
      const score = rankScore(level, time);
      const previous = await redis.zScore(BOARD, username);
      if (previous === undefined || score > previous) {
        improved = true;
        await redis.zAdd(BOARD, { member: username, score });
        await redis.hSet(RUNS, { [username]: JSON.stringify({ level, time, points }) });
      }
      const day = today();
      if (profile.lastPlayed !== day) {
        streak = profile.lastPlayed === yesterday() ? profile.streak + 1 : 1;
        await redis.hSet(userKey(username), { lastPlayed: day, streak: String(streak) });
      }
      total = await redis.hIncrBy(userKey(username), 'gems', gems);
    }

    const [standing, leaderboard] = await Promise.all([myStanding(username), topRuns()]);
    return c.json<ScoreResponse>({
      type: 'score',
      improved,
      best: standing.best,
      rank: standing.rank,
      leaderboard,
      gems: total,
      streak,
    });
  } catch (error) {
    console.error('score failed', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'score failed' }, 400);
  }
});

api.post('/shop', async (c) => {
  try {
    const body = await c.req.json<ShopRequest>();
    const item = cosmetic(body.item);
    const username = await currentUser();
    const profile = await loadProfile(username);
    const reply = (ok: boolean, message: string, p: Profile) =>
      c.json<ShopResponse>({ type: 'shop', ok, message, gems: p.gems, owned: p.owned, equipped: p.equipped });
    if (!item) return reply(false, 'Unknown item', profile);

    if (body.action === 'buy') {
      if (profile.owned.includes(item.id)) return reply(true, 'Already yours', profile);
      if (profile.gems < item.price) return reply(false, `Need ${item.price - profile.gems} more diamonds`, profile);
      const gems = await redis.hIncrBy(userKey(username), 'gems', -item.price);
      const owned = [...profile.owned, item.id];
      const equipped = { ...profile.equipped, [item.slot]: item.id };
      await redis.hSet(userKey(username), { owned: JSON.stringify(owned), equipped: JSON.stringify(equipped) });
      return reply(true, `${item.name} unlocked!`, { ...profile, gems, owned, equipped });
    }
    if (!profile.owned.includes(item.id)) return reply(false, 'Unlock it first', profile);
    const equipped = { ...profile.equipped, [item.slot]: item.id };
    await redis.hSet(userKey(username), { equipped: JSON.stringify(equipped) });
    return reply(true, `${item.name} equipped`, { ...profile, equipped });
  } catch (error) {
    console.error('shop failed', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'shop failed' }, 400);
  }
});
