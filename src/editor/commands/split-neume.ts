import { resolveEffectivePitches } from '../domain/accidentals';
import type { ChantDocument } from '../domain/chant-document';
import { findNeume } from '../domain/neume';
import {
  finalizeStructuralEdit,
  isFreshId,
  regroup,
  regroupedLiquescence,
  rejectStructuralEdit,
  type StructuralEditRejection,
  type StructuralEditResult,
} from './structural-neume-edit';

/**
 * Splits a neume immediately before `rightFirstNoteId` (CN-2). The left part
 * keeps the neume ID; the right part takes the fresh `rightNeumeId` and is
 * placed directly after it. Every note object and the note order are kept,
 * each part is classified and validated on its own, and nothing is anchored
 * on the new neume, so it belongs to the left part's syllable. A liquescent
 * neume rejects (D4) and no accidental may change owner (D2). This is a
 * semantic group boundary, not an engraving partition. Rejection returns the
 * input document itself.
 */
export function splitNeumeResult(
  document: ChantDocument,
  neumeId: string,
  rightFirstNoteId: string,
  rightNeumeId: string,
): StructuralEditResult {
  const reject = (rejection: StructuralEditRejection) =>
    rejectStructuralEdit(document, rejection);
  const pitches = resolveEffectivePitches(document);
  if (!pitches) return reject('invalid-document');
  const located = findNeume(document, neumeId);
  if (!located) return reject('missing-target');
  const { neume, neumeIndex } = located;
  const boundary = neume.notes.findIndex(
    (note) => note.id === rightFirstNoteId,
  );
  if (boundary < 0) return reject('missing-target');
  if (boundary === 0) return reject('invalid-position');
  if (!isFreshId(document, rightNeumeId)) return reject('invalid-id');
  if (regroupedLiquescence(neume) !== undefined) return reject('liquescence');

  const leftPart = regroup(neume.id, neume.notes.slice(0, boundary));
  const rightPart = regroup(rightNeumeId, neume.notes.slice(boundary));
  // Either part's contour decides first, then either part's notation. The
  // parts are shorter than the input, so neither exceeds the technical limit
  // unless the input already did.
  const rejections = [leftPart.rejection, rightPart.rejection];
  for (const rejection of ['unsupported-contour', 'technical-limit'] as const)
    if (rejections.includes(rejection)) return reject(rejection);
  const left = leftPart.group;
  const right = rightPart.group;
  if (!left || !right) return reject('authored-notation');

  return finalizeStructuralEdit(
    document,
    pitches,
    {
      ...document,
      neumes: [
        ...document.neumes.slice(0, neumeIndex),
        left,
        right,
        ...document.neumes.slice(neumeIndex + 1),
      ],
    },
    'fixed',
  );
}

export function splitNeume(
  ...args: Parameters<typeof splitNeumeResult>
): ChantDocument {
  return splitNeumeResult(...args).document;
}
