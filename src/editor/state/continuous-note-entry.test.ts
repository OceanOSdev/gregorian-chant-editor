import { beforeAll, describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type NoteGroup,
} from '../domain/chant-document';
import { inSwitchState } from '../domain/open-groups-test-support';
import { documentOf, sign } from '../commands/structural-neume-test-support';
import type { NeumeGeometry } from '../layout/neume-geometry';

// CN-5B-7: continuous note entry. The Note entry tool admits exactly what
// the domain admits, so the same code appends past five notes and through
// unnamed contours with open groups active, and keeps the CN-5A behaviour
// with them inactive. The tool reads no switch of its own.

async function modules() {
  return {
    ...(await import('./editor-session')),
    ...(await import('../interaction/incremental-note-entry')),
    ...(await import('../layout/layout-chant')),
    ...(await import('../domain/neume')),
    ...(await import('../domain/accidentals')),
    ...(await import('../commands/delete-note')),
    ...(await import('../commands/insert-note-in-neume')),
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

function group(
  id: string,
  positions: readonly number[],
  marks: Record<number, Partial<ChantNote>> = {},
): NoteGroup {
  const notes = positions.map((position, index): ChantNote => ({
    id: `${id}-${index}`,
    staffPosition: staffPosition(position),
    ...marks[index],
  }));
  const [first, ...rest] = notes;
  if (!first) throw new Error('empty');
  return { id, notes: [first, ...rest] };
}

/** `length` notes cycling 0, 1, 2 (no B, no named figure past three). */
const cycle = (length: number) =>
  Array.from({ length }, (_, index) => index % 3);

function arm(m: Modules, document: ChantDocument, groupId?: string): Session {
  const armed = m.reduceEditorSession(m.createEditorSession(document), {
    type: 'arm',
    tool: { kind: 'note-entry' },
  });
  if (!groupId) return armed;
  const noteEntry = entryOf(armed);
  return { ...armed, noteEntry: { ...noteEntry, groupId } };
}

function entryOf(state: Session) {
  if (!state.noteEntry) throw new Error('Note entry must be active');
  return state.noteEntry;
}

function place(
  m: Modules,
  state: Session,
  pitch: number,
  id: string,
  next = false,
) {
  const shown = { ...entryOf(state), pitch: staffPosition(pitch) };
  return {
    type: 'entry-place' as const,
    shown,
    next,
    target: m.resolveEntryTarget(
      state.history.present,
      m.layoutChant(state.history.present),
      shown,
      next,
    ),
    ids: { groupId: 'group-' + id, noteId: id },
  };
}

function accept(
  m: Modules,
  state: Session,
  pitch: number,
  id: string,
  next = false,
) {
  return m.reduceEditorSession(state, place(m, state, pitch, id, next));
}

function previewOf(m: Modules, state: Session, pitch: number) {
  const document = state.history.present;
  return m.previewNoteEntry(
    document,
    m.layoutChant(document),
    { ...entryOf(state), pitch: staffPosition(pitch) },
    false,
  );
}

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

/** The preview for `pitch` equals the committed group's geometry. */
function expectPreviewMatchesCommit(
  m: Modules,
  state: Session,
  pitch: number,
  id: string,
) {
  const preview = previewOf(m, state, pitch);
  if (!preview?.geometry) throw new Error('Expected a candidate');
  const before = m.layoutChant(state.history.present);
  const after = accept(m, state, pitch, id);
  const layout = m.layoutChant(after.history.present);
  const groupId = entryOf(after).groupId;
  const system = layout.systems.find((candidate) =>
    candidate.neumes.some((neume) => neume.neumeId === groupId),
  );
  const placed = system?.neumes.find((neume) => neume.neumeId === groupId);
  if (!system || !placed) throw new Error('Expected the committed group');
  expect(
    normalized(
      preview.geometry,
      before.systems[preview.systemIndex].bottomStaffY,
    ),
  ).toEqual(normalized(placed, system.bottomStaffY));
  return after;
}

describe('continuous note entry, open groups inactive', () => {
  it('keeps the five-note restriction and its message', () => {
    let state = arm(off, documentOf([]));
    for (let pitch = 2; pitch <= 6; pitch++)
      state = accept(off, state, pitch, `n${pitch}`);
    const blocked = accept(off, state, 7, 'sixth');
    expect(blocked.history).toBe(state.history);
    expect(entryOf(blocked).feedback).toBe(
      'A group can hold up to five notes. Choose New group to continue.',
    );
    expect(previewOf(off, state, 7)?.geometry).toBeNull();
  });

  it('keeps refusing an unsupported contour with the figure message', () => {
    const state = accept(
      off,
      accept(off, arm(off, documentOf([])), 2, 'a'),
      4,
      'b',
    );
    const rejected = accept(off, state, 4, 'c');
    expect(rejected.history).toBe(state.history);
    expect(entryOf(rejected).feedback).toBe(
      'That pitch cannot extend this figure. Try another pitch or choose New group.',
    );
  });
});

describe('continuous note entry, open groups active', () => {
  it('extends one group past five notes and through unnamed contours', () => {
    let state = arm(on, documentOf([]));
    const pitches = [2, 4, 4, 3, 5, 1, 1, 6, 0, 2, 2, 3];
    pitches.forEach((pitch, index) => {
      const next = accept(on, state, pitch, `n${index}`);
      expect(next.history.present).not.toBe(state.history.present);
      expect(entryOf(next).feedback).toBeUndefined();
      state = next;
    });
    const [only] = state.history.present.neumes;
    expect(state.history.present.neumes).toHaveLength(1);
    expect(only.id).toBe('group-n0');
    expect(only.notes.map((note) => note.id)).toEqual(
      pitches.map((_, index) => `n${index}`),
    );
    expect(only.notes.map((note) => note.staffPosition)).toEqual(pitches);
    expect(on.neumeFigure(only)).toBeNull();
    expect(state.announcement.text).toBe('12-note group, 12 notes.');
  });

  it('commits one history entry per note and undoes and redoes them atomically', () => {
    let state = arm(on, documentOf([]));
    const presents: ChantDocument[] = [state.history.present];
    for (let index = 0; index < 8; index++) {
      state = accept(on, state, cycle(8)[index], `n${index}`);
      presents.push(state.history.present);
    }
    for (let index = 7; index >= 0; index--) {
      state = on.reduceEditorSession(state, {
        type: 'history',
        direction: 'undo',
        focusedNoteId: null,
      });
      expect(state.history.present).toBe(presents[index]);
    }
    for (let index = 1; index <= 8; index++) {
      state = on.reduceEditorSession(state, {
        type: 'history',
        direction: 'redo',
        focusedNoteId: null,
      });
      expect(state.history.present).toBe(presents[index]);
    }
  });

  it('starts another group only through New group or Shift', () => {
    let state = arm(on, documentOf([]));
    for (let index = 0; index < 7; index++)
      state = accept(on, state, cycle(7)[index], `a${index}`);
    const shifted = accept(on, state, 3, 'b0', true);
    expect(shifted.history.present.neumes.map((g) => g.notes.length)).toEqual([
      7, 1,
    ]);
    expect(shifted.announcement.text).toBe('New group. punctum, 1 note.');
    const armed = on.reduceEditorSession(shifted, {
      type: 'entry-next',
      authority: entryOf(shifted).authority,
    });
    const third = accept(on, armed, 4, 'c0');
    expect(third.history.present.neumes.map((g) => g.notes.length)).toEqual([
      7, 1, 1,
    ]);
  });

  it('keeps named figures named while they are entered', () => {
    let state = arm(on, documentOf([]));
    for (const [index, pitch] of [2, 3, 4].entries())
      state = accept(on, state, pitch, `s${index}`);
    expect(on.neumeFigure(state.history.present.neumes[0])?.kind).toBe(
      'scandicus',
    );
    expect(state.announcement.text).toBe('scandicus, 3 notes.');
  });

  it('agrees with the committed geometry for unnamed and long candidates', () => {
    let state = arm(on, documentOf([group('long', cycle(40))]), 'long');
    state = expectPreviewMatchesCommit(on, state, 6, 'x0');
    state = expectPreviewMatchesCommit(on, state, -1, 'x1');
    expectPreviewMatchesCommit(on, state, 4, 'x2');
  });

  it('preserves authored marks and refuses an append that would break them', () => {
    const marked = group('m', cycle(9), {
      0: { episema: true },
      4: { verticalEpisema: true },
    });
    expect(on.validateGroup(marked).rejection).toBeNull();
    const state = arm(on, documentOf([marked]), 'm');
    const after = accept(on, state, 5, 'added');
    const [grown] = after.history.present.neumes;
    expect(grown.notes.slice(0, 9)).toEqual(marked.notes);
    expect(grown.notes[9]).toEqual({ id: 'added', staffPosition: 5 });

    // A mora is allowed on an unnamed group's final note only, so moving it
    // off the end is refused, not dropped.
    const moraed = group('d', cycle(9), { 8: { mora: 1 } });
    expect(on.validateGroup(moraed).rejection).toBeNull();
    const final = arm(on, documentOf([moraed]), 'd');
    const refused = accept(on, final, 5, 'beyond');
    expect(refused.history).toBe(final.history);
    expect(entryOf(refused).feedback).toBe(
      'The existing notation prevents that extension. Try another pitch or choose New group.',
    );
    const preview = previewOf(on, final, 5);
    expect(preview?.geometry).toBeNull();
    expect(preview?.message).toBe(entryOf(refused).feedback);
  });

  it('keeps accidental ownership and effective pitch, or refuses unchanged', () => {
    const document = documentOf(
      [group('flat', [3, 1, 2, 0, 1, 2], {}), group('after', [3])],
      { accidentals: [sign('sign', 'flat', 'flat-0')] },
    );
    const before = on.resolveEffectivePitches(document);
    const state = arm(on, document, 'flat');
    const after = accept(on, state, 2, 'added');
    expect(after.history.present).not.toBe(document);
    expect(after.history.present.accidentals).toEqual(document.accidentals);
    const pitches = on.resolveEffectivePitches(after.history.present);
    const meaning = (
      pitch: ReturnType<Modules['resolveEffectivePitches']>,
      id: string,
    ) => {
      const effective = pitch?.get(id);
      return (
        effective && [
          effective.degree,
          effective.alteration,
          effective.sourceAccidentalId,
        ]
      );
    };
    for (const note of document.neumes.flatMap((g) => g.notes))
      expect(meaning(pitches, note.id)).toEqual(meaning(before, note.id));
    expect(meaning(pitches, 'after-0')).toEqual([-1, -1, 'sign']);

    // An append that would make the placed flat govern a different first B
    // is refused, not repaired.
    const protectedDoc = documentOf(
      [group('active', [1, 4]), group('owner', [3])],
      { accidentals: [sign('sign', 'flat', 'owner-0', 'active-0')] },
    );
    const guarded = arm(on, protectedDoc, 'active');
    const refused = accept(on, guarded, 3, 'protected');
    expect(refused.history).toBe(guarded.history);
    expect(entryOf(refused).feedback).toContain('written accidental');
  });
});

describe('the technical limit through Note entry', () => {
  const message =
    "This group has reached the editor's technical limit of 255 notes.";

  it('accepts the 255th note, then refuses unchanged with no candidate', () => {
    const state = arm(on, documentOf([group('g', cycle(254))]), 'g');
    const full = accept(on, state, 4, 'n255');
    expect(full.history.present.neumes[0].notes).toHaveLength(255);
    expect(full.history.present.neumes[0].id).toBe('g');

    const refused = accept(on, full, 5, 'n256');
    expect(refused.history).toBe(full.history);
    expect(entryOf(refused).feedback).toBe(message);
    expect(entryOf(refused).groupId).toBe('g');
    const preview = previewOf(on, full, 5);
    expect(preview?.geometry).toBeNull();
    expect(preview?.message).toBe(message);
  });

  it('allows exactly one further append after one deletion at the limit', () => {
    const document = documentOf([group('g', cycle(255))]);
    const deleted = on.deleteNote(document, 'g-100');
    expect(deleted.neumes[0].notes).toHaveLength(254);
    const state = arm(on, deleted, 'g');
    const appended = accept(on, state, 4, 'again');
    expect(appended.history.present.neumes[0].notes).toHaveLength(255);
    const refused = accept(on, appended, 4, 'over');
    expect(refused.history).toBe(appended.history);
    expect(entryOf(refused).feedback).toBe(message);
  });
});

// The CN-5B-7 review's accidental-placement observation. A flat placed
// above its own owner's note is not a valid placement (ADR 0021: the anchor
// must be in an earlier neume), so the document is invalid before any edit,
// and the insert command's final accidental check refuses it as
// `accidental-placement`, named or unnamed, in both switch states. With the
// anchor in an earlier group, an append keeps the sign and every pitch.
describe('accidental placement on append', () => {
  const selfAnchored = (positions: readonly number[]) =>
    documentOf([group('g', positions)], {
      accidentals: [sign('flat', 'flat', 'g-0', 'g-0')],
    });

  it.each([
    ['inactive', false, [3]],
    ['active', true, [3, 1, 2, 0, 1, 2]],
  ] as const)(
    'refuses an input whose flat is anchored on its own owner (%s)',
    (_, active, positions) => {
      const m = active ? on : off;
      const document = selfAnchored(positions);
      expect(m.hasValidAccidentals(document)).toBe(false);
      const result = m.insertNoteInNeumeResult(document, 'g', null, {
        id: 'added',
        staffPosition: staffPosition(2),
      });
      expect(result.rejection).toBe('accidental-placement');
      expect(result.document).toBe(document);
    },
  );

  it('keeps an earlier-anchored flat and every pitch across an unnamed append', () => {
    const document = documentOf(
      [group('active', [1, 4, 0, 2, 2, 1]), group('owner', [3])],
      { accidentals: [sign('flat', 'flat', 'owner-0', 'active-0')] },
    );
    expect(on.hasValidAccidentals(document)).toBe(true);
    const before = on.resolveEffectivePitches(document);
    const result = on.insertNoteInNeumeResult(document, 'active', null, {
      id: 'added',
      staffPosition: staffPosition(2),
    });
    expect(result.rejection).toBeNull();
    expect(result.document.accidentals).toBe(document.accidentals);
    const after = on.resolveEffectivePitches(result.document);
    for (const [id, pitch] of before ?? []) {
      expect(after?.get(id)?.degree).toBe(pitch.degree);
      expect(after?.get(id)?.alteration).toBe(pitch.alteration);
    }
    expect(after?.get('owner-0')?.sourceAccidentalId).toBe('flat');
  });
});
