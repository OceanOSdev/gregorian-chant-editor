import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  canonicalJson,
  deepFreeze,
  allKinds,
  markedVariants,
  notesAt,
  pitchWindow,
  signatureRealizations,
  supportedSequences,
  uncheckedNeume,
} from '../commands/structural-neume-test-support';
import {
  groupNotes,
  staffPosition,
  type BistrophaNeume,
  type ChantNote,
  type ClimacusNeume,
  type ClimacusResupinusNeume,
  type ClivisNeume,
  type GroupNotes,
  type Neume,
  type NoteGroup,
  type PesSubpunctisNeume,
  type PodatusNeume,
  type PorrectusFlexusNeume,
  type PorrectusNeume,
  type PunctumNeume,
  type ScandicusFlexusNeume,
  type ScandicusNeume,
  type TorculusNeume,
  type TorculusResupinusNeume,
  type TristrophaNeume,
} from './chant-document';
import type { NeumeLiquescence } from './liquescence';
import {
  figureAs,
  groupOfFigure,
  isValidNeume,
  mapGroupNotes,
  neumeFigure,
  validateGroup,
  withAppearance,
} from './neume';
import { neumeText } from './outcome-digest-test-support';

// CN-3a.1 seam contracts (docs/plans/cn-3-kind-less-representation.md, 3.4
// and section 8). The figure validator `isValidNeume` is the independent
// oracle; expected results are never derived from the seam itself.

const n = (id: string, position: number, extra?: Partial<ChantNote>) => ({
  id,
  staffPosition: staffPosition(position),
  ...extra,
});

/** Own-property appearances: absent, own `undefined`, and the typed values. */
type Appearance =
  { label: 'absent' } | { label: string; value: NeumeLiquescence | undefined };
const appearances: readonly Appearance[] = [
  { label: 'absent' },
  { label: 'own undefined', value: undefined },
  { label: 'diminutive', value: 'diminutive' },
  { label: 'augmentative-descending', value: 'augmentative-descending' },
];

/** A figure-shaped value of any kind over these notes: the test-only builder. */
function figureOf(
  kind: Neume['kind'],
  notes: readonly ChantNote[],
  appearance: Appearance,
): Neume {
  const figure = uncheckedNeume('g', kind, notes);
  return 'value' in appearance
    ? Object.assign(figure, { liquescence: appearance.value })
    : figure;
}

/**
 * Every dense note list of the CN-2 T1 inventory (supported 1–5 note
 * sequences over the CN-1b window) and its T2 marked variants (one
 * realization per supported signature), deep-frozen.
 */
function denseNoteLists(): ChantNote[][] {
  const unmarked = supportedSequences(pitchWindow, [1, 2, 3, 4, 5]).map(
    (positions) => notesAt(positions, 'g-'),
  );
  const marked = signatureRealizations().flatMap((positions) =>
    markedVariants(positions, 'g-'),
  );
  return [...unmarked, ...marked].map(deepFreeze);
}

const sameNotes = (a: readonly ChantNote[], b: readonly ChantNote[]) =>
  a.length === b.length && a.every((note, index) => note === b[index]);

