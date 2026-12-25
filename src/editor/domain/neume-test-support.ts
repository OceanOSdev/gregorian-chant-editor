/**
 * Test-only fixture constructors for document inputs (CN-3 plan, section 8,
 * CN-3c and CN-3d). Not imported by production code. A test value is
 * classified by the subject it feeds, and each constructor serves one class:
 *
 * - `fixtureNeume`: a VALID group entering a document (class G). The named
 *   figure stays visible at the call site and is checked.
 * - `uncheckedGroup`: a MALFORMED group that a subject must receive as it is
 *   (class X). No validity check, so the subject, not the constructor,
 *   decides the outcome.
 * - `wireDocument`: the kind-bearing wire form of a valid in-memory document
 *   (class W), for historical-version inputs that `encodeDocument` cannot
 *   produce; `v10Text` serializes it as a version 10 file, as the v10 writer
 *   wrote it until CN-5B-8.
 *
 * Figure-level subjects (class F: `isValidNeume`, the rule tables, geometry
 * builders, classification oracles) keep their figures, malformed or not,
 * and use none of these.
 */
import {
  groupNotes,
  type ChantDocument,
  type ChantNote,
  type Neume,
  type NoteGroup,
} from './chant-document';
import { figureAs, neumeFigure, validateGroup } from './neume';

/**
 * A valid group of the named figure, for class G. Throws unless the notes
 * and appearance form exactly that figure under `figureAs` (contour, forms,
 * marks, mora and appearance), so a fixture can never enter a document
 * invalid or as another figure. Note IDs are not checked: they are a
 * document-level property. The result is the stored group `{ id, notes,
 * liquescence? }`, with no kind, over a fresh tuple of the given note
 * objects.
 */
export function fixtureNeume(
  kind: Neume['kind'],
  id: string,
  notes: readonly ChantNote[],
  liquescence?: NoteGroup['liquescence'],
): NoteGroup {
  const tuple = groupNotes(notes);
  const group: NoteGroup | null =
    tuple &&
    (liquescence === undefined
      ? { id, notes: tuple }
      : { id, notes: tuple, liquescence });
  if (!group || !figureAs(kind, group))
    throw new Error(
      `fixtureNeume: '${id}' is not a valid ${kind}${liquescence ? ` (${liquescence})` : ''}`,
    );
  return group;
}

/**
 * A malformed group, exactly as given, for class X: no check of cardinality,
 * holes, contour, forms, marks, mora or appearance, and the given note
 * objects and array (so an empty, six-note or sparse list is expressible).
 * It stores no kind. Never use it for a valid input (use `fixtureNeume`).
 * The one documented cast: the value need not satisfy the bounded tuple.
 */
export function uncheckedGroup(
  id: string,
  notes: readonly ChantNote[],
  liquescence?: NoteGroup['liquescence'],
): NoteGroup {
  return (liquescence === undefined
    ? { id, notes }
    : { id, notes, liquescence }) as unknown as NoteGroup;
}

/**
 * A note as the native format stores it: wire data, not a domain value, and
 * mutable like any parsed payload.
 */
export interface WireNote {
  id: string;
  staffPosition: number;
  form?: string;
  mora?: number;
  episema?: boolean;
  verticalEpisema?: boolean;
}

/** A neume as the native format stores it, with its kind (class W). */
export interface WireNeume {
  id: string;
  kind: string;
  notes: WireNote[];
  liquescence?: string;
}

/** A native document body: the in-memory fields, with wire neumes. */
export type WireDocument = Omit<ChantDocument, 'neumes'> & {
  neumes: WireNeume[];
};

/**
 * The wire form of a valid in-memory document. Each group becomes a fresh
 * `{ id, kind, notes, liquescence? }` with the kind of its validated figure
 * (`validateGroup`), over fresh copies of its notes, so editing a wire neume
 * or note never edits the document. Every other field is the document's own
 * value, shared by reference, not copied: editing the accidentals,
 * syllables, divisions, clef changes or clef of the result edits the
 * document's. Throws for a group that is not valid. For class W inputs at
 * historical versions: the caller sets the envelope version and removes or
 * edits what that version lacks.
 *
 * It names the figure with the same classification the reader checks a
 * stored kind against, so it cannot test kind agreement; that is the
 * subject of literal wire neumes (`stored-kind-boundary.test.ts`).
 */
export function wireDocument(document: ChantDocument): WireDocument {
  return {
    ...document,
    neumes: document.neumes.map((group) => {
      const { figure } = validateGroup(group);
      if (!figure)
        throw new Error(`wireDocument: '${group.id}' is not a valid neume`);
      const notes = figure.notes.map((note) => ({ ...note }));
      return 'liquescence' in figure
        ? {
            id: figure.id,
            kind: figure.kind,
            notes,
            liquescence: figure.liquescence,
          }
        : { id: figure.id, kind: figure.kind, notes };
    }),
  };
}

/**
 * The canonical version 10 text of a valid in-memory document of named
 * figures (class W): the envelope and indentation of the native writer, over
 * `wireDocument`. The writer has written v11 alone since CN-5B-8, so legacy
 * reader inputs are built here. The caller may set another legacy version
 * and remove what that version lacks.
 */
export function v10Text(document: ChantDocument): string {
  return JSON.stringify(
    {
      format: 'gregorian-chant-editor',
      version: 10,
      document: wireDocument(document),
    },
    null,
    2,
  );
}

/**
 * The derived figure of a group, for assertions that read its kind or apply
 * a figure-level rule (names, liquescence, mora) to a stored group. Throws
 * for a group with no figure, so an assertion never reads an absent kind.
 */
export function figureOf(group: NoteGroup): Neume {
  const figure = neumeFigure(group);
  if (!figure) throw new Error(`figureOf: '${group.id}' has no figure`);
  return figure;
}

/**
 * The kind of a stored group's derived figure, for expected results that
 * used to read a stored kind (CN-3d); undefined for no group or a group with
 * no figure, which never equals an expected kind.
 */
export function kindOf(
  group: NoteGroup | null | undefined,
): Neume['kind'] | undefined {
  return group ? neumeFigure(group)?.kind : undefined;
}

/**
 * Why `actual` is not the stored form of `figure`, or null when it is. From
 * CN-3d a command that stores a figure (a typed insertion wrapper) stores a
 * new group, so an expected `toBe(figure)` becomes this check: the same ID;
 * own keys exactly `id`, `notes` and, when the figure has one, `liquescence`
 * with the same value; the same note objects in order; and the intended
 * kind, as the kind of the group's derived figure. The expectation is the
 * figure itself, never the subject's output.
 */
export function storedFormMismatch(
  actual: NoteGroup | null | undefined,
  figure: Neume,
): string | null {
  if (!actual) return 'no group';
  if (actual.id !== figure.id) return `ID ${actual.id}`;
  const keys = Object.keys(figure)
    .filter((key) => key !== 'kind')
    .sort()
    .join();
  if (Object.keys(actual).sort().join() !== keys)
    return `own keys ${Object.keys(actual).sort().join()}`;
  if (
    Object.hasOwn(figure, 'liquescence') &&
    Reflect.get(actual, 'liquescence') !== Reflect.get(figure, 'liquescence')
  )
    return 'liquescence';
  if (
    actual.notes.length !== figure.notes.length ||
    actual.notes.some((note, index) => note !== figure.notes[index])
  )
    return 'note objects';
  const kind = kindOf(actual);
  return kind === figure.kind ? null : `kind ${kind}`;
}
