# Stage 4C implementation review

> **Driver retired in Playwright M2.10B.** `browser-check.mjs` was deleted
> after the owner accepted its [crosswalk](#playwright-migration-m210). Driver
> commands and results below are historical; recover the script with
> `git show 39974b1:docs/verification/word-composition/browser-check.mjs`.
> Its imports `corpus-browser.mjs` and
> `../intra-syllable-grouping/browser-review.mjs` were not deleted then.
>
> **M2.16 (2026-12-05).** `corpus-browser.mjs`, `browser-review.mjs` were deleted as superseded ([diagnostic-script audit](../../plans/playwright-m2-diagnostic-audit.md)). Commands and results below that use them are historical; recover with `git show 140a29e:docs/verification/word-composition/corpus-browser.mjs` and `git show 140a29e:docs/verification/intra-syllable-grouping/browser-review.mjs`. The corpus `.ts` modules stay; Vitest imports them. See [retired real-font corpus sweep](#retired-real-font-corpus-sweep-m216).

For the repeated-puncta et/lux case, see the [et investigation](et-lux-review.md).

For the latest auditione comparison and review repairs, see the
[auditione investigation](auditione-review.md).

For the PR #45 corpus iteration and refined joining policy, see the
[corpus review](corpus-review.md). The four-case screenshots and numeric results
below record the **initial** iteration (0.4-em threshold, before geometric text
rendering); they are retained as historical evidence, not current expectations.

Implemented on `feat/stage-4c-word-composition`, based on `22058f5` (handoff)
and `8672a1e` (merged Stage 4B). This is evidence for owner review, not Stage 4D
acceptance. ADR 0011 remains **Proposed** and ADR 0010 remains **Accepted**.

## Policy and visual findings

The [layout guide](../../layout-and-rendering.md#stage-4c-word-composition)
owns the exact contextual minimum, pointer ownership, measured threshold,
reservation, fallback and oversized behavior. No semantic document or history
format changed. All seven shared musical constructions remain unchanged.

`Al / le / lu / ia` with two unanchored neumes after `Al` produces `Al - leluia`:
the final three syllables have approximately two-unit painted gaps in both
browsers. The next word `ah` retains ordinary musical spacing. Wide Porrectus
music prevents `le / lu` joining and produces a second measured hyphen.
`Kyrie eleison` has no hyphens in these fixtures: the short `ri / e` gap remains
because of musical/vowel anchors. Separate lyric controls do not share kerning.
The 0.4-em threshold deliberately avoids widening that small gap for punctuation.

The [GregoBase reference](https://gregobase.selapa.net/chant.php?id=1261),
Graduale Romanum 1961, p. 95*, was inspected from its source scan. Its
`audi-ti-óne` mixes joined and hyphenated syllables. This implementation follows
the mixed-joining principle, with our existing Georgia stack, project neume
geometry and one centered short hyphen rather than reproducing the scan's
engraving or adding its other notation features.

The outgoing case has one mark after the first system's music, no incoming
mark, and `leluia ah` on the second system. For a longer melisma, the mark belongs
to the source lyric's system; intermediate music-only systems do not repeat it.
The bounded forward reservation can wrap earlier than an optimizing lookahead
policy. Oversized text and its mark remain available through local scrolling.

## Selected visible-editor screenshots

These eight PNGs are deliberate review evidence requested by the handoff, not
regenerated test baselines. Routine runs still write all diagnostics to fresh
system temporary directories and never overwrite these specimens. Baselines
were captured before implementation from the Stage 4B behavior on this branch;
after images use the final 0.4-em policy. Both use the real StrictMode editor,
Chromium, a 1440 × 1100 viewport, and the same semantic fixtures.

| Case                            | Before                                  | After                                 |
| ------------------------------- | --------------------------------------- | ------------------------------------- |
| `Al ... leluia ah`              | [Before](review/before-alleluia.png)    | [After](review/after-alleluia.png)    |
| `Kyrie eleison`                 | [Before](review/before-kyrie.png)       | [After](review/after-kyrie.png)       |
| Wide neume / conditional hyphen | [Before](review/before-conditional.png) | [After](review/after-conditional.png) |
| Outgoing system continuation    | [Before](review/before-outgoing.png)    | [After](review/after-outgoing.png)    |

## Verification performed

- `npm run format:check`, `npm run lint`, `npm test` (43 files, 697 tests),
  `npm run build`, and `git diff --check` passed.
- `word-composition/browser-check.mjs` passed with Chromium CDP and Firefox
  BiDi. It asserts measured hyphen clearance, one outgoing mark within the staff
  end, no unwanted Kyrie marks, and native pointer selection for every
  constituent note of compact pairs of all seven kinds at desktop and 320px.
- `lyric-spacing/browser-check.mjs` passed: measured/painted clearance,
  selection backgrounds, 150% CSS zoom, native text edits and history,
  pointer/caret insertion on later systems, all seven kinds, font substitution
  and reload, focused-ID restoration, both canvas overhangs, local scrolling
  and scrolled insertion at 320px. Its word-boundary case now uses the second
  lyric on a system because a first lyric's boundary need not move geometry.
- `vowel-alignment/browser-check.mjs` passed with displayed musical anchors in
  place of obsolete fixed 45-unit steps. It verifies native manual ranges,
  language/text edits, focus/selection independence, drafts, undo/redo,
  combining graphemes and narrow/multi-system behavior. Complete-neume reflow
  may change coordinates; contours/pitches remain fixed and undo restores music.
- `continuous-lyrics/browser-check.mjs` passed: native keyboard/draft/editing,
  focused versus selected deletion, Tab/Shift+Tab independence, atomic history,
  cursor behavior, occupied anchors and narrow input/overflow checks.
- `lyric-spacing/selection-cue-firefox.mjs` passed on a fresh headless Firefox
  profile: native pointer selection, painted SVG clearance and selection cues
  at desktop, 320px and 150% CSS zoom. Firefox reported no foreground document
  focus; foreground keyboard and spoken screen-reader acceptance are not claimed.

Initial browser reruns encountered Vite's stale module cache after in-place
source writes; restarting Vite resolved fixture startup. The initial Stage 4A
fixed-coordinate assertion was adapted to its actual alignment contract.
A fractional Chromium glyph overlap at 320px motivated the measured same-word
precision clearance; the final painted-clearance checks pass in both browsers.

Reproduce with Vite on port 5173, Chromium on debugging port 9230, and Firefox
on port 9234 using a fresh existing profile. Run browser drivers sequentially.
`CHANT_FIREFOX_URL=ws://127.0.0.1:9234/session` selects Firefox for the Stage 4C
driver. `CHANT_BASELINE=1` captures baseline images without Stage 4C assertions.
Generated Chromium images are in `/tmp/chant-word-composition-jjruVW`; Firefox
images are in `/tmp/chant-word-composition-BGjuTG` for this run.

Owner visual approval of the compact music, residual short gaps, outgoing style
and Proposed ADR 0011 remains required. Stage 4D, foreground assistive-technology
acceptance, more notation vocabularies and publication-quality engraving remain
deferred. No merge was performed.

## Maintenance C repair (2026-11-14 UTC)

Both browsers reproduced `podatus note0-1 at 1440` on clean `a6cdac3`.
Native hit-owner diagnostics showed the lower note's HTML
`.note-context-toolbar` above the upper note's SVG hit rectangle at the
unchanged layout-derived point. The rectangle was present underneath; neither
the CTM conversion nor compact clipping was defective. The nearby properties
panel was introduced in `e03aa12`, after this driver. Its
[accepted interaction contract](../../editor-interactions.md#consolidated-nearby-note-properties-stage-8c-owner-feedback)
protects the selected note's bounds, not every other score control.

The driver now clicks the panel's native Close button before the next
constituent and Shift-selection. It asserts dismissal, retaining the original
hit points, all seven pair kinds at 1440px/320px, whole-neume selection,
clipped cues, continuation and clearance checks. No application geometry,
events, assertions or accepted ADRs changed; no new ADR is warranted.

Final completion: this driver passed in Chromium (32.5 s) and Firefox
(38.1 s). See the [shared run and gate evidence](../runner/README.md#maintenance-c-targeted-completion-2026-11-14-utc)
for versions, revision/dirty provenance and baseline logs.

## Maintenance C owner closeout (2026-11-13)

Maintenance C is completed and owner-accepted in PR #79 at clean `eea0095`.
The [owner comprehensive verification](../runner/README.md#maintenance-c-owner-acceptance-2026-11-13)
records all 34 supported jobs passing, including this record's supported browser
pairs, with six expected unsupported pairs and passing hosted CI. Firefox
mid-score-clefs 150% CSS-zoom intermittency remains unresolved; a passing run
does not establish a fix. Existing headless and manual acceptance limits remain.

## Playwright migration (M2.10)

Status: **accepted and retired.** The owner approved this crosswalk, its
removals (W-A–W-D) and the negative-control evidence at the combined M2.10
checkpoint, and M2.10B removed the driver from the runner manifest and
deleted it, under the [M2 plan](../../plans/playwright-m2-migration.md). The
unchanged driver had failed in both browsers
([issue #123](../issue-123/README.md#word-composition)). The runner entry
`word-composition` runs `browser-check.mjs`, which calls the shared
`intra-syllable-grouping/browser-review.mjs` (deleted in M2.16);
both map below to
[`tests/e2e/word-composition.spec.ts`](../../../tests/e2e/word-composition.spec.ts),
to Vitest, or to a justified removal. The spec runs on the development
fixture in **Chromium and Firefox**, like the driver. Results, negative
controls and findings are [below](#m210b-results-negative-controls-and-findings);
the M2.10A drivers' are in the
[lyric spacing record](../lyric-spacing/README.md#m210-results-negative-controls-and-browser-findings).

**The M2.4 spec was expanded, not duplicated.** Its 14 compact-neighbour
tests (W1) and two Kyrie XI flat tests (W2) are unchanged: same titles,
assertions and helpers. M2.10 only rewrote the header comment and the import
list, and appended the groups W3–W16. W1 and W2 are the corrected
replacements for the five Issue #123 assumptions (table below). At
retirement, W2 at 1440px gained a hosted `@smoke` tag; its body is
unchanged.

Spec tests (1440 × 1100 unless stated):

- **W1** (M2.4) "<kind>: compact selection, placement and lyric-move cues
  follow the ownership contract" for the seven original kinds at 1440px and
  320px (14 tests)
- **W2** (M2.4) "Kyrie XI melisma flat › a native click selects the first
  melisma flat, then the adjacent note" (1440px and 320px)
- **W3** "Al … le lu ia ah: one hyphen after Al, leluia joined, ah keeps
  word spacing" (1440px and 320px)
- **W4** "Kyrie eleison: measured clearance, no outgoing or between-word
  marks"
- **W5** "a wide Porrectus prevents joining le/lu, giving a second
  conditional hyphen"
- **W6** "hyphens are inert decorations: aria-hidden, no pointer events, not
  focusable"
- **W7** "a word across systems has one outgoing mark on the source system,
  within the staff, and no incoming mark"
- **W8** "a long melisma across four or more systems: one source-system mark,
  no repetition on music-only systems"
- **W9** "a first source lyric near the system end reserves its outgoing mark
  within the staff on the normal canvas"
- **W10** "an oversized source lyric is isolated with its complete outgoing
  mark, reachable by local scrolling at 320px"
- **W11** "the long melisma keeps 6-unit complete-ink gaps inside a syllable,
  with the division and clef as barriers" (1440px and 320px)
- **W12** "all fourteen kinds on one syllable: native selection of every
  constituent, an unclipped fitted outline and clipped placement/move cues"
  (1440px and 320px)
- **W13** "the bundled Kyrie XI: its four eleison melismas are compacted
  without changing the document"
- **W14** "font invalidation reparents the focused note to a later system and
  back without losing focus; editor focus is never stolen"
- **W15** "a native pitch edit, Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z restore the
  exact saved document in one consistent native version"
- **W16** "placement at the division slot on the second system: hover shows
  an inert caret and ghost without reflow; the click inserts there with
  anchors unchanged"

**Composition invariants (W3–W5, W7).** `expectComposition` recomputes the
documented Stage 4C rules from rendered typography for every neighbouring
pair on a system. Occupied edges are the union of each lyric's advance and its
painted glyph bounds enclosed by the documented half-unit guard. Then:
distinct words keep at least 5 units; same-word syllables keep the 1-unit
precision clearance; a same-word gap of at most 2 units (0.1 em) is joined
with no mark, and a larger one has exactly one hyphen between the two lyrics,
clear of both glyphs; no hyphen touches any lyric. It never compares against
historical coordinates or print scans.

### `word-composition/browser-check.mjs`

| #   | Legacy scenario (lines)                                                                                                         | Coverage                                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Two transports: CDP and BiDi plumbing, key and pointer translation (1–200)                                                      | Removal W-A.                                                                                                                                                                                      |
| 2   | `CHANT_CORPUS` mode runs `corpus-browser.mjs` (202–212)                                                                         | Not a runner job (the runner strips `CHANT_*`). Left for the M2.16 audit with `corpus-browser.mjs`; not deleted here.                                                                             |
| 3   | `alleluia`: exactly one mark (231, 286–289)                                                                                     | W3 at 1440px and 320px. Stronger: the mark is between `Al` and `le`, the other three pairs are joined, and `ah` keeps the word gap.                                                               |
| 4   | `kyrie`: no outgoing marks (290)                                                                                                | W4. Stronger: every pair satisfies the composition invariants.                                                                                                                                    |
| 5   | `conditional`: wide Porrectus gives two marks (291)                                                                             | W5. Stronger: the second mark is between `le` and `lu`.                                                                                                                                           |
| 6   | `outgoing`: one outgoing mark, right ≤ 656 (292–296)                                                                            | W7. The fixed 656 is replaced by the rendered staff end of the mark's system. Stronger: the mark is on the source lyric's system and the continuation's system has none.                          |
| 7   | Every hyphen clears every lyric's painted glyphs on its system (297–302)                                                        | W3–W5 and W7 (`expectComposition`).                                                                                                                                                               |
| 8   | Lyric positions logged (304–309)                                                                                                | Removal W-B.                                                                                                                                                                                      |
| 9   | Hyphen layer: one mark, aria-hidden, pointer-events none (311–321)                                                              | W6. Stronger: not focusable, and the accessible lyric name has no mark. The driver imported the layout module here; removal W-C.                                                                  |
| 10  | Seven kinds × two compact neumes at 1440px and 320px: native selection of every constituent at a layout-clamped point (322–406) | W1 (M2.4), at the rendered hit target's centre clamped to the rendered ownership clip. Note properties are closed natively first, as in the driver.                                               |
| 11  | Shift-click selects the whole neume (407–443)                                                                                   | W1.                                                                                                                                                                                               |
| 12  | **Whole-neume outline must carry an ownership clip** (444–451)                                                                  | **Issue #123 assumption 1, corrected.** W1 asserts the documented contract: no ownership clip, outer stroke edges enclosing the ink, inside the ownership interval and clear of neighbouring ink. |
| 13  | Placement context clipped to ownership (456–463)                                                                                | W1, with the Punctum tool chosen by a native click (the driver called `click()`).                                                                                                                 |
| 14  | Lyric-move targets clipped to ownership (464–479)                                                                               | W1, with a native lyric click and a native Move syllable click (the driver dispatched `click` events).                                                                                            |
| 15  | Compact-whole-selection screenshots (452–455)                                                                                   | Removal W-B.                                                                                                                                                                                      |
| 16  | Near-edge first source: two systems, mark within the staff, canvas 720 (482–507)                                                | W9.                                                                                                                                                                                               |
| 17  | Calls `runIntraSyllableReview` (508–519)                                                                                        | The next table.                                                                                                                                                                                   |

### `intra-syllable-grouping/browser-review.mjs` (called by the driver)

| #   | Legacy scenario (lines)                                                                                                                                                                                               | Coverage                                                                                                                                                                                                                                                                                                                                                                                |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I1  | Imports `fixtures.ts`, the resolver, the native codec and the bundled Kyrie XI into the page (16–27)                                                                                                                  | Removal W-C. The spec builds the two browser specimens it needs inline and reads Kyrie XI from disk, as M2.4 did.                                                                                                                                                                                                                                                                       |
| I2  | Per specimen at 1440px and 320px: painted ink inside measured bounds, system membership, eligible gaps exactly 6, barriers ≥ 33, midpoint clips on both sides, one lyric per anchor at its anchor x (94–119, 120–129) | Browser: W11 (long melisma: every eligible gap within 0.1 of 6, barriers wider), W12 (fourteen kinds: within the 0.5-unit precision allowance; finding B4), W13 (Kyrie XI). Exact arithmetic, interval oracle, membership, clips and anchors: Vitest, `intra-syllable-spacing.test.ts` (row I12).                                                                                       |
| I3  | Kyrie XI: four `eleison` melismas, each three independent groups with gaps of exactly 6; document unchanged (130–190)                                                                                                 | W13, from rendered complete ink (within 0.1). Stronger: displaying it writes no cache. Exact layout: `intra-syllable-spacing.test.ts` ("compacts all four bundled Kyrie XI eleison melismas without changing the document").                                                                                                                                                            |
| I4  | **Accidental click at its client centre without scrolling** (`selectAccidental`, 80–93, 173)                                                                                                                          | **Issue #123 assumption 2, corrected.** W2: Playwright scrolls the target clear of the sticky tools and refuses a click anything else would intercept.                                                                                                                                                                                                                                  |
| I5  | Then the adjacent compacted note is selected; the flat is deselected (174–190)                                                                                                                                        | W2.                                                                                                                                                                                                                                                                                                                                                                                     |
| I6  | `long-boundaries`: at least four systems; marks `[{ outgoing, system 0 }]` (191–198)                                                                                                                                  | W8. Stronger: exactly the two anchored lyrics are rendered.                                                                                                                                                                                                                                                                                                                             |
| I7  | `et-lux-prefix`: gaps 6 then 33, no marks (199–203)                                                                                                                                                                   | Vitest: `et-lux.test.ts` ("owns both same-pitch puncta with one et syllable and no fabricated lyric boundary") and the specimen rows of `intra-syllable-spacing.test.ts`. The specimen has no browser-specific behaviour beyond W11's painted-gap check; removal W-D.                                                                                                                   |
| I8  | **`selectNote`: `scrollIntoView` on the SVG group, then the first owned point on a 5 × 5 grid; asserts selection and focus** (55–79)                                                                                  | **Issue #123 assumption 3, corrected.** W12 centres the note in the window **and** in the score viewport explicitly (Firefox does not scroll the viewport for an SVG group; the `revealCentered` rule), then searches the same grid and requires an owned point before clicking natively.                                                                                               |
| I9  | Fourteen kinds at 1440px and 320px: native selection and focus of every constituent (212–216)                                                                                                                         | W12.                                                                                                                                                                                                                                                                                                                                                                                    |
| I10 | **Whole-neume selection of the bistropha "is clipped"** (217–235)                                                                                                                                                     | **Issue #123 assumption 4, corrected.** W12 asserts no ownership clip, enclosure of its ink and clearance of neighbouring ink, as in W1.                                                                                                                                                                                                                                                |
| I11 | Placement context and dense lyric-move targets use ownership clips (236–259)                                                                                                                                          | W12, with native clicks (the driver called `click()` and dispatched events).                                                                                                                                                                                                                                                                                                            |
| I12 | Ownership specimen `inspect` (213–214)                                                                                                                                                                                | As I2.                                                                                                                                                                                                                                                                                                                                                                                  |
| I13 | Focused last note of system 0 moves to a later system on `loading` and back on `loadingdone`; focus kept (262–298)                                                                                                    | W14.                                                                                                                                                                                                                                                                                                                                                                                    |
| I14 | Focusing Lyric language during reflow keeps it focused (299–311)                                                                                                                                                      | W14.                                                                                                                                                                                                                                                                                                                                                                                    |
| I15 | Native ArrowUp raises the pitch; **cache version equals 9**; native Ctrl+Z and Ctrl+Shift+Z restore exactly (312–335)                                                                                                 | W15. **Issue #123 assumption 5, corrected:** the version is not named; the cache keeps the one version the app first wrote through edit, Undo and Redo, and the documents are exact. Exact current-version encoding and decoding of every specimen: `intra-syllable-spacing.test.ts` ("keeps the $id browser specimen valid and exactly readable as the current native version (v10)"). |
| I16 | Placement at the n30 division slot on system 1: painted caret at the resolver's caret, ghost ink, aria-hidden and pointer-inert; hover does not reflow (336–364)                                                      | W16. The slot point comes from the rendered ink of n29 and the division; removal W-C for the resolver comparison.                                                                                                                                                                                                                                                                       |
| I17 | Click inserts at the resolver's index, **cache version 9**, anchors unchanged, new ID, surface focused; Escape; Ctrl+Z/Ctrl+Shift+Z exact; the cache decodes exactly (365–392)                                        | W16: inserted immediately before n30, anchors unchanged, surface focused, exact Undo/Redo, one consistent version (assumption 5 as I15). Decoding: `native-document` and the specimen test in I15.                                                                                                                                                                                      |
| I18 | Screenshots and `intra-syllable-results.json` (204–211, 232–235, 394–410)                                                                                                                                             | Removal W-B.                                                                                                                                                                                                                                                                                                                                                                            |

### Issue #123 assumptions

| #   | Outdated assumption                                 | Legacy location               | Corrected contract and protection                                                                                                                                                                   |
| --- | --------------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The whole-neume outline requires an ownership clip  | `browser-check.mjs` 448       | Fitted inside the interval, never clipped (layout guide, Stage 4C). W1 × 14 and W12 × 2. Negative control NC6.                                                                                      |
| 2   | The accidental click at unscrolled coordinates      | `browser-review.mjs` 80–93    | A click selects an accidental (Stage 8D). W2 uses actionability-checked locator clicks. Negative controls NC7a and NC7b.                                                                            |
| 3   | Firefox `scrollIntoView` on an SVG group reveals it | `browser-review.mjs` 55–79    | Every constituent has a reachable owned point (Stage 4C ownership). W12 centres the viewport explicitly and requires an owned point. Negative control NC8.                                          |
| 4   | The bistropha outline "is clipped"                  | `browser-review.mjs` 223–230  | As 1. W12. Negative control NC6.                                                                                                                                                                    |
| 5   | Native cache version is 9                           | `browser-review.mjs` 317, 367 | The app writes its current native format consistently; exact v10 round trips are Vitest. W15 and W16 assert consistency and exact documents. Negative control NC9 is inconclusive; see the results. |

### Removals (accepted)

- **W-A. Transport plumbing.** The CDP and BiDi clients, key and pointer
  translation and session handling. Playwright owns browsers and input.
- **W-B. Screenshots, logged positions and the results JSON.** Review
  aids written to temporary storage. The selected PNGs committed under
  `review/` stay as historical evidence and are not test baselines.
- **W-C. Importing app modules into the page** (`layoutChant`, the
  measurer, `resolveGraphicalNeumePlacement`, `decodeDocument`, `fixtures.ts`).
  The driver compared the page with the app's own code. The spec derives
  expectations from rendered geometry and the saved document instead; the
  pure functions keep their Vitest coverage.
- **W-D. The four remaining spacing specimens in the browser** (`et-lux`
  ×2, Kyrie XI Christe, last Kyrie and nine-note eleison). Their layout
  arithmetic, ink bounds and current-version round trip are Vitest
  (`intra-syllable-spacing.test.ts`, `et-lux.test.ts`). The browser-specific
  risk (real painted ink against measured bounds, hit ownership) is covered
  by W11–W13 on the long, fourteen-kind and bundled Kyrie XI specimens, which
  include every kind, modifier overhangs, an earlier-written flat, a division
  and a clef.

**Shared files.** `browser-review.mjs` had one caller, this driver. Retiring
the driver leaves it without a runner path, but M2.10B does not delete it:
it is a historical Stage 9C record linked from
[checkpoint 9C-2](../intra-syllable-grouping/checkpoint-9c-2.md), and
M2.16 owns the non-routine script audit. `intra-syllable-grouping/fixtures.ts`
is **not** driver-only: `intra-syllable-spacing.test.ts` imports it, so it
must stay. `corpus-browser.mjs` and the corpus `.ts` tools are also M2.16
(`word-corpus.test.ts` and `et-lux.test.ts` import the corpus modules).

### M2.10B results, negative controls and findings

**Established before the A/B split** (one working tree on `master`
`956aae7`, 2026-11-30, with no production change):

- **Unchanged legacy driver.** `word-composition` failed in Chromium and
  Firefox at `browser-check.mjs:448`, "punctum selected whole-neume cue must
  be clipped" (issue #123, assumption 1).
- **Issue #123 diagnostic run, kept separate.** With all five assumptions
  corrected temporarily (outline required unclipped; the accidental scrolled
  to the middle of the window; `selectNote` centring the page and the score
  viewport; the bistropha outline required unclipped; version 10), the
  legacy driver passed in Chromium (68.3s) and Firefox (75.8s). A first
  attempt that centred only the score viewport still failed in Firefox with
  "No painted pointer region for b25dac1c…": Firefox's `scrollIntoView` on
  the SVG group also misplaces the page's own vertical scroll. Both scripts
  were restored with `git checkout`; nothing diagnostic is committed.
- **New spec.** `word-composition.spec.ts` passed 33 tests per browser (16
  unchanged M2.4 tests and 17 new), in Chromium and Firefox.
- **Repeat runs.** `--repeat-each=10` together with the M2.10A specs: 1,200
  passed, 0 failed, 0 flaky.
- **Negative controls.** Each was a temporary change, run in both browsers,
  then restored with `git checkout`; `src/` was verified clean afterwards.

| #    | Deliberate regression                                                                                                                    | Detected by                                                                                                                                                                                                                                         |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NC2  | Painted clearance: advance-only measurement and no same-word precision clearance (shared with M2.10A)                                    | W3 fails at both widths in both browsers ("s1/s2 occupied gap −1.12").                                                                                                                                                                              |
| NC5  | Focus through reflow: no restoration of the focused ID (shared with M2.10A)                                                              | W14 fails in both browsers.                                                                                                                                                                                                                         |
| NC6  | Issue #123 assumptions 1 and 4: the whole-neume outline clipped to ownership again (`NeumeControl.tsx`)                                  | W1 (14) and W12 (2) fail in both browsers, 32 of 32: "outline is not clipped".                                                                                                                                                                      |
| NC7a | Issue #123 assumption 2, product: clicking an accidental does not select it                                                              | W2 fails in both browsers (4 of 4).                                                                                                                                                                                                                 |
| NC7b | Issue #123 assumption 2, spec: W2 replaced by the legacy click at the accidental's client centre with the score scrolled under the tools | W2 fails in both browsers (4 of 4): the press lands on the sticky tools.                                                                                                                                                                            |
| NC8  | Issue #123 assumption 3, spec: `selectOwnedNote` without its reveal, the page scrolled to the end                                        | W14 and W15 fail in both browsers (4 of 4) with "n25-note has a painted pointer region": the owned-point precondition fails loudly instead of clicking elsewhere. On the short fourteen-kind score it passed, because the notes were still visible. |
| NC9  | Issue #123 assumption 5: `currentSchemaVersion` raised from 10 to 11                                                                     | **Inconclusive; not a successful control.** See below.                                                                                                                                                                                              |
| NC10 | Compact pointer ownership: note hit targets no longer clipped to ownership (`NeumeControl.tsx`)                                          | W1 fails for the Torculus and Porrectus pairs, where padded targets overlap a neighbour's constituent: 7 of 32 runs (Firefox Torculus at 320px still hit its own note).                                                                             |

**NC9 is inconclusive.** Raising only the constant does not produce a
coherent newer format: the app then writes no cache at all, so W15 and W16
fail on "nothing saved" rather than on any version check, and the run cannot
show whether a test hard-codes a version. What it does show: the Vitest test
that owns the version contract fails as intended. That test is
`intra-syllable-spacing.test.ts` › "keeps the $id browser specimen valid and
exactly readable as the current native version (v10)", which encodes the
same long-melisma and fourteen-kind specimens the legacy review used and
asserts version 10 and exact decoding. `liquescence.test.ts` › "hydrates the
v9 cache without writing, then continues at Ad te and saves v10" protects the
browser-storage save path writing the current version.

No Playwright version assertion is needed for this migration. The legacy
check (`edited.version === 9`) asserted a serialization constant, which is a
pure encoder contract owned by Vitest; it broke only because the constant
moved. The browser behaviour the review exercised is that native edits,
Undo and Redo write the exact document, which W15 and W16 assert, together
with one consistent version through each sequence. No M2.10 test names a
native version (checked by search). Preview-cache version handling and
rejection stay with `local-persistence.spec.ts` (M2.2) and the cross-build
analysis in M2.13.

**Findings.** No product defect was found; nothing was filed.

- **Compound ink.** Rendered `getBBox` ink of the compound flexus shapes
  differs from the layout bounds by up to about 0.33 units in both browsers,
  so W12 allows the documented half-unit precision; punctum gaps (W11, W13)
  match 6 within 0.1. Exact arithmetic is Vitest.
- **Firefox reveal.** Firefox's `scrollIntoView` on an SVG group misplaces
  both the page and the score viewport. W12–W16 centre explicitly and require
  an owned point before every native click.
- **Firefox focus.** Native focus assertions (W12, W14) pass in Playwright
  Firefox; the WebDriver BiDi `hasFocus()` limitation does not apply.
- **Hosted smoke.** W2 at 1440px passed 20 of 20 runs per browser before the
  split (median 1.9s in Chromium, 3.4s in Firefox; maximum 2.1s and 3.8s).

**Verified on the rebased M2.10B branch after retirement** (`8d12c28`, on
`master` `39974b1`; the following commit records only these results; Node
24.12.0, Playwright 1.65.1 with `chromium-1255` and `firefox-1572`). The
results above were established before the A/B split on `956aae7`; the two
M2.10B commits were rebased onto the M2.10A merge unchanged (`git
range-diff` reports both patches identical), so the negative controls and
the W2 stability runs were not repeated. Same production code:

- `npm run format:check`, `lint`, `test` (118 files, 2,703 tests), `build`,
  `git diff --check` and `test:verify-runner` (28 tests) passed. The full
  preset selects 23 runnable and 1 unsupported pair (`clefs` in Firefox)
  from 12 drivers.
- The legacy smoke preset with `--browser both` ran `audio-playback` alone
  and passed in Chromium (8.7s) and Firefox (10.7s).
- `word-composition.spec.ts` with `--repeat-each=10` in both projects: 660
  passed, 0 failed, 0 flaky.
- The full `npm run test:e2e`: 641 passed, 2 skipped (the existing Firefox
  IME skips) and **1 failed**: Firefox `pointer-activation.spec.ts` › "a
  fast double-click never moves the score inside its second press", the
  open intermittent
  [#127](https://github.com/OceanOSdev/gregorian-chant-editor/issues/127)
  under parallel load. That spec is unchanged here and is not in the smoke
  selection; run alone in Firefox with `--repeat-each=10` it passed 10 of 10. It was not skipped, retried or weakened.
- The hosted smoke selection lists 10 tests per project (the 1440px W2 is
  the only addition) and `npm run test:e2e:smoke` passed 20 of 20.

## Retired real-font corpus sweep (M2.16)

On 2026-12-05 the [M2.16 audit](../../plans/playwright-m2-diagnostic-audit.md) deleted `corpus-browser.mjs` and
`../intra-syllable-grouping/browser-review.mjs`. Neither could run without
the retired driver's CDP/BiDi harness. The corpus records and their results
stay unchanged.

**Intentional coverage reduction.** `corpus-browser.mjs` mounted every corpus
document (8 entries × 5 arrangements, plus auditione and et/lux) in a real
browser with real fonts, optionally with an alternate sans-serif font. It
checked painted lyric and hyphen overlap, painted joins narrower than a word
space, inert hyphens and lyric ARIA. That complete real-font sweep is
retired. The maintained replacement is:

- synthetic-metric coverage of the whole corpus at three glyph advances in
  `word-corpus.test.ts` (`inspectCorpusCase`), plus
  `rendered-continuations.test.ts` for the rendered-continuation assertion;
- representative real-font checks in Chromium and Firefox at 1440 px and
  320 px in [`word-composition.spec.ts`](../../../tests/e2e/word-composition.spec.ts)
  W3–W9 (Alleluia, Kyrie, conditional Porrectus, outgoing mark, near-edge
  source and the inert, aria-hidden hyphen layer), with W10–W16 for the
  `browser-review.mjs` scenarios (crosswalk above).

`corpus.ts`, `et-lux.ts`, `auditione.ts`, `inspect-corpus.ts`,
`assert-rendered-corpus.ts` and `../intra-syllable-grouping/fixtures.ts`
stay: Vitest imports them. A future spacing change that needs the full corpus
under real fonts should add a focused, maintained Playwright test.
