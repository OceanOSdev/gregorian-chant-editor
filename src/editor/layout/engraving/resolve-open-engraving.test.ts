/**
 * CN-5B-1: the open resolution procedure of CN-5A.3 design section 2.3, with
 * G11a, G12 and G13 withheld. Every resolution goes through `resolveChecked`,
 * which asserts the gate's invariants on it.
 */
import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type NoteAppearance,
} from '../../domain/chant-document';
import {
  bundledExamples,
  loadBundledExample,
} from '../../examples/bundled-examples';
import {
  between,
  expectedJunction,
  plain,
  request,
  resolveChecked,
  seeded,
  shapeOf,
} from './open-engraving-test-support';
import {
  OpenEngravingRequestError,
  resolveOpenEngraving,
  selectGeneralJunction,
  type OpenEngravingRejection,
  type PartName,
  type PartRelation,
  type ProcedureRow,
} from './resolve-open-engraving';
import { resolveGroupEngraving } from './resolve-group-engraving';

const shape = (pitches: readonly number[]) =>
  shapeOf(resolveChecked(request(pitches)).construction);

const rows = (pitches: readonly number[]) =>
  resolveChecked(request(pitches)).provenance.map(
    ({ rule, row, ascent }) =>
      `${row}:${rule}${ascent === undefined ? '' : `/${ascent}`}`,
  );

