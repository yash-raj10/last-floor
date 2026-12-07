// Montserrat is bundled with the app because Reddit's webview can't fetch Google Fonts.
import '@fontsource/montserrat/latin-600.css';
import '@fontsource/montserrat/latin-800.css';
import '@fontsource/montserrat/latin-900.css';

export const FONT = 'Montserrat, Arial, sans-serif';

// Phaser draws text onto a canvas, so the font has to be ready before the first text is created.
export const loadFonts = async (): Promise<void> => {
  try {
    await Promise.all(['600', '800', '900'].map((w) => document.fonts.load(`${w} 20px Montserrat`)));
  } catch {
    // fall back to Arial if the font can't load
  }
};
