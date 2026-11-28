import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SYSTEM_IDS, smallMap } from '../src/core/system.ts';
import { WORLDS, WORLD_IDS, type WorldLook } from '../src/core/worlds.ts';

// The texture budget from ADR 7, checked against the files in `public/textures`: what a world
// requests on arrival, what the system view requests when it opens, and all maps together.

const PUBLIC = join(import.meta.dirname, '..', 'public');
const KB = 1000;
const ARRIVAL_BUDGET = 500 * KB;
const TOTAL_BUDGET = 3000 * KB;

const sizeOf = (path: string) => statSync(join(PUBLIC, path)).size;

/** Every map a world requests on arrival: its surface, its rings and the bodies in its sky. */
function arrivalMaps(look: WorldLook): string[] {
  return [look.texture, look.rings?.texture, ...look.sky.map((b) => b.texture)].filter(
    (t): t is string => typeof t === 'string',
  );
}

describe('texture budget (ADR 7)', () => {
  it('bundles every map a world names', () => {
    for (const id of WORLD_IDS)
      for (const path of arrivalMaps(WORLDS[id]))
        expect(existsSync(join(PUBLIC, path)), path).toBe(true);
  });

  it('bundles every small map the system view requests', () => {
    for (const id of SYSTEM_IDS) {
      const path = smallMap(id);
      if (path) expect(existsSync(join(PUBLIC, path)), path).toBe(true);
    }
  });

  it('loads at most 500 KB of maps on arriving at any world', () => {
    for (const id of WORLD_IDS) {
      const bytes = arrivalMaps(WORLDS[id]).reduce((sum, p) => sum + sizeOf(p), 0);
      expect(bytes, id).toBeLessThanOrEqual(ARRIVAL_BUDGET);
    }
  });

  it('loads at most 500 KB of small maps when the system view opens', () => {
    const small = readdirSync(join(PUBLIC, 'textures')).filter(
      (f) => f.endsWith('-small.webp') || f === 'saturn-rings.webp',
    );
    const bytes = small.reduce((sum, f) => sum + sizeOf(join('textures', f)), 0);
    expect(bytes).toBeLessThanOrEqual(ARRIVAL_BUDGET);
  });

  it('keeps all bundled maps under 3 MB', () => {
    const bytes = readdirSync(join(PUBLIC, 'textures')).reduce(
      (sum, f) => sum + sizeOf(join('textures', f)),
      0,
    );
    expect(bytes).toBeLessThanOrEqual(TOTAL_BUDGET);
  });
});
