import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantNote,
  type Neume,
  type NoteGroup,
} from '../domain/chant-document';
import type { MoraScope } from '../domain/mora';
import { allowsNotePatch, hasGroupCardinality } from '../domain/neume';
import { insertFigure, insertNeume } from './insert-neume';
import { uncheckedGroup } from '../domain/neume-test-support';
import { moveNeumeVertically, transposeNeume } from './move-neume';
import { moveNoteVertically } from './move-note';
import {
  copyMusicalPassage,
  pasteIdCount,
  pasteMusicalPassage,
  type MusicalClipboard,
} from './musical-passage-clipboard';
import { documentOf } from './structural-neume-test-support';
import { updateClef } from './update-clef';
import { updateNeumeLiquescence } from './update-neume-liquescence';
import { updateNoteForm } from './update-note-form';
import { updateMoraScope, updateNoteModifiers } from './update-note-modifiers';

// Corrective CN-3a.2 regression evidence (PR #171 review, point 1). The
// conversion `groupOfFigure` keeps its contract and throws for a tuple
// outside one to five slots. A figure's tuple is mutable, so ordinary array
// methods can leave that range without a cast.
//
// CN-3d (O14): documents and clipboard templates store kind-less groups, and
// a command that edits a stored group classifies it first (`validateGroup`,
// `mapGroupNotes`), which rejects any other length; its cardinality guard is
// removed. The stored inputs below are kind-less groups over the same empty
// and six-note lists (class X, was class M with a stated kind); every
// command keeps its usual rejection: the same document, `false`, or the
// clipboard rejection. Only figure input still converts with
// `groupOfFigure`: the typed insertion wrappers (`insertFigure`) keep the
// guard, covered with the figures themselves (class F).
//
// CN-5B-8: a kind-less stored group of six notes is a valid unnamed group,
// inside the domain, so the stored cases are the empty lists only. The
// figure cases keep both shapes.

const note = (index: number, position: number): ChantNote => ({
  id: `n${index}`,
  staffPosition: staffPosition(position),
});

/** Figures whose old mapping followed the tuple length, and fixed-arity figures. */
const sources: Record<string, () => Neume> = {
  scandicus: () => ({
    id: 'g',
    kind: 'scandicus',
    notes: [note(0, 0), note(1, 1), note(2, 2), note(3, 3), note(4, 4)],
  }),
  'pes-subpunctis': () => ({
    id: 'g',
    kind: 'pes-subpunctis',
    notes: [note(0, 1), note(1, 4), note(2, 3), note(3, 2), note(4, 1)],
  }),
  podatus: () => ({
    id: 'g',
    kind: 'podatus',
    notes: [note(0, 1), note(1, 3)],
  }),
  punctum: () => ({ id: 'g', kind: 'punctum', notes: [note(0, 2)] }),
};

/**
 * Empties the tuple, or grows it to six notes, with ordinary array methods.
 * Class F: a figure outside the bounded tuple, for figure input.
 */
function malformedFigure(kind: string, shape: 'empty' | 'six'): Neume {
  const neume = sources[kind]();
  if (shape === 'empty') neume.notes.splice(0);
  else
    while (neume.notes.length < 6)
      neume.notes.push(note(neume.notes.length, 5 + neume.notes.length));
  return neume;
}

/** Class X: a kind-less stored group over the same out-of-range notes. */
const malformed = (kind: string, shape: 'empty' | 'six'): NoteGroup =>
  uncheckedGroup('g', malformedFigure(kind, shape).notes);

const cases = Object.keys(sources).flatMap((kind) =>
  (['empty', 'six'] as const).map((shape) => ({ kind, shape })),
);
/** The stored cases: a kind-less group with no notes. */
const storedCases = cases.filter(({ shape }) => shape === 'empty');

const moraScopes: readonly MoraScope[] = [
  'none',
  'sole',
  'first',
  'second',
  'both',
  'final',
  'final-two',
];

