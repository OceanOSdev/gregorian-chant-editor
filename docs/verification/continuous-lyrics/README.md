# Continuous lyric entry (Stage 2)

> **Driver retired in Playwright M2.9.** `browser-check.mjs` was deleted after
> the owner accepted its [crosswalk](#playwright-migration-m29). Driver
> commands and results below are historical; recover the script with
> `git show 263fbc7:docs/verification/continuous-lyrics/browser-check.mjs`.

Verified against the real StrictMode React editor with Chromium DevTools and the
Vite development server. Run `npm run dev`, start Chromium with remote debugging
on port 9230, then run:

```sh
node docs/verification/continuous-lyrics/browser-check.mjs
```

The script mounts semantic fixtures through the existing development-only fixture
page on port 5173. It verifies native input and browser event handling:

- Keyboard-only Tab → Delete/Backspace on engraved lyrics, without mouse
  selection, Space, or programmatic focus. Deletion uses the focused lyric even
  when a different syllable remains selected.
- Minus from selected lyrics outside Lyrics mode opens continuation insertion;
  the occupied-anchor case pauses without replacing text.
- Unchanged lyric ink and no underline in selected state; a purple dashed
  selection outline and separate labeled blue keyboard-focus marker.
- L targets the focused engraved syllable with no selection, a different selection,
  or that same lyric selected. Activation preserves selection/history/anchors and
  opens existing text with a normal cursor without selecting all. Explicit L on
  an anchored note does the same; native input l remains text. Sequential entry
  still pauses at occupied anchors.
- Scoped L activation; consecutive minus, Space, and underscore entry.
- Occupied-anchor pauses, underscore skipping, and protection against replacement.
- Greek text and commit-on-click without leaving Lyrics mode.
- Native Tab traversal with the draft retained; invalid navigation retains text.
- Escape cancellation, single-click selection without editing, deliberate replacement,
  and normal collapsed cursors for Enter and real double-click editing.
- Delete, Backspace and Delete syllable button with Lyrics both active and inactive:
  music/IDs unchanged, focus and selection on the former anchor, no empty input,
  atomic undo/redo, and protection against destructive autorepeat on the focused note.
- Native Backspace/Delete inside the input change characters without deleting lyrics.
- End-of-music resumption after contextual music insertion.
- Save/Discard/Cancel history UI (Save and Cancel exercised in browser; all choices
  covered by pure reducer tests), including redo of the saved syllable.
- Composition and delimiter autorepeat guards; rejection of pasted passages.
- Dirty target deletion, preserved recovery text, and retry at a free neume.
- Stable native input DOM identity across target changes.
- No horizontal page overflow and input bounds inside a 320 px viewport.

The script saves four diagnostic screenshots in a new system temporary directory
and prints its location. Runs do not write screenshot artifacts into the repository.
It uses DevTools keyboard/text input and synthetic events for focused edge cases;
it is not a spoken screen-reader verification or exhaustive OS/IME compatibility
check. Plain TypeScript tests cover semantic transitions and invariant preservation.
No browser testing dependency was added.

## Focus versus selection

`browser-check.mjs` also checks click selection on Al → Tab/Shift+Tab to le:
selection and history stay unchanged, the panel identifies both targets, and
Delete/Backspace removes le. The explicitly labeled Delete selected syllable
button removes Al instead. The focus summary clears when focus leaves engraved
lyrics.

The Chromium checks use the configured `CHANT_EDITOR_URL` if Vite runs
on a port other than 5173.

Firefox automation was attempted with native WebDriver BiDi actions, but this
environment reported `document.hasFocus() === false` and emitted no focus events,
even while `activeElement` changed. That run is not counted as visual or focus
verification. Recheck manually in a foreground Firefox window: click Al, Tab to
le, confirm the panel names both roles, Shift+Tab back, then Tab to le and delete.
The selected-syllable button should instead delete Al after focus moves to it.

Focus/selection feedback does not synchronize selection with focus or change
command targets. Space inside a lyric input remains a word delimiter. Browser
checks are not a spoken screen-reader verification.

## Anchored music deletion (ported from Stage 1)

Maintenance A (2026-11-13) ported the historical
[Stage 1 scenario](../lyric-anchors/README.md) to the current UI as the final
section of `browser-check.mjs`, using actual DevTools pointer clicks and keys:

- A fresh lyricless, music-free fixture; **Insert Punctum** adds one neume
  and focuses its note. L on that note opens `#lyric-input` targeting its
  neume ID; typing `Ky` and Enter anchors one syllable there. **Done** leaves
  Lyrics mode.
- Selecting the anchored note and inserting another Punctum adds a lyricless
  neume; the existing syllable keeps its ID, text and anchor.
- A pointer click selects and focuses the anchored note itself (`aria-pressed`
  on that note, no lyric selected, no input); Delete removes the neume and its
  syllable together. The surviving neume keeps its ID, note ID and pitch.
- One Undo restores the exact pre-deletion neumes and syllable (same IDs, text
  and anchor) and re-renders the lyric; one Redo removes both again and leaves
  nothing to redo. Further undos step back through the separate insertion and
  syllable entries, confirming the deletion is one history entry.
- No horizontal page overflow at 320 px.

Semantic assertions read the editor's own autosaved document (the fixture
clears it on mount), alongside rendered `data-neume-id`/`data-syllable-id`
anchors. Occupied-anchor protection, previously checked through the Stage 1
Add button, remains covered by the Stage 2 scenarios above.

