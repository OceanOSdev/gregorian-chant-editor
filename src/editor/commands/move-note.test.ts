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
import { fixtureNeume } from '../domain/neume-test-support';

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

      expect(movedClivis?.kind).toBe('clivis');
      expect(movedClivis?.notes[movedIndex]?.staffPosition).toBe(expected);
      expect(movedClivis?.notes[otherIndex]).toBe(
        originalClivis?.notes[otherIndex],
      );
    },
  );

  it.each([
    { noteId: 'note-clivis-1', delta: -1 as StaffPositionDelta },
    { noteId: 'note-clivis-2', delta: 1 as StaffPositionDelta },
  ])(
    'rejects an equal-pitch Clivis move without history for $noteId',
    ({ noteId, delta }) => {
      // Class M (CN-3c): a unison stored as Clivis (a valid Bistropha).
      const document: ChantDocument = {
        ...createDocument(),
        neumes: [
          {
            ...clivis,
            notes: [
              { ...clivis.notes[0], staffPosition: staffPosition(4) },
              clivis.notes[1],
            ],
          },
        ],
      };
      const history = createDocumentHistory(document);
      const rejectedDocument = moveNoteVertically(document, noteId, delta);
      const rejectedHistory = applyDocumentEdit(history, (current) =>
        moveNoteVertically(current, noteId, delta),
      );

      expect(rejectedDocument).toBe(document);
      expect(rejectedHistory).toBe(history);
    },
  );

  it.each([
    { noteId: 'note-clivis-1', delta: -1 as StaffPositionDelta },
    { noteId: 'note-clivis-2', delta: 1 as StaffPositionDelta },
  ])(
    'rejects movement of an already reversed Clivis for $noteId',
    ({ noteId, delta }) => {
      // Class M (CN-3c): an ascent stored as Clivis (a valid Podatus).
      const document: ChantDocument = {
        ...createDocument(),
        neumes: [
          {
            ...clivis,
            notes: [
              { ...clivis.notes[0], staffPosition: staffPosition(2) },
              { ...clivis.notes[1], staffPosition: staffPosition(4) },
            ],
          },
        ],
      };

      expect(moveNoteVertically(document, noteId, delta)).toBe(document);
    },
  );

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

    // Class M (CN-3c): a descent stored as Podatus (a valid Clivis).
    const reversedLowerMove: ChantDocument = {
      ...document,
      neumes: [
        {
          ...podatus,
          notes: [
            {
              ...podatus.notes[0],
              staffPosition: staffPosition(4),
            },
            {
              ...podatus.notes[1],
              staffPosition: staffPosition(3),
            },
          ],
        },
      ],
    };

    expect(moveNoteVertically(reversedLowerMove, 'note-podatus-1', 1)).toBe(
      reversedLowerMove,
    );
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
      expect(movedScandicus).toMatchObject({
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
  // is rejected and the same document is returned. The existing reversed
  // Podatus and Clivis tests above are the other half: both paths reject.
  it.each([
    {
      name: 'a Podatus stored over a unison (a Bistropha contour)',
      kind: 'podatus' as const,
      positions: [3, 3],
      contour: 'bistropha',
      noteIndex: 1,
      delta: 1 as StaffPositionDelta,
      repaired: [3, 4],
    },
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
      // Class M (CN-3c): a stored kind its notes do not form. Retained while
      // the document stores figures.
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
      // The command now rejects it with the same document reference.
      const document = deepFreeze({ ...createDocument(), neumes: [neume] });
      expect(moveNoteVertically(document, `m${noteIndex}`, delta)).toBe(
        document,
      );
    },
  );
});
