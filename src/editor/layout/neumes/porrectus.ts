import type { StaffPosition } from '../../domain/chant-document';
import {
  geometryContext,
  firstHeadHalfWidth,
  finishGeometry,
  note,
  engravingStaffStep,
  type NoteGeometry,
  type InkShape,
  type NeumeGeometry,
} from './shared';
import { clivisStemLength } from './podatus-clivis';

type Point = readonly [number, number];

/**
 * The refined descending ribbon (porrectus-refinement, superseding the
 * Climacus/Porrectus-stage sweep; docs/engraving-metrics.md). Each edge is
 * one cubic between fixed end points; its end slopes are multiples of the
 * edge's mean slope and its handles fractions of its run, so the sweep
 * scales with the interval (steep at the stem, easing into the terminal)
 * and keeps a broad pen's natural thinning on wide descents.
 */
const ribbon = {
  /** The upper edge meets the terminal column at u − 4.5. */
  upperRise: 4.5,
  upperStartSlope: 1.365,
  upperEndSlope: 0.372,
  upperStartHandle: 0.2,
  upperEndHandle: 0.5,
  /** The lower edge meets the stem's right edge here, below the first pitch. */
  shoulder: 8.3,
  lowerStartSlope: 1.887,
  lowerEndSlope: 0.58,
  lowerStartHandle: 0.3,
  lowerEndHandle: 0.35,
} as const;

/** The flat lens-shaped eye between the terminal and the ribbon (≈3.7). */
const eye = {
  /** The hook's first handle, continuing the ribbon top's end slope. */
  hookHandle: 2.5,
  /** The hook's lower control, above the second pitch. */
  hookRise: 2.2,
  /** The underside's flat controls, below the third pitch. */
  underside: 4.35,
} as const;

/** Horizontal run of the toe's rounded corner and of its flat bottom. */
const toeCorner = 2.5;
const toeFlat = 3;

/**
 * A cubic from `from` to `to` leaving and arriving at the given slopes
 * (dy/dx), with handles measured along x.
 */
function sweep(
  from: Point,
  to: Point,
  slopes: readonly [number, number],
  handles: readonly [number, number],
): readonly [Point, Point, Point, Point] {
  return [
    from,
    [from[0] + handles[0], from[1] + handles[0] * slopes[0]],
    [to[0] - handles[1], to[1] - handles[1] * slopes[1]],
    to,
  ];
}

/**
 * `leftStemBottom` (local y below the first pitch) replaces the ordinary
 * interval-dependent descending stem; Torculus resupinus derives it from the
 * preceding Punctum (ADR 0025). Omitted, the output is the approved recipe.
 */
