import { Scene } from 'phaser';
import type { InitResponse } from '../../shared/api';
import { clockText, levelLabel } from '../../shared/api';
import { createBoard } from '../game/board';
import { dayNumber, twistForDay } from '../../shared/daily';
import { DEFAULT_EQUIPPED, cosmetic } from '../../shared/cosmetics';
import { buildPlayerTextures, hatStyle } from '../game/textures';
import { TEX, px, setupUi, viewSize } from '../game/view';
import { FONT } from '../game/fonts';
import { audio } from '../game/audio';
import { addMuteButton } from '../game/muteButton';

export class MainMenu extends Scene {
  constructor() {
    super('MainMenu');
  }

  create() {
    const init: InitResponse | undefined = this.registry.get('init');
    const day = init?.day ?? new Date().toISOString().slice(0, 10);
    const twist = twistForDay(day);
    const equipped = init?.equipped ?? DEFAULT_EQUIPPED;
    buildPlayerTextures(this, cosmetic(equipped.scarf)?.color ?? '#ff4a4a', hatStyle(equipped.hat), cosmetic(equipped.hat)?.color ?? '#ff7a1a');

    setupUi(this);
    const { width, height } = viewSize(this);
    audio.music('menu');
    this.cameras.main.setBackgroundColor(0x1a0c1c);
    this.add.tileSprite(0, 0, width, height, 'rain').setOrigin(0).setAlpha(0.25).setTileScale(1 / TEX);
    this.add.rectangle(0, height * 0.66, width, height * 0.34, 0x1f6f8f, 0.45).setOrigin(0);

    const cx = width / 2;
    const s = Math.min(1, width / 700, height / 640);
    const text = (y: number, t: string, size: number, color = '#ffffff', weight = '600') =>
      this.add.text(cx, y, t, { fontFamily: FONT, fontStyle: weight, fontSize: `${Math.round(size * s)}px`, color, align: 'center', lineSpacing: 4 }).setOrigin(0.5, 0);

    const title = this.add
      .text(cx, height * 0.07, 'LAST FLOOR', {
        fontFamily: FONT, fontStyle: '900',
        fontSize: `${Math.round(52 * s)}px`,
        color: '#7fd6ff',
        stroke: '#000',
        strokeThickness: 8,
      })
      .setOrigin(0.5);
    text(height * 0.12, `Day #${dayNumber(day)}  ·  ${twist.icon} ${twist.name}`, 19, '#ffd36b', '900');
    text(height * 0.165, twist.blurb, 15, '#cfd6e2');
    text(height * 0.205, `🔥 ${init?.streak ?? 0}-day streak     💎 ${init?.gems ?? 0} diamonds`, 17, '#ffffff', '800');

    this.add.image(cx - 110 * s, height * 0.3, 'flyer_walk1').setScale(px(1.4 * s)).setFlipX(true);
    this.add.image(cx - 30 * s, height * 0.43, 'player_kick').setOrigin(0.5, 1).setScale(px(2 * s));
    this.add.image(cx + 50 * s, height * 0.43, 'crawler_hurt').setOrigin(0.5, 1).setScale(px(1.4 * s)).setAngle(30);
    this.add.image(cx + 130 * s, height * 0.43, 'boss_windup').setOrigin(0.5, 1).setScale(px(1.1 * s)).setFlipX(true);

    const boardW = Math.min(440, width - 24);
    createBoard(this, {
      x: cx - boardW / 2,
      y: height * 0.45,
      width: boardW,
      height: height * 0.27,
      entries: init?.leaderboard ?? [],
      me: init?.username,
      myRank: init?.rank,
      myBest: init?.best,
      scale: Math.min(1, width / 420),
    });

    const btn = this.add
      .text(cx, height * 0.76, '  ▶ PLAY  ', {
        fontFamily: FONT, fontStyle: '900',
        fontSize: `${Math.round(30 * s)}px`,
        color: '#0d1018',
        backgroundColor: '#7fd6ff',
        padding: { x: 10, y: 8 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    const best = init?.best;
    text(
      height * 0.81,
      best ? `Your best: ${levelLabel(best.level)} in ${clockText(best.time)}  ·  #${init?.rank ?? 0}` : 'Climb higher, faster, to rank up',
      13,
      '#cfd6e2'
    );
    addMuteButton(this, width - 10, 10);
    const start = () => {
      audio.play('click');
      this.scene.start('Game', { practice: false });
    };
    btn.on('pointerdown', start);
    this.input.keyboard?.once('keydown-SPACE', start);
    this.tweens.add({ targets: btn, scale: 1.05, yoyo: true, repeat: -1, duration: 600 });

    const wardrobe = this.add
      .text(cx, height * 0.88, '  👕 WARDROBE  ', {
        fontFamily: FONT, fontStyle: '900',
        fontSize: `${Math.round(20 * s)}px`,
        color: '#0d1018',
        backgroundColor: '#ffd36b',
        padding: { x: 8, y: 6 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    wardrobe.on('pointerdown', () => {
      audio.play('click');
      this.scene.start('Wardrobe');
    });

    // Practice the rooftop fight: press B, or tap the title five times on a phone.
    const practice = () => this.scene.start('Game', { practice: true });
    this.input.keyboard?.once('keydown-B', practice);
    let taps = 0;
    title.setInteractive().on('pointerdown', () => {
      taps += 1;
      if (taps >= 5) practice();
    });
    text(height * 0.95, 'Press B (or tap the title 5x) to practice the final climb', 12, '#9aa3b8');
  }
}
