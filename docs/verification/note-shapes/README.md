# Stage 8B reference investigation — historical, decisions resolved

2026-11-09. Branch `feat/stage-8b-note-shapes`, target `master`.
ADR 0019 remains Accepted. This investigation does not reopen its choice of
optional note forms, seven semantic kinds, one-click tools or native v3.
This is the retained historical investigation, not the current implementation status.
The owner resolved both questions after reviewing PR #65: independent quilisma-pes
is allowed without context validation, and Scandicus uses the traditional connected
construction. See [the implementation record](implementation.md) for current work.
The original evidence and options below are retained unchanged as research history.

> **M2.16 (2026-12-05).** `render-comparison.mjs`, `storage-review.mjs`, `storage-review-server.mjs` were deleted as superseded ([diagnostic-script audit](../../plans/playwright-m2-diagnostic-audit.md)). Commands and results below that use them are historical; recover with `git show 140a29e:docs/verification/note-shapes/render-comparison.mjs` and `git show 140a29e:docs/verification/note-shapes/storage-review.mjs` and `git show 140a29e:docs/verification/note-shapes/storage-review-server.mjs`. Their committed boards and storage results stay.

## Stop condition encountered

The plan explicitly requires stopping for questionable historical conventions
and for materially conflicting reference contours. Two points need an owner
decision before finalizing the quilisma implementation:

1. **An independent two-note figure versus a component of a larger passage.**
   The traditional _Liber Usualis_ discussion says a quilisma is
   “always preceded and followed by one or several notes” (printed p. xxv,
   PDF page 25). Its preceding-note discussion and table put the quilisma
   inside longer passages. Gregorio nevertheless renders `gwh`, including as
   the first pitched figure. This confirms a renderable quilisma-pes glyph;
   it does not by itself establish the historical usage of an unpreceded
   quilisma. The approved lower-note Podatus form can currently be inserted
   at the beginning of a blank score, or become unpreceded through deletion
   of the preceding neume. The plan does not specify whether this is an
   intentional editorial allowance or whether musical context must constrain
   it. No new context restriction has been silently added.
2. **Connection of the preceding note.** Actual Gregorio output for `fgwh`,
   `dfwh` and `dgwi` is a separate initial punctum followed by a connected
   quilisma-pes. The printed table's first three-pitch example appears to
   join the initial pitch to the middle quilisma and then the terminal.
   Gregorio fusion probes demonstrate that explicit syntax can alter spacing
   and contact; they do not establish one universal historical construction.
   The plan requests a connected rising group and excludes generic fusion
   and authored cuts. A fixed, context-derived construction could still fit
   ADR 0019, but choosing the source profile should be explicit.

These are research questions about usage and contour, not proof that the
accepted semantic matrix is impossible or historically invalid everywhere.
The printed source describes its own performance/notation tradition; it is
not a universal prohibition across chant sources. No rhythm or playback
interpretation from that source is proposed for the app.

## Rendered evidence

![Actual Gregorio output followed by traditional table and discussion](quilisma-reference-comparison.png)

- [Actual Gregorio sheet](gregorio-reference.png): square, virga, neutral
  inclinatum, close/wide quilisma-pes, and middle-quilisma three-note cases.
- [Connection probes](gregorio-connections.png): ordinary/fused close/wide
  three-note figures; four-pitch investigation; leading and preceded pes.
  Four pitches and fusion are research probes, not proposed product scope.
- [Printed table excerpt](traditional-quilisma-table.png): printed p. xxij,
  PDF page 22. The five examples include preceding and following pitches.
- [Printed discussion excerpt](traditional-quilisma-discussion.png): printed
  p. xxv, PDF page 25, paragraph 13.

The two-note glyph itself has a pitched jagged lower member, a right-side
ascending connection and a square terminal. Wider intervals lengthen the shaft.
Virga's right queue and the neutral upright inclinatum agree qualitatively
with the proposed families. The existing approved Climacus has deliberately
oblique descending heads; it should not be redrawn as the neutral standalone
form. Existing application glyphs have not been changed.

## Sources and reproduction

Primary references:

- [Gregorio fundamentals](https://gregorio-project.github.io/gabc/)
- [Gregorio inclined forms](https://gregorio-project.github.io/tips/inclinatum.html)
- [Gregorio advanced grouping/fusion](https://gregorio-project.github.io/gabc/details.html)
- [Worked traditional Kyrie comparison](https://gregorio-project.github.io/tutorial/tutorial-gabc-file-01.html)
- [LilyPond Gregorian notation](https://lilypond.org/doc/v2.24/Documentation/notation/typesetting-gregorian-chant)
- [_Liber Usualis_ scan](https://archive.org/download/TheLiberUsualis1961/liberusualis.pdf),
  same Archive.org source already used by the repository's clef refinement.
  The item is named 1961; PDF metadata differs. Page references above identify
  both printed and PDF locations. Small excerpts are retained for review.

The included GABC, generated `.gtex`, and TeX wrappers record actual Gregorio
6.0.0 output using Greciliae. In particular `cases.gtex` names
`QuilismaPesOneNothing`, `QuilismaPesFourNothing`, and the separate punctum
and upper-pair components of the three-pitch examples. No font or traced
outline is introduced into production code.

From a temporary directory containing the source files and a working
GregorioTeX/LuaLaTeX installation:

```sh
gregorio -o cases.gtex cases.gabc
lualatex --interaction=nonstopmode comparison.tex
lualatex --interaction=nonstopmode comparison.tex
pdftoppm -scale-to 1700 -png -singlefile comparison.pdf gregorio-reference
gregorio -o connection-probes.gtex connection-probes.gabc
lualatex --interaction=nonstopmode connections.tex
lualatex --interaction=nonstopmode connections.tex
pdftoppm -scale-to 1700 -png -singlefile connections.pdf gregorio-connections
pdftoppm -f 22 -l 22 -scale-to 1800 -png -singlefile liberusualis.pdf traditional-table
pdftoppm -f 25 -l 25 -scale-to 1800 -png -singlefile liberusualis.pdf traditional-discussion
```

In this session missing TeX packages were supplied by the already extracted
`/tmp/chant-custos-tex/usr/share/texlive/texmf-dist` tree via `TEXMFHOME`,
with `TEXMFVAR=/tmp/chant-custos-tex-cache`. Both reference scores were
compiled twice successfully and the resulting PNGs visually inspected.

## Options for resumption

- **Keep the accepted matrix unrestricted.** Treat quilisma-pes as an authored
  component that may occur without a preceding note in this product profile.
  Explicitly record the editorial allowance and select a fixed three-note
  rendering: Gregorio's separate initial punctum, or a sourced traditional
  connected construction. Neither choice needs a new neume kind or a
  persisted fusion flag.
- **Require preceding musical context for quilisma-pes.** Specify which contexts
  qualify (same syllable, ascending preceding pitch, clef/division boundaries),
  then agree on insertion/deletion/import behavior. This extends validation
  beyond the accepted within-neume matrix and requires a plan/ADR amendment
  before implementation.
- **Defer the two-note form pending further source evidence.** Retain Virga,
  Inclinatum and middle-Scandicus scope only after an explicit milestone change.

## Manual decision checklist

- [ ] Decide whether leading/unpreceded quilisma-pes is intentionally allowed.
- [ ] Choose the three-note connection profile using the actual rendered cases.
- [ ] If context restrictions are desired, define their editing/import behavior.
- [ ] Update the committed plan with the decision without reopening unrelated
      accepted semantic choices.
- [ ] Resume implementation, then run the full Stage 8B acceptance matrix,
      native v1/v2/v3 and recovery checks, actual Chromium/Firefox production
      subpath drivers, and before/after editor comparisons.

## Verification and delivery status

Provisional application edits were removed after the stop condition. They were
not committed or pushed. A provisional build failed on an unfinished import and
provisional tests failed; neither is claimed as Stage 8B verification.

After restoring the application exactly to branch HEAD:

- `npm run lint`: passed.
- `npm test`: 69 files, 1360 tests passed.
- `npm run build`: passed.
- `git diff --check`: passed.
- `npm run format:check`: reports pre-existing formatting in Accepted ADR 0019
  and the committed Stage 8B plan. Those owner-authored files are unchanged.

These are baseline checks only. No Stage 8B browser verification, v3 migration,
editor comparison or implementation acceptance has occurred. Foreground/manual
acceptance remains pending. At this historical stop checkpoint the plan remained Planned, not Completed.
The subsequent implementation status is recorded separately.

## Playwright migration (M2.12A)

Status: **retired.** The owner accepted this crosswalk and authorized the
retirement on 2026-12-01 after reviewing the checkpoint at `bb21af3`. The
driver was removed from the runner manifest and deleted; this record, its
fixtures and its evidence stay. Under the
[M2 plan](../../plans/playwright-m2-migration.md), each scenario in
`browser-check.mjs` maps below to a test in
[`tests/e2e/note-shapes.spec.ts`](../../../tests/e2e/note-shapes.spec.ts), to
another existing spec, to Vitest, or to a justified removal. The spec runs on
the production preview in **Chromium and Firefox**, as the driver did. It
reuses `palette.ts` (`hydrate`, `staffPoint`, `primary`, `clickNote`,
`property`), `preview-document.ts` and `score.ts`, including the new
`scorePlacement`/`expectUnmoved` helpers shared with the note-modifiers spec.
`storage-review.mjs` is not a manifest driver and is out of scope; the M2.13
cross-build decision owns it.

**Input methods.** As for note-modifiers: `selectOption` instead of
synthetic `change` events, real confirmations and downloads, and files set on
the real input. Placement uses native `page.mouse` hover and press at a staff
point from `staffPoint`, which centres it in the window and asserts that the
score is the hit target (the issue #123 lesson). `page.evaluate` only seeds
the cache and reads painted geometry (`getBBox`, `isPointInFill`, path data).

**Expected values.** Painted extents come from
[engraving metrics, "Authored forms (Stage 8B)"](../../engraving-metrics.md#authored-forms-stage-8b)
and "Project units" (six-unit hit padding). The first figure's left ink edge
is 150 − 6 = 144, from the
[layout guide](../../layout-and-rendering.md) (first nominal anchor x = 150,
six-unit first bearing). Form choices come from
[ADR 0019](../../adrs/0019-authored-note-forms-and-neume-contours.md) and
the [editor interactions guide](../../editor-interactions.md#authored-forms-and-placement-stage-8b).

Spec tests (both browsers):

- **NS1** "the version-1 baseline / version-2 conventional cases: loading
  writes nothing, the first Form edit writes version 10 with every other
  value kept, refresh restores it, and importing the original file restores
  it unchanged" (two tests)
- **NS2** "Virga / Punctum inclinatum / Quilisma Podatus / Quilisma
  Scandicus: one staff click commits the complete figure and form matching
  its ghost; Undo, Redo and refresh are exact; I inserts the remembered form"
  (four tests)
- **NS3** "contextual Form editing at 1440px / 320px › selecting authored and
  default notes never moves the score; Form changes keep mora and episema;
  ineligible notes disable Form" (two tests)
- **NS4** "Export writes the edited forms and marks, and importing that
  download restores them"
- **NS5** "imports with a future version or a form on an unsupported note are
  rejected and keep the cache"
- **NS6** "a withdrawn draft-version-2 cache is not overwritten by a Virga
  placement, and its original bytes stay recoverable"
- **NS7** "a Form edit after another tab replaced the cache is not written
  over it"
- **NS8** "each authored form paints its documented extent; every painted
  point belongs to exactly one note target; both rising shafts contain ink"

| #   | Legacy scenario (lines)                                                                                                                                                           | Coverage                                                                                                                                                                                                                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | v1 baseline and v2 conventional cases: hydration leaves the bytes; first note Form (Virga or Quilisma) saves v10 with everything else kept; refresh; re-import restores (386–405) | NS1. The note is selected by a native click instead of focus + Enter; the accessible name is checked too. Exact readers: `commands/note-forms.test.ts` "exact versioned readers and guarded upgrade".                                                                                       |
| 2   | Each of the four tools: figure chosen before the click, tool pressed, hover ghost has paths, one click inserts one neume of the right kind and form with no syllables (406–433)   | NS2.                                                                                                                                                                                                                                                                                        |
| 3   | The committed ink's path commands equal the ghost's up to translation (434–438)                                                                                                   | NS2, the same ink-local path comparison (−0 normalised to 0). The shared `placeAt` helper checks only size and top, so this stays local.                                                                                                                                                    |
| 4   | The first figure's ink starts at x = 144, Inclinatum included (439–445)                                                                                                           | NS2, with 144 derived from the documented anchor and bearing.                                                                                                                                                                                                                               |
| 5   | "<Label> added." announcement and the note's accessible form name (446–465)                                                                                                       | NS2.                                                                                                                                                                                                                                                                                        |
| 6   | Select, toolbar Undo (0 neumes), Redo (same document), refresh (same document) (466–474)                                                                                          | NS2.                                                                                                                                                                                                                                                                                        |
| 7   | Re-choose the figure, re-arm the tool ("Placing <Label>."), I inserts the remembered kind and form (475–499)                                                                      | NS2.                                                                                                                                                                                                                                                                                        |
| 8   | Default specimen hydrated, then the authored specimen imported exactly (500–507)                                                                                                  | NS3 (each width).                                                                                                                                                                                                                                                                           |
| 9   | At 1440/320: keyboard selection of seven notes and deselection leave the score's y, width and height unchanged; page contained (509–545)                                          | NS3, within the 0.1 px Stage 8A tolerance (Firefox differs from the stored value by 8 × 10⁻⁶ px after adding a fractional scroll offset). Stronger: score x and the first ink y as well.                                                                                                    |
| 10  | Middle Scandicus Form options are Default/Quilisma; episema On, Final two, Form Default keeps both marks; Form Quilisma restores (546–562)                                        | NS3. Pure: `note-forms.test.ts` "preserves all signs, identities, pitches, kind and lyrics across form/move/history".                                                                                                                                                                       |
| 11  | Export at 1440 equals the saved file; importing it restores (563–578)                                                                                                             | NS4, with a real download instead of a Blob stub.                                                                                                                                                                                                                                           |
| 12  | Form is disabled on the lower Scandicus note and on a Climacus note (580–590)                                                                                                     | NS3. Stronger: the disabled control's description "No alternate form for this note.". Whitelist: `note-forms.test.ts` "… exact whitelist".                                                                                                                                                  |
| 13  | ArrowDown on the `[2,3,4]` terminal is refused, with no form error (591–599)                                                                                                      | NS3. Focus stays on the note. Pure: `state/note-form-feedback.test.ts` "does not blame a form for an invalid pitch contour …".                                                                                                                                                              |
| 14  | Delete of that terminal is refused with "Edit rejected" and the score unchanged (600–606)                                                                                         | NS3. Stronger: the alert is inside the Selected note properties group (the documented placement), and history is kept. Branches: `note-forms.test.ts` "rejects invalid surviving forms on every relevant deletion branch …".                                                                |
| 15  | I then inserts a neume and clears the stale error; toolbar Undo restores (607–619)                                                                                                | NS3.                                                                                                                                                                                                                                                                                        |
| 16  | ArrowUp moves the Virga to position 4 (620–622)                                                                                                                                   | NS3. Stronger: the form is kept.                                                                                                                                                                                                                                                            |
| 17  | Imports with version 11, or a quilisma on a Punctum, leave the cache (625–647)                                                                                                    | NS5. Stronger: the import alert. Generic rejection classes: `local-persistence.spec.ts` "rejected imports keep the cache, the score and the undo history …". Pure: `note-forms.test.ts` "rejects forms in exact v1/v2, form/context mismatch in v3 and future versions".                    |
| 18  | Draft-v2 cache: a Virga placement does not write; the cached-source download is offered (648–662)                                                                                 | NS6. Stronger: the placement's announcement proves the edit happened.                                                                                                                                                                                                                       |
| 19  | Another tab's write: a Form edit does not overwrite it; status names another tab (663–670)                                                                                        | NS7. The general workflow, with a real second tab and Load cached score: `local-persistence.spec.ts` "a write from another tab is detected …".                                                                                                                                              |
| 20  | Ink extents of the first eight specimen neumes within 0.02 of the declared metrics; every painted sample owned by exactly one target; both rising shafts filled (671–736)         | NS8, unchanged method (per-system staff lines). Its x is the first target's left edge plus the documented six-unit hit padding, as in the driver; the rest is from the documented metrics. Pure: `layout/authored-forms.test.ts` "connected quilisma (…): measured ink, targets and signs". |
| 21  | Screenshots, `rendered-score.json`, `rendered-defaults.json` and `ink-measurements.json` (243–262 and every `snapshot`)                                                           | **Removal A**.                                                                                                                                                                                                                                                                              |

Reused, not duplicated: `extended-scandicus-climacus.spec.ts` places the
quilismatic Scandicus on a tall multi-system score, and `editor-toolbar.spec.ts`
checks that the Quilisma figure select arms Quilisma and remembers it.

### Removals

- **A. Review screenshots and captured files.** The driver wrote them to a
  temporary directory for human review; nothing compared them. The committed
  images in this record and in [implementation.md](implementation.md) remain
  the approved evidence, and NS2, NS3 and NS8 assert the geometry
  numerically.

No other assertion is dropped.

### Browser support

| Browser  | Legacy driver    | Playwright spec |
| -------- | ---------------- | --------------- |
| Chromium | supported (CDP)  | supported       |
| Firefox  | supported (BiDi) | supported       |

No browser-specific skip or expected failure was needed.

### M2.12A checkpoint results and negative controls

Both ports ran against the same production code (`af2c413`; M2.12A changes
only tests and documentation). Playwright 1.65.1, Node 24.12.0, Linux x64.

- Legacy drivers (runner, `af2c413`): `note-shapes` passed in Chromium
  (15.6 s) and Firefox (19.9 s). `note-modifiers` passed in Firefox
  (21.4 s). In Chromium it passed 2 of 6 runs. Every failure was the issue
  #123 signature: `TypeError: Cannot read properties of null (reading
'text')` from the driver's `window.exported` read after its stale-
  coordinate click (see
  [the #123 record](../issue-123/README.md)). Every assertion before that
  point passed in all six runs.
- `note-modifiers.spec.ts`: 18 tests per browser; `note-shapes.spec.ts`: 13
  per browser; all pass in Chromium and Firefox.
- `--repeat-each=10`, both specs, both browsers: **620 expected results, 0
  unexpected, 0 flaky** (3.5 min), at the spec commit `cafa7a1`; an earlier run before the final NM7 edit gave the same result.
- `npm run format:check`, `npm run lint`, `npm test` (119 files, 2,719
  tests), `npm run build`, `git diff --check` and `npm run
test:verify-runner` (28 tests): passed.

Negative controls: each was a temporary production change, run against the
named tests in Chromium, then discarded with `git checkout` (verified clean).

| Control (temporary change)                                                                                     | Detected by                          | Result   |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------ | -------- |
| Single mora one unit further right (`layout/note-modifiers.ts`, `anchorX + 12`)                                | NM8                                  | 1 failed |
| No quilisma on the middle Scandicus note (`domain/note-forms.ts`)                                              | NS2 (Quilisma Scandicus), NS3 (1440) | 2 failed |
| The quilisma first-note target ends at x + 10 instead of x + 18 (`layout/neumes/authored-forms.ts`)            | NS8 (unowned painted points)         | 1 failed |
| Selecting a note pushes the score down 4 px (`App.css`, `body:has(svg.score [aria-pressed="true"]) svg.score`) | NS3 (1440), NM2 (1440)               | 2 failed |

### M2.12A closeout

After the owner's review, the closeout removed both drivers from the runner
manifest, deleted both `browser-check.mjs` scripts, and changed only test
comments and documentation otherwise (the note-shapes spec's crosswalk
reference now points here). The runner keeps 8 drivers (16 runnable pairs,
all preview, none unsupported); the legacy smoke preset stays
`audio-playback` and hosted smoke stays at 10 tests per browser. The
checkpoint evidence above is reused. The closeout ran only the runner tests,
the standard static gate and one full Playwright suite; results are in the
M2.12A pull request. `storage-review.mjs`, `storage-review-server.mjs` and
`render-comparison.mjs` stay (M2.13 and the M2.16 audit); the board now needs
a `rendered-score.json` from the recovered driver.

## Cross-build decision (M2.13)

M2.13 dropped automated historical-build testing by owner decision; see the
[b-accidentals cross-build decision](../b-accidentals/README.md#cross-build-compatibility-decision-m213),
which lists what stays tested and the documented limitation.
`storage-review.mjs` and `storage-review-server.mjs` were kept unchanged and
outside the runner for the M2.16 diagnostic-script audit, which deleted them
on 2026-12-05 (see the note at the top). They are no longer a required regression check. Their
current-build checks (two-tab conflicts, immediate refresh, injected write
failure) have close equivalents in `local-persistence.spec.ts` and
`browser-document.test.ts`; their extreme-pitch probe is a separate
investigation.
