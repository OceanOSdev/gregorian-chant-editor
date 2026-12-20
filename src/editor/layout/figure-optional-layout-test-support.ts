/**
 * Test support for CN-5B-3: groups with no figure drawn and laid out by
 * production code, and the checks the milestone's gate asks of them (signs
 * placed without loss or collision, correct ledger runs, accidentals).
 */
import { expect } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type NoteAppearance,
  type StaffPosition,
} from '../domain/chant-document';
import { classifyContour } from '../domain/classify-contour';
import { uncheckedGroup } from '../domain/neume-test-support';
import type { AccidentalSpec } from './accidental-geometry';
import { touchesInk } from './engraving/junction-geometry-test-support';
import { seeded } from './engraving/open-engraving-test-support';
import {
  ledgerCount,
  ledgerSpacing,
  ledgerStrokesNear,
  ledgerThickness,
  pitchColumn,
  type LedgerRun,
} from './ledger-lines';
import {
  buildNeumeGeometry,
  type InkShape,
  type LayoutBounds,
  type NeumeGeometry,
} from './neume-geometry';

export const bottomStaffY = 140;

/** Whether a contour has no figure: drawn through the open procedure. */
export const unnamed = (pitches: readonly number[]) =>
  classifyContour(pitches.map((p) => ({ staffPosition: staffPosition(p) }))) ===
  null;

/** Every contour of the given lengths from 0, by the given steps. */
export function* contours(
  lengths: readonly number[],
  steps: readonly number[],
  start = 0,
): Generator<number[]> {
  for (const length of lengths) {
    const walk = function* (prefix: number[]): Generator<number[]> {
      if (prefix.length === length) return yield prefix;
      for (const step of steps)
        yield* walk([...prefix, (prefix.at(-1) ?? start) + step]);
    };
    yield* walk([start]);
  }
}

/**
 * A seeded walk of `length` notes with steps up to `widest`, kept within
 * `low..high`, that has no figure (a named prefix is extended until it
 * has none).
 */
export function walk(
  seed: number,
  length: number,
  widest = 3,
  low = -6,
  high = 12,
): number[] {
  const random = seeded(seed);
  const pitches = [Math.round((low + high) / 2)];
  while (pitches.length < length) {
    const last = pitches.at(-1) ?? 0;
    const step = Math.round(random() * 2 * widest) - widest;
    pitches.push(Math.min(high, Math.max(low, last + step)));
  }
  if (!unnamed(pitches)) throw new Error(`walk ${seed}/${length} is named`);
  return pitches;
}

/** A group with no figure, drawn by production geometry. */
export function drawUnnamed(
  pitches: readonly number[],
  marks: readonly NoteAppearance[] = pitches.map(() => ({})),
  accidentals: readonly AccidentalSpec[] = [],
  leftX = 50,
): NeumeGeometry {
  return buildNeumeGeometry(
    null,
    pitches.map(staffPosition),
    leftX,
    bottomStaffY,
    marks,
    accidentals,
  );
}

type SignKind = 'episema' | 'vertical' | 'mora';

function signKind(shape: InkShape): SignKind {
  if (shape.kind !== 'rect') throw new Error('A sign is a rectangle');
  if (shape.rasterization === 'vertical-episema') return 'vertical';
  return shape.radius === 2 ? 'mora' : 'episema';
}

function overlapArea(a: LayoutBounds, b: LayoutBounds): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

/**
 * Draws an unnamed group with `marks` and fails unless every requested
 * sign is placed (no silent loss, each on its own note), and no sign
 * touches painted body ink, a ledger stroke or another sign.
 */
