# Porrectus engraving refinement: design review (stage 1)

**Status: experimental, for owner review.** This is not a production change.
`src/` is unchanged. The semantic model, the engraving resolver, the approved
recipe JSON and the geometry pins have not been touched. This stage is
independent of CN-6.

The goal is a more calligraphic Porrectus, closer to
[`porrectus_ideal_2.webp`](porrectus_ideal_2.webp), that keeps every
non-paint output of the approved recipe in
[`neumes/porrectus.ts`](../../../src/editor/layout/neumes/porrectus.ts).

## 1. The references, measured

Both images show the same case, (a,b)=(2,1): the first pitch in a space, the
second two staff steps lower, the third one step back up. The ideal was
digitised at sub-pixel precision (1.945 px per unit, with staff lines as the
scale) and expressed in recipe units: u=24, v=12, W=46, z=34. It fits the
current envelope: same crown, same toe depth, same terminal column (to within
1–2 units) and the same W.

| Feature                          | Current (approved)                                          | Ideal                                                        |
| -------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------ |
| Upper ribbon edge                | nearly straight, slope 1.1–1.3 throughout                   | slope 1.05 to x≈16, bends near x≈18, eases to 0.35 at z      |
| Lower ribbon edge                | gently concave, slope 1.0 → 0.47                            | concave throughout, slope 1.1 → 0.1                          |
| Vertical thickness               | **11.5 at the shoulder, rising to 13.2** near the toe       | **14 at the shoulder, falling to 11** and constant from x≈20 |
| Normal (perpendicular) thickness | 8.0 → 10.5                                                  | ≈10–10.5 throughout                                          |
| Shoulder (lower edge at stem)    | y=6                                                         | y≈8.3                                                        |
| Ribbon → terminal                | arrives at slope ≈1.1; the hook dips, which reads as a kink | arrives at ≈0.35 and runs on tangentially under the eye      |
| Eye                              | about 4.5 tall, sloping, pointed right end                  | flat lens about 3.7 tall, rounded ends                       |
| Toe                              | a corner at (W−3,u+9), then a straight rise to (z,u+7)      | one continuous concave sweep into a rounded corner           |

So the current ink weight runs the wrong way. It is light at the shoulder and
heavy at the toe; the ideal is heavy at the shoulder and settles to an even
weight.

Distance of each drawn silhouette from the digitised ideal edges:

| Variant | Upper edge RMS (max) | Lower edge RMS (max) |
| ------- | -------------------- | -------------------- |
| Current | 2.03 (3.34)          | 2.37 (3.56)          |
| B       | 0.09 (0.16)          | 0.24 (0.41)          |
| C       | 0.09 (0.16)          | 0.50 (0.68)          |

Two ideal features fall outside the envelope (§6): the terminal column sits
about 1.5 units further right, and the left stem reaches the toe depth (≈32
against the Clivis-derived 27).

## 2. Audit: does refining `buildPorrectus()` propagate?

**Confirmed.** `buildPorrectus` is the only code that draws Porrectus ribbon
ink. Every consumer calls it, and each reads only non-paint outputs from it:

| Consumer                                                                        | Reads                                                                                                           |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `engraving/draw-part.ts` (ordinary Porrectus; Porrectus element in open groups) | whole geometry                                                                                                  |
| `neumes/compound-directional.ts` `buildPorrectusFlexus`                         | terminal `head.bounds.x`, `W`; the join sits at `W−1.5` from the third pitch down                               |
| `engraving/junctions.ts` `joinResupinusStem` (Torculus resupinus)               | `leftStemBottom` override; target clipping at `strokeX`                                                         |
| `engraving/general-junctions.ts` `joinRisingPorrectus` (open groups)            | `leftStemBottom` override; `inkRight(previous)`                                                                 |
| `engraving/construction-obstacles.ts`                                           | region bounding boxes as vertical-sign obstacles; left stem from neume bottom; join from note 2 to note 3       |
| `layout/ledger-lines.ts` `pitchColumn`                                          | region `head.bounds` width: the first region is >14 wide, so it uses the anchor ±6; regions 2 and 3 are 12 wide |
| `layout/note-modifiers.ts`                                                      | bounds and obstacles (Porrectus single mora trails the whole glyph)                                             |
| accidentals, spacing, wrapping, containment, hit targets                        | bounds, anchors, `hitBounds`                                                                                    |

None of these reads a path string. A silhouette change that keeps W, z, T,
stem, anchors, `hitBounds`, the declared region bounds and the complete bounds
therefore changes paint and selection contours only. Two harnesses confirm
this mechanically, without touching production:

- **Non-paint parity.** Every variant matches the approved recipe on all
  non-paint outputs over an 8×8 interval matrix with three stem lengths: anchors,
  region and hit boxes, ink bounds, advance and lyric anchor.
