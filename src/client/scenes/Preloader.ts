import { Scene } from 'phaser';
import { buildTextures } from '../game/textures';
import { fetchInit } from '../game/net';
import { setupUi, viewSize } from '../game/view';
import { FONT, loadFonts } from '../game/fonts';

export class Preloader extends Scene {
  constructor() {
    super('Preloader');
  }

  create() {
    setupUi(this);
    this.cameras.main.setBackgroundColor(0x141824);
    const { width, height } = viewSize(this);
    this.add
      .text(width / 2, height / 2, 'Loading...', {
        fontFamily: FONT, fontStyle: '900',
        fontSize: '28px',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    buildTextures(this);
    void Promise.all([fetchInit(), loadFonts()]).then(([init]) => {
      this.registry.set('init', init);
      this.scene.start('MainMenu');
    });
  }
}
