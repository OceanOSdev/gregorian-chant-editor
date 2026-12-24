# Editor interactions

## Scope

This document is authoritative for editor targets, selection, focus, insertion,
graphical placement, previews, and pointer and keyboard lifecycle.

## Related documents

- [Architecture](architecture.md)
- [Domain model](domain-model.md)
- [Commands and history](commands-and-history.md)
- [Layout and rendering](layout-and-rendering.md)
- [Testing](testing.md)
- [Glossary](glossary.md)

## Active syllable and selection

Music insertion is independent of lyric entry. Selection stores stable IDs;
Lyrics mode owns one transient draft with explicit insert or edit intent.
Selecting an occupied musical target never implies permission to replace text.

Score selection uses stable IDs for entities and a singleton tag for the clef:

- no selection;
- one note ID;
- one whole-neume ID;
- a contiguous range with directional `anchorNeumeId` and `endpointNeumeId`;
- one syllable ID;
- one division ID;
- one explicit clef-change ID;
- the required initial clef (no semantic ID).

Clicking a note or pressing Enter/Space on its focused control selects the
note. Shift+click or Shift+Enter/Space promotes the owning neume when there is
no musical selection or the target is in the same neume. From a note or whole
neume, activation of another neume extends an inclusive passage. An existing
range retains its anchor and moves only its endpoint. Shift+Left/Right extends
or contracts by one semantic neume, crosses the anchor, and clamps at document
bounds. Equal endpoints normalize to ordinary whole-neume selection. Arrow
extension focuses the endpoint's first note; activation retains the invoking
constituent. A boundary no-op does not request focus. Native Tab changes focus
without changing membership.

Range membership resolves once from canonical `document.neumes` order,
independently of systems and reflow. Both endpoints must survive reconciliation;
otherwise selection clears. Interior insertion joins the interval and removal
contracts it. Undo/redo never restores selection from history. Document replacement
clears it. Selection gestures preserve exact document/history identity and redo.

