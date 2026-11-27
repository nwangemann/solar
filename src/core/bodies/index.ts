import data from '../../data/bodies.json' with { type: 'json' };
import type { Body, BodyId } from './schema.ts';

// The schema contributes types only, so zod stays out of the app bundle (it is used by the
// data script and tests).
export { BODY_IDS, KINDS, type BodyId } from './catalogue.ts';
export type { Body, Orbit } from './schema.ts';

/** The Sun, the planets, the Moon and Pluto, outward from the Sun. Validated by tests. */
export const BODIES = data as Body[];

const BY_ID = new Map(BODIES.map((b) => [b.id, b]));

export function bodyById(id: BodyId): Body | undefined {
  return BY_ID.get(id);
}
