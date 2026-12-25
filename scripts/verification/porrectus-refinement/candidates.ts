/**
 * Experimental Porrectus ribbon recipes for the porrectus-refinement design
 * review. NOT production code: nothing under `src/` imports this module. The
 * specimen run substitutes it for `layout/neumes/porrectus.ts` with
 * `vi.mock`, so every consumer (ordinary Porrectus, Porrectus flexus,
 * Torculus resupinus, rising Porrectus parts in open groups) draws the
 * candidate through the unchanged production pipeline.
 *
 * Every variant keeps the production interface and, deliberately, every
 * non-paint output: W, z, T, stem, nominal anchors, lyric anchor, hit
 * rectangles, declared constituent bounds and complete bounds. Only the
 * painted silhouette and the three selection contours (which partition it)
 * change.
 *
 *   current  byte-for-byte replica of the approved recipe (harness check)
 *   A        gentle concave sweep: ribbon control points only
 *   B        reference sweep: fitted to porrectus_ideal_2.webp
 *   C        weight-normalised sweep: B's upper edge, lower edge offset at a
 *            constant normal thickness
 */
import type { StaffPosition } from '../../../src/editor/domain/chant-document';
import {
  engravingStaffStep,
  finishGeometry,
  firstHeadHalfWidth,
  geometryContext,
  note,
  type InkShape,
  type NeumeGeometry,
} from '../../../src/editor/layout/neumes/shared';
import { clivisStemLength } from '../../../src/editor/layout/neumes/podatus-clivis';

export type VariantName = 'current' | 'A' | 'B' | 'C' | 'B-eye-3.7';
/** The main comparison columns. */
export const variantNames: readonly VariantName[] = ['current', 'A', 'B', 'C'];
/** The eye-height comparison: B (≈3.4) against B with a ≈3.7 eye. */
export const eyeVariants: readonly VariantName[] = ['B', 'B-eye-3.7'];

/**
 * Eye controls: the hook's second control at u−hookRise and the underside's
 * flat controls at v+underside. Only these differ between the eye variants;
 * the ribbon, toe, partition points and every bound are shared.
 */
interface Eye {
  readonly hookRise: number;
  readonly underside: number;
}
const eyeB: Eye = { hookRise: 2.6, underside: 4.6 };
const eye37: Eye = { hookRise: 2.2, underside: 4.35 };

type Point = readonly [number, number];
type Cubic = readonly [Point, Point, Point, Point];

/** Recipe frame in local units (first pitch at y=0, left ink edge x=0). */
interface Frame {
  readonly a: number;
  readonly b: number;
  readonly u: number;
  readonly v: number;
  readonly w: number;
  readonly z: number;
  readonly top: number;
  readonly stem: number;
}

/**
 * Local edge pieces; each is a run of path commands continuing from the
 * previous end point. `upper` ends at (z, upperZ), `hook` ends at
 * (w-1.5, u-6), `underside` runs from (w-1.5, v+6) to (z, undersideZ),
 * `toe` runs from (w, top+2) to (z, lowerZ) and `lower` from there to
 * (1.5, shoulder).
 */
interface Edges {
  readonly upper: string;
  readonly upperZ: number;
  readonly hook: string;
  readonly underside: string;
  readonly toe: string;
  readonly lowerZ: number;
  readonly lower: string;
  readonly shoulder: number;
}

/** Path-command writers over the recipe's local frame. */
interface Pen {
  /** A command letter and its points, e.g. `c('C', p1, p2, p3)`. */
  readonly c: (letter: string, ...points: Point[]) => string;
  /** An absolute vertical line to local y. */
  readonly vTo: (dy: number) => string;
}

const r = (n: number) => Math.round(n * 1000) / 1000;

function pen(
  local: (dx: number, dy: number) => string,
  y: number,
  exact: boolean,
): Pen {
  const k = exact ? (n: number) => n : r;
  return {
    c: (letter, ...points) =>
      `${letter}${points.map(([px, py]) => local(k(px), k(py))).join(' ')}`,
    vTo: (dy) => `V${y + k(dy)}`,
  };
}

// ---------------------------------------------------------------- current

function currentEdges(f: Frame, { c, vTo }: Pen): Edges {
  const { w, z, u, v } = f;
  return {
    upper: c('C', [0.27 * w, 8], [0.6 * w, u - 12], [z, u - 5]),
    upperZ: u - 5,
    hook: c('C', [w - 7, u - 3], [w - 3, u - 3], [w - 1.5, u - 6]),
    underside: c('Q', [w - 7, v + 3], [z, v + 4]),
    toe: `${vTo(u + 6)} ${c('Q', [w, u + 9], [w - 3, u + 9])} ${c('L', [z, u + 7])}`,
    lowerZ: u + 7,
    lower: c('C', [0.6 * w, u + 4], [0.25 * w, 16], [1.5, 6]),
    shoulder: 6,
  };
}

