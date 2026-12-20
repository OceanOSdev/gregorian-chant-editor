/**
 * CN-5B-4 rhythmic-sign preflight: the placement audit (design section 4.1).
 *
 * Draws unnamed groups with production `buildNeumeGeometry` and lays some of
 * them out with production `layoutChant`, and rewrites
 * docs/verification/cn-5b-4-rhythmic-signs/ (README.generated.md and the
 * SVG sheets). Not a test of `npm test`: run it by hand (see
 * scripts/verification/README.md). Every sweep is deterministic, so a rerun
 * on an unchanged tree leaves the output unchanged.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format } from 'prettier';
import { it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type NoteAppearance,
} from '../../../src/editor/domain/chant-document';
import { uncheckedGroup } from '../../../src/editor/domain/neume-test-support';
import type { AccidentalSpec } from '../../../src/editor/layout/accidental-geometry';
import { touchesInk } from '../../../src/editor/layout/engraving/junction-geometry-test-support';
import { seeded } from '../../../src/editor/layout/engraving/open-engraving-test-support';
import {
  bottomStaffY,
  contours,
  drawUnnamed,
  unnamed,
} from '../../../src/editor/layout/figure-optional-layout-test-support';
import { layoutChant } from '../../../src/editor/layout/layout-chant';
import {
  ledgerSpacing,
  ledgerStrokesNear,
  ledgerThickness,
} from '../../../src/editor/layout/ledger-lines';
import type {
  InkShape,
  LayoutBounds,
  NeumeGeometry,
} from '../../../src/editor/layout/neume-geometry';
import { lyricRowTop } from '../../../src/editor/layout/system-vertical-layout';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const out = join(root, 'docs/verification/cn-5b-4-rhythmic-signs');

type Marks = readonly NoteAppearance[];
type Kind = 'episema' | 'vertical' | 'mora';
const kindOf = (s: InkShape): Kind =>
  s.kind === 'rect' && s.rasterization === 'vertical-episema'
    ? 'vertical'
    : s.kind === 'rect' && s.radius === 2
      ? 'mora'
      : 'episema';
const area = (a: LayoutBounds, b: LayoutBounds) => {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};
/** Separation of two boxes: negative when they overlap, 0 when they touch. */
const separation = (a: LayoutBounds, b: LayoutBounds) =>
  Math.max(
    Math.max(a.x - (b.x + b.width), b.x - (a.x + a.width)),
    Math.max(a.y - (b.y + b.height), b.y - (a.y + a.height)),
  );
const mark = (
  episema: boolean,
  vertical: boolean,
  mora: boolean,
): NoteAppearance => ({
  ...(episema ? { episema: true as const } : {}),
  ...(vertical ? { verticalEpisema: true as const } : {}),
  ...(mora ? { mora: 1 as const } : {}),
});
const showMarks = (marks: Marks) =>
  marks
    .map(
      (m) =>
        (m.episema ? 'H' : '') +
          (m.verticalEpisema ? 'V' : '') +
          (m.mora ? 'M' : '') || '-',
    )
    .join(' ');
const parseMarks = (text: string): NoteAppearance[] =>
  text
    .split(' ')
    .map((t) => mark(t.includes('H'), t.includes('V'), t.includes('M')));
const caseKey = (pitches: readonly number[], marks: Marks) =>
  `${pitches.join(',')} | ${showMarks(marks)}`;
/** A key short enough for a table; extremes.json keeps every case whole. */
const shortKey = (key: string) =>
  key.length <= 160 ? key : `${key.slice(0, 150)}… (${key.length} characters)`;

/** The outer episema rows of note-modifiers.ts, from the unmarked body. */
const outerRows = (body: LayoutBounds) => ({
  above: Math.min(body.y - 16, bottomStaffY - 88),
  below: Math.max(body.y + body.height + 14, bottomStaffY + 16),
});
const outerRowStep = 6;
/** The furthest row of the local bound: three earlier episemata (section 2). */
const localRowBound = 6;

interface Plain {
  bodyCount: number;
  bounds: LayoutBounds;
  columns: number;
  maxPerColumn: number;
  minSpacing: number;
  /** Whether anchors never move left in note order. */
  ordered: boolean;
}
const plainCache = new Map<string, Plain>();
function plainOf(pitches: readonly number[]): Plain {
  const key = pitches.join(',');
  const cached = plainCache.get(key);
  if (cached) return cached;
  const g = drawUnnamed(pitches);
  const xs = [...new Set(g.notes.map((n) => n.anchorX))].sort((a, b) => a - b);
  const perColumn = xs.map(
    (x) => g.notes.filter((n) => Math.abs(n.anchorX - x) < 0.5).length,
  );
  const plain: Plain = {
    bodyCount: g.ink.length,
    bounds: g.bounds,
    columns: xs.length,
    maxPerColumn: Math.max(...perColumn),
    minSpacing: xs.reduce(
      (min, x, i) => (i ? Math.min(min, x - xs[i - 1]) : min),
      Infinity,
    ),
    ordered: g.notes.every(
      (n, i) => i === 0 || n.anchorX >= g.notes[i - 1].anchorX,
    ),
  };
  if (plainCache.size > 200_000) plainCache.clear();
  plainCache.set(key, plain);
  return plain;
}

