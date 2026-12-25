import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantAccidental,
  type ChantDocument,
  type ChantNote,
  type ScoreInsertionBoundary,
  type NoteGroup,
} from '../domain/chant-document';
import { validateGroup } from '../domain/neume';
import {
  documentText,
  dumpOutcomeLines,
  groupText,
  outcomeLine,
  pinsOf,
  type OutcomeLine,
  type OutcomePin,
} from '../domain/outcome-digest-test-support';
import { insertEditorNeume } from '../interaction/insert-editor-neume';
import { insertNeume } from './insert-neume';
import { insertClivis } from './insert-clivis';
import { insertPodatus } from './insert-podatus';
import { insertTorculus } from './insert-torculus';
import { moveNeumeVertically } from './move-neume';
import { moveNoteVertically } from './move-note';
import {
  copyMusicalPassage,
  pasteIdCount,
  pasteMusicalPassage,
} from './musical-passage-clipboard';
import {
  deepFreeze,
  documentOf,
  persistsNatively,
} from './structural-neume-test-support';
import { updateNoteForm } from './update-note-form';
import { updateMoraScope, updateNoteModifiers } from './update-note-modifiers';
import { figureOf, fixtureNeume } from '../domain/neume-test-support';

// CN-3a.1 supplemental named baseline (review of PR #169, point 3): a small
// set of migration-sensitive cases outside the primary family inventories,
// pinned against the unchanged production commands. The primary pins in
// `command-family-pins.test.ts` are not changed. Existing named regressions
// that already assert these behaviours are kept and referenced, not
// duplicated: liquescent moves (`domain/liquescence.test.ts`, "keeps
// liquescence through note and neume moves; rejects inversion"), accidental
// owner loss on moves (`domain/accidentals.test.ts`, "deleting the anchor
// restores default; deleting the owner removes its sign") and paste
// placement (`musical-passage-clipboard.test.ts`).

const n = (
  id: string,
  position: number,
  extra?: Partial<ChantNote>,
): ChantNote => ({ id, staffPosition: staffPosition(position), ...extra });

/** Liquescent figures with authored marks (ADR 0027): epiphonus, cephalicus, augmentative pes. */
const epiphonus = fixtureNeume(
  'podatus',
  'e',
  [n('e0', 1, { mora: 1 }), n('e1', 2)],
  'diminutive',
);
const cephalicus = fixtureNeume(
  'clivis',
  'c',
  [n('c0', 3, { episema: true }), n('c1', 1)],
  'diminutive',
);
const augmentative = fixtureNeume(
  'podatus',
  'a',
  [n('a0', 0), n('a1', 2)],
  'augmentative-descending',
);
const liquescent = deepFreeze(
  documentOf([epiphonus, cephalicus, augmentative]),
);

/**
 * Two B signs under the C3 clef (B is staff position 3): a flat on `b0`
 * placed above the earlier `f0`, and a natural on `t1` in default placement.
 */
const signs: ChantAccidental[] = [
  {
    id: 's1',
    kind: 'flat',
    ownerNoteId: 'b0',
    placement: { kind: 'above-note', noteId: 'f0' },
  },
  { id: 's2', kind: 'natural', ownerNoteId: 't1' },
];
const signed = deepFreeze(
  documentOf(
    [
      fixtureNeume('punctum', 'f', [n('f0', 1)]),
      fixtureNeume('podatus', 'b', [n('b0', 3), n('b1', 5)]),
      fixtureNeume('torculus', 't', [n('t0', 2), n('t1', 3), n('t2', 1)]),
    ],
    { accidentals: signs },
  ),
);

const base = deepFreeze(
  documentOf([fixtureNeume('punctum', 'p', [n('p0', 4)])]),
);
const end: ScoreInsertionBoundary = {
  beforeNeumeId: null,
  beforeDivisionId: null,
};
const entryIds = {
  neumeId: 'x',
  noteIds: ['x0', 'x1', 'x2', 'x3', 'x4'] as const,
};

/** Copies `selection` from `source` and pastes it at the end of an empty C3 document. */
function pasteInto(
  source: ChantDocument,
  selection: Parameters<typeof copyMusicalPassage>[1],
): ChantDocument | string {
  const copied = copyMusicalPassage(source, selection);
  if (!copied.clipboard) return `copy ${copied.rejection}`;
  const destination = deepFreeze(documentOf([]));
  const pasted = pasteMusicalPassage(
    destination,
    { kind: 'none' },
    copied.clipboard,
    Array.from(
      { length: pasteIdCount(copied.clipboard) },
      (_, index) => `p${index}`,
    ),
  );
  return pasted.document ?? `paste ${JSON.stringify(pasted.rejection)}`;
}

type Expectation = 'unchanged' | ((result: ChantDocument) => void);