describe('open resolution: each row at its boundaries', () => {
  it('row 1 (G1): a repeated pitch, or the end, after no step', () => {
    expect(shape([2, 2, 2, 2])).toBe(
      'punctum[0+1] punctum[1+1]<unison-gap> punctum[2+1]<unison-gap> punctum[3+1]<unison-gap>',
    );
    expect(rows([2, 2, 2, 2])).toEqual(['1:G1', '1:G1', '1:G1', '1:G1']);
  });

  it('row 2 (G3): two or more descending steps, with no diamond limit', () => {
    expect(shape([5, 4, 3, 3])).toBe(
      'climacus[0+3] punctum[3+1]<after-diamonds>',
    );
    expect(rows([5, 4, 3, 3])).toEqual(['2:G3', '1:G1']);
    expect(shape([6, 5, 4, 3, 2, 1])).toBe('climacus[0+6]');
    expect(shape([12, 11, 10, 9, 8, 7, 6, 5, 4, 3])).toBe('climacus[0+10]');
  });

  it('row 3 (G4): one descending step, then a repeated pitch or the end', () => {
    expect(shape([4, 3, 3, 3])).toBe(
      'clivis[0+2] punctum[2+1]<unison-gap> punctum[3+1]<unison-gap>',
    );
    expect(rows([4, 3, 3, 3])).toEqual(['3:G4', '1:G1', '1:G1']);
    // At the end of the group.
    expect(shape([2, 2, 4, 4, 3])).toBe(
      'punctum[0+1] podatus[1+2]<unison-gap> clivis[3+2]<unison-gap>',
    );
    expect(shape([3, 3, 3, 3, 2])).toBe(
      'punctum[0+1] punctum[1+1]<unison-gap> punctum[2+1]<unison-gap> clivis[3+2]<unison-gap>',
    );
  });

  it('row 4a (G5): down, up, and no descent after', () => {
    expect(shape([4, 3, 4, 4])).toBe('porrectus[0+3] punctum[3+1]<unison-gap>');
    expect(rows([4, 3, 4, 4])).toEqual(['4a:G5', '1:G1']);
    expect(shape([4, 3, 4, 5])).toBe(
      'porrectus[0+3] punctum[3+1]<adjacent-column>',
    );
  });

  it('row 4c: two or more down after the third note, G11a withheld', () => {
    // The G11a condition holds (the third note is the first's pitch); the
    // withheld rule would give Porrectus and diamonds.
    expect(shape([4, 3, 4, 3, 2])).toBe(
      'clivis[0+2] climacus[2+3]<adjacent-column>',
    );
    expect(rows([4, 3, 4, 3, 2])).toEqual(['4c:G4', '2:G3']);
    // G11b: the third note at another pitch.
    expect(shape([4, 2, 3, 2, 1])).toBe(
      'clivis[0+2] climacus[2+3]<adjacent-column>',
    );
    expect(shape([4, 2, 5, 4, 3, 2])).toBe(
      'clivis[0+2] climacus[2+4]<adjacent-column>',
    );
  });

  it('row 4e: one down after the third note, G13 withheld', () => {
    // The G13 condition holds (the fifth note is higher than the fourth).
    expect(shape([4, 3, 5, 4, 5])).toBe(
      'clivis[0+2] clivis[2+2]<adjacent-column> punctum[4+1]<adjacent-column>',
    );
    expect(rows([4, 3, 5, 4, 5])).toEqual(['4e:F-4e', '4e:F-4e', '1:G1']);
    expect(shape([4, 3, 5, 4, 4])).toBe(
      'clivis[0+2] clivis[2+2]<adjacent-column> punctum[4+1]<unison-gap>',
    );
    expect(shape([4, 3, 4, 3, 3])).toBe(
      'clivis[0+2] clivis[2+2]<adjacent-column> punctum[4+1]<unison-gap>',
    );
  });

  it('row 5 (G6): an ascent and the ascent pattern for each length', () => {
    expect(shape([1, 2, 2])).toBe('podatus[0+2] punctum[2+1]<unison-gap>');
    expect(rows([1, 2, 2])).toEqual(['5:G6a', '1:G1']);
    expect(shape([1, 2, 3, 3])).toBe(
      'punctum[0+1] podatus[1+2]<adjacent-column> punctum[3+1]<unison-gap>',
    );
    expect(rows([1, 2, 3, 3])).toEqual(['5:G6b', '5:G6b', '1:G1']);
    expect(shape([1, 2, 3, 4, 4])).toBe(
      'podatus[0+2] podatus[2+2]<adjacent-column> punctum[4+1]<unison-gap>',
    );
    expect(shape([1, 2, 3, 4, 5, 5])).toBe(
      'podatus[0+2] punctum[2+1]<adjacent-column> podatus[3+2]<adjacent-column> punctum[5+1]<unison-gap>',
    );
    expect(rows([1, 2, 3, 4, 5, 5]).slice(0, 3)).toEqual([
      '5:G6c',
      '5:G6c',
      '5:G6c',
    ]);
    expect(shape([1, 2, 3, 4, 5, 6])).toBe(
      'podatus[0+2] podatus[2+2]<adjacent-column> podatus[4+2]<adjacent-column>',
    );
    expect(shape([1, 2, 3, 4, 5, 6, 7])).toBe(
      'podatus[0+2] podatus[2+2]<adjacent-column> punctum[4+1]<adjacent-column> podatus[5+2]<adjacent-column>',
    );
    expect(rows([1, 2, 3, 4, 5, 6, 7])[0]).toBe('5:G6d');
    expect(shape([1, 2, 3, 4, 5, 6, 7, 8, 9])).toBe(
      'podatus[0+2] podatus[2+2]<adjacent-column> podatus[4+2]<adjacent-column> punctum[6+1]<adjacent-column> podatus[7+2]<adjacent-column>',
    );
  });

  it('row 6 (G8): up, down, up again defers to row 4', () => {
    expect(shape([1, 3, 2, 3, 3])).toBe(
      'punctum[0+1] porrectus[1+3]<rising-porrectus> punctum[4+1]<unison-gap>',
    );
    expect(rows([1, 3, 2, 3, 3])).toEqual(['6:G8', '4a:G5', '1:G1']);
    // A descent after the Porrectus: the rest goes by row 4e.
    expect(shape([1, 3, 2, 3, 2])).toBe(
      'punctum[0+1] clivis[1+2]<adjacent-column> clivis[3+2]<adjacent-column>',
    );
    expect(rows([1, 3, 2, 3, 2])).toEqual(['6:G8', '4e:F-4e', '4e:F-4e']);
  });

  it('row 7 (G7): up, down, not turning up again', () => {
    expect(shape([1, 2, 1, 1])).toBe('torculus[0+3] punctum[3+1]<unison-gap>');
    expect(rows([1, 2, 1, 1])).toEqual(['7:G7', '1:G1']);
    expect(shape([1, 1, 2, 1])).toBe('punctum[0+1] torculus[1+3]<unison-gap>');
  });

  it('row 9: an ascent of two or more and one down, G12 withheld', () => {
    expect(shape([1, 2, 3, 2, 2])).toBe(
      'podatus[0+2] clivis[2+2]<adjacent-column> punctum[4+1]<unison-gap>',
    );
    expect(rows([1, 2, 3, 2, 2])).toEqual(['9:F-9/G6a', '9:F-9', '1:G1']);
    // The G12 condition (four ascending, one down): the plain fallback.
    expect(shape([1, 2, 3, 4, 3])).toBe(
      'punctum[0+1] podatus[1+2]<adjacent-column> clivis[3+2]<adjacent-column>',
    );
    expect(rows([1, 2, 3, 4, 3])).toEqual(['9:F-9/G6b', '9:F-9/G6b', '9:F-9']);
    expect(shape([1, 2, 3, 4, 5, 4])).toBe(
      'podatus[0+2] podatus[2+2]<adjacent-column> clivis[4+2]<adjacent-column>',
    );
    expect(shape([1, 2, 3, 4, 5, 6, 5])).toBe(
      'podatus[0+2] punctum[2+1]<adjacent-column> podatus[3+2]<adjacent-column> clivis[5+2]<adjacent-column>',
    );
    expect(rows([1, 2, 3, 4, 5, 6, 5])[0]).toBe('9:F-9/G6c');
  });

  it('row 10 (G9): an odd ascent that falls two or more', () => {
    expect(shape([1, 3, 2, 1, 1])).toBe(
      'podatus[0+2] diamond-tail[2+2]<diamond-tail> punctum[4+1]<after-diamonds>',
    );
    expect(rows([1, 3, 2, 1, 1])).toEqual(['10:G9', '10:G9', '1:G1']);
    expect(shape([1, 2, 3, 4, 3, 2])).toBe(
      'podatus[0+2] podatus[2+2]<adjacent-column> diamond-tail[4+2]<diamond-tail>',
    );
  });

  it('row 11 (G10): an even ascent that falls two or more', () => {
    expect(shape([1, 2, 3, 2, 1])).toBe(
      'podatus[0+2] climacus[2+3]<adjacent-column>',
    );
    expect(rows([1, 2, 3, 2, 1])).toEqual(['11:G10', '11:G10']);
    expect(shape([1, 2, 3, 4, 5, 4, 3, 2])).toBe(
      'podatus[0+2] podatus[2+2]<adjacent-column> climacus[4+4]<adjacent-column>',
    );
  });
});

