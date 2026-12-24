import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type NoteGroup,
} from '../domain/chant-document';
import {
  insertNoteInNeume,
  insertNoteInNeumeResult,
} from './insert-note-in-neume';
import {
  deepFreeze,
  documentOf,
  expectedGroup,
  markedVariants,
  oracleKind,
  pitchWindow,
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
  notes: ChantNote[],
  liquescence?: NoteGroup['liquescence'],
) => {
  const kind = oracleKind(notes);
  if (!kind) throw new Error(`invalid test group ${id}`);
  return fixtureNeume(kind, id, notes, liquescence);
};
const fresh = (position: number, id = 'new') => ({
  id,
  staffPosition: staffPosition(position),
});

function expectRejected(
  document: ChantDocument,
  result: ReturnType<typeof insertNoteInNeumeResult>,
  rejection: string,
) {
  expect(result.rejection).toBe(rejection);
  expect(result.document).toBe(document);
}

describe('insertNoteInNeume (CN-2): plan examples', () => {
  it('E1: appending 1 to Torculus 0 3 2 gives a Pes subbipunctis', () => {
    const document = documentOf([
      group('g', [n('a', 0), n('b', 3), n('c', 2)]),
    ]);
    const result = insertNoteInNeumeResult(document, 'g', null, fresh(1));
    expect(result.rejection).toBeNull();
    expect(kindOf(result.document.neumes[0])).toBe('pes-subpunctis');
  });

  it('E2: a lower note before a quilismatic Podatus gives a quilismatic Scandicus', () => {
    const q = n('q', 2, { form: 'quilisma' });
    const document = documentOf([group('g', [q, n('b', 4)])]);
    const result = insertNoteInNeumeResult(document, 'g', 'q', fresh(0));
    expect(result.rejection).toBeNull();
    expect(kindOf(result.document.neumes[0])).toBe('scandicus');
    expect(result.document.neumes[0].notes[1]).toBe(q);
  });

  it.each([
    [
      'E3: quilisma would be first of a Scandicus',
      [n('q', 2, { form: 'quilisma' }), n('b', 4)],
      5,
    ],
    ['E4: no virga in a Podatus', [n('v', 2, { form: 'virga' })], 4],
    [
      'E5: middle-note mora is no Scandicus scope',
      [n('a', 0), n('b', 2, { mora: 1 })],
      4,
    ],
    ['E23: a Bistropha allows no mora', [n('a', 3, { mora: 1 })], 3],
  ])('%s → authored-notation', (_, notes, position) => {
    const document = documentOf([group('g', notes)]);
    expectRejected(
      document,
      insertNoteInNeumeResult(document, 'g', null, fresh(position)),
      'authored-notation',
    );
  });

  it('E6 and E7: a unison after a Podatus, or a sixth note, forms an unnamed group', () => {
    // Unsupported before CN-5B-8; open groups admit both (decision O11).
    const podatus = documentOf([group('g', [n('a', 0), n('b', 2)])]);
    const unison = insertNoteInNeumeResult(podatus, 'g', null, fresh(2));
    expect(unison.rejection).toBeNull();
    expect(kindOf(unison.document.neumes[0])).toBeUndefined();
    expect(
      unison.document.neumes[0].notes.map((note) => note.staffPosition),
    ).toEqual([0, 2, 2]);
    const notes = [0, 1, 2, 3, 4].map((p, i) => n(`s${i}`, p));
    const five = documentOf([group('g', notes)]);
    for (const before of [...notes.map((note) => note.id), null])
      for (const position of [-1, 2, 5]) {
        const sixth = insertNoteInNeumeResult(
          five,
          'g',
          before,
          fresh(position),
        );
        expect(sixth.rejection).toBeNull();
        expect(kindOf(sixth.document.neumes[0])).toBeUndefined();
        expect(sixth.document.neumes[0].notes).toHaveLength(6);
      }
  });

  it('E22 and E24: explicit repeated-note results are allowed (D1)', () => {
    const punctum = documentOf([group('g', [n('a', 3)])]);
    expect(
      kindOf(insertNoteInNeume(punctum, 'g', null, fresh(3)).neumes[0]),
    ).toBe('bistropha');
    const bistropha = documentOf([group('g', [n('a', 3), n('b', 3)])]);
    expect(
      kindOf(insertNoteInNeume(bistropha, 'g', null, fresh(3)).neumes[0]),
    ).toBe('tristropha');
    const middle = documentOf([group('g', [n('a', 2), n('b', 2)])]);
    expect(
      kindOf(insertNoteInNeume(middle, 'g', 'b', fresh(4)).neumes[0]),
    ).toBe('torculus');
  });

  it('E21: every liquescent figure rejects at every position', () => {
    for (const [notes, liquescence] of [
      [[n('a', 2), n('b', 4)], 'diminutive'],
      [[n('a', 2, { mora: 1 }), n('b', 4)], 'augmentative-descending'],
      [[n('a', 4), n('b', 2)], 'diminutive'],
    ] as const) {
      const document = documentOf([group('g', [...notes], liquescence)]);
      for (const before of ['a', 'b', null])
        for (const position of [0, 3, 6])
          expectRejected(
            document,
            insertNoteInNeumeResult(document, 'g', before, fresh(position)),
            'liquescence',
          );
    }
  });

  it('E25–E27: an unsafe position or degree rejects as unsafe-pitch', () => {
    const c3 = documentOf([group('g', [n('a', 2)])]);
    expectRejected(
      c3,
      insertNoteInNeumeResult(c3, 'g', null, fresh(2 ** 53)),
      'unsafe-pitch',
    );
    const f1 = documentOf([group('g', [n('a', 2)])], {
      clef: { type: 'f', staffLine: 1 },
    });
    expectRejected(
      f1,
      insertNoteInNeumeResult(f1, 'g', null, fresh(Number.MAX_SAFE_INTEGER)),
      'unsafe-pitch',
    );
    const c4 = documentOf([group('g', [n('a', 2)])], {
      clef: { type: 'c', staffLine: 4 },
    });
    expectRejected(
      c4,
      insertNoteInNeumeResult(c4, 'g', 'a', fresh(-Number.MAX_SAFE_INTEGER)),
      'unsafe-pitch',
    );
    // The same safe position is accepted where its degree is safe.
    expect(
      insertNoteInNeumeResult(c3, 'g', null, fresh(Number.MAX_SAFE_INTEGER))
        .rejection,
    ).toBeNull();
  });

  it('A8 and A11 through the command (D2)', () => {
    const accidentals = [{ id: 's', kind: 'flat' as const, ownerNoteId: 'b' }];
    const a8 = documentOf([group('g', [n('a', 2), n('b', 3)])], {
      accidentals,
    });
    expectRejected(
      a8,
      insertNoteInNeumeResult(a8, 'g', 'a', fresh(3)),
      'accidental-ownership-transfer',
    );
    const a11 = documentOf([group('g', [n('b', 3), n('c', 4)])], {
      accidentals,
    });
    const result = insertNoteInNeumeResult(a11, 'g', null, fresh(3));
    expect(result.rejection).toBeNull();
    expect(result.document.accidentals).toBe(accidentals);
  });
});

