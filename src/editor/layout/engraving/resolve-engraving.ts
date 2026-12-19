import type {
  Neume,
  NoteAppearance,
  NoteForm,
  StaffPosition,
} from '../../domain/chant-document';
import { allowedNoteForms, isNoteForm } from '../../domain/note-forms';
import { extendedScandicusElements } from '../neumes/scandicus-extended';
import {
  geometryKindFor,
  semanticGeometryKind,
  type GeometryKind,
} from '../neumes/shared';
import type {
  EngravingConstruction,
  EngravingElement,
  EngravingPart,
  EngravingProfile,
  Junction,
  SpecializedConstruction,
} from './engraving-construction';

/**
 * What the geometry dispatcher reads today: the figure key (liquescence
 * included), the pitches and the authored appearance.
 */
export interface EngravingRequest {
  readonly figure: GeometryKind;
  readonly positions: readonly StaffPosition[];
  readonly appearance: readonly NoteAppearance[];
}

export function engravingRequestFor(figure: Neume): EngravingRequest {
  return {
    figure: geometryKindFor(figure),
    positions: figure.notes.map((note) => note.staffPosition),
    appearance: figure.notes,
  };
}

function element(
  kind: EngravingElement,
  start: number,
  count: number,
  junction?: Junction,
): EngravingPart {
  return junction
    ? { notes: { start, count }, junction, type: 'element', element: kind }
    : { notes: { start, count }, type: 'element', element: kind };
}

function construction(
  profile: EngravingProfile,
  parts: readonly [EngravingPart, ...EngravingPart[]],
): EngravingConstruction {
  return { profile, parts, lyricAnchor: 'first-part' };
}

function whole(
  profile: EngravingProfile,
  kind: SpecializedConstruction,
  count: number,
): EngravingConstruction {
  return construction(profile, [
    { notes: { start: 0, count }, type: 'specialized', construction: kind },
  ]);
}

/**
 * The approved construction of a valid figure (ADR 0030). Pure and
 * transposition-invariant. Precedence follows the geometry dispatcher:
 * liquescence, then an authored form, then the contour.
 *
 * The request is assumed to come from a valid figure; validation belongs to
 * `isValidNeume` and `validateGroup`. The resolver keeps the dispatcher's own
 * guards (authored forms, three-note pitch count) and their messages, but it
 * does not validate malformed requests comprehensively: a request outside
 * the contract may throw or may resolve to a construction that does not fit
 * it.
 */
export function resolveEngraving({
  figure,
  positions,
  appearance,
}: EngravingRequest): EngravingConstruction {
  const count = positions.length;
  switch (figure) {
    // Liquescent figures exclude authored forms (ADR 0027 D8).
    case 'epiphonus':
    case 'cephalicus':
    case 'augmentative-pes':
      return whole(figure, figure, count);
  }
  const kind = semanticGeometryKind(figure);
  const form = authoredForm(kind, count, appearance);
  if (form) return authoredConstruction(kind, form, count);
  switch (kind) {
    case 'punctum':
    case 'podatus':
    case 'clivis':
    case 'porrectus':
    case 'climacus':
      return construction(kind, [element(kind, 0, count)]);
    case 'bistropha':
    case 'tristropha':
      return {
        profile: 'repeated-heads',
        parts: [
          element('punctum', 0, 1),
          ...positions
            .slice(1)
            .map((_, index) =>
              element('punctum', index + 1, 1, 'repeated-head'),
            ),
        ],
        lyricAnchor: 'centre-of-heads',
      };
    case 'scandicus':
      return count > 3 ? extendedScandicus(count) : scandicus(positions);
    case 'torculus':
      return whole('torculus', 'torculus', count);
    case 'pes-subpunctis':
      return construction('pes-subpunctis', [
        element('podatus', 0, 2),
        element('diamond-tail', 2, count - 2, 'subpunctis-tail'),
      ]);
    case 'torculus-resupinus':
      return construction('torculus-resupinus', [
        element('punctum', 0, 1),
        element('porrectus', 1, 3, 'resupinus-stem'),
      ]);
    case 'porrectus-flexus':
      return whole('porrectus-flexus', 'porrectus-flexus', count);
    case 'scandicus-flexus':
      return construction('scandicus-flexus', [
        element('podatus', 0, 2),
        element('clivis', 2, 2, 'flexus-column'),
      ]);
    case 'climacus-resupinus':
      return construction('climacus-resupinus', [
        element('climacus', 0, 3),
        element('punctum', 3, 1, 'resupinus-gap'),
      ]);
  }
}

/** The one authored form, with the guards of `buildAuthoredGeometry`. */
function authoredForm(
  kind: Neume['kind'],
  count: number,
  appearance: readonly NoteAppearance[],
): NoteForm | null {
  const authored = appearance.flatMap((n, index) =>
    'form' in n ? [{ form: n.form, index }] : [],
  );
  if (!authored.length) return null;
  if (
    authored.some(
      ({ form, index }) =>
        !isNoteForm(form) ||
        !allowedNoteForms(kind, index, count).includes(form),
    )
  )
    throw new Error('Unsupported authored note form');
  if (authored.length !== 1)
    throw new Error('Unsupported authored form combination');
  const form = authored[0].form;
  if (!isNoteForm(form)) throw new Error('Unsupported authored note form');
  return form;
}

function authoredConstruction(
  kind: Neume['kind'],
  form: NoteForm,
  count: number,
): EngravingConstruction {
  switch (form) {
    case 'virga':
      if (kind !== 'punctum') throw new Error('Virga requires a one-note unit');
      return whole('authored-virga', 'authored-virga', count);
    case 'inclinatum':
      if (kind !== 'punctum')
        throw new Error('Inclinatum requires a one-note unit');
      return whole('authored-inclinatum', 'authored-inclinatum', count);
    case 'quilisma':
      if (kind === 'podatus')
        return whole('quilismatic-podatus', 'quilismatic-podatus', count);
      if (kind === 'scandicus')
        return whole('quilismatic-scandicus', 'quilismatic-scandicus', count);
      throw new Error('Quilisma requires an ascending figure');
  }
}

/**
 * Three notes: Punctum + Pes at intervals (1,1), otherwise the fitted
 * construction (the same test as `buildScandicusOrTorculus`).
 */
function scandicus(positions: readonly StaffPosition[]): EngravingConstruction {
  const [first, second, third] = positions;
  if (
    first === undefined ||
    second === undefined ||
    third === undefined ||
    positions.length !== 3
  )
    throw new Error('A three-note neume must have exactly three pitches');
  return second - first === 1 && Math.abs(third - second) === 1
    ? construction('scandicus/punctum+pes', [
        element('punctum', 0, 1),
        element('podatus', 1, 2, 'scandicus-adjacent-pes'),
      ])
    : whole('scandicus/fitted', 'scandicus-fitted', 3);
}

/**
 * The ADR 0024 staircase: Pes + Pes, or Pes + Punctum + Pes. The partition
 * comes from the geometry module for now; CN-4c reassesses that so the
 * partition belongs to resolution (CN-4 plan, CN-4c).
 */
function extendedScandicus(count: number): EngravingConstruction {
  const [first, ...rest] = extendedScandicusElements(count).map(
    (indexes, column) =>
      element(
        indexes.length === 2 ? 'podatus' : 'punctum',
        indexes[0],
        indexes.length,
        column === 0 ? undefined : 'staircase-column',
      ),
  );
  return construction(
    count === 4
      ? 'extended-scandicus/pes+pes'
      : 'extended-scandicus/pes+punctum+pes',
    [first, ...rest],
  );
}
