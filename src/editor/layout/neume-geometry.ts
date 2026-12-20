import {
  addAccidentalGeometry,
  accidentalPrefixAdvance,
  type AccidentalSpec,
} from './accidental-geometry';
import { addNoteModifiers } from './note-modifiers';
import { addLedgerLines } from './ledger-lines';
import type { NoteAppearance, StaffPosition } from '../domain/chant-document';
import type { GeometryKind, NeumeGeometry } from './neumes/shared';
import { buildConstructionBody } from './engraving/build-construction-body';
import { resolveGroupEngraving } from './engraving/resolve-group-engraving';

export {
  engravingStaffStep,
  interNeumeInkGap,
  getInkBounds,
  firstHeadHalfWidth,
  geometryKindFor,
  semanticGeometryKind,
} from './neumes/shared';
export type {
  GeometryKind,
  LayoutBounds,
  InkShape,
  NoteGeometry,
  NeumeGeometry,
} from './neumes/shared';

export interface NeumeGeometryOptions {
  /**
   * Body-only geometry for staffless silhouettes (palette icons): no derived
   * ledger runs, so bounds and appearance match the pre-ledger contour.
   */
  staffless?: boolean;
}

/**
 * Approved project contours; see docs/engraving-metrics.md. Intended joins
 * share a filled outer contour; conventional disconnected components stay apart.
 * Positions are valid semantic input, in musical order; coordinates are absolute.
 * The construction is resolved once (ADR 0030), then drawn at each origin the
 * ledger-overhang and left-translation rebuilds need. `kind` is the group's
 * figure key, or null for a group with no figure (CN-5B-3): both resolve
 * through the single entry point, a figure by rule G0 exactly as before.
 */
export function buildNeumeGeometry(
  kind: GeometryKind | null,
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
  modifiers: readonly NoteAppearance[] = [],
  accidentals: readonly AccidentalSpec[] = [],
  options: NeumeGeometryOptions = {},
): NeumeGeometry {
  // Precedence (liquescence, then an authored form, then the contour) and
  // the authored-form guards belong to resolution.
  const construction = resolveGroupEngraving(
    kind
      ? { figure: kind, positions, appearance: modifiers }
      : {
          positions,
          // A figure-less body alone (the default, unmarked) still states
          // one appearance per note, as the open procedure requires.
          appearance: modifiers.length ? modifiers : positions.map(() => ({})),
        },
  );
  const buildBody = (x: number) =>
    buildConstructionBody(construction, positions, x, bottomStaffY);
  const buildAt = (groupX: number) => {
    const shiftedX =
      groupX +
      accidentals.filter((a) => a.noteIndex === null).length *
        accidentalPrefixAdvance;
    const body = buildBody(shiftedX);
    // Derived ledger runs join the body before signs resolve, so marks and
    // accidentals clear them (Stage 11A). Staffless icons omit them. A left
    // overhang moves the body right within its box, so the ledger, not the
    // head, starts at `shiftedX` (and a prefix keeps its ordinary gap).
    const staffed = options.staffless
      ? body
      : addLedgerLines(body, positions, bottomStaffY);
    const overhang = staffed === body ? 0 : shiftedX - staffed.bounds.x;
    const ledgered =
      overhang > 0
        ? addLedgerLines(
            buildBody(shiftedX + overhang),
            positions,
            bottomStaffY,
          )
        : staffed;
    const base = addNoteModifiers(
      ledgered,
      modifiers,
      bottomStaffY,
      kind,
      construction,
    );
    return addAccidentalGeometry(base, accidentals, groupX, bottomStaffY);
  };
  const result = buildAt(leftX);
  // `leftX` is the group's left ink edge for every layout consumer (spacing,
  // compaction and reflow rebuild at `bounds.x + shift`). Ledger overhang,
  // prefix accidentals, and the left vertical-episema fallback (ADR 0025), can
  // extend ink left of it; translate the group so they never overhang.
  return result.bounds.x < leftX
    ? buildAt(leftX + leftX - result.bounds.x)
    : result;
}

/**
 * The authored body alone, as drawn without a staff: no derived ledger runs
 * (Stage 11A), no accidentals. Staffless silhouettes (palette icons) and
 * recipe-contour checks use it; scores always use buildNeumeGeometry.
 */
export function buildNeumeBodyGeometry(
  kind: GeometryKind | null,
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
  modifiers: readonly NoteAppearance[] = [],
): NeumeGeometry {
  return buildNeumeGeometry(
    kind,
    positions,
    leftX,
    bottomStaffY,
    modifiers,
    [],
    { staffless: true },
  );
}
