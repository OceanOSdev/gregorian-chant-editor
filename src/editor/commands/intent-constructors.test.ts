import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantNote,
  type StaffPosition,
} from '../domain/chant-document';
import { insertEditorNeume } from '../interaction/insert-editor-neume';
import { createNeumeEntryPitches } from '../neume-entry-pitches';
import { insertNeume } from './insert-neume';
import { deepFreeze, documentOf } from './structural-neume-test-support';
import { updateNeumeLiquescence } from './update-neume-liquescence';
import { fixtureNeume, uncheckedGroup } from '../domain/neume-test-support';

// CN-3a.3 named cases for the intent-bearing constructors. The valid-domain
// outcomes are pinned elsewhere and unchanged: entry and liquescence in
// `command-family-pins.test.ts`; mismatched insertion intent and rejected
// entry in `command-supplemental-pins.test.ts`; clearing an appearance to an
// omitted property in `domain/liquescence.test.ts`. These cases cover the
// bounded-tuple guard and the malformed inputs whose outcome changed.

const note = (id: string, position: number, extra?: Partial<ChantNote>) => ({
  id,
  staffPosition: staffPosition(position),
  ...extra,
});

// A kind-less group of six notes is a valid unnamed group since CN-5B-8
// (decision O11), so the empty list alone is out of range.
const outOfRange = [{ name: 'no notes', notes: [] }];

describe('insertNeume (CN-3a.3)', () => {
  // Class X (CN-3d, was class M with a stated Scandicus): a kind-less group
  // over a note list with no figure.
  it.each(outOfRange)(
    'rejects an intended figure with $name without throwing',
    ({ notes }) => {
      const document = deepFreeze(documentOf([]));
      expect(insertNeume(document, uncheckedGroup('g', notes), 0)).toBe(
        document,
      );
    },
  );

  it('rejects every sparse candidate without throwing (was 10 exceptions; reported)', () => {
    // Outside the valid domain (issue #163 concerns `isValidNeume`, which is
    // unchanged). Before CN-3a.3, `isValidNeume` threw on 10 of these 798
    // candidates and rejected the rest; `figureAs` rejects them all. CN-3d
    // (was class M, 798 = 14 stated kinds x 57 sparse masks): a group states
    // no kind, so the candidates are the 57 kind-less sparse groups (class
    // X), one per mask: 1 + 3 + 7 + 15 + 31 for lengths one to five.
    const document = deepFreeze(documentOf([]));
    let rejected = 0;
    for (let length = 1; length <= 5; length++)
      for (let mask = 0; mask < 2 ** length - 1; mask++) {
        const notes = new Array<ChantNote>(length);
        for (let index = 0; index < length; index++)
          if (mask & (1 << index)) notes[index] = note(`n${index}`, index);
        if (insertNeume(document, uncheckedGroup('g', notes), 0) === document)
          rejected++;
      }
    expect(rejected).toBe(57);
  });
});

describe('updateNeumeLiquescence (CN-3a.3)', () => {
  const pes = fixtureNeume('podatus', 'pes', [
    note('a', 1, { mora: 1 }),
    note('b', 3),
  ]);

  it('builds the appearance over the same notes, IDs and marks, and clears it by omission', () => {
    const document = deepFreeze(documentOf([pes]));
    const on = updateNeumeLiquescence(document, 'pes', 'diminutive');
    const figure = on.neumes[0];
    expect(figure).toEqual({ ...pes, liquescence: 'diminutive' });
    expect(figure.notes[0]).toBe(document.neumes[0].notes[0]);
    expect(figure.notes[1]).toBe(document.neumes[0].notes[1]);
    const off = updateNeumeLiquescence(on, 'pes', undefined);
    expect(off.neumes[0]).toEqual(pes);
    expect(Object.hasOwn(off.neumes[0], 'liquescence')).toBe(false);
  });

  // CN-3d retires the class-M test "keeps the stored kind as the intent: a
  // figure whose notes form another is rejected" (a descent stored as
  // Podatus): with no stored kind the descent is a Clivis, so the premise no
  // longer exists. The out-of-range rows below and the liquescence D-rules
  // in `domain/liquescence.test.ts` still cover rejection.

  // Class X (CN-3d, was class M with a stored Podatus): a kind-less group
  // over a note list with no figure.
  it.each(outOfRange)(
    'rejects a figure with $name without throwing',
    ({ notes }) => {
      const document = deepFreeze(documentOf([uncheckedGroup('pes', notes)]));
      expect(updateNeumeLiquescence(document, 'pes', 'diminutive')).toBe(
        document,
      );
    },
  );

  // CN-3d review, point 4 (recorded disposition): a group whose contour is
  // supported but whose appearance its figure cannot carry has no current
  // figure, so the command returns the document unchanged for every value.
  // Through CN-3c the stored kind was the intent, and setting a value
  // replaced the malformed appearance (clearing it on a Clivis, for one).
  // Rejection is the accepted disposition; no repair path is added.
  it.each([
    {
      name: 'a Clivis with an augmentative-descending appearance',
      group: () =>
        uncheckedGroup(
          'g',
          [note('a', 3), note('b', 1)],
          'augmentative-descending',
        ),
    },
    {
      name: 'a Podatus with an unknown appearance',
      group: () =>
        uncheckedGroup('g', [note('a', 1), note('b', 3)], 'bogus' as never),
    },
    {
      name: 'a Podatus with an own liquescence: undefined',
      group: () =>
        Object.assign(uncheckedGroup('g', [note('a', 1), note('b', 3)]), {
          liquescence: undefined,
        }),
    },
  ])('leaves $name unchanged for every value (no repair)', ({ group }) => {
    const document = deepFreeze(documentOf([group()]));
    for (const value of [
      undefined,
      'diminutive',
      'augmentative-descending',
    ] as const)
      expect(updateNeumeLiquescence(document, 'g', value)).toBe(document);
  });
});

