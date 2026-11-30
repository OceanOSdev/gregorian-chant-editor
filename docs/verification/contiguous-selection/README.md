# Contiguous selection verification

> **Retired in Playwright M2.6.** `browser-check.mjs` was deleted after the owner
> accepted its [crosswalk](#playwright-migration-m26). Driver commands and
> results below are historical; recover the script with
> `git show 9421608:docs/verification/contiguous-selection/browser-check.mjs`.

The [interaction guide](../../editor-interactions.md#active-syllable-and-selection)
owns the contract. Implementation follows the approved selection-only scope;
no new ADR, dependency, persistence schema or engraving geometry was introduced.

## Automated evidence (2026-11-15 UTC)

Linux, Node 24.12.0 (installed; `.nvmrc` requests 24.18.0), Chromium
157.0.8103.38, Firefox 146.0. Standard gate passed: format:check, lint,
93 Vitest files / 2,038 tests, build, and git diff --check. The production build
retains the existing large-chunk warning. All 28 verification-runner tests also
passed with localhost permissions (the sandboxed attempt failed).

The dedicated `contiguous-selection` runner driver uses native pointer and key
input with a deterministic 70-neume fixture (compound constituents, lyrics,
division, explicit clef and accidental), then loads bundled Kyrie XI through the
application example control. It checks promotion, directional extension,
contraction/reversal, Shift+Enter/Space and arrows, Tab independence, Escape,
cross-system endpoint focus/reveal, resize, disabled operations, focused
clef/division I guards, explicit L, exact saved bytes and Undo/Redo retention.
It also checks inert connected overlays, separate note/neume cues, and absence
of accidental native text selection after Shift-click. Pure tests cover semantic
bounds, stale IDs, endpoint normalization, interior changes, history identity,
missing endpoints, insertion/edit guards, lyric/clef transitions and overlay bounds.

Evidence is in ignored `.verification-runs/` directories, on implementation
working trees based on plan commit `9f25ad8`. Later documentation changes do not
change the tested application. Runs are separate evidence, not one all-green matrix:

| Run suffix             | Coverage                                                                                        | Result                                       |
| ---------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `06-27-05-147Z-A6qW42` | Full matrix, both browsers, concurrency 4                                                       | 24 passed, 14 failed, 6 unsupported; 247.6 s |
| `06-30-50-951Z-bzCbHh` | Ranges, compound directional neumes, extended Scandicus/Climacus, Pes subpunctis; both browsers | 6 passed, 2 baseline failures; 97.9 s        |
| `06-31-58-786Z-y4N5M3` | Ranges, continuous lyrics, accidentals, divisions                                               | 7 passed, 1 unsupported; 56.9 s              |
| `06-33-21-612Z-Sw2dA5` | Final application: ranges in both browsers and continuous lyrics Chromium                       | 3 passed, 1 unsupported; 47.6 s              |

All completed runs above cleaned up their owned processes/profiles/caches.
The full run preceded focused fixes to the new driver and the intended change
to three old whole-neume test setups. Those three drivers now explicitly select
the new constituent before Shift+Enter; every original movement assertion is
preserved. Compound directional and Pes subpunctis pass in both browsers.
Extended Scandicus/Climacus passes the revised movement assertions and reaches
an unrelated placement failure also present on baseline.

## Review follow-up (2026-11-15 UTC)

Addresses the four PR #87 review findings at `1105cec`; same environment as above.

- Lyric recovery: Shift activation again selects one whole neume (replacing,
  never extending) as the **Retry** target; Shift+Left/Right stays inert there.
  A pure test retries the preserved draft at that explicit target.
- Repartitioning: the driver mounts a 48-punctum fixture with three wide lyrics,
  selects `r1`–`r44`, then deletes `wide0` through its focused engraved lyric
  (Delete). At least one selected neume moves to an earlier system; the count
  stays 44; each system has at most one band, covering exactly the selected
  neumes it contains. Undo restores the original system membership and band
  geometry exactly; Redo restores the repartitioned bands and saved bytes.
  `repartitioned.png` is saved with the other screenshots.
- Overlay bounds test now uses lyric-bearing three-neume melismas with
  podatus ink descending into the lyric row and endpoints mid-melisma. It asserts
  member coverage, no overlap with unselected ink, bands within the compact
  `hitClip` midpoint shared with a dense neighbour, and lyric clearance. Mutating
  the padding past the clip or dropping the lyric clamp fails the test.
- Announcements: a document change that clears a range (for example Undo/Redo
  removing an endpoint) announces "Passage selection cleared."; a
  reconciliation count change announces the new count; arming a placement tool
  appends the clearing notice. Transitions that already announce are not
  overridden, and focus changes remain silent.

Standard gate passed: format:check, lint, 93 Vitest files / 2,040 tests, build
(existing large-chunk warning) and git diff --check. Browser runs:

| Run suffix             | Coverage                                     | Result           |
| ---------------------- | -------------------------------------------- | ---------------- |
| `06-52-46-243Z-f8n8mx` | Ranges, Chromium and Firefox                 | 2 passed; 12.7 s |
| `06-53-58-100Z-W0CP3f` | Continuous lyrics (recovery Retry), Chromium | 1 passed; 45.6 s |

The full matrix was not rerun; the changes are confined to range reducer
paths and the new driver scenario, and the baseline failures below are unchanged
in scope.

## Compact whole-neume outline (2026-11-15 UTC)

Foreground acceptance found the whole-neume dashed outline losing its right
edge on compact neighbours (predating this PR). The 5-unit padded rectangle was
clipped to the neume's `hitClip` ownership interval, which on compact pairs lies
only a few units from the ink, so the clip removed the right stroke and the
ends of the top and bottom strokes. The outline is now fitted inside that
interval and is not clipped. Padding stays 5 units where there is room. Note
targets,
ownership intervals, placement/move decorations, spacing and range overlays are
unchanged. The range overlay reuses the same padded-extent helper with
identical output.

`neume-selection-bounds.test.ts` covers compact three-neume melismas with
restriction on the left, right and both sides, plus an isolated neume. It checks
ink enclosure, the stroke inside ownership, clearance from neighbouring ink and
preserved padding. Restoring the old unclipped geometry or removing the stroke
inset fails it. The driver selects three melisma members and every Kyrie XI
neume with Shift+Enter. For each one it asserts that the outline has no
`clip-path`, encloses its ink and keeps its rendered stroke off neighbouring
ink. The rectangle is measured from its attributes through the screen CTM,
because Firefox's client rect includes the stroke and Chromium's does not. The
tightest Kyrie pair has about 2 units between the inks, so its outline falls
back to zero padding and the stroke still clears the neighbour by about 1.2 px
in both browsers. Visual inspection of
`kyrie-flat-whole-neume.png`, `kyrie-compact-whole-neume.png` and
`compact-whole-neume.png` (focus ring removed for review) confirms complete
dashed outlines on all four sides.

Standard gate passed: format:check, lint, 94 Vitest files / 2,042 tests, build
(existing large-chunk warning) and git diff --check. Ranges driver run
`07-10-31-929Z-hpYWBu`: Chromium and Firefox passed (31.3 s wall clock).

### Narrow-viewport stroke (follow-up)

The first fix inset the outline by half of a 2.5 px non-scaling stroke,
expressed in user units. Below a 0.625 score scale, that displayed stroke
exceeds a two-unit compact gap. The outline stroke now scales with the score:
2 user units, which keeps its wide-viewport appearance with the dash pattern
rescaled to match. Where ownership clearance is under 1 unit per side, the
stroke narrows to as little as 1 unit; below 0.5 unit the outline moves inside
the neume's own ink (see the
[rendering guide](../../layout-and-rendering.md)). The range overlay, note
targets, spacing and placement/lyric-move decorations are unchanged; the
latter two still clip a non-scaling stroke and are left for follow-up.

Pure tests add explicit narrowing and fallback cases. The driver now reads the
displayed stroke as its user-unit width times the rendered CTM scale, rejects
a non-scaling stroke, and checks that the stroke's outer edges enclose the ink
and avoid neighbouring ink. After the 320 px range check it selects every
Kyrie XI neume again, asserting a genuinely narrow scale (< 0.625; measured
0.381 in Chromium, 0.376 in Firefox, displayed stroke about 0.76 px). All pass.
An 8× Chromium clip of the tightest wide-pass pair at 320 px
(`kyrie-narrow-compact-zoom.png`) shows a complete four-sided outline whose
stroke stays clear of the neighbouring clivis. `kyrie-flat-whole-neume.png`
at 1440 px matches the earlier appearance.

Standard gate passed: format:check, lint, 94 Vitest files / 2,043 tests, build
(existing large-chunk warning) and git diff --check. Ranges driver run
`07-21-34-660Z-n8f7ky`: Chromium and Firefox passed (47.9 s wall clock).

## Baseline failures, not waived

The following eight failures reproduce on an untouched detached worktree at
`9f25ad8`; no application modifications or changed assertions were used there:

- `lyric-move` Chromium: missing Move syllable button after pointer selection.
- `lyric-spacing` Chromium: Close note properties assertion.
- `lyric-spacing-selection-cue` Firefox: pointer target outside viewport.
- `word-composition` both: native accidental-selection assertion in the
  intra-syllable review.
- `note-modifiers` Chromium: export hook remains null at cached-source download.
- `extended-scandicus-climacus` both: missing placement ghost at the later
  narrow/zoom scenario.

Baseline evidence under `/tmp/chant-range-baseline/.verification-runs/`:
`run-2026-11-15T06-28-43-695Z-quvb6e` (five failures),
`run-2026-11-15T06-30-54-252Z-g0GAIK` (modifier failure), and
`run-2026-11-15T06-32-33-355Z-voN0GP` (two extended-neume failures).
All baseline runs cleaned up successfully. These failures remain unresolved;
the full suite is not reported as passing. Across full and focused runs, 30
supported driver/browser pairs passed and eight retain baseline failures;
six pairs are unsupported.

## Visual evidence and remaining acceptance

The final range jobs save `cross-system.png`, `kyrie-cross-system.png` and
`kyrie-narrow.png` beneath their `driver-tmp/chant-ranges-*` directories.
Screenshots are local diagnostics, not refreshed historical specimens.
Inspection confirmed pale-purple connected system bands, legible ink, untinted
lyrics, separate focus cues and no individual selected outlines on range members.

Owner foreground acceptance remains: dense and wrapped Kyrie XI passages,
keyboard usability and focus under real browser/OS zoom, horizontal overflow,
IME/draft recovery, native menus and spoken screen-reader feedback. Headless
runs do not establish those behaviors or final visual approval. Clipboard,
range deletion/movement/transposition and non-contiguous selection stay deferred.

## Playwright migration (M2.6)

Status: **accepted and retired.** The owner approved this crosswalk and its
removals on 2026-11-30; the driver was removed from the runner manifest and
deleted. Under the
[M2 plan](../../plans/playwright-m2-migration.md), this crosswalk maps each
scenario in `browser-check.mjs` to the Playwright test that now protects it:
[`tests/e2e/contiguous-selection.spec.ts`](../../../tests/e2e/contiguous-selection.spec.ts),
in Chromium and Firefox. The synthetic fixtures run on the development fixture
page; bundled Kyrie XI runs on the production preview. Shared helpers are in
[`tests/e2e/helpers/passage.ts`](../../../tests/e2e/helpers/passage.ts). Pure
invariants stay in Vitest (item V).

| #   | Legacy scenario (lines)                                                                                                                                                                                                                                                    | Playwright                                                                                                                                                                                                                                                                                                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | 70-neume fixture: click `a3`, ArrowUp edit, Shift-click `b3` promotes to one whole-neume outline (383–390)                                                                                                                                                                 | "70-neume multi-system fixture" › "Shift-click promotes within a neume, then extends across systems …". Adds: the note was selected first, "Whole neume selected." is announced and no range status appears.                                                                                                                                                                                                 |
| 2   | Shift-click `a30`: 28 neumes; Undo keeps 28 and changes the bytes; Redo keeps 28 and restores the exact bytes (391–399)                                                                                                                                                    | Same test. Adds: the "28 neumes selected. Escape clears selection." announcement.                                                                                                                                                                                                                                                                                                                            |
| 3   | No native text selection after Shift-click; more than one band; no note or whole-neume outline; every band has `pointer-events="none"` and `aria-hidden` (400–415)                                                                                                         | Same test. The attribute check becomes a hit test (item B). Adds: member notes (including both notes of `n3`) are described as "Member of selected passage…" with `aria-pressed="false"`, and the first non-member is not.                                                                                                                                                                                   |
| 4   | Shift+Left contracts to 27 and focuses `a29`; Tab and Shift+Tab keep 27; Delete, Backspace, ArrowUp, ArrowDown and I change no bytes (417–426)                                                                                                                             | "keyboard contraction, Tab focus browsing and editing guards …". Stronger: Tab must actually move focus off `a29` and Shift+Tab must return it, and `a29` must be visible below the sticky tools. Adds: Lyrics and Insert are disabled and described by the visible "28 neumes selected · Escape clears. Select one target …" hint ([contract](../../editor-interactions.md#active-syllable-and-selection)). |
| 5   | I on the focused division `D`, then on the focused clef change `C`: still 27, no bytes, no `.division-controls` (427–438)                                                                                                                                                  | Same test.                                                                                                                                                                                                                                                                                                                                                                                                   |
| 6   | Shift+Enter on `a3`; Shift+Left → 2; Shift+Right twice → 2 (reversal through the anchor) (439–451)                                                                                                                                                                         | "Shift+Enter, Shift+Arrows and Shift+Space extend, contract, reverse …". Stronger: the intermediate equal-endpoint step normalizes to one whole-neume outline with no range status, and each Arrow focuses the endpoint's first note.                                                                                                                                                                        |
| 7   | Shift+Space on `a8` → 6; 320px and back to 1440px keep 6; Escape removes every band (452–461)                                                                                                                                                                              | Same test. Adds: focus stays on `a8`, a band still renders at each width, and Escape announces "Passage selection cleared."                                                                                                                                                                                                                                                                                  |
| 8   | Range `n3`–`n30`, then L on the focused member `a7` leaves the range (462–472)                                                                                                                                                                                             | "explicit L, explicit selection and placement-tool arming leave the range". Stronger: the new-syllable input is focused and Lyrics is pressed. Adds: a plain click on a member replaces the range with that note, and arming Punctum clears the range; both announce "Passage selection cleared." and save nothing.                                                                                          |
| 9   | 48-punctum fixture with three wide lyrics: `r1`–`r44`; Delete on the focused `wide0` lyric moves selected neumes earlier; one band per system covering exactly its members; Undo restores membership and band `x`/`width` exactly; Redo restores bytes and bands (478–573) | "deleting a wrapping lyric repartitions a selected passage across systems; Undo/Redo restore each layout exactly". Same snapshot (system of each neume; each system's band attributes and covered neume centres) and the same assertions.                                                                                                                                                                    |
| 10  | 12-neume compact melismas: Shift+Enter on `m3`, `m4`, `m5`; each outline unclipped, encloses its ink, does not reach neighbouring ink; restricted padding (575–606)                                                                                                        | "whole-neume outlines in compact melismas are complete and stay inside their ownership". Same geometry read (attributes through the screen CTM, displayed stroke half-width). Adds: an explicit failure if the stroke is `non-scaling-stroke` (the driver threw).                                                                                                                                            |
| 11  | Navigate to the dev root, wait 200 ms, stub `window.confirm`, set the Load example value and dispatch `change`, wait 600 ms (608–615)                                                                                                                                      | Replaced (item C, issue [#131](https://github.com/OceanOSdev/gregorian-chant-editor/issues/131)): `loadKyrieXI` opens the production preview, waits for the enabled **Load example** control, chooses Kyrie XI with `selectOption`, answers the real confirmation, and waits until the saved score is the 40-neume example and 40 neumes render.                                                             |
| 12  | Every Kyrie XI neume: complete outline; the tightest right padding is under 5 units; the flatted neume's outline (616–635)                                                                                                                                                 | "bundled Kyrie XI" › "every whole-neume outline is complete at 1440px and at a genuinely narrow 320px scale …". The flatted neume is checked in the same 40-neume loop, and the test asserts one exists.                                                                                                                                                                                                     |
| 13  | Kyrie range `ids[3]`–`ids[30]` (28); Shift+Right → 29, focus on `ids[31]` visible below the sticky tools; 320px keeps 29 and the bytes (636–656)                                                                                                                           | Same test. Adds: more than one band (the range crosses systems), and the saved document still equals the loaded example.                                                                                                                                                                                                                                                                                     |
| 14  | At 320px, every Kyrie outline again, with a score scale below 0.625 (657–676)                                                                                                                                                                                              | Same test.                                                                                                                                                                                                                                                                                                                                                                                                   |
| 15  | Screenshots (`cross-system`, `repartitioned`, `compact-whole-neume`, `kyrie-*`), the 8× Chromium crop and console summaries (throughout)                                                                                                                                   | Dropped (item A).                                                                                                                                                                                                                                                                                                                                                                                            |

Every ported scenario runs in both browsers, as the driver did.

### Removals and replacements (approved)

- **A. Review screenshots and console summaries.** They were never asserted.
  They were local diagnostics for the visual inspection recorded in the
  sections above. The geometry they illustrated is asserted in items 10,
  12 and 14. The logged narrow scale and stroke width become the asserted
  `scale < 0.625` bound.
- **B. `pointer-events="none"` becomes a hit test.** For every band, the
  test finds a point inside it that is clear of notes and asserts that
  `document.elementFromPoint` does not return the band. `aria-hidden="true"`
  stays asserted. This is the behaviour the
  [contract](../../editor-interactions.md#active-syllable-and-selection) names
  ("pointer-inert bands"). Item 8's native click on a member note inside a
  band, which must select that note, exercises the same thing.
- **C. Fixed waits, the `window.confirm` stub and programmatic `change`.**
  These become Playwright readiness and locator assertions, a real dialog and
  `selectOption` (item 11). This resolves the cause of #131 for the migrated
  coverage. The driver itself was not changed. Like the M2.5 port,
  `selectOption` sets the value programmatically and does not open the native
  popup.
- **D. Kyrie XI moves from the dev server root to the production preview.**
  Both serve the same application. The preview is the shipped bundle, and
  `bundled-example.spec.ts` already loads examples there. The synthetic
  fixtures still use the dev fixture page.
- **V. Pure invariants stay in Vitest, unchanged:** `range-selection.test.ts`
  (directional promotion and extension, contraction and reversal, clamping,
  reconciliation and stale endpoints, interior insertion, history and redo
  identity, resolver and reducer guards, explicit L, lyric deletion, clef
  transactions, recovery Retry targeting and the history-clearing
  announcements), `range-selection-bounds.test.ts` (per-system band coverage,
  neighbour ownership and lyric clearance) and `neume-selection-bounds.test.ts`
  (compact outline fitting, stroke narrowing and the inside-ink fallback).

DOM `focus()` setup on a note, division or clef change is kept, as in the
driver, as `locator.focus()`. Tab and Shift+Tab are native key presses.

### Results (M2.6, 2026-11-25)

Implementation commit `6eca585`, clean tree. Linux x64, Node 24.12.0.
Playwright 1.65.1 (Chromium `chromium-1255`, Firefox 159.0 `firefox-1572`).
The runner used installed Chromium 157.0.8103.38 and Firefox 146.0.

| Check                                                                                                                  | Result                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Legacy `npm run verify:browser -- --driver contiguous-selection,musical-passage-clipboard --browser both -j 2`, 4 runs | Run 1 (`02-51-35-924Z-E4p7hm`): Chromium `contiguous-selection` **failed** after 12.3 s with the #131 signature (`Cannot read properties of null (reading 'options')`), outside the smoke preset. Runs 2–4 (`6byfdf`, `msp5TJ`, `z18Oce`): all 4 pairs passed. `contiguous-selection` took 47–48 s in Chromium and 54–56 s in Firefox. |
| `npx playwright test tests/e2e/contiguous-selection.spec.ts` (7 tests per browser)                                     | 14 passed. Per test: 2.6–4.8 s in Chromium and 4.6–7.9 s in Firefox, except the Kyrie XI outline matrix (16.3 s and 18.5 s)                                                                                                                                                                                                            |
| Both M2.6 specs, `--repeat-each=10` (34 tests)                                                                         | 340 passed, 0 failed, 0 flaky (4.3 min)                                                                                                                                                                                                                                                                                                |
| `npm run test:e2e`, 2 runs                                                                                             | Run 1: 310 passed, 1 skipped, 1 failed: the Firefox #121 fast double-click test (known issue [#127](https://github.com/OceanOSdev/gregorian-chant-editor/issues/127), not in scope). Run 2: 311 passed, 1 skipped. The skip is the Chromium-only IME test in Firefox.                                                                  |
| `format:check`, `lint`, `test` (118 files / 2,703 tests), `build`, `git diff --check`, `test:verify-runner` (28/28)    | All passed                                                                                                                                                                                                                                                                                                                             |

Negative controls were run in a temporary detached worktree at `6eca585`.
Each one changed a single production line, and the worktree was removed
afterwards:

| Mutation                                                                                      | Result                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Remove `pointerEvents="none"` from the band (`ScoreSvg.tsx`)                                  | The Shift-click test fails in both browsers (`band` instead of `beneath`)                                                                                                                                                                                                                                                                                               |
| Ignore the right ownership clearance of the whole-neume outline (`neume-selection-bounds.ts`) | The compact-melisma and Kyrie XI tests fail in both browsers ("reaches neighbouring ink")                                                                                                                                                                                                                                                                               |
| Drop the Shift-click `preventDefault` that blocks native text selection (`NeumeControl.tsx`)  | Fails in **Chromium only** (selection `"-"`). The legacy driver behaves identically under the same mutation: Chromium fails at its `getSelection()` check and Firefox passes. Firefox does not extend a text selection on this SVG Shift-click even without the guard, so the Chromium project is the effective protection in both suites (browser-specific finding 1). |
| Ignore the band's left ownership bound (`paddedOwnedExtent` hitClip clamp)                    | At first not detected by any test (the band is padded only 3 units past the ink). After the owner's review, the band ownership test below was added; it now fails in both browsers at both widths (see [Band ownership after a compact neighbour](#band-ownership-after-a-compact-neighbour-m26-review)).                                                               |

### Retirement verification (M2.6, 2026-11-30)

Retirement commit `e57eac9` with a clean tree, in the same environment as
above. It includes the band ownership test and the two `@smoke` tags
(`9421608`).

| Check                                                                                 | Result                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `format:check`, `lint`, `test` (118 files / 2,703 tests), `build`, `git diff --check` | All passed (existing large-chunk build warning)                                                                                                                                                                                                                           |
| `npm run test:verify-runner`                                                          | 28/28 passed. The smoke test now requires the dev fixture in Chromium, the production preview in both browsers, no Firefox dev-fixture job and `vowel-alignment:firefox` reported as unsupported. `full` has 40 runnable and 6 unsupported pairs.                         |
| `npm run verify:browser -- --list`                                                    | 23 drivers; smoke = `vowel-alignment`, `audio-playback`                                                                                                                                                                                                                   |
| Legacy smoke `--browser both`, 3 runs                                                 | 3/3: `vowel-alignment` Chromium, `audio-playback` Chromium and Firefox passed; `vowel-alignment` Firefox reported unsupported (about 20 s wall clock)                                                                                                                     |
| `npm run test:e2e`                                                                    | 315 passed, 1 skipped (the Chromium-only IME test in Firefox). The #127 Firefox double-click failure seen once at `6eca585` did not recur.                                                                                                                                |
| Both M2.6 specs (38 tests across both browsers), `--repeat-each=10`                   | 380 passed, 0 failed, 0 flaky                                                                                                                                                                                                                                             |
| `@smoke` selection                                                                    | 6 tests per browser project (`--list`). With `--workers=2` (the hosted runner's default), 10 repeats at `9421608` gave 120/120, and a single run at `e57eac9` gave 12/12 in 14.1 s. New tests: selection 1.8 s (Chromium) and 3.1 s (Firefox); clipboard 2.4 s and 3.0 s. |

### Browser-specific findings

1. Firefox never creates a native text selection on a Shift-click of an SVG
   note, with or without the product guard (see the negative controls). The
   assertion runs in both browsers; only Chromium can fail it.
2. Firefox keeps focus on a note after a score-background click, while
   Chromium moves it to `<body>`. This only affects the clipboard spec (see
   the clipboard record). The selection spec uses explicit selection and
   Escape.
3. No browser-specific skip or `test.fail()` was needed.

### Owner decisions (2026-11-30)

1. Removals A–D are approved as described, with the equivalence decisions
   above.
2. The band ownership gap must be covered before retirement. The test below
   was added.
3. The 1440px "keyboard contraction, Tab focus browsing and editing guards …"
   test is tagged `@smoke` (see the
   [testing guide](../../testing.md#e2e-smoke-playwright)).

### Band ownership after a compact neighbour (M2.6 review)

Test: "a range after an unselected compact neighbour keeps its band inside the
first member's ownership, at 1440px / 320px" (2 per browser).

- **Fixture.** Six one-neume syllables under C4, taken from the opening of
  Kyrie XI: Podatus `Ky`, Clivis `ri`, Clivis `e`, Scandicus `e`, Punctum `le`
  and Punctum `i`. Consecutive syllables share a midpoint ownership boundary
  very close to the ink. The left room of `k2` is 1.00 unit and that of `k4`
  about 1.6 units, in both browsers and at both widths, less than the band's
  3-unit padding. Each range is selected by keyboard: `k2`–`k3` after the
  unselected `k1`, then `k4`–`k5` after the unselected `k3`.
- **Invariant.** The first member's ownership interval is its rendered
  hit-clip rectangle, in the band's user units. The band's left edge must lie
  at or right of that interval's left edge and of the neighbour's interval's
  right edge. Measured on screen through the CTM, it must not reach the
  neighbour's ink, and it must still cover the first member's ink. The test
  also asserts that the fixture really has less than 3 units of room, so it
  cannot silently stop exercising the clamp.
- **Negative control.** In a temporary detached worktree, the left
  `hitClip` clamp in `paddedOwnedExtent` was removed (as in the earlier
  control). The 4 new tests failed (Chromium and Firefox, 1440px and 320px);
  for example, the band started at 188.12 against an ownership edge of
  190.11. The other 14 selection tests passed. The worktree was removed. The
  product passes the test, so no defect was found and production code is
  unchanged.
