# Stage 9B-2: Extended Scandicus and Climacus implementation record

> **Retired in Playwright M2.8.** `browser-check.mjs` was deleted after the owner
> accepted its [crosswalk](#playwright-migration-m28). Driver commands and
> results below are historical; recover the script with
> `git show 4e1e6c1:docs/verification/extended-scandicus-climacus/browser-check.mjs`.
> The `three-note-baseline.mjs` and `five-note-baseline.mjs` scripts stayed.
>
> **M2.16 (2026-12-05).** `three-note-baseline.mjs`, `five-note-baseline.mjs` were deleted as superseded ([diagnostic-script audit](../../plans/playwright-m2-diagnostic-audit.md)). Commands and results below that use them are historical; recover with `git show 140a29e:docs/verification/extended-scandicus-climacus/three-note-baseline.mjs` and `git show 140a29e:docs/verification/extended-scandicus-climacus/five-note-baseline.mjs`. The maintained successor for geometry comparisons is [`geometry-baseline.mjs`](../../../scripts/verification/README.md#geometry-baselinemjs).

Status: **completed and owner-accepted (2026-11-13)** in PR #76; the verified
implementation revision is `e859f3b`. ADR 0024 is Accepted. It follows the committed
[plan](../../plans/stage-9b2-extended-scandicus-climacus.md) and
[Accepted ADR 0024](../../adrs/0024-bounded-tuple-union-for-scandicus-and-climacus.md).
On 2026-11-13, after review of `34e7bb7`, the owner approved:

1. the Scandicus staircase as the initial profile;
2. `{none, final}` mora for four- and five-note groups;
3. the ADR 0023 amendment.

See [owner decisions](#owner-decisions-2026-11-13) and
[owner acceptance](#owner-acceptance-2026-11-13).

## What is implemented

- `scandicus` and `climacus` accept three-, four- or five-note strictly
  monotonic tuples (`MonotonicNotes`, built by `monotonicNotes`). No stored
  count; names derive from the length.
- Entry variants `scandicus-4/5` and `climacus-4/5` behind two new
  `NeumeFamilyMenu` split controls. Primaries always arm the ordinary
  three-note figure.
- Shared five-ID allocation covers every insertion path.
- `mapNeumeNotes` rebuilds tuples in every command and removes the old
  fallback branches that would have silently truncated a longer group to
  three notes.
- Count-aware form and mora eligibility: no forms on longer groups, and
  exactly none or final note for their mora. The three-note matrices are
  unchanged.
- Deletion keeps the family from five to four and from four to three. Pes
  subtripunctis deletion that leaves four strictly descending notes becomes a
  four-note Climacus (ADR 0023 amendment).
- Engraving:
  - Climacus extends the shared diamond tail.
  - Scandicus uses the Mocquereau Fig. 34 staircase (approved initial profile).
  - Three-note output is byte-identical.
- Strict native v8; exact v1–v7 readers reject longer instances of the old
  kinds.

## Reference evidence

All crops are actual scans or actual Gregorio output; no notation is redrawn.

| Source                                                                                               | File                                  | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mocquereau, _A Study of Gregorian Musical Rhythm_, printed p. 152 (PDF p. 154), Fig. 34, 600dpi      | `mocquereau-p152-fig34.png`           | Note b: "The scandicus and the climacus can be made up of four, five, or even more notes." **Scandicus, 4 notes** (line 2, space, line 3, line 4 = +1 +1 +2): Pes (stacked, joined) then a Pes one column right whose upper note is a skip above, carrying the right stem; elements touch only at a corner. **Scandicus, 5 notes** (+1 +1 +1 +2): Pes, then a single Punctum, then Pes, as a staircase. **Climacus, 4 and 5 notes**: virga then three/four detached descending diamonds; wider gaps on skips.                                                                                                                          |
| Same, Fig. 32 (three-note Scandicus forms)                                                           | `mocquereau-p152-fig32-scandicus.png` | Three-note alternatives (Punctum + Pes; Pes + virga-like upper; Punctum + Pes with skip). The existing approved three-note recipes are unchanged by this stage.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Sister Demetria, _Basic Gregorian Chant_ (1960), p. 40                                               | `demetria-p40-climacus.png`           | "The Climacus is a neume of three (or more) descending notes"; printed four-note Climacus "La-sol-fa-mi" (virga + three diamonds), no mora. Ex. 38 on the same page ends with a four-note Climacus carrying an ictus under an inner diamond and no mora; the dotted punctum after it is a separate neume.                                                                                                                                                                                                                                                                                                                              |
| _Liber Usualis_ (1961), p. xxj, "Compound neums" table                                               | (not cropped)                         | Lists Pes subbipunctis, Torculus resupinus, Scandicus flexus, Porrectus flexus, Salicus flexus, Climacus resupinus. No four/five-note Scandicus or Climacus specimen in the table.                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Gregorio 6.0.0 / Greciliae, `partition.gabc`                                                         | `gregorio-partition.png`              | Gregorio's own grouping of plain ascending GABC: `fgh` is Punctum + Pes (matches the editor's three-note form); `fghj` is Punctum + Pes + Punctum; `efghj` is Punctum + Pes + Pes. **This differs from Mocquereau's printed staircase** and is parser behavior, not evidence of a printed convention (the plan's warning).                                                                                                                                                                                                                                                                                                             |
| Gregorio, `staircase-and-mora.gabc`                                                                  | `gregorio-staircase-and-mora.png`     | a/d: Mocquereau's staircase forced with `!` joins (`fg!hj`, `ef!g!hj`). b/e: final mora; c/f: final-two. g–l: Climacus `iHGF`, `kJIHG` unmarked, final mora, final-two. m/n: episemata.                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Gregorio, `marked.gabc`                                                                              | `gregorio-marked.png`                 | Marked counterparts of the editor's marked specimens: `fg!hj.` (4-note Scandicus, final mora), `ef!g'!hj.` (5-note, final mora, vertical episema on note 3), `jIHG.` (4-note Climacus, final mora), `kJ_IHG.` (5-note, final mora, horizontal episema on note 2).                                                                                                                                                                                                                                                                                                                                                                      |
| Editor, Chromium 1440px, final revision (`browser-check.mjs` `engraving-1440.png`, marked specimens) | `editor-marked.png`                   | The same four marked groups at identical pitches (C clef line 4): `s4-mora`, `s5-mora` (vertical episema on note 3), `c4-mora`, `c5-mora` (horizontal episema on note 2), each with a final mora. **Qualitative** match with `gregorio-marked.png`: one dot per group, right of the final Scandicus head (in the space above a line note) and trailing the last Climacus diamond. Editor Climacus dots sit in the final note's row or the space below, as for three-note Climacus and Pes subpunctis, while Gregorio places them slightly lower and right. Episema glyph shapes and offsets differ. No measured comparison is claimed. |
| Editor, Chromium 1440px (`browser-check.mjs` `engraving-1440.png`)                                   | `editor-engraving.png`                | Three-note ordinary and quilismatic Scandicus, both Fig. 34 contours, stepwise/skip/mixed four- and five-note Scandicus, Demetria's four-note Climacus, skip/mixed Climacus, signs on every family, a B-flat on a later constituent, lyrics and wrapping.                                                                                                                                                                                                                                                                                                                                                                              |

Reproduce the Gregorio images by compiling both `.gabc` files with `gregorio`,
then running `lualatex` twice on a wrapper like
`../pes-subpunctis/comparison.tex` (staff size 24). The GregorioTeX tree used
was the Stage 8C/8D extract
(`TEXMFHOME=/tmp/chant-custos-tex/usr/share/texlive/texmf-dist`).

**Repertoire search.** No printed chant specimen with a four- or five-note
Scandicus was located in the sources examined in this session (Mocquereau
p. 152, Liber p. xxj, Demetria pp. 39–40). Demetria's four-note Climacus is an
exercise specimen. Kyrie XI and the Requiem Gradual were not re-examined for
these figures, and no claim is made about any full chant.

### Engraving decision (approved 2026-11-13)

- **Climacus (unambiguous):** virga + one detached diamond per later note,
  reusing the approved helpers. Mocquereau and Demetria both print this. The
  editor's first three heads are byte-identical to the three-note Climacus.
- **Scandicus (approved initial deterministic profile):** the only printed
  construction found is Mocquereau's staircase, one figure per count: four
  notes = Pes + Pes, five notes = Pes + Punctum + Pes. The editor reuses the
  approved Podatus and Punctum in successive 12-unit columns.
  - It is not a chain of three-note Scandicus glyphs, adds no connector, and
    implies no salicus, oriscus, quilisma, liquescence or new rhythm.
  - Applying this grouping to every other interval combination is the
    **chosen initial engraving profile**, not a claim that all historical
    extended Scandicus figures use this construction. Fig. 34 shows only its
    two contours.
  - Gregorio's default partition (Punctum first) remains a documented
    alternative, not the selected profile.

  Comparison is **qualitative**; no measured typographic match is claimed.

## Mora gate

Approved 2026-11-13: **none or final note** for four- and five-note Scandicus
and Climacus; three-note groups keep none/final/final-two unchanged.

| Family / length | Pattern   | Direct printed evidence                            | Analogy                                                                                                                          | Gregorio                                                                                                                                                                                                      | Decision |
| --------------- | --------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Climacus 4/5    | None      | Demetria p. 40 (both examples), Mocquereau Fig. 34 | –                                                                                                                                | –                                                                                                                                                                                                             | Allow    |
| Climacus 4/5    | Final     | **None found**                                     | Same descending-diamond tail and final-dot placement as the owner-approved Pes subpunctis final mora (Mocquereau Fig. 37 no. 21) | `iHGF.`, `kJIHG.`: one dot right of the last diamond in its row; unambiguous                                                                                                                                  | Allow    |
| Climacus 4/5    | Final two | None found                                         | Pes subpunctis final-two was deferred for the same tail                                                                          | `iHG.F.`, `kJIH.G.`: the upper dot sits inside the descending stagger, between the last two diamonds; ownership less clear                                                                                    | Defer    |
| Scandicus 4/5   | None      | Mocquereau Fig. 34                                 | –                                                                                                                                | –                                                                                                                                                                                                             | Allow    |
| Scandicus 4/5   | Final     | **None found**                                     | The final element is an approved Podatus; Podatus "second note" is an established pattern                                        | `fg!hj.`, `ef!g!hj.`: one dot right of the top note; unambiguous                                                                                                                                              | Allow    |
| Scandicus 4/5   | Final two | None found                                         | The final two notes are exactly the final Podatus; Podatus "both" (auctum duplex) is established                                 | `fg!h.j.`, `ef!g!h.j.`: stacked pair right of the final Pes, clear in Gregorio. Plain GABC `fgh.i.` (Gregorio's own partition) instead puts the lower dot between elements, so the result depends on grouping | Defer    |
| Either          | Earlier   | None                                               | –                                                                                                                                | Not investigated                                                                                                                                                                                              | Defer    |

**Approved matrix:** none or final note for both families and both lengths.
The final note is the last note of the actual tuple. The mark stays on that
stable note ID when earlier notes are deleted (5→4→3, and on to the
established Podatus/Clivis "second note"). It is removed, never transferred,
when its note is deleted. Final-two and earlier-note patterns are deferred.

**Evidence, stated accurately:** no direct printed example of a final mora on
a four- or five-note Scandicus or Climacus was found. The policy rests on two
things:

- analogy with the existing Podatus "second note" and the descending-diamond
  final mora (the approved Pes subpunctis final mora, Mocquereau Fig. 37
  no. 21);
- unambiguous Gregorio rendering of the same marked groups
  (`gregorio-marked.png`).

## ADR 0023 amendment (approved 2026-11-13)

Deleting one Pes subtripunctis constituent normalizes to a four-note Climacus
whenever the actual survivors strictly descend and every surviving authored
modifier is valid there. The result is decided from the surviving contour, not
from the deleted index:

- **First-note deletion:** `[2,5,4,3,2]` loses `n0` and becomes a four-note
  Climacus.
- **Apex deletion:** `[4,5,3,2,1]` becomes a four-note Climacus, while
  `[3,5,4,2,1]` still rises and stays a Pes subpunctis.
- **Equal adjacent survivors** (`[4,5,4,3,2]` minus its apex) remain rejected,
  with the announcement "… such as two equal adjacent pitches, or a mark the
  resulting neume does not allow".

The neume ID, survivor objects and order, horizontal/vertical episemata, a
final mora (now legal on the four-note Climacus), B ownership and placement,
lyric anchors and divisions are preserved. A surviving mark that the Climacus
does not allow rejects the deletion. No other normalization rule is
broadened.

## Three-note preservation (measured)

`three-note-baseline.mjs` (committed) creates a detached temporary worktree
for a baseline commit (default `a2111bf`, Stage 9B-1 master). It runs the same
temporary Vitest dump there and in the working tree, then compares the
results. Both trees use this checkout's `node_modules`, and nothing is left
behind. The dump records SHA-256 hashes of the full `buildNeumeGeometry` JSON
for:

- Scandicus (ordinary and with quilisma) and Climacus;
- first pitch −4..8 and both intervals 1–4;
- every mora scope (none/final/final-two) and all 8 × 8 horizontal × vertical
  episema masks.

That is **119,808 cases**. Run it with:

```sh
node docs/verification/extended-scandicus-climacus/three-note-baseline.mjs
```

Results, all byte-identical with zero exceptions and the same file SHA-256
`991e50b6bc1c9912686015bf2f2167c63e1e4e5f38829cf14ac982cd01696600`:

- at `34e7bb7`, against the same dump run by hand;
- after the owner-approved mora and normalization changes, run with the
  committed script.

The three-note recipes and dispatch are untouched; the new recipe is selected
only for length > 3.

## Actual verification

### Final revision (after the owner decisions)

Repository gate on the final revision: `npm run format:check`,
`npm run lint`, `npm test` (87 files, 1,894 tests) and `npm run build`
passed. Pure and exhaustive geometry tests include 20,992 marked geometries
(every episema mask × final mora on/off for 17 contours).

`three-note-baseline.mjs` now stores an explicit `ok`/`throw` marker beside
each case hash and rejects unmarked lines. The rerun reported:

- 119,808 cases in both trees;
- **0 exceptions** in the `a2111bf` baseline and **0** in the current tree;
- **identical** output (file SHA-256
  `63340a051c82687e8c0a327bf56955641de727bfd0cb12a842301260116841dc`; this
  differs from the earlier `991e50b6…` only because the dump lines now carry
  the marker).

Browsers: headless Chromium 157 (CDP, 9260) and Firefox 146 (BiDi, 9261),
fresh disposable profiles, production `vite preview` of the final build on
127.0.0.1:4177. One lane per browser ran in parallel; within each lane the
drivers ran sequentially with per-run logs and a 10-minute hard kill. Every
log ends in its driver's success report, with no assertion errors:

| Driver (preview, 1440px and 320px)          | Chromium | Firefox |
| ------------------------------------------- | -------- | ------- |
| `extended-scandicus-climacus/browser-check` | pass     | pass    |
| `pes-subpunctis/browser-check`              | pass     | pass    |
| `note-modifiers/browser-check`              | pass     | pass    |
| `local-persistence/browser-check`           | pass     | pass    |
| `b-accidentals/browser-check`               | pass     | pass    |
| `b-accidentals/acceptance-browser-check`    | pass     | pass    |
| `repeated-note-neumes/browser-check`        | pass     | pass    |
| `note-shapes/browser-check`                 | pass     | pass    |
| `bundled-example/browser-check`             | pass     | pass    |
| `vertical-episemata/browser-check`          | pass     | pass    |
| `vertical-episemata/context-browser-check`  | pass     | pass    |

On the final revision the Stage 9B-2 driver additionally verifies:

- **Mora controls:** Mora scope offers exactly None and Final note (enabled)
  on longer groups.
- **Marked edits on a five-note Climacus:** a Final note scope edit; the mark
  is kept on `c5-4` when `c5-1` is deleted (5→4), and removed rather than
  transferred when `c5-4` is deleted. Both include undo/redo. Movement keeps
  the mark on its note.
- **Four-note Scandicus:** a Final note mora persists across reload (v8).
- **Pes-to-Climacus normalization:**
  - marked first-note deletion: final mora, episemata, B ownership and the
    lyric anchor are preserved, the count-aware label is correct, and v8
    reload works, with undo/redo;
  - unmarked apex deletion;
  - equal-pitch apex deletion is rejected with the "two equal adjacent
    pitches" announcement.

The Stage 9B-1 driver now checks that deleting the first note of
`[6,7,6,4,3]` gives a four-note Climacus keeping IDs and the ictus marks
(with undo), and that apex deletion leaving `[6,6,4,3]` is rejected. Its
legacy v6 rejection check is intentionally kept. Comment and description
wording was updated after these runs; driver logic was not changed.

The dev-server `clefs`, `mid-score-clefs` and `divisions` drivers were not
re-run on the final revision. Their results are from `34e7bb7` (below), and
the code changed since then does not touch clef or division paths.

### Firefox mid-score-clefs investigation

Branch and master `a2111bf` were each served by their own dev server
(5180/5181) to one fresh headless Firefox 146 (BiDi), running alternating,
otherwise identical copies of the driver. The copies added a diagnostic dump
at line 1032. The results: **7 runs, all passed** (branch 4, master 3). The
investigation was stopped early at the owner's request, before the planned 16
runs.

The failure was not reproduced on either tree, so it remains **intermittent
and unresolved**: not proven pre-existing and not fixed. It did not recur
during final verification (that driver was not part of the final run). Observations:

- The Firefox path rounds pointer coordinates to whole CSS pixels
  (`Math.round`), while Chromium does not. At 150% zoom that can move a click
  relative to the hovered point.
- The one failure came first after a 22-run batch in the same long-lived
  Firefox process.

Both suggest a timing or coordinate effect rather than Stage 9B-2 code, but
this is **not established**. A regression is unlikely given 0/4 branch
failures, but it is not ruled out.

### Initial run at `34e7bb7` (before owner decisions)

Repository gate: `npm run format:check`, `npm run lint`, `npm test` (87
files, 1,893 tests) and `npm run build` passed.

Environment:

- headless Chromium 157 (CDP, port 9260) and Firefox 146 (BiDi, port 9261),
  each with a disposable profile;
- the production `vite preview` of the same build on 127.0.0.1:4177;
- drivers run sequentially with per-run logs and a 10-minute hard kill.

Every log ends in its driver's success report:

| Driver (preview)                            | Chromium | Firefox |
| ------------------------------------------- | -------- | ------- |
| `extended-scandicus-climacus/browser-check` | pass     | pass    |
| `pes-subpunctis/browser-check`              | pass     | pass    |
| `repeated-note-neumes/browser-check`        | pass     | pass    |
| `b-accidentals/browser-check`               | pass     | pass    |
| `b-accidentals/acceptance-browser-check`    | pass     | pass    |
| `bundled-example/browser-check`             | pass     | pass    |
| `local-persistence/browser-check`           | pass     | pass    |
| `note-modifiers/browser-check`              | pass     | pass    |
| `note-shapes/browser-check`                 | pass     | pass    |
| `vertical-episemata/browser-check`          | pass     | pass    |
| `vertical-episemata/context-browser-check`  | pass     | pass    |

The clef and division drivers ran on a dev server on 127.0.0.1:5180, using
port-substituted copies (9230→9260, 5173→5180) that are otherwise unedited:

| Driver (dev server) | Chromium | Firefox                             |
| ------------------- | -------- | ----------------------------------- |
| `clefs`             | pass     | n/a (CDP-only driver)               |
| `mid-score-clefs`   | pass     | 1 failure, then 2 passes (see note) |
| `divisions`         | pass     | pass                                |

Note: the first Firefox `mid-score-clefs` run failed one assertion (no clef
inserted by a pointer click at 150% CSS zoom; line 1032). Two unchanged
reruns passed. See the
[investigation](#firefox-mid-score-clefs-investigation).

Existing driver changes: only the current-version assertions and
future-version probes were bumped by one (7→8, 8→9), as Stage 9B-1 did.

At this stage the Stage 9B-2 driver exercised:

- **Menus:** both split menus open, ArrowDown, Escape back to the chevron,
  Tab dismissal, aria-expanded/checked and the active-variant name; menus stay
  inside the viewport at 1440px and 320px.
- **Primary reset:** the primary re-arms the ordinary figure with the menu
  open.
- **Cross-menu switching:** around all four families, with at most one menu
  open (by keyboard where a wrapped menu covers a chevron).
- **Dismissal:** a score click only dismisses, then I and T work.
- **Placement:** exact ghost ink (2/3 Scandicus elements, 4/5 Climacus parts)
  and repeated one-click placement of all four variants with distinct IDs;
  T/I recall; keyboard End/Home/ArrowDown/Enter selection.
- **Quilisma:** the ordinary quilismatic Scandicus is unchanged, and the
  primary resets it.
- **Persistence:** v8 reload, export and import; a v7 file containing a
  four-note Scandicus is rejected.
- **Hit ownership:** the centre of every constituent of four- and five-note
  groups and of a quilismatic three-note group is owned by that note.
- **Labels and controls:** count-aware note labels; None-only Mora and a
  disabled Form select on longer groups, with the three-note matrix and
  quilisma intact.
- **Marks:** episemata; a B on a later Climacus constituent.
- **Moves:** rejected moves announce the strict-direction rule; a valid move;
  whole-group transpose.
- **Deletion:** 5→4→3→2 with undo/redo; Climacus 5→4.
- **Clef-boundary Insert:** five-note insertion through Insert before/after
  for both families.
- **Specimens:** wrapping without horizontal overflow, with one toolbar Tab
  stop.

## Not performed

- Foreground owner interaction in Chromium and Firefox.
- Actual screen-reader testing of the new menus, count-aware labels, the
  disabled Form/Mora controls and the rejection messages.
- A measured typographic comparison with the printed sources.
- `lyric-anchors` / `lyric-move` (pre-existing failures, separate maintenance).

## Owner decisions (2026-11-13)

All three gates were approved after review of `34e7bb7`:

1. **Extended Scandicus engraving:** the Mocquereau Fig. 34 staircase as the
   initial deterministic profile.
2. **Mora:** `{none, final}` for four- and five-note Scandicus and Climacus;
   final-two and earlier-note patterns deferred.
3. **ADR 0023 amendment:** Pes subtripunctis deletion leaving four strictly
   descending notes normalizes to a four-note Climacus.

ADR 0024 is Accepted and ADR 0023 records the amendment.

## Owner acceptance (2026-11-13)

The owner accepted the final review of PR #76 at `e859f3b`. Acceptance rests on the automated verification at the verified
implementation revision `e859f3b`: repository checks, unit and exhaustive
geometry tests, the 119,808-case three-note comparison, and headless
Chromium/Firefox preview drivers at 1440px and 320px. It also rests on
qualitative historical comparisons. The dev-server clef, mid-score-clef and
division drivers were last run at `34e7bb7`. One Firefox `mid-score-clefs`
failure there remains intermittent and unresolved. Foreground owner
interaction, actual screen-reader testing and a measured typographic
comparison were not performed.

Follow-up work, separate from this stage:

- the next planned maintenance before Stage 9B-3: lyric verification repair,
  then browser verification automation and development efficiency;
- neume ledger lines.

## Remaining limitations

- Neume ledger lines remain absent for every kind (existing limitation), which
  affects the outer notes of long groups far off the staff. This is recorded
  as separate follow-up work in the [roadmap](../../roadmap.md).
- Final-two and earlier-note morae on longer groups are deferred.
- No lengths beyond five, no other compound directions, no authored forms on
  longer groups, no intra-syllable fusion, GABC interchange or playback.
- Native v8: older builds cannot read v8 files, including files without longer
  groups.

## Crowded five-note Scandicus repair

Status: **completed and owner-accepted (2026-11-14)** after final review of
[PR #81](https://github.com/OceanOSdev/gregorian-chant-editor/pull/81) at
`eb49c99`. No further implementation changes requested. Hosted CI
[run 43569176058](https://github.com/OceanOSdev/gregorian-chant-editor/actions/runs/43569176058)
passed all four checks (Format, Lint, Test and Build) on that committed
revision. The local evidence below was collected before the implementation
commit, at `474fdd5` with dirty implementation/tests; owner acceptance and
hosted CI do not change that evidence's revision or scope.

2026-11-14, handoff branch `fix/five-note-scandicus-episema-placement`,
base `15ca4ca`, verification at `474fdd5` plus dirty implementation/tests.
The two supplied contours `[-2,-1,0,2,3]` and `[1,3,4,6,9]` reproduced
`No local vertical episema placement` before the repair. The existing
ADR 0025 left-side fallback now also applies to five-note Scandicus, only
after ordinary candidates fail. Candidate order, collision/column ownership,
modifier semantics, native v9 and shared left-edge normalization are unchanged.

The focused comparison script `five-note-baseline.mjs` recovers the same 18
failing contours using steps 1–3 and starts −2, 0, 1, 3, 6. It then compares
all 32 horizontal × 32 vertical masks and both mora scopes on those contours
plus `[2,3,4,5,6]`, `[1,2,3,4,6]`, `[-2,0,1,4,5]`, `[4,5,7,8,10]`.
Of **45,056 cases**, the base threw **4,608** times; the repaired tree threw
**zero** times. All **40,448** previously successful serialized geometries
were identical. This extends the historical 72-exception subset without
repeating the legacy all-kind comparison or the multimillion-case probe.
It is not exhaustive outside these bounds.

Focused geometry tests exercise both supplied contours with every mark mask,
including single/all vertical marks and final mora on/off, sign counts,
per-note ownership, collision bounds, translated silhouettes and advance.
The existing left-overhang layout suite now covers five-note Scandicus too:
normal/compact actual ink gaps, lyric shifts, prefix accidental clearance,
first-system origin and wrapped-system boundary placement.

Verification (Node 24.12.0):

- Initial focused tests: 76 passed; final wrapped-boundary suite: 33 passed.
- Standard gate: formatting, lint, 89 test files / 1,994 tests, production
  build and diff whitespace checks passed. Two boundary tests were added
  afterwards and checked with the focused suite and TypeScript/build again.
- `npm run verify:browser -- --driver extended-scandicus-climacus --browser both -j 2`:
  Chromium 157.0.8103.38 passed in 61.6s, Firefox 146.0 passed in 69.9s,
  total 70.6s. Run: `.verification-runs/run-2026-11-14T06-58-11-370Z-7GMBgT`.
  Both transports retain prior coverage and add actual modifier-control
  authoring of the formerly throwing tick, exact stable notes/marks,
  visible tick, undo/redo and native v9 reload at 1440px and 320px.
  Screenshots `crowded-five-note-{1440,320}.png` are in each job's driver
  output directory. The initial sandboxed run failed during server setup;
  the successful run used local-server permissions.

No comprehensive matrix, performance benchmark or unrelated driver was run.
Stage 9C remains next; absent neume ledger lines, extreme-pitch vertical
layout limits and the unrelated Firefox mid-score-clefs intermittency remain.

The owner-acceptance closeout changes documentation only; formatting, diff
and applicable link checks were performed, with no additional test, browser,
compatibility or benchmark runs.

## Playwright migration (M2.8)

Status: **accepted and retired.** The owner approved this crosswalk and its
removals on 2026-11-30; the driver was removed from the runner manifest and
deleted. Under the [M2 plan](../../plans/playwright-m2-migration.md), each scenario in
`browser-check.mjs` maps to a test in
[`tests/e2e/extended-scandicus-climacus.spec.ts`](../../../tests/e2e/extended-scandicus-climacus.spec.ts),
to Vitest, or to a justified removal. The spec runs on the production preview
in Chromium and Firefox, and every test runs at 1440px and 320px (1100px
high), as the driver did. It uses the M2.7 helpers in
[`tests/e2e/helpers/palette.ts`](../../../tests/e2e/helpers/palette.ts).

**Issue #123 (M2.4) incorporated, not duplicated.** M2.4 added two
reproduction tests to this same spec file; the port replaces them rather than
adding beside them:

- M2.4 "each extended variant chosen from its menu previews its ink and places
  its exact contour" becomes **X2**. X2 keeps the M2.4 tall 60-Punctum score
  (more than one system), so the scenario that exposed the fixed hover point
  still runs, and adds the driver's repeated placement, fresh IDs, version,
  T/I recall and primary reset.
- M2.4 "Quilisma figure Scandicus arms, previews and places a quilismatic
  Scandicus" becomes **X3**, on the same tall score, with the driver's primary
  reset added.
- The M2.4 local `visibleStaffPoint` helper is the M2.7 `staffPoint` helper
  (same computation, extracted in M2.7). `placeAt` asserts that the score, not
  the sticky tools, is the hit target before every placement, and the
  dismissal click in X1 asserts it too. Negative control N9 (below) shows that
  restoring the legacy hover makes X2 and X3 fail on that precondition.

Spec tests (each "at 1440px" and "at 320px"):

- **X1** "the Scandicus and Climacus menus browse, dismiss, reset to the
  primary and switch among four family menus; a dismissal-only score click
  leaves I and T working"
- **X2** "on a tall multi-system score each extended variant previews its ink,
  places its exact contour twice with fresh IDs, stays armed and is recalled
  by I and T"
- **X3** "on a tall multi-system score the Quilisma figure places the ordinary
  quilismatic Scandicus and the primary resets to the default form"
- **X4** "keyboard-only variant choice inserts with I; refresh, Export and
  Import keep the bytes; a version-7 file with a longer group is rejected"
- **X5** "constituents own their pointer targets; longer groups offer exactly
  None and Final note with no form; marks, rejected and valid moves,
  transposition and deletion keep IDs with history"
- **X6** "a vertical episema authored on the crowded five-note Scandicus is
  drawn, undone, redone and kept across a refresh"
- **X7** "deleting a Pes subtripunctis note that leaves four descending notes
  makes a four-note Climacus that keeps marks, B, lyrics and labels across a
  refresh; equal survivors are rejected"
- **X8** "the clef-boundary Insert controls insert five-note groups before and
  after the clef with fresh IDs"
- **X9** "engraved specimens keep every group whole across systems in a
  contained page with one palette Tab stop"

| #   | Legacy scenario (lines)                                                                                                                                                                                                                                                                                 | Coverage                                                                                                                                                                                                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Hydrate a v8 file through the cache: loading writes nothing and the score shows the fixture's title, not a fallback (226–238, 377–386)                                                                                                                                                                  | Every test, through the `hydrate` helper (the same two assertions). X2 and X3 hydrate the M2.4 tall v10 score instead.                                                                                                                                                                                                                                             |
| 2   | Each family: the chevron opens one menu, `aria-expanded`, focus on the ordinary item, ArrowDown twice to the 4- and 5-note items, menu inside the viewport; Escape restores chevron focus, closes, writes nothing and arms nothing (388–421)                                                            | X1, for both families.                                                                                                                                                                                                                                                                                                                                             |
| 3   | Choose the 5-note variant by pointer; no primary pressed; the chevron's name says "active … (5 notes)"; menu screenshot (422–428)                                                                                                                                                                       | X1. The screenshot is removal A.                                                                                                                                                                                                                                                                                                                                   |
| 4   | Primary with the menu open: the 5-note item is `aria-checked`; the menu closes, the ordinary figure is armed and pressed, focus stays on the primary, nothing is written (429–442)                                                                                                                      | X1.                                                                                                                                                                                                                                                                                                                                                                |
| 5   | Tab out of the open menu closes it without writing (443–447)                                                                                                                                                                                                                                            | X1.                                                                                                                                                                                                                                                                                                                                                                |
| 6   | Switching around Punctum, Podatus, Scandicus and Climacus never leaves two menus open; where an open menu covers the next chevron, Escape and the keyboard switch instead (449–472)                                                                                                                     | X1, same exposure rule. At 1440px every hop is by pointer; at 320px three hops use the keyboard and Climacus → Punctum uses the pointer, in both browsers (checked during the port).                                                                                                                                                                               |
| 7   | A score click with the 5-note menu open only dismisses: no write, no menu, chevron focused; I inserts a 5-note group; T focuses the chevron; Undo empties the score (473–492)                                                                                                                           | X1. The click is at a visible staff point asserted to be on the score (removal F). Adds: the variant stays armed after the dismissal.                                                                                                                                                                                                                              |
| 8   | Each of the four variants: ghost path count (2, 3, 4, 5); two placements at the entry pitch and one higher; exact stepwise contours; fresh IDs; v10; the variant stays armed (493–523)                                                                                                                  | X2, on the tall score. Stronger: each placement must add exactly one neume, and the committed ink must have the ghost's size and vertical position (fill geometry in score units, the M2.7 check).                                                                                                                                                                 |
| 9   | Select; focus the first note; T focuses the chevron without arming; I inserts exactly one group of the remembered count; the primary resets to the ordinary figure (524–538)                                                                                                                            | X2. The note is selected with a native click (removal E).                                                                                                                                                                                                                                                                                                          |
| 10  | Keyboard only, each family: from the focused primary, Right Arrow, Enter, End (the compound figure), Home, ArrowDown, Enter choose the 4-note variant without writing; Escape leaves Select pressed; I inserts it (539–567)                                                                             | X4. Focusing the primary stays programmatic setup, as in the driver.                                                                                                                                                                                                                                                                                               |
| 11  | Quilisma figure → Scandicus presses Quilisma; placement at pitch 1 (**line 573, the #123 failure**) commits `[null, 'quilisma', null]`; the primary resets to the ordinary Scandicus (568–585)                                                                                                          | X3, on the tall score at a visible staff point (removal F). Stronger: the exact contour `[1, 2, 3]`, the ghost (one path) and its committed ink match, and Quilisma stays pressed after the commit (from M2.4).                                                                                                                                                    |
| 12  | Refresh keeps the bytes; Export (stubbed `createObjectURL`) equals them at v10; Import (stubbed `confirm`, synthetic file `change`) restores the document; a v7 copy is rejected and the cache is unchanged (586–605)                                                                                   | X4, with a real download, the native file chooser and the real confirmation (removal C). Adds: the refreshed page renders the groups and the rejection shows the Import alert. Vitest `extended-scandicus-climacus.test.ts` "%s round trips four and five notes and rejects them under every exact v1–v7 reader without touching cache bytes" covers every reader. |
| 13  | The centre of every constituent's pointer target in 4- and 5-note groups and the quilismatic Scandicus belongs to that note (606–642)                                                                                                                                                                   | X5 (`ownerAtCentre`).                                                                                                                                                                                                                                                                                                                                              |
| 14  | Pointer select `s5-3`; label "fourth note of five-note scandicus"; Mora scope offers exactly None and Final note, enabled; Form is disabled (643–674)                                                                                                                                                   | X5. Option labels are compared, which also fixes their values' order.                                                                                                                                                                                                                                                                                              |
| 15  | Vertical and horizontal episema on `s5-3` (675–676, 692–694)                                                                                                                                                                                                                                            | X5, with `selectOption` (removal E). Stronger: no other constituent carries an episema.                                                                                                                                                                                                                                                                            |
| 16  | `q-1`: the three-note matrix (none/final/final-two) and Form = quilisma remain (677–688)                                                                                                                                                                                                                | X5.                                                                                                                                                                                                                                                                                                                                                                |
| 17  | A flat on `c4-1` (staff position 5 is B) is owned by `c4-1` (689–698)                                                                                                                                                                                                                                   | X5.                                                                                                                                                                                                                                                                                                                                                                |
| 18  | ArrowUp on `s5-2` and on `c4-1` is rejected unchanged and announced ("… must be strictly higher/lower") (699–713)                                                                                                                                                                                       | X5.                                                                                                                                                                                                                                                                                                                                                                |
| 19  | ArrowUp on `s5-4` moves it to 7; Undo restores (714–719)                                                                                                                                                                                                                                                | X5. Stronger: the moved note keeps its ID and gains no field.                                                                                                                                                                                                                                                                                                      |
| 20  | Shift+Enter on `c5-0`, ArrowDown transposes all five notes; Undo restores (720–730)                                                                                                                                                                                                                     | X5.                                                                                                                                                                                                                                                                                                                                                                |
| 21  | Delete `s5-0`, `s5-4`, `s5-2`: Scandicus 5 → 4 (IDs, mark kept) → 3 → Podatus; Undo ×3; Redo; Climacus `c5-3` deletion keeps the family and IDs; Undo (731–765)                                                                                                                                         | X5.                                                                                                                                                                                                                                                                                                                                                                |
| 22  | Final-note mora on `c5`: kept on `c5-4` when `c5-1` is deleted, Undo/Redo exact; removed, not transferred, when `c5-4` is deleted (766–802)                                                                                                                                                             | X5.                                                                                                                                                                                                                                                                                                                                                                |
| 23  | Moving the marked note keeps the mark on it (803–819)                                                                                                                                                                                                                                                   | X5.                                                                                                                                                                                                                                                                                                                                                                |
| 24  | Final note on `s4`; v10; a refresh keeps the bytes and document (820–831)                                                                                                                                                                                                                               | X5 (byte equality implies document equality).                                                                                                                                                                                                                                                                                                                      |
| 25  | Interaction screenshot (832)                                                                                                                                                                                                                                                                            | Removal A.                                                                                                                                                                                                                                                                                                                                                         |
| 26  | Crowded `[-2,-1,0,2,3]` Scandicus: author a vertical episema on note 2 through the control; only that note changes; the tick renders with height 7; Undo/Redo; refresh keeps it (833–872)                                                                                                               | X6. Kept the rendered tick height (7 score units, shared geometry). Stronger: Undo removes the tick and the refreshed page renders it with the same bytes. Screenshot: removal A.                                                                                                                                                                                  |
| 27  | ADR 0023 amendment: marked first-note deletion of `pf` → four-note Climacus keeping marks, B ownership, syllables and the count-aware label; v10 refresh keeps the bytes; a refresh resets history; Undo/Redo; unmarked apex deletion of `pa`; equal survivors of `pe` rejected and announced (873–955) | X7. "A refresh resets history" is asserted as Undo being disabled after the refresh (the driver pressed Undo and saw no change). Undo/Redo run before the refresh instead of after rehydrating. Screenshot: removal A.                                                                                                                                             |
| 28  | Clef-boundary Insert before/after for the five-note variants: one new five-note group of the family, fresh IDs, clef anchor before/after (956–1011)                                                                                                                                                     | X8, with native clicks on the clef and the Insert button (the driver clicked the button by script, removal C).                                                                                                                                                                                                                                                     |
| 29  | Specimens (Fig. 34, Demetria p. 40, skips, marks, morae, a B, lyrics, 12 wrapping groups): screenshot; no horizontal overflow; one palette Tab stop; 31 Scandicus/Climacus groups, each whole (3+ notes, width > 0, height < 200); more than one system (1012–1110)                                     | X9. Stronger: each group has 3–5 rendered notes. The screenshot is removal A.                                                                                                                                                                                                                                                                                      |
| 30  | M2.4 reproduction tests (both widths)                                                                                                                                                                                                                                                                   | X2 and X3, as described above. M2.4's `data-active-variant` and `data-tool` reads become the chevron's accessible name and the pressed tool's name (removal H).                                                                                                                                                                                                    |

### Removals and replacements (approved)

These are the M2.7 removals, applied the same way, plus H:

- **A. Review screenshots and SVG/CSS snapshots** were written to a temporary
  directory and never asserted. The committed review images in this record
  stay as historical evidence.
- **C. Stubs** (`URL.createObjectURL`, anchor `click`, `window.confirm`, a
  synthetic file-input `change`, programmatic Export and Insert clicks)
  become Playwright's download, file chooser and dialog APIs and native
  clicks.
- **D. The CDP/BiDi transport, key synthesis and fixed 100 ms pauses** become
  native Playwright input and web-first assertions.
- **E. Programmatic note focus plus Enter, and programmatic select changes,**
  become a native click on the note's pointer target and `selectOption`.
- **F. The fixed hover point** (score x = 300 after centring the whole score)
  becomes `staffPoint`, which centres that score point in the window and
  asserts the score is the hit target. This is the issue #123 root cause; see
  the [investigation](../issue-123/README.md#extended-scandicus-and-climacus).
- **G. One long session per width** becomes nine independent tests per width.
  No scenario depended on earlier state except through the score, which each
  test now sets up.
- **H. Implementation attributes** (`data-active-variant`, `data-tool`,
  `.neume-palette [aria-pressed]`) become the chevron's accessible name
  ("… family variants, active …") and pressed buttons by role and name.

No assertion is dropped without a replacement. Pure logic stays in Vitest,
unchanged: `extended-scandicus-climacus.test.ts` (bounded tuples and
cardinality names, count-aware forms and mora, final mora through movement,
deletion, history and persistence, independent episemata, single-note moves
and whole-group transposition, 5 → 4 → 3 deletion, the ADR 0023 amendment, B
ownership, v8 round trip and v1–v7 rejection, entry variants at every
boundary, I/T recall and rejection announcements) and
`extended-scandicus-climacus-geometry.test.ts` (the Fig. 34 staircase, the
Climacus tail, ghost/committed geometry, whole groups across systems and
lyric anchors). The `three-note-baseline.mjs` and `five-note-baseline.mjs`
comparison scripts are not browser drivers and are unaffected.

### Results (M2.8, 2026-11-30)

These results cover both M2.8 specs; the liquescent record links here. Spec
commits `54c2d24` (port) and `bc04fe5` (two added liquescent checks), no
production changes since `5e7d726`. Linux x64, Node 24.12.0. Playwright
1.65.1 (Chromium `chromium-1255`, Firefox `firefox-1572`). The runner used
installed Chromium 157.0.8103.38 and Firefox 146.0.

| Check                                                                                                                                          | Result                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Legacy `npm run verify:browser -- --driver extended-scandicus-climacus,liquescent-notation --browser both -j 2`, at `54c2d24` and at `bc04fe5` | Both times: **`extended-scandicus-climacus` failed in Chromium (19.0 s) and Firefox (22.2–22.3 s)** with `AssertionError: ghost visible` in `placeAt` (line 312), called from line 573, the issue #123 failure. `liquescent-notation` passed: 33.4–33.5 s in Chromium, 38.3–38.4 s in Firefox. The unchanged legacy extended driver does **not** pass. |
| Legacy extended driver with the M2.4 diagnostic (not committed), at `54c2d24`                                                                  | Only `placeAt` changed temporarily, to centre the target system's top staff line instead of the whole score. The whole driver then **passed** in Chromium (61.6 s) and Firefox (69.8 s), including the later steps that the failure hides (contextual editing, normalization, clef Insert, specimens, persistence). The change was reverted.           |
| Both specs, `--repeat-each=10`, at `54c2d24` and at `bc04fe5` (32 tests per repeat)                                                            | 640 passed, 0 failed, 0 flaky, each time (4.8 min)                                                                                                                                                                                                                                                                                                     |
| `npm run test:e2e` at `bc04fe5`                                                                                                                | 431 passed, 1 skipped (the Chromium-only IME test in Firefox)                                                                                                                                                                                                                                                                                          |
| `format:check`, `lint`, `test` (118 files / 2,703 tests), `build`, `git diff --check`, `test:verify-runner` (28/28)                            | All passed (existing large-chunk build warning)                                                                                                                                                                                                                                                                                                        |

Negative controls: each changed one behaviour in a temporary detached
worktree at `54c2d24` and ran both specs in both browsers (64 tests). The
worktree was removed afterwards.

| Mutation                                                                                                 | Result (failing tests, of 64)                                                                                              |
| -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| N1. A rejected appearance edit also writes the polite live region (`editor-session.ts`)                  | 4: Q5 at both widths in both browsers (the live-duplicate check)                                                           |
| N2. The whole-neume toolbar no longer records its entry constituent (`ChantEditor.tsx`)                  | 4: Q6 ("Escape returns focus")                                                                                             |
| N3. Four- and five-note Scandicus and Climacus offer "Final two notes" (`mora.ts`)                       | 4: X5 (the exact None/Final note options)                                                                                  |
| N4. Liquescent figures are engraved with the ordinary geometry (`neumes/shared.ts`)                      | 8: Q1 (committed ink no longer matches the liquescent ghost) and Q3 (the width relations)                                  |
| N5. The Epiphonus upper note loses "liquescent" in its label (`note-accessible-label.ts`)                | 8: Q2 and Q3                                                                                                               |
| N6. The Pes subtripunctis to four-note Climacus candidate is removed (`neume.ts`)                        | 4: X7                                                                                                                      |
| N7. The placement ghost is drawn one staff line (12 units) low (`ScoreSvg.tsx`)                          | 12: X2, X3 and Q1 (the ghost-versus-committed ink check)                                                                   |
| N8. Exact v9 readers accept the liquescence field (`native-document.ts`)                                 | 4: Q7 (the v9 rejection)                                                                                                   |
| N9. Test side: `staffPoint` restores the legacy hover (centre the whole score, then use the fixed point) | 8: X2 and X3 at both widths, on "the score is the pointer target". The tall-score scenario still detects the #123 problem. |

### Retirement verification (M2.8, 2026-11-30)

Retirement commit `6fe702d` with a clean tree, in the same environment as
above. It includes the `@smoke` tag (`1970347`) and the eight-test CI minimum
(`4e1e6c1`).

| Check                                                                                 | Result                                                                                                                                          |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `format:check`, `lint`, `test` (118 files / 2,703 tests), `build`, `git diff --check` | All passed (existing large-chunk build warning)                                                                                                 |
| `npm run test:verify-runner`                                                          | 28/28 passed. `full` now has 30 runnable and 6 unsupported pairs.                                                                               |
| `npm run verify:browser -- --list`                                                    | 18 drivers; smoke = `vowel-alignment`, `audio-playback` (unchanged)                                                                             |
| Legacy smoke `--browser both`                                                         | `vowel-alignment` Chromium and `audio-playback` Chromium and Firefox passed; `vowel-alignment` Firefox reported unsupported (19.6 s wall clock) |
| `npm run test:e2e`                                                                    | 431 passed, 1 skipped (the Chromium-only IME test in Firefox)                                                                                   |
| The two M2.8 specs, `--repeat-each=10`                                                | 640 passed, 0 failed, 0 flaky (4.7 min)                                                                                                         |
| `@smoke` selection                                                                    | 8 tests per browser project (`--list`: 16). `npm run test:e2e:smoke -- --workers=2` (the hosted runner's default) gave 16/16 in 19.7 s.         |

No intermittent failure occurred in any of these runs; nothing was rerun.

### Browser-specific findings and test-design notes (M2.8)

1. No browser-specific skip or `test.fail()` was needed, and no product
   defect was found. Every result above is the same in Chromium and Firefox.
2. **Re-serialized bytes after Undo.** After I and Undo the empty score is
   saved again at v10, so the second family's dismissal check in X1 compares
   with the bytes read just before it, as the driver did ("An earlier undo
   may have re-serialized the same document"). This is not a write by the
   dismissal click.
3. **Ghost path counts** are exact in the port: 2/3/4/5 for the extended
   variants, 1 for the quilismatic Scandicus, and 1/2/1 for the Epiphonus,
   augmentative pes and Cephalicus. The drivers only required at least one
   path for the Quilisma and liquescent ghosts.
4. **Accessible labels.** Only the diminutive figures name a liquescent
   constituent ("upper liquescent note of epiphonus", "lower liquescent note
   of cephalicus"); the augmentative pes is "upper note of augmentative pes
   (Dominican)". This is an explicit branch in `note-accessible-label.ts`
   and matches the guide's examples; the spec records it as is.
5. **Width relations** compare client rectangles of the ink in the same
   browser. Firefox includes stroke in SVG client rectangles (M2.7 finding 1),
   which shifts both sides of each comparison alike; both browsers pass and
   N4 fails them.

### Hosted smoke test

Proposed at the review checkpoint and approved by the owner (below):
`tests/e2e/liquescent-notation.spec.ts` › "at 1440px" › "the Dominican Salve
Regina WIP hydrates unchanged and continues with "Ad te" …" (Q2). It covers
what the earlier seven did not: hydrating a real v9 file without a write, a
contextual Insert after a division, T and I with a remembered liquescent
variant, whole-neume movement and lyric entry, checked against exact saved
bytes. It reads no font metrics. With `--repeat-each=20 --workers=2` at
`bc04fe5`: 40 passed; Chromium 2.9–3.4 s (median 3.2 s), Firefox 5.0–5.5 s
(median 5.2 s). It is tagged `@smoke`, and the CI selection minimum rose from
seven to eight tests per browser project (see the
[testing guide](../../testing.md#e2e-smoke-playwright)).

### Owner decisions (2026-11-30)

1. Both M2.8 crosswalks and removals A–H and K are approved as described,
   including keeping the M2.4 tall-score scenarios as X2 and X3 and the N9
   control. The unchanged legacy driver's #123 failure stays recorded apart
   from the temporarily corrected diagnostic run.
2. The augmentative pes upper-note label ("upper note", not "upper
   liquescent note") is accepted as is: the figure keeps two full-pitch
   heads, while the Epiphonus ends in a reduced liquescent terminal. Recorded
   in the Q3 crosswalk row and the spec; no production change.
3. Q2 at 1440px is the eighth hosted `@smoke` test per browser. The job stays
   non-required with zero retries.
4. M2.8 stays one PR, with the test and crosswalk commits separate from the
   retirement.
