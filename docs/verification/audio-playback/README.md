# Audio playback verification (Audio 1)

The [playback guide](../../playback.md) owns the contract. This record covers
what automated checks prove, what they cannot prove, and the dated results.

## Automated checks

Vitest (no browser, no audio device):

- `src/editor/playback/proofreading-performance.test.ts`: the degree→MIDI
  register across octave boundaries and negative degrees; one event per note in
  tuple order for every neume kind, with stable IDs; repeated notes as distinct
  back-to-back events; divisions and clefs are not sounded; division pauses per
  kind (0.5/1/2/3 note lengths), the longest pause at a shared boundary,
  separate boundaries accumulating, no leading or trailing silence, clefs
  adding no time, and pauses only between neumes; mora doubling a marked note,
  the first/second/both notes of Podatus and Clivis, an auctum duplex on
  Torculus, Porrectus, Scandicus and Climacus lengthening each marked note
  once with no group multiplier, parity with the editor's mora-scope
  command, a pause after a lengthened note, pitch and order unchanged,
  episemata/forms/liquescence still ignored, and unsupported mora data
  rejected; every bundled example's mora notes lasting two base notes; initial and mid-score C/F
  clefs; melody-preserving initial and mid-score clef edits; scoped B flats and
  naturals, register isolation, word and every division reset, no reset at a
  clef change, and earlier-placed signs; explicit failures for invalid order,
  duplicate IDs, invalid accidentals, unsafe and out-of-range pitches; every
  bundled example note for note.
- `web-audio-synth.test.ts` and `playback-controller.test.ts` use recording
  fakes of the Web Audio objects. They cover scheduling on the audio clock,
  per-note envelopes returning to silence, a mora-length note held for its
  whole duration, silence through a division pause,
  prompt fading stop, natural end,
  context creation and resume in the gesture, restart without overlap, stop
  before resume, stale-session callbacks, empty performances, an unavailable
  or refused/suspended context, dispose, and replacing a closed context.

Browser driver `audio-playback/browser-check.mjs` (runner driver
`audio-playback`; production preview; Chromium/CDP and Firefox/BiDi):

- It wraps `AudioContext` to record the scheduled oscillator frequencies and
  start/stop calls, and taps the signal reaching `AudioDestinationNode` with
  an `AnalyserNode`.
- Play and Stop are clicked with real pointer input, so the browser grants
  user activation.
- Kyrie XI: the context is `running`; one oscillator has one frequency event
  per authored note, all finite; output peak is above 0.02 while playing.
  Play is inert while playing and creates no second oscillator.
- Stop: the status is idle at once, the oscillator has ended, and the output
  peak is exactly 0 afterwards. Restart reuses the single context with one
  active oscillator.
- Changing the initial clef during playback stops it with silent output; Undo
  restores the score. Loading Dies Irae during playback stops it.
- Dies Irae then plays with one event per note and non-silent output. Every
  gap between scheduled notes is the previous note (1 base note, or 2 with a
  mora) plus at most one division pause, and some gaps include a pause.
- Play/Stop are inside the sticky toolbar at 1440×1000, 390×1100 and 320×900.
  Scrolled to the end of Dies Irae, Stop is fully in the viewport, topmost at
  its centre and clickable, and the toolbar height is unchanged with no
  horizontal scroll. Where the toolbar sticks (1440, 390), Stop stays inside
  it and is not pinned. Where the toolbar's too-tall safeguard makes it
  static (320×900), the fallback pins the group. Stop is pressed with a real
  click and the group returns to its row.
- A one-note chant schedules one note and returns to idle by itself.
- A seeded plain, mora, plain score is scheduled with gaps of exactly 0.4 s
  and 0.8 s and a total of 1.6 s. Dies Irae has no morae; Kyrie XI (13) and
  Pater Noster (10) do, and the unit tests check every bundled mora note.
- After New, the status reads "No notes to play." and Play creates nothing.
- With `AudioContext` removed on a fresh page, Play reports "not available"
  without page errors or unhandled rejections.

A peak above zero proves the browser rendered a signal. It does not prove
that the pitches, timbre or envelope sound right to a listener.

```sh
npm run verify:browser -- --driver audio-playback --browser both
```

