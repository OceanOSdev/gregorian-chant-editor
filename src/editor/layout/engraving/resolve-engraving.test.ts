import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantNote,
  type NoteAppearance,
} from '../../domain/chant-document';
import { validFigure } from '../geometry-cases-test-support';
import { geometryKindFor, type GeometryKind } from '../neumes/shared';
import type {
  EngravingConstruction,
  EngravingElement,
  EngravingPart,
  EngravingProfile,
  Junction,
  SpecializedConstruction,
} from './engraving-construction';
import {
  engravingRequestFor,
  resolveEngraving,
  type EngravingRequest,
} from './resolve-engraving';

function request(
  figure: GeometryKind,
  positions: readonly number[],
  appearance: readonly NoteAppearance[] = positions.map(() => ({})),
): EngravingRequest {
  return { figure, positions: positions.map(staffPosition), appearance };
}

const profileOf = (input: EngravingRequest) => resolveEngraving(input).profile;

describe('resolveEngraving: precedence (I8)', () => {
  it('resolves a liquescent figure before any authored form', () => {
    // The dispatcher never reaches the authored recipes for these figures.
    expect(
      profileOf(request('epiphonus', [1, 2], [{ form: 'quilisma' }, {}])),
    ).toBe('epiphonus');
    expect(profileOf(request('cephalicus', [2, 1]))).toBe('cephalicus');
    expect(profileOf(request('augmentative-pes', [1, 3]))).toBe(
      'augmentative-pes',
    );
  });

  it('resolves an authored form before the contour', () => {
    expect(profileOf(request('punctum', [1], [{ form: 'virga' }]))).toBe(
      'authored-virga',
    );
    expect(profileOf(request('punctum', [1], [{ form: 'inclinatum' }]))).toBe(
      'authored-inclinatum',
    );
    expect(
      profileOf(request('podatus', [1, 2], [{ form: 'quilisma' }, {}])),
    ).toBe('quilismatic-podatus');
    // At (1,1), where the contour alone would give Punctum + Pes.
    expect(
      profileOf(
        request('scandicus', [1, 2, 3], [{}, { form: 'quilisma' }, {}]),
      ),
    ).toBe('quilismatic-scandicus');
    expect(profileOf(request('scandicus', [1, 2, 3]))).toBe(
      'scandicus/punctum+pes',
    );
  });

  it('keeps the authored-form guards outside the valid domain', () => {
    expect(() =>
      resolveEngraving(request('podatus', [1, 2], [{ form: 'virga' }, {}])),
    ).toThrow('Unsupported authored note form');
    expect(() =>
      resolveEngraving(
        request('scandicus', [1, 2, 3], [{ form: 'quilisma' }, {}, {}]),
      ),
    ).toThrow('Unsupported authored note form');
  });
});

describe('resolveEngraving: inputs and purity (I9)', () => {
  it('reads no rhythmic marks', () => {
    const marked: NoteAppearance[] = [
      { mora: 1, episema: true },
      { verticalEpisema: true },
      { episema: true },
      {},
    ];
    for (const figure of ['scandicus-flexus', 'climacus-resupinus'] as const)
      expect(resolveEngraving(request(figure, [1, 2, 4, 3], marked))).toEqual(
        resolveEngraving(request(figure, [1, 2, 4, 3])),
      );
  });

  it('accepts frozen input, leaves it unchanged and answers the same twice', () => {
    const notes: ChantNote[] = [1, 2, 3].map((position, index) =>
      Object.freeze({
        id: `n${index}`,
        staffPosition: staffPosition(position),
      }),
    );
    const frozen = Object.freeze({
      figure: 'scandicus' as const,
      positions: Object.freeze(notes.map((note) => note.staffPosition)),
      appearance: Object.freeze(notes),
    });
    const snapshot = JSON.stringify(frozen);
    const first = resolveEngraving(frozen);
    expect(resolveEngraving(frozen)).toEqual(first);
    expect(JSON.stringify(frozen)).toBe(snapshot);
  });

  it('builds the request from a figure as layout does', () => {
    const notes: ChantNote[] = [
      { id: 'a', staffPosition: staffPosition(1) },
      { id: 'b', staffPosition: staffPosition(2) },
    ];
    const figure = validFigure('podatus', notes, 'diminutive');
    if (!figure) throw new Error('Fixture must be a valid figure');
    expect(engravingRequestFor(figure)).toEqual({
      figure: geometryKindFor(figure),
      positions: [1, 2],
      appearance: figure.notes,
    });
    expect(resolveEngraving(engravingRequestFor(figure)).profile).toBe(
      'epiphonus',
    );
  });
});

const el = (
  element: EngravingElement,
  start: number,
  count: number,
  junction?: Junction,
): EngravingPart =>
  junction
    ? { notes: { start, count }, junction, type: 'element', element }
    : { notes: { start, count }, type: 'element', element };

const sp = (
  construction: SpecializedConstruction,
  count: number,
): EngravingPart => ({
  notes: { start: 0, count },
  type: 'specialized',
  construction,
});

