import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type Neume,
  type NoteGroup,
} from '../domain/chant-document';
import { exampleDocument } from '../domain/example-document';
import { validateGroup } from '../domain/neume';
import { openGroupsActive } from '../domain/open-groups';
import { inSwitchState } from '../domain/open-groups-test-support';
import { fixtureNeume } from '../domain/neume-test-support';
import {
  bundledExamples,
  loadBundledExample,
} from '../examples/bundled-examples';
import { deleteNoteResult } from '../commands/delete-note';
import { preserveClefMelodyResult } from '../commands/edit-clef-change';
import { insertFigure, insertNeume } from '../commands/insert-neume';
import { insertNoteInNeumeResult } from '../commands/insert-note-in-neume';
import { mergeNeumesResult } from '../commands/merge-neumes';
import { moveNeumeVertically } from '../commands/move-neume';
import { moveNoteVertically } from '../commands/move-note';
import {
  copyMusicalPassage,
  pasteIdCount,
  pasteMusicalPassage,
  type MusicalClipboard,
} from '../commands/musical-passage-clipboard';
import { splitNeumeResult } from '../commands/split-neume';
import { updateNoteModifiers } from '../commands/update-note-modifiers';
import {
  deepFreeze,
  documentOf,
  persistsAtV10,
} from '../commands/structural-neume-test-support';
import { evaluateNoteEntry } from '../interaction/incremental-note-entry';
import { insertEditorNeume } from '../interaction/insert-editor-neume';
import {
  autosaveKey,
  BrowserDocument,
  type DocumentStorage,
} from '../persistence/browser-document';
import { decodeDocument, encodeDocument } from '../persistence/native-document';
import {
  applyDocumentEdit,
  createDocumentHistory,
  redoDocumentEdit,
  undoDocumentEdit,
} from './document-history';
import { selectNeume } from './selection';

// CN-5B plan, section 2: with the switch off, no document-ingress path can
// introduce a group with no named figure or more than five notes. The paths
// enumerated from the code: every command that builds or changes a group
// (insert, delete, split, merge, note and neume moves, marks, clef melody
// preservation, typed and palette insertion, paste), the Note entry tool and
// its preview (`renderNoteEntryPreview` evaluates with `evaluateNoteEntry`),
// file import, local-persistence hydration and autosave recovery, cross-tab
// updates (all through `decodeDocument` in `BrowserDocument`), the bundled
// examples and the initial example document, and undo and redo (which only
// replay documents the paths above produced). Each attempt is rejected and
// the document is unchanged. Persistence is untouched: the reader accepts v10
// figures only, and documents stay v10-expressible.

const n = (
  id: string,
  position: number,
  extra?: Partial<ChantNote>,
): ChantNote => ({
  id,
  staffPosition: staffPosition(position),
  ...extra,
});
const groupOf = (id: string, notes: readonly ChantNote[]): NoteGroup => {
  const [first, ...rest] = notes;
  if (!first) throw new Error('empty');
  return { id, notes: [first, ...rest] };
};
/** Unnamed: 0, 0, 1 (equal then rising) has no named figure. */
const unnamed = () => groupOf('u', [n('u0', 0), n('u1', 0), n('u2', 1)]);
const sixNotes = () =>
  groupOf(
    'six',
    [0, 1, 2, 3, 4, 5].map((p) => n(`six${p}`, p)),
  );
const overLimit = () =>
  groupOf(
    'big',
    Array.from({ length: 256 }, (_, i) => n(`big${i}`, i % 3)),
  );

/** Every group is a named figure of at most five notes. */
function onlyNamed(document: ChantDocument): boolean {
  return document.neumes.every(
    (group) => group.notes.length <= 5 && validateGroup(group).figure !== null,
  );
}

const podatus = fixtureNeume('podatus', 'p', [n('p0', 0), n('p1', 1)]);
const scandicus5 = fixtureNeume(
  'scandicus',
  's',
  [0, 1, 2, 3, 4].map((p) => n(`s${p}`, p)),
);
const resupinus = fixtureNeume('torculus-resupinus', 'r', [
  n('r0', 1),
  n('r1', 3),
  n('r2', 1),
  n('r3', 2),
]);
const scandicus3 = fixtureNeume('scandicus', 'c', [
  n('c0', 0),
  n('c1', 1),
  n('c2', 2),
]);
const base = deepFreeze(
  documentOf([podatus, scandicus5, resupinus, scandicus3]),
);

