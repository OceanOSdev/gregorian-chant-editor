# Stage 6B verification

> **Driver retired in Playwright M2.11B.** `browser-check.mjs` was deleted
> after the owner accepted its [crosswalk](#playwright-migration-m211).
> Driver commands and results below are historical; recover the script with
> `git show 06c7159:docs/verification/mid-score-clefs/browser-check.mjs`.

Stage 6B implements Accepted ADR 0015's independent clef collection, derived
mixed score order, scoped pitch preservation and measured custodes. The committed
[plan](../../plans/stage-6b-mid-score-clefs-and-custos.md) is retained as a
completed historical record following merge via [PR #60](https://github.com/OceanOSdev/gregorian-chant-editor/pull/60).
The results below record implementation checkpoints, not checks rerun for the
documentation closeout. Earlier interfaces and superseded prompts remain
historical evidence; remaining manual checks do not reopen the milestone.

## Selected-clef vertical arrow clarification

Up/Down now starts the existing draft and moves it on the first press, then
continues from the current draft while keeping focus on the in-score authored
clef. The stable hit/focus target remains at the committed anchor while the
purple draft preview moves. Only that draft target remains enabled during the
transaction. The
contextual controls and safe preview reflect each step; outward arrows stop at
lines 1/4. Left/Right never move/reanchor the clef. The initial-clef shortcut and
keyboard insertion cursor are unchanged.

A transient focus hint prevents the contextual editor from taking focus for
arrow entry; the Edit button retains its native control-focus entry. No new
transaction, semantic entity, horizontal movement or layout policy was added.
Apply still uses the single shared mode, commits once and restores/reveals the
clef; Cancel/Escape retains music/history/redo/lyric drafts and returns focus.
Enter/Space and Delete cannot resolve/remove the active in-score draft.

Current automated checks pass: formatting, lint, **61 files / 1,261 tests**,
build and diff checks. New pure coverage checks first/consecutive movement,
line bounds, unchanged committed history, both shared-mode outcomes, exact
Apply/undo/redo, Cancel with redo/dirty lyrics, final no-op, invalid/stale/competing
targets, and measured reflow only after Apply. The fixed reflow specimen changes
system starts from 0/10/21 to 0/9/20 under Keep note positions, preserving IDs and
returning focus to the authored clef.

Focused real-editor runs passed Chromium and Firefox at 1440px/320px: both
pointer-selected and keyboard-selected targets, six native arrow presses through
both limits, focus retained on the clef at each step, preview and line selector
matching the draft, unchanged committed note ink, inert Left/Right, both shared
pitch outcomes, one atomic undo/redo, Escape cancellation and focus after reflow.
Preview bounds use a 0.001-unit SVG floating-point tolerance; musical
positions/history remain exact assertions. Both complete mid-score-clef drivers passed after these assertions, including
the unchanged insertion cursor, shared-mode controls, conditional deletion,
dirty drafts, overflow/retry, 150% CSS zoom, mixed wrapping and custos ledgers.
Chromium includes full native HTML keyboard activation; Firefox uses pointer
input for two background native HTML button activation steps, while native
score/toolbar/radio keys pass. The clarification in the fetched plan received
only mechanical Prettier emphasis formatting, without changed intent.

The Chromium initial-clef driver also passed all 16 glyph/system/bounds specimens,
including unchanged native arrows, focus, history and placement. Production
Chromium smoke passed subpath assets, experimental notice, desktop/320px
containment, clef insertion and refresh reset, with no observed runtime or
asset-loading errors. Broader lyric/corpus suites were not rerun for this
keyboard-entry correction; earlier results remain historical.

Fresh actual UI screenshots (reviewed, not golden images):

- [Retained score focus and moved draft](arrows-score-focus.png)
- [Applied clef after measured reflow](arrows-applied-reflow.png)
- [Firefox 320px arrow draft](arrows-firefox-320.png)

The current draft line is exposed in the focused clef's accessible label and
announced through the existing live region. Spoken screen-reader behavior is
not inferred from DOM assertions. Earlier keyboard-entry checks below do not
claim a consecutive in-score arrow sequence.

Manual owner script: select or keyboard-focus/Enter an authored clef → press
Up once, then Down repeatedly → check preview, line control and retained score
focus → Shift+Tab to pitch mode/Apply or Escape → undo/redo. Repeat at both
limits and with a line change that reflows the score. Left/Right must leave the
clef's line and boundary unchanged. Foreground Firefox HTML activation, spoken
screen-reader feedback and real browser/OS zoom remain manual checks.

## Custos ledger engraving follow-up

See the [focused Gregorio comparison and verification](custos-ledgers.md) for the
custos-only ledger rules, measured bounds/clearance, actual reference rendering,
editor screenshots and remaining visual differences. The guide pitch formula,
semantic model and clef workflows below remain unchanged.

## Owner-approved shared pitch mode (current)

The existing `clefInsertionPolicy` is now the single **Pitch handling** option
for insertion and authored-clef editing. It is visible while a clef is selected,
while its draft is open, and during C/F placement. It defaults to Keep pitches
and remains transient; there is no duplicate setting. Mode changes never edit
music/history. Apply uses the current mode immediately with one undoable edit
and no preservation popup. Staged Apply/Cancel, scoped transformations, selected
IDs, lyric drafts and focus semantics remain intact. Unsafe Keep pitches keeps
the draft open with an accessible nonmodal error, permitting an explicit mode
change or draft revision/retry. No-op and Cancel preserve history/redo. The mode
persists even after Cancel. Deletion's conditional choice and required initial
clef's melody preservation are unchanged under amended Accepted ADR 0015.

Current checks passed: formatting, lint, **60 files / 1,231 tests**, production
build and diff checks. Focused unit coverage includes both type/line policies,
unchanged later-clef passages, exact atomic undo/redo, final no-op, cancellation
with redo/dirty drafts, shared mode across insertion → edit → insertion, overflow
rejection without fallback, draft revision and policy-switch recovery, and
blocking policy changes during deletion confirmation. The newly fetched plan
needed only mechanical Prettier emphasis formatting; its intent is unchanged.

The updated browser driver passed Chromium and Firefox at 1440px/320px:
visible/enabled shared mode while selecting/editing, keyboard-arrow draft entry,
contextual C/F and line changes, no-popup Apply under both modes, exact affected
note displacement and unchanged later passages, single-entry undo/redo, final
no-op, Cancel/Escape and dirty native lyrics, retained policy on returning to
placement, and deletion's separate conditional prompt/cancellation. Both also
passed edit overflow with a nearby status, unchanged committed glyph, mode switch
and successful retry. Full graphical insertion regressions still passed,
including mixed slots, wrapping, keyboard placement, 150% CSS zoom, remembered
neume I and containment. Chromium passed full keyboard-only HTML activation;
Firefox's two background HTML activation steps used pointer input, while native
radio arrows, toolbar navigation, Tab and score keyboard input passed.

Fresh actual UI evidence (reviewed, not golden images):

- [Shared Keep pitches and transient draft](shared-pitches-draft.png)
- [Keep pitches after Apply](shared-pitches-applied.png)
- [Keep note positions after Apply](shared-positions-applied.png)
- [Nonmodal overflow error with draft retained](shared-edit-overflow.png)
- [Deletion still asks conditionally](shared-deletion-choice.png)
- [Firefox 320px draft](shared-firefox-320-draft.png)

Chromium initial-clef and division regression drivers passed; Firefox division
regressions passed after restarting the isolated browser to clear an interrupted
driver's orphaned BiDi session. Production
Chromium smoke passed project-subpath assets, experimental notice, graphical
insertion, 1440px/320px containment and refresh reset, with no observed runtime
or asset-loading errors.

Earlier results below describe historical UI and do not establish current edit
behavior. Broader lyric/corpus checks listed there were not rerun for this
transaction/presentation-only correction.

Smallest owner test: select an authored clef → choose Keep pitches or Keep note
positions → Edit/change C/F and line → Apply once (no popup) → undo/redo. Repeat
with arrows, Cancel, and a later clef bounding the affected passage; switch back
to C/F placement and check the same mode remains selected. Delete should still
ask conditionally. Foreground Firefox HTML button activation, actual browser/OS
zoom, native popups, spoken screen-reader output, IME and owner engraving/320px
usability acceptance remain manual checks.

## One-click insertion mode at 900e56c (historical; edit confirmation superseded)

Insertion now uses a visible **Insertion behavior** radio group near the C/F
palette. **Keep pitches (move existing notes)** is the session default;
**Keep note positions (change pitches)** retains noteheads and reinterprets
pitches. The mode persists across C/F tools and consecutive placements, outside
the document/history. Pointer and keyboard placement apply it immediately as one
undoable edit, with no insertion preservation dialog. Unsafe selected-policy
arithmetic leaves music/history unchanged and displays an accessible nonmodal
explanation; it never falls back. Existing-clef draft/Apply/Cancel and conditional
edit/removal confirmation remain separate, under amended Accepted ADR 0015.

The existing geometry, snapped ghost/caret, latest measured slot resolution,
focus/reveal, dirty lyric draft, ID and history mechanisms are retained. Native
double-click continuation and keyboard repeat cannot duplicate an insertion.
No new semantic model, dependency, wrapping policy or speculative note preview
was introduced. Previewing shifted existing notes is the plan's optional polish;
the approved clef ghost remains visible.

The full pure suite passes **60 files / 1,227 tests**. Added/updated placement
coverage checks both policies with affected and unaffected notes, exact snapshots,
keyboard pitch conservation, C/F option persistence, safe-arithmetic rejection,
explicit retry, dirty drafts and blocking during an existing-clef transaction.

The replacement browser driver passed Chromium and Firefox at 1440px/320px:
C/F × all four lines × both modes, actual glyph/caret and exact inserted slot,
one-click affected-note commits with no dialog, measured displacement under each
policy, exact undo/redo, consecutive C/F mode persistence, mixed clef/division
boundaries, score edges, wrapping, existing-clef transient edits/conditional
confirmation and cancellation, focus return, dirty native lyric input, keyboard
placement, remembered-neume I and containment. Both also passed overflow rejection
with a nearby accessible status, no silent fallback, explicit mode switch/retry,
and 150% CSS-zoom placement at desktop/narrow widths. Chromium passed full
keyboard-only HTML activation. Firefox used pointer activation for two native
HTML buttons, while native toolbar navigation, Tab and score keyboard insertion
passed; the foreground default-activation gap remains a manual check.

Additional focused checks passed in both browsers: native radio ArrowRight
selects Keep note positions before an affected score-keyboard insertion, which
commits immediately with unchanged noteheads; a DOM double-click continuation
is inert. Chromium initial-clef, division, continuous-lyric, lyric-move,
vowel-alignment, measured-spacing and word-composition regression drivers passed.
Firefox division and word-composition regression drivers passed. Production
Chromium smoke passed project-subpath assets, experimental notice, 1440px/320px
containment, graphical insertion and refresh reset, with no observed runtime or
asset-loading errors. Formatting, lint, all 1,227 tests, build and diff checks
passed. Prior measured-corpus results below are historical; the corpus driver
was not rerun for this session-only insertion-policy change.

Fresh actual UI evidence (reviewed, not golden images):

- [Keep pitches: control and ghost](mode-keep-pitches-ghost.png)
- [Keep pitches: one-click inserted result](mode-keep-pitches-inserted.png)
- [Keep note positions: control and ghost](mode-keep-positions-ghost.png)
- [Keep note positions: one-click inserted result](mode-keep-positions-inserted.png)
- [Existing-clef edit still asks conditionally](mode-existing-edit-choice.png)
- [Firefox 320px ghost](mode-firefox-320-ghost.png)

The earlier graphical and form-first results are historical; their insertion
prompt descriptions do not describe current behavior.

Smallest owner test: choose C or F → choose Keep pitches or Keep note positions
→ hover → click once → switch C/F and repeat → Escape to Select → edit the
selected clef (Apply/Cancel, conditional choice) → undo/redo. Foreground Firefox
native HTML Enter/Space activation, actual browser/OS zoom, native select popups,
spoken screen-reader output, IME, narrow-screen usability and final owner
engraving acceptance remain manual checks.

## Graphical UX correction at b607089 (historical; insertion prompt superseded)

The C/F placement tools now live beside neumes in the main palette. A translucent
approved glyph snaps to a measured semantic slot and one of four staff lines;
click commits immediately unless existing notes need a pitch-policy choice.
There is no insertion form, event dropdown, global authored-clef picker or
preliminary Apply dialog. Tools remain armed after a click. Existing-clef edits
use a compact selected-clef panel and safe in-score draft overlay, retaining
ADR 0015's explicit Apply/Cancel and one final pitch choice.

No semantic model, approved glyph path, dependency or wrapping policy changed.
The implementation reuses the measured slots, clef geometry, session transaction,
focus and history mechanisms. Pointer clicks resolve again against the latest
committed document and font snapshot. Keyboard placement stores only a stable
boundary and staff line in transient state; I still inserts the remembered neume.
Clef arming and placement cancellation preserve dirty lyric drafts and redo.

Current automated checks pass: `npm run format:check`, `npm run lint`, `npm test`
(**60 files / 1,221 tests**), `npm run build`, and `git diff --check`.
The prior 1,202 semantic/layout regressions remain; the toolbar End expectation
now correctly names F clef. New pure coverage includes all C/F line snaps, hit-band
rejection/ties, exact mixed-slot preview/commit, latest measured state, empty and
division-only scores, invalid/stale tools/IDs/cursors, direct redundant/trailing
commits, both pitch policies, exact history, transaction serialization, preserved
lyrics, keyboard placement and safe existing-clef overlays.

The replacement `browser-check.mjs` passed in Chromium and Firefox at 1440/320px:
real pointer ghosts and all four lines; click at the previewed slot/line; direct
and conditional commits; exact note displacement under both pitch policies;
undo/redo; before/after adjacent clefs and divisions, score edges and wrapping;
contextual draft/Cancel/Apply, keyboard arrows and focus return; invalid hover/
click, switching, Escape, dirty native input, persistent tools, remembered-neume
I and page containment. Both browsers also passed pointer placement at 150% CSS
zoom at both widths. The full keyboard-only route passed in Chromium.
Firefox passed native toolbar navigation, Tab, and score slot/line/Enter handling;
its two HTML activation steps use native pointer input in the background test.

Legacy Chromium regressions also passed: initial clefs, divisions, continuous
lyrics, lyric moves, vowel alignment, measured lyric spacing and word composition.
Firefox division and word-composition regressions passed. Both 47-case measured
corpora completed with no invariant errors. The production Chromium smoke passed
project-subpath assets, experimental notice, desktop/320px containment, graphical
clef insertion and refresh reset, with no observed runtime or asset-loading errors.

**Firefox automation limit:** trusted Enter/Space events reach native HTML buttons
in this headless/background session without their default click action. The
same test separately tried Enter, Space and Return with no prevented events.
This is the already documented background HTML activation limit, not a new app
keyboard workaround. Foreground Firefox full keyboard-only activation, actual
browser/OS zoom, native select popups, spoken screen-reader output and IME remain
manual checks. Do not treat headless DOM assertions as spoken accessibility tests.

Actual UI evidence (reviewed, not golden images):

- [C tool and snapped ghost](ux-c-ghost.png)
- [F tool and snapped ghost](ux-f-ghost.png)
- [Inserted clef](ux-inserted.png)
- [Conditional pitch choice](ux-pitch-choice.png)
- [Compact contextual staged edit](ux-selected-clef-draft.png)
- [320px F ghost](ux-320-f-ghost.png)
- [Firefox F ghost](ux-firefox-f-ghost.png)

Smallest manual owner script:

1. Choose C clef or F clef; hover between notes and move across all four lines.
2. Click. Choose a pitch policy only if asked; trailing/redundant clefs insert directly.
3. Escape to Select, select the authored clef, and choose Edit clef change.
4. Adjust type/line; verify the draft, then Apply (or Cancel) and any pitch choice.
5. Undo/Redo each accepted operation; repeat at a staff break and a narrow viewport.

The following sections retain earlier verification evidence and describe the
**historical form-first UI**, superseded by this correction. Their old insertion
controls are not present in the current application or replacement browser driver.

## Initial implementation checks (`4a4d159`)

The initial implementation passed `npm run format:check`, `npm run lint`, `npm test`
(57 files, 1,182 tests), `npm run build`, and `git diff --check`.

New suites cover mixed-slot insertion and convergence in reversed collection
order, deletion/normalization, stale and ambiguous boundaries, leading/trailing/
redundant/empty events, 64 C/F offset pairs, initial-clef scope, safe arithmetic,
exact history and lyric-draft preservation, pending-action guards, measured guide
pitch, leading authored clefs, separated preceding bars, bounded long mixed runs,
slots, lyric/hyphen clearance, and guide replacement on reflow.

No new dependency, persistence format, event stream or ADR was introduced.
ADR 0015 and the handoff receive mechanical Markdown formatting only; formatter
ignore comments preserve the ADR's conceptual object examples verbatim.

## Real browsers

Use the repository's Vite fixture and temporary debugging browser profiles:

```sh
npm run dev -- --host 127.0.0.1
node docs/verification/mid-score-clefs/browser-check.mjs
CHANT_FIREFOX_URL=ws://127.0.0.1:9234/session node docs/verification/mid-score-clefs/browser-check.mjs
```

Both Stage 6B browser runs passed. The driver mounts the actual StrictMode editor. It checks native pointer
insertion, multi-adjustment Apply/Cancel and final no-op, one-shot default melody
and notehead choices, native SVG keyboard selection/edit/removal, undo/redo,
focus restoration, dirty lyric drafts, tail insertion without a prompt, native
Tab, consecutive authored system-leading clefs, inert guides, and 1440/320px
containment. Select changes dispatch DOM change events; they do not exercise
operating-system dropdown popups. Firefox uses native BiDi pointer actions for
HTML activation because the established headless HTML Enter limitation remains;
Chromium also verifies native HTML Enter activation.

Regression checks actually run successfully:

- Chromium: Stage 6A clefs, divisions, continuous lyrics, lyric moves, vowel
  alignment, measured lyric spacing, word composition, and the measured 47-case
  word-composition corpus (no invariant errors).
- Firefox: divisions and the measured 47-case word-composition corpus (no
  invariant errors).
- Production Chromium: project-subpath assets, experimental notice, desktop and
  320px containment, clef insertion, refresh reset, and no observed runtime or
  asset-loading errors in a separate tab.

The spacing driver's wheel target now scrolls the score into view before input;
the new controls made its previous page-top coordinate fall outside the viewport.
Near-edge word fixtures reserve both the continuation mark and the new guide.
These are fixture corrections; assertions still require complete clearance.

## Selected engraving evidence

These are retained review specimens, not golden-image tests. All show the actual
editor, with the approved C/F contours unchanged.

- [Chromium mid-staff change](chromium-mid-staff.png): guide before an authored
  F clef, plus a guide at the outgoing system end.
- [Chromium system break](chromium-system-break.png): preceding minima stays on
  system one; C4 begins system two in the leading position, followed by F2.
- [Chromium 320px system break](chromium-320-system-break.png).
- [Firefox system break](firefox-system-break.png).

The introductory [Liber Usualis p. xviii](https://gregobase.selapa.net/sources/3/17.png)
was downloaded and visually inspected for the small rising guide and right-hand
shaft, and its anticipation of pitch under the old clef. This is not a claim
that the editor's wrapping policy or exact proportions reproduce every printed
example. The GABC and edition caveat in ADR 0015 remains unchanged.

## Owner checks still needed

- Judge guide appearance and spacing beside all eight C/F forms, including
  redundant/consecutive clefs and noteheads outside the staff.
- Foreground Firefox HTML Enter/Space activation, keyboard focus at actual
  browser/OS zoom, and native select popups.
- Spoken screen-reader output, foreground IME, and practical narrow-screen use.
- Real chant entry with lyrics across repeated clef changes and wraps.

Small responsive notation, fixed system height and absent **neume** ledger lines remain
existing limitations. Custos ledger lines shipped in the follow-up above. Horizontal clef relocation requires delete/reinsert;
at that historical checkpoint graphical clef insertion ghosts were deferred.
The current owner-approved correction above implements them. Accidentals, playback,
save/load, general neume ledger lines and vertical system collision handling remain deferred. Headless assertions do not establish comprehensive
accessibility or publication-quality engraving acceptance.

## Earlier PR #60 review follow-up (`83832f2`; historical interface)

All seven required correctness findings are fixed:

- Graphical neume insertion always uses the measured mixed-event slot, so both
  sides of mid-staff, trailing and system-leading authored clefs remain distinct.
- Oversized staff and canvas extents include clef/custos bounds; pointer slots
  beyond the normal staff edge remain reachable, including with a negative
  viewBox origin.
- A capture-phase Escape handler cancels the pending clef transaction before
  native lyric/input handlers, even if focus leaves the dialog.
- Insertion carets reserve their cap footprint outside guide bounds.
- No-selection I inserts at actual score end after trailing clefs/divisions;
  contextual insertion after a selected neume retains its explicit boundary.
- Apply validates unchanged candidate positions, then confirmation validates
  only the chosen pitch policy. Melody overflow leaves the prompt open with
  an explanation; valid Preserve noteheads still commits atomically.
- Lyric creation rejects authored-clef IDs, as well as IDs in other semantic
  collections, before changing the document.

The smaller interaction/documentation findings are also fixed: focused/selected
clef I announces explicit side choices; dropdown choices store semantic boundaries
and reject stale targets rather than retargeting an index; clef controls are
blocked during placement; Choose clef clears the target; descriptions distinguish
initial/effective/authored clefs; deletion wording matches immediate versus
pitch-confirmed removal; glossary and owning guides describe implemented behavior.

Both investigated engraving findings were reproduced against `4a4d159`:

- A 30-division run puts an outgoing guide on system one and an extra mid-staff
  guide before a clef on system two, anticipating the same note. The boundary
  walk now remembers the outgoing anticipation and suppresses the duplicate.
- Ten puncta followed by a clef and a wrapping clivis removed the mid-staff guide
  but left its 20-unit advance: clef left x=597 instead of x=577. The walker now
  rebuilds the following boundary geometry without that advance before finalizing
  the system. No renderer-side shift or new event framework is used.

The new regressions fail against the old walker and pass after the fixes.
The unit suite passes 59 files / 1,202 tests, including cross-boundary/slot
rejection, cross-collection ID collisions, and a continuation staff with F2
when the initial clef is C3. Formatting, lint, build and diff checks pass.

The extended mid-score-clef browser driver passes in Chromium and Firefox at
1440/320px, including native graphical insertion on both clef sides, Escape from
an outside lyric input, stable/stale dropdown targets, target clearing, focused
I feedback, actual-end insertion, disabled placement controls, selected-policy
overflow, actual caret/guide separation, oversized scrolled targets and duplicate
suppression. Firefox's existing headless HTML activation limitation remains;
HTML button activation uses native pointer input there, while Chromium also
exercises Enter. Native select popup and spoken-output acceptance remain manual.

Additional regressions rerun successfully for this follow-up: Chromium divisions,
continuous lyrics, lyric moves, vowel alignment, measured lyric spacing, word
composition and the 47-case corpus; Firefox divisions, word composition and its
47-case corpus. Both corpora report no invariant errors. The production Chromium
smoke check also passes for subpath assets, notice, desktop/320px containment,
clef insertion and refresh reset, with no observed runtime/asset-loading errors.

Selected fresh evidence: [Chromium division-leading transition](review-division-leading-chromium.png)
and [Firefox division-leading transition](review-division-leading-firefox.png).
Both retain the incoming decorative clef before leading divisions and the later
authored clef, with only the preceding staff's outgoing guide for that transition.

No correctness finding from the requested list is deferred or disputed.
Generalized event/placement frameworks, broad walker extraction, reducer rewrites
and fixture overhauls remain optional maintainability work and are deliberately
deferred as requested. Foreground keyboard/zoom, screen reader, IME and final
engraving acceptance remain owner checks, not claims of automated coverage.

## Maintenance C owner closeout (2026-11-13)

Maintenance C is completed and owner-accepted in PR #79 at clean `eea0095`.
The [owner comprehensive verification](../runner/README.md#maintenance-c-owner-acceptance-2026-11-13)
records all 34 supported jobs passing, including this record's supported browser
pairs, with six expected unsupported pairs and passing hosted CI. Firefox
mid-score-clefs 150% CSS-zoom intermittency remains unresolved; a passing run
does not establish a fix. Existing headless and manual acceptance limits remain.

## Stage 11B driver update (2026-11-16)

`browser-check.mjs` measures note positions relative to each system's own
resolved bottom staff line (`data-bottom-staff`, from `system.bottomStaffY`)
instead of a fixed `systemIndex * 244` offset (identical
for ordinary systems; a melody-preserving F-clef insertion can now add room
above the staff). Its generic `click()` finishes `scrollIntoView` with a page
scroll from the element's client rect: with a `MAX_SAFE_INTEGER` note in the
system, Firefox 146's native `scrollIntoView` on the clef-control `<g>`
scrolled to the wrong offset although `getBoundingClientRect()` was correct
(the 11A ledger driver already uses this fallback). The application's focus
reveal does not use `scrollIntoView`; see the
[Stage 11B record](../dynamic-vertical-layout/README.md#firefox-mid-score-clefs-driver-scrolling-versus-production-behaviour)
for the branch/base comparison and production pointer, keyboard and focus
evidence at 150% zoom, and for an instrumented comparison showing why this
driver passes on the base although native `scrollIntoView` on a clef `<g>`
fails there: its clicks almost never need scrolling, and none that do
targets a clef `<g>`.

## Issue #139 CSS-zoom target correction (2026-12-01)

The 150% CSS-zoom step used to aim at `getScreenCTM()` applied to the
intended slot and staff-line point. In Firefox that matrix omits CSS zoom
(issue #139, finding 1), so the step never pointed at the painted slot. It
passed only because the application converted the pointer back through the
same matrix. PR #143 makes the application convert where the score is
painted, so the step now targets the painted point too. `paintedScorePoint()`
centres, in the window and score viewport, the client-rect centre of a
momentary 0.5-unit marker at the intended SVG point. That is exact for any
affine transform and independent of `getScreenCTM()`. The step keeps its
assertions: an F ghost on line 4 at the slot's x, one clef inserted between
`n0` and `n1`, and F on staff line 4. Before pressing, it re-measures the
painted target and fails with "the painted target moved between hover and
press" if it has moved. It is never retried. Other scenarios keep
`scorePoint()`.

That message classifies the separate, still unresolved Firefox intermittent
(issue #139, finding 2): a native scroll correction landing between hover
and press. This correction does not fix that intermittent, and a passing run
does not establish a fix. After the change, one run in each browser passed
(Chromium and Firefox, PR #143 follow-up).

## Playwright migration (M2.11)

Status: **retired (M2.11B).** The owner provisionally approved this
crosswalk and its removals on 2026-11-30 and classified both findings below
as product defects
([#139](https://github.com/OceanOSdev/gregorian-chant-editor/issues/139) and
[#140](https://github.com/OceanOSdev/gregorian-chant-editor/issues/140)),
fixed in separate PRs (#143 and #142). After the
[recovery](#m211b-recovery-onto-06c7159) showed M19 and M25 passing as
ordinary tests, the owner authorized retirement on 2026-12-01 and replaced
both with the fixes' own regression specs
([closeout](#m211b-closeout)). The driver was removed from the runner
manifest and deleted. The initial clef driver was retired separately in
M2.11A. Driver line ranges below refer to its last version, at `06c7159`. Under the
[M2 plan](../../plans/playwright-m2-migration.md), each scenario in
`browser-check.mjs` maps to a test in
[`tests/e2e/mid-score-clefs.spec.ts`](../../../tests/e2e/mid-score-clefs.spec.ts),
to Vitest, or to a justified removal. The spec runs on the development
fixture in **Chromium and Firefox**, as the driver did (CDP and BiDi). It
reuses `dev-fixture.ts`, `score.ts`, `preview-document.ts` and `lyrics.ts`,
and adds [`tests/e2e/helpers/clefs.ts`](../../../tests/e2e/helpers/clefs.ts),
shared with `clefs.spec.ts`. This section also holds the shared results,
negative controls and browser findings for both M2.11 drivers; the
[initial clef record](../clefs/README.md#playwright-migration-m211a) holds the
`clefs` crosswalk.

**Input methods.** The driver used CDP or BiDi pointer and key input, but
changed the draft selects with DOM `change` events, simulated a double click
with a synthetic `click` of `detail: 2`, marked buttons with a
`data-test-button` attribute to click them, and in Firefox activated two HTML
buttons by pointer because its BiDi session did not run their default
keyboard action. The spec uses native pointer, double-click and key input
throughout, including Enter on HTML buttons in Firefox (Playwright's Firefox
runs default activation), role and label locators for every control, and
`selectOption` for the two draft selects (the OS popup is not exercised).
`page.evaluate` only mounts fixtures, applies the CSS zoom, reads the
autosaved document and reads painted geometry and hit targets.

**Expected targets.** The driver computed each hover point from the
production `layoutChant()` slot (`slot.x`, staff line y) through the SVG
screen transform, and asserted that the ghost's caret equalled that `slot.x`.
That reused the resolver's own geometry and the same transform the
application converts pointers with (see
[finding 1](#m211-finding-1-firefox-150-css-zoom-pointer-conversion)). The
spec targets what is displayed: the midpoint between two painted neighbours
(or a neighbour and the opening clef or staff end), on the painted staff
line, after checking that the score owns that point (`elementFromPoint`). It
then requires the ghost's type and line, its caret inside that painted gap,
and the committed order to equal the authored order with the new ID at that
gap, derived from ADR 0015's ordering rule in the helper and from the
rendered order; never from the production resolver. Expected pitches use
ADR 0015's offset formula, written in the helper.

Spec tests (Chromium and Firefox; "both widths" means 1440 × 1100 and
320 × 1100):

- **M1** "pointer insertion › C/F clef on lines 1–4 with Keep pitches / Keep
  note positions at {1440, 320}px: ghost at the displayed slot, one-click
  insertion before n1, exact notes and Undo/Redo" (eight tests)
- **M2** "the shared Pitch handling mode persists across C/F tool switches and
  consecutive affected insertions" (both widths)
- **M3** "every displayed gap around consecutive clefs and adjacent divisions
  inserts at that semantic position" (both widths)
- **M4** "leading, trailing and consecutive clefs in empty and division-only
  scores" (both widths; new)
- **M5** "keyboard-only insertion: palette arrows and Enter arm C clef, Place
  clef with keyboard, End and ArrowDown choose line 1 at the score end, Enter
  inserts once and keeps score focus" (both widths)
- **M6** "native radio arrows choose Keep note positions before an affected
  keyboard insertion, which leaves noteheads unchanged" (both widths)
- **M7** "a native double click and a held Enter each insert exactly one
  clef" (both widths)
- **M8** "I inserts the remembered neume, never a clef, while a clef tool is
  armed" (both widths)
- **M9** "hover and click outside the staff band are inert, and switching
  tools removes the ghost" (both widths)
- **M10** "an unsafe Keep pitches insertion is rejected with a visible status,
  no history and no mode fallback; Keep note positions then inserts once"
  (both widths)
- **M11** "a clicked authored clef shows Selected clef and Pitch handling;
  Edit stages a draft that other contextual controls neither commit nor
  discard; Cancel restores focus and changes nothing" (both widths)
- **M12** "with Keep pitches / Keep note positions, a pointer- / keyboard-
  selected authored clef: the first ArrowUp starts and moves the draft,
  repeated arrows stop at lines 4 and 1 with score focus kept, Left/Right are
  inert, Apply commits once" (eight tests)
- **M13** "Apply with Keep pitches / Keep note positions changes only the
  edited passage; a no-op Apply adds no history; the mode persists into
  placement; deletion still asks and cancels" (four tests)
- **M14** "a line change that alters measured width reflows complete neumes
  only after Apply and keeps focus on the clef" (both widths)
- **M15** "an unsafe Keep pitches Apply keeps the draft with an overflow
  status and the committed glyph; Keep note positions then applies" (both
  widths)
- **M16** "deleting an affecting clef asks, and Preserve melody / Preserve
  noteheads removes only it, scoped to its passage, with stable IDs and lyric
  anchors and one Undo/Redo" (four tests; new)
- **M17** "an unaffecting trailing clef is deleted immediately; Delete during
  a pending draft removes nothing; an unsafe Preserve melody deletion is
  rejected in the prompt" (both widths; new)
- **M18** "clef arming, insertion and an Escaped edit draft keep a dirty
  native lyric draft" (both widths)
- **M19** (removed in the [closeout](#m211b-closeout); superseded by
  `clef-confirmation-dialog.spec.ts`) "every button of the conditional
  deletion prompt receives the pointer" (both widths; see
  [finding 2](#m211-finding-2-the-deletion-prompt-opens-under-the-sticky-tools))
- **M20** "wrapped scores › both displayed copies of the boundary before a
  system-leading clef insert before it" (both widths)
- **M21** "wrapped scores › a system-leading authored clef replaces the
  decorative clef, and one outgoing custos anticipates its first note under
  the outgoing clef" (1440px; new)
- **M22** "custodes › a mid-staff custos shows the next note under the old
  clef, with documented ledger runs above and below the staff" (both widths)
- **M23** "custodes › the C3 → C4 → C3 → F2 excerpt keeps guide pitches 0, 7
  and 8 with one ledger" (both widths)
- **M24** "on an oversized system a displayed slot inserts and reveals the
  clef; the following system keeps its own slots" (both widths; new)
- **M25** (removed in the [closeout](#m211b-closeout); superseded by
  `pointer-conversion.spec.ts`) "150% CSS zoom: the displayed slot receives
  the pointer, shows the ghost and inserts F4 before n1 once" (both widths;
  see [finding 1](#m211-finding-1-firefox-150-css-zoom-pointer-conversion))
- **M26** "150% page zoom › the displayed slot receives the pointer, shows the
  ghost and inserts F4 before n1 once" (320 × 733 at device pixel ratio 1.5;
  new)

| #   | Legacy scenario (lines)                                                                                                                                                                                                                                                                                | Coverage                                                                                                                                                                                                                                                                                                                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | C/F × lines 1–4 × both modes × both widths: arm, Keep pitches is the default, choose the mode, hover a slot: ghost type and line, caret at `slot.x`, ghost `pointer-events="none"`; hover edits nothing (373–412)                                                                                      | M1. The slot is the displayed gap between n0 and n1, and the caret must lie inside it (see "Expected targets"). Stronger: the score owns the point, and nothing is saved on hover.                                                                                                                                                                                                                              |
| 2   | No insertion form (`[aria-label="Clef insertion boundary"]` absent) (380–385)                                                                                                                                                                                                                          | M11: the Selected clef group has no combobox, which is the current contract (no global clef picker or boundary dropdown). The superseded form-first control name itself is not looked for.                                                                                                                                                                                                                      |
| 3   | One click inserts with no dialog; one clef named with its type and line (413–421)                                                                                                                                                                                                                      | M1, with the saved clef, its anchors and the derived and rendered order.                                                                                                                                                                                                                                                                                                                                        |
| 4   | n0 unchanged; n1 and n2 move by the ADR offset under Keep pitches, stay under Keep note positions (422–428)                                                                                                                                                                                            | M1, exact saved positions and rendered steps for every note. Exhaustive pairs and policies: `clef-changes.test.ts` "effective passage transformations" and `graphical-clef-placement.test.ts` (both policies).                                                                                                                                                                                                  |
| 5   | Tool stays armed; Ctrl+Z / Ctrl+Shift+Z exact; no dialog; Escape returns to Select (429–450)                                                                                                                                                                                                           | M1. Stronger: focus returns to the score, the ghost clears, the saved document is restored exactly by Undo and Redo.                                                                                                                                                                                                                                                                                            |
| 6   | Keep note positions persists across C, F, C tools and three affected insertions without a dialog (451–481)                                                                                                                                                                                             | M2, with the exact final order and unchanged positions.                                                                                                                                                                                                                                                                                                                                                         |
| 7   | Seven boundaries around C1, D1, D2, C2 at one neume boundary insert at the matching place in the rendered order (482–530)                                                                                                                                                                              | M3 (eight displayed gaps, including n1 \| n2), each checked against the authored order and the saved anchors. Every slot and reanchoring rule: `clef-changes.test.ts` "splits and reanchors mixed events at every insertion slot", `graphical-clef-placement.test.ts` "preserves every mixed semantic slot through preview and commit".                                                                         |
| 8   | Wrapped score: the boundary before the system-leading clef C inserts a second clef (531–554)                                                                                                                                                                                                           | M20, at both displayed copies (end of system 0 and before C on system 1), each inserting before C. Stronger: exact order, score focus and the inserted glyph revealed.                                                                                                                                                                                                                                          |
| 9   | Selected clef group; Edit clef change; draft selects change only the preview; committed ink unchanged; Cancel restores ink and focus (555–575)                                                                                                                                                         | M11. Stronger: the clef's accessible name reports the draft, a Pitch handling change, Tab and Shift+Tab keep the draft pending, nothing is saved, and the mode persists after Cancel.                                                                                                                                                                                                                           |
| 10  | ArrowDown on a selected clef opens the draft; Keep note positions; Apply without a dialog keeps ink; focus on the clef (576–590)                                                                                                                                                                       | M12 (arrow entry), M13 (Apply with Keep note positions).                                                                                                                                                                                                                                                                                                                                                        |
| 11  | Per mode: the shared mode is shown for a selected clef and enabled during a draft; Apply moves only the edited passage (n1, n2 by 60 units under Keep pitches); exact Undo/Redo (591–646)                                                                                                              | M13, with the saved positions and the later clef bounding the passage.                                                                                                                                                                                                                                                                                                                                          |
| 12  | A draft away and back then Apply adds no history (647–655)                                                                                                                                                                                                                                             | M13 (one Undo returns to the original).                                                                                                                                                                                                                                                                                                                                                                         |
| 13  | The mode persists into the C clef tool (656–662)                                                                                                                                                                                                                                                       | M13.                                                                                                                                                                                                                                                                                                                                                                                                            |
| 14  | Delete clef change asks "Choose pitch preservation"; Cancel leaves the notes; page contained (663–674)                                                                                                                                                                                                 | M13 (asks; mode controls disabled; Cancel closes the prompt and changes nothing). The driver never asserted that its Cancel click closed the prompt; in Firefox that click landed on the sticky tools (finding 2). M16 and M17 cover the deletion outcomes.                                                                                                                                                     |
| 15  | Hover outside the band shows no ghost and a click there inserts nothing; switching to Punctum removes the ghost (675–692)                                                                                                                                                                              | M9, with nothing saved.                                                                                                                                                                                                                                                                                                                                                                                         |
| 16  | Dirty lyric draft (Ky) through arming, an affected insertion, an edit draft, Escape from the lyric field, re-arming and Escape (693–732)                                                                                                                                                               | M18. Stronger: the draft stays uncommitted and the committed clef line is checked.                                                                                                                                                                                                                                                                                                                              |
| 17  | Arrow drafts for both modes × pointer/keyboard selection: focus kept, draft line, preview 24 units per line (0.001), committed ink unchanged, Left/Right inert, Apply, n1 by 48 units under Keep pitches, n2 under the later clef unchanged, Undo/Redo, Up Up Escape cancels with focus kept (733–850) | M12 (both widths), with the saved positions and nothing saved before Apply.                                                                                                                                                                                                                                                                                                                                     |
| 18  | A line change reflows only after Apply; focus kept; Undo restores the systems (851–886)                                                                                                                                                                                                                | M14. Stronger: neume IDs are unchanged.                                                                                                                                                                                                                                                                                                                                                                         |
| 19  | Roving toolbar End and ArrowLeft to F then C; Enter (Chromium) or pointer (Firefox) arms C; Tab to Place clef with keyboard; Enter; End, ArrowDown twice gives line 1; Enter inserts; score focus kept (887–937)                                                                                       | M5, with native Enter in both browsers. Stronger: the caret is past the last neume, nothing is saved before Enter, and the saved clef is trailing on line 1. The palette's tool order is `editor-toolbar.spec.ts` and the palette Vitest tests.                                                                                                                                                                 |
| 20  | I inserts the remembered neume, not a clef (938–950)                                                                                                                                                                                                                                                   | M8, with the saved kind `podatus`.                                                                                                                                                                                                                                                                                                                                                                              |
| 21  | Radio ArrowRight selects Keep note positions; keyboard insertion keeps noteheads (951–971)                                                                                                                                                                                                             | M6. Stronger: the clef is inserted before n1, so n1 and n2 are affected notes.                                                                                                                                                                                                                                                                                                                                  |
| 22  | A synthetic `click` with `detail: 2` inserts nothing more (972–976)                                                                                                                                                                                                                                    | M7, with a native double click (one clef, one history entry) and a held Enter (key repeat). Vitest: `graphical-clef-placement.test.ts` "commits trailing/redundant placements directly".                                                                                                                                                                                                                        |
| 23  | Unsafe Keep pitches insertion: no dialog, no clef, mode unchanged, status mentions overflow; Keep note positions then inserts (977–1004)                                                                                                                                                               | M10. Stronger: nothing saved, the tool stays armed, and one history entry for the retry.                                                                                                                                                                                                                                                                                                                        |
| 24  | Unsafe Apply: the draft and its overflow status stay; the clef's label reports draft line 4; committed path unchanged; Keep note positions then applies (1005–1055)                                                                                                                                    | M15, with the saved document and no silent fallback.                                                                                                                                                                                                                                                                                                                                                            |
| 25  | 150% CSS zoom on `main`, both widths: F tool, Keep note positions, hover the slot before n1 on line 4, click: one clef, before n1, F on line 4 (1056–1092)                                                                                                                                             | `pointer-conversion.spec.ts` "150% CSS zoom at {1440, 320}px › an F clef placed at the painted line-4 target between n0 and n1 previews and commits F4 before n1, with exact Undo/Redo" (finding 1, fixed by PR #143; it replaced M25), in both browsers, and M26 for emulated page zoom. The known intermittent failure at this step is investigated [below](#m211-the-legacy-firefox-150-zoom-intermittency). |
| 26  | Custos matrix (15 guide positions × both widths): position, path and ink against the production layout, ledger count and run geometry, inert ledgers, canvas containment (1093–1148)                                                                                                                   | M22 against the documented ledger rules (custos-ledgers.md) and placement invariants: one mid-staff guide between n0 and the new clef at the ADR position, ink reaching that position inside its music band and the canvas, ledger count and run y/height/16-unit width overhanging the glyph, inert group. The exact path identity is `custos-geometry.test.ts`.                                               |
| 27  | Approximate excerpt: guides 0, 7, 8; one ledger run; page contained (1149–1201)                                                                                                                                                                                                                        | M23.                                                                                                                                                                                                                                                                                                                                                                                                            |
| 28  | Review screenshots throughout                                                                                                                                                                                                                                                                          | **Removal A**.                                                                                                                                                                                                                                                                                                                                                                                                  |
| 29  | Transport, `scrollIntoView` with a page-scroll fallback, `data-test-button` marking, fixed 100 ms pauses                                                                                                                                                                                               | **Removal B**.                                                                                                                                                                                                                                                                                                                                                                                                  |

New in the spec, beyond the driver: M4 (empty and division-only scores),
M16 and M17 (deletion outcomes, scoping, IDs, lyric anchors, history,
pending-draft guard and rejection), M21
(system-leading replacement and outgoing custos), M24 (oversized system),
M26 (page zoom), and the saved document in every scenario.

### Removals

- **A. Review screenshots.** As in the initial clef record: temporary
  human-review images that nothing compared. The committed specimens above
  remain the approved evidence, and historical images are review evidence,
  not golden snapshots.
- **B. Harness plumbing.** The CDP/BiDi transports, the Firefox
  `scrollIntoView` page-scroll fallback (needed only for the driver's own
  scrolling; see the Stage 11B record), `data-test-button` marking and fixed
  pauses. Playwright's locators, actionability checks and web-first
  assertions replace them; the application's own reveal is asserted where it
  matters (M20, M24).

No other assertion is dropped. Stale, competing and invalid targets,
cross-boundary anchors and exact transaction states stay pure:
`clef-transactions.test.ts` ("rejects stale or unsafe candidates without
partial mutation", "rejects outward first presses, missing/stale/competing
targets, placement and pending deletion"), `clef-review-boundaries.test.ts`
and `graphical-clef-placement.test.ts` ("rejects a keyboard cursor after its
referenced clef is removed").

### Browser support

| Browser  | Legacy driver                                                                | Playwright spec                              |
| -------- | ---------------------------------------------------------------------------- | -------------------------------------------- |
| Chromium | supported (CDP), including keyboard HTML activation                          | supported                                    |
| Firefox  | supported (BiDi); two HTML activations by pointer; intermittent at 150% zoom | supported, keyboard HTML activation included |

The legacy driver was retired in M2.11B.

### M2.11 finding 1: Firefox 150% CSS-zoom pointer conversion

**Status: product defect, fixed by PR #143** (owner decision, 2026-11-30).
[#139](https://github.com/OceanOSdev/gregorian-chant-editor/issues/139)
stays open for the separate legacy scroll-timing intermittent (its finding 2,
[below](#m211-the-legacy-firefox-150-zoom-intermittency)). No production
change was made here. The observations below are from before the fix.

On `3432bb5`, Playwright 1.65.1 Firefox 159 (headless), with
`main.style.zoom = '1.5'` at 1440 × 1100 and 320 × 1100, the SVG
`getScreenCTM()` of `svg.score` omits the CSS zoom, while
`getBoundingClientRect()`, painting and hit-testing include it. At 1440px the
four staff lines of system 0 are painted 44.7px apart (client y 457.5, 502.2,
546.9, 591.7) but the screen transform places them 29.8px apart (425.2 …
514.6). Chromium 159 agrees in both (44.7px). The application converts
pointer coordinates through the inverse `getScreenCTM()`
(`ScoreSvg.tsx`, `getLocalPoint`; the
[pointer conversion contract](../../editor-interactions.md#pointer-conversion-and-system-hit-testing)),
so in Firefox under CSS zoom the point it resolves is not the point the user
sees under the pointer.

Observed at the displayed gap between n0 and n1 on the displayed top staff
line, with the F clef armed (Firefox, both widths, every run):

| Width | Pointer (client) | Hit target | Ghost line | Caret x (client) | Committed                                   |
| ----- | ---------------- | ---------- | ---------- | ---------------- | ------------------------------------------- |
| 1440  | 370.5, 457.5     | staff line | 3          | 537.1            | F3 at the score end (`beforeNeumeId: null`) |
| 320   | 89.7, 523.0      | staff line | 3          | 122.3            | F3 at the score end                         |

Chromium at the same points shows line 4 with the caret at the pointer, and
commits F4 before n1. The Punctum tool behaves alike in Firefox (a pitch-4
punctum appended at the end instead of pitch 6 between n0 and n1), so the
effect is not clef-specific: all graphical placement is affected in Firefox
under CSS zoom. Hovering the painted lines 1 and 2 shows no ghost at all.
Preview and commit stay consistent with each other (the ghost shows what is
committed), but neither is at the displayed target.

Scope: the application never sets CSS `zoom`; verification uses it to emulate
zoom ([playback guide](../../playback.md#follow-scrolling)). Real browser
zoom keeps rects and transforms in one frame, and the emulated 150% page zoom
(M26) passes in both browsers. Issue #112 and the focus reveal already
compensate for CSS zoom with `currentCSSZoom`; pointer conversion does not.
The owner chose option 1 (treat it as a product defect, fixed in its own
`fix:` PR) over treating CSS-zoomed pointer placement in Firefox as an
unsupported emulation condition. Until PR #143, M25 asserted the full
contract and was temporarily marked `test.fail()` in Firefox only. It then
passed as an ordinary test in both browsers, and the closeout replaced it
with `pointer-conversion.spec.ts`.
Evidence (trace, screenshots, probe) was preserved outside the repository
before later runs.

### M2.11 finding 2: the deletion prompt opens under the sticky tools

**Status: product defect, fixed by PR #142**
([#140](https://github.com/OceanOSdev/gregorian-chant-editor/issues/140),
closed; owner decision, 2026-11-30). No production change was made here. The
observations below are from before the fix.

The conditional deletion prompt (`.clef-dialog`, a fixed modal with
`z-index: 20`) opens at 20% of the viewport height, inside the area of the
sticky editor tools (`.editor-sticky-toolbar`, `z-index: 30`, bottom edge at
583–659px at these widths). Where they overlap, the tools paint over the
prompt and its backdrop and receive the pointer: with the M16 score,
`elementFromPoint` at the centre of Preserve melody, Preserve noteheads and
Cancel clef change returns a sticky-toolbar button in both browsers at 1440px
and 320px, and a native click on Cancel times out because a palette button
intercepts it. Whether the prompt is covered depends on layout and scroll
(with a shorter score, Chromium at 1440px exposed the buttons). Focus moves
to Preserve melody and Tab is trapped, so the keyboard path works; M13, M16
and M17 use it. M19 asserted the pointer contract and was marked
`test.fail()` until PR #142. It then passed as an ordinary test, and the
closeout replaced it with `clef-confirmation-dialog.spec.ts`.
The same component renders the accidental-removal confirmation.

The legacy driver did not detect this: its Cancel click in Firefox landed on
the disabled sticky tool and it never asserted that the prompt closed (the
next scenario mounted a fresh document).

### M2.11 the legacy Firefox 150% zoom intermittency

**Reproduced and explained; not a product race.** On `3432bb5`, the
unchanged driver run by the runner (`--driver mid-score-clefs --browser
firefox`, system Firefox 146.0 over BiDi, Node 24.12.0, a fresh Firefox per
run) passed 11 of 12 times. Run 11 failed at `browser-check.mjs:1049`
(`ids.length` 0, not 1: the click at 150% CSS zoom inserted no clef). That run
overlapped local Playwright runs (CPU load). Its run directory was preserved
before further runs; the driver takes no screenshot in that loop, so the
width was not recorded.

An instrumented copy (outside the repository; identical except for a
capture-phase log of pointer and scroll events and the scroll position, hit
target and ghost before and after the click) then ran 24 times in four
parallel streams against one isolated dev server, each run in a fresh
headless Firefox 146 profile: **18 passed, 4 failed at the click (two at
1440px, two at 320px) and 2 failed at the hover ("Expected clef ghost")**.
In every run, the driver's `scrollBy` is followed by native scroll
corrections between two offsets (691 ↔ 815 at 1440 × 1100; 2195 ↔ 2222 at
320 × 1100): Firefox's stale scroll range under CSS zoom, recorded in the
[Audio 1 follow-up](../dynamic-vertical-layout/README.md#firefox-stale-scroll-range-under-150-css-zoom-audio-1-follow-up).

- **Every click failure:** the hover `pointermove` lands at one offset, then
  a native `scroll` moves the page (691 → 815, or 2195 → 2222) before
  `pointerdown`. The pointer is stationary, so no new `pointermove` arrives
  and the line-4 ghost stays displayed; `pointerdown`, `pointerup` and
  `click` are delivered to the score (`svg.score`) at the same client point,
  which now lies on a different part of the score, and the click resolves
  against its own position and is rejected.
- **Every pass:** hover and press happen at the same offset.
- **Hover failures:** the same correction landed between computing the point
  and moving to it.

So the cause is scroll timing in the CSS-zoom emulation, racing the driver's
compute-once point. It is not coordinate rounding (the rounded point is the
same for hover and click, and Playwright uses unrounded points), not wrong hit
ownership (the score received every event) and not a commit race (the commit
correctly uses the click position, as documented). The driver's point is
also not the displayed target (finding 1): in Firefox it is computed in the
same zoom-blind screen-transform frame the application uses, and lies on the
bare SVG background (x 257–263, y 550 at 1440px) rather than on the painted
staff line.

The spec covered the user-facing contract instead. M25 targeted the painted
gap and line, required that the score owns that point, that the ghost shows
the line with its caret inside the gap, and, through `pressAtDisplayedSlot`,
that the displayed target has not moved and the ghost still shows the line
immediately before pressing; then one F4 before n1 was saved and one Undo
removed it. Before PR #143, M25 failed deterministically in Firefox for
finding 1 (40 of 40 expected failures across the repeat runs below), never
intermittently. Since PR #143 it passes; the targeted repeats are in the
[recovery results](#m211b-recovery-onto-06c7159). PR #143 also corrected the
driver's target (see the
[issue #139 record](#issue-139-css-zoom-target-correction-2026-12-01)). The
scroll-timing race itself is unresolved. Its replacement,
`pointer-conversion.spec.ts`, also re-measures the painted target before
pressing and reports a moved target as a failure rather than retrying.
Observation only, not shown to be reachable by a user: a ghost stays
displayed when the page scrolls under a stationary pointer until the next
pointer move.

### M2.11 results

All on `3432bb5` plus this branch's test-only changes; Playwright 1.65.1
(Chromium 159.0.8154.6, Firefox 159.0), Node 24.12.0, Linux x64.

- Legacy, same revision: `clefs` Chromium pass (14.0 s); `mid-score-clefs`
  Chromium pass (122.3 s) and Firefox pass (136.8 s); `clefs` Firefox
  unsupported. Then 12 more Firefox `mid-score-clefs` runs: 11 pass, 1 fail
  (above).
- New specs, both browsers: 82 tests per browser (16 in `clefs.spec.ts`, 66
  in `mid-score-clefs.spec.ts`), of which M19 (both widths, both browsers)
  and M25 (both widths, Firefox) were expected failures.
- `--repeat-each=10`, both specs, both browsers, final helper: **1,640
  expected results, 0 unexpected, 0 flaky** (10.4 min): Chromium 800
  passed and 20 expected failures (M19); Firefox 780 passed and 40 expected
  failures (M19, M25). An earlier repeat-10 before the final helper change
  was identical (1,640/1,640).
- Full suite (`npm run test:e2e`): 806 passed (including the 6 expected
  failures), 2 skipped (the existing Chromium-only IME tests in Firefox), 0
  failed, 4.4 min. The issue #127 double-click test passed in this run.
- `npm run format:check`, `npm run lint`, `npm test` (118 files, 2,703
  tests), `npm run build`, `git diff --check` and `npm run test:verify-runner`
  (28 tests) passed.

### M2.11B recovery onto `06c7159`

The two M2.11B commits were cherry-picked unchanged from the preserved
branch onto `06c7159` (after PRs #142 and #143). The only conflict was this
README, where both the issue #139 record and this section were kept. The
crosswalk's driver line ranges were remapped to the driver at `06c7159`,
which PR #143 lengthened by 34 lines. Then M19's and M25's `test.fail()`
markers were removed. Same toolchain as above; retries are 0 throughout.

- M19 and M25, both widths, both browsers, as ordinary tests: 8 of 8 passed.
- Targeted repeats: M25 `--repeat-each=25`, **100 of 100 passed** (25 per
  width per browser, 50 in Firefox); M19 `--repeat-each=10`, **40 of 40
  passed**. 0 flaky.
- `mid-score-clefs.spec.ts`, both browsers: 132 of 132 passed (66 per
  browser).
- Full suite (`npm run test:e2e`): 858 passed, 2 skipped (the Chromium-only
  IME tests in Firefox), 0 failed, 0 flaky, 4.6 min.
- `npm run format:check`, `npm run lint`, `npm test` (119 files, 2,719
  tests), `npm run build`, `git diff --check` and `npm run test:verify-runner`
  (28 tests) passed.
- Legacy, same revision (reused, not rerun): PR #143 ran `mid-score-clefs`
  once in each browser at `fcaf722` after its target correction, and both
  passed. The tree of `fcaf722` is identical to `06c7159`, and this branch
  changes only tests and documentation.

How the evidence meets the [M2 gate](../../plans/playwright-m2-migration.md):
the repeat-10 above (1,640 results, 0 unexpected, 0 flaky) still stands
for every test except M19 and M25. Their tests and the helper are
unchanged, and the product changes since then are confined to the
prompt's stacking order (PR #142) and pointer conversion under CSS zoom
(PR #143). Without CSS zoom, the conversion returns the reported screen
matrix unchanged (`client-to-svg-point.test.ts`), so pointer input in
M1–M18, M20–M24 and M26 converts exactly as before. The stacking change
only decides what paints over the prompt; M13, M16 and M17 reach the prompt
by keyboard. The complete spec and the full suite pass once on the new base.
M19 and M25, whose expectations changed, have the new targeted repeats.
Their deterministic pre-fix failures (in the final repeat-10: M19 20 of 20
in each browser, M25 20 of 20 in Firefox) serve as the negative control:
the same tests failed on a revision before the known fixes.

M19 and M25 overlap with the regression tests added by the fixes:
`clef-confirmation-dialog.spec.ts` ("deletion prompt › … every button
receives the pointer; a native click on Cancel closes it with no commit")
and `pointer-conversion.spec.ts` ("150% CSS zoom at {1440, 320}px › an F
clef placed at the painted line-4 target …"). The owner removed both in the
[closeout](#m211b-closeout).

### M2.11B closeout

Owner decisions (2026-12-01): retire the driver; remove M19 and M25 in
favour of `clef-confirmation-dialog.spec.ts` (PR #142) and
`pointer-conversion.spec.ts` (PR #143), which stay; map legacy scenario 25
to `pointer-conversion.spec.ts`; strengthen M2; tag nothing for hosted
smoke.

- `mid-score-clefs.spec.ts` drops M19 and M25 (62 tests per browser, 426 per
  browser in the whole suite). M2 now also asserts that the three saved clefs
  are C4, F4 and C4 under the inserted IDs, alongside its existing checks.
- The driver's manifest entry (with its known issue) is removed and
  `browser-check.mjs` deleted. The runner keeps 10 drivers, all on the
  production preview; the full preset in both browsers has 20 runnable pairs
  and none unsupported.
  No dev-fixture driver remains. The smoke preset is unchanged.
- Coverage: legacy scenarios 1–27 map to M1–M18, M20–M24, M26 and Vitest
  as tabled, with scenario 25 now on `pointer-conversion.spec.ts` and M26.
  M19 was additional coverage and no row depended on it. Scenarios 28 and
  29 are Removals A and B. All 29 stay accounted for.
- The Firefox CSS-zoom scroll-timing intermittent (issue #139, finding 2) is
  unresolved; its investigation above stays as the record. Retiring the
  driver removes its only reproduction path in the runner.

Closeout verification (the recovery results above stand for unchanged tests
and production code; per the owner, the full suite and repeat matrices were
not rerun):

- `mid-score-clefs.spec.ts`, both browsers: 124 of 124 passed. M2 alone: 4
  of 4 passed.
- `npm run test:verify-runner`: 28 of 28 passed, with the expected driver
  count 10 and 20 runnable pairs.
- `npm run verify:browser -- --preset full --browser both --list` lists 10
  drivers and no `mid-score-clefs`.
- `npm run format:check`, `npm run lint`, `npm run build` and
  `git diff --check` passed.

### M2.11 negative controls

Each control was a temporary one-line change on `3432bb5`, run against the
named tests in Chromium, then discarded with `git checkout` (verified clean).
The `ScoreSvg.tsx` control predates PR #143's conversion; that PR's own
tests (`client-to-svg-point.test.ts`, `pointer-conversion.spec.ts`) now own
the conversion contract:

| Control (temporary change)                                                 | Detected by                                   | Result        |
| -------------------------------------------------------------------------- | --------------------------------------------- | ------------- |
| Initial clef edits skip melody preservation (`update-clef.ts`)             | K2, K3                                        | 4 failed      |
| Focusing a clef selects it (`ClefControl.tsx` `onFocus`)                   | K4 "focus alone does not select"              | 2 failed      |
| Pointer slot resolves to the next slot (`resolve-score-slot.ts`)           | M3 (caret outside the displayed gap)          | 2 failed      |
| Insertion ignores Keep note positions (`editor-session.ts`)                | M1 (noteheads), M2, M6                        | 6 failed      |
| Unsafe insertion falls back to Keep note positions (`editor-session.ts`)   | M10 (no status; clef inserted)                | 2 failed      |
| Draft Cancel applies (`ClefChangeControls.tsx`)                            | M11                                           | 2 failed      |
| Pointer conversion scaled by `currentCSSZoom` in Chromium (`ScoreSvg.tsx`) | M25 in Chromium (ghost line)                  | 2 failed      |
| Custos ledger runs derived for position + 2 (`custos-geometry.ts`)         | M22                                           | 2 failed      |
| Custos ink one step off its pitch (`custos-geometry.ts`)                   | M22                                           | 2 failed      |
| Apply focuses the Select tool instead of the clef (`editor-session.ts`)    | M14 (focus through reflow)                    | 2 failed      |
| Test-side: page scrolled 27px between hover and press                      | `pressAtDisplayedSlot` rejects; no clef added | both browsers |

A first ledger control (`ledgerCount(position + 2)` for the glyph offset only)
was ineffective: it moves the glyph 3 units inside its 16-unit run without
changing the rendered ledgers, so it was replaced by the two custos controls
above. Until PRs #142 and #143, the expected failures M19 and M25 (Firefox)
were standing detections of findings 2 and 1. M19 and M25 were removed in
the [closeout](#m211b-closeout); `pressAtDisplayedSlot` still guards every
other displayed-slot insertion.

### Smoke candidate (proposal only)

Hosted smoke stays at 10 per browser; nothing is tagged, by owner decision
in the closeout. Candidate: M2 at
1440px, "the shared Pitch handling mode persists across C/F tool switches and
consecutive affected insertions": real palette clef tools, the Pitch handling
radio after each C/F/C switch, three displayed-slot pointer insertions
before n1 with ghosts, the exact saved order and unchanged staff positions,
no prompt, no CSS zoom; since the closeout it also asserts the saved C4, F4,
C4 under the inserted IDs. In the final repeat-10 (before that addition) it
passed
10/10 per browser, median 2.0 s (max 2.5 s) in Chromium and 3.4 s (max 3.6 s)
in Firefox. M1 F/Keep pitches at 1440px adds Undo/Redo but takes 3.9 s / 5.8 s
for four lines.
