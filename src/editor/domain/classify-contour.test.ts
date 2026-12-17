import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantNote,
  type Neume,
  type NoteForm,
} from './chant-document';
import { classifyContour } from './classify-contour';
import { isValidNeume } from './neume';
import { allowedNoteForms } from './note-forms';
import { decodeDocument } from '../persistence/native-document';
import { figureOf, kindOf } from './neume-test-support';

// CN-1a agreement tests (docs/plans/compositional-neume-architecture.md).
// The oracle is the existing validator, `isValidNeume`; nothing here derives
// an expected kind from `classifyContour`.

type Kind = Neume['kind'];
type Direction = '+' | '-' | '=';

/** Every current kind exactly once; the Record type makes it exhaustive. */
const kindRegistry = {
  punctum: true,
  podatus: true,
  clivis: true,
  bistropha: true,
  scandicus: true,
  climacus: true,
  torculus: true,
  porrectus: true,
  tristropha: true,
  'pes-subpunctis': true,
  'torculus-resupinus': true,
  'porrectus-flexus': true,
  'scandicus-flexus': true,
  'climacus-resupinus': true,
} as const satisfies Record<Kind, true>;
const allKinds = Object.keys(kindRegistry).filter(
  (key): key is Kind => key in kindRegistry,
);

/**
 * Test-only: builds a candidate of any kind with any note list. The oracle
 * must ask `isValidNeume` about kind/cardinality combinations the tuple
 * types forbid (for example a three-note Podatus) so that its defensive
 * runtime checks decide. This is the only place the types are bypassed, and
 * production types are unchanged.
 */
function uncheckedNeume(
  kind: Kind,
  notes: readonly ChantNote[],
  liquescence?: string,
): Neume {
  return {
    id: 'candidate',
    kind,
    notes,
    ...(liquescence === undefined ? {} : { liquescence }),
  } as unknown as Neume;
}

/** The kinds the current validator accepts for these unmarked notes. */
function validKinds(notes: readonly ChantNote[]): Kind[] {
  return allKinds.filter((kind) => isValidNeume(uncheckedNeume(kind, notes)));
}

function notesAt(positions: readonly number[]): ChantNote[] {
  return positions.map((position, index) => ({
    id: `n${index}`,
    staffPosition: staffPosition(position),
  }));
}

function signaturesOfLength(length: number): string[] {
  let signatures = [''];
  for (let step = 1; step < length; step++)
    signatures = signatures.flatMap((prefix) =>
      (['+', '-', '='] as const).map((direction) => prefix + direction),
    );
  return signatures;
}

/** The signature the represented values actually have, by comparison. */
function representedSignature(positions: readonly number[]): string {
  return positions
    .slice(1)
    .map((position, index): Direction =>
      position > positions[index]
        ? '+'
        : position < positions[index]
          ? '-'
          : '=',
    )
    .join('');
}

/**
 * One concrete sequence for a signature: start at `origin`, and move by the
 * successive `intervals` (cycled), up for `+`, down for `-`, none for `=`.
 */
function realize(
  signature: string,
  origin: number,
  intervals: readonly number[],
): number[] {
  const positions = [origin];
  [...signature].forEach((direction, index) => {
    const interval = intervals[index % intervals.length];
    const previous = positions[index];
    positions.push(
      direction === '+'
        ? previous + interval
        : direction === '-'
          ? previous - interval
          : previous,
    );
  });
  return positions;
}

/** The approved CN-1a inventory: [length, possible, supported]. */
const expectedInventory = [
  [1, 1, 1],
  [2, 3, 3],
  [3, 9, 5],
  [4, 27, 7],
  [5, 81, 3],
] as const;

/** The approved supported-signature-to-kind table. */
const expectedSupported: ReadonlyMap<string, Kind> = new Map([
  ['', 'punctum'],
  ['+', 'podatus'],
  ['-', 'clivis'],
  ['=', 'bistropha'],
  ['++', 'scandicus'],
  ['--', 'climacus'],
  ['+-', 'torculus'],
  ['-+', 'porrectus'],
  ['==', 'tristropha'],
  ['+++', 'scandicus'],
  ['---', 'climacus'],
  ['+--', 'pes-subpunctis'],
  ['++-', 'scandicus-flexus'],
  ['+-+', 'torculus-resupinus'],
  ['-+-', 'porrectus-flexus'],
  ['--+', 'climacus-resupinus'],
  ['++++', 'scandicus'],
  ['----', 'climacus'],
  ['+---', 'pes-subpunctis'],
]);

