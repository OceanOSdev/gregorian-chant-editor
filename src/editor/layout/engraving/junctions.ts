import type { StaffPosition } from '../../domain/chant-document';
import { clipTarget, fourPitches } from '../neumes/compound-directional';
import {
  buildDiamondTail,
  descendingDiamondCenters,
  tailCut,
} from '../neumes/diamonds';
import { buildPorrectus } from '../neumes/porrectus';
import {
  assignScandicusColumns,
  splitScandicusUpperPair,
} from '../neumes/scandicus-torculus';
import {
  clearGap,
  engravingStaffStep,
  finishGeometry,
  geometryContext,
  squareColumn,
  type NeumeGeometry,
} from '../neumes/shared';
import { drawPart, partPositions } from './draw-part';
import type { Junction } from './engraving-construction';
import { joinGeneral } from './general-junctions';
import {
  afterDiamondsCut,
  afterDiamondsLeft,
  headBand,
  stemToUnderside,
} from './junction-primitives';
import type {
  GeneralJunction,
  OpenEngravingPart,
} from './open-engraving-construction';

/**
 * Junction rules (ADR 0030; CN-4 plan, section 2.5). Each places one part
 * against the geometry already built and applies its own pointer-ownership
 * rule, moved unchanged from the recipe that owned it, with the same
 * expressions and order of operations. The rules are kept apart even where
 * their arithmetic agrees (decision O4).
 */

/** The neume being drawn. */
export interface NeumeFrame {
  readonly positions: readonly StaffPosition[];
  readonly leftX: number;
  readonly bottomStaffY: number;
}

/** A part to join, with everything its junction may read or rule. */
export interface Joining {
  readonly part: OpenEngravingPart;
  /** The part's index in its construction (at least 1). */
  readonly index: number;
  /** Whether no part follows it. */
  readonly last: boolean;
  /**
   * The parts built so far, in order. A junction that rules a preceding
   * part's pointer ownership replaces that part's entry or, where its rule
   * assigns targets in place, edits them.
   */
  readonly built: NeumeGeometry[];
  readonly frame: NeumeFrame;
}

/**
 * The joined part's geometry. Preceding parts the junction rules are
 * replaced in, or edited in place within, `joining.built`. A general
 * junction (CN-5B-2) is given only its neighbours, never the neume frame.
 */
export function joinPart(
  junction: Junction | GeneralJunction,
  joining: Joining,
): NeumeGeometry {
  switch (junction) {
    case 'diamond-tail':
    case 'after-diamonds':
    case 'unison-gap':
    case 'rising-porrectus':
    case 'adjacent-column':
    case 'clear-gap':
      return joinNeighbours(junction, joining);
    case 'repeated-head':
      return joinRepeatedHead(joining);
    case 'scandicus-adjacent-pes':
      return joinScandicusAdjacentPes(joining);
    case 'staircase-column':
      return joinStaircaseColumn(joining);
    case 'subpunctis-tail':
      return joinSubpunctisTail(joining);
    case 'flexus-column':
      return joinFlexusColumn(joining);
    case 'resupinus-stem':
      return joinResupinusStem(joining);
    case 'resupinus-gap':
      return joinResupinusGap(joining);
  }
}

function joinNeighbours(
  junction: GeneralJunction,
  joining: Joining,
): NeumeGeometry {
  const { part, index, built, frame } = joining;
  const previous = preceding(joining);
  const { start } = part.notes;
  const { previous: ruled, joined } = joinGeneral(junction, {
    previous,
    previousPositions: frame.positions.slice(
      start - previous.notes.length,
      start,
    ),
    part,
    positions: partPositions(part, frame.positions),
    bottomStaffY: frame.bottomStaffY,
  });
  built[index - 1] = ruled;
  return joined;
}

function preceding({ built, index }: Joining): NeumeGeometry {
  const part = built[index - 1];
  if (!part) throw new Error('A junction needs a preceding part');
  return part;
}

/** Modern Vatican square heads: 12-unit heads with a 6-unit clear gap. */
const repeatedHeadAdvance = squareColumn + clearGap;

/**
 * The lyric anchor of repeated heads: the centre of all heads, not the
 * first (ADR 0022).
 */
export function centreOfHeads(leftX: number, count: number): number {
  return leftX + (squareColumn + (count - 1) * repeatedHeadAdvance) / 2;
}