export function buildPorrectus(
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
  leftStemBottom?: number,
): NeumeGeometry {
  const { first, x, y, move, shape } = geometryContext(
    positions,
    leftX,
    bottomStaffY,
  );
  let notes: NoteGeometry[];
  let ink: readonly InkShape[];
  const lyricAnchorX = x + firstHeadHalfWidth('porrectus');
  const second = positions[1];
  const third = positions[2];
  if (second === undefined || third === undefined)
    throw new Error('A three-note neume must have three pitches');
  const a = first - second;
  const b = Math.abs(third - second);
  const u = a * engravingStaffStep;
  const v = (first - third) * engravingStaffStep;
  const bounds = (dx: number, dy: number, width: number, height: number) => ({
    x: x + dx,
    y: y + dy,
    width,
    height,
  });
  const w = 34 + 8 * (a - 1) + (b === 1 ? 4 : 0);
  const z = w - 12;
  const top = v - (b === 1 ? 8 : 6);
  const stem = leftStemBottom ?? clivisStemLength(a);
  const at = ([px, py]: Point) => move(px, py);

  // Upper edge: from the stem's top to the terminal column.
  const upperZ = u - ribbon.upperRise;
  const upperMean = (upperZ + 8) / z;
  const upperEdge = sweep(
    [0, -8],
    [z, upperZ],
    [ribbon.upperStartSlope * upperMean, ribbon.upperEndSlope * upperMean],
    [ribbon.upperStartHandle * z, ribbon.upperEndHandle * z],
  );
  // Lower edge: from the shoulder at the stem to the terminal column.
  const lowerZ = u + 7;
  const lowerRun = z - 1.5;
  const lowerMean = (lowerZ - ribbon.shoulder) / lowerRun;
  const lowerEdge = sweep(
    [1.5, ribbon.shoulder],
    [z, lowerZ],
    [ribbon.lowerStartSlope * lowerMean, ribbon.lowerEndSlope * lowerMean],
    [ribbon.lowerStartHandle * lowerRun, ribbon.lowerEndHandle * lowerRun],
  );
  const upperSlope = ribbon.upperEndSlope * upperMean;
  const lowerSlope = ribbon.lowerEndSlope * lowerMean;
  // Shortened on steep ribbons so the toe never passes its lowest point u+9.
  const toeHandle = Math.min(toeFlat, (u + 9 - lowerZ) / lowerSlope);

  // Shared contour segments: the complete silhouette and the three
  // selection contours are traced from these same commands.
  const upper = `M${move(0, -8)} C${at(upperEdge[1])} ${at(upperEdge[2])} ${at(upperEdge[3])}`;
  // The ribbon top runs on tangentially into the eye, rounding up into the
  // right return.
  const hook = `C${move(z + eye.hookHandle, upperZ + eye.hookHandle * upperSlope)} ${move(w - 1.5, u - eye.hookRise)} ${move(w - 1.5, u - 6)}`;
  // The terminal's underside: the eye's flat top, rounded at both ends.
  const underside = `C${move(w - 1.5, v + eye.underside)} ${move(z + 1.5, v + eye.underside)} ${move(z, v + 5.6)}`;
  const crown = `C${move(z, top + 0.6)} ${move(z + 3, top)} ${move(z + 6, top)} C${move(z + 9, top)} ${move(w, top + 0.6)} ${move(w, top + 2)}`;
  // Right edge down to a rounded corner, a flat bottom at u+9, then a
  // tangential sweep back into the lower ribbon edge.
  const toe = `V${y + u + 6.2} C${move(w, u + 8.2)} ${move(w - 1, u + 9)} ${move(w - toeCorner, u + 9)} C${move(w - toeCorner - toeFlat, u + 9)} ${move(z + toeHandle, lowerZ + toeHandle * lowerSlope)} ${move(z, lowerZ)}`;
  const lower = `C${at(lowerEdge[2])} ${at(lowerEdge[1])} ${at(lowerEdge[0])}`;

  // The first two pitches inhabit a single ribbon, not separate heads.
  const firstRegion = shape(
    `${upper} L${move(z, lowerZ)} ${lower} L${move(0, ribbon.shoulder)} Z`,
    0,
    -8,
    z,
    u + 15,
  );
  const secondRegion = shape(
    `M${move(z, upperZ)} ${hook} L${move(w, u - 6)} ${toe} Z`,
    z,
    u - 6,
    12,
    15,
  );
  const terminal = shape(
    `M${move(z, top + 2)} ${crown} V${y + v + 6} H${x + w - 1.5} ${underside} Z`,
    z,
    top,
    12,
    v + 6 - top,
  );
  notes = [
    note(firstRegion, x + 6, y),
    note(secondRegion, x + w - 6, y + u),
    note(terminal, x + w - 6, y + v),
  ];
  ink = [
    shape(
      `${upper} ${hook} V${y + v + 6} ${underside} V${y + top + 2} ${crown} ${toe} ${lower} V${y + stem} H${x} Z`,
      0,
      Math.min(-8, top),
      w,
      Math.max(stem, u + 9) - Math.min(-8, top),
    ),
  ];
  const split = (u + v) / 2;
  notes[0].hitBounds = bounds(-6, -14, z + 6, Math.max(stem + 6, u + 15) + 14);
  notes[1].hitBounds = bounds(z, split, 18, u + 15 - split);
  notes[2].hitBounds = bounds(z, top - 6, 18, split - (top - 6));

  return finishGeometry(notes, ink, lyricAnchorX);
}
