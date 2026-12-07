import { Boot } from './scenes/Boot';
import { GameOver } from './scenes/GameOver';
import { Game as MainGame } from './scenes/Game';
import { MainMenu } from './scenes/MainMenu';
import * as Phaser from 'phaser';
import { AUTO, Game } from 'phaser';
import { Preloader } from './scenes/Preloader';
import { DPR } from './game/view';
import { Hud } from './scenes/Hud';
import { Wardrobe } from './scenes/Wardrobe';

const config: Phaser.Types.Core.GameConfig = {
  type: AUTO,
  parent: 'game-container',
  backgroundColor: '#0d1018',
  input: { activePointers: 4 },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 1024,
    height: 768,
  },
  scene: [Boot, Preloader, MainMenu, MainGame, Hud, GameOver, Wardrobe],
};

const deviceSize = (parent: HTMLElement | null) => ({
  width: Math.round(Math.max(1, parent?.clientWidth || window.innerWidth) * DPR),
  height: Math.round(Math.max(1, parent?.clientHeight || window.innerHeight) * DPR),
});

const StartGame = (parent: string) => {
  const el = document.getElementById(parent);
  const size = deviceSize(el);
  const game = new Game({ ...config, parent, scale: { ...config.scale, ...size } });
  window.addEventListener('resize', () => {
    const next = deviceSize(el);
    game.scale.setGameSize(next.width, next.height);
  });
  return game;
};

document.addEventListener('DOMContentLoaded', () => {
  const game = StartGame('game-container');
  // local testing only: ?debug exposes the game so frames can be stepped by hand
  if (new URLSearchParams(window.location.search).has('debug')) Object.assign(window, { lastFloor: game });
});
