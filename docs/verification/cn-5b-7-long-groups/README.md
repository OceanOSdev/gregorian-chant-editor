# CN-5B-7: continuous note entry and long-group evaluation

The record of the
[CN-5B-7 milestone](../../plans/cn-5b-open-ended-note-groups.md#cn-5b-7-note-entry-and-long-group-evaluation-behind-the-switch),
behind the activation switch, for the owner's gate G-D: whether
whole-group wrapping stands and what the final technical limit is. It is
evidence, not a pass by default. Raw samples are kept beside this file.

Nothing here changes production: `openGroupsActive` stays false, the
production writer is v10, and every enabled build in this record is a
test or measurement build, never `dist/`.

## What changed

- **Note entry** (`src/editor/interaction/incremental-note-entry.ts`)
  admits exactly what the group domain admits. An append succeeds when
  `insertNoteInNeumeResult` and `validateGroup` accept the result, named
  or unnamed; the preview builds the candidate through the layout's own
  `groupGeometryInput`. The tool reads no switch: the five-note message
  answers only the domain's `unsupported-contour`, which a non-empty group
  receives only with open groups inactive, so the disabled contract is
  unchanged. A `technical-limit` rejection has its own message. The
  session (`editor-session.ts`) names an unnamed group by its note count.
- **The authorized assertion change** (owner decision O8):
  `tests/e2e/helpers/note-entry-probe.ts` takes the expected count. The
  production preview keeps two notes and the unsupported-contour message;
  the enabled build has three notes in the same group (same
  `data-neume-id`, one group in the score) and no such message. No other
  pin or assertion changed.
- **Plan amendment**: owner decisions O7 (structural editing verified as
  commands; controls a separate milestone before CN-5B-8; CN-5B-8's split
  and merge browser obligations kept) and O8.
- **Tools**: the AB/BA counterbalancing accepted at the PR #199 merge, in
  `scripts/verification/layout-timing/`; the new
  `scripts/verification/long-group-timing/` and
  `scripts/verification/long-group-usability/`
  ([tools](../../../scripts/verification/README.md)).

## Evidence kinds

Command evidence and browser evidence are kept apart. Split, merge and
mid-group insertion have no editor control (owner decision O7). Their
editing is verified only as commands; the browser checks only the
documents they produce. No user-facing split, merge or insertion is
claimed. Inserting a note in the browser is Note entry's append, which
reaches only the group it is entering.

## Command and session evidence

- `src/editor/state/continuous-note-entry.test.ts` (both switch states):
  the five-note and contour restriction with the switch off; with it on,
  continuous entry past five notes and through unnamed contours, stable
  group and note IDs, one history step per note with undo and redo, Shift
  and **New group** as the only group starts, preview geometry equal to
  the committed group's, marks kept (and an append that would strand a
  final mora refused unchanged), accidental owner and effective pitch
  kept (or the append refused unchanged), and the boundary: the 255th
  note accepted, the next refused with the technical-limit message and no
  candidate, and after one deletion exactly one more append.
- `src/editor/commands/long-group-structural-edits.test.ts` (60 cases):
  groups of 46, 128 and 255 notes, at the first, middle and last
  positions. Insertion before each position and at the end (refused
  unchanged at 255), deletion, movement, setting and clearing both
  episemata and the final mora, split (the first note off, the middle,
  the last note off) and merge (joined at the same places; at 255 one
  note more is refused unchanged). Every result keeps every untouched
  note as the same object, a flat placed before the group and owned after
  it (identity, owner and placement), every effective pitch, document
  validity and one undoable, redoable history step. At 255, deleting the
  first, middle or last note admits exactly one insertion.
- Already in place from CN-5B-4 and CN-5B-6 and unchanged:
  `open-structural-edits.test.ts` (insert, merge and paste at 254, 255 and
  256; operations at 255; the generated-edit property test) and the
  clipboard's oversized-paste refusal, in unit tests and in
  `tests/e2e/open-groups/persistence.spec.ts`.

## The accidental-placement observation

Reported during Part A: appending to an unnamed group whose first note
owns a flat placed above it was refused.

