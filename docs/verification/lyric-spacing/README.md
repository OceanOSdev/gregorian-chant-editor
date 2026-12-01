# Stage 4B implementation verification

> **Drivers retired in Playwright M2.10A.** `browser-check.mjs` and
> `selection-cue-firefox.mjs` were deleted after the owner accepted their
> [crosswalks](#playwright-migration-m210). Driver commands and results below
> are historical; recover the scripts with
> `git show 956aae7:docs/verification/lyric-spacing/browser-check.mjs` and
> `git show 956aae7:docs/verification/lyric-spacing/selection-cue-firefox.mjs`.

Stage 4B is implemented for owner review under Proposed ADR 0010. ADR 0005
remains Accepted. This record reports checks of this implementation, not final
Stage 4D cross-browser or editorial acceptance.

Run Vite and Chromium with debugging port 9230, then:

```bash
node docs/verification/lyric-spacing/browser-check.mjs
node docs/verification/vowel-alignment/browser-check.mjs
```

The standalone driver mounts the actual StrictMode editor using the existing
development fixture. It uses native DevTools mouse, key and wheel input; SVG
measurements and pure resolver expectations supplement those actual interactions.
`CHANT_BASELINE=1` captures the initial comparison and exits; run it against the
pre-4B checkout to reproduce the before image. Screenshots are generated in a
printed system temporary directory and are deliberately not committed.

## Observed results

Chromium headless at 1440px and 320px passed:

- Measured same-system clearance and multi-system wrapping for Kyrie eleison,
  adjacent words and long syllables; all seven supported neume silhouettes.
- Native text replacement, reflow, undo/redo; native word-boundary changes and
  undo/redo; selection independent of Tab browsing.
- Actual pointer ghost and insertion at the displayed global boundary on a
  later system, atomic undo/redo, surface focus and selected-note focus/reveal.
- Provisional font-measurement invalidation and recovery retain the focused
  syllable when it moves between system groups. Loading events are dispatched
  explicitly for this test; the separate font test loads a real local DejaVu Sans
  face and applies it to both visible and measurement SVG text.
- Left, right and two-sided oversized overhangs use a derived canvas, preserve
  font size, isolate the oversized item and retain normal wrapping afterward.
  Native arrow-key scrolling and horizontal wheel scrolling reach the content;
  the 320px page has no horizontal overflow. Scrolled pointer placement and
  focus/reveal remain usable on the next system, including negative origins.
- Existing Stage 4A browser regressions: language, native manual grapheme ranges,
  reset, undo/redo, dirty-draft preservation, text-change reset, combining marks,
  focus versus selection and responsive multi-system layout.

The before capture shows collisions around `son`, `longissimum`, `verbum` and
`misericordiam`. After spacing, the first long word has clearance, subsequent
words wrap to system two, and later music wraps normally. No conditional or
system-break hyphens are generated, so separated same-word syllables remain a
Stage 4C limitation. The 5-unit word minimum is deterministic across fonts;
platform typography still changes the measured advances.

Firefox, spoken screen-reader output and final auditione editorial appearance
were not verified. Local automated/browser runs used Node 24.12.0; `.nvmrc`
requests 24.18.0, which is not installed in this environment. Hosted CI is a
separate verification and must not be inferred from these local results.

## Same-word overhang regression

Manual review reported `Al / lealsdkfjaasdfhasdf / lu / ia / bla`. Chromium
reproduced a roughly 0.57-unit painted overlap between the final `f` and `lu`,
even though their typographic advances did not overlap. The placement and wrap
walk used advance-only extents: a font-metric omission, not a missing
same-word branch in the wrap algorithm. The adapter now measures glyph bounds;
layout uses their union with advances for clearance, fit and canvas overflow,
while retaining the advance-based vowel anchor. A half-unit measurement guard
covers responsive SVG hinting differences without introducing a word gap.

The native browser regression observes about 0.77 units of painted clearance
at that boundary after the fix. The original pattern fits on one system;
repeating the long syllable three times requires normal wrapping, and eight
times triggers isolated scrollable overflow. Native replacement and undo/redo
preserve IDs and derived geometry. Checks also inspect painted bounds at 320px
and throughout the existing alternate-font and pointer suite. Three new pure
regression tests were run against the old implementation and all failed, then
passed with the fix. Invalid ink measurements retain the deterministic fallback.

Before/after screenshots and the wrapped/narrow variants are generated in
system temporary storage, with paths recorded in PR #44 review evidence.
No hyphens or new same-word joining policy are introduced.

## Selected-syllable cue regression

The latest PR review identified an outward dashed selection outline crossing
`lu`, despite clear underlying glyphs. This was reproduced in Firefox using
native BiDi pointer selection with the pointer then moved away from the SVG.
The replacement is a pale purple background painted behind the selected text,
without a stroke or CSS outline and inset inside its measured horizontal extent.
Selection never changes musical/lyric positions, reserves extra spacing or
introduces hyphens. The original neume outline and separate blue lyric focus
marker remain.

`selection-cue-firefox.mjs` and the expanded Chromium driver check selected and
unselected versions of the reported long-syllable pattern at 1440px, 320px and
150% CSS zoom (480px viewport). They assert SVG glyph/background bounds, no
outward outline/stroke, background paint order and pointer inertness, exact
position stability, and cue removal when selecting a note. Screenshots include
both states with the pointer away from the score. Firefox's screen rectangles
include device-pixel rounding/padding; collision assertions use SVG glyph bounds.
The observed SVG ink gap remained nonnegative, so no separate text-spacing or
same-word legibility policy was introduced.

Firefox headless reported `document.hasFocus() === false`, although native pointer
actions correctly updated selection. This run verifies the captured rendering
and pointer selection, not foreground Firefox keyboard focus or final Stage 4D
acceptance. The earlier blanket Firefox-unverified statement describes the
initial spacing implementation; this targeted later Firefox rendering check is
now verified. Spoken screen-reader behavior remains unverified.

## Maintenance C repair (2026-11-14 UTC)

On clean `a6cdac3`, Chromium reproduced the `getComputedStyle(r)` TypeError:
`r` was null because the 150% CSS zoom lyric click had not selected the
syllable. Firefox independently passed the desktop and 320px cue assertions,
then reported `selected: 'false'` with no highlight at 150% CSS zoom.
The DOM still has the background as the first child of the lyric group,
behind text, with no stroke/outline and pointer-events none; selected SVG
clearance and positions were valid in the preceding cases.

Both drivers left note properties open after the note-selection/cue-removal
check. The panel followed later scroll/viewport changes into the next target;
Firefox native hit diagnostics identified its Mora scope label over the
zoomed lyric. This is the later nearby-properties UI (`e03aa12`), not a
change to the lyric cue hierarchy or spacing contract. The drivers now
natively close properties immediately after verifying cue removal and
position stability, while the note/panel are onscreen and before resetting
scroll or changing zoom. They assert dismissal. Scrolling the fixed panel
itself is inappropriate: offscreen-note panels are intentionally hidden.

Once Chromium reached the rest of its suite, the same panel also intercepted
Undo after Escape returned from placement to the inserted note in the
oversized fixture. Native dismissal there restores the existing exact
insertion/undo/redo assertions. All original text/history, wrapping, font,
overflow, later-system placement, focus/reveal and visual cue assertions remain.
No application behavior, layout policy or accepted ADR changed.

Final completion: Chromium spacing passed (18.6 s), Firefox cue passed (7.0 s).
Desktop, 320px and 150% CSS zoom assertions remain. See the
[shared run and gate evidence](../runner/README.md#maintenance-c-targeted-completion-2026-11-14-utc)
for versions, revision/dirty provenance and baseline logs.
Headless pointer/rendering results do not verify foreground focus or spoken
assistive technology.

## Maintenance C owner closeout (2026-11-13)

Maintenance C is completed and owner-accepted in PR #79 at clean `eea0095`.
The [owner comprehensive verification](../runner/README.md#maintenance-c-owner-acceptance-2026-11-13)
records all 34 supported jobs passing, including this record's supported browser
pairs, with six expected unsupported pairs and passing hosted CI. Firefox
mid-score-clefs 150% CSS-zoom intermittency remains unresolved; a passing run
does not establish a fix. Existing headless and manual acceptance limits remain.

## Issue #112: note-properties dismissal at 150% CSS zoom (2026-11-22)

From `7062268` through `d1439ed`, `browser-check.mjs` failed in
`closeNoteProperties()` in its third selected-cue pass (480px at 150% CSS
zoom). `selection-cue-firefox.mjs` failed at the same step with `move target
out of bounds`. The Close button's centre was below the 1100px viewport.
`elementFromPoint()` returned `null`, and every dispatched event reached
`<html>`. Keyboard activation of Close worked at the same zoom.

The cause was an application defect, not a stale driver. The note panel's
client-pixel placement was written to its inline CSS pixels, and root
`zoom` scaled it a second time. `7062268` moved the panel below the note,
which exposed the defect. Before that commit, the panel sat above the note
and stayed onscreen by chance.

The fix converts the panel's placement inputs into its own CSS pixels; see
the [CSS zoom toolbar record](../css-zoom-toolbars/README.md). Neither driver
in this directory changed. Both pass again at 1440px, 320px and 150% CSS
zoom.

## Playwright migration (M2.10)

Status: **accepted and retired.** The owner approved both crosswalks and
their removals (L1–L3, C-A–C-C) on 2026-11-30, with S9 required to exercise
a genuinely different loaded face; both drivers were removed from the runner
manifest and deleted. This record holds two
crosswalks, one per runner entry: `lyric-spacing` (`browser-check.mjs`,
Chromium only) and `lyric-spacing-selection-cue` (`selection-cue-firefox.mjs`,
Firefox only). Both map to
[`tests/e2e/lyric-spacing.spec.ts`](../../../tests/e2e/lyric-spacing.spec.ts),
which runs on the development fixture in **Chromium and Firefox**, to Vitest,
or to a justified removal. It reuses `dev-fixture.ts`, `lyrics.ts`,
`palette.ts` (`clickNote`, `noteProperties`, `primary`, `staffPoint`,
`savedDocument`), `preview-document.ts` and `score.ts`, and adds three helpers
to `lyrics.ts`, for later lyric and word-composition specs: `lyricSystems`
(per-system advances and painted glyph bounds), `lyricGaps` and
`expectLyricsClear`. Shared results, negative controls and findings for all
four M2.10 drivers are [below](#m210-results-negative-controls-and-browser-findings).

**Advances versus painted glyphs.** The layout guide distinguishes the two:
vowel alignment uses typographic advances only, while clearance, fit and
canvas expansion use the union of advances and guarded painted glyph bounds.
`lyricSystems` reports both for every lyric (`getComputedTextLength` around
the text-anchor-middle x, and `getBBox`). Clearance assertions check both;
the advance-based anchor is measured in `vowel-alignment.spec.ts`. The
driver's same-word overhang regression is kept: in Chromium the long
syllable's final glyph paints about 0.33 units past its advance, and the
painted gap to `lu` is about 2.0 units in both browsers.

**Input methods.** The driver used CDP mouse, key and wheel events, `focus()`
and `insertText`, and imported layout modules into the page to predict the
insertion index. The spec uses native clicks, keys (Enter, Ctrl/Cmd+A,
typed text), native Tab, the browser's own select keys, native mouse moves,
presses and wheel. The expected insertion index comes from the displayed
caret and the rendered neumes, not from the app's own resolver. Font
`loading`/`loadingdone` events and the alternate `@font-face` are controlled
setup through `page.evaluate`, as in the driver; so is CSS `zoom`.

### `lyric-spacing` crosswalk

Spec tests (1440 × 1100 unless stated):

- **S1** "Kyrie eleison and long words wrap with advance and painted
  clearance; separate words keep the quarter-em gap" (1440px and 320px)
- **S2** "a same-word glyph overhang is cleared by painted bounds without a
  word space" (1440px and 320px)
- **S3** "all seven original neume silhouettes keep their lyrics clear"
- **S4** "growing a same-word syllable wraps it, then isolates an unbreakable
  one on a wider canvas; Undo/Redo restore exact geometry"
- **S5** "replacing text reflows, and Undo/Redo restore exact geometry"
- **S6** "a native word-boundary change reflows an interior boundary, and
  Undo/Redo restore it"
- **S7** "Tab browsing keeps the clicked selection while focus moves"
- **S8** "font invalidation moves the focused lyric to another system and
  back, keeping its focus and the selection"
- **S9** "a real alternate local font changes the measurements; clearance
  holds, and removing it restores the original layout"
- **S10** "the ghost and insertion use the displayed boundary on the second
  system"
- **S11** "overhanging left/right/both: a padded scrollable canvas, local
  keyboard and wheel scrolling at 320px, and later-system placement at
  1440px" (three tests)
- **S12** "an ordinary score at 320px keeps the responsive 720 canvas
  without page overflow"
- **Q1–Q3** the selected-syllable cue tests listed in the
  [selection-cue crosswalk](#lyric-spacing-selection-cue-crosswalk), which
  also cover this driver's cue loop (rows 4–6).

| #   | Legacy scenario (lines)                                                                                                                                       | Coverage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `CHANT_BASELINE` before/after capture (163–174)                                                                                                               | Removal L1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2   | Same-word overhang `Al / lealsdkfjaasdfhasdf / lu / ia / bla`: painted gaps ≥ −0.05 at 1440px and 320px (190–225)                                             | S2 at both widths. Stronger: `lu` is on the same system, the gap is below a word space (no word gap was added), and no hyphen is generated (the gap is joined under Stage 4C).                                                                                                                                                                                                                                                                                                                |
| 3   | Screenshots throughout                                                                                                                                        | Removal L1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 4   | Selected cue at 1440px, 320px and 480px at 150% CSS zoom: pressed, no outline or stroke, pointer-inert, aria-hidden, behind the text, clear of `lu` (226–250) | Q1–Q3 (see the selection-cue crosswalk). Stronger: clear of every lyric on the row, in both browsers.                                                                                                                                                                                                                                                                                                                                                                                         |
| 5   | Selection moves nothing; painted clearance holds (251–252)                                                                                                    | Q1–Q3: exact lyric positions and the per-system geometry.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 6   | Selecting note 0 removes the cue, positions unchanged; native Close dismisses properties (253–262)                                                            | Q1–Q3, with Close checked as on screen and the hit target at its centre (issue #112).                                                                                                                                                                                                                                                                                                                                                                                                         |
| 7   | Replace `s1` with `…`×3 + `mm`: wraps to system 1, canvas 720, ink clear; Undo/Redo exact (266–287)                                                           | S4, native Enter, Ctrl/Cmd+A and typing. The driver hard-coded system index 1 and relied on the `mm` suffix for its font; S4 states the precondition instead (the text is narrower than a system) and asserts that it wraps after `Al`.                                                                                                                                                                                                                                                       |
| 8   | Replace with `…`×8: its system has one note, `lu` starts the next system, canvas > 720 (288–297)                                                              | S4. Stronger: the precondition (wider than 720 units) is measured, and the isolated system holds exactly that note.                                                                                                                                                                                                                                                                                                                                                                           |
| 9   | Kyrie fixture: clearance by advance and ink, canvas 720 (298–304)                                                                                             | S1 and S12. Stronger: distinct words keep the 5-unit minimum by advance and by ink; lyrics occupy more than one system.                                                                                                                                                                                                                                                                                                                                                                       |
| 10  | Click `s0`, Tab to `s1`, `s0` stays selected (305–315)                                                                                                        | S7, native click and Tab.                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 11  | Replace `s7` with 55 `a`s: geometry changes, clearance, Undo/Redo exact (316–327)                                                                             | S5.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 12  | Word boundary on `s8` changed to Continues word; Undo/Redo exact (328–340)                                                                                    | S6. The select exists while a lyric input is open; S6 opens it with Enter on the selected syllable, changes it with End and commits with Enter (in draft state the boundary belongs to the draft, `lyric-entry.ts`). Stronger: `s8` is shown to be an interior boundary on its system.                                                                                                                                                                                                        |
| 13  | Pointer ghost and insertion on system 2; index equals the pure resolver's; surface focus; Escape focuses the note inside the viewport; Undo/Redo (341–411)    | S10. The expected index comes from the displayed caret and the rendered neumes (removal L2). Stronger: the saved neume order matches.                                                                                                                                                                                                                                                                                                                                                         |
| 14  | Focused `s10` moves between systems on `loading` and back on `loadingdone`, keeping focus (412–437)                                                           | S8, focus by native Tab. Stronger: the selection (`s0`) is unchanged and clearance holds after recovery.                                                                                                                                                                                                                                                                                                                                                                                      |
| 15  | All seven kinds: clearance (438–470)                                                                                                                          | S3. Stronger: each kind is shown to be rendered.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 16  | Local DejaVu Sans applied to all SVG text, then removed; clearance (471–481)                                                                                  | S9. A candidate face (DejaVu Sans, Liberation Sans, Noto Sans, Arial, Helvetica, in that order) counts only if its `FontFace` loads and its advance for sample text differs from the lyric font's by at least 5%; otherwise S9 skips with that reason (removal L3). S9 also asserts that the visible lyrics use the face, that the layout changes, that clearance holds and that removal restores the exact layout. The accepted face and its measurements are recorded as a test annotation. |
| 17  | Left, right and both overhangs at 320px: canvas > 720, 12-unit padding, CSS ≈ layout width, page contained, local scroll, one note (482–513)                  | S11. Stronger: a negative origin is asserted for left and both.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 18  | Arrow-key scroll; Ctrl+End; wheel to the right edge (514–540)                                                                                                 | S11: native Tab to the named "Scrollable score" region, ArrowRight, then native wheel turns until the right edge. The driver's Ctrl+End had no assertion and is not repeated. The wheel hover point is asserted to hit the score (the sticky tools covered the driver's fixed offset in Firefox; finding B2).                                                                                                                                                                                 |
| 19  | Scroll to x = 300 and place on system 2 with a negative origin; Escape; Undo/Redo (541–548)                                                                   | S11 at 1440px: inserted on the hovered system, Escape focuses it, Undo restores the order. The index oracle is S10's.                                                                                                                                                                                                                                                                                                                                                                         |
| 20  | Ordinary 320px: no overflow, canvas 720, clearance (549–559)                                                                                                  | S12. Stronger: no scrollable region is exposed.                                                                                                                                                                                                                                                                                                                                                                                                                                               |

### `lyric-spacing-selection-cue` crosswalk

The Firefox driver checks the reported pattern on 8 punctums. The spec's
cue tests use the same syllables on 22 punctums (the Chromium driver's
fixture), in both browsers:

- **Q1–Q3** "desktop 1440 / narrow 320 / 150% CSS zoom: a native click shows
  a contained background behind the text, focus is a separate cue, and
  selecting a note removes it"

| #   | Legacy scenario (lines)                                                                                    | Coverage                                                                                                                                                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| C1  | Viewport and CSS zoom (1440/1, 320/1, 480/1.5) (123–136)                                                   | Q1–Q3. CSS zoom on the root element is fixture setup, as in issue #112.                                                                                                                                                                                                                                            |
| C2  | Native pointer selection of `s1`, then the pointer moved away (137–138)                                    | Q1–Q3: native click through Playwright's actionability check, then the mouse moved to (1, 1).                                                                                                                                                                                                                      |
| C3  | `aria-pressed` and unchanged lyric x/y (143–144)                                                           | Q1–Q3. Stronger: the per-system geometry is unchanged too.                                                                                                                                                                                                                                                         |
| C4  | Outline none, highlight present, stroke none, pointer-events none, background first in its group (145–153) | Q1–Q3, plus `aria-hidden`.                                                                                                                                                                                                                                                                                         |
| C5  | SVG highlight gap and SVG ink gap to `lu` ≥ −0.05 (148–149)                                                | Q1–Q3: the background clears every other lyric's painted glyphs on its row, and `expectLyricsClear` checks every advance and ink gap.                                                                                                                                                                              |
| C6  | Client-rectangle gaps and `document.hasFocus()` logged, not asserted (139–142)                             | Removal C-A (client rectangles) and C-B (`hasFocus`).                                                                                                                                                                                                                                                              |
| C7  | Selecting note 0 removes every cue; lyric x/y unchanged (168–178)                                          | Q1–Q3.                                                                                                                                                                                                                                                                                                             |
| C8  | Native Close of note properties, dismissal asserted, before scrolling or zooming again (179, 96–113)       | Q1–Q3. Stronger: Close is asserted on screen and the hit target at its centre (issue #112's failure mode); focus returns to the note. The panel's own geometry under CSS zoom stays with `css-zoom-toolbars.spec.ts` (M2.5), which asserts it below the sticky tools, inside the viewport and clear of its target. |
| C9  | Screenshots (154–167, 180–196)                                                                             | Removal C-C.                                                                                                                                                                                                                                                                                                       |
| C10 | `CHANT_BASELINE` mode skips the cue assertions (145)                                                       | Removal C-C.                                                                                                                                                                                                                                                                                                       |

New in both browsers (the drivers had neither): keyboard focus versus
selection feedback under each zoom. After the click, native Tab moves focus
to `lu`; the separate blue focus cue is shown on `lu` and not on the
selected syllable, and the selection background stays only on the selected
syllable. The detailed colours and caption are C15 in
`continuous-lyrics.spec.ts` (M2.9).

### Removals (accepted)

- **L1. Screenshots and `CHANT_BASELINE`.** Human-review aids and a
  before-implementation capture mode for PR #44, written to a temporary
  directory. The geometry assertions replace them.
- **L2. Importing the layout and resolver modules into the page.** The
  driver compared the insertion with
  `resolveGraphicalNeumePlacement(layoutChant(…))`, the app's own code. S10
  instead derives the boundary from the displayed caret and the rendered
  neumes, which tests what the user sees. The resolver is covered purely by
  `lyric-spacing.test.ts` ("resolves repeated pointer commits with the
  measured snapshot on the latest semantic document").
- **L3. A hard dependency on DejaVu Sans.** The driver failed without
  DejaVu Sans. S9 accepts the first candidate that genuinely changes the
  font metrics (a loaded `FontFace` with at least a 5% different advance), so
  a name that silently resolves to the original fallback is rejected, and it
  skips with a stated reason only if no such face is installed. Locally the
  lyric fallback is Liberation Serif; with only Liberation Serif offered, S9
  skips in both browsers (its advance is within 0.7%). The fallback-metric
  arithmetic is pure: `lyric-spacing.test.ts` ("uses deterministic
  music-only placement for missing/partial/invalid/zero metrics", "falls
  back for a partial snapshot then deterministically reflows when
  complete").
- **C-A. Client-rectangle gaps.** The Firefox driver logged them but
  asserted SVG glyph bounds, because Firefox's screen rectangles include
  device-pixel rounding. The spec asserts SVG geometry too.
- **C-B. `document.hasFocus()`.** Logged only. It reflected the WebDriver
  BiDi headless session, not the product. Playwright Firefox delivers native
  focus (M2.9), so the spec asserts real keyboard focus instead.
- **C-C. Screenshots and `CHANT_BASELINE`.** As L1.

Vitest seams, unchanged: `lyric-spacing.test.ts` (music-only geometry per
kind, word versus continuation clearance, exact fit, left bearings, fallback,
painted overhang and its wrap, isolated overflow, history, repeated commits),
`lyric-focus-cue.test.ts` and `position-note-toolbar.test.ts` (issue #112:
"keeps the issue #112 panel below the sticky toolbar and on screen",
"returns CSS pixels that render at the client placement, scaled once").

### M2.10 results, negative controls and browser findings

Shared by this record and the
[vowel alignment record](../vowel-alignment/README.md#playwright-migration-m210)
(M2.10A). The word-composition driver (M2.10B) keeps its own evidence in the
[word composition record](../word-composition/README.md).

**Established before the A/B split** (one working tree on `master`
`956aae7`, 2026-11-30, with no production change):

- **Same-revision comparison.** The unchanged legacy drivers passed through
  the runner: `vowel-alignment` in Chromium (10.5s), `lyric-spacing` in
  Chromium (18.6s) and `lyric-spacing-selection-cue` in Firefox (6.7s). The
  runner reports each as unsupported in the other browser. The new specs
  passed in Chromium and Firefox: `vowel-alignment.spec.ts` 8 tests and
  `lyric-spacing.spec.ts` 19 tests per browser.
- **Repeat runs.** `--repeat-each=10` for these specs together with the
  M2.10B word-composition spec, in both projects: 1,200 passed, 0 failed,
  0 flaky (8.2 minutes). No retries are configured.
- **Negative controls.** Each was a temporary change, run against the named
  tests in both browsers and then restored with `git checkout`; `src/` was
  verified clean afterwards.

| #   | Deliberate regression                                                                                                     | Detected by                                                                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NC1 | Vowel anchor: Latin automatic alignment returns the whole syllable (`lyric-alignment.ts`)                                 | V1, V2, V3, V4 and V6 fail in both browsers (10 of 16), e.g. "s0: segment [1, +1) centre 157.2 at anchor 150". V5, V7 (Greek) and V8 do not depend on the Latin rule.                                           |
| NC2 | Painted clearance: advance-only measurement (no `inkBounds`) and no same-word precision clearance (the PR #44 regression) | S2 at both widths and the cue tests fail on painted overlap: 10 of 16 runs of the overhang and cue selection, in both browsers.                                                                                 |
| NC3 | Selection cue: the background widened past the measured extent, with a stroke (`LyricControl.tsx`)                        | Q1–Q3 fail in both browsers (6 of 6).                                                                                                                                                                           |
| NC4 | CSS zoom: issue #112 reverted (panel placement scaled twice)                                                              | Q3 fails in both browsers: "Close is on screen and receives the click". Q1 and Q2 (zoom 1) pass, as they should.                                                                                                |
| NC5 | Focus through reflow: no restoration of the focused ID after reparenting (`ScoreSvg.tsx`)                                 | S8 fails in both browsers (2 of 2).                                                                                                                                                                             |
| NC6 | S9 offered only the original fallback face (Liberation Serif), a spec change                                              | S9 skips in both browsers with "No installed candidate face loads with metrics measurably different from the lyric font"; it does not pass on a face that changes nothing. With DejaVu Sans it passed 20 of 20. |

**Browser and font findings.** No product defect was found; nothing was
filed.

- **B1. Firefox focus.** The WebDriver BiDi `document.hasFocus() === false`
  limitation does not apply to Playwright Firefox. Every native focus,
  Tab-traversal and focus-restoration assertion passed in Firefox, as in M2.9.
- **B2. Sticky tools over fixed points.** A wheel hover 30 px into the
  oversized score viewport was under the sticky tools in Firefox (the hit was
  the Quilisma figure select). S11 centres the viewport and asserts the score
  is the hit target before wheeling. Each wheel event scrolls a bounded
  amount, so S11 repeats native wheel turns until the right edge.
- **B3. Fonts.** Georgia and Times New Roman are not installed on this
  machine; the lyric stack falls back to Liberation Serif in both browsers.
  Chromium's long same-word syllable paints about 0.33 units past its
  advance, Firefox about 0.08; the painted gap to `lu` is 2.0 units in both.
  All clearance assertions are relative, so they hold for any installed face.
  S9 used DejaVu Sans: sample advance 335.94 → 414.77 units in Chromium and
  335.95 → 415.18 in Firefox (about +23%).
- **B4. CSS zoom.** Native Playwright clicks on lyrics, notes and Close work
  at 150% CSS zoom in both browsers.
- **B5. Word boundary.** The select exists only while a lyric input is open;
  in draft state the boundary commits with the draft (S6).

**Hosted smoke.** No M2.10A test is tagged `@smoke`; the hosted selection
stays at 9 per browser.

**Verified on the M2.10A branch after retirement** (`19e1130`; the
following commit records only these results). Same production code:

- `npm run format:check`, `lint`, `test` (118 files, 2,703 tests), `build`,
  `git diff --check` and `test:verify-runner` (28 tests) passed. The full
  preset selects 25 runnable and 1 unsupported pair (`clefs` in Firefox)
  from 13 drivers.
- The legacy smoke preset with `--browser both` ran `audio-playback` alone
  and passed in Chromium (8.7s) and Firefox (10.6s).
- `vowel-alignment.spec.ts` and `lyric-spacing.spec.ts` with
  `--repeat-each=10` in both projects: 540 passed, 0 failed, 0 flaky.
- The full `npm run test:e2e` passed: 608 passed, 2 skipped (the existing
  Firefox IME skips).
- The hosted smoke selection lists 9 tests per project (18 in total).
