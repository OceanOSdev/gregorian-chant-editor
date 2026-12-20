/**
 * CN-5B-2 review evidence: the narrowly scoped Torculus target-overlap
 * exception, and coverage versus sign-placement clearance of the rising
 * Porrectus's lengthened stem.
 */
import { describe, expect, it } from 'vitest';
import { staffPosition } from '../../domain/chant-document';
import type { LayoutBounds, NeumeGeometry } from '../neumes/shared';
import { drawPart } from './draw-part';
import {
  approvedTorculusOverlaps,
  checkObstacles,
  checkRisingClearance,
  checkTargetsAndInk,
  drawGroup,
  risingStems,
  type Drawing,
} from './junction-geometry-test-support';
import type { OpenEngravingPart } from './open-engraving-construction';
import { partName } from './open-engraving-test-support';

const torculus: OpenEngravingPart = {
  notes: { start: 0, count: 3 },
  type: 'specialized',
  construction: 'torculus',
};

function sharedArea(a: LayoutBounds, b: LayoutBounds): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

/** A drawing whose note `index` has another target (body only). */
function withTarget(
  drawing: Drawing,
  index: number,
  change: (target: LayoutBounds) => LayoutBounds,
): Drawing {
  const body: NeumeGeometry = {
    ...drawing.body,
    notes: drawing.body.notes.map((note, i) =>
      i === index ? { ...note, hitBounds: change(note.hitBounds) } : note,
    ),
  };
  return { ...drawing, body };
}

function partNamed(drawing: Drawing, name: string): number {
  const index = drawing.construction.parts.findIndex(
    (part) => partName(part) === name,
  );
  if (index < 0) throw new Error(`no ${name} in ${drawing.key}`);
  return index;
}

describe('the Torculus target-overlap exception', () => {
  it('lists exactly the pairs the approved Torculus overlaps when drawn alone (1 to 12 steps up and down)', () => {
    const found = new Set<string>();
    for (let up = 1; up <= 12; up++)
      for (let down = 1; down <= 12; down++) {
        const alone = drawPart(
          torculus,
          [0, up, up - down].map(staffPosition),
          0,
          140,
        );
        for (const [i, j] of [
          [0, 1],
          [0, 2],
          [1, 2],
        ] as const) {
          const [a, b] = [alone.notes[i], alone.notes[j]];
          if (a && b && sharedArea(a.hitBounds, b.hitBounds) > 0)
            found.add(`${i},${j}`);
        }
      }
    expect([...found].sort()).toEqual(
      approvedTorculusOverlaps.map(([i, j]) => `${i},${j}`).sort(),
    );
  });

  // Punctum, then a Torculus by unison gap: first/third (dgd) and
  // first/second (dge) overlap as in the standalone builder.
  const thirdPair = drawGroup([0, 0, 2, 0], 'first and third');
  const secondPair = drawGroup([0, 0, 2, 1], 'first and second');

  it('admits the standalone overlaps, unenlarged, in composed groups', () => {
    for (const drawing of [thirdPair, secondPair]) {
      expect(partNamed(drawing, 'torculus')).toBe(1);
      checkTargetsAndInk(drawing);
    }
  });

  it('fails an enlarged first/third or first/second overlap', () => {
    // Note 3 is the Torculus's third, note 2 its second: widen each left.
    const grown = (t: LayoutBounds) => ({
      ...t,
      x: t.x - 1,
      width: t.width + 1,
    });
    expect(() => checkTargetsAndInk(withTarget(thirdPair, 3, grown))).toThrow(
      /notes 1 and 3 overlap/,
    );
    const taller = (t: LayoutBounds) => ({ ...t, height: t.height + 1 });
    expect(() => checkTargetsAndInk(withTarget(secondPair, 2, taller))).toThrow(
      /notes 1 and 2 overlap/,
    );
  });

  it('fails the second/third pair, which the approved Torculus never overlaps', () => {
    const second = thirdPair.body.notes[2]?.hitBounds;
    if (!second) throw new Error('note');
    // Move the third target's top-left corner one unit into the second's.
    const into = (t: LayoutBounds) => {
      const [x, y] = [
        second.x + second.width - 1,
        second.y + second.height - 1,
      ];
      return { x, y, width: t.x + t.width - x, height: t.y + t.height - y };
    };
    expect(() => checkTargetsAndInk(withTarget(thirdPair, 3, into))).toThrow(
      /notes 2 and 3 overlap/,
    );
  });

  it('fails a first/second overlap in a Torculus whose standalone pair does not overlap', () => {
    // dfg…: up three, down one; alone, its first and second do not overlap.
    const drawing = drawGroup([0, 0, 3, 2], 'up three');
    expect(partNamed(drawing, 'torculus')).toBe(1);
    checkTargetsAndInk(drawing);
    const second = drawing.body.notes[2];
    if (!second) throw new Error('note');
    const down = (t: LayoutBounds) => ({
      ...t,
      height: (drawing.body.notes[1]?.hitBounds.y ?? 0) + 1 - t.y,
    });
    expect(() => checkTargetsAndInk(withTarget(drawing, 2, down))).toThrow(
      /notes 1 and 2 overlap/,
    );
  });

  it('fails the same pair of notes in a part that is not a Torculus', () => {
    // Clivis, Clivis, Punctum: make the first Clivis's two targets overlap,
    // as the Torculus's first and second may.
    const drawing = drawGroup([5, 3, 4, 2, 3], 'clivis, clivis');
    expect(partNamed(drawing, 'clivis')).toBe(0);
    checkTargetsAndInk(drawing);
    const grow = (t: LayoutBounds) => ({ ...t, height: t.height + 12 });
    expect(() => checkTargetsAndInk(withTarget(drawing, 0, grow))).toThrow(
      /notes 0 and 1 overlap/,
    );
  });

  it('fails an overlap across parts, even into a Torculus', () => {
    const into = (t: LayoutBounds) => ({
      ...t,
      x: t.x - 10,
      width: t.width + 10,
    });
    expect(() => checkTargetsAndInk(withTarget(thirdPair, 1, into))).toThrow(
      /notes 0 and 1 overlap/,
    );
  });
});

