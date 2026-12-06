# Stage 9A: Bistropha and Tristropha implementation record

> **Retired in Playwright M2.7.** `browser-check.mjs` was deleted after the owner
> accepted its [crosswalk](#playwright-migration-m27). Driver commands and
> results below are historical; recover the script with
> `git show 9d5906c:docs/verification/repeated-note-neumes/browser-check.mjs`.
>
> **M2.16 (2026-12-05).** `render-comparison.mjs` was deleted as superseded ([diagnostic-script audit](../../plans/playwright-m2-diagnostic-audit.md)). Commands and results below that use it are historical; recover with `git show 140a29e:docs/verification/repeated-note-neumes/render-comparison.mjs`. Its committed board and crops stay.

Status: **implementation-complete and owner-accepted (2026-11-13)** in PR #74,
under the committed [plan](../../plans/stage-9a-repeated-note-neumes.md) and
[ADR 0022](../../adrs/0022-explicit-repeated-note-neumes.md). See
[owner acceptance](#owner-acceptance-2026-11-13) for its basis and the checks
not performed. The original mora reference gate report
(commit `c8bd51c`) is preserved unchanged in substance as
[gate-investigation.md](gate-investigation.md).

## Owner decision

On 2026-11-12 the owner approved **none-only mora** for Bistropha and
Tristropha (gate option 1). This is an initial authoring-scope restriction, not
a claim that historical repeated-note morae are prohibited. It is recorded in
the plan's owner clarification, ADR 0022 and the Stage 9A extension note in
ADR 0018. Every existing mora pattern is unchanged.

## What is implemented

- Explicit `bistropha`/`tristropha` kinds with fixed two/three-note tuples of
  distinct stable IDs at one written staff position; one neume ID and one lyric
  boundary per group.
- Exhaustive mora dispatch (`domain/mora.ts`): both kinds offer only `none`;
  commands and native decoding reject every nonempty subset. The contextual
  note editor disables the mora select with an explanation.
- Independent horizontal and vertical episemata per constituent; no authored
  Virga/Inclinatum/Quilisma overrides.
- Single-note moves that break equality are rejected with no history entry and
  an announcement directing the author to whole-neume movement; whole-neume
  moves transpose the group. That announcement is limited to single-note moves,
  so a rejected whole-group move is not misreported as a unison violation.
- Deleting a constituent normalizes Tristropha → Bistropha → Punctum, keeping
  the neume ID, surviving note objects/order, marks and anchors.
- ADR 0021 accidentals apply unchanged; the earliest matching B owns the sign.
- Measured geometry (`layout/neumes/repeated-notes.ts`): original 12-unit
  Punctum heads at 18-unit origins, no connector, adjacent hit columns. The
  same geometry drives score ink, ghosts, palette icons, signs, lyrics and
  wrapping.
- Punctum split control (`components/PunctumMenu.tsx`): primary always arms
  ordinary Punctum; the chevron menu arms the exact variant without editing.
- Native v6 writes; exact v1–v5 readers reject both new kinds.

## Reference comparison

`comparison.png` combines, without redrawing notation:

- Sister Demetria, _Basic Gregorian Chant and Sight Reading_ (1960), printed
  p. 70 (Bistropha between Clives; square Tristropha beside the excluded
  Trivirga) and p. 71 Ex. 115 (repeated groups, adjacent neumes, ictus).
- An actual editor screenshot (`editor-engraving.png`, cropped from the
  browser driver's 1440px `engraving-1440.png`): line/space Bistropha and
  Tristropha and both episema kinds.
- Gregorio 6.0.0 / Greciliae renderings of `cases.gabc` (square heads) and
  `stropha-cases.gabc` (excluded stropha alternate), composed by
  `comparison.tex`.

Regenerate the board with
`node docs/verification/repeated-note-neumes/render-comparison.mjs <driver-output-dir>`
(requires ImageMagick `convert`). The comparison is qualitative: it supports
the square-head, disconnected profile and similar intra-group spacing; it is
not a measured typographic match and makes no claim about historical
performance or mora placement.

## Actual verification (2026-11-13)

Repository gate: `npm run format:check`, `npm run lint`, `npm test` (83 files,
1,741 tests) and `npm run build` passed.

Browsers: headless Chromium 157 (CDP) and Firefox 146 (BiDi), disposable
profiles, production `vite preview` of the same build, run sequentially.

| Driver                                         | Chromium | Firefox |
| ---------------------------------------------- | -------- | ------- |
| `repeated-note-neumes/browser-check.mjs`       | pass     | pass    |
| `b-accidentals/browser-check.mjs`              | pass     | pass    |
| `b-accidentals/acceptance-browser-check.mjs`   | pass     | pass    |
| `bundled-example/browser-check.mjs`            | pass     | pass    |
| `local-persistence/browser-check.mjs`          | pass     | pass    |
| `note-modifiers/browser-check.mjs`             | pass     | pass    |
| `note-shapes/browser-check.mjs`                | pass     | pass    |
| `vertical-episemata/browser-check.mjs`         | pass     | pass    |
| `vertical-episemata/context-browser-check.mjs` | pass     | pass    |
| `clefs`, `continuous-lyrics` (dev server)      | pass     | n/a     |
| `mid-score-clefs`, `divisions` (dev server)    | pass     | pass    |
| `lyric-anchors`, `lyric-move` (dev server)     | fail     | n/a     |

The Stage 9A driver covers, at 1440px and 320px: primary Punctum always
re-arming ordinary Punctum; chevron open, Escape, Tab and outside-pointer
dismissal with unchanged storage bytes; keyboard Right Arrow/Enter/End/Enter
selection; exact ghosts and repeated one-click placement of both kinds; T/I
recall of the remembered variant; disabled mora with explanation; independent
episemata and canonical B ownership; rejected single-note move with its
announcement; whole-group move; constituent deletion normalization with
undo/redo; v6 reload, export and import; no horizontal overflow and one
toolbar Tab stop.

`lyric-anchors` (a self-described historical Stage 1 driver) and `lyric-move`
fail at the same assertions (lines 48 and 189) on an untouched worktree of
`c8bd51c`, which has the same source as `master`. They are stale pre-existing
drivers, not Stage 9A regressions. The dev-server drivers hardcode their ports;
they were run from port-substituted copies with no other edits.
`storage-review.mjs` and the optional `CHANT_LEGACY_URL` v4-build check were
not run.

## Review revision: split-button lifecycle (2026-11-13)

The owner's review of `433ae6d` reported two split-button findings. Both were
reproduced before changing code, in headless Chromium 157 and Firefox 146 at
1440px, with identical results in both browsers:

1. With Tristropha armed and the menu reopened, clicking primary Punctum armed
   Punctum and wrote nothing, but the menu stayed open. The open-menu effect,
   which also depended on `active`/`remembered`, then moved focus onto the
   "Punctum" menu item. A further consequence: the next chevron click closed the
   stale menu instead of opening it.
2. A score click used only to dismiss the menu edited nothing, but it left
   focus on `<body>`. Afterwards `I` inserted nothing and `T` did nothing.

The fix in `PunctumMenu.tsx`: an item receives focus only when the menu opens.
Activating the primary button closes the menu, and focus stays on the primary
button. A dismissal-only score click returns focus to the chevron. Clicks on
other controls keep native focus.

The Stage 9A driver now checks, at 1440px and 320px in both browsers:

- After a primary click with the menu open, the menu is closed, Punctum is the
  pressed tool, focus is on the primary button and storage bytes are unchanged.
  The next chevron click opens the menu.
- After a score dismissal, storage is unchanged, focus is on the chevron, and
  `I` and `T` then work.
- An exposed palette control clicked while the menu is open receives focus.

The primary-click check failed against the pre-fix build. With the fix, the
gate passed again (format, lint, 1,741 tests, build), and the Stage 9A driver
passed in Chromium and Firefox. The other regression drivers were not rerun for
this focused revision.

At 320px the open menu covers wrapped neighbouring palette buttons, so a click
there selects the menu item underneath. The menu is on top, so this is the
intended behavior. The driver chooses an exposed control for the focus check.

## Follow-up maintenance

The pre-existing `lyric-anchors` and `lyric-move` driver failures are out of
scope for this PR. Repair or retire those drivers in separate maintenance work.

## Owner acceptance (2026-11-13)

The owner accepted the final review of PR #74 at `9032837`. Both split-button
review findings are resolved. The owner accepted the automated Chromium/Firefox
verification and the qualitative historical engraving comparison above in lieu
of additional owner manual testing for this milestone.

The following checks were **not performed**; no claim is made that they passed:

- Foreground owner interaction in Chromium and Firefox: real-pointer chevron
  and variant use, placement, I/T recall and Escape/Tab dismissal.
- Actual screen-reader testing of the menu, active variant, constituent labels,
  disabled mora select and its explanation, and the unison-rejection message.
- A measured typographic comparison against the printed sources. The board
  above is qualitative only.

## Remaining limitations

- Mora authoring is unavailable for both kinds (owner-approved scope limit).
- Historical stropha silhouettes, bivirga/trivirga, oriscus/pressus and GABC
  interchange remain out of scope.
- Older builds cannot read v6 files, including v6 files without new kinds.

## Playwright migration (M2.7)

Status: **accepted and retired.** The owner approved this crosswalk and its
removals on 2026-11-30; the driver was removed from the runner manifest and
deleted. Under the
[M2 plan](../../plans/playwright-m2-migration.md), each scenario in
`browser-check.mjs` maps to a test in
[`tests/e2e/repeated-note-neumes.spec.ts`](../../../tests/e2e/repeated-note-neumes.spec.ts),
to Vitest, or to a justified removal. The spec runs on the production
preview in Chromium and Firefox, and every test runs at 1440px and 320px, as
the driver did. Shared helpers are in
[`tests/e2e/helpers/palette.ts`](../../../tests/e2e/helpers/palette.ts),
which the Pes subpunctis and compound directional specs also use.

Spec tests (each "at 1440px" and "at 320px"):

- **R1** "the Punctum menu browses, dismisses and switches tools without
  editing the score"
- **R2** "Bistropha and Tristropha preview every head, place same-pitch
  groups and stay armed for recall"
- **R3** "keyboard-only variant choice inserts with I; refresh, Export and
  Import keep the bytes; an older format is rejected"
- **R4** "constituents carry independent marks; mora is unavailable; a
  single-note pitch change is rejected and whole-group movement and deletion
  normalize with history"
- **R5** "engraved specimens render every head of each group in a contained
  page with one palette Tab stop"

| #   | Legacy scenario (lines)                                                                                                                                                                    | Coverage                                                                                                                                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Hydrate an empty v6 file through the cache: loading writes nothing and the score shows the fixture's title, not a fallback (297–308, 340–342)                                              | Every test, through the `hydrate` helper (the same two assertions).                                                                                                                                                                                                                               |
| 2   | Pointer opens the chevron without writing; ArrowDown focuses Bistropha; Escape closes, restores chevron focus, writes nothing and arms no variant (343–356)                                | R1. Adds: opening focuses the remembered item (Punctum); the variant is read from the chevron's accessible name, not `data-active-variant`.                                                                                                                                                       |
| 3   | Choose Tristropha by pointer; menu screenshot; Escape; ordinary Punctum is not pressed; reopen and Escape keep Tristropha (357–368)                                                        | R1. Adds: the Tristropha item is `aria-checked`. The screenshot is removal A.                                                                                                                                                                                                                     |
| 4   | Tab out of the open menu closes it; a pointer press on the `h1` closes it; neither writes (369–378)                                                                                        | R1.                                                                                                                                                                                                                                                                                               |
| 5   | Primary Punctum with the menu open: the menu closes, Punctum is the only pressed tool, focus stays on the primary, nothing is written, and the next chevron press opens the menu (379–390) | R1.                                                                                                                                                                                                                                                                                               |
| 6   | A score click with the menu open only dismisses: no write, Tristropha kept, chevron focused; I then inserts a Tristropha; T focuses the chevron; Undo empties the score (391–420)          | R1. The click is at a visible staff point (removal F) and Undo is the native button.                                                                                                                                                                                                              |
| 7   | Clicking another exposed palette control with the menu open closes it and that control keeps its native focus; the score stays empty (421–432)                                             | R1, using **Select** (removal B).                                                                                                                                                                                                                                                                 |
| 8   | Primary Punctum arms ordinary Punctum (433–435)                                                                                                                                            | R1.                                                                                                                                                                                                                                                                                               |
| 9   | For Bistropha and Tristropha: 2 or 3 ghost paths; placements at pitches 2 and 3; two new groups of the kind, each at one pitch; the variant stays armed; the file is v10 (436–451)         | R2. Stronger: each placement must add exactly one neume with the exact same-pitch contour (the driver checked "at least two" of the kind, each with one distinct pitch), and the committed ink must have the ghost's size and vertical position (fill geometry, in score units).                  |
| 10  | Select; focus the first note; T focuses the chevron without arming the variant; I inserts the remembered kind; primary Punctum resets (452–465)                                            | R2. The note is selected with a native click (removal E). Stronger: I must add exactly one neume of the kind and length (the driver read the last neume's kind).                                                                                                                                  |
| 11  | Keyboard only: from a focused primary, Right Arrow, Enter, End, Enter choose Tristropha without writing; Escape leaves Select pressed; I inserts a Tristropha (466–484)                    | R3. Focusing the primary stays programmatic setup, as in the driver.                                                                                                                                                                                                                              |
| 12  | Refresh keeps the bytes; Export (stubbed `createObjectURL`) equals them; Import (stubbed `confirm`, synthetic file `change`) restores the document (485–498)                               | R3, with a real download, the native file chooser and the real confirmation (removal C). Adds: the refreshed page renders the Tristropha.                                                                                                                                                         |
| 13  | Not in the driver: rejection of an older format                                                                                                                                            | R3 adds one browser path: a version-5 file with the kinds is rejected with an alert and the cache is unchanged. Vitest `repeated-notes.test.ts` "round trips the current version (v10) and rejects the kinds under every exact legacy reader, guarding original cache bytes" covers every reader. |
| 14  | Tristropha and Bistropha fixture: select `tri-1`; Mora scope is `aria-disabled` and the toolbar explains "Mora authoring is unavailable" (499–518)                                         | R4. Stronger: the explanation must be the disabled select's accessible description, and the select must be disabled.                                                                                                                                                                              |
| 15  | Horizontal and vertical episema and a flat on `tri-1`: the flat is owned by `tri-0`; only `tri-1` carries the episemata (519–525)                                                          | R4, with `selectOption` (removal E). Stronger: the other heads must carry no episemata.                                                                                                                                                                                                           |
| 16  | ArrowUp on `tri-1` is rejected unchanged and announced ("same pitch") (526–531)                                                                                                            | R4.                                                                                                                                                                                                                                                                                               |
| 17  | Shift+Enter, ArrowUp moves all three heads to 6; Undo restores (532–541)                                                                                                                   | R4.                                                                                                                                                                                                                                                                                               |
| 18  | Delete `tri-1` → Bistropha `[tri-0, tri-2]`; Undo; Redo (542–560)                                                                                                                          | R4. Adds the second step: deleting `tri-2` leaves a Punctum `tri-0` that keeps the flat, and Undo restores the Bistropha (Tristropha → Bistropha → Punctum).                                                                                                                                      |
| 19  | Interaction screenshot (561)                                                                                                                                                               | Removal A.                                                                                                                                                                                                                                                                                        |
| 20  | Specimens (line and space, both lengths, signs): screenshot; no horizontal page overflow; one palette Tab stop; every neume has a nonzero width (562–599)                                  | R5. Stronger: each group must render its kind and exact head count. The screenshot is removal A.                                                                                                                                                                                                  |

### Removals and replacements (approved)

- **A. Review screenshots and SVG/CSS snapshots** were written to a
  temporary directory and never asserted. The committed review images in this
  record stay as historical evidence.
- **B. The dynamically chosen "exposed" control** becomes Select. Select
  precedes the Punctum family, so the open menu never covers it at either
  width. The contract ("clicks on other controls keep their native focus") is
  the same.
- **C. Stubs** (`URL.createObjectURL`, anchor `click`, `window.confirm`, a
  synthetic file-input `change`, a programmatic Export click) become
  Playwright's download, file chooser and dialog APIs.
- **D. The CDP/BiDi transport, key synthesis and fixed 100 ms pauses**
  become native Playwright input and web-first assertions.
- **E. Programmatic note focus plus Enter, and programmatic select
  changes,** become a native click on the note's pointer target (closing an
  open note-properties panel first with its Close button) and `selectOption`.
  The click is actionable only if that note's own target receives it.
- **F. The fixed hover point** (score x = 300 on the first system, wherever
  the window happened to be) becomes the `staffPoint` helper. It scrolls the
  same score point to the middle of the window and asserts that the score is
  the hit target there. The [issue #123 record](../issue-123/README.md)
  documents why a fixed point is unsafe under the sticky tools.
- **G. One long session per width** becomes five independent tests per
  width. No scenario depended on earlier state except through the score,
  which each test now sets up.

Pure logic stays in Vitest, unchanged: `repeated-notes.test.ts` (every mora
subset, malformed tuples, constituent normalization with anchors and
boundaries, insertion at every mixed slot, remembered variant across Select
and T, movement with stable IDs and rejected edits, ADR 0021 B ownership,
v10 round trip and legacy-reader rejection, shared head geometry, hit columns
and wrapping).

### Results (M2.7, 2026-11-30)

These results cover all three M2.7 specs. The Pes subpunctis and compound
directional records link here. Spec commits `bf4c37e` (port) and `8a9a5e4`
(Undo/Redo in the Pes subpunctis placement test), clean tree, no production
changes since `17cf07b`. Linux x64, Node 24.12.0. Playwright 1.65.1
(Chromium `chromium-1255`, Firefox `firefox-1572`). The runner used installed
Chromium 157.0.8103.38 and Firefox 146.0.

| Check                                                                                                                                                          | Result                                                                                                                                                                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Legacy `npm run verify:browser -- --driver repeated-note-neumes,pes-subpunctis,compound-directional-neumes --browser both -j 2`, at `17cf07b` and at `8a9a5e4` | All 6 jobs passed both times. `repeated-note-neumes` 23.6–23.9 s in Chromium and 27.9–28.0 s in Firefox; `pes-subpunctis` 31.8–32.0 s and 36.7–37.0 s; `compound-directional-neumes` 49.0–49.7 s and 55.4–55.5 s.                                                                                                   |
| The three specs, `--repeat-each=10` at `bf4c37e` (30 tests per repeat)                                                                                         | 600 passed, 0 failed, 0 flaky (4.4 min)                                                                                                                                                                                                                                                                             |
| `npm run test:e2e`, 2 runs at `8a9a5e4`                                                                                                                        | Both: 375 passed, 1 skipped (the Chromium-only IME test in Firefox). Per test: repeated-note 0.5–2.0 s in Chromium and 1.2–4.1 s in Firefox; Pes subpunctis 0.6–3.8 s and 1.3–7.1 s; compound directional 0.6–5.2 s and 1.3–8.7 s. The #127 Firefox double-click test passed in both runs; nothing here changes it. |
| The smoke test (below), `--repeat-each=20` at `8a9a5e4`                                                                                                        | 40 passed: Chromium 2.8–3.4 s (median 3.1 s), Firefox 4.4–5.4 s (median 5.1 s)                                                                                                                                                                                                                                      |
| `format:check`, `lint`, `test` (118 files / 2,703 tests), `build`, `git diff --check`, `test:verify-runner` (28/28)                                            | All passed                                                                                                                                                                                                                                                                                                          |

Negative controls: each changed a single production line in a temporary
detached worktree at `bf4c37e` and ran all three specs in both browsers. The
worktree was removed afterwards.

| Mutation                                                                                      | Result (failing tests, of 60)                                                                                                                                    |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1. A score click with a family menu open is no longer consumed (`NeumeFamilyMenu.tsx`)       | 12: the dismissal-only score click in R1, P1 and C2, at both widths, in both browsers                                                                            |
| M2. The placement ghost is drawn one staff line (12 units) low (`ScoreSvg.tsx`)               | 12: every placement test (R2, P2, C2) at both widths in both browsers, at the ghost-versus-committed ink check. The ghost path count alone would not catch this. |
| M3. The Stage 9B-2 five-to-four Climacus candidate is removed (`neume.ts`)                    | 4: P4 at both widths in both browsers (`climacus` expected, `pes-subpunctis` received)                                                                           |
| M4. Repeated-note deletion normalizes to an invalid kind, so it is refused (`neume.ts`)       | 4: R4 at both widths in both browsers                                                                                                                            |
| M5. Compound figures offer a third mora scope (`mora.ts`)                                     | 4: C3 at both widths in both browsers (the exact None/Final note options)                                                                                        |
| M6. The primary button no longer closes its open menu (`NeumeFamilyMenu.tsx`)                 | 8: R1 and P1 at both widths in both browsers                                                                                                                     |
| M7. The note pointer target loses its ownership clip (`NeumeControl.tsx`)                     | 4: C3 at both widths in both browsers (the centre of `tr-2` belongs to `pf-0`). The P4 ownership checks still pass without the clip.                             |
| M8. Escape and choosing an item no longer return focus to the chevron (`NeumeFamilyMenu.tsx`) | 16: R1, P1, C1 and C2 at both widths in both browsers                                                                                                            |

### Retirement verification (M2.7, 2026-11-30)

Retirement commit `72b84ae` with a clean tree, in the same environment as
above. It includes the `@smoke` tag (`fa61ee9`) and the seven-test CI minimum
(`b08a613`).

| Check                                                                                 | Result                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `format:check`, `lint`, `test` (118 files / 2,703 tests), `build`, `git diff --check` | All passed (existing large-chunk build warning)                                                                                                                                                              |
| `npm run test:verify-runner`                                                          | 28/28 passed. `full` now has 34 runnable and 6 unsupported pairs.                                                                                                                                            |
| `npm run verify:browser -- --list`                                                    | 20 drivers; smoke = `vowel-alignment`, `audio-playback` (unchanged)                                                                                                                                          |
| Legacy smoke `--browser both`                                                         | `vowel-alignment` Chromium and `audio-playback` Chromium and Firefox passed; `vowel-alignment` Firefox reported unsupported (19.8 s wall clock)                                                              |
| `npm run test:e2e`                                                                    | 375 passed, 1 skipped (the Chromium-only IME test in Firefox)                                                                                                                                                |
| The three M2.7 specs, `--repeat-each=10`                                              | 600 passed, 0 failed, 0 flaky (4.4 min)                                                                                                                                                                      |
| `@smoke` selection                                                                    | 7 tests per browser project (`--list`: 14). With `--workers=2` (the hosted runner's default), 10 repeats gave 140/140, and `npm run test:e2e:smoke` gave 14/14 in 16.0 s. The new test took 2.1 s and 2.6 s. |

### Browser-specific findings and test-design notes (M2.7)

1. **Ink geometry is compared with `getBBox`, not client rectangles.**
   Firefox's `getBoundingClientRect` on an SVG path includes the ghost's
   stroke, so the ghost appeared 3.7 px larger than the committed ink there
   while Chromium matched. The helper compares the union of fill geometry in
   score units, measured from the system's top staff line. It then matches
   within 0.5 units in both browsers, and M2 shows that it detects a
   one-line offset.
2. **`selectOption` leaves focus on the selected note.** A first draft
   pressed Escape after changing a property, expecting it to close the
   panel. Focus was on the note, so Escape took the documented fallback and
   cleared the selection ([keyboard precedence](../../editor-interactions.md#keyboard-event-precedence),
   layer 5). This is the contract, not a defect. The driver also kept focus
   on the note; the spec now asserts that focus and selection before the
   rejected move.
3. **Narrow-width menu switching.** At 320px an open menu covers some
   wrapped chevrons, as documented for Stage 9A. The specs check exposure
   with `elementFromPoint` and switch with the keyboard where the chevron is
   covered. Both paths run (see the compound record), with the same split in
   both browsers.
4. No browser-specific skip or `test.fail()` was needed, and no product
   defect was found. Issues #123 and #127 are unaffected.

### Hosted smoke test

`tests/e2e/pes-subpunctis.spec.ts` › "at 1440px" › "each variant previews its
ink, places its exact contour with Undo and Redo, stays armed and is recalled
by I and T". It chooses Pes subbipunctis and then Pes subtripunctis through
the real Podatus family menu, sees the exact ghost (path count, and ink
matching the committed neume), places each twice with native pointer input,
checks the saved kind, notes and contours, undoes and redoes the second
placement, and recalls the variant with T and I. It reads no font metrics.
Timing and stability are in the results table above. It is tagged `@smoke`
(`fa61ee9`), and the CI selection minimum rose from six to seven tests per
browser project (`b08a613`; see the
[testing guide](../../testing.md#e2e-smoke-playwright)).

### Owner decisions (2026-11-30)

1. The three M2.7 crosswalks and removals A–G are approved as described.
2. The 1440px Pes subpunctis placement test above is the hosted
   neume-palette placement smoke test, and the CI minimum is seven per
   browser. The job stays non-required with zero retries.
3. M2.7 stays one PR, with the test and crosswalk commits separate from the
   retirement.
4. The ghost-versus-committed ink check and its negative control (M2) are
   kept.
