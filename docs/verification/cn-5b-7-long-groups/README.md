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
section 6 and go to the owner at G-D. Nothing was relaxed, rerun for a
better result or optimized. The raw samples, environment and summaries are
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
  Chromium: 1.130** (4.080 → 4.610 ms; spreads 0.385 / 0.165 ms).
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

**Tests** (`tests/e2e/open-groups/long-groups.spec.ts`, full matrix with
`CHANT_LONG_GROUP_MATRIX=full`, at `56cfe52`): 248 of 248 passed, 124 per
browser, zero retries ([results](usability/full-matrix-results.json)).
For every width and length:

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
- the documents split produces at the first note, the middle and the last
  note: both parts drawn, reached, numbered and selectable (merging them
  gives the original group, audited above; split and merge themselves are
  command evidence);
- an edit saved as v11 and reloaded byte-identical;
- Tab and Shift+Tab between every pair of neighbouring notes, each focused
  note revealed in view;
- playback at 1.5×: the complete schedule (length + 2 notes), then the
  last 15 notes played to the natural end, each sounding note in view;
- Note entry at the limit: the 255th note accepted from a real key press
  into the same group; the next pitch shows the technical-limit message
  and no candidate; Enter and a pointer click are refused with the saved
  document unchanged; Shift+Enter still starts a group.

Ordinary runs, hosted CI included, take only the hardest case (255 notes
at 320 pixels) and the limit test, 36 tests in the two enabled projects;
the local full-matrix run above is the G-D evidence. This scope was chosen
on an estimate that the full matrix, about 13 minutes of summed test time
on this machine, would exceed the hosted E2E job's 20-minute limit if
hosted runners were about 3.5 times slower. The first hosted run (PR #204,
CI run 51234479904) did not bear that out: on 2 workers its long-group
tests took about their local time (3–9 s each), and all 82 enabled tests
ran in 1.7 minutes, the whole job in 3 minutes. On that evidence the full
matrix would add roughly 6–7 minutes, within the limit; this is an
estimate, not a hosted measurement. See owner decision 5.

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

On the final implementation (`674e29f`; the source is unchanged since
`50fd09b`), on this machine:

| Gate                        | Against `cd50087`  | Against `3623ba7`                             |
| --------------------------- | ------------------ | --------------------------------------------- |
| `geometry-baseline.mjs`     | 295,090 identical  | 295,090 identical                             |
| `layout-baseline.mjs`       | 58 cases identical | 58 cases identical                            |
| `deletion-outcome-diff.mjs` | 143,909 identical  | 810 authorized (earlier CN-5B), 0 unexplained |

- `npm test`: 160 files, 3,613 tests passed, among them the disabled-ingress
  and persistence pins, unchanged.
- `npm run format:check`, `npm run lint`, `npm run build` and
  `git diff --check`: clean.
- `npm run test:e2e` (both browsers, all four projects): 1,334 passed,
  0 failed, 0 flaky; 6 skipped, the existing Chromium-only tests (IME,
  pinch zoom, touch) in Firefox. Each enabled project ran 41 tests, the
  ordinary long-group selection included.

## Owner decisions requested at G-D

1. **The Firefox append budget breach** (126.2 ms median at 255 notes,
   against 100 ms; Chromium 82.3 ms). Part of the cost is a pre-existing
   per-append cost in documents of this size (83–93 ms in Firefox at
   `cd50087` for ordinary appends); long-group appends add 17–36 ms at
   matched sizes, of undetermined cause. Whether to accept, to require
   performance work in a separately authorized milestone before
   activation, or another course. The limit, the budget and whole-group
   wrapping are unchanged.
2. **The inconclusive bundled-example layout comparison** (Requiem
   Aeternam Graduale 1.130 in local Chromium; Te lucis ante terminum 1.191
   in hosted Firefox; all cases within series spread).
3. **The pointer-move latency** (no budget): about 29 ms median in both
   browsers at every length, every move above 16 ms, up to 8.3% above
   50 ms at 255 notes in Chromium.
4. **Whole-group wrapping and the final technical limit.** Every usability
   item passed at 46, 128 and 255 notes, at all three widths, in both
   browsers; a long group takes its own system and extends past the
   system width, reached by scrolling the score viewport (screenshots).
5. **The ordinary-CI scope of the long-group spec.** Ordinary runs take
   255 notes at 320 pixels and the limit test (36 tests in the two enabled
   projects); the full matrix runs with `CHANT_LONG_GROUP_MATRIX=full`.
   The first hosted run suggests the full matrix would fit the hosted
   job (an estimate of about 6–7 more minutes, not measured), so the
   earlier reason for the reduced scope does not hold. Whether to keep the
   reduced scope or run the full matrix in ordinary CI.

This record is not G-D approval: CN-5B-8 and the structural-editing
controls milestone do not begin until the owner passes G-D in writing.
