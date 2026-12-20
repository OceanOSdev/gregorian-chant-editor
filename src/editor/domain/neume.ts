import { classifyContour } from './classify-contour';
import { allowedNoteForms, hasValidNoteForms } from './note-forms';
import {
  getMoraScope,
  moraChoices,
  resolveMoraScope,
  type GroupKind,
  type MoraChoice,
  type MoraScope,
} from './mora';
import { openGroupsActive } from './open-groups';
import {
  hasValidLiquescence,
  isLiquescenceFor,
  liquescentFigure,
  liquescentFigureNames,
  neumeLiquescence,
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
  groupNoteLimit,
  groupNotes,
  type GroupNotes,
  type Neume,
  type NoteGroup,
  type PodatusNeume,
} from './chant-document';

export interface LocatedNote {
  neume: NoteGroup;
  neumeIndex: number;
  note: ChantNote;
  noteIndex: number;
}

export interface LocatedNeume {
  neume: NoteGroup;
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

export function countNotes(neumes: readonly NoteGroup[]): number {
  return neumes.reduce((count, neume) => count + neume.notes.length, 0);
}

/**
 * Defensively checks runtime cardinality and pitch order even though the
 * semantic interfaces express each supported neume with a tuple.
 */
export function isValidNeume(neume: Neume): boolean {
  if (!hasWellFormedMarks(neume.notes)) return false;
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
 * Every note is present and each mark it has holds its one allowed value.
 * Shared by named figures (`isValidNeume`) and unnamed groups.
 */
function hasWellFormedMarks(notes: readonly (ChantNote | undefined)[]) {
  return !notes.some(
    (note) =>
      !note ||
      ('mora' in note && note.mora !== 1) ||
      ('episema' in note && note.episema !== true) ||
      ('verticalEpisema' in note && note.verticalEpisema !== true),
  );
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

// ---------------------------------------------------------------------------
// The CN-3 domain seam (CN-3 plan, sections 3.1-3.4). Documents store
// `NoteGroup`s; a figure is derived by `neumeFigure` and never stored.

/**
 * A fresh array of the same length over the mapped notes, mapped in order
 * and by index, so a missing slot of a malformed figure stays a missing
 * value rather than shortening the result (issue #163). A figure's mutable
 * tuple is accepted as group notes, but it can be emptied at run time
 * without a cast (`splice`), so the invariant error stays.
 */
function ownNotes(
  notes: readonly ChantNote[],
  map: (note: ChantNote, index: number) => ChantNote = (note) => note,
): GroupNotes {
  const [first, ...rest] = Array.from(notes, (note, index) => map(note, index));
  if (!notes.length)
    // Notes that broke the non-empty invariant at run time: a figure tuple
    // emptied in place, or a value behind a cast.
    throw new RangeError('A note group has at least one note');
  return [first, ...rest];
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
 * `groupOfFigure` requires: one to five slots, the bound of every named
 * figure (groups themselves have no such bound, ADR 0031). A producer that converts a
 * caller's figure (the typed insertion wrappers) checks it first, so a
 * figure tuple outside it (grown or emptied in place with ordinary array
 * methods, or behind a cast) is rejected by the producer's usual contract
 * instead of throwing. Group paths need no such check: a group's readonly
 * notes cannot leave the non-empty bound without a cast, and
 * `mapGroupNotes` and `validateGroup` check contour and length first (O14).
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
  if (!hasGroupCardinality(figure))
    throw new RangeError('A named figure has one to five notes');
  const group = { id: figure.id, notes: ownNotes(figure.notes) };
  return Object.hasOwn(figure, 'liquescence') && 'liquescence' in figure
    ? { ...group, liquescence: figure.liquescence }
    : group;
}

export type GroupRejection =
  'technical-limit' | 'unsupported-contour' | 'authored-notation';

/**
 * A valid group, with its figure when it has one (an unnamed group has
 * none, ADR 0031 decision 2), or why it is not valid.
 */
export type GroupValidation =
  | { figure: Neume | null; rejection: null }
  | { figure: null; rejection: GroupRejection };

/**
 * The one group-level validity check: whether the group is valid on its own
 * merits, with its figure when it has one, or why it is not. It knows no
 * intended or stored kind (use `figureAs`) and checks no IDs.
 *
 * With the activation switch off (`openGroupsActive`), exactly the named
 * validity of CN-3: `unsupported-contour` when no current figure has the
 * contour (more than five notes included); `authored-notation` when the
 * appearance does not fit that figure or `isValidNeume` rejects it.
 *
 * With it on (CN-5B-4): `technical-limit` above `groupNoteLimit` notes,
 * before any classification; a named figure is validated exactly as above;
 * any other contour is a valid unnamed group when its authored appearance
 * is allowed (CN-5A design, section 4), else `authored-notation`.
 * `unsupported-contour` is returned only for a group with no notes.
 *
 * In both states a group with no notes, which `GroupNotes` excludes and
 * only a cast can produce, has no contour and is `unsupported-contour`, so
 * it is never valid and never inside the domain (`hasAdmittedContour`).
 */
export function validateGroup(group: NoteGroup): GroupValidation {
  if (!group.notes.length)
    return { figure: null, rejection: 'unsupported-contour' };
  if (openGroupsActive && group.notes.length > groupNoteLimit)
    return { figure: null, rejection: 'technical-limit' };
  const kind = classifyContour(group.notes);
  if (!kind)
    return !openGroupsActive
      ? { figure: null, rejection: 'unsupported-contour' }
      : hasAllowedUnnamedAppearance(group)
        ? { figure: null, rejection: null }
        : { figure: null, rejection: 'authored-notation' };
  const figure = figureOfKind(group, kind);
  return figure && isValidNeume(figure)
    ? { figure, rejection: null }
    : { figure: null, rejection: 'authored-notation' };
}

/** Whether `validateGroup` accepts the group, named or not. */
export function isValidGroup(group: NoteGroup): boolean {
  return validateGroup(group).rejection === null;
}

/**
 * The authored appearance an unnamed group allows in the first version
 * (CN-5A design, sections 4.1 to 4.4): both episemata on any note, a mora
 * on the final note only, no note form and no liquescence (an own
 * `undefined` included, as for a figure that cannot carry it). The form and
 * mora rules are the unnamed rows (`null`) of the shared tables
 * (`allowedNoteForms`, `moraChoices`), which the editor's controls read too.
 * Every slot is indexed, so a missing note fails (array helpers skip holes;
 * issue #163 pins that `isValidNeume` does not, and it is left as it is).
 */
function hasAllowedUnnamedAppearance(group: NoteGroup): boolean {
  if (Object.hasOwn(group, 'liquescence')) return false;
  const count = group.notes.length;
  for (let index = 0; index < count; index++) {
    const note: ChantNote | undefined = group.notes[index];
    if (
      !note ||
      !hasWellFormedMarks([note]) ||
      ('form' in note &&
        !allowedNoteForms(null, index, count).some((f) => f === note.form))
    )
      return false;
  }
  // Every mark is now 1 or absent, so this is exactly "final note or none".
  return (
    resolveMoraScope(
      null,
      group.notes.map((note) => note.mora),
    ) !== null
  );
}

/**
 * The kind a group is described and ruled by: its figure's, or `null` for a
 * group with no figure. For a valid group, `null` means an unnamed group
 * (with the activation switch off, no valid group has it).
 */
export function groupKind(group: NoteGroup): GroupKind {
  return neumeFigure(group)?.kind ?? null;
}

/**
 * A group's descriptive name: the count-aware figure name, or for an
 * unnamed group its note count (CN-5A design, section 1.3), never a figure
 * name and never a fallback indication (ADR 0031 decision 8).
 */
export function groupDisplayName(kind: GroupKind, noteCount: number): string {
  return kind ? neumeDisplayName(kind, noteCount) : `${noteCount}-note group`;
}

/**
 * The derived appearance name of a group: its figure's
 * (`neumeAppearanceName`), or the unnamed group's name.
 */
export function groupAppearanceName(group: NoteGroup): string {
  const figure = neumeFigure(group);
  return figure
    ? neumeAppearanceName(figure)
    : groupDisplayName(null, group.notes.length);
}

/**
 * The mora choices of a group, from the shared table: its figure's row
 * (with its liquescence), exactly as before CN-5B-5, or the unnamed row for
 * a group that `validateGroup` accepts with no figure. Empty for any other
 * group with no figure, so a control or command offers nothing on it.
 */
export function groupMoraChoices(group: NoteGroup): readonly MoraChoice[] {
  const figure = neumeFigure(group);
  if (figure)
    return moraChoices(
      figure.kind,
      figure.notes.length,
      neumeLiquescence(figure),
    );
  return isValidGroup(group) ? moraChoices(null, group.notes.length) : [];
}

/**
 * The current mora scope of a group: its figure's (`getMoraScope`), or, for
 * a group that `validateGroup` accepts with no figure, the unnamed row's.
 * Null when the marks fit neither, so with the activation switch off a
 * group with no figure has none, exactly as before CN-5B-5.
 */
export function groupMoraScope(group: NoteGroup): MoraScope | null {
  const figure = neumeFigure(group);
  if (figure) return getMoraScope(figure);
  return isValidGroup(group)
    ? resolveMoraScope(
        null,
        group.notes.map((note) => note.mora),
      )
    : null;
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
 * appearance and classification, over a fresh array. Null when the group is
 * not one the domain admits by contour and length (`validateGroup` would
 * reject it for `unsupported-contour` or `technical-limit`), without calling
 * `map` (so `map` never sees a missing slot), or when the mapped notes would
 * classify differently: it never reclassifies, and an unnamed group stays
 * unnamed. With the activation switch off every admitted group has a
 * figure, exactly as before CN-5B-4. Otherwise `map` is called once per
 * note, in order. The result is built
 * explicitly from the ID, the mapped tuple and an own `liquescence` (an own
 * `undefined` stays own, to be rejected by `validateGroup`), so no other
 * own property, a stray `kind` included, is carried over (O13). The result
 * is a CANDIDATE, not validated; the caller must call `validateGroup`.
 */
export function mapGroupNotes(
  group: NoteGroup,
  map: (note: ChantNote, index: number) => ChantNote,
): NoteGroup | null {
  if (!hasAdmittedContour(group)) return null;
  const kind = classifyContour(group.notes);
  const notes = ownNotes(group.notes, map);
  if (classifyContour(notes) !== kind) return null;
  return Object.hasOwn(group, 'liquescence')
    ? { id: group.id, notes, liquescence: group.liquescence }
    : { id: group.id, notes };
}

/**
 * Whether the group's notes and length are inside the domain, whatever its
 * marks: every slot present (array helpers skip holes, so each is indexed),
 * and a named figure, or, with the activation switch on, an unnamed group
 * within the technical limit. With the switch off this is exactly "has a
 * figure", as before CN-5B-4, since `classifyContour` rejects a missing slot.
 */
function hasAdmittedContour(group: NoteGroup): boolean {
  for (let index = 0; index < group.notes.length; index++)
    if (!group.notes[index]) return false;
  const { rejection } = validateGroup(group);
  return rejection !== 'unsupported-contour' && rejection !== 'technical-limit';
}

/**
 * Deletes one note and returns the survivors' group (ADR 0029, CN-1b), as
 * amended by ADR 0031 decision 5. `validateGroup` validates the survivors'
 * group (CN-3a.4, CN-3d):
 *
 * - An unknown note ID changes nothing. Deleting a Punctum's note removes the
 *   neume (`null`).
 * - The result is the group `{ id, notes }`: the neume ID and the surviving
 *   note objects in order, built explicitly, so no neume-level field carries
 *   over: a liquescent pair's survivor is an ordinary Punctum (ADR 0027 D5).
 * - An input outside the domain by contour or length is returned unchanged.
 * - Survivors that form a valid group are the result, whatever the input's
 *   figure: equal outer notes left by a Torculus or Porrectus are a
 *   Bistropha (ADR 0031 decision 5 removed the directional-to-repeated
 *   rejection).
 * - Survivors that are not a valid group reject the deletion: a contour the
 *   domain does not admit, or a surviving form or mark that the result does
 *   not allow. Nothing is dropped to make it succeed. Rejection returns the
 *   input itself.
 */
export function normalizeNeumeAfterNoteDeletion(
  neume: NoteGroup,
  noteId: string,
): NoteGroup | null {
  if (!neume.notes.some((note) => note.id === noteId)) return neume;
  // A group outside the domain is returned unchanged (CN-3 plan, 4.1), before
  // any survivor is considered: even a deletion that leaves no survivor
  // (duplicate IDs) never removes it.
  if (!hasAdmittedContour(neume)) return neume;
  const notes = groupNotes(neume.notes.filter((note) => note.id !== noteId));
  if (!notes) return null;
  const group: NoteGroup = { id: neume.id, notes };
  return isValidGroup(group) ? group : neume;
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
 * Whether one constituent could take this note-level patch under the shared
 * validity rules, so controls derive availability from the same source as
 * commands, paste and decoding (ADR 0027 D7/D8).
 */
export function allowsNotePatch(
  neume: NoteGroup,
  noteIndex: number,
  patch: Partial<Omit<ChantNote, 'id' | 'staffPosition'>>,
): boolean {
  const candidate = mapGroupNotes(neume, (note, index) =>
    index === noteIndex ? { ...note, ...patch } : note,
  );
  return Boolean(candidate && isValidGroup(candidate));
}
