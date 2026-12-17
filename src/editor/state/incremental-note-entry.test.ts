import { describe, expect, it } from 'vitest';
import { classifyContour } from '../domain/classify-contour';
import {
  blankDocument,
  decodeDocument,
  encodeDocument,
} from '../persistence/native-document';
import {
  previewNoteEntry,
  resolveEntryTarget,
  type EntryAction,
  type NoteEntry,
} from '../interaction/incremental-note-entry';
import { layoutChant } from '../layout/layout-chant';
import { deriveScoreOrder } from '../domain/divisions';
import { staffPosition } from '../domain/chant-document';
import {
  createEditorSession,
  reduceEditorSession,
  type EditorSession,
} from './editor-session';

function arm(state = createEditorSession(blankDocument())) {
  return reduceEditorSession(state, {
    type: 'arm',
    tool: { kind: 'note-entry' },
  });
}

function entry(state: EditorSession): NoteEntry {
  if (!state.noteEntry) throw new Error('Note entry must be active');
  return state.noteEntry;
}

function place(
  state: EditorSession,
  pitch: number,
  id: string,
  next = false,
): Extract<EntryAction, { type: 'entry-place' }> {
  const shown = { ...entry(state), pitch: staffPosition(pitch) };
  return {
    type: 'entry-place',
    shown,
    next,
    target: resolveEntryTarget(
      state.history.present,
      layoutChant(state.history.present),
      shown,
      next,
    ),
    ids: { groupId: 'group-' + id, noteId: id },
  };
}

function accept(state: EditorSession, pitch: number, id: string, next = false) {
  return reduceEditorSession(state, place(state, pitch, id, next));
}

describe('incremental note entry', () => {
  const supported = [
    '',
    '+',
    '-',
    '=',
    '++',
    '--',
    '+-',
    '-+',
    '==',
    '+++',
    '---',
    '+--',
    '++-',
    '+-+',
    '-+-',
    '--+',
    '++++',
    '----',
    '+---',
  ];
  it.each(supported)(
    'commits each prefix of "%s" and round-trips v10',
    (signature) => {
      let state = arm();
      let pitch = 3;
      const pitches = [
        pitch,
        ...Array.from(signature, (direction) => {
          pitch += direction === '+' ? 1 : direction === '-' ? -1 : 0;
          return pitch;
        }),
      ];
      pitches.forEach((value, index) => {
        const shown = { ...entry(state), pitch: staffPosition(value) };
        const preview = previewNoteEntry(
          state.history.present,
          layoutChant(state.history.present),
          shown,
          false,
        );
        expect(preview?.geometry?.notes).toHaveLength(index + 1);
        state = accept(state, value, String(index));
        expect(state.history.past).toHaveLength(index + 1);
        const document = state.history.present;
        expect(document.neumes).toHaveLength(1);
        expect(document.neumes[0].id).toBe('group-0');
        expect(document.neumes[0].notes.map((note) => note.id)).toEqual(
          pitches.slice(0, index + 1).map((_, i) => String(i)),
        );
      });
      const encoded = encodeDocument(state.history.present);
      expect(JSON.parse(encoded).version).toBe(10);
      expect(JSON.parse(encoded).document.neumes[0].kind).toBe(
        classifyContour(state.history.present.neumes[0].notes),
      );
      expect(decodeDocument(encoded)).toEqual(state.history.present);
    },
  );

  it('distinguishes three rapid intents read before React renders', () => {
    const ready = arm();
    const first = place(ready, 2, 'a');
    const second = place(ready, 3, 'b');
    const next = place(ready, 3, 'c', true);
    const after = [first, second, next].reduce(reduceEditorSession, ready);
    expect(
      after.history.present.neumes.map((group) =>
        group.notes.map((note) => note.id),
      ),
    ).toEqual([['a', 'b'], ['c']]);
    expect(reduceEditorSession(after, second).history).toBe(after.history);
  });

  it('invalidates the queued sequence after a failed first pitch', () => {
    const ready = arm();
    const queued = place(ready, 2, 'queued');
    const failed = reduceEditorSession(ready, {
      ...place(ready, 2, 'failed'),
      target: null,
    });
    expect(failed.history).toBe(ready.history);
    expect(reduceEditorSession(failed, queued)).toBe(failed);
    expect(
      accept(failed, 2, 'retry').history.present.neumes[0].notes[0].id,
    ).toBe('retry');
  });

  it('keeps a rejected append, consumes New group once and leaves Undo/Redo ready', () => {
    const active = accept(accept(arm(), 2, 'a'), 4, 'b');
    const rejected = accept(active, 4, 'invalid');
    expect(rejected.history).toBe(active.history);
    expect(entry(rejected).feedback).toContain('cannot extend');
    const armed = reduceEditorSession(rejected, {
      type: 'entry-next',
      authority: entry(rejected).authority,
    });
    const first = place(armed, 4, 'c');
    const alreadyQueued = place(armed, 4, 'd');
    const created = reduceEditorSession(armed, first);
    expect(reduceEditorSession(created, alreadyQueued)).toBe(created);
    const stale = place(created, 3, 'stale');
    const undone = reduceEditorSession(created, {
      type: 'history',
      direction: 'undo',
      focusedNoteId: null,
    });
    const redone = reduceEditorSession(undone, {
      type: 'history',
      direction: 'redo',
      focusedNoteId: null,
    });
    expect(entry(undone).groupId).toBeNull();
    expect(entry(redone).groupId).toBeNull();
    expect(redone.history.present).toBe(created.history.present);
    expect(reduceEditorSession(redone, stale)).toBe(redone);
    expect(
      reduceEditorSession(
        arm(reduceEditorSession(created, { type: 'select-tool' })),
        stale,
      ).history,
    ).toBe(created.history);
  });

  it('starts at the explicit continuation before a clef and division', () => {
    const document = blankDocument();
    document.neumes = [
      {
        id: 'following',
        notes: [{ id: 'following-note', staffPosition: staffPosition(2) }],
      },
    ];
    document.divisions = [
      { id: 'division', kind: 'minima', beforeNeumeId: 'following' },
    ];
    document.clefChanges = [
      {
        id: 'clef',
        clef: { type: 'f', staffLine: 3 },
        beforeNeumeId: 'following',
        beforeDivisionId: 'division',
      },
    ];
    const state = arm(createEditorSession(document));
    const beforeClef = reduceEditorSession(state, {
      type: 'entry-key',
      authority: entry(state).authority,
      key: 'ArrowLeft',
    });
    const beforeDivision = reduceEditorSession(beforeClef, {
      type: 'entry-key',
      authority: entry(beforeClef).authority,
      key: 'ArrowLeft',
    });
    const atStart = reduceEditorSession(beforeDivision, {
      type: 'entry-key',
      authority: entry(beforeDivision).authority,
      key: 'ArrowLeft',
    });
    const first = accept(atStart, 2, 'first');
    const second = accept(first, 3, 'second', true);
    expect(
      deriveScoreOrder(second.history.present)?.map((item) => item.entity.id),
    ).toEqual(['group-first', 'group-second', 'clef', 'division', 'following']);
  });

  it('refuses the sixth pitch and starts another group only on explicit placement', () => {
    let state = arm();
    for (let pitch = 2; pitch <= 6; pitch++)
      state = accept(state, pitch, String(pitch));
    const blocked = accept(state, 7, 'sixth');
    expect(blocked.history).toBe(state.history);
    expect(entry(blocked).feedback).toContain('up to five');
    expect(
      accept(blocked, 7, 'next', true).history.present.neumes,
    ).toHaveLength(2);
  });
});