Ranges and whole neumes can be copied and pasted as music (see
[musical passage clipboard](#musical-passage-clipboard)); there is still no
range deletion, movement, transposition, cut or non-contiguous selection. Visual membership never enables single-note/neume
editing. Insert and global Lyrics are disabled with a visible explanation;
I also rejects before focused clef/division retargeting, and insertion resolvers
return null. Explicit L on a note/lyric enters that single lyric target and leaves
the range only on successful entry. Division contextual controls are suppressed
while a range exists. Explicit entity selection replaces it. Successful placement
tool arming clears ranges; rejected transitions retain them. All range gestures
are confined to ordinary Select outside lyric drafts/moves, pending history,
clef transactions and accidental placement. During lyric recovery, Shift+click
and Shift+Enter/Space keep their earlier meaning: they select one whole neume as
the **Retry** target and never start or extend a range.

Connected pale-purple, pointer-inert bands mark each affected system, behind
notation and outside the lyric row. Stable membership drives these decorations;
individual-note red selection, dashed whole-neume selection and keyboard focus
remain distinct. A compact count/Escape hint and live announcements describe
range changes, including clearing by explicit selection, placement-tool arming
or a document change (such as Undo/Redo removing an endpoint) and a count change
caused by reconciliation. Focus movement alone is not announced. Members have an accessible description without individual
`aria-pressed` selection. Clicking the score background in Select mode clears
selection. Escape also clears selection when no placement tool is active.

After a document change, selection is reconciled by stable ID. A missing note
or neume clears selection; a surviving entity keeps the same selection object.
This remains valid when normalization preserves a neume or note ID.

## Movement and deletion

Arrow Up and Arrow Down move a selected note by one `StaffPosition` step. The
command rejects a move that would reverse, flatten, or otherwise invalidate the
owning multi-note neume.

When a complete neume is selected, the arrows move every nested note by the
same step. Intervals, semantic order, and IDs remain unchanged. The focused
constituent that invoked the whole-neume move is requested as the focus target
after rendering.

Delete or Backspace removes the selected note or the selected complete neume.
Individual-note deletion follows the normalization rules in the
[domain model](domain-model.md#deletion-and-normalization).

**Groups with no figure** (CN-5B-5; with the activation switch on, not in
production). An unnamed group is named by its note count, “7-note group”,
and its notes by number: “Select note 3 of 7-note group”, “Whole 7-note group
selected”, an accidental “owned by note 3 of group 2” and a lyric anchor at
“Group 2, 7-note group” ([CN-5A design, section 1.3](research/cn-5a/design.md#13-the-role-of-named-figures)).
Named figures keep their names. A note move that would turn the group into a
named figure is refused, with “moving this note would turn the group into a
named neume” (a move never reclassifies). A note move past the safe-integer
staff range is refused, with “the note is already at the furthest supported
staff position in this direction”. A note deletion that would leave a mark
the shorter group does not allow is refused, with that reason. Each reason is
given only when the move command or the survivors' validation reports that
cause; otherwise the refusal is announced with a general explanation
(“this note cannot be moved in this direction”, “this note cannot be deleted
from the group”). Named-figure announcements are unchanged. Whole-group
moves, deletion, history and Tab traversal with focus reveal are unchanged
across a group of any length. There is no fallback indication
([ADR 0031](adrs/0031-open-ended-note-groups-as-neumatic-elements.md),
decision 8).

Selection and editing key handlers are guarded during placement mode, when the
score surface owns pointer placement input.

## Focus

Each committed note is a focusable SVG control keyed by stable note ID.
`ScoreSvg` maintains a map from note IDs to mounted SVG groups. It also keeps
similar maps for lyrics, divisions and clef changes. `NeumeControl` and
`LyricControl` render those elements and register them through callbacks from
the score. They own their elements' click and key handlers. Focus requests,
`focusin` tracking, reveal and reflow restoration stay in `ScoreSvg`.

React detaches a note before reparenting it into another system group. When
it does, the score's note-registration callback records whether that exact
element had browser focus. The restore effect can then refocus the note by ID
even if no `focusin` reached the tracker. Lyrics have no such record.

Observed in headless Firefox under WebDriver BiDi only: the driver saw no
`focusin` at all, for SVG controls or for an HTML button. The note record is
then the only restoration path. A Tab-focused lyric reparented by reflow had its
focus redirected to the note the tracker last recorded, not left on the lyric.
The exact pre-M2 base behaves the same. Under Playwright Firefox (M2.5),
`focusin` is delivered for SVG controls and HTML buttons, `document.hasFocus()`
is true, and the same lyric keeps focus through both reparents; the Playwright
test asserts that strictly. The BiDi observation is therefore attributed to a
headless session without window focus, which is inferred, not proven. Headed
Firefox with window focus has not been checked. See the
[reparenting record](verification/score-focus-reparenting/README.md).

`ChantEditor` uses a pure session reducer; history contains semantic documents
only. Focus requests identify an enabled note, the placement surface anchored to
a committed note, or a palette tool. Layout effects resolve mounted refs after
React commits and acknowledge the exact request; stale acknowledgements cannot
clear newer requests. `NotationPalette` handles palette focus, `ScoreSvg` handles
notes and the surface. Insertion and whole-neume movement restore stable note IDs even
across system reflow. Undo/Redo restores a surviving focused note in Select.

Automatic focus uses `focus({ preventScroll: true })`, without refocusing an
already focused destination. Separately, clipped notation is minimally revealed
in nested scroll containers and the window with an 8 px margin. An oversized
neume uses its first-note anchor. The SVG/system is never centered. Document
shrinkage can still cause native scroll-range clamping. Native score focus
(including Tab/Shift+Tab) also performs this minimal reveal after browser
traversal settles, accounting for the sticky tools without changing selection
or intercepting traversal.

A pointer press is the exception. Focus moves at the press, before release,
but nothing derived from that focus may change layout or scroll until the
press's activation has been dispatched; otherwise the pressed control moves
and the click goes to a common ancestor (PR #107,
[issue #121](https://github.com/OceanOSdev/gregorian-chant-editor/issues/121)).
`ChantEditor` owns one press-activation hold
(`src/editor/interaction/pointer-activation-hold.ts`) and passes it to its
consumers:

- `ScoreSvg` does not reveal focus given by the held press, because the
  control is already visible under the pointer.
- `SyllableControls` does not scroll the syllable strip for such focus.
- `ChantEditor` defers focus-derived presentation (the Divisions group's
  focused division and the focused lyric). When the press settles it derives
  them again from the actual focus, so a click's own selection is never
  overwritten. Selection updates made by click handlers are not held.

The hold starts at a primary `mousedown`, the event whose default action
moves focus; for touch that is the compatibility `mousedown` after the touch
`pointerup`, so the hold never races touch compatibility events. It settles in
a task queued from that press's `click`. The event loop guarantees that task
runs after the click dispatch (whatever stopped propagation) and its microtask
checkpoint; React having committed is not assumed, because settling reads the
live focus. It settles at once when no click can follow: a `pointermove`
from the press's own pointer (the one whose primary `pointerdown` preceded
the `mousedown`) without the primary button (an undelivered release, or a
`mouseup` with no click), `pointercancel`, `dragstart`, `contextmenu`, the
window's own `blur` or a non-primary `mousedown`. Other pointers' moves never
settle it. A new primary `mousedown` supersedes an unresolved hold instead of
settling it: the earlier deferred presentation carries over and runs when the
new press settles, so it never changes layout inside the new press (a fast
double-click can arrive before the first click's settle task). A `keydown` settles only after `mouseup`; while the
button is down the press can still click, so keys do not apply focus
presentation (`syncNotationFocus` waits too). Keyboard and programmatic focus
never start a hold, and no hold outlives its
press. After a successful click, the Divisions group may appear and move the
score. A selection made by that click can still request its own focus and
reveal. `tests/e2e/pointer-activation.spec.ts` covers the top and bottom
window edges with separate native press and release, both directions, the
syllable strip, touch and interrupted presses.

Successful graphical placement focuses the existing SVG root (`tabIndex=-1`
while armed), never a disabled constituent note. Its concise accessible name is
“Score placement”; its description gives kind, target syllable and Escape. The
full score summary is excluded while placing. A decorative local outline marks
the selected neume in its actual derived system while the root owns focus. It
is aria-hidden, pointer-inert and independent of the hover preview and engraving.

Escape or Select first enables note editing, then focuses the surviving selected
note (first semantic note for whole-neume selection).
Otherwise it focuses the palette's Select button and makes that its roving Tab
stop. Select when already active leaves selection and focus alone. No separate
last-inserted-note field or extra placement Tab stop is needed.

Tab/Shift+Tab use browser traversal, skipping disabled notes during placement;
there is no focus trap. Reverse Tab from the surface reaches Keyboard help;
forward Tab may leave page content. Escape and Undo/Redo work on the surface.
Text fields, native selects, contenteditable and composition are excluded from
document shortcuts. Lyric Escape cancels the current draft and exits Lyrics.

Browser focus and reparenting remain separate from pure unit tests. See the
[placement verification record](verification/placement/README.md).

Keyboard focus styles the actual pointer target: a padded polygon for Climacus,
a rectangle for the other current kinds. Selected-note feedback remains a
separate contour, including Porrectus ribbon regions. Decorative target and
selection shapes add no accessible controls. Exact geometry and placement-mode
pointer ownership are described in
[layout and rendering](layout-and-rendering.md#rendering-and-accessibility).

## Palette and contextual keyboard insertion

The palette contains Select, neume families and note forms, clef tools and
the Division split control. Only one palette
button is in the Tab order. Arrow Left/Right/Up/Down browse sequentially and wrap;
Home/End focus the first/last tool. Focus browsing changes only the roving Tab
stop. Native Enter/Space or click activates the focused button. `aria-pressed`
and the filled style identify the active tool independently of focus.

Plain palette buttons (Virga, Punctum inclinatum, Quilisma, C clef, F clef)
show an aria-hidden icon from the shared engraving geometry before their
visible label, which stays their accessible name. At 48rem and narrower, icons
sit only beside labels: Inclinatum and Quilisma hide their icons where there is
no room (26rem and narrower, and Inclinatum between 40rem and 45rem), so the
icons never make the sticky toolbar taller than it would be without them.
Wider layouts may stack an icon above a wrapped label.

The remembered neume starts at Punctum and changes only when a neume tool is
activated. Select, Escape, focus browsing, score selection, syllable changes,
and Undo/Redo do not erase or replace it. It is transient state outside history.
The visible **Insert Punctum** (or remembered name) command is available outside exclusive transactions and multi-neume ranges,
including when no syllables exist. Its label follows remembered state, not palette focus.

Unmodified **I** inserts the remembered kind; **T** focuses its palette button
and updates the roving Tab stop without activation. These shortcuts apply only
to score notes/surface, palette buttons and the contextual Insert button. They
ignore text inputs, textareas, native selects, contenteditable, IME composition,
already handled events, modifier chords and autorepeat. Native Enter/Space and
pitch arrows retain their existing meanings. Collapsed Keyboard help and the
visible I hint make the shortcuts discoverable without a permanent help panel.

The ordinary Tab order follows the DOM: document controls, initial clef and lyric language, palette, Quilisma figure, Lyrics, Insert, enabled Undo/Redo, Keyboard help, score note/lyric controls, then lyric input/actions and one strip stop. Native traversal is preserved.
After insertion, note focus supports pitch arrows then I directly. T → arrows →
Enter → I switches kind and inserts.

### Palette and action-bar ownership

`NotationPalette` owns the palette's presentation-only browser state: the
roving Tab stop, the mounted button refs used to move focus, and the remembered
Division kind. Its pure model, `notation-palette-tools.ts`, derives each stop's
control, label, pressed/active state and the tool it arms from
`paletteTools` (the single source of order) and the session's `activeTool`.
The palette sends choices only through `onArmTool` and `onSelectTool`, which
`ChantEditor` binds to the existing `arm`/`select-tool` actions; the session
reducer still owns arming, remembered entry kind and Quilisma figure. Arrow
browsing never dispatches, so it never changes semantic selection.

`T` dispatches `focus-palette`; the reducer turns it into a `palette` focus
request. `NotationPalette` resolves that request in a layout effect, makes the
target the roving stop, focuses it, and acknowledges that exact request once
through `onFocusRequestHandled` (stable, so the effect does not re-run until
the next request).

Accepted New, Import, Load example and recovery reload call
`ChantEditor`'s `resetPresentationState`, which invokes the palette's imperative
`reset()` (roving stop back to Select, Division kind back to Minima) and clears
the shell's focused division/lyric IDs in the same event, without remounting
the palette or the score.

`EditorActionBar` is a view: `ChantEditor` derives its permissions, labels and
counts from the session and binds each button to a shell handler for an
existing session action. Copy, Paste and Undo/Redo use the same handler as
their keyboard shortcuts. Lyrics and Insert intentionally differ by focus:
the buttons act on the semantic selection, while **L** on a focused note or
lyric starts at that focused target (only its fallback shares the button's
handler), and **I** on a focused division or clef change first selects it.
Undo/Redo buttons are additionally disabled during a lyric move; the
reducer guards the shortcut path. Clipboard ID allocation, copy/paste scope
and history navigation stay in the shell and reducer.

## Incremental Note entry

**Note entry** stays active after each pitch. Click a score slot at the intended
pitch or use Left/Right to choose a slot, Up/Down to choose a pitch, and Enter
to place it. After the first note, the outlined group is the append target.
Click height or the keyboard pitch determines the next note. Pointing over
another neume on the same staff still extends the outlined group.

Shift+click or Shift+Enter starts a separate group in the slot immediately
following the active one, before any following division or clef change. The
**New group** button arms the same start for the next pitch and can be pressed
again to cancel that intent. While it is armed, Left/Right can move to a
different slot. The full candidate figure appears at the target and the
start caret identifies the boundary. Unsupported extensions and a sixth note
leave the active group available for another pitch or an explicit start.

With open groups active (behind the activation switch until CN-5B-8; CN-5B
plan, CN-5B-7), Note entry admits exactly what the group domain admits: an
append succeeds whenever the group stays valid, named or unnamed, so a group
grows past five notes and through contours no figure has, and the preview
draws the candidate as the layout will. The remaining refusals are authored
notation, the accidental rules, an unsafe pitch and the technical limit of
255 notes. Each leaves the document unchanged and the group active, says why
("This group has reached the editor's technical limit of 255 notes." at the
limit) and shows no candidate. Shift and **New group** remain the only ways
to start another group; nothing starts one, drops a mark or moves an
accidental to make an append succeed. The tool reads no switch of its own:
the five-note and unsupported-contour messages answer the domain's own
rejection, which a non-empty group receives only with open groups inactive.

The preview names its input source. Moving the pointer shows its slot and
pitch. Pressing a cursor arrow returns the preview to the keyboard cursor,
and Enter always uses that cursor. Shift changes the next action of the shown
preview even when the pointer has never hovered over the score. Releasing
Shift reinstates append while a group is active. The focused Note entry score
owns its arrows and Enter variants. Enter autorepeat is consumed without
placing another note. Use Select or Escape to
return to ordinary editing. Named graphical tools, remembered figures, and
the Select-mode contextual insertion and Lyrics workflows remain available.
Undo and redo keep Note entry available at a recovered slot in ready state.
A fresh pitch starts a group after history navigation.

### Lyrics handoff

With a group active, **Lyrics for active group** (L on the focused Note entry
score) opens Lyrics there. **Choose lyric anchor** (Shift+L) starts at the
active group and can target any committed group. Click or tap a group, or use
Left/Right and Enter. The purple outline identifies the candidate and the
blue caret shows where music entry will resume. Pitch keys and clicks away
from groups make no musical edits while choosing. Cancel or Escape restores
the previous group, pitch and New group state. Without an active group, L
opens ordinary Lyrics using the contextual selection and its usual fallback.

Choose **Starts word** or **Continues word** in the existing lyric workflow.
Occupied anchors keep **Edit syllable** and **Skip neume**. **Save and return
to Note entry** resolves the draft like switching to a placement tool. Use
Ctrl/Cmd+Enter from the handoff input for the same action. Invalid drafts stay
open. Save/Enter can still save while staying in Lyrics. The return button
stays available after saving and while paused at an occupied anchor. Normal
Lyrics exits, tool changes, accepted history navigation and document
replacement discard the return position.

Returning focuses the score and readies a fresh group at the slot after the
last group entered, using its last committed pitch. The lyric anchor may be on
any group. If the bookmarked music group disappears, the editor reports that
and uses ordinary Note entry arming on return. Pointer entry can choose another
score slot once ready.

## Continuous lyric entry

The visible **Lyrics** action resumes or activates entry. Unmodified **L** does
so only from focused notation in Select mode, excluding native text controls,
modifier chords, composition and autorepeat. No browser address-bar shortcut is
intercepted. Empty scores explain that music must be added first.

The native input appears near the selected neume's lyric position. Its DOM
identity persists across target navigation and system reflow. Its position is
presentation only. The session reducer owns its text, target, original semantic
values, pending word boundary and insert/edit intent; components own only browser
refs, composition guards and roving focus.

A free neume opens insertion. Contextual activation or sequential navigation to
an occupied neume pauses, showing existing text
with **Edit syllable** and **Skip neume**. Typing never replaces paused lyrics.
Single-clicking engraved lyric text, or pressing Space on an unselected focused
lyric, selects it without opening an input or activating Lyrics mode. Tab can
reach a lyric and Delete/Backspace deletes it directly, without requiring Space.
Deletion targets the focused engraved syllable even when another syllable is
selected, preserving all music. Space remains available for explicit selection. Double-clicking, pressing Enter, or choosing Edit syllable
opens its existing text with a normal collapsed cursor at the end. Strip buttons
continue to offer explicit editing. Typing on a selected engraved syllable starts
replacement, rather than appending to its old text. After Save/Enter, the committed syllable is selected;
typing replaces it intentionally, Enter edits, minus continues its word, Space
starts a word, and Delete removes only its lyric. Delimiters activate Lyrics
from selected syllables even when it was previously inactive; occupied anchors
still pause insertion without overwriting. Native input Delete/Backspace
remain text editing. Keyboard Delete/Backspace on focused engraved lyrics and the
Delete syllable button use the same semantic deletion. They preserve every neume,
select the former anchor neume, and focus its first note. No empty input opens;
Lyrics mode remains active if it was active, with explicit entry/skip controls,
and otherwise stays inactive. Holding the deletion key does not delete music
through autorepeat after focus moves to the note.

| Input/action                                              | Result                                                                                             |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Minus after text                                          | Commit once; target next neume with continuation boundary.                                         |
| Space after text                                          | Commit once; target next neume with word boundary.                                                 |
| Underscore on an empty draft                              | Skip that neume, retaining the pending boundary.                                                   |
| Underscore after text or on a selected committed syllable | Commit/preserve current text, skip the following neume, target the one after it with continuation. |
| Underscore at an occupied target                          | Skip without editing; subsequent insertion defaults to word start.                                 |
| Enter / Save                                              | Commit and remain in Lyrics mode.                                                                  |
| Done                                                      | Resolve the draft, then exit.                                                                      |
| Escape                                                    | Cancel current draft and exit; earlier commits remain.                                             |
| Tab / Shift+Tab                                           | Native focus traversal without target navigation or commit.                                        |

Repeated minus/Space on an empty draft changes only its pending boundary. Skip
is also available as a visible action. Delimiter autorepeat never advances.
A new first syllable always starts a word. **Word boundary** controls allow
Starts word / Continues word correction; the first syllable is constrained.

Clicking another musical target commits a valid draft before navigation and
starts a new word by default. Reopening the same target preserves the draft.
Empty insertion creates nothing. A cleared existing edit preserves the original
with an announcement; deletion is explicit. Nonempty invalid text blocks score
navigation with feedback, without trapping native focus. Blur never commits or
discards; returning through Lyrics resumes the draft. Pasted whitespace or ASCII
entry delimiters is rejected, not split. Composition never triggers entry commands
or submission. Greek and accented text remain ordinary syllable text.

Sequential advancement pauses at existing anchors; it does not skip or overwrite
them automatically. Occupied targets require explicit Edit or Skip. Reaching the
end commits valid text and keeps Lyrics active with a pending boundary. Contextual
music insertion while waiting resumes at newly available music. Underscore can
retain an outstanding skip until enough neumes have been appended. No semantic
placeholders or unanchored syllables are created. Choosing a musical placement
tool resolves the draft and exits Lyrics; invalid drafts prevent that switch.

Dirty drafts whose target disappears, becomes occupied, or changes externally
enter recovery rather than disappearing. Select a free neume and **Retry at
selected neume**, or explicitly discard. Retry creates insertion intent; it never
silently updates unrelated lyrics. Input undo is browser-owned. Explicit semantic
Undo/Redo with a dirty draft offers Save / Discard / Cancel; invalid saves retain
the draft and prompt. Escape dismisses the history prompt without losing text.

The ordered lyric strip remains a roving focus group. Arrows/Home/End browse
without changing document or target; Enter/Space deliberately edits. Native Tab
traversal is preserved. Selected/focused buttons reveal only within the strip.

Anchor-reassignment UI is Stage 3; generated hyphens remain Stage 4.

Contextual insertion follows the selected note's owning neume or selected
whole neume. Without selection it appends. Pitch comes from the selected note,
selected neume's final note, or final document note, then the kind fallback.
Syllable selection supplies its anchor neume as reference.
Insertion preserves all anchors. Accepted toolbar insertion selects/focuses the
new first note and returns to Select. Graphical placement remains armed.

There is no explicit global semantic creation-cap check.

## Graphical placement and preview

### Explicit placement kinds

Placement tools are explicitly mapped to the graphical whitelist: Punctum,
Podatus, Clivis, Scandicus, Torculus, Climacus, and Porrectus. Select maps
to no graphical kind. Adding a semantic neume kind does not automatically
expose a placement tool; the graphical union, mapping, resolver, preview,
and tests must be updated deliberately.

### Pointer conversion and system hit testing

`ScoreSvg` converts browser client coordinates into score-absolute SVG
coordinates through the inverse of the score's painted client-from-SVG
transform. Invalid transforms or non-finite results produce no point.

That transform is the score's `getScreenCTM()`, corrected for CSS `zoom`
(issue #139). Event client coordinates, painting, client rects and hit
testing all include the effective zoom (`Element.currentCSSZoom`). Firefox's
`getScreenCTM()` keeps the correct translation but leaves the zoom out of the
linear part; Chromium's includes it. The two readings differ in mapped size
by exactly the zoom, so `paintedScreenMatrix`
(`src/editor/rendering/client-to-svg-point.ts`) compares the extent the
reported matrix gives the `viewBox` with the score's painted client box. When
the painted box is nearer to the zoomed extent, it scales the linear part by
the zoom and keeps the translation. This is exact for any affine ancestor
transform, including rotation and skew, under scrolling and nested zoom. Real
browser (page) zoom is not CSS zoom (`currentCSSZoom` is 1), so the reported
matrix is used unchanged, as it is in engines without `currentCSSZoom`.
Clef, division and neume placement share this conversion.

The canonical graphical resolver accepts a point only when it belongs to
exactly one rendered system, using each system's measured `y` and `height`
(Stage 11B systems can be taller than 220 units). Points in the 24-unit
vertical gap, outside the score, or outside the staff's horizontal placement
region are rejected. Placement works on first, middle, and final rendered
systems, including systems after an expanded one. Placement ghosts never
trigger reflow; a committed note may expand its system and move later ones,
while selection and focus follow stable IDs.

### Pitch snapping and contours

The hit system's bottom staff line is the pitch origin. The first pitch snaps
to the nearest staff step; an exact half-step tie snaps upward to the higher
`StaffPosition`. Current first-note graphical bounds are positions -1 through
7, inclusive.

With `p` as the snapped first pitch, the fixed contours are:

```text
Punctum:   [p]
Podatus:   [p, p + 1]
Clivis:    [p, p - 1]
Scandicus: [p, p + 1, p + 2]
Torculus:  [p, p + 1, p]
Climacus:  [p, p - 1, p - 2]
Porrectus: [p, p - 2, p - 1]
```

Toolbar insertion uses these same contours for all seven graphical kinds. For
empty music, the first-pitch fallback is position 3 for Clivis, Climacus and
Porrectus, and position 2 for Punctum, Podatus, Scandicus and Torculus.

These fixed shapes are a current interaction limitation, not a comprehensive
neume-entry system.

### Whole-neume boundaries

Horizontal placement exposes only boundaries around complete neumes. It uses
each neume's complete raw-bounds midpoint:

```text
point at or left of the neume midpoint → before
point strictly right of the midpoint → after
```

Compact notes inside a neume never expose internal insertion positions. The
system-local boundary is converted to a global semantic index with
`startNeumeIndex`, without lyric-group clamping.

### Caret and cursor ghost

Hover state stores only the score point. The resolver combines the current
semantic document, committed layout, graphical kind and point.
It snaps pitch and resolves the global whole-neume insertion boundary without lyric constraints. It does not simulate a new score layout.

The ID-free preview contains two distinct cues:

- A dashed vertical **caret** marks the resolved semantic boundary in committed
  layout. Between neumes it uses the midpoint of the previous painted right edge
  and following painted left edge. Before/after a system's notation it uses half
  the normal ink gap, clamped inside the staff; an empty system uses the first
  normal neume anchor. At a boundary shared by two systems, use the hovered
  system when it contains that boundary. Otherwise use the system containing
  the following semantic neume, or the final committed system at document end.
- A translucent blue **ghost** follows the pointer horizontally and shows the
  selected neume's actual contour at the snapped pitch on the hovered staff.
  The shared builder supplies its full geometry. Horizontal clamping keeps its
  painted bounds inside that staff with a 3-unit margin, without changing pitch,
  contour or scale. Ghost overlap with existing notation is intentional; a pale
  outline helps distinguish the ghost. It does not claim final engraved x/y.

The caret follows the unrestricted semantic insertion boundary on the hovered
system; lyric order never redirects placement to another system.

Both cues are pointer-inert, aria-hidden and unfocusable. Committed neumes,
lyrics, staff lines, accessible controls and their refs remain unchanged and
visible. The SVG viewBox and visible dimensions use only committed layout.
No system is added, removed, reserved or rearranged during hover. There is no
prospective scene or speculative score height.

On click, the reducer resolves its latest document and point with the same
measurement snapshot used by the displayed layout; then semantic
insertion and normal `layoutChant` apply spacing and whole-neume wrapping. The
new note's actual committed destination drives the existing postcommit focus
and minimal reveal. The tool stays active and hover clears. Preview/commit
accuracy means the same semantic boundary, snapped pitches and neume shape,
not the same absolute horizontal or system position. Shared ink construction
and [hit geometry](layout-and-rendering.md#rendering-and-accessibility) remain
unchanged.

### Lifecycle

Graphical placement is always persistent, with no repetition preference or
Insert/Place toggle.

- Activating neume K arms it and remembers K; switching kind clears hover.
  Activating the already armed kind is idempotent. None changes history.
- Pointer movement updates the ID-free preview; leaving clears it. Invalid
  points/transforms or rejected resolution never commit.
- Each success keeps the kind armed, selects the new first note, clears hover,
  and requests surface focus plus minimal destination reveal.
- Select or Escape outside text editing exits placement and clears hover while
  preserving selection and remembered kind. A second Escape can clear selection.
- Entering Lyrics switches to Select and clears hover without changing the remembered neume kind. Drafts and pending boundaries stay outside semantic history.
- Undo/Redo retains tool and remembered kind, clears hover, and reconciles stable
  selection and lyric entry. Removing all syllables never disables placement.
  History never focuses disabled notes while placing.

### Consecutive clicks and history

A second click at the same client coordinates is allowed with no pointer move
and no visible preview. Each click converts through the current screen transform
and is resolved anew against the reducer's latest document, measured layout and armed kind. The preview's cached insertion intent is never a
commit source. Clearing hover does not disable the click path.

Accepted clicks allocate fresh entity IDs, commit exactly one neume and one
history entry, and select that insertion's first note. The next click may resolve
to a different boundary, pitch, or system after reflow or scrolling; there is no
promise of append order. An invalid next resolution does nothing. Rapid events
use successive reducer states, so a render closure cannot overwrite preceding
edits. ID allocation occurs in event handling, not reducer replay.

Only `click` commits; pointer-down/up and `dblclick` add no commits. A double-click
may generate two click events and hence two insertions while persistent, but no
third insertion. Each insertion is separately undoable; repetition is not
a passage-level transaction, and a new edit after Undo clears the redo branch.

### Persistent status and event announcements

The active tool is derived from `activeTool` through the palette's pressed state.
The syllable strip shows ordinal and lyric text with pressed selected state.
Creation and editing share one native input with explicit intent. These are not live regions.

One initially empty, unfocusable polite atomic status region emits concise event
messages. A sequence-keyed child exposes a fresh mutation for identical messages.
Accepted reducer transitions announce, never pointer/render effects:

| Event                          | Message            |
| ------------------------------ | ------------------ |
| Activate/switch neume          | “Placing Podatus.” |
| Graphical/contextual insertion | “Punctum added.”   |
| Exit placement                 | “Select tool.”     |
| Undo/Redo while armed          | “Undo.” / “Redo.”  |

Focus browsing, hover/preview, lyric keystrokes, unchanged tool activation,
rejected clicks and no-op history stay silent. Native focus/selection states
provide their own accessibility feedback. Rapid polite events can be coalesced
by assistive technology; every rapid insertion is not guaranteed to be spoken.

Pure tests cover transitions, memory, insertion/history/preview invariants,
palette navigation and scroll calculations. Actual focus, native keyboard and
Tab order, pointer ownership, scrolling, accessible naming and status mutations
are separately verified in the browser. Spoken output requires a screen-reader
pass. See [testing](testing.md) and the linked verification record.

Selected engraved lyrics retain their ordinary ink and use a pale purple
background highlight contained within their horizontal text extent. Keyboard focus uses the labeled marker
described below; selection does not use a hyperlink-style underline.

## Focus and selection feedback

Browser focus and semantic selection remain independent, as they do for notes
and palette browsing. Tab/Shift+Tab never select lyrics, commit drafts, create
history entries, or change the active tool. A user can inspect another syllable
and return without losing the musical selection. Automatic synchronization
would make ordinary focus navigation change editing context or commit a draft.

Purple marks selection: neumes retain their dashed outline and lyrics use a
contained background highlight. Engraved-lyric keyboard
focus uses a blue caret below the syllable and a separate “Keyboard focus”
caption beneath it (both in the lyric row's bottom padding, clear of low
notes and the text), rather than another enclosing active box. The lyric panel names the currently focused
syllable and explains that Delete/Backspace deletes it and Enter edits it.
The selection summary names the selected syllable; **Edit selected syllable**
and **Delete selected syllable** keep acting on that selection. Their activation
moves browser focus to the button, so the engraved-lyric keyboard marker and
focused-target summary disappear. The last caption retains hidden, aria-hidden
layout space so that focus changes during pointer-down cannot shift a button
before pointer-up. Focus tracking is presentation-only and is
never used to retarget editing commands.

Delete/Backspace on an engraved lyric continues to use the event target's stable
syllable ID, even when another entity is selected. Typing replacement and
continuation still require explicit selection; Enter/double-click still opens
cursor editing. Native text-input keys and Space-as-word-boundary are unchanged.

## Keyboard command scope

Focus and selection have different roles; neither universally overrides the
other. Tab/Shift+Tab is focus browsing only. Explicit element-local commands use
the focused control's stable ID; commands defined on selection retain selection
semantics. A command must not silently fall back from a focused score entity to
a different selected entity. Selection requirements still authorize particular
edits; focus alone does not authorize every operation.

| Command/context                            | Target rule                                                                                                                          |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| L on a focused note                        | Insert at its owning neume, or cursor-edit the syllable anchored there.                                                              |
| L on a focused engraved syllable           | Cursor-edit that syllable, independent of selection.                                                                                 |
| Lyric Enter / Delete / Backspace           | Edit/delete that focused lyric, as already defined.                                                                                  |
| Lyric replacement / continuation           | Require the focused lyric itself to be selected.                                                                                     |
| Note pitch arrows / note or neume deletion | Require selection of the focused note or its owning whole neume; otherwise do nothing. Do not redirect to a different selection.     |
| S / J on a note                            | Split before, or merge with the previous group from, the focused note only while that note itself is selected; otherwise do nothing. |
| Contextual Insert / I                      | Selection-based insertion, with the existing end-of-document fallback.                                                               |
| T / palette activation                     | Navigate to the remembered tool / activate the focused palette button.                                                               |
| Undo / Redo                                | Document history, resolving dirty drafts first.                                                                                      |
| Ctrl/Cmd+C, Ctrl/Cmd+V in the editor       | Copy the selected whole neume/passage; paste after the selection or at the end. Native text targets keep the browser clipboard.      |

Unmodified L is reserved for Lyrics activation on score controls, including a
selected engraved lyric. Shift+L can still begin uppercase replacement; native
inputs keep ordinary letter input. Explicit L on a focused lyric or a note whose
neume anchors a syllable opens existing text with a normal cursor, just like
Enter/double-click, without selecting all or replacing text. Sequential entry
with minus, Space, or underscore still pauses at occupied anchors. It
preserves the semantic selection and existing content/history. If a lyric draft
is already open elsewhere, this explicit activation follows the existing
commit-on-navigation policy: commit valid text, preserve invalid text and block
navigation, and never discard a draft silently. Reinvoking it at the same target
keeps the draft. A missing focused ID is a no-op, not a selection fallback.

The visible Lyrics button remains selection/context-based activation or draft
resumption. Activation from the score surface without an entity retains its
existing selection/first-neume fallback. This change does not redesign I/T, note
editing, native input keys, or lyric Space-as-word-boundary behavior.

### Keyboard event precedence

This table is the authoritative map of which listener owns a key, in the order
the browser delivers a `keydown`. React 19 attaches its handlers to the root
container and to portal containers (`document.body` for the portaled
`NoteContextToolbar` and `AccidentalContextToolbar`). Both lie between
`document` and the target, so every React handler (`<main>` capture and
component-local) runs after the document capture listener and before the
document bubble listener. React events from the portaled toolbars still
propagate through their React ancestors, including the `<main>` capture handler.
DOM checks, such as the clipboard scope, see a target outside `.chant-editor`.
An owner that calls `stopPropagation` hides the key from every later layer. An
owner that only calls `preventDefault` lets it continue, but the document bubble
listener ignores `defaultPrevented` keys.

The editor's own decisions are pure classifiers in
`src/editor/interaction/editor-shortcuts.ts`, one per listener. The listeners in
`ChantEditor` keep the phase, `preventDefault`/`stopPropagation`, DOM reads,
focus and dispatch. Component-local handlers keep their own rules.

| Order | Layer and owner                                                      | Keys it owns                                                                                                                                                                                                                    | Propagation                                                                                                     | Why it sits here                                                                                                           |
| ----- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1     | Window capture, `PlaybackControls` (only while its options are open) | Escape closes the options                                                                                                                                                                                                       | `preventDefault` + `stopImmediatePropagation`                                                                   | Dismissing a popover must do nothing else.                                                                                 |
| 2     | Document capture, `ChantEditor` (`getPendingTransactionCancel`)      | Escape cancels a pending accidental placement, otherwise a clef transaction                                                                                                                                                     | `preventDefault` + `stopPropagation`                                                                            | A pending transaction must be abandonable from anywhere, including a lyric input or a control that would handle Escape.    |
| 3     | `<main>` React capture, `ChantEditor` (`getLyricMoveKeyIntent`)      | During a lyric move: Escape cancels, Left/Right browse, Enter on the score commits                                                                                                                                              | `preventDefault` + `stopPropagation`, also for held repeats (which do not dispatch)                             | The move must win over note, lyric and clef arrows and Enter beneath it. Enter on its own buttons keeps native activation. |
| 4     | Focused Note entry score and handoff input                           | L opens Lyrics, Shift+L opens the chooser. While choosing, Left/Right browses, Enter confirms and Escape cancels. Ctrl/Cmd+Enter in the handoff input saves and returns.                                                        | `preventDefault` for owned keys. Held activation keys and composition produce no edit.                          | A score key acts on the active group or highlighted candidate. The handoff chord acts only in its lyric input.             |
| 4     | Component-local React handlers (target first, then ancestors)        | The focused control's keys, for example note, lyric, clef and division keys, `ScoreSvg` clef-placement arrows, the lyric input's Enter/Escape, the title input's Enter/Escape and the contextual toolbars' Escape and Undo/Redo | Usually `preventDefault` + `stopPropagation`. `NotationPalette` and syllable-strip arrows only `preventDefault` | An element-local command uses the focused control's ID (see the command scope table above).                                |
| 5     | Document bubble, `ChantEditor` (`getDocumentShortcut`)               | In order: Ctrl/Cmd+C/V, L, I/T, Escape fallback, Undo/Redo                                                                                                                                                                      | `preventDefault` only                                                                                           | Editor-wide shortcuts apply only when nothing nearer claimed the key, and never in editable targets.                       |

The `NoteContextToolbar` and `AccidentalContextToolbar` surfaces, and the
`NeumeFamilyMenu` list, stop propagation of every key so that notation
shortcuts cannot reach the music behind them.

Shared-key resolution, first owner wins:

| Key                    | Owner by mode                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Escape                 | Playback options open, whatever has focus → close them (1). Accidental placement → cancel it (2). Clef transaction → cancel it (2). Lyric move, focus anywhere in `<main>` → cancel the move (3). Note entry score while choosing an anchor → cancel the chooser (4). Focus in the lyric panel with a pending history choice → cancel the choice (4). Focus in the lyric input → cancel the draft (4). Focus in the title input → cancel the title edit (4). Focus in the open neume family menu → close it (4). Focus in the note toolbar → close it and return focus to the note (4). Focus in the accidental properties → clear the selection and return focus to the accidental (4). Otherwise (5): clef placement → Select, even with lyrics open; open lyric entry → cancel it; other placement → Select; else clear the selection. |
| Enter                  | Lyric move with score focus → commit (3). Focused Note entry score → place a pitch (insert one at the boundary while inserting; Shift+Enter is refused there) or confirm the chosen lyric anchor (4). Otherwise the focused control (4), or native activation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Left/Right             | Lyric move → browse (3). Accidental placement on a note → move between eligible notes (4). Clef or Note entry on the score → choose a slot, move the insertion boundary within its group while inserting, or browse groups while choosing a lyric anchor (4). Shift+Left/Right on a note → extend the selection (4). Palette → move between tools (4). Existing-syllable strip → move between syllables (4).                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Ctrl/Cmd+Z, Ctrl+Y     | Focus in a contextual toolbar → its history callback (4), also from its own selects, without checking availability; Y or Shift redoes, including Cmd+Y. Otherwise (5), only when history is available: Ctrl/Cmd+Shift+Z or Ctrl+Y redoes, Cmd+Y does not, and editable targets keep native undo. Held repeats repeat in both.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Ctrl/Cmd+C, Ctrl/Cmd+V | Document bubble (5) inside the clipboard scope. A held repeat is claimed but not repeated. A native text selection keeps native copy. Editable targets and targets outside the editor keep the browser clipboard.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| S, J                   | Focused, selected note (4): split before the note, merge its group with the previous one. Unmodified, nonrepeating; inside the note properties panel and in editable targets they reach no shortcut. See [structural editing](#structural-editing-split-and-merge).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| L, I, T                | Note entry score (4): L opens Lyrics, Shift+L chooses the anchor, and I is unavailable. Document bubble (5): L on the score outside placement and I/T on the score or a `[data-notation-shortcuts]` region use unmodified nonrepeating keys. A focused lyric's own handler declines L so this layer receives it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

The playback listener and all three `ChantEditor` listeners decline composing
keys. Only the document bubble listener checks `defaultPrevented` and editable
targets, so layers 2 and 3 also act inside inputs. With Escape, layers 1, 2
and 5 accept Shift and held repeats, and layers 2 and 5 dispatch again on each
repeat. Layer 3 accepts Shift and claims held repeats without dispatching.
The document-level L, I and T shortcuts reject Shift and repeats.

To change what Escape does in a particular mode, find the mode's row above,
then change that listener's classifier (layers 2, 3 and 5) or component
handler (layer 4).

## Lyric anchor correction

Select an engraved syllable and choose **Move syllable**. The action is also
available while editing an existing syllable. Activation resolves the current
draft through the continuous-entry navigation policy: valid text commits first,
empty/unchanged text creates no edit, cleared existing text preserves its original,
and invalid or stale/recovery drafts block activation without losing text.

The session reducer owns a temporary reassignment with the moving syllable ID,
previewed neume ID and preceding resolved Lyrics context. It selects the moving
syllable and initially focuses its current anchor's first note. The panel names
the syllable, current anchor and preview. Green dashed score outlines identify
legal destinations; a solid blue outline identifies the preview. Captions and
accessible note labels distinguish legal destinations, the current anchor and
unavailable targets. Legal targets are derived from the open interval between
neighboring anchors, excluding occupied/current anchors. The pure reassignment
command remains authoritative at commit.

Clicking anywhere in a legal destination's highlighted rectangle immediately
commits, with no confirmation
step. Previous/Next destination and Left/Right browse legal neumes in semantic
order without wrapping or changing selection. Browsing requests focus/reveal on
the candidate's first note across systems. Enter on the score or **Move here**
commits the preview. Tab/Shift+Tab remain native focus traversal and do not change
the preview or selection. Escape or **Cancel move** restores the preceding
resolved Lyrics context and the preceding semantic selection (reconciled by ID),
focusing that restored selection without changing the anchor or history. Successful moves
retain syllable identity and selection, resume that context, and focus/reveal the
moved engraved syllable. An already-resolved draft remains resolved on cancellation;
its preceding text commit, if any, remains independently undoable.

Current-anchor, occupied, crossing and missing targets create no semantic edit
and announce the reason while leaving the move recoverable. Unrelated music,
lyric and history actions are suspended until commit/cancel; toolbar controls
are disabled. Enter, L and double-click retain their normal text-editing roles
outside reassignment. Moving lyrics changes no engraving/wrapping policy.

The restored Lyrics target can differ from semantic selection, for example after
pressing L on another focused syllable. The panel names the Lyrics target
separately from the purple selection cue. **Edit selected syllable** and
**Delete selected syllable** always send the semantic selection's explicit ID;
engraved keyboard actions continue to send their focused target's ID. Starting a
move from a draft does not turn the resolved workflow target into selection on
cancel. Enter confirms only with score focus; Keyboard help retains native Enter
activation. Lyrics activation focuses its primary action before considering
fallback controls such as Move syllable.

## Stage 4A language and alignment controls

The always-visible **Lyric language** select edits the document, independently
of selection or the Lyrics target. Latin is explicit for new chants. Changing
language preserves any dirty text draft and its target; history navigation
continues to require draft resolution.

**Alignment for selected syllable** identifies the exact selected target and
never retargets on Tab/focus. Choose Automatic or Manual; native Segment start
and Segment end selects choose contiguous graphemes by keyboard or pointer.
Manual initially selects the whole syllable, then each range choice is one
history action. Reset to automatic uses the current document language. Save
or cancel a text draft before changing its alignment. The control explains
that any text change resets an override, recoverable with text undo.

## Stage 4B measured reflow and overflow

Graphical placement actions carry the displayed text-measurement snapshot outside
semantic history. The reducer calls `layoutChant` with that snapshot on its latest
document, serializing rapid clicks without a music-only retargeting step. Hover,
caret, hit regions and click resolution therefore use the same geometry policy.
Text, boundary, language and manual-alignment edits rederive layout without extra
history entries. Pending/missing metrics use the same provisional music-only
fallback in the renderer and reducer.

Exceptional oversized lyrics use the locally scrollable score viewport described
in [layout and rendering](layout-and-rendering.md#lyric-clearances-and-oversized-canvas-stage-4b).
Tab reaches its named region; native horizontal arrow keys scroll it. The inverse
SVG screen CTM handles negative origins and horizontal scroll when placing on
any system. Editor controls stay outside that scroller. Focus reveal scrolls
clipped destinations locally, and measurement-driven reparenting restores the
focused semantic ID independently of selection. The local ghost continues to
show current-system intent, without simulating hypothetical reflow.

## Stage 4C compact pointer ownership

Under [Accepted ADR 0011](adrs/0011-word-aware-chant-engraving.md), compact
same-word neumes use layout-derived horizontal ownership clips. The midpoint
between adjacent ink bounds clips external note padding and lyric reassignment
destinations, preserving internal constituent contours and every visible ink
edge. Decorative hyphens never receive pointer events or focus. Graphical
insertion and caret/ghost feedback continue using the committed measured layout;
there is no second word-spacing authority in event handlers. See the
[layout guide](layout-and-rendering.md#stage-4c-word-composition)
for geometry, reservation and fallback policy.

## Sticky editing tools

Document controls, initial clef and lyric language scroll normally. The notation
palette, Quilisma figure with the playback controls, and Lyrics/Insert/Undo/Redo
remain in one opaque CSS sticky region in the page scroll. At viewport heights of 600px or less it
returns to normal flow; it also does so when its measured height exceeds half
the viewport (including wrapped or zoomed tools). Measured occupied toolbar bounds constrain score reveal
and note/accidental contextual panels; no engraving or semantic state changes.
Pitch handling and selected division/clef editing remain outside this region.
The modal clef confirmation (pitch preservation or accidental removal) paints,
with its backdrop, above this region and every other positioned editor panel,
so its buttons receive native pointer presses wherever it overlaps the tools
(issue #140).
`EditorStickyToolbar` owns the region and its `data-too-tall` ResizeObserver;
the palette and action bar are its children.

The note and accidental panels measure their target, the visible viewport and
the occupied toolbar bounds in client pixels. Under CSS `zoom` those are
scaled, while the fixed panel's inline position and its scroll/offset
metrics are in its own CSS pixels. `positionZoomedNoteToolbar` divides the
client inputs by the panel's `Element.currentCSSZoom` before applying the
unchanged `positionNoteToolbar` policy, so the result is scaled exactly once
(issue #112). Real browser zoom and engines without `currentCSSZoom` use
factor 1, the unconverted placement. Score reveal makes the matching
conversion; see the [CSS zoom note](playback.md#follow-scrolling).

## Stage 5B division controls

The palette Division split button follows the clef tools. Its primary arms
Minima; its menu immediately arms Minima, Minor, Maior or Finalis using the
shared family menu keyboard, focus and dismissal lifecycle. Both primary and
menu activation remember the armed division for the next menu opening; this
does not change the remembered neume. Changing the
variant while armed changes the ghost.
Hover shows a semantic-slot caret and shared division ink; click inserts one
atomic edit and leaves placement armed. Escape returns to Select. Division tools
do not change the remembered neume kind or add an unmodified shortcut. I/T and
neume palette roving remain available under their existing scope and guards.

In Select, click or Enter/Space selects a division by stable ID. Native Tab moves
focus independently of selection; the division has a blue selected cue and a
purple dashed focus cue. Delete/Backspace intentionally removes the focused
bar even if another entity is selected, with repeat/composition/modifier guards.
The Divisions group names the most recently focused division (while controls are
used), otherwise the selected division. It offers kind replacement, deletion,
and explicit Insert remembered neume before/after division buttons. These name
real semantic slots, including between adjacent bars and at score edges. I on a
selected/focused division announces the explicit side choices instead of choosing
an implicit side. Contextual I after a selected neume inserts immediately after
that neume, before any following punctuation. No numeric occupied boundary is
silently rejected or converted to an arbitrary side.

Divisions preserve identity through kind changes and layout reparenting. Surviving
focus targets are restored on reflow/history; deletion clears a removed selection
and returns focus to Select. Undo restores semantic content without rewinding
transient selection. Division edits preserve dirty lyric drafts; arming placement
uses the established commit-on-mode-change policy and refuses unresolved invalid
or recovery drafts. Pending history and lyric-move modes keep their existing
exclusive ownership. Division tools have no implicit lyric delimiter meaning.

All four kinds can occur at any legal musical boundary, including within a
single syllable's melisma. There is no word-splitting, placement warning or
linguistic validation attached to a division kind.

## Initial clef controls (Stage 6A)

The always-visible **Initial clef** group offers explicitly labeled **Clef type**
(C/do or F/fa) and **Staff line** (1–4, bottom to top) native selects.
Each change preserves melody in the initial governing passage and records one semantic
history entry. Controls keep native focus, preserve active placement tools and
remembered neume kind, and leave dirty lyric drafts intact. They are disabled
during pending history resolution, lyric reassignment and clef transactions.

In Select mode the required first-system clef is a singleton focusable button. Click or
Enter/Space selects it. Tab focus alone does not select. Arrow Up/Down on the
focused clef moves its reference line one legal line; at lines 1/4 the outward
arrow makes no edit. Modifier chords, repeat and composition do not edit it.
Blue selection and a purple dashed keyboard-focus cue are independent. Escape
clears selection through the existing handler (or resolves the active lyric
context first). Delete never removes the required clef. Later-system copies
are decorative repetitions of the effective incoming clef, unless an authored
clef occupies the leading position; authored changes remain independent controls. The score summary and control label name type and line.

While placement is active the clef target is disabled, removed from Tab order
and pointer-inert; the score surface retains placement ownership. Leaving
placement can restore clef focus through the singleton focus request. The first
clef stays in its first-system DOM group through musical reflow, so normal clef
edits and history retain browser focus. Horizontal clef dragging is excluded.

## Mid-score clef placement and contextual editing (Stage 6B)

**C clef** and **F clef** are persistent placement tools in the main notation
palette. They share pressed states, roving Arrow/Home/End navigation and native
Enter/Space activation with neume tools. They do not change the remembered
neume kind: I continues to insert that neume. The required initial clef remains
a separate control.

Hovering a valid staff shows the approved translucent C/F silhouette at a
measured score slot, with the existing caret. Height snaps to the nearest staff
line, bottom 1 through top 4; exact half-line ties go upward. The hit band extends
half a staff space beyond the outer lines. Outside that band (or the extended
staff's horizontal bounds), neither preview nor click is accepted. Hover never
changes the document, lyrics, wrapping or history. Both hover and click use
`resolveGraphicalClefPlacement`; click resolves again against the latest document
and displayed font snapshot in the reducer.

A compact **Pitch handling** radio group appears near the toolbar while placing
a clef, selecting an authored clef, or editing its draft.
**Keep pitches (move existing notes)** is selected at initialization: existing
noteheads shift to retain their interpreted pitches. **Keep note positions
(change pitches)** leaves noteheads in place and changes their interpreted
pitches. This session-only option persists across placements and C/F tool
switches, Select mode and staged edits; it is outside the document and history
and may reset on refresh. Changing it never edits music. It is available during
a draft but disabled during deletion confirmation.

Click applies the selected behavior immediately as one undoable edit, even when
existing notes are affected. No insertion confirmation or Apply step appears.
Trailing/redundant clefs commit under either choice. Unsafe arithmetic rejects
without music/history mutation or fallback; a nearby accessible status explains
how to choose another mode and retry. The tool stays armed, successful placement
clears hover and returns focus to the score. Double-click continuation events
and repeated keyboard activation are ignored. Escape returns to Select.

For keyboard-only insertion, choose C/F in the palette, choose the insertion
behavior, then Tab to **Place clef
with keyboard** and activate it (or focus the score and use an arrow). Left/Right
visits explicit semantic boundaries; Home/End visits the score edges; Up/Down
chooses lines 1–4; Enter/Space inserts with exactly the same pitch/history rules.
The live announcement describes the line and neighboring item; the caret and
ghost reveal the current target. A shared break boundary uses its continuation
system copy. A stale keyboard target rejects rather than silently retargeting.
Pointer motion takes over from keyboard placement; switching tools clears both
preview sources. Keyboard cursor, hover and tools live only in session state.

Clef arming retains a lyric draft without saving or discarding it. Hover, rejected
placement and Escape preserve that draft, anchor and redo branch; successful
insertion preserves the draft and starts a new history branch. Switching to a
neume/division tool still follows their established commit-on-mode-change policy.
Escape from an armed clef returns to Select before acting on a lyric draft.
A document capture handler gives pending existing-clef cancellation precedence
even if focus leaves the draft or deletion prompt for an editable lyric field.

In Select, click or Enter/Space selects an authored clef by stable ID. A compact
**Selected clef** group beside the score offers Edit, Delete and explicit
remembered-neume insertion on either side; there is no global clef picker or
full-score boundary dropdown. I on a focused/selected clef announces those side
controls. Selecting does not itself start an edit.

**Edit clef change** opens a compact contextual C/F + line draft and focuses its
controls. In Select, Up/Down on a focused authored clef instead starts that same
draft **and moves it one staff line on the first press**. Subsequent presses
continue from the current draft, retaining focus on the stable in-score clef
and updating the preview and contextual line control. The active target remains
keyboard-enabled while competing score controls are disabled. Bounds 1/4 stop
movement without wrapping; an outward first press does not open a draft.
Left/Right neither move nor reanchor an existing clef. Keyboard insertion's
separate slot navigation and initial-clef arrows remain unchanged.

The draft has explicit **Apply clef change** / **Cancel clef change** controls;
Tab/Shift+Tab reaches them and the shared pitch mode. Enter/Space on the in-score
draft target does not Apply, and Delete cannot remove it during a pending edit.
Repeated arrow/control changes remain transient. Where the draft glyph fits safely
between committed ink and staff bounds, an inert purple overlay previews it in
place; the original geometry remains committed and its ink fades. No music or
custos is provisionally transposed or reflowed. Apply compares the final draft
with the original snapshot and uses the currently selected shared pitch mode
immediately, committing one history entry without a preservation popup. Unsafe
Keep pitches leaves the draft pending with an accessible nonmodal error beside
the editor. Switch to Keep note positions or revise the draft and retry Apply;
there is no silent fallback. No-op/Cancel preserves exact music, history, redo
and lyric drafts. The chosen tool option persists even after Cancel. This
retains amended ADR 0015's staged editing contract.

Delete/Backspace or Delete removes an authored clef immediately when pitches are
unaffected, otherwise asking its separate conditional Preserve melody / Preserve noteheads
choice. The shared pitch mode does not decide deletion. Commit selects
and reveals the surviving ID; deletion focuses Select. Edit cancellation retains
the preceding selection and returns focus to the edited glyph. Placement returns
focus to the score, revealing the actual inserted glyph after reflow. Tab focus
alone never selects. Decorative system repetitions, ghosts, draft overlays and
custodes remain noninteractive. Relocation requires delete/reinsert; no existing
clef has horizontal dragging or slot movement.

## Document controls (Stage 7A)

A compact header above the score presents the chant title as its single visible
heading, with New / Import / Export as secondary actions on the right. It wraps
at narrow widths. Activate the title to edit; Enter or blur commits one semantic
history/autosave change, Escape cancels. Enter/Escape return focus to the heading
button, while blur keeps the user's next focus target. IME composition Enter
never commits. A title draft is not saved until accepted, and its status says so.
Document actions also commit a pending title before acting. Empty titles use a
visible “Untitled chant” affordance and the fallback export filename.

Normal feedback reads “Saved locally”; errors, conflicts and unsaved states
remain visible and actionable. **About local saving** expands the permanent
storage/backup explanation through a native accessible disclosure.
Dirty/recovery lyric drafts, pending history prompts, lyric moves and staged
clef transactions disable these controls with an explanation. Finish or cancel
the existing edit first. New/import confirm replacement; cancellation and file
errors preserve the active session. Accepted replacement resets history,
selection, tools and drafts, plus palette presentation memory (see
[palette ownership](#palette-and-action-bar-ownership)). Export names the committed snapshot explicitly.
Recovery and conflicting-cache operations also require explicit confirmation;
see [persistence](persistence.md) for their authoritative workflow and limitations.

## Playback controls

A **Playback** group sits at the end of the sticky toolbar's Quilisma figure
row, after the notation palette and before the action bar in both visual and
focus order. It holds a **Play/Stop toggle**, a **Playback options** button,
a start hint and a polite status (`role="status"`). It is not a palette tool and takes no
part in the palette's roving focus. That row already had unused width at
every size, so the toolbar keeps its height.

- **Toggle:** one button whose name and icon switch between Play and Stop, so
  keyboard focus stays on it when playback starts or ends. It uses
  `aria-disabled` when the score is empty or unplayable; the status and
  tooltip say why.
- **Play starts at the selection.** A selected note (even mid-neume), a
  neume, a neume range (its earliest neume) or an anchored lyric syllable
  starts playback there. Any other selection starts at the beginning.
- **Announcements:** the live status carries playback state only (starting,
  playing, failure, unplayable score), so selecting and editing never trigger
  announcements. When a start applies, a separate, non-live hint reads
  "Plays from the selection". It is part of the toggle's `aria-describedby`,
  so it is read with the toggle, and it is visible at wide widths.
- **Playback options** (a disclosure, `aria-expanded`): "Play from beginning",
  which ignores the selection, and a Speed radio group (0.5×, 0.75×, 1×,
  1.25×, 1.5×). While playing, Play from beginning is inert and the speed
  choice is disabled with "Change the speed after Stop". The speed shows on
  the button at wide widths and is always part of its accessible name
  ("Playback options, speed 1×").
- **Dismissing the options** follows the `NeumeFamilyMenu` contract:
  - A press on the score only closes them, keeping focus. It selects,
    places or edits nothing, even with a placement tool armed.
  - A press on another control closes them and that control acts as usual.
  - Focus leaving them (Tab, Shift+Tab) closes them.
  - Escape closes them and returns focus to their button. It is handled in
    the window capture phase while they are open, so it closes only the
    options: a pending clef draft, accidental placement, lyric move or the
    selection is left as it was, and the next Escape reaches the editor as
    usual.
- **Wide layouts (above 48rem):** icons with text, the speed, the visible
  hint and status.
- **Narrow layouts:** 32px icon-only buttons with visually hidden names. The
  hint and status are visually hidden (the status is still announced), and the toggle is outlined in blue
  while playing. A failure message is shown visibly, and only then may the
  row wrap.
- **Height:**
  - The 32px buttons extend into the row's existing vertical margins.
  - The label never wraps beside them; on unusually wide fonts the select
    gives up a few pixels instead.
  - The options panel floats below the button (above it when pinned), so it
    never adds height.
  - Measured against `master` in Chromium and Firefox at eight widths from
    1440 to 320px, the toolbar height is identical (see the
    [verification record](verification/audio-playback/README.md)).
- **Non-sticky fallback:** when the toolbar's existing safeguards stop it
  sticking (taller than half the viewport, or a viewport 600px or shorter) and
  the controls scroll out of view during playback, the same group pins to the
  viewport's bottom-right corner, below dialogs and contextual panels. Its slot
  keeps its size, so nothing reflows. The slot counts as out of view when less
  than 99% of it is visible, judged by the latest observation when the
  browser reports several at once. Follow scrolling keeps the sounding
  note clear of the pinned group where it covers the note's columns.

No keyboard shortcuts are added, and the group carries no
`data-notation-shortcuts`, so notation shortcuts do not fire from it.

**Follow-along.** During playback the sounding note shows a translucent halo
on its notehead. The cue:

- coexists with, and stays distinct from, the selection outline, focus ring
  and caret;
- takes no pointer events and has no role or ARIA state;
- never focuses, selects or edits anything.

The page and the score viewport scroll just enough to keep the sounding note
in view below the sticky toolbar, across systems and sideways. If the reader
scrolls away, following pauses until the sounding note is visible again.
Selecting something else during playback changes the editing selection only;
the audio does not move.

Playback is not an editing command and does not touch history or the session.
Any change of the current document, including undo/redo and replacement, stops
it and clears the cue. Playback stays available during lyric entry and other
pending edits. See [playback](playback.md) for the interpretation, timing and
lifecycle.

## Selected note modifiers (Stage 8A)

The selected note’s contextual properties group is the primary editor for its
form and rhythmic signs. No permanent duplicate inspector sits above the score.
Its fixed overlay leaves score layout unchanged on selection/deselection. The
target names the selected note and owning neume; mora scope belongs to that neume.

**Mora scope** choices are None/Sole note for Punctum; None/First note/Second
note/Both notes for Podatus and Clivis; None/Final note/Final two notes for the
four three-note kinds. Final two is one atomic undoable edit affecting two
notes. No individual-note double option exists. **Horizontal episema** remains
Off/On on the selected note, independent of mora scope. Native select keyboard
behavior and focus are retained; pending workflow and placement guards apply.
Selecting a note does not itself edit or save anything. Score note accessible
labels describe mora presence, pair participation and horizontal episema.

## Authored forms and placement (Stage 8B)

Virga and Punctum inclinatum join the existing roving palette. One Quilisma
button uses the compact **Quilisma figure** selector (Podatus/Scandicus), available
before clicking the score; changing that selector arms the chosen figure.
A staff click commits the full snapped contour and authored form in one action,
with a matching ghost and no popup. Tools persist during pointer placement;
I inserts the remembered kind and form, and T returns to its palette button.
The figure choice is transient and resets with a new session, like other tools.

The contextual note properties group includes **Form**, separate from Mora scope
and the episema controls. It offers default/Virga/Inclinatum on Punctum,
default/Quilisma on lower Podatus or middle Scandicus, and a disabled default-only
control elsewhere. Fixed widths keep selection from moving the score. Placement
and pending-workflow guards apply. Accessible note names include authored forms.
Undo/redo and immediate refresh preserve accepted edits and independent signs.

## Selected vertical episema (Stage 8C)

The contextual group includes an independent native **Vertical episema**
Off/On select for the selected note, on all seven neume kinds and supported
forms. It shares the existing placement/pending-workflow guards and fixed
control widths; selection changes do not mount or remove controls. Native Tab
reaches it after Horizontal episema. Accessible note names announce the sign.
This authors notation only; manual Above/Below and automatic rhythmic counting
remain deferred. Each accepted change has one Undo/Redo step.

## Consolidated nearby note properties (Stage 8C owner feedback)

The owner superseded the earlier duplicate-inspector instruction in
[PR #67’s later feedback](https://github.com/OceanOSdev/gregorian-chant-editor/pull/67#issuecomment-6740779436).
In Select mode the contextual **Selected note properties** group is the sole
primary note-property editor: Form, Mora scope, Horizontal episema and Vertical
episema. Every value comes from the committed note/neume and uses the existing
`updateNoteForm`, `updateMoraScope` and `updateNoteModifiers` callbacks. The former
**Selected note form and modifiers** fieldset and its CSS are removed.

Form offers exactly `allowedNoteForms` plus Default. Unsupported constituent
roles show a disabled Default with “No alternate form for this note.” For a
group with no figure (CN-5B-5), every control reads the unnamed rows of the
same tables (`allowedNoteForms(null, …)`, `groupMoraChoices`): Form is a
disabled Default, Mora scope offers None and Final note, both episemata are
available on every note, and no liquescence control appears. One help line,
“This 7-note group has no alternate note forms or liquescence, and a mora may
mark only its final note.”, describes Form and Mora scope. It says what the
group offers, never that its notation is unsupported. Rejected
form-constrained deletion reopens the panel with the existing error beside the
controls, preserving the unchanged note/history. There is no new form rule.

The HTML panel is portaled outside the SVG and score scroller with fixed viewport
positioning, so it consumes no layout space and cannot be clipped by the SVG.
It follows semantic/font reflow, window and nested scrolling, resize and visual
viewport changes. It prefers above, then below or spare side room. Short
viewports scroll within the panel, and narrow controls wrap. It stays outside
the selected note’s bounds; offscreen notes hide it unless controls hold focus.

Selection leaves score focus in place. Tab from the selected note opens or
reopens the first enabled field: Form when authorable, otherwise Mora scope.
Tab continues through the remaining enabled fields (Written accidental on a
B, Mora scope, both episemata, and Appearance where the figure has one), the
Group row (split and merge when present, then Insert note before and Insert
note after; [structural editing](#structural-editing-split-and-merge)), and
Close; Shift+Tab from
the first field returns to the note. Tab from Close continues to the next score
control when present. Escape/Close preserves committed edits and returns focus
to the same note. Reselecting also reopens it. Successful Lyrics activation,
from a selection or the Note entry handoff, closes the panel without moving
focus from the lyric control or changing the selection. Leaving Lyrics does not
reopen it; activating the note again or Tab does. Keyboard reopening reveals an
offscreen focused note before focusing properties, so removing the inspector
adds no dependency on scrolling to a distant fallback form.

Native select keys retain their behavior; insertion, delete and pitch shortcuts
do not escape the panel. Ctrl/Cmd+Z and Redo use existing semantic history.
Placement and pending history/lyric-move/clef workflows retain their guards.
Only browser presentation state is added; semantics, history and native v4 are
unchanged. ADR 0020 is Accepted (owner-approved 2026-11-10). See [current owner-feedback verification](verification/vertical-episemata/consolidation-and-weight.md).

## Structural editing: split and merge

The [structural editing controls plan](plans/structural-editing-controls.md)
(PR 1) exposes the existing `splitNeumeResult` and `mergeNeumesResult`
through one selected note and the boundary just before it. PR 2 adds
mid-group insertion through Note entry
([below](#structural-editing-mid-group-insertion)).

**Group row.** Selected note properties, and only that single-note panel,
end with a **Group** row before Close:

- **Split group before note N**, unless the note is its group's first;
- **Merge with previous group**, whenever the note's group has a previous
  group, from any of its notes;
- **Insert note before** and **Insert note after**, always
  ([mid-group insertion](#structural-editing-mid-group-insertion)).

An interior note of a later group shows both Split and Merge; a group's
first note shows only Merge; the first group's interior notes show only
Split; the first note of the first group shows neither, only the insertion
buttons. Selected neume properties has no Group row.

**Availability is the command.** Each present button is enabled exactly when
its command, dry-run on the current document, accepts
(`state/structural-edit-availability.ts`). The result is memoized on the
immutable document object and the selected note, so hover, focus and
unrelated renders reuse it. A refused operation's button stays present and
focusable with `aria-disabled`, its reason as its description and a help
line; activating it changes nothing and shows the reason in the panel's
`role="alert"`. The controls read no activation switch: in production they
act wherever every resulting group is a named figure, and with open groups
enabled, on unnamed groups within the technical limit.

**Commit.** Every activation dispatches the operands it was shown (note,
group, previous group, a fresh right-group ID). The reducer acts only in
ordinary Select mode, outside lyric entry, a lyric move, a pending history
choice, a clef transaction and accidental placement, and only while that
note is still the selection in that group with that previous group; then it
runs the command again. A stale request is refused with a general message;
in an incompatible mode it is ignored. Each success is one history entry: the
selected note keeps its selection and receives focus (restored by ID across
reflow), and the result is announced, for example "Group split into punctum
and clivis." or "Groups merged into torculus.". Split, then Merge with
previous group from the same still-selected note, restores the document.

**Boundary caret.** While Split has hover or focus, or both, a dashed caret
marks the gap before the note in committed layout; it hides only when the
button has neither. The Split button owns that state, so the caret ends with
the button: closing the panel, changing the selection or mode, or a split,
merge or undo that removes or remounts Split ends it, and only a new focus or
hover brings it back. It is decorative: pointer-inert and `aria-hidden`.

**S and J.** On a focused note that is itself selected, unmodified S splits
before it and J merges its group with the previous one, with the same
availability and messages. A held key acts once. A focused note that is not
selected does nothing. S on a first note says "This is the first note of its
group, so there is nothing to split before it."; J without a previous group
says "This group has no previous group to merge with."; neither falls back to
the other operation. A shortcut's refusal appears in the panel's alert when
the panel is open, otherwise in the polite status region, never in both.

**Reasons.** Split: "A liquescent neume cannot be split."; "Splitting here
would leave notes that do not form a supported neume."; "A form or mark in
this group would not be valid after the split."; "Splitting here would change
a written accidental or its meaning."; otherwise "This group cannot be split
here." Merge: the anchors on the group, read from the document only to
explain the command's refusal ("A syllable begins at this group.", "A
division separates this group from the previous one.", "A clef change
separates this group from the previous one."); "The merged group would exceed
the editor's technical limit of 255 notes."; "A liquescent neume cannot be
merged."; "Together, these groups would not form a supported neume."; "A form
or mark in these groups would not be valid in the merged group."; "Merging
would change a written accidental or its meaning."; otherwise "These groups
cannot be merged."

## Structural editing: mid-group insertion

PR 2 of the [structural editing controls plan](plans/structural-editing-controls.md)
exposes `insertNoteInNeumeResult` inside a group through Note entry (owner
decision D4). It is a separate state of the same tool: ordinary Note entry,
its append target and its messages are unchanged.

**Boundary.** Insertion targets one group by identity and a right-hand
anchor note, or the group's end (`null`). **Insert note before** starts at
the selected note; **Insert note after** starts at the next note, or at the
end after the last. After each insertion the anchor stays, so a run of notes
lands in order before it; at the end each note goes after the previous one.

**Arming.** The Group row's buttons are enabled unless the command refuses
the group whatever the pitch (`insertionUnavailability`: a missing group, a
liquescent neume, the technical limit of 255 notes). A refused candidate
pitch never disables them. Arming makes no edit: the panel closes, focus
moves to the Note entry score, the pitch starts at the selected note's, and
the status reads, for example, "Inserting into the torculus before note 2.
Up and Down choose the pitch, Enter places it, Escape ends." A disabled
button stays focusable with its reason, and activating it shows the reason
in the panel's alert. A request whose note, group or boundary changed is
refused with "This note could not be inserted. Try again."; in any mode but
ordinary Select it is ignored.

**While inserting.**

| Input                                   | Behavior                                                                                                                                                                    |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Up, Down, pointer height                | Choose the pitch. The pointer never moves the boundary; outside the group's system there is no candidate and a click does nothing.                                          |
| Enter, click                            | Insert at the boundary if the command admits the candidate: one history entry, the new note selected, focus kept on the score.                                              |
| Left, Right                             | Move the boundary one note within the group, clamped silently at both ends.                                                                                                 |
| Shift+Enter, Shift+click, **New group** | Refused, nothing changes: "Inserting into a group. Press Escape to end insertion before starting a new group." New group is `aria-disabled` with that reason.               |
| Escape, Select, arming any tool         | End insertion. Escape and Select end in Select on the last inserted note, or the selected note if none was inserted, focused. Arming Note entry starts ordinary Note entry. |
| L, Shift+L                              | The Lyrics handoff for the group being inserted into; **Save and return to Note entry** restores the boundary under the recovery rule.                                      |
| Undo, Redo, any other document change   | The recovery rule.                                                                                                                                                          |

**Preview.** The existing Note entry preview: the whole resulting group is
drawn through `groupGeometryInput` where it will be committed, with the
dashed caret at the boundary. A refused candidate shows no ghost and its
reason in the feedback line: "That pitch here would not form a supported
neume. Try another pitch or position."; "The existing notation does not allow
a note here. Try another pitch or position."; "That pitch would change a
written accidental or its meaning. Try another pitch."; "That pitch is beyond
the supported staff range."; "This group has reached the editor's technical
limit of 255 notes."; "A note cannot be inserted into a liquescent neume.";
otherwise "This note could not be inserted. Try again."

**Recovery rule.** After undo, redo, the lyrics return or any other document
change, insertion continues only while its group exists and its anchor is
still a note of it (or the boundary is the end); Note entry's authority is
renewed. Otherwise insertion ends in Select with "Insertion ended: the
insertion point no longer exists.", never in a state where the next Enter
would start a group.

**Selection while inserting.** The selected note is independent of the
boundary: moving the boundary never changes it. A selected note of the group
is kept by stable identity across every document change and the lyrics
handoff and return (both L and Shift+L), so Escape ends on the last inserted
note, or on the originally selected note if nothing was inserted. Only a redo
of an insertion (the group gained exactly one note, new to the document, with
its other notes in order) selects the note it restored. When the selected
note is gone, the fallback is the note before the boundary, else the anchor;
when insertion ends after the lyrics return lost the boundary, Select keeps
the selected note if it still exists. No selection ever names a missing note.

**Queued input.** Each placement carries the entry and pitch it was shown
with; the reducer resolves the boundary again on its latest document and
runs the command again. Queued placements at one anchor all apply in order.
After the boundary moved, or any other change of authority, a queued
placement is silent and makes no edit. Arming, moving the boundary,
previewing and a refused candidate create no history and keep the redo
branch.

## Contextual B accidentals (Stage 8D)

B-note properties add Written accidental: None, Flat, Natural, alongside an
effective pitch/provenance description. Non-B notes omit this field. Repeated B
constituents edit the same canonical sign. None can still display inherited flat.
Glyphs are independent Select-mode controls: Enter/Space selects, Delete/Backspace
removes only the sign, and Tab opens contextual properties. Kind, Delete, Close,
Place above earlier note and Restore default are available there.

Placement targeting highlights only eligible earlier notes and provides a native
keyboard list plus Use highlighted note and Cancel. Pointer or Enter commits one
history edit; arrows navigate eligible notes; Escape cancels without edits.
Selecting the current anchor is a no-op. Competing document actions are guarded
while targeting. Feedback describes selection, invalid targets and automatic
placement restoration, with focus returned to the glyph or surviving owner.
Clef warnings describe the number of flat/natural signs that would be removed;
Cancel preserves the committed score, history and cache; it discards the pending clef draft.

Accidental placement feedback uses only the session announcement and focus request.
Starting another placement and Delete are disabled during targeting; invalid
targets preserve the exact document and history. Focused glyph deletion returns
focus to its owning B even when Tab did not select the glyph. The contextual
accidental toolbar exposes a typed focus handle independent of accessible labels.

During accidental targeting, lyric controls are inert. Their history-resolution
prompt is driven only by a genuine pending history request, so targeting cannot
show a lyric-draft prompt or steal the requested score focus.

Glyphs stay focusable during a clean or dirty lyric entry. As with note and
division edits, Delete/Backspace then removes only the sign in one history entry,
keeps the lyric draft intact, shows no history prompt and returns focus to the
owning B. The accidental properties toolbar is not offered during lyric entry;
Tab from a selected glyph then keeps native focus navigation. A properties focus
request that cannot position the toolbar (for example, a glyph outside a
pinch-zoomed visual viewport) is refused like the note toolbar's: Tab is not
consumed and no deferred focus remains to move focus later.

## Punctum family split control (Stage 9A)

The primary Punctum button always arms ordinary Punctum. Its separate chevron
opens Punctum/Bistropha/Tristropha options without inserting music. The active
variant appears in the selected menu item and current-tool guidance, with an
active-family chevron indicator and accessible variant name; ordinary Punctum is pressed only for that tool.
Each valid staff click inserts the complete group at one snapped pitch and
leaves the tool armed. Select/Escape exit placement while retaining exact recall.
I and contextual Insert reuse that variant; T focuses its family chevron without
reactivating ordinary Punctum.

Both split actions participate in toolbar arrow navigation with one toolbar Tab
entry. Right Arrow from Punctum reaches the chevron; Enter/Space opens it. Within
the menu, Up/Down and Home/End browse, Enter/Space chooses, Escape dismisses and
restores chevron focus without exiting placement. Tab leaves and closes;
outside pointer dismissal changes no tool or document. Activating primary
Punctum while the menu is open arms Punctum, closes the menu and keeps focus on
the primary button; item focus moves only when the menu opens. A score click
that only dismisses the menu is consumed and returns focus to the chevron, so
scoped shortcuts such as I and T keep working; clicks on other controls keep
their native focus. Menu opening/dismissal
never enters history or autosave. Choosing a tool retains existing lyric-draft
commit rules. The contextual note editor explains unavailable mora authoring
for repeated groups while retaining independent episema controls.

## Podatus family split control (Stage 9B-1)

The Podatus palette slot uses the same split control as Punctum
(`components/NeumeFamilyMenu.tsx`, shared by both families, so the reviewed
Stage 9A lifecycle above applies unchanged). The primary Podatus button always
arms ordinary Podatus. The chevron menu offers Podatus, Pes subbipunctis and
Pes subtripunctis, each with an icon drawn from the shared measured geometry
of its default entry contour. Choosing an item arms that exact variant without
inserting music. One staff click inserts the complete group at the snapped
first pitch and leaves the tool armed. Default contours relative to the first
pitch p are [p, p+1, p, p-1] and [p, p+1, p, p-1, p-2]; they are entry
templates, and individual notes can then be moved within the valid contour.

I and contextual Insert (including Insert before/after a selected division or
clef) insert the exact remembered count. T focuses the Podatus chevron for a
remembered Pes subpunctis variant without arming ordinary Podatus. The
palette keeps one roving Tab entry; Right Arrow from Podatus reaches its
chevron.

Only one family menu is open at a time: opening the other family's chevron, or
any outside click, closes the first through the shared dismissal path, and
none of these switches edits the document. At narrow widths an open menu that
would overflow the viewport aligns to its control's right edge. As in Stage
9A, an open menu covers wrapped toolbar buttons beneath it, so a click there
reaches the menu item, not the covered button.

Rejected single-note moves and rejected constituent deletions in a Pes
subpunctis announce why (the contour must rise then strictly descend; the
survivors would form no supported neume, for example two equal adjacent
pitches; since Stage 9B-2 four strictly descending survivors become a
four-note Climacus). The contextual note editor names the
group by its cardinality and offers exactly two mora scopes, None and Final
note (the last note of the actual group); horizontal and vertical episemata
remain per-note controls.

## Scandicus and Climacus family split controls (Stage 9B-2)

The Scandicus and Climacus palette slots use the same `NeumeFamilyMenu`, so
the reviewed Stage 9A/9B-1 lifecycle above applies unchanged. Each primary
button always arms the ordinary three-note figure with the default form. The
chevron menus offer the ordinary figure, "Scandicus (4 notes)" and
"Scandicus (5 notes)", and likewise for Climacus. Each item has an icon drawn
from the shared measured geometry. Choosing an item arms that exact variant
without inserting music, and one staff click inserts the whole group. Default
entry contours from the clicked pitch p are stepwise: [p, p+1, p+2, p+3(,
p+4)] ascending and the mirror for Climacus. Individual notes can then be
moved within the strict contour.

The palette's roving order is Scandicus, Scandicus chevron, Torculus,
Climacus, Climacus chevron, Porrectus, still with one Tab stop. T focuses the
family chevron for a remembered extended variant without arming the ordinary
figure. I and contextual Insert controls insert the exact remembered count.
Only one of the four family menus is open at a time, whether switching by
pointer or keyboard. The authored quilismatic Scandicus (Quilisma button and
"Quilisma figure" select) is unchanged; choosing the Scandicus primary
returns to the ordinary default-form figure.

The contextual note editor names longer groups by count ("Note 4 of
five-note scandicus"; screen-reader labels "Select fourth note of five-note
scandicus"). Its Form select is disabled for longer groups. Its Mora scope
offers exactly None and Final note (the last note of the actual group).
Horizontal and vertical episemata stay per-note controls. A rejected
single-note move announces that every note must be strictly higher (or lower)
than the previous note. Deleting a Pes subtripunctis note that leaves four
strictly descending notes produces a four-note Climacus; a rejected Pes
subpunctis deletion announces that the survivors would form no supported
neume (for example two equal adjacent pitches).

## Compound directional neumes (Stage 9B-3)

Torculus and Porrectus become `NeumeFamilyMenu` split controls, so six
families share the reviewed lifecycle:

| Family    | Menu items                                                            |
| --------- | --------------------------------------------------------------------- |
| Torculus  | Torculus, Torculus resupinus                                          |
| Porrectus | Porrectus, Porrectus flexus                                           |
| Scandicus | Scandicus, Scandicus (4 notes), Scandicus (5 notes), Scandicus flexus |
| Climacus  | Climacus, Climacus (4 notes), Climacus (5 notes), Climacus resupinus  |

Each primary button still arms the ordinary three-note figure. One staff click
inserts all four notes. Default contours from the clicked pitch p are:

| Figure             | Default contour    |
| ------------------ | ------------------ |
| Torculus resupinus | [p, p+2, p+1, p+3] |
| Porrectus flexus   | [p, p−2, p+1, p−1] |
| Scandicus flexus   | [p, p+1, p+3, p+2] |
| Climacus resupinus | [p, p−1, p−3, p−2] |

The roving order adds `torculus-menu` and `porrectus-menu` after their
primaries and keeps one Tab stop. T focuses a remembered variant's family
chevron. I and the contextual Insert controls insert the exact remembered
figure. Only one of the six menus is open at a time.

The contextual editor names the figures ("Select fourth note of torculus
resupinus") and disables Form. Mora scope offers exactly None and Final note.
A rejected single-note move announces that the figure must keep its contour.
A rejected deletion uses the existing "no supported neume, such as two equal
adjacent pitches" announcement.

## Musical passage clipboard

Copy and Paste reuse music inside the running application. The
[plan](plans/musical-passage-clipboard.md) records the eight owner-approved
policies; this section is the interaction contract.

**Copy** requires ordinary Select with a whole-neume or contiguous-range
selection (Shift selects a whole neume; a note-only selection does not copy a
partial neume). It captures a detached snapshot of the complete neumes in
canonical order: kind, tuple, forms, mora, episemata, and each note's effective
relative degree and B alteration resolved from the whole source document.
Divisions strictly between the first and last copied neume are kept in exact
order; leading/trailing divisions and every source clef change are omitted.
Written signs are copied by owner. An above-note anchor inside the copy is
retained; one outside the copy falls back to default placement (announced).
Signs owned outside the copy are not copied. Lyrics, syllable anchors, layout
and source IDs are not captured. Copy changes only the clipboard and
announcement: no selection, focus, history, redo or saved bytes. A rejected copy
keeps the previous clipboard.

**Paste** inserts after the selected note's neume, the selected whole neume, or
the last canonical neume of a range, before any division or clef run that
follows it. With no selection it appends after every trailing event, including
a final division or clef. Syllable, division, clef, clef-change and accidental
selections reject explicitly; there is no focus-based retargeting. Pasted notes
keep their copied degrees under the effective destination clef (the last clef
strictly before the insertion point). Every pasted neume, note, division and
sign receives a fresh ID. Existing syllables, text and alignment are unchanged;
pasted music joins the preceding syllable by ordinary anchor semantics.

The complete candidate is validated before commit. Paste rejects, with a short
reason, when a copied or existing note's effective pitch would change (for
example, a missing word reset or an inherited flat), when an existing or copied
above-note placement would become invalid, or when positions are not
representable. It never adds compensating signs, relocates existing signs or
creates lyric anchors. A rejection leaves the document, history, redo,
selection, focus and clipboard unchanged and saves nothing.

Success records one history entry, remains in Select, selects the pasted
passage (whole-neume selection for one neume), and focuses the first note of
its final neume through the usual reveal path. Repeated Paste inserts after the
new selection with fresh IDs. Undo removes the whole insertion and clears a
selection whose endpoints disappear; Redo restores the exact document without
resurrecting selection.

The clipboard lives in the editor session outside history. It survives edits,
Undo/Redo, New, Import, bundled example loading and cache reload/replacement,
but a browser refresh or new tab starts empty. It is never saved, exported or
read from or written to the operating-system clipboard.

**Controls.** Copy and Paste buttons sit beside Undo/Redo. Paste shows the
copied neume count. Copy is disabled without an eligible selection; Paste is
disabled with an empty clipboard or a non-musical selection. Both are disabled
outside ordinary Select or during lyric entry/move, pending history choices,
clef transactions and accidental anchor placement; the reducer applies the same
guards and leaves those modes untouched. A failed copy or paste shows its
explanation as one visible line above the action buttons (also describing
**Paste**), spoken once through the existing live announcement rather than a
second live region. Successful copy/paste, any later document or selection
change, and document replacement clear it; the clipboard itself is kept. Ctrl/Cmd+C and Ctrl/Cmd+V (without
Alt/Shift, not during composition) act anywhere inside the editor or when nothing
is focused, which is the state after New, Escape or a score-background click. This
clipboard scope is deliberately wider than the I/T notation scope, which is
unchanged, so that Ctrl/Cmd+V can append with no selection, including into a
new empty chant. Focus outside the editor is never claimed. The app prevents the browser default once per
press and ignores key repeat. Inputs, textareas, selects, contenteditable
regions and an actual native text selection keep native copy/paste.

## Liquescent entry and appearance (Stage 10B)

The Podatus family menu keeps Podatus, Pes subbipunctis and Pes subtripunctis
and adds **Epiphonus** and **Augmentative pes (Dominican)**. Clivis is now a
split family (primary **Clivis**, chevron menu Clivis and **Cephalicus**),
with the same arming, remembered-variant, I/contextual Insert, T, roving focus
and dismissal behaviour as the other families. One staff click inserts the
complete two-note figure, previewed with its liquescent geometry. At the
narrowest widths (≤ 22rem) the palette uses six columns: single buttons take
a third of a row and split families half, keeping DOM, visual and focus order
identical and the sticky toolbar under half the viewport height.

The note context toolbar adds a neume-level control after the per-note
controls: a Podatus **Appearance** selector (Ordinary, Epiphonus,
Augmentative pes (Dominican)) or a Clivis **Liquescent (Cephalicus)** toggle
with `aria-pressed`. Selecting a whole Podatus or Clivis (Shift+Enter) and
pressing Tab opens the same toolbar in whole-neume mode ("Selected neume
properties", "Whole epiphonus") containing only that control. Changes keep
selection, focus and all IDs; there is no range-wide appearance edit. A
rejected change keeps the previous appearance and shows one visible
`role="alert"` reason in the contextual toolbar; that alert is the only
announcement (no polite live-region copy, no bottom fallback while either
toolbar is open), and a repeated identical rejection remounts it so it is
announced again. Escape or Shift+Tab from the whole-neume toolbar returns
focus to the constituent from which it was entered, keeping whole-neume
selection. On a liquescent pair the
second note's horizontal and vertical episema selects are disabled with an
explanation, the mora scope offers None or First note, and the first note of
a liquescent pes offers no quilisma.

Accessible labels name the appearance and constituent order, for example
"Select upper liquescent note of epiphonus", "Whole cephalicus selected" and a
score description count of liquescent neumes.
