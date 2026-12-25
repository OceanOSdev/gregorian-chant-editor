# Verification tools

Occasional developer tools that are not part of `npm test`, `npm run test:e2e`
or CI. Each one is maintained: it runs against the current application, and
its limits are written down here. Committed verification evidence and
historical records live under [`docs/verification/`](../../docs/verification/README.md);
the [M2.16 audit](../../docs/plans/playwright-m2-diagnostic-audit.md) records
why only this tool was kept.

## `geometry-baseline.mjs`

Shows whether a change leaves neume engraving geometry unchanged, by
comparing hashes of each case's serialized geometry (SHA-256 of the
`JSON.stringify` output, truncated to 16 hex digits, plus 8-digit hashes per
top-level geometry part). Equal hashes mean the serialized geometry is
identical up to a negligible hash-collision risk; the tool does not compare
the serialized bytes directly. Use it
before merging a refactor or a new-kind change that should not alter the
existing engraving, and to see exactly which kinds a deliberate change
affected.

```sh
# After npm ci, from the repository root. Commit the change first.
node scripts/verification/geometry-baseline.mjs origin/master
node scripts/verification/geometry-baseline.mjs <baseline-ref> <candidate-ref>
```

- **Revisions.** Both arguments are Git refs. Only committed revisions are
  compared: the candidate defaults to `HEAD`, and the tool refuses to run
  then if the working tree has uncommitted or untracked changes. With an
  explicit candidate it runs, and says that uncommitted changes are not
  compared. A temporary commit on a scratch branch is the simplest way to
  test unfinished work.
- **Isolation.** Each revision is checked out into its own disposable,
  detached worktree under the system temporary directory, and both share this
  checkout's `node_modules`. The dump
  ([`geometry-baseline/dump.ts`](geometry-baseline/dump.ts)) runs there
  under that revision's Vitest. Nothing is written into the working tree. The
  worktrees are removed afterwards; if a run is killed, use
  `git worktree prune`.
- **Output.** A per-kind table of compared, identical and changed cases,
  cases valid only in the baseline or only in the candidate, and exceptions on
  each side. Changed cases list the geometry parts that differ (`ink`,
  `bounds`, `notes`, `ledgers`, `advanceX`, `lyricAnchorX`, …) and example
  cases with their bounds before and after (`--examples <n>`, default 3).
  Kinds with no valid baseline case are reported as **not comparable**.
  `--json <file>` writes the same data.
- **Exit codes.** `0`: every case valid in both revisions has the same
  serialized-geometry hash and outcome, and no baseline case became invalid. Cases new in the
  candidate do not fail the run. `1`: differences. `2`: usage or setup error,
  including a stale enumeration.
- **Run time.** About 18 seconds for about 295,000 cases per revision (both
  dumps run in parallel).

### What it enumerates

The enumeration lives in
[`geometry-baseline/enumeration.ts`](geometry-baseline/enumeration.ts). Each
revision's own `isValidNeume` decides which candidates are valid, and the dump
reaches geometry the way layout does: `geometryKindFor(neume)` (so Podatus
and Clivis liquescence become Epiphonus, Augmentative pes and Cephalicus),
then `buildNeumeGeometry` with the notes as modifiers.

- Every semantic kind at every tuple length it accepts, and each liquescent
  appearance.
- Adjacent intervals of −3 to +3 staff steps, from first positions −2, 0, 1,
  3 and 6 (so ledger lines are included).
- Unmarked notes, and each note form on each single note.
- Mora, horizontal episema and vertical episema on every note subset for up
  to three notes. For four and five notes, the subsets are none, all, each
  single note and the final two (crossed for the two episemata).

Before dumping, the tool type-checks the enumeration against the candidate.
If a Neume kind, liquescence, note form or note modifier was added or
removed, it stops with exit 2 rather than silently under-covering; update the
enumeration. Pass `--skip-enumeration-check` only when the candidate is older
than the enumeration.

### What it does not cover

