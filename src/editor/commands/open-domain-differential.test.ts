import { beforeAll, describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type NoteForm,
} from '../domain/chant-document';
import type { MoraScope } from '../domain/mora';
import { inSwitchState } from '../domain/open-groups-test-support';
import { fixtureNeume } from '../domain/neume-test-support';
import { selectNeume } from '../state/selection';
import {
  canonicalJson,
  deepFreeze,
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
// - every enabled result is valid in the enabled domain.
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
  };
}
type Commands = Awaited<ReturnType<typeof commands>>;
let off: Commands;
let on: Commands;
beforeAll(async () => {
  off = await inSwitchState(false, commands);
  on = await inSwitchState(true, commands);
});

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
}

/** Runs one family's cases in both states; failures and the tally. */
function differential(family: string, documents: readonly ChantDocument[]) {
  const failures: string[] = [];
  const tally: Tally = { cases: 0, opened: 0, reasons: 0 };
  for (const c of cases(family, documents)) {
    const label = `${family} ${canonicalJson(c.document.neumes)} ${c.label}`;
    tally.cases++;
    const disabled = c.run(off);
    const enabled = c.run(on);
    const offChanged = disabled.document !== c.document;
    const onChanged = enabled.document !== c.document;
    const same =
      offChanged === onChanged &&
      disabled.rejection === enabled.rejection &&
      (!offChanged ||
        canonicalJson(disabled.document) === canonicalJson(enabled.document));
    if (same) continue;
    // A different outcome only where the off rejection was for contour or
    // length: a success, or another rule's rejection (an unnamed group's
    // marks, the accidental guards).
    if (offChanged || !c.opens(disabled)) {
      failures.push(`differs: ${label}`);
      continue;
    }
    if (!onChanged) {
      tally.reasons++;
      continue;
    }
    tally.opened++;
    if (enabled.rejection) failures.push(`success with a rejection: ${label}`);
    for (const group of enabled.document.neumes)
      if (!on.isValidGroup(group)) failures.push(`invalid group: ${label}`);
  }
  return { failures, tally };
}

describe('CN-5B-4 command differential, switch off versus on', () => {
  let unmarked: ChantDocument[];
  let marked: ChantDocument[];
  beforeAll(() => {
    unmarked = unmarkedSources();
    marked = markedSources();
  });

  it.each([
    ['insert', 'unmarked short', { cases: 55_174, opened: 48_300, reasons: 0 }],
    [
      'insert',
      'unmarked five-note',
      { cases: 9_702, opened: 9_702, reasons: 0 },
    ],
    ['insert', 'marked', { cases: 19_099, opened: 11_502, reasons: 2_134 }],
    ['delete', 'both', { cases: 9_279, opened: 718, reasons: 0 }],
    ['split', 'both', { cases: 6_843, opened: 0, reasons: 0 }],
    ['merge', 'pairs', { cases: 13_225, opened: 12_133, reasons: 0 }],
    ['move-note', 'both', { cases: 18_558, opened: 0, reasons: 0 }],
    ['move-neume', 'both', { cases: 7_308, opened: 0, reasons: 0 }],
    ['modifiers', 'both', { cases: 55_674, opened: 0, reasons: 0 }],
    ['form', 'both', { cases: 37_116, opened: 0, reasons: 0 }],
    ['mora-scope', 'both', { cases: 17_052, opened: 0, reasons: 0 }],
    ['liquescence', 'both', { cases: 4_872, opened: 0, reasons: 0 }],
    ['paste', 'both', { cases: 2_436, opened: 0, reasons: 0 }],
    // `opened`: off rejected for contour or length, on succeeds. `reasons`:
    // off rejected for contour, on rejected by another rule (a form on an
    // unnamed group). Every other case is identical in both states. Split,
    // the mark and pitch edits and paste never open: a part, or a moved or
    // copied named group, is always a named group.
  ] as const)('%s over %s sources', (family, set, expected) => {
    // The unmarked insert sweep is split by source length, for the hosted
    // per-test budget.
    const documents =
      set === 'unmarked short'
        ? unmarked.filter((d) => d.neumes[0].notes.length < 5)
        : set === 'unmarked five-note'
          ? unmarked.filter((d) => d.neumes[0].notes.length === 5)
          : set === 'marked'
            ? marked
            : [...unmarked, ...marked];
    const { failures, tally } = differential(family, documents);
    expect(failures.slice(0, 10)).toEqual([]);
    expect(failures).toHaveLength(0);
    expect(tally).toEqual(expected);
  });
});
