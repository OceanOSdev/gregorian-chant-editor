import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
} from '../domain/chant-document';
import {
  bundledExamples,
  loadBundledExample,
} from '../examples/bundled-examples';
import { validateDocument } from '../persistence/native-document';
import {
  applyDocumentEdit,
  createDocumentHistory,
  redoDocumentEdit,
  undoDocumentEdit,
} from '../state/document-history';
import {
  reconcileSelection,
  selectNeume,
  selectNote,
  type EditorSelection,
} from '../state/selection';
import { deleteNote, deleteNoteResult } from './delete-note';
import {
  insertNoteInNeume,
  insertNoteInNeumeResult,
} from './insert-note-in-neume';
import { mergeNeumes, mergeNeumesResult } from './merge-neumes';
import { splitNeume, splitNeumeResult } from './split-neume';
import { isFreshId, type StructuralEditResult } from './structural-neume-edit';
import {
  canonicalJson,
  deepFreeze,
  documentOf,
  markedVariants,
  mergeWindow,
  oracleKind,
  persistsNatively,
  pitchWindow,
  sign,
  signatureRealizations,
  supportedSequences,
  fixtureAt,
  isUnnamedContour,
} from './structural-neume-test-support';
import { fixtureNeume, kindOf } from '../domain/neume-test-support';

const n = (id: string, position: number): ChantNote => ({
  id,
  staffPosition: staffPosition(position),
});
const fresh = (position: number, id = 'x') => ({
  id,
  staffPosition: staffPosition(position),
});
const group = (id: string, notes: readonly ChantNote[]) => {
  const kind = oracleKind(notes);
  if (!kind) throw new Error(`invalid test group ${id}`);
  return fixtureNeume(kind, id, notes);
};
const markKey = (notes: readonly ChantNote[]) =>
  notes
    .map((note) =>
      [
        note.form ?? '',
        note.mora ? 'm' : '',
        note.episema ? 'e' : '',
        note.verticalEpisema ? 'v' : '',
      ].join(''),
    )
    .join('|');

