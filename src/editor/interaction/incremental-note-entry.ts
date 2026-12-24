import { insertNeume } from '../commands/insert-neume';
import { insertNoteInNeumeResult } from '../commands/insert-note-in-neume';
import { writtenAccidentals } from '../domain/accidentals';
import {
  groupNoteLimit,
  staffPosition,
  type ChantDocument,
  type ScoreInsertionBoundary,
  type StaffPosition,
} from '../domain/chant-document';
import {
  deriveScoreOrder,
  scoreBoundaryAt,
  semanticIds,
} from '../domain/divisions';
import {
  findNeume,
  findNote,
  groupAppearanceName,
  validateGroup,
} from '../domain/neume';
import {
  getSystemNeumePlacement,
  staffEndX,
  staffPositionY,
  staffStartX,
  type ChantLayout,
  type ChantSystemLayout,
} from '../layout/layout-chant';
import { groupGeometryInput } from '../layout/horizontal-system-composition';
import { buildNeumeGeometry } from '../layout/neume-geometry';
import { selectionNeumeId, type EditorSelection } from '../state/selection';
import { resolveScoreSlot } from './resolve-score-slot';

/**
 * Mid-group insertion (structural editing controls plan, PR 2): the boundary
 * inside one group by stable identity. `beforeNoteId` is the right-hand
 * anchor, kept across insertions so a run lands in order; null is the
 * group's end.
 */
export interface NoteInsertion {
  groupId: string;
  beforeNoteId: string | null;
}

export interface NoteEntry {
  /** Invalidated on a mode change, failed first placement, or unrelated edit. */
  authority: object;
  /** Present only while inserting; ordinary Note entry never sets it. */
  insertion?: NoteInsertion;
  groupId: string | null;
  firstBoundary?: ScoreInsertionBoundary;
  nextGroup: boolean;
  boundary: ScoreInsertionBoundary;
  pitch: StaffPosition;
  feedback?: string;
}

export type EntryKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';
export type EntryAction =
  | { type: 'entry-next'; authority: object }
  | { type: 'entry-key'; authority: object; key: EntryKey }
  | {
      type: 'entry-place';
      shown: NoteEntry;
      next: boolean;
      target: EntryTarget | null;
      point?: EntryPoint;
      displayed?: { document: ChantDocument; layout: ChantLayout };
      ids: { groupId: string; noteId: string };
    };
export interface EntryPoint {
  x: number;
  y: number;
}
type EntryTarget = { pitch: StaffPosition } & (
  | { kind: 'append'; groupId: string }
  | { kind: 'start'; boundary: ScoreInsertionBoundary }
  | { kind: 'insert'; groupId: string; beforeNoteId: string | null }
);

/** Every route that would start a group while inserting gives this reason. */
export const insertionNewGroupMessage =
  'Inserting into a group. Press Escape to end insertion before starting a new group.';
/** The recovery rule's message when the boundary no longer exists. */
export const insertionEndedMessage =
  'Insertion ended: the insertion point no longer exists.';

/** The insertion boundary still names its group and, unless null, a note of it. */
export function insertionBoundaryValid(
  document: ChantDocument,
  insertion: NoteInsertion,
): boolean {
  const group = findNeume(document, insertion.groupId)?.neume;
  return (
    !!group &&
    (insertion.beforeNoteId === null ||
      group.notes.some((note) => note.id === insertion.beforeNoteId))
  );
}

/**
 * The insertion entry armed by **Insert note before** or **Insert note
 * after** on a note: the boundary is before that note, or before the next
 * one (null after the last), and the pitch starts at the note's own pitch.
 */
export function createInsertionEntry(
  document: ChantDocument,
  noteId: string,
  placement: 'before' | 'after',
): NoteEntry | null {
  const found = findNote(document, noteId);
  if (!found) return null;
  const { neume, note, noteIndex } = found;
  const beforeNoteId =
    placement === 'before' ? note.id : (neume.notes[noteIndex + 1]?.id ?? null);
  return {
    authority: {},
    groupId: neume.id,
    nextGroup: false,
    boundary: boundaryAfter(document, neume.id),
    pitch: boundedPitch(note.staffPosition),
    insertion: { groupId: neume.id, beforeNoteId },
  };
}

