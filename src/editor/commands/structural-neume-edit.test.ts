import { describe, expect, it } from 'vitest';
import { resolveEffectivePitches } from '../domain/accidentals';
import {
  staffPosition,
  type ChantAccidental,
  type ChantDocument,
  type ChantNote,
} from '../domain/chant-document';
import {
  finalizeStructuralEdit,
  isFreshId,
  type AccidentalOwnership,
} from './structural-neume-edit';
import { documentOf, sign, oracleKind } from './structural-neume-test-support';
import { fixtureNeume } from '../domain/neume-test-support';

// C clef on line 3: B = 3, A = 2, G = 1, C = 4.
const [G, A, B, C] = [1, 2, 3, 4];
const note = (id: string, position: number): ChantNote => ({
  id,
  staffPosition: staffPosition(position),
});
/** A checked document input (class G) whose figure the oracle names. */
const group = (id: string, notes: ChantNote[]) => {
  const kind = oracleKind(notes);
  if (!kind) throw new Error(`invalid test group ${id}`);
  return fixtureNeume(kind, id, notes);
};

function finalize(
  before: ChantDocument,
  candidate: ChantDocument,
  ownership: AccidentalOwnership,
) {
  const pitches = resolveEffectivePitches(before);
  if (!pitches) throw new Error('test input must resolve');
  return finalizeStructuralEdit(before, pitches, candidate, ownership);
}

function alterations(document: ChantDocument): Record<string, number> {
  const pitches = resolveEffectivePitches(document);
  if (!pitches) throw new Error('unresolvable');
  return Object.fromEntries(
    [...pitches].map(([id, pitch]) => [id, pitch.alteration]),
  );
}

/** Same ID, kind and placement; only the owner may differ. */
const entityShape = ({ ownerNoteId: _owner, ...rest }: ChantAccidental) => rest;

