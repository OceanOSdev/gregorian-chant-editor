import type { NeumeGeometry } from './neume-geometry';

/**
 * Length-aware horizontal containment (CN-5B-3). A group's ordinary width
 * grows with its note count; only interval-proportional geometry (a
 * Porrectus ribbon, 8 units per staff position of its first interval) can
 * make it arbitrarily wide. Each group is allowed this much width per note,
 * pooled across the group: more than twice the widest per-note advance of
 * ordinary contours (about 29 units with leaps of 13 positions), and enough
 * for a Porrectus part on every third note whose first interval spans 17
 * staff positions. Ink within the allowance is contained by the canvas and
 * the staff (`measureCanvas`, `buildSystemLayout`); the Stage 11A
 * `offStaffCanvasMargin` still applies beyond it, and ink beyond that is
 * clipped.
 */
export const ordinaryNoteWidthAllowance = 64;

/**
 * Right edge of the part of a group's ink that is always contained: its
 * bounds, up to `ordinaryNoteWidthAllowance` per note. No named figure (at
 * most five notes, so at most 320 units) reaches past the score width with
 * it, so it widens nothing for them.
 */
export function containedInkRight(
  group: Pick<NeumeGeometry, 'bounds' | 'notes'>,
): number {
  return (
    group.bounds.x +
    Math.min(
      group.bounds.width,
      group.notes.length * ordinaryNoteWidthAllowance,
    )
  );
}

/**
 * Whether a group's own ink passes `boundary` while lying wholly within its
 * allowance: a genuinely long group, not one widened by extreme intervals.
 */
export function isContainedOversize(
  group: Pick<NeumeGeometry, 'bounds' | 'notes'>,
  boundary: number,
): boolean {
  const right = group.bounds.x + group.bounds.width;
  return right > boundary && containedInkRight(group) >= right;
}
