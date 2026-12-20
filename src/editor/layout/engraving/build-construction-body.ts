import type { StaffPosition } from '../../domain/chant-document';
import { finishGeometry, type NeumeGeometry } from '../neumes/shared';
import { drawPart, partPositions } from './draw-part';
import type { OpenEngravingConstruction } from './open-engraving-construction';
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
 * the lyric anchor is the construction's. An unnamed construction (CN-5B-2)
 * is drawn the same way, through the general junctions; production does
 * not yet produce one.
 */
export function buildConstructionBody(
  construction: OpenEngravingConstruction,
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
): NeumeGeometry {
  const [first, ...rest] = construction.parts;
  if (rest.length === 0) return drawPart(first, positions, leftX, bottomStaffY);
  const built = buildConstructionParts(
    construction,
    positions,
    leftX,
    bottomStaffY,
  );
  return finishGeometry(
    built.flatMap((part) => part.notes),
    built.flatMap((part) => part.ink),
    construction.lyricAnchor === 'centre-of-heads'
      ? centreOfHeads(leftX, positions.length)
      : built[0].lyricAnchorX,
  );
}

/**
 * Each part of a construction as built, after every junction's pointer
 * ownership: what `buildConstructionBody` joins. The first part is drawn
 * from its own pitches at `leftX`.
 */
export function buildConstructionParts(
  construction: OpenEngravingConstruction,
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
): readonly [NeumeGeometry, ...NeumeGeometry[]] {
  const [first, ...rest] = construction.parts;
  const frame: NeumeFrame = { positions, leftX, bottomStaffY };
  const head = drawPart(
    first,
    partPositions(first, positions),
    leftX,
    bottomStaffY,
  );
  const built: [NeumeGeometry, ...NeumeGeometry[]] = [head];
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
  return built;
}