/** Small-integer realizations: unit, wide and mixed steps, off-staff. */
const origins = [-9, -1, 0, 3, 6, 14] as const;
const intervalPatterns = [[1], [2], [3, 1], [1, 5, 2, 7], [13]] as const;

describe('classifyContour adjacent-direction-signature inventory', () => {
  it('generates 121 signatures and agrees with isValidNeume on each', () => {
    const supported = new Map<string, Kind>();
    let realizations = 0;

    for (const [length, possible, supportedCount] of expectedInventory) {
      const signatures = signaturesOfLength(length);
      expect(signatures).toHaveLength(possible);
      expect(new Set(signatures).size).toBe(possible);

      let supportedAtLength = 0;
      for (const signature of signatures) {
        const oracleKinds = new Set<Kind>();
        for (const origin of origins) {
          for (const intervals of intervalPatterns) {
            const notes = notesAt(realize(signature, origin, intervals));
            const valid = validKinds(notes);
            // The audit's central finding: no contour is valid twice.
            expect(valid.length, `${signature} at ${origin}`).toBeLessThan(2);
            expect(classifyContour(notes)).toBe(valid[0] ?? null);
            valid.forEach((kind) => oracleKinds.add(kind));
            realizations++;
          }
        }
        // Every realization of one signature has the same validator result.
        expect(oracleKinds.size).toBeLessThan(2);
        const [kind] = oracleKinds;
        if (kind) {
          supported.set(signature, kind);
          supportedAtLength++;
        }
      }
      expect(supportedAtLength, `length ${length}`).toBe(supportedCount);
    }

    expect(realizations).toBe(121 * origins.length * intervalPatterns.length);
    expect(supported.size).toBe(19);
    expect(121 - supported.size).toBe(102);
    expect(supported).toEqual(expectedSupported);
  });
});

describe('classifyContour pitch-window enumeration', () => {
  // Off-staff below and above, unisons through a 14-step interval.
  const pitchWindow = [-4, -1, 0, 1, 3, 6, 10] as const;

  function* sequences(length: number): Generator<number[]> {
    if (length === 0) {
      yield [];
      return;
    }
    for (const prefix of sequences(length - 1))
      for (const position of pitchWindow) yield [...prefix, position];
  }

  it('agrees with isValidNeume for every sequence of 1-5 window pitches', () => {
    const validByKind = new Map<Kind, number>();
    let sequenceCount = 0;
    let unclassified = 0;

    for (let length = 1; length <= 5; length++) {
      for (const positions of sequences(length)) {
        const notes = notesAt(positions);
        const valid = validKinds(notes);
        expect(valid.length, positions.join(',')).toBeLessThan(2);
        const [kind] = valid;
        expect(classifyContour(notes), positions.join(',')).toBe(kind ?? null);
        if (kind) validByKind.set(kind, (validByKind.get(kind) ?? 0) + 1);
        else unclassified++;
        sequenceCount++;
      }
    }

    // 7 + 49 + 343 + 2,401 + 16,807 sequences, each asked of all 14 kinds.
    expect(sequenceCount).toBe(19_607);
    expect(Object.fromEntries(validByKind)).toEqual(
      expectedValidSequencesByKind,
    );
    expect(unclassified).toBe(expectedUnclassifiedSequences);
    expect([...validByKind.keys()].sort()).toEqual([...allKinds].sort());
  });
});

// Counts of window sequences each kind accepts: every kind is exercised.
const expectedValidSequencesByKind: Record<Kind, number> = {
  punctum: 7,
  podatus: 21,
  clivis: 21,
  bistropha: 7,
  scandicus: 35 + 35 + 21,
  climacus: 35 + 35 + 21,
  torculus: 91,
  porrectus: 91,
  tristropha: 7,
  'pes-subpunctis': 364,
  'torculus-resupinus': 371,
  'porrectus-flexus': 371,
  'scandicus-flexus': 175,
  'climacus-resupinus': 175,
};
const expectedUnclassifiedSequences = 17_724;

