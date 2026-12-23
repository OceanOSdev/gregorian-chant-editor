import { beforeAll, describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type NoteGroup,
} from '../domain/chant-document';
import { inSwitchState } from '../domain/open-groups-test-support';
import {
  deepFreeze,
  documentOf,
  sign,
} from '../commands/structural-neume-test-support';
import type { NeumeGeometry } from '../layout/neume-geometry';

// Structural editing controls, PR 2 (plan, sections 3.2, 3.3, 4, 5.2, 5.3
// and 9.1): mid-group insertion through Note entry. The boundary is a group
// and a right-hand anchor by identity (null is the end); availability is
// only the command's pitch-independent rejections; every candidate is the
// command itself, at commit too. Both switch states run the same cases.

async function modules() {
  return {
    ...(await import('./structural-edit-availability')),
    ...(await import('./editor-session')),
    ...(await import('./selection')),
    ...(await import('../interaction/incremental-note-entry')),
    ...(await import('../layout/layout-chant')),
    ...(await import('../commands/insert-note-in-neume')),
    ...(await import('../domain/neume')),
  };
}
type Modules = Awaited<ReturnType<typeof modules>>;
type Session = ReturnType<Modules['createEditorSession']>;
let off: Modules;
let on: Modules;
beforeAll(async () => {
  off = await inSwitchState(false, modules);
  on = await inSwitchState(true, modules);
});
const states = [
  ['inactive', () => off],
  ['active', () => on],
] as const;

function n(id: string, position: number, marks: Partial<ChantNote> = {}) {
  return { id, staffPosition: staffPosition(position), ...marks };
}
function group(
  id: string,
  notes: readonly ChantNote[],
  liquescence?: NoteGroup['liquescence'],
): NoteGroup {
  const [first, ...rest] = notes;
  if (!first) throw new Error('empty');
  return {
    id,
    notes: [first, ...rest],
    ...(liquescence ? { liquescence } : {}),
  };
}
const at = (id: string, positions: readonly number[]) =>
  group(
    id,
    positions.map((position, index) => n(`${id}-${index}`, position)),
  );

// C clef on line 3: B is staff position 3, never used unless named.
const fixtures: Record<string, ChantDocument> = {
  torculus: documentOf([at('g', [0, 1, 0])]),
  puncta: documentOf([at('p', [0]), at('q', [1])]),
  liquescent: documentOf([
    at('p', [1]),
    group('g', [n('g-0', 2), n('g-1', 4)], 'diminutive'),
  ]),
  syllable: documentOf([at('l', [0]), at('r', [1, 2])], {
    syllables: [
      { id: 's0', text: 'A', startsAtNeumeId: 'l', boundaryBefore: 'word' },
      {
        id: 's1',
        text: 'men',
        startsAtNeumeId: 'r',
        boundaryBefore: 'continuation',
      },
    ],
  }),
  'accidental placement': documentOf([at('g', [1]), group('r', [n('b', 3)])], {
    accidentals: [sign('s', 'flat', 'b', 'g-0')],
  }),
  'authored notation': documentOf([
    group('l', [n('a', 2, { mora: 1 })]),
    at('r', [0, 1]),
  ]),
};

/** `pre | g | owner`, the O7 fixture: a long group, marks and a placed flat. */
function long(length: number): ChantDocument {
  return deepFreeze(
    documentOf(
      [
        at('pre', [1]),
        group(
          'g',
          Array.from({ length }, (_, i) =>
            n(`g${i}`, i % 3, {
              ...(i % 5 === 0 ? { episema: true as const } : {}),
              ...(i % 7 === 3 ? { verticalEpisema: true as const } : {}),
            }),
          ),
        ),
        at('owner', [3]),
      ],
      { accidentals: [sign('flat', 'flat', 'owner-0', 'pre-0')] },
    ),
  );
}

const reduce = (
  m: Modules,
  state: Session,
  action: Parameters<Modules['reduceEditorSession']>[1],
) => m.reduceEditorSession(state, action);

function selected(m: Modules, document: ChantDocument, noteId: string) {
  return reduce(m, m.createEditorSession(document), {
    type: 'select',
    selection: m.selectNote(noteId),
  });
}

function startAction(
  m: Modules,
  document: ChantDocument,
  noteId: string,
  placement: 'before' | 'after',
) {
  const found = m.findNote(document, noteId);
  if (!found) throw new Error(`No note ${noteId}`);
  return {
    type: 'start-insertion' as const,
    noteId,
    groupId: found.neume.id,
    placement,
    beforeNoteId:
      placement === 'before'
        ? noteId
        : (found.neume.notes[found.noteIndex + 1]?.id ?? null),
  };
}