/**
 * The procedure's state at a cursor, with run lengths capped where the rows
 * stop distinguishing them: `u` classes 0, 1, 2, 3, even ≥ 4 and odd ≥ 5;
 * `d` and `t` classes 0, 1 and ≥ 2. `after` is the step that ends the
 * descent from the apex (`end`, a repeated pitch, or up); `third` and `fifth`
 * are the row-4 lookahead: whether the third note has the first's pitch,
 * and the step after the `t` descents.
 */
interface CursorState {
  readonly u: number;
  readonly d: number;
  readonly after: 'end' | 'same' | 'up';
  readonly t: number;
  readonly thirdIsFirst: boolean;
  readonly fifth: 'end' | 'same' | 'up';
}

type Flags = { readonly g11a: boolean; readonly g12: boolean; g13: boolean };

type DesignRow = ProcedureRow | '4b' | '4d' | '8';

/** Each row's condition, written separately as the design states it. */
function matchingRows(s: CursorState, f: Flags): DesignRow[] {
  const { u, d } = s;
  const up = s.after === 'up';
  const g11a = s.t >= 2 && s.thirdIsFirst && f.g11a;
  const g13 = s.t === 1 && s.fifth === 'up' && f.g13;
  const conditions: [DesignRow, boolean][] = [
    ['1', u === 0 && d === 0],
    ['2', u === 0 && d >= 2],
    ['3', u === 0 && d === 1 && !up],
    ['4a', u === 0 && d === 1 && up && s.t === 0],
    ['4b', u === 0 && d === 1 && up && g11a],
    ['4c', u === 0 && d === 1 && up && s.t >= 2 && !g11a],
    ['4d', u === 0 && d === 1 && up && g13],
    ['4e', u === 0 && d === 1 && up && s.t === 1 && !g13],
    ['5', u >= 1 && d === 0],
    ['6', u === 1 && d === 1 && up],
    ['7', u === 1 && d === 1 && !up],
    ['8', u === 3 && d === 1 && f.g12],
    ['9', u >= 2 && d === 1 && !(u === 3 && f.g12)],
    ['10', u >= 1 && d >= 2 && u % 2 === 1],
    ['11', u >= 1 && d >= 2 && u % 2 === 0],
  ];
  return conditions.filter(([, holds]) => holds).map(([row]) => row);
}