- **Responsible condition.** `finalizeStructuralEdit`
  (`src/editor/commands/structural-neume-edit.ts`) calls
  `hasValidAccidentals` on the result and returns `accidental-placement`
  when it fails. The failing check is `validPlacement`
  (`src/editor/domain/accidentals.ts`): `location.neumeIndex >=
owner.neumeIndex` rejects an anchor in the owner's own group.
- **ADR 0021.** "Validate explicit placement in the final document: anchor
  and owner must exist, the anchor must be in an earlier neume". A flat
  anchored on its own owner is therefore not a valid placement. The
  fixture was invalid before any edit (`hasValidAccidentals` is false),
  and `insertNoteInNeumeResult` checks only that effective pitches
  resolve before it builds the candidate, so the invalid input surfaces as
  `accidental-placement` at the final check. The append did not cause it.
- **At `cd50087`.** The same: a reproduction run in a temporary worktree
  of `cd50087` refused both cases (a one-note group with the switch off; a
  six-note unnamed group with it on) with `accidental-placement` and the
  input unchanged. `src/editor/commands` and `src/editor/domain` do not
  differ between `cd50087` and this branch.
- **Whether the append could preserve it.** Not for that input, which no
  valid document contains. For a valid placement (the anchor in an
  earlier group), an unnamed append keeps the sign's identity, owner and
  placement and every effective pitch: the second reproduction case.
- **Reproduction kept.** `continuous-note-entry.test.ts`, "accidental
  placement on append". No semantics changed; no conflict with an
  accepted contract.

## Performance

**Outcome: one budget is exceeded and one result is inconclusive.** The
optimized Firefox append at 255 notes has a median of 126.2 ms against a
100 ms budget, and the layout comparison of two bundled examples is
inconclusive against the 10% budget. Both are stop conditions of plan
section 6 and went to the owner, who accepted the breach as an explicit
exception and the layout result as residual uncertainty (owner decisions 1
and 2 at G-D, below; findings in issue #205). Neither is a pass: the
budgets are unchanged and the measurements stand. Nothing was relaxed,
rerun for a better result or optimized. The raw samples, environment and summaries are
in [performance/](performance/).

### Protocol

Plan section 5, with owner decision O9: library-level quantities on the
optimized and development builds, application-level quantities on the
optimized build only, both run by hand on this machine (16 CPUs, Linux
6.17, Node 24.12, Playwright's Chromium 159.0.8154.6 and Firefox 159.0,
both cross-origin isolated, Firefox with full timer precision). The
document is Dies Irae, the largest bundled example (613 notes), with the
group after group 228.

- **Library** (`scripts/verification/long-group-timing/measure.mjs`):
  each case is 5 warm-up calls and 30 timed calls per series, 4 series
  (rounds), every case once per round; Node in one process, each browser
  series on a fresh page. The candidate only: no earlier revision
  appends to an unnamed group.
- **Application**: a fresh browser context per session; each session
  selects the anchor note, arms Note entry and enters 255 notes with real
  key presses. Each Enter is timed from the key event to a task posted
  from the first animation frame that shows the new note. 1 discarded
  warm-up session, then 32 measured sessions per browser in 4 series.
  Warm-up: Note entry cannot resume a group, so an append at a given
  length cannot be repeated in a page. Each append sample at length _n_
  follows _n_ − 1 appends through the same code path in the same page (at
  least 7, at length 8), besides the discarded warm-up session; the
  pointer series keep 5 warm-up and 30 timed moves. The 255-note sample
  is the successful 255th append: its probe resolves only when the
  painted group shows 255 notes; the 256th Enter follows, untimed, as a
  check that it is refused.
- **Counterbalancing**: the bundled-example layout comparisons and the
  short-group diagnostic alternate the side order between rounds (AB/BA,
  accepted at the PR #199 merge, here first used); the order is in each
  `samples.json`.
- **Runs.** The optimized long-group run measured the library and
  Chromium's 32 sessions; its Firefox series could not start (harness
  defects in the untimed setup, fixed in `25ab218`, `e87dcd1` and
  `0400c5d`), and `--resume` completed Firefox at the same revision,
  keeping the earlier parts unchanged (`samples.json`, `resumed`). A
  two-session Firefox check of the harness fix was not evidence and is
  not reported. Measured revision: `674e29f` (the source of this
  implementation, unchanged since `50fd09b`).

### Budgets (optimized build)

| Quantity                                    | Chromium                                         | Firefox                                               | Budget        | Result                             |
| ------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------- | ------------- | ---------------------------------- |
| Preview, ≤ 64 notes (library)               | 2.6–3.1 ms (p95 ≤ 4.9)                           | 4.1–4.7 ms (p95 ≤ 8.6)                                | 16 ms median  | met (Node 2.3–2.4 ms)              |
| Preview, 255 notes (library)                | 3.2 ms (p95 5.0)                                 | 5.4 ms (p95 10.9)                                     | 50 ms median  | met (Node 3.0 ms)                  |
| Append at 255 notes, to the painted frame   | 82.3 ms (p95 100.0, min 67.9, n 32, spread 12.3) | **126.2 ms (p95 160.2, min 84.8, n 32, spread 18.7)** | 100 ms median | **Chromium met; Firefox exceeded** |
| Layout of each bundled example vs `3623ba7` | see below                                        | see below                                             | ≤ 10% slower  | **inconclusive**                   |

Every series median of the Firefox append at 255 is above 100 ms (119.7,
122.2, 129.6 and 138.5 ms; 3 of the 32 samples are at or below 100 ms),
so the breach is not a matter of variability. Chromium's series medians
are 80.7–93.0 ms (31 of 32 samples at or below 100 ms).

### Application quantities by length (optimized)

Append to the painted frame, median (p95), n = 32 per length, 4 series:

| Length after the append | 8             | 32           | 46            | 64            | 128           | 255           |
| ----------------------- | ------------- | ------------ | ------------- | ------------- | ------------- | ------------- |
| Chromium                | 77.3 (86.5)   | 74.1 (81.2)  | 87.5 (96.6)   | 75.0 (84.8)   | 76.2 (84.3)   | 82.3 (100.0)  |
| Firefox                 | 100.3 (122.6) | 98.1 (118.9) | 112.3 (141.1) | 109.7 (147.7) | 105.8 (130.4) | 126.2 (160.2) |

Every append took more than 50 ms in both browsers. Pointer move to the
painted preview, median, n = 120 per length (no budget; owner judgement):
Chromium 28.7–29.3 ms, with 0.8–2.5% of moves over 50 ms up to 128 notes
and 8.3% at 255 (p95 57.0); Firefox 28.0–28.3 ms, 0–5.8% over 50 ms
(p95 ≤ 53.2). Every move took more than 16 ms, and each computed exactly
one preview (`renderNoteEntryPreview` calls per move: median and maximum
1, in both browsers, at every length).

### Resolution scaling (diagnostic)

`resolveGroupEngraving` of a contour with no document, median per call:
Node 0.017, 0.039 and 0.073 ms at 255, 500 and 1,000 notes (ratio
1,000 / 255 = 4.42; linear would be 3.92), about 0.07 µs per note; the
development build gives 4.06. In the browsers the calls (0.02 to 0.2 ms)
are near the timers' resolution, and their ratios (Chromium 1.37, Firefox
2.50) do not measure scaling. The summaries print the per-note figure as
"0.000 ms", a rounding of the report, not a measurement.