interface Extreme {
  value: number;
  key: string;
  pitches: number[];
  marks: NoteAppearance[];
}
interface Sweep {
  name: string;
  description: string;
  groups: number;
  drawings: number;
  failures: Map<string, { count: number; examples: string[] }>;
  signs: Record<Kind, number>;
  outerPair: number;
  fallbackRows: number;
  fallbackCases: number;
  maxRow: Extreme | null;
  maxDistance: Extreme | null;
  maxFurtherDistance: Extreme | null;
  leftOfInk: number;
  leftOfInkOffsets: Record<string, number>;
  maxVerticalIndex: Extreme | null;
  maxPerColumn: number;
  minSpacing: number;
}
const sweeps: Sweep[] = [];
let current: Sweep;
function begin(name: string, description: string) {
  current = {
    name,
    description,
    groups: 0,
    drawings: 0,
    failures: new Map(),
    signs: { episema: 0, vertical: 0, mora: 0 },
    outerPair: 0,
    fallbackRows: 0,
    fallbackCases: 0,
    maxRow: null,
    maxDistance: null,
    maxFurtherDistance: null,
    leftOfInk: 0,
    leftOfInkOffsets: {},
    maxVerticalIndex: null,
    maxPerColumn: 0,
    minSpacing: Infinity,
  };
  sweeps.push(current);
}
function fail(category: string, example: string) {
  const entry = current.failures.get(category) ?? { count: 0, examples: [] };
  entry.count++;
  if (entry.examples.length < 4) entry.examples.push(example);
  current.failures.set(category, entry);
}
const better = (
  extreme: Extreme | null,
  value: number,
  pitches: readonly number[],
  marks: Marks,
): Extreme | null =>
  extreme && extreme.value >= value
    ? extreme
    : {
        value,
        key: caseKey(pitches, marks),
        pitches: [...pitches],
        marks: [...marks],
      };

/** Fallback cases kept for layout and prefix-accidental checks. */
const fallbackInventory = new Map<string, [number[], NoteAppearance[]]>();
const leftOfInkInventory = new Map<string, [number[], NoteAppearance[]]>();
/** Left-of-ink ticks 15 units left of their note: the nearest to a prefix. */
const farLeftOfInkInventory = new Map<string, [number[], NoteAppearance[]]>();

/** Index of a vertical tick among the 60 ordered candidates. */
function verticalIndex(note: NeumeGeometry['notes'][number], b: LayoutBounds) {
  const offset = Math.round(b.x + 0.75 - note.anchorX);
  const below = b.y > note.anchorY;
  const distance = below ? b.y - note.anchorY : note.anchorY - b.y - 7;
  const o = [0, -9, 9, -15, 15].indexOf(offset);
  const d = [10, 14, 18, 22, 26, 30].indexOf(Math.round(distance));
  return o < 0 || d < 0 ? -1 : (below ? 0 : 30) + o * 6 + d;
}

/**
 * Draws one case and checks: no throw; every requested sign placed, on its
 * own note; no sign touching body ink, a ledger stroke, a staff line,
 * another sign or an accidental. Records the fallback statistics.
 */
