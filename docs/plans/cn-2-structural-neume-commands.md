# Plan: CN-2 structural neume commands

Branch: `docs/cn-2-structural-commands-plan` (this plan only)
Target: `master`, baseline `5b883221127f42415c4d96aab3bf37590d6fa8f2` (the
CN-1b merge, PR #165)
Status: **approved and merged (PR #166); implementation authorized.** The
owner approved the CN-2 direction and decided D1–D8 (section 13). The
implementation (branch `feat/cn-2-structural-commands`, base `a052dfd`)
was merged as PR #167 (`ce09695`); its evidence is in the
[CN-2 verification record](../verification/compositional-neume-architecture/README.md#cn-2-structural-neume-commands).

Parent plan: [compositional neume architecture](compositional-neume-architecture.md).
Decision record: [Proposed ADR 0029](../adrs/0029-derive-neume-figures-from-open-note-groups.md),
which stays Proposed. Every accepted ADR stays in force, in particular
[ADR 0021](../adrs/0021-author-b-accidentals-at-neume-boundaries.md)
(accidentals), [ADR 0022](../adrs/0022-explicit-repeated-note-neumes.md)
(repeated notes), [ADR 0027](../adrs/0027-neume-level-liquescence.md)
(liquescence), and ADRs [0008](../adrs/0008-anchor-lyrics-to-neumes.md),
[0012](../adrs/0012-divisions-at-semantic-boundaries.md) and
[0015](../adrs/0015-order-clef-changes-at-score-boundaries.md) (anchors).

## Goal and scope

CN-2 adds three pure, document-level structural commands over the current
vocabulary and native v10:

- `insertNoteInNeume`: add one note to an existing neume;
- `splitNeume`: divide one neume into two adjacent neumes;
- `mergeNeumes`: join two adjacent neumes into one.

They are command foundations for the later transcription UX (TX). CN-2 adds
no toolbar control, shortcut, menu, pointer gesture, announcement or other
user-facing call site. CN-2 does not change the neume types, `isValidNeume`,
`classifyContour`, `normalizeNeumeAfterNoteDeletion`, any rule table (forms,
mora, liquescence), accidental behaviour or helpers, the `StaffPosition`
contract, the schema, persistence or engraving.

Out of scope: automatic merging, default segmentation, open-ended groups
(CN-5), a kind-less representation (CN-3), editor-session integration, and
direct-entry UX.

## 1. Existing conventions and source references

All references are to the baseline above.

- **Command shape.** Pure `(document, …) => ChantDocument`. Rejection and
  no-op return the **input object**. A `*Result` variant returns
  `{ document, rejection }`, with `document` equal to the input on rejection,
  and the plain variant returns `.document`. Source:
  `commands/delete-note.ts`, `commands/move-note.ts`, `AccidentalEditResult`
  in `domain/accidentals.ts`.
- **Finalized commands.** Public commands take a valid document and return a
  valid document or the input. `*Candidate` builders are never adopted
  directly. Source: [Commands and
  history](../commands-and-history.md#finalized-commands-and-intermediate-candidates).
- **Typed rejection.** The richest precedent is `PasteRejection`, a
  discriminated union turned into a message by the session. Source:
  `commands/musical-passage-clipboard.ts`.
- **ID allocation.** IDs are allocated once at the interaction boundary
  (`crypto.randomUUID()` via `allocateInsertionIds`, `allocatePasteIds`).
  Commands and reducers never generate IDs. They reject blank, non-string or
  colliding IDs against `semanticIds(document)` plus division IDs. Source:
  `interaction/allocate-insertion-ids.ts`, `commands/insert-neume.ts` (ID
  check), `domain/divisions.ts` `semanticIds`.
- **Neume lookup.** `findNeume`, `findNote` return the located entity and
  indexes. Source: `domain/neume.ts`.
- **Classification.** `classifyContour(notes)` names the current kind, or
  `null`. Classification, not validity. Source: `domain/classify-contour.ts`
  (CN-1a).
- **Typed construction.** Private `neumeOfKind(id, kind, notes)` builds the
  kind's exact tuple or `null`. It is used only by deletion normalization.
  Source: `domain/neume.ts` (CN-1b).
- **Validity.** `isValidNeume` remains the authority: marks,
  `hasValidNoteForms`, `hasValidLiquescence`, `getMoraScope`, contour. Source:
  `domain/neume.ts`, `note-forms.ts`, `liquescence.ts`, `mora.ts`.
- **Score order.** `deriveScoreOrder` is the single order. Divisions and clef
  changes anchor on `beforeNeumeId` (and `beforeDivisionId`), syllables on
  `startsAtNeumeId`. Syllable membership of an unanchored neume is derived
  (`findSyllableForNeume`). Source: `domain/divisions.ts`, `domain/lyrics.ts`.
- **Accidental repair.** `reconcileAccidentalsResult(before, candidate)` drops
  signs whose owner was lost, canonicalizes ownership to the first matching B
  of the owner neume, rejects `ownership-conflict`, and **silently restores
  default placement** for invalid explicit placements. Source:
  `domain/accidentals.ts`.
- **Strict accidental checking.** Paste does not call `reconcileAccidentals`.
  It compares `resolveEffectivePitches` degree and alteration for every
  existing note by ID, then requires `hasValidAccidentals` on the exact
  candidate, and rejects instead of repairing. Source:
  `commands/musical-passage-clipboard.ts` (`pasteMusicalPassage`).
- **History.** `applyDocumentEdit` records one snapshot per accepted edit and
  returns the same history object when the edit returns the present document.
  Undo and redo restore exact snapshots. Source: `state/document-history.ts`.
- **Session dispatch.** The generic `edit` action already accepts
  `(document) => ChantDocument | AccidentalEditResult`. Rejection messages are
  derived in the reducer. Source: `state/editor-session.ts` (`EditorAction`,
  `case 'edit'`).
- **Selection.** `reconcileSelection` keeps a selection whose IDs survive and
  otherwise clears it. A range whose endpoint is missing is cleared. Source:
  `state/selection.ts`.
- **Persistence.** `encodeDocument` validates through `validateDocument`
  (neumes, lyric anchors, divisions and clefs, accidentals) and writes v10.
  Source: `persistence/native-document.ts`.

Nothing above needs a generic transaction framework. Each command builds one
complete candidate, validates it, and returns it or the input, as delete and
paste already do.

## 2. Proposed command interfaces

New modules under `src/editor/commands/`, each with a co-located test:
`insert-note-in-neume.ts`, `split-neume.ts`, `merge-neumes.ts`, and one
small shared module (working name `structural-neume-edit.ts`) for the result
type and the accidental finalizer (section 5).

```ts
export type StructuralEditRejection =
  | 'invalid-document' // input fails deriveScoreOrder or resolveEffectivePitches
  | 'missing-target' // a named neume or note is absent, or the note is not in the named neume
  | 'invalid-position' // empty split part; merge of a neume with itself
  | 'invalid-id' // fresh ID blank, non-string or colliding
  | 'unsafe-pitch' // inserted position, or its degree under the governing clef, is not a safe integer
  | 'not-adjacent' // merge operands are not consecutive neumes
  | 'structural-boundary' // syllable, division or clef change anchored on the right neume
  | 'liquescence' // a participating neume is liquescent (D4)
  | 'unsupported-contour' // no current kind has the resulting contour
  | 'authored-notation' // a form or mora the resulting group does not allow
  | 'accidental-ownership-transfer' // canonical ownership would move where it is not permitted (D2)
  | 'accidental-ownership-conflict' // two signs would share one owner
  | 'accidental-placement' // an authored placement would become invalid (D5)
  | 'accidental-pitch'; // an existing note's degree or alteration would change

export interface StructuralEditResult {
  /** The input document itself whenever `rejection` is not null. */
  document: ChantDocument;
  rejection: StructuralEditRejection | null;
}

export function insertNoteInNeumeResult(
  document: ChantDocument,
  neumeId: string,
  beforeNoteId: string | null, // null appends
  note: { id: string; staffPosition: StaffPosition },
): StructuralEditResult;

export function splitNeumeResult(
  document: ChantDocument,
  neumeId: string,
  rightFirstNoteId: string, // first note of the new right group
  rightNeumeId: string, // fresh ID for the right group
): StructuralEditResult;

export function mergeNeumesResult(
  document: ChantDocument,
  leftNeumeId: string,
  rightNeumeId: string,
): StructuralEditResult;
```

Each has a plain variant (`insertNoteInNeume`, `splitNeume`, `mergeNeumes`)
returning `ChantDocument`, as `deleteNote` wraps `deleteNoteResult`. Exact
names, and whether the rejection is a string union or a discriminated union
carrying detail (for example the conflicting note, as `PitchConflict` does),
are implementation choices within this contract. The two ownership reasons
stay distinct either way: a prohibited transfer is not a collision.

Why these identifiers:

- **Stable IDs, not indexes.** Selection and the note-level commands use
  IDs. Naming both the neume and the note rejects a stale request instead of
  acting on whatever now sits at an index.
- **`beforeNoteId: string | null`** mirrors `ScoreInsertionBoundary`
  (`before…Id`, `null` at the end).
- **The merge names both operands**, so a stale request cannot merge the
  wrong neighbour.

**Rejection precedence** is fixed so that tests are deterministic. The first
failing check names the reason, in this order: `invalid-document`,
`missing-target`, `invalid-position`, `invalid-id`, `unsafe-pitch`,
`not-adjacent`, `structural-boundary`, `liquescence`, `unsupported-contour`,
`authored-notation`, `accidental-ownership-transfer`,
`accidental-ownership-conflict`, `accidental-placement`, `accidental-pitch`.

### Pitch-related reasons

| Situation                                                                                               | Reason             |
| ------------------------------------------------------------------------------------------------------- | ------------------ |
| The input's effective pitches cannot be resolved (`resolveEffectivePitches(document)` is `null`)        | `invalid-document` |
| The inserted `staffPosition` is not a safe integer (for example `staffPosition(2 ** 53)`)               | `unsafe-pitch`     |
| The inserted position is safe, but its degree under the governing clef is not (position + clef offset)  | `unsafe-pitch`     |
| A regrouping would change an existing note's degree or alteration, or leave it without a resolved pitch | `accidental-pitch` |

The governing clef offset is read from the existing `pitchContexts` entry of
any note of the target neume. A clef never changes inside a neume. The first
row matches paste, which also requires resolvable input pitches. It means a
legacy score whose positions are so extreme that their degrees overflow
cannot be edited structurally. Such scores are accepted elsewhere only
because `hasValidAccidentals` skips empty accidental collections. The
`StaffPosition` constructor and validators are unchanged, and the separate
safe-integer maintenance question stays out of scope.

## 3. Semantics

### Common rules

These hold for all three commands.

- **Identity.** Every existing note object is reused **by reference** and
  never rebuilt. Its ID, position, form and marks are unchanged. A neume ID
  survives unless the operation retires it (merge, right operand). No mark or
  form is moved onto another note (ADR 0029). An accidental's owner changes
  only on merge, only by ADR 0021 canonicalization, and only with unchanged
  pitches (section 5).
- **Construction.** Each resulting group is built by `neumeOfContour`
  (section 8) as `{ id, kind, notes }`, with no other own key, and accepted
  only if `isValidNeume` accepts it.
- **Containers.** Only `neumes`, and on a canonicalizing merge
  `accidentals`, are new arrays. `syllables`, `divisions`, `clefChanges`,
  other neumes, unchanged accidental entities and the other document fields
  are kept by reference. No anchor needs rewriting: splits and merges happen
  between neumes that have no division or clef between them.
- **Domain validation, not import validation.** See
  [Validation inside the commands](#validation-inside-the-commands).
- **Atomicity.** All checks run on the complete candidate. On any failure
  the result is the input document itself, with a reason. No partial state
  is observable.
- **No-ops.** None of the three has a meaningful no-op. Every degenerate
  request (empty part, merge with itself, unknown ID) is a rejection and
  returns the input object.

### 3.1 `insertNoteInNeume`

- **Target.** `neumeId` must exist. `beforeNoteId`, when not `null`, must be
  a note of that neume.
- **Positions.** Beginning (`beforeNoteId` is the first note), interior, and
  end (`null`) are all supported. **Append is the special case
  `beforeNoteId = null`**, not a separate command.
- **New note.** The caller supplies `{ id, staffPosition }` only (D6). The
  command builds exactly `{ id, staffPosition }`, so the note has no form or
  mark. The ID must be a non-blank string, distinct from every `semanticIds`
  entry and division ID. The position and its degree must be safe integers
  (section 2).
- **Identity.** The neume ID and every existing note object are kept.
- **Classification.** The new ordered sequence is classified. `null` (an
  unsupported signature, or six notes) rejects with `unsupported-contour`. A
  five-note source therefore always rejects.
- **Forms and marks.** Existing forms, mora and episemata stay on their
  notes. If the resulting kind, length or index does not allow them, the
  insertion rejects (`authored-notation`). It never removes a mark to fit.
- **Repeated notes.** Explicit insertion may create a Bistropha or
  Tristropha when the contour and authored notation allow it (D1).
- **Liquescence.** A liquescent source rejects (D4).
- **Accidentals.** No sign may change owner (D2): inserting a matching B
  before an existing sign's owner in the same neume rejects with
  `accidental-ownership-transfer`, even if no existing pitch would change.
  The new note's effective pitch is derived from context. No sign is created
  or removed.
- **Anchors.** No syllable, division or clef anchor changes. Score order of
  neumes is unchanged.

### 3.2 `splitNeume`

- **Boundary.** The split falls immediately before `rightFirstNoteId`, which
  must be a note of `neumeId`. If it is the first note, the left part would
  be empty, so the split rejects (`invalid-position`). A Punctum therefore
  cannot be split.
- **Parts.** Left = notes before the boundary, right = the note and those
  after it. Each is classified and validated **independently**. Either
  failing rejects the whole split. Every prefix and suffix of a supported
  signature is itself supported, so a split never yields
  `unsupported-contour`. Its notation rejections are `authored-notation`
  only. The unmarked tier asserts this.
- **Identity.** The left part keeps the original neume ID. The right part
  takes `rightNeumeId`, which is validated like any fresh ID. Every note
  object, and the order of all notes, is unchanged.
- **Placement in order.** The right neume is inserted immediately after the
  left in `neumes`. Divisions and clef changes anchored before the
  **following** neume stay before it, and so after the right part. Those
  anchored before the left neume stay before it. Nothing can be anchored
  between the parts, because the right ID is new.
- **Syllables.** A syllable anchored on the original ID stays on the left
  part. No syllable is created. The right part has no anchor, so it belongs
  to the left part's syllable (or remains untexted), like any other
  unanchored neume (`findSyllableForNeume`). Word scope is unchanged, so no
  accidental reset is introduced.
- **Forms and marks.** Each part must allow every form and mark on its own
  notes, otherwise `authored-notation`.
- **Repeated notes.** A Bistropha or Tristropha may be split into Puncta or
  a Punctum and a Bistropha (D1).
- **Liquescence.** A liquescent source rejects (D4).
- **Accidentals.** Section 5. Split is accidental-neutral by construction,
  and the finalizer still runs with no ownership change permitted.

**Semantic split, not engraving partition.** `splitNeume` changes the stored
group boundary: two neume entities, two figures, derived intra-syllable
spacing between them (ADR 0026), separate wrapping units, and a new ID that
can later anchor a syllable, division or clef. A graphical partition is the
internal construction of **one** group, for example a Scandicus flexus drawn
as Pes + Clivis (ADR 0025) or `extendedScandicusElements` (ADR 0024). That
is engraving resolution (ADR 0029 layer 3). It is never authored by
`splitNeume`, and `splitNeume` is never used to select one.

### 3.3 `mergeNeumes`

- **Operands.** Both IDs must exist (`missing-target`) and differ
  (`invalid-position`). The right neume must be at index left + 1 in
  `neumes`, which is score order for neumes (`not-adjacent`). Argument order
  matters: the right operand never precedes the left.
- **Boundaries.** Reject (`structural-boundary`) if any syllable has
  `startsAtNeumeId` equal to the right ID, word or continuation alike: its
  text and boundary cannot be kept. Also reject if any division or clef
  change has `beforeNeumeId` equal to the right ID: a division or clef inside
  one neume cannot be represented. Otherwise the right neume is already in
  the left's syllable, or both are untexted, so lyric membership and word
  scope are unchanged.
- **Identity.** The merged group keeps the left ID. The right ID is retired.
  All note objects are kept, left notes then right notes, in their original
  order.
- **Classification.** The combined sequence is classified. Six or more
  notes, or an unsupported signature, rejects with `unsupported-contour`.
- **Forms and marks.** Every form and mark must be allowed in the merged
  group at its new index, otherwise `authored-notation`.
- **Repeated notes.** Equal-pitch operands may form a Bistropha or
  Tristropha (D1).
- **Liquescence.** A liquescent operand rejects (D4).
- **Accidentals.** Section 5. Merge is the only operation where a sign's
  canonical owner may change (D3).
- **References.** Accidental `placement.noteId` and `ownerNoteId` are note
  IDs, so they survive. Nothing persistent can reference the retired right
  ID, because of the boundary rule above. Transient references to it (a
  neume selection, a range endpoint, a pending lyric-move candidate) are
  reconciled by the session afterwards (section 9).
- **Automatic merging.** None. Only an explicit call with both IDs merges.
  No other command, insertion or normalization merges neighbours (ADR 0022).

### Validation inside the commands

The commands take valid domain documents (the finalized-command contract)
and keep the document valid by construction plus targeted domain checks.
They do **not** import `persistence/native-document.ts` or call
`validateDocument`. Import-boundary parsing of unknown input stays at the
persistence boundary. `validateDocument` and the native v10 round trip are
**acceptance-test properties** of every accepted result (section 10), not
production calls.

Checks the commands perform:

| Check                                                            | Reuses                                                                               |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Input precondition: score order and effective pitches resolve    | `deriveScoreOrder`, `resolveEffectivePitches`                                        |
| Targets, adjacency and right-neume anchors                       | `findNeume`, `findNote`, the syllable/division/clef arrays                           |
| Fresh ID: non-blank string, not in `semanticIds` or division IDs | `semanticIds` (as `insertNeume` and paste)                                           |
| Inserted position and degree are safe integers                   | `Number.isSafeInteger`, `pitchContexts` offset                                       |
| Each rebuilt group is a valid neume                              | `neumeOfContour`, `isValidNeume`                                                     |
| Accidental ownership, placement and pitch preservation           | `pitchContexts`, `canonicalBOwner`, `hasValidAccidentals`, `resolveEffectivePitches` |

Checks the commands do not need, because the property holds by
construction:

- **Global ID uniqueness** (`hasValidDivisions`). The only new ID is checked
  against every existing semantic and division ID, and no ID is duplicated
  or reused.
- **Division and clef anchors** (`hasValidDivisions`). No anchor is created
  or moved. Split anchors nothing on the new neume, and merge requires the
  retired neume to be unanchored.
- **Lyric anchor order** (`hasValidLyricAnchors`). No syllable is created or
  moved. Split inserts an unanchored neume, and merge removes one. The
  relative order of anchored neumes is unchanged.

Paste needs those checks because it splices divisions and neumes; CN-2 does
not touch those collections. If implementation finds a case where one of
these properties does not hold by construction, that is a stop condition,
not a reason to add a broad validation pass.

## 4. Accepted and rejected examples

The cases below were checked with a throwaway, uncommitted probe against
`classifyContour`, `isValidNeume`, `pitchContexts`, `canonicalBOwner`,
`resolveEffectivePitches`, `hasValidAccidentals`,
`reconcileAccidentalsResult` and `deleteNote` at the baseline. Positions are
staff positions; `q` = quilisma, `v` = virga, `i` = inclinatum, `·` = mora.

| #   | Operation                                                                           | Result         | Outcome                                                                                             |
| --- | ----------------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------- |
| E1  | Append 1 to Torculus `0 3 2`                                                        | `0 3 2 1`      | Accept: Pes subbipunctis                                                                            |
| E2  | Insert 0 before quilismatic Podatus `2q 4`                                          | `0 2q 4`       | Accept: quilismatic three-note Scandicus (quilisma now at index 1, where it is allowed)             |
| E3  | Append 5 to quilismatic Podatus `2q 4`                                              | `2q 4 5`       | Reject `authored-notation`: quilisma at index 0 of a Scandicus                                      |
| E4  | Append 4 to Punctum `2v`                                                            | `2v 4`         | Reject `authored-notation`: no virga in a Podatus                                                   |
| E5  | Append 4 to Podatus `0 2·`                                                          | `0 2· 4`       | Reject `authored-notation`: mora on the middle note only is not a Scandicus scope                   |
| E6  | Append 2 to Podatus `0 2`                                                           | `0 2 2`        | Reject `unsupported-contour` (`+=`)                                                                 |
| E7  | Insert into any five-note neume                                                     | six notes      | Reject `unsupported-contour`                                                                        |
| E8  | Split quilismatic Scandicus `0 2q 4` before `2q`                                    | `0` \| `2q 4`  | Accept: Punctum + quilismatic Podatus                                                               |
| E9  | Split quilismatic Scandicus `0 2q 4` before `4`                                     | `0 2q` \| `4`  | Reject `authored-notation`: quilisma at index 1 of a Podatus                                        |
| E10 | Split Clivis `4· 3·` (mora on both) before `3·`                                     | `4·` \| `3·`   | Accept: two Puncta, mora `sole` each                                                                |
| E11 | Split Torculus `0 4· 3·` (final two) before `4·`                                    | `0` \| `4· 3·` | Accept: Punctum + Clivis with mora on both                                                          |
| E12 | Split Climacus `4 3 2` before `3`                                                   | `4` \| `3 2`   | Accept. The derived diamonds become a Punctum and a Clivis: derived engraving, not an authored form |
| E13 | Split any Punctum                                                                   | —              | Reject `invalid-position`                                                                           |
| E14 | Merge Podatus `0 2` + Clivis `3 1`                                                  | `0 2 3 1`      | Accept: Scandicus flexus                                                                            |
| E15 | Merge Podatus `0 2` + Podatus `1 3`                                                 | `0 2 1 3`      | Accept: Torculus resupinus                                                                          |
| E16 | Merge Clivis `4 3·` + Punctum `2`                                                   | `4 3· 2`       | Reject `authored-notation`: middle-note mora on a Climacus                                          |
| E17 | Merge Punctum `4` + Punctum `3i`                                                    | `4 3i`         | Reject `authored-notation`: inclinatum is a Punctum-only form                                       |
| E18 | Merge when the right neume starts a syllable                                        | —              | Reject `structural-boundary`                                                                        |
| E19 | Merge across a division or clef change before the right neume                       | —              | Reject `structural-boundary`                                                                        |
| E20 | Merge left with a non-adjacent neume                                                | —              | Reject `not-adjacent`                                                                               |
| E21 | Any operation on an epiphonus, cephalicus or augmentative pes                       | —              | Reject `liquescence`                                                                                |
| E22 | Insert 3 into Punctum `3`; merge Puncta `3` + `3`                                   | `3 3`          | Accept: Bistropha (D1)                                                                              |
| E23 | Same, with Punctum `3·`                                                             | `3· 3`         | Reject `authored-notation`: a Bistropha allows no mora                                              |
| E24 | Insert 4 between the notes of Bistropha `2 2`                                       | `2 4 2`        | Accept: Torculus (D1). Deleting the 4 afterwards is rejected: named asymmetry X1                    |
| E25 | Insert `staffPosition(2 ** 53)` anywhere                                            | —              | Reject `unsafe-pitch`: not a safe integer                                                           |
| E26 | Insert `Number.MAX_SAFE_INTEGER` into a neume under an F clef on line 1 (offset +3) | —              | Reject `unsafe-pitch`: safe position, unsafe degree                                                 |
| E27 | Insert `-Number.MAX_SAFE_INTEGER` into a neume under a C clef on line 4 (offset −6) | —              | Reject `unsafe-pitch`: safe position, unsafe degree                                                 |

Accidental examples are in section 5.

## 5. Accidental preservation policy (ADR 0021)

### How the code resolves accidentals today

- `pitchContexts` walks `deriveScoreOrder` once. Scope increments at each
  division and at each neume that a `word` syllable anchors. Clef changes
  change the offset only.
- A sign with default placement takes effect at the **first note of its
  owner's neume** (`writtenAccidentals`: `location = owner.neume.notes[0]`).
  An explicit `above-note` sign takes effect at its anchor note.
- `canonicalBOwner` is the first note of the owner's neume with the same
  degree. Validity requires the stored owner to be canonical, one sign per
  owner, and valid explicit spans (anchor in an earlier neume, same scope,
  no matching note or same-register sign in between).
- `resolveEffectivePitches` applies signs at their location and keeps a
  register's state until the scope changes.

So **neume grouping changes sign meaning in two ways**: the canonical owner
is "first matching B in its neume", and a default sign's point of effect is
"start of its owner's neume". Merging can move both earlier. Inserting a
matching B before an owner moves ownership to the new note.

### Why `hasValidAccidentals` and `reconcileAccidentals` are insufficient

The probe found, and the independent review confirmed from source, that
`reconcileAccidentalsResult` accepts, with no rejection, regroupings that
change music:

- **Merge `[B]` + `[B♭ with flat sign]` → Bistropha:** reconcile moves the
  owner to the first B, and the first B, which was **B-natural**, becomes
  **B-flat**. The result is valid, but an existing note's pitch changed.
- **Merge `[G]` + `[B with flat placed above G]`:** the explicit placement
  becomes invalid, because its anchor is now in the owner's neume. Reconcile
  silently restores default placement and drops the authored placement.
- **Insert a B between an explicit anchor and its owner:** reconcile drops
  the placement. The inserted note would read flat under the authored
  placement and natural after the repair.

`hasValidAccidentals` alone is no better: it rejects non-canonical owners
that merge may legitimately normalize (D3), and says nothing about pitch.

### Preservation condition

`before` is the input. `candidate` is the regrouped document with the
original accidental entities. `final` is `candidate` after any permitted
ownership normalization. An edit is accepted only if all of these hold:

1. **Owners.** For each sign, `canonicalBOwner` in `candidate` of its stored
   owner is found. It cannot be missing for a valid input, because no note is
   removed and no position or clef changes. If it is missing, reject
   `invalid-document`.
   - **Insert and split:** the canonical owner must equal the stored owner,
     otherwise reject `accidental-ownership-transfer` (D2). For split this is
     unreachable by construction and is kept as a guard.
   - **Merge:** the owner may change to the canonical owner, an existing
     earlier matching B (D3).
2. **No collision.** No two signs share a final owner, otherwise reject
   `accidental-ownership-conflict`.
3. **Entities.** No sign is created or removed. Every sign's ID, kind and
   `placement` (present or absent, same anchor note) is unchanged.
   Unchanged entities and, when nothing changes, the `accidentals` array are
   reused by reference.
4. **Placement validity without repair.** `hasValidAccidentals(final)`,
   otherwise reject `accidental-placement` (D5).
5. **Sounding pitch.** For every note ID in `before`,
   `resolveEffectivePitches(final)` has an entry with the same `degree` and
   `alteration`. A missing entry or any difference rejects
   `accidental-pitch`, naming the first such note in score order. This is
   the comparison paste makes.
6. **New note (insert only).** It takes whatever effective pitch `final`
   derives for it, possibly flat from an existing sign or by inheritance. No
   sign is created for it, and none is removed because of it.

### Finalization approach: B (recommended)

Two approaches were compared.

- **A. Repair, then detect.** Call
  `reconcileAccidentalsResult(before, candidate)` and reject if, relative to
  `candidate`, it dropped a sign, removed a placement or changed a forbidden
  owner. It reuses the most code, but it expresses the policy as "let repair
  happen, then diff to see whether it did". The diff must enumerate every
  kind of repair reconcile can make today: owner loss, ownership change and
  placement restoration, each in its own order. It would silently weaken if
  reconcile ever gained another repair. It also performs repairs only to
  throw them away.
- **B. Normalize only what is permitted, then validate strictly.** Use
  `pitchContexts(candidate)` and `canonicalBOwner` per sign (steps 1–2),
  build `final` (reusing entities), then `hasValidAccidentals(final)` and the
  pitch comparison (steps 4–5). The canonical-owner rule is not duplicated:
  `canonicalBOwner` remains its only definition. The only local logic is a
  set of final owners for collision detection, and the per-operation
  permission. Placement repair is never invoked.

**Recommendation: B.** It states the approved policy directly, one step per
condition, with the D2/D3 distinction as a single parameter (for example
`ownership: 'fixed' | 'canonical'`). It never computes a repaired document
it must reject. It needs no change to any accidental helper. It mirrors
paste's strict, non-repairing finalization. The throwaway probe implemented
B and reproduced every outcome below.

### Categories

| Category                         | Example                                                                                                       | CN-2 treatment                                                    |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Canonical ownership change       | A4 (merge)                                                                                                    | Permitted on merge only, with every safeguard above (D3)          |
| Ownership transfer to a new note | A8 (insert)                                                                                                   | Rejected: `accidental-ownership-transfer` (D2)                    |
| Derived drawing position change  | A default sign moves from before the left part to before the right part (A1), or before the merged group (A9) | Permitted: placement data is unchanged and only derived ink moves |
| Authored placement change        | A6, A7                                                                                                        | Rejected: `accidental-placement` (D5)                             |
| Effective pitch change           | A3                                                                                                            | Rejected: `accidental-pitch`                                      |
| Ownership collision              | A5                                                                                                            | Rejected: `accidental-ownership-conflict`                         |

### Examples (C clef on line 3: B = position 3, A = 2, G = 1, C = 4)

| #   | Operation                                                                                                             | Alterations                                 | Outcome                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------ |
| A1  | Split Torculus `A B♭ A` (flat owned by B) before B                                                                    | unchanged                                   | Accept. The sign is now drawn before the Clivis `B♭ A`, not before `A`                     |
| A2  | Split Porrectus `B♭ A B` (flat owned by the first B) before the last B                                                | unchanged: the last B inherits the flat     | Accept. No entity changes                                                                  |
| A10 | Split Torculus `B♭ C B` before C                                                                                      | unchanged: the last B inherits              | Accept                                                                                     |
| A9  | Merge `[C]` + `[B♭]` (flat owned by B) → Clivis                                                                       | unchanged                                   | Accept. The sign is drawn before the Clivis                                                |
| A4  | Merge `[B]` + `[B]`, both already flat (first inherits from an earlier sign, second has a redundant flat) → Bistropha | unchanged                                   | Accept (D1, D3). The redundant sign's owner moves to the first B; ID, kind, placement kept |
| A3  | Merge `[B]` (natural) + `[B]` with a flat sign → Bistropha                                                            | first B: natural → **flat**                 | Reject `accidental-pitch`                                                                  |
| A5  | Merge `[B]` flat sign + `[B]` natural sign                                                                            | —                                           | Reject `accidental-ownership-conflict`                                                     |
| A6  | Merge `[G]` + `[B]` whose flat is placed above G                                                                      | —                                           | Reject `accidental-placement`                                                              |
| A7  | Insert a B into `[G C]` when a later `[B]` has its flat placed above G                                                | —                                           | Reject `accidental-placement`                                                              |
| A8  | Insert a B before A in `[A B♭]` (flat owned by B) → `B A B♭`                                                          | would be unchanged; the new B would be flat | Reject `accidental-ownership-transfer` (D2)                                                |
| A11 | Append a B to Podatus `B♭ C` (flat owned by the first B) → Torculus `B♭ C B`                                          | existing unchanged; the new B is flat       | Accept. The owner stays the first B, because the new note follows it                       |
| A12 | Insert a B into `[C]` → Clivis `C B` while an earlier neume's flat is active                                          | existing unchanged; the new B inherits flat | Accept. No sign changes                                                                    |

**Consequence of D3 for later deletion.** After A4, the sign is owned by
the first B. An ordinary deletion of that note later deletes the sign (ADR
0021 owner loss), even though before the merge the sign was attached to the
other B. Deleting the second B leaves the sign in place. Undo restores the
pre-merge ownership exactly. The CN-2 tests pin this consequence. It is
ADR 0021 behaviour, not a CN-2 change.

**Why split is accidental-neutral.** The owner stays the first matching B
of its own part. A default sign's point of effect moves later only across
notes that cannot match it, because the owner was the first match. No scope
or explicit span changes, because the right part has no anchor and nothing
moves between the parts. The finalizer still runs, so a mistake in this
reasoning rejects the edit instead of changing music.

## 6. Structural-anchor and identity policy

| Reference                        | Insert              | Split                                                                  | Merge                                                             |
| -------------------------------- | ------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Neume ID                         | kept                | left keeps; right new                                                  | left keeps; right retired                                         |
| Existing note IDs and objects    | kept by reference   | kept by reference                                                      | kept by reference                                                 |
| New IDs                          | one note ID         | one neume ID                                                           | none                                                              |
| Syllable `startsAtNeumeId`       | unchanged           | stays on left; right part is a member of the same syllable             | must not reference right (else reject)                            |
| Division / clef `beforeNeumeId`  | unchanged           | unchanged; those before the next neume now follow the right part       | must not reference right (else reject)                            |
| Accidental owner                 | unchanged (D2)      | unchanged                                                              | unchanged or canonical (D3)                                       |
| Accidental placement             | unchanged or reject | unchanged                                                              | unchanged or reject                                               |
| Score order of existing entities | unchanged           | unchanged; one neume inserted after the left part                      | unchanged; the right neume removed                                |
| Playback                         | one note added      | same notes, pitches and durations; right notes report the new neume ID | same notes, pitches and durations; right notes report the left ID |

### Inverse-operation contract

Three levels, kept distinct:

1. **Exact snapshot restoration: mandatory.** Undo after any accepted
   operation restores the exact prior document object, and redo the exact
   result object, through `applyDocumentEdit`/`undoDocumentEdit`/
   `redoDocumentEdit`. This includes a retired right ID and a canonicalized
   owner. No exception exists.
2. **Inverse-command restoration: expected where the reverse command is
   permitted and no approved canonicalization changed the representation.**
   The result deep-equals the original, and every note object is the
   original by reference.
   - `mergeNeumes(splitNeume(d, n, k, r), n, r)` restores `d`. No exception
     is expected.
   - `splitNeume(mergeNeumes(d, l, r), l, firstOf(r), r)` restores `d`,
     except X2.
   - `deleteNote(insertNoteInNeume(d, n, b, x), x.id)` restores `d`, except
     X1. Because of D2, insertion never changes ownership, so deletion of the
     inserted note never removes or moves a sign.
3. **Named asymmetries**, asserted explicitly with their exact expected
   results:
   - **X1. Bistropha middle insertion.** Inserting a higher or lower note
     between the notes of a Bistropha gives a Torculus or Porrectus (D1,
     E24). Deleting the inserted note is then rejected by the preserved
     CN-1b policy that a directional figure never reduces to a repeated-note
     one. Undo is the inverse. Deletion policy is not changed to remove this
     asymmetry.
   - **X2. Merge with canonical ownership change (D3).** After A4, splitting
     at the original boundary leaves the sign on the first B, because that B
     is the canonical owner within its own part. Pitches, sign ID, kind and
     placement match the original; only `ownerNoteId` differs. Undo is the
     inverse.

Evidence from the throwaway probe at the baseline (simulated commands
implementing this plan and approach B, real `deleteNote`):

- **Insert then delete:** 3,556 marked sources (pitch window `[0, 1, 2, 4]`,
  lengths 1–5) and 11,332 accepted insertions. There were 120 exceptions, all
  X1 (60 Torculus, 60 Porrectus).
- **Split and merge round trips:** 8,308 marked splits and their merges,
  with no exception.
- **Small accidental scenarios:** 828 accepted insertions, with 30
  exceptions, all X1. There were 66 `accidental-ownership-transfer`
  rejections. Of 54 accepted merges, 9 split back with X2 and none with an
  unexplained difference.

Repeated-note operations under D1 add no exception beyond X1. A Punctum plus
unison and its deletion, a Bistropha plus unison and its deletion, and the
split and merge of Bistropha and Tristropha all round-trip. Any inverse
failure outside X1 and X2 fails the test and is reported, not suppressed
(section 12).

## 7. Authored-notation preservation policy

- **Form (virga, inclinatum, quilisma)** (note level). Stays on its note. The
  result must allow it at the note's new kind, index and length
  (`allowedNoteForms`), otherwise reject.
- **Mora** (note level). Stays on its note. The resulting marked set must be
  an allowed scope (`moraChoices`), otherwise reject.
- **Horizontal and vertical episema** (note level). Stays on its note. These
  are allowed on every note of every current kind except the second note of a
  liquescent pair, which CN-2 never produces.
- **Liquescence** (whole-neume level). **Reject, with no exception (D4).** A
  liquescent Podatus or Clivis cannot take an insertion, be split or be
  merged. The current vocabulary has no three-note or one-note liquescent
  figure, so the authored appearance could not be kept. CN-2 never creates
  liquescence.
- **Derived diamonds, derived shapes** (derived level). Not authored. They
  follow the resulting figure (E12) and are never turned into authored forms.
- **Accidentals** (entity level). Section 5.

**Why liquescence differs from deletion.** Deleting a note of a liquescent
pair drops the appearance (ADR 0027 D5). That accepted exception is tied to
the loss of a constituent of the two-note figure. Insert, split and merge
remove no note, so the exception is not generalized to them (D4).

## 8. Construction-helper reuse

CN-1b's private `neumeOfKind(id, kind, notes)` builds the exact typed tuple
for a kind without any type assertion. CN-2 needs "classify, then build":

- **Add** one exported function in `domain/neume.ts`, working name
  `neumeOfContour(id, notes): Neume | null`. It is `classifyContour`
  followed by the private `neumeOfKind`, returning `{ id, kind, notes }` with
  no other own key and **no validity decision**. The structural commands
  call `isValidNeume` on its result.
- **Keep** `neumeOfKind` private and unchanged. Exporting it would allow
  building a neume whose stated kind disagrees with its contour.
- **Leave** `normalizeNeumeAfterNoteDeletion` unchanged (D7). Consolidating
  deletion onto `neumeOfContour` can be reconsidered in CN-3. The frozen
  CN-1b reference and its assertions are retained.
- **Not proposed:** a generic `rebuildNeume(kind, notes)` cast, a combined
  "classify and validate" API returning rejection reasons (validation
  reasons belong to each command's precedence), or any decision about the
  CN-3 kind-less representation. The helper is a thin seam that CN-3 can
  re-implement.

Exhaustive typed tuple construction is preserved: `neumeOfKind` keeps its
exhaustive `switch` over `Neume['kind']`.

## 9. History and selection boundaries

**In CN-2 (pure, domain and commands):** the three commands, their result
type, the accidental finalizer, the construction helper, and tests at the
command and `DocumentHistory` level.

**Deferred to editor-session integration (TX, or a later authorized step):**

- dispatching the commands, either through the existing `edit` action or a
  new action (the `edit` action's result type would need widening to carry
  `StructuralEditRejection`);
- user-facing rejection text and announcements;
- selection remapping after a merge (for example moving a neume selection
  from the retired right ID to the left ID) and after a split. Without it,
  the existing `reconcileSelection` clears a selection of the retired neume
  and keeps a note selection, because note IDs survive;
- focus requests, a pending lyric move whose candidate is the retired ID,
  accidental-placement targeting state, and pending-workflow guards;
- ID allocation calls at the interaction boundary;
- any toolbar, shortcut, gesture or accessible label.

**History without UI.** `applyDocumentEdit` already gives atomic undo and
redo for any finalized command. CN-2 verifies it directly: one accepted
operation adds exactly one past entry; a rejected one returns the same
history object; undo restores the exact prior document object and redo the
exact result object, with all IDs (inverse-operation contract, level 1).
Autosave (`usePersistedSession`) saves only when `history.present` changes
identity, so rejected operations cannot trigger writes. No browser test is
needed, because no existing browser contract changes.

## 10. Acceptance-test matrix

Vitest only, in the existing layout. The CN-1a and CN-1b suites, including
the frozen deletion reference, are retained unchanged, apart from the
step 0 comment correction.

Oracles must not reuse the code under test. A resulting group's expected
kind is the unique kind among all 14 that `isValidNeume` accepts for the
marked notes, as in CN-1b. The expected accept/reject decision comes from
that oracle plus the written policy (D1, D4), not from `classifyContour`.
Expected accidental outcomes come from an independent before/after
comparison of owners, placements and `resolveEffectivePitches`, not from the
finalizer.

### Bounded inventories

The full CN-1b marked inventory is **not** crossed with itself for merge.
Each tier has a stated bound and asserts its case count. Sizes were measured
with the probe. Runtimes are probe estimates of the core work and are
targets, not guarantees.

| Tier                       | Content                                                                                                                                                                                                                                                                                                                        | Size (measured)                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| T1 insert, unmarked        | Every supported unmarked source of 1–5 notes over the CN-1b pitch window `[-4, -1, 0, 1, 3, 6, 10]` (1,883 sources), at every position 0…n, with every window pitch inserted                                                                                                                                                   | 64,876 cases                                                                                             |
| T1 split, unmarked         | Every supported unmarked source of 2–5 notes over the same window, at every boundary                                                                                                                                                                                                                                           | 5,502 cases                                                                                              |
| T1 merge, unmarked         | Every pair of supported unmarked operands over `[-1, 0, 1, 2, 4]` with combined length ≤ 6 (five values, so every five-note result signature is realizable), plus the merge back of every accepted T1 split                                                                                                                    | 30,535 pairs + ≤ 5,502                                                                                   |
| T1 coverage assertions     | The set of accepted result signatures per operation equals the supported set reachable by it (2–5 notes for insert and merge; for split, every prefix and suffix), six-note results always reject, and split never yields `unsupported-contour`                                                                                | —                                                                                                        |
| T2 marked, insert/split    | One pitch realization per supported signature (19, taken from the CN-1b window) with every allowed mark pattern: each form, each mora scope, each horizontal and vertical episema placement as in the CN-1b mark tier. Insert at every position with a pitch above, below and equal to each neighbour; split at every boundary | ≈ 400 marked sources (394 measured on 17 signatures); estimated under 10,000 insertions and 1,500 splits |
| T2 marked, merge           | Each marked source as one operand × one unmarked realization of every supported signature as the other × three transpositions (−3, 0, +3), in both orders                                                                                                                                                                      | ≈ 20,000–25,000 evaluations (20,352 measured on the 17 signatures realizable in `[0, 1, 2, 4]`, 73 ms)   |
| T2 named marked × marked   | Both operands marked: mora on both (`4·` + `3·` → Clivis both), quilisma + following mora, episemata on both sides, vertical episema at the junction, a mora that becomes invalid only in combination                                                                                                                          | named, ~15                                                                                               |
| T3 accidentals             | Context sign {none, flat, natural} on an earlier B × target sign {none, flat, natural} × target neume over {A, B, C} of 1–3 notes × {default, explicit above an earlier note} × every insert position and pitch in {A, B, C}, every split boundary, and merge with the preceding neume, plus A1–A12                            | low thousands (probe without the placement dimension: ≈ 2,000 insertions, 183 merges)                    |
| T4 authored conflicts      | E1–E27 and the liquescent figures at every position, boundary and operand side                                                                                                                                                                                                                                                 | named                                                                                                    |
| T5 identity, anchors, IDs  | See the rows below                                                                                                                                                                                                                                                                                                             | named                                                                                                    |
| T6 history and persistence | See the rows below                                                                                                                                                                                                                                                                                                             | named + one per transition class                                                                         |

Justified reductions:

- **Merge pitch window.** CN-1a proved classification is invariant under
  interval size and transposition over the full window. A five-value window
  realizes every merge result signature, so the 252,203 pairs over the
  seven-value window would add no signature.
- **Marked operands.** One realization per signature suffices because marks
  are validated per kind, length and index, not per pitch. Marked × marked
  is reduced to named cases, since validity depends only on the combined
  mark pattern, which T2 covers from either side.
- **Episema patterns (as implemented).** Forms and mora scopes are
  exhaustive in T2. Episemata are representative: none, or one note with a
  horizontal, vertical or both episemata (1 + 3n patterns), not every
  combination across notes. Named insert and split cases put episemata on
  several existing notes at once; merge's named marked × marked cases mark
  both operands.
- **Accidental tier.** Small documents suffice, because ownership, placement
  and scope depend on note order, degree and neume boundaries, not on
  absolute pitch.

Target: each new test file runs in about a second or less locally. CN-1b's
143,909 deletions ran in about 0.35 s.

### Matrix

| Area                           | Insert                                                                                                                                                                                                  | Split                                                                                                                                 | Merge                                                                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cardinality and contour        | T1, T2                                                                                                                                                                                                  | T1, T2                                                                                                                                | T1, T2                                                                                                                                                     |
| Forms, mora, episemata         | T2, T4                                                                                                                                                                                                  | T2, T4                                                                                                                                | T2 (both operands), named marked × marked, T4                                                                                                              |
| Repeated notes (D1)            | Punctum + unison, Bistropha + unison, X1                                                                                                                                                                | Bistropha and Tristropha at every boundary                                                                                            | Puncta into Bistropha and Tristropha; Punctum + Bistropha                                                                                                  |
| Liquescence (D4)               | every liquescent figure, every position                                                                                                                                                                 | every liquescent figure                                                                                                               | every liquescent figure on each side                                                                                                                       |
| Identity                       | Neume ID kept; existing notes `toBe` originals; new note's own keys exactly `id`, `staffPosition`; result's own keys `id`, `kind`, `notes`                                                              | Left keeps ID; right has the given ID; all notes `toBe` originals, in order                                                           | Left ID kept; right ID absent; notes `toBe` originals, in order                                                                                            |
| IDs                            | Blank, non-string, or equal to any note, neume, syllable, division, clef-change or accidental ID → `invalid-id`                                                                                         | Same for `rightNeumeId`                                                                                                               | —                                                                                                                                                          |
| Targets                        | Unknown neume; `beforeNoteId` in another neume → `missing-target`                                                                                                                                       | Unknown note; note in another neume; split before the first note                                                                      | Unknown IDs; same ID twice; reversed operands; gap of one or more neumes                                                                                   |
| Pitch reasons                  | E25–E27; an input whose pitches cannot resolve → `invalid-document`                                                                                                                                     | `invalid-document` input                                                                                                              | `invalid-document` input                                                                                                                                   |
| Structural anchors             | Syllables, divisions, clefs and their arrays kept by reference                                                                                                                                          | A syllable on the source stays on the left; divisions and clefs before the next neume follow the right part; arrays kept by reference | Word and continuation syllable on right, division before right, clef change before right (with and without a division) → reject; syllable on left accepted |
| Accidentals                    | T3, A7, A8, A11, A12                                                                                                                                                                                    | T3, A1, A2, A10; placement anchored in either part; owner in the right part                                                           | T3, A3–A6, A9; D3 deletion consequence; placements anchored before the left neume; signs in two registers                                                  |
| Inverse contract               | Level 2 with X1 asserted explicitly                                                                                                                                                                     | `merge(split)`, no exception                                                                                                          | `split(merge)` with X2 asserted explicitly                                                                                                                 |
| Atomicity                      | Every rejection returns the input `toBe`; a deep-frozen input is accepted and never mutated                                                                                                             | Same                                                                                                                                  | Same                                                                                                                                                       |
| Document validity (test-only)  | Every accepted T3–T5 result, and one per (operation, source variant, result variant) class from T1/T2, passes `validateDocument`; `decodeDocument(encodeDocument(result))` deep-equals it at version 10 | Same                                                                                                                                  | Same                                                                                                                                                       |
| History                        | One entry per accept; same history on reject; undo/redo object identity; IDs restored                                                                                                                   | Same                                                                                                                                  | Same, including the retired ID and pre-D3 ownership after undo                                                                                             |
| Selection (existing behaviour) | Note and neume selections survive                                                                                                                                                                       | A selection of the source neume survives (ID kept)                                                                                    | Neume selection of right cleared; note selection in right kept; range with a right endpoint cleared                                                        |
| Bundled examples               | Every bundled example: every split boundary and every adjacent merge either rejects with the input or yields a document that passes `validateDocument`. The example files are unchanged.                | Same                                                                                                                                  | Same                                                                                                                                                       |

## 11. Proposed implementation sequence

One implementation PR, with a checkpoint commit per step (D8):

0. **Carry-over correction.** Narrow the malformed-input comment in
   `src/editor/domain/deletion-normalization.test.ts` to the verified claim:
   over the sampled malformed inputs, the new implementation does not throw
   or construct an invalid replacement neume. Sparse arrays are excluded,
   and an invalid original may be returned unchanged. Comment only; no
   assertion changes.
1. **Helper.** `neumeOfContour` and its tests. `neumeOfKind` stays private;
   deletion normalization is untouched (D7).
2. **Shared module.** `StructuralEditResult`, the rejection union, and the
   approach-B accidental finalizer with its `fixed` / `canonical` ownership
   parameter, tested on hand-built candidates for A1–A12.
3. **`insertNoteInNeume`** with T1, T2, T3, T4 rows and X1.
4. **`splitNeume`** with its rows.
5. **`mergeNeumes`** with its rows, the inverse contract and X2.
6. **History, persistence (test-only) and selection tests**, and the
   bundled-example sweep.
7. **Documentation.** Commands and history (a "Structural neume commands"
   section), domain model (structural identity rules), testing guide
   (feature index), the parent CN plan's CN-2 status, and the roadmap.

If implementation reveals substantial unexpected complexity, report it
before changing these delivery boundaries.

## 12. Verification requirements and stop conditions

Verification for the implementation PR:

- Standard gate: `npm run format:check`, `npm run lint`, `npm test`,
  `npm run build`, `git diff --check`.
- No Playwright run is required: no call site, interaction, layout,
  deletion or persistence path changes.
- The geometry baseline is not required: classification and validity code
  are unchanged. If either is touched after all, run
  `node scripts/verification/geometry-baseline.mjs origin/master` (expected:
  exit 0, no case valid on one side only), and report why.
- Report each tier's asserted case count and the new test files' runtimes.
- Original audit checksum unchanged:
  `fb9791b268e67ac993c2e5e947a119390b73574429d6c3dd5e08a7f4fa32d16f`.

Stop and report options if:

- an accepted operation would change any existing note's effective pitch,
  any sign's ID, kind or placement, or create or drop a sign;
- insertion or split would change any sign's owner, or a merge would change
  one other than by `canonicalBOwner`;
- implementation seems to require changing `isValidNeume`,
  `classifyContour`, `normalizeNeumeAfterNoteDeletion`, a rule table, any
  accidental helper or any ADR 0021 behaviour;
- an inverse-property failure falls outside X1 and X2;
- a property listed as "by construction" in the validation section turns
  out not to hold;
- production commands seem to need the persistence parser;
- an existing assertion (including the CN-1a and CN-1b suites and the
  frozen reference) would need to change;
- any native v10 output for an unchanged document would change, or a
  schema change seems necessary;
- production code would need `any`, a non-null assertion or an unchecked
  type assertion;
- a user-facing call site seems necessary to verify a contract;
- a tier's runtime makes the routine unit suite noticeably slower than the
  targets above.

## 13. Accepted decisions (owner, independent review of PR #166)

- **D1. Explicit repeated-note results: approved.** Explicit insert, split
  and merge may create a Bistropha, a Tristropha or individual Puncta when
  the resulting contour and authored-notation rules allow it. No automatic
  merging is introduced. The deletion policy is unchanged, which creates the
  named asymmetry X1.
- **D2. Ownership transfer to an inserted note: rejected initially.** An
  inserted note may not become the canonical owner of an existing sign, even
  when every existing pitch would be unchanged. This prevents a later
  ordinary deletion of the inserted note from removing an existing authored
  sign. A8 rejects with `accidental-ownership-transfer`, distinct from
  `accidental-ownership-conflict`. ADR 0021 and deletion behaviour are not
  changed, and no compensating sign is created. CN-5A's accidental-scope
  investigation may reconsider this.
- **D3. Canonical ownership change on merge: approved with safeguards.** A
  sign may move to an earlier existing matching B under ADR 0021
  canonicalization, provided its ID and kind are kept, no sign is created or
  removed, the authored placement is unchanged, no collision arises, and
  every existing note keeps its degree and alteration. The consequence for
  later deletion of the new owner is documented in section 5.
- **D4. Liquescence: approved.** Structural insert, split and merge
  involving a liquescent neume reject. The constituent-deletion exception
  (ADR 0027 D5) is not generalized to operations that remove no note.
- **D5. Invalid authored placement: approved.** Reject, rather than repair or
  revert to default placement.
- **D6. Inserted-note fields: approved.** ID and staff position only.
- **D7. Re-expressing deletion normalization: deferred.**
  `normalizeNeumeAfterNoteDeletion` is unchanged in CN-2. `neumeOfContour`
  is introduced for the structural commands, and `neumeOfKind` stays
  private. Consolidation can be reconsidered in CN-3. The frozen CN-1b
  reference and its assertions are retained. The malformed-input comment
  correction remains authorized as step 0.
- **D8. Delivery: approved.** One implementation PR with checkpoint
  commits.

No owner decision remains open in this plan. Recommendations the review did
not address explicitly are approach B (section 5) and the inventory bounds
(section 10). The plan treats them as the proposal under review.

## Recorded CN-1b review decisions

From the independent review that approved PR #165:

- The frozen deletion-normalization reference and its differential test are
  retained. Reassess, and preferably retire, the frozen reference during
  CN-3, when the internal representation changes, keeping meaningful
  independent regression coverage and the historical equivalence evidence.
- The legacy implementation is not an immutable contract for future,
  intentionally approved editing-policy changes.
- The 21 malformed-input differences are accepted as outside the
  valid-document equivalence claim. Deletion normalization is not
  complicated to preserve inconsistent behaviour on duplicate note IDs or
  invalid neumes.
- The comment correction is step 0 of the next authorized implementation
  PR, not a separate PR.

## Delivery

This plan is delivered as a documentation-only PR against `master`.
Verification is the documentation tier: `npm run format:check`,
`git diff --check`, relative-link and heading-fragment checks, and the audit
checksum. The PR is not merged by the implementing agent, and CN-2
implementation does not start without separate authorization.
