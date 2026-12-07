import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import type { InitResponse } from '../../shared/api';
import { RESCUED_LEVEL, hashSeed } from '../../shared/api';
import { makeRng } from '../game/rng';
import { FLOORS, MINI_BOSS_FLOOR, ROOF, WORLD_H, WORLD_W, buildBuilding, floorY, makeLayout } from '../game/layout';
import type { Gap, Layout } from '../game/layout';
import { CREATURE_SIZE, STICK_ORIGIN_Y, buildPlayerTextures, hatStyle } from '../game/textures';
import { dayNumber, twistForDay } from '../../shared/daily';
import type { TwistId } from '../../shared/daily';
import { DEFAULT_EQUIPPED, cosmetic } from '../../shared/cosmetics';
import type { CreatureKind, CreaturePose, PoseName } from '../game/textures';
import { UPGRADES } from '../game/upgrades';
import type { Upgrade, UpgradeId } from '../game/upgrades';
import type { Controls, HudState, RunResult } from '../game/types';
import { DPR, crispText, px } from '../game/view';
import { audio } from '../game/audio';
import { FONT } from '../game/fonts';

type EnemyState = 'idle' | 'chase' | 'windup' | 'punch' | 'recover' | 'air' | 'down' | 'dead';

type Enemy = {
  sprite: Phaser.GameObjects.Image;
  kind: CreatureKind;
  floor: number;
  hp: number;
  maxHp: number;
  state: EnemyState;
  timer: number;
  facing: number;
  vx: number;
  vy: number;
  av: number;
  bowling: boolean;
  counted: boolean;
  struck: boolean;
  attacks: number;
  elite: boolean;
  enraged: boolean;
};

type CrumbleTile = { gap: Gap; sprite: Phaser.GameObjects.Image; timer: number | null };

type Flare = { sprite: Phaser.GameObjects.Image; vx: number; floor: number; life: number; damage: number };
type Pickup = { sprite: Phaser.GameObjects.Image; floor: number };

type KindInfo = {
  hp: number;
  speed: number;
  damage: number;
  scale: number;
  reach: number;
  windup: number;
  knock: number;
  score: number;
  gems: number;
  flying: boolean;
};

const KINDS: Record<CreatureKind, KindInfo> = {
  crawler: { hp: 22, speed: 95, damage: 7, scale: 0.85, reach: 30, windup: 380, knock: 1, score: 80, gems: 1, flying: false },
  brute: { hp: 75, speed: 45, damage: 14, scale: 0.95, reach: 42, windup: 620, knock: 0.55, score: 200, gems: 3, flying: false },
  flyer: { hp: 20, speed: 85, damage: 8, scale: 0.85, reach: 30, windup: 520, knock: 1, score: 120, gems: 2, flying: true },
  boss: { hp: 850, speed: 64, damage: 22, scale: 1, reach: 66, windup: 500, knock: 0.25, score: 1500, gems: 20, flying: false },
};

const HOVER = 82; // flyers hover this far above the floor, out of reach of ground punches
const GRAVITY = 1500;
const QUIPS = ['Not today!', 'Back off!', 'Splat!', 'Get wrecked!', 'Calamari!', 'Ew, goo!', 'Next!'];

export class Game extends Scene {
  private layout!: Layout;
  private controls: Controls = { left: false, right: false, up: false, down: false, attack: false, jump: false };
  private keys: Record<'left' | 'right' | 'up' | 'down' | 'a' | 'd' | 'w' | 's' | 'space' | 'j' | 'k' | 'x' | 'f', Phaser.Input.Keyboard.Key> | null = null;
  private prevUp = false;

  private state: 'intro' | 'play' | 'perk' | 'escape' | 'over' = 'play';
  private practice = false;
  private twist: TwistId = 'fastFlood';
  private gaps: Gap[] = [];
  private crumbleTiles: CrumbleTile[] = [];
  private falls = 0;
  private falling = false;
  private darkMask: Phaser.GameObjects.Image | null = null;
  private elapsed = 0;
  private score = 0;
  private kills = 0;
  private gems = 0;
  private levels: Record<UpgradeId, number> = { pipe: 0, flare: 0, axe: 0, boots: 0, stomp: 0, adrenaline: 0, medkit: 0, vest: 0 };
  private seed = 0;
  private gameplayRng: () => number = Math.random;

  private player!: Phaser.GameObjects.Image;
  private pFloor = 0;
  private maxFloor = 0;
  private levelTime = 0; // when the highest level so far was first reached
  private pState: 'walk' | 'air' | 'climb' = 'walk';
  private pVy = 0;
  private pKnock = 0;
  private facing = 1;
  private hp = 100;
  private maxHp = 100;
  private hurtTimer = 0;
  private attackCooldown = 0;
  private combo = 0;
  private comboTimer = 0;
  private poseTimer = 0;
  private actionPose: PoseName = 'idle';
  private climbLadder = 0;
  private axe!: Phaser.GameObjects.Image;

  private enemies: Enemy[] = [];
  private flares: Flare[] = [];
  private pickups: Pickup[] = [];
  private locks: (Phaser.GameObjects.Container | null)[] = [];
  private opened: boolean[] = [];
  private visited: boolean[] = [];
  private flareTimer = 0;
  private stompTimer = 0;

  private floodY = 0;
  private water!: Phaser.GameObjects.Rectangle;
  private waterTop!: Phaser.GameObjects.Rectangle;
  private drownTextTimer = 0;
  private deepWater!: Phaser.GameObjects.Rectangle;
  private planks: Phaser.GameObjects.Image[] = [];
  private embers: { img: Phaser.GameObjects.Image; vx: number; vy: number; life: number }[] = [];
  private emberTimer = 0;
  private landTimer = 0;
  private queuedKick = 0;
  private lampGlows: Phaser.GameObjects.Arc[] = [];
  private lightningTimer = 0;
  private tip = '';
  private tipTimer = 0;

  private heli: Phaser.GameObjects.Container | null = null;
  private rope: Phaser.GameObjects.Rectangle | null = null;
  private rotor: Phaser.GameObjects.Image | null = null;

  constructor() {
    super('Game');
  }

