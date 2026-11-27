/**
 * The bodies the app knows, in order outward from the Sun (the Moon after Earth), with the IDs
 * that join the sources: the NSSDCA fact-sheet column, the JPL/NAIF ID used by Horizons and the
 * Wikidata item. Everything else about a body comes from the data script.
 */
export const CATALOGUE = [
  {
    id: 'sun',
    name: 'Sun',
    kind: 'star',
    parent: null,
    naifId: 10,
    wikidata: 'Q525',
    nssdca: null,
  },
  {
    id: 'mercury',
    name: 'Mercury',
    kind: 'planet',
    parent: 'sun',
    naifId: 199,
    wikidata: 'Q308',
    nssdca: 'MERCURY',
  },
  {
    id: 'venus',
    name: 'Venus',
    kind: 'planet',
    parent: 'sun',
    naifId: 299,
    wikidata: 'Q313',
    nssdca: 'VENUS',
  },
  {
    id: 'earth',
    name: 'Earth',
    kind: 'planet',
    parent: 'sun',
    naifId: 399,
    wikidata: 'Q2',
    nssdca: 'EARTH',
  },
  {
    id: 'moon',
    name: 'Moon',
    kind: 'moon',
    parent: 'earth',
    naifId: 301,
    wikidata: 'Q405',
    nssdca: 'MOON',
  },
  {
    id: 'mars',
    name: 'Mars',
    kind: 'planet',
    parent: 'sun',
    naifId: 499,
    wikidata: 'Q111',
    nssdca: 'MARS',
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    kind: 'planet',
    parent: 'sun',
    naifId: 599,
    wikidata: 'Q319',
    nssdca: 'JUPITER',
  },
  {
    id: 'saturn',
    name: 'Saturn',
    kind: 'planet',
    parent: 'sun',
    naifId: 699,
    wikidata: 'Q193',
    nssdca: 'SATURN',
  },
  {
    id: 'uranus',
    name: 'Uranus',
    kind: 'planet',
    parent: 'sun',
    naifId: 799,
    wikidata: 'Q324',
    nssdca: 'URANUS',
  },
  {
    id: 'neptune',
    name: 'Neptune',
    kind: 'planet',
    parent: 'sun',
    naifId: 899,
    wikidata: 'Q332',
    nssdca: 'NEPTUNE',
  },
  {
    id: 'pluto',
    name: 'Pluto',
    kind: 'dwarf-planet',
    parent: 'sun',
    naifId: 999,
    wikidata: 'Q339',
    nssdca: 'PLUTO',
  },
] as const;

export type CatalogueEntry = (typeof CATALOGUE)[number];
export type BodyId = CatalogueEntry['id'];
export const KINDS = ['star', 'planet', 'dwarf-planet', 'moon'] as const;
export const BODY_IDS = CATALOGUE.map((b) => b.id);
