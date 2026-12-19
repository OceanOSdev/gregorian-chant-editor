# Plan — TX-1 Incremental Note Entry

Status — **Complete.** TX-1a/b were accepted by the owner and merged in PR #181.
TX-1c (lyric handoff) passed independent review and owner manual acceptance
and was merged in PR #182 (head `5c64979`, merge `5373979`), with two review
refinements: the anchor chooser drops stale lyric-move actions, and opening
Lyrics closes the note-properties panel. Unsupported contours remain deferred
to CN-4/CN-5.

Verification evidence — the PR #182 description records the Kyrie XI excerpt
transcription (mouse, keyboard and emulated touch in Chromium and Firefox), the
Orca 49.4 check in Firefox, the Dies Irae cue check and the final local and hosted
results. See also [the chooser screenshot](../verification/tx-1c-lyric-chooser.png).
One hosted Test job at `5c64979` timed out in an unrelated pre-existing test and
passed on rerun; that test is tracked in issue #183.

Remaining limitations after TX-1:

- Orca required Focus Mode on the score after returning from the lyric input.
- The separate polite save confirmation was not presented in the captured
  return checks.
- Screen-reader output was verified with one pairing only (Orca with
  Firefox). Other pairings and physical touch devices are not part of the
  recorded evidence (touch was emulated).

