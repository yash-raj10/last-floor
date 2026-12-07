import type { Scene } from 'phaser';
import { TEX } from './view';

type P = [number, number];
type Pose = { lean: number; eL: P; hL: P; eR: P; hR: P; kL: P; fL: P; kR: P; fR: P };

// All poses face right. Canvas is 56x66, feet rest at y=62.
export const POSES = {
  idle: { lean: 0, eL: [22, 31], hL: [20, 41], eR: [34, 31], hR: [36, 41], kL: [24, 51], fL: [21, 62], kR: [32, 51], fR: [35, 62] },
  walk1: { lean: 1, eL: [24, 32], hL: [31, 39], eR: [32, 32], hR: [25, 40], kL: [31, 51], fL: [37, 61], kR: [25, 52], fR: [18, 62] },
  walk2: { lean: 1, eL: [32, 32], hL: [25, 40], eR: [24, 32], hR: [31, 39], kL: [25, 52], fL: [18, 62], kR: [31, 51], fR: [37, 61] },
  punch: { lean: 2, eL: [31, 27], hL: [36, 31], eR: [41, 24], hR: [53, 23], kL: [22, 51], fL: [15, 62], kR: [34, 51], fR: [39, 62] },
  kick: { lean: -2, eL: [20, 27], hL: [11, 23], eR: [35, 27], hR: [42, 21], kL: [25, 51], fL: [22, 62], kR: [40, 42], fR: [54, 39] },
  windup: { lean: -3, eL: [21, 28], hL: [12, 25], eR: [33, 30], hR: [38, 37], kL: [22, 51], fL: [17, 62], kR: [33, 51], fR: [38, 62] },
  hurt: { lean: -2, eL: [18, 24], hL: [11, 12], eR: [38, 24], hR: [45, 12], kL: [22, 50], fL: [13, 58], kR: [34, 50], fR: [43, 58] },
  climb1: { lean: 0, eL: [20, 20], hL: [20, 6], eR: [36, 27], hR: [36, 16], kL: [22, 48], fL: [22, 60], kR: [34, 44], fR: [34, 54] },
  climb2: { lean: 0, eL: [20, 27], hL: [20, 16], eR: [36, 20], hR: [36, 6], kL: [22, 44], fL: [22, 54], kR: [34, 48], fR: [34, 60] },
} satisfies Record<string, Pose>;

export type PoseName = keyof typeof POSES;
export const POSE_NAMES: PoseName[] = ['idle', 'walk1', 'walk2', 'punch', 'kick', 'windup', 'hurt', 'climb1', 'climb2'];

type HatStyle = 'none' | 'cap' | 'helmet' | 'crown';
type Look = { color: string; width: number; glow: string | null; tie: string | null; hat: string | null; scarf?: string; gear?: string; cap?: HatStyle; capColor?: string };

export const LOOKS: Record<'player', Look> = {
  player: { color: '#5fd8ff', width: 5, glow: '#5fd8ff', tie: null, hat: null, scarf: '#ff4a4a', gear: '#1d3b57' },
};

