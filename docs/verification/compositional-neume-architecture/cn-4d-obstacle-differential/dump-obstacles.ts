// CN-4d obstacle-differential dump (README.md in this folder).
//
// Historical milestone evidence, not a maintained tool or a routine gate.
// Adapted from scripts/verification/geometry-baseline/dump.ts as it stood at
// the CN-4c merge `3819925`. run.sh copies it into a disposable worktree as
// src/__obstacles__.test.ts, next to that tool's enumeration, and inserts a
// probe into addNoteModifiers that reports each vertical-obstacle list.
// One line per case:
//   <case key> TAB <ok|throw> TAB <probe calls> TAB <JSON of the lists | error>
// Baseline-enumeration keys are the geometry baseline's. Supplementary keys
// start with `S|` and add the origin.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import {
  kindLengths,
  liquescences,
  noteForms,
  noteMasks,
  starts,
  steps,
} from './__geometry-baseline-enumeration__';

type Module = Record<string, unknown>;
type Note = Record<string, unknown> & { id: string; staffPosition: number };
type Candidate = {
  id: string;
  kind: string;
  notes: Note[];
  liquescence?: string;
};

const modules: Record<string, Module> = import.meta.glob(
  [
    './editor/domain/*.ts',
    './editor/layout/neume-geometry.ts',
    './editor/layout/neumes/shared.ts',
    '!./editor/domain/*.test.ts',
  ],
  { eager: true },
);

function exported<T>(name: string): T | undefined {
  for (const module of Object.values(modules))
    if (typeof module[name] === 'function') return module[name] as T;
  return undefined;
}

const isValidNeume = exported<(neume: Candidate) => boolean>('isValidNeume');
const buildNeumeGeometry =
  exported<
    (
      kind: string,
      positions: number[],
      leftX: number,
      bottomStaffY: number,
      modifiers: readonly Note[],
    ) => Record<string, unknown>
  >('buildNeumeGeometry');
const geometryKindFor =
  exported<(neume: Candidate) => string>('geometryKindFor');
const isLiquescenceFor =
  exported<(kind: string, value: unknown) => boolean>('isLiquescenceFor');

const hash = (text: string, length = 16) =>
  createHash('sha256').update(text).digest('hex').slice(0, length);

function valid(neume: Candidate): boolean {
  if (
    neume.liquescence !== undefined &&
    !isLiquescenceFor?.(neume.kind, neume.liquescence)
  )
    return false;
  try {
    return isValidNeume?.(neume) === true;
  } catch {
    return false;
  }
}

function* contours(length: number): Generator<number[]> {
  if (length === 1) {
    yield [0];
    return;
  }
  for (const rest of contours(length - 1))
    for (const step of steps) yield [...rest, (rest.at(-1) ?? 0) + step];
}

function noteCode(note: Note): string {
  const form = typeof note.form === 'string' ? note.form[0] : '-';
  return (
    form +
    (note.mora ? 'm' : '.') +
    (note.episema ? 'h' : '.') +
    (note.verticalEpisema ? 'v' : '.')
  );
}

function withMask(notes: Note[], mask: number, field: string): Note[] {
  return notes.map((note, i) =>
    mask & (1 << i) ? { ...note, [field]: field === 'mora' ? 1 : true } : note,
  );
}

const captured: unknown[] = [];
(globalThis as { __obstacleProbe?: (o: unknown) => void }).__obstacleProbe = (
  o,
) => captured.push(o);

type Build = (
  kind: string,
  positions: number[],
  leftX: number,
  bottomStaffY: number,
  modifiers: readonly Note[],
) => Record<string, unknown>;

/**
 * Wider intervals, ledger positions and origins, unmarked and with each valid
 * authored form (no marks: the probe runs before the early return).
 */