### Development build (library only, O9)

Preview medians: Node 2.2–3.2 ms, Chromium 2.7–3.5 ms, Firefox 4.0–5.5 ms
(255 notes: 3.2, 3.5 and 5.5 ms); layout of the document with a
255-note group: 14.1, 15.9 and 17.5 ms. Reported apart; no budget applies
to the development build.

### Bundled-example layout vs the CN-5B base (`3623ba7`)

CN-5B-7 changes nothing in `src/editor/layout` or `src/editor/rendering`
relative to `cd50087`; this comparison measures the accumulated CN-5B
work, which CN-5B-7 leaves unchanged.

- **Local** (optimized, 4 AB/BA rounds, n = 120 per side): all 33 cases
  (11 examples in Node, Chromium and Firefox) "not distinguishable" by the
  tool's rule (the difference of medians is within the larger series
  spread). Median ratios 0.816–1.130. **Requiem Aeternam Graduale in
  Chromium: 1.130** (4.080 → 4.610 ms; spreads 0.835 / 1.400 ms).
- **Hosted** (`layout-timing.yml`, run 51219723309, 4 vCPU, same
  protocol): all 33 "not distinguishable". Median ratios 0.930–1.191.
  **Te lucis ante terminum in Firefox: 1.191** (2.720 → 3.240 ms; spreads
  0.520 / 0.640 ms); Requiem Aeternam Graduale in Firefox 1.087.

