import { classifyContour } from './classify-contour';
import { hasValidNoteForms } from './note-forms';
import { getMoraScope } from './mora';
import {
  hasValidLiquescence,
  isLiquescenceFor,
  liquescentFigure,
  liquescentFigureNames,
  type NeumeLiquescence,
} from './liquescence';
import {
  compoundDirectionalContours,
  fourNotes,
  isCompoundDirectionalKind,
  monotonicNotes,
  pesSubpunctisNotes,
  type CompoundDirectionalKind,
  type ChantDocument,
  type ChantNote,
  type ClivisNeume,
  groupNotes,
  type GroupNotes,
  type Neume,
  type NoteGroup,
  type PodatusNeume,
} from './chant-document';

export interface LocatedNote {
  neume: Neume;
  neumeIndex: number;
  note: ChantNote;
  noteIndex: number;
}

export interface LocatedNeume {
  neume: Neume;
  neumeIndex: number;
}

export function findNeume(
  document: ChantDocument,
  neumeId: string,
): LocatedNeume | null {
  const neumeIndex = document.neumes.findIndex((neume) => neume.id === neumeId);
  const neume = document.neumes[neumeIndex];

  return neume ? { neume, neumeIndex } : null;
}

export function findNote(
  document: ChantDocument,
  noteId: string,
): LocatedNote | null {
  for (const [neumeIndex, neume] of document.neumes.entries()) {
    const noteIndex = neume.notes.findIndex((note) => note.id === noteId);
    const note = neume.notes[noteIndex];

    if (note) {
      return { neume, neumeIndex, note, noteIndex };
    }
  }

  return null;
}

export function countNotes(neumes: readonly Neume[]): number {
  return neumes.reduce((count, neume) => count + neume.notes.length, 0);
}

/**
 * Defensively checks runtime cardinality and pitch order even though the
 * semantic interfaces express each supported neume with a tuple.
 */
export function isValidNeume(neume: Neume): boolean {
  if (
    neume.notes.some(
      (note) =>
        !note ||
        ('mora' in note && note.mora !== 1) ||
        ('episema' in note && note.episema !== true) ||
        ('verticalEpisema' in note && note.verticalEpisema !== true),
    )
  )
    return false;
  if (!hasValidNoteForms(neume)) return false;
  if (!hasValidLiquescence(neume)) return false;
  if (getMoraScope(neume) === null) return false;
  switch (neume.kind) {
    case 'torculus-resupinus':
    case 'porrectus-flexus':
    case 'scandicus-flexus':
    case 'climacus-resupinus':
      return hasCompoundContour(neume.kind, neume.notes);
    case 'pes-subpunctis': {
      const [first, apex, ...tail] = neume.notes;
      if (
        (neume.notes.length !== 4 && neume.notes.length !== 5) ||
        !first ||
        !apex ||
        first.staffPosition >= apex.staffPosition
      )
        return false;
      // The tail may end below, at or above the first note.
      return tail.every(
        (note, index) =>
          note.staffPosition <
          (index === 0 ? apex : tail[index - 1]).staffPosition,
      );
    }
    case 'bistropha':
    case 'tristropha':
      return (
        neume.notes.length === (neume.kind === 'bistropha' ? 2 : 3) &&
        neume.notes.every(
          (note) => note.staffPosition === neume.notes[0].staffPosition,
        )
      );
    case 'punctum':
      return neume.notes.length === 1 && Boolean(neume.notes[0]);
    case 'podatus':
    case 'clivis': {
      if (neume.notes.length !== 2) {
        return false;
      }

      const [firstNote, secondNote] = neume.notes;

      if (!firstNote || !secondNote) {
        return false;
      }

      return neume.kind === 'podatus'
        ? firstNote.staffPosition < secondNote.staffPosition
        : firstNote.staffPosition > secondNote.staffPosition;
    }
    case 'scandicus':
    case 'climacus': {
      // Exactly three, four or five notes (ADR 0024), strictly monotonic.
      const notes: readonly (ChantNote | undefined)[] = neume.notes;
      if (notes.length < 3 || notes.length > 5) return false;
      // Index every slot: array iteration helpers skip holes.
      for (let index = 0; index < notes.length; index++) {
        const note = notes[index];
        const previous = notes[index - 1];
        if (!note) return false;
        if (
          previous &&
          (neume.kind === 'scandicus'
            ? previous.staffPosition >= note.staffPosition
            : previous.staffPosition <= note.staffPosition)
        )
          return false;
      }
      return true;
    }
    case 'torculus': {
      if (neume.notes.length !== 3) {
        return false;
      }

      const [firstNote, secondNote, thirdNote] = neume.notes;

      return (
        Boolean(firstNote && secondNote && thirdNote) &&
        firstNote.staffPosition < secondNote.staffPosition &&
        secondNote.staffPosition > thirdNote.staffPosition
      );
    }
    case 'porrectus': {
      if (neume.notes.length !== 3) {
        return false;
      }

      const [firstNote, secondNote, thirdNote] = neume.notes;

      return (
        Boolean(firstNote && secondNote && thirdNote) &&
        firstNote.staffPosition > secondNote.staffPosition &&
        secondNote.staffPosition < thirdNote.staffPosition
      );
    }
  }
}

