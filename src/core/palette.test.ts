import { describe, expect, it } from 'vitest';
import { WORLD_IDS } from './worlds.ts';
import {
  ACCENT_INK,
  PANEL_COLOR,
  PANEL_MUTED,
  PANEL_TEXT,
  WORLD_ACCENTS,
  accentTokens,
  contrastRatio,
} from './palette.ts';

describe('contrastRatio', () => {
  it('matches the WCAG formula at its ends', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
    // A known pair: #767676 on white is just over 4.5.
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });
});

describe('world accents', () => {
  it('has one per world, all distinct', () => {
    expect(Object.keys(WORLD_ACCENTS).toSorted()).toEqual([...WORLD_IDS].toSorted());
    expect(new Set(Object.values(WORLD_ACCENTS)).size).toBe(WORLD_IDS.length);
  });

  it('keeps accent and panel text readable (WCAG AA, 4.5:1)', () => {
    expect(contrastRatio(PANEL_TEXT, PANEL_COLOR)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(PANEL_MUTED, PANEL_COLOR)).toBeGreaterThanOrEqual(4.5);
    for (const id of WORLD_IDS) {
      const { accent, accentInk } = accentTokens(id);
      expect(accentInk).toBe(ACCENT_INK);
      expect(contrastRatio(accent, PANEL_COLOR), id).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(accent, accentInk), id).toBeGreaterThanOrEqual(4.5);
    }
  });
});