/**
 * Repeated heads (ADR 0022): head `i` at `leftX + 18 i`. Every head's target
 * is assigned its 18-unit band, `x = head.x − 3`. Assignment is idempotent,
 * so the junction rules both heads, and the first head is covered although
 * the first part has no junction.
 */
function joinRepeatedHead(joining: Joining): NeumeGeometry {
  const { part, index, built, frame } = joining;
  const head = drawPart(
    part,
    partPositions(part, frame.positions),
    frame.leftX + index * repeatedHeadAdvance,
    frame.bottomStaffY,
  );
  built[index - 1] = withRepeatedHeadBands(preceding(joining));
  return withRepeatedHeadBands(head);
}

function withRepeatedHeadBands(geometry: NeumeGeometry): NeumeGeometry {
  return {
    ...geometry,
    notes: geometry.notes.map((note) => ({
      ...note,
      hitBounds: { ...note.hitBounds, ...headBand(note) },
    })),
  };
}

/** The (1,1) Scandicus upper column: one head on, the first interval a step. */
const scandicusStepColumn = squareColumn;

/**
 * The (1,1) Scandicus: the approved Podatus one column after the Punctum,
 * unjoined. The Scandicus ownership steps 1 and 2 (shared with the fitted
 * Scandicus) set the column edge on both sides, then step 3 applies the
 * Scandicus vertical split to the upper pair again. In place, in order.
 */
function joinScandicusAdjacentPes(joining: Joining): NeumeGeometry {
  const { part, frame } = joining;
  const { x, y } = geometryContext(
    frame.positions,
    frame.leftX,
    frame.bottomStaffY,
  );
  const [first, second, third] = frame.positions;
  if (first === undefined || second === undefined || third === undefined)
    throw new Error('A three-note neume must have exactly three pitches');
  const columnX = x + scandicusStepColumn;
  const pes = drawPart(
    part,
    partPositions(part, frame.positions),
    columnX,
    frame.bottomStaffY,
  );
  const notes = [...preceding(joining).notes, ...pes.notes];
  assignScandicusColumns(notes, columnX);
  const u = (first - second) * engravingStaffStep;
  const v = (first - third) * engravingStaffStep;
  splitScandicusUpperPair(notes, y + (u + v) / 2);
  return pes;
}

/** Horizontal advance from one staircase column to the next. */
const columnAdvance = squareColumn;

/**
 * The extended Scandicus staircase (ADR 0024): part `i` in column `i`, at
 * `leftX + 12 i`. Every part's targets are clamped to its column band, the
 * first band open on the left and the last open on the right, once each:
 * the first junction also clamps the first part, which has no junction of
 * its own. Each Podatus keeps its internal vertical split.
 */
function joinStaircaseColumn(joining: Joining): NeumeGeometry {
  const { part, index, last, built, frame } = joining;
  const columnX = (column: number) => frame.leftX + column * columnAdvance;
  const element = drawPart(
    part,
    partPositions(part, frame.positions),
    columnX(index),
    frame.bottomStaffY,
  );
  if (index === 1)
    built[0] = clampToColumn(
      preceding(joining),
      -Infinity,
      columnX(0) + columnAdvance,
    );
  return clampToColumn(
    element,
    columnX(index),
    last ? Infinity : columnX(index) + columnAdvance,
  );
}

function clampToColumn(
  element: NeumeGeometry,
  left: number,
  right: number,
): NeumeGeometry {
  return {
    ...element,
    notes: element.notes.map((geometry) => {
      const target = geometry.hitBounds;
      const targetLeft = Math.max(target.x, left);
      const targetRight = Math.min(target.x + target.width, right);
      return {
        ...geometry,
        hitBounds: {
          ...target,
          x: targetLeft,
          width: targetRight - targetLeft,
        },
      };
    }),
  };
}

/**
 * Pes subpunctis (ADR 0023): detached descending diamonds after the
 * Podatus, in the neume's frame (its first pitch and `leftX`). The first gap
 * follows the interval from the apex, the preceding part's last pitch. The
 * cut lies halfway between the Podatus column's right edge (12) and the
 * first diamond's left point. It clamps the Podatus targets on the right and
 * the diamonds' pointer regions on the left.
 */
