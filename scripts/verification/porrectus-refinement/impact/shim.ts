// Regression-impact shim: production `buildPorrectus` → a candidate.
import type { StaffPosition } from '../../../../src/editor/domain/chant-document';
import { buildPorrectusVariant, type VariantName } from '../candidates';

const variant = (process.env.PORRECTUS_VARIANT ?? 'B') as VariantName;

export function buildPorrectus(
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
  leftStemBottom?: number,
) {
  return buildPorrectusVariant(
    variant,
    positions,
    leftX,
    bottomStaffY,
    leftStemBottom,
  );
}