/**
 * Sources for the inverse and persistence sweeps: every T1 unmarked source
 * (CN-1b window) and every T2 marked realization.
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
  return [...unmarked, ...marked];
}

describe('structural commands: inverse-operation contract (level 2)', () => {
  const all = sources();

  // X1, a Bistropha middle insertion whose deletion was rejected, was
  // retired by ADR 0031 decision 5 (CN-5B-4, gate G-B): those cases now
  // restore d too, and are counted to show that the set is unchanged.
  it('deleteNote(insertNoteInNeume(d)) restores d, with no exception', () => {
    const failures: string[] = [];
    const x1 = new Map<string, number>();
    let accepted = 0;
    for (const source of all) {
      const document = documentOf([source]);
      const positions = source.notes.map((note) => note.staffPosition);
      for (let index = 0; index <= positions.length; index++)
        for (const position of new Set([...pitchWindow, ...positions])) {
          const result = insertNoteInNeumeResult(
            document,
            'g',
            source.notes[index]?.id ?? null,
            fresh(position),
          );
          // Since CN-5B-8 an unnamed result is accepted too. The inverse is
          // checked on the named results, the base's workload (the hosted
          // per-test budget); the unnamed inserts' inverse is covered by the
          // T3 accidental sweep and the command sweep's round trips.
          if (result.rejection) continue;
          const resultKind = kindOf(result.document.neumes[0]);
          if (!resultKind) continue;
          accepted++;
          const deleted = deleteNoteResult(result.document, 'x').document;
          const formerX1 =
            kindOf(source) === 'bistropha' &&
            index === 1 &&
            position !== positions[0];
          if (formerX1) x1.set(resultKind, (x1.get(resultKind) ?? 0) + 1);
          if (canonicalJson(deleted) === canonicalJson(document)) {
            if (deleted.neumes[0].notes.some((x, i) => x !== source.notes[i]))
              failures.push(
                `${kindOf(source)} +${position}@${index}: notes not reused`,
              );
            continue;
          }
          failures.push(
            `${kindOf(source)} +${position}@${index} → ${resultKind}`,
          );
        }
    }
    expect(failures).toEqual([]);
    // T1 and T2 sources, every position, every window pitch and every pitch
    // already in the source. The former X1 cases are the same 84.
    expect({ accepted, x1: Object.fromEntries(x1) }).toEqual({
      accepted: 9513,
      x1: { porrectus: 35, torculus: 49 },
    });
  });

  it('mergeNeumes(splitNeume(d)) restores d, with no exception', () => {
    const failures: string[] = [];
    let accepted = 0;
    for (const source of all) {
      const document = documentOf([source]);
      for (let boundary = 1; boundary < source.notes.length; boundary++) {
        const split = splitNeumeResult(
          document,
          'g',
          source.notes[boundary].id,
          'r',
        );
        if (split.rejection) continue;
        accepted++;
        const merged = mergeNeumes(split.document, 'g', 'r');
        if (
          canonicalJson(merged) !== canonicalJson(document) ||
          merged.neumes[0].notes.some((x, i) => x !== source.notes[i])
        )
          failures.push(`${kindOf(source)} /${boundary}`);
      }
    }
    expect(failures).toEqual([]);
    // Every accepted T1 split (5,502) and T2 split (1,283).
    expect(accepted).toBe(6785);
  });

  it('splitNeume(mergeNeumes(d)) restores d over T1 pairs, with no exception', () => {
    const failures: string[] = [];
    const operands = supportedSequences(mergeWindow, [1, 2, 3, 4]);
    let accepted = 0;
    for (const left of operands)
      for (const right of operands) {
        if (left.length + right.length > 5) continue;
        const document = documentOf([
          fixtureAt('l', left),
          fixtureAt('r', right),
        ]);
        const merged = mergeNeumesResult(document, 'l', 'r');
        if (merged.rejection) continue;
        // As for insertion: an unnamed merge restores d too, counted apart.
        if (kindOf(merged.document.neumes[0])) accepted++;
        const back = splitNeume(merged.document, 'l', 'r-0', 'r');
        if (canonicalJson(back) !== canonicalJson(document))
          failures.push(`${left.join(',')} + ${right.join(',')}`);
      }
    expect(failures).toEqual([]);
    expect(accepted).toBe(1134);
  });
});

describe('structural commands: named asymmetries', () => {
  // Formerly X1 (the deletion back was rejected); retired by ADR 0031
  // decision 5 (CN-5B-4, gate G-B).
  it('a Bistropha middle insertion is deleted back to the Bistropha; undo is the inverse', () => {
    for (const [position, kind] of [
      [5, 'torculus'],
      [1, 'porrectus'],
    ] as const) {
      const document = documentOf([group('g', [n('a', 3), n('b', 3)])]);
      const inserted = insertNoteInNeume(document, 'g', 'b', fresh(position));
      expect(kindOf(inserted.neumes[0])).toBe(kind);
      expect(inserted.neumes[0].notes.map((x) => x.id)).toEqual([
        'a',
        'x',
        'b',
      ]);
      expect(deleteNote(inserted, 'x')).toEqual(document);
      expect(deleteNote(inserted, 'x').neumes[0].notes).toEqual(
        document.neumes[0].notes,
      );
      const history = applyDocumentEdit(createDocumentHistory(document), (d) =>
        insertNoteInNeume(d, 'g', 'b', fresh(position)),
      );
      expect(undoDocumentEdit(history).present).toBe(document);
    }
    // Repeated-note insertions do round-trip (D1).
    for (const [notes, kind] of [
      [[n('a', 3)], 'bistropha'],
      [[n('a', 3), n('b', 3)], 'tristropha'],
    ] as const) {
      const document = documentOf([group('g', notes)]);
      const inserted = insertNoteInNeume(document, 'g', null, fresh(3));
      expect(kindOf(inserted.neumes[0])).toBe(kind);
      expect(deleteNote(inserted, 'x')).toEqual(document);
    }
  });

  // A4 (C clef on line 3): B = 3, G = 1.
  const a4 = () => {
    const first = sign('s0', 'flat', 'b0');
    const redundant = sign('s1', 'flat', 'b2');
    return documentOf(
      [
        group('z', [n('b0', 3)]),
        group('y', [n('g', 1)]),
        group('l', [n('b1', 3)]),
        group('r', [n('b2', 3)]),
      ],
      { accidentals: [first, redundant] },
    );
  };

  it('X2: split after a canonical owner move restores all but the owner', () => {
    const document = a4();
    const merged = mergeNeumes(document, 'l', 'r');
    expect(merged.accidentals[1]).toEqual({
      id: 's1',
      kind: 'flat',
      ownerNoteId: 'b1',
    });
    const back = splitNeume(merged, 'l', 'b2', 'r');
    expect(back).toEqual({
      ...document,
      accidentals: [
        document.accidentals[0],
        { ...document.accidentals[1], ownerNoteId: 'b1' },
      ],
    });
    expect(back.neumes.flatMap((x) => [...x.notes])).toEqual(
      document.neumes.flatMap((x) => [...x.notes]),
    );
  });

  it('D3 deletion consequence: the moved sign follows its new owner; undo restores', () => {
    const document = a4();
    const history = applyDocumentEdit(createDocumentHistory(document), (d) =>
      mergeNeumes(d, 'l', 'r'),
    );
    const merged = history.present;
    expect(deleteNote(merged, 'b1').accidentals.map((x) => x.id)).toEqual([
      's0',
    ]);
    expect(deleteNote(merged, 'b2').accidentals).toEqual(merged.accidentals);
    const undone = undoDocumentEdit(history);
    expect(undone.present).toBe(document);
    expect(undone.present.accidentals[1].ownerNoteId).toBe('b2');
    expect(undone.present.neumes.map((x) => x.id)).toContain('r');
  });
});

describe('structural commands: history (level 1)', () => {
  const base = () =>
    deepFreeze(
      documentOf([
        group('p', [n('p0', 1)]),
        group('g', [n('a', 0), n('b', 3)]),
        group('h', [n('c', 2)]),
      ]),
    );
  const operations: [
    string,
    (d: ChantDocument) => StructuralEditResult,
    (d: ChantDocument) => StructuralEditResult,
  ][] = [
    [
      'insert',
      (d) => insertNoteInNeumeResult(d, 'g', 'b', fresh(1)),
      // A duplicate note ID (the unison it used to test, 0 3 3, is an
      // unnamed group since CN-5B-8).
      (d) => insertNoteInNeumeResult(d, 'g', 'b', fresh(3, 'a')),
    ],
    [
      'split',
      (d) => splitNeumeResult(d, 'g', 'b', 'r'),
      (d) => splitNeumeResult(d, 'g', 'a', 'r'),
    ],
    [
      'merge',
      (d) => mergeNeumesResult(d, 'g', 'h'),
      (d) => mergeNeumesResult(d, 'p', 'h'),
    ],
  ];

  it.each(operations)(
    '%s: one entry per accept, the same history on reject, exact undo and redo',
    (_, accept, reject) => {
      const document = base();
      const history = createDocumentHistory(document);
      expect(reject(document).rejection).not.toBeNull();
      expect(applyDocumentEdit(history, (d) => reject(d).document)).toBe(
        history,
      );
      const after = accept(document);
      expect(after.rejection).toBeNull();
      const applied = applyDocumentEdit(history, (d) => accept(d).document);
      expect(applied.past).toEqual([document]);
      expect(applied.past[0]).toBe(document);
      const undone = undoDocumentEdit(applied);
      expect(undone.present).toBe(document);
      const redone = redoDocumentEdit(undone);
      expect(redone.present).toBe(applied.present);
      expect(redone.present).toEqual(after.document);
    },
  );
});

describe('structural commands: existing selection reconciliation', () => {
  const document = documentOf([
    group('l', [n('a', 0), n('b', 2)]),
    group('r', [n('c', 3), n('d', 1)]),
    group('q', [n('e', 4)]),
  ]);
  const survives = (after: ChantDocument, selection: EditorSelection) =>
    reconcileSelection(after, selection) === selection;

  it('insert keeps note and neume selections', () => {
    const after = insertNoteInNeume(document, 'l', null, fresh(4));
    expect(after).not.toBe(document);
    expect(survives(after, selectNote('a'))).toBe(true);
    expect(survives(after, selectNeume('l'))).toBe(true);
  });

  it('split keeps a selection of the source neume and of its notes', () => {
    const after = splitNeume(document, 'r', 'd', 'r2');
    expect(after).not.toBe(document);
    expect(survives(after, selectNeume('r'))).toBe(true);
    expect(survives(after, selectNote('d'))).toBe(true);
  });

  it('merge clears a selection of the retired neume but keeps its notes', () => {
    const after = mergeNeumes(document, 'l', 'r');
    expect(after).not.toBe(document);
    expect(reconcileSelection(after, selectNeume('r'))).toEqual({
      kind: 'none',
    });
    expect(survives(after, selectNote('c'))).toBe(true);
    expect(survives(after, selectNeume('l'))).toBe(true);
    const range = {
      kind: 'neume-range',
      anchorNeumeId: 'r',
      endpointNeumeId: 'q',
    } as const;
    expect(reconcileSelection(after, range)).toEqual({ kind: 'none' });
    const rangeToRight = {
      kind: 'neume-range',
      anchorNeumeId: 'l',
      endpointNeumeId: 'r',
    } as const;
    expect(reconcileSelection(after, rangeToRight)).toEqual({ kind: 'none' });
  });
});

describe('structural commands: document validity (test-only)', () => {
  it('one accepted result per (operation, source, result, marks) class persists as v11', () => {
    const classes = new Map<string, ChantDocument>();
    // The named results' classes, the base's workload (the hosted per-test
    // budget): since CN-5B-8 an unnamed result (`→ undefined`) is accepted
    // too, and every one round-trips as v11 in the command sweep.
    const record = (key: string, result: StructuralEditResult) => {
      if (
        !result.rejection &&
        !classes.has(key) &&
        result.document.neumes.every((g) => kindOf(g))
      )
        classes.set(key, result.document);
    };
    const all = sources();
    for (const source of all) {
      const document = documentOf([source]);
      const positions = source.notes.map((note) => note.staffPosition);
      for (let index = 0; index <= positions.length; index++)
        for (const position of new Set(
          positions.flatMap((p) => [p - 1, p, p + 1]),
        )) {
          const result = insertNoteInNeumeResult(
            document,
            'g',
            source.notes[index]?.id ?? null,
            fresh(position),
          );
          record(
            `insert ${kindOf(source)} ${markKey(source.notes)} → ${kindOf(result.document.neumes[0])}`,
            result,
          );
        }
      for (let boundary = 1; boundary < positions.length; boundary++) {
        const result = splitNeumeResult(
          document,
          'g',
          source.notes[boundary].id,
          'r',
        );
        record(
          `split ${kindOf(source)} ${markKey(source.notes)} → ${result.document.neumes.map((x) => kindOf(x)).join('+')}`,
          result,
        );
      }
    }
    for (const left of all)
      for (const right of supportedSequences(mergeWindow, [1, 2])) {
        if (left.notes.length + right.length > 5) continue;
        const document = documentOf([left, fixtureAt('r', right)]);
        const result = mergeNeumesResult(document, 'g', 'r');
        record(
          `merge ${kindOf(left)} ${markKey(left.notes)} + ${right.length} → ${kindOf(result.document.neumes[0])}`,
          result,
        );
      }
    const failures = [...classes]
      .filter(([, document]) => !persistsNatively(document))
      .map(([key]) => key);
    expect(failures).toEqual([]);
    expect(classes.size).toBe(2023);
  });
});

/**
 * Expected outcomes of every split boundary and adjacent merge, per bundled
 * example. Each example's test checks its own entry, so any one can run alone.
 */
