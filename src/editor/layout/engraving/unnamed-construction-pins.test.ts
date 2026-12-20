/**
 * CN-5B-2 unnamed-construction geometry pins (CN-5B plan, CN-5B-2 gate).
 *
 * Captured once, at the end of CN-5B-2, from `buildConstructionBody` on the
 * resolver's constructions of unnamed groups: the body only (ink and note
 * targets), before ledgers, signs and accidentals. Each line is a case key
 * and the exact `JSON.stringify` of its body, so values, order and property
 * order are pinned. Not to be regenerated in CN-5B without an owner
 * decision: a mismatch is a change to explain.
 */
import { describe, expect, it } from 'vitest';
import { staffPosition } from '../../domain/chant-document';
import { exactLine, sha256 } from '../geometry-cases-test-support';
import { buildConstructionBody } from './build-construction-body';
import type { OpenEngravingConstruction } from './open-engraving-construction';
import { between, seeded } from './open-engraving-test-support';
import { resolveGroupEngraving } from './resolve-group-engraving';

interface Pin {
  readonly cases: number;
  readonly throws: number;
  readonly digest: string;
}

async function pinOf(lines: readonly string[]): Promise<Pin> {
  return {
    cases: lines.length,
    throws: lines.filter((line) => line.includes('\tthrow\t')).length,
    digest: await sha256(lines),
  };
}

function bodyLine(
  pitches: readonly number[],
  leftX = 50,
  bottomStaffY = 140,
  key = pitches.join(','),
  construction?: OpenEngravingConstruction,
): string {
  const positions = pitches.map(staffPosition);
  return exactLine(`${key}@${leftX},${bottomStaffY}`, () =>
    buildConstructionBody(
      construction ??
        resolveGroupEngraving({
          positions,
          appearance: pitches.map(() => ({})),
        }),
      positions,
      leftX,
      bottomStaffY,
    ),
  );
}

function* sequences(
  length: number,
  steps: readonly number[],
  start: number,
): Generator<number[]> {
  if (length === 1) return yield [start];
  for (const head of sequences(length - 1, steps, start))
    for (const step of steps) yield [...head, (head.at(-1) ?? 0) + step];
}

const unnamed = (pitches: readonly number[]) =>
  resolveGroupEngraving({
    positions: pitches.map(staffPosition),
    appearance: pitches.map(() => ({})),
  }).profile === 'unnamed-group';

function unnamedGroups(
  lengths: readonly number[],
  steps: readonly number[],
  start: number,
): number[][] {
  return lengths.flatMap((length) =>
    [...sequences(length, steps, start)].filter(unnamed),
  );
}

/** The first group of each junction combination, 1 to 7 notes, −2..+2. */
function firstPerCombination(): number[][] {
  const seen = new Set<string>();
  const chosen: number[][] = [];
  for (const pitches of unnamedGroups(
    [2, 3, 4, 5, 6, 7],
    [-2, -1, 0, 1, 2],
    0,
  )) {
    const { parts } = resolveGroupEngraving({
      positions: pitches.map(staffPosition),
      appearance: pitches.map(() => ({})),
    });
    const fresh = parts.flatMap((part, index) => {
      const previous = parts[index - 1];
      if (!previous) return [];
      const last = pitches[previous.notes.start + previous.notes.count - 1];
      const first = pitches[part.notes.start];
      const name = (p: typeof part) =>
        p.type === 'element' ? p.element : p.construction;
      const key = `${name(previous)} ${name(part)} ${Math.sign((first ?? 0) - (last ?? 0))} ${part.junction}`;
      return seen.has(key) ? [] : [key];
    });
    if (!fresh.length) continue;
    for (const key of fresh) seen.add(key);
    chosen.push(pitches);
  }
  return chosen;
}