describe('insertNoteInNeume: targets, IDs, precedence and identity', () => {
  const base = () =>
    documentOf([group('g', [n('a', 2), n('b', 4)]), group('h', [n('c', 1)])], {
      syllables: [
        { id: 'syl', text: 'a', startsAtNeumeId: 'g', boundaryBefore: 'word' },
      ],
      divisions: [{ id: 'div', kind: 'minor', beforeNeumeId: 'h' }],
    });

  it('rejects missing targets and invalid IDs, in precedence order', () => {
    const document = base();
    const cases: [
      string,
      string | null,
      { id: string; staffPosition: ReturnType<typeof staffPosition> },
      string,
    ][] = [
      ['absent', null, fresh(5), 'missing-target'],
      ['g', 'c', fresh(5), 'missing-target'],
      ['g', 'zzz', fresh(5), 'missing-target'],
      ['absent', null, fresh(2 ** 53, ''), 'missing-target'],
      ['g', null, fresh(5, ''), 'invalid-id'],
      ['g', null, fresh(5, '  '), 'invalid-id'],
      ...['g', 'a', 'h', 'syl', 'div'].map(
        (id) =>
          ['g', null, fresh(5, id), 'invalid-id'] as [
            string,
            null,
            ReturnType<typeof fresh>,
            string,
          ],
      ),
      ['g', null, fresh(2 ** 53, 'a'), 'invalid-id'],
      ['g', null, fresh(2 ** 53), 'unsafe-pitch'],
    ];
    for (const [neumeId, before, note, rejection] of cases)
      expectRejected(
        document,
        insertNoteInNeumeResult(document, neumeId, before, note),
        rejection,
      );
    const liquescent = documentOf([
      group('g', [n('a', 2), n('b', 4)], 'diminutive'),
    ]);
    expectRejected(
      liquescent,
      insertNoteInNeumeResult(liquescent, 'g', null, fresh(4)),
      'liquescence',
    );
  });

  it('rejects an input whose pitches cannot be resolved', () => {
    const overflow = documentOf(
      [group('g', [n('a', Number.MAX_SAFE_INTEGER)])],
      { clef: { type: 'f', staffLine: 1 } },
    );
    expectRejected(
      overflow,
      insertNoteInNeumeResult(overflow, 'g', null, fresh(0)),
      'invalid-document',
    );
    const duplicate = documentOf([group('g', [n('g', 2)])]);
    expectRejected(
      duplicate,
      insertNoteInNeumeResult(duplicate, 'g', null, fresh(4)),
      'invalid-document',
    );
  });

  it('keeps identities and builds exactly { id, staffPosition }', () => {
    const document = deepFreeze(base());
    const [g, h] = document.neumes;
    const withExtras = { ...fresh(6), mora: 1, form: 'virga' };
    const result = insertNoteInNeumeResult(document, 'g', null, withExtras);
    expect(result.rejection).toBeNull();
    const next = result.document;
    expect(next).not.toBe(document);
    const [regrouped, other] = next.neumes;
    expect(Object.keys(regrouped)).toEqual(['id', 'notes']);
    expect(regrouped.id).toBe('g');
    expect(kindOf(regrouped)).toBe('scandicus');
    expect(regrouped.notes[0]).toBe(g.notes[0]);
    expect(regrouped.notes[1]).toBe(g.notes[1]);
    const inserted = regrouped.notes.at(-1);
    expect(inserted).toEqual({ id: 'new', staffPosition: 6 });
    expect(Object.keys(inserted ?? {})).toEqual(['id', 'staffPosition']);
    expect(other).toBe(h);
    for (const key of [
      'syllables',
      'divisions',
      'clefChanges',
      'accidentals',
    ] as const)
      expect(next[key]).toBe(document[key]);
    expect({ ...next, neumes: [] }).toEqual({ ...document, neumes: [] });
  });

  it('inserts at the beginning, interior and end', () => {
    const document = documentOf([group('g', [n('a', 0), n('b', 4)])]);
    const order = (before: string | null, position: number) =>
      insertNoteInNeume(
        document,
        'g',
        before,
        fresh(position),
      ).neumes[0].notes.map((note) => note.id);
    expect(order('a', -2)).toEqual(['new', 'a', 'b']);
    expect(order('b', 2)).toEqual(['a', 'new', 'b']);
    expect(order(null, 6)).toEqual(['a', 'b', 'new']);
  });
});

