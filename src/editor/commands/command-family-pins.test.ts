import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type Clef,
  type NoteForm,
  type ScoreInsertionBoundary,
  type NoteGroup,
} from '../domain/chant-document';
import type { NeumeLiquescence } from '../domain/liquescence';
import type { MoraScope } from '../domain/mora';
import { allowsNotePatch, validateGroup } from '../domain/neume';
import {
  documentText,
  dumpOutcomeLines,
  groupText,
  outcomeLine,
  pinsOf,
  type OutcomeLine,
  type OutcomePin,
} from '../domain/outcome-digest-test-support';
import {
  insertEditorNeume,
  type InsertionIds,
} from '../interaction/insert-editor-neume';
import {
  createNeumeEntryPitches,
  type GraphicalNeumeKind,
} from '../neume-entry-pitches';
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
  markedVariants,
  oracleKind,
  pitchWindow,
  signatureRealizations,
  supportedSequences,
  fixtureAt,
} from './structural-neume-test-support';
import { updateNeumeLiquescence } from './update-neume-liquescence';
import { updateNoteForm } from './update-note-form';
import {
  updateMoraScope,
  updateNoteModifiers,
  type NoteModifierEdit,
} from './update-note-modifiers';
import { fixtureNeume } from '../domain/neume-test-support';

// CN-3a.1 command-family pins (docs/plans/cn-3-kind-less-representation.md,
// section 8). One canonical line per case, established against the unchanged
// production commands before any CN-3 production change. A line is the case,
// then `unchanged` (the same document reference) or the canonical text of the
// result's neumes (with their actual stored kinds) and accidental entities.
// Reference identity, immutability, validity and stored-kind agreement are
// direct assertions beside the pins, not part of them. CN-2 is not pinned
// again: its T1–T6 suites already pin outcomes per case.

/**
 * The CN-2 T1 unmarked sources (every supported 1–5 note sequence over the
 * CN-1b window) and their T2 marked variants (one realization per supported
 * signature), built as in `structural-neume-contracts.test.ts`.
 */
function sources() {
  const unmarked = supportedSequences(pitchWindow, [1, 2, 3, 4, 5]).map(
    (positions) => fixtureAt('g', positions),
  );
  const marked = signatureRealizations().flatMap((positions) =>
    markedVariants(positions, 'g-').map((notes) => {
      const kind = oracleKind(notes);
      if (!kind) throw new Error('marked source must be valid');
      return fixtureNeume(kind, 'g', notes);
    }),
  );
  return [...unmarked, ...marked].map(deepFreeze);
}

const sourceDocuments = (all: readonly NoteGroup[]) =>
  all.map((neume) => deepFreeze(documentOf([neume])));

/**
 * Every group of an accepted result is valid and stores no kind. Through
 * CN-3c the second check was stored-kind agreement with `classifyContour`;
 * from CN-3d a group has no stored kind to agree, and the line's kind is
 * its derived figure's (plan 7.3).
 */
function checkResult(result: ChantDocument, failures: string[]) {
  for (const neume of result.neumes) {
    if (!validateGroup(neume).figure)
      failures.push(`invalid result group: ${JSON.stringify(neume)}`);
    else if (Object.hasOwn(neume, 'kind'))
      failures.push(`stored kind: ${groupText(neume)}`);
  }
}

/** Line of one document edit, with the direct assertions beside it. */
function editLine(
  group: string,
  index: number,
  document: ChantDocument,
  operation: string,
  result: ChantDocument,
  failures: string[],
): OutcomeLine {
  const source = documentText(document);
  if (result === document)
    return outcomeLine(group, index, source, operation, 'unchanged');
  const text = documentText(result);
  if (text === source)
    failures.push(`accepted an equal copy: ${source} ${operation}`);
  checkResult(result, failures);
  return outcomeLine(group, index, source, operation, 'changed', text);
}

async function expectPinned(
  family: string,
  lines: readonly OutcomeLine[],
  failures: readonly string[],
) {
  dumpOutcomeLines(lines);
  expect(failures.slice(0, 10)).toEqual([]);
  expect(failures).toHaveLength(0);
  expect(await pinsOf(lines)).toEqual(pinnedFamilies[family]);
}

const signed = (delta: number) => (delta < 0 ? `${delta}` : `+${delta}`);

