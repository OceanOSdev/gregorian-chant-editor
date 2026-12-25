# CN-5B verification record: closeout (CN-5B-9)

Milestone CN-5B-9 of the
[CN-5B plan](../../plans/cn-5b-open-ended-note-groups.md#cn-5b-9-closeout):
documentation only. Branch `docs/cn-5b-9-closeout`, from `master` at
`deb268a` (the PR #210 merge).

Status: **accepted; gate G-F closed** (owner, 2026-12-25, independent
review of PR #212 at `64524a0`). CN-5B is complete. Nothing here
changes production code, tests, budgets, timeouts or coverage. No
performance measurement was repeated.

This record consolidates the milestone evidence by permanent reference,
reconciles the plan's final acceptance criteria one by one, and lists
what stays open. Each milestone's own record remains the authority for
its detail.

## 1. Milestones and their evidence

Every milestone was one PR against `master`, merged by the owner. The
merge commits are permanent references.

| Milestone                                    | PR   | Merge commit | Record                                                                                                                                                                                           |
| -------------------------------------------- | ---- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CN-5A research                               | #193 | `9b8c8a0`    | [CN-5A research](../../research/cn-5a/)                                                                                                                                                          |
| CN-5A.3 design, ADR 0031                     | #194 | `3623ba7`    | [design](../../research/cn-5a/design.md), [ADR 0031](../../adrs/0031-open-ended-note-groups-as-neumatic-elements.md); `3623ba7` is the CN-5B base                                                |
| CN-5A.4 plan (gate G-A)                      | #195 | `3ccbe5b`    | [plan](../../plans/cn-5b-open-ended-note-groups.md)                                                                                                                                              |
| CN-5B-1 open-ended construction resolution   | #196 | `dfe0b2e`    | the PR; the tests of `src/editor/layout/engraving/resolve-open-engraving.test.ts`                                                                                                                |
| CN-5B-2 general junctions                    | #197 | `3056403`    | [junction sheets](../compositional-neume-architecture/cn-5b-2-junction-sheets/README.md)                                                                                                         |
| CN-5B-3 figure-optional geometry and layout  | #198 | `a135430`    | the PR; [layout timing](../cn-5b-layout-timing/README.md)                                                                                                                                        |
| CN-5B-3 hosted timing, Firefox investigation | #199 | `ae3b54c`    | [layout timing](../cn-5b-layout-timing/README.md)                                                                                                                                                |
| CN-5B-4 rhythmic-sign preflight              | #200 | `cf2aa10`    | [rhythmic signs](../cn-5b-4-rhythmic-signs/README.md)                                                                                                                                            |
| CN-5B-4 open domain, relaxed deletion (G-B)  | #201 | `c3042fe`    | [open domain](../cn-5b-4-open-domain/README.md)                                                                                                                                                  |
| CN-5B-5 editor surfaces                      | #202 | `67edc4e`    | [editor surfaces](../cn-5b-5-editor-surfaces/README.md)                                                                                                                                          |
| CN-5B-6 native v11 and clipboard (G-C)       | #203 | `cd50087`    | [native v11](../cn-5b-6-native-v11/README.md)                                                                                                                                                    |
| CN-5B-7 Note entry, long groups (G-D)        | #204 | `112e40b`    | [long groups](../cn-5b-7-long-groups/README.md)                                                                                                                                                  |
| Structural editing controls (decision O7)    | #206 | `bd2078b`    | [interaction design](../../plans/structural-editing-controls.md)                                                                                                                                 |
|                                              | #207 | `32b43f5`    | [structural editing controls](../structural-editing-controls/)                                                                                                                                   |
|                                              | #208 | `18b2fd9`    | [structural editing controls](../structural-editing-controls/)                                                                                                                                   |
| G-E review package (gate G-E)                | #209 | `4856f73`    | [G-E review](../cn-5b-g-e-review/README.md)                                                                                                                                                      |
| CN-5B-8 activation, transcription acceptance | #210 | `deb268a`    | [activation](../cn-5b-8-activation/README.md); final head `987d41c`, hosted run [51695224309](https://github.com/OceanOSdev/gregorian-chant-editor/actions/runs/51695224309), all five jobs pass |
| CN-5B-9 closeout (gate G-F)                  | #212 |              | this record                                                                                                                                                                                      |

The PR #210 merge deployed through GitHub Pages run
[51696548449](https://github.com/OceanOSdev/gregorian-chant-editor/actions/runs/51696548449)
(success). The post-merge `CI` run on `master`,
[51696548457](https://github.com/OceanOSdev/gregorian-chant-editor/actions/runs/51696548457),
passed all five jobs (section 10).

### Owner gates

| Gate | Decision                                                                   | Where recorded                                                                                          |
| ---- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| G-A  | Plan accepted (2026-12-19)                                                 | plan, status line                                                                                       |
| G-B  | The relaxed deletion, case by case                                         | [open domain, section 1](../cn-5b-4-open-domain/README.md#1-gate-g-b-the-relaxed-deletion-case-by-case) |
| G-C  | The final v11 shape                                                        | [native v11, section 1](../cn-5b-6-native-v11/README.md#1-the-v11-schema-gate-g-c)                      |
| G-D  | Whole-group wrapping, the 255-note limit, the performance exceptions (O10) | [long groups, owner decisions](../cn-5b-7-long-groups/README.md#owner-decisions-at-g-d)                 |
| G-E  | Technical decisions (O11), visual approvals and authorization (O12)        | [G-E review, sections 6 and 7](../cn-5b-g-e-review/README.md#7-final-g-e-decisions)                     |
| G-F  | Final acceptance                                                           | accepted (2026-12-25, PR #212 at `64524a0`): this record                                                |

CN-5B-8's own acceptance (owner, 2026-12-24) includes the owner's manual
testing and visual approval of the transcription results, transcription
question 4
([activation record, section 7](../cn-5b-8-activation/README.md#7-practical-transcription-acceptance-plan-section-4)).

## 2. Production check after deployment

After the Pages deployment of `deb268a`, a Chromium script was run
against the deployed application (on 2026-12-25; the files are from its
last run, which only added the score screenshot) at `https://chantpad.com` (the script,
kept as text: [`production-check/check.mjs.txt`](production-check/check.mjs.txt);
its output: [`result.json`](production-check/result.json); the score:
[`score.png`](production-check/score.png)). From an empty v10 document it:

- entered ten notes as one group with Note entry by keyboard, Up and
  Down then Enter (staff positions 3 4 5 4 3 4 5 4 3 2, which no named
  figure has);
- split the group before its seventh note with S (6 + 4 notes; the left
  part kept the group's ID) and merged it back with J (the original group
  ID and note IDs, in order);
- read the autosaved file: version 11, every group record without a
  kind; reloaded, the document was identical and drawn as one group; no
  page errors.

This is a smoke check of the deployed build, not a test suite; the
browser suite's evidence is in the activation record, section 4.

## 3. Final acceptance criteria (plan, section 7)

Section 7 lists nine criteria. Each is reconciled here against its
evidence, with what the evidence does not show.

### Criterion 1: entry, any contour, split and merge, in the deployed application

**Met.**

- Deployed: the production check of section 2 (ten notes in one group,
  an unnamed contour, split and merge).
- Production build: `tests/e2e/open-groups/activated-editing.spec.ts`
  (continuous entry past five notes, split and merge of an unnamed group
  with S and J, each undone and redone) and `activation.spec.ts`, in
  Chromium and Firefox on the production preview, in ordinary hosted CI
  ([activation record, section 4](../cn-5b-8-activation/README.md#4-browser-inventory)).
- The owner's manual testing (CN-5B-8 acceptance).

Limit: "any contour" holds for contours within Note entry's keyboard
range, staff positions −1 to 7; a passage beyond it can be entered only
transposed ([issue #211](https://github.com/OceanOSdev/gregorian-chant-editor/issues/211),
section 6).

### Criterion 2: every valid group drawn, selectable, editable, playable and saved, up to the limit, at three widths

**Met, on bounded evidence.**

- `tests/e2e/open-groups/long-groups.spec.ts`: groups of 46, 128 and 255
  notes at 1440, 390 and 320 px are drawn and reached note by note,
  selected by pointer and keyboard, moved, deleted and marked at both
  ends and the middle, split, merged and inserted into, saved, reloaded
  and scheduled for playback.
- `long-group-usability/play-through.mjs` on the activated build: 18 of
  18 runs, every note sounded and was in view while it sounded
  ([activation record, section 5](../cn-5b-8-activation/README.md#5-gate-reruns-on-the-activated-build)).
- The 255/256 boundary: `src/editor/commands/open-structural-edits.test.ts`.

"Every valid group" rests on resolution totality (criterion 4): each
valid group resolves to a construction the shared geometry draws. The
browser matrix is a bounded sample of lengths and contours, not every
group.

### Criterion 3: existing-document compatibility

**Met, with exactly the three approved exceptions (section 4).**

- Geometry baseline: 0 changed of 295,090, at every milestone, last at
  CN-5B-8 (`geometry-baseline.mjs master HEAD`).
- Layout equivalence: 58 cases identical (`layout-baseline.mjs`).
- Geometry pins: none regenerated.
- Legacy readers: at CN-5B-8 every v1 to v10 sweep case (29,190 outcome
  lines) and all 26 committed legacy files read exactly as the
  preactivation reader of `4856f73` read them, acceptance, diagnostics and
  decoded document
  ([activation record, review findings](../cn-5b-8-activation/README.md#review-findings-independent-review-of-0460dcc)).
- Previously accepted named-figure outcomes: restated case by case for
  the open domain under G-E-5 with every named outcome kept, the
  admitted unnamed outcomes pinned against preactivation inventories
  ([activation record, section 2](../cn-5b-8-activation/README.md#2-changed-tests)).

### Criterion 4: resolution total, deterministic, flat and covering; no descending join; no clear gap

**Met, by case analysis with bounded supporting evidence.**

- `resolve-open-engraving.test.ts`, "totality by case analysis": every
  class the rows distinguish is enumerated, and exactly one row applies
  in every state, with and without the withheld rules.
- Bounded enumerations: 19,531 groups, with the junction combinations of
  the unnamed ones pinned; the fixed criteria of plan section 5.5
  (0 unresolved, 0 descending joins, 0 uses of the clear gap) held at
  every milestone.

As the plan states, totality rests on the case analysis and the asserted
invariants; the enumerations and generated groups are supporting
evidence, not a proof by exhaustion.

### Criterion 5: no mark silently lost; ADR 0021 under every structural edit

**Met for silent loss, with two open verification items.**

- Structural commands: the insert, split, merge, delete and paste sweeps
  of `structural-neume-contracts.test.ts`,
  `structural-neume-accidentals.test.ts`, `relaxed-deletion.test.ts` and
  `open-structural-edits.test.ts` check marks, accidentals and
  ownership on every surviving note (ADR 0021).
- Rhythmic signs ([CN-5B-4 preflight](../cn-5b-4-rhythmic-signs/README.md)):
  horizontal-episema placement and the mora are established by argument;
  the two silent omissions found were fixed (PR #200).

Not shown, and not claimed:

- **Vertical-episema exhaustion is not shown total.** 7,980,743 drawings
  and 22,886 adversarial ones found no case. If one exists, placement
  throws (`No local vertical episema placement`): it is loud, not silent,
  but it would block the edit. No counterexample is known.
- **Prefix-accidental clearance at the −15 offset** is not guaranteed by
  construction. It was never observed; the least observed clearance is
  4.25 units.

Both remain verification items (owner disposition of PR #200, reaffirmed
at G-E). Rhythmic-sign totality is therefore not claimed.

### Criterion 6: native v11 the only written format; round trip; nothing derived stored; no switch, substitution or v10 writer

**Met.**

- `serialize` writes 11; `encodeDocument` reads its own v11 wire back and
  decodes it before returning (round-trip validation, G-E-3); records are
  `{id, notes, liquescence?}` with no stored kind.
- The deployed build writes v11 without kinds (section 2).
- No `openGroupsActive`, `inSwitchState`, substitution module or v10
  writer path in the source or the production bundle
  ([activation record, section 5](../cn-5b-8-activation/README.md#5-gate-reruns-on-the-activated-build)).

### Criterion 7: G11a, G12 and G13 not in force; no kind added; no fallback indication

**Met.**

- `resolve-open-engraving.ts` implements none of rows 4b, 4d and 8; the
  tests send the withheld rules' notes to rows 4c, 4e and 9.
- The neume vocabulary is unchanged.
- No fallback indication is shown (ADR 0031 decision 8;
  `src/editor/domain/neume.ts`).

### Criterion 8: transcription acceptance recorded, four questions per corpus example

**Met.** The
[activation record, section 7](../cn-5b-8-activation/README.md#7-practical-transcription-acceptance-plan-section-4)
answers the four questions for all 22 corpus examples: 107 printed
constituents, 83 reproduced; 12 of 22 examples exact. Question 4, visual
approval, was given by the owner on 2026-12-24.

Limits, not overstated:

- **PN-8 and PN-9 have transposed contour acceptance, not exact-pitch
  transcription acceptance.** They were entered two steps lower
  (issue #211).
- Constituent mismatches remain in ten examples, explained by the
  withheld rules, the deferred CN-6 capabilities, PN-3, and the PN-1 and
  OP-2 resolutions (section 6).
- Printed signs the references do not carry (mora dots, vertical
  episemata, a flat) are outside the structural comparison.

### Criterion 9: guides and ADRs as implemented; deferred work listed for CN-6

**Met by CN-5B-8 and this PR.** CN-5B-8 updated the owning guides and
ADR 0016's version history. This PR updates the plan, ADR 0031, the ADR
index, the parent plan and the roadmap (section 8), and section 6 lists
the deferred work.

## 4. Compatibility exceptions

The plan's criterion 3 admits exactly three, each approved:

1. **Relaxed deletion** (ADR 0031 decision 5; gate G-B, CN-5B-4).
   Deleting the middle note of a Torculus or Porrectus with equal outer
   notes now succeeds where it was rejected.
2. **Native v11 as the only writer** (decision O6, G-E-3; CN-5B-8).
   A file saved since the PR #210 deployment does not load in an older
   build. Every valid legacy file, v1 to v10, still loads, strictly;
   invalid legacy input keeps its rejection contract.
3. **Admission of valid unnamed groups** (decision O11, G-E-5; CN-5B-8).
   Groups with no named figure are accepted where they were rejected for
   contour or length; every previously accepted named-figure outcome is
   unchanged.

Under the fixed criteria (plan section 5.5) the existing pins had three
matching reviewed exceptions: the relaxed-deletion command pins (G-B),
the retired v10 writer pins (G-E-4), and the case-by-case restatement of
disabled-domain assertions (G-E-5). Nothing else accepted before has
changed.

## 5. Performance exceptions and conclusions

Budgets (plan section 5.1) are provisional engineering targets, judged
by median on the optimized build, locally.

- **Firefox append at 255 notes** (decision O10, issue #205). At CN-5B-7
  it measured 126.2 ms median against the 100 ms budget, accepted as an
  explicit exception with the budget unchanged. The CN-5B-8 campaign
  measured 95.7 ms (series medians 92.4 to 98.2; p95 117.5). No code on
  that path changed, so the difference is not attributed to a change and
  is not a resolution of the exception. Issue #205 stays open.
- **Bundled-example layout against the CN-5B base: inconclusive.** At
  CN-5B-7 and again at CN-5B-8, all 33 comparisons (11 examples in Node,
  Chromium and Firefox) are not distinguishable from their
  series-to-series spread. This is accepted residual uncertainty, neither
  a pass nor a fail of the 10% budget.
- **Pointer latency has no budget.** It was accepted for this release at
  G-D. At CN-5B-8: about 28 to 29 ms median in both browsers, with one
  preview computation per move; every move and every append took more
  than 16 ms.
- Budgets met at CN-5B-8, by median: preview at up to 64 and at 255
  notes in Node, Chromium and Firefox, and the Chromium append at 255
  notes (72.8 ms). Resolution scaled near-linearly in Node (1,000 / 255
  ratio 3.59, linear 3.92); the browser timings were too close to their
  timers' resolution to show scaling.
- Hosted measurements were comparisons between baseline and candidate on
  one runner; absolute budgets are local only.

These are measurements of one machine at one time
([activation record, section 8](../cn-5b-8-activation/README.md#8-performance-g-e-7)).
No conclusion about other hardware is drawn. No performance work was part
of CN-5B.

## 6. What stays open

### Deferred CN-6 capabilities (not implemented)

Authored notation inside an unnamed group
([G-E review, section 1.4](../cn-5b-g-e-review/README.md#14-placeholder-withheld-deferred-three-different-things);
plan section 8):

- a quilisma inside a longer element (PN-3, PN-11, SL-1), and a
  standalone quilisma head;
- an authored square where the default is a diamond (BD-1-alt), and
  authored forms, stems or alternative constructions generally;
- liquescence on a longer group;
- a mora other than on the final note of an unnamed group;
- accidentals inside a group.

Also outside CN-5B: breaking a group across systems, authored cut sizes,
GABC interchange, new named figures, kinds or profiles, and consolidation
of an existing junction with a general one.

### Withheld rules (not in force)

G11a (VA-5, OP-1, SL-1), G12 (VA-2) and G13 (VA-6). What stands in is
drawn by the general constructions; those drawings were among the corpus
drawings approved at G-E-1. That approval is of how they look, not of the
rules.

### Unresolved engraving questions

- **PN-3, a known first-release limitation.** The print's Porrectus
  `jij` is resolved as Podatus + Clivis + Punctum. No special-case rule
  was added. It is evidence for future work on historical engraving
  fidelity and user control over constituent shapes.
- **Historical constituent-shape fidelity.** 83 of 107 printed
  constituents were reproduced. Automatic resolution chooses
  constituents by the first-release grammar, and users cannot choose
  them. Where the print differs (PN-3; PN-1, whose `pu:e pes:fh` is
  drawn as one fitted Scandicus; OP-2, a Podatus and a Climacus where the
  print has `pu:h pes:ij tail:ih`), no claim of fidelity to the print is
  made. Any remedy needs its own authorization; none is committed to,
  in CN-6 or elsewhere.
- **Rhythmic-sign verification items** (section 3, criterion 5):
  vertical-episema exhaustion and the −15 prefix-accidental clearance.
  The visual question of distant horizontal episemata was answered by the
  G-E-2 approval of the placements shown.

### Separate follow-up work

- [Issue #211](https://github.com/OceanOSdev/gregorian-chant-editor/issues/211),
  Note entry pitches beyond staff positions −1 to 7: transcription UX
  work, separate from CN-5B and CN-6, with no bound or solution
  prescribed.
- Issue #205: the Firefox append findings (section 5).
- Issues #163, #183, #188 and #192 are outside the plan and stay open.

## 7. Retired: the manual layout-timing workflow

The plan (section 5.4) added a workflow run only by manual dispatch, at
CN-5B-3, "removed at the closeout, CN-5B-9, unless the owner asks to keep
it". This PR deletes `.github/workflows/layout-timing.yml`. It was never
triggered by pushes or pull requests, never a required check, and
separate from the Pages workflow, so no check, deployment or test
changes.

Kept: every measurement script under `scripts/verification/`
(`layout-timing/`, `long-group-timing/`, `long-group-usability/`,
`structural-availability-cost/`), which still run locally, and every
historical result, including the hosted series 10 and 11 of
[layout timing](../cn-5b-layout-timing/README.md) and the CN-5B-7 hosted
run, which link to their workflow runs. The workflow file remains in
the history at `deb268a`
([`layout-timing.yml`](https://github.com/OceanOSdev/gregorian-chant-editor/blob/deb268ac8b48a12326e881b87fdb3b905c97f32e/.github/workflows/layout-timing.yml)).

## 8. Status updates in this PR

- [CN-5B plan](../../plans/cn-5b-open-ended-note-groups.md): status line,
  CN-5B-9 section, section 5.4 and the G-F line of section 9.
- [ADR 0031](../../adrs/0031-open-ended-note-groups-as-neumatic-elements.md)
  status and the [ADR index](../../adrs/README.md).
- [Compositional neume architecture](../../plans/compositional-neume-architecture.md)
  status, whose CN-5B line was last updated at CN-5B-3.
- [Roadmap](../../roadmap.md).
- [Testing guide](../../testing.md) and
  [verification scripts guide](../../../scripts/verification/README.md):
  the hosted workflow is retired.

## 9. Gate G-F (owner, 2026-12-25)

The independent review of PR #212 at `64524a0` approved gate G-F and the
CN-5B-9 closeout. It accepted:

- the reconciliation of all nine final acceptance criteria;
- the permanent milestone evidence and owner decision references;
- the documented compatibility and performance exceptions;
- the bounded nature of the verification evidence;
- the outstanding rhythmic-sign verification items;
- the documented historical engraving limitations and deferred
  capabilities;
- the production smoke-check evidence;
- the retirement of the manually dispatched layout-timing workflow under
  section 5.4, with its scripts and historical results kept.

It asked for one clarification, made in section 4: every _valid_ legacy
file still loads; invalid legacy input keeps its rejection contract.
CN-6 is not begun and needs its own authorization.

## 10. Checks

- Post-merge `master` at `deb268a`, run
  [51696548457](https://github.com/OceanOSdev/gregorian-chant-editor/actions/runs/51696548457):
  all five jobs passed (Lint 13 s, Build 27 s, Format 41 s, Test 1 min
  52 s, E2E smoke 9 min 45 s).
- This branch: the format, lint and build checks and its hosted run are
  reported in the pull request. No test was added, changed or removed.
