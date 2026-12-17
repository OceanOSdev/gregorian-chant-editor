import { describe, expect, it } from 'vitest';
import { classifyContour } from '../domain/classify-contour';
import {
  blankDocument,
  decodeDocument,
  encodeDocument,
} from '../persistence/native-document';
import {
  previewNoteEntry,
  resolveEntryActivation,
  resolveEntryTarget,
  resolveEntryPlacement,
  sameEntryPlacement,
  type EntryAction,
  type NoteEntry,
} from '../interaction/incremental-note-entry';
import { layoutChant, staffPositionY } from '../layout/layout-chant';
import { deriveScoreOrder } from '../domain/divisions';
import { staffPosition, type NoteGroup } from '../domain/chant-document';
import { documentOf, sign } from '../commands/structural-neume-test-support';
import {
  buildNeumeGeometry,
  geometryKindFor,
  type NeumeGeometry,
} from '../layout/neume-geometry';
import { neumeFigure } from '../domain/neume';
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

describe('review regressions', () => {
  it('rejects a queued Shift-start presented at a different ready slot', () => {
    const document = blankDocument();
    document.neumes = [
      {
        id: 'existing',
        notes: [{ id: 'existing-note', staffPosition: staffPosition(2) }],
      },
    ];
    const ready = arm(createEditorSession(document));
    const endStart = place(ready, 2, 'queued', true);
    const layout = layoutChant(document);
    const system = layout.systems[0];
    const point = { x: system.neumes[0].bounds.x, y: system.bottomStaffY - 20 };
    const first = place(ready, 2, 'first');
    const started = reduceEditorSession(ready, {
      ...first,
      point,
      target: resolveEntryTarget(document, layout, first.shown, false, point),
    });
    expect(started.history.present.neumes[0].id).toBe('group-first');
    expect(reduceEditorSession(started, endStart).history).toBe(
      started.history,
    );
  });

  it('advances rapid Shift-starts at the same boundary and rejects a retired source', () => {
    const active = accept(arm(), 2, 'source');
    const first = place(active, 3, 'one', true);
    const second = place(active, 4, 'two', true);
    const next = reduceEditorSession(active, first);
    const rapid = reduceEditorSession(next, second);
    expect(rapid.history.present.neumes.map((group) => group.id)).toEqual([
      'group-source',
      'group-one',
      'group-two',
    ]);

    const retired = documentOf(next.history.present.neumes.slice(1));
    expect(
      resolveEntryActivation(
        retired,
        layoutChant(retired),
        entry(next),
        second,
      ),
    ).toBeNull();
  });

  it('coalesces equivalent pointer positions while distinguishing pitch and boundary', () => {
    const active = accept(accept(arm(), 4, 'high'), 2, 'low');
    const document = active.history.present;
    const layout = layoutChant(document);
    const system = layout.systems[0];
    const point = {
      x: system.staffLines[0].x1 + 2,
      y: staffPositionY(staffPosition(3), system.bottomStaffY),
    };
    const resolve = (x: number, y: number, next = false) =>
      resolveEntryPlacement(document, layout, entry(active), next, { x, y });
    const porrectus = resolve(point.x, point.y);
    expect(porrectus?.target.kind).toBe('append');
    expect(
      sameEntryPlacement(porrectus, resolve(point.x + 4, point.y + 1)),
    ).toBe(true);
    expect(sameEntryPlacement(porrectus, resolve(point.x, point.y - 10))).toBe(
      false,
    );
    expect(sameEntryPlacement(porrectus, resolve(point.x, point.y, true))).toBe(
      false,
    );

    const fixture = documentOf([
      {
        id: 'one',
        notes: [{ id: 'one-note', staffPosition: staffPosition(2) }],
      },
      {
        id: 'two',
        notes: [{ id: 'two-note', staffPosition: staffPosition(2) }],
      },
    ]);
    const ready = arm(createEditorSession(fixture));
    const readyLayout = layoutChant(fixture);
    const [first, second] = readyLayout.systems[0].neumes;
    const firstSlot = resolveEntryPlacement(
      fixture,
      readyLayout,
      entry(ready),
      false,
      {
        x: first.bounds.x,
        y: point.y,
      },
    );
    const secondSlot = resolveEntryPlacement(
      fixture,
      readyLayout,
      entry(ready),
      false,
      {
        x: second.bounds.x,
        y: point.y,
      },
    );
    expect(firstSlot?.target.kind).toBe('start');
    expect(secondSlot?.target.kind).toBe('start');
    expect(sameEntryPlacement(firstSlot, secondSlot)).toBe(false);
  });

  it('contains the complete append ghost and agrees with committed geometry after wrapping', () => {
    const before = edgeEntry();
    const layout = layoutChant(before.history.present);
    const shown = { ...entry(before), pitch: staffPosition(-1) };
    const preview = previewNoteEntry(
      before.history.present,
      layout,
      shown,
      false,
    );
    if (!preview?.geometry) throw new Error('Expected a Clivis candidate');
    const system = layout.systems[preview.systemIndex];
    const active = system.neumes.at(-1);
    if (!active) throw new Error('Expected an active group at the edge');
    const right = system.staffLines[0].x2;
    const geometry = preview.geometry;
    expect(active.bounds.x + geometry.bounds.width).toBeGreaterThan(right);
    expect(geometry.bounds.x + geometry.bounds.width).toBeLessThanOrEqual(
      right - 3,
    );

    const after = accept(before, -1, 'low');
    const placedSystem = layoutChant(after.history.present).systems.at(-1);
    const placed = placedSystem?.neumes.at(-1);
    const group = after.history.present.neumes.at(-1);
    const figure = group && neumeFigure(group);
    if (!placedSystem || !placed || !figure)
      throw new Error('Expected the committed Clivis');
    expect(placedSystem.index).toBeGreaterThan(system.index);
    expect(placed.neumeId).toBe(active.neumeId);
    expect(figure.notes.map((note) => note.staffPosition)).toEqual([7, -1]);
    expect(normalized(geometry, system.bottomStaffY)).toEqual(
      normalized(placed, placedSystem.bottomStaffY),
    );
    expect(geometry).toEqual(
      buildNeumeGeometry(
        geometryKindFor(figure),
        figure.notes.map((note) => note.staffPosition),
        geometry.bounds.x,
        system.bottomStaffY,
        figure.notes,
      ),
    );
  });

  it('rejects a pointer append queued on the old staff after the target wraps', () => {
    const active = edgeEntry();
    const document = active.history.present;
    const layout = layoutChant(document);
    const system = layout.systems[0];
    const point = {
      x: system.staffLines[0].x1,
      y: staffPositionY(staffPosition(7), system.bottomStaffY),
    };
    const queued = {
      ...place(active, 7, 'queued'),
      displayed: { document, layout },
      point,
      target: resolveEntryTarget(document, layout, entry(active), false, point),
    };
    expect(queued.target?.kind).toBe('append');
    const wrapped = accept(active, -1, 'low');
    expect(layoutChant(wrapped.history.present).systems).toHaveLength(2);
    const rejected = reduceEditorSession(wrapped, queued);
    expect(rejected.history).toBe(wrapped.history);
    expect(entry(rejected).groupId).toBe(entry(wrapped).groupId);
    expect(entry(rejected).feedback).toContain('no longer resolves');
    // The same pitch can be accepted from the new staff.
    const currentLayout = layoutChant(wrapped.history.present);
    const nextPoint = {
      ...point,
      y: staffPositionY(
        staffPosition(7),
        currentLayout.systems[1].bottomStaffY,
      ),
    };
    const fresh = {
      ...place(wrapped, 7, 'fresh'),
      point: nextPoint,
      target: resolveEntryTarget(
        wrapped.history.present,
        currentLayout,
        entry(wrapped),
        false,
        nextPoint,
      ),
    };
    expect(
      reduceEditorSession(wrapped, fresh).history.present.neumes.at(-1)?.notes,
    ).toHaveLength(3);
  });

  it('keeps the preview and commit rejected when an append invalidates a flat placement', () => {
    const document = documentOf(
      [
        {
          id: 'active',
          notes: [
            { id: 'g', staffPosition: staffPosition(1) },
            { id: 'c', staffPosition: staffPosition(4) },
          ],
        },
        { id: 'owner', notes: [{ id: 'b', staffPosition: staffPosition(3) }] },
      ],
      { accidentals: [sign('sign', 'flat', 'b', 'g')] },
    );
    // The command can encounter a valid protected group even though the UI
    // normally closes Note entry before exposing accidental authoring.
    const armed = arm(createEditorSession(document));
    const shown = {
      ...entry(armed),
      groupId: 'active',
      pitch: staffPosition(3),
    };
    const active = { ...armed, noteEntry: shown };
    const preview = previewNoteEntry(
      document,
      layoutChant(document),
      shown,
      false,
    );
    expect(preview?.geometry).toBeNull();
    expect(preview?.message).toContain('written accidental');
    const rejected = accept(active, 3, 'protected-b');
    expect(rejected.history).toBe(active.history);
    expect(entry(rejected).groupId).toBe('active');
    expect(entry(rejected).feedback).toBe(preview?.message);
  });
});

function edgeEntry() {
  const preceding = Array.from({ length: 11 }, (_, i): NoteGroup => ({
    id: 'p' + i,
    notes: [{ id: 'p-note' + i, staffPosition: staffPosition(2) }],
  }));
  return accept(arm(createEditorSession(documentOf(preceding))), 7, 'high');
}

function normalized(
  geometry: Pick<
    NeumeGeometry,
    'bounds' | 'notes' | 'ink' | 'advanceX' | 'lyricAnchorX'
  >,
  bottom: number,
) {
  const x = geometry.bounds.x;
  return {
    extent: [geometry.bounds.width, geometry.bounds.height, geometry.advanceX],
    lyric: geometry.lyricAnchorX - x,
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
