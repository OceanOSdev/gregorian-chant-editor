/**
 * CN-5B-3: documents holding groups with no figure, through production
 * `layoutChant`: systems, wrapping, custodes, insertion slots, selection
 * bounds, lyric anchors and the isolated-oversize behaviour.
 */
import { describe, expect, it } from 'vitest';
import { lyricGraphemes } from '../domain/lyric-alignment';
import { neumeSelectionBounds } from '../rendering/neume-selection-bounds';
import { staffEndX } from './staff-metrics';
import { layoutChant, type ChantLayout } from './layout-chant';
import type { MeasureLyricText } from './lyric-text-metrics';
import { getInkBounds } from './neume-geometry';
import {
  documentOf,
  unnamed,
  walk,
} from './figure-optional-layout-test-support';

/** The deterministic grapheme measurer of `layout/lyric-spacing.test.ts`. */
const measure: MeasureLyricText = (text) => {
  const count = lyricGraphemes(text).length;
  return {
    width: count * 10,
    boundaries: Array.from({ length: count + 1 }, (_, i) => i * 10),
  };
};

const neumesOf = (layout: ChantLayout) =>
  layout.systems.flatMap((system) => system.neumes);

/** Every document note is laid out exactly once, in order. */
function expectEveryNote(
  layout: ChantLayout,
  groups: readonly (readonly number[])[],
) {
  const ids = neumesOf(layout).flatMap((neume) =>
    neume.notes.map((note) => note.noteId),
  );
  expect(ids).toEqual(
    groups.flatMap((pitches, g) => pitches.map((_, n) => `g${g}-n${n}`)),
  );
}

describe('documents with groups that have no figure', () => {
  // Named and unnamed groups alternate; several systems.
  const groups: number[][] = Array.from({ length: 36 }, (_, g) =>
    g % 3 === 0 ? [2, 4] : g % 3 === 1 ? walk(g, 6 + (g % 7), 3) : [3, 2, 1],
  );

  it.each([
    ['unmeasured', undefined],
    ['measured', measure],
  ])('lay out every note, wrapping across systems (%s)', (_, measurer) => {
    const layout = layoutChant(documentOf(groups), measurer);
    expectEveryNote(layout, groups);
    expect(layout.systems.length).toBeGreaterThan(2);
    for (const neume of neumesOf(layout)) {
      const g = Number(neume.neumeId.slice(1));
      expect(neume.kind === null).toBe(unnamed(groups[g] ?? []));
      // Bounds contain the ink; the selection outline contains the bounds.
      const ink = getInkBounds(neume.ink);
      expect(neume.bounds.x).toBeLessThanOrEqual(ink.x);
      expect(neume.bounds.x + neume.bounds.width).toBeGreaterThanOrEqual(
        ink.x + ink.width,
      );
      const selection = neumeSelectionBounds(neume);
      expect(selection.x).toBeLessThanOrEqual(neume.bounds.x);
      expect(selection.x + selection.width).toBeGreaterThanOrEqual(
        neume.bounds.x + neume.bounds.width,
      );
      if (neume.hitClip) {
        expect(neume.hitClip.left).toBeLessThanOrEqual(neume.bounds.x);
        expect(neume.hitClip.right).toBeGreaterThanOrEqual(
          neume.bounds.x + neume.bounds.width,
        );
      }
    }
  });

  it('places custodes for the next group, slots between groups, and lyrics at the first part', () => {
    const layout = layoutChant(documentOf(groups), measure);
    const systems = layout.systems;
    systems.slice(0, -1).forEach((system, s) => {
      const next = systems[s + 1]?.neumes[0];
      const custos = system.custodes.find((c) => c.outgoing);
      if (!next || !custos) throw new Error(`system ${s}: no custos`);
      // The custos anticipates the next group's first pitch, named or not.
      const g = Number(next.neumeId.slice(1));
      expect(custos.staffPosition).toBe(groups[g]?.[0]);
      expect(custos.nextNeumeIndex).toBe(g);
    });
    for (const system of systems) {
      // One insertion slot per boundary, in order, one per group plus one.
      expect(system.slots.map((slot) => slot.insertionIndex)).toEqual(
        Array.from(
          { length: system.neumes.length + 1 },
          (_, i) => system.startNeumeIndex + i,
        ),
      );
      for (const neume of system.neumes) {
        const lyric = system.lyrics.find(
          (l) => l.syllableId === `s${neume.neumeId.slice(1)}`,
        );
        if (!lyric) throw new Error('lyric');
        // The lyric aligns under the first part's anchor.
        expect(lyric.anchorX).toBe(neume.lyricAnchorX);
        expect(neume.lyricAnchorX).toBe(neume.notes[0]?.anchorX);
      }
    }
  });

  it('isolates a group wider than a system on its own system, between its neighbours', () => {
    const wide = walk(128, 128);
    const document = documentOf([[2, 4], [3, 2, 1], wide, [2, 4], [3, 2]]);
    const layout = layoutChant(document, measure);
    const holding = layout.systems.find((system) =>
      system.neumes.some((neume) => neume.neumeId === 'g2'),
    );
    if (!holding) throw new Error('no system');
    expect(holding.neumes.map((neume) => neume.neumeId)).toEqual(['g2']);
    expect(holding.neumes[0]?.bounds.width).toBeGreaterThan(staffEndX);
    expectEveryNote(layout, [[2, 4], [3, 2, 1], wide, [2, 4], [3, 2]]);
  });
});

describe('oversized groups, first measurement (CN-5B plan, CN-5B-3)', () => {
  it.each([46, 64, 128, 255])(
    'one group of %i notes lays out, terminates and places every note',
    (length) => {
      const pitches = walk(length, length);
      const layout = layoutChant(documentOf([pitches]), measure);
      expectEveryNote(layout, [pitches]);
      expect(neumesOf(layout)).toHaveLength(1);
    },
  );

  it.each([46, 64])(
    'the canvas contains all ink of one group of %i notes',
    (length) => {
      const layout = layoutChant(documentOf([walk(length, length)]), measure);
      for (const neume of neumesOf(layout)) {
        const ink = getInkBounds(neume.ink);
        expect(layout.x).toBeLessThanOrEqual(ink.x);
        expect(layout.x + layout.width).toBeGreaterThanOrEqual(
          ink.x + ink.width,
        );
        expect(layout.y).toBeLessThanOrEqual(ink.y);
        expect(layout.y + layout.height).toBeGreaterThanOrEqual(
          ink.y + ink.height,
        );
      }
    },
  );
  // 128 and 255 notes: the canvas need not contain all ink. The Stage 11A
  // canvas safeguard bounds horizontal growth at the score width plus
  // `offStaffCanvasMargin` (720 + 1,200 units); these groups' ink is wider
  // (this 128-note walk reaches 1,980, the 255-note walk 3,726.5). Reported as
  // an unmet gate in the CN-5B-3 PR, with options; not changed here.
});
