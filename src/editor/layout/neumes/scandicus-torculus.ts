import type { StaffPosition } from '../../domain/chant-document';
import {
  geometryContext,
  headContours,
  firstHeadHalfWidth,
  finishGeometry,
  note,
  engravingStaffStep,
  type NoteGeometry,
  type InkShape,
  type NeumeGeometry,
} from './shared';
import { buildPunctum } from './punctum';

/**
 * Scandicus ownership, steps 1 and 2 (CN-4 plan, section 2.5), shared by the
 * (1,1) Punctum + Pes and the fitted Scandicus with a step first interval:
 * the first target's right edge and each upper target's left edge are set to
 * the upper column's left edge. Assignment, not clamping; in place.
 */
export function assignScandicusColumns(
  notes: readonly NoteGeometry[],
  columnX: number,
): void {
  const [firstNote, ...upper] = notes;
  if (!firstNote) throw new Error('A Scandicus has a first note');
  const firstTarget = firstNote.hitBounds;
  firstTarget.width = columnX - firstTarget.x;
  for (const n of upper) {
    const target = n.hitBounds;
    const right = target.x + target.width;
    target.x = columnX;
    target.width = right - target.x;
  }
}

/**
 * Scandicus ownership, step 3: the upper pair split vertically at `split`,
 * the middle target's top raised to it and the upper target's bottom
 * lowered to it. In place.
 */
export function splitScandicusUpperPair(
  notes: readonly NoteGeometry[],
  split: number,
): void {
  const [, middle, upper] = notes;
  if (!middle || !upper) throw new Error('A Scandicus has three notes');
  const middleTarget = middle.hitBounds;
  const bottom = middleTarget.y + middleTarget.height;
  middleTarget.y = Math.max(middleTarget.y, split);
  middleTarget.height = bottom - middleTarget.y;
  const upperTarget = upper.hitBounds;
  upperTarget.height =
    Math.min(upperTarget.y + upperTarget.height, split) - upperTarget.y;
}

/**
 * The fitted three-note Scandicus and the Torculus. The (1,1) Scandicus is
 * not drawn here: it resolves to Punctum + Pes (ADR 0030).
 */