function audit(
  pitches: readonly number[],
  marks: Marks,
  accidentals: readonly AccidentalSpec[] = [],
) {
  current.drawings++;
  const key = `${caseKey(pitches, marks)}${
    accidentals.length ? ` | ${JSON.stringify(accidentals)}` : ''
  }`;
  let g: NeumeGeometry;
  try {
    g = drawUnnamed(pitches, marks, accidentals);
  } catch (error) {
    fail(`throws: ${String(error).slice(0, 90)}`, key);
    return;
  }
  const plain = plainOf(pitches);
  current.maxPerColumn = Math.max(current.maxPerColumn, plain.maxPerColumn);
  current.minSpacing = Math.min(current.minSpacing, plain.minSpacing);
  // The column properties the local bound rests on (record, section 2).
  if (plain.maxPerColumn > 2) fail('more than two notes in a column', key);
  if (plain.minSpacing < 10.5) fail('columns closer than 10.5', key);
  if (!plain.ordered) fail('anchors move left in note order', key);
  const base = g.bodyInk ?? g.ink;
  const body = base.slice(0, plain.bodyCount);
  const signs = base.slice(plain.bodyCount);
  const wanted: Record<Kind, number> = { episema: 0, vertical: 0, mora: 0 };
  for (const m of marks) {
    if (m.episema) wanted.episema++;
    if (m.verticalEpisema) wanted.vertical++;
    if (m.mora) wanted.mora++;
  }
  const placed: Record<Kind, number> = { episema: 0, vertical: 0, mora: 0 };
  for (const s of signs) placed[kindOf(s)]++;
  for (const k of ['episema', 'vertical', 'mora'] as const) {
    current.signs[k] += placed[k];
    if (placed[k] !== wanted[k])
      fail(`omitted ${k}`, `${key} (placed ${placed[k]} of ${wanted[k]})`);
  }
  g.notes.forEach((note, i) => {
    const m = marks[i] ?? {};
    if (
      Boolean(m.episema || m.verticalEpisema || m.mora) !==
      Boolean(note.modifierBounds)
    )
      fail('signs not on their own note', `${key} note ${i}`);
  });
  const rows = outerRows(plain.bounds);
  const inkLeft = Math.min(...body.map((s) => s.bounds.x));
  let usedFallback = false;
  const owners: Record<Kind, number[]> = {
    episema: marks.flatMap((m, i) => (m.episema ? [i] : [])),
    vertical: marks.flatMap((m, i) => (m.verticalEpisema ? [i] : [])),
    mora: marks.flatMap((m, i) => (m.mora ? [i] : [])),
  };
  const seen: Record<Kind, number> = { episema: 0, vertical: 0, mora: 0 };
  signs.forEach((s, i) => {
    const kind = kindOf(s);
    if (body.some((shape) => touchesInk(s.bounds, shape)))
      fail(`${kind} touches body ink`, key);
    if (ledgerStrokesNear(g.ledgers ?? [], s.bounds, 0).length)
      fail(`${kind} touches a ledger stroke`, key);
    for (let j = i + 1; j < signs.length; j++)
      if (area(s.bounds, signs[j].bounds) > 0)
        fail(`${kind} overlaps ${kindOf(signs[j])}`, key);
    for (const p of [0, 2, 4, 6]) {
      const y = bottomStaffY - p * 12;
      if (s.bounds.y < y + 0.5 && s.bounds.y + s.bounds.height > y - 0.5)
        fail(`${kind} on a staff line`, key);
    }
    for (const a of g.accidentals ?? [])
      if (area(s.bounds, a.ink.bounds) > 0)
        fail(`${kind} overlaps an accidental`, key);
    // Each kind is placed in note order: the n-th sign of a kind belongs to
    // the n-th note that asks for it.
    const note = g.notes[owners[kind][seen[kind]++]];
    if (kind === 'episema' && note) {
      const y = s.bounds.y;
      // A row at a distance from the note comes first; only then an outer row.
      const near = [16, 22, 28, 34, 40].some(
        (d) => y === note.anchorY - d || y === note.anchorY + d - 2,
      );
      const k = near
        ? -1
        : y <= rows.above
          ? (rows.above - y) / outerRowStep
          : (y - rows.below) / outerRowStep;
      if (!near && (!Number.isInteger(k) || k < 0))
        fail('episema on no candidate row', key);
      if (k > localRowBound) fail('episema beyond the local row bound', key);
      if (k === 0) current.outerPair++;
      if (k >= 1) {
        current.fallbackRows++;
        usedFallback = true;
        current.maxRow = better(current.maxRow, k, pitches, marks);
      }
      const distance = Math.abs(y + 1 - note.anchorY);
      if (k === 0)
        current.maxDistance = better(
          current.maxDistance,
          distance,
          pitches,
          marks,
        );
      if (k >= 1)
        current.maxFurtherDistance = better(
          current.maxFurtherDistance,
          distance,
          pitches,
          marks,
        );
    }
    if (kind === 'vertical' && note) {
      const left = s.bounds.x < inkLeft;
      if (left) {
        current.leftOfInk++;
        const offset = Math.round(s.bounds.x + 0.75 - note.anchorX);
        current.leftOfInkOffsets[offset] =
          (current.leftOfInkOffsets[offset] ?? 0) + 1;
        const inventory =
          offset <= -15 ? farLeftOfInkInventory : leftOfInkInventory;
        if (inventory.size < 2_000 && !accidentals.length)
          inventory.set(caseKey(pitches, marks), [[...pitches], [...marks]]);
      }
      const index = verticalIndex(note, s.bounds) + (left ? 60 : 0);
      current.maxVerticalIndex = better(
        current.maxVerticalIndex,
        index,
        pitches,
        marks,
      );
    }
  });
  if (usedFallback) {
    current.fallbackCases++;
    if (fallbackInventory.size < 2_000 && !accidentals.length)
      fallbackInventory.set(caseKey(pitches, marks), [
        [...pitches],
        [...marks],
      ]);
  }
}

/** Every assignment of {none, H, V, HV} per note, with and without a final mora. */
function* subsets(n: number): Generator<NoteAppearance[]> {
  for (let code = 0; code < 4 ** n; code++)
    for (const mora of [false, true]) {
      const marks: NoteAppearance[] = [];
      let c = code;
      for (let i = 0; i < n; i++) {
        const d = c % 4;
        c = Math.floor(c / 4);
        marks.push(mark(Boolean(d & 1), Boolean(d & 2), mora && i === n - 1));
      }
      yield marks;
    }
}
function exhaustive(lengths: number[], steps: number[], starts: number[]) {
  for (const start of starts)
    for (const pitches of contours(lengths, steps, start)) {
      if (!unnamed(pitches)) continue;
      current.groups++;
      for (const marks of subsets(pitches.length)) audit(pitches, marks);
    }
}
function randomMarks(random: () => number, n: number, p: number) {
  return Array.from({ length: n }, (_, i) =>
    mark(random() < p, random() < p, i === n - 1 && random() < 0.7),
  );
}
function walkIn(
  random: () => number,
  n: number,
  widest: number,
  low: number,
  high: number,
) {
  const pitches = [Math.round((low + high) / 2)];
  while (pitches.length < n) {
    const step = Math.round(random() * 2 * widest) - widest;
    pitches.push(Math.min(high, Math.max(low, (pitches.at(-1) ?? 0) + step)));
  }
  return pitches;
}
const everyMark = (n: number) =>
  Array.from({ length: n }, (_, i) => mark(true, true, i === n - 1));

// The sweeps of the preflight, with their seeds and generators unchanged.

