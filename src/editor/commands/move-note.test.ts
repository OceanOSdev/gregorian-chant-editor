import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ClivisNeume,
  type PodatusNeume,
  type PunctumNeume,
  type ScandicusNeume,
  type TorculusNeume,
  type Neume,
} from '../domain/chant-document';
import { layoutChant } from '../layout/layout-chant';
import {
  applyDocumentEdit,
  createDocumentHistory,
} from '../state/document-history';
import { classifyContour } from '../domain/classify-contour';
import { isValidNeume } from '../domain/neume';
import { moveNoteVertically, type StaffPositionDelta } from './move-note';
import { deepFreeze, uncheckedNeume } from './structural-neume-test-support';
import {
  figureOf,
  fixtureNeume,
  kindOf,
  uncheckedGroup,
} from '../domain/neume-test-support';

const punctum: PunctumNeume = {
  id: 'neume-punctum',
  kind: 'punctum',
  notes: [{ id: 'note-punctum', staffPosition: staffPosition(3) }],
};
const podatus: PodatusNeume = {
  id: 'neume-podatus',
  kind: 'podatus',
  notes: [
    { id: 'note-podatus-1', staffPosition: staffPosition(2) },
    { id: 'note-podatus-2', staffPosition: staffPosition(4) },
  ],
};
const clivis: ClivisNeume = {
  id: 'neume-clivis',
  kind: 'clivis',
  notes: [
    { id: 'note-clivis-1', staffPosition: staffPosition(5) },
    { id: 'note-clivis-2', staffPosition: staffPosition(3) },
  ],
};
const scandicus: ScandicusNeume = {
  id: 'neume-scandicus',
  kind: 'scandicus',
  notes: [
    { id: 'note-scandicus-1', staffPosition: staffPosition(2) },
    { id: 'note-scandicus-2', staffPosition: staffPosition(4) },
    { id: 'note-scandicus-3', staffPosition: staffPosition(6) },
  ],
};
const torculus: TorculusNeume = {
  id: 'neume-torculus',
  kind: 'torculus',
  notes: [
    { id: 'note-torculus-1', staffPosition: staffPosition(2) },
    { id: 'note-torculus-2', staffPosition: staffPosition(5) },
    { id: 'note-torculus-3', staffPosition: staffPosition(3) },
  ],
};

/**
 * The figures above are bases for spread variants (figures). A valid one
 * enters a document checked (class G, CN-3c), over the same note objects.
 */
const stored = (figure: Neume) =>
  fixtureNeume(figure.kind, figure.id, figure.notes);

function createDocument(): ChantDocument {
  return {
    accidentals: [],
    clefChanges: [],
    divisions: [],
    lyricLanguage: 'la',
    title: 'Test chant',
    clef: { type: 'c', staffLine: 3 },
    syllables: [
      {
        id: 'syllable-1',
        text: 'Ky',
        startsAtNeumeId: punctum.id,
        boundaryBefore: 'word',
      },
    ],
    neumes: [punctum, podatus, clivis, scandicus, torculus].map(stored),
  };
}

function noteCenterY(document: ChantDocument, noteId: string) {
  const note = layoutChant(document)
    .systems.flatMap((system) => system.neumes)
    .flatMap((neume) => neume.notes)
    .find((candidate) => candidate.noteId === noteId);

  if (!note) {
    throw new Error(`Missing layout for ${noteId}`);
  }

  return note.y + note.height / 2;
}