function inserting(
  m: Modules,
  document: ChantDocument,
  noteId: string,
  placement: 'before' | 'after',
) {
  const state = selected(m, document, noteId);
  return reduce(m, state, startAction(m, document, noteId, placement));
}

function entryOf(state: Session) {
  if (!state.noteEntry) throw new Error('Note entry must be active');
  return state.noteEntry;
}

/** The placement Enter dispatches for the entry as shown, at `pitch`. */
function place(
  m: Modules,
  state: Session,
  pitch: number,
  id: string,
  next = false,
) {
  const shown = { ...entryOf(state), pitch: staffPosition(pitch) };
  const document = state.history.present;
  return {
    type: 'entry-place' as const,
    shown,
    next,
    target: m.resolveEntryTarget(
      document,
      m.layoutChant(document),
      shown,
      next,
    ),
    ids: { groupId: next ? 'group-' + id : '', noteId: id },
  };
}
const insert = (m: Modules, state: Session, pitch: number, id: string) =>
  reduce(m, state, place(m, state, pitch, id));
const notesOf = (state: Session, groupId: string) =>
  state.history.present.neumes
    .find((candidate) => candidate.id === groupId)
    ?.notes.map((note) => note.id);
const undo = (m: Modules, state: Session) =>
  reduce(m, state, { type: 'history', direction: 'undo', focusedNoteId: null });
const redo = (m: Modules, state: Session) =>
  reduce(m, state, { type: 'history', direction: 'redo', focusedNoteId: null });

describe('pitch-independent insertion availability (plan, section 5.2)', () => {
  const pitches = [-1, 0, 1, 2, 3, 4, 5, 6, 7];
  /** Every boundary of the group at every sampled pitch, by the command. */
  function outcomes(m: Modules, document: ChantDocument, groupId: string) {
    const notes = m.findNeume(document, groupId)?.neume.notes ?? [];
    return [...notes.map((note) => note.id), null].flatMap((beforeNoteId) =>
      pitches.map(
        (pitch) =>
          m.insertNoteInNeumeResult(document, groupId, beforeNoteId, {
            id: 'sampled-note',
            staffPosition: staffPosition(pitch),
          }).rejection,
      ),
    );
  }
  const cases = (): [string, ChantDocument][] => [
    ...Object.entries(fixtures),
    ['46 notes', long(46)],
    ['254 notes', long(254)],
    ['255 notes', long(255)],
  ];

  it.each(states)(
    'with open groups %s, reports only codes that every pitch and boundary share',
    (_, get) => {
      const m = get();
      const reported = new Set<string>();
      for (const [name, document] of cases()) {
        for (const neume of document.neumes) {
          const found = m.computeInsertionUnavailability(document, neume.id);
          const all = outcomes(m, document, neume.id);
          if (found) {
            reported.add(found.rejection);
            expect(
              m.pitchIndependentInsertionRejections.has(found.rejection),
              name,
            ).toBe(true);
            expect(new Set(all), `${name} ${neume.id}`).toEqual(
              new Set([found.rejection]),
            );
            expect(found.message).toBe(
              m.insertionRejectionMessage(found.rejection),
            );
          } else {
            for (const rejection of all)
              expect(
                rejection === null ||
                  !m.pitchIndependentInsertionRejections.has(rejection),
                `${name} ${neume.id}: ${rejection}`,
              ).toBe(true);
          }
        }
      }
      expect(reported.has('liquescence')).toBe(true);
      if (m === on) expect(reported.has('technical-limit')).toBe(true);
      expect(
        m.computeInsertionUnavailability(fixtures.torculus, 'gone'),
      ).toEqual({
        rejection: 'missing-target',
        message: 'This note could not be inserted. Try again.',
      });
    },
  );

  it('keeps the buttons enabled when the starting pitch is rejected (inactive)', () => {
    const m = off;
    const document = fixtures.torculus;
    // Before g-1 at g-1's own pitch: 0 1 1 0, no named figure.
    expect(
      m.insertNoteInNeumeResult(document, 'g', 'g-1', {
        id: 'x',
        staffPosition: staffPosition(1),
      }).rejection,
    ).toBe('unsupported-contour');
    expect(m.insertionUnavailability(document, 'g')).toBeNull();
    const state = inserting(m, document, 'g-1', 'before');
    expect(state.activeTool.kind).toBe('note-entry');
    expect(entryOf(state).pitch).toBe(1);
    const preview = m.previewNoteEntry(
      document,
      m.layoutChant(document),
      entryOf(state),
      false,
    );
    expect(preview?.geometry).toBeNull();
    expect(preview?.message).toBe(
      'That pitch here would not form a supported neume. Try another pitch or position.',
    );
    const refused = insert(m, state, 1, 'x');
    expect(refused.history).toBe(state.history);
    expect(entryOf(refused).feedback).toBe(preview?.message);
    expect(entryOf(refused).insertion).toEqual(entryOf(state).insertion);
  });

  it('memoizes on the document and group', () => {
    const document = fixtures.liquescent;
    const first = off.insertionUnavailability(document, 'g');
    expect(first?.message).toBe(
      'A note cannot be inserted into a liquescent neume.',
    );
    expect(off.insertionUnavailability(document, 'g')).toBe(first);
    expect(off.insertionUnavailability({ ...document }, 'g')).not.toBe(first);
  });
});

