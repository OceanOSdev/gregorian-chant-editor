import { entryAppearance, entryNoteCount } from '../state/editor-tool';
import { deriveScoreOrder, scoreBoundaryAt } from '../domain/divisions';
import { figureAs } from '../domain/neume';
import {
  createNeumeEntryPitches,
  entryLiquescence,
  semanticNeumeKind,
} from '../neume-entry-pitches';
import type { EditorSelection } from '../state/selection';
import { insertNeume } from '../commands/insert-neume';
import { resolveToolbarNeumeInsertion } from '../commands/resolve-toolbar-neume-insertion';
import {
  groupNotes,
  staffPosition,
  type ScoreInsertionBoundary,
  type ChantDocument,
  type NoteForm,
  type NoteGroup,
} from '../domain/chant-document';
import type { GraphicalNeumeKind } from '../layout/layout-chant';
import type { ResolvedGraphicalNeumePlacement } from './resolve-graphical-neume-placement';

/**
 * IDs allocated once at the interaction boundary. Three IDs cover every
 * three-note entry; the longest entry variants (Pes subtripunctis and the
 * five-note Scandicus/Climacus) need five. Extra IDs are unused.
 */
export interface InsertionIds {
  neumeId: string;
  noteIds: readonly [string, string, string, ...string[]];
}

type Insertion = {
  [K in GraphicalNeumeKind]: Pick<
    Extract<ResolvedGraphicalNeumePlacement, { kind: K }>,
    'kind' | 'staffPositions' | 'insertionIndex' | 'boundary'
  >;
}[GraphicalNeumeKind];

/**
 * Browser-allocated IDs enter once; this bridge is safe to replay in a reducer.
 * The tool names the intended figure (its semantic kind and liquescent
 * appearance, ADR 0027): the entry group is checked with `figureAs`, so
 * pitches or forms that do not form that figure are rejected, never inserted
 * as another figure (CN-3a.3).
 */
export function insertEditorNeume(
  document: ChantDocument,
  insertion: Insertion,
  ids: InsertionIds,
  form?: NoteForm,
): ChantDocument {
  const { kind, staffPositions } = insertion;
  // Several tools share a semantic kind with different sizes (Scandicus,
  // Climacus, Pes subpunctis), and `figureAs` checks only the kind: a pitch
  // count other than the tool's own is rejected, never truncated or inserted
  // as another variant of the kind.
  if (staffPositions.length !== entryNoteCount(kind)) return document;
  // Never generate or reuse IDs here; too few supplied IDs is a no-op.
  if (ids.noteIds.length < staffPositions.length) return document;
  const appearance = entryAppearance(kind, form);
  const notes = groupNotes(
    staffPositions.map((position, index) => ({
      ...appearance[index],
      id: ids.noteIds[index],
      staffPosition: staffPosition(position),
    })),
  );
  if (!notes) return document;
  const liquescence = entryLiquescence(kind);
  const group: NoteGroup = liquescence
    ? { id: ids.neumeId, notes, liquescence }
    : { id: ids.neumeId, notes };
  const figure = figureAs(semanticNeumeKind(kind), group);
  return figure ? insertNeume(document, figure, insertion.boundary) : document;
}

const toolbarFallbackPitches = {
  'pes-subbipunctis': 2,
  'pes-subtripunctis': 2,
  'scandicus-4': 2,
  'scandicus-5': 2,
  'climacus-4': 4,
  'climacus-5': 4,
  bistropha: 2,
  tristropha: 2,
  punctum: 2,
  podatus: 2,
  epiphonus: 2,
  'augmentative-pes': 2,
  clivis: 3,
  cephalicus: 3,
  scandicus: 2,
  torculus: 2,
  climacus: 3,
  porrectus: 3,
  'torculus-resupinus': 2,
  'porrectus-flexus': 3,
  'scandicus-flexus': 2,
  'climacus-resupinus': 4,
} satisfies Record<GraphicalNeumeKind, number>;

/** Resolve toolbar pitches and contours from a musical selection. */
export function resolveEditorToolbarInsertion(
  document: ChantDocument,
  selection: EditorSelection,
  kind: GraphicalNeumeKind,
  explicitBoundary?: ScoreInsertionBoundary,
): Insertion | null {
  const boundary = resolveToolbarNeumeInsertion(
    document,
    selection,
    staffPosition(toolbarFallbackPitches[kind]),
  );
  if (!boundary) return null;
  const insertionIndex = boundary.insertionIndex;
  const beforeNeumeId = document.neumes[insertionIndex]?.id ?? null;
  // Contextual I inserts immediately after its neume, before punctuation there.
  // A selected division requires the visible before/after control.
  if (
    (selection.kind === 'division' || selection.kind === 'clef-change') &&
    !explicitBoundary
  )
    return null;
  const order = deriveScoreOrder(document);
  if (!order) return null;
  const firstAtBoundary = order.findIndex(
    (item) =>
      (item.type !== 'neume' && item.entity.beforeNeumeId === beforeNeumeId) ||
      (item.type === 'neume' && item.entity.id === beforeNeumeId),
  );
  const scoreBoundary =
    explicitBoundary ??
    scoreBoundaryAt(
      order,
      selection.kind === 'none' ||
        selection.kind === 'clef' ||
        firstAtBoundary < 0
        ? order.length
        : firstAtBoundary,
    );
  return {
    ...createNeumeEntryPitches(kind, boundary.referenceStaffPosition),
    boundary: scoreBoundary,
    insertionIndex,
  };
}

/** Resolve a division-relative control intent against the current document. */
export function resolveDivisionSideBoundary(
  document: ChantDocument,
  id: string,
  side: 'before' | 'after',
): ScoreInsertionBoundary | null {
  const division = document.divisions.find((d) => d.id === id);
  if (!division) return null;
  const order = deriveScoreOrder(document);
  if (!order) return null;
  const index = order.findIndex((item) => item.entity.id === id);
  return scoreBoundaryAt(order, index + (side === 'after' ? 1 : 0));
}
