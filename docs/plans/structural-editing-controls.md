# Structural editing controls: split, merge and mid-group insertion

**Status:** interaction design for review. Not implemented. This milestone was
authorized after CN-5B-7, under owner decision
[O7](cn-5b-open-ended-note-groups.md), as design and planning only. The
controls are not implemented until this design is approved. Nothing here
begins CN-5B-8, activates open groups in production or changes the
engraving, the persistence schema or the accidental semantics.

## 1. Goal and scope

The goal is to expose three existing pure commands through editor
interactions, before CN-5B-8 activation:

- `splitNeumeResult`
- `mergeNeumesResult`
- `insertNoteInNeumeResult` before an existing note

The commands, their rejections and their identity rules are not changed. The
interaction adds no musical validity rule of its own. Whether an operation is
allowed is always the command's answer, under whichever domain contract
(disabled or enabled) is in force.

Out of scope:

- range deletion;
- merging more than two groups in one action;
- user-defined cut styles or engraving partitions;
- new shortcuts beyond those in section 3.4, and those need the owner's
  approval;
- any change to how named neumes are edited today (section 6.2).

## 2. Audit of the current implementation

### 2.1 Commands

The [commands guide](../commands-and-history.md#structural-neume-commands-cn-2)
and the [CN-2 plan](cn-2-structural-neume-commands.md) own the contract. Each
command returns `{ document, rejection }`. A rejection returns the input
document itself, so history and autosave skip it. The caller supplies fresh
IDs, and each command checks them with `isFreshId`.

- **Split** `(document, neumeId, rightFirstNoteId, rightNeumeId)`:
  - the left part keeps the neume ID, and the right part takes the fresh ID;
  - nothing is anchored on the right part, so it stays with the original
    syllable;
  - every note object and every accidental owner is kept;
  - it rejects `invalid-position` at the first note.
- **Merge** `(document, leftNeumeId, rightNeumeId)`:
  - the operands must be adjacent (`not-adjacent`);
  - nothing may be anchored on the right operand: a syllable, a division or a
    clef change (`structural-boundary`);
  - an accidental may move only to its canonical owner;
  - the result may reject `technical-limit`.
- **Insert** `(document, neumeId, beforeNoteId | null, note)`:
  - `null` means at the end, which is exactly what Note entry uses to append;
  - the new note is `{ id, staffPosition }`, and every owner is kept.
- **Shared rejections:**
  - liquescence (`liquescence`);
  - authored notation that the new group cannot keep
    (`authored-notation`);
  - an accidental change (`accidental-*`);
  - the contour, which is `unsupported-contour` with open groups inactive.
- **Undo and redo:** `merge(split(d))` restores `d`, and so does deleting an
  inserted note.

Today the only caller is Note entry, for appends, through `evaluateNoteEntry`
(`src/editor/interaction/incremental-note-entry.ts`). Split and merge have no
caller outside tests and the enabled-browser fixture page.

### 2.2 Selection

Selection (`src/editor/state/selection.ts`;
[interactions guide](../editor-interactions.md#active-syllable-and-selection))
can be:

- one note;
- one whole neume, by Shift+click or Shift+Enter;
- a contiguous range with an anchor and an endpoint, extended with
  Shift+Left/Right;
- or a syllable, division, clef or accidental.

Membership resolves in `document.neumes` order. Reconciliation after any
document change works by stable ID: a surviving note keeps its selection.
Undo and redo never restore selection from history.

Range selection already disables single-note editing and insertion. Copy and
paste are its only commands.

### 2.3 Context toolbars

`NoteContextToolbar` is the **Selected note properties** panel. It is
portaled, with fixed positioning, and wraps on narrow viewports.

- It holds Form, Written accidental, Mora scope, both episemata and Close.
- It opens for a selected note in Select mode. Tab from the note enters it,
  and Escape or Close returns focus to the note.
- It stops propagation of every key, so notation shortcuts cannot reach the
  music behind it.
- Its rejection feedback is one `role="alert"` reason (`noteFormError`,
  re-announced by sequence).

There is no panel for a whole-neume or range selection. A range shows a
compact count and an Escape hint.

### 2.4 Keyboard

The [precedence table](../editor-interactions.md#keyboard-event-precedence)
and `editor-shortcuts.ts` own the keys. On a focused note, `NeumeControl`
handles:

- Enter/Space and Shift+Enter/Space, to select;
- Up/Down, to move the pitch;
- Shift+Left/Right, to extend a range;
- Delete/Backspace;
- Tab into the properties panel.

At document level the editor already uses:

- L and Shift+L (Lyrics);
- I and T (notation);
- Escape;
- Ctrl/Cmd+C, V, Z and Shift+Z, and Ctrl+Y.

Note entry owns its arrows, Enter variants and L while its score is focused.
No other unmodified letter is bound on a note.

### 2.5 Note entry and its preview

- **Session state.** `NoteEntry` holds:
  - `groupId`, the active append target, or `null` before the first pitch;
  - a score boundary for starting a group;
  - the pitch, `nextGroup` and `feedback`.
- **Admission.** `evaluateNoteEntry` admits through
  `insertNoteInNeumeResult(…, null, …)`. It maps each rejection code to one
  message, including the technical-limit message.
- **Preview.** The preview draws the candidate group through the layout's own
  `groupGeometryInput`, so preview geometry equals committed geometry.
- **Commit.** Each accepted pitch is one document edit and selects the new
  note. It requests `placement` focus on the score surface.
- **No history.** Previews, cursor moves, New group and rejected pitches
  create no history entry.
- **Exit.** Escape or Select returns to Select. Pressing Escape on the
  placement surface first re-enables note editing and focuses the selected
  note.

### 2.6 History and IDs

- `applyDocumentEdit` makes one entry per changed document and none when a
  rejection returns the input document.
- Fresh IDs are allocated at the interaction boundary, in `ChantEditor`'s
  event handling, never in reducers.
- The session's generic `edit` and `engraving-edit` actions already carry
  `{ document, rejection }` results and a visible rejection reason.

### 2.7 The activation switch

Outside the domain, `openGroupsActive` has exactly one consumer: the writer
selection in `persistence/native-document.ts`. The editor surface reads no
switch, and Note entry reaches it only through `validateGroup` (CN-5B-7). The
controls below keep that rule.

## 3. Recommended interactions

The design rests on one principle: every structural action is anchored to one
selected note and to the boundary just before it. Split creates that boundary
inside a group. Merge removes it when it is the boundary between two groups.
Insertion opens a caret at it. One selected note always gives one unambiguous
boundary. This is the same target that selection, focus and the properties
panel already use, so no new selection kind is needed.

### 3.1 Split: **Split before this note**

- **Where.** A new **Group** row in the Selected note properties panel. Its
  button reads "Split group before note N".
- **Effect.** The panel's existing target line names the result: "Note 3 of
  7-note group: split into 2 + 5 notes". The boundary is shown in the score
  only while the button has focus or hover: a dashed vertical caret in the gap
  before the selected note, drawn like the placement caret, pointer-inert and
  `aria-hidden`.
- **Commit.** It calls `splitNeumeResult(document, groupId, noteId, freshId)`.
- **Afterwards:**
  - the selected note keeps its selection; it is now the first note of the
    right part;
  - focus returns to it;
  - the announcement is "Group split: 2 and 5 notes." Named figures speak
    their names, for example "Split into Podatus and Punctum."
- **On the first note.** Splitting is meaningless there, so the button is not
  shown. The merge action takes its place (section 3.2).

Alternatives considered:

- **A split tool or mode that splits wherever you click.** Rejected. It adds a
  modal state, makes a misclick a structural edit, and has no keyboard
  equivalent that is better than the selected note.
- **Splitting after the selected note.** Rejected. "Before" matches the
  command's own `rightFirstNoteId`, Note entry's caret convention and merge's
  symmetry below. "After the last note" would be a no-op that needs its own
  explanation.

### 3.2 Merge: **Merge with previous group**

- **Where.** The same Group row, whenever the selected note's group has a
  previous group. The button reads "Merge with previous group". It is shown
  for any note of the group, and it replaces the split button on the group's
  first note. When the command would refuse, for example because a syllable,
  division or clef begins at this group, the button is shown disabled with the
  reason (section 5).
- **Commit.** It calls `mergeNeumesResult(document, previousId, groupId)`.
- **Afterwards:**
  - the selected note survives with its ID, so its selection and focus
    persist;
  - the left group's ID is kept;
  - the announcement is "Groups merged: 7 notes."
- **Inverse of split.** Split before note N, then Merge with previous group on
  the same still-selected note N, restores the document exactly. That is the
  commands' own `merge(split(d)) = d`, and it is one key or button away.

Alternatives considered:

- **Select exactly two adjacent groups, a range of two, then Merge.** This
  fits the range model: the members are adjacent by construction, and
  Shift+click and Shift+Left/Right already build the range. But it needs a
  whole-group range of exactly two members, and ranges of more than two would
  leave the action unavailable. It adds a first editing command to a selection
  kind that is deliberately copy-only today, and it offers no matching split.
  **Not recommended for the first slice.** It is listed as a possible later
  addition (section 8, D3).
- **Merge with next group.** This duplicates the previous-group action one
  group over, and it breaks the inverse pairing with split. Not recommended.
- **Implicit merging by Note entry.** Excluded by the owner's constraints:
  Note entry never merges or starts groups on its own.

### 3.3 Insert: **Insert before / Insert after**, as a Note entry caret

- **Where.** In the Group row, **Insert note before** and **Insert note
  after**.
- **Effect.** Either button arms Note entry with an insertion caret:
  - before: `{ groupId, beforeNoteId: selected }`;
  - after: `{ groupId, beforeNoteId: the next note, or null at the end }`.
- **Reuse.** This generalizes Note entry's append target rather than adding a
  second pitch-entry subsystem. Today's append is the caret at the group's end
  (`beforeNoteId: null`), and admission stays `insertNoteInNeumeResult`
  without change.

The lifecycle follows ordinary Note entry:

- **Start.** Arming puts focus on the score's Note entry surface. That is the
  existing `note-entry` focus request.
  - The pitch starts at the anchor note's pitch.
  - The panel closes.
  - The status reads "Inserting into the 7-note group before note 3. Up and
    Down choose the pitch, Enter places it, Escape ends."
- **Preview.**
  - Up and Down, or the pointer's height over the group's staff, choose the
    pitch.
  - The candidate group is drawn with the note at the caret, through the same
    `groupGeometryInput` path, so the preview equals the committed result.
  - The insertion caret is the existing dashed caret, placed between the two
    notes.
  - A rejected candidate shows no ghost, and the existing feedback line gives
    the reason.
- **Commit.** Enter or click inserts one note, as one history entry.
  - The new note is selected, as with appends.
  - The caret moves to just after the new note, so several notes can be
    inserted in order, like typing at a text caret.
  - In a 255-note group the commit is refused with the technical-limit
    message.
- **Cancel or end.** Escape or Select leaves Note entry with the last inserted
  note selected and focused. That is the existing exit, with no extra Escape
  press. When nothing was inserted, the anchor note stays selected.
- **With continuous entry.** While the caret is inside a group:
  - Shift+Enter and **New group** are unavailable, with a visible reason
    ("Move the caret to the end of the group to start a new one."), so
    insertion never splits or starts a group implicitly;
  - Left and Right move the caret one note through the group;
  - Right past the last note gives the ordinary append target (`null`), so
    from there everything behaves exactly as Note entry does today;
  - Left from the first position stays put, a silent no-op, because insertion
    never leaves the group.
- **Pointer.** Pointer position chooses only the pitch while inserting. It
  does not move the caret horizontally, because today clicking over a group
  appends to it, and that named-neume behavior must not change (section 6.2).
- **History.** Undo or redo during insertion follow Note entry's existing
  rule: Note entry stays available, the transient target clears, and the next
  pitch starts from a recovered slot.

Alternatives considered:

- **A dialog asking for a pitch name.** Rejected. It is a second pitch-entry
  subsystem with its own validation surface, and it cannot preview the
  engraved result.
- **One-shot insertion, ending after one note.** Simpler, but a filled-in run
  of notes would need one start per note. It remains available as a smaller
  first slice if the owner prefers (section 8, D4).
- **Pointer-placed caret by note midpoints.** This would change what clicking
  over an existing group does in Note entry today. Not without separate
  approval.

### 3.4 Keyboard access and shortcut audit

Every action is reachable without new shortcuts. Select the note, press Tab
into the panel, then Tab to the Group row. The panel's tab order becomes:

1. Form, Mora scope and both episemata;
2. the Group buttons;
3. Close.

Retrospective cutting of a long melisma, the CN-5B-8 BD-1 exercise of 32
notes split at printed cuts, would then need several Tabs per cut. So two
shortcuts on a focused, selected note are proposed for owner approval:

- **S:** Split group before this note.
- **J:** Join, meaning Merge with previous group.

The audit:

- Neither key is bound in the editor today, at note, document or Note entry
  level.
- Neither has a browser default on a non-editable target, unlike `/`, which is
  Firefox's Quick Find.
- Both follow the existing rules for letter shortcuts:
  - unmodified only;
  - never repeated while held;
  - never in editable targets or composition;
  - only when the focused note itself is selected, the command-scope rule
    for pitch arrows and deletion.
- Screen-reader browse modes intercept single letters exactly as they already
  do for L, I and T.

Insertion keeps the panel buttons only. No shortcut is proposed for it, and I
remains contextual Insert. If the owner prefers no new shortcuts, the panel
alone is complete (section 8, D2).

## 4. Contracts

### 4.1 Selection

- **Split:** the selected note keeps its selection.
- **Merge:** the selected note keeps its selection.
- **Insertion:** the inserted note becomes the selection.
- **Everything else** goes through ordinary reconciliation by stable ID.
- **The actions never act on a range,** a whole-neume selection or a
  non-note selection. The Group row exists only in the note panel. A focused
  but unselected note does nothing, following the command-scope table.

### 4.2 Focus

- Split and merge request `note` focus on the selected note, because the
  panel button is replaced by the result's controls. Reflow and reparenting
  use the existing restoration by ID. The reveal stays minimal, with no
  centring.
- Insertion moves focus to the Note entry surface on start and keeps it there
  through commits. Exit focuses the selected note.

### 4.3 Preview

- **Split:** the boundary caret appears only on focus or hover of its button.
  It is decorative.
- **Merge:** no preview. The announcement and the redrawn group are the
  feedback.
- **Insertion:** the full Note entry preview, which already matches the
  committed geometry.

### 4.4 Cancellation

- Split and merge are immediate actions. There is nothing to cancel, and Undo
  is the remedy.
- Insertion ends with the one Escape that already ends Note entry. No
  operation adds a modal state that Escape must leave first.

### 4.5 History

- Each successful split, merge or insertion is exactly one
  `applyDocumentEdit` entry, so one Undo removes it.
- A rejection returns the input document: no history entry, no autosave, and
  the redo branch intact.
- Preview, caret movement and arming add no history entry.

### 4.6 Identity

- Split's right part takes an ID allocated in `ChantEditor`'s event handler
  (`crypto.randomUUID`, as for insertion).
- An inserted note's ID is allocated the same way Note entry allocates its
  IDs.
- Note IDs, marks, accidental identity, placement and meaning, and lyric
  anchors are exactly what the commands produce. The UI never rewrites them.

## 5. Rejection and availability

**Single source.** A new pure module, `state/structural-edit-availability.ts`,
dry-runs the command for the current selection and maps the result to:

- shown or hidden;
- enabled, or disabled with a reason;
- the announcement.

The module calls the same commands, with placeholder fresh IDs that it checks
with `isFreshId`, so a button is never enabled for an edit the command would
refuse, or the other way round. It holds no musical rule.

The message table moves out of `evaluateNoteEntry` into this module, so Note
entry and the new controls share one phrasing per rejection code.

On a 255-note group a dry run is expected to cost about the same as one
command evaluation in Note entry. PR 1 measures it; this design does not claim
it, and it sets no new budget.

**Disabled buttons** use `aria-disabled`, not `disabled`, so they stay in the
tab order. Each carries its reason as its description and in the panel's help
line. Activating one anyway gives the same reason in the panel's existing
`role="alert"`. A shortcut on a refused action announces the reason and
changes nothing.

Reasons, by command rejection:

| Rejection                              | Message                                                                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `structural-boundary` (merge)          | "A syllable, division or clef begins at this group. Move its lyric first to merge." (The lyric-move control is linked.)  |
| No previous group                      | Merge button hidden.                                                                                                     |
| `technical-limit`                      | "The merged group would exceed the editor's technical limit of 255 notes." Insertion uses Note entry's existing wording. |
| `liquescence`                          | "A liquescent neume cannot be split, merged or extended."                                                                |
| `authored-notation`                    | "This note's form or marks would not be valid in the new group."                                                         |
| `accidental-*`                         | "This would change a written accidental or its meaning."                                                                 |
| `unsupported-contour` (switch off)     | "The notes on one side would not form a supported neume."                                                                |
| `invalid-position` (split, first note) | Not reachable, because merge replaces split there.                                                                       |

## 6. Staging under the domain contract

### 6.1 No new switch consumer

The controls read no switch. The domain decides, exactly as Note entry does
since CN-5B-7:

- **Switch off (production):** the controls split, merge and insert only where
  every resulting group is a named figure. For example, a Torculus splits into
  a Podatus and a Punctum, and two Puncta merge into a Podatus or Clivis.
  Elsewhere they give the `unsupported-contour` reason.
- **Switch on (enabled builds):** unnamed groups qualify within the technical
  limit.

### 6.2 Production exposure

This is the owner's decision (section 8, D1). Because the controls are
domain-driven, merging them before CN-5B-8, as O7 requires, makes them
**visible in production for named figures**. That is a new user-visible
capability, though no existing interaction changes.

The alternatives each need something else:

- hiding them in production needs an editor-surface switch consumer, which the
  owner has forbidden;
- holding the merge until CN-5B-8 conflicts with O7's "reviewed and merged
  before CN-5B-8".

The recommendation is to expose them, with existing named-neume editing
unchanged in every other respect:

- note moves, deletion, forms, the properties fields and clicking over a group
  in Note entry all stay as they are;
- the only change is the added Group row and, if approved, S and J.

## 7. Implementation decomposition

There are two PRs, each with its own owning-guide updates in
`editor-interactions.md`, `commands-and-history.md` and `testing.md`.
Commands-and-history's "Split and merge remain pure commands without editor
controls" is replaced.

**PR 1: split and merge.**

1. `structural-edit-availability.ts`: dry-run availability, reasons and the
   shared message table. Note entry's messages move here unchanged, pinned by
   their existing tests.
2. Session actions `split-group { noteId, rightGroupId }` and
   `merge-with-previous { noteId }`. Each calls its command through the
   existing edit path, sets selection and focus as in section 4, and announces
   or rejects.
3. The `NoteContextToolbar` Group row, the decorative boundary caret, and, if
   D2 is approved, S and J in `NeumeControl`, with the precedence table
   updated.

**PR 2: mid-group insertion.**

4. Generalize `EntryTarget`'s `append` into `insert { groupId, beforeNoteId }`,
   where `null` is today's append. Then:
   - the caret moves with Left and Right inside the group;
   - Shift and New group are unavailable inside;
   - the preview goes through `groupGeometryInput` with the candidate at the
     caret.
5. **Insert note before/after** in the Group row, arming Note entry with the
   caret, and the start, commit and exit focus and announcements.

## 8. Owner decisions requested

- **D1. Production exposure.** Expose the controls in production for named
  figures (recommended, section 6.2), or another course.
- **D2. Shortcuts.** Approve S and J on a focused, selected note (recommended),
  or panel only.
- **D3. Merge entry.** Merge with previous group only (recommended), or also a
  two-group range action.
- **D4. Insertion continuity.** The caret continues after each insertion
  (recommended), or one-shot insertion.

## 9. Acceptance criteria

### 9.1 Unit tests (plain TypeScript, both switch states)

- **Availability is exactly the command's verdict.** For every note of a
  fixture set, the availability answer equals the command result, enabled
  exactly when the command accepts. The fixtures cover:
  - named figures;
  - unnamed groups at 46, 128 and 255 notes;
  - a liquescent pair;
  - a placed flat spanning groups;
  - a syllable, division or clef at the boundary.
- **Session actions.** One history entry on success, and an identical document
  and history (redo intact) on rejection. Selection and focus requests follow
  section 4, and the announcements are exact.
- **Identity.** Note IDs and marks are kept, the right part is unanchored, the
  accidental identity, placement and meaning are kept, and split then merge
  equals the original.
- **Insertion caret.**
  - The preview geometry equals the committed geometry at the first, middle
    and last positions.
  - The caret moves and clamps as specified.
  - Shift and New group are unavailable inside a group.
  - At 255 notes the insertion is refused unchanged, with no candidate.
  - Undo and redo leave Note entry recoverable.
- **Shared messages.** Note entry's existing message tests pass unchanged.

### 9.2 Browser tests (Playwright, Chromium and Firefox)

Production-build specs, with named figures:

- split and merge from the panel by pointer and by keyboard;
- S and J, if approved;
- rejection reasons visible and announced;
- focus on the selected note after each action;
- one Undo per action;
- the Group row usable at 320 pixels.

Enabled-project specs, extending `long-groups.spec.ts` with the user
interaction, beside the existing O7 command-result tests:

- split and merge of 46-, 128- and 255-note groups at the first, middle and
  last positions;
- insertion before and after at those positions;
- the 255-note refusal;
- reach, selection, playback and save and reload of each result;
- screenshots at 1440, 390 and 320 pixels.

**Unchanged behavior:** the existing named-neume and Note entry specs pass
unmodified.

## 10. Integration with CN-5B-8

- **CN-5B-8's browser specs** ("split and merge of unnamed groups; … undo and
  redo of each") will use these controls on the activated build.
- **The transcription acceptance** row "Explicit boundaries, retrospective
  split, merge" (BD-1 entered uncut, then split at the printed cuts, and
  merged back) is performed with them, by the user, in the running
  application, as section 4 of the CN-5B plan requires.
- **The CN-5B-7 O7 command-result browser tests** remain as regression
  evidence.
- **Still in force:** the rhythmic-sign and visual acceptance obligations, and
  CN-5B-8's own gates.
