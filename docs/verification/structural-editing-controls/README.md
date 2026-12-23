# Structural editing controls, PR 1: split and merge

Verification record for PR 1 of the
[structural editing controls plan](../../plans/structural-editing-controls.md)
(approved at the final design review of PR #206). Contract:
[editor interactions](../../editor-interactions.md#structural-editing-split-and-merge).
Mid-group insertion (PR 2) is not part of this record.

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
