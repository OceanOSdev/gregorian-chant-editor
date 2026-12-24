# Structural editing controls, PR 1: split and merge

Verification record for PR 1 of the
[structural editing controls plan](../../plans/structural-editing-controls.md)
(approved at the final design review of PR #206). Contract:
[editor interactions](../../editor-interactions.md#structural-editing-split-and-merge).
PR 2 (mid-group insertion) is recorded [below](#pr-2-mid-group-insertion).

## What was verified

**Unit tests** (`src/editor/state/structural-edit-availability.test.ts`,
`src/editor/rendering/split-boundary-caret.test.ts`), in both domain states:

- availability equals the commands' own verdict for every note of fixtures
  covering named figures, a liquescent Podatus, a syllable, a division and a
  clef change at the boundary, an accidental placement, authored notation,
  and (enabled) the O7 long-group fixture at 46, 128 and 255 notes;
- presence: no Split on a first note, no Merge in the first group, both on an
  interior note of a later group;
- operation-specific reasons, including every anchor named for a structural
  boundary, no lyric remedy for a division or clef, and no claim that the
  selected note owns a mark; the technical limit at 255;
- memoization on the document object and note, kept across a hover;
- session actions: one history entry, selection and focus kept, exact
  command results, undo to the identical document, split then merge equal to
  the original; refusals keep the document, history and redo branch, in the
  alert or the status; stale requests (selection, group, previous group)
  refused; an incompatible mode (Note entry, a pending history choice)
  ignored; S and J never fall back to the other operation;
- long groups (enabled): split at the first, middle and last joins with note
  IDs, marks, the placed flat and the syllables kept, and merge back to the
  original.

**Browser, production preview** (`tests/e2e/structural-editing.spec.ts`,
Chromium and Firefox): Group row presence and tab order; pointer, panel
keyboard and S/J operation with one Undo each; focus and selection on the
note; the decorative boundary; save and reload; S/J scope (unselected focus,
Shift, autorepeat, the panel, a text input); refusals explained once; the row
at 320 and 390 pixels by touch and keyboard.

**Browser, enabled projects** (`tests/e2e/open-groups/long-groups.spec.ts`,
every case of the full matrix: 46, 128 and 255 notes at 1440, 390 and 320
pixels): split and merge through the Group row and S/J at the first, middle
and last joins, each part drawn, reached and numbered, the note selected and
focused, the merge restoring the saved document; a split result saved,
reloaded and scheduled in full; merge with the previous group applied, or
refused with its reason (a syllable on the group; the technical limit at
255 notes).

**Changed existing assertion.** `vertical-episemata-context.spec.ts` walked
the panel's tab order from Vertical episema straight to Close. Its note is a
one-note group with a previous group, so the approved Group row (Merge with
previous group) now comes between them (plan, sections 2.3 and 3.1); the two
tab-order assertions now expect it. No other existing assertion changed.

**Review follow-up: the boundary caret** (review of PR #207 at `0b41dda`).
The Split button tracked focus and hover as one flag, so a pointer leaving a
still-focused button hid the caret, and the parent's preview note could
outlive the button. The button now holds focus and hover separately, reports
their union, and withdraws the preview when it unmounts; the parent clears
only its own note's preview. A new production test, in both browsers, checks
focus alone, hover alone, leaving while focused, blur while hovered, neither,
Escape and reopening, a selection change and return, a mode change
(Lyrics), and split, merge and undo, with the caret still `aria-hidden` and
pointer-inert. Run against the earlier implementation it fails, in both
browsers, at leaving while focused.

## Availability cost (plan, section 5.1)

Measured once, not budgeted, with
`scripts/verification/structural-availability-cost/` on the optimized build
of the PR 1 source (`34106b3`), open groups enabled; raw samples and
environment in [availability-cost/](availability-cost/). One uncached
availability (both dry runs) for the middle note of a long group in Dies
Irae; median (p95) in milliseconds, n = 120 per cell:

| Notes | Node          | Chromium 159  | Firefox 159   |
| ----- | ------------- | ------------- | ------------- |
| 46    | 2.749 (5.646) | 2.485 (4.185) | 4.500 (7.080) |
| 128   | 2.631 (3.297) | 2.795 (4.085) | 4.640 (6.480) |
| 255   | 1.792 (2.499) | 2.070 (3.335) | 3.080 (4.880) |

At 255 notes the merge dry run is refused at the technical limit before its
accidental finalization, which is why it costs less. The result is memoized,
so it is computed once per document and selected note.

## Regression comparisons

Against master `bd2078b`, at `0bfcbae`:

- `geometry-baseline.mjs`: 295,090 cases identical;
- `layout-baseline.mjs`: 58 cases identical;
- `deletion-outcome-diff.mjs`: 143,909 lines identical.

## Standard checks and the full browser suite

- `npm test`: 162 files, 3,644 tests passed.
- `npm run format:check`, `npm run lint`, `npm run build`: clean.
- `npx playwright test` (both browsers, all four projects), after the
  tab-order assertion update: 1,650 passed, 0 failed, 0 flaky; 6 skipped,
  the existing Chromium-only tests in Firefox. Each enabled project ran its
  192 tests. (The run before the update failed only the two
  `vertical-episemata-context.spec.ts` tab-order tests, in both browsers.)

After the caret follow-up: `npm test` 3,644 passed; `format:check`, `lint`
and `build` clean; `npx playwright test` 1,652 passed, 0 failed, 0 flaky, 6
skipped (the same Chromium-only tests), each enabled project 192.

## Screenshots

[screenshots/](screenshots/): the Group row with Split focused and its
boundary caret, and a refused merge with its reason in the panel alert, at
1440 and 320 pixels (Chromium).

## PR 2: mid-group insertion

Authorized at the final review of PR #207 (head `73b2f76`). Contract:
[editor interactions](../../editor-interactions.md#structural-editing-mid-group-insertion).

**Unit tests** (`src/editor/state/structural-insertion.test.ts`, both
domain states unless noted):

- pitch-independent availability against the command at every boundary of
  every group and every pitch from −1 to 7, on fixtures with named figures, a
  liquescent neume, a syllable, a placed accidental, authored notation and
  long groups of 46, 254 and 255 notes: a reported code is the one rejection
  every pitch and boundary give, it is pitch-independent, and otherwise no
  pitch-independent code occurs; memoization on the document and group;
- the buttons stay enabled when the starting pitch is rejected (inactive),
  with no candidate and insertion's own reason;
- arming without an edit, the boundary for before and after, the status;
  stale and unavailable requests refused in the panel, incompatible modes
  ignored;
- a run before one stable anchor in order, one history entry each, the new
  note selected; queued placements at one anchor applied in order; appending
  in order at the end;
- Left and Right clamped, without history; a placement shown before a move
  is silent; Shift+Enter, Shift-placement and New group refused;
- one Escape to Select on the last inserted note or the anchor; arming Note
  entry, during or after insertion, gives ordinary Note entry;
- undo and redo keep a valid boundary, keep a note of the group selected and
  keep the redo branch; undo that removes the group, or an unrelated edit
  that does, ends in Select with the recovery message;
- the Lyrics handoff and return, and a return whose boundary is gone;
- preview geometry equal to the committed group before the first note,
  between notes and after the last;
- a pointer outside the group's system has no candidate and its click does
  nothing;
- long groups (active): insertion at 46 and 128 notes keeping every note,
  mark, the placed flat and the other groups; the 255th note accepted, the
  256th refused, and insertion unavailable at 255.

**Browser, production preview** (`tests/e2e/structural-insertion.spec.ts`,
Chromium and Firefox): arming from the Group row, focus and status, a run
before one anchor, one Escape; the pointer's height choosing the pitch after
the last note, Left and Right clamped; a refused starting candidate (no
ghost, its reason, the buttons enabled); Shift+Enter, Shift+click and New
group refused; undo and redo keeping the boundary; the Lyrics handoff and
return; save and reload; the row at 320 and 390 pixels by touch and keyboard.

**Browser, enabled projects** (`long-groups.spec.ts`, the full matrix):
Insert note before and after at the first, middle and last notes, a run of
two at one boundary, undo and redo keeping the boundary, one Escape on the
last inserted note, the audit of the grown group, two Undos restoring the
document; at 46 and 128 notes a saved, reloaded and fully scheduled result;
at 255 notes the limit reason on both buttons and in the alert, and after one
deletion the 255th note accepted and the 256th refused.

**Owner-approved changes to existing assertions** (decision on the PR 2
implementation, before the PR opened). The approved design places Insert
note before and Insert note after in the Group row on every note, before
Close (plan, sections 3.1 and 3.3); these are intentional interaction
changes, not relaxed requirements:

1. `structural-editing.spec.ts`, "the Group row": the first note of the
   first group now shows a Group row with only the two insertion controls,
   and the test checks that Split and Merge are still absent; the tab-order
   tail is now Vertical episema, Split group before note 2, Insert note
   before, Insert note after, Close.
2. `vertical-episemata-context.spec.ts`, its two tab-order walks: after Merge
   with previous group, Tab reaches Insert note before, then Insert note
   after, then Close.

Their focus restoration, traversal out of the panel and unchanged-document
assertions are kept. No other existing assertion changed.

**Regression comparisons** against master `32b43f5`, at `2d36003`:
`geometry-baseline.mjs` identical; `layout-baseline.mjs` 58 cases identical;
`deletion-outcome-diff.mjs` 143,909 lines identical.

**Standard checks:** `npm test` 3,682 passed; `format:check`, `lint`,
`build` and `git diff --check` clean.

**Full browser suite** (`npx playwright test`, both browsers, all four
projects), after the approved assertion updates: 1,702 passed, 0 failed, 0
flaky; 6 skipped, the existing Chromium-only tests in Firefox; each enabled
project ran its 210 tests. The run before those updates failed only the
three approved tests, in both browsers.

**Screenshots** ([screenshots/](screenshots/), Chromium, at 1440 and 320
pixels): the Group row with Insert note before focused; a candidate while
inserting into the Podatus before note 2, with its caret; a refused starting
candidate with its reason.

### Review revision: selection independent of the boundary

The independent review at `21d9639` found that the Lyrics return restored
the boundary but not the selected note, so a handoff with nothing inserted
returned on the note before the boundary (the unit test expected `r-0`, not
the originally selected `r-1`), and that recovery treated any note new to
the document after a change as a redone insertion.

**Change** (`src/editor/state/editor-session.ts`): the lyric return bookmark
records the selected note by identity, restored on return while it is in the
group; `insertionSelection` keeps a valid selected note of the group, and
only a redo that inserted exactly one note into the group, new to the
document with the others in order (`redoneInsertion`), selects that note.
Fallbacks: the note before the boundary, else the anchor; when the return
lost the boundary, Select keeps the selected note if it remains, else the
reconciled selection. Boundary recovery and placement authority are
unchanged. Contract: `docs/editor-interactions.md`, "Selection while
inserting".

**Unit tests** (`structural-insertion.test.ts`, both switch states: seven
tests in each, replacing the earlier Lyrics test, whose `r-0` expectation
the review found wrong):
the L and Shift+L handoffs with nothing inserted, returning and exiting with
one Escape on `r-1`; an insertion, a boundary move to the end, both
handoffs, exiting on the inserted note; recovery with the selected note
gone, outside the group, the boundary gone and both gone (no dangling ID);
an undo that restores a deleted note, its redo, and a redo adding two notes,
all keeping `g-0`; a redo of actual insertions selecting each restored note.
With the source change reverted, 12 of the 14 runs fail; the two redo runs
pass either way, since a redo of an insertion already selected its note.

**Browser tests** (`tests/e2e/structural-insertion.spec.ts`, production,
Chromium and Firefox): for L and for Shift+L, a handoff from insertion
before `u-1` with nothing inserted ends with Escape focused and selected on
`u-1`; an insertion before `a-0`, a boundary move to the end and a handoff
end on the inserted note. With the source change reverted, both fail in
Chromium. The enabled projects gained no tests; their safeguard stays 210.

**Standard checks:** `npm test` 3,694 passed; `format:check`, `lint`,
`build` and `git diff --check` clean.

**Full browser suite** (`npx playwright test`): 1,706 passed, 0 failed, 0
flaky; 6 skipped, the existing Chromium-only tests in Firefox; each enabled
project listed and ran its 210 tests.

**Regression comparisons:** not rerun; the revision changes only session
selection state, not commands, layout or geometry.
