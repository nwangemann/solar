import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The README's screenshots (`docs/images/`, taken by `npm run shots`) stay small enough that
// the repository and its front page load quickly: JPEGs, each under 150 KB, all under 600 KB.

const IMAGES = join(import.meta.dirname, '..', 'docs', 'images');
const files = readdirSync(IMAGES).filter((f) => !f.startsWith('.'));

describe('README images', () => {
  it('are JPEGs, each under 150 KB and together under 600 KB', () => {
    expect(files.length).toBeGreaterThan(0);
    let total = 0;
    for (const f of files) {
      expect(f, f).toMatch(/\.jpg$/);
      const size = statSync(join(IMAGES, f)).size;
      expect(size, f).toBeLessThan(150_000);
      total += size;
    }
    expect(total).toBeLessThan(600_000);
  });
});
