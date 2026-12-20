import { beforeAll, describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type NoteGroup,
} from '../domain/chant-document';
import type { AccidentalLayout } from '../layout/layout-chant';
import { inSwitchState } from '../domain/open-groups-test-support';
import { documentOf } from '../commands/structural-neume-test-support';

// CN-5B-5: the editor surfaces of a group with no figure, in both switch
// states. Enabled, an unnamed group is named by its note count, its notes by
// number, and every control offers exactly what the shared domain rules
// allow. Disabled, nothing changes: no valid group lacks a figure.

async function modules() {
  return {
    ...(await import('../domain/neume')),
    ...(await import('../domain/mora')),
    ...(await import('../domain/note-forms')),
    ...(await import('../commands/update-note-modifiers')),
    ...(await import('../commands/move-note')),
    ...(await import('../commands/delete-note')),
    ...(await import('../playback/proofreading-performance')),
    ...(await import('../rendering/note-accessible-label')),
    ...(await import('../rendering/accidental-accessible-label')),
    ...(await import('./editor-session')),
  };
}
type Modules = Awaited<ReturnType<typeof modules>>;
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
    id: `${id}${index}`,
    staffPosition: staffPosition(position),
    ...marks[index],
  }));
  const [first, ...rest] = notes;
  if (!first) throw new Error('empty');
  return { id, notes: [first, ...rest] };
}

/** A 64-note unnamed group at 0, 1, 2, 0, 1, 2, … (no B). */
const long = (marks: Record<number, Partial<ChantNote>> = {}) =>
  group(
    'g',
    Array.from({ length: 64 }, (_, i) => i % 3),
    marks,
  );

describe('CN-5B-5 names and descriptions', () => {
  it('names an unnamed group by its note count and its notes by number', () => {
    for (const domain of [off, on]) {
      expect(domain.groupDisplayName(null, 12)).toBe('12-note group');
      expect(domain.getNoteAccessibleLabel(null, 0, 12)).toBe(
        'Select note 1 of 12-note group',
      );
      expect(domain.getNoteAccessibleLabel(null, 63, 64)).toBe(
        'Select note 64 of 64-note group',
      );
      expect(domain.getSelectedNeumeDescription(null, true, 64)).toBe(
        'Whole 64-note group selected. Arrow Up or Arrow Down moves it. Delete or Backspace removes it.',
      );
      expect(domain.getSelectedNeumeDescription(null, false, 64)).toBeNull();
      // Named figures keep their names.
      expect(domain.groupDisplayName('torculus', 3)).toBe('torculus');
      expect(domain.getNoteAccessibleLabel('torculus', 1, 3)).toBe(
        'Select second note of torculus',
      );
      expect(domain.groupDisplayName('climacus', 5)).toBe('five-note climacus');
    }
    expect(on.groupAppearanceName(long())).toBe('64-note group');
    expect(on.groupAppearanceName(group('t', [0, 1, 0]))).toBe('torculus');
  });

  it('names an accidental owner or anchor in an unnamed group as a group', () => {
    const context = (neumeKind: 'torculus' | null, neumeIndex: number) => ({
      noteId: 'x',
      noteIndex: 2,
      neumeId: 'n',
      neumeIndex,
      neumeKind,
    });
    const sign = (
      owner: ReturnType<typeof context>,
      placement: ReturnType<typeof context> | null,
    ) => ({ kind: 'flat', owner, placement }) as unknown as AccidentalLayout;
    expect(on.getAccidentalAccessibleLabel(sign(context(null, 3), null))).toBe(
      'Written B-flat, owned by note 3 of group 4, before owning neume',
    );
    expect(
      on.getAccidentalAccessibleLabel(
        sign(context('torculus', 4), context(null, 1)),
      ),
    ).toBe(
      'Written B-flat, owned by note 3 of torculus 5, above note 3 of group 2',
    );
  });

  it('locates a lyric anchor on an unnamed group only when it is valid', () => {
    const document = documentOf([group('t', [0, 1, 0]), long()]);
    expect(on.lyricAnchorLocation(document, 'g')).toBe(
      'Group 2, 64-note group',
    );
    expect(on.lyricAnchorLocation(document, 't')).toBe('Group 1, torculus');
    expect(off.lyricAnchorLocation(document, 'g')).toBe(
      'No lyric anchor selected',
    );
    expect(off.lyricAnchorLocation(document, 't')).toBe('Group 1, torculus');
  });
});