function* cursorStates(): Generator<CursorState> {
  for (let u = 0; u <= 6; u++)
    for (let d = 0; d <= 3; d++)
      for (const after of ['end', 'same', 'up'] as const) {
        // With no descent the run ends by the end or a repeated pitch: an
        // ascending step would lengthen the ascent.
        if (d === 0 && after === 'up') continue;
        const lookahead = u === 0 && d === 1 && after === 'up';
        for (let t = 0; t <= (lookahead ? 3 : 0); t++)
          for (const thirdIsFirst of lookahead ? [false, true] : [false])
            for (const fifth of lookahead
              ? (['end', 'same', 'up'] as const)
              : (['end'] as const))
              yield { u, d, after, t, thirdIsFirst, fifth };
      }
}

/** Pitches realizing a state at index 3, after three repeated notes. */
function realize(s: CursorState): number[] {
  const pitches = [0];
  const step = (by: number) => pitches.push((pitches.at(-1) ?? 0) + by);
  for (let i = 0; i < s.u; i++) step(1);
  for (let i = 0; i < s.d; i++) step(-1);
  if (s.after === 'same') step(0);
  if (s.after === 'up') {
    step(s.u === 0 && s.d === 1 && !s.thirdIsFirst ? 2 : 1);
    for (let i = 0; i < s.t; i++) step(-1);
    if (s.fifth === 'same') step(0);
    if (s.fifth === 'up') step(1);
  }
  // Three repeated notes resolve by row 1 and make the group unnamed.
  return [0, 0, 0, ...pitches];
}