function joinSubpunctisTail(joining: Joining): NeumeGeometry {
  const { part, index, built, frame } = joining;
  const tail = partPositions(part, frame.positions);
  const apex = frame.positions[part.notes.start - 1];
  if (apex === undefined || tail.length < 2)
    throw new Error('A Pes subpunctis needs a Podatus and at least two tails');
  const { first, x, y, move, shape } = geometryContext(
    frame.positions,
    frame.leftX,
    frame.bottomStaffY,
  );
  const centers = descendingDiamondCenters(first, apex, tail);
  const cut = tailCut(centers[0][0]);
  const pes = preceding(joining);
  built[index - 1] = {
    ...pes,
    notes: pes.notes.map((note) => ({
      ...note,
      hitBounds: {
        ...note.hitBounds,
        width:
          Math.min(note.hitBounds.x + note.hitBounds.width, x + cut) -
          note.hitBounds.x,
      },
    })),
  };
  const diamonds = buildDiamondTail(centers, cut, x, y, move, shape);
  return finishGeometry(
    diamonds,
    diamonds.map((note) => note.head),
    diamonds[0].anchorX,
  );
}

/** The Scandicus flexus Clivis: one head after the Podatus. */
const flexusColumnOffset = squareColumn;

/**
 * Scandicus flexus (ADR 0025): the approved Clivis one head after the
 * Podatus. At that column edge the Podatus targets are clamped on the right
 * and the Clivis targets on the left; the Clivis keeps its internal split.
 */
function joinFlexusColumn(joining: Joining): NeumeGeometry {
  const { part, index, built, frame } = joining;
  fourPitches(frame.positions);
  const clivisX = frame.leftX + flexusColumnOffset;
  const clivis = drawPart(
    part,
    partPositions(part, frame.positions),
    clivisX,
    frame.bottomStaffY,
  );
  const pes = preceding(joining);
  built[index - 1] = {
    ...pes,
    notes: pes.notes.map((geometry) =>
      clipTarget(geometry, -Infinity, clivisX),
    ),
  };
  return {
    ...clivis,
    notes: clivis.notes.map((geometry) =>
      clipTarget(geometry, clivisX, Infinity),
    ),
  };
}

/** The Torculus resupinus Porrectus stroke: one head after the Punctum. */
const resupinusStemOffset = squareColumn;

/**
 * Torculus resupinus (ADR 0025, Liber p. 1002): the Porrectus one head
 * after the Punctum, its left stem lengthened from the stroke's first pitch
 * to the underside of the preceding Punctum. The Punctum target is clamped
 * on the right at the stroke; only the Porrectus's first target is clamped
 * on the left, and its ribbon and terminal targets are untouched.
 */
function joinResupinusStem(joining: Joining): NeumeGeometry {
  const { part, index, built, frame } = joining;
  fourPitches(frame.positions);
  if (part.type !== 'element' || part.element !== 'porrectus')
    throw new Error('A resupinus stem joins a Porrectus');
  const stroke = partPositions(part, frame.positions);
  const before = frame.positions[part.notes.start - 1];
  const [second] = stroke;
  if (before === undefined || second === undefined)
    throw new Error('A resupinus stem follows a Punctum');
  const strokeX = frame.leftX + resupinusStemOffset;
  const porrectus = buildPorrectus(
    stroke,
    strokeX,
    frame.bottomStaffY,
    stemToUnderside(second, before),
  );
  const punctum = preceding(joining);
  built[index - 1] = {
    ...punctum,
    notes: punctum.notes.map((geometry) =>
      clipTarget(geometry, -Infinity, strokeX),
    ),
  };
  return {
    ...porrectus,
    notes: porrectus.notes.map((geometry, note) =>
      note === 0 ? clipTarget(geometry, strokeX, Infinity) : geometry,
    ),
  };
}

/**
 * Climacus resupinus (ADR 0025, Liber pp. xxj, 361): a detached Punctum
 * after the Climacus's last diamond, at its centre plus the diamond's ink
 * half-width (7) and the optical gap. Its target is clamped on the left at
 * the diamond's padded polygon (centre + 11). The Climacus targets are
 * untouched.
 */
function joinResupinusGap(joining: Joining): NeumeGeometry {
  const { part, frame } = joining;
  fourPitches(frame.positions);
  const last = preceding(joining).notes.at(-1);
  if (!last) throw new Error('A Climacus has three constituents');
  const punctum = drawPart(
    part,
    partPositions(part, frame.positions),
    afterDiamondsLeft(last),
    frame.bottomStaffY,
  );
  return {
    ...punctum,
    notes: punctum.notes.map((geometry) =>
      clipTarget(geometry, afterDiamondsCut(last), Infinity),
    ),
  };
}