describe('CN-5B-5 control availability from the shared rules', () => {
  it('offers no form and a final-note mora only, on any note of an unnamed group', () => {
    for (const domain of [off, on]) {
      expect(domain.moraChoices(null, 64).map((c) => c.value)).toEqual([
        'none',
        'final',
      ]);
      for (let index = 0; index < 64; index++)
        expect(domain.allowedNoteForms(null, index, 64)).toEqual([]);
    }
    expect(on.groupMoraChoices(long()).map((c) => c.value)).toEqual([
      'none',
      'final',
    ]);
    // Disabled, an unnamed group is not valid and offers nothing.
    expect(off.groupMoraChoices(long())).toEqual([]);
    expect(off.groupMoraScope(long())).toBeNull();
    // A named figure's row, in both states, exactly as the table has it.
    for (const domain of [off, on])
      expect(domain.groupMoraChoices(group('t', [0, 1, 0]))).toEqual(
        domain.moraChoices('torculus', 3),
      );
  });

  it('reads and sets the mora scope of an unnamed group only when enabled', () => {
    const document = documentOf([long()]);
    expect(on.groupMoraScope(long())).toBe('none');
    const final = on.updateMoraScope(document, 'g', 'final');
    expect(final.neumes[0].notes[63].mora).toBe(1);
    expect(final.neumes[0].notes.filter((n) => n.mora)).toHaveLength(1);
    expect(on.groupMoraScope(final.neumes[0])).toBe('final');
    // The unnamed row has no other scope.
    for (const scope of ['final-two', 'first', 'both', 'sole'] as const)
      expect(on.updateMoraScope(document, 'g', scope)).toBe(document);
    expect(on.updateMoraScope(final, 'g', 'none')).toEqual(document);
    expect(off.updateMoraScope(document, 'g', 'final')).toBe(document);
  });

  it('applies note marks under the unnamed rules', () => {
    const document = documentOf([long()]);
    for (const index of [0, 31, 63]) {
      for (const kind of ['episema', 'verticalEpisema'] as const) {
        const marked = on.updateNoteModifiers(document, `g${index}`, {
          kind,
          value: true,
        });
        expect(marked.neumes[0].notes[index][kind]).toBe(true);
        expect(
          on.allowsNotePatch(document.neumes[0], index, { [kind]: true }),
        ).toBe(true);
      }
      expect(
        on.allowsNotePatch(document.neumes[0], index, { form: 'quilisma' }),
      ).toBe(false);
    }
    expect(
      on.updateNoteModifiers(document, 'g63', { kind: 'mora', value: 1 })
        .neumes[0].notes[63].mora,
    ).toBe(1);
    expect(
      on.updateNoteModifiers(document, 'g62', { kind: 'mora', value: 1 }),
    ).toBe(document);
    expect(
      off.updateNoteModifiers(document, 'g0', { kind: 'episema', value: true }),
    ).toBe(document);
  });
});

