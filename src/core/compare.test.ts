import { describe, expect, it } from 'vitest';
import { compareWith, formatRatio } from './compare.ts';

describe('compareWith', () => {
  it('reads small and large ratios at sensible precision', () => {
    // Surface gravity, m/s²: Mars 3.71, Jupiter 24.79, Moon 1.62, Earth 9.81.
    expect(compareWith(3.71, 9.81, 'Earth')).toBe('0.38× Earth');
    expect(compareWith(24.79, 9.81, 'Earth')).toBe('2.5× Earth');
    expect(compareWith(1.62, 9.81, 'Earth')).toBe('0.17× Earth');
    // Mass, 10²⁴ kg: Jupiter 1898, Earth 5.97.
    expect(compareWith(1898, 5.97, 'Earth')).toBe('318× Earth');
  });

  it('calls values within 5 % the same', () => {
    // Venus 8.87 m/s² is 0.90× Earth, not the same; Earth against itself is.
    expect(compareWith(8.87, 9.81, 'Earth')).toBe('0.9× Earth');
    expect(compareWith(9.81, 9.81, 'Earth')).toBe('About the same as Earth');
    expect(compareWith(10.2, 9.81, 'Earth')).toBe('About the same as Earth');
  });

  it('rejects values it cannot compare', () => {
    expect(() => compareWith(1, 0, 'Earth')).toThrow(RangeError);
    expect(() => compareWith(Number.NaN, 1, 'Earth')).toThrow(RangeError);
    expect(() => compareWith(-1, 1, 'Earth')).toThrow(RangeError);
  });
});

describe('formatRatio', () => {
  it('switches to three figures at 10', () => {
    expect(formatRatio(9.87)).toBe('9.9');
    expect(formatRatio(10.04)).toBe('10');
    expect(formatRatio(95.16)).toBe('95.2');
  });
});
