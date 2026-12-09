# Audio playback verification (Audio 1)

The [playback guide](../../playback.md) owns the contract. This record covers
what automated checks prove, what they cannot prove, and the dated results.

**M2.17 (2026-12-09):** both legacy drivers, `browser-check.mjs` and
`follow-along-check.mjs`, were deleted with the custom runner and its
`audio-playback` smoke preset; Playwright's `audio-playback.spec.ts` and
`audio-follow-along.spec.ts` replace them. Mentions of the drivers below are
historical; see [M2.17 runner retirement](#m217-runner-retirement).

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

Superseded by the [review follow-up results](https://github.com/OceanOSdev/gregorian-chant-editor/pull/102#issuecomment-6972185388).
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

Status: **crosswalk accepted; driver retired in M2.17** (until M2.17:
"driver kept"; see [M2.17 runner retirement](#m217-runner-retirement)). The
owner approved this crosswalk, the spec and the shared Web Audio instrumentation at `22a4093`.
M2.15 is split into M2.15A (this driver, `browser-check.mjs`, Basic Audio
Playback) and M2.15B (`follow-along-check.mjs`: selection, speed and
follow-along). Both legacy scripts, their runner manifest entries and the
legacy `smoke` preset (`audio-playback`) stay through M2.15; the hosted
`@smoke` selection is unchanged. Removal is planned for M2.17, together with
the custom runner, after both M2.15 crosswalks are accepted. The owner
confirmed that sequencing at the M2.15B closeout (see
[M2.15B](#playwright-migration-m215b)). The historical results and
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
  the context's `currentTime` at creation, and its `ended` event. (M2.15B
  corrected how AP1 measures the scheduling headroom; see
  [AP1's clock read](#ap1s-clock-read-corrected-in-m215b).)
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
| 3   | Real-pointer Play; status playing; one `running` context; one oscillator; one frequency event per authored note; all finite (266–272)                                                                                                           | AP1. Also: every frequency is on the equal-tempered MIDI lattice; the start is 50 ms after the scheduler's own `currentTime` read (corrected in M2.15B); the first note is at the start; every later note is at least one base note after the one before; one scheduled stop               |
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

## Playwright migration (M2.15B)

Status: **crosswalk accepted; driver retired in M2.17** (until M2.17:
"driver kept"; see [M2.17 runner retirement](#m217-runner-retirement)). The
owner accepted AF1–AF16,
this crosswalk and the [AP1 clock-read correction](#ap1s-clock-read-corrected-in-m215b)
at `7c4c2e3`. AF6's single unreproduced Firefox failure stays documented
[below](#unreproduced-af6-in-firefox-once) as a nonblocking risk; its
scroll-trace diagnostics stay in the spec. This ports
`follow-along-check.mjs` (runner driver `audio-follow-along`: start from
selection, speed, the sounding-note cue and follow scrolling) to
[`tests/e2e/audio-follow-along.spec.ts`](../../../tests/e2e/audio-follow-along.spec.ts)
(AF). It runs on the production preview in **Chromium and Firefox**, as the
driver did. Both legacy audio scripts, their runner manifest entries and the
`audio-playback` smoke preset are intentionally retained; the hosted
`@smoke` selection is unchanged. The confirmed sequence is: M2.16 audits the
non-routine diagnostic scripts, then M2.17 removes both legacy audio scripts,
their manifest entries and the smoke preset together with the custom runner.
The Audio 1 and Audio 2 results and the [listening checks](#listening-manual)
stay.

| ID   | Test                                                                                                                                                            |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AF1  | a selected mid-Podatus note starts the exact tail; selection is not announced; the cue keeps to the audio clock through the finalis pause and clears at the end |
| AF2  | Play from beginning ignores and keeps the selection; selecting during playback does not restart it; Stop clears the cue                                         |
| AF3  | at 0.5× every gap doubles, the speed is locked while playing, the cue keeps to the slowed audio clock and an edit stops it and clears the cue                   |
| AF4  | replacing the document during playback stops it and clears the cue                                                                                              |
| AF5  | at 1.5× Dies Irae 1440×1000: the next system's sounding note is revealed below the toolbar and is the pointer target; a manual scroll away is respected         |
| AF6  | the same, Dies Irae 320×900                                                                                                                                     |
| AF7  | the same, Salve Regina Dominican 320×900                                                                                                                        |
| AF8  | the same, Dies Irae 1440×1000 with 150% CSS zoom                                                                                                                |
| AF9  | at 320×600 the pinned controls: a note beside them keeps the full height, a note under their columns is lifted clear and stays the pointer target               |
| AF10 | Play reveals the first sounding note, off to the right, inside the score viewport without page overflow or moving focus (sideways-scrolling score at 320px)     |
| AF11 | under 150% CSS zoom, keyboard focus reveal and follow reveal both leave the note 8 ± 2 px inside the right edge (sideways-scrolling score at 320px)             |
| AF12 | a score click closes the options without selecting, also with a placement tool armed, where nothing is placed                                                   |
| AF13 | Tab and Shift+Tab departure close the options; plain Escape closes them and keeps the selection                                                                 |
| AF14 | during a clef draft, the first Escape closes only the options and the next cancels it                                                                           |
| AF15 | during a pending accidental placement, the first Escape closes only the options and the next cancels it                                                         |
| AF16 | during a lyric move, the first Escape closes only the options and the next cancels it                                                                           |

That is 16 tests per browser. None is tagged `@smoke`, for the reasons given
for M2.15A (no audio device on hosted runners) and because AF1–AF9 play for
several seconds each.

### Cue instrumentation

[`helpers/audio.ts`](../../../tests/e2e/helpers/audio.ts) gains a cue
recorder and a timing checker; the M2.15A probe is unchanged.

- `recordCues` installs, before Play, a `MutationObserver` on the whole
  document. Its callback runs as a microtask right after React commits a cue
  change. It logs the latest probed context's `currentTime`, the clock the
  scheduler wrote to, with the note now carrying `.score__note-sounding` (or
  null when the cue cleared). Only changes of that ID are logged; the
  selection outline coming or going is not a cue change. For a cued note it
  also records, at that instant, `aria-pressed`, whether the selection
  outline is present, and whether the cue's wrapper is `aria-hidden`,
  role-less, `pointer-events: none` and not the element hit at the cue's
  centre.
- `cueTiming` compares the log with the oscillator's scheduled times, which
  M2.15A's probe already records: each note's start is its frequency event,
  and its end is that start plus its length in base notes ÷ speed. Each
  appearance is measured from its note's start, each clearing from the end of
  the note it cleared. No lag may be below −10 ms; the median of each kind
  may not exceed 25 ms. These are the driver's thresholds, unchanged.
- Every timing check also re-runs the checker on the same log shifted by
  −50 ms and +50 ms (the full scheduling headroom). Both must be rejected:
  the early shift by the lead limit, the late one by the median limit. This
  shows in every run that the thresholds can see a headroom error. It does
  not replace the production negative controls below.
- Nothing is polled from Node for timing. Tests wait for a cue by polling the
  in-page log (`expect.poll`), which cannot miss a transition.

> Superseded for issue #156: `cueTiming`, its thresholds and the shifted
> copies were replaced by frame-relative verification, and follow geometry
> is now sampled synchronously with the cue change. See
> [Frame-relative cue timing](#frame-relative-cue-timing-issue-156). The
> text below records M2.15B as accepted.

Follow geometry is recorded the same way: AF5–AF11 install a second
observer that, one animation frame after each cue change, records the
sounding note's painted client rect, the sticky toolbar's bottom when it
sticks, the hit-test owner at the note's centre, page containment, the
toolbar height, the pinned controls' rect and the score viewport's rect and
`scrollLeft`. The follow reveal runs synchronously when the sounding note
changes (`useFollowSoundingNote` subscribes to the store), so one frame
later the scroll has happened. Geometry is client rects only; nothing uses
`getScreenCTM()`, which omits CSS zoom in Firefox (issue #146).

The driver's 1.5 s manual-scroll observation is kept as an in-page window
of the same length. Every frame and every `scroll` event updates the maximum
`scrollY`, which must stay 0. The window also asserts that the sounding note
was off screen when it began and that the cue advanced over at least two
notes during it, so the check cannot pass on a stalled performance.

### Input methods

The driver used CDP/BiDi pointer clicks for Play, Stop, the options and
notes, but dispatched three note-selection clicks and an Escape `keydown` on
the options button, set the clef and example through dispatched `change`
events, stubbed `confirm`, called `element.click()` on Undo and scrolled
away with `scrollTo`. The spec uses only native input for user actions:

- Notes are selected with Playwright pointer clicks on their targets. Where
  the selected note's properties panel could cover the next target, it is
  closed first with its own **Close note properties** button (`palette.ts`
  `clickNote`, as in earlier milestones). That is the user's own way past
  the panel, not a dispatched event. In AF12 the second note is the first
  neighbour whose centre the note itself owns, as in the driver.
- Speed uses the radio in the open options and a native Escape. The clef and
  the example use `selectOption`; the confirmation is answered through
  Playwright's dialog API; Undo is a pointer click.
- The manual scroll away is a native mouse wheel over the toggle.
- Three setup steps stay programmatic, each commented: CSS zoom on `<main>`
  (as in the driver); scrolling a start note to 40 px above the bottom of the
  window and the sideways score to its left edge; and in AF11, focusing `w0`
  without scrolling before the native Enter and ArrowUp. Tab browsing would
  reveal the note first and leave nothing for ArrowUp's reveal to prove. In
  AF14 the reader returns to the clef with `focus()` before the second
  Escape, because closing the options returns focus to their button; the
  driver did the same.

### `follow-along-check.mjs`

| #   | Legacy scenario (lines)                                                                                                                                                                                  | Coverage                                                                                                                                                                                                                                                                                                                                                                       |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Instrumentation: `AudioContext` subclass, oscillator log, destination tap, page errors (138–179)                                                                                                         | M2.15A `helpers/audio.ts`, unchanged. Every test's `afterEach` asserts no page errors or unhandled rejections                                                                                                                                                                                                                                                                  |
| 2   | Seeded reference score: a, Podatus p0–p1, minor, mora m, b, finalis, c (466–500)                                                                                                                         | AF1–AF4 (`seedReference`, through `openWithCache`)                                                                                                                                                                                                                                                                                                                             |
| 3   | Whole score with no selection: gaps 1, 1, 2, 2, 4 base notes; Stop clears the cue (502–512)                                                                                                              | AF1; AF2 re-asserts the gaps for Play from beginning                                                                                                                                                                                                                                                                                                                           |
| 4   | Live-status mutation counter; the toggle's `aria-describedby` includes a non-live, empty hint (514–528)                                                                                                  | AF1. The counter also watches attributes. The hint has no `role` or `aria-live`; the description is asserted with `toHaveAccessibleDescription`                                                                                                                                                                                                                                |
| 5   | p1 selected by pointer: pressed; hint "Plays from the selection" (529–535)                                                                                                                               | AF1                                                                                                                                                                                                                                                                                                                                                                            |
| 6   | a-n selected by a **dispatched** click; blur; Escape; empty hint; no status mutation; empty status (536–541)                                                                                             | AF1, with a pointer click on a-n and a native Escape on the focused note. Also: selecting a division (not a playback start) gives no hint                                                                                                                                                                                                                                      |
| 7   | p1 selected; cue log; Play: the frequencies are exactly the tail; gaps 2, 2, 4; focus on the toggle (542–549)                                                                                            | AF1. Also: the first note is at the oscillator's start; a second start from m, right after the minor pause, schedules nothing before m (the driver's p1 follows p0 directly, so it could not show a leaked pause); the description reads only "Playing" while playing                                                                                                          |
| 8   | After a fixed 150 ms: p1 pressed with both the selection outline and the cue (550–557)                                                                                                                   | AF1, read in the page at the instant p1's cue appeared, with no sleep                                                                                                                                                                                                                                                                                                          |
| 9   | Cue: `pointer-events: none`, not the hit target, no role (558–564)                                                                                                                                       | AF1 for every cue appearance, not one sample. Also `aria-hidden="true"`, and the note's accessible name and pressed state unchanged at the end                                                                                                                                                                                                                                 |
| 10  | Natural end; cue timing: order is a prefix of the schedule, never early beyond 10 ms, median ≤ 25 ms; four notes cued (565–574)                                                                          | AF1. The **complete** sequence is asserted exactly (`p1, null, m, b, null, c, null`), clearings included, so a missing transition or a cue persisting through a pause fails. Same thresholds; ±50 ms shifted copies must fail                                                                                                                                                  |
| 11  | Finalis: after b the cue clears, then c 1.2 s ± 40 ms later (575–588)                                                                                                                                    | AF1                                                                                                                                                                                                                                                                                                                                                                            |
| 12  | Cleared at the end; selection kept (589–594)                                                                                                                                                             | AF1. Also focus stays on the toggle                                                                                                                                                                                                                                                                                                                                            |
| 13  | Play from beginning: every note; p1 still pressed (596–601)                                                                                                                                              | AF2. Also: the options close                                                                                                                                                                                                                                                                                                                                                   |
| 14  | b-n selected by a **dispatched** click during playback; still one session (602–605)                                                                                                                      | AF2, with a pointer click (after closing the note properties). Also: p1 deselected, b-n selected, status still playing, the one oscillator not ended                                                                                                                                                                                                                           |
| 15  | Stop clears the cue (606–612)                                                                                                                                                                            | AF2, stopped during the mora note. Also: silence at the tap, and the interrupted cue log is a prefix of the schedule through m, then one clearing, on the audio clock                                                                                                                                                                                                          |
| 16  | Speed chosen with a pointer click, closed with a **dispatched** Escape (321–345, 615–616)                                                                                                                | AF3 (and AF5–AF8 at 1.5×): native radio `check` and Escape; the options button's name shows the speed                                                                                                                                                                                                                                                                          |
| 17  | 0.5×: gaps 2, 2, 4, 4, 8 (617–621)                                                                                                                                                                       | AF3. Also the status reads "Playing at 0.5×"                                                                                                                                                                                                                                                                                                                                   |
| 18  | Speed `fieldset` disabled while playing (622–631)                                                                                                                                                        | AF3: all five radios disabled, and the "Change the speed after Stop." note                                                                                                                                                                                                                                                                                                     |
| 19  | Fixed 2.6 s wait; slowed cue timing over at least three notes (632–642)                                                                                                                                  | AF3 waits on the in-page log for b (4.8 s in), so five notes and the minor-pause clearing are timed against the slowed clock                                                                                                                                                                                                                                                   |
| 20  | Initial clef changed by a **dispatched** `change`: idle, cue cleared; Undo by `element.click()` (643–654)                                                                                                | AF3 with `selectOption`, silence at the tap, the interrupted prefix (`a, p0, p1, null, m, b`, then the clearing), and a pointer click on Undo that restores the document                                                                                                                                                                                                       |
| 21  | Speed reset to 1× (655)                                                                                                                                                                                  | **Removed (D)**                                                                                                                                                                                                                                                                                                                                                                |
| 22  | Play from beginning; cue shown; Kyrie loaded by a **dispatched** `change` with a stubbed confirm: idle, cue cleared, oscillator ended (657–679)                                                          | AF4, with the real Load example and its confirmation. Also silence at the tap and the interrupted cue prefix                                                                                                                                                                                                                                                                   |
| 23  | Dismissal score: four Punctums, a flat, an F clef on line 3, two syllables (684–709)                                                                                                                     | AF12–AF16 (`seedDismiss`)                                                                                                                                                                                                                                                                                                                                                      |
| 24  | Select mode: a click on a topmost neighbouring note closes the options; selection kept, no new selection, focus on the options button (710–729)                                                          | AF12                                                                                                                                                                                                                                                                                                                                                                           |
| 25  | Punctum armed: a staff click closes the options; nothing placed; tool still armed (730–759)                                                                                                              | AF12. Also a control: the same press with the options closed does place a note (then undone), so "nothing placed" is not vacuous                                                                                                                                                                                                                                               |
| 26  | Tab and Shift+Tab departure close the options (760–769)                                                                                                                                                  | AF13                                                                                                                                                                                                                                                                                                                                                                           |
| 27  | Plain Escape closes the options and keeps the selection (770–778)                                                                                                                                        | AF13. Also focus returns to the options button                                                                                                                                                                                                                                                                                                                                 |
| 28  | Clef draft, pending accidental placement, lyric move: the first Escape closes only the options, the next cancels (779–863). Pending was read from the clef's label text, a disabled button and a help id | AF14–AF16, one test each. Each state is established through its own controls and recognised by the UI it shows: the **Edit selected clef** group with one draft preview and "draft staff line 4" in the clef's name; the **Choose accidental placement** group; the **Move syllable** region. Each is asserted before and after opening the options and after the first Escape |
| 29  | Dismissal left the score unchanged (864)                                                                                                                                                                 | AF12–AF16 `afterEach`, comparing the parsed document                                                                                                                                                                                                                                                                                                                           |
| 30  | Follow across systems at 1.5× in four cases, from the last note of the third system (866–944)                                                                                                            | AF5–AF8. The precondition (the next system starts below the window) is measured when the start note is revealed. The next system's first cued note is checked from the in-page sample, instead of 50 ms polling plus a fixed 120 ms wait                                                                                                                                       |
| 31  | Manual `scrollTo(0, 0)`; after a fixed 1.5 s, `scrollY` is 0 (927–934)                                                                                                                                   | AF5–AF8 with a native wheel; the 1.5 s window is observed every frame (see above)                                                                                                                                                                                                                                                                                              |
| 32  | Pinned controls at 320×600 from the seventh system: a note beside them keeps the full height; the first note under them is above them and topmost (946–1003)                                             | AF9. **Every** note under the columns on that system must be in view, topmost and above the controls, not only the first                                                                                                                                                                                                                                                       |
| 33  | Sideways score at 320×900: overflow, w0 off to the right; Play reveals w0 inside the score viewport, no page overflow, focus kept (1005–1070)                                                            | AF10. Also the cue clears at the natural end                                                                                                                                                                                                                                                                                                                                   |
| 34  | 150% CSS zoom in the sideways score: keyboard reveal (Enter, ArrowUp) and follow reveal 8 ± 2 px inside the right edge (1071–1120)                                                                       | AF11. The ArrowUp is shown to have edited the score and kept focus on w0; Undo restores it. The follow reveal is measured at w0's own cue frame, not after a fixed 300 ms                                                                                                                                                                                                      |
| 35  | Screenshots `follow-*` (924–926, 1000, 1068)                                                                                                                                                             | **Removed (C)**                                                                                                                                                                                                                                                                                                                                                                |
| 36  | CDP/BiDi transport, mouse and key synthesis, viewport emulation, polling helpers and the result JSON (1–137, 180–245, 1122–1134)                                                                         | **Removed (A)**; evidence is attached to AF1–AF3, AF5–AF9 and AF11 as test annotations                                                                                                                                                                                                                                                                                         |

Removals A and C are those of [M2.15A](#removals). In addition:

- **D. Speed reset** (row 21). The driver shared one page across scenarios
  and put the speed back to 1× for the next one. Every Playwright test opens a
  fresh page, and the speed is transient UI state that is never stored
  ([playback](../../playback.md#speed)), so there is nothing to reset.

#### Reused coverage (not repeated)

The pure contracts stay in Vitest, as listed under
[Audio 2 follow-along](#audio-2-follow-along):
`performance-navigation.test.ts` (start resolution for every selection kind,
rebasing without an inherited pause, all five speeds, `activeNoteAt` at
half-open boundaries, pauses and mora holds), `sounding-note.test.ts`
(change-only notification), `follow-sounding-note.test.ts` (the follow
decision), `focus-visibility.test.ts` (`zoomFactor`),
`sticky-visibility.test.ts` (the pinned columns) and
`playback-controller.test.ts` / `web-audio-synth.test.ts` (`elapsedSeconds`
and `startTime`). Toolbar reachability during playback is M2.15A's AP4.

### Interrupted performances

AF2, AF3 and AF4 stop playback on purpose. For each, the recorded sequence
must be a prefix of the complete schedule
(`a, p0, p1, null, m, b, null, c, null`) that reaches at least a named note
(m for AF2, b for AF3, a for AF4), followed by exactly one clearing, unless
the stop fell in a pause, where the cue was already clear. The final
clearing is the stop, not the schedule, so it is excluded from the timing
check; every earlier change is timed. Which prefix is seen depends on how
long Stop takes after the awaited note appears. AF2's Stop is pressed during
m, which lasts 0.8 s. In Firefox it sometimes lands just after b begins
(see the repeatability results below); both are correct.

### M2.15B checkpoint results

Linux x64, Node 24.12.0. Branch `test/playwright-m2-15b-audio-follow-along`,
production code identical to `master` `ab0489a`.

- **Legacy driver** on `ab0489a` (`npm run verify:browser -- --driver
audio-follow-along --browser both`; Chromium 157.0.8103.38 snap, Firefox
  146.0): **Chromium pass (37.8 s), Firefox pass (42.3 s).** Cue lags:
  Chromium start 14 ms, end 9 ms; Firefox start 3 ms, end 9–19 ms. Finalis
  silence 1.205 s / 1.184 s. Zoomed keyboard and follow reveal gaps 7.1 px /
  7.4 px. Every follow case was revealed and both pinned-control cases held.
- **New spec** (Playwright 1.65.1; Chromium 159.0.8154.6, Firefox 159.0):
  **16/16 pass in each browser.** The measured values agree with the
  driver's:
  - cue start lags 3–19 ms and end lags 3–19 ms, with no lead;
  - finalis silence 1.184–1.205 s;
  - zoomed reveal gaps 7.1 px (Chromium) and 7.6 px (Playwright Firefox,
    a different Firefox build from the driver's 7.4 px);
  - toolbar heights during follow equal to before Play: 264/468 px
    (Chromium) and 272/476 px (Firefox) at 1440/320, and 393/405 px at 150%
    zoom;
  - the same pinned-controls geometry (controls' top 544.8 px; the
    beside note's bottom below it, the under note's above it).
- **Repeatability:** `--repeat-each=10`, both browsers, 16 workers:
  **320/320 passed** (3.6 min). Over those runs:

  | Test (browser) | Start lags (ms) | End lags (ms) | Worst run median (start / end) | Other                                                                |
  | -------------- | --------------- | ------------- | ------------------------------ | -------------------------------------------------------------------- |
  | AF1 (C)        | 3–14            | 9–19          | 14 / 19                        | finalis 1.184–1.205 s                                                |
  | AF1 (F)        | 3–25            | 9–19          | 14 / 19                        | finalis 1.195–1.205 s                                                |
  | AF2 (C)        | 3–19            | 9–19          | 14 / 19                        | prefix always `a, p0, p1, –, m`                                      |
  | AF2 (F)        | 3–19            | 9–19          | 14 / 19                        | prefix `a, p0, p1, –, m` or `a, p0, p1, –, m, b` (Stop just after b) |
  | AF3 (C, F)     | 3–14            | 3–14          | 14 / 14                        | prefix always `a, p0, p1, –, m, b`                                   |

  Lags fall on a few discrete values: the frame-driven sampling plus
  128-frame render quanta at 48 kHz (2.67 ms). The worst median, 19 ms,
  leaves 6 ms under the unchanged 25 ms limit. The single 25 ms Firefox lag
  was one start and not a median. In AF5–AF8 the cue advanced over 4–6 notes
  during every 1.5 s manual-scroll window, and the page never moved
  (maximum `scrollY` 0). AF11's gaps were identical in every repetition.
  AF1 was later extended with the start from m (below) and repeated 10 more
  times per browser: 20/20.

- **Negative controls** (temporary production edits applied by a script,
  each discarded with `git checkout -- src`, `src/` clean afterwards; each
  run in both browsers):

  | Control                                                                                                    | Result                                                                                                                                                                         |
  | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
  | Cue 50 ms late: `elapsedSeconds()` minus 0.05 (`playback-controller.ts`)                                   | AF1–AF3 fail in both: medians 51–67 ms over the 25 ms limit                                                                                                                    |
  | Cue 50 ms early: `elapsedSeconds()` plus 0.05                                                              | AF1–AF3 fail in both: the cue leads by up to 50 ms                                                                                                                             |
  | Cue persists through pauses: the store ignores `set(null)` (`sounding-note.ts`)                            | AF1–AF3 fail in both: a cue is still painted after the natural end and after Stop or the edit                                                                                  |
  | Missing transitions: the store ignores a change between two notes                                          | AF1–AF3 fail in both: the sequence becomes `a, –, m, –, c, –` (AF3 never reaches b)                                                                                            |
  | Broken follow reveal: `revealElement` not called (`follow-sounding-note.ts`)                               | AF5–AF11 fail in both (14 of 14)                                                                                                                                               |
  | Manual scroll not respected: `shouldRevealSoundingNote` always true                                        | AF5–AF8 fail in both (8 of 8): the page is pulled back to `scrollY` 503–1650 px within the window; AF9, which does not scroll away, passes                                     |
  | Wrong start: a selected note starts at its neume's first note (`performance-navigation.ts`)                | AF1 fails in both: the scheduled frequencies include p0                                                                                                                        |
  | Inherited pause: `performanceFrom` rebases on the previous note's end instead of the selected note's start | First run: **AF1 passed**, because p1 follows p0 with no pause. AF1 was extended to also start from m (right after the minor pause); rerun, AF1 fails in both (0.4 s before m) |
  | Escape propagates: the options' capture-phase Escape no longer stops propagation (`PlaybackControls.tsx`)  | AF13–AF16 fail in both (8 of 8): each pending interaction is cancelled by the first Escape, and plain Escape also clears the selection                                         |

  The thresholds and assertions were not changed for any control. The
  inherited-pause finding was a gap in the driver too (it started only from
  p1); the extended AF1 closes it.

- **Gate** at the first checkpoint (`6c8928c`): `format:check`, `lint`,
  `test` (119 files, 2,719 tests), `build`, `tsc -p tsconfig.e2e.json`,
  `git diff --check` and `test:verify-runner` (28/28) passed. The complete
  Playwright suite had 1,181 passed, 4 skipped (existing scoped skips in other
  specs) and 1 failed: AP1, corrected below.

### AP1's clock read (corrected in M2.15B)

**The original assertion was invalid.** AP1 asserted
`start − createdAt = 0.05 s` (to 6 decimals). `schedulePerformance` computes
`start = context.currentTime + 0.05` and only then calls
`createOscillator()`. The probe stamped `createdAt` with a second
`currentTime` read inside `createOscillator()`. The two reads are different
moments: the audio clock runs on the audio thread and can advance in
128-frame render quanta between them. The failing value, 0.03933 s, is
0.05 s minus exactly four quanta (4 × 128 / 48,000 s). The scheduler was
right; the test compared its start with the wrong clock read. With
`audio-follow-along.spec.ts` running alongside, AP1 failed in Chromium in 4
of 52 runs at the first checkpoint, but passed 30/30 alone and 160/160 with
only `audio-playback.spec.ts`.

**The probe now measures the read the scheduler used.**
`RecordedAudioContext` (still a subclass of the real `AudioContext`)
shadows the `currentTime` getter. Each page read calls the browser's own
`BaseAudioContext.prototype` getter and returns its value unchanged. The
probe remembers the last value returned to the page, and `createOscillator`
records it on the oscillator as `clockRead`. In `schedulePerformance` the
last page read before `createOscillator()` is the scheduler's
`context.currentTime`, so AP1 asserts
`start === clockRead + 0.05` with exact equality. It is the same
double-precision sum the scheduler computed, so there is no tolerance. The
probe's own reads (`createdAt`, `clockAdvance`, the cue recorder's
timestamps) go through the raw getter, so they never count as page reads.
`createdAt` stays as a diagnostic, and AP1 asserts `createdAt ≥ clockRead`.
AP1's evidence records the gap between the two reads in render quanta. No
clock is faked, and no scheduled time or audio behaviour changes.

**Before and after, under the same load** (both audio specs, Chromium,
`--repeat-each=20`, 16 workers, 199 s each):

| Probe    | AP1     | Other 460 tests | Gap between the two reads   |
| -------- | ------- | --------------- | --------------------------- |
| Original | 13 / 20 | 460 / 460       | (not recorded)              |
| Read     | 20 / 20 | 460 / 460       | 0 in 8 runs, 4 quanta in 12 |

So in 12 of 20 runs the original assertion would have compared against a
clock four quanta later. Firefox's gap was 0 in every run observed.

**Negative control** (temporary edit to `startDelaySeconds` in
`web-audio-synth.ts`, discarded with `git checkout -- src`): at 60 ms, AP1
fails in both browsers, the start reading 10 ms later than
`clockRead + 0.05`. At 40 ms it fails in both, 10 ms earlier. In Firefox
the clock read was exactly 0, because its context starts suspended.

**After the correction:**

- AP1: 20/20 in Chromium under the load above.
- Both audio specs, both browsers, `--repeat-each=10`: 479/480. AP1 passed
  all 20, with a 4-quantum gap in 4 of the 10 Chromium runs. AF1–AF3 cue lags
  stayed 3–19 ms, with worst medians of 14 ms (start) and 19 ms (end), under
  the unchanged limits: no lead beyond 10 ms, median at most 25 ms. The one
  failure is AF6 in Firefox, below.
- The complete Playwright suite, normal configuration, twice: 1,182 passed,
  4 skipped (existing scoped skips in other specs), 0 failed each time.
- Gate at the corrected head: `format:check`, `lint`, `test` (119 files,
  2,719 tests), `build`, `tsc -p tsconfig.e2e.json`, `git diff --check` and
  `test:verify-runner` (28/28) pass.

### Closeout verification

On the closeout head, whose test code is unchanged from `7c4c2e3`:

- both audio specs passed in Chromium and Firefox, 48/48;
- the complete Playwright suite had 1,182 passed, 4 skipped (existing scoped
  skips in other specs) and 0 failed;
- the gate passed: `format:check`, `lint`, `test` (2,719 tests), `build`,
  `tsc -p tsconfig.e2e.json`, `git diff --check` and `test:verify-runner`
  (28/28).

The same-revision legacy comparison, repeatability and negative controls
above are reused, as agreed.

### Unreproduced: AF6 in Firefox once

In that `--repeat-each=10` run of both specs in both browsers, AF6 (Dies
Irae 320×900, Firefox) failed once. After the wheel to the top, `scrollY`
stayed at 14.3 px for the whole 5 s wait instead of reaching 0. Later runs
traced every `scroll` event from the wheel on. The wheel in Playwright
Firefox scrolls to 0 in one step, not as an animation, so an interrupted
smooth scroll was ruled out. The failure did not recur in 32 further AF6 Firefox runs
(10 in each run below, plus one in each complete suite):

- two more `--repeat-each=10` runs of both specs in both browsers (960
  tests, all passed);
- one Firefox-only run (240 tests, all passed);
- the two complete-suite runs.

The failing run's trace was overwritten before it could be read, so the
cause is unknown. The assertion is unchanged. AF5–AF8 now attach that scroll
trace (time, `scrollY` and sounding note per event) to the report if the
page does not reach the top; a forced failure confirmed the attachment. No
retry or tolerance was added.

### Product defects

None found.

### Limitations

- As for M2.15A: no listener, and nothing shows that the cue _looks_ in
  sync. The recorder measures when the DOM changed against the audio clock,
  not when a frame was presented or sound was output.
- The cue lags reflect headless frame timing on this machine; the 25 ms
  median limit leaves about 6 ms of margin at the worst observed median.
  (Superseded: the median limit failed under load and was replaced; see
  [Frame-relative cue timing](#frame-relative-cue-timing-issue-156).)
- The follow tests use the bundled Dies Irae and Salve Regina Dominican and
  their system breaks at these widths and fonts. A layout change that moves
  those breaks changes which notes are measured, not the assertions.
- CSS zoom is emulated on `<main>`, as in the driver; real browser zoom is
  not exercised.

## Pinned controls with batched observer entries (issue #156)

Status: **fixed; merged in PR #157 (`7b8a2dc`).** (This line read "awaiting
review" until M2.17 updated it.) This is the AF9 part of
[issue #156](https://github.com/OceanOSdev/gregorian-chant-editor/issues/156).
The other intermittent audio failures (AF1, AF2, AF6) are not addressed here.

### Cause

`PlaybackControls` read only the first entry of each IntersectionObserver
callback: `([entry]) => setSlotVisible(entry.intersectionRatio >= 0.99)`.
Under load, one callback can carry two entries for the slot, oldest first.
In every observed case they were `[ratio 1, ratio 0]`: the slot was
visible, then scrolled away. The stale first entry won, so the controls
never pinned and AF9 timed out waiting for `.editor-playback--pinned`. An
empty batch would have thrown a `TypeError` inside the callback.

### Correction

The callback now uses the latest entry (`entries.at(-1)`) and ignores an
empty batch. The slot is the observer's only target. The 0.99 visibility
threshold, the observer thresholds `[0, 0.99, 1]` and all other playback
behaviour are unchanged. AF9 is unchanged.

### Regression

`tests/e2e/playback-pinning.spec.ts` covers the batched-entry cases. A test
init script wraps `IntersectionObserver` without changing any observer's
callback, options or behaviour. It records only the observer that observes
`.editor-playback-slot`, and each test checks that there is exactly one live
observer. While Dies Irae plays at 320×600, with the slot really in view,
the tests call that observer's own callback with constructed batches:

| Test                | Batch                                                   | Expected                  |
| ------------------- | ------------------------------------------------------- | ------------------------- |
| Visible then hidden | `[1, 0]`                                                | The controls pin          |
| Hidden then visible | `[0]` (setup: pins), then `[0, 1]`                      | The controls unpin        |
| Empty batch         | `[]` while unpinned, then `[0]`, then `[]` while pinned | No error, state unchanged |

The spec is separate from the two audio specs, so the approved 480-run
repeat matrix (`audio-playback`, `audio-follow-along`) is not changed.

**Against the original implementation** (revision `987de64`, product
unchanged), all six runs (three tests in two browsers) failed at their
intended assertion:

- both directions timed out on the pinned state;
- the empty batch threw `TypeError: Cannot read properties of undefined
(reading 'intersectionRatio')` (Chromium) and `TypeError: can't access
property "intersectionRatio", e is undefined` (Firefox).

**With the correction:** 30/30 (`--repeat-each=5`, both browsers).

### Load verification (D1 method)

AF9 in Chromium, `--repeat-each` 40 or 80, 8 workers, with 16 busy threads
of synthetic CPU load. A diagnostic copy of the spec (outside the tracked
suite) logged every IntersectionObserver callback with a callback id. A
"batch" is one callback carrying more than one entry for the slot.

| Run                | Product   | Result | Batches          | Failures with a batch |
| ------------------ | --------- | ------ | ---------------- | --------------------- |
| D1 (investigation) | Original  | 35/40  | 5, all `[1, 0]`  | 5 of 5                |
| Before, ×40        | Original  | 40/40  | 0                | None (inconclusive)   |
| Before, ×80        | Original  | 75/80  | 5, all `[1, 0]`  | 5 of 5                |
| After, ×40         | Corrected | 40/40  | 1, `[1, 0]`      | None                  |
| After, ×80         | Corrected | 80/80  | 14, all `[1, 0]` | None                  |

On the original, every batched run failed and no unbatched run failed. On
the correction, all 15 batched runs passed. The ×40 "before" run had no
batch, so it neither confirms nor rules out the defect. One further "after"
run was invalid, and is excluded from the table: a naming error in the
diagnostic logger stopped the app's callback from receiving entries (40/40
failed). The tracked suite was not affected. All logs, reports and failure
artifacts, including the invalid run, are kept outside the repository with
the issue #156 evidence.

### Limitations

- The regression constructs the entries. It shows how the app handles a
  batch, not that a browser delivers one. The load runs show the real
  batches.
- Only the `[1, 0]` order occurred under load. The `[0, 1]` direction is
  covered by the deterministic regression only.

## Frame-relative cue timing (issue #156)

Status: **merged in PR #158 (`2d3f4bb`).** (This line read "awaiting review"
until M2.17 updated it.) This is the AF1–AF3 and AF5–AF8 part of
[issue #156](https://github.com/OceanOSdev/gregorian-chant-editor/issues/156).
It changes tests, test helpers and this record only; no production
behaviour changed.

### Cause

M2.15B timed each cue change by its absolute lag behind the audio clock
(no lead beyond 10 ms, median at most 25 ms). Under CPU load, frames arrive
late or are skipped, so a correct app's lag grows with the frame interval,
and the medians failed intermittently. Follow geometry was sampled one frame
after each cue change, so under load the sample could already include the
next cue's reveal (AF5–AF8: "the next system's notes start below the
window").

### Instrumentation

The M2.15A probe in [`helpers/audio.ts`](../../../tests/e2e/helpers/audio.ts)
now also records, during a cue recording:

- every animation frame (its number, wall time and the clock as the frame
  began), from a `requestAnimationFrame` loop requested before the app's;
- every page read of `currentTime` (the follow loop's samples), with its
  frame;
- every GainNode event the app schedules (`setValueAtTime`,
  `linearRampToValueAtTime`, `cancelScheduledValues`);
- every oscillator's `ended` event, with its oscillator, frame, clock, stop
  time and sample rate. The probe's listener is added when the oscillator is
  created, before the app sets `onended`, so it runs first.

Ended events and cue observations share one sequence number, so their order
is known even where timestamps are equal. Each cue change records its frame,
its sequence number and the app's latest sample.

### Rules

For each scheduled state with boundary s, and f\*, the first frame in which
the probe's or the app's clock reading reached s:

- **Boundary:** no change is observed before s (clock ≥ s − 1 µs).
- **Lateness:** each change is committed by frame f\* + 1. A commit at
  f\* − 1 is acceptable only if the boundary rule holds.
- **Systematic lateness:** with n timed changes and L of them at f\* + 1 or
  later, the run fails if 2L ≥ n. Early changes do not compensate. It is
  evaluated from n = 4; with n = 0 the run fails (it verified nothing); with
  1–3 changes it is reported as too few, and the other rules still apply.
- **Missing and persistent:** a state the app sampled the clock in must be
  shown. A skipped note is missing; a skipped clearing is a persistent cue.
- **Excusal:** a state may be excused only if the app sampled the clock in
  consecutive frames and neither sample fell inside it. At most one state
  per execution may be excused. Essential states (AF1's start note and both
  ends of the finalis silence) are never excused.
- **Interruption:** Stop or an edit ends the session. Its clearing, the clock
  read it makes and anything later are excluded.

Every execution also checks that its own log is consistent, and the
ordering the rules assume (the app's sample is in the commit's frame, the
probe's frame callback ran before it, the observation read the clock after
it). In calibration the probe always ran first and every observation read
the clock after its sample; up to 8 of about 550 commits per run fell in
the frame after their sample (see [calibration](#calibration)).

### Natural end

At a natural end the app clears the cue from the session oscillator's
`ended` event, not from a clock sample. When that event is dispatched, the
page's `currentTime` can still trail the oscillator's stop by up to one
render quantum (128 frames). A standalone page, with no app code, read
`currentTime` inside `onended` 60 times per browser:

| Browser  | Load       | Below the stop time | Lowest   |
| -------- | ---------- | ------------------- | -------- |
| Chromium | none       | 0/60                | —        |
| Chromium | 16 threads | 21/60               | −2.64 ms |
| Firefox  | none       | 1/60                | −0.00 ms |
| Firefox  | 16 threads | 0/60                | —        |

The first calibration under load found the same in AF1: the final clearing
observed 2.0 ms before its boundary. So, for the final clearing of a session
that ends naturally (AF1 only), and nothing else:

- it may be observed up to `128 / sampleRate` s (2.667 ms at 48 kHz) plus the
  1 µs rounding allowance before its boundary, **only if** it was observed
  after the `ended` event of the session's own oscillator (by sequence
  number), recorded after the cue recording began;
- if observed after that event, it must be committed no later than the
  frame after the first frame that began after it (at most 2 frames);
- it must be observed, and the session's `ended` event must be recorded.

The lateness rule still applies to it. Stop, edits and other sessions never
qualify: an interrupted session cannot also be a natural end, and only the
session oscillator's own event counts.

### Negative controls

Every AF1–AF3 execution builds these from its own log and checks that each
is rejected for its intended reason (and that each fabricated log is
consistent). A change delayed to or past an interruption is never shown, so
the fabricated log ends with the interruption there.

| Control                                                                 | Must be                                                   |
| ----------------------------------------------------------------------- | --------------------------------------------------------- |
| Premature: committed in the frame before f\*, on the app's sample there | rejected: premature                                       |
| Late: committed at f\* + 2                                              | rejected: late                                            |
| Systematic: every change one frame later                                | rejected: systematic                                      |
| Missing: a non-essential note dropped                                   | rejected: missing                                         |
| Persistent: a non-essential clearing dropped                            | rejected: persistent                                      |
| Shifted −50 ms (each change on the sample that would have produced it)  | rejected: premature                                       |
| Shifted +50 ms                                                          | rejected, or non-discriminating when no sample follows it |

AF1 adds natural-end controls, built around the run's real `ended` event:

| Control                                      | Must be                              |
| -------------------------------------------- | ------------------------------------ |
| Within one quantum, after `ended`            | **accepted**, using the exception    |
| Within one quantum, before `ended`           | rejected: premature                  |
| More than one quantum early, after `ended`   | rejected: premature                  |
| Final cue never cleared                      | rejected: persistent                 |
| Only an unrelated oscillator's `ended` event | rejected: premature (and completion) |
| Only an earlier session's `ended` event      | rejected: premature (and completion) |
| Committed two frames too late after `ended`  | rejected: completion (and late)      |

Production negative controls (temporary edits to `src/`, AF1–AF3 in both
browsers, then restored) are listed under [calibration](#calibration).

### Coverage

Each execution attaches a `cue-coverage` annotation: its session, the
transitions it requires (all of them after a natural end; for an
interrupted session, those through the state it waits for before Stop),
what it observed and what was excused. Identities are spec, test, browser,
session and state key (a repeated note is `#n`), so they never collide.

The repeat matrix's execution configuration is unchanged: both audio specs,
Chromium and Firefox, `--repeat-each=10`, `--workers=16`, zero retries (the
Playwright configuration's `retries: 0`). JSON reporting and the coverage
check are additional evidence and an **additional acceptance check**; they
change nothing about how the tests run:

```sh
PLAYWRIGHT_JSON_OUTPUT_FILE=report.json npx playwright test \
  audio-playback audio-follow-along --project=chromium --project=firefox \
  --workers=16 --repeat-each=10 --reporter=line,json
node docs/verification/audio-playback/cue-coverage.mjs report.json \
  --expected-executions 10
```

[`cue-coverage.mjs`](cue-coverage.mjs) reads the report only: it launches no
browser, runs no test and has no dependencies. It holds a small explicit
contract: the six expected pairs (AF1–AF3 in Chromium and Firefox), each
pair's playback session and its required transitions, in order. AF1 ends
naturally and requires all seven. AF2 and AF3 are stopped once `enter m-n`
and `enter b-n` are observed and require the transitions through them; the
stop can land just after the next note begins, so a transition observed
after that point is ignored rather than required (the only intended
variability).

| Exit | Meaning                                                                                                         |
| ---- | --------------------------------------------------------------------------------------------------------------- |
| 0    | Accepted: every required transition observed (never excused) in at least 9 of the 10 executions of its pair     |
| 1    | Coverage failure: the input is complete and valid, and some transition was observed in fewer than 9             |
| 2    | Usage error                                                                                                     |
| 3    | Incomplete or invalid input; coverage is not evaluated (the per-transition lines it prints are diagnostic only) |

Input is incomplete or invalid (3) if an expected pair is missing, another
test carries a record, a pair does not have exactly the expected number of
executions, an execution is a retry, an execution carries more than one
record, a record's session or required transitions differ from the
contract, a key repeats in any list, a transition is both observed and
excused, or an execution passed without a record. An execution that failed
before its timing check has no record; it counts as observing nothing (1 if
that leaves a transition short). Each transition counts at most once per
execution. Excused transitions are listed.

Demonstrations, derived from a real ×10 report (Firefox AF2 edited unless
stated), with expected and actual exit codes all equal:

| Input                                                          | Exit |
| -------------------------------------------------------------- | ---- |
| The real report                                                | 0    |
| One execution missing `enter p0` (9/10)                        | 0    |
| Two missing `enter p0` (8/10)                                  | 1    |
| Two excused instead of observed (8/10)                         | 1    |
| Two failed without a record (8/10)                             | 1    |
| 8/10 plus duplicated records in two other executions           | 3    |
| 8/10 plus a repeated required key, or a repeated observed key  | 3    |
| Two executions removed, every remaining one complete (8 of 10) | 3    |
| The pair relabelled to another browser (still six pairs)       | 3    |
| One execution's required list omits `enter p0`                 | 3    |
| Every execution omits `enter p0` from required and observed    | 3    |
| One execution with another session                             | 3    |
| A transition both observed and excused                         | 3    |
| A passed execution without a record                            | 3    |
| A retry                                                        | 3    |
| The real report with `--expected-executions 11`                | 3    |
| No `--expected-executions`, a non-number, or an extra argument | 2    |

On the duplicated-records input, the earlier version of the utility counted
`enter p0` as 10/10 and accepted it; this version rejects it.

### AF1: the finalis pause

From the gain events the app actually scheduled:

- musically, c starts 1.2 s (three base notes) after b's end;
- b's envelope reaches 0 the articulation gap (40 ms, by design) before b's
  musical end, and nothing is scheduled on either gain until c's onset:
  1.24 s of **scheduled envelope silence**. This is the schedule, not a
  measurement of audio output;
- the cue follows the musical timeline: it clears at b's musical end, not at
  the envelope release, and returns at c's onset, both under the strict
  rules. The observed cue silence must lie within bounds derived from the
  frames.

`performance-navigation.test.ts` checks the pause edges of `activeNoteAt`:
b at 7 (its existing 1 ns seam tolerance still holds b at its exact end),
silence at 7.001 and 8.999, and c at 9. The 7.001 sample is simply inside
the pause, not a new tolerance.

### Follow sampling

`recordFollow` (AF5–AF11) now samples geometry synchronously in the
MutationObserver callback that sees the cue change. The follow reveal runs
synchronously when the store changes, before React commits the cue, so the
sample includes that cue's reveal and nothing later. AF5–AF8 also check,
before Play, that the next system starts below the window. The first sample
of the start note or the next system must be the start note, at the
pre-Play scroll position; otherwise the test fails with "insufficient
verification", because following from the start note was not exercised.
AF9–AF11 use the same samples unchanged.

### Calibration

Linux x64, AF1–AF3, Chromium and Firefox, `--repeat-each=15`; "load" is 16
busy threads. Reports and summaries are kept outside the repository with
the issue #156 evidence.

| Run                                | Load | Result | Transitions | Offsets (frames) | Commit in the sample's next frame | Natural ends                                     |
| ---------------------------------- | ---- | ------ | ----------- | ---------------- | --------------------------------- | ------------------------------------------------ |
| Before Plan B (old median rules)   | yes  | 90/90  | —           | —                | —                                 | —                                                |
| First calibration                  | no   | 89/90  | 543         | 0 or −1          | 1                                 | — (failed: Stop's own clock read counted)        |
| Stop read excluded                 | no   | 90/90  | 544         | 0 or −1          | 0                                 | —                                                |
| Stop read excluded                 | yes  | 90/90  | 550         | 0 or −1          | 5                                 | —                                                |
| +50 ms fallback                    | no   | 85/90  | 547         | 0 or −1          | 3                                 | — (failed: systematic control after Stop)        |
| +50 ms fallback                    | yes  | 89/90  | 552         | 0 or −1          | 4                                 | — (failed: natural end 2.0 ms early)             |
| Systematic control corrected       | no   | 90/90  | 541         | 0 or −1          | 2                                 | —                                                |
| Natural-end rule                   | no   | 90/90  | 546         | 0 or −1          | 2                                 | 30/30 after `ended`; exception not used          |
| Natural-end rule                   | yes  | 90/90  | 548         | 0 or −1          | 8                                 | 30/30 after `ended`; exception not used          |
| Natural-end rule, AF1 Chromium ×60 | yes  | 60/60  | 420         | 0 or −1          | 3                                 | 59 after, 1 before (clock ≥ s); exception used 1 |

In every run no transition was a frame late, systematic lateness was
evaluated in every execution (late fraction 0), nothing was excused, and
apart from AF1's final clearing every change was at least 3.3 ms after its
boundary. The exception was used naturally once: a final clearing 2.0 ms
before its boundary, after the session's `ended` event, in its frame. The
failed runs show what the rules above correct: Stop's own clock read
counted as a follow sample, a systematic control placing a change after
Stop (both checker defects), and the natural-end finding. All are kept with
the evidence.

Production negative controls, on the final rules: each is one temporary edit
to `src/`, run on AF1–AF3 in both browsers (6 executions), then restored
with `git checkout -- src`. All 48 executions failed. The ±50 ms controls
also failed under load.

| Control (edit)                           | Failed with                                               | Frame offsets         |
| ---------------------------------------- | --------------------------------------------------------- | --------------------- |
| 50 ms late: `elapsedSeconds()` − 0.05    | late, systematic                                          | +3 (natural end −1/0) |
| 50 ms early: `elapsedSeconds()` + 0.05   | premature                                                 | −2 to −7              |
| Store ignores `set(null)`                | the cue still shown after the end or Stop (before timing) | —                     |
| Store ignores a change between two notes | missing (AF1, AF2); AF3 never reached b                   | 0                     |
| Follow loop publishes one frame late     | systematic                                                | +1                    |
| Follow loop publishes two frames late    | late, systematic                                          | +2                    |
| Follow loop predicts one frame ahead     | premature (Firefox AF3 also missing, unexpected)          | 0 to −2               |
| Pauses never cleared while playing       | persistent                                                | 0                     |

AF5–AF8, Firefox, `--repeat-each=40`, load (the AF6 reproduction):

| Run    | Result  | Failures                                                                              |
| ------ | ------- | ------------------------------------------------------------------------------------- |
| Before | 156/160 | 2 "the next system's notes start below the window"; 2 start note never cued (timeout) |
| After  | 159/160 | 1 "insufficient verification": the start note was never cued                          |

### Limitations

- As before, nothing shows what is heard or that the cue looks in sync: the
  recorder measures DOM changes against the audio clock.
- Under heavy load the app can skip the start note's cue entirely. AF5–AF8
  then fail with "insufficient verification"; that is not excused.
- The natural-end exception rests on the browsers' `ended` dispatch and
  render quantum; only 48 kHz contexts were observed.
- The +50 ms copy can be non-discriminating where no sample follows it; it
  was rejected in every calibration execution.

## Manual scroll precedence (issue #156, AF6)

Status: **merged in PR #159 (`3aee339`).** (This line read "awaiting review"
until M2.17 updated it.) This is the AF6 part of
[issue #156](https://github.com/OceanOSdev/gregorian-chant-editor/issues/156).
The contract is in [playback](../../playback.md#follow-scrolling).

### Cause

Follow scrolling paused only when the previous sounding note was off screen,
which it read from geometry. Firefox applies a wheel scroll asynchronously:
the app revealed the next system's note 3–10 ms (M2.17 diagnostic D5) and
14–32 ms (the before run below) after the test's wheel, while
`scrollY` still showed the pre-wheel 543.17 px. Wheel and reveal then
coalesced into one scroll that ended 14.3 px below the top, and AF6
("a manual scroll away is respected": `scrollY` 0) failed.

### Change

The follow hook also listens for input that announces a manual scroll
(`manual-scroll-input.ts`; classification in
[playback](../../playback.md#follow-scrolling)). The next reveal decision
within 250 ms of such an input is skipped and keeps the previous note as
the visibility reference. The interval is a heuristic with margin over the
observed 3–32 ms, not a proven bound. In headless Chromium, a Playwright
wheel's `timeStamp` preceded its dispatch by up to ~115 ms; that delay is
counted against the interval, and both clocks share the document's time
origin.

### Regression

`tests/e2e/follow-manual-scroll.spec.ts` (Dies Irae, 320×900, 1.5×, from
the last note of the third system 40 px above the window's bottom). A
test-only hold on the page's audio clock keeps the cue on that note; the
input's own capture-phase listener releases it, and the page's clock then
resumes 10 ms after the next system's first note. Reveals are observed as
the app's `scrollBy` calls.

- Without input the note is revealed (control).
- A trusted vertical wheel over a fixture scroller (it scrolls itself,
  never the page) suppresses the reveal while `scrollY` and every note are
  unchanged at the decision; following resumes at the next note. This
  stands in for stale geometry; it is not a page scroll.
- A real 40 px page wheel: no reveal at the decision. Firefox still showed
  the pre-wheel `scrollY` at the decision in 10 of 10 repeats; Chromium had
  applied the scroll in 10 of 10.
- An input older than 250 ms, a script `scrollBy` plus a script-dispatched
  `WheelEvent`, Shift+ArrowLeft and Space consumed by a note, and Space on
  the Playback options button do not suppress. PageUp on the page does, and so does Space on a focused
  link (a test-only `<a href>`): Space scrolls from a link in both browsers
  rather than activating it.
- Stop and Play within 250 ms of a pending wheel: the new playback's first
  note is revealed; if the restart took longer, the test fails as
  "insufficient verification".
- Chromium only: a native one-finger touch drag (DevTools protocol
  `Input.dispatchTouchEvent`) suppresses; a tap does not. Playwright cannot
  send native touch in Firefox; `synthesizeScrollGesture` delivered no
  `touchmove` to the page headless. Touch, Ctrl-wheel (zoom, pinch),
  composition, horizontal-only wheels and key targets are also unit-tested.

`--repeat-each=10`, both browsers: 220/220 (20 skipped: touch in Firefox).

Negative controls, each a single temporary source mutation, restored and
checksum-verified:

| Mutation                               | Unit tests | Spec (failing tests)                                    |
| -------------------------------------- | ---------- | ------------------------------------------------------- |
| Hook ignores the pending input         | pass       | fixture wheel, real wheel, PageUp; and touch (Chromium) |
| No expiry                              | 2 fail     | input older than 250 ms                                 |
| Untrusted wheels count                 | 1 fails    | script scroll and wheel                                 |
| Space on an activatable control counts | 1 fails    | Space on Playback options                               |
| Skip advances the reference            | 1 fails    | fixture wheel ("following resumed")                     |
| Input survives Stop and Play           | 1 fails    | Stop and Play                                           |

### Load verification

AF6 only (`at 1.5× Dies Irae 320×900`), Firefox 159.0, Playwright 1.65.1,
`--repeat-each=200 --workers=8`, 16-thread CPU load, from an instrumented
copy of the tracked spec outside the repository (wheel, scroll calls and
per-frame `scrollY`):

| Run                | Result  | 14.3 px residual | App scroll after the wheel | Insufficient verification (start note never cued) |
| ------------------ | ------- | ---------------- | -------------------------- | ------------------------------------------------- |
| Before (`2d3f4bb`) | 193/200 | 4                | 4 (14–32 ms after)         | 3                                                 |
| After (`6ef8eac`)  | 196/200 | 0                | 0                          | 4                                                 |

In both runs, a cue change followed the wheel within 250 ms in 162
executions; in 11 (before) and 12 (after) the frame before it still showed
the pre-wheel `scrollY`, the condition that produced the residual.

### Limitations

- 250 ms is a heuristic. A browser that applies a scroll later still
  falls back to the geometry rule; a deliberate reveal within 250 ms of an
  unrelated qualifying input (for example PageDown just before a system
  change) is skipped once.
- Scrollbar dragging, find in page and other scrolls with no classifiable
  input keep the geometry rule only.
- Native touch is verified in Chromium only.

## M2.17 runner retirement

Status: **retired** (2026-12-09,
[M2.17 plan](../../plans/playwright-m2-17-runner-retirement.md)). M2.17
deleted `browser-check.mjs` and `follow-along-check.mjs`, their runner
manifest entries and the legacy `audio-playback` smoke preset, together with
the custom runner, on the crosswalks accepted in
[M2.15A](#playwright-migration-m215a) and
[M2.15B](#playwright-migration-m215b). The hosted `@smoke` selection is
unchanged and still does not exercise audio; that disposition is intentional.
The last revision with the drivers is `3aee339`:
[`browser-check.mjs`](https://github.com/OceanOSdev/gregorian-chant-editor/blob/3aee339695d8737768ca825d8a28f979929f3b66/docs/verification/audio-playback/browser-check.mjs)
and
[`follow-along-check.mjs`](https://github.com/OceanOSdev/gregorian-chant-editor/blob/3aee339695d8737768ca825d8a28f979929f3b66/docs/verification/audio-playback/follow-along-check.mjs);
`git show 3aee339:docs/verification/audio-playback/<file>` recovers them.
Everything else in this folder stays, including
[`cue-coverage.mjs`](cue-coverage.mjs), the report checker for repeat runs
([coverage](#coverage)).

The base moved from `987de64` (the plan's merge) to `3aee339` by owner decision,
after the issue #156 work merged: PR #157 (AF9, `7b8a2dc`), PR #158
(frame-relative cue timing, `2d3f4bb`) and PR #159 (manual scroll precedence,
`3aee339`). Those PRs added `tests/e2e/playback-pinning.spec.ts` and
`tests/e2e/follow-manual-scroll.spec.ts`; they run in the full suite, not in
the audio repeat matrix. The baseline audio matrix is the owner-accepted
combined-stabilization run at `3aee339` (480/480, with a passing coverage
audit), reused rather than repeated. Issue #156 was closed after that
acceptance. The final matrix and its coverage audit on the M2.17 revision are
recorded in the [M2 plan](../../plans/playwright-m2-migration.md) and the
pull request.

### M2.17 verification (2026-12-09)

Revisions: B = `3aee339` (implementation base), relocation `3ab6263`, trim
`a172f5a`, retirement `f06a2bc`, T = `3a5b50f` (docs; the tested revision).
This section is a documentation-only commit after T; no behavioural result
here is attributed to it. Playwright 1.65.1 (Chromium 159.0.8154.6, Firefox
159.0), Node v24.12.0, Vite 8.1.5; the legacy drivers ran against system
Chromium 157.0.8103.38 and Firefox 146.0.

**V1 on B.** `npm run verify:browser -- --preset full --browser both`: 4/4
(54 s); the `smoke` preset in both browsers: 2/2 (11 s);
`npm run test:verify-runner`: 28/28 (17 s); both audio specs once: 48/48
(29 s). The baseline repeat matrix is the accepted combined-stabilization run
at B, reused by owner decision.

**Repeat matrix.** `npx playwright test audio-playback audio-follow-along
--project=chromium --project=firefox --workers=16 --repeat-each=10`
(retries 0):

| Run               | Revision | Executions | Failed | Retries | Wall  |
| ----------------- | -------- | ---------- | ------ | ------- | ----- |
| Baseline (reused) | B        | 480/480    | 0      | 0       | 240 s |
| Final             | T        | 480/480    | 0      | 0       | 246 s |

Per spec and browser both runs have 80 `audio-playback` and 160
`audio-follow-along` executions. `node
docs/verification/audio-playback/cue-coverage.mjs <report>
--expected-executions 10` exited 0 on both reports: every required
transition of every session was observed in all ten executions. AP1's
clock-read skew was 0–4 render quanta in Chromium and 0 in Firefox in both
runs. Cue lag (`cue-timing` `lagMs`) ranged 3.3–62 ms (Play from beginning),
3.3–35.3 ms (mid-Podatus) and 3.3–163.3 ms in Chromium and 3.3–35.3 ms in
Firefox at 0.5× (baseline 3.3–72.7, 3.3–35.3, 3.3–67.3 and 3.3–14 ms). The
0.5× Chromium maximum is higher than the baseline's; the frame-relative rules
([Rules](#rules)) and the coverage audit passed for every execution, so it
is recorded, not excused.

**Full suite.** `npm run test:e2e` (both browsers, 8 workers): 1218 tests,
1212 passed, 6 skipped, after relocation (`3ab6263`, 385 s), after trimming
(`a172f5a`, 386 s) and on T (385 s). The six skips are Firefox-only by
design: two Chromium IME tests, two Chromium pinch-zoom tests, and the two
touch tests in
`follow-manual-scroll.spec.ts` (PR #159; Playwright sends no native touch
scroll in Firefox). `npm run test:e2e:smoke` on T: 20/20 (10 per browser,
15 s). No orphan launcher, Vite or browser process remained after any run.

**Launcher lifecycle (V3).** Ports 5291 (dev) and 4291 (preview); the check
script is kept outside the repository. Exit status on SIGTERM, from Node's
child-process `exit` event:

| Launcher             | Revision  | Dev exit         | Preview exit     | Port released | Occupied port rejected, sentinel kept | Orphans |
| -------------------- | --------- | ---------------- | ---------------- | ------------- | ------------------------------------- | ------- |
| Original             | B         | 143, signal null | 143, signal null | yes           | yes                                   | none    |
| Relocated, untrimmed | `3ab6263` | 143, signal null | 143, signal null | yes           | yes                                   | none    |
| Trimmed              | `a172f5a` | 143, signal null | 143, signal null | yes           | yes                                   | none    |

The run on B failed the original criterion ("exits 0"); see the
[V3 shutdown amendment](../../plans/playwright-m2-17-runner-retirement.md#v3-shutdown-amendment-owner-decision-2026-12-09)
for the finding, its cause in Vite 8.1.5's own SIGTERM handler and the
owner's decision. The relocated and trimmed launchers exit exactly as the
original. The trimmed launcher exits 1 with `--port is required` when dev or
preview mode has no `--port`. With a sentinel on 5180, Playwright refused to
start (its `reuseExistingServer: false` check) and the sentinel was
undisturbed.

**Reference audit and gate on T.** No live executable dependency on retired
infrastructure and no obsolete operational instruction remain; the other
matches are the relocated launcher and fixture, links to the archival runner
README, spec header comments naming retired drivers and dated records. No
relative Markdown link points to a missing file; four fragment links that
were already broken at B are unchanged. `format:check`, `lint`, `npm test`
(2768 tests), `build`, `tsc -p tsconfig.e2e.json` and `git diff --check`
passed; nothing under `src/`, `.github/` or `package-lock.json` changed, and
`package.json` lost only the two runner scripts.
