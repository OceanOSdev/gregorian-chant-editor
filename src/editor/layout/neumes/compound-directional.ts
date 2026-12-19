import type { StaffPosition } from '../../domain/chant-document';
import { buildPorrectus } from './porrectus';
import {
  engravingStaffStep,
  finishGeometry,
  geometryContext,
  headContours,
  note,
  type InkShape,
  type LayoutBounds,
  type NeumeGeometry,
  type NoteGeometry,
} from './shared';

/** Width of one square head; elements in successive columns abut. */
const headWidth = 12;

/** The four pitches of a compound directional neume, or throws. */
export function fourPitches(
  positions: readonly StaffPosition[],
): [StaffPosition, StaffPosition, StaffPosition, StaffPosition] {
  const [a, b, c, d] = positions;
  if (
    a === undefined ||
    b === undefined ||
    c === undefined ||
    d === undefined ||
    positions.length !== 4
  )
    throw new Error('A compound directional neume has four pitches');
  return [a, b, c, d];
}

/** Restricts a rectangular pointer target to one horizontal ownership band. */
export function clipTarget(
  geometry: NoteGeometry,
  left: number,
  right: number,
): NoteGeometry {
  const target = geometry.hitBounds;
  const x = Math.max(target.x, left);
  const hitBounds: LayoutBounds = {
    ...target,
    x,
    width: Math.min(target.x + target.width, right) - x,
  };
  return { ...geometry, hitBounds };
}

/**
 * Porrectus whose terminal becomes the head of a Clivis: a right-side stem
 * descends to the fourth note, placed as the approved Clivis second head
 * (abutting for a step, overlapping the stem for a skip). A specialized
 * construction (ADR 0030): its join is figure-specific geometry, derived at
 * Gate A (ADR 0025). The other compound directional neumes are composites
 * drawn part by part (`layout/engraving/junctions.ts`).
 */
export function buildPorrectusFlexus(
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
): NeumeGeometry {
  const [first, second, third, fourth] = fourPitches(positions);
  const porrectus = buildPorrectus([first, second, third], leftX, bottomStaffY);
  const terminal = porrectus.notes[2];
  if (!terminal) throw new Error('A Porrectus has three constituents');
  const { y, move, shape } = geometryContext([third], 0, bottomStaffY);
  const { underside } = headContours(move, y);
  const termLeft = terminal.head.bounds.x;
  const right = termLeft + headWidth;
  const adjacent = third - fourth === 1;
  const dy = (third - fourth) * engravingStaffStep;
  const secondX = termLeft + (adjacent ? headWidth : headWidth - 1.5);
  const head = shape(
    `M${move(secondX, dy - 6)} H${secondX + 6} C${move(secondX + 9, dy - 6)} ${move(secondX + 12, dy - 5.4)} ${move(secondX + 12, dy - 4)} ${underside(secondX, dy)} H${secondX} Z`,
    secondX,
    dy - 6,
    headWidth,
    headWidth,
  );
  // The join runs from the terminal's centre down into the fourth head; a
  // step stops just past the shared corner, as in the Clivis contact.
  const joinBottom = adjacent ? 7.5 : dy;
  const join: InkShape = {
    kind: 'rect',
    bounds: { x: right - 1.5, y: y, width: 1.5, height: joinBottom },
    radius: 0,
  };
  const fourthNote = clipTarget(
    note(head, secondX + 6, y + dy),
    right,
    Infinity,
  );
  const notes = [
    ...porrectus.notes.map((geometry, index) =>
      index === 0 ? geometry : clipTarget(geometry, -Infinity, right),
    ),
    fourthNote,
  ];
  return finishGeometry(
    notes,
    [...porrectus.ink, join, head],
    porrectus.lyricAnchorX,
  );
}