/**
 * Exactly four notes whose adjacent steps strictly follow the kind's contour
 * (ADR 0025). Nonadjacent pitches are unconstrained, as for Torculus and
 * Porrectus. Every slot is indexed so holes in malformed arrays fail.
 */
function hasCompoundContour(
  kind: CompoundDirectionalKind,
  notes: readonly (ChantNote | undefined)[],
): boolean {
  if (notes.length !== 4) return false;
  const contour = compoundDirectionalContours[kind];
  for (let index = 0; index < notes.length; index++) {
    const note = notes[index];
    if (!note) return false;
    const previous = notes[index - 1];
    const direction = contour[index - 1];
    if (
      previous &&
      direction !== undefined &&
      Math.sign(note.staffPosition - previous.staffPosition) !== direction
    )
      return false;
  }
  return true;
}

/** The neume of `kind` over exactly these notes, or null if they do not fit. */
function neumeOfKind(
  id: string,
  kind: Neume['kind'],
  notes: readonly ChantNote[],
): Neume | null {
  const [a, b, c, ...rest] = notes;
  switch (kind) {
    case 'punctum':
      return a && !b ? { id, kind, notes: [a] } : null;
    case 'podatus':
    case 'clivis':
    case 'bistropha':
      return a && b && !c ? { id, kind, notes: [a, b] } : null;
    case 'torculus':
    case 'porrectus':
    case 'tristropha':
      return a && b && c && !rest.length
        ? { id, kind, notes: [a, b, c] }
        : null;
    case 'scandicus':
    case 'climacus': {
      const tuple = monotonicNotes(notes);
      return tuple ? { id, kind, notes: tuple } : null;
    }
    case 'pes-subpunctis': {
      const tuple = pesSubpunctisNotes(notes);
      return tuple ? { id, kind, notes: tuple } : null;
    }
    case 'torculus-resupinus':
    case 'porrectus-flexus':
    case 'scandicus-flexus':
    case 'climacus-resupinus': {
      const tuple = fourNotes(notes);
      return tuple ? { id, kind, notes: tuple } : null;
    }
  }
}

/**
 * The current figure over exactly these notes, built as `{ id, kind, notes }`
 * with the kind's typed tuple, or `null` when no current kind has their
 * contour (ADR 0029, CN-2). Classification and construction only: the note
 * objects are used as given, no neume-level field is added, and validity
 * (forms, marks) is left to `isValidNeume` and editing policy to the caller.
 */
export function neumeOfContour(
  id: string,
  notes: readonly ChantNote[],
): Neume | null {
  const kind = classifyContour(notes);
  return kind && neumeOfKind(id, kind, notes);
}

// ---------------------------------------------------------------------------
// The CN-3 domain seam (CN-3 plan, sections 3.1-3.4). Additive in CN-3a.1:
// documents still store `Neume`, and no existing caller uses these yet.