/** Integer deltas that make every T1/T2 position sum unsafe (`[-4, 10]`). */
const unsafeDeltas = [2 ** 53 + 16, -(2 ** 53 + 16)] as const;

const forms: readonly (NoteForm | undefined)[] = [
  'virga',
  'inclinatum',
  'quilisma',
  undefined,
];

const modifierEdits: readonly NoteModifierEdit[] = [
  { kind: 'mora', value: 1 },
  { kind: 'mora', value: 0 },
  { kind: 'episema', value: true },
  { kind: 'episema', value: false },
  { kind: 'verticalEpisema', value: true },
  { kind: 'verticalEpisema', value: false },
];

const moraScopeRegistry: Record<MoraScope, true> = {
  none: true,
  sole: true,
  first: true,
  second: true,
  both: true,
  final: true,
  'final-two': true,
};
const moraScopes = Object.keys(moraScopeRegistry).filter(
  (key): key is MoraScope => key in moraScopeRegistry,
);

/** The note-level patches whose availability the controls ask about. */
const notePatches: readonly Partial<Omit<ChantNote, 'id' | 'staffPosition'>>[] =
  [
    { form: 'virga' },
    { form: 'inclinatum' },
    { form: 'quilisma' },
    { mora: 1 },
    { episema: true },
    { verticalEpisema: true },
  ];

const liquescences: readonly (NeumeLiquescence | undefined)[] = [
  'diminutive',
  'augmentative-descending',
  undefined,
];

/** Every palette entry tool and the forms its palette offers (`EditorTool`). */
const entryForms: Record<
  GraphicalNeumeKind,
  readonly (NoteForm | undefined)[]
> = {
  punctum: [undefined, 'virga', 'inclinatum'],
  bistropha: [undefined],
  tristropha: [undefined],
  podatus: [undefined, 'quilisma'],
  'pes-subbipunctis': [undefined],
  'pes-subtripunctis': [undefined],
  epiphonus: [undefined],
  'augmentative-pes': [undefined],
  clivis: [undefined],
  cephalicus: [undefined],
  scandicus: [undefined, 'quilisma'],
  'scandicus-4': [undefined],
  'scandicus-5': [undefined],
  'scandicus-flexus': [undefined],
  torculus: [undefined],
  'torculus-resupinus': [undefined],
  climacus: [undefined],
  'climacus-4': [undefined],
  'climacus-5': [undefined],
  porrectus: [undefined],
  'porrectus-flexus': [undefined],
  'climacus-resupinus': [undefined],
};
const entryTools = Object.keys(entryForms).filter(
  (key): key is GraphicalNeumeKind => key in entryForms,
);

/**
 * Source and destination clefs whose offsets move pasted staff positions by
 * -7, 0 and +7 (`clefOffset`: C on line 3 is -4, F on line 1 is 3).
 */
const pasteShifts: readonly { shift: number; from: Clef; to: Clef }[] = [
  {
    shift: -7,
    from: { type: 'c', staffLine: 3 },
    to: { type: 'f', staffLine: 1 },
  },
  {
    shift: 0,
    from: { type: 'c', staffLine: 3 },
    to: { type: 'c', staffLine: 3 },
  },
  {
    shift: 7,
    from: { type: 'f', staffLine: 1 },
    to: { type: 'c', staffLine: 3 },
  },
];