Planning branch — `docs/tx-1-incremental-note-entry`. Target — `master`.
Source baseline — CN-3 closeout at `f916f254d7e86a7c19e603ef0bb0f7ea07732240`.
Related issue — [#163](https://github.com/OceanOSdev/gregorian-chant-editor/issues/163).

## Goal and agreed scope

Enter the pitches from a source in their written order. Make each accepted pitch
a semantic edit immediately and derive the current figure as the group grows.
A transcriber should be able to enter a passage with one placement action per
note on desktop, an explicit choice at the start of each group, and zero Escape
presses in routine music or lyric entry.

Use the bounded, kind-less CN-3 `NoteGroup`, CN-2 insertion, current validation
and engraving, and document snapshots. Preserve stable group and note IDs,
the 14 current kinds, the one-to-five-note bound, native v10, and existing named
tools. Every committed prefix must be valid. The 19 supported contour signatures
are prefix-closed for bare pitch entry. Authored notation and accidentals add
separate validity constraints. TX-1 precedes CN-4 by owner decision.
[CN plan](compositional-neume-architecture.md) ·
[ADR 0029](../adrs/0029-derive-neume-figures-from-open-note-groups.md) ·
[Contour table](../../src/editor/domain/classify-contour.ts) ·
[CN-2 command contract](../commands-and-history.md#structural-neume-commands-cn-2)

## Recommended interaction

Expose **Note entry** as a separate persistent palette tool. It starts disarmed
with respect to grouping. The first pitch placed in this tool explicitly starts
a group at the shown score slot. A successful start arms that single group for
extension and visibly highlights it. Plain placement then explicitly means
**add to this highlighted group**. The tool can extend only a group it started
during this activation. Selection, proximity, equal pitches and lyric membership
carry no grouping intent.

| Intent                                      | Pointer                                                                                                                                     | Keyboard with focus on the Note entry score surface                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Start at a score slot, with no active group | Point at the slot and pitch and click or tap.                                                                                               | Left/Right selects an ordered score slot. Up/Down changes pitch by one staff position. Enter places the shown pitch. |
| Append                                      | On the highlighted group's staff, click or tap at the intended pitch. Horizontal position on that staff has no effect on the append target. | Up/Down sets the pitch. Enter appends to the highlighted group.                                                      |
| Finish and start the next group             | Shift+click at the next pitch on the continuation staff. Or activate **New group**, then tap or click the pitch.                            | Set the pitch with Up/Down, then Shift+Enter. Or activate **New group** and use Enter on the surface.                |
| Enter Selection                             | Activate **Select**.                                                                                                                        | Escape from the score surface returns to Select in one press, or activate the Select palette control.                |
| Enter Lyrics at the active group            | Activate **Lyrics for active group**.                                                                                                       | Press L on the score surface.                                                                                        |
| Enter Lyrics at another group               | Activate **Choose lyric anchor**, then click or tap the intended group.                                                                     | Press Shift+L, browse groups with Left/Right, then press Enter at the intended anchor.                               |

The combined start gesture ends the old group only when the new first note is
accepted. With an active group it starts at the immediate following
`ScoreInsertionBoundary`, before the next item in score order, including any
division or clef event there. The caret and visible status communicate that
boundary. A start after a clef or division uses the explicit slot on that side.
The continuation staff is the system containing the active group, including a
following slot at the system end when the next group would wrap. An off-staff
click, or a click in a different system during append or continuation, leaves the
armed target intact and explains the target on activation. Use named slots for
relocation. Select and rearm Note entry to relocate to an arbitrary pointer slot.
An armed **New group** also makes Left/Right available for selecting an explicit
slot elsewhere before Enter. If the keyboard cursor is deliberately moved to a
different slot while armed, pointer entry continues to use the displayed slot and
its staff until a new pitch commits or the user leaves the tool.

**New group** is available once a group is active. The button arms the next
pitch instead of making an empty group. It displays a pressed state and moves
focus to the score surface. Activating it again before placing a pitch returns
to append. The pre-existing active group remains available through an invalid
pitch choice. After a successful start, plain placement appends to the new group.
Leaving Note entry finishes the group as part of that action. A separate Finish
button or additional Escape is unnecessary. Ordinary Tab and blur leave the
tool and its target intact for focus browsing.

The keyboard cursor initially uses a selected note's pitch and the slot after
its group, or the last note of the selected group or lyric anchor. If there is no
usable selection, start at the score end and use the last pitch or the staff's
middle position on an empty score. A focused clef or division is an explicit
reference for choosing its side with the slot cursor. Show the selected slot
and pitch before any commit. After a successful pitch, retain it as the next
keyboard pitch so a repeated note is another Enter. Use the existing graphical
staff snapping and allowed entry range for both inputs. Arrows stop at the ends
of the supported range. Pointer hover stays independent of the keyboard cursor.
The most recent input on the surface controls the preview. A commit uses the
position supplied by its own input method.

### Alternatives considered

| Alternative                                                                                          | Benefits                                                           | Costs and disposition                                                                                                                            |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Separate Start, Append and Finish controls                                                           | Very explicit, easy to label.                                      | Adds actions at every boundary. Use a single optional New group control and combine finish with the next start on desktop.                       |
| Each plain click starts an independent group, with a held modifier for append                        | Efficient for mostly isolated Puncta. Resembles current placement. | Requires a chord on nearly every pitch of a long figure. Keep the existing Punctum tool for passages consisting primarily of independent Puncta. |
| A press-and-hold, drag, or double-click to distinguish append                                        | Could save screen space.                                           | Timing and movement introduce ambiguity with touch scrolling and keyboard parity. Use discrete activation for both intents.                      |
| Join when the pointer lands near the last note, or automatically start at the next unsupported pitch | Fewer explicit choices.                                            | Conflates pitch entry and authored grouping and makes mistakes look like valid music. Excluded.                                                  |
| Stage pitches until a whole figure is finished                                                       | Could permit unsupported intermediate shapes.                      | Delays history and persistence and requires separate draft semantics. The present vocabulary supports immediate prefix commits.                  |
| One combined lyric-and-note mode                                                                     | Can alternate text and pitches without leaving a surface.          | Collides with native text entry, lyric delimiters and music focus. Use a direct handoff between the existing lyric workflow and Note entry.      |

### Worked entry sequences

In these examples staff positions 2, 3 and 4 run low to high and lie within
the snapping range. Start in **Note entry** and choose the insertion slot for
the first note. In keyboard examples use Left/Right for that slot and use
Up/Down as needed to reach position 2 before the first Enter.

| Music or recovery                         | Pointer                                                                                                                                                                        | Keyboard                                                                                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Three independent Puncta, pitches 2, 3, 2 | Click 2, Shift+click 3, Shift+click 2. Hold Shift across the last two separate clicks. On touch, tap 2, **New group**, 3, **New group**, 2.                                    | Enter, Up, Shift+Enter, Down, Shift+Enter.                                                                                                    |
| Podatus, pitches 2, 4                     | Click 2, then click 4 on the active staff.                                                                                                                                     | Enter, Up twice, Enter.                                                                                                                       |
| Torculus, pitches 2, 3, 2                 | Click 2, 3, 2 on the active staff.                                                                                                                                             | Enter, Up, Enter, Down, Enter.                                                                                                                |
| Bistropha, pitches 2, 2                   | Click 2 twice as two intentional placements. A third click at 2 yields Tristropha.                                                                                             | Enter, release, Enter. Hold-to-repeat does not add notes.                                                                                     |
| Unsupported extension, pitches 2, 4, 4    | Click 2, 4, then 4 again. The last click reports the unsupported extension and keeps the Podatus. Click 3 to extend to Torculus, or Shift+click 4 to place a separate Punctum. | Enter, Up twice, Enter, Enter again. After the rejection, Down then Enter extends to Torculus, or Shift+Enter at 4 starts a separate Punctum. |

**Two neumes on one syllable.** Enter a Podatus at 2 and 4 and start a
Punctum at 3 by Shift+clicking. Click **Choose lyric anchor**, then click the
Podatus. On the keyboard, enter the music with Enter, Up twice, Enter, Down,
Shift+Enter. Then press Shift+L, Left once to highlight the Podatus, and Enter.
Both inputs open Lyrics at the chosen Podatus while keeping the return location
after the Punctum. Type the syllable and choose **Starts word** if it starts a
word or **Continues word** if it follows a syllable of the same word. Click
**Save and return to Note entry** or press Ctrl/Cmd+Enter. The next note starts
a new musical group. Anchor the next syllable on its own first group. With
those anchors, the intervening Punctum belongs to the Podatus syllable by
ordinary score order. There is no separate syllable grouping action or implied
lyric boundary when starting the Punctum.

**Consecutive syllables with lyrics.** In an alternating workflow, enter the
music for `Ky`, open Lyrics for its first group, choose **Starts word**, type
`Ky`, and use **Save and return to Note entry** or Ctrl/Cmd+Enter. Enter the
music for `ri`, open Lyrics for its first group, choose **Continues word**,
type `ri`, and save and return. Repeat with **Continues word** for `e`.
For the next word, choose **Starts word** at its first syllable. With one group
per syllable, click **Lyrics for active group** or press L. For several groups,
use **Choose lyric anchor** or Shift+L as above. Save and return uses the
shown word boundary. It never deduces a boundary from music or from the way
Lyrics was opened.

For music-first work, the existing continuous lyric workflow remains
available. Open Lyrics at the first anchor, type `Ky`, press minus to move to
the next eligible group with continuation intent, then type `ri`. For a
multi-neume syllable, use the existing Skip or underscore flow to skip its
non-anchor groups. Use **Word boundary** to confirm or correct the next
syllable's boundary. Space after text begins a new word, and Enter saves
without leaving Lyrics. Occupied anchors retain Edit and Skip.

### Mode handoff

Offer a fast path with **Lyrics for active group** and score-local L. That
action explicitly names the active group as the anchor. Offer a second path
with **Choose lyric anchor** and score-local Shift+L for any other anchor.
Both paths work without entering Select.

With an active TX group, the second path opens a temporary anchor chooser on the score, initially
highlighting the active group. Show the lyric candidate and the music return
location as distinct cues. A click or tap on a committed group confirms that
group. Left/Right browses committed groups in score order across systems and
reveals the current candidate. Enter confirms the highlighted group. Hover
may highlight a candidate for pointer confirmation. While choosing an anchor,
placement keys and pointer clicks route to the chooser, so they cannot add or
extend music. Escape or **Cancel** restores the previous TX cursor and grouping
intent. If a candidate disappears before confirmation, keep the chooser open
and require a fresh choice. Confirmation uses the stable group ID and the
existing targeted lyric activation, including its occupied-anchor behavior.

A successful handoff finishes the music group. Capture the return boundary
after the last group entered, independent of the chosen lyric anchor. This
bookmark is a transient music cursor, not a claim about which groups belong to
the syllable. **Save and return to Note entry** uses the existing draft
resolution for switching to a non-clef tool. Invalid text blocks return. A
valid lyric commit is a separate undo step. Returning arms Note entry ready to
start at the bookmarked boundary, with the final entered pitch as the keyboard
reference. The pointer initially shows that slot and can choose another in
ready state. Keep the return control available after a lyric save or at an
occupied or paused anchor. Show Ctrl/Cmd+Enter beside the control, and scope
the shortcut to the handoff's lyric input. Ordinary Lyrics keeps its current
controls. Normal exits, switching to another tool, accepted history navigation,
or document replacement discard the bookmark. If its group disappears
mid-handoff, clear the bookmark and use the ordinary arming rule with visible
feedback.

A separate chooser avoids pinning a lyric anchor before the pitches are entered
and avoids repeated Select-to-Lyrics transitions afterwards. For one-group
syllables, the fast path avoids opening the chooser. An alternative would put
anchor selection inside the open lyric input, but that would have to resolve
potentially dirty text before a target was chosen. A range of recently entered
groups would add implicit membership that the source has not specified.

When there is no active group, the score surface's L uses a valid contextual
selection through the existing Lyrics rules or shows the existing empty-score
feedback. Escape or Select restores access to the latest surviving selected
note and context controls. Named tools still use their own palette family
state, remembered figure, form and shortcuts. TX-1 does not change the behavior
of contextual I, T, or named graphical placement. Keep the remembered named
tool separate from TX activation. On the focused TX score surface, claim I as
unavailable with discoverable help to use Select for contextual insertion,
rather than dispatch a named insertion into the TX session. Browsing the palette
with T or Tab makes no grouping edit.

## Session lifecycle and document integration

Keep one session owner in `reduceEditorSession`, sharing the normal action
ownership and focus-request mechanism. Extend `EditorTool` with Note entry.
In this tool the transient entry state can be expressed as ready, appending to
a stable group ID, or next-group armed with the previous group ID. Keep a
keyboard cursor with semantic slot or target, staff position and a display
system only as derived layout data. Keep hover and latest input modality
transient. The lyric return bookmark belongs to the session while the lyric
handoff is open. Keep the first implementation's actions limited to arm,
cursor navigation, next-group toggle, place and the existing mode transitions.

- Accepted placement selects the actual new note by ID, sets the active group
  to the created or extended group, clears hover feedback, and requests score
  surface focus and minimal reveal at the committed note. A pending preview,
  selection and keyboard focus have no authority over group boundaries.
- On edit, reflow or resize, rederive target geometry from the current layout
  and stable IDs. Re-resolve the keyboard slot against current score order.
  For pointer input use fresh coordinate conversion and current layout. If the
  target staff moves between preview and activation, reject a point that no
  longer resolves on that staff. Never convert a stale append into a start.
- Tool exit, lyric handoff, successful unrelated document edits, document
  replacement and history navigation clear append intent and any armed next
  transition. Hover leave, Tab and focus acknowledgements preserve grouping.
  While active, use the existing placement blockers for selection edits and
  clipboard mutation. Clef transactions, accidental placement, lyric moves
  and pending history choices keep their current precedence. A blocked action
  must leave the relevant draft or transaction intact.
- Undo removes one accepted note. Redo restores the exact IDs and appearance.
  Starting a group, then undoing its first pitch, removes that entire group.
  An accepted history step keeps Note entry armed in ready state with a cursor
  at the affected group's position. For a surviving group put the slot after
  it. If a group disappears, recover the boundary using surviving neighboring
  score items from the previous snapshot, falling back to the nearest valid
  slot in score order. Do not reopen a group automatically. To change the
  surviving music, use Select and the existing edit tools. Unavailable history
  leaves valid entry state alone. Undo and Redo buttons and score focus use the
  same transition. While the surface owns focus, announce the result and move
  the cursor without focusing disabled notes. Keyboard-driven cursor movement
  and commits reveal the affected staff without re-centering on every pitch.

### Resolve, evaluate and commit

1. Resolve a typed intent giving either a `ScoreInsertionBoundary` and staff
   position for start, or an active group ID and staff position for append.
   Share score-slot resolution and pitch snapping across pointer and keyboard.
   For continuation use `deriveScoreOrder` and `scoreBoundaryAt` after the
   active group. Preserve the order of divisions and clefs. Carry stable intent
   through the reducer and validate it against the latest legal target.
2. Start with `insertNeume` and a one-note `NoteGroup`. Preserve its normal
   boundary and accidental behavior. Append with
   `insertNoteInNeumeResult(document, groupId, null, note)`. Treat that command
   as authoritative, including strict accidental ownership and effective-pitch
   checks. Allocate one new note ID at the interaction boundary and a group ID
   only for a start. Apply the ordered event rules below.
3. On success apply `applyDocumentEdit` once and let existing layout,
   persistence and selection reconciliation observe the committed result.
   Clear the redo branch via existing history behavior. Hover, cursor travel,
   tool changes, rejected candidates and cancelled transitions add no history
   and produce no autosave write. Persist and reload through native v10, with
   the transient tool and cursor absent on reload.

### Rapid placement and intent lifetime

Process discrete placements once and in dispatch order against the latest
document. Capture the tool activation, current interaction generation, gesture,
and currently presented target or ready slot when the event is dispatched.
Keep activation and generation outside document history. This can be implemented
with session tokens and stable target references. A UI render or layout revision
by itself is not a new activation. Use the following behavior as the test
contract.

| Event or sequence                                                                                      | Required result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plain placements arrive before the first accepted start renders                                        | The first ready event starts at its resolved slot. Plain events dispatched from that same ready sequence and presented slot can append only to the group that sequence just created, in order, while its authority holds. Reject a queued event from a different ready slot. A fresh plain event in the rendered append state names that active group.                                                                                                                                                                                                                                               |
| The first ready pitch fails                                                                            | There is no group and no history step. Invalidate dependent events from that ready sequence. A fresh plain gesture in ready state may retry at the visible slot. An already dispatched event from the failed sequence cannot become a fresh start.                                                                                                                                                                                                                                                                                                                                                   |
| A named append target becomes stale                                                                    | A bound plain append only applies to the recorded group while it is still the active group. If the group has closed, changed target or disappeared, reject the event. A later group or a group restored with the same ID cannot inherit it. A normal unsupported append leaves the active group available for a later valid pitch.                                                                                                                                                                                                                                                                   |
| Shift gesture or placement with New group armed                                                        | The action is explicitly a start. A fresh Shift gesture after a rejection can start a group, and an earlier successful start can update the continuation point. Resolve continuation from the latest valid active group of the same uninterrupted sequence, or use the deliberately chosen slot if the cursor was relocated. Reject an invalidated source, slot or arm token. Never reinterpret the gesture as append. A failed explicit start keeps the previous active group and any visible New group arm. A queued append never migrates to a new group merely because another event started it. |
| New group is armed, cancelled or consumed                                                              | A placement made under the visible arm carries that explicit arm. A successful pitch consumes it once. Cancelling the arm makes its queued events obsolete. A second event carrying the consumed arm cannot silently become a plain append or create another group. Independent Shift gestures can each start a group.                                                                                                                                                                                                                                                                               |
| Accepted placement moves a group through reflow, zoom or scrolling                                     | Re-resolve against current layout and score order while retaining the recorded target and pitch intent. A queued pointer point can commit only if it still maps to the authorized target staff and intended snapped pitch. If the old point would acquire a different meaning, reject it and let the next fresh gesture use the new staff. The keyboard cursor follows stable references and retains its pitch.                                                                                                                                                                                      |
| Tool exit or rearm, lyric handoff or chooser, accepted undo/redo, unrelated edit, document replacement | Invalidate the previous interaction generation. If cancelling a chooser restores the visible music state, give it a new generation. Re-entering the same tool, reopening the same group ID in another context, or undoing back to the same score does not revive any prior event. Within the same generation, successful placements advance the authorized sequence in order.                                                                                                                                                                                                                        |

### Preview and failure behavior

The same candidate evaluator should answer hover, keyboard preview and commit.
A preview may evaluate a pure command on the committed document with
collision-free temporary IDs. Only the resolved intent, rejection or ID-free
geometry may leave the evaluation. Keep temporary IDs deterministic per
evaluation, disjoint from all semantic IDs and absent from the rendered DOM and
session. Use no UUID allocation on hover, no second persisted document and no
draft state to reconcile later. On activation, evaluate the intent again using
real IDs and the current document. A stale append or stale boundary reports
failure. Repeated click events resolve in order against successive snapshots,
including when a render has yet to catch up.

Start shows the resolved slot caret and a Punctum ghost. Append shows the
highlighted group and the **complete candidate figure** aligned to its group
origin on the active staff. Make the candidate legible against committed ink
by visually de-emphasizing the old ink within that group while the candidate
is shown. Preserve the layout box, accessibility tree, hit ownership, and
committed staff and lyric positions through preview. Use the geometry builder
and the same figure, appearance and accidental inputs as normal engraving.
Ledger lines and contextual shapes are part of the comparison. Local preview
may overlap neighboring ink and committed placement may reflow. At the score
edge, use the existing placement preview's containment principles and preserve
pitch and scale. Prefer a local geometry pass for hover. Measure preview cost on
a representative long score before deciding whether caching by resolved
intent and document reference is necessary.

Agreement means the same action, semantic target, ordered pitches, figure and
local ink when evaluated against the same document and measurements. It does
not require identical score coordinates after wrapping. Never use a cached
preview as a commit. Bind preview to the currently shown modifier and update on
Shift press/release and window blur. If a layout change invalidates the hovered
point, clear or resolve the preview against the new geometry.

When the pointer crosses another committed group on the active staff, leave
that group visually unchanged. Keep the active-group outline and the complete
append ghost at their actual target, paired with a visible **Appending to**
label and a locator such as figure and position in the score. Hovering the
unrelated ink must never show a competing append target or move hover focus
to that group. The pointer height may still choose the pitch. With Shift or
New group armed, switch the visual cue to the start caret at the explicit
slot, even when the pointer is over unrelated ink.

Use visible inline feedback for invalid preview and concise activation messages
from the existing status region. On a failed extension keep the existing group,
cursor and tool, suppress the success ghost, and show how to try another pitch
or deliberately start a new group. Distinguish an unsupported contour, the
five-note bound, authored notation or accidental restrictions, unsafe pitch,
a stale target, and an invalid score slot. Count-limit feedback can specialize
the contour rejection when the active group already has five notes. Private
ID failures or invalid-document failures get a recoverable generic message.
Limit announcements to actual attempts and mode changes, plus keyboard cursor
feedback where needed. No automatic segmentation occurs at any rejection.

## Keyboard and accessibility contracts

- Keep the Note entry palette control keyboard reachable with the existing
  roving palette, pressed state and visible name. The score surface exposes an
  accessible name and description with Start/Append/New group state, key
  instructions and the target. A persistent visible cue identifies the active
  group, and a visible cursor identifies system, slot and pitch. Use shape or
  outline as well as color. The ghost and caret are aria-hidden and
  pointer-inert.
- Show contextual instructions beside the score or entry controls for pointer
  placement, arrows and Enter, Shift+click and Shift+Enter, and New group. In
  TX-1c show L, Shift+L, and the Save and return shortcut beside their actions.
  Keep this guidance visible during keyboard entry.
- The focused TX score owns unmodified arrows, Enter, and Shift+Enter.
  TX-1c adds L for Lyrics at the active group and Shift+L for the anchor chooser. Use single-key actions only in that focused
  scope and decline composing or already claimed events and unrelated
  modifiers. Arrow repeat may browse pitches or slots. Consume held Enter
  and Shift+Enter without repeating placement. Escape keeps existing higher
  priority transaction and popup handling. Plain paste and editing in native
  inputs remain native. Ctrl/Cmd+Enter is reserved only for the explicit
  handoff input, while composing it has no editor effect. Provide a reachable
  visible button for the same action and describe the shortcut.
- Announce keyboard pitch changes with pitch and staff context, and slot
  navigation using neighboring score items, including clefs and divisions.
  If a sounding pitch label is presented, derive it using the governing clef
  and applicable accidental context. An accepted edit gives a concise result
  such as “Podatus, two notes” or “New group, Punctum.” Indicate blocked
  extension reasons and the next available action. Keep continuous pointer
  hover silent for screen readers. Preserve normal committed score labels,
  named-tool feedback, and Tab or Shift+Tab navigation out of the surface.
- Pointer uses a single click activation path, with current zoom conversion
  and pointer-ownership rules. A double click can supply two click events and
  never a third placement from `dblclick`. Ensure standard touch scrolling
  and interrupted gestures cannot add notes. Make the New group button
  available to touch and switch users independently of Shift.
- Focus after mode changes uses existing request and reveal infrastructure.
  Returning from Lyrics puts focus on the TX surface without scrolling away
  from its cursor. Select and Escape restore focus to a surviving meaningful
  note or the existing Select fallback. Check with a screen reader that a
  blocked attempt keeps the cursor actionable and Tab can still leave.

## ADRs, review decisions and stop conditions

[ADR 0029](../adrs/0029-derive-neume-figures-from-open-note-groups.md) supplies
bounded derived figures and stable identity. [ADR 0002](../adrs/0002-separate-semantic-and-derived-state.md)
and [ADR 0003](../adrs/0003-use-stable-semantic-identities.md) separate semantic
identity from transient editing. [ADR 0007](../adrs/0007-share-derived-neume-engraving-geometry.md)
and [ADR 0010](../adrs/0010-derive-wrapping-from-music-and-lyric-geometry.md)
govern preview geometry and whole-neume wrapping.
[ADR 0008](../adrs/0008-anchor-lyrics-to-neumes.md),
[ADR 0012](../adrs/0012-divisions-at-semantic-boundaries.md), and
[ADR 0015](../adrs/0015-order-clef-changes-at-score-boundaries.md) govern anchors
and score order.
[ADR 0016](../adrs/0016-persist-versioned-semantic-chant-documents.md) keeps
versioned interchange.
[ADR 0021](../adrs/0021-author-b-accidentals-at-neume-boundaries.md) and
[ADR 0027](../adrs/0027-neume-level-liquescence.md) constrain edits.
[ADR 0022](../adrs/0022-explicit-repeated-note-neumes.md) and
[ADR 0026](../adrs/0026-derived-intra-syllable-spacing.md) preserve the meaning of
separate groups at the same pitch or under one syllable.

The owner approved persistent Note entry, default append to the highlighted
group, both Shift start gestures, the visible New group control, immediate
per-note commits, explicit rejection, the ready policy after history, and
retention of named entry tools. Horizontal position on the active staff is
provisionally excluded from append targeting, pending actual-chant acceptance.
Final planning review covers the event lifetime rules, targeted lyric handoff,
visible guidance and remaining boundary and preview decisions. Capture approved tool, preview, and history
contracts in the owning guides when implementation lands. No existing ADR
amendment is anticipated for these interaction decisions. Reassess an ADR if
implementation would change persisted grouping, notation validity, accidental
behavior, layout contracts or the authority of selection. Stop for owner review
before widening the milestone to do any of those things or if manual acceptance
shows the recommended gesture or handoff needs a materially different design.

## Implementation sequence and expected files

1. **TX-1a — session, intent and command integration.** Specify target and cursor
   transitions with pure tests. Wire the two placement intents and their
   history, persistence and reconciliation seams. Candidate modules belong in
   `src/editor/interaction/`, beside `resolve-score-slot.ts` and
   `allocate-insertion-ids.ts`. Expect changes in `state/editor-tool.ts`,
   `editor-session.ts` and `editor-availability.ts`. Reuse the existing
   commands and serializers. This can be a review checkpoint on the
   implementation branch before exposing the tool.
2. **TX-1b — usable music entry.** Expose the palette control, New group
   control, pointer and keyboard activation, full-figure preview, status and
   focus handling together. Expect changes in `components/ChantEditor.tsx`,
   `NotationPalette.tsx`, `notation-palette-tools.ts`,
   `interaction/editor-shortcuts.ts`, `rendering/ScoreSvg.tsx`, and,
   as needed, `NeumeControl.tsx` and colocated styles. Add the preview near
   `layout/graphical-placement.ts` and reuse its geometry and rendering
   seams. Retain the normal `layoutChant` pipeline. Suggested first
   implementation PR includes TX-1a and TX-1b as one complete vertical slice.
3. **Owner checkpoint — after the TX-1a/b PR is implemented, before TX-1c
   begins.** Give the owner a runnable revision and the music-entry acceptance
   cases below. The owner tries actual chants, including the same-staff
   overlapping-pointer case, group starts, reflow and rejection. Record the
   revision, examples tested, friction and decisions in the first
   implementation PR. Wait for explicit owner acceptance or agreed design
   adjustments. Capture material adjustments in the plan and verify the
   revised interaction before starting the lyric slice.
4. **TX-1c — lyric handoff and integrated acceptance.** Wire the active-group
   fast path, explicit anchor chooser, independent music bookmark and Save and
   return control through existing lyric entry.
   Expect `SyllableControls.tsx`, the session, and scoped shortcut changes.
   Extend the focused Playwright coverage and run manual transcription
   acceptance before calling TX-1 complete. Use a separate PR after the owner
   checkpoint. Update the owning interaction, layout,
   history and testing guides alongside their respective changes.

Scope reviews should look specifically for accidental changes to named tool
availability and shortcuts, accidental and clef scope, whole-neume layout,
existing lyric workflow semantics, and autosave. Major risks are ambiguous
append versus start when cues lag the modifier, ambiguous slot selection at a
clef or line boundary, and focus or pointer drift during rapid reflow. Pin the
target semantically, and verify the interaction on narrow screens and real
inputs before broadening the mode.

TX-1 excludes split, merge, insertion inside an existing group, re-opening
closed groups for extension, unsupported contours, groups beyond five notes,
automatic segmentation or joining, alternate constructions, changes to
accidental or modifier policy, a new persistence version, interchange, and
CN-4. Use existing named and appearance tools for form and liquescence authoring.
The sparse-array issue [#163](https://github.com/OceanOSdev/gregorian-chant-editor/issues/163)
stays open. TX-1 builds dense note arrays and does not change that validator
contract.

## Verification and acceptance

Use the [testing guide](../testing.md) and existing fixture utilities. Record
results by revision in the implementation PR.

- **Pure tests.** Cover the prefix sequence of all 19 supported bare contours,
  exactly one history step per pitch, identity retention, repeated-pitch groups
  versus separate Puncta, count limits, and reference-equal rejection. Exercise
  a new-group attempt that fails and leaves append intent intact. Cover explicit
  slots around both divisions and clefs, decorated and accidental rejection,
  image-independent preview/commit agreement, collision-free temporary IDs,
  every rapid placement sequence in the intent lifetime table, history cursor
  recovery, stale and replaced targets, competing mode ownership, and valid,
  invalid, occupied and empty lyric handoffs. Assert that changing the chosen
  lyric anchor leaves the music return boundary intact. Check encode/decode and v10 kind output on a group grown by TX-1.
- **Playwright in Chromium and Firefox.** Add a focused incremental-entry spec
  using the real palette and score. Cover the example gestures, New group
  toggle and touch-sized pointer path, no duplicate held-key insertion,
  persistent placement after rejection, explicit boundaries and anchor
  preservation, keyboard-only pitch entry and Lyrics round trips, Escape
  and Tab focus, undo/redo and reload. Verify real target after resize or
  commit-driven wrap, zoom-aware pointer conversion, protection from stale
  hit targets and correct scroll reveal. On the same staff, place the pointer
  directly over another committed neume at a pitch that permits a valid
  extension of the active group. Assert that the ghost and active outline stay
  at the armed group, then click and verify the unrelated group and its note
  IDs and pitches are unchanged. Repeat with Shift and verify the new group's
  slot. In TX-1c test pointer and keyboard selection of the first of multiple
  groups as lyric anchor, return after the last group, explicit word starts and
  continuations, and chooser cancellation. Assert visible contextual guidance,
  meaningful accessibility state and a clear add-versus-start cue. Run the affected existing named-tool, continuous
  Lyrics, score boundary, accidental and local persistence specs. Keep a
  compact smoke path if it fits the repository's existing smoke scope.
- **Owner music-entry checkpoint.** In the TX-1a/b build, transcribe music
  from actual chants with adjacent groups, repeated pitches, and a wrap. Pause
  over neighboring committed ink on the active staff and ask the owner to
  identify the append target before clicking. Confirm that the neighboring
  group is untouched, the active group changes, the Shift cue shows the intended slot,
  and neither gesture requires an extra mode change. Repeat with zoom or a
  narrow viewport. Compare placement effort and mistakes with named tools.
  Collect approval and any adjustments before beginning TX-1c.
- **Integrated manual transcription acceptance.** Transcribe a short approved square
  notation passage containing the example figures, multiple groups under a
  syllable, a word continuation and a system transition. Use a mouse, keyboard
  alone and a touch device or touch-capable browser with a narrow viewport.
  Compare the musical result and lyric anchors with the source, and record
  placement actions, mode changes, rejected attempts, and forced Escape
  presses. For desktop, target one pitch placement per accepted note, one
  combined boundary gesture on each subsequent group start, and zero required
  Escapes during normal entry or repeated lyric handoffs. For touch, allow
  one additional New group tap per boundary and zero forced mode resets.
  Confirm independent Puncta remain efficient with the existing Punctum
  shortcut. Check candidate legibility and response on a longer bundled
  score. Test screen-reader output for pitch, active target, success, rejection,
  undo and the lyric handoff in at least one supported pairing. Report the
  pairing and any differences in spoken behavior.
- **Completion gate.** Run formatting, lint, unit tests, build, diff checks and
  the affected Playwright selections in both projects. Report unverified
  manual environments explicitly. Use manual results to judge whether the
  entry technique improves real transcription over named placement.

## Disposition of CN-4

Keep CN-4 deferred through TX-1 acceptance. After observing users transcribe
with the approved figures, review how often a passage genuinely needs a
different engraving construction or changes to the current geometry seams.
Use those findings to decide whether to authorize the original
equivalence-only CN-4 refactor or prioritize another transcription improvement.
Any change to the notation vocabulary, authored construction choices, or
persisted representation still requires its own plan and approval.
