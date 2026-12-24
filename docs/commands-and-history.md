# Commands and history

## Scope

This document is authoritative for semantic edit contracts, rejection and
no-op behavior, structural sharing, and undo/redo history.

## Related documents

- [Architecture](architecture.md)
- [Domain model](domain-model.md)
- [Editor interactions](editor-interactions.md)
- [Testing](testing.md)
- [Semantic and derived state decision](adrs/0002-separate-semantic-and-derived-state.md)
- [Stable identity decision](adrs/0003-use-stable-semantic-identities.md)

## Pure semantic commands

Commands accept a `ChantDocument` and return a `ChantDocument`. They do not
mutate their input, calculate SVG geometry, manipulate React state, or touch
browser APIs. Accepted edits create new containers only along the changed path
and retain references to unrelated entities where practical.

Current command families cover:

- creating anchored syllables, editing text/boundaries, deleting and reassigning syllables;
- inserting Punctum, Podatus, Clivis, Scandicus, Torculus, Climacus, Porrectus, Bistropha, Tristropha, Pes subbipunctis, and Pes subtripunctis;
- moving one note vertically;
- moving every note of a neume vertically as one unit;
- deleting one note with normalization;
- deleting a complete neume;
- inserting a note into a neume, splitting a neume and explicitly merging two
  adjacent neumes ([structural neume commands](#structural-neume-commands-cn-2)).

Insertion resolvers calculate unrestricted complete-neume boundaries from musical selection or pointer intent. Their output is semantic intent, not layout.

## Validation, rejection, and no-ops

Commands validate the constraints relevant to their operation. Multi-note
insertion checks integer boundary range, ID
collisions or duplicate note IDs, and neume pitch/cardinality invariants.
Movement refuses results that would violate a neume invariant. Missing IDs,
unchanged lyric text, and duplicate syllable IDs are no-ops.

Rejected and no-op commands return the exact input document object. This
identity convention is important: callers can distinguish “accepted new
document” from “nothing changed” without a second result channel.

All eleven insertion variants, including Punctum, validate their musical inputs
without requiring syllables. No lyric group constrains insertion.

`createLyricSyllable` inserts at a free anchor in semantic order and normalizes
a new first syllable to word start. Text updates reject blank or delimiter-containing
text. `reassignLyricSyllable` rejects crossing/occupied anchors.
`updateLyricBoundary` refuses continuation on the first syllable.
`deleteLyricSyllable` preserves crossed word boundaries without changing music.
Deleting an anchored neume (including final-note deletion) removes its syllable
in the same history action. Surviving anchors never move.

## Identity and normalization

Commands preserve supplied semantic IDs. Moving notes or neumes changes
`StaffPosition` but not entity identity or semantic array position. Unrelated
objects remain shared.

Individual-note deletion delegates to the domain normalization contract:
Punctum disappears, two-note neumes become Punctum, and Scandicus becomes
Podatus. Torculus becomes Clivis or Podatus according to the surviving
contour. Deleting its middle note leaves a Bistropha when the outer notes are
equal (since CN-5B-4, ADR 0031 decision 5; before, that deletion was
rejected). Rejection returns the exact document and creates no history
entry: for example, a final mora on equal outer notes rejects, because a
Bistropha carries no mora. The owning neume ID and surviving note IDs
remain unchanged for accepted normalization, and so do their marks.
Climacus normalizes to Clivis after deletion of any note. Porrectus
normalizes to Podatus or Clivis according to survivor order, and to a
Bistropha when the outer pitches are equal, as for Torculus. Whole-neume
deletion removes the complete semantic unit.

See the [domain model](domain-model.md#deletion-and-normalization) for exact
normalization rules.

## Document history

`DocumentHistory` stores three semantic collections:

- `past`: accepted earlier documents;
- `present`: the current semantic document;
- `future`: documents made available by undo.

`applyDocumentEdit` invokes an edit once. If it receives the exact present
document back, it returns the exact history object and creates no false entry.
If it receives an accepted candidate, it moves the previous present into
`past`, adopts the candidate as `present`, and clears `future`.

One call represents one semantic action. Inserting, moving, deleting, or
normalizing a complete neume is therefore undone and redone atomically. Undo
moves the last past document to present; redo moves the first future document
to present. Navigation with no available target returns the original history.

`ChantEditor` commonly computes an insertion candidate once, checks its
identity, and then applies that accepted document once. This avoids repeating
an action that allocates stable IDs.

## What history excludes

History stores semantic documents, not a snapshot of the whole interface. It
excludes:

- note or whole-neume selection;
- lyric mode, target, draft, pending boundary, and history-resolution prompt;
- Note entry lyric anchor choice and music return bookmark;
- active tool;
- hover point;
- preview geometry;
- layout coordinates or system assignment;
- browser focus and pending focus;
- lyric draft state;
- the musical passage clipboard.

Those values are transient and are reconciled with the restored semantic
document. Keeping them out of history makes undo and redo musical actions
rather than complete UI rewinds.

## Continuous-entry transactions

The lyric workflow computes a semantic candidate through existing commands;
the session records it once. Text and word-boundary changes in one commit are
therefore one undo step. Click navigation and delimiters commit valid drafts
before moving; skips without text do not enter history. Occupied targets never
convert insertion intent into update intent. Stale dirty targets retain their
draft in recovery. Native input undo stays browser-owned; explicit semantic
history resolves a dirty draft through Save / Discard / Cancel. Save then Undo
undoes that newly saved syllable first, making it available to Redo.

Anchor correction calls `reassignLyricSyllable` once for the accepted destination
and records one semantic snapshot. Candidate browsing, rejected/current-anchor
clicks and cancellation add no history. Activation resolves a valid dirty draft
first as its own existing text transaction; Undo after moving restores the anchor
before undoing that earlier text edit. Reassignment preview and the saved Lyrics
context live only in the session reducer, outside `DocumentHistory`.

The Note entry handoff opens existing targeted Lyrics and resolves its draft
through the usual tool-switch transition. A lyric save is a separate history
step after the individual pitch edits. Choosing or canceling an anchor and
returning from an empty, occupied or already-saved entry add no history step.
Undo/Redo discards the return bookmark once navigation actually changes history.

## Lyric engraving edits

`updateLyricLanguage` changes only the required document language;
`updateLyricAlignment` sets a validated grapheme range or removes it to reset.
Both return the exact original document for unchanged/rejected requests and
preserve music, stable IDs, anchors and unrelated syllables. Text updates reset
manual alignment in the same transaction as the changed text.

The session's `engraving-edit` action records one semantic edit without changing
selection, browser focus requests, tools or lyric drafts. A language change can
therefore coexist with a dirty draft without saving or discarding it. Subsequent
history navigation still uses the existing Save/Discard/Cancel safeguard.
Manual controls are disabled while a text draft/recovery is active; save or
cancel it first. Pending history and anchor-move modes block engraving edits.

## Division commands and explicit score insertion (Stage 5A)

`insertDivision` accepts a validated division and `ScoreInsertionBoundary`;
the entity anchor must match the boundary. `updateDivisionKind` preserves ID
and position; `deleteDivision` removes only the requested entity. Unsupported
kinds, invalid IDs/anchors, collisions, stale boundaries and unchanged edits
return the exact input document. These commands share ordinary semantic
history: each accepted edit is one action and undo/redo restores the exact
music, lyric and division snapshot together.

All seven neume insertion entrypoints delegate to `insertNeume`, accepting
an explicit score boundary or a legacy number. Since CN-3d (the
[CN-3 plan](plans/cn-3-kind-less-representation.md)) `insertNeume` takes a
kind-less note group and stores it when `validateGroup` accepts it. The
typed wrappers keep their figure parameters and their intended kind through
`insertFigure`, which accepts a figure only when its notes form that kind
(`figureAs`) and stores the group, so a mistyped figure is still rejected.
No command performs native persistence validation. Numeric boundaries containing
divisions or clefs reject ambiguity. Explicit insertion reanchors the preceding subset
of divisions to the new neume, preserving every division's derived order.
Whole-neume and final-note deletion reanchor punctuation before the next
surviving neume or end, preserving the pre-delete score order on convergence.
Other note deletion/normalization and vertical movement preserve division data.
The existing anchored-syllable deletion policy is unchanged.

See the [domain model](domain-model.md#semantic-divisions-stage-5a) for the
boundary/order invariants and [Accepted ADR 0012](adrs/0012-divisions-at-semantic-boundaries.md)
for alternatives. No new selection model or graphical division handling is
implemented in Stage 5A.

## Initial clef transaction (Stage 6A)

`updateClef` validates both clefs and every neume/pitch before constructing a
candidate. It changes the clef and translates the initial governing passage in one history entry,
preserving relative diatonic melody using the mapping in
[Accepted ADR 0014](adrs/0014-preserve-melody-on-initial-clef-edit.md).
Unchanged/invalid clefs, malformed neumes and unsafe integer pitch results return
the exact original document. Lyrics and divisions retain their references;
notes and neumes retain their IDs and contours. Undo/redo restores exact snapshots.

The session's `change-clef` action preserves selection, tools, remembered neume
kind, focus requests and lyric drafts. It clears stale hover geometry and
announces the new type/line and melody preservation. Pending history resolution
and lyric reassignment block the action. Later history navigation still requires
resolution of a dirty lyric draft. Clef edits never implicitly save that draft.

## Explicit clef transactions (Stage 6B)

`insertClefChange`, `updateClefChange` and `deleteClefChange` construct validated
semantic candidates without choosing a pitch policy. `effectiveOffsets` compares
committed and candidate governing offsets by stable neume ID.
`preserveClefMelody` prevalidates safe integer positions and neume invariants,
then translates only affected surviving passages using the shared domain
`clefOffset`. Preserve noteheads commits the candidate with unchanged positions.
Redundant event identities do not constitute a pitch change.

For existing-clef edits/removals, the session owns one `clefTransaction`: original
snapshot, previous selection,
authored ID, insertion boundary or existing target, draft value, and optional
final candidate awaiting confirmation. Draft adjustments never enter history.
Apply compares the final edit with the original document and immediately uses
`clefInsertionPolicy`, the single shared session option for insertion and edits.
Policy changes during a draft never mutate music/history. Unsafe transformations
leave the draft pending with a nonmodal error; changing policy or draft clears
the error for retry. Cancel/no-op preserves the exact history and redo branch.
Deletion alone creates a final candidate awaiting conditional confirmation;
its policy is independent of the shared setting. Unsafe melody translation
keeps deletion confirmation open, permitting Preserve noteheads or cancellation.
Competing semantic actions and history navigation are blocked while a draft or
confirmation is pending; a stale original snapshot cancels rather than applying
to newer music.
There is no generic transaction framework. Undo/redo restores committed snapshots
without reopening pitch confirmation. See [interaction lifecycle](editor-interactions.md#mid-score-clef-placement-and-contextual-editing-stage-6b).

## Direct graphical clef insertion

`place-clef` uses `layoutChant` with the displayed measurement snapshot and the
shared pointer/keyboard clef resolver, then reuses candidate validation and the
existing atomic commit path. The session's `clefInsertionPolicy` defaults to
`melody` and persists across C/F placements, Select and staged edits outside
semantic history. Insertion
applies that selected policy synchronously, never exposing a pending draft or
confirmation. Unsafe arithmetic returns unchanged music/history and a nonmodal
session error; it never falls back to the alternate mode. Each successful
placement records one snapshot and returns to the armed tool. Pending
existing-clef drafts block competing placement but allow changing the shared
policy; deletion confirmation blocks both.

`clef-keyboard` stores only an explicit semantic boundary and staff line in the
transient session. Traversal derives mixed order anew; commit verifies its
current slot. The cursor advances after an inserted clef and never moves an
existing authored clef. Hover, keyboard cursor and the remembered neume tool
remain outside semantic history. Existing-clef edits still use draft/Apply/Cancel.

`step-clef-change` is a narrow entry point into the existing authored-clef
transaction. It validates Select mode, target/exclusivity and line bounds,
starts the draft when needed, and computes each step from its current value.
The first press stages its movement atomically without editing semantic history.
A transient `keepScoreFocus` hint distinguishes arrow entry from the contextual
Edit button; it adds no new transaction or semantic identity. Other targets,
stale drafts, placement and pending deletion cannot be stepped. Apply/Cancel
continue through the existing shared-policy and focus/history mechanisms.

## Persistence boundaries (Stage 7A)

Committed `history.present` changes, including undo/redo, synchronously pass to
the browser adapter outside the pure reducer. Drafts and history stacks are not
serialized. Recovery, confirmed New and validated/confirmed Import create a fresh
`createEditorSession` root rather than an undoable edit. Failed or canceled
imports do not dispatch semantic actions. See [persistence](persistence.md) for
the shared codec, recovery and conflict policy under Accepted ADR 0016.

`updateDocumentTitle` changes only the semantic title, structurally sharing the
rest of the score and returning the original document for unchanged text.
The editable document heading keeps its text draft outside history. Enter or
blur commits the final text through the existing semantic edit/history path as
one undoable, redoable and autosaved change. Escape and unchanged text leave
history and redo untouched. Document actions explicitly resolve an open title
before acting. There is no additional semantic history authority.

## Rhythmic modifier edits (Stage 8A)

`updateMoraScope` targets a stable neume ID with the contextual choices from
`moraChoices`. It changes both affected notes in one immutable snapshot and one
undoable action. Missing, invalid, unsupported and unchanged requests retain
exact document identity. `updateNoteModifiers` retains selected-note episema
editing and validates any single-note mora edit against the same profile.
Off removes optional fields; unrelated notes and the other modifier are shared.
Movement and deletion retain marks on the same surviving note IDs; they never
infer or retarget a pair. Pending workflows retain existing edit guards.

## Authored form edits (Stage 8B)

`updateNoteForm` changes only the selected stable note's optional form, retaining
pitches, kind, tuple order, IDs, lyrics and rhythmic signs. Default removes the
field. Unsupported and unchanged intents return the original document, preserving
history/redo and avoiding autosave. One contextual change or preselected shaped
insertion commits one snapshot through the existing reducer/persistence path.

Normalization checks every surviving explicit form. Deleting Scandicus's first
note may retain its middle Quilisma as Podatus's first note; deleting its final
note rejects because the surviving Quilisma would become an unsupported upper
Podatus note. Deleting the Quilisma itself is allowed. A surviving Quilisma may
not become a one-note unit. Movement keeps forms on their original IDs and
rejects invalid contours. Rejected form-constrained deletions announce why the required partners must
be preserved; authors can first change Form to default before deletion. Invalid
pitch moves are rejected by the neume contour rules, independently of Form;
removing a form does not permit crossing that contour. Any committed document
mutation clears stale form-deletion feedback. Whole-neume
deletion remains atomic. No preceding-neume condition is imposed.

## Vertical episema edits (Stage 8C)

`updateNoteModifiers` also accepts `kind: 'verticalEpisema'` with a boolean
value. On stores `true`; Off removes the property. Only the requested stable
note changes. Repeated values and invalid/stale intents return the exact input;
one accepted `engraving-edit` records one snapshot. All other modifiers and
forms remain independent, including through movement and surviving-note
normalization. Existing pending-workflow guards still govern the transaction.

## Accidental mutation and clef transactions (Stage 8D)

Accidental authoring, kind changes, deletion and placement are immutable commands.
None removes only the neume/register's authored sign; inherited alteration can
remain. Deleting an owner removes its sign before canonicalization. Deleting an
inheriting note does not. Surviving repeated B ownership is canonicalized;
conflating distinct signs rejects the edit. Invalidating only an earlier anchor
restores default placement while retaining sign ID, kind and owner. Finalized public
semantic commands apply this repair policy once;
strict import rejects invalid placement instead of repairing it.

Keep pitches compares every surviving note's diatonic degree and alteration,
and retains authored sign IDs, kinds and owners. Clef candidates are repaired
and validated after translation. Keep note positions commits normally if no
written sign is lost, including placement-only restoration. Otherwise a targeted
counted confirmation is required; Cancel leaves document, history and cache
unchanged. Confirmation creates one atomic undoable snapshot, including clef
and sign changes. Existing clef deletion choices share that transaction.

### Finalized commands and intermediate candidates

Finalized public document commands accept a valid document and return a valid
document, or the exact input on rejection/no-op. Commands that can change pitches,
ownership, scope or placement finalize through `reconcileAccidentals` (or its
narrow typed result). Invariant-neutral title, appearance and alignment changes
do not need accidental repair. Kind-specific insertions delegate to the finalized
`insertNeume`; nested deletion composes explicitly named `*Candidate` builders
and finalizes once, after the complete operation. Candidate builders are not
suitable for history adoption or direct persistence.

History applies a finalized edit once and records its returned snapshot; it does
not perform domain repair. This preserves direct command callers' validity
contract without repeating repair in history. Move/delete `*Result` variants
retain the document-returning APIs and expose only accidental reconciliation
reasons to the session; a no-op or contour rejection cannot be diagnosed from the
number of signs. New commands must either preserve these invariants by
construction or finalize their complete candidate before returning it.

Clef `*Candidate` builders intentionally precede interpretation. Keep pitches
translates and finalizes through `preserveClefMelodyResult`, which distinguishes
invalid candidates, unsafe note arithmetic and accidental-preservation failure.
Keep note positions preflights repair; transactions retain that finalized
candidate and loss count for confirmation. Renderers read the count rather than
running repair. Neither history nor confirmation repairs an already finalized
result again.

Placement repair first processes original owner loss and canonical ownership.
It then restores intrinsically invalid spans (missing anchor, invalid ordering,
reset, intervening matching B or unsafe height) in musical owner order,
revalidating after each restoration, before resolving remaining sign conflicts
in that order. A conflicting sign that must itself return to default therefore
does not needlessly invalidate another authored anchor. Collection order is not
the repair priority. Strict import validation never invokes this editing repair.

## Repeated-note commands (Stage 9A)

Bistropha/Tristropha insertion uses the validated `insertNeume` command and
shared graphical/toolbar resolver, preserving explicit mixed-event slots.
Movement and normalization follow the [domain contract](domain-model.md#repeated-note-neumes-stage-9a).
Unsupported mora scopes and nonempty per-note mora edits return the original
document. Both episema kinds remain independent stable-note edits. Accepted
placement, movement, deletion and normalization are one semantic history entry;
rejected unequal pitch moves and modifier edits create none.

## Pes subpunctis commands (Stage 9B-1)

The two entry variants map to the one `pes-subpunctis` semantic kind through
the validated `insertNeume` command and the shared graphical/toolbar resolvers.
Note IDs are allocated once at the interaction boundary
(`interaction/allocate-insertion-ids.ts`, five distinct IDs for the longest
variant); `insertEditorNeume` never generates IDs and returns the original
document when fewer IDs than notes are supplied.

Commands rebuild the bounded tuple with `pesSubpunctisNotes` instead of
widening or truncating it. Individual moves are accepted only when the
resulting contour remains valid; whole-neume moves transpose every note.
Constituent deletion follows the
[domain normalization contract](domain-model.md#pes-subpunctis-stage-9b-1);
rejected moves and deletions return the original document, create no history
or autosave entry, and announce the reason. The contextual
Final note scope edit marks only the last note of the actual tuple in one
history entry; a per-note mora edit is accepted only on that note. Final-two
and every other nonempty subset return the original document. Deletion and
movement keep a mark on its stable note and never transfer it. Mora
scope indexes are derived from the actual tuple length (`moraIndexes(scope,
length)`); all prior kinds keep `final` = [2] and `final-two` = [1, 2].

## Extended Scandicus and Climacus commands (Stage 9B-2)

The four entry variants (`scandicus-4/5`, `climacus-4/5`) insert through the
existing validated `insertScandicus`/`insertClimacus` commands. They use the
same five-ID interaction-boundary allocation as Pes subpunctis, so every
insertion path shares it: graphical placement, I, contextual Insert, and
Insert before/after a clef or division. `insertEditorNeume` rejects too few or
duplicate IDs.

`move-note`, `move-neume` (`transposeNeume`), `update-note-form` and
`update-note-modifiers` (including `updateMoraScope`) rebuild tuples through
the shared domain helper `mapGroupNotes` (CN-3a.2; formerly
`mapNeumeNotes`), checked with `validateGroup` since CN-3d (with `figureAs`
over the stored kind through CN-3c). This replaces kind switches whose
fallback branches assumed three notes. The helper never truncates or widens
the bounded tuples, so a four- or five-note group keeps every note through
every edit. A single-note move is accepted only when the strict contour
holds. A rejected move on a longer group returns the original document,
creates no history or autosave entry, and announces the strict-direction
rule. Deletion follows the
[domain contract](domain-model.md#extended-scandicus-and-climacus-stage-9b-2).
A surviving mark that the shorter group does not allow rejects with an
announcement. Three-note behavior and announcements are unchanged.

`updateMoraScope` and per-note mora edits consult
`moraChoices(kind, noteCount)`. For longer groups only None and Final note
(the last note of the actual tuple) are accepted, each in one history entry;
final-two, earlier-note scopes and per-note marks elsewhere return the
original document. Deletion and movement keep a mark on its stable note and
never transfer it. Pes subtripunctis deletion that leaves four strictly
descending notes now produces a four-note Climacus in one history entry (ADR
0023 amendment); the remaining rejection (equal adjacent survivors, or a mark
the result does not allow) is announced. Form edits consult `allowedNoteForms(kind, index,
noteCount)`.

## Contiguous selection boundaries

Directional range endpoints remain transient selection, excluded from history
and persistence. Selection reconciliation keeps the original range object only
when both endpoints survive. Toolbar insertion resolvers return null for a
range, and the session rejects range insertion and selection-based music edits.
Copy/paste (below) is the only range-aware command; [interaction rules](editor-interactions.md#active-syllable-and-selection)
own gestures and explicit single-target transitions.

## Musical passage copy and paste

`commands/musical-passage-clipboard.ts` is pure. `copyMusicalPassage` reads a
whole-neume or range selection and returns a detached `MusicalClipboard` (or a
rejection) holding kind-less group templates (since CN-3d) with blank IDs,
whose figure the template's positions carry, captured effective
degree/alteration per note, internal division kinds, and copied signs by local
note reference. `pasteMusicalPassage` receives the latest document, selection,
clipboard and a flat list of fresh IDs allocated once at the interaction
boundary (`allocatePasteIds`; the reducer never generates IDs). It validates the
exact ID count, non-empty uniqueness and collisions with every existing
semantic ID, resolves the [paste boundary](editor-interactions.md#musical-passage-clipboard)
with `scoreBoundaryAt`/`resolveScoreBoundary`, maps degrees through the
destination clef, splices all neumes and divisions into one derived score order
and rebuilds anchors with `reanchorScoreOrder`.

It does not loop single insertions and does not call `reconcileAccidentals`.
The exact candidate must pass division/clef, lyric-anchor, neume and
accidental validation, and `resolveEffectivePitches` must match the captured
degree and alteration of every pasted note and the prior degree and alteration
of every existing note (by stable ID). Otherwise it returns a typed rejection
that the session turns into a short message; the session keeps state identity.
With the activation switch on (CN-5B-4), a pasted group over the technical
limit is `technical-limit`, after `unsafe-pitch` and before `invalid-music`;
paste derives it from `validateGroup` and does not read the switch.
Success is one `applyDocumentEdit`. The clipboard is session state outside
`DocumentHistory`; `usePersistedSession` passes it to the new session on
document replacement and reload, so it never enters history, the native
encoding, autosave or exports.

## Liquescent appearance edits (Stage 10B)

`updateNeumeLiquescence(document, neumeId, value | undefined)` changes only a
Podatus/Clivis neume-level appearance ([ADR 0027](adrs/0027-neume-level-liquescence.md)).
Undefined restores the ordinary figure by removing the field. It reads the
stored group's derived figure, checks the value for that figure, and stores
the group with the property set or omitted (CN-3d). A group whose stored
appearance its figure cannot carry has no figure, so it is left unchanged for
every value; through CN-3c the stored kind let a new value replace such an
appearance. No repair path exists. It returns the
same document for unknown targets, unchanged values and invalid results, so
history and autosave skip them; IDs, pitches, marks, lyric anchors and
accidentals are untouched. The editor dispatches it as an `engraving-edit`
with a derived rejection (`liquescenceRejection`) that, only when the
document is unchanged, becomes the toolbar's single `role="alert"` reason
(`noteFormError`, keyed by `noteFormErrorSequence`) without a live-region
copy; a valid change is one history entry with an announcement.

Insertion of the entry variants `epiphonus`, `augmentative-pes` and
`cephalicus` creates the semantic kind plus its appearance in one atomic
insertion. Deleting a constituent of a liquescent pair (D5) is the ordinary
single-note deletion: one undoable edit whose survivor is an ordinary Punctum,
announced as "Note deleted from the epiphonus. The remaining note is now an
ordinary punctum. Undo restores the epiphonus." Second-note mark edits on a
liquescent pair are rejected atomically with an explanation.

## Structural neume commands (CN-2)

`insertNoteInNeume`, `splitNeume` and `mergeNeumes` (in `commands/`) change
which notes form a neume, within the current vocabulary. Each has a
`…Result` variant returning `StructuralEditResult` (`{ document, rejection }`
from `structural-neume-edit.ts`) and a plain wrapper returning the document.
A rejection returns the exact input document, so history and autosave skip
it. The [CN-2 plan](plans/cn-2-structural-neume-commands.md) owns the full
contract, its examples and the accepted decisions D1–D8.

- `insertNoteInNeume(document, neumeId, beforeNoteId, note)` adds exactly
  `{ id, staffPosition }` from `note` (D6) before `beforeNoteId`, or at the
  end when it is `null`, keeping the neume ID and every existing note
  object.
- `splitNeume(document, neumeId, rightFirstNoteId, rightNeumeId)` keeps the
  left part's ID and places the right part, with the fresh ID, directly after
  it. Nothing is anchored on it, so it belongs to the left part's syllable.
  This is a semantic group boundary, not an engraving partition.
- `mergeNeumes(document, leftNeumeId, rightNeumeId)` joins a neume with the
  next one, keeping the left ID and retiring the right. No other command
  merges neumes.

Each command regroups through `validateGroup` (CN-3a.4; formerly
`neumeOfContour` and `isValidNeume`) and requires every resulting group to
be valid. With the activation switch off, that means a valid named figure,
as before. With it on (CN-5B-4, not in production), an unnamed group within
the technical limit also qualifies, and a result over 255 notes is rejected
with `technical-limit`
([domain model](domain-model.md#open-groups-behind-the-activation-switch-cn-5b-4)).
Explicit repeated-note results are allowed (D1)
and existing forms, mora and episemata are never altered. Liquescent
participants reject (D4). Merge rejects when a syllable, division or clef
change is anchored on the right neume. Fresh IDs come from the caller, which
checks them against every semantic and division ID; the commands generate
none.

Accidentals are finalized strictly, without `reconcileAccidentals`
(approach B in the plan): no sign is created, removed or re-placed, and every
existing note keeps its effective degree and alteration. Insert and split
keep every owner (`fixed`, D2). Merge may move an owner only to its
`canonicalBOwner` (`canonical`, D3). Authored placements that would become
invalid reject (D5).

Rejections, in precedence order: `invalid-document`, `missing-target`,
`invalid-position`, `invalid-id`, `unsafe-pitch`, `not-adjacent`,
`structural-boundary`, `liquescence`, `technical-limit` (switch on only),
`unsupported-contour` (switch off only), `authored-notation`, `accidental-ownership-transfer`,
`accidental-ownership-conflict`, `accidental-placement`, `accidental-pitch`.

Undo and redo restore exact snapshots through `applyDocumentEdit`.
`mergeNeumes(splitNeume(d))` and `deleteNote(insertNoteInNeume(d))` restore
`d`. `splitNeume(mergeNeumes(d))` restores `d` except for one named asymmetry
(plan, section 6): X2, where a merge moved an owner. A second asymmetry, X1,
was retired at CN-5B-4. It was a Bistropha middle insertion whose deletion
the repeated-note policy rejected; ADR 0031 decision 5 removed that policy,
so the deletion now restores the Bistropha.
Note entry invokes the append result with a stable group ID and a fresh
note ID. The first pitch of a group uses ordinary `insertNeume` at an explicit
score boundary. Each accepted pitch is one document edit. Preview, cursor
movement, toggling New group and rejected pitches create no history entry.
Undo and redo restore semantic snapshots and clear the transient append
target.

Split and merge have editor controls (structural editing controls plan, PR
1; [interactions](editor-interactions.md#structural-editing-split-and-merge)).
The `structural-edit` session action carries the operands as shown and is
revalidated by `resolveStructuralEdit` against the latest document, selection
and mode, then the command itself decides; each success is one
`applyDocumentEdit` entry, and a refusal leaves the document, history and
redo branch unchanged. Availability (`structuralEditAvailability`) is the
same commands, dry-run and memoized on the document object and note, and
never authorizes an edit. Mid-group insertion (PR 2) runs through Note
entry: `start-insertion` arms it after the same revalidation, each accepted
candidate is one `insertNoteInNeumeResult` edit through `evaluateNoteEntry`,
and arming, boundary moves, previews and refusals add no history entry
([interactions](editor-interactions.md#structural-editing-mid-group-insertion)).
