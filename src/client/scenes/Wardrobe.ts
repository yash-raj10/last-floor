import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import { showToast } from '@devvit/web/client';
import type { InitResponse } from '../../shared/api';
import { COSMETICS, DEFAULT_EQUIPPED, cosmetic } from '../../shared/cosmetics';
import type { Cosmetic } from '../../shared/cosmetics';
import { buildPlayerTextures, hatStyle } from '../game/textures';
import { offlineInit, shop } from '../game/net';
import { px, setupUi, viewSize } from '../game/view';
import { FONT } from '../game/fonts';
import { audio } from '../game/audio';

export class Wardrobe extends Scene {
  private rows: Phaser.GameObjects.GameObject[] = [];
  private busy = false;

  constructor() {
    super('Wardrobe');
  }

  create() {
    this.rows = [];
    this.busy = false;
    setupUi(this);
    this.cameras.main.setBackgroundColor(0x1a0c1c);
    this.render();
  }

  private init(): InitResponse {
    return this.registry.get('init') ?? offlineInit();
  }

  private render(): void {
    for (const o of this.rows) o.destroy();
    this.rows = [];
    const init = this.init();
    const equipped = init.equipped ?? DEFAULT_EQUIPPED;
    buildPlayerTextures(this, cosmetic(equipped.scarf)?.color ?? '#ff4a4a', hatStyle(equipped.hat), cosmetic(equipped.hat)?.color ?? '#ff7a1a');

    const { width, height } = viewSize(this);
    const cx = width / 2;
    const s = Math.min(1, width / 520, height / 760);
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.rows.push(o);
      return o;
    };
    add(
      this.add
        .text(cx, 18 * s, '👕 WARDROBE', { fontFamily: FONT, fontStyle: '900', fontSize: `${Math.round(32 * s)}px`, color: '#ffd36b', stroke: '#000', strokeThickness: 6 })
        .setOrigin(0.5, 0)
    );
    add(this.add.text(cx, 62 * s, `💎 ${init.gems} diamonds`, { fontFamily: FONT, fontStyle: '900', fontSize: `${Math.round(18 * s)}px`, color: '#7ff6ff' }).setOrigin(0.5, 0));
    add(this.add.image(cx, 226 * s, 'player_idle').setOrigin(0.5, 1).setScale(px(2.1 * s)));

    const rowH = 46 * s;
    let y = 240 * s;
    for (const slot of ['scarf', 'hat'] as const) {
      add(this.add.text(24, y, slot === 'scarf' ? 'SCARVES' : 'HATS', { fontFamily: FONT, fontStyle: '900', fontSize: `${Math.round(14 * s)}px`, color: '#9aa3b8' }));
      y += 22 * s;
      for (const item of COSMETICS.filter((c) => c.slot === slot)) {
        this.row(item, y, rowH, width, s, init, add);
        y += rowH;
      }
      y += 8 * s;
    }

    const back = add(
      this.add
        .text(cx, Math.min(height - 30, y + 24 * s), '  ◀ BACK  ', {
          fontFamily: FONT, fontStyle: '900',
          fontSize: `${Math.round(20 * s)}px`,
          color: '#0d1018',
          backgroundColor: '#7fd6ff',
          padding: { x: 8, y: 6 },
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
    );
    back.on('pointerdown', () => {
      audio.play('click');
      this.scene.start('MainMenu');
    });
  }

  private row(
    item: Cosmetic,
    y: number,
    rowH: number,
    width: number,
    s: number,
    init: InitResponse,
    add: <T extends Phaser.GameObjects.GameObject>(o: T) => T
  ): void {
    const owned = init.owned.includes(item.id);
    const on = init.equipped[item.slot] === item.id;
    add(this.add.rectangle(16, y, width - 32, rowH - 6, on ? 0x2c3a52 : 0x232a3d).setOrigin(0, 0).setStrokeStyle(2, on ? 0x7fd6ff : 0x3a4258));
    if (item.slot === 'scarf') add(this.add.circle(40, y + (rowH - 6) / 2, 10 * s, Phaser.Display.Color.HexStringToColor(item.color).color));
    else add(this.add.text(40, y + (rowH - 6) / 2, item.icon, { fontFamily: FONT, fontStyle: '600', fontSize: `${Math.round(20 * s)}px` }).setOrigin(0.5));
    add(this.add.text(62, y + (rowH - 6) / 2, item.name, { fontFamily: FONT, fontStyle: '600', fontSize: `${Math.round(16 * s)}px`, color: '#ffffff' }).setOrigin(0, 0.5));
    const label = on ? '✓ ON' : owned ? 'WEAR' : `💎 ${item.price}`;
    const canAfford = owned || init.gems >= item.price;
    const btn = add(
      this.add
        .text(width - 26, y + (rowH - 6) / 2, ` ${label} `, {
          fontFamily: FONT, fontStyle: '900',
          fontSize: `${Math.round(14 * s)}px`,
          color: '#0d1018',
          backgroundColor: on ? '#7fd6ff' : canAfford ? '#ffd36b' : '#6b7186',
          padding: { x: 6, y: 4 },
        })
        .setOrigin(1, 0.5)
    );
    if (on) return;
    btn.setInteractive({ useHandCursor: true }).on('pointerdown', () => void this.act(item, owned ? 'equip' : 'buy'));
  }

  private async act(item: Cosmetic, action: 'buy' | 'equip'): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const res = await shop({ item: item.id, action });
    this.busy = false;
    if (!this.scene.isActive()) return;
    if (!res) {
      showToast('Could not reach the server');
      return;
    }
    showToast(res.message);
    audio.play(res.ok ? (action === 'buy' ? 'unlock' : 'select') : 'hurt');
    this.registry.set('init', { ...this.init(), gems: res.gems, owned: res.owned, equipped: res.equipped });
    this.render();
  }
}
