import { beforeAll, describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type NoteForm,
  type NoteGroup,
} from '../domain/chant-document';
import type { MoraScope } from '../domain/mora';
import { inSwitchState } from '../domain/open-groups-test-support';
import { fixtureNeume } from '../domain/neume-test-support';
import { selectNeume } from '../state/selection';
import {
  canonicalJson,
  deepFreeze,
  sign,
  documentOf,
  fixtureAt,
  markedVariants,
  mergeWindow,
  oracleKind,
  pitchWindow,
  signatureRealizations,
  supportedSequences,
} from './structural-neume-test-support';

// CN-5B-4 enabled-versus-disabled command differential (CN-5B plan, CN-5B-4
// verification gate). Every case runs through the disabled and the enabled
// command modules, each loaded with its own copy of the domain. Rules:
//
// - an edit that succeeds with the switch off has the identical result
//   with it on;
// - an edit rejected with it off is rejected identically with it on, or,
//   only where the off rejection was for contour or length, succeeds; every
//   such new success is counted per command;
// - every enabled result is valid in the enabled domain;
// - a new success keeps identity and appearance: no group or note ID is
//   introduced except the inserted note, none is lost except the deleted
//   note and the group a merge absorbs, the notes keep their order, every
//   surviving note is unchanged field by field, the accidentals stay valid,
//   and every surviving note keeps its effective pitch.
//
// Each tally counts the cases by transition, from the disabled to the
// enabled outcome. A new success is named by the length of the group it
// creates: an unnamed contour of up to five notes, or more than five
// (which only the length bound refused). The signed sources run insert and
// delete again over every unmarked source with a B, with a flat or a
// natural owned by its canonical owner, before a one-note B group.
//
// The disabled outcomes themselves equal the base outcomes: the command
// family, supplemental, structural and deletion pins are unchanged with the
// switch off, apart from the reviewed deletion cases (gate G-B).

async function commands() {
  const [
    insert,
    split,
    merge,
    deletion,
    moveNote,
    moveNeume,
    modifiers,
    form,
    liquescence,
    clipboard,
    neume,
    accidentals,
  ] = await Promise.all([
    import('./insert-note-in-neume'),
    import('./split-neume'),
    import('./merge-neumes'),
    import('./delete-note'),
    import('./move-note'),
    import('./move-neume'),
    import('./update-note-modifiers'),
    import('./update-note-form'),
    import('./update-neume-liquescence'),
    import('./musical-passage-clipboard'),
    import('../domain/neume'),
    import('../domain/accidentals'),
  ]);
  return {
    ...insert,
    ...split,
    ...merge,
    ...deletion,
    ...moveNote,
    ...moveNeume,
    ...modifiers,
    ...form,
    ...liquescence,
    ...clipboard,
    ...neume,
    ...accidentals,
  };
}
type Commands = Awaited<ReturnType<typeof commands>>;
let off: Commands;
let on: Commands;
/** The enabled native codec (CN-5B-6), in its own enabled graph. */
let codec: typeof import('../persistence/native-document');
beforeAll(async () => {
  off = await inSwitchState(false, commands);
  on = await inSwitchState(true, commands);
  codec = await inSwitchState(
    true,
    () => import('../persistence/native-document'),
  );
});

/**
 * CN-5B-6: every enabled success of the families below, kept for the v11
 * round trip at the end of this file. Groups are collected once per object
 * (an unchanged group is shared with its source); a document with
 * accidentals is kept whole, since its signs refer to its notes.
 */
const enabledGroups: NoteGroup[] = [];
const seenGroups = new WeakSet<NoteGroup>();
const enabledSignedDocuments: ChantDocument[] = [];
function collectEnabled(document: ChantDocument) {
  if (document.accidentals.length) {
    enabledSignedDocuments.push(document);
    return;
  }
  for (const group of document.neumes)
    if (!seenGroups.has(group)) {
      seenGroups.add(group);
      enabledGroups.push(group);
    }
}

