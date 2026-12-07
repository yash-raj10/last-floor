import type { Scene } from 'phaser';
import { audio } from './audio';
import { FONT } from './fonts';

// Small 🔊 / 🔇 toggle; the choice is remembered on this device.
export const addMuteButton = (scene: Scene, x: number, y: number): void => {
  const label = () => (audio.muted ? '🔇' : '🔊');
  const btn = scene.add
    .text(x, y, label(), { fontFamily: FONT, fontSize: '20px', backgroundColor: 'rgba(0,0,0,0.45)', padding: { x: 6, y: 3 } })
    .setOrigin(1, 0)
    .setInteractive({ useHandCursor: true });
  btn.on('pointerdown', () => {
    audio.toggleMute();
    btn.setText(label());
    audio.play('click');
  });
};
