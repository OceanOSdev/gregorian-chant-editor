# Stage 8D historical placement gate — stopped

Date: 2026-11-11. This is an investigation record, not implementation or
engraving acceptance. The branch was fetched and checked out with a clean
working tree. No application code, native format, Accepted ADR or bundled
example was changed.

See the [final acceptance audit](acceptance.md) for the functional coverage map
and three representative visual review images.

## Owner resolution

The owner subsequently approved option 2, a narrow earlier-note placement
extension. [Accepted ADR 0021](../../adrs/0021-author-b-accidentals-at-neume-boundaries.md)
and the [Stage 8D plan](../../plans/stage-8d-b-accidentals.md) now authorize
implementation on this branch. The sign retains stable B-note ownership
but may be written above an eligible earlier note; invalidated placement
returns to the default before-owner-neume position. The historical gate
is resolved for this specimen, not waived. The remaining comparison
matrix, actual editor engraving and feature verification are recorded in the
[implementation and comparison record](implementation.md).
See also the [owner-review revisions](review-revisions.md) for corrected contracts,
regressions and current verification.
The original investigation, alternatives and baseline results below
describe the state at the stop.

## Verified printed placement

The plan requires comparing [Beata gens, GregoBase 1044](https://gregobase.selapa.net/chant.php?id=1044).
The relevant unexpected case is **o- of omnis**, later than the planned
natural cancellation within Domini. It is visible in the linked
[Graduale Romanum (1961), p. 366 scan](https://gregobase.selapa.net/sources/2/408.png).
The retained crop below comes from that actual scan, not GregoBase's generated
score image. It was cropped at `420x68+40+571` and enlarged four times.

![Printed omnis passage](beata-gens-printed-omnis.png)

Under C4, GABC `i` is B. The scan places the flat vertically over the last,
lowest descending diamond, before the following rising quilismatic group.
The next B is the subsequent separate virga. The groups between the printed
flat and that B contain no B. In the transcription, the relevant exact suffix is:

```text
jkjj'jvH'G/[-0.5]{ix}F0'gwh!iv_[oh:h]H~G~
```

The `{ix}` alteration is aligned over `F`, followed by `gwh` and then `iv`.
At C4 these pitches are F, G–A, then B. This is evidence of a written flat
placed earlier than the whole neume containing its first affected B. It is
not evidence against the owner-approved register-specific interpretation.
The full downloaded transcription is retained byte-for-byte as
[beata-gens-reference.gabc](beata-gens-reference.gabc), including its source and
transcriber headers. Its reuse follows GregoBase's
[CC0 transcription policy](https://gregobase.selapa.net/?page_id=2).
The scan crop is retained as a focused historical comparison excerpt; the
transcription's CC0 policy is not asserted to license the printed edition.

Downloaded source SHA-256:

```text
sources/2/408.png:
0a0cc2fd8fae11d3aec3902275d5d621e68103fcc1e2ef09c2666f9f704b232b
download.php?elem=1&format=gabc&id=1044:
5a9c865255fda1e5915344e06769b490ecbb2e3aeace568b22bb67ce9bf704b3
```

## Actual Gregorio probe

[placement-probe.gabc](placement-probe.gabc) copies the entire o-/mnis fragment;
only the title and surrounding score were replaced. Its
[TeX wrapper](placement-probe.tex) sets staff size 24 and suppresses an initial.
Gregorio 6.0.0 compiled the input successfully. LuaHBTeX 1.17.0 (TeX Live
2023/Debian), GregorioTeX 6.0.0 and Greciliae produced the following image after
two successful LuaLaTeX runs:

![Compiled Gregorio omnis passage](beata-gens-gregorio-omnis.png)

This independently reproduces the transcription's placement over the terminal
diamond. It corroborates the scan; generated GABC is not treated as proof of
historical placement or exact print fidelity. No editor geometry was finalized,
and no scale-normalized editor-versus-reference measurement is claimed.

To reproduce, copy the GABC and TeX files into a temporary directory with
GregorioTeX and Greciliae available, then run:

```sh
gregorio placement-probe.gabc
lualatex -interaction=nonstopmode -halt-on-error placement-probe.tex
lualatex -interaction=nonstopmode -halt-on-error placement-probe.tex
pdftoppm -r 180 -png -singlefile placement-probe.pdf gregorio-placement
convert gregorio-placement.png -trim +repage beata-gens-gregorio-omnis.png
```

The system TeX installation initially failed because `gregoriotex.sty` and
`luaotfload-main` were absent from its default search tree. Both successful
runs used the existing extracted tree documented by Stage 8C:
`TEXMFHOME=/tmp/chant-custos-tex/usr/share/texlive/texmf-dist` and
`TEXMFVAR=/tmp/chant-custos-tex-cache`. These are environment prerequisites,
not new repository dependencies. The package warned that its `autocompile`
option was ignored; the GABC was explicitly compiled beforehand.

## Why the affected work stopped

[Accepted ADR 0021](../../adrs/0021-author-b-accidentals-at-neume-boundaries.md)
in its original pre-amendment form required a B owner and placement
immediately before that owner's containing
neume. There is no B owner in the preceding F or G–A groups. Moving the flat
to the later B virga would preserve its effect on that B but would change this
verified written placement. Combining all these notes into one owning neume
would require unsupported kinds/cardinalities. Attaching the sign to F would
violate the B-owner invariant. No such workaround was implemented.

The plan explicitly says: “If an actual printed score requires unsupported
note-internal or floating signs, retain the evidence and stop that affected
design decision; do not silently extend the vocabulary.” This is a placement
limitation of the agreed vocabulary, not a reason to revisit octave scope.

Concrete alternatives presented to the owner at the stop (option 2 accepted):

1. Retain ADR 0021 and explicitly accept that this printed placement cannot be
   transcribed exactly. Amend the plan to permit proceeding with the B-neume
   placement subset, deferring this specimen's exceptional placement. This
   keeps the agreed model and adds no new notation vocabulary.
2. Require faithful placement here. Discuss and approve a separate placement
   anchor/model and its interaction with B ownership, wrapping, selection,
   deletion and native v5 before updating the plan and ADR. This is a material
   scope change; no schema or implementation is proposed as implicitly approved.

## Remaining work and verification

The required broader probe matrix, the other three printed comparisons,
glyph contour/spacing measurements, application implementation, strict v5,
automated feature tests and Chromium/Firefox production browser verification
remain unperformed. No new feature is claimed. Foreground accessibility,
print acceptance and owner visual review also remain open. The plan's state
now records the stop instead of implying that implementation is complete.

Actual repository checks for this evidence-only change:

- `npm run lint`: passed.
- `npm test`: 78 files, 1,577 tests passed.
- `npm run build`: passed.
- `git diff --check`: passed.
- `npm run format:check`: failed on ADR 0021 and the committed task plan.
  Checking independent `git show HEAD:<path>` copies with Prettier reproduced
  both failures in the original handoff files. Their existing formatting was
  retained. The new evidence README passes its focused Prettier check.
- Browser feature drivers: not run; no application feature was implemented.

Successful baseline checks cannot establish Stage 8D acceptance.

## Stage 11B driver update (2026-11-16)

[ADR 0028](../../adrs/0028-compose-before-vertical-lyric-clearance.md)
qualifies the lyric-clearance engraving recorded here. `browser-check.mjs`
now expects a high sign to add room above the staff inside its system (not a
negative canvas origin), the anchored current-group case to keep the compact
A-men join (no hyphen), and the narrow-join sign to lie above the lyric row
(rather than ending before the previous lyric's edge). Every 2-D sign, lyric
and hyphen non-overlap check is unchanged. Historical evidence below
describes the former policy and was not refreshed.

## Playwright migration (M2.13A)

Status: **checkpoint; both legacy drivers retained.** Under the
[M2 plan](../../plans/playwright-m2-migration.md#m213-accidentals-and-compatibility),
each scenario in `browser-check.mjs` and `acceptance-browser-check.mjs` maps
below to a test in
[`tests/e2e/b-accidentals.spec.ts`](../../../tests/e2e/b-accidentals.spec.ts)
(BA) or
[`tests/e2e/b-accidentals-acceptance.spec.ts`](../../../tests/e2e/b-accidentals-acceptance.spec.ts)
(BC), to another existing spec, to Vitest, to a justified removal, or to the
M2.13B cross-build suite. Neither driver is removed from the runner until the
owner accepts these crosswalks. Both specs run on the production preview in
**Chromium and Firefox**, as the drivers did. They reuse `palette.ts`,
`preview-document.ts`, `score.ts`, `clefs.ts` and `lyrics.ts`; no helper is
added.

**Input methods.** The drivers focused selects, set `value` and dispatched
`change`; clicked HTML buttons through the DOM (in Firefox/BiDi also the
placement-start button, whose default key activation that transport did not
perform); dispatched a synthetic `dblclick` and set the lyric input's value
through its prototype setter; stubbed `confirm`, `URL.createObjectURL` and
anchor clicks; and imported through a synthetic `DataTransfer`. The specs use
native keys (Tab, Enter, Space, Delete, Escape, closed-select arrows and
arrows between eligible notes), `selectOption`, native clicks and double clicks, `fill`, the real
confirmation through Playwright's dialog API, a real download and the real
file input. BC2 activates "Place above earlier note" with a native **Space in
both browsers**, which removes the acceptance audit's Firefox transport
qualification. Two inputs stay narrow on purpose:

- During targeting, an ineligible note is `aria-disabled` and the accidental
  properties panel can cover part of a note beside the glyph. BA2/BA3 press
  through `page.mouse` at the first point of the note's target that the note
  itself owns (checked with `elementFromPoint`), rather than forcing a click
  through the panel.
- BA2's composing Escape is a synthetic `keydown` with `isComposing`, named
  in the test; no headless browser composes an IME here without CDP.

`page.evaluate` only seeds and reads the cache, centres or scrolls a target
(setup), focuses without scrolling (BC6 setup), and reads rendered geometry
(`getBBox`, client rects, `elementFromPoint`, `inert`). The one CDP use is
Chromium's page-scale emulation for pinch zoom (BC6), as in the driver.

**Expected values.** Interactions are checked against the
[editor interactions guide, "Contextual B accidentals (Stage 8D)"](../../editor-interactions.md#contextual-b-accidentals-stage-8d);
semantics, ownership and placement against
[ADR 0021](../../adrs/0021-author-b-accidentals-at-neume-boundaries.md);
lyric and canvas clearance against
[ADR 0028](../../adrs/0028-compose-before-vertical-lyric-clearance.md);
storage against
[persistence, "B accidentals in native v5 (Stage 8D)"](../../persistence.md#b-accidentals-in-native-v5-stage-8d).
Exact cache comparisons parse JSON wherever a commit rewrites a hydrated
fixture (the writer's key order differs); byte equality is kept where nothing
should be written.

Spec tests (1440 × 1100 unless stated):

- **BA1** "a B is signed from the keyboard; repeated Bs edit one canonical
  sign; the glyph is independently selectable and editable"
- **BA2** "targeting guards competing actions, rejects an ineligible note,
  ignores a composing Escape and cancels on Escape without an edit"
- **BA3** "a pointer press on an earlier note commits one placement; the
  current anchor is a no-op; Restore default and Undo/Redo are exact"
- **BA4** "deleting the anchor restores default placement; deleting the
  selected or merely focused glyph keeps its owner and focuses it; refresh is
  exact"
- **BA5** "an inserted division or a new word boundary between anchor and
  owner restores default placement in one undoable edit"
- **BA6** "Keep note positions counts both signs it would remove; Cancel is
  exact; confirming removes both in one undoable edit"
- **BA7** "Keep pitches preserves every sign identity and moves all notes by
  the clef shift"
- **BA8** "Keep pitches across a clef between anchor and owner keeps the
  exact placement and glyph height"
- **BA9** "a v4 cache loads without writing and the first sign upgrades it,
  keeping existing semantics" (new: the current-build half of the
  cross-build scenario, with a synthetic v4 cache)
- **BA10** "a downloaded export imports back to the same anchored document"
- **BA11** "an earlier anchor on another system keeps its sign there, apart
  from the owner"
- **BA12** "at 1440px / 320px the Beata gens flat is one selectable glyph
  above the earlier F" (1440 × 900 and 320 × 900)
- **BA13** "the retained historical specimens load unchanged with one glyph
  per sign, each before its owner"
- **BA14** "print media keeps the selected sign path and its visible ink"
- **BA15** "a high flat / natural (default / anchored) adds room above the
  staff inside its own system" (four tests)
- **BA16** "a later lyric (new word / continuation) never overlaps an earlier
  low natural" (two tests)
- **BA17** "a current-group anchored / prefix natural leaves the incoming
  continuation clear" (two tests; the anchored case also at 320px)
- **BA18** "an earlier-anchored sign does not force the narrow "i" / "e"-men
  join apart" (two tests)
- **BC1** "the properties show default, written and inherited pitch; a
  natural cancels the flat for later Bs of its register only" (1440 × 1100;
  the driver used 1440 × 1000, which the score does not depend on)
- **BC2** "a new placement is chosen and committed entirely from the
  keyboard, with no lyric prompt, one history entry and focus on the glyph"
- **BC3** "deleting the owner removes its sign while later Bs and the natural
  survive, and Undo is exact"
- **BC4** "a genuine dirty-lyric history request still prompts, with Save
  draft focused, and Cancel keeps the draft and the cache"
- **BC5** "during clean then dirty lyric entry, glyph Delete removes only the
  sign, keeps the draft and focuses the owner; native Tab is not swallowed"
- **BC6** "a properties request that cannot position the toolbar leaves no
  deferred focus (Chromium pinch zoom)"
- **BC7** "the representative signed sheet engraves one glyph per sign and
  one per repeated-B neume"
- **BC8** "on Beata gens the anchored flat opens its own properties and an
  Escape-cancelled targeting returns focus to it unchanged"

Vitest names below are in
[`accidentals.test.ts`](../../../src/editor/domain/accidentals.test.ts) (D),
[`accidentals-review.test.ts`](../../../src/editor/domain/accidentals-review.test.ts)
(R) and
[`accidental-geometry.test.ts`](../../../src/editor/layout/accidental-geometry.test.ts)
(G).

### `browser-check.mjs`

| #   | Legacy scenario (lines)                                                                                                                                                                                                                        | Coverage                                                                                                                                                                                                                                                   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Hydration writes nothing and decodes the fixture (`hydrate`, 209–222)                                                                                                                                                                          | Every BA/BC test through `palette.ts` `hydrate`: identical bytes and the fixture's title on the score.                                                                                                                                                     |
| 2   | Keyboard authoring on the B owner: Tab to Written accidental, ArrowDown, Tab; one default-placed sign saved at the current version (349–362)                                                                                                   | BA1, with the select's value and one rendered glyph.                                                                                                                                                                                                       |
| 3   | A sign written from the last of a repeated B is owned by the first; the first shows it; Porrectus natural; lone B natural (364–385)                                                                                                            | BA1. Stronger: one glyph per repeated-B neume and four in all. Pure: D "%s shares canonical owner and deletion respects original owner".                                                                                                                   |
| 4   | Glyph Enter, Tab to Accidental kind, ArrowDown to natural; a kind change keeps the owner (386–399)                                                                                                                                             | BA1, comparing the whole entity (ID, kind, owner, no placement).                                                                                                                                                                                           |
| 5   | Targeting: Tab focus, Delete and Place disabled, pointer on the owner rejected with no write, composing Escape ignored, Escape cancels to the glyph (400–447)                                                                                  | BA2. Stronger: Undo stays disabled after the cancel. Pure: R "announces start, invalid rejection, unchanged anchor and cancellation …", D "targeting guards competing edits …".                                                                            |
| 6   | Pointer press on the F commits the placement; same anchor via Use highlighted note writes nothing; Undo and Redo exact (448–472)                                                                                                               | BA3. Stronger: one history entry (Undo then disabled). Pure: D "retargeting the current anchor is a history no-op …".                                                                                                                                      |
| 7   | Restore default placement, then Undo (473–477)                                                                                                                                                                                                 | BA3.                                                                                                                                                                                                                                                       |
| 8   | Deleting the anchor note restores default and keeps the sign; Undo (478–486)                                                                                                                                                                   | BA4. Pure: D "deleting the anchor restores default; deleting the owner removes its sign".                                                                                                                                                                  |
| 9   | Selected glyph Delete: sign removed, owner kept and focused; Undo (487–501)                                                                                                                                                                    | BA4. Pure: R "deletion returns focus to the owner with selected=%s".                                                                                                                                                                                       |
| 10  | Merely focused glyph Delete focuses the owner; Undo; refresh exact (502–513)                                                                                                                                                                   | BA4 (refresh writes nothing and keeps the glyph).                                                                                                                                                                                                          |
| 11  | Two signs under an edited clef: Keep note positions, the draft writes nothing, Apply warns "remove 2 written accidentals", Cancel exact, confirm, Undo (514–558)                                                                               | BA6. Single-sign prompt pointer ownership over the sticky tools: `clef-confirmation-dialog.spec.ts` "accidental-removal prompt" (reused). Pure: D "warns only at clef commit, cancel preserves history, confirmation removes one sign atomically".         |
| 12  | Keep pitches keeps every sign and moves every note by two positions (559–582)                                                                                                                                                                  | BA7. Pure: D "preserves complete chromatic pitches, IDs and anchors across initial and explicit clefs".                                                                                                                                                    |
| 13  | Beata excerpt at 1440 and 320: glyph selected, exactly one glyph; bounds written to a file but not compared (583–632)                                                                                                                          | BA12. Stronger: the sign is asserted over and above the F and before the G–A group, and the page stays contained at 320px. Pure: G "places the Beata gens flat over F under its written clef …".                                                           |
| 14  | Division pressed between G–A and B restores default; Undo exact (633–657)                                                                                                                                                                      | BA5, with a native click on the Minima tool and a native press at the measured gap. Pure: D "repairs resets atomically …".                                                                                                                                 |
| 15  | Owner syllable turned into a new word: the lyric draft writes nothing; Save, Done restore default; Undo exact (658–678)                                                                                                                        | BA5. Pure: D "resets at words …".                                                                                                                                                                                                                          |
| 16  | Anchor and owner on different systems (679–696)                                                                                                                                                                                                | BA11. Stronger: the sign renders on the anchor's system. Pure: D "wraps explicit signs with the anchor and keeps pitch state across systems".                                                                                                              |
| 17  | Export captured from a stubbed Blob URL, imported through a synthetic file list; equal documents (697–705)                                                                                                                                     | BA10, through a real download, New (answered confirmation) and the real file input. Pure: D "supports default and anchored strict v5 round trips".                                                                                                         |
| 18  | Four retained specimens hydrate and decode; glyph metrics written to a file but not compared (706–739)                                                                                                                                         | BA13: no write, one glyph per sign, each sign's ink before its owning neume's ink. Metrics capture: Removal A. Contour and prefix dimensions: G "… prefix at displacement … has measured bounds, unaltered note ink and anchor".                           |
| 19  | Browser PDF of the selected Beata sign; sign path unchanged (740–752)                                                                                                                                                                          | BA14, under print media emulation in both browsers (the visible ink and its path). The PDF file itself: Removal B.                                                                                                                                         |
| 20  | High flat and natural, default and anchored: canvas origin 0, staff moved down, sign inside its system and the canvas; one PDF (753–808)                                                                                                       | BA15. PDF: Removal B. Pure: G "adds room above a high %s with default and explicit placement …".                                                                                                                                                           |
| 21  | A later lyric, new word or continuation, never overlaps a low natural (809–861)                                                                                                                                                                | BA16, also against hyphens. Pure: G "places a later low sign by music alone after the preceding %s lyric …" and "clears a low natural beside its own lyric vertically …".                                                                                  |
| 22  | Current-group anchored/prefix natural: hyphen count and no hyphen overlap; entities unchanged; 320px capture (862–932)                                                                                                                         | BA17. Stronger: the 320px case asserts one glyph and page containment instead of a capture. Pure: G "derives the continuation join or hyphen from text gaps alone …".                                                                                      |
| 23  | Narrow "i"/"e" joins: no hyphen, sign above the lyric row, signed and unsigned gaps equal (933–995)                                                                                                                                            | BA18 (native fonts). Pure: G "keeps the compact %s-%s join when an earlier low flat cannot obstruct a hyphen".                                                                                                                                             |
| 24  | Keep pitches across a clef between anchor and owner: exact signs and glyph height (996–1024)                                                                                                                                                   | BA8. Pure: R "preserves exact placement and chromatic pitches through an actual clef transaction between anchor and owner".                                                                                                                                |
| 25  | The retained v1 file: a vertical-episema edit writes the current version (1025–1032)                                                                                                                                                           | Reused: `vertical-episemata.spec.ts` VE1 "v1: loading writes nothing; a native On writes the current version …" drives the same `baseline-events-v1.chant.json` through refresh, Export and import. Pure: D "keeps v%i exact and migrates only in memory". |
| 26  | Optional `CHANT_LEGACY_URL`: an actual older build commits v4; the current build loads it without writing and upgrades it on the first sign; the older build reports Not saved and does not overwrite, after an edit and a refresh (1033–1073) | Split. The current-build half with a synthetic v4 cache: BA9. Everything that needs an **actual older build**: reserved for the M2.13B cross-build suite (see [M2.13B prerequisites](#m213b-cross-build-prerequisites)); not dropped.                      |

### `acceptance-browser-check.mjs`

| #   | Legacy scenario (lines)                                                                                                                                                                             | Coverage                                                                                                                                                              |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Default, written and inherited effective pitch text and the Written accidental value; natural cancellation; the lower register stays default (273–298)                                              | BC1. Pure: `selected-note-accidental.test.ts`; D "keeps redundant signs and natural cancels only its register".                                                       |
| 2   | Keyboard placement: Tab to kind, Tab to Place, Space (Chromium) or DOM click (Firefox), no lyric prompt, lyric controls inert, focus on n0, ArrowRight, Enter commits, focus on the glyph (299–336) | BC2, with native Space in both browsers.                                                                                                                              |
| 3   | Undo and Redo of the keyboard placement exact (337–342)                                                                                                                                             | BC2. Stronger: one history entry.                                                                                                                                     |
| 4   | Deleting the owner removes its sign; later B and the other natural survive; Undo exact (343–350)                                                                                                    | BC3. Stronger: the exact surviving neume list and entity.                                                                                                             |
| 5   | A dirty lyric draft makes Undo prompt with Save draft focused and no write; Cancel history keeps the draft; Cancel draft and exit (351–375)                                                         | BC4, with a native double click and `fill`. The history entry it needs is a committed glyph deletion rather than a placement.                                         |
| 6   | During clean then dirty lyric entry: native Tab not swallowed, glyph focusable, Delete removes only the sign, keeps the draft, no prompt, focuses the owner; two exact Undos (376–433)              | BC5. Stronger: Undo is then disabled (exactly two entries). Pure: R "focused glyph deletion during a lyric entry with draft %j deletes once and preserves the draft". |
| 7   | Chromium only: page scale 6 puts the glyph outside the visual viewport; Tab; focus elsewhere; scale 1; panel visible and focus not stolen (434–469)                                                 | BC6, Chromium only as in the driver (Firefox has no page-scale emulation).                                                                                            |
| 8   | Representative signed sheet: six glyphs, one in the Torculus and Porrectus; captures (470–540)                                                                                                      | BC7. Stronger: one glyph in each of the four repeated- or noninitial-B compounds and the natural's own properties. Captures: Removal A.                               |
| 9   | Beata: glyph Tab focuses Accidental kind; targeting lists earlier notes; Escape writes nothing and refocuses the glyph; captures (541–566)                                                          | BC8. Stronger: the panel states the earlier-note placement. Captures: Removal A.                                                                                      |
| 10  | Result JSON (567–594)                                                                                                                                                                               | Removal A.                                                                                                                                                            |

### Removals

- **A. Review screenshots, captured SVG/CSS, bounds and metrics files and
  result JSON.** The drivers wrote them to a temporary directory for human
  review; nothing compared them. Under the
  [verification artifact policy](../../testing.md#verification-artifact-policy)
  they are not golden images. The committed images and metrics in this
  record stay the approved evidence (the retained metrics also predate ADR
  0028's vertical layout, so a byte comparison with them would be wrong).
  BA12, BA13 and BA15–BA18 assert the geometry that matters numerically.
- **B. Browser PDF files.** The driver printed two PDFs for human review and
  asserted only that the sign's path was unchanged afterwards. Playwright's
  `page.pdf()` is Chromium-only; BA14 checks the same unchanged path and the
  sign's visibility under print media in both browsers, and BA15 checks the
  high-sign containment that the high-natural PDF was taken to show. Native
  OS printing stays a foreground check, as before.

No other assertion is dropped. Nothing in the `CHANT_LEGACY_URL` mode is
dropped; it moves to M2.13B.

### Browser support

| Browser  | Legacy drivers                                                     | Playwright specs                                               |
| -------- | ------------------------------------------------------------------ | -------------------------------------------------------------- |
| Chromium | supported (CDP)                                                    | supported                                                      |
| Firefox  | supported (BiDi; placement start by DOM click; no pinch-zoom step) | supported; BC6 (pinch zoom) skipped, as in the driver (no CDP) |

### M2.13A checkpoint results and negative controls

Both ports ran against the same production code (`6b76e59`; M2.13A changes
only tests and documentation). The specs are at `f31f269`. Playwright
1.65.1, Node 24.12.0 (`.nvmrc` names 24.18.0, which is not installed
locally; hosted CI uses `.nvmrc`), Linux x64.

- Legacy drivers (runner, `--driver b-accidentals,b-accidentals-acceptance
--browser both`) at `6b76e59`: `b-accidentals` passed in Chromium (14.6 s)
  and Firefox (20.2 s); `b-accidentals-acceptance` passed in Chromium (6.7 s)
  and Firefox (7.3 s). The optional `CHANT_LEGACY_URL` branch was not run.
- `b-accidentals.spec.ts`: 25 tests per browser;
  `b-accidentals-acceptance.spec.ts`: 8 per browser (BC6 skipped in
  Firefox). Together: 65 passed, 1 skipped.
- `--repeat-each=10`, both specs, both browsers: **650 passed, 10 skipped
  (BC6 in Firefox), 0 failed, 0 flaky** (2.9 min).
- `npm run format:check`, `npm run lint`, `npm test` (119 files, 2,719
  tests), `npm run build`, `git diff --check` and `npm run
test:verify-runner` (28 tests): passed.

Negative controls: each was a temporary production change, run against the
named tests, then discarded with `git checkout` (verified clean).

| #   | Temporary change                                                                                                      | Result                                                                                                                                                                                        |
| --- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NC1 | `editor-session.ts`: `delete-accidental` ignored again during lyric entry (the defect fixed in the final revision)    | BC5 failed in Chromium and Firefox (the sign was not deleted).                                                                                                                                |
| NC2 | `AccidentalContextToolbar.tsx`: `focus()` left a deferred request after a refresh that could not position the panel   | BC6 failed in Chromium: "no stale deferred focus".                                                                                                                                            |
| NC3 | `ChantEditor.tsx`: placement targeting passed to the lyric controls as `pendingHistory` (the audit's original defect) | BC2 failed in Chromium and Firefox: a false lyric history prompt appeared.                                                                                                                    |
| NC4 | `editor-session.ts`: retargeting the current anchor added a history entry                                             | BA3 failed in Chromium and Firefox: one Undo no longer restored the unplaced document.                                                                                                        |
| NC5 | `layout-chant.ts`: explicit placement ignored at note level (signs drawn as their placement neume's prefix)           | BA12 failed at 1440px and 320px in Chromium (the sign no longer overlaps the F). BA11 still passed: that change keeps the sign with its placement neume, so the anchor's system is unchanged. |

No product defect was found, so no `fix:` PR is needed.

## M2.13B cross-build prerequisites

Investigated during M2.13A; nothing here is implemented. This section
records what M2.13B needs, for the owner's decision.

**Contracts that need actual older builds.** From `browser-check.mjs`
(`CHANT_LEGACY_URL`):

1. an actual older (v4) build commits its native document;
2. the current build loads that cache without rewriting it;
3. the current build's first edit upgrades it to the current version,
   preserving existing semantics (the v4 vertical episema);
4. the older build then shows **Not saved** and refuses to overwrite the
   newer document, both after an attempted edit and after a refresh.

From [`note-shapes/storage-review.mjs`](../note-shapes/review-follow-up.md)
(not a manifest driver): the same round trip for an actual v2 build; two
current-build tabs detecting each other's writes in both directions; twelve
immediate save-and-refresh cycles; and an injected storage failure keeping
the prior bytes. Only the v2 round trip needs an older build. The two-tab,
refresh-cycle and write-failure checks are current-build behaviour with
close equivalents already in `local-persistence.spec.ts` (M2.2: another tab's
write detected without overwriting, throwing storage reporting Not saved, a
commit saved when its input event finishes) and `browser-document.test.ts`.
M2.13B should map them in the note-shapes record and port only what is
missing there, such as the reverse tab direction and repeated immediate
refreshes. Its extreme-pitch probe is the separate investigation the owner has
excluded from this scope.

**Historical revisions.**

| Writer | Revision                                   | Why                                                                                                                                                                                                    |
| ------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| v4     | `34ba872e5181c2fb1f94bf8f0601f49182fb3e85` | The last first-parent `master` commit before v5 (`3efa922^1`, PR #73): the last v4 build that `pages.yml` deployed, so the one real users could have open. Its `vite.config.ts` already uses base `/`. |
| v2     | `56816a4` (PR #64 merge)                   | The pinned v2 used by `storage-review.mjs`. Its config builds with base `/gregorian-chant-editor/`.                                                                                                    |

The original Stage 8D run used `39bbe46`, a documentation commit on the
feature branch that also writes v4. `34ba872` is preferable because it is a
deployed `master` state. Both revisions' lockfiles differ from today's only
by the later Playwright entries, and both declare Node 24.18.0 (`.nvmrc`).

**Existing infrastructure and its gaps.**

- `storage-review-server.mjs` serves one origin, but routes assets by
  **basename with fallback across both builds**, and chooses the old or
  current `index.html` by a query parameter under a fixed historical
  subpath. A missing or identically named asset can silently come from the
  wrong build, and it serves the repository's `dist/`, not a fresh build.
- Both drivers speak raw CDP/BiDi and need externally launched browsers on
  fixed ports; the old build is built by hand from `git archive`.
- Playwright's `webServer` already starts and stops runner-owned servers,
  and the preview helpers already give storage reads, native dialogs,
  downloads and file inputs.

**Recommended harness.**

1. **Opt-in project.** A separate Playwright config (for example
   `playwright.compat.config.ts`, run by an `npm run test:e2e:compat`
   script) with `chromium` and `firefox` projects and its own `testDir`
   (for example `tests/compat/`), so `npm run test:e2e` and the hosted
   `@smoke` job never build or run it.
2. **Build without touching the working tree.** A `globalSetup` (or the web
   server's start command) resolves each pinned SHA with
   `git rev-parse --verify <sha>^{commit}`, extracts it with
   `git archive <sha> | tar -x -C <tmp>` into `.playwright/compat/<sha>/`
   (ignored), installs with `npm ci --prefer-offline`, and builds with
   `npx vite build --base /builds/<sha>/ --outDir <out>`. `git archive`
   creates no worktree metadata and no checkout. Building the current tree
   uses the existing `vite-server.mjs --mode build` with a distinct
   `--base /builds/current/` and output directory. The extracted trees are
   cached by SHA and are disposable.
3. **One origin, unambiguous routing.** A small static server (Node
   `http`, no dependency) on one loopback port, started by `webServer`,
   serves exactly `/builds/<id>/…` from that build's output and returns 404
   for anything else: no basename lookup, no fallback between builds, no
   query-parameter switching, `Cache-Control: no-store`. Both builds then
   share one origin and therefore one `localStorage`, while every asset URL
   names its build. A test asserts that each page loaded only scripts under
   its own prefix (for example from `performance.getEntriesByType('resource')`).
   Building with an explicit `--base` overrides both historical configs
   (`/` and `/gregorian-chant-editor/`), and the app has no service worker
   or path-dependent storage, so the prefix changes nothing it persists.
4. **Isolation.** Each test gets a fresh browser context (empty storage);
   the two "tabs" of a cross-tab check are two pages in one context. The
   tests start by asserting that storage is empty, as `storage-review.mjs`
   did.
5. **No new protocol code.** Everything uses Playwright's own pages, input,
   dialogs and storage reads; the only browser-specific API remains the
   existing Chromium-only CDP page scale, which this suite does not need.

Open choices for the owner: the exact config and directory names, whether
the v2 round trip stays (its contract is the same as v4's, one older
version further back), and whether `storage-review.mjs` and its server are
deleted in M2.13B once that suite is accepted.