// ----------------------------------------------------- B: reference sweep

/**
 * Fitted to porrectus_ideal_2.webp at (a,b)=(2,1) (RMS 0.11 unit upper,
 * 0.08 lower), then expressed relative to each edge's mean slope so it
 * scales procedurally with the interval. Slopes are dy/dx (y down).
 */
const reference = {
  upperEndRise: 4.5, // upper edge meets the terminal column at u-4.5
  upperStartSlope: 1.365, // × mean slope
  upperEndSlope: 0.372, // × mean slope
  upperStartHandle: 0.2, // × z
  upperEndHandle: 0.5, // × z
  shoulder: 8.3, // lower edge meets the stem at y=8.3 (was 6)
  lowerStartSlope: 1.887, // at the stem, × mean slope
  lowerEndSlope: 0.58, // at x=z, × mean slope
  lowerStartHandle: 0.3, // × (z-1.5)
  lowerEndHandle: 0.35, // × (z-1.5)
};

function referenceUpper(f: Frame, p = reference): Cubic {
  const { z, u } = f;
  const end: Point = [z, u - p.upperEndRise];
  const mean = (end[1] + 8) / z;
  const h0 = p.upperStartHandle * z;
  const h1 = p.upperEndHandle * z;
  return [
    [0, -8],
    [h0, -8 + h0 * p.upperStartSlope * mean],
    [z - h1, end[1] - h1 * p.upperEndSlope * mean],
    end,
  ];
}

/** Left to right, from the stem to the terminal column. */
function referenceLower(f: Frame, p = reference): Cubic {
  const { z, u } = f;
  const start: Point = [1.5, p.shoulder];
  const end: Point = [z, u + 7];
  const dx = z - 1.5;
  const mean = (end[1] - start[1]) / dx;
  const h0 = p.lowerStartHandle * dx;
  const h1 = p.lowerEndHandle * dx;
  return [
    start,
    [1.5 + h0, start[1] + h0 * p.lowerStartSlope * mean],
    [z - h1, end[1] - h1 * p.lowerEndSlope * mean],
    end,
  ];
}

const endSlope = (q: Cubic) => (q[3][1] - q[2][1]) / (q[3][0] - q[2][0]);

/**
 * The transitions shared by B and C: the ribbon top continues tangentially
 * into a flat lens-shaped eye whose ends are rounded into the right return;
 * the terminal underside is the lens's flat top; the lower edge sweeps
 * tangentially into a rounded toe whose lowest point stays at u+9.
 */
function referenceTransitions(
  f: Frame,
  { c, vTo }: Pen,
  upperZ: number,
  upperSlope: number,
  lowerZ: number,
  lowerSlope: number,
  eye: Eye = eyeB,
) {
  const { w, z, u, v } = f;
  // The toe's tangent handle is shortened on steep ribbons so the toe never
  // passes its lowest point u+9.
  const toeHandle = Math.min(3, (u + 9 - lowerZ) / Math.max(lowerSlope, 1e-9));
  return {
    hook: c(
      'C',
      [z + 2.5, upperZ + 2.5 * upperSlope],
      [w - 1.5, u - eye.hookRise],
      [w - 1.5, u - 6],
    ),
    underside: c(
      'C',
      [w - 1.5, v + eye.underside],
      [z + 1.5, v + eye.underside],
      [z, v + 5.6],
    ),
    toe: [
      vTo(u + 6.2),
      c('C', [w, u + 8.2], [w - 1, u + 9], [w - 2.5, u + 9]),
      c(
        'C',
        [w - 5.5, u + 9],
        [z + toeHandle, lowerZ + toeHandle * lowerSlope],
        [z, lowerZ],
      ),
    ].join(' '),
  };
}

function cubicCommand({ c }: Pen, q: Cubic, reverse = false) {
  return reverse ? c('C', q[2], q[1], q[0]) : c('C', q[1], q[2], q[3]);
}

function referenceEdges(f: Frame, p: Pen, eye: Eye = eyeB): Edges {
  const upper = referenceUpper(f);
  const lower = referenceLower(f);
  const t = referenceTransitions(
    f,
    p,
    upper[3][1],
    endSlope(upper),
    lower[3][1],
    endSlope(lower),
    eye,
  );
  return {
    upper: cubicCommand(p, upper),
    upperZ: upper[3][1],
    hook: t.hook,
    underside: t.underside,
    toe: t.toe,
    lowerZ: lower[3][1],
    lower: cubicCommand(p, lower, true),
    shoulder: lower[0][1],
  };
}

