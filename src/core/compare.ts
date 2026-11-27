/**
 * Compares a world's value with a reference world's, as the panel and the first-jump note say
 * it: "0.38× Earth", "318× Earth", or "About the same as Earth" within 5 %. Ratios under 10 get
 * two significant figures, larger ones three, so small differences stay readable and large ones
 * do not pretend to more precision than the data has.
 */
export function compareWith(value: number, reference: number, referenceName: string): string {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`Bad value: ${value}`);
  if (!Number.isFinite(reference) || reference <= 0)
    throw new RangeError(`Bad reference: ${reference}`);
  const ratio = value / reference;
  if (Math.abs(ratio - 1) < 0.05) return `About the same as ${referenceName}`;
  return `${formatRatio(ratio)}× ${referenceName}`;
}

const TWO_FIGURES = new Intl.NumberFormat('en', { maximumSignificantDigits: 2 });
const THREE_FIGURES = new Intl.NumberFormat('en', { maximumSignificantDigits: 3 });

/** A ratio with two significant figures under 10 and three from 10 up. */
export function formatRatio(ratio: number): string {
  return (ratio < 10 ? TWO_FIGURES : THREE_FIGURES).format(ratio);
}
