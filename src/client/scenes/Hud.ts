import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import type { Controls, HudState } from '../game/types';
import type { Upgrade } from '../game/upgrades';
import { TWISTS } from '../../shared/daily';
import { DPR, TEX, px, setupUi, viewSize } from '../game/view';
import { FONT } from '../game/fonts';
import { audio } from '../game/audio';
import { addMuteButton } from '../game/muteButton';
import { roundedPanel } from '../game/panels';

type HeldKey = 'left' | 'right' | 'up' | 'down';
type PerkOffer = Upgrade & { level: number };
type Intro = { day: number; twist: string };

const CATEGORY: Partial<Record<string, number>> = {
  pipe: 0xff9f1a,
  axe: 0xff9f1a,
  flare: 0xff9f1a,
  boots: 0x7fd6ff,
  adrenaline: 0x7fd6ff,
  stomp: 0x7fd6ff,
  medkit: 0x3ddc84,
  vest: 0x3ddc84,
};

export class Hud extends Scene {
  private controls: Controls | null = null;
  private held = new Map<number, HeldKey>();
  private hpBar!: Phaser.GameObjects.Rectangle;
  private hpBack!: Phaser.GameObjects.Rectangle;
  private info!: Phaser.GameObjects.Text;
  private gemIcon!: Phaser.GameObjects.Image;
  private gemText!: Phaser.GameObjects.Text;
  private twistText!: Phaser.GameObjects.Text;
  private water!: Phaser.GameObjects.Text;
  private tip!: Phaser.GameObjects.Text;
  private rain!: Phaser.GameObjects.TileSprite;
  private bossBack!: Phaser.GameObjects.Rectangle;
  private bossBar!: Phaser.GameObjects.Rectangle;
  private bossLabel!: Phaser.GameObjects.Text;
  private buttons: { key: HeldKey | 'attack' | 'jump'; circle: Phaser.GameObjects.Arc; label: Phaser.GameObjects.Text }[] = [];
  private perkUi: Phaser.GameObjects.GameObject[] = [];
  private perkCleanup: (() => void) | null = null;
  private keyHint: Phaser.GameObjects.Text | null = null;
  private touch = false;
  private joyId: number | null = null;
  private joyBase!: Phaser.GameObjects.Arc;
  private joyKnob!: Phaser.GameObjects.Arc;
  private joyHint: Phaser.GameObjects.Text | null = null;

  constructor() {
    super('Hud');
  }