// ------------------------------------------------ A: gentle concave sweep

function gentleEdges(f: Frame, p: Pen): Edges {
  const { c } = p;
  const { w, u } = f;
  const mid = (m: Point, n: Point): Point => [
    (m[0] + n[0]) / 2,
    (m[1] + n[1]) / 2,
  ];
  // Halfway between the approved controls and B's, on the approved end
  // points; hook, eye, toe and shoulder stay exactly as approved.
  const approved = currentEdges(f, p);
  const upper = referenceUpper(f, { ...reference, upperEndRise: 5 });
  const lower = referenceLower(f, { ...reference, shoulder: 6 });
  return {
    ...approved,
    upper: c(
      'C',
      mid([0.27 * w, 8], upper[1]),
      mid([0.6 * w, u - 12], upper[2]),
      upper[3],
    ),
    lower: c(
      'C',
      mid([0.6 * w, u + 4], lower[2]),
      mid([0.25 * w, 16], lower[1]),
      lower[0],
    ),
  };
}

// --------------------------------------- C: weight-normalised (offset) sweep

/** Normal thickness of the ribbon, measured on the reference (≈10–10.5). */
const nibThickness = 10.5;

const lerp = (p: Point, q: Point, t: number): Point => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
];

function split(q: Cubic, t: number): [Cubic, Cubic] {
  const ab = lerp(q[0], q[1], t);
  const bc = lerp(q[1], q[2], t);
  const cd = lerp(q[2], q[3], t);
  const abc = lerp(ab, bc, t);
  const bcd = lerp(bc, cd, t);
  const m = lerp(abc, bcd, t);
  return [
    [q[0], ab, abc, m],
    [m, bcd, cd, q[3]],
  ];
}

function at(q: Cubic, t: number): Point {
  return split(q, t)[0][3];
}