The two ratios above 1.10 do not recur in the other run: Requiem
Aeternam Graduale is 0.957 in hosted Chromium (1.009 in local Firefox),
and Te lucis ante terminum is 0.982 in local Firefox. But "not
distinguishable" is not a pass of a 10% budget: the result is
inconclusive and is reported as such, with no further layout runs
(owner instruction).

### Short-group append diagnostic (authorized at the G-D stop)

`scripts/verification/long-group-timing/short-group-append.mjs`
([results](performance/short-group-append/summary.md)). Ordinary
appends through Note entry, in three-note climacus groups (Shift+Enter,
Enter, Enter), at `cd50087` and at the candidate `674e29f`, both
optimized with open groups enabled and the same preview counter as the
long-group build, served side by side. To control the total document
size, filler climacus groups after group 228 put the appends at the
sizes the long-group samples reached (613 + length). Same boundary as
the long-group appends; per series 6 warm-up and 30 timed appends; a
fresh context per series; 4 AB/BA rounds per level (n = 120 per side and
level).

Median (p95) in ms; long-group samples from the run above:

| Document notes      | Chromium baseline | Chromium candidate | Chromium long group | Firefox baseline | Firefox candidate | Firefox long group |
| ------------------- | ----------------- | ------------------ | ------------------- | ---------------- | ----------------- | ------------------ |
| 620–649 (long: 621) | 53.4 (77.6)       | 54.2 (87.4)        | 77.3 (86.5)         | 83.4 (109.9)     | 82.0 (113.1)      | 100.3 (122.6)      |
| 665–694 (677)       | 55.5 (81.2)       | 54.9 (79.2)        | 75.0 (84.8)         | 84.5 (115.9)     | 83.7 (120.0)      | 109.7 (147.7)      |
| 731–760 (741)       | 57.0 (85.8)       | 59.5 (81.9)        | 76.2 (84.3)         | 86.0 (131.3)     | 85.1 (126.1)      | 105.8 (130.4)      |
| 857–886 (868)       | 65.0 (90.3)       | 63.9 (85.2)        | 82.3 (100.0)        | 92.8 (136.8)     | 90.3 (125.9)      | 126.2 (160.2)      |

What the evidence supports:

- **A pre-existing general append cost: supported.** At `cd50087`, an
  ordinary append in documents of these sizes already costs 53–65 ms in
  Chromium and 83–93 ms in Firefox (p95 up to 137 ms), rising with the
  document's size.
- **A candidate regression for ordinary short groups: not supported.**
  All eight baseline/candidate comparisons are "not distinguishable"
  (ratios 0.973–1.043), with the order counterbalanced.
- **Additional cost with long groups: observed, not explained.** At every
  matched size, in both browsers, the long-group append is slower than
  the candidate's short-group append, by 17–36 ms in the medians, more
  than the larger series spread at seven of the eight sizes (at 868
  notes in Firefox, 126.2 against 90.3 ms, spreads 18.7 and 10.4; the
  exception is Firefox at 741 notes, 20.7 ms against a long-group spread
  of 30.2 ms). The excess is present
  already at 8 notes (Chromium 77.3 against 54.2 ms), after only seven
  earlier appends in the page. The two measurements come from separate,
  non-interleaved runs, and the long-group sessions differ in more than
  the group (an unnamed rather than a named group, a page that has taken
  more appends, the pointer series in 4 of 32 sessions), so the excess is
  not attributed to a cause. No profiling was done, and this record does
  not claim that layout, rendering or any other stage is the bottleneck.

The breach stands as measured: the Firefox median of 126.2 ms (p95
160.2 ms) exceeds 100 ms whether or not part of the cost predates
CN-5B-7.

## Usability

