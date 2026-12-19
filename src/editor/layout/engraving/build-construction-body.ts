import type { StaffPosition } from '../../domain/chant-document';
import { finishGeometry, type NeumeGeometry } from '../neumes/shared';
import { drawPart, partPositions } from './draw-part';
import type { EngravingConstruction } from './engraving-construction';
import { centreOfHeads, joinPart, type NeumeFrame } from './junctions';

/**
 * The body of a resolved construction (ADR 0030; CN-4 plan, section 5.3):
 * the ink and note targets before ledgers, signs and accidentals.
 *
 * A one-part construction draws with that part's approved builder or recipe,
 * unchanged; the part spans every note (invariant I2). A composite is drawn
 * part by part: the first part with its builder at `leftX`, then each later
 * part by its junction, which places it against the geometry built so far
 * and applies its pointer-ownership rule. Notes and ink follow part order;
 * the lyric anchor is the construction's.
 */
export function buildConstructionBody(
  construction: EngravingConstruction,
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
): NeumeGeometry {
  const [first, ...rest] = construction.parts;
  if (rest.length === 0) return drawPart(first, positions, leftX, bottomStaffY);
  const frame: NeumeFrame = { positions, leftX, bottomStaffY };
  const head = drawPart(
    first,
    partPositions(first, positions),
    leftX,
    bottomStaffY,
  );
  const built = [head];
  rest.forEach((part, offset) => {
    const index = offset + 1;
    if (!part.junction) throw new Error('A later part needs a junction');
    built.push(
      joinPart(part.junction, {
        part,
        index,
        last: index === rest.length,
        built,
        frame,
      }),
    );
  });
  return finishGeometry(
    built.flatMap((part) => part.notes),
    built.flatMap((part) => part.ink),
    construction.lyricAnchor === 'centre-of-heads'
      ? centreOfHeads(leftX, positions.length)
      : head.lyricAnchorX,
  );
}
