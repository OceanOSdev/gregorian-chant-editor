import { beforeAll, describe, expect, it } from 'vitest';
import {
  groupNoteLimit,
  staffPosition,
  type ChantNote,
  type NoteGroup,
} from './chant-document';
import { inSwitchState } from './open-groups-test-support';
import {
  oracleKind,
  sequences,
} from '../commands/structural-neume-test-support';

// CN-5B-4: group validity separated from figure recognition (ADR 0031
// decision 2; CN-5A design, sections 1.2 and 4). Every case runs through the
// disabled and the enabled domain side by side. Oracles are independent of
// `classifyContour`: a contour is named when some kind's `isValidNeume`
// accepts its bare notes (`oracleKind`), and the unnamed rules are restated
// here from the design.

type Domain = typeof import('./neume');
let off: Domain;
let on: Domain;
beforeAll(async () => {
  off = await inSwitchState(false, () => import('./neume'));
  on = await inSwitchState(true, () => import('./neume'));
});

const note = (
  index: number,
  position: number,
  extra?: Partial<ChantNote>,
): ChantNote => ({
  id: `n${index}`,
  staffPosition: staffPosition(position),
  ...extra,
});

/** Mark patterns over n notes: one mark on one note, all episemata, none. */
function* markPatterns(
  positions: readonly number[],
): Generator<readonly ChantNote[]> {
  const plain = positions.map((p, i) => note(i, p));
  yield plain;
  const marks: Partial<ChantNote>[] = [
    { mora: 1 },
    { episema: true },
    { verticalEpisema: true },
    { form: 'quilisma' },
    { form: 'virga' },
  ];
  for (const mark of marks)
    for (let index = 0; index < positions.length; index++)
      yield plain.map((n, i) => (i === index ? { ...n, ...mark } : n));
  yield plain.map((n) => ({ ...n, episema: true, verticalEpisema: true }));
  yield plain.map((n, i) =>
    i === plain.length - 1
      ? { ...n, episema: true, verticalEpisema: true, mora: 1 }
      : { ...n, episema: true, verticalEpisema: true },
  );
}

/** The CN-5A design's unnamed-group appearance rule, restated (section 4). */
function unnamedAllows(group: NoteGroup): boolean {
  if (Object.hasOwn(group, 'liquescence')) return false;
  return group.notes.every(
    (n, i) =>
      !('form' in n) && (!('mora' in n) || i === group.notes.length - 1),
  );
}

const groupOf = (notes: readonly ChantNote[]): NoteGroup => {
  const [first, ...rest] = notes;
  if (!first) throw new Error('empty');
  return { id: 'g', notes: [first, ...rest] };
};