export function checkSigns(
  key: string,
  pitches: readonly number[],
  marks: readonly NoteAppearance[],
) {
  const fail = (message: string) => expect.unreachable(`${key}: ${message}`);
  let signed: NeumeGeometry;
  try {
    signed = drawUnnamed(pitches, marks);
  } catch (error) {
    return fail(String(error));
  }
  const bodyCount = drawUnnamed(pitches).ink.length;
  const body = signed.ink.slice(0, bodyCount);
  const signs = signed.ink.slice(bodyCount);
  const wanted = { episema: 0, vertical: 0, mora: 0 };
  for (const mark of marks) {
    if (mark.episema) wanted.episema++;
    if (mark.verticalEpisema) wanted.vertical++;
    if (mark.mora) wanted.mora++;
  }
  const placed = { episema: 0, vertical: 0, mora: 0 };
  for (const sign of signs) placed[signKind(sign)]++;
  if (JSON.stringify(placed) !== JSON.stringify(wanted))
    fail(`placed ${JSON.stringify(placed)}, wanted ${JSON.stringify(wanted)}`);
  signed.notes.forEach((note, index) => {
    const mark = marks[index] ?? {};
    const marked = Boolean(mark.episema || mark.verticalEpisema || mark.mora);
    if (marked !== Boolean(note.modifierBounds))
      fail(`note ${index}: signs not on their own note`);
  });
  signs.forEach((sign, i) => {
    const touched = body.findIndex((shape) => touchesInk(sign.bounds, shape));
    if (touched >= 0) fail(`sign ${i} touches body ink ${touched}`);
    if (ledgerStrokesNear(signed.ledgers ?? [], sign.bounds, 0).length)
      fail(`sign ${i} touches a ledger stroke`);
    for (let j = i + 1; j < signs.length; j++) {
      const other = signs[j];
      if (other && overlapArea(sign.bounds, other.bounds) > 0)
        fail(`signs ${i} and ${j} overlap`);
    }
  });
}

/** Both episemata on every note, and a mora on the final note. */
export const everyMark = (length: number): NoteAppearance[] =>
  Array.from({ length }, (_, index) => ({
    episema: true,
    verticalEpisema: true,
    ...(index === length - 1 ? { mora: 1 as const } : {}),
  }));

/** Both episemata on note `index`, and a mora on the final note. */
export const markAt = (length: number, index: number): NoteAppearance[] =>
  Array.from({ length }, (_, i) => ({
    ...(i === index ? { episema: true, verticalEpisema: true } : {}),
    ...(i === length - 1 ? { mora: 1 as const } : {}),
  }));

/** Centre y of each stroke of a run. */
const strokesOf = (run: LedgerRun) =>
  Array.from({ length: run.count }, (_, i) => run.topY + i * ledgerSpacing);

/**
 * Fails unless the ledger runs are exactly those the notes need: every note
 * off the staff has a stroke at each ledger line between it and the staff,
 * spanning its pitch column, and every stroke belongs to such a note.
 */
export function checkLedgers(
  key: string,
  geometry: NeumeGeometry,
  positions: readonly StaffPosition[],
) {
  const fail = (message: string) => expect.unreachable(`${key}: ${message}`);
  const runs = geometry.ledgers ?? [];
  const lineY = (line: number) => bottomStaffY - line * 12;
  const needed = geometry.notes.flatMap((note, index) => {
    const position = positions[index] ?? 0;
    const count = ledgerCount(position);
    const direction = position < 0 ? -1 : 1;
    const first = position < 0 ? -2 : 8;
    // The pitch-bearing column (a Porrectus stroke's endpoint cell, not
    // its whole ribbon), as `pitchColumn` defines it.
    const { left, right } = pitchColumn(note);
    return Array.from({ length: count }, (_, k) => ({
      index,
      y: lineY(first + direction * 2 * k),
      head: { x: left, width: right - left },
    }));
  });
  for (const { index, y, head } of needed)
    if (
      !runs.some(
        (run) =>
          run.x1 <= head.x &&
          run.x2 >= head.x + head.width &&
          strokesOf(run).includes(y),
      )
    )
      fail(`note ${index} lacks the ledger at y ${y}`);
  for (const run of runs)
    for (const y of strokesOf(run))
      if (
        !needed.some(
          (need) =>
            need.y === y &&
            need.head.x < run.x2 &&
            need.head.x + need.head.width > run.x1,
        )
      )
        fail(`an unneeded ledger stroke at y ${y}, x ${run.x1}..${run.x2}`);
  // Strokes are drawn at their line: the thickness is the shared one.
  expect(ledgerThickness).toBe(1.5);
}

/** A document of the given groups, each its own syllable. */
export function documentOf(
  groups: readonly (readonly number[])[],
  extra: Partial<ChantDocument> = {},
): ChantDocument {
  const neumes = groups.map((pitches, g) =>
    uncheckedGroup(
      `g${g}`,
      pitches.map((p, n): ChantNote => ({
        id: `g${g}-n${n}`,
        staffPosition: staffPosition(p),
      })),
    ),
  );
  return {
    accidentals: [],
    clefChanges: [],
    divisions: [],
    lyricLanguage: 'la',
    title: 'Figure-optional layout',
    clef: { type: 'c', staffLine: 3 },
    syllables: neumes.map((neume, s) => ({
      id: `s${s}`,
      text: `la${s}`,
      startsAtNeumeId: neume.id,
      boundaryBefore: 'word',
    })),
    neumes,
    ...extra,
  };
}
