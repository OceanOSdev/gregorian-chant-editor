import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type NoteGroup,
} from '../domain/chant-document';
import { mergeNeumes, mergeNeumesResult } from './merge-neumes';
import { splitNeume } from './split-neume';
import {
  canonicalJson,
  deepFreeze,
  documentOf,
  expectedGroup,
  markedVariants,
  mergeWindow,
  oracleKind,
  sign,
  signatureOf,
  signatureRealizations,
  supportedSequences,
  fixtureAt,
  isUnnamedContour,
} from './structural-neume-test-support';
import { fixtureNeume, kindOf } from '../domain/neume-test-support';

const n = (
  id: string,
  position: number,
  marks: Partial<Omit<ChantNote, 'id' | 'staffPosition'>> = {},
): ChantNote => ({ id, staffPosition: staffPosition(position), ...marks });
/** A checked document input (class G) whose figure the oracle names. */
const group = (
  id: string,
  notes: readonly ChantNote[],
  liquescence?: NoteGroup['liquescence'],
) => {
  const kind = oracleKind(notes);
  if (!kind) throw new Error(`invalid test group ${id}`);
  return fixtureNeume(kind, id, notes, liquescence);
};
const kinds = (document: ChantDocument) =>
  document.neumes.map((x) => kindOf(x));

/**
 * Inverse contract, level 2: splitting an accepted merge at the original
 * operand boundary, with the retired right ID, restores the input document
 * and every note object, in order. Returns a failure message or null.
 */
function splitBackFailure(
  document: ChantDocument,
  merged: ChantDocument,
): string | null {
  const [left, right] = document.neumes;
  const back = splitNeume(merged, left.id, right.notes[0].id, right.id);
  if (back === merged) return 'split-back rejected';
  if (canonicalJson(back) !== canonicalJson(document))
    return 'split-back differs from the input';
  const original = [...left.notes, ...right.notes];
  const restored = back.neumes.flatMap((x) => [...x.notes]);
  if (
    back.neumes.length !== 2 ||
    back.neumes[0].notes.length !== left.notes.length ||
    restored.some((note, i) => note !== original[i])
  )
    return 'note objects not restored in order';
  return null;
}
const pair = (
  left: readonly ChantNote[],
  right: readonly ChantNote[],
  extra = {},
) => documentOf([group('l', left), group('r', right)], extra);

function expectRejected(
  document: ChantDocument,
  result: ReturnType<typeof mergeNeumesResult>,
  rejection: string,
) {
  expect(result.rejection).toBe(rejection);
  expect(result.document).toBe(document);
}