- Larger intervals, other first positions, and the subsets of four- and
  five-note neumes that are not listed above.
- Accidentals, staffless palette icons (`buildNeumeBodyGeometry`), and other
  x or staff origins (fixed at 50 and 140).
- Everything beyond a single neume's geometry: spacing, compaction, wrapping,
  systems, lyrics, clefs, divisions, SVG rendering, screen rasterization and
  print. Vitest and Playwright own those.
- Fields an older revision does not validate. Its `isValidNeume` may accept
  a field it ignores, and the case then shows as **changed** instead of not
  comparable. Prefer a recent baseline.
- Both revisions use this checkout's dependencies, not the baseline's own
  lock file.

## `junction-sheets/`

The CN-5B-2 visual review sheets for general junctions. They are drawn with
production geometry and are not a test.

```sh
# After npm ci, from the repository root.
npx vitest run --config scripts/verification/junction-sheets/vitest.config.ts
npx tsc -p scripts/verification/junction-sheets/tsconfig.json
# Optional, with ImageMagick and the CN-5A scans:
scripts/research/cn-5a/fetch-sources.sh <scan-directory>
scripts/verification/junction-sheets/make-comparisons.sh <scan-directory>
```

The first command rewrites
[`docs/verification/compositional-neume-architecture/cn-5b-2-junction-sheets/`](../../docs/verification/compositional-neume-architecture/cn-5b-2-junction-sheets/README.md).
It writes one SVG sheet per general junction. Each sheet draws the first
group of every combination in the 1–7 note window (steps −2..+2) twice:
once plain, and once with targets and obstacle shafts. It also writes the
injected clear gap, each CN-5A corpus example drawn element by element as
the first release resolves it, and `index.generated.md`. A rerun on an
unchanged tree leaves the output unchanged.

`make-comparisons.sh` sets the research comparisons' print crops above
those production drawings. Rasterisation depends on the local ImageMagick
build, so the PNGs are not expected to be byte-identical between machines.
The tool imports the research corpus (`scripts/research/cn-5a/corpus.ts`)
read-only.

## `porrectus-refinement/`

The Porrectus refinement review and its production evidence; see
[`docs/verification/porrectus-refinement/README.md`](../../docs/verification/porrectus-refinement/README.md).
None of this is a test, and no production code imports it.

```sh
# After npm ci, from the repository root.
npx tsc -p scripts/verification/porrectus-refinement/tsconfig.json
# Specimens, metrics and parity checks (vi.mock substitutes the candidates):
npx vitest run --config scripts/verification/porrectus-refinement/vitest.config.ts
# Attribution: every pinned case under the superseded and the refined recipe;
# differences must be Porrectus path pairs of one recipe call.
npx vitest run --config scripts/verification/porrectus-refinement/attribution/vitest.config.ts
scripts/verification/porrectus-refinement/attribution/master-pins.sh 4bf6624
# Unit suite with production redirected to a candidate:
PORRECTUS_VARIANT=B-eye-3.7 npx vitest run \
  --config scripts/verification/porrectus-refinement/impact/vitest.config.ts
```

The first Vitest run rewrites the specimen sheets and metrics under
`docs/verification/porrectus-refinement/specimens/`.
None of these commands rewrites the approved record (`approved-recipes.json`).
Regenerating that record changes approved geometry, so it is a separate,
deliberate action with its own config and an explicit opt-in. The generator
refuses to write otherwise and formats its output with Prettier:

```sh
APPROVE_PORRECTUS_RECORD=1 npx vitest run \
  --config scripts/verification/porrectus-refinement/approved-record/vitest.config.ts
```

`master-pins.sh` temporarily writes `*.master-pins.ts` copies of master's four
pin suites beside the originals and removes them on exit.

## `sign-placement/`

The CN-5B-4 rhythmic-sign audit: whether every requested horizontal
episema, vertical episema and mora of an unnamed group is placed, without
collision, on its own note, and inside its system once laid out. It is
drawn with production geometry and layout and is not a test.

