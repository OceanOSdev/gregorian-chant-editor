# Musical passage clipboard verification

> **Retired in Playwright M2.6.** `browser-check.mjs` was deleted after the owner
> accepted its [crosswalk](#playwright-migration-m26). Driver commands and
> results below are historical; recover the script with
> `git show 9421608:docs/verification/musical-passage-clipboard/browser-check.mjs`.

The [interaction guide](../../editor-interactions.md#musical-passage-clipboard)
owns the contract and [commands and history](../../commands-and-history.md#musical-passage-copy-and-paste)
owns the command boundary. Implementation follows the owner-approved
[plan](../../plans/musical-passage-clipboard.md) (design commit `db096a2`). No
ADR, dependency, schema version, persistence field or engraving geometry changed.

## Automated evidence (2026-11-15 UTC)

Linux, Node 24.12.0 (`.nvmrc` requests 24.18.0), Chromium 157.0.8103.38,
Firefox 146.0. Standard gate passed on the final implementation: format:check,
lint, 96 Vitest files / 2,070 tests, build (existing large-chunk warning only)
and git diff --check. All 28 verification-runner tests passed.

- `src/editor/commands/musical-passage-clipboard.test.ts` (18 tests): pure copy
  and paste, as indexed in the [testing guide](../../testing.md#musical-passage-clipboard).
  It includes every bundled example copied in full (lyrics removed) and pasted
  into an empty score with identical effective degrees and alterations.
- `src/editor/state/passage-clipboard.test.ts` (9 tests; 10 after review): reducer atomicity,
  rejection identity (history, redo, selection, focus request, clipboard),
  one-entry success, repeat paste, Undo/Redo identity, survival across a new
  session, guards in all six exclusive modes, and the shortcut predicate.

The `musical-passage-clipboard` runner driver uses native pointer and key input
(Ctrl chords via CDP and WebDriver BiDi). It checks:

- a deterministic 28-neume, lyric-bearing multi-system fixture at 1440 and 390px:
  partial-neume copy rejection, keyboard range copy, Ctrl+V after a selected
  note's neume, repeated paste after the new range, fresh IDs, identical
  contours and marks, unchanged syllables, visible focus on the final pasted
  neume below the sticky toolbar, a synthetic key-repeat keydown that does not
  paste again, Undo by Ctrl+Z and button, exact Redo bytes, and Paste button
  append at the score end;
- that the title input keeps native Ctrl+A/C/V (`defaultPrevented` false, no
  announcement, clipboard unchanged). The native text round trip into the input
  was observed in both browsers. A real document text selection with a focused
  note keeps native Ctrl+C;
- a deterministic accidental conflict: after a compatible append, pasting a
  flat-bearing B after `p0` is rejected with “Cannot paste: the copied music
  would change existing note 1 after the insertion point from B-natural to
  B-flat.”. Saved bytes, Undo/Redo availability and note selection are unchanged;
- bundled Kyrie XI loaded through the example control: the first “e‑le‑i‑son”
  (neumes 3–8, whose flat is anchored above the copied Scandicus) is copied
  with Shift+Enter/Shift+Right and pasted after the Christe “son.”, before the
  finalis. Kinds, positions and marks match, the pasted sign is fresh and
  anchored above the pasted Scandicus, and syllables and divisions are
  unchanged. A repeated paste follows, two Ctrl+Z restore the exact Kyrie
  document, and the clipboard survives New and pastes into the blank chant (the
  flat included). Reloading Kyrie XI keeps the clipboard, and a 390px paste
  keeps focus visible.

Evidence is in ignored `.verification-runs/` directories:

| Run suffix             | Coverage                                                                                | Result                         |
| ---------------------- | --------------------------------------------------------------------------------------- | ------------------------------ |
| `07-51-40-310Z-n10Qfr` | Clipboard driver, Chromium (first pass)                                                 | 1 passed                       |
| `07-53-03-475Z-9ZERiZ` | Clipboard driver, Firefox (first pass)                                                  | 1 passed                       |
| `07-57-27-762Z-Ad1Af6` | Final code: clipboard, contiguous-selection, continuous-lyrics, local-persistence; both | 7 passed, 1 unsupported; 108 s |

The continuous-lyrics driver is Chromium-only (CDP). Every run cleaned up its
processes. The full historical matrix was not rerun. The eight known baseline
failures recorded in the [contiguous selection record](../contiguous-selection/README.md)
remain separate and were not reproduced or changed here.

## Review follow-up (2026-11-15 UTC)

Addresses the two PR #88 review findings at `830b409`; same environment.

- Visible feedback: failed copy/paste explanations were only in the visually
  hidden live region. `EditorSession.clipboardFeedback` now holds the last
  failure text, rendered as one non-live line above the action buttons and
  referenced by Paste's `aria-describedby`. The live announcement still speaks
  it once. Success, a later document or selection change, and document
  replacement clear it (the clipboard survives). Rejections still change no
  document, history, redo, selection, focus or clipboard. The line occupies
  sticky-toolbar height only while shown.
- The driver now asserts that the accidental-conflict explanation (and the
  partial-copy explanation at 1440/390px) is rendered: inside the viewport,
  unclipped, opaque, topmost at its centre, not inside a live region, and
  describing Paste. It also asserts the focused note stays visible and the
  line clears after selection change and Undo, alongside the existing
  unchanged-bytes/history/selection checks (`conflict-feedback.png`).
- The variant fixture now covers every supported kind and cardinality (19
  kind/length pairs, guarded by an explicit set assertion), all three authored
  forms, mora, horizontal and vertical episemata.

Gate: format:check, lint, 96 files / 2,071 tests, build, git diff --check, and
28 runner tests passed. Run `08-07-20-184Z-visAY0`: clipboard and
contiguous-selection drivers in Chromium and Firefox, 4 passed, cleanup clean.

## Acceptance follow-up: keyboard paste with no selection (2026-11-15 UTC)

Owner acceptance found that Ctrl/Cmd+V often did nothing with no selection,
while the Paste button worked. Cause: clipboard shortcuts shared the I/T
notation scope (`.score` or `[data-notation-shortcuts]`). After New, focus
stays on the New button in Document controls; after a score-background click,
focus is `<body>` in Chromium. Neither was in scope, so the key was ignored.
Clipboard shortcuts now have their own scope: any target inside `.chant-editor`,
or nothing focused. Editable targets and a native text selection still keep
the browser clipboard. I/T scope, guards, destination rules and validation are
unchanged.

The driver previously used the Paste button for these cases. It now uses Ctrl+V
for the following, at 1440 and 390px:

- after a score-background click with nothing focused. Chromium focuses
  `<body>`; Firefox keeps focus on the previously focused note, so the driver
  then blurs explicitly to cover the nothing-focused state in both browsers;
- after Escape, with focus left on a note;
- immediately after **New** in Kyrie XI, with focus still on the New button,
  into the empty chant.

The Paste button path is kept. With the scope change temporarily reverted,
the driver failed in both browsers at the first keyboard append (default not
prevented); with the fix, runs `17-50-00-597Z-LDeSo5` and final `17-52-00-737Z-x6eeaD`
passed both. Gate: format:check, lint, 96 files / 2,071 tests, build, git diff
--check and 28 runner tests passed.

## Limitations

- Clipboard content is per running tab. It is not shared with the operating
  system or other tabs, and it does not survive a page refresh (by design).
- Paste rejects instead of compensating. For example, a copied passage that
  inherited a flat from outside the copy can paste only where the same flat is
  active; the reason is announced.
- Pasted music has no lyrics. It joins the preceding syllable, or remains
  untexted before the first anchor.
- The key-repeat check uses a synthetic `repeat: true` keydown; real
  auto-repeat timing was not exercised.
- Pre-existing clipped placement-context and lyric-move highlights are
  unrelated and unchanged.

## Owner foreground acceptance (pending)

Run `npm run dev`, then in a normal browser window at real zoom:

1. Load Kyrie XI. Click the first note of the first “e” Scandicus after
   “Kyrie”, press Shift+Enter, then Shift+Right five times (6 neumes). Press
   Ctrl/Cmd+C, or click **Copy**. Check that the announcement and the **Paste**
   count say 6.
2. Click a note of the Christe “son.” and press Ctrl/Cmd+V. Confirm that the
   eleison is duplicated before the double bar with its flat, that the pasted
   passage is highlighted, and that focus is visible on its last neume. Press
   Ctrl/Cmd+V again and check that a second copy follows the first.
3. Undo twice, then Redo twice. Confirm exact restoration and no stale
   highlight.
4. Choose **New** (or Import a file or load another example), then Paste. The
   music appears under that document's clef, preserving melody.
5. Conflict (every B in Kyrie XI is already flat): in Kyrie XI, Shift-select
   the opening “Ky” Podatus (its B carries a flat) and copy it. Choose **New**
   and enter two Puncta: any pitch, then B (the space just below the C line).
   Select the first Punctum and paste. Paste must be refused with “…would
   change existing note 1 after the insertion point from B-natural to B-flat.”
   Confirm that nothing changed, including Undo availability. With nothing
   selected, Paste at the end succeeds.
6. Edit the title and a lyric. Ctrl/Cmd+C/V must copy and paste text natively
   there, and the musical clipboard must not change.
7. Repeat steps 1–2 at a narrow window width and at 150–200% zoom. Check
   that the sticky toolbar never hides focus and that the passage highlight
   reads clearly across systems.

## Playwright migration (M2.6)

Status: **accepted and retired.** The owner approved this crosswalk and its
removals on 2026-11-30; the driver was removed from the runner manifest and
deleted. Under the
[M2 plan](../../plans/playwright-m2-migration.md), this crosswalk maps each
scenario in `browser-check.mjs` to the Playwright test that now protects it:
[`tests/e2e/musical-passage-clipboard.spec.ts`](../../../tests/e2e/musical-passage-clipboard.spec.ts),
in Chromium and Firefox. The synthetic fixtures run on the development fixture
page; bundled Kyrie XI runs on the production preview. Shared helpers are in
[`tests/e2e/helpers/passage.ts`](../../../tests/e2e/helpers/passage.ts).

The spec tests the editor's **in-app clipboard**. It never reads or writes the
operating-system clipboard, and nothing in it depends on clipboard
permissions. Native text targets are exercised separately. They must keep
the browser's own clipboard, which round-trips text and leaves the music
clipboard untouched.

| #   | Legacy scenario (lines)                                                                                                                                                                                                                                                                           | Playwright                                                                                                                                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 28-neume lyric-bearing fixture at 1440px and 390px: more than one system; Copy and Paste disabled while empty (403–412)                                                                                                                                                                           | "copy rejects a partial neume; keyboard paste after a note … at 1440px / 390px" (2). Adds: Paste is named "Paste (clipboard empty)".                                                                                                                                                                                          |
| 2   | Ctrl+C with a note selected is claimed (`defaultPrevented`), announced "Nothing copied…", and shown as visible feedback (413–420)                                                                                                                                                                 | Same tests. Stronger: the feedback line must also be unclipped, opaque, topmost at its centre and outside any live region at both widths (the driver checked "not live" only for the conflict), and Paste stays disabled.                                                                                                     |
| 3   | Keyboard range `n1`–`n3` (Shift+Enter, Shift+Right twice); the feedback clears; Ctrl+C announces "Copied 3 neumes."; nothing saved; Paste enabled as "Paste 3 copied neumes" (421–433)                                                                                                            | Same tests.                                                                                                                                                                                                                                                                                                                   |
| 4   | Ctrl+V after the selected note `n5-0` is claimed: 31 neumes, the paste lands after `n5` and before `n6`, contours and marks match, every ID is fresh, syllables unchanged, 3 selected, the final note is focused and visible (434–459)                                                            | Same tests. Adds: the "Pasted 3 neumes." announcement.                                                                                                                                                                                                                                                                        |
| 5   | A repeated Ctrl+V pastes after the new range: 34, `n6` at index 12, all IDs unique, focus on the final note (460–469)                                                                                                                                                                             | Same tests.                                                                                                                                                                                                                                                                                                                   |
| 6   | A synthetic `KeyboardEvent` with `repeat: true` is claimed but does not paste (470–475)                                                                                                                                                                                                           | Same tests, with a **real held key** (item B): the second paste is a held Ctrl+V whose second `keydown` the browser delivers with `repeat: true` and `defaultPrevented`. The document stays at 34.                                                                                                                            |
| 7   | Ctrl+Z → 31 and the range clears; the Undo button restores the original neume IDs; Redo twice restores the exact bytes (476–488)                                                                                                                                                                  | Same tests. Adds: no range after Redo, and the clipboard is unchanged.                                                                                                                                                                                                                                                        |
| 8   | Escape, then a score-background click: no range; blur to `<body>`; Ctrl+V is claimed and appends at the true end, after `n27`; the final note is focused and visible (489–507)                                                                                                                    | "with no selection, Ctrl+V and the Paste button append at the end with visible focus, at 1440px / 390px" (2). Stronger: the background click itself must clear the range (the driver pressed Escape first). The explicit blur is kept (finding 1).                                                                            |
| 9   | Escape with focus on a note; Ctrl+V appends again (508–514)                                                                                                                                                                                                                                       | Same tests.                                                                                                                                                                                                                                                                                                                   |
| 10  | Escape; the Paste button appends at the true end and focuses the final note (515–523)                                                                                                                                                                                                             | Same tests.                                                                                                                                                                                                                                                                                                                   |
| 11  | Title input: Ctrl+A, Ctrl+C and Ctrl+V are not claimed; no announcement; the clipboard is unchanged. The native text round trip was only logged (524–548)                                                                                                                                         | "native text targets keep the browser clipboard; the musical clipboard is unchanged". Stronger: the round trip is **asserted** (`Clipboard driverClipboard driver`) and passes in both browsers. Adds: the same three chords inside an open lyric draft (Enter on an engraved syllable) are not claimed and announce nothing. |
| 12  | A native document text selection with a note focused keeps native Ctrl+C; the clipboard is unchanged (549–558)                                                                                                                                                                                    | Same test. Adds: nothing is saved.                                                                                                                                                                                                                                                                                            |
| 13  | Conflict fixture: copy the flatted `p3` ("Copied 1 neume."); Escape; the Paste button appends a compatible copy carrying its own flat (560–585)                                                                                                                                                   | "an accidental conflict rejects the paste with a visible reason and changes no bytes, history or selection".                                                                                                                                                                                                                  |
| 14  | Ctrl+V after `p0` is rejected with the exact B-natural → B-flat reason, announced and visibly shown (not live, describing Paste), the focused note stays visible, and bytes, Undo/Redo availability and the `p0` selection are unchanged. One Ctrl+Z → 4 neumes and the feedback clears (586–615) | Same test. Stronger: Paste's computed accessible description must equal the reason (the driver checked the `aria-describedby` ID), the description must be gone after Undo, and the clipboard must be unchanged after the rejection.                                                                                          |
| 15  | Navigate to the dev root, wait 200 ms, stub `window.confirm`, set the Load example value and dispatch `change`, wait 600 ms (616–629)                                                                                                                                                             | Replaced (item C): `loadKyrieXI`, shared with the selection spec, opens the production preview and waits for the enabled control, the real confirmation and the saved 40-neume score. The driver has the same fixed-delay pattern that #131 records for `contiguous-selection`, although no clipboard failure was observed.   |
| 16  | Kyrie XI: copy neumes 3–8 (6) and paste after neume 18. Prefix and suffix IDs, contours and marks match; one fresh pasted flat is anchored above the pasted Scandicus; syllables and division IDs unchanged; 6 selected; focus on the final note is visible; a repeat paste → 52 (630–677)        | "bundled Kyrie XI" › "an eleison passage with an internal flat anchor duplicates after the Christe …". Same assertions.                                                                                                                                                                                                       |
| 17  | Two Ctrl+Z restore the exact Kyrie document (678–681)                                                                                                                                                                                                                                             | Same test.                                                                                                                                                                                                                                                                                                                    |
| 18  | New: 0 neumes; Paste keeps "6 copied"; the cache has no clipboard; focus stays on New; Ctrl+V pastes 6 neumes with their flat into the blank chant (682–692)                                                                                                                                      | Same test. New's real confirmation is answered through Playwright's dialog API (the driver stubbed `window.confirm`).                                                                                                                                                                                                         |
| 19  | Loading Kyrie XI again keeps "Paste 6 copied neumes" (693–695)                                                                                                                                                                                                                                    | Same test.                                                                                                                                                                                                                                                                                                                    |
| 20  | At 390px, paste after neume 38: the focused note is visible (696–702)                                                                                                                                                                                                                             | Same test. Adds: the paste is confirmed (46 neumes) before focus is checked.                                                                                                                                                                                                                                                  |
| 21  | Screenshots (`paste-after-note-*`, `paste-append-*`, `conflict-feedback`, `kyrie-paste*`) and console summaries, including the observed background-click focus (throughout, 703–714)                                                                                                              | Dropped (item A). The background-click focus difference is recorded as finding 1.                                                                                                                                                                                                                                             |

Added coverage that the driver did not have:

- "button Copy and Paste after a whole neume, and a non-musical selection that
  cannot paste". The **Copy** button copies a whole neume. A selected division
  disables Paste, and Ctrl+V explains "Cannot paste here." with visible
  feedback, no save and no history. Pasting after a selected whole neume
  inserts there and selects the single pasted neume as a whole neume.
- "pasting under a different clef keeps the melody". A passage copied under
  C3 is pasted after a C4 change. The saved staff positions are two steps
  higher, so the copied degrees are preserved
  ([contract](../../editor-interactions.md#musical-passage-clipboard): "Pasted
  notes keep their copied degrees under the effective destination clef").
- "the clipboard survives Import but not a page refresh". After a real
  Import through the file input with its confirmation, Paste keeps the copy.
  After `page.reload()`, it is "Paste (clipboard empty)" and disabled.

### Removals and replacements (approved)

- **A. Review screenshots and console summaries.** They were never asserted.
  The visual feedback they captured is asserted geometrically in items 2 and 14.
- **B. The synthetic repeat event becomes a real held key.** Playwright's
  second `keyboard.down('v')` makes the browser deliver a trusted `keydown`
  with `repeat: true`. The spec asserts that `keydown` was observed, claimed
  and did not paste. Real OS auto-repeat timing is still not exercised (see
  Limitations above).
- **C. Fixed waits, the `window.confirm` stub and programmatic `change`.**
  These become Playwright readiness, real dialogs and `selectOption` (item
  15).
- **D. Kyrie XI moves from the dev server root to the production preview,**
  as in the selection spec. The synthetic fixtures stay on the dev fixture
  page.
- **E. CDP editing commands** (`commands: ['selectAll' | 'copy' | 'paste']`)
  become plain Ctrl+A, Ctrl+C and Ctrl+V presses. Both Playwright browsers
  perform the native operation, which item 11 now asserts.
- **F. The `[data-driver-target]` marker** used to click action buttons
  becomes role and accessible-name locators.
- **V. Pure logic stays in Vitest, unchanged:**
  - `musical-passage-clipboard.test.ts`: every neume variant and modifier,
    internal-division capture, clef omission and destination clef slots,
    paste boundaries, ID validation, sign copying and anchor fallback,
    pitch-conflict rejections in both directions, register-specific B, word
    resets, existing-anchor invalidation, unrepresentable positions and every
    bundled example round trip.
  - `passage-clipboard.test.ts`: rejection identity (document, history, redo,
    selection, focus request, clipboard), one history entry per paste, repeat
    paste, Undo/Redo identity, survival across a new session, never persisted,
    the guards in all six exclusive modes and the feedback lifecycle.
  - `editor-shortcuts.test.ts`, "document bubble: clipboard": Ctrl and Cmd,
    extra modifiers, composition, inputs, selects, contenteditable and
    targets outside the editor.

The `window` keydown listener that records `defaultPrevented` and `repeat` is
kept as a read-only observation seam, as in the driver. It is installed with
`page.evaluate` and runs after every editor listener. A user cannot see the
difference between a claimed shortcut and native text handling directly.
Releasing focus with `blur()` after the background click (item 8) is
justified setup for finding 1.

### Results (M2.6, 2026-11-25)

Implementation commit `6eca585`, in the environment and runs recorded in the
[contiguous selection record](../contiguous-selection/README.md#results-m26-2026-11-25).
Legacy `musical-passage-clipboard` passed in all 4 runs in both browsers
(22.8–23.4 s in Chromium, 26.2–26.5 s in Firefox). The spec's 10 tests per
browser passed in each run. Per test: 1.6–4.9 s in Chromium and 2.4–6.1 s in
Firefox. They are included in the 340/340 `--repeat-each=10` result and both
full `test:e2e` runs.

Negative controls, each a single production-line change in a temporary
detached worktree at `6eca585`, which was removed afterwards:

| Mutation                                                                                          | Result                                                                                                                   |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Narrow the clipboard scope back to the I/T notation scope (`ChantEditor.tsx`; the acceptance fix) | 6 failures, the same 3 tests in both browsers: no-selection append at 1440px and 390px, and Kyrie XI (Ctrl+V after New)  |
| Repeat the paste on a held key (`editor-shortcuts.ts`)                                            | 4 failures: the keyboard-paste test at both widths, in both browsers                                                     |
| Make the feedback line a live region (`EditorActionBar.tsx`)                                      | 8 failures: the partial-copy test at both widths, the non-musical selection test and the conflict test, in both browsers |

### Retirement verification (M2.6, 2026-11-30)

See the
[contiguous selection record](../contiguous-selection/README.md#retirement-verification-m26-2026-11-30),
which covers both drivers' retirement commit `e57eac9`. The 20 clipboard
tests per repeat passed in every run, and the tagged 1440px test passed in
every `@smoke` run.

### Browser-specific findings

1. After a score-background click, Chromium focuses `<body>` and Firefox
   keeps focus on the previously focused note. The spec blurs explicitly
   (the driver's approach) so that "nothing focused" is covered in both
   browsers. Firefox's retained note focus is acceptable under the
   [contract](../../editor-interactions.md#musical-passage-clipboard), since
   any target inside the editor is in clipboard scope.
2. The native text round trip in the title input works in both Playwright
   browsers, as the driver observed, and is now asserted.
3. A held key in Playwright delivers `repeat: true` in both browsers.
4. No browser-specific skip or `test.fail()` was needed.

### Owner decisions (2026-11-30)

1. Removals A–F are approved as described.
2. The 1440px "copy rejects a partial neume; keyboard paste after a note …"
   test is tagged `@smoke` (see the
   [testing guide](../../testing.md#e2e-smoke-playwright)).
