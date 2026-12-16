import {
  canonicalBOwner,
  hasValidAccidentals,
  pitchContexts,
  type EffectivePitch,
  resolveEffectivePitches,
} from '../domain/accidentals';
import {
  groupNotes,
  type ChantAccidental,
  type ChantDocument,
  type ChantNote,
} from '../domain/chant-document';
import { semanticIds } from '../domain/divisions';
import { validateGroup, type GroupValidation } from '../domain/neume';

/**
 * Why a structural neume command (CN-2) left the document unchanged. The
 * first failing check names the reason, in the order listed here.
 */
export type StructuralEditRejection =
  /** The input's score order or effective pitches cannot be resolved. */
  | 'invalid-document'
  /** A named neume or note is absent, or the note is not in the named neume. */
  | 'missing-target'
  /** An empty split part, or a merge of a neume with itself. */
  | 'invalid-position'
  /** A fresh ID is blank, not a string, or already used. */
  | 'invalid-id'
  /** The inserted position, or its degree under the governing clef, is not a safe integer. */
  | 'unsafe-pitch'
  /** Merge operands are not consecutive neumes. */
  | 'not-adjacent'
  /** A syllable, division or clef change is anchored on the right neume. */
  | 'structural-boundary'
  /** A participating neume is liquescent (D4). */
  | 'liquescence'
  /** No current kind has the resulting contour. */
  | 'unsupported-contour'
  /** A form or mora that the resulting group does not allow. */
  | 'authored-notation'
  /** A sign's canonical owner would move where that is not permitted (D2). */
  | 'accidental-ownership-transfer'
  /** Two signs would share one owner. */
  | 'accidental-ownership-conflict'
  /** An authored placement would become invalid (D5). */
  | 'accidental-placement'
  /** An existing note's degree or alteration would change, or not resolve. */
  | 'accidental-pitch';

export interface StructuralEditResult {
  /** The input document itself whenever `rejection` is not null. */
  document: ChantDocument;
  rejection: StructuralEditRejection | null;
}

export function rejectStructuralEdit(
  document: ChantDocument,
  rejection: StructuralEditRejection,
): StructuralEditResult {
  return { document, rejection };
}

/**
 * The validated figure of a regrouped neume, or why it has none (CN-3a.4):
 * the notes become a group with this ID and no appearance, and
 * `validateGroup` classifies and validates it. No notes, more than five or
 * a missing slot have no current figure (`unsupported-contour`), as before.
 */
export function regroup(
  id: string,
  notes: readonly ChantNote[],
): GroupValidation {
  const tuple = groupNotes(notes);
  return tuple
    ? validateGroup({ id, notes: tuple })
    : { figure: null, rejection: 'unsupported-contour' };
}

/** A fresh ID: a non-blank string used by no semantic entity or division. */
export function isFreshId(document: ChantDocument, id: string): boolean {
  return (
    typeof id === 'string' &&
    id.trim().length > 0 &&
    !semanticIds(document).includes(id) &&
    !document.divisions.some((division) => division.id === id)
  );
}

/**
 * Accidental ownership a structural edit may change: none (`fixed`, insert
 * and split, D2), or only to the ADR 0021 canonical owner (`canonical`,
 * merge, D3).
 */
export type AccidentalOwnership = 'fixed' | 'canonical';

/**
 * Finalizes a regrouped candidate without accidental repair (CN-2 plan,
 * section 5, approach B). Each sign keeps its ID, kind and placement; only
 * a permitted canonical owner change is applied, through `canonicalBOwner`.
 * The result must then satisfy `hasValidAccidentals` as it stands, and every
 * note of `before` must keep its effective degree and alteration. Otherwise
 * `before` itself is returned with the reason.
 *
 * `beforePitches` is `resolveEffectivePitches(before)`, already resolved by
 * the command's precondition.
 */
export function finalizeStructuralEdit(
  before: ChantDocument,
  beforePitches: ReadonlyMap<string, EffectivePitch>,
  candidate: ChantDocument,
  ownership: AccidentalOwnership,
): StructuralEditResult {
  const reject = (rejection: StructuralEditRejection) =>
    rejectStructuralEdit(before, rejection);
  const contexts = pitchContexts(candidate);
  if (!contexts) return reject('accidental-pitch');

  const owners: string[] = [];
  for (const accidental of candidate.accidentals) {
    // A valid input's owners survive regrouping as B notes, so a missing
    // canonical owner means the input was not valid.
    const owner = canonicalBOwner(contexts, accidental.ownerNoteId);
    if (!owner) return reject('invalid-document');
    owners.push(owner.note.id);
  }
  if (
    ownership === 'fixed' &&
    candidate.accidentals.some(
      (accidental, index) => owners[index] !== accidental.ownerNoteId,
    )
  )
    return reject('accidental-ownership-transfer');
  if (new Set(owners).size !== owners.length)
    return reject('accidental-ownership-conflict');

  const changed = candidate.accidentals.some(
    (accidental, index) => owners[index] !== accidental.ownerNoteId,
  );
  const final: ChantDocument = changed
    ? {
        ...candidate,
        accidentals: candidate.accidentals.map(
          (accidental, index): ChantAccidental =>
            owners[index] === accidental.ownerNoteId
              ? accidental
              : { ...accidental, ownerNoteId: owners[index] },
        ),
      }
    : candidate;
  if (!hasValidAccidentals(final)) return reject('accidental-placement');

  const afterPitches = resolveEffectivePitches(final);
  if (!afterPitches) return reject('accidental-pitch');
  for (const [noteId, pitch] of beforePitches) {
    const now = afterPitches.get(noteId);
    if (
      !now ||
      now.degree !== pitch.degree ||
      now.alteration !== pitch.alteration
    )
      return reject('accidental-pitch');
  }
  return { document: final, rejection: null };
}
