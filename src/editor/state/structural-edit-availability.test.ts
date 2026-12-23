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

// Structural editing controls, PR 1 (plan, sections 3.1, 4, 5 and 9.1):
// split and merge from the selected note. Availability is the commands' own
// verdict, memoized on the document and note; the session revalidates every
// request against the latest document, selection and mode at commit. Both
// switch states run the same cases; the controls read no switch.

async function modules() {
  return {
    ...(await import('./structural-edit-availability')),
    ...(await import('./editor-session')),
    ...(await import('./selection')),
    ...(await import('../commands/split-neume')),
    ...(await import('../commands/merge-neumes')),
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
/** A group `id` with notes `${id}-0`, `${id}-1`, … at `positions`. */
const at = (id: string, positions: readonly number[]) =>
  group(
    id,
    positions.map((position, index) => n(`${id}-${index}`, position)),
  );

// C clef on line 3: B is staff position 3.
const fixtures: Record<string, ChantDocument> = {
  torculus: documentOf([at('g', [0, 1, 0])]),
  puncta: documentOf([at('p', [0]), at('q', [1])]),
  'two torculi': documentOf([at('l', [0, 1, 0]), at('r', [1, 2, 1])]),
  liquescent: documentOf([
    at('p', [1]),
    group('g', [n('g-0', 2), n('g-1', 4)], 'diminutive'),
  ]),
  syllable: documentOf([at('l', [0]), at('r', [1])], {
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
  division: documentOf([at('l', [0]), at('r', [1])], {
    divisions: [{ id: 'd', kind: 'minima', beforeNeumeId: 'r' }],
  }),
  clef: documentOf([at('l', [0]), at('r', [1])], {
    clefChanges: [
      {
        id: 'c',
        clef: { type: 'c', staffLine: 4 },
        beforeNeumeId: 'r',
        beforeDivisionId: null,
      },
    ],
  }),
  'accidental placement': documentOf([at('g', [1]), group('r', [n('b', 3)])], {
    accidentals: [sign('s', 'flat', 'b', 'g-0')],
  }),
  'authored notation': documentOf(
    [group('l', [n('a', 3, { mora: 1 })]), group('r', [n('b', 3)])],
    {},
  ),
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

function domainValid(m: Modules, document: ChantDocument) {
  return document.neumes.every((g) => m.isValidGroup(g));
}

/** Every note: presence by position, and enabled exactly when it applies. */
function expectAvailabilityIsTheCommand(m: Modules, document: ChantDocument) {
  for (const [neumeIndex, neume] of document.neumes.entries())
    for (const [noteIndex, note] of neume.notes.entries()) {
      const available = m.computeStructuralEditAvailability(document, note.id);
      if (!available) throw new Error(`No availability for ${note.id}`);
      if (noteIndex === 0) expect(available.split).toBeNull();
      else {
        const result = m.splitNeumeResult(document, neume.id, note.id, 'x');
        expect(available.split).toEqual({
          groupId: neume.id,
          reason:
            result.document === document
              ? m.splitRejectionMessage(result.rejection)
              : null,
        });
      }
      const previous = document.neumes[neumeIndex - 1];
      if (!previous) expect(available.merge).toBeNull();
      else {
        const result = m.mergeNeumesResult(document, previous.id, neume.id);
        expect(available.merge).toEqual({
          groupId: neume.id,
          previousGroupId: previous.id,
          reason:
            result.document === document
              ? m.mergeRejectionMessage(document, neume.id, result.rejection)
              : null,
        });
      }
    }
}

describe.each([
  ['inactive', () => off],
  ['active', () => on],
] as const)('availability with open groups %s', (_, get) => {
  it('is exactly the commands’ verdict for every note of every fixture', () => {
    const m = get();
    for (const document of Object.values(fixtures))
      expectAvailabilityIsTheCommand(m, document);
  });

  it('omits Split on a first note and Merge in the first group', () => {
    const m = get();
    const document = fixtures['two torculi'];
    const first = m.computeStructuralEditAvailability(document, 'l-0');
    expect(first).toEqual({ split: null, merge: null });
    expect(
      m.computeStructuralEditAvailability(document, 'l-1')?.merge,
    ).toBeNull();
    const firstOfSecond = m.computeStructuralEditAvailability(document, 'r-0');
    expect(firstOfSecond?.split).toBeNull();
    expect(firstOfSecond?.merge).not.toBeNull();
    const interior = m.computeStructuralEditAvailability(document, 'r-1');
    expect(interior?.split).not.toBeNull();
    expect(interior?.merge).not.toBeNull();
    expect(m.computeStructuralEditAvailability(document, 'gone')).toBeNull();
  });

  it('gives each operation its own reason', () => {
    const m = get();
    const reason = (name: string, noteId: string) =>
      m.computeStructuralEditAvailability(fixtures[name], noteId);
    expect(reason('liquescent', 'g-1')?.split?.reason).toBe(
      'A liquescent neume cannot be split.',
    );
    expect(reason('liquescent', 'g-0')?.merge?.reason).toBe(
      'A liquescent neume cannot be merged.',
    );
    expect(reason('syllable', 'r-0')?.merge?.reason).toBe(
      'A syllable begins at this group.',
    );
    expect(reason('division', 'r-0')?.merge?.reason).toBe(
      'A division separates this group from the previous one.',
    );
    expect(reason('clef', 'r-0')?.merge?.reason).toBe(
      'A clef change separates this group from the previous one.',
    );
    expect(reason('accidental placement', 'b')?.merge?.reason).toBe(
      'Merging would change a written accidental or its meaning.',
    );
    expect(reason('authored notation', 'b')?.merge?.reason).toBe(
      'A form or mark in these groups would not be valid in the merged group.',
    );
    // A division or clef boundary never suggests a lyric remedy, and no
    // message says the selected note owns the offending mark.
    for (const name of ['division', 'clef', 'authored notation'])
      expect(
        reason(name, name === 'authored notation' ? 'b' : 'r-0')?.merge?.reason,
      ).not.toMatch(/lyric|this note/i);
    expect(reason('puncta', 'q-0')?.merge?.reason).toBeNull();
    expect(reason('torculus', 'g-1')?.split?.reason).toBeNull();
  });

  it('several anchors on the right group are all named', () => {
    const m = get();
    const document = documentOf([at('l', [0]), at('r', [1])], {
      syllables: [
        { id: 's0', text: 'A', startsAtNeumeId: 'l', boundaryBefore: 'word' },
        { id: 's1', text: 'b', startsAtNeumeId: 'r', boundaryBefore: 'word' },
      ],
      divisions: [{ id: 'd', kind: 'minima', beforeNeumeId: 'r' }],
    });
    expect(
      m.computeStructuralEditAvailability(document, 'r-0')?.merge?.reason,
    ).toBe(
      'A syllable begins at this group. A division separates this group from the previous one.',
    );
  });
});

describe('availability, switch-dependent verdicts', () => {
  it('the domain decides: two torculi merge only with open groups active', () => {
    const document = fixtures['two torculi'];
    expect(
      off.computeStructuralEditAvailability(document, 'r-1')?.merge?.reason,
    ).toBe('Together, these groups would not form a supported neume.');
    expect(
      on.computeStructuralEditAvailability(document, 'r-1')?.merge?.reason,
    ).toBeNull();
  });

  it.each([46, 128, 255])(
    'a %i-note group: every note, against the commands (active)',
    (length) => {
      const document = long(length);
      expect(domainValid(on, document)).toBe(true);
      expectAvailabilityIsTheCommand(on, document);
      const first = on.computeStructuralEditAvailability(document, 'g0');
      expect(first?.merge?.reason).toBe(
        length === 255
          ? "The merged group would exceed the editor's technical limit of 255 notes."
          : null,
      );
    },
  );
});

describe('memoization (plan, section 5.1)', () => {
  it('reuses the result for the same document and note, and only then', () => {
    const document = fixtures.torculus;
    const first = on.structuralEditAvailability(document, 'g-1');
    expect(on.structuralEditAvailability(document, 'g-1')).toBe(first);
    expect(on.structuralEditAvailability(document, 'g-2')).not.toBe(first);
    const copy = structuredClone(document);
    const recomputed = on.structuralEditAvailability(copy, 'g-1');
    expect(recomputed).not.toBe(first);
    expect(recomputed).toEqual(first);
  });

  it('a session change that keeps the document keeps the result', () => {
    const session = selected(on, fixtures.torculus, 'g-1');
    const before = on.structuralEditAvailability(
      session.history.present,
      'g-1',
    );
    const hovered = on.reduceEditorSession(session, {
      type: 'hover',
      point: { x: 10, y: 10 },
    });
    expect(hovered.history.present).toBe(session.history.present);
    expect(on.structuralEditAvailability(hovered.history.present, 'g-1')).toBe(
      before,
    );
  });
});

function selected(m: Modules, document: ChantDocument, noteId: string) {
  return m.reduceEditorSession(m.createEditorSession(document), {
    type: 'select',
    selection: m.selectNote(noteId),
  });
}
const split = (noteId: string, groupId: string, rightGroupId = 'new') =>
  ({ operation: 'split', noteId, groupId, rightGroupId }) as const;
const merge = (
  noteId: string,
  groupId: string,
  previousGroupId: string | null,
) => ({ operation: 'merge', noteId, groupId, previousGroupId }) as const;
function edit(
  m: Modules,
  session: Session,
  request: ReturnType<typeof split> | ReturnType<typeof merge>,
  feedback: 'alert' | 'announce' = 'alert',
) {
  return m.reduceEditorSession(session, {
    type: 'structural-edit',
    request,
    feedback,
  });
}

describe.each([
  ['inactive', () => off],
  ['active', () => on],
] as const)('session actions with open groups %s', (_, get) => {
  it('a split is one history entry, keeps the note selected and focused', () => {
    const m = get();
    const document = deepFreeze(fixtures.torculus);
    const session = selected(m, document, 'g-1');
    const next = edit(m, session, split('g-1', 'g'));
    expect(next.history.present).toEqual(
      m.splitNeumeResult(document, 'g', 'g-1', 'new').document,
    );
    expect(next.history.past).toHaveLength(session.history.past.length + 1);
    expect(next.selection).toEqual(m.selectNote('g-1'));
    expect(next.focusRequest).toEqual({ kind: 'note', noteId: 'g-1' });
    expect(next.announcement.text).toBe('Group split into punctum and clivis.');
    // Identity: every note object is kept, and nothing is anchored on the
    // new right part.
    const notes = next.history.present.neumes.flatMap((g) => g.notes);
    expect(notes).toEqual(document.neumes[0].notes);
    const undone = m.reduceEditorSession(next, {
      type: 'history',
      direction: 'undo',
      focusedNoteId: null,
    });
    expect(undone.history.present).toBe(document);
  });

  it('merging back from the same note restores the document exactly', () => {
    const m = get();
    const document = deepFreeze(fixtures.torculus);
    const once = edit(m, selected(m, document, 'g-1'), split('g-1', 'g'));
    const back = edit(m, once, merge('g-1', 'new', 'g'));
    expect(back.history.present).toEqual(document);
    expect(back.history.past).toHaveLength(2);
    expect(back.selection).toEqual(m.selectNote('g-1'));
    expect(back.announcement.text).toBe('Groups merged into torculus.');
  });

  it('a refusal keeps the document, the history and the redo branch', () => {
    const m = get();
    const document = deepFreeze(fixtures.liquescent);
    const edited = edit(
      m,
      selected(m, fixtures.puncta, 'q-0'),
      merge('q-0', 'q', 'p'),
    );
    expect(edited.history.past).toHaveLength(1);
    const undone = m.reduceEditorSession(edited, {
      type: 'history',
      direction: 'undo',
      focusedNoteId: null,
    });
    const reselected = m.reduceEditorSession(undone, {
      type: 'select',
      selection: m.selectNote('q-0'),
    });
    const refused = edit(m, { ...reselected }, merge('q-0', 'q', 'missing'));
    expect(refused.history).toBe(reselected.history);
    expect(refused.history.future).toHaveLength(1);

    const session = selected(m, document, 'g-1');
    const alert = edit(m, session, split('g-1', 'g'), 'alert');
    expect(alert.history).toBe(session.history);
    expect(alert.noteFormError).toBe('A liquescent neume cannot be split.');
    expect(alert.noteFormErrorSequence).toBe(session.noteFormErrorSequence + 1);
    expect(alert.announcement).toBe(session.announcement);
    const announced = edit(m, session, split('g-1', 'g'), 'announce');
    expect(announced.history).toBe(session.history);
    expect(announced.noteFormError).toBeNull();
    expect(announced.announcement.text).toBe(
      'A liquescent neume cannot be split.',
    );
  });

  it('a stale request is refused: selection, group or previous group changed', () => {
    const m = get();
    const document = fixtures['two torculi'];
    const session = selected(m, document, 'r-1');
    const cases = [
      [split('r-2', 'r'), 'This group cannot be split here.'],
      [split('r-1', 'l'), 'This group cannot be split here.'],
      [merge('r-1', 'r', 'other'), 'These groups cannot be merged.'],
      [merge('r-1', 'r', null), 'These groups cannot be merged.'],
      [merge('r-1', 'l', 'l'), 'These groups cannot be merged.'],
    ] as const;
    for (const [request, message] of cases) {
      const refused = edit(m, session, request);
      expect(refused.history).toBe(session.history);
      expect(refused.noteFormError).toBe(message);
    }
    const deselected = m.reduceEditorSession(session, {
      type: 'select',
      selection: m.clearSelection(),
    });
    const queued = edit(m, deselected, split('r-1', 'r'));
    expect(queued.history).toBe(deselected.history);
  });

  it('an incompatible mode ignores a queued request', () => {
    const m = get();
    const session = selected(m, fixtures.torculus, 'g-1');
    const armed = m.reduceEditorSession(session, {
      type: 'arm',
      tool: { kind: 'note-entry' },
    });
    const ignored = edit(m, armed, split('g-1', 'g'));
    expect(ignored.history).toBe(armed.history);
    expect(ignored.noteFormError).toBe(armed.noteFormError);
    const pending: Session = {
      ...session,
      pendingHistory: { direction: 'undo', focusedNoteId: null },
    };
    expect(edit(m, pending, split('g-1', 'g'))).toBe(pending);
  });

  it('S and J never fall back to the other operation', () => {
    const m = get();
    const document = fixtures['two torculi'];
    const first = selected(m, document, 'r-0');
    const s = edit(m, first, split('r-0', 'r'), 'announce');
    expect(s.history).toBe(first.history);
    expect(s.announcement.text).toBe(
      'This is the first note of its group, so there is nothing to split before it.',
    );
    const firstGroup = selected(m, document, 'l-1');
    const j = edit(m, firstGroup, merge('l-1', 'l', null), 'announce');
    expect(j.history).toBe(firstGroup.history);
    expect(j.announcement.text).toBe(
      'This group has no previous group to merge with.',
    );
  });
});

describe('session actions on long groups (active)', () => {
  it.each([46, 128, 255])(
    'a %i-note group splits and merges at the first, middle and last joins',
    (length) => {
      const document = long(length);
      for (const index of [1, Math.floor(length / 2), length - 1]) {
        const noteId = `g${index}`;
        const session = selected(on, document, noteId);
        const once = edit(on, session, split(noteId, 'g', 'h'));
        const neumes = once.history.present.neumes;
        expect(neumes.map((g) => g.id)).toEqual(['pre', 'g', 'h', 'owner']);
        expect(neumes[1].notes).toEqual(
          document.neumes[1].notes.slice(0, index),
        );
        expect(neumes[2].notes).toEqual(document.neumes[1].notes.slice(index));
        expect(once.history.present.accidentals).toEqual(document.accidentals);
        expect(once.history.present.syllables).toEqual(document.syllables);
        const back = edit(on, once, merge(noteId, 'h', 'g'));
        expect(back.history.present).toEqual(document);
      }
    },
  );
});
