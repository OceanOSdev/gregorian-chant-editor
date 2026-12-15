# Plan: CN-2 structural neume commands

Branch: `docs/cn-2-structural-commands-plan` (this plan only)
Target: `master`, baseline `5b883221127f42415c4d96aab3bf37590d6fa8f2` (the
CN-1b merge, PR #165)
Status: **planning only, awaiting independent review.** No CN-2
implementation is authorized.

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
`classifyContour`, any rule table (forms, mora, liquescence), accidental
behaviour, the schema, persistence or engraving.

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
type and the accidental-preservation finalizer.

```ts
export type StructuralEditRejection =
  | 'invalid-document' // input fails deriveScoreOrder or resolveEffectivePitches, as paste requires
  | 'missing-target' // a named neume or note is absent, or the note is not in the named neume
  | 'invalid-position' // empty split part; merge of a neume with itself
  | 'invalid-id' // fresh ID blank, non-string or colliding
  | 'unsafe-pitch' // inserted position, or its degree under the effective clef, is not a safe integer
  | 'not-adjacent' // merge operands are not consecutive neumes
  | 'structural-boundary' // syllable, division or clef change anchored on the right neume
  | 'liquescence' // a participating neume is liquescent (see section 7)
  | 'unsupported-contour' // no current kind has the resulting contour
  | 'authored-notation' // a form or mora the resulting group does not allow
  | 'accidental-ownership-conflict'
  | 'accidental-placement'
  | 'accidental-pitch';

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
are implementation choices within this contract.

Why these identifiers:

- **Stable IDs, not indexes.** Selection and the note-level commands use
  IDs. Naming both the neume and the note rejects a stale request instead of
  acting on whatever now sits at an index.
- **`beforeNoteId: string | null`** mirrors `ScoreInsertionBoundary`
  (`before…Id`, `null` at the end).
- **The merge names both operands**, so a stale request cannot merge the
  wrong neighbour.

Rejection precedence is fixed so that tests are deterministic. The first
failing check names the reason: `invalid-document`, `missing-target`,
`invalid-position`, `invalid-id`, `unsafe-pitch`, `not-adjacent`,
`structural-boundary`, `liquescence`, `unsupported-contour`,
`authored-notation`, then the accidental reasons in the order listed.

## 3. Semantics

### Common rules

These hold for all three commands.

- **Identity.** Every existing note object is reused **by reference** and
  never rebuilt. Its ID, position, form and marks are unchanged. A neume ID
  survives unless the operation retires it (merge, right operand). No mark or
  form is moved onto another note (ADR 0029). An accidental's owner changes
  only by ADR 0021 canonicalization with unchanged pitches (section 5), never
  to obtain a valid result.
- **Construction.** Each resulting group is named by `classifyContour` over
  its ordered notes and built with its exact typed tuple as
  `{ id, kind, notes }`, with no other own key. It is accepted only if
  `isValidNeume` accepts it. Section 8 covers the helper.
- **Containers.** Only `neumes`, and possibly `accidentals` (canonical
  ownership, section 5), are new arrays. `syllables`, `divisions`,
  `clefChanges`, other neumes and the other document fields are kept by
  reference. No anchor needs rewriting: splits and merges happen between
  neumes that have no division or clef between them (see below).
- **Finalization.** The complete candidate passes the accidental
  preservation check in section 5 and is then valid under
  `validateDocument`. The commands never call the repairing
  `reconcileAccidentals` path alone.
- **Atomicity.** All checks run on the complete candidate. On any failure
  the result is the input document itself, with a reason. No partial state
  is observable.
- **No-ops.** None of the three has a meaningful no-op. Every degenerate
  request (empty part, merge with itself, unknown ID) is a rejection and
  returns the input object.

### 3.1 `insertNoteInNeume`

- **Target.** `neumeId` must exist. `beforeNoteId`, when not `null`, must be a
  note of that neume.
- **Positions.** Beginning (`beforeNoteId` is the first note), interior, and
  end (`null`) are all supported. **Append is the special case
  `beforeNoteId = null`**, not a separate command.
- **New note.** The caller supplies `{ id, staffPosition }` only. The command
  builds exactly `{ id, staffPosition }`, so the note has no form or mark. The
  ID must be a non-blank string, distinct from every `semanticIds` entry and
  division ID. The position must satisfy `Number.isSafeInteger` (the native
  import rule; `moveNoteVertically` applies the same guard), otherwise
  `unsafe-pitch`.
- **Identity.** The neume ID and every existing note object are kept.
- **Classification.** The new ordered sequence is classified. `null` (an
  unsupported signature, or six notes) rejects with `unsupported-contour`. A
  five-note source therefore always rejects.
- **Forms and marks.** Existing forms, mora and episemata stay on their notes.
  If the resulting kind, length or index does not allow them, the insertion
  rejects (`authored-notation`). It never removes a mark to fit.
- **Liquescence.** A liquescent source rejects (section 7).
- **Accidentals.** Section 5. The new note's effective pitch is derived from
  context: no sign is created or removed.
- **Anchors.** No syllable, division or clef anchor changes. Score order of
  neumes is unchanged.

### 3.2 `splitNeume`

- **Boundary.** The split falls immediately before `rightFirstNoteId`, which
  must be a note of `neumeId`. If it is the first note, the left part would be
  empty, so the split rejects (`invalid-position`). A Punctum therefore cannot
  be split.
- **Parts.** Left = notes before the boundary, right = the note and those
  after it. Both are non-empty by construction, and each is classified and
  validated **independently**. Either failing rejects the whole split.
- **Identity.** The left part keeps the original neume ID. The right part
  takes `rightNeumeId`, which is validated like any fresh ID. Every note
  object, and the order of all notes, is unchanged.
- **Placement in order.** The right neume is inserted immediately after the
  left in `neumes`. Divisions and clef changes anchored before the
  **following** neume stay before it, and so after the right part. Divisions
  and clefs anchored before the left neume stay before it. Nothing can be
  anchored between the parts, because the right ID is new.
- **Syllables.** A syllable anchored on the original ID stays on the left
  part. No syllable is created. The right part has no anchor, so it belongs to
  the left part's syllable (or remains untexted), the same as any other
  unanchored neume (`findSyllableForNeume`). Word scope is unchanged, so no
  accidental reset is introduced.
- **Forms and marks.** Each part must allow every form and mark on its own
  notes, otherwise `authored-notation`.
- **Liquescence.** A liquescent source rejects (section 7).
- **Accidentals.** Section 5. Split is accidental-neutral by construction. The
  check still runs.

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
  (`invalid-position`). The right neume must be at index left + 1 in `neumes`,
  which is score order for neumes (`not-adjacent`). The order of the arguments
  matters: the right operand never precedes the left.
- **Boundaries.** Reject (`structural-boundary`) if any syllable has
  `startsAtNeumeId` equal to the right ID, word or continuation alike: its
  text and boundary cannot be kept. Also reject if any division or clef change
  has `beforeNeumeId` equal to the right ID: a division or clef inside one
  neume cannot be represented. The right neume is otherwise already in the
  left's syllable or equally untexted, so lyric membership and word scope are
  unchanged.
- **Identity.** The merged group keeps the left ID. The right ID is retired.
  All note objects are kept, left notes then right notes, in their original
  order.
- **Classification.** The combined sequence is classified. Six or more notes,
  or an unsupported signature, rejects with `unsupported-contour`.
- **Forms and marks.** Every form and mark must be allowed in the merged group
  at its new index, otherwise `authored-notation`.
- **Liquescence.** A liquescent operand rejects (section 7).
- **Accidentals.** Section 5. Merge is where accidental meaning can change.
- **References.** Accidental `placement.noteId` and `ownerNoteId` are note
  IDs, so they survive. Nothing persistent can reference the retired right ID,
  because of the boundary rule above. Transient references to it (a neume
  selection, a range endpoint, a pending lyric-move candidate) are reconciled
  by the session afterwards (section 9).
- **Automatic merging.** None. Only an explicit call with both IDs merges. No
  other command, insertion or normalization merges neighbours (ADR 0022).

## 4. Accepted and rejected examples

The cases below were checked with a throwaway, uncommitted probe against
`classifyContour`, `isValidNeume`, `resolveEffectivePitches`,
`hasValidAccidentals` and `reconcileAccidentalsResult` at the baseline.
Positions are staff positions; `q` = quilisma, `v` = virga, `i` =
inclinatum, `·` = mora.

| #   | Operation                                                     | Result         | Outcome                                                                                             |
| --- | ------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------- |
| E1  | Append 1 to Torculus `0 3 2`                                  | `0 3 2 1`      | Accept: Pes subbipunctis                                                                            |
| E2  | Insert 0 before quilismatic Podatus `2q 4`                    | `0 2q 4`       | Accept: quilismatic three-note Scandicus (quilisma now at index 1, where it is allowed)             |
| E3  | Append 5 to quilismatic Podatus `2q 4`                        | `2q 4 5`       | Reject `authored-notation`: quilisma at index 0 of a Scandicus                                      |
| E4  | Append 4 to Punctum `2v`                                      | `2v 4`         | Reject `authored-notation`: no virga in a Podatus                                                   |
| E5  | Append 4 to Podatus `0 2·`                                    | `0 2· 4`       | Reject `authored-notation`: mora on the middle note only is not a Scandicus scope                   |
| E6  | Append 2 to Podatus `0 2`                                     | `0 2 2`        | Reject `unsupported-contour` (`+=`)                                                                 |
| E7  | Insert into any five-note neume                               | six notes      | Reject `unsupported-contour`                                                                        |
| E8  | Split quilismatic Scandicus `0 2q 4` before `2q`              | `0` \| `2q 4`  | Accept: Punctum + quilismatic Podatus                                                               |
| E9  | Split quilismatic Scandicus `0 2q 4` before `4`               | `0 2q` \| `4`  | Reject `authored-notation`: quilisma at index 1 of a Podatus                                        |
| E10 | Split Clivis `4· 3·` (mora on both) before `3·`               | `4·` \| `3·`   | Accept: two Puncta, mora `sole` each                                                                |
| E11 | Split Torculus `0 4· 3·` (final two) before `4·`              | `0` \| `4· 3·` | Accept: Punctum + Clivis with mora on both                                                          |
| E12 | Split Climacus `4 3 2` before `3`                             | `4` \| `3 2`   | Accept. The derived diamonds become a Punctum and a Clivis: derived engraving, not an authored form |
| E13 | Split any Punctum                                             | —              | Reject `invalid-position`                                                                           |
| E14 | Merge Podatus `0 2` + Clivis `3 1`                            | `0 2 3 1`      | Accept: Scandicus flexus                                                                            |
| E15 | Merge Podatus `0 2` + Podatus `1 3`                           | `0 2 1 3`      | Accept: Torculus resupinus                                                                          |
| E16 | Merge Clivis `4 3·` + Punctum `2`                             | `4 3· 2`       | Reject `authored-notation`: middle-note mora on a Climacus                                          |
| E17 | Merge Punctum `4` + Punctum `3i`                              | `4 3i`         | Reject `authored-notation`: inclinatum is a Punctum-only form                                       |
| E18 | Merge when the right neume starts a syllable                  | —              | Reject `structural-boundary`                                                                        |
| E19 | Merge across a division or clef change before the right neume | —              | Reject `structural-boundary`                                                                        |
| E20 | Merge left with a non-adjacent neume                          | —              | Reject `not-adjacent`                                                                               |
| E21 | Any operation on an epiphonus, cephalicus or augmentative pes | —              | Reject `liquescence`                                                                                |
| E22 | Insert 3 into Punctum `3`; merge Puncta `3` + `3`             | `3 3`          | Bistropha: accepted only if owner decision D1 allows explicit repeated-note results                 |
| E23 | Same, with Punctum `3·`                                       | `3· 3`         | Reject `authored-notation`: a Bistropha allows no mora                                              |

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
"start of its owner's neume". Merging can move both earlier.

### Why `hasValidAccidentals` and `reconcileAccidentals` are insufficient

The probe found that `reconcileAccidentalsResult` accepts, with no
rejection, regroupings that change music:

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
that reconciliation would legitimately normalize, and says nothing about
pitch.

### Preservation condition

A structural edit is accepted only if all of the following hold. `before`
is the input, `candidate` is the regrouped document with the original
accidental entities, and `final` is the candidate after ownership
canonicalization.

1. **Ownership canonicalization only.** Each sign's owner may change only to
   `canonicalBOwner` of its current owner in `candidate`. That is the
   ADR 0021 normalization "if another surviving note becomes the earlier
   matching B". If two signs would then share an owner, reject
   `accidental-ownership-conflict`. No sign is dropped (no note is removed),
   no sign is created, and IDs and kinds are unchanged.
2. **Authored placement unchanged.** Every sign's `placement` is identical
   (present or absent, same anchor note) in `before` and `final`, and
   `hasValidAccidentals(final)` holds **without any placement repair**.
   Otherwise reject `accidental-placement`.
3. **Sounding pitch unchanged.** For every note ID in `before`,
   `resolveEffectivePitches(final)` has the same `degree` and `alteration`.
   Otherwise reject `accidental-pitch`, naming the first changed note in
   score order. This is the same comparison paste makes.
4. **The new note (insert only)** takes whatever effective pitch `final`
   derives for it, possibly flat by an existing sign or by inheritance. No
   sign is created for it or removed because of it.

Implementation: reuse `reconcileAccidentalsResult(before, candidate)` for
step 1, since it already canonicalizes and detects conflicts. Then reject if
it removed any sign or changed any `placement`, which is exactly the repair
step 2 forbids. Then compare pitches as paste does, and finally assert
`hasValidAccidentals`. No new accidental logic is introduced, and ADR 0021 is
not changed.

### Categories

| Category                        | Example                                                                                                       | CN-2 treatment                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Canonical ownership change      | A4, A8 below                                                                                                  | Permitted when pitches and placement are preserved (D2, D3)       |
| Derived drawing position change | A default sign moves from before the left part to before the right part (A1), or before the merged group (A9) | Permitted: placement data is unchanged and only derived ink moves |
| Authored placement change       | A6, A7                                                                                                        | Rejected                                                          |
| Effective pitch change          | A3                                                                                                            | Rejected                                                          |
| Ownership conflict              | A5                                                                                                            | Rejected (existing `ownership-conflict` reason)                   |

### Examples (C clef on line 3: B = position 3, A = 2, G = 1, C = 4)

| #   | Operation                                                                                                             | Before → after alteration                   | Outcome                                                                                |
| --- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------- |
| A1  | Split Torculus `A B♭ A` (flat owned by B) before B                                                                    | unchanged                                   | Accept. The sign is now drawn before the Clivis `B♭ A`, not before `A`                 |
| A2  | Split Porrectus `B♭ A B` (flat owned by the first B) before the last B                                                | unchanged: the last B inherits the flat     | Accept. No entity changes                                                              |
| A10 | Split Torculus `B♭ C B` before C                                                                                      | unchanged: the last B inherits              | Accept                                                                                 |
| A9  | Merge `[C]` + `[B♭]` (flat owned by B) → Clivis                                                                       | unchanged                                   | Accept. The sign is drawn before the Clivis                                            |
| A4  | Merge `[B]` + `[B]`, both already flat (first inherits from an earlier sign, second has a redundant flat) → Bistropha | unchanged                                   | Accept if D1 and D3 allow. The redundant sign's owner moves to the first B (canonical) |
| A3  | Merge `[B]` (natural) + `[B]` with a flat sign → Bistropha                                                            | first B: natural → **flat**                 | Reject `accidental-pitch`                                                              |
| A5  | Merge `[B]` flat sign + `[B]` natural sign                                                                            | —                                           | Reject `accidental-ownership-conflict`                                                 |
| A6  | Merge `[G]` + `[B]` whose flat is placed above G                                                                      | —                                           | Reject `accidental-placement`                                                          |
| A7  | Insert a B into `[G C]` when a later `[B]` has its flat placed above G                                                | —                                           | Reject `accidental-placement`                                                          |
| A8  | Insert a B before A in `[A B♭]` (flat owned by B) → Porrectus `B A B♭`                                                | existing notes unchanged; the new B is flat | Accept if D2 allows. The owner moves to the new note (canonical first B)               |

Split is accidental-neutral by construction. The owner stays the first
matching B of its own part. A default sign's point of effect moves later
only across notes that cannot match it, because the owner was the first
match. No scope or explicit span changes, because the right part has no
anchor and nothing moves between the parts. The check still runs, so a
mistake in this reasoning would reject the edit rather than change music.

## 6. Structural-anchor and identity policy

| Reference                        | Insert              | Split                                                                  | Merge                                                             |
| -------------------------------- | ------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Neume ID                         | kept                | left keeps; right new                                                  | left keeps; right retired                                         |
| Existing note IDs and objects    | kept by reference   | kept by reference                                                      | kept by reference                                                 |
| New IDs                          | one note ID         | one neume ID                                                           | none                                                              |
| Syllable `startsAtNeumeId`       | unchanged           | stays on left; right part is a member of the same syllable             | must not reference right (else reject)                            |
| Division / clef `beforeNeumeId`  | unchanged           | unchanged; those before the next neume now follow the right part       | must not reference right (else reject)                            |
| Accidental owner                 | canonical only      | unchanged                                                              | canonical only                                                    |
| Accidental placement             | unchanged or reject | unchanged                                                              | unchanged or reject                                               |
| Score order of existing entities | unchanged           | unchanged; one neume inserted after the left part                      | unchanged; the right neume removed                                |
| Playback                         | one note added      | same notes, pitches and durations; right notes report the new neume ID | same notes, pitches and durations; right notes report the left ID |

Undo and redo restore exact snapshots, and with them every identity above,
including a retired right ID (ADR 0029 identity policy).

## 7. Authored-notation preservation policy

- **Form (virga, inclinatum, quilisma)** (note level). Stays on its note. The
  result must allow it at the note's new kind, index and length
  (`allowedNoteForms`), otherwise reject.
- **Mora** (note level). Stays on its note. The resulting marked set must be
  an allowed scope (`moraChoices`), otherwise reject.
- **Horizontal and vertical episema** (note level). Stays on its note. These
  are allowed on every note of every current kind except the second note of a
  liquescent pair, which CN-2 never produces.
- **Liquescence** (whole-neume level). **No exception: reject.** A liquescent
  Podatus or Clivis cannot take an insertion, be split or be merged. The
  current vocabulary has no three-note or one-note liquescent figure, so the
  authored appearance could not be kept. CN-2 never creates liquescence.
- **Derived diamonds, derived shapes** (derived level). Not authored. They
  follow the resulting figure (E12) and are never turned into authored forms.
- **Accidentals** (entity level). Section 5.

**Why liquescence differs from deletion.** Deleting a note of a liquescent
pair drops the appearance (ADR 0027 D5). That is an accepted exception, tied
to the loss of a constituent of the two-note figure. Insert, split and merge
remove no note, so the D5 justification does not carry over. Keeping
"reject" means no authored information is ever discarded by CN-2. Any
relaxation, for example dropping liquescence on split by analogy with D5,
is an owner decision (D4) and is not recommended.

## 8. Construction-helper reuse

CN-1b's private `neumeOfKind(id, kind, notes)` builds the exact typed tuple
for a kind without any type assertion. CN-2 needs "classify, then build":

- **Recommended:** add one exported function in `domain/neume.ts`, working
  name `neumeOfContour(id, notes): Neume | null`, equal to
  `classifyContour` followed by `neumeOfKind`, returning `{ id, kind, notes }`
  with no other own key and **no validity decision**. Commands call
  `isValidNeume` on its result. `neumeOfKind` stays private: exporting it
  would allow building a neume whose stated kind disagrees with its contour.
- **Deletion normalization** may be re-expressed through `neumeOfContour`
  (the repeated-note policy then reads `result.kind`). That is optional and
  is guarded by the retained CN-1b frozen-reference differential test. If
  it is done, the differential must still report 0 mismatches over the same
  inventory. If anything differs, leave deletion unchanged.
- **Not proposed:** a generic `rebuildNeume(kind, notes)` cast, a combined
  "classify and validate" API that returns rejection reasons (validation
  reasons belong to each command's precedence), or any decision about the
  CN-3 kind-less representation. The helper is a thin seam that CN-3 can
  re-implement.

Exhaustive typed tuple construction is preserved: `neumeOfKind` keeps its
exhaustive `switch` over `Neume['kind']`.

## 9. History and selection boundaries

**In CN-2 (pure, domain and commands):** the three commands, their result
type, the accidental-preservation finalizer, the construction helper, and
tests at the command and `DocumentHistory` level.

**Deferred to editor-session integration (TX, or a later authorized step):**

- dispatching the commands, either through the existing `edit` action or a
  new action (the `edit` action's result type would need widening to carry
  `StructuralEditRejection`);
- user-facing rejection text and announcements;
- selection remapping after a merge (for example moving a neume selection
  from the retired right ID to the left ID) and after a split. Without it,
  existing `reconcileSelection` clears a selection of the retired neume and
  keeps a note selection, because note IDs survive;
- focus requests, a pending lyric move whose candidate is the retired ID,
  accidental-placement targeting state, and pending-workflow guards;
- ID allocation calls at the interaction boundary;
- any toolbar, shortcut, gesture or accessible label.

**History without UI.** `applyDocumentEdit` already gives atomic undo and
redo for any finalized command. CN-2 verifies it directly: one accepted
operation adds exactly one past entry; a rejected one returns the same
history object; undo restores the exact prior document object and redo the
exact result object, with all IDs, including a retired one. Autosave and
`usePersistedSession` key off document identity, so rejected operations
cannot trigger writes. No browser test is needed, because no existing
browser contract changes.

## 10. Acceptance-test matrix

Vitest only, in the existing layout. The CN-1a and CN-1b suites, including
the frozen deletion reference, are retained unchanged, apart from the
comment correction in section 11.

Oracles must not reuse the code under test. A resulting group's expected
kind is the unique kind among all 14 that `isValidNeume` accepts for the
marked notes, as in CN-1b. The expected accept/reject decision is derived
from that oracle plus the written policy (section 7, D1), not from
`classifyContour`.

| Area                           | Insert                                                                                                                                                                                                                                                                               | Split                                                                                                                                  | Merge                                                                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cardinality                    | Every source of 1–5 notes (all 22 source variants of CN-1b: kind, length, liquescence) at every position 0…n. Result lengths 2–6; 6 always rejects.                                                                                                                                  | Every source of 2–5 notes at every boundary 1…n−1; part sizes (1,1) to (1,4)/(4,1); Punctum rejects.                                   | Every pair with combined length 2–6; 6 always rejects. Derived from the split inventory and from separately enumerated pairs.                               |
| Contours                       | Every inserted pitch over a window containing unisons, steps, leaps and off-staff positions (the CN-1b window). Every supported and unsupported resulting signature.                                                                                                                 | Every supported source signature at every boundary.                                                                                    | Every pair of supported signatures, with an asserted count of accepted and rejected combinations.                                                           |
| Forms, mora, episemata         | The CN-1b marked inventory (every allowed form, mora scope, episema and vertical-episema subset; reduced for 4–5 notes as stated there).                                                                                                                                             | Same.                                                                                                                                  | Same, on both operands.                                                                                                                                     |
| Liquescence                    | Each liquescent figure rejects at every position.                                                                                                                                                                                                                                    | Each rejects.                                                                                                                          | Each as left and as right rejects.                                                                                                                          |
| Identity                       | Neume ID kept; every existing note `toBe` the original; new note's exact own keys; result's own keys exactly `id`, `kind`, `notes`.                                                                                                                                                  | Left keeps ID; right has the given ID; all notes `toBe` originals, in order.                                                           | Left ID kept; right ID absent; notes `toBe` originals, in order.                                                                                            |
| IDs                            | Blank, non-string, duplicate of a note, neume, syllable, division, clef change or accidental ID → `invalid-id`.                                                                                                                                                                      | Same for `rightNeumeId`.                                                                                                               | Not applicable.                                                                                                                                             |
| Targets                        | Unknown neume; `beforeNoteId` in another neume → `missing-target`.                                                                                                                                                                                                                   | Unknown note; note in another neume; split before the first note.                                                                      | Unknown IDs; same ID twice; reversed operands; gap of one or more neumes.                                                                                   |
| Structural anchors             | Syllables, divisions and clefs keep identity (`toBe`) and anchors.                                                                                                                                                                                                                   | A syllable on the source stays on the left; divisions and clefs before the next neume follow the right part; arrays kept by reference. | Word and continuation syllable on right, division before right, clef change before right (with and without a division) → reject; syllable on left accepted. |
| Accidentals                    | A7, A8; a new B inheriting a flat from an earlier neume; a new B in another register; a document with no accidentals.                                                                                                                                                                | A1, A2, A10; a placement anchored in the left or right part; a sign owned in the right part.                                           | A3–A6, A9; placements anchored before the left neume; signs in two registers.                                                                               |
| Accidental generator           | Small documents enumerating {no sign, flat, natural} × {default, explicit} on the participating neumes and one earlier neume, × {natural, inherited flat} context. Expected outcome from an independent before/after comparison of `resolveEffectivePitches`, placements and owners. | Same.                                                                                                                                  | Same.                                                                                                                                                       |
| Inverse properties             | `deleteNote(insert(d, x), x.id)` deep-equals `d` for every accepted insertion, except an A8-type ownership move (D2), where deleting the new owner deletes the sign; that exception is asserted explicitly. Any other exception is reported, not suppressed.                         | `merge(split(d, n, k, r), n, r)` deep-equals `d`, with the same note objects. No exception is expected.                                | `split(merge(d, l, r), l, firstOf(r), r)` deep-equals `d`, except an A4-type ownership move (D3), asserted explicitly.                                      |
| Atomicity and identity         | Every rejection returns the input `toBe`; a frozen input is never mutated.                                                                                                                                                                                                           | Same.                                                                                                                                  | Same.                                                                                                                                                       |
| Document validity              | Every accepted result passes `validateDocument`, and `decodeDocument(encodeDocument(result))` deep-equals it at version 10.                                                                                                                                                          | Same.                                                                                                                                  | Same.                                                                                                                                                       |
| History                        | One entry per accept; same history on reject; undo/redo object identity; IDs restored.                                                                                                                                                                                               | Same.                                                                                                                                  | Same, including the retired ID after undo.                                                                                                                  |
| Selection (existing behaviour) | Note and neume selections survive.                                                                                                                                                                                                                                                   | A selection of the source neume survives (ID kept).                                                                                    | Neume selection of right cleared; note selection in right kept; range with a right endpoint cleared.                                                        |
| Bundled examples               | Every bundled example: every split boundary and every adjacent merge either rejects with the input or yields a document that passes `validateDocument`. The example files themselves are unchanged.                                                                                  | Same.                                                                                                                                  | Same.                                                                                                                                                       |

Every generated suite records and asserts its case count, as CN-1b does.

## 11. Proposed implementation sequence

One implementation PR, with a checkpoint commit per step (as CN-1b did):

0. **Carry-over correction.** Narrow the malformed-input comment in
   `src/editor/domain/deletion-normalization.test.ts` to the verified claim:
   over the sampled malformed inputs, the new implementation does not throw
   or construct an invalid replacement neume. Sparse arrays are excluded,
   and an invalid original may be returned unchanged. Comment only; no
   assertion changes.
1. **Helper.** `neumeOfContour` and its tests. Optionally re-express
   deletion through it, with the differential at 0 mismatches.
2. **Shared module.** `StructuralEditResult`, the rejection union, and the
   accidental-preservation finalizer, with tests for A1–A10 on hand-built
   candidates.
3. **`insertNoteInNeume`** and its matrix rows.
4. **`splitNeume`** and its matrix rows.
5. **`mergeNeumes`**, its matrix rows, and the inverse properties.
6. **History, persistence and selection tests**, and the bundled-example
   sweep.
7. **Documentation.** Commands and history (a "Structural neume commands"
   section), domain model (structural identity rules), testing guide
   (feature index), the parent CN plan's CN-2 status, and the roadmap.

## 12. Verification requirements and stop conditions

Verification for the implementation PR:

- Standard gate: `npm run format:check`, `npm run lint`, `npm test`,
  `npm run build`, `git diff --check`.
- No Playwright run is required: no call site, interaction, layout or
  persistence path changes. If step 1 re-expresses deletion, run the
  Playwright specs that exercise note deletion in both browsers, as CN-1b
  did.
- `node scripts/verification/geometry-baseline.mjs origin/master` only if
  `domain/neume.ts` validity or classification code is touched (expected:
  exit 0, no case valid on one side only).
- Original audit checksum unchanged:
  `fb9791b268e67ac993c2e5e947a119390b73574429d6c3dd5e08a7f4fa32d16f`.

Stop and report options if:

- an accepted operation would change any existing note's effective pitch,
  any sign's ID, kind or placement, or drop a sign;
- implementation seems to require changing `isValidNeume`,
  `classifyContour`, a rule table, `reconcileAccidentals*`,
  `resolveEffectivePitches` or any ADR 0021 behaviour;
- an inverse property fails in a way that implies an identity-policy
  conflict;
- an existing assertion (including the CN-1a/CN-1b suites and the frozen
  reference) would need to change;
- any native v10 output for an unchanged document would change, or a
  schema change seems necessary;
- production code would need `any`, a non-null assertion or an unchecked
  type assertion;
- a user-facing call site seems necessary to verify a contract.

## 13. Open decisions requiring owner approval

- **D1. Explicit insert or merge yielding a repeated-note figure (Punctum +
  unison → Bistropha, Bistropha → Tristropha, two equal Puncta merged); split
  of Bistropha/Tristropha into Puncta.** Recommendation: **Allow.** ADR 0022
  excludes _automatic_ repeat merging, and ADR 0029 keeps two equal-pitch
  Puncta distinct from a Bistropha with no implicit merging. An explicit
  command naming both neumes is neither. Deletion's "directional never becomes repeated" policy is unaffected.
  Alternative: reject, leaving these figures reachable only through entry
  tools.
- **D2. Insertion that makes the new note the canonical owner of an existing
  sign (A8).** Recommendation: **Allow**, consistent with ADR 0021
  canonicalization and with `moveNoteVertically` today. Consequence: deleting
  the inserted note later deletes the sign (owner loss), while undo restores
  it. Alternative: reject.
- **D3. Merge that moves a sign's owner to an earlier matching B of the left
  part with unchanged pitches (A4).** Recommendation: **Allow** (ADR 0021
  canonicalization; pitches preserved). Alternative: reject every ownership
  change.
- **D4. Liquescence under insert, split and merge.** Recommendation: **Reject
  in all cases**, with no exception (section 7). Alternative: drop on split by
  analogy with D5; not recommended.
- **D5. Explicit accidental placement that would become invalid.**
  Recommendation: **Reject**, as paste does, rather than ADR 0021's
  repair-to-default for ordinary edits. Stricter, not a relaxation.
- **D6. Fields of the inserted note.** Recommendation: **Position and ID
  only.** Marks and forms are authored afterwards with existing commands.
- **D7. Re-expressing deletion normalization through `neumeOfContour` in
  step 1.** Recommendation: **Optional; recommended** only with 0
  differential mismatches. Otherwise leave deletion unchanged.
- **D8. Delivery.** Recommendation: **One PR with checkpoint commits.**
  Alternative: three PRs (insert; split; merge), each re-running the gate.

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
- The comment correction in step 0 goes into the next authorized
  implementation PR, not a separate PR.

## Delivery

This plan is delivered as a documentation-only PR against `master`.
Verification is the documentation tier: `npm run format:check`,
`git diff --check`, relative-link checks, and the audit checksum. The PR is
not merged by the implementing agent, and CN-2 implementation does not start
without separate authorization.