/** The boundary one note left or right within the group, clamped. */
function moveInsertion(
  document: ChantDocument,
  insertion: NoteInsertion,
  key: 'ArrowLeft' | 'ArrowRight',
): NoteInsertion {
  const notes = findNeume(document, insertion.groupId)?.neume.notes ?? [];
  const current =
    insertion.beforeNoteId === null
      ? notes.length
      : notes.findIndex((note) => note.id === insertion.beforeNoteId);
  if (current < 0) return insertion;
  const index = Math.max(
    0,
    Math.min(notes.length, current + (key === 'ArrowRight' ? 1 : -1)),
  );
  return index === current
    ? insertion
    : { ...insertion, beforeNoteId: notes[index]?.id ?? null };
}

function followingId(boundary: ScoreInsertionBoundary) {
  return (
    boundary.beforeClefId ?? boundary.beforeDivisionId ?? boundary.beforeNeumeId
  );
}

export function boundaryAfter(document: ChantDocument, id: string | null) {
  const order = deriveScoreOrder(document) ?? [];
  const index = id ? order.findIndex((item) => item.entity.id === id) : -1;
  return scoreBoundaryAt(order, index < 0 ? order.length : index + 1);
}

export function createNoteEntry(
  document: ChantDocument,
  selection: EditorSelection,
): NoteEntry {
  const note =
    selection.kind === 'note'
      ? findNote(document, selection.noteId)?.note
      : undefined;
  const groupId =
    selectionNeumeId(document, selection) ??
    (selection.kind === 'syllable'
      ? document.syllables.find((item) => item.id === selection.syllableId)
          ?.startsAtNeumeId
      : null);
  const group = groupId
    ? findNeume(document, groupId)?.neume
    : document.neumes.at(-1);
  const boundary = boundaryAfter(
    document,
    selection.kind === 'division'
      ? selection.divisionId
      : selection.kind === 'clef-change'
        ? selection.clefChangeId
        : (groupId ?? null),
  );
  return {
    authority: {},
    groupId: null,
    nextGroup: false,
    boundary,
    pitch: boundedPitch(
      note?.staffPosition ?? group?.notes.at(-1)?.staffPosition ?? 3,
    ),
  };
}

function boundedPitch(pitch: number) {
  return staffPosition(Math.max(-1, Math.min(7, pitch)));
}

export function moveEntryCursor(
  document: ChantDocument,
  entry: NoteEntry,
  key: EntryKey,
): NoteEntry {
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    return {
      ...entry,
      feedback: undefined,
      pitch: boundedPitch(entry.pitch + (key === 'ArrowUp' ? 1 : -1)),
    };
  }
  if (entry.insertion) {
    const insertion = moveInsertion(document, entry.insertion, key);
    return insertion === entry.insertion
      ? entry
      : { ...entry, authority: {}, feedback: undefined, insertion };
  }
  if (entry.groupId && !entry.nextGroup) return entry;
  const order = deriveScoreOrder(document) ?? [];
  const id = followingId(entry.boundary);
  const found =
    id === null
      ? order.length
      : order.findIndex((item) => item.entity.id === id);
  const index = Math.max(
    0,
    Math.min(order.length, found + (key === 'ArrowRight' ? 1 : -1)),
  );
  return {
    ...entry,
    authority: {},
    feedback: undefined,
    boundary: scoreBoundaryAt(order, index),
  };
}

export function entrySystem(layout: ChantLayout, groupId: string) {
  return layout.systems.find((system) =>
    system.neumes.some((neume) => neume.neumeId === groupId),
  );
}

function slotAt(
  layout: ChantLayout,
  boundary: ScoreInsertionBoundary,
  preferred?: ChantSystemLayout,
) {
  const match = (system: ChantSystemLayout) =>
    system.slots.find(
      (slot) => followingId(slot.boundary) === followingId(boundary),
    );
  if (preferred) {
    const slot = match(preferred);
    if (slot) return { slot, system: preferred };
  }
  for (const system of layout.systems) {
    const slot = match(system);
    if (slot) return { slot, system };
  }
  return null;
}

interface EntryPlacement {
  target: EntryTarget;
  system: ChantSystemLayout;
  caret: number | undefined;
  existing: ChantSystemLayout['neumes'][number] | undefined;
}

/**
 * The x of the insertion caret: in the gap before the anchor note (at its
 * left edge where the previous ink overlaps it), before the first note, or
 * after the last.
 */
function insertionCaretX(
  neume: ChantSystemLayout['neumes'][number],
  beforeNoteId: string | null,
) {
  const notes = neume.notes;
  const index =
    beforeNoteId === null
      ? notes.length
      : notes.findIndex((note) => note.noteId === beforeNoteId);
  const previous = notes[index - 1];
  const following = notes[index];
  if (!previous) return (following?.x ?? neume.bounds.x) - 4;
  const previousRight = previous.x + previous.width;
  if (!following) return previousRight + 4;
  return previousRight <= following.x
    ? (previousRight + following.x) / 2
    : following.x;
}

