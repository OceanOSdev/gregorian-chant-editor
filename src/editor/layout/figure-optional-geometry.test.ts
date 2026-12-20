/**
 * CN-5B-3: geometry of groups with no figure, through production
 * `buildNeumeGeometry` with no figure key. Rhythmic signs (design section
 * 4.1, the figure-optional policy), ledger runs and accidentals (ADR 0021).
 */
import { describe, expect, it } from 'vitest';
import { staffPosition } from '../domain/chant-document';
import { resolveGroupEngraving } from './engraving/resolve-group-engraving';
import { partName } from './engraving/open-engraving-test-support';
import { touchesInk } from './engraving/junction-geometry-test-support';
import { ledgerStrokesNear } from './ledger-lines';
import { accidentalPrefixAdvance } from './accidental-geometry';
import { getInkBounds } from './neume-geometry';
import {
  checkLedgers,
  checkSigns,
  contours,
  drawUnnamed,
  everyMark,
  markAt,
  unnamed,
  walk,
} from './figure-optional-layout-test-support';

const short = [-2, -1, 0, 1, 2];

/** Each adjacent pair of parts of an unnamed group: names, relation, junction. */
function combinations(pitches: readonly number[]): string[] {
  const construction = resolveGroupEngraving({
    positions: pitches.map(staffPosition),
    appearance: pitches.map(() => ({})),
  });
  return construction.parts.flatMap((part, index) => {
    const previous = construction.parts[index - 1];
    if (!previous) return [];
    const last = pitches[previous.notes.start + previous.notes.count - 1] ?? 0;
    const first = pitches[part.notes.start] ?? 0;
    const relation = first > last ? 'above' : first < last ? 'below' : 'on';
    return [
      `${partName(previous)} ${partName(part)} ${relation} ${part.junction}`,
    ];
  });
}

let byCombination: Map<string, number[][]> | undefined;

/** Two groups per junction combination of the 2–7 note window, shortest first. */
function representatives(): Map<string, number[][]> {
  if (byCombination) return byCombination;
  const found = new Map<string, number[][]>();
  for (const pitches of contours([2, 3, 4, 5, 6, 7], short)) {
    if (!unnamed(pitches)) continue;
    for (const combination of combinations(pitches)) {
      const list = found.get(combination) ?? [];
      if (list.length < 2) list.push(pitches);
      found.set(combination, list);
    }
  }
  byCombination = found;
  return found;
}

