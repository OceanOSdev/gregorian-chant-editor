import { beforeAll, describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type NoteGroup,
} from '../domain/chant-document';
import { inSwitchState } from '../domain/open-groups-test-support';
import { deepFreeze, documentOf, sign } from './structural-neume-test-support';

// CN-5B-7, owner decision 2 of the CN-5B-6 closeout (option B): split,
// merge and mid-group insertion have no editor control yet, so they are
// verified here, at the command level, at the evaluation lengths 46, 128 and
// 255, at the first, middle and last positions. This is command evidence,
// not evidence of a user-facing interaction.
//
// Each fixture is `pre | g | owner`: a long unnamed group `g` with authored
// episemata between a one-note group `pre` and a B in `owner`. A flat owned
// by that B is placed above `pre` (ADR 0021), so its span crosses `g` and
// every edit must keep the sign, its owner and placement, and every
// effective pitch, or be refused unchanged.

async function modules() {
  return {
    ...(await import('./insert-note-in-neume')),
    ...(await import('./split-neume')),
    ...(await import('./merge-neumes')),
    ...(await import('./delete-note')),
    ...(await import('./move-note')),
    ...(await import('./update-note-modifiers')),
    ...(await import('../domain/neume')),
    ...(await import('../domain/accidentals')),
    ...(await import('../state/document-history')),
  };
}
type Modules = Awaited<ReturnType<typeof modules>>;
let on: Modules;
beforeAll(async () => {
  on = await inSwitchState(true, modules);
});

const lengths = [46, 128, 255] as const;

/** Notes `${id}${start}` … at 0, 1, 2, … (no B), with episemata. */
function notes(id: string, length: number, start = 0): ChantNote[] {
  return Array.from({ length }, (_, offset): ChantNote => {
    const i = start + offset;
    return {
      id: `${id}${i}`,
      staffPosition: staffPosition(i % 3),
      ...(i % 5 === 0 ? { episema: true as const } : {}),
      ...(i % 7 === 3 ? { verticalEpisema: true as const } : {}),
    };
  });
}

function groupOf(id: string, list: readonly ChantNote[]): NoteGroup {
  const [first, ...rest] = list;
  if (!first) throw new Error('empty');
  return { id, notes: [first, ...rest] };
}

const flat = sign('flat', 'flat', 'owner0', 'pre0');

function fixture(groups: readonly NoteGroup[]): ChantDocument {
  return deepFreeze(
    documentOf(
      [
        groupOf('pre', [{ id: 'pre0', staffPosition: staffPosition(1) }]),
        ...groups,
        groupOf('owner', [{ id: 'owner0', staffPosition: staffPosition(3) }]),
      ],
      { accidentals: [flat] },
    ),
  );
}

const long = (length: number) => fixture([groupOf('g', notes('g', length))]);

/** First, middle and last note indexes of a group of `length`. */
const positions = (length: number) =>
  [
    ['first', 0],
    ['middle', Math.floor(length / 2)],
    ['last', length - 1],
  ] as const;

const allNotes = (document: ChantDocument) =>
  document.neumes.flatMap((group) => group.notes);

/**
 * The edit kept every authored note it did not touch as the same object,
 * so its ID and marks; kept the sign; kept every surviving note's effective
 * degree and alteration, the B still flat by that sign; left the document
 * valid; and is one undoable, redoable history step.
 */
function expectPreserved(
  before: ChantDocument,
  after: ChantDocument,
  touched: ReadonlySet<string> = new Set(),
) {
  expect(after).not.toBe(before);
  const kept = new Map(allNotes(after).map((note) => [note.id, note]));
  for (const note of allNotes(before))
    if (!touched.has(note.id) && kept.has(note.id))
      expect(kept.get(note.id)).toBe(note);
  expect(after.accidentals).toEqual([flat]);
  expect(on.hasValidAccidentals(after)).toBe(true);
  for (const group of after.neumes)
    expect(on.validateGroup(group).rejection).toBeNull();
  const was = on.resolveEffectivePitches(before);
  const now = on.resolveEffectivePitches(after);
  for (const [id, pitch] of was ?? []) {
    if (touched.has(id) || !now?.has(id)) continue;
    expect([now.get(id)?.degree, now.get(id)?.alteration]).toEqual([
      pitch.degree,
      pitch.alteration,
    ]);
  }
  expect(now?.get('owner0')?.sourceAccidentalId).toBe('flat');
  const history = on.applyDocumentEdit(
    on.createDocumentHistory(before),
    () => after,
  );
  const undone = on.undoDocumentEdit(history);
  expect(undone.present).toBe(before);
  expect(on.redoDocumentEdit(undone).present).toBe(after);
}

const group = (document: ChantDocument, id: string) =>
  document.neumes.find((candidate) => candidate.id === id);