function supplement(lines: string[], build: Build) {
  const wide = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
  const widen = function* (length: number): Generator<number[]> {
    if (length === 1) {
      yield [0];
      return;
    }
    for (const rest of widen(length - 1))
      for (const step of wide) yield [...rest, (rest.at(-1) ?? 0) + step];
  };
  for (const [kind, lengths] of Object.entries(kindLengths))
    for (const length of lengths)
      for (const liquescence of [
        undefined,
        ...((liquescences as Record<string, readonly string[]>)[kind] ?? []),
      ])
        for (const offsets of widen(length))
          for (const first of [-6, -2, 0, 1, 3, 6, 10])
            for (const [leftX, staffY] of [
              [50, 140],
              [0, 0],
              [13.37, 211.5],
            ]) {
              const positions = offsets.map((o) => first + o);
              const plain: Note[] = positions.map((staffPosition, i) => ({
                id: 'n' + i,
                staffPosition,
              }));
              const neume = (notes: Note[]): Candidate => ({
                id: 'x',
                kind,
                notes,
                ...(liquescence ? { liquescence } : {}),
              });
              if (!valid(neume(plain))) continue;
              const formSets = [
                plain,
                ...positions.flatMap((_, i) =>
                  noteForms.map((form) =>
                    plain.map((note, j) =>
                      i === j ? { ...note, form } : note,
                    ),
                  ),
                ),
              ].filter((notes) => valid(neume(notes)));
              for (const notes of formSets) {
                const candidate = neume(notes);
                const key = [
                  'S',
                  kind,
                  liquescence ?? '-',
                  positions.join(','),
                  leftX,
                  staffY,
                  notes.map(noteCode).join(' '),
                ].join('|');
                captured.length = 0;
                try {
                  build(
                    geometryKindFor?.(candidate) ?? kind,
                    positions,
                    leftX,
                    staffY,
                    notes,
                  );
                  lines.push(
                    [key, 'ok', captured.length, JSON.stringify(captured)].join(
                      '\t',
                    ),
                  );
                } catch (error) {
                  lines.push([key, 'throw', 0, String(error)].join('\t'));
                }
              }
            }
}

it('dumps vertical-obstacle lists', () => {
  if (!isValidNeume || !buildNeumeGeometry)
    throw new Error(
      'isValidNeume or buildNeumeGeometry is missing in this revision',
    );
  const lines: string[] = [];
  for (const [kind, lengths] of Object.entries(kindLengths))
    for (const length of lengths)
      for (const liquescence of [
        undefined,
        ...((liquescences as Record<string, readonly string[]>)[kind] ?? []),
      ])
        for (const offsets of contours(length))
          for (const first of starts) {
            const positions = offsets.map((o) => first + o);
            const plain: Note[] = positions.map((staffPosition, i) => ({
              id: 'n' + i,
              staffPosition,
            }));
            const neume = (notes: Note[]): Candidate => ({
              id: 'x',
              kind,
              notes,
              ...(liquescence ? { liquescence } : {}),
            });
            if (!valid(neume(plain))) continue;
            // Ordinary notes, then each form on each single note. Pruning by
            // the unmarked case is safe: no rule needs a mark to admit a form.
            const formSets = [
              plain,
              ...positions.flatMap((_, i) =>
                noteForms.map((form) =>
                  plain.map((note, j) => (i === j ? { ...note, form } : note)),
                ),
              ),
            ].filter((notes) => valid(neume(notes)));
            const masks = noteMasks(length);
            for (const forms of formSets)
              for (const mora of masks) {
                const moraNotes = withMask(forms, mora, 'mora');
                if (!valid(neume(moraNotes))) continue;
                for (const h of masks)
                  for (const v of masks) {
                    const notes = withMask(
                      withMask(moraNotes, h, 'episema'),
                      v,
                      'verticalEpisema',
                    );
                    const candidate = neume(notes);
                    if (!valid(candidate)) continue;
                    const key = [
                      kind,
                      liquescence ?? '-',
                      positions.join(','),
                      notes.map(noteCode).join(' '),
                    ].join('|');
                    captured.length = 0;
                    try {
                      buildNeumeGeometry(
                        geometryKindFor?.(candidate) ?? kind,
                        positions,
                        50,
                        140,
                        notes,
                      );
                      lines.push(
                        [
                          key,
                          'ok',
                          captured.length,
                          JSON.stringify(captured),
                        ].join('\t'),
                      );
                    } catch (error) {
                      lines.push(
                        [key, 'throw', hash(String(error)), '', ''].join('\t'),
                      );
                    }
                  }
              }
          }
  supplement(lines, buildNeumeGeometry);
  writeFileSync(
    process.env.GEOMETRY_BASELINE_OUT ?? '/dev/null',
    lines.join('\n'),
  );
}, 900_000);