describe('CN-5B-5 playback', () => {
  it('plays every note of an unnamed group in order, lengthening the final mora', () => {
    const document = documentOf([
      group('t', [0, 1, 0]),
      long({ 63: { mora: 1 } }),
      group('p', [2]),
    ]);
    const result = on.interpretProofreadingPlayback(document);
    if (!result.ok) throw new Error(result.reason);
    const { notes } = result.performance;
    const expected = document.neumes.flatMap((n) => n.notes.map((x) => x.id));
    expect(notes.map((n) => n.noteId)).toEqual(expected);
    expect(notes).toHaveLength(3 + 64 + 1);
    const base = on.baseNoteSeconds;
    const lengths = notes.map((n) => n.durationSeconds / base);
    expect(lengths.filter((l) => l !== 1)).toEqual([2]);
    expect(lengths[3 + 63]).toBe(2);
    // Consecutive, with no gap: the long group is one run of events.
    for (let i = 1; i < notes.length; i++)
      expect(notes[i].startSeconds).toBeCloseTo(
        notes[i - 1].startSeconds + notes[i - 1].durationSeconds,
      );
    expect(result.performance.durationSeconds).toBeCloseTo((68 + 1) * base);
    expect(off.interpretProofreadingPlayback(document)).toEqual({
      ok: false,
      reason: 'invalid-score',
    });
  });

  it('plays a group at the technical limit, and refuses a non-final mora', () => {
    const at255 = documentOf([
      group(
        'g',
        Array.from({ length: 255 }, (_, i) => i % 5),
      ),
    ]);
    const result = on.interpretProofreadingPlayback(at255);
    expect(result.ok && result.performance.notes).toHaveLength(255);
    const interior = documentOf([long({ 10: { mora: 1 } })]);
    expect(on.interpretProofreadingPlayback(interior)).toEqual({
      ok: false,
      reason: 'invalid-score',
    });
  });

  it('plays named documents identically in both states', () => {
    const document = documentOf([
      group('t', [0, 1, 0], { 2: { mora: 1 } }),
      group('c', [3, 2]),
    ]);
    expect(on.interpretProofreadingPlayback(document)).toEqual(
      off.interpretProofreadingPlayback(document),
    );
  });
});

