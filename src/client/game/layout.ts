import type { Scene } from 'phaser';
import { makeRng } from './rng';
import { TEX } from './view';
import type { CreatureKind } from './textures';
import type { TwistId } from '../../shared/daily';

export const WORLD_W = 520;
export const FLOOR_H = 140;
export const FLOORS = 10; // floors 0..8 are interiors, floor 9 is the rooftop helipad
export const MINI_BOSS_FLOOR = 4;
export const ROOF = FLOORS - 1;
const TOP = 230;
const BOTTOM = 230; // deep street under the building keeps level 1 above the thumb controls
export const WORLD_H = TOP + FLOORS * FLOOR_H + BOTTOM;

// y of the walkable surface of floor i (0 = ground floor).
export const floorY = (i: number): number => WORLD_H - BOTTOM - i * FLOOR_H;

export type Gap = { floor: number; x0: number; x1: number };

export type Layout = {
  startX: number;
  ladders: number[]; // ladders[i] = x of the ladder from floor i to floor i+1
  enemies: { floor: number; x: number; kind: CreatureKind; elite?: boolean }[];
  cracks: Gap[]; // open holes in a floor: walk onto one and you drop a level
  crumbles: Gap[]; // intact-looking tiles that give way shortly after you stand on them
  decor: { floor: number; x: number; type: 'desk' | 'cabinet' | 'plant' | 'debris' }[];
  lamps: { floor: number; x: number; broken: boolean }[];
  holes: { floor: number; side: -1 | 1; size: number }[];
};

export const makeLayout = (seed: number, twist: TwistId): Layout => {
  const rng = makeRng(seed);
  const between = (a: number, b: number) => a + rng() * (b - a);
  let right = rng() < 0.5;
  const ladders: number[] = [];
  for (let i = 0; i < ROOF; i++) {
    ladders.push(right ? between(WORLD_W * 0.66, WORLD_W - 46) : between(46, WORLD_W * 0.34));
    right = !right;
  }
  const firstLadder = ladders[0] ?? WORLD_W / 2;
  const startX = firstLadder > WORLD_W / 2 ? 50 : WORLD_W - 50;

  // cracks and crumbling tiles, kept clear of both ladders that touch the floor
  const cracks: Gap[] = [];
  const crumbles: Gap[] = [];
  const blocked = (f: number, x0: number, x1: number): boolean => {
    const keep = [ladders[f], ladders[f - 1]].filter((v): v is number => v !== undefined);
    if (keep.some((lx) => x1 > lx - 42 && x0 < lx + 42)) return true;
    return [...cracks, ...crumbles].some((g) => g.floor === f && x1 > g.x0 - 24 && x0 < g.x1 + 24);
  };
  const place = (f: number, width: number, into: Gap[]): void => {
    for (let tries = 0; tries < 24; tries++) {
      const x0 = between(40, WORLD_W - 40 - width);
      if (!blocked(f, x0, x0 + width)) {
        into.push({ floor: f, x0, x1: x0 + width });
        return;
      }
    }
  };
  for (let f = 1; f < ROOF; f++) {
    const crackCount = f < 4 ? 1 : 2;
    for (let n = 0; n < crackCount; n++) place(f, between(34, 48), cracks);
    const crumbleCount = (f < 2 ? 0 : f < 5 ? 1 : 2) + (twist === 'crumble' ? 2 : 0);
    for (let n = 0; n < crumbleCount; n++) place(f, 44, crumbles);
  }
  const safeX = (f: number, x: number): number => {
    const gap = [...cracks, ...crumbles].find((g) => g.floor === f && x > g.x0 - 16 && x < g.x1 + 16);
    if (!gap) return x;
    return gap.x0 > 80 ? gap.x0 - 30 : gap.x1 + 30;
  };

  const enemies: Layout['enemies'] = [];
  for (let f = 0; f < ROOF; f++) {
    const ladder = ladders[f] ?? WORLD_W / 2;
    // flyers guard the ladder: they must die before it opens
    const baseFlyers = f < 2 ? 1 : f < 6 ? 2 : 3;
    const flyers = Math.min(5, twist === 'swarm' ? baseFlyers * 2 : baseFlyers);
    for (let n = 0; n < flyers; n++) {
      enemies.push({ floor: f, x: Math.min(WORLD_W - 40, Math.max(40, ladder + between(-70, 70))), kind: 'flyer' });
    }
    const ground = Math.min(1 + Math.floor(f * 0.7), 6);
    for (let n = 0; n < ground; n++) {
      let x = between(60, WORLD_W - 60);
      if (f === 0 && Math.abs(x - startX) < 140) x = WORLD_W - startX;
      const kind: CreatureKind = f >= 2 && rng() < 0.35 ? 'brute' : 'crawler';
      enemies.push({ floor: f, x: safeX(f, x), kind });
    }
    if (f === MINI_BOSS_FLOOR) enemies.push({ floor: f, x: safeX(f, WORLD_W - ladder), kind: 'brute', elite: true });
  }
  const roofLadder = ladders[ROOF - 1] ?? WORLD_W / 2;
  const bossX = roofLadder > WORLD_W / 2 ? WORLD_W * 0.3 : WORLD_W * 0.7;
  enemies.push({ floor: ROOF, x: bossX, kind: 'boss' });
  enemies.push({ floor: ROOF, x: WORLD_W / 2, kind: 'flyer' });

  const decor: Layout['decor'] = [];
  const types: Layout['decor'][number]['type'][] = ['desk', 'cabinet', 'plant', 'debris', 'debris'];
  const lamps: Layout['lamps'] = [];
  const holes: Layout['holes'] = [];
  for (let f = 0; f < ROOF; f++) {
    for (let n = 0; n < 4; n++) {
      decor.push({ floor: f, x: between(30, WORLD_W - 30), type: types[Math.floor(rng() * types.length)] ?? 'debris' });
    }
    for (let lx = 70; lx < WORLD_W; lx += 130) lamps.push({ floor: f, x: lx, broken: rng() < 0.3 });
    if (rng() < 0.7) holes.push({ floor: f, side: rng() < 0.5 ? -1 : 1, size: between(40, 70) });
  }
  return { startX, ladders, enemies, cracks, crumbles, decor, lamps, holes };
};