it('A: every mark subset, 2–5 notes, steps −2..+2 from 0', () => {
  begin('A', 'Every mark subset; 2–5 notes, steps −2..+2, from 0');
  exhaustive([2, 3, 4, 5], [-2, -1, 0, 1, 2], [0]);
});
it('B: every mark subset, 2–4 notes, steps −4..+4', () => {
  begin('B', 'Every mark subset; 2–4 notes, steps −4..+4, from 0');
  exhaustive([2, 3, 4], [-4, -3, -2, -1, 0, 1, 2, 3, 4], [0]);
});
it('C: every mark subset, 2–3 notes, steps −8..+8', () => {
  begin('C', 'Every mark subset; 2–3 notes, steps −8..+8, from 0');
  exhaustive(
    [2, 3],
    [-8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8],
    [0],
  );
});
it('D: every mark subset, 2–4 notes, six registers', () => {
  begin(
    'D',
    'Every mark subset; 2–4 notes, steps −2..+2, from −10, −5, −1, 6, 9 and 14',
  );
  exhaustive([2, 3, 4], [-2, -1, 0, 1, 2], [-10, -5, -1, 6, 9, 14]);
});
it('E: every mark subset, 6 notes, steps −1..+1 (repeated pitches)', () => {
  begin(
    'E',
    'Every mark subset; 6 notes, steps −1..+1 (repeated pitches), from 3',
  );
  exhaustive([6], [-1, 0, 1], [3]);
});
it('F: seeded groups of 6 to 255 notes, random mixed subsets', () => {
  begin(
    'F',
    'Seed 20261220; 6–255 notes, steps up to 1–7, four registers, mark densities 0.1–1',
  );
  const random = seeded(20261220);
  for (const length of [6, 9, 13, 24, 46, 64, 128, 255])
    for (const widest of [1, 2, 3, 5, 7])
      for (const [low, high] of [
        [-6, 12],
        [-14, -2],
        [8, 20],
        [-12, 18],
      ])
        for (let s = 0; s < (length > 60 ? 3 : 12); s++) {
          const pitches = walkIn(random, length, widest, low, high);
          if (!unnamed(pitches)) continue;
          current.groups++;
          for (const p of [0.1, 0.3, 0.5, 0.8, 1])
            audit(pitches, randomMarks(random, length, p));
        }
});
it('G: adversarial dense patterns, every subset in 3-note windows', () => {
  begin(
    'G',
    'Repeated units (21 shapes × 7, 12, 30, 255 notes × 3 registers); every mark at once, and every subset of a 3-note window over no marks or every mark',
  );
  const units = [
    [0],
    [0, 1],
    [1, 0],
    [0, 0, 1],
    [0, 1, 1],
    [0, 2],
    [2, 0],
    [0, 1, 0, -1],
    [0, 4],
    [4, 0],
    [0, 7],
    [0, 0, 0, 1],
    [3, 2, 1],
    [1, 2, 3],
    [0, 3, 1, 4],
    [0, 1, 2, 1],
    [2, 1, 0, 1],
    [0, -1, 1],
    [5, 4, 5, 3],
    [0, 8, 0],
    [0, 1, 0],
  ];
  for (const unit of units)
    for (const n of [7, 12, 30, 255])
      for (const offset of [-9, 3, 13]) {
        const pitches = Array.from(
          { length: n },
          (_, i) => unit[i % unit.length] + offset,
        );
        if (!unnamed(pitches)) continue;
        current.groups++;
        const all = everyMark(n);
        audit(pitches, all);
        const windows =
          n > 30
            ? [0, Math.floor(n / 2), n - 3]
            : Array.from({ length: n - 2 }, (_, i) => i);
        for (const w of windows)
          for (const background of ['none', 'all'] as const)
            for (let code = 0; code < 64; code++) {
              const marks = Array.from({ length: n }, (_, i) => {
                if (i >= w && i < w + 3) {
                  const d = Math.floor(code / 4 ** (i - w)) % 4;
                  return mark(Boolean(d & 1), Boolean(d & 2), i === n - 1);
                }
                return background === 'all'
                  ? all[i]
                  : mark(false, false, i === n - 1);
              });
              audit(pitches, marks);
            }
      }
});
it('H: accidentals with signs', () => {
  begin(
    'H',
    'Seed 4242; prefix and note-attached flats and naturals with random marks, 2–5 notes, and 24, 64 and 255 notes',
  );
  const random = seeded(4242);
  for (const pitches of contours([2, 3, 4, 5], [-2, -1, 0, 1, 2], 0)) {
    if (!unnamed(pitches)) continue;
    current.groups++;
    for (let k = 0; k < 6; k++) {
      const marks = randomMarks(random, pitches.length, k < 2 ? 1 : 0.5);
      for (const kind of ['flat', 'natural'] as const) {
        audit(pitches, marks, [
          { kind, staffPosition: pitches[0], noteIndex: null },
        ]);
        const idx = Math.floor(random() * pitches.length);
        audit(pitches, marks, [
          { kind, staffPosition: pitches[idx], noteIndex: idx },
        ]);
      }
    }
  }
  for (const length of [24, 64, 255]) {
    const pitches = walkIn(random, length, 3, -6, 12);
    if (!unnamed(pitches)) continue;
    current.groups++;
    for (let i = 0; i < length; i += 5)
      audit(pitches, randomMarks(random, length, 0.6), [
        { kind: 'flat', staffPosition: pitches[0], noteIndex: null },
        { kind: 'natural', staffPosition: pitches[i], noteIndex: i },
      ]);
  }
});
it('I: targeted random groups of 6 to 12 notes', () => {
  begin(
    'I',
    'Seed 777; 40,000 groups of 6–12 notes, steps up to 3–8, within −6..12',
  );
  const random = seeded(777);
  let n = 0;
  while (n < 40_000) {
    const length = 6 + Math.floor(random() * 7);
    const widest = 3 + Math.floor(random() * 6);
    const pitches = walkIn(random, length, widest, -6, 12);
    if (!unnamed(pitches)) continue;
    current.groups++;
    audit(pitches, randomMarks(random, length, [0.3, 0.5, 0.8, 1][n % 4]));
    n++;
  }
});
it('J: the vertical fallback with every horizontal-episema fallback case', () => {
  begin(
    'J',
    'Each fallback case of A–I with vertical episemata added to every note, and with vertical episemata alone',
  );
  for (const [pitches, marks] of [...fallbackInventory.values()]) {
    current.groups++;
    audit(
      pitches,
      marks.map((m) => ({ ...m, verticalEpisema: true })),
    );
    audit(
      pitches,
      marks.map((m) => mark(false, true, Boolean(m.mora))),
    );
  }
});