describe('moveNoteVertically', () => {
  it.each([
    { delta: 1 as StaffPositionDelta, expected: 4 },
    { delta: -1 as StaffPositionDelta, expected: 2 },
  ])('moves a punctum freely by one staff position', ({ delta, expected }) => {
    const moved = moveNoteVertically(createDocument(), 'note-punctum', delta);

    expect(moved.neumes[0]?.notes[0]?.staffPosition).toBe(expected);
  });

  it('updates only the targeted note and owning neume', () => {
    const document = createDocument();
    const moved = moveNoteVertically(document, 'note-podatus-2', 1);

    expect(moved.neumes[0]).toBe(document.neumes[0]);
    expect(moved.neumes[2]).toBe(document.neumes[2]);
    expect(moved.neumes[1]).not.toBe(document.neumes[1]);
    expect(moved.neumes[1]?.notes[0]).toBe(document.neumes[1]?.notes[0]);
    expect(moved.neumes[1]?.notes[1]).not.toBe(document.neumes[1]?.notes[1]);
  });

  it('accepts valid movement inside podatus and clivis neumes', () => {
    expect(
      moveNoteVertically(createDocument(), 'note-podatus-1', -1).neumes[1]
        ?.notes[0]?.staffPosition,
    ).toBe(1);
    expect(
      moveNoteVertically(createDocument(), 'note-podatus-2', 1).neumes[1]
        ?.notes[1]?.staffPosition,
    ).toBe(5);
    expect(
      moveNoteVertically(createDocument(), 'note-clivis-2', -1).neumes[2]
        ?.notes[1]?.staffPosition,
    ).toBe(2);
  });

  it.each([
    { noteId: 'note-clivis-1', delta: 1 as StaffPositionDelta, expected: 6 },
    { noteId: 'note-clivis-2', delta: -1 as StaffPositionDelta, expected: 2 },
  ])(
    'moves either Clivis constituent when the descending contour remains valid',
    ({ noteId, delta, expected }) => {
      const document = createDocument();
      const moved = moveNoteVertically(document, noteId, delta);
      const movedClivis = moved.neumes[2];
      const originalClivis = document.neumes[2];
      const movedIndex = noteId === 'note-clivis-1' ? 0 : 1;
      const otherIndex = movedIndex === 0 ? 1 : 0;

      expect(kindOf(movedClivis)).toBe('clivis');
      expect(movedClivis?.notes[movedIndex]?.staffPosition).toBe(expected);
      expect(movedClivis?.notes[otherIndex]).toBe(
        originalClivis?.notes[otherIndex],
      );
    },
  );

  // CN-3d retires two class-M tests: "rejects an equal-pitch Clivis move
  // without history" (a unison stored as Clivis, a valid Bistropha) and
  // "rejects movement of an already reversed Clivis" (an ascent stored as
  // Clivis, a valid Podatus). A kind-less group has no stored kind to
  // contradict; the equal-pitch Podatus rows below and the move-note family
  // pins still cover rejection of a change of figure.

  it('rejects equal-pitch and reversed movements with the original document', () => {
    const document = createDocument();
    const nearPodatus: ChantDocument = {
      ...document,
      neumes: [
        stored({
          ...podatus,
          notes: [
            podatus.notes[0],
            { ...podatus.notes[1], staffPosition: staffPosition(3) },
          ],
        }),
      ],
    };

    expect(moveNoteVertically(nearPodatus, 'note-podatus-2', -1)).toBe(
      nearPodatus,
    );
    expect(moveNoteVertically(nearPodatus, 'note-podatus-1', 1)).toBe(
      nearPodatus,
    );

    // CN-3d retires the class-M reversedLowerMove document and its
    // assertion (a descent stored as Podatus, a valid Clivis): a kind-less
    // group has no stored kind to contradict. The nearPodatus assertions
    // above keep the test.
  });

  it('does not create history for a rejected equal-pitch movement', () => {
    const document: ChantDocument = {
      ...createDocument(),
      neumes: [
        stored({
          ...podatus,
          notes: [
            podatus.notes[0],
            {
              ...podatus.notes[1],
              staffPosition: staffPosition(3),
            },
          ],
        }),
      ],
    };
    const history = createDocumentHistory(document);
    const rejected = applyDocumentEdit(history, (current) =>
      moveNoteVertically(current, 'note-podatus-1', 1),
    );

    expect(rejected).toBe(history);
  });

  it('returns the original document for an unknown note', () => {
    const document = createDocument();

    expect(moveNoteVertically(document, 'unknown', 1)).toBe(document);
  });

  it.each([
    {
      noteId: 'note-scandicus-1',
      delta: -1 as StaffPositionDelta,
      expected: [1, 4, 6],
    },
    {
      noteId: 'note-scandicus-2',
      delta: 1 as StaffPositionDelta,
      expected: [2, 5, 6],
    },
    {
      noteId: 'note-scandicus-3',
      delta: 1 as StaffPositionDelta,
      expected: [2, 4, 7],
    },
  ])(
    'moves $noteId independently while preserving strict ascent',
    ({ noteId, delta, expected }) => {
      const document = createDocument();
      const moved = moveNoteVertically(document, noteId, delta);
      const movedScandicus = moved.neumes[3];

      expect(movedScandicus?.notes.map((note) => note.staffPosition)).toEqual(
        expected,
      );
      expect(movedScandicus && figureOf(movedScandicus)).toMatchObject({
        id: 'neume-scandicus',
        kind: 'scandicus',
      });
      expect(movedScandicus?.notes.map((note) => note.id)).toEqual([
        'note-scandicus-1',
        'note-scandicus-2',
        'note-scandicus-3',
      ]);
    },
  );

  it('allows a larger valid interval after moving the middle note', () => {
    const document: ChantDocument = {
      ...createDocument(),
      neumes: [
        stored({
          ...scandicus,
          notes: [
            scandicus.notes[0],
            { ...scandicus.notes[1], staffPosition: staffPosition(3) },
            { ...scandicus.notes[2], staffPosition: staffPosition(5) },
          ],
        }),
      ],
    };
    const moved = moveNoteVertically(document, 'note-scandicus-2', 1);

    expect(moved.neumes[0]?.notes.map((note) => note.staffPosition)).toEqual([
      2, 4, 5,
    ]);
  });

  it.each([
    {
      positions: [2, 3, 5] as const,
      noteId: 'note-scandicus-1',
      delta: 1 as StaffPositionDelta,
    },
    {
      positions: [2, 3, 5] as const,
      noteId: 'note-scandicus-2',
      delta: -1 as StaffPositionDelta,
    },
    {
      positions: [2, 4, 5] as const,
      noteId: 'note-scandicus-2',
      delta: 1 as StaffPositionDelta,
    },
    {
      positions: [2, 4, 5] as const,
      noteId: 'note-scandicus-3',
      delta: -1 as StaffPositionDelta,
    },
  ])(
    'rejects equal adjacent Scandicus movement without history',
    ({ positions, noteId, delta }) => {
      const document: ChantDocument = {
        ...createDocument(),
        neumes: [
          stored({
            ...scandicus,
            notes: [
              {
                ...scandicus.notes[0],
                staffPosition: staffPosition(positions[0]),
              },
              {
                ...scandicus.notes[1],
                staffPosition: staffPosition(positions[1]),
              },
              {
                ...scandicus.notes[2],
                staffPosition: staffPosition(positions[2]),
              },
            ],
          }),
        ],
      };
      const history = createDocumentHistory(document);

      expect(moveNoteVertically(document, noteId, delta)).toBe(document);
      expect(
        applyDocumentEdit(history, (current) =>
          moveNoteVertically(current, noteId, delta),
        ),
      ).toBe(history);
    },
  );

  it('preserves the existing rendered vertical movement', () => {
    const document = createDocument();
    const moved = moveNoteVertically(document, 'note-punctum', 1);
    const staffLineDistance = Math.abs(
      layoutChant(document).systems[0]?.staffLines[0]?.y -
        layoutChant(document).systems[0]?.staffLines[1]?.y,
    );

    expect(
      noteCenterY(document, 'note-punctum') -
        noteCenterY(moved, 'note-punctum'),
    ).toBe(staffLineDistance / 2);
  });

  it.each([
    {
      noteId: 'note-torculus-1',
      delta: 1 as StaffPositionDelta,
      expected: [3, 5, 3],
    },
    {
      noteId: 'note-torculus-2',
      delta: 1 as StaffPositionDelta,
      expected: [2, 6, 3],
    },
    {
      noteId: 'note-torculus-3',
      delta: -1 as StaffPositionDelta,
      expected: [2, 5, 2],
    },
  ])(
    'moves $noteId while preserving the Torculus contour',
    ({ noteId, delta, expected }) => {
      const document = createDocument();
      const moved = moveNoteVertically(document, noteId, delta);
      const movedTorculus = moved.neumes[4];

      expect(movedTorculus?.notes.map((note) => note.staffPosition)).toEqual(
        expected,
      );
      expect(movedTorculus?.notes.map((note) => note.id)).toEqual([
        'note-torculus-1',
        'note-torculus-2',
        'note-torculus-3',
      ]);
      expect(moved.neumes[0]).toBe(document.neumes[0]);
    },
  );

  it.each([
    {
      positions: [2, 3, 1] as const,
      noteId: 'note-torculus-1',
      delta: 1 as StaffPositionDelta,
    },
    {
      positions: [2, 3, 1] as const,
      noteId: 'note-torculus-2',
      delta: -1 as StaffPositionDelta,
    },
    {
      positions: [1, 3, 2] as const,
      noteId: 'note-torculus-2',
      delta: -1 as StaffPositionDelta,
    },
    {
      positions: [1, 3, 2] as const,
      noteId: 'note-torculus-3',
      delta: 1 as StaffPositionDelta,
    },
  ])(
    'rejects $noteId movement that flattens a Torculus interval',
    ({ positions, noteId, delta }) => {
      const tightTorculus: TorculusNeume = {
        ...torculus,
        notes: [
          { ...torculus.notes[0], staffPosition: staffPosition(positions[0]) },
          { ...torculus.notes[1], staffPosition: staffPosition(positions[1]) },
          { ...torculus.notes[2], staffPosition: staffPosition(positions[2]) },
        ],
      };
      const document: ChantDocument = {
        ...createDocument(),
        neumes: [stored(tightTorculus)],
      };
      const history = createDocumentHistory(document);

      expect(moveNoteVertically(document, noteId, delta)).toBe(document);
      expect(
        applyDocumentEdit(history, (current) =>
          moveNoteVertically(current, noteId, delta),
        ),
      ).toBe(history);
    },
  );
});