interface NamedCase {
  name: string;
  document: ChantDocument;
  /** A document, or a rejection label for commands that report one. */
  run: (document: ChantDocument) => ChantDocument | string;
  expected: Expectation;
}

const neumeOf = (document: ChantDocument, id: string): NoteGroup | undefined =>
  document.neumes.find((neume) => neume.id === id);

const cases: NamedCase[] = [
  // Liquescent figures: movement keeps the authored appearance and marks.
  {
    name: 'epiphonus: widen by moving the second note up',
    document: liquescent,
    run: (d) => moveNoteVertically(d, 'e1', 1),
    expected: (r) =>
      expect(neumeOf(r, 'e')).toEqual({
        ...epiphonus,
        notes: [epiphonus.notes[0], n('e1', 3)],
      }),
  },
  {
    name: 'epiphonus: moving the second note into a unison rejects',
    document: liquescent,
    run: (d) => moveNoteVertically(d, 'e1', -1),
    expected: 'unchanged',
  },
  {
    name: 'cephalicus: widen by moving the second note down',
    document: liquescent,
    run: (d) => moveNoteVertically(d, 'c1', -1),
    expected: (r) =>
      expect(neumeOf(r, 'c')).toEqual({
        ...cephalicus,
        notes: [cephalicus.notes[0], n('c1', 0)],
      }),
  },
  {
    name: 'augmentative pes: narrowing by moving the first note up keeps its appearance',
    document: liquescent,
    run: (d) => moveNoteVertically(d, 'a0', 1),
    expected: (r) =>
      expect(neumeOf(r, 'a')).toEqual({
        ...augmentative,
        notes: [n('a0', 1), augmentative.notes[1]],
      }),
  },
  {
    name: 'epiphonus: neume moved up two keeps its appearance and mora',
    document: liquescent,
    run: (d) => moveNeumeVertically(d, 'e', 2),
    expected: (r) =>
      expect(neumeOf(r, 'e')).toEqual({
        ...epiphonus,
        notes: [n('e0', 3, { mora: 1 }), n('e1', 4)],
      }),
  },
  {
    name: 'cephalicus: neume moved down seven keeps its appearance and episema',
    document: liquescent,
    run: (d) => moveNeumeVertically(d, 'c', -7),
    expected: (r) =>
      expect(neumeOf(r, 'c')).toEqual({
        ...cephalicus,
        notes: [n('c0', -4, { episema: true }), n('c1', -6)],
      }),
  },
  {
    name: 'cephalicus: an unsafe neume move rejects',
    document: liquescent,
    run: (d) => moveNeumeVertically(d, 'c', 2 ** 53 + 16),
    expected: 'unchanged',
  },
  // Liquescent figures: forms and modifiers.
  {
    name: 'epiphonus: a quilisma on the first note rejects (D8)',
    document: liquescent,
    run: (d) => updateNoteForm(d, 'e0', 'quilisma'),
    expected: 'unchanged',
  },
  {
    name: 'epiphonus: an episema on the first note is allowed',
    document: liquescent,
    run: (d) => updateNoteModifiers(d, 'e0', { kind: 'episema', value: true }),
    expected: (r) =>
      expect(neumeOf(r, 'e')).toEqual({
        ...epiphonus,
        notes: [{ ...epiphonus.notes[0], episema: true }, epiphonus.notes[1]],
      }),
  },
  {
    name: 'epiphonus: a mora on the second note rejects (D7)',
    document: liquescent,
    run: (d) => updateNoteModifiers(d, 'e1', { kind: 'mora', value: 1 }),
    expected: 'unchanged',
  },
  {
    name: 'cephalicus: a vertical episema on the second note rejects (D8)',
    document: liquescent,
    run: (d) =>
      updateNoteModifiers(d, 'c1', { kind: 'verticalEpisema', value: true }),
    expected: 'unchanged',
  },
  {
    name: 'cephalicus: removing the first-note episema is allowed',
    document: liquescent,
    run: (d) => updateNoteModifiers(d, 'c0', { kind: 'episema', value: false }),
    expected: (r) =>
      expect(neumeOf(r, 'c')).toEqual({
        ...cephalicus,
        notes: [n('c0', 3), cephalicus.notes[1]],
      }),
  },
  {
    name: 'epiphonus: mora scope none is allowed',
    document: liquescent,
    run: (d) => updateMoraScope(d, 'e', 'none'),
    expected: (r) =>
      expect(neumeOf(r, 'e')).toEqual({
        ...epiphonus,
        notes: [n('e0', 1), epiphonus.notes[1]],
      }),
  },
  {
    name: 'epiphonus: mora scope both rejects',
    document: liquescent,
    run: (d) => updateMoraScope(d, 'e', 'both'),
    expected: 'unchanged',
  },
  {
    name: 'augmentative pes: copied alone and pasted keeps its appearance',
    document: liquescent,
    run: (d) => pasteInto(d, { kind: 'neume', neumeId: 'a' }),
    expected: (r) =>
      expect(r.neumes.map(figureOf)).toEqual([
        {
          id: 'p0',
          kind: 'podatus',
          notes: [n('p1', 0), n('p2', 2)],
          liquescence: 'augmentative-descending',
        },
      ]),
  },
  // Existing accidentals.
  {
    name: 'accidentals: moving the flat owner off B removes its sign',
    document: signed,
    run: (d) => moveNoteVertically(d, 'b0', 1),
    expected: (r) => expect(r.accidentals).toEqual([signs[1]]),
  },
  {
    name: 'accidentals: moving another note of the owner neume keeps both signs',
    document: signed,
    run: (d) => moveNoteVertically(d, 'b1', -1),
    expected: (r) => expect(r.accidentals).toBe(signed.accidentals),
  },
  {
    name: 'accidentals: moving the placement anchor keeps the explicit placement',
    document: signed,
    run: (d) => moveNoteVertically(d, 'f0', 1),
    expected: (r) => expect(r.accidentals).toBe(signed.accidentals),
  },
  {
    name: 'accidentals: moving the owner neume an octave keeps the sign',
    document: signed,
    run: (d) => moveNeumeVertically(d, 'b', 7),
    expected: (r) => expect(r.accidentals).toBe(signed.accidentals),
  },
  {
    name: 'accidentals: moving the owner neume a step removes the sign',
    document: signed,
    run: (d) => moveNeumeVertically(d, 'b', 1),
    expected: (r) => expect(r.accidentals).toEqual([signs[1]]),
  },
  {
    name: 'accidentals: a range with both signs pastes them with remapped IDs and anchor',
    document: signed,
    run: (d) =>
      pasteInto(d, {
        kind: 'neume-range',
        anchorNeumeId: 'f',
        endpointNeumeId: 't',
      }),
    expected: (r) =>
      expect(r.accidentals).toEqual([
        {
          id: 'p9',
          kind: 'flat',
          ownerNoteId: 'p3',
          placement: { kind: 'above-note', noteId: 'p1' },
        },
        { id: 'p10', kind: 'natural', ownerNoteId: 'p7' },
      ]),
  },
  {
    name: 'accidentals: the owner neume pasted alone restores default placement',
    document: signed,
    run: (d) => pasteInto(d, { kind: 'neume', neumeId: 'b' }),
    expected: (r) =>
      expect(r.accidentals).toEqual([
        { id: 'p3', kind: 'flat', ownerNoteId: 'p1' },
      ]),
  },
  // Intent-bearing insertion: a stated kind that disagrees with the contour
  // rejects; it is never silently reclassified.
  {
    name: 'insertion: a Podatus over descending notes rejects',
    document: base,
    run: (d) =>
      insertPodatus(
        d,
        { id: 'x', kind: 'podatus', notes: [n('x0', 3), n('x1', 1)] },
        1,
      ),
    expected: 'unchanged',
  },
  // CN-3d (was class M through `insertNeume`, which now takes a kind-less
  // group): this row and the next state the kind through its typed wrapper
  // (class F), which keeps the stated-kind check. The pinned lines are the
  // same.
  {
    name: 'insertion: a Clivis over ascending notes rejects',
    document: base,
    run: (d) =>
      insertClivis(
        d,
        { id: 'x', kind: 'clivis', notes: [n('x0', 1), n('x1', 3)] },
        1,
      ),
    expected: 'unchanged',
  },
  {
    name: 'insertion: a Torculus over a Scandicus contour rejects',
    document: base,
    run: (d) =>
      insertTorculus(
        d,
        {
          id: 'x',
          kind: 'torculus',
          notes: [n('x0', 0), n('x1', 2), n('x2', 3)],
        },
        1,
      ),
    expected: 'unchanged',
  },
  {
    name: 'insertion: a Clivis over descending notes is accepted (control)',
    document: base,
    run: (d) =>
      insertNeume(d, fixtureNeume('clivis', 'x', [n('x0', 3), n('x1', 1)]), 1),
    expected: (r) =>
      expect(neumeOf(r, 'x')).toEqual({
        id: 'x',
        notes: [n('x0', 3), n('x1', 1)],
      }),
  },
  // Rejected palette entry (`insertEditorNeume`).
  {
    name: 'entry: the Podatus tool with descending pitches rejects',
    document: base,
    run: (d) =>
      insertEditorNeume(
        d,
        {
          kind: 'podatus',
          staffPositions: [staffPosition(3), staffPosition(1)],
          insertionIndex: 1,
          boundary: end,
        },
        entryIds,
      ),
    expected: 'unchanged',
  },
  {
    name: 'entry: the epiphonus tool with descending pitches rejects',
    document: base,
    run: (d) =>
      insertEditorNeume(
        d,
        {
          kind: 'epiphonus',
          staffPositions: [staffPosition(3), staffPosition(1)],
          insertionIndex: 1,
          boundary: end,
        },
        entryIds,
      ),
    expected: 'unchanged',
  },
  {
    name: 'entry: a quilisma on the Punctum tool rejects',
    document: base,
    run: (d) =>
      insertEditorNeume(
        d,
        {
          kind: 'punctum',
          staffPositions: [staffPosition(3)],
          insertionIndex: 1,
          boundary: end,
        },
        entryIds,
        'quilisma',
      ),
    expected: 'unchanged',
  },
  {
    name: 'entry: Pes subtripunctis with three note IDs is a no-op',
    document: base,
    run: (d) =>
      insertEditorNeume(
        d,
        {
          kind: 'pes-subtripunctis',
          staffPositions: [
            staffPosition(1),
            staffPosition(4),
            staffPosition(3),
            staffPosition(2),
            staffPosition(1),
          ],
          insertionIndex: 1,
          boundary: end,
        },
        { neumeId: 'x', noteIds: ['x0', 'x1', 'x2'] },
      ),
    expected: 'unchanged',
  },
  {
    name: 'entry: a neume ID that already exists rejects',
    document: base,
    run: (d) =>
      insertEditorNeume(
        d,
        {
          kind: 'punctum',
          staffPositions: [staffPosition(3)],
          insertionIndex: 1,
          boundary: end,
        },
        { ...entryIds, neumeId: 'p' },
      ),
    expected: 'unchanged',
  },
  {
    name: 'entry: a boundary before an unknown neume rejects',
    document: base,
    run: (d) =>
      insertEditorNeume(
        d,
        {
          kind: 'punctum',
          staffPositions: [staffPosition(3)],
          insertionIndex: 0,
          boundary: { beforeNeumeId: 'missing', beforeDivisionId: null },
        },
        entryIds,
      ),
    expected: 'unchanged',
  },
  {
    name: 'entry: the Podatus tool with ascending pitches is accepted (control)',
    document: base,
    run: (d) =>
      insertEditorNeume(
        d,
        {
          kind: 'podatus',
          staffPositions: [staffPosition(1), staffPosition(3)],
          insertionIndex: 1,
          boundary: end,
        },
        entryIds,
        'quilisma',
      ),
    expected: (r) =>
      expect(figureOf(neumeOf(r, 'x') ?? r.neumes[0])).toEqual({
        id: 'x',
        kind: 'podatus',
        notes: [n('x0', 1, { form: 'quilisma' }), n('x1', 3)],
      }),
  },
];