describe('CN-5B-4 group validity in both switch states', () => {
  it('named contours validate identically; unnamed ones follow the design rules only when enabled', () => {
    const failures: string[] = [];
    const counts = { named: 0, unnamedValid: 0, unnamedRejected: 0 };
    for (let length = 1; length <= 6; length++)
      for (const positions of sequences([0, 1, 2], length))
        for (const notes of markPatterns(positions))
          for (const appearance of [
            {},
            { liquescence: 'diminutive' as const },
          ]) {
            const group = { ...groupOf(notes), ...appearance };
            const label = `${positions.join(',')} ${JSON.stringify(notes)} ${JSON.stringify(appearance)}`;
            const disabled = off.validateGroup(group);
            const enabled = on.validateGroup(group);
            const named =
              length <= 5 &&
              oracleKind(positions.map((p, i) => note(i, p))) !== null;
            if (named) {
              counts.named++;
              if (JSON.stringify(enabled) !== JSON.stringify(disabled))
                failures.push(`named differs: ${label}`);
              continue;
            }
            if (disabled.rejection !== 'unsupported-contour')
              failures.push(`disabled accepted unnamed: ${label}`);
            const allowed = unnamedAllows(group);
            if (allowed) counts.unnamedValid++;
            else counts.unnamedRejected++;
            const expected = allowed
              ? { figure: null, rejection: null }
              : { figure: null, rejection: 'authored-notation' };
            if (JSON.stringify(enabled) !== JSON.stringify(expected))
              failures.push(`unnamed ${JSON.stringify(enabled)}: ${label}`);
          }
    expect(failures.slice(0, 10)).toEqual([]);
    expect(failures).toHaveLength(0);
    expect(counts).toEqual({
      named: 1_834,
      unnamedValid: 15_894,
      unnamedRejected: 48_974,
    });
  });

  it('never answers unsupported-contour when enabled; an own undefined liquescence is refused', () => {
    const notes = [note(0, 0), note(1, 0), note(2, 1)];
    expect(on.validateGroup(groupOf(notes)).rejection).toBeNull();
    expect(
      on.validateGroup({ ...groupOf(notes), liquescence: undefined }).rejection,
    ).toBe('authored-notation');
    expect(on.isValidGroup(groupOf(notes))).toBe(true);
    expect(off.isValidGroup(groupOf(notes))).toBe(false);
    expect(on.neumeFigure(groupOf(notes))).toBeNull();
    expect(on.figureAs('torculus', groupOf(notes))).toBeNull();
  });

  it('applies the technical limit before classification, only when enabled', () => {
    const long = (length: number, extra?: Partial<ChantNote>) =>
      groupOf(
        Array.from({ length }, (_, i) =>
          note(i, i % 7, i === 0 ? extra : undefined),
        ),
      );
    expect(groupNoteLimit).toBe(255);
    expect(on.validateGroup(long(255))).toEqual({
      figure: null,
      rejection: null,
    });
    expect(on.validateGroup(long(256)).rejection).toBe('technical-limit');
    // The limit decides first, whatever the marks.
    expect(on.validateGroup(long(256, { form: 'virga' })).rejection).toBe(
      'technical-limit',
    );
    expect(on.validateGroup(long(255, { form: 'virga' })).rejection).toBe(
      'authored-notation',
    );
    // Disabled: exactly the named validity, as before.
    expect(off.validateGroup(long(256)).rejection).toBe('unsupported-contour');
    expect(off.validateGroup(long(6)).rejection).toBe('unsupported-contour');
  });

  it('never accepts or maps an empty group, in either state', () => {
    // Only a cast produces one: `GroupNotes` is non-empty.
    const empty = { id: 'g', notes: [] } as unknown as NoteGroup;
    for (const domain of [off, on]) {
      expect(domain.validateGroup(empty)).toEqual({
        figure: null,
        rejection: 'unsupported-contour',
      });
      expect(domain.isValidGroup(empty)).toBe(false);
      expect(domain.neumeFigure(empty)).toBeNull();
      expect(
        domain.mapGroupNotes(empty, () => {
          throw new Error('mapper called on an empty source');
        }),
      ).toBeNull();
      expect(domain.normalizeNeumeAfterNoteDeletion(empty, 'n0')).toBe(empty);
      expect(domain.allowsNotePatch(empty, 0, { mora: 1 })).toBe(false);
    }
    // An empty group with an otherwise allowed appearance is no different.
    const withLiquescence = {
      ...empty,
      liquescence: undefined,
    } as unknown as NoteGroup;
    expect(on.validateGroup(withLiquescence).rejection).toBe(
      'unsupported-contour',
    );
  });

  it('maps an unnamed group without reclassifying it, and patches it under the same rules', () => {
    const group = groupOf([note(0, 0), note(1, 0), note(2, 1), note(3, 3)]);
    const raised = on.mapGroupNotes(group, (n) => ({
      ...n,
      staffPosition: staffPosition(n.staffPosition + 7),
    }));
    expect(raised?.notes.map((n) => n.staffPosition)).toEqual([7, 7, 8, 10]);
    // Moving the second note to 1 would make 0,1,1,3: still unnamed.
    expect(
      on.mapGroupNotes(group, (n, i) =>
        i === 1 ? { ...n, staffPosition: staffPosition(1) } : n,
      ),
    ).not.toBeNull();
    // 0,0,1 with its second note at -1 would be a Porrectus: refused.
    const three = groupOf([note(0, 0), note(1, 0), note(2, 1)]);
    expect(
      on.mapGroupNotes(three, (n, i) =>
        i === 1 ? { ...n, staffPosition: staffPosition(-1) } : n,
      ),
    ).toBeNull();
    expect(off.mapGroupNotes(three, (n) => n)).toBeNull();
    // Over the limit: null without calling the mapper.
    const over = groupOf(Array.from({ length: 256 }, (_, i) => note(i, i % 5)));
    expect(
      on.mapGroupNotes(over, () => {
        throw new Error('mapper called');
      }),
    ).toBeNull();
    // A sparse group (issue #163) is never admitted, so the mapper never
    // sees a missing slot, in either state.
    const sparse = new Array<ChantNote>(7);
    for (const index of [0, 1, 2, 4, 5, 6])
      sparse[index] = note(index, index % 3);
    const holed = { id: 'g', notes: sparse } as unknown as NoteGroup;
    for (const domain of [off, on]) {
      expect(
        domain.mapGroupNotes(holed, () => {
          throw new Error('mapper called on a sparse source');
        }),
      ).toBeNull();
      expect(domain.normalizeNeumeAfterNoteDeletion(holed, 'n0')).toBe(holed);
      expect(domain.isValidGroup(holed)).toBe(false);
    }
    expect(on.allowsNotePatch(group, 3, { mora: 1 })).toBe(true);
    expect(on.allowsNotePatch(group, 2, { mora: 1 })).toBe(false);
    expect(on.allowsNotePatch(group, 0, { verticalEpisema: true })).toBe(true);
    expect(on.allowsNotePatch(group, 0, { form: 'quilisma' })).toBe(false);
    expect(off.allowsNotePatch(group, 3, { mora: 1 })).toBe(false);
  });

  it('deletes a note of an unnamed group, and from a named group to an unnamed one, only when enabled', () => {
    // A Torculus resupinus with a final mora; deleting its second note
    // leaves 1,1,2 with the mora still final.
    const resupinus = groupOf([
      note(0, 1),
      note(1, 3),
      note(2, 1),
      note(3, 2, { mora: 1 }),
    ]);
    expect(off.normalizeNeumeAfterNoteDeletion(resupinus, 'n1')).toBe(
      resupinus,
    );
    expect(on.normalizeNeumeAfterNoteDeletion(resupinus, 'n1')).toEqual({
      id: 'g',
      notes: [resupinus.notes[0], resupinus.notes[2], resupinus.notes[3]],
    });
    const unnamed = groupOf([note(0, 0), note(1, 0), note(2, 1), note(3, 3)]);
    expect(on.normalizeNeumeAfterNoteDeletion(unnamed, 'n3')).toEqual({
      id: 'g',
      notes: unnamed.notes.slice(0, 3),
    });
    // Disabled: outside the domain, returned unchanged.
    expect(off.normalizeNeumeAfterNoteDeletion(unnamed, 'n3')).toBe(unnamed);
  });
});