describe('mergeNeumes (CN-2): plan examples', () => {
  it('E14 and E15: compound figures from two-note operands', () => {
    expect(
      kinds(
        mergeNeumes(
          pair([n('a', 0), n('b', 2)], [n('c', 3), n('d', 1)]),
          'l',
          'r',
        ),
      ),
    ).toEqual(['scandicus-flexus']);
    expect(
      kinds(
        mergeNeumes(
          pair([n('a', 0), n('b', 2)], [n('c', 1), n('d', 3)]),
          'l',
          'r',
        ),
      ),
    ).toEqual(['torculus-resupinus']);
  });

  it('E16 and E17: marks the merged group does not allow reject', () => {
    const e16 = pair([n('a', 4), n('b', 3, { mora: 1 })], [n('c', 2)]);
    expectRejected(e16, mergeNeumesResult(e16, 'l', 'r'), 'authored-notation');
    const e17 = pair([n('a', 4)], [n('b', 3, { form: 'inclinatum' })]);
    expectRejected(e17, mergeNeumesResult(e17, 'l', 'r'), 'authored-notation');
  });

  it('E18 and E19: anything anchored on the right neume rejects', () => {
    const notes = () => [[n('a', 0)], [n('b', 2)]] as const;
    const anchored: ChantDocument[] = [
      pair(...notes(), {
        syllables: [
          { id: 's', text: 'a', startsAtNeumeId: 'r', boundaryBefore: 'word' },
        ],
      }),
      pair(...notes(), {
        syllables: [
          { id: 's0', text: 'a', startsAtNeumeId: 'l', boundaryBefore: 'word' },
          {
            id: 's',
            text: 'b',
            startsAtNeumeId: 'r',
            boundaryBefore: 'continuation',
          },
        ],
      }),
      pair(...notes(), {
        divisions: [{ id: 'd', kind: 'minima', beforeNeumeId: 'r' }],
      }),
      pair(...notes(), {
        clefChanges: [
          {
            id: 'c',
            clef: { type: 'c', staffLine: 4 },
            beforeNeumeId: 'r',
            beforeDivisionId: null,
          },
        ],
      }),
      pair(...notes(), {
        divisions: [{ id: 'd', kind: 'minor', beforeNeumeId: 'r' }],
        clefChanges: [
          {
            id: 'c',
            clef: { type: 'c', staffLine: 4 },
            beforeNeumeId: 'r',
            beforeDivisionId: 'd',
          },
        ],
      }),
    ];
    for (const document of anchored)
      expectRejected(
        document,
        mergeNeumesResult(document, 'l', 'r'),
        'structural-boundary',
      );
    // A syllable on the left neume, and anchors elsewhere, are fine.
    const accepted = pair(...notes(), {
      syllables: [
        { id: 's', text: 'a', startsAtNeumeId: 'l', boundaryBefore: 'word' },
      ],
      divisions: [{ id: 'd', kind: 'finalis', beforeNeumeId: null }],
    });
    const result = mergeNeumesResult(accepted, 'l', 'r');
    expect(result.rejection).toBeNull();
    expect(result.document.syllables).toBe(accepted.syllables);
    expect(result.document.divisions).toBe(accepted.divisions);
  });

  it('E20: operands must be the same order and adjacent', () => {
    const document = documentOf([
      group('a', [n('a0', 0)]),
      group('b', [n('b0', 2)]),
      group('c', [n('c0', 4)]),
    ]);
    expectRejected(
      document,
      mergeNeumesResult(document, 'a', 'c'),
      'not-adjacent',
    );
    expectRejected(
      document,
      mergeNeumesResult(document, 'b', 'a'),
      'not-adjacent',
    );
    expectRejected(
      document,
      mergeNeumesResult(document, 'b', 'b'),
      'invalid-position',
    );
    expectRejected(
      document,
      mergeNeumesResult(document, 'b', 'zz'),
      'missing-target',
    );
    expectRejected(
      document,
      mergeNeumesResult(document, 'zz', 'b'),
      'missing-target',
    );
    expect(kinds(mergeNeumes(document, 'b', 'c'))).toEqual([
      'punctum',
      'podatus',
    ]);
  });

  it('E21: a liquescent operand on either side rejects', () => {
    for (const [left, right] of [
      [
        group('l', [n('a', 2), n('b', 4)], 'diminutive'),
        group('r', [n('c', 3)]),
      ],
      [
        group('l', [n('c', 5)]),
        group('r', [n('a', 4), n('b', 2)], 'diminutive'),
      ],
      [
        group('l', [n('c', 1)]),
        group('r', [n('a', 2), n('b', 4)], 'augmentative-descending'),
      ],
    ]) {
      const document = documentOf([left, right]);
      expectRejected(
        document,
        mergeNeumesResult(document, 'l', 'r'),
        'liquescence',
      );
    }
  });

  it('D1 (E22): equal-pitch operands form repeated-note groups', () => {
    expect(
      kinds(mergeNeumes(pair([n('a', 3)], [n('b', 3)]), 'l', 'r')),
    ).toEqual(['bistropha']);
    expect(
      kinds(mergeNeumes(pair([n('a', 3)], [n('b', 3), n('c', 3)]), 'l', 'r')),
    ).toEqual(['tristropha']);
    const e23 = pair([n('a', 3, { mora: 1 })], [n('b', 3)]);
    expectRejected(e23, mergeNeumesResult(e23, 'l', 'r'), 'authored-notation');
  });

  it('A3–A6 and A9 through the command (D3)', () => {
    // C clef on line 3: B = 3, G = 1, C = 4.
    const a3 = pair([n('b1', 3)], [n('b2', 3)], {
      accidentals: [sign('s', 'flat', 'b2')],
    });
    expectRejected(a3, mergeNeumesResult(a3, 'l', 'r'), 'accidental-pitch');
    const a5 = pair([n('b1', 3)], [n('b2', 3)], {
      accidentals: [sign('s1', 'flat', 'b1'), sign('s2', 'natural', 'b2')],
    });
    expectRejected(
      a5,
      mergeNeumesResult(a5, 'l', 'r'),
      'accidental-ownership-conflict',
    );
    const a6 = pair([n('g', 1)], [n('b', 3)], {
      accidentals: [sign('s', 'flat', 'b', 'g')],
    });
    expectRejected(a6, mergeNeumesResult(a6, 'l', 'r'), 'accidental-placement');
    const a9 = pair([n('c', 4)], [n('b', 3)], {
      accidentals: [sign('s', 'flat', 'b')],
    });
    expect(mergeNeumesResult(a9, 'l', 'r').document.accidentals).toBe(
      a9.accidentals,
    );
    const first = sign('s0', 'flat', 'b0');
    const redundant = sign('s1', 'flat', 'b2');
    const a4 = documentOf(
      [
        group('z', [n('b0', 3)]),
        group('y', [n('g', 1)]),
        group('l', [n('b1', 3)]),
        group('r', [n('b2', 3)]),
      ],
      { accidentals: [first, redundant] },
    );
    const result = mergeNeumesResult(a4, 'l', 'r');
    expect(result.rejection).toBeNull();
    expect(result.document.accidentals[0]).toBe(first);
    expect(result.document.accidentals[1]).toEqual({
      ...redundant,
      ownerNoteId: 'b1',
    });
  });
});

