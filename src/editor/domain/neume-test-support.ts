/**
 * Test-only fixture constructors for document inputs (CN-3 plan, section 8,
 * CN-3c). Not imported by production code. A test value is classified by
 * the subject it feeds, and each constructor serves one class:
 *
 * - `fixtureNeume`: a VALID neume entering a document (class G). The named
 *   figure stays visible at the call site and is checked.
 * - `uncheckedGroup`: a MALFORMED neume that a subject must receive as it is
 *   (class X). No validity check, so the subject, not the constructor,
 *   decides the outcome.
 * - `wireDocument`: the kind-bearing wire form of a valid in-memory document
 *   (class W), for historical-version inputs that `encodeDocument` cannot
 *   produce.
 *
 * Figure-level subjects (class F: `isValidNeume`, the rule tables, geometry
 * builders, classification oracles) keep their figures, malformed or not,
 * and use none of these.
 *
 * While `ChantDocument` stores kind-bearing figures (until CN-3d), the
 * constructors return that representation; CN-3d changes `fixtureNeume` and
 * `uncheckedGroup` to return `NoteGroup`, and their call sites stay as they
 * are.
 */
import {
  groupNotes,
  type ChantDocument,
  type ChantNote,
  type Neume,
  type NoteGroup,
} from './chant-document';
import { classifyContour } from './classify-contour';
import { figureAs, groupOfFigure } from './neume';

/**
 * A valid neume of the named figure, for class G. Throws unless the notes
 * and appearance form exactly that figure under `figureAs` (contour, forms,
 * marks, mora and appearance), so a fixture can never enter a document
 * invalid or as another figure. Note IDs are not checked: they are a
 * document-level property. The result has a fresh tuple over the given
 * note objects.
 */
export function fixtureNeume(
  kind: Neume['kind'],
  id: string,
  notes: readonly ChantNote[],
  liquescence?: NoteGroup['liquescence'],
): Neume {
  const tuple = groupNotes(notes);
  const figure =
    tuple &&
    figureAs(
      kind,
      liquescence === undefined
        ? { id, notes: tuple }
        : { id, notes: tuple, liquescence },
    );
  if (!figure)
    throw new Error(
      `fixtureNeume: '${id}' is not a valid ${kind}${liquescence ? ` (${liquescence})` : ''}`,
    );
  return figure;
}

/**
 * A malformed neume, exactly as given, for class X: no check of contour,
 * forms, marks, mora or appearance, and the given note objects and array.
 * Never use it for a valid input (use `fixtureNeume`).
 *
 * Transitional (until CN-3d): the stored representation still needs a kind,
 * and this builder takes none, so it stores the notes' classified contour,
 * which is the figure a group subject derives after CN-3d. A note list with
 * no classified contour throws: in the current representation it would need
 * an invented kind, and such an input is decided per test instead (class
 * M). The one documented cast: the value need not satisfy any figure type.
 */
export function uncheckedGroup(
  id: string,
  notes: readonly ChantNote[],
  liquescence?: NoteGroup['liquescence'],
): Neume {
  const kind = classifyContour(notes);
  if (!kind)
    throw new Error(`uncheckedGroup: '${id}' has no classified contour`);
  return {
    id,
    kind,
    notes,
    ...(liquescence === undefined ? {} : { liquescence }),
  } as unknown as Neume;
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
 * The wire form of a valid in-memory document: every other field as it is,
 * and each neume as `{ id, kind, notes, liquescence? }` with the kind of its
 * validated figure, over copies of its notes, so that editing the wire data
 * never edits the document. Throws for a neume that is not valid. For class
 * W inputs at historical versions: the caller sets the envelope version and
 * removes or edits what that version lacks.
 *
 * It names the figure with the same classification the reader checks a
 * stored kind against, so it cannot test kind agreement; that is the
 * subject of literal wire neumes (`stored-kind-boundary.test.ts`). While
 * figures are stored (until CN-3d) the figure must also be the stored kind.
 */
export function wireDocument(document: ChantDocument): WireDocument {
  return {
    ...document,
    neumes: document.neumes.map((neume) => {
      const figure = figureAs(neume.kind, groupOfFigure(neume));
      if (!figure)
        throw new Error(`wireDocument: '${neume.id}' is not a valid neume`);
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
