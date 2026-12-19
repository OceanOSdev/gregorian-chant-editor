/**
 * The CN-4 resolution inventory (docs/plans/cn-4-compositional-engraving-
 * resolution.md, section 5.4): invariants I1–I7 over the geometry
 * baseline's candidate space (its starts, steps, kinds, liquescent
 * appearances and single-note forms). Rhythmic marks are left out because
 * resolution does not read them (see resolve-engraving.test.ts) and only
 * narrow which of these cases are valid.
 */
import { describe, expect, it } from 'vitest';
import { staffPosition } from '../../domain/chant-document';
import { figureCases } from '../geometry-cases-test-support';
import { buildNeumeGeometry, type GeometryKind } from '../neume-geometry';
import { buildConstructionBody } from './build-construction-body';
import { drawPart, partPositions } from './draw-part';
import type {
  EngravingConstruction,
  EngravingPart,
  EngravingProfile,
  Junction,
} from './engraving-construction';
import { engravingRequestFor, resolveEngraving } from './resolve-engraving';

const name = (part: EngravingPart) =>
  part.type === 'element' ? part.element : part.construction;

/** A readable construction: `name[start+count]<junction>`, then the anchor. */
function shapeOf({ parts, lyricAnchor }: EngravingConstruction): string {
  return [
    ...parts.map(
      (part) =>
        `${name(part)}[${part.notes.start}+${part.notes.count}]` +
        (part.junction ? `<${part.junction}>` : ''),
    ),
    ...(lyricAnchor === 'centre-of-heads' ? ['@centre'] : []),
  ].join(' ');
}

const inventory = figureCases({
  starts: [-2, 0, 1, 3, 6],
  steps: [-3, -2, -1, 0, 1, 2, 3],
}).map((item) => {
  const request = engravingRequestFor(item.figure);
  return { ...item, request, construction: resolveEngraving(request) };
});