describe.each(states)('insertion with open groups %s', (_, get) => {
  it('arms Note entry at the boundary without an edit, and says where', () => {
    const m = get();
    const document = deepFreeze(fixtures.torculus);
    const before = inserting(m, document, 'g-1', 'before');
    expect(before.activeTool).toEqual({ kind: 'note-entry' });
    expect(entryOf(before).insertion).toEqual({
      groupId: 'g',
      beforeNoteId: 'g-1',
    });
    expect(entryOf(before).pitch).toBe(1);
    expect(before.history.present).toBe(document);
    expect(before.history.past).toHaveLength(0);
    expect(before.selection).toEqual(m.selectNote('g-1'));
    expect(before.focusRequest).toEqual({ kind: 'note-entry' });
    expect(before.announcement.text).toBe(
      'Inserting into the torculus before note 2. Up and Down choose the pitch, Enter places it, Escape ends.',
    );
    const after = inserting(m, document, 'g-1', 'after');
    expect(entryOf(after).insertion?.beforeNoteId).toBe('g-2');
    const end = inserting(m, document, 'g-2', 'after');
    expect(entryOf(end).insertion?.beforeNoteId).toBeNull();
    expect(end.announcement.text).toMatch(
      /^Inserting into the torculus after note 3\./,
    );
  });

  it('refuses a stale or unavailable request in the panel, and ignores incompatible modes', () => {
    const m = get();
    const document = fixtures.torculus;
    const state = selected(m, document, 'g-0');
    const stale = reduce(m, state, startAction(m, document, 'g-1', 'before'));
    expect(stale.activeTool.kind).toBe('select');
    expect(stale.noteFormError).toBe(
      'This note could not be inserted. Try again.',
    );
    const wrongBoundary = reduce(m, state, {
      ...startAction(m, document, 'g-0', 'after'),
      beforeNoteId: 'g-2',
    });
    expect(wrongBoundary.noteEntry).toBeUndefined();
    expect(wrongBoundary.noteFormErrorSequence).toBe(
      state.noteFormErrorSequence + 1,
    );

    const liquescent = selected(m, fixtures.liquescent, 'g-0');
    const refused = reduce(
      m,
      liquescent,
      startAction(m, fixtures.liquescent, 'g-0', 'after'),
    );
    expect(refused.noteEntry).toBeUndefined();
    expect(refused.history).toBe(liquescent.history);
    expect(refused.noteFormError).toBe(
      'A note cannot be inserted into a liquescent neume.',
    );

    const armed = reduce(m, state, {
      type: 'arm',
      tool: { kind: 'note-entry' },
    });
    expect(reduce(m, armed, startAction(m, document, 'g-0', 'before'))).toBe(
      armed,
    );
    const pending = {
      ...state,
      pendingHistory: { direction: 'undo' as const, focusedNoteId: null },
    };
    expect(reduce(m, pending, startAction(m, document, 'g-0', 'before'))).toBe(
      pending,
    );
  });

  it('inserts a run before one stable anchor in order, one history entry each', () => {
    const m = get();
    let state = inserting(m, fixtures.puncta, 'q-0', 'before');
    const authority = entryOf(state).authority;
    state = insert(m, state, 0, 'n1');
    expect(notesOf(state, 'q')).toEqual(['n1', 'q-0']);
    expect(state.announcement.text).toBe('podatus, 2 notes.');
    state = insert(m, state, 2, 'n2');
    expect(notesOf(state, 'q')).toEqual(['n1', 'n2', 'q-0']);
    expect(state.announcement.text).toBe('torculus, 3 notes.');
    expect(state.history.past).toHaveLength(2);
    expect(state.selection).toEqual(m.selectNote('n2'));
    expect(state.focusRequest).toEqual({ kind: 'placement', noteId: 'n2' });
    expect(entryOf(state).insertion).toEqual({
      groupId: 'q',
      beforeNoteId: 'q-0',
    });
    expect(entryOf(state).authority).toBe(authority);
    expect(state.history.present.neumes.map((g) => g.id)).toEqual(['p', 'q']);
  });

  it('applies queued placements at the same anchor in order', () => {
    const m = get();
    const state = inserting(m, fixtures.puncta, 'q-0', 'before');
    const first = place(m, state, 0, 'n1');
    const second = place(m, state, 2, 'n2');
    const done = reduce(m, reduce(m, state, first), second);
    expect(notesOf(done, 'q')).toEqual(['n1', 'n2', 'q-0']);
    expect(done.history.past).toHaveLength(2);
  });

  it('appends in order at the end of the group, keeping the insertion state', () => {
    const m = get();
    let state = inserting(m, fixtures.puncta, 'p-0', 'after');
    expect(entryOf(state).insertion?.beforeNoteId).toBeNull();
    state = insert(m, state, 2, 'e1');
    state = insert(m, state, 1, 'e2');
    expect(notesOf(state, 'p')).toEqual(['p-0', 'e1', 'e2']);
    expect(entryOf(state).insertion).toEqual({
      groupId: 'p',
      beforeNoteId: null,
    });
    expect(state.history.present.neumes).toHaveLength(2);
  });

  it('moves the boundary with Left and Right within the group, clamped, without history', () => {
    const m = get();
    let state = inserting(m, fixtures.torculus, 'g-1', 'before');
    const history = state.history;
    const key = (key: 'ArrowLeft' | 'ArrowRight' | 'ArrowUp') =>
      reduce(m, state, {
        type: 'entry-key',
        authority: entryOf(state).authority,
        key,
      });
    const stale = place(m, state, 1, 'stale');
    state = key('ArrowLeft');
    expect(entryOf(state).insertion?.beforeNoteId).toBe('g-0');
    expect(key('ArrowLeft')).toBe(state);
    // A placement shown before the move is stale and silent.
    expect(reduce(m, state, stale)).toBe(state);
    for (const expected of ['g-1', 'g-2', null]) {
      state = key('ArrowRight');
      expect(entryOf(state).insertion?.beforeNoteId).toBe(expected);
    }
    expect(state.announcement.text).toBe(
      'Inserting into the torculus after note 3. Staff position 1.',
    );
    expect(key('ArrowRight')).toBe(state);
    state = key('ArrowUp');
    expect(entryOf(state).pitch).toBe(2);
    expect(entryOf(state).insertion?.beforeNoteId).toBeNull();
    expect(state.history).toBe(history);
  });

  it('refuses every route that would start a group, with no edit', () => {
    const m = get();
    const state = inserting(m, fixtures.torculus, 'g-1', 'before');
    const message =
      'Inserting into a group. Press Escape to end insertion before starting a new group.';
    const shifted = reduce(m, state, place(m, state, 2, 'x', true));
    const next = reduce(m, state, {
      type: 'entry-next',
      authority: entryOf(state).authority,
    });
    for (const refused of [shifted, next]) {
      expect(refused.history).toBe(state.history);
      expect(entryOf(refused).feedback).toBe(message);
      expect(entryOf(refused).insertion).toEqual(entryOf(state).insertion);
      expect(entryOf(refused).nextGroup).toBe(false);
      expect(refused.announcement.text).toBe(message);
    }
  });

  it('one Escape ends insertion in Select on the last inserted note, or the anchor', () => {
    const m = get();
    const armed = inserting(m, fixtures.puncta, 'q-0', 'before');
    const ended = reduce(m, armed, { type: 'select-tool' });
    expect(ended.activeTool.kind).toBe('select');
    expect(ended.noteEntry).toBeUndefined();
    expect(ended.selection).toEqual(m.selectNote('q-0'));
    expect(ended.focusRequest).toEqual({ kind: 'note', noteId: 'q-0' });
    expect(ended.announcement.text).toBe('Insertion ended. Select tool.');
    const placed = insert(m, armed, 0, 'n1');
    const afterPlacing = reduce(m, placed, { type: 'select-tool' });
    expect(afterPlacing.selection).toEqual(m.selectNote('n1'));
    expect(afterPlacing.focusRequest).toEqual({ kind: 'note', noteId: 'n1' });
    // Arming Note entry afterwards, or while inserting, is ordinary entry.
    for (const from of [afterPlacing, placed]) {
      const ordinary = reduce(m, from, {
        type: 'arm',
        tool: { kind: 'note-entry' },
      });
      expect(ordinary.activeTool.kind).toBe('note-entry');
      expect(entryOf(ordinary).insertion).toBeUndefined();
    }
    const palette = reduce(m, placed, {
      type: 'arm',
      tool: { kind: 'place-punctum' },
    });
    expect(palette.noteEntry).toBeUndefined();
  });

  it('keeps the boundary across undo and redo while it is valid, with the redo branch intact', () => {
    const m = get();
    let state = inserting(m, fixtures.puncta, 'q-0', 'before');
    state = insert(m, state, 0, 'n1');
    state = insert(m, state, 2, 'n2');
    const undone = undo(m, state);
    expect(notesOf(undone, 'q')).toEqual(['n1', 'q-0']);
    expect(undone.activeTool.kind).toBe('note-entry');
    expect(entryOf(undone).insertion).toEqual({
      groupId: 'q',
      beforeNoteId: 'q-0',
    });
    expect(entryOf(undone).authority).not.toBe(entryOf(state).authority);
    // A note of the group stays selected: the last inserted that remains.
    expect(undone.selection).toEqual(m.selectNote('n1'));
    expect(undone.focusRequest).toEqual({ kind: 'note-entry' });
    // Moving the boundary or a rejected candidate keeps the redo branch.
    const moved = reduce(m, undone, {
      type: 'entry-key',
      authority: entryOf(undone).authority,
      key: 'ArrowLeft',
    });
    expect(moved.history).toBe(undone.history);
    const redone = redo(m, moved);
    expect(notesOf(redone, 'q')).toEqual(['n1', 'n2', 'q-0']);
    expect(entryOf(redone).insertion?.beforeNoteId).toBe('n1');
    expect(redone.selection).toEqual(m.selectNote('n2'));
    // Insertion continues at the recovered boundary.
    const continued = insert(m, redone, 1, 'n3');
    expect(continued.history.present).not.toBe(redone.history.present);
    expect(notesOf(continued, 'q')).toContain('n3');
  });

  it('ends in Select when undo removes the boundary, never in a start-group state', () => {
    const m = get();
    const document = fixtures.torculus;
    const split = reduce(m, selected(m, document, 'g-1'), {
      type: 'structural-edit',
      request: {
        operation: 'split',
        noteId: 'g-1',
        groupId: 'g',
        rightGroupId: 'right',
      },
      feedback: 'alert',
    });
    let state = reduce(
      m,
      split,
      startAction(m, split.history.present, 'g-1', 'after'),
    );
    expect(entryOf(state).insertion?.groupId).toBe('right');
    state = undo(m, state);
    expect(state.activeTool.kind).toBe('select');
    expect(state.noteEntry).toBeUndefined();
    expect(state.announcement.text).toBe(
      'Insertion ended: the insertion point no longer exists.',
    );
    expect(state.history.present).toBe(document);
    expect(state.selection).toEqual(m.selectNote('g-1'));
    expect(state.focusRequest).toEqual({ kind: 'note', noteId: 'g-1' });
  });

  it('follows an unrelated edit by the recovery rule', () => {
    const m = get();
    const state = inserting(m, fixtures.torculus, 'g-1', 'before');
    const renamed = reduce(m, state, {
      type: 'edit',
      edit: (document) => ({ ...document, title: 'Renamed' }),
    });
    expect(entryOf(renamed).insertion).toEqual(entryOf(state).insertion);
    expect(entryOf(renamed).authority).not.toBe(entryOf(state).authority);
    const removed = reduce(m, state, {
      type: 'edit',
      edit: (document) => ({ ...document, neumes: [at('h', [0])] }),
    });
    expect(removed.activeTool.kind).toBe('select');
    expect(removed.announcement.text).toBe(
      'Insertion ended: the insertion point no longer exists.',
    );
  });

  // L opens Lyrics for the active group; Shift+L chooses an anchor and
  // confirms it. Both return through the same bookmark.
  const handOff = (m: Modules, state: Session, path: 'L' | 'Shift+L') => {
    const authority = entryOf(state).authority;
    if (path === 'L')
      return reduce(m, state, {
        type: 'entry-lyrics',
        command: 'active',
        authority,
        groupId: 'r',
        newId: 'lyric-new',
      });
    const choosing = reduce(m, state, {
      type: 'entry-lyrics',
      command: 'choose',
      authority,
      groupId: 'r',
      newId: 'lyric-new',
    });
    expect(choosing.noteEntryLyricChoice).toEqual({ candidateId: 'r' });
    return reduce(m, choosing, {
      type: 'entry-lyrics',
      command: 'confirm',
      authority: entryOf(choosing).authority,
      neumeId: 'r',
      newId: 'lyric-new',
    });
  };
  const returned = (m: Modules, lyrics: Session) =>
    reduce(m, lyrics, { type: 'return-to-note-entry', newId: 'lyric-done' });
  const escape = (m: Modules, state: Session) =>
    reduce(m, state, { type: 'select-tool' });

  for (const path of ['L', 'Shift+L'] as const) {
    it(`hands off to Lyrics (${path}) and returns to the boundary and the selected note`, () => {
      const m = get();
      const state = inserting(m, fixtures.syllable, 'r-1', 'before');
      const lyrics = handOff(m, state, path);
      expect(lyrics.lyrics).not.toBeNull();
      expect(lyrics.noteEntryLyricReturn).toMatchObject({
        insertion: { groupId: 'r', beforeNoteId: 'r-1' },
        selectedNoteId: 'r-1',
      });
      const back = returned(m, lyrics);
      expect(back.activeTool.kind).toBe('note-entry');
      expect(entryOf(back).insertion).toEqual({
        groupId: 'r',
        beforeNoteId: 'r-1',
      });
      expect(entryOf(back).pitch).toBe(2);
      // Nothing was inserted: the originally selected note survives.
      expect(back.selection).toEqual(m.selectNote('r-1'));
      expect(back.focusRequest).toEqual({ kind: 'note-entry' });
      expect(back.history.past).toHaveLength(0);
      const ended = escape(m, back);
      expect(ended.activeTool.kind).toBe('select');
      expect(ended.selection).toEqual(m.selectNote('r-1'));
      expect(ended.focusRequest).toEqual({ kind: 'note', noteId: 'r-1' });
    });

    it(`keeps the last inserted note across a boundary move and a Lyrics handoff (${path})`, () => {
      const m = get();
      let state = inserting(m, fixtures.syllable, 'r-1', 'before');
      state = insert(m, state, 0, 'n1');
      expect(notesOf(state, 'r')).toEqual(['r-0', 'n1', 'r-1']);
      // The boundary moves to the end; the selection does not follow it.
      for (let i = 0; i < 2; i++)
        state = reduce(m, state, {
          type: 'entry-key',
          authority: entryOf(state).authority,
          key: 'ArrowRight',
        });
      expect(entryOf(state).insertion?.beforeNoteId).toBeNull();
      expect(state.selection).toEqual(m.selectNote('n1'));
      const back = returned(m, handOff(m, state, path));
      expect(entryOf(back).insertion).toEqual({
        groupId: 'r',
        beforeNoteId: null,
      });
      expect(back.selection).toEqual(m.selectNote('n1'));
      const ended = escape(m, back);
      expect(ended.selection).toEqual(m.selectNote('n1'));
      expect(ended.focusRequest).toEqual({ kind: 'note', noteId: 'n1' });
    });
  }

  it('recovers predictably when the selected note or the boundary is gone after Lyrics', () => {
    const m = get();
    const state = inserting(m, fixtures.syllable, 'r-1', 'before');
    const lyrics = handOff(m, state, 'L');
    const bookmark = (
      selectedNoteId: string | null,
      beforeNoteId: string | null,
    ) => ({
      ...lyrics,
      noteEntryLyricReturn: {
        groupId: 'r',
        pitch: staffPosition(2),
        insertion: { groupId: 'r', beforeNoteId },
        selectedNoteId,
      },
    });
    // The selected note is gone: the note before the boundary, else the anchor.
    const before = returned(m, bookmark('gone', 'r-1'));
    expect(entryOf(before).insertion?.beforeNoteId).toBe('r-1');
    expect(before.selection).toEqual(m.selectNote('r-0'));
    const anchor = returned(m, bookmark(null, 'r-0'));
    expect(anchor.selection).toEqual(m.selectNote('r-0'));
    // A selected note outside the group is not kept while inserting.
    const outside = returned(m, bookmark('l-0', null));
    expect(outside.selection).toEqual(m.selectNote('r-1'));
    // The boundary is gone: Select on the selected note while it remains.
    const lost = returned(m, bookmark('r-0', 'gone'));
    expect(lost.activeTool.kind).toBe('select');
    expect(lost.noteEntry).toBeUndefined();
    expect(lost.selection).toEqual(m.selectNote('r-0'));
    expect(lost.focusRequest).toEqual({ kind: 'note', noteId: 'r-0' });
    expect(lost.announcement.text).toMatch(
      /Insertion ended: the insertion point no longer exists\.$/,
    );
    // Both gone: no dangling selection.
    const both = returned(m, bookmark('gone', 'gone'));
    expect(both.activeTool.kind).toBe('select');
    expect(
      both.selection.kind === 'note' &&
        !m.findNote(both.history.present, both.selection.noteId),
    ).toBe(false);
  });

  it('keeps a valid selection when an unrelated history change restores another note', () => {
    const m = get();
    const document = deepFreeze(fixtures.torculus);
    // Delete g-2 by an edit, then insert after g-0, before g-1.
    const deleted = reduce(m, selected(m, document, 'g-0'), {
      type: 'edit',
      edit: (current) => ({
        ...current,
        neumes: [group('g', [n('g-0', 0), n('g-1', 1)])],
      }),
    });
    let state = reduce(
      m,
      deleted,
      startAction(m, deleted.history.present, 'g-0', 'after'),
    );
    expect(state.selection).toEqual(m.selectNote('g-0'));
    // Undo restores g-2, a note new to the document, but is no insertion.
    state = undo(m, state);
    expect(notesOf(state, 'g')).toEqual(['g-0', 'g-1', 'g-2']);
    expect(entryOf(state).insertion).toEqual({
      groupId: 'g',
      beforeNoteId: 'g-1',
    });
    expect(state.selection).toEqual(m.selectNote('g-0'));
    // Redo deletes it again: still g-0; and a redo adding two notes at once
    // is no insertion either.
    state = redo(m, state);
    expect(state.selection).toEqual(m.selectNote('g-0'));
    const grown = reduce(m, state, {
      type: 'edit',
      edit: (current) => ({
        ...current,
        neumes: [
          group('g', [n('g-0', 0), n('x1', 1), n('x2', 2), n('g-1', 1)]),
        ],
      }),
    });
    const regrown = redo(m, undo(m, grown));
    expect(notesOf(regrown, 'g')).toEqual(['g-0', 'x1', 'x2', 'g-1']);
    expect(regrown.selection).toEqual(m.selectNote('g-0'));
    expect(escape(m, regrown).selection).toEqual(m.selectNote('g-0'));
  });

  it('a redo of an actual insertion selects the note it restored', () => {
    const m = get();
    let state = inserting(m, fixtures.puncta, 'q-0', 'before');
    state = insert(m, state, 0, 'n1');
    state = insert(m, state, 2, 'n2');
    expect(notesOf(state, 'q')).toEqual(['n1', 'n2', 'q-0']);
    state = undo(m, undo(m, state));
    expect(notesOf(state, 'q')).toEqual(['q-0']);
    // Undo leaves no dangling selection: with no note before the boundary,
    // the anchor.
    expect(state.selection).toEqual(m.selectNote('q-0'));
    state = redo(m, state);
    expect(state.selection).toEqual(m.selectNote('n1'));
    state = redo(m, state);
    expect(state.selection).toEqual(m.selectNote('n2'));
    expect(escape(m, state).selection).toEqual(m.selectNote('n2'));
  });
});

