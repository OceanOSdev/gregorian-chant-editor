/**
 * CN-5B-2: general junction geometry, targets and obstacles (CN-5A.3
 * design, sections 3.3 to 3.6). Unnamed constructions are reached only
 * here, by drawing resolver output with `buildConstructionBody`.
 */
import { describe, expect, it } from 'vitest';
import { staffPosition } from '../../domain/chant-document';
import {
  bundledExamples,
  loadBundledExample,
} from '../../examples/bundled-examples';
import { figureCases } from '../geometry-cases-test-support';
import { getInkBounds } from '../neumes/shared';
import { buildConstructionBody } from './build-construction-body';
import { verticalObstacles } from './construction-obstacles';
import type { Junction } from './engraving-construction';
import {
  checkObstacles,
  checkRisingClearance,
  checkTargetsAndInk,
  checkVerticalEpisemata,
  drawConstruction,
  drawGroup,
  stemBottom,
  type Drawing,
} from './junction-geometry-test-support';
import type {
  GeneralJunction,
  OpenEngravingConstruction,
} from './open-engraving-construction';
import { between, partName, seeded } from './open-engraving-test-support';
import { resolveGroupEngraving } from './resolve-group-engraving';
import { engravingRequestFor, resolveEngraving } from './resolve-engraving';

/** Each general junction's ancestor (design, section 3.3). */
const ancestry: Readonly<Partial<Record<Junction, GeneralJunction>>> = {
  'subpunctis-tail': 'diamond-tail',
  'resupinus-gap': 'after-diamonds',
  'repeated-head': 'unison-gap',
  'resupinus-stem': 'rising-porrectus',
  'staircase-column': 'adjacent-column',
  'flexus-column': 'adjacent-column',
};

const origins = [
  [50, 140],
  [0, 0],
  [13.5, 211.5],
] as const;

describe('general junctions: reduction evidence (design, section 3.6)', () => {
  const cases = figureCases({
    starts: [-2, 0, 1, 3, 6],
    steps: [-3, -2, -1, 0, 1, 2, 3],
  })
    .map((item) => ({
      ...item,
      construction: resolveEngraving(engravingRequestFor(item.figure)),
    }))
    .filter(({ construction }) =>
      construction.parts.some(
        (part) => part.junction && part.junction in ancestry,
      ),
    );

  it('yields the ancestor’s placement, targets and obstacles on its inputs', () => {
    const seen = new Set<string>();
    for (const { key, positions, construction } of cases) {
      const general: OpenEngravingConstruction = {
        ...construction,
        parts: [
          construction.parts[0],
          ...construction.parts.slice(1).map((part) => {
            const junction = part.junction && ancestry[part.junction];
            if (part.junction) seen.add(`${part.junction}>${junction}`);
            return junction ? { ...part, junction } : part;
          }),
        ],
      };
      for (const [leftX, bottomStaffY] of origins) {
        const body = (c: OpenEngravingConstruction) =>
          buildConstructionBody(c, positions, leftX, bottomStaffY);
        const [before, after] = [body(construction), body(general)];
        const label = `${key} at ${leftX},${bottomStaffY}`;
        expect(JSON.stringify(after), label).toBe(JSON.stringify(before));
        const obstacles = (c: OpenEngravingConstruction, b = before) =>
          JSON.stringify(
            verticalObstacles(c, { ...b, bounds: getInkBounds(b.ink) }),
          );
        expect(obstacles(general, after), label).toBe(obstacles(construction));
      }
    }
    expect([...seen].sort()).toEqual(
      Object.entries(ancestry)
        .map(([from, to]) => `${from}>${to}`)
        .sort(),
    );
    expect(cases.length).toBe(REDUCTION_CASES);
  });
});

/** All step sequences of these lengths from 0. */
function* sequences(
  lengths: readonly number[],
  steps: readonly number[],
  start = 0,
): Generator<number[]> {
  function* tails(length: number): Generator<number[]> {
    if (length === 0) return yield [];
    for (const tail of tails(length - 1))
      for (const step of steps) yield [step, ...tail];
  }
  for (const length of lengths)
    for (const tail of tails(length - 1)) {
      const pitches = [start];
      for (const step of tail) pitches.push((pitches.at(-1) ?? 0) + step);
      yield pitches;
    }
}

const unnamed = (pitches: readonly number[]) =>
  resolveGroupEngraving({
    positions: pitches.map(staffPosition),
    appearance: pitches.map(() => ({})),
  }).profile === 'unnamed-group';

/** Each adjacent pair of parts: names, relation and junction. */
function combinations({ construction, positions }: Drawing): string[] {
  return construction.parts.flatMap((part, index) => {
    const previous = construction.parts[index - 1];
    if (!previous) return [];
    const last = positions[previous.notes.start + previous.notes.count - 1];
    const first = positions[part.notes.start];
    if (last === undefined || first === undefined) throw new Error();
    const relation = first > last ? 'above' : first < last ? 'below' : 'on';
    return [
      `${partName(previous)} ${partName(part)} ${relation} ${part.junction}`,
    ];
  });
}