## Results (2026-11-18, second owner-review revision)

Linux x64, Node 24.12.0, Chromium 157.0.8103.38 (snap), Firefox 146.0,
headless, runner-owned preview servers, on the tree committed as the second
revision of PR #101.

- `audio-playback`: **Chromium pass, Firefox pass** (run twice after the last
  driver change).
  - Output peak while playing ≈ 0.199 for Kyrie XI and Dies Irae; 0 after
    Stop.
  - The seeded mora score gaps are 0.4 s and 0.8 s.
  - Dies Irae gaps: 555 of one note, 37 of two (a note plus a minor pause),
    20 of four (a note plus a finalis).
  - Stop is inside the sticky toolbar at 1440×1000 and 390×1100, and pinned
    at 320×900, where the toolbar's too-tall safeguard makes it static.
  - Toolbar heights: Chromium 238/423/468 px and Firefox 246/431/476 px at
    1440/390/320.
- **Toolbar height compared with `master` (`f033976`):** a temporary probe ran
  in both browsers at 1440, 1024, 768, 600, 480, 390, 352 and 320 px, with the
  starter score and Kyrie XI.
  - Every height is identical to `master`.
  - The Quilisma label stays on one line (19 px Chromium, 25 px Firefox) and
    its select keeps its natural width (84/92 px).
  - Play/Stop clear the palette above and the action bar below in both
    browsers; there is no horizontal scroll.
- Vitest: 109 files, 2,522 tests pass, 92 of them in `src/editor/playback/`.
- `format:check`, `lint`, `build` and `git diff --check` pass.
- Full matrix (`--preset full --browser both -j 2`, 724 s) on the final
  application code: 45 passed, 7 failed, 6 unsupported.
  - Five failures are pre-existing and fail identically on clean `master`:
    `lyric-move` and `lyric-spacing` in Chromium, `lyric-spacing-selection-cue`
    in Firefox, and `word-composition` in both. `note-modifiers` in Chromium,
    which failed on `master` earlier, passed in this run.
  - The other two were `audio-playback` in both browsers, which ran a stale
    copy of this driver. The current driver then passed in both, as above.
- Found and fixed during this revision. The first in-toolbar layout used
  36 px buttons. In Firefox at 320 px it pushed the label onto two lines,
  making the toolbar 26 px taller than on `master`; Chromium's narrower text
  fitted. This broke `extended-scandicus-climacus` (Firefox) and
  `vertical-episemata-context` (Chromium). The 32 px buttons and the
  one-line label rule fixed it; both drivers pass in the run above.
- Earlier revisions placed the controls inside the toolbar (an extra row at
  320 px) and then above it with pinning. Both are superseded by this
  layout. The pinning remains only as the non-sticky fallback.

## Audio 2 follow-along

Vitest:

- `performance-navigation.test.ts`:
  - start resolution for a note, mid-neume note, neume, forward and reverse
    range, anchored syllable, nonmusical selections and stale IDs, plus a
    range across a Dies Irae system boundary;
  - rebasing: prompt start, no inherited pause, later mora and pauses kept,
    last-note start, identities kept;
  - all five speeds scaling every start, duration and total, with mora and
    pauses at 0.5×;
  - sounding-note lookup before the first note, at half-open boundaries,
    across pauses, during a mora hold, at the end, for repeated pitches,
    for an empty performance and for a rebased slowed performance.
- `sounding-note.test.ts`: change-only notification and the playback count.
- `follow-sounding-note.test.ts`: the follow policy's decision.
- `focus-visibility.test.ts`: `zoomFactor` (exactly 1 without zoom,
  including sub-pixel rounding, and 1.5 under 150% CSS zoom).
- `sticky-visibility.test.ts`: `unobstructedViewportBottom`, which applies
  only under the pinned controls' columns.
- `playback-controller.test.ts` and `web-audio-synth.test.ts`:
  `elapsedSeconds` on the audio clock for the current session only (null
  after stop, natural end and dispose), and the scheduler's `startTime`.

Browser driver `audio-playback/follow-along-check.mjs` (runner driver
`audio-follow-along`; production preview; Chromium/CDP and Firefox/BiDi).
It uses real pointer clicks and key presses throughout, with one exception:
three selection changes use a dispatched click on the note, because the
selected note's context panel can cover neighbouring notes.

