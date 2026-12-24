# Gate G-E review package (CN-5B, before CN-5B-8)

Prepared on 2026-12-23 at master `18b2fd9` (PR #208 merged), on the owner's
authorization to prepare G-E only. This record collects the evidence for the
owner's activation decision. It does not implement CN-5B-8. Nothing here
activates open groups, removes the switch, retires the v10 writer or its
pins, enables a withheld rule, changes accidental semantics or optimizes
performance. The accepted performance exceptions and issue #205 remain
separate. Every outstanding visual and rhythmic-sign obligation remains in
force.

**Status: gate G-E closed.** After visual review and preparatory hands-on
evaluation, the owner approved the junction engravings (G-E-1) and the
horizontal and vertical episema placements (G-E-2), reaffirmed the
technical decisions recorded as O11 (G-E-3 to G-E-7), and authorized
CN-5B-8 (G-E-8). See
[section 7](#7-final-g-e-decisions). The technical decisions of the review
of PR #209 at `61750d8` are in
[section 6](#6-technical-decisions-recorded-at-the-review-of-pr-209).

Gate G-E, as defined in the
[CN-5B plan](../../plans/cn-5b-open-ended-note-groups.md#6-stop-conditions-and-owner-gates):
visual approval of the junction drawings, and authorization to activate,
which makes v11 the sole writer and retires the v10 writer pins (owner
decision O6: each pin reviewed individually; legacy reader pins unchanged).

**Evidence reused, not repeated.** No performance measurement was rerun.
Three things were run to prepare this record. All are cheap, and none
changed the repository:

- the junction-sheet tool, to confirm the committed drawings are current
  (section 1.6);
- the evaluation launch commands of section 2.1, once, to confirm they
  work;
- an **activation dry run**: a throwaway Git worktree outside the
  repository, at `18b2fd9`, with the constant set true and nothing else
  changed, through `npm test` and the full Playwright suite, then 16 specs
  again with one test-fixture argument changed (section 4.5). It was never
  committed or pushed, and the worktree is deleted. Its purpose is only to
  list, individually, the existing assertions activation would change
  (sections 4.4 and 4.5). It is not an implementation of CN-5B-8.

Contents:

1. [Visual engraving review](#1-visual-engraving-review)
2. [Practical editor evaluation](#2-practical-editor-evaluation)
3. [Persistence activation inventory](#3-persistence-activation-inventory)
4. [Activation implementation inventory](#4-activation-implementation-inventory)
5. [Outstanding owner decisions](#5-outstanding-owner-decisions)
6. [Technical decisions recorded at the review of PR #209](#6-technical-decisions-recorded-at-the-review-of-pr-209)
7. [Final G-E decisions](#7-final-g-e-decisions)

## 1. Visual engraving review

### 1.1 Three different kinds of acceptance

They are recorded separately. Passing one is not evidence for another.

| Kind                          | Question                                                                                    | Status                                                                                                                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Structural correctness        | Does the resolver choose the constituents the grammar prescribes?                           | Verified by tests (CN-5B-1: total, deterministic, flat, covering resolution; the 74-combination junction inventory is itself a test).                                                                            |
| Mathematical geometry         | Do the drawings meet the geometric invariants (no overlapping ink, one target per note, …)? | Verified by tests (CN-5B-2 gate; geometry baseline 0 of 295,090 changed at every milestone, most recently in PR #208's comparisons).                                                                             |
| **Visual engraving approval** | Does the owner accept how the constituents look: spacing, joins, stems?                     | **Outstanding. This is the G-E decision.** A structural match is not visual approval, and visual approval of a placeholder construction is not approval of the withheld rule it stands in for (plan, section 4). |

### 1.2 The drawings that need approval

All are in
[`compositional-neume-architecture/cn-5b-2-junction-sheets/`](../compositional-neume-architecture/cn-5b-2-junction-sheets/README.md),
drawn with production geometry. Each sheet draws the first group of every
combination in the window of 1–7 notes, steps −2..+2, twice: plain, then
with each note's hit target (blue) and vertical-episema obstacle shafts
(red).

| Sheet                                                                                                      | Combinations | What to judge                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------- | -----------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`diamond-tail.svg`](../compositional-neume-architecture/cn-5b-2-junction-sheets/diamond-tail.svg)         |            1 | Podatus columns followed by a descending diamond tail (G9): the stem from the Podatus column, diamond spacing.                                              |
| [`after-diamonds.svg`](../compositional-neume-architecture/cn-5b-2-junction-sheets/after-diamonds.svg)     |           24 | Any part after a Climacus or diamond tail: the 6-unit gap after the last diamond, and a square note directly after diamonds (VA-5's last element in print). |
| [`unison-gap.svg`](../compositional-neume-architecture/cn-5b-2-junction-sheets/unison-gap.svg)             |           30 | A repeated pitch starting a new part (G1): repeated heads close, with no cut.                                                                               |
| [`rising-porrectus.svg`](../compositional-neume-architecture/cn-5b-2-junction-sheets/rising-porrectus.svg) |            3 | A rising Porrectus after a Clivis or a Porrectus. **No print example in the corpus**; judged on its own.                                                    |
| [`adjacent-column.svg`](../compositional-neume-architecture/cn-5b-2-junction-sheets/adjacent-column.svg)   |           16 | A part starting flush at the preceding ink's right edge. **The point below.**                                                                               |
| [`clear-gap.svg`](../compositional-neume-architecture/cn-5b-2-junction-sheets/clear-gap.svg)               |            – | The last-resort clear gap, drawn for an injected construction. No valid group selects it. For information, not approval.                                    |

Also for approval:

- **The corpus drawings**, `corpus/<id>.svg`, one per CN-5A example (22):
  each print element drawn as one group, as the first release resolves it.
  The title of each names its print reference.
- **The print comparisons**, `comparisons/*.png` (9): crops of the 1908
  Vatican Graduale above the production drawing of the same passage:
  `ascent-six`, `ascent-then-one`, `clivis-climacus`, `clivis-porrectus`,
  `immolatus-1` to `-3`, `jubilus`, `porrectus-diamonds`.
- **The combination index**,
  [`index.generated.md`](../compositional-neume-architecture/cn-5b-2-junction-sheets/index.generated.md):
  each combination, its first group in GABC letters, and the corpus elements
  containing it. 18 of the 74 occur in a corpus element; the other 56 have no
  print to compare.

**Specific points carried from CN-5B-2 for the owner's judgement** (none
was changed; each would need a grammar or junction decision):

1. **`adjacent-column` is flush.** A later Clivis's or Climacus's left stem
   runs against the preceding part's last head. In VA-3
   (`comparisons/clivis-climacus.png`) the print leaves a small space
   between the Clivis and the Climacus. The CN-5A design already marked this
   pair "needs review".
2. **Withheld rules show as differences from print**, as designed (section
   1.4): VA-5's first element, VA-6, VA-2.
3. **The rising Porrectus after a Clivis or a Porrectus**, with no print
   example.

Further constructions that are adopted but have thin or no print evidence,
which the drawings show and the owner may want to look at specifically
(CN-5A design, section 2.4):

- **Diamonds beyond four** (G3, the Climacus builder's limit lifted).
- **Long odd ascents** (G6c, G6d): Podatus columns with one Punctum before
  the last Podatus. A specialized continuation, not historically confirmed;
  the Punctum's place has no source.
- **Ascents beyond six notes** (G6a extended): class D, no print.

### 1.3 Rhythmic-sign visual obligations

There is no milestone named "CN-5B-3A" in the repository. The rhythmic-sign
obligations that are still outstanding come from the **CN-5B-4 rhythmic-sign
preflight** (PR #200, after CN-5B-3), recorded in
[`cn-5b-4-rhythmic-signs/`](../cn-5b-4-rhythmic-signs/README.md#owner-disposition-2026-12-20-review-of-pr-200),
together with one rule approved at the CN-5B-3 review (PR #198). If the
owner meant a different record, this mapping needs correcting.

| Obligation                                        | Kind                     | Evidence                                                                                                                                                                                                                                                                       | Needed at G-E                                                                 |
| ------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Distant horizontal episemata                      | **Visual review**        | [`largest-further-row-distance.svg`](../cn-5b-4-rhythmic-signs/svg/largest-further-row-distance.svg): 269 units from its note on a 46-note group; [`largest-row-0-distance.svg`](../cn-5b-4-rhythmic-signs/svg/largest-row-0-distance.svg): 359 units (predates the preflight) | Owner's judgement of whether the episema still reads as belonging to its note |
| Further episema rows                              | Visual review            | [`largest-row-1.svg`](../cn-5b-4-rhythmic-signs/svg/largest-row-1.svg), [`-2`](../cn-5b-4-rhythmic-signs/svg/largest-row-2.svg), [`-3`](../cn-5b-4-rhythmic-signs/svg/largest-row-3.svg); the three minimized former losses                                                    | Appearance of the added rows                                                  |
| Left-of-ink vertical-episema fallback             | Rule approved at CN-5B-3 | [`most-crowded-vertical.svg`](../cn-5b-4-rhythmic-signs/svg/most-crowded-vertical.svg): the latest vertical candidate used, 9 units left of the note                                                                                                                           | The rule is approved; its drawing is for visual review                        |
| Vertical-episema exhaustion                       | Verification (open)      | Not shown total. 7,980,743 drawings and 22,886 adversarial ones found no case; it throws, never omits                                                                                                                                                                          | Any counterexample found must be addressed before activation. None is known   |
| Prefix accidental beside a tick at the −15 offset | Verification (open)      | Never observed; least observed clearance 4.25 units ([`closest-prefix-accidental.svg`](../cn-5b-4-rhythmic-signs/svg/closest-prefix-accidental.svg))                                                                                                                           | Stays a verification item; no speculative change is authorized                |

The sign drawings were not regenerated for this record: the audit takes
about 13 minutes and rewrites its outputs, and the geometry and layout
baselines have been identical at every milestone since. CN-5B-8 reruns
every earlier gate on the activated build (section 4.6), the audit
included if the owner wants it.

### 1.4 Placeholder, withheld, deferred: three different things

From the [CN-5A design](../../research/cn-5a/design.md), sections 2.4 to 2.6,
and plan section 4. A drawing can show all three.

| Category                                         | What it is                                                                                                                                                      | Examples                                                                                                                                                                                                              |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Accepted placeholder constructions**           | What the first release draws where a provisional rule is withheld. Adopted, and drawn by other adopted rules or by the plain fallback. Not a claim about print. | G11a withheld → Clivis, then stemmed head and diamonds (G4, G3). G12 withheld → Punctum, Podatus, Clivis (plain fallback, row 9). G13 withheld → Clivis, Clivis (row 4e).                                             |
| **Withheld grammar rules** (not in force)        | Provisional rules G11a, G12 and G13, each written from one or a few print examples. Enabling one is out of scope for CN-5B.                                     | G11a: VA-5, OP-1, SL-1. G12: VA-2. G13: VA-6.                                                                                                                                                                         |
| **Deferred CN-6 capabilities** (not implemented) | Authored notation inside an unnamed group.                                                                                                                      | A quilisma inside a longer element (PN-3, PN-11, SL-1); an authored square where the default is a diamond (BD-1-alt); liquescence on a longer group; a mora other than on the final note; accidentals inside a group. |

Approving a placeholder's drawing approves how it looks. It does not approve
the withheld rule, and it does not make the print's construction a goal of
CN-5B.

### 1.5 Reference material

- [CN-5A corpus](../../research/cn-5a/corpus.md): sources, how each example
  was read, its confidence and uncertainty. The transcriptions (pitches in
  GABC letters, print constituents, cuts) are in
  [`scripts/research/cn-5a/corpus.ts`](../../../scripts/research/cn-5a/corpus.ts).
- [Musical review appendix](../../research/cn-5a/musical-review.md) and the
  review comparisons in
  [`research/cn-5a/comparisons/`](../../research/cn-5a/comparisons/)
  (`review-g10` to `review-g13`).
- Only crops of the 1908 Vatican edition are committed. The Dominican pages,
  the Liber Usualis page and the Gregorio illustrations are referenced with
  their URLs and SHA-256 digests in
  [`fetch-sources.sh`](../../../scripts/research/cn-5a/fetch-sources.sh).

### 1.6 The drawings are current

At `18b2fd9` the junction-sheet tool was run:

```sh
npx vitest run --config scripts/verification/junction-sheets/vitest.config.ts
```

It rewrote the directory with no change at all (`git status` clean): every
committed sheet, corpus drawing and index is what production geometry draws
today. The comparisons were not rebuilt; they need the scans and
ImageMagick and are not byte-reproducible across machines.

## 2. Practical editor evaluation

Preparatory and informal. It does not replace CN-5B-8's formal
transcription acceptance (plan, section 4), which is performed on the
activated build and recorded with screenshots and saved files.

### 2.1 Launching the enabled optimized build locally

This uses the existing Playwright launcher, unchanged. It changes no
production, deployment or repository configuration; its output goes under
`.playwright/`, which Git ignores, and `npm run build` cannot reach it.

```sh
# From the repository root, after npm ci. Build once:
node tests/e2e/support/vite-server.mjs --root . --mode build --open-groups \
  --out-dir .playwright/owner-evaluation-dist
# Serve it until Ctrl+C:
node tests/e2e/support/vite-server.mjs --root . --mode preview \
  --out-dir .playwright/owner-evaluation-dist --port 4182
```

Then open <http://127.0.0.1:4182/>. These commands were run for this record:
the page served, and seven ascending notes entered with Up and Enter stayed
one group, where the production build refuses the sixth.

- **Use port 4182**, not 4180 or 4181: those belong to the Playwright test
  servers, which start for every test run and refuse an occupied port.
- **Storage is per origin.** Work saved at 4182 stays in that origin's
  browser storage and never meets the deployed site or the test servers.
- **Exported files are v11.** The deployed production build reads a v11
  file only if every group is a named figure, and refuses one with an
  unnamed group (section 3.3). Keep evaluation exports separate from real
  work.
- To start again, clear the site data (local storage) for
  `http://127.0.0.1:4182` in the browser. Rebuilding the application does
  not clear it: storage belongs to the browser origin, not the build.

### 2.2 Hands-on checklist

Pitches below are GABC staff letters (`d` is the bottom line; each letter one
step). With a C clef on the top line, as BD-1 has, `j` is the clef's line.
Enter each note with Note entry: Up and Down choose the pitch, Enter places
it, Shift+Enter or **New group** starts a group.

**Continuous entry**

- [ ] VA-1, six ascending notes `c d e f g h`, as one group: drawn as three
      Podatus columns.
- [ ] A ten-note element of your choice, without interruption; no message
      advising a new group.
- [ ] PN-8's first element `i l m l k`, then a repeated pitch inside a
      descent (`k k k i`): repeated heads close, no cut.
- [ ] VA-6 `h g h f g` (down, up, down, up): drawn Clivis, Clivis, Punctum
      (G13 withheld; the print has Clivis, Porrectus).
- [ ] A seven-note ascent and a seven-note descent: Podatus columns with the
      odd-ascent continuation; a stemmed head and six diamonds.
- [ ] Shift+Enter and **New group** still start a new group; nothing else
      does.

**Retrospective splitting and merging** (the Group row of the note
properties panel)

- [ ] BD-1, the 32-note melisma on "Dó", entered uncut:
      `j k j i g h f g g h g j j k j i g h f g g e f e d c c d e f e c`. Then
      **Split group before note** at the printed cuts (after notes 5, 8, 12,
      17, 20, 22 and 26; splitting from the right end keeps the numbering
      simple): the result should have the printed elements, which are `jkJIG / hfg / ghgj / jkJIG / hfg / ge / fvEDC / cdefEC`.
- [ ] **Merge with previous group** on two of those elements restores the
      earlier group.
- [ ] One Undo undoes each split or merge.

**Mid-group insertion**

- [ ] **Insert note before** and **Insert note after** on a middle note of a
      long group; a run of notes lands in order; Left and Right move the
      insertion point; Shift+Enter and New group are refused while inserting.
- [ ] One Escape ends on the last inserted note.

**Lyrics**

- [ ] Add a syllable to a long group (L in Note entry), save and return to
      Note entry; Shift+L chooses another anchor.
- [ ] Split a group carrying a syllable: the syllable stays with the left
      group.

**Undo and redo**

- [ ] A long entry session (tens of notes), then undo to the start and redo
      to the end.
- [ ] Undo and redo across a split, a merge and an insertion.

**Persistence**

- [ ] Reload the page: the document is restored from local storage.
- [ ] Export the file, import it again: the same document.
- [ ] Optional: the 255-note limit is impractical by hand. The enabled
      long-group matrix covers it (the 256th note refused with the
      technical-limit message).

**Preservation of decorated figures**

- [ ] Open a bundled example: unchanged in appearance.
- [ ] Try to extend a quilismatic Podatus or a liquescent Clivis: refused
      with a reason, nothing dropped (CN-6 capabilities).
- [ ] PN-11 `g h i g i i g i`, with a quilisma on `h`, is a quilisma inside a
      longer element (CN-6). Entered as one group, a quilisma on `h` should be
      refused (CN-5A design, section 4.3); note how the editor explains it.

## 3. Persistence activation inventory

### 3.1 The v10 writer paths to retire

All in
[`src/editor/persistence/native-document.ts`](../../../src/editor/persistence/native-document.ts)
at `18b2fd9`:

| Path                                                          | Lines     | What it does                                                                                                   | At activation                                                                                                                |
| ------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `currentSchemaVersion`, its import of `openGroupsActive`      | 36, 53–60 | Writer selection: v10 while disabled, v11 while enabled (owner decision O4)                                    | Deleted; the writer writes `nativeSchemaVersion` (11)                                                                        |
| `encodeDocument`'s v10 branch                                 | 613–622   | `legacyText(document)` when disabled                                                                           | Deleted; only the v11 branch remains, still decoded again before return                                                      |
| `legacyText`                                                  | 596–604   | Canonical v10 text                                                                                             | Deleted                                                                                                                      |
| `storedEntry`                                                 | 528–570   | The v10 encoder's group entry: strict own-key check, the kind derived by classification, the v10 field message | Deleted (only `legacyText` uses it); `nativeStoredEntry` remains                                                             |
| The O5 v10-size check in `decodeDocument`                     | 505–516   | Disabled: refuses a v11 file whose canonical v10 text exceeds 1 MiB ("…when saved as version 10…")             | Deleted; unreachable once the writer is v11                                                                                  |
| `serialize(version: 10 \| 11, …)`                             | 592–594   | Shared by both writers                                                                                         | Narrowed to 11                                                                                                               |
| `validateDocument`'s default `version = currentSchemaVersion` | 410–418   | The default reader version is the written version                                                              | Defaults to 11 (or the parameter becomes required). The dry run showed test helpers relying on the v10 default (section 4.4) |

`browser-document.ts` (autosave, recovery, cross-tab) and
`DocumentControls.tsx` (export) call `encodeDocument` only; their code does
not change. The clipboard is an in-memory snapshot, never serialized, and
does not change (CN-5B-6 record, section 5).

### 3.2 The pins

All writer-byte pins are in
[`persistence-baseline-pins.test.ts`](../../../src/editor/persistence/persistence-baseline-pins.test.ts)
(the CN-3b baseline). Each is listed for retirement or retention; under O6
each retired pin is shown one by one at CN-5B-8.

**Proposed for retirement with the v10 writer:**

| Pin                                                                               | Count     | Why it is writer-specific               | Replacement coverage that already exists                               |
| --------------------------------------------------------------------------------- | --------- | --------------------------------------- | ---------------------------------------------------------------------- |
| `encodedPins`: SHA-256 of `encodeDocument(decodeDocument(…))` per bundled example | 11        | v10 bytes                               | The v11 SHA-256 of each bundled example in `native-v11.test.ts`        |
| `versionPins`, last field: SHA-256 of each version fixture's v10 encoding         | 10 fields | v10 bytes                               | v11 round trip of every fixture, `native-v11.test.ts`                  |
| Wire inventory: SHA-256 of the 2,523 joined v10 texts                             | 1         | v10 bytes                               | v11 round trip over the command inventories and generated groups       |
| Encoder error matrix, `encoderPins`                                               | 23 rows   | The v10 encoder's messages and refusals | The 26-row strict v11 rejection inventory and the writer own-key check |

The encoder matrix row by row, with the v10 result pinned today and what
the v11 writer gives on the same input (from the dry run; the matrix needed
its base document read explicitly as v10 to run at all):

| Row                                          | Pinned (v10 writer)                                    | v11 writer                                            |
| -------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------- |
| valid base                                   | ok                                                     | same                                                  |
| unknown neume field                          | Expected fields: id, kind, notes.                      | Expected fields: id, notes.                           |
| own kind undefined                           | Expected fields: id, kind, notes.                      | Expected fields: id, notes.                           |
| unknown kind                                 | Expected fields: id, kind, notes.                      | Expected fields: id, notes.                           |
| mismatch: podatus stored as clivis           | Expected fields: id, kind, notes.                      | Expected fields: id, notes.                           |
| mismatch: unison stored as podatus           | Expected fields: id, kind, notes.                      | Expected fields: id, notes.                           |
| mismatch: torculus notes stored as porrectus | Expected fields: id, kind, notes.                      | Expected fields: id, notes.                           |
| mismatch: three notes stored as podatus      | Expected fields: id, kind, notes.                      | Expected fields: id, notes.                           |
| six-note scandicus                           | Invalid neume contour, note form or rhythmic pattern.  | **ok** (a valid unnamed group)                        |
| empty punctum                                | Invalid neume contour, note form or rhythmic pattern.  | A note group requires at least one note.              |
| unsupported contour stored as torculus       | Invalid neume contour, note form or rhythmic pattern.  | **ok** (a valid unnamed group)                        |
| liquescence on a torculus                    | Only a Podatus or Clivis may be liquescent.            | Invalid neume contour, note form or rhythmic pattern. |
| own liquescence undefined                    | Unknown liquescent appearance for this neume.          | Unknown liquescent appearance.                        |
| virga in a torculus                          | Invalid neume contour, note form or rhythmic pattern.  | same                                                  |
| unknown note field                           | Expected fields: id, staffPosition.                    | same                                                  |
| clef error and mismatch                      | Clefs require C/F and staff line 1–4.                  | same                                                  |
| mismatch and syllable error                  | Expected fields: id, kind, notes.                      | Expected fields: id, notes.                           |
| mismatch and duplicate IDs                   | Expected fields: id, kind, notes.                      | Expected fields: id, notes.                           |
| clef error and unsupported contour           | Clefs require C/F and staff line 1–4.                  | same                                                  |
| unsupported contour and syllable error       | Invalid neume contour, note form or rhythmic pattern.  | Invalid lyric boundary.                               |
| unsupported contour and duplicate IDs        | Invalid neume contour, note form or rhythmic pattern.  | Duplicate IDs or invalid division/clef slot anchors.  |
| duplicate IDs                                | Duplicate IDs or invalid division/clef slot anchors.   | same                                                  |
| unknown document field                       | Expected fields: title, lyricLanguage, clef, neumes, … | same                                                  |

Two rows change message on input that stays invalid ("liquescence on a
torculus", "own liquescence undefined"): the v11 path reports the v11
reader's message for the same fault. Two rows ("six-note scandicus",
"unsupported contour stored as torculus") become valid documents. The owner
may want the matrix retired, or kept as a v11 encoder matrix with these
results pinned; that is decision G-E-4 (section 5).

Beyond the pin file, 95 further assertions in 15 test files assert the
written version is 10, or derive their input from writer output (for
example "round trips … (written as v10)", "saves the current version
(v10)", `persistsAtV10` in `structural-neume-test-support.ts`). They are
listed individually in
[`activation-dry-run-unit.tsv`](activation-dry-run-unit.tsv), category W.

**To remain unchanged (reader and layout pins):**

- `versionPins`' fourth field: the decoded document of each v1 to v10
  fixture.
- `layoutPins`: the layout of every bundled example. It shares one `it`
  with `encodedPins`, so retiring those means splitting the test, not
  changing these values.
- The wire inventory's accepted count (2,523), its per-kind counts and its
  empty rejection list, and the classification test.
- The **reader error matrix**, every row, including the v11 relabel row
  (`Expected fields: id, notes.`) and the version-as-text row.
- The legacy acceptance and rejection corpora of `native-v11.test.ts`
  (2,919 records per version, v1 to v10), and every committed
  `.chant.json` fixture.

### 3.3 Backward compatibility, and what saving as v11 means

- **Reading does not change.** v1 to v10 readers stay, strict, with
  identical acceptance and rejection. Every existing document loads to the
  same document and is drawn with the same geometry (plan, section 7,
  criterion 3).
- **Writing changes once, for everyone.** From the activation deployment,
  every save is v11: autosave, export, recovery. A v10 document that is
  opened and changed is written back as v11 in the same storage key; one
  that is only opened is not rewritten (the existing no-write hydration).
- **Older builds and v11 files:**

  | Build                                  | A v11 file of named figures only                                                    | A v11 file with an unnamed group            |
  | -------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------- |
  | Before CN-5B-6 (before `cd50087`)      | Refused: unsupported schema version                                                 | Refused                                     |
  | CN-5B-6 to activation (deployed today) | Read, and saved as v10 with no loss (owner decision O5), if its v10 form fits 1 MiB | Refused; a cached copy is kept for recovery |
  | Activated                              | Read                                                                                | Read                                        |

- **Rollback.** If the activation deployment were rolled back, the deployed
  build is the disabled one in the middle row: documents of named figures
  still load; a document with an unnamed group is refused, and its cached
  bytes are kept, not overwritten, until a build that reads it returns.
- **Files shared with other people** open in older copies only under the
  same table. This is the second of the two approved exceptions of plan
  section 7, criterion 3: "a file saved afterwards does not load in an
  older build".

## 4. Activation implementation inventory

### 4.1 The switch and its branches

| Item                                                                            | At `18b2fd9`                                       |
| ------------------------------------------------------------------------------- | -------------------------------------------------- |
| [`src/editor/domain/open-groups.ts`](../../../src/editor/domain/open-groups.ts) | `export const openGroupsActive: boolean = false;`  |
| `src/editor/domain/neume.ts`                                                    | `validateGroup` and the technical limit consult it |
| `src/editor/persistence/native-document.ts`                                     | The writer selection (section 3.1)                 |

No other production file names it; `open-groups.test.ts` asserts that.
CN-5B-8 sets it true and deletes it in the same PR, with every branch.

### 4.2 Temporary infrastructure to delete

| Infrastructure                                         | Files                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit-level substitution                                | `src/editor/domain/open-groups-test-support.ts` (`inSwitchState`), used by 12 test files; `src/editor/domain/open-groups.test.ts`                                                                                                                                                                                              |
| The launcher's substitution                            | `tests/e2e/support/vite-server.mjs`: `--open-groups`, `openGroupsSubstitution`, `enabledOutDir`, the fixture build input                                                                                                                                                                                                       |
| The second optimized build and the enabled dev fixture | `playwright.config.ts`: the `chromium-open-groups` and `firefox-open-groups` projects, the "open-groups dev fixture" and "open-groups optimized build" servers, `openGroupsOut`, `openGroupsSpecs`; `tests/e2e/helpers/origins.ts`: ports 5181 and 4181                                                                        |
| Enabled fixture wiring                                 | `tests/e2e/fixtures/open-groups-fixture.html`, `tests/e2e/helpers/open-groups.ts` (the fixture page exposes the loaded build's validity and structural commands)                                                                                                                                                               |
| The disabled-state probes                              | `tests/e2e/open-groups-isolation.spec.ts` (two `@smoke` tests: the production preview refuses an unsupported contour; the ordinary dev server is disabled); `src/editor/state/disabled-ingress.test.ts`                                                                                                                        |
| CI                                                     | `.github/workflows/ci.yml`, job E2E smoke: "Verify enabled-browser selection" (at least 210 per enabled project, and no ordinary project in it) and "Run enabled-browser tests"; the stray-process check's `vite-cache-open-groups` and `open-groups-dist` patterns; the `report-enabled` and `test-results-enabled` artifacts |
| Manual measurement tools                               | `scripts/verification/long-group-timing/`, `long-group-usability/` and `structural-availability-cost/` build with `--open-groups`; after activation they would use the ordinary build. `layout-timing.yml` is removed at CN-5B-9, not CN-5B-8 (plan, section 5.4)                                                              |

The Pages workflow is unchanged until CN-5B-8 and needs no change for it:
`npm run build` becomes the activated build because the constant is true.

### 4.3 Migrating the enabled-browser tests

Today each enabled project runs 210 tests in `tests/e2e/open-groups/`
(`activation`, `long-groups`, `persistence`, `unnamed-groups`) against the
enabled builds, and hosted CI runs all 420 of them, beside the 24 ordinary
`@smoke` tests. The ordinary projects run the full suite only locally.

At activation the specs move to the ordinary projects and the production
preview (`previewOrigin`) and ordinary dev fixture. Coverage is kept by:

1. **Moving, not rewriting.** Each spec keeps its cases; only its origin
   and fixture page change. The dev fixture page must keep the capability
   the enabled fixture provides today (mounting an unnamed group, the
   structural commands); `browser-fixture.html` gains it, or the enabled
   fixture becomes the ordinary one.
2. **Keeping the hosted selection.** Hosted CI today runs only `@smoke` in
   the ordinary projects. If the migrated specs simply join those
   projects, hosted CI stops running them. The proposal: CI selects the
   migrated specs by path in the ordinary projects, with a count safeguard
   of at least 210 per browser replacing today's enabled-project safeguard
   (decision G-E-6).
3. **Counting.** The full-suite count after migration is reported against
   today's: 1,706 local tests, 210 per enabled project, 24 hosted smoke.
4. **The disabled probes go** with the disabled state (decision G-E-5).
5. **Time.** The E2E smoke job has `timeout-minutes: 20`, and no timeout is
   to be raised. The enabled tests already run in that job today, so moving
   them to the production preview should not lengthen it; the CN-5B-8 PR
   reports the hosted duration.

### 4.4 Existing assertions activation would change (dry run)

Every failure of the dry run is listed individually, one row each, with its
file, line, test name and first failure line:

- [`activation-dry-run-unit.tsv`](activation-dry-run-unit.tsv): `npm test`,
  3,694 tests, **184 failed**.
- [`activation-dry-run-e2e.tsv`](activation-dry-run-e2e.tsv): the full
  Playwright suite, 1,712 tests: **875 failed** in the first run, of
  which 625 had one shared cause, unmasked by a second run (section 4.5).
  302 failures remain, 151 per browser.

The dry run sets the constant and nothing else, so it shows where the
existing suite depends on the disabled state. It does not show what
CN-5B-8's tests will be: the switch is then deleted, and with it the dual
state.

Unit failures by category (the first column of the file):

| Category                              | Count | What they are                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Proposed disposition at CN-5B-8                                  |
| ------------------------------------- | ----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| **W**: v10 writer                     |    99 | The four pins of section 3.2; the version written (`expected 11 to be 10`, 47 assertions in 11 files); inputs built from writer output (mutation tests that relabel a written v10 file as v11); `persistsAtV10` (19 command-supplemental pins, the structural document-validity check, the disabled-ingress check that bundled examples are written at v10); the encoder's own-key and v10-message tests in `stored-kind-boundary.test.ts`; `accidentals.test.ts`'s v1–v4 migration tests                                                                                                                                            | Retired or restated for v11 under G-E and O6, one by one         |
| **D**: disabled-state domain outcomes |    64 | Command and normalization tests whose expected outcome is a rejection for contour or length, or a figure-only result: the CN-1b/CN-2 command inventories (`insert-note-in-neume` T1/T2, `merge-neumes` T1/T2, `structural-neume-accidentals` T3), `structural-neume-contracts` (8: the T1 split-merge inverse, insertion history, and every split and merge of six bundled examples), `group-cardinality` (20), `deletion-normalization` (7, including its outcome digest), `note-group`'s named-seam cases, Note entry's sixth-note refusal, and the CN-5B-4 switch-off differentials (`open-structural-edits`, `relaxed-deletion`) | **Not covered by the plan's two pin exceptions**: decision G-E-5 |
| **S**: switch infrastructure          |    12 | `open-groups.test.ts` (4) and `disabled-ingress.test.ts` (8)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Deleted with the switch, by plan section 2                       |
| **T**: test helpers                   |     9 | `figureOf` in `neume-test-support.ts` and `wireDocument` (v10 wire form) in `structural-neume-test-support.ts` assume every result has a figure                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Helpers restated; the assertions using them stay                 |

No failure is a production defect, a reader change, a geometry change or a
mark loss; the ones that looked like reader rejections changing were
traced to inputs built from writer output. The layout failures (4, in
`compound-directional-geometry.test.ts`) are the `figureOf` helper, not
layout.

The plan anticipated category W (gate G-E) and category S (section 2). It
did not list category D among its exceptions, although opening the domain
changes those outcomes by design. The CN-5B-4 differential already shows,
with the switch on, that every outcome that succeeds with it off is
identical, and that new successes occur only where the disabled result was
a rejection for contour or length (`open-domain-differential.test.ts`).
Section 5 asks the owner how those tests are to carry forward.

### 4.5 Production-preview assertions that would change

**Run 1**, the full suite: 831 passed, 875 failed, 6 skipped (the usual
Chromium-only tests in Firefox). **All 420 tests of the two enabled projects
passed**: they need no change at activation, only their move (section 4.3).
Every failure was in the ordinary `chromium` and `firefox` projects.

625 of the 875 failures had one cause: the dev fixture page
(`tests/e2e/fixtures/browser-fixture.html`, line 25) reads its v10-shaped
fixtures with `validateDocument`'s default version, which becomes 11. They
failed before reaching their own assertions. **Run 2** repeated the 16
specs concerned with the fixture reading v10 explicitly, a one-argument
test-only change in the throwaway worktree: 591 passed, 52 failed. That
fixture line is a category T item.

The [inventory](activation-dry-run-e2e.tsv) lists the 302 remaining
failures one row each, with the run they come from:

| Category                        | Per browser | What they are                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------- | ----------: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **W**: v10 writer               |         144 | In 25 specs. Saved and exported documents compared with v10 bytes, or read for `kind` (`savedDocument(…).neumes.map((n) => n.kind)` and `filter((n) => n.kind === …)`), the written `version` 10, and tests that build an import file from a saved document. Also `native-v11-reader.spec.ts`'s too-large-as-v10 file and its cached copy (the O5 check, section 3.1)       |
| **D**: disabled-domain outcomes |           5 | `incremental-note-entry.spec.ts:174` and `:495` (the "cannot extend this figure" refusal); `structural-editing.spec.ts:73` (the Group row's merge reason on a merge whose result is unnamed); `structural-insertion.spec.ts:178` (a refused insertion candidate, which the open domain accepts); `native-v11-reader.spec.ts:114` (a v11 file with an unnamed group refused) |
| **S**: switch probes            |           2 | `open-groups-isolation.spec.ts`: the production preview refuses an unsupported contour; the ordinary dev server loads the disabled domain                                                                                                                                                                                                                                   |

The five D tests include two added in the structural-editing milestone
(PR #207 and PR #208), whose refusals were production behaviour. Their
enabled counterparts in `long-groups.spec.ts` already pass.

As with the unit run, no failure is a production defect: none reached a
crash, a lost mark or a geometry difference. One clipboard test
(`musical-passage-clipboard.spec.ts:605`) timed out in both runs: it builds
a v10 import file from a saved v11 document, so its confirmation dialog
never appears. It is listed under W.

### 4.6 Verification obligations that stay in force at CN-5B-8

From the plan's CN-5B-8 gate, unchanged:

- every gate of CN-5B-1 to CN-5B-7 rerun on the activated build: the
  geometry baseline (0 of 295,090), layout equivalence, resolution
  totality, junction inventory, hit targets, rhythmic-sign totality,
  legacy acceptance and rejection, v11 round trip and strictness,
  persistence surfaces, the long-group usability matrix at 46, 128 and 255
  notes and three widths, and the 255/256 limit boundary;
- the source and the production bundle contain no reference to the switch,
  the substitution or the v10 writer;
- the v10 writer pins retired one by one under G-E; v10 reading pins kept;
- persistence surfaces re-verified on the real build, all v11;
- the full Playwright suite in Chromium and Firefox on the production
  preview, including the migrated enabled specs;
- new browser specs: continuous entry past five notes; split and merge of
  unnamed groups; the relaxed deletion; undo and redo of each; history depth
  across a long entry session;
- the practical transcription acceptance of plan section 4, in the browser,
  recorded, with the four questions answered for each of the 22 corpus
  examples;
- **performance**: the budgets of plan section 5 measured on the activated
  build by the section 5.3 protocol, manually invoked and never in CI.
  The exceptions accepted at G-D stand, as accepted, and are not
  re-decided by remeasurement:
  - Firefox append at 255 notes: 126.2 ms median, p95 160.2 ms, against a
    100 ms budget that is not met (issue #205);
  - the inconclusive bundled-example layout comparison (Requiem Aeternam
    Graduale 1.130 local Chromium; Te lucis 1.191 hosted Firefox), accepted
    as residual uncertainty with no further layout runs;
  - pointer latency accepted for this release with no retroactive budget.

  Whether CN-5B-8 remeasures at all, given that activation removes a
  compile-time branch and changes no algorithm, is decision G-E-7.

## 5. Outstanding owner decisions

As proposed for the review. Their outcome is in section 6: G-E-1, G-E-2 and
G-E-8 remain pending; G-E-3 to G-E-7 are decided.

1. **G-E-1. Visual approval of the junction drawings** (section 1.2): the
   five sheets, the 22 corpus drawings and the 9 print comparisons, with
   the three CN-5B-2 points: the flush `adjacent-column` join (VA-3), the
   withheld-rule differences from print, and the rising Porrectus with no
   print example.
2. **G-E-2. The rhythmic-sign visual items** (section 1.3): the distant
   horizontal episemata (269 and 359 units), the further rows and the
   left-of-ink vertical-episema drawing; and confirmation that "CN-5B-3A"
   means the CN-5B-4 preflight obligations mapped there. The vertical
   exhaustion and −15 accidental items stay verification items.
3. **G-E-3. Authorization to activate**, which makes v11 the sole writer
   (section 3.3).
4. **G-E-4. The v10 writer pins** (section 3.2): retirement of the 11
   bundled-example byte pins, the 10 version-fixture byte fields and the
   wire inventory's byte hash; for the 23-row encoder matrix, retirement or
   restatement as a v11 encoder matrix with the results above pinned; and
   the 95 further category-W unit assertions and the 144 category-W
   browser tests per browser, restated for v11. The category-T test
   helpers (nine unit assertions, and the dev fixture line behind 313 Chromium and 312 Firefox
   failures) are restated with them; they change no expectation.
5. **G-E-5. Disabled-state outcome assertions** (section 4.4, category D,
   64 unit assertions, and the five browser tests of section 4.5): the plan's
   stop condition applies to them, since they are neither G-B nor G-E pins.
   Options:
   - (a) restate each for the open domain, justified case by case by the
     CN-5B-4 differential (new successes only where the disabled outcome
     was a contour or length rejection);
   - (b) restrict each to the inputs whose results are named figures,
     where its expectation is unchanged, and cover the new successes with
     the existing enabled tests;
   - (c) delete those that test only the disabled state, with the switch.

   A mix by category is possible; each change would be shown individually
   in the CN-5B-8 PR.

6. **G-E-6. Hosted coverage after migration** (section 4.3): the
   migrated specs selected by path in hosted CI, with a count safeguard
   replacing today's enabled-project safeguard.
7. **G-E-7. Performance at CN-5B-8** (section 4.6): remeasure the plan
   section 5 quantities on the activated build, as the gate "every gate of
   CN-5B-1 to CN-5B-7 rerun" literally requires, or accept the CN-5B-7
   optimized enabled-build measurements as the activated build's. The
   accepted exceptions are unaffected either way.
8. **G-E-8. Authorization to begin CN-5B-8** on these terms.

Not part of G-E, and unchanged: issue #205 and the performance exceptions;
issues #163, #183, #188 and #192; the withheld rules G11a, G12 and G13; the
CN-6 capabilities; the vertical-episema exhaustion and −15 accidental
verification items.

## 6. Technical decisions recorded at the review of PR #209

The independent review of PR #209 at `61750d8` accepted this package in
principle and confirmed the structural-editing milestone complete. It
recorded these technical decisions. They are written into the plan as
[owner decision O11](../../plans/cn-5b-open-ended-note-groups.md#9-owner-decisions),
and the additional compatibility exception into plan sections 5.5, 6 and 7.
Nothing here implements them: CN-5B-8 is not authorized.

**G-E-1 and G-E-2, visual review: pending** owner review. The reference to
"CN-5B-3A" was imprecise. The intended obligations are those of the CN-5B-4
rhythmic-sign preflight (PR #200) and the CN-5B-3 left-of-ink rule, as
mapped in section 1.3. The visual obligations, the vertical-episema
exhaustion verification and the −15 accidental verification remain. Approval
of this package is not visual engraving approval.

**G-E-3, native v11: accepted in principle** as the sole writer from
activation, with the compatibility implications of section 3.3. All legacy
readers and their acceptance and rejection contracts remain unchanged. The
1 MiB document limit and the v11 round-trip validation (`encodeDocument`
decoding its own text) stay. Only the obsolete v10 projection-size check in
`decodeDocument` may be removed with the v10 writer. Production writing does
not change before final G-E authorization.

**G-E-4, writer pins and assertions: retirement policy approved.**

- Retire the 11 bundled-example v10 byte pins (`encodedPins`).
- Retire the 10 version-fixture v10 encoding fields (`versionPins`, last
  field).
- Retire the v10 wire-inventory byte hash.
- Keep the encoder matrix, restated for v11 with the outcomes documented row
  by row in section 3.2.
- Restate the other writer-dependent assertions for v11, keeping their
  original non-writer responsibilities.

Kept unchanged: all legacy reader pins, the committed legacy fixtures, the
layout pins, the geometry pins, the inventory counts and the applicable
classification assertions. Tests that build reader inputs use explicit wire
versions or fixed, independent fixtures, so that no reader test input
changes merely because the production writer does. The dry run shows where
inputs are built from writer output today (section 4.4, category W, and the
dev fixture of section 4.5). At implementation review each retired or
restated pin is shown individually, under O6.

**G-E-5, disabled-domain assertions: an explicit additional compatibility
exception is approved** for the intentional admission of valid unnamed
groups. Option (a) is preferred: restate the existing assertions for the
open domain, case by case. Preserved throughout:

- every previously accepted named-figure outcome;
- identity, marks, accidentals and effective pitches;
- rejection of genuinely malformed groups;
- the empty and sparse-array safeguards;
- named-figure cardinality constraints;
- unsafe-pitch rejection precedence;
- history, selection, focus and persistence contracts;
- the existing exhaustive enumeration coverage.

Where a test checks both named-figure constraints and general group
validity, the two responsibilities are separated, not the test removed. A
test is restricted to named figures only when that is its actual purpose and
the remaining cases have equivalent coverage. Only tests whose sole
responsibility is the temporary disabled state or the switch infrastructure
are deleted. Deletion digests and command inventories are not regenerated
mechanically: each changed outcome is shown and justified against the
accepted enabled-domain contract.

The dry-run inventories record each test's first failure, not necessarily
every affected assertion in it. If implementation exposes a further
substantive expectation change, it is identified and work stops for
approval.

**G-E-6, hosted coverage: approved.** The migrated browser specs are
selected by path in ordinary hosted CI. Every meaningful case of the
existing 210-test inventory per enabled browser is kept, with an explicit
inventory reconciliation for the obsolete switch-only probes and their
replacements. Ordinary smoke coverage, the audio infrastructure, the
artifacts and the cleanup safeguards stay. The actual hosted runtime is
reported. No timeout is raised and no coverage is reduced.

**G-E-7, performance: remeasure.** The applicable CN-5B quantities are
remeasured on the final activated optimized build, under the accepted
protocol (plan, section 5.3), in one complete planned verification
campaign, not repeated runs. The G-D exceptions and all historical evidence
stand. A newly identified material regression is reported under the
existing stop conditions. No performance optimization is part of
activation.

**G-E-8, implementation: pending** owner visual approval and final G-E
authorization.

Unchanged: the withheld rules G11a, G12 and G13, the deferred CN-6
capabilities and the accepted performance exceptions. Until G-E-8, open
groups stay inactive, the switch and the v10 writer stay, and no existing
test is modified.

## 7. Final G-E decisions

Made by the owner after visual review and preparatory hands-on evaluation
of the enabled optimized build (section 2), and recorded in the plan as
owner decision O12.

- **G-E-1: approved.** The junction engravings (section 1.2): the five
  sheets, the corpus drawings and the print comparisons.
- **G-E-2: approved.** The horizontal and vertical episema placements
  (section 1.3).
- **G-E-3 to G-E-7: reaffirmed** as recorded in section 6 and O11.
- **G-E-8: CN-5B-8 is authorized**, under the accepted plan and O11.

The verification items that are not visual approvals stay: the
vertical-episema exhaustion verification and the −15 prefix-accidental
verification (section 1.3).

### Owner observation: PN-3, a known first-release limitation

During evaluation, the Pascha nostrum jubilus comparison, specifically
**PN-3** (Alleluia _Pascha nostrum_, jubilus, first member; 1908 Graduale,
p. 203, system 1), exposed a limitation of automatic constituent
resolution. The print has a Porrectus (`pu:g q:i por:jij`, GABC
`g!iwjij`), but from the corresponding five-note sequence the current
resolver produces a Podatus, a Clivis and a Punctum. The owner noticed the
Porrectus disappear during transcription.

It is accepted as a **known first-release limitation, not an activation
blocker**, and recorded as concrete evidence motivating future work on
historical engraving fidelity and on user control over constituent shapes
within longer groups. No special-case resolver rule is introduced, no
withheld rule is enabled, and no CN-6 architecture is committed to. The
print's quilisma, joined to that Porrectus, is already a deferred CN-6
capability (section 1.4); CN-5B-8's transcription record answers PN-3's
four questions with this observation.
