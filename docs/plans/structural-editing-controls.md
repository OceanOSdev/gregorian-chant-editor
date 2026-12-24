# Structural editing controls: split, merge and mid-group insertion

**Status:** approved in full at the final design review of PR #206 (head
`85491b9`). Owner decisions D1–D4 and the two-PR decomposition are
reaffirmed (section 8). **PR 1 (split and merge)** was accepted as complete
at the final review of PR #207 and merged. PR 2 (mid-group insertion) was accepted
as complete at the final review of PR #208 and merged (`18b2fd9`); the
owner accepted the milestone as complete. The evidence
for both is the
[verification record](../verification/structural-editing-controls/README.md).

This milestone was authorized after CN-5B-7, under owner decision
[O7](cn-5b-open-ended-note-groups.md). Nothing here:

- begins CN-5B-8;
- activates open groups;
- changes persistence or the accidental semantics;
- optimizes performance;
- enables withheld engraving rules.

## 1. Goal and scope

The goal is to expose three existing pure commands through editor
interactions, before CN-5B-8:

- `splitNeumeResult`;
- `mergeNeumesResult`;
- `insertNoteInNeumeResult` at a position inside a group.

The commands, their rejections and their identity rules are unchanged.
Whether an operation is allowed is always the command's answer, under
whichever domain contract is in force (section 6). The interaction adds no
musical validity rule of its own.

Out of scope:

- range editing of any kind (decision D3);
- merging more than two groups in one action;
- engraving partitions;
- any change to ordinary Note entry or to existing named-neume editing.

## 2. Audit of the current implementation

### 2.1 Commands