describe('open resolution: totality by case analysis', () => {
  const states = [...cursorStates()];
  const flagSets: Flags[] = [false, true].flatMap((g11a) =>
    [false, true].flatMap((g12) =>
      [false, true].map((g13) => ({ g11a, g12, g13 })),
    ),
  );

  it('enumerates every class the rows distinguish', () => {
    const classes = (pick: (s: CursorState) => string) =>
      new Set(states.map(pick)).size;
    const u = (n: number) =>
      n <= 3 ? `${n}` : n % 2 === 0 ? 'even≥4' : 'odd≥5';
    const d = (n: number) => (n >= 2 ? '≥2' : `${n}`);
    expect(classes((s) => u(s.u))).toBe(6);
    expect(classes((s) => d(s.d))).toBe(3);
    expect(classes((s) => d(s.t))).toBe(3);
    expect(states.length).toBe(STATE_COUNT);
  });

  it('applies exactly one row in every state, with and without the withheld rules', () => {
    for (const flags of flagSets)
      for (const s of states)
        expect(matchingRows(s, flags), JSON.stringify([s, flags])).toHaveLength(
          1,
        );
  });

  it('resolves each state by the one row the case analysis gives', () => {
    const withheld = { g11a: false, g12: false, g13: false };
    const seen = new Set<string>();
    for (const s of states) {
      const [row] = matchingRows(s, withheld);
      const { construction, provenance } = resolveChecked(request(realize(s)));
      const index = construction.parts.findIndex(
        (part) => part.notes.start === 3,
      );
      expect(provenance[index]?.row, JSON.stringify(s)).toBe(row);
      seen.add(`${row}`);
    }
    expect([...seen].sort()).toEqual(
      ['1', '2', '3', '4a', '4c', '4e', '5', '6', '7', '9', '10', '11'].sort(),
    );
  });

  it('sends the withheld rules’ notes to rows 4c, 4e and 9', () => {
    const inForce = { g11a: true, g12: true, g13: true };
    const withheld = { g11a: false, g12: false, g13: false };
    const instead: Record<string, DesignRow> = {
      '4b': '4c',
      '4d': '4e',
      8: '9',
    };
    let count = 0;
    for (const s of states) {
      const [provisional] = matchingRows(s, inForce);
      if (!provisional || !(provisional in instead)) continue;
      count++;
      expect(matchingRows(s, withheld)).toEqual([instead[provisional]]);
    }
    expect(count).toBeGreaterThan(0);
  });
});

/** All step sequences of these lengths, from each start. */
function* sequences(
  lengths: readonly number[],
  steps: readonly number[],
  starts: readonly number[],
): Generator<number[]> {
  function* tails(length: number): Generator<number[]> {
    if (length === 0) {
      yield [];
      return;
    }
    for (const tail of tails(length - 1))
      for (const step of steps) yield [step, ...tail];
  }
  for (const length of lengths)
    for (const start of starts)
      for (const tail of tails(length - 1)) {
        const pitches = [start];
        for (const step of tail) pitches.push((pitches.at(-1) ?? 0) + step);
        yield pitches;
      }
}

describe('open resolution: bounded enumerations', () => {
  const short = [-2, -1, 0, 1, 2];

  it.each([[[1, 2, 3, 4, 5]], [[6]], [[7]]])(
    'resolves every sequence of %j notes with steps −2 to +2',
    (lengths) => {
      let count = 0;
      for (const pitches of sequences(lengths, short, [0])) {
        resolveChecked(request(pitches));
        count++;
      }
      expect(count).toBe(
        lengths.reduce((sum, length) => sum + 5 ** (length - 1), 0),
      );
    },
  );

  it('totals 19,531 groups, and pins the junction combinations of the unnamed ones', () => {
    const combinations = new Map<string, number>();
    let groups = 0;
    let unnamed = 0;
    for (const pitches of sequences([1, 2, 3, 4, 5, 6, 7], short, [0])) {
      groups++;
      const { parts, profile } = resolveGroupEngraving(request(pitches));
      if (profile !== 'unnamed-group') continue;
      unnamed++;
      parts.forEach((part, index) => {
        const previous = parts[index - 1];
        if (!previous) return;
        const last = pitches[previous.notes.start + previous.notes.count - 1];
        const first = pitches[part.notes.start];
        if (last === undefined || first === undefined) throw new Error();
        const name = (p: typeof part) =>
          p.type === 'element' ? p.element : p.construction;
        const key = [
          name(previous),
          name(part),
          first > last ? 'above' : first < last ? 'below' : 'on',
          part.junction,
        ].join(' ');
        combinations.set(key, (combinations.get(key) ?? 0) + 1);
      });
    }
    expect(groups).toBe(19_531);
    expect(unnamed).toBe(UNNAMED_SHORT_GROUPS);
    expect(Object.fromEntries([...combinations].sort())).toEqual(
      JUNCTION_COMBINATIONS,
    );
  });

  it('resolves wide intervals (thirds, fifths, octaves) from on and off the staff', () => {
    const wide = [-7, -4, -2, 0, 2, 4, 7];
    let count = 0;
    for (const pitches of sequences([1, 2, 3, 4, 5], wide, [-12, 0, 3, 14])) {
      resolveChecked(request(pitches));
      count++;
    }
    expect(count).toBe(4 * 2801);
  });
});