describe('CN-3a.1 command-family pins (CN-3 plan, section 8)', () => {
  const all = sources();
  const documents = sourceDocuments(all);

  it('uses the T1 and T2 sources', () => {
    expect(all).toHaveLength(pinnedSourceCount);
    // As in the CN-2 sweeps, the unmarked T2 variant of the 10 signature
    // realizations that lie in the CN-1b window is also a T1 source. A case is
    // identified by its index and source text, so the overlap is kept.
    expect(new Set(all.map(groupText)).size).toBe(pinnedSourceCount - 10);
  });

  it('move note: every note × −1, +1', async () => {
    const lines: OutcomeLine[] = [];
    const failures: string[] = [];
    for (const document of documents)
      for (const note of document.neumes[0].notes)
        for (const delta of [-1, 1] as const)
          lines.push(
            editLine(
              'move-note',
              lines.length,
              document,
              `${note.id}${signed(delta)}`,
              moveNoteVertically(document, note.id, delta),
              failures,
            ),
          );
    await expectPinned('move-note', lines, failures);
  });

  it('move neume: every neume × −1, +1, +7 and an unsafe delta each way', async () => {
    const lines: OutcomeLine[] = [];
    const failures: string[] = [];
    for (const document of documents) {
      const positions = document.neumes[0].notes.map((n) => n.staffPosition);
      for (const delta of unsafeDeltas)
        if (positions.some((p) => Number.isSafeInteger(p + delta)))
          failures.push(`delta ${delta} leaves a safe sum`);
      for (const delta of [-1, 1, 7, ...unsafeDeltas])
        lines.push(
          editLine(
            'move-neume',
            lines.length,
            document,
            signed(delta),
            moveNeumeVertically(document, 'g', delta),
            failures,
          ),
        );
    }
    await expectPinned('move-neume', lines, failures);
  });

  it('form: every note × each form and undefined', async () => {
    const lines: OutcomeLine[] = [];
    const failures: string[] = [];
    for (const document of documents)
      for (const note of document.neumes[0].notes)
        for (const form of forms)
          lines.push(
            editLine(
              'form',
              lines.length,
              document,
              `${note.id}:${form ?? 'default'}`,
              updateNoteForm(document, note.id, form),
              failures,
            ),
          );
    await expectPinned('form', lines, failures);
  });

  it('modifiers: every note × each mark on and off; every mora scope; allowsNotePatch per patch', async () => {
    const lines: OutcomeLine[] = [];
    const failures: string[] = [];
    for (const document of documents) {
      const neume = document.neumes[0];
      for (const note of neume.notes)
        for (const edit of modifierEdits)
          lines.push(
            editLine(
              'modifiers',
              lines.length,
              document,
              `${note.id}:${edit.kind}=${edit.value}`,
              updateNoteModifiers(document, note.id, edit),
              failures,
            ),
          );
      for (const scope of moraScopes)
        lines.push(
          editLine(
            'mora-scope',
            lines.length,
            document,
            scope,
            updateMoraScope(document, 'g', scope),
            failures,
          ),
        );
      for (const [index] of neume.notes.entries())
        for (const patch of notePatches)
          lines.push(
            outcomeLine(
              'allows-note-patch',
              lines.length,
              groupText(neume),
              `${index}:${JSON.stringify(patch)}`,
              allowsNotePatch(neume, index, patch) ? 'allowed' : 'refused',
            ),
          );
    }
    await expectPinned('modifiers', lines, failures);
  });

  it('liquescence: every neume × each value and undefined; each accepted value cleared', async () => {
    const lines: OutcomeLine[] = [];
    const failures: string[] = [];
    for (const document of documents)
      for (const value of liquescences) {
        const result = updateNeumeLiquescence(document, 'g', value);
        const operation = value ?? 'ordinary';
        lines.push(
          editLine(
            'liquescence',
            lines.length,
            document,
            operation,
            result,
            failures,
          ),
        );
        if (result === document) continue;
        const set = deepFreeze(result);
        lines.push(
          editLine(
            'liquescence',
            lines.length,
            set,
            `${operation}+ordinary`,
            updateNeumeLiquescence(set, 'g', undefined),
            failures,
          ),
        );
      }
    await expectPinned('liquescence', lines, failures);
  });

  it('entry: every palette tool × its entry forms × a fixed set of placements', async () => {
    const lines: OutcomeLine[] = [];
    const failures: string[] = [];
    const base = deepFreeze(
      documentOf([fixtureAt('a', [3]), fixtureAt('b', [5, 3])]),
    );
    const boundaries: readonly [string, number, ScoreInsertionBoundary][] = [
      ['start', 0, { beforeNeumeId: 'a', beforeDivisionId: null }],
      ['middle', 1, { beforeNeumeId: 'b', beforeDivisionId: null }],
      ['end', 2, { beforeNeumeId: null, beforeDivisionId: null }],
    ];
    const ids: InsertionIds = {
      neumeId: 'e',
      noteIds: ['e0', 'e1', 'e2', 'e3', 'e4'],
    };
    for (const tool of entryTools)
      for (const form of entryForms[tool])
        for (const reference of pitchWindow)
          for (const [name, insertionIndex, boundary] of boundaries) {
            const insertion = {
              ...createNeumeEntryPitches(tool, staffPosition(reference)),
              insertionIndex,
              boundary,
            };
            lines.push(
              editLine(
                'entry',
                lines.length,
                base,
                `${tool}/${form ?? 'default'}@${reference}:${name}`,
                insertEditorNeume(base, insertion, ids, form),
                failures,
              ),
            );
          }
    await expectPinned('entry', lines, failures);
  });

  it('paste: each neume copied alone, pasted at −7, 0, +7', async () => {
    const lines: OutcomeLine[] = [];
    const failures: string[] = [];
    for (const neume of all)
      for (const { shift, from, to } of pasteShifts) {
        const source = deepFreeze(documentOf([neume], { clef: from }));
        const destination = deepFreeze(documentOf([], { clef: to }));
        const operation = `paste${signed(shift)}`;
        const at = (category: string, detail?: string) =>
          outcomeLine(
            'paste',
            lines.length,
            groupText(neume),
            operation,
            category,
            detail,
          );
        const copied = copyMusicalPassage(source, {
          kind: 'neume',
          neumeId: 'g',
        });
        if (!copied.clipboard) {
          lines.push(at('copy-rejected', copied.rejection));
          continue;
        }
        const count = pasteIdCount(copied.clipboard);
        const pasted = pasteMusicalPassage(
          destination,
          { kind: 'none' },
          copied.clipboard,
          Array.from({ length: count }, (_, index) => `p${index}`),
        );
        if (!pasted.document) {
          lines.push(at('rejected', JSON.stringify(pasted.rejection)));
          continue;
        }
        const [result] = pasted.document.neumes;
        if (
          !result ||
          result.notes.some(
            (note, index) =>
              note.staffPosition !== neume.notes[index].staffPosition + shift,
          )
        )
          failures.push(`paste ${operation} moved ${groupText(neume)}`);
        checkResult(pasted.document, failures);
        lines.push(at('pasted', documentText(pasted.document)));
      }
    await expectPinned('paste', lines, failures);
  });
});

