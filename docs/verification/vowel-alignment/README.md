# Stage 4A vowel alignment verification

> **Driver retired in Playwright M2.10A.** `browser-check.mjs` was deleted
> after the owner accepted its [crosswalk](#playwright-migration-m210). Driver
> commands and results below are historical; recover the script with
> `git show 956aae7:docs/verification/vowel-alignment/browser-check.mjs`.

Run Vite (`npm run dev`) and Chromium with debugging port 9230, then run:

```sh
node docs/verification/vowel-alignment/browser-check.mjs
```

The driver mounts the real StrictMode React editor through the existing
development fixture, uses native DevTools keyboard/pointer input, and writes
screenshots to a new system temporary directory. No browser dependency was added.

## Actual results, 2026-11-01

Chromium checks passed for:

- Explicit Latin default and keyboard language changes; one-step undo/redo
  restores language and derived positions without changing musical SVG geometry.
- Latin `Ky`, `ri`, `e`, `lé`, `son`, `au`, `qui`, `æ`. Independent SVG
  character-position/substring measurements check each nucleus center against
  its musical anchor within 0.05 layout units.
- Whole-string baseline comparison (`und`) and manual whole/single-grapheme
  selection, keyboard range editing, Reset to automatic and exact undo/redo.
- Native Tab visits `ri` while `Ky` remains selected. Alignment controls
  explicitly act on selected `Ky` independently of engraved keyboard focus.
- A dirty text draft and target survive language changes without saving;
  manual controls cannot edit an active text draft. Changing text resets a
  manual override; one undo restores the authored range.
- Polytonic Greek with a combining mark exposes two graphemes, with a single
  option for the final segment after choosing its start.
- Multiple systems and 320px viewport: stable musical geometry, keyboard range
  controls, no page horizontal overflow.

The existing Stage 3 `lyric-move/browser-check.mjs` also passed actual pointer,
keyboard, rejection, history, draft, focus, multi-system and narrow checks.

Observed whole-text midpoint positions (the existing anchors remain unchanged):

| Text | Whole-string baseline x | Latin aligned x |
| ---- | ----------------------- | --------------- |
| Ky   | 230                     | 222.7734375     |
| ri   | 275                     | 271.6640625     |
| e    | 320                     | 320             |
| lé   | 365                     | 362.21875       |
| son  | 410                     | 411.1015625     |
| au   | 455                     | 455             |
| qui  | 500                     | 490             |
| æ    | 545                     | 545             |

Desktop Latin automatic/baseline and narrow Greek screenshots were visually
inspected. The diagnostics include `latin-automatic.png`,
`whole-string-baseline.png`, `manual-whole-Ky.png`, `manual-controls.png`,
`narrow-greek-manual.png`, `narrow-manual-controls.png`, and
`narrow-latin-manual.png`. Generated files stay outside Git; the driver prints
their actual temporary directory for each run.

## Limits

This is headless Chromium verification, not foreground Firefox or a spoken
screen-reader test. Those checks were not run. Font advances depend on the
installed Georgia / Times New Roman / serif fallback; no external font was
introduced. Initial unavailable measurements use whole-string centering until
fonts are ready. The alignment center is a typographic advance center, not an
optical ink centroid. Conservative language rules can fall back to whole text;
manual ranges remain available. At 320px the existing fixed-width score scales
down, so lyrics remain small. Lyric collisions/clearance and hyphens are pending
4B/4C; no lyric-driven musical movement or reflow is implemented here.

## Playwright migration (M2.10)

Status: **accepted and retired.** The owner approved this crosswalk and its
removals (R1 and R2) on 2026-11-30; the driver was removed from the runner
manifest and the legacy smoke preset, and deleted. Under the
[M2 plan](../../plans/playwright-m2-migration.md), each
scenario in `browser-check.mjs` maps below to a test in
[`tests/e2e/vowel-alignment.spec.ts`](../../../tests/e2e/vowel-alignment.spec.ts),
to Vitest, or to a justified removal. The spec runs on the development fixture
in **Chromium and Firefox**; the driver ran in Chromium only. It reuses
`dev-fixture.ts`, `lyrics.ts` (fixture syllables, lyric locators, native lyric
clicks that first close note properties), `preview-document.ts` (language,
Undo and Redo) and `score.ts`. Results, negative controls and browser
findings for all four M2.10 drivers are in the
[lyric spacing record](../lyric-spacing/README.md#m210-results-negative-controls-and-browser-findings).

**Measurement.** Every expected position comes from the browser's own
typography and the rendered music: the aligned segment's advance centre is
`getStartPositionOfChar(start).x + getSubStringLength(start, length) / 2`, and
the musical anchor is the centre of the punctum head's painted ink. No
historical absolute coordinate (the table above) is asserted; those values are
font-dependent evidence. Tolerance is 0.05 layout units, as in the driver.

**Input methods.** The driver called `focus()` on selects and lyrics, then
sent Home/End/Tab and CDP `insertText`. The spec selects lyrics with native
clicks, traverses with native Tab, types with native keys, and changes selects
with the browser's own Home/End keys on a focused closed select. Focusing a
select is fixture setup, as in the driver; the value change is the browser's.

Spec tests (all at 1440 × 1100 unless stated):

- **V1** "Latin is the default; automatic nuclei align with their rendered
  musical anchors on a multi-system score"
- **V2** "a keyboard language change centres whole syllables; Undo/Redo
  restore exact positions and the music never changes"
- **V3** "manual whole-string and single-grapheme ranges by native keyboard,
  Reset to automatic, and one history step per choice"
- **V4** "alignment controls act on the selected lyric, not the lyric with
  keyboard focus"
- **V5** "a dirty text draft keeps its text and target across language
  changes; alignment cannot change during the draft"
- **V6** "changing the text resets a manual range; one Undo restores the
  authored range"
- **V7** "polytonic Greek: a combining accent stays in one grapheme for
  automatic alignment and manual ranges"
- **V8** "at 320px: language and manual edits keep the music and multi-system
  layout, and the controls stay on the page"

| #   | Legacy scenario (lines)                                                                                                     | Coverage                                                                                                                                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Explicit Latin default (152–157)                                                                                            | V1: the fixture's explicit Latin is shown by the language select, as the driver checked. Neither the driver nor any current test checks that a new blank chant defaults to Latin; that gap is pre-existing and not widened here.  |
| 2   | `Ky`, `ri`, `e`, `lé`, `son`, `au`, `qui`, `æ`: nucleus centre at the musical anchor within 0.05 (158–175)                  | V1. The driver used the ink box's x + 6 (a fixed punctum half-width); V1 uses the rendered ink centre. Stronger: the five syllables whose nucleus is not the whole text are shown to be shifted off whole-string centring.        |
| 3   | More than one system (176–179)                                                                                              | V1 and V8.                                                                                                                                                                                                                        |
| 4   | Keyboard change to Unspecified moves `Ky` and `qui`; contours unchanged (182–188)                                           | V2. Stronger: every syllable is shown centred as a whole on its anchor.                                                                                                                                                           |
| 5   | Undo restores exact positions and note markup; Redo restores centring (190–194)                                             | V2: exact positions and the language value. Note markup is replaced by the musical contours (kind, ink size and staff-relative top per neume), compared after every step. Exact SVG markup is renderer detail; removal R1.        |
| 6   | Click `Ky`, native Tab focuses `ri`, `Ky` stays selected (196–206)                                                          | V4, native click and Tab. Stronger: the alignment legend names `Ky`.                                                                                                                                                              |
| 7   | Keyboard Manual, start End (y alone equals automatic), start Home (whole equals Unspecified), Undo/Redo exact (207–223)     | V3. Stronger: the aligned-segment text is read at each step, each choice is one history step, and a single-grapheme range (`K`, end Home) is measured at its anchor.                                                              |
| 8   | Reset to automatic by Enter on the focused button (230–232)                                                                 | V3, reached by native Tab from Segment end. Stronger: Undo restores the manual range.                                                                                                                                             |
| 9   | Range editing targets the selected `Ky`, not the focused `ri` (207–219)                                                     | V4. The driver compared positions to the whole-string run; V4 checks that `Ky` is centred and that `ri` keeps its automatic `i` alignment. (`ri`'s neume may move: `Ky`'s wider centred extent can need more Stage 4B clearance.) |
| 10  | Dirty draft `Kyx` and its target survive a language change; engraved text unchanged; alignment disabled or absent (233–261) | V5. Stronger: a second language change, then Escape keeps the committed `Ky`.                                                                                                                                                     |
| 11  | Changing text resets Manual to Automatic; Undo restores Manual (262–279)                                                    | V6. Stronger: the restored range is the authored `K`, with exact positions, and the new text is aligned automatically.                                                                                                            |
| 12  | Greek `κἄ` exposes two start options, then one end option (280–304)                                                         | V7. Stronger: automatic Greek alignment of the accented vowel is measured at its anchor in both browsers.                                                                                                                         |
| 13  | 320px Greek manual: no page overflow (305–316)                                                                              | V8 (second half).                                                                                                                                                                                                                 |
| 14  | 320px Latin, language round trip, manual range; contours unchanged (317–328)                                                | V8. Stronger: the alignment controls are inside the window.                                                                                                                                                                       |
| 15  | Screenshots `latin-automatic` … `narrow-latin-manual` (181, 189, 225, 229, 308, 312, 330)                                   | Removal R2.                                                                                                                                                                                                                       |

### Removals (accepted)

- **R1. Exact note markup after Undo** (line 192). The driver compared each
  note's `innerHTML`. V2 compares the musical contours and exact lyric
  positions after every step; the renderer's markup is not a documented
  contract. Language changes cannot change music: `lyric-alignment.test.ts`
  ("leaves measured multi-system music, anchors and wrapping unchanged across
  languages").
- **R2. Diagnostic screenshots.** Human-review aids written to a temporary
  directory. The geometry assertions replace them; Playwright keeps a
  screenshot and trace for any failure.

Vitest seams for the same contracts, unchanged: `lyric-alignment.test.ts`
(every documented language example, combining graphemes, malformed metrics,
manual precedence) and `update-lyric-alignment.test.ts` (grapheme ranges,
text-change reset, one history action per change, dirty-draft preservation).