it('N: every mark subset in more registers, for the left-of-ink fallback', () => {
  begin(
    'N',
    'Every mark subset; 2–4 notes, steps −3..+3, from −4, 0, 3, 6 and 10; and 5 notes, steps −2..+2, from −4, 3 and 8',
  );
  exhaustive([2, 3, 4], [-3, -2, -1, 0, 1, 2, 3], [-4, 0, 3, 6, 10]);
  exhaustive([5], [-2, -1, 0, 1, 2], [-4, 3, 8]);
});

const latestVertical = (): Extreme | null => current.maxVerticalIndex;

/** Hill-climbs toward the most crowded vertical-episema placement. */
it('K: adversarial search for vertical-episema exhaustion', () => {
  begin(
    'K',
    'Seed 5151; 24 hill-climbs of 1,000 steps on 3–12 notes, steps up to ±8, −10..18, every mark or episemata only; score: latest vertical candidate used (60+ is the left-of-ink fallback)',
  );
  const random = seeded(5151);
  const score = (pitches: number[], marks: Marks) => {
    const before = current.maxVerticalIndex;
    current.maxVerticalIndex = null;
    const failures = [...current.failures.values()].reduce(
      (sum, f) => sum + f.count,
      0,
    );
    audit(pitches, marks);
    const after = [...current.failures.values()].reduce(
      (sum, f) => sum + f.count,
      0,
    );
    const found = latestVertical();
    const value = after > failures ? 1_000 : (found?.value ?? -1);
    current.maxVerticalIndex =
      before && (!found || before.value >= found.value) ? before : found;
    return value;
  };
  for (let climb = 0; climb < 24; climb++) {
    const length = 3 + Math.floor(random() * 10);
    let pitches = walkIn(random, length, 1 + Math.floor(random() * 8), -10, 18);
    const marksOf = (n: number) =>
      climb % 2
        ? Array.from({ length: n }, () => mark(true, true, false))
        : everyMark(n);
    while (!unnamed(pitches)) pitches = walkIn(random, length, 4, -10, 18);
    current.groups++;
    let best = score(pitches, marksOf(length));
    for (let step = 0; step < 1_000; step++) {
      const next = [...pitches];
      const i = Math.floor(random() * next.length);
      next[i] = Math.min(
        18,
        Math.max(-10, next[i] + (Math.round(random() * 6) - 3 || 1)),
      );
      if (!unnamed(next)) continue;
      const value = score(next, marksOf(next.length));
      if (value >= best) {
        best = value;
        pitches = next;
      }
    }
  }
});

interface PrefixResult {
  cases: number;
  drawings: number;
  overlaps: number;
  minSeparation: number;
  minCase: string;
  minPitches: number[];
  minMarks: NoteAppearance[];
  minAccidentals: AccidentalSpec[];
}
let prefix: PrefixResult | undefined;
it('L: prefix accidentals beside left-of-ink vertical episemata', () => {
  const result: PrefixResult = {
    cases: 0,
    drawings: 0,
    overlaps: 0,
    minSeparation: Infinity,
    minCase: '',
    minPitches: [],
    minMarks: [],
    minAccidentals: [],
  };
  for (const [pitches, marks] of [
    ...farLeftOfInkInventory.values(),
    ...leftOfInkInventory.values(),
  ]) {
    result.cases++;
    const owners = [...new Set(pitches)];
    for (const kind of ['flat', 'natural'] as const)
      for (const p of owners)
        for (const second of [null, ...owners]) {
          const accidentals: AccidentalSpec[] = [
            { kind, staffPosition: p, noteIndex: null },
            ...(second === null
              ? []
              : [
                  {
                    kind:
                      kind === 'flat'
                        ? ('natural' as const)
                        : ('flat' as const),
                    staffPosition: second,
                    noteIndex: null,
                  },
                ]),
          ];
          result.drawings++;
          const g = drawUnnamed(pitches, marks, accidentals);
          const body = (g.bodyInk ?? []).slice(0, plainOf(pitches).bodyCount);
          const left = Math.min(...body.map((s) => s.bounds.x));
          const ticks = (g.bodyInk ?? []).filter(
            (s) =>
              s.kind === 'rect' &&
              s.rasterization === 'vertical-episema' &&
              s.bounds.x < left,
          );
          for (const t of ticks)
            for (const a of g.accidentals ?? []) {
              const sep = separation(t.bounds, a.ink.bounds);
              if (sep < 0) result.overlaps++;
              if (sep < result.minSeparation) {
                result.minSeparation = sep;
                result.minCase = `${caseKey(pitches, marks)} | ${JSON.stringify(accidentals)}`;
                result.minPitches = pitches;
                result.minMarks = marks;
                result.minAccidentals = accidentals;
              }
            }
        }
  }
  prefix = result;
});