/** Geometry relative to its own left edge and its staff. */
function normalized(
  geometry: Pick<NeumeGeometry, 'bounds' | 'notes' | 'ink' | 'advanceX'>,
  bottom: number,
) {
  const x = geometry.bounds.x;
  return {
    extent: [geometry.bounds.width, geometry.bounds.height, geometry.advanceX],
    anchors: geometry.notes.map((note) => [
      note.anchorX - x,
      note.anchorY - bottom,
    ]),
    ink: geometry.ink.map(({ kind, bounds }) => [
      kind,
      bounds.x - x,
      bounds.y - bottom,
      bounds.width,
      bounds.height,
    ]),
  };
}

describe.each(states)('insertion preview with open groups %s', (_, get) => {
  // Named figures, so both states admit them: before the first note of a
  // Clivis (a Torculus), between the notes of a Podatus (a Scandicus) and
  // after the last (a Torculus).
  it.each([
    ['first', documentOf([at('c', [2, 1])]), 'c-0', 'before', 0, 'torculus'],
    ['middle', documentOf([at('c', [0, 2])]), 'c-1', 'before', 1, 'scandicus'],
    ['last', documentOf([at('c', [0, 1])]), 'c-1', 'after', 0, 'torculus'],
  ] as const)(
    'at the %s boundary, agrees with the committed group',
    (_, document, noteId, placement, pitch, kind) => {
      const m = get();
      const state = inserting(m, document, noteId, placement);
      const layout = m.layoutChant(document);
      const entry = { ...entryOf(state), pitch: staffPosition(pitch) };
      const preview = m.previewNoteEntry(document, layout, entry, false);
      if (!preview?.geometry) throw new Error('Expected a candidate');
      expect(preview.caret).toBeTypeOf('number');
      expect(preview.message).toBeNull();
      const after = insert(m, state, pitch, 'new');
      const committed = m.layoutChant(after.history.present);
      const [system] = committed.systems;
      const placed = system?.neumes.find((neume) => neume.neumeId === 'c');
      if (!system || !placed) throw new Error('Expected the committed group');
      expect(m.neumeFigure(after.history.present.neumes[0])?.kind).toBe(kind);
      expect(
        normalized(preview.geometry, layout.systems[0].bottomStaffY),
      ).toEqual(normalized(placed, system.bottomStaffY));
      expect(preview.geometry.bounds.x).toBe(placed.bounds.x);
    },
  );
});