- **Reference.** A seeded one-system score (a, Podatus p0–p1, minor pause,
  mora m, b, finalis pause, c) plays from the beginning with scheduled gaps
  of 1, 1, 2, 2 and 4 base notes.
- **Announcements.** Selecting and clearing a selection cause no mutation of
  the live status. The toggle's `aria-describedby` includes a non-live hint
  that reads "Plays from the selection" only while a start applies.
- **Start from a mid-neume note.** The scheduled frequencies are exactly the
  tail from p1, with gaps 2, 2 and 4 and no inherited pause. Focus stays on the
  toggle, the selection stays, and the selected sounding note shows both the
  selection outline and the cue. The cue takes no pointer hits and has no
  role.
- **Cue against the audio clock.** A MutationObserver on the score records
  the audio-clock time of every cue change. The cue must:
  - visit each scheduled note in order;
  - never run ahead (allowing 10 ms of clock granularity);
  - lag each note's scheduled start or end by a median of at most 25 ms.

  A cue offset by the full 50 ms scheduling headroom fails; this was checked
  by temporarily subtracting it a second time, which gives a median of
  57 ms. The finalis pause is checked explicitly: after b the cue clears,
  and nothing is cued until c, 1.2 s later. The cue clears at the natural
  end and when the document is replaced during playback.

- **Play from beginning** in the options plays the whole score while the
  selection stays. Selecting another note during playback does not restart
  it. Stop clears the cue.
- **Speed.** At 0.5× every gap doubles, the speed choice is disabled while
  playing, and the cue keeps to the slowed audio clock under the same
  timing rules. An initial-clef edit
  during playback stops it and clears the cue.
- **Follow scrolling.** At 1.5× from the last note of the third system, whose
  next notes start below the viewport, in four cases:
  - Dies Irae 1440×1000;
  - Dies Irae 320×900;
  - Salve Regina 320×900;
  - Dies Irae 1440×1000 at 150% CSS zoom.

  In each case the cue's note on the next system ends up fully in the usable
  viewport (below the sticky toolbar when it sticks) and topmost at its
  centre. There is no page overflow, the toolbar height is unchanged, the
  selection and toggle focus are kept, and after a manual scroll to the top
  the page is not pulled back for 1.5 s.

- **Sideways score at 320px.** A one-syllable-wider-than-a-system score
  scrolls sideways, and every note starts off to the right. Play reveals the
  first sounding note inside the score viewport (`scrollLeft > 0`) without
  page overflow or moving focus.
- **Pinned controls at 320×600.** The toolbar is too tall to stick, so the
  controls pin during playback. Playing Dies Irae from the seventh system:
  - a note beside the pinned controls keeps the full height (its bottom is
    below their top);
  - a note under their columns is revealed above them and is topmost.
- **Reveal under 150% CSS zoom** in the sideways score at 320px:
  - keyboard focus reveal (select a note, then transpose it so the app
    restores focus);
  - follow reveal.

  Both leave the note 8 ± 2 px inside the score viewport's right edge. That
  is minimal: no overshoot, and not hidden.

- **Options dismissal:**
  - a score click in select mode and with a placement tool armed (nothing
    selected, placed or edited; focus kept);
  - Tab and Shift+Tab departure;
  - plain Escape (selection kept);
  - Escape during a clef draft, a pending accidental placement and a lyric
    move: the first Escape closes only the options, and the editor's next
    Escape cancels the pending interaction.

The Audio 1 driver (`audio-playback`) was updated for the toggle and the
options. During playback, "Play from beginning" is inert and creates no
second session.

### Audio 2 results, first submission (2026-11-18)