describe('CN-5B-5 session edits and announcements', () => {
  const edit = (
    domain: Modules,
    document: ChantDocument,
    action: Record<string, unknown>,
  ) =>
    domain.reduceEditorSession(domain.createEditorSession(document), {
      type: 'edit',
      ...action,
    } as Parameters<Modules['reduceEditorSession']>[1]);

  it('explains a note move that would turn an unnamed group into a named neume', () => {
    // 0, 1, 1 → 0, 1, 0 would be a Torculus: refused, with a reason.
    const document = documentOf([group('g', [0, 1, 1])]);
    const refused = edit(on, document, {
      noteMoveId: 'g2',
      noteMoveDelta: -1,
      edit: (d: ChantDocument) => on.moveNoteVerticallyResult(d, 'g2', -1),
    });
    expect(refused.history.present).toBe(document);
    expect(refused.announcement.text).toBe(
      'Edit rejected: moving this note would turn the group into a named neume. Select the whole group to move it.',
    );
    // 0, 0, 1, 3 → 0, 0, 1, 4 is still unnamed: moved, one history entry.
    const unnamed = documentOf([group('u', [0, 0, 1, 3])]);
    const moved = edit(on, unnamed, {
      noteMoveId: 'u3',
      noteMoveDelta: 1,
      edit: (d: ChantDocument) => on.moveNoteVerticallyResult(d, 'u3', 1),
    });
    expect(moved.history.present.neumes[0].notes[3].staffPosition).toBe(4);
    expect(on.neumeFigure(moved.history.present.neumes[0])).toBeNull();
    const undone = on.reduceEditorSession(moved, {
      type: 'history',
      direction: 'undo',
      focusedNoteId: null,
    });
    expect(undone.history.present).toBe(unnamed);
    // Disabled: the group is not valid, so no unnamed-group reason is given.
    const offRefused = edit(off, document, {
      noteMoveId: 'g2',
      noteMoveDelta: -1,
      edit: (d: ChantDocument) => off.moveNoteVerticallyResult(d, 'g2', -1),
    });
    expect(offRefused.history.present).toBe(document);
    expect(offRefused.announcement.text).toBe('');
  });

  it('deletes a note of an unnamed group, explains a refused deletion and undoes exactly', () => {
    const document = documentOf([group('g', [0, 0, 1, 3])]);
    const deleted = edit(on, document, {
      formDeletionNoteId: 'g3',
      edit: (d: ChantDocument) => on.deleteNoteResult(d, 'g3'),
    });
    expect(deleted.history.present.neumes[0].notes.map((n) => n.id)).toEqual([
      'g0',
      'g1',
      'g2',
    ]);
    expect(
      on.reduceEditorSession(deleted, {
        type: 'history',
        direction: 'undo',
        focusedNoteId: null,
      }).history.present,
    ).toBe(document);
    // 0, 1, 1 with a final mora: deleting the first note would leave a
    // Bistropha, which takes no mora. Refused, with the mark named.
    const marked = documentOf([group('m', [0, 1, 1], { 2: { mora: 1 } })]);
    const refused = edit(on, marked, {
      formDeletionNoteId: 'm0',
      edit: (d: ChantDocument) => on.deleteNoteResult(d, 'm0'),
    });
    expect(refused.history.present).toBe(marked);
    expect(refused.announcement.text).toBe(
      'Edit rejected: a mark on a remaining note is not available on the shorter group. Remove it before deleting this note, or delete the whole group.',
    );
    const offRefused = edit(off, marked, {
      formDeletionNoteId: 'm0',
      edit: (d: ChantDocument) => off.deleteNoteResult(d, 'm0'),
    });
    expect(offRefused.announcement.text).toBe('');
  });
  it('names a staff-range refusal of an unnamed-group move, not a named figure', () => {
    // 0, 0, 1, max: raising the last note leaves the safe integers. The
    // command refuses for that reason alone (lowering it is accepted).
    const max = Number.MAX_SAFE_INTEGER;
    const document = documentOf([group('g', [0, 0, 1, max])]);
    expect(on.neumeFigure(document.neumes[0])).toBeNull();
    expect(on.noteMoveRefusal(document, 'g3', 1)).toBe('staff-range');
    expect(on.noteMoveRefusal(document, 'g3', -1)).toBeNull();
    const refused = edit(on, document, {
      noteMoveId: 'g3',
      noteMoveDelta: 1,
      edit: (d: ChantDocument) => on.moveNoteVerticallyResult(d, 'g3', 1),
    });
    expect(refused.history.present).toBe(document);
    expect(refused.announcement.text).toBe(
      'Edit rejected: the note is already at the furthest supported staff position in this direction.',
    );
    // The lower bound, likewise.
    const low = documentOf([group('l', [-max, -max + 2, -max + 2, 0])]);
    expect(on.neumeFigure(low.neumes[0])).toBeNull();
    expect(on.noteMoveRefusal(low, 'l0', -1)).toBe('staff-range');
    expect(
      edit(on, low, {
        noteMoveId: 'l0',
        noteMoveDelta: -1,
        edit: (d: ChantDocument) => on.moveNoteVerticallyResult(d, 'l0', -1),
      }).announcement.text,
    ).toBe(
      'Edit rejected: the note is already at the furthest supported staff position in this direction.',
    );
  });

  it('gives the general explanation when an unnamed-group move refusal has no known cause', () => {
    const document = documentOf([group('g', [0, 1, 1])]);
    // Without the direction, the cause is unknown: no named figure is claimed.
    const undirected = edit(on, document, {
      noteMoveId: 'g2',
      edit: (d: ChantDocument) => on.moveNoteVerticallyResult(d, 'g2', -1),
    });
    expect(undirected.history.present).toBe(document);
    expect(undirected.announcement.text).toBe(
      'Edit rejected: this note cannot be moved in this direction.',
    );
    // A refusal the move command does not make (the edit returns its input
    // for a move the command accepts) is not attributed to a named figure.
    const unnamed = documentOf([group('u', [0, 0, 1, 3])]);
    expect(on.noteMoveRefusal(unnamed, 'u3', 1)).toBeNull();
    expect(
      edit(on, unnamed, {
        noteMoveId: 'u3',
        noteMoveDelta: 1,
        edit: (d: ChantDocument) => d,
      }).announcement.text,
    ).toBe('Edit rejected: this note cannot be moved in this direction.');
  });

  it('claims a refused deletion was caused by a mark only when the survivors reject one', () => {
    // 0, 0, 1, 3: deleting the last note leaves 0, 0, 1, which the domain
    // accepts. An edit that nevertheless returns the input gets the general
    // explanation, not the mark explanation.
    const document = documentOf([group('g', [0, 0, 1, 3])]);
    const refused = edit(on, document, {
      formDeletionNoteId: 'g3',
      edit: (d: ChantDocument) => d,
    });
    expect(refused.history.present).toBe(document);
    expect(refused.announcement.text).toBe(
      'Edit rejected: this note cannot be deleted from the group. Delete the whole group instead.',
    );
  });
});