/**
 * A fresh tuple of the same length over the mapped notes, mapped in order.
 * The length discriminates the tuple union, so this is total over inputs
 * that satisfy the bounded-tuple invariant (one to five slots). A figure's
 * mutable tuple is accepted as one, but it can break that invariant at run
 * time without a cast (`push`, `splice`), so the invariant error stays.
 */
function ownTuple(
  notes: GroupNotes,
  map: (note: ChantNote, index: number) => ChantNote = (note) => note,
): GroupNotes {
  switch (notes.length) {
    case 1:
      return [map(notes[0], 0)];
    case 2:
      return [map(notes[0], 0), map(notes[1], 1)];
    case 3:
      return [map(notes[0], 0), map(notes[1], 1), map(notes[2], 2)];
    case 4:
      return [
        map(notes[0], 0),
        map(notes[1], 1),
        map(notes[2], 2),
        map(notes[3], 3),
      ];
    case 5:
      return [
        map(notes[0], 0),
        map(notes[1], 1),
        map(notes[2], 2),
        map(notes[3], 3),
        map(notes[4], 4),
      ];
    default:
      // A tuple that broke the bounded-tuple invariant at run time: a
      // figure tuple grown or emptied in place, or a value behind a cast.
      throw new RangeError('A note group has one to five notes');
  }
}

/**
 * The figure with this authored appearance (ADR 0027), or null unless
 * `isLiquescenceFor(figure.kind, liquescence)`: undefined, and any value the
 * figure cannot carry, give null; nothing is dropped silently. Explicit
 * construction of exactly id, kind, notes and liquescence, over the figure's
 * own tuple (a figure-to-figure step). An ordinary appearance is expressed
 * by omitting the field, never by this function.
 */
export function withAppearance(
  figure: Neume,
  liquescence: NeumeLiquescence | undefined,
): PodatusNeume | ClivisNeume | null {
  if (!isLiquescenceFor(figure.kind, liquescence)) return null;
  if (figure.kind === 'podatus')
    return { id: figure.id, kind: 'podatus', notes: figure.notes, liquescence };
  if (figure.kind === 'clivis' && liquescence === 'diminutive')
    return { id: figure.id, kind: 'clivis', notes: figure.notes, liquescence };
  return null;
}

/** The group's figure of this kind, with its own appearance, if any. */
function figureOfKind(group: NoteGroup, kind: Neume['kind']): Neume | null {
  const figure = neumeOfKind(group.id, kind, group.notes);
  if (!figure) return null;
  return Object.hasOwn(group, 'liquescence')
    ? withAppearance(figure, group.liquescence)
    : figure;
}

/**
 * The classified figure of a group, or null when its contour has no current
 * figure or it has a `liquescence` property (an own `undefined` included)
 * that this figure cannot carry. Classification and typed construction only:
 * the result is NOT validated; forms, marks and mora are decided by
 * `isValidNeume` (use `validateGroup`). The figure has a fresh tuple over the
 * group's note objects.
 */
export function neumeFigure(group: NoteGroup): Neume | null {
  const kind = classifyContour(group.notes);
  return kind && figureOfKind(group, kind);
}

/**
 * Whether a figure's tuple satisfies the bounded-tuple invariant that
 * `groupOfFigure` requires: one to five slots. Commands check it before
 * converting a stored or supplied figure, so a tuple outside it (grown or
 * emptied in place with ordinary array methods, or behind a cast) is
 * rejected by the command's usual contract instead of throwing.
 */
export function hasGroupCardinality(figure: Neume): boolean {
  return figure.notes.length >= 1 && figure.notes.length <= 5;
}

/**
 * The stored form of a figure: its ID, a fresh tuple over the same note
 * objects, and its liquescence only when that is an own property (an own
 * `undefined` stays own, to be rejected by `validateGroup`). Never a `kind`.
 * Total over figures whose tuple satisfies the bounded-tuple invariant (one
 * to five slots); a tuple mutated past it throws a `RangeError`. NOT
 * validated: it drops the kind, so it does not even keep the figure's claim
 * about it (use `figureAs` for that).
 */
