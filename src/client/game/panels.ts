import type { Scene } from 'phaser';

type PanelStyle = { fill: number; alpha?: number; stroke?: number; strokeAlpha?: number; strokeWidth?: number; radius?: number };

// Rounded card background, drawn centred on (0, 0) so it can live inside a container.
export const roundedPanel = (scene: Scene, w: number, h: number, style: PanelStyle) => {
  const g = scene.add.graphics();
  const r = style.radius ?? 14;
  g.fillStyle(style.fill, style.alpha ?? 1);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, r);
  if (style.stroke !== undefined) {
    g.lineStyle(style.strokeWidth ?? 2, style.stroke, style.strokeAlpha ?? 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, r);
  }
  return g;
};
