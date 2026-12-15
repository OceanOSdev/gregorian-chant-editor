import { resolveEffectivePitches } from '../domain/accidentals';
import type { ChantDocument } from '../domain/chant-document';
import { neumeLiquescence } from '../domain/liquescence';
import { findNeume, isValidNeume, neumeOfContour } from '../domain/neume';
import {
  finalizeStructuralEdit,
  rejectStructuralEdit,
  type StructuralEditRejection,
  type StructuralEditResult,
} from './structural-neume-edit';

/**
 * Explicitly merges a neume with the neume that immediately follows it
 * (CN-2). The merged group keeps the left ID and every note object, left
 * notes first; the right ID is retired. Nothing may be anchored on the right
 * neume (a syllable, division or clef change), so lyric membership and word
 * scope are unchanged. A liquescent operand rejects (D4). An accidental may
 * move only to its ADR 0021 canonical owner, with its identity, placement and
 * every existing pitch preserved (D3). No other command merges neumes.
 * Rejection returns the input document itself.
 */
export function mergeNeumesResult(
  document: ChantDocument,
  leftNeumeId: string,
  rightNeumeId: string,
): StructuralEditResult {
  const reject = (rejection: StructuralEditRejection) =>
    rejectStructuralEdit(document, rejection);
  const pitches = resolveEffectivePitches(document);
  if (!pitches) return reject('invalid-document');
  const left = findNeume(document, leftNeumeId);
  const right = findNeume(document, rightNeumeId);
  if (!left || !right) return reject('missing-target');
  if (left.neumeIndex === right.neumeIndex) return reject('invalid-position');
  if (right.neumeIndex !== left.neumeIndex + 1) return reject('not-adjacent');
  if (
    document.syllables.some((s) => s.startsAtNeumeId === rightNeumeId) ||
    document.divisions.some((d) => d.beforeNeumeId === rightNeumeId) ||
    document.clefChanges.some((c) => c.beforeNeumeId === rightNeumeId)
  )
    return reject('structural-boundary');
  if (
    neumeLiquescence(left.neume) !== undefined ||
    neumeLiquescence(right.neume) !== undefined
  )
    return reject('liquescence');

  const merged = neumeOfContour(leftNeumeId, [
    ...left.neume.notes,
    ...right.neume.notes,
  ]);
  if (!merged) return reject('unsupported-contour');
  if (!isValidNeume(merged)) return reject('authored-notation');

  return finalizeStructuralEdit(
    document,
    pitches,
    {
      ...document,
      neumes: [
        ...document.neumes.slice(0, left.neumeIndex),
        merged,
        ...document.neumes.slice(right.neumeIndex + 1),
      ],
    },
    'canonical',
  );
}

export function mergeNeumes(
  ...args: Parameters<typeof mergeNeumesResult>
): ChantDocument {
  return mergeNeumesResult(...args).document;
}
