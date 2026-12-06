# Stage 11A — derived neume ledger lines: implementation record

Branch `feat/neume-ledger-lines`, target `master`. Implements
[the Stage 11A plan](../../plans/stage-11a-neume-ledger-lines.md) (planning
commit `12d1247`); current `master` (`fef1d33`, PR #90 neume default
contours) was merged into the branch first. The contract is owned by
[layout and rendering](../../layout-and-rendering.md#neumes-stage-11a) and
[drawing metrics](../../engraving-metrics.md#ledger-lines-stage-11a).

## Repertoire fixture

[`et-jesum.chant.json`](et-jesum.chant.json) (native v10) is a limited pitch
transcription of _Et Jesum_ from the Dominican Salve Regina, not the full
printed chant: C4, `Et(d) Je(a)sum(cd)` from
[GregoBase #4577](https://gregobase.selapa.net/chant.php?id=4577)
(_Completorium O.P._, Suarez, 1949, pp. 119–120), i.e. Punctum 0, Punctum -3
and Podatus [-1, 0] with syllables Et/Je/sum. The Je Punctum has exactly one
ledger at -2; Et and sum have none. The original
[Salve Regina WIP fixture](../liquescent-notation/fixtures/salve-regina-dominican-wip.chant.json)
is unchanged. The low A still overlaps its lyric: that is the Stage 11B
acceptance case, not an 11A failure.

![Et Jesum at 1440px: one ledger under Je; the lyric collision remains for 11B](et-jesum-1440.png)

![Specimen at 1440px: high Punctum with vertical episema, stacked Podatus, Clivis with episema and mora, Porrectus ribbon endpoints (no bridge), merged Tristropha, cephalicus, high Climacus, a flat before a two-ledger Punctum, and a two-ledger custos](specimen-1440.png)

![320px: Puncta at -12 and 15 inside the outer canvas](canvas-320.png)

![Firefox 1440px, extreme imported pitches: top of the bounded canvas, with ledger fields painted exactly on the staff grid up to the margin and a Podatus stem reaching MAX_SAFE_INTEGER (before the follow-up, Firefox painted this area blank)](extreme-firefox-1440.png)

## Implementation summary

- `src/editor/layout/ledger-lines.ts` (new): the shared ledger rule
  (generalized from custodes), compact `LedgerRun`s, per-neume band merge,
  analytic stroke queries, pitch-bearing columns and `addLedgerLines`.
- `custos-geometry.ts` uses the shared rule; its output is unchanged
  (existing tests plus an explicit regression).
- `neume-geometry.ts` adds ledgers after the authored body and before signs;
  the `staffless` option / `buildNeumeBodyGeometry` serves palette icons and
  recipe-contour tests. A left overhang shifts the body inside its box so
  `leftX` stays the complete left edge.
- `note-modifiers.ts` and `accidental-geometry.ts` treat ledger strokes as
  analytic obstacles and include runs in bounds.
- `graphical-placement.ts` keeps the ghost's first head on the pointer with
  the measured offset.
- `layout-chant.ts`: the outer canvas includes every neume's complete bounds.
- `NeumeInk.tsx` renders runs behind body ink (one rect per run, tiled
  pattern for several levels, `useId`); `ScoreSvg.tsx` passes runs for
  committed neumes and the ghost; `NeumeFamilyMenu.tsx` uses body geometry.

### Choices and deviations for review

- **Representation**: a separate `NeumeGeometry.ledgers` field rather than
  new `InkShape`s, so no consumer can mistake a multi-level run's envelope
  for filled ink. All `ink` consumers were audited; bounds-based consumers
  (spacing, wrapping, fit, selection/range outlines, canvas, insertion
  midpoints, lyric-band) receive ledgers through `bounds`.
- **Pitch-bearing column**: the head contour when at most 14 units wide;
  wider selection regions (only Porrectus-family ribbons) use the 12-unit
  endpoint cell about the anchor. Diamonds give 20-unit ledgers; reduced
  liquescent terminals use their own narrower contour.
- **Touching overhangs merge** (as specified): repeated notes 18 units apart
  give one continuous stroke.
- **Horizontal episema near a ledger** (owner-accepted, no exception): the
  existing above-then-below order at each distance now sees ledger strokes,
  so an episema over a note just below a ledger (e.g. -3) moves to the same
  16-unit distance below rather than further above.
- **Prefix accidentals** keep their 20-unit advance to the ledger edge (the
  head moves 3 units right), rather than letting the ledger close the gap.
- **First neume of a system**: a first-column ledger moves its head 3 units
  right of `firstNeumeCenterX` (the ink box still starts at the usual left
  edge); no clef clearance changes.
- **Canvas containment (owner-accepted policy)**: all musical ink grows the
  outer canvas by at most `offStaffCanvasMargin` (1,200 units, 50 ledger
  levels) beyond its system, vertically and (beyond the 720-unit width)
  horizontally; there is no marked/unmarked distinction. Painted ledger
  runs (neume and custos) and bounds-derived outlines are limited to the
  canvas plus one ledger space; derived geometry is unchanged. See
  [what is clipped and what remains supported](../../layout-and-rendering.md#canvas-containment-and-extreme-pitches-owner-accepted).
- Pointer entry cannot start below -1, so the ghost's measured-offset path is
  exercised by a unit test calling the preview layout directly; the browser
  checks a default Climacus extending to -2.

### Existing tests changed

Tests asserting approved body recipes over off-staff interval matrices now
use `buildNeumeBodyGeometry` (Climacus/Porrectus contours, Podatus/Clivis
stems and bounds, Scandicus/Torculus intervals, extended Scandicus and Pes
subpunctis component reuse). Expectations that legitimately include ledgers
were updated with comments: repeated-note widths, prefix-accidental anchors
(now compared at equal ink edges), Porrectus mora right edge (measured from
body ink), a mora Punctum at 20 (width 24), a compound first-anchor check,
the committed-preview `leftX` (now `bounds.x`), the clef-transaction wrap
indexes (low Puncta are wider), and the exact-fit reflow fixture (tail
raised a third so it remains ledger-free). The runner manifest test now
expects 44 runnable pairs.

## Verification

Implementation revision `1a3f918` (2026-11-16), local Linux, headless
Chromium (CDP) and Firefox (BiDi) via `npm run verify:browser`.

| Check                                     | Result                                       |
| ----------------------------------------- | -------------------------------------------- |
| `npm run format:check`                    | Pass                                         |
| `npm run lint`                            | Pass                                         |
| `npm test`                                | Pass, 2333 tests (49 in `ledger-lines.test`) |
| `npm run build`                           | Pass                                         |
| `git diff --check`                        | Pass                                         |
| `npm run test:verify-runner`              | Pass, 28 tests                               |
| `neume-ledger-lines` Chromium and Firefox | Pass                                         |
| 16 affected existing drivers, both        | 31 pass (`clefs` is Chromium-only)           |

Affected drivers: mid-score-clefs, note-modifiers, vertical-episemata (+
context), b-accidentals (+ acceptance), contiguous-selection,
musical-passage-clipboard, liquescent-notation, compound-directional-neumes,
extended-scandicus-climacus, pes-subpunctis, repeated-note-neumes,
note-shapes, clefs, divisions. An earlier run (before the canvas bound
below) failed mid-score-clefs in both browsers at its
`Number.MAX_SAFE_INTEGER` scenario; that is the cause of the canvas-bound
deviation, not a baseline failure. The known Firefox mid-score-clefs
intermittency did not recur. Baseline note: the committed plan itself
failed `format:check` (list spacing); it was formatted here.

The focused driver covers, at 1440px and 320px: the Et Jesum ledger
(position, width, paint order, inert/aria-hidden, no new targets); export
(no ledger key), import and melody-preserving clef translation with
derived counts following the pitches, Undo; keyboard transposition -1 →
-2/-3/-4 and back with the same note ID and Undo/Redo; a specimen of stacked,
ribbon, repeated, liquescent and diamond figures with marks and a flat
(no mark overlaps any stroke, accidental still focusable); whole-neume
selection enclosing the ledger; copy/paste of a ledger neume; outer canvas
containing ledgers at -12 and 15 plus Chromium print-to-PDF; a real-mouse
Climacus ghost at the bottom line with the same ledger as its commit, the
first head on the pointer and the clamped ghost (with ledger) inside the
staff; no ledgers on palette icons; no horizontal page overflow.

Not run: the full browser matrix and the TeX/historical comparison (not
required for this milestone); foreground manual and screen-reader testing.

## Owner follow-up (canvas policy and modifier tests)

After the owner's review of `121d8b3` (decisions recorded in
[the plan](../../plans/stage-11a-neume-ledger-lines.md#owner-decisions-after-pr-91-review)):

- **Bounded containment for all musical ink**, vertically and horizontally
  (`layout-chant.ts`). On `master` a distant custos already made the
  canvas unbounded vertically, and a Porrectus ribbon reaching a distant
  pitch (width proportional to its interval, ~7 × 10^16) unbounded
  horizontally when a custos followed it. At `121d8b3` the latter was
  unbounded even without a custos, and the 7 × 10^16-unit SVG left the
  ordinary note with a 0 × 0 hit box in Chromium.
- **Investigation of rendering with a bounded viewBox**: with ±MAX_SAFE
  pitches, Chromium painted the ~10^17-unit tiled ledger rects across
  neighbouring systems, and Firefox painted only the first stroke or none
  (blank score area at 1440px). Painted ledger runs (neume and custos) and
  bounds-derived outlines are now limited to the canvas plus one ledger
  space, anchored exactly on the staff grid (`visibleLedgerRun`,
  `render-band.ts`); both browsers now paint identically.
  `ledgerStrokesInBand` uses the same exact anchoring; ordinary results
  are unchanged.
- **Tests**:
  - `ledger-lines.test.ts`: plain, marked, virga, inclinatum, quilisma pes,
    epiphonus, flat and distant-custos ink at ±MAX_SAFE and ±400, both
    sides; complete containment at -60 and 70; the ribbon width bound;
    painted sub-runs on the grid.
  - `ledger-modifiers.test.ts` (new): valid mark combinations on all 22
    entry families, including the three liquescent appearances, extended
    Scandicus/Climacus, Porrectus-family and compound neumes. At `b1ad10a`
    it used four episema masks per sign (none, all, even and odd notes),
    not every subset. It now enumerates every valid subset: each mora
    scope × every subset of horizontally episematized notes × every subset
    of vertically episematized notes × with and without an allowed form,
    filtered by `isValidNeume`. It uses first pitches -9..13 (twelve
    values), and four representative ones (-7, -3, 8, 11) for the
    five-note families, whose 1,024 sign subsets per scope would otherwise
    take ~6 s each. A one-off run with all twelve first pitches for every
    family also passed (22/22, 30.7 s, `--testTimeout=120000`). All
    authored marks are present, none touches a ledger stroke, and vertical
    episema placement never throws. A mutation check (disabling the ledger
    obstacle) fails 21 of 22 families.
  - No regression surfaced, so ordinary and modifier engraving is unchanged.
- **Driver scenario 9** (both browsers, 1440 and 320px): 24 neumes
  alternating between MAX_SAFE and -MAX_SAFE+8 (plain, marked, virga with a
  flat, epiphonus, quilisma pes), plus a Podatus and a Porrectus spanning
  from the staff to MAX_SAFE. It checks:
  - a bounded viewBox (-1,200 to systems + 1,200);
  - distant custodes present;
  - every painted ledger or outline inside the band and on the staff grid,
    with the full derived count retained;
  - real-pointer selection and transposition of an ordinary note;
  - keyboard selection and transposition of a distant note;
  - a whole-neume outline limited to the band;
  - Undo restoring the exact document and pitches.

Follow-up verification, final working tree (2026-11-16):

| Check                                                                                                                                           | Result                                         |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| format:check, lint, build, `git diff --check`                                                                                                   | Pass                                           |
| `npm test`                                                                                                                                      | Pass, 2361 tests                               |
| `npm run test:verify-runner`                                                                                                                    | Pass                                           |
| neume-ledger-lines, mid-score-clefs, Chromium and Firefox                                                                                       | Pass                                           |
| note-modifiers, vertical-episemata, contiguous-selection, b-accidentals, liquescent-notation, compound-directional-neumes, Chromium and Firefox | Pass                                           |
| lyric-move (Chromium only)                                                                                                                      | Fail, baseline: `Missing button Move syllable` |

The lyric-move failure reproduces identically on clean `master` (`fef1d33`)
at its third step, before any ledger content; it is a pre-existing driver
or UI mismatch, not caused by this branch. Modifier production geometry did
not change, so the remaining modifier drivers were not rerun.

## Second owner follow-up (outgoing hyphens)

Review of `b1ad10a` found that an outgoing continuation hyphen bypassed the
horizontal safeguard: it is placed after its system's musical ink, and
hyphens grew the canvas without limit. Reproduced with measured lyrics and
the native v10 fixture
[`extreme-ribbon-continuation.chant.json`](extreme-ribbon-continuation.chant.json):
"Do" on a Porrectus whose first pitch is MAX_SAFE_INTEGER (ribbon ~7.2 ×
10^16 wide) and "mi" 30 neumes later. At `b1ad10a` the canvas was
72,057,594,037,928,130 units wide.

Fix (`layout-chant.ts`): the horizontal limit for musical ink is now
relative to the text-derived extent (score width, widened by any oversized
lyric text) plus 1,200 units, and it also bounds hyphens. Lyric text
extents are never capped, so text overflow and horizontal scrolling are
unchanged. An outgoing hyphen can only exceed that limit through musical
displacement; it keeps its derived position and is clipped.

This also corrects the `608edc2` fixed limit (score width + 1,200), which
clipped ink displaced by oversized text. After a 4,000-unit continuation
word it cut 7 units of extended staff/custos (canvas 4,066 instead of
master's 4,073).

Evidence:

- `ledger-lines.test.ts`:
  - the extreme case (native fixture and an equivalent built document) is
    bounded at 1,920, with the hyphen still at ~7.2 × 10^16; it fails on
    `b1ad10a`;
  - the ordinary cross-system hyphen stays at its staff-end position on a
    720-unit canvas;
  - a 4,000-unit continuation word, and a 3,000-unit word ending a system
    before its custos, keep every neume, custos, staff line and hyphen
    inside an uncapped canvas.
- A probe of seven lyric layouts (ordinary and low continuation, long
  first/last/ending/continuation words, a 9,000-unit continuation)
  produced canvases identical to clean `master`. The only difference was
  the low case, where hyphen and custos sit 6 units further right because
  11A ledgers widen low neumes; its canvas is identical.
- Driver scenario 10 (Chromium and Firefox, 1440 and 320px) imports the
  native fixture and checks:
  - viewBox 0–1,920 and an SVG 1,920 px wide;
  - the outgoing hyphen rendered with its derived x ≈ 7.2 × 10^16;
  - both syllables rendered;
  - real-pointer selection and transposition of a note on a later system;
  - Undo.
- Firefox's `scrollIntoView` did not centre an SVG note inside the wide
  score viewport (Chromium did), so the driver's pointer helper now
  finishes with a page scroll when the target is still outside the
  viewport.

Results, final working tree (2026-11-16):

| Check                                                                     | Result                     |
| ------------------------------------------------------------------------- | -------------------------- |
| format:check, lint, build, `git diff --check`                             | Pass                       |
| `npm test`                                                                | Pass, 2363 tests           |
| `npm run test:verify-runner`                                              | Pass, 28 tests             |
| neume-ledger-lines, mid-score-clefs, divisions (Chromium and Firefox)     | Pass                       |
| continuous-lyrics, vowel-alignment (Chromium only)                        | Pass                       |
| word-composition (Chromium and Firefox)                                   | Fail, baseline (see below) |
| lyric-spacing (Chromium only), lyric-spacing-selection-cue (Firefox only) | Fail, baseline (see below) |

Baseline failures, reproduced identically on clean `master` (`fef1d33`) and
on `b1ad10a`, within their first seconds; not fixed here (unrelated):

- word-composition, both browsers: `punctum selected whole-neume cue must
be clipped`.
- lyric-spacing (Chromium): a strict-equality assertion.
- lyric-spacing-selection-cue (Firefox): BiDi `move target out of bounds`.
- lyric-move (Chromium, from the first follow-up): `Missing button Move
syllable`.

## Owner acceptance steps

1. `npm run build && npm run preview`, Import `et-jesum.chant.json`: one
   ledger at -2 under Je only (the lyric overlap is Stage 11B).
2. Select a Punctum and press ↓ from -1: none at -1, one at -2 and -3, two at
   -4; ↑ back removes them; Undo/Redo. Repeat above the staff (7 → 8/9/10).
3. Inspect stacked (Podatus [-4,-2]), offset (Clivis [-2,-5]), repeated
   (Tristropha at -3) and ribbon (Porrectus [-2,-5,-2]) figures, and a
   default Climacus placed on the bottom line (ghost and commit).
4. Check episemata, mora and a flat next to ledgers, and the 320px view.
5. Optionally import a score with a distant (e.g. ±9007199254740991) pitch:
   the editor stays usable; ink beyond 1,200 units is clipped.

## Stage 11B follow-up (2026-11-16)

[Stage 11B](../dynamic-vertical-layout/README.md) resolves the Et Jesum lyric
overlap shown above: the shared lyric row of Je's system moves below the low
A. The screenshots above are historical 11A evidence and were not refreshed.
Driver section 9 (extreme pitches) now asserts the Stage 11B containment
contract (canvas from y = 0 to the last measured system, per-system musical
render bands that clip ink, bounded system heights, systems stacked with the
24-unit gap) instead of the 11A `-1200` canvas origin and fixed 244-unit
advances; its band, ledger-grid, usability and Undo checks are unchanged.

## Playwright migration (M2.14A)

Status: **retired.** The owner approved this crosswalk at `272469d` and
authorized the retirement. The driver was removed from the runner manifest
and `browser-check.mjs` deleted; this record, its fixtures, screenshots and
evidence stay. M2.14 is split into M2.14A (this driver) and M2.14B
(`dynamic-vertical-layout`). Under the
[M2 plan](../../plans/playwright-m2-migration.md#migration-rules-every-migration-pr),
each scenario of `browser-check.mjs` maps below to a test in
[`tests/e2e/neume-ledger-lines.spec.ts`](../../../tests/e2e/neume-ledger-lines.spec.ts)
(NL), to Vitest, or to a justified removal. The spec runs on the production preview in **Chromium and Firefox**, as
the driver did. Every test runs at **1440 × 1100 and 320 × 1100**, as every
driver scenario did, so each geometry check is made at both widths. It reuses
`palette.ts`, `preview-document.ts`, `score.ts` and `clefs.ts`; its ledger
readers stay in the spec (one consumer), so no helper is added.

**Input methods.** The driver focused targets and pressed synthetic CDP or
BiDi keys, clicked HTML buttons through the DOM, stubbed `confirm`,
`URL.createObjectURL` and anchor clicks, imported through a synthetic
`DataTransfer`, and synthesized mouse events at computed points. The spec
uses native keys (Enter, Shift+Enter, arrows, Escape), native clicks on the
note targets (`clickNote`, which refuses a target that does not receive the
pointer at its centre), the initial clef, the Climacus tool and chevron,
Copy, Paste, Undo, Redo and New, a real download, the real confirmation
through Playwright's dialog API, the real file input, a page reload and
`page.mouse` for the placement ghost. Two inputs stay keyboard-only on
purpose, as in the driver: a note whose own target is clipped at a distant
pitch is reached by focus and Enter (the documented path for such notes),
and a whole neume is selected by focus and Shift+Enter.

`page.evaluate` only seeds and reads the cache, centres or scrolls a target
(setup), maps a score point to the screen, and reads rendered geometry
(attributes in SVG user units, `getBBox`, client rects, `elementFromPoint`,
computed style, the viewBox and the per-system band and clip attributes).

**Expected values.** Ledger counts, positions and widths are checked against
[layout and rendering, "Ledger lines" and "Neumes (Stage 11A)"](../../layout-and-rendering.md#neumes-stage-11a)
and
[drawing metrics, "Ledger lines (Stage 11A)"](../../engraving-metrics.md#ledger-lines-stage-11a)
(1.5-unit strokes 24 units apart; an 18-unit ledger for a 12-unit head
column, 20 for a 14-unit diamond, touching overhangs merged); containment
against
[canvas containment and extreme pitches](../../layout-and-rendering.md#canvas-containment-and-extreme-pitches-owner-accepted)
and [system containment (Stage 11B)](../../layout-and-rendering.md#system-containment-stage-11b).
Positions are measured from the owning system's `data-bottom-staff`, so
Stage 11B vertical expansion never changes an expected value.

**Complete versus painted counts.** `data-ledger-count` is the complete
derived count and never clipped; `data-painted-ledger-count` appears only
when the painted element is limited to its band. NL6 asserts that no ordinary
or deep ledger is limited (painted = derived, whole rect inside its band and
the canvas); NL9 asserts the opposite for distant pitches (derived > 1,000,
painted < derived and > 10, height = painted levels, strokes on the grid).
Every other count in the spec is a derived count of an unlimited run.

Spec tests (each at 1440 and 320px):

- **NL1** "Et Jesum: one decorative ledger at -2 under Je only, 18 units
  wide, behind its head"
- **NL2** "export writes no ledger data; import, a melody-preserving clef
  change, Undo and Redo re-derive the ledgers"
- **NL3** "keyboard transposition below and above the staff keeps the note
  identity; Undo, Redo and refresh re-derive the ledgers"
- **NL4** "compound, repeated, liquescent, ribbon and diamond figures; marks
  and a flat stay clear of every stroke; the outline encloses the ledgers"
- **NL5** "a copied ledger neume pastes as a whole with its derived ledgers;
  Undo removes it"
- **NL6** "deep high and low ledgers are complete inside their system and
  the canvas, also under print media"
- **NL7** "a real-pointer Climacus ghost below the bottom line shows the
  ledger it commits; near the staff end the clamped ghost keeps its ledger
  inside the staff"
- **NL8** "palette and family-menu icons are staffless: no ledger ink; the
  page never overflows horizontally"
- **NL9** "extreme valid pitches (±MAX_SAFE_INTEGER): bounded systems and
  painted ledgers, complete derived counts, usable pointer and keyboard
  editing, exact Undo"
- **NL10** "an extreme-width Porrectus carrying an outgoing hyphen stays
  within the canvas safeguard and the score stays usable"

Vitest names below are in
[`ledger-lines.test.ts`](../../../src/editor/layout/ledger-lines.test.ts)
(L),
[`ledger-modifiers.test.ts`](../../../src/editor/layout/ledger-modifiers.test.ts)
(M),
[`custos-geometry.test.ts`](../../../src/editor/layout/custos-geometry.test.ts)
(C),
[`system-vertical-layout.test.ts`](../../../src/editor/layout/system-vertical-layout.test.ts)
(V) and
[`render-band.test.ts`](../../../src/editor/rendering/render-band.test.ts)
(R).

### `browser-check.mjs`

| #   | Legacy scenario (lines)                                                                                                                                                                                                                  | Coverage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Hydration writes nothing and decodes the fixture (`hydrate`, 219–230)                                                                                                                                                                    | Every NL test through `palette.ts` `hydrate`: identical bytes and the fixture's title on the score.                                                                                                                                                                                                                                                                                                                                                                                                             |
| 1   | Et Jesum: exactly one run, on Je, one level, at -2, 18 wide, painted before the body ink, inert (computed `pointer-events`, `aria-hidden`, no `tabindex`), four note targets (331–348)                                                   | NL1. Stronger: the run's height is one stroke, and hit testing on the painted stroke never returns the ledger. Pure: L "draws exactly one ledger at -2 under Je and none for Et or sum", L "position %i needs %i ledger lines".                                                                                                                                                                                                                                                                                 |
| 2   | Export from a stubbed Blob URL has no `ledger…` key and equals the fixture; synthetic import renders the same run; clef Enter + ArrowDown moves every note down a third; derived counts [1, 2, 1]; Undo restores (350–392)               | NL2, through a real download, New (answered confirmation, which removes every ledger) and the real file input, so the import genuinely re-renders. Stronger: the cache after the clef edit has no ledger key, the moved Je run is checked at -2/-4, and Redo re-derives [1, 2, 1]. Clef transaction semantics: `clefs.spec.ts`.                                                                                                                                                                                 |
| 3   | Keyboard transposition -1 → -2/-3/-4 and back; same note ID; count and -2 position at each step; Undo ×3, Redo (394–421)                                                                                                                 | NL3, after a native click selects the note. Stronger: also above the staff (7 → 8/9/10, the owner acceptance step 2 the driver omitted), the run's position and height at every step on both sides, selection kept through transposition, and a refresh that writes nothing and re-derives the ledger. Pure: L "position %i needs %i ledger lines".                                                                                                                                                             |
| 4a  | Specimen: in-staff none; stacked Podatus one 2-level run; Porrectus ≥ 2 runs; Tristropha one 54-unit run; cephalicus and Climacus have runs; all behind, inert, not ghost (423–465)                                                      | NL4. Stronger: the Porrectus endpoint runs are separated by a positive gap (no bridge), the Climacus first-head run is 18 wide and its level-8 diamonds merge into one wider stroke, the high Punctum has one run, and no run is limited. Pure: L "shares a stacked column, separates disconnected components, and uses ribbon endpoint cells", L "merges overlapping or touching intervals only, partitioned by depth", L "%s keeps its body and derives exact ledgers in, below, above and across the staff". |
| 4b  | No sign rect overlaps any ledger stroke of its neume, per stroke (466–470)                                                                                                                                                               | NL4, the same per-stroke check. Stronger: the check is non-vacuous (the specimen's sign rects are counted). Pure: L "moves a horizontal episema off a ledger stroke and keeps it distinct", L "moves a vertical episema off a ledger stroke", L "places every mark combination clear of ledger strokes", M "%s keeps every valid authored mark, clear of ledger strokes" (every family and valid mark subset).                                                                                                  |
| 4c  | Accidental and ledger rendered; accidental has a `tabindex` (471–478; the computed glyph edge and ledger x were read but not compared)                                                                                                   | NL4. Stronger: the flat's ink ends left of its owner's ledger, and the glyph is selected with focus and Enter (`aria-pressed`). Pure: L "clears a written accidental from the ledger and keeps the left edge contract".                                                                                                                                                                                                                                                                                         |
| 4d  | Whole-neume selection (Shift+Enter) outline encloses the Podatus ledger (480–489)                                                                                                                                                        | NL4. Pure: L "spaces, compacts and wraps by complete ledger ink" (complete bounds). Outline completeness in general: `contiguous-selection.spec.ts`.                                                                                                                                                                                                                                                                                                                                                            |
| 5   | Copy and Paste a whole ledger neume (DOM button clicks); the pasted Podatus has one 2-level run (491–505)                                                                                                                                | NL5, with native clicks on Copy selected music and Paste. Stronger: distinct IDs, both Podatus copies keep [-4, -2] and one 2-level run, and Undo restores the document and its single run. Clipboard semantics: `musical-passage-clipboard.spec.ts`.                                                                                                                                                                                                                                                           |
| 6   | Puncta at -12 and 15: 6 and 4 levels inside the viewBox; Chromium `Page.printToPDF` returns data (507–533)                                                                                                                               | NL6. Stronger: exact positions and heights; each run inside its system's band (not limited) as well as the canvas; under print media in **both** browsers the runs stay displayed, painted and unchanged; Chromium's `page.pdf()` returns a `%PDF-` file. Pure: L "includes off-staff ledger ink in the outer canvas and keeps ordinary canvases", L "contains distant ink within the margin completely".                                                                                                       |
| 7   | Real mouse: Climacus ghost at the bottom line shows one ledger; commit gives [0, -1, -2] with the same count, y and width; the ghost head is on the pointer; at x 652 the clamped ghost's ledger ends inside the staff (535–596)         | NL7 with `page.mouse` at whole pixels mapped back to score units. Stronger: positions are compared relative to the owning staff and the first head, so the commit's x offset is also checked, and the lone -2 diamond's 20-unit width is asserted. Pure: L "shows the same ledgers in a placement ghost and its committed neume" (including the measured first-head offset and a -3 first pitch that pointer entry cannot reach).                                                                               |
| 8   | No ledger rect outside the score (palette); page does not overflow horizontally (598–609)                                                                                                                                                | NL8. Stronger: the palette icons and an **open Climacus family menu** (variants descending beyond the staff) are rendered and contain no ledger, while the score's own ledger is present (non-vacuous). Pure: L "keeps in-staff and staffless icon geometry unchanged".                                                                                                                                                                                                                                         |
| 9a  | Extreme fixture: canvas from 0 to the last system; every system clips its music to its band; band within its box and ≤ 220 + 2 × 1,200; height ≤ 2,700; 24-unit stacking (611–725)                                                       | NL9, the same assertions. Pure: V "bounds extreme ink at the canonical music band", V "resolves extreme bands to the translated canonical band inside the box", V "bounds opposing extreme systems and keeps later notes usable", L "bounds canvas growth for absurd but valid pitches of all musical ink".                                                                                                                                                                                                     |
| 9b  | Distant custodes present; every painted ledger and outline within its band ± one ledger space; derived count > 1,000, painted < derived and > 10, height from the painted count, strokes on a staff grid; page height < 20,000 (726–750) | NL9, the same assertions; the grid check now uses the run's **own** system's staff instead of any system's. Pure: L "keeps distant pitches compact, finite and bounded", L "limits a painted run to a window exactly on the staff grid", R "limits a rectangle reaching a distant pitch, keeping its other fields", C "keeps exceptionally distant pitch runs compact without truncating their ledger count".                                                                                                   |
| 9c  | Real pointer selects `near-0`; ArrowUp → 4; Undo restores the exact document (752–766)                                                                                                                                                   | NL9, with a native click. Stronger: the element at the target's centre belongs to `near-0` (hit ownership).                                                                                                                                                                                                                                                                                                                                                                                                     |
| 9d  | Keyboard select `far0-0`; ArrowUp → -MAX_SAFE + 9; Undo exact; whole-neume outline painted only within its band; `far1` keeps MAX_SAFE (767–789)                                                                                         | NL9, the same assertions; the `far1` note is compared whole (pitch and marks).                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 10  | Ribbon fixture: outgoing hyphen at x > 10^16; viewBox within [-1,200, 720 + 1,200]; SVG < 5,000 px wide; Do and mi rendered; real pointer selects `p31`; ArrowUp → 4; Undo restores the neumes (803–845)                                 | NL10, the same assertions with a native click. Pure: L "keeps an outgoing hyphen after an extreme ribbon within the canvas safeguard", L "bounds horizontal growth from an interval-proportional ribbon", L "keeps ordinary outgoing hyphens and oversized lyric text unchanged".                                                                                                                                                                                                                               |

The pure ledger arithmetic and the per-family matrices (every entry family
at first pitches -9..14, every valid mark subset) stay in Vitest only, as
listed above; the spec does not repeat them.

### Removals

- **A. Review screenshots and captured SVG.** The driver wrote
  `et-jesum-*`, `specimen-*`, `canvas-*` and `extreme-*` PNGs and SVG
  sources to a temporary directory for human review; nothing compared them.
  Under the
  [verification artifact policy](../../testing.md#verification-artifact-policy)
  they are not golden images. The committed images in this record stay the
  approved (historical, pre-11B) evidence; NL1, NL4, NL6 and NL9 assert the
  geometry they were taken to show.
- **B. Load time and diagnostic console output.** The driver logged the
  extreme fixture's load time, viewBox and system count, and the ribbon
  geometry, to stderr; none was asserted. Playwright's per-test timeout bounds
  the load instead.
- **C. Transport plumbing.** The CDP/BiDi WebSocket client, key and mouse
  synthesis, the stubbed download and confirmation, and the Firefox
  scroll-then-press workaround are replaced by Playwright input and
  auto-waiting; no behaviour depended on them.

No other assertion is dropped.

### Browser support

| Browser  | Legacy driver                   | Playwright spec                                                 |
| -------- | ------------------------------- | --------------------------------------------------------------- |
| Chromium | supported (CDP), PDF output     | supported; NL6 also checks `page.pdf()`                         |
| Firefox  | supported (BiDi), no PDF output | supported; NL6 checks print media (PDF output is Chromium-only) |

No test is skipped in either browser.

### M2.14A checkpoint results and negative controls

The driver and the spec ran against the same production code (`8560ba3`;
M2.14A changes only tests and documentation). The spec is at `f38c64a`.
Playwright 1.65.1, Node 24.12.0 (`.nvmrc` names 24.18.0, which is not
installed locally; hosted CI uses `.nvmrc`), Linux x64.

- Legacy driver (runner, `--driver neume-ledger-lines --browser both`), on
  `8560ba3` and again on the final working tree: passed in Chromium
  (14.5 s) and Firefox (17.9 s, 18.0 s).
- `neume-ledger-lines.spec.ts`: 10 tests × 2 widths = 20 per browser;
  **40 passed** (15.1 s), none skipped.
- `--repeat-each=10`, both browsers: **400 passed, 0 failed, 0 flaky**
  (2.4 min). That run carried a `test.slow()` on NL9, removed afterwards
  because NL9 and NL10 take at most 3.4 s; the final spec passed again.
- `npm run format:check`, `npm run lint`, `npm test` (119 files, 2,719
  tests), `npm run build`, `git diff --check` and `npm run
test:verify-runner` (28 tests): passed.

Negative controls: each was a temporary production change, run against the
named tests in both browsers at both widths, then discarded with
`git checkout -- src` (verified clean).

| #   | Temporary change                                                                                   | Result                                                              |
| --- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| NC1 | `NeumeInk.tsx`: ledgers painted after (in front of) the body ink                                   | NL1 and NL4 failed, 8 of 8 runs: "painted before the notehead ink". |
| NC2 | `NeumeInk.tsx`: `pointerEvents="none"` removed from the ledger group                               | NL1 failed, 4 of 4: "decorative, not a target".                     |
| NC3 | `ScoreSvg.tsx`: the placement ghost drawn without its ledgers                                      | NL7 failed, 4 of 4: the ghost showed no -2 ledger.                  |
| NC4 | `NeumeInk.tsx`: painted runs no longer limited to the band (`visibleLedgerRun` bypassed)           | NL9 failed, 4 of 4: a painted distant ledger lay outside its band.  |
| NC5 | `system-layout-assembly.ts`: outgoing hyphens grow the canvas without limit (the `b1ad10a` defect) | NL10 failed, 4 of 4: the viewBox exceeded 720 + 1,200.              |

No product defect was found, so no `fix:` PR is needed.

### Remaining gaps and risks

- **Ledger-modifier and per-family matrices** are Vitest-only by design
  (listed above); the browser checks one representative specimen.
- **Overlap with M2.14B.** NL9 asserts the Stage 11B containment contract
  for the extreme fixture, as driver section 9 did. The
  `dynamic-vertical-layout` driver has its own extreme-system section; by
  owner decision its M2.14B port reuses NL9's extreme-pitch ledger
  containment coverage rather than duplicating it.
- **Print output.** PDF bytes are checked only in Chromium (Playwright's
  `page.pdf()`); Firefox checks print media emulation. Native OS printing
  stays a foreground check, as before.
- **Pointer below -1.** As in Stage 11A, pointer entry cannot start below
  -1, so a first-column ledger in the ghost (the measured first-head offset)
  stays a Vitest contract (L "shows the same ledgers in a placement ghost and
  its committed neume").

### M2.14A closeout

The approved crosswalk and the checkpoint's same-revision comparison,
repeatability evidence and negative controls above are reused. The closeout
corrected the NL2 comment on Je's two-level ledger run (no logic change),
removed the driver from the runner manifest (3 drivers, 6 runnable pairs
remain: `dynamic-vertical-layout`, `audio-playback`, `audio-follow-along`;
the smoke preset stays `audio-playback`; hosted `@smoke` is unchanged) and
deleted `browser-check.mjs`. It ran the spec in both browsers, the runner
tests and manifest listing, the standard static gate and one full
Playwright suite; results are in the M2.14A pull request. No repeat matrix
or legacy driver run was repeated.
