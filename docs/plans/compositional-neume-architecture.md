# Plan: compositional neume architecture (CN)

Branch: `docs/compositional-neume-cn0` (this plan and its ADR only)
Target: `master` (baseline `f167bfaf2ba4a4c639fadb3b12afe95745af5a0a`)
Status: **CN-0 proposal, awaiting independent review.** No implementation
milestone is authorized. CN-1 and later each need their own authorization.

Decision record:
[Proposed ADR 0029](../adrs/0029-derive-neume-figures-from-open-note-groups.md).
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

| Milestone | Content                                                                                                  | Native format        |
| --------- | -------------------------------------------------------------------------------------------------------- | -------------------- |
| CN-0      | Proposed ADR 0029 and this plan                                                                          | unchanged            |
| CN-1      | Derived classifier and equivalence proof; deletion refactor only with established equivalence            | v10                  |
| CN-2      | `insertNoteInNeume`, `splitNeume`, `mergeNeumes` as document-level transactions, current vocabulary only | v10                  |
| CN-3      | Kind-less internal representation; readers map in; writer still emits v10                                | v10, bytes unchanged |
| CN-4      | Compositional engraving resolution for existing figures, with equivalent approved geometry               | v10                  |
| CN-5A     | Open-vocabulary design: segmentation, modifiers, accidentals, wrapping                                   | design only          |
| CN-5B     | Implementation of approved open-ended composite groups                                                   | to be decided        |
| CN-6      | Approved authored relationship and appearance overrides                                                  | to be decided        |
| TX        | Transcription UX (separate initiative)                                                                   | not applicable       |

Notes on later milestones, to be developed in their own plans:

- **CN-2.** The commands are document transactions. They must consider
  syllable, division and clef anchors on the affected neumes, authored forms,
  marks, liquescence, accidental ownership and effective pitch. A structurally
  valid result is not sufficient if the operation silently changes what an
  existing accidental means or what an author wrote. Operations across an
  anchor or boundary whose meaning cannot be kept are rejected. Structural
  anchors are distinct from transient selection, which is reconciled
  afterwards.
- **CN-3.** The geometry baseline tool enumerates through `isValidNeume` and
  `geometryKindFor`. Its enumeration and dump must keep producing the same case
  inventory on both sides (see [Verification](#verification-requirements)).
- **CN-5A.** Must settle oversized-group layout before any open-ended group
  exists, grounded in the existing engraving contracts (ADRs 0010, 0026, 0028)
  and notation evidence. Default segmentation must be deterministic and
  sourced; a greedy contour partition is not assumed to be adequate, and
  Gregorio is a comparison, not the authority.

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
function from an ordered pitch sequence to a current kind or `null`.

Input contract to confirm during implementation:

- It reads staff positions only. IDs, forms, marks and liquescence are not
  inputs, so they cannot affect the result.
- It is total and never throws. It returns `null` for an empty sequence, more
  than five notes, a contour outside the current vocabulary, a hole or
  `undefined` entry, and a position that is not a safe integer.
- It does not mutate its input.
- It answers "which current figure has this contour". It does not answer "is
  this neume valid". `isValidNeume` remains the validity authority and is not
  changed.

No production call site changes in CN-1a.

### CN-1a: agreement tests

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
4. **Contour invariance.** Sequences with the same adjacent direction vector
   classify identically.
5. **Unsupported and malformed input.** The unsupported four- and five-note
   contours, mixed unison contours, six or more notes, empty input, sparse
   arrays, `undefined` entries, `NaN` and non-integers return `null`.
6. **Purity.** Frozen input is accepted and unchanged.

The agreement test also checks the audit's central finding. If any pitch
sequence is valid under two kinds, that finding is false and work stops.

### CN-1b: the deletion equivalence issue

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
