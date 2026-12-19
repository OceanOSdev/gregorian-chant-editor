/**
 * Note-index groups of the extended Scandicus staircase (ADR 0024), after
 * Mocquereau, printed p. 152, Fig. 34: four notes are Pes + Pes; five notes are
 * Pes + Punctum + Pes. Each pair is the approved Podatus (joined, right stem);
 * a single index is the approved Punctum. Elements are not joined to each
 * other, so no ascending connector is implied between them. The grouping is
 * interval-independent: the reference shows one construction per count.
 *
 * Construction partitioning belongs to resolution (ADR 0030): the resolver
 * builds the staircase parts from this, and geometry draws those parts.
 * Rhythmic-sign placement still reads it by note count until it reads
 * construction facts (CN-4d).
 */
export function extendedScandicusElements(
  noteCount: number,
): readonly (readonly number[])[] {
  if (noteCount === 4)
    return [
      [0, 1],
      [2, 3],
    ];
  if (noteCount === 5) return [[0, 1], [2], [3, 4]];
  throw new Error('An extended Scandicus has four or five notes');
}