Browser evidence, on the enabled optimized build only, in Chromium
159.0.8154.6 and Firefox 159.0 (Playwright's builds), at 1440 × 1100,
390 × 844 and 320 × 640 CSS pixels, for groups of 46, 128 and 255 notes
(punctum, the group, punctum, one syllable each).

**Tests** (`tests/e2e/open-groups/long-groups.spec.ts`, the full matrix,
which is the normal selection since owner decision 5): 284 of 284 passed,
142 per browser, zero retries, in the full browser run after the G-D
refinements ([results](usability/full-matrix-results.json)). The run at
`56cfe52`, before the structural refinement, passed 248 of 248
([results](usability/full-matrix-results-56cfe52.json)). For every width
and length:

- every note drawn inside the SVG canvas, wholly visible once scrolled to,
  and named "note _n_ of _length_-note group"; the page never scrolls
  horizontally (the score viewport does);
- pointer selection at the first, middle and last notes; Shift+Enter
  selects the whole group, and its outline contains the group's ink and
  every note;
- Arrow Up moves, Delete deletes and Undo restores at the first, middle
  and last notes, checked in the saved document and the accessible names;
- both episemata set and cleared at those notes; the mora on the final
  note;
- the documents the real commands produce (owner decision O7; no editor
  control is involved), on the O7 fixture of
  `long-group-structural-edits.test.ts` (authored episemata, a flat owned by
  a later B and placed above an earlier group, a syllable on each group),
  run by the loaded build in the fixture page: split off the first note, at
  the middle and off the last note, each result equal to the expected
  document (note IDs and marks divided at the join, the right part
  unanchored, so belonging to the original syllable, the flat unchanged),
  then mounted with both parts drawn, reached, numbered and selectable, the
  three lyrics and the flat drawn; each split merged back by the merge
  command, equal to the original document, mounted and audited; insertion
  before the first, middle and last notes, each result equal to the
  expected document and mounted and audited, and at 255 notes refused
  unchanged with `technical-limit`;
- an edit saved as v11 and reloaded byte-identical;
- Tab and Shift+Tab between every pair of neighbouring notes, each focused
  note revealed in view;
- playback at 1.5×: the complete schedule (length + 2 notes), then the
  last 15 notes played to the natural end, each sounding note in view;
- Note entry at the limit: the 255th note accepted from a real key press
  into the same group; the next pitch shows the technical-limit message
  and no candidate; Enter and a pointer click are refused with the saved
  document unchanged; Shift+Enter still starts a group.

**Hosted coverage** (owner decision 5). The full matrix runs in ordinary
hosted enabled-browser verification; `CHANT_LONG_GROUP_MATRIX=reduced`
(255 notes at 320 pixels) is for focused local development only. The
selection safeguard requires 165 tests in each enabled project. On
hosted CI (run 51240850582, at `2efe843`), the safeguard found 165 in each,
and all 330 enabled tests passed on 2 workers in 7.4 minutes, with zero
retries; the slowest test took 10.0 s against the unchanged 30 s timeout,
and the whole E2E job, the 24 ordinary smoke tests, the PulseAudio device
and the cleanup checks included, took 8 minutes 56 seconds against its
unchanged 20-minute limit. All five checks passed.

An earlier revision of this PR ran only the reduced case in hosted CI, on
an estimate that the full matrix would exceed the hosted job's 20-minute
limit on runners about 3.5 times slower; the first hosted run (CI run
51234479904: 82 enabled tests in 1.7 minutes on 2 workers, the job in 3
minutes) did not bear that estimate out.

**Uninterrupted play-through**
(`scripts/verification/long-group-usability/play-through.mjs` at
`674e29f`; [records](usability/play-through.json)): every score played
from its beginning at 1× to its natural end, in both browsers, at every
width and length: 18 of 18 runs sounded every note in order, each wholly
in view in some frame while it sounded, with no page errors. Each took
its expected (length + 2) × 0.4 s (19.4, 52.5 and 103.1 s).

**Screenshots** ([folder](usability/screenshots/)): for each browser,
width and length the opening view; in Chromium also a selected note, the
selected group, playback halfway through and the last note focused; and
Note entry at the limit at each width. For example:

- [255 notes at 1440 pixels](usability/screenshots/chromium-1440-255-opening.jpg):
  whole-group wrapping places the group on its own system and it extends
  past the system width, reached by scrolling the score viewport;
- [255 notes at 320 pixels, selected](usability/screenshots/chromium-320-255-group-selected.jpg)
  and [playing](usability/screenshots/chromium-320-255-playing.jpg);
- [Note entry at the limit, 390 pixels](usability/screenshots/chromium-390-note-entry-limit.jpg).

**Observations, not failures.** At 320 × 640 the sticky toolbar takes
most of the window height, leaving the score a narrow band; it is the
existing toolbar, not changed here, and every note was still reached and
followed. Several harness defects were fixed during the run, none in the
application: the outline check compared padded hit targets rather than
ink, and Firefox's `scrollIntoView` neither scrolls the score viewport for
an SVG group nor centres it vertically, so the audit centres both
explicitly (the application's own reveal, exercised by Tab, passed in
Firefox throughout).

## Regression gates

On the final implementation (`674e29f`; the production source is unchanged
since `50fd09b`, and the G-D refinements changed only the spec, the test
fixture page, the CI safeguard and documentation), on this machine. The
unit suite, the standard checks and the full browser suite were run again
after the refinements:

| Gate                        | Against `cd50087`  | Against `3623ba7`                             |
| --------------------------- | ------------------ | --------------------------------------------- |
| `geometry-baseline.mjs`     | 295,090 identical  | 295,090 identical                             |
| `layout-baseline.mjs`       | 58 cases identical | 58 cases identical                            |
| `deletion-outcome-diff.mjs` | 143,909 identical  | 810 authorized (earlier CN-5B), 0 unexplained |

- `npm test`: 160 files, 3,613 tests passed (at `674e29f` and again after
  the refinements), among them the disabled-ingress and persistence pins,
  unchanged.
- `npm run format:check`, `npm run lint`, `npm run build` and
  `git diff --check`: clean.
- `npm run test:e2e` (both browsers, all four projects), after the G-D
  refinements: 1,582 passed, 0 failed, 0 flaky; 6 skipped, the existing
  Chromium-only tests (IME, pinch zoom, touch) in Firefox. Each enabled
  project ran its 165 tests, 142 of them long-group. (Before them, at
  `674e29f`: 1,334 passed, with the reduced long-group selection.)

## Owner decisions at G-D

Recorded after the independent review of PR #204 at `c670a87` (hosted run
51235253220, five checks successful). The architecture and implementation
are accepted in principle; final merge authorization awaited the corrected
verification evidence and the hosted full-matrix coverage below.