```sh
# After npm ci, from the repository root (about 13 minutes).
npx vitest run --config scripts/verification/sign-placement/vitest.config.ts
npx tsc -p scripts/verification/sign-placement/tsconfig.json
```

It rewrites `README.generated.md`, `extremes.generated.json` and the SVG
sheets in
[`docs/verification/cn-5b-4-rhythmic-signs/`](../../docs/verification/cn-5b-4-rhythmic-signs/README.md).
Every sweep has a fixed seed or is exhaustive, so a rerun on an unchanged
tree leaves the output unchanged. The sweeps are the preflight's, with
their generators and seeds unchanged, plus the vertical-episema,
prefix-accidental and layout checks the owner asked for. Focused
regressions live in `src/editor/layout/sign-placement-totality.test.ts`.

## `layout-baseline.mjs`

Shows whether a change leaves whole-document layout unchanged. Each
revision lays out every bundled example and every committed `.chant.json`
fixture under `docs/verification/`. It also lays out v6, v7 and v8
documents, derived from the v5 fixture exactly as the persistence pins
derive them, since no fixture files exist for those versions. Each
document is laid out unmeasured and with a deterministic lyric measurer.
The tool then compares SHA-256 hashes (16 hex digits) of the serialized
`layoutChant` result, and of the error message for a document the reader
rejects.

```sh
node scripts/verification/layout-baseline.mjs <baseline-ref> [<candidate-ref>]
```

It uses the same disposable worktrees and the same rules for committed
revisions as `geometry-baseline.mjs`. Exit codes: 0 if every case is
identical, 1 if any differs, 2 on a usage or setup error. It takes about
10 seconds. The draft-v2 `porrectus-mora` fixture is rejected by the reader
in every revision, so it is compared as an identical rejection.

## `deletion-outcome-diff.mjs`

Shows exactly how a change alters note-deletion outcomes, for an
owner-reviewed deletion pin change such as CN-5B-4 gate G-B. Each
revision runs the outcome-digest test of
`src/editor/domain/deletion-normalization.test.ts` with
`OUTCOME_LINES=all`. The tool compares all 143,909 outcome lines by case
index. Every difference is checked against ADR 0031 decision 5: an
equal-outer Torculus or Porrectus middle deletion, refused before, that
now leaves the Bistropha of its two unchanged survivors under the same
group ID. The tool also checks that every such deletion still refused has
a mora on its final note.

```sh
node scripts/verification/deletion-outcome-diff.mjs <baseline-ref> [<candidate-ref>]
```

The output classifies the changed cases by kind, by pitches and by the
marks on the three notes. It uses the same disposable worktrees and the
same rules for committed revisions as `geometry-baseline.mjs`. Exit codes:
0 if every line is identical or every difference is authorized, 1 if any
difference is unexplained, 2 on a usage or setup error. Its checks encode
decision 5. A later deletion change would need its own oracle. It takes about
5 seconds.

## `layout-timing/`