describe('CN-3a.1 seam contracts over the dense typed domain', () => {
  const lists = denseNoteLists();

  it('uses the T1 lists and their T2 variants', () => {
    expect(lists).toHaveLength(2436);
  });

  it('contract 2, stored-kind agreement: isValidNeume(f) === (figureAs(f.kind, groupOfFigure(f)) !== null)', () => {
    const disagreements: string[] = [];
    let figures = 0;
    let valid = 0;
    for (const notes of lists)
      for (const appearance of appearances)
        for (const kind of allKinds) {
          const figure = deepFreeze(figureOf(kind, notes, appearance));
          const expected = isValidNeume(figure);
          const actual = figureAs(kind, groupOfFigure(figure));
          if (expected !== (actual !== null))
            disagreements.push(`${appearance.label} ${neumeText(figure)}`);
          figures++;
          if (expected) valid++;
        }
    expect(disagreements.slice(0, 10)).toEqual([]);
    expect(disagreements).toHaveLength(0);
    // 2,436 lists × 4 appearances × 14 kinds. Valid: every list once with no
    // appearance (2,436) and the 87 liquescent Podatus/Clivis figures.
    expect({ figures, valid }).toEqual({ figures: 136_416, valid: 2_523 });
  });

  it('contract 1, group validity on its own merits: validateGroup agrees with the kind isValidNeume accepts', () => {
    const failures: string[] = [];
    const rejections = {
      'technical-limit': 0,
      'unsupported-contour': 0,
      'authored-notation': 0,
    };
    let accepted = 0;
    for (const notes of lists)
      for (const appearance of appearances) {
        const valid = allKinds.filter((kind) =>
          isValidNeume(figureOf(kind, notes, appearance)),
        );
        const label = `${appearance.label} ${notes.map((x) => x.staffPosition).join(',')}`;
        // The group is built directly, never from a classified figure.
        const tuple = groupNotes(notes);
        if (!tuple) {
          failures.push(`no tuple: ${label}`);
          continue;
        }
        const group: NoteGroup = {
          id: 'g',
          notes: tuple,
          ...('value' in appearance ? { liquescence: appearance.value } : {}),
        };
        const result = validateGroup(deepFreeze(group));
        if (valid.length > 1) failures.push(`several kinds: ${label}`);
        if (!result.rejection) {
          accepted++;
          if (result.figure?.kind !== valid[0])
            failures.push(
              `kind ${result.figure?.kind} ≠ ${valid[0]}: ${label}`,
            );
        } else {
          rejections[result.rejection]++;
          if (valid.length) failures.push(`rejected valid: ${label}`);
          // The rejection is `unsupported-contour` only when no kind accepts
          // the bare positions.
          const bare = notes.map(({ id, staffPosition }) => ({
            id,
            staffPosition,
          }));
          const contour = allKinds.some((kind) =>
            isValidNeume(uncheckedNeume('g', kind, bare)),
          );
          if ((result.rejection === 'unsupported-contour') === contour)
            failures.push(`rejection ${result.rejection}: ${label}`);
        }
      }
    expect(failures.slice(0, 10)).toEqual([]);
    expect(failures).toHaveLength(0);
    // T1 and T2 contours are all supported, so every rejection here is
    // authored notation; unsupported contours are named cases below.
    expect({ accepted, rejections }).toEqual({
      accepted: 2_523,
      rejections: {
        'technical-limit': 0,
        'unsupported-contour': 0,
        'authored-notation': 7_221,
      },
    });
  });

  it('contract 3, round trips: valid figures and valid groups survive conversion unchanged', () => {
    const failures: string[] = [];
    let figures = 0;
    let groups = 0;
    for (const notes of lists)
      for (const appearance of appearances)
        for (const kind of allKinds) {
          const figure = deepFreeze(figureOf(kind, notes, appearance));
          if (!isValidNeume(figure)) continue;
          figures++;
          const group = groupOfFigure(figure);
          const back = neumeFigure(group);
          // neumeText writes every own field, an own `undefined` included.
          if (!back || neumeText(back) !== neumeText(figure))
            failures.push(`figure ${neumeText(figure)}`);
          else if (!sameNotes(back.notes, figure.notes))
            failures.push(`figure notes ${neumeText(figure)}`);
          const validated = validateGroup(deepFreeze(group)).figure;
          if (!validated) {
            failures.push(`group rejected ${neumeText(figure)}`);
            continue;
          }
          groups++;
          const again = groupOfFigure(validated);
          if (
            canonicalJson(again) !== canonicalJson(group) ||
            Object.keys(again).sort().join() !==
              Object.keys(group).sort().join() ||
            !sameNotes(again.notes, group.notes)
          )
            failures.push(`group ${neumeText(figure)}`);
        }
    expect(failures.slice(0, 10)).toEqual([]);
    expect(failures).toHaveLength(0);
    expect({ figures, groups }).toEqual({ figures: 2_523, groups: 2_523 });
  });
});