interface Outcome {
  document: ChantDocument;
  /** The structural rejection, or null; undefined for other commands. */
  rejection?: string | null;
}

/** A command case: the input and the edit, run against one command set. */
interface Case {
  family: string;
  label: string;
  document: ChantDocument;
  run: (c: Commands) => Outcome;
  /** Off-state rejections that may become successes: contour or length. */
  opens: (offOutcome: Outcome) => boolean;
}

const structuralOpens = (outcome: Outcome) =>
  outcome.rejection === 'unsupported-contour';
const neverOpens = () => false;

/** The T1 unmarked and the T2 marked single-group sources (CN-2). */
const unmarkedSources = () =>
  supportedSequences(pitchWindow, [1, 2, 3, 4, 5]).map((positions) =>
    deepFreeze(documentOf([fixtureAt('g', positions)])),
  );
const markedSources = () =>
  signatureRealizations().flatMap((positions) =>
    markedVariants(positions, 'g-').map((notes) => {
      const kind = oracleKind(notes);
      if (!kind) throw new Error('marked source must be valid');
      return deepFreeze(documentOf([fixtureNeume(kind, 'g', notes)]));
    }),
  );

/** The unmarked sources with a B, signed by its canonical owner (ADR 0021). */
const signedSources = (
  unmarked: readonly ChantDocument[],
  kinds: readonly ('flat' | 'natural')[],
) =>
  unmarked.flatMap((source) => {
    const [group] = source.neumes;
    const owner = group.notes.find((n) =>
      [-4, 3, 10].includes(n.staffPosition),
    );
    if (!owner) return [];
    return kinds.flatMap((kind) => {
      const document = documentOf(
        [
          group,
          { id: 'h', notes: [{ id: 'h0', staffPosition: staffPosition(3) }] },
        ],
        { accidentals: [sign(`s-${kind}`, kind, owner.id)] },
      );
      return off.hasValidAccidentals(document) &&
        off.resolveEffectivePitches(document)
        ? [deepFreeze(document)]
        : [];
    });
  });

const fresh = (position: number) => ({
  id: 'x',
  staffPosition: staffPosition(position),
});
const bare = (notes: readonly ChantNote[]) =>
  notes.map(({ id, staffPosition }) => ({ id, staffPosition }));

const modifierEdits = [
  { kind: 'mora', value: 1 },
  { kind: 'mora', value: 0 },
  { kind: 'episema', value: true },
  { kind: 'episema', value: false },
  { kind: 'verticalEpisema', value: true },
  { kind: 'verticalEpisema', value: false },
] as const;
const forms: readonly (NoteForm | undefined)[] = [
  'virga',
  'inclinatum',
  'quilisma',
  undefined,
];
const scopes: readonly MoraScope[] = [
  'none',
  'sole',
  'first',
  'second',
  'both',
  'final',
  'final-two',
];

/** One family's cases over one single-group source document. */
const families: Record<
  string,
  (document: ChantDocument, notes: readonly ChantNote[]) => Generator<Case>