describe('classifyContour interval and transposition invariance', () => {
  const unit = (signature: string) =>
    classifyContour(notesAt(realize(signature, 0, [1])));

  const allSignatures = expectedInventory.flatMap(([length]) =>
    signaturesOfLength(length),
  );

  it('classifies every small-integer realization of a signature alike', () => {
    for (const signature of allSignatures) {
      const expected = unit(signature);
      for (const origin of origins)
        for (const intervals of intervalPatterns)
          expect(
            classifyContour(notesAt(realize(signature, origin, intervals))),
            signature,
          ).toBe(expected);
    }
  });

  // Beyond Number.MAX_SAFE_INTEGER, arithmetic can round a step away. Each
  // realization is checked against the validator, and invariance is asserted
  // only where the represented values keep the intended signature.
  const largeRealizations = [
    { name: '2^53 origin, unit steps', origin: 2 ** 53, intervals: [1] },
    { name: '2^53 origin, two steps', origin: 2 ** 53, intervals: [2] },
    { name: '2^60 origin, 256 steps', origin: 2 ** 60, intervals: [256] },
    { name: '2^60 origin, 2^58 steps', origin: 2 ** 60, intervals: [2 ** 58] },
    {
      name: '-2^62 origin, 2^60 steps',
      origin: -(2 ** 62),
      intervals: [2 ** 60],
    },
    { name: '2^1000 origin, unit steps', origin: 2 ** 1000, intervals: [1] },
    {
      name: '2^1000 origin, 2^999 steps',
      origin: 2 ** 1000,
      intervals: [2 ** 999],
    },
  ] as const;

  it('agrees with isValidNeume on large constructible positions', () => {
    const preserved = new Map<string, number>();
    const collapsed = new Map<string, number>();
    for (const { name, origin, intervals } of largeRealizations) {
      for (const signature of allSignatures) {
        const positions = realize(signature, origin, intervals);
        expect(positions.every(Number.isInteger)).toBe(true);
        const notes = notesAt(positions);
        const valid = validKinds(notes);
        expect(valid.length).toBeLessThan(2);
        expect(classifyContour(notes), `${name} ${signature}`).toBe(
          valid[0] ?? null,
        );
        const tally =
          representedSignature(positions) === signature ? preserved : collapsed;
        tally.set(name, (tally.get(name) ?? 0) + 1);
        if (tally === preserved)
          expect(classifyContour(notes), `${name} ${signature}`).toBe(
            unit(signature),
          );
      }
    }
    expect(Object.fromEntries(preserved)).toEqual({
      '2^53 origin, two steps': 121,
      '2^60 origin, 256 steps': 121,
      '2^60 origin, 2^58 steps': 121,
      '-2^62 origin, 2^60 steps': 121,
      '2^1000 origin, 2^999 steps': 121,
      // From 2^53 a +1 step can round back down; -1 steps are exact.
      '2^53 origin, unit steps': 56,
      // Only the five all-unison signatures survive at 2^1000.
      '2^1000 origin, unit steps': 5,
    });
    // At 2^1000 a unit step is lost: every move collapses to a unison.
    // Collapsed realizations are still checked against the validator.
    expect(Object.fromEntries(collapsed)).toEqual({
      '2^53 origin, unit steps': 65,
      '2^1000 origin, unit steps': 116,
    });
  });

  it('accepts the confirmed 2^60 to 2^61 Podatus', () => {
    const notes = notesAt([2 ** 60, 2 ** 61]);
    expect(Number.isSafeInteger(2 ** 60)).toBe(false);
    expect(isValidNeume(uncheckedNeume('podatus', notes))).toBe(true);
    expect(classifyContour(notes)).toBe('podatus');
  });

  it('compares extreme positions without overflowing a difference', () => {
    const max = Number.MAX_VALUE;
    const notes = notesAt([-max, max, -max, max]);
    expect(validKinds(notes)).toEqual(['torculus-resupinus']);
    expect(classifyContour(notes)).toBe('torculus-resupinus');
  });
});

/** Test data: the note counts each kind's tuple type allows. */
const kindLengths: Record<Kind, readonly number[]> = {
  punctum: [1],
  podatus: [2],
  clivis: [2],
  bistropha: [2],
  scandicus: [3, 4, 5],
  climacus: [3, 4, 5],
  torculus: [3],
  porrectus: [3],
  tristropha: [3],
  'pes-subpunctis': [4, 5],
  'torculus-resupinus': [4],
  'porrectus-flexus': [4],
  'scandicus-flexus': [4],
  'climacus-resupinus': [4],
};

