import { reconcileAccidentalsResult } from '../domain/accidentals';
import { staffPosition, type ChantDocument } from '../domain/chant-document';
import {
  findNote,
  groupOfFigure,
  hasGroupCardinality,
  mapGroupNotes,
  figureAs,
} from '../domain/neume';

export type StaffPositionDelta = -1 | 1;

function moveNoteVerticallyCandidate(
  document: ChantDocument,
  noteId: string,
  delta: StaffPositionDelta,
): ChantDocument {
  const locatedNote = findNote(document, noteId);

  if (!locatedNote) {
    return document;
  }

  const movedNote = {
    ...locatedNote.note,
    staffPosition: staffPosition(locatedNote.note.staffPosition + delta),
  };
  if (!Number.isSafeInteger(movedNote.staffPosition)) return document;
  if (!hasGroupCardinality(locatedNote.neume)) return document;
  // A move keeps the figure explicitly: `mapGroupNotes` rejects a change of
  // classification and `figureAs` keeps the declared kind while figures are
  // stored (until CN-3d). A move is never a reclassification.
  const moved = mapGroupNotes(
    groupOfFigure(locatedNote.neume),
    (note, index) => (index === locatedNote.noteIndex ? movedNote : note),
  );
  const movedNeume = moved && figureAs(locatedNote.neume.kind, moved);

  if (!movedNeume) {
    return document;
  }

  return {
    ...document,
    neumes: document.neumes.map((neume, index) =>
      index === locatedNote.neumeIndex ? movedNeume : neume,
    ),
  };
}

export function moveNoteVerticallyResult(
  ...args: Parameters<typeof moveNoteVerticallyCandidate>
) {
  return reconcileAccidentalsResult(
    args[0],
    moveNoteVerticallyCandidate(...args),
  );
}

export function moveNoteVertically(
  ...args: Parameters<typeof moveNoteVerticallyCandidate>
): ChantDocument {
  return moveNoteVerticallyResult(...args).document;
}
