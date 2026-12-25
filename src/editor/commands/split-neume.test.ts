import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type NoteGroup,
} from '../domain/chant-document';
import { findSyllableForNeume } from '../domain/lyrics';
import { splitNeume, splitNeumeResult } from './split-neume';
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
const kinds = (document: ChantDocument) =>
  document.neumes.map((x) => kindOf(x));

function expectRejected(
  document: ChantDocument,
  result: ReturnType<typeof splitNeumeResult>,
  rejection: string,
) {
  expect(result.rejection).toBe(rejection);
  expect(result.document).toBe(document);
}

describe('splitNeume (CN-2): plan examples', () => {
  const quilismatic = () =>
    documentOf([
      group('g', [n('a', 0), n('q', 2, { form: 'quilisma' }), n('c', 4)]),
    ]);

  it('E8: before the quilisma gives Punctum + quilismatic Podatus', () => {
    const document = quilismatic();
    const result = splitNeumeResult(document, 'g', 'q', 'r');
    expect(result.rejection).toBeNull();
    expect(kinds(result.document)).toEqual(['punctum', 'podatus']);
    expect(result.document.neumes[1].notes[0]).toBe(
      document.neumes[0].notes[1],
    );
  });

  it('E9: after the quilisma leaves it second of a Podatus', () => {
    const document = quilismatic();
    expectRejected(
      document,
      splitNeumeResult(document, 'g', 'c', 'r'),
      'authored-notation',
    );
  });

  it('E10 and E11: mora scopes survive on each part', () => {
    const clivis = documentOf([
      group('g', [n('a', 4, { mora: 1 }), n('b', 3, { mora: 1 })]),
    ]);
    expect(kinds(splitNeume(clivis, 'g', 'b', 'r'))).toEqual([
      'punctum',
      'punctum',
    ]);
    const torculus = documentOf([
      group('g', [n('a', 0), n('b', 4, { mora: 1 }), n('c', 3, { mora: 1 })]),
    ]);
    expect(kinds(splitNeume(torculus, 'g', 'b', 'r'))).toEqual([
      'punctum',
      'clivis',
    ]);
  });

  it('E12: a Climacus splits into a Punctum and a Clivis with no authored form', () => {
    const document = documentOf([
      group('g', [n('a', 4), n('b', 3), n('c', 2)]),
    ]);
    const result = splitNeume(document, 'g', 'b', 'r');
    expect(kinds(result)).toEqual(['punctum', 'clivis']);
    expect(result.neumes.flatMap((x) => x.notes).some((x) => 'form' in x)).toBe(
      false,
    );
  });

  it('E13: a Punctum, or a split before the first note, is invalid-position', () => {
    const punctum = documentOf([group('g', [n('a', 2)])]);
    expectRejected(
      punctum,
      splitNeumeResult(punctum, 'g', 'a', 'r'),
      'invalid-position',
    );
    const podatus = documentOf([group('g', [n('a', 2), n('b', 4)])]);
    expectRejected(
      podatus,
      splitNeumeResult(podatus, 'g', 'a', 'r'),
      'invalid-position',
    );
  });

  it('D1: Bistropha and Tristropha split at every boundary', () => {
    const bistropha = documentOf([group('g', [n('a', 3), n('b', 3)])]);
    expect(kinds(splitNeume(bistropha, 'g', 'b', 'r'))).toEqual([
      'punctum',
      'punctum',
    ]);
    const tristropha = documentOf([
      group('g', [n('a', 3), n('b', 3), n('c', 3)]),
    ]);
    expect(kinds(splitNeume(tristropha, 'g', 'b', 'r'))).toEqual([
      'punctum',
      'bistropha',
    ]);
    expect(kinds(splitNeume(tristropha, 'g', 'c', 'r'))).toEqual([
      'bistropha',
      'punctum',
    ]);
  });

  it('E21: every liquescent figure rejects', () => {
    for (const [notes, liquescence] of [
      [[n('a', 2), n('b', 4)], 'diminutive'],
      [[n('a', 2), n('b', 4)], 'augmentative-descending'],
      [[n('a', 4, { mora: 1 }), n('b', 2)], 'diminutive'],
    ] as const) {
      const document = documentOf([group('g', [...notes], liquescence)]);
      expectRejected(
        document,
        splitNeumeResult(document, 'g', 'b', 'r'),
        'liquescence',
      );
    }
  });
});

