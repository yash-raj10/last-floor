import { Scene } from 'phaser';
import { showToast } from '@devvit/web/client';
import type { InitResponse, ScoreResponse } from '../../shared/api';
import { clockText, levelLabel } from '../../shared/api';
import { createBoard } from '../game/board';
import { dayNumber, twistForDay } from '../../shared/daily';
import type { RunResult } from '../game/types';
import { FLOORS } from '../game/layout';
import { submitScore } from '../game/net';
import { TEX, setupUi, viewSize } from '../game/view';
import { FONT } from '../game/fonts';
import { audio } from '../game/audio';

const TITLES: Record<RunResult['outcome'], { text: string; color: string; bg: number }> = {
  rescued: { text: 'RESCUED!', color: '#ffd400', bg: 0x14240f },
  drowned: { text: 'SWEPT AWAY', color: '#7fd6ff', bg: 0x0f1a2a },
  overrun: { text: 'OVERRUN', color: '#ff5a4a', bg: 0x2a0f14 },
};

const clock = (t: number): string => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;

export const starsFor = (r: RunResult): boolean[] => [r.outcome === 'rescued', r.falls === 0, r.outcome === 'rescued' && r.time < 240];

export const shareLine = (r: RunResult, day: string): string => {
  const tower = Array.from({ length: FLOORS }, (_, i) => (i < r.floor ? '🟦' : '⬛')).join('');
  const end = r.outcome === 'rescued' ? '🚁' : r.outcome === 'drowned' ? '🌊' : '💀';
  const stars = starsFor(r).map((s) => (s ? '⭐' : '☆')).join('');
  const twist = twistForDay(day);
  return `Last Floor #${dayNumber(day)} ${twist.icon}\n${tower}${end}\n💎${r.gems} ⏱${clock(r.time)} ${stars}`;
};

export class GameOver extends Scene {
  constructor() {
    super('GameOver');
  }

  create(result: RunResult) {
    const init: InitResponse | undefined = this.registry.get('init');
    const day = init?.day ?? new Date().toISOString().slice(0, 10);
    setupUi(this);
    const { width, height } = viewSize(this);
    this.time.delayedCall(1200, () => audio.music('menu'));
    const cx = width / 2;
    const s = Math.min(1, width / 700, height / 640);
    const title = TITLES[result.outcome];
    this.cameras.main.setBackgroundColor(title.bg);
    this.add.tileSprite(0, 0, width, height, 'rain').setOrigin(0).setAlpha(0.15).setTileScale(1 / TEX);

    this.add
      .text(cx, height * 0.09, title.text, {
        fontFamily: FONT, fontStyle: '900',
        fontSize: `${Math.round(50 * s)}px`,
        color: title.color,
        stroke: '#000',
        strokeThickness: 8,
      })
      .setOrigin(0.5);
    const stars = starsFor(result);
    this.add
      .text(cx, height * 0.17, stars.map((x) => (x ? '⭐' : '☆')).join(' '), { fontFamily: FONT, fontStyle: '600', fontSize: `${Math.round(34 * s)}px`, color: '#ffd400' })
      .setOrigin(0.5);
    this.add
      .text(cx, height * 0.215, 'Rescued  ·  No falls  ·  Under 4:00', { fontFamily: FONT, fontStyle: '600', fontSize: `${Math.round(13 * s)}px`, color: '#9aa3b8' })
      .setOrigin(0.5);
    this.add
      .text(cx, height * 0.26, `Score ${result.score}\nLevel ${result.floor}/${FLOORS}   Kills ${result.kills}   💎 ${result.gems}   ⏱ ${clock(result.time)}`, {
        fontFamily: FONT, fontStyle: '600',
        fontSize: `${Math.round(19 * s)}px`,
        color: '#ffffff',
        align: 'center',
        lineSpacing: 6,
      })
      .setOrigin(0.5, 0);

    const board = this.add
      .text(cx, height * 0.375, result.practice ? 'Practice run: nothing saved.' : 'Saving...', {
        fontFamily: FONT, fontStyle: '600',
        fontSize: `${Math.round(16 * s)}px`,
        color: '#cfd6e2',
        align: 'center',
        lineSpacing: 4,
      })
      .setOrigin(0.5, 0);
    const boardW = Math.min(440, width - 24);
    const showBoard = (entries: InitResponse['leaderboard'], rank: number, best: InitResponse['best']) =>
      createBoard(this, {
        x: cx - boardW / 2,
        y: height * 0.45,
        width: boardW,
        height: height * 0.28,
        entries,
        me: init?.username,
        myRank: rank,
        myBest: best,
        scale: Math.min(1, width / 420),
      });
    if (result.practice) showBoard(init?.leaderboard ?? [], init?.rank ?? 0, init?.best ?? null);

    if (!result.practice) {
      void submitScore({ points: result.score, level: result.level, time: result.levelTime, gems: result.gems, practice: false }).then((res: ScoreResponse | null) => {
        if (!board.active) return;
        if (!res) {
          board.setText('Could not reach the server.\nScore not saved.');
          showBoard(init?.leaderboard ?? [], init?.rank ?? 0, init?.best ?? null);
          return;
        }
        if (init) this.registry.set('init', { ...init, gems: res.gems, streak: res.streak, best: res.best, rank: res.rank, leaderboard: res.leaderboard });
        const mine = res.best ? `${levelLabel(res.best.level)} in ${clockText(res.best.time)}` : '';
        const head = res.improved ? `🏆 NEW PERSONAL BEST  ·  #${res.rank} all-time` : `Your best: ${mine}  ·  #${res.rank} all-time`;
        board.setText(`${head}\n💎 ${res.gems} banked  ·  🔥 ${res.streak}-day streak`);
        showBoard(res.leaderboard, res.rank, res.best);
      });
    }

    const button = (y: number, label: string, bg: string, onClick: () => void) => {
      const b = this.add
        .text(cx, y, `  ${label}  `, {
          fontFamily: FONT, fontStyle: '900',
          fontSize: `${Math.round(24 * s)}px`,
          color: '#0d1018',
          backgroundColor: bg,
          padding: { x: 10, y: 8 },
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      b.on('pointerdown', () => {
        audio.play('click');
        onClick();
      });
      return b;
    };

    if (!result.practice) {
      button(height * 0.76, '📋 SHARE RESULT', '#ffd36b', () => {
        const text = shareLine(result, day);
        void navigator.clipboard
          ?.writeText(text)
          .then(() => showToast('Copied! Paste it in the comments'))
          .catch(() => showToast('Could not copy'));
      });
    }
    button(height * 0.85, result.practice ? 'PRACTICE AGAIN' : 'PLAY AGAIN', '#7fd6ff', () =>
      this.scene.start('Game', { practice: result.practice })
    );
    button(height * 0.93, 'MENU', '#cfd6e2', () => this.scene.start('MainMenu'));
  }
}