describe('classifyContour on decorated neumes', () => {
  const liquescences = [undefined, 'diminutive', 'augmentative-descending'];

  function* subsets(count: number): Generator<boolean[]> {
    for (let mask = 0; mask < 1 << count; mask++)
      yield Array.from(
        { length: count },
        (_, index) => (mask & (1 << index)) !== 0,
      );
  }

  /**
   * Every allowed form choice for each note from `index` to the end. The
   * total `length` is passed unchanged, because the allowed forms depend on
   * the neume's cardinality (the three-note Scandicus quilisma).
   */
  function* formChoices(
    kind: Kind,
    length: number,
    index = 0,
  ): Generator<(NoteForm | undefined)[]> {
    if (index === length) {
      yield [];
      return;
    }
    for (const form of [undefined, ...allowedNoteForms(kind, index, length)])
      for (const rest of formChoices(kind, length, index + 1))
        yield [form, ...rest];
  }

  /** A kind, length and form pattern, such as `scandicus/3:-,quilisma,-`. */
  const formPattern = (kind: Kind, forms: readonly (NoteForm | undefined)[]) =>
    `${kind}/${forms.length}:${forms.map((form) => form ?? '-').join(',')}`;

  it('classifies every accepted decoration of every same-length kind', () => {
    let candidates = 0;
    let accepted = 0;
    const acceptedByKind = new Map<Kind, number>();
    const generatedForms = new Set<string>();
    const acceptedForms = new Set<string>();

    for (const [signature] of expectedSupported) {
      const positions = realize(signature, 2, [1, 3]);
      const length = positions.length;
      const kinds = allKinds.filter((kind) =>
        isValidNeume(uncheckedNeume(kind, notesAt(positions))),
      );
      expect(kinds).toHaveLength(1);
      const [kind] = kinds;
      // Decorating another kind of the same length must not make it valid.
      const sameLength = allKinds.filter((candidateKind) =>
        kindLengths[candidateKind].includes(length),
      );

      for (const candidateKind of sameLength) {
        for (const forms of formChoices(candidateKind, length)) {
          const pattern = formPattern(candidateKind, forms);
          generatedForms.add(pattern);
          for (const mora of subsets(length))
            for (const episema of subsets(length))
              for (const vertical of subsets(length))
                for (const liquescence of liquescences) {
                  const notes = positions.map((position, index): ChantNote => ({
                    id: `n${index}`,
                    staffPosition: staffPosition(position),
                    ...(forms[index] ? { form: forms[index] } : {}),
                    ...(mora[index] ? { mora: 1 } : {}),
                    ...(episema[index] ? { episema: true } : {}),
                    ...(vertical[index] ? { verticalEpisema: true } : {}),
                  }));
                  candidates++;
                  if (
                    !isValidNeume(
                      uncheckedNeume(candidateKind, notes, liquescence),
                    )
                  )
                    continue;
                  accepted++;
                  acceptedByKind.set(
                    candidateKind,
                    (acceptedByKind.get(candidateKind) ?? 0) + 1,
                  );
                  expect(candidateKind).toBe(kind);
                  expect(classifyContour(notes)).toBe(candidateKind);
                  acceptedForms.add(pattern);
                }
        }
      }
    }

    // Every allowed form is exercised and accepted.
    for (const pattern of [
      'punctum/1:-',
      'punctum/1:virga',
      'punctum/1:inclinatum',
      'podatus/2:-,-',
      'podatus/2:quilisma,-',
      'scandicus/3:-,-,-',
      'scandicus/3:-,quilisma,-',
    ])
      expect(acceptedForms, pattern).toContain(pattern);
    // Longer Scandicus groups never inherit the three-note quilisma option.
    const scandicusForms = (length: number) =>
      [...generatedForms].filter((pattern) =>
        pattern.startsWith(`scandicus/${length}:`),
      );
    expect(scandicusForms(3).sort()).toEqual([
      'scandicus/3:-,-,-',
      'scandicus/3:-,quilisma,-',
    ]);
    expect(scandicusForms(4)).toEqual(['scandicus/4:-,-,-,-']);
    expect(scandicusForms(5)).toEqual(['scandicus/5:-,-,-,-,-']);

    expect({ candidates, accepted }).toEqual(expectedDecoratedCounts);
    expect(Object.fromEntries(acceptedByKind)).toEqual(expectedDecoratedByKind);
  });
});