  create() {
    this.controls = this.registry.get('controls') ?? null;
    this.held.clear();
    this.buttons = [];
    this.perkUi = [];

    setupUi(this);
    const start = viewSize(this);
    this.rain = this.add.tileSprite(0, 0, start.width, start.height, 'rain').setOrigin(0).setAlpha(0.3).setTileScale(1 / TEX);
    this.hpBack = this.add.rectangle(12, 12, 164, 16, 0x000000, 0.6).setOrigin(0);
    this.hpBar = this.add.rectangle(14, 14, 160, 12, 0x3ddc84).setOrigin(0);
    this.info = this.add.text(12, 32, '', {
      fontFamily: FONT, fontStyle: '600',
      fontSize: '15px',
      color: '#ffffff',
      stroke: '#000',
      strokeThickness: 3,
    });
    const textStyle = { fontFamily: FONT, fontStyle: '900', fontSize: '15px', color: '#7ff6ff', stroke: '#000', strokeThickness: 3 };
    this.gemIcon = this.add.image(0, 0, 'gem').setScale(px(1));
    this.gemText = this.add.text(0, 0, '0', textStyle).setOrigin(1, 0);
    this.twistText = this.add.text(0, 0, '', { ...textStyle, fontSize: '12px', color: '#ffd36b' }).setOrigin(1, 0);
    this.water = this.add.text(12, 52, '', { ...textStyle, fontSize: '13px' });
    this.tip = this.add
      .text(0, 0, '', {
        fontFamily: FONT, fontStyle: '600',
        fontSize: '15px',
        color: '#ffffff',
        backgroundColor: 'rgba(0,0,0,0.55)',
        padding: { x: 8, y: 5 },
        align: 'center',
      })
      .setOrigin(0.5, 0);
    this.bossBack = this.add.rectangle(0, 0, 10, 12, 0x000000, 0.6).setOrigin(0.5, 0).setVisible(false);
    this.bossBar = this.add.rectangle(0, 0, 10, 8, 0xff5a3c).setOrigin(0, 0).setVisible(false);
    this.bossLabel = this.add
      .text(0, 0, 'THE BEAST', { fontFamily: FONT, fontStyle: '900', fontSize: '12px', color: '#ff5a3c', stroke: '#000', strokeThickness: 3 })
      .setOrigin(0.5, 1)
      .setVisible(false);

    // On touch screens the d-pad becomes a floating joystick on the left half.
    this.touch = this.sys.game.device.input.touch;
    this.joyId = null;
    const allDefs: { key: HeldKey | 'attack' | 'jump'; label: string }[] = [
      { key: 'left', label: '◀' },
      { key: 'right', label: '▶' },
      { key: 'up', label: '▲' },
      { key: 'down', label: '▼' },
      { key: 'attack', label: '👊' },
      { key: 'jump', label: 'JUMP' },
    ];
    const defs = this.touch ? allDefs.filter((d) => d.key === 'attack' || d.key === 'jump') : allDefs;
    for (const d of defs) {
      const circle = this.add.circle(0, 0, 32, 0xffffff, 0.14).setStrokeStyle(2, 0xffffff, 0.35).setInteractive();
      const label = this.add
        .text(0, 0, d.label, { fontFamily: FONT, fontStyle: '900', fontSize: d.key === 'attack' ? '30px' : d.key === 'jump' ? '16px' : '24px', color: '#ffffff' })
        .setOrigin(0.5)
        .setAlpha(0.85);
      circle.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        const c = this.controls;
        if (!c) return;
        circle.setFillStyle(0xffffff, 0.3);
        if (d.key === 'attack' || d.key === 'jump') {
          c[d.key] = true;
          if (d.key === 'jump') audio.play('jump');
          this.time.delayedCall(90, () => circle.setFillStyle(0xffffff, 0.14));
          return;
        }
        this.held.set(pointer.id, d.key);
        c[d.key] = true;
      });
      this.buttons.push({ key: d.key, circle, label });
    }
    this.joyBase = this.add.circle(0, 0, 54, 0xffffff, 0.1).setStrokeStyle(2, 0xffffff, 0.35).setVisible(false);
    this.joyKnob = this.add.circle(0, 0, 26, 0x7fd6ff, 0.45).setVisible(false);
    if (this.touch) {
      this.joyHint = this.add
        .text(0, 0, 'drag here\nto move', { fontFamily: FONT, fontStyle: '600', fontSize: '13px', color: '#ffffff', align: 'center' })
        .setOrigin(0.5)
        .setAlpha(0.45);
    }
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.joyStart(pointer));
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => this.joyMove(pointer));
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      this.release(pointer.id);
      if (pointer.id === this.joyId) this.joyEnd();
    });
    this.input.on('gameout', () => {
      for (const id of [...this.held.keys()]) this.release(id);
    });

    if (!this.sys.game.device.input.touch) {
      this.keyHint = this.add
        .text(0, 0, '← → move   ↑ climb   SPACE jump   J / X punch', {
          fontFamily: FONT, fontStyle: '600',
          fontSize: '13px',
          color: '#cfd6e2',
          backgroundColor: 'rgba(0,0,0,0.5)',
          padding: { x: 6, y: 3 },
        })
        .setOrigin(0.5, 1);
    }
    this.layout();
    addMuteButton(this, viewSize(this).width - 10, 52);
    this.scale.on('resize', this.layout, this);
    this.game.events.on('perks', this.showPerks, this);
    const intro: Intro | null = this.registry.get('intro') ?? null;
    if (intro) {
      this.registry.set('intro', null);
      this.showIntro(intro);
    }
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.layout, this);
      this.game.events.off('perks', this.showPerks, this);
      this.closePerks();
    });
  }

  private joyStart(p: Phaser.Input.Pointer): void {
    if (!this.touch || this.joyId !== null || this.perkUi.length > 0) return;
    const x = p.x / DPR;
    const y = p.y / DPR;
    if (x > viewSize(this).width * 0.5 || y < 110) return;
    this.joyId = p.id;
    this.joyBase.setPosition(x, y).setVisible(true);
    this.joyKnob.setPosition(x, y).setVisible(true);
    this.joyHint?.setVisible(false);
  }

  private joyMove(p: Phaser.Input.Pointer): void {
    if (p.id !== this.joyId || !this.controls) return;
    const dx = p.x / DPR - this.joyBase.x;
    const dy = p.y / DPR - this.joyBase.y;
    const len = Math.hypot(dx, dy);
    const k = len > 54 ? 54 / len : 1;
    this.joyKnob.setPosition(this.joyBase.x + dx * k, this.joyBase.y + dy * k);
    this.controls.left = dx < -16;
    this.controls.right = dx > 16;
    // vertical needs a firmer push so sideways drags don't grab ladders by accident
    this.controls.up = dy < -32 && Math.abs(dy) > Math.abs(dx) * 0.7;
    this.controls.down = dy > 32 && Math.abs(dy) > Math.abs(dx) * 0.7;
  }

  private joyEnd(): void {
    this.joyId = null;
    this.joyBase.setVisible(false);
    this.joyKnob.setVisible(false);
    if (this.controls) {
      this.controls.left = false;
      this.controls.right = false;
      this.controls.up = false;
      this.controls.down = false;
    }
  }

  private release(id: number): void {
    const key = this.held.get(id);
    if (!key) return;
    this.held.delete(id);
    if (![...this.held.values()].includes(key) && this.controls) this.controls[key] = false;
    const b = this.buttons.find((x) => x.key === key);
    b?.circle.setFillStyle(0xffffff, 0.14);
  }

  private layout(): void {
    const { width, height } = viewSize(this);
    this.cameras.main.setSize(this.scale.width, this.scale.height);
    const r = this.touch ? Math.max(34, Math.min(46, width * 0.1)) : Math.max(26, Math.min(38, width * 0.075));
    const pad = 16 + r;
    this.joyHint?.setPosition(width * 0.22, height - 90);
    const place: Record<HeldKey | 'attack' | 'jump', [number, number]> = {
      left: [pad, height - pad],
      right: [pad + r * 2.3, height - pad],
      down: [pad, height - pad - r * 2.1],
      up: [pad + r * 2.3, height - pad - r * 2.1],
      attack: [width - pad - 4, height - pad - (this.touch ? 8 : 0)],
      jump: this.touch ? [width - pad - r * 1.6, height - pad - r * 2.55] : [width - pad - r * 2.7, height - pad + r * 0.15],
    };
    for (const b of this.buttons) {
      const [x, y] = place[b.key];
      const radius = b.key === 'attack' ? r * 1.3 : b.key === 'up' || b.key === 'down' ? r * 0.8 : b.key === 'jump' && this.touch ? r * 0.95 : r;
      b.circle.setPosition(x, y).setRadius(radius);
      b.label.setPosition(x, y);
    }
    this.rain.setSize(width, height);
    this.keyHint?.setPosition(width / 2, height - 6);
    this.gemText.setPosition(width - 12, 12);
    this.twistText.setPosition(width - 12, 34);
    this.gemIcon.setPosition(width - 12 - 46, 21);
    this.tip.setPosition(width / 2, 90).setWordWrapWidth(Math.min(420, width - 40));
    const bw = Math.min(260, width - 200);
    this.bossBack.setPosition(width / 2, 16).setSize(bw + 4, 12);
    this.bossBar.setPosition(width / 2 - bw / 2, 18);
    this.bossBar.setData('w', bw);
    this.bossLabel.setPosition(width / 2, 15);
  }

  private showPerks(offers: PerkOffer[]): void {
    audio.play('perk');
    this.closePerks();
    const { width, height } = viewSize(this);
    const cx = width / 2;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.perkUi.push(o);
      return o;
    };
    const veil = add(this.add.rectangle(0, 0, width, height, 0x05070c, 0.8).setOrigin(0).setInteractive());
    veil.setAlpha(0);
    this.tweens.add({ targets: veil, alpha: 1, duration: 160 });

    const headY = Math.max(64, height * 0.13);
    const crate = add(this.add.text(cx, headY - 34, '📦', { fontFamily: FONT, fontSize: '40px' }).setOrigin(0.5));
    this.tweens.add({ targets: crate, angle: { from: -8, to: 8 }, yoyo: true, repeat: -1, duration: 380 });
    add(
      this.add
        .text(cx, headY + 8, 'SUPPLY CRATE', { fontFamily: FONT, fontStyle: '900', fontSize: '28px', color: '#ffd36b', stroke: '#000', strokeThickness: 6 })
        .setOrigin(0.5)
    );
    add(this.add.text(cx, headY + 36, 'Choose one upgrade', { fontFamily: FONT, fontStyle: '600', fontSize: '14px', color: '#b9c3d6' }).setOrigin(0.5));

    const cardW = Math.min(420, width - 28);
    const cardH = Math.min(104, (height * 0.6) / 3 - 14);
    const firstY = headY + 66;
    const cards: Phaser.GameObjects.Container[] = [];
    let picked = false;
    const pick = (i: number) => {
      const u = offers[i];
      const chosen = cards[i];
      if (picked || !u || !chosen) return;
      picked = true;
      audio.play('select');
      this.tweens.add({ targets: chosen, scale: 1.07, duration: 120, yoyo: true });
      cards.forEach((c, j) => j !== i && this.tweens.add({ targets: c, alpha: 0, duration: 160 }));
      this.time.delayedCall(260, () => {
        this.closePerks();
        this.game.events.emit('perk-picked', u.id);
        this.flashPick(`${u.icon} ${u.name}!`);
      });
    };

    offers.forEach((u, i) => {
      const color = CATEGORY[u.id] ?? 0xff9f1a;
      const y = firstY + i * (cardH + 14) + cardH / 2;
      const left = -cardW / 2;
      const panel = roundedPanel(this, cardW, cardH, { fill: 0x161d2b, alpha: 0.97, stroke: color, strokeAlpha: 0.85, radius: 16 });
      const accent = this.add.rectangle(left + 3, 0, 6, cardH - 22, color).setOrigin(0, 0.5);
      const iconBg = this.add.circle(left + 46, 0, 28, color, 0.18).setStrokeStyle(2, color, 0.6);
      const icon = this.add.text(left + 46, 0, u.icon, { fontFamily: FONT, fontSize: '30px' }).setOrigin(0.5);
      const textX = left + 88;
      const name = this.add.text(textX, -cardH / 2 + 16, u.name, { fontFamily: FONT, fontStyle: '800', fontSize: '18px', color: '#ffffff' }).setOrigin(0, 0);
      const pips = Array.from({ length: u.max }, (_, k) => (k < u.level ? '●' : '○')).join(' ');
      const level = this.add
        .text(textX, -cardH / 2 + 40, u.level === 1 ? 'NEW' : `LV ${u.level}   ${pips}`, {
          fontFamily: FONT,
          fontStyle: '800',
          fontSize: '12px',
          color: u.level === 1 ? '#3ddc84' : '#ffd36b',
        })
        .setOrigin(0, 0);
      const blurb = this.add
        .text(textX, cardH / 2 - 14, u.blurb, { fontFamily: FONT, fontStyle: '600', fontSize: '14px', color: '#b9c3d6' })
        .setOrigin(0, 1);
      const parts: Phaser.GameObjects.GameObject[] = [panel, accent, iconBg, icon, name, level, blurb];
      if (!this.touch) {
        const badge = roundedPanel(this, 24, 24, { fill: 0x0b0f18, stroke: color, strokeAlpha: 0.7, radius: 7 });
        badge.setPosition(cardW / 2 - 22, -cardH / 2 + 20);
        const key = this.add
          .text(cardW / 2 - 22, -cardH / 2 + 20, String(i + 1), { fontFamily: FONT, fontStyle: '900', fontSize: '13px', color: '#ffffff' })
          .setOrigin(0.5);
        parts.push(badge, key);
      }
      const card = add(this.add.container(cx, y + 30, parts).setAlpha(0));
      card.setSize(cardW, cardH).setInteractive({ useHandCursor: true });
      card.on('pointerover', () => !picked && this.tweens.add({ targets: card, scale: 1.03, duration: 90 }));
      card.on('pointerout', () => !picked && this.tweens.add({ targets: card, scale: 1, duration: 90 }));
      card.on('pointerdown', () => pick(i));
      this.tweens.add({ targets: card, y, alpha: 1, duration: 280, delay: 120 + i * 90, ease: 'Back.easeOut' });
      cards.push(card);
    });

    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= offers.length) pick(n - 1);
    };
    this.input.keyboard?.on('keydown', onKey);
    this.perkCleanup = () => this.input.keyboard?.off('keydown', onKey);
  }

  private closePerks(): void {
    this.perkCleanup?.();
    this.perkCleanup = null;
    for (const o of this.perkUi) o.destroy();
    this.perkUi = [];
  }

  // Start-of-run card: today's twist plus how to play. The run waits until it is dismissed.
  private showIntro(intro: Intro): void {
    const twist = TWISTS.find((t) => t.id === intro.twist);
    if (!twist) {
      this.game.events.emit('intro-done');
      return;
    }
    const { width, height } = viewSize(this);
    const cx = width / 2;
    const parts: Phaser.GameObjects.GameObject[] = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      parts.push(o);
      return o;
    };
    const veil = this.add.rectangle(0, 0, width, height, 0x05070c, 0.6).setOrigin(0).setInteractive();
    const w = Math.min(400, width - 28);
    const h = 330;
    const cy = Math.min(height / 2 - 20, height - h / 2 - 150);
    add(roundedPanel(this, w, h, { fill: 0x121826, alpha: 0.97, stroke: 0xffd36b, strokeAlpha: 0.8, radius: 18 }));
    add(roundedPanel(this, w - 2, 34, { fill: 0xffd36b, alpha: 0.14, radius: 16 })).setPosition(0, -h / 2 + 18);
    add(
      this.add
        .text(0, -h / 2 + 18, `DAY ${intro.day}  ·  TODAY'S TWIST`, { fontFamily: FONT, fontStyle: '800', fontSize: '12px', color: '#ffd36b' })
        .setOrigin(0.5)
    );
    const icon = add(this.add.text(0, -h / 2 + 70, twist.icon, { fontFamily: FONT, fontSize: '44px' }).setOrigin(0.5));
    this.tweens.add({ targets: icon, scale: 1.12, yoyo: true, repeat: -1, duration: 600 });
    add(
      this.add
        .text(0, -h / 2 + 116, twist.name.toUpperCase(), { fontFamily: FONT, fontStyle: '900', fontSize: '26px', color: '#ffffff', stroke: '#000', strokeThickness: 4 })
        .setOrigin(0.5)
    );
    add(
      this.add
        .text(0, -h / 2 + 148, twist.blurb, { fontFamily: FONT, fontStyle: '600', fontSize: '15px', color: '#cfd6e2', align: 'center', wordWrap: { width: w - 40 } })
        .setOrigin(0.5, 0)
    );
    add(this.add.rectangle(0, -h / 2 + 196, w - 48, 1, 0xffffff, 0.15));
    add(this.add.text(-w / 2 + 24, -h / 2 + 210, 'HOW TO PLAY', { fontFamily: FONT, fontStyle: '800', fontSize: '11px', color: '#8a95ab' }));
    const rows = this.touch
      ? ['🕹️  Drag the left side to move, push up to climb', '👊  Tap near a flyer to jump-kick it', '🪜  Kill the flyers to open each ladder']
      : ['⌨️  ← → move  ·  ↑ climb  ·  SPACE jump', '👊  J / X punch (jump-kicks flyers)', '🪜  Kill the flyers to open each ladder'];
    rows.forEach((r, i) =>
      add(this.add.text(-w / 2 + 24, -h / 2 + 230 + i * 22, r, { fontFamily: FONT, fontStyle: '600', fontSize: '13px', color: '#ffffff' }))
    );
    const go = add(roundedPanel(this, 210, 38, { fill: 0x7fd6ff, radius: 19 }));
    go.setPosition(0, h / 2 + 30);
    const goText = add(
      this.add
        .text(0, h / 2 + 30, this.touch ? 'TAP TO START  ▶' : 'PRESS ANY KEY  ▶', { fontFamily: FONT, fontStyle: '900', fontSize: '15px', color: '#0d1018' })
        .setOrigin(0.5)
    );
    const card = this.add.container(cx, cy + 24, parts).setAlpha(0);
    this.tweens.add({ targets: card, y: cy, alpha: 1, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: [go, goText], scale: 1.06, yoyo: true, repeat: -1, duration: 550 });

    let done = false;
    const close = () => {
      if (done) return;
      done = true;
      this.input.keyboard?.off('keydown', close);
      audio.play('click');
      this.tweens.add({
        targets: [card, veil],
        alpha: 0,
        duration: 180,
        onComplete: () => {
          card.destroy();
          veil.destroy();
        },
      });
      this.game.events.emit('intro-done');
    };
    veil.on('pointerdown', close);
    this.input.keyboard?.on('keydown', close);
    this.time.delayedCall(12000, close);
  }

  private flashPick(text: string): void {
    const { width, height } = viewSize(this);
    const t = this.add
      .text(width / 2, height * 0.42, text, { fontFamily: FONT, fontStyle: '900', fontSize: '26px', color: '#ffd36b', stroke: '#000', strokeThickness: 6 })
      .setOrigin(0.5)
      .setScale(0.6);
    this.tweens.add({ targets: t, scale: 1.1, duration: 180, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, y: t.y - 30, delay: 800, duration: 500, onComplete: () => t.destroy() });
  }

  override update(): void {
    const s: HudState | undefined = this.registry.get('hud');
    if (!s) return;
    const frac = Phaser.Math.Clamp(s.hp / s.maxHp, 0, 1);
    this.hpBar.setSize(160 * frac, 12);
    this.hpBar.setFillStyle(frac > 0.5 ? 0x3ddc84 : frac > 0.25 ? 0xffc83d : 0xff5a4a);
    this.hpBack.setVisible(true);
    const secs = Math.floor(s.time);
    const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    this.info.setText(`Level ${s.floor}/${s.floors}   ${clock}   Score ${s.score}`);
    this.gemText.setText(`${s.gems}`);
    const twist = TWISTS.find((t) => t.id === s.twist);
    this.twistText.setText(twist ? `${twist.icon} ${twist.name}` : '');
    this.rain.tilePositionY -= 9;
    this.rain.tilePositionX += 2;
    const gap = Math.round(s.waterGap / 10);
    const danger = s.waterGap < 50;
    this.water.setText(danger ? `WATER RISING! ${Math.max(0, gap)}m` : `Water ${gap}m below`);
    this.water.setColor(danger ? (Math.floor(this.time.now / 250) % 2 === 0 ? '#ff5a4a' : '#ffffff') : '#7fd6ff');
    this.tip.setText(s.tip).setVisible(s.tip !== '' && this.perkUi.length === 0);
    this.tip.setY(s.bossMax > 0 ? 116 : 90);
    const bossOn = s.bossMax > 0;
    this.bossBack.setVisible(bossOn);
    this.bossBar.setVisible(bossOn);
    this.bossLabel.setVisible(bossOn);
    if (bossOn) {
      const w: number = this.bossBar.getData('w') ?? 200;
      this.bossBar.setSize(w * Phaser.Math.Clamp(s.bossHp / s.bossMax, 0, 1), 8);
      this.bossBack.setY(88);
      this.bossBar.setY(90);
      this.bossLabel.setY(87);
    }
  }
}