describe('CN-3a.1 named seam cases', () => {
  it('a descending Podatus: the figure is invalid, its notes are a valid Clivis', () => {
    const notes = [n('a', 3), n('b', 1)];
    const podatus = uncheckedNeume('g', 'podatus', notes);
    expect(isValidNeume(podatus)).toBe(false);
    const group = groupOfFigure(podatus);
    // validateGroup judges the notes on their own merits: a Clivis.
    expect(validateGroup(group)).toEqual({
      figure: { id: 'g', kind: 'clivis', notes },
      rejection: null,
    });
    // figureAs keeps the stored Podatus intent, so it rejects.
    expect(figureAs('podatus', group)).toBeNull();
    const clivis = figureAs('clivis', group);
    expect(clivis).toEqual({ id: 'g', kind: 'clivis', notes });
    expect(clivis?.notes[0]).toBe(notes[0]);
    expect(clivis?.notes[1]).toBe(notes[1]);
  });

  it('an unsupported contour and an authored-notation failure are distinguished', () => {
    const unison = groupNotes([n('a', 0), n('b', 0), n('c', 1)]);
    const virga = groupNotes([n('a', 0, { form: 'virga' }), n('b', 1)]);
    expect(unison && validateGroup({ id: 'g', notes: unison })).toEqual({
      figure: null,
      rejection: 'unsupported-contour',
    });
    expect(virga && validateGroup({ id: 'g', notes: virga })).toEqual({
      figure: null,
      rejection: 'authored-notation',
    });
    expect(virga && neumeFigure({ id: 'g', notes: virga })?.kind).toBe(
      'podatus',
    );
  });

  it('an appearance the derived figure cannot carry has no figure', () => {
    const notes: GroupNotes = [n('a', 3)];
    const group: NoteGroup = { id: 'g', notes, liquescence: 'diminutive' };
    expect(neumeFigure(group)).toBeNull();
    expect(validateGroup(group).rejection).toBe('authored-notation');
    expect(
      neumeFigure({
        id: 'g',
        notes: [n('a', 3), n('b', 1)],
        liquescence: 'augmentative-descending',
      }),
    ).toBeNull();
  });

  it('an own liquescence is kept, an absent one is not added, and an own undefined is rejected', () => {
    const epiphonus: PodatusNeume = {
      id: 'g',
      kind: 'podatus',
      notes: [n('a', 0), n('b', 2)],
      liquescence: 'diminutive',
    };
    expect(groupOfFigure(epiphonus)).toEqual({
      id: 'g',
      notes: epiphonus.notes,
      liquescence: 'diminutive',
    });
    expect(neumeFigure(groupOfFigure(epiphonus))).toEqual(epiphonus);

    const ordinary: PodatusNeume = {
      id: 'g',
      kind: 'podatus',
      notes: [n('a', 0), n('b', 2)],
    };
    expect(Object.hasOwn(groupOfFigure(ordinary), 'liquescence')).toBe(false);
    const figure = neumeFigure(groupOfFigure(ordinary));
    expect(figure && Object.hasOwn(figure, 'liquescence')).toBe(false);

    // An own undefined is invalid today (2.7 item 9) and must not become a
    // valid omitted appearance.
    const ownUndefined: PodatusNeume = { ...ordinary, liquescence: undefined };
    expect(isValidNeume(ownUndefined)).toBe(false);
    const group = groupOfFigure(ownUndefined);
    expect(Object.hasOwn(group, 'liquescence')).toBe(true);
    expect(neumeFigure(group)).toBeNull();
    expect(validateGroup(group)).toEqual({
      figure: null,
      rejection: 'authored-notation',
    });
    expect(figureAs('podatus', group)).toBeNull();
  });

  it('withAppearance accepts exactly the values a figure carries', () => {
    const podatus: PodatusNeume = {
      id: 'g',
      kind: 'podatus',
      notes: [n('a', 0), n('b', 2)],
    };
    const clivis: ClivisNeume = {
      id: 'g',
      kind: 'clivis',
      notes: [n('a', 2), n('b', 0)],
    };
    const punctum: PunctumNeume = {
      id: 'g',
      kind: 'punctum',
      notes: [n('a', 0)],
    };
    expect(withAppearance(podatus, 'diminutive')).toEqual({
      ...podatus,
      liquescence: 'diminutive',
    });
    expect(withAppearance(podatus, 'augmentative-descending')).toEqual({
      ...podatus,
      liquescence: 'augmentative-descending',
    });
    expect(withAppearance(clivis, 'diminutive')).toEqual({
      ...clivis,
      liquescence: 'diminutive',
    });
    expect(withAppearance(clivis, 'augmentative-descending')).toBeNull();
    expect(withAppearance(punctum, 'diminutive')).toBeNull();
    expect(withAppearance(podatus, undefined)).toBeNull();
    // Explicit construction: no field of the input is carried over.
    expect(
      Object.keys(withAppearance(podatus, 'diminutive') ?? {}).sort(),
    ).toEqual(['id', 'kind', 'liquescence', 'notes']);
  });

  it('mapGroupNotes keeps the figure and appearance, and never reclassifies', () => {
    const notes = [n('a', 0), n('b', 2)] as const;
    const group: NoteGroup = { id: 'g', notes, liquescence: 'diminutive' };
    const seen: number[] = [];
    const raised = mapGroupNotes(group, (note, index) => {
      seen.push(index);
      return { ...note, staffPosition: staffPosition(note.staffPosition + 1) };
    });
    expect(seen).toEqual([0, 1]);
    expect(raised).toEqual({
      id: 'g',
      notes: [n('a', 1), n('b', 3)],
      liquescence: 'diminutive',
    });
    expect(raised?.notes).not.toBe(group.notes);
    // A Podatus moved into a Clivis is not mapped into the Clivis.
    expect(
      mapGroupNotes(group, (note, index) =>
        index === 1 ? { ...note, staffPosition: staffPosition(-1) } : note,
      ),
    ).toBeNull();
    // Nor into a unison, which is another figure.
    expect(
      mapGroupNotes(group, (note, index) =>
        index === 1 ? { ...note, staffPosition: staffPosition(0) } : note,
      ),
    ).toBeNull();
    // A group with no figure has nothing to keep.
    expect(
      mapGroupNotes(
        { id: 'g', notes: [n('a', 0), n('b', 0), n('c', 1)] },
        (x) => x,
      ),
    ).toBeNull();
    // A candidate, not a validated group: a virga on the first note keeps
    // the figure, and validateGroup then rejects the result.
    const candidate = mapGroupNotes({ id: 'g', notes }, (note, index) =>
      index === 0 ? { ...note, form: 'virga' } : note,
    );
    expect(candidate && neumeFigure(candidate)?.kind).toBe('podatus');
    expect(candidate && validateGroup(candidate).rejection).toBe(
      'authored-notation',
    );
  });

  it('mapGroupNotes rejects a source with no figure before calling the mapper', () => {
    const calls: number[] = [];
    const mapper = (note: ChantNote, index: number) => {
      calls.push(index);
      return note;
    };
    // An unsupported original contour: no figure to preserve.
    expect(
      mapGroupNotes(
        { id: 'g', notes: [n('a', 0), n('b', 0), n('c', 1)] },
        mapper,
      ),
    ).toBeNull();
    // A sparse original: its group has a missing slot, which the mapper
    // must never receive.
    const sparse = new Array<ChantNote>(2);
    sparse[0] = n('a', 0);
    const holed = groupOfFigure(uncheckedNeume('g', 'podatus', sparse));
    expect(holed.notes[1]).toBeUndefined();
    expect(mapGroupNotes(holed, mapper)).toBeNull();
    expect(calls).toEqual([]);
    // A supported original: once per note, in order.
    const climacus: NoteGroup = {
      id: 'g',
      notes: [n('a', 4), n('b', 3), n('c', 2), n('d', 1), n('e', 0)],
    };
    const mapped = mapGroupNotes(climacus, mapper);
    expect(calls).toEqual([0, 1, 2, 3, 4]);
    expect(mapped).toEqual(climacus);
    expect(mapped?.notes).not.toBe(climacus.notes);
    // Still a candidate: the mapping keeps the figure, and validity stays
    // the caller's, through validateGroup.
    const marked = mapGroupNotes(climacus, (note, index) =>
      index === 0 ? { ...note, form: 'quilisma' } : note,
    );
    expect(marked && neumeFigure(marked)?.kind).toBe('climacus');
    expect(marked && validateGroup(marked).rejection).toBe('authored-notation');
  });

  it('a figure tuple mutated past the bounded-tuple invariant throws on conversion', () => {
    // The figure tuple is mutable, so its length can leave 1–5 without a
    // cast; the invariant error reports it rather than building a group.
    const scandicus: ScandicusNeume = {
      id: 'g',
      kind: 'scandicus',
      notes: [n('a', 0), n('b', 1), n('c', 2), n('d', 3), n('e', 4)],
    };
    scandicus.notes.push(n('f', 5));
    expect(() => groupOfFigure(scandicus)).toThrow(RangeError);
    const punctum: PunctumNeume = {
      id: 'g',
      kind: 'punctum',
      notes: [n('a', 0)],
    };
    punctum.notes.pop();
    expect(() => groupOfFigure(punctum)).toThrow(RangeError);
  });

  it('groupNotes builds a fresh non-empty array over exactly the given notes', () => {
    const notes = [n('a', 0), n('b', 1), n('c', 2), n('d', 3), n('e', 4)];
    for (let length = 1; length <= 5; length++) {
      const input = notes.slice(0, length);
      const tuple = groupNotes(input);
      expect(tuple).toEqual(input);
      expect(tuple).not.toBe(input);
      expect(tuple && sameNotes(tuple, input)).toBe(true);
    }
    expect(groupNotes([])).toBeNull();
    // Cardinality only: no five-note bound and no technical limit (CN-5B-4).
    const six = [...notes, n('f', 5)];
    expect(groupNotes(six)).toEqual(six);
    const long = Array.from({ length: 256 }, (_, i) => n(`l${i}`, i % 9));
    expect(groupNotes(long)).toEqual(long);
    const withHole = new Array<ChantNote>(3);
    withHole[0] = notes[0];
    withHole[2] = notes[2];
    expect(groupNotes(withHole)).toBeNull();
    const trailingHole = new Array<ChantNote>(3);
    trailingHole[0] = notes[0];
    trailingHole[1] = notes[1];
    expect(groupNotes(trailingHole)).toBeNull();
  });
});

