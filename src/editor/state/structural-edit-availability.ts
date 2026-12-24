import { insertNoteInNeumeResult } from '../commands/insert-note-in-neume';
import { mergeNeumesResult } from '../commands/merge-neumes';
import { splitNeumeResult } from '../commands/split-neume';
import {
  isFreshId,
  type StructuralEditRejection,
} from '../commands/structural-neume-edit';
import { staffPosition, type ChantDocument } from '../domain/chant-document';
import { findNeume, findNote, groupAppearanceName } from '../domain/neume';
import { insertionRejectionMessage } from '../interaction/incremental-note-entry';
import type { EditorSelection } from './selection';

/**
 * Split and merge from the selected note (structural editing controls plan,
 * sections 3.1 and 5). Availability is the actual command, dry-run on the
 * current document; nothing here restates a musical rule. The messages
 * follow the operation (section 5.3) and are shared by the controls, the S
 * and J shortcuts and the session's commit-time revalidation.
 */
export type StructuralOperation = 'split' | 'merge';

/** A present control: `reason` is null when the command accepts. */
export interface SplitAvailability {
  groupId: string;
  reason: string | null;
}
export interface MergeAvailability {
  groupId: string;
  previousGroupId: string;
  reason: string | null;
}

/** Null where the plan omits the control (section 3.1). */
export interface StructuralEditAvailability {
  split: SplitAvailability | null;
  merge: MergeAvailability | null;
}

/** The commit request: the operands the control or shortcut was shown. */
export type StructuralEditRequest =
  | {
      operation: 'split';
      noteId: string;
      groupId: string;
      rightGroupId: string;
    }
  | {
      operation: 'merge';
      noteId: string;
      groupId: string;
      /** Null when the group had no previous group (a J refusal). */
      previousGroupId: string | null;
    };

export const firstNoteSplitMessage =
  'This is the first note of its group, so there is nothing to split before it.';
export const noPreviousGroupMessage =
  'This group has no previous group to merge with.';
export const staleSplitMessage = 'This group cannot be split here.';
export const staleMergeMessage = 'These groups cannot be merged.';

export function splitRejectionMessage(
  rejection: StructuralEditRejection | null,
): string {
  switch (rejection) {
    case 'invalid-position':
      return firstNoteSplitMessage;
    case 'liquescence':
      return 'A liquescent neume cannot be split.';
    case 'unsupported-contour':
      return 'Splitting here would leave notes that do not form a supported neume.';
    case 'authored-notation':
      return 'A form or mark in this group would not be valid after the split.';
    case 'accidental-ownership-transfer':
    case 'accidental-ownership-conflict':
    case 'accidental-placement':
    case 'accidental-pitch':
      return 'Splitting here would change a written accidental or its meaning.';
    default:
      return staleSplitMessage;
  }
}

/**
 * The merge reason. A structural boundary is explained from the document's
 * anchors on the right group, read only after the command refused; several
 * may be named, and no remedy is suggested.
 */
export function mergeRejectionMessage(
  document: ChantDocument,
  groupId: string,
  rejection: StructuralEditRejection | null,
): string {
  switch (rejection) {
    case 'structural-boundary': {
      const reasons = [
        document.syllables.some((s) => s.startsAtNeumeId === groupId) &&
          'A syllable begins at this group.',
        document.divisions.some((d) => d.beforeNeumeId === groupId) &&
          'A division separates this group from the previous one.',
        document.clefChanges.some((c) => c.beforeNeumeId === groupId) &&
          'A clef change separates this group from the previous one.',
      ].filter((reason) => typeof reason === 'string');
      return reasons.length ? reasons.join(' ') : staleMergeMessage;
    }
    case 'technical-limit':
      return "The merged group would exceed the editor's technical limit of 255 notes.";
    case 'liquescence':
      return 'A liquescent neume cannot be merged.';
    case 'unsupported-contour':
      return 'Together, these groups would not form a supported neume.';
    case 'authored-notation':
      return 'A form or mark in these groups would not be valid in the merged group.';
    case 'accidental-ownership-transfer':
    case 'accidental-ownership-conflict':
    case 'accidental-placement':
    case 'accidental-pitch':
      return 'Merging would change a written accidental or its meaning.';
    default:
      return staleMergeMessage;
  }
}

/** A deterministic ID that `isFreshId` accepts, for dry runs only. */
function placeholderId(document: ChantDocument): string {
  for (let n = 0; ; n++) {
    const id = `structural-edit-dry-run-${n}`;
    if (isFreshId(document, id)) return id;
  }
}

/**
 * Uncached availability for the note: Split unless it is its group's first
 * note, Merge unless the group is the document's first, each enabled exactly
 * when its command accepts. Null for a note that is not in the document.
 */
export function computeStructuralEditAvailability(
  document: ChantDocument,
  noteId: string,
): StructuralEditAvailability | null {
  const located = findNote(document, noteId);
  if (!located) return null;
  const { neume, neumeIndex, noteIndex } = located;
  let split: SplitAvailability | null = null;
  if (noteIndex > 0) {
    const result = splitNeumeResult(
      document,
      neume.id,
      noteId,
      placeholderId(document),
    );
    split = {
      groupId: neume.id,
      reason:
        result.document === document
          ? splitRejectionMessage(result.rejection)
          : null,
    };
  }
  const previous = document.neumes[neumeIndex - 1];
  let merge: MergeAvailability | null = null;
  if (previous) {
    const result = mergeNeumesResult(document, previous.id, neume.id);
    merge = {
      groupId: neume.id,
      previousGroupId: previous.id,
      reason:
        result.document === document
          ? mergeRejectionMessage(document, neume.id, result.rejection)
          : null,
    };
  }
  return { split, merge };
}