const short = [-2, -1, 0, 1, 2];

describe('general junctions: every combination, drawn (window: 1–7 notes, steps −2..+2, from 0)', () => {
  it.each([[[1, 2, 3, 4, 5]], [[6]], [[7]]])(
    'one target per note, no overlapping targets or ink, for %j notes',
    (lengths) => {
      for (const pitches of sequences(lengths, short))
        if (unnamed(pitches)) checkTargetsAndInk(drawGroup(pitches));
    },
  );

  it('draws all 74 combinations of the pinned inventory', () => {
    const drawn = [...examples().keys()];
    expect(drawn).toHaveLength(74);
    expect(drawn.some((c) => c.endsWith('clear-gap'))).toBe(false);
  });
});

let examplesByCombination: Map<string, number[][]> | undefined;

/**
 * Four groups per combination of the window, the shortest first. Computed
 * once, by the first test that asks.
 */
function examples(): Map<string, number[][]> {
  if (examplesByCombination) return examplesByCombination;
  const byCombination = new Map<string, number[][]>();
  for (const pitches of sequences([2, 3, 4, 5, 6, 7], short)) {
    if (!unnamed(pitches)) continue;
    for (const combination of combinations(drawGroup(pitches))) {
      const list = byCombination.get(combination) ?? [];
      if (list.length < 4) list.push(pitches);
      byCombination.set(combination, list);
    }
  }
  examplesByCombination = byCombination;
  return byCombination;
}

describe('general junctions: obstacles (ADR 0030)', () => {
  it('cover every head and every stem, at its column and length, for every unnamed group of up to 7 notes', () => {
    let count = 0;
    for (const pitches of sequences([1, 2, 3, 4, 5, 6, 7], short))
      if (unnamed(pitches)) {
        checkObstacles(drawGroup(pitches));
        count++;
      }
    expect(count).toBe(19_404);
  });

  it('place a vertical episema clear of painted ink on every note of every unnamed group of up to 5 notes', () => {
    let count = 0;
    for (const pitches of sequences([1, 2, 3, 4, 5], short))
      if (unnamed(pitches)) {
        checkVerticalEpisemata(drawGroup(pitches));
        count++;
      }
    expect(count).toBe(654);
  });

  it('place a vertical episema clear of painted ink on every note of four groups per combination', () => {
    const chosen = examples();
    expect(chosen.size).toBe(74);
    for (const [combination, groups] of chosen)
      for (const pitches of groups)
        checkVerticalEpisemata(
          drawGroup(pitches, `${combination}: ${pitches}`),
        );
  });
});

describe('general junctions: wide, long and marked groups', () => {
  it.each([-12, 0, 3, 14])(
    'wide intervals (thirds, fifths, octaves) from %i, at three origins',
    (start) => {
      const wide = [-7, -4, -2, 0, 2, 4, 7];
      for (const pitches of sequences([2, 3, 4, 5], wide, start)) {
        if (!unnamed(pitches)) continue;
        for (const [leftX, bottomStaffY] of origins) {
          const drawing = drawGroup(
            pitches,
            `${pitches} at ${leftX}`,
            leftX,
            bottomStaffY,
          );
          checkTargetsAndInk(drawing);
          checkObstacles(drawing);
        }
      }
    },
  );

  it('wide intervals: a vertical episema on every note of the five-note groups from the staff', () => {
    const wide = [-7, -4, -2, 0, 2, 4, 7];
    for (const pitches of sequences([5], wide, 3))
      if (unnamed(pitches)) checkVerticalEpisemata(drawGroup(pitches));
  });

  const lengths = [6, 7, 8, 9, 10, 11, 12, 13, 16, 31, 32, 33, 64, 127, 255];

  const generators: Record<string, (n: number) => number[]> = {
    ascent: (n) => Array.from({ length: n }, (_, i) => i),
    descent: (n) => Array.from({ length: n }, (_, i) => -i),
    'alternation by step': (n) => Array.from({ length: n }, (_, i) => i % 2),
    'alternation by fifth': (n) =>
      Array.from({ length: n }, (_, i) => (i % 2) * 4),
    'up, down, down': (n) =>
      Array.from({ length: n }, (_, i) => [0, 2, 1][i % 3] ?? 0),
    'repeated pitch': (n) => Array.from({ length: n }, () => 3),
    'repeated pairs': (n) => Array.from({ length: n }, (_, i) => i >> 1),
  };

  it.each(Object.keys(generators))('%s, 6 to 255 notes', (name) => {
    for (const length of lengths) {
      const drawing = drawGroup(
        generators[name]?.(length) ?? [],
        `${name} ${length}`,
      );
      checkTargetsAndInk(drawing);
      checkObstacles(drawing);
    }
  });

  it('seeded random walks with steps up to an octave, 6 to 255 notes', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const next = seeded(seed);
      for (const length of lengths) {
        const pitches = [between(next, -10, 16)];
        while (pitches.length < length)
          pitches.push((pitches.at(-1) ?? 0) + between(next, -7, 7));
        const drawing = drawGroup(pitches, `walk ${seed}/${length}`);
        checkTargetsAndInk(drawing);
        checkObstacles(drawing);
        if (length <= 16) checkVerticalEpisemata(drawing);
      }
    }
  });

  it('every bundled example end to end, and 1,000 notes', () => {
    for (const { id } of bundledExamples) {
      const melody = loadBundledExample(id).neumes.flatMap((group) =>
        group.notes.map((note) => note.staffPosition),
      );
      const drawing = drawGroup(melody, id);
      checkTargetsAndInk(drawing);
      checkObstacles(drawing);
    }
    const next = seeded(1000);
    const pitches = [0];
    while (pitches.length < 1000)
      pitches.push((pitches.at(-1) ?? 0) + between(next, -4, 4));
    const drawing = drawGroup(pitches, 'walk 1000');
    checkTargetsAndInk(drawing);
    checkObstacles(drawing);
  });

  it('draws the same body with any episemata and a final mora', () => {
    const next = seeded(7);
    for (const length of [6, 9, 33]) {
      const pitches = [0];
      while (pitches.length < length)
        pitches.push((pitches.at(-1) ?? 0) + between(next, -4, 4));
      const marked = resolveGroupEngraving({
        positions: pitches.map(staffPosition),
        appearance: pitches.map((_, i) => ({
          episema: true as const,
          verticalEpisema: true as const,
          ...(i === pitches.length - 1 ? { mora: 1 as const } : {}),
        })),
      });
      expect(drawConstruction(marked, pitches, 'marked').body).toEqual(
        drawGroup(pitches).body,
      );
    }
  });
});

