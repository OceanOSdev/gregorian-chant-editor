# Stage 8C — vertical episemata: completed and owner-accepted

> **Drivers retired in Playwright M2.12B.** `browser-check.mjs` and
> `context-browser-check.mjs` were deleted after the owner accepted their
> [crosswalks](#playwright-migration-m212b). Driver commands and results below
> are historical; recover the scripts with
> `git show ed071c4:docs/verification/vertical-episemata/browser-check.mjs`
> and `git show ed071c4:docs/verification/vertical-episemata/context-browser-check.mjs`.
> The raster, weight and comparison scripts stayed for the M2.16 audit.
>
> **M2.16 (2026-12-05).** `raster-browser-check.mjs`, `weight-browser-check.mjs`, `render-weight-board.mjs`, `save-raster-evidence.py`, `render-comparison.mjs` were deleted as superseded ([diagnostic-script audit](../../plans/playwright-m2-diagnostic-audit.md)). Commands and results below that use them are historical; recover with `git show 140a29e:docs/verification/vertical-episemata/raster-browser-check.mjs` and `git show 140a29e:docs/verification/vertical-episemata/weight-browser-check.mjs` and `git show 140a29e:docs/verification/vertical-episemata/render-weight-board.mjs` and `git show 140a29e:docs/verification/vertical-episemata/save-raster-evidence.py` and `git show 140a29e:docs/verification/vertical-episemata/render-comparison.mjs`. All committed evidence stays. See [retired pixel-coverage sweep](#retired-pixel-coverage-sweep-m216).

Latest review: [tick-only screen phase alignment, native-size comparisons and print proof](rasterization.md).
The earlier clearance-only comparison below did not resolve optical weight; it is
retained as historical investigation.

**Completed (owner-accepted 2026-11-10).** The owner explicitly accepted the
final engraving, consolidated contextual note-editing UX and
[ADR 0020](../../adrs/0020-vertical-episema-presence-and-derived-placement.md),
including its narrow vertical-tick screen rasterization qualification to ADR 0007.
ADR 0007 remains Accepted; no ADR is superseded. PR #67 remains unmerged for
the owner to merge after CI.

The records below preserve the 2026-11-09 implementation verification and earlier
PR states. Owner visual acceptance is separate from automated evidence and does
not assert that any previously unperformed foreground/manual check was run.
The [final rasterization record](rasterization.md) records 78 files / 1,568 tests
and both-browser comparisons; original counts below describe the initial slice.
Manual orientation overrides, blocked-autosave warning improvements and
extreme-pitch layout issues remain deferred/separate follow-ups.

## Documentation closeout checks (2026-11-10)

This closeout changes Markdown only; implementation, fixtures, screenshots and
numeric reports remain unchanged. Formatting, lint, 78 Vitest files / 1,568 tests,
production build and diff whitespace checks passed again locally. Browser/print
comparisons were not rerun for these documentation edits; their recorded runs
and the owner's explicit final visual acceptance are separate evidence.

The last implementation commit `b0e7d99` passed all four hosted CI jobs
(Format, Lint, Test, Build) in [CI run 165](https://github.com/OceanOSdev/gregorian-chant-editor/actions/runs/42631188274).
The closeout head's hosted status is tracked separately on PR #67; a filtered or
skipped workflow is not a passed run.

## Implementation review history

The [consolidation and rendered weight investigation](consolidation-and-weight.md)
records the current four-field contextual editor, removal of the top duplicate,
and the measured staff-clearance correction. Earlier screenshots/results below
are retained evidence for prior PR states; owner acceptance applies to the final
implementation, not to superseded intermediate designs.

## Traditional notation investigation

Primary sources inspected before selecting the engraving approach:

- [Gregorio rhythmic signs](https://gregorio-project.github.io/gabc/details.html#rhythmic-signs):
  apostrophe authors a note's vertical episema; default side is contextual,
  with explicit `'0`/`'1` below/above overrides. More than one constituent may
  carry a sign. This is a notation reference, not an interchange implementation.
- [Gregorio worked tutorial](https://gregorio-project.github.io/tutorial/tutorial-gabc-01.html):
  note-specific signs and the individual-note “clamor” example.
- [Pater noster (A), Solesmes](https://gregobase.selapa.net/chant.php?id=3326),
  its [GABC source](https://gregobase.selapa.net/download.php?format=gabc&id=3326)
  and [Gregorian Missal (1990), printed p. 41](https://gregobase.selapa.net/sources/16/40.png).
  The printed first staff has a small tick below “ster” while a horizontal
  episema remains above it. The transcription's history includes episema-height
  adjustments. The retained [short scan excerpt](pater-solesmes-excerpt.png)
  is enlarged for inspection, not traced into application ink.

**Pitch mapping correction:** Gregorio's `g` is the middle space, as its tutorial
explicitly explains: editor position 3. GABC `d/f/h/j` map to editor staff lines
0/2/4/6; `h/i` map to 4/5. Earlier Stage 8A comparison captions used a one-step
shift. This sheet corrects the reference inputs; it changes no existing score,
accepted contour, semantic pitch convention or historical evidence file.

Actual Gregorio 6.0.0 / GregorioTeX 6.0.0 / Greciliae output was compiled twice
and visually inspected. The included [GABC](cases.gabc), [generated TeX](cases.gtex)
and [wrapper](comparison.tex) reproduce the [reference image](gregorio-reference.png).
Its generated `GreVEpisema` calls retain affected-note context. Merely accepting
GABC is not treated as proof of a universal traditional convention.

| Specimen                                             | Reference observation and implemented comparison                                                                                                                                                    |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Punctum on line/in space                             | Short separate tick below its own head, clear of staff ink.                                                                                                                                         |
| Horizontal plus vertical; all three signs            | Orthogonal independent strokes; mora stays beside the head. Existing horizontal/mora ink is unchanged.                                                                                              |
| Virga and neutral Inclinatum                         | Tick stays distinct from the queue or diamond. Derived Climacus forms remain unchanged.                                                                                                             |
| Lower/upper/all Podatus; both Clivis members         | Upper stacked notes need above-note fallback when the lower member blocks below. Head/stem context, rather than one whole compound rectangle, controls clearance.                                   |
| Ordinary and quilismatic Scandicus                   | Keep the Accepted ADR 0019 connected quilisma silhouette. Gregorio's separated initial quilisma figure remains a comparison, not a replacement contour. Each authored tick remains distinguishable. |
| Torculus, Climacus and Porrectus                     | Actual compound/ribbon note regions and shafts constrain local ticks; no square heads, extra notes or ownership labels are introduced.                                                              |
| Divisions, clefs, first/last neumes and system edges | Signed/baseline editor fixtures include mixed boundaries and automatic custodes/wrapping; complete sign ink participates in layout.                                                                 |

The evidence supports the proposed presence/derived-placement boundary without
new semantic fields or a significant conflict with an Accepted ADR. It does not
establish pixel-identical Gregorio typography or reproduce every editorial side
choice. Manual Above/Below remains deferred. Project metrics and bounded-search
rules belong in [engraving metrics](../../engraving-metrics.md#vertical-episema-stage-8c).

## Comparative engraving

- [Actual editor, Gregorio and printed Solesmes board](editor-vs-references.png).
- [Signed versus baseline details at the same staff coordinates and 2.5× scale](signed-vs-baseline.png).
- [Owner Pater Noster: printed reference and v3/v4 before/after first system](pater-comparison.png).
- [Chromium signed score](editor-chromium.png), [baseline](baseline-chromium.png),
  [Firefox 320px](editor-firefox-320.png), [dense signs in Firefox](dense-firefox.png)
  and [selected controls at 320px](controls-firefox-320.png).
- [Native v4 comparison specimen](cases-v4.chant.json). The named words are
  test labels, not added notation or editorial ownership codes.

Screenshots are review artifacts, not golden-image tests. The board uses captured
real editor SVG and compiled reference ink. Both sets retain their own ordinary
spacing, line breaks and contours. The baseline removes only vertical flags,
retaining forms, horizontal episemata and morae.

## Actual automated and browser verification

Local final gates passed: `npm run format:check`, `npm run lint`, `npm test`
(**76 files / 1,559 tests**), `npm run build`, and `git diff --check`.
The initial handoff plan and then-Proposed ADR required pre-existing
emphasis-format fixes; the implementation did not change that decision.
ADR 0020 was subsequently accepted on 2026-11-10. No dependency was added.
Local Node was v24.12.0; `.nvmrc` specifies v24.18.0. Hosted CI is separate.

Pure tests cover all seven kinds; authored Virga, Inclinatum and Quilisma;
intervals 1/2/3/5/12; line/space and outside-staff offsets; every supported mora
scope; horizontal signs on/off with all constituents vertically marked; complete
bounds/advance; unchanged prior ink, heads, hit contours and lyric anchors;
stacked-note ownership; shared signed ghost geometry and whole-neume wrapping.
Commands/codec tests cover no-ops, structural sharing, exact history, surviving
IDs after movement/clef/form/deletion, strict v4 and exact legacy readers.

The targeted production driver (`browser-check.mjs`, retired in M2.12B)
passed in isolated headless
Chromium/CDP and Firefox/BiDi, at 1440px and 320px. It checks:

- contextual On/Off on **every constituent in the comparison matrix**;
  native keyboard SVG selection, native Tab to Vertical episema, stable score
  position, independent signs, no-op, Undo/Redo and pitch movement;
- actual painted-point tick sampling against musical paths, other signs,
  divisions and staff lines, exact authored/tick counts and SVG canvas containment;
- real v1/finalized-v2/owner-v3 hydration without startup writes, synchronous
  v4 changes, export Blob contents, import and immediate refresh;
- adding only one tick to the owner's first horizontally marked note (“ster”),
  preserving the entire remaining document, then recovering on refresh;
- rejected legacy envelopes with the v4 field, malformed v4 imports, incompatible
  draft-v2 cache and simulated external-byte conflicts without replacement.

Retained dense actual-ink measurements: [Chromium](ink-chromium.json),
[Firefox](ink-firefox.json). Existing note-shape, note-modifier, local-persistence
and bundled-example drivers also passed in **both** production browsers.
Their expected current writes were updated to v4; historical native fixtures
were not rewritten.

The established separate actual-build storage investigation also passed in both
browsers: [Chromium report](storage-chromium.json), [Firefox report](storage-firefox.json).
An actual v2 build (`56816a4`) saved a cache, the current v4 build hydrated it
without writes, and the first form edit saved v4. The old build rejected v4
through its recovery UI and preserved the bytes. Two actual app tabs conflicted
in both directions without overwriting; 12 successive immediate-refresh commits
and injected storage failure retained the correct previous successful save.
These form-based stress checks supplement the vertical-specific v4 checks above.

The existing extreme-pitch viewBox issue remains reproducible in v2 and v4;
exact cache pitches/bytes survive and New remains reachable. It was not repaired
or redefined here. The separate blocked-autosave warning follow-up also remains
outside this milestone. localStorage still lacks atomic compare-and-set.

The bundled source is byte-for-byte unchanged, remains version 3, and has SHA-256
`d25b7b79a011e704d34c475d809b1c90c1fb6682f8cb3f922114b620c2aedfbb`.

## Reproduction

Build and serve production preview under `/gregorian-chant-editor/`. Launch only
**disposable profiles**, with Chromium debugging on 9230 and Firefox BiDi on 9231. Never use a personal browser profile: drivers replace test-origin storage.
Run sequentially on each browser's shared tab:

```sh
node docs/verification/vertical-episemata/browser-check.mjs
node docs/verification/note-shapes/browser-check.mjs
node docs/verification/note-modifiers/browser-check.mjs
node docs/verification/local-persistence/browser-check.mjs
node docs/verification/bundled-example/browser-check.mjs
```

Repeat with `CHANT_FIREFOX_URL=ws://127.0.0.1:9231/session` on each command.
`CHANT_CHROMIUM_URL` and `CHANT_PREVIEW_URL` override the CDP discovery endpoint
and preview origin. Drivers emit fresh temporary directories. The targeted
output includes signed/baseline/Pater SVG captures, screenshots and v4 fixture.

Copy GABC/TeX into a temporary directory with GregorioTeX installed, then run:

```sh
gregorio -o cases.gtex cases.gabc
lualatex --interaction=nonstopmode --halt-on-error comparison.tex
lualatex --interaction=nonstopmode --halt-on-error comparison.tex
pdftoppm -scale-to 1800 -png -singlefile comparison.pdf gregorio-reference
convert gregorio-reference.png -trim +repage gregorio-reference-trimmed.png
```

This environment used the already extracted TeX tree via
`TEXMFHOME=/tmp/chant-custos-tex/usr/share/texlive/texmf-dist` and
`TEXMFVAR=/tmp/chant-custos-tex-cache`. Copy the trimmed reference into this
evidence directory to reproduce the board:

```sh
node docs/verification/vertical-episemata/render-comparison.mjs /tmp/OUTPUT/signed-1440.json /tmp/OUTPUT/unsigned-1440.json /tmp/OUTPUT/pater-before.json /tmp/OUTPUT/pater-after.json
```

For actual-build compatibility, reproduce the baseline build/server as described
in [the existing storage investigation](../note-shapes/review-follow-up.md#reproduce-safely).
Run its driver with `CHANT_CURRENT_VERSION=4` plus
`CHANT_CHROMIUM_URL=http://127.0.0.1:9230/json`, or
`CHANT_FIREFOX_URL=ws://127.0.0.1:9231/session`. Use a fresh profile/origin cache
for each run; it intentionally refuses an existing cache. Its read-only server
accepts `?build=v4` for the current build and `?build=v2` for the actual baseline.

## Contextual editing follow-up

The owner approved nearby note marking controls in
[PR #67's review comment](https://github.com/OceanOSdev/gregorian-chant-editor/pull/67#issuecomment-6740210401).
The scope was committed to the plan before implementation. The [follow-up record](contextual-editing.md)
contains its actual lower-score, keyboard, responsive and compatibility results
and screenshots. That historical convenience retained the inspector; the later consolidation
removed it and added Form to the contextual panel, preserving existing commands
and native format. The final UX was owner-accepted on 2026-11-10.

## Owner visual acceptance and remaining manual checks

On 2026-11-10 the owner reported that the final engraving, rasterization and
contextual note-editing UX passed review, explicitly accepted ADR 0020 and
declared Stage 8C owner-accepted. This completes the milestone. The owner will
merge PR #67 after CI; this closeout does not merge it.

Native select/file changes use DOM events; note selection, Tab, pitch arrows and
blank-score clicks use browser input. Export Blob contents are inspected without
an OS save dialog. Foreground keyboard/OS-select behavior, actual browser/OS
zoom, IME and spoken screen-reader output were **not** tested or inferred from
headless checks. Owner acceptance of the final engraving does not establish
exhaustive publication-quality coverage or imply those manual checks were run. Existing palette/ghost
regressions and pure signed-preview parity do not create an authoring tool for
preselecting vertical marks on new notes; selected-note authoring is the scope.

## Playwright migration (M2.12B)

Status: **retired.** The owner accepted these crosswalks and authorized the
retirement on 2026-12-01 after reviewing the checkpoint at `71db919`. Both
drivers were removed from the runner manifest and deleted; this record, its
fixtures and its evidence stay. Under the
[M2 plan](../../plans/playwright-m2-migration.md), each scenario in
`browser-check.mjs` and `context-browser-check.mjs` maps below to a test in
[`tests/e2e/vertical-episemata.spec.ts`](../../../tests/e2e/vertical-episemata.spec.ts)
(VE) or
[`tests/e2e/vertical-episemata-context.spec.ts`](../../../tests/e2e/vertical-episemata-context.spec.ts)
(VC), to another existing spec, to Vitest, or to a justified removal. Both
specs run on the production preview in **Chromium and Firefox**, as the
drivers did. They reuse `preview-document.ts`, `palette.ts` and `score.ts`;
no helper is added. The diagnostic scripts (`raster-browser-check.mjs`,
`weight-browser-check.mjs`, `render-comparison.mjs`,
`render-weight-board.mjs`, `save-raster-evidence.py`) are not runner drivers
and stayed for the M2.16 audit, which deleted them (see the note above).

**Input methods.** The drivers focused selects, set `value` and dispatched
`change`; stubbed `confirm`, `URL.createObjectURL` and anchor clicks;
imported through a synthetic `DataTransfer`; clicked the palette and toolbar
buttons through the DOM; and dispatched a synthetic `StorageEvent`. The specs
use `selectOption`, native keys (including closed-select arrows, Ctrl+Z and
Ctrl+Shift+Z) and native clicks, answer the real confirmation through
Playwright's dialog API, set files on the real input, and read real
downloads. `page.evaluate` only seeds and reads the cache, centres or scrolls
a target (setup), and reads rendered geometry (`getBBox`,
`isPointInFill`/`isPointInStroke`, client rects, computed styles). The one
CDP use is Chromium's page-scale emulation for pinch zoom, as in the driver.

**Expected values.** Engraving is checked against
[engraving metrics, "Vertical episema (Stage 8C)"](../../engraving-metrics.md#vertical-episema-stage-8c);
the screen adjustment against
[ADR 0020's rasterization qualification](../../adrs/0020-vertical-episema-presence-and-derived-placement.md#narrow-screen-rasterization-qualification-to-adr-0007);
the panel against the
[editor interactions guide](../../editor-interactions.md#consolidated-nearby-note-properties-stage-8c-owner-feedback).

**Canonical versus screen geometry.** VE4 reads each tick with `getBBox`,
which excludes the tick's own CSS translation: it checks the derived vector
engraving. VE5 reads the painted client rect, which includes it: it checks
only the transient screen alignment, against the device-pixel grid and the
ADR's bounds, never against fixed pixels. Neither compares images.

Spec tests ("both widths" means 1440 × 1100 for VE and 1440 × 1000 for VC,
and 320 at the same height):

- **VE1** "v1 / v2 / v3 / v4: loading writes nothing; a native On writes the
  current version with only that note signed; refresh, Export and importing
  the download keep it" (four tests)
- **VE2** "every constituent of the comparison matrix toggles its own sign On
  and Off, independently of mora, horizontal episema and Form"
- **VE3** "selection and the sign never move the score; a no-op On saves
  nothing; Undo/Redo are exact; the other signs, pitch movement and Tab order
  are independent" (both widths)
- **VE4** "the signed / dense specimen engraves every authored tick at its
  documented size and distance, clear of the staff, other ink and lyrics,
  inside its system and the canvas" (both specimens, both widths)
- **VE5** "only ticks are translated, within half a device pixel, onto the
  pixel grid; scrolling realigns; print and the document keep exact vector
  ink" (1440px, 320px, and 1024px at device pixel ratio 2) (new). VE5 runs
  without CSS zoom; the same ADR 0020 contract under CSS zoom is
  [`vertical-episema-css-zoom.spec.ts`](#rasterization-under-firefox-css-zoom-m212b-review)
  (issue #146), not repeated here
- **VE6** "the retained v1 / v2 / v3 file loads, and the same file carrying
  the sign is refused and kept, reporting Not saved" (three tests); "an
  import whose sign is not exactly true is rejected and announced, and the
  cache is kept"; "a sign edit after another tab replaced the cache is not
  written over it"
- **VC1** "a native click on a lower-system note opens one four-field panel
  beside it, fixed and portaled, without moving the score, the page or focus"
  (both widths)
- **VC2** "Tab, Shift+Tab, Escape, Close and reselection move focus as
  documented; panel keys cannot edit the notation; an offscreen note reopens
  by Tab" (both widths)
- **VC3** "each property saves exactly; no-ops write nothing and add no
  history; Ctrl+Z and Ctrl+Shift+Z in the panel are exact; native select
  arrows edit only their field; removing all signs restores the owner
  document; refresh restores" (both widths)
- **VC4** "the panel follows window scrolling, flips below a note at the top
  of the viewport, and in a short window scrolls internally with Tab
  revealing its lower controls" (both widths)
- **VC5** "arming a placement tool removes the panel, so property edits
  cannot happen during placement" (both widths)
- **VC6** "Form offers each kind its authorable forms; a disabled Form is
  explained and skipped by Tab, which opens Written accidental on a B and Mora
  scope otherwise"
- **VC7** "an oversized lyric scrolls the score horizontally and the panel
  follows its note" (320px)
- **VC8** "under 1.5× pinch zoom the panel stays inside the visual viewport
  (Chromium)" (320 × 600)

### `browser-check.mjs`

| #   | Legacy scenario (lines)                                                                                                                                                                           | Coverage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | v1, v2 and "v3" (the bundled Pater Noster) caches load without a write; keyboard selection; On saves exactly v10 plus the sign; refresh; Export Blob; import; refresh (403–429)                   | VE1, with a real download and confirmation. Stronger: the bundled file has been **version 4** since `9b2d7bc`, so the driver had silently stopped exercising a v3 file. VE1 adds the retained `note-shapes/editor-cases-v3.chant.json` and keeps the bundled v4 score. Pure: `persistence/vertical-episema.test.ts` "hydrates exact legacy bytes …".                                                                                                                                                                                                             |
| 2   | The owner score: one tick on its first unsigned note, the rest of the document unchanged; refresh (434–450)                                                                                       | VE1 (v4): the exact document plus one painted tick, and the note's accessible name. The driver's "ster" target became "Pa" when the bundled file gained signs; both specs pick the first unsigned note.                                                                                                                                                                                                                                                                                                                                                          |
| 3   | On and Off on every constituent of the comparison matrix; Off restores the exact prior document (451–465)                                                                                         | VE2. Stronger: each On paints exactly one tick on that neume and Off removes it. Pure: `commands/vertical-episema.test.ts` "targets every constituent …".                                                                                                                                                                                                                                                                                                                                                                                                        |
| 4   | Selection and the toggle leave the score's top within 0.05 px, at 1440/320 (466–489)                                                                                                              | VE3. The shared `scorePlacement` checks x, y, width, height and the first ink y within 0.1 px, the Stage 8A tolerance M2.12A adopted (float noise from adding the scroll offset).                                                                                                                                                                                                                                                                                                                                                                                |
| 5   | A repeated On writes nothing (490–492)                                                                                                                                                            | VE3. Stronger: one Undo then returns to the unsigned document, so the no-op added no history entry.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 6   | Toolbar Undo/Redo restore exactly (493–500)                                                                                                                                                       | VE3. Pure: `vertical-episema.test.ts` "one action creates one exact history snapshot …".                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 7   | Horizontal episema and Sole mora coexist; ArrowUp keeps the sign; Off removes only the field; Tab from Horizontal reaches Vertical (501–519)                                                      | VE3 (exact saved note after the move). Pure: `vertical-episema.test.ts` "coexists with both signs, forms, movement and clefs …".                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 8   | Signed and dense specimens at 1440/320: no painted point of a tick inside other ink, an earlier tick or a staff line ±0.5; ticks equal announced signs; ink inside the viewBox (520–522, 542–548) | VE4 (both specimens, both widths). Stronger: the **documented ±4-unit staff band** instead of ±0.5; each tick 1.5 × 7 with no vector transform; each paired with its note and at a documented near-edge distance (10–30 units) above or below its pitch; clear of lyrics; inside its system's staff. Pure: `layout/vertical-episema.test.ts` "bounded vertical episema placement".                                                                                                                                                                               |
| 9   | Selecting a signed note announces it (523–529)                                                                                                                                                    | VE4.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 10  | A blank-score click deselects and removes the select; the page fits at 320 (531–541)                                                                                                              | VE4 deselects with Escape and checks containment. Pointer deselection on bare score is reused from `note-modifiers.spec.ts` NM2 ("pointer deselection").                                                                                                                                                                                                                                                                                                                                                                                                         |
| 11  | v1/v2/v3 envelopes carrying the field: "Not saved", bytes kept (550–558)                                                                                                                          | VE6, corrected at review: the driver (and the Vitest case) rewrote the v1 file's version number, so a v2 or v3 rejection could come from v1-only content rather than the sign. Each version now uses its own retained file, proves it loads unchanged (title shown, not "Not saved", bytes unwritten), then adds only the sign: "Not saved", the cached-source recovery and the exact bytes. Pure: `persistence/vertical-episema.test.ts` "rejects the new field in its own retained exact v%s file, which is otherwise valid, and protects the original cache". |
| 12  | v4 imports with `false`, `0`, `null`, `'true'`, `{}`, `[]`: alert, cache kept (559–567)                                                                                                           | VE6, one browser path per value. Pure: "rejects explicit invalid v4 value %j and protects original cache" (also `1`).                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 13  | A withdrawn draft-v2 cache (mora 2): "Not saved", bytes kept (568–573)                                                                                                                            | Reused: `note-modifiers.spec.ts` #123 regression ("an incompatible cache is neither loaded nor overwritten …") and `note-shapes.spec.ts` "a withdrawn draft-version-2 cache is not overwritten …". Pure: "retains withdrawn draft-v2 classification …".                                                                                                                                                                                                                                                                                                          |
| 14  | Another tab's bytes plus a synthetic `storage` event, then Off: the external bytes stay (574–584)                                                                                                 | VE6 ("another tab" status, bytes kept), without a synthetic event: the editor detects the conflict at write time. Two real pages: reused `local-persistence.spec.ts` "a write from another tab is detected …".                                                                                                                                                                                                                                                                                                                                                   |
| 15  | Synchronous cache bytes in the same task as the change (helper `change`, 222–226)                                                                                                                 | Reused: `local-persistence.spec.ts` "a committed edit is already saved when its input event finishes dispatching".                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 16  | Screenshots, captured SVG/CSS, the generated `cases-v4.chant.json` and `dense-*.json` (`snapshot`, 430–433, 544–548)                                                                              | **Removal A.** The specs read the committed `cases-v4.chant.json`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

New in the spec: VE5 checks the ADR 0020 screen qualification, which no
routine driver checked (only the diagnostic `raster-browser-check.mjs`). Only
tagged ticks carry a computed translation. Each is at most 1.5 units and half
a physical pixel, and it puts the painted left edge on the device grid
(within 0.05 device px, for ticks clear of the clip edges where the adapter
may keep canonical ink). The checks hold after window and score-viewport
scrolling. Under print media no tick is translated. The canonical engraving
and the saved bytes are unchanged throughout.

### `context-browser-check.mjs`

| #   | Legacy scenario (lines)                                                                                                                                                                                                                                                                               | Coverage                                                                                                                                                                                                                                                                                                                         |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Owner score loads without a write; a plain Punctum on system ≥ 3; pointer selection keeps focus on the note; panel visible, fixed, child of `body`, controls fit, inside the visual viewport, clear of the note; no page overflow; score and scroll unmoved; no `.note-modifiers`; one Form (312–344) | VC1, both widths. The removed inspector is checked by role (no "Selected note form and modifiers" group, one Form combobox). Stronger: the four fields in order, then Close; nothing saved; Undo disabled. Placement arithmetic: `interaction/position-note-toolbar.test.ts`.                                                    |
| 2   | Tab enters at Form; Shift+Tab returns to the note; Tab again (345–361)                                                                                                                                                                                                                                | VC2.                                                                                                                                                                                                                                                                                                                             |
| 3   | Sole mora, Horizontal and Vertical On save exactly v10; a no-op writes nothing; Ctrl+Z and Ctrl+Shift+Z (362–388)                                                                                                                                                                                     | VC3.                                                                                                                                                                                                                                                                                                                             |
| 4   | Form Virga, Inclinatum, Default: each saved, no-op, Ctrl+Z/Ctrl+Shift+Z (389–403)                                                                                                                                                                                                                     | VC3. Screenshots: **Removal A**.                                                                                                                                                                                                                                                                                                 |
| 5   | Closed-select ArrowDown on Form edits only the form; Vertical stays On; panel placed; scroll unchanged (404–429)                                                                                                                                                                                      | VC3.                                                                                                                                                                                                                                                                                                                             |
| 6   | Escape closes, returns focus, writes nothing; pointer reselection reopens with focus on the note (430–452)                                                                                                                                                                                            | VC2.                                                                                                                                                                                                                                                                                                                             |
| 7   | With Close focused, `i`, `t`, Delete and ArrowUp change nothing; pointer Close returns focus (453–476)                                                                                                                                                                                                | VC2.                                                                                                                                                                                                                                                                                                                             |
| 8   | Scrolled to the top, Tab reveals the note and reopens at Form, writing nothing (477–491)                                                                                                                                                                                                              | VC2.                                                                                                                                                                                                                                                                                                                             |
| 9   | Tab order Form → Mora → Horizontal → Vertical → Close → score (492–518)                                                                                                                                                                                                                               | VC2.                                                                                                                                                                                                                                                                                                                             |
| 10  | Reselect; the panel follows `scrollBy(0, 70)` (519–524)                                                                                                                                                                                                                                               | VC4 scrolls 70 px **up**. From the centred note used here, 70 px down puts the 320 px note under the stuck tools (about 470 px tall), where the documented rule hides the panel ("offscreen notes hide it"). Either direction tests following.                                                                                   |
| 11  | (320: 600 px tall) a note just under the sticky tools flips the panel below it (525–543)                                                                                                                                                                                                              | VC4.                                                                                                                                                                                                                                                                                                                             |
| 12  | Removing all three signs restores the exact owner document (544–552)                                                                                                                                                                                                                                  | VC3.                                                                                                                                                                                                                                                                                                                             |
| 13  | Closed-select ArrowDown on Vertical commits the sign, not a pitch (553–568)                                                                                                                                                                                                                           | VC3 (exact saved note).                                                                                                                                                                                                                                                                                                          |
| 14  | Refresh keeps the bytes and the sign (569–575)                                                                                                                                                                                                                                                        | VC3.                                                                                                                                                                                                                                                                                                                             |
| 15  | 260 px tall: panel placed and "scrollable"; Tab ×4 reaches Vertical inside the panel; Close; Escape writes nothing; back to 1000 px (576–627)                                                                                                                                                         | VC4. Stronger: at 320 px the panel must actually scroll (`scrollHeight > clientHeight`; the driver's `>=` always held). At 1440 px the panel (about 217 px) fits, so scrolling is not asserted there.                                                                                                                            |
| 16  | Chromium: 1.5× page scale (CDP); `visualViewport.scale > 1.4`; panel placed (629–652)                                                                                                                                                                                                                 | VC8, Chromium only through a `CDPSession`, as the driver; a commented `test.skip` in Firefox, which has no page-scale emulation. CSS zoom and 150 % page zoom: reused `css-zoom-toolbars.spec.ts` (note panel, both browsers).                                                                                                   |
| 17  | A late Podatus/Clivis: Mora options; Both notes marks both; Ctrl+Z/Ctrl+Shift+Z (653–676)                                                                                                                                                                                                             | Reused: `note-modifiers.spec.ts` NM6 (every constituent's options and marked notes) and NM3 (a two-note scope is one Undo/Redo step, both widths). Keyboard history in the panel: VC3.                                                                                                                                           |
| 18  | Seven-kind corpus: Mora options; final-two marks notes 2 and 3 (677–763)                                                                                                                                                                                                                              | Reused: NM6.                                                                                                                                                                                                                                                                                                                     |
| 19  | Form options per kind; disabled Form with "No alternate form"; Tab skips it to Written accidental (on a B) or Mora (720–755)                                                                                                                                                                          | VC6: the exact option list on each kind's first note, disabled and described where none applies, Tab to Written accidental on the B Clivis and to Mora otherwise, Shift+Tab back. Middle Scandicus note (Default/Quilisma): reused `note-shapes.spec.ts` NS3. Pure whitelist: `commands/note-forms.test.ts` "… exact whitelist". |
| 20  | Middle Scandicus note: Quilisma; Ctrl+Z (764–776)                                                                                                                                                                                                                                                     | Reused: `note-shapes.spec.ts` NS3 (Quilisma edit on the middle Scandicus note). Ctrl+Z in the panel: VC3.                                                                                                                                                                                                                        |
| 21  | Oversized lyric: score viewport scrolled; panel placed after `scrollBy(16, 0)` (777–798)                                                                                                                                                                                                              | VC7, with the same programmatic viewport scroll (a horizontal wheel over the fixed panel scrolls the panel). Stronger: the note must actually move left.                                                                                                                                                                         |
| 22  | A DOM click on the Punctum tool removes the panel (799–804)                                                                                                                                                                                                                                           | VC5, native click. Stronger: no field remains, nothing is written, and Select mode and reselection work.                                                                                                                                                                                                                         |
| 23  | Screenshots and `context-results.json`                                                                                                                                                                                                                                                                | **Removal A.**                                                                                                                                                                                                                                                                                                                   |

### Removals

- **A. Review screenshots, captured SVG/CSS and JSON reports.** The drivers
  wrote them to a temporary directory for human review; nothing compared
  them. Under the
  [verification artifact policy](../../testing.md#verification-artifact-policy)
  they are not golden images. The committed images and reports above remain
  the approved evidence; VE4, VE5 and VC1–VC8 assert the geometry
  numerically.

No other assertion is dropped.

### Browser support

| Browser  | Legacy drivers   | Playwright specs                                               |
| -------- | ---------------- | -------------------------------------------------------------- |
| Chromium | supported (CDP)  | supported                                                      |
| Firefox  | supported (BiDi) | supported; VC8 (pinch zoom) skipped, as in the driver (no CDP) |

**Playwright Firefox automation limit.** In Playwright 1.65.1's Firefox, a
`locator.evaluateAll` on a role locator scoped to the properties group,
followed by another role query in that group, crashes the content process
every time (isolated with the app idle between the two calls). VC1 checks the
field order with one assertion per field instead. This is not app behaviour.

### M2.12B checkpoint results and negative controls

Both ports ran against the same production code (`132f5f3`; M2.12B changes
only tests and documentation). The specs are at `631c18c`. Playwright
1.65.1, Node 24.12.0, Linux x64.

- Legacy drivers (runner), at `132f5f3` and again at `631c18c`:
  `vertical-episemata` passed in Chromium (17.4 s) and Firefox (21.8 s);
  `vertical-episemata-context` passed in Chromium (23.2 s) and Firefox
  (28.1 s).
- `vertical-episemata.spec.ts`: 17 tests per browser at the checkpoint (19
  after the VE6 review correction below);
  `vertical-episemata-context.spec.ts`: 13 per browser (VC8 skipped in
  Firefox). At `631c18c`: 59 passed, 1 skipped.
- `--repeat-each=10`, both specs, both browsers: **570 passed, 10 skipped
  (VC8 in Firefox), 0 failed, 0 flaky** (4.4 min), on the revision before VC6
  gained its seven-kind Form lists; VC6 alone then ran 20 of 20 (×10, both
  browsers).
- `npm run format:check`, `npm run lint`, `npm test` (119 files, 2,719
  tests), `npm run build`, `git diff --check` and `npm run
test:verify-runner` (28 tests): passed.

Negative controls: each was a temporary production change, run against the
named tests in Chromium, then discarded with `git checkout` (verified clean).

| Control (temporary change)                                                                                | Detected by                          | Result       |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------ |
| Staff exclusion band ±1 instead of ±4 units (`layout/note-modifiers.ts`)                                  | VE4 (signed and dense, both widths)  | 4 failed     |
| No screen phase alignment (`rendering/vertical-episema-rasterization.ts`, shift 0)                        | VE5 (left edge on the device grid)   | 3 failed     |
| Screen shift doubled, up to a whole physical pixel (same file)                                            | VE5 (at most half a physical pixel)  | 3 failed     |
| The screen translation rule applied to every ink rect (`App.css`, `.score__ink > rect`)                   | VE5 (no other ink is translated)     | 3 failed     |
| Shift+Tab from the first field no longer returns to the note (`NoteContextToolbar.tsx`)                   | VC2 (both widths)                    | 2 failed     |
| The panel shown during placement (`ChantEditor.tsx`, `noteToolbarAvailable` without `noteToolbarAllowed`) | VC5 (both widths)                    | 2 failed     |
| The panel overlaps its note (`position-note-toolbar.ts`, gap −12)                                         | VC1 (both widths)                    | 2 failed     |
| The panel offers only the first authorable form (`NoteContextToolbar.tsx`, `slice(0, 1)`)                 | VC6 (Punctum: no Punctum inclinatum) | 1 failed     |
| The panel's `keydown` no longer stops propagation (`NoteContextToolbar.tsx`)                              | VC2                                  | **2 passed** |

The last control is not detected, and that is correct: the notation
shortcuts are attached to the score's own controls, so a key from the
portaled panel never reaches them even without `stopPropagation`. That
call is defence in depth; VC2 asserts the behaviour (nothing written). A
further control that narrowed the domain whitelist (`domain/note-forms.ts`)
failed for an unrelated reason (a bundled example became invalid) and was
replaced by the UI-level form control above.

**VE6 review correction.** After owner review the v1/v2/v3 cache cases use
each version's own retained file (see row 11). The six affected tests (both
browsers) and the Vitest file pass. Control: widening the legacy note
whitelists to accept the sign failed the v1 and v3 cases in both suites; v2
still refused it through its separate draft check (`checkDraftModifiers`),
and widening that too failed all three. Discarded with `git checkout`. The
browser matrix and repeat runs were not repeated.

### Rasterization under Firefox CSS zoom (M2.12B review)

PR #143 found that Firefox's `getScreenCTM()` leaves an effective CSS `zoom`
out of the matrix's linear part. `use-vertical-episema-rasterization.ts`
reads the same matrix for each tick's parent and for the canvas edges, so a
discardable diagnostic (not committed) measured its result against painted
ground truth: each tick's client rect with and without its shift, on the
v4 comparison specimen (39 ticks), with CSS `zoom` on the root element as in
`css-zoom-toolbars.spec.ts`.

| Mode (viewport)                | Chromium: on grid / over ½ px / max | Firefox: on grid / over ½ px / max |
| ------------------------------ | ----------------------------------- | ---------------------------------- |
| No zoom (480)                  | 39 / 0 / 0.45 px                    | 39 / 0 / 0.48 px                   |
| 150 % page zoom (320, DPR 1.5) | 39 / 0 / 0.49 px                    | 39 / 0 / 0.47 px                   |
| CSS zoom 1.25 (1024)           | 36 / 0 / 0.50 px                    | **7 / 5 / 0.60 px**                |
| CSS zoom 1.5 (480)             | 31 / 0 / 0.49 px                    | **17 / 17 / 0.73 px**              |
| CSS zoom 0.8 (1440)            | 39 / 0 / 0.45 px                    | **0 / 0 / 0.37 px**                |

"On grid" counts ticks whose painted left edge is within 0.05 device px of
the grid. Chromium left 3 (1.25) and 9 (1.5) ticks unshifted, consistent
with the adapter's clip-edge fallback in a horizontally scrolled score; those
ticks were not inspected individually. At 150 % the tick parent's reported `a` was 0.398
against a painted 0.611 units-to-px. In Firefox under CSS zoom the adapter
therefore misses the grid it aims for, and above zoom 1 it can exceed ADR
0020's half-physical-pixel bound (up to about zoom × ½ px). Its 1.5-unit cap
is in layout units and still holds, so the two-unit obstacle clearance is
not at risk. The canvas-edge clip check uses the same matrix. Canonical
geometry, hit testing, documents and print are unaffected. Chromium, Firefox
without CSS zoom, and browser (page) zoom are correct.

This was reported for an owner decision rather than fixed here. **Resolved**
by PR #147 (issue #146, merged at `ed071c4`), which reads each tick's matrix
through `paintedScreenMatrix` and scales the score viewport's own-pixel clip
edges by its zoom. Its regression,
[`tests/e2e/vertical-episema-css-zoom.spec.ts`](../../../tests/e2e/vertical-episema-css-zoom.spec.ts),
protects ADR 0020 under CSS zoom in Chromium and Firefox: on this v4
specimen at no zoom, 80 %, 125 % and 150 % CSS zoom (also at 320px) and
150 % page zoom, measured from painted client rects only. Division of labour:
that spec owns CSS and page zoom; VE5 owns ordinary screen rasterization
(1440px, 320px), device pixel ratio 2, scrolling, canonical geometry, print
and the document. Neither repeats the other's matrix.

### M2.12B closeout

After the owner's review, the closeout merged `master` (`ed071c4`, with PR
#147) into the branch with a merge commit, removed both drivers from the
runner manifest, deleted both scripts, and otherwise changed only test
comments and documentation (spec headers mark the drivers retired; VE5's
comment points to the CSS-zoom spec). The runner keeps 6 drivers (12
runnable pairs, all preview, none unsupported); the legacy smoke preset stays
`audio-playback` and hosted smoke stays at 10 tests per browser. The
checkpoint's same-revision comparisons, repeat runs and negative controls
above are reused. After the merge, both M2.12B specs and the CSS-zoom spec
ran together in Chromium and Firefox: 75 passed, 1 skipped (VC8 in Firefox),
0 failed (VE 19, VC 13 with VC8 skipped in Firefox, CSS zoom 6, per
browser). The remaining results are in the M2.12B pull request.
`raster-browser-check.mjs`, `weight-browser-check.mjs`,
`render-comparison.mjs`, `render-weight-board.mjs`, `save-raster-evidence.py`
and all committed evidence stayed for the M2.16 audit (the scripts were then
deleted; the evidence stays); `render-comparison.mjs`
now needs the rendered-score JSON from the recovered `browser-check.mjs`.

## Retired pixel-coverage sweep (M2.16)

On 2026-12-05 the [M2.16 audit](../../plans/playwright-m2-diagnostic-audit.md) deleted `raster-browser-check.mjs`,
`weight-browser-check.mjs`, `render-weight-board.mjs`,
`save-raster-evidence.py` and `render-comparison.mjs`. The measurements,
screenshots, PDFs and boards above stay unchanged; they were measured on
their own recorded revisions, not on the current one.

**Intentional coverage reduction.** The raster workflow measured the
**outcome** in screenshot pixels: each tick's peak and integrated
center-row coverage, and their spread across phases, widths, SVG sizes and
device pixel ratios. That pixel-coverage sweep is retired, not reproduced in
full. The maintained checks assert the **specified behaviour** from painted
client rectangles instead: VE5 in
[`vertical-episemata.spec.ts`](../../../tests/e2e/vertical-episemata.spec.ts)
(screen alignment to the device grid, the half-pixel and 1.5-unit caps, only
ticks translated, scrolling, device pixel ratio 2, print and canonical
geometry), [`vertical-episema-css-zoom.spec.ts`](../../../tests/e2e/vertical-episema-css-zoom.spec.ts)
(CSS and page zoom) and the pure phase tests. The M2.12B negative controls
above show VE5 detecting a missing, doubled or misapplied shift.

**Last run.** During the audit, at `140a29e` (2026-12-05), the raster driver
ran once in a disposable headless Chromium (no Firefox) against a current
production preview. Seven of its eight configurations passed. The `svg-2x`
configuration (SVG 1440 px in a 1440 px window) failed its uniformity
assertion with peak coverage from 0.009 to 1.0; the weight driver showed the
same outlier. Its screenshot shows the score scrolling horizontally inside
the editor column, so a tick at or near the score viewport's clip edge may
have passed the script's visibility filter. This is a **suspected
harness/layout interaction; its exact cause was not established**. It is
neither a confirmed product defect nor a proven harness fault.

A future change that needs pixel-level tick evidence should add a focused,
maintained Playwright diagnostic rather than recover these scripts.
