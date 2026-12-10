import type { PharmacyNameFont } from '../types/domain.js';

export interface PharmacyNameFontOption {
  id: PharmacyNameFont;
  label: string;
  description: string;
  cssFontFamily: string;
}

export const DEFAULT_PHARMACY_NAME_FONT_FAMILY = "'Inter', 'Segoe UI', Arial, sans-serif";

/**
 * Curated offline-safe font families for pharmacy store headers on printed bills.
 * Uses bundled Fontsource faces and standard desktop/print fallbacks so zero external requests are made.
 */
export const PHARMACY_NAME_FONTS: PharmacyNameFontOption[] = [
  {
    id: 'MODERN_SANS',
    label: 'Modern Sans (Inter · Default)',
    description: 'Clean, modern pharmacy look',
    cssFontFamily: DEFAULT_PHARMACY_NAME_FONT_FAMILY,
  },
  {
    id: 'CLASSIC_SERIF',
    label: 'Classic Serif (Georgia / Times)',
    description: 'Traditional trusted apothecary letterhead',
    cssFontFamily: "'Georgia', 'Cambria', 'Times New Roman', serif",
  },
  {
    id: 'EXECUTIVE_SANS',
    label: 'Executive Bold (Trebuchet / Segoe)',
    description: 'Strong storefront presence on A4 & A5',
    cssFontFamily: "'Trebuchet MS', 'Segoe UI', 'Helvetica Neue', sans-serif",
  },
  {
    id: 'WIDE_CLEAN',
    label: 'Wide Clean (Verdana)',
    description: 'High readability on 80mm thermal rolls',
    cssFontFamily: "'Verdana', 'Geneva', 'Tahoma', sans-serif",
  },
  {
    id: 'MONO_RECEIPT',
    label: 'Receipt Mono (JetBrains Mono)',
    description: 'Crisp uniform receipt header alignment',
    cssFontFamily: "'JetBrains Mono', 'Consolas', 'Courier New', monospace",
  },
  {
    id: 'BOOK_SERIF',
    label: 'Editorial Serif (Palatino)',
    description: 'Refined prescription & clinic style',
    cssFontFamily: "'Palatino Linotype', 'Book Antiqua', Palatino, 'Times New Roman', serif",
  },
  {
    id: 'COMPACT_DISPLAY',
    label: 'Compact Bold (Arial Narrow)',
    description: 'Fits long store names cleanly without wrapping',
    cssFontFamily: "'Franklin Gothic Medium', 'Arial Narrow', 'Inter', sans-serif",
  },
];

/**
 * Maps a persisted PharmacyNameFont setting to its offline CSS font-family stack.
 */
export function resolvePharmacyNameFontFamily(fontId?: PharmacyNameFont | string): string {
  const found = PHARMACY_NAME_FONTS.find((f) => f.id === fontId);
  return found?.cssFontFamily ?? DEFAULT_PHARMACY_NAME_FONT_FAMILY;
}
