import type {
  EngravingElement,
  EngravingProfile,
  Junction,
  NoteSpan,
  SpecializedConstruction,
} from './engraving-construction';

/**
 * The wider construction type of open-ended note groups (CN-5B-1; ADR 0031;
 * CN-5A.3 design, sections 2 and 3). It sits beside the approved types of
 * `engraving-construction.ts`, which it does not change: every
 * `EngravingConstruction` is assignable to an `OpenEngravingConstruction`,
 * and the reverse is not. No production consumer is typed on it yet, so no
 * exhaustive switch over `Junction` gains a case (CN-5B plan, CN-5B-1).
 */

/**
 * How a part of an unnamed group joins the part before it (design, section
 * 3.3). Closed. Each reads only its neighbours, never the group's first
 * pitch, frame or length. Selection is `selectGeneralJunction`; geometry
 * belongs to CN-5B-2.
 *
 * - `diamond-tail`: detached diamonds after a square column. Descends from
 *   `subpunctis-tail`.
 * - `after-diamonds`: a part after a part that ends in diamonds. Descends
 *   from `resupinus-gap`.
 * - `unison-gap`: a part that starts on the preceding part's last pitch.
 *   Descends from `repeated-head`.
 * - `rising-porrectus`: a Porrectus that starts above. Descends from
 *   `resupinus-stem`.
 * - `adjacent-column`: any other part that starts above. Descends from
 *   `staircase-column` and `flexus-column`.
 * - `clear-gap`: the last resort. No valid group selects it.
 */
export type GeneralJunction =
  | 'diamond-tail'
  | 'after-diamonds'
  | 'unison-gap'
  | 'rising-porrectus'
  | 'adjacent-column'
  | 'clear-gap';

export type OpenEngravingPart = {
  readonly notes: NoteSpan;
  /** Absent on the first part only. */
  readonly junction?: Junction | GeneralJunction;
} & (
  | { readonly type: 'element'; readonly element: EngravingElement }
  | {
      readonly type: 'specialized';
      readonly construction: SpecializedConstruction;
    }
);

/**
 * A named figure's profile, or the one value for every unnamed group. Not a
 * taxonomy: no profile is added per unnamed contour (ADR 0031).
 */
export type OpenEngravingProfile = EngravingProfile | 'unnamed-group';

export interface OpenEngravingConstruction {
  readonly profile: OpenEngravingProfile;
  readonly parts: readonly [OpenEngravingPart, ...OpenEngravingPart[]];
  /** An unnamed group always uses `first-part` (design, section 3.5). */
  readonly lyricAnchor: 'first-part' | 'centre-of-heads';
}