/**
 * Insertion resolves only inside its group's system: the pointer's height
 * chooses the pitch and never the boundary, and a point outside that system
 * has no candidate.
 */
function resolveInsertionPlacement(
  layout: ChantLayout,
  entry: NoteEntry,
  insertion: NoteInsertion,
  point?: EntryPoint,
): EntryPlacement | null {
  const system = entrySystem(layout, insertion.groupId);
  const existing = system?.neumes.find(
    (item) => item.neumeId === insertion.groupId,
  );
  if (!system || !existing) return null;
  const snapped = point
    ? getSystemNeumePlacement(point, 'punctum', system)
    : null;
  if (point && !snapped) return null;
  return {
    target: {
      kind: 'insert',
      groupId: insertion.groupId,
      beforeNoteId: insertion.beforeNoteId,
      pitch: snapped?.firstStaffPosition ?? entry.pitch,
    },
    system,
    caret: insertionCaretX(existing, insertion.beforeNoteId),
    existing,
  };
}

export function resolveEntryPlacement(
  document: ChantDocument,
  layout: ChantLayout,
  entry: NoteEntry,
  next: boolean,
  point?: EntryPoint,
): EntryPlacement | null {
  if (entry.insertion)
    return resolveInsertionPlacement(layout, entry, entry.insertion, point);
  const groupSystem = entry.groupId
    ? entrySystem(layout, entry.groupId)
    : undefined;
  if (entry.groupId && !groupSystem) return null;
  const freePoint =
    point && !entry.groupId && !entry.nextGroup
      ? resolveScoreSlot(layout, point)
      : null;
  const boundary =
    freePoint?.slot.boundary ??
    (entry.groupId && next && !entry.nextGroup
      ? boundaryAfter(document, entry.groupId)
      : entry.boundary);
  const start = !entry.groupId || next || entry.nextGroup;
  const slot =
    start && !freePoint ? slotAt(layout, boundary, groupSystem) : null;
  const system = freePoint
    ? layout.systems[freePoint.systemIndex]
    : (slot?.system ?? groupSystem);
  if (!system || (start && !freePoint && !slot)) return null;
  const snapped = point
    ? getSystemNeumePlacement(point, 'punctum', system)
    : null;
  if (point && (!snapped || (!entry.groupId && !entry.nextGroup && !freePoint)))
    return null;
  const pitch = snapped?.firstStaffPosition ?? entry.pitch;
  const target: EntryTarget =
    start || !entry.groupId
      ? { kind: 'start', boundary, pitch }
      : { kind: 'append', groupId: entry.groupId, pitch };
  return {
    target,
    system,
    caret: (freePoint?.slot ?? slot?.slot)?.x,
    existing:
      target.kind === 'append'
        ? system.neumes.find((item) => item.neumeId === target.groupId)
        : undefined,
  };
}

export function resolveEntryTarget(
  document: ChantDocument,
  layout: ChantLayout,
  entry: NoteEntry,
  next: boolean,
  point?: EntryPoint,
): EntryTarget | null {
  return (
    resolveEntryPlacement(document, layout, entry, next, point)?.target ?? null
  );
}

export function sameEntryPlacement(
  a: EntryPlacement | null,
  b: EntryPlacement | null,
): boolean {
  if (!a || !b) return a === b;
  if (
    a.system !== b.system ||
    a.caret !== b.caret ||
    a.target.pitch !== b.target.pitch
  )
    return false;
  if (a.target.kind === 'append') {
    return b.target.kind === 'append' && a.target.groupId === b.target.groupId;
  }
  if (a.target.kind === 'insert') {
    return (
      b.target.kind === 'insert' &&
      a.target.groupId === b.target.groupId &&
      a.target.beforeNoteId === b.target.beforeNoteId
    );
  }
  return (
    b.target.kind === 'start' &&
    followingId(a.target.boundary) === followingId(b.target.boundary)
  );
}