const bundledOutcomes: Record<string, Record<string, number>> = {
  './blessing-at-the-end-of-Compline.chant.json': {
    'merge structural-boundary': 23,
  },
  './Canticle-of-Simeon.chant.json': {
    'merge structural-boundary': 116,
    'split accepted': 17,
  },
  './de-profundis-antiphon.chant.json': {
    'merge structural-boundary': 11,
    'split accepted': 2,
  },
  './Dies-Irae.chant.json': {
    'merge structural-boundary': 455,
    'merge unnamed contour': 1,
    'split accepted': 156,
  },
  './In-manus-tuas.chant.json': {
    'merge structural-boundary': 54,
    'split accepted': 14,
  },
  './Kyrie-XI.chant.json': {
    'merge authored-notation': 1,
    'merge structural-boundary': 26,
    'merge unnamed contour': 12,
    'split accepted': 42,
  },
  './pater-noster.chant.json': {
    'merge structural-boundary': 102,
    'split accepted': 8,
  },
  './Requiem-Aeternam-Graduale.chant.json': {
    'merge accepted': 13,
    'merge authored-notation': 17,
    'merge structural-boundary': 56,
    'merge unnamed contour': 54,
    'split accepted': 142,
    'split authored-notation': 7,
  },
  './salva-nos.chant.json': {
    'merge structural-boundary': 41,
    'split accepted': 10,
  },
  './Salve-Regina-Dominican.chant.json': {
    'merge accepted': 6,
    'merge accidental-placement': 1,
    'merge authored-notation': 1,
    'merge liquescence': 3,
    'merge structural-boundary': 128,
    'merge unnamed contour': 15,
    'split accepted': 115,
    'split liquescence': 6,
  },
  './Te-lucis-ante-terminum.chant.json': {
    'merge structural-boundary': 129,
    'split accepted': 3,
  },
};