Layout timing by the protocol of the
[CN-5B plan, section 5](../../docs/plans/cn-5b-open-ended-note-groups.md#5-measurable-criteria-and-budgets).
Not a test, and not part of any gate run by CI.

```sh
node scripts/verification/layout-timing/measure.mjs <baseline-ref> [<candidate-ref>] \
  [--out <dir>] [--rounds 4] [--warmups 5] [--repetitions 30] \
  [--browsers chromium,firefox|none] [--build optimized|development]
```

- **Builds.** Each revision is prepared in its own worktree from the entry
  [`entry.ts`](layout-timing/entry.ts), which uses only names every
  compared revision has.
  - `optimized` (the default): one ES module built with `vite build`
    (minified, es2022). The plan's budgets apply to this build.
  - `development`: the revision's source served unbundled by a Vite
    development server, as `npm run dev` serves it. Node loads it through
    the same server's SSR transform. Context only, reported apart from
    optimized results and never the sole evidence (plan section 5.3).
- **What is timed.** One `layoutChant` call on a prepared (decoded)
  document, with a deterministic lyric measurer, from the call to its
  return. The cases are every bundled example, on both revisions, and one
  unnamed group of 46, 64, 128 and 255 notes, on the candidate only.
- **Protocol** ([`protocol.mjs`](layout-timing/protocol.mjs), shared by
  every runner).
  - Each series discards at least 5 warm-up calls, then records at least 30.
  - Baseline and candidate series alternate for `--rounds` rounds, the
    order counterbalanced between rounds: A, B in odd rounds, B, A in even
    ones (owner decision at the PR #199 merge). The number of rounds must
    be even, and `samples.json` records each round's order. Series taken
    before CN-5B-7 used a fixed A, B order and are not reinterpreted.
  - The summary reports, in milliseconds, the median, 95th percentile,
    minimum, sample count and spread between the series medians.
  - A difference no larger than the spread is "not distinguishable". The
    budget is a median no more than 10% slower.
- **Runners.** Node, in one process with the series alternating in it.
  Then Chromium and Firefox through Playwright, with a fresh page for
  every series, as plan section 5.3 asks. Each page loads only its own
  side's module, runs one series and closes. Pages are served with
  cross-origin isolation, so that both browsers' timers are fine-grained,
  and Firefox runs with `privacy.reduceTimerPrecision` off. A fresh page
  starts with a cold JIT, so the 5 warm-up calls weigh more than on a
  shared page; compare spreads only between runs of the same protocol.
- **Output.** `samples.json` (every raw sample, with the environment:
  commits, build, protocol, Node, OS, CPU, Playwright and browser
  versions, the number of pages and whether every page was cross-origin
  isolated) and `summary.md`.
- **Hosted (retired).** `.github/workflows/layout-timing.yml` ran the same
  script on a hosted runner when dispatched by hand (CN-5B-3 to CN-5B-8,
  plan section 5.4). It was removed at CN-5B-9; the script runs locally
  and the hosted results stay in their records.

### Diagnostics: `compare.mjs` and `profile-firefox.mjs`

Two tools for investigating a timing result. Neither replaces
`measure.mjs`, and no budget is judged from them. Their results are
diagnostic evidence
([CN-5B-3 Firefox investigation](../../docs/verification/cn-5b-layout-timing/README.md#firefox-pater-noster-investigation-local-diagnostic)).

```sh
node scripts/verification/layout-timing/compare.mjs \
  --side <label>=<ref> --side <label>=<ref> [--side …] \
  --case <example file> [--case …] [--mode fresh|steady] [--rounds 8] \
  [--browsers chromium,firefox|none] [--minify true|false] [--out <dir>]

node scripts/verification/layout-timing/profile-firefox.mjs \
  --side <label>=<ref> [--side …] --case <example file> \
  [--warmups 400] [--calls 3000] [--out <dir>]
```

- **`compare.mjs`** times two or more sides of chosen bundled examples in
  one session. Each side is built as `measure.mjs` builds it. A ref named
  under two labels is built twice, as an A/A control of measurement
  variability. Every round covers every case, and the side order rotates
  by one each round.
  - `fresh` runs the accepted series (`seriesOf`: 5 warm-ups, 30 timed
    calls) on a fresh page per series.
  - `steady` times 400 consecutive calls on a fresh page. It reports
    calls 1–5, 6–35 and 201–400 separately, to tell warm-up and JIT
    behavior from sustained cost.
  - Every pair of sides gets the `measure.mjs` verdict rule.
    `--minify false` builds without minification.
- **`profile-firefox.mjs`** is instrumented. It builds each side
  unminified and starts Firefox with the Gecko profiler (0.2 ms, JS
  frames). On one page per side it runs the warm-ups, then the calls. It
  writes the raw `profile.json` and a table of samples per function and
  side. Profiler overhead and the unminified build change the timings,
  so report them apart from uninstrumented measurements.

## `long-group-timing/`

The CN-5B-7 long-group measurements of the
[CN-5B plan](../../docs/plans/cn-5b-open-ended-note-groups.md#cn-5b-7-note-entry-and-long-group-evaluation-behind-the-switch),
section 5.2, on the candidate only: no earlier revision appends to an
unnamed group. Not a test, and not part of any gate run by CI.

```sh
node scripts/verification/long-group-timing/measure.mjs [<ref>] \
  [--out <dir>] [--build optimized|development] \
  [--browsers chromium,firefox|none] [--parts library,application] \
  [--rounds 4] [--warmups 5] [--repetitions 30] \
  [--sessions 32] [--warmup-sessions 1] [--resume <dir>]
```

- **Build.** The revision is checked out in a disposable worktree and
  built into a temporary directory, never `dist/`. A revision before
  CN-5B-8 is built with open groups enabled by a module substitution of
  this script alone (as the Playwright launcher did until then); from
  CN-5B-8, which activated open groups and deleted the switch module, the
  revision builds as it is, and the output records which. `optimized` (the
  default) or `development`, reported apart.
- **Documents** ([`long-group.mjs`](long-group-timing/long-group.mjs)).
  Dies Irae, the largest bundled example (457 groups, 613 notes), with
  one group of 8, 32, 46, 64, 128 or 255 notes after group 228, mid-score.
  The pitch walk never writes a B, so no accidental rule applies.
- **Library quantities** ([`quantities.mjs`](long-group-timing/quantities.mjs)),
  in Node and in Chromium and Firefox, a fresh page per series, every case
  once per round: one `layoutChant` call; one candidate preview
  (`previewNoteEntry`, which resolves the placement, evaluates the
  candidate and builds its geometry) for the note that brings the group
  to the stated length; and, as a diagnostic, one `resolveGroupEngraving`
  of a 255, 500 and 1,000-note contour with no document.
- **Application quantities**, in Chromium and Firefox, a fresh browser
  context per session. Each session selects the anchor note, arms Note
  entry and enters 255 notes with the keyboard. Every Enter is timed from
  the key event's timestamp to a task posted from the first animation
  frame that finds the new note in the DOM, that is, after that frame's
  rendering steps. At each measured length, the first session of each
  series also times pointer moves over the group's staff, alternating
  between two pitches that differ from the keyboard pitch, from the
  pointer event to the frame showing the moved preview. A counter added to
  `renderNoteEntryPreview` in the measured build only gives the preview
  computations per move. Each session ends by checking that a 256th note
  is refused. Note entry cannot resume an existing group (undo resets it),
  so each session yields one append sample per length. The appends
  before a measured length in the same page are its warm-up, and the
  first session is discarded.
- **Resuming.** Each browser's application sessions are saved to
  `application-samples.partial.json` when it finishes. After a run fails
  part-way, `--resume <its out dir>`, with the same revision, keeps its
  library samples and every finished browser unchanged and measures only
  the rest; `samples.json` records what was resumed. It is for a failed
  run, never for replacing completed measurements.
- **Short-group diagnostic**
  ([`short-group-append.mjs`](long-group-timing/short-group-append.mjs);
  authorized at the CN-5B-7 G-D stop). Ordinary appends through Note
  entry, three-note climacus groups, at a baseline and a candidate
  revision (default `cd50087` and `HEAD`), both optimized with open groups
  enabled and the preview counter, served side by side, in Dies Irae with
  filler groups so that the appends happen at the document sizes of the
  long-group samples at 8, 64, 128 and 255 notes. Same boundary as the
  long-group appends; warm-up appends, then timed ones, a fresh context per
  series, AB/BA rounds; `--long <samples.json>` adds the long-group samples
  beside them. Diagnostic only.
- **Protocol (owner decision O9).** The application quantities are
  required on the optimized build only; on the development build the
  library quantities suffice (`--parts library`).
- **Output.** `samples.json` and `library-samples.json` (every raw
  sample, with the environment) and `summary.md`: median, 95th
  percentile, minimum, n, series and spread between series medians, the
  share above 16 and 50 ms, and preview computations per move.

## `long-group-usability/`

`play-through.mjs` records what the 30 s Playwright test timeout cannot
hold. It builds the revision with open groups enabled, as above, and for
Chromium and Firefox, at 1440, 390 and 320 CSS pixels wide, with groups
of 46, 128 and 255 notes, plays the whole score from the beginning at the
default speed to its natural end. It records each note that carried the
sounding cue and whether it was wholly in view in some frame while it
sounded. It saves screenshots of representative states: the opening view,
a selected note, the whole group selected, mid-playback and the last note
focused (Chromium; Firefox the opening view), and Note entry at the
technical limit at each width. Everything else is asserted by
`tests/e2e/open-groups/long-groups.spec.ts`.

```sh
node scripts/verification/long-group-usability/play-through.mjs [<ref>] \
  [--out <dir>] [--browsers chromium,firefox]
```

## `structural-availability-cost/`

The cost of one split-and-merge availability dry run, required by the
[structural editing controls plan](../../docs/plans/structural-editing-controls.md),
section 5.1: measured and recorded, never budgeted. Not a test, and not part
of any gate run by CI.

```sh
node scripts/verification/structural-availability-cost/measure.mjs \
  [--out <dir>] [--browsers chromium,firefox|none] \
  [--rounds 4] [--warmups 5] [--repetitions 30]
```

It builds the working tree once, optimized, into a temporary directory,
never `dist/`; a tree before CN-5B-8 has open groups enabled by its own
module substitution, and a later one builds as it is. The one
quantity ([`quantity.mjs`](structural-availability-cost/quantity.mjs)) is an
uncached `computeStructuralEditAvailability` (both dry runs) for the middle
note of a long group of 46, 128 or 255 notes in the CN-5B-7 long-group
document ([`long-group.mjs`](long-group-timing/long-group.mjs)), in Node and
in Chromium and Firefox, a fresh page per series, every length once per
round, with the layout-timing protocol's series. It writes `samples.json`
(every raw sample, with the environment) and `summary.md`.

## `transcription-acceptance/`

The practical transcription acceptance of the
[CN-5B plan](../../docs/plans/cn-5b-open-ended-note-groups.md#4-practical-transcription-acceptance),
section 4, performed at CN-5B-8. Not a test, and not part of any gate run by
CI. Its record is
[docs/verification/cn-5b-8-activation](../../docs/verification/cn-5b-8-activation/README.md).

```sh
# Structural half: questions 1 to 3 for the 22 CN-5A corpus examples, from
# production resolution, and the elements the browser half enters.
npx vitest run --config scripts/verification/transcription-acceptance/vitest.config.ts

# Browser half, after the structural half.
node scripts/verification/transcription-acceptance/enter.mjs [<ref>] \
  [--baseline master] [--out <dir>] [--browser chromium|firefox]
```

- **Structural** (`acceptance.sheets.ts`) writes
  `docs/verification/cn-5b-8-activation/transcription/structural.generated.md`
  and `corpus-entry.generated.json`. Each element between two printed cuts
  is one group, resolved by `resolveGroupEngraving`; a printed constituent
  is reproduced when a part has its notes and shape. Withheld rules (G11a,
  G12, G13) and CN-6 needs are read from the printed constituents.
- **Browser** (`enter.mjs`) builds the revision and the baseline in
  disposable worktrees, serves each with `vite preview`, and enters every
  exercise into an empty document with the Note entry tool by keyboard (Up
  and Down, Enter, Shift+Enter at each cut), checking the saved document
  after every note. Each exercise records what was entered, a screenshot,
  and the saved file, reloaded and compared byte for byte. It also splits
  and merges BD-1 and the PN jubilus after uncut entry, tries to extend a
  quilismatic and a liquescent Podatus with "Insert note after", and
  compares every bundled example drawn by both builds pixel for pixel. An
  example beyond Note entry's keyboard range (staff positions −1 to 7) is
  entered transposed by the smallest shift that fits, and recorded as such.