describe('open resolution: generated long groups', () => {
  const lengths = [6, 7, 8, 9, 10, 11, 12, 13, 16, 31, 32, 33, 64, 127, 255];

  /** Episemata on arbitrary notes and a mora on the final note. */
  function marked(count: number, seed: number): NoteAppearance[] {
    const next = seeded(seed);
    return Array.from({ length: count }, (_, index) => ({
      ...(next() < 0.3 ? { episema: true as const } : {}),
      ...(next() < 0.2 ? { verticalEpisema: true as const } : {}),
      ...(index === count - 1 ? { mora: 1 as const } : {}),
    }));
  }

  function check(pitches: readonly number[], seed: number, key: string) {
    const bare = resolveChecked(request(pitches), key);
    const decorated = resolveChecked(
      request(pitches, marked(pitches.length, seed)),
      `${key} marked`,
    );
    expect(decorated, key).toEqual(bare);
    return bare;
  }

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

  it.each(Object.keys(generators))('%s', (name) => {
    const generate = generators[name];
    if (!generate) throw new Error(name);
    for (const length of lengths)
      check(generate(length), length, `${name} ${length}`);
  });

  it('corpus melodies end to end: every bundled example as one group', () => {
    expect(bundledExamples.length).toBeGreaterThan(0);
    for (const [index, { id }] of bundledExamples.entries()) {
      const melody = loadBundledExample(id).neumes.flatMap((group) =>
        group.notes.map((note) => note.staffPosition),
      );
      check(melody, index, `${id} whole`);
      for (const length of lengths)
        for (const offset of [0, Math.floor(melody.length / 3)])
          if (offset + length <= melody.length)
            check(
              melody.slice(offset, offset + length),
              index * 1000 + length,
              `${id} ${offset}+${length}`,
            );
    }
  });

  it('seeded random walks with steps up to an octave', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const next = seeded(seed);
      for (const length of lengths) {
        const pitches = [between(next, -10, 16)];
        while (pitches.length < length)
          pitches.push((pitches.at(-1) ?? 0) + between(next, -7, 7));
        check(pitches, seed * 1000 + length, `walk ${seed}/${length}`);
      }
    }
  });

  it('a group of 1,000 notes, with no hidden bound', () => {
    const next = seeded(1000);
    const pitches = [0];
    while (pitches.length < 1000)
      pitches.push((pitches.at(-1) ?? 0) + between(next, -4, 4));
    check(pitches, 1000, 'walk 1000');
    const ascent = check(generators.ascent?.(1000) ?? [], 1, 'ascent 1000');
    expect(ascent.construction.parts).toHaveLength(500);
    const descent = check(generators.descent?.(1000) ?? [], 2, 'descent 1000');
    expect(shapeOf(descent.construction)).toBe('climacus[0+1000]');
  });
});