> = {
  // Every slot, at the pitch window and the source's own pitches (as the
  // CN-2 inverse contract).
  *insert(document, notes) {
    const pitches = new Set([
      ...pitchWindow,
      ...notes.map((n) => n.staffPosition),
    ]);
    for (let index = 0; index <= notes.length; index++)
      for (const pitch of pitches)
        yield {
          family: 'insert',
          label: `${index}@${pitch}`,
          document,
          run: (c) =>
            c.insertNoteInNeumeResult(
              document,
              'g',
              notes[index]?.id ?? null,
              fresh(pitch),
            ),
          opens: structuralOpens,
        };
  },
  *delete(document, notes) {
    for (const note of notes)
      yield {
        family: 'delete',
        label: note.id,
        document,
        run: (c) => c.deleteNoteResult(document, note.id),
        // The off deletion was refused for the survivors' contour.
        opens: () =>
          notes.length > 1 &&
          oracleKind(bare(notes.filter((n) => n.id !== note.id))) === null,
      };
  },
  *split(document, notes) {
    for (let index = 1; index < notes.length; index++)
      yield {
        family: 'split',
        label: `${index}`,
        document,
        run: (c) => c.splitNeumeResult(document, 'g', notes[index].id, 'r'),
        opens: structuralOpens,
      };
  },
  *'move-note'(document, notes) {
    for (const note of notes)
      for (const delta of [-1, 1] as const)
        yield {
          family: 'move-note',
          label: `${note.id}${delta}`,
          document,
          run: (c) => c.moveNoteVerticallyResult(document, note.id, delta),
          opens: neverOpens,
        };
  },
  *'move-neume'(document) {
    for (const delta of [-1, 1, 7] as const)
      yield {
        family: 'move-neume',
        label: `${delta}`,
        document,
        run: (c) => c.moveNeumeVerticallyResult(document, 'g', delta),
        opens: neverOpens,
      };
  },
  *modifiers(document, notes) {
    for (const note of notes)
      for (const edit of modifierEdits)
        yield {
          family: 'modifiers',
          label: `${note.id}:${edit.kind}=${edit.value}`,
          document,
          run: (c) => ({
            document: c.updateNoteModifiers(document, note.id, edit),
          }),
          opens: neverOpens,
        };
  },
  *form(document, notes) {
    for (const note of notes)
      for (const value of forms)
        yield {
          family: 'form',
          label: `${note.id}:${value ?? 'default'}`,
          document,
          run: (c) => ({
            document: c.updateNoteForm(document, note.id, value),
          }),
          opens: neverOpens,
        };
  },
  *'mora-scope'(document) {
    for (const scope of scopes)
      yield {
        family: 'mora-scope',
        label: scope,
        document,
        run: (c) => ({ document: c.updateMoraScope(document, 'g', scope) }),
        opens: neverOpens,
      };
  },
  *liquescence(document) {
    for (const value of ['diminutive', undefined] as const)
      yield {
        family: 'liquescence',
        label: `${value}`,
        document,
        run: (c) => ({
          document: c.updateNeumeLiquescence(document, 'g', value),
        }),
        opens: neverOpens,
      };
  },
  *paste(document) {
    yield {
      family: 'paste',
      label: 'after itself',
      document,
      run: (c) => {
        const copied = c.copyMusicalPassage(document, selectNeume('g'));
        if (!copied.clipboard) return { document };
        const ids = Array.from(
          { length: c.pasteIdCount(copied.clipboard) },
          (_, i) => `p${i}`,
        );
        const pasted = c.pasteMusicalPassage(
          document,
          selectNeume('g'),
          copied.clipboard,
          ids,
        );
        return { document: pasted.document ?? document };
      },
      opens: neverOpens,
    };
  },
};

/**
 * Merge: every pair of short groups over the merge window whose merged
 * length is at most six, so every contour of up to five notes and the first
 * length beyond them.
 */
function* mergeCases(): Generator<Case> {
  const short = supportedSequences(mergeWindow, [1, 2, 3]);
  for (const l of short)
    for (const r of short) {
      if (l.length + r.length > 6) continue;
      const document = deepFreeze(
        documentOf([fixtureAt('l', l), fixtureAt('r', r)]),
      );
      yield {
        family: 'merge',
        label: `${l.join(',')}+${r.join(',')}`,
        document,
        run: (c) => c.mergeNeumesResult(document, 'l', 'r'),
        opens: structuralOpens,
      };
    }
}

function* cases(
  family: string,
  documents: readonly ChantDocument[],
): Generator<Case> {
  if (family === 'merge') {
    yield* mergeCases();
    return;
  }
  const each = families[family];
  for (const document of documents)
    yield* each(document, document.neumes[0].notes);
}

interface Tally {
  cases: number;
  opened: number;
  reasons: number;
  transitions: Record<string, number>;
}