const drawStick = (c: CanvasRenderingContext2D, pose: Pose, look: Look): void => {
  const sx = 28 + pose.lean;
  const shoulder: P = [sx, 26];
  const hip: P = [28, 41];
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = look.color;
  c.fillStyle = look.color;
  c.lineWidth = look.width;
  if (look.glow) {
    c.shadowColor = look.glow;
    c.shadowBlur = 8;
  }
  const line = (pts: P[]) => {
    const [first, ...rest] = pts;
    if (!first) return;
    c.beginPath();
    c.moveTo(first[0], first[1]);
    for (const p of rest) c.lineTo(p[0], p[1]);
    c.stroke();
  };
  if (look.scarf) {
    // scarf tails stream out behind the neck
    c.save();
    c.shadowBlur = 0;
    c.strokeStyle = look.scarf;
    c.lineWidth = 4;
    const flutter = pose.lean * 2;
    c.beginPath();
    c.moveTo(sx - 1, 21);
    c.quadraticCurveTo(sx - 9, 19 - flutter, sx - 18, 23 - flutter);
    c.moveTo(sx - 1, 22);
    c.quadraticCurveTo(sx - 8, 26, sx - 15, 30 - flutter);
    c.stroke();
    c.restore();
  }
  line([[sx, 21], hip]);
  line([shoulder, pose.eL, pose.hL]);
  line([shoulder, pose.eR, pose.hR]);
  line([hip, pose.kL, pose.fL]);
  line([hip, pose.kR, pose.fR]);
  c.beginPath();
  c.arc(sx + pose.lean * 0.5, 13, 8, 0, Math.PI * 2);
  c.fill();
  c.shadowBlur = 0;
  if (look.gear) {
    const hx = sx + pose.lean * 0.5;
    c.fillStyle = look.scarf ?? '#ff4a4a';
    c.fillRect(hx - 8, 9, 16, 3); // headband
    c.fillStyle = look.gear;
    c.fillRect(hx + 2, 12, 2, 3); // eyes
    c.fillRect(hx + 6, 12, 2, 3);
    c.fillStyle = '#e8f6ff';
    for (const h of [pose.hL, pose.hR]) {
      c.beginPath();
      c.arc(h[0], h[1], 3, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = look.gear;
    for (const f of [pose.fL, pose.fR]) c.fillRect(f[0] - 3, f[1] - 2, 8, 4);
  }
  if (look.cap && look.cap !== 'none') {
    const hx = sx + pose.lean * 0.5;
    c.fillStyle = look.capColor ?? '#ff7a1a';
    if (look.cap === 'cap') {
      c.beginPath();
      c.arc(hx, 10, 8.5, Math.PI, 0);
      c.fill();
      c.fillRect(hx, 8, 13, 3);
    } else if (look.cap === 'helmet') {
      c.beginPath();
      c.arc(hx, 10, 10, Math.PI, 0);
      c.fill();
      c.fillRect(hx - 12, 9, 24, 3);
    } else {
      c.beginPath();
      c.moveTo(hx - 8, 7);
      c.lineTo(hx - 8, -1);
      c.lineTo(hx - 4, 3);
      c.lineTo(hx, -3);
      c.lineTo(hx + 4, 3);
      c.lineTo(hx + 8, -1);
      c.lineTo(hx + 8, 7);
      c.closePath();
      c.fill();
    }
  }
  if (look.tie) {
    c.beginPath();
    c.moveTo(sx, 24);
    c.lineTo(sx + 3, 29);
    c.lineTo(sx, 37);
    c.lineTo(sx - 3, 29);
    c.closePath();
    c.fill();
  }
  if (look.hat) {
    c.fillStyle = look.hat;
    c.fillRect(sx - 9, 4, 18, 3);
    c.fillRect(sx - 6, -2, 12, 7);
  }
};

const canvasTexture = (scene: Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): void => {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w * TEX, h * TEX);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.scale(TEX, TEX);
  draw(ctx);
  tex.refresh();
};

export const STICK_ORIGIN_Y = 62 / 66;

// ---------- creatures ----------

export type CreatureKind = 'crawler' | 'brute' | 'flyer' | 'boss';
export type CreaturePose = 'idle' | 'walk1' | 'walk2' | 'windup' | 'punch' | 'hurt';
export const CREATURE_POSES: CreaturePose[] = ['idle', 'walk1', 'walk2', 'windup', 'punch', 'hurt'];
export const CREATURE_KINDS: CreatureKind[] = ['crawler', 'brute', 'flyer', 'boss'];

export const CREATURE_SIZE: Record<CreatureKind, { w: number; h: number; originY: number }> = {
  crawler: { w: 64, h: 44, originY: 42 / 44 },
  brute: { w: 76, h: 80, originY: 78 / 80 },
  flyer: { w: 64, h: 54, originY: 0.5 },
  boss: { w: 124, h: 120, originY: 117 / 120 },
};

const glowEye = (c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void => {
  c.save();
  c.shadowColor = color;
  c.shadowBlur = 8;
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.restore();
};

const limb = (c: CanvasRenderingContext2D, pts: P[], width: number, color: string): void => {
  const [first, ...rest] = pts;
  if (!first) return;
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(first[0], first[1]);
  for (const p of rest) c.lineTo(p[0], p[1]);
  c.stroke();
};

const drawCrawler = (c: CanvasRenderingContext2D, pose: CreaturePose): void => {
  const body = '#6b2fa0';
  const lunge = pose === 'windup' ? -6 : pose === 'punch' ? 8 : 0;
  const phase = pose === 'walk1' ? 1 : pose === 'walk2' ? -1 : 0;
  const bx = 30 + lunge * 0.5;
  const hips = [20, 26, 34, 40];
  hips.forEach((hx, i) => {
    const sway = phase * (i % 2 === 0 ? 6 : -6);
    const footY = pose === 'hurt' ? 14 : 42;
    limb(c, [[hx + lunge * 0.5, 29], [hx + lunge * 0.5 + sway * 0.5 + 3, 34], [hx + lunge * 0.5 + sway, footY]], 3, '#4a1f70');
  });
  c.fillStyle = body;
  c.beginPath();
  c.ellipse(bx, 26, 17, 9, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#9b4fd0';
  for (let i = 0; i < 4; i++) {
    const sx = 19 + i * 7 + lunge * 0.5;
    c.beginPath();
    c.moveTo(sx - 3, 19);
    c.lineTo(sx, 10);
    c.lineTo(sx + 3, 19);
    c.closePath();
    c.fill();
  }
  c.fillStyle = body;
  c.beginPath();
  c.arc(47 + lunge, 24, 8, 0, Math.PI * 2);
  c.fill();
  if (pose === 'punch') {
    c.fillStyle = '#1a0a24';
    c.beginPath();
    c.moveTo(50 + lunge, 26);
    c.lineTo(58 + lunge, 22);
    c.lineTo(58 + lunge, 32);
    c.closePath();
    c.fill();
    limb(c, [[44 + lunge, 30], [56 + lunge * 1.4, 38]], 3, '#d9c7ff');
  }
  glowEye(c, 50 + lunge, 21, 2.6, '#a6ff3d');
};

const drawBrute = (c: CanvasRenderingContext2D, pose: CreaturePose): void => {
  const body = '#4f2378';
  const lean = pose === 'windup' ? -4 : pose === 'punch' ? 5 : 0;
  const phase = pose === 'walk1' ? 1 : pose === 'walk2' ? -1 : 0;
  const hands: Record<CreaturePose, [P, P]> = {
    idle: [[46, 58], [30, 60]],
    walk1: [[52, 54], [26, 60]],
    walk2: [[40, 60], [34, 56]],
    windup: [[16, 20], [28, 56]],
    punch: [[72, 34], [32, 54]],
    hurt: [[20, 8], [58, 8]],
  };
  const [front, back] = hands[pose];
  const sh: P = [40 + lean, 30];
  limb(c, [sh, [sh[0] - 4, 44], back], 8, '#3a1958');
  limb(c, [[32, 58], [28 - phase * 4, 68], [26 - phase * 6, 78]], 8, '#3a1958');
  limb(c, [[38, 58], [42 + phase * 4, 68], [42 + phase * 6, 78]], 8, body);
  c.fillStyle = body;
  c.beginPath();
  c.ellipse(34 + lean, 42, 16, 20, 0.15, 0, Math.PI * 2);
  c.fill();
  const hx = 44 + lean * 1.5;
  c.beginPath();
  c.arc(hx, 20, 10, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#c9b38a';
  c.beginPath();
  c.moveTo(hx - 7, 14);
  c.lineTo(hx - 12, 2);
  c.lineTo(hx - 3, 11);
  c.closePath();
  c.moveTo(hx + 5, 12);
  c.lineTo(hx + 9, 0);
  c.lineTo(hx + 9, 13);
  c.closePath();
  c.fill();
  limb(c, [sh, [sh[0] + 6, 44], front], 9, body);
  glowEye(c, hx + 3, 19, 2.4, '#a6ff3d');
  glowEye(c, hx + 8, 20, 2, '#a6ff3d');
};

const drawFlyer = (c: CanvasRenderingContext2D, pose: CreaturePose): void => {
  const body = '#7d2e8f';
  const tips: Record<CreaturePose, [P, P]> = {
    idle: [[6, 40], [58, 40]],
    walk1: [[8, 4], [56, 4]],
    walk2: [[4, 42], [60, 42]],
    windup: [[10, 2], [54, 2]],
    punch: [[12, 10], [52, 10]],
    hurt: [[16, 36], [48, 36]],
  };
  c.save();
  if (pose === 'punch') {
    c.translate(32, 27);
    c.rotate(0.5);
    c.translate(-32, -27);
  }
  const [l, r] = tips[pose];
  c.fillStyle = 'rgba(90, 30, 110, 0.85)';
  for (const tip of [l, r]) {
    c.beginPath();
    c.moveTo(30, 24);
    c.lineTo(tip[0], tip[1]);
    c.lineTo((tip[0] + 32) / 2, (tip[1] + 30) / 2 + 6);
    c.lineTo(34, 32);
    c.closePath();
    c.fill();
  }
  limb(c, [[26, 36], [20, 44], [14, 50]], 2, '#5a1f6e');
  c.fillStyle = body;
  c.beginPath();
  c.ellipse(32, 28, 9, 11, 0, 0, Math.PI * 2);
  c.fill();
  if (pose === 'punch' || pose === 'windup') {
    limb(c, [[34, 37], [40, 46]], 2, '#d9c7ff');
    limb(c, [[30, 37], [32, 47]], 2, '#d9c7ff');
  }
  glowEye(c, 35, 24, 4, '#a6ff3d');
  c.fillStyle = '#ffffff';
  c.fillRect(31, 32, 2, 4);
  c.fillRect(36, 32, 2, 4);
  c.restore();
};

const drawBoss = (c: CanvasRenderingContext2D, pose: CreaturePose): void => {
  const body = '#8a1f3c';
  const lean = pose === 'windup' ? -6 : pose === 'punch' ? 8 : 0;
  const phase = pose === 'walk1' ? 1 : pose === 'walk2' ? -1 : 0;
  const hands: Record<CreaturePose, [P, P]> = {
    idle: [[88, 94], [44, 96]],
    walk1: [[96, 88], [40, 96]],
    walk2: [[80, 96], [52, 90]],
    windup: [[26, 14], [40, 90]],
    punch: [[120, 60], [46, 88]],
    hurt: [[30, 6], [100, 6]],
  };
  const [front, back] = hands[pose];
  const sh: P = [74 + lean, 46];
  limb(c, [sh, [sh[0] - 8, 70], back], 12, '#5e1529');
  limb(c, [[54, 96], [48 - phase * 6, 106], [44 - phase * 8, 117]], 12, '#5e1529');
  limb(c, [[66, 96], [72 + phase * 6, 106], [74 + phase * 8, 117]], 12, body);
  c.fillStyle = body;
  c.beginPath();
  c.ellipse(60 + lean, 64, 30, 34, 0.12, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#b8455f';
  c.beginPath();
  c.ellipse(66 + lean, 72, 14, 20, 0.12, 0, Math.PI * 2);
  c.fill();
  const hx = 74 + lean * 1.5;
  c.fillStyle = body;
  c.beginPath();
  c.arc(hx, 28, 17, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#e8d7a8';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * 0.9 + i * 0.35;
    const bx = hx + Math.cos(a) * 15;
    const by = 28 + Math.sin(a) * 15;
    c.beginPath();
    c.moveTo(bx - 4, by + 2);
    c.lineTo(hx + Math.cos(a) * 28, 28 + Math.sin(a) * 28);
    c.lineTo(bx + 4, by + 2);
    c.closePath();
    c.fill();
  }
  limb(c, [sh, [sh[0] + 10, 70], front], 13, body);
  glowEye(c, hx + 4, 24, 3.2, '#ffb03a');
  glowEye(c, hx + 11, 26, 3, '#ffb03a');
  glowEye(c, hx + 7, 33, 2.6, '#ffb03a');
};

const drawCreature: Record<CreatureKind, (c: CanvasRenderingContext2D, pose: CreaturePose) => void> = {
  crawler: drawCrawler,
  brute: drawBrute,
  flyer: drawFlyer,
  boss: drawBoss,
};

// Rebuilds the player's pose textures with the equipped scarf colour and hat.
export const buildPlayerTextures = (scene: Scene, scarf: string, hat: HatStyle, hatColor: string): void => {
  const look: Look = { ...LOOKS.player, scarf, cap: hat, capColor: hatColor };
  for (const name of POSE_NAMES) {
    const key = `player_${name}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    canvasTexture(scene, key, 56, 66, (c) => drawStick(c, POSES[name], look));
  }
};

export const hatStyle = (id: string): HatStyle =>
  id === 'hat_cap' ? 'cap' : id === 'hat_helmet' ? 'helmet' : id === 'hat_crown' ? 'crown' : 'none';

export const buildTextures = (scene: Scene): void => {
  for (const name of POSE_NAMES) {
    canvasTexture(scene, `player_${name}`, 56, 66, (c) => drawStick(c, POSES[name], LOOKS.player));
  }
  // Blackout mask: a small lit circle in a big dark field, shown scaled up so it covers the whole view.
  canvasTexture(scene, 'dark', 512, 512, (c) => {
    c.fillStyle = 'rgba(0, 0, 0, 0.96)';
    c.fillRect(0, 0, 512, 512);
    c.globalCompositeOperation = 'destination-out';
    const g = c.createRadialGradient(256, 256, 10, 256, 256, 64);
    g.addColorStop(0, 'rgba(0, 0, 0, 1)');
    g.addColorStop(0.45, 'rgba(0, 0, 0, 0.75)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    c.globalCompositeOperation = 'source-over';
  });
  for (const kind of CREATURE_KINDS) {
    const size = CREATURE_SIZE[kind];
    for (const pose of CREATURE_POSES) {
      canvasTexture(scene, `${kind}_${pose}`, size.w, size.h, (c) => drawCreature[kind](c, pose));
    }
  }
  canvasTexture(scene, 'puff', 20, 20, (c) => {
    const g = c.createRadialGradient(10, 10, 0, 10, 10, 10);
    g.addColorStop(0, 'rgba(220, 225, 235, 0.8)');
    g.addColorStop(1, 'rgba(220, 225, 235, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 20, 20);
  });
  canvasTexture(scene, 'ember', 8, 8, (c) => {
    const g = c.createRadialGradient(4, 4, 0, 4, 4, 4);
    g.addColorStop(0, 'rgba(255, 220, 120, 1)');
    g.addColorStop(0.5, 'rgba(255, 120, 40, 0.8)');
    g.addColorStop(1, 'rgba(255, 80, 20, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 8);
  });
  canvasTexture(scene, 'crumble', 44, 12, (c) => {
    c.fillStyle = '#545a6e';
    c.fillRect(0, 0, 44, 12);
    c.strokeStyle = '#1c1f29';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(4, 0);
    c.lineTo(12, 6);
    c.lineTo(9, 12);
    c.moveTo(12, 6);
    c.lineTo(24, 4);
    c.lineTo(30, 12);
    c.moveTo(24, 4);
    c.lineTo(36, 0);
    c.moveTo(30, 8);
    c.lineTo(42, 10);
    c.stroke();
  });
  canvasTexture(scene, 'plank', 26, 6, (c) => {
    c.fillStyle = '#6b4a2e';
    c.fillRect(0, 0, 26, 6);
    c.fillStyle = '#4a321e';
    c.fillRect(0, 2, 26, 1);
  });
  canvasTexture(scene, 'flare', 12, 6, (c) => {
    c.fillStyle = '#ffd36b';
    c.shadowColor = '#ff7a1a';
    c.shadowBlur = 6;
    c.fillRect(1, 1, 10, 4);
  });
  canvasTexture(scene, 'axe', 34, 22, (c) => {
    c.fillStyle = '#7a4a24';
    c.fillRect(0, 9, 26, 4);
    c.fillStyle = '#c9d1dc';
    c.beginPath();
    c.moveTo(22, 2);
    c.lineTo(34, 0);
    c.lineTo(34, 22);
    c.lineTo(22, 20);
    c.closePath();
    c.fill();
    c.fillStyle = '#d33';
    c.fillRect(18, 7, 4, 8);
  });
  canvasTexture(scene, 'gem', 16, 16, (c) => {
    c.shadowColor = '#7ff6ff';
    c.shadowBlur = 6;
    c.fillStyle = '#7ff6ff';
    c.beginPath();
    c.moveTo(8, 1);
    c.lineTo(15, 6);
    c.lineTo(8, 15);
    c.lineTo(1, 6);
    c.closePath();
    c.fill();
    c.shadowBlur = 0;
    c.fillStyle = '#e8ffff';
    c.fillRect(6, 4, 3, 3);
  });
  canvasTexture(scene, 'medkit', 20, 16, (c) => {
    c.fillStyle = '#f2f2f2';
    c.fillRect(1, 2, 18, 13);
    c.fillStyle = '#e03a3a';
    c.fillRect(8, 4, 4, 9);
    c.fillRect(5, 7, 10, 3);
  });
  canvasTexture(scene, 'heli', 150, 64, (c) => {
    c.fillStyle = '#2f3a2c';
    c.fillRect(70, 26, 72, 6);
    c.fillRect(136, 16, 6, 16);
    c.beginPath();
    c.ellipse(52, 34, 44, 20, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#9fd3ff';
    c.globalAlpha = 0.7;
    c.beginPath();
    c.ellipse(28, 30, 16, 11, 0, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = '#1b2219';
    c.fillRect(22, 56, 64, 4);
    c.fillRect(32, 50, 4, 8);
    c.fillRect(72, 50, 4, 8);
    c.fillRect(50, 6, 6, 10);
    c.fillStyle = '#ff3b3b';
    c.fillRect(140, 14, 4, 4);
  });
  canvasTexture(scene, 'rotor', 160, 6, (c) => {
    c.fillStyle = 'rgba(30, 30, 30, 0.85)';
    c.fillRect(0, 1, 160, 4);
  });
  canvasTexture(scene, 'rain', 128, 128, (c) => {
    c.strokeStyle = 'rgba(170, 200, 255, 0.55)';
    c.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const x = (i * 53) % 128;
      const y = (i * 37) % 128;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - 4, y + 14);
      c.stroke();
    }
  });
};