The whole driver, including all earlier scenarios, passed in headless Chromium
against `npm run dev` on 2026-11-13. No Firefox or screen-reader run is claimed.

Owner-accepted 2026-11-13 in PR #77 (verified implementation revision
`49012eb`).

## Playwright migration (M2.9)

Status: **accepted and retired.** The owner approved this crosswalk and its
removals (A, C, E, G, I and J) on 2026-11-30, together with C1 at 1440px as a
hosted `@smoke` test; the driver was removed from the runner manifest and
deleted. Under the [M2 plan](../../plans/playwright-m2-migration.md), each
scenario in `browser-check.mjs` maps below to a test in
[`tests/e2e/continuous-lyrics.spec.ts`](../../../tests/e2e/continuous-lyrics.spec.ts),
to Vitest, or to a justified removal. The spec runs on the development fixture
in **Chromium and Firefox**; the driver ran in Chromium only. It reuses
`dev-fixture.ts`, `punctum-score.ts`, `score.ts`, `preview-document.ts`
(history and title controls) and `palette.ts` (`clickNote`, `savedDocument`,
`noteProperties`, `announcement`), and adds
[`tests/e2e/helpers/lyrics.ts`](../../../tests/e2e/helpers/lyrics.ts), shared
with `lyric-move.spec.ts` (lyric fixtures and locators, lyric and Lyrics-mode
note clicks that first close note properties, native Tab traversal, caret and
input-containment checks). Results, negative controls and browser findings for
both M2.9 drivers are [below](#m29-results-negative-controls-and-browser-findings).

**Input methods.** The driver dispatched DOM `click` and `keydown` events,
called `focus()`, `select()` and `setSelectionRange()`, and inserted text
through CDP. The spec uses native pointer clicks and double-clicks, native
keys (`keyboard.type`, `press`, held `down`), native Tab/Shift+Tab traversal
and native clipboard shortcuts. `page.evaluate` only reads state with no
user-facing view (selection range, rendered IDs, the autosaved document,
computed styles). `keyboard.insertText` is used only for text containing a
space, which cannot be typed (Space is the word delimiter) or pasted, and
arrives as IME or autocorrect text would. Synthetic events remain only for
the `isComposing` guard, and that test's name says so.

Spec tests:

- **C1** "L on a focused note starts entry; minus, underscore and Space
  advance; occupied anchors pause; Greek text, click commit, Tab and invalid
  navigation"
- **C2** "Enter edits a selected lyric with a normal caret; deliberate
  replacement; the committed syllable stays selected; minus pauses at an
  occupied anchor"
- **C3** "replacement typing keeps its first character even when it equals
  the old text"
- **C4** "Ctrl/Cmd+Z inside the lyric input stays native: no semantic history
  prompt or Undo"
- **C5** "end-of-music entry resumes after contextual insertion; a dirty draft
  resolves Undo through Cancel, Discard and Save"
- **C6** "Enter and underscore marked isComposing neither commit nor advance
  (synthetic guard check)"
- **C7** "Chromium IME: Enter while composing neither commits nor advances;
  Enter after composition saves" (Chromium only; see removal G)
- **C8** "a native paste of two words is rejected, one syllable is accepted; a
  held underscore advances once"
- **C9** "deleting a dirty draft's target preserves its text for Retry at a
  free neume; the input keeps its DOM identity; 320px containment"
- **C10** "Tab reaches an engraved lyric and Delete/Backspace deletes it
  without selection, keeping every neume" (two tests)
- **C11** "Delete/Backspace deletes the focused lyric, not a different
  selected one" (two tests)
- **C12** "L edits the focused lyric with no/al/le selection, preserving
  selection, history and anchors" (three tests)
- **C13** "L on an anchored note opens its existing text with a caret; in the
  input, l is ordinary text"
- **C14** "minus on a selected lyric outside Lyrics starts continuation entry;
  an occupied next anchor pauses without replacement"
- **C15** "selection keeps the lyric ink, with a purple highlight and a
  separate labelled blue focus cue"
- **C16** "Tab browsing from a clicked selection names both targets;
  Delete/Backspace acts on focus (Lyrics inactive/active)" (four tests)
- **C17** "focus leaving engraved lyrics clears the focus summary; Delete
  selected syllable acts on the selection"
- **C18** "a clicked lyric is deleted by Delete/Backspace/button (Lyrics
  inactive/active): music kept, anchor selected and focused, held key safe,
  atomic Undo/Redo" (six tests)
