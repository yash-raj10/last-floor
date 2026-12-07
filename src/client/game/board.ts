import * as Phaser from 'phaser';
import type { Scene } from 'phaser';
import type { LeaderboardEntry } from '../../shared/api';
import { RESCUED_LEVEL, clockText } from '../../shared/api';
import { DPR } from './view';
import { FONT } from './fonts';

type BoardOptions = {
  x: number;
  y: number;
  width: number;
  height: number;
  entries: LeaderboardEntry[];
  me?: string | undefined;
  myRank?: number | undefined;
  myBest?: LeaderboardEntry | null | undefined;
  scale?: number;
};

type Slot = {
  bg: Phaser.GameObjects.Rectangle;
  rank: Phaser.GameObjects.Text;
  name: Phaser.GameObjects.Text;
  level: Phaser.GameObjects.Text;
  time: Phaser.GameObjects.Text;
  pts: Phaser.GameObjects.Text;
};

const MEDALS = ['🥇', '🥈', '🥉'];
const ROW = 0x161d2b;
const ROW_ALT = 0x1b2334;
const ROW_ME = 0x1f4a63;

const shortName = (name: string): string => (name.length > 14 ? `${name.slice(0, 13)}…` : name);
const levelShort = (level: number): string => (level >= RESCUED_LEVEL ? '🚁' : `L${level}`);

