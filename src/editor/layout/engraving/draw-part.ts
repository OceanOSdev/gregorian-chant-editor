import type { StaffPosition } from '../../domain/chant-document';
import {
  buildInclinatum,
  buildQuilismaticFigure,
  buildVirga,
} from '../neumes/authored-forms';
import { buildClimacus } from '../neumes/climacus';
import { buildCompoundDirectional } from '../neumes/compound-directional';
import { buildLiquescent } from '../neumes/liquescent';
import { buildPodatusOrClivis } from '../neumes/podatus-clivis';
import { buildPorrectus } from '../neumes/porrectus';
import { buildPunctum } from '../neumes/punctum';
import { buildScandicusOrTorculus } from '../neumes/scandicus-torculus';
import type { NeumeGeometry } from '../neumes/shared';
import type { EngravingPart } from './engraving-construction';

/** The pitches of a part's notes, in order. */
export function partPositions(
  part: EngravingPart,
  positions: readonly StaffPosition[],
): StaffPosition[] {
  return positions.slice(part.notes.start, part.notes.start + part.notes.count);
}

/**
 * One part drawn alone at `leftX` with its approved builder or recipe,
 * unchanged. A diamond tail has no standalone form: its junction places it.
 */
export function drawPart(
  part: EngravingPart,
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
): NeumeGeometry {
  if (part.type === 'element')
    switch (part.element) {
      case 'punctum':
        return buildPunctum(positions, leftX, bottomStaffY);
      case 'podatus':
      case 'clivis':
        return buildPodatusOrClivis(
          part.element,
          positions,
          leftX,
          bottomStaffY,
        );
      case 'porrectus':
        return buildPorrectus(positions, leftX, bottomStaffY);
      case 'climacus':
        return buildClimacus(positions, leftX, bottomStaffY);
      case 'diamond-tail':
        throw new Error('A diamond tail follows a square part');
    }
  switch (part.construction) {
    case 'scandicus-fitted':
      return buildScandicusOrTorculus(
        'scandicus',
        positions,
        leftX,
        bottomStaffY,
      );
    case 'torculus':
      return buildScandicusOrTorculus(
        'torculus',
        positions,
        leftX,
        bottomStaffY,
      );
    case 'porrectus-flexus':
      return buildCompoundDirectional(
        'porrectus-flexus',
        positions,
        leftX,
        bottomStaffY,
      );
    case 'quilismatic-podatus':
      return buildQuilismaticFigure('podatus', positions, leftX, bottomStaffY);
    case 'quilismatic-scandicus':
      return buildQuilismaticFigure(
        'scandicus',
        positions,
        leftX,
        bottomStaffY,
      );
    case 'authored-virga':
      return buildVirga(positions, leftX, bottomStaffY);
    case 'authored-inclinatum':
      return buildInclinatum(positions, leftX, bottomStaffY);
    case 'epiphonus':
    case 'cephalicus':
    case 'augmentative-pes':
      return buildLiquescent(part.construction, positions, leftX, bottomStaffY);
  }
}
