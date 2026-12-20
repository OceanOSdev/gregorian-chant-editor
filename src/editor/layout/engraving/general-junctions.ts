import type { StaffPosition } from '../../domain/chant-document';
import {
  buildDiamondTail,
  descendingDiamondCenters,
  tailCut,
} from '../neumes/diamonds';
import { buildPorrectus } from '../neumes/porrectus';
import {
  clearGap,
  finishGeometry,
  geometryContext,
  type NeumeGeometry,
} from '../neumes/shared';
import { drawPart } from './draw-part';
import {
  afterDiamondsCut,
  afterDiamondsLeft,
  clipNoteTarget,
  clipTargets,
  headBand,
  inkRight,
  stemToUnderside,
} from './junction-primitives';
import type {
  GeneralJunction,
  OpenEngravingPart,
} from './open-engraving-construction';

/**
 * The general junctions of unnamed constructions (CN-5A.3 design, sections
 * 3.3 to 3.5; CN-5B plan, CN-5B-2). Each restates the arithmetic of the
 * approved junction it descends from in the frame of the preceding part,
 * through the shared primitives. A general junction reads only its
 * neighbours: it is given no neume origin, no first pitch of the group and
 * no group length, so it cannot read them.
 *
 * Pointer ownership: a vertical boundary at the junction, the preceding
 * part's targets clipped on the right and the joined part's on the left,
 * with the exceptions of design section 3.5 noted on each junction.
 */

/** What a general junction may read. */
export interface Neighbours {
  /** The preceding part's built geometry, as ruled so far. */
  readonly previous: NeumeGeometry;
  /** The pitches of the preceding part's notes. */
  readonly previousPositions: readonly StaffPosition[];
  readonly part: OpenEngravingPart;
  /** The pitches of the part to join. */
  readonly positions: readonly StaffPosition[];
  readonly bottomStaffY: number;
}

export interface GeneralJoin {
  /** The preceding part, with the junction's pointer ownership applied. */
  readonly previous: NeumeGeometry;
  readonly joined: NeumeGeometry;
}

export function joinGeneral(
  junction: GeneralJunction,
  neighbours: Neighbours,
): GeneralJoin {
  switch (junction) {
    case 'diamond-tail':
      return joinDiamondTail(neighbours);
    case 'after-diamonds':
      return joinAfterDiamonds(neighbours);
    case 'unison-gap':
      return joinApart(neighbours, true);
    case 'rising-porrectus':
      return joinRisingPorrectus(neighbours);
    case 'adjacent-column':
      return joinAdjacentColumn(neighbours);
    case 'clear-gap':
      return joinApart(neighbours, false);
  }
}

function pitch(positions: readonly StaffPosition[], at: 'first' | 'last') {
  const value = at === 'first' ? positions[0] : positions.at(-1);
  if (value === undefined) throw new Error('A part has at least one note');
  return value;
}

/**
 * Descends from `subpunctis-tail`. Detached diamonds in the frame of the
 * preceding Podatus column: its left ink edge and its lower pitch, as that
 * Podatus's own geometry context gives them. The first gap follows the
 * interval from the Podatus's last note. The cut lies halfway between the
 * column's right edge and the first diamond's left point; it clips the
 * Podatus targets on the right and the diamonds' regions on the left.
 */
function joinDiamondTail({
  previous,
  previousPositions,
  positions,
  bottomStaffY,
}: Neighbours): GeneralJoin {
  if (previousPositions.length !== 2 || positions.length < 1)
    throw new Error('A diamond tail follows a Podatus');
  const { first, x, y, move, shape } = geometryContext(
    previousPositions,
    previous.bounds.x,
    bottomStaffY,
  );
  const centers = descendingDiamondCenters(
    first,
    pitch(previousPositions, 'last'),
    positions,
  );
  const cut = tailCut(centers[0][0]);
  const diamonds = buildDiamondTail(centers, cut, x, y, move, shape);
  return {
    previous: clipTargets(previous, -Infinity, x + cut),
    joined: finishGeometry(
      diamonds,
      diamonds.map((note) => note.head),
      diamonds[0].anchorX,
    ),
  };
}

/**
 * Descends from `resupinus-gap`. The part starts after the last diamond's
 * centre, its half-width and the gap. Its targets are clipped on the left at
 * the last diamond's padded polygon; the diamonds are untouched.
 */
function joinAfterDiamonds({
  previous,
  part,
  positions,
  bottomStaffY,
}: Neighbours): GeneralJoin {
  const last = previous.notes.at(-1);
  if (!last) throw new Error('A part follows diamonds');
  const joined = drawPart(
    part,
    positions,
    afterDiamondsLeft(last),
    bottomStaffY,
  );
  return {
    previous,
    joined: clipTargets(joined, afterDiamondsCut(last), Infinity),
  };
}

/**
 * The unison gap (descends from `repeated-head`) and the clear gap (new,
 * the last resort): the part starts the clear gap after the preceding ink.
 * The boundary is the middle of the gap. At a unison gap a single head on
 * either side is also held to its 18-unit band, as repeated heads are; the
 * band only ever narrows a target.
 */
function joinApart(
  { previous, part, positions, bottomStaffY }: Neighbours,
  unison: boolean,
): GeneralJoin {
  const right = inkRight(previous);
  const boundary = right + clearGap / 2;
  const banded = (geometry: NeumeGeometry) =>
    unison && geometry.notes.length === 1
      ? {
          ...geometry,
          notes: geometry.notes.map((note) => {
            const band = headBand(note);
            return clipNoteTarget(note, band.x, band.x + band.width);
          }),
        }
      : geometry;
  const joined = drawPart(part, positions, right + clearGap, bottomStaffY);
  return {
    previous: clipTargets(banded(previous), -Infinity, boundary),
    joined: clipTargets(banded(joined), boundary, Infinity),
  };
}

/**
 * Descends from `resupinus-stem`. The Porrectus starts at the preceding
 * ink's right edge, its left stem lengthened from the stroke's first pitch
 * to the underside of the preceding part's last head. The preceding targets
 * are clipped on the right there; only the stroke's first target is clipped
 * on the left.
 */
function joinRisingPorrectus({
  previous,
  previousPositions,
  part,
  positions,
  bottomStaffY,
}: Neighbours): GeneralJoin {
  if (part.type !== 'element' || part.element !== 'porrectus')
    throw new Error('A rising Porrectus joins a Porrectus');
  const strokeX = inkRight(previous);
  const porrectus = buildPorrectus(
    positions,
    strokeX,
    bottomStaffY,
    stemToUnderside(
      pitch(positions, 'first'),
      pitch(previousPositions, 'last'),
    ),
  );
  return {
    previous: clipTargets(previous, -Infinity, strokeX),
    joined: {
      ...porrectus,
      notes: porrectus.notes.map((note, index) =>
        index === 0 ? clipNoteTarget(note, strokeX, Infinity) : note,
      ),
    },
  };
}

/**
 * Descends from `staircase-column` and `flexus-column`. The part starts at
 * the preceding ink's right edge; the boundary is that edge.
 */
function joinAdjacentColumn({
  previous,
  part,
  positions,
  bottomStaffY,
}: Neighbours): GeneralJoin {
  const columnX = inkRight(previous);
  const joined = drawPart(part, positions, columnX, bottomStaffY);
  return {
    previous: clipTargets(previous, -Infinity, columnX),
    joined: clipTargets(joined, columnX, Infinity),
  };
}
