import { reconcileAccidentalsResult } from '../domain/accidentals';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type Neume,
} from '../domain/chant-document';
import {
  findNeume,
  groupOfFigure,
  hasGroupCardinality,
  mapGroupNotes,
  figureAs,
} from '../domain/neume';

function moveNote(note: ChantNote, delta: number): ChantNote {
  return {
    ...note,
    staffPosition: staffPosition(note.staffPosition + delta),
  };
}

function moveNeumeVerticallyCandidate(
  document: ChantDocument,
  neumeId: string,
  delta: number,
): ChantDocument {
  if (!Number.isInteger(delta)) {
    throw new TypeError('Neume movement deltas must be integers');
  }

  if (delta === 0) {
    return document;
  }

  const locatedNeume = findNeume(document, neumeId);

  if (!locatedNeume) {
    return document;
  }

  const movedNeume = transposeNeume(locatedNeume.neume, delta);
  if (
    !movedNeume ||
    movedNeume.notes.some((n) => !Number.isSafeInteger(n.staffPosition))
  )
    return document;

  return {
    ...document,
    neumes: document.neumes.map((neume, index) =>
      index === locatedNeume.neumeIndex ? movedNeume : neume,
    ),
  };
}

/**
 * Translate every note, keeping the figure, its appearance and every note
 * identity. Null when the translated notes would not keep the classification
 * (`mapGroupNotes`) or would not be a valid figure of the declared kind
 * (`figureAs`, while figures are stored): callers reject, and never keep the
 * untransposed neume
 * (CN-3 plan, 2.7 item 10). An exact translation keeps the contour, so for a
 * valid neume only a sum beyond the safe-integer range can give null; a
 * result can still hold unsafe positions, which callers check.
 */
export function transposeNeume(neume: Neume, delta: number): Neume | null {
  if (!hasGroupCardinality(neume)) return null;
  const moved = mapGroupNotes(groupOfFigure(neume), (note) =>
    moveNote(note, delta),
  );
  return moved && figureAs(neume.kind, moved);
}

export function moveNeumeVerticallyResult(
  ...args: Parameters<typeof moveNeumeVerticallyCandidate>
) {
  return reconcileAccidentalsResult(
    args[0],
    moveNeumeVerticallyCandidate(...args),
  );
}

export function moveNeumeVertically(
  ...args: Parameters<typeof moveNeumeVerticallyCandidate>
): ChantDocument {
  return moveNeumeVerticallyResult(...args).document;
}
