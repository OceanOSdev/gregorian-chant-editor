import type { ChantDocument, NoteGroup } from '../domain/chant-document';
import {
  isLiquescenceFor,
  neumeLiquescence,
  type NeumeLiquescence,
} from '../domain/liquescence';
import {
  figureAs,
  findNeume,
  groupOfFigure,
  hasGroupCardinality,
} from '../domain/neume';

/**
 * Changes only a Podatus/Clivis neume-level appearance (ADR 0027). Undefined
 * restores the ordinary figure by removing the field. Unknown targets,
 * unchanged values and invalid results (unsupported value, quilisma, marks on
 * the second note) return the same document, so history and autosave skip
 * them. Neume/note IDs, pitches, marks, anchors and accidentals are untouched.
 */
export function updateNeumeLiquescence(
  document: ChantDocument,
  neumeId: string,
  liquescence: NeumeLiquescence | undefined,
): ChantDocument {
  const located = findNeume(document, neumeId);
  if (!located) return document;
  const { neume } = located;
  if (neumeLiquescence(neume) === liquescence) return document;
  if (liquescence !== undefined && !isLiquescenceFor(neume.kind, liquescence))
    return document;
  // A tuple outside one to five slots is rejected before conversion, which
  // would throw for it (the bounded-tuple invariant), as it was before.
  if (!hasGroupCardinality(neume)) return document;
  // The stored kind is the intended figure; the appearance is set, or omitted
  // to restore the ordinary figure (never an own `undefined`). `figureAs`
  // builds it through `withAppearance` and validates it (ADR 0027).
  const { liquescence: _previous, ...ordinary } = groupOfFigure(neume);
  const group: NoteGroup =
    liquescence === undefined ? ordinary : { ...ordinary, liquescence };
  const updated = figureAs(neume.kind, group);
  if (!updated) return document;
  return {
    ...document,
    neumes: document.neumes.map((n, index) =>
      index === located.neumeIndex ? updated : n,
    ),
  };
}