const cache = new WeakMap<
  ChantDocument,
  Map<string, StructuralEditAvailability | null>
>();

/**
 * `computeStructuralEditAvailability`, memoized on the immutable document
 * object and the note ID (plan, section 5.1), so hover, focus and unrelated
 * renders reuse the dry runs. It never authorizes an edit:
 * `resolveStructuralEdit` runs the command again at commit.
 */
export function structuralEditAvailability(
  document: ChantDocument,
  noteId: string,
): StructuralEditAvailability | null {
  let byNote = cache.get(document);
  if (!byNote) {
    byNote = new Map();
    cache.set(document, byNote);
  }
  if (!byNote.has(noteId))
    byNote.set(noteId, computeStructuralEditAvailability(document, noteId));
  return byNote.get(noteId) ?? null;
}

/**
 * The rejections `insertNoteInNeumeResult` reaches without using the pitch
 * (plan, section 5.2). Only these make **Insert note before / after**
 * unavailable; a rejected candidate pitch never does.
 */
export const pitchIndependentInsertionRejections: ReadonlySet<string> = new Set(
  ['invalid-document', 'missing-target', 'liquescence', 'technical-limit'],
);

export interface InsertionUnavailability {
  rejection: string;
  message: string;
}

/**
 * Uncached: the insertion command, dry-run at the end of the group at its
 * first note's own pitch (always within the staff), reporting only a
 * pitch-independent rejection, with insertion's message. Null when
 * insertion can be armed.
 */
export function computeInsertionUnavailability(
  document: ChantDocument,
  groupId: string,
): InsertionUnavailability | null {
  const group = findNeume(document, groupId)?.neume;
  const { rejection } = insertNoteInNeumeResult(document, groupId, null, {
    id: placeholderId(document),
    staffPosition: group?.notes[0].staffPosition ?? staffPosition(0),
  });
  return rejection && pitchIndependentInsertionRejections.has(rejection)
    ? { rejection, message: insertionRejectionMessage(rejection) }
    : null;
}

const insertionCache = new WeakMap<
  ChantDocument,
  Map<string, InsertionUnavailability | null>
>();

/** Memoized by the immutable document object and the group. */
export function insertionUnavailability(
  document: ChantDocument,
  groupId: string,
): InsertionUnavailability | null {
  let byGroup = insertionCache.get(document);
  if (!byGroup) {
    byGroup = new Map();
    insertionCache.set(document, byGroup);
  }
  if (!byGroup.has(groupId))
    byGroup.set(groupId, computeInsertionUnavailability(document, groupId));
  return byGroup.get(groupId) ?? null;
}

export type StructuralEditOutcome =
  | { kind: 'applied'; document: ChantDocument; announcement: string }
  | { kind: 'refused'; message: string };

/**
 * Commit-time revalidation of a request against the latest document and
 * selection (plan, sections 4 and 5.1). The request must still describe the
 * selected note in the group it was shown in, with the same previous group;
 * then the command itself decides. A refusal leaves the document as it is.
 */
export function resolveStructuralEdit(
  document: ChantDocument,
  selection: EditorSelection,
  request: StructuralEditRequest,
): StructuralEditOutcome {
  const stale =
    request.operation === 'split' ? staleSplitMessage : staleMergeMessage;
  if (selection.kind !== 'note' || selection.noteId !== request.noteId)
    return { kind: 'refused', message: stale };
  const located = findNote(document, request.noteId);
  if (!located || located.neume.id !== request.groupId)
    return { kind: 'refused', message: stale };
  const { neume, neumeIndex, noteIndex } = located;

  if (request.operation === 'split') {
    if (noteIndex === 0)
      return { kind: 'refused', message: firstNoteSplitMessage };
    const result = splitNeumeResult(
      document,
      neume.id,
      request.noteId,
      request.rightGroupId,
    );
    if (result.document === document)
      return {
        kind: 'refused',
        message: splitRejectionMessage(result.rejection),
      };
    const left = findNeume(result.document, neume.id)?.neume;
    const right = findNeume(result.document, request.rightGroupId)?.neume;
    return {
      kind: 'applied',
      document: result.document,
      announcement:
        left && right
          ? `Group split into ${groupAppearanceName(left)} and ${groupAppearanceName(right)}.`
          : 'Group split.',
    };
  }

  const previous = document.neumes[neumeIndex - 1];
  if (!previous) return { kind: 'refused', message: noPreviousGroupMessage };
  if (request.previousGroupId === null)
    return { kind: 'refused', message: stale };
  if (previous.id !== request.previousGroupId)
    return { kind: 'refused', message: stale };
  const result = mergeNeumesResult(document, previous.id, neume.id);
  if (result.document === document)
    return {
      kind: 'refused',
      message: mergeRejectionMessage(document, neume.id, result.rejection),
    };
  const merged = findNeume(result.document, previous.id)?.neume;
  return {
    kind: 'applied',
    document: result.document,
    announcement: merged
      ? `Groups merged into ${groupAppearanceName(merged)}.`
      : 'Groups merged.',
  };
}
