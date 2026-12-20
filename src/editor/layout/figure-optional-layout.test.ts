/**
 * CN-5B-3: documents holding groups with no figure, through production
 * `layoutChant`: systems, wrapping, custodes, insertion slots, selection
 * bounds, lyric anchors and the isolated-oversize behaviour.
 */
import { describe, expect, it } from 'vitest';
import { lyricGraphemes } from '../domain/lyric-alignment';
import { uncheckedGroup } from '../domain/neume-test-support';
import { neumeSelectionBounds } from '../rendering/neume-selection-bounds';
import { staffEndX, staffStartX } from './staff-metrics';
import { layoutChant, type ChantLayout } from './layout-chant';
import type { MeasureLyricText } from './lyric-text-metrics';
import {
  getInkBounds,
  interNeumeInkGap,
  type LayoutBounds,
} from './neume-geometry';
import {
  documentOf,
  everyMark,
  unnamed,
  walk,
} from './figure-optional-layout-test-support';
import { ordinaryNoteWidthAllowance } from './group-containment';
import { offStaffCanvasMargin } from './system-vertical-layout';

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
  const lengths = [46, 64, 128, 255] as const;
  /** Representative contours of `length` notes, each with no figure. */
  const contoursOf = (length: number): [string, number[]][] => [
    ['stepwise walk', walk(length, length)],
    ['wide leaps', walk(length + 1, length, 7, -10, 20)],
    [
      'repeated pitches',
      Array.from({ length }, (_, i) => [4, 4, 4, 5, 5, 3, 3, 2][i % 8] ?? 4),
    ],
    // A Porrectus part on every third note, each first interval 9 positions.
    [
      'wide constructions',
      Array.from({ length }, (_, i) => [7, -2, 0][i % 3] ?? 0),
    ],
  ];
  const cases = lengths.flatMap((length) =>
    contoursOf(length).flatMap(([name, pitches]) => [
      { length, name, pitches, marked: false },
      { length, name, pitches, marked: true },
    ]),
  );

  /** One group, with both episemata on every note and a final mora. */
  const documentWith = (pitches: readonly number[], marked: boolean) => {
    const document = documentOf([pitches]);
    if (!marked) return document;
    return {
      ...document,
      neumes: document.neumes.map((neume) => {
        const marks = everyMark(neume.notes.length);
        return uncheckedGroup(
          neume.id,
          neume.notes.map((note, i) => ({ ...note, ...marks[i] })),
        );
      }),
    };
  };

  const right = (bounds: { x: number; width: number }) =>
    bounds.x + bounds.width;

  it.each(cases)(
    'contains one group of $length notes ($name, marked: $marked) in the canvas, staff, slots and targets',
    ({ length, pitches, marked }) => {
      expect(unnamed(pitches)).toBe(true);
      const layout = layoutChant(documentWith(pitches, marked), measure);
      expectEveryNote(layout, [pitches]);
      const [system] = layout.systems;
      const neume = system?.neumes[0];
      if (!system || !neume || layout.systems.length !== 1)
        throw new Error('one system holding the group');
      // The group's ordinary width is within its length-aware allowance.
      expect(neume.bounds.width).toBeLessThanOrEqual(
        length * ordinaryNoteWidthAllowance,
      );
      expect(right(neume.bounds)).toBeGreaterThan(staffEndX);
      const inCanvas = (bounds: LayoutBounds, label: string) => {
        expect(bounds.x, label).toBeGreaterThanOrEqual(layout.x);
        expect(right(bounds), label).toBeLessThanOrEqual(right(layout));
        expect(bounds.y, label).toBeGreaterThanOrEqual(layout.y);
        expect(bounds.y + bounds.height, label).toBeLessThanOrEqual(
          layout.y + layout.height,
        );
      };
      // All ink (body, ledgers, signs) and every pointer target.
      inCanvas(neume.bounds, 'bounds');
      inCanvas(getInkBounds(neume.ink), 'ink');
      inCanvas(neumeSelectionBounds(neume), 'selection');
      inCanvas(
        {
          x: neume.bounds.x - 7,
          y: neume.bounds.y - 7,
          width: neume.bounds.width + 14,
          height: neume.bounds.height + 14,
        },
        'neume pointer area',
      );
      neume.notes.forEach((note, n) => {
        if (note.hitBounds) inCanvas(note.hitBounds, `note ${n} target`);
        if (marked) expect(note.modifierBounds, `note ${n}`).toBeDefined();
      });
      // The staff runs under every note and past the group.
      for (const line of system.staffLines) {
        expect(line.x1).toBe(staffStartX);
        expect(line.x2).toBeGreaterThan(right(neume.bounds));
        expect(line.x2 + 12).toBeLessThanOrEqual(right(layout));
      }
      // Insertion slots at the group's own boundaries, on the staff.
      const [before, after] = system.slots;
      if (!before || !after || system.slots.length !== 2)
        throw new Error('two slots');
      expect(before.x).toBeLessThan(neume.bounds.x);
      expect(after.x).toBeGreaterThan(right(neume.bounds));
      expect(after.x).toBeLessThanOrEqual((system.staffLines[0]?.x2 ?? 0) - 3);
      expect(after.hitRight).toBe(system.staffLines[0]?.x2);
    },
  );

  it('places trailing divisions, clef changes, custodes and hyphens after a long group', () => {
    const long = walk(128, 128);
    const groups = [[2, 4], long, [3, 2]];
    const base = documentOf(groups);
    const document = {
      ...base,
      divisions: [{ id: 'bar', kind: 'maior' as const, beforeNeumeId: 'g2' }],
      clefChanges: [
        {
          id: 'clef',
          clef: { type: 'f' as const, staffLine: 3 as const },
          beforeNeumeId: 'g2',
          beforeDivisionId: null,
        },
      ],
      // The word continues onto the next system: an outgoing hyphen.
      syllables: base.syllables.map((syllable, s) =>
        s === 2
          ? { ...syllable, boundaryBefore: 'continuation' as const }
          : syllable,
      ),
    };
    const layout = layoutChant(document, measure);
    expectEveryNote(layout, groups);
    const system = layout.systems.find((s) =>
      s.neumes.some((neume) => neume.neumeId === 'g1'),
    );
    const neume = system?.neumes[0];
    if (!system || !neume) throw new Error('no system');
    expect(system.neumes).toHaveLength(1);
    const groupRight = right(neume.bounds);
    const x2 = system.staffLines[0]?.x2 ?? 0;
    const events = [
      ...system.divisions,
      ...system.clefChanges,
      ...system.custodes,
    ];
    expect(system.divisions).toHaveLength(1);
    expect(system.clefChanges).toHaveLength(1);
    expect(system.custodes.filter((c) => c.outgoing)).toHaveLength(1);
    for (const event of events) {
      expect(event.bounds.x).toBeGreaterThan(groupRight);
      expect(right(event.bounds)).toBeLessThan(x2);
      expect(right(event.bounds)).toBeLessThanOrEqual(right(layout));
    }
    const hyphen = system.hyphens.find((h) => h.outgoing);
    if (!hyphen) throw new Error('no outgoing hyphen');
    expect(hyphen.x).toBeGreaterThan(groupRight);
    expect(hyphen.x).toBeLessThan(right(layout));
    // Slots either side of the bar and the clef lie after the group.
    for (const slot of system.slots.slice(1)) {
      expect(slot.x).toBeGreaterThan(groupRight);
      expect(slot.x).toBeLessThanOrEqual(x2 - 3);
    }
  });

  it('keeps normal systems at their wrapping width beside an oversized group', () => {
    const shortGroups = Array.from({ length: 24 }, (_, g) =>
      g % 2 ? [3, 2, 1] : [2, 4],
    );
    const groups = [
      ...shortGroups.slice(0, 12),
      walk(255, 255),
      ...shortGroups.slice(12),
    ];
    const withLong = layoutChant(documentOf(groups), measure);
    const without = layoutChant(documentOf(shortGroups), measure);
    expectEveryNote(withLong, groups);
    const normal = withLong.systems.filter(
      (system) => !system.neumes.some((neume) => neume.neumeId === 'g12'),
    );
    expect(normal.length).toBeGreaterThan(1);
    for (const system of normal) {
      for (const line of system.staffLines) expect(line.x2).toBe(staffEndX);
      for (const neume of system.neumes)
        expect(right(neume.bounds)).toBeLessThanOrEqual(staffEndX);
    }
    // The systems before the long group are those of the same document
    // without it.
    const first = withLong.systems[0];
    expect(first?.neumes.map((neume) => neume.bounds)).toEqual(
      without.systems[0]?.neumes.map((neume) => neume.bounds),
    );
    expect(without.width).toBe(720);
  });

  it.each([46, 255])(
    'bounds canvas growth from extreme intervals in one group of %i notes',
    (length) => {
      // Every Porrectus part's first interval reaches 10^12 positions, and
      // one note the largest safe pitch: interval-proportional ribbons make
      // the group ~10^13 units wide.
      const far = 1e12;
      const pitches = Array.from({ length }, (_, i) => [far, 0, 1][i % 3] ?? 0);
      pitches[length - 1] = Number.MAX_SAFE_INTEGER;
      expect(unnamed(pitches)).toBe(true);
      const layout = layoutChant(documentOf([pitches]), measure);
      expectEveryNote(layout, [pitches]);
      const system = layout.systems[0];
      const neume = system?.neumes[0];
      if (!system || !neume) throw new Error('no group');
      expect(neume.bounds.width).toBeGreaterThan(1e13);
      const allowance = neume.bounds.x + length * ordinaryNoteWidthAllowance;
      // Linear in the note count, independent of the intervals.
      expect(right(layout)).toBeLessThanOrEqual(
        allowance + offStaffCanvasMargin,
      );
      expect(layout.x).toBeGreaterThanOrEqual(-offStaffCanvasMargin);
      for (const line of system.staffLines)
        expect(line.x2).toBe(allowance + interNeumeInkGap);
      for (const slot of system.slots)
        expect(slot.x).toBeLessThanOrEqual(right(layout));
      // Vertically, the Stage 11A band.
      expect(system.height).toBeLessThanOrEqual(
        220 + 2 * offStaffCanvasMargin + 80,
      );
    },
  );
});
