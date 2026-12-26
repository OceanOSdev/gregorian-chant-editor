import type { StaffPosition } from '../../../src/editor/domain/chant-document';
import type { OpenEngravingPart } from '../../../src/editor/layout/engraving/open-engraving-construction';
import { resolveGroupEngraving } from '../../../src/editor/layout/engraving/resolve-group-engraving';
import { resolveOpenEngraving } from '../../../src/editor/layout/engraving/resolve-open-engraving';

/**
 * A research prototype of constrained resolution (CN-6A design, section 4).
 * Structure only: no geometry, and not production code. Unconstrained notes
 * are always resolved by the production resolver.
 */

/** Authored constraints of one group, by note index. */
export interface Constraints {
  /** Notes that start a new shape. */
  readonly breaks?: readonly number[];
  readonly quilismata?: readonly number[];
  /** Explicit diamonds (CN-6C). */
  readonly diamonds?: readonly number[];
}

export interface Shape {
  /** Corpus names, plus `qpes`: a quilisma under the next note. */
  readonly name: string;
  readonly start: number;
  readonly count: number;
}

const names: Record<string, string> = {
  punctum: 'pu',
  podatus: 'pes',
  clivis: 'cl',
  porrectus: 'por',
  climacus: 'cli',
  'diamond-tail': 'tail',
  torculus: 'tor',
  'scandicus-fitted': 'sc',
  'porrectus-flexus': 'pf',
};

const shapesOf = (
  parts: readonly OpenEngravingPart[],
  offset: number,
): Shape[] =>
  parts.map((part) => {
    const kind = part.type === 'element' ? part.element : part.construction;
    return {
      name: names[kind] ?? kind,
      start: offset + part.notes.start,
      count: part.notes.count,
    };
  });

/** Today's production result for a whole group with no authored form. */
export function unconstrained(positions: readonly StaffPosition[]): Shape[] {
  return shapesOf(
    resolveGroupEngraving({ positions, appearance: positions.map(() => ({})) })
      .parts,
    0,
  );
}

/**
 * The open procedure over a run, without the whole-figure rules. The
 * production function refuses a named contour, so the last pitch is repeated
 * and the extra Punctum removed: a repeated pitch ends a run exactly as the
 * end of the group does (CN-5A design, section 2.3).
 */
function procedure(run: readonly StaffPosition[], offset: number): Shape[] {
  const last = run.at(-1);
  if (last === undefined) return [];
  if (run.every((position) => position === last))
    return run.map((_, i) => ({ name: 'pu', start: offset + i, count: 1 }));
  const extended = [...run, last];
  return shapesOf(
    resolveOpenEngraving({
      positions: extended,
      appearance: extended.map(() => ({})),
    }).parts,
    offset,
  ).slice(0, -1);
}

/**
 * Why the constraints cannot hold together, or null. Each rule reads a note
 * and its neighbours only (design, section 4.2).
 */
export function conflict(
  positions: readonly StaffPosition[],
  { breaks = [], quilismata = [] }: Constraints,
): string | null {
  if (breaks.includes(0)) return 'break-without-left-side';
  for (const index of quilismata) {
    const next = positions[index + 1];
    if (next === undefined || next <= positions[index])
      return 'quilisma-needs-higher-next';
    if (breaks.includes(index + 1)) return 'break-after-quilisma';
    if (quilismata.includes(index + 1)) return 'adjacent-quilismata';
  }
  return null;
}

/** The shapes of a group with valid constraints. */
export function constrained(
  positions: readonly StaffPosition[],
  constraints: Constraints,
): Shape[] {
  const { breaks = [], quilismata = [], diamonds = [] } = constraints;
  // Step 1: whole figures, only when nothing is authored. (The approved
  // decorated figures also stay whole; the callers here do not pass them.)
  if (!breaks.length && !quilismata.length && !diamonds.length)
    return unconstrained(positions);
  // Step 2: a run ends at a break, before a quilisma, and where explicit
  // diamonds start or stop.
  const starts = positions.flatMap((_, index) =>
    index === 0 ||
    breaks.includes(index) ||
    quilismata.includes(index) ||
    diamonds.includes(index) !== diamonds.includes(index - 1)
      ? [index]
      : [],
  );
  // Step 3: each run is read by the open procedure, with the quilisma rows.
  return starts.flatMap((start, at) => {
    const run = positions.slice(start, starts[at + 1] ?? positions.length);
    if (diamonds.includes(start))
      return [{ name: 'tail', start, count: run.length }];
    if (!quilismata.includes(start)) return procedure(run, start);
    const [, next, third] = run;
    const falls = third !== undefined && third < next;
    // Rule H (outcomes Q2 to Q4): the melody falls from the next note, so the
    // quilisma is a head of its own. The open procedure reads the rest and
    // alone decides its shapes, with G11a, G12 and G13 withheld.
    if (falls)
      return [
        { name: 'q', start, count: 1 },
        ...procedure(run.slice(1), start + 1),
      ];
    // Rule C (outcome Q1): the quilisma stands under the next note.
    const pair = { name: 'qpes', start, count: 2 };
    // Rule V (outcome Q1a): the last note of the whole group, in this run and
    // directly above the pair, is a virga. The end of a run is not enough.
    if (
      third !== undefined &&
      third > next &&
      run.length === 3 &&
      start + 3 === positions.length
    )
      return [pair, { name: 'vi', start: start + 2, count: 1 }];
    return [pair, ...procedure(run.slice(2), start + 2)];
  });
}
