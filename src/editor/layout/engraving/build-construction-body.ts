import type { StaffPosition } from '../../domain/chant-document';
import {
  buildInclinatum,
  buildQuilismaticFigure,
  buildVirga,
} from '../neumes/authored-forms';
import { buildClimacus } from '../neumes/climacus';
import { buildCompoundDirectional } from '../neumes/compound-directional';
import { buildLiquescent } from '../neumes/liquescent';
import { buildPesSubpunctis } from '../neumes/pes-subpunctis';
import { buildPodatusOrClivis } from '../neumes/podatus-clivis';
import { buildPorrectus } from '../neumes/porrectus';
import { buildPunctum } from '../neumes/punctum';
import { buildRepeatedNotes } from '../neumes/repeated-notes';
import { buildExtendedScandicus } from '../neumes/scandicus-extended';
import { buildScandicusOrTorculus } from '../neumes/scandicus-torculus';
import type { NeumeGeometry } from '../neumes/shared';
import type {
  EngravingConstruction,
  EngravingPart,
  EngravingProfile,
} from './engraving-construction';

/**
 * The body of a resolved construction (ADR 0030; CN-4 plan, section 5.3):
 * the ink and note targets before ledgers, signs and accidentals.
 *
 * A composite is executed transitionally (CN-4b) by the recipe that draws it
 * today, chosen by its profile; its parts and junctions are resolved and
 * pinned but not yet executed one by one (CN-4c). Any other construction has
 * one part, which spans every note (invariant I2): it draws with that part's
 * approved builder or recipe, unchanged, given all the positions. Dispatching
 * on the profile, not on the number of parts, keeps each figure on the same
 * recipe as before even for input outside the contract.
 */
export function buildConstructionBody(
  { profile, parts }: EngravingConstruction,
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
): NeumeGeometry {
  switch (profile) {
    case 'repeated-heads':
    case 'scandicus/punctum+pes':
    case 'extended-scandicus/pes+pes':
    case 'extended-scandicus/pes+punctum+pes':
    case 'pes-subpunctis':
    case 'scandicus-flexus':
    case 'torculus-resupinus':
    case 'climacus-resupinus':
      return buildCompositeTransitionally(
        profile,
        positions,
        leftX,
        bottomStaffY,
      );
    case 'punctum':
    case 'authored-virga':
    case 'authored-inclinatum':
    case 'podatus':
    case 'clivis':
    case 'epiphonus':
    case 'cephalicus':
    case 'augmentative-pes':
    case 'quilismatic-podatus':
    case 'scandicus/fitted':
    case 'quilismatic-scandicus':
    case 'torculus':
    case 'porrectus':
    case 'climacus':
    case 'porrectus-flexus':
      return buildWholePart(parts[0], positions, leftX, bottomStaffY);
  }
}

function buildWholePart(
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

/** The composite profiles, executed by their current recipes until CN-4c. */
type CompositeProfile = Extract<
  EngravingProfile,
  | 'repeated-heads'
  | 'scandicus/punctum+pes'
  | 'extended-scandicus/pes+pes'
  | 'extended-scandicus/pes+punctum+pes'
  | 'pes-subpunctis'
  | 'scandicus-flexus'
  | 'torculus-resupinus'
  | 'climacus-resupinus'
>;

/**
 * Transitional execution of a composite by its current recipe (CN-4b only).
 * CN-4c replaces each family with part-by-part execution.
 */
function buildCompositeTransitionally(
  profile: CompositeProfile,
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
): NeumeGeometry {
  switch (profile) {
    case 'repeated-heads':
      return buildRepeatedNotes(positions, leftX, bottomStaffY);
    case 'scandicus/punctum+pes':
      return buildScandicusOrTorculus(
        'scandicus',
        positions,
        leftX,
        bottomStaffY,
      );
    case 'extended-scandicus/pes+pes':
    case 'extended-scandicus/pes+punctum+pes':
      return buildExtendedScandicus(positions, leftX, bottomStaffY);
    case 'pes-subpunctis':
      return buildPesSubpunctis(positions, leftX, bottomStaffY);
    case 'scandicus-flexus':
    case 'torculus-resupinus':
    case 'climacus-resupinus':
      return buildCompoundDirectional(profile, positions, leftX, bottomStaffY);
  }
}
