import type {
  NoteAppearance,
  StaffPosition,
} from '../../domain/chant-document';
import { classifyContour } from '../../domain/classify-contour';
import type {
  EngravingElement,
  SpecializedConstruction,
} from './engraving-construction';
import type {
  GeneralJunction,
  OpenEngravingConstruction,
  OpenEngravingPart,
} from './open-engraving-construction';

/**
 * The resolution procedure for a group that is not a named figure (CN-5A.3
 * design, section 2.3, step 2), in its first-release form: rules G11a, G12
 * and G13 are withheld and not implemented, so their rows (4b, 4d and 8)
 * never apply and their notes go to rows 4c, 4e and 9.
 *
 * Not imported by production (CN-5B plan, CN-5B-1).
 */

/** What the open resolver reads: one staff position and appearance per note. */
export interface OpenEngravingRequest {
  readonly positions: readonly StaffPosition[];
  readonly appearance: readonly NoteAppearance[];
}

/**
 * Why a request is outside the resolver's contract.
 *
 * - `no-notes`: no positions.
 * - `length-mismatch`: the two arrays differ in length.
 * - `missing-note`: an array has a hole or an `undefined` entry.
 * - `named-figure`: the contour is a named figure, which resolves by G0.
 * - `authored-form`: a note carries an authored form, which an unnamed group
 *   does not allow (design, section 4.3).
 * - `liquescent`: the group carries liquescence it cannot have; an unnamed
 *   group allows none (design, section 4.4). Raised by
 *   `resolveGroupEngraving`, since this request has no liquescence.
 */
export type OpenEngravingRejection =
  | 'no-notes'
  | 'length-mismatch'
  | 'missing-note'
  | 'named-figure'
  | 'authored-form'
  | 'liquescent';

export class OpenEngravingRequestError extends Error {
  readonly reason: OpenEngravingRejection;
  constructor(reason: OpenEngravingRejection) {
    super(`Outside the open resolution contract: ${reason}`);
    this.name = 'OpenEngravingRequestError';
    this.reason = reason;
  }
}

/** A row of the design's procedure table that the first release applies. */
export type ProcedureRow =
  '1' | '2' | '3' | '4a' | '4c' | '4e' | '5' | '6' | '7' | '9' | '10' | '11';

/** The ascent pattern's rules (design, section 2.3, rows 5 and 9). */
export type AscentRule = 'G6a' | 'G6b' | 'G6c' | 'G6d';

/** The rule table's identifiers (design, section 2.4) that are in force. */
export type ResolutionRule =
  | 'G0'
  | 'G1'
  | 'G3'
  | 'G4'
  | 'G5'
  | AscentRule
  | 'G7'
  | 'G8'
  | 'G9'
  | 'G10'
  | 'F-4e'
  | 'F-9';

/**
 * The rule that produced one part (design, section 2.7). Derived and
 * internal: never rendered, never stored. `row` is absent for G0, which is
 * not a row. `ascent` names the ascent pattern's rule for a part the pattern
 * emitted inside row 9, whose own rule is the plain fallback.
 */
export interface PartProvenance {
  readonly rule: ResolutionRule;
  readonly row?: ProcedureRow;
  readonly ascent?: AscentRule;
}

export interface ResolutionWithProvenance {
  readonly construction: OpenEngravingConstruction;
  /** One entry per part, in the parts' order. */
  readonly provenance: readonly PartProvenance[];
}

/** A part's drawn name, as junction selection reads it. */
export type PartName = EngravingElement | SpecializedConstruction;

/** Where the next part's first note lies against the preceding part's last. */
export type PartRelation = 'above' | 'on' | 'below';

/**
 * The general junction between two parts (design, section 3.4): a total
 * function of the preceding part, the next part and their relation. The
 * first matching row applies. Row 1's Porrectus case exists only with G11a,
 * which is withheld, so a Porrectus is not treated as a square column here.
 */
export function selectGeneralJunction(
  previous: PartName,
  next: PartName,
  relation: PartRelation,
): GeneralJunction {
  if (next === 'diamond-tail' && previous === 'podatus') return 'diamond-tail';
  if (previous === 'climacus' || previous === 'diamond-tail')
    return 'after-diamonds';
  if (relation === 'on') return 'unison-gap';
  if (relation === 'above')
    return next === 'porrectus' ? 'rising-porrectus' : 'adjacent-column';
  return 'clear-gap';
}