// Includes the quilismatic three-note Scandicus: 7,680 candidates (5
// three-note contours x 512 mark subsets x 3 liquescences), 192 accepted.
const expectedDecoratedCounts = { candidates: 1_535_304, accepted: 11_008 };
const expectedDecoratedByKind: Record<Kind, number> = {
  punctum: 24,
  podatus: 144,
  clivis: 72,
  bistropha: 16,
  scandicus: 2_944,
  climacus: 2_752,
  torculus: 192,
  porrectus: 192,
  tristropha: 64,
  'pes-subpunctis': 2_560,
  'torculus-resupinus': 512,
  'porrectus-flexus': 512,
  'scandicus-flexus': 512,
  'climacus-resupinus': 512,
};

describe('classifyContour on bundled examples', () => {
  const sources = import.meta.glob<string>('../examples/*.chant.json', {
    query: '?raw',
    import: 'default',
    eager: true,
  });

  it('classifies every bundled neume to its stored kind', () => {
    const byKind = new Map<Kind, number>();
    for (const [path, contents] of Object.entries(sources)) {
      for (const neume of decodeDocument(contents).neumes) {
        expect(classifyContour(neume.notes), `${path} ${neume.id}`).toBe(
          kindOf(neume),
        );
        byKind.set(
          figureOf(neume).kind,
          (byKind.get(figureOf(neume).kind) ?? 0) + 1,
        );
      }
    }
    expect(Object.keys(sources)).toHaveLength(11);
    expect(Object.fromEntries(byKind)).toEqual(expectedBundledByKind);
  });
});

// 1,276 neumes in 11 examples; the three other kinds do not occur.
const expectedBundledByKind: Partial<Record<Kind, number>> = {
  punctum: 921,
  podatus: 99,
  clivis: 123,
  bistropha: 2,
  scandicus: 13,
  climacus: 65,
  torculus: 7,
  porrectus: 26,
  'pes-subpunctis': 16,
  'torculus-resupinus': 2,
  'porrectus-flexus': 2,
};

