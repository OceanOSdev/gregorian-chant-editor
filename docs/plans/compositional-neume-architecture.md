# Plan: compositional neume architecture (CN)

Branch: `docs/compositional-neume-cn0` (this plan and its ADR only)
Target: `master` (baseline `f167bfaf2ba4a4c639fadb3b12afe95745af5a0a`)
Status: **CN-0 to CN-3 complete.** CN-2 merged as PR #167 (`ce09695`). The
[CN-3 plan](cn-3-kind-less-representation.md) merged as PR #168, and CN-3 is
closed: CN-3a.1 to CN-3a.4 (PRs #169–#172), CN-3b (PR #174), CN-3c
(PRs #175–#177), CN-3d (the kind-less representation, PR #178, `2bed56c`)
and CN-3e (retiring the frozen deletion reference and closing out CN-3,
PR #179, `f916f25`) are merged. TX-1 (incremental note entry) followed and is
complete. The [CN-4 plan](cn-4-compositional-engraving-resolution.md) was
approved and merged in PR #185. CN-4a (the resolver and the supplemental
geometry pins, production unchanged) is merged (PR #186), and the owner
accepted ADR 0030. CN-4b (production geometry routed through resolution) is
merged (PR #187), and so are CN-4c (PR #189), which draws every composite
part by part from its construction, and CN-4d (PR #190), which derives
vertical-episema obstacles from construction facts. The CN-4 closeout
(CN-4e) is merged (PR #191). The CN-5A research is merged (PR #193); the
[CN-5A.3 design](../research/cn-5a/design.md) and
[ADR 0031](../adrs/0031-open-ended-note-groups-as-neumatic-elements.md) are
accepted (PR #194). The
[CN-5B implementation plan](cn-5b-open-ended-note-groups.md) is accepted
(PR #195). CN-5B-1, open-ended construction resolution, is merged
(PR #196). CN-5B-2, general junction geometry, is merged (PR #197).
CN-5B-3 to CN-5B-8 are merged (PRs #198 to #210): since CN-5B-8 open-ended
note groups are active in production and native v11 is the only version
written. CN-5B-9, the closeout, is accepted at gate G-F (owner, 2026-12-25, independent review of PR #212 at `64524a0`); CN-5B is complete
([closeout record](../verification/cn-5b-closeout/README.md)). CN-6A, the design
milestone of CN-6, is authorized and proposed for review
([package](../research/cn-6a/README.md),
[plan](cn-6-authored-forms-and-shape-breaks.md)); every later CN-6 milestone
needs its own authorization.

Decision record:
[ADR 0029](../adrs/0029-derive-neume-figures-from-open-note-groups.md),
Accepted on 2026-12-16 for the direction only, with the CN-3 plan's
qualifications.
Evidence: [audit and review notes](../verification/compositional-neume-architecture/README.md).

## Problem and goal

Chant entry requires picking a predefined neume figure. Figures cannot be
extended, split or merged, and contours outside the current vocabulary cannot
be written. The goal of the CN initiative is a notation model in which notes,
grouping and authored graphical intent compose, while every existing document,
identity, anchor and approved engraving is preserved. The transcription UX is a
separate initiative (TX) built afterwards.

## Agreed decisions

Recorded in ADR 0029, "Decisions accepted now". In short:

- stable-ID groups with an eventually open-ended non-empty note sequence;
- derived figure classification, separate from engraving resolution and from
  editing policy;
- native v10 preserved through CN-1 to CN-4; no v11 commitment yet;
- no arbitrary musical maximum eventually; current bounds retained for now;
- the insert/split/merge identity policy;
- marks never transferred between note identities.

## Scope and exclusions for CN-0

In scope: the audit copy with its checksum, ADR 0029 in Proposed status, this
plan, an index entry in the ADR log and a roadmap pointer.

Out of scope: production code, tests, dependencies, schemas, the final v11
format, authoring interaction design, GABC, wrapping changes, and any change to
the status of ADR 0004.

## Preservation contracts

These hold at every milestone unless a later approved decision changes one.

**Identity and structure**

- Neume IDs and note IDs survive every edit that keeps the entity, including
  reclassification.
- Lyric, division and clef-change anchors stay on neume IDs. `deriveScoreOrder`
  remains the single score order.
- Two adjacent neumes are never merged implicitly.
- A rejected or no-op command returns the same document object. History and
  autosave skip it.

**Notation**

- The approved geometry of every current figure: the 19 contours, the two
  quilismatic figures, virga, inclinatum and the three liquescent figures.
- Derived Climacus and Pes subpunctis diamonds are not authored inclinata.
- Mora scope, form and liquescence rules as currently validated.
- A mark is removed only together with its own note.
- ADR 0021 accidental ownership, scope and placement.
- Intra-syllable spacing and whole-neume wrapping for current figures.

**Persistence**

- Exact v1–v10 readers with their per-version gates and strict shapes.
- v10 output for unchanged documents through CN-4.
- Validation at the boundary; the autosave key; no rewrite on load;
  original-bytes recovery; the draft-v2 protection.
- Bundled example bytes.

**Interaction and accessibility**

- Existing entry tools, family menus, shortcuts, and the wording of accessible
  names and announcements for current figures.
- Clipboard semantics and whole-document undo snapshots.

**Playback**

- One sounding note per authored note, in score order, with the same pitches
  and durations.

## Provisional milestones

Boundaries are provisional. Each later milestone needs its own reviewed plan.

| Milestone | Content                                                                                                                                         | Native format        |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| CN-0      | Proposed ADR 0029 and this plan                                                                                                                 | unchanged            |
| CN-1      | Derived classifier and equivalence proof; deletion refactor only with established equivalence                                                   | v10                  |
| CN-2      | `insertNoteInNeume`, `splitNeume`, `mergeNeumes` as document-level transactions, current vocabulary only                                        | v10                  |
| CN-3      | Kind-less internal representation; readers map in; writer still emits v10                                                                       | v10, bytes unchanged |
| CN-4      | Compositional engraving resolution for existing figures, with equivalent approved geometry ([plan](cn-4-compositional-engraving-resolution.md)) | v10                  |
| CN-5A     | Open-vocabulary design: segmentation, modifiers, accidentals, wrapping                                                                          | design only          |
| CN-5B     | Implementation of approved open-ended composite groups                                                                                          | to be decided        |
| CN-6      | Approved authored relationship and appearance overrides                                                                                         | to be decided        |
| TX        | Transcription UX (separate initiative)                                                                                                          | not applicable       |

Notes on later milestones, to be developed in their own plans:

- **CN-2.** The commands are document transactions. They must consider
  syllable, division and clef anchors on the affected neumes, authored forms,
  marks, liquescence, accidental ownership and effective pitch. A structurally
  valid result is not sufficient if the operation silently changes what an
  existing accidental means or what an author wrote. Operations across an
  anchor or boundary whose meaning cannot be kept are rejected. Structural
  anchors are distinct from transient selection, which is reconciled
  afterwards. Detailed in the [CN-2 plan](cn-2-structural-neume-commands.md);
  implemented as pure commands (no editor integration) and merged (PR #167,
  `ce09695`). Evidence: [CN-2](../verification/compositional-neume-architecture/README.md#cn-2-structural-neume-commands).
- **CN-3.** Detailed in the [CN-3 plan](cn-3-kind-less-representation.md).
  The geometry baseline tool enumerates through `isValidNeume` and
  `geometryKindFor`. Its enumeration and dump must keep producing the same case
  inventory on both sides (see [Verification](#verification-requirements)).
  Reassess, and preferably retire, the CN-1b frozen deletion reference here,
  keeping independent regression coverage and the historical equivalence
  evidence (owner review of PR #165). Done in CN-3e: the reference is
  retired, and the per-case digest it certified is the permanent coverage
  ([CN-3e record](../verification/compositional-neume-architecture/README.md#cn-3e-retirement-and-closeout)).
- **CN-5A.** Must settle oversized-group layout before any open-ended group
  exists, grounded in the existing engraving contracts (ADRs 0010, 0026, 0028)
  and notation evidence. Default segmentation must be deterministic and
  sourced; a greedy contour partition is not assumed to be adequate, and
  Gregorio is a comparison, not the authority.

### Constraints carried from CN-4

Recorded at the CN-4 closeout as inputs for CN-5A. They are not decided
here.

- **Default construction for contours without a named figure.**
  `resolveEngraving` is total only over the 14 figures with one to five
  notes; any other group has no construction, and layout throws.
  - Its only interval-dependent choice is the (1,1) Scandicus (invariant
    I7). Any new default would add choices that need sources, a documented
    rule and inventory coverage.
  - Profiles are derived identifiers for evidence. They are not a taxonomy
    to extend by naming.
- **Generalizing junctions.** The seven junctions each encode one existing
  placement, pointer-ownership and obstacle rule, with the exact
  expressions of one figure.
  - Their part pairs are pinned (invariant I4). Several read the part
    before them: `subpunctis-tail` its apex, `resupinus-gap` the Climacus's
    last diamond, `resupinus-stem` the Punctum's pitch. All but
    `resupinus-gap` rule the preceding part's targets.
  - `flexus-column`, `resupinus-stem` and `scandicus-adjacent-pes` also own
    obstacle shafts.
  - Reusing a junction outside its pair, or merging two whose arithmetic
    agrees today, changes approved geometry unless proven equivalent.
  - A new junction must state its placement, ownership and obstacles; the
    exhaustive switches enforce the last.
- **Longer groups and wrapping.** These still stop at five notes:
  `isValidNeume`, the mora and authored-form tables, and accessible
  ordinals. Whole-neume wrapping (ADRs 0010, 0026, 0028) assumes a group fits
  a system. Part boundaries are candidate break points, but nothing breaks a
  group, and the two lyric-anchor rules (`first-part`, `centre-of-heads`)
  are the only ones.
- **Rhythmic marks, forms, liquescence and accidentals.** Several rules are
  still keyed by kind and note count:
  - mora rows, the Clivis first-note rule and the left-of-ink
    vertical-episema fallback;
  - the authored-form table, by kind, index and count;
  - liquescence, folded into `GeometryKind` (C4) and drawn as three whole
    specialized constructions;
  - `firstHeadHalfWidth`, per kind (C10).

  Accidental scope is per neume (ADR 0021). Obstacle partitions are
  conservative stand-ins, not ink, and come from the construction.

- **Engraving stability and persistence.** Nothing about a construction is
  persisted; native v10 is unchanged.
  - A change to a default construction re-engraves existing documents.
    Profiles give documented alternatives (the Liber four-square Torculus
    resupinus, the Gregorio Punctum-first extended Scandicus) a handle, but
    no version-aware selection exists.
  - Callers still pass a kind (C9), and resolution reads the kind mapping
    from `neumes/shared.ts`.
- **Verification.** The geometry baseline enumerates by kind, with adjacent
  steps of at most 3, and the supplemental pins cover the wider cases.
  Neither covers a new construction: each new rule needs its own evidence.
  The CN-4d obstacle differential is pinned to historical revisions; it is
  not a reusable gate.

## CN-1 plan (proposed; not authorized)

### Goal

Show, with tests, that the current stored `kind` is a function of the note
contour, by adding a pure classifier and proving it agrees with the existing
validator. Change no behaviour.

### Two parts

**CN-1a: classifier and agreement proof.** Required.

**CN-1b: deletion normalization expressed through the classifier.** Only if
the differential evidence below shows exact equivalence. Otherwise it becomes a
separate, narrowly scoped later step. CN-1a does not wait for it.

### CN-1a: the classifier

A new pure domain module (working name `classify-contour.ts`) with one
function from an ordered sequence of domain notes or staff positions to a
current kind or `null`. The exact signature is a CN-1a implementation decision
within the contract below.

#### Domain validity of a staff position

Three places treat staff positions today, and they are not the same:

| Where                                                             | Check                                                | Role                   |
| ----------------------------------------------------------------- | ---------------------------------------------------- | ---------------------- |
| `staffPosition()` (`src/editor/domain/chant-document.ts`)         | `Number.isInteger`                                   | Domain construction    |
| `isValidNeume` (`src/editor/domain/neume.ts`)                     | Ordering comparisons only; no integer or range check | Domain validity        |
| Native note parsing (`src/editor/persistence/native-document.ts`) | `typeof` number and `Number.isSafeInteger`           | Import-boundary policy |

So the domain admits integers beyond `Number.MAX_SAFE_INTEGER`, and only
import rejects them. This was checked on 2026-12-09 against the source at
`f167bfa`: `isValidNeume` accepts a Podatus whose notes are
`staffPosition(2 ** 60)` and `staffPosition(2 ** 61)`. An earlier draft of
this plan had the classifier return `null` for positions that are not safe
integers. That would have made classification stricter than domain validity
and broken agreement with `isValidNeume` without anyone deciding it. The
contract below replaces it.

CN-0 and CN-1a change none of `staffPosition`, `isValidNeume` or persistence
validation. Whether the domain should adopt the import boundary's
safe-integer rule is a separate question for the owner. It is not part of
this initiative.

#### Input contract

- **Typed domain input.** The classifier takes typed domain values: notes
  (`ChantNote`) or their `StaffPosition`s, in order. It does not accept
  `unknown`, and it does not repeat the import boundary's validation. Every
  `StaffPosition` that `staffPosition()` can construct is in contract,
  including integers that are not safe.
- **Agreement claim.** The classifier agrees with `isValidNeume` over valid,
  dense typed-domain pitch sequences: every slot holds a note, and every
  position is a constructible `StaffPosition`. For each such sequence it
  returns the one kind the validator accepts for the unmarked notes, or
  `null` when the validator accepts none.
- **Positions only.** It reads staff positions only. IDs, forms, marks and
  liquescence are not inputs, so they cannot affect the result.
- **Unsupported contour results.** For in-contract input, `null` is an
  ordinary result. It means that no current kind has this contour: an empty
  sequence, six or more notes, or one of the 102 adjacent-direction
  signatures of length 1–5 outside the 19 supported (see the inventory
  below). It is not an error and is not reported as invalid input.
- **Defensive handling of explicit `undefined` entries.** An `undefined`
  entry, which the type forbids, returns `null`. Here the classifier also
  agrees with `isValidNeume`, which rejects every such array for every kind.
- **Independent defensive guarantee for sparse arrays.** A sparse array
  returns `null` without throwing. TypeScript allows sparse arrays (for
  example, `new Array<ChantNote>(2)` is a well-typed `ChantNote[]` with two
  holes), but they are outside the valid semantic domain even when their
  static type looks right. This guarantee does not depend on `isValidNeume`
  and is not an agreement claim. The validator currently accepts or throws
  on some sparse arrays, a known defect tracked separately in
  [issue #163](https://github.com/OceanOSdev/gregorian-chant-editor/issues/163).
  The classifier must not copy that behaviour.
- **Nothing else is validated.** A position that is not an integer (`NaN`, a
  fraction, an infinity) is outside the contract. The classifier gives it no
  specified result, and tests do not treat any result for it as a contract.
  CN-1a must not add such a rejection to get agreement, because
  `isValidNeume` accepts, for example, a one-note Punctum at `NaN`.
- **Total over its contract.** It never throws on in-contract input or on the
  sparse and `undefined` cases above.
- **Pure.** It does not mutate its input.
- **Classification, not validity.** It answers "which current figure has this
  contour". It does not answer "is this neume valid". Forms, marks and
  liquescence can still make a correctly classified neume invalid.
  `isValidNeume` remains the validity authority and is not changed.

No production call site changes in CN-1a.

### CN-1a: agreement tests

These are requirements for CN-1a. None is implemented in CN-0.

#### Adjacent-direction-signature inventory

Between each pair of adjacent notes the direction is ascending (`+`),
descending (`-`) or equal (`=`). A sequence of _n_ notes has 3^(_n_ − 1)
possible signatures.

| Length | Possible signatures | Supported signatures |
| ------ | ------------------: | -------------------: |
| 1      |                   1 |                    1 |
| 2      |                   3 |                    3 |
| 3      |                   9 |                    5 |
| 4      |                  27 |                    7 |
| 5      |                  81 |                    3 |
| Total  |                 121 |                   19 |

The supported signatures and their kinds:

| Length | Signature → kind                                                                                                                                                        |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1      | (none) → Punctum                                                                                                                                                        |
| 2      | `+` → Podatus; `-` → Clivis; `=` → Bistropha                                                                                                                            |
| 3      | `++` → Scandicus; `--` → Climacus; `+-` → Torculus; `-+` → Porrectus; `==` → Tristropha                                                                                 |
| 4      | `+++` → Scandicus; `---` → Climacus; `+--` → Pes subpunctis; `++-` → Scandicus flexus; `+-+` → Torculus resupinus; `-+-` → Porrectus flexus; `--+` → Climacus resupinus |
| 5      | `++++` → Scandicus; `----` → Climacus; `+---` → Pes subpunctis                                                                                                          |

These counts were confirmed independently on 2026-12-09 against the source at
`f167bfa`. A throwaway enumeration, not committed, built every signature of
length 1–5 at unit and three-step intervals and three transpositions,
including off-staff positions, and asked the current `isValidNeume` about an
unmarked candidate of each of the 14 kinds. Each of the 19 signatures was
accepted for exactly one kind, the same kind at every interval and
transposition. The other 102 were accepted for none. No sequence was valid
under two kinds.

CN-1a commits this inventory as a test:

- Generate the 121 signatures from the three directions. Do not list them by
  hand. Assert the per-length and total counts in the first table.
- For **every** signature, including the 102 unsupported ones, realize it as
  concrete sequences and assert that the classifier returns the one kind
  `isValidNeume` accepts for an unmarked candidate, or `null` when it accepts
  none.
- Assert that the set of supported signatures, and the kind each one gives,
  equals the second table exactly.

The inventory proves agreement per signature. It does not replace the
concrete pitch-window enumeration below, which checks actual pitches.

#### Further agreement tests

1. **Agreement with the validator.** For every pitch sequence of length 1–5
   over a fixed pitch window, build an unmarked candidate of each of the 14
   kinds and ask the current `isValidNeume`. Assert that at most one kind is
   valid, and that the classifier returns exactly that kind, or `null` when
   none is. The window must include unisons, wide intervals and off-staff
   positions. This single enumeration proves both directions: every valid
   stored kind is reproduced, and nothing invalid is classified.
2. **Marked neumes.** Marks, forms and liquescence only restrict validity.
   Assert on a decorated enumeration (every allowed form, every allowed mora
   scope, episema subsets, each liquescence) that every neume `isValidNeume`
   accepts classifies to its own kind.
3. **Bundled examples.** Every neume of every bundled example classifies to
   its stored kind.
4. **Interval and transposition invariance.** Sequences with the same
   adjacent-direction signature classify identically, whatever the interval
   sizes and whatever the transposition. This includes a transposition beyond
   `Number.MAX_SAFE_INTEGER` built with `staffPosition()`, such as the Podatus
   at 2^60 and 2^61, which must classify as the kind `isValidNeume` accepts.
5. **Unsupported contours.** Six or more notes, empty input and the
   unsupported signatures (covered in full by the inventory) return `null`.
6. **Supported defensive cases.** `undefined` entries return `null` and
   agree with `isValidNeume`. Sparse arrays return `null` without throwing,
   whatever the validator does. A separate characterization pins the
   validator's known sparse-array defect (issue #163) until it is fixed.
   Positions that are not integers are out of contract and are not asserted.
7. **Purity.** Frozen input is accepted and unchanged.

The agreement test also checks the audit's central finding. If any pitch
sequence is valid under two kinds, that finding is false and work stops.

### CN-1b: the deletion equivalence issue

**Outcome (2026-12-14).** The differential showed exact equivalence over valid
neumes, and the replacement was made. The branch-validity hypothesis below was
confirmed. Malformed-input differences are reported, not resolved. See the
[CN-1b evidence](../verification/compositional-neume-architecture/README.md#cn-1b-deletion-normalization-through-classification).

`normalizeNeumeAfterNoteDeletion` is editing policy, and it is not the same as
"classify the survivors". Known differences, read from source:

- **Equal-pitch survivors.** Deleting the middle note of a Torculus or
  Porrectus whose outer notes are equal is rejected today: the function
  returns the input neume. A general classifier would call the survivors a
  Bistropha. That would be a silent vocabulary and behaviour change, and it is
  not allowed in CN-1.
- **Validation differs by branch.** The three-note Scandicus, Torculus,
  Climacus and Porrectus branches, and the two-note fallthrough, check only
  `hasValidNoteForms`. The compound, Pes subpunctis, repeated-note and extended
  branches check `isValidNeume`. A uniform check could accept or reject
  differently. My reading is that the two checks coincide on these branches
  for valid input, because every mora subset of two notes is a valid ordinary
  Podatus/Clivis scope and a single note allows sole or none. That is a
  hypothesis until the differential test shows it.
- **Liquescence.** A liquescent pair's survivor becomes an ordinary Punctum
  and the appearance is dropped (ADR 0027 D5). This is a policy step on top of
  classification.
- **Candidate order.** The Pes subpunctis branch tries Pes subpunctis before
  four-note Climacus. The contours are disjoint, so order should not matter;
  the test must confirm it.
- **Field carry-over.** Results are rebuilt as `{ id, kind, notes }`. No
  neume-level field may leak into or out of a result.

### CN-1b: differential evidence required before any replacement

A test compares the current production function with a candidate
implementation that uses the classifier plus an explicit policy table. The
candidate lives beside the test until the evidence is accepted.

- **One case inventory, used by both.** The cases are generated once, by a
  kind-independent enumeration, and each case is passed to both
  implementations. The test records and asserts the case count.
- **Inventory.** Every neume the current `isValidNeume` accepts over a pitch
  window, crossed with every allowed form, mora scope, episema and vertical
  episema subset (reduced windows are acceptable for the four- and five-note
  subsets, stated explicitly), each liquescence, and each note index, plus an
  ID that is not in the neume.
- **Assertions per case.**
  - Both return the input object itself (`toBe`), or both return `null`, or
    both return deeply equal neumes.
  - The result has the same neume ID, the same own keys, and the surviving
    note objects by reference, in the same order.
- **Named cases kept explicit**, in addition to the enumeration: equal-outer
  Torculus and Porrectus middle deletion; quilismatic Podatus and Scandicus;
  each liquescent figure; Pes subtripunctis to four-note Climacus; compound
  figures with a resulting adjacent unison; Tristropha and Bistropha.
- **Malformed input.** Behaviour on input that `isValidNeume` rejects is
  outside the equivalence claim. A small malformed sample is still compared,
  and any difference is reported to the owner, not resolved silently.

Existing assertions in `neume.test.ts`, `delete-note.test.ts` and the family
suites are not edited, weakened or removed.

### CN-1 verification

- Standard gate: `npm run format:check`, `npm run lint`, `npm test`,
  `npm run build`, `git diff --check`.
- CN-1a changes no runtime behaviour, so no Playwright run is required for it.
- CN-1b changes a domain function used by the editor. Run the Playwright specs
  that exercise note deletion, in both browsers, and
  `node scripts/verification/geometry-baseline.mjs origin/master` as a
  confirmation that validity and geometry are untouched (exit 0, with no case
  valid on only one side).

### CN-1 stop conditions

Stop and report options if:

- any pitch sequence is valid under more than one kind, or the classifier
  cannot be made to agree with `isValidNeume`;
- agreement would require changing `isValidNeume` or any rule table;
- the differential test finds any difference, including reference identity on
  rejection;
- an existing assertion would need to change;
- any native v10 output would change.

A differential mismatch does not block CN-1a. It moves the deletion refactor
out of CN-1.

## Verification requirements

Existing Vitest, Playwright and geometry-baseline infrastructure only. No new
testing framework or modernization effort.

| Area                             | What must be shown                                                   | Existing evidence                                                                                                                     | First needed |
| -------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Classification and validity      | Classifier equals stored kind; `isValidNeume` unchanged              | `src/editor/domain/*.test.ts` family suites                                                                                           | CN-1         |
| Editing acceptance and rejection | Same accept/reject outcome and same rejection identity               | `src/editor/commands/*.test.ts`, `state/editor-session.test.ts`, `state/transition-precedence.test.ts`                                | CN-1b, CN-2  |
| Note and group identity          | IDs preserved; split/merge follow the approved policy; undo restores | `commands/delete-note.test.ts`, `state/document-history.test.ts`; none yet for split/merge                                            | CN-2         |
| Persistence                      | v1–v10 decode unchanged; v10 bytes unchanged for unchanged documents | `src/editor/persistence/*.test.ts`, `examples/bundled-examples.test.ts`, `local-persistence.spec.ts`                                  | CN-3         |
| Single-neume geometry            | Identical serialized geometry for every approved construction        | `scripts/verification/geometry-baseline.mjs`; `layout/*-geometry.test.ts`                                                             | CN-3, CN-4   |
| System-level layout              | Spacing, compaction, wrapping, lyrics, clefs, divisions unchanged    | `layout/layout-chant.test.ts`, `intra-syllable-spacing.test.ts`, `multi-system-layout.test.ts`, `system-vertical-layout.test.ts`      | CN-3, CN-4   |
| Accessibility                    | Same accessible names, descriptions and announcements                | `rendering/note-accessible-label.test.ts`, family Playwright specs                                                                    | CN-3         |
| Playback                         | Same performance for the same document                               | `src/editor/playback/*.test.ts`                                                                                                       | CN-3         |
| Selection, clipboard, history    | Same selection reconciliation, copy/paste results and undo/redo      | `state/selection.test.ts`, `range-selection.test.ts`, `commands/musical-passage-clipboard.test.ts`, `state/passage-clipboard.test.ts` | CN-2, CN-3   |

**Same case inventory.** Equal hashes over different case populations are not
evidence. Every equivalence comparison must show that the old and new paths
were given the same cases:

- In-repo differential tests generate cases once and feed both sides.
- For `geometry-baseline.mjs`, the per-kind compared counts must match the
  baseline run, and "valid only in baseline" and "valid only in candidate"
  must both be zero. From CN-3 on, when the candidate no longer stores `kind`,
  the dump must be adapted so its case keys stay identical, and the key sets of
  both dumps must be compared, not only their hashes.

**Geometry baseline limits** (from `scripts/verification/README.md`). It covers
single-neume geometry at fixed origins, intervals of −3 to +3 from five first
positions, and a reduced set of mark subsets for four- and five-note neumes.
It does not cover accidentals, staffless icons, or anything at system level.
Those remain the responsibility of the Vitest layout suites and Playwright.

**Other gaps to carry forward.** Bundled examples contain no Tristropha,
extended Scandicus, Scandicus flexus or Climacus resupinus. There are no
snapshot or screenshot assertions. No tests exist for split or merge.

## Risks and unresolved design questions

Risks:

- **Silent re-engraving.** A change to classification or to default engraving
  resolution could redraw existing documents. A stored figure name does not
  prevent it.
- **Equivalence refactors that are not equivalent.** The deletion case above
  is the known example; others may exist where policy is mixed into
  per-kind code (rejection messages in the session reducer, `mapNeumeNotes`
  dropping neume-level fields on some branches).
- **Accidental meaning under split and merge.** Ownership and scope are per
  neume, so regrouping can change which notes a sign governs.
- **Oversized groups.** Whole-neume wrapping assumes a neume fits a system.
- **Rule tables keyed by kind and count.** Mora, forms, liquescence, modifier
  obstacles and accessible ordinals stop at five notes.
- **Test fixtures.** About a hundred test files construct neumes with a
  literal `kind`; CN-3 must change them without weakening what they assert.
- **Verification tooling coupled to the model.** The geometry baseline
  enumerates by kind.

Open questions, all deferred (see ADR 0029, "Deferred decisions"): the v11
schema; default segmentation and its evidence; oversized-group layout; an
explicit square form; modifier validity for open groups; accidental scope;
liquescence attachment; intra-group and inter-group relationship
representation; how version-aware compatibility would pin an older default
construction.

GABC remains a future interchange constraint. The audit's GABC notes are
unverified and are not contracts.

## Delivery

CN-0 is delivered as a documentation-only PR against `master` containing the
audit copy, ADR 0029 (Proposed), this plan and index pointers. Verification is
the documentation tier: formatting, `git diff --check` and link checks. The PR
is not merged by the implementing agent, and CN-1 does not start without
separate authorization.
