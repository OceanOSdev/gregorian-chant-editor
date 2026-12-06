# Verification resources and housekeeping audit

## Current standalone browser drivers (Maintenance A, 2026-11-13)

The latest full-matrix evidence is the
[owner run at clean `eea0095`](runner/README.md#maintenance-c-owner-acceptance-2026-11-13),
accepted 2026-11-13: every supported pair below passed. Earlier revision-specific
results in the inventory are historical. The `mid-score-clefs` driver was
retired in M2.11B; its Firefox 150% CSS-zoom scroll-timing intermittency
(issue #139, finding 2) remains unresolved and stays in its
[record](mid-score-clefs/README.md#m211-the-legacy-firefox-150-zoom-intermittency).
The `note-modifiers` and `note-shapes` drivers were retired in M2.12A, and
`vertical-episemata` and `vertical-episemata-context` in M2.12B, and
`b-accidentals` and `b-accidentals-acceptance` in M2.13, and
`neume-ledger-lines` in M2.14A, and `dynamic-vertical-layout` in M2.14B.

A human-readable inventory, not a runner manifest. The executable list is the
[runner manifest](runner/manifest.mjs); run drivers with
`npm run verify:browser` ([runner guide](runner/README.md)), which also holds
the Maintenance B results. The table below keeps its dated Maintenance A
"latest known" results; Maintenance B normalized the endpoints it lists:
every routine Chromium driver now honours `CHANT_CHROMIUM_URL` (default 9230)
and `mid-score-clefs` (retired in M2.11B) honoured `CHANT_EDITOR_URL`
(default 5173). No dev-fixture driver remains in the manifest. Each owning
README holds
setup, scenario coverage and dated results; it overrides this summary. Only
`lyric-move` and `continuous-lyrics` were re-run for Maintenance A (headless
Chromium against `npm run dev` on 5173, DevTools on 9230, at 1440px and 320px).
Every other "latest known" entry is copied from its record and is not claimed
as a fresh result.

Shared requirements: Node with built-in `fetch` and `WebSocket`; an already
open browser tab with a fresh disposable profile (never an owner profile:
several drivers clear test-origin storage); drivers run sequentially per
browser because they navigate and resize one shared tab. Screenshots and logs
go to fresh system temporary directories. **CDP** drivers need Chromium with
`--remote-debugging-port`; **BiDi** means Firefox is additionally supported
through `CHANT_FIREFOX_URL=ws://127.0.0.1:<port>/session`. **Dev fixture**
drivers load `placement/browser-fixture.html` from Vite (`npm run dev`) and
take `CHANT_EDITOR_URL` where noted; **preview** drivers load the built app
from `vite preview` and take `CHANT_PREVIEW_URL` (and `CHANT_CHROMIUM_URL` for
a non-default DevTools endpoint).

### Current runnable regression drivers

| Driver                                                                                   | Browsers  | Server and endpoints                                 | Latest known result                                                                 |
| ---------------------------------------------------------------------------------------- | --------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------- |
| [`audio-playback/browser-check.mjs`](audio-playback/README.md)                           | CDP, BiDi | Preview (4173), as above; clears test-origin storage | Chromium and Firefox pass on the Audio 1 branch (2026-11-17). Not a listening test. |
| [`audio-playback/follow-along-check.mjs`](audio-playback/README.md#audio-2-follow-along) | CDP, BiDi | Preview (4173), as above; clears test-origin storage | Chromium and Firefox pass on the Audio 2 branch (2026-11-18). Not a listening test. |

### Special-purpose checks (not routine regressions)

| Script                                                                                                                      | Purpose and requirements                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `vertical-episemata/raster-browser-check.mjs`, `weight-browser-check.mjs`, `render-weight-board.mjs`                        | Before/after raster and weight comparisons for owner review (preview 4180, DevTools 9246, BiDi 9247 in their [records](vertical-episemata/README.md)); not pass/fail regressions.                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `b-accidentals/`, `note-shapes/`, `pes-subpunctis/`, `repeated-note-neumes/`, `vertical-episemata/` `render-comparison.mjs` | Compose review boards from a driver's temporary output; some use Chromium via `CHANT_CHROMIUM_URL`. Evidence tools, not tests. The `pes-subpunctis` and `repeated-note-neumes` boards read screenshots from their drivers, retired in M2.7, the `note-shapes` board reads `rendered-score.json` from its driver, retired in M2.12A, the `vertical-episemata` board reads rendered-score JSON from `browser-check.mjs`, retired in M2.12B, and the `b-accidentals` board reads captured SVG JSON from its `browser-check.mjs`, retired in M2.13; regenerating them needs the recovered script (see each record). They are audited in M2.16. |
| `note-shapes/storage-review.mjs` with `storage-review-server.mjs`                                                           | Old-build storage comparison on its own historical subpath (4255, DevTools 9250); see [review follow-up](note-shapes/review-follow-up.md). Not a regression check: M2.13 dropped automated historical-build testing (see the [b-accidentals record](b-accidentals/README.md#cross-build-compatibility-decision-m213)); kept for the M2.16 audit.                                                                                                                                                                                                                                                                                           |
| `extended-scandicus-climacus/three-note-baseline.mjs`                                                                       | Node/Vitest comparison against a baseline commit in a temporary worktree; no browser.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `word-composition/corpus-browser.mjs`                                                                                       | Diagnostic corpus module formerly imported by the retired `word-composition` driver under `CHANT_CORPUS` (M2.10B); not run directly and no longer reachable from the runner. Kept for the M2.16 audit.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `intra-syllable-grouping/browser-review.mjs`                                                                                | Stage 9C review module formerly called by the retired `word-composition` driver (M2.10B); kept as the historical record linked from [checkpoint 9C-2](intra-syllable-grouping/checkpoint-9c-2.md), with its fixtures and evidence. No runner path. Kept for the M2.16 audit.                                                                                                                                                                                                                                                                                                                                                               |

### Drivers retired to Playwright

Under the [M2 plan](../plans/playwright-m2-migration.md), a driver is deleted
once the owner accepts its Playwright crosswalk. Its record and evidence stay.

| Former driver                                   | Retired | Replacement and crosswalk                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `divisions/browser-check.mjs`                   | M2.1    | `tests/e2e/divisions.spec.ts`, `division-layout.spec.ts`, `focus-reveal.spec.ts` and `pointer-activation.spec.ts`; see the [migration record](divisions/README.md#playwright-migration-m21)                                                                                                                                                                                                                                |
| `local-persistence/browser-check.mjs`           | M2.2    | `tests/e2e/local-persistence.spec.ts`, `document-title.spec.ts` and `document-header.spec.ts`; see the [migration record](local-persistence/README.md#playwright-migration-m22)                                                                                                                                                                                                                                            |
| `bundled-example/browser-check.mjs`             | M2.5    | `tests/e2e/bundled-example.spec.ts`; see the [migration record](bundled-example/README.md#playwright-migration-m25)                                                                                                                                                                                                                                                                                                        |
| `editor-toolbar/browser-check.mjs`              | M2.5    | `tests/e2e/editor-toolbar.spec.ts`; see the [migration record](editor-toolbar/README.md#playwright-migration-m25)                                                                                                                                                                                                                                                                                                          |
| `score-focus-reparenting/browser-check.mjs`     | M2.5    | `tests/e2e/score-focus-reparenting.spec.ts`; see the [migration record](score-focus-reparenting/README.md#playwright-migration-m25)                                                                                                                                                                                                                                                                                        |
| `css-zoom-toolbars/browser-check.mjs`           | M2.5    | `tests/e2e/css-zoom-toolbars.spec.ts`; see the [migration record](css-zoom-toolbars/README.md#playwright-migration-m25)                                                                                                                                                                                                                                                                                                    |
| `contiguous-selection/browser-check.mjs`        | M2.6    | `tests/e2e/contiguous-selection.spec.ts`; see the [migration record](contiguous-selection/README.md#playwright-migration-m26)                                                                                                                                                                                                                                                                                              |
| `musical-passage-clipboard/browser-check.mjs`   | M2.6    | `tests/e2e/musical-passage-clipboard.spec.ts`; see the [migration record](musical-passage-clipboard/README.md#playwright-migration-m26)                                                                                                                                                                                                                                                                                    |
| `repeated-note-neumes/browser-check.mjs`        | M2.7    | `tests/e2e/repeated-note-neumes.spec.ts` (with `helpers/palette.ts`); see the [migration record](repeated-note-neumes/README.md#playwright-migration-m27)                                                                                                                                                                                                                                                                  |
| `pes-subpunctis/browser-check.mjs`              | M2.7    | `tests/e2e/pes-subpunctis.spec.ts` (with `helpers/palette.ts`); see the [migration record](pes-subpunctis/README.md#playwright-migration-m27)                                                                                                                                                                                                                                                                              |
| `compound-directional-neumes/browser-check.mjs` | M2.7    | `tests/e2e/compound-directional-neumes.spec.ts` (with `helpers/palette.ts`); see the [migration record](compound-directional-neumes/README.md#playwright-migration-m27)                                                                                                                                                                                                                                                    |
| `extended-scandicus-climacus/browser-check.mjs` | M2.8    | `tests/e2e/extended-scandicus-climacus.spec.ts` (with `helpers/palette.ts`; absorbs the issue #123 reproduction); see the [migration record](extended-scandicus-climacus/README.md#playwright-migration-m28)                                                                                                                                                                                                               |
| `liquescent-notation/browser-check.mjs`         | M2.8    | `tests/e2e/liquescent-notation.spec.ts` (with `helpers/palette.ts`); see the [migration record](liquescent-notation/README.md#playwright-migration-m28)                                                                                                                                                                                                                                                                    |
| `continuous-lyrics/browser-check.mjs`           | M2.9    | `tests/e2e/continuous-lyrics.spec.ts` (with `helpers/lyrics.ts`); see the [migration record](continuous-lyrics/README.md#playwright-migration-m29), which also holds the shared results and negative controls                                                                                                                                                                                                              |
| `lyric-move/browser-check.mjs`                  | M2.9    | `tests/e2e/lyric-move.spec.ts` (with `helpers/lyrics.ts`); see the [migration record](lyric-move/README.md#playwright-migration-m29)                                                                                                                                                                                                                                                                                       |
| `vowel-alignment/browser-check.mjs`             | M2.10A  | `tests/e2e/vowel-alignment.spec.ts` (with `helpers/lyrics.ts`); see the [migration record](vowel-alignment/README.md#playwright-migration-m210)                                                                                                                                                                                                                                                                            |
| `lyric-spacing/browser-check.mjs`               | M2.10A  | `tests/e2e/lyric-spacing.spec.ts` (with `helpers/lyrics.ts`); see the [migration record](lyric-spacing/README.md#playwright-migration-m210), which also holds the shared results and negative controls                                                                                                                                                                                                                     |
| `lyric-spacing/selection-cue-firefox.mjs`       | M2.10A  | `tests/e2e/lyric-spacing.spec.ts` (selected-syllable cue tests); see the [selection-cue crosswalk](lyric-spacing/README.md#lyric-spacing-selection-cue-crosswalk)                                                                                                                                                                                                                                                          |
| `word-composition/browser-check.mjs`            | M2.10B  | `tests/e2e/word-composition.spec.ts` (with `helpers/lyrics.ts`, `palette.ts`, `score.ts`; absorbs the issue #123 reproduction and the shared `intra-syllable-grouping/browser-review.mjs`); see the [migration record](word-composition/README.md#playwright-migration-m210)                                                                                                                                               |
| `clefs/browser-check.mjs`                       | M2.11A  | `tests/e2e/clefs.spec.ts` (with `helpers/clefs.ts`); now also in Firefox; see the [migration record](clefs/README.md#playwright-migration-m211a)                                                                                                                                                                                                                                                                           |
| `mid-score-clefs/browser-check.mjs`             | M2.11B  | `tests/e2e/mid-score-clefs.spec.ts` (with `helpers/clefs.ts`), with the prompt's pointer contract in `clef-confirmation-dialog.spec.ts` and CSS-zoom placement in `pointer-conversion.spec.ts`; see the [migration record](mid-score-clefs/README.md#playwright-migration-m211)                                                                                                                                            |
| `note-modifiers/browser-check.mjs`              | M2.12A  | `tests/e2e/note-modifiers.spec.ts` (with `helpers/palette.ts`, `score.ts`; keeps the issue #123 regression); see the [migration record](note-modifiers/README.md#playwright-migration-m212a)                                                                                                                                                                                                                               |
| `note-shapes/browser-check.mjs`                 | M2.12A  | `tests/e2e/note-shapes.spec.ts` (with `helpers/palette.ts`, `score.ts`); see the [migration record](note-shapes/README.md#playwright-migration-m212a), which also holds the shared results and negative controls. `storage-review.mjs` stays for M2.13                                                                                                                                                                     |
| `vertical-episemata/browser-check.mjs`          | M2.12B  | `tests/e2e/vertical-episemata.spec.ts` (with `helpers/preview-document.ts`, `palette.ts`, `score.ts`); CSS zoom is `vertical-episema-css-zoom.spec.ts` (issue #146, PR #147); see the [migration record](vertical-episemata/README.md#playwright-migration-m212b). The raster, weight and comparison scripts stay for M2.16                                                                                                |
| `vertical-episemata/context-browser-check.mjs`  | M2.12B  | `tests/e2e/vertical-episemata-context.spec.ts` (same helpers); see the [migration record](vertical-episemata/README.md#playwright-migration-m212b)                                                                                                                                                                                                                                                                         |
| `b-accidentals/browser-check.mjs`               | M2.13   | `tests/e2e/b-accidentals.spec.ts` (with `helpers/palette.ts`, `preview-document.ts`, `score.ts`, `clefs.ts`); its optional actual-older-build mode (`CHANT_LEGACY_URL`) was dropped by owner decision, not ported; see the [migration record](b-accidentals/README.md#playwright-migration-m213), which also holds the shared results and negative controls                                                                |
| `b-accidentals/acceptance-browser-check.mjs`    | M2.13   | `tests/e2e/b-accidentals-acceptance.spec.ts` (with `helpers/lyrics.ts`, `palette.ts`, `preview-document.ts`, `score.ts`); see the [migration record](b-accidentals/README.md#playwright-migration-m213)                                                                                                                                                                                                                    |
| `neume-ledger-lines/browser-check.mjs`          | M2.14A  | `tests/e2e/neume-ledger-lines.spec.ts` (with `helpers/palette.ts`, `preview-document.ts`, `score.ts`, `clefs.ts`); its extreme-pitch containment test (NL9) is reused by M2.14B; see the [migration record](neume-ledger-lines/README.md#playwright-migration-m214a), which also holds the results and negative controls                                                                                                   |
| `dynamic-vertical-layout/browser-check.mjs`     | M2.14B  | `tests/e2e/dynamic-vertical-layout.spec.ts` (with `helpers/palette.ts`, `preview-document.ts`, `score.ts`, `clefs.ts`, `lyrics.ts`); reuses `neume-ledger-lines.spec.ts` NL9 for extreme-pitch ledger containment; see the [migration record](dynamic-vertical-layout/README.md#playwright-migration-m214b), which also holds the results, negative controls and the Firefox scroll-workaround and issue #139 distinctions |

### Historical drivers (not current checks)

| Driver                                                       | Status                                                                                                                                                                                                                                      |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`lyric-anchors/browser-check.mjs`](lyric-anchors/README.md) | Stage 1 scenario inventory; targets the removed `#new-syllable`/Add UI (recorded failing at line 48 in Stage 9A); not re-run. Its anchored music-deletion and atomic undo/redo scenario is ported into `continuous-lyrics` (Maintenance A). |
| [`syllables/browser-check.mjs`](syllables/README.md)         | Pre-anchor syllable UI; adaptation source only (DevTools 9250 via `CHANT_CHROME_URL`).                                                                                                                                                      |
| [`placement/browser-check.mjs`](placement/README.md)         | PR #35 placement scenarios on unanchored fixtures and removed controls; adaptation source only. Its `browser-fixture.html` is the **current** shared dev fixture and must be preserved.                                                     |

### Maintenance A acceptance

Owner-accepted 2026-11-13 in PR #77 at verified implementation revision
`49012eb`. The results above are those recorded at that revision; no further
browser runs were made for the documentation closeout.

Known limitations: browser drivers are not spoken screen-reader checks or
foreground OS-focus checks; headless Firefox reported no document focus in the
[Stage 2 environment](continuous-lyrics/README.md#focus-versus-selection), so
foreground Firefox review remains manual where records say so. Endpoints and
ports were partly hard-coded per driver; Maintenance B made them configurable
and added the isolated parallel [runner](runner/README.md). Its full-matrix run
found pre-existing failures in `word-composition` (both browsers),
`lyric-spacing` (Chromium) and `lyric-spacing-selection-cue` (Firefox); see the
runner guide. Maintenance C repairs those older scenarios by natively closing
the later note-properties panel; all four targeted jobs now pass.
[Completion evidence](runner/README.md#maintenance-c-targeted-completion-2026-11-14-utc)
records the targeted run and standard gate. Maintenance C is complete and
owner-accepted 2026-11-13 at `eea0095`: the
[owner comprehensive verification](runner/README.md#maintenance-c-owner-acceptance-2026-11-13)
records 34 passes, zero failures and six expected unsupported pairs;
Firefox mid-score-clefs zoom intermittency remains open.

## Earlier records and the post-PR-38 audit

For current Stage 4 results and outstanding owner checks, see the
[Stage 4D acceptance record](stage-4d/README.md). The audit below is historical;
its statement that only Stage 2 is runnable describes the post-PR-38 checkout.
Current runnable Stage 3–4 drivers are listed in the Stage 4D record.
Dated Stage 4B/4C records retain their review-time Proposed ADR labels and
unmerged/pending-stage observations; current ADRs 0010 and 0011 are Accepted,
and the Stage 4D record owns the current milestone results and limitations.

Audited after PR #38, before lyric redesign Stage 3. This directory combines
approved design evidence with historical implementation records and standalone
browser checks. Current contracts belong to [ADRs](../adrs/README.md),
[engraving metrics](../engraving-metrics.md), [editor interactions](../editor-interactions.md)
and [testing](../testing.md); dated verification records do not override them.

## Current build reproduction URLs

Historical records retain `/gregorian-chant-editor/` URLs as evidence of the
builds tested at the time. The current build serves from `/`. When reproducing
checks against the current build, use `http://127.0.0.1:4173/` (or the preview
port in the record), including any `CHANT_PREVIEW_URL` override. Keep recorded
results unchanged. The dedicated `note-shapes/storage-review-server.mjs` and
`storage-review.mjs` baseline comparison retain their own historical subpath;
use their documented URLs when reproducing that comparison. See the
[current testing guide](../testing.md) for production preview checks.

## File classification and decisions

Patterns below cover every file in the seven audited directories. A generated
file may also be valuable permanent evidence: being generated is not a reason
to delete approved specimens or independent expected geometry.

| Directory                                          | Permanent design/reference material                                                                                                                                                         | Reusable infrastructure                                                                                                     | Generated outputs and cleanup                                                                                                                                             | Obsolete or uncertain material                                                                                                                           |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [climacus-porrectus](climacus-porrectus/README.md) | All Markdown, `climacus.svg`, `porrectus.svg`, `interaction-details.svg`, `reference-outlines.json`, `specimen-recipes.json`; preserve research, attribution, geometry and target decisions | Both `make-*.py` generators and `interaction-demo.html`; recipe JSON is imported by `climacus-porrectus-geometry.test.ts`   | Preserve all PNG and other JSON files: proposal crops, measured specimen bounds, interaction checks, integrated focus/preview/reflow evidence support the approved design | Proposal/checklist and implementation-era UX are historical. Correct ADR status; retain comparisons rather than silently rewriting approved recipes      |
| [scandicus-torculus](scandicus-torculus/README.md) | Both Markdown files, both SVG sheets and `specimen-recipes.json`; proposal and implementation deliberately differ on disconnected ink                                                       | Recipe data remains useful independent verification input; no standalone browser driver is committed                        | Preserve `browser-results.json` and all `implemented-*.png` as evidence of the final implementation versus the earlier proposal                                           | Proposal contact patches/connectivity assumptions are superseded as already documented. Correct ADR status; do not replace historical proposal artwork   |
| [engraving](engraving/README.md)                   | All three Markdown records and their research/contour rationale                                                                                                                             | No maintained browser driver in this folder                                                                                 | Preserve all PNG and JSON: initial geometry, compound refinements and Variant C comparisons provide historical design evidence                                            | Initial placeholder forms and prospective preview descriptions are historical. Correct ADR status; current preview contract lives in editor interactions |
| [placement](placement/README.md)                   | README is the PR #35 placement record                                                                                                                                                       | `browser-fixture.html` remains used by the current Stage 2 script; retain `browser-check.mjs` for its substantial scenarios | Retain all PNG and `browser-results.json` conservatively as historical placement/scroll evidence; redirect future driver outputs to a fresh system temporary directory    | Driver uses unanchored fixtures, removed controls and active-syllable constraints. Label it as requiring adaptation, not passing current coverage        |
| [syllables](syllables/README.md)                   | Replace misleading current instructions with a short historical record and coverage mapping                                                                                                 | Preserve `browser-check.mjs` as an adaptation source; redirect its outputs to a fresh system temporary directory            | Remove all nine PNG and `browser-results.json`: obsolete UX run outputs, with no baseline consumers or approved geometry role                                             | Pre-anchor fixtures and Add/Edit/Save/Cancel/roving-strip expectations are superseded. Do not advertise this as a runnable regression                    |
| [lyric-anchors](lyric-anchors/README.md)           | README preserves Stage 1 results and limits                                                                                                                                                 | Preserve `browser-check.mjs` as a compact scenario inventory                                                                | No committed generated outputs                                                                                                                                            | Stage 2 removed its input/Add controls. Label obsolete UI steps and identify the music-deletion browser scenario still needing a port                    |
| [continuous-lyrics](continuous-lyrics/README.md)   | README documents current Stage 2 and PR #38 checks and browser limits                                                                                                                       | Preserve `browser-check.mjs` unchanged, including all assertions and shared-fixture dependency                              | Already writes screenshots to a fresh system temporary directory                                                                                                          | Current Chromium regression; documented Firefox automation limitation remains                                                                            |

## Reproduction and maintenance

This paragraph describes the post-PR-38 checkout; the current inventory is
[above](#current-standalone-browser-drivers-maintenance-a-2026-11-13).
Use the [Stage 2 instructions](continuous-lyrics/README.md) for the current
browser regression. Node needs built-in fetch and WebSocket; Vite runs on 5173
(or `CHANT_EDITOR_URL`) and Chromium DevTools on 9230. Run browser drivers
sequentially: they navigate and resize a shared browser tab. No framework,
dependency or CI workflow is introduced here.

The Climacus/Porrectus Python generators intentionally regenerate approved review
assets beside their source. Run them in a temporary copy of that folder for
experimentation; review any deliberate changes to committed specimens as design
changes. They must not be automatically refreshed by verification runs.

JSON measurements and historical screenshots retained here are evidence, not
an image-diff baseline suite. No committed historical browser result is claimed
to be a fresh result against master. Only the current Stage 2 script is runnable
without adapting superseded UI/model assumptions.

## Cleanup verification

On the cleanup branch based on master after PR #38:

- `npm run format:check`, `npm run lint`, `npm test` (38 files, 603 tests)
  and `npm run build` passed.
- The unchanged `continuous-lyrics/browser-check.mjs` completed successfully
  against Vite and headless Chromium, exercising the shared StrictMode fixture.
  Diagnostic screenshots were written outside the repository.
- Both Python specimen generators ran successfully in a temporary folder copy.
  Recipe/reference JSON remained equivalent and regenerated SVG parsed correctly.
- Historical drivers were attempted sequentially against the same browser:
  Stage 1 failed at missing `#new-syllable`; syllables failed while clicking that
  removed control; placement failed its old `.editor-insert` keyboard-focus
  assertion before reaching the other superseded controls. These are recorded
  limitations, not passing browser tests. Both redirected drivers printed fresh
  temporary output paths.
- Local Markdown links in this directory and the testing guide resolved;
  `git diff --check` passed. No application source, geometry or fixture changed.

## Deferred opportunities

- Port placement's pointer sweeps, rapid insertion and scrolling scenarios to
  anchored fixtures and current controls; evaluate remote-boundary assertions
  against the current contract rather than merely deleting failing assertions.
- Port Stage 1 music deletion plus anchored lyric undo/redo to current UI steps.
  (Done in Maintenance A, 2026-11-13: see the
  [Stage 2 record](continuous-lyrics/README.md#anchored-music-deletion-ported-from-stage-1).)
- Evaluate whether the old syllable driver's long-strip scrolling stress cases
  have a useful current equivalent; keep the source until that review.
- Separately evaluate a dedicated browser-test location, shared DevTools helpers
  and CI integration. This cleanup changes none of those boundaries.
- Revisit historical placement captures only after their reference value is
  assessed; engraving evidence remains deliberately conservative.