interface LayoutResult {
  documents: number;
  layouts: number;
  failures: Map<string, string[]>;
  maxAboveStaff: number;
  maxBelowStaff: number;
}
let laid: LayoutResult | undefined;
const measure = (text: string) => {
  const count = [...text].length;
  return {
    width: count * 10,
    boundaries: Array.from({ length: count + 1 }, (_, i) => i * 10),
  };
};
function documentWith(pitches: readonly number[], marks: Marks): ChantDocument {
  const groups = [[3], pitches, [4, 2]].map((notes, g) =>
    uncheckedGroup(
      `g${g}`,
      notes.map((p, n): ChantNote => ({
        id: `g${g}-n${n}`,
        staffPosition: staffPosition(p),
        ...(g === 1 ? marks[n] : {}),
      })),
    ),
  );
  return {
    accidentals: [],
    clefChanges: [],
    divisions: [],
    lyricLanguage: 'la',
    title: 'Sign placement audit',
    clef: { type: 'c', staffLine: 3 },
    syllables: groups.map((group, s) => ({
      id: `s${s}`,
      text: `la${s}`,
      startsAtNeumeId: group.id,
      boundaryBefore: 'word',
    })),
    neumes: groups,
  };
}
it('M: rendered containment through layoutChant', () => {
  const result: LayoutResult = {
    documents: 0,
    layouts: 0,
    failures: new Map(),
    maxAboveStaff: 0,
    maxBelowStaff: 0,
  };
  const failLayout = (category: string, key: string) => {
    const list = result.failures.get(category) ?? [];
    if (list.length < 4) list.push(key);
    result.failures.set(category, list);
  };
  const random = seeded(31337);
  const cases: [number[], NoteAppearance[]][] = [...fallbackInventory.values()];
  for (const length of [46, 64, 128, 255])
    for (const [low, high] of [
      [-6, 12],
      [-14, -2],
      [8, 20],
    ]) {
      let pitches = walkIn(random, length, 4, low, high);
      while (!unnamed(pitches)) pitches = walkIn(random, length, 4, low, high);
      cases.push([pitches, everyMark(length)]);
      cases.push([pitches, randomMarks(random, length, 0.6)]);
    }
  for (const [pitches, marks] of cases) {
    const key = caseKey(pitches, marks);
    result.documents++;
    const document = documentWith(pitches, marks);
    const layout = layoutChant(document, measure);
    const again = layoutChant(document, measure);
    result.layouts += 2;
    if (JSON.stringify(layout) !== JSON.stringify(again))
      failLayout('not deterministic', key);
    const system = layout.systems.find((s) =>
      s.neumes.some((n) => n.neumeId === 'g1'),
    );
    const neume = system?.neumes.find((n) => n.neumeId === 'g1');
    if (!system || !neume) {
      failLayout('group not laid out', key);
      continue;
    }
    const bodyCount = plainOf(pitches).bodyCount;
    const signs = neume.ink.slice(bodyCount);
    const placed = signs.length;
    const wanted = marks.reduce(
      (sum, m) =>
        sum +
        (m.episema ? 1 : 0) +
        (m.verticalEpisema ? 1 : 0) +
        (m.mora ? 1 : 0),
      0,
    );
    if (placed !== wanted) failLayout('signs lost in layout', key);
    neume.notes.forEach((note, i) => {
      const m = marks[i] ?? {};
      if (
        Boolean(m.episema || m.verticalEpisema || m.mora) !==
        Boolean(note.modifierBounds)
      )
        failLayout('signs not on their own note', `${key} note ${i}`);
    });
    for (const s of layout.systems) {
      const top = s.lyrics.length ? lyricRowTop(s.lyricBaselineY) : Infinity;
      for (const n of s.neumes)
        for (const shape of n.ink) {
          const b = shape.bounds;
          if (b.y < s.musicBand.top || b.y + b.height > s.musicBand.bottom)
            failLayout('ink outside the resolved music band', key);
          if (b.y < s.y || b.y + b.height > s.y + s.height)
            failLayout('ink outside its system', key);
          if (
            b.x < layout.x ||
            b.y < layout.y ||
            b.x + b.width > layout.x + layout.width ||
            b.y + b.height > layout.y + layout.height
          )
            failLayout('ink outside the canvas', key);
          if (b.y + b.height > top)
            failLayout('ink below the lyric row top', key);
        }
    }
    for (const shape of signs) {
      result.maxAboveStaff = Math.max(
        result.maxAboveStaff,
        system.bottomStaffY - 72 - shape.bounds.y,
      );
      result.maxBelowStaff = Math.max(
        result.maxBelowStaff,
        shape.bounds.y + shape.bounds.height - system.bottomStaffY,
      );
    }
  }
  laid = result;
});

// Drawings for engraving review.