export function groupOfFigure(figure: Neume): NoteGroup {
  const group = { id: figure.id, notes: ownTuple(figure.notes) };
  return Object.hasOwn(figure, 'liquescence') && 'liquescence' in figure
    ? { ...group, liquescence: figure.liquescence }
    : group;
}

export type GroupRejection = 'unsupported-contour' | 'authored-notation';

export type GroupValidation =
  | { figure: Neume; rejection: null }
  | { figure: null; rejection: GroupRejection };

/**
 * The one group-level validity check: the group's figure when the group is
 * valid on its own merits, or why it has none. `unsupported-contour` when
 * no current figure has its contour; `authored-notation` when its appearance
 * does not fit that figure or `isValidNeume` rejects the figure. It knows no
 * intended or stored kind (use `figureAs`) and checks no IDs.
 */
export function validateGroup(group: NoteGroup): GroupValidation {
  const kind = classifyContour(group.notes);
  if (!kind) return { figure: null, rejection: 'unsupported-contour' };
  const figure = figureOfKind(group, kind);
  return figure && isValidNeume(figure)
    ? { figure, rejection: null }
    : { figure: null, rejection: 'authored-notation' };
}

/**
 * `validateGroup`, and the figure is the named one, for producers that carry
 * an intended or stored kind. Over the supported domain,
 * `figureAs(f.kind, groupOfFigure(f))` accepts exactly when `isValidNeume(f)`
 * does; `validateGroup` alone would accept a mistyped figure whose notes form
 * another valid figure.
 */
export function figureAs(kind: Neume['kind'], group: NoteGroup): Neume | null {
  const { figure } = validateGroup(group);
  return figure?.kind === kind ? figure : null;
}

/**
 * A one-to-one note mapping that keeps the group's ID, cardinality,
 * appearance and figure, over a fresh tuple. Null when the group has no
 * figure, without calling `map` (so `map` never sees a missing slot), or
 * when the mapped notes would classify differently: it never reclassifies.
 * Otherwise `map` is called once per note, in order. The result is a
 * CANDIDATE, not validated; the caller must call `validateGroup`.
 */
export function mapGroupNotes(
  group: NoteGroup,
  map: (note: ChantNote, index: number) => ChantNote,
): NoteGroup | null {
  const kind = classifyContour(group.notes);
  if (!kind) return null;
  const notes = ownTuple(group.notes, map);
  return classifyContour(notes) === kind ? { ...group, notes } : null;
}

const isRepeatedNoteKind = (kind: Neume['kind']) =>
  kind === 'bistropha' || kind === 'tristropha';

/**
 * Deletes one note and names the survivors' figure (ADR 0029, CN-1b).
 * `classifyContour` names the figure, this function applies editing policy,
 * and `validateGroup` builds and validates the survivors' group (CN-3a.4):
 *
 * - An unknown note ID changes nothing. Deleting a Punctum's note removes the
 *   neume (`null`).
 * - The result keeps the neume ID and the surviving note objects in order.
 *   It is built from the group `{ id, notes }`, so no neume-level field
 *   carries over: a liquescent pair's survivor is an ordinary Punctum (ADR
 *   0027 D5).
 * - The figure-level signature and the stored kind's part in the policy
 *   below stay until the CN-3d representation switch.
 * - A directional figure never reduces to a repeated-note one, so equal
 *   outer notes left by a Torculus or Porrectus reject the deletion.
 * - An unsupported contour, or a surviving form or mark that the result does
 *   not allow, rejects the deletion. Rejection returns the input itself.
 *
 * Equivalent to the pre-CN-1b branch-by-branch implementation over valid
 * neumes (`deletion-normalization.test.ts`).
 */
export function normalizeNeumeAfterNoteDeletion(
  neume: Neume,
  noteId: string,
): Neume | null {
  if (!neume.notes.some((note) => note.id === noteId)) return neume;
  const survivors = neume.notes.filter((note) => note.id !== noteId);
  if (!survivors.length) return null;
  const kind = classifyContour(survivors);
  if (!kind || (isRepeatedNoteKind(kind) && !isRepeatedNoteKind(neume.kind)))
    return neume;
  const notes = groupNotes(survivors);
  return (notes && validateGroup({ id: neume.id, notes }).figure) ?? neume;
}
/**
 * Lowercase descriptive name derived from the actual count: Pes subpunctis
 * by its traditional names, extended Scandicus/Climacus by their note count.
 */