describe('open resolution: input contract', () => {
  const reject = (
    build: () => unknown,
    reason: OpenEngravingRejection,
  ): void => {
    try {
      build();
    } catch (error) {
      expect(error).toBeInstanceOf(OpenEngravingRequestError);
      expect(error).toMatchObject({ reason });
      return;
    }
    expect.unreachable(`expected ${reason}`);
  };
  const positions = (pitches: readonly number[]) => pitches.map(staffPosition);

  it('rejects a request outside the contract with a defined error', () => {
    for (const resolve of [resolveOpenEngraving, resolveGroupEngraving]) {
      reject(() => resolve({ positions: [], appearance: [] }), 'no-notes');
      reject(
        () =>
          resolve({ positions: positions([1, 1, 1]), appearance: plain(2) }),
        'length-mismatch',
      );
      // A hole in either array.
      const sparse = positions([1, 1, 1, 1]);
      delete sparse[2];
      reject(
        () => resolve({ positions: sparse, appearance: plain(4) }),
        'missing-note',
      );
      const holed = plain(4);
      delete holed[1];
      reject(
        () =>
          resolve({ positions: positions([1, 1, 1, 1]), appearance: holed }),
        'missing-note',
      );
      for (const form of ['virga', 'inclinatum', 'quilisma'] as const)
        reject(
          () =>
            resolve({
              positions: positions([1, 2, 3, 2, 2]),
              appearance: [{}, { form }, {}, {}, {}],
            }),
          'authored-form',
        );
    }
  });

  it('leaves named figures to G0', () => {
    for (const pitches of [[1], [1, 2], [2, 1], [1, 1], [1, 2, 3, 4, 5]])
      reject(
        () =>
          resolveOpenEngraving({
            positions: positions(pitches),
            appearance: plain(pitches.length),
          }),
        'named-figure',
      );
  });

  it('rejects liquescence on an unnamed group, and on a figure that cannot carry it', () => {
    for (const liquescence of [
      'diminutive',
      'augmentative-descending',
    ] as const) {
      reject(
        () => resolveGroupEngraving({ ...request([1, 2, 2]), liquescence }),
        'liquescent',
      );
      reject(
        () => resolveGroupEngraving({ ...request([1, 2, 1]), liquescence }),
        'liquescent',
      );
    }
  });

  it('reads no ID, no episema and no mora', () => {
    const pitches = [1, 2, 3, 4, 3, 3, 5, 4, 2];
    const bare = resolveChecked(request(pitches));
    const withIds = pitches.map((p, i) => ({
      id: `note-${i}`,
      staffPosition: staffPosition(p),
      episema: true as const,
      verticalEpisema: true as const,
      mora: 1 as const,
    }));
    expect(resolveChecked(request(pitches, withIds))).toEqual(bare);
  });

  it('compares positions without subtracting them', () => {
    const big = Number.MAX_SAFE_INTEGER;
    expect(shape([big + 2, big + 4, big + 2, big + 2])).toBe(
      shape([0, 2, 0, 0]),
    );
  });
});

describe('general junction selection', () => {
  const names: readonly PartName[] = [
    'punctum',
    'podatus',
    'clivis',
    'porrectus',
    'climacus',
    'diamond-tail',
    'torculus',
  ];
  const relations: readonly PartRelation[] = ['above', 'on', 'below'];

  it('is the selection table over every pair and relation', () => {
    for (const previous of names)
      for (const next of names)
        for (const relation of relations)
          expect(
            selectGeneralJunction(previous, next, relation),
            `${previous} ${next} ${relation}`,
          ).toBe(expectedJunction(previous, next, relation));
  });

  it('reaches the clear gap only for a combination no valid group produces', () => {
    expect(selectGeneralJunction('podatus', 'clivis', 'below')).toBe(
      'clear-gap',
    );
    expect(selectGeneralJunction('clivis', 'diamond-tail', 'below')).toBe(
      'clear-gap',
    );
    // G11a's Porrectus and diamond tail is withheld, so it is not row 1.
    expect(selectGeneralJunction('porrectus', 'diamond-tail', 'below')).toBe(
      'clear-gap',
    );
  });
});

const STATE_COUNT = 100;

const UNNAMED_SHORT_GROUPS = 19_404;

/**
 * Preceding part, next part, relation and junction, with the number of times
 * each occurs in the unnamed groups of 1 to 7 notes (steps −2 to +2). The 74
 * combinations, their junctions and their counts agree with the CN-5A
 * research inventory (docs/research/cn-5a/results/junctions.md, first-release
 * defaults), which is a cross-check, not evidence: none starts below except a
 * diamond tail, and none uses the clear gap.
 */