  create(data?: { practice?: boolean }) {
    this.practice = data?.practice === true;
    const init: InitResponse | undefined = this.registry.get('init');
    const day = init?.day ?? new Date().toISOString().slice(0, 10);
    this.seed = hashSeed(`lastfloor-${day}`);
    this.gameplayRng = makeRng(this.seed ^ 0x9e3779b9);
    this.twist = twistForDay(day).id;
    this.layout = makeLayout(this.seed, this.twist);
    this.gaps = [...this.layout.cracks];
    this.falls = 0;
    this.falling = false;
    const equipped = init?.equipped ?? DEFAULT_EQUIPPED;
    const hat = cosmetic(equipped.hat);
    buildPlayerTextures(this, cosmetic(equipped.scarf)?.color ?? '#ff4a4a', hatStyle(equipped.hat), hat?.color ?? '#ff7a1a');

    this.state = 'play';
    this.elapsed = 0;
    this.score = 0;
    this.kills = 0;
    this.gems = 0;
    for (const u of UPGRADES) this.levels[u.id] = 0;
    this.pFloor = 0;
    this.maxFloor = 0;
    this.levelTime = 0;
    this.pState = 'walk';
    this.pVy = 0;
    this.pKnock = 0;
    this.facing = this.layout.startX < WORLD_W / 2 ? 1 : -1;
    this.hp = 100;
    this.maxHp = 100;
    this.hurtTimer = 0;
    this.attackCooldown = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.poseTimer = 0;
    this.enemies = [];
    this.flares = [];
    this.pickups = [];
    this.opened = Array.from({ length: FLOORS }, () => false);
    this.visited = Array.from({ length: FLOORS }, (_, i) => i === 0);
    this.flareTimer = 0;
    this.stompTimer = 0;
    this.floodY = floorY(0) + 110;
    this.drownTextTimer = 0;
    this.lightningTimer = 6;
    this.heli = null;
    this.rope = null;
    this.rotor = null;
    this.controls = { left: false, right: false, up: false, down: false, attack: false, jump: false };
    this.prevUp = false;
    this.registry.set('controls', this.controls);

    this.cameras.main.setBackgroundColor(0x1a0c1c);
    buildBuilding(this, this.layout, this.seed, 'building');
    this.add.image(0, 0, 'building').setOrigin(0).setScale(px(1)).setDepth(-10);

    this.lampGlows = this.layout.lamps
      .filter((l) => !l.broken)
      .map((l) => this.add.circle(l.x, floorY(l.floor) - 140 + 12 + 18, 7, 0xffe6aa, 0.7).setDepth(-5));

    this.locks = this.layout.ladders.map((x, i) => {
      const goo = this.add.ellipse(0, -18, 40, 34, 0x6bd13a, 0.85);
      const drip = this.add.ellipse(-8, -48, 12, 26, 0x6bd13a, 0.7);
      const label = this.add
        .text(0, -66, 'KILL FLYERS', { fontFamily: FONT, fontStyle: '900', fontSize: '10px', color: '#b6ff7a', stroke: '#000', strokeThickness: 3 })
        .setOrigin(0.5);
      return this.add.container(x, floorY(i), [goo, drip, label]).setDepth(3);
    });

    for (const e of this.layout.enemies) this.spawnEnemy(e.kind, e.floor, e.x, e.elite === true);
    this.crumbleTiles = this.layout.crumbles.map((gap) => ({
      gap,
      sprite: this.add.image(gap.x0, floorY(gap.floor), 'crumble').setOrigin(0, 0).setScale(px(1)).setDepth(-8),
      timer: null,
    }));

    this.player = this.add
      .image(this.layout.startX, floorY(0), 'player_idle')
      .setOrigin(0.5, STICK_ORIGIN_Y)
      .setScale(px(0.95))
      .setDepth(10);
    this.axe = this.add.image(0, 0, 'axe').setScale(px(1)).setDepth(11).setVisible(false);

    this.water = this.add.rectangle(0, this.floodY, WORLD_W, WORLD_H, 0x1f6f8f, 0.55).setOrigin(0).setDepth(25);
    this.waterTop = this.add.rectangle(0, this.floodY, WORLD_W, 3, 0x9fe8ff, 0.8).setOrigin(0).setDepth(26);
    this.deepWater = this.add.rectangle(0, this.floodY + 40, WORLD_W, WORLD_H, 0x0a2c40, 0.45).setOrigin(0).setDepth(25);
    this.planks = [0.15, 0.4, 0.62, 0.86].map((f) => this.add.image(WORLD_W * f, this.floodY, 'plank').setScale(px(1)).setDepth(26));
    this.embers = [];
    this.emberTimer = 0;
    this.landTimer = 0;
    this.queuedKick = 0;

    this.darkMask = this.twist === 'blackout' ? this.add.image(0, 0, 'dark').setScale(px(6)).setDepth(45) : null;

    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.startFollow(this.player, true, 0.12, 0.12, 0, -70);
    this.fitCamera();

    this.keys = this.input.keyboard
      ? {
          left: this.input.keyboard.addKey('LEFT'),
          right: this.input.keyboard.addKey('RIGHT'),
          up: this.input.keyboard.addKey('UP'),
          down: this.input.keyboard.addKey('DOWN'),
          a: this.input.keyboard.addKey('A'),
          d: this.input.keyboard.addKey('D'),
          w: this.input.keyboard.addKey('W'),
          s: this.input.keyboard.addKey('S'),
          space: this.input.keyboard.addKey('SPACE'),
          j: this.input.keyboard.addKey('J'),
          k: this.input.keyboard.addKey('K'),
          x: this.input.keyboard.addKey('X'),
          f: this.input.keyboard.addKey('F'),
        }
      : null;

    this.scale.on('resize', this.fitCamera, this);
    this.game.events.on('perk-picked', this.onPerkPicked, this);
    this.game.events.on('intro-done', this.onIntroDone, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.fitCamera, this);
      this.game.events.off('perk-picked', this.onPerkPicked, this);
      this.game.events.off('intro-done', this.onIntroDone, this);
      this.scene.stop('Hud');
      audio.stopRotor();
    });

    this.scene.launch('Hud');
    audio.music(this.practice ? 'boss' : 'game');
    if (this.practice) {
      this.startNearTop();
    } else {
      // the HUD shows today's twist and controls first; the run starts once it is dismissed
      this.state = 'intro';
      this.registry.set('intro', { day: dayNumber(day), twist: this.twist });
    }
    this.publishHud();
  }

  // Practice mode: start on level 9 with one flyer guarding the last ladder, then the rooftop fight.
  private startNearTop(): void {
    const start = ROOF - 1;
    const guard = this.enemies.find((e) => e.floor === start && e.kind === 'flyer');
    const keep = (e: Enemy) => e.floor === ROOF || e === guard;
    for (const e of this.enemies) if (!keep(e)) e.sprite.destroy();
    this.enemies = this.enemies.filter(keep);
    this.locks.forEach((lock, i) => {
      if (i < start) lock?.destroy();
    });
    this.locks = this.locks.map((lock, i) => (i < start ? null : lock));
    this.opened = this.opened.map((_, i) => i < start);
    this.visited = this.visited.map((_, i) => i < start);
    this.levels = { ...this.levels, pipe: 2, axe: 1, boots: 1, medkit: 1, flare: 1 };
    this.maxHp = 125;
    this.hp = 125;
    const ladder = this.layout.ladders[start] ?? WORLD_W / 2;
    let x = ladder > WORLD_W / 2 ? 60 : WORLD_W - 60;
    const gap = this.gapAt(start, x, -12);
    if (gap) x = gap.x0 > WORLD_W / 2 ? gap.x0 - 30 : gap.x1 + 30;
    this.player.setPosition(x, floorY(start));
    this.facing = ladder > x ? 1 : -1;
    this.pFloor = start;
    this.floodY = floorY(start) + 300; // a couple of levels of breathing room, so one slip isn't instant death
    this.cameras.main.centerOn(this.player.x, this.player.y);
    this.arriveFloor(start);
    this.showTip('PRACTICE: kill the flyer, climb to the roof, beat the beast. Score not saved.', 6);
  }

  private fitCamera(): void {
    const { width, height } = this.scale;
    this.cameras.main.setSize(width, height);
    const zoom = Math.min(1.6 * DPR, width / WORLD_W);
    this.cameras.main.setZoom(zoom);
    crispText(this, Math.ceil(zoom));
  }

  private groundY(e: Enemy): number {
    return floorY(e.floor) - (KINDS[e.kind].flying ? 14 : 0);
  }

  private spawnEnemy(kind: CreatureKind, floor: number, x: number, elite = false): void {
    const k = KINDS[kind];
    const hp = Math.round(k.hp * (kind === 'boss' ? 1 : 1 + floor * 0.15) * (elite ? 3 : 1));
    const y = k.flying ? floorY(floor) - HOVER : floorY(floor);
    const sprite = this.add
      .image(x, y, `${kind}_idle`)
      .setOrigin(0.5, CREATURE_SIZE[kind].originY)
      .setScale(this.scaleOf({ kind, elite }))
      .setDepth(8);
    const facing = x < WORLD_W / 2 ? 1 : -1;
    sprite.setFlipX(facing < 0);
    this.enemies.push({ sprite, kind, floor, hp, maxHp: hp, state: 'idle', timer: 0, facing, vx: 0, vy: 0, av: 0, bowling: false, counted: false, struck: false, attacks: 0, elite, enraged: false });
  }

  private scaleOf(e: { kind: CreatureKind; elite: boolean; enraged?: boolean }): number {
    return px(KINDS[e.kind].scale * (e.elite ? 1.35 : 1) * (e.enraged ? 1.12 : 1));
  }

  // The beast slams every third attack, every second once enraged.
  private slamEvery(e: Enemy): number {
    return e.enraged ? 2 : 3;
  }

  private gapAt(floor: number, x: number, margin: number): Gap | undefined {
    return this.gaps.find((g) => g.floor === floor && x > g.x0 + margin && x < g.x1 - margin);
  }

  private pose(e: Enemy, pose: CreaturePose): void {
    e.sprite.setTexture(`${e.kind}_${pose}`);
  }

  // ---------- effects ----------

  private showTip(text: string, seconds: number): void {
    this.tip = text;
    this.tipTimer = seconds;
  }

  private banner(text: string, color = '#ff9f1a'): void {
    const cam = this.cameras.main;
    const t = this.add
      .text(cam.midPoint.x, cam.midPoint.y - 60 / cam.zoom, text, {
        fontFamily: FONT, fontStyle: '900',
        fontSize: '28px',
        color,
        stroke: '#000',
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setDepth(50)
      .setScale(DPR / cam.zoom);
    const maxW = (cam.width / cam.zoom) * 0.92;
    if (t.displayWidth > maxW) t.setScale(t.scaleX * (maxW / t.displayWidth));
    this.tweens.add({ targets: t, alpha: 0, y: t.y - 30, delay: 1000, duration: 600, onComplete: () => t.destroy() });
  }

  private popText(x: number, y: number, text: string, color = '#ffffff', size = 14): void {
    const t = this.add
      .text(x, y, text, { fontFamily: FONT, fontStyle: '900', fontSize: `${size}px`, color, stroke: '#000', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(40);
    this.tweens.add({ targets: t, y: y - 30, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  private splat(x: number, y: number, color = 0x9bff3a): void {
    for (let i = 0; i < 6; i++) {
      const s = this.add.rectangle(x, y, 4, 4, color).setDepth(30);
      const a = Math.random() * Math.PI * 2;
      this.tweens.add({
        targets: s,
        x: x + Math.cos(a) * 24,
        y: y + Math.sin(a) * 24,
        alpha: 0,
        duration: 240,
        onComplete: () => s.destroy(),
      });
    }
  }

  private puff(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const p = this.add.image(x + (Math.random() - 0.5) * 16, y - 4, 'puff').setDepth(9).setScale(px(0.6));
      this.tweens.add({
        targets: p,
        x: p.x + (Math.random() - 0.5) * 40,
        y: p.y - 8 - Math.random() * 10,
        scale: px(1.8),
        alpha: 0,
        duration: 380,
        onComplete: () => p.destroy(),
      });
    }
  }

  private ring(x: number, y: number, radius: number, color: number): void {
    const r = this.add.ellipse(x, y, 20, 8).setStrokeStyle(3, color).setDepth(9);
    this.tweens.add({ targets: r, width: radius * 2, height: radius * 0.5, alpha: 0, duration: 320, onComplete: () => r.destroy() });
  }

  private dropGems(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const g = this.add.image(x, y, 'gem').setScale(px(1)).setDepth(35);
      const ox = (Math.random() - 0.5) * 70;
      this.tweens.add({
        targets: g,
        x: x + ox,
        y: y - 30 - Math.random() * 30,
        duration: 260,
        ease: 'Quad.easeOut',
        onComplete: () => {
          this.tweens.add({
            targets: g,
            x: this.player.x,
            y: this.player.y - 36,
            delay: 150 + i * 40,
            duration: 260,
            ease: 'Quad.easeIn',
            onComplete: () => g.destroy(),
          });
        },
      });
    }
    this.gems += count;
    this.score += 50 * count;
    this.popText(x, y - 50, `+${count}`, '#7ff6ff', 14);
  }

  // ---------- combat ----------

  private hitEnemy(e: Enemy, damage: number, vx: number, vy: number): void {
    if (e.state === 'dead') return;
    const k = KINDS[e.kind];
    e.hp -= damage;
    if (e.kind === 'boss' && !e.enraged && e.hp > 0 && e.hp < e.maxHp * 0.4) {
      e.enraged = true;
      e.sprite.setScale(this.scaleOf(e));
      this.banner('THE BEAST IS ENRAGED!', '#ff3b3b');
      audio.play('roar');
      this.cameras.main.shake(400, 0.012);
    }
    // the boss shrugs off everything, brutes only fold to kicks: neither gets juggled by jabs
    const armored = e.hp > 0 && (e.kind === 'boss' || e.elite || (e.kind === 'brute' && Math.abs(vx) < 300));
    if (armored) {
      const sc = this.scaleOf(e);
      e.sprite.x = Phaser.Math.Clamp(e.sprite.x + Math.sign(vx) * 4, 16, WORLD_W - 16);
      e.sprite.setScale(sc * 1.08, sc * 0.94);
      this.time.delayedCall(80, () => e.sprite.setScale(sc));
      if (damage > 0) {
        this.splat(e.sprite.x, e.sprite.y - 40 * k.scale);
        this.popText(e.sprite.x, e.sprite.y - 70 * k.scale, `${Math.round(damage)}`, '#ffe066');
      }
      return;
    }
    e.vx = vx * k.knock;
    e.vy = vy * k.knock;
    e.av = Math.sign(vx || 1) * (400 + Math.random() * 500) * k.knock;
    e.bowling = Math.abs(e.vx) > 300;
    e.state = 'air';
    this.pose(e, 'hurt');
    if (damage > 0) {
      this.splat(e.sprite.x, e.sprite.y - (k.flying ? 0 : 30 * k.scale));
      this.popText(e.sprite.x, e.sprite.y - (k.flying ? 30 : 64 * k.scale), `${Math.round(damage)}`, '#ffe066');
    }
    if (e.hp <= 0 && !e.counted) {
      e.counted = true;
      this.kills += 1;
      this.score += e.elite ? 800 : k.score;
      this.dropGems(e.sprite.x, e.sprite.y - 20, e.elite ? 15 : k.gems);
      audio.play('splat');
      this.time.delayedCall(220, () => audio.play('gem'));
      if (e.kind === 'boss' || this.kills % 4 === 0) {
        this.popText(e.sprite.x, e.sprite.y - 90 * k.scale, Phaser.Utils.Array.GetRandom(QUIPS), '#ffffff', 15);
      }
      if (e.kind === 'boss' || this.gameplayRng() < 0.15) {
        this.pickups.push({ sprite: this.add.image(e.sprite.x, floorY(e.floor) - 10, 'medkit').setScale(px(1)).setDepth(6), floor: e.floor });
      }
    }
  }

  // Player body center, used for hit tests against flyers.
  private playerMidY(): number {
    return this.player.y - 34;
  }

  private doAttack(): void {
    // aim assist: turn toward the nearest creature within reach
    let nearest: Enemy | null = null;
    for (const e of this.enemies) {
      if (e.floor !== this.pFloor || e.hp <= 0) continue;
      const d = Math.abs(e.sprite.x - this.player.x);
      if (d < 90 && (!nearest || d < Math.abs(nearest.sprite.x - this.player.x))) nearest = e;
    }
    if (nearest) this.facing = Math.sign(nearest.sprite.x - this.player.x) || this.facing;

    // a punch under a hovering flyer becomes a jump-kick: hop now, kick near the top of the jump
    if (this.pState === 'walk') {
      const flyer = this.enemies.find(
        (e) => e.floor === this.pFloor && KINDS[e.kind].flying && e.hp > 0 && e.state !== 'air' && e.state !== 'down' && Math.abs(e.sprite.x - this.player.x) < 70
      );
      if (flyer) {
        this.facing = Math.sign(flyer.sprite.x - this.player.x) || this.facing;
        this.pVy = -470 * (1 + 0.06 * this.levels.boots);
        this.pState = 'air';
        this.puff(this.player.x, this.player.y, 3);
        audio.play('jump');
        this.queuedKick = 150;
        this.attackCooldown = 150;
        return;
      }
    }
    const airborne = this.pState === 'air';
    this.combo = this.comboTimer > 0 ? (this.combo + 1) % 3 : 0;
    this.comboTimer = 550;
    const kick = airborne || this.combo === 2;
    this.actionPose = kick ? 'kick' : 'punch';
    this.poseTimer = 170;
    this.attackCooldown = kick ? 320 : 210;

    const boots = 1 + 0.4 * this.levels.boots;
    const range = 40 + 12 * this.levels.axe + (kick ? 8 : 0);
    const glass = this.twist === 'glassCannon' ? 2 : 1;
    const damage = ((kick ? 16 * (airborne ? boots : 1) : 10) * (1 + 0.3 * this.levels.pipe) + 6 * this.levels.axe) * glass;
    const knockX = kick ? 460 * boots : 190;
    const knockY = kick ? -380 : -140;
    let hit = false;
    for (const e of this.enemies) {
      if (e.floor !== this.pFloor || e.state === 'dead') continue;
      const k = KINDS[e.kind];
      const dx = e.sprite.x - this.player.x;
      const reach = range + 10 * k.scale;
      if (dx * this.facing < -12 || Math.abs(dx) > reach) continue;
      if (k.flying && e.state !== 'air' && e.state !== 'down') {
        // flyers can only be hit by jumping into them
        if (Math.abs(e.sprite.y - this.playerMidY()) > 58) continue;
      } else if (Math.abs(e.sprite.y - this.player.y) > 70) {
        continue;
      }
      this.hitEnemy(e, damage, this.facing * knockX, k.flying ? 120 : knockY);
      hit = true;
    }
    audio.play(hit ? (kick ? 'kick' : 'hit') : 'swing');
    if (hit) {
      this.cameras.main.shake(kick ? 110 : 60, kick ? 0.006 : 0.003);
      try {
        navigator.vibrate?.(kick ? 25 : 12);
      } catch {
        // vibration is best-effort
      }
    }
    if (kick) {
      const ghost = this.add
        .image(this.player.x, this.player.y, 'player_kick')
        .setOrigin(0.5, STICK_ORIGIN_Y)
        .setScale(px(0.95))
        .setFlipX(this.facing < 0)
        .setAlpha(0.4)
        .setDepth(9);
      this.tweens.add({ targets: ghost, x: ghost.x - this.facing * 14, alpha: 0, duration: 220, onComplete: () => ghost.destroy() });
    }
  }

  private hurtPlayer(damage: number, fromFacing: number): void {
    if (this.hurtTimer > 0 || (this.state !== 'play' && this.state !== 'escape')) return;
    this.hp -= damage * Math.pow(0.9, this.levels.vest) * (this.twist === 'glassCannon' ? 2 : 1);
    this.hurtTimer = 800;
    this.pKnock = fromFacing * 260;
    if (this.pState !== 'climb') {
      this.pVy = -220;
      this.pState = 'air';
    }
    this.cameras.main.shake(140, 0.007);
    this.popText(this.player.x, this.player.y - 70, 'OUCH', '#ff6a5a', 16);
    audio.play('hurt');
  }

  // ---------- floors, perks, escape ----------

  private checkLadder(floor: number): void {
    if (this.opened[floor]) return;
    if (floor === ROOF) {
      if (!this.enemies.some((e) => e.floor === ROOF && e.kind === 'boss' && e.hp > 0)) this.startEscape();
      return;
    }
    if (this.enemies.some((e) => e.floor === floor && e.kind === 'flyer' && e.hp > 0)) return;
    this.opened[floor] = true;
    this.score += 300;
    const lock = this.locks[floor];
    if (lock) {
      this.tweens.add({ targets: lock, alpha: 0, scaleY: 0, duration: 400, onComplete: () => lock.destroy() });
      this.locks[floor] = null;
    }
    this.banner('LADDER OPEN!', '#9bff6a');
    audio.play('unlock');
    this.time.delayedCall(700, () => {
      if (this.state === 'play') this.offerPerks(floor);
    });
  }

  private offerPerks(floor: number): void {
    const rng = makeRng(this.seed + (floor + 1) * 104729);
    const pool = UPGRADES.filter((u) => this.levels[u.id] < u.max);
    const picks: Upgrade[] = [];
    while (picks.length < 3 && pool.length > 0) {
      const [chosen] = pool.splice(Math.floor(rng() * pool.length), 1);
      if (chosen) picks.push(chosen);
    }
    if (picks.length === 0) return;
    this.state = 'perk';
    this.controls.attack = false;
    this.game.events.emit('perks', picks.map((u) => ({ ...u, level: this.levels[u.id] + 1 })));
  }

  private onIntroDone(): void {
    if (this.state !== 'intro') return;
    this.state = 'play';
    this.banner('THE WATER IS RISING!', '#7fd6ff');
    this.showTip('Watch for cracks in the floor, and keep climbing!', 4);
  }

  private onPerkPicked(id: UpgradeId): void {
    this.levels[id] += 1;
    if (id === 'medkit') {
      this.maxHp += 25;
      this.hp = Math.min(this.maxHp, this.hp + 25);
    }
    this.state = 'play';
    const ladder = this.layout.ladders[this.pFloor];
    if (ladder !== undefined) {
      const arrow = this.add
        .text(ladder, floorY(this.pFloor) - 60, '▲ CLIMB', { fontFamily: FONT, fontStyle: '900', fontSize: '14px', color: '#9bff6a', stroke: '#000', strokeThickness: 4 })
        .setOrigin(0.5)
        .setDepth(20);
      this.tweens.add({ targets: arrow, y: arrow.y - 10, yoyo: true, repeat: 3, duration: 300, onComplete: () => arrow.destroy() });
    }
    if (this.enemies.some((e) => e.floor === this.pFloor && e.hp > 0)) {
      this.showTip('Extra creatures drop extra diamonds. Or climb before the water gets you!', 4);
    }
  }

  private arriveFloor(floor: number): void {
    if (floor > this.maxFloor) {
      this.maxFloor = floor;
      this.levelTime = this.elapsed;
    }
    if (this.visited[floor]) return;
    this.visited[floor] = true;
    this.score += 250;
    if (floor === MINI_BOSS_FLOOR) {
      this.banner('MINI-BOSS: ALPHA BRUTE!', '#ff9f1a');
      audio.play('roar');
      this.showTip('The Alpha Brute only flinches from kicks. Knock it into a crack for a quick kill!', 5);
    } else if (floor === ROOF) {
      this.banner('THE ROOF! KILL THE BEAST!', '#ff5a3c');
      audio.play('roar');
      audio.music('boss');
      this.showTip('When it shouts JUMP, jump to dodge the slam!', 5);
    } else {
      this.banner(`LEVEL ${floor + 1}`);
      audio.play('floor');
    }
  }

  private startEscape(): void {
    this.opened[ROOF] = true;
    this.state = 'escape';
    this.banner('GET TO THE CHOPPER!', '#ffd400');
    audio.startRotor();
    const ry = floorY(ROOF);
    const heliX = WORLD_W / 2;
    const body = this.add.image(0, 0, 'heli').setScale(px(1));
    this.rotor = this.add.image(-22, -30, 'rotor').setScale(px(1));
    this.heli = this.add.container(heliX, ry - 520, [body, this.rotor]).setDepth(30);
    this.rope = this.add.rectangle(heliX - 10, ry - 490, 3, 10, 0xd8c8a0).setOrigin(0.5, 0).setDepth(29);
    this.tweens.add({ targets: this.heli, y: ry - 190, duration: 1800, ease: 'Sine.easeOut' });
    this.showTip('Grab the rope under the helicopter!', 6);
  }

  private rescue(): void {
    this.state = 'over';
    this.score += 5000 + Math.max(0, Math.round((300 - this.elapsed) * 50));
    this.banner('RESCUED!', '#ffd400');
    audio.play('fanfare');
    audio.music(null);
    const heli = this.heli;
    const rope = this.rope;
    if (heli && rope) {
      this.player.setTexture('player_climb1');
      this.tweens.add({ targets: [heli, rope, this.player], y: '-=400', x: '+=200', duration: 2200, ease: 'Sine.easeIn' });
    }
    this.time.delayedCall(2300, () => this.endRun('rescued'));
  }

  private endRun(outcome: RunResult['outcome']): void {
    const result: RunResult = {
      score: this.score,
      floor: this.maxFloor + 1,
      level: outcome === 'rescued' ? RESCUED_LEVEL : this.maxFloor + 1,
      levelTime: Math.round((outcome === 'rescued' ? this.elapsed : this.levelTime) * 10) / 10,
      kills: this.kills,
      gems: this.gems,
      time: Math.round(this.elapsed),
      outcome,
      practice: this.practice,
      falls: this.falls,
    };
    this.scene.start('GameOver', result);
  }

  // ---------- loop ----------

  override update(_t: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 50) / 1000;
    if (this.state === 'play' || this.state === 'escape') {
      this.elapsed += dt;
      this.updatePlayer(dt);
      this.updateWeapons(dt);
      this.updateFlood(dt);
    }
    if (this.state !== 'perk' && this.state !== 'intro') this.updateEnemies(dt);
    this.updateHeli();
    this.updateAmbience(dt);
    this.darkMask?.setPosition(this.player.x, this.player.y - 30);
    this.updatePlayerPose();
    this.publishHud(dt);

    if ((this.state === 'play' || this.state === 'escape') && this.hp <= 0) {
      const drowned = this.floodY < this.player.y - 20;
      this.state = 'over';
      this.player.setTexture('player_hurt');
      this.tweens.add({ targets: this.player, angle: -90 * this.facing, duration: 300 });
      this.banner(drowned ? 'SWEPT AWAY!' : 'OVERRUN!', '#ff5a3c');
      audio.play('fail');
      audio.music(null);
      this.time.delayedCall(1400, () => this.endRun(drowned ? 'drowned' : 'overrun'));
    }
  }

  private updateFlood(dt: number): void {
    const speed = (6 + 0.9 * this.maxFloor) * (this.twist === 'fastFlood' ? 1.5 : 1);
    const cap = floorY(ROOF) + 30;
    this.floodY = Math.max(cap, this.floodY - speed * dt);
    const wave = Math.sin(this.time.now / 300) * 2;
    this.water.setY(this.floodY + wave);
    this.waterTop.setY(this.floodY + wave);
    this.deepWater.setY(this.floodY + 40);
    this.planks.forEach((pl, i) => {
      pl.x = (pl.x + (i % 2 === 0 ? 8 : -6) * dt + WORLD_W) % WORLD_W;
      pl.y = this.floodY + Math.sin(this.time.now / 400 + i) * 3 - 2;
      pl.angle = Math.sin(this.time.now / 600 + i * 2) * 8;
    });
    if (this.floodY < this.player.y - 26) {
      this.hp -= 24 * dt;
      this.drownTextTimer -= dt;
      if (this.drownTextTimer <= 0) {
        this.popText(this.player.x, this.player.y - 70, 'DROWNING!', '#7fd6ff', 14);
        audio.play('bubble');
        this.drownTextTimer = 1;
      }
    }
  }

  private updateAmbience(dt: number): void {
    for (const g of this.lampGlows) {
      if (Math.random() < 0.04) g.setAlpha(Math.random() < 0.3 ? 0.1 : 0.7);
    }
    this.emberTimer -= dt;
    if (this.emberTimer <= 0) {
      this.emberTimer = 0.12;
      const hole = this.layout.holes.length > 0 && Math.random() < 0.6 ? Phaser.Utils.Array.GetRandom(this.layout.holes) : null;
      const x = hole ? (hole.side < 0 ? 12 : WORLD_W - 12) + (Math.random() - 0.5) * 30 : Math.random() * WORLD_W;
      const y = hole ? floorY(hole.floor) - 70 + (Math.random() - 0.5) * 50 : floorY(ROOF) - Math.random() * 60;
      const img = this.add.image(x, y, 'ember').setDepth(28).setScale(px(0.6 + Math.random() * 0.8));
      this.embers.push({ img, vx: (Math.random() - 0.5) * 30, vy: -40 - Math.random() * 40, life: 2.5 });
    }
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const em = this.embers[i];
      if (!em) continue;
      em.life -= dt;
      em.img.x += (em.vx + Math.sin(this.time.now / 200 + i) * 12) * dt;
      em.img.y += em.vy * dt;
      em.img.setAlpha(Math.max(0, em.life / 2.5));
      if (em.life <= 0) {
        em.img.destroy();
        this.embers.splice(i, 1);
      }
    }
    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.cameras.main.flash(120, 200, 200, 255, true);
      this.time.delayedCall(250, () => audio.play('thunder'));
      this.lightningTimer = 7 + Math.random() * 8;
    }
  }

  private updateHeli(): void {
    if (!this.heli || !this.rope || !this.rotor) return;
    this.rotor.setScale(px(Math.abs(Math.sin(this.time.now / 30)) * 0.9 + 0.1), px(1));
    if (this.state === 'over') return;
    const ropeBottom = floorY(ROOF) - 12;
    this.rope.setPosition(this.heli.x - 10, this.heli.y + 30);
    this.rope.setSize(3, Math.max(10, ropeBottom - (this.heli.y + 30)));
    if (this.state === 'escape' && this.pFloor === ROOF && Math.abs(this.player.x - this.rope.x) < 24 && this.heli.y > floorY(ROOF) - 200) {
      this.rescue();
    }
  }

  private readInput(): Controls {
    const k = this.keys;
    const c = this.controls;
    const justDown = (key: Phaser.Input.Keyboard.Key) => Phaser.Input.Keyboard.JustDown(key);
    const attack = c.attack || (k !== null && (justDown(k.j) || justDown(k.k) || justDown(k.x) || justDown(k.f)));
    const jump = c.jump || (k !== null && justDown(k.space));
    c.attack = false;
    c.jump = false;
    return {
      left: c.left || (k !== null && (k.left.isDown || k.a.isDown)),
      right: c.right || (k !== null && (k.right.isDown || k.d.isDown)),
      up: c.up || (k !== null && (k.up.isDown || k.w.isDown)),
      down: c.down || (k !== null && (k.down.isDown || k.s.isDown)),
      attack,
      jump,
    };
  }

  private ladderNear(index: number, x: number): boolean {
    const lx = this.layout.ladders[index];
    return lx !== undefined && Math.abs(lx - x) < 28;
  }

  private updatePlayer(dt: number): void {
    const inp = this.readInput();
    const upPressed = inp.up && !this.prevUp;
    this.prevUp = inp.up;
    const p = this.player;
    this.hurtTimer = Math.max(0, this.hurtTimer - dt * 1000);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt * 1000);
    this.comboTimer = Math.max(0, this.comboTimer - dt * 1000);
    this.poseTimer = Math.max(0, this.poseTimer - dt * 1000);
    this.landTimer = Math.max(0, this.landTimer - dt * 1000);
    if (this.queuedKick > 0) {
      this.queuedKick -= dt * 1000;
      if (this.queuedKick <= 0 && this.pState === 'air') {
        this.attackCooldown = 0;
        this.doAttack();
      }
    }

    if (this.pState === 'climb') {
      const top = floorY(this.climbLadder + 1);
      const bottom = floorY(this.climbLadder);
      if (inp.up) p.y -= 165 * dt;
      if (inp.down) p.y += 165 * dt;
      if (p.y <= top) {
        p.y = top;
        this.pFloor = this.climbLadder + 1;
        this.pState = 'walk';
        this.arriveFloor(this.pFloor);
      } else if (p.y >= bottom) {
        p.y = bottom;
        this.pFloor = this.climbLadder;
        this.pState = 'walk';
      }
    } else {
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      const speed = 150 * (1 + 0.12 * this.levels.adrenaline) * (this.poseTimer > 0 && this.pState === 'walk' ? 0.45 : 1);
      p.x += dir * speed * dt + this.pKnock * dt;
      this.pKnock *= Math.pow(0.02, dt);
      if (dir !== 0 && this.poseTimer === 0) this.facing = dir;

      const canUp = this.pState === 'walk' && this.opened[this.pFloor] === true && this.ladderNear(this.pFloor, p.x);
      const canDown = this.pState === 'walk' && this.pFloor > 0 && this.ladderNear(this.pFloor - 1, p.x);
      if (inp.jump && this.pState === 'walk') {
        this.pVy = -470 * (1 + 0.06 * this.levels.boots);
        this.pState = 'air';
        this.puff(p.x, p.y, 3);
        audio.play('jump');
      } else if (inp.up && canUp) {
        this.pState = 'climb';
        this.climbLadder = this.pFloor;
        p.x = this.layout.ladders[this.pFloor] ?? p.x;
      } else if (inp.down && canDown) {
        this.pState = 'climb';
        this.climbLadder = this.pFloor - 1;
        p.x = this.layout.ladders[this.pFloor - 1] ?? p.x;
        p.y += 4;
      } else if (upPressed && this.pState === 'walk') {
        if (this.ladderNear(this.pFloor, p.x) && !this.opened[this.pFloor] && this.pFloor < ROOF) {
          this.popText(p.x, p.y - 80, 'Kill the flyers first!', '#b6ff7a', 12);
        }
        this.pVy = -470 * (1 + 0.06 * this.levels.boots);
        this.pState = 'air';
        this.puff(p.x, p.y, 3);
        audio.play('jump');
      }
      if (this.pState === 'air') {
        this.pVy += GRAVITY * dt;
        p.y += this.pVy * dt;
        if (p.y >= floorY(this.pFloor)) {
          if (this.pFloor > 0 && this.gapAt(this.pFloor, p.x, 6)) {
            this.dropThrough();
          } else {
            p.y = floorY(this.pFloor);
            this.pState = 'walk';
            this.landTimer = 110;
            this.puff(p.x, p.y, 4);
            audio.play('land');
            if (this.falling) {
              this.falling = false;
              this.hp -= 15 * (this.twist === 'glassCannon' ? 2 : 1);
              this.cameras.main.shake(160, 0.008);
              this.popText(p.x, p.y - 70, 'OOF! -15', '#ff6a5a', 15);
            }
          }
        }
      }
      p.x = Phaser.Math.Clamp(p.x, 18, WORLD_W - 18);
      if (this.pState === 'walk' && this.pFloor > 0 && this.gapAt(this.pFloor, p.x, 6)) {
        this.dropThrough();
      }
      if (inp.attack && this.attackCooldown === 0) this.doAttack();
    }
    this.updateCrumbles(dt);

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      if (!pk || pk.floor !== this.pFloor || Math.abs(pk.sprite.x - p.x) > 20) continue;
      this.hp = Math.min(this.maxHp, this.hp + 25);
      this.popText(pk.sprite.x, pk.sprite.y - 20, '+25 HP', '#3ddc84');
      pk.sprite.destroy();
      this.pickups.splice(i, 1);
    }
  }

  private dropThrough(): void {
    if (!this.falling) {
      this.falls += 1;
      this.popText(this.player.x, this.player.y - 60, 'CRACK!', '#ff9f1a', 16);
      audio.play('crack');
    }
    this.falling = true;
    this.pFloor -= 1;
    this.pState = 'air';
    this.pVy = Math.max(this.pVy, 60);
  }

  private updateCrumbles(dt: number): void {
    const p = this.player;
    for (const t of this.crumbleTiles) {
      if (t.timer === null) {
        if (this.pState === 'walk' && this.pFloor === t.gap.floor && p.x > t.gap.x0 - 4 && p.x < t.gap.x1 + 4) {
          t.timer = 550;
          this.popText(p.x, p.y - 60, 'It cracks...', '#ffd36b', 11);
        }
        continue;
      }
      if (t.timer <= 0) continue;
      t.timer -= dt * 1000;
      t.sprite.x = t.gap.x0 + (Math.random() - 0.5) * 3;
      if (t.timer <= 0) {
        this.gaps.push(t.gap);
        this.add.rectangle(t.gap.x0, floorY(t.gap.floor), t.gap.x1 - t.gap.x0, 13, 0x07080c).setOrigin(0, 0).setDepth(-9);
        this.puff((t.gap.x0 + t.gap.x1) / 2, floorY(t.gap.floor), 4);
        audio.play('crumble');
        this.tweens.add({ targets: t.sprite, y: t.sprite.y + 80, angle: 25, alpha: 0, duration: 500 });
      }
    }
  }

  private updatePlayerPose(): void {
    const p = this.player;
    if (this.state === 'over') return;
    let pose: PoseName;
    const k = this.keys;
    const moving = this.controls.left || this.controls.right || (k !== null && (k.left.isDown || k.right.isDown || k.a.isDown || k.d.isDown));
    if (this.pState === 'climb') pose = Math.floor(p.y / 14) % 2 === 0 ? 'climb1' : 'climb2';
    else if (this.poseTimer > 0) pose = this.actionPose;
    else if (this.hurtTimer > 500) pose = 'hurt';
    else if (this.pState === 'air') pose = 'walk1';
    else if (moving) pose = Math.floor(this.time.now / 130) % 2 === 0 ? 'walk1' : 'walk2';
    else pose = 'idle';
    p.setTexture(`player_${pose}`);
    p.setFlipX(this.facing < 0);
    if (this.landTimer > 0) p.setScale(px(1.08), px(0.82));
    else if (pose === 'idle') p.setScale(px(0.95), px(0.95 + Math.sin(this.time.now / 320) * 0.018));
    else p.setScale(px(0.95));
    p.setAlpha(this.hurtTimer > 0 && Math.floor(this.time.now / 80) % 2 === 0 ? 0.45 : 1);

    const showAxe = this.levels.axe > 0 && this.pState !== 'climb';
    this.axe.setVisible(showAxe);
    if (showAxe) {
      const reach = pose === 'punch' ? 26 : 14;
      this.axe.setPosition(p.x + this.facing * reach, p.y - 38).setFlipX(this.facing < 0);
    }
  }

  private updateWeapons(dt: number): void {
    const ms = dt * 1000;
    if (this.levels.flare > 0 && this.pState !== 'climb') {
      this.flareTimer -= ms;
      if (this.flareTimer <= 0) {
        let target: Enemy | null = null;
        let best = 300;
        for (const e of this.enemies) {
          if (e.floor !== this.pFloor || e.hp <= 0) continue;
          const d = Math.abs(e.sprite.x - this.player.x);
          if (d < best) {
            best = d;
            target = e;
          }
        }
        if (target) {
          const dir = Math.sign(target.sprite.x - this.player.x) || this.facing;
          const aimY = KINDS[target.kind].flying ? target.sprite.y : this.player.y - 30;
          this.flares.push({
            sprite: this.add.image(this.player.x, aimY, 'flare').setScale(px(1)).setDepth(12).setFlipX(dir < 0),
            vx: dir * 430,
            floor: this.pFloor,
            life: 900,
            damage: 4 + 3 * this.levels.flare,
          });
          this.flareTimer = 1100 * Math.pow(0.82, this.levels.flare - 1);
        } else {
          this.flareTimer = 150;
        }
      }
    }
    for (let i = this.flares.length - 1; i >= 0; i--) {
      const s = this.flares[i];
      if (!s) continue;
      s.sprite.x += s.vx * dt;
      s.life -= ms;
      const victim = this.enemies.find((e) => {
        if (e.floor !== s.floor || e.state === 'dead') return false;
        const k = KINDS[e.kind];
        const midY = k.flying ? e.sprite.y : e.sprite.y - 24 * k.scale;
        return Math.abs(e.sprite.x - s.sprite.x) < 14 * k.scale + 4 && Math.abs(midY - s.sprite.y) < 40 * k.scale;
      });
      if (victim) {
        victim.hp -= s.damage;
        victim.sprite.x += Math.sign(s.vx) * 6;
        this.popText(victim.sprite.x, victim.sprite.y - 50, `${s.damage}`, '#ffd36b', 11);
      }
      if (victim || s.life <= 0) {
        s.sprite.destroy();
        this.flares.splice(i, 1);
      }
    }

    if (this.levels.stomp > 0 && this.pState === 'walk') {
      this.stompTimer -= ms;
      if (this.stompTimer <= 0) {
        this.stompTimer = 5000 - 600 * this.levels.stomp;
        const radius = 80 + 15 * this.levels.stomp;
        this.ring(this.player.x, this.player.y, radius, 0x7fd6ff);
        this.popText(this.player.x, this.player.y - 70, 'STOMP', '#7fd6ff', 12);
        for (const e of this.enemies) {
          if (e.floor !== this.pFloor || e.state === 'dead' || KINDS[e.kind].flying) continue;
          const dx = e.sprite.x - this.player.x;
          if (Math.abs(dx) < radius) this.hitEnemy(e, 10 + 6 * this.levels.stomp, Math.sign(dx || 1) * 260, -320);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const ms = dt * 1000;
    const p = this.player;
    const playing = this.state === 'play' || this.state === 'escape';
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e) continue;
      const k = KINDS[e.kind];
      const s = e.sprite;
      const ground = this.groundY(e);
      const hoverY = floorY(e.floor) - HOVER;

      // killed by flares while standing: launch a small hop so it dies with a flop
      if (e.hp <= 0 && e.state !== 'air' && e.state !== 'dead') this.hitEnemy(e, 0, 0, -240);

      if (e.state === 'air') {
        s.x += e.vx * dt;
        e.vy += GRAVITY * dt;
        s.y += e.vy * dt;
        s.angle += e.av * dt;
        if (s.x < 16 || s.x > WORLD_W - 16) {
          s.x = Phaser.Math.Clamp(s.x, 16, WORLD_W - 16);
          if (Math.abs(e.vx) > 250) {
            this.cameras.main.shake(70, 0.004);
            this.popText(s.x, s.y - 40, 'SLAM', '#ffffff', 12);
          }
          e.vx *= -0.45;
        }
        if (e.bowling && Math.abs(e.vx) > 220) {
          for (const o of this.enemies) {
            if (o === e || o.floor !== e.floor || o.state === 'air' || o.state === 'dead' || KINDS[o.kind].flying) continue;
            if (Math.abs(o.sprite.x - s.x) < 24) {
              this.hitEnemy(o, 10, e.vx * 0.75, -260);
              e.vx *= 0.5;
              e.bowling = false;
              this.popText(o.sprite.x, o.sprite.y - 80, 'STRIKE!', '#ff9f1a', 13);
              break;
            }
          }
        }
        if (s.y >= ground && e.vy > 0 && !k.flying && e.floor > 0 && this.gapAt(e.floor, s.x, 2)) {
          e.floor -= 1;
          if (e.hp > 0) {
            e.hp = 0;
            this.hitEnemy(e, 0, e.vx, e.vy);
            this.popText(s.x, s.y - 50, 'INTO THE PIT!', '#ff9f1a', 14);
            this.checkLadder(e.floor + 1);
          }
          continue;
        }
        if (s.y >= ground && e.vy > 0) {
          s.y = ground;
          if (e.vy > 380) {
            this.puff(s.x, ground, 3);
            e.vy = -e.vy * 0.3;
            e.vx *= 0.6;
            e.av *= 0.6;
          } else {
            e.vy = 0;
            e.vx = 0;
            s.angle = s.angle % 360 > 0 ? 90 : -90;
            if (e.hp <= 0) {
              e.state = 'dead';
              e.timer = 2200;
              this.checkLadder(e.floor);
            } else {
              e.state = 'down';
              e.timer = k.flying ? 900 : 420;
            }
          }
        }
        continue;
      }

      if (e.state === 'dead') {
        e.timer -= ms;
        if (e.timer < 500) s.setAlpha(Math.max(0, e.timer / 500));
        if (e.timer <= 0) {
          s.destroy();
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.state === 'down') {
        e.timer -= ms;
        if (e.timer <= 0) {
          s.angle = 0;
          this.pose(e, 'idle');
          e.state = 'recover';
          e.timer = 250;
        }
        continue;
      }

      const active = playing && this.pFloor === e.floor && this.pState !== 'climb';
      const dx = p.x - s.x;

      // flyers drift back up to hover height whenever they're not diving
      if (k.flying && e.state !== 'punch') {
        const bob = Math.sin((this.time.now + i * 400) / 300) * 4;
        s.y += Phaser.Math.Clamp(hoverY + bob - s.y, -140 * dt, 140 * dt);
        if (e.state !== 'windup') this.pose(e, Math.floor((this.time.now + i * 90) / 120) % 2 === 0 ? 'walk1' : 'walk2');
      }

      if (e.state === 'idle') {
        if (!k.flying) {
          this.pose(e, 'idle');
          s.y = ground;
        }
        if (active) e.state = 'chase';
        continue;
      }
      if (!k.flying) s.y = ground;

      if (e.state === 'recover') {
        e.timer -= ms;
        if (e.timer <= 0) e.state = active ? 'chase' : 'idle';
        continue;
      }

      if (e.state === 'chase') {
        if (!active) {
          e.state = 'idle';
          continue;
        }
        e.facing = Math.sign(dx) || e.facing;
        s.setFlipX(e.facing < 0);
        if (Math.abs(dx) > k.reach) {
          let step = e.facing * k.speed * (e.enraged ? 1.35 : 1) * dt;
          for (const o of this.enemies) {
            if (o !== e && o.floor === e.floor && o.state !== 'dead' && KINDS[o.kind].flying === k.flying && Math.abs(o.sprite.x - s.x) < 20 && Math.sign(o.sprite.x - s.x) === e.facing) {
              step *= 0.3;
            }
          }
          if (!k.flying && this.gapAt(e.floor, s.x + step * 4, -6)) step = 0;
          s.x += step;
          if (!k.flying) this.pose(e, Math.floor((this.time.now + i * 70) / 160) % 2 === 0 ? 'walk1' : 'walk2');
        } else {
          e.state = 'windup';
          e.timer = k.windup * (e.enraged ? 0.7 : 1);
          if (k.flying) audio.play('screech');
          this.pose(e, 'windup');
          if (e.kind === 'boss' && e.attacks % this.slamEvery(e) === this.slamEvery(e) - 1) this.popText(s.x, s.y - 130, 'JUMP!', '#ff5a3c', 16);
        }
        continue;
      }

      if (e.state === 'windup') {
        e.timer -= ms;
        s.setFlipX(e.facing < 0);
        if (e.timer <= 0) {
          e.state = 'punch';
          e.struck = false;
          e.timer = k.flying ? 420 : 170;
          this.pose(e, 'punch');
          e.attacks += 1;
          if (e.kind === 'boss' && e.attacks % this.slamEvery(e) === 0) {
            this.ring(s.x, floorY(e.floor), 200, 0xff5a3c);
            audio.play('slam');
            for (const off of [-120, -60, 0, 60, 120]) this.puff(s.x + off, floorY(e.floor), 2);
            this.cameras.main.shake(200, 0.01);
            if (active && this.pState === 'walk' && Math.abs(dx) < 200) this.hurtPlayer(k.damage * 1.2, e.facing);
            e.struck = true;
          } else if (!k.flying && active && Math.abs(dx) <= k.reach + 10 && Math.sign(dx) === e.facing && Math.abs(p.y - s.y) < 60) {
            this.hurtPlayer(k.damage, e.facing);
            e.struck = true;
          }
        }
        continue;
      }

      if (e.state === 'punch') {
        e.timer -= ms;
        if (k.flying) {
          // dive at the player's head
          s.x += Phaser.Math.Clamp(p.x - s.x, -260 * dt, 260 * dt);
          s.y += Phaser.Math.Clamp(this.playerMidY() - s.y, -320 * dt, 320 * dt);
          if (!e.struck && active && Math.abs(p.x - s.x) < 24 && Math.abs(this.playerMidY() - s.y) < 26) {
            this.hurtPlayer(k.damage, e.facing);
            e.struck = true;
          }
        }
        if (e.timer <= 0) {
          e.state = 'recover';
          e.timer = e.kind === 'boss' ? 300 : k.flying ? 700 : 450;
          if (!k.flying) this.pose(e, 'idle');
        }
      }
    }
  }

  private publishHud(dt = 0): void {
    this.tipTimer = Math.max(0, this.tipTimer - dt);
    const boss = this.pFloor === ROOF ? this.enemies.find((e) => e.kind === 'boss') : undefined;
    const hud: HudState = {
      hp: Math.max(0, this.hp),
      maxHp: this.maxHp,
      floor: this.pFloor + 1,
      floors: FLOORS,
      time: this.elapsed,
      score: this.score,
      gems: this.gems,
      waterGap: this.floodY - this.player.y,
      bossHp: boss ? Math.max(0, boss.hp) : 0,
      bossMax: boss ? boss.maxHp : 0,
      tip: this.tipTimer > 0 ? this.tip : '',
      twist: this.twist,
    };
    this.registry.set('hud', hud);
  }
}
