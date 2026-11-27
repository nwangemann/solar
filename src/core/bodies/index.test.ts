import { describe, expect, it } from 'vitest';
import { BODIES, bodyById } from './index.ts';
import { bodiesSchema } from './schema.ts';

describe('committed body data', () => {
  it('matches the schema', () => {
    expect(() => bodiesSchema.parse(BODIES)).not.toThrow();
  });

  it('is found by id', () => {
    expect(bodyById('mars')?.name).toBe('Mars');
  });

  it('keeps the planets in order outward from the Sun', () => {
    const distances = BODIES.filter((b) => b.parent === 'sun').map((b) => b.orbit?.distanceE6Km);
    expect(distances).toEqual(distances.toSorted((a = 0, b = 0) => a - b));
  });
});