const noteIds = (document: ChantDocument) =>
  document.neumes.flatMap((g) => g.notes.map((n) => n.id));

const sourcePitches = new WeakMap<
  ChantDocument,
  ReturnType<Commands['resolveEffectivePitches']>
>();

/**
 * The failures of a new success to keep identity, appearance and pitch,
 * and whether a surviving note followed a sign deleted with its owner (a
 * deliberate deletion, counted apart).
 */
function newSuccessFailures(
  c: Case,
  enabled: ChantDocument,
): { failures: string[]; followsDeletedSign: boolean } {
  const failures: string[] = [];
  const source = c.document;
  const before = noteIds(source);
  const after = noteIds(enabled);
  const added = after.filter((id) => !before.includes(id));
  const lost = before.filter((id) => !after.includes(id));
  if (added.join() !== (c.family === 'insert' ? 'x' : ''))
    failures.push(`added notes ${added.join()}`);
  if (lost.join() !== (c.family === 'delete' ? c.label : ''))
    failures.push(`lost notes ${lost.join()}`);
  if (
    after.filter((id) => before.includes(id)).join() !==
    before.filter((id) => after.includes(id)).join()
  )
    failures.push('note order');
  const groups = new Set(source.neumes.map((g) => g.id));
  if (enabled.neumes.some((g) => !groups.has(g.id))) failures.push('group id');
  const sourceNotes = new Map(
    source.neumes.flatMap((g) => g.notes.map((n) => [n.id, n])),
  );
  for (const group of enabled.neumes)
    for (const note of group.notes) {
      const was = sourceNotes.get(note.id);
      if (was && canonicalJson(was) !== canonicalJson(note))
        failures.push(`note ${note.id} changed`);
    }
  if (!on.hasValidAccidentals(enabled)) failures.push('accidentals');
  let followsDeletedSign = false;
  if (!source.accidentals.length) return { failures, followsDeletedSign };
  let pitchBefore = sourcePitches.get(source);
  if (!pitchBefore) {
    pitchBefore = on.resolveEffectivePitches(source);
    sourcePitches.set(source, pitchBefore);
  }
  const pitchAfter = on.resolveEffectivePitches(enabled);
  for (const id of after) {
    const was = pitchBefore?.get(id);
    if (!was || was.alteration === pitchAfter?.get(id)?.alteration) continue;
    const governing = source.accidentals.find(
      (a) => a.id === was.sourceAccidentalId,
    );
    if (governing && lost.includes(governing.ownerNoteId))
      followsDeletedSign = true;
    else failures.push(`effective pitch of ${id}`);
  }
  return { failures, followsDeletedSign };
}

/** Runs one family's cases in both states; failures and the tally. */
function differential(family: string, documents: readonly ChantDocument[]) {
  const failures: string[] = [];
  const tally: Tally = { cases: 0, opened: 0, reasons: 0, transitions: {} };
  const count = (transition: string) => {
    tally.transitions[transition] = (tally.transitions[transition] ?? 0) + 1;
  };
  for (const c of cases(family, documents)) {
    const label = `${family} ${canonicalJson(c.document.neumes)} ${c.label}`;
    tally.cases++;
    const disabled = c.run(off);
    const enabled = c.run(on);
    const offChanged = disabled.document !== c.document;
    const onChanged = enabled.document !== c.document;
    if (onChanged) collectEnabled(enabled.document);
    const same =
      offChanged === onChanged &&
      disabled.rejection === enabled.rejection &&
      (!offChanged ||
        canonicalJson(disabled.document) === canonicalJson(enabled.document));
    if (same) {
      count(offChanged ? 'identical success' : 'identical refusal');
      continue;
    }
    // A different outcome only where the off rejection was for contour or
    // length: a success, or another rule's rejection (an unnamed group's
    // marks, the accidental guards).
    if (offChanged || !c.opens(disabled)) {
      failures.push(`differs: ${label}`);
      continue;
    }
    if (!onChanged) {
      tally.reasons++;
      count(`contour refusal -> ${enabled.rejection ?? 'refusal'}`);
      continue;
    }
    tally.opened++;
    const longest = Math.max(
      ...enabled.document.neumes
        .filter((g) => !on.neumeFigure(g))
        .map((g) => g.notes.length),
    );
    count(
      longest > 5
        ? 'contour refusal -> success, unnamed > 5 notes'
        : longest > 0
          ? 'contour refusal -> success, unnamed <= 5 notes'
          : 'contour refusal -> success, named',
    );
    if (enabled.rejection) failures.push(`success with a rejection: ${label}`);
    for (const group of enabled.document.neumes)
      if (!on.isValidGroup(group)) failures.push(`invalid group: ${label}`);
    const checked = newSuccessFailures(c, enabled.document);
    for (const failure of checked.failures)
      failures.push(`${failure}: ${label}`);
    if (checked.followsDeletedSign)
      count('of which a note followed a sign deleted with its owner');
  }
  return { failures, tally };
}

