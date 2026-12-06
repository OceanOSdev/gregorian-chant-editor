# Stage 11B — dynamic vertical system layout: implementation record

Branch `feat/dynamic-vertical-layout`, target `master`, base `3d5a93f`
(PRs #91 and #92 merged). Implements the
[Stage 11B plan](../../plans/stage-11b-dynamic-vertical-layout.md) under
[ADR 0028](../../adrs/0028-compose-before-vertical-lyric-clearance.md). The
contract is owned by
[layout and rendering](../../layout-and-rendering.md#dynamic-vertical-system-layout-stage-11b)
and [engraving metrics](../../engraving-metrics.md#vertical-system-metrics-stage-11b).

## Acceptance fixture

The bundled
[Dominican Salve Regina](../../../src/editor/examples/Salve-Regina-Dominican.chant.json)
(unchanged bytes). Its only off-staff note is the punctum at -3 on _Je_ of
_Et Jesum_ (ledger at -2). Before (Stage 11A, historical):
[`../neume-ledger-lines/et-jesum-1440.png`](../neume-ledger-lines/et-jesum-1440.png),
where the low A overlaps its lyric. After (this stage, Firefox 1440 px):

![Et Jesum at 1440px: the low A and its ledger clear the lowered shared lyric row; neighbouring systems keep ordinary spacing](et-jesum-1440.png)

Je's system grows by 9 units to height 229 (local ink bottom 166 → local
lyric baseline 189 = 166 + 3 + 20); its staff does not move; every later
system moves down 9 units; every other system keeps height 220 and baseline 180. Kyrie XI and all other ordinary layout snapshots are unchanged. (An
earlier revision of this record and the PR said 10/167/190, taken from a
synthetic unit case; the layout itself was always 9/166/189, and unit and
driver tests now assert these exact values.)

## Implementation summary

- `src/editor/layout/system-vertical-layout.ts` (new, pure): vertical
  constants, `measureSystemVertical` (clamped musical extent, top expansion,
  shared baseline, bottom) and `stackSystems` (score-absolute frames).
- `layout-chant.ts`: the walker composes every system in the canonical
  frame; `layoutChant` measures each system's complete musical ink
  (`positionedMusicInk`), stacks, then translates each composed system with
  `positionComposedSystem` (see [geometry rebuilding](#final-position-geometry-rebuilding)).
  Systems expose
  `bottomStaffY`, `lyricBaselineY` and the resolved `musicBand` (see
  [containment](#exceptional-geometry-and-system-containment)); lyrics and
  hyphens use the system baseline; the vertical canvas is the stacked
  systems.
- Removed lyric-dependent accidental exclusions: `AccidentalLyricBox` and its
  parameter (`neume-geometry.ts`, `accidental-geometry.ts`), the
  preceding-lyric accidental shift, `lyricBandAccidentals` reservations and
  `continuationHyphenLeft` obstacles (hyphens are now centred in the text
  gap). Musical clearance, ledger-stroke clearance, default prefixes,
  explicit placement and anchors are unchanged. No callers remained.
- `ScoreSvg.tsx`: per-system render band (`renderBandFor(system.musicBand)`)
  for ledger runs and outlines, a per-system `clipPath` on a new
  `.score__system-music` group (staff, clefs, custodes, neumes, signs,
  divisions, their pointer regions and in-system overlays; lyrics and
  hyphens stay outside), the range rectangle clamped to the band, lyric-move
  captions kept inside it (`moveCaptionBaseline`), the lyric keyboard-focus
  cue below the lyric (`lyric-focus-cue.ts`), the remote-placement caption 12
  units above the system bottom, and `data-system-top`,
  `data-system-height`, `data-bottom-staff`, `data-lyric-baseline`,
  `data-music-top`, `data-music-bottom` for drivers.
- `SyllableControls.tsx`: the floating lyric entry sits 24 units above the
  system's `lyricBaselineY` (formerly `system.y + 156`).

## Final-position geometry rebuilding

An earlier working revision re-ran the whole horizontal walker at the
resolved origins and threw if system membership differed. That check covered
membership only (system count, `startNeumeIndex`, group count), and it could
plausibly be triggered by a valid document: builders make y-overlap decisions
(sign versus ink, ledger strokes level with a sign) that can round
differently after translation at safe-integer coordinates, which could change
a width and then a wrap. It was replaced before commit:

- The walker runs **once**, in the canonical frame. Each composed system is
  then translated **independently** (`positionComposedSystem`): every neume
  group (with its signs, ledgers and modifiers) is rebuilt through
  `buildNeumeGeometry` at its composed `bounds.x`; custodes, clef changes and
  divisions through their builders at their composed x. A system already at
  the canonical origin is reused unchanged.
- `positionComposedSystem` lists every `PositionedSystem` field explicitly
  (no object spread), so a future geometric field fails to compile until it
  is translated or declared vertical-free; it receives the system's slice of
  geometry inputs.
- Membership, order and every horizontal decision are fixed by construction;
  there is no production invariant exception. Slots, hyphens and hit clips
  are derived once, afterwards, from the translated geometry.
- Horizontal geometry, not just membership, is tested: for every bundled
  example (measured and provisional fonts), every group rebuilt at the
  canonical origin has identical left edge, width, advance, lyric anchor,
  note anchors and sign ink x, and is displaced vertically by exactly the
  system's origin offset. Other tests show x and slots unchanged when extreme
  notes move further from the staff.
- Limitation: at safe-integer coordinates, a translated y may round so that
  a sign's collision column differs, changing that group's internal x (not
  membership). This falls under the existing extreme-coordinate policy.
- The invariant is one-way: vertical measurement and positioning never feed
  back into horizontal composition. Font measurements **can** affect
  vertical positioning indirectly: measured lyric widths take part in
  horizontal composition, so they can change which neumes share a system,
  and therefore each system's musical extent, height and baseline. Given a
  fixed composition, a system's vertical frame depends on its musical ink
  and on whether it carries lyrics (anchor presence, not measurement).

Performance (Vitest, Node 24.12.0, median of 7 × 100 layouts after warm-up,
deterministic test metrics): bundled Salve Regina 3.33 ms on `3d5a93f` versus
3.98 ms here; Kyrie XI 0.84 ms versus 1.07 ms (about +20%, one extra builder
call per element of a translated system). Layout already runs only on
document or measurement changes.

## Consumer audit

| Consumer                                     | Assumption found                                    | Result                                                    |
| -------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------- |
| Walker / custodes / divisions / clefs        | `firstSystemBottomStaffY + i * 244`                 | Origin callback; canonical frame then resolved origin     |
| Lyric and hyphen placement                   | `180 + i * 244`                                     | System `lyricBaselineY`                                   |
| Canvas                                       | `220 + (n-1) * 244`, ink ±1,200                     | Stacked systems; horizontal 11A containment unchanged     |
| `resolveScoreSlot`                           | System `y`/`height`                                 | Already derived; tested on a later system after expansion |
| Graphical neume and clef placement           | Max of staff-line `y` as origin                     | `system.bottomStaffY` (review follow-up)                  |
| Tests and `inspect-corpus.ts` staff origins  | `124 + index * systemVerticalAdvance` / staff lines | `system.bottomStaffY` (review follow-up)                  |
| Range/neume selection outlines               | Bounds, staff lines, lyric `y`                      | Already derived; band-limited (range clamped to the band) |
| Render band (`render-band.ts`)               | Whole canvas                                        | Per-system resolved `musicBand`                           |
| Lyric-move captions                          | `bounds.y - 14`                                     | Lowered when needed to stay inside the band               |
| Lyric keyboard-focus cue                     | `lyric.y - 30` (above the baseline)                 | Below the lyric, in the bottom padding (review follow-up) |
| Floating lyric entry                         | `system.y + 156`                                    | `lyricBaselineY - 24`                                     |
| Remote placement caption                     | `system.y + 208`                                    | `system.y + system.height - 12`                           |
| Focus/reveal, scroll                         | DOM rects                                           | Unchanged; focus by ID verified through reflow and resize |
| Accessibility description                    | No geometry                                         | Unchanged                                                 |
| Print CSS                                    | No fixed heights                                    | Unchanged; PDF produced in both browsers                  |
| `canGraphicalNeumeFitNormalSystem`           | Canonical origin, width only                        | Unchanged (x is origin-independent)                       |
| Browser drivers (`mid-score-clefs`, 11A, 8D) | `244` advance, `-1200` canvas                       | Updated; see below                                        |

## Exceptional geometry and system containment

Measured extents are clamped to the canonical **maximum** band
(`canonicalMusicBand`, 1,200 units beyond the canonical 220-unit system,
the Stage 11A margin), so the tallest system is about 2,700 units; distant
pitches never allocate pitch-proportional height. Each system's resolved
`musicBand` is that band translated to the system's origin and intersected
with the system's own box `[y, y + height]` (review follow-up; it was
previously the whole translated canonical band, 2,620 units, whatever the
system's height). It equals the box for every ordinary or moderately
expanded system. The system's musical group (ink, ledgers, pointer regions,
outlines, placement-context and lyric-move rectangles and captions) is
clipped to it; the range rectangle, drawn outside that group, is clamped to
it; ledger runs/outlines are painted only within the band plus one ledger
space (compact runs, no per-level DOM). Adjacent bands are separated by at
least the 24-unit gap, so nothing painted or pointer-targetable in one
system, including a clipped distant target, reaches another. For unclipped
music the overlays fit inside the band without being cut (measured ink is
12 units inside the box; overlays reach at most 8.5 units beyond ink;
captions are lowered when needed), which unit tests and the driver assert
rather than rely on.

Before this follow-up the same separation held in practice (all measured
ink was inside the box, and the furthest overlay, a lyric-move caption,
reached about 11 units beyond it, inside the 24-unit gap), but only through
those padding relationships, untested; the
documentation claimed that the system reserved everything inside the
2,620-unit band, which was false.
Semantic pitches, history, clipboard and export are unchanged; distant notes
remain keyboard-editable; arbitrary safe-integer coordinates are not claimed
to engrave faithfully. Horizontal text-relative containment, uncapped text
and outgoing-hyphen containment (PR #91) are unchanged.

## Intentional changes to existing expectations

All in `accidental-geometry.test.ts` unless noted; each changed assertion is
commented in place. Unrelated coverage was retained.

- A low natural beside its own lyric keeps its music-only position (equal to
  the syllable-free layout); the baseline moves to `ink bottom + 3 + 20`.
- A later low sign after a preceding Sanctus/Benedictus/Sanctissimus lyric
  sits at the compact melisma minimum instead of shifting past (or wrapping
  after) the lyric.
- High flat/natural: room is added above the staff in the system (staff
  moves down) instead of a negative canvas origin; also `custos-geometry`
  position 14 and the `b-accidentals` browser driver.
- A later centred lyric passes beneath earlier low accidental ink instead of
  being pushed right.
- An intervening low natural no longer forces a hyphenated continuation:
  text edges equal the unsigned layout.
- Current-group hyphen: earlier-anchor case keeps the compact A-men join
  (formerly hyphen at [162, 182], men at [196, 256]); default-prefix case
  centres the hyphen at [173, 193] with men at [206, 266] (formerly
  [173.5, 193.5] and [219, 279]). Same change in the `b-accidentals` driver.
- Hyphens below both preceding and current low signs: the split
  continuation now first occurs with 9 fillers (formerly 8); 8 fillers stay
  on one system.
- `ledger-lines.test.ts` Et Jesum: the system now grows (was fixed 220).

## Automated verification

Run on Linux x64, Node 24.12.0, Chromium 157.0.8103.38 (snap), Firefox 146.0.
Final results are recorded below in [review follow-up results](#review-follow-up-results) and [initial results](#results-initial-submission).

- Unit: `system-vertical-layout.test.ts` (40 tests, including per-example x-invariance and containment) covers measurement
  formulas and exact clearance boundaries (157 → 180, 157.5 → 180.5),
  top-padding boundary, lyricless/empty systems, band clamping, stacking,
  ordinary multi-system and Kyrie XI geometry, a single expanded system and
  its successors, high ink, x/slot/membership invariance when extreme notes
  move further away, custodes/clefs/divisions in their frames, provisional
  lyrics, later-system hit mapping, slot ownership of the gap, graphical
  placement and reflow after transposition, opposing extreme systems, and the
  bundled Salve Regina (measured and provisional, exact 166/189/229).
  Review follow-up additions: resolved bands equal the box for ordinary and
  moderately expanded systems and the translated canonical band inside the
  box for extreme ones, adjacent bands at least 24 apart; for every bundled
  example and an opposing-extremes fixture, each neume's body ink, complete
  ink, accidental ink and ledger runs (with stroke) lie inside its
  authoritative `bounds`, and the note, modifier, accidental, clef and
  division pointer regions, whole-neume outline, placement-context/lyric-move
  rectangle, lyric-move caption and range rectangle of unclipped music lie
  inside the resolved band; a pure model of clipped note targeting (hit
  bounds, ownership clip, band clip) shows every visible note's centre
  reaches exactly that note, beside opposing safe-integer systems. The
  x-invariance test is named for what it compares (already-expanded systems
  expanding further; an unexpanded reference would differ through ledger
  overhangs). `lyric-focus-cue.test.ts` reproduces the former triangle
  overlapping Je's low A and asserts the cue now lies below the lyric
  descent and inside the system for every lyric of every bundled example;
  `render-band.test.ts` covers caption lowering.
  `vertical-clearance.test-cases.ts` (renamed from `.testing.ts` to the
  existing `*.test-cases.ts` convention) holds the shared invariants.
- Browser driver `dynamic-vertical-layout` (Chromium and Firefox, 1440 and
  320 px), against the real bundled Salve Regina: actual lyric font metrics
  within the 20/5 band (accented capitals ascent 19, descenders 5); stacked
  measured systems and clipped music groups; every lyric/hyphen on its
  system baseline and below all painted ink (real text boxes); Je's ledger
  and clearance; only Je's system expanded; every neume and syllable,
  three _O_ syllables, final _ia._, the anchored _Nobis_ flat above the row;
  pointer selection and nine-step keyboard transposition on the following
  system (expands it, moves later systems, earlier systems unchanged), focus
  retained by ID through reflow and viewport resize, Undo restores bytes and
  frames; real-pointer graphical placement on that system at pitch 4 with
  ghost on its resolved staff and Undo; export equals the bundled document
  and re-import restores identical frames; print-media emulation (Chromium)
  leaves frames unchanged and a PDF is produced in both browsers. Section 7
  covers 150% CSS zoom with a clef on an expanded later system (see below).
  Review follow-up additions: Je's exact local 166/189/229; the Je keyboard
  focus cue (real `focus()` on the lyric; triangle and caption boxes below the
  Je text box and below every painted ink box of the system, inside the
  system; `:focus-within` visibility asserted where the document has focus);
  the resolved lyric face ([below](#lyric-font-evidence)); and section 8,
  two adjacent extreme systems (a safe-integer low note on the first system, a safe-integer high note on
  the second) at 1440 and 320 px: each clip rect
  equals the resolved band inside its box; real `elementFromPoint` hit
  testing at 6-unit steps over the first three systems along the extreme and
  neighbouring columns (2,124 samples each in ordinary mode and with lyric-move
  targets on every neume) never returns an element of a system other than
  the one whose box holds the point; real pointer presses select notes beside
  both extremes; and the whole-neume outline, range rectangle, placement
  context, lyric-move targets and pointer rectangles and captions are inside
  their system's band (captions by their full, unclipped text box).

### Updated existing drivers

- `neume-ledger-lines`: section 9 asserts the Stage 11B containment
  contract instead of the 11A canvas origin (review follow-up: each resolved
  band lies inside its system box and is no larger than the canonical
  maximum band); other sections unchanged.
- `b-accidentals`: high-sign, current-group hyphen and narrow-join
  expectations as listed above; all non-overlap checks retained.
- `mid-score-clefs`: note y relative to each system's `data-bottom-staff` (was
  `systemIndex * 244`); `click()` adds a page-scroll fallback after
  `scrollIntoView`. Evidence: with a `MAX_SAFE_INTEGER` note in the system,
  Firefox 146 scrolled the clef-control `<g>` to 59 although its client rect
  required ~1,514 (its ink path and the staff line scrolled correctly; with
  the clip disabled the result was the same). Clean master passed 4/4 runs
  and the branch failed 2/2 before the fallback. The application's focus
  reveal uses client rects and `scrollBy`, not `scrollIntoView`.
- Runner: manifest entry and the pinned full-preset pair count (44 → 46).

### Firefox `mid-score-clefs`: driver scrolling versus production behaviour

The branch-only Firefox failure was in the driver's generic `click()`, which
relies on native `scrollIntoView`. A temporary probe (identical script, run
on this branch and a detached `3d5a93f` worktree, both browsers, 1440 and
320 px, 100% and 150% CSS zoom, ordinary/high/safe-integer fixtures with a
clef change on a later system) established:

- Firefox's native `scrollIntoView` on the clef-control `<g>` already fails at
  1440 px on `3d5a93f` for ordinary systems. On the branch's tall
  safe-integer system it also fails at 320 px. Its client rect is correct in
  every case (ink path and staff-line `scrollIntoView` scroll correctly).
- The application's reveal (`focusin` → next frame → `focusAndReveal`, client
  rects and `scrollBy`; it never calls `scrollIntoView`) reveals the clef in
  expanded, high and safe-integer systems at both zooms in Chromium, on both
  trees.
- Headless Firefox never has document focus (`document.hasFocus()` false):
  focus moves (`activeElement` is the clef) but **no `focusin` is
  dispatched** (Chromium: one), so the application's reveal cannot run there
  on either tree. Firefox results in that mode reflect native focus
  scrolling only. Foreground Firefox reveal remains an owner check.
- With the clef brought into view from its client rect, a real pointer
  press at its rendered location selects it, an Arrow draft keeps focus on
  it, a transposition on its expanded system restores focus to the note by
  ID, and Undo restores the stored bytes. All of these pass in Chromium and
  Firefox, at 1440 and 320 px, at 150% zoom, for all three fixtures (driver
  section 7).

The `mid-score-clefs` fallback (page scroll from the element's client rect
after `scrollIntoView`) therefore changes only how the driver reaches its
target; production pointer targeting and focus behaviour are covered above.
The temporary probe was removed and is not committed.

#### Why the probe fails on master while `mid-score-clefs` passes there

Three mechanisms are distinct: native `scrollIntoView` (browser), the
driver's `click()` scrolling (the native call plus, on this branch, a
page-scroll fallback) and production focus reveal (`focusin` → client rects
→ `scrollBy`; never `scrollIntoView`). To check whether the two scenarios
need different scrolling, `click()` was temporarily instrumented, identically
on this branch (with its fallback) and a clean `3d5a93f` worktree (without),
to record for every call whether the target was in view before scrolling,
after native `scrollIntoView`, and finally (Firefox 146, one run each; the
instrumentation was then removed):

| Tree      | Calls (1440 / 320 px) | Already in view | Needed scrolling (native succeeded) | Native moved a visible target out |
| --------- | --------------------- | --------------- | ----------------------------------- | --------------------------------- |
| `3d5a93f` | 113 / 102             | 210             | 5 (5), none a clef `<g>`            | 0                                 |
| branch    | 113 / 100             | 210             | 3 (3), none a clef `<g>`            | 1 (`unsafe-edit` clef, 1440 px)   |

The scenarios do differ. `mid-score-clefs` clicks targets that are almost
always already visible, and the few it must scroll to are toolbar, dialog
and radio controls, never a clef-control `<g>`, so on master it never meets
the case that fails. The probe deliberately starts at scroll 0 with a
clef-control `<g>` on a later system below the fold, at 150% CSS zoom:
exactly that case, which native Firefox `scrollIntoView` mishandles at
1440 px on both trees. The single branch failure is a different trigger of
the same native behaviour: the `unsafe-edit` clef `<g>` on the tall
safe-integer system was already in view at 1440 px (100% zoom), and native
`scrollIntoView({block:'center'})` moved it out of view (on master that
system is 220 units high and the call left it visible); the fallback
returned it from its correct client rect, and the click succeeded. The
instrumented branch run then stopped at the documented intermittent 150%
zoom pointer insertion (`browser-check.mjs:1047`, the manifest's known
issue), unrelated to `click()`; that is why it has fewer 320 px calls. The
uninstrumented driver then passed in both browsers, and again in the full
run below. No application behaviour depends on native `scrollIntoView`.

### Firefox stale scroll range under 150% CSS zoom (Audio 1 follow-up)

Found while verifying Audio 1 (PR #101), Firefox 146, headless, 320 px. In
section 7, Firefox reported the zoomed `scrollHeight` but clamped page
scrolling to a smaller, stale extent. The driver's `scrollBy` was then undone
by a native scroll event, with no script involved: an instrumented run logged
only the driver's call, then two scroll events, the second back to the start.
Measured by scrolling to the end and waiting:

- **`master` (`f033976`), ordinary case:** reachable maximum 1433 vs reported 2185.
- **Audio 1 branch, all three cases:** for example safe-integer, 1565 vs
  2751, which left the safe-integer clef below the reachable page.
- **Without zoom on both trees:** the ranges matched and the clef was
  reachable.
- **Toggling the zoom off and on** restored a correct range.

Focusing the clef changes the page height and can make the range stale again.
This is test-environment behaviour, not an application interaction
regression: it requires CSS `zoom` on `main` and does not occur at 100%.

The driver now applies the zoom through `applyZoom()`. It re-applies the zoom
until the reachable extent equals `scrollHeight − innerHeight` and fails
explicitly after three attempts. It checks again just before the
rendered-location scroll, and records `staleRangeAfterFocus` in the `zoom`
evidence. The hit-testing, pointer, keyboard and focus assertions are
unchanged.

With the patched driver, both trees pass in both browsers. Firefox reported
`staleRangeAfterFocus` for ordinary and high at 320 px on `master`, and for
all three cases on the branch. Chromium never reported it.

### Lyric font evidence

The lyric stack is `Georgia, 'Times New Roman', serif`. The driver now
identifies the face it resolves to (a candidate is installed when, with a
monospace fallback, it measures differently from monospace; it is the
resolved face when its advance equals the stack's), and Chromium also
reports the platform face that rendered a real lyric node
(`CSS.getPlatformFontsForNode`):

| Browser (Linux host)    | Georgia       | Resolved face                                                      | Accented capitals ascent | Descender descent |
| ----------------------- | ------------- | ------------------------------------------------------------------ | ------------------------ | ----------------- |
| Chromium 157 (headless) | not installed | Liberation Serif (platform font; `Times New Roman` alias, = Tinos) | 19                       | 5                 |
| Firefox 146 (headless)  | not installed | Liberation Serif (`Times New Roman` alias)                         | 19                       | 5                 |

Host fontconfig maps `Georgia` to Noto Serif and `Times New Roman` to the
metric-compatible Liberation Serif; neither browser used Noto Serif.
Other installed serifs, measured individually but not used: Noto Serif
(ascent 19, descent 5) and DejaVu Serif (ascent 20, descent 4), both inside
the 20/5 band. The verified claim is therefore only: on this Linux host,
the resolved face (Liberation Serif) fits the 20/5 band, with no descent
margin (the Je text box ends exactly 5 units below the baseline). Real
Georgia (typical on macOS and Windows) and Microsoft Times New Roman were
not measured; no cross-platform font coverage is claimed. No supported face
measured here exceeds the band, so no collision needed addressing.

### Pre-existing failures (reproduced on clean base `3d5a93f`)

Run with the unchanged runner on a detached worktree of `3d5a93f`:
`lyric-move` (Chromium, "Missing button Move syllable"), `lyric-spacing`
(Chromium), `lyric-spacing-selection-cue` (Firefox) and `word-composition`
(Chromium and Firefox, "punctum selected whole-neume cue must be clipped")
fail identically there. They are not fixed or waived here.

## Review follow-up (Giga Review of PR #93)

Fixes, all within the accepted Stage 11B architecture:

1. Je measurements corrected here, in engraving metrics and in the PR
   (9 units; 166 → 189; height 229), and asserted exactly by unit and driver
   tests.
2. `musicBand` contract: canonical maximum band versus resolved band (inside
   the system box), enforced by the clip and range clamp, captions kept
   inside, and tested (see [containment](#exceptional-geometry-and-system-containment)).
3. Fixed-frame assumptions: `firstSystemBottomY` and the
   `firstSystemLyricBaselineY` alias removed, `systemHeight`/`systemGap`/
   `offStaffCanvasMargin` imported only from `system-vertical-layout.ts`, the
   walker's constant `bottomY()` replaced by `firstSystemBottomStaffY`;
   graphical neume and clef placement, nine test files and
   `inspect-corpus.ts` use `system.bottomStaffY`; `systemVerticalAdvance`
   is documented as the ordinary advance only.
4. Lyric keyboard-focus cue moved below the lyric (reproduced on Je: the
   former triangle spanned local 159–165, over the head of Je's low A (ink
   bottom 166); now 196 to
   about 218, below the 194 text bottom, inside the 229 box), with no added
   system height; visibility, `aria-hidden` and the lyric's accessible name
   are unchanged.
5. `positionComposedSystem` lists every field explicitly.
6. Tests strengthened as listed under [automated verification](#automated-verification).
7. Font evidence qualified ([above](#lyric-font-evidence)).
8. Firefox `scrollIntoView` evidence clarified ([above](#why-the-probe-fails-on-master-while-mid-score-clefs-passes-there)).
9. The font-measurement claim corrected ([geometry rebuilding](#final-position-geometry-rebuilding)).
10. Roadmap's Stage 11A containment wording put in the past tense with the
    Stage 11B per-system form.
11. Cleanups: unnecessary casts removed; shared `AccidentalSpec`,
    `VerticalBand` (`RenderBand` is now an alias of it) and
    `ChantSystemLayout` types; redundant `SystemFrame` annotation removed;
    `scoreId` (was `ledgerId`) prefixes clip and pattern IDs, including
    ownership hit clips; the repeated ownership-clip expression and the
    placement-system lookup are shared; `lyricRowTop` replaces three copies
    of the row-top formula and `expectLyricRowClearsSigns` reuses
    `systemViolations`; `inputFor` replaced by an input slice.

ADR 0028 already requires a consistent per-system clip; this follow-up
tightens its implementation without changing the decision, so no ADR
change was made.

### Review follow-up results

Linux x64, Node 24.12.0, Chromium 157.0.8103.38 (snap), Firefox 146.0, on
the follow-up working tree (committed unchanged as the follow-up commit).

Standard gate: `format:check`, `lint`, `npm test` 104 files / 2,414 tests,
`build`, `git diff --check`, and `test:verify-runner` 28/28 passed.

Targeted: `dynamic-vertical-layout`, `neume-ledger-lines`, `b-accidentals`
and `mid-score-clefs` passed in Chromium and Firefox.

Full regression, rerun because the clip now applies to every score
interaction and the cue to every lyric:
`npm run verify:browser -- --preset full --browser both -j 4`
(`.verification-runs/run-2026-11-17T05-24-17-815Z-53BNyH/`, ignored):
**40 passed, 6 failed, 6 unsupported**, 349.4 s, cleanup with no errors.
The six failures are the same jobs at the same points as below
(`lyric-move` Chromium "Missing button Move syllable", `lyric-spacing`
Chromium `closeNoteProperties`, `lyric-spacing-selection-cue` Firefox
`_assertInViewPort`, `word-composition` both "punctum selected whole-neume
cue must be clipped", `note-modifiers` Chromium null `text`), and each
failed identically when rerun on a clean `3d5a93f` worktree during this
follow-up. Those drivers stop within seconds, so their lyric-move and
lyric-cue sections do not exercise this change; section 8 of
`dynamic-vertical-layout` covers lyric-move overlays, and the Je check
covers the cue.

`dynamic-vertical-layout` recorded the Je cue at local triangle top 196 and
caption bottom about 218 (box 229, Je text bottom 194 in Chromium, 193.4 in
Firefox). `:focus-within` showed it in Chromium; in headless Firefox it did
not match because the document had no focus, so there the cue geometry was
checked with the cue forced visible.

## Results (initial submission)

Implementation revision `f1b144b` (clean tree; later commits change only
this record and its screenshot). Linux x64, Node 24.12.0, Chromium
157.0.8103.38 (snap), Firefox 146.0.

Standard gate on `f1b144b` bytes: `format:check`, `lint` (no warnings),
`npm test` 103 files / 2,390 tests, `build`, `git diff --check`, and
`test:verify-runner` 28/28 passed.

Full regression: `npm run verify:browser -- --preset full --browser both -j 4`
(`.verification-runs/run-2026-11-16T07-50-25-353Z-mIrZCz/`, ignored):
**40 passed, 6 failed, 6 unsupported**, one 0.3 s build, 346.8 s wall clock,
cleanup with no errors.

| Driver                      | Chromium     | Firefox      |
| --------------------------- | ------------ | ------------ |
| contiguous-selection        | passed       | passed       |
| musical-passage-clipboard   | passed       | passed       |
| continuous-lyrics           | passed       | unsupported  |
| lyric-move                  | failed (pre) | unsupported  |
| vowel-alignment             | passed       | unsupported  |
| lyric-spacing               | failed (pre) | unsupported  |
| lyric-spacing-selection-cue | unsupported  | failed (pre) |
| word-composition            | failed (pre) | failed (pre) |
| clefs                       | passed       | unsupported  |
| mid-score-clefs             | passed       | passed       |
| divisions                   | passed       | passed       |
| liquescent-notation         | passed       | passed       |
| neume-ledger-lines          | passed       | passed       |
| dynamic-vertical-layout     | passed       | passed       |
| compound-directional-neumes | passed       | passed       |
| extended-scandicus-climacus | passed       | passed       |
| pes-subpunctis              | passed       | passed       |
| repeated-note-neumes        | passed       | passed       |
| note-modifiers              | failed (int) | passed       |
| note-shapes                 | passed       | passed       |
| b-accidentals               | passed       | passed       |
| b-accidentals-acceptance    | passed       | passed       |
| local-persistence           | passed       | passed       |
| bundled-example             | passed       | passed       |
| vertical-episemata          | passed       | passed       |
| vertical-episemata-context  | passed       | passed       |

(pre) fails identically on clean `3d5a93f` (see below). (int)
`note-modifiers` Chromium is intermittent at `browser-check.mjs:719`
(`window.exported` still null when reading the downloaded cached source): on
the branch it failed 2 of 3 standalone reruns; on clean `3d5a93f` it failed
4 of 6 at the same line. Not fixed or waived here.

`dynamic-vertical-layout` recorded, in both browsers: lyric font ascent 19
(accented capitals) and descent 5 (descenders); Je's system baseline 2,385
score units at 1440 and 320 px; all checks (`lyric-font-band, et-jesum,
whole-score, later-system-edit-undo-resize, later-system-placement,
export-import, print, zoom-150-reveal-pointer-keyboard`).

## Not verified / remaining owner acceptance

No foreground browser, spoken screen-reader or physical print inspection was
performed; PDFs were generated but not visually reviewed. The lyric focus
cue's visibility in Firefox (needs document focus) and Georgia or Microsoft
Times New Roman metrics on macOS/Windows were not verified. Owner steps: load
the Salve Regina, inspect Et Jesum and its neighbours at desktop and narrow
widths, resize, insert/select/transpose/Undo on a later system, compare
the normal score with print preview, and Tab to the _Je_ lyric in a
foreground Firefox and Chromium window to see the focus cue below it.

## Playwright migration (M2.14B)

Status: **retired.** The owner approved this crosswalk at `808ecf7` and
authorized the retirement. The driver was removed from the runner manifest
and `browser-check.mjs` deleted; this record, its screenshot, measurements
and evidence stay. M2.14 is split into M2.14A (`neume-ledger-lines`,
retired) and M2.14B (this driver). Under the
[M2 plan](../../plans/playwright-m2-migration.md#migration-rules-every-migration-pr),
each scenario of `browser-check.mjs` maps below to a test in
[`tests/e2e/dynamic-vertical-layout.spec.ts`](../../../tests/e2e/dynamic-vertical-layout.spec.ts)
(DV), to Vitest, to existing Playwright coverage, or to a justified removal.
The spec runs on the production preview in **Chromium and Firefox**, as the
driver did, and every test runs at **1440 × 1100 and 320 × 1100**:

| ID  | Test                                                                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------- |
| DV1 | the lyric font fits the 20/5 band (accented capitals, descenders, hyphen) in the face that renders the lyrics                           |
| DV2 | the bundled Salve Regina: stacked clipped systems, shared baselines below all ink, every neume and syllable, Nobis flat, final melismas |
| DV3 | Et Jesum: only Je's system grows, to its exact 166/189/229 frame; Je's keyboard-focus cue                                               |
| DV4 | a later system: real-pointer selection, expanding transposition, focus and selection through reflow and resize, exact Undo              |
| DV5 | graphical placement on the system after the expanded one                                                                                |
| DV6 | export writes the bundled document; New and a real re-import restore identical frames                                                   |
| DV7 | print media leaves every derived frame unchanged                                                                                        |
| DV8 | 150% CSS zoom, for the ordinary, high and safe-integer clef systems (three tests per width)                                             |
| DV9 | adjacent extreme systems                                                                                                                |

That is 22 tests per browser. The spec reuses `palette.ts`, `preview-document.ts`,
`score.ts`, `clefs.ts` and `lyrics.ts`; its layout readers, the painted-point
and placement helpers and the hit sampler stay in the spec (one consumer),
so no helper is added.

**Input methods.** The driver chose the example and clicked HTML buttons
through the DOM, stubbed `confirm`, `URL.createObjectURL` and anchor clicks,
imported through a synthetic `DataTransfer`, emulated viewports and media
through CDP/BiDi, focused targets by script and pressed synthetic keys, and
synthesized mouse events at points computed through `getScreenCTM()`. The
spec uses the real **Load example** control with its native confirmation,
native clicks on note targets (`clickNote`, which refuses a target that does
not receive the pointer at its centre), lyrics, the Punctum and Select tools,
Undo, New and Move syllable, a real download, the real file input,
`page.setViewportSize`, `page.emulateMedia`, native keys (Tab, Enter,
Shift+Enter, arrows, Escape) and `page.mouse` at **painted client points**.
Script focus remains only where it is the setup or the documented path: Je's
lyric (native Tab would cross more than 100 notes), the note before the
clef (so Tab starts there without scrolling), a note whose own target is
clipped at a distant pitch (focus and Enter), and the armed score root that
owns the placement outline.

`page.evaluate` only seeds and reads the cache, waits for `document.fonts.ready`
and animation frames, centres or scrolls a target (setup), applies the CSS
zoom (setup), and reads rendered geometry: data attributes and clip rects in
SVG user units, `getBBox`, client rects, `elementFromPoint`, computed style
and canvas text metrics.

**Screen points.** Firefox's `getScreenCTM()` omits CSS zoom (issue #139),
so no screen point is computed through it. A score point's client location
is the centre of a momentary 0.5-unit marker's client rect (as in
`pointer-conversion.spec.ts`), exact under zoom and any transform. The hit
sampler in DV9 derives its client scale from two such markers and does each
scroll and its `elementFromPoint` in one synchronous task.

**Expected values.** Frames and clearances are checked against
[engraving metrics, "Vertical system metrics (Stage 11B)"](../../engraving-metrics.md#vertical-system-metrics-stage-11b)
and
[layout and rendering, "Dynamic vertical system layout (Stage 11B)"](../../layout-and-rendering.md#dynamic-vertical-system-layout-stage-11b),
with the measurement arithmetic in
[`system-vertical-layout.test.ts`](../../../src/editor/layout/system-vertical-layout.test.ts)
(V),
[`lyric-focus-cue.test.ts`](../../../src/editor/rendering/lyric-focus-cue.test.ts)
(F) and
[`render-band.test.ts`](../../../src/editor/rendering/render-band.test.ts)
(R).

### `browser-check.mjs`

| #   | Legacy scenario (lines)                                                                                                                                                                                                                                                                                                                                                                          | Coverage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Load the bundled Salve Regina through the DOM with a stubbed `confirm`; wait for `document.fonts.ready` and two pauses (253–269)                                                                                                                                                                                                                                                                 | Every Salve test (DV1–DV7): the real Load example control, its native confirmation answered through Playwright's dialog API, the score title and the saved title, then `document.fonts.ready` followed by **two equal successive reads of the painted layout** instead of fixed pauses.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 1   | Canvas metrics of accented capitals, descenders, the hyphen and a mixed sample in the hard-coded stack `20px Georgia, 'Times New Roman', serif`: ascent ≤ 20, descent ≤ 5 (354–366)                                                                                                                                                                                                              | DV1, the same samples and limits, measured in the **computed** font of a rendered lyric (size and family read from the page, so a change to the lyric CSS is measured rather than assumed), which must be 20 px. The measured values are attached to the test as an annotation (evidence, not asserted). The real text boxes of every rendered lyric and hyphen are also checked against the band (row 2). The 20/5 reservation itself: V "expands the baseline from the exact clearance boundary".                                                                                                                                                                                                                                       |
| 2   | Font-face fingerprint: seven named candidate families; the stack must resolve to one of them; each resolved face's accents and descenders inside the band (367–392)                                                                                                                                                                                                                              | **Removed (A).**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 3   | Chromium only: `CSS.getPlatformFontsForNode` on a lyric must name a fingerprinted face (393–418)                                                                                                                                                                                                                                                                                                 | **Removed (A).**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 4   | `assertLayout`: canvas from 0 to the last system; every system clipped, stacked with the 24-unit gap, at least 220 high, containing its painted ink; every lyric and hyphen on the shared baseline, its real text box 3 below all ink, inside 20/5, inside the system and canvas (310–344)                                                                                                       | `expectLayout`, the same assertions, run in DV2 (loaded), DV4 (after the expanding transposition and after the resize) and DV5 (after placement). Pure: V "stacks by measured height and the ordinary gap and translates frames", and `verticalLayoutViolations` (`vertical-clearance.test-cases.ts`) over every bundled example.                                                                                                                                                                                                                                                                                                                                                                                                         |
| 5   | Et Jesum: Je's system baseline lowered; staff 124 below the top; grows by exactly 9 to 229 with local baseline 189; every other system 220; every top at `i × 244` plus 9 after Je (435–449)                                                                                                                                                                                                     | DV3, the same exact values. Stronger: every other system's baseline is the ordinary 180. Pure: V "clears the low A on Je of Et Jesum below a shared baseline" (measured and provisional, exact 166/189/229) and "expands only the system with low ink and moves later systems by that amount".                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 6   | Je's ink: one ledger run of count 1; local ink bottom 166; Je's text top clears it by 3 (450–459)                                                                                                                                                                                                                                                                                                | DV3, the same assertions. The ledger's paint order, inertness and geometry: `neume-ledger-lines.spec.ts` NL1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 7   | Je keyboard-focus cue: script focus on Je; geometry read with the cue **forced visible**; `:focus-within` visibility asserted only where the document had focus (never in headless BiDi Firefox); triangle and label below Je's text and ink, inside the system, clear of every ink box (460–508)                                                                                                | DV3, **strict in both browsers**: Je is focused, the cue is visible through `:focus-within` itself (nothing is forced), its triangle and label pass the same geometry checks against more than ten ink boxes, and it is hidden again after blur. Pure: F "sits below Je of Et Jesum instead of on its low A (regression)" and "stays within the lyric row bottom padding of every system" (every bundled example).                                                                                                                                                                                                                                                                                                                        |
| 8   | Screenshot `et-jesum-{1440,320}.png` to a temporary directory (510–516)                                                                                                                                                                                                                                                                                                                          | **Removed (B).**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 9   | Whole score: rendered syllable **count** equals the document's; rendered neumes equal the document's in order; last lyric `ia.`; three `O`; the anchored Nobis flat's ink 3 above its system's lyric row (518–542)                                                                                                                                                                               | DV2. Stronger: rendered syllable **IDs** in document order, and the closing Alleluia (Al-le-lu-ia.) with its two-neume melismas on _le_ and _lu_ ends the score with its four lyrics. Where it wraps is font-dependent (Playwright's Chromium and Firefox differ), so it is not pinned to one system; `expectLayout` puts each melisma neume's lyric row below it. Nobis flat: the same assertion. Pure: V "keeps the anchored Nobis flat, concluding melismas and every lyric".                                                                                                                                                                                                                                                          |
| 10  | Later system: synthetic pointer selection of a punctum after the first neume; re-selection by focus and Enter; nine ArrowDown; saved pitch −9; layout invariants; that system expands, later systems move, earlier systems unchanged; focus keeps the note ID; resize to the other width keeps `aria-pressed` and the invariants; nine toolbar Undos restore the bytes and every frame (544–620) | DV4, with a native click (which already focuses the note, so the redundant re-selection is not repeated) and native arrows. Stronger: focus by ID is also checked after the resize. Pure: V "expands only the system with low ink and moves later systems by that amount", "keeps x geometry and membership when already-expanded systems expand further" and "keeps hit mapping, slots and graphical placement on a later system after an expanded one".                                                                                                                                                                                                                                                                                 |
| 11  | Graphical placement: Punctum tool; synthetic hover at a point computed through `getScreenCTM()` and rounded; ghost centre within 6 of pitch 4 on that system; press; one punctum at pitch 4; invariants; some system holds it; Select; Undo restores the bytes (622–663)                                                                                                                         | DV5 through the spec's `placePunctum`: the point's **painted** client location, hovered once stable between frames and pressed only if unmoved since the hover; ghost inside that system and within 6 units of pitch 4; one punctum at pitch 4. Stronger: the committed punctum is on **that** system with its head at the ghost's height relative to that system's staff. Pure: V "keeps hit mapping, slots and graphical placement on a later system after an expanded one"; contract: [editor interactions, "Pointer conversion and system hit testing"](../../editor-interactions.md#pointer-conversion-and-system-hit-testing).                                                                                                      |
| 12  | Export through a stubbed Blob URL equals the bundled document; synthetic import of it restores identical frames (665–675)                                                                                                                                                                                                                                                                        | DV6, through a real download and the real file input. Stronger: New (with its confirmation) first replaces the score, so the import genuinely re-renders before the frames are compared.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 13  | Print: Chromium print-media emulation leaves the frames equal; `printToPDF` (CDP) and `browsingContext.print` (BiDi) write a PDF that nothing inspects (677–689)                                                                                                                                                                                                                                 | DV7: print media in **both** browsers (the driver emulated it in Chromium only) leaves every frame equal, and so does the return to screen; Chromium's `page.pdf()` returns a `%PDF-` file. Firefox PDF output: **removed (C).**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 14  | Zoom fixtures (ordinary, high 16, safe-integer) with a clef change on a later system at 1440 and 320 px; expansion as intended (691–790)                                                                                                                                                                                                                                                         | DV8, the same fixtures, widths and expansion check. Stronger: the score's `currentCSSZoom` is asserted to be 1.5, so the zoom cannot silently fail to apply.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 15  | `applyZoom`/`scrollRangeMatches`: re-apply the zoom up to three times until Firefox's reachable scroll extent equals `scrollHeight − innerHeight`, and again after focusing the clef (737–762, 832–836)                                                                                                                                                                                          | **Removed (D).**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 16  | Diagnostic: native `scrollIntoView` on the clef `<g>`, recorded only (791–798)                                                                                                                                                                                                                                                                                                                   | **Removed (E).**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 17  | Tab from `far-0` focuses the clef; the application's reveal shows it as the topmost target, asserted only where the document had focus (never in headless BiDi Firefox) (799–829)                                                                                                                                                                                                                | DV8, **strict in both browsers**: native Tab focuses the clef, and the clef comes into view as the element hit at its centre. See [NC5](#m214b-checkpoint-results-and-negative-controls) for what this detects in each browser. The reveal's sticky-tool margin: `focus-reveal.spec.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 18  | Scroll the clef's client rect to the middle of the window; it is in view and topmost (830–842)                                                                                                                                                                                                                                                                                                   | DV8: after the reveal the clef is already in view; the element at the press point must belong to it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 19  | Synthetic pointer press at the clef's rendered centre selects it (843–860)                                                                                                                                                                                                                                                                                                                       | DV8 with `page.mouse`, pressed only if the clef has not moved since the hover. Stronger: the press also leaves the clef focused.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 20  | Script focus on the clef; ArrowUp; still focused and the label matches `/draft/`; Escape twice (861–872)                                                                                                                                                                                                                                                                                         | DV8. **The driver's check was vacuous:** the clef is C on line 4, the highest line, so ArrowUp starts no draft, and `/draft/` matched the label's instructions ("…moves the draft one staff line…"). DV8 presses ArrowDown (to line 3) after the pointer press, requires "clef, draft staff line 3 from bottom" with focus kept, then Escape restores "clef, staff line 4 from bottom" and nothing is saved. Clef draft semantics: `clefs.spec.ts`, `mid-score-clefs.spec.ts`.                                                                                                                                                                                                                                                            |
| 21  | Select `z2-0` by focus and Enter; ArrowUp → 5; focus keeps `z2-0`; Undo restores the bytes (873–895)                                                                                                                                                                                                                                                                                             | DV8, with a native click on `z2-0` under zoom. Undo restores the document (compared as a document: the test seeds compact bytes and the application re-saves in its own formatting, whereas the driver's "before" bytes were already application-written).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| —   | (not in the driver)                                                                                                                                                                                                                                                                                                                                                                              | DV8 adds a graphical punctum placement on the clef's (expanded) system under 150% CSS zoom: the ghost and the committed punctum are at the painted pitch on that system, and Undo restores the document. `pointer-conversion.spec.ts` owns pointer conversion under zoom and transforms on a single ordinary system.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 22  | Extreme fixture: low and high chosen as the middle neumes of systems 0 and 1; they stay there (912–970)                                                                                                                                                                                                                                                                                          | DV9, the same choice and check.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 23  | Each system's clip rect equals its resolved band; band inside its box; both extreme systems taller than 1,200; adjacent bands at least 24 apart (971–984)                                                                                                                                                                                                                                        | DV9, the same assertions. NL9 asserts clip = band, band inside the box and stacking for its own extreme fixture. Pure: V "resolves extreme bands to the translated canonical band inside the box", "bounds opposing extreme systems and keeps later notes usable".                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 24  | Hit testing: along the low, high and neighbouring columns, every 6 units from system 0 to the end of system 2, scroll to the point and `elementFromPoint`; every hit belongs to the system whose box holds it (a gap belongs to none); some real targets hit; in ordinary mode and with lyric-move targets on every neume (985–1014, 1070)                                                       | DV9 `sampleHits`, the same columns, step, range, rule and both modes; client points come from painted markers instead of `getScreenCTM()`, and each scroll and its hit are one synchronous task. Pure: V "bounds opposing extreme systems and keeps later notes usable" (its model of clipped note targeting).                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 25  | Synthetic pointer presses select the notes beside both extremes (1015–1025)                                                                                                                                                                                                                                                                                                                      | DV9 with `clickNote`. Stronger: the element at each target's centre belongs to that note (`ownerAtCentre`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 26  | Whole-neume outline, range rectangle, placement context, lyric-move targets and move pointer rectangles inside their band (1026–1062, 1072–1076)                                                                                                                                                                                                                                                 | DV9. **The driver's check was vacuous for clipped overlays:** it clamped every box inside the clipped music group to the band before comparing, so only the (unclipped) range rectangle could fail; and the placement context is `display: none` unless the armed score root has focus, so it measured an empty box. DV9 requires every overlay to be in a system; a clipped one must **paint inside** its band, and one for ordinary music (every neume but the two extremes) or an unclipped one must lie inside the band uncut. The placement outline is measured while the score root owns focus (the documented condition) and is visible. Pure: V "keeps pointer regions and overlays of unclipped music inside the resolved band". |
| 27  | Lyric-move captions: full `getBBox` text box inside the band within 0.01 (1063–1069, 1077–1083)                                                                                                                                                                                                                                                                                                  | DV9: every caption is inside the clip, the em box it is positioned by (`moveCaptionBaseline`: baseline at least one font size below the band top) is inside the band, and so is the real glyph ink of its text in the rendered font (canvas metrics). The text `getBBox` is **replaced (F)**. Pure: R "lowers the caption so its em box stays inside the band".                                                                                                                                                                                                                                                                                                                                                                           |
| 28  | Je's absolute baseline equal at 1440 and 320 px (1099–1100)                                                                                                                                                                                                                                                                                                                                      | DV2. Stronger: after resizing to the other width, the **entire** painted layout state (every frame, ink extent and text box in score units) is equal.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 29  | Evidence logging: zoom, extreme, font, Je cue and baseline records to stdout/stderr (897–909, 1084–1115)                                                                                                                                                                                                                                                                                         | **Removed (G).**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 30  | Transport: CDP/BiDi client, key and mouse synthesis, viewport and media emulation, DOM-dispatched selects and clicks, stubs (1–240)                                                                                                                                                                                                                                                              | **Removed (H).**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

#### Reused coverage (not repeated)

- `neume-ledger-lines.spec.ts` NL9: extreme-pitch ledger containment —
  derived counts above 1,000 with smaller painted runs on the staff grid,
  distant custodes, painted ledgers and outlines within one ledger space of
  the band, system height at most 2,700 and band at most 220 + 2 × 1,200,
  a usable page height, and keyboard transposition of a distant note with
  exact Undo. DV9 keeps only what is specific to **adjacent** opposing
  extremes: distinct bands 24 apart, cross-system hit ownership, overlays,
  captions and the pointer beside each extreme.
- `neume-ledger-lines.spec.ts` NL1: Je's ledger paint order and inertness.
- `pointer-conversion.spec.ts`: client-to-SVG conversion under CSS zoom,
  page zoom, scrolling and transforms (issue #139 finding 1).
- `focus-reveal.spec.ts`: the reveal below the sticky tools without a
  selection change.

### Removals

- **A. Font-face identification** (rows 2–3). The fingerprint asserted that
  the lyric stack resolves to one of seven named families, and in Chromium
  that the platform face is one of them. That is an assumption about the
  host's installed fonts, not a contract: a host whose fallback is another
  serif fails it even when every glyph fits the band, and one of the listed
  faces could pass it while the real lyric text overflowed. The contract is
  the 20/5 band in the face that actually renders. DV1 measures the computed
  lyric font, and DV2–DV5 check every rendered lyric and hyphen text box
  against the band, which is what would catch a face that does not fit. The
  measured values are attached to DV1 as evidence; the historical
  [lyric font evidence](#lyric-font-evidence) table stays. Measured here,
  both browsers: accented capitals ascent 19, descenders descent 5, hyphen
  ascent 6, mixed 18/5.
- **B. Review screenshots.** `et-jesum-*.png` were written to a temporary
  directory for human review and compared with nothing. Under the
  [verification artifact policy](../runner/README.md#verification-artifact-policy)
  they are not golden images; the committed [`et-jesum-1440.png`](et-jesum-1440.png)
  stays the approved evidence, and DV3 asserts the geometry it shows.
- **C. Firefox PDF output.** Playwright produces PDFs only in Chromium. The
  driver's Firefox PDF was never inspected; DV7 now checks print-media
  layout in Firefox, which the driver did not. Native print preview stays an
  owner check, as before.
- **D. The Firefox stale-scroll-range workaround** (row 15). It re-applied
  the zoom until Firefox 146 (WebDriver BiDi) reached the reported scroll
  extent. Under Playwright Firefox 159 the condition did not occur: a
  temporary probe (not committed) applied the zoom to all three fixtures at
  both widths, three runs each, and measured the reachable versus reported
  extent after the zoom and again after Tab focused the clef; all 36 Firefox
  measurements agreed within 0.3 px (Chromium: exactly). The legacy driver,
  run on the same revision for this checkpoint, still reported
  `staleRangeAfterFocus` in 2 of its 6 Firefox cases. The spec has **no
  retry**: if the range were stale, the reveal poll ("the reveal shows the
  clef as the topmost target"), the placement's stable-point poll or the
  "has not moved since the hover" guard would fail explicitly, naming the
  condition. Issue #139 finding 2 (native scroll correction between hover
  and press) stays open; DV8's 120 Firefox zoom runs below never observed
  it.
- **E. Native `scrollIntoView` diagnostic** (row 16). Recorded browser
  behaviour, never asserted; the application never calls `scrollIntoView`
  for score targets.
- **F. Caption text `getBBox`** (row 27). Chromium 159 quantizes an SVG text
  box's ascent at the rendered font size: a 10-unit caption measured 8.86
  units above its baseline at 1440 px (scale 1.24) but 10.07 at 320 px
  (scale 0.4, a 4 px font); Firefox 159 measured 9.66 and 10.0. With the
  caption baseline exactly one font size below the band top, the box then
  starts 0.07 units above the band at 320 px in Playwright's Chromium, and
  the driver's 0.01 tolerance fails, while the glyph ink (ascent 7) is 3
  units inside the band. That is a measurement artefact, not a clipped
  caption, so DV9 checks the em box the layout guarantees and the real glyph
  ink instead. No product change is needed.
- **G. Evidence logging.** Nothing asserted it; the checkpoint results below
  record the corresponding facts.
- **H. Transport plumbing.** Replaced by Playwright input, emulation and
  auto-waiting; no behaviour depended on it.

No other assertion is dropped.

### Browser support

| Browser  | Legacy driver                                                                                        | Playwright spec                                                                |
| -------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Chromium | supported (CDP); print emulation and PDF                                                             | supported; DV7 print media and `page.pdf()`                                    |
| Firefox  | supported (BiDi); no document focus, so the Je cue's visibility and the Tab reveal were not asserted | supported; the Je cue and the Tab reveal are **asserted**; print media, no PDF |

Playwright's Firefox reports `document.hasFocus()` as true and dispatches
`focusin` (as recorded for M2.5 in
[score-focus reparenting](../score-focus-reparenting/README.md#firefox-the-tolerated-redirection-does-not-occur-under-playwright)),
so no Firefox-specific skip or tolerance is needed. Foreground headed
Firefox is still not checked. No test is skipped in either browser.

### M2.14B checkpoint results and negative controls

The driver and the spec ran against the same production code (`93d5e6f`;
M2.14B changes only tests and documentation). The spec is at `589a9a8`.
Playwright 1.65.1 (Chromium
159.0.8154.6, Firefox 159.0), Node 24.12.0, Linux x64.

- Legacy driver (runner, `--driver dynamic-vertical-layout --browser both`),
  on `93d5e6f` with only the new spec added to the working tree: passed in
  Chromium (35.1 s; Chromium 157 snap, CDP) and Firefox (46.5 s; Firefox 146,
  BiDi). Its Firefox run reported `documentFocused: false` in every case,
  the Tab reveal in view in 2 of 6, and `staleRangeAfterFocus` in 2 of 6.
- `dynamic-vertical-layout.spec.ts`: 22 tests per browser, every one at its
  own width (1440 or 320 px): **44 passed** (24.5 s), none skipped.
- `--repeat-each=10`, both browsers: **440 passed, 0 failed, 0 flaky**
  (3.6 min), including 120 Firefox and 120 Chromium runs of DV8 under 150%
  CSS zoom.

Negative controls: each was a temporary production change, run against the
named tests in both browsers at both widths, then discarded with
`git checkout -- src` (verified clean).

| #    | Temporary change                                                                                             | Result                                                                                                                                                                                                                                                            |
| ---- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NC1  | `system-vertical-layout.ts`: music-to-lyric clearance 3 → 0                                                  | DV3 failed 4 of 4 (Je's exact frame); DV2 failed 2 of 2 in Firefox ("ver … clears ink") and passed in Chromium, whose lyric text boxes there still sat 3 units below the ink.                                                                                     |
| NC2  | `ScoreSvg.tsx`: the music group's `clipPath` removed                                                         | DV9 failed 4 of 4: "system 0 clip top is its band".                                                                                                                                                                                                               |
| NC2b | NC2, with DV9's clip assertions removed from a temporary copy of the spec                                    | The hit sampler alone failed 4 of 4: with lyric-move targets, points in the gap above system 1 hit system 1's `score__move-hit-target`.                                                                                                                           |
| NC3  | `lyric-focus-cue.ts`: the cue's apex 30 units above the baseline (its pre-follow-up position)                | DV3 failed 4 of 4: "cue below the Je lyric text".                                                                                                                                                                                                                 |
| NC4  | `ScoreSvg.tsx`: the range rectangle no longer clamped to the band                                            | DV9 failed 4 of 4: the range reached the distant pitch, outside the band.                                                                                                                                                                                         |
| NC5  | `ScoreSvg.tsx`: the `focusin` reveal no longer calls `focusAndReveal`                                        | DV8 failed 4 of 6 in Firefox: "the reveal shows the clef as the topmost target". Chromium passed 6 of 6: its native Tab focus scrolling also brings the clef into view, so in Chromium the assertion protects the user outcome, not the application's own reveal. |
| NC6  | `ScoreSvg.tsx`: pointer conversion through the unadjusted `getScreenCTM()` (the issue #139 finding 1 defect) | DV8 failed 6 of 6 in Firefox: no ghost at the painted point on the expanded system. Chromium passed 6 of 6 (its screen matrix includes CSS zoom).                                                                                                                 |
| NC7  | `render-band.ts`: captions no longer lowered into the band                                                   | DV9 failed 4 of 4: the high extreme's caption em box and ink above the band.                                                                                                                                                                                      |

Standard gate on the checkpoint tree: `npm run format:check`, `npm run lint`,
`npm test` (119 files, 2,719 tests), `npm run build`, `git diff --check` and
`npm run test:verify-runner` (28 tests) passed.

### Firefox limitations and product defects

- No Firefox-specific limitation remains in the spec: focus, `:focus-within`,
  the Tab reveal and native pointer input under 150% CSS zoom are asserted
  in Firefox as in Chromium. Firefox PDF output is not produced (removal C).
- The legacy stale scroll range (removal D) and issue #139 finding 2 did not
  occur in 120 zoomed Firefox runs; the spec would report either explicitly.
- No product defect was found, so no `fix:` investigation is needed. The two
  vacuous legacy checks (rows 20 and 26) were test defects, corrected in the
  spec; the caption box (removal F) is a measurement artefact.

### Remaining gaps and risks

- **Fonts on other platforms.** As before, Georgia (macOS, Windows) and
  Microsoft Times New Roman are not measured; DV1 measures whatever face the
  host resolves.
- **Reveal in Chromium.** NC5 shows Chromium's native focus scrolling masks
  a missing application reveal for this scenario; Firefox detects it.
- **Foreground behaviour.** Headed browsers, physical print and screen
  readers stay owner checks, as listed under
  [not verified](#not-verified--remaining-owner-acceptance).

### M2.14B closeout

The approved crosswalk and the checkpoint's same-revision comparison,
repeatability evidence and negative controls above are reused, including
the two corrected legacy assertions (rows 20 and 26) and the distinction
between the dropped Firefox 146 stale-scroll-range workaround (removal D),
issue #139 (finding 1 fixed by PR #143 and covered by
`pointer-conversion.spec.ts`; finding 2 still open) and what the spec
verifies in Playwright Firefox. The closeout removed the driver from the
runner manifest (2 drivers, 4 runnable pairs remain: `audio-playback` and
`audio-follow-along`; the smoke preset stays `audio-playback`; hosted
`@smoke` is unchanged) and deleted `browser-check.mjs`; the spec changed
only in its header comment. It ran the spec in both browsers, the runner
tests and manifest listing, the standard static gate and one full
Playwright suite; results are in the M2.14B pull request. No repeat matrix
or legacy driver run was repeated.