describe('mergeNeumes: identity', () => {
  it('keeps the left ID and every note object, and retires the right ID', () => {
    const document = deepFreeze(
      documentOf([
        group('p', [n('p0', 6)]),
        group('l', [n('a', 0), n('b', 2)]),
        group('r', [n('c', 3), n('d', 1)]),
        group('q', [n('q0', 6)]),
      ]),
    );
    const [p, l, r, q] = document.neumes;
    const result = mergeNeumesResult(document, 'l', 'r');
    expect(result.rejection).toBeNull();
    const next = result.document;
    expect(next.neumes.map((x) => x.id)).toEqual(['p', 'l', 'q']);
    expect(next.neumes[0]).toBe(p);
    expect(next.neumes[2]).toBe(q);
    const merged = next.neumes[1];
    expect(Object.keys(merged)).toEqual(['id', 'notes']);
    [...l.notes, ...r.notes].forEach((note, i) =>
      expect(merged.notes[i]).toBe(note),
    );
    for (const key of [
      'syllables',
      'divisions',
      'clefChanges',
      'accidentals',
    ] as const)
      expect(next[key]).toBe(document[key]);
  });
});

describe('mergeNeumes: bounded inventories', () => {
  /** One case against the oracle; mismatches go to `failures`. */
  function check(
    left: NoteGroup,
    right: NoteGroup,
    failures: string[],
  ): string {
    const document = documentOf([left, right]);
    const result = mergeNeumesResult(document, left.id, right.id);
    const notes = [...left.notes, ...right.notes];
    const expected = expectedGroup(notes);
    const label = `${kindOf(left)}+${kindOf(right)} ${notes.map((x) => x.staffPosition).join(',')}`;
    // The cases refused for their contour before CN-5B-8 keep one key, so
    // the accepted tallies stand; each is checked against the open oracle.
    // An unnamed success is accepted by the command, which validates the
    // group, and has a contour no figure has (`isUnnamedContour`); it is not
    // classified again here (the hosted per-test budget).
    const outcome = isUnnamedContour(notes) ? 'unnamed contour' : expected;
    if (expected === 'authored-notation') {
      if (result.rejection !== expected || result.document !== document)
        failures.push(
          `${label}: expected ${expected}, got ${result.rejection}`,
        );
      return outcome;
    }
    const [merged] = result.document.neumes;
    if (
      result.rejection !== null ||
      result.document.neumes.length !== 1 ||
      merged.id !== left.id ||
      (expected !== 'unnamed' && kindOf(merged) !== expected) ||
      merged.notes.some((x, i) => x !== notes[i])
    )
      failures.push(
        `${label}: got ${result.rejection ?? kinds(result.document)}`,
      );
    return expected === 'unnamed'
      ? outcome
      : signatureOf(notes.map((x) => x.staffPosition));
  }

  it('T1: every pair of unmarked operands over a five-value window', () => {
    const failures: string[] = [];
    const outcomes = new Map<string, number>();
    const operands = supportedSequences(mergeWindow, [1, 2, 3, 4, 5]);
    let cases = 0;
    let sixNotes = 0;
    for (const leftPositions of operands)
      for (const rightPositions of operands) {
        const length = leftPositions.length + rightPositions.length;
        if (length > 6) continue;
        cases++;
        const outcome = check(
          fixtureAt('l', leftPositions),
          fixtureAt('r', rightPositions),
          failures,
        );
        outcomes.set(outcome, (outcomes.get(outcome) ?? 0) + 1);
        if (length === 6) {
          sixNotes++;
          if (outcome !== 'unnamed contour')
            failures.push(`six notes named: ${outcome}`);
        }
      }
    expect(failures).toEqual([]);
    expect(cases).toBe(30_535);
    // Six-note results are always unnamed. Operands by length are 5, 25, 85, 285
    // and 21, so (5 x 21 + 25 x 285) x 2 + 85 x 85 pairs reach six notes.
    expect(sixNotes).toBe(21_685);
    expect(outcomes.has('authored-notation')).toBe(false);
    // Every supported signature of two to five notes is reachable by merge.
    const accepted = [...outcomes.keys()].filter(
      (k) => k !== 'unnamed contour',
    );
    expect(accepted.sort()).toEqual(
      signatureRealizations()
        .filter((p) => p.length >= 2)
        .map(signatureOf)
        .sort(),
    );
  });

  it('T2: every T2 marked operand against one unmarked realization of each signature, both sides', () => {
    const failures: string[] = [];
    const outcomes = new Map<string, number>();
    const realizations = signatureRealizations();
    let marked = 0;
    let cases = 0;
    let inverses = 0;
    for (const positions of realizations)
      for (const notes of markedVariants(positions, 'm-')) {
        marked++;
        const kind = oracleKind(notes);
        if (!kind) throw new Error('marked operand must be valid');
        for (const other of realizations) {
          if (notes.length + other.length > 6) continue;
          for (const shift of [-3, 0, 3])
            for (const side of ['left', 'right'] as const) {
              const partner = fixtureAt(
                side === 'left' ? 'r' : 'l',
                other.map((p) => p + shift),
                'u-',
              );
              const markedNeume = fixtureNeume(
                kind,
                side === 'left' ? 'l' : 'r',
                notes,
              );
              const [left, right] =
                side === 'left'
                  ? [markedNeume, partner]
                  : [partner, markedNeume];
              cases++;
              const outcome = check(left, right, failures);
              const key =
                outcome === 'unnamed contour' || outcome === 'authored-notation'
                  ? outcome
                  : 'accepted';
              outcomes.set(key, (outcomes.get(key) ?? 0) + 1);
              if (key === 'accepted') {
                const document = documentOf([left, right]);
                inverses++;
                const failure = splitBackFailure(
                  document,
                  mergeNeumes(document, 'l', 'r'),
                );
                if (failure)
                  failures.push(`${kindOf(left)}+${kindOf(right)}: ${failure}`);
              }
            }
        }
      }
    expect(failures).toEqual([]);
    // 553 marked operands (as in the insert T2), each against the 19
    // realizations within six notes, at three transpositions, on both sides.
    // Every accepted marked merge also splits back to its input (level 2).
    expect(inverses).toBe(1104);
    expect({ marked, cases, outcomes: Object.fromEntries(outcomes) }).toEqual({
      marked: 553,
      cases: 25_056,
      outcomes: {
        accepted: 1104,
        'authored-notation': 2364,
        'unnamed contour': 21_588,
      },
    });
  });

  it('T2: named cases with marks on both operands', () => {
    const cases: [string, ChantNote[], ChantNote[], string][] = [
      [
        'mora on both → Clivis both',
        [n('a', 4, { mora: 1 })],
        [n('b', 3, { mora: 1 })],
        'clivis',
      ],
      [
        'mora on both → Podatus both',
        [n('a', 2, { mora: 1 })],
        [n('b', 4, { mora: 1 })],
        'podatus',
      ],
      [
        'final two on a Torculus',
        [n('a', 0)],
        [n('b', 4, { mora: 1 }), n('c', 3, { mora: 1 })],
        'torculus',
      ],
      [
        'first and last of a Torculus',
        [n('a', 0, { mora: 1 })],
        [n('b', 4), n('c', 3, { mora: 1 })],
        'authored-notation',
      ],
      [
        'quilismatic Podatus with mora → quilismatic Scandicus',
        [n('a', 0)],
        [n('b', 2, { form: 'quilisma' }), n('c', 4, { mora: 1 })],
        'scandicus',
      ],
      [
        'quilisma lands first of a Scandicus',
        [n('a', 2, { form: 'quilisma' }), n('b', 4)],
        [n('c', 5)],
        'authored-notation',
      ],
      [
        'episemata on both',
        [n('a', 4, { episema: true })],
        [n('b', 3, { episema: true, verticalEpisema: true })],
        'clivis',
      ],
      [
        'vertical episema at the junction',
        [n('a', 0), n('b', 2, { verticalEpisema: true })],
        [n('c', 1, { verticalEpisema: true }), n('d', 3)],
        'torculus-resupinus',
      ],
      [
        'virga punctum + punctum',
        [n('a', 2, { form: 'virga' })],
        [n('b', 4)],
        'authored-notation',
      ],
      [
        'punctum + inclinatum',
        [n('a', 4)],
        [n('b', 3, { form: 'inclinatum' })],
        'authored-notation',
      ],
      [
        'mora on both of a Climacus resupinus would need two',
        [n('a', 4), n('b', 3, { mora: 1 })],
        [n('c', 2), n('d', 3, { mora: 1 })],
        'authored-notation',
      ],
      [
        'final mora of a Climacus resupinus',
        [n('a', 4), n('b', 3)],
        [n('c', 2), n('d', 3, { mora: 1 })],
        'climacus-resupinus',
      ],
      [
        'final mora of a five-note Climacus',
        [n('a', 6), n('b', 5)],
        [n('c', 4), n('d', 3), n('e', 2, { mora: 1 })],
        'climacus',
      ],
      [
        'final-two on five-note Climacus is not offered',
        [n('a', 6), n('b', 5)],
        [n('c', 4), n('d', 3, { mora: 1 }), n('e', 2, { mora: 1 })],
        'authored-notation',
      ],
      [
        'repeated pitch with an episema',
        [n('a', 3, { episema: true })],
        [n('b', 3, { verticalEpisema: true })],
        'bistropha',
      ],
    ];
    let inverses = 0;
    for (const [name, left, right, expected] of cases) {
      const document = pair(left, right);
      const result = mergeNeumesResult(document, 'l', 'r');
      expect(result.rejection ?? kindOf(result.document.neumes[0]), name).toBe(
        expected,
      );
      expect(expectedGroup([...left, ...right]), name).toBe(expected);
      if (result.rejection) continue;
      inverses++;
      expect(splitBackFailure(document, result.document), name).toBeNull();
    }
    expect(cases).toHaveLength(15);
    // The 9 accepted named cases each split back to their input.
    expect(inverses).toBe(9);
  });
});