describe('general junctions: named cases', () => {
  it('Clivis to Porrectus: the rising stem reaches the Clivis’s lower head, beside it', () => {
    // hfgefde (design, section 3.4): Clivis, Clivis by row 4e, then a
    // Porrectus by row 4a that starts above the second Clivis.
    const drawing = drawGroup([8, 6, 7, 5, 6, 4, 5], 'clivis-porrectus');
    const shapes = drawing.construction.parts.map(
      (part) => `${partName(part)}<${part.junction ?? ''}>`,
    );
    expect(shapes).toContain('porrectus<rising-porrectus>');
    const index = drawing.construction.parts.findIndex(
      (part) => part.junction === 'rising-porrectus',
    );
    const [clivis, porrectus] = [
      drawing.parts[index - 1],
      drawing.parts[index],
    ];
    if (!clivis || !porrectus) throw new Error('parts');
    const lower = clivis.notes.at(-1);
    if (!lower) throw new Error('clivis');
    // The stroke starts at the Clivis's right edge and its stem ends at the
    // lower head's underside: no stem through the head.
    expect(porrectus.bounds.x).toBe(clivis.bounds.x + clivis.bounds.width);
    expect(stemBottom(porrectus)).toBe(lower.anchorY + 6);
    checkTargetsAndInk(drawing);
    checkObstacles(drawing);
    checkVerticalEpisemata(drawing);
    expect(checkRisingClearance(drawing)).toBeGreaterThanOrEqual(2);
  });

  it('clear gap: an injected combination outside the table draws apart, with a target per note', () => {
    const construction: OpenEngravingConstruction = {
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
    // The Clivis starts below the Podatus, the Punctum below the Clivis.
    const drawing = drawConstruction(construction, [3, 5, 2, 0, -2], 'clear');
    const [pes, clivis, punctum] = drawing.parts;
    if (!pes || !clivis || !punctum) throw new Error('parts');
    expect(clivis.bounds.x).toBe(pes.bounds.x + pes.bounds.width + 6);
    expect(punctum.bounds.x).toBe(clivis.bounds.x + clivis.bounds.width + 6);
    checkTargetsAndInk(drawing);
    checkObstacles(drawing);
    checkVerticalEpisemata(drawing);
  });

  it('lifts the Climacus limit: descents of 6 to 40 notes keep spaced diamonds', () => {
    for (let count = 6; count <= 40; count++) {
      const pitches = Array.from({ length: count }, (_, i) => 6 - i);
      const drawing = drawGroup(pitches, `descent ${count}`);
      expect(drawing.construction.parts).toHaveLength(1);
      const centres = drawing.body.notes.map((note) => note.anchorX);
      for (let i = 2; i < centres.length; i++)
        expect((centres[i] ?? 0) - (centres[i - 1] ?? 0)).toBe(10.5);
      checkTargetsAndInk(drawing);
      checkObstacles(drawing);
    }
  });
});

const REDUCTION_CASES = 1495;
