// Parsers for the raw source documents. Each fails loudly on a shape it does not expect, so a
// change at the source breaks the data script instead of quietly shipping wrong numbers.

/** Text of an HTML fragment: superscripts as `^n`, tags dropped, entities decoded, spaces collapsed. */
export function cellText(html: string): string {
  return html
    .replace(/<sup>\s*([^<]*?)\s*<\/sup>/gi, '^$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Every table row as an array of cell texts (`td` and `th` alike). */
export function tableRows(html: string): string[][] {
  const rows: string[][] = [];
  for (const row of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...(row[1] ?? '').matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) =>
      cellText(c[1] ?? ''),
    );
    if (cells.length > 0) rows.push(cells);
  }
  return rows;
}

/** Row labels compared without spaces or case, so a reflowed page still matches. */
const key = (label: string) => label.replace(/\s+/g, '').toLowerCase();

/** A table as label → its value cells, failing if any wanted label is missing. */
export function rowsByLabel(rows: string[][], wanted: readonly string[]): Map<string, string[]> {
  const byKey = new Map(rows.map((r) => [key(r[0] ?? ''), r.slice(1)]));
  const out = new Map<string, string[]>();
  for (const label of wanted) {
    const cells = byKey.get(key(label));
    if (!cells) throw new Error(`Row "${label}" not found`);
    out.set(label, cells);
  }
  return out;
}

/** A fact-sheet number: commas, trailing dots and note asterisks dropped; "Unknown" is null. */
export function factNumber(text: string): number | null {
  const t = text.replace(/\*/g, '').trim();
  if (/^unknown$/i.test(t)) return null;
  const n = Number(t.replace(/,/g, '').replace(/\.$/, ''));
  if (t === '' || !Number.isFinite(n)) throw new Error(`Not a number: "${text}"`);
  return n;
}

/** A fact-sheet yes/no; "Unknown" is null. */
export function factFlag(text: string): boolean | null {
  const t = text.replace(/\*/g, '').trim().toLowerCase();
  if (t === 'yes') return true;
  if (t === 'no') return false;
  if (t === 'unknown') return null;
  throw new Error(`Not yes or no: "${text}"`);
}

/** The NSSDCA planetary table's rows, by their label as printed (superscripts as `^n`). */
export const PLANET_ROWS = [
  'Mass (10^24kg)',
  'Diameter (km)',
  'Density (kg/m^3)',
  'Gravity (m/s^2)',
  'Escape Velocity (km/s)',
  'Rotation Period (hours)',
  'Length of Day (hours)',
  'Distance from Sun (10^6 km)',
  'Perihelion (10^6 km)',
  'Aphelion (10^6 km)',
  'Orbital Period (days)',
  'Orbital Velocity (km/s)',
  'Orbital Inclination (degrees)',
  'Orbital Eccentricity',
  'Obliquity to Orbit (degrees)',
  'Mean Temperature (C)',
  'Surface Pressure (bars)',
  'Number of Moons',
  'Ring System?',
  'Global Magnetic Field?',
] as const;
export type PlanetRow = (typeof PLANET_ROWS)[number];

/** The planetary fact sheet as column name (`MARS`) → row label → cell text. */
export function parsePlanetSheet(html: string): Map<string, Map<PlanetRow, string>> {
  const rows = tableRows(html);
  const header = rows.find((r) => r.includes('MERCURY'));
  if (!header) throw new Error('Planet table header not found');
  const columns = header.slice(1);
  const byLabel = rowsByLabel(rows, PLANET_ROWS);
  const out = new Map<string, Map<PlanetRow, string>>();
  columns.forEach((column, i) => {
    const values = new Map<PlanetRow, string>();
    for (const label of PLANET_ROWS) {
      const cell = byLabel.get(label)?.[i];
      if (cell === undefined) throw new Error(`No ${label} for ${column}`);
      values.set(label, cell);
    }
    out.set(column, values);
  });
  return out;
}

/** The Sun fact sheet rows taken (first value column is the Sun's). */
export const SUN_ROWS = [
  'Mass (10^24 kg)',
  'Volumetric mean radius (km)',
  'Mean density (kg/m^3)',
  'Surface gravity (eq.) (m/s^2)',
  'Escape velocity (km/s)',
  'Sidereal rotation period (hrs)*',
  'Obliquity to ecliptic (deg.)',
] as const;
export type SunRow = (typeof SUN_ROWS)[number];

export interface SunSheet {
  rows: Map<SunRow, string>;
  /** Effective temperature of the photosphere, K (from the sheet's text, not a table). */
  effectiveTemperatureK: number;
}

export function parseSunSheet(html: string): SunSheet {
  const byLabel = rowsByLabel(tableRows(html), SUN_ROWS);
  const rows = new Map<SunRow, string>();
  for (const label of SUN_ROWS) rows.set(label, byLabel.get(label)?.[0] ?? '');
  const temp = cellText(html).match(/Effective temperature:\s*([\d,.]+)\s*K/i);
  if (!temp?.[1]) throw new Error('Effective temperature not found');
  return { rows, effectiveTemperatureK: Number(temp[1].replace(/,/g, '')) };
}

/** The two Horizons physical values used to cross-check the fact sheets. */
export interface HorizonsPhysical {
  /** Volumetric mean radius, km. */
  meanRadiusKm: number;
  /** g/cm³. */
  densityGCm3: number;
}

/** Reads a Horizons `OBJ_DATA` text block; its layout differs per body, so match by name. */
export function parseHorizonsPhysical(text: string): HorizonsPhysical {
  const radius = text.match(/vol\.?\s*mean\s*radius[^=]*=\s*~?([\d.]+)/i);
  // Pluto's label holds its own "=" ("Density (R=1195 km)"): skip a number followed by km.
  const density = text.match(/density[^\n]*?=\s*~?([\d.]+)(?![\d.]|\s*km)/i);
  if (!radius?.[1] || !density?.[1]) throw new Error('Horizons radius or density not found');
  return { meanRadiusKm: Number(radius[1]), densityGCm3: Number(density[1]) };
}

/** One SPARQL result row from the Wikidata discovery query. */
export interface WikidataBinding {
  body: { value: string };
  disc?: { value: string };
  discLabel?: { value: string };
  date?: { value: string };
}

/** Item ID (`Q324`) → discovery year and discoverers. "Unknown value" placeholders are skipped. */
export function groupDiscoveries(
  bindings: readonly WikidataBinding[],
): Map<string, { year: number; discoverers: string[] }> {
  const out = new Map<string, { year: number; discoverers: Set<string> }>();
  for (const b of bindings) {
    const id = b.body.value.split('/').at(-1) ?? '';
    const date = b.date?.value;
    const year = date && /^-?\d{1,4}-/.test(date) ? Number.parseInt(date, 10) : null;
    const name = b.discLabel?.value;
    if (year === null || !name || name.includes('/.well-known/genid/')) continue;
    const entry = out.get(id) ?? { year, discoverers: new Set<string>() };
    entry.discoverers.add(name);
    out.set(id, entry);
  }
  return new Map(
    [...out].map(([id, e]) => [
      id,
      { year: e.year, discoverers: [...e.discoverers].toSorted((a, b) => a.localeCompare(b)) },
    ]),
  );
}