/** Parameter where x(t) = x on an x-monotone cubic. */
function tAtX(q: Cubic, x: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (at(q, mid)[0] < x) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Tiller–Hanson offset of a cubic toward its lower-left (y-down) side. */
function offset(q: Cubic, d: number): Cubic {
  const shift = (p: Point, s: Point): [Point, Point] => {
    const dx = s[0] - p[0];
    const dy = s[1] - p[1];
    const len = Math.hypot(dx, dy);
    const n: Point = [(-dy / len) * d, (dx / len) * d];
    return [
      [p[0] + n[0], p[1] + n[1]],
      [s[0] + n[0], s[1] + n[1]],
    ];
  };
  const intersect = (l1: [Point, Point], l2: [Point, Point]): Point => {
    const [p, p2] = l1;
    const [s, s2] = l2;
    const r1: Point = [p2[0] - p[0], p2[1] - p[1]];
    const r2: Point = [s2[0] - s[0], s2[1] - s[1]];
    const den = r1[0] * r2[1] - r1[1] * r2[0];
    if (Math.abs(den) < 1e-9) return p2;
    const t = ((s[0] - p[0]) * r2[1] - (s[1] - p[1]) * r2[0]) / den;
    return [p[0] + r1[0] * t, p[1] + r1[1] * t];
  };
  const l01 = shift(q[0], q[1]);
  const l12 = shift(q[1], q[2]);
  const l23 = shift(q[2], q[3]);
  return [l01[0], intersect(l01, l12), intersect(l12, l23), l23[1]];
}

function weightedEdges(f: Frame, p: Pen): Edges {
  const { z, u, stem } = f;
  const upper = referenceUpper(f);
  // Two halves keep the Tiller–Hanson approximation close to the true offset.
  const [left, right] = split(upper, 0.5).map((q) => offset(q, nibThickness));
  // Clip at the stem's right edge.
  const firstHalf = left[3][0] > 1.5;
  const clipFrom = firstHalf ? left : right;
  const kept = split(clipFrom, tAtX(clipFrom, 1.5))[1];
  // A long-shouldered ribbon over a short lengthened stem (rising
  // Porrectus, Torculus resupinus) is pinned 3 units above the stem's end.
  const shoulder = Math.min(kept[0][1], stem - 3);
  const start: Cubic = [[1.5, shoulder], kept[1], kept[2], kept[3]];
  // Leave the offset 6 units before the terminal column and blend, at the
  // offset's own slope, into the approved partition point (z, u+7).
  const blendX = z - 6;
  const pieces: Cubic[] = firstHalf ? [start, right] : [start];
  const lastIndex = pieces.findIndex((q) => q[3][0] >= blendX);
  const tail = lastIndex === -1 ? pieces.length - 1 : lastIndex;
  const tailPiece = pieces[tail];
  if (!tailPiece) throw new Error('An offset ribbon has pieces');
  const tailKept =
    tailPiece[3][0] > blendX
      ? split(tailPiece, tAtX(tailPiece, blendX))[0]
      : tailPiece;
  const kept2 = [...pieces.slice(0, tail), tailKept];
  const from = tailKept[3];
  const slope = endSlope(tailKept);
  const lowerZ = u + 7;
  const blend: Cubic = [
    from,
    [from[0] + 2, from[1] + 2 * slope],
    [z - 2, lowerZ - 2 * slope],
    [z, lowerZ],
  ];
  const t = referenceTransitions(
    f,
    p,
    upper[3][1],
    endSlope(upper),
    lowerZ,
    slope,
  );
  const lower = [blend, ...kept2.reverse()]
    .map((q) => cubicCommand(p, q, true))
    .join(' ');
  return {
    upper: cubicCommand(p, upper),
    upperZ: upper[3][1],
    hook: t.hook,
    underside: t.underside,
    toe: t.toe,
    lowerZ,
    lower,
    shoulder,
  };
}

// ---------------------------------------------------------------- builder

const edgesFor: Record<VariantName, (f: Frame, c: Pen) => Edges> = {
  current: currentEdges,
  A: gentleEdges,
  B: (f, p) => referenceEdges(f, p),
  C: weightedEdges,
  'B-eye-3.7': (f, p) => referenceEdges(f, p, eye37),
};

/** Same signature and non-paint outputs as production `buildPorrectus`. */
export function buildPorrectusVariant(
  variant: VariantName,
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
  const lyricAnchorX = x + firstHeadHalfWidth('porrectus');
  const second = positions[1];
  const third = positions[2];
  if (second === undefined || third === undefined)
    throw new Error('A three-note neume must have three pitches');
  const a = first - second;
  const b = Math.abs(third - second);
  const u = a * engravingStaffStep;
  const v = (first - third) * engravingStaffStep;
  const w = 34 + 8 * (a - 1) + (b === 1 ? 4 : 0);
  const z = w - 12;
  const top = v - (b === 1 ? 8 : 6);
  const stem = leftStemBottom ?? clivisStemLength(a);
  const frame: Frame = { a, b, u, v, w, z, top, stem };
  const e = edgesFor[variant](frame, pen(move, y, variant === 'current'));
  const bounds = (dx: number, dy: number, width: number, height: number) => ({
    x: x + dx,
    y: y + dy,
    width,
    height,
  });

  const crown = `C${move(z, top + 0.6)} ${move(z + 3, top)} ${move(z + 6, top)} C${move(z + 9, top)} ${move(w, top + 0.6)} ${move(w, top + 2)}`;
  const toe = e.toe;
  const upper = `M${move(0, -8)} ${e.upper}`;

  const firstRegion = shape(
    `${upper} L${move(z, e.lowerZ)} ${e.lower} L${move(0, e.shoulder)} Z`,
    0,
    -8,
    z,
    u + 15,
  );
  const secondRegion = shape(
    `M${move(z, e.upperZ)} ${e.hook} L${move(w, u - 6)} ${toe} Z`,
    z,
    u - 6,
    12,
    15,
  );
  const terminal = shape(
    `M${move(z, top + 2)} ${crown} V${y + v + 6} H${x + w - 1.5} ${e.underside} Z`,
    z,
    top,
    12,
    v + 6 - top,
  );
  const notes = [
    note(firstRegion, x + 6, y),
    note(secondRegion, x + w - 6, y + u),
    note(terminal, x + w - 6, y + v),
  ];
  const ink: readonly InkShape[] = [
    shape(
      `${upper} ${e.hook} V${y + v + 6} ${e.underside} V${y + top + 2} ${crown} ${toe} ${e.lower} V${y + stem} H${x} Z`,
      0,
      Math.min(-8, top),
      w,
      Math.max(stem, u + 9) - Math.min(-8, top),
    ),
  ];
  const splitY = (u + v) / 2;
  notes[0].hitBounds = bounds(-6, -14, z + 6, Math.max(stem + 6, u + 15) + 14);
  notes[1].hitBounds = bounds(z, splitY, 18, u + 15 - splitY);
  notes[2].hitBounds = bounds(z, top - 6, 18, splitY - (top - 6));
  return finishGeometry(notes, ink, lyricAnchorX);
}