describe('CN-3a.1 tuple ownership', () => {
  it('each side owns a fresh tuple over the same note objects', () => {
    const torculus: TorculusNeume = {
      id: 'g',
      kind: 'torculus',
      notes: [n('a', 0), n('b', 2, { mora: 1 }), n('c', 1, { episema: true })],
    };
    const group = groupOfFigure(torculus);
    expect(group.notes).not.toBe(torculus.notes);
    expect(sameNotes(group.notes, torculus.notes)).toBe(true);
    const figure = neumeFigure(group);
    expect(figure?.notes).not.toBe(group.notes);
    expect(figure && sameNotes(figure.notes, group.notes)).toBe(true);
    const validated = validateGroup(group).figure;
    expect(validated?.notes).not.toBe(group.notes);
  });

  it("growing a figure's tuple after conversion leaves the group unchanged", () => {
    const podatus: PodatusNeume = {
      id: 'g',
      kind: 'podatus',
      notes: [n('a', 0), n('b', 2)],
    };
    const group = groupOfFigure(podatus);
    // The figure tuple is mutable; the tests in CN-3 plan 2.8 grow such
    // tuples in place.
    podatus.notes.push(n('x', 4));
    podatus.notes.reverse();
    expect(group.notes.map((note) => note.id)).toEqual(['a', 'b']);
    expect(neumeFigure(group)?.kind).toBe('podatus');

    // And growing a derived figure's tuple leaves its group unchanged.
    const source: NoteGroup = { id: 'g', notes: [n('a', 0), n('b', 2)] };
    neumeFigure(source)?.notes.push(n('y', 5));
    expect(source.notes.map((note) => note.id)).toEqual(['a', 'b']);
  });

  it('neither conversion mutates its input, and frozen input is accepted', () => {
    const epiphonus: PodatusNeume = {
      id: 'g',
      kind: 'podatus',
      notes: [n('a', 0, { mora: 1 }), n('b', 2)],
      liquescence: 'diminutive',
    };
    const before = structuredClone(epiphonus);
    deepFreeze(epiphonus);
    const group = deepFreeze(groupOfFigure(epiphonus));
    const groupBefore = structuredClone(group);
    expect(neumeFigure(group)).toEqual(before);
    validateGroup(group);
    figureAs('podatus', group);
    mapGroupNotes(group, (note) => note);
    expect(epiphonus).toEqual(before);
    expect(group).toEqual(groupBefore);
  });
});

