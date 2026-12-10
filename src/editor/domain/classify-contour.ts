import type { ChantNote, Neume } from './chant-document';

/**
 * The current kind named by each supported adjacent-direction signature
 * (ADR 0029, CN-1a). Between adjacent notes the direction is ascending
 * (`+`), descending (`-`) or equal (`=`); a single note has the empty
 * signature. Of the 121 signatures for one to five notes, these 19 are
 * supported. The table is not derived from the validator: agreement with
 * `isValidNeume` is proved by `classify-contour.test.ts`.
 */
const kindBySignature: ReadonlyMap<string, Neume['kind']> = new Map([
  ['', 'punctum'],
  ['+', 'podatus'],
  ['-', 'clivis'],
  ['=', 'bistropha'],
  ['++', 'scandicus'],
  ['--', 'climacus'],
  ['+-', 'torculus'],
  ['-+', 'porrectus'],
  ['==', 'tristropha'],
  ['+++', 'scandicus'],
  ['---', 'climacus'],
  ['+--', 'pes-subpunctis'],
  ['++-', 'scandicus-flexus'],
  ['+-+', 'torculus-resupinus'],
  ['-+-', 'porrectus-flexus'],
  ['--+', 'climacus-resupinus'],
  ['++++', 'scandicus'],
  ['----', 'climacus'],
  ['+---', 'pes-subpunctis'],
]);

const maxClassifiedNotes = 5;

/**
 * Names the current neume kind whose contour these notes have, or `null`
 * when no current kind has it.
 *
 * Classification, not validity: only staff positions are read, so forms,
 * marks and liquescence cannot affect the result, and a classified neume may
 * still be invalid. `isValidNeume` remains the validity authority.
 *
 * Contract (CN plan, "Input contract"): every `StaffPosition` that
 * `staffPosition()` constructs, including integers beyond
 * `Number.MAX_SAFE_INTEGER`. Positions are compared, never subtracted, so
 * large integers keep their represented order. An explicit `undefined` entry
 * returns `null`. A sparse array (legal TypeScript, as `new Array(2)`, but
 * outside the semantic domain) also returns `null`, independently of
 * `isValidNeume`, which does not yet reject every sparse array (issue #163).
 * Non-integer positions are outside the contract and have no specified
 * result. Never throws on its contract; never mutates its input.
 */
export function classifyContour(
  notes: readonly Pick<ChantNote, 'staffPosition'>[],
): Neume['kind'] | null {
  if (notes.length === 0 || notes.length > maxClassifiedNotes) return null;
  // Index every slot: array iteration helpers skip holes.
  const slots: readonly (Pick<ChantNote, 'staffPosition'> | undefined)[] =
    notes;
  let signature = '';
  for (let index = 0; index < slots.length; index++) {
    const note = slots[index];
    if (!note) return null;
    const previous = slots[index - 1];
    if (!previous) continue;
    if (note.staffPosition > previous.staffPosition) signature += '+';
    else if (note.staffPosition < previous.staffPosition) signature += '-';
    else signature += '=';
  }
  return kindBySignature.get(signature) ?? null;
}