- **C19** "Enter and a real double-click open a collapsed caret; native
  Backspace/Delete edit characters, never the syllable"
- **C20** "an open lyric input fits at 1440px and 320px without horizontal
  overflow"
- **C21** "deleting an anchored note removes its syllable atomically;
  Undo/Redo restore exact IDs, text and anchors with separate history
  boundaries"

All run at 1440 × 1100 unless they resize to 320px.

| #   | Legacy scenario (lines)                                                                                                                                                                                                                                                           | Coverage                                                                                                                                                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | L on note 0 opens an empty input; Al, minus, underscore, le, Space, lu, minus pauses at the occupied n4 (114–127)                                                                                                                                                                 | C1, native click then L (the driver also called `focus()`; removal C). Stronger: the input has focus, Lyrics is pressed, each target neume is checked, the pause shows "Already anchored", and the saved document has the exact anchors.          |
| 2   | Typing x while paused changes nothing (128–129)                                                                                                                                                                                                                                   | C1.                                                                                                                                                                                                                                               |
| 3   | Underscore at the occupied anchor skips it; the next insertion starts a word (130–137)                                                                                                                                                                                            | C1, with the target neume n5.                                                                                                                                                                                                                     |
| 4   | Greek Κύ; clicking note 7 commits it without leaving Lyrics (138–140)                                                                                                                                                                                                             | C1, native click on note 7's pointer target. Stronger: Lyrics stays pressed and the draft retargets n7.                                                                                                                                           |
| 5   | A draft survives native Tab out of the input; Lyrics returns focus to it (141–146)                                                                                                                                                                                                | C1, with the draft text checked after resuming.                                                                                                                                                                                                   |
| 6   | Invalid text ("two words") blocks clicking note 8 and keeps focus (147–151)                                                                                                                                                                                                       | C1. Ctrl/Cmd+A replaces `select()`; `insertText` as described above. Stronger: the target stays n7.                                                                                                                                               |
| 7   | Escape cancels the draft; earlier commits remain (152–154)                                                                                                                                                                                                                        | C1. Stronger: Lyrics is no longer pressed, and the saved anchors and neume IDs are exact.                                                                                                                                                         |
| 8   | Click the existing lyric, Enter, replace with ri, Enter; focus returns to the engraved lyric (155–164)                                                                                                                                                                            | C2, native click. Stronger: the click selects without opening an input, the Enter caret is collapsed at the end, and the committed lyric is selected.                                                                                             |
| 9   | Typing s then an on the selected lyric replaces it with san (165–169)                                                                                                                                                                                                             | C2, native typing.                                                                                                                                                                                                                                |
| 10  | Minus from the selected lyric pauses at the occupied next anchor; Done (170–172)                                                                                                                                                                                                  | C2. The driver's n5 was occupied by Κύ from scenario 4; C2 mounts that occupant itself. Stronger: the pause message and Lyrics leaving its pressed state.                                                                                         |
| 11  | A one-letter lyric s: typing s, an gives san (the first replacement character is not reselected) (174–183)                                                                                                                                                                        | C3. Stronger: the caret is at the end.                                                                                                                                                                                                            |
| 12  | A synthetic Ctrl+Z keydown in the input is not prevented (184–189)                                                                                                                                                                                                                | C4, behavioural (removal J): native Ctrl/Cmd+Z in an input holding a dirty draft opens no history prompt, leaves the committed lyric and Undo availability unchanged, and keeps focus.                                                            |
| 13  | End of music: minus after the last neume shows "End of music" (191–201)                                                                                                                                                                                                           | C5. Stronger: no input is open and Lyrics stays pressed.                                                                                                                                                                                          |
| 14  | Insert Punctum resumes entry with focus in an empty input (202–205)                                                                                                                                                                                                               | C5, native click. Stronger: the pending continuation boundary is kept.                                                                                                                                                                            |
| 15  | Undo with a dirty draft opens the prompt; Cancel history keeps le; Save draft then undoes it; Redo restores it (206–215)                                                                                                                                                          | C5. Adds the browser path for Escape dismissing the prompt and for Discard draft, which the record said were covered only by `syllable-workflow.test.ts` ("prompts before history and supports cancel, discard and save atomically").             |
| 16  | Synthetic compositionstart, Enter and underscore with `isComposing`, compositionend: nothing commits (226–230)                                                                                                                                                                    | C6 in both browsers (synthetic guard, named as such), plus C7: genuine Chromium composition through CDP `Input.imeSetComposition`, as in `document-title.spec.ts`. Firefox: removal G.                                                            |
| 17  | A synthetic paste of "two words" is cancelled (231–237)                                                                                                                                                                                                                           | C8, native Ctrl/Cmd+V from the browser clipboard (text copied natively from the title input). Stronger: the visible rejection message, and a valid one-syllable paste is accepted.                                                                |
| 18  | A synthetic underscore keydown with `repeat` does not advance (238–244)                                                                                                                                                                                                           | C8, a native held key (Playwright marks later `keydown`s of a held key as `repeat`). Stronger: the first keydown advances exactly once.                                                                                                           |
| 19  | Deleting the draft's target note (dispatched Delete) enters recovery with "Your text is preserved" (245–255)                                                                                                                                                                      | C9: native Shift+Tab back to the selected target note, then Delete. Stronger: the neume selection is asserted before deleting, and no syllable is created.                                                                                        |
| 20  | Select note 11 and Retry at selected neume reopens Κύ at n11 (256–262)                                                                                                                                                                                                            | C9, native clicks.                                                                                                                                                                                                                                |
| 21  | The input is the same DOM node after keyboard target navigation, which commits the text (263–274)                                                                                                                                                                                 | C9: native Shift+Tab to note 0 and Enter, compared through a held element handle. Stronger: the same node also survives the 320px reflow, and the committed text is checked.                                                                      |
| 22  | 320px: no horizontal overflow, the input inside the viewport (275–302, twice)                                                                                                                                                                                                     | C9 and C20 (the repeated check is merged).                                                                                                                                                                                                        |
| 23  | Tab-only traversal to Ky; not selected, no input, Lyrics inactive; Delete or Backspace removes it, keeps 6 neumes and focuses note 2 (307–343)                                                                                                                                    | C10. Exact neume IDs replace the count.                                                                                                                                                                                                           |
| 24  | Tab to Ky, Space selects it, Tab to ri; Delete or Backspace removes ri, not Ky, and focuses note 4 (345–380)                                                                                                                                                                      | C11.                                                                                                                                                                                                                                              |
| 25  | L on the focused le with no selection, Al selected or le selected: Lyrics active, input le with a collapsed caret; selection, lyrics, neumes, Undo unchanged; x does not commit (382–438)                                                                                         | C12, native clicks and Tab. Stronger: the input has focus, the caret is at the end, and x is inserted ("lex").                                                                                                                                    |
| 26  | Explicit L on the anchored note 1 opens Al with a collapsed caret (439–451)                                                                                                                                                                                                       | C13, native Tab to the note (removal C). Stronger: the caret is at the end and the note is not selected.                                                                                                                                          |
| 27  | In the lyric input, l is ordinary text (452–462)                                                                                                                                                                                                                                  | C13, from a lyricless note reached by Tab.                                                                                                                                                                                                        |
| 28  | Minus on a selected lyric outside Lyrics opens continuation entry at n3; ri commits (466–487)                                                                                                                                                                                     | C14.                                                                                                                                                                                                                                              |
| 29  | The same path pauses at an occupied n3: no input, Lyrics active, "Already anchored" (488–504)                                                                                                                                                                                     | C14. Stronger: Undo stays disabled.                                                                                                                                                                                                               |
| 30  | Selected and focused lyric: ink unchanged, no underline, no outlines, the "Keyboard focus" cue shown, selection and focus colours differ, `:focus-visible` (505–535)                                                                                                              | C15 in both browsers. Stronger: after Tab away the cue is hidden. Screenshot: removal A.                                                                                                                                                          |
| 31  | After Tab away the selected group remains (543–547)                                                                                                                                                                                                                               | C15.                                                                                                                                                                                                                                              |
| 32  | Click Al, Tab to le, with Lyrics inactive and active: selection kept, no input, Undo disabled, the panel names both targets, only le shows focus; Shift+Tab and Tab; Delete/Backspace removes le, focuses its note, clears the summary, keeps the neumes; Undo restores (552–652) | C16, native clicks. With Lyrics active the floating input covers the first syllables at the start of the lyric row, which the driver's dispatched click ignored; C16 anchors Al and le on n8 and n11 (14 punctums) in both modes. See finding B3. |
| 33  | Click Al, Tab twice: the focus summary disappears; Delete selected syllable deletes Al (653–676)                                                                                                                                                                                  | C17.                                                                                                                                                                                                                                              |
| 34  | Click Kyrie, with Lyrics inactive and active, and delete it by Delete, Backspace or the button: no input, neumes unchanged, note 11 focused, n11 selected, Lyrics unchanged; a repeat Delete keeps 14 neumes; Undo/Redo (678–747)                                                 | C18, native click and held keys. Stronger: the saved document has no syllables and unchanged neumes; Redo is then exhausted. For the button path the driver dispatched a repeat Delete after the click: removal I.                                |
| 35  | Enter opens a collapsed caret; Backspace and a selected-first-character Delete edit text only; Escape keeps Kyrie (748–777)                                                                                                                                                       | C19. Home and Shift+ArrowRight replace `setSelectionRange` (removal E). Stronger: the caret is at the end and Undo stays disabled.                                                                                                                |
| 36  | A real double-click opens a collapsed caret (778–803)                                                                                                                                                                                                                             | C19, `dblclick()`. Stronger: the input has focus and the caret is at the end.                                                                                                                                                                     |
| 37  | An open input at 1440px and 320px, no overflow, input inside the viewport; desktop and mobile screenshots (812–856)                                                                                                                                                               | C20. Stronger: the input is checked at 1440px too, and keeps its text and focus across the resize. Screenshots: removal A.                                                                                                                        |
| 38  | Stage 1 port: Insert Punctum into an empty score; L, Ky, Enter anchor it; Done; another Punctum; click the anchored note; Delete removes neume and syllable; Undo/Redo exact; three further undos and redos; 320px overflow (857–1025)                                            | C21, with the same exact saved-document comparisons. Stronger: note properties are shown for the clicked note.                                                                                                                                    |