describe('insertNoteInNeume: episemata on several existing notes', () => {
  const e = { episema: true } as const;
  const v = { verticalEpisema: true } as const;
  const ev = { episema: true, verticalEpisema: true } as const;
  const cases: [string, ChantNote[], string | null, number, string][] = [
    [
      'append to Podatus e, v',
      [n('a', 0, e), n('b', 2, v)],
      null,
      4,
      'scandicus',
    ],
    [
      'between Podatus ev, e',
      [n('a', 0, ev), n('b', 4, e)],
      'b',
      2,
      'scandicus',
    ],
    [
      'before Clivis ev, ev',
      [n('a', 4, ev), n('b', 3, ev)],
      'a',
      5,
      'climacus',
    ],
    [
      'append to Torculus e, v, ev',
      [n('a', 0, e), n('b', 3, v), n('c', 2, ev)],
      null,
      1,
      'pes-subpunctis',
    ],
    [
      'before quilismatic Podatus with e, v',
      [n('q', 2, { form: 'quilisma', ...e }), n('b', 4, v)],
      'q',
      0,
      'scandicus',
    ],
    [
      'into Clivis with mora both and e, v',
      [n('a', 4, { mora: 1, ...e }), n('b', 3, { mora: 1, ...v })],
      'a',
      2,
      'torculus',
    ],
    [
      'between Bistropha e, ev',
      [n('a', 3, e), n('b', 3, ev)],
      'b',
      5,
      'torculus',
    ],
  ];

  it.each(cases)('%s', (_, notes, before, position, kind) => {
    const source = group('g', notes);
    const snapshot = JSON.stringify(source.notes);
    const document = deepFreeze(documentOf([source]));
    const index =
      before === null ? notes.length : notes.findIndex((x) => x.id === before);
    const expectedNotes = [...source.notes];
    expectedNotes.splice(index, 0, n('new', position));
    expect(expectedGroup(expectedNotes)).toBe(kind);
    const result = insertNoteInNeumeResult(
      document,
      'g',
      before,
      fresh(position),
    );
    expect(result.rejection).toBeNull();
    const [regrouped] = result.document.neumes;
    expect(kindOf(regrouped)).toBe(kind);
    const existing = regrouped.notes.filter((x) => x.id !== 'new');
    expect(existing).toHaveLength(source.notes.length);
    existing.forEach((x, i) => expect(x).toBe(source.notes[i]));
    expect(JSON.stringify(existing)).toBe(snapshot);
    expect(regrouped.notes[index]).toEqual({
      id: 'new',
      staffPosition: position,
    });
  });
});