- **Layout parity.** All 11 bundled examples were laid out under each
  candidate. With path `d` strings removed, every layout is identical to the
  approved one: positions, spacing, wrapping, signs, ledgers and lyrics.

There is one qualification to the preliminary audit. The propagation is
automatic in code, but approved records pin the current paths exactly (§5,
tests), and the drawing-metrics guide spells out the command list.

The Porrectus terminal has its own crown and underside, not the shared
`headContours`. Refining it therefore touches no other neume.

## 3. Candidates

All candidates live in
[`scripts/verification/porrectus-refinement/candidates.ts`](../../../scripts/verification/porrectus-refinement/candidates.ts),
which has the same signature as production. A `vi.mock` substitutes them, for
the specimen run only, so the unchanged pipeline draws every context. The
`current` variant is a replica of the approved recipe, checked equal to
production with `toEqual` on 1,024 cases.

- **A: gentle concave.** Only the four ribbon control points move, halfway
  toward B. The end points, hook, eye, toe and shoulder stay exactly as
  approved. This is the lowest risk, but the weight distribution and the
  kinks at the terminal hardly improve.
- **B: reference sweep.** Both ribbon edges are cubics fitted to the ideal,
  then expressed relative to each edge's mean slope so they scale
  procedurally with the interval:
  - Upper edge: start slope 1.365×mean, end slope 0.372×mean, handles 0.2z
    and 0.5z, ending at (z,u−4.5).
  - Lower edge: from (1.5, 8.3) to (z, u+7), slopes 1.887× and 0.58×mean,
    handles 0.3 and 0.35 of the run.
  - Transitions: the ribbon top runs on tangentially into a flat lens eye
    (underside about v+4.9, rounded ends into the right return). The lower
    edge sweeps tangentially into a rounded toe whose lowest point stays
    exactly u+9.
  - Parts that stay fixed: the crown, the right return, every partition
    point at x=z and the shoulder constant.
- **C: weight-normalised.** B's upper edge. The lower edge is its
  Tiller–Hanson offset at a constant normal thickness of 10.5 (measured on the
  ideal), clipped at the stem. It is blended 6 units before z into the
  approved partition point (z,u+7). The shoulder is pinned at least 3 units
  above a lengthened stem's end. It has the same transitions as B.

At (2,1), both follow the ideal closely (§1 table and the reference overlay):
B to within 0.41 unit, C to within 0.68. They differ only as the interval
grows:

| Normal thickness at mid-ribbon, b=2 | a=1       | a=2        | a=4        | a=6        | a=8        |
| ----------------------------------- | --------- | ---------- | ---------- | ---------- | ---------- |
| Current                             | 11.1      | 9.5        | 7.7        | 7.1        | 6.8        |
| A                                   | 11.3      | 9.5        | 7.8        | 7.1        | 6.6        |
| B                                   | 10.9      | 9.6        | 8.4        | 7.9        | 7.6        |
| C                                   | 10.4      | 10.4       | 10.4       | 10.4       | 10.4       |
| Shoulder depth, B / C               | 8.3 / 8.1 | 8.3 / 11.1 | 8.3 / 14.3 | 8.3 / 15.8 | 8.3 / 16.7 |

The full table is in [`ribbon-weights.tsv`](specimens/ribbon-weights.tsv).

## 4. Specimens

Every comparison uses the same staff spacing (24 units between lines) and a
uniform scale within each sheet. The column order is: current, A, B, C.

| File                                                                                                       | Contents                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`reference-overlay.png`](specimens/reference-overlay.png)                                                 | current, B and C outlines registered over the ideal at its measured scale                                                                                                                                                                                                                                            |
| [`enlarged-isolated.png`](specimens/enlarged-isolated.png)                                                 | ×4. (1,1), (2,1), (1,2), (2,2), (3,1), (1,3), (3,3), (4,2), (2,4), (5,5), (6,2) with a ledger below, (7,7) with a ledger above. Covers adjacent and wide descents and ascents, first = third and first ≠ third, and extrapolation                                                                                    |
| [`enlarged-isolated-overlay.png`](specimens/enlarged-isolated-overlay.png)                                 | the same, with selection contours (solid), hit targets (dashed), anchors, ink bounds (dotted) and vertical-sign obstacles (pale)                                                                                                                                                                                     |
| [`enlarged-contexts.png`](specimens/enlarged-contexts.png) (+ `-overlay`)                                  | ×3. Porrectus flexus (step, skip), Torculus resupinus (adjacent, wide), open groups: Clivis-Clivis-rising Porrectus, Porrectus + rising Porrectus, mid-group Porrectus before a Clivis or Torculus, wide rising Porrectus, steep rising Porrectus over a short stem. The resolved parts are printed under each label |
| [`enlarged-signs.png`](specimens/enlarged-signs.png)                                                       | ×3. mora (single, pair), horizontal and vertical episemata, a flat, ledgers above                                                                                                                                                                                                                                    |
| [`normal-line-1x.png`](specimens/normal-line-1x.png), [`normal-line-2x.png`](specimens/normal-line-2x.png) | one melody per variant at normal size (1 unit = 1 CSS px) and at DPR 2                                                                                                                                                                                                                                               |
| [`grid-normal.png`](specimens/grid-normal.png)                                                             | every specimen at ×1.5                                                                                                                                                                                                                                                                                               |
| [`bounds-metrics.json`](specimens/bounds-metrics.json)                                                     | declared against measured extrema of the ink and of each selection contour: 0 deviation for every variant over the 8×8 matrix                                                                                                                                                                                        |