const drawLadder = (c: CanvasRenderingContext2D, x: number, yTop: number, yBottom: number): void => {
  c.fillStyle = '#9a7a4a';
  c.fillRect(x - 13, yTop - 6, 4, yBottom - yTop + 6);
  c.fillRect(x + 9, yTop - 6, 4, yBottom - yTop + 6);
  for (let y = yBottom - 10; y > yTop - 4; y -= 13) c.fillRect(x - 11, y, 22, 3);
};

const crack = (c: CanvasRenderingContext2D, rng: () => number, x: number, y: number, len: number): void => {
  c.strokeStyle = 'rgba(8, 10, 16, 0.85)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x, y);
  let cx = x;
  let cy = y;
  for (let i = 0; i < 6; i++) {
    cx += (rng() - 0.5) * 24;
    cy += len / 6;
    c.lineTo(cx, cy);
    if (rng() < 0.35) {
      c.moveTo(cx, cy);
      c.lineTo(cx + (rng() - 0.5) * 20, cy + 8);
      c.moveTo(cx, cy);
    }
  }
  c.stroke();
};

const skyGradient = (c: CanvasRenderingContext2D, y0: number, y1: number): CanvasGradient => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#1a0c1c');
  g.addColorStop(1, '#4a1a22');
  return g;
};

// A hole punched through a floor slab, with glowing edges so it reads as danger.
export const drawCrack = (c: CanvasRenderingContext2D, rng: () => number, g: Gap): void => {
  const y = floorY(g.floor);
  c.fillStyle = '#07080c';
  c.beginPath();
  c.moveTo(g.x0, y - 1);
  for (let x = g.x0; x <= g.x1; x += 6) c.lineTo(x, y + (rng() < 0.5 ? 0 : 3));
  c.lineTo(g.x1, y + 13);
  for (let x = g.x1; x >= g.x0; x -= 6) c.lineTo(x, y + 13 - (rng() < 0.5 ? 0 : 3));
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(255, 120, 50, 0.85)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(g.x0, y - 2);
  c.lineTo(g.x0 + 4, y + 12);
  c.moveTo(g.x1, y - 2);
  c.lineTo(g.x1 - 4, y + 12);
  c.stroke();
  c.strokeStyle = '#7a5a3a';
  c.lineWidth = 1.5;
  for (let k = 0; k < 3; k++) {
    const rx = g.x0 + 6 + rng() * (g.x1 - g.x0 - 12);
    c.beginPath();
    c.moveTo(rx, y + 12);
    c.lineTo(rx + (rng() - 0.5) * 8, y + 22 + rng() * 8);
    c.stroke();
  }
  // rubble that fell through onto the floor below
  c.fillStyle = '#5b6070';
  const by = floorY(g.floor - 1);
  for (let k = 0; k < 4; k++) c.fillRect(g.x0 + rng() * (g.x1 - g.x0), by - 3 - rng() * 4, 5, 4);
};