### Proposed removals and method changes

- **A. Diagnostic screenshots** (`keyboard-selection`, `focus-vs-selection`,
  `desktop`, `mobile`). These were human-review aids written to a temporary
  directory. They are replaced by the computed-style, focus and containment
  assertions above. Playwright keeps a screenshot and trace for any failure.
- **C. Programmatic focus.** `focus()` on notes is replaced by native clicks
  or Tab traversal. This is stronger, because it exercises the documented
  browser traversal.
- **E. `select()` and `setSelectionRange()`** are replaced by native
  Ctrl/Cmd+A, Home and Shift+ArrowRight.
- **G. Real IME composition in Firefox.** Playwright has no composition API
  for Firefox. As in `document-title.spec.ts` (M2.2), C7 is skipped in
  Firefox with a scoped, commented `test.skip`. The handler guard is covered
  in both browsers by C6. The driver never ran in Firefox, so no Firefox
  coverage is lost.
- **I. Repeat Delete after the Delete selected syllable button** (one leg of
  scenario 34). The driver dispatched a `repeat` keydown to the focused note
  after a pointer click; no held key exists in that sequence. The contract
  ("Holding the deletion key does not delete music through autorepeat after
  focus moves to the note") concerns keyboard deletion, which C18 covers with
  a real held Delete and Backspace in both Lyrics states (negative control
  NC5). The button path keeps its other assertions.
- **J. The Ctrl+Z `defaultPrevented` check** is replaced by its user-visible
  meaning (scenario 12). Whether the browser's own input undo then changes the
  text is browser-owned and not asserted.

Vitest seams for the same contracts, unchanged: `syllable-workflow.test.ts`
(sequential entry, pauses, recovery, end-of-music, history resolution,
focused deletion and L from focus), `lyric-entry-keyboard.test.ts` (key
scoping, composition, modifiers and repeat), `lyric-anchors.test.ts` (atomic
anchored deletion) and `lyric-focus-cue.test.ts`.

### M2.9 results, negative controls and browser findings

Shared by this record and the
[lyric-move record](../lyric-move/README.md#playwright-migration-m29).

**Same-revision comparison.** The two legacy drivers passed in headless
Chromium through the runner on 2026-11-30 at `master` `263fbc7`, and again at
branch revision `b3132b6`, which changes no production code
(`continuous-lyrics` 47.4s, `lyric-move` 32.5s). The runner reports both as
unsupported in Firefox. At the same revisions both new specs passed in
Chromium and Firefox: `continuous-lyrics.spec.ts` has 33 tests per browser,
one of which (C7) is Chromium only, and `lyric-move.spec.ts` has 29 tests per
browser.

**Repeat runs.** `--repeat-each=10` in both projects (8 workers):
`continuous-lyrics.spec.ts` 650 passed, 10 skipped (C7 in Firefox), 0 failed, and `lyric-move.spec.ts` 580 passed,
0 failed. No retries are configured.

**Gate.** `npm run format:check`, `lint`, `test` (2,703 Vitest tests), `build`,
`test:verify-runner` and `git diff --check` passed. The full
`npm run test:e2e` passed (554 passed, 2 skipped: C7 and the M2.2 title IME
test in Firefox). With owner approval, C1 at 1440px joined the hosted
`@smoke` selection (9 per project; the CI minimum was raised from 8 to 9).
Alone it passed 20 of 20 runs in each browser (about 1.9s in Chromium and
3.2s in Firefox).

**After retirement** (both drivers removed from the manifest; same
production code): `format:check`, `lint`, `test` (2,703), `build`,
`test:verify-runner` (28 tests; the full preset now selects 28 runnable and 4
unsupported pairs) and `git diff --check` passed. The legacy runner's smoke
preset (`vowel-alignment` in Chromium, `audio-playback` in both browsers)
passed, and `vowel-alignment` in Firefox is reported as unsupported. The full
`npm run test:e2e` passed (554 passed, 2 skipped). Both M2.9 specs with
`--repeat-each=10` in both projects: 1,230 passed, 10 skipped (C7 in
Firefox), 0 failed. The hosted smoke selection lists 9 tests per project, and
`npm run test:e2e:smoke` passed all 18 locally.

**Negative controls.** Each was a temporary one-line change, run against the
named tests in both browsers, then discarded (`git checkout`, or a manual
reversal before the specs were committed; the specs were re-run green
afterwards).

| #    | Deliberate regression                                                                                                             | Detected by                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NC1  | Maintenance A: read the first `role="status"` instead of the editor announcement (spec change)                                    | lyric-move M1 fails in both: it reads the document status "No cached score. Not saved yet. …", not "already starts".                                                                                                                                                                                                                                                                                                                    |
| NC2  | Maintenance D: leave note properties open before clicking the middle lyric (spec and helper change)                               | M1 fails in Firefox, which refuses the click (the "Selected note properties" group and its Mora scope select intercept it). In Chromium, Playwright's actionability retries scroll until the lyric itself is uncovered and click it, so the intended lyric is selected and M1 passes. Neither browser can click the panel instead. The overlap is recorded as an annotation, not asserted (a fixture condition, not a layout contract). |
| NC2b | As NC2, with the lyric clicked by `click({ force: true })` at its centre, which skips actionability as the driver's raw click did | M1 fails in both: the click lands on the panel and the middle lyric is never selected (`aria-pressed` stays `false`). This shows the outcome assertion, not the overlap, carries the protection.                                                                                                                                                                                                                                        |
| NC3  | PR #107 / issue #121: reveal pointer-press focus (drop `!pointerFocus` in `ScoreSvg`)                                             | lyric-move M13 fails in both: the window scrolls by 5px during the held press in the bottom reveal margin.                                                                                                                                                                                                                                                                                                                              |
| NC4  | Focused lyric deletion falls back to the selected syllable (`ChantEditor` `onDeleteSyllable`)                                     | C11 and C16: 12 failures across both browsers (the wrong syllable is deleted).                                                                                                                                                                                                                                                                                                                                                          |
| NC5  | Remove the autorepeat guard on note Delete/Backspace (`NeumeControl`)                                                             | C18 keyboard paths: 8 failures across both browsers (held repeats delete the anchor neume).                                                                                                                                                                                                                                                                                                                                             |
| NC6  | L on a focused lyric falls back to the selection when a syllable is selected (`ChantEditor` start-lyrics)                         | C12 with Al or le selected: 4 failures across both browsers. The no-selection case still passes, as expected.                                                                                                                                                                                                                                                                                                                           |
| NC7  | Shrink the move pointer target to the neume's unpadded bounds (`NeumeControl` `.score__move-hit-target`)                          | lyric-move M3 and M4: all 22 fail in both browsers, because the padding edge belongs to no neume and the cue and target bounds differ. A first version of M3 measured the pointer target itself and missed this regression; it now measures the drawn cue, as the driver did.                                                                                                                                                           |

**Browser findings.**

- **B1. Firefox focus works under Playwright.** The record above describes
  `document.hasFocus() === false` and missing focus events under WebDriver
  BiDi. Under Playwright Firefox, native Tab and Shift+Tab reach SVG notes and
  lyrics. `toBeFocused`, `:focus-within` (the focus cue) and `:focus-visible`
  behave as in Chromium, and every focus assertion passes strictly. This
  matches the M2.5 finding in
  [editor interactions](../../editor-interactions.md#focus). No Firefox skip
  was needed apart from removal G.
- **B2. `getBBox()` of a clip-path rectangle.** Firefox returns 0×0 for an
  unrendered `<rect>` inside `<clipPath>`; Chromium returns its geometry. The
  lyric-move driver's clip arithmetic would therefore have been wrong in
  Firefox. The spec reads the rectangle's `x`/`y`/`width`/`height` attributes,
  which are in the same user space. This is a measurement difference, not a
  product defect: the clipped hit testing itself passes in Firefox.
- **B3. The floating lyric input covers neighbouring engraved syllables.**
  While a draft is open, the input (about 13rem wide) sits just above the
  lyric baseline near its target and covers the following syllables (for
  example Al on n1 while drafting at n0), so a pointer cannot select them
  until the draft is resolved. The driver's dispatched clicks bypassed this.
  It does not contradict the documented contract ("appears near the selected
  neume's lyric position"), so it is recorded for the owner, not as a defect.
- **No product defect was found.** Every failure during the port was an
  outdated driver assumption (dispatched events through covering elements,
  note selection in Lyrics mode, which selects the neume rather than the
  note, and Document controls blocked during a draft) or the measurement
  difference in B2.
