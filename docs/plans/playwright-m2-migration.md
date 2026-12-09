# Plan: Playwright M2 — migrate and retire the legacy browser drivers

Branch: `docs/playwright-m2-plan` (this plan only)
Target: `master`
Status: **Complete; overall closeout recorded in the
[final outcome](#final-outcome-m2-closeout), taking effect when the owner
approves and merges the closeout PR.** All milestones M2.1–M2.17 are merged.
(Until the closeout: "Approved direction; awaiting review of this revision.")
Each implementation milestone below had its own branch from `master` and its
own PR. This plan records intent and acceptance criteria; PRs and
verification records hold actual results.

## Problem and goal

The [M1 pilot](playwright-m1-pilot.md) showed that Playwright Test can express
real-browser editor workflows in Chromium and Firefox. Its
[verification record](../verification/playwright-m1/README.md) ported a subset
of two drivers and retired none. Routine browser coverage still lives in 31
standalone drivers registered in
[`docs/verification/runner/manifest.mjs`](https://github.com/OceanOSdev/gregorian-chant-editor/blob/3aee339695d8737768ca825d8a28f979929f3b66/docs/verification/runner/manifest.mjs)
(retired in M2.17; permanent link to `3aee339`)
(about 24,400 lines). Each driver implements its own CDP/BiDi transport, input
synthesis, waiting and assertions. The custom runner launches them.

M2 moves that coverage into readable Playwright specs, retires each driver
once equivalent behavioural coverage exists, starts a non-required hosted CI
smoke job, resolves [issue #123](https://github.com/OceanOSdev/gregorian-chant-editor/issues/123)
with Playwright, and finally removes obsolete executable infrastructure. The
historical verification records stay under `docs/verification/`.

## Agreed decisions

1. **Order.** First finish the two M1 pilot areas (`divisions`, then
   `local-persistence`), which proves the full migrate-and-retire loop on
   known-good drivers. Next add the CI smoke job. Then investigate #123 under
   the new conventions, still within M2. After that, migrate the remaining
   groups.
2. **Retirement policy.** A driver is removed from the manifest, and its
   script deleted, in the same PR that completes its migration. That is
   allowed only when the PR demonstrates equivalent behavioural coverage.
   Equivalence is judged against documented behaviour and meaningful
   regression protection, not by mechanically reproducing every
   implementation-specific assertion. Every dropped assertion needs an
   explicit written justification; coverage is never weakened silently.
3. **Hosted CI.** Add a **non-required** Playwright smoke job in M2. It covers
   representative interactions in both browsers and grows to include
   neume-palette placement. Whether it becomes required is decided later,
   from its record across real PR runs.
4. **Records and cleanup.** Historical documentation and committed
   verification evidence stay under `docs/verification/`. After migration,
   obsolete drivers, the custom runner and redundant browser-protocol code are
   removed. Specialised historical and diagnostic scripts are audited first:
   genuinely useful tools are kept and relocated, and superseded ones are
   deleted. The runner is removed only when no required browser coverage
   still depends on it.
5. **Cross-build and compatibility checks are not dropped automatically.**
   This covers the `CHANT_LEGACY_URL` mode of `b-accidentals` and
   `note-shapes/storage-review.mjs`. Determine which contracts they actually
   verify. Pure serialization or validation belongs in Vitest. Genuine
   cross-build or browser compatibility behaviour stays browser-tested unless
   the owner explicitly decides it is no longer needed. **Resolved in
   M2.13:** the owner dropped automated historical-build testing; see
   [M2.13](#m213-accidentals-and-compatibility).
6. **Unchanged M1 conventions.** The rules in the
   [testing guide](../testing.md#playwright-end-to-end-tests) still
   apply:
   - Playwright owns browsers and servers.
   - Specs live in `tests/e2e/<area>.spec.ts`, with shared code only in
     `tests/e2e/helpers/`.
   - There is no page-object layer.
   - Use role and label locators, web-first assertions, and native
     pointer and keyboard input. Never use fixed sleeps.
   - `page.evaluate` is only for justified setup or reads.
   - A known product defect is recorded with `test.fail()`, never by
     weakening or skipping the test.
7. **No production changes in migration PRs.** A product defect found during
   migration is escalated. Its fix goes in a separate `fix:` PR with its own
   plan, as #121 was handled.

## Inventory at plan time (`master` `0ae32be`)

| Driver                                          | Server  | Browsers | Status                                                       |
| ----------------------------------------------- | ------- | -------- | ------------------------------------------------------------ |
| contiguous-selection, musical-passage-clipboard | dev     | C, F     | Pass                                                         |
| continuous-lyrics, lyric-move, vowel-alignment  | dev     | C        | Pass; Firefox unsupported (focus automation; see #96)        |
| lyric-spacing / lyric-spacing-selection-cue     | dev     | C / F    | Pass (after #112 fix)                                        |
| css-zoom-toolbars, divisions                    | dev     | C, F     | Pass; divisions partly ported in M1                          |
| word-composition                                | dev     | C, F     | **Fails in both** (#123)                                     |
| clefs                                           | dev     | C        | Pass                                                         |
| mid-score-clefs                                 | dev     | C, F     | Pass; known intermittent Firefox 150% zoom pointer insertion |
| liquescent-notation, neume-ledger-lines         | preview | C, F     | Pass                                                         |
| dynamic-vertical-layout                         | preview | C, F     | Pass; font-metric sensitive                                  |
| compound-directional-neumes, pes-subpunctis     | preview | C, F     | Pass                                                         |
| repeated-note-neumes, note-shapes               | preview | C, F     | Pass                                                         |
| extended-scandicus-climacus                     | preview | C, F     | **Fails in both since #119** (#123)                          |
| note-modifiers                                  | preview | C, F     | **Chromium intermittent** (#123)                             |
| b-accidentals, b-accidentals-acceptance         | preview | C, F     | Pass; optional `CHANT_LEGACY_URL` mode not run by the runner |
| editor-toolbar, score-focus-reparenting         | preview | C, F     | Pass; score-focus tolerates one exact headless Firefox form  |
| local-persistence, bundled-example              | preview | C, F     | Pass; local-persistence partly ported in M1                  |
| audio-playback, audio-follow-along              | preview | C, F     | Pass; not listening tests                                    |
| vertical-episemata, vertical-episemata-context  | preview | C, F     | Pass                                                         |

"Pass" means the driver was not among the #123 failures in the full matrix at
`0a46178`. Existing Playwright specs: `divisions.spec.ts` and
`local-persistence.spec.ts` (partial ports, with crosswalks in the M1 record)
and `pointer-activation.spec.ts` (new #121 coverage that replaces no driver).

## Migration rules (every migration PR)

1. **Crosswalk.** Before retiring a driver, add a "Playwright migration"
   section to the driver's existing `docs/verification/<area>/README.md`.
   Group the driver's scenarios and assertions by behaviour, and map each
   group to exactly one of:
   - **Playwright:** the spec and test that now protect it.
   - **Vitest:** an existing or new unit test, named. Use this when the
     contract is pure (codec, validation, version rejection, layout
     arithmetic) and the browser adds nothing.
   - **Dropped, with justification:** transport or harness plumbing,
     human-review screenshots, or an implementation detail with no
     documented contract. Cite the owning guide or ADR for why the remaining
     coverage protects the behaviour. Owner review of the PR approves the
     drop.

   Behaviour that depends on painted ink, `getBBox`/CTM geometry, clip paths,
   hit-testing, real fonts, focus, dialogs, storage events or print media
   stays in the browser.

2. **Evidence before retiring.**
   - Run the legacy driver and the new spec on the same revision, in both
     browsers where either supports them.
   - Run the new spec with `--repeat-each=10` in Chromium and Firefox.
   - Where practical, add a negative control: show the spec failing on a
     revision before a known fix, or against a deliberately reverted line.
     Record that the revert was discarded.

3. **Browser enrolment.** Specs ported from Chromium-only (or Firefox-only)
   drivers run in both projects. A failure in the newly added browser is
   investigated:
   - a product defect becomes `test.fail()` plus an issue;
   - a documented automation limit becomes a scoped, commented skip, and
     the crosswalk records it.

   A browser-specific skip is never added without that record.

4. **Retire in the same PR.** Remove the driver's manifest entry and its
   presets reference, and delete its script. Update
   `docs/verification/README.md`, the driver README's status line and the
   testing guide's feature index. The README and evidence files stay.

5. **Helpers arrive with their first consumer.** No speculative helper PRs.
   Expected helpers:
   - preview app open with fresh storage, file import and cache read;
   - an assertion that loading a document writes nothing;
   - staff-point to screen-point conversion;
   - palette family and variant selection;
   - ink bounding boxes.

6. **Smoke tagging.** Tag tests that are representative, fast and not
   font-metric sensitive with `@smoke`.

## Milestones

Each milestone is one small PR unless noted. A milestone may split further if
its diff becomes hard to review.

| #     | Milestone                          | Drivers in scope                                                              | Retires                                 |
| ----- | ---------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------- |
| M2.1  | Complete divisions                 | divisions                                                                     | `divisions`                             |
| M2.2  | Complete local persistence         | local-persistence                                                             | `local-persistence`                     |
| M2.3  | Hosted CI smoke job (non-required) | none                                                                          | none                                    |
| M2.4  | Issue #123 investigation           | word-composition, extended-scandicus-climacus, note-modifiers                 | none (see below)                        |
| M2.5  | App shell and focus                | bundled-example, editor-toolbar, score-focus-reparenting, css-zoom            | those four                              |
| M2.6  | Selection and clipboard            | contiguous-selection, musical-passage-clipboard                               | both                                    |
| M2.7  | Neume palette A                    | repeated-note-neumes, pes-subpunctis, compound-directional-neumes             | all three; adds palette placement smoke |
| M2.8  | Neume palette B                    | extended-scandicus-climacus, liquescent-notation                              | both                                    |
| M2.9  | Lyrics A                           | continuous-lyrics, lyric-move                                                 | both                                    |
| M2.10 | Lyrics B                           | vowel-alignment, lyric-spacing, lyric-spacing-selection-cue, word-composition | all four                                |
| M2.11 | Clefs                              | clefs, mid-score-clefs                                                        | both                                    |
| M2.12 | Note properties                    | note-modifiers, note-shapes, vertical-episemata, vertical-episemata-context   | all four (may be two PRs)               |
| M2.13 | Accidentals and compatibility      | b-accidentals, b-accidentals-acceptance                                       | both                                    |
| M2.14 | Vertical layout                    | dynamic-vertical-layout, neume-ledger-lines                                   | both                                    |
| M2.15 | Audio                              | audio-playback, audio-follow-along                                            | both                                    |
| M2.16 | Diagnostic-script audit            | non-routine scripts (see below)                                               | superseded scripts                      |
| M2.17 | Runner removal and relocation      | runner, launcher, fixture                                                     | runner                                  |

Progress: each completed milestone's retirements and crosswalk links are
listed in the [testing guide](../testing.md#playwright-end-to-end-tests)
and the [verification index](../verification/README.md). M2.9 (Lyrics A)
retires `continuous-lyrics` and `lyric-move`, both now run in Chromium and
Firefox, and adds the lyric-entry workflow to hosted smoke (9 per browser).
M2.10 (Lyrics B) is split into two PRs. M2.10A retires `vowel-alignment`,
`lyric-spacing` and `lyric-spacing-selection-cue`, now run in Chromium and
Firefox, and reduces the legacy smoke preset to `audio-playback`; hosted
smoke stays at 9 per browser. M2.10B retires `word-composition`, now run in
Chromium and Firefox with the five issue #123 assumptions corrected, and adds
the Kyrie XI accidental selection to hosted smoke (10 per browser). The
legacy runner keeps 12 drivers; issue #123 stays open for `note-modifiers`
(M2.12). M2.11 is split into two PRs. M2.11A retires the Chromium-only
`clefs` driver, now run in Chromium and Firefox, leaving 11 drivers (22
runnable pairs, none unsupported); hosted smoke stays at 10 per browser.
M2.11B retires `mid-score-clefs` after the fixes for issues #139 (finding 1,
PR #143) and #140 (PR #142), which its checkpoint found. The fixes' own
specs replace the two reproductions, leaving 10 drivers (20 runnable pairs,
all preview; no dev-fixture driver remains); hosted smoke stays at 10 per
browser. The Firefox CSS-zoom scroll-timing intermittent (issue #139,
finding 2) stays open and recorded. M2.12 is split into two PRs. M2.12A retires
`note-modifiers` and `note-shapes`, now Playwright specs in Chromium and
Firefox, keeping the issue #123 note-modifiers regression and leaving 8
drivers (16 runnable pairs); hosted smoke stays at 10 per browser.
`note-shapes/storage-review.mjs` stays for M2.13. M2.12B retires
`vertical-episemata` and `vertical-episemata-context`, now Playwright specs in
Chromium and Firefox, leaving 6 drivers (12 runnable pairs); hosted smoke
stays at 10 per browser. Its checkpoint found the Firefox CSS-zoom tick
misalignment (issue #146), fixed separately by PR #147, whose
`vertical-episema-css-zoom.spec.ts` owns CSS zoom so VE5 does not repeat it.
The vertical-episemata raster, weight and comparison scripts stay for M2.16.
M2.13 retires `b-accidentals` and `b-accidentals-acceptance`, now Playwright
specs in Chromium and Firefox, leaving 4 drivers (8 runnable pairs); hosted
smoke stays at 10 per browser. By owner decision it drops automated
historical-build testing instead of adding a cross-build harness (the
planned M2.13B); `note-shapes/storage-review.mjs` stays for M2.16. M2.14 is
split into two PRs. M2.14A retires `neume-ledger-lines`, now a Playwright
spec in Chromium and Firefox at 1440px and 320px, leaving 3 drivers (6
runnable pairs): `dynamic-vertical-layout`, `audio-playback` and
`audio-follow-along`. The legacy smoke preset stays `audio-playback` and
hosted smoke stays at 10 per browser. M2.14B retires
`dynamic-vertical-layout`, now a Playwright spec in Chromium and Firefox at
1440px and 320px; it reuses `neume-ledger-lines.spec.ts` NL9 for
extreme-pitch ledger containment (bounded system bands, clipped painted
ledgers with complete derived counts, pointer and keyboard usability)
rather than duplicating it. That leaves 2 drivers (4 runnable pairs),
`audio-playback` and `audio-follow-along`, for M2.15; the legacy smoke
preset stays `audio-playback` and hosted smoke stays at 10 per browser.
M2.14B dropped the legacy Firefox stale-scroll-range workaround (not
reproduced under Playwright Firefox, with no retry in its place); issue
#139 finding 2 stays open.
M2.15 is split into two PRs: M2.15A (Basic Audio Playback,
`audio-playback`) and M2.15B (selection, speed and follow-along,
`audio-follow-along`). Neither retires its driver at its checkpoint. The
legacy `smoke` preset is `audio-playback`, so the owner's preferred
sequencing keeps both drivers, their manifest entries and the smoke preset
until both M2.15 crosswalks are accepted, then removes the last audio scripts
together with the runner in M2.17. The owner confirmed that policy at the
M2.15B closeout.
The owner accepted the M2.15A crosswalk at `22a4093`. M2.15B ports
`audio-follow-along` to `tests/e2e/audio-follow-along.spec.ts` (16 tests per
browser) and corrects M2.15A's AP1 to measure the headroom from the
scheduler's own clock read. The owner accepted its crosswalk and the AP1
correction at `7c4c2e3`. Both drivers, their manifest entries and the smoke
preset are intentionally retained: M2.16 audits the non-routine diagnostic
scripts, then M2.17 removes both legacy audio scripts with the runner.

M2.1 and M2.2 set the pattern. Their closeouts amend this plan with any
convention changes they found before M2.4 starts. M2.5 onward is ordered to
reuse helpers. The groups that depend most on fonts and geometry come late,
and every group that depends on #123 comes after M2.4. The owner may reorder
M2.5–M2.15 between milestones.

### M2.1 Complete divisions

Port the rows the M1 crosswalk marks legacy-only or partial:

- pointer activation of the Insert before/after buttons;
- all four Division-menu kinds, with ghost ink-line counts and a
  non-focusable preview;
- tool persistence and menu order;
- leading, adjacent and trailing divisions, a division-only score, and a
  20-neume multi-system score, with every division focusable;
- the outgoing mark across reflow and 150% CSS zoom;
- local scrolling with an oversized lyric, and pointer focus after
  scrolling;
- the PR #48 glyph/bar clearance matrix and explicit sides beside an
  extended staff;
- the Division-menu keyboard (End, Enter, Escape, remembered variant, no
  empty fieldset);
- sticky-tool focus reveal with Tab and Shift+Tab, and no scroll when focus
  is already visible;
- the human-timed lyric press in the reveal margins. Check this against
  `pointer-activation.spec.ts` to avoid duplicating it.

The legacy check that the preview has `pointer-events="none"` is replaced by
the behavioural check that the preview is non-focusable and not a target, or
it is justified.

### M2.2 Complete local persistence

Port:

- title IME composition with Enter, blur commit, Export committing a
  pending title, leaving an unchanged title keeping redo, and the
  `Sálve-Regina` and `untitled` filenames;
- the remaining rejected imports. Keep one browser path per rejection
  class (alert, intact cache, unchanged history). Exhaustive validation
  stays in Vitest.
- a dirty lyric draft and a staged clef edit blocking Document controls;
- corrupt-cache recovery, Replace cache and Retry save;
- throwing storage reporting "Not saved". Injecting the failing storage
  with `addInitScript` is allowed as controlled setup.
- the Help disclosure, the header without a fieldset, responsive header
  containment at 1440px and 320px, long titles, and `/assets/` paths;
- the same-task synchronous save. Decide between the browser and Vitest,
  and justify the choice.

IME needs a recorded approach: a Chromium `CDPSession` IME call, a documented
synthetic composition-event setup, or a justified Vitest/state test. It must
not be dropped silently.

### M2.3 Hosted CI smoke job

Add an `E2E smoke` job to `.github/workflows/ci.yml`:

- `npm ci`, then `npx playwright install --with-deps chromium firefox`,
  with the browser cache keyed by the Playwright version;
- `npm run test:e2e -- --grep @smoke` for both projects, with `retries: 0`
  so flakiness stays visible;
- the HTML report and traces uploaded as artifacts on failure.

The job is **not** added to branch protection.

Initial `@smoke` set: the division pointer insert with Undo, persistence
refresh/restore, the pointer-activation division click, and one keyboard
workflow. M2.7 adds neume-palette placement, and later groups may add one
representative test each. Keep font-metric and geometry-matrix tests out.

Record hosted run results in `docs/testing.md#continuous-integration` and the
PR. A later owner decision makes the job required, based on its record across
real PR runs: the number of runs, any flakes, and their causes.

### M2.4 Issue #123 investigation (Playwright)

Write focused Playwright reproductions of the three failures using the M2.1
and M2.2 conventions. Classify each against its owning contract (the
[editor interactions guide](../editor-interactions.md), the
[layout and rendering guide](../layout-and-rendering.md) and the relevant
ADRs):

- **Product regression.** Visible behaviour contradicts a documented
  contract. Escalate it; the fix goes in a separate planned `fix:` PR. Until
  then, the spec keeps the full assertion under `test.fail()` with the issue
  link.
- **Outdated test assumption.** The documented contract holds when exercised
  through user-visible means, and the driver relied on an incidental detail
  (a selector, a fixed coordinate, palette geometry, timing). The new
  assertion expresses the contract, and the crosswalk explains the change.
- **Ambiguous, or a contract that is itself unclear.** Stop and report
  options to the owner. Do not choose.

Starting leads (these are not findings):

- extended-scandicus-climacus first fails at the #119 merge (`7163deb`,
  palette icons). The legacy `placeAt` hovers at a fixed SVG x after
  choosing a variant, and no ghost appears.
- word-composition's first failing revision lies between `eea0095` and
  `f1b144b`; bisect it.
- note-modifiers fails intermittently on a null read. Identify the calling
  scenario. If Playwright's auto-waiting makes it pass, the PR must still
  say whether the race can reach a user.

Deliverables:

- the reproduction specs;
- a findings record in `docs/verification/` and a summary comment on #123;
- any split issues.

The full driver ports happen in M2.8, M2.10 and M2.12, which absorb these
specs.

### M2.13 Accidentals and compatibility

Before porting, determine what the cross-build checks verify. Preliminary
reading:

- The `CHANT_LEGACY_URL` mode checks across real builds on one origin:
  - an older build saves a v4 cache;
  - the current build loads it without writing;
  - the first current edit writes the current version;
  - the older build then reports "Not saved" and must not overwrite the
    newer cache, including after an edit and a refresh.
- `note-shapes/storage-review.mjs` checks the same kind of v2/v3 round
  trips across a pinned old build (`56816a4`, built in a temporary
  directory), plus another-tab conflicts.

Separate these into:

- pure version detection, validation and refusal decisions, which go to
  Vitest;
- current-build browser behaviour with a synthetic older-version or
  newer-version cache, which goes to Playwright;
- genuine cross-build behaviour. Deployed GitHub Pages tabs can run an
  older build against a newer cache, so this stays browser-tested.
  Propose a mechanism, for example an opt-in Playwright project that builds
  a pinned revision through a worktree-backed web server. The alternative is
  an explicit owner decision to retire it.

Record the analysis and decision in the b-accidentals and note-shapes
records. Do not delete either mode before that decision.

**Outcome (owner decision, 2026-12-01).** M2.13A ported both drivers and
investigated the cross-build mechanism; the owner approved the crosswalks at
`6ed16e0`. The owner then dropped historical-build testing: no historical v2
or v4 application is built or run, and no cross-build Playwright harness is
added. This is a scope reduction, not a format change. The v1–v10 readers,
strict validation, byte preservation on failed loads, recovery, overwrite
protection, and the persistence, refresh and cross-tab regressions stay. The
current-build half of the `CHANT_LEGACY_URL` scenario is
`b-accidentals.spec.ts` BA9. Whether an older application safely refuses a
newer document is documented as an untested expectation in the
[persistence guide](../persistence.md#one-active-browser-score). The
[b-accidentals record](../verification/b-accidentals/README.md#cross-build-compatibility-decision-m213)
holds the decision and the note-shapes record points to it.
`note-shapes/storage-review.mjs` and its server stay for the M2.16 audit.

### M2.16 Diagnostic-script audit

Audit every non-routine script before deletion and classify each as **keep
and relocate** (a maintained location such as `scripts/verification/`, with
a short usage note) or **delete as superseded**. Scripts to audit:

- historical drivers `lyric-anchors`, `syllables` and
  `placement/browser-check.mjs`;
- the `render-comparison.mjs` boards;
- the vertical-episemata raster and weight scripts, plus
  `save-raster-evidence.py`;
- `three-note-baseline.mjs`;
- `note-shapes/storage-review*.mjs` (no longer a regression check after the
  M2.13 decision; keep or delete);
- `word-composition/corpus-browser.mjs` and its corpus `.ts` tools;
- `intra-syllable-grouping/browser-review.mjs`, without a runner caller since
  M2.10B (its `fixtures.ts` is imported by Vitest and stays).

Criteria: is the script still runnable against the current app, is it used
for owner review of future engraving work, and does a maintained alternative
exist? Committed outputs (PNG, PDF, JSON, GABC, TeX) and Markdown records
stay where they are.

**Amendment (owner decision on the audit, 2026-12-05).** A third
classification is added: **retain in place as reference provenance**, for
scripts that regenerate committed reference evidence from committed sources
without loading the application. They stay beside their inputs with an
index of their purpose and external dependencies. They are not maintained
browser regression tests and never run in CI or routine test commands.

**Outcome.** The [M2.16 diagnostic-script audit](playwright-m2-diagnostic-audit.md)
holds the inventory and evidence. The owner approved its dispositions at
`baa276e` and **accepted the implementation at `63cdffd`** (M2.16 complete).
The implementation:

- **Keep and relocate (1):** `compound-directional-neumes/existing-geometry-baseline.mjs`
  became [`scripts/verification/geometry-baseline.mjs`](../../scripts/verification/README.md#geometry-baselinemjs).
  It now needs an explicit baseline ref, compares serialized-geometry hashes
  of committed revisions in
  disposable worktrees, enumerates every current kind and liquescent
  variant, reports per kind, and refuses to run on a stale enumeration.
- **Delete as superseded (22):** the scripts the audit lists. Records gained
  dated notes with Git recovery commands; results were not rewritten. The
  retired screenshot pixel-coverage sweep (vertical episemata) and the
  complete real-font corpus sweep (word composition) are recorded as
  intentional coverage reductions in their records.
- **Retain in place as reference provenance (5):** listed in the
  [verification index](../verification/README.md#reference-provenance-generators).

The six Vitest-imported `.ts` modules, `placement/browser-fixture.html`,
`runner/vite-server.mjs`, both audio drivers, the manifest and the `smoke`
preset are unchanged; M2.17 owns them.

### M2.17 Runner removal and relocation

Precondition: no required browser coverage depends on the runner. That
means the manifest is empty, or every remaining entry has been explicitly
accepted by the owner as non-required with a reason. Then:

- Delete the two legacy audio drivers (`audio-playback/browser-check.mjs`
  and `audio-playback/follow-along-check.mjs`), their manifest entries and
  the `smoke` preset. Their coverage was accepted in M2.15A and M2.15B; they
  are the last routine drivers, which empties the manifest.

- Relocate `runner/vite-server.mjs` to `tests/e2e/support/`, trimmed to
  what Playwright uses. It is still needed for the private dev `cacheDir`
  and the preview output directory.
- Relocate `placement/browser-fixture.html` to `tests/e2e/fixtures/`.
  Update `playwright.config.ts`, the helpers and any kept tools. The
  placement README records where the fixture moved.
- Delete the runner (`cli`, `run`, `selection`, `processes`, `resources`,
  `manifest`, `test/`), the `verify:browser` and `test:verify-runner`
  scripts, and the `.verification-runs/` ignore entry.
- Move the runner README's Maintenance B/C results into
  `docs/verification/testing-history.md`.
- Update `docs/testing.md`, `AGENTS.md` (commands and testing guidelines)
  and `docs/verification/README.md`, which becomes an index of the
  records.
- Review whether Playwright as the single browser-test runner warrants an
  ADR, or whether the testing guide suffices.

**Plan checkpoint.** The investigation, inventory, verification and
acceptance criteria are in the
[M2.17 runner-retirement plan](playwright-m2-17-runner-retirement.md),
awaiting owner review. The owner has decided that the runner README stays in
place as an archival record instead of moving its results into
`testing-history.md` (a deviation from the list above), and that no new ADR
is needed. Nothing is deleted or relocated before the plan is approved.

**Outcome (accepted and merged in [PR #160](https://github.com/OceanOSdev/gregorian-chant-editor/pull/160), merge `434a0e0`, 2026-12-09; until then "implemented 2026-12-09, awaiting independent review").** From
B = `3aee339` (moved from `987de64` by owner decision after PRs #157, #158 and
#159 merged the issue #156 work), M2.17:

- relocated the launcher to `tests/e2e/support/vite-server.mjs` and the dev
  fixture to `tests/e2e/fixtures/browser-fixture.html` as pure renames, then
  trimmed the launcher (no dynamic port, no retry, no ready line; `--port`
  required for dev and preview);
- deleted both legacy audio drivers, the manifest and its `smoke` preset,
  the runner modules and tests, the `verify:browser` and `test:verify-runner`
  scripts and the `.verification-runs/` ignore entries; the runner README
  stays as an archival record;
- updated the testing guide, AI workflow tiers, `AGENTS.md`, the
  verification index and the audio and placement records.

Recorded decisions:

- **Smoke disposition.** The legacy `audio-playback` smoke preset is retired
  without a replacement; the hosted `@smoke` selection is unchanged and still
  does not exercise audio. Audio is covered by the full suite and the repeat
  matrix.
- **Decision-1 deviation.** The runner README stays in place as an archival
  record; its Maintenance B and C results are not moved into
  `testing-history.md` (see the
  [M2.17 plan](playwright-m2-17-runner-retirement.md#owner-decisions)).
- **No ADR.** Playwright as the single browser-test runner is test tooling,
  owned by the testing guide and this plan; the ADRs record product
  architecture.
- **V3 shutdown amendment.** The launcher exits with 143 on SIGTERM (Vite's
  own handler), not 0; the owner amended the criterion
  ([record](playwright-m2-17-runner-retirement.md#v3-shutdown-amendment-owner-decision-2026-12-09)).

The baseline audio matrix reuses the accepted combined-stabilization run at
`3aee339`. On T = `3a5b50f`, the final matrix passed 480/480 with zero
retries and a passing cue-coverage audit, the full suite ran 1218 tests
(1212 passed, 6 Firefox skips by design), smoke passed 20/20, and the
launcher lifecycle matched the original at every stage; see the
[M2.17 verification record](../verification/audio-playback/README.md#m217-verification-2026-12-09).
The overall M2 closeout is recorded separately in the
[final outcome](#final-outcome-m2-closeout).

## Acceptance criteria (M2 as a whole)

- [x] M2.1 and M2.2 retire `divisions` and `local-persistence`, with
      complete crosswalks and same-revision evidence, before M2.4 begins.
      Evidence: PR #126 (`5e59ec2`) and PR #128 (`334c712`) merged before
      PR #130 (M2.4, `222ea05`); same-revision legacy runs in both browsers,
      repeat runs and a negative control are in the
      [divisions](../verification/divisions/README.md#playwright-migration-m21)
      and [local persistence](../verification/local-persistence/README.md#playwright-migration-m22)
      records. Approved exception: PR #126 merged with the scoped issue #127
      exception.
- [x] A non-required `E2E smoke` CI job runs both browsers on PRs. It
      includes neume-palette placement by the end of M2, and its hosted
      results are recorded.
      Evidence: added in PR #129; no required status checks in branch
      protection or the ruleset; neume-palette placement (`pes-subpunctis`)
      since M2.7; ten tests per browser since M2.10B. Hosted record: 60 runs
      containing the job, all passed (34 `pull_request`, 26 `push`), from
      run 45145831510 to 48249386600; see the
      [testing guide](../testing.md#e2e-smoke-playwright). The aggregate
      record was added at the closeout.
- [x] Each #123 failure is classified with evidence. Product regressions
      are fixed in separate PRs or tracked with `test.fail()`. No assertion
      is weakened without a cited contract and owner approval.
      Evidence: the [issue #123 record](../verification/issue-123/README.md)
      (M2.4) classifies two outdated test assumptions and one race in the
      legacy driver itself; no product regression, so no `fix:` PR or
      `test.fail()` was needed. The assumptions were dropped with cited
      contracts in the M2.8 (PR #135), M2.10B (PR #138) and M2.12A (PR #145)
      crosswalks, accepted by the owner.
- [x] Every manifest driver is either retired with a crosswalk or
      explicitly deferred by the owner with a reason. Every dropped
      assertion has a written justification.
      Evidence: all 31 manifest drivers retired with accepted crosswalks
      ([dispositions](#driver-dispositions)). The closeout audit confirmed
      that each crosswalk has an acceptance status and removal records; it
      relied on each milestone's accepted review for the individual
      justifications rather than re-evaluating every assertion. Approved
      deviations: the audio drivers were deleted in M2.17, not in their
      migration PRs (sequencing confirmed at M2.15B); `mid-score-clefs` was
      retired after its fixes (owner authorization, 2026-12-01); M2.14B
      dropped the legacy Firefox stale-scroll workaround.
- [x] Specs from single-browser drivers have results in both browsers, and
      any limits are recorded.
      Evidence: the Chromium-only `continuous-lyrics`, `lyric-move`,
      `vowel-alignment` and `clefs` drivers and the Firefox-only
      `lyric-spacing-selection-cue` driver now run in both browsers (their
      M2.9, M2.10A and M2.11A records). Recorded limits: no genuine Firefox
      IME composition, and pinch zoom and native touch in Chromium only (the
      six Firefox skips; see the
      [testing guide](../testing.md#playwright-end-to-end-tests)).
- [x] The cross-build checks are analysed and covered, or their retirement
      is an explicit owner decision.
      Evidence: the owner's M2.13 decision (2026-12-01) to drop automated
      historical-build testing, in the
      [b-accidentals record](../verification/b-accidentals/README.md#cross-build-compatibility-decision-m213);
      the current-build half is BA9.
- [x] Each diagnostic script is classified, and kept tools are relocated
      with usage notes.
      Evidence: the [M2.16 audit](playwright-m2-diagnostic-audit.md),
      accepted at `63cdffd`: 1 relocated to `scripts/verification/` with a
      README, 22 deleted with recovery notes, 5 retained as reference
      provenance (the owner's amended third category).
- [x] The runner is removed only after its precondition holds. No custom
      CDP/BiDi transport infrastructure (hand-written WebSocket clients,
      protocol message plumbing or input synthesis) remains in routine
      coverage. A justified, documented use of Playwright's own protocol
      access, such as a `CDPSession` for IME testing, is acceptable. The
      historical records under `docs/verification/` are intact.
      Evidence: the runner was removed in M2.17 after its last two drivers'
      crosswalks were accepted. No tracked non-Markdown file contains a
      hand-written protocol transport (closeout scan). `CDPSession` is used
      only for Chromium IME composition, page-scale pinch zoom and native
      touch, as documented in the testing guide. No committed evidence file
      was deleted in M2; deleted scripts have recovery notes. Approved
      deviation: the runner README stays in place as an archival record
      (M2.17 decision 1).
- [x] Every PR records actual results of `format:check`, `lint`, `test`,
      `build`, `git diff --check` and `test:e2e`, plus
      `test:verify-runner` and the relevant legacy drivers while the runner
      exists.
      Accepted by owner decision with documented historical exceptions; see
      [criterion 9](#criterion-9-verification-records).
- [x] Production code changes only in separately planned `fix:` PRs.
      Evidence: production code under `src/` changed only in the `fix:` PRs
      #142, #143, #147, #157 and #159, each tied to an issue (#140, #139,
      #146, #156); migration PRs touched `src/` only for Vitest tests. By
      owner decision, the issue and PR diagnoses are sufficient planning; a
      committed plan document was not required.

## Final outcome (M2 closeout)

The owner accepted the closeout audit on 2026-12-09 at `master` `434a0e0`
(PR #160's merge; post-merge CI run 48249386600 and Pages deployment
48249386593 passed). The ten criteria above are ticked on that audit, with
their evidence and deviations recorded beside each. **Overall M2 acceptance
takes effect when the owner approves and merges the documentation-only
closeout PR.** Playwright Test is now the only browser-test runner: real
Chromium and Firefox through `npm run test:e2e`, with a non-required hosted
`@smoke` selection. Vitest keeps the pure tests.

### Driver dispositions

All 31 drivers in the plan-time manifest (`0ae32be`) were retired to
Playwright with owner-accepted crosswalks; none was deferred. The
[verification index](../verification/README.md#drivers-retired-to-playwright)
links each crosswalk.

| Milestone | PR         | Drivers retired                                                                        |
| --------- | ---------- | -------------------------------------------------------------------------------------- |
| M2.1      | #126       | `divisions`                                                                            |
| M2.2      | #128       | `local-persistence`                                                                    |
| M2.5      | #132       | `bundled-example`, `editor-toolbar`, `score-focus-reparenting`, `css-zoom-toolbars`    |
| M2.6      | #133       | `contiguous-selection`, `musical-passage-clipboard`                                    |
| M2.7      | #134       | `repeated-note-neumes`, `pes-subpunctis`, `compound-directional-neumes`                |
| M2.8      | #135       | `extended-scandicus-climacus`, `liquescent-notation`                                   |
| M2.9      | #136       | `continuous-lyrics`, `lyric-move`                                                      |
| M2.10A    | #137       | `vowel-alignment`, `lyric-spacing`, `lyric-spacing-selection-cue`                      |
| M2.10B    | #138       | `word-composition`                                                                     |
| M2.11A    | #141       | `clefs`                                                                                |
| M2.11B    | #144       | `mid-score-clefs`                                                                      |
| M2.12A    | #145       | `note-modifiers`, `note-shapes`                                                        |
| M2.12B    | #148       | `vertical-episemata`, `vertical-episemata-context`                                     |
| M2.13     | #149       | `b-accidentals`, `b-accidentals-acceptance`                                            |
| M2.14A    | #150       | `neume-ledger-lines`                                                                   |
| M2.14B    | #151       | `dynamic-vertical-layout`                                                              |
| M2.15A/B  | #152, #153 | `audio-playback`, `audio-follow-along` (crosswalks; scripts deleted in M2.17, PR #160) |

Diagnostic scripts (M2.16, PR #154): 1 relocated to
[`scripts/verification/`](../../scripts/verification/README.md), 22 deleted
as superseded and 5 retained in place as
[reference provenance](../verification/README.md#reference-provenance-generators).
M2.17 (PR #160) removed the runner, its manifest and `smoke` preset and the
two npm scripts, moved the launcher and dev fixture into `tests/e2e/`, and
kept the runner README as an archival record.

### Criterion 9: verification records

Criterion 9 is accepted by owner decision with documented historical
exceptions. Its wording above is unchanged. The exceptions are recorded, not
repaired: no old revision was rerun to produce retrospective evidence, and
none of the missing commands is claimed to have run or passed.

**Historical verification-record gaps** (explicitly accepted):

- PR #145 records no `npm test` result.
- PR #129 records no `test:verify-runner` result.
- PRs #142 and #143 record no `git diff --check` result.
- PRs #142, #143, #147, #157, #158 and #159, merged while the runner
  existed, record no `test:verify-runner` result.
- PR #159 (an audio fix) records no run of the then-existing legacy audio
  drivers.

**Accepted scoped verification:**

- The documentation-only planning PRs #125 and #155 recorded formatting
  checks only; hosted CI skips Markdown-only changes.
- The separately scoped fix PRs #142, #143, #147 and #157 ran focused specs
  and the standard checks they record, and disclosed that the full
  Playwright suite was not run. Legacy drivers ran only in #143.
- The test-only stabilization PR #158 ran the verification it was
  authorized to run; the full suite and repeat matrix were omitted as
  instructed.

**Previously accepted evidence reuse and deviations:**

- PR #144's closeout reused its earlier full-suite run (per owner).
- M2.17 reused the combined-stabilization repeat matrix as its V1 baseline.
- M2.17 amended its V3 shutdown criterion
  ([record](playwright-m2-17-runner-retirement.md#v3-shutdown-amendment-owner-decision-2026-12-09)).
- PRs #126 and #138 merged with scoped issue #127 exceptions.
- The other owner-approved deviations recorded with each milestone.

Later complete Playwright suites (M2.17's tested revision: 1218 tests, 1212
passed, 6 Firefox skips by design), the final 480/480 audio repeat matrix,
the local gates and the passing post-merge CI give confidence in the
integrated system. They do not retroactively establish the missing
historical results.

### Issue dispositions

Approved by the owner at the closeout (2026-12-09):

- [#123](https://github.com/OceanOSdev/gregorian-chant-editor/issues/123):
  closed as completed. Its three legacy failures were two outdated test
  assumptions and one race in the legacy driver itself, not product
  regressions; its own closure condition (all three drivers retired, in
  M2.8, M2.10B and M2.12A) is met.
- [#127](https://github.com/OceanOSdev/gregorian-chant-editor/issues/127):
  open, rescoped as independent future work. The Firefox fast double-click
  intermittent is unresolved; it does not block M2 and stays out of
  `@smoke`.
- [#139](https://github.com/OceanOSdev/gregorian-chant-editor/issues/139):
  closed. Finding 1 was completed by PR #143 and its regression coverage;
  finding 2 is superseded by the retirement of the legacy driver that
  showed it.
- [#156](https://github.com/OceanOSdev/gregorian-chant-editor/issues/156):
  closed (2026-12-09), after the combined stabilization was accepted.
- [#96](https://github.com/OceanOSdev/gregorian-chant-editor/issues/96):
  open and unchanged; outside M2.

### No ADR

No architecture decision record was added. The ADRs record product
architecture; Playwright as the single browser-test runner is test tooling,
owned by the [testing guide](../testing.md#playwright-end-to-end-tests) and
this plan.

### Optional future decisions (outside M2)

None of these is authorized or a prerequisite for M2: making hosted E2E smoke
required, running the full Playwright suite in hosted CI, WebKit,
visual-snapshot baselines and page objects. Each would need its own owner
decision.

## Exclusions

WebKit, visual-snapshot baselines, making CI required, running the full
Playwright suite in hosted CI (M3), page-object layers, and product behaviour
changes inside migration PRs.

## Open questions and stop conditions

Stop and report options when:

- a legacy assertion's contract is undocumented or contradicts the owning
  guide;
- a behaviour cannot be exercised in Playwright without production changes;
- a Firefox enrolment failure cannot be classified;
- equivalence would require dropping meaningful protection.

Open questions for later milestones: the IME approach (M2.2) and when to
make the smoke job required
(after M2.3 has a run history).

Resolution at the closeout: the IME approach was decided in M2.2 (Chromium
input-method composition through `CDPSession`; a synthetic `isComposing`
guard check in both browsers, labelled as such; no genuine Firefox
composition, which Playwright does not expose; see the
[local persistence record](../verification/local-persistence/README.md#ime-approach)).
Making the smoke job required remains an optional future owner decision,
outside M2.

## Delivery

For each milestone: branch from `master`, implement, verify per the
[testing guide](../testing.md), and open a PR against `master`. Report:

- the changes and the crosswalk;
- the exact commands and their results;
- dropped assertions with their justifications;
- deviations from this plan, and the remaining items.

Do not merge.
