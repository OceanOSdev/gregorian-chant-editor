/**
 * Test-only geometry case generation and exact digests for the CN-4
 * supplemental pins and resolution inventory
 * (docs/plans/cn-4-compositional-engraving-resolution.md, sections 5.4 and
 * 7.2). Not imported by production code.
 *
 * Candidates mirror the geometry baseline's enumeration
 * (scripts/verification/geometry-baseline/enumeration.ts): every kind at
 * every length it accepts, each liquescent appearance, contours built from
 * adjacent steps, and each note form on each single note. A candidate is
 * kept only if `figureAs` accepts it, so every case is a valid figure. Form
 * sets `figureAs` rejects unmarked are not crossed with marks: form validity
 * depends only on the kind, the note's index and the note count.
 */
import {
  groupNotes,
  staffPosition,
  type ChantNote,
  type Neume,
  type NoteForm,
  type NoteGroup,
  type StaffPosition,
} from '../domain/chant-document';
import { moraChoices, moraIndexes } from '../domain/mora';
import { figureAs } from '../domain/neume';

/** Every kind and each tuple length it accepts (as in the baseline). */
export const kindLengths = {
  punctum: [1],
  podatus: [2],
  clivis: [2],
  bistropha: [2],
  tristropha: [3],
  scandicus: [3, 4, 5],
  climacus: [3, 4, 5],
  torculus: [3],
  porrectus: [3],
  'pes-subpunctis': [4, 5],
  'torculus-resupinus': [4],
  'porrectus-flexus': [4],
  'scandicus-flexus': [4],
  'climacus-resupinus': [4],
} as const satisfies Record<Neume['kind'], readonly number[]>;

type Kind = keyof typeof kindLengths;
type Liquescence = NonNullable<NoteGroup['liquescence']>;

const liquescences: Partial<Record<Kind, readonly Liquescence[]>> = {
  podatus: ['diminutive', 'augmentative-descending'],
  clivis: ['diminutive'],
};

const noteForms = [
  'virga',
  'inclinatum',
  'quilisma',
] as const satisfies readonly NoteForm[];

/** Offsets from the first pitch, one per note, from the given steps. */
export function* contours(
  length: number,
  steps: readonly number[],
): Generator<number[]> {
  if (length === 1) {
    yield [0];
    return;
  }
  for (const rest of contours(length - 1, steps))
    for (const step of steps) yield [...rest, (rest.at(-1) ?? 0) + step];
}

/** The valid figure, or null; the figure keeps the given note objects. */
export function validFigure(
  kind: Neume['kind'],
  notes: readonly ChantNote[],
  liquescence?: Liquescence,
): Neume | null {
  const tuple = groupNotes(notes);
  if (!tuple) return null;
  const group: NoteGroup =
    liquescence === undefined
      ? { id: 'x', notes: tuple }
      : { id: 'x', notes: tuple, liquescence };
  return figureAs(kind, group);
}

export interface FigureCase {
  /** Stable, human-readable identity of the case within its group. */
  readonly key: string;
  readonly figure: Neume;
  readonly positions: readonly StaffPosition[];
}

/** Mora, episema and vertical-episema note masks (bit i: note i). */
export type MarkMasks = readonly [number, number, number];

export interface FigureCaseOptions {
  readonly starts: readonly number[];
  readonly steps: readonly number[];
  /** The mark masks to cross with each case; default: unmarked. */
  readonly marks?: (
    length: number,
    kind: Neume['kind'],
  ) => readonly MarkMasks[];
  readonly kinds?: (kind: Neume['kind'], length: number) => boolean;
}

/**
 * The mora masks the notation profile offers for a kind and length (none
 * first), to generate candidates only; `figureAs` still decides validity.
 */
export function moraMasks(kind: Neume['kind'], length: number): number[] {
  return moraChoices(kind, length).map(({ value }) =>
    moraIndexes(value, length).reduce((mask, index) => mask | (1 << index), 0),
  );
}

function noteCode(note: ChantNote): string {
  return (
    (note.form ? note.form[0] : '-') +
    (note.mora ? 'm' : '.') +
    (note.episema ? 'h' : '.') +
    (note.verticalEpisema ? 'v' : '.')
  );
}

function withMask(
  notes: readonly ChantNote[],
  mask: number,
  field: 'mora' | 'episema' | 'verticalEpisema',
): ChantNote[] {
  return notes.map((note, i) =>
    mask & (1 << i) ? { ...note, [field]: field === 'mora' ? 1 : true } : note,
  );
}

/** Every valid figure the options describe, in a fixed order. */
export function figureCases(options: FigureCaseOptions): FigureCase[] {
  const cases: FigureCase[] = [];
  for (const [kind, lengths] of Object.entries(kindLengths) as [
    Kind,
    readonly number[],
  ][])
    for (const length of lengths) {
      if (options.kinds && !options.kinds(kind, length)) continue;
      for (const liquescence of [undefined, ...(liquescences[kind] ?? [])])
        for (const offsets of contours(length, options.steps))
          for (const first of options.starts) {
            const positions = offsets.map((o) => staffPosition(first + o));
            const plain: ChantNote[] = positions.map((p, i) => ({
              id: `n${i}`,
              staffPosition: p,
            }));
            if (!validFigure(kind, plain, liquescence)) continue;
            const formSets = [
              plain,
              ...positions.flatMap((_, i) =>
                noteForms.map((form) =>
                  plain.map((note, j) => (i === j ? { ...note, form } : note)),
                ),
              ),
            ].filter((forms) => validFigure(kind, forms, liquescence));
            const marks = options.marks?.(length, kind) ?? [[0, 0, 0]];
            for (const forms of formSets)
              for (const [mora, h, v] of marks) {
                const notes = withMask(
                  withMask(withMask(forms, mora, 'mora'), h, 'episema'),
                  v,
                  'verticalEpisema',
                );
                const figure = validFigure(kind, notes, liquescence);
                if (!figure) continue;
                cases.push({
                  key: [
                    kind,
                    liquescence ?? '-',
                    positions.join(','),
                    notes.map(noteCode).join(' '),
                  ].join('|'),
                  figure,
                  positions,
                });
              }
          }
    }
  return cases;
}

/**
 * One line per case: its key and the exact `JSON.stringify` of its result,
 * so property order is part of the pin, or the thrown message.
 */
export function exactLine(key: string, build: () => unknown): string {
  try {
    return `${key}\t${JSON.stringify(build())}`;
  } catch (error) {
    return `${key}\tthrow\t${String(error)}`;
  }
}

/** SHA-256 over the lines, in order, as lowercase hex. */
export async function sha256(lines: readonly string[]): Promise<string> {
  const bytes = new TextEncoder().encode(lines.join('\n'));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  );
}
