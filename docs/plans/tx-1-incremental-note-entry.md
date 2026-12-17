# Plan — TX-1 Incremental Note Entry

Status — proposed for independent review. Implementation requires a separate
owner handoff.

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
| Enter Lyrics at the active group            | Activate **Lyrics**.                                                                                                                        | Press L on the score surface.                                                                                        |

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

**Two neumes on one syllable.** Enter Podatus with clicks at 2 and 4, then
Shift+click 3 for a Punctum. For keyboard use Enter, Up twice, Enter, Down,
Shift+Enter. If the first neume already anchors the intended syllable and the
next lyric boundary follows both, normal score order gives both neumes that
syllable. To add the lyric afterwards, activate **Select**, click the first
neume's first note and activate **Lyrics**, or Escape to Select, focus that first
note with Shift+Tab from the last note and press L. Type the syllable and choose
**Done** or Enter to save, using the existing lyric flow. If continuing lyrics,
skip the second neume with the existing Skip or underscore flow before anchoring
the next syllable. Note entry creates musical boundaries. Lyric anchors and
delimiters express syllable membership.

**Consecutive syllables with lyrics.** For music-first work, enter each syllable's
music, then activate Lyrics at the first anchor. For one group per syllable, type
`Ky`, press minus, type `ri`, press minus, type `e`, then Enter to save.
Spaces remain word boundaries and occupied anchors retain Edit/Skip. For
alternating music and text, enter the first group, click **Lyrics** or press L,
then type the syllable. Click **Save and return to Note entry** or press
Ctrl/Cmd+Enter in that handoff's lyric input. The returned score cursor starts
a new group after the music just entered. Click its next slot and pitch, or set
pitch and press Enter. Repeat L and Save and return as needed. Use the lyric
panel's **Word boundary** control to choose continuation when entering
alternately. Save and return uses the current pending boundary and introduces
no delimiter or word inference.

### Mode handoff

Lyrics from an active group opens at that group through the existing targeted
lyric activation, including the existing occupied-anchor behavior. The action
closes the music group and remembers a transient return location after its
stable ID. On the lyric side, **Save and return to Note entry** uses the same
draft resolution as switching to a non-clef tool. Invalid text blocks return,
and a valid lyric commit is a separate undo step. Returning arms Note entry
ready to start, with the keyboard slot at the return location and pitch carried
from the last musical note there. The pointer shows that slot as the initial
cue and can choose a different slot in ready mode. The handoff control remains
available in the lyric panel after a save, including an occupied or paused
anchor. Its shortcut is scoped to the handoff's lyric input. Ordinary Lyrics
without a TX handoff continues to use its current controls. Normal exits,
switching to another tool, history navigation, or document replacement discard
the return bookmark. If its group disappears mid-handoff, clear the bookmark and
use the ordinary arming rule with a visible explanation. A group created after
return needs an explicit first pitch and subsequent appends keep its identity.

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
   only for a start. Serialize rapid events against the reducer's latest
   document. Carry the originating tool activation and explicit gesture
   (plain acceptance or combined start). In the same uninterrupted activation,
   successive plain accepts observe a preceding successful first pitch and can
   append even before the next render. An intent tied to a vanished target or
   an obsolete activation is rejected. An explicit start stays a start.
3. On success apply `applyDocumentEdit` once and let existing layout,
   persistence and selection reconciliation observe the committed result.
   Clear the redo branch via existing history behavior. Hover, cursor travel,
   tool changes, rejected candidates and cancelled transitions add no history
   and produce no autosave write. Persist and reload through native v10, with
   the transient tool and cursor absent on reload.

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
- The focused TX score owns unmodified arrows, Enter, Shift+Enter, and L in
  its documented local role. Use single-key actions only in that focused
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

Owner review should approve the default append and combined start gesture,
the precise score boundary before following events, the explicit lyric handoff
with its scoped shortcut, the local preview fidelity contract, and the
ready-state policy after history. Capture approved tool, preview, and history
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
3. **TX-1c — lyric handoff and integrated acceptance.** Wire the targeted lyric
   start, bookmark, and Save and return control through existing lyric entry.
   Expect `SyllableControls.tsx`, the session, and scoped shortcut changes.
   Extend the focused Playwright coverage and run manual transcription
   acceptance before calling TX-1 complete. This can be a stacked second PR
   reviewed against the music slice. Update the owning interaction, layout,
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
  rapid reducer actions, history cursor recovery, stale and replaced targets,
  competing mode ownership, and valid, invalid, occupied and empty lyric
  handoffs. Check encode/decode and v10 kind output on a group grown by TX-1.
- **Playwright in Chromium and Firefox.** Add a focused incremental-entry spec
  using the real palette and score. Cover the example gestures, New group
  toggle and touch-sized pointer path, no duplicate held-key insertion,
  persistent placement after rejection, explicit boundaries and anchor
  preservation, keyboard-only pitch entry and Lyrics round trips, Escape
  and Tab focus, undo/redo and reload. Verify real target after resize or
  commit-driven wrap, zoom-aware pointer conversion, protection from stale
  hit targets and correct scroll reveal. Assert visible status and meaningful
  accessibility state. Run the affected existing named-tool, continuous
  Lyrics, score boundary, accidental and local persistence specs. Keep a
  compact smoke path if it fits the repository's existing smoke scope.
- **Manual transcription acceptance.** Transcribe a short approved square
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
