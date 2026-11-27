/** The figure's skin, elemental's warm off-white. */
export const CHARACTER_COLOR = '#f5ead6';

/** The figure's eyes. */
export const EYE_COLOR = '#11151c';

/** Space seen from an airless world, behind the stars. */
export const SPACE_COLOR = '#03050a';

/** The world panel's background, and its body and quieter text (elemental's panel colours). */
export const PANEL_COLOR = '#161b22';
export const PANEL_TEXT = '#e6edf3';
export const PANEL_MUTED = '#9da7b3';

/** Dark ink for text on an accent fill. */
export const ACCENT_INK = '#11151c';

/**
 * Each world's interface accent, picked to suggest the world (Mars rust, Neptune blue) and
 * light enough to read on the panel: tested at WCAG AA (4.5:1) against the panel and the ink.
 */
export const WORLD_ACCENTS = {
  mercury: '#c2b8a8',
  venus: '#f0b866',
  earth: '#6fb3ff',
  moon: '#c9ccd1',
  mars: '#ff8a65',
  jupiter: '#e0a878',
  saturn: '#e6d29a',
  uranus: '#8fe3e0',
  neptune: '#8aa4ff',
  pluto: '#e8b9a2',
} as const;

export type AccentWorld = keyof typeof WORLD_ACCENTS;

/** The colour tokens the panel takes from a world: `accent` for headings and rules, `accentInk` on an accent fill. */
export function accentTokens(id: AccentWorld): { accent: string; accentInk: string } {
  return { accent: WORLD_ACCENTS[id], accentInk: ACCENT_INK };
}

/** One sRGB channel of `#rrggbb` at `at`, in linear light. */
function channel(hex: string, at: number): number {
  const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
  return c <= 0.040_45 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance of a `#rrggbb` colour. */
export function luminance(hex: string): number {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
}

/** WCAG contrast ratio between two `#rrggbb` colours, 1–21. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** The tap-to-walk marker on the ground: elemental's warm white ring colour, drawn unlit. */
export const TAP_MARKER_COLOR = '#fff1c9';