describe('finalizeStructuralEdit (CN-2 approach B): plan examples', () => {
  it('A1: split Torculus A B♭ A before B keeps everything', () => {
    const [a1, b, a2] = [note('a1', A), note('b', B), note('a2', A)];
    const accidentals = [sign('s', 'flat', 'b')];
    const before = documentOf([group('t', [a1, b, a2])], { accidentals });
    const candidate = documentOf([group('t', [a1]), group('r', [b, a2])], {
      accidentals,
    });
    const result = finalize(before, candidate, 'fixed');
    expect(result.rejection).toBeNull();
    expect(result.document).toBe(candidate);
    expect(result.document.accidentals).toBe(accidentals);
  });

  it('A2 and A10: a split-off B inherits the flat', () => {
    for (const middle of [A, C]) {
      const [b1, m, b2] = [note('b1', B), note('m', middle), note('b2', B)];
      const accidentals = [sign('s', 'flat', 'b1')];
      const before = documentOf([group('t', [b1, m, b2])], { accidentals });
      const candidate =
        middle === A
          ? documentOf([group('t', [b1, m]), group('r', [b2])], {
              accidentals,
            })
          : documentOf([group('t', [b1]), group('r', [m, b2])], {
              accidentals,
            });
      const result = finalize(before, candidate, 'fixed');
      expect(result.rejection).toBeNull();
      expect(alterations(result.document)).toEqual(alterations(before));
      expect(alterations(result.document).b2).toBe(-1);
    }
  });

  it('A9: merge [C] + [B♭] keeps the owner', () => {
    const [c, b] = [note('c', C), note('b', B)];
    const accidentals = [sign('s', 'flat', 'b')];
    const before = documentOf([group('l', [c]), group('r', [b])], {
      accidentals,
    });
    const candidate = documentOf([group('l', [c, b])], { accidentals });
    const result = finalize(before, candidate, 'canonical');
    expect(result.rejection).toBeNull();
    expect(result.document).toBe(candidate);
  });

  it('A4: merge moves a redundant flat to the canonical first B (D3)', () => {
    const [b0, g, b1, b2] = [
      note('b0', B),
      note('g', G),
      note('b1', B),
      note('b2', B),
    ];
    const first = sign('s0', 'flat', 'b0');
    const redundant = sign('s1', 'flat', 'b2');
    const before = documentOf(
      [group('z', [b0]), group('y', [g]), group('l', [b1]), group('r', [b2])],
      { accidentals: [first, redundant] },
    );
    const candidate = documentOf(
      [group('z', [b0]), group('y', [g]), group('l', [b1, b2])],
      { accidentals: [first, redundant] },
    );
    const result = finalize(before, candidate, 'canonical');
    expect(result.rejection).toBeNull();
    const [kept, moved] = result.document.accidentals;
    expect(kept).toBe(first);
    expect(moved.ownerNoteId).toBe('b1');
    expect(entityShape(moved)).toEqual(entityShape(redundant));
    expect(alterations(result.document)).toEqual(alterations(before));
    // The same candidate under fixed ownership is a prohibited transfer.
    expect(finalize(before, candidate, 'fixed').rejection).toBe(
      'accidental-ownership-transfer',
    );
  });

  it('A3: merge [B] natural + [B] flat would flatten the first B', () => {
    const [b1, b2] = [note('b1', B), note('b2', B)];
    const accidentals = [sign('s', 'flat', 'b2')];
    const before = documentOf([group('l', [b1]), group('r', [b2])], {
      accidentals,
    });
    const candidate = documentOf([group('l', [b1, b2])], { accidentals });
    const result = finalize(before, candidate, 'canonical');
    expect(result).toEqual({ document: before, rejection: 'accidental-pitch' });
    expect(result.document).toBe(before);
  });

  it('A5: two signs on one register collide; fixed ownership reports the transfer first', () => {
    const [b1, b2] = [note('b1', B), note('b2', B)];
    const accidentals = [sign('s1', 'flat', 'b1'), sign('s2', 'natural', 'b2')];
    const before = documentOf([group('l', [b1]), group('r', [b2])], {
      accidentals,
    });
    const candidate = documentOf([group('l', [b1, b2])], { accidentals });
    expect(finalize(before, candidate, 'canonical').rejection).toBe(
      'accidental-ownership-conflict',
    );
    expect(finalize(before, candidate, 'fixed').rejection).toBe(
      'accidental-ownership-transfer',
    );
  });

  it('A6: merge would put an explicit anchor inside its owner neume', () => {
    const [g, b] = [note('g', G), note('b', B)];
    const accidentals = [sign('s', 'flat', 'b', 'g')];
    const before = documentOf([group('l', [g]), group('r', [b])], {
      accidentals,
    });
    const candidate = documentOf([group('l', [g, b])], { accidentals });
    expect(finalize(before, candidate, 'canonical').rejection).toBe(
      'accidental-placement',
    );
  });

  it('A7: an inserted B between anchor and owner invalidates the placement', () => {
    const [g, c, b, x] = [
      note('g', G),
      note('c', C),
      note('b', B),
      note('x', B),
    ];
    const accidentals = [sign('s', 'flat', 'b', 'g')];
    const before = documentOf([group('l', [g, c]), group('r', [b])], {
      accidentals,
    });
    const candidate = documentOf([group('l', [g, c, x]), group('r', [b])], {
      accidentals,
    });
    expect(finalize(before, candidate, 'fixed').rejection).toBe(
      'accidental-placement',
    );
  });

  it('A8: an inserted B may not become the canonical owner (D2)', () => {
    const [a, b, x] = [note('a', A), note('b', B), note('x', B)];
    const accidentals = [sign('s', 'flat', 'b')];
    const before = documentOf([group('l', [a, b])], { accidentals });
    const candidate = documentOf([group('l', [x, a, b])], { accidentals });
    expect(finalize(before, candidate, 'fixed').rejection).toBe(
      'accidental-ownership-transfer',
    );
  });

  it('A11: a B appended after its owner is governed by the sign', () => {
    const [b, c, x] = [note('b', B), note('c', C), note('x', B)];
    const accidentals = [sign('s', 'flat', 'b')];
    const before = documentOf([group('l', [b, c])], { accidentals });
    const candidate = documentOf([group('l', [b, c, x])], { accidentals });
    const result = finalize(before, candidate, 'fixed');
    expect(result.rejection).toBeNull();
    expect(alterations(result.document)).toEqual({ b: -1, c: 0, x: -1 });
  });

  it('A12: a new B inherits an earlier flat; no sign changes', () => {
    const [p, c, x] = [note('p', B), note('c', C), note('x', B)];
    const accidentals = [sign('s', 'flat', 'p')];
    const before = documentOf([group('pn', [p]), group('tn', [c])], {
      accidentals,
    });
    const candidate = documentOf([group('pn', [p]), group('tn', [c, x])], {
      accidentals,
    });
    const result = finalize(before, candidate, 'fixed');
    expect(result.rejection).toBeNull();
    expect(result.document.accidentals).toBe(accidentals);
    expect(alterations(result.document).x).toBe(-1);
  });
});