const JUNCTION_COMBINATIONS: Record<string, number> = {
  'climacus climacus above after-diamonds': 288,
  'climacus climacus on after-diamonds': 144,
  'climacus clivis above after-diamonds': 576,
  'climacus clivis on after-diamonds': 288,
  'climacus podatus above after-diamonds': 704,
  'climacus podatus on after-diamonds': 352,
  'climacus porrectus above after-diamonds': 224,
  'climacus porrectus on after-diamonds': 112,
  'climacus punctum above after-diamonds': 1704,
  'climacus punctum on after-diamonds': 856,
  'climacus torculus above after-diamonds': 160,
  'climacus torculus on after-diamonds': 80,
  'clivis climacus above adjacent-column': 1024,
  'clivis climacus on unison-gap': 400,
  'clivis clivis above adjacent-column': 2152,
  'clivis clivis on unison-gap': 632,
  'clivis podatus above adjacent-column': 320,
  'clivis podatus on unison-gap': 824,
  'clivis porrectus above rising-porrectus': 128,
  'clivis porrectus on unison-gap': 288,
  'clivis punctum above adjacent-column': 832,
  'clivis punctum on unison-gap': 1726,
  'clivis torculus above adjacent-column': 128,
  'clivis torculus on unison-gap': 176,
  'diamond-tail climacus above after-diamonds': 64,
  'diamond-tail climacus on after-diamonds': 32,
  'diamond-tail clivis above after-diamonds': 160,
  'diamond-tail clivis on after-diamonds': 80,
  'diamond-tail podatus above after-diamonds': 160,
  'diamond-tail podatus on after-diamonds': 80,
  'diamond-tail porrectus above after-diamonds': 64,
  'diamond-tail porrectus on after-diamonds': 32,
  'diamond-tail punctum above after-diamonds': 512,
  'diamond-tail punctum on after-diamonds': 256,
  'diamond-tail torculus above after-diamonds': 64,
  'diamond-tail torculus on after-diamonds': 32,
  'podatus climacus above adjacent-column': 736,
  'podatus climacus on unison-gap': 480,
  'podatus clivis above adjacent-column': 2056,
  'podatus clivis on unison-gap': 696,
  'podatus diamond-tail below diamond-tail': 2264,
  'podatus podatus above adjacent-column': 1416,
  'podatus podatus on unison-gap': 952,
  'podatus porrectus on unison-gap': 336,
  'podatus punctum above adjacent-column': 336,
  'podatus punctum on unison-gap': 1974,
  'podatus torculus on unison-gap': 192,
  'porrectus climacus above adjacent-column': 288,
  'porrectus climacus on unison-gap': 144,
  'porrectus clivis above adjacent-column': 384,
  'porrectus clivis on unison-gap': 192,
  'porrectus podatus above adjacent-column': 512,
  'porrectus podatus on unison-gap': 256,
  'porrectus porrectus above rising-porrectus': 224,
  'porrectus porrectus on unison-gap': 112,
  'porrectus punctum above adjacent-column': 1168,
  'porrectus punctum on unison-gap': 584,
  'porrectus torculus above adjacent-column': 160,
  'porrectus torculus on unison-gap': 80,
  'punctum climacus on unison-gap': 1032,
  'punctum clivis above adjacent-column': 672,
  'punctum clivis on unison-gap': 1390,
  'punctum podatus above adjacent-column': 2888,
  'punctum podatus on unison-gap': 1982,
  'punctum porrectus above rising-porrectus': 1384,
  'punctum porrectus on unison-gap': 696,
  'punctum punctum on unison-gap': 3578,
  'punctum torculus on unison-gap': 360,
  'torculus climacus on unison-gap': 112,
  'torculus clivis on unison-gap': 144,
  'torculus podatus on unison-gap': 208,
  'torculus porrectus on unison-gap': 80,
  'torculus punctum on unison-gap': 440,
  'torculus torculus on unison-gap': 48,
};
