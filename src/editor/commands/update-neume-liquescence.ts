import type { ChantDocument, NoteGroup } from '../domain/chant-document';
import {
  isLiquescenceFor,
  neumeLiquescence,
  type NeumeLiquescence,
} from '../domain/liquescence';
import {
  findNeume,
  groupOfFigure,
  neumeFigure,
  validateGroup,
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
  // The derived figure names the allowed values. A group without a figure
  // has no appearance to change.
  const figure = neumeFigure(located.neume);
  if (!figure) return document;
  if (neumeLiquescence(figure) === liquescence) return document;
  if (liquescence !== undefined && !isLiquescenceFor(figure.kind, liquescence))
    return document;
  // The appearance is set, or omitted to restore the ordinary figure (never
  // an own `undefined`), over a fresh tuple of the same note objects. An
  // appearance never changes the classification, so `validateGroup` checks
  // the same figure with its new appearance (ADR 0027).
  const { liquescence: _previous, ...ordinary } = groupOfFigure(figure);
  const updated: NoteGroup =
    liquescence === undefined ? ordinary : { ...ordinary, liquescence };
  if (!validateGroup(updated).figure) return document;
  return {
    ...document,
    neumes: document.neumes.map((n, index) =>
      index === located.neumeIndex ? updated : n,
    ),
  };
}