1. **Firefox append performance: accepted as an explicit exception** for
   progression through G-D and eventual activation. The median of
   126.2 ms and p95 of 160.2 ms stay recorded as measured; the 100 ms
   budget is unchanged and is not met. The short-group diagnostic's
   conclusions are accepted: a substantial pre-existing general append
   cost is supported; a candidate-specific regression on ordinary short
   groups is not established; an additional cost in long-group sessions is
   observed, of undetermined cause. The findings are in
   [issue #205](https://github.com/OceanOSdev/gregorian-chant-editor/issues/205),
   with the evidence, reproduction and original budgets. Future work begins
   with profiling and attribution, not a predetermined incremental-layout or
   rendering refactor. Optimization is not a pre-activation requirement and
   is not part of this milestone.
2. **Layout: accepted as residual uncertainty.** The above-budget ratios
   (Requiem Aeternam Graduale 1.130, local Chromium; Te lucis ante terminum
   1.191, hosted Firefox), the historical evidence and the raw samples are
   kept. The comparison neither establishes equivalence nor satisfies the
   budget. No further layout runs.
3. **Pointer performance: accepted for this release**, with its median,
   tail, frame-budget miss rates and preview counts kept, and no
   retroactive budget; pointer responsiveness is in issue #205.
4. **Whole-group wrapping and 255 notes as the final technical limit:
   approved** for this release. The limit is a technical constraint, not a
   musical classification. No automatic fragmentation, stored cuts, lower
   limit or new engraving rules.
5. **Hosted coverage: the full long-group matrix** in ordinary hosted
   enabled-browser verification. It is the normal selection;
   `CHANT_LONG_GROUP_MATRIX=reduced` is for focused local development only.
   The hosted selection safeguard requires each enabled project's full
   inventory (165 tests: the expected 147, and the 18 structural-result
   tests added by the refinement below). Performance benchmarks and the
   uninterrupted play-through stay manually invoked.

**Verification refinement (structural command results).** The spec's
hand-written split helper gave the right-hand group its own syllable,
whereas `splitNeumeResult` leaves it unanchored, belonging to the original
syllable. The helper is removed: the fixture page now exposes the loaded
build's real split, merge and insertion commands, and the browser tests run
them on the O7 fixture of the command tests (marks, a placed flat whose span
crosses the group, a syllable on each group). Each result is checked for
equality with the expected document, then mounted and verified (see
Usability). This was a test discrepancy; no implementation defect was
found, and production code is unchanged.

This record is not merge authorization: final merge awaits the final
independent review. CN-5B-8, production activation and the
structural-editing controls milestone do not begin. The rhythmic-sign and
visual acceptance obligations accepted earlier remain in force; issues
#163, #183, #188 and #192 remain open.