describe('structural commands: bundled examples', () => {
  it('covers exactly the eleven bundled examples, with the recorded aggregate', () => {
    expect(bundledExamples.map(({ id }) => id).sort()).toEqual(
      Object.keys(bundledOutcomes).sort(),
    );
    expect(bundledExamples).toHaveLength(11);
    const total = new Map<string, number>();
    for (const outcomes of Object.values(bundledOutcomes))
      for (const [key, count] of Object.entries(outcomes))
        total.set(key, (total.get(key) ?? 0) + count);
    expect(Object.fromEntries([...total].sort())).toEqual({
      'merge accepted': 19,
      'merge accidental-placement': 1,
      'merge authored-notation': 19,
      'merge liquescence': 3,
      'merge structural-boundary': 1141,
      'merge unnamed contour': 82,
      'split accepted': 509,
      'split authored-notation': 7,
      'split liquescence': 6,
    });
  });

  // One test per example, each with its own tally. Atomicity on frozen
  // inputs is covered by the command suites; here one snapshot guards
  // against mutation, because freezing these large documents doubles the
  // sweep's cost.
  it.each(bundledExamples.map(({ id }) => id))(
    '%s: every split boundary and adjacent merge rejects with the input or passes validateDocument',
    (id) => {
      const failures: string[] = [];
      const tally = new Map<string, number>();
      const document = loadBundledExample(id);
      const pristine = canonicalJson(document);
      expect(isFreshId(document, 'cn2-sweep')).toBe(true);
      const check = (
        label: string,
        result: StructuralEditResult,
        notes?: readonly ChantNote[],
      ) => {
        // A merge past the structural and liquescence checks whose notes
        // form no figure was refused for its contour before CN-5B-8; those
        // keep one key, so the accepted tallies stand.
        const key =
          notes &&
          !['structural-boundary', 'liquescence'].includes(
            result.rejection ?? '',
          ) &&
          isUnnamedContour(notes)
            ? `${label.split(' ')[0]} unnamed contour`
            : `${label.split(' ')[0]} ${result.rejection ?? 'accepted'}`;
        tally.set(key, (tally.get(key) ?? 0) + 1);
        if (result.rejection) {
          if (result.document !== document)
            failures.push(`${label}: rejected with a new document`);
          return;
        }
        // The reader judges the result as written: native v11 (restated at
        // CN-5B-8 from the kind-bearing v10 wire form).
        try {
          validateDocument(JSON.parse(JSON.stringify(result.document)), 11);
        } catch (error) {
          failures.push(`${label}: ${String(error)}`);
        }
      };
      document.neumes.forEach((neume, index) => {
        neume.notes.forEach((note, k) => {
          if (k > 0)
            check(
              `split ${neume.id}/${k}`,
              splitNeumeResult(document, neume.id, note.id, 'cn2-sweep'),
            );
        });
        const next = document.neumes[index + 1];
        if (next)
          check(
            `merge ${neume.id}+${next.id}`,
            mergeNeumesResult(document, neume.id, next.id),
            [...neume.notes, ...next.notes],
          );
      });
      expect(failures).toEqual([]);
      expect(canonicalJson(document)).toBe(pristine);
      expect(Object.fromEntries([...tally].sort())).toEqual(
        bundledOutcomes[id],
      );
    },
  );
});
