# Testing

## Scope

This document is authoritative for test strategy, repository commands,
fixtures, regression expectations, and manual browser verification.

## Related documents

- [Architecture](architecture.md)
- [Domain model](domain-model.md)
- [Commands and history](commands-and-history.md)
- [Layout and rendering](layout-and-rendering.md)
- [Editor interactions](editor-interactions.md)

## Test environment

Two separate runners own two kinds of test:

- **Vitest** (`npm test`) runs plain TypeScript unit tests co-located with
  their source modules (`*.test.ts`). It has no DOM test environment,
  component testing library or coverage requirement.
- **Playwright Test** (`npm run test:e2e`) runs real-browser end-to-end
  workflows under `tests/e2e/` (`*.spec.ts`). Since M2.17 it is the only
  browser-test runner; see
  [Playwright end-to-end tests](#playwright-end-to-end-tests).

`vite.config.ts` excludes `tests/e2e/**` from Vitest, so `npm test` never
collects a Playwright spec.

Prefer tests at the smallest pure seam:

- domain validation, lookup, and normalization;
- immutable commands and insertion resolvers;
- document history, selection, and tools;
- graphical-placement and focus resolvers;
- layout, wrapping, lyric alignment, and preview geometry;
- pure accessibility-label and score-description helpers.

Do not rely on a component test for logic that can be expressed and tested as a
plain TypeScript function.

## Fixtures and assertions

Tests usually construct small `ChantDocument` fixtures inline. Use descriptive,
stable IDs such as `syllable-1`, `neume-podatus`, and `note-upper`, and create
pitch values with `staffPosition(...)`.

Choose a neume's construction by the subject it feeds (CN-3 plan, CN-3c).
Since CN-3d a document stores kind-less note groups, and both constructors
return `NoteGroup`:

- a valid neume entering a document or command: `fixtureNeume(kind, id,
notes, liquescence?)` from `domain/neume-test-support.ts`, which checks
  the named figure and returns its stored group;
- a malformed neume the subject must judge: `uncheckedGroup(id, notes,
liquescence?)`, never the checked constructor, which would reject before
  the subject runs. It stores no kind and can express an empty, six-note or
  sparse list;
- a native-format input, especially at an earlier schema version: wire data
  (`WireDocument`, `wireDocument(document)` for a valid in-memory document;
  mutate the wire value for an invalid one), never a `ChantDocument`
  serialized as it is. Build it before an exception assertion, never inside
  the asserted callback, so that only the subject's rejection can satisfy a
  broad `toThrow()`;
- a figure-level subject (`isValidNeume`, the rule tables, geometry
  builders, classification oracles, the typed insertion wrappers): the
  figure itself, malformed or not.

Expected results never depend on the function under test. To read a stored
group's kind, use `kindOf(group)` or `figureOf(group)` (its derived figure).
To assert that a command stored a given figure, use
`storedFormMismatch(group, figure)`, which checks the ID, the own keys, the
note objects and the intended kind. To compare a decoded document with its
kind-bearing wire value, project it with `figureShapedDocument`
(`persistence/figure-projection-test-support.ts`), which takes the kind from
the test oracle.

Parameterized matrices are useful for supported neume kinds, valid and invalid
pitch contours, insertion boundaries, and rejection paths. A regression test
should cover the narrowest seam that owns the contract.

Assertions should cover more than final values when identity matters:

- exact input reference for rejected or no-op commands;
- stable entity IDs and semantic order;
- structural sharing of unaffected data;
- invariant preservation after movement or normalization;
- one atomic history entry and exact undo/redo restoration;
- stable IDs and ordering across multi-system reflow;
- complete ink bounds, musical anchors, interaction partitions, and whole-neume wrapping;
- ID-free preview shape and preview/commit geometry parity;
- flattened multi-system accessibility totals.

## Automated and manual coverage

The Vitest suite covers pure accessibility descriptions and interaction
decisions. It does not execute actual React or browser behavior; the
Playwright end-to-end suite does, headlessly.

Manually verify important changes involving:

- DOM focus and focus restoration after keyed elements are reparented;
- browser `getScreenCTM()` and client-to-SVG pointer conversion;
- placement-mode pointer-event ownership;
- tab order and `aria-disabled` behavior;
- click and keyboard event propagation;
- visual clipping and selected-neume outlines;
- responsive SVG scaling and dynamic multi-system height.

## Commands

The exact supported Node.js version is declared in the repository-root
`.nvmrc`. Contributors using nvm can activate it before installation:

```bash
nvm use
npm ci
```

`npm ci` installs the exact dependency tree recorded in `package-lock.json`.
Use `npm install` only when intentionally adding, removing, or updating a
dependency so npm can update the manifest and lockfile together.

Apply deterministic formatting with:

```bash
npm run format
```

Check formatting without modifying files with:

```bash
npm run format:check
```

Run the standard local verification in this order:

```bash
npm run format:check
npm run lint
npm test
npm run build
```

Other available scripts are:

```bash
npm run test:watch
npm run test:e2e
npm run dev
npm run preview
```

`npm test` invokes `vitest run`, runs the suite once, and exits.
`npm run test:watch` remains active and reruns tests while files change; do not
use it for the standard verification gate or CI.

`npm run dev` is the normal manual-interaction environment.

For a production check, run `npm run build`, then `npm run preview` and open
`http://localhost:4173/` (or the port Vite reports).
Production builds, development and preview use `/`. Inspect `dist/index.html`
and verify that the referenced JS, CSS and favicon load from the root. Check the page
title, experimental notice, basic editing and committed-score refresh recovery in the
real browser, including a narrow viewport.

## Formatting changes

Prettier owns mechanical formatting, while Oxlint owns code-quality,
correctness, and framework diagnostics. Keep formatting-only changes
mechanical: do not combine a repository formatting pass with refactoring,
renaming, cleanup, test changes, or feature work. Review a formatting baseline
normally and with whitespace ignored to identify any non-mechanical change.

## Continuous integration

The `CI` GitHub Actions workflow runs for pull requests and pushes to `master`,
except changes limited to the Markdown, PlantUML and Makefile paths excluded
by the workflow.
Its parallel `Format`, `Lint`, `Test`, and `Build` jobs each install locked
dependencies with `npm ci`, then run the corresponding command shown above.
The hosted status checks are normally reported as `CI / Format`, `CI / Lint`,
`CI / Test`, and `CI / Build`. The jobs intentionally repeat setup rather than
sharing `node_modules`, keeping each result independent and immediately
visible.

Reviewing the workflow structure or YAML locally does not prove hosted
execution. After pushing, confirm the workflow runs successfully and that a
newer push cancels an obsolete run for the same branch or pull request before
requiring all four CI checks in branch protection.

### E2E smoke (Playwright)

A fifth job, `CI / E2E smoke` (Playwright M2.3), runs a small tagged
Playwright selection on every CI run. It is **not required** in branch
protection. The owner decides when to require it, based on its record across
real PR runs.

The job:

1. Installs locked dependencies with `npm ci`.
2. Restores the Playwright browser cache. Its key includes the exact locked
   `@playwright/test` version, so a version change never reuses old browser
   builds. On a cache miss it runs
   `npx playwright install --with-deps chromium firefox`; on a hit it runs
   `npx playwright install-deps chromium firefox` for the system libraries.
3. Starts a virtual audio device (PR #202 review): it installs PulseAudio,
   starts the daemon, loads a null sink and makes it the default, and fails
   unless the daemon runs and the null sink exists and is the default. Hosted
   runners have no audio device, and without one Firefox never finishes
   resuming an `AudioContext`, so playback stays at “starting”. The sink is CI
   infrastructure only: the real Web Audio implementation runs, and no
   application code changes. A later step stops the daemon and fails if it
   is still running.
4. Lists the selection and fails if either browser project has fewer than
   ten `@smoke` tests (the current selection, since M2.10B), so a project or
   a tagged test cannot be dropped silently. This is a count, not a check of
   which tests are tagged.
5. Runs `npm run test:e2e:smoke` (`playwright test --grep @smoke
--project=chromium --project=firefox --retries=0`). Every configured web
   server starts, as in local runs: the dev fixture and a fresh production
   build served by `vite preview`.
6. Lists the open-groups specs, selected by path
   (`tests/e2e/open-groups/`) in the ordinary `chromium` and `firefox`
   projects, and fails if either project has fewer than the 210 meaningful
   cases of their inventory (the complete long-group matrix included,
   CN-5B-7, with the split and merge controls on every case, structural
   editing controls PR 1), or if the selection reaches any other spec. It
   runs unless the smoke step was skipped. Through CN-5B-7 these specs ran
   in isolated `chromium-open-groups` and `firefox-open-groups` projects
   against a second build with the open-groups switch substituted; CN-5B-8
   removed the switch, those projects and their servers (gate G-E, decision
   G-E-6).
7. Runs every open-groups spec: `npx playwright test tests/e2e/open-groups/
--project=chromium --project=firefox --retries=0`, with its own report
   (`.playwright/report-open-groups/`) and results
   (`.playwright/test-results-open-groups/`) directories, so a smoke
   failure's artifacts are kept. `pages.yml` has no Playwright step, and the
   `package.json` smoke script is unchanged.
8. Runs whether the tests passed or failed, and fails if any process still
   matches the expected Playwright command patterns: the web servers' private
   `.playwright/` paths (the dev cache and the preview output) or a browser
   from the `ms-playwright` cache. This is an
   additional safeguard that relies on those command lines, not an
   exhaustive guarantee that no test process survives. Playwright's own
   `webServer` teardown is what stops the servers.
9. On failure, uploads the HTML reports (`.playwright/report/`,
   `.playwright/report-open-groups/`) and the failing tests' traces and
   screenshots (`.playwright/test-results/`,
   `.playwright/test-results-open-groups/`) as the `e2e-smoke-report` artifact,
   kept for 14 days. Open a report with
   `npx playwright show-report <dir>` and a trace with
   `npx playwright show-trace <trace.zip>`.

The `@smoke` tests, each in Chromium and Firefox:

- `divisions.spec.ts`: pointer placement of a punctum before a division at
  1440px, with Undo/Redo.
- `divisions.spec.ts`: keyboard Tab traversal note → division → note, Enter
  selection and Backspace deletion at 1440px.
- `pointer-activation.spec.ts`: the #121 division click at 1440px (the press
  must not move the score before the click).
- `local-persistence.spec.ts`: nothing saved on first load; a committed edit
  survives refresh with fresh history; Undo/Redo persist.
- `contiguous-selection.spec.ts`: a native Shift-click range across systems,
  then keyboard contraction, Tab focus browsing and editing guards at 1440px
  (M2.6).
- `musical-passage-clipboard.spec.ts`: a rejected partial-neume copy, then
  keyboard copy, paste after a note, a held-key repeat paste and Undo/Redo
  at 1440px (M2.6).
- `pes-subpunctis.spec.ts`: Pes subbipunctis and Pes subtripunctis chosen
  from the real Podatus family menu, each with its exact placement ghost,
  native pointer placement with exact saved kind and contours, Undo/Redo of
  a placement and T/I recall at 1440px (M2.7, the neume-palette placement
  representative).
- `liquescent-notation.spec.ts`: the owner's Dominican Salve Regina work in
  progress hydrated without a write, then continued with "Ad te" after its
  final division through the contextual Insert, a remembered Epiphonus with T
  and I, whole-neume movement and lyric entry, checked against the exact
  saved document at 1440px (M2.8, the real-transcription representative).
- `continuous-lyrics.spec.ts`: L on a focused note, then sequential lyric
  entry with minus, underscore and Space, an occupied-anchor pause, Greek
  text, click commit, native Tab, a blocked invalid draft and Escape, checked
  against the exact saved anchors at 1440px (M2.9, the lyric-entry
  representative).
- `word-composition.spec.ts`: on the bundled Kyrie XI, a native click selects
  the first melisma flat through the sticky tools, then the adjacent compact
  note, which deselects the flat, at 1440px (M2.10B, the issue #123
  accidental and compact-note selection representative).

That is ten tests per browser project: M2.3 started with four, M2.6 added
two, M2.7 added the neume-palette placement test, M2.8 the
real-transcription workflow, M2.9 the lyric-entry workflow and M2.10B the
Kyrie XI accidental selection. The CI count check follows this number.

**Hosted run record (M2 closeout audit, 2026-12-09, at `master` `434a0e0`).**
Every `CI` workflow run created from 2026-11-23 to 2026-12-09 was listed
(`gh run list --workflow CI`), and each run's jobs were read through the
Actions API. 67 runs were found. 60 contained the `E2E smoke` job and all 60
passed it, with no failure: 34 `pull_request` and 26 `push` runs. The other
7 (4 `pull_request`, 3 `push`) ran before the job existed. The first run
with the job was 45145831510 (2026-11-23, the M2.3 branch, at `ce4cc7c`); the
last was 48249386600 (2026-12-09, the push of `434a0e0`). Each run tested
both Chromium and Firefox with the selection current at its revision. The
selection grew over this period: four tests per browser at M2.3, with
neume-palette placement (`pes-subpunctis`) from M2.7 and ten tests per browser
since M2.10B. So early runs did not contain every current smoke test.
Markdown-only changes skip the workflow and are not counted. The job stayed
non-required throughout; whether to require it is a separate owner decision,
outside M2. The raw run list is kept with the owner's M2 closeout audit
evidence.

Selection rules: tag with `{ tag: '@smoke' }` only representative, fast tests
that are not sensitive to fonts or to large geometry matrices, and none with a
known open intermittent failure. The #121 double-click test (issue #127) is
excluded for that reason.

**Interpreting results.** There are no retries, so any failure is a real
signal: a regression, an environment difference on the hosted runner, or an
intermittent defect. Investigate it from the artifact. Do not rerun until
green, and do not add retries or weaken the test. Record intermittent hosted
failures in an issue. A green smoke run is not the full suite: run
`npm run test:e2e` locally for complete coverage.

### GitHub Pages deployment

The separate `Deploy to GitHub Pages` workflow runs on every push to `master`,
including documentation-only changes, and supports manual dispatch on `master`.
Other branches cannot build or deploy through this workflow; pull requests do
not publish. Existing CI checks and branch protection are managed separately.

`Verify and build Pages artifact` has only `contents: read` permission. It uses
`.nvmrc` and `npm ci`, then runs formatting, lint, tests and the production build
before uploading `dist/`. `Publish to GitHub Pages` depends on that job's success
and has only `pages: write` and `id-token: write` permissions. It configures Pages
and deploys the uploaded artifact through the `github-pages` environment without
checking out source or running application build scripts. Deployments are
serialized without canceling an in-progress run.

Follow the [README setup steps](../README.md#public-preview-and-deployment) to
enable Pages or manually rerun deployment. Local checks and a passing PR CI run
do not prove hosted deployment. After deployment, verify `https://chantpad.com/`
in Firefox and Chromium: all assets load without 404s, the title and preview
notice appear, and a basic editor interaction works. Record these checks as
pending owner deployment until the site can actually be tested.

## Climacus and Porrectus regressions

The domain, command, and layout suites cover strict contours, stable survivor
identities, Porrectus equal-outer-pitch deletion to a Bistropha (rejected
before CN-5B-4, and still rejected with a final mora), movement validation,
atomic history, approved ribbon/diamond geometry, first-note lyric anchors, and
preview/commit parity across reflow. Tool mapping and accessibility matrices
include both kinds. Verify their toolbar and graphical entry, keyboard editing,
placement cancellation, and actual focus behavior in the browser.

The refined Porrectus (porrectus-refinement) is pinned by its own approved
record (`docs/verification/porrectus-refinement/approved-recipes.json`).
The superseded Porrectus entries still pin every non-paint value.
`layout/porrectus-contours.test.ts` asserts that the declared ink and
selection bounds equal analytical path extrema over wide intervals and
lengthened stems.

## Extension checklists

### Add a semantic neume kind

- Update the discriminated union and fixed tuple in the
  [domain model](domain-model.md).
- Extend runtime validation, lookup-dependent normalization where applicable,
  movement switches, layout geometry, lyric alignment, and accessible labels.
- Update exhaustive switches and add invariant, rejection, identity, command,
  layout, and accessibility tests.
- Do not assume the kind is graphically placeable.

### Make a kind graphically placeable

- Add it deliberately to the graphical-kind union and editor tool mapping.
- Extend placement contours, typed resolver results, preview input/output,
  connector geometry, and commit handling.
- Test system hit behavior, snapping, complete-neume midpoint boundaries,
  unrestricted semantic insertion, long documents, reflow, and preview/commit parity.

### Change connector or notehead geometry

- Update shared geometry and painted-bound expectations; do not derive ink-part
  cardinality from semantic note count.
- Keep intended joins as continuous filled contours, and test adjacent
  contacts at fractional scale. Preserve intentional disconnected components
  such as Scandicus (1,1); never require blanket neume ink connectivity. Test both note controls and musical anchors
  independently of ink bounds.
- Test compact spacing, following-neume spacing, wrapping thresholds,
  selection outlines, lyric anchors, and preview/commit parity.
- Review whether exact-fit and oversized-neume progress cases still hold.

### Change `ChantLayout`

- Update every pure layout assertion and rendering consumer.
- Preserve or deliberately revise the documented absolute-coordinate and
  `startNeumeIndex` contracts.
- Update score totals and multi-system interaction resolvers when affected.

### Change accessibility descriptions

- Update the pure helper tests for every neume constituent and selected state.
- Check singular/plural score totals across multiple systems.
- Manually verify label relationships and keyboard use in the browser.

### Change command or history behavior

- Test acceptance, rejection, exact-reference no-op behavior, immutability,
  structural sharing, ID preservation, one history entry, undo/redo, and future
  clearing after a replacement edit.
- Update [commands and history](commands-and-history.md) when the contract
  changes.

## Verification artifact policy

The [verification index and audit](verification/README.md) distinguishes approved
engraving references, reusable fixtures, historical drivers and generated outputs.
Browser diagnostics belong in system temporary directories; committed specimens
and historical evidence must not be refreshed as a side effect of test runs.
These scripts remain separate from Vitest and CI.

## Browser verification runner

Retired in M2.17. The custom browser verification runner
(`npm run verify:browser`, `npm run test:verify-runner`), its manifest and
`smoke` preset and its last two drivers (the audio drivers) were removed;
Playwright is the single browser-test runner. Its launcher and the dev
fixture page moved to `tests/e2e/` (see
[Servers, isolation and output](#servers-isolation-and-output)). The
[runner guide](verification/runner/README.md) remains as an archival record
with recovery commands. The non-routine scripts under
[`scripts/verification/`](../scripts/verification/README.md) are manual
tools, not tests.

## Playwright end-to-end tests

Playwright Test began as the M1 pilot beside the standalone drivers and the
runner; M2 migrated every driver, and M2.17 retired the runner. The M1
results, crosswalk and known differences are in the
[M1 verification record](verification/playwright-m1/README.md).

The [M2 plan](plans/playwright-m2-migration.md) migrated the drivers one
group at a time. Each migration adds a "Playwright migration" crosswalk to
the driver's own verification record. A driver is retired only after the
owner accepts that crosswalk. M2.1 retired the divisions driver; see the
[divisions record](verification/divisions/README.md#playwright-migration-m21).
M2.2 retired the local-persistence driver; see the
[local persistence record](verification/local-persistence/README.md#playwright-migration-m22).
M2.5 retired the `bundled-example`, `editor-toolbar`,
`score-focus-reparenting` and `css-zoom-toolbars` drivers; see each driver's
record. M2.6 retired the `contiguous-selection` and
`musical-passage-clipboard` drivers; see the
[contiguous selection record](verification/contiguous-selection/README.md#playwright-migration-m26)
and the
[clipboard record](verification/musical-passage-clipboard/README.md#playwright-migration-m26).
M2.7 retired the `repeated-note-neumes`, `pes-subpunctis` and
`compound-directional-neumes` drivers; see the
[repeated-note record](verification/repeated-note-neumes/README.md#playwright-migration-m27),
which also holds the shared results and negative controls, the
[Pes subpunctis record](verification/pes-subpunctis/README.md#playwright-migration-m27)
and the
[compound directional record](verification/compound-directional-neumes/README.md#playwright-migration-m27).
M2.8 retired the `extended-scandicus-climacus` and `liquescent-notation`
drivers; see the
[extended Scandicus and Climacus record](verification/extended-scandicus-climacus/README.md#playwright-migration-m28),
which also holds the shared results and negative controls, and the
[liquescent notation record](verification/liquescent-notation/README.md#playwright-migration-m28).
M2.9 retired the `continuous-lyrics` and `lyric-move` drivers; see the
[continuous lyrics record](verification/continuous-lyrics/README.md#playwright-migration-m29),
which also holds the shared results and negative controls, and the
[lyric move record](verification/lyric-move/README.md#playwright-migration-m29).
M2.10A retired the `vowel-alignment`, `lyric-spacing` and
`lyric-spacing-selection-cue` drivers; see the
[vowel alignment record](verification/vowel-alignment/README.md#playwright-migration-m210)
and the
[lyric spacing record](verification/lyric-spacing/README.md#playwright-migration-m210),
which holds both lyric-spacing crosswalks, the shared results and the
negative controls. The legacy smoke preset is now `audio-playback` alone.
M2.10B retired the `word-composition` driver and, with it, the runner path to
the shared `intra-syllable-grouping/browser-review.mjs`, which M2.16 later
deleted (its crosswalk stays); see the
[word composition record](verification/word-composition/README.md#playwright-migration-m210),
which holds its crosswalk, the five corrected issue #123 assumptions, the
results and the negative controls.
M2.11A retired the Chromium-only `clefs` driver; `tests/e2e/clefs.spec.ts`
covers the required initial clef in Chromium and Firefox; see the
[initial clef record](verification/clefs/README.md#playwright-migration-m211a).
Every remaining runner driver supports both browsers. M2.11B retired
`mid-score-clefs`; `tests/e2e/mid-score-clefs.spec.ts` covers mid-score clefs
and custodes in Chromium and Firefox; see the
[mid-score clef record](verification/mid-score-clefs/README.md#playwright-migration-m211).
No dev-fixture driver remains in the runner. M2.12A retired `note-modifiers`
and `note-shapes`; `tests/e2e/note-modifiers.spec.ts` and
`tests/e2e/note-shapes.spec.ts` cover rhythmic signs and authored note forms
in Chromium and Firefox; see the
[note-modifier record](verification/note-modifiers/README.md#playwright-migration-m212a)
and the [note-shape record](verification/note-shapes/README.md#playwright-migration-m212a).
M2.12B retired `vertical-episemata` and `vertical-episemata-context`;
`tests/e2e/vertical-episemata.spec.ts` and
`tests/e2e/vertical-episemata-context.spec.ts` cover authored vertical
episemata and the contextual note-properties panel in Chromium and Firefox;
see the
[vertical-episema record](verification/vertical-episemata/README.md#playwright-migration-m212b).
M2.13 retired `b-accidentals` and `b-accidentals-acceptance`;
`tests/e2e/b-accidentals.spec.ts` and
`tests/e2e/b-accidentals-acceptance.spec.ts` cover written B accidentals and
their acceptance regressions in Chromium and Firefox; see the
[accidental record](verification/b-accidentals/README.md#playwright-migration-m213).
By owner decision, M2.13 dropped automated historical-build testing: no older
build of the application is built or run, so whether an older build refuses
a newer document is not verified automatically (see the
[cross-build decision](verification/b-accidentals/README.md#cross-build-compatibility-decision-m213)).
M2.14A retired `neume-ledger-lines`; `tests/e2e/neume-ledger-lines.spec.ts`
covers derived neume ledger lines, their containment and extreme pitches at
1440px and 320px in Chromium and Firefox; see the
[ledger-line record](verification/neume-ledger-lines/README.md#playwright-migration-m214a).
M2.14B retired `dynamic-vertical-layout`;
`tests/e2e/dynamic-vertical-layout.spec.ts` covers dynamic vertical system
layout (real lyric fonts, stacking, clipping, Et Jesum, reflow, placement,
print media, 150% CSS zoom and adjacent extreme systems) at 1440px and 320px
in Chromium and Firefox; see the
[vertical-layout record](verification/dynamic-vertical-layout/README.md#playwright-migration-m214b).
M2.15 is split into M2.15A (Basic Audio Playback) and M2.15B (selection,
speed and follow-along). M2.15A adds `tests/e2e/audio-playback.spec.ts`,
which covers Audio 1 playback on the real Web Audio clock in Chromium and
Firefox; its crosswalk is accepted, but it retires nothing. M2.15B adds
`tests/e2e/audio-follow-along.spec.ts`, which covers start from selection,
speed, the sounding-note cue against the real audio clock (an in-page cue
recorder in `audio.ts`) and follow scrolling in Chromium and Firefox. Its
crosswalk and its correction of AP1's clock read are accepted; it also
retires nothing
([crosswalk](verification/audio-playback/README.md#playwright-migration-m215b)).
`tests/e2e/playback-pinning.spec.ts` is the issue #156 (AF9) regression: it
hands batched IntersectionObserver entries to the playback slot's own
observer callback, in Chromium and Firefox
([record](verification/audio-playback/README.md#pinned-controls-with-batched-observer-entries-issue-156)).
It is not part of the two audio specs' repeat matrix.
`tests/e2e/follow-manual-scroll.spec.ts` is the issue #156 (AF6) regression
for [manual scroll precedence](playback.md#follow-scrolling): a test-only
hold on the page's audio clock, released from the input's own capture-phase
listener, makes the input-then-decision order deterministic, and reveals are
observed as the app's `scrollBy` calls. Touch scrolling is checked in
Chromium only (DevTools protocol); Playwright cannot send a native touch
scroll in Firefox, so the touch classification is otherwise unit-tested.
It is also outside the repeat matrix
([record](verification/audio-playback/README.md#manual-scroll-precedence-issue-156-af6)).
For issue #156, AF1–AF3 check the cue frame by frame against the audio clock
(no change before its boundary, none more than one frame after the first
frame that reached it, no systematic lateness; a bounded exception for the
natural end's final clearing), with deterministic negative controls built
from each run's own log. AF5–AF11 sample follow geometry synchronously with
each cue change. Each execution attaches a `cue-coverage` annotation;
[`cue-coverage.mjs`](verification/audio-playback/cue-coverage.mjs) checks a
repeat run's JSON report for per-transition coverage
([record](verification/audio-playback/README.md#frame-relative-cue-timing-issue-156)).
M2.16 audited the non-routine diagnostic scripts
([audit](plans/playwright-m2-diagnostic-audit.md)): it relocated the geometry
comparison to [`scripts/verification/`](../scripts/verification/README.md),
deleted 22 superseded scripts and kept five reference generators in place
([index](verification/README.md#reference-provenance-generators)). None of
them is a routine or CI check. M2.17 removed both audio drivers with the
runner itself, on the accepted M2.15A and M2.15B crosswalks, and moved the
launcher and the dev fixture into `tests/e2e/` (see the
[M2.17 plan](plans/playwright-m2-17-runner-retirement.md), the
[M2 plan](plans/playwright-m2-migration.md#milestones) and the
[audio record](verification/audio-playback/README.md#m217-runner-retirement)).
The legacy `audio-playback` smoke preset was intentionally retired with it;
the hosted `@smoke` selection still does not exercise audio. Since PR #202
the hosted open-groups step runs one playback spec
(`open-groups/unnamed-groups.spec.ts`, and the playback cases of
`long-groups.spec.ts`), on the virtual audio device; the ordinary audio
specs stay out of hosted CI until that device has a record of reliability.
After M2.6 the legacy runner's `smoke` preset had no Firefox dev-fixture
job: cross-browser interaction smoke coverage is the hosted
[`@smoke` selection](#e2e-smoke-playwright). The runner was retired in M2.17.
M2.4 investigated the issue #123 driver failures with focused specs
(`extended-scandicus-climacus`, `word-composition`, `note-modifiers`); see the
[investigation record](verification/issue-123/README.md). M2.8 absorbed the
`extended-scandicus-climacus` reproduction into the full port, and M2.10B the
`word-composition` one. M2.12A kept the `note-modifiers` regression unchanged
in the full port.

### Layout and division of labour

- Vitest keeps pure domain, state, layout and geometry tests. Playwright is
  for workflows that need a real browser: native pointer and keyboard input,
  focus, dialogs, file choosers, downloads, storage and refresh.
- Specs live in `tests/e2e/<area>.spec.ts`; shared code only in
  `tests/e2e/helpers/`. `playwright.config.ts` is at the repository root and
  `tsconfig.e2e.json` type-checks both as part of `npm run build`.
- No page-object layer. Prefer role and label locators, web-first `expect`
  assertions and `expect.poll`; never fixed sleeps. Use native
  `page.mouse`/`page.keyboard`/`locator.click` for user actions, not DOM
  event dispatch. `page.evaluate` is for controlled fixture setup (mounting a
  document, centring a target) or reading state with no user-facing view
  (rendered stable IDs, the localStorage cache); say why in a comment.
- A known product defect is recorded with `test.fail()` and a comment that
  names the contract it breaks, rather than weakening or skipping the
  assertion.
- Shared helpers: `dev-fixture.ts` (open the fixture, mount a document),
  `punctum-score.ts` (plain punctum scores with divisions and lyrics),
  `score.ts` (rendered order, centring, waiting two frames, page containment)
  `preview-document.ts` (the production preview's Document header: cache
  reads, `openWithCache` setup, native dialogs, file input/chooser and
  downloads), `passage.ts` (selection and clipboard) and `palette.ts`
  (neume-family menus and variants, a visible staff point, placement with a
  ghost-versus-committed ink check, native note selection, pointer-target
  ownership and rendered group geometry, M2.7) and `audio.ts` (an init-script
  probe that subclasses the real `AudioContext` to record oscillator
  scheduling and tap the destination signal, plus the playback-group
  locators, M2.15A; an in-page sounding-cue recorder on the audio clock and
  its timing check, M2.15B).
  The helper `revealCentered` also centres the horizontally scrolled score
  viewport, because Firefox's `scrollIntoView` does not scroll it for an SVG
  group.
- When comparing with the app's own geometry, measure with
  `getBoundingClientRect()`, as the app does. For SVG elements in Chromium,
  `locator.boundingBox()` reads CDP box quads, which can differ by about a
  pixel or more. To show that something does _not_ happen after an
  animation-frame reveal, wait two frames (`frames`) rather than a fixed
  delay.
- Fault injection and other browser-internal setup (a throwing
  `Storage.prototype.setItem`, a corrupt cache) are controlled setup through
  `page.evaluate`; say so in a comment. Synthetic events stand in for user
  input only when no native path exists, and the test name says so (for
  example the `isComposing` guard check). `CDPSession` is used only where
  Playwright has no native path, and only in Chromium: real IME composition
  (input-method commands), page-scale pinch zoom
  (`Emulation.setPageScaleFactor`) and native touch input for follow
  scrolling (`Input.dispatchTouchEvent`).

### Setup

```bash
npm ci
npx playwright install chromium firefox
```

Playwright downloads its own Chromium and **patched Playwright Firefox**
(Juggler protocol) into `~/.cache/ms-playwright`, pinned to the exact
`@playwright/test` version in `package.json`, not any Chromium or Firefox
installed on `PATH`. On a Linux machine missing shared libraries, install them with
`sudo npx playwright install-deps chromium firefox` (or `install --with-deps`).

### Commands

```bash
npm run test:e2e                                  # both browsers, all specs
npm run test:e2e -- --project=firefox             # one browser
npm run test:e2e -- divisions                     # one spec file
npm run test:e2e -- -g "Tab traverses"            # tests matching a title
npm run test:e2e -- --repeat-each=5               # local stability check
npm run test:e2e:smoke                            # the hosted CI smoke selection
npx playwright show-report .playwright/report     # HTML report
npx playwright show-trace <trace.zip>             # failure trace
```

### Servers, isolation and output

Playwright's `webServer` starts four servers for every invocation through the
[`tests/e2e/support/vite-server.mjs`](../tests/e2e/support/vite-server.mjs)
launcher (the repository's own `vite.config.ts`, loopback, the given port,
strict: an occupied port fails the start instead of being retried; moved from
`docs/verification/runner/` and trimmed in M2.17):

- the Vite **dev** server at `http://127.0.0.1:5180` with a private dependency
  cache, for the development-only
  [`tests/e2e/fixtures/browser-fixture.html`](../tests/e2e/fixtures/browser-fixture.html)
  fixture (moved from `docs/verification/placement/` in M2.17). A fixture is
  wire data: the page validates it with `validateDocument` (a missing
  `accidentals` means none) and mounts the validated document, so an invalid
  fixture fails its mount (CN-3b). There is no unchecked mounting path;
- a fresh `vite build` into `.playwright/preview-dist/` served by
  **`vite preview`** at `http://127.0.0.1:4180`, so preview specs exercise
  built assets, never the dev server or `dist/`;
- the dev server also serves
  [`tests/e2e/fixtures/group-fixture.html`](../tests/e2e/fixtures/group-fixture.html)
  (CN-5B-5; the ordinary dev server's since CN-5B-8), which mounts an
  in-memory document of kind-less groups, named or unnamed, without a
  native file. It checks each one with the domain (`validateGroup`, ID
  uniqueness, divisions, lyric anchors, accidentals) instead of the native
  reader, and exposes the source's split, merge and insertion commands
  (`window.groupFixtureCommands`, owner decision O7). It is never part of
  `npm run build`: on the production preview, a spec loads the same
  document through the application as its cached v11 file
  (`helpers/group-fixture.ts`). Through CN-5B-7 the launcher's
  `--open-groups` flag built a second dev server (5181) and optimized build
  (4181) with the open-groups switch substituted; CN-5B-8 removed them.

The open-groups specs live in `tests/e2e/open-groups/` and run in the
ordinary `chromium` and `firefox` projects, on the dev server and the
production preview. `activation.spec.ts` (`@smoke`) checks, by behaviour,
that both surfaces admit an unnamed group: the dev fixture and the
production preview mount and draw one, and Note entry in both application
pages joins a contour no figure has to the same group. It replaces the
CN-5B-7 activation probes and `open-groups-isolation.spec.ts`, which
checked the disabled state (the CN-5B-8 verification record reconciles the
inventory). The application saves native v11 (CN-5B-6; the only version
written since CN-5B-8): `unnamed-groups.spec.ts` asserts the autosaved v11
bytes of an edit, and `persistence.spec.ts` drives the real application at
`/` on both servers through hydration and recovery, autosave across reload,
export and import, cross-tab protection and the clipboard.
`activated-editing.spec.ts` (CN-5B-8) covers, on the production preview,
continuous Note entry past five notes (one group of twelve, one Undo and
Redo per note, save and reload), split and merge of an unnamed group with S
and J (the left part keeps the group's ID; each undone and redone), the
relaxed deletion (a Torculus resupinus whose survivors form no figure stays
one unnamed group; undone and redone), and history depth (an 80-note entry
session undone to the empty score and redone to its end).
`structural-editing.spec.ts` (ordinary projects) drives split and merge in
the production preview, on named figures and, since CN-5B-8, a merge whose
result is an unnamed group: the Group row's presence and tab
order, pointer, panel keyboard and S and J operation with one Undo each,
focus on the selected note, save and reload, the S and J scope (an
unselected focused note, Shift, autorepeat, the panel and a text input),
refusals explained once in the panel alert or the status region, and the row
at 320 and 390 pixels by touch and keyboard.
`structural-insertion.spec.ts` (ordinary projects) drives insertion:
arming from the Group row, a run before one anchor, the pointer's
height choosing the pitch after the last note, Left and Right clamped, a
candidate whose result is an unnamed group (through CN-5B-7 refused),
Shift+Enter, Shift+click and New group refused, undo and redo keeping the
boundary, the Lyrics handoff and return, one Escape, save and reload, and the
row at 320 and 390 pixels. `native-v11-reader.spec.ts`
(ordinary projects) checks that the production preview imports and recovers
v11 files of named figures and of an unnamed group, saving each as v11, and
one that fits the 1 MiB limit only as v11 (through CN-5B-7 refused by the
v10-size check that decision G-E-3 removed). `long-groups.spec.ts` (CN-5B-7, optimized build only)
exercises groups of 46, 128 and 255 notes at 1440, 390 and 320 CSS pixels
wide in the real application, the full matrix in every run, hosted CI
included (owner decision 5 at G-D); `CHANT_LONG_GROUP_MATRIX=reduced` takes
only 255 notes at 320 pixels, for focused local development. Each case
checks drawing, reach and numbering of every note, pointer and keyboard
selection, moves, marks and deletion at both ends and the middle, save and
reload, Tab and Shift+Tab between every pair of neighbouring notes (in
chunks of at most 64 steps per test), the complete playback schedule and a
played tail with follow-along, and Note entry at the technical limit. The
fixture page also runs the loaded build's real split, merge and insertion
commands (`window.openGroupsCommands`) on the fixture of
`long-group-structural-edits.test.ts`; each result is checked for equality
with the expected document (note IDs and marks, the placed flat, lyric
anchors) and then mounted, drawn, reached and selected. Since structural
editing controls PR 1, each case also splits and merges through the Group
row and S and J at the first, middle and last joins (each part drawn,
reached and numbered, the note selected and focused, the merge restoring the
document), saves, reloads and schedules a split result, and merges with the
previous group or shows the reason it cannot (a syllable on the group, or
the technical limit at 255 notes). Since PR 2, each case also inserts through the Group
row's Insert note before and after at the first, middle and last notes (a
run of two at one boundary, landing in order, then undo and redo keeping
the boundary, one Escape ending on the last inserted note, the group drawn,
reached and numbered, and two Undos restoring the document); at 46 and 128
notes it saves, reloads and schedules an insertion result, and at 255 notes
it shows the limit reason on both buttons, then after one deletion accepts the 255th note and refuses
the 256th. The uninterrupted play-through and the
screenshots are `scripts/verification/long-group-usability/`, since a whole
255-note score plays longer than the test timeout, which is not raised.

Each spec selects its origin with `test.use({ baseURL })` from
`tests/e2e/helpers/origins.ts`. `reuseExistingServer` is off: if anything
already listens on any of these ports, the run fails instead of testing it. Every
test gets a new browser context, so storage starts empty and owner data is
never touched. Playwright stops both servers after the run, including after
failures. Reports, traces, failure screenshots, the preview build and the
Vite cache all go to the ignored `.playwright/` directory;
nothing generated is committed.

### Limits

The specs replace the drivers retired in M2.1, M2.2, M2.5, M2.6, M2.7, M2.8,
M2.9, M2.10A, M2.10B, M2.11A, M2.11B, M2.12A, M2.12B, M2.13, M2.14A and
M2.14B, and the audio drivers (M2.15A and M2.15B crosswalks; removed in
M2.17).
Playwright is not part of the standard local gate. Hosted CI runs only the
non-required [`@smoke` selection](#e2e-smoke-playwright) and the
open-groups specs. Like the retired
drivers, it is headless: it does not establish foreground window focus, OS zoom, native
popups such as the select list, an OS IME (Chromium's input-method
composition is exercised through CDP) or spoken screen-reader output. WebKit,
visual snapshots and the full suite in hosted CI are later milestones.

## Feature-specific verification index

Current general requirements are above; detailed feature records and historical
results are linked here. Apply the current verification tier to changed behavior
and consult the owning record for feature-specific assertions and manual checks.

- [Initial engraving and compound contours](verification/engraving/README.md), [Climacus and Porrectus](verification/climacus-porrectus/implementation.md), and [compound directional neumes](verification/compound-directional-neumes/README.md).
- [Persistent placement](verification/testing-history.md#persistent-graphical-placement-regressions), [lyrics and word composition](verification/testing-history.md#anchored-lyric-regression-coverage), and [clefs and custodes](verification/testing-history.md#stage-6b-explicit-clefs-and-custodes).
- [Persistence, note modifiers and authored note forms](verification/testing-history.md#local-persistence-verification-stage-7a), [episemata and accidentals](verification/testing-history.md#authored-vertical-episemata-stage-8c), and [repeated and extended neumes](verification/testing-history.md#repeated-note-neumes-stage-9a).
- [Stage 9C intra-syllable grouping](verification/intra-syllable-grouping/README.md), including checkpoint-specific evidence and acceptance status.
- [Browser verification runner](verification/runner/README.md) (archival since M2.17) for its historical Maintenance B and C results; [verification index](verification/README.md) for evidence policy.

- Neume palette A: [repeated-note neumes](verification/repeated-note-neumes/README.md),
  [Pes subpunctis](verification/pes-subpunctis/README.md) and
  [compound directional neumes](verification/compound-directional-neumes/README.md):
  `repeated-notes.test.ts`, `pes-subpunctis.test.ts`,
  `pes-subpunctis-geometry.test.ts`, `compound-directional.test.ts` and
  `compound-directional-geometry.test.ts`, plus
  `tests/e2e/repeated-note-neumes.spec.ts`, `pes-subpunctis.spec.ts` and
  `compound-directional-neumes.spec.ts` (family menus, placement ghosts,
  native placement, contextual editing, normalization and persistence at
  1440px and 320px in Chromium and Firefox). The legacy drivers were retired
  in M2.7.
- [Compositional neume architecture](verification/compositional-neume-architecture/README.md):
  CN-1a `classify-contour.test.ts`, CN-1b `deletion-normalization.test.ts`,
  and CN-2 `neume-figure-of-notes.test.ts` (the former
  `neume-of-contour.test.ts`), `structural-neume-edit.test.ts`,
  `insert-note-in-neume.test.ts`, `split-neume.test.ts`,
  `merge-neumes.test.ts`, `structural-neume-accidentals.test.ts` and
  `structural-neume-contracts.test.ts` (bounded inventories T1–T6 with
  asserted case counts, the inverse contract with X2 and the retired X1
  counted, history,
  selection, test-only persistence and the bundled-example sweep); CN-3a.1
  `note-group.test.ts` (seam contracts over the dense T1/T2 domain, tuple
  ownership, sparse arrays and type tests), the deletion outcome digest in
  `deletion-normalization.test.ts`, `command-family-pins.test.ts` (per-case
  outcome digests, with `OUTCOME_LINES` to dump a group's lines) and
  `command-supplemental-pins.test.ts` (named migration-sensitive cases);
  CN-3a.2 named malformed-input characterizations in the move, clipboard and
  clef suites (its differential was retired in CN-3a.4; CN-3c retired the
  test-only `legacyMapNeumeNotes`, and each characterization now states the
  pre-CN-3a.2 result inline as the stored kind over the mapped notes); CN-3a.3
  `intent-constructors.test.ts` (the bounded-tuple guard of the constructors,
  graphical-entry cardinality and their malformed-input differences) and
  `group-cardinality.test.ts` (out-of-range tuples rejected by every
  converting command); CN-3b `persistence-baseline-pins.test.ts` (bundled
  bytes and layouts, one fixture per schema version, the wire inventory and
  the reader and writer error matrices) and `stored-kind-boundary.test.ts`
  (decode and encode rejection of a stored kind that disagrees with its
  notes; since CN-3d, the encoder's rejection of any own `kind`). CN-3b also
  routes every browser fixture through the native reader (all 16 dev-fixture
  specs). CN-3c adds the fixture constructors and their self-tests
  (`neume-test-support.test.ts`) and moves test inputs to them by subject; its
  inventory and class-M dispositions are in the record. CN-3d switches the
  stored representation: the frozen deletion reference runs through a
  group-level adapter, the malformed comparisons are split (39 N comparisons
  kept, 95 K1/K2 retired, K2 and authored-notation robustness cases added),
  and the decoded-JSON pins compare through the compatibility projection.
  CN-3e retires the frozen reference and its N comparisons. In
  `deletion-normalization.test.ts` the **permanent regression evidence** is:
  - the per-case outcome digest (22 per-variant SHA-256 pins and a total,
    over the 143,909-case generator);
  - the transition table and the absent-ID set;
  - the named policy cases;
  - the identity, immutability and validity postconditions;
  - the malformed-group robustness tests (K2, authored notation, duplicate
    IDs, and the CN-3d review regression).

  The 143,909 reference agreements, the 134 malformed comparisons and their
  21 difference rows are **historical evidence only**, kept in the
  verification record. A deletion-policy change follows plan 7.3 ("Changing
  the policy later"), and the digest is never regenerated to pass.

  CN-4a adds `supplemental-geometry-pins.test.ts`, the **permanent
  supplemental geometry pins** (accidentals, ledgers, staffless icons,
  alternate origins, four- and five-note mark subsets and larger intervals).
  Each case is the exact `JSON.stringify` line of its geometry, property
  order included, and each group pins a SHA-256 digest, a case count and a
  throw count. They were captured against unchanged production and are never
  regenerated in CN-4: a mismatch is a stop condition. CN-4a also adds the
  engraving resolver's tests under `layout/engraving/`:
  `engraving-inventory.test.ts` (invariants I1–I7 over the resolution
  inventory, with pinned profile, shape and junction tables) and
  `resolve-engraving.test.ts` (precedence, purity and a named construction
  for every inventory row). CN-4b adds `build-construction-body.test.ts`:
  the authored-form guards and liquescent precedence through
  `buildNeumeGeometry`. CN-4c restates its out-of-contract case (a composite
  draws only its resolved parts) and adds, in `engraving-inventory.test.ts`,
  a check of the pinned junction table against executed constructions.
  CN-5B-1 adds the open resolver's tests, which leave the CN-4 files
  unedited. `resolve-group-engraving.test.ts` shows the single entry point
  returns exactly `resolveEngraving`'s construction for every CN-4 inventory
  case. `resolve-open-engraving.test.ts` covers each procedure row at its
  boundaries, totality by case analysis over the capped cursor states, the
  bounded enumerations (19,531 short contours, with their 74 pinned junction
  combinations; 11,204 wide-interval groups), seeded and generated long
  groups up to 1,000 notes with generated marks, the input contract and
  junction selection. `open-engraving-test-support.ts` asserts the
  invariants (tiling, junctions, no descending join, no clear gap,
  repetition and transposition) on every resolution those tests perform.
  CN-5B-2 adds `general-junctions.test.ts` and
  `unnamed-construction-pins.test.ts`, with
  `junction-geometry-test-support.ts`. Every CN-4 and earlier test passes
  unedited, and nothing is regenerated.
  - **Reduction evidence.** On all 1,495 inventory cases that use an
    ancestor junction, at three origins, the general junction gives
    byte-identical bodies and obstacles.
  - **Drawn combinations.** Every unnamed group of 1–7 notes (steps −2..+2)
    is drawn, and all 74 combinations appear, none of them the clear gap.
    Each drawing has one target per note, no overlapping targets and no
    overlapping ink between parts. The one exception is
    `isAuthorizedTorculusOverlap`: a Torculus part's first/third or
    first/second pair, only where the approved builder overlaps that same
    pair standalone, and never by more. `junction-review-evidence.test.ts`
    shows that the pair list is exactly what the approved builder
    overlaps. It also shows that an enlarged overlap, another Torculus
    pair, the same pair in another part, and an overlap across parts all
    still fail.
  - **Obstacles.** The checks cover heads, shaft counts, stem columns and
    lengths. A vertical episema is placed by production sign placement on
    every note of the short groups and of four groups per combination, and
    must not touch the painted ink outlines.
  - **Rising Porrectus stem.** Coverage and clearance are checked
    separately. For coverage, the only part of the lengthened stem that
    obstacles may leave exposed is its final portion beside the preceding
    head. For clearance, the test covers 2,133 groups after a Punctum,
    Clivis or Porrectus, wide intervals included. In none of them does a
    candidate admitted by production's obstacle and same-column rules come
    within production's 2-unit clearance of the exposed portion. Every
    placed tick, one mark at a time and all at once, is a production
    candidate and keeps at least 2.25 units from the whole stem. Since
    CN-5B-3 these checks place signs with the figure-optional policy (no
    figure key for an unnamed group), not a neutral `'punctum'`.
  - **Other cases:** wide intervals, generated long groups up to 1,000
    notes, the Clivis-to-Porrectus case, an injected clear gap and Climacus
    descents of up to 40 notes.
  - **Pins.** The pins file holds the CN-5B-2 geometry pins (SHA-256 per
    group), captured once. They are not regenerated in CN-5B without an
    owner decision.

  The contact sheets come from
  `scripts/verification/junction-sheets/` (see its README).

  CN-5B-3 (figure-optional geometry and layout) adds
  `layout/figure-optional-geometry.test.ts` and
  `layout/figure-optional-layout.test.ts`, with
  `figure-optional-layout-test-support.ts`. Every earlier test passes
  unedited except one, the `layoutChant` figure invariant in
  `layout-chant.test.ts`: by the plan, a group with no figure now lays out,
  and a malformed group still throws. A document with a missing note is
  rejected first by score order, so the test also asserts
  `figureOrNull`'s own message for that group.
  - **Signs.** Production `buildNeumeGeometry` with no figure key places
    both episemata on every note and a final mora, and each note position
    in turn. This covers every unnamed group of up to five notes, two
    groups per junction combination, rising Porrectus cases after a
    Punctum, Clivis or Porrectus, wide-interval walks, and groups of 46 to
    255 notes. Every requested sign must be placed on its own note, with
    none lost, and none may touch body ink, a ledger stroke or another
    sign. Marks never move the body. Two tests bound the approved
    left-of-ink fallback (design section 4.1, as amended): it is used by
    exactly 62 of 3,779 groups, and never for one marked note.
  - **Ledgers.** Runs across many parts, above and below the staff, are
    exactly those the notes' pitch columns need.
  - **Accidentals.** A sign before groups of 2 to 255 notes leaves the
    body unchanged and to its right. A sign above each note position stays
    clear of ink and ledgers.
  - **Layout.** Mixed documents wrap across systems with every note laid
    out once. Bounds, selection outlines and hit clips contain the ink.
    Custodes anticipate the next group's first pitch, there is one
    insertion slot per boundary, and lyrics sit at the first part's
    anchor. A group wider than a system is isolated on its own system.
  - **Long groups.** Single groups of 46, 64, 128 and 255 notes are laid
    out in four contours: a stepwise walk, wide leaps, repeated pitches
    and a Porrectus part on every third note. Each is tested unmarked and
    with both episemata on every note and a final mora.
    - The canvas contains every note's ink, bounds, selection outline,
      neume pointer area and note targets.
    - The staff runs past the group.
    - The insertion slots lie at the group's own boundaries, on the staff.
    - Each group's width is within its allowance.
  - **Around a long group.** A division, clef change, custos and outgoing
    hyphen follow a 128-note group on its system, inside the staff and the
    canvas. Normal systems beside a 255-note group keep staff ends at 656
    and the neume positions of the same document without it.
  - **Extreme intervals.** Groups of 46 and 255 notes whose Porrectus
    parts reach 10^12 positions, and one note the largest safe pitch, are
    about 10^13 units wide. Their canvas stays within the group's left
    edge, plus 64 units per note, plus 1,200 units, and their system
    stays within the Stage 11A vertical band.
  - **Equivalence across revisions.**
    `scripts/verification/layout-baseline.mjs` compares the serialized
    layout of every bundled example and committed fixture (v1 to v10, with
    v6 to v8 derived as in the persistence pins), unmeasured and measured.
    `scripts/verification/layout-timing/` measures layout time by the
    protocol of the CN-5B plan, section 5 (locally; its manual hosted
    workflow was retired at CN-5B-9). Its diagnostic tools
    (`compare.mjs`, `profile-firefox.mjs`) investigate a result; budgets
    are judged only by `measure.mjs`. `scripts/verification/long-group-timing/`
    (CN-5B-7) measures layout, candidate preview, pointer interaction and
    append latency for long groups in a Dies Irae-sized document.
  - **Rhythmic-sign totality** (CN-5B-4 preflight).
    `sign-placement-totality.test.ts` keeps every recorded loss case of
    the preflight, and the mora invariants. The broad sweeps are the
    diagnostic audit `scripts/verification/sign-placement/`
    ([record](verification/cn-5b-4-rhythmic-signs/README.md)), not part of
    `npm test`.
  - **Open domain** (CN-5B-4, behind the activation switch until CN-5B-8;
    [record](verification/cn-5b-4-open-domain/README.md)). CN-5B-8 removed
    the switch, its test substitution (`inSwitchState`), `open-groups.test.ts`
    and `state/disabled-ingress.test.ts`, and restated every assertion that
    depended on the disabled state case by case (gate G-E, decision G-E-5;
    the [CN-5B-8 record](verification/cn-5b-8-activation/README.md) lists
    each change).
    - Where activation changed what a sweep reaches, its admitted unnamed
      results are pinned against an inventory recorded from the
      preactivation implementation (`master` at `4856f73`, switch on).
      The legacy readers' exact outcomes are pinned the same way, against
      that implementation's production reader (switch off). This covers
      the deletion sweeps, the legacy-reader sweep, the insert-inverse and
      class-persistence contracts, and the T3 insert. These pins are never
      regenerated from the current code. `keyInventory` in
      `structural-neume-test-support.ts` hashes their keys.
    - `open-group-validity.test.ts` covers the validity rules.
    - `open-domain-differential.test.ts`, the CN-5B-4 command sweep: every
      command over the bounded sources, tallied by outcome, with each case
      the disabled domain refused for its contour or length checked against
      an independent open oracle; its pins are the accepted ones, as sums.
    - `relaxed-deletion.test.ts` covers the deletion change exhaustively.
    - `open-structural-edits.test.ts` covers the 255-note boundary and
      runs the generated-edit property test.
    - `long-group-structural-edits.test.ts` (CN-5B-7) edits 46, 128 and
      255-note groups at both ends and the middle: insertion, deletion,
      movement, marks, split and merge, with identity, a placed flat
      spanning the group, effective pitches, history and the limit.
    - `state/continuous-note-entry.test.ts` (CN-5B-7) runs the Note entry
      tool: continuous entry, preview and commit agreement, marks,
      accidentals, history and the 254, 255 and 256-note boundary.

    `scripts/verification/deletion-outcome-diff.mjs` classifies the
    deletion outcome changes of gate G-B between two revisions
    ([tools](../scripts/verification/README.md)).

- [Musical passage clipboard](verification/musical-passage-clipboard/README.md):
  copy/paste commands, session guards and
  `tests/e2e/musical-passage-clipboard.spec.ts` (the legacy driver was retired
  in M2.6).
- Neume palette B: [extended Scandicus and Climacus](verification/extended-scandicus-climacus/README.md)
  and [liquescent notation](verification/liquescent-notation/README.md):
  `extended-scandicus-climacus.test.ts`,
  `extended-scandicus-climacus-geometry.test.ts`, `liquescence.test.ts`
  (domain/commands/clipboard/session), `persistence/liquescence.test.ts` (v10
  reading, v11 writing and the owner's v9 WIP) and `liquescent-geometry.test.ts`, plus
  `tests/e2e/extended-scandicus-climacus.spec.ts` (including the issue #123
  tall-score placement) and `liquescent-notation.spec.ts` (family menus,
  placement ghosts, contextual editing, the Ad te continuation and
  persistence at 1440px and 320px in Chromium and Firefox). The legacy
  drivers were retired in M2.8.
- Lyrics A: [continuous lyric entry](verification/continuous-lyrics/README.md)
  and [lyric anchor correction](verification/lyric-move/README.md):
  `syllable-workflow.test.ts`, `lyric-entry-keyboard.test.ts`,
  `lyric-anchors.test.ts`, `lyric-focus-cue.test.ts` and `lyric-move.test.ts`,
  plus `tests/e2e/continuous-lyrics.spec.ts` (sequential entry, focus versus
  selection, keyboard scope, deletion, recovery, history prompts and anchored
  music deletion) and `lyric-move.spec.ts` (pointer and keyboard moves,
  rejections, drafts, history and padded destination hit testing for seven
  kinds), in Chromium and Firefox at 1440px and 320px. The legacy drivers
  were retired in M2.9.
- Lyrics B (part A): [vowel alignment](verification/vowel-alignment/README.md)
  and [lyric spacing and the selected-syllable cue](verification/lyric-spacing/README.md):
  `lyric-alignment.test.ts`, `update-lyric-alignment.test.ts`,
  `lyric-spacing.test.ts`, `lyric-focus-cue.test.ts` and
  `position-note-toolbar.test.ts`, plus `tests/e2e/vowel-alignment.spec.ts`
  (measured vowel anchors, language and manual ranges, focus versus
  selection, drafts, Greek graphemes, 320px) and `lyric-spacing.spec.ts`
  (advance and painted clearance, reflow and history, font invalidation and
  an alternate face, later-system placement, oversized canvases and local
  scrolling, and the selection cue at 1440px, 320px and 150% CSS zoom), in
  Chromium and Firefox. The legacy drivers were retired in M2.10A.
- Lyrics B (part B): [word composition](verification/word-composition/README.md)
  and [Stage 9C intra-syllable spacing](verification/intra-syllable-grouping/README.md):
  `word-composition.test.ts`, `word-corpus.test.ts`, `et-lux.test.ts`,
  `intra-syllable-spacing.test.ts` and `neume-selection-bounds.test.ts`, plus
  `tests/e2e/word-composition.spec.ts` (joining and conditional hyphens,
  painted clearance, outgoing marks across systems, long melismas, oversized
  text, compact pointer ownership with fitted unclipped outlines, native
  constituent and accidental selection, intra-syllable gaps and barriers, the
  bundled Kyrie XI, focus through reflow, exact history and division-slot
  placement), in Chromium and Firefox at 1440px and 320px. The legacy driver
  was retired in M2.10B. The whole corpus runs only with synthetic glyph
  metrics (`word-corpus.test.ts`); M2.16 retired the complete real-font corpus
  browser sweep
  ([record](verification/word-composition/README.md#retired-real-font-corpus-sweep-m216)).
- [Initial clef](verification/clefs/README.md): `update-clef.test.ts` (every
  clef pair, exact references, atomic history), `clef-geometry.test.ts`,
  `clef.test.ts` and `clef-editing.test.ts`, plus `tests/e2e/clefs.spec.ts`
  (C/F on every line with documented painted ink, reference-line alignment,
  hit padding and leading clearance; the singleton control and decorative
  repetitions; melody preservation with exact saved pitches; Tab focus versus
  selection, modifier and Delete guards; history; dirty lyric drafts; empty
  scores and placement ownership), in Chromium and Firefox at 1440px and
  320px. The legacy driver was retired in M2.11A.
- [Mid-score clefs and custodes](verification/mid-score-clefs/README.md):
  `clef-changes.test.ts`, `graphical-clef-placement.test.ts`,
  `clef-transactions.test.ts`, `clef-review-boundaries.test.ts` and
  `custos-geometry.test.ts`, plus `tests/e2e/mid-score-clefs.spec.ts`
  (displayed-slot pointer and keyboard insertion with both Pitch handling
  modes, the shared mode, every mixed slot, empty and division-only scores,
  staged edits and arrow drafts, reflow on Apply, unsafe rejection,
  conditional deletion, dirty lyric drafts, wrapped and oversized systems,
  custos guides and ledgers, and 150% page zoom), in Chromium and Firefox at
  1440px and 320px. The prompt's pointer contract and placement under CSS
  zoom are in the two entries below. The legacy driver was retired in M2.11B.
- [Rhythmic note modifiers](verification/note-modifiers/README.md):
  `mora-scope.test.ts`, `update-note-modifiers.test.ts`, the layout and
  persistence `note-modifiers.test.ts` files, plus
  `tests/e2e/note-modifiers.spec.ts` (retained v1 baselines, selection
  stability for every constituent of all seven kinds, every mora scope and
  horizontal episema, atomic final-two history, Tab traversal, refresh,
  pitch moves, export/import, multi-system containment, documented sign
  geometry, and incompatible or invalid sources including the issue #123
  regression), in Chromium and Firefox at 1440px and 320px. The legacy driver
  was retired in M2.12A.
- [Authored note forms](verification/note-shapes/README.md):
  `note-forms.test.ts`, `note-form-feedback.test.ts` and
  `authored-forms.test.ts`, plus `tests/e2e/note-shapes.spec.ts` (v1/v2
  files, one-click Virga, Inclinatum and quilismatic Podatus/Scandicus with
  ghost-identical contours, I insertion, contextual Form editing, refused
  moves and deletions, persistence protection, documented ink extents and
  exclusive hit ownership), in Chromium and Firefox at 1440px and 320px. The
  legacy driver was retired in M2.12A, and `storage-review.mjs` was deleted
  in M2.16 (after the M2.13 cross-build decision).
- [Authored vertical episemata](verification/vertical-episemata/README.md):
  `tests/e2e/vertical-episemata.spec.ts` (v1–v4 files, per-constituent
  toggling, exact history and independence from other signs, documented tick
  size and clearance, tick-only screen alignment at 1440px, 320px and device
  pixel ratio 2 with scrolling and print, and incompatible or invalid
  sources) and `tests/e2e/vertical-episemata-context.spec.ts` (the
  consolidated note-properties panel: placement, focus, exact edits and
  history, scrolling, flipping, placement tools, Form menus and pinch zoom in
  Chromium), in Chromium and Firefox. Screen alignment under CSS zoom is the
  issue #146 entry below. The legacy drivers were retired in M2.12B. M2.16
  deleted the raster, weight and comparison scripts and intentionally retired
  their screenshot pixel-coverage sweep
  ([record](verification/vertical-episemata/README.md#retired-pixel-coverage-sweep-m216)).
- [Written B accidentals](verification/b-accidentals/README.md):
  `accidentals.test.ts`, `accidentals-review.test.ts`,
  `accidental-geometry.test.ts`, `selected-note-accidental.test.ts` and
  `accidental-accessible-label.test.ts`, plus
  `tests/e2e/b-accidentals.spec.ts` (keyboard authoring, canonical repeated-B
  ownership, glyph editing and deletion, pointer earlier-note placement,
  cancellation, exact history, clef transactions, v4 upgrade, export/import,
  multi-system, print media and native-font lyric clearance) and
  `tests/e2e/b-accidentals-acceptance.spec.ts` (pitch provenance, keyboard
  placement, owner deletion, lyric-draft interactions and toolbar focus, with
  pinch zoom in Chromium), in Chromium and Firefox. The legacy drivers were
  retired in M2.13; historical-build behaviour is not tested.
- [Neume ledger lines](verification/neume-ledger-lines/README.md):
  `ledger-lines.test.ts` (ledger math, every family/authored form, merging,
  distant pitches, signs, accidentals, spacing, canvas, ghost/commit and the
  Et Jesum case) and `ledger-modifiers.test.ts` (every valid mark on every
  family, clear of ledger strokes); `tests/e2e/neume-ledger-lines.spec.ts`
  (Et Jesum paint order and inertness, export/import, clef and transposition
  re-derivation with Undo/Redo and refresh, specimen figures with signs and a
  flat, selection outlines, clipboard, deep and print-media containment,
  real-pointer ghost parity and clamping, staffless icons, and extreme
  `MAX_SAFE_INTEGER` pitches and ribbon hyphens) at 1440px and 320px in
  Chromium and Firefox. The legacy driver was retired in M2.14A.
- [Dynamic vertical system layout](verification/dynamic-vertical-layout/README.md):
  `system-vertical-layout.test.ts` (measurement formulas, exact clearance
  boundaries, stacking, ordinary/expanded/lyricless/provisional systems,
  x-invariance under vertical expansion, later-system hit mapping and
  placement, opposing extreme systems, the bundled Salve Regina) with the
  shared `vertical-clearance.test-cases.ts` invariants,
  `lyric-focus-cue.test.ts` and `render-band.test.ts`;
  `tests/e2e/dynamic-vertical-layout.spec.ts` (the lyric font's 20/5 band,
  the bundled Salve Regina's stacked and clipped systems and shared
  baselines, the exact Et Jesum frame and Je's focus cue, later-system
  transposition, reflow, resize, placement and Undo, export/import, print
  media, 150% CSS zoom clef reveal, pointer, draft and placement on expanded
  systems, and adjacent extreme systems' bands, hit ownership and overlays)
  at 1440px and 320px in Chromium and Firefox. The legacy driver was retired
  in M2.14B.
- [CSS zoom contextual toolbars](verification/css-zoom-toolbars/README.md):
  `position-note-toolbar.test.ts` (zoom conversion, identity at zoom 1,
  in-viewport and target clearance at several zooms);
  `tests/e2e/css-zoom-toolbars.spec.ts` (issue #112; the legacy driver was
  retired in M2.5).
- Pointer conversion under CSS zoom (issue #139):
  `client-to-svg-point.test.ts` (zoom-omitting and zoom-including screen
  matrices, rotation and skew, nested and sub-1 zoom, identity and invalid
  inputs) and `tests/e2e/pointer-conversion.spec.ts`. In Chromium and Firefox,
  the spec places an F clef and a Punctum at the painted line-4 target between
  `n0` and `n1`. It covers 150% CSS zoom at 1440px and 320px, no zoom, a
  rotated and skewed zoomed ancestor, nested zoom with a translated and scaled
  score, and 150% page zoom. The target's client point is where the browser
  paints a known SVG-local point, not a `getScreenCTM()` calculation.
- Vertical-episema screen alignment under CSS zoom (issue #146):
  `tests/e2e/vertical-episema-css-zoom.spec.ts`. In Chromium and Firefox, on
  the 39-tick comparison specimen, at no zoom, 80%, 125% and 150% CSS zoom
  (also at 320px) and 150% page zoom: only ticks move, each by at most 1.5
  units and half a physical pixel (painted with and without its shift),
  eligible ticks land on the device grid, shifted ticks stay inside the
  painted clip, and print, vector geometry and the document are unchanged.
  Every expectation comes from painted client rects, not `getScreenCTM()`.
- [Score focus reparenting](verification/score-focus-reparenting/README.md):
  note and lyric focus across uncommanded reflow (readability M2);
  `tests/e2e/score-focus-reparenting.spec.ts` (the legacy driver was retired in
  M2.5).
- [Audio playback](verification/audio-playback/README.md):
  `proofreading-performance.test.ts` (register, order, clefs, accidentals, mora,
  invalid scores, bundled examples), `web-audio-synth.test.ts` and
  `playback-controller.test.ts` (fake Web Audio, including the audio-clock
  `elapsedSeconds` seam), `performance-navigation.test.ts` (start from
  selection, rebasing, speed, sounding-note lookup), `sounding-note.test.ts`
  `follow-sounding-note.test.ts` and `manual-scroll-input.test.ts`;
  `tests/e2e/audio-playback.spec.ts`, `tests/e2e/audio-follow-along.spec.ts`
  and `tests/e2e/follow-manual-scroll.spec.ts`; the legacy drivers
  `audio-playback` and `audio-follow-along` were retired in M2.17. Automated checks never prove what is heard or that
  the cue looks in sync; record actual listening separately.
- Pointer activation (issue #121): `pointer-activation-hold.test.ts`
  (settle ordering, interruption signals, secondary buttons, stale click
  tasks) and `tests/e2e/pointer-activation.spec.ts` (both directions, syllable
  strip, touch, narrow, scrolled and interrupted presses); contract in
  [editor interactions](editor-interactions.md#focus).
- Clef confirmation stacking (issue #140): `tests/e2e/clef-confirmation-dialog.spec.ts`
  (the deletion and accidental-removal prompts over the sticky tools: pointer
  ownership, native clicks with exact document and Undo/Redo outcomes, Tab
  wrap and Escape) in Chromium and Firefox at 1440px and 320px, 150% CSS zoom
  and emulated 150% page zoom; contract in
  [editor interactions](editor-interactions.md#sticky-editing-tools).
- [Sticky editor toolbar](verification/sticky-editor-toolbar.md): focused Kyrie XI,
  division split menu, focus visibility and contextual-toolbar regression evidence.

## Incremental Note entry

`incremental-note-entry.test.ts` verifies prefixes, native v11,
identity, per-pitch history and queued placement authority. The corresponding
Playwright spec checks keyboard and pointer placement, an unrelated same-staff
neume, wrapping, status and focus in both projects. The
[TX-1 plan](plans/tx-1-incremental-note-entry.md#verification-and-acceptance)
describes the separate owner transcription and interaction acceptance.

Handoff cases in the same unit and Playwright specs exercise an earlier
anchor with a later music return slot, chooser cancellation and stale targets,
occupied and invalid drafts, explicit word boundaries, scoped save shortcuts,
separate lyric history and reload. The unit spec also drops stale lyric
move actions while choosing. The Playwright spec checks that Lyrics activation
closes note properties and that they stay closed on exit. Review spoken focus, pitch, rejection
and return feedback with an actual screen reader during manual acceptance.

## Contiguous selection

`range-selection.test.ts` covers directional membership, contraction/reversal,
stable reconciliation/history, range-transition announcements, recovery Retry
targeting and operation guards. `range-selection-bounds.test.ts` covers
per-system overlays over lyric-bearing compact melismas: member coverage,
neighbour ownership boundaries and lyric clearance.
`neume-selection-bounds.test.ts` covers compact whole-neume outlines.
`tests/e2e/contiguous-selection.spec.ts` exercises real pointer and keyboard
input in Chromium and Firefox: a multi-system fixture, inert connected bands,
editing guards, lyric-deletion system repartitioning with Undo/Redo, compact
whole-neume outlines, band ownership after a compact unselected neighbour, and
bundled Kyrie XI at 1440px and 320px. The legacy driver was retired in M2.6.
See [verification](verification/contiguous-selection/README.md) for results
and remaining foreground acceptance.

## Musical passage clipboard

`musical-passage-clipboard.test.ts` covers snapshot independence, canonical
range order, every neume variant/modifier, internal division capture, clef
omission and destination clef slots, paste boundaries, ID validation, sign
copying/anchor fallback, pitch-conflict rejections in both directions, existing
anchor invalidation, lyric preservation in encoded bytes and every bundled
example round trip. `passage-clipboard.test.ts` covers session atomicity,
history/selection/focus, repeat paste, Undo/Redo identity, replacement
survival, exclusive-mode guards, visible failure-feedback lifecycle and the
shortcut predicate. `tests/e2e/musical-passage-clipboard.spec.ts` uses native
keys and buttons in Chromium and Firefox for the in-app clipboard (never the
operating-system clipboard). It covers native text targets, accidental
rejection, clef contexts, Kyrie XI, and survival across New, example loading
and Import but not a refresh. The legacy driver was retired in M2.6; see
[verification](verification/musical-passage-clipboard/README.md).