export function resolveEntryActivation(
  document: ChantDocument,
  layout: ChantLayout,
  entry: NoteEntry,
  action: Extract<EntryAction, { type: 'entry-place' }>,
) {
  const shown = action.target;
  if (!shown) return null;
  const current = resolveEntryTarget(
    document,
    layout,
    // Queued keyboard accepts keep the explicitly chosen pitch.
    action.point ? entry : { ...entry, pitch: shown.pitch },
    action.next,
    action.point,
  );
  if (!current || current.pitch !== shown.pitch) return null;
  if (shown.kind === 'insert') {
    return current.kind === 'insert' &&
      current.groupId === shown.groupId &&
      current.beforeNoteId === shown.beforeNoteId
      ? current
      : null;
  }
  if (current.kind === 'insert') return null;
  if (shown.kind === 'append') {
    return current.kind === 'append' && current.groupId === shown.groupId
      ? current
      : null;
  }
  if (action.shown.nextGroup && !entry.nextGroup) return null;
  if (action.next && !action.shown.nextGroup) {
    if (
      current.kind !== 'start' ||
      followingId(current.boundary) !== followingId(shown.boundary)
    )
      return null;
    // In one authorized sequence a start may advance the active group while
    // retaining the same following score item. Its presented source must
    // still be that group or a preceding group in the sequence.
    const source = action.shown.groupId;
    if (source && source !== entry.groupId) {
      const before = findNeume(document, source);
      const active = entry.groupId && findNeume(document, entry.groupId);
      if (!before || !active || before.neumeIndex >= active.neumeIndex)
        return null;
    }
    return current;
  }
  if (
    !action.shown.groupId &&
    !action.shown.nextGroup &&
    current.kind === 'append'
  ) {
    return entry.firstBoundary &&
      followingId(entry.firstBoundary) === followingId(shown.boundary)
      ? current
      : null;
  }
  return current.kind === 'start' &&
    followingId(current.boundary) === followingId(shown.boundary)
    ? current
    : null;
}

/**
 * The Note entry tool's single admission path: it appends through
 * `insertNoteInNeumeResult` (or starts a group through `insertNeume`) and
 * accepts exactly what the domain accepts, so the activation switch reaches
 * the tool only through `validateGroup` (CN-5B-7). The result is the group
 * with its figure, or null for a valid unnamed group. A rejection leaves the
 * document unchanged; the five-note message answers only the domain's
 * `unsupported-contour`, which a non-empty group receives only with open
 * groups inactive.
 */
export function evaluateNoteEntry(
  document: ChantDocument,
  target: EntryTarget,
  ids: { groupId: string; noteId: string },
) {
  const note = { id: ids.noteId, staffPosition: target.pitch };
  const groupId = target.kind === 'start' ? ids.groupId : target.groupId;
  const result =
    target.kind === 'insert'
      ? insertNoteInNeumeResult(document, groupId, target.beforeNoteId, note)
      : target.kind === 'append'
        ? insertNoteInNeumeResult(document, groupId, null, note)
        : {
            document: insertNeume(
              document,
              { id: groupId, notes: [note] },
              target.boundary,
            ),
            rejection: null,
          };
  const group = findNeume(result.document, groupId)?.neume;
  const validation = group && validateGroup(group);
  if (
    result.document === document ||
    !group ||
    validation?.rejection !== null
  ) {
    const before = findNeume(document, groupId)?.neume;
    if (target.kind === 'insert')
      return {
        ok: false as const,
        message: insertionRejectionMessage(result.rejection),
      };
    const message =
      result.rejection === 'unsupported-contour' &&
      before &&
      before.notes.length >= 5
        ? 'A group can hold up to five notes. Choose New group to continue.'
        : result.rejection === 'unsupported-contour'
          ? 'That pitch cannot extend this figure. Try another pitch or choose New group.'
          : result.rejection === 'technical-limit'
            ? `This group has reached the editor's technical limit of ${groupNoteLimit} notes.`
            : result.rejection?.startsWith('accidental')
              ? 'That pitch would change the written accidental or its meaning. Try another pitch or choose New group.'
              : result.rejection === 'authored-notation' ||
                  result.rejection === 'liquescence'
                ? 'The existing notation prevents that extension. Try another pitch or choose New group.'
                : 'This pitch could not be placed. Check the entry target and try again.';
    return { ok: false as const, message };
  }
  return {
    ok: true as const,
    document: result.document,
    group,
    figure: validation?.figure ?? null,
  };
}

/**
 * Insertion's own wording (plan, section 5.3): its remedies are another
 * pitch or position, never New group. Ordinary Note entry's messages are
 * unchanged.
 */