describe('long groups (active)', () => {
  it.each([46, 128])(
    'inserts before the middle and after the last of %i notes, keeping identities',
    (length) => {
      const m = on;
      const document = long(length);
      const middle = `g${Math.floor(length / 2)}`;
      let state = inserting(m, document, middle, 'before');
      state = insert(m, state, 1, 'm1');
      state = insert(m, state, 2, 'm2');
      const ids = document.neumes[1].notes.map((note) => note.id);
      const index = ids.indexOf(middle);
      expect(notesOf(state, 'g')).toEqual([
        ...ids.slice(0, index),
        'm1',
        'm2',
        ...ids.slice(index),
      ]);
      const notes = state.history.present.neumes[1].notes;
      for (const note of document.neumes[1].notes)
        expect(notes.find((candidate) => candidate.id === note.id)).toEqual(
          note,
        );
      expect(state.history.present.accidentals).toEqual(document.accidentals);
      expect(state.history.present.neumes[0]).toEqual(document.neumes[0]);
      expect(state.history.present.neumes[2]).toEqual(document.neumes[2]);

      let end = inserting(m, document, `g${length - 1}`, 'after');
      end = insert(m, end, 0, 'e1');
      end = insert(m, end, 1, 'e2');
      expect(notesOf(end, 'g')?.slice(-3)).toEqual([
        `g${length - 1}`,
        'e1',
        'e2',
      ]);
    },
  );

  it('accepts the 255th note and refuses the 256th, and disables insertion at 255', () => {
    const m = on;
    const full = long(255);
    expect(m.computeInsertionUnavailability(full, 'g')).toEqual({
      rejection: 'technical-limit',
      message:
        "This group has reached the editor's technical limit of 255 notes.",
    });
    const blocked = reduce(
      m,
      selected(m, full, 'g100'),
      startAction(m, full, 'g100', 'before'),
    );
    expect(blocked.noteEntry).toBeUndefined();
    expect(blocked.noteFormError).toBe(
      "This group has reached the editor's technical limit of 255 notes.",
    );

    const almost = long(254);
    let state = inserting(m, almost, 'g100', 'before');
    state = insert(m, state, 1, 'last');
    expect(notesOf(state, 'g')).toHaveLength(255);
    const history = state.history;
    const refused = insert(m, state, 2, 'over');
    expect(refused.history).toBe(history);
    expect(entryOf(refused).feedback).toBe(
      "This group has reached the editor's technical limit of 255 notes.",
    );
    expect(entryOf(refused).insertion).toEqual({
      groupId: 'g',
      beforeNoteId: 'g100',
    });
  });
});