const pinnedSourceCount = 2436;

/** Per family: one SHA-256 and the outcome counts per group. */
const pinnedFamilies: Record<string, Record<string, OutcomePin>> = {
  'move-note': {
    'move-note': {
      digest:
        '50b3ad643d910a1b4fbcfac6b0774eaec712aac59a6a586e8d0eb3f391fb2b0c',
      counts: { changed: 14972, unchanged: 3586 },
    },
  },
  'move-neume': {
    'move-neume': {
      digest:
        '8e3ec1ccb815c6738e6275d24e3366983c769dbda31fea02e3b9a31d00f4484d',
      counts: { changed: 7308, unchanged: 4872 },
    },
  },
  form: {
    form: {
      digest:
        '66a49c86b41652cf2483bd232ae9b33286a7b3c00d6f78e5651b86421998d740',
      counts: { changed: 234, unchanged: 36882 },
    },
  },
  modifiers: {
    'allows-note-patch': {
      digest:
        'f75ee8afd5452d4991daf1d896d13bccfac405d48265cc4d425d6b9a978e225a',
      counts: { allowed: 21423, refused: 34251 },
    },
    modifiers: {
      digest:
        'd7b233a800f1659c3318428ec72b6343d4d9999023e71abb1fb36ac01462eec7',
      counts: { changed: 21139, unchanged: 34535 },
    },
    'mora-scope': {
      digest:
        'd367294ab0d5827d8effdf7965575404e7f3d14c1de19c13b611ad30a6529ff0',
      counts: { unchanged: 13993, changed: 3059 },
    },
    total: {
      digest:
        '394543cb1429f4084a13be933f3abb78647483d46c4f7640391676ee4281cda3',
      counts: {
        changed: 24198,
        unchanged: 48528,
        allowed: 21423,
        refused: 34251,
      },
    },
  },
  liquescence: {
    liquescence: {
      digest:
        '84f4236af925351473834e5f72f9a02b4b24b9cbf31d54b5a90ebd40b0103608',
      counts: { unchanged: 7221, changed: 174 },
    },
  },
  entry: {
    entry: {
      digest:
        '3d407cf6a3db7e9ed41761de710bae6c74b3f55eda32fbf1227a9252c155a8e7',
      counts: { changed: 546 },
    },
  },
  paste: {
    paste: {
      digest:
        'a4aff12d39f6ff9349c5129160f4670c01cb179bde9e19372c36445261ce6171',
      counts: { pasted: 7308 },
    },
  },
};