describe('finalizeStructuralEdit: guards', () => {
  it('rejects a missing existing pitch result', () => {
    const [a, c] = [note('a', A), note('c', C)];
    const before = documentOf([group('l', [a, c])]);
    const candidate = documentOf([group('l', [a])]);
    expect(finalize(before, candidate, 'fixed').rejection).toBe(
      'accidental-pitch',
    );
  });

  it('rejects an unresolvable candidate as accidental-pitch', () => {
    const f1 = { type: 'f', staffLine: 1 } as const;
    const a = note('a', A);
    const before = documentOf([group('l', [a])], { clef: f1 });
    const candidate = documentOf(
      [group('l', [a, note('x', Number.MAX_SAFE_INTEGER)])],
      { clef: f1 },
    );
    expect(finalize(before, candidate, 'fixed').rejection).toBe(
      'accidental-pitch',
    );
  });

  it('reports a lost owner before a transfer on an earlier sign', () => {
    const [a, b1, b2, x] = [
      note('a', A),
      note('b1', B),
      note('b2', C),
      note('x', B),
    ];
    const accidentals = [sign('s1', 'flat', 'b1'), sign('s2', 'flat', 'gone')];
    const before = documentOf([group('l', [a, b1]), group('r', [b2])], {
      accidentals: [accidentals[0]],
    });
    const candidate = documentOf([group('l', [x, a, b1]), group('r', [b2])], {
      accidentals,
    });
    expect(finalize(before, candidate, 'fixed').rejection).toBe(
      'invalid-document',
    );
  });

  it('reports a lost owner as an invalid input', () => {
    const [a, b] = [note('a', A), note('b', B)];
    const accidentals = [sign('s', 'flat', 'b')];
    const before = documentOf([group('l', [a, b])], { accidentals });
    const candidate = documentOf([group('l', [a])], { accidentals });
    expect(finalize(before, candidate, 'fixed').rejection).toBe(
      'invalid-document',
    );
  });
});

describe('isFreshId', () => {
  it('rejects blank, non-string and every kind of existing ID', () => {
    const document = documentOf([group('n', [note('x', A)])], {
      accidentals: [],
      syllables: [
        {
          id: 'syl',
          text: 'a',
          startsAtNeumeId: 'n',
          boundaryBefore: 'word',
        },
      ],
      divisions: [{ id: 'div', kind: 'minor', beforeNeumeId: null }],
      clefChanges: [
        {
          id: 'clf',
          clef: { type: 'f', staffLine: 3 },
          beforeNeumeId: null,
          beforeDivisionId: null,
        },
      ],
    });
    const withSign: ChantDocument = {
      ...document,
      neumes: [group('n', [note('x', B)])],
      accidentals: [sign('acc', 'flat', 'x')],
    };
    for (const id of ['', '  ', 'n', 'x', 'syl', 'div', 'clf'])
      expect(isFreshId(document, id), id).toBe(false);
    expect(isFreshId(withSign, 'acc')).toBe(false);
    // An ID from outside the type system (for example a decoded payload).
    expect(isFreshId(document, 42 as unknown as string)).toBe(false);
    expect(isFreshId(document, 'fresh')).toBe(true);
  });
});
