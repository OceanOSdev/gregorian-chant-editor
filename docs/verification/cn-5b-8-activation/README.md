# CN-5B-8 verification record: production activation

Milestone CN-5B-8 of the
[CN-5B plan](../../plans/cn-5b-open-ended-note-groups.md#cn-5b-8-activation-and-transcription-acceptance),
authorized at gate G-E (decision G-E-8; the
[G-E review package](../cn-5b-g-e-review/README.md), sections 6 and 7,
holds decisions G-E-1 to G-E-8). Branch `feat/cn-5b-8-activation`, from
`master` at `4856f73`.

Status: **accepted** (owner, 2026-12-24, PR #210 at `3bf3710`). The
implementation was revised after the independent review of `0460dcc`
(section 2, "Review findings"). The owner's manual testing passed, and the
owner accepted the visual transcription results, which answers question 4
(section 7).

## 1. What changed

- **The switch is gone.** `openGroupsActive` (`src/editor/domain/open-groups.ts`),
  its test substitution (`inSwitchState`, `open-groups-test-support.ts`),
  the second optimized build, the `chromium-open-groups` and
  `firefox-open-groups` Playwright projects and their servers (4181, 5181),
  and the fixture's switch probe are deleted. `validateGroup` admits any
  valid group unconditionally: empty is `unsupported-contour`, over 255
  notes `technical-limit`, an unnamed contour with authored notation it
  cannot carry `authored-notation`.
- **Native v11 is the only writer.** `serialize` writes 11;
  `encodeDocument` reads the v11 wire back and decodes it before returning
  it (the round-trip validation kept by G-E-3) and keeps the 1 MiB limit.
  The O5 v10-size check, the v10 projection (`storedEntry`, `legacyText`,
  `classifiedPosition`) and the v10 writer path are deleted (G-E-3). The
  v1 to v10 readers are unchanged. Files saved by this build do not load in
  earlier builds.
- **Note entry** no longer has the five-note and contour-extension refusals.
- **Hosted CI** (G-E-6) runs `tests/e2e/open-groups/` by path in both
  browsers (step "Verify open-groups selection" requires at least 210 tests
  per project and no other spec), keeping smoke, audio, artifacts and the
  cleanup check.
- **Owning guides** updated: domain model, persistence, commands and history,
  layout and rendering, editor interactions, playback, testing, glossary,
  roadmap; ADR 0016's version history, ADR 0031's status and the ADR index;
  the plan's status line.

## 2. Changed tests

### Unit inventory: 3,694 to 3,631

Counted with `npx vitest list` at `master` and at the first review head
`0460dcc` (3,620), compared by file and test name: 250 names removed and
176 added, most of them the same test renamed when its state qualifier
went. That net −74 is in ten files. The review's findings then add 11
tests in three files (last row), giving 3,631:

| Disposition                                                                                               |   Tests | Where                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------- | ------: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Retired temporary tests** (their sole responsibility was the switch or the disabled state)              |     −27 | `domain/open-groups.test.ts`, the switch and its test loader, deleted (−8); `state/disabled-ingress.test.ts`, every ingress path refusing unnamed groups with the switch off, deleted (−12); `continuous-note-entry.test.ts`, the disabled block's five-note and figure-message refusals (−2); `native-v11.test.ts`, the two "disabled:" browser-surface cases, the both-states reader comparison and the O5 acceptance through the v10 writer (−4); `unnamed-group-surfaces.test.ts`, "plays named documents identically in both states" (−1) |
| **Consolidated dual-state cases** (one test run in both states, now run once with unchanged expectations) |     −33 | `structural-insertion.test.ts`, 18 insertion, 3 preview and 1 availability pair (−22); `structural-edit-availability.test.ts`, 4 availability and 6 session-action pairs (−10); `open-structural-edits.test.ts`, the disabled run of the generated structural-edit property test (−1)                                                                                                                                                                                                                                                          |
| **Disabled outcomes removed from parameterized rows** (the row's refusal cannot occur)                    |     −14 | `group-cardinality.test.ts`, the four kinds' stored six-note rows of five assertions (−20), whose figure-level checks move to one new case for empty and six-note figures (+8) (−12); `intent-constructors.test.ts`, the "six notes" rows of `insertNeume` and `updateNeumeLiquescence` (−2)                                                                                                                                                                                                                                                   |
| **Added after the review** (findings 2 and 3; section 2, "Review findings")                               |     +11 | `native-v11.test.ts`, the committed v1 to v10 files read as the preactivation reader did (+1); `structural-neume-contracts.test.ts`, the insert inverse in 4 chunks and an inventory test, for one test (+4), and the class persistence in one test per operation and an inventory test, for one test (+3); `structural-neume-accidentals.test.ts`, the T3 insert in 3 chunks and an outcomes test, for one test (+3)                                                                                                                          |
| **Total**                                                                                                 | **−63** |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

Every other change keeps its count: a test renamed from "with open groups
active/inactive", "(active)", "in both states" or "with the switch off", a
mixed test split within itself (its disabled expectations removed, its
enabled and named-figure expectations kept), or an expectation restated.
Coverage retained: every enabled-state case of the dual-state suites; the
named-figure outcomes; identity, marks, accidentals and effective pitches;
malformed, empty and sparse-array rejection; named-figure cardinality
(`hasGroupCardinality`, `insertFigure`); unsafe-pitch precedence; history,
selection and focus; and the exhaustive enumerations, whose counts are
unchanged (for example 2,919 legacy cases per version and 34 robustness
deletions). Each test is a ledger row. After the review, no enumeration
case was removed: the partitions run the same cases in smaller tests, and
every trimmed check is restored (section 2, "Review findings").

### Dispositions

Every changed test, helper and pin is one row of the
[ledger](ledger.md) (207 rows): unit suites in commit `c0ac74c`, browser
specs in `d63708f`. Nothing was regenerated: each digest and table that
still holds is unchanged and passes; each restated expectation is written
by hand with its reason.

The categories are explained at the top of the ledger. The rows the owner
should read individually (also marked in the ledger):

- **Disabled-domain outcomes beyond the G-E dry run.** The dry run
  ([G-E package](../cn-5b-g-e-review/README.md), `activation-dry-run-e2e.tsv`)
  listed 5 disabled-domain browser tests. Three more surfaced once their
  earlier writer-dependent assertions were restated, because the dry run
  stopped each at that earlier failure: deletions leaving equal adjacent
  pitches in `compound-directional-neumes.spec.ts` (Torculus resupinus
  2 4 2 3 → 2 2 3), `pes-subpunctis.spec.ts` (6 7 6 4 3 → 6 6 4 3) and
  `extended-scandicus-climacus.spec.ts` (4 5 4 3 2 → 4 4 3 2). Each was a
  refusal ('two equal adjacent pitches'); each is now the relaxed deletion:
  one unnamed group of the survivors, one Undo restoring the figure. This
  is the same outcome the unit suites restate (`compound-directional.test.ts`
  and the deletion digest's direct checks), not a new expectation.
- **The deletion digest is projected, not regenerated.** In
  `deletion-normalization.test.ts`, the 5,616 deletions whose result is now
  an unnamed group are checked directly (`unnamedDeletionFailures`: the
  group keeps its ID and only the keys `id` and `notes`, is a valid unnamed
  group, and holds the surviving notes themselves, marks included, in
  order) and then written into the digest as
  the refusal they were, so the transition table and the per-source
  digests are unchanged. The deletion-outcome comparison of section 5 is
  identical for the same reason: it shows that every other outcome is
  unchanged. The unnamed results rest on the direct checks and, since the
  review, on their exact inventory recorded from the preactivation
  implementation (finding 1).
- **Budget trims, reverted after the review** (finding 3). At `0460dcc`,
  four tests skipped checks on unnamed results to stay near 1 s locally:
  the contracts insert inverse, the T3 insert persistence check, the
  per-class persistence check, and the insert and merge T1 classification.
  The record claimed the command sweep covered them. Every check is
  restored, with the workloads partitioned instead.
- **Two added encoder-matrix rows** keep a kind-less neume fault (a virga
  in a Torculus, authored notation) beside a later fault, because the
  former unsupported-contour row is now valid.
- **The browser readers.** Specs observe the saved file through
  `tests/e2e/helpers/saved-figures.ts`: a v11 record is checked kind-less,
  then compared under the kind its contour forms, from an oracle written
  for the specs (it agrees with `classifyContour` on all 1,092 contours of
  one to six notes over three pitches, checked once by a throwaway unit
  test). `current` in `preview-document.ts`, "the current native
  version", is now v11 and kind-less.

### Review findings (independent review of `0460dcc`)

Every expected value added here comes from the preactivation
implementation, master `4856f73`, run in a separate worktree. For the
enabled domain the activation switch module was set on there; for the
legacy readers it was left off, which was the reader then in production.
None comes from the activated code. Each finding was also checked by
mutation:

- **Finding 1, the deletion digest projection.** Both deletion sweeps now
  pin the exact inventory of deletions admitted as unnamed groups. That
  is 5,616 deletions: Torculus resupinus 1,900, Porrectus flexus 1,388,
  Pes subpunctis 2,188, Scandicus flexus 70 and Climacus resupinus 70.
  The pin is the SHA-256 of their keys (`index|neumeText|noteId`). Before,
  the tests asserted only `unnamed > 0`.
  - The inventory was recorded by master's own digest loop with the switch
    on, and the activated code reaches it exactly.
  - The mutation: refusing every deletion whose result is a three-note
    unnamed group removes 3,498 of them, which the projection would write
    as unchanged refusals. The
    new pin fails in both sweeps (2,118 against 5,616). The test at
    `0460dcc` let both sweeps and every historical digest pass; only two
    named cases happened to catch it.
  - The historical digest is not regenerated.
- **Finding 2, the legacy readers.** Each version's sweep of 2,919 cases
  is compared with master's production reader. The pinned values are the
  accepted and rejected counts, the distinct refusals and the SHA-256 of
  every case's outcome line. An outcome line is the decoded document's
  canonical JSON, or the error's class and message.
  - The 26 committed v1 to v10 files (bundled examples and fixtures) are
    read and compared the same way. This test replaces the both-states
    comparison retired at `0460dcc`.
  - Accepted per version: v1 to v5 21 each, v6 27, v7 and v8 29 each, v9
    and v10 49 each.
  - The activated readers' 29,190 outcome lines are byte-identical to
    master's.
  - The mutation: a v7 reader that refuses Pes subpunctis fails the v7
    sweep; the test at `0460dcc` passed with it.
  - No legacy reader changed.
- **Finding 3, the budget trims.** The command sweep's input space is not
  the same as these inventories, so no equivalence is claimed. Each
  trimmed check is restored, and each workload is partitioned into
  smaller tests where needed. No timeout changed and no case was removed.

  | Test                                         | Restored check                                | Partition, local time per test                                                           | Expected values from master with the switch on                                                                                                          |
  | -------------------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | contracts `deleteNote(insertNoteInNeume(d))` | the inverse for the 69,504 unnamed results    | 4 chunks of sources (309–539 ms) and an inventory test                                   | 9,513 named and 84 former X1 cases (unchanged); 69,504 unnamed results with their key digest, each of which restored d there                            |
  | contracts class persistence                  | persisting the unnamed results' classes       | one test per operation (insert 683 ms, split 115 ms, merge 217 ms) and an inventory test | 961 + 1,283 + 410 = 2,654 classes, 631 unnamed, with both key digests; the 2,023 named classes are the count pinned before                              |
  | T3 accidentals insert                        | persistence for every accepted unnamed result | 3 chunks of inputs (264–487 ms) and an outcomes test                                     | the 4,752 former contour refusals: 4,272 accepted (label digest) and 480 refused for an ownership transfer. The single key at `0460dcc` hid that split. |
  | insert T1, merge T1                          | an unnamed result has no figure               | none needed: 1,035 ms and 723 ms                                                         | (the cases' expected outcomes are the independent oracle's)                                                                                             |

  Two tallies had the same masking, an unnamed-contour case counted under
  one key whatever its outcome. They are now tallied by outcome, with
  values from master with the switch on:
  - The T3 merge: 138 accepted, 24 accepted with an owner moved, 96
    ownership conflicts, 24 pitch refusals and 12 placement refusals.
    Every case was already compared individually.
  - The bundled-example merges: 64 accepted, 5 placement refusals and 13
    authored-notation refusals. Here an unexpected refusal would not have
    failed.

  The mutation: deletion refusing any note of an unnamed group fails all
  four new insert-inverse chunks; the test at `0460dcc` passed.

## 3. Retired pins (G-E-4)

Retired with the v10 writer, each reproduced exactly by the test-only
`v10Text` projection before removal. The v10 reading pins stay.

Bundled-example v10 byte pins (`encodedPins`, replaced by a v11 round trip
of each example):

| Example                                      | Retired v10 SHA-256                                                |
| -------------------------------------------- | ------------------------------------------------------------------ |
| `Canticle-of-Simeon.chant.json`              | `a98e77e6a92a8155e80b0d040c843d8b381e567d9a186d6e6730642289020b1d` |
| `Dies-Irae.chant.json`                       | `c33c515b7aacc79e466d447e4a562efd581a43a91671cae4618b1c22d27776fb` |
| `In-manus-tuas.chant.json`                   | `7b47b47e6460482b95b70cdefaaa937b624c428f44fec38419469a8a2fc40703` |
| `Kyrie-XI.chant.json`                        | `500dfd604588047ed863a1af26172fff10f5f08b4369633defdc5d7ad9e39dbe` |
| `Requiem-Aeternam-Graduale.chant.json`       | `fb2141ff9c70faaeccba8ae0711f247ba6dc503bf571f06955340c0e41c4334c` |
| `Salve-Regina-Dominican.chant.json`          | `bc1c7d27e7b235ddec3cb9333d0e1a6f8c37caeb622f136542bc5d6c47bfed9b` |
| `Te-lucis-ante-terminum.chant.json`          | `59f50e36887484db1cd471c1404acd3ad5827bde2c7406cd81af645c15fbc505` |
| `blessing-at-the-end-of-Compline.chant.json` | `d1df07d30afe4d907d4484ec0f9fef266066bcf174024944c20accd3a54c07f9` |
| `de-profundis-antiphon.chant.json`           | `81e54c000e055a22a0bba00a1ef8ce6e412a5de0e2828e17dac5c41020178bd5` |
| `pater-noster.chant.json`                    | `25d8a49998b85c272732aac8aac340b15e8089732e3dac6a855d07d10980581d` |
| `salva-nos.chant.json`                       | `582861acc346d8c021acb42008df91f5e574e1c287e3bea04ef22d2fb3a4634a` |

Version-fixture v10 fields (the fifth field of each `versionPins` row):

| Version | Fixture                                                           | Retired v10 SHA-256                                                |
| ------: | ----------------------------------------------------------------- | ------------------------------------------------------------------ |
|       1 | `note-modifiers/baseline-v1`                                      | `d4e919e9d91f313fa6b4a1ed30b1ed3d029aee1ee5dffeaea704aced9bf4d4cc` |
|       2 | `note-modifiers/conventional/editor-cases`                        | `902dbf69989dd517b41dc9bc0fe789b6e431b67914aba1a527aa4c75cc9b0963` |
|       3 | `note-shapes/editor-cases-v3`                                     | `91e407810d367bbd2ace5fe23df45f2a61aa805c680585fcba03efafc1807b5d` |
|       4 | `vertical-episemata/cases-v4`                                     | `c844010799a4ec8bfba7aff8927d72c255244ef982c9fb0da53c917d489ff009` |
|       5 | `b-accidentals/laetatus-torculus`                                 | `0171a0b161e6b0e4af3f94cb26ef95c3807b970533dd91412b7df178761b7cfe` |
|       6 | laetatus-torculus with a Bistropha and a Tristropha               | `7c8c00d48c7894847aca42b63029444c628e04e1f13135ae2d68e6d06781db38` |
|       7 | … with a Pes subpunctis                                           | `44599988e72d44e6783a08f4673f10ed42650f56ece21456dfa7160d4b23c04f` |
|       8 | … with a four-note Scandicus and a five-note Climacus             | `19179a243dee6834858019e496bb77b0dd75cdc24814645c9ff36a70ecce04e8` |
|       9 | `liquescent-notation/fixtures/salve-regina-dominican-wip`         | `d3ae04989971b73968d652c5f8f75f7acc8a7b5351211a1c7c61678f0c88fcde` |
|      10 | `liquescent-notation/fixtures/salve-regina-liquescent-acceptance` | `2159df8677b2c2d97b7ac3291abbebe28e2859208453c4a9523b22823d8ad68c` |

The bounded wire-inventory hash,
`3d2c2c4dcf1081ba4c4c6ff835ec96e31bc735f468affec2eac280ee251b32f5`, is
retired; the inventory's counts are kept, with a v11 round trip of every
text.

**The encoder matrix, restated for v11 (G-E-4), row by row.** Rows not
listed are unchanged. Most changes are the kind-less record's field list;
two rows now encode (the six-note Scandicus and the unsupported contour
stored as a Torculus are valid unnamed groups); two rows report the next fault because their former first fault
(an unsupported contour) is now valid, and the two added rows keep a
kind-less neume fault in that position. One message changes for a reason
of its own and is listed for review: a liquescent Torculus, which v10
refused with "Only a Podatus or Clivis may be liquescent.", is refused by
the kind-less v11 validation with the contour message, since a v11 record
names no figure to blame.

| Row                                            | v10 outcome → v11 outcome                                                                                                                                                                                               |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 'unknown neume field'                          | Error: Expected fields: id, kind, notes. → Error: Expected fields: id, notes.                                                                                                                                           |
| 'own kind undefined'                           | Error: Expected fields: id, kind, notes. → Error: Expected fields: id, notes.                                                                                                                                           |
| 'unknown kind'                                 | Error: Expected fields: id, kind, notes. → Error: Expected fields: id, notes.                                                                                                                                           |
| 'mismatch: podatus stored as clivis'           | Error: Expected fields: id, kind, notes. → Error: Expected fields: id, notes.                                                                                                                                           |
| 'mismatch: unison stored as podatus'           | Error: Expected fields: id, kind, notes. → Error: Expected fields: id, notes.                                                                                                                                           |
| 'mismatch: torculus notes stored as porrectus' | Error: Expected fields: id, kind, notes. → Error: Expected fields: id, notes.                                                                                                                                           |
| 'mismatch: three notes stored as podatus'      | Error: Expected fields: id, kind, notes. → Error: Expected fields: id, notes.                                                                                                                                           |
| 'six-note scandicus'                           | Error: Invalid neume contour, note form or rhythmic pattern. → ok                                                                                                                                                       |
| 'empty punctum'                                | Error: Invalid neume contour, note form or rhythmic pattern. → Error: A note group requires at least one note.                                                                                                          |
| 'unsupported contour stored as torculus'       | Error: Invalid neume contour, note form or rhythmic pattern. → ok                                                                                                                                                       |
| 'liquescence on a torculus'                    | Error: Only a Podatus or Clivis may be liquescent. → Error: Invalid neume contour, note form or rhythmic pattern.                                                                                                       |
| 'own liquescence undefined'                    | Error: Unknown liquescent appearance for this neume. → Error: Unknown liquescent appearance.                                                                                                                            |
| 'mismatch and syllable error'                  | Error: Expected fields: id, kind, notes. → Error: Expected fields: id, notes.                                                                                                                                           |
| 'mismatch and duplicate IDs'                   | Error: Expected fields: id, kind, notes. → Error: Expected fields: id, notes.                                                                                                                                           |
| 'unsupported contour and syllable error'       | Error: Invalid neume contour, note form or rhythmic pattern. → Error: Invalid lyric boundary.                                                                                                                           |
| 'unsupported contour and duplicate IDs'        | Error: Invalid neume contour, note form or rhythmic pattern. → Error: Duplicate IDs or invalid division/clef slot anchors.                                                                                              |
| 'authored notation and syllable error'         | added: Error: Invalid neume contour, note form or rhythmic pattern. It keeps a kind-less neume fault (virga in a Torculus, authored notation) beside the later fault, because the unsupported-contour row is now valid. |
| 'authored notation and duplicate IDs'          | added: Error: Invalid neume contour, note form or rhythmic pattern. It keeps a kind-less neume fault (virga in a Torculus, authored notation) beside the later fault, because the unsupported-contour row is now valid. |

## 4. Browser inventory

Counted with `npx playwright test --list` at `master` and at this branch.

| Per browser                                |                                     `master` | This branch | Difference                                                                                        |
| ------------------------------------------ | -------------------------------------------: | ----------: | ------------------------------------------------------------------------------------------------- |
| All tests                                  | 856 (646 ordinary + 210 open-groups project) |         861 | −2 isolation probes, −3 activation probes, +4 activation tests, +4 `activated-editing`, +2 splits |
| `tests/e2e/open-groups/` (hosted, by path) |                                          210 |         215 | −3 activation probes, +4 activation tests, +4 `activated-editing`                                 |
| `@smoke`                                   |                                           12 |          14 | −2 isolation probes, +4 activation tests                                                          |

The switch-only probes removed, each asserting the disabled state or the
switch itself:

- `open-groups-isolation.spec.ts`: "production preview › still refuses an
  unsupported contour" and "ordinary dev server › loads the disabled
  domain and mounts no unnamed group" (both `@smoke`).
- `open-groups/activation.spec.ts`: "dev fixture › loads the enabled
  domain", "optimized build › loads the enabled domain" and "optimized
  build, application page › no longer refuses the contour as unsupported".

They are replaced by `open-groups/activation.spec.ts`, which on the dev
fixture and the production preview mounts and draws a seven-note unnamed
group, and on both application pages enters a contour no figure has with
Note entry (all four `@smoke`). The two splits are in
`incremental-note-entry.spec.ts` and `native-v11-reader.spec.ts` (ledger).

The new specs the plan requires are in
`tests/e2e/open-groups/activated-editing.spec.ts`: continuous entry past
five notes (twelve notes, one Undo and Redo per note, reload), split and
merge of an unnamed group with S and J (IDs per ADR 0029, each undone and
redone), the relaxed deletion (undone and redone), and history depth (an
80-note session undone to the empty score and redone to its end).

## 5. Gate reruns on the activated build

`master` (`4856f73`) against this branch; the application source is that
of `c0ac74c` at every later commit of the branch.

| Gate                                                                                                                                         | Tool                                         | Result                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Geometry baseline                                                                                                                            | `geometry-baseline.mjs master HEAD`          | identical: 0 changed of 295,090                                                                                                                              |
| Layout equivalence                                                                                                                           | `layout-baseline.mjs master HEAD`            | identical: 58 cases, 0 different                                                                                                                             |
| Deletion outcomes                                                                                                                            | `deletion-outcome-diff.mjs master HEAD`      | 143,909 lines identical (see section 2 on the projection)                                                                                                    |
| Junction inventory                                                                                                                           | `junction-sheets` sheet                      | passes; committed sheets unchanged                                                                                                                           |
| Rhythmic-sign totality                                                                                                                       | `sign-placement` sheet (15 tests)            | passes; committed sheets unchanged                                                                                                                           |
| Resolution totality, hit targets, legacy acceptance and rejection, v11 round trip and strictness, persistence surfaces, the 255/256 boundary | `npm test`, `npm run test:e2e`               | pass (section 9)                                                                                                                                             |
| Long-group usability, 46/128/255 notes at 1440, 390 and 320 px                                                                               | `long-group-usability/play-through.mjs HEAD` | 18 of 18 runs: every note sounded and was in view while it sounded, no page errors ([log](usability/play-through.log), [screenshots](usability/screenshots)) |

**No reference to the switch, the substitution or the v10 writer.** In
`src/` outside tests, no `openGroupsActive`, `inSwitchState`,
`open-groups-test-support`, `storedEntry` or `legacyText` remains (the two
remaining matches of the search are a playback comment on test fakes and
the comment of the test-only `v10Text`). The production bundle (`npm run
build`, `dist/assets`) contains none of those names, no v10 reference, and
neither "when saved as version 10" nor "cannot extend this figure". It
keeps "Together, these groups would not form a supported neume.", the
merge reason for `unsupported-contour`, which an exhaustive switch still
names; the domain now returns that reason only for an empty group, which
no merge produces.

## 6. Hosted CI

The first hosted run, [run 51516531545](https://github.com/OceanOSdev/gregorian-chant-editor/actions/runs/51516531545),
was on `0460dcc` for the pull request. All five jobs passed:

| Job       | Duration                                                                                                                                                                           |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lint      | 14 s                                                                                                                                                                               |
| Build     | 21 s                                                                                                                                                                               |
| Format    | 35 s                                                                                                                                                                               |
| Test      | 1 min 23 s (the Vitest step 1 min 10 s)                                                                                                                                            |
| E2E smoke | 10 min 0 s. The smoke step ran 28 tests (14 per browser) in 32 s; the step for the open-groups tests, now selected by path (G-E-6), ran 430 tests (215 per browser) in 8 min 45 s. |

All five jobs also passed on the revised head `ef28a42`
([run 51532676387](https://github.com/OceanOSdev/gregorian-chant-editor/actions/runs/51532676387):
28 smoke tests and 430 open-groups tests) and on `3bf3710`
([run 51626702436](https://github.com/OceanOSdev/gregorian-chant-editor/actions/runs/51626702436)),
both confirmed by the owner's review. The final head's run is reported in
the pull request.

## 7. Practical transcription acceptance (plan section 4)

Two halves, both in `scripts/verification/transcription-acceptance/`
(see the [scripts README](../../../scripts/verification/README.md)):

- **Structural** (`acceptance.sheets.ts`), questions 1 to 3 for each
  corpus example, from production resolution:
  [structural.generated.md](transcription/structural.generated.md).
- **Browser** (`enter.mjs`), in the optimized build of `2da4945` served by
  `vite preview`, Chromium 159.0.8154.6: every exercise entered with the
  Note entry tool by keyboard (Up and Down for the pitch, Enter, and
  Shift+Enter at each printed cut), a screenshot, the saved file, and that
  file reloaded and compared byte for byte, with every group drawn:
  [results.json](transcription/browser/results.json),
  [screenshots](transcription/browser/screenshots),
  [saved files](transcription/browser/saved). 138 of 138 entry exercises
  pass; both decorated-figure checks pass; the 11 bundled examples are
  pixel-identical to `master`.

### Exercises

| Exercise                                        | Entered                                                                                                  | Result                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Continuous entry beyond five notes              | VA-1; a ten-note element (`cdefgfedcd`)                                                                  | one group each, drawn, saved and reloaded                                                                                                                                                                                                                                                                                                               |
| Previously unsupported short contours           | all 98 four- and five-note direction patterns that are no named figure, by steps of one from f           | 98 of 98 entered as one group (the plan asks for a sample)                                                                                                                                                                                                                                                                                              |
| Repeated pitches within directional sequences   | PN-8 (transposed), PN-11, a Torculus then a unison (`dfee`)                                              | one group each, no cut                                                                                                                                                                                                                                                                                                                                  |
| Multiple alternating directions                 | VA-6, PN-7, `dfdfdf`                                                                                     | one group each                                                                                                                                                                                                                                                                                                                                          |
| Extended ascents and descents                   | VA-1, `cdefghi`, `ihgfedc`, VA-4, PN-12                                                                  | one group each                                                                                                                                                                                                                                                                                                                                          |
| Explicit boundaries, retrospective split, merge | BD-1 entered uncut (32 notes), then split with S at its 7 printed cuts, then the first two merged with J | the split gives the printed elements; the left part keeps the group's ID and the notes keep theirs (ADR 0029); the merge restores the earlier group                                                                                                                                                                                                     |
| Long melismatic passages                        | BD-1 uncut; the PN jubilus (PN-3 to PN-5, 43 notes) uncut, then cut at its printed cuts                  | one group each, then the printed elements                                                                                                                                                                                                                                                                                                               |
| Preservation of decorated figures               | the 11 bundled examples; a quilismatic Podatus; a liquescent Podatus                                     | the bundled examples pixel-identical to `master`; extending the quilismatic Podatus ("Insert note after", then Enter) is refused: "The existing notation does not allow a note here. Try another pitch or position."; for the liquescent Podatus the button is disabled: "A note cannot be inserted into a liquescent neume."; both documents unchanged |

**The keyboard pitch range.** Note entry's keyboard reaches staff
positions −1 to 7 (`boundedPitch`, unchanged since TX-1). PN-8 and PN-9
rise to `l` (position 8), so they, and the PN-8 exercise, were entered two
steps lower (`transposed: -2` in the record). **For PN-8 and PN-9 this is
transposed contour acceptance, not exact-pitch transcription
acceptance:** the contour, and so the construction, is the one printed,
but the pitches are not. The limitation is Note entry's, independent of
CN-5B. It stays as separate follow-up work
([issue #211](https://github.com/OceanOSdev/gregorian-chant-editor/issues/211)) and is not changed here (section 10).

### The 22 corpus examples, four questions

Questions 1 to 3 are answered by the structural half
([detail](transcription/structural.generated.md)); every example was also
entered in the browser with its printed cuts and saved and reloaded.
Question 4 is the owner's: the screenshots are
`transcription/browser/screenshots/corpus-<id>.png`. **The owner accepted
the visual results for this release (2026-12-24)** after manual testing,
including the documented engraving limitations, PN-3 in particular. PN-8
and PN-9 remain transposed contour acceptance only.

| Example  | 1. Constituents match                     | 2. Withheld rules | 3. CN-6 capabilities                    | 4. Visual approval                       |
| -------- | ----------------------------------------- | ----------------- | --------------------------------------- | ---------------------------------------- |
| BD-1     | Yes                                       | None              | None                                    | Yes                                      |
| BD-1-alt | No: `tail:ji`, `pu:g`                     | None              | a square where the default is a diamond | Yes                                      |
| SL-1     | No: `cl:gf`, `q:g`, `por:hgh`, `tail:gfe` | G11a              | a quilisma inside a longer element      | Yes                                      |
| PN-1     | No: `pu:e`, `pes:fh`                      | None              | None                                    | Yes                                      |
| PN-3     | No: `pu:g`, `q:i`, `por:jij`              | None              | a quilisma inside a longer element      | Yes                                      |
| PN-4     | Yes                                       | None              | None                                    | Yes                                      |
| PN-5     | Yes                                       | None              | None                                    | Yes                                      |
| PN-6     | Yes                                       | None              | None                                    | Yes                                      |
| PN-7     | Yes                                       | None              | None                                    | Yes                                      |
| PN-8     | Yes                                       | None              | None                                    | Yes (transposed contour acceptance only) |
| PN-9     | Yes                                       | None              | None                                    | Yes (transposed contour acceptance only) |
| PN-10    | Yes                                       | None              | None                                    | Yes                                      |
| PN-11    | No: `pu:g`, `q:h`, `por:igi`              | None              | a quilisma inside a longer element      | Yes                                      |
| PN-12    | Yes                                       | None              | None                                    | Yes                                      |
| VA-1     | Yes                                       | None              | None                                    | Yes                                      |
| VA-2     | No: `pes:ef`, `tor:ghg`                   | G12               | None                                    | Yes                                      |
| VA-3     | Yes                                       | None              | None                                    | Yes                                      |
| VA-4     | Yes                                       | None              | None                                    | Yes                                      |
| VA-5     | No: `por:hfh`, `tail:ge`                  | G11a              | None                                    | Yes                                      |
| VA-6     | No: `por:hfg`                             | G13               | None                                    | Yes                                      |
| OP-1     | No: `por:hgh`, `tail:fe`                  | G11a              | None                                    | Yes                                      |
| OP-2     | No: `pu:h`, `pes:ij`, `tail:ih`           | None              | None                                    | Yes                                      |

Totals: 107 printed constituents, 83 reproduced; 12 of 22 examples exact.
The withheld rules are as the plan expected (G11a for VA-5, OP-1 and SL-1;
G12 for VA-2; G13 for VA-6), and so are the CN-6 needs (a quilisma for
PN-3, PN-11 and SL-1; a square for BD-1-alt). G11a, G12 and G13 stay
withheld: what stands in is drawn by the general constructions.

- **PN-3, a known first-release limitation** (owner decision at G-E): the
  print's Porrectus `jij` is resolved as Podatus + Clivis + Punctum; no
  special-case rule is added.
- **PN-1 and OP-2** differ without a withheld rule: PN-1's printed
  `pu:e pes:fh` is drawn as one fitted Scandicus `efh`, and OP-2's
  `pu:h pes:ij tail:ih` as a Podatus `hi` and a Climacus `jih` joined in
  adjacent columns; the detail lists the parts.
- Printed signs the references do not carry (a liquescent Podatus in PN-1,
  mora dots and vertical episemata in PN-9, PN-10 and PN-12, the flat in
  VA-5) are outside the structural comparison; the detail lists them.

## 8. Performance (G-E-7)

One planned campaign, run once, on the activated optimized build of
`2da4945` (its application source is `c0ac74c`'s), by the section 5.3
protocol: this machine (16 CPUs, Intel Core Ultra 7 255H, Linux 6.17, Node
24.12, Playwright 1.65.1 with Chromium 159.0.8154.6 and Firefox 159.0,
both cross-origin isolated), 2026-12-24 04:05 to 04:54 UTC, nothing else
running. No optimization is part of activation. Raw samples, every series kept: [layout](performance/layout-optimized/samples.json) and
[long groups](performance/long-group-optimized/samples.json); start and end
times in [campaign-times.txt](performance/campaign-times.txt). Summaries,
with the median, p95, minimum, n and the spread between repeated series
for every case:
[layout](performance/layout-optimized/summary.md) and
[long groups](performance/long-group-optimized/summary.md). The
short-group append diagnostic of CN-5B-7 is outside section 5 and was not
repeated.

**Layout of the bundled examples** against the CN-5B base `3623ba7`
(`layout-timing/measure.mjs`, 4 rounds alternating AB, BA, AB, BA, 5
warm-ups and 30 repetitions per series): all 33 comparisons (11 examples
in Node, Chromium and Firefox) are **not distinguishable**, every
difference within the spread between series of one build. Ratios range
from 0.838 to 1.141; two lie above 1.10, Chromium's
blessing-at-the-end-of-Compline (1.119, spread 1.285 ms on 0.845 ms) and
Firefox's salva-nos (1.141, spread 0.340 ms on 1.620 ms), both within their
spread, so neither a pass nor a fail. The comparison stays inconclusive,
as at G-D (the exception stands).

**Long groups** (`long-group-timing/measure.mjs`, Dies Irae with one group
after group 228; library 4 series of 30 after 5 warm-ups; application 1
discarded and 32 measured sessions per browser):

| Quantity                                  | Chromium                                         | Firefox                                         | Budget        | Result                     |
| ----------------------------------------- | ------------------------------------------------ | ----------------------------------------------- | ------------- | -------------------------- |
| Preview, ≤ 64 notes (library)             | 2.8–3.0 ms (p95 ≤ 4.9)                           | 4.0–4.7 ms (p95 ≤ 9.1)                          | 16 ms median  | met (Node 2.3–2.5 ms)      |
| Preview, 255 notes (library)              | 3.7 ms (p95 5.6)                                 | 5.4 ms (p95 7.5)                                | 50 ms median  | met (Node 3.1 ms)          |
| Append at 255 notes, to the painted frame | 72.8 ms (p95 100.1, min 54.5, n 32, spread 33.1) | 95.7 ms (p95 117.5, min 81.8, n 32, spread 7.3) | 100 ms median | met in both, by its median |

Append to the painted frame, median (p95), n = 32 per length:

| Length after the append | 8           | 32          | 46           | 64           | 128          | 255          |
| ----------------------- | ----------- | ----------- | ------------ | ------------ | ------------ | ------------ |
| Chromium                | 60.9 (80.2) | 59.1 (78.8) | 82.2 (95.2)  | 64.8 (78.4)  | 57.5 (81.9)  | 72.8 (100.1) |
| Firefox                 | 67.9 (85.4) | 73.6 (99.4) | 91.9 (123.0) | 81.7 (103.7) | 89.2 (100.1) | 95.7 (117.5) |

- **The Firefox append at 255 notes**: series medians 98.2, 95.2, 92.4 and
  93.9 ms; 22 of the 32 samples at or below 100 ms. At CN-5B-7 the same
  quantity measured 126.2 ms (series 119.7 to 138.5). No code on that path
  changed, so the difference is not attributed to a change, and it is
  close to the budget. The G-D exception and issue #205 stand; this result
  is reported beside them, not as their resolution.
- **Chromium**: series medians at 255 notes 82.2, 83.6, 57.2 and 57.3 ms
  (30 of 32 samples at or below 100 ms).
- **Pointer move to the painted preview** (no budget): Chromium 28.4–29.4
  ms median, 0–4.2% of moves over 50 ms; Firefox 27.7–28.8 ms, 0–0.8% over
  50 ms. One preview computation per move, in both browsers, at every
  length. Every move and every append took more than 16 ms.
- **Resolution** (diagnostic): Node 0.018, 0.033 and 0.064 ms at 255, 500
  and 1,000 notes, ratio 1,000 / 255 = 3.59 (linear 3.92); the browser
  timings are near their timers' resolution and do not measure scaling.

No new material regression is identified (plan section 6).

## 9. Final checks

On this machine, at the revised head after the review: the review's test
and record changes on `0460dcc`, with no source change. At `2da4945` the
same checks gave the same results apart from the unit count (3,620).

| Check                                     | Result                                                                                                                 |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                            | passes                                                                                                                 |
| `npm run format:check`                    | passes                                                                                                                 |
| `npm run build`                           | passes                                                                                                                 |
| `npm test`                                | 3,631 of 3,631                                                                                                         |
| `npm run test:e2e` (Chromium and Firefox) | 1,716 passed, 6 skipped, 0 failed, 0 flaky, of 1,722 (861 per browser; 215 per browser in `open-groups/`), 9.6 minutes |

The 6 skipped are Firefox runs of Chromium-only cases (two IME
compositions, two touch scrolls, a pinch zoom and a toolbar-positioning
case), skipped as at `master`.

## 10. Limitations

- The 255-note technical limit, the CN-6 capabilities of section 7 and
  the withheld rules G11a, G12 and G13 are unchanged.
- PN-3 is a known first-release limitation.
- Note entry's keyboard pitch range stops at staff position 7, so PN-8
  and PN-9 have transposed contour acceptance only (section 7). The fix is
  separate follow-up work, outside this pull request
  ([issue #211](https://github.com/OceanOSdev/gregorian-chant-editor/issues/211)).
- The G-D performance exceptions stand: the Firefox append at 255 notes
  (126.2 ms median against the 100 ms budget at CN-5B-7, issue #205) and
  the inconclusive bundled-example layout comparison.