The SVGs alongside the PNGs are the sources.

## 5. Implications

- **Constituent selection.** All three contours are rebuilt from the same
  edge commands as the ink, so they still partition the silhouette exactly,
  as in the overlays. Declared region bounds, the anchors, the ownership
  rectangles (`m=(u+v)/2`, first top −14) and paint order are unchanged.
  Measured extrema equal declared bounds.
- **Rhythmic signs.** Placement depends only on bounds, anchors and the region
  boxes used as obstacles, so positions are identical; layout parity confirms
  this. The new silhouette stays inside the same boxes, so no new collision is
  possible. The visible gap above a sagging mid-ribbon grows slightly. It
  never shrinks below the current box-based clearance.
- **Ledger lines.** These are unchanged: the columns come from region widths
  and anchors.
- **Accidentals.** These are unchanged: they depend on left edge and bounds.
- **Compound junctions.** The flexus join and fourth head, the resupinus and
  rising stems, and the following-part columns are unchanged. B's shoulder
  (8.3) is always above the shortest lengthened stem (`stemToUnderside` ≥ 18).
  C's shoulder can exceed that at steep intervals, which is why it needs a
  clamp, coupling its silhouette to the junction.
- **Layout.** Bounds, advance, spacing, wrapping and containment are
  unchanged. Of the 11 bundled examples, 3 repaint: Dies Irae, Requiem
  Graduale and Salve Regina (Dominican).
- **Regression tests.** I ran the full unit suite with production redirected
  to a candidate, using
  [`impact/`](../../../scripts/verification/porrectus-refinement/impact/vitest.config.ts):
  `current` passes 3631/3631; B and C each fail 25 tests in 4 files, and all
  are exact-path or digest pins:
  - `climacus-porrectus-geometry.test.ts`: 10 approved Porrectus recipes.
    The paths fail; bounds, anchors and hit rectangles pass.
  - `supplemental-geometry-pins.test.ts`: 9 digest pins.
  - `unnamed-construction-pins.test.ts`: 5 digest pins.
  - `persistence-baseline-pins.test.ts`: the bundled-example layout digest.

  No Playwright spec compares paint. `scripts/verification/geometry-baseline.mjs`
  would report `ink` and `notes` changes for porrectus, porrectus-flexus,
  torculus-resupinus and the open groups that contain a Porrectus.

- **Documentation.** These need updating:
  - The `engraving-metrics.md` “Ordinary Porrectus” command list and the
    region-path description.
  - A new approved recipe record, superseding the Porrectus entries in
    [`specimen-recipes.json`](../climacus-porrectus/specimen-recipes.json).

  ADR 0007 already anticipates silhouette refinement under the same contract,
  so no new ADR appears warranted.

## 6. Envelope-changing alternatives (not adopted)

Each of these would move the specimens closer to the ideal, but each changes a
preserved dimension:

1. **Terminal 1.5 units further right** (W+1.5, ribbon longer under the eye).
   This changes advance, spacing and wrapping, the hit rectangles and the flexus
   join.
2. **Left stem to the toe depth** (`max(q, u+9)`). This leaves bounds and note
   1's target unchanged for a≥2, since u+15 already dominates. It does change the
   stem obstacles for later parts, which use `clivisStemLength`, and it departs
   from the Clivis stem convention.
3. **A slightly lower crown (T+1) and a narrower terminal (≈11).** These change
   the terminal box and the targets.

The eye's height is a free parameter inside the envelope. It is not an
envelope change: see §6a.

## 6a. Eye height: B (≈3.4) against B-eye-3.7

`B-eye-3.7` is B with only its two eye curves changed:

- The hook's second control moves from u−2.6 to u−2.2, lowering the eye's
  bottom.
- The underside's flat controls move from v+4.6 to v+4.35, raising its top.

The ribbon, toe, partition points, every bound, the anchors and the targets
are shared with B; the non-paint parity check and the bounds metrics cover
both.

Eye height is measured at the middle of the eye, from the underside down to the
ribbon top, for b=1 ([`eye-heights.tsv`](specimens/eye-heights.tsv)):