describe('commands reject a figure outside the bounded tuple (corrective CN-3a.2)', () => {
  it.each(cases)(
    '$kind, $shape: the figure is outside the bounded tuple, and typed insertion rejects it',
    ({ kind, shape }) => {
      expect(hasGroupCardinality(malformedFigure(kind, shape))).toBe(false);
      // Figure input keeps the guard: `groupOfFigure` would throw.
      const document = documentOf([]);
      const boundary = { beforeNeumeId: null, beforeDivisionId: null };
      expect(
        insertFigure(document, malformedFigure(kind, shape), boundary),
      ).toBe(document);
    },
  );

  it.each(storedCases)(
    '$kind, $shape: editing commands return the same document',
    ({ kind, shape }) => {
      const neume = malformed(kind, shape);
      const document = documentOf([neume]);
      const before = JSON.stringify(document);
      if (neume.notes.length) {
        expect(moveNoteVertically(document, 'n0', 1)).toBe(document);
        expect(moveNoteVertically(document, 'n0', -1)).toBe(document);
        expect(updateNoteForm(document, 'n0', 'virga')).toBe(document);
        expect(
          updateNoteModifiers(document, 'n0', { kind: 'episema', value: true }),
        ).toBe(document);
      }
      for (const delta of [-1, 1, 7])
        expect(moveNeumeVertically(document, 'g', delta)).toBe(document);
      expect(transposeNeume(neume, 1)).toBeNull();
      for (const scope of moraScopes)
        expect(updateMoraScope(document, 'g', scope)).toBe(document);
      expect(updateNeumeLiquescence(document, 'g', 'diminutive')).toBe(
        document,
      );
      // Clef changes reject the whole passage before any translation.
      expect(updateClef(document, { type: 'c', staffLine: 4 })).toBe(document);
      // No partial edit or translation: the input is unchanged.
      expect(JSON.stringify(document)).toBe(before);
    },
  );

  it.each(storedCases)(
    '$kind, $shape: patch availability is false',
    ({ kind, shape }) => {
      const neume = malformed(kind, shape);
      const patches: Partial<Omit<ChantNote, 'id' | 'staffPosition'>>[] = [
        { episema: true },
        { form: 'quilisma' },
      ];
      for (const patch of patches)
        expect(allowsNotePatch(neume, 0, patch)).toBe(false);
    },
  );

  it.each(storedCases)(
    '$kind, $shape: insertion rejects it',
    ({ kind, shape }) => {
      const document = documentOf([]);
      expect(insertNeume(document, malformed(kind, shape), 0)).toBe(document);
    },
  );

  it.each(storedCases)(
    '$kind, $shape: copy rejects the source',
    ({ kind, shape }) => {
      const document = documentOf([malformed(kind, shape)]);
      expect(
        copyMusicalPassage(document, { kind: 'neume', neumeId: 'g' }),
      ).toEqual({ clipboard: null, rejection: 'invalid-source' });
    },
  );

  it.each(storedCases)(
    '$kind, $shape: paste keeps unsafe-pitch before invalid-music',
    ({ kind, shape }) => {
      const neume = malformed(kind, shape);
      const clipboard = (unsafeLast: boolean): MusicalClipboard => {
        const notes = neume.notes.map((n) => ({ ...n, id: '' }));
        return {
          events: [
            {
              type: 'neume',
              neume: {
                template: uncheckedGroup('', notes),
                // C clef on line 3: degree = position - 4.
                pitches: notes.map((n, index) => ({
                  degree:
                    unsafeLast && index === notes.length - 1
                      ? Number.MAX_SAFE_INTEGER
                      : n.staffPosition - 4,
                  alteration: 0,
                })),
              },
            },
          ],
          accidentals: [],
          neumeCount: 1,
          noteCount: notes.length,
          divisionCount: 0,
          restoredPlacementCount: 0,
        };
      };
      const paste = (clip: MusicalClipboard) =>
        pasteMusicalPassage(
          documentOf([]),
          { kind: 'none' },
          clip,
          Array.from({ length: pasteIdCount(clip) }, (_, i) => `p${i}`),
        );
      expect(paste(clipboard(false))).toEqual({
        document: null,
        rejection: { kind: 'invalid-music' },
      });
      // An unsafe slot is still reported first; an empty template has none.
      expect(paste(clipboard(true)).rejection?.kind).toBe(
        neume.notes.length ? 'unsafe-pitch' : 'invalid-music',
      );
    },
  );
});