describe('resolution inventory', () => {
  it('resolves every valid case (I1)', () => {
    expect(inventory.length).toBe(INVENTORY_CASES);
    const counts: Partial<Record<EngravingProfile, number>> = {};
    for (const { construction } of inventory)
      counts[construction.profile] = (counts[construction.profile] ?? 0) + 1;
    expect(counts).toEqual(PROFILE_CASES);
  });

  it('covers every note once, in order, with junctions after the first part (I2, I3)', () => {
    for (const { key, positions, construction } of inventory) {
      let next = 0;
      construction.parts.forEach((part, index) => {
        expect(part.notes.start, key).toBe(next);
        expect(part.notes.count, key).toBeGreaterThan(0);
        expect(part.junction === undefined, key).toBe(index === 0);
        next += part.notes.count;
      });
      expect(next, key).toBe(positions.length);
    }
  });

  it('places each junction only between its documented parts (I4)', () => {
    const seen = new Set<Junction>();
    for (const { key, construction } of inventory)
      construction.parts.forEach((part, index) => {
        if (!part.junction) return;
        seen.add(part.junction);
        const previous = construction.parts[index - 1];
        expect(
          JUNCTIONS[part.junction].pairs,
          `${key}: ${part.junction}`,
        ).toContainEqual([previous && name(previous), name(part)]);
      });
    expect([...seen].sort()).toEqual(Object.keys(JUNCTIONS).sort());
  });

  it('rules the preceding part exactly where the junction table says (CN-4c)', () => {
    const cases: readonly (readonly [
      Junction,
      GeometryKind,
      readonly number[],
    ])[] = [
      ['repeated-head', 'bistropha', [1, 1]],
      ['scandicus-adjacent-pes', 'scandicus', [1, 2, 3]],
      ['staircase-column', 'scandicus', [1, 2, 3, 4]],
      ['subpunctis-tail', 'pes-subpunctis', [1, 3, 2, 1]],
      ['flexus-column', 'scandicus-flexus', [1, 2, 4, 3]],
      ['resupinus-stem', 'torculus-resupinus', [1, 3, 2, 3]],
      ['resupinus-gap', 'climacus-resupinus', [4, 3, 2, 3]],
    ];
    expect(cases.map(([junction]) => junction).sort()).toEqual(
      Object.keys(JUNCTIONS).sort(),
    );
    for (const [junction, figure, pitches] of cases) {
      const positions = pitches.map(staffPosition);
      const construction = resolveEngraving({
        figure,
        positions,
        appearance: positions.map(() => ({})),
      });
      const [first, second] = construction.parts;
      expect(second?.junction, junction).toBe(junction);
      const alone = drawPart(first, partPositions(first, positions), 50, 140);
      const joined = buildConstructionBody(construction, positions, 50, 140);
      const targets = (notes: typeof alone.notes) =>
        notes.map((note) => note.hitBounds);
      const ruled = JSON.stringify(
        targets(joined.notes.slice(0, first.notes.count)),
      );
      expect(ruled !== JSON.stringify(targets(alone.notes)), junction).toBe(
        JUNCTIONS[junction].rulesPreceding,
      );
    }
  });

  it('rules the first repeated head as well as later ones', () => {
    // The first part has no junction, yet current geometry gives every head,
    // the first included, the 18-unit band that `repeated-head` assigns.
    const own = buildNeumeGeometry('punctum', [staffPosition(1)], 0, 0).notes[0]
      ?.hitBounds;
    for (const figure of ['bistropha', 'tristropha'] as const) {
      const positions = (figure === 'bistropha' ? [1, 1] : [1, 1, 1]).map(
        staffPosition,
      );
      const { notes } = buildNeumeGeometry(figure, positions, 0, 0);
      for (const note of notes)
        expect(note.hitBounds).toMatchObject({ x: note.x - 3, width: 18 });
      expect(notes[0]?.hitBounds).not.toEqual(own);
    }
    expect(JUNCTIONS['repeated-head'].rulesPreceding).toBe(true);
  });

  it('gives each profile one shape per note count (I5)', () => {
    const shapes: Record<string, Record<number, string>> = {};
    for (const { construction, positions } of inventory) {
      const byCount = (shapes[construction.profile] ??= {});
      const shape = shapeOf(construction);
      expect(byCount[positions.length] ?? shape).toBe(shape);
      byCount[positions.length] = shape;
    }
    expect(shapes).toEqual(PROFILE_SHAPES);
  });

  it('is transposition-invariant (I6)', () => {
    for (const { key, request, construction } of inventory)
      for (const shift of [-5, 7])
        expect(
          resolveEngraving({
            ...request,
            positions: request.positions.map((p) => staffPosition(p + shift)),
          }),
          `${key} shifted by ${shift}`,
        ).toEqual(construction);
  });

  it('depends on intervals only for the documented Scandicus choice (I7)', () => {
    const bySignature = new Map<string, EngravingConstruction>();
    for (const { key, request, construction } of inventory) {
      const { positions, appearance } = request;
      const signature = [
        request.figure,
        positions
          .slice(1)
          .map((p, i) => Math.sign(p - positions[i]))
          .join(','),
        appearance.map((note) => note.form ?? '-').join(','),
      ].join('|');
      if (
        construction.profile === 'scandicus/punctum+pes' ||
        construction.profile === 'scandicus/fitted'
      ) {
        const [a, b, c] = positions;
        expect(construction.profile, key).toBe(
          b - a === 1 && Math.abs(c - b) === 1
            ? 'scandicus/punctum+pes'
            : 'scandicus/fitted',
        );
        continue;
      }
      const first = bySignature.get(signature) ?? construction;
      expect(construction, key).toEqual(first);
      bySignature.set(signature, first);
    }
  });
});

const INVENTORY_CASES = 2500;

const PROFILE_CASES: Record<EngravingProfile, number> = {
  punctum: 5,
  'authored-virga': 5,
  'authored-inclinatum': 5,
  podatus: 15,
  'quilismatic-podatus': 15,
  epiphonus: 15,
  'augmentative-pes': 15,
  clivis: 15,
  cephalicus: 15,
  'repeated-heads': 10,
  'scandicus/punctum+pes': 5,
  'quilismatic-scandicus': 45,
  'scandicus/fitted': 40,
  'extended-scandicus/pes+pes': 135,
  'extended-scandicus/pes+punctum+pes': 405,
  climacus: 585,
  torculus: 45,
  porrectus: 45,
  'pes-subpunctis': 540,
  'torculus-resupinus': 135,
  'porrectus-flexus': 135,
  'scandicus-flexus': 135,
  'climacus-resupinus': 135,
};