/** The construction of an unnamed group; see `resolveOpenEngravingTraced`. */
export function resolveOpenEngraving(
  request: OpenEngravingRequest,
): OpenEngravingConstruction {
  return resolveOpenEngravingTraced(request).construction;
}

/** What the procedure draws: an approved element, or the whole Torculus. */
type DraftName = EngravingElement | 'torculus';

interface DraftPart {
  readonly name: DraftName;
  readonly start: number;
  readonly count: number;
  readonly provenance: PartProvenance;
}

/**
 * Resolves a group that is not a named figure, with each part's provenance.
 * Pure, deterministic and transposition-invariant: it reads only the
 * direction of each step and, through the rows, which notes exist. It reads
 * no ID, and episemata and mora do not affect it.
 *
 * Contract: at least one note; equal lengths; no holes; no authored form;
 * not a named figure's contour. The group must not be liquescent, which this
 * request cannot express (`resolveGroupEngraving` rejects it). Anything else
 * throws an `OpenEngravingRequestError`. Positions are compared, never
 * subtracted. There is no length bound.
 */
export function resolveOpenEngravingTraced(
  request: OpenEngravingRequest,
): ResolutionWithProvenance {
  const pitches = checkedPitches(request);
  const parts = procedure(pitches);
  const [first, ...rest] = parts.map((part, index): OpenEngravingPart => {
    const previous = parts[index - 1];
    const notes = { start: part.start, count: part.count };
    const junction =
      previous &&
      selectGeneralJunction(
        previous.name,
        part.name,
        relationOf(
          pitches[part.start],
          pitches[previous.start + previous.count - 1],
        ),
      );
    const drawn =
      part.name === 'torculus'
        ? ({ type: 'specialized', construction: 'torculus' } as const)
        : ({ type: 'element', element: part.name } as const);
    return junction ? { notes, junction, ...drawn } : { notes, ...drawn };
  });
  if (!first) throw new Error('Resolution emitted no part');
  return {
    construction: {
      profile: 'unnamed-group',
      parts: [first, ...rest],
      lyricAnchor: 'first-part',
    },
    provenance: parts.map((part) => part.provenance),
  };
}

/**
 * The request's shape: at least one note, equal lengths and no holes. Shared
 * with `resolveGroupEngraving`, which checks it before the named path.
 */
export function checkRequestShape({
  positions,
  appearance,
}: OpenEngravingRequest): void {
  if (positions.length === 0) throw new OpenEngravingRequestError('no-notes');
  if (positions.length !== appearance.length)
    throw new OpenEngravingRequestError('length-mismatch');
  // Index every slot: array iteration helpers skip holes.
  for (let index = 0; index < positions.length; index++)
    if (positions[index] === undefined || appearance[index] === undefined)
      throw new OpenEngravingRequestError('missing-note');
}

function checkedPitches(
  request: OpenEngravingRequest,
): readonly StaffPosition[] {
  checkRequestShape(request);
  if (request.appearance.some((note) => note.form !== undefined))
    throw new OpenEngravingRequestError('authored-form');
  const pitches = [...request.positions];
  if (classifyContour(pitches.map((staffPosition) => ({ staffPosition }))))
    throw new OpenEngravingRequestError('named-figure');
  return pitches;
}

function relationOf(
  next: StaffPosition | undefined,
  last: StaffPosition | undefined,
): PartRelation {
  if (next === undefined || last === undefined)
    throw new Error('A part refers to a missing note');
  return next > last ? 'above' : next < last ? 'below' : 'on';
}

type Step = 'up' | 'down' | 'same';

/**
 * The cursor loop of design section 2.3. At note `i`: `u` ascending steps
 * from `i`, the apex `i + u`, and `d` descending steps from the apex. A
 * repeated pitch or the end of the group ends a run. Exactly one row applies;
 * its parts are emitted and the cursor moves past the notes it consumed.
 */