describe('CN-3a.1 supplemental named baseline (PR #169 review, point 3)', () => {
  it('starts from valid documents that persist at v10', () => {
    for (const document of [liquescent, signed, base])
      expect(persistsNatively(document)).toBe(true);
  });

  it.each(cases)('$name', ({ document, run, expected }) => {
    const result = run(document);
    if (expected === 'unchanged') expect(result).toBe(document);
    else {
      if (typeof result === 'string') throw new Error(result);
      expect(result).not.toBe(document);
      expected(result);
      // Every result group is valid and stores no kind (through CN-3c: its
      // stored kind agreed with `classifyContour`; CN-3d stores none).
      for (const neume of result.neumes) {
        expect(
          validateGroup(neume).figure,
          JSON.stringify(neume),
        ).not.toBeNull();
        expect(Object.hasOwn(neume, 'kind'), groupText(neume)).toBe(false);
      }
      expect(persistsNatively(result)).toBe(true);
    }
  });

  it('pins every named outcome (identities, authored fields, accidentals)', async () => {
    const lines: OutcomeLine[] = cases.map(({ name, document, run }, index) => {
      const result = run(document);
      const source = documentText(document);
      if (result === document)
        return outcomeLine('supplemental', index, source, name, 'unchanged');
      return typeof result === 'string'
        ? outcomeLine('supplemental', index, source, name, 'rejected', result)
        : outcomeLine(
            'supplemental',
            index,
            source,
            name,
            'changed',
            documentText(result),
          );
    });
    dumpOutcomeLines(lines);
    expect(await pinsOf(lines)).toEqual(pinnedSupplemental);
  });
});

/** One SHA-256 and the outcome counts over the named cases, in order. */
const pinnedSupplemental: Record<string, OutcomePin> = {
  supplemental: {
    digest: '6e472940b9fb82da79c0db73370490b27234f92bd1a290c9b7d8ef6a87a07119',
    counts: { changed: 18, unchanged: 15 },
  },
};