| a         | 1    | 2    | 3    | 4    | 6    |
| --------- | ---- | ---- | ---- | ---- | ---- |
| Current   | 4.34 | 4.34 | 4.34 | 4.34 | 4.34 |
| B         | 3.32 | 3.40 | 3.46 | 3.49 | 3.53 |
| B-eye-3.7 | 3.64 | 3.72 | 3.77 | 3.80 | 3.85 |

For b>1 the same opening continues up the right return (+12 per step). The
lens part changes by the same ≈0.3.

The direct comparison is in
[`eye-height-enlarged.png`](specimens/eye-height-enlarged.png) (×8, each row
labelled with both measured heights) and
[`eye-height-normal-line-1x.png`](specimens/eye-height-normal-line-1x.png) /
[`-2x`](specimens/eye-height-normal-line-2x.png).

## 7. Recommendation

**Adopt B.** It reproduces the ideal at the reference case, fixes the inverted
weight, removes the kinks at the terminal, eye and toe, and opens a lens eye.
It remains a closed-form recipe: two interval-scaled cubics plus fixed-shape
transitions, documented as a command list as today. It keeps the roughly
constant vertical thickness of the Greciliae-based reference tradition, about
11–12 units on the right half.

The tradeoff is that, like the current recipe, B's stroke thins at steep wide
descents (normal thickness 7.6 at a=8), which is what a broad nib does there.

- **C** is the alternative if even optical weight across all intervals is
  preferred. It is noticeably blacker at a≥4, with a shoulder down to 16.7
  units, and departs from the reference basis. It also needs a numeric offset
  construction and a stem clamp that couples the silhouette to the junctions.
- **A** is a fallback only if the owner wants the minimum visual change.

Questions for the owner:

1. B or C, that is, how wide intervals should weigh.
2. Whether any §6 envelope change is wanted. Each needs its own decision.
3. Eye height: keep about 3.4 (B), or use about 3.7 (`B-eye-3.7`, §6a).

## 7a. Review guide

| Question                                       | Files                                                                                                                                                                                                                                                                  |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A against B against C                          | [`enlarged-isolated.png`](specimens/enlarged-isolated.png) and [`grid-normal.png`](specimens/grid-normal.png); [`reference-overlay.png`](specimens/reference-overlay.png) for fit to the ideal; [`ribbon-weights.tsv`](specimens/ribbon-weights.tsv)                   |
| B at ordinary and wide intervals               | `enlarged-isolated.png` rows (1,1) to (2,4), then (5,5), (6,2) and (7,7); [`enlarged-isolated-overlay.png`](specimens/enlarged-isolated-overlay.png) for contours and targets                                                                                          |
| B in compound constructions and unnamed groups | [`enlarged-contexts.png`](specimens/enlarged-contexts.png) and its `-overlay`; [`enlarged-signs.png`](specimens/enlarged-signs.png) for signs, accidentals and ledgers                                                                                                 |
| B at normal engraving scale                    | [`normal-line-1x.png`](specimens/normal-line-1x.png), [`normal-line-2x.png`](specimens/normal-line-2x.png)                                                                                                                                                             |
| Eye ≈3.4 against ≈3.7                          | [`eye-height-enlarged.png`](specimens/eye-height-enlarged.png), [`eye-height-normal-line-1x.png`](specimens/eye-height-normal-line-1x.png), [`eye-height-normal-line-2x.png`](specimens/eye-height-normal-line-2x.png), [`eye-heights.tsv`](specimens/eye-heights.tsv) |

## 8. Proposed narrowly scoped implementation (after approval)

1. Replace the ribbon, hook, underside, toe and lower-edge commands in
   `buildPorrectus` with B's, using exact expressions and named constants.
   Make no other production change.
2. Add tests:
   - Declared region and ink bounds equal measured extrema over an interval
     matrix.
   - Non-paint outputs are invariant against today's formulas.
   - The shoulder stays above the minimum lengthened stem.
3. With owner approval, record a new approved recipe for the Porrectus entries
   and update the 25 path and digest pins as one deliberate change.
4. Update `engraving-metrics.md` and the references in
   `layout-and-rendering.md`.
5. Run `geometry-baseline.mjs origin/master`. Only Porrectus-family `ink` and
   `notes` should change. Then run the full Vitest suite, the Playwright suite
   and a manual browser check, including selection, focus and placement
   preview.

## Reproducing

```sh
npx vitest run --config scripts/verification/porrectus-refinement/vitest.config.ts
(cd docs/verification/porrectus-refinement/specimens && \
  for f in *.svg; do convert -density 96 "$f" -strip -colors 64 "PNG8:${f%.svg}.png"; done)
# Regression impact of a candidate (production files untouched):
PORRECTUS_VARIANT=B npx vitest run \
  --config scripts/verification/porrectus-refinement/impact/vitest.config.ts
```