describe('CN-3a.1 sparse arrays (outside the dense agreement claim, issue #163)', () => {
  /** Every array of 1–5 slots with at least one hole, in three pitch shapes. */
  function* sparseArrays(): Generator<ChantNote[]> {
    for (let length = 1; length <= 5; length++)
      for (let present = 0; present < (1 << length) - 1; present++)
        for (const shape of [0, 1, -1]) {
          const notes = new Array<ChantNote>(length);
          for (let index = 0; index < length; index++)
            if (present & (1 << index))
              notes[index] = n(`n${index}`, shape ? shape * index : 3);
          yield notes;
        }
  }

  it('group validation rejects every sparse array, stricter than isValidNeume', () => {
    let arrays = 0;
    let figureAccepted = 0;
    let figureThrew = 0;
    const failures: string[] = [];
    for (const notes of sparseArrays()) {
      arrays++;
      if (groupNotes(notes) !== null) failures.push('groupNotes accepted');
      for (const kind of allKinds) {
        const figure = uncheckedNeume('g', kind, notes);
        try {
          if (isValidNeume(figure)) figureAccepted++;
        } catch {
          figureThrew++;
        }
        const group = groupOfFigure(figure);
        if (validateGroup(group).rejection !== 'unsupported-contour')
          failures.push(`validateGroup ${kind} ${notes.length}`);
        if (figureAs(kind, group) !== null) failures.push(`figureAs ${kind}`);
        if (neumeFigure(group) !== null) failures.push(`neumeFigure ${kind}`);
        if (
          mapGroupNotes(group, () => {
            throw new Error('mapper called on a sparse source');
          }) !== null
        )
          failures.push(`mapGroupNotes ${kind}`);
      }
    }
    expect(failures).toEqual([]);
    expect(arrays).toBe(171);
    // The pinned #163 characterization: isValidNeume accepts 14 and throws
    // on 18 of these figures; the seam rejects all of them without throwing.
    expect({ figureAccepted, figureThrew }).toEqual({
      figureAccepted: 14,
      figureThrew: 18,
    });
  });
});