describe('insertNoteInNeume: bounded inventories', () => {
  /**
   * One case against the oracle. Returns the outcome (the accepted result's
   * signature, or the rejection), and records any mismatch in `failures`, so
   * that tens of thousands of cases need one assertion each tier.
   */
  function check(
    source: NoteGroup,
    index: number,
    position: number,
    failures: string[],
  ): string {
    const document = documentOf([source]);
    const before = source.notes[index]?.id ?? null;
    const result = insertNoteInNeumeResult(
      document,
      source.id,
      before,
      fresh(position),
    );
    const notes = [...source.notes];
    notes.splice(index, 0, {
      id: 'new',
      staffPosition: staffPosition(position),
    });
    const expected = expectedGroup(notes);
    const label = `${kindOf(source)} ${source.notes.map((x) => x.staffPosition).join(',')} +${position}@${index}`;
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
    const [regrouped] = result.document.neumes;
    if (
      result.rejection !== null ||
      (expected !== 'unnamed' && kindOf(regrouped) !== expected) ||
      regrouped.id !== source.id ||
      Object.keys(regrouped).join() !== 'id,notes' ||
      regrouped.notes.length !== notes.length ||
      regrouped.notes.some((note, i) =>
        i === index
          ? note.id !== 'new' || note.staffPosition !== position
          : note !== source.notes[i < index ? i : i - 1],
      )
    )
      failures.push(
        `${label}: expected ${expected}, got ${result.rejection ?? kindOf(regrouped)}`,
      );
    return expected === 'unnamed'
      ? outcome
      : signatureOf(notes.map((note) => note.staffPosition));
  }

  it('T1: every unmarked source over the CN-1b window, every position and pitch', () => {
    const outcomes = new Map<string, number>();
    const failures: string[] = [];
    let cases = 0;
    const sources = supportedSequences(pitchWindow, [1, 2, 3, 4, 5]);
    expect(sources).toHaveLength(1883);
    for (const positions of sources) {
      const source = fixtureAt('g', positions);
      for (let index = 0; index <= positions.length; index++)
        for (const position of pitchWindow) {
          cases++;
          const outcome = check(source, index, position, failures);
          outcomes.set(outcome, (outcomes.get(outcome) ?? 0) + 1);
          if (positions.length === 5 && outcome !== 'unnamed contour')
            failures.push(`six notes named: ${outcome}`);
        }
    }
    expect(failures).toEqual([]);
    expect(cases).toBe(64_876);
    // The differential's "unmarked" insert transitions over the same 64,876
    // cases (open-domain-differential.test.ts): 48,300 of up to five notes
    // and 9,702 of six.
    expect(outcomes.get('unnamed contour')).toBe(48_300 + 9_702);
    const accepted = [...outcomes.keys()].filter(
      (k) => k !== 'unnamed contour',
    );
    // Every supported signature of two to five notes is reachable by insertion.
    expect(accepted.sort()).toEqual(
      signatureRealizations()
        .filter((p) => p.length >= 2)
        .map(signatureOf)
        .sort(),
    );
    expect(outcomes.has('authored-notation')).toBe(false);
  });

  it('T2: exhaustive forms and mora with single-note episema patterns, one realization per signature', () => {
    let sources = 0;
    let cases = 0;
    const failures: string[] = [];
    const outcomes = new Map<string, number>();
    for (const positions of signatureRealizations())
      for (const notes of markedVariants(positions, 'g-')) {
        sources++;
        const kind = oracleKind(notes);
        if (!kind) throw new Error('marked source must be valid');
        const source = fixtureNeume(kind, 'g', notes);
        for (let index = 0; index <= notes.length; index++) {
          const neighbours = [positions[index - 1], positions[index]].filter(
            (p): p is number => p !== undefined,
          );
          const pitches = new Set(neighbours.flatMap((p) => [p - 1, p, p + 1]));
          for (const position of pitches) {
            cases++;
            const outcome = check(source, index, position, failures);
            const key =
              outcome === 'unnamed contour' || outcome === 'authored-notation'
                ? outcome
                : 'accepted';
            outcomes.set(key, (outcomes.get(key) ?? 0) + 1);
          }
        }
      }
    expect(failures).toEqual([]);
    // 19 signature realizations x every allowed form, mora scope and single-note
    // episema pattern (none, or one note with horizontal, vertical or both).
    expect({ sources, cases, outcomes: Object.fromEntries(outcomes) }).toEqual({
      sources: 553,
      cases: 8655,
      outcomes: {
        accepted: 923,
        'authored-notation': 988,
        'unnamed contour': 6744,
      },
    });
  });
});