// A boxed, scrollable leaderboard. Only the visible rows exist; scrolling swaps what they show,
// so it stays inside its box no matter how many players are on the board.
export const createBoard = (scene: Scene, o: BoardOptions): void => {
  const s = o.scale ?? 1;
  const font = (size: number, color: string, weight = '600') => ({ fontFamily: FONT, fontStyle: weight, fontSize: `${Math.round(size * s)}px`, color });
  const rowH = Math.round(27 * s);
  const titleH = Math.round(30 * s);
  const headH = Math.round(20 * s);
  const pinMe = !!o.myBest && (o.myRank ?? 0) > 0;
  const footH = pinMe ? rowH + Math.round(6 * s) : 0;
  const pad = Math.round(6 * s);
  const barW = Math.round(4 * s);

  scene.add.rectangle(o.x, o.y, o.width, o.height, 0x0b0f18, 0.85).setOrigin(0).setStrokeStyle(2, 0x7fd6ff, 0.45);
  scene.add.rectangle(o.x, o.y, o.width, titleH, 0x7fd6ff, 0.12).setOrigin(0);
  scene.add.text(o.x + o.width / 2, o.y + titleH / 2, '🏆 ALL-TIME SURVIVORS', font(14, '#ffd36b', '900')).setOrigin(0.5);

  const inner = o.width - pad * 2 - barW - 4;
  const col = {
    rank: o.x + pad + inner * 0.07,
    name: o.x + pad + inner * 0.15,
    level: o.x + pad + inner * 0.6,
    time: o.x + pad + inner * 0.76,
    pts: o.x + pad + inner,
  };
  const headY = o.y + titleH + headH / 2;
  const head = font(11, '#8a95ab', '900');
  scene.add.text(col.rank, headY, '#', head).setOrigin(0.5);
  scene.add.text(col.name, headY, 'PLAYER', head).setOrigin(0, 0.5);
  scene.add.text(col.level, headY, 'LEVEL', head).setOrigin(0.5);
  scene.add.text(col.time, headY, 'TIME', head).setOrigin(0.5);
  scene.add.text(col.pts, headY, 'PTS', head).setOrigin(1, 0.5);

  const listTop = o.y + titleH + headH;
  const listH = o.height - titleH - headH - footH - pad;
  const visible = Math.max(1, Math.floor(listH / rowH));

  const makeSlot = (y: number): Slot => {
    const cy = y + rowH / 2;
    return {
      bg: scene.add.rectangle(o.x + pad, y + 1, inner + 2, rowH - 2, ROW).setOrigin(0),
      rank: scene.add.text(col.rank, cy, '', font(14, '#cfd6e2', '900')).setOrigin(0.5),
      name: scene.add.text(col.name, cy, '', font(14, '#ffffff')).setOrigin(0, 0.5),
      level: scene.add.text(col.level, cy, '', font(14, '#ffd36b', '900')).setOrigin(0.5),
      time: scene.add.text(col.time, cy, '', font(14, '#7ff6ff')).setOrigin(0.5),
      pts: scene.add.text(col.pts, cy, '', font(13, '#cfd6e2')).setOrigin(1, 0.5),
    };
  };
  const fill = (slot: Slot, e: LeaderboardEntry | undefined, index: number, isMe: boolean): void => {
    const show = !!e;
    for (const t of [slot.bg, slot.rank, slot.name, slot.level, slot.time, slot.pts]) t.setVisible(show);
    if (!e) return;
    slot.bg.setFillStyle(isMe ? ROW_ME : index % 2 === 0 ? ROW : ROW_ALT);
    slot.rank.setText(MEDALS[index] ?? `${index + 1}`);
    slot.name.setText(shortName(e.name)).setColor(isMe ? '#7fd6ff' : '#ffffff');
    slot.level.setText(levelShort(e.level));
    slot.time.setText(clockText(e.time));
    slot.pts.setText(String(e.points));
  };

  const slots = Array.from({ length: visible }, (_, i) => makeSlot(listTop + i * rowH));

  if (o.entries.length === 0) {
    scene.add.text(o.x + o.width / 2, listTop + listH / 2, 'No survivors yet.\nBe the first!', { ...font(15, '#9aa3b8'), align: 'center' }).setOrigin(0.5);
  }

  // scrollbar
  const trackX = o.x + o.width - pad - barW;
  const track = scene.add.rectangle(trackX, listTop, barW, visible * rowH, 0xffffff, 0.08).setOrigin(0);
  const thumbH = Math.max(14 * s, (visible / Math.max(visible, o.entries.length)) * visible * rowH);
  const thumb = scene.add.rectangle(trackX, listTop, barW, thumbH, 0x7fd6ff, 0.7).setOrigin(0);
  const maxOffset = Math.max(0, o.entries.length - visible);
  track.setVisible(maxOffset > 0);
  thumb.setVisible(maxOffset > 0);

  let offset = 0;
  const render = (): void => {
    slots.forEach((slot, i) => {
      const index = offset + i;
      const e = o.entries[index];
      fill(slot, e, index, !!e && e.name === o.me);
    });
    if (maxOffset > 0) thumb.setY(listTop + (offset / maxOffset) * (visible * rowH - thumbH));
  };
  const scrollTo = (next: number): void => {
    const clamped = Phaser.Math.Clamp(Math.round(next), 0, maxOffset);
    if (clamped === offset) return;
    offset = clamped;
    render();
  };

  // your own best, pinned under the list so you can always see where you stand
  if (pinMe && o.myBest) {
    const y = listTop + visible * rowH + Math.round(6 * s);
    scene.add.rectangle(o.x + pad, y - 3, inner + 2, 1, 0x7fd6ff, 0.35).setOrigin(0);
    const slot = makeSlot(y);
    fill(slot, o.myBest, (o.myRank ?? 1) - 1, true);
    slot.rank.setText(`#${o.myRank ?? '-'}`);
    slot.name.setText('You');
  }

  render();

  // drag or mouse-wheel to scroll
  const zone = scene.add.zone(o.x, listTop, o.width, visible * rowH).setOrigin(0).setInteractive();
  let dragFrom: { y: number; offset: number } | null = null;
  zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
    dragFrom = { y: p.y / DPR, offset };
  });
  zone.on('wheel', (_p: Phaser.Input.Pointer, _dx: number, dy: number) => scrollTo(offset + Math.sign(dy) * 2));
  const onMove = (p: Phaser.Input.Pointer) => {
    if (dragFrom && p.isDown) scrollTo(dragFrom.offset + (dragFrom.y - p.y / DPR) / rowH);
  };
  const onUp = () => {
    dragFrom = null;
  };
  scene.input.on('pointermove', onMove);
  scene.input.on('pointerup', onUp);
  scene.events.once('shutdown', () => {
    scene.input.off('pointermove', onMove);
    scene.input.off('pointerup', onUp);
  });
};