/**
 * Every documented junction (plan 2.5): the part pairs it may join, and
 * whether it also rules the preceding part's pointer ownership. The second
 * field is not read by the resolver; it pins the contract that construction
 * execution (CN-4c) must keep. `repeated-head` rules both heads, so the first
 * head is covered even though the first part has no junction.
 */
const JUNCTIONS: Record<
  Junction,
  {
    readonly pairs: readonly (readonly [string, string])[];
    readonly rulesPreceding: boolean;
  }
> = {
  'scandicus-adjacent-pes': {
    pairs: [['punctum', 'podatus']],
    rulesPreceding: true,
  },
  'staircase-column': {
    pairs: [
      ['podatus', 'podatus'],
      ['podatus', 'punctum'],
      ['punctum', 'podatus'],
    ],
    rulesPreceding: true,
  },
  'flexus-column': { pairs: [['podatus', 'clivis']], rulesPreceding: true },
  'subpunctis-tail': {
    pairs: [['podatus', 'diamond-tail']],
    rulesPreceding: true,
  },
  'resupinus-stem': { pairs: [['punctum', 'porrectus']], rulesPreceding: true },
  'resupinus-gap': { pairs: [['climacus', 'punctum']], rulesPreceding: false },
  'repeated-head': { pairs: [['punctum', 'punctum']], rulesPreceding: true },
};

const PROFILE_SHAPES: Record<EngravingProfile, Record<number, string>> = {
  punctum: {
    1: 'punctum[0+1]',
  },
  'authored-virga': {
    1: 'authored-virga[0+1]',
  },
  'authored-inclinatum': {
    1: 'authored-inclinatum[0+1]',
  },
  podatus: {
    2: 'podatus[0+2]',
  },
  'quilismatic-podatus': {
    2: 'quilismatic-podatus[0+2]',
  },
  epiphonus: {
    2: 'epiphonus[0+2]',
  },
  'augmentative-pes': {
    2: 'augmentative-pes[0+2]',
  },
  clivis: {
    2: 'clivis[0+2]',
  },
  cephalicus: {
    2: 'cephalicus[0+2]',
  },
  'repeated-heads': {
    2: 'punctum[0+1] punctum[1+1]<repeated-head> @centre',
    3: 'punctum[0+1] punctum[1+1]<repeated-head> punctum[2+1]<repeated-head> @centre',
  },
  'scandicus/punctum+pes': {
    3: 'punctum[0+1] podatus[1+2]<scandicus-adjacent-pes>',
  },
  'quilismatic-scandicus': {
    3: 'quilismatic-scandicus[0+3]',
  },
  'scandicus/fitted': {
    3: 'scandicus-fitted[0+3]',
  },
  'extended-scandicus/pes+pes': {
    4: 'podatus[0+2] podatus[2+2]<staircase-column>',
  },
  'extended-scandicus/pes+punctum+pes': {
    5: 'podatus[0+2] punctum[2+1]<staircase-column> podatus[3+2]<staircase-column>',
  },
  climacus: {
    3: 'climacus[0+3]',
    4: 'climacus[0+4]',
    5: 'climacus[0+5]',
  },
  torculus: {
    3: 'torculus[0+3]',
  },
  porrectus: {
    3: 'porrectus[0+3]',
  },
  'pes-subpunctis': {
    4: 'podatus[0+2] diamond-tail[2+2]<subpunctis-tail>',
    5: 'podatus[0+2] diamond-tail[2+3]<subpunctis-tail>',
  },
  'torculus-resupinus': {
    4: 'punctum[0+1] porrectus[1+3]<resupinus-stem>',
  },
  'porrectus-flexus': {
    4: 'porrectus-flexus[0+4]',
  },
  'scandicus-flexus': {
    4: 'podatus[0+2] clivis[2+2]<flexus-column>',
  },
  'climacus-resupinus': {
    4: 'climacus[0+3] punctum[3+1]<resupinus-gap>',
  },
};