describe('splitNeume: targets, IDs, anchors and identity', () => {
  const base = () =>
    documentOf(
      [
        group('p', [n('p0', 1)]),
        group('g', [n('a', 0), n('b', 3), n('c', 2)]),
        group('h', [n('d', 1)]),
      ],
      {
        syllables: [
          { id: 's1', text: 'a', startsAtNeumeId: 'p', boundaryBefore: 'word' },
          {
            id: 's2',
            text: 'b',
            startsAtNeumeId: 'g',
            boundaryBefore: 'continuation',
          },
        ],
        divisions: [{ id: 'div', kind: 'minor', beforeNeumeId: 'h' }],
        clefChanges: [
          {
            id: 'clf',
            clef: { type: 'c', staffLine: 4 },
            beforeNeumeId: 'h',
            beforeDivisionId: null,
          },
        ],
      },
    );

  it('rejects missing targets and invalid IDs, in precedence order', () => {
    const document = base();
    for (const [neumeId, noteId, rightId, rejection] of [
      ['absent', 'b', 'r', 'missing-target'],
      ['g', 'd', 'r', 'missing-target'],
      ['g', 'zzz', '', 'missing-target'],
      ['g', 'a', '', 'invalid-position'],
      ['g', 'b', '', 'invalid-id'],
      ['g', 'b', ' ', 'invalid-id'],
      ...['p', 'g', 'a', 'd', 's1', 'div', 'clf'].map((id) => [
        'g',
        'b',
        id,
        'invalid-id',
      ]),
    ] as const)
      expectRejected(
        document,
        splitNeumeResult(document, neumeId, noteId, rightId),
        rejection,
      );
    const liquescent = documentOf([
      group('g', [n('a', 2), n('b', 4)], 'diminutive'),
    ]);
    expectRejected(
      liquescent,
      splitNeumeResult(liquescent, 'g', 'b', 'g'),
      'invalid-id',
    );
    const overflow = documentOf(
      [group('g', [n('a', Number.MAX_SAFE_INTEGER), n('b', 0)])],
      { clef: { type: 'f', staffLine: 1 } },
    );
    expectRejected(
      overflow,
      splitNeumeResult(overflow, 'g', 'b', 'r'),
      'invalid-document',
    );
  });

  it('keeps identities, anchors and syllable membership', () => {
    const document = deepFreeze(base());
    const [p, g, h] = document.neumes;
    const result = splitNeumeResult(document, 'g', 'b', 'r');
    expect(result.rejection).toBeNull();
    const next = result.document;
    expect(next.neumes.map((x) => x.id)).toEqual(['p', 'g', 'r', 'h']);
    expect(kinds(next)).toEqual(['punctum', 'punctum', 'clivis', 'punctum']);
    expect(next.neumes[0]).toBe(p);
    expect(next.neumes[3]).toBe(h);
    expect(next.neumes.slice(1, 3).flatMap((x) => [...x.notes])).toEqual(
      g.notes,
    );
    next.neumes
      .slice(1, 3)
      .flatMap((x) => [...x.notes])
      .forEach((note, i) => expect(note).toBe(g.notes[i]));
    for (const x of next.neumes.slice(1, 3))
      expect(Object.keys(x)).toEqual(['id', 'notes']);
    for (const key of [
      'syllables',
      'divisions',
      'clefChanges',
      'accidentals',
    ] as const)
      expect(next[key]).toBe(document[key]);
    // The right part is in the left part's syllable; the division and clef
    // before the next neume now follow the right part.
    expect(findSyllableForNeume(next, 'r')?.id).toBe('s2');
    expect(next.divisions[0].beforeNeumeId).toBe('h');
  });
});

describe('splitNeume: episemata on several existing notes', () => {
  const e = { episema: true } as const;
  const v = { verticalEpisema: true } as const;
  const ev = { episema: true, verticalEpisema: true } as const;
  const cases: [string, ChantNote[], string[]][] = [
    [
      'Torculus e, v, ev',
      [n('a', 0, e), n('b', 3, v), n('c', 2, ev)],
      ['punctum+clivis', 'podatus+punctum'],
    ],
    [
      'Scandicus flexus e, v, ev, e',
      [n('a', 0, e), n('b', 2, v), n('c', 4, ev), n('d', 3, e)],
      ['punctum+torculus', 'podatus+clivis', 'scandicus+punctum'],
    ],
    [
      'Pes subbipunctis v, e, ev, v',
      [n('a', 0, v), n('b', 3, e), n('c', 2, ev), n('d', 1, v)],
      ['punctum+climacus', 'podatus+clivis', 'torculus+punctum'],
    ],
    [
      'Tristropha ev, e, v',
      [n('a', 3, ev), n('b', 3, e), n('c', 3, v)],
      ['punctum+bistropha', 'bistropha+punctum'],
    ],
    [
      'Climacus e, v, ev with final mora',
      [n('a', 4, e), n('b', 3, v), n('c', 2, { mora: 1, ...ev })],
      ['punctum+clivis', 'clivis+punctum'],
    ],
    [
      'quilismatic Scandicus e, quilisma+v, ev',
      [n('a', 0, e), n('q', 2, { form: 'quilisma', ...v }), n('c', 4, ev)],
      ['punctum+podatus', 'authored-notation'],
    ],
  ];

  it.each(cases)('%s, at every boundary', (_, notes, expected) => {
    const source = group('g', notes);
    const snapshot = JSON.stringify(source.notes);
    const document = deepFreeze(documentOf([source]));
    const outcomes: string[] = [];
    for (let boundary = 1; boundary < notes.length; boundary++) {
      const left = expectedGroup(source.notes.slice(0, boundary));
      const right = expectedGroup(source.notes.slice(boundary));
      const result = splitNeumeResult(
        document,
        'g',
        source.notes[boundary].id,
        'r',
      );
      if (left === 'authored-notation' || right === 'authored-notation') {
        expect(result.rejection).toBe('authored-notation');
        expect(result.document).toBe(document);
        outcomes.push('authored-notation');
        continue;
      }
      expect(result.rejection).toBeNull();
      expect(kinds(result.document)).toEqual([left, right]);
      const all = result.document.neumes.flatMap((x) => [...x.notes]);
      expect(all).toHaveLength(source.notes.length);
      all.forEach((x, i) => expect(x).toBe(source.notes[i]));
      expect(JSON.stringify(all)).toBe(snapshot);
      outcomes.push(kinds(result.document).join('+'));
    }
    expect(outcomes).toEqual(expected);
  });
});