Superseded by the [review follow-up results](#audio-2-review-follow-up-results-2026-11-18).
Linux x64, Node 24.12.0, Chromium 157.0.8103.38 (snap), Firefox 146.0,
headless, runner-owned preview servers, at implementation commit `2c3ad16`
(with docs `6825930`).

- `audio-follow-along`: **Chromium pass, Firefox pass** in three consecutive
  runs after the last driver change.
  - About 100 cue samples per run matched the audio clock, with about 45 in
    silences. The sampling allowed 50 ms of lag, equal to the scheduling
    headroom, so it could not detect a headroom offset. The review
    follow-up replaced it.
  - All five follow cases revealed the next note: Dies Irae at 1440 and 320,
    Salve Regina at 320, Dies Irae at 150% zoom, and the sideways score.
- `audio-playback` (updated): **Chromium pass, Firefox pass**. Toolbar
  heights are Chromium 238/423/468 px and Firefox 246/431/476 px at
  1440/390/320.
- **Toolbar height vs current `master` (`6209eec`):** a one-off manual
  measurement with an uncommitted temporary probe, in both browsers at 1440, 1024, 768, 600, 480, 390, 352 and 320 px, with the
  starter score and Kyrie XI, found 0 differences in 32 comparisons. The
  Quilisma label stays on one line, the controls clear the palette and the
  action bar, and there is no horizontal scroll.
- Vitest: 112 files, 2,565 tests pass. `format:check`, `lint`, `build` and
  `git diff --check` pass.
- Full matrix (`--preset full --browser both -j 2`, 756 s) at `6825930`:
  **49 passed, 5 failed, 6 unsupported.** All five failures fail identically
  on current `master` `6209eec`: `lyric-move`, `lyric-spacing` and
  `word-composition` in Chromium, and `lyric-spacing-selection-cue` and
  `word-composition` in Firefox. The new `audio-follow-along` and every
  focus, scrolling and toolbar driver (`dynamic-vertical-layout`,
  `score-focus-reparenting`, `editor-toolbar`, `contiguous-selection`,
  `extended-scandicus-climacus`, `vertical-episemata-context`) pass in both
  browsers.
- Found and fixed during implementation:
  - The options button's block wrapper added a line box (+1.2 px in
    Chromium); it is now a flex container.
  - The follow policy treated a note within 8 px of the viewport edge as
    "scrolled away"; it now uses on-screen overlap.
  - Under CSS zoom, reveal mixed zoomed rects with unzoomed client metrics;
    container metrics are now converted by the measured zoom factor.

**Listening and visual sync: not done by the implementing agent.** Owner
checks in Chromium and Firefox:

- the start note is correct (including mid-neume);
- 0.5× and 1.5× sound slower and faster without pitch change;
- the cue moves with the sound, including mora holds and pauses;
- following feels right on a long score and when you scroll away.

## Listening (manual)

**Not run by the implementing agent**, which cannot hear audio. The owner
listened to the first revision before asking for division pauses (PR #101
review). The division pause, mora and toolbar revisions have not been
listened to yet.
Pending, in Chromium and Firefox:

- Kyrie XI and Pater Noster: the melody sounds as written. B flats are heard
  where the score shows them, repeated notes are audibly separate, division
  pauses fall where expected, and mora notes are audibly longer.
- Dies Irae: plays to the end, or until Stop, without stuck notes, clicks or
  overlap.
- Play, Stop, Play again; edit or load another example during playback. Each
  stops cleanly.

## Playwright migration (M2.15A)