export function neumeDisplayName(
  kind: Neume['kind'],
  noteCount: number,
): string {
  if (isCompoundDirectionalKind(kind)) return kind.replace('-', ' ');
  if (kind === 'pes-subpunctis')
    return noteCount === 5 ? 'pes subtripunctis' : 'pes subbipunctis';
  if ((kind === 'scandicus' || kind === 'climacus') && noteCount > 3)
    return `${noteCount === 5 ? 'five' : 'four'}-note ${kind}`;
  return kind;
}

/**
 * The derived appearance name for labels and announcements: the liquescent
 * figure when present (ADR 0027), otherwise the count-aware family name.
 */
export function neumeAppearanceName(neume: Neume): string {
  const figure = liquescentFigure(neume);
  return figure
    ? liquescentFigureNames[figure]
    : neumeDisplayName(neume.kind, neume.notes.length);
}

/**
 * Rebuilds a neume's own correlated tuple from mapped notes, so commands never
 * widen the Neume union or silently truncate a bounded family. Validation of
 * the mapped result remains the caller's responsibility.
 *
 * Neume-level fields (ADR 0027 liquescence) survive only where the branch
 * spreads `...neume`. Branches that rebuild `{ id, kind, notes }` carry no
 * neume field today; extending liquescence to those kinds must change them
 * first (guarded by liquescence tests).
 *
 * No production caller since CN-3a.2 (`mapGroupNotes` + `figureAs`); kept as
 * the reference side of the CN-3a.2 differential until CN-3a.4 removes it.
 */
export function mapNeumeNotes(
  neume: Neume,
  map: (note: ChantNote, index: number) => ChantNote,
): Neume | null {
  switch (neume.kind) {
    case 'torculus-resupinus':
    case 'porrectus-flexus':
    case 'scandicus-flexus':
    case 'climacus-resupinus': {
      // Rebuilt without neume fields: none exist on these kinds (ADR 0027).
      const notes = fourNotes(neume.notes.map(map));
      return notes ? { id: neume.id, kind: neume.kind, notes } : null;
    }
    case 'pes-subpunctis': {
      const notes = pesSubpunctisNotes(neume.notes.map(map));
      return notes ? { ...neume, notes } : null;
    }
    case 'scandicus':
    case 'climacus': {
      // Rebuilt without neume fields: none exist on these kinds (ADR 0027).
      const notes = monotonicNotes(neume.notes.map(map));
      return notes ? { id: neume.id, kind: neume.kind, notes } : null;
    }
    case 'punctum':
      return { ...neume, notes: [map(neume.notes[0], 0)] };
    case 'bistropha':
    case 'podatus':
    case 'clivis': {
      // Spread keeps a Podatus/Clivis liquescence (ADR 0027).
      const [a, b] = neume.notes;
      return { ...neume, notes: [map(a, 0), map(b, 1)] };
    }
    case 'tristropha':
    case 'torculus':
    case 'porrectus': {
      const [a, b, c] = neume.notes;
      return { ...neume, notes: [map(a, 0), map(b, 1), map(c, 2)] };
    }
  }
}

/**
 * Whether one constituent could take this note-level patch under the shared
 * validity rules, so controls derive availability from the same source as
 * commands, paste and decoding (ADR 0027 D7/D8).
 */
export function allowsNotePatch(
  neume: Neume,
  noteIndex: number,
  patch: Partial<Omit<ChantNote, 'id' | 'staffPosition'>>,
): boolean {
  if (!hasGroupCardinality(neume)) return false;
  const candidate = mapGroupNotes(groupOfFigure(neume), (note, index) =>
    index === noteIndex ? { ...note, ...patch } : note,
  );
  return Boolean(candidate && figureAs(neume.kind, candidate));
}