function sheetSvg(
  title: string,
  pitches: readonly number[],
  marks: Marks,
  accidentals: readonly AccidentalSpec[] = [],
): string {
  const g = drawUnnamed(pitches, marks, accidentals, 40);
  const bodyCount = plainOf(pitches).bodyCount;
  const base = g.bodyInk ?? g.ink;
  const left = Math.min(g.bounds.x, 20) - 10;
  const right = g.bounds.x + g.bounds.width + 30;
  const top = Math.min(g.bounds.y, bottomStaffY - 72) - 20;
  const bottom = Math.max(g.bounds.y + g.bounds.height, bottomStaffY) + 20;
  const colour: Record<Kind, string> = {
    episema: '#d62728',
    vertical: '#1f77b4',
    mora: '#2ca02c',
  };
  const shape = (s: InkShape, fill: string) =>
    s.kind === 'rect'
      ? `<rect x="${s.bounds.x}" y="${s.bounds.y}" width="${s.bounds.width}" height="${s.bounds.height}" rx="${s.radius}" fill="${fill}"/>`
      : `<path d="${s.d}" fill="${fill}"/>`;
  const parts = [
    ...[0, 2, 4, 6].map(
      (p) =>
        `<rect x="${left}" y="${bottomStaffY - p * 12 - 0.5}" width="${right - left}" height="1" fill="#999"/>`,
    ),
    ...(g.ledgers ?? []).flatMap((run) =>
      Array.from(
        { length: run.count },
        (_, k) =>
          `<rect x="${run.x1}" y="${run.topY + k * ledgerSpacing - ledgerThickness / 2}" width="${run.x2 - run.x1}" height="${ledgerThickness}" fill="#444"/>`,
      ),
    ),
    ...base.slice(0, bodyCount).map((s) => shape(s, '#000')),
    ...base.slice(bodyCount).map((s) => shape(s, colour[kindOf(s)])),
    ...(g.accidentals ?? []).map((a) => shape(a.ink, '#9467bd')),
  ];
  const width = right - left;
  const height = bottom - top + 40;
  const escape = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 2}" height="${height * 2}" viewBox="${left} ${top - 40} ${width} ${height}"><rect x="${left}" y="${top - 40}" width="${width}" height="${height}" fill="#fff"/><text x="${left + 4}" y="${top - 26}" font-family="sans-serif" font-size="9">${escape(title)}</text><text x="${left + 4}" y="${top - 14}" font-family="sans-serif" font-size="7">${escape(caseKey(pitches, marks))}</text>${parts.join('')}</svg>\n`;
}

/** The minimized reproductions of the preflight (silent loss before CN-5B-4). */
const minimized: [string, number[], string][] = [
  ['minimized-1', [3, 6, 7, 9, 12, 3], '- H H H - -'],
  ['minimized-2', [5, 0, 2, 3, 4, 7, 3], '- H H H H - -'],
  ['minimized-3', [3, 2, 3, 4, 7, 8, 10, 11, 3], '- - - H H H - - -'],
];

