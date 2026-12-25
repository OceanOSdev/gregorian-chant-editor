# Plan: CN-5B open-ended note groups

Branch: `docs/cn-5b-implementation-plan` (this plan and status lines only)
Target: `master`, baseline `3623ba7` (ADR 0031 accepted, PR #194)
Status: **accepted** (owner, 2026-12-19, PR #195 at `da526b4`; gate G-A).
CN-5B-1 is authorized; each later milestone needs its own authorization.
CN-5B-1 to CN-5B-8 are merged (PRs #196 to #210); CN-5B-9, the closeout,
is accepted at gate G-F (owner, 2026-12-25, independent review of PR #212 at `64524a0`). **CN-5B is complete**
([closeout record](../verification/cn-5b-closeout/README.md)).
The decomposition and ordering were accepted in principle at the review of
`3e7c0d1`; the second revision records decisions O1 to O4 and six
refinements, and acceptance adds decisions O5 and O6
([section 9](#9-owner-decisions)). The contract below is unchanged by
acceptance.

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
playable and saved. Existing documents load, look and behave as before,
with the two approved exceptions stated in
[section 7](#7-final-acceptance-criteria).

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
  `Junction` is the closed list of seven, and `joinPart` and
  `construction-obstacles` switch over it exhaustively.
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

**The mechanism (owner decision O1, accepted).** One constant in the
domain, `openGroupsActive`, false in deployed production until CN-5B-8.
It is the only activation mechanism. `validateGroup`, the technical
limit and, from CN-5B-6, the choice of native writer consult it. Nothing
else does.

What it is not: a user-accessible toggle, a URL parameter, a browser
storage setting, a runtime environment variable, or a feature-toggle
framework. The application has no code path that can change it at run
time. It is a compile-time constant in one module.

**How tests reach the enabled state.**

- _Unit tests_ replace the module. Suites whose behaviour depends on the
  state run in both states, disabled and enabled.
- _Browser tests, development server._ The existing dev-fixture server
  substitutes the module for a dedicated set of specs.
- _Browser tests, optimized build._ The Playwright server script builds a
  second, production-style optimized bundle with the module substituted,
  into its own ignored output directory, and serves it on its own port.
  Performance and oversized-group acceptance run against this build, not
  only against the development server (section 5).

Both browser configurations are established in CN-5B-5, the first
milestone with enabled editor surfaces to drive (owner decision 2 of the
CN-5B-4 review). Until then the enabled state is reached by unit tests
only.

The substitution is passed programmatically by the test server script.
It is not an environment variable and not an option of the application’s
Vite configuration or of any `package.json` script.

**Keeping enabled builds out of deployment.**

- `npm run build`, which the Pages workflow runs, has no substitution
  path: the application’s Vite configuration does not know the switch.
- The enabled bundle is written only under the Playwright output
  directory, never to `dist`, and that directory is ignored by Git.
- A unit test asserts the constant in source is false.
- A check on the ordinary production preview asserts disabled behaviour:
  an unsupported contour is still refused there. It runs in the existing
  browser suite until activation.
- The Pages workflow is not changed by any milestone before CN-5B-8.

**Ingress while disabled.** Each milestone from CN-5B-4 to CN-5B-7
carries a test that no document-ingress path can introduce an unnamed
group in the disabled state. The implementing PR enumerates the paths
from the code; at least: every command, the Note entry tool and its
preview, toolbar insertion, paste, file import, local-persistence
hydration and autosave recovery, cross-tab updates, bundled examples,
and undo and redo. For each, unnamed or over-length content is rejected
and the document is unchanged.

**Removal.** CN-5B-8 sets the constant true and, in the same PR, deletes
it, every branch on it, the v10 writer path, the substituted module, the
second build and the fixture wiring. Nothing temporary survives
activation.

**No temporary format.** v11 is introduced once, in its final shape.
Nothing derived is stored at any stage.

## 3. Milestones

Each milestone is one reviewable PR against `master`, merged by the
owner. Each states what production does differently, which is “nothing”
for most. A milestone does not start before the previous one is merged,
except where noted.

| #       | Milestone                                               | Production change at merge                                                        | Depends on |
| ------- | ------------------------------------------------------- | --------------------------------------------------------------------------------- | ---------- |
| CN-5B-1 | Open-ended construction resolution                      | None. Not imported by production                                                  | –          |
| CN-5B-2 | General junction geometry, targets and obstacles        | None. Named figures take the unchanged path                                       | 1          |
| CN-5B-3 | Figure-optional geometry and layout                     | None. Equivalence for every existing document                                     | 2          |
| CN-5B-4 | Open domain, behind the switch; the deletion change     | Torculus/Porrectus middle-note deletion succeeds                                  | 3          |
| CN-5B-5 | Editor surfaces for figure-less groups                  | None                                                                              | 3, 4       |
| CN-5B-6 | Native v11 and clipboard                                | Reads v11. Still writes v10                                                       | 4          |
| CN-5B-7 | Note entry and long-group evaluation, behind the switch | None. **Owner gate** on usability and the limit                                   | 5, 6       |
| CN-5B-8 | Activation and transcription acceptance                 | **Open-ended note entry becomes available to users.** v11 becomes the sole writer | 7          |
| CN-5B-9 | Closeout                                                | None. Documentation and records                                                   | 8          |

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
  exist, so it is finished before activation. The production writer
  changes only at activation (owner decision O4).
- **Long-group evaluation precedes activation**, as its own gate, instead
  of being part of final verification.

### CN-5B-1: Open-ended construction resolution

Additive and pure. Production does not import it.

- A resolver for a group that is not a named figure, implementing the
  procedure of design section 2.3 row by row, with G11a, G12 and G13
  withheld. The withheld rules are not implemented in production code.
- **New types beside the existing ones, not inside them.** The existing
  `Junction`, `EngravingPart`, `EngravingProfile` and
  `EngravingConstruction` types are not changed in this milestone. The
  resolver’s output is a new, wider construction type, defined in a new
  module: its junction is `Junction` or a new closed `GeneralJunction`
  type, and its profile is a named profile or one non-named value. An
  existing construction is assignable to the wider type; the reverse is
  not. No kind, contour signature or named profile is added.
- **Why this stays compile-safe.** `joinPart` and the obstacle derivation
  switch exhaustively over `Junction` and keep doing so, over an
  unchanged type. No production consumer is typed on the wider type in
  this milestone, so none needs a handler for a general junction: there
  is no placeholder case, no `default` branch, no thrown “not
  implemented”, and no loosened exhaustiveness check. The geometry
  consumers are widened in CN-5B-2, in the same PR that implements each
  general junction, so every new case arrives with its handler.
- **Input contract.** The new resolver takes staff positions and the
  authored appearance of each note: two readonly arrays of equal length,
  at least one. It does not take a `NoteGroup` or `GroupNotes`, so it is
  independent of the production tuple type, which stays bounded at five
  until CN-5B-4. Preconditions, stated and tested: no note carries an
  authored form, and the group is not liquescent, since an unnamed group
  allows neither. It reads no ID. Episemata and mora do not affect the
  construction. A request outside the contract is rejected by a defined
  error, not resolved to something arbitrary.
- Per-part rule provenance as an internal, derived diagnostic (design
  section 2.7). Not rendered, not stored.
- A single entry point that resolves any valid group to the wider type:
  the named figure through today’s `resolveEngraving`, unchanged,
  otherwise the new procedure. Production does not call it yet.

Verification gate:

- Named constructions: `resolve-engraving.test.ts` and
  `engraving-inventory.test.ts` pass unedited. A new test shows the
  single entry point returns, for every case of the CN-4 inventory with
  its authored variants, exactly what `resolveEngraving` returns.
- **Invariants, asserted on every resolution the tests perform**, not
  only on enumerated ones: the parts tile the notes in order with no gap
  or overlap; no nesting; every junction is the one the selection table
  gives; no part starts below the one before it except a diamond tail;
  the result is equal after transposition and on repetition.
- **Bounded enumerations.** Every sequence of 1 to 7 notes with steps −2
  to +2 (19,531 groups), and sequences of 1 to 5 notes with steps of a
  third, a fifth and an octave, including positions off the staff. These
  are bounded evidence. They do not prove the property for every group.
- **Totality by case analysis.** A test over the procedure’s own state
  space: for every cursor state (the pair of run lengths, capped where
  rows stop distinguishing them, and the lookahead conditions) exactly
  one row applies. This is the argument for totality; the enumerations
  support it.
- **Generated groups, fixed seeds.** Long groups of 6 to 255 notes from
  deterministic generators (pure ascent, pure descent, alternation,
  repeated pitches, corpus melodies end to end) and from seeded random
  walks with steps up to an octave, plus one of 1,000 notes to show no
  hidden bound in resolution. Each with generated authored appearance:
  episemata on arbitrary notes and a mora on the final note.
- Each row of the procedure has named boundary cases, including the rows
  the provisional rules would have taken.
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
  has exactly one hit target, and targets of one group do not overlap.
  _Amended at the CN-5B-2 review of `d8cb8c2`:_ the one exception is
  existing overlaps of the approved Torculus's own targets. A pair
  qualifies only within a Torculus part, only where the standalone
  approved builder overlaps the same pair, and only if the composed
  overlap is no larger. The review authorized the first/third pair. The
  first/second pair, which overlaps only on the contour up two, down one,
  was found while narrowing the exception; the owner accepted it at the
  review of `ab07c7b`, under the same conditions.
- **Obstacles, as ADR 0030 defines them.** Obstacles are conservative
  stand-ins for sign placement, not painted ink, and the tests do not
  require a shaft to lie inside ink. They verify instead:
  - _coverage_: every note head has its obstacle, and every join that
    draws a stem or stroke declares a shaft, with none missing and none
    duplicated;
  - _placement_: each shaft stands at the column of the stem it
    represents and spans at least that stem’s vertical extent, except
    where a junction's partition must equal its ancestor's. The rising
    Porrectus's shaft ends at the preceding head's centre, as
    `resupinus-stem`'s does. Its stem's final portion is shown instead
    never to change a sign placement (CN-5B-2 review);
  - _partition_: obstacles keep the fixed order and the conservative
    partitions the existing architecture uses, and each general
    junction’s obstacles equal its ancestor’s on the ancestor’s inputs;
  - _outcome_: a vertical episema placed with these obstacles, on every
    note of every combination, does not touch painted ink.
    The same generated long, wide-interval and marked groups as CN-5B-1
    are drawn here, with the same checks.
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
  recorded locally and on the hosted runner, by the protocol of
  section 5.
- Each `it` stays near one second locally. No timeout is raised.
- Full Playwright suite, Chromium and Firefox, unchanged and passing.

Owner decisions at the review of PR #198 at `8bcfa05` (2026-12-20):

- The left-of-ink vertical-episema fallback for unnamed groups is
  approved; design section 4.1 is amended. Total placement for every long
  marked group remains an obligation before the domain opens.
- Oversized layout: the canvas may grow for genuinely long groups,
  through a bounded, length-aware rule that keeps the Stage 11A
  protection against extreme intervals. The 255-note limit is not
  lowered, and there is no system fragmentation or stored cut.
- Timing: the local Firefox result is inconclusive. Browser series use a
  fresh page each, and development-build results are reported apart as
  context. The hosted measurement runs immediately after the CN-5B-3
  merge, since the workflow can be dispatched only from `master`.
  CN-5B-4 does not begin until the hosted results are recorded and
  reviewed. An exceeded budget or an inconclusive result needs an
  explicit owner decision.

### CN-5B-4: Open domain, behind the switch; the deletion change

**Preflight: rhythmic-sign placement** (owner, 2026-12-20, after the
review of PR #199). Before the domain opens, the obligation of design
section 4.1 is resolved in its own PR, which changes no domain, command or
persistence behaviour ([record](../verification/cn-5b-4-rhythmic-signs/README.md)):

- The preflight audit found that a horizontal episema could be silently
  lost on a crowded unnamed group. The approved remedy adds further outer
  rows after the existing candidates, deterministic and bounded, with an
  invariant error behind them. Existing placements, and named figures'
  geometry, are unchanged. Design section 4.1 records it as a refinement.
- Mora placement throws an invariant error, never omits, when its columns
  run out or more than two notes of a group are marked. These are
  invariants, not validity rules.
- Vertical episemata, and prefix accidentals beside left-of-ink ticks, are
  investigated and reported. The record separates what is established by
  argument from bounded empirical evidence and the remaining uncertainty.
- The domain widening below waits for the owner's review of the preflight.
- Owner disposition at the review of PR #200 (2026-12-20): further
  episema rows are built lazily and for unnamed groups only, with a local
  bound of six rows. The vertical-episema and prefix-accidental evidence
  is accepted as sufficient to proceed behind the disabled switch. That
  accepts bounded evidence, not a proof. Carried forward, before
  production activation: any vertical-episema counterexample must be
  addressed; prefix-accidental clearance at the unobserved −15 offset
  stays a verification item, with no speculative change; distant
  horizontal episemata stay visual-review items under the preactivation
  gates. No engraving-driven domain restriction is introduced.
- Implementation (2026-12-20, PR #201), awaiting independent review and
  gate G-B. The [record](../verification/cn-5b-4-open-domain/README.md)
  holds the evidence.
- Owner decisions on the three deviations reported by the implementation
  (preliminary review of PR #201, 2026-12-20), accepted and written into
  this plan:
  1. The G-B pins are the deletion outcome digest in
     `deletion-normalization.test.ts` and the affected named tests, not
     `command-family-pins` and `command-supplemental-pins`, which run no
     note deletion (verification gate below).
  2. The enabled browser configurations of section 2 (the dev-fixture
     specs and the isolated optimized build) are deferred to CN-5B-5,
     which must establish both without affecting the production
     deployment (CN-5B-5 below). The CN-5B-4 enabled evidence is unit
     level.
  3. With the switch off, every group outside the named vocabulary, a
     group of more than five notes included, keeps today's
     `unsupported-contour` rejection. The distinct `technical-limit`
     rejection applies only with the switch on.

- `GroupNotes` becomes a non-empty readonly array. The figure views and
  their per-kind tuples are unchanged.
- `validateGroup` returns “valid, no figure” for an unnamed group when
  the switch is on. Validity of a named figure is exactly today’s.
- Rules for unnamed groups (design section 4): both episemata on any
  note; mora on the final note only; no form; no liquescence.
- The technical limit, provisionally 255, as its own rejection in
  commands. It is worded as a technical limit, never as a rule of
  notation.
- The switch is introduced here, false.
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
  exhaustively. Neither `command-family-pins` nor
  `command-supplemental-pins` runs note deletion, so neither changes. The
  deletion pins are the outcome digest of `deletion-normalization.test.ts`
  and the named deletion tests (owner decision 1 above). Their change is
  shown case by case and is an owner-reviewed pin update under gate G-B.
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
- **Limit boundary**, for each command that can lengthen a group
  (insert, merge, paste; note entry in CN-5B-7): a result of 255 notes is
  accepted and a result of 256 is rejected with the technical-limit
  rejection, the document unchanged. A merge is rejected when the sum
  exceeds 255 and accepted at exactly 255.
- **At the limit, the other operations work.** On a 255-note group:
  moving a note, setting and clearing marks, deleting a note and
  splitting all succeed. After one deletion an insertion succeeds and
  returns the group to 255; the next is rejected.
- **Disabled state.** With the switch off, every command outcome equals
  the base except the deletion cases, and no ingress path yields an
  unnamed or over-length group (section 2).
- The relaxed deletion obeys every other invariant: authored-notation
  rejections and the accidental guards still apply to it.
- Persistence is untouched: no file under `src/editor/persistence/`
  changes, and with the switch off every document is v10-expressible.

### CN-5B-5: Editor surfaces for figure-less groups

Behind the switch. Named figures behave as before.

- Accepted as complete by the owner with the final review of PR #202
  (2026-12-20); the
  [record](../verification/cn-5b-5-editor-surfaces/README.md) holds the
  evidence and the owner decisions.

- Accessible names: an unnamed group is described by its note count and
  its notes by number (design section 1.3).
- The note context toolbar, accidental controls, selection, deletion and
  movement announcements work without a figure.
- Mora, form and liquescence controls offer only what an unnamed group
  allows, and say why the rest is unavailable.
- Playback accepts unnamed groups, with mora validity from the unnamed
  rule.
- Keyboard navigation between notes and groups, and focus reveal, across
  a group of any length. The navigation contract is the existing Tab and
  Shift+Tab note traversal; Arrow Up and Arrow Down keep their pitch-editing
  behavior, and no key binding is added (owner decision, PR #202 review).
- No fallback indication anywhere (ADR 0031 decision 8).

Verification gate:

- Existing accessibility, toolbar, playback and selection suites pass
  unedited.
- Unit tests for each surface with unnamed groups.
- Playback: note order and count equal the document’s for unnamed and
  long groups; mora lengthening applies to the final note.
- Dev-fixture browser specs with the switch on: select, move, mark,
  delete and undo on an unnamed group; uninterrupted Tab traversal through
  all 64 notes of a 64-note group, then Shift+Tab back through all 64,
  checks focus and keeps the focused note in view at every transition
  (amended from “arrow-key traversal” by the owner decision above).
- **The enabled browser configurations, deferred here from CN-5B-4**
  (owner decision 2 of the CN-5B-4 review). This milestone establishes
  the dev-fixture substitution and the isolated optimized build of
  section 2, with its own ignored output directory and port. The
  safeguards of section 2 must hold: no `dist` output, no path from
  `npm run build` or the Pages workflow, and the production preview
  still refusing an unsupported contour.

### CN-5B-6: Native v11 and clipboard

The final v11 reader and writer are implemented and verified here. The
production writer does not change yet (owner decision O4).

- Authorized by the owner with the final review of PR #202 (2026-12-20).
  Implementation (2026-12-20) awaits independent review and gate G-C; the
  [record](../verification/cn-5b-6-native-v11/README.md) holds the schema,
  the examples, the evidence and the three owner-authorized assertion
  changes.

- Native v11 in its final shape: a kind-less group record with an ID, a
  non-empty note list and optional liquescence (design section 6.3).
  There is no intermediate wire format.
- **Reader.** The v11 reader is active in production from this merge. It
  validates with `validateGroup` and the technical limit, so in the
  disabled state it rejects a v11 file holding an unnamed group, as any
  invalid document. The v1 to v10 readers are unchanged and strict.
- **Writer.** Both writers exist until activation. Which one writes
  depends only on the activation state: v10 while disabled, v11 while
  enabled. It never depends on the document’s contents. Deployed
  production therefore keeps writing v10, byte for byte as today, and
  enabled test builds write v11.
- The clipboard validates with the same function and accepts passages
  copied by earlier builds.
- ADR 0016’s version history and `docs/domain-model.md` are updated to
  describe v11 and the staged writer.

At merge, production gains the ability to read v11 and nothing else
changes. A file written by a later build with only named groups loads; one
with unnamed groups is refused until activation.

Verification gate:

- **Disabled state, production behaviour.** The writer’s output is
  byte-identical to the base for every bundled example and every
  persistence fixture. No existing pin in
  `persistence-baseline-pins.test.ts` is altered. No file ingress yields
  an unnamed group.
- Legacy acceptance: every v1 to v10 fixture loads to the same document
  as at the base, in both states.
- Legacy rejection: every record a legacy reader rejects at the base is
  still rejected, in both states, including a v10 record whose kind is
  not the figure of its notes and one whose notes form no figure. The
  rejection corpus is enumerated from the existing reader tests and
  extended with unnamed contours in each legacy version.
- v11 round trip, enabled: every valid group, named and unnamed, with
  every accepted mark and accidental, is equal after write and read. Run
  over the command inventories’ result documents and over generated
  unnamed groups up to the limit. New pins for v11 bytes are added.
- v11 read, disabled: a v11 file of named groups loads to the same
  document as its v10 form; one with an unnamed group is rejected.
- v11 strictness: unknown fields, a stored kind, an empty note list, a
  group over the limit and any stored construction data are rejected.
- Writer selection: a test shows the version written is a function of
  the activation state alone, over documents with and without unnamed
  groups.
- Size: a document at the 1 MiB limit made of long groups loads within
  the existing limit handling.
- **Every persistence surface, in both states**: local persistence,
  autosave and its recovery, cross-tab protection, file export and
  import, and the clipboard. Disabled: behaviour and bytes as at the
  base. Enabled: v11 on disk, unnamed groups preserved with their marks,
  an over-limit paste rejected, a passage serialized by the base build
  still pastes.
- Browser: the local-persistence and clipboard specs pass unchanged
  against the production preview, and their enabled counterparts pass
  against the enabled builds.

### CN-5B-7: Note entry and long-group evaluation, behind the switch

Two parts in one milestone, because the second needs the first.

- Authorized by the owner with the final review of PR #203 (2026-12-20).
  Implementation (2026-12-22); the G-D architectural and performance
  decisions are recorded (O10), and final merge authorization awaits the
  final independent review. The
  [record](../verification/cn-5b-7-long-groups/README.md) holds the
  evidence, including the Firefox append budget breach and the
  inconclusive layout comparison, both accepted at G-D, and the
  short-group diagnostic the owner authorized after them.

**Note entry.** The Note entry tool appends without contour or length
rejection when the switch is on, keeps Shift and **New group** as the
only ways to start a group, drops the messages that advised starting a
new group, and keeps its preview. The remaining rejections are authored
notation, accidental rules, unsafe pitch and the technical limit.

**Evaluation.** A recorded evaluation of groups at and below the limit,
in production code and in the browser, in the enabled state. It follows
the protocol of section 5 and is run on the enabled optimized build as
well as on the development server. It is evidence for an owner decision,
not a pass by default.

Measured, at group lengths 8, 32, 46, 64, 128 and 255, in a document the
size of the largest bundled example: the four quantities of section 5.2.

Usability, at viewports 1440, 390 and 320 CSS pixels wide, for groups of
46, 128 and 255 notes, each asserted in Playwright on the enabled
optimized build:

- **Visible:** every note is drawn, and none is clipped by the canvas or
  a container.
- **Reachable:** every note can be scrolled into the viewport.
- **Selectable:** by pointer and by keyboard; the selection outline
  contains the group.
- **Editable:** move a note, set and clear a mark, delete a note, split
  and merge, each in the middle and at both ends.
- **Playable:** playback runs to the end and follow-along keeps the
  sounding note in view.
- **Serializable:** save, reload, equal document.
- **Keyboard and assistive names:** traversal end to end; each note
  announces its number in the group.

**Structural edits (O7).** Split, merge and mid-group insertion have no
editor control, so in this milestone they are verified as commands, and
the browser exercises below use the documents they produce. Where the
lists below say "split and merge" or "inserting a note", the browser part
means those documents, not a user interaction.

**At the limit.** The 255-note exercises never require a 256th note.
Supported operations and correctly rejected ones are checked separately:

- _Supported at 255:_ everything in the list above. Insertion is
  exercised at 254, bringing the group to 255.
- _Correctly rejected at 255:_ appending with the Note entry tool,
  inserting a note, a merge or paste whose result would exceed 255. Each
  leaves the document unchanged and gives the technical-limit message,
  and the preview shows no candidate that would be accepted.
- _After deletion:_ deleting one note from a 255-note group, then
  appending or inserting, succeeds; the following one is rejected.

**Owner gate.** The PR reports the measurements against the budgets of
section 5 and the usability results, with screenshots at each viewport.
The owner then decides whether whole-group wrapping stands and what the
final limit is. If any usability item fails, or a budget is exceeded or
the measurements are inconclusive, at or below 255 notes, work stops
(section 6). CN-5B-8 does not begin until this gate is passed in
writing.

### CN-5B-8: Activation and transcription acceptance

**This is the milestone at which open-ended note entry reaches users.**

It does not begin before the separately authorized milestone that
designs and implements the split, merge and mid-group insertion controls
(owner decision O7) is reviewed and merged. Its browser acceptance of
split and merge below is not waived. That milestone's interaction design,
for review, is [structural editing controls](structural-editing-controls.md).

- Status (2026-12-23): the structural-editing milestone is accepted and
  merged (PR #208, `18b2fd9`). The
  [G-E review package](../verification/cn-5b-g-e-review/README.md) is
  accepted; its technical decisions are O11, and the owner's visual
  approvals and the authorization of CN-5B-8 are O12 (section 9). Gate G-E
  is closed and CN-5B-8 is authorized.
  CN-5B-8 is accepted (PR #210; the owner's manual testing and visual
  transcription acceptance on 2026-12-24, question 4); its
  [verification record](../verification/cn-5b-8-activation/README.md)
  holds the changed-test ledger, the retired pins, the inventory
  reconciliation, the gate reruns and the transcription acceptance.

- The switch is set and removed, with every branch on it, the
  substituted module, the second optimized build and the fixture wiring.
- **The writer becomes v11.** The temporary writer selection and the v10
  writer path are deleted. Native v11 is the sole writer from this merge;
  files saved afterwards do not load in older builds. All legacy readers
  stay, strict.
- Owning guides updated in the same PR: domain model, commands and
  history, layout and rendering, editor interactions, testing, glossary,
  roadmap.
- The engraving drawings of CN-5B-2 have the owner’s visual approval.

Verification gate:

- Every gate of CN-5B-1 to CN-5B-7 re-run on the activated build.
- The source and the production bundle contain no reference to the
  switch, the substitution or the v10 writer.
- Pins for v10 writer bytes are retired with the writer, under gate G-E,
  shown one by one; v10 reading pins stay.
- Persistence surfaces re-verified on the real build: local persistence,
  autosave and recovery, export and import, clipboard, all v11.
- Full Playwright suite in Chromium and Firefox on the production
  preview, including the specs that ran against the enabled builds, now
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

- Status (2026-12-25): accepted at gate G-F (owner, 2026-12-25, independent review of PR #212 at `64524a0`). The
  [closeout record](../verification/cn-5b-closeout/README.md) reconciles
  the nine criteria of section 7 one by one, documents the compatibility
  and performance exceptions, and consolidates the deferred capabilities
  and open questions. The manual layout-timing workflow of section 5.4 is
  removed; its scripts and results stay.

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

**The acceptance record.** For each of the 22 corpus examples, entered
with its printed cuts, the record answers four independent questions. An
example can need both a placeholder construction and a CN-6 capability;
the answers are not exclusive categories.

1. **Structural constituents.** Do the parts CN-5B draws match the
   printed constituents: the same notes in the same shapes? Yes, or the
   list of constituents that differ. This is a comparison of
   construction, read from the resolver, not a judgement of appearance.
2. **Withheld rules involved.** Which of G11a, G12 and G13, if any, the
   print’s construction needs, and what stands in. Expected: G11a for
   VA-5, OP-1 and SL-1; G12 for VA-2; G13 for VA-6.
3. **CN-6 capabilities required.** Which deferred authored notation the
   print needs. Expected: a quilisma inside a longer element (PN-3,
   PN-11, SL-1); a square where the default is a diamond (BD-1-alt); and,
   where they occur, a liquescent shape at the end of a longer element
   or a mora inside an element. SL-1 appears under both 2 and 3.
4. **Visual engraving approval.** Whether the owner approves the drawing
   of the constituents that do match: spacing, joins, stems. Recorded
   separately and by the owner. A structural match is not visual
   approval, and visual approval of a placeholder is not approval of the
   withheld rule.

An isolated virga and a liquescent pair after a cut are expressible
today as their own groups and stay so. The research measured 14 of 22
examples reproduced exactly by the first-release rules when forms were
allowed inside elements; CN-5B does not allow them, so the counts under
each question are established by this exercise, not assumed.

## 5. Measurable criteria and budgets

### 5.1 Budgets

Accepted as provisional engineering targets (owner decision O2). They
are checked on production code. First measurements are taken in
CN-5B-3; the decision is made at CN-5B-7.

| Quantity                                                       | Budget                                                   |
| -------------------------------------------------------------- | -------------------------------------------------------- |
| Layout of every existing bundled example                       | Median no more than 10% slower than the matched baseline |
| Preview computation for one candidate, group of up to 64 notes | 16 ms median, optimized build, local                     |
| Preview computation for one candidate, group of 255 notes      | 50 ms median, optimized build, local                     |
| Appended note to updated layout, group of 255 notes            | 100 ms median, optimized build, local                    |
| Any single unit test                                           | About 1 s locally; never a raised timeout                |
| Resolution cost                                                | Linear in the group length, shown at 255 and 1,000 notes |

A budget is met only if the median meets it and the tail (95th
percentile) is reported beside it. An exceeded budget, or a result too
variable to decide, goes to the owner. Budgets, timeouts and coverage
are not relaxed to pass.

### 5.2 What is measured, and where each measurement starts and stops

| Quantity                      | Starts                                            | Stops                                                        | Measured in      |
| ----------------------------- | ------------------------------------------------- | ------------------------------------------------------------ | ---------------- |
| Layout                        | Call to `layoutChant` with a prepared document    | Its return                                                   | Node and browser |
| Candidate-preview computation | Call that builds one candidate’s preview geometry | Its return                                                   | Node and browser |
| Complete pointer interaction  | A pointer-move event dispatched over the score    | The next painted frame showing the preview for that position | Browser only     |
| Append to layout              | The key or pointer event that commits a note      | The next painted frame containing the new note               | Browser only     |

The preview computation budget is not proof of frame responsiveness. A
move can trigger several candidate computations, and rendering and
commit costs follow. The complete pointer interaction is therefore
measured and reported on its own: its median and tail in milliseconds,
the number of preview computations per move, and the share of moves
that miss a 16 ms and a 50 ms frame. It has no budget yet; the owner
judges it at gate G-D with the other results.

### 5.3 Protocol

- **Matched environments.** Baseline and candidate are measured on the
  same machine, in the same session, at the same commit of everything
  but the change: the baseline is the CN-5B base built the same way.
- **Pinned versions.** Node, the browser builds and dependencies are
  those of the lockfile and the Playwright version in the repository.
  The report states them, with the machine and operating system.
- **Warm-up and repetition.** Each measurement discards warm-up runs
  (at least 5) and records at least 30 repetitions. Browser measurements
  use a fresh page per series.
- **Alternation.** Where a baseline exists, baseline and candidate
  series alternate (A, B, A, B) so that drift affects both.
- **Reported.** Median, 95th percentile, minimum, the number of
  repetitions, and the spread between repeated series. Raw samples are
  kept as an artifact of the PR.
- **Development and optimized builds are reported separately.** Budgets
  apply to the optimized build. Development-server timings are context
  only and are never the sole evidence.
- **Node and browser are reported separately.** Chromium and Firefox are
  both measured for the browser quantities.
- **Interpretation.** A difference smaller than the spread between
  repeated series of the same build is reported as not distinguishable,
  not as a pass or a fail.

### 5.4 Hosted measurements

Hosted numbers are wanted because the hosted runner is several times
slower than local for unit tests. They are obtained without permanent
heavy CI:

- A measurement workflow that runs only when dispatched by hand. It is
  not triggered by pushes or pull requests, is not a required check, and
  does not touch the Pages workflow.
- It builds baseline and candidate, runs the same measurement scripts
  with the protocol above, and uploads the samples and a summary.
- It is added with the first measurements in CN-5B-3 and removed at the
  closeout, CN-5B-9, unless the owner asks to keep it. Added in PR #198;
  removed at CN-5B-9 (the scripts and every result are kept).
- Hosted results are reported for comparison between baseline and
  candidate on the same runner. Absolute budgets are local; a hosted
  ratio worse than the local one is reported to the owner.

### 5.5 Fixed criteria

Not budgets:

- Geometry baseline: 0 changed of 295,090, at every milestone.
- Existing pins: none regenerated. Three reviewed exceptions: the command
  pins for the relaxed deletion (CN-5B-4, gate G-B); the retirement
  of v10 writer pins with the writer (CN-5B-8, gate G-E); and the
  intentional admission of valid unnamed groups, under which existing
  disabled-domain assertions are restated case by case for the open domain
  (CN-5B-8, gate G-E, decision O11). Each is shown individually at review.
- Legacy readers: identical acceptance and identical rejection.
- Resolution: 0 unresolved groups, 0 descending joins, 0 uses of the
  clear gap by a valid group.
- Hit targets: exactly one per note; 0 overlaps within a group, except
  the approved Torculus's own standalone overlaps (CN-5B-2 amendment, in
  section 3).
- Marks: 0 silent losses.
- Disabled state: 0 ingress paths that yield an unnamed group.

## 6. Stop conditions and owner gates

Stop, change nothing further, and report the evidence with options if:

- any geometry baseline case changes, or the dump or enumeration would
  need to change;
- an existing pin, assertion or bundled example would need to change,
  other than the three reviewed exceptions of section 5.5;
- a legacy reader would accept or reject differently;
- a named figure would resolve to a different construction;
- resolution cannot be made total without a rule the design does not
  contain, or a valid group reaches the clear gap;
- a general junction cannot be written from shared primitives without
  changing an existing junction’s output;
- a mark on a surviving note would have to be dropped or moved for an
  edit to succeed;
- ADR 0021’s semantics would have to change;
- a budget of section 5 is exceeded, or its measurement is inconclusive;
- an enabled build could reach the Pages deployment path, or any ingress
  path yields an unnamed group in the disabled state;
- the production writer would write anything but v10 before activation;
- **an oversized group is not usable under whole-group wrapping.** The
  evidence and the alternatives go to the owner. The limit is not
  lowered, notes are not clipped, no stored cut is introduced and no
  system fragmentation is implemented without approval;
- any milestone would leave production able to hold a document it cannot
  draw, edit, play or save;
- a withheld rule (G11a, G12, G13) would be needed to pass a gate.

Owner gates:

| Gate | When           | Decision                                                                                                                             |
| ---- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| G-A  | Before CN-5B-1 | Final approval of this plan                                                                                                          |
| G-B  | CN-5B-4        | The case-by-case pin change for the relaxed deletion                                                                                 |
| G-C  | CN-5B-6        | The final v11 shape, before anything writes it in production                                                                         |
| G-D  | CN-5B-7        | Whole-group wrapping stands; the final technical limit                                                                               |
| G-E  | Before CN-5B-8 | Visual approval of the junction drawings; authorization to activate, which makes v11 the sole writer and retires the v10 writer pins |
| G-F  | CN-5B-9        | Final acceptance                                                                                                                     |

## 7. Final acceptance criteria

CN-5B is complete when all of these hold on `master`:

1. A user can enter more than five notes into one group, enter any
   contour, and split and merge groups, in the deployed application.
2. Every valid group is drawn, selectable, editable, playable and saved,
   up to the final technical limit, at the three viewport widths.
3. **Existing-document compatibility.** Every existing document loads
   to the same document and is drawn with the same approved geometry as
   at the CN-5B base: geometry baseline unchanged, geometry pins
   unchanged, legacy readers identical in what they accept and reject.
   Every previously accepted behaviour is unchanged, with exactly three
   approved exceptions:
   - deleting the middle note of a Torculus or Porrectus with equal
     outer notes now succeeds where it was rejected (ADR 0031
     decision 5);
   - from activation the application writes native v11, so a file saved
     afterwards does not load in an older build;
   - from activation, valid groups with no named figure are admitted where
     they were rejected for contour or length (decision O11). Every
     previously accepted named-figure outcome is unchanged.
     Nothing else that was accepted before changes.
4. Resolution is total, deterministic, flat and covering, with no
   descending join and no use of the clear gap. Totality rests on the
   case analysis and the asserted invariants; the enumerations and
   generated groups are bounded supporting evidence.
5. No mark is silently lost by any command; ADR 0021 holds under every
   structural edit.
6. Native v11 is the only written format and round-trips every valid
   group; nothing derived is stored. No switch, substitution or v10
   writer remains in the source.
7. G11a, G12 and G13 are not in force. No kind was added to the
   vocabulary. No fallback indication is shown.
8. The transcription acceptance of section 4 is recorded, with the four
   questions answered for each corpus example.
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

## 9. Owner decisions

Made at the review of `3e7c0d1`:

- **O1. Activation switch: accepted**, with the requirements of
  section 2: one mechanism, false in deployed production until CN-5B-8;
  no user-accessible toggle of any kind; both states tested; ingress
  shown closed while disabled; enabled functionality tested on an
  isolated optimized build; enabled builds kept out of deployment;
  everything temporary removed at activation.
- **O2. Budgets: accepted as provisional engineering targets**, measured
  by the protocol of section 5. Exceeded or inconclusive results go to
  the owner; nothing is relaxed silently.
- **O3. Relaxed deletion: ships at CN-5B-4.** The case-by-case command
  pin updates keep their owner gate (G-B). Previously accepted behaviour
  is otherwise unchanged, and the other authored-notation and accidental
  invariants still apply.
- **O4. v11 writer: implemented and verified at CN-5B-6, switched on in
  production at CN-5B-8.** Until then production writes v10; the choice
  depends only on the activation state.

Made at the review of `da526b4`, with the plan's final approval (G-A):

- **O5. The v11 reader in production from CN-5B-6: accepted**, with the
  v10 writer retained until CN-5B-8. Any v11 document accepted in the
  disabled state must remain fully representable in v10, with no semantic
  loss when it is subsequently saved.
- **O6. Retirement of the v10 writer pins at CN-5B-8: accepted**, under
  gate G-E, each pin reviewed individually. Legacy reader pins remain
  unchanged.

Made at the CN-5B-6 closeout (PR #203 merged as `cd50087`), for CN-5B-7:

- **O7. Structural editing verification in CN-5B-7: option B.** Split,
  merge and mid-group insertion have no editor control: they exist as
  commands only. CN-5B-7 verifies them at the command level, at the
  required lengths and editing positions, for identity, authored marks,
  accidentals, history and the technical-limit boundaries. The documents
  they produce are verified in the enabled browser configurations for
  rendering, selection, reachability, playback and persistence, as
  applicable. The record keeps command evidence apart from browser
  interaction evidence and claims no user-facing interaction where no
  control exists. Split, merge and mid-group insertion controls remain
  intended user-facing capabilities: their interaction design and
  implementation are a separately authorized and reviewed milestone
  before CN-5B-8 activation, and they are not implemented in CN-5B-7.
  CN-5B-8's browser acceptance obligations for split and merge stay in
  force.
- **O8. Enabled activation probe.** The one authorized assertion change
  of CN-5B-7: the enabled build's Note entry probe now expects the third
  note appended to the same group, with no unsupported-contour message;
  the production preview keeps its two notes and that message. No other
  pin or assertion change is authorized.
- **O9. CN-5B-7 measurement protocol refinement.** Library-level timings
  are measured on both the development and the optimized build; the
  complete application-level timings (the pointer interaction to the
  painted preview and the append to the painted layout) on the optimized
  build only, with 32 measured sessions per browser. Development-build
  application timings are not required for G-D acceptance. Measurements
  stay manually invoked, never in ordinary CI.
- **O10. Gate G-D decisions** (review of PR #204; the
  [record](../verification/cn-5b-7-long-groups/README.md#owner-decisions-at-g-d)
  holds them in full). Whole-group wrapping and 255 notes as the final
  technical limit are approved for this release. The Firefox append
  breach (126.2 ms median at 255 notes against 100 ms) is accepted as an
  explicit exception, the budget unchanged and not met, with the findings
  in issue #205; performance work, beginning with profiling and
  attribution, is not a pre-activation requirement. The inconclusive
  layout comparison is accepted as residual uncertainty and the pointer
  latency for this release, without a retroactive budget. The full
  long-group matrix runs in ordinary hosted enabled-browser verification.

Made at the independent review of PR #209 at `61750d8` (the
[G-E review package](../verification/cn-5b-g-e-review/README.md#6-technical-decisions-recorded-at-the-review-of-pr-209)
holds them in full). These are technical decisions of gate G-E; visual
approval (G-E-1, G-E-2) and authorization to begin CN-5B-8 (G-E-8) remain
pending, and production writing does not change before final G-E
authorization:

- **O11. G-E technical decisions.**
  - _Native v11 (G-E-3):_ accepted in principle as the sole writer from
    activation, with its documented compatibility implications. Legacy
    readers and their acceptance and rejection contracts are unchanged.
    The 1 MiB limit and the v11 round-trip validation stay; only the
    obsolete v10 projection-size check goes with the v10 writer.
  - _Writer pins (G-E-4):_ retire the 11 bundled-example v10 byte pins,
    the 10 version-fixture v10 encoding fields and the v10 wire-inventory
    byte hash; keep the encoder matrix, restated for v11 with its
    individually documented outcomes; restate other writer-dependent
    assertions for v11, keeping their non-writer responsibilities. Legacy
    reader pins, committed legacy fixtures, layout and geometry pins,
    inventory counts and classification assertions stay. Tests that build
    reader inputs use explicit wire versions or fixed independent fixtures.
    Each retired or restated pin is shown individually under O6.
  - _Disabled-domain assertions (G-E-5):_ an explicit additional
    compatibility exception for the intentional admission of valid unnamed
    groups (section 5.5). Option (a) is preferred: restate case by case for
    the open domain, preserving every previously accepted named-figure
    outcome; identity, marks, accidentals and effective pitches; rejection
    of malformed groups; empty and sparse-array safeguards; named-figure
    cardinality; unsafe-pitch precedence; history, selection, focus and
    persistence contracts; and exhaustive enumeration coverage. A test that
    checks both named-figure constraints and general validity is split, not
    removed. A test is restricted to named figures only when that is its
    purpose and the rest has equivalent coverage. Only tests whose sole
    responsibility is the disabled state or switch infrastructure are
    deleted. Deletion digests and command inventories are not regenerated
    mechanically: changed outcomes are shown and justified against the
    enabled-domain contract. Any further substantive expectation change
    found in implementation stops for approval.
  - _Hosted coverage (G-E-6):_ the migrated browser specs are selected by
    path in ordinary hosted CI, keeping every meaningful case of the
    210-test inventory per browser, with an explicit reconciliation of
    obsolete switch-only probes and their replacements. Smoke coverage,
    audio infrastructure, artifacts and cleanup safeguards stay. The
    actual hosted runtime is reported; no timeout is raised and no
    coverage is reduced.
  - _Performance (G-E-7):_ the applicable quantities of section 5 are
    remeasured on the final activated optimized build, by the section 5.3
    protocol, in one complete planned campaign. The G-D exceptions and all
    historical evidence stand. A newly identified material regression is
    reported under section 6. No optimization is part of activation.
  - The reference to "CN-5B-3A" was imprecise: the rhythmic-sign
    obligations are those of the CN-5B-4 preflight (PR #200) and the
    CN-5B-3 left-of-ink rule. The visual obligations, the vertical-episema
    exhaustion verification and the −15 accidental verification remain.
    Acceptance of the review package is not visual engraving approval.

Made by the owner after visual review and preparatory hands-on evaluation
(the [G-E review package](../verification/cn-5b-g-e-review/README.md#7-final-g-e-decisions),
section 7):

- **O12. Gate G-E closed.** The junction engravings (G-E-1) and the
  horizontal and vertical episema placements (G-E-2) are approved; the
  technical decisions of O11 (G-E-3 to G-E-7) are reaffirmed; CN-5B-8 is
  authorized (G-E-8). The vertical-episema exhaustion and −15
  prefix-accidental verification items remain.
  - _PN-3, a known first-release limitation._ The print of the Pascha
    nostrum jubilus's first member has a Porrectus; from the corresponding
    five-note sequence the resolver produces a Podatus, a Clivis and a
    Punctum, so the Porrectus disappears in transcription. Accepted as a
    first-release limitation, not an activation blocker, and recorded as
    evidence motivating future work on historical engraving fidelity and
    user control over constituent shapes within longer groups. No
    special-case resolver rule, no withheld rule and no CN-6 architecture
    commitment follow from it.

- **O13. Gate G-F closed** (owner, 2026-12-25, independent review of
  PR #212 at `64524a0`). The CN-5B-9 closeout and final acceptance are
  approved, as recorded in the
  [closeout record](../verification/cn-5b-closeout/README.md#9-gate-g-f-owner-2026-12-25).
  CN-5B is complete; CN-6 needs its own authorization.

## 10. Delivery

Each milestone is implemented on its own branch after its authorization,
committed, and opened as a PR against `master`. Each PR reports the
changes, the gate results with their commands and counts, the caveats,
any deviation from this plan, and what remains for review. The owner
merges.
