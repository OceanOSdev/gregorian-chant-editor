import type { StaffPosition } from '../../domain/chant-document';
import { clipTarget } from '../neumes/compound-directional';
import { diamondHalfWidth, diamondTargetHalfWidth } from '../neumes/diamonds';
import {
  clearGap,
  engravingStaffStep,
  squareColumn,
  type NeumeGeometry,
  type NoteGeometry,
} from '../neumes/shared';

/**
 * Geometry primitives shared by the seven approved junctions and the
 * general junctions (CN-5A.3 design, section 3.2; CN-5B plan, CN-5B-2), so
 * that no junction arithmetic is written twice. Each approved junction's
 * expressions are unchanged; they read these names instead of literals.
 */

const rectanglePath =
  /^M(-?[\d.e+-]+),(-?[\d.e+-]+) H(-?[\d.e+-]+) V(-?[\d.e+-]+) H(-?[\d.e+-]+) Z$/;

/**
 * A note's target clipped to `[left, right]`, its pointer shape included.
 * `clipTarget` clips the bounds only, which is all the approved junctions
 * need: none clips a note that has a shape. A general junction can clip the
 * Climacus's first head, whose shape is its rectangle, so a rectangular
 * shape is clipped with it. Clipping any other shape is outside the
 * contract and throws.
 */
export function clipNoteTarget(
  note: NoteGeometry,
  left: number,
  right: number,
): NoteGeometry {
  const shape = note.hitShape;
  if (!shape) return clipTarget(note, left, right);
  const target = note.hitBounds;
  // A shaped target the boundary does not cut is left exactly as it is.
  if (left <= target.x && right >= target.x + target.width) return note;
  const clipped = clipTarget(note, left, right);
  const { x, y, width, height } = clipped.hitBounds;
  if (shape.kind !== 'path' || !rectanglePath.test(shape.d))
    throw new Error('Only a rectangular pointer shape can be clipped');
  return {
    ...clipped,
    hitShape: {
      kind: 'path',
      d: `M${x},${y} H${x + width} V${y + height} H${x} Z`,
      bounds: clipped.hitBounds,
    },
  };
}

/** Every target of a part, clipped to `[left, right]`. */
export function clipTargets(
  geometry: NeumeGeometry,
  left: number,
  right: number,
): NeumeGeometry {
  return {
    ...geometry,
    notes: geometry.notes.map((note) => clipNoteTarget(note, left, right)),
  };
}

/**
 * A repeated head's 18-unit target band (ADR 0022): from half the clear gap
 * before the head to half of it after.
 */
export function headBand(note: NoteGeometry): { x: number; width: number } {
  return { x: note.x - clearGap / 2, width: squareColumn + clearGap };
}

/**
 * The left edge of a part placed after diamonds (ADR 0025): the last
 * diamond's centre, its ink half-width and the gap.
 */
export function afterDiamondsLeft(last: NoteGeometry): number {
  return last.anchorX + diamondHalfWidth + clearGap;
}

/** The pointer boundary after diamonds: the last diamond's padded polygon. */
export function afterDiamondsCut(last: NoteGeometry): number {
  return last.anchorX + diamondTargetHalfWidth;
}

/** A square head's underside below its pitch. */
const headUnderside = 6;

/**
 * A rising Porrectus's left stem (ADR 0025): from the stroke's first pitch
 * down to the underside of the head before it, in the stroke's local frame.
 */
export function stemToUnderside(
  strokeFirst: StaffPosition,
  before: StaffPosition,
): number {
  return (strokeFirst - before) * engravingStaffStep + headUnderside;
}

/** Whole staff steps from one note down to another. */
export function stepsBetween(upper: NoteGeometry, lower: NoteGeometry): number {
  return Math.round((lower.anchorY - upper.anchorY) / engravingStaffStep);
}

/** The right edge of a part's ink. */
export function inkRight(geometry: NeumeGeometry): number {
  return geometry.bounds.x + geometry.bounds.width;
}
