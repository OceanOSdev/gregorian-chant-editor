# Audit: Playwright M2.16 — diagnostic-script dispositions

Branch: `docs/playwright-m2-16-diagnostic-audit`
Target: `master` (audited at `140a29e`, the M2.15B merge)
Status: **Accepted.** The owner approved the dispositions at `baa276e`
(2026-12-05), with refinements, and accepted the implementation at
`63cdffd`. The audit
below is the reviewed text, kept as written; it describes the scripts as they
were at `140a29e`. Parent plan:
[M2 migration, M2.16](playwright-m2-migration.md#m216-diagnostic-script-audit),
which records the outcome.

Owner refinements applied in the implementation:

- D2 is accepted: P1–P5 are retained in place as reference provenance and
  indexed in the [verification README](../verification/README.md#reference-provenance-generators).
- G3 was rewritten rather than only relocated
  ([usage](../../scripts/verification/README.md#geometry-baselinemjs)). It
  needs an explicit baseline ref and compares committed revisions only, both
  in disposable worktrees. It enumerates every kind and liquescent variant
  through `geometryKindFor`, reports per kind (including kinds the baseline
  cannot compare), and type-checks its enumeration against the candidate.
- The tool compares hashes of serialized geometry, so "byte-identical" below
  means identical serialized-geometry hashes (see its
  [usage](../../scripts/verification/README.md#geometry-baselinemjs)).
- The two coverage reductions are recorded in their records (vertical
  episemata and word composition). The `svg-2x` result is recorded as a
  suspected harness/layout interaction whose cause was not established.

## Summary

Every executable file under `docs/verification/` outside the runner and the
two audio drivers was audited: 28 runnable scripts or script modules, plus six
TypeScript source modules and four HTML files that look like tools but are
fixtures or outputs. Beyond the scripts the plan names, the audit adds
`five-note-baseline.mjs`, the sixth comparison board
(`note-modifiers/conventional/render-comparison.mjs`), and eight more
generators found in the same directories (O1–O3 and P1–P5 below).

Proposed dispositions:

| Disposition                         | Count | Scripts                                                                                                                                                                                                                                                                                      |
| ----------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Keep and relocate**               | 1     | `compound-directional-neumes/existing-geometry-baseline.mjs` → `scripts/verification/geometry-baseline.mjs`, with its neume family list updated to every current kind                                                                                                                        |
| **Delete as superseded**            | 22    | 3 historical drivers, 6 comparison boards, 5 vertical-episemata raster/weight tools, 2 storage-review files, 2 three-/five-note baselines, 2 word-composition/grouping review modules, the clef refinement comparison, the Porrectus mora ownership specimens, the liquescent geometry sheet |
| **Retain in place as provenance** ⚠ | 5     | Gregorio/TeX and Python generators that rebuild committed reference evidence from committed sources and never load the application                                                                                                                                                           |

⚠ The third row is **not** one of the plan's two classifications. See
[decision D2](#d2-provenance-generators-a-third-disposition). If the owner
prefers a strict two-way split, the fallback is **delete** for all five.

Nothing that Vitest or Playwright imports is proposed for deletion. All six
`.ts` modules stay where they are. Committed evidence and records (Markdown,
PNG, PDF, JSON, GABC, TeX, SVG, HTML) stay. `placement/browser-fixture.html`,
`runner/vite-server.mjs`, both audio drivers, their manifest entries and the
`smoke` preset are untouched; they belong to M2.17.

## Method

- Inventory: `find docs/verification -type f` for `.mjs`, `.js`, `.ts`, `.py`,
  `.sh`, `.html` and `.cjs`, excluding `runner/` and `audio-playback/`.
- References: `git grep` over `src/`, `tests/`, configuration, `package.json`,
  `.github/` and the guides, for each script name and for `docs/verification`
  imports. Retired drivers were read at their deletion commit's parent
  (`git show <sha>^:<path>`) to find which ones produced the boards' inputs.
- Safe execution, 2026-12-05, Node 24.12.0, Linux x64:
  - Pure Node/Python/Gregorio tools ran in a **disposable detached worktree**
    of `140a29e` under the session scratch directory, with `TMPDIR` pointed
    there and `node_modules` symlinked. The worktree was removed afterwards
    (`git worktree list` shows only the main checkout). Files the tools
    rewrote were compared with the committed copies and then discarded.
  - The two vertical-episemata browser tools ran once, in Chromium only, in a
    disposable headless profile (Playwright's bundled Chromium 1255, CDP on a
    private port) against a `vite preview` of a production build written to
    the scratch directory. No Firefox run, no owner profile, no real storage.
    Browser and server were stopped afterwards.
  - Nothing was run that needs a historical build, a network download, a TeX
    build, or a retired driver's output.
- Gregorio 6.0.0, LuaLaTeX, Poppler `pdftoppm` and ImageMagick 6
  (`convert`, `identify`, `montage`) are installed locally; none is a
  `package.json` dependency.

## Active imports and executable dependencies

### Imported by maintained tests (stay in place)

| Module                                            | Importer                                                                       | Notes                                        |
| ------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------- |
| `word-composition/corpus.ts`                      | `src/editor/layout/word-corpus.test.ts`                                        | Corpus of 8 entries × 5 arrangements         |
| `word-composition/et-lux.ts`                      | `word-corpus.test.ts`, `et-lux.test.ts`, `intra-syllable-grouping/fixtures.ts` |                                              |
| `word-composition/auditione.ts`                   | `word-corpus.test.ts`                                                          |                                              |
| `word-composition/inspect-corpus.ts`              | `word-corpus.test.ts`                                                          | Pure invariant checker                       |
| `word-composition/assert-rendered-corpus.ts`      | `src/editor/layout/rendered-continuations.test.ts`                             | Pure DOM-shaped assertion, tested directly   |
| `intra-syllable-grouping/fixtures.ts`             | `src/editor/layout/intra-syllable-spacing.test.ts`                             |                                              |
| `climacus-porrectus/specimen-recipes.json` (data) | `src/editor/layout/climacus-porrectus-geometry.test.ts` (approved oracle)      | Written by `make-specimens.py`; see P1 below |
| `placement/browser-fixture.html` (fixture)        | `playwright.config.ts`, `tests/e2e/helpers/dev-fixture.ts`                     | M2.17 relocates it                           |
| `runner/vite-server.mjs`                          | `playwright.config.ts`                                                         | M2.17 relocates it                           |

`tsconfig.app.json` includes only `src`, so these `.ts` modules are type-checked
through their test importers. Other `docs/verification` imports from `src/` and
`tests/e2e/` are JSON fixtures, which are evidence and out of scope.

### Callers of the audited scripts

No audited script is imported or invoked by `src/`, `tests/`, `package.json`,
`playwright.config.ts`, `vite.config.ts` or CI. The remaining references are:

- `corpus-browser.mjs` → `assert-rendered-corpus.ts`, `corpus.ts`,
  `inspect-corpus.ts`, `et-lux.ts`, `auditione.ts` (browser-side dynamic
  imports through the dev server). Its only caller, the `word-composition`
  driver, was deleted in M2.10B (`8d12c28`).
- `browser-review.mjs` → `fixtures.ts`. Same sole caller, same retirement.
- `existing-geometry-baseline.mjs` and `render-editor-geometry.mjs` mention
  `three-note-baseline.mjs` / `existing-geometry-baseline.mjs` only in comments.
- `runner/test/selection.node-test.mjs` (line 232) has a regex asserting the
  manifest never lists `render-|raster|weight|storage-review|baseline|corpus|
lyric-anchors|syllables/|placement/` scripts. It does not import them;
  deleting them does not affect it.
- Guides and records link to them (listed under
  [documentation changes](#documentation-changes-m216)).

### Producers of the comparison boards' inputs

Every board reads output that only a retired driver wrote:

| Board                                               | Required input                                                 | Producer (retired)                                                    |
| --------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------- |
| `b-accidentals/render-comparison.mjs`               | Driver output directory with `<name>.json` captured SVG        | `b-accidentals/browser-check.mjs`, deleted in M2.13 (`14cefbd`)       |
| `note-modifiers/conventional/render-comparison.mjs` | `rendered-score.json`                                          | `note-modifiers/browser-check.mjs`, deleted in M2.12A (`297c99a`)     |
| `note-shapes/render-comparison.mjs`                 | `rendered-score.json` (and an optional "before" one)           | `note-shapes/browser-check.mjs`, deleted in M2.12A (`297c99a`)        |
| `pes-subpunctis/render-comparison.mjs`              | Driver output directory with `engraving-1440.png`              | `pes-subpunctis/browser-check.mjs`, deleted in M2.7 (`72b84ae`)       |
| `repeated-note-neumes/render-comparison.mjs`        | Driver output directory with `engraving-1440.png`              | `repeated-note-neumes/browser-check.mjs`, deleted in M2.7 (`72b84ae`) |
| `vertical-episemata/render-comparison.mjs`          | Signed and unsigned rendered JSON, optional Pater before/after | `vertical-episemata/browser-check.mjs`, deleted in M2.12B (`67d79a4`) |

No Playwright spec writes any of these files (`grep` for `rendered-score`,
`engraving-1440` and `testInfo.attach` finds only one unrelated scroll-trace
attachment in `audio-follow-along.spec.ts`). Regenerating any board needs a
retired driver recovered from Git, its custom CDP/BiDi transport and a manual
browser launch.

## Inventory and dispositions

Legend: **K** keep and relocate · **D** delete as superseded · **P** retain in
place as provenance (decision D2). "Runs now" means against `140a29e` without
restoring deleted drivers or old builds.

### Historical drivers

| #   | Script (lines)                          | Purpose and origin                                            | Callers | Runs now                                                                                                                                                                   | Inputs, outputs, dependencies                                   | Maintained coverage                                                                                                                                                                                                                                                                                                                                                                                                                    | Distinct future use                                                                          | Disp. |
| --- | --------------------------------------- | ------------------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----- |
| H1  | `lyric-anchors/browser-check.mjs` (107) | Stage 1 anchored-lyric driver (2026-10-29)                    | None    | **No.** Targets the removed `#new-syllable`/Add UI; recorded failing at line 48 in Stage 9A ([README](../verification/README.md#historical-drivers-deleted-in-m216)).      | Hard-coded CDP 9230 and dev 5173; no env overrides; dev fixture | Its one still-current scenario (anchored deletion, atomic Undo/Redo) was ported in Maintenance A and is now `continuous-lyrics.spec.ts` "deleting an anchored note removes its syllable atomically …". Creation, occupied protection and 320 px fit: `continuous-lyrics.spec.ts` sequential entry and input-fit tests; `lyric-anchors.test.ts`.                                                                                        | None. The README already calls it a "scenario inventory"; Git keeps it.                      | **D** |
| H2  | `syllables/browser-check.mjs` (502)     | Pre-anchor syllable strip (Add/Edit/Save/Cancel, roving keys) | None    | **No.** Fixtures lack `startsAtNeumeId`/`boundaryBefore`; controls removed ([README](../verification/syllables/README.md)).                                                | CDP via the historical `CHANT_CHROME_URL` (9250), dev 5173      | The interaction no longer exists. Current entry, focus, composition guards, draft recovery and fit: `continuous-lyrics.spec.ts`, `lyric-move.spec.ts`, `syllable-workflow.test.ts`, `lyric-anchors.test.ts`. The README records that the strip's roving keys and Save/Cancel "intentionally have no direct replacement".                                                                                                               | Its README suggests porting "scroll stress" ideas; that is a new test task, not this script. | **D** |
| H3  | `placement/browser-check.mjs` (879)     | PR #35 caret/ghost placement driver                           | None    | **No.** Unanchored fixtures, removed Active-syllable selector and `#lyric-syllable`, removed remote-insertion constraints ([README](../verification/placement/README.md)). | CDP via `CHANT_CHROME_URL`, `CHANT_EDITOR_URL`; dev fixture     | Ghost and commit parity, exact one-click placement, armed tools, Escape, later-system placement, painted targets: `divisions.spec.ts`, `compound-directional-neumes.spec.ts`, `liquescent-notation.spec.ts`, `note-shapes.spec.ts`, `dynamic-vertical-layout.spec.ts`, `lyric-spacing.spec.ts`, `pointer-conversion.spec.ts`, `clefs.spec.ts`; pure `graphical-placement-preview.test.ts`. Hosted `@smoke` includes palette placement. | Same as H2: ideas, not a runnable tool.                                                      | **D** |

Deleting H3 deletes **only** `browser-check.mjs`; `browser-fixture.html` in the
same folder stays for M2.17.

### Comparison boards

All six compose committed reference images with output of a retired driver
(see [producers](#producers-of-the-comparison-boards-inputs)). Four open their
own CDP page (default `127.0.0.1:9230`, override `CHANT_CHROMIUM_URL`) to
screenshot an HTML composition; three shell out to ImageMagick. All write
their boards **into their own record directory**, over committed evidence.

| #   | Script (lines)                                           | Feature                       | Runs now                                         | Dependencies     | Maintained coverage of the behaviour shown                                         | Disp. |
| --- | -------------------------------------------------------- | ----------------------------- | ------------------------------------------------ | ---------------- | ---------------------------------------------------------------------------------- | ----- |
| B1  | `b-accidentals/render-comparison.mjs` (203)              | Stage 8D accidental engraving | No: needs the retired driver's capture directory | CDP, ImageMagick | `b-accidentals.spec.ts`, `b-accidentals-acceptance.spec.ts`, `accidentals.test.ts` | **D** |
| B2  | `note-modifiers/conventional/render-comparison.mjs` (82) | Stage 8A conventional mora    | No: needs `rendered-score.json`                  | CDP              | `note-modifiers.spec.ts`, `note-modifiers.test.ts` (layout)                        | **D** |
| B3  | `note-shapes/render-comparison.mjs` (120)                | Stage 8B authored forms       | No: needs `rendered-score.json`                  | CDP              | `note-shapes.spec.ts`, `authored-forms.test.ts`                                    | **D** |
| B4  | `pes-subpunctis/render-comparison.mjs` (108)             | Stage 9B-1                    | No: needs `engraving-1440.png`                   | ImageMagick      | `pes-subpunctis.spec.ts`, `pes-subpunctis-geometry.test.ts`                        | **D** |
| B5  | `repeated-note-neumes/render-comparison.mjs` (88)        | Stage 9A                      | No: needs `engraving-1440.png`                   | ImageMagick      | `repeated-note-neumes.spec.ts`, `repeated-notes.test.ts`                           | **D** |
| B6  | `vertical-episemata/render-comparison.mjs` (155)         | Stage 8C vertical episema     | No: needs signed/unsigned rendered JSON          | CDP              | `vertical-episemata.spec.ts` VE4/VE5, `vertical-episema.test.ts`                   | **D** |

Reasoning: a board is a one-off owner-review artifact. Its value is the
committed PNG, which stays. The tool is not maintained: it has no producer for
its input, it hard-codes crop rectangles for one historical screenshot, and it
carries its own CDP client. None is a pass/fail check, so no regression
protection is lost. The `docs/verification/README.md` board row omits B2;
that gap disappears with the deletion. A future engraving review that needs a
board should compose current Playwright screenshots ad hoc (or in a new,
reviewed tool), not revive these.

### Vertical-episemata raster and weight tools

| #   | Script (lines)                   | Purpose                                                                                                                                                                                                                                            | Runs now                                                                                                                                                                                                                      | Dependencies                                                                                                 | Disp. |
| --- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----- |
| V1  | `raster-browser-check.mjs` (439) | Screen phase-alignment study ([rasterization record](../verification/vertical-episemata/rasterization.md)): screenshot center-row coverage of 24 isolated ticks over 8 widths/SVG sizes/DPRs; optional Pater long score, print PDF, rejected hints | **Partly.** On the current build in Chromium, all eight configurations ran and the first seven passed. `svg-2x` failed the uniformity assertion (peak coverage 0.009–1.0): see [V1 run](#v1-and-v2-runs-on-the-current-build) | Own CDP **and** BiDi transport, preview URL, ImageMagick; v4 fixture written to the profile's `localStorage` | **D** |
| V2  | `weight-browser-check.mjs` (288) | Earlier clearance-only weight study ([consolidation record](../verification/vertical-episemata/consolidation-and-weight.md)); same fixture, five sizes, no uniformity assertion                                                                    | **Yes**, completes in Chromium; reproduces the same `svg-2x` outlier                                                                                                                                                          | As V1                                                                                                        | **D** |
| V3  | `render-weight-board.mjs` (135)  | Board from four V2 reports (Chromium/Firefox × before/after)                                                                                                                                                                                       | No: "before" needs a separate build of `e03aa12` at another origin                                                                                                                                                            | CDP, ImageMagick, historical build                                                                           | **D** |
| V4  | `save-raster-evidence.py` (110)  | Copies V1 PNGs, composes 6× crops, hashes print pages, strips temp paths                                                                                                                                                                           | Only after six V1 runs (repeated/Pater × before/after, two print runs)                                                                                                                                                        | Python 3, ImageMagick, Poppler; writes into the committed directory                                          | **D** |
| V5  | `render-comparison.mjs`          | See B6                                                                                                                                                                                                                                             |                                                                                                                                                                                                                               |                                                                                                              | **D** |

**What V1 measures that no maintained test does.** VE5 (in
`vertical-episemata.spec.ts`) and `vertical-episema-css-zoom.spec.ts` assert
ADR 0020's **mechanism** from painted client rectangles: only ticks carry a
translation, it is at most 1.5 units and half a device pixel, the painted left
edge lands on the device grid (±0.05 px), the result holds after scrolling, at
DPR 2, under CSS and page zoom, and print has no translation with unchanged
canonical ink. Pure phase tests cover the arithmetic. V1 measures the
**outcome** in screenshot pixels: per-tick peak and integrated coverage, and
their spread across phases. That pixel-coverage proxy is the only capability
lost. V1's own record calls it "a diagnostic proxy, not a perceptual model".
It also supports before/after on the **same** build with
`CHANT_TICK_HINT=auto`, which strips the shifts.

**Why delete rather than keep.** The mechanism the outcome depends on is
already guarded, with negative controls recorded in M2.12B (no alignment,
doubled shift, rule applied to all ink: all detected by VE5). The owner
accepted the visual result on 2026-11-10. Keeping V1 would keep a 439-line
custom CDP/BiDi transport. It has also drifted from the current layout (see
next section), so it needs maintenance just to be trusted. V2–V4 depend on V1
or on a historical build.

**Alternative for the owner (not recommended now).** If future rasterization
work needs pixel evidence, port only the coverage measurement into an opt-in
Playwright diagnostic, excluded from the default projects. A developer would
run it on a branch before and after a tick-rendering change and compare the
reported peak and integrated coverage per browser and size. Doing that now
would be new scope with no current consumer.

#### V1 and V2 runs on the current build

- V1 `audit` label, default (production alignment): `desktop`, `medium`,
  `narrow`, `svg-1x`, `ordinary-960`, `desktop-dpr2` and `narrow-dpr2`
  passed every per-tick and uniformity assertion. `svg-2x` (SVG 1440 px in a
  1440 px window) failed: `peak {min 0.009, max 1}`, `integrated {min 0.072,
max 3}`.
- V2 completed all five sizes; its `svg-2x` row has the same 0.009 minimum,
  while `desktop`, `medium`, `narrow` and `svg-1x` are uniform (for example
  narrow: peak and integrated 0.565 for every tick, matching the recorded
  0.565).
- The `svg-2x` screenshot shows the score scrolling horizontally inside the
  current, narrower editor column. The outlier is consistent with a tick at
  or beyond the score viewport's clip edge passing the script's own
  `visible` filter: **harness drift, not a product regression**. It was not
  diagnosed further, and no Firefox run was made.

### Storage review

| #   | Script (lines)                               | Purpose                                                                                                                                     | Runs now                                                                                                                                                 | Dependencies                                                   | Disp.       |
| --- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ----------- |
| S1  | `note-shapes/storage-review.mjs` (476)       | Stage 8B [review follow-up](../verification/note-shapes/review-follow-up.md): an actual v2 build (`56816a4`) and the v3 build on one origin | **No.** Every scenario needs the server below with a v2 `dist` built from `git archive 56816a4`; URLs use the historical `/gregorian-chant-editor/` base | Own CDP and BiDi transport (9250/9251), disposable profiles    | **D**       |
| S2  | `note-shapes/storage-review-server.mjs` (61) | Same-origin static server for both builds (`?build=v2                                                                                       | v3`, port 4255)                                                                                                                                          | Starts, but serves nothing useful without the historical build | Node `http` | **D** |

Its six scenarios, against current coverage:

| Scenario                                                                | Coverage now                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1–3. Real v2 app writes, v3 loads without writing, v2 refuses v3 bytes  | **Dropped by owner decision (M2.13).** Current-build halves: `b-accidentals.spec.ts` BA9, the v1–v10 readers and byte-preservation in Vitest, `note-shapes.spec.ts` withdrawn-draft cache. Older-app refusal is a documented untested expectation in the [persistence guide](../persistence.md#one-active-browser-score). |
| 4. Two v3 tabs: "Not saved / another tab", bytes kept, refresh recovers | `local-persistence.spec.ts` "a write from another tab is detected and neither score is overwritten …"                                                                                                                                                                                                                     |
| 5. Twelve commits read in the same task, then refresh                   | `local-persistence.spec.ts` "a committed edit is already saved when its input event finishes dispatching" and "Undo back to the loaded score saves those exact bytes, which survive refresh"                                                                                                                              |
| 6. Injected `QuotaExceededError`                                        | `local-persistence.spec.ts` "throwing storage keeps the edit in memory, reports Not saved, and Retry saves it"                                                                                                                                                                                                            |

No independent present-day use remains: the only behaviour not covered
elsewhere is the cross-build one the owner retired.

### Geometry baselines

All three build a baseline tree for a Git ref, copy the same temporary Vitest
"dump" test into it and into the working tree, run it in each, compare the
per-case hashes, and clean up. They need `npm ci` and no browser.

| #   | Script (lines)                                                     | Baseline ref and scope                                                                                                                                                             | Mechanism                                          | Result now (in the disposable worktree)                                                            | Disp. |
| --- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----- |
| G1  | `extended-scandicus-climacus/three-note-baseline.mjs` (115)        | Default `a2111bf` (Stage 9B-1). Three-note Scandicus/Climacus: pitches −4..8, intervals 1–4, quilisma, three mora scopes, all 8×8 episema masks                                    | `git worktree add --detach` (removed in `finally`) | Runs, 7.8 s. 119,808 cases, 0 exceptions on both sides, **not identical** → exit 1                 | **D** |
| G2  | `extended-scandicus-climacus/five-note-baseline.mjs` (172)         | Default `15ca4ca` (merged 9B-3). 18 recovered throwing five-note contours plus 4 representatives; all 32×32 episema masks; hard-codes `22 × 2048` cases                            | `git archive \| tar` into a temp dir               | Runs, 5.2 s. 45,056 cases: 14,848 unchanged, 4,608 repaired, **25,600 changed**, 0 errors → exit 1 | **D** |
| G3  | `compound-directional-neumes/existing-geometry-baseline.mjs` (138) | Default `5c24857` (Maintenance C). Every **then-existing** kind (10 families, lengths 1–5), all contours of steps ±0..3, every mora scope and authored form, bounded episema masks | `git worktree add --detach`                        | Runs, 12.5 s. 194,830 cases, 72 baseline exceptions, 0 current, **not identical** → exit 1         | **K** |

The "not identical" results are expected and are not regressions: each
default ref predates intentional engraving changes, which the
[layout guide](../layout-and-rendering.md#compound-directional-neumes-stage-9b-3)
and the [five-note repair record](../verification/extended-scandicus-climacus/README.md#crowded-five-note-scandicus-repair)
document. The pinned refs mean the scripts only ever answered one historical
question each, and those answers are recorded.

**Why keep G3.** It is the only tool that can show a layout change is
**geometry-neutral for every existing neume** across a few hundred thousand
contour, form, mora and episema combinations. No maintained alternative
exists: no Vitest geometry test snapshots or hashes output across kinds (no
`toMatchSnapshot`, no geometry hashing in `src/`). The per-kind tests assert
documented properties, not byte identity. It runs in seconds with no browser
or external tools.

What a developer would run, from the repository root after `npm ci`:

```sh
node scripts/verification/geometry-baseline.mjs origin/master
```

It exits 0 when every case's geometry is byte-identical to the ref, and 1
otherwise, printing case counts and both hashes. Use it before merging a
refactor or a new-kind change that should leave existing engraving untouched.

**Changes needed when relocating.** Its family list is hard-coded to the ten
kinds that existed at `5c24857`. It omits `torculus-resupinus`,
`porrectus-flexus`, `scandicus-flexus` and `climacus-resupinus`, and it does
not enumerate liquescent geometry kinds. As is, it would silently under-cover.
Proposed minimal edits:

1. Enumerate every current kind and liquescent variant from the domain, with
   the lengths each kind accepts.
2. Make the ref a required argument instead of a stale default.
3. Leave the rest of the mechanism as it is.

Known side effects to state in its usage note:

- It writes, and normally removes, `src/existing-geometry-baseline.tmp.test.ts`
  in the **working tree**. An interrupted run can leave that file behind.
- It briefly registers a detached worktree.

**Why delete G1 and G2.** Both are subsets of G3's mechanism pinned to one
historical question. G1's scope (three-note Scandicus/Climacus) is inside
G3's families. G2's distinctive part is the full 32×32 episema matrix over
the 18 contours that threw before the 9B-3 repair. That repair is now
protected by `extended-scandicus-climacus-geometry.test.ts` and the Playwright
`extended-scandicus-climacus.spec.ts`. G2 also asserts its own historical
expectation (`22 × 2048` cases, zero changed). Their results stay in the
records.

### Word composition and intra-syllable grouping

| #   | Script (lines)                                     | Purpose                                                                                                                                                                                                                                                                                                                | Runs now                                                                                                                                                           | Maintained coverage                                                                                                                                                                                                                                                                                                                                                                                                                  | Disp. |
| --- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| W1  | `word-composition/corpus-browser.mjs` (224)        | PR #45 corpus review. Mounts every corpus document (40 + auditione + et/lux) in a real browser, then checks lyric reading order and ARIA, inert hyphens, painted lyric/hyphen overlap, painted joins below a word space, and `assertRenderedContinuations`. Writes contact sheets. Optional sans-serif font and width. | **No.** It exports `runCorpusReview({ev, send, viewport, mount, shot, …})`, a callback the retired driver supplied with its CDP/BiDi harness under `CHANT_CORPUS`. | All corpus cases at three synthetic glyph advances: `word-corpus.test.ts` (`inspectCorpusCase`). The rendered-continuation assertion itself: `rendered-continuations.test.ts`. Real fonts and painted geometry on representative compositions at 1440 and 320 px (Alleluia, Kyrie, conditional Porrectus, outgoing mark, near-edge, hyphen-layer ARIA/inertness): `word-composition.spec.ts` W3–W9. ADRs 0010 and 0011 are Accepted. | **D** |
| W2  | `intra-syllable-grouping/browser-review.mjs` (410) | Stage 9C integrated review ([checkpoint 9C-2](../verification/intra-syllable-grouping/checkpoint-9c-2.md))                                                                                                                                                                                                             | **No.** Exports `runIntraSyllableReview({ev, send, …})` for the same retired driver.                                                                               | Scenario-by-scenario crosswalk in the [word-composition record](../verification/word-composition/README.md#intra-syllable-groupingbrowser-reviewmjs-called-by-the-driver) → `word-composition.spec.ts` W10–W16, with negative controls; pure `intra-syllable-spacing.test.ts`.                                                                                                                                                       | **D** |

**Residual loss (W1).** Nothing re-runs the **whole** corpus with real fonts,
or with the alternate sans-serif font. The synthetic-advance Vitest sweep and
the representative real-font specs cover the invariants. Reviving a full
real-font sweep would mean writing a new Playwright test, not keeping a
harness callback.

The six `.ts` modules W1 and W2 load stay in place (see
[active imports](#imported-by-maintained-tests-stay-in-place)). Moving them
out of `docs/` is a possible later tidy-up, not M2.16.

### Other generators in the audited directories

These share the boards' lifecycle (one-off review artifacts) or rebuild
committed reference evidence.

| #   | Script (lines)                                                            | Purpose                                                                                                                                                | Loads the app?                | Runs now (disposable worktree)                                                                                                                                                                                | Dependencies                                                      | Disp. |
| --- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ----- |
| O1  | `clefs/refinement/comparison.mjs` (155)                                   | Stage 6A clef refinement before/after HTML (`actual-size.html`, `f-actual-size.html`), baselines `4b23fe2`/`964788d`                                   | Transpiles `clef-geometry.ts` | Default mode runs but its "after" column now draws **current** clef geometry, so it overwrites the historical artifact with different paths. `--f-only` **fails** an assertion on the historical source text. | `typescript` (devDependency), Git history; writes into its record | **D** |
| O2  | `note-modifiers/porrectus-mora/ownership-review/make-specimens.mjs` (356) | Porrectus mora ownership proposals, five SVGs                                                                                                          | Bundles `neume-geometry.ts`   | **Fails** an assertion against current Porrectus geometry, **after** rewriting the five committed SVGs                                                                                                        | Vite build API; writes into its record                            | **D** |
| O3  | `liquescent-notation/render-editor-geometry.mjs` (61)                     | Stage 10A sheet of current liquescent geometry (source of `editor-geometry.png`)                                                                       | Vitest dump                   | Runs; writes only the path it is given                                                                                                                                                                        | Vitest                                                            | **D** |
| P1  | `climacus-porrectus/make-specimens.py` (197)                              | Reference-outline specimens and `specimen-recipes.json` from `reference-outlines.json` (Greciliae 6.1.0 outlines)                                      | No                            | Runs; every output is **identical after Prettier** (JSON semantically equal)                                                                                                                                  | Python 3 stdlib                                                   | **P** |
| P2  | `climacus-porrectus/make-interaction-specimens.py` (83)                   | `interaction-demo.html` from `specimen-recipes.json`                                                                                                   | No                            | Runs; identical after Prettier                                                                                                                                                                                | Python 3 stdlib                                                   | **P** |
| P3  | `compound-directional-neumes/regenerate-gregorio.sh` (45)                 | `gregorio-cases.png`, `gregorio-marked.png` from committed GABC/TeX                                                                                    | No                            | Not run (TeX build). Writes to a new temp directory by default                                                                                                                                                | Gregorio 6.0.0, GregorioTeX, LuaLaTeX, Poppler, ImageMagick       | **P** |
| P4  | `liquescent-notation/regenerate.sh` (86)                                  | Downloads GregoBase scans/GABC and crops liquescent occurrences that **cannot be committed** (unknown redistribution rights), renders `comparison.tex` | No                            | Not run (network downloads). Writes only to the directory given                                                                                                                                               | curl, ImageMagick, Gregorio/LuaLaTeX                              | **P** |
| P5  | `note-modifiers/rhythm-model/inspect-gtex.mjs` (71)                       | Parses Gregorio's `.gtex` for 35 mora/duplex probes into `probe-summary.json`                                                                          | No                            | Runs after `gregorio -o cases.gtex cases.gabc`; passes; `probe-summary.json` semantically equal (formatting only)                                                                                             | Gregorio 6.0.0                                                    | **P** |

O1–O3 are review-artifact generators for decisions already taken. They point
at current geometry, so running them can no longer reproduce their committed
outputs, and two of them overwrite those outputs. Current geometry for these
kinds is protected by `clefs.spec.ts` and the clef layout tests,
`porrectus-mora.test.ts`, `note-modifiers.spec.ts`,
`liquescent-geometry.test.ts` and `liquescent-notation.spec.ts`. Their
outputs stay.

## Decisions for the owner

### D1. The proposed dispositions

Approve, amend or reject the classification above. The judgement calls are:

- **V1 (raster)**: deletion loses the pixel-coverage measurement, and
  protection rests on VE5 and the CSS-zoom spec (see
  [V1](#vertical-episemata-raster-and-weight-tools)).
- **G3 (geometry baseline)**: it needs the kind-list update to be honest.
- **W1 (corpus)**: deletion loses the whole-corpus real-font sweep.

### D2. Provenance generators: a third disposition

P1–P5 are neither app diagnostics nor superseded tools. They regenerate
committed **reference** evidence (Gregorio renderings, reference-outline
specimens, Vitest's approved Climacus/Porrectus oracle) from committed
sources, without the application. Several records cite them as how their
evidence was made. P4 exists because its source crops cannot be committed.
Relocating them to `scripts/verification/` would separate them from the
GABC/TeX/JSON inputs they read by relative path, and would imply a
maintenance promise nobody needs.

Recommendation: **retain in place, unchanged**, listed in the verification
README as record provenance, not tools. Fallback, if the owner wants only two
classes: delete all five; their records still describe the method, and Git
keeps the scripts.

A caution either way: P1 writes `specimen-recipes.json`, which Vitest imports
as its approved oracle. Running it with changed inputs would silently change
the oracle. Its usage note should say so.

### D3. Where the kept tool goes

The plan suggests `scripts/verification/`. That folder does not exist yet.
Recommendation: create `scripts/verification/geometry-baseline.mjs` and a
short `scripts/verification/README.md`. Add no `package.json` script: the tool
is occasional and takes a ref argument.

## Proposed M2.16 implementation and closeout

One PR, after owner approval of this audit:

1. **Relocate G3** to `scripts/verification/geometry-baseline.mjs` with the
   edits described under [geometry baselines](#geometry-baselines), and add
   `scripts/verification/README.md` (purpose, command, exit codes, side
   effects, when to use it). Verify by running it against `master` from the
   branch: expect identical geometry and exit 0. Record case counts. Record
   one negative control: a temporary one-unit change in `neume-geometry.ts`
   exits 1. Discard it.
2. **Delete the 22 D scripts** (about 5,250 lines): H1–H3; B1–B6; V1–V4 (V5
   is B6); S1, S2; G1, G2; W1, W2; O1–O3. Keep every Markdown, PNG, PDF,
   JSON, GABC, TeX, SVG and HTML file. Keep `placement/browser-fixture.html`,
   `runner/vite-server.mjs` and both audio drivers.
3. **Leave P1–P5 in place** (or delete them, per D2).
4. **Update documentation** (next section). Each record that ran a deleted
   script gains a one-line recovery note, as earlier retirements did, for
   example:
   `git show 140a29e:docs/verification/note-shapes/storage-review.mjs`.
   Results stay unchanged.
5. **Verify**: `npm run format:check`, `npm run lint`, `npm test`,
   `npm run build`, `git diff --check`, `npm run test:verify-runner`, and
   `npm run test:e2e` (to confirm the dev fixture and Vitest-imported modules
   still resolve). Run `git grep` for every deleted path to confirm no
   remaining live link, other than recovery notes and historical text.
6. **Tick the plan's acceptance item** "Each diagnostic script is classified,
   and kept tools are relocated with usage notes".

### Documentation changes (M2.16)

- `docs/verification/README.md`:
  - Replace the "Special-purpose checks" table with the outcome: the
    relocated tool, the provenance generators, and a pointer to this audit.
  - Mark the three "Historical drivers" rows as deleted, with recovery
    commands.
- `docs/testing.md`, the lines that defer to M2.16: around 398–399
  (`browser-review.mjs`), 453, 682–683 (`storage-review.mjs`) and 694 (raster
  and weight scripts).
- `docs/layout-and-rendering.md` (around line 1182): point the
  `existing-geometry-baseline.mjs` link at the relocated tool. Keep the
  `5c24857` result as written.
- Record notes and links:
  - The M2.16 notes in `vertical-episemata/README.md` (lines 9, 255–258,
    525–528), `note-shapes/README.md` (169–170, 300–301, 309) and
    `word-composition/README.md` (7–8, 222, 293–300).
  - The `browser-review.mjs` link in `intra-syllable-grouping/checkpoint-9c-2.md`.
  - The README notes for `lyric-anchors`, `syllables` and `placement`.
  - Reproduction commands in `vertical-episemata/rasterization.md`,
    `consolidation-and-weight.md`, `note-shapes/review-follow-up.md`,
    `note-modifiers/conventional/README.md`, `b-accidentals/implementation.md`,
    `clefs/refinement/review.md` and `f-review.md`, and the
    `extended-scandicus-climacus`, `compound-directional-neumes`,
    `liquescent-notation` and `pes-subpunctis`/`repeated-note-neumes` records.
- `docs/plans/playwright-m2-migration.md`: the M2.16 outcome.

## What M2.17 will need afterwards

- M2.16 leaves nothing in `docs/verification/` that imports the runner.
  M2.17's existing list still applies: relocate `vite-server.mjs` and
  `browser-fixture.html`, update `playwright.config.ts` and
  `tests/e2e/helpers/dev-fixture.ts`, delete the audio drivers, manifest,
  presets, runner and its tests, and the `verify:browser` and
  `test:verify-runner` scripts and the `.verification-runs/` ignore entry.
- The runner's `selection.node-test.mjs` exclusion regex goes with the runner.
  It needs no edit in M2.16.
- `AGENTS.md` and `docs/testing.md`: mention `scripts/verification/` (one
  line) wherever the browser-runner commands are replaced. Add no npm script.
- `docs/verification/README.md` becomes an index of records. It should keep
  the provenance-generator list from D2.
- Dependencies: no `package.json` change. ImageMagick, Poppler, Gregorio,
  TeX, Python and the CDP/BiDi endpoints were never package dependencies.
  After M2.16 they are needed only by the optional provenance generators,
  and no maintained test uses them. `typescript` and `vite` stay
  (application tooling).
- Optional, not required: moving the six Vitest-imported `.ts` modules and
  their JSON out of `docs/verification/` into test fixtures. That needs a
  plan of its own.