describe('CN-5B-4 command differential, switch off versus on', () => {
  let unmarked: ChantDocument[];
  let marked: ChantDocument[];
  let flats: ChantDocument[];
  let signed: ChantDocument[];
  beforeAll(() => {
    unmarked = unmarkedSources();
    marked = markedSources();
    flats = signedSources(unmarked, ['flat']);
    signed = signedSources(unmarked, ['flat', 'natural']);
  });

  it.each([
    [
      'insert',
      'unmarked short',
      {
        cases: 55_174,
        opened: 48_300,
        reasons: 0,
        transitions: {
          'identical success': 6_874,
          'contour refusal -> success, unnamed <= 5 notes': 48_300,
        },
      },
    ],
    [
      'insert',
      'unmarked five-note',
      {
        cases: 9_702,
        opened: 9_702,
        reasons: 0,
        transitions: { 'contour refusal -> success, unnamed > 5 notes': 9_702 },
      },
    ],
    [
      'insert',
      'marked',
      {
        cases: 19_099,
        opened: 11_502,
        reasons: 2_134,
        transitions: {
          'identical success': 2_639,
          'identical refusal': 2_824,
          'contour refusal -> success, unnamed <= 5 notes': 6_926,
          'contour refusal -> success, unnamed > 5 notes': 4_576,
          'contour refusal -> authored-notation': 2_134,
        },
      },
    ],
    [
      'delete',
      'both',
      {
        cases: 9_279,
        opened: 718,
        reasons: 0,
        transitions: {
          'identical success': 8_463,
          'identical refusal': 98,
          'contour refusal -> success, unnamed <= 5 notes': 718,
        },
      },
    ],
    [
      'split',
      'both',
      {
        cases: 6_843,
        opened: 0,
        reasons: 0,
        transitions: { 'identical success': 6_785, 'identical refusal': 58 },
      },
    ],
    [
      'merge',
      'pairs',
      {
        cases: 13_225,
        opened: 12_133,
        reasons: 0,
        transitions: {
          'identical success': 1_092,
          'contour refusal -> success, unnamed <= 5 notes': 4_908,
          'contour refusal -> success, unnamed > 5 notes': 7_225,
        },
      },
    ],
    [
      'move-note',
      'both',
      {
        cases: 18_558,
        opened: 0,
        reasons: 0,
        transitions: {
          'identical success': 14_972,
          'identical refusal': 3_586,
        },
      },
    ],
    [
      'move-neume',
      'both',
      {
        cases: 7_308,
        opened: 0,
        reasons: 0,
        transitions: { 'identical success': 7_308 },
      },
    ],
    [
      'modifiers',
      'both',
      {
        cases: 55_674,
        opened: 0,
        reasons: 0,
        transitions: {
          'identical success': 21_139,
          'identical refusal': 34_535,
        },
      },
    ],
    [
      'form',
      'both',
      {
        cases: 37_116,
        opened: 0,
        reasons: 0,
        transitions: { 'identical success': 234, 'identical refusal': 36_882 },
      },
    ],
    [
      'mora-scope',
      'both',
      {
        cases: 17_052,
        opened: 0,
        reasons: 0,
        transitions: {
          'identical success': 3_059,
          'identical refusal': 13_993,
        },
      },
    ],
    [
      'liquescence',
      'both',
      {
        cases: 4_872,
        opened: 0,
        reasons: 0,
        transitions: { 'identical success': 58, 'identical refusal': 4_814 },
      },
    ],
    [
      'paste',
      'both',
      {
        cases: 2_436,
        opened: 0,
        reasons: 0,
        transitions: { 'identical success': 2_436 },
      },
    ],
    [
      'insert',
      'flat-signed 1-3',
      {
        cases: 6_867,
        opened: 1_843,
        reasons: 264,
        transitions: {
          'identical success': 4_613,
          'identical refusal': 147,
          'contour refusal -> success, unnamed <= 5 notes': 1_843,
          'contour refusal -> accidental-ownership-transfer': 264,
        },
      },
    ],
    [
      'insert',
      'flat-signed 4a',
      {
        cases: 21_700,
        opened: 20_012,
        reasons: 1_132,
        transitions: {
          'identical success': 549,
          'identical refusal': 7,
          'contour refusal -> success, unnamed <= 5 notes': 20_012,
          'contour refusal -> accidental-ownership-transfer': 1_132,
        },
      },
    ],
    [
      'insert',
      'flat-signed 4b',
      {
        cases: 21_700,
        opened: 20_057,
        reasons: 1_135,
        transitions: {
          'identical success': 505,
          'identical refusal': 3,
          'contour refusal -> success, unnamed <= 5 notes': 20_057,
          'contour refusal -> accidental-ownership-transfer': 1_135,
        },
      },
    ],
    [
      'insert',
      'flat-signed 5',
      {
        cases: 9_576,
        opened: 9_152,
        reasons: 424,
        transitions: {
          'contour refusal -> success, unnamed > 5 notes': 9_152,
          'contour refusal -> accidental-ownership-transfer': 424,
        },
      },
    ],
    [
      'delete',
      'signed',
      {
        cases: 13_652,
        opened: 870,
        reasons: 0,
        transitions: {
          'identical success': 12_782,
          'contour refusal -> success, unnamed <= 5 notes': 870,
          'of which a note followed a sign deleted with its owner': 47,
        },
      },
    ],
    // `opened`: off refused for contour or length (`unsupported-contour`),
    // on succeeds, with an unnamed group of up to five notes (refused for
    // its contour) or of more (refused for its length). `reasons`: off
    // refused for contour, on refused by a later rule that still applies:
    // a form on an unnamed group (`authored-notation`), or the inserted note
    // becoming the canonical owner of a sign (`accidental-ownership-
    // transfer`). Every other case is identical in both states. Split, the
    // mark and pitch edits and paste never open: a part, or a moved or
    // copied named group, is always a named group. The last transition of
    // the signed deletions is a subset of the new successes: a deliberate
    // deletion of a sign's owner, after which a note it governed follows
    // the next sign.
  ] as const)('%s over %s sources', (family, set, expected) => {
    // Flat-signed sources by length: 1-3, 4 (in alternate halves, a and b)
    // or 5.
    const flatSet = (name: string) => {
      const ofLength = (length: number) =>
        flats.filter((d) => d.neumes[0].notes.length === length);
      switch (name) {
        case 'flat-signed 1-3':
          return flats.filter((d) => d.neumes[0].notes.length <= 3);
        case 'flat-signed 4a':
          return ofLength(4).filter((_, index) => index % 2 === 0);
        case 'flat-signed 4b':
          return ofLength(4).filter((_, index) => index % 2 === 1);
        case 'flat-signed 5':
          return ofLength(5);
        default:
          throw new Error(`no source set ${name}`);
      }
    };
    // The unmarked and signed insert sweeps are split by source length, for
    // the hosted per-test budget. The signed inserts use flats only: a
    // natural is owned, placed and reconciled by the same rules, and gave
    // identical tallies when both ran; the signed deletions use both.
    const documents =
      set === 'unmarked short'
        ? unmarked.filter((d) => d.neumes[0].notes.length < 5)
        : set === 'unmarked five-note'
          ? unmarked.filter((d) => d.neumes[0].notes.length === 5)
          : set === 'marked'
            ? marked
            : set.startsWith('flat-signed')
              ? flatSet(set)
              : set === 'signed'
                ? signed
                : [...unmarked, ...marked];
    const { failures, tally } = differential(family, documents);
    expect(failures.slice(0, 10)).toEqual([]);
    expect(failures).toHaveLength(0);
    expect(tally).toEqual(expected);
  });
});