function procedure(pitches: readonly StaffPosition[]): readonly DraftPart[] {
  const steps: Step[] = [];
  for (let index = 1; index < pitches.length; index++) {
    const [before, after] = [pitches[index - 1], pitches[index]];
    if (before === undefined || after === undefined)
      throw new Error('A step refers to a missing note');
    steps.push(after > before ? 'up' : after < before ? 'down' : 'same');
  }
  /** Consecutive steps of this direction from note `from`. */
  const run = (from: number, step: Step) => {
    let count = 0;
    while (steps[from + count] === step) count++;
    return count;
  };
  const parts: DraftPart[] = [];
  const emit = (
    name: DraftName,
    start: number,
    count: number,
    provenance: PartProvenance,
  ) => parts.push({ name, start, count, provenance });
  const ascent = (start: number, n: number, row: '5' | '9') => {
    const rule = ascentRule(n);
    const provenance: PartProvenance =
      row === '5' ? { rule, row } : { rule: 'F-9', row, ascent: rule };
    for (const [offset, count] of ascentPattern(n))
      emit(
        count === 2 ? 'podatus' : 'punctum',
        start + offset,
        count,
        provenance,
      );
  };

  let i = 0;
  while (i < pitches.length) {
    const u = run(i, 'up');
    const apex = i + u;
    const d = run(apex, 'down');
    if (u === 0) {
      if (d === 0) {
        emit('punctum', i, 1, { rule: 'G1', row: '1' });
        i += 1;
      } else if (d >= 2) {
        emit('climacus', i, d + 1, { rule: 'G3', row: '2' });
        i += d + 1;
      } else if (steps[i + 1] !== 'up') {
        // d = 1 and the third note is absent or not higher: a repeated
        // pitch, since a lower one would make d = 2.
        emit('clivis', i, 2, { rule: 'G4', row: '3' });
        i += 2;
      } else {
        const t = run(i + 2, 'down');
        if (t === 0) {
          emit('porrectus', i, 3, { rule: 'G5', row: '4a' });
          i += 3;
        } else if (t >= 2) {
          // Row 4b (G11a) is withheld. The third note starts a descent by
          // row 2 at the next cursor.
          emit('clivis', i, 2, { rule: 'G4', row: '4c' });
          i += 2;
        } else {
          // Row 4d (G13) is withheld.
          emit('clivis', i, 2, { rule: 'F-4e', row: '4e' });
          emit('clivis', i + 2, 2, { rule: 'F-4e', row: '4e' });
          i += 4;
        }
      }
    } else if (d === 0) {
      ascent(i, u + 1, '5');
      i += u + 1;
    } else if (d === 1) {
      if (u === 1) {
        if (steps[i + 2] === 'up') {
          // The second note is read next, by row 4.
          emit('punctum', i, 1, { rule: 'G8', row: '6' });
          i += 1;
        } else {
          emit('torculus', i, 3, { rule: 'G7', row: '7' });
          i += 3;
        }
      } else {
        // Row 8 (G12) is withheld.
        ascent(i, u, '9');
        emit('clivis', apex, 2, { rule: 'F-9', row: '9' });
        i += u + 2;
      }
    } else if (u % 2 === 1) {
      for (let column = 0; column < (u + 1) / 2; column++)
        emit('podatus', i + 2 * column, 2, { rule: 'G9', row: '10' });
      emit('diamond-tail', apex + 1, d, { rule: 'G9', row: '10' });
      i += u + 1 + d;
    } else {
      for (let column = 0; column < u / 2; column++)
        emit('podatus', i + 2 * column, 2, { rule: 'G10', row: '11' });
      emit('climacus', apex, d + 1, { rule: 'G10', row: '11' });
      i += u + 1 + d;
    }
  }
  return parts;
}

function ascentRule(n: number): AscentRule {
  if (n % 2 === 0) return 'G6a';
  if (n === 3) return 'G6b';
  if (n === 5) return 'G6c';
  return 'G6d';
}

/**
 * The ascent pattern for `n` ascending notes, as `[offset, count]` pairs:
 * `n / 2` Podatus for even `n`; Punctum, Podatus for three; otherwise
 * `(n - 3) / 2` Podatus, then Punctum, Podatus.
 */
function ascentPattern(n: number): readonly (readonly [number, number])[] {
  if (n < 2) throw new Error('An ascent has at least two notes');
  const columns = n % 2 === 0 ? n / 2 : (n - 3) / 2;
  const pattern: (readonly [number, number])[] = [];
  for (let column = 0; column < columns; column++)
    pattern.push([2 * column, 2]);
  if (n % 2 === 1) pattern.push([n - 3, 1], [n - 2, 2]);
  return pattern;
}