describe('splitNeume: bounded inventories', () => {
  /** One case against the oracle; mismatches go to `failures`. */
  function check(
    source: NoteGroup,
    boundary: number,
    failures: string[],
  ): readonly [string, string] | string {
    const document = documentOf([source]);
    const result = splitNeumeResult(
      document,
      source.id,
      source.notes[boundary].id,
      'r',
    );
    const leftNotes = source.notes.slice(0, boundary);
    const rightNotes = source.notes.slice(boundary);
    const expectedLeft = expectedGroup(leftNotes);
    const expectedRight = expectedGroup(rightNotes);
    const label = `${kindOf(source)} ${source.notes.map((x) => x.staffPosition).join(',')} /${boundary}`;
    // A part of a named figure is always named (no contour refusal before
    // CN-5B-8 either); an unnamed part fails the kind comparison below.
    const rejection = [expectedLeft, expectedRight].find(
      (x) => x === 'authored-notation',
    );
    if (rejection) {
      if (result.rejection !== rejection || result.document !== document)
        failures.push(
          `${label}: expected ${rejection}, got ${result.rejection}`,
        );
      return rejection;
    }
    const [left, right] = result.document.neumes;
    if (
      result.rejection !== null ||
      result.document.neumes.length !== 2 ||
      left.id !== source.id ||
      right.id !== 'r' ||
      kindOf(left) !== expectedLeft ||
      kindOf(right) !== expectedRight ||
      [...left.notes, ...right.notes].some((x, i) => x !== source.notes[i])
    )
      failures.push(
        `${label}: got ${result.rejection ?? kinds(result.document)}`,
      );
    return [
      signatureOf(leftNotes.map((x) => x.staffPosition)),
      signatureOf(rightNotes.map((x) => x.staffPosition)),
    ];
  }

  it('T1: every unmarked source of 2–5 notes over the CN-1b window, every boundary', () => {
    const failures: string[] = [];
    const parts = new Set<string>();
    const rejections = new Set<string>();
    let cases = 0;
    for (const positions of supportedSequences(pitchWindow, [2, 3, 4, 5])) {
      const source = fixtureAt('g', positions);
      for (let boundary = 1; boundary < positions.length; boundary++) {
        cases++;
        const outcome = check(source, boundary, failures);
        if (typeof outcome === 'string') rejections.add(outcome);
        else outcome.forEach((part) => parts.add(part));
      }
    }
    expect(failures).toEqual([]);
    expect(cases).toBe(5502);
    // Every prefix and suffix of a supported signature is supported, so an
    // unmarked split never rejects; the parts seen are exactly those
    // prefixes and suffixes (a boundary drops one direction).
    expect([...rejections]).toEqual([]);
    const affixes = new Set(
      signatureRealizations()
        .map(signatureOf)
        .flatMap((signature) =>
          [...signature].flatMap((_, k) => [
            signature.slice(0, k),
            signature.slice(k + 1),
          ]),
        ),
    );
    expect([...parts].sort()).toEqual([...affixes].sort());
  });

  it('T2: exhaustive forms and mora with single-note episema patterns, every boundary', () => {
    const failures: string[] = [];
    const outcomes = new Map<string, number>();
    let sources = 0;
    let cases = 0;
    for (const positions of signatureRealizations().filter((p) => p.length > 1))
      for (const notes of markedVariants(positions, 'g-')) {
        sources++;
        const kind = oracleKind(notes);
        if (!kind) throw new Error('marked source must be valid');
        const source = fixtureNeume(kind, 'g', notes);
        for (let boundary = 1; boundary < notes.length; boundary++) {
          cases++;
          const outcome = check(source, boundary, failures);
          const key = typeof outcome === 'string' ? outcome : 'accepted';
          outcomes.set(key, (outcomes.get(key) ?? 0) + 1);
        }
      }
    expect(failures).toEqual([]);
    // The 553 insertion sources less the 24 Punctum variants, which have no
    // boundary. Only forms and mora reject: every affix contour is supported.
    expect({ sources, cases, outcomes: Object.fromEntries(outcomes) }).toEqual({
      sources: 529,
      cases: 1341,
      outcomes: { accepted: 1283, 'authored-notation': 58 },
    });
  });
});