export function buildScandicusOrTorculus(
  kind: 'scandicus' | 'torculus',
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
): NeumeGeometry {
  const { first, x, y, move, shape } = geometryContext(
    positions,
    leftX,
    bottomStaffY,
  );
  let notes: NoteGeometry[];
  let ink: readonly InkShape[];
  const lyricAnchorX = x + firstHeadHalfWidth(kind);
  const second = positions[1];
  const third = positions[2];
  if (second === undefined || third === undefined || positions.length !== 3)
    throw new Error('A three-note neume must have exactly three pitches');
  const a = second - first;
  const b = Math.abs(third - second);
  const u = (first - second) * engravingStaffStep;
  const v = (first - third) * engravingStaffStep;
  const h = a === 1 ? 12 : 10.5;
  const { crown, underside } = headContours(move, y);

  if (kind === 'scandicus') {
    if (a === 1 && b === 1)
      throw new Error('The (1,1) Scandicus is drawn as Punctum + Pes');
    const firstGeometry = buildPunctum([first], x, bottomStaffY);
    const top = v - (b === 1 ? 8 : 6);
    const upperCrown = crown(h, top);
    const upperReturn = `V${y + v + 6} Q${move(h + 8, v + 4)} ${move(h, v + 4)}`;
    const upper = shape(
      `${upperCrown} V${y + v + 6} H${x + h + 10.5} Q${move(h + 8, v + 4)} ${move(h, v + 4)} Z`,
      h,
      top,
      12,
      v + 6 - top,
    );
    const middleTop =
      a === 1
        ? `M${move(h, u - 6)} H${x + h + 12}`
        : `M${move(h, u - 3)} C${move(h + 3, u - 4)} ${move(h + 8, u - 6)} ${move(h + 10.5, u - 6)} H${x + h + 12}`;
    const hook = `V${y + u + 6} C${move(h + 8, u + 4)} ${move(h + 3, u + 6)} ${move(h + 1.5, u + 9)}`;
    const middleBottom = a === 1 ? underside(h, u) : `${hook} H${x + h}`;
    const middle = shape(
      `${middleTop} ${middleBottom} Z`,
      h,
      u - 6,
      12,
      a === 1 ? 12 : 15,
    );
    notes = [
      firstGeometry.notes[0],
      note(middle, x + h + 6, y + u),
      note(upper, x + h + 6, y + v),
    ];
    if (a === 1) {
      // No invented ascending stroke: the reference begins with an
      // unmodified Punctum. The upper pair alone has a continuous join.
      ink = [
        firstGeometry.ink[0],
        shape(
          `${upperCrown} ${middleBottom} V${y + u - 6} H${x + h + 10.5} ${upperReturn} Z`,
          h,
          top,
          12,
          u + 6 - top,
        ),
      ];
    } else {
      const firstTop = `M${move(0, -4)} C${move(0, -5.4)} ${move(3, -6)} ${move(6, -6)} H${x + 12}`;
      notes[0] = note(
        shape(`${firstTop} ${underside(0, 0)} Z`, 0, -6, 12, 12),
        x + 6,
        y,
      );
      // Trace the joined outer boundary once, including the middle hook
      // and the upper indentation. No independently composited join pieces.
      const d = `M${move(0, -4)} C${move(0, -5.4)} ${move(3, -6)} ${move(6, -6)} H${x + h} V${y + u - 3} C${move(h + 3, u - 4)} ${move(h + 8, u - 6)} ${move(h + 10.5, u - 6)} ${upperReturn} ${upperCrown.replace('M', 'L')} ${hook} ${underside(0, 0)} Z`;
      ink = [shape(d, 0, top, h + 12, 6 - top)];
    }
    // First versus upper column: horizontal ownership. Within that column,
    // split padded controls vertically at nominal pitches, not optical boxes.
    if (a === 1) assignScandicusColumns(notes, x + h);
    splitScandicusUpperPair(notes, y + (u + v) / 2);
  } else {
    const z = h + (b === 1 ? 12 : 10.5);
    const firstTop = `M${move(0, -4)} C${move(0, -5.4)} ${move(3, -6)} ${move(6, -6)}`;
    const risingContact =
      a === 1 ? `H${x + 10.5} L${move(12, -7.5)}` : `H${x + h}`;
    const middleCrown = crown(h, u - 6);
    const descendingContact =
      b === 1 ? `V${y + u + 7.5} L${move(h + 10.5, u + 6)}` : `V${y + u + 6}`;
    const middleScoop = `C${move(h + 9, u + 6)} ${move(h + 8, u + 4.8)} ${move(h + 6, u + 4.8)} C${move(h + 4, u + 4.8)} ${move(h + 3, u + 6)} ${move(a === 1 ? h : h + 1.5, u + 6)}`;
    const lastTop = `H${x + z + 6} C${move(z + 9, v - 6)} ${move(z + 12, v - 5.4)} ${move(z + 12, v - 4)}`;
    notes = [
      note(
        shape(
          `${firstTop} ${a === 1 ? risingContact : `H${x + 12}`} ${underside(0, 0)} Z`,
          0,
          a === 1 ? -7.5 : -6,
          12,
          a === 1 ? 13.5 : 12,
        ),
        x + 6,
        y,
      ),
      note(
        shape(
          `${middleCrown} ${descendingContact} ${middleScoop} H${x + h} Z`,
          h,
          u - 6,
          12,
          b === 1 ? 13.5 : 12,
        ),
        x + h + 6,
        y + u,
      ),
      note(
        shape(
          `M${move(z, v - 6)} ${lastTop} ${underside(z, v)} H${x + z} Z`,
          z,
          v - 6,
          12,
          12,
        ),
        x + z + 6,
        y + v,
      ),
    ];
    const d = `${firstTop} ${risingContact} ${middleCrown.replace('M', 'L')} V${y + v - 6} ${lastTop} ${underside(z, v)} H${x + z} ${descendingContact} ${middleScoop} ${underside(0, 0)} Z`;
    ink = [shape(d, 0, u - 6, z + 12, Math.max(6, v + 6) - (u - 6))];
    // Partition adjacent padding at shared x edges. Wider heads keep full
    // padding: clipping those to columns would make visible edges unclickable.
    for (let i = 0; i < 2; i++) {
      if ((i === 0 ? a : b) !== 1) continue;
      const current = notes[i];
      const next = notes[i + 1];
      const split = next.x + (current.x + current.width - next.x) / 2;
      const target = current.hitBounds;
      target.width = split - target.x;
      const nextTarget = next.hitBounds;
      const right = nextTarget.x + nextTarget.width;
      nextTarget.x = split;
      nextTarget.width = right - split;
    }
  }

  return finishGeometry(notes, ink, lyricAnchorX);
}