describe('unnamed-construction geometry pins (CN-5B-2)', () => {
  it('every unnamed group of 1 to 5 notes, steps −2..+2', async () => {
    const lines = unnamedGroups([1, 2, 3, 4, 5], [-2, -1, 0, 1, 2], 0).map(
      (pitches) => bodyLine(pitches),
    );
    expect(await pinOf(lines)).toEqual(PINS.short);
  });

  it('one group per junction combination, at three origins', async () => {
    const groups = firstPerCombination();
    const lines = [
      [50, 140],
      [0, 0],
      [13.37, 211.5],
    ].flatMap(([leftX, bottomStaffY]) =>
      groups.map((pitches) => bodyLine(pitches, leftX, bottomStaffY)),
    );
    expect(await pinOf(lines)).toEqual(PINS.combinations);
  });

  it('wide intervals: four notes by thirds, fifths and octaves, on and off the staff', async () => {
    const wide = [-7, -4, -2, 0, 2, 4, 7];
    const lines = [-12, 3, 14].flatMap((start) =>
      unnamedGroups([2, 3, 4], wide, start).map((pitches) => bodyLine(pitches)),
    );
    expect(await pinOf(lines)).toEqual(PINS.wide);
  });

  it('long groups: generated contours, seeded walks and 1,000 notes', async () => {
    const generators: Record<string, (n: number) => number[]> = {
      ascent: (n) => Array.from({ length: n }, (_, i) => i),
      descent: (n) => Array.from({ length: n }, (_, i) => 6 - i),
      alternation: (n) => Array.from({ length: n }, (_, i) => i % 2),
      'up-down-down': (n) =>
        Array.from({ length: n }, (_, i) => [0, 2, 1][i % 3] ?? 0),
      repeated: (n) => Array.from({ length: n }, () => 3),
    };
    const lines = Object.entries(generators).flatMap(([name, generate]) =>
      [6, 13, 33, 255].map((length) =>
        bodyLine(generate(length), 50, 140, `${name} ${length}`),
      ),
    );
    for (let seed = 1; seed <= 3; seed++) {
      const next = seeded(seed);
      for (const length of [16, 64, 255]) {
        const pitches = [between(next, -10, 16)];
        while (pitches.length < length)
          pitches.push((pitches.at(-1) ?? 0) + between(next, -7, 7));
        lines.push(bodyLine(pitches, 50, 140, `walk ${seed}/${length}`));
      }
    }
    const next = seeded(1000);
    const walk = [0];
    while (walk.length < 1000)
      walk.push((walk.at(-1) ?? 0) + between(next, -4, 4));
    lines.push(bodyLine(walk, 50, 140, 'walk 1000'));
    expect(await pinOf(lines)).toEqual(PINS.long);
  });

  it('named cases: Clivis to Porrectus, the injected clear gap, long Climacus', async () => {
    const clear: OpenEngravingConstruction = {
      profile: 'unnamed-group',
      lyricAnchor: 'first-part',
      parts: [
        { notes: { start: 0, count: 2 }, type: 'element', element: 'podatus' },
        {
          notes: { start: 2, count: 2 },
          junction: 'clear-gap',
          type: 'element',
          element: 'clivis',
        },
        {
          notes: { start: 4, count: 1 },
          junction: 'clear-gap',
          type: 'element',
          element: 'punctum',
        },
      ],
    };
    const lines = [
      bodyLine([8, 6, 7, 5, 6, 4, 5], 50, 140, 'clivis-porrectus'),
      bodyLine([3, 5, 2, 0, -2], 50, 140, 'clear-gap', clear),
      ...[6, 7, 8, 12, 20].map((count) =>
        bodyLine(
          Array.from({ length: count }, (_, i) => 6 - i * (count % 2 ? 2 : 1)),
          50,
          140,
          `climacus ${count}`,
        ),
      ),
    ];
    expect(await pinOf(lines)).toEqual(PINS.named);
  });
});

const PINS = {
  short: {
    cases: 654,
    throws: 0,
    digest: '55c2a315230b9d7e9cb5c00b9cb3449b28dd2f50e248c1bcde3fd82b605b0d84',
  },
  combinations: {
    cases: 222,
    throws: 0,
    digest: '03a40036925e8ebbfd1b2430aea04c2f930a94c594686b9ae70cc576e84da604',
  },
  wide: {
    cases: 498,
    throws: 0,
    digest: 'e8f0f2c880075d1368e2560bf06934d44b9fcdcafd00ce3cd8f4be22e4ab6583',
  },
  long: {
    cases: 30,
    throws: 0,
    digest: '8886da0cf4c0a573a3abb6ccc93d80efdd0af88cd8a15a7495dd495468255600',
  },
  named: {
    cases: 7,
    throws: 0,
    digest: '2272b71b4774e6812b0ed69b8c418f40614525a5eaf2439d2f186ec99afc54b5',
  },
} as const satisfies Record<string, Pin>;
