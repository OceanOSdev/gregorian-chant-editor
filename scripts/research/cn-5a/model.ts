/**
 * CN-5A research model. Experimental only: nothing here is imported by
 * `src/`, persisted, or part of any gate (see README.md).
 *
 * A group is a pitch sequence plus optional authored constraints. A strategy
 * resolves it to a flat list of typed parts. The part vocabulary names the
 * graphical constituents visible in the printed sources; every type except
 * `virga`, `quilisma` and `liquescent-pes` is drawn by an existing ChantPad
 * builder.
 */

/** Staff position, ChantPad convention: 0 is the bottom line (GABC `d`). */
export type Position = number;

export type PartType =
  /** One square head. */
  | 'pu'
  /** One stemmed square head (authored in the sources). */
  | 'vi'
  /** One quilisma head (authored in the sources). */
  | 'q'
  /** Podatus: two stacked heads. */
  | 'pes'
  /** Liquescent podatus (authored in the sources). */
  | 'lpes'
  /** Clivis. */
  | 'cl'
  /** Torculus, three notes. */
  | 'tor'
  /** Porrectus, three notes. */
  | 'por'
  /** Porrectus flexus, four notes (ChantPad's fitted figure). */
  | 'pf'
  /** ChantPad's fitted three-note Scandicus. */
  | 'sc'
  /** Climacus: a stemmed head and descending diamonds. */
  | 'cli'
  /** Descending diamonds after a square part. */
  | 'tail';

export interface Part {
  readonly type: PartType;
  /** Index of the part's first note in the group. */
  readonly start: number;
  readonly count: number;
  /** Strategy 3 only: the grammar rule that produced the part. */
  readonly rule?: string;
}

/** A boundary before note `index` (1 ≤ index < note count). */
export type CutSize = 'small' | 'large';

export interface GroupConstraints {
  /** Authored neumatic cuts: note index a cut precedes, with its size. */
  readonly cuts?: ReadonlyMap<number, CutSize>;
  /** Authored single-note forms, by note index. */
  readonly forms?: ReadonlyMap<number, 'vi' | 'q'>;
}

export interface Resolution {
  readonly parts: readonly Part[];
  /**
   * Boundaries the strategy itself would space apart as separate figures
   * (strategies 1 and 2 only): note indexes a figure starts at.
   */
  readonly figureStarts?: readonly number[];
}

export type Strategy = (
  positions: readonly Position[],
  constraints: GroupConstraints,
) => Resolution;

/** `+`, `-` or `=` between each adjacent pair. */
export function directions(positions: readonly Position[]): string {
  let result = '';
  for (let index = 1; index < positions.length; index++) {
    const step = positions[index] - positions[index - 1];
    result += step > 0 ? '+' : step < 0 ? '-' : '=';
  }
  return result;
}

/** Throws unless the parts tile `count` notes in order, without gaps. */
export function assertCovering(parts: readonly Part[], count: number): void {
  let next = 0;
  for (const part of parts) {
    if (part.start !== next || part.count < 1)
      throw new Error(`Parts do not tile the group at note ${next}`);
    next += part.count;
  }
  if (next !== count) throw new Error('Parts do not cover the group');
}

/** Split a group at authored cuts, resolve each piece, and re-offset. */
export function resolvePerSegment(
  positions: readonly Position[],
  constraints: GroupConstraints,
  resolveSegment: (
    segment: readonly Position[],
    forms: ReadonlyMap<number, 'vi' | 'q'>,
  ) => Resolution,
): Resolution {
  const starts = [
    0,
    ...[...(constraints.cuts?.keys() ?? [])].sort((a, b) => a - b),
  ];
  const parts: Part[] = [];
  const figureStarts: number[] = [];
  starts.forEach((start, index) => {
    const end = starts[index + 1] ?? positions.length;
    const forms = new Map<number, 'vi' | 'q'>();
    for (const [note, form] of constraints.forms ?? [])
      if (note >= start && note < end) forms.set(note - start, form);
    const resolved = resolveSegment(positions.slice(start, end), forms);
    for (const part of resolved.parts)
      parts.push({ ...part, start: part.start + start });
    for (const figure of resolved.figureStarts ?? [])
      figureStarts.push(figure + start);
  });
  return { parts, figureStarts };
}
