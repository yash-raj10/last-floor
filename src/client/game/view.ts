import * as Phaser from 'phaser';
import type { Scene } from 'phaser';

// The canvas renders at the screen's real pixel density so phones don't stretch a low-res image.
export const DPR = Math.min(Math.max(window.devicePixelRatio || 1, 1), 3);

// Procedural art is drawn at this multiple of its logical size and shown scaled down, so it stays sharp when zoomed.
export const TEX = 2;
export const px = (scale: number): number => scale / TEX;

// Size in CSS pixels, which is what all UI layout is written against.
export const viewSize = (scene: Scene): { width: number; height: number } => ({
  width: scene.scale.width / DPR,
  height: scene.scale.height / DPR,
});

// Re-render text at the given resolution so it isn't blurry once zoomed.
export const crispText = (scene: Scene, resolution: number): void => {
  scene.sys.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE);
  scene.sys.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, (go: Phaser.GameObjects.GameObject) => {
    if (go instanceof Phaser.GameObjects.Text) go.setResolution(resolution);
  });
};

// UI scenes lay out in CSS pixels; the camera zooms that up to device pixels.
export const setupUi = (scene: Scene): void => {
  scene.cameras.main.setOrigin(0, 0).setZoom(DPR).setScroll(0, 0);
  crispText(scene, DPR);
};