describe('insertEditorNeume (CN-3a.3)', () => {
  const ids = { neumeId: 'x', noteIds: ['a', 'b', 'c', 'd', 'e'] as const };
  const boundary = { beforeNeumeId: null, beforeDivisionId: null };
  const cast = (positions: readonly number[]) =>
    positions.map((position) => position as StaffPosition);

  it.each([
    { kind: 'torculus', positions: [1, 2.5, 0] },
    { kind: 'scandicus-4', positions: [0, 1, 2.5, 4] },
    { kind: 'climacus-5', positions: [5, 4, 3.5, 2, 1] },
    { kind: 'pes-subbipunctis', positions: [1, 4, 3.5, 2] },
    { kind: 'torculus-resupinus', positions: [1, 3, 2, 3.5] },
  ] as const)(
    'throws on a non-integer position for $kind, as the staff-position constructor does (reported)',
    ({ kind, positions }) => {
      // Only a cast can produce this. The one- to three-note tools always
      // threw here; before CN-3a.3 the four- and five-note variants inserted
      // the non-integer position instead.
      const document = deepFreeze(documentOf([]));
      expect(() =>
        insertEditorNeume(
          document,
          {
            kind,
            staffPositions: cast(positions),
            insertionIndex: 0,
            boundary,
          } as unknown as Parameters<typeof insertEditorNeume>[1],
          ids,
        ),
      ).toThrow(TypeError);
    },
  );
});

describe('graphical-entry cardinality (PR #171 review, point 2)', () => {
  // Scandicus, Climacus and Pes subpunctis tools share a semantic kind with
  // different sizes, and `figureAs` checks only the kind. A pitch count other
  // than the tool's own (`entryNoteCount`) is rejected. Before CN-3a.3 the
  // fixed one- to three-note tools truncated extra pitches (or threw on too
  // few) and the sized variants inserted whichever size they were given.
  const ids = { neumeId: 'x', noteIds: ['a', 'b', 'c', 'd', 'e'] as const };
  const boundary = { beforeNeumeId: null, beforeDivisionId: null };
  const enter = (kind: string, positions: readonly number[]) => {
    const document = deepFreeze(documentOf([]));
    const result = insertEditorNeume(
      document,
      {
        kind,
        staffPositions: positions.map((p) => staffPosition(p)),
        insertionIndex: 0,
        boundary,
      } as unknown as Parameters<typeof insertEditorNeume>[1],
      ids,
    );
    return { document, result };
  };

  it.each([
    { kind: 'scandicus', positions: [0, 1, 2, 3] },
    { kind: 'scandicus-4', positions: [0, 1, 2] },
    { kind: 'scandicus-4', positions: [0, 1, 2, 3, 4] },
    { kind: 'scandicus-5', positions: [0, 1, 2, 3] },
    { kind: 'climacus', positions: [4, 3, 2, 1] },
    { kind: 'climacus-4', positions: [4, 3, 2] },
    { kind: 'climacus-5', positions: [4, 3, 2, 1] },
    { kind: 'pes-subbipunctis', positions: [1, 4, 3, 2, 1] },
    { kind: 'pes-subtripunctis', positions: [1, 4, 3, 2] },
    { kind: 'punctum', positions: [2, 3] },
    { kind: 'podatus', positions: [1, 3, 5] },
    { kind: 'epiphonus', positions: [1, 3, 5] },
    { kind: 'torculus', positions: [1, 3] },
    { kind: 'tristropha', positions: [2, 2] },
  ])('rejects $kind with $positions.length pitches', ({ kind, positions }) => {
    const { document, result } = enter(kind, positions);
    expect(result).toBe(document);
  });

  it.each([
    { kind: 'scandicus', size: 3 },
    { kind: 'scandicus-4', size: 4 },
    { kind: 'scandicus-5', size: 5 },
    { kind: 'climacus', size: 3 },
    { kind: 'climacus-4', size: 4 },
    { kind: 'climacus-5', size: 5 },
    { kind: 'pes-subbipunctis', size: 4 },
    { kind: 'pes-subtripunctis', size: 5 },
  ] as const)(
    'accepts $kind with its own $size entry pitches',
    ({ kind, size }) => {
      const { staffPositions } = createNeumeEntryPitches(
        kind,
        staffPosition(4),
      );
      const { result } = enter(kind, staffPositions);
      expect(result.neumes).toHaveLength(1);
      expect(result.neumes[0].notes).toHaveLength(size);
      expect(result.neumes[0].notes.map((n) => n.id)).toEqual(
        ids.noteIds.slice(0, size),
      );
    },
  );
});
