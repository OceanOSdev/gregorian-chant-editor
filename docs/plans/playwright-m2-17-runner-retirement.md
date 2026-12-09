# Plan: Playwright M2.17 — retire the legacy browser runner

Branch: `docs/playwright-m2-17-runner-retirement` (this plan only)
Target: `master` (investigation baseline `8654dd7`, the M2.16 merge; the
implementation base is a later revision, see [Implementation base](#implementation-base))
Status: **Accepted and merged** in
[PR #160](https://github.com/OceanOSdev/gregorian-chant-editor/pull/160)
(merge `434a0e0`, 2026-12-09), implemented from B = `3aee339`. (Until the
merge: "Approved; implemented on `chore/playwright-m2-17-runner-retirement`
from B = `3aee339`, awaiting independent review.") (Until the plan was approved:
"Direction approved; awaiting review of this plan. No file is deleted, moved
or changed for M2.17 before this plan is approved.") V3 step 1 was amended by
owner decision during implementation; see
[V3 shutdown amendment](#v3-shutdown-amendment-owner-decision-2026-12-09). Parent plan:
[M2 migration, M2.17](playwright-m2-migration.md#m217-runner-removal-and-relocation).
Handoff: [what M2.17 will need](playwright-m2-diagnostic-audit.md#what-m217-will-need-afterwards)
from the M2.16 audit.

## Summary

M2.17 removes the last legacy browser verification infrastructure: the two
audio drivers, the runner manifest and its `smoke` preset, the custom
CDP/BiDi runner and its Node tests, and the two npm scripts. It relocates the
two pieces Playwright still uses, the Vite launcher and the development
fixture page, into `tests/e2e/`. The runner README stays as an archival
record. Historical records and committed evidence are not changed beyond
dated notes.

The investigation found no audio coverage gap: every assertion of both
drivers maps to Playwright, Vitest or a removal the owner already accepted in
M2.15A or M2.15B. It found no dependency, CI or production change to make.

M2.17 does **not** close out M2 as a whole; see
[Overall M2 closeout](#overall-m2-closeout-separate-from-m217).

## Baseline (investigation)

- `master` = `origin/master` = `8654dd71c575ff9bf8671737499c094c2abd3ee1`,
  clean tree. No open pull requests. Issues #123, #127 and #139 are open and
  stay open.
- No file under `src/` has changed since `f54546d`, the production code of the
  M2.15A checkpoint (and so since `ab0489a`, M2.15B's). The audio specs and
  `tests/e2e/helpers/audio.ts` are those accepted at `7c4c2e3`.
- The manifest lists exactly `audio-playback` and `audio-follow-along`; the
  `smoke` preset is `['audio-playback']`. The M2.17 precondition (no required
  browser coverage depends on the runner) holds once their crosswalks are
  accepted, which they are (`22a4093`, `7c4c2e3`).
- Relative Markdown links: **0 broken** across all tracked `.md` files (an
  ad-hoc check that every relative link target exists; anchors not checked).
- Local tools: Linux x64, 16 logical CPUs, Node 24.12.0. Legacy browsers:
  Chromium 157.0.8103.38 (snap), Firefox 146.0. Playwright 1.65.1 with its
  pinned Chromium and Firefox builds.

## Owner decisions

1. **Runner README stays in place as an archival record.**
   `docs/verification/runner/README.md` gains a clearly identified retirement
   note and permanent commit references for recovering the retired
   implementation. Its Maintenance B and C results are **not** moved into
   `docs/verification/testing-history.md`, and no existing historical record
   is rewritten. **This is an accepted deviation from the
   [M2 plan](playwright-m2-migration.md#m217-runner-removal-and-relocation)**,
   which said to move those results. Reason: 12 files link to the README's
   sections; keeping it means none of them changes.
2. **Vite launcher: relocate, then trim, in separate commits.** The
   relocation commit may update consumer paths but must not change launcher
   behaviour. Trimming follows in its own commit.
3. **AI workflow.** The verification tiers in `docs/ai-workflow.md` move to
   targeted and full Playwright commands. The tiers' intent is kept; no other
   collaboration policy changes.
4. **No new ADR.** The ADRs record product architecture. Test tooling is
   owned by the [testing guide](../testing.md) and the M2 plan, which already
   record Playwright as the browser-test runner and the conventions it uses.
   M2.17 records this decision and its rationale here and in the M2 plan; the
   M2 closeout records it again.

## Coverage dispositions

### Previously accepted (M2.15A and M2.15B), not reopened here

| Driver                   | Replacement                                                      | Accepted                                      | Crosswalk                                                                              |
| ------------------------ | ---------------------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------- |
| `browser-check.mjs`      | `tests/e2e/audio-playback.spec.ts` AP1–AP8 (8 tests per browser) | `22a4093`                                     | [M2.15A](../verification/audio-playback/README.md#playwright-migration-m215a), 19 rows |
| `follow-along-check.mjs` | `tests/e2e/audio-follow-along.spec.ts` AF1–AF16 (16 per browser) | `7c4c2e3`, with the AP1 clock-read correction | [M2.15B](../verification/audio-playback/README.md#playwright-migration-m215b), 36 rows |

Accepted removals: A (transport and evidence plumbing), B (an unasserted
stop latency), C (human-review screenshots) and D (speed reset). Accepted
residual risks, which stay documented in the audio record: no listener, no
enforced autoplay policy in headless browsers, one unreproduced AF6 Firefox
failure, and CSS zoom emulated on `<main>`.

The investigation rechecked these crosswalks against the drivers on
`8654dd7`:

- `browser-check.mjs`: every `assert` (lines 260–496) maps to AP1–AP8 or to
  an accepted removal; the 19 rows cover lines 1–509. AP4 was compared line
  by line with row 12 and asserts the same in-toolbar, pinned, topmost,
  no-horizontal-scroll and toolbar-height checks, against the idle heights.
- `follow-along-check.mjs`: lines 246–465 not cited by a row are helpers;
  their checks (the `checkCueTiming` thresholds, the `selectNote` pressed
  check) reappear unchanged in `cueTiming` and AF1.

No missing coverage or weakened assertion was found.

### New M2.17 retirement decisions

| Item                                                                                                                | Decision                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Both audio driver scripts and their manifest entries                                                                | Deleted, on the accepted crosswalks above and the [same-revision evidence](#v1-baseline-on-the-implementation-base) below.                                                                                                                                                                                                                                                                            |
| Legacy `smoke` preset (`audio-playback`)                                                                            | **Intentionally retired.** See [Smoke coverage](#smoke-coverage).                                                                                                                                                                                                                                                                                                                                     |
| The 28 runner Node tests (`test:verify-runner`)                                                                     | Deleted with the runner they test. They cover only runner selection, lifecycle, cleanup and environment stripping.                                                                                                                                                                                                                                                                                    |
| Runner test "starts the real dev fixture on a dynamic port and refuses an occupied one" (`lifecycle.node-test.mjs`) | The only one that exercises `vite-server.mjs`. Split by [launcher lifecycle](#launcher-lifecycle): dynamic-port allocation is **intentionally retired**; startup on an explicit port is covered by every Playwright run; occupied-port rejection gets a **targeted negative verification** ([V3](#v3-launcher-lifecycle-after-trimming)). It is not considered covered by successful Playwright runs. |

### Smoke coverage

- The legacy `audio-playback` smoke preset is intentionally retired with the
  runner.
- Full Playwright audio regression coverage is retained: AP1–AP8 and
  AF1–AF16, in Chromium and Firefox, in `npm run test:e2e`.
- Hosted Playwright E2E smoke does **not** currently exercise audio. No audio
  test is tagged `@smoke` (M2.15A and M2.15B: hosted runners have no audio
  device and Audio 1 has no hosted run history; AF1–AF9 also play for
  several seconds). This is a previously accepted distinction. M2.17 adds or
  changes no smoke tag.

### Launcher lifecycle

| Behaviour                                        | Before M2.17                                                  | After M2.17                                               |
| ------------------------------------------------ | ------------------------------------------------------------- | --------------------------------------------------------- |
| Dynamic-port allocation and its in-use retry     | Runner-only (`freePort`, retry loop, ready line)              | **Retired.** Playwright always passes an explicit port.   |
| Startup on an available, explicitly given port   | Every Playwright run                                          | Every Playwright run and hosted smoke; plus V3 directly   |
| Rejection of an occupied, explicitly given port  | Runner test above (dynamic-port fixture start, then occupied) | **V3 targeted negative check**, before and after trimming |
| Occupant undisturbed; no orphan launcher or Vite | Runner test and runner cleanup accounting                     | **V3**, for both successful and failed startup            |

## Inventory and dispositions

Evidence was gathered with `git grep` and by reading each file's imports and
callers at `8654dd7`.

### Executable infrastructure

| Item                                                                                                                  | Consumers (evidence)                                                                                                                                                                         | Disposition                                                    |
| --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `docs/verification/audio-playback/browser-check.mjs`                                                                  | Manifest only. Imports only Node built-ins; nothing imports it                                                                                                                               | **Delete**                                                     |
| `docs/verification/audio-playback/follow-along-check.mjs`                                                             | Manifest only. Imports only Node built-ins; nothing imports it                                                                                                                               | **Delete**                                                     |
| `docs/verification/runner/manifest.mjs` (2 drivers, `smoke` and `full` presets)                                       | `cli.mjs`, `run.mjs`, `selection.mjs`, runner tests                                                                                                                                          | **Delete**                                                     |
| `docs/verification/runner/{cli,run,selection,processes,resources}.mjs`                                                | `verify:browser` and the runner tests. Nothing outside `runner/` imports them                                                                                                                | **Delete**                                                     |
| `docs/verification/runner/test/{lifecycle,selection}.node-test.mjs`, `test/fixtures/{fake-chromium,stub-process}.mjs` | `test:verify-runner` only. No CI workflow, Makefile target or other script runs them                                                                                                         | **Delete**                                                     |
| `docs/verification/runner/vite-server.mjs`                                                                            | `playwright.config.ts` (`viteServer`, both `webServer` entries, so every local and hosted Playwright run); the runner                                                                        | **Relocate** to `tests/e2e/support/vite-server.mjs`, then trim |
| `docs/verification/placement/browser-fixture.html`                                                                    | `playwright.config.ts` (dev server readiness `url`), `tests/e2e/helpers/dev-fixture.ts` (`fixturePath`), and through it 16 dev-fixture specs and `helpers/lyrics.ts`; `runner/resources.mjs` | **Relocate** to `tests/e2e/fixtures/browser-fixture.html`      |
| `package.json` scripts `verify:browser`, `test:verify-runner`                                                         | People only; no CI, Makefile or other script                                                                                                                                                 | **Delete** (scripts only)                                      |
| `package.json` dependencies, `package-lock.json`                                                                      | The runner and drivers use only Node built-ins and `vite`, which the app needs. Every dev dependency has another consumer                                                                    | **Retain unchanged**                                           |
| `.gitignore` lines 28–29 (`# Browser verification runner output …`, `.verification-runs/`)                            | Runner output only                                                                                                                                                                           | **Delete**                                                     |
| `.prettierignore` `.verification-runs/`                                                                               | Runner output only                                                                                                                                                                           | **Delete**                                                     |
| `.github/workflows/ci.yml`, `pages.yml`                                                                               | Neither references the runner. The `e2e-smoke` orphan check `pgrep -af '\.playwright/(vite-cache\|preview-dist)\|ms-playwright/'` matches launcher arguments that do not change              | **Retain unchanged**                                           |
| `Makefile`, `vite.config.ts`, `tsconfig*.json`, `.oxlintrc.json`                                                      | No runner reference. Vitest excludes `tests/e2e/**`; `tsconfig.e2e.json` has no `allowJs`, so it ignores `.mjs`; Playwright collects only `*.spec.*`                                         | **Retain unchanged**                                           |

The fixture page's imports (`../../../src/...`) resolve identically from
`tests/e2e/fixtures/`, which is three levels below the root like
`docs/verification/placement/`. Its content does not change.

### Documentation

"Current guidance" means a document that tells a reader what to run now.
"Historical" means a dated record, a completed plan or a result.

| Item                                                                                                                                                                             | Kind                                 | Disposition                                                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `docs/verification/runner/README.md`                                                                                                                                             | Historical (Maintenance B/C results) | **Retain in place** with a dated M2.17 retirement note at the top: what was retired, the permanent tree link and `git show <base>:docs/verification/runner/<file>` recovery. Body unchanged (decision 1)                                                     |
| `docs/testing.md`: "Browser verification runner", "Playwright end-to-end tests (M1 pilot)" progress paragraph, "Setup", "Servers, isolation and output", "Limits", feature index | Current guidance                     | **Update**: Playwright is the single browser-test runner; new launcher and fixture paths; M2.17 progress; one line on `scripts/verification/`; both justified `CDPSession` uses (IME, Chromium page-scale pinch zoom). Headings and anchors kept             |
| `docs/ai-workflow.md` "Verification tiers and efficiency"                                                                                                                        | Current guidance                     | **Update** tiers 1 and 3 and the runner paragraph to `npm run test:e2e -- <spec>` and the full `npm run test:e2e` (decision 3)                                                                                                                               |
| `AGENTS.md` commands list and "Testing Guidelines" ("end-to-end pilot")                                                                                                          | Current guidance                     | **Update** wording; one line on `scripts/verification/`, as the M2.16 audit asked                                                                                                                                                                            |
| `docs/verification/README.md`: intro and "Current runnable regression drivers"                                                                                                   | Current index                        | **Update**: no runnable legacy driver remains; add an M2.17 row for both audio drivers to "Drivers retired to Playwright"; point the fixture mentions at the new path. Maintenance A, earlier-record, provenance-generator and historical sections unchanged |
| `docs/verification/audio-playback/README.md`                                                                                                                                     | Record                               | **Add** a dated M2.17 note at the top (drivers retired, commands below are historical, recovery command) and update the two "driver kept" status lines. Results and crosswalks unchanged                                                                     |
| `docs/verification/placement/README.md`                                                                                                                                          | Record                               | **Update** the M2.16 note's fixture sentence and the present-tense link (line 22) to the new location with a move note; the historical link (line 112) becomes a permanent commit link                                                                       |
| `docs/plans/playwright-m2-migration.md`                                                                                                                                          | Plan                                 | **Update** the M2.17 section with the outcome and the decision-1 deviation; line 17's manifest link becomes a permanent commit link. Acceptance checkboxes stay for the M2 closeout                                                                          |
| `scripts/verification/README.md`                                                                                                                                                 | Current guidance                     | **No change expected**; it does not mention the runner                                                                                                                                                                                                       |
| Completed plans (Maintenance A–D, M1 pilot, stage plans, `audio-2-…`), `docs/roadmap.md`, `testing-history.md`, per-area records, `sticky-editor-toolbar.md`, the M2.16 audit    | Historical                           | **Retain unchanged.** Their runner README links keep resolving                                                                                                                                                                                               |
| Spec header comments naming retired driver paths ("retired in M2.x")                                                                                                             | Historical source comments           | **Retain unchanged**                                                                                                                                                                                                                                         |

New permanent links to retired infrastructure use the
[implementation base](#implementation-base), the last `master` revision
containing the runner, in the M2.16 form
`https://github.com/OceanOSdev/gregorian-chant-editor/blob/<base-sha>/docs/verification/...`.
They do not use the investigation baseline `8654dd7`.

## Preservation boundaries

Unchanged in M2.17:

- Production code and behaviour. Dependencies and `package-lock.json`. CI
  workflows. No unrelated refactoring.
- `scripts/verification/geometry-baseline.mjs` and
  `scripts/verification/geometry-baseline/`.
- The five reference provenance generators:
  `climacus-porrectus/make-specimens.py`,
  `climacus-porrectus/make-interaction-specimens.py`,
  `compound-directional-neumes/regenerate-gregorio.sh`,
  `liquescent-notation/regenerate.sh` and
  `note-modifiers/rhythm-model/inspect-gtex.mjs`, and their index.
- The six Vitest-imported modules (`word-composition/{corpus,et-lux,auditione,inspect-corpus,assert-rendered-corpus}.ts`,
  `intra-syllable-grouping/fixtures.ts`) and
  `climacus-porrectus/specimen-recipes.json`.
- All committed evidence (PNG, PDF, JSON, GABC, TeX, SVG, HTML outputs) and
  every dated result. Records gain dated notes; nothing is rewritten or
  deleted. Existing permanent commit links are untouched.
- Every Playwright spec, smoke tag, browser project, port and helper, except
  the two path constants named above.
- Issues #123, #127 and #139 stay open. PR text and commits use "issue #N",
  never a closing keyword.

Any unexpected dependency, coverage gap or necessary scope expansion found
during implementation is reported to the owner before the affected step
proceeds.

## Implementation sequence

### Implementation base

The investigation baseline (`8654dd7`) is **not** the implementation base.
Merging this planning PR advances `master`. The implementation branch,
`chore/playwright-m2-17-runner-retirement`, starts only after this plan is
merged, from `master` synchronized with `origin/master` and a clean working
tree. Its exact SHA, the **implementation base**, is recorded in the
implementation PR and the M2.17 record. That revision is used for:

- the V1 baseline and the base run of V3;
- new permanent links to retired infrastructure.

If `master` changes between the investigation and the implementation base,
the implementation PR lists the intervening commits and confirms that the
inventory still holds; a change to any inventoried file is a
[stop condition](#stop-conditions).

### Revisions

Three revisions are named and kept distinct in every record:

- **Implementation base (B):** as above.
- **Tested revision (T):** the final executable implementation revision,
  after steps 2–5. All final behavioural verification (V4) runs on T, and
  records say so.
- **Final PR head (H):** T plus, at most, one documentation-only evidence
  commit (step 7). If no evidence commit is needed, H = T.

A behavioural result is never attributed to a revision other than the one
actually tested.

### Steps

Each step is one commit; the verification named after it must pass before
the next step.

1. **No commit: baseline evidence** on B
   ([V1](#v1-baseline-on-the-implementation-base)), and the V3 launcher check
   against the original `docs/verification/runner/vite-server.mjs`. All
   required legacy verification happens here, before anything moves.
2. **`refactor: relocate the Playwright launcher and dev fixture`.**
   `git mv` both files, so Git records pure renames (similarity 100%). Update
   only consumers: `playwright.config.ts` (`viteServer` constant and its
   comment, dev `url`) and `tests/e2e/helpers/dev-fixture.ts`
   (`fixturePath`). No launcher behaviour change. Then
   [V2](#v2-after-relocation).

   **Intermediate runner state.** The legacy runner also uses both moved
   files (`runner/resources.mjs` spawns `vite-server.mjs` beside it and
   probes the fixture's old path). After this commit, and until step 4, the
   runner may not work on the unmerged implementation branch. That is
   accepted: every required legacy run is in step 1, before the move. The
   soon-to-be-retired runner is **not** modified to keep it working in
   between. `test:verify-runner` and `verify:browser` are not run after
   step 1. Step 4 removes the runner, and V5 requires no dangling executable
   dependency on T or H.

3. **`refactor: trim the Playwright launcher`.** In
   `tests/e2e/support/vite-server.mjs`, remove what only the runner used:
   `freePort`, the in-use retry loop and the `CHANT_RUNNER_SERVER_READY` line
   (Playwright waits on its `url`). `--port` becomes required for `dev` and
   `preview`. The browser-blocked-port check, strict port, loopback host,
   private cache/output directories, `build` mode and SIGTERM/SIGINT shutdown
   stay. Then [V3](#v3-launcher-lifecycle-after-trimming) and a complete
   Playwright run.
4. **`chore: retire the legacy browser runner and audio drivers`.** Delete
   both audio drivers and every `docs/verification/runner/` file except
   `README.md`; remove the two npm scripts and the two ignore entries.
5. **`docs: record M2.17 runner retirement`.** The documentation changes in
   the [table above](#documentation). This commit is **T**.
6. **No commit: behavioural verification on T**
   ([V4](#v4-final-behavioural-verification-on-t)), with V5 and the V6 local
   gate.
7. **Optional `docs: record M2.17 verification evidence`.** Documentation
   only: the V1, V3 and V4 results, recorded in a new "M2.17" section of the
   [audio record](../verification/audio-playback/README.md) (the matrices)
   and the M2 plan, each result labelled with the revision it ran on (B, the
   relocation and trim commits, or T). This commit is **H**. It must not
   change any executable file or configuration; checks on H follow
   [V7](#v7-final-pr-head). No behavioural run is repeated for it, so there
   is no test-and-document cycle.

Any executable or configuration change after T (a review fix, for example)
makes a new tested revision. It invalidates the V4 evidence that change can
affect, and the affected parts of V4 and V3 are rerun on the new T before
it is recorded.

## Verification

### Recording and failure policy

For every run, record the revision, command, browser versions, worker
count, result counts and wall time. Never pass `--retries`. A failure is
recorded as it happened, with its trace or run directory copied out before
any rerun (AF6's trace was lost by being overwritten). Investigations and
reruns are recorded as separate entries; a later pass does not replace an
earlier failure.

### V1. Baseline on the implementation base

On B, the unchanged implementation base, before step 2:

- `npm run verify:browser -- --preset full --browser both -j 2` (4 pairs)
  and `npm run verify:browser -- --browser both` (the `smoke` preset), with
  their run directories and `summary.json` results.
- `npm run test:verify-runner`: expect 28/28.
- `npx playwright test audio-playback audio-follow-along --project=chromium --project=firefox --workers=16`:
  expect 48/48.
- **Baseline repeat matrix:** the same command with `--repeat-each=10`:
  expect 480/480 (24 tests × 2 browsers × 10). 16 workers matches the M2.15B
  record.

### V2. After relocation

- `git show --stat -M HEAD` shows both files as 100% renames.
- The complete Playwright suite, both browsers (`npm run test:e2e`). Expect
  the current totals (1,182 passed, 4 skipped at M2.16), with the same scoped
  skips.
- The V3 launcher check against the relocated, untrimmed launcher, to show
  the move changed no behaviour.

### V3. Launcher lifecycle after trimming

A focused script kept outside the repository (no new framework, no new
runner; its commands and output go in the PR). Run in `dev` and `preview`
mode, each on a port chosen for the check (not 5180/4180), on B,
after relocation and after trimming. Preview mode serves a build the script
first makes with the launcher's own `--mode build` into a temporary output
directory:

1. **Available port.** Start the launcher with `--port P`. An HTTP request
   for the fixture page (dev) or `/` (preview) returns 200. Send SIGTERM: the
   launcher exits 0, and P accepts a new listener.
2. **Occupied port.** Start a sentinel HTTP server on P that answers with a
   marker. Start the launcher with `--port P`. It exits nonzero within a
   bounded time with Vite's in-use error, and makes no second attempt.
   Afterwards the sentinel is the same process (same PID), still listening,
   and still answering with its marker.
3. **No orphans** after both cases: no process whose command line contains
   the check's unique cache or output directory, and nothing but the sentinel
   on P. Then stop the sentinel.
4. **Playwright integration**, once: with a sentinel on 5180, one dev spec in
   Chromium fails at server startup without testing the sentinel, the
   sentinel is undisturbed, and no launcher, Vite or browser process remains.
   This shows the configured rejection path; it is Playwright's own
   `reuseExistingServer: false` check, recorded separately from the
   launcher's.

#### V3 shutdown amendment (owner decision 2026-12-09)

The criterion "the launcher exits 0" in step 1 is kept above as originally
approved, and it is **superseded** by the following.

**Finding.** V3 on B (the original, untrimmed launcher at
`docs/verification/runner/vite-server.mjs`) failed step 1 in both modes:
after SIGTERM the launcher exited with status **143**, not 0. Every other V3
check passed (startup, HTTP 200, port release and relisten, occupied-port
rejection with the sentinel undisturbed, no orphans, Playwright
integration). Implementation stopped and the mismatch was reported.

**Cause.** Vite 8.1.5 (the version locked at `8654dd7` and at B) registers
its own `process.once('SIGTERM')` listener when a dev or preview server is
created (`setupSIGTERMListener` in `vite/dist/node/chunks/node.js`), before
the launcher registers its handler. Vite's handler closes the server and
calls `process.exit()` with `process.exitCode ??= 128 + 15`, so the process
exits voluntarily with 143 before the launcher's `process.exit(0)` runs. The
criterion assumed behaviour the original launcher never had; Playwright's
`gracefulShutdown` accepts it.

**Owner decision (option 1, explicitly approved 2026-12-09).** After a
successful start on an available explicit port and a successful HTTP
response, SIGTERM must lead to all of:

- the launcher handles SIGTERM and exits voluntarily within the bounded
  shutdown period;
- its numeric exit status is 0 or 143;
- it was not terminated directly by a signal (Node's child-process `exit`
  event reports a numeric `code` and `signal` null, as opposed to code null
  and signal `SIGTERM`);
- the server closes and releases the port, and the port accepts a new
  listener;
- no associated launcher or Vite process remains.

The relocated and trimmed launchers must exit exactly as the original does
(voluntary 143 in both modes); a difference is a stop condition. Handler
order is not changed, Vite's exit status is not overridden and shutdown is
not redesigned. The original V3 evidence on B is accepted under this
criterion without a rerun: dev exited with code 143, signal null, in 28 ms;
preview with code 143, signal null, in 10 ms; both ports accepted a new
listener and no process remained.

### V4. Final behavioural verification on T

On T, after relocation, trimming, retirement and the documentation update.
**Every** item must pass:

- **Final repeat matrix:** exactly the V1 repeat command, `--repeat-each=10`,
  `--workers=16`, both browsers: 480/480. Record it beside the V1 matrix
  (revisions, browser versions, workers, counts, per-test failures, AP1
  clock-read gaps and AF1–AF3 cue-lag ranges from the annotations) so the two
  can be compared.
- **The complete Playwright suite** in both browsers (`npm run test:e2e`):
  no failures, with only the existing scoped skips.
- **The smoke selection** (`npm run test:e2e:smoke`): no failures.
- **Orphan checks** after each of those runs, as in CI:
  `pgrep -af '\.playwright/(vite-cache|preview-dist)|ms-playwright/'` finds
  nothing.
- **Failure evidence:** any failure in these runs is preserved and recorded
  separately under the [failure policy](#recording-and-failure-policy).

A recorded failure is not a pass. An unresolved failure in any V4 item
blocks M2.17 acceptance. It is resolved only by an investigation that
establishes its cause, followed by either a fix within M2.17's scope and a
rerun of the affected V4 items on the new T, or an explicit owner decision.
A cause outside M2.17's scope (a product defect, for example) is a
[stop condition](#stop-conditions).

### V5. Reference audit

On T, and again on H if step 7 exists. Search all tracked files for
`verify:browser|test:verify-runner|verification/runner/|\.verification-runs|CHANT_RUNNER|browser-fixture|(browser-check|follow-along-check)\.mjs|manifest\.mjs|vite-server`
and classify every remaining match:

| Class                                                | What it covers                                                                                                                                                                                                                                                                               | Required |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Live executable dependency on retired infrastructure | Any reference in `package.json`, `*.ts`, `*.mjs`, `*.html`, workflows, ignore files, `Makefile` or tool configs to a retired item: the runner modules, manifest, presets or tests, either audio driver, the two npm scripts, `.verification-runs/`, or the **old** launcher or fixture paths | **0**    |
| Obsolete operational instruction                     | An instruction in current guidance (`docs/testing.md`, `docs/ai-workflow.md`, `AGENTS.md`, the current sections of `docs/verification/README.md`, `scripts/verification/README.md`), or in a record without a dated M2.17 note before its commands, to run or use retired infrastructure     | **0**    |
| Valid retained or relocated infrastructure           | References to `tests/e2e/support/vite-server.mjs` and `tests/e2e/fixtures/browser-fixture.html`: `playwright.config.ts`, `tests/e2e/helpers/dev-fixture.ts`, the launcher's own usage comment, and current guidance describing them                                                          | Listed   |
| Legitimate historical reference                      | Dated records and results, completed plans, the archival runner README, records with an M2.17 or M2.16 note, spec header comments naming retired drivers                                                                                                                                     | Listed   |

The zero requirements apply only to retired infrastructure. Valid
references to the relocated launcher and fixture are classified, not
treated as violations or removed. The PR lists every residual match by file
and class with its justification. Historical references are not deleted to
reduce the count. Also required: **0 broken relative Markdown links** (the
same check as the baseline).

### V6. Standard gate on T

On T: `npm run format:check`, `npm run lint`, `npm test`, `npm run build`,
`npx tsc -p tsconfig.e2e.json` and `git diff --check`, and a focused diff
against B showing no change under `src/`, to `package-lock.json`,
`package.json` dependencies or `.github/`.

### V7. Final PR head

On H (which is T when there is no evidence commit):

- If H ≠ T: `git diff --name-only T H` lists only Markdown files under
  `docs/`, so every executable file and configuration is byte-identical
  between the tested revision and the final head. Any other file in that
  diff invalidates the affected evidence (see [Revisions](#revisions)).
- The V6 standard gate and the V5 reference audit, rerun on H, plus the
  broken-link check.
- **Hosted CI on H**, including the non-required `CI / E2E smoke` job, which
  is what shows the relocated launcher and fixture working on a hosted
  runner; its selection check still finds at least 10 tests per browser.
  The PR's diff against `master` includes non-Markdown files, so the
  workflow's `**/*.md` path filter does not skip it.

## Acceptance criteria (M2.17)

- [x] The implementation base B is a synchronized, clean `master` after
      this plan's merge, and its exact SHA is recorded.
- [x] V1 is recorded on B: both legacy audio drivers pass in both browsers
      (full and smoke presets), `test:verify-runner` 28/28, both audio specs
      48/48 and the baseline repeat matrix.
- [x] The relocation commit is a pure rename plus consumer paths; V2 passes.
- [x] The trimmed launcher passes V3 in both modes: startup on an available
      explicit port, voluntary shutdown on SIGTERM under the
      [amended criterion](#v3-shutdown-amendment-owner-decision-2026-12-09)
      with the same exit status as the original, rejection of an occupied
      one with the occupant undisturbed, and no orphan processes; recorded at
      base, after relocation and after trimming.
- [x] Both audio drivers, the manifest, the `smoke` preset, the runner
      modules and tests, the two npm scripts and the `.verification-runs/`
      ignore entries are removed; `docs/verification/runner/` holds only the
      README with its retirement note.
- [x] All of V4 passes on T: the final repeat matrix (recorded beside the
      baseline one), the complete Playwright suite in both browsers, the
      smoke selection and every orphan check. Any failure evidence is
      preserved and recorded separately, and no V4 failure is unresolved;
      a recorded failure is not a pass.
- [x] V5 on T and H: zero live executable dependencies on retired
      infrastructure, zero obsolete operational instructions, every residual
      match classified (including valid references to the relocated launcher
      and fixture), zero broken relative Markdown links.
- [x] V6 passes on T.
- [x] V7 passes on H: if H ≠ T, no executable or configuration file differs
      between T and H; the gate and audit pass on H; hosted CI passes on H,
      including E2E smoke.
- [x] Every recorded result names the revision it ran on (B, T or an
      intermediate commit), and no behavioural result is attributed to H
      unless H = T.
- [x] The smoke disposition, the decision-1 deviation and the no-ADR decision
      are recorded in the M2 plan.
- [x] Every [preservation boundary](#preservation-boundaries) holds.
- [x] Only M2.17's own outcome is recorded as accepted.

**Acceptance record (2026-12-09).** The owner accepted M2.17 on review of
PR #160 and approved its merge; every item above is ticked on that accepted
evidence, recorded in the
[M2.17 verification record](../verification/audio-playback/README.md#m217-verification-2026-12-09)
and the PR. Revisions: B = `3aee339`, T = `3a5b50f`, H = `c8194cb`, merge
`434a0e0`. Recorded exceptions, all approved by the owner:

- V1's baseline repeat matrix is the reused, accepted combined-stabilization
  run at B, not a new run.
- V3 uses the [amended shutdown criterion](#v3-shutdown-amendment-owner-decision-2026-12-09);
  the original "exits 0" finding stays recorded.
- V5's "zero broken relative Markdown links" took a baseline exception: four
  fragment links already broken at B (in `docs/domain-model.md` and the
  audio-playback, dynamic-vertical-layout and mid-score-clefs records) were
  unchanged by M2.17. No new broken link was accepted. The overall M2
  closeout corrected all four.
- The roadmap's current-state testing line, outside the documentation table,
  was corrected.
- The higher Chromium 0.5× cue-lag maximum on T is a recorded observation;
  the frame-relative rules and the coverage audit passed.

## Overall M2 closeout (separate from M2.17)

**Done.** The separate closeout audit was completed and accepted by the
owner on 2026-12-09 at `master` `434a0e0`; its results and decisions are in
the [M2 plan](playwright-m2-migration.md#final-outcome-m2-closeout).

M2.17 records only its own outcome; it does not mark M2 accepted or tick the
[M2 acceptance criteria](playwright-m2-migration.md#acceptance-criteria-m2-as-a-whole).
A later, separate closeout audits every original criterion against the
evidence each milestone recorded, including:

- the disposition of issue #123 (all three failures were classified as
  outdated test assumptions or a driver race; no `test.fail()` was needed,
  and the issue remains open);
- the no-ADR decision and its rationale;
- the separate decision on making hosted E2E smoke required, which M2
  excludes;
- issues #127 and #139, which stay open unless the owner decides otherwise.

## Stop conditions

Stop and report options before continuing if:

- a file outside this inventory turns out to depend on the runner, a driver
  or either relocated file, or a commit between `8654dd7` and B changes an
  inventoried file;
- V1 fails, or the baseline and final matrices differ in a way that suggests
  a coverage or behaviour change;
- V3 shows the trimmed launcher behaving differently from the original for
  an explicit port;
- removing a reference would mean rewriting historical evidence;
- any step would need a production, dependency, CI or smoke-tag change.

## Delivery

Implement only after this plan is approved, on its own branch and PR. Report
the changes, each verification command and its actual result, the residual
reference classification and any deviation. Do not merge.