describe('CN-3a.1 NoteGroup types (checked by tsc -b under the app settings)', () => {
  it('excludes classified figures and keeps the tuple readonly and bounded', () => {
    // Each figure interface, and Neume, is not assignable to NoteGroup (O9).
    expectTypeOf<PunctumNeume>().not.toExtend<NoteGroup>();
    expectTypeOf<PodatusNeume>().not.toExtend<NoteGroup>();
    expectTypeOf<ClivisNeume>().not.toExtend<NoteGroup>();
    expectTypeOf<BistrophaNeume>().not.toExtend<NoteGroup>();
    expectTypeOf<TristrophaNeume>().not.toExtend<NoteGroup>();
    expectTypeOf<ScandicusNeume>().not.toExtend<NoteGroup>();
    expectTypeOf<ClimacusNeume>().not.toExtend<NoteGroup>();
    expectTypeOf<TorculusNeume>().not.toExtend<NoteGroup>();
    expectTypeOf<PorrectusNeume>().not.toExtend<NoteGroup>();
    expectTypeOf<PesSubpunctisNeume>().not.toExtend<NoteGroup>();
    expectTypeOf<TorculusResupinusNeume>().not.toExtend<NoteGroup>();
    expectTypeOf<PorrectusFlexusNeume>().not.toExtend<NoteGroup>();
    expectTypeOf<ScandicusFlexusNeume>().not.toExtend<NoteGroup>();
    expectTypeOf<ClimacusResupinusNeume>().not.toExtend<NoteGroup>();
    expectTypeOf<Neume>().not.toExtend<NoteGroup>();
    // And a group is not a figure.
    expectTypeOf<NoteGroup>().not.toExtend<Neume>();
    // A figure's mutable tuple is still a valid GroupNotes.
    expectTypeOf<PodatusNeume['notes']>().toExtend<GroupNotes>();

    // Compiled, never run: each line must fail to type-check.
    const typeOnly = (group: NoteGroup, note: ChantNote) => {
      // @ts-expect-error A classified figure carries `kind` (O9).
      const figure: NoteGroup = { id: 'g', kind: 'punctum', notes: [note] };
      // @ts-expect-error The tuple has no push.
      group.notes.push(note);
      // @ts-expect-error The tuple has no pop.
      group.notes.pop();
      // @ts-expect-error The tuple has no splice.
      group.notes.splice(0, 1);
      // @ts-expect-error The tuple cannot be index-assigned.
      group.notes[0] = note;
      // @ts-expect-error The group's properties are readonly.
      group.notes = [note];
      // @ts-expect-error The group's properties are readonly.
      group.id = 'h';
      // Six notes are group notes: groups have no five-note bound (CN-5B-4).
      const six: GroupNotes = [note, note, note, note, note, note];
      // @ts-expect-error No notes are not a group.
      const none: GroupNotes = [];
      // @ts-expect-error Only the authored appearance values.
      const other: NoteGroup = { id: 'g', notes: [note], liquescence: 'none' };
      // KNOWN LIMIT, not a guarantee: under the current compiler settings
      // (no strictNullChecks or exactOptionalPropertyTypes) an own
      // `kind: undefined` type-checks. The encoder's strict shape and
      // explicit construction without `kind` remain the runtime safeguards.
      const loophole: NoteGroup = { id: 'g', notes: [note], kind: undefined };
      return [figure, six, none, other, loophole];
    };
    expect(typeof typeOnly).toBe('function');
  });
});
