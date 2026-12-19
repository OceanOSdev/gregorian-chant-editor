import type { LiquescentFigure } from '../../domain/liquescence';

/**
 * Explicit engraving constructions (ADR 0030; CN-4 plan, section 5). A
 * construction says which approved elements are drawn over which notes and
 * how each part joins the previous one. It holds no coordinates: geometry
 * decides where.
 */

/** A contiguous run of note indexes, in musical order. */
export interface NoteSpan {
  readonly start: number;
  readonly count: number;
}

/** Approved reusable builders, each drawn by its existing recipe. */
export type EngravingElement =
  | 'punctum'
  | 'podatus'
  | 'clivis'
  | 'porrectus'
  | 'climacus'
  /** Detached descending diamonds; valid only after a one-column square part. */
  | 'diamond-tail';

/** Constructions kept whole on purpose: fitted or authored contours. */
export type SpecializedConstruction =
  | 'scandicus-fitted'
  | 'torculus'
  | 'porrectus-flexus'
  | 'quilismatic-podatus'
  | 'quilismatic-scandicus'
  | 'authored-virga'
  | 'authored-inclinatum'
  | LiquescentFigure;

/**
 * How a part joins the part before it. Each junction is one existing
 * placement and pointer-ownership rule, moved unchanged and never merged with
 * another (CN-4 plan, section 2.5). A junction runs on built geometry: it may
 * read the parts before it and may also rule their pointer ownership.
 *
 * - `scandicus-adjacent-pes`: the Podatus one column after the Punctum. Sets
 *   the Punctum target's right edge and each Podatus target's left edge at
 *   that column, then reapplies the Scandicus vertical split.
 * - `staircase-column`: the next 12-unit column of the extended Scandicus.
 *   Clamps each part's targets to its column band; the first band is open
 *   on the left and the last on the right.
 * - `flexus-column`: the Clivis one column after the Podatus. Clamps the
 *   Podatus targets on the right and the Clivis targets on the left there.
 * - `subpunctis-tail`: diamonds after the Podatus apex, in the neume's frame.
 *   The first gap follows the apex pitch; the cut follows the Podatus
 *   column's right edge and clamps the Podatus targets on the right.
 * - `resupinus-stem`: the Porrectus one column after the Punctum, its left
 *   stem lengthened to the Punctum's underside. Clamps the Punctum target on
 *   the right and only the Porrectus's first target on the left.
 * - `resupinus-gap`: a detached Punctum after the Climacus's third note and
 *   an optical gap. Clamps the Punctum target on the left; the Climacus
 *   targets are untouched.
 * - `repeated-head`: the next head 18 units on. Every head's target is set to
 *   its 18-unit band, the first head included, although the first part has
 *   no junction of its own.
 */
export type Junction =
  | 'scandicus-adjacent-pes'
  | 'staircase-column'
  | 'flexus-column'
  | 'subpunctis-tail'
  | 'resupinus-stem'
  | 'resupinus-gap'
  | 'repeated-head';

export type EngravingPart = {
  readonly notes: NoteSpan;
  /** Absent on the first part only. */
  readonly junction?: Junction;
} & (
  | { readonly type: 'element'; readonly element: EngravingElement }
  | {
      readonly type: 'specialized';
      readonly construction: SpecializedConstruction;
    }
);

/**
 * A derived identifier of the construction, one per approved construction
 * (CN-4 plan, section 2.3). For regression evidence and diagnostics only:
 * not a semantic taxonomy, never persisted or rendered.
 */
export type EngravingProfile =
  | 'punctum'
  | 'authored-virga'
  | 'authored-inclinatum'
  | 'podatus'
  | 'clivis'
  | LiquescentFigure
  | 'quilismatic-podatus'
  | 'repeated-heads'
  | 'scandicus/punctum+pes'
  | 'scandicus/fitted'
  | 'quilismatic-scandicus'
  | 'torculus'
  | 'porrectus'
  | 'climacus'
  | 'extended-scandicus/pes+pes'
  | 'extended-scandicus/pes+punctum+pes'
  | 'pes-subpunctis'
  | 'scandicus-flexus'
  | 'torculus-resupinus'
  | 'climacus-resupinus'
  | 'porrectus-flexus';

export interface EngravingConstruction {
  readonly profile: EngravingProfile;
  readonly parts: readonly [EngravingPart, ...EngravingPart[]];
  /**
   * `first-part`: the first part's own musical anchor. `centre-of-heads`:
   * the centre of all repeated heads.
   */
  readonly lyricAnchor: 'first-part' | 'centre-of-heads';
}
