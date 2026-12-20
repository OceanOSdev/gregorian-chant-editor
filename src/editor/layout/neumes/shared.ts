import type { AccidentalGeometry } from '../accidental-geometry';
import type { LedgerRun } from '../ledger-lines';
import type { Neume, StaffPosition } from '../../domain/chant-document';
import {
  liquescentFigure,
  type LiquescentFigure,
} from '../../domain/liquescence';

export interface LayoutBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type InkShape =
  | {
      kind: 'rect';
      bounds: LayoutBounds;
      radius: number;
      /** Screen hint only; canonical vector bounds remain authoritative. */
      rasterization?: 'vertical-episema';
    }
  | { kind: 'path'; bounds: LayoutBounds; d: string };

export interface NoteGeometry extends LayoutBounds {
  modifierBounds?: LayoutBounds;
  anchorX: number;
  anchorY: number;
  /** Selection contour: a head or a constituent region of shared ribbon ink. */
  head: InkShape;
  hitBounds: LayoutBounds;
  /** Optional pointer/focus contour; absent for rectangular targets. */
  hitShape?: InkShape;
}

/** Discardable, ID-free geometry. Musical anchors are independent of ink bounds. */
export interface NeumeGeometry {
  accidentals?: readonly AccidentalGeometry[];
  notes: readonly NoteGeometry[];
  /** Complete measured ink, including independently rendered signs. */
  ink: readonly InkShape[];
  /** When present, the independently rendered neume body (no accidentals). */
  bodyInk?: readonly InkShape[];
  /**
   * Derived ledger runs (Stage 11A), painted behind the body. Separate from
   * `ink` so collision queries stay analytic; `bounds` includes them.
   */
  ledgers?: readonly LedgerRun[];
  bounds: LayoutBounds;
  lyricAnchorX: number;
  /** Distance from this glyph's left ink edge to the following glyph's left edge. */
  advanceX: number;
}

/**
 * The derived engraving discriminator: a semantic kind, or a liquescent figure
 * derived from a Podatus/Clivis appearance (ADR 0027). Never persisted.
 */
export type GeometryKind = Neume['kind'] | LiquescentFigure;

export function geometryKindFor(neume: Neume): GeometryKind {
  return liquescentFigure(neume) ?? neume.kind;
}

/** The semantic kind whose ordinary rules an engraving discriminator follows. */
export function semanticGeometryKind(kind: GeometryKind): Neume['kind'] {
  switch (kind) {
    case 'epiphonus':
    case 'augmentative-pes':
      return 'podatus';
    case 'cephalicus':
      return 'clivis';
    default:
      return kind;
  }
}

export const engravingStaffStep = 12;

/**
 * The square-notation column: the width of a square head and of a Podatus
 * or Clivis column, and the horizontal step between joined columns.
 */
export const squareColumn = 12;

/**
 * The gap between detached square heads (ADR 0022) and before the
 * Punctum after diamonds (ADR 0025). Shared by every junction that places
 * a part apart from the one before it.
 */
export const clearGap = 6;
export const interNeumeInkGap = 33;

/**
 * Half the first head's width, which places a system's first neume. A group
 * with no figure (null) begins with a square part: a Punctum, Podatus,
 * Clivis, Climacus or Porrectus head (CN-5B-1).
 */
export function firstHeadHalfWidth(kind: GeometryKind | null): number {
  if (kind === null) return 6;
  switch (kind) {
    case 'epiphonus':
    case 'cephalicus':
    case 'augmentative-pes':
    case 'torculus-resupinus':
    case 'porrectus-flexus':
    case 'scandicus-flexus':
    case 'climacus-resupinus':
    case 'pes-subpunctis':
    case 'bistropha':
    case 'tristropha':
    case 'punctum':
    case 'podatus':
    case 'clivis':
    case 'scandicus':
    case 'torculus':
    case 'climacus':
    case 'porrectus':
      return 6;
  }
}

export function getInkBounds(ink: readonly InkShape[]): LayoutBounds {
  const x = Math.min(...ink.map((part) => part.bounds.x));
  const y = Math.min(...ink.map((part) => part.bounds.y));
  return {
    x,
    y,
    width:
      Math.max(...ink.map((part) => part.bounds.x + part.bounds.width)) - x,
    height:
      Math.max(...ink.map((part) => part.bounds.y + part.bounds.height)) - y,
  };
}

export function note(
  head: InkShape,
  anchorX: number,
  anchorY: number,
): NoteGeometry {
  const { x, y, width, height } = head.bounds;
  return {
    ...head.bounds,
    anchorX,
    anchorY,
    head,
    hitBounds: { x: x - 6, y: y - 6, width: width + 12, height: height + 12 },
  };
}

export function geometryContext(
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
) {
  const first = positions[0];
  if (first === undefined) throw new Error('A neume must have a first pitch');
  const x = leftX;
  const y = bottomStaffY - first * engravingStaffStep;
  // Local commands simplify the recipes; a translated path is still explicit
  // score-absolute geometry, not a DOM transform or renderer calculation.
  const move = (dx: number, dy: number) => `${x + dx},${y + dy}`;
  const shape = (
    d: string,
    dx: number,
    dy: number,
    width: number,
    height: number,
  ): InkShape => ({
    kind: 'path',
    d,
    bounds: { x: x + dx, y: y + dy, width, height },
  });
  return { first, x, y, move, shape };
}

export function finishGeometry(
  notes: readonly NoteGeometry[],
  ink: readonly InkShape[],
  lyricAnchorX: number,
): NeumeGeometry {
  const bounds = getInkBounds(ink);
  return {
    notes,
    ink,
    bounds,
    lyricAnchorX,
    advanceX: bounds.width + interNeumeInkGap,
  };
}

/** Exposed head edges; fitted joining contours stay in their recipes. */
export function headContours(
  move: (dx: number, dy: number) => string,
  y: number,
) {
  const crown = (left: number, top: number) =>
    `M${move(left, top + 2)} C${move(left, top + 0.6)} ${move(left + 3, top)} ${move(left + 6, top)} C${move(left + 9, top)} ${move(left + 12, top + 0.6)} ${move(left + 12, top + 2)}`;
  const underside = (left: number, pitch: number) =>
    `V${y + pitch + 5.6} C${move(left + 12, pitch + 5.9)} ${move(left + 11.85, pitch + 6)} ${move(left + 11.6, pitch + 6)} C${move(left + 9.8, pitch + 6)} ${move(left + 8, pitch + 4.8)} ${move(left + 6, pitch + 4.8)} C${move(left + 4, pitch + 4.8)} ${move(left + 2.2, pitch + 6)} ${move(left + 0.4, pitch + 6)} C${move(left + 0.15, pitch + 6)} ${move(left, pitch + 5.9)} ${move(left, pitch + 5.6)}`;

  return { crown, underside };
}