The [commands guide](../commands-and-history.md#structural-neume-commands-cn-2)
and the [CN-2 plan](cn-2-structural-neume-commands.md) own the contract. Each
command returns `{ document, rejection }`. A rejection returns the input
document itself, so history and autosave skip it. The caller supplies fresh
IDs, and each command checks them with `isFreshId`.

**Split:** `(document, neumeId, rightFirstNoteId, rightNeumeId)`.

- The left part keeps the neume ID, and the right part takes the fresh ID.
- Nothing is anchored on the right part, so it belongs to the original
  syllable.
- Every note object and every accidental owner is kept.
- At the first note it rejects with `invalid-position`.

**Merge:** `(document, leftNeumeId, rightNeumeId)`.

- The two groups must be adjacent (`not-adjacent`).
- Nothing may be anchored on the right group: no syllable, division or clef
  change (`structural-boundary`). The code does not say which kind of anchor.
- An accidental may move only to its canonical owner.
- The result may reject with `technical-limit`.

**Insert:** `(document, neumeId, beforeNoteId | null, note)`.

- A `null` boundary means the end of the group, which is how Note entry
  appends today.
- Its rejections come in a fixed order. `invalid-document`, `missing-target`
  and `invalid-id` are decided before the pitch is used. `unsafe-pitch` is
  next. Then come `liquescence` and, from regrouping, `technical-limit` (the
  length alone), `unsupported-contour`, `authored-notation` and the
  `accidental-*` codes.

**Undo and redo.** `merge(split(d))` restores `d`, and so does deleting an
inserted note.

**Callers.** Note entry is the only caller: it appends through
`evaluateNoteEntry` (`src/editor/interaction/incremental-note-entry.ts`).
Split and merge are used only in tests and in the enabled-browser fixture
page.

### 2.2 Selection

Selection (`src/editor/state/selection.ts`;
[interactions guide](../editor-interactions.md#active-syllable-and-selection))
can be:

- one note;
- one whole neume, by Shift+click or Shift+Enter;
- a contiguous range;
- a syllable, division, clef or accidental.

After a document change, reconciliation keeps the selection of any note
whose ID survives. Undo and redo never restore selection from history. A
range allows only copy and paste.

### 2.3 Context toolbars

`NoteContextToolbar` is portaled, with fixed positioning, and wraps on narrow
viewports. It stops the propagation of every key. Rejection feedback is a
single `role="alert"` reason (`noteFormError`, announced again by sequence).
It has two variants:

- **Selected note properties,** for a selected note in Select mode. Its tab
  order is:
  1. Form;
  2. Written accidental (B notes only);
  3. Mora scope;
  4. Horizontal episema;
  5. Vertical episema;
  6. Appearance (only for named figures with diminutive liquescence);
  7. Close.

  Tab from the note enters the panel, and Escape or Close returns focus to the
  note.

- **Selected neume properties,** for a whole-neume selection of a figure with
  an Appearance control. It holds Appearance and Close.

A range has no panel; it shows only a count and an Escape hint.

### 2.4 Keyboard

The [precedence table](../editor-interactions.md#keyboard-event-precedence)
and `editor-shortcuts.ts` own the keyboard map. On a focused note,
`NeumeControl` handles:

- Enter or Space, with or without Shift (selection);
- Up and Down (pitch);
- Shift+Left and Shift+Right (range);
- Delete and Backspace;
- Tab.

At document level the bound keys are:

- L and Shift+L;
- I and T;
- Escape;
- Ctrl or Cmd with C, V, Z or Shift+Z, and Ctrl+Y.

Note entry owns its arrows, its Enter variants and L while its score is
focused. Pitch arrows and deletion act only when the focused note, or its
whole neume, is selected. Otherwise they do nothing.

### 2.5 Note entry

The state, `NoteEntry`, has these fields:

- `authority`: an object replaced on a mode change, a failed first
  placement or an unrelated edit;
- `groupId`: the append target, or `null` before the first pitch;
- a start boundary;
- the pitch;
- `nextGroup`;
- `feedback`.

**Queued input.** Every placement carries the entry it was shown from.
`resolveEntryActivation` resolves the target again on the reducer's latest
document and accepts it only if it is the same target. Queued keyboard
accepts keep their chosen pitch.

**Admission.** `evaluateNoteEntry` maps each rejection to a fixed message,
including the technical-limit message. These messages stay exactly as they
are.

**Preview.** The preview is drawn through the layout's own
`groupGeometryInput`.

**Commit.** Each accepted pitch is one document edit. It selects the new
note and requests `placement` focus.

**History.** Undo and redo keep Note entry available at a recovered slot, in
the ready state. The next fresh pitch starts a group.

**Lyrics handoff.** L opens Lyrics for the active group, and
`return-to-note-entry` comes back.

### 2.6 History, IDs and the activation switch

`applyDocumentEdit` makes one entry per changed document. Fresh IDs are
allocated in `ChantEditor`'s event handling. The only consumer of
`openGroupsActive` outside the domain is the persistence writer. The editor
surface reads no switch.

## 3. Interactions

Every structural action is anchored to one selected note and the boundary
just before it. No new selection kind is needed.

### 3.1 Split and merge in the Group row

A **Group** row is added to Selected note properties, after Appearance and
before Close. It is not added to Selected neume properties. Its controls are:

| Control                        | Present when                                   | Command                                     |
| ------------------------------ | ---------------------------------------------- | ------------------------------------------- |
| **Split group before note N**  | The selected note is not its group's first     | `splitNeumeResult(doc, group, note, fresh)` |
| **Merge with previous group**  | The selected note's group has a previous group | `mergeNeumesResult(doc, previous, group)`   |
| **Insert note before / after** | Always (section 3.3)                           | Arms Note entry insertion                   |

The rules for the two edits:

- **Both on one note.** An interior note of any group after the first offers
  both Split and Merge. The first note of such a group offers only Merge.
  Interior notes of the first group offer only Split.
- **Availability.** A control that is present is enabled exactly when the
  dry-run command accepts (section 5).
- **Focus preview.** While Split has focus or hover, a decorative caret marks
  the gap before the selected note. It is dashed, pointer-inert and
  `aria-hidden`.
- **Afterwards.** The selected note survives with its ID, so its selection
  persists and focus returns to it. One action is one history entry.
- **Announcements.** "Group split: 2 and 5 notes." "Groups merged: 7 notes."
  Named figures are announced by their names.

**S and J shortcuts (D2).** On a focused note that is itself selected, in
Select mode, S splits and J joins (merges). Each has the same availability
and selected-note scope as its control.

- A focused note that is not selected does nothing, following the
  command-scope rule for the pitch arrows.
- The keys must be unmodified and not autorepeated, outside editable targets
  and composition. They are ignored inside the panel, which stops
  propagation.
- A refused or absent operation gives its own reason (section 5.3) and
  changes nothing. **S never falls back to merge, and J never falls back to
  split.**
- The precedence table gains a row at layer 4 (`NeumeControl`).

**Split and merge are inverses.** Split before note N, then Merge with
previous group on the still-selected note N, restores the document exactly.

**Alternatives considered.**

- A split tool or mode, which would add modal state and make a misclick a
  structural edit.
- Splitting after the note, which conflicts with the command's own
  `rightFirstNoteId`.
- A merge of a two-group range (D3: not in this milestone).
- Merge with next group, which breaks the inverse pairing.
- Implicit merging, which is excluded.

### 3.2 Insertion boundary

Insertion reuses Note entry (D4). Its target is the group, named by stable
identity:

```ts
{
  kind: 'insert';
  groupId: string;
  beforeNoteId: string | null;
}
```

`null` is the group's end. Ordinary Note entry's `append` target is
unchanged. Insertion is a separate state of the same tool, not a
reinterpretation of append, so ordinary Note entry behaves exactly as it does
today.

**Continuity.** After a successful insertion the boundary keeps the same
`beforeNoteId`, the right-hand anchor. The next insertion therefore lands
between the new note and that anchor, so a run of notes is entered in order.
At the end (`null`) every insertion goes after the previous one.

- "Insert note before N" starts at `beforeNoteId: N`.
- "Insert note after N" starts at the following note's ID, or at `null` when N
  is the last note.

### 3.3 Insertion lifecycle and input paths

**Start.** **Insert note before** and **Insert note after** arm Note entry
insertion. Focus moves to the Note entry surface through the existing
`note-entry` request, and the panel closes. The pitch starts at the anchor
note's pitch. The status reads: "Inserting into the 7-note group before note 3. Up and Down choose the pitch, Enter places it, Escape ends."

**Preview.** Up and Down, or the pointer's height, choose the pitch. The
actual candidate is evaluated by the existing preview and admission path,
through `insertNoteInNeumeResult` at the boundary and through
`groupGeometryInput`. An admissible candidate is drawn as it will be
committed. A rejected one shows no ghost and gives its reason (section 5.3).
The caret is the existing dashed caret, between two notes.

**Commit.** Enter or a click inserts one note, as one history entry. The new
note is selected, and the boundary keeps its anchor.

**Input paths while inserting.**

| Input                                                                                              | Behavior while inserting                                                                                                                                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Enter, click                                                                                       | Insert at the boundary, if the candidate is admitted.                                                                                                                                                                                                                                                 |
| Up, Down, pointer height                                                                           | Choose the pitch. The pointer never moves the boundary.                                                                                                                                                                                                                                               |
| Left, Right                                                                                        | Move the boundary one note within the group, from before the first note to the end (`null`), clamped silently at both ends. Insertion never leaves the group.                                                                                                                                         |
| Shift+Enter, Shift+click, **New group**                                                            | Refused, with no edit and the boundary unchanged. New group is `aria-disabled`, with the reason "Inserting into a group. Press Escape to end insertion before starting a new group." The same reason is given for Shift+Enter and Shift+click. **No path creates or splits a group while inserting.** |
| Pointer outside the group's system                                                                 | No candidate, and a click does nothing.                                                                                                                                                                                                                                                               |
| Escape, Select, arming any palette tool, entering Lyrics from the action bar, document replacement | End insertion. One Escape exits to Select with the last inserted note selected and focused, or the anchor note if nothing was inserted. Arming Note entry from the palette afterwards starts ordinary Note entry, never insertion.                                                                    |
| L, Shift+L (lyrics handoff)                                                                        | As in ordinary Note entry, for the group being inserted into. `return-to-note-entry` restores the insertion boundary under the recovery rule below.                                                                                                                                                   |
| Undo, Redo                                                                                         | Recovery rule below.                                                                                                                                                                                                                                                                                  |
| An unrelated edit (from a toolbar or another control)                                              | Replaces the authority. It ends insertion through the recovery rule.                                                                                                                                                                                                                                  |

**Recovery rule.** After undo, redo, the lyrics return or any document
change, the boundary is kept only when all of these hold in the new
document:

- `groupId` exists;
- it is a valid group;
- `beforeNoteId` is `null`, or is a note of that group.

The pitch and the boundary are then unambiguous. Insertion continues, and
Note entry's authority is renewed.

Otherwise insertion ends in Select mode, with "Insertion ended: the
insertion point no longer exists." It ends with the anchor note selected if
it survives, or with no selection. It never turns into a start-group state,
so the next Enter cannot start a group.

**Stale targets and queued input.** Each Enter or click carries the boundary
and pitch it was shown with, as Note entry's `shown` entry already does. The
reducer resolves the boundary again on its latest document. It commits only
when the same `groupId` and `beforeNoteId` are still valid and the pitch is
the one shown, and queued keyboard accepts keep their pitch. A stale
placement makes no edit. When the boundary is gone, it gives the recovery
rule's message and ends insertion. When the boundary is valid but differs,
it is silent, as for Note entry today. The command is always run again at
commit, so a shown candidate is never an authorization in itself.

**Alternatives considered.**

- A pitch dialog, which would be a second entry subsystem.
- One-shot insertion (D4 approved continuity instead).
- A pointer-placed boundary, which would change what clicking over a group
  does today.

## 4. Contracts

**Selection.**

- Split and merge keep the selected note.
- Insertion selects each inserted note.
- Nothing acts on a range, a whole neume or a non-note selection.

**Focus.**

- Split and merge request focus on the selected note, restored by ID across
  reflow. The reveal is minimal.
- Insertion keeps focus on the Note entry surface, and its exit focuses the
  selected note.

**Preview.**

- Split shows its decorative boundary caret.
- Merge has none.
- Insertion has the full Note entry preview.

**Cancellation.** Split and merge are immediate, and Undo is the remedy. One
Escape ends insertion, and no new modal state is added.

**History.**

- Each success is exactly one `applyDocumentEdit` entry.
- A rejection or a stale placement leaves the document and history unchanged,
  with the redo branch intact.
- Previews, boundary movement, arming and availability add nothing.

**Identity.**

- The right part's group ID and each inserted note ID are allocated in
  `ChantEditor`'s event handler.
- Note IDs, marks, accidental identity, placement and meaning, and lyric
  anchors are exactly what the commands produce.

## 5. Availability and rejection

### 5.1 Split and merge: dry runs

Their operands are fully known, so availability is the actual command, run
on the current document with a placeholder fresh ID that passes
`isFreshId`. The result is computed by a pure
`structuralEditAvailability(document, noteId)` in the state layer. It is
memoized on the document object, which is immutable, and the selected note
ID. Pointer movement, focus changes and unrelated renders do not repeat it.

**Availability is not authorization.** The session actions carry the note ID
and the group IDs that were shown:

- `split-group { noteId, groupId, rightGroupId }`;
- `merge-with-previous { noteId, groupId, previousGroupId }`.

The reducer runs the command again on its latest document. If the note is no
longer in `groupId`, or the previous group is no longer `previousGroupId`,
the action is refused as stale, with the general message, and nothing
changes.

**Cost.** PR 1 measures the cost of a dry run at 46, 128 and 255 notes and
records it. No budget is introduced, and this is not an optimization task.

### 5.2 Insertion: pitch-independent availability only

**Insert note before / after** is never disabled merely because a candidate
pitch, including the starting one, is rejected. Actual candidates are judged
by the preview and admission path (section 3.3).

The buttons are disabled only for the rejections the command reaches without
using the pitch:

- `missing-target` and `invalid-document`, decided before the pitch;
- `liquescence`, decided before regrouping;
- `technical-limit`, decided by the group's length.

A pure helper, `insertionUnavailability(document, groupId)`, finds these. It
dry-runs the command at the anchor's own pitch, which is always safe, and
reports only those codes. Every other rejection leaves the buttons enabled.
A unit test pins this classification: for each reported code, the
rejection is the same at every sampled pitch, and the helper never reports a
pitch-dependent code.

### 5.3 Messages

The messages reuse the commands' rejection vocabulary. The wording follows
the operation, and nothing names the selected note as the owner of a mark
unless the command says so (it never does). **Ordinary Note entry's messages
are unchanged.** Insertion has its own wording, because its remedies differ:
it offers no "New group".

| Rejection                                                        | Split                                                                  | Merge                                                                                                                                                                                                                                                                   | Insertion (a candidate or the button)                                                                                                       |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `structural-boundary`                                            | —                                                                      | Read from the document only to explain the command's refusal: "A syllable begins at this group." / "A division separates this group from the previous one." / "A clef change separates this group from the previous one." Several may be named. No remedy is suggested. | —                                                                                                                                           |
| `technical-limit`                                                | —                                                                      | "The merged group would exceed the editor's technical limit of 255 notes."                                                                                                                                                                                              | "This group has reached the editor's technical limit of 255 notes." (button)                                                                |
| `liquescence`                                                    | "A liquescent neume cannot be split."                                  | "A liquescent neume cannot be merged."                                                                                                                                                                                                                                  | "A note cannot be inserted into a liquescent neume." (button)                                                                               |
| `unsupported-contour` (switch off)                               | "Splitting here would leave notes that do not form a supported neume." | "Together, these groups would not form a supported neume."                                                                                                                                                                                                              | "That pitch here would not form a supported neume. Try another pitch or position."                                                          |
| `authored-notation`                                              | "A form or mark in this group would not be valid after the split."     | "A form or mark in these groups would not be valid in the merged group."                                                                                                                                                                                                | "The existing notation does not allow a note here. Try another pitch or position."                                                          |
| `accidental-*`                                                   | "Splitting here would change a written accidental or its meaning."     | "Merging would change a written accidental or its meaning."                                                                                                                                                                                                             | "That pitch would change a written accidental or its meaning. Try another pitch."                                                           |
| `unsafe-pitch`                                                   | —                                                                      | —                                                                                                                                                                                                                                                                       | "That pitch is beyond the supported staff range."                                                                                           |
| Stale action, `missing-target`, `invalid-*`, anything unexpected | "This group cannot be split here."                                     | "These groups cannot be merged."                                                                                                                                                                                                                                        | "Insertion ended: the insertion point no longer exists." when the boundary is gone. Otherwise "This note could not be inserted. Try again." |

**Shortcut feedback.**

- S on a first note: "This is the first note of its group, so there is
  nothing to split before it."
- J with no previous group: "This group has no previous group to merge with."
- S or J on an operation that is present but refused: that operation's
  reason from the table.

**Accessible feedback.**

- A disabled control is `aria-disabled`, not `disabled`. It stays in the tab
  order with its reason as its description.
- If the control is activated anyway, its reason appears in the panel's
  `role="alert"`.
- A shortcut refusal goes to the panel's alert when the panel is open, and
  to the polite announcement region otherwise. It is never announced in
  both, which is the existing single-announcement rule for engraving edits.
- An insertion candidate's reason appears in Note entry's existing feedback
  line.

## 6. Staging under the domain contract

The controls read no switch (D1). With the switch off, as in production,
they act wherever every resulting group is a named figure. For example, a
Torculus splits into a Podatus and a Punctum, and two Puncta merge into a
Podatus. Elsewhere they give the `unsupported-contour` reason. With the
switch on, unnamed groups qualify within the technical limit.

Production exposure for named figures is approved (D1). Every other
existing interaction is unchanged:

- note moves, deletion and forms;
- the existing panel fields;
- ordinary Note entry, including clicks over a group.

## 7. Implementation decomposition (approved)

There are two PRs. Each updates its owning guides (`editor-interactions.md`,
including the precedence table and the panel tab order;
`commands-and-history.md`, replacing "Split and merge remain pure commands
without editor controls"; `testing.md`).

**PR 1: split and merge.**

1. `structural-edit-availability.ts`: memoized dry runs and the split and
   merge messages.
2. The session actions `split-group` and `merge-with-previous`, with stale
   checks, selection, focus and announcements.
3. The Group row, the decorative caret, and S and J in `NeumeControl`, with
   the precedence table updated.
4. The dry-run cost measurement.

**PR 2: insertion.**

1. The `insert` entry target and its boundary movement.
2. The input-path rules of section 3.3.
3. The recovery rule.
4. The stale-placement checks.
5. The insertion messages.
6. `insertionUnavailability`.
7. **Insert note before** and **Insert note after** in the Group row.

## 8. Owner decisions (review of PR #206)

- **D1. Approved:** production exposure under the named-figure domain
  contract. No additional switch consumer.
- **D2. Approved:** S (split) and J (join) on a focused, selected note,
  subject to the keyboard precedence and event-scope safeguards.
- **D3. Approved:** Merge with previous group only. No range-selection
  editing in this milestone.
- **D4. Approved:** continuous insertion, reusing Note entry.
- **The two-PR decomposition is approved.**
- **Final design acceptance** (review of `85491b9`). The design is approved in
  full. The owner accepted:
  - the availability, stable-boundary, history, recovery, stale-input,
    rejection-message and keyboard contracts;
  - the corrected context-toolbar audit;
  - the operation-specific messages;
  - the absence of hosted CI for this documentation-only PR.

  PR 1 is authorized, with one added requirement: stale-action validation
  also covers the current interaction mode and the selected-note scope.
  PR 2 awaits its own authorization.

- **Refinements this revision makes,** in the sections shown:
  - insertion availability (5.2);
  - the stable-identity boundary and its continuity (3.2);
  - the input paths, recovery and stale-input safeguards (3.3);
  - operation-sensitive messages (5.3);
  - Group row presence and the S and J scope (3.1);
  - the tab order (2.3);
  - memoized dry runs revalidated at commit (5.1).

## 9. Acceptance criteria

### 9.1 Unit tests (plain TypeScript, both switch states)

**Split and merge availability.**

- For every note of a fixture set, availability equals the command's own
  verdict.
- The fixtures:
  - named figures;
  - unnamed groups at 46, 128 and 255 notes;
  - a liquescent pair;
  - a placed flat spanning groups;
  - a syllable, a division and a clef change at the boundary.
- Memoization: an unrelated session change, such as hover or focus, reuses
  the result, and a document change recomputes it.

**Presence.**

- The first note has no Split.
- The first group has no Merge.
- An interior note of a later group has both.

**Session actions.**

- One history entry per success.
- On a rejection or a stale action, the document and history are identical
  and the redo branch is intact.
- Selection, focus and announcements are as specified.
- S and J never fall back to the other operation.

**Identity.**

- Note IDs and marks are kept, and the right part is unanchored.
- The accidental's identity, placement and meaning are kept.
- Split then merge equals the original document.

**Messages.**

- Each operation's message is pinned for each rejection.
- `structural-boundary` names syllable, division or clef correctly and
  suggests no lyric remedy for a division or clef.
- **Ordinary Note entry's existing message tests pass unchanged.**

**Pitch-dependent insertion availability.**

- `insertionUnavailability` reports only pitch-independent codes, the same
  at every sampled pitch.
- The buttons stay enabled when the starting pitch is rejected.

**Repeated insertion.** Several insertions before the same stable anchor land
in order, with the anchor unchanged.

**Undo and redo during insertion.**

- The boundary is kept when it is valid.
- It exits to Select with the message when it is not.
- It never turns into a start-group state.

**Stale target.** A queued or shown placement whose group or anchor has
changed makes no edit, and the expected message or silence follows.

**Routes for starting a new group.** Shift+Enter, Shift+click, New group, and
Left or Right at both ends are all refused or clamped while inserting. Mode
changes and the lyrics handoff and return follow the table.

**Preview.** Preview geometry equals committed geometry at the first, middle
and last boundaries. At 255 notes the buttons are disabled with the limit
reason.

### 9.2 Browser tests (Playwright, Chromium and Firefox)

**Production build, named figures.**

- Split and merge by pointer, by panel keyboard and by S and J.
- S and J scope: an unselected focused note does nothing, the keys inside the
  panel and in text inputs are ignored, and autorepeat is ignored.
- Disabled controls are focusable and give their reason, and refusals are
  announced exactly once.
- Focus is on the selected note after each action, and one Undo undoes it.
- At 320 and 390 pixels, every Group-row control is reachable by Tab and by
  touch and operable, and the panel is not clipped.
- The tab order matches section 2.3, with the Group row before Close.

**Enabled projects** (`long-groups.spec.ts`, beside the existing O7
command-result tests).

- Split and merge of 46-, 128- and 255-note groups, at the first, middle and
  last positions.
- Continuous insertion before and after at those positions, including
  repeated insertion before one anchor.
- Undo and redo mid-insertion.
- The 255-note refusal.
- Reach, selection, playback, and save and reload of each result.
- Screenshots at 1440, 390 and 320 pixels.

**Unchanged behavior.** The existing Note entry, named-neume and
properties-panel specs pass unmodified.

## 10. Integration with CN-5B-8

CN-5B-8's browser specs for "split and merge of unnamed groups; … undo and
redo of each" use these controls on the activated build. Its transcription
row "Explicit boundaries, retrospective split, merge" (BD-1 entered uncut,
then split at the printed cuts and merged back) is performed with them, in
the running application.

The CN-5B-7 O7 command-result tests remain as regression evidence. The
rhythmic-sign and visual acceptance obligations, and every CN-5B-8 gate,
remain in force.