it('writes the record', async () => {
  mkdirSync(join(out, 'svg'), { recursive: true });
  const files: [string, string][] = [];
  for (const [name, pitches, marks] of minimized)
    files.push([
      `${name}.svg`,
      sheetSvg(
        `${name}: lost an episema before the preflight`,
        pitches,
        parseMarks(marks),
      ),
    ]);
  const largest = sweeps
    .flatMap((s) => (s.maxRow ? [{ sweep: s.name, ...s.maxRow }] : []))
    .sort((a, b) => b.value - a.value || a.key.localeCompare(b.key))
    .slice(0, 3);
  largest.forEach((e, i) =>
    files.push([
      `largest-row-${i + 1}.svg`,
      sheetSvg(`Sweep ${e.sweep}: outer row ${e.value}`, e.pitches, e.marks),
    ]),
  );
  const furthest = sweeps
    .flatMap((s) =>
      s.maxFurtherDistance ? [{ sweep: s.name, ...s.maxFurtherDistance }] : [],
    )
    .sort((a, b) => b.value - a.value || a.key.localeCompare(b.key))[0];
  if (furthest)
    files.push([
      'largest-further-row-distance.svg',
      sheetSvg(
        `Sweep ${furthest.sweep}: further-row episema ${furthest.value} units from its note`,
        furthest.pitches,
        furthest.marks,
      ),
    ]);
  const farthest = sweeps
    .flatMap((s) =>
      s.maxDistance ? [{ sweep: s.name, ...s.maxDistance }] : [],
    )
    .sort((a, b) => b.value - a.value || a.key.localeCompare(b.key))[0];
  if (farthest)
    files.push([
      'largest-row-0-distance.svg',
      sheetSvg(
        `Sweep ${farthest.sweep}: row-0 episema (the outer pair, as before CN-5B-4) ${farthest.value} units from its note`,
        farthest.pitches,
        farthest.marks,
      ),
    ]);
  const crowded = sweeps
    .flatMap((s) =>
      s.maxVerticalIndex ? [{ sweep: s.name, ...s.maxVerticalIndex }] : [],
    )
    .sort((a, b) => b.value - a.value || a.key.localeCompare(b.key))[0];
  if (crowded)
    files.push([
      'most-crowded-vertical.svg',
      sheetSvg(
        `Sweep ${crowded.sweep}: vertical candidate ${crowded.value}`,
        crowded.pitches,
        crowded.marks,
      ),
    ]);
  if (prefix?.minPitches.length)
    files.push([
      'closest-prefix-accidental.svg',
      sheetSvg(
        `Closest prefix accidental to a left-of-ink tick: ${prefix.minSeparation}`,
        prefix.minPitches,
        prefix.minMarks,
        prefix.minAccidentals,
      ),
    ]);
  for (const [name, svg] of files) writeFileSync(join(out, 'svg', name), svg);

  const number = (n: number) => n.toLocaleString('en-US');
  const lines = [
    '# CN-5B-4 rhythmic-sign audit (generated)',
    '',
    'Written by `scripts/verification/sign-placement/sign-placement.audit.ts`. Do not edit by hand; see [README.md](README.md).',
    '',
    '## Sweeps',
    '',
    '| Sweep | Cases | Groups | Drawings | H placed | V placed | Mora placed | Outer pair (row 0) | Largest row-0 distance | Further rows (cases) | Largest row | Largest further-row distance | Left-of-ink V (by offset) | Latest V candidate | Notes per column | Least column spacing | Failures |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...sweeps.map(
      (s) =>
        `| ${s.name} | ${s.description} | ${number(s.groups)} | ${number(s.drawings)} | ${number(s.signs.episema)} | ${number(s.signs.vertical)} | ${number(s.signs.mora)} | ${number(s.outerPair)} | ${s.maxDistance?.value ?? '–'} | ${number(s.fallbackRows)} (${number(s.fallbackCases)}) | ${s.maxRow?.value ?? '–'} | ${s.maxFurtherDistance?.value ?? '–'} | ${number(s.leftOfInk)}${
          s.leftOfInk
            ? ` (${Object.entries(s.leftOfInkOffsets)
                .sort(([a], [b]) => Number(a) - Number(b))
                .map(([o, c]) => `${o}: ${number(c)}`)
                .join(', ')})`
            : ''
        } | ${s.maxVerticalIndex?.value ?? '–'} | ${s.maxPerColumn} | ${Number.isFinite(s.minSpacing) ? s.minSpacing : '–'} | ${[...s.failures.values()].reduce((sum, f) => sum + f.count, 0)} |`,
    ),
    '',
    '## Failures',
    '',
    ...(sweeps.some((s) => s.failures.size)
      ? sweeps.flatMap((s) =>
          [...s.failures].map(
            ([category, f]) =>
              `- ${s.name}, ${category}: ${f.count}. ${f.examples.map((e) => `\`${shortKey(e)}\``).join('; ')}`,
          ),
        )
      : ['None.']),
    '',
    '## Extremes',
    '',
    ...sweeps.flatMap((s) => [
      ...(s.maxRow
        ? [
            `- ${s.name}, largest further row ${s.maxRow.value}: \`${shortKey(s.maxRow.key)}\``,
          ]
        : []),
      ...(s.maxFurtherDistance
        ? [
            `- ${s.name}, largest further-row distance ${s.maxFurtherDistance.value}: \`${shortKey(s.maxFurtherDistance.key)}\``,
          ]
        : []),
      ...(s.maxDistance
        ? [
            `- ${s.name}, largest row-0 distance ${s.maxDistance.value}: \`${shortKey(s.maxDistance.key)}\``,
          ]
        : []),
      ...(s.maxVerticalIndex
        ? [
            `- ${s.name}, latest vertical candidate ${s.maxVerticalIndex.value}: \`${shortKey(s.maxVerticalIndex.key)}\``,
          ]
        : []),
    ]),
    '',
    '## Prefix accidentals (L)',
    '',
    prefix
      ? `${number(prefix.cases)} cases with a left-of-ink tick, ${number(prefix.drawings)} drawings (each group pitch as the owner, flat and natural, alone or with a second prefix sign at each group pitch). Overlaps: ${prefix.overlaps}. Least separation between a left-of-ink tick and a prefix glyph: ${prefix.minSeparation} units, \`${prefix.minCase}\`.`
      : 'Not run.',
    '',
    '## Rendered containment (M)',
    '',
    laid
      ? `${number(laid.documents)} documents (every fallback case kept from A–I, and two 46-, 64-, 128- and 255-note groups in each of three registers), each laid out twice. Signs reach at most ${laid.maxAboveStaff} units above the top staff line and ${laid.maxBelowStaff} below the bottom line. Failures: ${
          laid.failures.size
            ? [...laid.failures]
                .map(
                  ([c, k]) => `${c} (${k.map((e) => `\`${e}\``).join('; ')})`,
                )
                .join('; ')
            : 'none'
        }.`
      : 'Not run.',
    '',
    '## Drawings',
    '',
    ...files.map(([name]) => `- [${name}](svg/${name})`),
    '',
  ];
  writeFileSync(
    join(out, 'extremes.generated.json'),
    `${JSON.stringify(
      sweeps.map((s) => ({
        sweep: s.name,
        largestRow: s.maxRow?.key ?? null,
        largestRow0Distance: s.maxDistance?.key ?? null,
        largestFurtherRowDistance: s.maxFurtherDistance?.key ?? null,
        latestVertical: s.maxVerticalIndex?.key ?? null,
        failures: Object.fromEntries(s.failures),
      })),
      null,
      1,
    )}\n`,
  );
  writeFileSync(
    join(out, 'README.generated.md'),
    await format(lines.join('\n'), { parser: 'markdown' }),
  );
});
