// The source documents as fetched on 2026-11-27, for tests: raw imports keep them byte-exact.
import planets from './__fixtures__/nssdca-planets.html?raw';
import sun from './__fixtures__/nssdca-sun.html?raw';
import wikidata from './__fixtures__/wikidata.json' with { type: 'json' };
import type { WikidataBinding } from './sources.ts';

const horizonsFiles = import.meta.glob<string>('./__fixtures__/horizons/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export const FIXTURES = {
  planets,
  sun,
  wikidata: wikidata.results.bindings as WikidataBinding[],
  /** NAIF ID → Horizons `OBJ_DATA` text. */
  horizons: new Map(
    Object.entries(horizonsFiles).map(([path, text]) => [
      Number(path.match(/(\d+)\.txt$/)?.[1]),
      text,
    ]),
  ),
};
