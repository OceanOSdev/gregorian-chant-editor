# Stage 6A initial clef verification

> **Driver retired in Playwright M2.11A.** `browser-check.mjs` was deleted after
> the owner accepted its [crosswalk](#playwright-migration-m211a). Driver
> commands and results below are historical; recover the script with
> `git show 3432bb5:docs/verification/clefs/browser-check.mjs`.

Latest production design: [owner-approved shared-C-body F adoption](shared-body-adoption.md).
Latest checks: [conventions follow-up](conventions-follow-up.md).

The shared-body construction supersedes the independent F silhouette.
[Earlier C/spacing refinement](refinement/review.md) and
[F-only follow-up](refinement/f-review.md) remain historical evidence.
The original screenshots and results below describe the initial pre-review
implementation, not the current engraving or current owner acceptance.

Date: 2026-11-03. Implementation evidence for the Stage 6A PR; owner graphical
acceptance and Proposed ADR 0014 review remain pending. No Stage 6B/6C feature
is claimed. Current contracts belong to the [domain](../../domain-model.md),
[interaction](../../editor-interactions.md) and [layout](../../layout-and-rendering.md)
guides, and [Proposed ADR 0014](../../adrs/0014-preserve-melody-on-initial-clef-edit.md).

## Reproduction

Start Vite on port 5173 and an isolated headless Chromium with DevTools port 9230. Use Node with built-in fetch/WebSocket:

```sh
npm run dev -- --host 127.0.0.1
chromium --headless --no-sandbox --disable-gpu --remote-debugging-port=9230 --user-data-dir=/tmp/chant-clef-review about:blank
node docs/verification/clefs/browser-check.mjs
```

The driver mounts the existing real StrictMode development fixture and writes
fresh screenshots to a unique system temporary directory. It never refreshes
the selected review images here. `CHANT_EDITOR_URL` overrides the Vite origin.
Browser drivers share a tab and must run sequentially.

## Automated evidence

The pure tests cover all 64 clef pairs, all seven neume kinds, identities,
intervals, outside-staff positions, invalid/no-op exact references and atomic
history, plus session guards, drafts/tools, all eight line/glyph geometries,
wrapped/empty systems and occupied musical clearance. The clearance regression
prevents leftward outgoing-reservation fitting from encroaching on the existing
33-unit separation from clef ink. It does not change word-compaction eligibility
or the relative-pitch rule.

The clef Chromium driver checks desktop 1440px and narrow 320px layouts:

- C/F × lines 1–4, anchored reference lines and actual SVG `getBBox()` versus
  pure occupied bounds, with one interactive initial clef and decorative repeats;
- native pointer selection, line arrows and legal-edge no-ops, Tab without
  selection, modifier guards, Space selection and non-deletability;
- exact rendered +2-step C3→C4 and −3-step C3→F3 displacements;
- semantic toolbar and native keyboard undo/redo, persistent selection/focus,
  and dirty native lyric-draft preservation;
- initial clefs in empty scores, persistent Podatus placement, disabled clef
  pointer/Tab ownership during placement, and Escape back to Select;
- page containment and representative screenshots at both widths.

The native type/line selects are changed by DOM change events. This verifies
React control wiring, not OS dropdown behavior. Other interactions use native
CDP mouse/key input. Independently authored glyph specimens use a midrange
melody under each clef; they are not proof that every transposed extreme pitch
will fit the existing vertical system bounds.

Existing Chromium regressions also run against this branch: divisions,
continuous lyrics, lyric anchor movement, vowel/manual alignment, measured
lyric spacing and word composition. The anchor-move driver initially failed
at its mixed-neume fixture replacement: that direct remount inherited a prior
panel's scroll position, unlike its normal mount helper. Applying the same
explicit scroll reset to that remount restored its actual pointer selection
and the full driver passed. No production lyric behavior was changed for this
verification adjustment.

## Recorded results

After `npm ci`, the standard local gate passed on the declared Node 24.18.0:
`npm run format:check`, `npm run lint`, `npm test` (53 files, 1,029 tests),
`npm run build` and `git diff --check`. No dependency or lockfile changed.
The handoff plan needed mechanical Prettier formatting to pass the gate; its
requirements and Stage 6A scope were unchanged.

All seven standalone Chromium drivers listed above completed successfully.
Those development-browser runs used the already installed Node 24.12.0; the
final install and automated gate used an isolated Node 24.18.0 in temporary
storage. Browser evidence is headless Chromium only. Firefox, foreground manual
interaction and spoken screen-reader checks were not run for Stage 6A.

## Visual review and remaining acceptance

Selected screenshots below are review evidence, not golden images. They show
original simplified square do jaws and the fa clef's added left virga, checked
against the [LilyPond Editio Vaticana examples](https://lilypond.org/doc/v2.25/Documentation/notation/typesetting-gregorian-chant#gregorian-clefs)
and [Gregorio clef conventions](https://gregorio-project.github.io/gabc/#the-clef).
No font asset or third-party outline is shipped.

Owner review against printed chant is still required before merge. Headless
numeric and DOM checks do not establish publication-quality typography,
spoken screen-reader behavior, foreground Firefox focus, OS dropdowns, actual
browser/OS zoom or IME acceptance. These manual checks were **not run** here.
The responsive notation remains small. Ledger lines and general vertical
collision handling are absent; melody-preserving clef changes can expose those
existing outside-staff limitations. Notes are never clamped or silently altered.
There is no clef deletion, mid-score insertion/event ordering or dragging.

The retained specimens below were explicitly selected from the final successful
clef-driver run; temporary diagnostics and earlier runs are not committed.

| Specimen                                             | Review image                      |
| ---------------------------------------------------- | --------------------------------- |
| C3, desktop, repeated systems                        | [C3 desktop](c3-desktop.png)      |
| F3, desktop, repeated systems                        | [F3 desktop](f3-desktop.png)      |
| C4, simultaneous selection and native keyboard focus | [C4 cues](c4-selection-focus.png) |
| F4, narrow 320px editor                              | [F4 narrow](f4-narrow.png)        |

## Playwright migration (M2.11A)

Status: **retired.** The owner provisionally approved this crosswalk and its
removal on 2026-11-30 and split M2.11 into M2.11A (this initial clef driver)
and M2.11B (`mid-score-clefs`, which follows the fixes for issues #139 and
#140). The driver was removed from the runner manifest and deleted. Under the [M2 plan](../../plans/playwright-m2-migration.md),
each scenario in `browser-check.mjs` maps below to a test in
[`tests/e2e/clefs.spec.ts`](../../../tests/e2e/clefs.spec.ts), to Vitest, or
to a justified removal. The spec runs on the development fixture in
**Chromium and Firefox**; the driver ran in Chromium only (CDP). It reuses
`dev-fixture.ts`, `score.ts`, `preview-document.ts` (the autosaved cache) and
`lyrics.ts`, and adds
[`tests/e2e/helpers/clefs.ts`](../../../tests/e2e/helpers/clefs.ts) (clef
fixtures, the ADR offset formula, the autosaved document and rendered
pitches), which M2.11B extends. Results and negative controls are
[below](#m211a-results-and-negative-controls).

**Input methods.** The driver used CDP mouse and key events, but changed the
type/line selects by setting `value` and dispatching `change`, and clicked
after `scrollIntoView`. The spec uses native clicks, keys and Tab, and
`selectOption` for the two native selects (Playwright selects the option and
fires the input/change events; the OS popup is still not exercised).
`page.evaluate` only mounts fixtures, reads the autosaved document, reads
painted geometry (`getBBox`, client rects, `elementFromPoint`) and computed
focus-cue styles.

**Expected geometry.** The driver compared each clef's `getBBox()` with the
production `layoutChant()` it imported into the page, so a layout regression
moved both sides. The spec instead compares the painted ink with the
documented metrics in
[engraving metrics, "Clefs (Stage 6A)"](../../engraving-metrics.md#clefs-stage-6a)
(anchor x=100; C −0.48s…0.45s, F −1.30s…0.65s, ±1.62s about the reference
line; s/2 hit padding; ordinary leading gaps 38.6/36.2), and reads expected
pitches from ADR 0014/0015's offset formula written in the test helper.

Spec tests (Chromium and Firefox; "both widths" means 1440 × 1100 and
320 × 1100):

- **K1** "C/F clefs on lines 1–4 at {1440, 320}px: one interactive initial
  clef, decorative repeats on the reference line, documented ink and leading
  clearance" (four tests)
- **K2** "a native click selects the initial clef; ArrowUp moves C3 to C4 two
  steps up, edges are no-ops and keyboard and toolbar Undo/Redo are exact"
  (both widths)
- **K3** "the type and line selects move C3 to F3 three steps down and keep
  the clef selected" (both widths)
- **K4** "Tab focuses the initial clef without selecting it; Space selects,
  modifier chords and Delete leave it unchanged, Escape clears selection,
  with a focus cue distinct from selection" (both widths)
- **K5** "an initial clef ArrowUp that would overflow a safe-integer pitch
  changes nothing" (both widths; new)
- **K6** "an initial clef change keeps a dirty lyric draft and its target"
  (both widths)
- **K7** "an empty score keeps one initial clef; a placement tool disables
  clef targeting, survives an initial clef change, places a Podatus, and
  Escape restores Select" (both widths)

| #   | Legacy scenario (lines)                                                                                                           | Coverage                                                                                                                                                                                                                                                                                                                                                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 16 specimens (C/F × lines 1–4 × 1440/320) with a 50-neume multi-system score: clef ink per system, more than one system (124–146) | K1. Stronger: each system's opening clef, not just the count.                                                                                                                                                                                                                                                                                                  |
| 2   | One `[data-initial-clef]` control with `tabindex="0"` (131–143)                                                                   | K1, plus its accessible name. Stronger: decorative repetitions are `aria-hidden` and pointer-inert.                                                                                                                                                                                                                                                            |
| 3   | Each clef's `getBBox()` equals the production layout's occupied bounds within 0.001 (131–145)                                     | K1 against the documented metrics (2-decimal precision), including vertical centring on the reference line on every system. The exact production-bounds identity is pure and stays in `clef-geometry.test.ts` ("encloses Bézier controls with extrema reached by the contour", "retains the approved C contour and adopts the reviewed F attachment exactly"). |
| 4   | Page containment (146)                                                                                                            | K1, K7.                                                                                                                                                                                                                                                                                                                                                        |
| 5   | Score summary names type and line (147–150)                                                                                       | K1 (`#score-description`).                                                                                                                                                                                                                                                                                                                                     |
| 6   | Screenshots of lines 3/4, C4 selection, empty F1 (151, 174, 272)                                                                  | **Removal A** below.                                                                                                                                                                                                                                                                                                                                           |
| 7   | Pointer click selects the clef (155–161)                                                                                          | K2, native click on its target. Stronger: focus moves to it.                                                                                                                                                                                                                                                                                                   |
| 8   | ArrowUp: line 4 and every note 24 units higher (C3→C4, +2 steps) (162–172)                                                        | K2: the line select, the saved clef and exact saved positions (+2 for every note, IDs kept) and the rendered steps of every note. Exhaustive pairs: `update-clef.test.ts` "preserves every degree, contour and ID on … → …" (64 pairs).                                                                                                                        |
| 9   | Focus stays on the clef after the edit (175–178)                                                                                  | K2.                                                                                                                                                                                                                                                                                                                                                            |
| 10  | Ctrl+Z and Ctrl+Shift+Z restore exactly; focus kept (179–186)                                                                     | K2, with the saved document as well as rendered pitches.                                                                                                                                                                                                                                                                                                       |
| 11  | ArrowUp at line 4 records nothing; toolbar Undo/Redo (187–191)                                                                    | K2. Stronger: the lower edge (ArrowDown at line 1) is also checked.                                                                                                                                                                                                                                                                                            |
| 12  | Selects F, then line 3: every note 36 units lower (C3→F3, −3 steps); still selected (192–203)                                     | K3, with the saved clef and positions, the accessible name, and one history entry.                                                                                                                                                                                                                                                                             |
| 13  | Click, Escape clears selection (204–212)                                                                                          | K4 (Space selection, then Escape). K2 covers pointer selection.                                                                                                                                                                                                                                                                                                |
| 14  | Shift+ArrowUp does not edit (214–220)                                                                                             | K4, with Shift, Control, Alt and Meta.                                                                                                                                                                                                                                                                                                                         |
| 15  | Native Tab from Keyboard help reaches the clef, then a note (221–236)                                                             | K4. Stronger: focus alone leaves `aria-pressed="false"`, Shift+Tab returns, and the dashed focus cue and the selection fill are independent.                                                                                                                                                                                                                   |
| 16  | Space selects (237–243)                                                                                                           | K4.                                                                                                                                                                                                                                                                                                                                                            |
| 17  | Delete leaves the clef and pitches (244–251)                                                                                      | K4, with Backspace as well, and nothing saved.                                                                                                                                                                                                                                                                                                                 |
| 18  | A dirty lyric draft (Ky on n1) survives an initial clef type change (252–264)                                                     | K6. Stronger: the draft is not committed, while the clef change is saved.                                                                                                                                                                                                                                                                                      |
| 19  | Empty score: F1 draws one clef (265–271)                                                                                          | K7, with the saved clef.                                                                                                                                                                                                                                                                                                                                       |
| 20  | Podatus armed: clef `tabindex="-1"` (274–281)                                                                                     | K7. Stronger: `aria-disabled` and the hit test at the clef centre belongs to the score, not the clef.                                                                                                                                                                                                                                                          |
| 21  | Changing the initial clef keeps Podatus armed (282–287)                                                                           | K7.                                                                                                                                                                                                                                                                                                                                                            |
| 22  | Clicking the score places a neume (288–292)                                                                                       | K7. Stronger: a native click on the staff and the saved kind is `podatus`; the clef change is kept.                                                                                                                                                                                                                                                            |
| 23  | Escape restores the clef's `tabindex="0"` (293–300)                                                                               | K7, with the tool no longer pressed.                                                                                                                                                                                                                                                                                                                           |
| 24  | Everything at 1440px and 320px (`for (const width …)`)                                                                            | Every K test runs at both widths.                                                                                                                                                                                                                                                                                                                              |

New in the spec: K5 (overflow rejection of an initial-clef edit, which the
driver did not exercise), and Firefox for every scenario.

### Removals

- **A. Review screenshots.** The driver wrote screenshots to a temporary
  directory for human review; nothing compared them. Under the
  [verification artifact policy](../../testing.md#verification-artifact-policy)
  they are not golden images, and the committed specimens above remain the
  approved review evidence. The geometry they illustrated is asserted
  numerically by K1.

No other assertion is dropped. Pure clef-pair arithmetic, contour identity,
invalid input and atomic history stay in `update-clef.test.ts`,
`clef-geometry.test.ts`, `clef.test.ts` and `clef-editing.test.ts`.

### Browser support

| Browser  | Legacy driver   | Playwright spec         |
| -------- | --------------- | ----------------------- |
| Chromium | supported (CDP) | supported               |
| Firefox  | unsupported     | supported (newly added) |

All K tests passed in Firefox at first enrolment; no Firefox-specific skip or
expected failure was needed.

### M2.11A results and negative controls

The legacy driver and the spec ran against the same production code
(`3432bb5`; M2.11A changes only tests and documentation). Playwright 1.65.1
(Chromium 159.0.8154.6, Firefox 159.0), Node 24.12.0, Linux x64.

- Legacy, before retirement (runner, `3432bb5`): `clefs` Chromium pass
  (14.0 s, all 16 specimens); Firefox unsupported.
- `clefs.spec.ts`: 16 tests per browser, all passing in Chromium and Firefox.
- `--repeat-each=10`, both browsers: **320 expected results, 0 unexpected, 0 flaky** (2.7 min).
- Full Playwright suite on the M2.11A branch: 674 passed, 2 skipped (the existing Chromium-only IME tests in Firefox), 0 failed (3.7 min); the issue #127 double-click test passed in this run.
- `npm run format:check`, `npm run lint`, `npm test`, `npm run build`,
  `git diff --check` and `npm run test:verify-runner`: passed (118 files, 2,703 Vitest tests; 28 runner tests). The manifest lists 11 drivers, 22 runnable pairs and none unsupported; the legacy smoke preset is `audio-playback` and hosted smoke stays at 10 tests per browser.

Negative controls: each was a temporary production change, run against the
named tests in Chromium, then discarded with `git checkout` (verified clean).

| Control (temporary change)                                         | Detected by                            | Result   |
| ------------------------------------------------------------------ | -------------------------------------- | -------- |
| Initial clef edits skip melody preservation (`update-clef.ts`)     | K2, K3 ("every note keeps its pitch")  | 4 failed |
| Focusing the clef selects it (`ClefControl.tsx` `onFocus`)         | K4 ("focus alone does not select")     | 2 failed |
| Clef anchor one unit right (`staff-metrics.ts` `clefX = 101`)      | K1 (documented left/right ink extents) | 4 failed |
| The clef stays pointer-active during placement (`ClefControl.tsx`) | K7 (hit test at the clef centre)       | 2 failed |
