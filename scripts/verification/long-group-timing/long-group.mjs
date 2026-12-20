// CN-5B-7 long-group documents (CN-5B plan, sections 3 and 5). Plain
// JavaScript with no imports, so the Node runner, the timing page and the
// application runner share one definition.
//
// Every measured document is the largest bundled example, Dies Irae (457
// groups, 613 notes), with one long group entered after its group 228 (the
// melisma on "cru"), mid-score. Under its C clef on the fourth line, B is
// staff position 5, so the pitch walk never writes a B: no accidental rule
// applies, and the walk stays inside the Note entry range (-1 to 7).

/** The evaluation lengths of the CN-5B-7 plan. */
export const lengths = [8, 32, 46, 64, 128, 255];

/** Diagnostic resolution lengths: linear scaling at 255 and 1,000 notes. */
export const resolutionLengths = [255, 500, 1000];

export const exampleName = 'Dies-Irae.chant.json';
/** The group the long group follows (index 228, "cru"). */
export const anchorNeumeId = 'bd4ae52f-8755-4997-8dc0-93d8d0d54619';
export const anchorNoteId = 'fca74772-d71b-4a5d-a432-7ab0e86b795e';
export const longGroupId = 'cn-5b-7-long-group';

const walk = [2, 3, 4, 6, 4, 3, 2, 1, 0, 1, 2, 4, 3, 1, 2, 3];

/** The staff position of the long group's note `index` (never 5, B). */
export const pitchAt = (index) => walk[index % walk.length];

/** Positions for the resolution diagnostic (the same walk). */
export const positionsOf = (length) =>
  Array.from({ length }, (_, index) => pitchAt(index));

/**
 * The decoded example with a long group of `length` notes after the
 * anchor group. `decoded` is the example as `decodeDocument` returns it;
 * nothing else changes, and its own objects are shared, not mutated.
 */
export function withLongGroup(decoded, length) {
  const index = decoded.neumes.findIndex((group) => group.id === anchorNeumeId);
  if (index < 0) throw new Error('The anchor group is missing.');
  if (length === 0) return decoded;
  const group = {
    id: longGroupId,
    notes: Array.from({ length }, (_, n) => ({
      id: `${longGroupId}-${n}`,
      staffPosition: pitchAt(n),
    })),
  };
  return {
    ...decoded,
    neumes: [
      ...decoded.neumes.slice(0, index + 1),
      group,
      ...decoded.neumes.slice(index + 1),
    ],
  };
}

/**
 * Median, 95th percentile, minimum, count, the share above 16 and 50 ms,
 * and the spread between series medians, for a list of series.
 */
export function summarizeSeries(seriesList) {
  const quantile = (sorted, q) =>
    sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  const all = seriesList.flat().sort((a, b) => a - b);
  const medians = seriesList
    .filter((s) => s.length)
    .map((s) =>
      quantile(
        [...s].sort((a, b) => a - b),
        0.5,
      ),
    );
  return {
    median: quantile(all, 0.5),
    p95: quantile(all, 0.95),
    min: all[0],
    n: all.length,
    series: medians.length,
    seriesSpread: medians.length
      ? Math.max(...medians) - Math.min(...medians)
      : 0,
    over16: all.filter((v) => v > 16).length / all.length,
    over50: all.filter((v) => v > 50).length / all.length,
  };
}