describe('the pointer while inserting', () => {
  it('has no candidate outside the group’s system, and its click does nothing', () => {
    const m = off;
    const document = documentOf(
      Array.from({ length: 60 }, (_, index) => at(`p${index}`, [index % 3])),
    );
    const layout = m.layoutChant(document);
    expect(layout.systems.length).toBeGreaterThan(1);
    const [first, second] = layout.systems;
    const state = inserting(m, document, 'p0-0', 'after');
    const entry = entryOf(state);
    const x = first.neumes[0].bounds.x;
    const at2 = (bottom: number) => m.staffPositionY(staffPosition(2), bottom);
    const inside = { x, y: at2(first.bottomStaffY) };
    const outside = { x, y: at2(second.bottomStaffY) };
    expect(
      m.resolveEntryTarget(document, layout, entry, false, inside),
    ).toMatchObject({ kind: 'insert', groupId: 'p0', pitch: 2 });
    expect(
      m.resolveEntryTarget(document, layout, entry, false, outside),
    ).toBeNull();
    expect(
      m.previewNoteEntry(document, layout, entry, false, outside),
    ).toBeNull();
    const clicked = reduce(m, state, {
      type: 'entry-place',
      shown: entry,
      next: false,
      point: outside,
      target: null,
      displayed: { document, layout },
      ids: { groupId: '', noteId: 'x' },
    });
    expect(clicked).toBe(state);
  });
});