/** One case per row of the CN-4 plan's inventory (section 2.3). */
const NAMED: readonly (readonly [
  string,
  EngravingRequest,
  EngravingConstruction,
])[] = [
  ['Punctum', request('punctum', [1]), first('punctum', [el('punctum', 0, 1)])],
  [
    'authored Virga',
    request('punctum', [1], [{ form: 'virga' }]),
    first('authored-virga', [sp('authored-virga', 1)]),
  ],
  [
    'authored Inclinatum',
    request('punctum', [1], [{ form: 'inclinatum' }]),
    first('authored-inclinatum', [sp('authored-inclinatum', 1)]),
  ],
  [
    'Podatus',
    request('podatus', [1, 3]),
    first('podatus', [el('podatus', 0, 2)]),
  ],
  ['Clivis', request('clivis', [3, 1]), first('clivis', [el('clivis', 0, 2)])],
  [
    'Epiphonus',
    request('epiphonus', [1, 2]),
    first('epiphonus', [sp('epiphonus', 2)]),
  ],
  [
    'Cephalicus',
    request('cephalicus', [2, 1]),
    first('cephalicus', [sp('cephalicus', 2)]),
  ],
  [
    'Augmentative pes',
    request('augmentative-pes', [1, 3]),
    first('augmentative-pes', [sp('augmentative-pes', 2)]),
  ],
  [
    'quilismatic Podatus',
    request('podatus', [1, 2], [{ form: 'quilisma' }, {}]),
    first('quilismatic-podatus', [sp('quilismatic-podatus', 2)]),
  ],
  [
    'Bistropha',
    request('bistropha', [1, 1]),
    {
      profile: 'repeated-heads',
      parts: [el('punctum', 0, 1), el('punctum', 1, 1, 'repeated-head')],
      lyricAnchor: 'centre-of-heads',
    },
  ],
  [
    'Tristropha',
    request('tristropha', [1, 1, 1]),
    {
      profile: 'repeated-heads',
      parts: [
        el('punctum', 0, 1),
        el('punctum', 1, 1, 'repeated-head'),
        el('punctum', 2, 1, 'repeated-head'),
      ],
      lyricAnchor: 'centre-of-heads',
    },
  ],
  [
    'Scandicus at (1,1)',
    request('scandicus', [1, 2, 3]),
    first('scandicus/punctum+pes', [
      el('punctum', 0, 1),
      el('podatus', 1, 2, 'scandicus-adjacent-pes'),
    ]),
  ],
  [
    'Scandicus fitted, joined',
    request('scandicus', [1, 3, 5]),
    first('scandicus/fitted', [sp('scandicus-fitted', 3)]),
  ],
  [
    'Scandicus fitted, adjacent first interval',
    request('scandicus', [1, 2, 4]),
    first('scandicus/fitted', [sp('scandicus-fitted', 3)]),
  ],
  [
    'quilismatic Scandicus',
    request('scandicus', [1, 2, 4], [{}, { form: 'quilisma' }, {}]),
    first('quilismatic-scandicus', [sp('quilismatic-scandicus', 3)]),
  ],
  [
    'Torculus',
    request('torculus', [1, 3, 2]),
    first('torculus', [sp('torculus', 3)]),
  ],
  [
    'Porrectus',
    request('porrectus', [3, 1, 2]),
    first('porrectus', [el('porrectus', 0, 3)]),
  ],
  [
    'Climacus',
    request('climacus', [5, 4, 3, 2, 1]),
    first('climacus', [el('climacus', 0, 5)]),
  ],
  [
    'extended Scandicus, four notes',
    request('scandicus', [1, 2, 3, 4]),
    first('extended-scandicus/pes+pes', [
      el('podatus', 0, 2),
      el('podatus', 2, 2, 'staircase-column'),
    ]),
  ],
  [
    'extended Scandicus, five notes',
    request('scandicus', [1, 2, 3, 4, 5]),
    first('extended-scandicus/pes+punctum+pes', [
      el('podatus', 0, 2),
      el('punctum', 2, 1, 'staircase-column'),
      el('podatus', 3, 2, 'staircase-column'),
    ]),
  ],
  [
    'Pes subpunctis',
    request('pes-subpunctis', [1, 3, 2, 1]),
    first('pes-subpunctis', [
      el('podatus', 0, 2),
      el('diamond-tail', 2, 2, 'subpunctis-tail'),
    ]),
  ],
  [
    'Scandicus flexus',
    request('scandicus-flexus', [1, 2, 4, 3]),
    first('scandicus-flexus', [
      el('podatus', 0, 2),
      el('clivis', 2, 2, 'flexus-column'),
    ]),
  ],
  [
    'Torculus resupinus',
    request('torculus-resupinus', [1, 3, 2, 3]),
    first('torculus-resupinus', [
      el('punctum', 0, 1),
      el('porrectus', 1, 3, 'resupinus-stem'),
    ]),
  ],
  [
    'Climacus resupinus',
    request('climacus-resupinus', [4, 3, 2, 3]),
    first('climacus-resupinus', [
      el('climacus', 0, 3),
      el('punctum', 3, 1, 'resupinus-gap'),
    ]),
  ],
  [
    'Porrectus flexus',
    request('porrectus-flexus', [3, 1, 2, 1]),
    first('porrectus-flexus', [sp('porrectus-flexus', 4)]),
  ],
];

function first(
  profile: EngravingProfile,
  parts: readonly [EngravingPart, ...EngravingPart[]],
): EngravingConstruction {
  return { profile, parts, lyricAnchor: 'first-part' };
}

describe('resolveEngraving: named constructions', () => {
  it.each(NAMED)('%s', (_, input, expected) => {
    expect(resolveEngraving(input)).toEqual(expected);
  });
});
