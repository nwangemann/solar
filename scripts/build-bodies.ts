// Regenerates src/data/bodies.json from NASA's NSSDCA fact sheets and Wikidata, and checks it
// against JPL Horizons. Run with `npm run data`; it fails if a source changed shape or the
// sources disagree beyond the tolerances in src/core/bodies/normalize.ts.
import { writeFile } from 'node:fs/promises';
import { CATALOGUE } from '../src/core/bodies/catalogue.ts';
import { buildBodies, crossCheck } from '../src/core/bodies/normalize.ts';
import {
  groupDiscoveries,
  parseHorizonsPhysical,
  parsePlanetSheet,
  parseSunSheet,
  type WikidataBinding,
} from '../src/core/bodies/sources.ts';

const USER_AGENT = 'solar-data-script/0.1 (solar system build script)';
const OUT = new URL('../src/data/bodies.json', import.meta.url);

const NSSDCA = 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/';
const horizonsUrl = (naifId: number) =>
  `https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND='${naifId}'&OBJ_DATA='YES'&MAKE_EPHEM='NO'`;

// P61 discoverer or inventor, P575 time of discovery.
const SPARQL = `
SELECT ?body ?discLabel ?date WHERE {
  VALUES ?body { ${CATALOGUE.map((b) => `wd:${b.wikidata}`).join(' ')} }
  OPTIONAL { ?body wdt:P61 ?disc. }
  OPTIONAL { ?body wdt:P575 ?date. }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`;

async function fetchText(url: string, accept = 'text/html'): Promise<string> {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: accept } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} from ${url}`);
  return res.text();
}

const [planets, sun, wikidata] = await Promise.all([
  fetchText(NSSDCA),
  fetchText(`${NSSDCA}sunfact.html`),
  fetchText(
    `https://query.wikidata.org/sparql?query=${encodeURIComponent(SPARQL)}`,
    'application/sparql-results+json',
  ),
]);
// Horizons asks for one request at a time.
const horizons = new Map<number, ReturnType<typeof parseHorizonsPhysical>>();
for (const { naifId } of CATALOGUE)
  horizons.set(naifId, parseHorizonsPhysical(await fetchText(horizonsUrl(naifId), 'text/plain')));

const bodies = buildBodies({
  planets: parsePlanetSheet(planets),
  sun: parseSunSheet(sun),
  discoveries: groupDiscoveries(
    (JSON.parse(wikidata) as { results: { bindings: WikidataBinding[] } }).results.bindings,
  ),
});
const problems = crossCheck(bodies, horizons);
if (problems.length > 0) throw new Error(`Sources disagree:\n${problems.join('\n')}`);

await writeFile(OUT, `${JSON.stringify(bodies, null, 2)}\n`);
console.log(`Wrote ${bodies.length} bodies to src/data/bodies.json (Horizons cross-check passed)`);
