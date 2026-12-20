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
  type NoteGroup,
} from '../domain/chant-document';
import { classifyContour } from '../domain/classify-contour';
import { semanticIds } from '../domain/divisions';
import { validateGroup, type GroupRejection } from '../domain/neume';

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
  /**
   * A resulting group would exceed the technical limit on notes per group
   * (`groupNoteLimit`). A resource bound, not a rule of notation; only
   * possible with the activation switch on.
   */
  | 'technical-limit'
  /** No current kind has the resulting contour (activation switch off). */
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
 * The authored appearance that the `liquescence` precondition reads (CN-2
 * D-decisions): the group's own value when its contour is a Podatus or
 * Clivis, as `neumeLiquescence` read it from the stored kind before CN-3d.
 * Equal to `group.liquescence` for every valid group.
 */
export function regroupedLiquescence(
  group: NoteGroup,
): NoteGroup['liquescence'] {
  const kind = classifyContour(group.notes);
  return kind === 'podatus' || kind === 'clivis'
    ? group.liquescence
    : undefined;
}

export type RegroupResult =
  | { group: NoteGroup; rejection: null }
  | { group: null; rejection: GroupRejection };

/**
 * A regrouped neume, or why it is not valid (CN-3a.4, CN-3d, CN-5B-4): the
 * notes become the group `{ id, notes }` with no appearance, and
 * `validateGroup` validates it, named or not. No notes or a missing slot
 * have no contour (`unsupported-contour`), as before; with the activation
 * switch off, so has any group of more than five notes.
 */
export function regroup(
  id: string,
  notes: readonly ChantNote[],
): RegroupResult {
  const tuple = groupNotes(notes);
  if (!tuple) return { group: null, rejection: 'unsupported-contour' };
  const group: NoteGroup = { id, notes: tuple };
  const { rejection } = validateGroup(group);
  return rejection ? { group: null, rejection } : { group, rejection: null };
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