let risingByPreceding: Map<string, Drawing[]> | undefined;

/**
 * Groups that end in a rising Porrectus, by the preceding part's name.
 * Leads of one to three notes (steps −2..+2) from three starts are
 * followed by a Porrectus 1, 2, 3, 5 or 8 steps above the lead's last note,
 * falling 1, 2, 4 or 6 and returning 1, 3 or 5 (wide intervals included).
 * Leads of four notes, which a preceding Clivis needs, are followed from
 * one start by a Porrectus 1, 3 or 8 steps above, falling 1, 4 or 6 and
 * returning 1 or 5. Computed once.
 */
function risingGroups(): Map<string, Drawing[]> {
  if (risingByPreceding) return risingByPreceding;
  const byName = new Map<string, Drawing[]>();
  let seen = 0;
  const leads: number[][] = [[0]];
  for (let length = 2; length <= 4; length++)
    for (const lead of leads.filter((l) => l.length === length - 1))
      for (const step of [-2, -1, 0, 1, 2])
        leads.push([...lead, (lead.at(-1) ?? 0) + step]);
  const add = (pitches: number[]) => {
    const drawing = drawGroup(pitches);
    const parts = drawing.construction.parts;
    const previous = parts.at(-2);
    if (parts.at(-1)?.junction !== 'rising-porrectus' || !previous) return;
    const name = partName(previous);
    const list = byName.get(name) ?? [];
    // Every other case after a Punctum, the commonest lead.
    if (name !== 'punctum' || (seen++ & 1) === 0) list.push(drawing);
    byName.set(name, list);
  };
  const porrectus = (
    before: readonly number[],
    rises: readonly number[],
    falls: readonly number[],
    backs: readonly number[],
  ) => {
    for (const rise of rises)
      for (const fall of falls)
        for (const back of backs) {
          const top = (before.at(-1) ?? 0) + rise;
          add([...before, top, top - fall, top - fall + back]);
        }
  };
  for (const lead of leads)
    if (lead.length < 4)
      for (const start of [-6, 2, 9])
        porrectus(
          lead.map((p) => start + p),
          [1, 2, 3, 5, 8],
          [1, 2, 4, 6],
          [1, 3, 5],
        );
    else
      porrectus(
        lead.map((p) => 2 + p),
        [1, 3, 8],
        [1, 4, 6],
        [1, 5],
      );
  risingByPreceding = byName;
  return byName;
}

describe('the rising Porrectus stem: coverage and clearance', () => {
  it('leaves at most the final portion beside the preceding head uncovered, and that only where the Porrectus head obstacle does not reach', () => {
    // The ancestor's partition (resupinus-stem) has the same exposure:
    // obstacles are conservative stand-ins, not a geometric cover.
    let [covered, exposed] = [0, 0];
    const groups = risingGroups();
    expect([...groups.keys()].sort()).toEqual([
      'clivis',
      'porrectus',
      'punctum',
    ]);
    for (const drawing of [...groups.values()].flat()) {
      checkObstacles(drawing);
      for (const stem of risingStems(drawing))
        if (stem.exposed.length) exposed++;
        else covered++;
    }
    expect(covered).toBeGreaterThan(0);
    expect(exposed).toBeGreaterThan(0);
  });

  it.each([
    ['punctum', 909, 452],
    ['clivis', 288, 128],
    ['porrectus', 936, 476],
  ])(
    'after a %s (%i groups, %i with an exposed final portion): no candidate is decided by the exposed stem, and every placed tick keeps production clearance from the stem',
    (name, groups, withExposure) => {
      const drawings = risingGroups().get(name) ?? [];
      expect(drawings).toHaveLength(groups);
      expect(
        drawings.filter((d) => risingStems(d).some((r) => r.exposed.length)),
      ).toHaveLength(withExposure);
      let smallest = Infinity;
      for (const drawing of drawings)
        smallest = Math.min(smallest, checkRisingClearance(drawing));
      // Production's clearance is 2; the closest tick to any stem is 2.25.
      expect(smallest).toBe(2.25);
    },
  );
});