// Every application source file, as text, for the inventory check below.
const sources: Record<string, string> = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const production = Object.entries(sources).filter(
  ([path]) => !/\.test\.tsx?$|\.test-cases\.ts$|test-support\.ts$/.test(path),
);
const filesMatching = (pattern: RegExp) =>
  production
    .filter(([, text]) => pattern.test(text))
    .map(([path]) => path)
    .sort();

describe('CN-5B-4 disabled-state ingress', () => {
  it('the inventory below covers every file that writes groups or decodes a document', () => {
    // A tripwire for the review's ingress inventory (CN-5B-4 record,
    // section 5): any new production file that builds a document's
    // `neumes` or decodes a document fails here until it is reviewed.
    // Layout files name `neumes` in their own positioned output types.
    expect(filesMatching(/\bneumes:/)).toEqual([
      '/src/editor/commands/delete-neume.ts',
      '/src/editor/commands/delete-note.ts',
      '/src/editor/commands/edit-clef-change.ts',
      '/src/editor/commands/insert-neume.ts',
      '/src/editor/commands/insert-note-in-neume.ts',
      '/src/editor/commands/merge-neumes.ts',
      '/src/editor/commands/move-neume.ts',
      '/src/editor/commands/move-note.ts',
      '/src/editor/commands/musical-passage-clipboard.ts',
      '/src/editor/commands/split-neume.ts',
      '/src/editor/commands/update-neume-liquescence.ts',
      '/src/editor/commands/update-note-form.ts',
      '/src/editor/commands/update-note-modifiers.ts',
      '/src/editor/domain/chant-document.ts',
      '/src/editor/domain/example-document.ts',
      '/src/editor/domain/neume.ts',
      '/src/editor/layout/chant-layout-types.ts',
      '/src/editor/layout/horizontal-system-composition.ts',
      '/src/editor/layout/layout-chant.ts',
      '/src/editor/layout/system-layout-assembly.ts',
      '/src/editor/persistence/native-document.ts',
    ]);
    expect(filesMatching(/\bdecodeDocument\(/)).toEqual([
      '/src/editor/components/DocumentControls.tsx',
      '/src/editor/examples/bundled-examples.ts',
      '/src/editor/persistence/browser-document.ts',
      '/src/editor/persistence/native-document.ts',
    ]);
  });

  it('runs with the switch off, on documents of named figures only', () => {
    expect(openGroupsActive).toBe(false);
    expect(onlyNamed(base)).toBe(true);
    expect(persistsAtV10(base)).toBe(true);
  });

  it('structural commands refuse unnamed and over-length results', () => {
    const attempts = [
      // Podatus + an equal note: 0, 1, 1.
      insertNoteInNeumeResult(base, 'p', null, {
        id: 'x',
        staffPosition: staffPosition(1),
      }),
      // A sixth note on a five-note Scandicus.
      insertNoteInNeumeResult(base, 's', null, {
        id: 'x',
        staffPosition: staffPosition(5),
      }),
      // Podatus + Scandicus (5): seven notes.
      mergeNeumesResult(base, 'p', 's'),
      // Torculus resupinus + Scandicus (3): seven notes.
      mergeNeumesResult(base, 'r', 'c'),
    ];
    for (const result of attempts) {
      expect(result.document).toBe(base);
      expect(result.rejection).toBe('unsupported-contour');
    }
    // Deleting the second note of 1, 3, 1, 2 would leave 1, 1, 2. Deletion
    // reports a refused normalization as the unchanged document.
    expect(deleteNoteResult(base, 'r1').document).toBe(base);
    // A split of a named figure leaves named figures (no case opens, see
    // `open-domain-differential.test.ts`); the results stay named.
    for (const id of ['s1', 's2', 's3', 's4', 'r1', 'r2', 'r3'])
      expect(
        onlyNamed(
          splitNeumeResult(base, id.startsWith('s') ? 's' : 'r', id, 'new')
            .document,
        ),
      ).toBe(true);
  });

  it('pitch and mark edits never reclassify into an unnamed group', () => {
    // 0, 1, 2 with its middle note lowered would be 0, 0, 2.
    expect(moveNoteVertically(base, 'c1', -1)).toBe(base);
    for (const delta of [-1, 1, 7] as const)
      expect(onlyNamed(moveNeumeVertically(base, 'r', delta))).toBe(true);
    // A mora on a non-final note of a Torculus resupinus is refused.
    expect(updateNoteModifiers(base, 'r1', { kind: 'mora', value: 1 })).toBe(
      base,
    );
  });

  it('insertion refuses unnamed and over-length groups, by group, figure or palette tool', () => {
    for (const group of [unnamed(), sixNotes(), overLimit()])
      expect(insertNeume(base, group, 0)).toBe(base);
    // A figure tuple grown in place past five slots (a cast).
    const grown = {
      id: 'f',
      kind: 'scandicus',
      notes: [0, 1, 2, 3, 4, 5].map((p) => n(`f${p}`, p)),
    } as unknown as Neume;
    expect(insertFigure(base, grown, 0)).toBe(base);
    // A palette tool's pitches that do not form its figure.
    expect(
      insertEditorNeume(
        base,
        {
          kind: 'scandicus',
          staffPositions: [
            staffPosition(0),
            staffPosition(0),
            staffPosition(1),
          ],
          insertionIndex: 0,
          boundary: { beforeNeumeId: 'p', beforeDivisionId: null },
        },
        { neumeId: 't', noteIds: ['t0', 't1', 't2'] },
      ),
    ).toBe(base);
  });

  it('paste refuses an unnamed or over-length snapshot', () => {
    const copied = copyMusicalPassage(base, selectNeume('c'));
    if (!copied.clipboard) throw new Error('copy refused');
    const [event] = copied.clipboard.events;
    if (event?.type !== 'neume') throw new Error('no neume');
    const snapshot = (notes: readonly ChantNote[]): MusicalClipboard => ({
      ...copied.clipboard,
      noteCount: notes.length,
      events: [
        {
          type: 'neume',
          neume: {
            template: groupOf('', notes),
            pitches: notes.map((note) => ({
              degree: note.staffPosition,
              alteration: 0,
            })),
          },
        },
      ],
    });
    for (const notes of [unnamed().notes, sixNotes().notes]) {
      const clipboard = snapshot(notes);
      const ids = Array.from(
        { length: pasteIdCount(clipboard) },
        (_, i) => `q${i}`,
      );
      expect(
        pasteMusicalPassage(base, selectNeume('c'), clipboard, ids),
      ).toEqual({ document: null, rejection: { kind: 'invalid-music' } });
    }
  });

  it('clef melody preservation refuses a candidate with an unnamed group', () => {
    const candidate = { ...base, neumes: [...base.neumes, unnamed()] };
    expect(preserveClefMelodyResult(base, candidate)).toEqual({
      document: null,
      reason: 'invalid-candidate',
    });
  });

  it('the Note entry tool and its preview refuse an unnamed or sixth-note append', () => {
    for (const [groupId, pitch] of [
      ['p', 1],
      ['s', 5],
    ] as const) {
      const result = evaluateNoteEntry(
        base,
        { kind: 'append', groupId, pitch: staffPosition(pitch) },
        { groupId: 'e', noteId: 'e0' },
      );
      expect(result.ok).toBe(false);
    }
  });

  it('file import, hydration, autosave recovery and cross-tab updates refuse unnamed or long groups', () => {
    const text = (neume: unknown, version = 10) =>
      JSON.stringify({
        format: 'gregorian-chant-editor',
        version,
        document: {
          ...JSON.parse(encodeDocument(base)).document,
          neumes: [neume],
          syllables: [],
          accidentals: [],
          divisions: [],
          clefChanges: [],
        },
      });
    const wireNotes = (positions: readonly number[]) =>
      positions.map((p, i) => ({ id: `w${i}`, staffPosition: p }));
    const attempts = [
      // A stored kind that is not the figure of its notes.
      text({ id: 'w', kind: 'torculus', notes: wireNotes([0, 0, 1]) }),
      // Six notes under a five-note kind.
      text({
        id: 'w',
        kind: 'scandicus',
        notes: wireNotes([0, 1, 2, 3, 4, 5]),
      }),
      // A kind-less group record under v10.
      text({ id: 'w', notes: wireNotes([0, 0, 1]) }),
      // CN-5B-6: native v11, read in production, refuses with the switch off
      // an unnamed group, a six-note group and a group over the limit.
      text({ id: 'w', notes: wireNotes([0, 0, 1]) }, 11),
      text({ id: 'w', notes: wireNotes([0, 1, 2, 3, 4, 5]) }, 11),
      text(
        {
          id: 'w',
          notes: wireNotes(Array.from({ length: 256 }, (_, i) => i % 3)),
        },
        11,
      ),
    ];
    for (const attempt of attempts) {
      // File import (`DocumentControls`) and bundled examples decode here.
      expect(() => decodeDocument(attempt)).toThrow();
      // Hydration and autosave recovery: the cached text is not loaded.
      const storage: DocumentStorage = {
        getItem: (key) => (key === autosaveKey ? attempt : null),
        setItem: () => undefined,
      };
      const persistence = new BrowserDocument(() => storage);
      expect(persistence.load(base)).toBe(base);
      expect(persistence.needsRecovery).toBe(true);
      // A cross-tab write blocks this tab instead of loading anything.
      let stored: string | null = null;
      const shared: DocumentStorage = {
        getItem: () => stored,
        setItem: (_key, value) => {
          stored = value;
        },
      };
      const tab = new BrowserDocument(() => shared);
      expect(tab.load(base)).toBe(base);
      stored = attempt;
      tab.check();
      expect(tab.needsRecovery).toBe(true);
    }
    // The writer cannot write an unnamed group either.
    expect(() =>
      encodeDocument({ ...base, neumes: [...base.neumes, unnamed()] }),
    ).toThrow();
  });

  it('bundled examples and the initial document hold named figures only, at v10', () => {
    expect(bundledExamples.length).toBeGreaterThan(0);
    for (const { id } of bundledExamples) {
      const document = loadBundledExample(id);
      expect(onlyNamed(document)).toBe(true);
      expect(persistsAtV10(document)).toBe(true);
    }
    expect(onlyNamed(exampleDocument)).toBe(true);
  });

  it('undo and redo replay only documents the closed paths produced', () => {
    let history = createDocumentHistory(base);
    // Rejected ingress creates no entry.
    history = applyDocumentEdit(
      history,
      (d) =>
        insertNoteInNeumeResult(d, 'p', null, {
          id: 'x',
          staffPosition: staffPosition(1),
        }).document,
    );
    expect(history.past).toHaveLength(0);
    // Accepted edits, then undo and redo through all of them.
    history = applyDocumentEdit(
      history,
      (d) => deleteNoteResult(d, 's4').document,
    );
    history = applyDocumentEdit(history, (d) => moveNeumeVertically(d, 'c', 1));
    const seen = [history.present];
    while (history.past.length) {
      history = undoDocumentEdit(history);
      seen.push(history.present);
    }
    while (history.future.length) {
      history = redoDocumentEdit(history);
      seen.push(history.present);
    }
    for (const document of seen) {
      expect(onlyNamed(document)).toBe(true);
      expect(persistsAtV10(document)).toBe(true);
    }
  });

  it('the legacy reader refuses the same files with the switch on', async () => {
    // CN-5B-6 replaced this test's former writer expectation (the enabled
    // writer refused an unnamed group while persistence was v10 only): the
    // enabled writer now writes v11 (`native-v11.test.ts`).
    const enabled = await inSwitchState(
      true,
      () => import('../persistence/native-document'),
    );
    const sixNoteFile = JSON.stringify({
      format: 'gregorian-chant-editor',
      version: 10,
      document: {
        ...JSON.parse(encodeDocument(base)).document,
        neumes: [
          {
            id: 'w',
            kind: 'scandicus',
            notes: [0, 1, 2, 3, 4, 5].map((p, i) => ({
              id: `w${i}`,
              staffPosition: p,
            })),
          },
        ],
      },
    });
    expect(() => enabled.decodeDocument(sixNoteFile)).toThrow();
    expect(() =>
      enabled.decodeDocument(sixNoteFile.replace('"scandicus"', '"climacus"')),
    ).toThrow();
  });
});