Status: **crosswalk accepted; driver kept.** The owner approved this
crosswalk, the spec and the shared Web Audio instrumentation at `22a4093`.
M2.15 is split into M2.15A (this driver, `browser-check.mjs`, Basic Audio
Playback) and M2.15B (`follow-along-check.mjs`: selection, speed and
follow-along). Both legacy scripts, their runner manifest entries and the
legacy `smoke` preset (`audio-playback`) stay through M2.15; the hosted
`@smoke` selection is unchanged. Removal is planned for M2.17, together with
the custom runner, after both M2.15 crosswalks are accepted; the owner
confirms that sequencing at the M2.15B closeout. The historical results and
the [listening checks](#listening-manual) above stay.

Under the
[M2 plan](../../plans/playwright-m2-migration.md#migration-rules-every-migration-pr),
each scenario of `browser-check.mjs` maps below to a test in
[`tests/e2e/audio-playback.spec.ts`](../../../tests/e2e/audio-playback.spec.ts)
(AP), to Vitest, or to a justified removal. The spec runs on the production
preview in **Chromium and Firefox**, as the driver did:

| ID  | Test                                                                                                            |
| --- | --------------------------------------------------------------------------------------------------------------- |
| AP1 | Kyrie XI plays on the real audio clock, Play from beginning is inert, Stop silences and Play reuses the context |
| AP2 | editing the initial clef during playback stops and silences it, and Undo restores the score                     |
| AP3 | loading another example during playback stops it; Dies Irae schedules every note with division pauses           |
| AP4 | Play and Stop stay reachable and are the pointer target during playback at 1440×1000, 390×1100 and 320×900      |
| AP5 | a one-note chant sounds once and ends by itself                                                                 |
| AP6 | a mora note is scheduled for two base notes: plain, mora, plain                                                 |
| AP7 | New leaves an empty score that cannot start playback                                                            |
| AP8 | unavailable Web Audio reports the failure without an uncaught error                                             |

That is 8 tests per browser. None is tagged `@smoke`: hosted CI runners have
no audio device, and Audio 1 has no hosted run history to show the signal
check is reliable there.

### Instrumentation

[`tests/e2e/helpers/audio.ts`](../../../tests/e2e/helpers/audio.ts) ports the
driver's instrumentation unchanged in substance. It is an init script, so it
is in place before the application's own scripts on every load and reload
(the driver re-evaluated it after each navigation):

- `AudioContext` is subclassed, not replaced. Every context the app creates
  is the browser's real one; the subclass records it and adds an
  `AnalyserNode` tap. Each oscillator's `start`, `stop` and
  `frequency.setValueAtTime` calls are recorded and then passed through, with
  the context's `currentTime` at creation, and its `ended` event.
- `AudioNode.prototype.connect` also connects any node the app connects to
  the `AudioDestinationNode` to the tap. The app's own graph is unchanged.
- `outputPeak` reads the tap's time-domain samples, optionally over a window.
  `clockAdvance` compares the context's `currentTime` with wall time.
- Errors are observed twice: in-page `error` and `unhandledrejection`
  listeners, and Playwright's `pageerror`. Every test's `afterEach` asserts
  both are empty.

No fake audio engine, simulated clock (`page.clock` does not affect Web Audio
and is not used) or browser audio flag is added. AP1 asserts that the audio
clock advances in real time (0.5–1.5× wall time). It advances in whole
128-frame render quanta at 48 kHz (2.67 ms): over a 300 ms timer it read
0.29867 s (112 quanta) in 19 of 20 repetitions and 0.30933 s (116 quanta)
once in Firefox, a ratio of 0.992–1.031. The loose bound only excludes a
stalled or simulated clock.

The helper is shared because M2.15B's follow-along port needs the same
probe (scheduled times, `currentTime`, the tap) and the same playback-group
locators; it has one consumer now.

**Input methods.** The driver clicked Play, Stop, the options button and
"Play from beginning" with CDP/BiDi pointer events, but changed the clef and
the example by DOM-dispatched `change` events, stubbed `window.confirm`, and
clicked Undo and New with `element.click()`. The spec uses native pointer
clicks for all of these (`locator.click`), native `selectOption` for the clef
and the example, and answers each real confirmation through Playwright's
dialog API. Two presses use `force: true` because their targets are
`aria-disabled` (Play on an empty score, "Play from beginning" while
playing): `force` skips Playwright's enabled check, not the pointer input.
`page.evaluate` only reads the probe, the cache and toolbar geometry,
scrolls the page to its end (setup) and waits for frames. Viewports use
`page.setViewportSize`. The one-note and mora scores are seeded through the
cache with `openWithCache`, as the driver did.

### `browser-check.mjs`

| #   | Legacy scenario (lines)                                                                                                                                                                                                                         | Coverage                                                                                                                                                                                                                                                                                   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Instrumentation: `AudioContext` subclass, oscillator scheduling log, destination tap, `outputPeak`, page error listeners (139–178)                                                                                                              | `helpers/audio.ts`, above                                                                                                                                                                                                                                                                  |
| 2   | Fresh storage, Kyrie XI loaded; idle, toggle Play, enabled, empty status (252–265)                                                                                                                                                              | AP1. Also: no context exists before Play (lazy creation)                                                                                                                                                                                                                                   |
| 3   | Real-pointer Play; status playing; one `running` context; one oscillator; one frequency event per authored note; all finite (266–272)                                                                                                           | AP1. Also: every frequency is on the equal-tempered MIDI lattice; the start is 50 ms after `currentTime` at creation; the first note is at the start; every later note is at least one base note after the one before; one scheduled stop                                                  |
| 4   | Output peak over 600 ms above 0.02 (273–274)                                                                                                                                                                                                    | AP1, AP3 (`expectAudible`): polled until above 0.02, then a 600 ms window at most 0.21 (one voice at the 0.2 envelope peak)                                                                                                                                                                |
| 5   | Toggle is Stop; options opened; "Play from beginning" pressed; still one oscillator; still playing; options closed (275–284)                                                                                                                    | AP1. Also: the item is `aria-disabled`; the context count is unchanged; the options close                                                                                                                                                                                                  |
| 6   | Screenshot `playing-1440` (285)                                                                                                                                                                                                                 | **Removed (C)**                                                                                                                                                                                                                                                                            |
| 7   | Stop: idle; `stopStateMs` measured; oscillator ended; peak over 200 ms exactly 0 (287–295)                                                                                                                                                      | AP1 (`expectSilenced`, then a 250 ms window exactly 0). Also: Stop adds a second, earlier `stop` time. The elapsed-time number is **removed (B)**                                                                                                                                          |
| 8   | Play again: playing; one context; one active oscillator (297–301)                                                                                                                                                                               | AP1: one `running` context, oscillators `[ended, active]`, the new one with every note, audible                                                                                                                                                                                            |
| 9   | Initial clef changed during playback: idle; every oscillator ended; peak 0 over 150 ms; Undo clicked (303–314)                                                                                                                                  | AP2. Also: Undo restores the cached document byte for byte (the driver clicked Undo without checking it), and creates no oscillator                                                                                                                                                        |
| 10  | Play, then load Dies Irae: idle; every oscillator ended (316–325)                                                                                                                                                                               | AP3, with silence at the tap                                                                                                                                                                                                                                                               |
| 11  | Dies Irae: one event per note; every gap 1, 1.5, 2, 2.5, 3, 4 or 5 base notes; some gaps include a pause; peak above 0.02 (326–352)                                                                                                             | AP3. The allowed gaps are 1, 1.5, 2, 3 and 4: the spec asserts from the bundled file that Dies Irae has no mora, so 2.5 and 5 (a mora note plus a pause) cannot occur. Tally recorded as evidence                                                                                          |
| 12  | Toolbar at 1440×1000, 390×1100, 320×900: controls in the toolbar and not pinned while visible; scrolled to the end, Stop visible, topmost, no h-scroll, same toolbar height; sticky → inside the toolbar, not pinned; static → pinned (353–395) | AP4. The sticky/static outcome per viewport is asserted (sticky, sticky, static), not only read. Toolbar heights are compared with those **before Play**, not only top-versus-end during playback. Also: Playwright's hit-target check on Stop (`click({ trial: true })`) at each viewport |
| 13  | Screenshots `playing-end-{width}` (394)                                                                                                                                                                                                         | **Removed (C)**                                                                                                                                                                                                                                                                            |
| 14  | Real-pointer Stop at 320×900; not pinned afterwards; viewport reset (396–405)                                                                                                                                                                   | AP4. Also: silence at the tap, and the group is back inside its slot's rectangle                                                                                                                                                                                                           |
| 15  | Seeded one-note chant: playing, then idle by itself; one oscillator, one event, ended (407–435)                                                                                                                                                 | AP5. Also: only its own scheduled stop, 0.4 s after the start                                                                                                                                                                                                                              |
| 16  | Seeded plain, mora, plain: gaps exactly 0.4 and 0.8 s; total 1.6 s; Stop (436–476)                                                                                                                                                              | AP6                                                                                                                                                                                                                                                                                        |
| 17  | New (stubbed confirm): status "No notes to play."; toggle `aria-disabled`; real press creates no oscillator (477–487)                                                                                                                           | AP7, with the real confirmation. Also: no context is created and the status stays idle                                                                                                                                                                                                     |
| 18  | Fresh page, `AudioContext` set to `undefined`; real press; status failed, text matches "not available"; no page errors (488–497)                                                                                                                | AP8. The API is absent before the app loads (init script); the full status text is asserted; nothing is scheduled. Every other test also asserts no errors                                                                                                                                 |
| 19  | Result JSON and screenshot directory to stdout; CDP/BiDi transport, mouse synthesis, viewport emulation, polling helpers (1–137, 180–251, 498–509)                                                                                              | **Removed (A)**                                                                                                                                                                                                                                                                            |

#### Reused coverage (not repeated)

The pure timing and pitch matrix stays in Vitest, which the README's
[automated checks](#automated-checks) describe in full. The browser tests do
not repeat it; by name:

- `proofreading-performance.test.ts`: "playback register convention"
  (degree → MIDI, including octave boundaries; "applies a flat after the
  diatonic step"); "proofreading performance" ("sounds a one-note chant
  once", "plays an empty score as an empty performance", "plays every note
  of every neume kind in tuple order with stable identities", "keeps
  repeated notes as distinct, back-to-back events", "follows initial and
  mid-score C and F clefs", "sounds the same melody after melody-preserving
  clef edits"); "division pauses" (all five tests, including "grows with
  division weight" and "pauses once, for the longest, when divisions share a
  boundary"); "mora" ("doubles a marked note", "matches the editor command
  for marking the final two notes", "adds a division pause after a
  lengthened note", "rejects unsupported mora data instead of reinterpreting
  it"); "B flats and naturals in playback"; "unplayable scores"; and
  "bundled examples" ("interprets %s note for note" for every example,
  including Kyrie XI's and Pater Noster's mora notes).
- `web-audio-synth.test.ts`: "midiToFrequency"; "schedulePerformance"
  ("schedules every note on the audio clock with one oscillator", "gives
  each note its own envelope that returns to silence", "holds a
  mora-lengthened note for its whole doubled duration", "keeps silence
  through a division pause", "reports the natural end once and releases its
  nodes", "stops promptly with a short fade instead of waiting for the
  score", "ignores stop after the performance ended").
- `playback-controller.test.ts`: "creates and resumes the context in the
  gesture, then plays", "restarting replaces the session and reuses one
  context without overlap", "a stop before the context resumes prevents any
  sound", "only the latest of several pending plays can sound", "does
  nothing audible for an empty performance", "reports an unavailable audio
  context without throwing", "reports a refused resume and can try again",
  "reports a context that resumes but stays suspended", "dispose silences,
  closes the context and ignores later callbacks", "replaces a closed
  context on the next play".

The browser tests protect what those fakes cannot: that the real browser
accepts and renders the schedule, that signal reaches the destination and
stops, user-activated Play and Stop, the visible controls, and the
integration with editing and document replacement.

### Removals

- **A. Transport and evidence plumbing** (row 19). The CDP/BiDi client,
  synthesized mouse events, viewport emulation, polling helpers and the
  result JSON are harness code. Playwright provides the input, viewports and
  waiting; measured values are attached to AP1, AP3 and AP4 as test
  annotations.
- **B. Stop latency in milliseconds** (row 7). The driver recorded
  `stopStateMs` but asserted nothing on it. The contract is that Stop
  silences promptly ([playback](../../playback.md#audio-rendering): a 30 ms
  fade). AP1 asserts the idle state, a stop time earlier than the scheduled
  end, the ended oscillator and exact silence; `web-audio-synth.test.ts`
  asserts the fade length.
- **C. Screenshots** (rows 6, 13) were written to a temporary directory for
  optional human review and never compared. Playwright keeps a screenshot
  and trace on failure.

### Limitations of the instrumentation

- **No listener.** A nonzero peak proves the browser rendered a signal at the
  destination. It does not prove pitch, timbre or envelope sound right.
  The [listening checks](#listening-manual) stay manual.
- **Muted output in headless Chromium.** Playwright starts headless Chromium
  with `--mute-audio`. Muting acts on the output device, after the graph, so
  the tap still sees the full signal (peak ≈ 0.199). The legacy runner's
  Chromium is not muted; both read the same peaks.
- **Autoplay is not enforced.** A probe page in both Playwright browsers
  (Chromium 159.0.8154.6 headless shell, Firefox 159.0) created an
  `AudioContext` with no user gesture, and it was `running`. So the spec
  cannot show that Play _needs_ user activation; it shows only that the real
  pointer path works. Context creation and resume inside the gesture are
  covered by `playback-controller.test.ts` ("creates and resumes the context
  in the gesture, then plays"). Playwright Firefox's context reported
  `suspended` at construction inside a click and `running` shortly after,
  which the app's `resume()` handles.
- **The probe wraps app calls.** It sees only scheduling the app does through
  `AudioContext`, `OscillatorNode` and `AudioNode.connect`. A future engine
  built on other nodes (an `AudioWorklet`, a buffer source) would need the
  probe extended; its tap would still see the signal.
- **Timing equality is to the microsecond** of the scheduled values, which
  the browser reports back exactly as the app wrote them. It is not a
  measurement of when sound was rendered.

### M2.15A checkpoint results and negative controls

Linux x64, Node 24.12.0. Branch `test/playwright-m2-15a-audio-playback`,
production code identical to `master` `f54546d`.

- **Legacy driver** on `f54546d` (`npm run verify:browser -- --driver
audio-playback --browser both`; Chromium 157.0.8103.38 snap, Firefox 146.0):
  **Chromium pass (8.7 s), Firefox pass (10.9 s).** Peaks: Kyrie XI 0.1991 /
  0.1998, Dies Irae 0.1993 / 0.1998, 0 after Stop. Dies Irae gaps
  `{1: 555, 2: 37, 4: 20}` in both. Toolbar heights 264/423/468 px
  (Chromium) and 272/431/476 px (Firefox) at 1440/390/320; sticky at 1440
  and 390, static and pinned at 320.
- **New spec** (Playwright 1.65.1; Chromium 159.0.8154.6, Firefox 159.0):
  **8/8 pass in each browser.** Measured values equal the driver's: the same
  peaks, the same Dies Irae tally and the same toolbar heights and
  sticky/pinned outcomes in each browser. The toolbar is 26 px taller at
  1440 than in the 2026-11-18 record (238/246 px); the legacy driver
  measures the same change on `master`.
- **Repeatability:** `--repeat-each=10`, both browsers: **160/160 passed**
  (1.8 min). Every repetition gave the same Dies Irae tally and toolbar
  heights. Kyrie XI peaks were 0.199094 ± 0.00000002 (Chromium) and
  0.199788 ± 0.000002 (Firefox). Every scheduled time and gap was exact to
  the microsecond. The only clock variation was the one Firefox read of
  four extra render quanta over a 300 ms timer (above), well within the
  real-time bound. No timing assertion was relaxed.
- **Negative controls** (temporary production edits, each discarded with
  `git checkout`; `src/` clean afterwards; each failed in both browsers):
  - _Missing signal_: `output.connect(context.destination)` removed from
    `web-audio-synth.ts`. AP1 fails: peak 0, expected above 0.02.
  - _Overlapping playback_: the "Play from beginning" guard removed from
    `PlaybackControls.tsx` and the previous session's `silence()` removed
    from `playback-controller.ts`'s `play`. AP1 fails "no overlapping
    session": two oscillators, neither ended.
  - _Incorrect mora timing_: `moraNoteLengths` set to 1. AP6 fails "the mora
    note lasts two base notes" (gaps 0.4, 0.4). Run once with the overlap
    edit to `PlaybackControls.tsx` still present by mistake and again on its
    own; both failed the same way.
  - _Stop that does not silence_: the fade and `oscillator.stop` removed
    from `stop()`. AP1 fails: the oscillator never ends.
  - _No stop on document change_: the `[document]` stop effect removed from
    `use-playback.ts`. AP2 and AP3 fail: still playing after the clef edit
    and after Load example.
  - _Unhandled rejection_: a rejected promise added to the unavailable path.
    AP8 fails in `afterEach` ("uncaught page errors"), caught by
    Playwright's `pageerror` in both browsers.
- The standard gate (`format:check`, `lint`, `test`, `build`, `git diff
--check`) and `test:verify-runner` passed at the checkpoint and again at
  the finalized head, with one complete Playwright run; see the PR.

### Product defects

None found.