describe.each(lengths)('a %i-note unnamed group', (length) => {
  const before = long(length);

  it.each(positions(length))('inserts a note before the %s note', (_, at) => {
    const target = group(before, 'g')?.notes[at];
    if (!target) throw new Error('missing');
    const result = on.insertNoteInNeumeResult(before, 'g', target.id, {
      id: 'new',
      staffPosition: staffPosition(1),
    });
    if (length === 255) {
      expect(result).toEqual({
        document: before,
        rejection: 'technical-limit',
      });
      expect(result.document).toBe(before);
      return;
    }
    expect(result.rejection).toBeNull();
    const grown = group(result.document, 'g');
    expect(grown?.notes).toHaveLength(length + 1);
    expect(grown?.notes[at]).toEqual({ id: 'new', staffPosition: 1 });
    expect(grown?.notes[at + 1]).toBe(target);
    expectPreserved(before, result.document);
  });

  it('appends at the end, or refuses at the limit', () => {
    const result = on.insertNoteInNeumeResult(before, 'g', null, {
      id: 'new',
      staffPosition: staffPosition(2),
    });
    if (length === 255) {
      expect(result.rejection).toBe('technical-limit');
      expect(result.document).toBe(before);
      return;
    }
    expect(group(result.document, 'g')?.notes.at(-1)?.id).toBe('new');
    expectPreserved(before, result.document);
  });

  it.each(positions(length))('deletes the %s note', (_, at) => {
    const target = group(before, 'g')?.notes[at];
    if (!target) throw new Error('missing');
    const result = on.deleteNoteResult(before, target.id);
    expect(result.rejection).toBeNull();
    const shrunk = group(result.document, 'g');
    expect(shrunk?.notes).toHaveLength(length - 1);
    expect(shrunk?.notes.some((note) => note.id === target.id)).toBe(false);
    expectPreserved(before, result.document);
  });

  it.each(positions(length))('moves the %s note', (_, at) => {
    const target = group(before, 'g')?.notes[at];
    if (!target) throw new Error('missing');
    // Stay below B, so the flat's span gains no B.
    const step = target.staffPosition === 2 ? -1 : 1;
    const result = on.moveNoteVerticallyResult(before, target.id, step);
    expect(result.rejection).toBeNull();
    const moved = group(result.document, 'g')?.notes[at];
    expect(moved?.id).toBe(target.id);
    expect(moved?.staffPosition).toBe(target.staffPosition + step);
    expect({ ...moved, staffPosition: target.staffPosition }).toEqual(target);
    expectPreserved(before, result.document, new Set([target.id]));
  });

  it.each(positions(length))(
    'sets and clears marks on the %s note',
    (_, at) => {
      const target = group(before, 'g')?.notes[at];
      if (!target) throw new Error('missing');
      for (const kind of ['episema', 'verticalEpisema'] as const) {
        const set = on.updateNoteModifiers(before, target.id, {
          kind,
          value: !target[kind],
        });
        expect(group(set, 'g')?.notes[at]?.[kind]).toBe(
          target[kind] ? undefined : true,
        );
        expectPreserved(before, set, new Set([target.id]));
        const restored = on.updateNoteModifiers(set, target.id, {
          kind,
          value: Boolean(target[kind]),
        });
        expect(group(restored, 'g')?.notes[at]).toEqual(target);
      }
      // A mora is allowed on an unnamed group's final note only.
      const mora = on.updateNoteModifiers(before, target.id, {
        kind: 'mora',
        value: 1,
      });
      if (at === length - 1) {
        expect(group(mora, 'g')?.notes[at]?.mora).toBe(1);
        expectPreserved(before, mora, new Set([target.id]));
      } else {
        expect(mora).toBe(before);
      }
    },
  );

  // Both ends: the first note split off (right part starts at note 1) and
  // the last note split off.
  it.each([
    ['first', 1],
    ['middle', Math.floor(length / 2)],
    ['last', length - 1],
  ] as const)('splits at the %s position', (_, at) => {
    const original = group(before, 'g');
    if (!original) throw new Error('missing');
    const result = on.splitNeumeResult(before, 'g', `g${at}`, 'h');
    expect(result.rejection).toBeNull();
    const left = group(result.document, 'g');
    const right = group(result.document, 'h');
    expect(left?.notes).toEqual(original.notes.slice(0, at));
    expect(right?.notes).toEqual(original.notes.slice(at));
    expect(result.document.neumes.map((g) => g.id)).toEqual([
      'pre',
      'g',
      'h',
      'owner',
    ]);
    expectPreserved(before, result.document);
  });

  it.each([
    ['first', 1],
    ['middle', Math.floor(length / 2)],
    ['last', length - 1],
  ] as const)('merges two groups joined at the %s position', (_, at) => {
    const parts = fixture([
      groupOf('g', notes('g', at)),
      groupOf('r', notes('g', length - at, at)),
    ]);
    const result = on.mergeNeumesResult(parts, 'g', 'r');
    expect(result.rejection).toBeNull();
    expect(result.document.neumes.map((g) => g.id)).toEqual([
      'pre',
      'g',
      'owner',
    ]);
    expect(group(result.document, 'g')?.notes).toEqual(
      group(long(length), 'g')?.notes,
    );
    expectPreserved(parts, result.document);

    if (length !== 255) return;
    // One note more than the limit, at the same join, is refused unchanged.
    const over = fixture([
      groupOf('g', notes('g', at)),
      groupOf('r', notes('g', length - at + 1, at)),
    ]);
    expect(on.mergeNeumesResult(over, 'g', 'r')).toEqual({
      document: over,
      rejection: 'technical-limit',
    });
  });
});

describe('the limit after one deletion', () => {
  it.each(positions(255))(
    'deleting the %s note of 255 admits exactly one insertion',
    (_, at) => {
      const full = long(255);
      const deleted = on.deleteNoteResult(full, `g${at}`).document;
      const refilled = on.insertNoteInNeumeResult(deleted, 'g', 'g10', {
        id: 'again',
        staffPosition: staffPosition(1),
      });
      expect(refilled.rejection).toBeNull();
      expect(group(refilled.document, 'g')?.notes).toHaveLength(255);
      expectPreserved(deleted, refilled.document);
      const over = on.insertNoteInNeumeResult(refilled.document, 'g', 'g10', {
        id: 'over',
        staffPosition: staffPosition(1),
      });
      expect(over.rejection).toBe('technical-limit');
      expect(over.document).toBe(refilled.document);
    },
  );
});
