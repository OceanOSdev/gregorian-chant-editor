import { reconcileAccidentalsResult } from '../domain/accidentals';
import {
  staffPosition,
  type ChantDocument,
  type NoteGroup,
} from '../domain/chant-document';
import { findNote, isValidGroup, mapGroupNotes } from '../domain/neume';

export type StaffPositionDelta = -1 | 1;

/**
 * Why the moved note's group refuses a single-note move: the target staff
 * position is not a safe integer, or the move would change the group's
 * classification (`mapGroupNotes`), or the moved group is otherwise invalid.
 */
export type NoteMoveRefusal = 'staff-range' | 'reclassification' | 'invalid';

type NoteMovePlan =
  | { group: NoteGroup; refusal: null }
  | { group: null; refusal: NoteMoveRefusal };

function planNoteMove(
  locatedNote: NonNullable<ReturnType<typeof findNote>>,
  delta: StaffPositionDelta,
): NoteMovePlan {
  const target = locatedNote.note.staffPosition + delta;
  if (!Number.isSafeInteger(target))
    return { group: null, refusal: 'staff-range' };
  const movedNote = {
    ...locatedNote.note,
    staffPosition: staffPosition(target),
  };
  // A move keeps the figure explicitly: `mapGroupNotes` rejects a change of
  // classification and `validateGroup` validates the moved group. A move is
  // never a reclassification.
  const movedNeume = mapGroupNotes(locatedNote.neume, (note, index) =>
    index === locatedNote.noteIndex ? movedNote : note,
  );
  if (!movedNeume) return { group: null, refusal: 'reclassification' };
  return isValidGroup(movedNeume)
    ? { group: movedNeume, refusal: null }
    : { group: null, refusal: 'invalid' };
}

/**
 * The reason the move command refuses this move on the group's own terms,
 * or null when it does not (an unknown note, or a move it accepts). Used to
 * announce the actual cause of a refusal.
 */
export function noteMoveRefusal(
  document: ChantDocument,
  noteId: string,
  delta: StaffPositionDelta,
): NoteMoveRefusal | null {
  const locatedNote = findNote(document, noteId);
  return locatedNote ? planNoteMove(locatedNote, delta).refusal : null;
}

function moveNoteVerticallyCandidate(
  document: ChantDocument,
  noteId: string,
  delta: StaffPositionDelta,
): ChantDocument {
  const locatedNote = findNote(document, noteId);

  if (!locatedNote) {
    return document;
  }

  const movedNeume = planNoteMove(locatedNote, delta).group;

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
