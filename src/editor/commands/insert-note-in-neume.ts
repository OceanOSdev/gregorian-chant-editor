import { resolveEffectivePitches } from '../domain/accidentals';
import type {
  ChantDocument,
  ChantNote,
  StaffPosition,
} from '../domain/chant-document';
import { neumeLiquescence } from '../domain/liquescence';
import { findNeume, isValidNeume, neumeOfContour } from '../domain/neume';
import {
  finalizeStructuralEdit,
  isFreshId,
  rejectStructuralEdit,
  type StructuralEditRejection,
  type StructuralEditResult,
} from './structural-neume-edit';

/**
 * Inserts one new note into an existing neume (CN-2), before `beforeNoteId`,
 * or at the end when it is `null`. The neume keeps its ID and every existing
 * note object, and the group is reclassified (explicit repeated-note results
 * are allowed, D1). The new note is exactly `{ id, staffPosition }` (D6); its
 * ID comes from the interaction boundary. Existing forms and marks must stay
 * valid, a liquescent neume rejects (D4), and no accidental may change owner
 * (D2), placement or meaning. Rejection returns the input document itself.
 */
export function insertNoteInNeumeResult(
  document: ChantDocument,
  neumeId: string,
  beforeNoteId: string | null,
  note: { id: string; staffPosition: StaffPosition },
): StructuralEditResult {
  const reject = (rejection: StructuralEditRejection) =>
    rejectStructuralEdit(document, rejection);
  const pitches = resolveEffectivePitches(document);
  if (!pitches) return reject('invalid-document');
  const located = findNeume(document, neumeId);
  if (!located) return reject('missing-target');
  const { neume, neumeIndex } = located;
  const index =
    beforeNoteId === null
      ? neume.notes.length
      : neume.notes.findIndex((existing) => existing.id === beforeNoteId);
  if (index < 0) return reject('missing-target');
  if (!isFreshId(document, note.id)) return reject('invalid-id');
  // A clef never changes inside a neume: any member gives the governing offset.
  const offset = pitches.get(neume.notes[0].id)?.offset;
  if (offset === undefined) return reject('invalid-document');
  if (
    !Number.isSafeInteger(note.staffPosition) ||
    !Number.isSafeInteger(note.staffPosition + offset)
  )
    return reject('unsafe-pitch');
  if (neumeLiquescence(neume) !== undefined) return reject('liquescence');

  const inserted: ChantNote = {
    id: note.id,
    staffPosition: note.staffPosition,
  };
  const regrouped = neumeOfContour(neume.id, [
    ...neume.notes.slice(0, index),
    inserted,
    ...neume.notes.slice(index),
  ]);
  if (!regrouped) return reject('unsupported-contour');
  if (!isValidNeume(regrouped)) return reject('authored-notation');

  return finalizeStructuralEdit(
    document,
    pitches,
    {
      ...document,
      neumes: document.neumes.map((existing, i) =>
        i === neumeIndex ? regrouped : existing,
      ),
    },
    'fixed',
  );
}

export function insertNoteInNeume(
  ...args: Parameters<typeof insertNoteInNeumeResult>
): ChantDocument {
  return insertNoteInNeumeResult(...args).document;
}
