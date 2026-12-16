import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantNote,
  type PodatusNeume,
  type StaffPosition,
} from '../domain/chant-document';
import { insertEditorNeume } from '../interaction/insert-editor-neume';
import { insertNeume } from './insert-neume';
import {
  allKinds,
  deepFreeze,
  documentOf,
  uncheckedNeume,
} from './structural-neume-test-support';
import { updateNeumeLiquescence } from './update-neume-liquescence';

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

const outOfRange = [
  { name: 'no notes', notes: [] },
  {
    name: 'six notes',
    notes: [0, 1, 2, 3, 4, 5].map((p) => note(`n${p}`, p)),
  },
];

describe('insertNeume (CN-3a.3)', () => {
  it.each(outOfRange)(
    'rejects an intended figure with $name without throwing',
    ({ notes }) => {
      const document = deepFreeze(documentOf([]));
      expect(
        insertNeume(document, uncheckedNeume('g', 'scandicus', notes), 0),
      ).toBe(document);
    },
  );

  it('rejects every sparse candidate without throwing (was 10 exceptions; reported)', () => {
    // Outside the valid domain (issue #163 concerns `isValidNeume`, which is
    // unchanged). Before CN-3a.3, `isValidNeume` threw on 10 of these 798
    // candidates and rejected the rest; `figureAs` rejects them all.
    const document = deepFreeze(documentOf([]));
    let rejected = 0;
    for (const kind of allKinds)
      for (let length = 1; length <= 5; length++)
        for (let mask = 0; mask < 2 ** length - 1; mask++) {
          const notes = new Array<ChantNote>(length);
          for (let index = 0; index < length; index++)
            if (mask & (1 << index)) notes[index] = note(`n${index}`, index);
          if (
            insertNeume(document, uncheckedNeume('g', kind, notes), 0) ===
            document
          )
            rejected++;
        }
    expect(rejected).toBe(798);
  });
});

describe('updateNeumeLiquescence (CN-3a.3)', () => {
  const pes: PodatusNeume = {
    id: 'pes',
    kind: 'podatus',
    notes: [note('a', 1, { mora: 1 }), note('b', 3)],
  };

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

  it('keeps the stored kind as the intent: a figure whose notes form another is rejected', () => {
    // Never in a valid document (CN-1a); rejected before and after.
    const descending = deepFreeze(
      documentOf([
        uncheckedNeume('pes', 'podatus', [note('a', 3), note('b', 1)]),
      ]),
    );
    expect(updateNeumeLiquescence(descending, 'pes', 'diminutive')).toBe(
      descending,
    );
  });

  it.each(outOfRange)(
    'rejects a figure with $name without throwing',
    ({ notes }) => {
      const document = deepFreeze(
        documentOf([uncheckedNeume('pes', 'podatus', notes)]),
      );
      expect(updateNeumeLiquescence(document, 'pes', 'diminutive')).toBe(
        document,
      );
    },
  );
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