// CN-5B-6 (CN-5B plan, CN-5B-6 verification gate): every distinct enabled
// result of the command inventories above round-trips through the enabled
// native writer and reader as v11, equal after write and read. Distinct
// groups without accidentals are written together, a batch per document,
// each renamed with a batch prefix so its IDs stay unique (IDs are opaque to
// the codec; their preservation is shown in `native-v11.test.ts`). A
// document with accidentals is written whole. The work is split into
// chunks for the hosted per-test budget. This runs after the families
// above, in file order, and needs all of them: the pinned counts fail a
// filtered run instead of passing on a partial inventory.
describe('CN-5B-6 enabled command results round-trip as v11', () => {
  const chunks = 12;
  let groups: NoteGroup[] = [];
  let signedDocuments: ChantDocument[] = [];
  beforeAll(() => {
    const distinctGroups = new Map<string, NoteGroup>();
    for (const group of enabledGroups)
      distinctGroups.set(canonicalJson(group), group);
    groups = [...distinctGroups.values()];
    const distinctDocuments = new Map<string, ChantDocument>();
    for (const document of enabledSignedDocuments)
      distinctDocuments.set(canonicalJson(document), document);
    signedDocuments = [...distinctDocuments.values()];
  });

  it('collects the distinct enabled results of every family', () => {
    expect({
      groups: groups.length,
      unnamed: groups.filter((g) => !on.neumeFigure(g)).length,
      longest: groups.reduce((most, g) => Math.max(most, g.notes.length), 0),
      signedDocuments: signedDocuments.length,
    }).toEqual({
      groups: 136_426,
      unnamed: 81_677,
      longest: 6,
      signedDocuments: 59_719,
    });
  });

  it.each(Array.from({ length: chunks }, (_, chunk) => chunk))(
    'chunk %i',
    (chunk) => {
      const failures: string[] = [];
      const roundTrip = (document: ChantDocument, label: string) => {
        const text = codec.encodeDocument(document);
        if (JSON.parse(text).version !== 11) failures.push(`version: ${label}`);
        if (
          canonicalJson(codec.decodeDocument(text)) !== canonicalJson(document)
        )
          failures.push(`round trip: ${label}`);
      };
      const mine = <T>(items: readonly T[]) =>
        items.filter((_, index) => index % chunks === chunk);
      const batch = 400;
      const own = mine(groups);
      for (let start = 0; start < own.length; start += batch) {
        const renamed = own
          .slice(start, start + batch)
          .map((group, index): NoteGroup => {
            const prefix = `b${start + index}-`;
            const notes = group.notes.map((n) => ({ ...n, id: prefix + n.id }));
            const [first, ...rest] = notes;
            return {
              ...group,
              id: prefix + group.id,
              notes: [first, ...rest],
            };
          });
        roundTrip(documentOf(renamed), `groups ${start}`);
      }
      for (const document of mine(signedDocuments))
        roundTrip(document, canonicalJson(document.neumes));
      expect(failures.slice(0, 10)).toEqual([]);
      expect(failures).toHaveLength(0);
    },
  );
});
