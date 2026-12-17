import type { ChantDocument, NoteGroup } from '../domain/chant-document';
import { oracleKind } from '../commands/structural-neume-test-support';

// CN-3d compatibility projection (CN-3 plan, CN-3c requirements 1 and 2).
// Through CN-3c a decoded document held kind-bearing figures, and the
// decoded-JSON hashes of `persistence-baseline-pins.test.ts` and the class-W
// comparisons with wire values were taken over that form. From CN-3d a
// decoded document holds kind-less groups, so those comparisons go through
// this projection, never through regenerated values.
//
// It is independent of the code under test: the kind comes from the test
// oracle (`oracleKind`, which tries every kind with the figure-level
// `isValidNeume`), not from the reader, the encoder, `neumeFigure` or
// `classifyContour`. The key order is the one the CN-3c reader built:
// `id`, `kind`, `notes`, then an own `liquescence`.

/** The figure-shaped form of a group, as the CN-3c reader decoded it. */
export function figureShapedGroup(group: NoteGroup): Record<string, unknown> {
  const kind = oracleKind(group.notes);
  if (!kind)
    throw new Error(`figureShapedGroup: '${group.id}' forms no figure`);
  return Object.hasOwn(group, 'liquescence')
    ? {
        id: group.id,
        kind,
        notes: group.notes,
        liquescence: group.liquescence,
      }
    : { id: group.id, kind, notes: group.notes };
}

/**
 * A decoded document in the figure-shaped form of CN-3c: every field and its
 * order unchanged, each group projected in place.
 */
export function figureShapedDocument(
  document: ChantDocument,
): Record<string, unknown> {
  return { ...document, neumes: document.neumes.map(figureShapedGroup) };
}