describe('rhythmic signs on groups with no figure (design section 4.1)', () => {
  it('every unnamed group of up to five notes: both episemata on every note and a final mora, without loss or collision', () => {
    let count = 0;
    for (const pitches of contours([1, 2, 3, 4, 5], short))
      if (unnamed(pitches)) {
        checkSigns(`${pitches}`, pitches, everyMark(pitches.length));
        count++;
      }
    expect(count).toBe(654);
  });

  it('every unnamed group of up to five notes: both episemata on each note position in turn, with a final mora', () => {
    for (const pitches of contours([2, 3, 4, 5], short))
      if (unnamed(pitches))
        for (let index = 0; index < pitches.length; index++)
          checkSigns(
            `${pitches} at ${index}`,
            pitches,
            markAt(pitches.length, index),
          );
  });

  it('two groups of every junction combination: every note position, and every note at once', () => {
    const chosen = representatives();
    expect(chosen.size).toBe(74);
    for (const [combination, groups] of chosen)
      for (const pitches of groups) {
        checkSigns(combination, pitches, everyMark(pitches.length));
        for (let index = 0; index < pitches.length; index++)
          checkSigns(
            `${combination} at ${index}`,
            pitches,
            markAt(pitches.length, index),
          );
      }
  });

  it('rising Porrectus after a Punctum, Clivis and Porrectus, with wide intervals', () => {
    const leads = [
      [4, 4],
      [6, 4, 5, 3],
      [6, 4, 5],
    ];
    let rising = 0;
    for (const lead of leads)
      for (const rise of [1, 2, 3, 5, 8])
        for (const fall of [1, 2, 4, 6])
          for (const back of [1, 3, 5]) {
            const top = (lead.at(-1) ?? 0) + rise;
            const pitches = [...lead, top, top - fall, top - fall + back];
            if (!unnamed(pitches)) continue;
            if (
              combinations(pitches).some((c) => c.endsWith('rising-porrectus'))
            )
              rising++;
            checkSigns(`${pitches}`, pitches, everyMark(pitches.length));
            for (let index = 0; index < pitches.length; index++)
              checkSigns(
                `${pitches} at ${index}`,
                pitches,
                markAt(pitches.length, index),
              );
          }
    expect(rising).toBeGreaterThan(100);
  });

  it.each([
    [4, 6],
    [7, 3],
  ])(
    'wide intervals: seeded walks with steps up to %i (%i seeds of 6 to 24 notes)',
    (widest, seeds) => {
      for (let seed = 1; seed <= seeds; seed++)
        for (const length of [6, 12, 24]) {
          const pitches = walk(seed * 31 + widest, length, widest, -10, 16);
          checkSigns(`${pitches}`, pitches, everyMark(length));
          for (let index = 0; index < length; index += 5)
            checkSigns(
              `${pitches} at ${index}`,
              pitches,
              markAt(length, index),
            );
        }
    },
  );

  it.each([46, 64, 128, 255])(
    'a %i-note group: every note at once, and each fifteenth note alone',
    (length) => {
      const pitches = walk(length, length);
      checkSigns(`${length}`, pitches, everyMark(length));
      for (let index = 0; index < length; index += 15)
        checkSigns(`${length} at ${index}`, pitches, markAt(length, index));
    },
  );

  it('signs never move the body: the unmarked and marked bodies are identical', () => {
    for (const length of [6, 46, 255]) {
      const pitches = walk(length + 7, length, 4, -10, 16);
      const plain = drawUnnamed(pitches);
      const marked = drawUnnamed(pitches, everyMark(length));
      expect(marked.ink.slice(0, plain.ink.length)).toEqual(plain.ink);
      expect(marked.ledgers).toEqual(plain.ledgers);
    }
  });
});

describe('the left-of-ink fallback for groups with no figure (design section 4.1, as amended)', () => {
  /** Ticks placed left of the body's ink: only the fallback puts them there. */
  const leftOfInk = (
    pitches: readonly number[],
    marks: ReturnType<typeof everyMark>,
  ) => {
    const signed = drawUnnamed(pitches, marks);
    const body = getInkBounds(
      signed.ink.slice(0, drawUnnamed(pitches).ink.length),
    );
    return signed.ink.filter(
      (shape) =>
        shape.kind === 'rect' &&
        shape.rasterization === 'vertical-episema' &&
        shape.bounds.x < body.x,
    ).length;
  };

  it('is needed only when both episemata crowd every note, and then places every sign without collision', () => {
    let [groups, needing] = [0, 0];
    for (const pitches of contours([1, 2, 3, 4, 5, 6], short)) {
      if (!unnamed(pitches)) continue;
      groups++;
      if (leftOfInk(pitches, everyMark(pitches.length)) === 0) continue;
      needing++;
      checkSigns(`${pitches}`, pitches, everyMark(pitches.length));
    }
    expect(groups).toBe(3_779);
    // 62 groups need it; without it, each of them throws (CN-5B-3 report).
    expect(needing).toBe(62);
  });

  it('never applies to one marked note: each note position of the short groups places its tick over the ink', () => {
    for (const pitches of contours([2, 3, 4, 5], short))
      if (unnamed(pitches))
        for (let index = 0; index < pitches.length; index++)
          expect(leftOfInk(pitches, markAt(pitches.length, index))).toBe(0);
  });
});

