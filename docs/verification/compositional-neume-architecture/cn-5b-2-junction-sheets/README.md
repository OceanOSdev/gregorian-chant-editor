# CN-5B-2 junction contact sheets

These are visual review material for the general junctions of
[CN-5B-2](../../../plans/cn-5b-open-ended-note-groups.md#cn-5b-2-general-junction-geometry-targets-and-obstacles).
They are drawn with **production geometry**: `resolveGroupEngraving`,
`buildConstructionBody`, `addLedgerLines` and `verticalObstacles` as
merged. Nothing here is visible in the application. Approving the drawings
is a gate for CN-5B-8 (G-E), not for the CN-5B-2 merge. Agreement with the
CN-5A research renderer is not evidence for these drawings.

Regenerate with the tool in
[`scripts/verification/junction-sheets/`](../../../../scripts/verification/README.md#junction-sheets).

## Contents

- One sheet per general junction:
  - [`diamond-tail.svg`](diamond-tail.svg)
  - [`after-diamonds.svg`](after-diamonds.svg)
  - [`unison-gap.svg`](unison-gap.svg)
  - [`rising-porrectus.svg`](rising-porrectus.svg)
  - [`adjacent-column.svg`](adjacent-column.svg)

  Each sheet draws the first (shortest) group of every combination the
  first-release grammar produces in the window of 1–7 notes, steps −2..+2.
  That is 74 combinations: 1, 24, 30, 3 and 16 respectively. Each group is
  drawn twice: plain, then with each note's target (blue outline) and the
  vertical-episema obstacle shafts (red).

- [`clear-gap.svg`](clear-gap.svg): the clear gap, which no valid group
  selects, drawn for an injected construction.
- `corpus/<id>.svg`: each CN-5A corpus example. Each print element is drawn
  as one group, resolved as the first release resolves it (G11a, G12 and
  G13 withheld). The title shows the print reference.
- `comparisons/*.png`: the research comparisons' print crops above those
  production drawings.
- [`index.generated.md`](index.generated.md): every combination, its first
  group in GABC letters, and the corpus elements whose first-release
  construction contains it. 18 of the 74 occur in some corpus element. The
  other 56 have no print example to compare.

## Points for the owner's review

None of these was changed in CN-5B-2. Each would need a grammar or junction
decision.

1. **`adjacent-column` is flush.** As in `flexus-column`, a part after
   another starts exactly at the preceding ink's right edge. A later
   Clivis's or Climacus's left stem therefore runs against the preceding
   part's last head. In VA-3 (`comparisons/clivis-climacus.png`) the print
   leaves a small space between the Clivis and the Climacus. The design
   already marked this pair "needs review".
2. **Withheld rules show as differences from print**, as the design
   expects:
   - VA-5's first element (Porrectus and diamonds in print) is Clivis and
     Climacus without G11a.
   - VA-6 (Clivis, Porrectus) is Clivis, Clivis, Punctum without G13.
   - VA-2 (Podatus, Torculus) is Punctum, Podatus, Clivis without G12.
3. **The rising Porrectus after a Clivis or a Porrectus.** These are drawn
   in `rising-porrectus.svg`. No print example of either pair is in the
   corpus.