// Distant burning city, moon and smoke, visible above the roof.
const drawSkyline = (c: CanvasRenderingContext2D, rng: () => number): void => {
  const base = floorY(ROOF);
  const moon = c.createRadialGradient(WORLD_W * 0.78, 70, 4, WORLD_W * 0.78, 70, 70);
  moon.addColorStop(0, 'rgba(255, 220, 200, 0.95)');
  moon.addColorStop(0.35, 'rgba(255, 170, 150, 0.35)');
  moon.addColorStop(1, 'rgba(255, 170, 150, 0)');
  c.fillStyle = moon;
  c.fillRect(WORLD_W * 0.78 - 70, 0, 140, 140);
  c.fillStyle = '#ffe2d0';
  c.beginPath();
  c.arc(WORLD_W * 0.78, 70, 20, 0, Math.PI * 2);
  c.fill();
  for (let layer = 0; layer < 2; layer++) {
    c.fillStyle = layer === 0 ? '#2a1222' : '#170a14';
    let x = -10;
    while (x < WORLD_W) {
      const w = 26 + rng() * 40;
      const h = (layer === 0 ? 70 : 40) + rng() * (layer === 0 ? 90 : 60);
      c.fillRect(x, base - h, w, h);
      if (layer === 1) {
        c.fillStyle = 'rgba(255, 170, 80, 0.5)';
        for (let wy = base - h + 8; wy < base - 6; wy += 12) {
          for (let wx = x + 5; wx < x + w - 5; wx += 9) if (rng() < 0.18) c.fillRect(wx, wy, 3, 4);
        }
        if (rng() < 0.3) {
          const g = c.createRadialGradient(x + w / 2, base - h, 2, x + w / 2, base - h, 40);
          g.addColorStop(0, 'rgba(255, 120, 40, 0.6)');
          g.addColorStop(1, 'rgba(255, 120, 40, 0)');
          c.fillStyle = g;
          c.fillRect(x + w / 2 - 40, base - h - 40, 80, 80);
          c.fillStyle = 'rgba(60, 50, 60, 0.35)';
          for (let k = 0; k < 4; k++) {
            c.beginPath();
            c.arc(x + w / 2 + k * 6, base - h - 20 - k * 22, 10 + k * 5, 0, Math.PI * 2);
            c.fill();
          }
        }
        c.fillStyle = '#170a14';
      }
      x += w + 2;
    }
  }
};

const drawDecor = (c: CanvasRenderingContext2D, d: Layout['decor'][number]): void => {
  const y = floorY(d.floor);
  if (d.type === 'desk') {
    // knocked over desk
    c.save();
    c.translate(d.x, y);
    c.rotate(-0.25);
    c.fillStyle = '#4b5266';
    c.fillRect(-26, -26, 52, 5);
    c.fillRect(-23, -21, 3, 21);
    c.fillRect(20, -21, 3, 21);
    c.restore();
  } else if (d.type === 'cabinet') {
    c.fillStyle = '#4a5063';
    c.fillRect(d.x - 12, y - 46, 24, 46);
    c.fillStyle = '#2d3240';
    c.fillRect(d.x - 9, y - 40, 18, 2);
    c.fillRect(d.x - 9, y - 26, 18, 2);
  } else if (d.type === 'plant') {
    c.fillStyle = '#5a3d26';
    c.fillRect(d.x - 7, y - 14, 14, 14);
    c.fillStyle = '#2f6b3b';
    c.beginPath();
    c.arc(d.x, y - 22, 10, 0, Math.PI * 2);
    c.fill();
  } else {
    c.fillStyle = '#5b6070';
    c.beginPath();
    c.moveTo(d.x - 22, y);
    c.lineTo(d.x - 12, y - 10);
    c.lineTo(d.x - 2, y - 6);
    c.lineTo(d.x + 8, y - 16);
    c.lineTo(d.x + 20, y);
    c.closePath();
    c.fill();
    c.strokeStyle = '#8a6a4a';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(d.x - 6, y - 8);
    c.lineTo(d.x + 14, y - 24);
    c.stroke();
  }
};

