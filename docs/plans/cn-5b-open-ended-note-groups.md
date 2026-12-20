# Plan: CN-5B open-ended note groups

Branch: `docs/cn-5b-implementation-plan` (this plan and status lines only)
Target: `master`, baseline `3623ba7` (ADR 0031 accepted, PR #194)
Status: **proposed (CN-5A.4), in review.** Planning only. Nothing here is
implemented, and CN-5B does not start until the owner approves this plan
and authorizes its first milestone.

Governing contracts:
[ADR 0031](../adrs/0031-open-ended-note-groups-as-neumatic-elements.md)
and the [CN-5A.3 design](../research/cn-5a/design.md). Where this plan and
those disagree, they win and the plan is corrected. Also in force:
[ADR 0029](../adrs/0029-derive-neume-figures-from-open-note-groups.md),
[ADR 0030](../adrs/0030-resolve-neume-engraving-as-explicit-constructions.md),
ADRs 0007, 0010, 0016, 0020, 0021, 0022 (as amended), 0026, 0027, 0028.
Parent plan:
[compositional neume architecture](compositional-neume-architecture.md),
milestone CN-5B.

## Problem and user-visible goal

Today a group must be one of 14 named figures of at most five notes.
Transcribing real chant runs into this constantly: the Note entry tool
refuses a pitch that does not extend a figure, stops at five notes, and
some short contours cannot be written at all.

After CN-5B a user can enter pitches continuously into one group of any
practical length, start a new group when they choose, and split or merge
groups afterwards. Every such group is drawn, selectable, editable,
playable and saved. Existing documents look and behave exactly as before.

## 1. What the code requires

Read at `3623ba7`. These facts decide the order of work.

- **Layout is typed on the figure.** `layoutChant` calls `figureOrThrow`
  for every group. `geometryInput(neume: Neume)`, the `neumeKind` fields
  of the layout types, `system-layout-assembly` and
  `buildNeumeGeometry(kind: GeometryKind, …)` all take a named figure.
  `addNoteModifiers` receives the kind as well as the construction.
- **Resolution is keyed on the figure.** `EngravingRequest.figure` is a
  `GeometryKind`; `resolveEngraving` switches on it.
  `EngravingConstruction.profile` is a closed list of named profiles, and
  `Junction` is the closed list of seven.
- **Junctions read the whole figure.** `joinPart` takes a `Joining` with
  the neume frame; several junctions need four pitches or the first
  pitch. `buildClimacus` stops at five notes.
- **Validity is one function.** `validateGroup` returns a figure or a
  rejection. About a dozen command call sites test the result of
  `validateGroup`, so they reject unnamed groups today and
  accept them the moment validity opens. `GroupNotes` is a tuple type of
  one to five; `groupNotes` returns null beyond five.
- **Other surfaces need a figure.** Playback rejects a score whose group
  has no figure, because the mora rules are figure rules. Accessible
  labels, the note context toolbar, the session’s deletion and movement
  announcements, the accidental controls and the note-entry preview all
  call `neumeFigure` and assume a result.
- **Persistence stores the kind.** The v10 record is a figure with a
  per-kind tuple. The clipboard validates with `validateGroup`.
- **Master is deployed.** The Pages workflow publishes every push to
  `master`, so each merged milestone is a production state.

## 2. Sequencing rule and the activation switch

The constraint that shapes everything: a production document must never
contain a group that the build cannot draw, edit, play and save. Since
validity is one function, opening it activates every command at once.
So everything else must be finished first.

**Proposed mechanism (owner decision O1).** One constant in the domain,
`openGroupsActive`, false in production until the activation milestone.
`validateGroup` and the technical limit consult it in one place each.
While it is false, no command, paste or file can produce an unnamed
group, and production behaviour is unchanged.

- Unit tests exercise the open domain by replacing that module.
- Browser tests exercise it through the existing dev-fixture server
  (`tests/e2e/fixtures/`), which substitutes the module for a dedicated
  set of specs. The production preview build is never built with it on.
- The domain does not read an environment variable or any browser API.
- The activation milestone sets it true and deletes it in the same PR.
  It is not a user setting, is never persisted and has no second state
  after CN-5B.

Without such a switch the alternatives are a long-lived integration
branch, or one very large activation PR that carries the domain, the
commands, note entry and the usability evidence together. Both make the
intermediate stages harder to verify independently. The switch is
recommended.

**No temporary format.** v11 is introduced once, in its final shape.
Nothing derived is stored at any stage.

## 3. Milestones

Each milestone is one reviewable PR against `master`, merged by the
owner. Each states what production does differently, which is “nothing”
for most. A milestone does not start before the previous one is merged,
except where noted.

| #       | Milestone                                               | Production change at merge                           | Depends on |
| ------- | ------------------------------------------------------- | ---------------------------------------------------- | ---------- |
| CN-5B-1 | Open-ended construction resolution                      | None. Not imported by production                     | –          |
| CN-5B-2 | General junction geometry, targets and obstacles        | None. Named figures take the unchanged path          | 1          |
| CN-5B-3 | Figure-optional geometry and layout                     | None. Equivalence for every existing document        | 2          |
| CN-5B-4 | Open domain, behind the switch; the deletion change     | Torculus/Porrectus middle-note deletion succeeds     | 3          |
| CN-5B-5 | Editor surfaces for figure-less groups                  | None                                                 | 3, 4       |
| CN-5B-6 | Native v11 and clipboard                                | Files are written as v11                             | 4          |
| CN-5B-7 | Note entry and long-group evaluation, behind the switch | None. **Owner gate** on usability and the limit      | 5, 6       |
| CN-5B-8 | Activation and transcription acceptance                 | **Open-ended note entry becomes available to users** | 7          |
| CN-5B-9 | Closeout                                                | None. Documentation and records                      | 8          |

### How this differs from the suggested decomposition

- **A layout stage is added (CN-5B-3).** The suggestion had none. The
  whole pipeline from `layoutChant` to `buildNeumeGeometry` is typed on a
  named figure, so making it accept a group without one is a milestone of
  its own, and an equivalence milestone for existing documents.
- **Geometry before domain.** The suggestion put domain types third and
  that order is kept: resolution, then junction geometry, then layout,
  and only then validity. It is required, not only preferred, by the
  sequencing rule.
- **Rhythmic marks and accidentals are split by layer**, not kept as one
  stage. Sign and accidental _placement_ on unnamed groups belongs with
  geometry (CN-5B-3). Mark _validity_ and accidental _ownership and
  effective pitch_ under editing belong with the domain and commands
  (CN-5B-4).
- **Editor surfaces get their own stage (CN-5B-5).** Labels, toolbars,
  announcements and playback each assume a figure. They are independent
  of persistence and can be verified separately.
- **Persistence comes after the domain and before note entry.** The v11
  reader validates through `validateGroup` and the technical limit, so it
  follows CN-5B-4. Saving must work the moment an unnamed group can
  exist, so it precedes activation.
- **Long-group evaluation precedes activation**, as its own gate, instead
  of being part of final verification.

### CN-5B-1: Open-ended construction resolution

Additive and pure. Production does not import it.

- A resolver for a group that is not a named figure, implementing the
  procedure of design section 2.3 row by row, with G11a, G12 and G13
  withheld. The withheld rules are not implemented in production code.
- Construction types extended for unnamed groups: the general junctions
  as new members of the closed junction type, and one non-named profile
  value. No kind, contour signature or named profile is added.
- Per-part rule provenance as an internal, derived diagnostic (design
  section 2.7). Not rendered, not stored.
- A single entry point that resolves any valid group: the named figure
  through today’s `resolveEngraving`, unchanged, otherwise the new
  procedure.

Verification gate:

- Named constructions: `resolve-engraving.test.ts` and
  `engraving-inventory.test.ts` pass unedited. A new test shows the
  single entry point returns, for every case of the CN-4 inventory with
  its authored variants, exactly what `resolveEngraving` returns.
- Totality and coverage over an enumeration at least as wide as the
  research one (every sequence of 1 to 7 notes with steps −2 to +2;
  19,531 groups): each resolves, parts tile the notes, no nesting.
- Determinism and transposition invariance over the same enumeration.
- No descending join except a diamond tail: zero, over the enumeration.
- Each row of the procedure has named boundary cases, including the rows
  the provisional rules would have taken.
- Wider intervals: sequences of 1 to 5 notes with steps of a third, a
  fifth and an octave, including positions off the staff.
- Long sequences: lengths 6 to 255 from deterministic generators (pure
  ascent, pure descent, alternation, repeated pitches, corpus melodies
  end to end), plus one of 1,000 notes to show there is no hidden bound
  in resolution itself.
- Build output byte-identical to the base by SHA-256, since nothing
  imports the module.

The research harness’s results are not evidence here. Its enumeration is
reused as a design for the test, and the production resolver must agree
with design section 2.3, not with the harness.

### CN-5B-2: General junction geometry, targets and obstacles

Additive. Reached only through tests, by drawing unnamed constructions
with `buildConstructionBody`.

- The six general junctions of design section 3.3, selected by the total
  function of section 3.4, including the explicit clear-gap last resort.
- Shared primitives extracted from the existing junctions where needed
  (column width, clear gap, diamond spacing, stem length, target
  clipping). No number is written twice.
- The Climacus builder’s four-diamond limit lifted.
- For each general junction: placement, ink, hit targets and pointer
  ownership, obstacle shafts, bounds (design section 3.5). The lyric
  anchor of an unnamed construction is `first-part`.

Verification gate:

- Geometry baseline: 295,090 cases on each side, identical key sets,
  0 changed, against the CN-5B base and the previous merge. The dump and
  enumeration are not modified.
- Supplemental geometry pins, command pins and every existing pointer
  and obstacle test pass unedited. Nothing is regenerated.
- Reduction evidence: on the inputs of the junction it descends from,
  each general junction yields the same placement, targets and
  obstacles.
- Junction inventory: every combination of preceding part, next part and
  pitch relation the resolver can produce over the enumeration is listed
  with its junction. The list is a test: it fails if a combination
  appears or disappears. The design recorded 74 for the first release;
  the production count is established here and explained if it differs.
- For every combination, over a pitch window stated in the test: no
  overlapping ink between parts other than at intended joins, every note
  has exactly one hit target, targets of one group do not overlap, and
  every declared shaft lies within the ink it stands for.
- The Clivis-to-Porrectus case is pinned.
- The clear gap is reached only by a test that injects a combination
  outside the table, and that test shows no throw, no overlap and a
  target for every note.
- New pins for unnamed constructions are captured once at the end of
  this milestone and are not regenerated afterwards in CN-5B without an
  owner decision.
- Visual review: contact sheets of every junction combination, and the
  comparisons with print where the corpus has an example, are produced
  for the owner. Approval of the drawings is a gate for CN-5B-8, not for
  this merge, because nothing here is visible in production.

### CN-5B-3: Figure-optional geometry and layout

An equivalence milestone. The pipeline accepts a group with no figure.
No production document contains one yet.

- `buildNeumeGeometry` and its callers take the figure as optional and
  resolve through the single entry point of CN-5B-1.
- Rhythmic-sign placement on unnamed groups (design section 4.1): the
  kind-keyed refinements apply where a note’s part is the element they
  were written for; elsewhere the general rule applies. Mora placement
  for the final note.
- Accidental geometry, ledger lines, bounds, lyric anchor and hit clips
  for unnamed groups. ADR 0021’s placement is unchanged.
- System layout, wrapping, custos, insertion slots and selection bounds
  for unnamed groups, with the existing isolated-oversize behaviour for a
  group wider than a system.
- `figureOrThrow` stops throwing for an unnamed group. A malformed group
  still fails loudly.

Verification gate:

- Geometry baseline and all pins, as in CN-5B-2.
- Layout equivalence: every bundled example and every v1 to v10 fixture
  lays out to the same result as at the base, compared by serialized
  layout. The existing bundled-example layout pins pass unedited.
- Rhythmic signs: existing sign tests pass unedited. New tests place
  both episemata on every note position of representative unnamed
  constructions and a mora on the final note, and assert no collision
  with ink, ledgers or other signs.
- Accidentals: sign before the group for groups of 2 to 255 notes; the
  above-note placement where ADR 0021 says so.
- Ledger runs correct across many parts, above and below the staff.
- Oversized layout, first measurement: documents holding one group of
  46, 64, 128 and 255 notes lay out, terminate, place every note, and
  report canvas bounds that contain all ink. Layout time for each is
  recorded locally and on the hosted runner (budgets in section 5).
- Each `it` stays near one second locally. No timeout is raised.
- Full Playwright suite, Chromium and Firefox, unchanged and passing.

### CN-5B-4: Open domain, behind the switch; the deletion change

- `GroupNotes` becomes a non-empty readonly array. The figure views and
  their per-kind tuples are unchanged.
- `validateGroup` returns “valid, no figure” for an unnamed group when
  the switch is on. Validity of a named figure is exactly today’s.
- Rules for unnamed groups (design section 4): both episemata on any
  note; mora on the final note only; no form; no liquescence.
- The technical limit, provisionally 255, as its own rejection in
  commands. It is worded as a technical limit, never as a rule of
  notation.
- Insert, delete, split and merge accept any contour when the switch is
  on. Identity, anchor and accidental rules are unchanged.
- **Unconditional, and the first user-visible change:** the
  directional-to-repeated deletion rejection is removed (ADR 0031
  decision 5). The result is a Bistropha, expressible in v10, so it does
  not wait for v11.
- `docs/commands-and-history.md` and `docs/domain-model.md` are updated
  for the deletion change in this PR.

Verification gate:

- Command-outcome differential with the switch off: for every case of
  the existing command family and supplemental inventories, the outcome
  equals the base outcome, except the deletion cases, which are listed
  exhaustively. `command-family-pins` and `command-supplemental-pins`
  change only in those cases; the change is shown case by case and is an
  owner-reviewed pin update, the only one in CN-5B.
- The deletion change: every Torculus and Porrectus with equal outer
  notes, with every mark combination. It succeeds exactly when the
  result is a valid Bistropha, keeps the group ID and the survivors’ IDs,
  order and marks, and is rejected unchanged otherwise.
- Differential with the switch on: every outcome that succeeds with it
  off is identical. New successes occur only where the off result was a
  rejection for contour or length.
- No silent loss: a property test over generated edits on decorated
  groups shows every mark on a surviving note is present afterwards on
  the same note ID, or the document is identical. Deliberate deletion
  removes exactly what belongs to the deleted note, and undo restores it.
- Accidentals, for insert, delete, split and merge on named and unnamed
  groups: ownership stays with the owning note; the canonical-owner rule
  holds; the effective pitch of every surviving note is unchanged or the
  edit is rejected by the existing guards.
- Identity: group and note IDs follow ADR 0029 for every command.
- Limit: 255 accepted, 256 rejected, in each command that can lengthen a
  group.
- Persistence is untouched: no file under `src/editor/persistence/`
  changes, and with the switch off every document is v10-expressible.

### CN-5B-5: Editor surfaces for figure-less groups

Behind the switch. Named figures behave as before.

- Accessible names: an unnamed group is described by its note count and
  its notes by number (design section 1.3).
- The note context toolbar, accidental controls, selection, deletion and
  movement announcements work without a figure.
- Mora, form and liquescence controls offer only what an unnamed group
  allows, and say why the rest is unavailable.
- Playback accepts unnamed groups, with mora validity from the unnamed
  rule.
- Keyboard navigation between notes and groups, and focus reveal, across
  a group of any length.
- No fallback indication anywhere (ADR 0031 decision 8).

Verification gate:

- Existing accessibility, toolbar, playback and selection suites pass
  unedited.
- Unit tests for each surface with unnamed groups.
- Playback: note order and count equal the document’s for unnamed and
  long groups; mora lengthening applies to the final note.
- Dev-fixture browser specs with the switch on: select, move, mark,
  delete and undo on an unnamed group; arrow-key traversal of a 64-note
  group keeps the focused note in view.

### CN-5B-6: Native v11 and clipboard

- Native v11 in its final shape: a kind-less group record with an ID, a
  non-empty note list and optional liquescence (design section 6.3).
- The writer always writes v11. No content-dependent choice.
- The v1 to v10 readers are unchanged and strict.
- The v11 reader validates with `validateGroup` and the technical limit.
  While the switch is off it therefore rejects a v11 file holding an
  unnamed group, as any invalid document.
- The clipboard validates with the same function and accepts passages
  copied by earlier builds.
- ADR 0016’s version history and `docs/domain-model.md` are updated.

At merge, files saved by the new build stop loading in older builds.
That is accepted by ADR 0031 and happens once.

Verification gate:

- Legacy acceptance: every v1 to v10 fixture loads to the same document
  as at the base. No existing reading pin in
  `persistence-baseline-pins.test.ts` is altered; pins for v11 are added.
- Legacy rejection: every record a legacy reader rejects at the base is
  still rejected, including a v10 record whose kind is not the figure of
  its notes and one whose notes form no figure. The rejection corpus is
  enumerated from the existing reader tests and extended with unnamed
  contours in each legacy version.
- v11 round trip, switch on: every valid group, named and unnamed, with
  every accepted mark and accidental, is equal after write and read. Run
  over the command inventories’ result documents and over generated
  unnamed groups up to the limit.
- v11 strictness: unknown fields, a stored kind, an empty note list, a
  group over the limit and any stored construction data are rejected.
- Bundled examples round-trip through v11 to equal documents.
- Size: a document at the 1 MiB limit made of long groups loads within
  the existing limit handling.
- Clipboard: a passage serialized by the base build pastes; a passage
  with unnamed groups keeps their marks; an over-limit paste is rejected.
- Browser: local persistence and clipboard specs pass, with v11 on disk.

### CN-5B-7: Note entry and long-group evaluation, behind the switch

Two parts in one milestone, because the second needs the first.

**Note entry.** The Note entry tool appends without contour or length
rejection when the switch is on, keeps Shift and **New group** as the
only ways to start a group, drops the messages that advised starting a
new group, and keeps its preview. The remaining rejections are authored
notation, accidental rules, unsafe pitch and the technical limit.

**Evaluation.** A recorded evaluation of groups at and below the limit,
in production code and in the browser, with the switch on in the dev
fixture. It is evidence for an owner decision, not a pass by default.

Measured, at group lengths 8, 32, 46, 64, 128 and 255, in a document the
size of the largest bundled example:

- layout time of the document;
- time from an appended note to the updated layout;
- time to compute the pointer preview for one candidate pitch, and the
  number of previews per pointer move;
- the same on the hosted runner.

Usability, at viewports 1440, 390 and 320 CSS pixels wide, for groups of
46, 128 and 255 notes, each asserted in Playwright:

- **Visible:** every note is drawn, and none is clipped by the canvas or
  a container.
- **Reachable:** every note can be scrolled into the viewport.
- **Selectable:** by pointer and by keyboard; the selection outline
  contains the group.
- **Editable:** move a note, set and clear a mark, insert and delete a
  note, split and merge, each in the middle and at both ends.
- **Playable:** playback runs to the end and follow-along keeps the
  sounding note in view.
- **Serializable:** save, reload, equal document.
- **Keyboard and assistive names:** traversal end to end; each note
  announces its number in the group.

**Owner gate.** The PR reports the measurements against the budgets of
section 5 and the usability results, with screenshots at each viewport.
The owner then decides whether whole-group wrapping stands and what the
final limit is. If any usability item fails, or a budget is exceeded, at
or below 255 notes, work stops (section 6). CN-5B-8 does not begin until
this gate is passed in writing.

### CN-5B-8: Activation and transcription acceptance

**This is the milestone at which open-ended note entry reaches users.**

- The switch is set and removed; the substituted module and its fixture
  wiring are deleted.
- Owning guides updated in the same PR: domain model, commands and
  history, layout and rendering, editor interactions, testing, glossary,
  roadmap.
- The engraving drawings of CN-5B-2 have the owner’s visual approval.

Verification gate:

- Every gate of CN-5B-1 to CN-5B-7 re-run on the activated build.
- The production bundle contains no reference to the switch.
- Full Playwright suite in Chromium and Firefox on the production
  preview, including the specs that ran against the dev fixture, now
  against the real build.
- New browser specs: continuous entry past five notes; split and merge
  of unnamed groups; the relaxed deletion; undo and redo of each; history
  depth across a long entry session.
- The practical transcription acceptance of section 4, performed in the
  browser and recorded.

### CN-5B-9: Closeout

Documentation only: the verification record for CN-5B, the status of the
plans and ADRs, the list of what was deferred to CN-6 with the evidence
gathered, and the final acceptance criteria of section 7 checked off.

## 4. Practical transcription acceptance

Performed at CN-5B-8 in the running application, by entering notes with
the Note entry tool, not by loading fixtures. Each exercise records what
was entered, a screenshot, and the saved file reloaded.

| Exercise                                        | Material                                                                 | Passes when                                                                                            |
| ----------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Continuous entry beyond five notes              | VA-1 (six ascending); a ten-note element                                 | Entered without interruption as one group; drawn; saved                                                |
| Previously unsupported short contours           | Every four- and five-note contour that is not a named figure, sampled    | Each can be entered where today the tool refuses                                                       |
| Repeated pitches within directional sequences   | PN-8 (`k` `k` `ki`), PN-11 (`igi` `igi`), a Torculus then a unison       | Entered as one group; repeated heads close, no cut                                                     |
| Multiple alternating directions                 | VA-6, PN-7, a six-note zigzag                                            | Entered as one group; no part overlaps another                                                         |
| Extended ascents and descents                   | VA-1; a seven-note ascent; a seven-note descent; VA-4; PN-12             | Podatus columns, the continuation for odd ascents, diamonds beyond four                                |
| Explicit boundaries, retrospective split, merge | BD-1, the 32-note melisma: entered uncut, then split at the printed cuts | The split result has the printed elements; merging two restores the earlier group; IDs follow ADR 0029 |
| Long melismatic passages                        | BD-1 uncut; the PN jubilus (PN-3 to PN-5) uncut                          | Usable as one group; then cut into elements                                                            |
| Preservation of decorated figures               | Every bundled example; a quilismatic Podatus; a liquescent pair          | Unchanged in appearance; extending a decorated figure is refused with a reason, nothing is dropped     |

**Faithful, placeholder, or deferred.** The acceptance record classifies
each of the 22 corpus examples, given its printed cuts, as one of:

- _Faithful._ CN-5B draws the printed constructions.
- _Placeholder construction._ The notes can be entered and saved, and are
  drawn by the withheld rules’ stand-ins: the contours of G11a (VA-5,
  OP-1, SL-1), G12 (VA-2) and G13 (VA-6).
- _Not expressible until CN-6._ The print needs something CN-5B does not
  allow: a quilisma inside a longer element (PN-3, PN-11, SL-1), a
  square where the default is a diamond (BD-1-alt), a
  liquescent shape at the end of a longer element, a mora inside an
  element.

An isolated virga and a liquescent pair after a cut are expressible
today as their own groups and stay so. The research measured 14 of 22
examples reproduced exactly by the first-release rules when forms were
allowed inside elements; CN-5B does not allow them, so the number of
faithful examples is established by this exercise, not assumed.

## 5. Measurable criteria and budgets

Budgets are proposed for owner confirmation (decision O2). They are
checked on production code. The first measurements are taken in CN-5B-3
and the decision is made at CN-5B-7.

| Quantity                                                   | Budget                                                        |
| ---------------------------------------------------------- | ------------------------------------------------------------- |
| Layout of every existing bundled example                   | No more than 10% slower than the CN-5B base, local and hosted |
| Pointer preview for one candidate, group of up to 64 notes | 16 ms locally                                                 |
| Pointer preview for one candidate, group of 255 notes      | 50 ms locally                                                 |
| Appended note to updated layout, group of 255 notes        | 100 ms locally                                                |
| Any single unit test                                       | About 1 s locally; never a raised timeout                     |
| Resolution cost                                            | Linear in the group length, shown at 255 and 1,000 notes      |

Fixed criteria, not budgets:

- Geometry baseline: 0 changed of 295,090, at every milestone.
- Existing pins: none regenerated, except the deletion cases of
  CN-5B-4, shown case by case.
- Legacy readers: identical acceptance and identical rejection.
- Resolution: 0 unresolved groups, 0 descending joins, 0 uses of the
  clear gap by a valid group.
- Hit targets: exactly one per note; 0 overlaps within a group.
- Marks: 0 silent losses.

## 6. Stop conditions and owner gates

Stop, change nothing further, and report the evidence with options if:

- any geometry baseline case changes, or the dump or enumeration would
  need to change;
- an existing pin, assertion or bundled example would need to change,
  other than the deletion cases of CN-5B-4;
- a legacy reader would accept or reject differently;
- a named figure would resolve to a different construction;
- resolution cannot be made total without a rule the design does not
  contain, or a valid group reaches the clear gap;
- a general junction cannot be written from shared primitives without
  changing an existing junction’s output;
- a mark on a surviving note would have to be dropped or moved for an
  edit to succeed;
- ADR 0021’s semantics would have to change;
- a budget of section 5 is exceeded;
- **an oversized group is not usable under whole-group wrapping.** The
  evidence and the alternatives go to the owner. The limit is not
  lowered, notes are not clipped, no stored cut is introduced and no
  system fragmentation is implemented without approval;
- any milestone would leave production able to hold a document it cannot
  draw, edit, play or save;
- a withheld rule (G11a, G12, G13) would be needed to pass a gate.

Owner gates:

| Gate | When           | Decision                                                            |
| ---- | -------------- | ------------------------------------------------------------------- |
| G-A  | Before CN-5B-1 | Approval of this plan, with O1 to O4                                |
| G-B  | CN-5B-4        | The case-by-case pin change for the relaxed deletion                |
| G-C  | CN-5B-6        | Writing v11 from that merge onward                                  |
| G-D  | CN-5B-7        | Whole-group wrapping stands; the final technical limit              |
| G-E  | Before CN-5B-8 | Visual approval of the junction drawings; authorization to activate |
| G-F  | CN-5B-9        | Final acceptance                                                    |

## 7. Final acceptance criteria

CN-5B is complete when all of these hold on `master`:

1. A user can enter more than five notes into one group, enter any
   contour, and split and merge groups, in the deployed application.
2. Every valid group is drawn, selectable, editable, playable and saved,
   up to the final technical limit, at the three viewport widths.
3. Every existing document loads, looks and behaves as at the CN-5B
   base: geometry baseline unchanged, pins unchanged except the reviewed
   deletion cases, legacy readers identical.
4. Resolution is total, deterministic, flat and covering, with no
   descending join and no use of the clear gap, over the stated
   enumerations.
5. No mark is silently lost by any command; ADR 0021 holds under every
   structural edit.
6. Native v11 is the only written format and round-trips every valid
   group; nothing derived is stored.
7. G11a, G12 and G13 are not in force. No kind was added to the
   vocabulary. No fallback indication is shown.
8. The transcription acceptance of section 4 is recorded, with each
   corpus example classified.
9. The owning guides and ADR records describe the behaviour as
   implemented, and the deferred work is listed for CN-6.

## 8. Scope and exclusions

In scope: the nine milestones above.

Not in scope, and not to be done under this plan:

- Rules G11a, G12 and G13, and any other new musical rule.
- Authored forms, explicit square or diamond, stems or alternative
  constructions in unnamed groups; a standalone quilisma head;
  liquescence on longer groups; mora on other than the final note of an
  unnamed group; accidentals inside a group. These are CN-6.
- Breaking a group across systems, authored cut sizes, GABC interchange.
- A user-facing fallback indication.
- Consolidating an existing junction with a general one.
- New named figures, kinds or profiles.
- Regenerating existing geometry pins, raising a timeout, or changing
  the test of issue #183. Issues #163, #183, #188 and #192 are outside
  this plan.

## 9. Open questions for the owner

- **O1.** The activation switch of section 2, or one of the
  alternatives.
- **O2.** The budgets of section 5.
- **O3.** Whether the relaxed deletion ships at CN-5B-4, ahead of
  activation, as proposed, or waits for CN-5B-8.
- **O4.** Whether writing v11 may begin at CN-5B-6, before users can
  create anything that needs it. The alternative is to hold the v11
  writer behind the same switch, which leaves no production change until
  activation but activates more at once.

## 10. Delivery

Each milestone is implemented on its own branch after its authorization,
committed, and opened as a PR against `master`. Each PR reports the
changes, the gate results with their commands and counts, the caveats,
any deviation from this plan, and what remains for review. The owner
merges.
