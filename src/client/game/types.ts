export type Controls = {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  attack: boolean;
  jump: boolean;
};

export type HudState = {
  hp: number;
  maxHp: number;
  floor: number;
  floors: number;
  time: number;
  score: number;
  gems: number;
  waterGap: number;
  bossHp: number;
  bossMax: number;
  tip: string;
  twist: string;
};

export type RunResult = {
  score: number;
  floor: number;
  kills: number;
  gems: number;
  time: number;
  outcome: 'rescued' | 'drowned' | 'overrun';
  practice: boolean;
  falls: number;
  level: number; // highest level reached, or RESCUED_LEVEL
  levelTime: number; // seconds when that level was first reached
};