export function insertionRejectionMessage(rejection: string | null): string {
  if (rejection === 'technical-limit')
    return `This group has reached the editor's technical limit of ${groupNoteLimit} notes.`;
  if (rejection === 'liquescence')
    return 'A note cannot be inserted into a liquescent neume.';
  if (rejection === 'unsupported-contour')
    return 'That pitch here would not form a supported neume. Try another pitch or position.';
  if (rejection === 'authored-notation')
    return 'The existing notation does not allow a note here. Try another pitch or position.';
  if (rejection?.startsWith('accidental'))
    return 'That pitch would change a written accidental or its meaning. Try another pitch.';
  if (rejection === 'unsafe-pitch')
    return 'That pitch is beyond the supported staff range.';
  return 'This note could not be inserted. Try again.';
}

export function previewNoteEntry(
  document: ChantDocument,
  layout: ChantLayout,
  entry: NoteEntry,
  next: boolean,
  point?: EntryPoint,
) {
  const placement = resolveEntryPlacement(document, layout, entry, next, point);
  return placement && renderNoteEntryPreview(document, entry, placement);
}

export function renderNoteEntryPreview(
  document: ChantDocument,
  entry: NoteEntry,
  { target, system, caret, existing }: EntryPlacement,
) {
  const ids = new Set([
    ...semanticIds(document),
    ...document.divisions.map((division) => division.id),
  ]);
  const scratchId = (base: string) => {
    while (ids.has(base)) base += '-';
    return base;
  };
  const result = evaluateNoteEntry(document, target, {
    groupId: scratchId('entry-preview-group'),
    noteId: scratchId('entry-preview-note'),
  });
  const staff = system.staffLines[0];
  const left = (staff?.x1 ?? staffStartX) + 3;
  const right = (staff?.x2 ?? staffEndX) - 3;
  const origin = existing?.bounds.x ?? caret ?? left;
  let geometry = null;
  if (result.ok) {
    const { group, figure } = result;
    const input = groupGeometryInput(group, figure);
    const accidentals = (writtenAccidentals(result.document) ?? [])
      .filter((sign) => sign.location.neume.id === group.id)
      .map((sign) => ({
        kind: sign.entity.kind,
        staffPosition: sign.owner.degree - sign.location.offset,
        noteIndex: sign.entity.placement ? sign.location.noteIndex : null,
      }));
    const buildAt = (x: number) =>
      buildNeumeGeometry(
        input.kind,
        input.staffPositions,
        x,
        system.bottomStaffY,
        input.modifiers,
        accidentals,
      );
    geometry = buildAt(origin);
    const { x, width } = geometry.bounds;
    const containedX = Math.max(left, Math.min(right - width, x));
    if (containedX !== x) geometry = buildAt(origin + containedX - x);
  }
  return {
    systemIndex: system.index,
    caret,
    pitchY: staffPositionY(target.pitch, system.bottomStaffY),
    pitch: target.pitch,
    geometry,
    message: result.ok ? null : result.message,
    location: entryLocation(
      document,
      target.kind === 'start'
        ? { ...entry, nextGroup: true, boundary: target.boundary }
        : entry,
    ),
  };
}

/** "Inserting into the torculus before note 2", or "… after note 3". */
export function insertionLocation(
  document: ChantDocument,
  insertion: NoteInsertion,
) {
  const group = findNeume(document, insertion.groupId)?.neume;
  if (!group) return 'Insertion point unavailable';
  const index =
    insertion.beforeNoteId === null
      ? -1
      : group.notes.findIndex((note) => note.id === insertion.beforeNoteId);
  return (
    'Inserting into the ' +
    groupAppearanceName(group) +
    (index < 0
      ? ' after note ' + group.notes.length
      : ' before note ' + (index + 1))
  );
}

export function entryLocation(document: ChantDocument, entry: NoteEntry) {
  if (entry.insertion) return insertionLocation(document, entry.insertion);
  const order = deriveScoreOrder(document) ?? [];
  if (entry.groupId && !entry.nextGroup) {
    return (
      'Appending to group ' +
      (document.neumes.findIndex((group) => group.id === entry.groupId) + 1)
    );
  }
  const id = followingId(entry.boundary);
  const item = order.find((candidate) => candidate.entity.id === id);
  if (item?.type === 'clef')
    return 'Before ' + item.entity.clef.type.toUpperCase() + ' clef';
  if (item?.type === 'division')
    return 'Before ' + item.entity.kind + ' division';
  return item
    ? 'Before group ' +
        (document.neumes.findIndex((group) => group.id === id) + 1)
    : 'End of score';
}
