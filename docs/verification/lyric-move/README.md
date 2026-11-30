# Lyric anchor correction (Stage 3)

> **Driver retired in Playwright M2.9.** `browser-check.mjs` was deleted after
> the owner accepted its [crosswalk](#playwright-migration-m29). Driver
> commands and results below are historical; recover the script with
> `git show 263fbc7:docs/verification/lyric-move/browser-check.mjs`.

Run Vite with `npm run dev` and Chromium with remote debugging on port 9230,
then run `node docs/verification/lyric-move/browser-check.mjs`. Set
`CHANT_EDITOR_URL` when using a port other than 5173. The driver mounts the real
StrictMode editor through the existing development fixture. Screenshots are
written to a fresh system temporary directory, never into repository specimens.

The Chromium run passed on 2026-11-01:

- Actual DevTools mouse clicks commit immediately on a free earlier destination;
  occupied, crossing and current-anchor clicks explain rejection and retain mode.
- Left/Right and Previous/Next preview independently of semantic selection;
  Enter commits, Escape cancels, Tab traverses normally. Commit and cancel restore
  engraved-lyric focus. Cancel adds no undo step.
- One move is one undo/redo step; sibling positions and musical ink/IDs survive.
- First/last anchors reach lyricless prefix/suffix, including a later system.
- Existing dirty valid text saves before activation as a separate undo step;
  unchanged/cleared edits add no text history, and invalid text blocks activation.
  Missing IDs, empty/new drafts and stale/recovery cases are additionally covered
  at the pure reducer seam.
- At 320 px width the candidate is revealed, the selection stays on the moving
  lyric, and the page has no horizontal overflow. The saved diagnostic screenshot
  was inspected for instructions, preview outline and responsive controls.

The existing continuous-lyrics driver also ran as a regression check. These are
Chromium browser checks, not a foreground Firefox or spoken screen-reader pass.
Firefox foreground focus remains a manual review item, following the environment
limitation recorded in the [Stage 2 record](../continuous-lyrics/README.md).
Review in a foreground Firefox window: select a middle lyric, choose Move syllable,
browse with arrows, Tab/Shift+Tab to controls, cancel, then move by clicking a legal
neume. Repeat across systems; check the source, legal and preview indicators and
that moved-lyric focus is visible after commit. Screen-reader review should check
activation/rejection announcements and destination labels.

Stage 4 hyphen generation and its broader engraving verification are deferred.

## PR #42 review regressions

The updated Stage 3 driver uses actual DevTools pointer input for buttons as well
as notation. It sends the native Enter character payload when activating HTML
controls, and resets scroll between independent fixtures. It additionally checks:

- ri selected, Ky targeted through L, and e independently focused before moving ri:
  commit and cancel preserve the separate Lyrics target, selected Edit/Delete act
  on ri, and focused Delete still acts on e.
- Cancellation from an existing edit restores the preceding neume selection and
  note focus; pure tests also cover no selection, note and another lyric selection.
- Enter opens Keyboard help while a legal destination is previewed, leaving the
  anchor, preview and history unchanged.
- Occupied-anchor Lyrics activation focuses Edit syllable, ahead of Move.
- Native Tab/Enter can activate Move and Previous destination.
- Real pointer clicks on all four highlighted padding edges commit exactly once;
  all seven neume kinds have matching cue/target bounds and disjoint neighboring
  targets. Music and one-step undo remain unchanged.

`lyric-move.test.ts` compares derived targets with actual command acceptance for
first/last/middle syllables, occupied/current anchors, adjacent anchors and missing
IDs. Discovery uses linear passes, with no trial document edits or cache.
Foreground Firefox and spoken screen-reader checks remain outstanding under the
limitations above; no such checks are claimed by the Chromium scripts.

Moving focus off an engraved lyric retains the caption's hidden layout space.
The real button clicks exercise the resulting stable pointer-down/up targets;
visible keyboard-target feedback still clears as soon as engraved focus leaves.

## Maintenance A repair (2026-11-13)

Stage 9A through 9B-2 records report this driver failing at line 189 (the
first occupied-anchor rejection). Reproduced on the unmodified driver in
headless Chromium against `npm run dev`: `status()` read the first
`[role=status]` in the document, which since the integrated document controls
(`a02dee1`) is the document-management status ("No cached score. Not saved
yet. …"), not the editor announcement. The editor's announcements are rendered
in `.editor-announcement` (`role="status"`), as other current drivers already
read. Only that selector changed; no assertion, input method or fixture was
altered, and no application regression was found.

The complete repaired driver then passed in headless Chromium on 2026-11-13:
occupied/crossing/current-anchor rejection, pointer and keyboard correction,
focus versus selection, dirty lyric recovery, undo/redo, sibling anchors and
unchanged music, multi-system edges, padded hit targets for all seven kinds
and the 320 px viewport (screenshot inspected). Foreground Firefox and spoken
screen-reader checks remain outstanding as described above.

Owner-accepted 2026-11-13 in PR #77 (verified implementation revision
`49012eb`).

## Maintenance D repair (2026-11-21)

From 2026-11-14 (PR #86) the driver failed at the first `startMove()` with
`Missing button Move syllable`. There were two causes; see the
[handoff plan](../../plans/maintenance-d-lyric-move-driver-repair.md).

1. **Stale driver assumption.** Since `7062268`, the note-properties panel
   opened by `note(3)` avoids the sticky tools. It opens below note 3, over
   the `middle` lyric, so the pointer click hit the panel's Mora scope select.
   The driver now closes the panel with its own Close button, keeping note 3
   selected and asserting both. Its click helpers also refuse a target covered
   by another element, apart from the target's own neume group, whose
   lyric-move destination owns pointer input.
2. **Application regression, fixed in PR #107.** `e3fb1fd` revealed
   pointer-press focus, which scrolled an edge lyric out from under the held
   button. This affected the 320 px section. That section is unchanged here.

No assertion, case or input method was removed or loosened, and no delay was
added. The complete driver passed three consecutive times in headless Chromium
(runner) on 2026-11-21 against `2875471`, reaching its final success line:
pointer, keyboard, rejection, history, drafts, focus, multi-system and narrow
viewport. Foreground Firefox and spoken screen-reader checks remain
outstanding as described above.

## Playwright migration (M2.9)

Status: **accepted and retired.** The owner approved this crosswalk and its
removals (A–E) on 2026-11-30, including the NC2 clarification that the panel
overlap is a recorded fixture precondition, not a layout contract; the driver
was removed from the runner manifest and deleted. Under the [M2 plan](../../plans/playwright-m2-migration.md), each
scenario in `browser-check.mjs` maps below to a test in
[`tests/e2e/lyric-move.spec.ts`](../../../tests/e2e/lyric-move.spec.ts), to
Vitest, or to a justified removal. The spec runs on the development fixture in
**Chromium and Firefox**; the driver ran in Chromium only. It uses the shared
[`tests/e2e/helpers/lyrics.ts`](../../../tests/e2e/helpers/lyrics.ts) and
the existing `palette.ts` (`clickNote`, `noteProperties`, `announcement`,
`neume`), `preview-document.ts` (Undo/Redo) and `score.ts` helpers. Results,
negative controls and browser findings shared with continuous-lyrics are in
the
[continuous-lyrics record](../continuous-lyrics/README.md#m29-results-negative-controls-and-browser-findings).

The fixture is the driver's: 30 punctums with Ky, ri and e on n1, n4 and n7,
over more than one system at 1440px. Each test mounts a fresh session. The
driver ran its scenarios in sequence on shared state; where a step depended on
an earlier one, the test sets up that state itself.

**Maintenance A and D.** Rejections are read from the editor's own
announcement (`.editor-announcement`), never the first `role="status"`, which
is the document status (NC1). Lyric clicks first close note properties with
their own Close button, and Playwright's actionability check refuses any click
that another element would intercept. The panel overlapping the middle lyric
is a historical fixture condition, not a layout contract: M1 records whether
the fixture still reproduces it as a test annotation, and does not require it.
The protection is the outcome, the intended lyric selected with the panel
closed (NC2 and NC2b). Move destinations are clicked
on their real pointer target, `.score__move-hit-target`, which owns pointer
input during a move. M13 presses a lyric inside the bottom reveal margin with
a separate press and release and asserts that the window does not scroll
(NC3).

Spec tests:

- **M1** "Move syllable through the real panel; occupied, crossing and
  current-anchor clicks are rejected with an announcement; a legal click
  commits at once; one Undo/Redo step"
- **M2** "first and last syllables reach the lyricless prefix and a later
  system's suffix"
- **M3** "a native click on the left/right/top/bottom padding edge of a
  highlighted destination commits exactly once" (four tests)
- **M4** "punctum/podatus/clivis/scandicus/torculus/climacus/porrectus
  destination: cue and pointer bounds match, neighbours are disjoint, and its
  centre commits" (seven tests)
- **M5** "Left/Right and Previous/Next preview without selecting; Enter
  commits; Tab is native; Escape cancels with no Undo entry; engraved-lyric
  focus is restored"
- **M6** "native Tab and Enter activate Move syllable and Previous
  destination"
- **M7** "Enter on Keyboard help opens it, keeping the move, its preview, the
  anchor and history"
- **M8** "Lyrics on an occupied note focuses Edit syllable ahead of Move
  syllable"
- **M9** "moving from an open edit: a dirty valid edit saves first as its own
  Undo step / an unchanged edit adds no text history / a cleared edit keeps
  the original and adds no text history" (three tests)
- **M10** "an invalid draft blocks Move syllable and keeps its text"
- **M11** "commit/cancel: selection, Lyrics target and engraved focus stay
  distinct; Edit selected syllable / Delete selected syllable / focused Delete
  acts on its own target" (six tests)
- **M12** "cancelling a move started while editing restores the neume
  selection and note focus"
- **M13** "a lyric pressed inside the bottom reveal margin selects without
  scrolling; the previewed candidate is revealed; no horizontal overflow"
  (320 × 700)

| #   | Legacy scenario (lines)                                                                                                                                                                                                                                                                    | Coverage                                                                                                                                                                                                                                                                                                                              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Record the original positions of the three lyrics and the rendered music (196–200)                                                                                                                                                                                                         | M1, with the same rendered-music read (neume IDs and kinds; note IDs, heights above the bottom staff line and accessible names).                                                                                                                                                                                                      |
| 2   | Clicking note 3 does not start a move; close its properties panel; note 3 stays selected (201–217)                                                                                                                                                                                         | M1, native clicks. Adds: whether the panel still covers the middle lyric is recorded as a fixture-precondition annotation (Maintenance D), not asserted.                                                                                                                                                                              |
| 3   | Select ri and choose Move syllable: focus on note 4, ri selected (218–220)                                                                                                                                                                                                                 | M1, native clicks on the lyric and the Move syllable button. Stronger: the panel says "Moving ri from neume 5."                                                                                                                                                                                                                       |
| 4   | Clicks on n1 (occupied), n0 (crossing) and n4 (current anchor) announce the reason, keep the move and leave ri in place (221–230)                                                                                                                                                          | M1, from the editor announcement. Stronger: Undo stays disabled after the rejections.                                                                                                                                                                                                                                                 |
| 5   | A click on n3 commits at once: move ended, focus and selection on ri, music unchanged (231–235)                                                                                                                                                                                            | M1.                                                                                                                                                                                                                                                                                                                                   |
| 6   | ri moved; n3–n4 share a system with the Stage 9C intra-syllable gap of 6 units (236–245)                                                                                                                                                                                                   | M1, the same ink `getBBox` gap.                                                                                                                                                                                                                                                                                                       |
| 7   | Ky and e keep their positions (246–247)                                                                                                                                                                                                                                                    | M1.                                                                                                                                                                                                                                                                                                                                   |
| 8   | One Undo restores ri and leaves Undo disabled; Redo restores the move (248–256)                                                                                                                                                                                                            | M1. Stronger: Redo is then exhausted.                                                                                                                                                                                                                                                                                                 |
| 9   | Move syllable; Right previews without moving, focusing and keeping the selection; Right again; Enter commits (257–267)                                                                                                                                                                     | M5 from a fresh score (n4 → n5). Stronger: the panel's preview line, and focus returning to ri after the commit.                                                                                                                                                                                                                      |
| 10  | Previous destination focuses the earlier candidate; Tab does not select it (268–272)                                                                                                                                                                                                       | M5, native button click. Stronger: Tab also leaves the preview unchanged.                                                                                                                                                                                                                                                             |
| 11  | Escape cancels: anchor kept, focus on ri; Undo then undoes the earlier move, showing that cancellation added no entry (273–278)                                                                                                                                                            | M5.                                                                                                                                                                                                                                                                                                                                   |
| 12  | Ky moves to the lyricless prefix n0 by click (280–283)                                                                                                                                                                                                                                     | M2. Stronger: the announcement names neume 1.                                                                                                                                                                                                                                                                                         |
| 13  | e moves by 22 Right presses to note 29 on a later system; Enter commits (284–291)                                                                                                                                                                                                          | M2. Stronger: focus on note 7 at the start, and on e after the commit.                                                                                                                                                                                                                                                                |
| 14  | From an open edit of ri: ré saves first as its own Undo step; unchanged ri and a cleared field add no text entry; then a click on n3 moves; one Undo restores the anchor (292–317)                                                                                                         | M9, Ctrl/Cmd+A, native typing or Backspace (the driver used `select()`; removal E). Stronger: the saved text "ré" survives the move's Undo.                                                                                                                                                                                           |
| 15  | Invalid text ("bad text") blocks Move syllable, keeps the text and announces "one syllable" (318–332)                                                                                                                                                                                      | M10. Ctrl/Cmd+A and `keyboard.insertText` replace the native value setter (removal D). Stronger: Undo stays disabled after Escape.                                                                                                                                                                                                    |
| 16  | ri selected; L on the focused Ky opens it; e focused; Move syllable: ri, then commit (click n3) or cancel (Escape); selection stays ri; the panel names Lyrics target Ky and Selection ri; Edit selected edits ri at n3/n4, Delete selected removes ri, focused Delete removes e (334–407) | M11 (six tests). Native Shift+Tab traversal replaces `focus()` on Ky and e (removal E).                                                                                                                                                                                                                                               |
| 17  | A move started while editing ri: Escape restores the n4 neume selection, focuses note 4, selects no lyric and names Lyrics target ri (408–426)                                                                                                                                             | M12.                                                                                                                                                                                                                                                                                                                                  |
| 18  | With a preview on n3, Shift+Tab to Keyboard help; Enter opens it; the move, anchor and n3 preview remain; Escape leaves Undo disabled (427–449)                                                                                                                                            | M7, native Enter on the `<summary>`. Stronger: the move has ended after Escape.                                                                                                                                                                                                                                                       |
| 19  | Lyrics on the occupied note 4 focuses Edit syllable; Enter edits ri (451–457)                                                                                                                                                                                                              | M8.                                                                                                                                                                                                                                                                                                                                   |
| 20  | Native Tab and Enter activate Move syllable; Right; Tab and Enter activate Previous destination, which skips the current anchor (458–476)                                                                                                                                                  | M6. The driver sent Chromium's `\r` character payload so that native activation ran (removal C). Playwright's `press('Enter')` is native activation in both browsers. Stronger: Undo stays disabled after Escape.                                                                                                                     |
| 21  | Clicks 0.5 units inside each edge of n3's highlighted rectangle (ownership-clipped) hit n3 and commit once; music unchanged; one Undo (477–501)                                                                                                                                            | M3, `page.mouse` at the computed point after an `elementFromPoint` ownership check. The points come from the drawn cue, as in the driver (NC7). The clip rectangle is read from its attributes (finding B2).                                                                                                                          |
| 22  | All seven kinds as destinations: cue and pointer rectangles have identical attributes, same-system neighbours are disjoint, and the centre commits with the right announcement (502–528)                                                                                                   | M4, one test per kind, in both browsers. Fixture neumes come from the `neume()` helper with plain staff positions (the driver imported `staffPosition` from the source module).                                                                                                                                                       |
| 23  | 320 × 700: select ri, Move syllable, Right focuses note 5 inside the window, selection stays; screenshot; Enter commits; no horizontal overflow (529–556)                                                                                                                                  | M13. Stronger: the lyric is pressed inside the bottom reveal margin with separate down and up, with no scroll during the press (PR #107 / issue #121, the cause of the Maintenance D 320px failure). The candidate must also lie inside the score viewport horizontally. Focus returns to ri after the commit. Screenshot: removal A. |

### Proposed removals and method changes

- **A. The `narrow-move.png` screenshot** was a human-review aid. It is
  replaced by M13's vertical and horizontal visibility assertions. Playwright
  keeps a screenshot and trace for any failure.
- **B. The driver's `uncoveredCenter` check** is replaced by Playwright's
  actionability check (an intercepted click fails), M1's coverage
  precondition, and `elementFromPoint` ownership checks before clicks at
  computed points.
- **C. The `\r` Enter payload** is a CDP detail. Native Enter activation of
  buttons and `<summary>` is exercised in M6 and M7.
- **D. The native value setter for invalid text** is replaced by
  `keyboard.insertText` after Ctrl/Cmd+A, as described in the
  continuous-lyrics record.
- **E. `focus()` and `select()`** are replaced by native Shift+Tab traversal
  and Ctrl/Cmd+A, which is stronger.

No behavioural assertion is dropped. The pure seam is unchanged:
`lyric-move.test.ts` ("browses legal candidates without selecting or editing
and cancels to previous context", "commits new text separately, and empty
insertion creates no history", "blocks invalid, stale and recovery drafts
without losing text", "rejects missing syllable IDs and blocks unrelated edits
during movement") and `lyric-anchors.test.ts` ("moves anchors only between
neighbors without changing music or identity").

**Firefox.** The driver's recorded limitation (foreground Firefox focus
under BiDi) does not apply to Playwright Firefox; every test, including the
focus, traversal and hit-testing assertions, passes in Firefox without a skip
(findings B1 and B2). Spoken screen-reader review remains outside automated
coverage.