describe('ledger runs across many parts', () => {
  it('above and below the staff, through every part kind', () => {
    const groups = [
      // Zigzags through every ledger region, and long runs off the staff.
      [-8, -6, -7, -5, -9, -9, -4, -10, -8, -9],
      [14, 12, 13, 11, 15, 15, 10, 16, 14, 15],
      [-6, 12, -4, 14, -8, 10, 0, 16, -10, 8],
      ...[46, 64, 128, 255].map((n) => walk(n + 3, n, 4, -12, 18)),
    ];
    for (const pitches of groups) {
      expect(unnamed(pitches)).toBe(true);
      checkLedgers(
        `${pitches.length}`,
        drawUnnamed(pitches),
        pitches.map(staffPosition),
      );
    }
  });

  it('seeded walks of 6 to 40 notes from the staff to six ledgers away', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const pitches = walk(seed, 6 + seed - 1, 4, -12, 18);
      checkLedgers(
        `walk ${seed}`,
        drawUnnamed(pitches),
        pitches.map(staffPosition),
      );
    }
  });
});

describe('accidentals on groups with no figure (ADR 0021, unchanged)', () => {
  const lengths = [2, 3, 5, 8, 13, 46, 64, 128, 255];

  it.each(lengths)('a sign before a %i-note group', (length) => {
    // Two and three notes: the shortest contours with no figure.
    const pitches =
      length === 2
        ? [2, 2]
        : length === 3
          ? [0, 1, 1]
          : walk(length * 3, length);
    expect(unnamed(pitches)).toBe(length !== 2);
    for (const kind of ['flat', 'natural'] as const) {
      const plain = drawUnnamed(pitches, undefined, [], 70);
      const signed = drawUnnamed(
        pitches,
        undefined,
        [{ kind, staffPosition: pitches[0] ?? 0, noteIndex: null }],
        50,
      );
      const glyph = signed.accidentals?.[0];
      if (!glyph) throw new Error('no accidental');
      // The body moves right by the prefix advance and is otherwise drawn
      // as before; the glyph stands left of every body shape.
      expect(signed.bodyInk).toEqual(plain.ink);
      const body = getInkBounds(signed.bodyInk ?? []);
      expect(glyph.ink.bounds.x + glyph.ink.bounds.width).toBeLessThan(body.x);
      expect(accidentalPrefixAdvance).toBe(20);
    }
  });

  it('above a note: at each position of unnamed groups, clear of ink and ledgers', () => {
    const groups = [
      ...[...contours([4, 5], short)].filter(unnamed).slice(0, 120),
      walk(7, 24, 4, -10, 16),
      walk(9, 64, 3),
    ];
    for (const pitches of groups)
      for (
        let index = 0;
        index < pitches.length;
        index += pitches.length > 24 ? 7 : 1
      ) {
        const signed = drawUnnamed(pitches, undefined, [
          {
            kind: 'flat',
            staffPosition: pitches[index] ?? 0,
            noteIndex: index,
          },
        ]);
        const glyph = signed.accidentals?.[0];
        if (!glyph) throw new Error('no accidental');
        const body = signed.bodyInk ?? [];
        expect(body.some((shape) => touchesInk(glyph.ink.bounds, shape))).toBe(
          false,
        );
        expect(
          ledgerStrokesNear(signed.ledgers ?? [], glyph.ink.bounds, 0),
        ).toEqual([]);
        // The first note's sign precedes it; a later note's never sits
        // left of the note it alters (ADR 0021).
        const note = signed.notes[index];
        if (!note) throw new Error('note');
        if (index === 0)
          expect(
            glyph.ink.bounds.x + glyph.ink.bounds.width,
          ).toBeLessThanOrEqual(note.head.bounds.x);
        else
          expect(glyph.ink.bounds.x).toBeGreaterThanOrEqual(note.anchorX - 5);
      }
  });
});
