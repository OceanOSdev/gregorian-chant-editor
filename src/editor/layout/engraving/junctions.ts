import type { StaffPosition } from '../../domain/chant-document';
import type { NeumeGeometry } from '../neumes/shared';
import { drawPart, partPositions } from './draw-part';
import type { EngravingPart, Junction } from './engraving-construction';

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
  readonly part: EngravingPart;
  /** The part's index in its construction (at least 1). */
  readonly index: number;
  /** Whether no part follows it. */
  readonly last: boolean;
  /**
   * The parts built so far, in order. A junction that rules a preceding
   * part's pointer ownership replaces that part's entry.
   */
  readonly built: NeumeGeometry[];
  readonly frame: NeumeFrame;
}

/** The joined part's geometry; preceding parts it rules are replaced. */
export function joinPart(junction: Junction, joining: Joining): NeumeGeometry {
  switch (junction) {
    case 'repeated-head':
      return joinRepeatedHead(joining);
    case 'scandicus-adjacent-pes':
    case 'staircase-column':
    case 'flexus-column':
    case 'subpunctis-tail':
    case 'resupinus-stem':
    case 'resupinus-gap':
      throw new Error(`Junction not yet executed part by part: ${junction}`);
  }
}

function preceding({ built, index }: Joining): NeumeGeometry {
  const part = built[index - 1];
  if (!part) throw new Error('A junction needs a preceding part');
  return part;
}

/** Modern Vatican square heads: 12-unit heads with a 6-unit clear gap. */
const repeatedHeadAdvance = 18;

/**
 * The lyric anchor of repeated heads: the centre of all heads, not the
 * first (ADR 0022).
 */
export function centreOfHeads(leftX: number, count: number): number {
  return leftX + (12 + (count - 1) * repeatedHeadAdvance) / 2;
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
      hitBounds: { ...note.hitBounds, x: note.x - 3, width: 18 },
    })),
  };
}