export const buildBuilding = (scene: Scene, layout: Layout, seed: number, key: string): void => {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, WORLD_W * TEX, WORLD_H * TEX);
  if (!tex) return;
  const c = tex.getContext();
  c.scale(TEX, TEX);
  const rng = makeRng(seed ^ 0x51ed);

  c.fillStyle = skyGradient(c, 0, WORLD_H);
  c.fillRect(0, 0, WORLD_W, WORLD_H);
  drawSkyline(c, rng);

  for (let f = 0; f < ROOF; f++) {
    const y = floorY(f);
    const ceil = y - FLOOR_H + 12;
    c.fillStyle = f % 2 === 0 ? '#262a36' : '#2a2f3c';
    c.fillRect(0, ceil, WORLD_W, FLOOR_H - 12);
    // windows, most of them dark or smashed
    for (let wx = 40; wx < WORLD_W - 40; wx += 90) {
      const burning = rng() < 0.18;
      c.fillStyle = burning ? 'rgba(255, 110, 40, 0.35)' : 'rgba(20, 24, 32, 0.6)';
      c.fillRect(wx, ceil + 18, 46, 40);
      if (burning) {
        const g = c.createRadialGradient(wx + 23, ceil + 50, 2, wx + 23, ceil + 50, 50);
        g.addColorStop(0, 'rgba(255, 140, 50, 0.35)');
        g.addColorStop(1, 'rgba(255, 140, 50, 0)');
        c.fillStyle = g;
        c.fillRect(wx - 30, ceil, 106, 90);
      } else {
        // smashed glass shards
        c.strokeStyle = 'rgba(160, 190, 220, 0.25)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(wx + 8, ceil + 18);
        c.lineTo(wx + 20, ceil + 40);
        c.lineTo(wx + 36, ceil + 22);
        c.stroke();
      }
    }
    for (let k = 0; k < 3; k++) crack(c, rng, 30 + rng() * (WORLD_W - 60), ceil + 4, 50 + rng() * 40);
    // claw marks
    const clawX = 40 + rng() * (WORLD_W - 80);
    c.strokeStyle = 'rgba(10, 8, 14, 0.8)';
    c.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      c.moveTo(clawX + k * 8, ceil + 50);
      c.lineTo(clawX + k * 8 + 14, ceil + 86);
      c.stroke();
    }
    // goo splat
    c.fillStyle = 'rgba(120, 220, 60, 0.35)';
    c.beginPath();
    c.ellipse(40 + rng() * (WORLD_W - 80), ceil + 30 + rng() * 50, 14, 9, rng(), 0, Math.PI * 2);
    c.fill();
  }

  // blasted holes in the outer walls show the burning sky
  for (const h of layout.holes) {
    const y = floorY(h.floor);
    const cx = h.side < 0 ? 0 : WORLD_W;
    const cy = y - FLOOR_H / 2;
    c.fillStyle = skyGradient(c, cy - h.size, cy + h.size);
    c.beginPath();
    for (let a = 0; a <= Math.PI * 2; a += Math.PI / 7) {
      const r = h.size * (0.7 + rng() * 0.45);
      c.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.75);
    }
    c.closePath();
    c.fill();
    const fire = c.createRadialGradient(cx, cy, 2, cx, cy, h.size * 1.1);
    fire.addColorStop(0, 'rgba(255, 150, 60, 0.55)');
    fire.addColorStop(0.6, 'rgba(255, 90, 30, 0.18)');
    fire.addColorStop(1, 'rgba(255, 90, 30, 0)');
    c.fillStyle = fire;
    c.fillRect(cx - h.size * 1.2, cy - h.size * 1.2, h.size * 2.4, h.size * 2.4);
    c.strokeStyle = '#6b5a4a';
    c.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      c.moveTo(cx, cy - 20 + k * 18);
      c.lineTo(cx - h.side * (h.size * 0.6 + rng() * 10), cy - 26 + k * 20);
      c.stroke();
    }
  }

  // lamps: some still lit, some hanging broken
  for (const l of layout.lamps) {
    const y = floorY(l.floor);
    const ceil = y - FLOOR_H + 12;
    c.fillStyle = '#5a6074';
    if (l.broken) {
      c.save();
      c.translate(l.x, ceil);
      c.rotate(0.6);
      c.fillRect(-1, 0, 2, 22);
      c.fillRect(-9, 22, 18, 5);
      c.restore();
      continue;
    }
    c.fillRect(l.x - 1, ceil, 2, 14);
    c.fillRect(l.x - 9, ceil + 14, 18, 5);
    const g = c.createLinearGradient(0, ceil + 18, 0, y);
    g.addColorStop(0, 'rgba(255, 226, 170, 0.16)');
    g.addColorStop(1, 'rgba(255, 226, 170, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(l.x - 8, ceil + 19);
    c.lineTo(l.x + 8, ceil + 19);
    c.lineTo(l.x + 46, y);
    c.lineTo(l.x - 46, y);
    c.closePath();
    c.fill();
  }

  for (const d of layout.decor) drawDecor(c, d);

  // slabs with chunks bitten out of the edges
  for (let f = 0; f <= ROOF; f++) {
    const y = floorY(f);
    c.fillStyle = '#4a5063';
    c.fillRect(0, y, WORLD_W, 12);
    c.fillStyle = '#1a1d26';
    for (let k = 0; k < 3; k++) {
      const nx = 20 + rng() * (WORLD_W - 40);
      c.beginPath();
      c.moveTo(nx - 10, y + 12);
      c.lineTo(nx - 3, y + 5);
      c.lineTo(nx + 6, y + 8);
      c.lineTo(nx + 12, y + 12);
      c.closePath();
      c.fill();
    }
    if (f < ROOF) {
      c.fillStyle = '#8a93a8';
      c.font = '800 12px Montserrat, Arial';
      c.textAlign = 'left';
      c.fillText(`LEVEL ${f + 1}`, 14, y - FLOOR_H + 28);
    }
  }

  // street and outer walls
  c.fillStyle = '#121620';
  c.fillRect(0, floorY(0) + 12, WORLD_W, BOTTOM);
  c.fillStyle = '#353b4d';
  c.fillRect(0, floorY(ROOF), 8, floorY(0) - floorY(ROOF) + 12);
  c.fillRect(WORLD_W - 8, floorY(ROOF), 8, floorY(0) - floorY(ROOF) + 12);

  // rooftop: railings, antenna, helipad
  const ry = floorY(ROOF);
  c.fillStyle = '#4a5063';
  for (let x = 12; x < WORLD_W - 8; x += 22) c.fillRect(x, ry - 22, 3, 22);
  c.fillRect(8, ry - 24, WORLD_W - 16, 3);
  c.fillStyle = '#6b7186';
  c.fillRect(WORLD_W - 60, ry - 90, 4, 90);
  c.fillStyle = '#ff3b3b';
  c.fillRect(WORLD_W - 62, ry - 94, 8, 6);
  c.fillStyle = '#3d4354';
  c.fillRect(WORLD_W / 2 - 90, ry - 8, 180, 8);
  c.fillStyle = '#ffd400';
  for (let x = WORLD_W / 2 - 86; x < WORLD_W / 2 + 86; x += 20) c.fillRect(x, ry - 6, 10, 3);
  c.fillStyle = '#ffd400';
  c.font = '900 22px Montserrat, Arial';
  c.textAlign = 'center';
  c.fillText('H', WORLD_W / 2, ry - 14);
  c.fillStyle = '#ff9f1a';
  c.font = '800 13px Montserrat, Arial';
  c.fillText('HELIPAD', WORLD_W / 2, ry - 40);

  layout.ladders.forEach((x, i) => drawLadder(c, x, floorY(i + 1), floorY(i)));
  for (const g of layout.cracks) drawCrack(c, rng, g);
  tex.refresh();
};
