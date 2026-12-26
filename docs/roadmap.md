# Roadmap and current limitations

## Scope

This document separates current limitations from possible future work.
Roadmap items are non-binding, have no promised order or date, and may change.

## Related documents

- [README](../README.md)
- [Architecture](architecture.md)
- [Domain model](domain-model.md)
- [Layout and rendering](layout-and-rendering.md)
- [Editor interactions](editor-interactions.md)

## Current limitations

- All seven initial neume kinds use the project square-notation conventions;
  C/do and F/fa clefs now use original SVG contours.
  See [drawing metrics](engraving-metrics.md) for exact choices and extrapolated
  intervals beyond the reference coverage (Porrectus ribbons through Δ5,
  explicit Climacus spacing cases through Δ4). This is not complete publication-quality
  chant typography. Off-staff notes draw derived ledger lines (Stage 11A), and
  each system's height and shared lyric baseline follow its band-limited
  musical ink (Stage 11B). Musical ink beyond 1,200 units of its canonical
  system is clipped, and the lyric row uses a fixed 20/5 band rather than
  per-glyph text bounds, verified only against the Linux fallback face.
- The semantic vocabulary contains Punctum, Podatus, Clivis, Scandicus,
  Torculus, Climacus, and Porrectus.
- Graphical entry uses fixed contours for those seven whitelisted kinds.
- Lyrics support measured vowel/manual alignment and minimum clearances.
  Stage 4C introduces contextual same-word composition, conditional hyphens
  and outgoing continuation marks under Accepted ADR 0011 (PR #45 merged).
  Safe musical geometry can still prevent joining. Exceptionally oversized
  lyrics require local horizontal scrolling. ADR 0010 remains Accepted.
- Systems wrap automatically from measured geometry, but there are no manual
  system breaks, pagination controls, or alternate wrapping policies.
- Stage 7A provides one browser-local active document and native JSON (current v7 writes, exact v1–v7 reads)
  interchange. See [persistence](persistence.md). Storage is best-effort; export
  files for backups. No document library or cloud synchronization is provided.
- There is no GABC import/export or other interchange adapter.
- There is no backend.
- Vitest runs pure TypeScript tests without a DOM or React component-test
  environment. Playwright end-to-end specs (`npm run test:e2e`) exercise the
  real editor in Chromium and Firefox, including native input, DOM/ARIA,
  geometry and responsive checks; they replaced the standalone drivers, whose
  runner was retired in M2.17. Hosted CI runs only their non-required smoke
  selection. See the [testing guide](testing.md) and
  [Stage 4D evidence](verification/stage-4d/README.md) (historical).
  Headless automation is distinct from foreground manual keyboard/zoom/IME
  testing and spoken screen-reader verification. The owner reported successful
  non-screen-reader manual workflows without itemized scenarios/environment;
  speech remains Not run and detailed 320px usability signoff is uncaptured.

## Possible future work

- Expand the modern square-notation neume vocabulary.
- Refine notehead, connector, clef, ledger-line, and spacing engraving.
- Revisit word-continuation hyphen aesthetics and whether authors should be
  able to prefer a hyphen at a particular syllable boundary, e.g. historical
  `audi-ti-óne` versus geometry-derived `auditi-óne`. This is a future
  editorial/domain/UI decision, not part of ADR 0011's accepted baseline.
- Investigate tighter intra-syllable spacing or musical grouping for repeated
  successive notes, such as `et(hh)` in the Requiem gradual, without changing
  current first-note vowel alignment or globally compressing music.
- Add explicit manual system breaks.
- Consider explicit future schema migrations as the semantic vocabulary evolves.
- Add GABC import and export adapters around the internal semantic document.

Automatic measured multi-system wrapping, graphical placement on rendered
systems, independent musical insertion across systems, local caret/ghost
previews, and the removal of an explicit global semantic creation cap are
current behavior, not roadmap items.

Features excluded by the repository's current scope rules are not implied
commitments merely because they are technically possible.

## Lyric redesign stages

Stage 1 introduced independent music and unique ordered syllable anchors. Stage 2
provides continuous Lyrics mode, scoped L activation, underscore skipping,
commit-on-navigation, explicit replacement, occupied-anchor pauses, end-of-music
resumption and draft/history recovery. Stage 3 provides explicit constrained anchor
correction with pointer and keyboard targeting. Stage 4 supplies generated hyphens.
No persistence migration is required.

Stage 4A provides explicit document language, measured vowel alignment and manual
grapheme segment overrides. Stage 4B is merged: measured lyric clearance and whole-neume wrapping share one derived
layout, with local scrollable overflow only for unbreakable oversized text.
ADR 0010 is Accepted and supersedes ADR 0005 following owner review.
Stage 4C composition was merged in PR #45 and its baseline visuals were
owner-accepted; ADR 0011 is Accepted as a narrow qualification of ADR 0010.
Stage 4D's verification milestone merged in PR #46, with the
[verification report](verification/stage-4d/README.md) recording automated results
and a qualitative owner report of successful non-screen-reader visual, keyboard
and editing checks. Individual manual scenarios and environment/zoom were not
itemized. Spoken screen-reader checks remain **Not run**; detailed 320px usability
signoff is uncaptured, and ordinary score text/targets remain small. Completion
does not imply comprehensive accessibility verification.

## Division stages

Stage 5A (PR #47 merged) supplies semantic divisions and explicit insertion
boundaries under Accepted ADR 0012. Stage 5B (PR #48 merged) implements four staff-relative bar forms, persistent
placement, explicit before/after neume insertion, stable-ID selection/focus,
kind replacement/deletion and semantic history in the measured layout.
Accepted ADR 0013 blocks contextual compaction across divisions without changing
linguistic boundaries or forcing hyphens. Extremely long punctuation runs may
split across systems after bounded progress; normal phrase-ending bars stay
with the preceding neume. Stage 5C’s verification milestone is complete with
qualitative owner acceptance (2026-11-02): the owner tested division workflows
in foreground Firefox and reported no issues needing fixes before merge.
The [Stage 5C record](verification/divisions/stage-5c.md) separates this report
from headless results. Individual scenarios, browser version, OS and viewport/zoom
details were not supplied; detailed 320px/actual-zoom usability and the Firefox
headless HTML activation gap are not separately verified by that report.
Small responsive notation remains a limitation. Screen-reader and foreground
IME testing remain **Not run**; completion does not imply comprehensive
accessibility or publication-quality engraving. PR #49 has not been merged.

## Clef stages

Stage 6A implements initial C/F clef engraving and melody-preserving type/line
editing, with selection, keyboard movement and atomic history.
[Accepted ADR 0014](adrs/0014-preserve-melody-on-initial-clef-edit.md) records the
owner-accepted relative diatonic rule. The shared-C-body F engraving has also
received owner acceptance. Extreme pitches retain the fixed
vertical spacing and absent neume ledger-line limitations.

Stage 6B is **completed and merged via [PR #60](https://github.com/OceanOSdev/gregorian-chant-editor/pull/60)**. It implements [Accepted ADR 0015](adrs/0015-order-clef-changes-at-score-boundaries.md)
(owner-approved 2026-11-08), following the _Liber Usualis_ investigation.
Explicit clef changes may be inserted at whole-neume semantic boundaries
**without a preceding bar**. Independent clefs and divisions use derived
score order and an extended stable-ID insertion boundary; deleting a division
does not delete its nearby clef. Explicit-clef insertion and staged edits share
a preselected pitch mode, with no preservation popup on insertion or Apply.
Deletion retains its conditional pitch choice; the initial clef
remains automatically melody-preserving within its governing passage.
Stage 6B includes automatically derived custos at mid-staff changes and
staff endings, with effective-clef-aware guide pitches and measured wrapping.
Custodes now carry measured short ledger lines outside the staff; guide ink
can extend the canvas vertically. This does not add neume ledger support or
vertical system collision handling.
The graphical C/F tools with snapped ghosts and direct clicks, keyboard slot
placement with a remembered preselected pitch policy and no insertion prompt,
existing-clef Up/Down arrow editing with staged Apply/Cancel using the shared mode, scoped
initial edits, measured clefs/custodes and atomic history are implemented.
See the [completed historical plan](plans/stage-6b-mid-score-clefs-and-custos.md)
and [verification record](verification/mid-score-clefs/README.md). Remaining
foreground keyboard, engraving and accessibility checks are recorded separately
from milestone completion; merge does not imply comprehensive manual verification.
Stage 6C may refine cosmetic polish and vertical editing, but **free horizontal clef movement is not
planned**. Native save/load was introduced in Stage 7A; Stage 8A writes v2 with v1 compatibility. Stage 8D adds B accidental support; there is no broader accidental vocabulary,
playback, or general neume ledger-line support.

## Rhythmic note modifiers (Stage 8A)

Completed and merged in [PR #64](https://github.com/OceanOSdev/gregorian-chant-editor/pull/64)
(owner-accepted 2026-11-09).

Stage 8A implements conventional mora (single-note and final-pair signs) plus
automatic horizontal episema on all seven supported neumes, with atomic history,
measured shared ink and native format v2. Exact v1 files and the existing v1
browser autosave slot remain recoverable; new saves write v2. See
[Accepted ADR 0018](adrs/0018-conventional-mora-patterns.md),
[persistence](persistence.md) and [verification](verification/note-modifiers/README.md).
Accidentals, manual orientation/spacing, authored bridges,
across-neume joins, new neume kinds and playback remain deferred.

## Additional authored note shapes (Stage 8B)

**Completed and merged (owner-accepted 2026-11-09)** in
[PR #65](https://github.com/OceanOSdev/gregorian-chant-editor/pull/65).
The owner completed manual acceptance of the new note shapes and localStorage
recovery verification. PR #65 was merged on 2026-11-09.

Stage 8B provides one-click standalone Virga and Punctum inclinatum,
preselected one-click quilismatic Podatus/Scandicus, and contextual form editing.
Scandicus uses the traditional connected construction; independent quilisma-pes
is an intentional authoring allowance. New saves write v3 while exact v1/v2
readers and protected draft recovery remain. See the
[completed plan](plans/stage-8b-authored-note-shapes.md),
[Accepted ADR 0019](adrs/0019-authored-note-forms-and-neume-contours.md) and
[verification and owner acceptance](verification/note-shapes/implementation.md).
Forced orientation, generic fusion and other new forms remain deferred.

## Post-Stage 8B follow-ups (non-blocking)

These are separate follow-up items, not blockers for the completed Stage 8B:

1. **Blocked-autosave warning visibility.** Improve the visibility of warnings
   when incompatible cached documents block autosaving. Preserve original-source
   recovery, strict version compatibility and confirmed replacement safeguards.
2. **Extreme-pitch SVG viewBox investigation.** Continue investigating the
   pre-existing extreme-pitch viewBox issue and a focused rendering policy.
   [The reproduced cases](verification/note-shapes/review-follow-up.md#separate-extreme-pitch-finding)
   preserve stored pitches and bytes; any later fix must retain semantic/native
   compatibility.

## Authored vertical episemata (Stage 8C)

**Completed (owner-accepted 2026-11-10).** Final engraving and contextual
note-editing UX are owner-accepted; PR #67 was merged on 2026-11-10.
Selected-note Off/On authors independent ictus presence on all seven kinds and
supported forms, with measured automatic local placement and native v4 writes.
Exact v1/v2/v3 readers and protected recovery remain; the bundled Pater Noster
was subsequently updated to owner-authored native v4 with five vertical episemata. See the [plan](plans/stage-8c-vertical-episemata.md),
[Accepted ADR 0020](adrs/0020-vertical-episema-presence-and-derived-placement.md)
and [reference/verification evidence](verification/vertical-episemata/README.md).
The contextual panel consolidates Form, Mora scope and both episema controls.
ADR 0020 is Accepted, including the narrowly scoped screen rasterization
qualification to ADR 0007; canonical geometry and print remain unchanged.
No rhythmic inference or manual side override is included. Manual vertical-episema
orientation overrides, blocked-autosave warning improvements and extreme-pitch
layout issues remain deferred/separate follow-ups. See the
[final comparison and verification record](verification/vertical-episemata/rasterization.md).

## Stage 8D implementation awaiting owner review

Authored B-flats/naturals, independent glyph editing, register-specific scope,
earlier-note placement, chromatic clef preservation and strict native v5 are
implemented on the Stage 8D branch. The historical placement gate is resolved by
amended ADR 0021. [Actual verification and acceptance limits](verification/b-accidentals/implementation.md)
separate automated/browser evidence from remaining owner visual review. Broader
accidental vocabulary, regional rules and playback remain outside scope.

## Repeated-note neumes (Stage 9A)

**Completed (owner-accepted 2026-11-13)** in PR #74. Explicit Bistropha and
Tristropha, with the Punctum family split control, follow the
[plan](plans/stage-9a-repeated-note-neumes.md) and
[Accepted ADR 0022](adrs/0022-explicit-repeated-note-neumes.md). New saves write
native v6; exact v1–v5 readers reject the new kinds, and older builds cannot
read v6 files. Acceptance rests on the recorded automated Chromium/Firefox
verification and qualitative historical engraving comparison. Foreground owner
interaction and screen-reader testing were not performed. See the
[verification record](verification/repeated-note-neumes/README.md).
Mora is none-only by owner approval. This limits authoring scope and makes no
claim about historical practice. Broader repeated-note mora patterns await a
future sourced investigation. Historical stropha forms, bivirga/trivirga and
Stage 9B remain outside this milestone. Separate follow-up maintenance: repair
or retire the `lyric-anchors` and `lyric-move` browser drivers, which were
already failing before Stage 9A.

## Pes subpunctis (Stage 9B-1)

**Completed (owner-accepted 2026-11-13)** in PR #75. Pes subbipunctis and Pes
subtripunctis form one bounded semantic family with a Podatus split control,
following the [plan](plans/stage-9b1-pes-subpunctis.md) and
[Accepted ADR 0023](adrs/0023-bounded-tuple-union-for-pes-subpunctis.md).
Acceptance rests on the recorded automated Chromium/Firefox verification and
qualitative historical comparisons. Foreground browser interaction, actual
screen-reader testing and a measured typographic comparison were not
performed. See the [verification record](verification/pes-subpunctis/README.md).

Retained limits: mora is none or final note only; final-two and earlier-note
patterns are deferred pending sufficient historical evidence and unambiguous
engraving. New saves write native v7; exact v1–v6 readers reject the new kind,
and older builds cannot read v7 files, including files without it. Separate
follow-up maintenance still applies: repair or retire the `lyric-anchors` and
`lyric-move` browser drivers, which were already failing before Stage 9A.

## Extended Scandicus and Climacus (Stage 9B-2)

**Completed (owner-accepted 2026-11-13)** in PR #76; verified implementation
revision `e859f3b`. The existing Scandicus and Climacus kinds accept
four- and five-note strictly monotonic groups behind split controls, with
native v8, following the [plan](plans/stage-9b2-extended-scandicus-climacus.md)
and [Accepted ADR 0024](adrs/0024-bounded-tuple-union-for-scandicus-and-climacus.md).
The owner approved the Mocquereau Fig. 34 Scandicus staircase profile, a
`{none, final}` mora matrix for the longer groups, and the ADR 0023 amendment
(Pes subtripunctis to four-note Climacus on deletion) on 2026-11-13. See the
[verification record](verification/extended-scandicus-climacus/README.md).

Retained limits: final-two and earlier-note morae on longer groups are
deferred; no lengths beyond five. Acceptance rests on the automated verification at the verified
implementation revision `e859f3b`: repository checks, unit and exhaustive
geometry tests, the 119,808-case three-note comparison, and headless
Chromium/Firefox preview drivers at 1440px and 320px. It also rests on
qualitative historical comparisons. The dev-server clef, mid-score-clef and
division drivers were last run at `34e7bb7`. One Firefox `mid-score-clefs`
failure there remains intermittent and unresolved. Foreground owner
interaction, actual screen-reader testing and a measured typographic
comparison were not performed.

## Lyric verification repair (Maintenance A)

**Completed (owner-accepted 2026-11-13)** in PR #77; verified implementation
revision `49012eb`, following the
[plan](plans/maintenance-a-lyric-verification-repair.md). `lyric-move`'s stale
status selector is repaired, the Stage 1 anchored-deletion scenario is ported
into `continuous-lyrics` (`lyric-anchors` stays historical), and a
[driver inventory](verification/README.md) records current, special-purpose and
historical drivers. Both affected drivers passed in headless Chromium only;
Firefox, foreground focus and spoken screen-reader checks were not performed.
The Firefox `mid-score-clefs` intermittent failure remains unresolved.

## Completed maintenance before Stage 9B-3

1. **Maintenance B — browser verification automation and development
   efficiency (complete, owner-accepted 2026-11-13, PR #78):** the isolated parallel
   [browser verification runner](verification/runner/README.md). Its first
   full run found pre-existing driver failures (`word-composition`,
   `lyric-spacing`, `lyric-spacing-selection-cue`) repaired by Maintenance C below.
2. **Maintenance C — browser regression repair (complete, owner-accepted
   2026-11-13, PR #79 at `eea0095`):** driver-only native dismissal of the later
   note-properties panel restored all four failing jobs without changing
   interaction/engraving contracts. The
   [owner comprehensive verification](verification/runner/README.md#maintenance-c-owner-acceptance-2026-11-13)
   records 34 passes, zero failures and six expected unsupported pairs, plus
   passing hosted CI. The [completed plan](plans/maintenance-c-browser-regression-repair.md)
   is retained as a historical record. Firefox `mid-score-clefs` zoom
   intermittency remains unresolved despite passing this run; headless
   verification limitations remain.

## Compound directional neumes (Stage 9B-3)

**Completed and owner-accepted 2026-11-14** (PR #80 at `0c69225`,
including the left-overhang correction at `05e655d`). Torculus resupinus, Porrectus flexus,
Scandicus flexus and Climacus resupinus are fixed four-note kinds with:

- sourced Roman/Solesmes engraving profiles;
- `{none, final}` mora;
- contour-based deletion normalization;
- six split toolbar families;
- native v9.

This follows the [plan](plans/stage-9b3-compound-directional-neumes.md) and
[Accepted ADR 0025](adrs/0025-compound-directional-four-note-neumes.md). See
the [reference record](verification/compound-directional-neumes/README.md).

Retained limits:

- final-two and earlier-note morae are deferred;
- no authored forms on these kinds;
- longer flexus/resupinus extensions are out of scope;
- older builds cannot read v9 files.

The owner comprehensive matrix at `0c692251742222b5906a54dbfd3132a8e7cb2449`
(clean tree) passed: **36 passed, zero failed, six expected unsupported pairs**,
headless Chromium 157.0.8103.38 snap and Firefox 146.0, concurrency 4,
289.905 s; bundle build 327 ms and clean process shutdown. See the
[verification record](verification/compound-directional-neumes/README.md#owner-acceptance-and-comprehensive-matrix--2026-11-14)
for the local summary, revision-specific evidence and retained limits.
The marked fallback state lacks browser coverage; the intermittent Firefox
mid-score-clefs issue, historical mora evidence and headless verification
limitations remain.

## Intra-syllable spacing (Stage 9C)

**Completed and owner-accepted 2026-11-14** in PR #82 at
`00ac462f3c6fe798d8cbd25f3ed784a511588d63`. Accepted ADR 0026 adds a 6-unit
complete-ink minimum between eligible independent neumes in one non-null
syllable span, preserving anchor-derived ownership, independent identities,
native v9, existing editing/history behavior and whole-neume wrapping. No
graphical fusion, connectors, or grouping UI were added; fusion remains deferred.
See the [completed plan](plans/stage-9c-intra-syllable-grouping.md) and
[final verification record](verification/intra-syllable-grouping/checkpoint-9c-2.md#final-owner-acceptance--2026-11-14).

The owner comprehensive matrix on the clean final revision passed **36 jobs,
zero failures and six expected unsupported pairs**, on Chromium 157.0.8103.38
snap and Firefox 146.0, at concurrency 4 in 306.383 seconds. The production
build passed in 335 ms; cleanup succeeded. All previously failing jobs passed,
including native division insertion/Undo. The earlier division Undo failure
remains unexplained and non-reproduced. The known intermittent Firefox
mid-score-clef 150% zoom pointer-insertion limitation remains unresolved even
though that driver passed this run. The earlier 2,022-test repository gate
passed, and hosted CI run 43654537032 passed Format, Lint, Test and Build.

The crowded five-note Scandicus vertical-episema repair is **completed and
owner-accepted (2026-11-14)** at `eb49c99` in PR #81, with hosted CI run
`43569176058` passing all four checks. It extends the existing left-side
fallback only after ordinary placement fails; see the
[focused resolution](verification/extended-scandicus-climacus/README.md#crowded-five-note-scandicus-repair).
The historical 72 sampled exceptions remain recorded.

Separate follow-up work (not scheduled): Neume ledger lines. No neume kind
draws ledger lines yet (only custodes do), and long groups make this more
visible.

## Later Stage 9B milestones (pending)

Not started. Other subpunctis families (for
example Porrectus or Scandicus subpunctis), longer flexus/resupinus
extensions, graphical intra-syllable fusion and the complete Kyrie XI each
need their own plan and owner review. Two-note liquescence is Stage 10B
(below); other liquescent forms remain separate. Stage 9C spacing is complete;
future fusion remains a separate deferred design question.

## Contiguous passage selection

Contiguous selection uses stable directional endpoints, context-sensitive Shift
activation and Shift+Left/Right, with connected per-system highlighting. See the
[interaction contract](editor-interactions.md#active-syllable-and-selection) and
[verification record](verification/contiguous-selection/README.md).
Range deletion/transposition/movement, non-contiguous and marquee selection
remain deferred; copy/paste is covered below. Foreground visual and keyboard acceptance
of dense Kyrie XI passages remains an owner check.

## Musical passage clipboard

Whole neumes and contiguous ranges can be copied and pasted as music within the
running application session, as one validated history entry, following the
[interaction contract](editor-interactions.md#musical-passage-clipboard) and the
[verification record](verification/musical-passage-clipboard/README.md). Cut,
range deletion/movement, transposition, copied lyrics, system clipboard
interchange, a graphical paste tool and automatic accidental compensation are
deferred. Foreground acceptance of Kyrie XI duplication, focus at real zoom and
narrow widths remains an owner check.

## Liquescent Podatus and Clivis (Stage 10B)

Epiphonus, cephalicus and the Dominican augmentative pes are implemented as
neume-level appearances of Podatus/Clivis with native v10
([ADR 0027](adrs/0027-neume-level-liquescence.md),
[plan](plans/stage-10b-liquescent-podatus-clivis.md),
[record](verification/liquescent-notation/README.md)). Implementation review
and foreground owner acceptance are pending. Deferred: single-note Dominican
liquescents (_osténde_, _Virgo_), liquescence on other kinds, other
augmentative forms, initio debilis, compound grouping and Dominican bars.

## Neume ledger lines (Stage 11A)

Derived ledger lines for every neume family and authored appearance,
merged per neume from pitch-bearing columns, with compact runs for distant
pitches; measured horizontal spacing, wrapping, sign clearance, ghosts and
outer canvas containment
([plan](plans/stage-11a-neume-ledger-lines.md),
[metrics](engraving-metrics.md#ledger-lines-stage-11a),
[contract](layout-and-rendering.md#neumes-stage-11a),
[record](verification/neume-ledger-lines/README.md)). No schema, command or
pitch-range change. The owner accepted the engraving choices and a
bounded canvas: in Stage 11A all musical ink grew the canvas by at most
1,200 units and painted ledger runs and outlines stopped at the canvas, so
extreme but valid imported pitches stay usable; their ink beyond the margin
is clipped. Stage 11B keeps the 1,200-unit limit but applies it per system:
it bounds each system's measured height, and each system clips its music to
its own box
([what is clipped](layout-and-rendering.md#canvas-containment-and-extreme-pitches-owner-accepted),
[containment](layout-and-rendering.md#system-containment-stage-11b)).
Stage 11A was merged into `master` in PR #91 (`559c5a5`).

**Stage 11B — dynamic vertical system layout (implemented; owner acceptance
pending):** systems are composed horizontally first, then measured and
stacked ([ADR 0028](adrs/0028-compose-before-vertical-lyric-clearance.md),
[plan](plans/stage-11b-dynamic-vertical-layout.md),
[contract](layout-and-rendering.md#dynamic-vertical-system-layout-stage-11b),
[record](verification/dynamic-vertical-layout/README.md)). Each system's
height, staff origin and single shared lyric baseline follow its complete
musical ink, clamped to the Stage 11A band; ordinary systems are unchanged.
The Et Jesum low A in the bundled Dominican Salve Regina now clears its
lyric. Low accidentals no longer reserve horizontal lyric or hyphen room,
which can make such passages more compact. No manual system breaks,
pagination or print-specific layout were added.

## Audio 1 — basic melodic playback (implemented; owner acceptance pending)

Play and Stop in the sticky toolbar sound the whole score for melodic
proofreading, with a 0.4 s base note doubled by a mora and simple
deterministic pauses at divisions
([plan](plans/audio-1-basic-melodic-playback.md), [contract](playback.md),
[record](verification/audio-playback/README.md)). Pitch follows the editor's
clefs and B accidentals; the audition register maps do to C4.
[ADR 0006](adrs/0006-separate-notation-from-playback.md) is Accepted. A fuller rhythmic
interpretation policy (episemata, liquescence, refined mora) is future work. Tempo, pause/seek, play from selection, note highlighting
and audio preferences remain future work.

## Audio 2 — playback navigation and follow-along (implemented; owner acceptance pending)

Play starts at the selected note, neume, range or anchored syllable (with
"Play from beginning" in the Playback options). The sounding note shows a
cue and is kept in view across systems; audition speed is 0.5×–1.5×
([plan](plans/audio-2-navigation-and-follow-along.md),
[contract](playback.md#navigation-and-follow-along-audio-2),
[record](verification/audio-playback/README.md#audio-2-follow-along)). Play
and Stop became one toggle to make room in the toolbar at 320px. Pause/resume,
seeking, looping and stored audio preferences remain future work.

## Playwright browser-test migration (M2, complete)

M2 replaced the 31 standalone browser drivers and their custom runner with
Playwright Test ([plan](plans/playwright-m2-migration.md#final-outcome-m2-closeout),
[testing guide](testing.md#playwright-end-to-end-tests)). Playwright is now
the only browser-test runner: real Chromium and Firefox through
`npm run test:e2e`, with the launcher and dev fixture under `tests/e2e/`.
Hosted CI runs only a non-required `@smoke` selection. Vitest keeps the pure
tests, and `scripts/verification/` holds manual tools that are not tests.
Overall acceptance takes effect when the closeout PR is merged. No further
testing milestone is planned or authorized: making hosted smoke required,
running the full suite in hosted CI, WebKit and visual snapshots are
optional future decisions.

## Compositional neume architecture (CN)

Product development resumes with a compositional neume model, followed by a
transcription UX built on it. [ADR 0029](adrs/0029-derive-neume-figures-from-open-note-groups.md)
(Accepted on 2026-12-16 for the direction only, with the CN-3 plan's
qualifications) and the [CN plan](plans/compositional-neume-architecture.md)
record the direction the owner approved in principle on 2026-12-09 and the
provisional
milestones CN-0 to CN-6. CN-0 and CN-1 (the contour classifier, PR #164, and
deletion normalization through it, PR #165) are merged. CN-2 structural
commands ([plan](plans/cn-2-structural-neume-commands.md)) are merged as pure
commands without editor integration (PR #167). The CN-3 kind-less
representation ([plan](plans/cn-3-kind-less-representation.md)) is planned
(PR #168); its first checkpoint, CN-3a.1 (PR #169), added a note-group
domain seam and per-case regression pins, CN-3a.2 (PR #170) maps stored
figures explicitly through that seam, CN-3a.3 (PR #171) checks
intent-bearing construction through it, CN-3a.4 (PR #172) regroups deletion
and the CN-2 commands through it and removes the old helpers, and CN-3b
separates the native reader into wire and mapping stages and validates
browser fixtures through it. CN-3c (PRs #175–#177) moves test inputs to
fixture constructors. CN-3d switches the stored representation: a document
holds kind-less note groups, and every figure is derived. The one-to-five
bound, the 14 kinds, the validation rules, engraving and the native v10
format are unchanged. No open-ended group, contour, construction, grouping
relationship or persistence version is introduced. CN-3e retires the
frozen deletion reference after the owner's acceptance of the CN-3d
evidence. The per-case digest it certified stays as the permanent
regression pin. CN-3 changes no notation capability.

[TX-1 Incremental Note Entry](plans/tx-1-incremental-note-entry.md) is
complete: music entry merged in PR #181 and the lyric handoff in PR #182, both
after owner acceptance. It uses the current bounded vocabulary and engraving.
Its remaining accessibility limitations are listed in the plan. CN-4/CN-5 are
next. The [CN-4 plan](plans/cn-4-compositional-engraving-resolution.md)
(compositional engraving resolution, an equivalence milestone) is approved.
CN-4a (the resolver and the supplemental geometry pins) is merged, and
[ADR 0030](adrs/0030-resolve-neume-engraving-as-explicit-constructions.md)
is accepted. CN-4b (production geometry routed through resolution) is
merged, and so are CN-4c (composites drawn part by part) and CN-4d
(vertical-episema obstacles from construction facts). The CN-4 closeout
(CN-4e) is in review. CN-5 still needs its own planning; the
[constraints carried from CN-4](plans/compositional-neume-architecture.md#constraints-carried-from-cn-4)
are its inputs.

The [CN-5A research spike](research/cn-5a/README.md) (a sourced notation
corpus, three experimental resolution strategies, experimental engraving and
an architectural gap analysis) is merged (PR #193). It is research only: it
changes no production behavior and decides nothing. The
[CN-5A.3 design](research/cn-5a/design.md) and
[ADR 0031](adrs/0031-open-ended-note-groups-as-neumatic-elements.md) are
accepted (PR #194). They are design only: nothing implements them. The
[CN-5B implementation plan](plans/cn-5b-open-ended-note-groups.md) is
accepted (PR #195). CN-5B-1, open-ended construction resolution, is
merged (PR #196). CN-5B-2, general junction geometry, is merged (PR #197).
CN-5B-3, figure-optional geometry and layout, is merged (PRs #198 and #199).
CN-5B-4, the open domain behind a switch, is merged (PRs #200 and #201);
CN-5B-5, editor surfaces, is merged (PR #202); CN-5B-6, native v11, is
merged (PR #203); CN-5B-7, Note entry, is merged (PR #204), and so are the
structural editing controls (PRs #206 to #208). Gate G-E is closed (PR
#209). CN-5B-8, production activation, is accepted (PR #210; the owner's
manual testing and visual transcription acceptance on 2026-12-24): the
switch is removed, any valid group is accepted, and native v11 is the only
version written (files saved by it do not load in older builds). Its
[verification record](verification/cn-5b-8-activation/README.md) includes
the practical transcription acceptance. CN-5B-9, the closeout, is
accepted at gate G-F (owner, 2026-12-25, independent review of PR #212 at `64524a0`); CN-5B is complete. Its
[record](verification/cn-5b-closeout/README.md) reconciles the plan's
final acceptance criteria and lists what stays open. CN-6A, the
design of authored forms and shape breaks, is authorized and proposed for
review ([package](research/cn-6a/README.md),
[plan](plans/cn-6-authored-forms-and-shape-breaks.md)); nothing of CN-6 is
implemented, and each later milestone needs its own authorization.

Input for CN-4/CN-5 planning: transcription needs longer melodic groups and
contours beyond the current hardcoded neume vocabulary, keeping the existing
engraving style. This is a requirement for that planning; nothing in TX-1
implements it.

Remaining limitations after CN-5B (each needs its own decision; the
[closeout record](verification/cn-5b-closeout/README.md), section 6,
holds the consolidated list):

- A group holds at most 255 notes (the technical limit).
- Authored notation inside a longer element (a quilisma, an authored
  virga, a liquescent shape) and a printed square where the default draws a
  diamond are CN-6.
  The withheld construction rules G11a, G12 and G13 stay withheld: what
  stands in is drawn by the general constructions.
- A printed Porrectus inside a longer element is resolved as Podatus +
  Clivis + Punctum (PN-3, a known first-release limitation; no
  special-case rule). More generally, constituents are chosen by the
  first-release grammar and cannot be chosen by the user, so no fidelity
  to the print's constituent shapes is claimed (83 of 107 printed
  constituents reproduced in the transcription corpus).
- Vertical-episema exhaustion is not shown total (it would throw, not
  omit), and prefix-accidental clearance at the −15 offset is not
  guaranteed by construction; both stay verification items.
- Performance: the Firefox append at 255 notes is an accepted exception to
  its budget (issue #205), and the bundled-example layout comparison is
  inconclusive.
- Note entry's keyboard pitch range stops at staff position 7 (unchanged
  since TX-1). A passage that rises higher can be entered only transposed,
  so PN-8 and PN-9 have transposed contour acceptance, not exact-pitch
  acceptance. This is separate follow-up work
  ([issue #211](https://github.com/OceanOSdev/gregorian-chant-editor/issues/211)).
- Sparse note arrays in `isValidNeume` are still open (issue #163).
- Authored grouping relationships and vocabulary expansion remain future
  milestones, each needing its own authorization.