describe('malformed stored figures (CN-3a.2, accepted differences outside the valid domain)', () => {
  // A valid document's stored kind is always the classification of its notes
  // (CN-1a), and the native reader rejects any other. These figures violate
  // that invariant. Before CN-3a.2, `mapNeumeNotes` kept the stored kind, so a
  // move that happened to make the notes fit it was accepted and repaired the
  // figure. The figure is now kept explicitly (`mapGroupNotes` keeps the
  // contour's classification, `figureAs` the declared kind), so such a move
  // is rejected and the same document is returned.
  //
  // CN-3d: the row "a Podatus stored over a unison" is retired (class M: a
  // kind-less group of those notes is a valid Bistropha, so the condition no
  // longer exists; the supplemental pins keep the move rejections). The
  // Torculus row stays: its notes have no figure, so the document holds them
  // as a kind-less group with an unsupported contour (class X), and the
  // figure-level characterization of the old path is unchanged (class F).
  it.each([
    {
      name: 'a Torculus stored over an unsupported contour',
      kind: 'torculus' as const,
      positions: [0, 2, 2],
      contour: null,
      noteIndex: 2,
      delta: -1 as StaffPositionDelta,
      repaired: [0, 2, 1],
    },
  ])(
    'rejects, no longer repairs, a move of $name',
    ({ kind, positions, contour, noteIndex, delta, repaired }) => {
      // Class F: the stated kind over notes it does not form.
      const neume = uncheckedNeume(
        'malformed',
        kind,
        positions.map((position, index) => ({
          id: `m${index}`,
          staffPosition: staffPosition(position),
        })),
      );
      expect(isValidNeume(neume)).toBe(false);
      expect(classifyContour(neume.notes)).toBe(contour);
      // The pre-CN-3a.2 path (`mapNeumeNotes`) kept the stored kind over
      // the moved notes, and so accepted the move as a repaired figure.
      const old = uncheckedNeume(
        'malformed',
        kind,
        neume.notes.map((note, index) =>
          index === noteIndex
            ? {
                ...note,
                staffPosition: staffPosition(note.staffPosition + delta),
              }
            : note,
        ),
      );
      expect(old && isValidNeume(old)).toBe(true);
      expect(old?.notes.map((note) => note.staffPosition)).toEqual(repaired);
      // The command rejects the kind-less group (class X) with the same
      // document reference.
      const document = deepFreeze({
        ...createDocument(),
        neumes: [uncheckedGroup('malformed', neume.notes)],
      });
      expect(moveNoteVertically(document, `m${noteIndex}`, delta)).toBe(
        document,
      );
    },
  );
});