describe('classifyContour unsupported and defensive input', () => {
  it.each([
    ['no notes', []],
    ['six ascending notes', [0, 1, 2, 3, 4, 5]],
    ['six descending notes', [5, 4, 3, 2, 1, 0]],
    ['six unisons', [3, 3, 3, 3, 3, 3]],
    ['a Pes subquadripunctis', [0, 5, 4, 3, 2, 1]],
    ['twelve notes', [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]],
  ])('returns null for %s, as no kind validates it', (_, positions) => {
    const notes = notesAt(positions);
    expect(classifyContour(notes)).toBeNull();
    expect(validKinds(notes)).toEqual([]);
  });

  it.each([
    ['four unisons', [2, 2, 2, 2]],
    ['a rising unison', [0, 2, 2]],
    ['a mixed five-note contour', [0, 2, 1, 0, 1]],
    ['a Torculus resupinus flexus', [0, 2, 1, 3, 2]],
    ['five unisons', [4, 4, 4, 4, 4]],
  ])('returns null for the unsupported contour of %s', (_, positions) => {
    const notes = notesAt(positions);
    expect(classifyContour(notes)).toBeNull();
    expect(validKinds(notes)).toEqual([]);
  });

  /**
   * Every array of 1-5 slots in which at least one slot is missing, in three
   * pitch shapes. A missing slot is a hole, or (test-only, as the type forbids
   * it) an explicit `undefined` entry.
   */
  function* incompleteArrays(
    missing: 'hole' | 'undefined',
  ): Generator<{ label: string; notes: ChantNote[] }> {
    for (let length = 1; length <= 5; length++)
      for (let present = 0; present < (1 << length) - 1; present++)
        for (const shape of ['unison', 'ascending', 'descending'] as const) {
          const notes = new Array<ChantNote>(length);
          for (let index = 0; index < length; index++) {
            if (present & (1 << index))
              notes[index] = {
                id: `n${index}`,
                staffPosition: staffPosition(
                  shape === 'unison'
                    ? 3
                    : shape === 'ascending'
                      ? index
                      : -index,
                ),
              };
            else if (missing === 'undefined')
              notes[index] = undefined as unknown as ChantNote;
          }
          yield { label: `${length} slots, mask ${present}, ${shape}`, notes };
        }
  }

  // 1 + 3 + 7 + 15 + 31 incomplete patterns, three shapes each.
  const incompleteCount = 171;

  it('returns null for every undefined-entry array, agreeing with isValidNeume', () => {
    let count = 0;
    for (const { label, notes } of incompleteArrays('undefined')) {
      expect(classifyContour(notes), label).toBeNull();
      expect(validKinds(notes), label).toEqual([]);
      count++;
    }
    expect(count).toBe(incompleteCount);
  });

  // An independent guarantee, not an agreement claim: see issue #163.
  it('returns null, without throwing, for every sparse array', () => {
    let count = 0;
    for (const { label, notes } of incompleteArrays('hole')) {
      expect(classifyContour(notes), label).toBeNull();
      count++;
    }
    expect(count).toBe(incompleteCount);
  });

  // KNOWN DEFECT, NOT A CONTRACT: issue #163
  // (https://github.com/OceanOSdev/gregorian-chant-editor/issues/163).
  // isValidNeume's `some` and `every` checks skip holes, so it accepts or
  // throws on some sparse arrays instead of rejecting them. This pins the
  // current, defective behaviour so it is neither hidden nor changed in
  // CN-1a. When #163 is fixed, replace these assertions: the validator
  // should then reject every sparse array without throwing, agreeing with
  // the classifier's null.
  it('characterizes the known isValidNeume sparse-array defect (#163)', () => {
    let rejected = 0;
    const accepted = new Set<Kind>();
    const threw = new Set<Kind>();
    let acceptedCount = 0;
    let threwCount = 0;
    for (const { notes } of incompleteArrays('hole'))
      for (const kind of allKinds) {
        let valid: boolean;
        try {
          valid = isValidNeume(uncheckedNeume(kind, notes));
        } catch {
          threw.add(kind);
          threwCount++;
          continue;
        }
        if (valid) {
          accepted.add(kind);
          acceptedCount++;
        } else rejected++;
      }
    expect(rejected).toBe(incompleteCount * allKinds.length - 32);
    expect(acceptedCount).toBe(14);
    expect(accepted).toEqual(new Set(['bistropha', 'tristropha']));
    expect(threwCount).toBe(18);
    expect(threw).toEqual(
      new Set(['bistropha', 'tristropha', 'pes-subpunctis']),
    );
    // For example, two holes are accepted as a Bistropha.
    const twoHoles = new Array<ChantNote>(2);
    expect(isValidNeume(uncheckedNeume('bistropha', twoHoles))).toBe(true);
    expect(classifyContour(twoHoles)).toBeNull();
  });
});

describe('classifyContour purity', () => {
  it('reads only staff positions', () => {
    const readKeys = new Set<PropertyKey>();
    const notes = notesAt([0, 4, 2, 6]).map(
      (note) =>
        new Proxy(note, {
          get(target, key, receiver) {
            readKeys.add(key);
            return Reflect.get(target, key, receiver);
          },
        }),
    );
    expect(classifyContour(notes)).toBe('torculus-resupinus');
    expect([...readKeys]).toEqual(['staffPosition']);
  });

  it('ignores forms, marks and IDs', () => {
    const plain = notesAt([0, 2]);
    const decorated: ChantNote[] = [
      { id: 'x', staffPosition: staffPosition(0), form: 'quilisma', mora: 1 },
      {
        id: 'x',
        staffPosition: staffPosition(2),
        episema: true,
        verticalEpisema: true,
      },
    ];
    expect(classifyContour(decorated)).toBe(classifyContour(plain));
  });

  it('accepts frozen input and leaves it unchanged', () => {
    const notes = Object.freeze(
      notesAt([0, 3, 2, 1]).map((note) => Object.freeze(note)),
    );
    const before = structuredClone(notes);
    expect(classifyContour(notes)).toBe('pes-subpunctis');
    expect(notes).toEqual(before);
  });
});
