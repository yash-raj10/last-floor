import { context, requestExpandedMode } from '@devvit/web/client';
import type { InitResponse } from '../shared/api';
import { clockText, levelLabel } from '../shared/api';
import { dayNumber, twistForDay } from '../shared/daily';
import './game/fonts';

const byId = (id: string): HTMLElement | null => document.getElementById(id);

byId('start-button')?.addEventListener('click', (e) => {
  requestExpandedMode(e, 'game');
});

const today = new Date().toISOString().slice(0, 10);

// context is only populated inside Reddit; outside it (local preview) reading it can throw
const redditName = (): string | undefined => {
  try {
    return context.username ?? undefined;
  } catch {
    return undefined;
  }
};

const render = (init: InitResponse | null): void => {
  const day = init?.day ?? today;
  const twist = twistForDay(day);
  const dayEl = byId('day');
  if (dayEl) dayEl.textContent = `Day #${dayNumber(day)}  ·  ${twist.icon} ${twist.name}`;
  const twistEl = byId('twist');
  if (twistEl) twistEl.textContent = `${twist.blurb}. Fight up the flooded tower and reach the chopper.`;

  const name = init?.username ?? redditName() ?? 'Survivor';
  const me = byId('me');
  if (me) {
    me.textContent = init ? `${name}  ·  🔥 ${init.streak}-day streak  ·  💎 ${init.gems}` : `${name}, the creatures took the city.`;
  }
  const hint = byId('hint');
  if (hint && init?.best) hint.textContent = `Your best: ${levelLabel(init.best.level)} in ${clockText(init.best.time)} · #${init.rank}`;

  const rows = byId('rows');
  const board = byId('board');
  if (rows && board && init && init.leaderboard.length > 0) {
    rows.replaceChildren(
      ...init.leaderboard.slice(0, 50).map((e, i) => {
        const li = document.createElement('li');
        li.className = e.name === init.username ? 'row me' : 'row';
        const cells = [['🥇', '🥈', '🥉'][i] ?? String(i + 1), e.name, e.level >= 11 ? '🚁' : `L${e.level}`, clockText(e.time)];
        li.append(
          ...cells.map((text) => {
            const span = document.createElement('span');
            span.textContent = text;
            return span;
          })
        );
        return li;
      })
    );
    board.hidden = false;
  }
};

render(null);
fetch('/api/init')
  .then((r) => (r.ok ? r.json() : null))
  .then((init: InitResponse | null) => render(init))
  .catch(() => render(null));
